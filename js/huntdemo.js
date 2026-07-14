/* ============================================================
   huntdemo.js — "See Hunt in Action" (top-right 🎯 button).

   Opens a small list of predators with a scripted, guaranteed-
   success hunt (species.js `huntDemo: {prey, caughtMsg, haulMsg}`
   flag decides who's in the list — leopard, lion, cheetah, croc).
   Clicking an entry:

     1. PAUSES the real simulation (main.js skips world/organisms
        updates while `HuntDemo.isActive()` is true) and hides every
        real organism's mesh, so the stage is empty but for the
        real terrain — the world doesn't move and nothing else is
        visible while the demo plays,
     2. spawns a dedicated predator + prey pair OUTSIDE the main
        population, prey spawned right next to the predator and
        given a genuinely slower per-instance speed (not the shared
        species.js value) so the catch is both guaranteed and quick,
     3. locks the camera on them and hides the normal UI chrome,
     4. once feeding starts (kill hauled up into a tree for the
        leopard, or lying on the ground for lion/cheetah), freezes
        the pair (stops calling their update()) so the pose holds
        until you close or replay.

   On close, the demo pair is fully despawned, every real organism
   is shown again, and the simulation resumes — the world is back
   exactly as it was, since it never advanced while paused.
   ============================================================ */
(function () {
  'use strict';

  var scene, world, rig, organisms;
  var listOverlay, cineOverlay;
  var demoPop = [];           // the current stand-in pair (or empty)
  var predator = null, prey = null;
  var frozen = false;
  var active = false;         // true from open-a-demo until Close — pauses the real world
  var savedRealCarcass;       // whatever that species' carcass-lock held before THIS demo session opened
  var demoSpeciesKey = null;  // which species' lock savedRealCarcass belongs to — captured before despawnPair() clears `predator`
  var built = false;

  function $(id) { return document.getElementById(id); }

  function demoSpecies() {
    return Object.keys(SPECIES).filter(function (k) { return SPECIES[k].huntDemo; });
  }

  /* ------------------------------ build DOM ------------------------------ */

  function build() {
    listOverlay = document.createElement('div');
    listOverlay.id = 'hunt-overlay';
    listOverlay.className = 'hidden';
    listOverlay.innerHTML =
      '<div id="hunt-modal" class="glass">' +
      '  <div class="fw-head">' +
      '    <div>' +
      '      <div class="fw-title">🎯 See Hunt in Action</div>' +
      '      <div class="fw-sub">Pick a predator to watch a guaranteed hunt play out, start to finish.</div>' +
      '    </div>' +
      '    <button class="fw-close" id="hunt-list-close">✕</button>' +
      '  </div>' +
      '  <div id="hunt-list"></div>' +
      '</div>';
    document.body.appendChild(listOverlay);

    var html = '';
    demoSpecies().forEach(function (key) {
      var s = SPECIES[key];
      html +=
        '<div class="species-row hunt-row" data-key="' + key + '">' +
        '  <span class="species-emoji">' + s.emoji + '</span>' +
        '  <span class="species-name">' + s.name +
        '    <div class="hunt-row-blurb">' + (s.role || '') + '</div>' +
        '  </span>' +
        '  <span class="hunt-row-go">▶</span>' +
        '</div>';
    });
    $('hunt-list').innerHTML = html;

    $('hunt-list').addEventListener('click', function (e) {
      var row = e.target.closest('.hunt-row');
      if (row) startDemo(row.dataset.key);
    });
    $('hunt-list-close').addEventListener('click', closeList);
    listOverlay.addEventListener('click', function (e) { if (e.target === listOverlay) closeList(); });

    cineOverlay = document.createElement('div');
    cineOverlay.id = 'hunt-cine';
    cineOverlay.className = 'hidden';
    cineOverlay.innerHTML =
      '<div id="hunt-caption">' +
      '  <div id="hunt-cine-title"></div>' +
      '  <div id="hunt-cine-status"></div>' +
      '</div>' +
      '<div id="hunt-cine-actions" class="hidden">' +
      '  <button id="hunt-replay" class="nav-btn primary">↻ Replay</button>' +
      '  <button id="hunt-close" class="nav-btn primary">✕ Close</button>' +
      '</div>';
    document.body.appendChild(cineOverlay);

    $('hunt-replay').addEventListener('click', function () { startDemo(predator.speciesKey); });
    $('hunt-close').addEventListener('click', closeCinematic);

    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (cineOverlay && !cineOverlay.classList.contains('hidden')) closeCinematic();
      else if (listOverlay && !listOverlay.classList.contains('hidden')) closeList();
    });

    built = true;
  }

  /* ------------------------------ demo lifecycle ------------------------------ */

  function status(text) { $('hunt-cine-status').textContent = text; }

  function setOthersVisible(visible) {
    // never re-show a dormant/dying slot (population system): those stay hidden
    organisms.forEach(function (o) {
      o.group.visible = visible && o.state !== 'dormant' && o.state !== 'dying';
    });
  }

  // remove the demo pair from the scene (does NOT touch the real population,
  // the activeCarcass lock, or the paused/hidden state — startDemo() and
  // closeCinematic() decide those)
  function despawnPair() {
    demoPop.forEach(function (o) { scene.remove(o.group); });
    demoPop = []; predator = null; prey = null; frozen = false;
  }

  function startDemo(key) {
    var spec = SPECIES[key];
    if (!spec || !spec.huntDemo) return;
    despawnPair();
    closeList();

    demoSpeciesKey = key;
    if (!active) {
      // fresh open (not a replay): capture whatever this species' lock
      // currently holds — could be a REAL predator's in-progress kill
      // elsewhere in the (about to be paused) live population — and clear it
      // so the demo can always hunt. Restored verbatim in closeCinematic().
      savedRealCarcass = Organisms.swapActiveCarcass(demoSpeciesKey, null);
      active = true;                // pauses the real world (see main.js)
      setOthersVisible(false);
    } else {
      // replay within the same session: only the demo's own lock could be
      // set (the world is paused, nothing else can touch it) — clear it.
      Organisms.swapActiveCarcass(demoSpeciesKey, null);
    }

    var demo = spec.huntDemo;
    var preyKey = demo.prey, preySpec = SPECIES[preyKey];

    demoPop = [];
    predator = new Organisms.Organism(key, 900, world, demoPop);
    prey = new Organisms.Organism(preyKey, 901, world, demoPop);
    demoPop.push(predator, prey);
    scene.add(predator.group);
    scene.add(prey.group);

    predator.stamina = 1; predator.huntCooldown = 0; predator.huntTarget = null;
    prey.stamina = 1; prey.state = 'alive';
    // some staged hunts tweak the predator (e.g. the crocodile leaves the water
    // and needs land-hunt fields it doesn't normally carry — see species.js
    // huntDemo.predatorSpec). Per-instance clone; the shared SPECIES is untouched.
    predator.spec = demo.predatorSpec ? Object.assign({}, spec, demo.predatorSpec) : spec;
    // prey stationary (preySpeedMult 0 — e.g. a gazelle drinking at the bank) or
    // merely slowed (default 0.3) so the catch is quick + guaranteed, without
    // touching the shared species.js value.
    var pm = demo.preySpeedMult != null ? demo.preySpeedMult : 0.3;
    prey.spec = Object.assign({}, preySpec, { speed: preySpec.speed * pm });

    if (demo.stage === 'water') {
      // gazelle stands on the bank; the crocodile waits at the water's edge a
      // short lunge along the shore, then surges out and seizes it.
      var w = world.water;
      var wa = Math.random() * Math.PI * 2;
      var da = 9 / w.r;                                   // ~9-unit gap along the shore
      prey.group.position.set(w.x + Math.cos(wa) * (w.r + prey.radius + 1), 0, w.z + Math.sin(wa) * (w.r + prey.radius + 1));
      predator.group.position.set(w.x + Math.cos(wa + da) * (w.r + predator.radius), 0, w.z + Math.sin(wa + da) * (w.r + predator.radius));
    } else {
      // predator near the tree it'll haul the kill into; prey spawned RIGHT next
      // to the predator (not the tree) so the chase resolves in a couple of seconds.
      var trees = world.obstacles.filter(function (o) { return o.type === 'tree'; });
      var tree = trees[Math.floor(Math.random() * trees.length)];
      var a = Math.random() * Math.PI * 2;
      predator.group.position.set(tree.x + Math.cos(a) * 16, 0, tree.z + Math.sin(a) * 16);
      var pa = a + Math.PI + range(-0.4, 0.4);
      prey.group.position.set(
        predator.group.position.x + Math.cos(pa) * 8,
        0,
        predator.group.position.z + Math.sin(pa) * 8
      );
    }

    // face the predator at its prey (matters for slow-turning species like the croc)
    var hx = prey.group.position.x - predator.group.position.x;
    var hz = prey.group.position.z - predator.group.position.z;
    predator.heading = Math.atan2(-hz, hx);
    predator.group.rotation.y = predator.heading;

    predator.lastX = predator.group.position.x; predator.lastZ = predator.group.position.z;
    prey.lastX = prey.group.position.x; prey.lastZ = prey.group.position.z;

    frozen = false;
    rig.dist = 34;
    rig.follow(predator);
    document.body.classList.add('hunt-active');
    $('hunt-cine-title').textContent = spec.emoji + ' ' + spec.name + ' Hunt in Action';
    status('Stalking closer…');
    $('hunt-cine-actions').classList.add('hidden');
    cineOverlay.classList.remove('hidden');
  }

  function range(a, b) { return a + Math.random() * (b - a); }

  function closeList() { if (listOverlay) listOverlay.classList.add('hidden'); }

  function closeCinematic() {
    despawnPair();
    setOthersVisible(true);
    Organisms.swapActiveCarcass(demoSpeciesKey, savedRealCarcass);   // restore whatever the real world had, verbatim
    savedRealCarcass = undefined;
    demoSpeciesKey = null;
    active = false;                // resumes the real world exactly where it paused
    cineOverlay.classList.add('hidden');
    document.body.classList.remove('hunt-active');
    rig.follow(null);
  }

  /* called once per frame from main.js, mirroring world.update/organisms[i].update */
  function update(dt, t) {
    if (!predator || frozen) return;

    predator.update(dt, t);
    prey.update(dt, t);

    var demo = predator.spec.huntDemo;
    if (prey.state === 'carcass' && prey.carcassPhase === 'haul') status(demo.haulMsg || 'Caught! Hauling the kill up…');
    else if (prey.state === 'alive' && predator.huntTarget === prey) status('The chase is on…');

    if (prey.state === 'carcass' && prey.carcassPhase === 'feed') {
      frozen = true;                                            // stop ticking — hold the pose
      status(demo.caughtMsg || 'Caught!');
      $('hunt-cine-actions').classList.remove('hidden');
    }
  }

  /* ------------------------------ open / close ------------------------------ */

  function open() {
    if (!built) build();
    listOverlay.classList.remove('hidden');
  }

  function init(opts) { scene = opts.scene; world = opts.world; rig = opts.rig; organisms = opts.organisms; }

  window.HuntDemo = { init: init, open: open, update: update, isActive: function () { return active; } };
})();
