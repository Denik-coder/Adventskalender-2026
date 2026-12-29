/* =====================================================================
   Synthora – leuchtende Leiterbahnen oben links (wie LED-Streifen)
   ---------------------------------------------------------------------
   Nach dem Originalbild: flache Glasröhren mit Tiefe und breitem Lichtband,
   zweistufige Glasknöpfe am Ende, unbeleuchtete Abschnitte (Milchglas) und
   feine, eingeprägte Leiterbahnen auf einer matten Platine.
   Das Licht wandert durch die Röhren: Lauflicht, Farbwelle, Atmen, ruhig.
   Gerechnet wird pro Bildpunkt auf der Grafikkarte (WebGL2):
     1. einmalig je Größe: Abstand, Stelle und Richtung zur nächsten Röhre
     2. pro Bild: Licht der LEDs -> weicher Schein in zwei Weiten
     3. pro Bild: Glas (Rand, Brechung, Glanzlichter), Schatten, Platine
   Ohne WebGL2 zeichnet die einfachere 2D-Fassung (bild()).
   Einstellbar: window.SynthoraLeiter.setze({ an, stil, effekt, tempo, helligkeit, farben })
   ===================================================================== */
(function () {
  'use strict';
  if (window.SynthoraLeiter) return;
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var FARBEN = {
    synthora: ['#4df2e4', '#58d6ff', '#5a9cf8', '#a87cff', '#cc7cff', '#6a82f5'],
    regenbogen: ['#ff5a8a', '#ffb13b', '#ffe14d', '#3dff7a', '#2ee6ff', '#a98bff'],
    polar: ['#e6fbff', '#8fe9ff', '#4fb8ff', '#8fe9ff'],
    glut: ['#ffb13b', '#ff6a3d', '#ff3b8d', '#ff6a3d'],
    neon: ['#3dff7a', '#00ffc3', '#2ee6ff', '#00ffc3']
  };
  var STD = { an: true, stil: 'original', effekt: 'lauflicht', tempo: 1, helligkeit: 1, farben: 'synthora' };
  var EFFEKTE = ['lauflicht', 'welle', 'atmen', 'ruhig'];
  function istFarbe(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
  function zahl(v, a, b, s) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : s; }
  function pruef(o) {
    o = Object.assign({}, STD, o || {});
    var f = o.farben;
    if (Array.isArray(f)) { f = f.filter(istFarbe).slice(0, 4).map(function (x) { return x.toLowerCase(); }); if (!f.length) f = 'synthora'; }
    else if (!FARBEN.hasOwnProperty(f)) f = 'synthora';
    return { an: o.an !== false, stil: o.stil === 'cyber' ? 'cyber' : 'original', effekt: EFFEKTE.indexOf(o.effekt) >= 0 ? o.effekt : 'lauflicht', tempo: zahl(o.tempo, 0.2, 3, 1), helligkeit: zahl(o.helligkeit, 0.3, 1.6, 1), farben: f };
  }
  var E = pruef(STD);

  /* ---------- Geometrie (1000 × 1000, aus den Vorlagen übernommen) ---------- */
  /* Zwei Arten von LEDs, umschaltbar in Settings › LEDs:
       original = „Original-Synthora“ (nach dem Originalbild), cyber = „Cyber-Röhren“ (dicke Röhren mit einzelnen LED-Chips, Metallringen
       und dunklen Röhren). Jede hat ihre eigene Zeichnung; Farben, Effekte und Technik teilen sie sich. */
  /* Koordinaten im Originalbild gemessen (dort 2000 × 2000, hier 1000 × 1000).
     an: [von, bis] beleuchteter Abschnitt (0..1 der Länge); fehlt an -> ganz beleuchtet. Der Rest ist mattes, unbeleuchtetes Glas;
     der Glasknopf am Ende leuchtet immer. ton: Startfarbe in der Palette (0..1). */
  var ARTEN = {
   original: {
    synthora: FARBEN.synthora, eckRadius: 13, kraft: 1.9, linie: [2, 1200], ring: [2.6, 1300, 6.4], ringPunkt: 0, knopfImmer: true,
    roehren: [
      { p: [[80, -30], [80, 48], [156, 128]], ton: 0.0 },
      { p: [[-30, 129], [235, 129], [313, 208], [510, 207]], kappe: true, an: [0.09, 1], ton: 0.0 },
      { p: [[238, -30], [238, 11], [299, 71], [451, 70]], kappe: true, an: [0.24, 1], ton: 0.6 },
      { p: [[354, -30], [354, 90], [433, 169], [645, 169], [706, 225]], kappe: true, ton: 0.26 },
      { p: [[510, -30], [510, 37], [588, 111], [823, 110]], kappe: true, ton: 0.24 },
      { p: [[-30, 227], [177, 227], [255, 304], [255, 459], [334, 537], [451, 537]], kappe: true, ton: 0.1 },
      { p: [[-30, 285], [139, 285], [218, 364], [218, 578], [298, 654], [510, 654], [587, 731]], kappe: true, ton: 0.55 },
      { p: [[-30, 362], [117, 362], [194, 440], [194, 674], [274, 750], [392, 750]], kappe: true, an: [0.93, 1], ton: 0.86 },
      { p: [[-30, 557], [80, 557], [138, 616], [138, 887]], kappe: true, ton: 0.0 },
      { p: [[-30, 787], [60, 787]], kappe: true, an: [0.8, 1], ton: 0.0 }
    ],
    knoten: [[156, 128]],
    bahnen: [                          // feine, eingeprägte Leiterbahnen mit Ringen
      { p: [[180, -10], [180, 48], [225, 91]], ring: true },
      { p: [[209, -10], [209, 41], [339, 171]], ring: true },
      { p: [[186, 86]], ring: true },
      { p: [[-10, 174.5], [216, 174.5], [304, 260.5], [392, 260.5], [447.5, 317]], ring: true },
      { p: [[-10, 189], [209, 189], [297.5, 277], [367.5, 277]], ring: true },
      { p: [[372, 304]], ring: true },
      { p: [[-10, 203.5], [201, 203.5], [288.5, 290], [288.5, 427], [336.5, 474.5], [396.5, 474.5]], ring: true },
      { p: [[-10, 440], [46.5, 440], [78, 407.5]], ring: true },
      { p: [[-10, 459], [135.5, 459], [161.5, 485.5]], ring: true },
      { p: [[-10, 475], [118, 475], [161.5, 519]], ring: true },
      { p: [[-10, 491.5], [103.5, 491.5], [176, 564], [176, 717], [266, 806]], ring: true },
      { p: [[-10, 508], [97, 508], [162.5, 573.5], [162.5, 723], [214, 773.5], [214, 859]], ring: true },
      { p: [[-10, 599], [32.5, 599], [103, 669], [103, 816], [59.5, 860], [59.5, 1010]] }
    ]
   },
   cyber: {
    synthora: ['#5ee7f2', '#3f9bff', '#7b6bff', '#c07bff', '#ff7ad1', '#6f8dff'], eckRadius: 15, kraft: 2.1, linie: [2.6, 1300], ring: [2.6, 1300, 8], ringPunkt: 2.4, knopfImmer: false,
    // an: null -> ganz dunkle Röhre, in der sich nur das Licht der Nachbarn spiegelt; anfang -> auch vorne eine Endkappe
    roehren: [
      { p: [[78, -30], [78, 49], [155, 127]] },
      { p: [[-30, 127], [228, 127], [318, 207], [510, 207]], kappe: true },
      { p: [[236, -30], [236, 16], [292, 72], [450, 72]], kappe: true, an: [0.42, 1] },
      { p: [[352, -30], [352, 88], [435, 171], [642, 171], [707, 226]], kappe: true },
      { p: [[510, -30], [510, 34], [588, 111], [823, 111]], kappe: true, an: [0, 0.62] },
      { p: [[-30, 225], [176, 225], [254, 303], [254, 458], [334, 538], [450, 538]], kappe: true },
      { p: [[-30, 282], [137, 282], [217, 362], [217, 575], [298, 655], [510, 655], [587, 730]], kappe: true, an: [0, 0.66] },
      { p: [[-30, 362], [116, 362], [177, 423], [177, 668], [260, 751], [393, 751]], kappe: true },
      { p: [[-30, 556], [78, 556], [128, 606], [128, 880]], kappe: true, an: [0.3, 1] },
      { p: [[-30, 787], [62, 787]], kappe: true },
      // unbeleuchtete Röhren: nur Glas, in dem sich das Licht der Nachbarn spiegelt
      { p: [[-30, 440], [66, 440], [112, 486]], kappe: true, an: null },
      { p: [[330, 318], [330, 420], [378, 468], [470, 468]], kappe: true, anfang: true, an: null },
      { p: [[420, 260], [600, 260], [660, 318]], kappe: true, anfang: true, an: null },
      { p: [[655, -30], [655, 22], [690, 56], [800, 56]], kappe: true, an: null },
      { p: [[-30, 690], [30, 690], [56, 716]], kappe: true, an: null }
    ],
    knoten: [[155, 127]],
    bahnen: [                          // feine, eingeätzte Leiterbahnen mit Ringen
      { p: [[179, 0], [179, 49], [339, 171]], ring: true },
      { p: [[207, 0], [207, 40], [225, 92]], ring: true },
      { p: [[0, 176], [212, 176], [298, 261], [367, 261]], ring: true },
      { p: [[0, 190], [205, 190], [300, 285], [390, 285], [447, 317]], ring: true },
      { p: [[287, 300], [287, 440], [301, 456], [301, 500]], ring: true },
      { p: [[0, 440], [47, 440], [78, 409]], ring: true },
      { p: [[0, 461], [135, 461], [160, 484]], ring: true },
      { p: [[0, 492], [116, 492], [160, 518]], ring: true },
      { p: [[0, 600], [34, 600], [104, 670], [104, 833], [60, 880], [60, 1000]] },
      { p: [[160, 725], [212, 774], [212, 860]], ring: true },
      { p: [[176, 717], [267, 805]], ring: true }
    ]
   }
  };
  var ROEHREN, KNOTEN, BAHNEN, ART;                       // Zeichnung der gerade benutzten Art
  function nimm(stil) { ART = ARTEN[stil] || ARTEN.original; ROEHREN = ART.roehren; KNOTEN = ART.knoten; BAHNEN = ART.bahnen; }
  // Röhren in gleich lange Stücke zerlegen (für das wandernde Licht)
  Object.keys(ARTEN).forEach(function (k) { ARTEN[k].roehren.forEach(function (r) {
    var pts = r.p, s = 0, st = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 11));
      for (var k = 0; k < n; k++) st.push({ x0: a[0] + (b[0] - a[0]) * k / n, y0: a[1] + (b[1] - a[1]) * k / n, x1: a[0] + (b[0] - a[0]) * (k + 1) / n, y1: a[1] + (b[1] - a[1]) * (k + 1) / n, s: s + l * (k + 0.5) / n });
      s += l;
    }
    r.stuecke = st; r.laenge = s;
  }); });
  nimm('original');

  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function liste(e) { return (Array.isArray(e.farben) ? e.farben : e.farben === 'synthora' ? ARTEN[e.stil].synthora : FARBEN[e.farben]).map(hexRgb); }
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

  function anteilAn(r, s) {                                // 1 = beleuchtet, 0 = dunkles Glas, dazwischen weicher Übergang
    if (r.an === null) return 0; if (!r.an) return 1;
    function st(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
    var u = s / r.laenge * 1, w = 55 / r.laenge;
    return (r.an[0] > 0 ? st(r.an[0] - w, r.an[0] + w, u) : 1) * (r.an[1] < 1 ? 1 - st(r.an[1] - w, r.an[1] + w, u) : 1);
  }

  /* ---------- Malen (2D, Ausweichweg) ---------- */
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
    nimm(e.stil);
    var c = z.cx, k = z.k, P = liste(e), tempo = ruhig ? 0 : e.tempo, hell = e.helligkeit;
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
        var a = Math.min(1, L.h) * hell * anteilAn(r, q.s);
        if (a < 0.02) continue;
        if (j % 5 === 0) {           // Schein in zusammenhängenden Abschnitten (keine Nähte)
          var e5 = Math.min(st.length - 1, j + 5);
          gc.strokeStyle = farbe(L.c, 0.55 * a); gc.lineWidth = 30; gc.lineJoin = 'round';
          gc.beginPath(); gc.moveTo(q.x0, q.y0); for (var m = j; m <= e5; m++) gc.lineTo(st[m].x1, st[m].y1); gc.stroke();
        }
        c.strokeStyle = farbe(L.c, Math.min(1, 0.55 + 0.45 * a)); c.lineWidth = 6.5; c.beginPath(); c.moveTo(q.x0, q.y0); c.lineTo(q.x1, q.y1); c.stroke();
        c.strokeStyle = farbe(heller(L.c, 0.55), Math.min(1, 0.35 + 0.6 * a)); c.lineWidth = 2.2; c.stroke();
      }
      if (r.kappe && (ART.knopfImmer || anteilAn(r, r.laenge) > 0.02)) {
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
  function zielFuer(canvas, css, stil) {
    nimm(stil);
    var d = Math.min(2, window.devicePixelRatio || 1), px = Math.max(10, Math.round(css * d));
    canvas.width = canvas.height = px;
    var k = px / 1000, s = document.createElement('canvas'); s.width = s.height = Math.max(4, Math.round(px / 3));
    return { stil: stil, cv: canvas, cx: canvas.getContext('2d'), px: px, k: k, unten: maleUnten(k, px), oben: maleOben(k, px), schein: s, scheinCx: s.getContext('2d') };
  }

  /* ===================== WebGL ===================== */
  var KANTE = 'float glatt(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
  var VS = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var KOPF = '#version 300 es\nprecision highp float;precision highp int;in vec2 uv;out vec4 aus;\n';
  /* Schritt 1: nächste Röhre je Bildpunkt -> (Abstand, Stelle 0..1, Nummer, Winkel der Normalen) */
  function fsGeo(radius) { return KOPF + 'uniform highp sampler2D S;uniform int n;' +
    'void main(){vec2 q=vec2(uv.x,1.-uv.y)*1000.;float bd=1e9;vec4 b=vec4(999.,0.,0.,0.);' +
    'for(int i=0;i<n;i++){vec4 s=texelFetch(S,ivec2(i,0),0),m=texelFetch(S,ivec2(i,1),0);vec2 a=s.xy,d=s.zw-a;' +
    'float h=clamp(dot(q-a,d)/dot(d,d),0.,1.);vec2 v=q-(a+d*h);float l=length(v),k=l<' + radius + '?l*.001-m.z-1.:l;' +      // Kreuzung: die spätere Röhre liegt sauber obenauf
    'if(k<bd){bd=k;b=vec4(l,mix(m.x,m.y,h),m.z,atan(v.y,v.x));}}aus=b;}'; }
  /* dazu die Endkappen: (x, y ab Kappenmitte, Nummer, Stelle) – außerhalb x = 99 */
  var FS_KAPPEN = KOPF + 'uniform vec4 K[24];uniform int kn;void main(){vec2 q=vec2(uv.x,1.-uv.y)*1000.;vec4 b=vec4(99.,99.,0.,0.);' +
    'for(int i=0;i<24;i++){if(i>=kn)break;vec2 c=q-K[i].xy;if(dot(c,c)<600.)b=vec4(c,K[i].zw);}aus=b;}';
  /* Licht einer Röhre an der Stelle s (gleiche Formeln wie licht() oben) */
  var LICHT = 'uniform highp sampler2D R;uniform vec3 P[6];uniform int pn;uniform float t,tempo,hell;uniform int eff;' + KANTE +
    'vec3 probe(float x){x=fract(x)*float(pn);int i=int(floor(x))%pn;float f=fract(x);f=f*f*(3.-2.*f);return mix(P[i],P[(i+1)%pn],f);}' +
    'vec4 licht(float id,float u){vec4 r=texelFetch(R,ivec2(int(id),0),0);float o=texelFetch(R,ivec2(int(id),1),0).x,L=r.x,s=u*L,w=55./L;' +      // r: Länge, an von, an bis, Kappe
    ' float an=(r.y<=0.?1.:glatt(r.y-w,r.y+w,u))*(r.z>=1.?1.:1.-glatt(r.z-w,r.z+w,u));an=max(an,.05);if(u>.9999||u<=0.&&r.w<.5)an=1.;vec3 c;float h;' +
    ' if(eff==1){c=probe(s/700.-t*.22*tempo+id*.11);h=.95;}' +
    ' else if(eff==2){c=probe(id*.27+s/2200.+t*.02*tempo);h=.6+.4*sin(t*1.3*tempo+id*.9);}' +
    ' else if(eff==3){c=probe(o+s/2300.);h=.66+.3*sin(s/118.+id*2.3)*sin(s/71.-id*1.7);}' +
    ' else{c=probe(o+s/2300.+t*.015*tempo);h=.50+.34*sin(s/118.+id*2.3-t*.35*tempo)*sin(s/71.-id*1.7);float p=640.,d=mod(s-t*210.*tempo-id*173.,p);' +
    '  float vorn=exp(-pow(min(d,p-d),2.)/(d<p*.5?1600.:9500.));' +                                              // Lichtpaket: scharfe Front, langer weicher Schweif
    '  c=mix(c,probe(o+.17+s/2300.+t*.015*tempo),vorn*.45);h+=vorn*.75;if(u>.9999)h=max(h,.72);}' +
    ' return vec4(c,h*an*hell);}\n';
  /* Schritt 2: nur das Licht (Quelle für den Schein) */
  function fsQuelle(licht, kern) { return KOPF + 'uniform highp sampler2D G;' + licht +
    'void main(){ivec2 z=textureSize(G,0);vec4 g=texelFetch(G,ivec2(uv*vec2(z)),0);vec4 l=licht(g.z,g.y);float k=texelFetch(R,ivec2(int(g.z),0),0).w;' +
    ' float r=(k>.5&&g.y>.9995)?11.:7.;aus=vec4(l.rgb*l.a*(1.-glatt(' + kern + ',g.x)),1.);}'; }
  var FS_WEICH = KOPF + 'uniform sampler2D B;uniform vec2 d;void main(){vec3 c=texture(B,uv).rgb*.1964;' +
    'vec2 o=d*1.411,q=d*3.294,w=d*5.176;c+=(texture(B,uv+o).rgb+texture(B,uv-o).rgb)*.2969;c+=(texture(B,uv+q).rgb+texture(B,uv-q).rgb)*.0945;c+=(texture(B,uv+w).rgb+texture(B,uv-w).rgb)*.0104;aus=vec4(c,1.);}';
  /* einmal je Größe: Schatten der Röhren (r) und eingeprägte Bahnen (g: Schattenkante, b: Lichtkante) */
  var MASSE = 'const float RA=9.6,RC=4.3,KA=17.4,KB=8.9,KN=11.4;const vec2 L=vec2(.42,-.91),M=vec2(480.,520.);' +
    'vec2 rest;vec4 hol(sampler2D s,vec2 q){ivec2 z=textureSize(s,0);vec2 u=vec2(q.x,1000.-q.y)/1000.;ivec2 i=clamp(ivec2(floor(u*vec2(z))),ivec2(0),z-1);vec2 m=(vec2(i)+.5)/vec2(z);rest=q-vec2(m.x,1.-m.y)*1000.;return texelFetch(s,i,0);}' +
    'vec4 rohr(vec2 q){vec4 g=hol(G,q);g.x=abs(g.x+dot(vec2(cos(g.w),sin(g.w)),rest));return g;}' +              // Abstand auf Bruchteile eines Bildpunkts genau -> glatte Kanten
    'vec4 knopf(vec2 q){vec4 k=hol(C,q);k.xy+=rest;return k;}' + '';
  var FS_FEST = KOPF + 'uniform highp sampler2D G,C;uniform sampler2D T;' + KANTE + MASSE +
    'void main(){vec2 q=vec2(uv.x,1.-uv.y)*1000.,q2=(q-M*.017)/(1.-.017);' +
    ' float sh=.55*(1.-glatt(RA*.6,RA*2.3,min(hol(G,q+vec2(-3.,-13.)).x,hol(G,q2+vec2(-1.,-6.)).x)))+.38*(1.-glatt(RA,RA*4.6,hol(G,q+vec2(-5.,-25.)).x));' +
    ' float ks=length(hol(C,q+vec2(-3.,-15.)).xy);sh=max(sh,.72*(1.-glatt(KA*.7,KA*1.35,ks)));sh=clamp(sh,0.,.85);' +
    ' float n0=texture(T,uv).r,n1=texture(T,uv+vec2(.8,1.5)/1000.).r,n2=texture(T,uv-vec2(.8,1.5)/1000.).r;' +    // eingeprägte Bahn: oben Schattenkante, unten Lichtkante
    ' float dunkel=clamp(n0*.8+n2*.5-n1*.35,0.,1.),hellk=clamp(n1-n0*.65,0.,1.);' +
    ' aus=vec4(sh,dunkel,hellk,1.);}';
  /* Schritt 3: Platine, Schatten und Glas. Die Röhren sind wie im Original flache Glasprofile mit Tiefe: oben die
     Deckfläche mit dem Lichtband, darunter der Sockel – durch die Perspektive zur Bildmitte (M) hin versetzt. */
  var FS_BILD = KOPF + 'uniform highp sampler2D G,C;uniform sampler2D A,B,F;uniform float px;' + LICHT + MASSE +
    'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'float strich(float d,float r,float b){return exp(-pow((d-r)/b,2.));}' +
    'void main(){vec2 q=vec2(uv.x,1.-uv.y)*1000.;float e=.7*1000./px,f=max(1.,e*1.3);' +
    ' vec2 q1=(q-M*.0085)/(1.-.0085),q2=(q-M*.017)/(1.-.017);' +                                              // Sockel: halbe und ganze Tiefe
    ' vec4 g=rohr(q);' +
    ' vec3 nah=texture(A,uv).rgb,weit=texture(B,uv).rgb,schein=nah*2.0+weit*1.5;' +
    // --- Platine: dunkles, mattes Blaugrau, das zum Rand hin in die Seite übergeht
    ' float rad=length(q)/1000.;float feld=1.-glatt(.25,1.02,rad);vec3 platte=mix(vec3(.058,.082,.112),vec3(.150,.205,.285),clamp(1.05-q.y/620.,0.,1.)*clamp(.35+q.x/900.,0.,1.));' +
    ' float alpha=.88*feld;vec3 col=platte*alpha;' +
    ' vec3 fest=texelFetch(F,ivec2(gl_FragCoord.xy),0).rgb;float sh=fest.r,dunkel=fest.g,hellk=fest.b;' +
    ' col*=1.-sh;alpha=max(alpha,sh*.8);' +
    ' col=col*(1.-.72*dunkel)+hellk*(vec3(.085,.110,.150)*(.35+.65*feld)*(1.-sh*.6)+schein*.35);alpha=max(alpha,dunkel*.6);' +
    ' col+=schein*(.50-.22*sh);alpha=max(alpha,clamp(dot(schein,vec3(.33))*.6,0.,.5));' +
    // --- Glas: Seitenwand (Sockel), nur wo die Deckfläche sie nicht verdeckt
    ' if(g.x<30.){vec4 g1=rohr(q1),g2=rohr(q2),k0=knopf(q),k1=knopf(q1),k2=knopf(q2);float a0=length(k0.xy),a1=length(k1.xy),a2=length(k2.xy);' +
    ' vec4 l=licht(g.z,g.y),l2=licht(g2.z,g2.y);vec3 li=l.rgb*l.a,li2=l2.rgb*l2.a;' +
    ' float wand=1.-glatt(RA-e,RA+e,min(g1.x,g2.x)),deckel=1.-glatt(RA-e,RA+e,g.x);vec3 rauch=vec3(.130,.175,.255);' +
    ' if(wand>0.){vec2 n=vec2(cos(g2.w),sin(g2.w));float se=dot(n,L);' +
    '  vec3 w=col*.35+rauch*.50+li2*.62+schein*.12;' +
    '  w+=(vec3(.52,.64,.86)*.42+li2*.95)*strich(g2.x,RA-1.1,.85*f)*(.55+.45*abs(se));' +                      // leuchtende Sockelkante
    '  w+=(vec3(.42,.52,.72)*.30+li2*.30)*.55*strich(g1.x,RA-.9,1.1*f);' +
    '  col=mix(col,w,wand);alpha=mix(alpha,1.,wand);}' +
    ' float kw=1.-glatt(KA-e,KA+e,min(a1,a2)),kd=1.-glatt(KA-e,KA+e,a0);' +
    ' if(kw>0.){vec4 lk=licht(k2.z,k2.w);vec3 lc=lk.rgb*lk.a;float se=dot(k2.xy/max(a2,.01),L);' +
    '  vec3 w=mix(col,rauch*.75+lc*.40+schein*.10,.68);' +
    '  w+=(vec3(.60,.72,.95)*.42+lc*.70)*strich(a2,KA-.9,.75*f)*(.45+.55*abs(se));w+=(vec3(.45,.56,.78)*.28+lc*.35)*strich(a1,KA-.8,.7*f);' +
    '  w+=(vec3(.75,.86,1.)*.55+lc*.8)*strich(a2,KA-3.6,1.5)*pow(max(0.,-se),5.);' +                           // Lichtsichel im Sockel
    '  col=mix(col,w,kw);alpha=mix(alpha,1.,kw);}' +
    // --- Deckfläche der Röhre
    ' vec2 nn=vec2(cos(g.w),sin(g.w));float se=dot(nn,L),v=g.x*(se>=0.?1.:-1.);' +
    ' if(deckel>0.){vec3 o=mix(col*.55,rauch*(.62+.30*se),.62)+li*.44+schein*.05;' +                           // getöntes, durchscheinendes Glas
    '  o*=1.-.24*strich(g.x,RC+1.4,1.0*f);' +
    '  o+=(vec3(.80,.89,1.)*(.24+.62*pow(max(0.,se),1.3))+li*.55)*strich(g.x,RA-1.,.62*f);' +                    // helle Kante, zur Lichtseite am stärksten
    '  o+=(vec3(.62,.74,.95)*.20+li*.22)*strich(g.x,RA-3.1,.55*f)*max(0.,se);' +
    '  col=mix(col,o,deckel);alpha=mix(alpha,1.,deckel);}' +
    // --- Deckfläche des Glasknopfs
    ' vec4 lk=licht(k0.z,k0.w);vec3 lc=lk.rgb*lk.a;vec2 cn=k0.xy/max(a0,.01);float ks2=dot(cn,L);' +
    ' if(kd>0.){vec3 o=mix(col*.6,rauch*(.75+.25*ks2),.55)+lc*(.24+.42*exp(-pow(max(0.,a0-KB)/4.5,2.)));' +
    '  o+=(vec3(.85,.93,1.)*(.22+.72*pow(max(0.,ks2),1.6))+lc*.42)*strich(a0,KA-1.,.62*f);' +
    '  o+=(vec3(.75,.85,1.)*.40+lc*.3)*strich(a0,KA-3.4,.75*f)*pow(max(0.,ks2),4.);' +
    '  o+=(vec3(.7,.8,1.)*.34+lc*.35)*strich(a0,KA-3.,.9*f)*pow(max(0.,-dot(cn,vec2(-.8,-.35))),6.);' +
    '  col=mix(col,o,kd);alpha=mix(alpha,1.,kd);}' +
    // --- Lichtband: breit, gleichmäßig, weich verlaufend; unbeleuchtet mattes Milchglas
    ' float band=(1.-glatt(RC-e,RC+e,g.x))*glatt(KN-1.-e,KN-1.+e,a0);' +
    ' if(band>0.){vec3 matt=vec3(.200,.275,.395)*(.80+.25*se*g.x/RC)+schein*.12;float an=clamp(l.a*1.35,0.,1.);' +
    '  vec3 b=mix(matt,l.rgb*(.62+1.65*l.a),an)+vec3(1.)*pow(clamp(l.a-.30,0.,1.),1.5)*(.60+.40*exp(-pow(v/2.6,2.)))*.55;' +
    '  b*=.93+.07*sin(v*1.1+1.);b+=(vec3(.7,.82,1.)*.12+li*.30)*strich(g.x,RC-.4,.5*f);col=mix(col,b,band);alpha=mix(alpha,1.,band);}' +
    // --- Nut und leuchtende Linse in der Mitte des Knopfs
    ' if(kd>0.){float nut=strich(a0,KN-.9,.8*f);col*=1.-.42*nut*(1.-band*.6);col+=(vec3(.7,.82,1.)*.24+lc*.30)*strich(a0,KN+.5,.55*f)*(.55+.45*-ks2);' +
    '  float li0=1.-glatt(KB-e,KB+e,a0),y=a0/KB;' +
    '  if(li0>0.){vec2 p=k0.xy/KB;float kup=exp(-dot(p-vec2(.05,.30),p-vec2(.05,.30))/.55);' +
    '   vec3 b=lk.rgb*(.62+1.3*lk.a)+vec3(1.)*lk.a*(.20+.55*kup);b*=1.-.26*glatt(.55,.93,y);' +
    '   b+=(vec3(1.)*.22+lc*.55)*strich(a0,KB-.9,.65*f);b+=vec3(1.)*.42*exp(-pow((p.y+.60)/.17,2.)-pow(p.x/.46,2.));col=mix(col,b,li0);}}}' +
    ' col=max(col,0.);vec3 cc=1.-exp(-col*1.55);cc+=(hash(gl_FragCoord.xy)-.5)/255.;' +                         // weiche Lichter, feines Rauschen gegen Farbstufen
    ' aus=vec4(clamp(cc,vec3(0.),vec3(1.)),clamp(max(alpha,.0),0.,1.));}';

  /* ---------- Cyber-Röhren: runde Glasröhre mit LED-Chips, Metallringen und Endkappen aus Metall ---------- */
  var LICHT_CYBER = 'uniform highp sampler2D R;uniform vec3 P[6];uniform int pn;uniform float t,tempo,hell;uniform int eff;' + KANTE +
    'vec3 probe(float x){x=fract(x)*float(pn);int i=int(floor(x))%pn;float f=fract(x);f=f*f*(3.-2.*f);return mix(P[i],P[(i+1)%pn],f);}' +
    'vec4 licht(float id,float u){vec4 r=texelFetch(R,ivec2(int(id),0),0);float L=r.x,s=u*L,w=55./L;' +      // r: Länge, an von, an bis, Kappe
    ' float an=(r.y<=0.?1.:glatt(r.y-w,r.y+w,u))*(r.z>=1.?1.:1.-glatt(r.z-w,r.z+w,u));if(r.y>1.5)an=0.;vec3 c;float h;' +
    ' if(eff==1){c=probe(s/700.-t*.22*tempo+id*.11);h=.95;}' +
    ' else if(eff==2){c=probe(id*.27+s/2200.+t*.02*tempo);h=.6+.4*sin(t*1.3*tempo+id*.9);}' +
    ' else if(eff==3){c=probe(s/1200.+id*.13);h=.9;}' +
    ' else{c=probe(id*.21+s/1100.+t*.015*tempo);h=.5;float p=520.,d=mod(s-t*210.*tempo-id*173.,p);' +
    '  float vorn=exp(-pow(min(d,p-d),2.)/(d<p*.5?500.:7200.));' +                                              // Lichtpaket: scharfe Front, langer weicher Schweif
    '  c=mix(c,probe(id*.21+.5+s/1100.+t*.015*tempo),vorn*.55);h+=vorn*.95;}' +
    ' return vec4(c,h*an*hell);}\n';
  var FS_BILD_CYBER = KOPF + 'uniform highp sampler2D G;uniform highp sampler2D C;uniform sampler2D A,B,T;uniform float px;' + LICHT_CYBER +
    'const float RA=11.5;const vec2 L=vec2(-.51,-.86);' +
    'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'vec4 geo(vec2 u){ivec2 z=textureSize(G,0);return texelFetch(G,clamp(ivec2(u*vec2(z)),ivec2(0),z-1),0);}' +
    'void main(){vec4 g=geo(uv);float d=g.x,e=.75*1000./px;' +
    ' vec3 nah=texture(A,uv).rgb,weit=texture(B,uv).rgb,schein=nah*.8+weit*1.5;' +
    // --- Platine: weicher Schatten der Röhren (Licht von links oben) und eingeätzte Bahnen, die das LED-Licht auffangen
    ' float s1=geo(uv+vec2(-7.,12.)/1000.).x,s2=geo(uv+vec2(-13.,22.)/1000.).x;' +
    ' float schatten=.62*(1.-glatt(RA*.5,RA*1.9,s1))+.3*(1.-glatt(RA*.4,RA*3.,s2));float ao=.45*(1.-glatt(RA,RA+13.,d));' +
    ' vec2 tx=vec2(1.1/1000.,0.);float b0=texture(T,uv).r,bh=texture(T,uv+vec2(-1.1,1.4)/1000.).r;' +
    ' float grat=clamp(bh-b0,0.,1.),kerbe=b0;' +
    ' float deck=clamp(schatten+ao*(1.-schatten),0.,.86);deck=max(deck,kerbe*.6);' +
    ' vec3 col=schein*(.62+.5*grat)+grat*(vec3(.10,.13,.19)+schein*1.1)-kerbe*schein*.35;' +
    ' float alpha=max(deck,clamp(dot(schein,vec3(.4))*.35,0.,.4));' +
    // --- Röhre
    ' vec2 nn=vec2(cos(g.w),sin(g.w));float r=RA,koll=0.;vec4 li=licht(g.z,g.y);float Lg=texelFetch(R,ivec2(int(g.z),0),0).x,s=g.y*Lg;' +
    ' float v=d/r;float innen=1.-glatt(r-e,r+e,d);' +
    ' if(innen>0.){v=min(v,1.);float z=sqrt(max(0.,1.-v*v));float seite=dot(nn,L);' +                         // seite: +1 = zum Licht gewandt
    '  float fres=pow(1.-z,2.2);vec3 li3=li.rgb*li.a;' +
    '  vec3 gl=vec3(.030,.040,.060)+vec3(.03,.04,.055)*z;' +                                                   // dunkles, leicht blaues Glas
    '  float wand=glatt(.60,.72,v)*(1.-glatt(.74,.88,v));gl*=1.-.55*wand;' +                                   // Innenwand der Röhre (dicke Glasschicht)
    '  gl+=vec3(.30,.40,.56)*fres*(.6+.4*seite);gl+=schein*(.25+1.0*fres);' +                                // Rand spiegelt Umgebung und Nachbarlicht
    // LED-Streifen im Inneren: Träger und einzelne Chips (im dunklen Glas gut zu sehen)
    '  float streif=1.-glatt(.30,.36,v);float ch=abs(fract(s/23.)-.5)*23.;float chip=(1.-glatt(3.4,4.4,ch))*(1.-glatt(.20,.27,v));' +
    '  gl=mix(gl,vec3(.050,.056,.070)+vec3(.02)*seite,streif*.75);gl+=chip*vec3(.16,.15,.10)*(1.-clamp(li.a,0.,1.)*.8);' +
    // Licht: heller Faden, farbiger Kern, Füllung bis an die Glaswand; Chips als sanftes Pulsieren im Faden
    '  float faden=exp(-pow(v/.17,2.)),kern=exp(-pow(v/.40,2.)),fuell=exp(-pow(v/.78,2.));' +
    '  vec3 weiss=mix(li.rgb,vec3(1.),.80);' +
    '  gl+=li3*(fuell*.62+kern*1.15)+weiss*li.a*faden*(1.25+.45*chip);' +
    '  gl+=li3*wand*.85*(.75-.35*seite);' +                                                                    // Licht bricht sich an der Innenwand
    // Glanzlichter: schmaler Streifen auf der Lichtseite, schwacher Gegenreflex unten
    '  float wel=.72+.28*sin(s*.021+g.z*2.1)*sin(s*.0083+g.z);float oben=max(0.,seite),unten=max(0.,-seite);' +
    '  gl+=vec3(.92,.96,1.)*exp(-pow((v-.56)/.085,2.))*pow(oben,1.2)*1.0*wel;' +
    '  gl+=vec3(.75,.85,1.)*exp(-pow((v-.80)/.06,2.))*pow(oben,.8)*.30;' +
    '  gl+=(vec3(.35,.45,.62)*.22+li3*.30)*exp(-pow((v-.80)/.08,2.))*pow(unten,1.2);' +
    '  gl*=1.-.55*glatt(.90,1.,v)*(.45+.55*unten);' +                                                          // dunkle Kontur
    // Metallmanschetten in Abständen
    '  float m=abs(mod(s+g.z*61.,260.)-130.);koll=(1.-glatt(5.5,5.5+e*1.5,m));if(s<14.||s>Lg-30.)koll=0.;' +
    '  vec3 me=vec3(.055,.065,.085)+vec3(.55,.62,.74)*pow(max(0.,z*.55+.62*seite*v),3.)+schein*.5;me*=1.-.5*glatt(4.,5.5,m);gl=mix(gl,me,koll*.92);' +
    '  col=mix(col,gl,innen);alpha=mix(alpha,1.,innen);}' +
    // --- Endkappen: Metallring, Glaslinse, leuchtende Mitte
    ' vec4 ka=texelFetch(C,ivec2(gl_FragCoord.xy),0);vec2 c=ka.xy;float a=length(c);const float R0=20.;float m=1.-glatt(R0-e,R0+e,a);' +
    ' if(m>0.){vec4 lk=licht(ka.z,ka.w);vec2 cn=c/max(a,.001);float se=dot(cn,L),x=a/R0;' +
    '  float ring=glatt(.70,.74,x);float wulst=1.-pow(abs(x-.86)/.14,2.);' +
    '  vec3 me=vec3(.050,.062,.085)+vec3(.60,.68,.82)*pow(max(0.,wulst*.55+.55*se*(x-.86)*7.),2.2)*(.35+.65*max(0.,se))+vec3(.16,.2,.28)*max(0.,-se)*wulst*.4+lk.rgb*lk.a*.28*(1.-x)*3.+schein*.35;' +
    '  float y=x/.72,iz=sqrt(max(0.,1.-min(y*y,1.)));vec3 li3=lk.rgb*lk.a;' +
    '  vec3 gla=vec3(.022,.030,.046)+vec3(.05,.065,.09)*iz+vec3(.18,.25,.36)*pow(1.-iz,3.)*(.6+.4*se)+schein*.3;' +
    '  float din=1.-glatt(.30,.36,y);gla=mix(gla,vec3(.10,.10,.085),din*.6*(1.-clamp(lk.a,0.,1.)));' +
    '  gla+=li3*(exp(-y*y/.55)*.85+exp(-pow((y-.80)/.10,2.))*.45)+mix(lk.rgb,vec3(1.),.85)*lk.a*exp(-y*y/.085)*1.15;' +
    '  vec2 gp=(c/(R0*.72)-vec2(-.34,-.42));gla+=vec3(1.)*exp(-dot(gp,gp)/.028)*.75;' +
    '  float bo=length(c/(R0*.72)-vec2(.05,.06));gla+=vec3(.8,.9,1.)*exp(-pow((bo-.80)/.05,2.))*pow(max(0.,-se),3.)*.30;' +
    '  vec3 k=mix(gla,me,ring);k*=1.-.6*glatt(.95,1.,x);k*=1.-.55*(1.-glatt(0.,.035,abs(x-.725)));' +
    '  col=mix(col,k,m);alpha=mix(alpha,1.,m);}' +
    ' col=max(col,0.);col=1.-exp(-col*1.32);col+=(hash(gl_FragCoord.xy)-.5)/255.;' +                           // weiche Lichter, feines Rauschen gegen Farbstufen
    ' aus=vec4(min(col,vec3(1.)),clamp(max(alpha,max(col.r,max(col.g,col.b))*.0),0.,1.));}';

  ARTEN.original.shader = function () { return { geo: fsGeo('9.6'), kappen: FS_KAPPEN, quelle: fsQuelle(LICHT, 'r-3.,r+2.'), weich: FS_WEICH, fest: FS_FEST, bild: FS_BILD }; };
  ARTEN.cyber.shader = function () { return { geo: fsGeo('11.5'), kappen: FS_KAPPEN, quelle: fsQuelle(LICHT_CYBER, 'r-2.,r+3.'), weich: FS_WEICH, bild: FS_BILD_CYBER }; };

  /* Röhren mit gerundeten Ecken als kurze Strecken: [x0,y0,x1,y1] + [Stelle von, bis, Nummer] */
  function netz() {
    var a = [], m = [], roehren = [], ton = [], kappen = [];
    ROEHREN.forEach(function (r, i) {
      var pts = [r.p[0]], n = r.p.length;
      for (var j = 1; j < n - 1; j++) {
        var A = r.p[j - 1], B = r.p[j], C = r.p[j + 1], la = Math.hypot(A[0] - B[0], A[1] - B[1]), lc = Math.hypot(C[0] - B[0], C[1] - B[1]), rd = Math.min(ART.eckRadius, la * 0.45, lc * 0.45);
        var s = [B[0] + (A[0] - B[0]) / la * rd, B[1] + (A[1] - B[1]) / la * rd], e = [B[0] + (C[0] - B[0]) / lc * rd, B[1] + (C[1] - B[1]) / lc * rd];
        for (var k = 0; k <= 8; k++) { var u = k / 8, w = 1 - u; pts.push([w * w * s[0] + 2 * w * u * B[0] + u * u * e[0], w * w * s[1] + 2 * w * u * B[1] + u * u * e[1]]); }
      }
      pts.push(r.p[n - 1]);
      var L = 0, l = []; for (var q = 1; q < pts.length; q++) { l.push(Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1])); L += l[q - 1]; }
      var x = 0; l.forEach(function (d, z) { a.push(pts[z][0], pts[z][1], pts[z + 1][0], pts[z + 1][1]); m.push(x / L, (x + d) / L, i, 0); x += d; });
      roehren.push(L, r.an === null ? 2 : r.an ? r.an[0] : 0, r.an === null ? 2 : r.an ? r.an[1] : 1, r.kappe ? 1 : 0);
      ton.push(r.ton || 0, 0, 0, 0);
      if (r.kappe) kappen.push(ende(r)[0], ende(r)[1], i, 1);
      if (r.anfang) kappen.push(r.p[0][0], r.p[0][1], i, 0);
    });
    KNOTEN.forEach(function (q) { kappen.push(q[0], q[1], 0, 1); });
    return { n: a.length / 4, strecken: new Float32Array(a.concat(m)), roehren: new Float32Array(roehren.concat(ton)), rn: ROEHREN.length, kappen: new Float32Array(kappen) };
  }
  function glRenderer(canvas) {
    var g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!g) return null;
    var voll = g.getExtension('EXT_color_buffer_float');
    if (!voll && !g.getExtension('EXT_color_buffer_half_float')) return null;
    var N, pr, tS, tR, satz = {}, aktiv = null;              // Programme und Geometrie der gewählten Art
    function programm(fs) {
      var p = g.createProgram();
      [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = g.createShader(x[0]); g.shaderSource(s, x[1]); g.compileShader(s); g.attachShader(p, s); });
      g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p);
      return { p: p, u: null };
    }
    /* Der Treiber übersetzt die Programme nebenher; erst abfragen, wenn alle fertig sind (blockiert das Laden nicht) */
    var nebenher = g.getExtension('KHR_parallel_shader_compile');
    function bereit() {
      if (aktiv.fertig) return true;
      var l = Object.keys(pr).map(function (k) { return pr[k]; });
      if (nebenher && !l.every(function (o) { return g.getProgramParameter(o.p, nebenher.COMPLETION_STATUS_KHR); })) return false;
      l.forEach(function (o) {
        if (!g.getProgramParameter(o.p, g.LINK_STATUS)) throw new Error('Leiterbahnen-Shader: ' + g.getProgramInfoLog(o.p) + g.getAttachedShaders(o.p).map(function (s) { return g.getShaderInfoLog(s) || ''; }).join(' '));
        o.u = {};
        for (var i = 0, z = g.getProgramParameter(o.p, g.ACTIVE_UNIFORMS); i < z; i++) { var nm = g.getActiveUniform(o.p, i).name.replace('[0]', ''); o.u[nm] = g.getUniformLocation(o.p, nm); }
      });
      return (aktiv.fertig = true);
    }
    function textur(w, h, intern, fmt, typ, daten, filter) {
      var x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x);
      g.texImage2D(g.TEXTURE_2D, 0, intern, w, h, 0, fmt, typ, daten);
      [[g.TEXTURE_MIN_FILTER, filter], [g.TEXTURE_MAG_FILTER, filter], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]].forEach(function (q) { g.texParameteri(g.TEXTURE_2D, q[0], q[1]); });
      return x;
    }
    function ziel(w, h, genau) {
      var x = genau && voll ? textur(w, h, g.RGBA32F, g.RGBA, g.FLOAT, null, g.NEAREST) : textur(w, h, g.RGBA16F, g.RGBA, g.HALF_FLOAT, null, genau ? g.NEAREST : g.LINEAR);
      var f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x, 0);
      return { x: x, f: f, w: w, h: h };
    }
    var buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    var Z = null, px = 0;
    /* Art wählen: ihre Programme werden beim ersten Mal übersetzt, danach ist das Umschalten sofort da */
    function waehle(stil) {
      nimm(stil);
      if (aktiv && aktiv.stil === stil) return;
      if (!satz[stil]) {
        var n = netz(), q = ART.shader(), p = {};
        Object.keys(q).forEach(function (k) { p[k] = programm(q[k]); });
        satz[stil] = { stil: stil, art: ART, N: n, pr: p, fertig: false,
          tS: textur(n.n, 2, g.RGBA32F, g.RGBA, g.FLOAT, n.strecken, g.NEAREST), tR: textur(n.rn, 2, g.RGBA32F, g.RGBA, g.FLOAT, n.roehren, g.NEAREST) };
      }
      aktiv = satz[stil]; N = aktiv.N; pr = aktiv.pr; tS = aktiv.tS; tR = aktiv.tR; px = 0;      // px = 0: beim nächsten groesse() neu aufbauen
    }
    function binde(p, liste) { g.useProgram(p.p); liste.forEach(function (x, i) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, x[1]); g.uniform1i(p.u[x[0]], i); }); }
    function male(z) { g.bindFramebuffer(g.FRAMEBUFFER, z ? z.f : null); g.viewport(0, 0, z ? z.w : px, z ? z.h : px); g.drawArrays(g.TRIANGLES, 0, 3); }
    function groesse(neu) {
      if (neu === px) return;
      px = neu; canvas.width = canvas.height = px;
      if (Z) { Object.keys(Z).forEach(function (k) { var o = Z[k]; if (o.f) { g.deleteFramebuffer(o.f); g.deleteTexture(o.x); } else g.deleteTexture(o); }); }
      var a = Math.max(32, Math.round(px / 3)), b = Math.max(24, Math.round(px / 8));
      Z = { geo: ziel(px, px, true), kap: ziel(px, px, true), q: ziel(Math.max(64, Math.round(px / 1.5)), Math.max(64, Math.round(px / 1.5))), a1: ziel(a, a), a2: ziel(a, a), b1: ziel(b, b), b2: ziel(b, b) };
      // eingeätzte Bahnen als Höhenkarte
      var cv = document.createElement('canvas'); cv.width = cv.height = px; var c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, px, px);
      c.setTransform(px / 1000, 0, 0, px / 1000, 0, 0); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = Math.max(aktiv.art.linie[0], aktiv.art.linie[1] / px);
      var A = aktiv.art; A.bahnen.forEach(function (x) { linie(c, x.p); c.stroke(); });
      c.lineWidth = Math.max(A.ring[0], A.ring[1] / px);
      A.bahnen.forEach(function (x) { if (!x.ring) return; var e = x.p[x.p.length - 1]; c.fillStyle = '#000'; c.beginPath(); c.arc(e[0], e[1], A.ring[2], 0, 7); c.fill(); c.stroke();
        if (A.ringPunkt) { c.fillStyle = '#fff'; c.beginPath(); c.arc(e[0], e[1], A.ringPunkt, 0, 7); c.fill(); } });
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); Z.t = textur(1, 1, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, null, g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, cv); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      binde(pr.geo, [['S', tS]]); g.uniform1i(pr.geo.u.n, N.n); male(Z.geo);
      binde(pr.kappen, []); g.uniform4fv(pr.kappen.u.K, N.kappen); g.uniform1i(pr.kappen.u.kn, N.kappen.length / 4); male(Z.kap);
      if (pr.fest) { Z.fest = ziel(px, px); binde(pr.fest, [['G', Z.geo.x], ['C', Z.kap.x], ['T', Z.t]]); male(Z.fest); }
    }
    function lichtWerte(p, t, e, pal) {
      g.uniform3fv(p.u.P, pal.w); g.uniform1i(p.u.pn, pal.n); g.uniform1f(p.u.t, t); g.uniform1f(p.u.tempo, ruhig ? 0 : e.tempo); g.uniform1f(p.u.hell, e.helligkeit);
      g.uniform1i(p.u.eff, { lauflicht: 0, welle: 1, atmen: 2, ruhig: 3 }[e.effekt]);
    }
    function weich(von, a, b, runden) {
      for (var i = 0; i < runden; i++) {
        binde(pr.weich, [['B', i ? a.x : von.x]]); g.uniform2f(pr.weich.u.d, 1 / a.w, 0); male(b);
        binde(pr.weich, [['B', b.x]]); g.uniform2f(pr.weich.u.d, 0, 1 / a.h); male(a);
      }
    }
    return {
      leinwand: canvas, waehle: waehle, bereit: bereit, groesse: groesse,
      px: function () { return px; },
      verloren: function () { return g.isContextLost(); },
      bild: function (t, e) {
        var l = liste(e).slice(0, 6), w = new Float32Array(18), pal = { w: w, n: l.length };
        l.forEach(function (c, i) { for (var k = 0; k < 3; k++) w[i * 3 + k] = Math.pow(c[k] / 255, aktiv.art.kraft); });      // kräftigere Farben beim Mischen von Licht
        g.disable(g.BLEND);
        binde(pr.quelle, [['G', Z.geo.x], ['R', tR]]); lichtWerte(pr.quelle, t, e, pal); male(Z.q);
        weich(Z.q, Z.a1, Z.a2, 2); weich(Z.a1, Z.b1, Z.b2, 3);
        binde(pr.bild, [['G', Z.geo.x], ['A', Z.a1.x], ['B', Z.b1.x], ['R', tR], ['C', Z.kap.x], pr.fest ? ['F', Z.fest.x] : ['T', Z.t]]); lichtWerte(pr.bild, t, e, pal);
        g.uniform1f(pr.bild.u.px, px); male(null);
      }
    };
  }

  /* ---------- Startseite ---------- */
  var z = null, G = null, ohneGl = false, el = null, laeuft = false, raf = 0, t0 = 0, letzt = 0;
  function dichte() { return Math.min(3, Math.max(1, window.devicePixelRatio || 1)); }
  function groesse() {
    if (!el) return;
    var css = Math.round(el.parentNode ? el.getBoundingClientRect().width : 600) || 600, px = Math.min(2400, Math.round(css * dichte()));
    if (!G && !ohneGl) {
      try { G = glRenderer(el); } catch (e) { console.warn(e); G = null; }
    }
    if (G) { try { G.waehle(E.stil); if (!G.bereit()) return false; } catch (e) { console.warn(e); G = null; } }
    if (!G) {
      if (!ohneGl) { ohneGl = true; var neu = el.cloneNode(false); el.replaceWith(neu); el = neu; }      // Leinwand hat evtl. schon einen WebGL-Kontext
    }
    if (G) { G.groesse(px); return true; }
    if (!z || z.stil !== E.stil || Math.abs(z.px - css * Math.min(2, dichte())) > 4) z = zielFuer(el, css, E.stil);
    return true;
  }
  function male(t) { if (G) G.bild(t, E); else bild(z, t, E); }
  function schleife(ms) {
    raf = requestAnimationFrame(schleife);
    if (ms - letzt < (G ? 15 : 30)) return;            // Grafikkarte: bis 60 Bilder pro Sekunde, 2D-Fassung: 33
    letzt = ms;
    male((ms - t0) / 1000);
  }
  function anwenden() {
    if (!el) return;
    el.hidden = !E.an;
    cancelAnimationFrame(raf); laeuft = false;
    if (!E.an || document.hidden) return;
    if (!groesse()) { raf = requestAnimationFrame(anwenden); return; }          // Programme werden noch übersetzt
    el.classList.add('bereit');
    if (ruhig || E.effekt === 'ruhig') { male(1.7); return; }      // ruhiges Leuchten: ein Bild genügt
    laeuft = true; raf = requestAnimationFrame(schleife);
  }
  function init() {
    el = document.getElementById('leiterbahnen');
    if (!el) return;
    var c = window.SynthoraStart && window.SynthoraStart.einstellungen;
    if (c && c.leiter) E = pruef(c.leiter);                        // gespeicherter Stand sofort, ohne auf das Konto zu warten
    t0 = performance.now() - Math.random() * 20000;
    anwenden();
    el.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); });
    el.addEventListener('webglcontextrestored', function () { G = null; anwenden(); });
    window.addEventListener('resize', function () { clearTimeout(init.t); init.t = setTimeout(function () { z = null; anwenden(); }, 200); });
    document.addEventListener('visibilitychange', anwenden);
  }

  /* Standbilder für die Settings: ein gemeinsamer Renderer im Hintergrund, Ergebnis wird auf die Vorschau kopiert */
  var V = null, vTot = false;
  function standbild(canvas, o, css) {
    var e = pruef(o), px = Math.max(10, Math.round(css * Math.max(1, Math.min(2, window.devicePixelRatio || 1))));
    if (!V && !vTot) { try { V = glRenderer(document.createElement('canvas')); } catch (x) { console.warn(x); } if (!V) vTot = true; }
    if (V && V.verloren()) V = glRenderer(document.createElement('canvas'));
    if (V) { try { V.waehle(e.stil); if (!V.bereit()) { setTimeout(function () { if (canvas.isConnected) standbild(canvas, o, css); }, 30); return; } } catch (x) { console.warn(x); V = null; vTot = true; } }
    if (!V) { bild(zielFuer(canvas, css, e.stil), 2.3, e); return; }
    var gross = Math.min(1600, px < 400 ? px * 2 : px);             // kleine Vorschauen doppelt rechnen und verkleinern
    V.groesse(gross); V.bild(2.3, e);
    canvas.width = canvas.height = px;
    var c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(V.leinwand, 0, 0, px, px);
  }

  window.SynthoraLeiter = {
    setze: function (o) { E = pruef(o); anwenden(); return JSON.parse(JSON.stringify(E)); },
    werte: function () { return JSON.parse(JSON.stringify(E)); },
    standard: function () { return JSON.parse(JSON.stringify(STD)); },
    FARBEN: FARBEN, EFFEKTE: EFFEKTE,
    /* Standbild für Vorschauen (Settings) */
    statisch: function (canvas, o, css) { standbild(canvas, o, css || canvas.clientWidth || 200); },
    probe: function (t) { cancelAnimationFrame(raf); male(t); },          // für Tests: ein bestimmter Zeitpunkt
    zustand: function () { return { an: E.an, laeuft: laeuft, effekt: E.effekt, stil: E.stil, gl: !!G, px: G ? G.px() : z && z.px }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
