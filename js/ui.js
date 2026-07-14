/* ============================================================
   ui.js — everything HTML: species panel, follow bar,
   inspect / fact cards, click-to-inspect raycasting, toasts.

   Generalised from the reef version: the species panel is built
   by scanning SPECIES + FLORA and grouping entries by their
   `group` field, so adding a new group needs no UI code changes.
   ============================================================ */
(function () {
  'use strict';

  var rig, organisms, camera, scene, world;
  var raycaster = new THREE.Raycaster();
  var followed = null;
  var CATALOG = {};   // key -> spec, merged animals + flora

  // hover-glow: bounded target list (organisms + clickable flora), NOT the
  // full scene — the full scene walk (used by click, which is infrequent) has
  // ~2000+ static tree/bush boxes plus rocks/ground/sky/dust that are never
  // clickable, so hovering every frame against a shorter, relevant-only list
  // keeps the per-frame raycast cheap.
  var hoverTargets = [];
  var hoveredRoot = null;
  var mouseX = -9999, mouseY = -9999;
  var GLOW_COLOR = 0xfff2b0;

  function $(id) { return document.getElementById(id); }

  /* ------------------------ species panel ------------------------ */

  function buildCatalog() {
    Object.keys(SPECIES).forEach(function (k) { CATALOG[k] = SPECIES[k]; });
    if (window.FLORA) Object.keys(FLORA).forEach(function (k) { CATALOG[k] = FLORA[k]; });
  }

  function buildSpeciesPanel() {
    // collect group order as groups first appear
    var order = [];
    Object.keys(CATALOG).forEach(function (key) {
      var g = CATALOG[key].group || 'SPECIES';
      if (order.indexOf(g) === -1) order.push(g);
    });

    var html = '';
    order.forEach(function (groupName) {
      html += '<div class="species-group">' + groupName + '</div>';
      Object.keys(CATALOG).forEach(function (key) {
        var s = CATALOG[key];
        if ((s.group || 'SPECIES') !== groupName) return;
        var followable = s.kind === 'animal';
        html += '' +
          '<div class="species-row' + (followable ? '' : ' flora-row') + '" data-key="' + key + '">' +
          '  <span class="species-emoji">' + s.emoji + '</span>' +
          '  <span class="species-name">' + s.name + '</span>' +
          '  <button class="info-btn" data-info="' + key + '" title="Facts">i</button>' +
          '</div>';
      });
    });

    var list = $('species-list');
    list.innerHTML = html;

    list.addEventListener('click', function (e) {
      var infoBtn = e.target.closest('.info-btn');
      if (infoBtn) { showFacts(CATALOG[infoBtn.dataset.info], null); e.stopPropagation(); return; }
      var row = e.target.closest('.species-row');
      if (!row) return;
      var spec = CATALOG[row.dataset.key];
      if (spec.kind === 'animal') followSpecies(row.dataset.key);
      else showFacts(spec, null);
    });
  }

  /* -------------------------- follow mode -------------------------- */

  function followSpecies(key) {
    var members = organisms.filter(function (o) {
      return o.speciesKey === key && o.state !== 'dormant' && o.state !== 'dying';   // only living, visible ones
    });
    if (!members.length) return;
    var next = 0;
    if (followed && followed.speciesKey === key) {
      next = (members.indexOf(followed) + 1) % members.length;
    }
    setFollow(members[next]);
  }

  function nextIndividual() { if (followed) followSpecies(followed.speciesKey); }

  function setFollow(organism) {
    followed = organism;
    rig.follow(organism);
    document.querySelectorAll('.species-row').forEach(function (r) {
      r.classList.toggle('active', !!organism && r.dataset.key === organism.speciesKey);
    });
    var bar = $('follow-bar');
    if (organism) {
      bar.classList.remove('hidden');
      $('follow-label').textContent = organism.label;
      openPanel(true);
    } else {
      bar.classList.add('hidden');
    }
  }

  function stopFollow() { setFollow(null); }

  /* ------------------------- inspect / facts ------------------------- */

  var curPage = 1;

  function renderAdapt(list) {
    return (list || []).map(function (a) {
      return '<div class="adapt-item">' +
        '<div class="adapt-title">' + a.title + '</div>' +
        '<div class="adapt-text">' + a.text + '</div>' +
        '</div>';
    }).join('');
  }

  function setPage(p) {
    curPage = p;
    $('card-page-1').classList.toggle('hidden', p !== 1);
    $('card-page-2').classList.toggle('hidden', p !== 2);
    $('card-page-ind').textContent = p + ' / 2';
    // back is disabled on page 1; next becomes "Done" on the last page
    $('card-back').classList.toggle('nav-disabled', p === 1);
    $('card-next').textContent = p === 1 ? 'Next ›' : 'Done';
    document.querySelectorAll('.card-dots span').forEach(function (d) {
      d.classList.toggle('on', +d.dataset.d === p);
    });
    $('card-body-scroll') && ($('card-body-scroll').scrollTop = 0);
  }

  function showFacts(spec, organism) {
    $('card-emoji').textContent = spec.emoji;
    $('card-name').textContent = organism ? organism.label : spec.name;
    $('card-badge').textContent = spec.category || spec.group || '';
    $('card-role').textContent = spec.role || '';
    $('card-about').textContent = spec.about || spec.fact || '';
    $('card-why').textContent = spec.why || '';
    $('card-funfact').textContent = spec.funFact || '';
    $('card-structural').innerHTML = renderAdapt(spec.structural);
    $('card-behavioural').innerHTML = renderAdapt(spec.behavioural);

    var btn = $('card-follow');
    if (organism) {
      btn.classList.remove('hidden');
      btn.onclick = function () { setFollow(organism); hideCard(); };
    } else {
      btn.classList.add('hidden');
    }

    setPage(1);
    $('inspect-card').classList.remove('hidden');
  }

  function hideCard() { $('inspect-card').classList.add('hidden'); }

  /* -------------------------- click raycast -------------------------- */

  function handleClick(cx, cy) {
    if (cy > window.innerHeight - 90 || cy < 70) return;
    var ndc = new THREE.Vector2(
      (cx / window.innerWidth) * 2 - 1,
      -(cy / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(scene.children, true);
    for (var i = 0; i < hits.length; i++) {
      var obj = hits[i].object;
      while (obj) {
        if (obj.userData) {
          if (obj.userData.organism) { if (window.SFX) SFX.click(); showFacts(obj.userData.organism.spec, obj.userData.organism); return; }
          if (obj.userData.floraSpec) { if (window.SFX) SFX.click(); showFacts(obj.userData.floraSpec, null); return; }
        }
        obj = obj.parent;
      }
    }
    hideCard();
  }

  /* -------------------------- hover glow -------------------------- */

  // Finds the tagged root (organism.group, or a flora group/mesh) under the
  // ray, same walk-up-parent-chain pattern as handleClick.
  function pickHoverRoot(hits) {
    for (var i = 0; i < hits.length; i++) {
      var obj = hits[i].object;
      while (obj) {
        if (obj.userData && (obj.userData.organism || obj.userData.floraSpec)) return obj;
        obj = obj.parent;
      }
    }
    return null;
  }

  // Glows a root by swapping each descendant mesh's material reference to a
  // cloned+emissive copy — never mutates the shared per-color material cache
  // in voxel.js, which every same-colored box across the whole scene shares.
  // Grass opts out of this (see world.js's userData.setHover) because it's a
  // single InstancedMesh for 4200 blades sharing one material with a live
  // wind-sway shader; swapping it would freeze the wind while hovered.
  function setMeshGlow(root, on) {
    root.traverse(function (child) {
      if (!child.isMesh) return;
      if (!child.userData.origMat) child.userData.origMat = child.material;
      if (on) {
        if (!child.userData.hoverMat) {
          var hm = child.userData.origMat.clone();
          hm.emissive = new THREE.Color(GLOW_COLOR);
          hm.emissiveIntensity = 0.55;
          child.userData.hoverMat = hm;
        }
        child.material = child.userData.hoverMat;
      } else {
        child.material = child.userData.origMat;
      }
    });
  }

  function setHoverGlow(root, on) {
    if (root.userData.setHover) root.userData.setHover(on);   // grass hook
    else setMeshGlow(root, on);
  }

  function setHover(root) {
    if (root === hoveredRoot) return;
    if (hoveredRoot) setHoverGlow(hoveredRoot, false);
    hoveredRoot = root;
    if (hoveredRoot) setHoverGlow(hoveredRoot, true);
    document.body.style.cursor = hoveredRoot ? 'pointer' : '';
  }

  // Called once per frame from main.js's loop (mirrors rig.update(dt)) so the
  // raycast frequency is bounded to the render rate, not the mouse's polling
  // rate. Reuses the same top/bottom chrome exclusion band as handleClick.
  function updateHover() {
    if (mouseY > window.innerHeight - 90 || mouseY < 70) { setHover(null); return; }
    var ndc = new THREE.Vector2(
      (mouseX / window.innerWidth) * 2 - 1,
      -(mouseY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    setHover(pickHoverRoot(raycaster.intersectObjects(hoverTargets, true)));
  }

  /* ----------------------------- panel ----------------------------- */

  var LIST_ICON = null;
  function openPanel(open) {
    $('species-panel').classList.toggle('hidden', !open);
    var btn = $('btn-species');
    if (LIST_ICON === null) LIST_ICON = btn.innerHTML;
    btn.innerHTML = open ? '✕' : LIST_ICON;
  }
  function togglePanel() { openPanel($('species-panel').classList.contains('hidden')); }

  /* ------------------------ weather trigger ------------------------ */

  function openWeather(open) {
    var p = $('weather-panel');
    var show = (open === undefined) ? p.classList.contains('hidden') : open;
    p.classList.toggle('hidden', !show);
  }
  function triggerWeather(kind) {
    if (world && world.trigger) world.trigger(kind);   // 'rain' | 'dust' | 'fire' — bypasses the season gate
    openWeather(false);                                 // close after firing an event
  }

  /* ----------------------------- toast ----------------------------- */

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2600);
  }

  /* ------------------------------ init ------------------------------ */

  function init(opts) {
    rig = opts.rig; organisms = opts.organisms; camera = opts.camera; scene = opts.scene; world = opts.world;

    buildCatalog();
    buildSpeciesPanel();
    $('species-count').textContent = Object.keys(CATALOG).length + ' Species';

    hoverTargets = organisms.map(function (o) { return o.group; })
      .concat((opts.world && opts.world.floraMeshes) || []);
    window.addEventListener('mousemove', function (e) { mouseX = e.clientX; mouseY = e.clientY; });

    rig.onClick = handleClick;
    $('btn-species').addEventListener('click', togglePanel);
    $('btn-foodweb').addEventListener('click', function () {
      if (window.FoodWeb) FoodWeb.open();
      else toast('🕸 Food web view unavailable');
    });
    $('btn-huntdemo').addEventListener('click', function () {
      if (window.HuntDemo) HuntDemo.open();
      else toast('🎯 Hunt demo unavailable');
    });
    $('btn-population').addEventListener('click', function () {
      if (window.Population) Population.open();
      else toast('📊 Population tracker unavailable');
    });
    $('btn-weather').addEventListener('click', function (e) { e.stopPropagation(); openWeather(); });
    $('wx-rain').addEventListener('click', function (e) { e.stopPropagation(); triggerWeather('rain'); });
    $('wx-dust').addEventListener('click', function (e) { e.stopPropagation(); triggerWeather('dust'); });
    $('wx-fire').addEventListener('click', function (e) { e.stopPropagation(); triggerWeather('fire'); });
    // close the weather popup on any click outside it (canvas, other buttons, etc.)
    window.addEventListener('click', function (e) {
      if ($('weather-panel').classList.contains('hidden')) return;
      if (e.target.closest('#weather-panel') || e.target.closest('#btn-weather')) return;
      openWeather(false);
    });
    $('follow-stop').addEventListener('click', stopFollow);
    $('card-close').addEventListener('click', hideCard);
    $('card-back').addEventListener('click', function () { if (curPage === 2) setPage(1); });
    $('card-next').addEventListener('click', function () { if (curPage === 1) setPage(2); else hideCard(); });

    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if (k === 'u') nextIndividual();
      if (k === 'escape') { hideCard(); stopFollow(); openWeather(false); }
    });

    setInterval(function () {
      if (followed && !rig.followed) setFollow(null);
      if (followed && (followed.state === 'dormant' || followed.state === 'dying')) setFollow(null);  // it died — release
    }, 300);
  }

  window.UI = { init: init, showFacts: showFacts, updateHover: updateHover };
})();
