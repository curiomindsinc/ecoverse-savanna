/* ============================================================
   camera.js — free reef camera.
     Drag   = rotate    Scroll = zoom    WASD = move
     Q / E  = zoom      Click  = inspect (handled via callback)
   Can also follow an organism (species panel / inspect card).
   ============================================================ */
(function () {
  'use strict';

  function CameraRig(camera, domElement) {
    this.camera = camera;
    this.dom = domElement;

    this.target = new THREE.Vector3(0, 4, 0);
    this.yaw = 0.9;
    this.pitch = 0.24;        // radians above horizontal — lower, more horizon
    this.dist = 82;

    this.followed = null;     // Organism or null

    this.keys = {};
    this.onClick = null;      // set by ui.js — receives (clientX, clientY)

    this._bind();
  }

  CameraRig.prototype._bind = function () {
    var self = this;
    var dragging = false, moved = 0, lastX = 0, lastY = 0;

    this.dom.addEventListener('mousedown', function (e) {
      dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      lastX = e.clientX; lastY = e.clientY;
      self.yaw -= dx * 0.005;
      self.pitch = Math.max(0.03, Math.min(1.45, self.pitch + dy * 0.004));
    });
    window.addEventListener('mouseup', function (e) {
      if (dragging && moved < 6 && self.onClick) self.onClick(e.clientX, e.clientY);
      dragging = false;
    });

    this.dom.addEventListener('wheel', function (e) {
      e.preventDefault();
      self.dist = Math.max(10, Math.min(230, self.dist * (1 + e.deltaY * 0.0011)));
    }, { passive: false });

    window.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT') return;
      self.keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener('keyup', function (e) {
      self.keys[e.key.toLowerCase()] = false;
    });

    // touch: one-finger rotate, pinch zoom
    var touchDist = 0;
    this.dom.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) { lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; }
      if (e.touches.length === 2) {
        touchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });
    this.dom.addEventListener('touchmove', function (e) {
      if (e.touches.length === 1) {
        var dx = e.touches[0].clientX - lastX, dy = e.touches[0].clientY - lastY;
        lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
        self.yaw -= dx * 0.006;
        self.pitch = Math.max(0.03, Math.min(1.45, self.pitch + dy * 0.005));
      } else if (e.touches.length === 2) {
        var d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY);
        self.dist = Math.max(10, Math.min(230, self.dist * (touchDist / d)));
        touchDist = d;
      }
    }, { passive: true });
  };

  CameraRig.prototype.follow = function (organism) {
    this.followed = organism;
    if (organism) this.dist = Math.min(this.dist, 40);
  };

  CameraRig.prototype.update = function (dt) {
    var k = this.keys;

    // While the cinematic is running it owns the camera outright: the shot list
    // writes target/yaw/pitch/dist every frame, so a stray WASD press or drag
    // would fight it. Mouse/touch handlers still run (they are bound once at
    // construction) but their writes are overwritten on the next frame anyway;
    // this is what stops the keyboard from dragging the look-at point away.
    if (this.locked) {
      var lcp = Math.cos(this.pitch), lsp = Math.sin(this.pitch);
      this.camera.position.set(
        this.target.x + this.dist * lcp * Math.sin(this.yaw),
        this.target.y + this.dist * lsp,
        this.target.z + this.dist * lcp * Math.cos(this.yaw)
      );
      if (this.camera.position.y < 1.5) this.camera.position.y = 1.5;
      this.camera.lookAt(this.target);
      return;
    }

    // WASD moves the look-at point on the sea floor plane
    var move = 42 * dt * (this.dist / 85 + 0.4);
    var fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);   // camera forward on XZ
    if (k['w']) { this.target.x -= fx * move; this.target.z -= fz * move; this.followed = null; }
    if (k['s']) { this.target.x += fx * move; this.target.z += fz * move; this.followed = null; }
    if (k['a']) { this.target.x -= fz * move; this.target.z += fx * move; this.followed = null; }
    if (k['d']) { this.target.x += fz * move; this.target.z -= fx * move; this.followed = null; }
    if (k['q']) this.dist = Math.max(10, this.dist - 55 * dt);
    if (k['e']) this.dist = Math.min(230, this.dist + 55 * dt);

    // follow mode: glide the look-at point onto the organism
    if (this.followed) {
      this.target.lerp(this.followed.group.position, Math.min(1, 3.5 * dt));
    } else {
      // keep the view inside the plain
      var r = Math.sqrt(this.target.x * this.target.x + this.target.z * this.target.z);
      if (r > 260) { this.target.x *= 260 / r; this.target.z *= 260 / r; }
      this.target.y = Math.max(2, Math.min(60, this.target.y));
    }

    var cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.camera.position.set(
      this.target.x + this.dist * cp * Math.sin(this.yaw),
      this.target.y + this.dist * sp,
      this.target.z + this.dist * cp * Math.cos(this.yaw)
    );
    if (this.camera.position.y < 1.5) this.camera.position.y = 1.5;
    this.camera.lookAt(this.target);
  };

  window.CameraRig = CameraRig;
})();
