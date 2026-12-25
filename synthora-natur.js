/* =====================================================================
   Synthora – lebendige Orchideen auf der Startseite (Canvas)
   ---------------------------------------------------------------------
   * Phalaenopsis-Orchideen nach echten Vorbildern: Sepalen, runde Petalen,
     dreilappige Lippe mit gelbem Kallus und Ranken, Säule, Knospen,
     breite glänzende Blätter, Luftwurzeln
   * Alle Teile werden EINMAL hochauflösend gemalt (Verläufe, Adern, Sprenkel,
     Glitzern, Glanz, Tau) und pro Bild nur noch bewegt -> flüssig
   * Wind: ein Skelett aus Blütenstiel, Blättern und Blütenstielchen biegt sich
   * Wassertropfen: Linse (zeigt den Hintergrund kopfüber), Haften-Gleiten,
     Tropfen an der Spitze, Fallen mit Unschärfe
   * Bienen: fliegen, schweben vor der Blüte, landen auf der Lippe, krabbeln
   Einstellbar: window.SynthoraTropfen / SynthoraBienen / SynthoraWind
     .setze(o) -> bereinigte Werte · .werte() · .standard()
   ===================================================================== */
(function () {
  'use strict';
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===================== EINSTELLUNGEN ===================== */
  var STD = {
    tropfen: { an: true, anzahl: 6, tempo: 1, groesse: 1, haeufigkeit: 1, fallSichtbar: 0.9, verschwimmen: 1.1 },
    bienen: { an: true, anzahl: 3, tempo: 1, groesse: 1, verweilen: 1 },
    wind: { staerke: 1, boeen: true }
  };
  function zahl(v, min, max, std) { v = Number(v); return isFinite(v) ? Math.min(max, Math.max(min, v)) : std; }
  var PRUEF = {
    tropfen: function (o) {
      var s = STD.tropfen;
      return { an: o.an !== false, anzahl: Math.round(zahl(o.anzahl, 1, 12, s.anzahl)), tempo: zahl(o.tempo, 0.3, 2.5, 1), groesse: zahl(o.groesse, 0.6, 1.8, 1),
               haeufigkeit: zahl(o.haeufigkeit, 0.3, 3, 1), fallSichtbar: zahl(o.fallSichtbar, 0.2, 3, s.fallSichtbar), verschwimmen: zahl(o.verschwimmen, 0.2, 3, s.verschwimmen) };
    },
    bienen: function (o) {
      return { an: o.an !== false, anzahl: Math.round(zahl(o.anzahl, 1, 8, 3)), tempo: zahl(o.tempo, 0.4, 2, 1), groesse: zahl(o.groesse, 0.6, 1.6, 1), verweilen: zahl(o.verweilen, 0.3, 3, 1) };
    },
    wind: function (o) { return { staerke: zahl(o.staerke, 0, 2.5, 1), boeen: o.boeen !== false }; }
  };
  var E = { tropfen: Object.assign({}, STD.tropfen), bienen: Object.assign({}, STD.bienen), wind: Object.assign({}, STD.wind) };
  function api(teil, nachher) {
    return {
      setze: function (o) {
        var alt = E[teil];
        E[teil] = PRUEF[teil](Object.assign({}, STD[teil], o || {}));
        if (nachher) nachher(alt, E[teil]);
        return Object.assign({}, E[teil]);
      },
      werte: function () { return Object.assign({}, E[teil]); },
      standard: function () { return Object.assign({}, STD[teil]); }
    };
  }

  /* ===================== HELFER ===================== */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var zufall = Math.random;
  function zw(a, b) { return a + zufall() * (b - a); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function leinwand(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function catmull(pts, n) {                       // glatte Kurve durch Punkte, gleichmäßig abgetastet
    var roh = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (var k = 0; k < 24; k++) {
        var t = k / 24, t2 = t * t, t3 = t2 * t;
        roh.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                  0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    roh.push(pts[pts.length - 1]);
    var len = [0];
    for (var j = 1; j < roh.length; j++) len.push(len[j - 1] + Math.hypot(roh[j][0] - roh[j - 1][0], roh[j][1] - roh[j - 1][1]));
    var ges = len[len.length - 1], out = [], m = 0;
    for (var q = 0; q <= n; q++) {
      var ziel = ges * q / n;
      while (m < len.length - 2 && len[m + 1] < ziel) m++;
      var f = (ziel - len[m]) / ((len[m + 1] - len[m]) || 1);
      out.push([mix(roh[m][0], roh[m + 1][0], f), mix(roh[m][1], roh[m + 1][1], f)]);
    }
    return out;
  }

  /* ===================== SORTEN (Farben nach den Videos) ===================== */
  var SORTEN = {
    magenta: { mitte: '#f6b4e6', grund: '#d1229f', rand: '#b0128a', saum: '#f6a8e6', ader: '#6e0558', sprenkel: 0.45, punkt: '#7a0860',
               lippe: '#a8086f', lippeHell: '#e4479f', seiten: '#7d0758', kallus: '#f6c21a', kallusPunkt: '#d0331c', saeule: '#fff0f4' },
    gefleckt: { mitte: '#e9a6ec', grund: '#c157c9', rand: '#a83fb4', saum: '#e7b9ee', ader: '#7a2a86', sprenkel: 1, punkt: '#6d1470',
                lippe: '#9b1a7f', lippeHell: '#d64fb4', seiten: '#6f1268', kallus: '#f3c629', kallusPunkt: '#c4381d', saeule: '#fbeaf6' },
    weissrosa: { mitte: '#fffafd', grund: '#f8d6f2', rand: '#efb4e4', saum: '#fff4fc', ader: '#c45bbb', sprenkel: 0.05, punkt: '#b0389f',
                 lippe: '#c0188c', lippeHell: '#ea6dbf', seiten: '#8d0e6b', kallus: '#f9c834', kallusPunkt: '#d9452a', saeule: '#ffffff' }
  };

  /* ===================== MALER (einmalig, hochauflösend) ===================== */
  var U = 2;       // Bildpunkte je Entwurfseinheit in den Sprites (wird beim Start festgelegt)

  /* Tau-Perlen auf eine Fläche malen (für Blätter und Blüten) */
  function tauPerlen(ctx, pfad, box, anzahl, rMin, rMax, r) {
    for (var i = 0, tries = 0; i < anzahl && tries < anzahl * 8; tries++) {
      var x = mix(box[0], box[2], r()), y = mix(box[1], box[3], r());
      var P = ctx.getTransform().transformPoint(new DOMPoint(x * U, y * U));
      if (!ctx.isPointInPath(pfad, P.x, P.y)) continue;
      i++;
      var rad = mix(rMin, rMax, Math.pow(r(), 2.2)) * U, X = x * U, Y = y * U;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(X + rad * 0.25, Y + rad * 0.35, rad * 1.02, rad * 0.9, 0, 0, Math.PI * 2); ctx.fill();
      var g = ctx.createRadialGradient(X - rad * 0.2, Y - rad * 0.25, rad * 0.1, X, Y, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.65, 'rgba(255,255,255,0.05)'); g.addColorStop(0.9, 'rgba(0,25,10,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, rad, 0, Math.PI * 2); ctx.fill();
      var c = ctx.createRadialGradient(X + rad * 0.3, Y + rad * 0.45, 0, X + rad * 0.3, Y + rad * 0.45, rad * 0.7);
      c.addColorStop(0, 'rgba(255,255,255,0.45)'); c.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X, Y, rad * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.ellipse(X - rad * 0.38, Y - rad * 0.4, rad * 0.26, rad * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(X + rad * 0.35, Y + rad * 0.2, rad * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /* Blütenblatt (Petale/Sepale): Basis (0,0), Spitze bei (0,-len); in Sprite-Koordinaten gemalt */
  function blattPfad(len, breite, basis, spitz) {
    // schmaler Ansatz -> breiteste Stelle bei ~55 % -> runde (Petale) bzw. leicht spitze (Sepale) Spitze
    var p = new Path2D(), b = breite / 2 * U, k = basis / 2 * U, L = len * U, w = 0.5 + spitz * 0.05;
    p.moveTo(-k, 0);
    p.bezierCurveTo(-k - b * 0.25, -L * 0.12, -b, -L * (w - 0.22), -b, -L * w);
    p.bezierCurveTo(-b, -L * (w + 0.3), -b * (0.55 - spitz * 0.45), -L, 0, -L);
    p.bezierCurveTo(b * (0.55 - spitz * 0.45), -L, b, -L * (w + 0.3), b, -L * w);
    p.bezierCurveTo(b, -L * (w - 0.22), k + b * 0.25, -L * 0.12, k, 0);
    p.closePath();
    return p;
  }
  function maleBlatt(ctx, len, breite, basis, spitz, sorte, r, tau, dunkler) {
    var S = sorte, p = blattPfad(len, breite, basis, spitz);
    ctx.save();
    ctx.shadowColor = 'rgba(20,0,20,0.45)'; ctx.shadowBlur = 5 * U; ctx.shadowOffsetY = 1.5 * U;
    ctx.fillStyle = S.grund; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    // Grundverlauf: hell an der Basis -> satt -> leicht dunkler Rand
    var g = ctx.createRadialGradient(0, 0, len * 0.05 * U, 0, -len * 0.45 * U, len * 0.75 * U);
    g.addColorStop(0, S.mitte); g.addColorStop(0.38, S.grund); g.addColorStop(0.85, S.rand); g.addColorStop(1, S.saum);
    ctx.fillStyle = g; ctx.fillRect(-breite * U, -len * 1.1 * U, breite * 2 * U, len * 1.2 * U);
    // Wölbung: eine Seite schattig, die andere im Licht
    var w = ctx.createLinearGradient(-breite * 0.6 * U, 0, breite * 0.6 * U, 0);
    w.addColorStop(0, 'rgba(255,255,255,0.10)'); w.addColorStop(0.45, 'rgba(255,255,255,0)'); w.addColorStop(1, 'rgba(60,0,50,' + (0.22 + dunkler) + ')');
    ctx.fillStyle = w; ctx.fillRect(-breite * U, -len * 1.1 * U, breite * 2 * U, len * 1.2 * U);
    // Schatten an der Basis (dort wölbt sich das Blatt nach hinten)
    var ao = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 0.42 * U);
    ao.addColorStop(0, 'rgba(70,0,55,0.35)'); ao.addColorStop(1, 'rgba(70,0,55,0)');
    ctx.fillStyle = ao; ctx.fillRect(-breite * U, -len * 0.5 * U, breite * 2 * U, len * 0.6 * U);
    // Adern: viele feine Längsadern, fächerförmig von der Basis, dazu ein zartes Netz aus Queradern
    var n = Math.round(breite * 0.7), adern = [];
    ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var u = (i + 0.5) / n * 2 - 1, ex = u * breite * 0.5 * (1 + 0.06 * (r() - 0.5)), ey = -len * (0.97 - Math.pow(Math.abs(u), 1.6) * 0.3);
      var kx = ex * 0.62 + (r() - 0.5) * 2.5, ky = ey * 0.48;
      adern.push([u * basis * 0.32, kx, ky, ex, ey]);
      var ad = ctx.createLinearGradient(0, 0, ex * U, ey * U);
      ad.addColorStop(0, rgba(S.ader, 0.6)); ad.addColorStop(0.5, rgba(S.ader, 0.34)); ad.addColorStop(1, rgba(S.ader, 0.08));
      ctx.strokeStyle = ad; ctx.lineWidth = (0.3 + r() * 0.25) * U;
      ctx.beginPath(); ctx.moveTo(u * basis * 0.32 * U, 0); ctx.quadraticCurveTo(kx * U, ky * U, ex * U, ey * U); ctx.stroke();
    }
    function aderPunkt(a, t) { var m = 1 - t; return [m * m * a[0] + 2 * m * t * a[1] + t * t * a[3], 2 * m * t * a[2] + t * t * a[4]]; }
    ctx.lineWidth = 0.22 * U;
    for (var j = 0; j < adern.length - 1; j++) {
      for (var z = 0; z < 4; z++) {
        if (r() < 0.35) continue;
        var t1 = 0.18 + r() * 0.65, A = aderPunkt(adern[j], t1), B = aderPunkt(adern[j + 1], t1 + (r() - 0.5) * 0.08);
        ctx.strokeStyle = rgba(S.ader, 0.16 * (1 - t1) + 0.05);
        ctx.beginPath(); ctx.moveTo(A[0] * U, A[1] * U); ctx.lineTo(B[0] * U, B[1] * U); ctx.stroke();
      }
    }
    // Sprenkel: dicht an der Basis, entlang der Adern, nach außen seltener
    var sp = Math.round(S.sprenkel * len * breite * 0.09);
    for (var s = 0; s < sp; s++) {
      var ader = adern[Math.floor(r() * adern.length)], q = aderPunkt(ader, Math.pow(r(), 1.7) * 0.8);
      var a = Math.atan2(q[0], -q[1]), x = q[0] + (r() - 0.5) * 1.6, y = q[1] + (r() - 0.5) * 1.6;
      ctx.fillStyle = rgba(S.punkt, 0.35 + r() * 0.45);
      ctx.beginPath(); ctx.ellipse(x * U, y * U, (0.3 + r() * 0.6) * U, (0.25 + r() * 0.45) * U, a, 0, Math.PI * 2); ctx.fill();
    }
    // Glitzern („Diamantstaub“ der Blütenoberfläche)
    for (var q = 0; q < len * breite * 0.07; q++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + r() * 0.22) + ')';
      ctx.fillRect((r() - 0.5) * breite * U, -r() * len * U, 0.5 * U, 0.5 * U);
    }
    // Durchscheinen (Gegenlicht) und heller Saum
    var l = ctx.createRadialGradient(0, -len * 0.55 * U, 0, 0, -len * 0.55 * U, len * 0.55 * U);
    l.addColorStop(0, 'rgba(255,210,250,0.16)'); l.addColorStop(1, 'rgba(255,210,250,0)');
    ctx.fillStyle = l; ctx.fillRect(-breite * U, -len * 1.1 * U, breite * 2 * U, len * 1.2 * U);
    // weiche Kante: Licht von oben links streift den Rand, keine Kontur
    var kante = ctx.createLinearGradient(-breite * 0.5 * U, -len * U, breite * 0.5 * U, 0);
    kante.addColorStop(0, 'rgba(255,235,252,0.55)'); kante.addColorStop(0.5, 'rgba(255,235,252,0.12)'); kante.addColorStop(1, 'rgba(90,0,70,0.25)');
    ctx.strokeStyle = kante; ctx.lineWidth = 1.6 * U; ctx.filter = 'blur(' + (0.6 * U) + 'px)'; ctx.stroke(p); ctx.filter = 'none';
    ctx.restore();
    if (tau) tauPerlen(ctx, p, [-breite / 2, -len, breite / 2, 0], Math.round(len * breite * 0.004 * tau), 0.5, 1.8, r);
  }

  /* Komplette Blüte als Sprite. Mittelpunkt = Säulenbasis. */
  function maleBluete(s, sorte, seed, tau) {
    var r = rng(seed), S = SORTEN[sorte];
    var R = s * 1.25, c = leinwand(R * 2 * U, R * 2 * U), ctx = c.getContext('2d');
    ctx.translate(R * U, R * U * 0.98);
    function teil(winkel, fn) { ctx.save(); ctx.rotate(winkel); fn(); ctx.restore(); }
    // seitliche Sepalen (hinten, nach unten), obere Sepale
    teil(Math.PI * 0.80, function () { maleBlatt(ctx, s * 0.92, s * 0.5, s * 0.14, 0.45, S, r, tau, 0.12); });
    teil(-Math.PI * 0.80, function () { maleBlatt(ctx, s * 0.92, s * 0.5, s * 0.14, 0.45, S, r, tau, 0.12); });
    teil(0.02, function () { maleBlatt(ctx, s * 1.06, s * 0.62, s * 0.15, 0.25, S, r, tau, 0.05); });
    // große, runde Petalen links und rechts
    teil(-Math.PI * 0.45, function () { maleBlatt(ctx, s * 1.0, s * 1.15, s * 0.1, 0, S, r, tau, 0); });
    teil(Math.PI * 0.45, function () { maleBlatt(ctx, s * 1.0, s * 1.15, s * 0.1, 0, S, r, tau, 0.08); });
    maleLippe(ctx, s, S, r);
    maleSaeule(ctx, s, S);
    return { c: c, ox: R, oy: R * 0.98 };
  }
  function maleLippe(ctx, s, S, r) {
    var u = U;
    // Seitenlappen: hochgewölbt, dunkel mit Streifen
    [-1, 1].forEach(function (seite) {
      var p = new Path2D();
      p.moveTo(seite * s * 0.05 * u, s * 0.08 * u);
      p.bezierCurveTo(seite * s * 0.32 * u, s * 0.12 * u, seite * s * 0.36 * u, -s * 0.12 * u, seite * s * 0.2 * u, -s * 0.2 * u);
      p.bezierCurveTo(seite * s * 0.12 * u, -s * 0.12 * u, seite * s * 0.08 * u, 0, seite * s * 0.04 * u, s * 0.05 * u);
      p.closePath();
      ctx.save();
      ctx.shadowColor = 'rgba(30,0,20,0.5)'; ctx.shadowBlur = 3 * u;
      var g = ctx.createLinearGradient(seite * s * 0.05 * u, s * 0.1 * u, seite * s * 0.3 * u, -s * 0.2 * u);
      g.addColorStop(0, '#fdeef0'); g.addColorStop(0.5, '#f3c6dc'); g.addColorStop(1, S.lippeHell);
      ctx.fillStyle = g; ctx.fill(p);
      ctx.restore();
      ctx.save(); ctx.clip(p);
      for (var i = 0; i < 8; i++) {
        ctx.strokeStyle = rgba(S.seiten, 0.55 + r() * 0.3); ctx.lineWidth = (0.6 + r() * 0.4) * u;
        ctx.beginPath(); ctx.moveTo(seite * s * 0.06 * u, s * (0.06 - i * 0.02) * u);
        ctx.quadraticCurveTo(seite * s * 0.22 * u, s * (0.02 - i * 0.03) * u, seite * s * (0.24 + i * 0.01) * u, -s * (0.05 + i * 0.022) * u); ctx.stroke();
      }
      var rs = ctx.createLinearGradient(seite * s * 0.3 * u, 0, seite * s * 0.04 * u, 0);   // Schatten an der Innenseite
      rs.addColorStop(0, 'rgba(60,0,40,0)'); rs.addColorStop(1, 'rgba(60,0,40,0.35)');
      ctx.fillStyle = rs; ctx.fill(p);
      ctx.restore();
    });
    // Mittellappen: pfeilförmig nach unten, mit zwei Ranken an der Spitze
    var m = new Path2D();
    m.moveTo(-s * 0.08 * u, s * 0.1 * u);
    m.bezierCurveTo(-s * 0.26 * u, s * 0.2 * u, -s * 0.2 * u, s * 0.42 * u, 0, s * 0.56 * u);
    m.bezierCurveTo(s * 0.2 * u, s * 0.42 * u, s * 0.26 * u, s * 0.2 * u, s * 0.08 * u, s * 0.1 * u);
    m.closePath();
    ctx.save();
    ctx.shadowColor = 'rgba(30,0,20,0.55)'; ctx.shadowBlur = 4 * u; ctx.shadowOffsetY = 1 * u;
    var g = ctx.createLinearGradient(0, s * 0.1 * u, 0, s * 0.56 * u);
    g.addColorStop(0, S.lippeHell); g.addColorStop(0.45, S.lippe); g.addColorStop(1, S.seiten);
    ctx.fillStyle = g; ctx.fill(m);
    ctx.restore();
    ctx.save(); ctx.clip(m);
    for (var i = 0; i < 9; i++) {
      ctx.strokeStyle = rgba(S.seiten, 0.35); ctx.lineWidth = 0.45 * u;
      var x = (i / 8 - 0.5) * s * 0.3;
      ctx.beginPath(); ctx.moveTo(x * 0.3 * u, s * 0.12 * u); ctx.quadraticCurveTo(x * u, s * 0.3 * u, x * 0.2 * u, s * 0.52 * u); ctx.stroke();
    }
    var gl = ctx.createLinearGradient(-s * 0.2 * u, 0, s * 0.2 * u, 0);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.35, 'rgba(255,255,255,0.18)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(-s * 0.3 * u, 0, s * 0.6 * u, s * 0.6 * u);
    ctx.restore();
    [-1, 1].forEach(function (seite) {
      ctx.strokeStyle = S.lippe; ctx.lineWidth = 1.1 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(seite * s * 0.02 * u, s * 0.53 * u);
      ctx.bezierCurveTo(seite * s * 0.12 * u, s * 0.64 * u, seite * s * 0.2 * u, s * 0.6 * u, seite * s * 0.18 * u, s * 0.52 * u); ctx.stroke();
    });
    // Kallus: gelb, zweihöckrig, mit roten Punkten
    var k = new Path2D();
    k.moveTo(-s * 0.1 * u, s * 0.13 * u);
    k.bezierCurveTo(-s * 0.13 * u, s * 0.02 * u, -s * 0.06 * u, -s * 0.02 * u, -s * 0.02 * u, s * 0.04 * u);
    k.lineTo(s * 0.02 * u, s * 0.04 * u);
    k.bezierCurveTo(s * 0.06 * u, -s * 0.02 * u, s * 0.13 * u, s * 0.02 * u, s * 0.1 * u, s * 0.13 * u);
    k.quadraticCurveTo(0, s * 0.2 * u, -s * 0.1 * u, s * 0.13 * u);
    ctx.save();
    ctx.shadowColor = 'rgba(80,20,0,0.5)'; ctx.shadowBlur = 2 * u;
    var kg = ctx.createRadialGradient(0, s * 0.05 * u, 0, 0, s * 0.08 * u, s * 0.13 * u);
    kg.addColorStop(0, '#fff3a6'); kg.addColorStop(0.5, S.kallus); kg.addColorStop(1, '#d98c0a');
    ctx.fillStyle = kg; ctx.fill(k);
    ctx.restore();
    ctx.save(); ctx.clip(k);
    for (var q = 0; q < 26; q++) {
      ctx.fillStyle = rgba(S.kallusPunkt, 0.5 + r() * 0.4);
      ctx.beginPath(); ctx.arc((r() - 0.5) * s * 0.2 * u, (0.03 + r() * 0.13) * s * u, (0.35 + r() * 0.5) * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function maleSaeule(ctx, s, S) {
    var u = U;
    ctx.save();
    ctx.shadowColor = 'rgba(60,0,40,0.55)'; ctx.shadowBlur = 3.5 * u; ctx.shadowOffsetY = 1.5 * u;
    var p = new Path2D();
    p.moveTo(-s * 0.05 * u, s * 0.04 * u);
    p.bezierCurveTo(-s * 0.075 * u, -s * 0.06 * u, -s * 0.05 * u, -s * 0.15 * u, 0, -s * 0.16 * u);
    p.bezierCurveTo(s * 0.05 * u, -s * 0.15 * u, s * 0.075 * u, -s * 0.06 * u, s * 0.05 * u, s * 0.04 * u);
    p.closePath();
    var g = ctx.createLinearGradient(-s * 0.05 * u, 0, s * 0.06 * u, 0);
    g.addColorStop(0, '#e6a9cf'); g.addColorStop(0.4, S.saeule); g.addColorStop(1, '#d58fbd');
    ctx.fillStyle = g; ctx.fill(p);
    ctx.restore();
    // Antherenkappe mit Glanzpunkt
    var a = ctx.createRadialGradient(-s * 0.012 * u, -s * 0.125 * u, 0, 0, -s * 0.11 * u, s * 0.045 * u);
    a.addColorStop(0, '#ffffff'); a.addColorStop(0.55, '#fbe3ef'); a.addColorStop(1, 'rgba(214,140,185,0.95)');
    ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(0, -s * 0.11 * u, s * 0.04 * u, s * 0.035 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,20,80,0.5)';          // Narbenhöhle unter der Kappe
    ctx.beginPath(); ctx.ellipse(0, -s * 0.045 * u, s * 0.022 * u, s * 0.016 * u, 0, 0, Math.PI * 2); ctx.fill();
  }

  /* Knospe: rundlich, grün an der Basis, zur Spitze rosa/violett */
  function maleKnospe(s, sorte, offen) {
    var S = SORTEN[sorte], c = leinwand(s * 2.4 * U, s * 2.6 * U), ctx = c.getContext('2d'), u = U;
    ctx.translate(s * 1.2 * u, s * 2.2 * u);
    var p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(-s * 0.95 * u, -s * 0.3 * u, -s * 0.8 * u, -s * 1.7 * u, 0, -s * 1.9 * u);
    p.bezierCurveTo(s * 0.8 * u, -s * 1.7 * u, s * 0.95 * u, -s * 0.3 * u, 0, 0);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 3 * u;
    var g = ctx.createLinearGradient(0, 0, 0, -s * 1.9 * u);
    g.addColorStop(0, '#5f7f2c'); g.addColorStop(0.35, offen ? '#c879b8' : '#8f8a3f'); g.addColorStop(1, offen ? S.grund : '#b35d9c');
    ctx.fillStyle = g; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    var gl = ctx.createRadialGradient(-s * 0.3 * u, -s * 1.15 * u, 0, -s * 0.3 * u, -s * 1.15 * u, s * 0.8 * u);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(-s * u, -2 * s * u, 2 * s * u, 2 * s * u);
    ctx.strokeStyle = 'rgba(60,20,40,0.35)'; ctx.lineWidth = 0.6 * u;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.2 * u); ctx.quadraticCurveTo(s * 0.25 * u, -s * 1.0 * u, 0, -s * 1.85 * u); ctx.stroke();
    ctx.restore();
    return { c: c, ox: s * 1.2, oy: s * 2.2 };
  }

  /* Laubblatt: breit, dick, glänzend, Mittelrinne. Basis (0,0) -> Spitze (len, biegung) */
  function laubPfad(len, breite, biegung) {
    var p = new Path2D(), b = breite / 2;
    function y(x, seite) { return biegung * Math.pow(x / len, 2) + seite; }
    p.moveTo(0, y(0, -b * 0.25) * U);
    p.bezierCurveTo(len * 0.18 * U, y(len * 0.18, -b * 0.95) * U, len * 0.62 * U, y(len * 0.62, -b * 1.05) * U, len * 0.9 * U, y(len * 0.9, -b * 0.55) * U);
    p.quadraticCurveTo(len * 1.03 * U, y(len, 0) * U, len * 0.9 * U, y(len * 0.9, b * 0.55) * U);
    p.bezierCurveTo(len * 0.62 * U, y(len * 0.62, b * 1.05) * U, len * 0.18 * U, y(len * 0.18, b * 0.95) * U, 0, y(0, b * 0.25) * U);
    p.closePath();
    return p;
  }
  function maleLaub(len, breite, biegung, seed, tau, licht) {
    var r = rng(seed), rand = breite * 0.8 + Math.abs(biegung);
    var c = leinwand((len * 1.06 + 8) * U, (rand * 2 + 8) * U), ctx = c.getContext('2d');
    ctx.translate(4 * U, (rand + 4) * U);
    var p = laubPfad(len, breite, biegung);
    ctx.save();
    ctx.shadowColor = 'rgba(0,10,5,0.55)'; ctx.shadowBlur = 6 * U; ctx.shadowOffsetY = 2 * U;
    ctx.fillStyle = '#2e6a22'; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    // Länge: Basis heller/gelblich, Mitte satt, Spitze etwas dunkler
    var g = ctx.createLinearGradient(0, 0, len * U, 0);
    g.addColorStop(0, '#6f9c3c'); g.addColorStop(0.25, '#3f7f2a'); g.addColorStop(0.7, '#2f6a22'); g.addColorStop(1, '#2a5c1f');
    ctx.fillStyle = g; ctx.fillRect(0, -rand * U, len * 1.1 * U, rand * 2 * U);
    // Breite: Mittelrinne dunkel, Ränder leicht heller (Wölbung)
    var n = 26;
    for (var i = 0; i <= n; i++) {
      var x = len * i / n, yb = biegung * Math.pow(x / len, 2);
      var q = ctx.createLinearGradient(0, (yb - breite * 0.55) * U, 0, (yb + breite * 0.55) * U);
      q.addColorStop(0, 'rgba(160,200,110,0.22)'); q.addColorStop(0.42, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(10,40,10,0.45)');
      q.addColorStop(0.58, 'rgba(0,0,0,0.05)'); q.addColorStop(1, 'rgba(0,20,5,0.35)');
      ctx.fillStyle = q; ctx.fillRect(x * U, (yb - breite) * U, (len / n + 0.6) * U, breite * 2 * U);
    }
    // feine Längsadern
    ctx.lineWidth = 0.35 * U;
    for (var v = -6; v <= 6; v++) {
      if (!v) continue;
      ctx.strokeStyle = 'rgba(200,235,160,' + (0.05 + r() * 0.05) + ')';
      ctx.beginPath();
      for (var t = 0; t <= 1.001; t += 0.05) {
        var X = len * t, Y = biegung * t * t + v / 7 * breite * 0.48 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.95 + 0.15);
        if (t === 0) ctx.moveTo(X * U, Y * U); else ctx.lineTo(X * U, Y * U);
      }
      ctx.stroke();
    }
    // Mittelrippe als feine helle Linie
    ctx.strokeStyle = 'rgba(190,225,140,0.25)'; ctx.lineWidth = 0.7 * U;
    ctx.beginPath(); for (var m = 0; m <= 1.001; m += 0.05) { var mx = len * m * 0.97; ctx[m ? 'lineTo' : 'moveTo'](mx * U, (biegung * m * m + 0.6) * U); } ctx.stroke();
    // Glanzband (wachsige Oberfläche) – breit und weich, dazu ein scharfer Lichtreflex
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var h = 0; h < 18; h++) {
      var t1 = 0.12 + h * 0.045, X1 = len * t1, Y1 = biegung * t1 * t1 - breite * (0.2 + 0.05 * Math.sin(h));
      var hg = ctx.createRadialGradient(X1 * U, Y1 * U, 0, X1 * U, Y1 * U, breite * 0.33 * U);
      hg.addColorStop(0, 'rgba(210,245,190,' + (0.08 * licht) + ')'); hg.addColorStop(1, 'rgba(210,245,190,0)');
      ctx.fillStyle = hg; ctx.fillRect((X1 - breite) * U, (Y1 - breite) * U, breite * 2 * U, breite * 2 * U);
    }
    ctx.strokeStyle = 'rgba(235,255,225,' + (0.16 * licht) + ')'; ctx.lineWidth = breite * 0.12 * U; ctx.lineCap = 'round';
    ctx.filter = 'blur(' + (breite * 0.06 * U) + 'px)';
    ctx.beginPath();
    for (var e = 0.18; e <= 0.86; e += 0.04) ctx[e === 0.18 ? 'moveTo' : 'lineTo'](len * e * U, (biegung * e * e - breite * (0.2 + 0.06 * Math.sin(e * 9))) * U);
    ctx.stroke();
    ctx.filter = 'none';
    ctx.restore();
    // ein Hauch Randlicht in den Farben der Seite (Cyan) – verbindet Natur und Design
    ctx.strokeStyle = 'rgba(120,220,240,0.07)'; ctx.lineWidth = 2 * U; ctx.stroke(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    ctx.strokeStyle = 'rgba(190,230,150,0.35)'; ctx.lineWidth = 0.8 * U; ctx.stroke(p);
    ctx.restore();
    if (tau) tauPerlen(ctx, p, [0, -rand, len, rand], Math.round(len * breite * 0.0035 * tau), 0.6, 2.6, r);
    return { c: c, ox: 4, oy: rand + 4, pfad: p };
  }

  /* ===================== PFLANZEN (Aufbau nach Vorbild) ===================== */
  /* Entwurfsboxen wie bisher: 'or' oben rechts (hängend), 'ur' unten rechts, 'ul' unten links */
  var GRUPPEN = [
    { id: 'or', w: 420, h: 640, sorte: 'magenta', seed: 11, haengend: true,
      basis: [405, -14],
      blaetter: [{ w: 118, L: 190, B: 60, h: 26 }, { w: 142, L: 210, B: 64, h: 34, vorne: true }, { w: 166, L: 170, B: 56, h: 24 }, { w: 98, L: 140, B: 48, h: 16, vorne: true }],
      wurzeln: [[[400, 0], [415, 90], [400, 170], [420, 260]], [[392, 4], [372, 70], [384, 140]]],
      rispen: [{ pts: [[392, 6], [330, 34], [276, 96], [256, 190], [262, 290], [250, 390], [256, 490], [246, 586]],
                 blueten: [[0.3, 46, -0.15], [0.42, 50, 0.12], [0.53, 46, -0.1], [0.63, 43, 0.14], [0.73, 40, -0.12], [0.82, 36, 0.1]],
                 knospen: [[0.9, 9, 1], [0.95, 7, 0], [0.99, 5, 0]], biegung: 0.32 }] },
    { id: 'ur', w: 400, h: 460, sorte: 'gefleckt', seed: 23,
      basis: [338, 482],
      blaetter: [{ w: -168, L: 210, B: 66, h: 30, vorne: true }, { w: -146, L: 190, B: 60, h: 26 }, { w: -32, L: 170, B: 58, h: 30 }, { w: -12, L: 150, B: 52, h: 22, vorne: true }],
      wurzeln: [[[330, 470], [286, 440], [250, 462]]],
      rispen: [{ pts: [[330, 468], [322, 400], [306, 336], [276, 280], [228, 244], [172, 230], [116, 238], [72, 256]],
                 blueten: [[0.46, 42, 0.1], [0.6, 44, -0.08], [0.74, 40, 0.12], [0.87, 36, -0.1]],
                 knospen: [[0.91, 9, 1], [0.96, 7, 0], [1, 5, 0]], biegung: 0.22 }] },
    { id: 'ul', w: 380, h: 560, sorte: 'weissrosa', seed: 37,
      basis: [44, 584],
      blaetter: [{ w: -14, L: 220, B: 66, h: 34, vorne: true }, { w: -38, L: 200, B: 62, h: 30 }, { w: -170, L: 160, B: 56, h: 22 }, { w: -150, L: 130, B: 48, h: 16, vorne: true }],
      wurzeln: [[[50, 572], [96, 540], [130, 566]], [[40, 576], [8, 540], [-6, 560]]],
      rispen: [{ pts: [[60, 566], [84, 480], [104, 404], [114, 336], [110, 276], [92, 230], [62, 200], [24, 188]],
                 blueten: [[0.5, 42, -0.12], [0.63, 44, 0.08], [0.76, 40, -0.1], [0.88, 36, 0.12]],
                 knospen: [[0.89, 9, 1], [0.95, 7, 0], [1, 5, 0]], biegung: 0.22 },
               { pts: [[40, 566], [30, 470], [36, 390], [52, 330]],
                 blueten: [[0.82, 34, -0.2]], knospen: [[0.94, 7, 0], [1, 5, 0]], biegung: 0.2 }] }
  ];

  /* Bildschirmposition der Boxen (wie die frühere CSS-Anordnung) */
  function boxen(W, H) {
    var klein = W <= 600, mittel = W <= 960;
    function hoehe(id) {
      if (klein) return { or: 0.42 * H, ur: 0.22 * H, ul: 0.27 * H }[id];
      if (mittel) return { or: Math.min(0.62 * H, 520), ur: Math.min(0.38 * H, 340), ul: Math.min(0.46 * H, 400) }[id];
      return { or: Math.min(0.86 * H, 760), ur: Math.min(0.52 * H, 470), ul: Math.min(0.64 * H, 560) }[id];
    }
    var deckkraft = klein ? 0.55 : mittel ? 0.85 : 1;
    return GRUPPEN.map(function (g) {
      var h = hoehe(g.id), s = h / g.h, w = g.w * s;
      var x = g.id === 'ul' ? -6 : W - w + (g.id === 'or' ? (klein ? 40 : 10) : 6);
      var y = g.id === 'or' ? 0 : H - h + 6;
      return { x: x, y: y, s: s, alpha: deckkraft };
    });
  }

  /* ===================== WIND ===================== */
  var boeen = [], naechsteBoe = 4;
  function windBei(t, x) {
    var st = E.wind.staerke * (ruhig ? 0.3 : 1);
    if (!st) return 0;
    var tl = t - x / 650;
    var w = 0.42 * Math.sin(tl * 0.37 + 1.3) + 0.22 * Math.sin(tl * 0.91 + 0.4) + 0.12 * Math.sin(tl * 1.73 + 2.1) + 0.18;
    if (E.wind.boeen) {
      for (var i = 0; i < boeen.length; i++) {
        var b = boeen[i], d = tl - b.t;
        if (d > 0 && d < b.dauer) w += b.a * Math.sin(Math.PI * Math.pow(d / b.dauer, 0.6));
      }
    }
    return w * st;
  }
  function flattern(t, ph, w) { return Math.abs(w) * 0.05 * (Math.sin(t * 5.3 + ph) + 0.5 * Math.sin(t * 8.9 + ph * 1.7)); }
  function boeenPflegen(t) {
    if (t > naechsteBoe) { boeen.push({ t: t, dauer: zw(2.5, 4.5), a: zw(0.5, 1.15) }); naechsteBoe = t + zw(6, 15); }
    boeen = boeen.filter(function (b) { return t - b.t < b.dauer + 3; });
  }

  /* ===================== AUFBAU ===================== */
  var canvas, ctx, lupe, lupeCtx, dpr = 1, W = 0, H = 0, pflanzen = [], fertig = false;

  function aufbauen() {
    var tau = E.tropfen.an ? 1 : 0;
    var b = boxen(W, H);
    var maxS = Math.max.apply(null, b.map(function (x) { return x.s; }));
    U = Math.min(4, Math.max(1.2, maxS * dpr * 1.15));      // Sprite-Auflösung passend zur Anzeige (scharf, nicht verschwenderisch)
    pflanzen = GRUPPEN.map(function (g, gi) {
      var r = rng(g.seed);
      var p = { g: g, box: b[gi], blaetter: [], rispen: [], wurzeln: g.wurzeln };
      g.blaetter.forEach(function (bl, i) {
        var a = bl.w * Math.PI / 180;
        var bieg = bl.h * (Math.cos(a) >= 0 ? 1 : -1) * (g.haengend ? 0.6 : 1);
        var sp = maleLaub(bl.L, bl.B, bieg, g.seed * 31 + i, tau, 1);
        p.blaetter.push({ sp: sp, a: a, L: bl.L, B: bl.B, bieg: bieg, vorne: !!bl.vorne, ph: r() * 6.28, steif: 0.035 + r() * 0.02 });
      });
      g.rispen.forEach(function (rs, ri) {
        var pts = catmull(rs.pts, 46), seg = [];
        for (var i = 0; i < pts.length - 1; i++) seg.push({ l: Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), a: Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) });
        var rispe = { pts: pts, seg: seg, biegung: rs.biegung, blueten: [], knospen: [], ph: r() * 6.28, akt: pts.map(function (q) { return q.slice(); }), wink: seg.map(function (s) { return s.a; }) };
        rs.blueten.forEach(function (bd, bi) {
          var sorte = g.sorte;
          rispe.blueten.push({ t: bd[0], s: bd[1], dreh: bd[2], sp: maleBluete(bd[1], sorte, g.seed * 97 + ri * 13 + bi, tau ? 0.7 : 0),
                               gier: 0.84 + r() * 0.16, seite: bi % 2 ? 1 : -1, ph: r() * 6.28, sorte: sorte, s0: bd[1] });
        });
        rs.knospen.forEach(function (kd, ki) { rispe.knospen.push({ t: kd[0], s: kd[1], sp: maleKnospe(kd[1], g.sorte, !!kd[2]), ph: r() * 6.28, seite: ki % 2 ? 1 : -1 }); });
        p.rispen.push(rispe);
      });
      return p;
    });
    fertig = true;
  }

  /* ===================== POSE PRO BILD ===================== */
  function inBild(p, x, y) { return [(p.box.x + x * p.box.s) * dpr, (p.box.y + y * p.box.s) * dpr]; }

  function pose(t) {
    pflanzen.forEach(function (p) {
      var bx = p.box.x + p.g.basis[0] * p.box.s;
      p.blaetter.forEach(function (bl) {
        var w = windBei(t, bx);
        bl.akt = bl.a + bl.steif * (-Math.sin(bl.a)) * w * 1.4 + flattern(t, bl.ph, w) * 0.35 + (E.wind.staerke ? 0.004 * Math.sin(t * 0.8 + bl.ph) : 0);
      });
      p.rispen.forEach(function (rs) {
        var n = rs.seg.length, x = rs.pts[0][0], y = rs.pts[0][1];
        rs.akt[0] = [x, y];
        for (var i = 0; i < n; i++) {
          var f = Math.pow((i + 1) / n, 1.35), xs = p.box.x + x * p.box.s;
          var w = windBei(t - i * 0.025, xs), a0 = rs.seg[i].a;
          var d = rs.biegung * f * (-Math.sin(a0)) * w + flattern(t - i * 0.03, rs.ph, w) * f * 0.25;
          var a = a0 + d;
          rs.wink[i] = a;
          x += Math.cos(a) * rs.seg[i].l; y += Math.sin(a) * rs.seg[i].l;
          rs.akt[i + 1] = [x, y];
        }
        rs.blueten.forEach(function (b) { bluetenPose(p, rs, b, t, b.s * 0.42, false); });
        rs.knospen.forEach(function (k) { bluetenPose(p, rs, k, t, k.s * 0.6, true); });
      });
    });
  }
  function rispenPunkt(rs, t) {
    var x = t * (rs.akt.length - 1), i = Math.min(rs.akt.length - 2, Math.floor(x)), f = x - i;
    return { p: [mix(rs.akt[i][0], rs.akt[i + 1][0], f), mix(rs.akt[i][1], rs.akt[i + 1][1], f)], a: rs.wink[Math.min(rs.wink.length - 1, i)] };
  }
  function bluetenPose(p, rs, b, t, stiel, knospe) {
    var q = rispenPunkt(rs, b.t);
    // Blütenstielchen hängt unter dem Bogen (bzw. zur Seite bei der hängenden Rispe)
    var unten = Math.cos(q.a) >= 0 ? 1 : -1;
    var na = q.a + unten * Math.PI / 2 * (knospe ? 0.55 : 0.85) + b.seite * 0.25;
    var w = windBei(t, p.box.x + q.p[0] * p.box.s);
    var schw = (-Math.sin(na)) * w * 0.12 + flattern(t, b.ph, w) * 0.8 + (E.wind.staerke ? 0.012 * Math.sin(t * 1.3 + b.ph) : 0);
    na += schw;
    b.stiel0 = q.p;
    b.pos = [q.p[0] + Math.cos(na) * stiel, q.p[1] + Math.sin(na) * stiel];
    b.rot = knospe ? na + Math.PI / 2 - Math.PI : (b.dreh || 0) + schw * 1.6;
  }

  /* ===================== ZEICHNEN ===================== */
  function sprite(sp, p, x, y, rot, sx, sy) {
    var k = p.box.s * dpr, xy = inBild(p, x, y), c = Math.cos(rot), s = Math.sin(rot);
    ctx.setTransform(k * c * sx, k * s * sx, -k * s * sy, k * c * sy, xy[0], xy[1]);
    ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.c.width / U, sp.c.height / U);
  }
  function rispeZeichnen(p, rs) {
    var k = p.box.s * dpr;
    ctx.setTransform(k, 0, 0, k, p.box.x * dpr, p.box.y * dpr);
    var a = rs.akt, n = a.length;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Stiel: dunkel grün-violett, zur Spitze dünner, mit Glanzlinie
    for (var i = 0; i < n - 1; i++) {
      var f = i / (n - 1);
      ctx.strokeStyle = 'rgb(' + Math.round(mix(58, 92, f)) + ',' + Math.round(mix(64, 58, f)) + ',' + Math.round(mix(44, 70, f)) + ')';
      ctx.lineWidth = mix(4.4, 1.8, f);
      ctx.beginPath(); ctx.moveTo(a[i][0], a[i][1]); ctx.lineTo(a[i + 1][0], a[i + 1][1]); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,240,200,0.16)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(a[0][0] - 1, a[0][1]); for (var j = 1; j < n; j++) ctx.lineTo(a[j][0] - 1, a[j][1]); ctx.stroke();
    // Knoten mit kleinen Hochblättern
    for (var q = 6; q < n * 0.5; q += 7) {
      var ang = rs.wink[q];
      ctx.fillStyle = 'rgba(96,84,60,0.95)';
      ctx.beginPath(); ctx.moveTo(a[q][0], a[q][1]);
      ctx.lineTo(a[q][0] + Math.cos(ang + 0.6) * 6, a[q][1] + Math.sin(ang + 0.6) * 6);
      ctx.lineTo(a[q][0] + Math.cos(ang) * 4, a[q][1] + Math.sin(ang) * 4); ctx.fill();
    }
    // Blütenstielchen
    rs.blueten.concat(rs.knospen).forEach(function (b) {
      ctx.strokeStyle = 'rgb(110,112,70)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.stiel0[0], b.stiel0[1]);
      ctx.quadraticCurveTo(mix(b.stiel0[0], b.pos[0], 0.3), mix(b.stiel0[1], b.pos[1], 0.8), b.pos[0], b.pos[1]); ctx.stroke();
    });
  }
  function wurzelnZeichnen(p) {
    var k = p.box.s * dpr;
    ctx.setTransform(k, 0, 0, k, p.box.x * dpr, p.box.y * dpr);
    p.wurzeln.forEach(function (w) {
      ctx.lineCap = 'round';
      [[6.4, 'rgba(96,112,98,0.9)'], [5, 'rgba(160,176,162,0.95)'], [2.2, 'rgba(205,216,204,0.55)']].forEach(function (l, i) {
        ctx.strokeStyle = l[1]; ctx.lineWidth = l[0];
        ctx.beginPath(); ctx.moveTo(w[0][0] - (i === 2 ? 1.5 : 0), w[0][1]);
        if (w.length === 4) ctx.bezierCurveTo(w[1][0], w[1][1], w[2][0], w[2][1], w[3][0], w[3][1]);
        else ctx.quadraticCurveTo(w[1][0], w[1][1], w[2][0], w[2][1]);
        ctx.stroke();
      });
      var e = w[w.length - 1];
      ctx.fillStyle = 'rgba(120,165,70,0.9)'; ctx.beginPath(); ctx.arc(e[0], e[1], 2.4, 0, Math.PI * 2); ctx.fill();
    });
  }
  function pflanzeZeichnen(p) {
    ctx.globalAlpha = p.box.alpha;
    p.blaetter.forEach(function (bl) { if (!bl.vorne) sprite(bl.sp, p, p.g.basis[0], p.g.basis[1], bl.akt, 1, 1); });
    wurzelnZeichnen(p);
    p.rispen.forEach(function (rs) {
      rispeZeichnen(p, rs);
      rs.knospen.forEach(function (kn) { sprite(kn.sp, p, kn.pos[0], kn.pos[1], kn.rot, 1, 1); });
      rs.blueten.forEach(function (b) { sprite(b.sp, p, b.pos[0], b.pos[1], b.rot, b.gier, 1); });
    });
    p.blaetter.forEach(function (bl) { if (bl.vorne) sprite(bl.sp, p, p.g.basis[0], p.g.basis[1], bl.akt, 1, 1); });
    ctx.globalAlpha = 1;
  }

  /* ===================== WASSERTROPFEN ===================== */
  var tropfen = [], spuren = [], naechsterTropfen = 0;
  /* Wege: auf Blättern von der Mitte zur Spitze, auf Blüten entlang der unteren Sepalen und der Lippe */
  function wegePunkte() {
    var wege = [];
    pflanzen.forEach(function (p) {
      p.blaetter.forEach(function (bl) {
        wege.push({ p: p, art: 'blatt', bl: bl, punkt: function (u) {
          var x = bl.L * (0.32 + u * 0.66), y = bl.bieg * Math.pow(x / bl.L, 2) - bl.B * 0.1;
          var c = Math.cos(bl.akt), s = Math.sin(bl.akt);
          return [p.g.basis[0] + x * c - y * s, p.g.basis[1] + x * s + y * c];
        } });
      });
      p.rispen.forEach(function (rs) {
        rs.blueten.forEach(function (b) {
          [[Math.PI * 0.8, 0.9], [-Math.PI * 0.8, 0.9], [0, 0.56]].forEach(function (d, di) {
            wege.push({ p: p, art: 'bluete', b: b, punkt: function (u) {
              var lx, ly;
              if (di < 2) { var l = b.s * mix(0.25, d[1], u); lx = Math.sin(d[0]) * l; ly = -Math.cos(d[0]) * l; }   // entlang der unteren Sepalen
              else { lx = 0; ly = b.s * mix(0.15, d[1], u); }
              lx *= b.gier;
              var c = Math.cos(b.rot), s = Math.sin(b.rot);
              return [b.pos[0] + lx * c - ly * s, b.pos[1] + lx * s + ly * c];
            } });
          });
        });
      });
    });
    return wege;
  }
  var wege = [];
  function weltPunkt(w, u) { var q = w.punkt(u); return [(w.p.box.x + q[0] * w.p.box.s) * dpr, (w.p.box.y + q[1] * w.p.box.s) * dpr]; }
  function wegAbwaerts(w) {                    // nur Wege, die nach unten laufen (Schwerkraft)
    var a = weltPunkt(w, 0.05), b = weltPunkt(w, 1);
    return b[1] - a[1] > Math.abs(b[0] - a[0]) * 0.25 && b[1] > 0 && b[1] < H * dpr && b[0] > 0 && b[0] < W * dpr;
  }
  function neuerTropfen(jetzt) {
    var kandidaten = wege.filter(wegAbwaerts);
    if (!kandidaten.length) return;
    var w = kandidaten[Math.floor(zufall() * kandidaten.length)];
    var s = w.p.box.s * dpr * E.tropfen.groesse;
    tropfen.push({ w: w, u: zw(0, 0.35), zustand: 'gleiten', r: 0, rZiel: zw(2.6, 4.2) * s * (w.art === 'bluete' ? 0.85 : 1),
                   v: 0, vBasis: zw(0.06, 0.12) * E.tropfen.tempo, haftet: 0, start: jetzt, x: 0, y: 0, vx: 0, vy: 0, wachs: 0, spur: null });
  }
  function tropfenSchritt(dt, jetzt, t) {
    if (!E.tropfen.an) { tropfen = []; spuren = []; return; }
    var max = W < 600 ? Math.max(1, Math.ceil(E.tropfen.anzahl / 2)) : E.tropfen.anzahl;
    if (jetzt > naechsterTropfen && tropfen.length < max) {
      neuerTropfen(jetzt);
      naechsterTropfen = jetzt + zw(1600, 4200) / E.tropfen.haeufigkeit;
    }
    tropfen = tropfen.filter(function (d) {
      if (d.zustand === 'gleiten' || d.zustand === 'haengen') {
        var q = weltPunkt(d.w, Math.min(1, d.u));
        d.x = q[0]; d.y = q[1];
        d.r = Math.min(d.rZiel, d.r + dt * d.rZiel * 2.2);
      }
      if (d.zustand === 'gleiten') {
        // Haften und Gleiten: Tropfen bleiben kurz hängen und rutschen dann weiter
        if (d.haftet > 0) d.haftet -= dt;
        else {
          d.v = mix(d.v, d.vBasis * (0.6 + 0.8 * Math.abs(Math.sin(jetzt / 700 + d.rZiel))), 0.08);
          d.u += d.v * dt;
          if (zufall() < dt * 0.35) d.haftet = zw(0.3, 1.4) / E.tropfen.tempo;
        }
        if (!d.spur) { d.spur = { w: d.w, u0: d.u, u1: d.u, r: d.rZiel, ende: 0 }; spuren.push(d.spur); }
        d.spur.u1 = Math.min(1, d.u);
        if (d.u >= 1) { d.zustand = 'haengen'; d.wachs = 0; d.haengeZeit = zw(0.7, 2.2) / E.tropfen.tempo; }
        return true;
      }
      if (d.zustand === 'haengen') {
        d.wachs += dt;
        d.r = d.rZiel * (1 + 0.35 * Math.min(1, d.wachs / d.haengeZeit));
        if (d.wachs > d.haengeZeit) {
          d.zustand = 'fallen'; d.fallStart = jetzt; d.vy = 0; d.vx = 0;
          if (d.spur) d.spur.ende = jetzt;
        }
        return true;
      }
      // Fallen: Schwerkraft mit Luftwiderstand, Wind trägt seitlich
      var g = 620 * dpr;
      d.vy = Math.min(480 * dpr, d.vy + g * dt);
      d.vx = mix(d.vx, windBei(t, d.x / dpr) * 30 * dpr, 0.05);
      d.x += d.vx * dt; d.y += d.vy * dt;
      var alter = jetzt - d.fallStart, klar = E.tropfen.fallSichtbar * 1000, versch = E.tropfen.verschwimmen * 1000;
      d.unschaerfe = alter < klar ? 0 : Math.min(1, (alter - klar) / versch);
      return d.y < (H + 40) * dpr && d.unschaerfe < 1;
    });
    spuren = spuren.filter(function (s) { return !s.ende || jetzt - s.ende < 4000; });
  }
  /* nasse Spur: folgt dem Weg auf dem Blatt (bewegt sich mit ihm) und trocknet langsam */
  function spurenZeichnen(jetzt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    spuren.forEach(function (s) {
      if (s.u1 - s.u0 < 0.01) return;
      var a = s.ende ? 1 - (jetzt - s.ende) / 4000 : 1;
      ctx.beginPath();
      for (var u = s.u0, n = 0; u <= s.u1 + 1e-6; u += 0.02, n++) { var q = weltPunkt(s.w, Math.min(u, s.u1)); ctx[n ? 'lineTo' : 'moveTo'](q[0], q[1]); }
      ctx.strokeStyle = 'rgba(0,20,10,' + (0.12 * a) + ')'; ctx.lineWidth = s.r * 0.9; ctx.stroke();
      ctx.strokeStyle = 'rgba(225,245,255,' + (0.2 * a) + ')'; ctx.lineWidth = s.r * 0.35; ctx.stroke();
    });
  }
  /* Ein Tropfen wirkt wie eine Linse: er zeigt den Hintergrund verkleinert und kopfüber */
  function tropfenZeichnen(d) {
    var r = d.r, x = d.x, y = d.y;
    if (r < 0.6) return;
    var streck = d.zustand === 'fallen' ? 1 + Math.min(0.5, d.vy / (900 * dpr)) : d.zustand === 'haengen' ? 1 + 0.25 * Math.min(1, d.wachs / d.haengeZeit) : 1.06;
    var alpha = d.zustand === 'fallen' ? 1 - d.unschaerfe : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    // Kontaktschatten (nicht beim Fallen)
    if (d.zustand !== 'fallen') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.45, r * 1.05, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    }
    var form = new Path2D();
    if (d.zustand === 'haengen') {          // Tropfenform: oben am Blatt angeheftet, unten rund
      var hals = r * (0.9 + 0.8 * Math.min(1, d.wachs / d.haengeZeit));
      form.moveTo(x, y - r * 0.2);
      form.bezierCurveTo(x - r * 0.35, y + hals * 0.3, x - r, y + hals * 0.55, x - r, y + hals);
      form.arc(x, y + hals, r, Math.PI, 0, true);
      form.bezierCurveTo(x + r, y + hals * 0.55, x + r * 0.35, y + hals * 0.3, x, y - r * 0.2);
      y = y + hals;
    } else form.ellipse(x, y, r, r * streck, 0, 0, Math.PI * 2);
    // Linse
    var L = Math.ceil(r * 2.4);
    if (lupe.width < L * 2) { lupe.width = lupe.height = L * 2; }
    try {
      lupeCtx.setTransform(1, 0, 0, 1, 0, 0);
      lupeCtx.clearRect(0, 0, L * 2, L * 2);
      lupeCtx.setTransform(-1, 0, 0, -1, L * 2, L * 2);        // kopfüber
      lupeCtx.drawImage(canvas, x - L, y - L, L * 2, L * 2, 0, 0, L * 2, L * 2);
      ctx.save(); ctx.clip(form);
      ctx.fillStyle = 'rgba(170,210,190,0.18)'; ctx.fill(form);
      ctx.drawImage(lupe, 0, 0, L * 2, L * 2, x - r * 1.05, y - r * 1.05 * streck, r * 2.1, r * 2.1 * streck);
      ctx.restore();
    } catch (e) { /* ältere Browser: nur Glanz */ }
    // Rand dunkel (Brechung), unten heller Lichtfleck, oben links scharfer Glanzpunkt
    var g = ctx.createRadialGradient(x - r * 0.15, y - r * 0.2, r * 0.2, x, y, r * 1.05);
    g.addColorStop(0, 'rgba(255,255,255,0.06)'); g.addColorStop(0.7, 'rgba(255,255,255,0)'); g.addColorStop(0.92, 'rgba(0,25,20,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g; ctx.fill(form);
    var c = ctx.createRadialGradient(x + r * 0.25, y + r * 0.5 * streck, 0, x + r * 0.25, y + r * 0.5 * streck, r * 0.75);
    c.addColorStop(0, 'rgba(255,255,255,0.5)'); c.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = c; ctx.fill(form);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.42 * streck, r * 0.24, r * 0.16, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(x + r * 0.38, y + r * 0.25 * streck, r * 0.08, 0, Math.PI * 2); ctx.fill();
    // Beim Verschwimmen: weicher Schleier statt harter Kante
    if (d.zustand === 'fallen' && d.unschaerfe > 0) {
      var u = d.unschaerfe, h = ctx.createRadialGradient(x, y, 0, x, y, r * (1.6 + u * 3));
      h.addColorStop(0, 'rgba(210,235,255,' + (0.25 * (1 - u)) + ')'); h.addColorStop(1, 'rgba(210,235,255,0)');
      ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r * (1.6 + u * 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ===================== BIENEN ===================== */
  var bienenSprite = null, bienen = [];
  var BIENE_L = 22;   // Körperlänge in Entwurfseinheiten (Blüte ~ 100 breit) – etwas größer als in echt, damit man sie sieht
  /* Honigbiene seitlich, Kopf nach rechts. Länge = 1 Einheit * L */
  function maleBiene(L, pollen) {
    var u = U, c = leinwand(L * 1.5 * u, L * 1.05 * u), x = c.getContext('2d');
    x.translate(L * 0.72 * u, L * 0.46 * u);
    var r = rng(pollen ? 7 : 3);
    function ell(cx, cy, rx, ry, rot) { var p = new Path2D(); p.ellipse(cx * u, cy * u, rx * u, ry * u, rot || 0, 0, Math.PI * 2); return p; }
    // Beine (hinter dem Körper)
    x.strokeStyle = '#2a1d12'; x.lineCap = 'round'; x.lineJoin = 'round';
    [[0.08, 0.32, 0.03, 0.26, 0.07, 0.36], [-0.02, 0.34, -0.1, 0.3, -0.08, 0.42], [-0.12, 0.3, -0.32, 0.34, -0.3, 0.46]].forEach(function (b, i) {
      x.lineWidth = (i === 2 ? 0.045 : 0.035) * L * u;
      x.beginPath(); x.moveTo(b[0] * L * u, 0.1 * L * u); x.lineTo(b[2] * L * u, b[3] * L * u); x.lineTo(b[4] * L * u, b[5] * L * u); x.stroke();
    });
    if (pollen) {   // Pollenhöschen am Hinterbein
      var pg = x.createRadialGradient(-0.27 * L * u, 0.32 * L * u, 0, -0.27 * L * u, 0.33 * L * u, 0.08 * L * u);
      pg.addColorStop(0, '#ffe46b'); pg.addColorStop(0.7, '#f2a81c'); pg.addColorStop(1, '#c47a0c');
      x.fillStyle = pg; x.fill(ell(-0.27 * L, 0.33 * L, 0.075 * L, 0.06 * L, 0.3));
    }
    // Hinterleib: Bernstein mit dunklen Bändern, unten dunkler
    var ab = ell(-0.26 * L, 0.09 * L, 0.3 * L, 0.18 * L, 0.18);
    x.save();
    var g = x.createLinearGradient(0, -0.1 * L * u, 0, 0.3 * L * u);
    g.addColorStop(0, '#e1a548'); g.addColorStop(0.55, '#b9731f'); g.addColorStop(1, '#5c3208');
    x.fillStyle = g; x.fill(ab);
    x.clip(ab);
    for (var i = 0; i < 4; i++) {
      var bx = (-0.1 - i * 0.11) * L;
      x.fillStyle = 'rgba(30,18,8,0.9)';
      x.beginPath(); x.ellipse(bx * u, 0.09 * L * u, 0.045 * L * u, 0.22 * L * u, 0.18, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(235,200,120,0.35)';
      x.beginPath(); x.ellipse((bx + 0.045 * L) * u, 0.09 * L * u, 0.012 * L * u, 0.2 * L * u, 0.18, 0, Math.PI * 2); x.fill();
    }
    var hl = x.createRadialGradient(-0.24 * L * u, -0.02 * L * u, 0, -0.24 * L * u, -0.02 * L * u, 0.2 * L * u);
    hl.addColorStop(0, 'rgba(255,240,210,0.45)'); hl.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = hl; x.fillRect(-0.6 * L * u, -0.3 * L * u, 0.8 * L * u, 0.6 * L * u);
    x.restore();
    // Brust: pelzig braun-orange
    var br = x.createRadialGradient(0.06 * L * u, -0.03 * L * u, 0, 0.08 * L * u, 0.02 * L * u, 0.17 * L * u);
    br.addColorStop(0, '#c89650'); br.addColorStop(0.6, '#8f5d22'); br.addColorStop(1, '#4a2c0c');
    x.fillStyle = br; x.fill(ell(0.08 * L, 0.02 * L, 0.15 * L, 0.14 * L));
    for (var h = 0; h < 90; h++) {        // feine Härchen rundherum
      var a = r() * Math.PI * 2, rr = 0.13 + r() * 0.04;
      x.strokeStyle = 'rgba(' + (200 + r() * 40) + ',' + (150 + r() * 50) + ',' + (80 + r() * 40) + ',' + (0.35 + r() * 0.35) + ')';
      x.lineWidth = 0.008 * L * u;
      x.beginPath(); x.moveTo((0.08 + Math.cos(a) * rr * 0.85) * L * u, (0.02 + Math.sin(a) * rr * 0.85) * L * u);
      x.lineTo((0.08 + Math.cos(a) * (rr + 0.035)) * L * u, (0.02 + Math.sin(a) * (rr + 0.035)) * L * u); x.stroke();
    }
    // Kopf mit großem Facettenauge und Fühlern
    x.fillStyle = '#1b130c'; x.fill(ell(0.28 * L, 0.05 * L, 0.09 * L, 0.11 * L, -0.2));
    x.fillStyle = '#2d2118'; x.fill(ell(0.3 * L, 0.02 * L, 0.055 * L, 0.08 * L, -0.25));
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.fill(ell(0.29 * L, -0.02 * L, 0.012 * L, 0.018 * L));
    x.strokeStyle = '#1b130c'; x.lineWidth = 0.022 * L * u;
    [[0.32, -0.04, 0.38, -0.16, 0.47, -0.17], [0.31, -0.03, 0.35, -0.15, 0.43, -0.2]].forEach(function (f) {
      x.beginPath(); x.moveTo(f[0] * L * u, f[1] * L * u); x.lineTo(f[2] * L * u, f[3] * L * u); x.lineTo(f[4] * L * u, f[5] * L * u); x.stroke();
    });
    return { c: c, ox: L * 0.72, oy: L * 0.46 };
  }
  function bienenBauen() {
    bienenSprite = [maleBiene(BIENE_L, false), maleBiene(BIENE_L, true)];
  }
  function alleBlueten() {
    var l = [];
    pflanzen.forEach(function (p, pi) { p.rispen.forEach(function (rs) { rs.blueten.forEach(function (b) { l.push({ p: p, pi: pi, b: b }); }); }); });
    return l;
  }
  function blueteWelt(z, lx, ly) {          // Punkt im Blüten-Koordinatensystem -> Bildschirm (Gerätepixel)
    var b = z.b, c = Math.cos(b.rot), s = Math.sin(b.rot);
    lx *= b.gier;
    return [(z.p.box.x + (b.pos[0] + lx * c - ly * s) * z.p.box.s) * dpr, (z.p.box.y + (b.pos[1] + lx * s + ly * c) * z.p.box.s) * dpr];
  }
  function bienenAbgleichen() {
    var soll = !E.bienen.an ? 0 : (W < 600 ? Math.max(1, Math.ceil(E.bienen.anzahl / 2)) : E.bienen.anzahl);
    while (bienen.length > soll) bienen.pop();
    var bl = alleBlueten();
    while (bienen.length < soll && bl.length) {
      var start = bl[Math.floor(zufall() * bl.length)], q = blueteWelt(start, 0, 0);
      bienen.push({ x: q[0] + zw(-200, 200) * dpr, y: q[1] + zw(-160, 60) * dpr, vx: 0, vy: 0, zustand: 'fliegen', ziel: neuesZiel(null),
                    ph: zufall() * 100, pollen: zufall() < 0.6, zeit: 0, krabbel: [0, 0], blick: 1 });
    }
  }
  function neuesZiel(alt) {
    var bl = alleBlueten();
    if (!bl.length) return null;
    if (alt && zufall() < 0.72) {        // meist eine Blüte an derselben Pflanze
      var gleich = bl.filter(function (z) { return z.pi === alt.pi && z.b !== alt.b; });
      if (gleich.length) return gleich[Math.floor(zufall() * gleich.length)];
    }
    return bl[Math.floor(zufall() * bl.length)];
  }
  function bienenSchritt(dt, t) {
    var tempo = E.bienen.tempo * (ruhig ? 0.6 : 1), gr = E.bienen.groesse;
    bienen.forEach(function (bi) {
      bi.zeit += dt;
      var z = bi.ziel;
      if (!z) { bi.ziel = neuesZiel(null); return; }
      var s = z.p.box.s * dpr;
      // Landepunkt: Kallus auf der Lippe; Schwebepunkt: davor und leicht darüber
      var lande = blueteWelt(z, 0, z.b.s * 0.16), schwebe = [lande[0] + bi.blick * 24 * s, lande[1] - 26 * s];
      var w = windBei(t, bi.x / dpr);
      if (bi.zustand === 'fliegen' || bi.zustand === 'schweben') {
        var zielP = bi.zustand === 'schweben' ? schwebe : [schwebe[0] + Math.sin(bi.ph + t * 0.7) * 40 * s, schwebe[1] - 30 * s];
        var dx = zielP[0] - bi.x, dy = zielP[1] - bi.y, d = Math.hypot(dx, dy) || 1;
        var vmax = (bi.zustand === 'schweben' ? 40 : 190) * s * tempo;
        // Zickzack-Suche wie bei echten Bienen + Wind
        var wx = Math.sin(t * 3.1 + bi.ph) * 60 * s, wy = Math.sin(t * 4.3 + bi.ph * 1.3) * 45 * s;
        var zvx = dx / d * Math.min(vmax, d * 2.2) + wx + w * 25 * s, zvy = dy / d * Math.min(vmax, d * 2.2) + wy;
        bi.vx = mix(bi.vx, zvx, Math.min(1, dt * 3)); bi.vy = mix(bi.vy, zvy, Math.min(1, dt * 3));
        bi.x += bi.vx * dt; bi.y += bi.vy * dt;
        if (bi.zustand === 'fliegen' && d < 26 * s) { bi.zustand = 'schweben'; bi.zeit = 0; bi.dauer = zw(0.6, 1.8); }
        if (bi.zustand === 'schweben' && bi.zeit > bi.dauer) { bi.zustand = 'landen'; bi.zeit = 0; bi.von = [bi.x, bi.y]; }
        if (Math.abs(bi.vx) > 20 * s) bi.blick = bi.vx > 0 ? 1 : -1;
        if (bi.zustand === 'schweben') bi.blick = schwebe[0] > lande[0] ? -1 : 1;
      } else if (bi.zustand === 'landen') {
        var f = Math.min(1, bi.zeit / 0.45), e = f * f * (3 - 2 * f);
        bi.x = mix(bi.von[0], lande[0], e); bi.y = mix(bi.von[1], lande[1], e);
        if (f >= 1) { bi.zustand = 'sitzen'; bi.zeit = 0; bi.dauer = zw(2, 6) * E.bienen.verweilen; bi.krabbel = [0, 0]; }
      } else if (bi.zustand === 'sitzen') {
        // ein wenig krabbeln (an der Blüte festgeheftet -> bewegt sich mit ihr im Wind)
        bi.krabbel[0] = Math.sin(bi.zeit * 0.9 + bi.ph) * z.b.s * 0.05;
        bi.krabbel[1] = Math.sin(bi.zeit * 0.6 + bi.ph * 2) * z.b.s * 0.04;
        var q = blueteWelt(z, bi.krabbel[0], z.b.s * 0.16 + bi.krabbel[1]);
        bi.x = q[0]; bi.y = q[1];
        if (bi.zeit > bi.dauer) { bi.zustand = 'fliegen'; bi.zeit = 0; bi.vx = bi.blick * 60 * s; bi.vy = -90 * s; bi.ziel = neuesZiel(z); }
      }
    });
  }
  function bieneZeichnen(bi, t) {
    if (!bi.ziel) return;
    var s = bi.ziel.p.box.s * dpr * E.bienen.groesse, sp = bienenSprite[bi.pollen ? 1 : 0], k = BIENE_L / 16;
    var fliegt = bi.zustand !== 'sitzen';
    var winkel = fliegt ? Math.max(-0.55, Math.min(0.55, Math.atan2(bi.vy, Math.abs(bi.vx) + 1))) + 0.22 : (bi.blick > 0 ? -0.4 : 0.4) * 0.6 + bi.ziel.b.rot * 0.5;
    var bob = fliegt ? Math.sin(t * 11 + bi.ph) * 1.2 * s : 0;
    var x = bi.x, y = bi.y + bob, sx = bi.blick;
    // Schatten auf der Blüte, wenn sie sitzt
    if (!fliegt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(40,0,30,0.28)';
      ctx.beginPath(); ctx.ellipse(x + 2 * s * k, y + 6 * s * k, 11 * s * k, 3.5 * s * k, 0, 0, Math.PI * 2); ctx.fill();
    }
    var c = Math.cos(winkel), si = Math.sin(winkel);
    ctx.setTransform(s * c * sx, s * si, -s * si * sx, s * c, x, y);
    // Flügel hinter dem Körper
    var fl = function (vorn) {
      ctx.save(); ctx.scale(k, k);
      if (fliegt) {
        // schneller Flügelschlag = Bewegungsunschärfe: ein durchscheinender Fächer
        for (var k = 0; k < 5; k++) {
          var a = -1.6 + k * 0.42 + Math.sin(t * 60 + k) * 0.05;
          ctx.save(); ctx.translate(1.5, -2.5); ctx.rotate(a);
          ctx.fillStyle = 'rgba(225,235,255,' + (vorn ? 0.09 : 0.07) + ')';
          ctx.beginPath(); ctx.ellipse(0, -7.5, 2.6, 8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.save(); ctx.translate(0, -2.2); ctx.rotate(vorn ? 0.12 : 0.04);
        var g = ctx.createLinearGradient(-12, 0, 2, 0);
        g.addColorStop(0, 'rgba(190,200,220,0.25)'); g.addColorStop(1, 'rgba(230,236,250,0.5)');
        ctx.fillStyle = g; ctx.strokeStyle = 'rgba(70,60,50,0.4)'; ctx.lineWidth = 0.3;
        ctx.beginPath(); ctx.ellipse(-5.5, vorn ? 0 : -0.6, 8.2, 2.3, 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(1, -0.5); ctx.lineTo(-9, 0.2); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    fl(false);
    ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.c.width / U, sp.c.height / U);
    fl(true);
  }

  /* ===================== SCHLEIFE ===================== */
  var laeuft = false, letzte = 0, start = 0, rafId = 0;
  function groesseAnpassen() {
    stillGemalt = false;
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W * H * dpr * dpr > 9e6) dpr = Math.sqrt(9e6 / (W * H));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var b = boxen(W, H);
    if (pflanzen.length) pflanzen.forEach(function (p, i) { p.box = b[i]; });
  }
  var messung = { n: 0, ms: 0 }, stillGemalt = false;
  function bild(ms) {
    rafId = requestAnimationFrame(bild);
    var t0 = performance.now();
    var jetzt = ms, dt = Math.min(0.05, (jetzt - letzte) / 1000 || 0.016);
    letzte = jetzt;
    var t = (jetzt - start) / 1000;
    // alles still (Windstille, keine Tropfen, keine Bienen): nur einmal malen, dann nichts mehr tun
    var still = !E.wind.staerke && !tropfen.length && !spuren.length && !bienen.length && !E.tropfen.an && !E.bienen.an;
    if (still && stillGemalt) return;
    stillGemalt = still;
    boeenPflegen(t);
    pose(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pflanzen.forEach(pflanzeZeichnen);
    tropfenSchritt(dt, jetzt, t);
    spurenZeichnen(jetzt);
    tropfen.forEach(tropfenZeichnen);
    bienenSchritt(dt, t);
    bienen.forEach(function (b) { bieneZeichnen(b, t); });
    messung.n++; messung.ms += performance.now() - t0;
  }
  function starten() { if (laeuft || !fertig) return; laeuft = true; letzte = performance.now(); rafId = requestAnimationFrame(bild); }
  function stoppen() { laeuft = false; cancelAnimationFrame(rafId); }

  var neuBauen = function () {
    if (!canvas) return;
    var alt = fertig; fertig = false;
    aufbauen(); pose((performance.now() - start) / 1000); wege = wegePunkte(); bienenBauen();
    if (alt) { tropfen = []; spuren = []; }
    bienenAbgleichen(); stillGemalt = false;
  };
  function init() {
    canvas = document.getElementById('natur');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    lupe = leinwand(64, 64); lupeCtx = lupe.getContext('2d');
    groesseAnpassen();
    start = performance.now();
    neuBauen();
    canvas.classList.add('bereit');
    starten();
    var zuletzt = W;
    window.addEventListener('resize', function () {
      clearTimeout(init.t);
      init.t = setTimeout(function () {
        var altU = U; groesseAnpassen();
        var b = boxen(W, H), neuU = Math.min(4, Math.max(1.2, Math.max.apply(null, b.map(function (x) { return x.s; })) * dpr * 1.15));
        if (Math.abs(neuU - altU) / altU > 0.2 || (zuletzt <= 600) !== (W <= 600)) neuBauen();
        zuletzt = W;
      }, 150);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stoppen(); else starten(); });
  }

  /* ===================== ÖFFENTLICH ===================== */
  window.SynthoraTropfen = api('tropfen', function (alt, neu) {
    stillGemalt = false;
    if (!fertig) return;
    if (alt.an !== neu.an) neuBauen();              // Tau auf Blättern/Blüten an- oder ausschalten
    var rF = neu.groesse / alt.groesse, vF = neu.tempo / alt.tempo;
    tropfen.forEach(function (d) { d.rZiel *= rF; d.vBasis *= vF; });
    var max = neu.anzahl; if (tropfen.length > max) tropfen.length = max;
  });
  window.SynthoraBienen = api('bienen', function () { stillGemalt = false; if (fertig) bienenAbgleichen(); });
  window.SynthoraWind = api('wind', function () { stillGemalt = false; });
  // nur lesend: Zustand für Tests und Fehlersuche
  window.SynthoraNatur = {
    zustand: function () {
      function zaehle(l) { var o = {}; l.forEach(function (x) { o[x.zustand] = (o[x.zustand] || 0) + 1; }); return o; }
      var m = messung.n ? messung.ms / messung.n : 0; messung = { n: 0, ms: 0 };
      return { laeuft: laeuft, tropfen: zaehle(tropfen), spuren: spuren.length, bienen: zaehle(bienen), msProBild: Math.round(m * 100) / 100,
               aufloesung: Math.round(U * 100) / 100, blueten: alleBlueten().length };
    }
  };

  // Erst nach dem ersten Bild der Seite malen (blockiert nicht den Seitenaufbau)
  function los() { (window.requestIdleCallback || function (f) { setTimeout(f, 60); })(init, { timeout: 600 }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
})();
