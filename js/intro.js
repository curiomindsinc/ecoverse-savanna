/* ============================================================
   intro.js — the 6-page welcome / onboarding overlay shown when
   the savanna simulator starts. Self-contained: builds its own
   DOM, styled by theme.css (.intro-*). No dependencies — it just
   points at existing UI (the top-right list icon #btn-species).

   Edit STEPS below to change the wording / order of the pages.
   ============================================================ */
(function () {
  'use strict';

  var STEPS = [
    {
      icon: '🦁',
      title: 'Welcome to EcoVerse: Savanna',
      body: 'Explore a living savanna full of animals and plants — from lions and elephants to acacia trees. Follow the steps to get started.'
    },
    {
      icon: '🐾',
      title: 'Navigate the Savanna',
      body: 'Drag to orbit. WASD moves the camera (front / back / left / right), Q / E to zoom.',
      chips: [
        { k: '🖱', t: 'Drag to orbit' },
        { k: '🔍', t: 'Scroll / Q·E zoom' },
        { k: '⌨', t: 'WASD Move camera' }
      ]
    },
    {
      icon: '🦓',
      title: 'Click Any Organism',
      body: 'Click directly on any animal, tree, or grass to open its fact card.',
      pill: '✨ Click organism → Fact card opens'
    },
    {
      icon: '📋',
      title: 'Species List Menu',
      body: 'Tap the list icon in the top-right corner to open the full species list.',
      pill: '☰ Top-right corner',
      ring: true
    },
    {
      icon: '🎯',
      title: 'Track & Follow Animals',
      body: 'Click a species name to lock the camera onto it. Press U to jump to the next individual of the same species.',
      rows: [
        { e: '🦁', n: 'Lion' },
        { e: '🦓', n: 'Zebra' }
      ],
      rowHint: 'Camera follows — press U to find a visible one',
      ring: true
    },
    {
      icon: 'ℹ️',
      title: 'Read Fact Cards',
      body: 'In the species list, tap the i icon next to any name to open its detailed fact card with fun facts, ecological role and adaptations.',
      pill: 'ⓘ i button → Fact card',
      ring: true,
      last: true
    }
  ];

  var step = 0;
  var overlay, card, ring;

  function build() {
    overlay = document.createElement('div');
    overlay.id = 'intro-overlay';
    overlay.innerHTML =
      '<div id="intro-card" class="glass">' +
      '  <div class="intro-dots"></div>' +
      '  <div class="intro-icon"></div>' +
      '  <h2 class="intro-title"></h2>' +
      '  <p class="intro-body"></p>' +
      '  <div class="intro-extra"></div>' +
      '  <div class="intro-nav">' +
      '    <button class="intro-back">Back</button>' +
      '    <button class="intro-next"></button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(overlay);

    ring = document.createElement('div');
    ring.id = 'intro-ring';
    ring.className = 'hidden';
    ring.innerHTML = '<span class="intro-ring-label">↑ here</span>';
    document.body.appendChild(ring);

    card = overlay.querySelector('#intro-card');
    overlay.querySelector('.intro-back').addEventListener('click', prev);
    overlay.querySelector('.intro-next').addEventListener('click', next);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', placeRing);
  }

  function render() {
    var s = STEPS[step];

    // dots
    var dots = '';
    for (var i = 0; i < STEPS.length; i++) {
      dots += '<span class="' + (i === step ? 'on' : '') + '"></span>';
    }
    card.querySelector('.intro-dots').innerHTML = dots;

    card.querySelector('.intro-icon').textContent = s.icon;
    card.querySelector('.intro-title').textContent = s.title;
    card.querySelector('.intro-body').textContent = s.body;

    // extra block: chips / pill / rows
    var extra = '';
    if (s.chips) {
      extra = '<div class="intro-chips">' + s.chips.map(function (c) {
        return '<span class="intro-chip"><b>' + c.k + '</b> ' + c.t + '</span>';
      }).join('') + '</div>';
    } else if (s.rows) {
      extra = '<div class="intro-rows">' + s.rows.map(function (r) {
        return '<div class="intro-row"><span>' + r.e + ' ' + r.n + '</span><span class="intro-row-cta">↻ U next</span></div>';
      }).join('') +
        '<div class="intro-row-hint">' + (s.rowHint || '') + '</div></div>';
    } else if (s.pill) {
      extra = '<div class="intro-pill">' + s.pill + '</div>';
    }
    card.querySelector('.intro-extra').innerHTML = extra;

    // nav
    var back = card.querySelector('.intro-back');
    var nxt = card.querySelector('.intro-next');
    back.classList.toggle('hidden', step === 0);
    nxt.textContent = s.last ? 'Explore  🦁' : 'Next  →';
    nxt.classList.toggle('full', step === 0);

    // ring highlight over the list icon
    if (s.ring) { ring.classList.remove('hidden'); placeRing(); }
    else ring.classList.add('hidden');
  }

  function placeRing() {
    if (ring.classList.contains('hidden')) return;
    var btn = document.getElementById('btn-species');
    if (!btn) return;
    var r = btn.getBoundingClientRect();
    var pad = 8;
    ring.style.left = (r.left - pad) + 'px';
    ring.style.top = (r.top - pad) + 'px';
    ring.style.width = (r.width + pad * 2) + 'px';
    ring.style.height = (r.height + pad * 2) + 'px';
  }

  function next() { if (step < STEPS.length - 1) { step++; render(); } else finish(); }
  function prev() { if (step > 0) { step--; render(); } }

  function onKey(e) {
    if (!overlay || overlay.classList.contains('hidden')) return;
    var k = e.key;
    if (k === 'Escape') finish();
    else if (k === 'ArrowRight' || k === 'Enter') next();
    else if (k === 'ArrowLeft') prev();
  }

  function finish() {
    overlay.classList.add('hidden');
    ring.classList.add('hidden');
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', placeRing);
  }

  function start() { build(); render(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
