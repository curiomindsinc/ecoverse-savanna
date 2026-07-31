/* ============================================================
   world.js — builds the static savanna environment:
   golden-sunset sky, warm low sun + long shadows, grass plain,
   scattered acacia trees, kopje rock outcrops, one big watering
   hole, instanced grass tufts, drifting dust motes.

   World.build(scene) returns { radius, update(dt, t) }.
   ============================================================ */
(function () {
  'use strict';

  // Deterministic random so the savanna looks the same each reload.
  var seed = 90210;
  function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function range(a, b) { return a + rand() * (b - a); }
  function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }

  var WORLD_RADIUS = 245;   // populated radius — life fills the plain out toward the fog

  /* ---------- sunset palette ---------- */
  var GROUND = 0xb99a54;                 // golden-amber grass plain
  var GROUND_PATCH = [0xc7a860, 0xad8f4a, 0xbfa257, 0xa8863f];
  var ROCK = [0x8a6f52, 0x9c8060, 0x7a6046, 0xa8896a];   // warm brown kopjes
  var TRUNKS = [0x6b4a2a, 0x5f4326, 0x745434, 0x543a22]; // bark shades (per-tree)
  var CANOPY = [0x4a5f30, 0x3f5228, 0x556b35, 0x455a2c]; // dusty acacia green
  var CANOPY_LITE = [0x6b8a3e, 0x5f7d36, 0x748f45];      // sunlit top leaves
  var CANOPY_DARK = 0x33421f;                            // shaded underside layer
  var GRASS_COLORS = [0xc9a95a, 0xd8b96a, 0xb89848, 0xcaa74e];
  var WATER = 0x3f6b7a;
  var WATER_EDGE = 0x8a7a4a;
  var BAOBAB_BARK = [0x9c8a6a, 0x8a7a5c, 0xab9878, 0x7d6f52];  // grey-tan, distinct from acacia's brown TRUNKS
  var TERMITE = [0x9c5a35, 0x8a4d2c, 0xb06840, 0x7a4526];      // reddish clay

  /* ------------------------- prop builders ------------------------- */

  // A voxel "limb": a staircase of overlapping cubes from p0 to p1, tapering
  // width w0→w1. Steps overlap (spacing < width) so steep diagonals stay solid.
  function limb(boxes, p0, p1, w0, w1, color) {
    var dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    var len = Math.hypot(dx, dy, dz);
    var n = Math.max(1, Math.ceil(len / (Math.max(0.5, (w0 + w1) / 2) * 1.0)));
    for (var i = 0; i <= n; i++) {
      var t = i / n, w = w0 + (w1 - w0) * t;
      var cx = p0[0] + dx * t, cy = p0[1] + dy * t, cz = p0[2] + dz * t;
      boxes.push({ x: cx, y: cy - w / 2, z: cz, w: w, h: w, d: w, c: color });
    }
  }

  // A CHUNKY voxel leaf canopy — the Minecraft-acacia look in acacia2.jpg. Fills a
  // FLAT-BOTTOMED umbrella disc (centre cx,cz; radii radX/radZ): leaf cubes stacked
  // UP from yBase, taller in the middle (by `dome`) so the TOP domes while the
  // UNDERSIDE stays flat and HIGH. `yBase` is the canopy underside — keeping it well
  // above the perch/haul band (canopyY-2.8…-1.3) is what leaves the leopard + its
  // cached prey visible in open air below. Ragged blocky edge, shaded base / sunlit top.
  function leafBlob(boxes, cx, yBase, cz, radX, radZ, layers, dome) {
    var s = 1.9;                                          // leaf-cube size
    for (var gx = -radX; gx <= radX + 0.001; gx += s) {
      for (var gz = -radZ; gz <= radZ + 0.001; gz += s) {
        var nd = Math.hypot(gx / radX, gz / radZ);
        if (nd > 1.0 + (rand() - 0.45) * 0.42) continue;  // irregular blocky edge
        var stack = Math.max(1, Math.round(layers + dome * (1 - nd * nd) + (rand() < 0.3 ? 1 : 0)));
        for (var k = 0; k < stack; k++) {
          var c = (k === 0 && rand() < 0.45) ? CANOPY_DARK              // shaded underside
                : (k === stack - 1 && rand() < 0.55) ? pick(CANOPY_LITE) // sunlit top
                : pick(CANOPY);
          boxes.push({
            x: cx + gx + range(-0.35, 0.35),
            y: yBase + k * s * 0.9,
            z: cz + gz + range(-0.35, 0.35),
            w: s * range(1.0, 1.28), h: s * range(0.85, 1.1), d: s * range(1.0, 1.28), c: c
          });
        }
      }
    }
  }

  // Acacia — modelled directly on acacia2.jpg. ONE trunk rises to a real Y-FORK at
  // ~3/4 height, splitting into TWO main branches; each main branch then splits again
  // into 2–3 sub-branches angling UP; a chunky leaf cluster sits at every sub-branch
  // TIP → a spread, gappy crown carried on visible branches. NO sideways limbs.
  //   V0 = medium, fuller clusters   V1 = tall + wide spread   V2 = low + broad
  //
  // The trunk returns over the origin at the fork, so the fork/crotch sits on the
  // model centreline. The tree-caching leopard hauls its kill into THIS fork: the
  // fork height is published as g.userData.forkY and organisms.js caches the prey
  // there (canopyY, still = h, is the crown-top height used elsewhere). Every acacia()
  // draws from the shared seeded RNG, so no two look alike.
  function acacia() {
    var boxes = [];
    var trunkC = pick(TRUNKS);
    var V = Math.floor(rand() * 3);

    // per-variant proportion: height, crown spread, leaf-cluster size/fullness
    var h, cw, blobR, blobLayers, blobDome, amp;
    if (V === 0) {          // medium, fuller clusters
      h = range(11, 13);   cw = range(11, 13); blobR = range(3.2, 4.0); blobLayers = 2; blobDome = 2.0; amp = range(1.0, 2.0);
    } else if (V === 1) {   // tall + wide flat spread
      h = range(13, 15.5); cw = range(13, 16); blobR = range(3.0, 3.8); blobLayers = 1; blobDome = 1.4; amp = range(1.6, 2.8);
    } else {                // low + broad
      h = range(9, 11);    cw = range(12, 15); blobR = range(3.2, 4.2); blobLayers = 2; blobDome = 1.6; amp = range(0.8, 1.8);
    }
    var leanDir = rand() * Math.PI * 2;
    var forkY = h * 0.72;                                 // the main Y-fork ≈ 3/4 up

    // ---- single leaning trunk, ground → fork; S-curves out low then RETURNS over the
    // origin at the fork so the crotch (leopard's cache spot) is on the centreline ----
    var nSeg = Math.max(5, Math.round(forkY / 0.95));
    var baseW = range(1.3, 1.8), forkW = range(0.85, 1.15);
    for (var i = 0; i <= nSeg; i++) {
      var t = i / nSeg;
      var off = Math.sin(Math.min(t / 0.72, 1) * Math.PI) * amp;   // 0 at base AND at the fork
      var w = baseW + (forkW - baseW) * t;
      boxes.push({ x: Math.cos(leanDir) * off, y: t * forkY, z: Math.sin(leanDir) * off, w: w, h: 1.05, d: w, c: trunkC });
    }

    // ---- THE SPLIT: fork into 2 main branches (a real Y), each rising up-and-out;
    // then each splits again into 2–3 sub-branches. Leaf clusters go on the tips. ----
    var splitDir = rand() * Math.PI * 2;
    var tips = [];
    for (var m = 0; m < 2; m++) {
      var mdir = splitDir + m * Math.PI + range(-0.35, 0.35);      // two ~opposite main limbs
      var mReach = range(2.2, 3.6), mRise = range(2.2, 3.2);
      var mx = Math.cos(mdir) * mReach, mz = Math.sin(mdir) * mReach, my = forkY + mRise;
      limb(boxes, [0, forkY, 0], [mx, my, mz], forkW * range(0.8, 1.0), range(0.5, 0.7), trunkC);

      var nSub = 2 + Math.floor(rand() * 2);                       // 2–3 sub-branches per main limb
      for (var s2 = 0; s2 < nSub; s2++) {
        var sdir = mdir + range(-0.95, 0.95);
        var sReach = range(2.2, cw * 0.34), sRise = range(1.3, 2.6);
        var tx = mx + Math.cos(sdir) * sReach, tz = mz + Math.sin(sdir) * sReach;
        var ty = Math.min(h + 0.6, my + sRise);
        limb(boxes, [mx, my, mz], [tx, ty, tz], range(0.4, 0.55), 0.28, trunkC);
        tips.push([tx, ty, tz]);
      }
    }

    // ---- chunky leaf cluster at every sub-branch tip → spread, gappy crown high
    // above the bare fork (so the cached leopard + prey stay visible below) ----
    tips.forEach(function (tp) {
      leafBlob(boxes, tp[0], tp[1] - 0.6, tp[2], blobR, blobR * range(0.85, 1.05), blobLayers, blobDome);
    });

    var g = Voxel.build(boxes);
    g.rotation.y = rand() * Math.PI * 2;
    g.userData.rCollide = baseW + 1.3;  // trunk footprint animals must walk around
    g.userData.canopyY = h;             // crown-top height (general reference)
    g.userData.forkY = forkY;           // 3/4-height Y-fork — the treeCache leopard's cache spot
    return g;
  }

  // Bush — a low, ground-level thorny shrub. No trunk/fork (not a treeCache
  // tree — nearestTree/randomTree only ever look at type:'tree' obstacles, so
  // bushes never interfere with the leopard mechanic or the browser flag).
  // A few short stems planted at ground level carry a small leafBlob mass,
  // so it reads as rooted scrub rather than a floating leaf pile.
  function bush() {
    var boxes = [];
    var r = range(1.6, 2.6), stemC = pick(TRUNKS);
    var nStems = 2 + Math.floor(rand() * 3);           // 2–4 short stems
    for (var i = 0; i < nStems; i++) {
      var sa = rand() * Math.PI * 2, sr = range(0, r * 0.4);
      var sx = Math.cos(sa) * sr, sz = Math.sin(sa) * sr;
      var sh = range(0.9, 1.6);
      limb(boxes, [sx, 0, sz], [sx * 1.4, sh, sz * 1.4], range(0.3, 0.45), 0.2, stemC);
    }
    leafBlob(boxes, 0, range(0.5, 0.9), 0, r, r * range(0.85, 1.05), 1, range(0.8, 1.3));
    var g = Voxel.build(boxes);
    g.rotation.y = rand() * Math.PI * 2;
    g.userData.rCollide = r * range(0.55, 0.75);
    return g;
  }

  // Baobab — the iconic "upside-down tree": a short, massively wide tapering
  // trunk (with a slight mid-height swell) topped by a handful of short
  // stubby branches — not the long acacia sweep — carrying small, SPARSE
  // leaf tufts (some branches stay bare on purpose, matching the real
  // tree's famously leafless silhouette most of the year).
  // type:'baobab' in obstacles, deliberately NOT 'tree' — nearestTree()/
  // randomTree() (organisms.js) filter strictly on type==='tree', so a
  // baobab never triggers the leopard's tree-cache hunt-gate or becomes a
  // giraffe/elephant `browser` target in 3D. (They still "eat" it via the
  // abstract species.js eats list / food web — that's independent data,
  // nothing to do with the 3D obstacle type.)
  function baobab() {
    var boxes = [];
    var barkC = pick(BAOBAB_BARK);
    var h = range(8, 11);
    var baseW = range(4.2, 6.2), topW = baseW * range(0.72, 0.85);
    var nSeg = Math.max(5, Math.round(h / 1.1));
    var bulge = range(0.15, 0.5);   // slight mid-trunk swell
    for (var i = 0; i <= nSeg; i++) {
      var t = i / nSeg;
      var swell = 1 + Math.sin(t * Math.PI) * bulge;
      var w = (baseW + (topW - baseW) * t) * swell;
      boxes.push({ x: range(-0.15, 0.15), y: t * h, z: range(-0.15, 0.15), w: w, h: (h / nSeg) * 1.15, d: w, c: barkC });
    }
    var nBranch = 4 + Math.floor(rand() * 4);   // 4–7 stubby crown branches
    for (var b = 0; b < nBranch; b++) {
      var bd = rand() * Math.PI * 2;
      var breach = range(1.4, 2.6), brise = range(0.8, 1.8);
      var bx = Math.cos(bd) * breach, bz = Math.sin(bd) * breach, by = h + brise;
      limb(boxes, [0, h - 0.3, 0], [bx, by, bz], topW * range(0.28, 0.4), range(0.35, 0.5), barkC);
      if (rand() < 0.6) {          // sparse — not every branch gets a leaf tuft
        leafBlob(boxes, bx, by - 0.3, bz, range(1.1, 1.7), range(1.1, 1.7), 1, range(0.6, 1.0));
      }
    }
    var g = Voxel.build(boxes);
    g.rotation.y = rand() * Math.PI * 2;
    g.userData.rCollide = baseW * 0.6;
    return g;
  }

  // Termite mound — one or two tall reddish-clay spires rising from a
  // tapering base, ridged silhouette distinct from the kopje's stacked
  // rectangular boulders. Purely decorative + collidable — type:'termite',
  // not 'rock', so it stays out of any rock-specific logic (there isn't
  // any today, but keeps the obstacle types honest for future code).
  function termiteMound() {
    var boxes = [];
    var baseW = range(2.2, 3.4), h = range(3.5, 7.5);
    var nSpires = 1 + (rand() < 0.45 ? 1 : 0);   // mostly 1, sometimes a 2nd smaller chimney
    for (var s = 0; s < nSpires; s++) {
      var sx = nSpires > 1 ? range(-baseW * 0.3, baseW * 0.3) : 0;
      var sz = nSpires > 1 ? range(-baseW * 0.3, baseW * 0.3) : 0;
      var sh = h * (s === 0 ? 1 : range(0.55, 0.8));
      var levels = 4 + Math.floor(rand() * 3), y = 0, w = baseW * (s === 0 ? 1 : 0.6);
      for (var i = 0; i < levels; i++) {
        var lh = (sh / levels) * range(0.85, 1.25);
        boxes.push({ x: sx + range(-0.3, 0.3), y: y, z: sz + range(-0.3, 0.3), w: w, h: lh, d: w, c: pick(TERMITE) });
        y += lh; w *= range(0.7, 0.85);
      }
    }
    var g = Voxel.build(boxes);
    g.rotation.y = rand() * Math.PI * 2;
    g.userData.rCollide = baseW * 0.65;
    return g;
  }

  // Kopje: stacked warm-brown boulders (same idea as the reef rocks).
  function kopje() {
    var boxes = [];
    var w = range(6, 16), h = range(3, 7), d = w * range(0.6, 1.0);
    var footR = Math.max(w, d) * 0.5;   // boulder footprint radius (set on the group below)
    var levels = 2 + Math.floor(rand() * 2), y = 0, lw = w, ld = d;
    for (var i = 0; i < levels; i++) {
      var lh = (h / levels) * range(0.8, 1.2);
      boxes.push({ x: range(-1, 1), y: y, z: range(-1, 1), w: lw, h: lh, d: ld, c: pick(ROCK) });
      y += lh; lw *= range(0.72, 0.9); ld *= range(0.72, 0.9);
    }
    if (rand() < 0.5) {
      var bw = lw * range(0.3, 0.55);
      boxes.push({ x: range(-lw / 4, lw / 4), y: y, z: range(-ld / 4, ld / 4), w: bw, h: range(1.5, 4), d: bw, c: pick(ROCK) });
    }
    var g = Voxel.build(boxes);
    g.rotation.y = rand() * Math.PI * 2;
    g.userData.rCollide = footR;
    return g;
  }

  /* --------------------------- the world --------------------------- */

  function build(scene) {
    /* sky: warm sunset gradient via a big inward-facing sphere.
       Fog blends distant props into the horizon haze. */
    scene.background = new THREE.Color(0xf0a860);
    scene.fog = new THREE.Fog(0xe89a58, 100, 370);   // pushed out so the bigger plain reads before it hazes

    var skyGeo = new THREE.SphereGeometry(700, 32, 16);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x2a3d66) },     // deep dusk blue overhead
        mid: { value: new THREE.Color(0xe07a45) },     // orange band
        bot: { value: new THREE.Color(0xf6c878) }      // pale gold at horizon
      },
      vertexShader:
        'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader:
        'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot;' +
        'void main(){ float h = normalize(vP).y;' +
        ' vec3 c = mix(bot, mid, smoothstep(0.0, 0.28, h));' +
        ' c = mix(c, top, smoothstep(0.28, 0.75, h));' +
        ' gl_FragColor = vec4(c, 1.0); }'
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    /* lights: warm low sun casting long shadows + cool sky fill + a dim
       counterpart moon (see the day/night cycle below) */
    var hemi = new THREE.HemisphereLight(0xffd9a0, 0x6b5a34, 0.7);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffb060, 1.5);
    sun.position.set(-120, 55, 70);          // low = long shadows
    sun.castShadow = true;
    sun.shadow.mapSize.set(3072, 3072);          // bigger frustum below needs more texels to stay crisp
    sun.shadow.camera.left = -240; sun.shadow.camera.right = 240;   // cover the whole populated radius
    sun.shadow.camera.top = 240; sun.shadow.camera.bottom = -240;
    sun.shadow.camera.far = 560;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    var moon = new THREE.DirectionalLight(0x9fb4e0, 0);   // cool dim fill once the sun sets; no shadow (perf, and the sun's shadow already reads fine faded out)
    scene.add(moon);

    /* DAY / NIGHT CYCLE — full diurnal loop, not just a drift.
       `phase` (0..1) sweeps the whole cycle every DAY_CYCLE_SECS; sun and
       moon orbit opposite each other (moon peaks exactly when the sun is
       at its lowest), and sky/fog/background/light-colour all blend across
       4 keyframes: MIDNIGHT(0) → DAWN(0.25) → NOON(0.5) → DUSK(0.75) → back
       to MIDNIGHT. DAWN/DUSK deliberately reuse the ORIGINAL sunset palette
       (the sim's signature look) as the two keyframes either side of noon —
       only MIDNIGHT (new, near-black blue) and NOON (new, bright open-sky
       blue) are genuinely new colors. `daylight` (0..1, derived from the
       same blend) is exposed on the returned world object so organisms.js
       can gate nocturnal behaviour (see NIGHT_* consts there). */
    var DAY_CYCLE_SECS = 300;      // one full day+night every 5 minutes
    // Jumping the clock is done with an OFFSET rather than by rewriting simTime,
    // because simTime also drives grass wind, gait phases and yawns — moving it
    // would make every animation in the sim jump at the same instant. Only the
    // sky/sun/moon read this offset.
    var dayOffset = 0, lastSimT = 0;
    function setDayPhase(f) {
      var want = ((f % 1) + 1) % 1 * DAY_CYCLE_SECS;
      dayOffset = want - (lastSimT % DAY_CYCLE_SECS);
    }
    var ORBIT_R = 160, ORBIT_H = 130, ORBIT_BASE_Y = 15, ORBIT_Z = 70;

    /* WET/DRY SEASON — much slower than the day/night cycle (a "season" is
       many days), drives grass regrowth speed, the grass field's overall
       green↔brown cast, a cosmetic waterhole shrink, and a breeding-spike
       flag organisms.js reads during the wet peak ("calving after rains"). */
    var SEASON_CYCLE_SECS = 1200;      // one full wet→dry→wet cycle every 20 minutes
    var REGROW_FULL_SECS = 90;         // a fully grazed-out patch regrows to 1.0 in this long, AT full wetness
    var WATER_SHRINK_MIN = 0.72;       // dry-season pool footprint (cosmetic only — water.r logic is unchanged)

    var SKY_TOP    = [0x050912, 0x28395f, 0x4a76b8, 0x30456a].map(function (h) { return new THREE.Color(h); });
    var SKY_MID    = [0x0a1428, 0xd05a35, 0xbcd8f0, 0xf0a060].map(function (h) { return new THREE.Color(h); });
    var SKY_BOT    = [0x0f1d33, 0xf0a860, 0xe8dcb8, 0xfae8a0].map(function (h) { return new THREE.Color(h); });
    var FOG_C      = [0x0a1220, 0xdc8048, 0xcfe0e2, 0xf0b078].map(function (h) { return new THREE.Color(h); });
    var BG_C       = [0x060a14, 0xe89858, 0xbcd4ea, 0xf8c880].map(function (h) { return new THREE.Color(h); });
    var SUN_COLOR  = [0x8899cc, 0xffb060, 0xfff2d8, 0xffb878].map(function (h) { return new THREE.Color(h); });
    var HEMI_SKY   = [0x223350, 0xffd9a0, 0xdff0ff, 0xffe0b0].map(function (h) { return new THREE.Color(h); });
    var HEMI_GRND  = [0x0a0e18, 0x6b5a34, 0x8a7a54, 0x6b5a34].map(function (h) { return new THREE.Color(h); });
    var SUN_INTEN  = [0.0, 1.1, 1.7, 1.2];               // midnight / dawn / noon / dusk
    var HEMI_INTEN = [0.18, 0.55, 0.85, 0.6];
    var DAYLIGHT   = [0.0, 0.55, 1.0, 0.55];              // 0 = full night, 1 = full daylight

    // which 2 keyframes phase sits between, plus an eased (smoothstep) local t
    function dayBlend(phase) {
      var idx = Math.floor(phase * 4) % 4;
      var nxt = (idx + 1) % 4;
      var lt = phase * 4 - Math.floor(phase * 4);
      lt = lt * lt * (3 - 2 * lt);
      return { idx: idx, nxt: nxt, lt: lt };
    }
    function lerpNum(arr, bl) { return arr[bl.idx] + (arr[bl.nxt] - arr[bl.idx]) * bl.lt; }

    /* star field: fixed points on the sky sphere, faded in/out by night-ness.
       Biased toward the upper sky (phi capped) so they don't clutter the horizon. */
    var STAR_COUNT = 700, STAR_R = 680;
    var starPos = new Float32Array(STAR_COUNT * 3);
    for (var si = 0; si < STAR_COUNT; si++) {
      var sTheta = rand() * Math.PI * 2, sPhi = rand() * Math.PI * 0.6;
      starPos[si * 3]     = STAR_R * Math.sin(sPhi) * Math.cos(sTheta);
      starPos[si * 3 + 1] = STAR_R * Math.cos(sPhi);
      starPos[si * 3 + 2] = STAR_R * Math.sin(sPhi) * Math.sin(sTheta);
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    var starMat = new THREE.PointsMaterial({
      color: 0xffffff, size: 1.6, sizeAttenuation: false,
      transparent: true, opacity: 0, depthWrite: false, fog: false
    });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    /* ground plain */
    var ground = new THREE.Mesh(
      new THREE.BoxGeometry(620, 1, 620),
      new THREE.MeshLambertMaterial({ color: GROUND })
    );
    ground.position.y = -0.5;
    ground.receiveShadow = true;
    scene.add(ground);

    // flat colour patches for texture variation
    for (var p = 0; p < 110; p++) {
      var pw = range(4, 12);
      var patch = new THREE.Mesh(
        new THREE.BoxGeometry(pw, 0.12, pw * range(0.6, 1)),
        new THREE.MeshLambertMaterial({ color: pick(GROUND_PATCH) })
      );
      var pa = rand() * Math.PI * 2, pr = range(8, WORLD_RADIUS);
      patch.position.set(Math.cos(pa) * pr, 0.06, Math.sin(pa) * pr);
      patch.rotation.y = rand() * Math.PI;
      patch.receiveShadow = true;
      scene.add(patch);
    }

    /* one big watering hole, offset from centre */
    var holeX = 55, holeZ = -30, holeR = 26;
    var water = new THREE.Mesh(
      new THREE.CylinderGeometry(holeR, holeR, 0.5, 40),
      new THREE.MeshLambertMaterial({ color: WATER, transparent: true, opacity: 0.9 })
    );
    water.position.set(holeX, 0.15, holeZ);
    water.receiveShadow = true;
    scene.add(water);
    var muddyRim = new THREE.Mesh(
      new THREE.CylinderGeometry(holeR + 4, holeR + 4, 0.35, 40),
      new THREE.MeshLambertMaterial({ color: WATER_EDGE })
    );
    muddyRim.position.set(holeX, 0.09, holeZ);
    muddyRim.receiveShadow = true;
    scene.add(muddyRim);

    function nearWater(x, z, pad) {
      var dx = x - holeX, dz = z - holeZ;
      return Math.sqrt(dx * dx + dz * dz) < holeR + pad;
    }

    /* GRASS-AS-RESOURCE: a regular grid of patches, each carrying a biomass
       0..1. Grazers (organisms.js, restMode:'graze') drain the patch they're
       standing on while resting; every patch slowly regrows (rate scales with
       the wet/dry season below). Patches are looked up by grid cell (O(1),
       not a distance scan) so both grazing and the herd's "move toward
       greener ground" bias can query cheaply every frame. A shared DUMMY
       patch (never meaningfully depleted — it's overwritten by every
       out-of-grid caller) is returned for any x,z that falls outside the
       grid (near water / past the edge) so callers never see undefined. */
    var PATCH_SPACING = 22;
    var patches = [];
    var patchGrid = {};
    var DUMMY_PATCH = { x: 0, z: 0, biomass: 1 };
    (function buildPatchGrid() {
      var half = Math.ceil(WORLD_RADIUS / PATCH_SPACING);
      for (var gx = -half; gx <= half; gx++) {
        for (var gz = -half; gz <= half; gz++) {
          var cx = gx * PATCH_SPACING, cz = gz * PATCH_SPACING;
          if (Math.hypot(cx, cz) > WORLD_RADIUS) continue;
          if (nearWater(cx, cz, 4)) continue;
          var patch = { x: cx, z: cz, gx: gx, gz: gz, biomass: 1 };   // gx/gz used by the bushfire spread (neighbour lookup)
          patches.push(patch);
          patchGrid[gx + '_' + gz] = patch;
        }
      }
    })();
    function patchAt(x, z) {
      var key = Math.round(x / PATCH_SPACING) + '_' + Math.round(z / PATCH_SPACING);
      return patchGrid[key] || DUMMY_PATCH;
    }

    /* scatter trees + bushes + kopjes, keeping them out of the water.
       Every placed prop is recorded in `obstacles` so land animals can
       walk around it (see organisms.js collision). type = 'tree' | 'bush' | 'rock'.
       Props tagged with a `floraKey` also get `userData.floraSpec` set to their
       FLORA entry, and are collected into `floraMeshes` — this is what makes
       them clickable (ui.js handleClick) and hoverable (ui.js hover-glow). */
    var obstacles = [];
    var floraMeshes = [];
    function scatter(builderFn, n, rMin, rMax, type, floraKey) {
      var placed = 0, tries = 0;
      while (placed < n && tries < n * 12) {
        tries++;
        var a = rand() * Math.PI * 2, r = range(rMin, rMax);
        var x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (nearWater(x, z, 8)) continue;
        var g = builderFn();
        g.position.set(x, 0, z);
        if (floraKey && window.FLORA && FLORA[floraKey]) {
          g.userData.floraSpec = FLORA[floraKey];
          floraMeshes.push(g);
        }
        scene.add(g);
        obstacles.push({ x: x, z: z, r: g.userData.rCollide || 2.5, type: type, canopyY: g.userData.canopyY, forkY: g.userData.forkY });
        placed++;
      }
    }
    scatter(acacia, 40, 12, WORLD_RADIUS - 8, 'tree', 'acacia');
    scatter(bush, 62, 8, WORLD_RADIUS - 6, 'bush', 'bush');
    scatter(kopje, 16, 16, WORLD_RADIUS - 12, 'rock');

    // Like scatter(), but also keeps a new prop clear of specific EXISTING
    // obstacle types (and of its own kind) by a minimum clearance — for
    // props meant to read as rare, standalone landmarks (baobab, termite
    // mound) rather than blending into the regular tree/bush/rock scatter.
    // minSep is a clearance BEYOND each existing prop's own footprint
    // (`o.r`), matching how nearWater() already adds `holeR + pad`.
    function scatterSpaced(builderFn, n, rMin, rMax, type, floraKey, minSep, avoidTypes) {
      var placed = 0, tries = 0;
      while (placed < n && tries < n * 60) {
        tries++;
        var a = rand() * Math.PI * 2, r = range(rMin, rMax);
        var x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (nearWater(x, z, 8)) continue;
        var clear = true;
        for (var i = 0; i < obstacles.length; i++) {
          var o = obstacles[i];
          if (avoidTypes.indexOf(o.type) === -1 && o.type !== type) continue;
          if (Math.hypot(x - o.x, z - o.z) < minSep + o.r) { clear = false; break; }
        }
        if (!clear) continue;
        var g = builderFn();
        g.position.set(x, 0, z);
        if (floraKey && window.FLORA && FLORA[floraKey]) {
          g.userData.floraSpec = FLORA[floraKey];
          floraMeshes.push(g);
        }
        scene.add(g);
        obstacles.push({ x: x, z: z, r: g.userData.rCollide || 2.5, type: type });
        placed++;
      }
      return placed;
    }
    scatterSpaced(baobab, 7, 20, WORLD_RADIUS - 10, 'baobab', 'baobab', 30, ['tree', 'rock']);
    scatterSpaced(termiteMound, 18, 10, WORLD_RADIUS - 6, 'termite', 'termite', 16, ['tree', 'rock']);

    /* instanced grass — thousands of short blades, cheap, via one InstancedMesh.
       Blades are grouped into clumps (a few blades around a shared centre) so the
       plain reads as tufts of grass, not isolated sticks. Coloured per-instance. */
    var GRASS_COUNT = 9500;
    var bladeGeo = new THREE.BoxGeometry(0.32, 1, 0.32);
    var grassMat = new THREE.MeshLambertMaterial({ vertexColors: false });
    // wind sway: bend the TOP of each blade with a per-blade phase (from its
    // instance position) so the field ripples. Patched into the Lambert shader
    // via onBeforeCompile — keeps instancing, per-instance colour + lighting.
    // uHover is a separate toggle (not a material swap) specifically so
    // hover-glow can never disturb the live uTime uniform below — swapping
    // grass.material to a cloned hover material would compile a SECOND shader
    // instance that never receives world.update()'s uTime, freezing the wind
    // sway on every blade for as long as any one blade is hovered.
    grassMat.onBeforeCompile = function (shader) {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uHover = { value: 0 };
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n' +
        'float wPhase = instanceMatrix[3].x * 0.12 + instanceMatrix[3].z * 0.12;\n' +
        'float wTop = max(0.0, position.y + 0.5);\n' +            // 0 at base, 1 at tip
        'float wSway = sin(uTime * 1.6 + wPhase) * 0.28 * wTop;\n' +
        'transformed.x += wSway;\n' +
        'transformed.z += wSway * 0.35;\n'
      );
      shader.fragmentShader = 'uniform float uHover;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n' +
        'gl_FragColor.rgb += uHover * vec3(0.22, 0.20, 0.08);\n'
      );
      grassMat.userData.shader = shader;
    };
    var grass = new THREE.InstancedMesh(bladeGeo, grassMat, GRASS_COUNT);
    grass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(GRASS_COUNT * 3), 3);
    grass.receiveShadow = true;
    var dummy = new THREE.Object3D();
    var col = new THREE.Color();
    var placed = 0;
    // per-blade base data, kept around (not just baked into the matrix) so the
    // periodic grass-resource visual refresh (see update() below) can rebuild
    // height/colour from patch biomass + season wetness without re-scattering.
    var bladeX = new Float32Array(GRASS_COUNT), bladeZ = new Float32Array(GRASS_COUNT);
    var bladeBaseH = new Float32Array(GRASS_COUNT);
    var bladeSX = new Float32Array(GRASS_COUNT), bladeSZ = new Float32Array(GRASS_COUNT);
    var bladeTiltX = new Float32Array(GRASS_COUNT), bladeTiltZ = new Float32Array(GRASS_COUNT), bladeRotY = new Float32Array(GRASS_COUNT);
    var bladeBaseColor = [];
    var bladePatch = [];
    while (placed < GRASS_COUNT) {
      // new clump centre
      var ca = rand() * Math.PI * 2, cr = range(5, WORLD_RADIUS);
      var cx = Math.cos(ca) * cr, cz = Math.sin(ca) * cr;
      if (nearWater(cx, cz, 3)) continue;
      var blades = 4 + Math.floor(rand() * 5);            // 4–8 blades per clump
      for (var bcount = 0; bcount < blades && placed < GRASS_COUNT; bcount++) {
        var oa = rand() * Math.PI * 2, od = range(0, 1.3);  // spread within the clump
        var gx = cx + Math.cos(oa) * od, gz = cz + Math.sin(oa) * od;
        var gh = range(0.7, 1.7);                           // shorter than before
        var sx = range(0.6, 1.1), sz = range(0.6, 1.1);
        var tx = range(-0.12, 0.12), tz = range(-0.12, 0.12), ry = rand() * Math.PI;
        dummy.position.set(gx, gh / 2, gz);
        dummy.scale.set(sx, gh, sz);
        dummy.rotation.set(tx, ry, tz); // slight lean
        dummy.updateMatrix();
        grass.setMatrixAt(placed, dummy.matrix);
        var baseHex = pick(GRASS_COLORS);
        col.setHex(baseHex);
        grass.setColorAt(placed, col);
        bladeX[placed] = gx; bladeZ[placed] = gz; bladeBaseH[placed] = gh;
        bladeSX[placed] = sx; bladeSZ[placed] = sz;
        bladeTiltX[placed] = tx; bladeTiltZ[placed] = tz; bladeRotY[placed] = ry;
        bladeBaseColor.push(new THREE.Color(baseHex));
        bladePatch.push(patchAt(gx, gz));
        placed++;
      }
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    scene.add(grass);

    /* season-driven grass refresh: rebuild every blade's height + colour from
       its assigned patch's biomass and the current wetness. Heavier than a
       per-frame tweak (matrix rebuild × 9500), so it's throttled — see the
       GRASS_REFRESH accumulator in update(). */
    var GREEN_TARGET = new THREE.Color(0x5f8a3a);   // lush wet-season tint
    var BROWN_TARGET = new THREE.Color(0x8a6a35);   // grazed-down / dry-season tint
    var CHAR_TARGET  = new THREE.Color(0x181310);   // near-black charred stubble (bushfire — overrides season colour while patch.burnedT > 0)
    var FLUSH_TARGET = new THREE.Color(0x66b52e);   // extra-lush green-flush regrowth (brighter than GREEN_TARGET, while patch.flushT > 0)
    function refreshGrassVisuals(wetness) {
      for (var i = 0; i < GRASS_COUNT; i++) {
        var gp = bladePatch[i];
        var biomass = gp.biomass;
        var h = bladeBaseH[i] * (0.35 + 0.65 * biomass);   // shorter where grazed down / burnt off
        dummy.position.set(bladeX[i], h / 2, bladeZ[i]);
        dummy.scale.set(bladeSX[i], h, bladeSZ[i]);
        dummy.rotation.set(bladeTiltX[i], bladeRotY[i], bladeTiltZ[i]);
        dummy.updateMatrix();
        grass.setMatrixAt(i, dummy.matrix);
        // bushfire overrides the normal season colour: charred-black during the
        // burn/char window, then an extra-green flush while the patch regrows fast.
        if (gp.burning || gp.burnedT > 0) {
          col.copy(CHAR_TARGET);
        } else if (gp.flushT > 0) {
          col.copy(bladeBaseColor[i]);
          col.lerp(FLUSH_TARGET, 0.55 + 0.4 * biomass);    // lusher than normal, deepening as the flush grows back in
        } else {
          col.copy(bladeBaseColor[i]);
          col.lerp(GREEN_TARGET, wetness * 0.6 * biomass);   // greens up where lush AND it's the wet season
          col.lerp(BROWN_TARGET, (1 - biomass) * 0.8);       // grazed dirt stays brown regardless of season
        }
        grass.setColorAt(i, col);
      }
      grass.instanceMatrix.needsUpdate = true;
      grass.instanceColor.needsUpdate = true;
    }
    if (window.FLORA && FLORA.grass) {
      grass.userData.floraSpec = FLORA.grass;
      // hover-glow hook: all 4200 blades share one material, so there's no
      // per-blade highlight — hovering any blade tints the whole field via
      // the uHover uniform above, instead of the generic per-mesh material
      // clone-swap ui.js uses for organisms/trees/bushes (see comment above).
      grass.userData.setHover = function (on) {
        if (grassMat.userData.shader) grassMat.userData.shader.uniforms.uHover.value = on ? 1 : 0;
      };
      floraMeshes.push(grass);
    }

    /* drifting dust motes catching the low sun */
    var DUST = 460;
    var positions = new Float32Array(DUST * 3);
    for (var c = 0; c < DUST; c++) {
      positions[c * 3] = range(-WORLD_RADIUS, WORLD_RADIUS);
      positions[c * 3 + 1] = range(1, 40);
      positions[c * 3 + 2] = range(-WORLD_RADIUS, WORLD_RADIUS);
    }
    var dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
      color: 0xffe0b0, size: 0.5, transparent: true, opacity: 0.5, sizeAttenuation: true
    }));
    scene.add(dust);

    /* ============================================================
       TRANSIENT WEATHER — season-gated RAIN & DUST-STORM events.
       Purely visual + audio (audio lives in sfx.js, driven off the
       worldOut.weather field below); layered ON TOP of the day/night +
       season blend in update() — never replacing it. Particle pools are
       allocated ONCE here and recycled every frame (the same fixed-pool
       approach as the dust motes above — no per-frame allocation).
       Positions use Math.random() (NOT the seeded rand()) on purpose:
       weather is cosmetic and must not consume the world-layout RNG
       stream, so the savanna still lays out identically every reload. */

    // base fog distances — the day/night blend never touches near/far, so
    // these are the true baseline the storm lerp pulls IN from (and returns to).
    var BASE_FOG_NEAR = scene.fog.near, BASE_FOG_FAR = scene.fog.far;
    var RAIN_FOG = new THREE.Color(0x5a6470);   // overcast grey-blue
    var RAIN_SKY = new THREE.Color(0x6b7480);
    var DUST_FOG = new THREE.Color(0x9a7a48);   // brown/tan haze
    var DUST_SKY = new THREE.Color(0xb59356);
    var DUST_SUN = new THREE.Color(0xcea25a);   // warm, dimmed sun disc

    // -- RAIN: bluish-grey Points that FOLLOW the camera in XZ (see the cam
    //    arg to update()), falling straight down, recycled to the top once
    //    they pass the ground. --
    var RAIN_COUNT = 1500;
    var RAIN_AREA  = 95;      // half-extent (x/z) of the cell kept centred on the camera
    var RAIN_TOP   = 90, RAIN_BOT = -3;
    var RAIN_SPEED = 60, RAIN_WIND = 5;         // fall speed / slight horizontal slant
    var rainPos = new Float32Array(RAIN_COUNT * 3);
    for (var ri = 0; ri < RAIN_COUNT; ri++) {
      rainPos[ri * 3]     = (Math.random() * 2 - 1) * RAIN_AREA;
      rainPos[ri * 3 + 1] = RAIN_BOT + Math.random() * (RAIN_TOP - RAIN_BOT);
      rainPos[ri * 3 + 2] = (Math.random() * 2 - 1) * RAIN_AREA;
    }
    var rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    var rainMat = new THREE.PointsMaterial({
      color: 0xaebccd, size: 0.5, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true
    });
    var rain = new THREE.Points(rainGeo, rainMat);
    rain.visible = false;
    scene.add(rain);

    // -- DUST-STORM: tan Points blown roughly HORIZONTALLY (wind), denser near
    //    the ground, also camera-following. --
    var DSTORM_COUNT = 1300;
    var DSTORM_AREA  = 95;
    var DSTORM_LOW = 0.5, DSTORM_HIGH = 34;
    var DSTORM_WIND_X = 46, DSTORM_WIND_Z = 13;  // fast, mostly one direction
    var dstormPos = new Float32Array(DSTORM_COUNT * 3);
    for (var di = 0; di < DSTORM_COUNT; di++) {
      dstormPos[di * 3]     = (Math.random() * 2 - 1) * DSTORM_AREA;
      dstormPos[di * 3 + 1] = DSTORM_LOW + Math.pow(Math.random(), 2) * (DSTORM_HIGH - DSTORM_LOW); // bias low
      dstormPos[di * 3 + 2] = (Math.random() * 2 - 1) * DSTORM_AREA;
    }
    var dstormGeo = new THREE.BufferGeometry();
    dstormGeo.setAttribute('position', new THREE.BufferAttribute(dstormPos, 3));
    var dstormMat = new THREE.PointsMaterial({
      color: 0xc2a066, size: 0.95, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true
    });
    var dstorm = new THREE.Points(dstormGeo, dstormMat);
    dstorm.visible = false;
    scene.add(dstorm);

    /* weather event state machine (closure scope). ONE event at a time: while
       clear a countdown rolls; when it fires AND the season allows (RAIN only in
       the wet window, DUST only in the dry window) the matching event starts for
       a random duration, then a clear gap before the next roll. weatherIntensity
       ramps 0→1 at onset and 1→0 at the end so every visual/audio hook fades
       smoothly. Timing uses Math.random() (varied between runs, like sfx.js's
       call scheduler) — not the layout RNG. */
    var RAIN_WET_MIN = 0.7;     // RAIN only when wetness > this (wet window)
    var DUST_WET_MAX = 0.3;     // DUST only when wetness < this (dry window)
    var WX_RAMP = 6;            // fade-in / fade-out seconds
    var WX_DUR_MIN = 25, WX_DUR_MAX = 45;     // event length window
    var WX_GAP_MIN = 45, WX_GAP_MAX = 110;    // clear gap between events
    var WX_RETRY = 8;          // roll fired outside any season window — wait this long, re-roll
    var weatherState = 'clear';               // 'clear' | 'rain' | 'dust'
    var weatherIntensity = 0;                 // 0..1, ramped
    var wxElapsed = 0, wxDuration = 0;
    var wxGap = WX_GAP_MIN + Math.random() * (WX_GAP_MAX - WX_GAP_MIN);
    function wxStart(kind) {
      weatherState = kind;
      wxElapsed = 0;
      wxDuration = WX_DUR_MIN + Math.random() * (WX_DUR_MAX - WX_DUR_MIN);
    }

    var WATER_WET = new THREE.Color(WATER), WATER_DRY = new THREE.Color(0x5a6a3a);
    var WATER_EDGE_WET = new THREE.Color(WATER_EDGE), WATER_EDGE_DRY = new THREE.Color(0x6b5a2e);
    var grassRefreshAccum = 0;
    var GRASS_REFRESH_SECS = 0.5;   // throttle the 9500-blade visual rebuild — regrowth math itself runs every frame

    /* ============================================================
       BUSHFIRE — a SPATIAL fire on the grass-patch grid (NOT a global
       tint like rain/dust). A bounded set of burning CELLS spreads
       cell→cell, biased DOWNWIND (reusing the dust-storm wind vector),
       halted by firebreaks — a neighbour never catches if it is low on
       fuel (bare / grazed-down ground), off the grid, or over/at the
       water — and by a hard extent + lifetime cap so a fire can NEVER
       scorch the whole plain and starve the herbivores. Each burnt
       patch runs a green → black-char → lush green-flush → normal arc
       via patch.burnedT / patch.flushT, read in refreshGrassVisuals()
       (colour override) and in the regrow loop (biomass). Flame + smoke
       are fixed-pool THREE.Points, recycled every frame with Math.random
       jitter (NOT the seeded rand()) so the world-layout RNG is untouched
       — the same rule the rain/dust particles follow. Exposed to
       organisms.js via world.fireActive / world.nearestFire(x,z) and
       ignited on demand via world.trigger('fire'). ============ */
    var FIRE_FUEL_MIN    = 0.35;  // a patch needs at least this biomass to ignite OR catch — bare + grazed ground is a firebreak
    var FIRE_BURN_SECS   = 4.0;   // seconds a cell flames before going to char (it spreads to neighbours during this window)
    var FIRE_SPREAD_DELAY = 2.5;  // a cell burns ALONE this long before it starts trying to ignite neighbours — fire visibly establishes at one spot first, then spreads in the remaining window
    var FIRE_CHAR_SECS   = 16;    // charred-black window after the flame, before the green flush
    var FIRE_FLUSH_SECS  = 34;    // green-flush window: fast regrow + extra-green tint, then back to a normal patch
    var FIRE_FLUSH_MULT  = 3.2;   // green-flush regrows this many× faster than the normal season rate
    var FIRE_MAX_CELLS   = 60;    // SAFETY CAP: at most this many patches burn in one fire (~15% of the plain) — herbivores never starved out
    var FIRE_MAX_SECS    = 45;    // SAFETY CAP: after this long the front stops igniting NEW cells (the burning ones still finish)
    var FIRE_SPREAD_BASE = 0.9;   // base per-second ignition probability to an eligible neighbour (scaled by wind alignment × dt)
    var FIRE_RAMP        = 1.8;   // fireIntensity fade-in / fade-out seconds (drives particle opacity + the smoke haze)
    var FIRE_GAP_MIN = 260, FIRE_GAP_MAX = 520;   // RANDOM-path ignition gap — MUCH rarer than rain/dust, and only rolls in the dry window
    var FIRE_RETRY = 12;          // random roll landed outside the dry window — wait this long, then re-roll
    var WATER_BREAK_PAD = 6;      // treat a patch this close to the pool as a water firebreak (water cells are already off-grid — belt-and-suspenders)
    var FIRE_SMOKE_FULL = 25;     // active-cell count at which the smoke-haze scene tint reaches full strength
    // wind: reuse the dust-storm vector so fire leans the way the dust blows
    var _fwLen = Math.hypot(DSTORM_WIND_X, DSTORM_WIND_Z) || 1;
    var FIRE_WIND_NX = DSTORM_WIND_X / _fwLen, FIRE_WIND_NZ = DSTORM_WIND_Z / _fwLen;
    var NEI8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

    var activeFires = [];         // [{patch, x, z, gx, gz, burnT}] — the live burning cells (bounded by FIRE_MAX_CELLS)
    var fireActiveFlag = false;   // mirrors activeFires.length > 0 — exposed as world.fireActive
    var fireBurnedCount = 0;      // cells ignited in the CURRENT fire (reset when a fire starts from cold) — enforces FIRE_MAX_CELLS
    var fireAge = 0;              // seconds since the current fire started — enforces FIRE_MAX_SECS
    var fireIntensity = 0;        // 0..1, ramps up while burning / down after — particle opacity + smoke tint
    var fireGap = FIRE_GAP_MIN + Math.random() * (FIRE_GAP_MAX - FIRE_GAP_MIN);

    // -- flame Points: orange/yellow motes rising + flickering, additive glow --
    var FLAME_COUNT = 380, FLAME_RISE = 7, FLAME_TOP = 5.5, FIRE_CELL_R = 8;
    var flamePos = new Float32Array(FLAME_COUNT * 3);
    for (var fi = 0; fi < FLAME_COUNT; fi++) { flamePos[fi * 3 + 1] = -999; }   // park below ground until a fire spawns them
    var flameGeo = new THREE.BufferGeometry();
    flameGeo.setAttribute('position', new THREE.BufferAttribute(flamePos, 3));
    var flameMat = new THREE.PointsMaterial({
      color: 0xff8a20, size: 2.2, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending
    });
    var flame = new THREE.Points(flameGeo, flameMat);
    flame.visible = false;
    scene.add(flame);

    // -- smoke Points: darker, bigger motes rising higher + drifting downwind --
    var SMOKE_COUNT = 180, SMOKE_RISE = 5, SMOKE_TOP = 22, SMOKE_DRIFT = 6;
    var smokePos = new Float32Array(SMOKE_COUNT * 3);
    for (var smi = 0; smi < SMOKE_COUNT; smi++) { smokePos[smi * 3 + 1] = -999; }
    var smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    var smokeMat = new THREE.PointsMaterial({
      color: 0x2b2622, size: 3.2, transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true
    });
    var smoke = new THREE.Points(smokeGeo, smokeMat);
    smoke.visible = false;
    scene.add(smoke);

    // subtle warm smoke haze applied to the (already day/night + weather blended)
    // scene during a big fire — layered the SAME non-cumulative way the weather
    // block is: every target is re-copied from the day/night blend each frame, so
    // this is identity at fireIntensity 0 and never drifts.
    var FIRE_SMOKE = new THREE.Color(0x6b5544), FIRE_SKY = new THREE.Color(0x8a6a52), FIRE_SUN = new THREE.Color(0xd87038);

    // a random patch with enough fuel to start a fire (Math.random — cosmetic pick, not the layout RNG)
    function pickFuelPatch() {
      var cands = [];
      for (var i = 0; i < patches.length; i++) {
        var p = patches[i];
        if (p.biomass >= FIRE_FUEL_MIN && !p.burning && !(p.burnedT > 0) && !(p.flushT > 0)) cands.push(p);
      }
      return cands.length ? cands[(Math.random() * cands.length) | 0] : null;
    }
    function igniteCell(p) {
      p.burning = true;
      p.biomass = 0;          // grass is consumed the instant it catches
      p.burnedT = 0;
      p.flushT = 0;
      activeFires.push({ patch: p, x: p.x, z: p.z, gx: p.gx, gz: p.gz, burnT: FIRE_BURN_SECS });
      fireBurnedCount++;
      fireActiveFlag = true;
      if (worldOut) worldOut.fireActive = true;   // reflect immediately (before the next update()) so a UI trigger reads it live this tick
    }
    // start a fire at a fuelled patch. One fire at a time: a call while a fire is
    // already burning is a NO-OP (returns false). Used by both trigger('fire') and
    // the rare dry-season random roll.
    function igniteFire(seed) {
      if (fireActiveFlag) return false;
      var p = seed || pickFuelPatch();
      if (!p) return false;
      fireBurnedCount = 0;
      fireAge = 0;
      igniteCell(p);
      return true;
    }
    // per-second ignition probability toward one neighbour, biased downwind, × dt
    function spreadChanceDt(dgx, dgz, dt) {
      var inv = 1 / Math.hypot(dgx, dgz);
      var align = (dgx * FIRE_WIND_NX + dgz * FIRE_WIND_NZ) * inv;   // -1 upwind .. +1 downwind
      return FIRE_SPREAD_BASE * (0.3 + 0.7 * (0.5 + 0.5 * align)) * dt;
    }
    function trySpread(cell, dt) {
      for (var n = 0; n < 8; n++) {
        if (fireBurnedCount >= FIRE_MAX_CELLS) return;              // extent cap reached
        var dgx = NEI8[n][0], dgz = NEI8[n][1];
        var np = patchGrid[(cell.gx + dgx) + '_' + (cell.gz + dgz)];
        if (!np) continue;                                          // off-grid → firebreak (plain edge / over water)
        if (np.burning || np.burnedT > 0 || np.flushT > 0) continue;// already burning / recovering
        if (np.biomass < FIRE_FUEL_MIN) continue;                   // low fuel → firebreak (bare + grazed ground)
        if (nearWater(np.x, np.z, WATER_BREAK_PAD)) continue;       // water → firebreak
        if (Math.random() < spreadChanceDt(dgx, dgz, dt)) igniteCell(np);
      }
    }
    // nearest ACTIVE burning cell to (x,z) — cheap linear scan over the bounded
    // active set, one small return object; null (fast) when nothing is burning.
    function nearestFire(x, z) {
      if (!fireActiveFlag) return null;
      var best = -1, bd = Infinity;
      for (var i = 0; i < activeFires.length; i++) {
        var c = activeFires[i];
        var dx = c.x - x, dz = c.z - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return null;
      var bc = activeFires[best];
      return { x: bc.x, z: bc.z, dist: Math.sqrt(bd) };
    }
    // centroid of the ACTIVE burning cells — the middle of the LIVE front, which
    // walks downwind as the cells behind it char out. A camera that wants to see
    // flame must frame this, not the ignition cell: that cell is black char
    // FIRE_BURN_SECS after the strike and stays black for FIRE_CHAR_SECS.
    function fireCentre() {
      if (!fireActiveFlag || !activeFires.length) return null;
      var x = 0, z = 0;
      for (var i = 0; i < activeFires.length; i++) { x += activeFires[i].x; z += activeFires[i].z; }
      return { x: x / activeFires.length, z: z / activeFires.length, count: activeFires.length };
    }
    // nearest patch with enough fuel to catch — lets a caller start a fire WHERE
    // it wants one instead of anywhere on the plain.
    function nearestFuelPatch(x, z) {
      var best = null, bd = Infinity;
      for (var i = 0; i < patches.length; i++) {
        var p = patches[i];
        if (p.biomass < FIRE_FUEL_MIN || p.burning || p.burnedT > 0 || p.flushT > 0) continue;
        var dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }
    // FROZEN API: force an event to start NOW, bypassing the season gate.
    // secs (optional) — force this event's length instead of the random 25-45s
    // window. The cinematic needs a weather beat to fit its shot, and 'clear'
    // ends whatever is running so the next beat starts from a clean sky.
    function trigger(kind, secs) {
      if (kind === 'rain' || kind === 'dust') {
        wxStart(kind);
        if (typeof secs === 'number' && secs > 0) wxDuration = secs;
      } else if (kind === 'fire') igniteFire();
      else if (kind === 'clear') {
        weatherState = 'clear';
        wxGap = WX_GAP_MIN + Math.random() * (WX_GAP_MAX - WX_GAP_MIN);
      }
    }

    // advance the burning front: age each cell, spread while under the caps, then
    // reap burnt-out cells into their char window. Called from update() BEFORE the
    // regrow pass so a cell that finishes this frame chars this frame.
    function updateFire(dt, t) {
      if (fireActiveFlag) {
        fireAge += dt;
        var count = activeFires.length;                          // snapshot — cells ignited this frame don't also spread this frame
        for (var i = 0; i < count; i++) {
          var cell = activeFires[i];
          cell.burnT -= dt;
          var burnedFor = FIRE_BURN_SECS - cell.burnT;             // how long THIS cell has been alight
          if (burnedFor >= FIRE_SPREAD_DELAY && fireBurnedCount < FIRE_MAX_CELLS && fireAge < FIRE_MAX_SECS) trySpread(cell, dt);
        }
        for (var j = activeFires.length - 1; j >= 0; j--) {       // reap (swap-pop, iterate backward so new cells at the tail are skipped)
          if (activeFires[j].burnT <= 0) {
            var c = activeFires[j];
            c.patch.burning = false;
            c.patch.biomass = 0;
            c.patch.burnedT = FIRE_CHAR_SECS;                    // hand off to the char → flush arc (advanced in the regrow loop)
            activeFires[j] = activeFires[activeFires.length - 1];
            activeFires.pop();
          }
        }
        fireActiveFlag = activeFires.length > 0;
      }
      // intensity ramp (up while burning, down after) — drives particle opacity + haze
      var target = fireActiveFlag ? 1 : 0;
      fireIntensity += (target - fireIntensity) * Math.min(1, dt / FIRE_RAMP);
      if (fireIntensity < 0.002 && !fireActiveFlag) fireIntensity = 0;
      animateFireParticles(dt, t);
    }
    // recycle the flame + smoke pools around the live burning cells (world-space,
    // NOT camera-following — fire is localized). Math.random jitter only.
    function animateFireParticles(dt, t) {
      if (fireIntensity <= 0) {
        if (flame.visible) flame.visible = false;
        if (smoke.visible) smoke.visible = false;
        return;
      }
      flame.visible = true; smoke.visible = true;
      flameMat.opacity = 0.98 * fireIntensity;
      smokeMat.opacity = 0.5 * fireIntensity;
      var nA = activeFires.length;
      var fpa = flameGeo.attributes.position.array;
      for (var i = 0; i < FLAME_COUNT; i++) {
        var yi = i * 3 + 1;
        fpa[yi] += dt * FLAME_RISE;
        fpa[i * 3]     += Math.sin(t * 9 + i) * dt * 0.6;        // horizontal flicker
        fpa[i * 3 + 2] += Math.cos(t * 8 + i) * dt * 0.6;
        if (fpa[yi] > FLAME_TOP || fpa[yi] < 0) {                // rose out / parked below ground → (re)spawn at a burning cell (or drop out of sight if the fire's gone)
          if (nA > 0) {
            var c = activeFires[(Math.random() * nA) | 0];
            fpa[i * 3]     = c.x + (Math.random() * 2 - 1) * FIRE_CELL_R;
            fpa[yi]        = 0.2 + Math.random() * 0.8;
            fpa[i * 3 + 2] = c.z + (Math.random() * 2 - 1) * FIRE_CELL_R;
          } else { fpa[yi] = -999; }
        }
      }
      flameGeo.attributes.position.needsUpdate = true;
      var spa = smokeGeo.attributes.position.array;
      for (var s = 0; s < SMOKE_COUNT; s++) {
        var syi = s * 3 + 1;
        spa[syi]       += dt * SMOKE_RISE;
        spa[s * 3]     += dt * FIRE_WIND_NX * SMOKE_DRIFT + Math.sin(t * 0.7 + s) * dt * 0.5;
        spa[s * 3 + 2] += dt * FIRE_WIND_NZ * SMOKE_DRIFT + Math.cos(t * 0.6 + s) * dt * 0.5;
        if (spa[syi] > SMOKE_TOP || spa[syi] < 0) {              // rose out / parked below ground → (re)spawn at a burning cell
          if (nA > 0) {
            var sc = activeFires[(Math.random() * nA) | 0];
            spa[s * 3]     = sc.x + (Math.random() * 2 - 1) * FIRE_CELL_R;
            spa[syi]       = 1 + Math.random() * 2;
            spa[s * 3 + 2] = sc.z + (Math.random() * 2 - 1) * FIRE_CELL_R;
          } else { spa[syi] = -999; }
        }
      }
      smokeGeo.attributes.position.needsUpdate = true;
    }

    var worldOut = {
      radius: WORLD_RADIUS,
      water: { x: holeX, z: holeZ, r: holeR },   // logical drink/collision radius — NEVER changed by season (see cosmetic-only shrink below)
      obstacles: obstacles,
      floraMeshes: floraMeshes,
      daylight: 1,      // 0..1, live — 0 at deep night, 1 at noon (see dayBlend above)
      isNight: false,   // live — organisms.js reads this to gate nocturnal behaviour
      grassPatches: patches,        // live — [{x,z,biomass}], mutated in place by grazing + regrowth
      grassPatchAt: patchAt,        // (x,z) -> nearest patch (O(1) grid lookup), for grazing + herd targeting
      wetness: 1,        // 0..1, live — 1 = wet-season peak, 0 = dry-season peak
      calvingBoost: false,   // live — true during the wet-season plateau; organisms.js shortens herbivore breed timers
      weather: 'clear',      // live — 'clear' | 'rain' | 'dust' (transient season-gated events)
      intensity: 0,          // live — 0..1 weather-event intensity, ramps up at onset / down at end
      fireActive: false,     // live — true while any bushfire cell is burning (organisms.js reads this)
      trigger: trigger,      // (kind, secs?) 'rain'|'dust'|'fire'|'clear' — force that event NOW, bypassing the season gate; secs overrides the random event length
      setDayPhase: setDayPhase,   // (0..1) jump the time of day — 0 midnight, .25 dawn, .5 noon, .75 dusk. Shifts an OFFSET, so simTime itself (and every animation keyed off it) is untouched.
      nearestFire: nearestFire,   // (x,z) -> {x,z,dist} of the nearest ACTIVE burning cell, or null when nothing is burning
      fireCentre: fireCentre,     // () -> {x,z,count} centre of the live burning front, or null — this is what a camera should frame
      igniteFireAt: function (x, z) { return igniteFire(nearestFuelPatch(x, z)); },  // start a fire at the nearest fuelled patch to (x,z); no-op while one already burns
      update: function (dt, t, cam) {
        if (grassMat.userData.shader) grassMat.userData.shader.uniforms.uTime.value = t;
        var arr = dGeo.attributes.position.array;
        for (var k = 0; k < DUST; k++) {
          arr[k * 3] += dt * (1.2 + Math.sin(t * 0.2 + k) * 0.5); // drift with the wind
          arr[k * 3 + 1] += dt * 0.25 * Math.sin(t * 0.4 + k);
          if (arr[k * 3] > WORLD_RADIUS) arr[k * 3] = -WORLD_RADIUS;
        }
        dGeo.attributes.position.needsUpdate = true;

        // --- day/night cycle: blend the 4 keyframes, orbit sun+moon opposite each other ---
        lastSimT = t;
        var cyclePos = (t + dayOffset) % DAY_CYCLE_SECS;
        if (cyclePos < 0) cyclePos += DAY_CYCLE_SECS;     // defensive: t should never go negative, but mod of a negative in JS can
        var phase = cyclePos / DAY_CYCLE_SECS;
        var bl = dayBlend(phase);

        skyMat.uniforms.top.value.copy(SKY_TOP[bl.idx]).lerp(SKY_TOP[bl.nxt], bl.lt);
        skyMat.uniforms.mid.value.copy(SKY_MID[bl.idx]).lerp(SKY_MID[bl.nxt], bl.lt);
        skyMat.uniforms.bot.value.copy(SKY_BOT[bl.idx]).lerp(SKY_BOT[bl.nxt], bl.lt);
        scene.fog.color.copy(FOG_C[bl.idx]).lerp(FOG_C[bl.nxt], bl.lt);
        scene.background.copy(BG_C[bl.idx]).lerp(BG_C[bl.nxt], bl.lt);
        sun.color.copy(SUN_COLOR[bl.idx]).lerp(SUN_COLOR[bl.nxt], bl.lt);
        hemi.color.copy(HEMI_SKY[bl.idx]).lerp(HEMI_SKY[bl.nxt], bl.lt);
        hemi.groundColor.copy(HEMI_GRND[bl.idx]).lerp(HEMI_GRND[bl.nxt], bl.lt);

        var daylight = lerpNum(DAYLIGHT, bl);
        sun.intensity = lerpNum(SUN_INTEN, bl);
        hemi.intensity = lerpNum(HEMI_INTEN, bl);

        var angle = phase * Math.PI * 2;
        var sunElev = -Math.cos(angle);           // -1 at midnight, 0 at dawn/dusk, +1 at noon
        sun.position.set(Math.sin(angle) * ORBIT_R, ORBIT_BASE_Y + sunElev * ORBIT_H, ORBIT_Z);
        var moonElev = Math.cos(angle);            // exact opposite — moon peaks at midnight
        moon.position.set(-Math.sin(angle) * ORBIT_R, ORBIT_BASE_Y + moonElev * ORBIT_H, ORBIT_Z);
        moon.intensity = Math.max(0, 0.45 - daylight) * 0.9;

        starMat.opacity = Math.max(0, Math.min(1, 1 - daylight * 1.8));

        worldOut.daylight = daylight;
        worldOut.isNight = daylight < 0.3;

        // --- wet/dry season: regrow every patch, tint water, flag the calving window ---
        var seasonCyclePos = t % SEASON_CYCLE_SECS;
        if (seasonCyclePos < 0) seasonCyclePos += SEASON_CYCLE_SECS;
        var seasonPhase = seasonCyclePos / SEASON_CYCLE_SECS;
        var wetness = (Math.cos(seasonPhase * Math.PI * 2) + 1) / 2;   // 1 at phase 0 (wet peak), 0 at phase .5 (dry peak)

        // rare RANDOM bushfire ignition — dry window only (wetness < DUST_WET_MAX),
        // much rarer than rain/dust. The MANUAL trigger('fire') path ignores this gate.
        if (!fireActiveFlag) {
          fireGap -= dt;
          if (fireGap <= 0) {
            if (wetness < DUST_WET_MAX && igniteFire()) {
              fireGap = FIRE_GAP_MIN + Math.random() * (FIRE_GAP_MAX - FIRE_GAP_MIN);
            } else {
              fireGap = FIRE_RETRY;   // outside the dry window (or no fuelled patch) — short wait, then re-roll
            }
          }
        }

        // advance the bushfire (spread / burn-out / particles / intensity) BEFORE the
        // regrow pass, so a cell that finishes burning this frame enters its char window now
        updateFire(dt, t);

        var regrowRate = (1 / REGROW_FULL_SECS) * (0.35 + 0.65 * wetness);   // dry season regrows at ~35% speed
        for (var pi = 0; pi < patches.length; pi++) {
          var pt = patches[pi];
          if (pt.burning) continue;                         // actively flaming — biomass held at 0
          if (pt.burnedT > 0) {                             // charred window: stays black + bare, then flips to green-flush
            pt.burnedT -= dt;
            pt.biomass = 0;
            if (pt.burnedT <= 0) { pt.burnedT = 0; pt.flushT = FIRE_FLUSH_SECS; }
            continue;
          }
          if (pt.flushT > 0) {                              // green-flush: regrow FAST (extra-green tint in refreshGrassVisuals)
            pt.flushT -= dt;
            if (pt.flushT < 0) pt.flushT = 0;
            if (pt.biomass < 1) pt.biomass = Math.min(1, pt.biomass + regrowRate * FIRE_FLUSH_MULT * dt);
            continue;
          }
          if (pt.biomass < 1) pt.biomass = Math.min(1, pt.biomass + regrowRate * dt);
        }

        var waterScale = WATER_SHRINK_MIN + (1 - WATER_SHRINK_MIN) * wetness;
        water.scale.set(waterScale, 1, waterScale);
        muddyRim.scale.set(waterScale, 1, waterScale);
        water.material.color.copy(WATER_DRY).lerp(WATER_WET, wetness);
        muddyRim.material.color.copy(WATER_EDGE_DRY).lerp(WATER_EDGE_WET, wetness);

        worldOut.wetness = wetness;
        worldOut.calvingBoost = wetness > 0.75;

        // ============================================================
        // TRANSIENT WEATHER — advance the event timer, animate the particle
        // pools, then MODULATE the already-blended day/night scene (fog / sky
        // uniforms / sun) toward the storm look by weatherIntensity. At
        // intensity 0 every modulation line below is a no-op (Color.lerp with
        // alpha 0 is identity; fog.near/far are re-seeded from the true base
        // each frame), so a clear sky renders EXACTLY the day/night result.
        // ============================================================
        if (weatherState === 'clear') {
          wxGap -= dt;
          if (wxGap <= 0) {
            if (wetness > RAIN_WET_MIN) wxStart('rain');
            else if (wetness < DUST_WET_MAX) wxStart('dust');
            else wxGap = WX_RETRY;      // outside both season windows — wait, then re-roll
          }
          weatherIntensity = 0;
        } else {
          wxElapsed += dt;
          if (wxElapsed >= wxDuration) {                            // event over → clear + roll next gap
            weatherState = 'clear';
            weatherIntensity = 0;
            wxGap = WX_GAP_MIN + Math.random() * (WX_GAP_MAX - WX_GAP_MIN);
          } else {
            var upR = Math.min(1, wxElapsed / WX_RAMP);
            var dnR = Math.min(1, (wxDuration - wxElapsed) / WX_RAMP);
            weatherIntensity = Math.max(0, Math.min(upR, dnR));     // ramp up, hold, ramp down
          }
        }

        // -- RAIN pool: follow the camera in XZ, fall straight down, recycle --
        if (weatherState === 'rain' && weatherIntensity > 0) {
          if (cam) rain.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z));
          rain.visible = true;
          rainMat.opacity = 0.6 * weatherIntensity;
          var rpa = rainGeo.attributes.position.array;
          for (var rk = 0; rk < RAIN_COUNT; rk++) {
            rpa[rk * 3 + 1] -= dt * RAIN_SPEED;
            rpa[rk * 3]     += dt * RAIN_WIND;
            if (rpa[rk * 3 + 1] < RAIN_BOT) {           // fell past the ground → back to the top
              rpa[rk * 3 + 1] = RAIN_TOP;
              rpa[rk * 3]     = (Math.random() * 2 - 1) * RAIN_AREA;
              rpa[rk * 3 + 2] = (Math.random() * 2 - 1) * RAIN_AREA;
            } else if (rpa[rk * 3] > RAIN_AREA) {       // slanted out one side → wrap around
              rpa[rk * 3] -= RAIN_AREA * 2;
            }
          }
          rainGeo.attributes.position.needsUpdate = true;
        } else if (rain.visible) {
          rain.visible = false;
        }

        // -- DUST-STORM pool: follow the camera, blow horizontally, wrap --
        if (weatherState === 'dust' && weatherIntensity > 0) {
          if (cam) dstorm.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z));
          dstorm.visible = true;
          dstormMat.opacity = 0.7 * weatherIntensity;
          var dpa = dstormGeo.attributes.position.array;
          for (var dk = 0; dk < DSTORM_COUNT; dk++) {
            dpa[dk * 3]     += dt * DSTORM_WIND_X;
            dpa[dk * 3 + 2] += dt * DSTORM_WIND_Z;
            dpa[dk * 3 + 1] += dt * Math.sin(t * 1.5 + dk) * 1.5;   // light vertical churn
            if (dpa[dk * 3] > DSTORM_AREA) dpa[dk * 3] -= DSTORM_AREA * 2;
            if (dpa[dk * 3 + 2] > DSTORM_AREA) dpa[dk * 3 + 2] -= DSTORM_AREA * 2;
            if (dpa[dk * 3 + 1] < DSTORM_LOW) dpa[dk * 3 + 1] = DSTORM_LOW;
            else if (dpa[dk * 3 + 1] > DSTORM_HIGH) dpa[dk * 3 + 1] = DSTORM_HIGH;
          }
          dstormGeo.attributes.position.needsUpdate = true;
        } else if (dstorm.visible) {
          dstorm.visible = false;
        }

        // -- scene modulation: re-seed fog distances from the TRUE base each
        //    frame, then lerp the day/night-blended fog / sky / sun toward the
        //    storm look. Runs AFTER the day/night + season blend above. --
        scene.fog.near = BASE_FOG_NEAR;
        scene.fog.far  = BASE_FOG_FAR;
        if (weatherIntensity > 0) {
          var wi = weatherIntensity;
          if (weatherState === 'rain') {
            scene.fog.color.lerp(RAIN_FOG, wi * 0.6);
            scene.background.lerp(RAIN_FOG, wi * 0.5);
            skyMat.uniforms.top.value.lerp(RAIN_SKY, wi * 0.5);
            skyMat.uniforms.mid.value.lerp(RAIN_SKY, wi * 0.5);
            skyMat.uniforms.bot.value.lerp(RAIN_SKY, wi * 0.45);
            sun.intensity *= (1 - 0.5 * wi);                          // overcast dimming
            scene.fog.near = BASE_FOG_NEAR + (70  - BASE_FOG_NEAR) * wi;   // pull fog in a bit
            scene.fog.far  = BASE_FOG_FAR  + (250 - BASE_FOG_FAR)  * wi;
          } else if (weatherState === 'dust') {
            scene.fog.color.lerp(DUST_FOG, wi * 0.78);
            scene.background.lerp(DUST_FOG, wi * 0.72);
            skyMat.uniforms.top.value.lerp(DUST_SKY, wi * 0.62);
            skyMat.uniforms.mid.value.lerp(DUST_SKY, wi * 0.62);
            skyMat.uniforms.bot.value.lerp(DUST_SKY, wi * 0.62);
            sun.color.lerp(DUST_SUN, wi * 0.6);
            sun.intensity *= (1 - 0.55 * wi);                        // warm, dimmed
            scene.fog.near = BASE_FOG_NEAR + (28  - BASE_FOG_NEAR) * wi;   // thick haze — visibility cut
            scene.fog.far  = BASE_FOG_FAR  + (110 - BASE_FOG_FAR)  * wi;
          }
        }

        // -- BUSHFIRE smoke haze: a subtle warm/smoky tint during a big fire, scaled
        //    by fireIntensity AND how many cells are burning. Layered the same
        //    non-cumulative way as the weather block above (every target was re-copied
        //    from the day/night blend this frame), so it's identity when nothing burns. --
        if (fireIntensity > 0) {
          var smokeAmt = fireIntensity * Math.min(1, activeFires.length / FIRE_SMOKE_FULL);
          if (smokeAmt > 0) {
            scene.fog.color.lerp(FIRE_SMOKE, smokeAmt * 0.35);
            scene.background.lerp(FIRE_SMOKE, smokeAmt * 0.28);
            skyMat.uniforms.mid.value.lerp(FIRE_SKY, smokeAmt * 0.25);
            skyMat.uniforms.bot.value.lerp(FIRE_SKY, smokeAmt * 0.30);
            sun.color.lerp(FIRE_SUN, smokeAmt * 0.40);
          }
        }

        worldOut.weather = weatherState;
        worldOut.intensity = weatherIntensity;
        worldOut.fireActive = fireActiveFlag;

        grassRefreshAccum += dt;
        if (grassRefreshAccum >= GRASS_REFRESH_SECS) {
          grassRefreshAccum = 0;
          refreshGrassVisuals(wetness);
        }
      }
    };
    return worldOut;
  }

  window.World = { build: build };
})();
