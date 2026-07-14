/* ============================================================
   voxel.js — tiny helper that turns a list of boxes into a
   Three.js Group. Every model in this sim (fish, coral, rocks)
   is built from these box lists, giving the Minecraft look.

   A box entry looks like:
     { x, y, z, w, h, d, c }
   where (x, z) is the box centre, y is the BOTTOM of the box,
   (w, h, d) is its size and c is its colour (hex number).
   Optional: name — lets animation code find a part (e.g. tail).
   ============================================================ */
(function () {
  'use strict';

  var sharedGeometry = new THREE.BoxGeometry(1, 1, 1);
  var materialCache = {};

  function materialFor(color) {
    if (!materialCache[color]) {
      materialCache[color] = new THREE.MeshLambertMaterial({ color: color });
    }
    return materialCache[color];
  }

  function build(boxes, options) {
    options = options || {};
    var group = new THREE.Group();
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      var mesh = new THREE.Mesh(sharedGeometry, materialFor(b.c));
      mesh.scale.set(b.w, b.h, b.d);
      mesh.position.set(b.x, b.y + b.h / 2, b.z);
      mesh.castShadow = options.castShadow !== false;
      mesh.receiveShadow = options.receiveShadow !== false;
      if (b.name) mesh.name = b.name;
      group.add(mesh);
    }
    return group;
  }

  window.Voxel = { build: build, materialFor: materialFor };
})();
