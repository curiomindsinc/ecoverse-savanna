/* ============================================================
   main.js — boots the sim: renderer, scene, world, organisms,
   camera rig, UI, and the animation loop.
   ============================================================ */
(function () {
  'use strict';

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('scene-holder').appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 900);

  var world = World.build(scene);
  var organisms = Organisms.spawnAll(scene, world);
  var rig = new CameraRig(camera, renderer.domElement);

  UI.init({ rig: rig, organisms: organisms, camera: camera, scene: scene, world: world });
  if (window.HuntDemo) HuntDemo.init({ scene: scene, world: world, rig: rig, organisms: organisms });
  if (window.Cinematic) Cinematic.init({ scene: scene, world: world, rig: rig, organisms: organisms, camera: camera });
  if (window.SFX && SFX.initCalls) SFX.initCalls({ organisms: organisms, camera: camera, world: world });

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  var clock = new THREE.Clock();
  // simTime only advances while the real world isn't paused (e.g. by the hunt
  // demo) — passing this instead of the raw clock time means every animation
  // keyed off an absolute `t` (grass wind, gait phases, yawns...) just holds
  // still during a pause and resumes with no jump, instead of leaping forward
  // by however long the pause lasted.
  var simTime = 0;
  function loop() {
    requestAnimationFrame(loop);
    var dt = Math.min(clock.getDelta(), 0.05);
    var realT = clock.elapsedTime;
    var paused = window.HuntDemo && HuntDemo.isActive();

    if (!paused) {
      simTime += dt;
      world.update(dt, simTime, camera);
      for (var i = 0; i < organisms.length; i++) organisms[i].update(dt, simTime);
      Organisms.stepEcosystem(dt);   // births/deaths bookkeeping (runs AFTER the update loop)
      if (window.SFX && SFX.update) SFX.update(dt);
    }
    if (window.HuntDemo) HuntDemo.update(dt, realT);
    // Deliberately OUTSIDE the `paused` guard and BEFORE rig.update: the
    // cinematic never freezes the world (the fire has to really spread and the
    // herds have to really run), and it writes the camera pose the rig then
    // renders from on the same frame.
    if (window.Cinematic) Cinematic.update(dt);
    rig.update(dt);
    UI.updateHover();

    renderer.render(scene, camera);
  }
  loop();
})();
