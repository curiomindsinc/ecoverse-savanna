/* ============================================================
   population.js — the "Population Tracker" panel (📊 button).

   A time graph of two totals:
     • CARNIVORES — every predator species (lion/cheetah/leopard/croc)
     • PREY       — every huntable grazer (zebra/gazelle/wildebeest)

   The recorder samples the live counts every 30s and runs the WHOLE
   time the page is open — NOT only while the menu is up — so the
   history keeps building in the background and opening/closing the
   menu never resets it. It keeps the last 10 minutes; the graph
   scrolls horizontally so you can pan back to 10 min ago.

   Which species land in each group is derived from the SPECIES
   flags: `predator` → carnivore, `huntable` → prey. Reads live
   counts from Organisms.getCounts() — display + recording only.
   ============================================================ */
(function () {
  'use strict';

  var SAMPLE_MS   = 30000;          // record a data point every 30 seconds
  var WINDOW_MS   = 10 * 60 * 1000; // keep (and let you scroll back) 10 minutes
  var MAX_SAMPLES = Math.round(WINDOW_MS / SAMPLE_MS) + 1;   // = 21
  var PX          = 64;             // horizontal pixels between samples (drives scroll width)
  var HUNT_FLOOR  = 3;              // mirror organisms.js — mark a prey species "recovering" at/below this

  var CARN = [], PREY = [];         // species keys in each group (derived once)
  var samples = [];                 // [{ t (sec since first sample), carn, prey }]
  var t0 = null;                    // wall-clock of the first real sample
  var overlay = null;

  function $(id) { return document.getElementById(id); }
  function isOpen() { return overlay && !overlay.classList.contains('hidden'); }

  function deriveGroups() {
    CARN = []; PREY = [];
    Object.keys(SPECIES).forEach(function (k) {
      if (SPECIES[k].predator) CARN.push(k);
      else if (SPECIES[k].huntable) PREY.push(k);
    });
  }
  function sum(counts, keys) {
    var n = 0;
    for (var i = 0; i < keys.length; i++) n += counts[keys[i]] || 0;
    return n;
  }

  /* ---- background recorder: runs from page load, independent of the menu ---- */
  function record() {
    if (!window.Organisms || !Organisms.getCounts) return;
    var counts = Organisms.getCounts();
    var carn = sum(counts, CARN), prey = sum(counts, PREY);
    if (carn + prey === 0) return;                 // sim not booted yet — don't seed a bogus 0
    var now = Date.now();
    if (t0 === null) t0 = now;
    samples.push({ t: (now - t0) / 1000, carn: carn, prey: prey });
    while (samples.length > MAX_SAMPLES) samples.shift();
    if (isOpen()) render(false);                   // live-update the open menu on each new point
  }

  function startRecording() {
    deriveGroups();
    setTimeout(record, 1500);                       // seed once the sim has spawned
    setInterval(record, SAMPLE_MS);
  }

  /* ---------------------------- menu ---------------------------- */
  function build() {
    overlay = document.createElement('div');
    overlay.id = 'pop-overlay';
    overlay.innerHTML =
      '<div id="pop-modal" class="glass">' +
      '  <div class="pop-head">' +
      '    <div>' +
      '      <div class="pop-title">📊 Population Tracker</div>' +
      '      <div class="pop-sub">Recorded every 30s. Scroll the graph to look back up to 10 minutes.</div>' +
      '    </div>' +
      '    <button class="pop-close" id="pop-close">✕</button>' +
      '  </div>' +
      '  <div class="pop-legend">' +
      '    <span><i class="dot carn"></i> Carnivores <b id="pop-carn-now">0</b></span>' +
      '    <span><i class="dot prey"></i> Prey <b id="pop-prey-now">0</b></span>' +
      '    <span class="pop-scale" id="pop-scale"></span>' +
      '  </div>' +
      '  <div class="pop-graph" id="pop-graph">' +
      '    <div class="pop-plot" id="pop-plot">' +
      '      <svg id="pop-svg" preserveAspectRatio="none">' +
      '        <polyline id="pop-line-prey" class="pop-line prey" points=""/>' +
      '        <polyline id="pop-line-carn" class="pop-line carn" points=""/>' +
      '      </svg>' +
      '      <div class="pop-xaxis" id="pop-xaxis"></div>' +
      '    </div>' +
      '    <div class="pop-empty" id="pop-empty">Collecting data… first points appear within a minute.</div>' +
      '  </div>' +
      '  <div class="pop-breakdown" id="pop-breakdown"></div>' +
      '</div>';
    document.body.appendChild(overlay);
    $('pop-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
  }

  function fmtAge(sec) {                              // seconds-ago → "m:ss"
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  // scrollToEnd: true only when the menu is (re)opened, so a live update never
  // yanks the view away from a user who has scrolled back into the history.
  function render(scrollToEnd) {
    if (!overlay) return;
    var n = samples.length;
    var empty = $('pop-empty'), plot = $('pop-plot');
    if (n < 2) { empty.style.display = 'block'; plot.style.display = 'none'; return; }
    empty.style.display = 'none'; plot.style.display = 'block';

    var yMax = 8;
    for (var i = 0; i < n; i++) yMax = Math.max(yMax, samples[i].carn, samples[i].prey);
    yMax = Math.ceil(yMax * 1.15);

    var plotW = 20 + (n - 1) * PX + 20;
    var svg = $('pop-svg');
    svg.setAttribute('viewBox', '0 0 ' + plotW + ' 100');
    svg.style.width = plotW + 'px';
    $('pop-plot').style.width = plotW + 'px';

    function pts(key) {
      var s = '';
      for (var i = 0; i < n; i++) {
        var x = 20 + i * PX;
        var y = 96 - (samples[i][key] / yMax) * 92;
        s += x + ',' + y.toFixed(1) + ' ';
      }
      return s.trim();
    }
    $('pop-line-carn').setAttribute('points', pts('carn'));
    $('pop-line-prey').setAttribute('points', pts('prey'));

    var latest = samples[n - 1];
    var ax = '';
    for (var i = 0; i < n; i++) {
      var age = latest.t - samples[i].t;
      var label = age < 1 ? 'now' : '-' + fmtAge(age);
      ax += '<span style="left:' + (20 + i * PX) + 'px">' + label + '</span>';
    }
    $('pop-xaxis').innerHTML = ax;

    $('pop-carn-now').textContent = latest.carn;
    $('pop-prey-now').textContent = latest.prey;
    $('pop-scale').textContent = 'scale 0–' + yMax;

    // per-species breakdown (live snapshot)
    var counts = Organisms.getCounts();
    var html = '<div class="pop-col"><div class="pop-col-head carn">CARNIVORES</div>';
    CARN.forEach(function (k) { html += speciesRow(k, counts[k] || 0, false); });
    html += '</div><div class="pop-col"><div class="pop-col-head prey">PREY</div>';
    PREY.forEach(function (k) {
      var c = counts[k] || 0;
      html += speciesRow(k, c, c <= HUNT_FLOOR);
    });
    html += '</div>';
    $('pop-breakdown').innerHTML = html;

    if (scrollToEnd) { var g = $('pop-graph'); g.scrollLeft = g.scrollWidth; }
  }

  function speciesRow(k, count, recovering) {
    var s = SPECIES[k];
    return '<div class="pop-row">' +
      '<span class="pop-emoji">' + s.emoji + '</span>' +
      '<span class="pop-name">' + s.name + '</span>' +
      (recovering ? '<span class="pop-tag">🛡 recovering</span>' : '') +
      '<span class="pop-num">' + count + '</span>' +
      '</div>';
  }

  function open() {
    if (!overlay) build();
    overlay.classList.remove('hidden');
    render(true);                                   // draw the accumulated history, scrolled to "now"
  }
  function close() { if (overlay) overlay.classList.add('hidden'); }

  startRecording();
  window.Population = { open: open, close: close };
})();
