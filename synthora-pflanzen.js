/* =====================================================================
   Synthora – dunkle, exotische Pflanzen am Seitenrand
   ---------------------------------------------------------------------
   Die Pflanzen werden als SVG erzeugt. Dadurch kennt der Code die exakte
   Form jedes Blattes, jeder Blüte und jedes Stängels und kann daraus
   "Wasserwege" ableiten, an denen die Tropfen (synthora-tropfen.js)
   entlanggleiten.

   Ergebnis: window.SynthoraPflanzen = { gruppen: [ { svg, wege: [...] } ] }
   Ein Weg = { pts: [[x,y], ...] in SVG-Koordinaten, tint, spitze, breite }
   ===================================================================== */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var idZaehler = 0;

  /* ---------- kleine Helfer ---------- */
  function rng(seed) {                       // deterministischer Zufall
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function bez(p0, p1, p2, p3, t) {          // Punkt auf kubischer Bezierkurve
    var u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    ];
  }
  function quad(p0, p1, p2, t) {
    var u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
            u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  }
  /* Ranke aus mehreren kubischen Segmenten: [[p0,p1,p2,p3], ...] */
  function rankenPunkt(segs, t) {
    var n = segs.length, x = Math.min(t * n, n - 1e-6), i = Math.floor(x);
    var s = segs[i];
    return bez(s[0], s[1], s[2], s[3], x - i);
  }
  function rankenWinkel(segs, t) {
    var a = rankenPunkt(segs, Math.max(0, t - 0.004)), b = rankenPunkt(segs, Math.min(1, t + 0.004));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /* ---------- gemeinsame Verlaeufe / Filter ---------- */
  function defs(svg) {
    var d = el('defs', {}, svg);
    var id = 'sp' + (idZaehler++);

    var blatt = el('linearGradient', { id: id + 'blatt', x1: '0', y1: '0', x2: '1', y2: '1' }, d);
    el('stop', { offset: '0', 'stop-color': '#17383a' }, blatt);
    el('stop', { offset: '0.45', 'stop-color': '#0d2426' }, blatt);
    el('stop', { offset: '1', 'stop-color': '#061214' }, blatt);

    var blatt2 = el('linearGradient', { id: id + 'blatt2', x1: '0', y1: '0', x2: '1', y2: '0' }, d);
    el('stop', { offset: '0', 'stop-color': '#1d1630' }, blatt2);
    el('stop', { offset: '0.55', 'stop-color': '#121a2a' }, blatt2);
    el('stop', { offset: '1', 'stop-color': '#08101a' }, blatt2);

    var stiel = el('linearGradient', { id: id + 'stiel', x1: '0', y1: '0', x2: '1', y2: '0' }, d);
    el('stop', { offset: '0', 'stop-color': '#0b1d1f' }, stiel);
    el('stop', { offset: '0.5', 'stop-color': '#1f4446' }, stiel);
    el('stop', { offset: '1', 'stop-color': '#0b1d1f' }, stiel);

    // Bluetenblatt: innen Magenta, dann Violett, aussen Tuerkis
    var bl = el('radialGradient', { id: id + 'bluete', cx: '0.5', cy: '1', r: '1.05', fx: '0.5', fy: '1' }, d);
    el('stop', { offset: '0', 'stop-color': '#e05ad0' }, bl);
    el('stop', { offset: '0.28', 'stop-color': '#9b46c4' }, bl);
    el('stop', { offset: '0.62', 'stop-color': '#3f7fb8' }, bl);
    el('stop', { offset: '0.9', 'stop-color': '#3cc3cf' }, bl);
    el('stop', { offset: '1', 'stop-color': '#9ff2ff' }, bl);

    var bl2 = el('radialGradient', { id: id + 'bluete2', cx: '0.5', cy: '1', r: '1.05', fx: '0.5', fy: '1' }, d);
    el('stop', { offset: '0', 'stop-color': '#ff7fd6' }, bl2);
    el('stop', { offset: '0.35', 'stop-color': '#a43fb6' }, bl2);
    el('stop', { offset: '0.75', 'stop-color': '#5a2d8c' }, bl2);
    el('stop', { offset: '1', 'stop-color': '#c08cff' }, bl2);

    var lippe = el('radialGradient', { id: id + 'lippe', cx: '0.5', cy: '0.15', r: '0.9' }, d);
    el('stop', { offset: '0', 'stop-color': '#ffd0f0' }, lippe);
    el('stop', { offset: '0.25', 'stop-color': '#e2479f' }, lippe);
    el('stop', { offset: '0.7', 'stop-color': '#7b1f78' }, lippe);
    el('stop', { offset: '1', 'stop-color': '#3a0f46' }, lippe);

    var knospe = el('radialGradient', { id: id + 'knospe', cx: '0.35', cy: '0.3', r: '0.8' }, d);
    el('stop', { offset: '0', 'stop-color': '#a9f3ff' }, knospe);
    el('stop', { offset: '0.4', 'stop-color': '#4a8fc0' }, knospe);
    el('stop', { offset: '1', 'stop-color': '#3a1d5a' }, knospe);

    var glow = el('filter', { id: id + 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, d);
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '7', result: 'b' }, glow);
    var m = el('feMerge', {}, glow);
    el('feMergeNode', { in: 'b' }, m);
    el('feMergeNode', { in: 'SourceGraphic' }, m);

    return {
      blatt: 'url(#' + id + 'blatt)', blatt2: 'url(#' + id + 'blatt2)', stiel: 'url(#' + id + 'stiel)',
      bluete: 'url(#' + id + 'bluete)', bluete2: 'url(#' + id + 'bluete2)', lippe: 'url(#' + id + 'lippe)',
      knospe: 'url(#' + id + 'knospe)', glow: 'url(#' + id + 'glow)'
    };
  }

  /* ---------- Bauteile ---------- */

  function ranke(g, segs, breite, D, wege) {
    var d = 'M' + f(segs[0][0][0]) + ',' + f(segs[0][0][1]);
    segs.forEach(function (s) {
      d += ' C' + f(s[1][0]) + ',' + f(s[1][1]) + ' ' + f(s[2][0]) + ',' + f(s[2][1]) + ' ' + f(s[3][0]) + ',' + f(s[3][1]);
    });
    el('path', { d: d, fill: 'none', stroke: '#040b0c', 'stroke-width': breite + 2.5, 'stroke-linecap': 'round', opacity: '0.7' }, g);
    el('path', { d: d, fill: 'none', stroke: D.stiel, 'stroke-width': breite, 'stroke-linecap': 'round' }, g);
    el('path', { d: d, fill: 'none', stroke: 'rgba(140,230,225,0.22)', 'stroke-width': Math.max(0.6, breite * 0.18),
      'stroke-linecap': 'round', transform: 'translate(-' + f(breite * 0.22) + ',-' + f(breite * 0.15) + ')' }, g);

    // Wasserwege entlang abwaerts fuehrender Abschnitte der Ranke
    var abschnitt = [];
    for (var i = 0; i <= 80; i++) {
      var p = rankenPunkt(segs, i / 80);
      var prev = abschnitt.length ? abschnitt[abschnitt.length - 1] : null;
      if (!prev || p[1] >= prev[1] - 0.2) abschnitt.push(p);
      else { if (abschnitt.length > 12) wege.push({ pts: abschnitt, tint: 'blatt', spitze: false, breite: 1 }); abschnitt = [p]; }
    }
    if (abschnitt.length > 12) wege.push({ pts: abschnitt, tint: 'blatt', spitze: true, breite: 1 });
  }

  /* Blatt: Ansatz b, Richtung w (Rad), Laenge L, Breite B, Kruemmung k */
  function blatt(g, b, w, L, B, k, D, wege, art) {
    var dx = Math.cos(w), dy = Math.sin(w), nx = -dy, ny = dx;
    var tip = [b[0] + dx * L, b[1] + dy * L];
    var mid = [b[0] + dx * L * 0.5 + nx * k * L, b[1] + dy * L * 0.5 + ny * k * L];  // Mittelrippe (quadratisch)

    function seite(sign) {
      var a1 = quad(b, mid, tip, 0.28), a2 = quad(b, mid, tip, 0.7);
      return [
        [a1[0] + nx * B * 1.05 * sign, a1[1] + ny * B * 1.05 * sign],
        [a2[0] + nx * B * 0.8 * sign, a2[1] + ny * B * 0.8 * sign]
      ];
    }
    var r = seite(1), l = seite(-1);
    var d = 'M' + f(b[0]) + ',' + f(b[1]) +
      ' C' + f(r[0][0]) + ',' + f(r[0][1]) + ' ' + f(r[1][0]) + ',' + f(r[1][1]) + ' ' + f(tip[0]) + ',' + f(tip[1]) +
      ' C' + f(l[1][0]) + ',' + f(l[1][1]) + ' ' + f(l[0][0]) + ',' + f(l[0][1]) + ' ' + f(b[0]) + ',' + f(b[1]) + 'Z';
    var halbe = 'M' + f(b[0]) + ',' + f(b[1]) +
      ' C' + f(r[0][0]) + ',' + f(r[0][1]) + ' ' + f(r[1][0]) + ',' + f(r[1][1]) + ' ' + f(tip[0]) + ',' + f(tip[1]) +
      ' Q' + f(mid[0]) + ',' + f(mid[1]) + ' ' + f(b[0]) + ',' + f(b[1]) + 'Z';

    var gg = el('g', {}, g);
    el('path', { d: d, fill: art === 2 ? D.blatt2 : D.blatt, stroke: 'rgba(120,225,225,0.20)', 'stroke-width': '0.9' }, gg);
    el('path', { d: halbe, fill: 'rgba(150,240,235,0.07)' }, gg);             // Lichtseite
    el('path', { d: 'M' + f(b[0]) + ',' + f(b[1]) + ' Q' + f(mid[0]) + ',' + f(mid[1]) + ' ' + f(tip[0]) + ',' + f(tip[1]),
      fill: 'none', stroke: 'rgba(150,235,230,0.28)', 'stroke-width': '0.9' }, gg);
    // Seitenadern
    for (var i = 1; i <= 5; i++) {
      var t = i / 6.4, p = quad(b, mid, tip, t), s = (B * 0.75) * (1 - t * 0.6);
      var q = quad(b, mid, tip, Math.min(1, t + 0.09));
      [1, -1].forEach(function (sg) {
        el('path', { d: 'M' + f(p[0]) + ',' + f(p[1]) + ' Q' + f(p[0] + nx * s * 0.5 * sg) + ',' + f(p[1] + ny * s * 0.5 * sg) +
          ' ' + f(q[0] + nx * s * sg) + ',' + f(q[1] + ny * s * sg),
          fill: 'none', stroke: 'rgba(140,230,225,0.10)', 'stroke-width': '0.6' }, gg);
      });
    }

    // Wasserweg: nahe der Mittelrippe, leicht seitlich versetzt; immer abwaerts
    var off = (Math.random() < 0.5 ? 1 : -1) * B * 0.28, pts = [];
    for (var j = 0; j <= 30; j++) {
      var tt = 0.12 + 0.88 * j / 30, pp = quad(b, mid, tip, tt), wb = Math.sin(Math.PI * tt) * off;
      pts.push([pp[0] + nx * wb, pp[1] + ny * wb]);
    }
    var abwaerts = tip[1] > b[1];
    if (!abwaerts) pts.reverse();
    if (Math.abs(tip[1] - b[1]) > L * 0.12) {
      wege.push({ pts: pts, tint: art === 2 ? 'violett' : 'blatt', spitze: abwaerts, breite: Math.min(1.25, B / 22 + 0.55) });
    }
  }

  function bluetenblatt(g, c, w, L, B, fill, D) {
    // zeigt in Richtung w (Rad); Form ueber Breitenprofil
    var dx = Math.cos(w), dy = Math.sin(w), nx = -dy, ny = dx;
    function P(a, s) { return [c[0] + dx * a + nx * s, c[1] + dy * a + ny * s]; }
    var t = P(L, 0), a1 = P(L * 0.22, B * 0.95), a2 = P(L * 0.8, B * 1.05), b1 = P(L * 0.8, -B * 1.05), b2 = P(L * 0.22, -B * 0.95);
    var d = 'M' + f(c[0]) + ',' + f(c[1]) + ' C' + f(a1[0]) + ',' + f(a1[1]) + ' ' + f(a2[0]) + ',' + f(a2[1]) + ' ' + f(t[0]) + ',' + f(t[1]) +
      ' C' + f(b1[0]) + ',' + f(b1[1]) + ' ' + f(b2[0]) + ',' + f(b2[1]) + ' ' + f(c[0]) + ',' + f(c[1]) + 'Z';
    var ang = (w * 180 / Math.PI) + 90;
    var p = el('path', { d: d, fill: fill, stroke: 'rgba(190,245,255,0.45)', 'stroke-width': '0.8' }, g);
    // Gradient soll vom Zentrum zur Spitze laufen -> objectBoundingBox reicht nur bei senkrechten Blaettern,
    // daher zeichnen wir das Blatt senkrecht und drehen es.
    p.setAttribute('d', (function () {
      var c0 = [0, 0];
      function Q(a, s) { return [s, -a]; }
      var tt = Q(L, 0), x1 = Q(L * 0.22, B * 0.95), x2 = Q(L * 0.8, B * 1.05), y1 = Q(L * 0.8, -B * 1.05), y2 = Q(L * 0.22, -B * 0.95);
      return 'M0,0 C' + f(x1[0]) + ',' + f(x1[1]) + ' ' + f(x2[0]) + ',' + f(x2[1]) + ' ' + f(tt[0]) + ',' + f(tt[1]) +
        ' C' + f(y1[0]) + ',' + f(y1[1]) + ' ' + f(y2[0]) + ',' + f(y2[1]) + ' ' + c0[0] + ',' + c0[1] + 'Z';
    })());
    p.setAttribute('transform', 'translate(' + f(c[0]) + ',' + f(c[1]) + ') rotate(' + f(ang) + ')');
    // feine Adern
    for (var i = -1; i <= 1; i++) {
      el('path', { d: 'M0,-' + f(L * 0.08) + ' Q' + f(i * B * 0.5) + ',-' + f(L * 0.5) + ' ' + f(i * B * 0.25) + ',-' + f(L * 0.92),
        fill: 'none', stroke: 'rgba(255,190,245,0.22)', 'stroke-width': '0.6',
        transform: 'translate(' + f(c[0]) + ',' + f(c[1]) + ') rotate(' + f(ang) + ')' }, g);
    }
    return { spitze: t, dx: dx, dy: dy };
  }

  /* Orchidee: Zentrum c, Groesse s, Drehung r (Grad) */
  function orchidee(g, c, s, r, D, wege, variante) {
    var gg = el('g', { filter: D.glow }, g);
    var rot = r * Math.PI / 180, fill = variante === 2 ? D.bluete2 : D.bluete;
    var up = -Math.PI / 2 + rot;
    var blaetter = [
      [up, s * 1.0, s * 0.30],                               // oberes Kelchblatt
      [up + 2.25, s * 0.98, s * 0.27],                       // seitliche Kelchblaetter (haengen)
      [up - 2.25, s * 0.98, s * 0.27],
      [up + 1.32, s * 0.88, s * 0.50],                       // breite Kronblaetter
      [up - 1.32, s * 0.88, s * 0.50]
    ];
    blaetter.forEach(function (b) {
      var info = bluetenblatt(gg, c, b[0], b[1], b[2], fill, D);
      if (info.dy > 0.25) {                                  // Tropfen auf abwaerts zeigenden Blaettern
        var pts = [];
        for (var i = 0; i <= 20; i++) {
          var t = 0.25 + 0.75 * i / 20, side = Math.sin(t * Math.PI) * b[2] * 0.25;
          pts.push([c[0] + info.dx * b[1] * t - info.dy * side, c[1] + info.dy * b[1] * t + info.dx * side]);
        }
        wege.push({ pts: pts, tint: 'violett', spitze: true, breite: 0.95 });
      }
    });
    // Lippe
    var down = Math.PI / 2 + rot, ang = down * 180 / Math.PI - 90;
    var L = s * 0.52, B = s * 0.26;
    el('path', { d: 'M0,0 C' + f(B * 1.3) + ',' + f(L * 0.15) + ' ' + f(B * 1.25) + ',' + f(L * 0.95) + ' 0,' + f(L) +
      ' C' + f(-B * 1.25) + ',' + f(L * 0.95) + ' ' + f(-B * 1.3) + ',' + f(L * 0.15) + ' 0,0Z',
      fill: D.lippe, stroke: 'rgba(255,200,240,0.4)', 'stroke-width': '0.8',
      transform: 'translate(' + f(c[0]) + ',' + f(c[1]) + ') rotate(' + f(ang) + ')' }, gg);
    el('path', { d: 'M0,' + f(L * 0.2) + ' L0,' + f(L * 0.8), stroke: 'rgba(255,230,120,0.55)', 'stroke-width': '1.2',
      transform: 'translate(' + f(c[0]) + ',' + f(c[1]) + ') rotate(' + f(ang) + ')' }, gg);
    // Saeule (Zentrum)
    el('ellipse', { cx: f(c[0]), cy: f(c[1] - s * 0.06), rx: f(s * 0.09), ry: f(s * 0.13), fill: '#f6e9ff',
      transform: 'rotate(' + f(r) + ' ' + f(c[0]) + ' ' + f(c[1]) + ')' }, gg);
    el('circle', { cx: f(c[0]), cy: f(c[1] - s * 0.12), r: f(s * 0.04), fill: '#ffd36b' }, gg);
  }

  function knospe(g, c, s, w, D) {
    el('ellipse', { cx: f(c[0]), cy: f(c[1]), rx: f(s * 0.45), ry: f(s * 0.7), fill: D.knospe,
      stroke: 'rgba(180,240,255,0.35)', 'stroke-width': '0.7',
      transform: 'rotate(' + f(w) + ' ' + f(c[0]) + ' ' + f(c[1]) + ')', filter: D.glow }, g);
  }

  /* ---------- Pflanzengruppe aus Beschreibung bauen ---------- */
  function baue(cfg) {
    var R = rng(cfg.seed);
    var svg = el('svg', { viewBox: '0 0 ' + cfg.w + ' ' + cfg.h, class: 'pflanze ' + cfg.klasse, 'aria-hidden': 'true',
      preserveAspectRatio: cfg.par || 'xMaxYMin meet' });
    var D = defs(svg);
    var gHinten = el('g', { opacity: '0.55' }, svg), gVorne = el('g', {}, svg);
    var wege = [];

    cfg.ranken.forEach(function (rk) {
      var g = rk.hinten ? gHinten : gVorne;
      ranke(g, rk.segs, rk.breite || 4, D, rk.hinten ? [] : wege);
      (rk.blaetter || []).forEach(function (b) {
        var p = rankenPunkt(rk.segs, b.t), w = rankenWinkel(rk.segs, b.t);
        var seite = b.seite || (R() < 0.5 ? 1 : -1);
        var winkel = w + seite * (b.ab || 0.9) + (b.dreh || 0);
        // Schwerkraft: Blaetter haengen leicht nach unten
        winkel = Math.atan2(Math.sin(winkel) + (b.haengen === undefined ? 0.45 : b.haengen), Math.cos(winkel));
        blatt(g, p, winkel, b.L, b.B, (b.k === undefined ? 0.12 : b.k) * seite, D, rk.hinten ? [] : wege, b.art);
      });
      (rk.knospen || []).forEach(function (k) {
        var p = rankenPunkt(rk.segs, k.t);
        knospe(g, [p[0] + (k.dx || 0), p[1] + (k.dy || 0)], k.s, k.w || 0, D);
      });
    });
    (cfg.blaetter || []).forEach(function (b) {
      blatt(b.hinten ? gHinten : gVorne, b.p, b.w * Math.PI / 180, b.L, b.B, b.k || 0.1, D, b.hinten ? [] : wege, b.art);
    });
    (cfg.blueten || []).forEach(function (o) {
      orchidee(o.hinten ? gHinten : gVorne, o.c, o.s, o.r || 0, D, o.hinten ? [] : wege, o.v);
    });
    return { svg: svg, wege: wege };
  }

  /* ---------- Die drei Pflanzengruppen ---------- */
  var GRUPPEN = [
    { // oben rechts: haengende Ranke mit Orchideen
      klasse: 'pflanze--or', seed: 11, w: 420, h: 640, par: 'xMaxYMin meet',
      ranken: [
        { breite: 3, hinten: true,
          segs: [[[430, -10], [330, 60], [380, 200], [300, 300]], [[300, 300], [240, 380], [330, 470], [290, 600]]],
          blaetter: [{ t: 0.15, L: 70, B: 20 }, { t: 0.35, L: 60, B: 18 }, { t: 0.55, L: 75, B: 22 }, { t: 0.75, L: 55, B: 16 }] },
        { breite: 4.5,
          segs: [[[440, 20], [340, 40], [250, 110], [280, 220]], [[280, 220], [305, 310], [210, 360], [235, 470]], [[235, 470], [250, 540], [320, 560], [330, 630]]],
          blaetter: [
            { t: 0.06, L: 85, B: 24, seite: 1 }, { t: 0.14, L: 95, B: 27, seite: -1, art: 2 },
            { t: 0.27, L: 90, B: 25, seite: 1 }, { t: 0.39, L: 100, B: 28, seite: -1 },
            { t: 0.52, L: 80, B: 22, seite: 1, art: 2 }, { t: 0.63, L: 92, B: 26, seite: -1 },
            { t: 0.76, L: 70, B: 20, seite: 1 }, { t: 0.88, L: 66, B: 18, seite: -1, art: 2 }
          ],
          knospen: [{ t: 0.47, s: 14, dx: -18, dy: 6, w: -20 }, { t: 0.96, s: 11, dx: 10, w: 15 }] }
      ],
      blueten: [
        { c: [330, 150], s: 58, r: -12 }, { c: [250, 300], s: 46, r: 14, v: 2 }, { c: [300, 420], s: 40, r: -8 },
        { c: [385, 285], s: 34, r: 20, hinten: true, v: 2 }
      ]
    },
    { // unten rechts: aufrechte Blaetter (Tropfen laufen zur Basis), Orchideen
      klasse: 'pflanze--ur', seed: 23, w: 400, h: 460, par: 'xMaxYMax meet',
      ranken: [
        { breite: 4, segs: [[[360, 470], [350, 380], [280, 330], [250, 230]], [[250, 230], [235, 175], [255, 120], [230, 70]]],
          blaetter: [{ t: 0.3, L: 60, B: 18, seite: -1, haengen: 0.2 }, { t: 0.55, L: 55, B: 16, seite: 1, haengen: 0.25, art: 2 }],
          knospen: [{ t: 0.99, s: 13, dy: -8, w: -10 }] },
        { breite: 3, hinten: true, segs: [[[300, 470], [290, 400], [200, 380], [170, 300]]],
          blaetter: [{ t: 0.5, L: 50, B: 14 }] }
      ],
      blaetter: [
        { p: [400, 470], w: -128, L: 190, B: 36, k: 0.12 }, { p: [395, 470], w: -150, L: 210, B: 34, k: 0.1, art: 2 },
        { p: [380, 470], w: -105, L: 160, B: 30, k: -0.1 }, { p: [330, 470], w: -160, L: 150, B: 30, k: 0.14 },
        { p: [300, 470], w: -80, L: 120, B: 24, k: -0.16, hinten: true },
        { p: [270, 470], w: -140, L: 130, B: 26, k: 0.12, art: 2 },
        // haengende Blaetter am Stiel
        { p: [255, 238], w: 150, L: 80, B: 20, k: 0.12 }, { p: [262, 260], w: 40, L: 72, B: 19, k: -0.12, art: 2 }
      ],
      blueten: [{ c: [250, 215], s: 50, r: -10 }, { c: [300, 300], s: 38, r: 18, v: 2 }, { c: [195, 300], s: 30, r: -18, hinten: true }]
    },
    { // unten links: Lilie/Orchideen-Stiel und breite Blaetter
      klasse: 'pflanze--ul', seed: 37, w: 380, h: 560, par: 'xMinYMax meet',
      ranken: [
        { breite: 4, segs: [[[30, 570], [60, 470], [140, 420], [130, 320]], [[130, 320], [125, 250], [60, 220], [80, 140]]],
          blaetter: [{ t: 0.22, L: 70, B: 20, seite: 1, art: 2 }, { t: 0.45, L: 78, B: 22, seite: -1 }, { t: 0.7, L: 60, B: 17, seite: 1 }],
          knospen: [{ t: 0.99, s: 14, dy: -10, w: 10 }, { t: 0.86, s: 10, dx: 14, w: 30 }] },
        { breite: 3, hinten: true, segs: [[[120, 570], [140, 480], [220, 450], [230, 360]]],
          blaetter: [{ t: 0.4, L: 55, B: 16 }, { t: 0.8, L: 50, B: 14 }] }
      ],
      blaetter: [
        { p: [-10, 565], w: -40, L: 220, B: 40, k: -0.14 }, { p: [0, 565], w: -62, L: 180, B: 34, k: -0.1, art: 2 },
        { p: [20, 565], w: -20, L: 170, B: 30, k: -0.18 }, { p: [60, 565], w: -75, L: 130, B: 26, k: 0.12, hinten: true },
        { p: [90, 565], w: -32, L: 120, B: 24, k: -0.12, art: 2 },
        { p: [132, 330], w: 30, L: 78, B: 21, k: -0.1 }, { p: [128, 345], w: 140, L: 70, B: 19, k: 0.12, art: 2 }
      ],
      blueten: [{ c: [130, 300], s: 52, r: 10, v: 2 }, { c: [90, 180], s: 40, r: -12 }, { c: [225, 350], s: 32, r: 14, hinten: true }]
    }
  ];

  function start() {
    var ebene = document.getElementById('pflanzen');
    if (!ebene) return;
    var gruppen = GRUPPEN.map(function (cfg) {
      var gr = baue(cfg);
      ebene.appendChild(gr.svg);
      return gr;
    });
    window.SynthoraPflanzen = { gruppen: gruppen };
    document.dispatchEvent(new CustomEvent('synthora:pflanzen'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
