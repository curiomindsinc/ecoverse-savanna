/* ============================================================
   cinematic.js — "Film Trailer": a hands-off camera tour of the
   living savanna, ending in a demo of all three weather events.

   THE ONE RULE: the world is NEVER paused. The hunt demo freezes the
   sim so it can stage a scripted kill; this does the opposite — every
   shot is the real ecosystem running at full speed, which is the whole
   point of the bushfire beat (the fire spreads and the herds scatter
   because the simulation is actually doing it, not because a cutscene
   is playing).

   The camera is driven by a SHOT LIST. Each shot declares a start and
   end pose; the pose is interpolated across the shot and written
   straight onto the CameraRig every frame (rig.locked stops WASD from
   fighting it). Shot boundaries are hard cuts — no crossfades.

   Weather beats use world.trigger(kind, secs), which forces the event
   length so a beat fits its shot instead of running the sim's random
   25-45s. The fire beat cannot pre-aim: igniteFire() picks a RANDOM
   cell and world.fireCentre() returns null until a cell is actually
   alight, so the shot polls for it and only then flies in — and it keeps
   polling, because the front moves and burnt cells go black behind it.
   ============================================================ */
(function () {
  'use strict';

  var rig, organisms, world, camera;
  var active = false;
  var t = 0;                 // seconds since the tour started
  var shotIdx = -1;
  var shotT = 0;
  var subject = null;        // organism the current shot is riding
  var firePos = null;        // eased look-at point, chasing the live burning front
  var fireRelightT = 0;      // throttle on the relight retry while nothing is alight
  var elCine, elTime, elCap, elSub;

  var TOTAL = 88;

  /* ---------- little helpers the shot list leans on ---------- */

  function alive(pred) {
    var out = [];
    for (var i = 0; i < organisms.length; i++) {
      var o = organisms[i];
      if (o.state === 'alive' && o.spec && o.spec.kind === 'animal' && pred(o)) out.push(o);
    }
    return out;
  }

  function named(re) {
    var list = alive(function (o) { return re.test(o.spec.name || ''); });
    return list.length ? list[0] : null;
  }

  // Centre of mass of the grazers — the shot wants wherever the plain is
  // busiest, not the world origin.
  function herdCentre() {
    var herd = alive(function (o) { return !o.spec.predator; });
    if (!herd.length) return { x: 0, z: 0 };
    var x = 0, z = 0;
    for (var i = 0; i < herd.length; i++) { x += herd[i].group.position.x; z += herd[i].group.position.z; }
    return { x: x / herd.length, z: z / herd.length };
  }

  function water() {
    return (world && world.water) ? { x: world.water.x, z: world.water.z } : { x: 0, z: 0 };
  }

  function easeInOut(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
  function lerp(a, b, u) { return a + (b - a) * u; }

  /* ---------- the shot list ----------
     pose = { x, z, y, yaw, pitch, dist }   (x/z/y = look-at point)
     from/to are poses; `ride` names an organism to track instead of x/z.
  */
  var SHOTS = [
    {
      dur: 8, cap: 'The plain', sub: 'One day on the savanna',
      // Open in morning light no matter what o'clock the sim happens to be at
      // — a tour that starts at midnight is a black screen.
      enter: function () { if (world.setDayPhase) world.setDayPhase(0.32); },
      from: { x: 0, z: 0, y: 8, yaw: 0.6, pitch: 0.26, dist: 210 },
      to:   { x: 0, z: 0, y: 8, yaw: 1.25, pitch: 0.20, dist: 165 }
    },
    {
      dur: 8, cap: 'Grazers', sub: 'Zebra, gazelle and wildebeest share the grass',
      enter: function () { var c = herdCentre(); this.from.x = this.to.x = c.x; this.from.z = this.to.z = c.z; },
      from: { x: 0, z: 0, y: 5, yaw: 2.2, pitch: 0.20, dist: 105 },
      to:   { x: 0, z: 0, y: 5, yaw: 2.9, pitch: 0.13, dist: 62 }
    },
    {
      dur: 8, cap: 'Follow cam', sub: 'Every animal is an individual',
      ride: /zebra|gazelle|wildebeest/i,
      from: { y: 3, yaw: 0.4, pitch: 0.14, dist: 44 },
      to:   { y: 3, yaw: 1.6, pitch: 0.10, dist: 30 }
    },
    {
      dur: 8, cap: 'The pride', sub: 'Lions hunt in the cool of the evening',
      ride: /lion/i,
      from: { y: 3, yaw: 3.4, pitch: 0.16, dist: 46 },
      to:   { y: 3, yaw: 2.5, pitch: 0.09, dist: 28 }
    },
    {
      dur: 7, cap: 'The waterhole', sub: 'Everything comes to drink',
      enter: function () { var w = water(); this.from.x = this.to.x = w.x; this.from.z = this.to.z = w.z; },
      from: { x: 0, z: 0, y: 4, yaw: 0.2, pitch: 0.22, dist: 95 },
      to:   { x: 0, z: 0, y: 4, yaw: 1.1, pitch: 0.16, dist: 66 }
    },

    /* ---------------- weather demo: 1 of 3 ---------------- */
    {
      dur: 11, cap: 'Rain', sub: 'The wet season greens the plain',
      // 12s of event under an 11s shot: the ramp is 6s in / 6s out, so the
      // storm peaks exactly at the middle of the shot.
      enter: function () { world.trigger('rain', 12); var c = herdCentre(); this.from.x = this.to.x = c.x; this.from.z = this.to.z = c.z; },
      from: { x: 0, z: 0, y: 8, yaw: 1.0, pitch: 0.24, dist: 150 },
      to:   { x: 0, z: 0, y: 8, yaw: 1.7, pitch: 0.19, dist: 118 }
    },
    /* ---------------- weather demo: 2 of 3 ---------------- */
    {
      dur: 11, cap: 'Dust storm', sub: 'The dry season strips it back',
      // Low and wide: a dust storm reads as a horizontal wall, so the horizon
      // has to be in shot.
      enter: function () { world.trigger('dust', 10); },
      from: { x: 0, z: 0, y: 7, yaw: 2.6, pitch: 0.10, dist: 175 },
      to:   { x: 0, z: 0, y: 7, yaw: 3.3, pitch: 0.06, dist: 140 }
    },

    /* ---------------- weather demo: 3 of 3 — the bushfire ----------------
       Three sub-beats in one shot, because the fire has to be FOUND before
       it can be framed. igniteFire() lights a random cell and nearestFire()
       returns null until it is actually alight, so:
         0-4s   wide, searching   (the strike happens somewhere out there)
         4-14s  fly in tight      — watch the front spread cell to cell
        14-21s  pull back         — the herds are already running
       Throughout, the look-at point CHASES the live front (world.fireCentre),
       because a cell only flames for ~4s and is black char for 16 after.
    */
    {
      dur: 21, cap: 'Bushfire', sub: 'Lightning finds the dry grass',
      // Dusk: flames and smoke only read as fire against a dark sky. The jump
      // lands on a hard cut, so it plays as a scene change rather than a glitch.
      enter: function () { if (world.setDayPhase) world.setDayPhase(0.78); world.trigger('fire'); firePos = null; fireRelightT = 0; },
      tick: function (u, dt) {
        var s = u * this.dur;   // seconds into the shot

        // TRACK the front, never lock the strike. A cell flames ~4s then chars
        // BLACK for 16 while the fire moves on, so a camera pinned to the first
        // burning cell it found lands on a black patch by the time it arrives —
        // that was the "burnt grass, no fire" shot. Follow the centroid of the
        // live cells instead, eased so the walk downwind reads as a drift.
        var c = (world.fireCentre && world.fireCentre()) ||
                (world.nearestFire && world.nearestFire(firePos ? firePos.x : 0, firePos ? firePos.z : 0));
        if (c) {
          fireRelightT = 0;
          if (!firePos) firePos = { x: c.x, z: c.z };          // first sighting: snap, the camera is still wide
          else {
            var k = Math.min(1, dt * 1.6);
            firePos.x += (c.x - firePos.x) * k;
            firePos.z += (c.z - firePos.z) * k;
          }
        } else {
          // No live cell. A strike can fail to catch (every neighbour rolled
          // against the spread, or it landed in a firebreak) and the beat has
          // 20s to fill, so relight — near where the camera is already looking
          // once it has something to look at, so the shot doesn't jump the map.
          fireRelightT -= dt;
          if (s < 16 && fireRelightT <= 0) {
            fireRelightT = 0.5;
            if (firePos && world.igniteFireAt) world.igniteFireAt(firePos.x, firePos.z);
            else if (world.trigger) world.trigger('fire');
          }
        }
        var fx = firePos ? firePos.x : 0, fz = firePos ? firePos.z : 0;

        var dist, pitch, yaw, cap, sub;
        if (s < 4) {                       // searching — high and wide
          var a = s / 4;
          dist = lerp(170, 120, a); pitch = lerp(0.22, 0.18, a); yaw = lerp(0.8, 1.1, a);
          cap = 'Bushfire'; sub = 'Lightning finds the dry grass';
        } else if (s < 14) {               // the front, close
          // Stop at 44, not 34: closer than ~40 the camera ends up INSIDE a
          // burning cell (FIRE_CELL_R is 8) and a single flame sprite smears
          // across the frame.
          var b = (s - 4) / 10;
          dist = lerp(110, 44, easeInOut(b)); pitch = lerp(0.18, 0.11, b); yaw = lerp(1.1, 2.0, b);
          cap = 'Bushfire'; sub = 'The front spreads downwind, patch by patch';
        } else {                           // pull back — the panic is collective
          var c = (s - 14) / 7;
          dist = lerp(44, 150, easeInOut(c)); pitch = lerp(0.11, 0.20, c); yaw = lerp(2.0, 2.7, c);
          cap = 'Panic flight'; sub = 'Every animal in range runs from the fire';
        }
        caption(cap, sub);
        return { x: fx, z: fz, y: 4, yaw: yaw, pitch: pitch, dist: dist };
      }
    },

    {
      dur: 6, cap: 'EcoVerse · Savanna', sub: 'It runs whether you are watching or not',
      // Let the fire burn out of frame behind the sign-off.
      from: { x: 0, z: 0, y: 10, yaw: 3.0, pitch: 0.26, dist: 175 },
      to:   { x: 0, z: 0, y: 10, yaw: 3.7, pitch: 0.30, dist: 215 }
    }
  ];

  /* ---------- overlay ---------- */

  function caption(a, b) {
    if (elCap.textContent !== a) elCap.textContent = a;
    if (elSub.textContent !== b) elSub.textContent = b;
  }

  function clock(sec) {
    var s = Math.max(0, Math.floor(sec));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  /* ---------- lifecycle ---------- */

  function start() {
    if (active) return;
    active = true;
    t = 0; shotIdx = -1; shotT = 0; subject = null; firePos = null; fireRelightT = 0;

    document.body.classList.add('cine-active');
    elCine.classList.remove('hidden');
    rig.locked = true;
    rig.followed = null;      // the shot list drives the look-at point itself
    if (window.SFX && SFX.click) SFX.click();
  }

  function stop() {
    if (!active) return;
    active = false;
    document.body.classList.remove('cine-active');
    elCine.classList.add('hidden');
    rig.locked = false;
    // Leave the sky the way we found it; the fire is left to burn itself out
    // (it has its own safety caps) so stopping early never freezes a half-lit
    // plain with no way back.
    if (world.trigger) world.trigger('clear');
  }

  function enterShot(i) {
    shotIdx = i; shotT = 0;
    var sh = SHOTS[i];
    if (!sh) return;
    if (sh.enter) sh.enter();
    subject = sh.ride ? named(sh.ride) : null;
    caption(sh.cap, sh.sub);
  }

  function applyPose(p) {
    rig.target.x = p.x; rig.target.y = p.y; rig.target.z = p.z;
    rig.yaw = p.yaw; rig.pitch = p.pitch; rig.dist = p.dist;
  }

  function update(dt) {
    if (!active) return;
    t += dt; shotT += dt;

    if (shotIdx < 0) enterShot(0);
    var sh = SHOTS[shotIdx];
    while (sh && shotT >= sh.dur) {
      shotT -= sh.dur;
      if (shotIdx + 1 >= SHOTS.length) { stop(); return; }
      enterShot(shotIdx + 1);
      sh = SHOTS[shotIdx];
    }
    if (!sh) { stop(); return; }

    var u = Math.min(1, shotT / sh.dur);
    var pose;

    if (sh.tick) {
      pose = sh.tick(u, dt);
    } else {
      var e = easeInOut(u);
      pose = {
        x: lerp(sh.from.x || 0, sh.to.x || 0, e),
        z: lerp(sh.from.z || 0, sh.to.z || 0, e),
        y: lerp(sh.from.y, sh.to.y, e),
        yaw: lerp(sh.from.yaw, sh.to.yaw, e),
        pitch: lerp(sh.from.pitch, sh.to.pitch, e),
        dist: lerp(sh.from.dist, sh.to.dist, e)
      };
      // Riding shots track the animal instead of a fixed point. If it dies or
      // despawns mid-shot the camera just holds where it was rather than
      // snapping to the origin.
      if (sh.ride) {
        if (!subject || subject.state !== 'alive') subject = named(sh.ride);
        if (subject) { pose.x = subject.group.position.x; pose.z = subject.group.position.z; }
        else { pose.x = rig.target.x; pose.z = rig.target.z; }
      }
    }

    applyPose(pose);
    elTime.textContent = clock(t) + ' / ' + clock(TOTAL);
  }

  function init(ctx) {
    rig = ctx.rig; organisms = ctx.organisms; world = ctx.world; camera = ctx.camera;
    elCine = document.getElementById('cine-overlay');
    elTime = document.querySelector('#cine-time span');   // the <i> beside it is the REC dot — don't overwrite it
    elCap = document.getElementById('cine-cap');
    elSub = document.getElementById('cine-sub');

    var btn = document.getElementById('btn-cinematic');
    if (btn) btn.addEventListener('click', function () { active ? stop() : start(); });
    var skip = document.getElementById('cine-skip');
    if (skip) skip.addEventListener('click', stop);
    window.addEventListener('keydown', function (e) {
      if (active && e.key === 'Escape') stop();
    });
  }

  window.Cinematic = {
    init: init,
    start: start,
    stop: stop,
    update: update,
    isActive: function () { return active; },
    // Read-only peek at the tour's live state. Nothing in the sim uses it —
    // it exists so the shot list can be verified from outside the page
    // (main.js is an IIFE, so rig/world are otherwise unreachable).
    debug: function () {
      return {
        t: t, shot: shotIdx, cap: elCap ? elCap.textContent : '',
        weather: world ? world.weather : null,
        fireActive: world ? world.fireActive : null,
        firePos: firePos,
        target: rig ? { x: rig.target.x, z: rig.target.z } : null,
        dist: rig ? rig.dist : null,
        cam: camera ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null
      };
    }
  };
})();
