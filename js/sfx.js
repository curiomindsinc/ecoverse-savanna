/* ============================================================
   sfx.js — two independent sound systems:

   1) UI click: plays sound/select.mp3 for every button / list row /
      food-web node app-wide (was a synthesized Web Audio tone; now
      a real sample). Delegated listener, no per-element wiring needed.

   2) Distance-faded lion/elephant ambient calls: at a random moment
      at least CALL_MIN_GAP seconds after the last one, picks lion or
      elephant at random, finds a real live instance of that species,
      and plays its call at a volume computed from the camera's actual
      distance to that animal's real 3D position — close = full
      volume, past CALL_MAX_DIST = silent. Requires main.js to call
      SFX.initCalls({organisms, camera}) once at boot and
      SFX.update(dt) every frame (see main.js).

   NOTE — plain <audio>, not Web Audio, and NOT stereo-panned: this
   sim runs via a plain file:// double-click (no build step, no local
   server — see BUILD_GUIDE), and under file:// a MediaElementSourceNode
   is CORS-tainted — routing these clips through a PannerNode for true
   stereo panning measured (via an AnalyserNode tap, headless Chrome)
   as literal silence, both with and without crossOrigin set (the
   latter fails to even load). Distance-based VOLUME needs no Web
   Audio graph at all, so it isn't affected and was confirmed to
   actually play. If this ever moves behind a real http(s) server,
   revisit — true panning becomes possible again at that point.

   The click sound and the ambient calls are both plain <audio>
   elements — same autoplay-gesture caveat as the ambient loop in
   index.html: a call attempt before the user's first interaction may
   be silently blocked, which just means the very first roar might be
   missed (tolerated with a .catch, same as ambient's own unlock code).
   ============================================================ */
(function () {
  'use strict';

  var muted = false;

  /* ---- UI click ---- */
  var clickAudio = new Audio('sound/select.mp3');
  clickAudio.volume = 0.5;
  function click() {
    if (muted) return;
    clickAudio.currentTime = 0;
    clickAudio.play().catch(function () {});
  }

  /* ---- transient weather ambient loops (rain / dust-storm wind) ----
     Driven off world.weather ('clear'|'rain'|'dust'), which the weather
     event machine in world.js sets each frame; polled from update() below.
     Plain looping <audio>, same as the ambient savanna.mp3 loop: global (no
     panning), gesture-unlocked (the userActivation guard in update() gates it
     just like the calls), and muted by the same shared `muted` flag / the same
     🔊 button (which calls setMuted). rain.mp3 / wind.mp3 DO NOT EXIST YET —
     until the user drops them into /sound, play() simply rejects and the
     .catch() keeps it silent (no throw, no uncaught-rejection console error). */
  var weatherAudio = {
    rain: new Audio('sound/rain.mp3'),
    wind: new Audio('sound/wind.mp3')
  };
  weatherAudio.rain.loop = true; weatherAudio.rain.volume = 0.4;
  weatherAudio.wind.loop = true; weatherAudio.wind.volume = 0.45;
  var curWeatherAudio = null;   // 'rain' | 'wind' | null — which loop is playing now

  /* ---- bushfire crackle ambient loop ----
     INDEPENDENT of the rain/wind loop above: a bushfire is spatial and can
     co-occur with a dry-season dust storm, so the fire loop plays WHENEVER
     world.fireActive is true regardless of world.weather — both fire.mp3 and
     wind.mp3 may sound together in the dry season (no priority; both play).
     Same graceful-missing-file / gesture-gate / mute handling as the loops
     above. fire.mp3 lives in /sound; if it's ever absent, play() just rejects
     and the .catch() keeps it silent (no throw, no console spam). */
  var fireAudio = new Audio('sound/fire.mp3');
  fireAudio.loop = true; fireAudio.volume = 0.5;
  var fireAudioOn = false;

  function stopWeatherAudio() {
    if (curWeatherAudio) { weatherAudio[curWeatherAudio].pause(); curWeatherAudio = null; }
  }
  function stopFireAudio() {
    if (fireAudioOn) { fireAudio.pause(); fireAudioOn = false; }
  }

  // reconcile the playing loop with the world's weather state (called each frame)
  function syncWeatherAudio(state) {
    var want = muted ? null : (state === 'rain' ? 'rain' : state === 'dust' ? 'wind' : null);
    if (want === curWeatherAudio) return;
    stopWeatherAudio();
    if (want) {
      curWeatherAudio = want;
      weatherAudio[want].play().catch(function () {});   // missing file / autoplay block → stays silent
    }
  }

  // reconcile the fire crackle loop with world.fireActive (called each frame,
  // independently of the rain/wind reconcile above)
  function syncFireAudio(active) {
    var want = !muted && !!active;
    if (want === fireAudioOn) return;
    if (want) {
      fireAudioOn = true;
      fireAudio.play().catch(function () {});   // missing file / autoplay block → stays silent
    } else {
      stopFireAudio();
    }
  }

  function setMuted(v) {
    muted = !!v;
    if (muted) { stopWeatherAudio(); stopFireAudio(); }   // unmuting resumes on the next update() frame if still stormy / burning
  }

  // Delegated app-wide click sound. Capture phase (the `true` 3rd arg) so
  // this still fires even when a handler calls e.stopPropagation() on the
  // way up (e.g. the species-panel info-btn stops its row's own click).
  // #btn-sound is excluded — it's the mute toggle itself.
  document.addEventListener('click', function (e) {
    var el = e.target.closest('button, .species-row, .fw-node');
    if (el && el.id !== 'btn-sound') click();
  }, true);

  /* ---- distance-faded lion / elephant calls ---- */
  var CALL_MIN_GAP = 120, CALL_MAX_GAP = 240;   // seconds between calls — "at least 2 min", randomized beyond that
  var CALL_REF_DIST = 20;    // full volume within this of the calling animal
  var CALL_MAX_DIST = 260;   // fades to silent past this — beyond the populated plain's radius
  var CALL_SOURCES = {
    lion: { audio: new Audio(encodeURI('sound/lion call.mp3')), vol: 0.6 },
    elephant: { audio: new Audio('sound/elephant.mp3'), vol: 0.55 }
  };
  var organismsRef = null, cameraRef = null, worldRef = null;
  var callTimer = 0;

  function playCall(key, pos) {
    var cfg = CALL_SOURCES[key];
    var dist = cameraRef.position.distanceTo(pos);
    var fade = 1 - (dist - CALL_REF_DIST) / (CALL_MAX_DIST - CALL_REF_DIST);
    fade = Math.max(0, Math.min(1, fade));
    if (fade <= 0) return;   // caller too far off to hear at all — skip, don't even trigger playback
    cfg.audio.volume = cfg.vol * fade;
    cfg.audio.currentTime = 0;
    cfg.audio.play().catch(function () {});
  }

  // a random LIVE instance of the given species, or null if none are alive right now
  function pickCaller(key) {
    if (!organismsRef) return null;
    var cands = [];
    for (var i = 0; i < organismsRef.length; i++) {
      var o = organismsRef[i];
      if (o.speciesKey === key && o.state === 'alive') cands.push(o);
    }
    return cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
  }

  function rollNextCallTimer() {
    callTimer = CALL_MIN_GAP + Math.random() * (CALL_MAX_GAP - CALL_MIN_GAP);
  }

  // main.js calls this once at boot, after organisms/camera exist
  function initCalls(opts) {
    organismsRef = opts.organisms;
    cameraRef = opts.camera;
    worldRef = opts.world || null;   // for weather ambient loops (may be absent — degrades gracefully)
    rollNextCallTimer();
  }

  // main.js calls this every (unpaused) frame
  function update(dt) {
    if (!organismsRef) return;
    // don't burn a scheduling slot before the browser can even play anything — a
    // call attempted before the user's first click/keypress is silently rejected
    // by autoplay policy, and without this check the schedule would advance
    // anyway, costing a full extra CALL_MIN_GAP..CALL_MAX_GAP wait on top.
    if (window.navigator.userActivation && !window.navigator.userActivation.hasBeenActive) return;
    // keep the weather ambient loop in sync with the current event (gesture-gated
    // above, so it also waits for the first interaction just like the ambient loop)
    if (worldRef) { syncWeatherAudio(worldRef.weather); syncFireAudio(worldRef.fireActive); }
    callTimer -= dt;
    if (callTimer > 0) return;
    rollNextCallTimer();
    if (muted) return;
    var key = Math.random() < 0.5 ? 'lion' : 'elephant';
    var caller = pickCaller(key);
    if (!caller) return;   // no living instance right now — skip silently, next roll may find one
    playCall(key, caller.group.position);
  }

  window.SFX = { click: click, setMuted: setMuted, initCalls: initCalls, update: update };
})();
