/* ============================================================
   organisms.js — voxel land-animal models + walking behaviour.

   Models are built facing +X, standing on the ground (y = 0 is
   the ground; the body sits above the legs). Legs are little
   pivoting groups at the hip so they can swing in a walk cycle.

   Behaviour: animals wander between waypoints on the plain.
   Predators (species.predator) seek the nearest herbivore;
   herbivores flee a predator that comes close.
   ============================================================ */
(function () {
  'use strict';

  function range(a, b) { return a + Math.random() * (b - a); }

  /* A leg = a Group pivoting at the hip (y = hipY), holding a box
     that hangs down to the ground. Rotating group.rotation.z swings
     it forward/back (animal faces +X, so swing is around Z). */
  function makeLeg(hipX, hipY, hipZ, w, len, color) {
    var leg = new THREE.Group();
    leg.position.set(hipX, hipY, hipZ);
    var box = new THREE.Mesh(
      new THREE.BoxGeometry(w, len, w),
      Voxel.materialFor(color)
    );
    box.position.y = -len / 2;          // hang below the pivot
    box.castShadow = true;
    leg.add(box);
    return leg;
  }

  /* A wing = a Group pivoting at the shoulder (near body centre) with
     boxes reaching out sideways (±Z). Rotating group.rotation.x flaps
     the tip up/down. sign = +1 left wing, -1 right wing.
     Shape mimics a soaring vulture: broad arm that tapers, a pale
     trailing-edge feather band (two-tone underside), and splayed
     finger-primaries fanning at the tip. A slight dihedral V is baked
     into the geometry (outer parts sit higher) so the flap animation,
     which drives rotation.x, doesn't overwrite it. */
  function makeWing(sign, dark, tipColor, pale) {
    var wing = new THREE.Group();
    wing.position.set(-0.1, -0.15, 0.45 * sign);

    function slab(w, h, d, x, y, z, c) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Voxel.materialFor(c));
      m.position.set(x, y, sign * z);
      m.castShadow = true;
      wing.add(m);
      return m;
    }

    // WING per user's wingsample.png: two clean rectangular panels forming a
    // broad short wing (leading edge straight, trailing edge steps in on the
    // outer panel → taper), then a small tuft of finger-primaries raked
    // forward-outward at the leading tip. Right wing is the exact mirror.
    slab(2.4, 0.22, 1.6, 0.00, 0.00, 1.3, dark);   // inner panel (broad, near body)
    slab(2.0, 0.20, 1.6, 0.20, 0.06, 2.9, dark);   // outer panel (narrower chord, small dihedral)
    // pale trailing-edge band (two-tone underside; sits behind the drawn silhouette)
    slab(0.7, 0.16, 1.5, -1.05, 0.01, 1.3, pale);
    slab(0.6, 0.15, 1.5, -0.85, 0.07, 2.85, pale);

    // finger-primaries: short tuft raked forward-outward at the leading tip
    var wrist = new THREE.Group();
    wrist.position.set(0.4, 0.06, sign * 3.7);
    wing.add(wrist);
    var FINGERS = 4;
    for (var i = 0; i < FINGERS; i++) {
      var t = i / (FINGERS - 1);                  // 0 = frontmost, 1 = rearmost
      var fg = new THREE.Group();
      fg.position.x = 0.45 - t * 0.9;             // small spread across the chord
      fg.rotation.y = sign * (0.50 - t * 0.22);   // all raked forward-out, gentle fan
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.1), Voxel.materialFor(tipColor));
      f.position.set(0, 0, sign * 0.6);
      f.castShadow = true;
      fg.add(f);
      wrist.add(fg);
    }
    return wing;
  }

  /* Shared by quadruped() and biped(): if def.neck is given
     ({ pivot:{x,y}, parts:[...] }), pack those boxes into a Group hinged at
     pivot (so grazers can dip the head to the grass) and stash it on
     g.userData.neck. Box coords stay ABSOLUTE like static parts; shifted into
     the pivot's local frame here so the rest pose is unchanged. */
  function addNeck(g, neckDef) {
    if (!neckDef) return;
    var neck = new THREE.Group();
    var p = neckDef.pivot;
    neck.position.set(p.x, p.y, 0);
    var shifted = neckDef.parts.map(function (b) {
      var c = {}; for (var k in b) c[k] = b[k];
      c.x = b.x - p.x; c.y = b.y - p.y;
      return c;
    });
    neck.add(Voxel.build(shifted));
    g.add(neck);
    g.userData.neck = neck;
  }

  /* Assemble a quadruped from a spec:
       body: {x,y,z,w,h,d,c}   (y = bottom of body box)
       parts: extra static boxes (head, neck, tail, ears...)
       legs: {hipY, len, w, c, spanX, spanZ}
       neck (optional): see addNeck() above.
     Returns a Group with .userData.legs = [FL, FR, BL, BR] and, if a neck was
     given, .userData.neck = the hinged head Group (rotate its z to graze). */
  function quadruped(def) {
    var g = new THREE.Group();
    g.add(Voxel.build(def.parts));

    var L = def.legs;
    var legs = [
      makeLeg(L.spanX, L.hipY, L.spanZ, L.w, L.len, L.c),   // front-left
      makeLeg(L.spanX, L.hipY, -L.spanZ, L.w, L.len, L.c),  // front-right
      makeLeg(-L.spanX, L.hipY, L.spanZ, L.w, L.len, L.c),  // back-left
      makeLeg(-L.spanX, L.hipY, -L.spanZ, L.w, L.len, L.c)  // back-right
    ];
    legs.forEach(function (leg) { g.add(leg); });
    g.userData.legs = legs;

    addNeck(g, def.neck);
    return g;
  }

  /* Assemble a biped (ostrich) from a spec:
       body/parts/neck: same shape as quadruped().
       legs: {hipY, len, w, c, x (fore-aft offset under the body, default 0), spanZ}
     Two legs, side by side under the body centreline (not front/back like a
     quadruped). Returns a Group with .userData.legs = [Left, Right] and,
     if a neck was given, .userData.neck (see addNeck above). The gait code
     in Organism.update() detects a 2-length legs array and swings the pair
     in alternation instead of the quadruped diagonal-pair gait. */
  function biped(def) {
    var g = new THREE.Group();
    g.add(Voxel.build(def.parts));

    var L = def.legs;
    var legs = [
      makeLeg(L.x || 0, L.hipY, L.spanZ, L.w, L.len, L.c),   // left
      makeLeg(L.x || 0, L.hipY, -L.spanZ, L.w, L.len, L.c)   // right
    ];
    legs.forEach(function (leg) { g.add(leg); });
    g.userData.legs = legs;

    addNeck(g, def.neck);
    return g;
  }

  /* ------------------------- models ------------------------- */
  // Colours picked to read as their animal at voxel scale.

  var MODELS = {
    zebra: function () {
      var W = 0xf2efe6, K = 0x2a2a2a, M = 0x1f1f1f;
      return quadruped({
        legs: { hipY: 2.4, len: 2.4, w: 0.55, c: 0x2a2a2a, spanX: 1.6, spanZ: 0.9 },
        parts: [
          { x: 0, y: 2.4, z: 0, w: 4.2, h: 1.9, d: 1.8, c: W },      // body
          { x: -0.6, y: 2.5, z: 0, w: 0.8, h: 1.7, d: 1.85, c: K },  // stripe bands
          { x: 0.6, y: 2.5, z: 0, w: 0.8, h: 1.7, d: 1.85, c: K },
          { x: 1.7, y: 2.5, z: 0, w: 0.8, h: 1.7, d: 1.85, c: K },
          { x: -2.3, y: 3.2, z: 0, w: 0.4, h: 1.2, d: 0.4, c: K }    // tail
        ],
        neck: {
          pivot: { x: 1.9, y: 3.5 },
          parts: [
            { x: 2.4, y: 3.4, z: 0, w: 1.3, h: 1.4, d: 1.2, c: W },    // neck base
            { x: 3.1, y: 4.2, z: 0, w: 1.0, h: 1.6, d: 1.0, c: W },    // head
            { x: 3.7, y: 4.3, z: 0, w: 0.7, h: 0.7, d: 0.9, c: M },    // muzzle
            { x: 2.9, y: 5.6, z: 0.35, w: 0.35, h: 0.7, d: 0.3, c: W },// ears
            { x: 2.9, y: 5.6, z: -0.35, w: 0.35, h: 0.7, d: 0.3, c: W }
          ]
        }
      });
    },

    gazelle: function () {
      var T = 0xc9955a, W = 0xf3ead9, D = 0x6b4a2a, K = 0x2a2a2a;
      return quadruped({
        legs: { hipY: 2.0, len: 2.0, w: 0.35, c: T, spanX: 1.2, spanZ: 0.6 },
        parts: [
          { x: 0, y: 2.0, z: 0, w: 3.0, h: 1.3, d: 1.2, c: T },      // body
          { x: 0, y: 2.0, z: 0, w: 3.05, h: 0.4, d: 1.25, c: W },    // pale belly line
          { x: -1.6, y: 2.6, z: 0, w: 0.3, h: 0.5, d: 0.3, c: K }    // tail
        ],
        neck: {
          pivot: { x: 1.4, y: 2.9 },
          parts: [
            { x: 1.7, y: 2.9, z: 0, w: 1.0, h: 1.4, d: 0.9, c: T },    // neck
            { x: 2.3, y: 3.8, z: 0, w: 1.1, h: 0.9, d: 0.85, c: T },   // head
            { x: 2.9, y: 3.85, z: 0, w: 0.5, h: 0.5, d: 0.7, c: W },   // muzzle
            { x: 2.2, y: 4.7, z: 0.2, w: 0.18, h: 1.0, d: 0.18, c: D },// horns
            { x: 2.2, y: 4.7, z: -0.2, w: 0.18, h: 1.0, d: 0.18, c: D }
          ]
        }
      });
    },

    lion: function () {
      var T = 0xd8a860, M = 0x9c6b34, D = 0x7a5228, K = 0x2a2a2a;
      return quadruped({
        legs: { hipY: 2.2, len: 2.2, w: 0.6, c: T, spanX: 1.7, spanZ: 0.85 },
        parts: [
          { x: 0, y: 2.2, z: 0, w: 4.4, h: 1.9, d: 1.9, c: T },      // body
          { x: 2.0, y: 2.6, z: 0, w: 1.6, h: 1.9, d: 1.9, c: M, name: 'mane' }, // mane ring — males only (see Organism ctor)
          { x: 2.4, y: 2.9, z: 0, w: 1.2, h: 1.4, d: 1.3, c: T },    // face
          { x: 3.0, y: 2.9, z: 0, w: 0.6, h: 0.7, d: 0.9, c: D },    // muzzle
          { x: 2.2, y: 4.1, z: 0.4, w: 0.4, h: 0.5, d: 0.35, c: T }, // ears
          { x: 2.2, y: 4.1, z: -0.4, w: 0.4, h: 0.5, d: 0.35, c: T },
          { x: -2.5, y: 2.9, z: 0, w: 0.35, h: 0.35, d: 0.35, c: M },// tail base
          { x: -2.9, y: 2.4, z: 0, w: 0.5, h: 0.5, d: 0.5, c: D }    // tail tuft
        ]
      });
    },

    giraffe: null,   // defined just after MODELS (kept separate for readability)

    elephant: function () {
      var G = 0x8a8f97, D = 0x6f747c, W = 0xeae6dc, K = 0x2a2a2a;
      return quadruped({
        legs: { hipY: 3.2, len: 3.2, w: 1.0, c: G, spanX: 2.0, spanZ: 1.3 },
        parts: [
          { x: 0, y: 3.2, z: 0, w: 5.6, h: 3.0, d: 3.0, c: G },      // big body
          { x: 3.0, y: 3.6, z: 0, w: 1.6, h: 2.4, d: 2.4, c: G },    // head
          { x: 3.6, y: 5.0, z: 1.3, w: 0.5, h: 1.8, d: 1.4, c: D },  // ears
          { x: 3.6, y: 5.0, z: -1.3, w: 0.5, h: 1.8, d: 1.4, c: D },
          { x: 4.0, y: 3.4, z: 0, w: 0.8, h: 0.8, d: 0.8, c: G, name: 'trunkTop' },
          { x: 4.3, y: 2.4, z: 0, w: 0.6, h: 1.2, d: 0.6, c: G },    // trunk mid
          { x: 4.4, y: 1.5, z: 0, w: 0.5, h: 1.0, d: 0.5, c: D },    // trunk tip
          { x: 3.9, y: 3.2, z: 0.6, w: 0.25, h: 1.4, d: 0.25, c: W },// tusks
          { x: 3.9, y: 3.2, z: -0.6, w: 0.25, h: 1.4, d: 0.25, c: W },
          { x: -3.2, y: 3.8, z: 0, w: 0.35, h: 1.4, d: 0.35, c: D }  // tail
        ]
      });
    },

    cheetah: function () {
      var T = 0xd9a441, W = 0xf0e4c8, K = 0x241c12;
      return quadruped({
        legs: { hipY: 2.3, len: 2.3, w: 0.42, c: T, spanX: 1.6, spanZ: 0.7 },
        parts: [
          { x: 0, y: 2.3, z: 0, w: 4.0, h: 1.4, d: 1.4, c: T },      // slim body
          { x: -0.9, y: 3.05, z: 0, w: 2.4, h: 0.35, d: 1.42, c: K },// spotted back band
          { x: 0.5, y: 2.35, z: 0.71, w: 2.0, h: 0.35, d: 0.06, c: K },// spot rows (sides)
          { x: -0.5, y: 2.75, z: 0.71, w: 2.0, h: 0.35, d: 0.06, c: K },
          { x: 0.5, y: 2.35, z: -0.71, w: 2.0, h: 0.35, d: 0.06, c: K },
          { x: -0.5, y: 2.75, z: -0.71, w: 2.0, h: 0.35, d: 0.06, c: K },
          { x: 2.0, y: 2.6, z: 0, w: 1.1, h: 1.1, d: 1.1, c: T },    // neck/shoulder
          { x: 2.8, y: 3.0, z: 0, w: 1.0, h: 0.95, d: 0.95, c: T },  // small head
          { x: 3.4, y: 2.95, z: 0, w: 0.5, h: 0.5, d: 0.7, c: W },   // muzzle
          { x: 3.05, y: 2.6, z: 0.28, w: 0.14, h: 0.5, d: 0.12, c: K },// tear marks
          { x: 3.05, y: 2.6, z: -0.28, w: 0.14, h: 0.5, d: 0.12, c: K },
          { x: 2.6, y: 3.9, z: 0.3, w: 0.35, h: 0.4, d: 0.3, c: T }, // ears
          { x: 2.6, y: 3.9, z: -0.3, w: 0.35, h: 0.4, d: 0.3, c: T },
          { x: -2.4, y: 2.7, z: 0, w: 1.3, h: 0.35, d: 0.35, c: T }, // long tail
          { x: -3.4, y: 2.65, z: 0, w: 0.6, h: 0.35, d: 0.35, c: W } // tail tip
        ]
      });
    },

    leopard: function () {
      // stocky solitary ambush cat — rosette blotches (not cheetah's fine spot
      // rows), thicker dark-tipped tail. See TREE-CACHING behaviour above.
      var T = 0xd9a94a, W = 0xf0e4c8, K = 0x2a2115;
      return quadruped({
        legs: { hipY: 2.1, len: 2.1, w: 0.5, c: T, spanX: 1.5, spanZ: 0.8 },
        parts: [
          { x: 0, y: 2.1, z: 0, w: 3.8, h: 1.6, d: 1.5, c: T },      // stocky body
          { x: 0, y: 2.0, z: 0, w: 3.85, h: 0.5, d: 1.55, c: W },    // pale belly
          { x: 1.2, y: 2.7, z: 0.77, w: 0.34, h: 0.34, d: 0.06, c: K },  // rosette blotches (R)
          { x: 0.55, y: 2.4, z: 0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: -0.1, y: 2.7, z: 0.77, w: 0.32, h: 0.32, d: 0.06, c: K },
          { x: -0.75, y: 2.4, z: 0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: -1.4, y: 2.65, z: 0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: 1.2, y: 2.7, z: -0.77, w: 0.34, h: 0.34, d: 0.06, c: K }, // rosette blotches (L)
          { x: 0.55, y: 2.4, z: -0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: -0.1, y: 2.7, z: -0.77, w: 0.32, h: 0.32, d: 0.06, c: K },
          { x: -0.75, y: 2.4, z: -0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: -1.4, y: 2.65, z: -0.77, w: 0.3, h: 0.3, d: 0.06, c: K },
          { x: 1.9, y: 2.5, z: 0, w: 1.0, h: 1.0, d: 1.0, c: T },    // neck/shoulder
          { x: 2.6, y: 2.8, z: 0, w: 0.95, h: 0.9, d: 0.9, c: T },   // head
          { x: 3.2, y: 2.75, z: 0, w: 0.5, h: 0.5, d: 0.65, c: W },  // muzzle
          { x: 2.4, y: 3.65, z: 0.28, w: 0.32, h: 0.4, d: 0.28, c: T }, // ears
          { x: 2.4, y: 3.65, z: -0.28, w: 0.32, h: 0.4, d: 0.28, c: T },
          { x: -2.2, y: 2.6, z: 0, w: 1.4, h: 0.4, d: 0.4, c: T },   // thick tail
          { x: -3.4, y: 2.55, z: 0, w: 0.6, h: 0.4, d: 0.4, c: K }   // dark tail tip
        ]
      });
    },

    buffalo: function () {
      var B = 0x3b322c, D = 0x241d18, H = 0x6b5d4a, M = 0x1a1512;
      return quadruped({
        legs: { hipY: 2.6, len: 2.6, w: 0.85, c: D, spanX: 1.9, spanZ: 1.15 },
        parts: [
          { x: 0, y: 2.6, z: 0, w: 5.0, h: 2.4, d: 2.4, c: B },      // massive body
          { x: 1.6, y: 3.6, z: 0, w: 1.7, h: 1.3, d: 2.3, c: D },    // shoulder hump
          { x: -2.9, y: 3.0, z: 0, w: 0.35, h: 1.6, d: 0.35, c: M }  // tail
        ],
        neck: {
          pivot: { x: 2.0, y: 3.2 },
          parts: [
            { x: 2.8, y: 2.7, z: 0, w: 1.4, h: 1.6, d: 1.8, c: B },    // head
            { x: 3.6, y: 2.7, z: 0, w: 0.7, h: 0.9, d: 1.0, c: M },    // muzzle
            { x: 2.7, y: 4.0, z: 0, w: 1.7, h: 0.5, d: 0.6, c: H },    // horn boss
            { x: 2.7, y: 4.0, z: 1.2, w: 0.5, h: 0.45, d: 1.3, c: H }, // horn L (down-curve)
            { x: 2.7, y: 3.4, z: 1.7, w: 0.45, h: 0.7, d: 0.45, c: H },
            { x: 2.7, y: 4.0, z: -1.2, w: 0.5, h: 0.45, d: 1.3, c: H },// horn R
            { x: 2.7, y: 3.4, z: -1.7, w: 0.45, h: 0.7, d: 0.45, c: H }
          ]
        }
      });
    },

    wildebeest: function () {
      var G = 0x5b5049, D = 0x3c342e, M = 0x2b2521, H = 0x1c1a17;
      return quadruped({
        legs: { hipY: 2.5, len: 2.5, w: 0.5, c: D, spanX: 1.7, spanZ: 0.9 },
        parts: [
          { x: 0, y: 2.5, z: 0, w: 4.0, h: 1.7, d: 1.6, c: G },      // body
          { x: 1.4, y: 3.3, z: 0, w: 1.5, h: 1.2, d: 1.5, c: G },    // high shoulders
          { x: -2.3, y: 2.9, z: 0, w: 0.3, h: 1.8, d: 0.3, c: M }    // tail
        ],
        neck: {
          pivot: { x: 1.9, y: 3.5 },
          parts: [
            { x: 2.2, y: 3.7, z: 0, w: 0.5, h: 1.5, d: 0.7, c: M },    // neck mane
            { x: 2.7, y: 3.9, z: 0, w: 1.0, h: 1.2, d: 1.0, c: D },    // head
            { x: 3.4, y: 3.4, z: 0, w: 1.0, h: 1.0, d: 0.7, c: M },    // long face
            { x: 3.3, y: 2.7, z: 0, w: 0.5, h: 0.8, d: 0.5, c: H },    // beard
            { x: 2.6, y: 4.9, z: 0.45, w: 0.55, h: 0.3, d: 0.35, c: H },// horns out
            { x: 2.6, y: 4.9, z: -0.45, w: 0.55, h: 0.3, d: 0.35, c: H },
            { x: 2.9, y: 5.1, z: 0.6, w: 0.32, h: 0.55, d: 0.32, c: H },// horn tips up
            { x: 2.9, y: 5.1, z: -0.6, w: 0.32, h: 0.55, d: 0.32, c: H }
          ]
        }
      });
    },

    crocodile: function () {
      var G = 0x4f5d38, D = 0x3a4529, B = 0x2c3520, W = 0xd8cdb0;
      return quadruped({
        legs: { hipY: 0.95, len: 0.95, w: 0.5, c: D, spanX: 1.8, spanZ: 1.35 },
        parts: [
          { x: 0, y: 0.95, z: 0, w: 4.2, h: 0.9, d: 1.7, c: G },     // low body
          { x: 0, y: 1.75, z: 0, w: 3.6, h: 0.35, d: 1.3, c: D },    // ridged back
          { x: 2.4, y: 0.95, z: 0, w: 1.2, h: 0.7, d: 1.1, c: G },   // head base
          { x: 3.5, y: 0.9, z: 0, w: 1.4, h: 0.5, d: 0.8, c: G },    // long snout
          { x: 4.2, y: 0.85, z: 0, w: 0.6, h: 0.35, d: 0.7, c: D },  // snout tip
          { x: 2.7, y: 1.5, z: 0.3, w: 0.3, h: 0.3, d: 0.3, c: B },  // eyes
          { x: 2.7, y: 1.5, z: -0.3, w: 0.3, h: 0.3, d: 0.3, c: B },
          { x: 3.3, y: 1.15, z: 0.3, w: 0.8, h: 0.14, d: 0.1, c: W },// tooth line
          { x: 3.3, y: 1.15, z: -0.3, w: 0.8, h: 0.14, d: 0.1, c: W },
          { x: -2.6, y: 1.0, z: 0, w: 1.6, h: 0.7, d: 0.9, c: G },   // tail base
          { x: -3.8, y: 0.95, z: 0, w: 1.4, h: 0.5, d: 0.6, c: D },  // tail mid
          { x: -4.8, y: 0.9, z: 0, w: 1.0, h: 0.35, d: 0.4, c: B }   // tail tip
        ]
      });
    },

    hyena: function () {
      var T = 0x9a8b6f, D = 0x6f6353, S = 0x3d3428, M = 0x2b2721;
      return quadruped({
        legs: { hipY: 2.1, len: 2.1, w: 0.45, c: D, spanX: 1.4, spanZ: 0.75 },
        parts: [
          { x: 0, y: 2.1, z: 0, w: 3.4, h: 1.4, d: 1.3, c: T },      // body
          { x: 1.1, y: 2.7, z: 0, w: 1.4, h: 1.3, d: 1.4, c: T },    // high shoulders (sloping back)
          { x: 0.2, y: 3.25, z: 0, w: 2.3, h: 0.4, d: 0.5, c: M },   // dorsal mane
          { x: 0.4, y: 2.3, z: 0.66, w: 0.4, h: 0.4, d: 0.05, c: S },// side spots
          { x: -0.5, y: 2.5, z: 0.66, w: 0.35, h: 0.35, d: 0.05, c: S },
          { x: -1.1, y: 2.2, z: 0.66, w: 0.35, h: 0.35, d: 0.05, c: S },
          { x: 0.4, y: 2.3, z: -0.66, w: 0.4, h: 0.4, d: 0.05, c: S },
          { x: -0.5, y: 2.5, z: -0.66, w: 0.35, h: 0.35, d: 0.05, c: S },
          { x: -1.1, y: 2.2, z: -0.66, w: 0.35, h: 0.35, d: 0.05, c: S },
          { x: 2.0, y: 2.85, z: 0, w: 1.05, h: 1.05, d: 1.0, c: T },  // head
          { x: 2.75, y: 2.8, z: 0, w: 0.6, h: 0.6, d: 0.7, c: M },    // dark muzzle
          { x: 1.75, y: 3.75, z: 0.32, w: 0.45, h: 0.55, d: 0.4, c: T },// big rounded ears
          { x: 1.75, y: 3.75, z: -0.32, w: 0.45, h: 0.55, d: 0.4, c: T },
          { x: -1.9, y: 2.25, z: 0, w: 0.35, h: 0.9, d: 0.35, c: M }  // bushy tail
        ]
      });
    },

    vulture: function () {
      // built around local origin, wings spread along ±Z; flies (see updateFlight)
      var B = 0x2b2622, D = 0x201c18, R = 0xcf9a72, W = 0xe7ded0, K = 0x1a1a1a, Y = 0xcaa23c, S = 0x8d867a;
      var g = new THREE.Group();
      g.add(Voxel.build([
        { x: 0, y: -0.45, z: 0, w: 2.6, h: 0.9, d: 1.3, c: B },     // torso
        { x: 0.9, y: -0.35, z: 0, w: 1.0, h: 0.7, d: 0.9, c: D },   // shoulders
        { x: 1.5, y: -0.15, z: 0, w: 0.7, h: 0.6, d: 0.7, c: W },   // white ruff
        { x: 2.0, y: -0.1, z: 0, w: 0.5, h: 0.7, d: 0.45, c: R },   // bald neck + head
        { x: 2.45, y: -0.05, z: 0, w: 0.45, h: 0.35, d: 0.3, c: Y },// hooked beak
        { x: -1.5, y: -0.4, z: 0, w: 1.4, h: 0.32, d: 1.7, c: D }   // fanned tail
      ]));
      var wings = [ makeWing(1, B, K, S), makeWing(-1, B, K, S) ];   // [left, right]
      wings.forEach(function (w) { g.add(w); });
      g.userData.wings = wings;
      return g;
    },

    oxpecker: function () {
      // tiny flyer around local origin; small pointed wings flap fast (updateFlight)
      var B = 0x6b5a3c, D = 0x4a3f28, P = 0xd8c9a0, R = 0xc0392b, Y = 0xe0b73a, K = 0x2a2a2a;
      var g = new THREE.Group();
      g.add(Voxel.build([
        { x: 0,    y: -0.4,  z: 0, w: 1.9, h: 0.8,  d: 0.9,  c: B },     // torso
        { x: 0,    y: -0.55, z: 0, w: 1.6, h: 0.35, d: 0.85, c: P },     // pale belly
        { x: 0.95, y: -0.2,  z: 0, w: 0.7, h: 0.7,  d: 0.65, c: D },     // head
        { x: 1.45, y: -0.12, z: 0, w: 0.5, h: 0.28, d: 0.24, c: R },     // red bill
        { x: 0.82, y: 0.12,  z: 0.28,  w: 0.14, h: 0.14, d: 0.14, c: Y },// yellow eye-ring
        { x: 0.82, y: 0.12,  z: -0.28, w: 0.14, h: 0.14, d: 0.14, c: Y },
        { x: -1.1, y: -0.35, z: 0, w: 0.9, h: 0.24, d: 0.5,  c: D }      // short tail
      ]));
      function wing(sign) {
        var w = new THREE.Group();
        w.position.set(-0.05, -0.05, 0.35 * sign);
        var inner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.9), Voxel.materialFor(D));
        inner.position.set(-0.1, 0, sign * 0.7); inner.castShadow = true; w.add(inner);
        var tip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.7), Voxel.materialFor(K));
        tip.position.set(-0.35, 0.02, sign * 1.5); tip.castShadow = true; w.add(tip);
        return w;
      }
      var owings = [ wing(1), wing(-1) ];
      owings.forEach(function (w) { g.add(w); });
      g.userData.wings = owings;
      return g;
    }
  };

  /* giraffe built here to avoid a messy inline typo above */
  MODELS.giraffe = function () {
    var Y = 0xe3b24e, S = 0x9c6b2e, W = 0xf3ead9, K = 0x2a2a2a;
    return quadruped({
      legs: { hipY: 4.6, len: 4.6, w: 0.6, c: Y, spanX: 1.6, spanZ: 1.0 },
      parts: [
        { x: 0, y: 4.6, z: 0, w: 3.6, h: 2.0, d: 1.8, c: Y },       // body
        { x: 0.4, y: 4.7, z: 0, w: 1.4, h: 1.7, d: 1.7, c: S },     // patch
        { x: -1.2, y: 4.7, z: 0, w: 1.0, h: 1.7, d: 1.7, c: S },    // patch
        { x: 1.6, y: 6.0, z: 0, w: 1.0, h: 3.2, d: 1.0, c: Y },     // long neck
        { x: 1.7, y: 7.0, z: 0, w: 1.05, h: 1.2, d: 1.05, c: S },   // neck patch
        { x: 1.9, y: 9.0, z: 0, w: 1.2, h: 1.2, d: 1.1, c: Y },     // head
        { x: 2.6, y: 9.1, z: 0, w: 0.6, h: 0.7, d: 0.8, c: S },     // muzzle
        { x: 1.7, y: 10.1, z: 0.25, w: 0.22, h: 0.7, d: 0.22, c: S },// ossicones
        { x: 1.7, y: 10.1, z: -0.25, w: 0.22, h: 0.7, d: 0.22, c: S },
        { x: -1.8, y: 5.2, z: 0, w: 0.3, h: 1.8, d: 0.3, c: K }     // tail
      ]
    });
  };

  MODELS.rhino = function () {
    var G = 0x9a9ca0, D = 0x74767b, H = 0xd8d0c0, K = 0x2a2a2a;
    return quadruped({
      legs: { hipY: 2.4, len: 2.4, w: 0.85, c: D, spanX: 1.8, spanZ: 1.15 },
      parts: [
        { x: 0, y: 2.4, z: 0, w: 5.2, h: 2.2, d: 2.5, c: G },       // massive body
        { x: 1.3, y: 3.5, z: 0, w: 1.6, h: 1.1, d: 2.3, c: G },     // shoulder hump
        { x: -3.0, y: 2.7, z: 0, w: 0.32, h: 1.4, d: 0.32, c: K }   // tail
      ],
      neck: {
        pivot: { x: 2.2, y: 3.0 },
        parts: [
          { x: 2.9, y: 2.2, z: 0, w: 1.7, h: 1.6, d: 1.7, c: G },     // head (held low)
          { x: 3.7, y: 2.2, z: 0, w: 0.8, h: 1.0, d: 1.3, c: D },     // wide square muzzle
          { x: 3.9, y: 3.2, z: 0, w: 0.5, h: 1.5, d: 0.5, c: H },     // front horn (big)
          { x: 3.95, y: 4.5, z: 0, w: 0.34, h: 0.7, d: 0.34, c: H },  // front horn tip
          { x: 3.1, y: 3.4, z: 0, w: 0.42, h: 0.9, d: 0.42, c: H },   // rear horn (small)
          { x: 2.5, y: 3.9, z: 0.55, w: 0.3, h: 0.6, d: 0.28, c: D }, // ears
          { x: 2.5, y: 3.9, z: -0.55, w: 0.3, h: 0.6, d: 0.28, c: D }
        ]
      }
    });
  };

  MODELS.hippo = function () {
    var G = 0x6e5f63, D = 0x4f4348, P = 0x8a6d6a, K = 0x241d20, T = 0xeee6d0, M = 0xa05a5a;
    // body + legs + tail via the quadruped helper (head + hinged mouth added below)
    var g = quadruped({
      legs: { hipY: 1.6, len: 1.6, w: 0.8, c: D, spanX: 1.7, spanZ: 1.25 },   // short, stubby
      parts: [
        { x: 0, y: 1.6, z: 0, w: 4.8, h: 2.2, d: 2.7, c: G },       // barrel body
        { x: 0, y: 1.5, z: 0, w: 4.6, h: 0.5, d: 2.65, c: P },      // pinkish underside
        { x: -2.6, y: 2.0, z: 0, w: 0.3, h: 0.8, d: 0.3, c: K }     // small tail
      ]
    });
    // upper head (static): eyes/nostrils/ears on top
    g.add(Voxel.build([
      { x: 2.6, y: 1.85, z: 0, w: 2.0, h: 1.5, d: 2.4, c: G },      // upper head
      { x: 4.0, y: 1.85, z: 0, w: 0.9, h: 0.85, d: 2.3, c: D },     // upper lip
      { x: 3.0, y: 3.2, z: 0.7, w: 0.45, h: 0.5, d: 0.45, c: G },   // eye bumps (on top)
      { x: 3.0, y: 3.2, z: -0.7, w: 0.45, h: 0.5, d: 0.45, c: G },
      { x: 4.3, y: 2.55, z: 0.45, w: 0.3, h: 0.3, d: 0.3, c: D },   // nostrils (on top of snout)
      { x: 4.3, y: 2.55, z: -0.45, w: 0.3, h: 0.3, d: 0.3, c: D },
      { x: 2.4, y: 3.4, z: 0.75, w: 0.3, h: 0.35, d: 0.3, c: D },   // tiny ears
      { x: 2.4, y: 3.4, z: -0.75, w: 0.3, h: 0.35, d: 0.3, c: D }
    ]));
    // upper teeth — hidden while the mouth is shut; tucked up inside the upper jaw
    var upperTeeth = Voxel.build([
      { x: 4.15, y: 1.7, z: 0.55, w: 0.26, h: 0.45, d: 0.26, c: T },  // upper canines (point down)
      { x: 4.15, y: 1.7, z: -0.55, w: 0.26, h: 0.45, d: 0.26, c: T }
    ]);
    g.add(upperTeeth);

    // lower jaw — a Group hinged at the back of the mouth; rotate .z negative to gape open
    var jaw = new THREE.Group();
    jaw.position.set(2.5, 1.75, 0);
    jaw.add(Voxel.build([
      { x: 1.0, y: -0.55, z: 0, w: 2.0, h: 0.55, d: 2.2, c: G },    // outer lower jaw
      { x: 0.9, y: -0.08, z: 0, w: 1.7, h: 0.18, d: 1.8, c: M }     // inner mouth (pink gum/tongue)
    ]));
    // lower teeth ride WITH the jaw but only show when it opens; tucked low so
    // they sit below the upper lip when the mouth is shut (hidden inside).
    var lowerTeeth = Voxel.build([
      { x: 2.05, y: -0.3, z: 0.55, w: 0.3, h: 0.65, d: 0.3, c: T }, // lower canines (point up)
      { x: 2.05, y: -0.3, z: -0.55, w: 0.3, h: 0.65, d: 0.3, c: T },
      { x: 2.1, y: -0.3, z: 0.18, w: 0.22, h: 0.45, d: 0.22, c: T },// lower incisors
      { x: 2.1, y: -0.3, z: -0.18, w: 0.22, h: 0.45, d: 0.22, c: T }
    ]);
    jaw.add(lowerTeeth);
    g.add(jaw);
    g.userData.jaw = jaw;
    g.userData.teeth = [upperTeeth, lowerTeeth];   // toggled visible only when yawning
    return g;
  };

  MODELS.ostrich = function () {
    // biped (see biped() above): 2 centred legs, no front/back offset.
    // Tall S-curve neck built as a hinged group so it can dip to peck the
    // ground the same way the quadruped grazers dip to graze.
    var B = 0x1c1a17, W = 0xf2ede0, D = 0x9c7a52, S = 0xd7a06e, K = 0x201c18;
    return biped({
      legs: { hipY: 4.5, len: 4.5, w: 0.5, c: S, x: 0, spanZ: 0.55 },
      parts: [
        { x: 0, y: 4.5, z: 0, w: 2.8, h: 2.6, d: 2.2, c: B },        // big oval body (male black plumage)
        { x: -0.3, y: 5.0, z: 1.15, w: 1.6, h: 1.4, d: 0.35, c: D }, // folded wing
        { x: -0.3, y: 5.0, z: -1.15, w: 1.6, h: 1.4, d: 0.35, c: D },
        { x: -1.7, y: 5.6, z: 0, w: 1.0, h: 1.0, d: 1.8, c: W },     // tail plume mass
        { x: -2.1, y: 5.9, z: 0.5, w: 0.6, h: 0.6, d: 0.5, c: W },   // plume fan
        { x: -2.1, y: 5.9, z: -0.5, w: 0.6, h: 0.6, d: 0.5, c: W }
      ],
      neck: {
        pivot: { x: 1.2, y: 5.6 },
        parts: [
          { x: 1.3, y: 5.6, z: 0, w: 0.75, h: 1.3, d: 0.75, c: S },     // lower neck
          { x: 1.55, y: 6.8, z: 0, w: 0.65, h: 1.3, d: 0.65, c: S },    // mid neck
          { x: 1.9, y: 7.9, z: 0, w: 0.6, h: 1.1, d: 0.6, c: S },       // upper neck
          { x: 2.3, y: 8.7, z: 0, w: 0.85, h: 0.75, d: 0.75, c: S },    // small head
          { x: 2.85, y: 8.75, z: 0, w: 0.6, h: 0.35, d: 0.4, c: K },    // beak
          { x: 2.55, y: 9.05, z: 0.32, w: 0.16, h: 0.16, d: 0.14, c: K },// eyes
          { x: 2.55, y: 9.05, z: -0.32, w: 0.16, h: 0.16, d: 0.14, c: K }
        ]
      }
    });
  };

  /* ONE generic skeleton for every dead animal (a carcass turns to bones after
     the scavenge phase). Built upright, facing +X, standing on the ground — the
     carcass group is already tipped on its side (rotation.x = PI/2 from makeKill)
     and STAYS tipped through the bones phase, so this lays out on its side exactly
     like the flesh model did. Scaled by the group's own scale (adult size). */
  function makeSkeleton() {
    var B = 0xe8e0cc, D = 0x9a917b, K = 0x2a2a2a;   // bone, shadowed bone, dark socket
    return Voxel.build([
      // --- skull + muzzle at the front, with dark eye sockets ---
      { x: 2.5,  y: 2.2,  z: 0,     w: 1.0,  h: 0.9,  d: 0.9,  c: B },   // cranium
      { x: 3.2,  y: 2.15, z: 0,     w: 0.7,  h: 0.55, d: 0.6,  c: B },   // muzzle
      { x: 2.55, y: 2.55, z: 0.28,  w: 0.22, h: 0.22, d: 0.22, c: K },   // eye socket L
      { x: 2.55, y: 2.55, z: -0.28, w: 0.22, h: 0.22, d: 0.22, c: K },   // eye socket R
      // --- neck vertebrae (skull back to spine) ---
      { x: 2.1,  y: 2.35, z: 0, w: 0.5, h: 0.42, d: 0.42, c: B },
      { x: 1.6,  y: 2.4,  z: 0, w: 0.5, h: 0.42, d: 0.42, c: D },
      // --- backbone + pelvis + tail stub ---
      { x: -0.3, y: 2.75, z: 0, w: 3.9, h: 0.3, d: 0.3, c: B },          // long spine bar
      { x: -2.2, y: 2.3,  z: 0, w: 0.9, h: 0.6, d: 1.0, c: D },          // pelvis
      { x: -2.9, y: 2.45, z: 0, w: 0.7, h: 0.24, d: 0.24, c: B },        // tail stub
      // --- ribcage: vertical slats each side + a sternum bar underneath ---
      { x: -1.0, y: 1.5, z: 0.65,  w: 0.22, h: 1.3, d: 0.22, c: B },
      { x: -1.0, y: 1.5, z: -0.65, w: 0.22, h: 1.3, d: 0.22, c: B },
      { x: -0.4, y: 1.5, z: 0.68,  w: 0.22, h: 1.35, d: 0.22, c: B },
      { x: -0.4, y: 1.5, z: -0.68, w: 0.22, h: 1.35, d: 0.22, c: B },
      { x: 0.2,  y: 1.5, z: 0.68,  w: 0.22, h: 1.35, d: 0.22, c: B },
      { x: 0.2,  y: 1.5, z: -0.68, w: 0.22, h: 1.35, d: 0.22, c: B },
      { x: 0.8,  y: 1.5, z: 0.62,  w: 0.22, h: 1.25, d: 0.22, c: B },
      { x: 0.8,  y: 1.5, z: -0.62, w: 0.22, h: 1.25, d: 0.22, c: B },
      { x: -0.1, y: 1.42, z: 0, w: 2.5, h: 0.24, d: 0.3, c: D },         // sternum bar
      // --- four leg bones hanging at the corners ---
      { x: 0.9,  y: 0.2, z: 0.6,  w: 0.28, h: 1.9, d: 0.28, c: B },
      { x: 0.9,  y: 0.2, z: -0.6, w: 0.28, h: 1.9, d: 0.28, c: B },
      { x: -1.8, y: 0.2, z: 0.6,  w: 0.28, h: 1.9, d: 0.28, c: B },
      { x: -1.8, y: 0.2, z: -0.6, w: 0.28, h: 1.9, d: 0.28, c: B }
    ]);
  }

  /* ----------------------- behaviour ----------------------- */

  // HUNTING (stamina model). A predator roams until a huntable prey strays
  // within DETECT_RANGE, then sprints. Sprinting drains the predator's
  // stamina; the prey's stamina drains while it flees and its speed sags as
  // it tires. Predator catches a winded prey (bodies touch) → a kill; predator
  // runs out of stamina first → the hunt fails and it rests. Numbers per
  // species (chaseMult / staminaDrain / fleeDrain) live in species.js.
  var DETECT_RANGE = 45;      // predator notices huntable prey this far off
  var FLEE_RANGE = 30;        // prey starts fleeing a predator this close
  var HUNT_COOLDOWN = 10;     // after a failed hunt, roam this long before re-hunting
  var FLEE_MIN = 0.5;         // flee-speed multiplier when stamina is empty
  var FLEE_MAX = 1.25;        // ...and when stamina is full
  var CATCH_MARGIN = 1.2;     // extra reach beyond touching radii for a catch

  // FIRE PANIC-FLEE (bushfire, world.js): the top-priority override — full panic,
  // above hunting/scavenging/normal-flee/grazing. Fire is sensed farther off than a
  // predator ever is, and it NEVER kills (this is movement-only; no stamina
  // bookkeeping, no carcass — population math is untouched). Every ground animal not
  // safe from it flees, INCLUDING predators (a lion runs from fire too); flyers are
  // above it, and the aquatic croc / waterbound hippo treat the water as refuge.
  var FIRE_PANIC_RANGE = 60;   // ~2x FLEE_RANGE — fire is noticed from farther away than a predator
  var FIRE_SPRINT_MULT = 1.4; // flat sprint multiplier, above FLEE_MAX (1.25) — fire is scarier than a predator

  // STARTLE CASCADE: a prey animal that's genuinely fleeing a nearby predator
  // alarms other prey around it, so a panic ripples outward even to animals
  // that never see the predator themselves.
  var STARTLE_RADIUS = 22;         // a real flee alarms prey within this
  var STARTLE_DURATION = 2.5;      // how long an alarmed (not directly threatened) animal keeps bolting
  var STARTLE_REBROADCAST = 1.5;   // re-broadcast interval while the real flee is ongoing (catches newcomers)
  var STARTLE_SPEED_MULT = 0.85;   // panic-run is a little less committed than fleeing an actual predator

  // PRIDE/CLAN SOCIAL (spec.social — lion, hyena): rival DOMINANT-SEX individuals
  // briefly face off when they wander close, then step apart — no damage/death,
  // purely a beat of territorial behaviour. The dominant sex is data-driven: males
  // for a normal pride (lion), but FEMALES for a matriarchal clan (hyena, via
  // spec.femaleRank — see dominantSexOf()). Matriarch-led wander (oldest living
  // female leads either species) lives in pickTarget()/matriarchOf().
  var SPAR_RANGE = 14;        // dominant-sex individuals within this of each other trigger a face-off
  var SPAR_DURATION = 3.5;    // seconds spent standing off before separating
  var SPAR_COOLDOWN = 25;     // seconds before either party may spar again

  // NOCTURNAL gating (day/night cycle, world.js): light-touch multipliers only —
  // detection/flee RANGE and rest DURATION shift, but breed/energy/cap/death-floor
  // math is untouched, so the population balance tuned separately stays intact.
  var NIGHT_DETECT_MULT = 1.25;  // predators sense prey farther in the dark (nocturnal hunters)
  var NIGHT_FLEE_RANGE_MULT = 0.8;  // prey spot a predator later at night
  var NIGHT_REST_MULT = 1.6;     // non-predators settle down longer overnight

  // GRASS-AS-RESOURCE gating (world.js supplies the patches + regrowth; this is
  // just how fast a grazer eats one down and when it gives up on a bare patch).
  var GRAZE_RATE = 0.045;        // biomass/sec a single grazer drains from its cached patch
  var GRAZE_LOW = 0.15;          // below this, the patch reads as "grazed out"
  var GRAZE_LEAVE_EARLY = 0.4;   // modeTimer is capped to this so a grazed-out rest ends within ~0.4s

  // CARCASS LIFECYCLE. On a kill the prey becomes a carcass (lies on its side).
  // Only ONE carcass per PREDATOR SPECIES is active at a time (activeCarcasses,
  // below) — no predator of that species starts a new hunt while its own is
  // running (other species are unaffected). Phases: killer + nearby pride feed for FEED_SECS, then
  // leave; hyenas move in and clean up for SCAVENGE_SECS; then the carcass
  // vanishes and the same animal respawns as a juvenile that grows over GROW_SECS.
  var FEED_SECS = 12;
  var SCAVENGE_SECS = 12;
  var BONES_SECS = 35;        // skeleton lies on the plain this long before it vanishes (~60s total corpse)
  var GROW_SECS = 30;
  var JUV_SCALE = 0.4;        // juvenile starts at this fraction of adult size
  var GATHER_RADIUS = 60;     // pride-mates within this of the kill join the feed
  // activeCarcasses = one PREDATION-carcass lock PER PREDATOR SPECIES (paces hunting:
  // no new hunt for THAT species while its own lock is set). Scoped per-species (not
  // one global lock) because a single shared lock across every ground predator was a
  // severe bottleneck: FEED_SECS+SCAVENGE_SECS+BONES_SECS is a ~59s cycle, and with
  // 4 predator species all blocking each other over ANY of their kills, the lock was
  // measured held ~90% of the time — starving lions (and everyone else) even while
  // completely unrelated species (e.g. a cheetah's kill) held it. Per-species keeps
  // the flavor ("a pride shares one kill at a time") without cross-species starvation.
  // Natural (old-age) deaths make their OWN carcasses that do NOT take any lock and do
  // NOT block hunting — scavengers find any carcass via nearestCarcass(), so several
  // can decompose at once, capped at MAX_CARCASSES to keep the plain from filling up.
  var activeCarcasses = {};   // { [predatorSpeciesKey]: carcass }
  var MAX_CARCASSES = 5;      // most bodies (predation + natural) lying around at once

  /* ---------------- POPULATION DYNAMICS ----------------
     Every animal ages, dies of old age, and its species reproduces up to a cap.
     Predators additionally run on ENERGY: feeding refills it, time drains it —
     well-fed predators breed, starving ones die (so their numbers track how well
     they hunt). Two safety nets stop anything going extinct: predators pause
     hunting a prey species that falls to HUNT_FLOOR (letting it recover), and no
     species may be reduced below DEATH_FLOOR by any cause.
     Pre-allocation: spawnAll builds `cap` of each species up front; only `count`
     start alive, the rest sit dormant (invisible, un-simulated) until born. */
  var ECO_TICK     = 0.5;        // demographic step runs this often (seconds)
  var DEATH_FLOOR  = 2;          // no species may drop below this many living, any cause
  var HUNT_FLOOR   = 3;          // predators stop hunting a prey species at/below this (recovery)
  var ENERGY_DRAIN = 0.012;      // predator energy lost per second (empties in ~80s unfed)
  var ENERGY_FEED  = 0.16;       // predator energy gained per second while feeding at a kill
  var BREED_ENERGY = 0.7;        // a predator must be at least this fed to breed
  var BREED_COST   = 0.4;        // energy a predator spends producing offspring
  var HERB_LIFE = [220, 420], PRED_LIFE = [300, 540];   // lifespan range (s) by type
  var HERB_BREED = [16, 30],  PRED_BREED = [22, 40];     // seconds between birth attempts
  var CAP_MULT = 1.7;            // default cap = round(count * this)

  var POP = null;                // the shared population array (set by spawnAll)
  var WORLD_REF = null;          // the world object (set by spawnAll) — stepEcosystem reads .calvingBoost from it
  var speciesCount = {};         // key -> living count (alive + growing), refreshed each ECO_TICK
  var breedTimer = {};           // key -> seconds until this species' next birth attempt
  var ecoAccum = 0;              // dt accumulator for the ECO_TICK throttle

  function capFor(spec)   { return spec.cap || Math.max(spec.count + 2, Math.round(spec.count * CAP_MULT)); }
  function lifeRange(spec){ return spec.lifespan || (spec.predator ? PRED_LIFE : HERB_LIFE); }
  function breedRange(spec){ return spec.breedSecs || (spec.predator ? PRED_BREED : HERB_BREED); }
  // "calving after rains": during the wet-season plateau (world.js calvingBoost),
  // herbivores roll a HALVED breed-timer range so births cluster right after the
  // rains — predators are untouched (their breeding is already gated on being
  // well-fed, not on a season).
  function rolledBreedTimer(spec) {
    var r = breedRange(spec);
    var mult = (!spec.predator && WORLD_REF && WORLD_REF.calvingBoost) ? 0.5 : 1;
    return range(r[0] * mult, r[1] * mult);
  }
  function huntFloorFor(spec){ return spec.huntFloor != null ? spec.huntFloor : HUNT_FLOOR; }
  function deathFloorFor(spec){ return spec.deathFloor != null ? spec.deathFloor : DEATH_FLOOR; }
  // which sex leads rank contests for this spec.social species — 'male' for a
  // normal pride (lion), 'female' for a matriarchal clan (hyena, spec.femaleRank)
  function dominantSexOf(spec) { return spec.femaleRank ? 'female' : 'male'; }

  // TREE-CACHING (leopard). A `treeCache: true` predator only starts a hunt when
  // a tree is within CACHE_RANGE of it (otherwise it just roams — no tree, no
  // ambush). On a kill the carcass is hauled up into the canopy over HAUL_SECS,
  // fed on ALONE (no pride gather — solitary), and skips the scavenge phase
  // entirely (that's the whole point of caching: hyenas/vultures never reach it).
  var CACHE_RANGE = 25;
  var HAUL_SECS = 2.2;

  // THIRST + DRINKING. Land herbivores get thirsty over THIRST_MIN..MAX seconds,
  // walk to the water's edge, drink for DRINK_SECS, then roam again. The interval
  // is kept long vs DRINK_SECS so animals spend most of their time out on the
  // plain rather than crowding the pool. A prey standing at the bank to drink is
  // exactly what a crocodile ambushes (see updateAmbush / nearestDrinker).
  var THIRST_MIN = 60, THIRST_MAX = 95;   // seconds between drinks (randomized per animal)
  var DRINK_SECS = 5;                      // time spent drinking at the bank
  var DRINK_RANGE = 4;                     // within this of the bank = close enough to drink
  var MAX_AT_WATER = 3;                     // hard cap on animals committed to the pool at once (anti-crowding)
  var AMBUSH_RANGE = 28;                   // croc lunges at a drinker within this along the shore
  var LUNGE_OUT = 7;                       // how far past the water edge the croc may surge onto land

  function Organism(speciesKey, index, world, population) {
    var spec = SPECIES[speciesKey];
    this.speciesKey = speciesKey;
    this.spec = spec;
    this.index = index;
    this.label = spec.name + ' #' + index;
    this.population = population;          // shared array (hunt / flee / herd / collision)

    this.world = world;
    this.water = world.water;             // { x, z, r }
    this.obstacles = world.obstacles;     // [ { x, z, r, type } ]

    this.group = MODELS[speciesKey]();

    // SEX + MANE + SEX-SCALE (social species only, e.g. lion, hyena): rolled
    // BEFORE the initial scale is applied below so a femaleRank species' bigger
    // sex (this.sexScale) is already known at spawn, not just after growth.
    // Prides are mostly female — only males grow a mane. rollSex() is reused by
    // bornAsJuvenile() so every new cub gets its own fresh roll, not the
    // birth-slot's original sex.
    this.sex = null;
    this.sexScale = 1;      // per-instance adult-size multiplier; rollSex() may raise this
    if (spec.social) this.rollSex();

    this.group.scale.setScalar(spec.scale * this.sexScale);
    this.group.userData.organism = this;
    this.legs = this.group.userData.legs;
    this.wings = this.group.userData.wings;
    this.jaw = this.group.userData.jaw;                 // hippo lower jaw (yawns)
    this.teeth = this.group.userData.teeth;             // shown only while the mouth is open
    if (this.teeth) this.teeth.forEach(function (t) { t.visible = false; });
    if (this.jaw) { this.yawnPhase = -1; this.yawnCooldown = range(4, 12); }
    this.neck = this.group.userData.neck;               // grazers: hinged head (dips to graze)
    if (this.neck) {
      this.neckAngle = 0;              // current eased dip (0 = head up)
      this.grazePhase = -1;            // -1 = idle between dips; 0..1 = a dip in progress
      this.grazeCooldown = range(1, 5);
    }

    // collision footprint on the ground — NOT sex-scaled: computed once here from
    // spec.scale for the initial spawn cohort (a bigger femaleRank female keeps the
    // same footprint as her spawn-mates); updateGrowth() DOES recompute this from
    // the sex-scaled adultScale for any animal that grows up in-sim, so the mismatch
    // is limited to the very first generation's collision radius (visual scale is
    // still correct everywhere) — not worth the extra churn to unify.
    this.radius = 1.6 * spec.scale + 0.6;

    this.bounds = world.radius - 12;
    this.heading = Math.random() * Math.PI * 2;
    this.phase = Math.random() * Math.PI * 2;
    this.gaitPhase = this.phase;   // accumulates each frame — avoids leg-speed jumps
    this.speedNow = 0;
    this.bank = 0;
    this.stuck = 0;                // seconds spent trying-but-not-moving
    this.chaseTime = 0;           // seconds spent in the current hunt
    this.huntCooldown = 0;        // seconds until this predator may hunt again
    this.target = new THREE.Vector3();

    this.stamina = 1;             // 0..1 sprint reserve (predators chase / prey flee)
    this.state = 'alive';         // 'alive' | 'carcass' | 'growing'
    this.feedingOn = null;        // carcass this predator is feeding at (or null)
    this.huntTarget = null;       // prey/carcass the steering must not repel from
    this.carcassPhase = null;     // 'feed' | 'scavenge' while state === 'carcass'
    this.carcassTimer = 0;
    this.lockSpecies = null;      // predation carcass only: which predator species' hunt-lock this holds (see makeKill/carcassDone)
    this.growTimer = 0;
    this.followParent = null;     // while growing: an adult this calf trails (see pickTarget)
    this.grazePatch = null;       // grazers: the grass-resource patch cached on enterRest (see update())
    this.alarmTimer = 0;          // startle cascade: seconds left of panic-running from a nearby bolt (not a direct threat)
    this.alarmFrom = null;        // {x,z} — the position the panic-run flees away from
    this.alarmBroadcastCooldown = 0;   // throttles re-broadcasting while a real flee is ongoing
    this.sparTimer = 0;           // social males: seconds left in a face-off with sparRival
    this.sparRival = null;
    this.sparCooldown = 0;        // social dominant-sex: seconds before this one may spar again
    this.adultScale = spec.scale * this.sexScale; // full-grown size (juveniles lerp up to this); sex-scaled for femaleRank species

    this.host = null;             // percher: the animal it is currently riding / approaching
    this.ambushing = false;       // aquatic predator (croc) mid-lunge at a drinker (relaxes water clamp)

    // demographics: age up to a per-individual lifespan; predators also carry energy
    this.lifespan = range(lifeRange(spec)[0], lifeRange(spec)[1]);
    this.age = 0;                 // spawnAll staggers this for the initial alive cohort
    this.energy = 0.6;            // predators only (fed by kills, drained by time)
    this.dieTimer = 0;

    if (spec.flying) {
      this.altitude = spec.cruiseAlt                     // low for small birds, high for soarers
        ? range(spec.cruiseAlt[0], spec.cruiseAlt[1])
        : range(34, 54);                                 // cruising height
      var fa = Math.random() * Math.PI * 2, fr = Math.random() * this.bounds;
      this.group.position.set(Math.cos(fa) * fr, this.altitude, Math.sin(fa) * fr);
      this.pickAirTarget();
      if (spec.percher) {                                // oxpecker: fly ↔ perch state machine
        this.flyMode = 'fly';
        this.searchTimer = range(2, 5);                  // soar a little before seeking a host
        this.perchTimer = 0;
      }
      if (spec.scavenger) this.vultState = 'soar';       // vulture: soar ↔ descend ↔ feed ↔ ascend at a carcass
      return;
    }

    // ground animals: spawn at a legal spot, then start in a rest phase
    // (staggered so the whole savanna doesn't step off together)
    this.placeOnGround();
    this.lastX = this.group.position.x;
    this.lastZ = this.group.position.z;
    this.mode = 'rest';
    this.modeTimer = range(0, spec.restSecs || 6);

    // thirst clock (land herbivores only — see canThirst). Staggered first drink
    // so the whole herd doesn't march to the pool at the same moment.
    this.thirstMax = range(THIRST_MIN, THIRST_MAX);
    this.thirst = Math.random() * this.thirstMax;   // full-range stagger: first drinks spread across the whole cycle
    this.drinkTimer = 0;
  }

  // social species only: roll this individual's sex, sync the mane's visibility
  // to it (males only — hyena has no mane mesh, getObjectByName is null-guarded
  // below), and set its sexScale (femaleRank species only: the dominant, larger
  // sex gets a bigger adult size — see spec.femaleRank / dominantSexOf). Called
  // once in the constructor and again by bornAsJuvenile() so a slot's REBORN
  // occupant gets a fresh roll instead of inheriting whatever sex + size the
  // slot happened to start with.
  Organism.prototype.rollSex = function () {
    var spec = this.spec;
    this.sex = Math.random() < (spec.maleRatio != null ? spec.maleRatio : 0.5) ? 'male' : 'female';
    this.sexScale = (spec.femaleRank && this.sex === 'female') ? 1.12 : 1.0;
    var mane = this.group.getObjectByName('mane');
    if (mane) mane.visible = this.sex === 'male';
  };

  /* ---- spawn placement ---- */

  Organism.prototype.placeOnGround = function () {
    var pos = this.group.position;
    // herd / pack species spawn near an already-placed group-mate (tight start)
    var anchor = (this.spec.herd || this.spec.pack) ? this.herdAnchor() : null;
    for (var tries = 0; tries < 40; tries++) {
      var a, r, x, z;
      if (this.spec.aquatic) {                          // inside the watering hole
        a = Math.random() * Math.PI * 2; r = Math.random() * (this.water.r - this.radius - 2);
        x = this.water.x + Math.cos(a) * r; z = this.water.z + Math.sin(a) * r;
      } else if (this.spec.waterbound) {                // in or just around the hole
        a = Math.random() * Math.PI * 2; r = Math.random() * (this.water.r + 6);
        x = this.water.x + Math.cos(a) * r; z = this.water.z + Math.sin(a) * r;
      } else if (anchor) {                              // clustered beside the herd
        a = Math.random() * Math.PI * 2; r = range(this.radius + 2, 14);
        x = anchor.x + Math.cos(a) * r; z = anchor.z + Math.sin(a) * r;
      } else {
        a = Math.random() * Math.PI * 2; r = 8 + Math.random() * (this.bounds - 8);
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      }
      pos.set(x, 0, z);
      if (this.legalSpot(x, z)) break;
    }
    this.resolveCollisions(pos);
  };

  // the first already-spawned member of this species (herd seed), else null
  Organism.prototype.herdAnchor = function () {
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o !== this && o.speciesKey === this.speciesKey && o.state === 'alive') return o.group.position;
    }
    return null;
  };

  // clear of water (or inside it, for aquatic) and clear of every prop
  Organism.prototype.legalSpot = function (x, z) {
    var inWater = Math.hypot(x - this.water.x, z - this.water.z) < this.water.r + this.radius;
    if (this.spec.aquatic) { if (!inWater) return false; }
    else if (this.spec.waterbound) {                    // must stay near the hole (in or around)
      if (Math.hypot(x - this.water.x, z - this.water.z) > this.water.r + 8) return false;
    }
    else if (inWater) return false;
    for (var i = 0; i < this.obstacles.length; i++) {
      var o = this.obstacles[i];
      if (Math.hypot(x - o.x, z - o.z) < o.r + this.radius) return false;
    }
    return true;
  };

  /* ---- target picking (dispatches on behaviour flags) ---- */

  // nearest grown adult of the same species (a calf's follow-parent), or null
  Organism.prototype.nearestAdult = function () {
    var best = null, bestD = Infinity, pos = this.group.position;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o === this || o.speciesKey !== this.speciesKey || o.state !== 'alive') continue;
      var d = pos.distanceTo(o.group.position);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  };

  Organism.prototype.pickTarget = function () {
    var spec = this.spec, t = this.target;
    // a growing calf trails a chosen adult: aim for a spot just beside it
    if (this.state === 'growing' && this.followParent) {
      var par = this.followParent;
      if (par.state === 'alive') {
        var pp = par.group.position, fa = Math.random() * Math.PI * 2, fr = range(2, 6);
        t.set(pp.x + Math.cos(fa) * fr, 0, pp.z + Math.sin(fa) * fr);
        this.sanitizeTarget(t); return;
      }
      this.followParent = null;                         // parent died — rejoin normal wander
    }
    if (spec.aquatic) {                                 // a point still inside the water
      var wa = Math.random() * Math.PI * 2, wr = Math.random() * (this.water.r - this.radius - 2);
      t.set(this.water.x + Math.cos(wa) * wr, 0, this.water.z + Math.sin(wa) * wr);
      return;
    }
    if (spec.waterbound) {                              // stay in / around the hole; don't sanitize (that pushes out of water)
      var la = Math.random() * Math.PI * 2, lr = Math.random() * (this.water.r + 6);
      t.set(this.water.x + Math.cos(la) * lr, 0, this.water.z + Math.sin(la) * lr);
      return;
    }
    if (spec.browser) {                                 // head to a spot beside a random tree
      var tree = this.randomTree();
      if (tree) {
        var ba = Math.random() * Math.PI * 2, bd = tree.r + this.radius + range(2, 6);
        t.set(tree.x + Math.cos(ba) * bd, 0, tree.z + Math.sin(ba) * bd);
        this.sanitizeTarget(t); return;
      }
    }
    if (spec.herd || spec.pack) {                       // stay near the herd/pack centre
      var c = this.herdCentroid();
      // social species (lion): wander toward the matriarch rather than the flat
      // pack average — SHE effectively leads, since everyone else targets near
      // her. The matriarch herself falls through to the plain centroid below
      // (nothing to lead toward but herself).
      if (spec.social) {
        var matriarch = this.matriarchOf();
        if (matriarch && matriarch !== this) {
          var mp = matriarch.group.position;
          var ma = Math.random() * Math.PI * 2, mr = range(4, 16);
          t.set(mp.x + Math.cos(ma) * mr, 0, mp.z + Math.sin(ma) * mr);
          this.sanitizeTarget(t); return;
        }
      }
      // grazers bias their next spot toward whichever of a few candidates has the
      // healthiest grass — this is what makes overgrazing actually push a herd to
      // move on, instead of it just re-wandering back onto the same bare dirt.
      if (spec.restMode === 'graze' && this.world.grassPatchAt) {
        var bestX = 0, bestZ = 0, bestBio = -1;
        for (var gi = 0; gi < 3; gi++) {
          var ha2 = Math.random() * Math.PI * 2, hr2 = range(4, 16);
          var cx2 = c.x + Math.cos(ha2) * hr2, cz2 = c.z + Math.sin(ha2) * hr2;
          var bio = this.world.grassPatchAt(cx2, cz2).biomass;
          if (bio > bestBio) { bestBio = bio; bestX = cx2; bestZ = cz2; }
        }
        t.set(bestX, 0, bestZ);
        this.sanitizeTarget(t); return;
      }
      var ha = Math.random() * Math.PI * 2, hr = range(4, 16);
      t.set(c.x + Math.cos(ha) * hr, 0, c.z + Math.sin(ha) * hr);
      this.sanitizeTarget(t); return;
    }
    var a = Math.random() * Math.PI * 2, r = Math.random() * this.bounds;  // default wander
    t.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    this.sanitizeTarget(t);
  };

  Organism.prototype.randomTree = function () {
    var trees = [];
    for (var i = 0; i < this.obstacles.length; i++)
      if (this.obstacles[i].type === 'tree') trees.push(this.obstacles[i]);
    return trees.length ? trees[Math.floor(Math.random() * trees.length)] : null;
  };

  Organism.prototype.herdCentroid = function () {
    var sx = 0, sz = 0, n = 0;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o.speciesKey !== this.speciesKey || o.state !== 'alive') continue;
      sx += o.group.position.x; sz += o.group.position.z; n++;
    }
    if (!n) return { x: this.group.position.x, z: this.group.position.z };
    return { x: sx / n, z: sz / n };
  };

  // social species (lion): the oldest living female of this species — pride
  // members wander toward HER rather than the flat pack average (see
  // pickTarget). Returns null if none found (e.g. she just died, or this
  // organism itself is the only female alive).
  Organism.prototype.matriarchOf = function () {
    var best = null, bestAge = -1;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o.speciesKey !== this.speciesKey || o.state !== 'alive' || o.sex !== 'female') continue;
      if (o.age > bestAge) { bestAge = o.age; best = o; }
    }
    return best;
  };

  // keep a ground target inside the plain and out of the water
  Organism.prototype.sanitizeTarget = function (v) {
    var d = Math.hypot(v.x, v.z);
    if (d > this.bounds) { v.x *= this.bounds / d; v.z *= this.bounds / d; }
    var wx = v.x - this.water.x, wz = v.z - this.water.z, wd = Math.hypot(wx, wz);
    var need = this.water.r + this.radius + 3;
    if (wd < need && wd > 0.001) { v.x = this.water.x + wx / wd * need; v.z = this.water.z + wz / wd * need; }
  };

  Organism.prototype.enterWalk = function () {
    this.mode = 'walk';
    this.modeTimer = this.spec.walkSecs || 6;
    this.pickTarget();
  };
  Organism.prototype.enterRest = function () {
    this.mode = 'rest';
    // non-predators settle in for longer once night falls (predators/scavengers
    // are driven by hunt/scavenge timers elsewhere, not this idle cycle, so they're excluded)
    var mult = (!this.spec.predator && !this.spec.scavenger && this.world.isNight) ? NIGHT_REST_MULT : 1;
    this.modeTimer = (this.spec.restSecs || 6) * mult;
    // grazers cache the patch they're standing on so grazing (see update()) is a
    // cheap field read every frame instead of a grid lookup every frame
    if (this.spec.restMode === 'graze' && this.world.grassPatchAt) {
      this.grazePatch = this.world.grassPatchAt(this.group.position.x, this.group.position.z);
    }
  };

  // Which animals feel thirst: land herbivores. Excludes flyers, the aquatic croc
  // and the waterbound hippo (already at the water), and predators/scavengers
  // (their movement is driven by hunting/scavenging, not thirst).
  Organism.prototype.canThirst = function () {
    var s = this.spec;
    return !s.flying && !s.aquatic && !s.waterbound && !s.predator && !s.scavenger;
  };

  // how many animals are currently committed to the pool (walking in OR drinking).
  // A newly-thirsty animal only heads to the water while this is under MAX_AT_WATER,
  // so arrivals are spread out instead of the whole herd mobbing the bank at once.
  Organism.prototype.countDrinking = function () {
    var n = 0;
    for (var i = 0; i < this.population.length; i++)
      if (this.population[i].mode === 'drink') n++;
    return n;
  };

  // A point right on the water's edge to walk up to and drink. NOT sanitized
  // (sanitizeTarget would push it back off the water), and steerHeading skips its
  // water-repel while mode === 'drink' so the animal can actually reach the bank.
  Organism.prototype.pickDrinkTarget = function () {
    var a = Math.random() * Math.PI * 2;
    var r = this.water.r + this.radius + 1;
    this.target.set(this.water.x + Math.cos(a) * r, 0, this.water.z + Math.sin(a) * r);
  };

  /* ---- collision: push out of props / water / other animals ---- */

  Organism.prototype.resolveCollisions = function (pos) {
    var i, o, dx, dz, d, min;
    for (i = 0; i < this.obstacles.length; i++) {           // trees + rocks
      o = this.obstacles[i];
      dx = pos.x - o.x; dz = pos.z - o.z; d = Math.hypot(dx, dz); min = o.r + this.radius;
      if (d < min && d > 0.0001) { pos.x = o.x + dx / d * min; pos.z = o.z + dz / d * min; }
    }
    dx = pos.x - this.water.x; dz = pos.z - this.water.z; d = Math.hypot(dx, dz);
    if (this.spec.aquatic) {                                // crocodile: stay INSIDE the hole
      // ...unless mid-ambush: then it may surge LUNGE_OUT past the edge onto the bank
      var maxR = this.ambushing ? this.water.r + LUNGE_OUT : this.water.r - this.radius - 1;
      if (d > maxR && d > 0.0001) { pos.x = this.water.x + dx / d * maxR; pos.z = this.water.z + dz / d * maxR; }
    } else if (this.spec.waterbound) {                      // hippo: in OR around, but never far off — leash to the hole
      var leashR = this.water.r + 8;
      if (d > leashR && d > 0.0001) { pos.x = this.water.x + dx / d * leashR; pos.z = this.water.z + dz / d * leashR; }
    } else {                                                // everyone else: stay OUT of the water
      min = this.water.r + this.radius;
      if (d < min && d > 0.0001) { pos.x = this.water.x + dx / d * min; pos.z = this.water.z + dz / d * min; }
    }
    for (i = 0; i < this.population.length; i++) {          // other land animals
      o = this.population[i];
      if (o === this || o.spec.flying || o.state === 'dormant' || o.state === 'dying') continue;
      dx = pos.x - o.group.position.x; dz = pos.z - o.group.position.z; d = Math.hypot(dx, dz);
      min = this.radius + o.radius;
      if (d < min && d > 0.0001) { pos.x = o.group.position.x + dx / d * min; pos.z = o.group.position.z + dz / d * min; }
    }
  };

  // heading toward a goal, bent away from (and around) nearby props, water,
  // and other animals — a light steering "path find" so nothing rams or wedges.
  // `ignore` (optional) = one organism to NOT repel from — the prey a predator
  // is closing on, or the carcass it is gathering at — so it can actually reach it.
  Organism.prototype.steerHeading = function (goal, ignore) {
    var pos = this.group.position;
    var vx = goal.x - pos.x, vz = goal.z - pos.z;
    var vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
    var look = this.radius + 6, i, o, dx, dz, d, rr, push, op;

    // props: push away + a tangent so the animal slips around the side
    for (i = 0; i < this.obstacles.length; i++) {
      o = this.obstacles[i];
      dx = pos.x - o.x; dz = pos.z - o.z; d = Math.hypot(dx, dz); rr = o.r + look;
      if (d < rr && d > 0.0001) {
        push = (rr - d) / rr;
        vx += dx / d * push * 1.5; vz += dz / d * push * 1.5;
        vx += -dz / d * push * 0.8; vz += dx / d * push * 0.8;      // tangent (round it)
      }
    }

    // water (skip for aquatic / waterbound — they want to enter it; and skip
    // while heading to the bank to drink, else the repel keeps it off the water)
    if (!this.spec.aquatic && !this.spec.waterbound && this.mode !== 'drink') {
      dx = pos.x - this.water.x; dz = pos.z - this.water.z; d = Math.hypot(dx, dz); rr = this.water.r + look;
      if (d < rr && d > 0.0001) { push = (rr - d) / rr; vx += dx / d * push * 1.8; vz += dz / d * push * 1.8; }
    }

    // other land animals: repel + a consistent right-side tangent so two animals
    // meeting head-on pass each other instead of deadlocking
    for (i = 0; i < this.population.length; i++) {
      o = this.population[i];
      if (o === this || o === ignore || o.spec.flying || o.state === 'dormant' || o.state === 'dying') continue;
      op = o.group.position;
      dx = pos.x - op.x; dz = pos.z - op.z; d = Math.hypot(dx, dz); rr = this.radius + o.radius + 5;
      if (d < rr && d > 0.0001) {
        push = (rr - d) / rr;
        vx += dx / d * push * 1.3; vz += dz / d * push * 1.3;
        vx += dz / d * push * 0.7; vz += -dx / d * push * 0.7;      // veer to one side
      }
    }

    return Math.atan2(-vz, vx);
  };

  // a far waypoint in the sky; low turn rate makes wide, lazy circles
  Organism.prototype.pickAirTarget = function () {
    var a = Math.random() * Math.PI * 2;
    var r = range(0.4, 0.9) * this.bounds;
    this.target.set(Math.cos(a) * r, this.altitude + range(-7, 7), Math.sin(a) * r);
    this.retargetIn = range(6, 12);
  };

  Organism.prototype.nearestPrey = function () {
    var best = null, bestD = Infinity;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (!o.spec.huntable || o.state !== 'alive') continue;  // only zebra/gazelle/wildebeest, and only live adults
      if ((speciesCount[o.speciesKey] || 0) <= huntFloorFor(o.spec)) continue;  // protected — recovering from low numbers
      var d = this.group.position.distanceTo(o.group.position);
      if (d < bestD) { bestD = d; best = o; }
    }
    return { prey: best, dist: bestD };
  };

  Organism.prototype.nearestPredator = function () {
    var best = null, bestD = Infinity;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (!o.spec.predator || o.spec.aquatic || o.state !== 'alive') continue;   // aquatic croc is hidden; dead/juvenile predators don't scare prey
      var d = this.group.position.distanceTo(o.group.position);
      if (d < bestD) { bestD = d; best = o; }
    }
    return { pred: best, dist: bestD };
  };

  // startle cascade: alarm nearby prey (not predators/scavengers/waterbound —
  // same eligibility as the flee branch that calls this) so a genuine flee
  // ripples outward even to animals that never see the predator themselves.
  Organism.prototype.broadcastAlarm = function () {
    var pos = this.group.position;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o === this || o.state !== 'alive') continue;
      var s = o.spec;
      if (s.predator || s.scavenger || s.waterbound) continue;
      if (pos.distanceTo(o.group.position) > STARTLE_RADIUS) continue;
      o.alarmTimer = Math.max(o.alarmTimer, STARTLE_DURATION);
      o.alarmFrom = { x: pos.x, z: pos.z };
    }
  };

  // nearest live huntable prey currently drinking at the bank (mode 'drink'), or
  // null. Used by an aquatic predator (croc) to pick an ambush target — it only
  // strikes animals that have come to the water, never ones out on the plain.
  Organism.prototype.nearestDrinker = function () {
    var best = null, bestD = Infinity, pos = this.group.position;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (!o.spec.huntable || o.state !== 'alive' || o.mode !== 'drink') continue;
      if ((speciesCount[o.speciesKey] || 0) <= huntFloorFor(o.spec)) continue;  // protected — recovering
      var d = pos.distanceTo(o.group.position);
      if (d < bestD) { bestD = d; best = o; }
    }
    return { prey: best, dist: bestD };
  };

  // nearest 'tree' obstacle within maxR (ground-plane distance), or null.
  // Used by treeCache predators (leopard) to gate hunting + find a cache spot.
  Organism.prototype.nearestTree = function (maxR) {
    var pos = this.group.position, best = null, bestD = Infinity;
    for (var i = 0; i < this.obstacles.length; i++) {
      var o = this.obstacles[i];
      if (o.type !== 'tree') continue;
      var d = Math.hypot(pos.x - o.x, pos.z - o.z);
      if (d < bestD) { bestD = d; best = o; }
    }
    return (best && bestD < maxR) ? best : null;
  };

  /* ---- pride/clan sparring (social dominant-sex only) ---- */

  // Returns { goal, speed } while a face-off is in progress (taking priority
  // over hunting/scavenging that frame), or null when this dominant-sex
  // individual isn't currently sparring — in which case it also scans for a
  // nearby rival (same species, same dominant sex) to START one. Callers only
  // ever invoke this for an organism whose sex already matches
  // dominantSexOf(this.spec) (see the predator/scavenger triggers in update()).
  Organism.prototype.updateSpar = function (dt) {
    if (this.sparCooldown > 0) this.sparCooldown -= dt;

    if (this.sparTimer > 0) {
      this.sparTimer -= dt;
      if (this.sparTimer <= 0 || !this.sparRival || this.sparRival.state !== 'alive') {
        var rival = this.sparRival;
        this.sparRival = null;
        if (!rival) return null;
        // step apart before resuming normal roam/hunt behaviour
        var pos = this.group.position;
        var away = pos.clone().sub(rival.group.position).setY(0);
        if (away.lengthSq() < 0.001) away.set(1, 0, 0);
        away.normalize();
        this._flee = this._flee || new THREE.Vector3();
        this._flee.set(pos.x + away.x * 20, 0, pos.z + away.z * 20);
        return { goal: this._flee, speed: this.spec.speed * 0.8 };
      }
      // holding the face-off: ease-turn to face the rival, but don't translate
      var rp = this.sparRival.group.position, hp = this.group.position;
      var desired = Math.atan2(-(rp.z - hp.z), rp.x - hp.x);
      var diff = desired - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, 4 * dt);
      return { goal: hp, speed: 0 };
    }

    if (this.sparCooldown > 0) return null;
    var domSex = dominantSexOf(this.spec);
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o === this || o.speciesKey !== this.speciesKey || o.sex !== domSex || o.state !== 'alive') continue;
      if (o.sparTimer > 0 || o.sparCooldown > 0) continue;   // already busy or just finished one
      if (this.group.position.distanceTo(o.group.position) < SPAR_RANGE) {
        this.sparTimer = SPAR_DURATION; this.sparRival = o;
        o.sparTimer = SPAR_DURATION; o.sparRival = this;
        this.sparCooldown = SPAR_COOLDOWN; o.sparCooldown = SPAR_COOLDOWN;
        return { goal: this.group.position, speed: 0 };
      }
    }
    return null;
  };

  /* ---- hunting (predators): stamina-gated chase, catch, then feed ---- */

  // Returns { goal, speed } while engaged (chasing OR walking-in/standing at a
  // kill), or null when the predator is idle (roam + recover via walk/rest).
  Organism.prototype.updateHunt = function (dt) {
    var spec = this.spec, pos = this.group.position;
    this.huntCooldown = Math.max(0, this.huntCooldown - dt);

    // already assigned to a carcass? walk in and feed (recovering stamina)
    if (this.feedingOn) {
      var c = this.feedingOn;
      // 'haul' included so a treeCache predator stays assigned (and its climb-y
      // keeps tracking the rising carcass, see update()) while the kill is being
      // dragged up — not just once it's already hanging in the canopy.
      if (c.state === 'carcass' && (c.carcassPhase === 'haul' || c.carcassPhase === 'feed')) {
        this.huntTarget = c;
        this.stamina = Math.min(1, this.stamina + spec.staminaRecover * dt);
        if (pos.distanceTo(c.group.position) > this.radius + 4)
          return { goal: c.group.position, speed: spec.speed };   // still walking in
        return { goal: c.group.position, speed: 0 };              // arrived — stand and feed
      }
      this.feedingOn = null; this.enterRest();                    // feed phase ended
    }

    // start / continue a hunt — but never while THIS SPECIES already has a carcass cycle running
    var canHunt = this.huntCooldown <= 0 && !activeCarcasses[this.speciesKey];
    // treeCache predators (leopard) only START a hunt near a tree to haul the kill
    // into — no gate once already chasing (this.huntTarget set), so a prey that
    // wanders off the tree mid-chase doesn't abort an ambush already underway.
    if (canHunt && spec.treeCache && !this.huntTarget && !this.nearestTree(CACHE_RANGE)) canHunt = false;
    var np = canHunt ? this.nearestPrey() : { prey: null, dist: Infinity };
    var detectRange = DETECT_RANGE * (this.world.isNight ? NIGHT_DETECT_MULT : 1);
    if (np.prey && np.dist < detectRange) {
      this.huntTarget = np.prey;
      this.stamina -= spec.staminaDrain * dt;
      if (this.stamina <= 0) {                     // gassed out — the hunt fails
        this.stamina = 0; this.huntCooldown = HUNT_COOLDOWN; this.enterRest();
        this.huntTarget = null;
        return null;
      }
      if (np.dist < this.radius + np.prey.radius + CATCH_MARGIN) {
        this.makeKill(np.prey);                    // bodies touch → catch
        return { goal: np.prey.group.position, speed: 0 };
      }
      return { goal: np.prey.group.position, speed: spec.speed * (spec.chaseMult || 1.18) };
    }

    this.huntTarget = null;
    this.stamina = Math.min(1, this.stamina + spec.staminaRecover * dt);   // roam & recover
    return null;
  };

  /* ---- ambush (aquatic croc): lurk in the pool, lunge at prey drinking at the
     bank. Returns { goal, speed } while lunging / feeding, or null when idle
     (croc then roams inside the water via the normal walk/rest cycle). ---- */
  Organism.prototype.updateAmbush = function (dt) {
    var spec = this.spec, pos = this.group.position;
    this.huntCooldown = Math.max(0, this.huntCooldown - dt);

    // holding a kill on the bank? walk in and feed, then clear
    if (this.feedingOn) {
      var c = this.feedingOn;
      if (c.state === 'carcass' && c.carcassPhase === 'feed') {
        this.huntTarget = c;
        if (pos.distanceTo(c.group.position) > this.radius + 4)
          return { goal: c.group.position, speed: spec.speed };
        return { goal: c.group.position, speed: 0 };            // arrived — feed
      }
      this.feedingOn = null; this.ambushing = false; this.enterRest();
    }

    var canHunt = this.huntCooldown <= 0 && !activeCarcasses[this.speciesKey];
    var nd = canHunt ? this.nearestDrinker() : { prey: null, dist: Infinity };
    if (nd.prey) {
      if (nd.dist < AMBUSH_RANGE) {                             // close enough — explode out of the water
        this.huntTarget = nd.prey; this.ambushing = true;
        if (nd.dist < this.radius + nd.prey.radius + CATCH_MARGIN) {
          this.makeKill(nd.prey);                               // bodies touch → seized at the bank
          return { goal: nd.prey.group.position, speed: 0 };
        }
        return { goal: nd.prey.group.position, speed: spec.speed * (spec.chaseMult || 1.7) };
      }
      if (nd.dist < AMBUSH_RANGE + 30) {                        // stalk: drift (still submerged) to the near shore
        this.huntTarget = null; this.ambushing = false;         // clamp keeps it in the pool until it's in lunge range
        return { goal: nd.prey.group.position, speed: spec.speed * 0.7 };
      }
    }

    this.huntTarget = null; this.ambushing = false;             // no drinker in reach → sink back and roam
    return null;
  };

  // Turn a prey into a carcass. Normally the killer's nearby pride is rallied to
  // feed on the ground; a treeCache predator (leopard) instead hauls it up into
  // the nearest tree and feeds alone (see the TREE-CACHING note above).
  Organism.prototype.makeKill = function (prey) {
    prey.lockSpecies = this.speciesKey;   // which predator species' hunt-lock this carcass holds (see carcassDone)
    prey.state = 'carcass';
    prey.speedNow = 0;
    if (prey.neck) { prey.grazePhase = -1; prey.neckAngle = 0; prey.neck.rotation.z = 0; }  // head up on the corpse
    prey.group.rotation.order = 'YXZ';                       // yaw first, then roll about the body's own axis
    prey.group.rotation.set(Math.PI / 2, prey.heading, 0);   // tip onto its side

    prey.treeCached = false;
    var tree = this.spec.treeCache ? this.nearestTree(CACHE_RANGE) : null;
    if (tree) {
      prey.treeCached = true;
      prey.cacheTarget = {
        x: tree.x + range(-0.6, 0.6),
        y: tree.forkY || ((tree.canopyY || 9) * 0.72),   // the ~3/4-height Y-fork (see world.js acacia)
        z: tree.z + range(-0.6, 0.6)
      };
      prey.carcassPhase = 'haul';
      prey.carcassTimer = HAUL_SECS;
      activeCarcasses[this.speciesKey] = prey;
      this.feedingOn = prey;                                  // solitary — only the killer feeds
      return;
    }

    prey.carcassPhase = 'feed';
    prey.carcassTimer = FEED_SECS;
    prey.group.position.y = 0.7 * prey.adultScale;            // settle the body on the ground
    activeCarcasses[this.speciesKey] = prey;

    for (var i = 0; i < this.population.length; i++) {        // killer + same-species pride nearby
      var o = this.population[i];
      if (o.spec.predator && !o.spec.aquatic && o.state === 'alive' && o.speciesKey === this.speciesKey &&
          o.group.position.distanceTo(prey.group.position) < GATHER_RADIUS) {
        o.feedingOn = prey;
      }
    }
    this.feedingOn = prey;
  };

  // Carcass timeline: predators feed → leave → hyenas clean up → respawn.
  // A treeCached kill skips straight from 'haul' to 'feed' to respawn — no
  // scavenge phase, since the whole point of caching it in the tree is that
  // ground scavengers never get a shot at it.
  Organism.prototype.updateCarcass = function (dt) {
    this.carcassTimer -= dt;
    if (this.carcassPhase === 'haul') {                        // dragged up into the canopy
      var k = Math.min(1, 4 * dt);
      var p = this.group.position, c = this.cacheTarget;
      p.x += (c.x - p.x) * k; p.y += (c.y - p.y) * k; p.z += (c.z - p.z) * k;
      if (this.carcassTimer <= 0) { this.carcassPhase = 'feed'; this.carcassTimer = FEED_SECS; }
      return;
    }
    if (this.carcassPhase === 'feed') {
      if (this.carcassTimer <= 0) {
        if (this.treeCached) { this.carcassDone(); return; }   // cached kill eaten — gone from the population
        this.carcassPhase = 'scavenge';
        this.carcassTimer = SCAVENGE_SECS;
        // release the hunt-lock NOW, not at full carcassDone() — no predator of this
        // species is still engaged with this kill past this point (everyone below
        // just walked away), so there's no reason to keep the REST of that species
        // locked out of hunting for the whole remaining scavenge+bones decay (~47s
        // more). Without this, one kill could starve its own species' other members —
        // the lock's total held time drops from ~59s to ~FEED_SECS, matching what a
        // treeCached (leopard) kill already gets via its early carcassDone() above.
        if (this.lockSpecies && activeCarcasses[this.lockSpecies] === this) delete activeCarcasses[this.lockSpecies];
        for (var i = 0; i < this.population.length; i++) {     // predators walk away
          var o = this.population[i];
          if (o.feedingOn === this) { o.feedingOn = null; o.enterRest(); }
        }
      }
    } else if (this.carcassPhase === 'scavenge') {
      if (this.carcassTimer <= 0) {                            // flesh stripped → bare bones
        this.carcassPhase = 'bones';
        this.carcassTimer = BONES_SECS;
        this.showBones();
      }
    } else if (this.carcassTimer <= 0) {                       // 'bones' done → gone from the population
      this.carcassDone();
    }
  };

  // swap the tipped flesh model for the generic skeleton (built lazily, once,
  // then reused if this animal dies again). Keeps the group's on-side pose.
  Organism.prototype.showBones = function () {
    if (!this.skeleton) { this.skeleton = makeSkeleton(); this.group.add(this.skeleton); }
    var kids = this.group.children;
    for (var i = 0; i < kids.length; i++) if (kids[i] !== this.skeleton) kids[i].visible = false;
    this.skeleton.visible = true;
  };
  // restore the flesh model (called on respawn so the reborn animal isn't bones)
  Organism.prototype.hideBones = function () {
    if (!this.skeleton) return;
    this.skeleton.visible = false;
    var kids = this.group.children;
    for (var i = 0; i < kids.length; i++) if (kids[i] !== this.skeleton) kids[i].visible = true;
  };

  // Carcass finished (skeleton faded, or a cached kill eaten): the prey is GONE
  // from the population now — it does NOT respawn. Breeding elsewhere refills the
  // numbers, which is the whole point of the population system.
  Organism.prototype.carcassDone = function () {
    if (this.lockSpecies && activeCarcasses[this.lockSpecies] === this) delete activeCarcasses[this.lockSpecies];
    this.lockSpecies = null;
    this.carcassPhase = null;
    this.treeCached = false;
    this.cacheTarget = null;
    this.hideBones();
    this.deactivate();
  };

  // Put an organism to sleep: invisible, un-simulated, out of every scan. A dormant
  // slot is what breeding wakes up as a newborn (bornAsJuvenile).
  Organism.prototype.deactivate = function () {
    this.state = 'dormant';
    this.group.visible = false;
    this.feedingOn = null; this.huntTarget = null; this.ambushing = false;
    this.waterCarcass = false;
    this.mode = 'rest'; this.speedNow = 0;
    this.followParent = null;
    this.grazePatch = null;
    this.alarmTimer = 0; this.alarmFrom = null;
    this.sparTimer = 0; this.sparRival = null; this.sparCooldown = 0;
    if (this.skeleton) this.skeleton.visible = false;
    this.group.scale.setScalar(this.adultScale);            // reset so a future birth scales from clean
  };

  // Wake a dormant slot as a newborn: small, growing, placed near its herd, with a
  // fresh lifespan and (for predators) a starting energy.
  Organism.prototype.bornAsJuvenile = function () {
    this.hideBones();
    this.group.visible = true;
    this.state = 'growing';
    this.age = 0;
    this.lifespan = range(lifeRange(this.spec)[0], lifeRange(this.spec)[1]);
    this.energy = 0.6;
    this.stamina = 1;
    this.growTimer = GROW_SECS;
    this.carcassPhase = null; this.treeCached = false; this.cacheTarget = null;
    if (this.spec.social) {
      this.rollSex();   // fresh coin-flip — this newborn is a new individual, not the slot's original
      // re-derive adultScale from the FRESH sexScale — this cub may have rolled
      // the opposite sex from whoever last occupied this slot (femaleRank species
      // only; sexScale is always 1 otherwise, so this is a no-op for lion).
      this.adultScale = this.spec.scale * this.sexScale;
    }
    this.group.rotation.set(0, this.heading, 0);
    var s = this.adultScale * JUV_SCALE;
    this.group.scale.setScalar(s);
    this.radius = 1.6 * s + 0.6;
    if (!this.spec.flying) {
      this.placeOnGround();                                 // near its herd (herd species) or a legal spot
      this.followParent = this.nearestAdult();              // trail a grown-up while growing (see pickTarget)
      this.lastX = this.group.position.x; this.lastZ = this.group.position.z;
      this.mode = 'rest'; this.modeTimer = range(0, this.spec.restSecs || 6);
      this.thirstMax = range(THIRST_MIN, THIRST_MAX); this.thirst = Math.random() * this.thirstMax; this.drinkTimer = 0;
    } else {                                                // birds: reappear airborne
      var fa = Math.random() * Math.PI * 2, fr = Math.random() * this.bounds;
      this.group.position.set(Math.cos(fa) * fr, this.altitude, Math.sin(fa) * fr);
      if (this.spec.scavenger) { this.vultState = 'soar'; this.vultCarc = null; }
      if (this.spec.percher) { this.flyMode = 'fly'; this.searchTimer = range(2, 5); this.host = null; }
      this.pickAirTarget();
    }
  };

  // Natural / starvation death. A ground animal leaves a BODY that scavengers
  // strip to bones (as long as the plain isn't already full of carcasses);
  // otherwise (or if it's a bird) it just fades out over ~1.2s.
  Organism.prototype.die = function () {
    if (this.state !== 'alive') return;
    if (!this.spec.flying && countCarcasses() < MAX_CARCASSES) {
      this.becomeNaturalCarcass();
    } else {
      this.state = 'dying';
      this.dieTimer = 1.2;
      this.dieFrom = this.group.scale.x;
    }
  };

  // Drop dead where it stands: tip onto its side and go straight to the 'scavenge'
  // phase (no predator killed it, so no feed phase). Does NOT take the activeCarcass
  // hunt-lock — natural deaths never pause hunting. Scavengers reach it via
  // nearestCarcass(); updateCarcass runs its scavenge → bones → gone timeline.
  Organism.prototype.becomeNaturalCarcass = function () {
    this.state = 'carcass';
    this.speedNow = 0;
    this.feedingOn = null; this.huntTarget = null; this.ambushing = false;
    this.treeCached = false;
    // a body that drops INSIDE the water (hippo/croc) is out of reach of scavengers —
    // it still rots to bones + vanishes on its own timer, just without a gathering
    var wd = Math.hypot(this.group.position.x - this.water.x, this.group.position.z - this.water.z);
    this.waterCarcass = wd < this.water.r;
    if (this.neck) { this.grazePhase = -1; this.neckAngle = 0; this.neck.rotation.z = 0; }
    this.group.rotation.order = 'YXZ';
    this.group.rotation.set(Math.PI / 2, this.heading, 0);   // tip onto its side
    this.group.position.y = 0.7 * this.adultScale;
    this.carcassPhase = 'scavenge';
    this.carcassTimer = SCAVENGE_SECS;
  };

  // how many bodies (predation + natural) are on the plain right now
  function countCarcasses() {
    if (!POP) return 0;
    var n = 0;
    for (var i = 0; i < POP.length; i++) if (POP[i].state === 'carcass') n++;
    return n;
  }

  // nearest reachable carcass being scavenged (scavenge/bones phase) WITHIN
  // maxRange, or null. Ground scavengers can't reach a tree-cached kill, so
  // those are skipped. maxRange defaults to Infinity (whole-map) only as a
  // safety fallback — both real callers (hyena/vulture) always pass a real
  // range so scavengers only react to a carcass they're actually near.
  Organism.prototype.nearestCarcass = function (maxRange) {
    if (maxRange === undefined) maxRange = Infinity;
    var best = null, bestD = Infinity, pos = this.group.position;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o.state !== 'carcass' || o.treeCached || o.waterCarcass) continue;   // tree-cached / in-water = unreachable
      if (o.carcassPhase !== 'scavenge' && o.carcassPhase !== 'bones') continue;
      var d = pos.distanceTo(o.group.position);
      if (d < bestD && d <= maxRange) { bestD = d; best = o; }
    }
    return best;
  };

  // Age up, run predator energy, and trigger natural/starvation death. Runs for
  // every living animal (incl. birds) BEFORE the flying/percher early returns.
  Organism.prototype._ageStep = function (dt) {
    if (this.state !== 'alive') return;
    var spec = this.spec, key = this.speciesKey;
    this.age += dt;
    if (spec.predator) {
      var feeding = this.feedingOn && this.feedingOn.state === 'carcass' && this.feedingOn.carcassPhase === 'feed';
      this.energy = Math.max(0, Math.min(1, this.energy + (feeding ? ENERGY_FEED : -ENERGY_DRAIN) * dt));
      if (this.energy <= 0 && livingCount(key) > deathFloorFor(spec)) { this.die(); return; }
    }
    if (this.age > this.lifespan && livingCount(key) > deathFloorFor(spec)) this.die();
  };

  // Juvenile grows from JUV_SCALE up to adult size over GROW_SECS.
  Organism.prototype.updateGrowth = function (dt) {
    this.growTimer -= dt;
    var f = 1 - Math.max(0, this.growTimer) / GROW_SECS;      // 0 → 1
    var s = this.adultScale * (JUV_SCALE + (1 - JUV_SCALE) * f);
    this.group.scale.setScalar(s);
    this.radius = 1.6 * s + 0.6;
    if (this.growTimer <= 0) {
      this.state = 'alive';
      this.group.scale.setScalar(this.adultScale);
      this.radius = 1.6 * this.adultScale + 0.6;
    }
  };

  // soaring flight: wide circling waypoints, banking turns, slow wing flap
  Organism.prototype.updateFlight = function (dt, t) {
    var pos = this.group.position;
    var spec = this.spec;

    if (this.host) {
      this.perchPos(this.host, this.target);       // a percher steers toward its host's back
    } else {
      this.retargetIn -= dt;
      var flat = Math.sqrt(
        (this.target.x - pos.x) * (this.target.x - pos.x) +
        (this.target.z - pos.z) * (this.target.z - pos.z)
      );
      if (this.retargetIn <= 0 || flat < 12) this.pickAirTarget();
    }

    // steer heading toward the sky waypoint
    var desired = Math.atan2(-(this.target.z - pos.z), this.target.x - pos.x);
    var diff = desired - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    var maxTurn = spec.turn * dt;
    var step = Math.max(-maxTurn, Math.min(maxTurn, diff));
    this.heading += step;

    this.speedNow += (spec.speed - this.speedNow) * Math.min(1, 2 * dt);
    pos.x += Math.cos(this.heading) * this.speedNow * dt;
    pos.z += -Math.sin(this.heading) * this.speedNow * dt;
    pos.y += (this.target.y - pos.y) * Math.min(1, 0.5 * dt);   // ease to target height

    // stay over the plain (soarers only — a percher is chasing a host in-bounds)
    var d = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
    if (!this.host && d > this.bounds) { pos.x *= this.bounds / d; pos.z *= this.bounds / d; this.pickAirTarget(); }

    this.group.rotation.order = 'YXZ';      // yaw first, then roll about the body's own forward axis
    this.group.rotation.y = this.heading;

    // bank into the turn (inside wing dips), easing so it looks smooth
    var bankTarget = maxTurn > 0 ? -(step / maxTurn) * 0.5 : 0;
    this.bank += (bankTarget - this.bank) * Math.min(1, 5 * dt);
    this.group.rotation.x = this.bank;      // roll on the forward axis, NOT z (z would pitch the nose)

    // wing flap — slow & shallow for soarers, fast & deep for small birds
    var flap = Math.sin(t * (spec.flapRate || 2.2) + this.phase) * (spec.flapAmp || 0.16);
    if (this.wings) { this.wings[0].rotation.x = -flap; this.wings[1].rotation.x = flap; }
  };

  /* ---- percher (oxpecker): soar, land on a symbiosis host, ride it, take off ---- */
  var LAND_RANGE = 2.2;               // close enough to the host's back to settle onto it
  var PERCH_MIN = 6, PERCH_MAX = 14;  // seconds spent riding before taking off again

  // nearest live host from this bird's symbiosis list (or null)
  Organism.prototype.pickHost = function () {
    var hosts = this.spec.symbiosis || [];
    var best = null, bestD = Infinity;
    for (var i = 0; i < this.population.length; i++) {
      var o = this.population[i];
      if (o.state !== 'alive' || hosts.indexOf(o.speciesKey) === -1) continue;
      var d = this.group.position.distanceTo(o.group.position);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  };

  // world point on a host's back where this bird sits (a few birds spread apart)
  Organism.prototype.perchPos = function (host, out) {
    var s = host.group.scale.x;                        // handles juveniles (scaled down)
    var by = (host.spec.backY || 3) * s;
    var h = host.heading;
    var side = (((this.index % 3) - 1)) * 0.5 * s;     // -0.5 / 0 / +0.5 across the back
    var back = -0.3 * s;                               // sit just behind the shoulders
    out.set(
      host.group.position.x + Math.cos(h) * back + Math.sin(h) * side,
      host.group.position.y + by,
      host.group.position.z - Math.sin(h) * back + Math.cos(h) * side
    );
    return out;
  };

  Organism.prototype.takeOff = function () {
    this.flyMode = 'fly';
    this.host = null;
    this.searchTimer = range(3, 6);                    // soar a bit before seeking another host
    var ca = this.spec.cruiseAlt;
    this.altitude = ca ? range(ca[0], ca[1]) : range(34, 54);
    this.pickAirTarget();
  };

  Organism.prototype.updatePercher = function (dt, t) {
    if (this.flyMode === 'perch') {
      var host = this.host;
      if (!host || host.state !== 'alive') { this.takeOff(); return; }
      this.perchPos(host, this.target);
      this.group.position.lerp(this.target, Math.min(1, 12 * dt));  // glue to the moving back
      this.group.rotation.order = 'YXZ';
      this.group.rotation.set(0, host.heading, 0);                  // face the way the host faces
      this.heading = host.heading;
      this.bank = 0;
      if (this.wings) { this.wings[0].rotation.x = 0.22; this.wings[1].rotation.x = -0.22; } // folded
      this.perchTimer -= dt;
      if (this.perchTimer <= 0) this.takeOff();
      return;
    }

    // flyMode === 'fly': soar, find a host, then approach + land
    if (!this.host) {
      this.searchTimer -= dt;
      if (this.searchTimer <= 0) { this.host = this.pickHost(); this.searchTimer = range(2, 4); }
    } else if (this.host.state !== 'alive') {
      this.host = null;                                             // host died mid-approach
    }
    this.updateFlight(dt, t);                                       // steers to host back if host set
    if (this.host && this.group.position.distanceTo(this.target) < LAND_RANGE) {
      this.flyMode = 'perch';
      this.perchTimer = range(PERCH_MIN, PERCH_MAX);
    }
  };

  /* ---- vulture (flying scavenger): soar, then spiral down to a carcass, land
     beside it, feed while it lasts (through scavenge AND bones), then climb off. ---- */
  var VULTURE_LAND_R = 9;              // land within this ground distance of the kill
  var VULT_DETECT = 70;               // only commit to a carcass within this (don't cross the whole plain)
  var HYENA_DETECT = 55;              // ground-level nose range — shorter than the airborne vulture's
  var VULT_DROP_R = 28;               // stay at cruise altitude until this close, THEN drop steeply (no shallow scoop)

  // a ground spot beside the carcass, spread per-bird so vultures don't stack
  Organism.prototype.vultureSpot = function (carc, out) {
    var ang = this.index * 2.3999;                      // golden-angle spread around the kill
    var r = 4 + (this.index % 3) * 1.6;
    out.set(carc.group.position.x + Math.cos(ang) * r,
            0.7 * this.spec.scale,
            carc.group.position.z + Math.sin(ang) * r);
    return out;
  };

  // fly toward this.target (x,y,z) WITHOUT updateFlight's random sky-retarget —
  // used to descend onto and climb off the carcass. ySpeed = vertical ease rate.
  Organism.prototype.flyToTarget = function (dt, t, ySpeed) {
    var pos = this.group.position, spec = this.spec;
    var desired = Math.atan2(-(this.target.z - pos.z), this.target.x - pos.x);
    var diff = desired - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    var maxTurn = spec.turn * dt;
    this.heading += Math.max(-maxTurn, Math.min(maxTurn, diff));
    this.speedNow += (spec.speed - this.speedNow) * Math.min(1, 2 * dt);
    pos.x += Math.cos(this.heading) * this.speedNow * dt;
    pos.z += -Math.sin(this.heading) * this.speedNow * dt;
    pos.y += (this.target.y - pos.y) * Math.min(1, (ySpeed || 1) * dt);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = this.heading;
    this.bank += (0 - this.bank) * Math.min(1, 5 * dt);
    this.group.rotation.x = this.bank;
    var flap = Math.sin(t * (spec.flapRate || 2.2) + this.phase) * (spec.flapAmp || 0.16);
    if (this.wings) { this.wings[0].rotation.x = -flap; this.wings[1].rotation.x = flap; }
  };

  Organism.prototype.updateVulture = function (dt, t) {
    var pos = this.group.position;
    // commit to ONE carcass (predation or natural) and feed there until it's gone,
    // so the bird doesn't hop between kills mid-air
    if (this.vultCarc && (this.vultCarc.state !== 'carcass' || this.vultCarc.treeCached ||
        (this.vultCarc.carcassPhase !== 'scavenge' && this.vultCarc.carcassPhase !== 'bones')))
      this.vultCarc = null;

    if (this.vultState === 'soar') {
      // only commit to a carcass that's already NEARBY — otherwise keep circling
      // (a wide soar drifts it into range in time). Prevents a long cross-plain glide.
      if (!this.vultCarc) {
        var c = this.nearestCarcass(VULT_DETECT);
        if (c) this.vultCarc = c;
      }
      if (this.vultCarc) this.vultState = 'descend';
      else { this.updateFlight(dt, t); return; }
    }
    if ((this.vultState === 'descend' || this.vultState === 'feed') && !this.vultCarc) this.vultState = 'ascend';
    var carc = this.vultCarc;

    if (this.vultState === 'descend') {
      var gy = 0.7 * this.spec.scale;
      var sp = this.vultureSpot(carc, this.target);          // this.target = ground spot (x, gy, z)
      var flat = Math.hypot(pos.x - sp.x, pos.z - sp.z);
      if (flat > VULT_DROP_R) this.target.y = this.altitude; // approach HIGH; only drop in the last stretch
      this.flyToTarget(dt, t, flat > VULT_DROP_R ? 0.6 : 2.4);
      if (flat < VULTURE_LAND_R && pos.y < gy + 3) this.vultState = 'feed';
      return;
    }

    if (this.vultState === 'feed') {                         // stand at the kill, wings folded, facing it
      var sp = this.vultureSpot(carc, this.target);
      pos.x += (sp.x - pos.x) * Math.min(1, 3 * dt);
      pos.z += (sp.z - pos.z) * Math.min(1, 3 * dt);
      pos.y += (sp.y - pos.y) * Math.min(1, 4 * dt);
      this.heading = Math.atan2(-(carc.group.position.z - pos.z), carc.group.position.x - pos.x);
      this.group.rotation.order = 'YXZ';
      this.group.rotation.set(0, this.heading, 0);
      this.speedNow = 0;
      if (this.wings) { this.wings[0].rotation.x = 0.28; this.wings[1].rotation.x = -0.28; }
      return;
    }

    if (this.vultState === 'ascend') {                       // climb back up to cruise, then soar
      this.target.set(pos.x, this.altitude, pos.z);
      this.flyToTarget(dt, t, 1.2);
      if (pos.y > this.altitude - 3) { this.vultState = 'soar'; this.pickAirTarget(); }
      return;
    }

    this.updateFlight(dt, t);                                // 'soar' — normal wide circling
  };

  Organism.prototype.update = function (dt, t) {
    if (this.state === 'dormant') return;                              // asleep — un-simulated
    if (this.state === 'dying') {                                      // shrink out, then go dormant
      this.dieTimer -= dt;
      var df = Math.max(0, this.dieTimer / 1.2);
      this.group.scale.setScalar(Math.max(0.001, this.dieFrom * df));
      if (this.dieTimer <= 0) this.deactivate();
      return;
    }
    this._ageStep(dt);                                                 // age / energy / natural death
    if (this.state !== 'alive' && this.state !== 'growing' && this.state !== 'carcass') return;  // just died this frame

    // juveniles grow back to adult size — for EVERY body plan, so it must run BEFORE
    // the flying/percher branches return (those birds would otherwise never grow).
    if (this.state === 'growing') this.updateGrowth(dt);

    if (this.spec.percher) { this.updatePercher(dt, t); return; }
    if (this.spec.flying) {
      if (this.spec.scavenger) { this.updateVulture(dt, t); return; }   // vulture: descend to carcasses
      this.updateFlight(dt, t); return;
    }
    if (this.state === 'carcass') { this.updateCarcass(dt); return; }   // lies still while eaten

    if (this.canThirst() && this.state === 'alive') this.thirst += dt;  // thirst clock ticks up

    // GRASS-AS-RESOURCE: while actually grazing, drain the cached patch; once it's
    // grazed down past GRAZE_LOW, cut the rest short so the herd moves on instead of
    // sitting on bare dirt (pickTarget's herd branch then biases the next spot toward
    // healthier grass) — this is what gives grass a real carrying capacity.
    if (this.spec.restMode === 'graze' && this.mode === 'rest' && this.grazePatch) {
      this.grazePatch.biomass = Math.max(0, this.grazePatch.biomass - GRAZE_RATE * dt);
      if (this.grazePatch.biomass < GRAZE_LOW && this.modeTimer > GRAZE_LEAVE_EARLY) {
        this.modeTimer = GRAZE_LEAVE_EARLY;
      }
    }

    var pos = this.group.position;
    var spec = this.spec;
    var goal = this.target;
    var speed = 0;
    var moving = false;
    var engaged = false;   // committed to a hunt/feed/scavenge → skip the idle walk-rest cycle
    var ignoreOrg = null;  // target the steering should not repel from (prey / carcass)

    // --- treeCache predator (leopard) with a kill in the tree: glide up into the
    // 3/4-height Y-fork and hold there beside the cached prey. This bypasses the
    // normal ground walk / steer / collision path entirely — otherwise the cache
    // tree's own collision radius shoves the leopard ~5u off the trunk (the reason
    // the old model needed sideways perch limbs). Handles both 'haul' (dragging the
    // kill up) and 'feed'. When the carcass respawns (state ≠ 'carcass') this is
    // skipped and the normal path below clears feedingOn + eases the leopard down. ---
    if (spec.treeCache && this.feedingOn && this.feedingOn.state === 'carcass' &&
        this.feedingOn.treeCached &&
        (this.feedingOn.carcassPhase === 'haul' || this.feedingOn.carcassPhase === 'feed')) {
      this.huntTarget = this.feedingOn;
      this.stamina = Math.min(1, this.stamina + spec.staminaRecover * dt);
      var cc = this.feedingOn.cacheTarget, kk = Math.min(1, 2.5 * dt);
      pos.x += (cc.x + 0.7 - pos.x) * kk;                 // nestle just beside the prey in the crotch
      pos.z += (cc.z + 0.5 - pos.z) * kk;
      pos.y += ((cc.y - 0.7) - pos.y) * Math.min(1, 2 * dt);   // sit in the fork, a touch below the kill
      this.speedNow = 0;
      this.group.rotation.y = this.heading;
      return;
    }

    // --- overrides: predators hunt, hyenas scavenge, prey flee. These ignore the rest timer. ---
    // FIRE PANIC-FLEE is checked FIRST so it pre-empts every branch below (hunting,
    // scavenging, normal predator-flee, grazing) for any ground animal that isn't
    // safe from fire. Movement-only override — no stamina drain, no kill; the
    // animal simply keeps sprinting away while a burning cell is in range.
    var fire = (!spec.flying && !spec.aquatic && !spec.waterbound && this.world.fireActive)
      ? this.world.nearestFire(pos.x, pos.z) : null;
    if (fire && fire.dist < FIRE_PANIC_RANGE) {
      var awayF = pos.clone().sub(new THREE.Vector3(fire.x, 0, fire.z)).setY(0);
      if (awayF.lengthSq() < 0.001) awayF.set(1, 0, 0);
      awayF.normalize();
      this._flee = this._flee || new THREE.Vector3();
      this._flee.set(pos.x + awayF.x * 40, 0, pos.z + awayF.z * 40);
      goal = this._flee; speed = spec.speed * FIRE_SPRINT_MULT; moving = true; engaged = true;
      if (this.mode === 'drink') this.mode = 'rest';   // abandon a drink run — fire panic beats thirst
    } else if (spec.predator && spec.aquatic) {
      var amb = this.updateAmbush(dt);          // croc: lurk in the pool, lunge at drinkers
      if (amb) { goal = amb.goal; speed = amb.speed; moving = speed > 0; engaged = true; ignoreOrg = this.huntTarget; }
    } else if (spec.predator && !spec.aquatic) {
      // social dominant-sex (lion: males): a nearby rival takes priority over hunting this frame
      var sp = (spec.social && this.sex === dominantSexOf(spec)) ? this.updateSpar(dt) : null;
      if (sp) { goal = sp.goal; speed = sp.speed; moving = speed > 0; engaged = true; ignoreOrg = this.sparRival; }
      else {
        var h = this.updateHunt(dt);
        if (h) { goal = h.goal; speed = h.speed; moving = speed > 0; engaged = true; ignoreOrg = this.huntTarget; }
      }
    } else if (spec.scavenger && !spec.flying) {
      // social dominant-sex (hyena clan: females, via spec.femaleRank): a nearby
      // rival takes priority over carcass-seeking this frame — same pattern as
      // the lion pride above, just reused on the scavenger branch since hyena
      // isn't flagged spec.predator.
      var hsp = (spec.social && this.sex === dominantSexOf(spec)) ? this.updateSpar(dt) : null;
      if (hsp) { goal = hsp.goal; speed = hsp.speed; moving = speed > 0; engaged = true; ignoreOrg = this.sparRival; }
      else {
        // hyenas zone in on the nearest carcass (predation OR natural death) once it
        // is being scavenged, and stay with it through the skeleton (bones) phase —
        // but only one already within HYENA_DETECT (ground-level nose range, not a
        // whole-map sixth sense)
        var hc = this.nearestCarcass(HYENA_DETECT);
        if (hc) {
          engaged = true; ignoreOrg = hc;
          if (pos.distanceTo(hc.group.position) > this.radius + 4) {
            goal = hc.group.position; speed = spec.speed; moving = true;
          }
        }
      }
    } else if (!spec.predator && !spec.scavenger && !spec.waterbound) {
      var pd = this.nearestPredator();
      var fleeRange = FLEE_RANGE * (this.world.isNight ? NIGHT_FLEE_RANGE_MULT : 1);
      if (pd.pred && pd.dist < fleeRange) {
        var away = pos.clone().sub(pd.pred.group.position).setY(0);
        if (away.lengthSq() < 0.001) away.set(1, 0, 0);
        away.normalize();
        this._flee = this._flee || new THREE.Vector3();
        this._flee.set(pos.x + away.x * 40, 0, pos.z + away.z * 40);
        var mult = FLEE_MAX;
        if (spec.fleeDrain) {                        // huntable prey tires as it sprints
          this.stamina = Math.max(0, this.stamina - spec.fleeDrain * dt);
          mult = FLEE_MIN + (FLEE_MAX - FLEE_MIN) * this.stamina;
        }
        goal = this._flee; speed = spec.speed * mult; moving = true;
        if (this.mode === 'drink') this.mode = 'rest';   // abandon the drink run while a predator is near

        this.alarmBroadcastCooldown -= dt;               // startle cascade: alarm nearby prey, re-broadcast occasionally
        if (this.alarmBroadcastCooldown <= 0) { this.broadcastAlarm(); this.alarmBroadcastCooldown = STARTLE_REBROADCAST; }
      } else if (this.alarmTimer > 0) {
        // startled by a nearby bolt, but no real predator detected here — a
        // shorter, less committed panic run away from where the alarm came from
        this.alarmTimer -= dt;
        var afx = this.alarmFrom.x, afz = this.alarmFrom.z;
        var awayA = pos.clone().sub(new THREE.Vector3(afx, 0, afz)).setY(0);
        if (awayA.lengthSq() < 0.001) awayA.set(1, 0, 0);
        awayA.normalize();
        this._flee = this._flee || new THREE.Vector3();
        this._flee.set(pos.x + awayA.x * 40, 0, pos.z + awayA.z * 40);
        goal = this._flee; speed = spec.speed * STARTLE_SPEED_MULT; moving = true;
        if (this.mode === 'drink') this.mode = 'rest';
      } else {
        if (spec.fleeDrain) this.stamina = Math.min(1, this.stamina + spec.staminaRecover * dt);  // safe — breath back

        // --- thirst: walk to the bank and drink, then reset the thirst clock ---
        // Only START a trip while the pool is under capacity (anti-crowding); a
        // blocked-but-thirsty animal keeps roaming — thirst keeps rising — and
        // grabs a slot once one frees, so animals trickle in at different times.
        if (this.mode !== 'drink' && this.canThirst() && this.thirst >= this.thirstMax &&
            this.countDrinking() < MAX_AT_WATER) {
          this.mode = 'drink'; this.drinkTimer = 0; this.pickDrinkTarget();
        }
        if (this.mode === 'drink') {
          engaged = true;
          var wdist = Math.hypot(pos.x - this.water.x, pos.z - this.water.z);
          if (wdist > this.water.r + this.radius + DRINK_RANGE) {
            goal = this.target; speed = spec.speed; moving = true;      // still walking to the water
          } else {
            this.drinkTimer += dt;                                       // at the bank — stand and drink
            if (this.drinkTimer >= DRINK_SECS) {
              this.thirst = 0; this.thirstMax = range(THIRST_MIN, THIRST_MAX);
              this.drinkTimer = 0; this.enterRest();
            }
          }
        }
      }
    }

    // --- normal walk / rest (graze or idle) cycle ---
    if (!moving && !engaged) {
      this.modeTimer -= dt;
      if (this.mode === 'walk') {
        if (this.modeTimer <= 0 || pos.distanceTo(this.target) < 4) this.enterRest();
        else { goal = this.target; speed = spec.speed; moving = true; }
      } else {                                   // resting / grazing = stand still
        if (this.modeTimer <= 0) { this.enterWalk(); goal = this.target; speed = spec.speed; moving = true; }
      }
    }

    // turn toward the (obstacle-avoiding) heading only while moving
    if (moving) {
      var desired = this.steerHeading(goal, ignoreOrg);
      var diff = desired - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      var maxTurn = spec.turn * dt;
      this.heading += Math.max(-maxTurn, Math.min(maxTurn, diff));
    }

    // ease speed, translate, then push out of anything we clipped
    this.speedNow += (speed - this.speedNow) * Math.min(1, 3 * dt);
    pos.x += Math.cos(this.heading) * this.speedNow * dt;
    pos.z += -Math.sin(this.heading) * this.speedNow * dt;

    var dist = Math.hypot(pos.x, pos.z);
    if (dist > this.bounds) { pos.x *= this.bounds / dist; pos.z *= this.bounds / dist; }

    this.resolveCollisions(pos);

    // --- stuck escape: if we meant to move but barely did, re-path around it ---
    if (moving) {
      var moved = Math.hypot(pos.x - this.lastX, pos.z - this.lastZ);
      if (moved < this.speedNow * dt * 0.35) {
        this.stuck += dt;
        if (this.stuck > 0.6) {                        // wedged — sidestep + fresh target
          this.heading += (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.5 + Math.random() * 0.5);
          if (this.mode === 'walk') this.pickTarget();
          this.stuck = 0;
        }
      } else { this.stuck = 0; }
    } else { this.stuck = 0; }
    this.lastX = pos.x; this.lastZ = pos.z;

    this.group.rotation.y = this.heading;

    // walk cycle: gait phase ACCUMULATES per-frame. (Using t * variable-frequency
    // makes the legs whirl when speed changes, because a big t amplifies any
    // frequency jump.) Swing amplitude scales with speed → still when resting.
    this.gaitPhase += (2 + this.speedNow * 0.6) * dt;
    var amp = Math.min(0.6, this.speedNow * 0.08);
    var swing = Math.sin(this.gaitPhase) * amp;
    if (this.legs) {
      if (this.legs.length === 4) {
        this.legs[0].rotation.z = swing;         // FL
        this.legs[3].rotation.z = swing;         // BR (diagonal pair)
        this.legs[1].rotation.z = -swing;        // FR
        this.legs[2].rotation.z = -swing;        // BL
      } else if (this.legs.length === 2) {        // biped: alternate stride, left vs right
        this.legs[0].rotation.z = swing;
        this.legs[1].rotation.z = -swing;
      }
    }
    // hippo yawn: idle, then a slow gape (open → hold → close) that bares the teeth
    if (this.jaw) {
      if (this.yawnPhase < 0) {
        this.yawnCooldown -= dt;
        if (this.yawnCooldown <= 0) this.yawnPhase = 0;
      } else {
        this.yawnPhase += dt / 2.2;                    // a whole yawn takes ~2.2s
        var yp = this.yawnPhase, open;
        if (yp < 0.25) open = yp / 0.25;               // open
        else if (yp < 0.7) open = 1;                   // hold the gape
        else if (yp < 1) open = 1 - (yp - 0.7) / 0.3;  // close
        else { open = 0; this.yawnPhase = -1; this.yawnCooldown = range(8, 20); }
        this.jaw.rotation.z = -open * 1.15;            // drop the lower jaw wide open
        if (this.teeth) {                              // reveal teeth only once the mouth parts
          var show = open > 0.12;
          this.teeth[0].visible = show; this.teeth[1].visible = show;
        }
      }
    }

    // grazing: while standing in a graze rest, periodically dip the head to the
    // grass (lower ~0.6s → hold + munch → lift), then pause before the next dip.
    // Any walk/flee (moving) cancels the dip and the head eases back up.
    if (this.neck) {
      var down = 0;
      // dip the head to graze while resting, OR to drink while standing at the bank
      var grazing = (spec.restMode === 'graze' && this.mode === 'rest' && !moving) ||
                    (this.mode === 'drink' && !moving);
      if (grazing) {
        if (this.grazePhase < 0) {
          this.grazeCooldown -= dt;
          if (this.grazeCooldown <= 0) this.grazePhase = 0;   // start a dip
        } else {
          this.grazePhase += dt / 3.4;                        // one dip cycle ~3.4s
          var gp = this.grazePhase;
          if (gp < 0.18) down = gp / 0.18;                    // lower the head
          else if (gp < 0.8) down = 1 - 0.05 * (1 - Math.cos(t * 9)); // hold + small munch bob
          else if (gp < 1) down = 1 - (gp - 0.8) / 0.2;       // lift back up
          else { down = 0; this.grazePhase = -1; this.grazeCooldown = range(2, 6); }
        }
      } else {
        this.grazePhase = -1;                                 // interrupted → abandon the dip
      }
      var tgt = down * (spec.grazeAngle || 1);
      this.neckAngle += (tgt - this.neckAngle) * Math.min(1, 6 * dt);   // ease (fast lift on alarm)
      this.neck.rotation.z = -this.neckAngle;                 // negative z dips the nose down
    }

    if (spec.waterbound) {
      // sink when inside the hole so only the top half shows; rise on land. Smoothed.
      var wd = Math.hypot(pos.x - this.water.x, pos.z - this.water.z);
      var ty = wd < this.water.r ? -(spec.submerge || 2) : 0;
      pos.y += (ty - pos.y) * Math.min(1, 3 * dt);
    } else if (spec.treeCache) {
      // eased descent back to the ground after a canopy feed. The climb UP and the
      // hold in the fork are handled by the treeCache-feed block near the top of
      // update() (which returns early), so here we only ever ease back toward 0.
      pos.y += (0 - pos.y) * Math.min(1, 2 * dt);
    } else {
      pos.y = Math.abs(Math.sin(this.gaitPhase)) * 0.12 * (this.speedNow > 0.5 ? 1 : 0);
    }
  };

  /* --------------------------- population --------------------------- */

  // Build `cap` of each species up front. The first `count` start alive (with
  // staggered ages so they don't all die of old age at once); the surplus start
  // dormant (invisible, un-simulated) and are woken as newborns by breeding.
  function spawnAll(scene, world) {
    var all = [];
    Object.keys(SPECIES).forEach(function (key) {
      var spec = SPECIES[key], cap = capFor(spec);
      for (var i = 1; i <= cap; i++) {
        var o = new Organism(key, i, world, all);
        scene.add(o.group);
        all.push(o);
        if (i <= spec.count) o.age = Math.random() * o.lifespan;   // stagger the starting cohort
        else o.deactivate();                                        // surplus waits dormant
      }
    });
    POP = all;
    WORLD_REF = world;
    ecoAccum = 0; speciesCount = {}; breedTimer = {};
    return all;
  }

  /* Demographic step — throttled to every ECO_TICK. Recounts each species, then
     runs a birth attempt per species (predators only breed if a fed adult exists).
     Deaths are handled by each organism in _ageStep; this only adds births, and
     runs AFTER the per-organism update loop so it never mutates mid-iteration. */
  function stepEcosystem(dt) {
    recount();                       // cheap — refresh counts EVERY frame so hunt-floor/breeding read fresh numbers
    ecoAccum += dt;
    if (ecoAccum < ECO_TICK) return; // only the BIRTH logic is throttled
    var step = ecoAccum; ecoAccum = 0;
    Object.keys(SPECIES).forEach(function (key) {
      var spec = SPECIES[key];
      if (breedTimer[key] === undefined) breedTimer[key] = rolledBreedTimer(spec);
      breedTimer[key] -= step;
      if (breedTimer[key] > 0) return;
      breedTimer[key] = rolledBreedTimer(spec);

      var pop = speciesCount[key] || 0;
      if (pop < 2 || pop >= capFor(spec)) return;        // need a pair, and room under the cap
      if (spec.predator) {                                // predators only breed when well fed
        var parent = wellFedAdult(key);
        if (!parent) return;
        parent.energy -= BREED_COST;
      }
      var dorm = findDormant(key);
      if (dorm) dorm.bornAsJuvenile();
    });
  }

  function recount() {
    var c = {};
    Object.keys(SPECIES).forEach(function (k) { c[k] = 0; });
    if (!POP) { speciesCount = c; return; }               // before spawnAll (defensive)
    for (var i = 0; i < POP.length; i++) {
      var o = POP[i];
      if (o.state === 'alive' || o.state === 'growing') c[o.speciesKey]++;
    }
    speciesCount = c;
  }
  function findDormant(key) {
    for (var i = 0; i < POP.length; i++)
      if (POP[i].speciesKey === key && POP[i].state === 'dormant') return POP[i];
    return null;
  }
  function wellFedAdult(key) {
    for (var i = 0; i < POP.length; i++) {
      var o = POP[i];
      if (o.speciesKey === key && o.state === 'alive' && o.energy >= BREED_ENERGY) return o;
    }
    return null;
  }
  // LIVE count (alive + growing) of a species RIGHT NOW — used by the death floor so a
  // burst of deaths in one frame can't blow past the floor (the cached speciesCount is
  // only refreshed every ECO_TICK, which let several die on the same stale number).
  function livingCount(key) {
    var n = 0;
    if (POP) for (var i = 0; i < POP.length; i++) {
      var o = POP[i];
      if (o.speciesKey === key && (o.state === 'alive' || o.state === 'growing')) n++;
    }
    return n;
  }

  // live counts for the population tracker menu (population.js)
  function getCounts() {
    recount();
    return speciesCount;
  }

  // Organism is also exported directly (not just spawnAll) so a feature like
  // the "Hunt in Action" demo (huntdemo.js) can spawn a couple of stand-alone
  // actors outside the main population, using the exact same model/behaviour.
  //
  // swapActiveCarcass(species, newVal): activeCarcasses is a MODULE-SCOPE,
  // PER-SPECIES lock shared by every Organism of that species regardless of
  // which population array it belongs to — real or demo. Two different
  // problems need this: (1) a demo carcass that gets frozen (see huntdemo.js)
  // never runs the carcassDone() that would normally clear the lock, so it'd
  // stay set forever after the first demo kill; (2) a REAL predator of the
  // SAME species elsewhere in the (now-paused) live population may already be
  // mid-kill and holding that species' lock the instant the demo opens, which
  // would block the demo predator from ever hunting since the world is paused
  // and that real carcass can never resolve on its own. The fix for both:
  // swap that species' lock to null when the demo opens (saving whatever was
  // there), let the demo do whatever it wants with it, then swap the saved
  // value back on close — the paused real carcass (if any) resumes exactly
  // where it left off, none the wiser that it was ever displaced.
  window.Organisms = {
    spawnAll: spawnAll,
    Organism: Organism,
    stepEcosystem: stepEcosystem,      // main.js calls this each (unpaused) frame
    getCounts: getCounts,              // population.js polls this for live numbers
    swapActiveCarcass: function (species, newVal) {
      var old = activeCarcasses[species] || null;
      if (newVal === null) delete activeCarcasses[species]; else activeCarcasses[species] = newVal;
      return old;
    }
  };
})();
