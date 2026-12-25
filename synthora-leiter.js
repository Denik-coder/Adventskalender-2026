/* =====================================================================
   Synthora – leuchtende Leiterbahnen oben links (wie LED-Streifen)
   ---------------------------------------------------------------------
   Glasröhren mit leuchtendem Kern, gläserne Endkappen und feine,
   eingeätzte Leiterbahnen (nach den Vorlagen). Das Licht wandert durch
   die Röhren: Lauflicht, Farbwelle, Atmen oder ruhig leuchtend.
   Statische Teile werden einmal gemalt, pro Bild nur das Licht.
   Einstellbar: window.SynthoraLeiter.setze({ an, effekt, tempo, helligkeit, farben })
   ===================================================================== */
(function () {
  'use strict';
  if (window.SynthoraLeiter) return;
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var FARBEN = {
    synthora: ['#5ee7f2', '#6aa8ff', '#b98bff', '#6aa8ff'],
    regenbogen: ['#ff5a8a', '#ffb13b', '#ffe14d', '#3dff7a', '#2ee6ff', '#a98bff'],
    polar: ['#e6fbff', '#8fe9ff', '#4fb8ff', '#8fe9ff'],
    glut: ['#ffb13b', '#ff6a3d', '#ff3b8d', '#ff6a3d'],
    neon: ['#3dff7a', '#00ffc3', '#2ee6ff', '#00ffc3']
  };
  var STD = { an: true, effekt: 'lauflicht', tempo: 1, helligkeit: 1, farben: 'synthora' };
  var EFFEKTE = ['lauflicht', 'welle', 'atmen', 'ruhig'];
  function istFarbe(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
  function zahl(v, a, b, s) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : s; }
  function pruef(o) {
    o = Object.assign({}, STD, o || {});
    var f = o.farben;
    if (Array.isArray(f)) { f = f.filter(istFarbe).slice(0, 4).map(function (x) { return x.toLowerCase(); }); if (!f.length) f = 'synthora'; }
    else if (!FARBEN.hasOwnProperty(f)) f = 'synthora';
    return { an: o.an !== false, effekt: EFFEKTE.indexOf(o.effekt) >= 0 ? o.effekt : 'lauflicht', tempo: zahl(o.tempo, 0.2, 3, 1), helligkeit: zahl(o.helligkeit, 0.3, 1.6, 1), farben: f };
  }
  var E = pruef(STD);

  /* ---------- Geometrie (1000 × 1000, aus den Vorlagen übernommen) ---------- */
  var ROEHREN = [
    { p: [[78, 0], [78, 49], [155, 127]] },
    { p: [[0, 127], [228, 127], [318, 207], [510, 207]], kappe: true },
    { p: [[236, 0], [236, 16], [292, 72], [450, 72]], kappe: true },
    { p: [[352, 0], [352, 88], [435, 171], [642, 171], [707, 226]], kappe: true },
    { p: [[510, 0], [510, 34], [588, 111], [823, 111]], kappe: true },
    { p: [[0, 225], [176, 225], [254, 303], [254, 458], [334, 538], [450, 538]], kappe: true },
    { p: [[0, 282], [137, 282], [217, 362], [217, 575], [298, 655], [510, 655], [587, 730]], kappe: true },
    { p: [[0, 362], [116, 362], [194, 440], [194, 668], [277, 751], [393, 751]], kappe: true },
    { p: [[0, 556], [78, 556], [140, 618], [140, 880]], kappe: true },
    { p: [[0, 787], [62, 787]], kappe: true }
  ];
  var KNOTEN = [[155, 127]];             // Abzweig (Kreuzung) mit Kappe
  var BAHNEN = [                          // feine, eingeätzte Leiterbahnen mit Ringen
    { p: [[179, 0], [179, 49], [339, 171]], ring: true },
    { p: [[207, 0], [207, 40], [225, 92]], ring: true },
    { p: [[0, 176], [212, 176], [298, 261], [367, 261]], ring: true },
    { p: [[0, 190], [205, 190], [300, 285], [390, 285], [447, 317]], ring: true },
    { p: [[287, 300], [287, 424], [336, 474], [396, 474]], ring: true },
    { p: [[0, 440], [47, 440], [78, 409]], ring: true },
    { p: [[0, 461], [135, 461], [160, 484]], ring: true },
    { p: [[0, 492], [116, 492], [160, 518]], ring: true },
    { p: [[0, 600], [34, 600], [104, 670], [104, 833], [60, 880], [60, 1000]] },
    { p: [[160, 725], [212, 774], [212, 860]], ring: true },
    { p: [[176, 717], [267, 805]], ring: true }
  ];
  // Röhren in gleich lange Stücke zerlegen (für das wandernde Licht)
  ROEHREN.forEach(function (r) {
    var pts = r.p, s = 0, st = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 11));
      for (var k = 0; k < n; k++) st.push({ x0: a[0] + (b[0] - a[0]) * k / n, y0: a[1] + (b[1] - a[1]) * k / n, x1: a[0] + (b[0] - a[0]) * (k + 1) / n, y1: a[1] + (b[1] - a[1]) * (k + 1) / n, s: s + l * (k + 0.5) / n });
      s += l;
    }
    r.stuecke = st; r.laenge = s;
  });

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function liste() { return (Array.isArray(E.farben) ? E.farben : FARBEN[E.farben]).map(hexRgb); }
  function probe(P, x) {                                   // weich durch die Farbliste laufen (zyklisch)
    x = ((x % 1) + 1) % 1 * P.length;
    var i = Math.floor(x), f = x - i, a = P[i], b = P[(i + 1) % P.length];
    f = f * f * (3 - 2 * f);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  /* Farbe und Helligkeit an Stelle s einer Röhre zur Zeit t */
  function licht(P, i, r, s, t, effekt, tempo) {
    var c, h;
    if (effekt === 'welle') { c = probe(P, s / 700 - t * 0.22 * tempo + i * 0.11); h = 0.95; }
    else if (effekt === 'atmen') { c = probe(P, i * 0.27 + t * 0.02 * tempo); h = 0.55 + 0.45 * Math.sin(t * 1.3 * tempo + i * 0.9); }
    else if (effekt === 'ruhig') { c = probe(P, s / 1400 + i * 0.09); h = 0.85; }
    else {                                                  // Lauflicht: Lichtpakete wandern zur Kappe, Grundfarbe gleitet langsam
      c = probe(P, i * 0.23 + s / 1600 + t * 0.015 * tempo); h = 0.42;
      var periode = 520, pos = (t * 210 * tempo + i * 173) % periode, d = ((s - pos) % periode + periode) % periode;
      d = Math.min(d, periode - d);
      var puls = Math.exp(-(d * d) / (2 * 42 * 42));
      if (puls > 0.01) { var c2 = probe(P, i * 0.23 + 0.5 + t * 0.015 * tempo); c = [c[0] + (c2[0] - c[0]) * puls * 0.6, c[1] + (c2[1] - c[1]) * puls * 0.6, c[2] + (c2[2] - c[2]) * puls * 0.6]; }
      h += puls * 0.75;
    }
    return { c: c, h: h };
  }
  function farbe(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a.toFixed(3) + ')'; }
  function heller(c, f) { return [c[0] + (255 - c[0]) * f, c[1] + (255 - c[1]) * f, c[2] + (255 - c[2]) * f]; }

  /* ---------- Malen ---------- */
  function linie(c, p) { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); }
  function ende(r) { return r.p[r.p.length - 1]; }
  function maleUnten(k, px) {                // Platine, eingeätzte Bahnen, Röhrenkörper (einmalig)
    var cv = document.createElement('canvas'); cv.width = cv.height = px; var c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round';
    BAHNEN.forEach(function (b) {
      c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 3.2; linie(c, b.p); c.stroke();
      c.strokeStyle = 'rgba(150,170,200,0.10)'; c.lineWidth = 1.2; linie(c, b.p.map(function (q) { return [q[0] + 0.8, q[1] + 0.8]; })); c.stroke();
      if (b.ring) { var e = b.p[b.p.length - 1]; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 2.6; c.beginPath(); c.arc(e[0], e[1], 7, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(150,170,200,0.12)'; c.lineWidth = 1; c.beginPath(); c.arc(e[0] + 0.6, e[1] + 0.6, 7, 0, Math.PI * 2); c.stroke(); }
    });
    // Schatten der Röhren (Licht von oben links)
    c.save(); c.filter = 'blur(6px)'; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 16;
    ROEHREN.forEach(function (r) { linie(c, r.p.map(function (q) { return [q[0] + 5, q[1] + 8]; })); c.stroke(); });
    c.fillStyle = 'rgba(0,0,0,0.5)';
    ROEHREN.forEach(function (r) { if (r.kappe) { var e = ende(r); c.beginPath(); c.arc(e[0] + 5, e[1] + 8, 18, 0, Math.PI * 2); c.fill(); } });
    c.restore();
    // Glaskörper
    ROEHREN.forEach(function (r) {
      c.strokeStyle = 'rgba(120,170,230,0.22)'; c.lineWidth = 15; linie(c, r.p); c.stroke();
      c.strokeStyle = 'rgba(12,18,30,0.92)'; c.lineWidth = 12; linie(c, r.p); c.stroke();
    });
    ROEHREN.forEach(function (r) { if (r.kappe) kappeKoerper(c, ende(r)); });
    KNOTEN.forEach(function (q) { kappeKoerper(c, q); });
    return cv;
  }
  function kappeKoerper(c, e) {
    var g = c.createRadialGradient(e[0] - 5, e[1] - 6, 2, e[0], e[1], 18);
    g.addColorStop(0, 'rgba(150,190,240,0.35)'); g.addColorStop(0.7, 'rgba(30,44,66,0.9)'); g.addColorStop(1, 'rgba(120,170,230,0.35)');
    c.fillStyle = g; c.beginPath(); c.arc(e[0], e[1], 17, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(10,15,26,0.95)'; c.beginPath(); c.arc(e[0], e[1], 10, 0, Math.PI * 2); c.fill();
  }
  function maleOben(k, px) {                 // Glanzlichter auf Glas (einmalig, kommt über das Licht)
    var cv = document.createElement('canvas'); cv.width = cv.height = px; var c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = 'round'; c.lineJoin = 'round';
    ROEHREN.forEach(function (r) {
      c.strokeStyle = 'rgba(255,255,255,0.32)'; c.lineWidth = 1.6; linie(c, r.p.map(function (q) { return [q[0] - 3.2, q[1] - 3.2]; })); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1; linie(c, r.p.map(function (q) { return [q[0] + 4.2, q[1] + 4.2]; })); c.stroke();
    });
    ROEHREN.concat(KNOTEN.map(function (q) { return { p: [q], kappe: true }; })).forEach(function (r) {
      if (!r.kappe) return; var e = ende(r);
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.8; c.beginPath(); c.arc(e[0], e[1], 14.5, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(e[0] - 3, e[1] - 3.5, 2.2, 0, Math.PI * 2); c.fill();
    });
    return cv;
  }

  /* Zeichnet ein Bild auf ziel (Leinwand + Kontext), zur Zeit t, mit Einstellungen e */
  function bild(z, t, e) {
    var c = z.cx, k = z.k, P = liste(), tempo = ruhig ? 0 : e.tempo, hell = e.helligkeit;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, z.px, z.px);
    c.drawImage(z.unten, 0, 0);
    // weicher Schein: in einer viertel so großen Leinwand malen und vergrößert dazumischen
    var g = z.schein, gc = z.scheinCx, gk = g.width / 1000;
    gc.setTransform(1, 0, 0, 1, 0, 0); gc.clearRect(0, 0, g.width, g.height);
    gc.setTransform(gk, 0, 0, gk, 0, 0); gc.lineCap = 'butt';
    c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = 'butt';           // Stücke stoßen nahtlos aneinander (keine Perlen)
    ROEHREN.forEach(function (r, i) {
      var st = r.stuecke;
      for (var j = 0; j < st.length; j++) {
        var q = st[j], L = licht(P, i, r, q.s, t, e.effekt, tempo);
        var a = Math.min(1, L.h) * hell;
        if (j % 5 === 0) {           // Schein in zusammenhängenden Abschnitten (keine Nähte)
          var e5 = Math.min(st.length - 1, j + 5);
          gc.strokeStyle = farbe(L.c, 0.55 * a); gc.lineWidth = 30; gc.lineJoin = 'round';
          gc.beginPath(); gc.moveTo(q.x0, q.y0); for (var m = j; m <= e5; m++) gc.lineTo(st[m].x1, st[m].y1); gc.stroke();
        }
        c.strokeStyle = farbe(L.c, Math.min(1, 0.55 + 0.45 * a)); c.lineWidth = 6.5; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke();
        c.strokeStyle = farbe(heller(L.c, 0.55), Math.min(1, 0.35 + 0.6 * a)); c.lineWidth = 2.2; c.stroke();
      }
      if (r.kappe) {
        var e2 = ende(r), Le = licht(P, i, r, r.laenge, t, e.effekt, tempo), ae = Math.min(1.2, Le.h) * hell;
        gc.fillStyle = farbe(Le.c, 0.7 * Math.min(1, ae)); gc.beginPath(); gc.arc(e2[0], e2[1], 34, 0, Math.PI * 2); gc.fill();
        var rg = c.createRadialGradient(e2[0], e2[1], 0, e2[0], e2[1], 9);
        rg.addColorStop(0, farbe(heller(Le.c, 0.8), Math.min(1, 0.6 + 0.4 * ae))); rg.addColorStop(0.6, farbe(Le.c, Math.min(1, 0.5 + 0.5 * ae))); rg.addColorStop(1, farbe(Le.c, 0));
        c.fillStyle = rg; c.beginPath(); c.arc(e2[0], e2[1], 9, 0, Math.PI * 2); c.fill();
      }
    });
    KNOTEN.forEach(function (q) {
      var L = licht(P, 0, ROEHREN[0], ROEHREN[0].laenge, t, e.effekt, tempo);
      gc.fillStyle = farbe(L.c, 0.6 * hell); gc.beginPath(); gc.arc(q[0], q[1], 30, 0, Math.PI * 2); gc.fill();
      c.fillStyle = farbe(heller(L.c, 0.5), 0.9); c.beginPath(); c.arc(q[0], q[1], 7.5, 0, Math.PI * 2); c.fill();
    });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingQuality = 'high';
    c.globalAlpha = 0.7; c.drawImage(g, 0, 0, z.px, z.px);
    c.globalAlpha = 0.35; c.drawImage(g, -z.px * 0.01, -z.px * 0.01, z.px * 1.02, z.px * 1.02);
    c.restore();
    c.drawImage(z.oben, 0, 0);
  }
  function zielFuer(canvas, css) {
    var d = Math.min(2, window.devicePixelRatio || 1), px = Math.max(10, Math.round(css * d));
    canvas.width = canvas.height = px;
    var k = px / 1000, s = document.createElement('canvas'); s.width = s.height = Math.max(4, Math.round(px / 3));
    return { cv: canvas, cx: canvas.getContext('2d'), px: px, k: k, unten: maleUnten(k, px), oben: maleOben(k, px), schein: s, scheinCx: s.getContext('2d') };
  }

  /* ---------- Startseite ---------- */
  var z = null, el = null, laeuft = false, raf = 0, t0 = 0, letzt = 0;
  function groesse() {
    if (!el) return;
    var css = el.clientWidth || 600;
    if (!z || Math.abs(z.px - css * Math.min(2, window.devicePixelRatio || 1)) > 4) z = zielFuer(el, css);
  }
  function schleife(ms) {
    raf = requestAnimationFrame(schleife);
    if (ms - letzt < 30) return;                       // ~33 Bilder pro Sekunde reichen für LED-Licht
    letzt = ms;
    bild(z, (ms - t0) / 1000, E);
  }
  function anwenden() {
    if (!el) return;
    el.hidden = !E.an;
    cancelAnimationFrame(raf); laeuft = false;
    if (!E.an || document.hidden) return;
    groesse();
    if (ruhig || E.effekt === 'ruhig') { bild(z, 1.7, E); return; }      // ruhiges Leuchten: ein Bild genügt
    laeuft = true; raf = requestAnimationFrame(schleife);
  }
  function init() {
    el = document.getElementById('leiterbahnen');
    if (!el) return;
    t0 = performance.now() - Math.random() * 20000;
    anwenden();
    el.classList.add('bereit');
    window.addEventListener('resize', function () { clearTimeout(init.t); init.t = setTimeout(function () { z = null; anwenden(); }, 200); });
    document.addEventListener('visibilitychange', anwenden);
  }

  window.SynthoraLeiter = {
    setze: function (o) { E = pruef(o); anwenden(); return JSON.parse(JSON.stringify(E)); },
    werte: function () { return JSON.parse(JSON.stringify(E)); },
    standard: function () { return JSON.parse(JSON.stringify(STD)); },
    FARBEN: FARBEN, EFFEKTE: EFFEKTE,
    /* Standbild für Vorschauen (Settings) */
    statisch: function (canvas, o, css) { var zz = zielFuer(canvas, css || canvas.clientWidth || 200); bild(zz, 2.3, pruef(o)); },
    zustand: function () { return { an: E.an, laeuft: laeuft, effekt: E.effekt }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
