/* =====================================================================
   Synthora – realistische Wassertropfen auf den Pflanzen
   ---------------------------------------------------------------------
   Canvas-Ebene ueber den Pflanzen (pointer-events: none). Jeder Tropfen
   gleitet langsam an einem Blatt, Bluetenblatt oder Stiel entlang
   (Wege kommen aus synthora-pflanzen.js), stockt gelegentlich, laeuft
   weich weiter, sammelt sich an der Spitze und faellt dann ab.
   ===================================================================== */

/* ===================== EINSTELLWERTE ===================== */
var TROPFEN_EINSTELLUNGEN = {
  maxTropfen: 6,              // wie viele Tropfen hoechstens gleichzeitig unterwegs sind
  maxTropfenHandy: 3,         // ... auf kleinen Bildschirmen
  neuerTropfenMs: [1600, 4200], // Zeitspanne bis zum naechsten Tropfen (min, max) in ms

  geschwindigkeit: [7, 17],   // Gleitgeschwindigkeit in px/s (min, max)
  stockChance: 0.35,          // Wahrscheinlichkeit pro Sekunde, kurz haengen zu bleiben
  stockDauerMs: [350, 1500],  // wie lange ein Tropfen stockt
  wackeln: 0.6,               // seitliches, organisches Schlingern in px

  groesse: [2.3, 4.2],        // Tropfenradius in px (min, max) – wird mit Pflanzengroesse skaliert
  wachsenAnSpitze: 1.35,      // so viel groesser wird er, bevor er abfaellt
  haengenAnSpitzeMs: [700, 2200],
  schwerkraft: 620,           // px/s^2 beim Herunterfallen (kleiner = gemächlicher)
  maxFallTempo: 480,          // px/s Höchstgeschwindigkeit (Luftwiderstand) – so bleibt er verfolgbar
  klarSichtbarMs: 900,        // so lange fällt ein Tropfen gestochen scharf
  verschwimmDauerMs: 1100,    // danach verschwimmt und verblasst er langsam über diese Zeit
  verschwimmStaerke: 6,       // wie stark er am Ende verschwimmt (px Unschärfe)

  nassSpur: true,             // feine, nasse Spur hinter dem Tropfen
  spurDauerMs: 5000,          // wie lange die Spur sichtbar bleibt
  schattenStaerke: 0.55,      // 0 = kein Schatten, 1 = kraeftig
  glanz: 1                    // Staerke des Glanzlichts (0..1.5)
};
/* ========================================================= */

(function () {
  'use strict';
  var E = TROPFEN_EINSTELLUNGEN;
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (ruhig) { E.maxTropfen = 2; E.maxTropfenHandy = 1; E.geschwindigkeit = [4, 8]; }

  var canvas, ctx, dpr = 1, W = 0, H = 0;
  var wege = [];            // [{pts:[[x,y]..] (Bildschirm), len:[..], gesamt, tint, spitze, skala}]
  var tropfen = [], spuren = [];
  var naechster = 0, letzteZeit = 0, laeuft = false;

  function zufall(a, b) { return a + Math.random() * (b - a); }

  /* ---------- Wege von SVG- in Bildschirmkoordinaten ---------- */
  function wegeBerechnen() {
    var P = window.SynthoraPflanzen;
    wege = [];
    if (!P) return;
    P.gruppen.forEach(function (gr) {
      var svg = gr.svg;
      var m = svg.getScreenCTM();
      if (!m) return;
      var r = svg.getBoundingClientRect();
      if (r.width < 2 || getComputedStyle(svg).display === 'none') return;
      var skala = Math.sqrt(Math.abs(m.a * m.d)) || 1;
      var pt = svg.createSVGPoint();
      gr.wege.forEach(function (w) {
        var pts = w.pts.map(function (p) {
          pt.x = p[0]; pt.y = p[1];
          var q = pt.matrixTransform(m);
          return [q.x, q.y];
        });
        // sichtbar?
        var sichtbar = pts.some(function (p) { return p[0] > -10 && p[0] < W + 10 && p[1] > -10 && p[1] < H + 10; });
        if (!sichtbar) return;
        var len = [0], g = 0;
        for (var i = 1; i < pts.length; i++) {
          g += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          len.push(g);
        }
        if (g < 25) return;
        wege.push({ pts: pts, len: len, gesamt: g, tint: w.tint, spitze: w.spitze,
          skala: Math.max(0.6, Math.min(1.25, skala)) * (w.breite || 1) });
      });
    });
  }

  function punktAuf(weg, s) {             // Position + Richtung bei Strecke s
    var L = weg.len, i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    var a = weg.pts[i - 1], b = weg.pts[i];
    var t = (s - L[i - 1]) / Math.max(0.0001, L[i] - L[i - 1]);
    t = Math.max(0, Math.min(1, t));
    var dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return { x: a[0] + dx * t, y: a[1] + dy * t, ux: dx / d, uy: dy / d };
  }

  /* ---------- Tropfen ---------- */
  function neuerTropfen() {
    if (!wege.length) return;
    var weg = wege[Math.floor(Math.random() * wege.length)];
    var r = zufall(E.groesse[0], E.groesse[1]) * weg.skala;
    tropfen.push({
      weg: weg,
      s: zufall(0, weg.gesamt * 0.35),
      v: 0,                                         // aktuelle Geschwindigkeit
      vZiel: zufall(E.geschwindigkeit[0], E.geschwindigkeit[1]),
      vBasis: 0,
      r: 0, rZiel: r, rBasis: r,
      zustand: 'gleiten', stockBis: 0, haengenBis: 0,
      phase: Math.random() * 100,
      x: 0, y: 0, ux: 0, uy: 1,
      fall: null, alpha: 0, letzteSpur: 0
    });
    var t = tropfen[tropfen.length - 1];
    t.vBasis = t.vZiel;
  }

  function maxAnzahl() { return W < 760 ? E.maxTropfenHandy : E.maxTropfen; }

  function aktualisieren(t, dt, jetzt) {
    if (t.zustand === 'fallen') {
      var f = t.fall;
      f.vy = Math.min(E.maxFallTempo, f.vy + E.schwerkraft * dt);
      f.zeit += dt * 1000;
      f.vx *= 0.98;
      t.x += f.vx * dt; t.y += f.vy * dt;
      f.strecke += Math.hypot(f.vx, f.vy) * dt;
      t.ux = f.vx; t.uy = f.vy;
      var n = Math.hypot(t.ux, t.uy) || 1; t.ux /= n; t.uy /= n;
      // erst eine Weile klar sichtbar, dann langsam verschwimmen und verblassen
      var v = Math.min(1, Math.max(0, (f.zeit - E.klarSichtbarMs) / E.verschwimmDauerMs));   // 0..1
      v = v * v * (3 - 2 * v);                                                       // sanfte Kurve
      t.unschaerfe = v;
      t.alpha = 1 - v;
      return t.alpha > 0.02 && t.y < H + 20;
    }

    t.alpha = Math.min(1, t.alpha + dt * 1.6);
    t.r += (t.rZiel - t.r) * Math.min(1, dt * 2.2);   // weiches Anwachsen

    if (t.zustand === 'gleiten') {
      if (Math.random() < E.stockChance * dt) {
        t.zustand = 'stocken'; t.stockBis = jetzt + zufall(E.stockDauerMs[0], E.stockDauerMs[1]);
      }
      // Geschwindigkeit schwankt organisch
      t.vZiel = t.vBasis * (0.75 + 0.5 * (0.5 + 0.5 * Math.sin(jetzt / 900 + t.phase)));
    } else if (t.zustand === 'stocken') {
      t.vZiel = 0;
      if (jetzt > t.stockBis) { t.zustand = 'gleiten'; }
    } else if (t.zustand === 'haengen') {
      t.vZiel = 0;
      t.rZiel = t.rBasis * E.wachsenAnSpitze;
      if (jetzt > t.haengenBis) {
        t.zustand = 'fallen';
        t.fall = { vx: t.ux * 14, vy: 10, strecke: 0, zeit: 0 };
        return true;
      }
    }
    // weich beschleunigen/bremsen (kein Ruckeln)
    t.v += (t.vZiel - t.v) * Math.min(1, dt * (t.vZiel > t.v ? 1.4 : 3.2));
    t.s += t.v * dt;

    var ende = t.weg.gesamt - 1;
    if (t.s >= ende) {
      t.s = ende;
      if (t.weg.spitze && t.zustand !== 'haengen') {
        t.zustand = 'haengen'; t.haengenBis = jetzt + zufall(E.haengenAnSpitzeMs[0], E.haengenAnSpitzeMs[1]);
      } else if (!t.weg.spitze) {
        t.alpha -= dt * 0.8;                       // versickert / laeuft auf den Stiel
        if (t.alpha <= 0.02) return false;
      }
    }

    var p = punktAuf(t.weg, t.s);
    var wob = Math.sin(jetzt / 700 + t.phase) * E.wackeln;
    t.x = p.x - p.uy * wob; t.y = p.y + p.ux * wob;
    t.ux += (p.ux - t.ux) * Math.min(1, dt * 4); t.uy += (p.uy - t.uy) * Math.min(1, dt * 4);
    if (t.zustand === 'haengen') { t.y += (t.r - t.rBasis) * 0.8; }   // haengt unter der Spitze

    if (E.nassSpur && t.v > 1 && jetzt - t.letzteSpur > 60) {
      spuren.push({ x: t.x, y: t.y, r: t.r * 0.42, t0: jetzt });
      t.letzteSpur = jetzt;
    }
    return true;
  }

  /* ---------- Zeichnen ---------- */
  var TINT = {
    blatt:   { rim: '200,255,250', tief: '6,24,26',   kaust: '150,255,240' },
    violett: { rim: '245,220,255', tief: '30,10,40',  kaust: '255,190,250' }
  };

  var FILTER_OK = null;
  function zeichneTropfen(t) {
    var r = t.r, a = t.alpha;
    if (r < 0.3 || a <= 0) return;
    // Verschwimmen beim Fallen: echte Unschärfe, wo der Browser sie kann, sonst weich ausdehnen
    if (FILTER_OK === null) FILTER_OK = typeof ctx.filter === 'string';
    var v = t.unschaerfe || 0, unscharf = v > 0.02;
    if (unscharf) {
      if (FILTER_OK) ctx.filter = 'blur(' + (v * E.verschwimmStaerke).toFixed(2) + 'px)';
      else r *= 1 + v * 0.7;
    }
    var c = TINT[t.tint] || TINT.blatt;
    var speed = t.zustand === 'fallen' ? Math.min(1, t.fall.vy / 400) : Math.min(1, t.v / 25);
    var streck = 1 + speed * (t.zustand === 'fallen' ? 0.9 : 0.25);
    if (t.zustand === 'haengen') streck = 1 + (t.r / t.rBasis - 1) * 0.9;   // Tropfen wird birnenfoermig
    var winkel = Math.atan2(t.uy, t.ux) - Math.PI / 2;

    ctx.save();
    ctx.globalAlpha = a;

    // 1) weicher Schatten auf der Pflanzenflaeche (Licht kommt von oben links)
    if (E.schattenStaerke > 0 && t.zustand !== 'fallen') {
      var sx = t.x + r * 0.45, sy = t.y + r * 0.7;
      var sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.9);
      sg.addColorStop(0, 'rgba(0,0,0,' + (0.55 * E.schattenStaerke) + ')');
      sg.addColorStop(0.55, 'rgba(0,0,0,' + (0.25 * E.schattenStaerke) + ')');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, r * 1.9, 0, Math.PI * 2); ctx.fill();
    }

    ctx.translate(t.x, t.y);
    ctx.rotate(winkel);
    ctx.scale(1, streck);

    // 2) Tropfenkoerper: dunkler Kern (Lupeneffekt) + heller Rand
    var body = ctx.createRadialGradient(0, -r * 0.15, r * 0.1, 0, 0, r);
    body.addColorStop(0, 'rgba(' + c.tief + ',0.55)');
    body.addColorStop(0.62, 'rgba(' + c.tief + ',0.35)');
    body.addColorStop(0.86, 'rgba(' + c.rim + ',0.20)');
    body.addColorStop(1, 'rgba(' + c.rim + ',0.55)');
    ctx.fillStyle = body;
    ctx.beginPath();
    if (t.zustand === 'fallen' || t.zustand === 'haengen' || speed > 0.25) {
      // Tropfenform: oben spitzer
      ctx.moveTo(0, -r * 1.25);
      ctx.bezierCurveTo(r * 0.55, -r * 0.8, r, -r * 0.1, r, r * 0.2);
      ctx.arc(0, r * 0.2, r, 0, Math.PI, false);
      ctx.bezierCurveTo(-r, -r * 0.1, -r * 0.55, -r * 0.8, 0, -r * 1.25);
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();

    // 3) Lichtbrechung: helle Kaustik am unteren Rand (Licht tritt gebuendelt aus)
    var kx = 0, ky = r * 0.5;
    var kg = ctx.createRadialGradient(kx, ky, 0, kx, ky, r * 0.75);
    kg.addColorStop(0, 'rgba(' + c.kaust + ',' + (0.55 * E.glanz) + ')');
    kg.addColorStop(1, 'rgba(' + c.kaust + ',0)');
    ctx.fillStyle = kg;
    ctx.beginPath(); ctx.ellipse(kx, ky, r * 0.7, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();

    // feine Randlinie
    ctx.strokeStyle = 'rgba(' + c.rim + ',0.35)';
    ctx.lineWidth = Math.max(0.5, r * 0.12);
    ctx.beginPath(); ctx.arc(0, t.zustand === 'gleiten' && speed <= 0.25 ? 0 : r * 0.2, r * 0.94, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.restore();

    // 4) Glanzlicht (immer oben links, unabhaengig von der Drehung)
    ctx.save();
    ctx.globalAlpha = a * Math.min(1, E.glanz);
    var hx = t.x - r * 0.38, hy = t.y - r * 0.42 * streck;
    var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 0.5);
    hg.addColorStop(0, 'rgba(255,255,255,1)');
    hg.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.42, r * 0.3, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(t.x + r * 0.32, t.y + r * 0.3, Math.max(0.35, r * 0.1), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (unscharf && FILTER_OK) ctx.filter = 'none';
  }

  function zeichneSpuren(jetzt) {
    var rest = [];
    for (var i = 0; i < spuren.length; i++) {
      var s = spuren[i], alter = (jetzt - s.t0) / E.spurDauerMs;
      if (alter >= 1) continue;
      rest.push(s);
      var a = (1 - alter) * 0.22;
      ctx.fillStyle = 'rgba(170,240,240,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    spuren = rest;
  }

  /* ---------- Schleife ---------- */
  function schritt(zeit) {
    if (!laeuft) return;
    var dt = Math.min(0.05, (zeit - letzteZeit) / 1000 || 0.016);
    letzteZeit = zeit;

    if (zeit > naechster && tropfen.length < maxAnzahl()) {
      neuerTropfen();
      naechster = zeit + zufall(E.neuerTropfenMs[0], E.neuerTropfenMs[1]);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (E.nassSpur) zeichneSpuren(zeit);
    tropfen = tropfen.filter(function (t) { return aktualisieren(t, dt, zeit); });
    for (var i = 0; i < tropfen.length; i++) zeichneTropfen(tropfen[i]);

    requestAnimationFrame(schritt);
  }

  var letzteBreite = 0;
  function groesse() {
    var breiteGeaendert = window.innerWidth !== letzteBreite;
    letzteBreite = window.innerWidth;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    wegeBerechnen();
    // Bei echter Breitenaenderung passen die alten Wege nicht mehr -> neu beginnen.
    // (Auf Handys aendert sich beim Scrollen nur die Hoehe – dann laufen die Tropfen weiter.)
    if (breiteGeaendert) { tropfen = []; spuren = []; }
  }

  function starten() {
    if (laeuft) return;
    laeuft = true;
    letzteZeit = performance.now();
    naechster = letzteZeit + 400;
    requestAnimationFrame(schritt);
  }
  function stoppen() { laeuft = false; }

  function init() {
    canvas = document.getElementById('tropfen');
    if (!canvas || !canvas.getContext) return;
    ctx = canvas.getContext('2d');
    groesse();
    var timer;
    window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(groesse, 150); });
    document.addEventListener('visibilitychange', function () { document.hidden || !aktiv ? stoppen() : starten(); });
    if (!aktiv) return;
    // zwei Start-Tropfen, damit der Effekt sofort sichtbar ist
    neuerTropfen(); neuerTropfen();
    starten();
  }

  /* ---------- Schnittstelle für die Regler (Dashboard anpassen) ----------
     SynthoraTropfen.setze({ an, anzahl, tempo, groesse, haeufigkeit })
       an          true/false   Effekt ein/aus
       anzahl      1..12        gleichzeitige Tropfen
       tempo       0.3..2.5     Faktor auf die Gleitgeschwindigkeit
       groesse     0.6..1.8     Faktor auf die Tropfengröße
       haeufigkeit 0.3..3       Faktor: wie oft neue Tropfen kommen
       fallSichtbar 0.2..3      Sekunden, die ein fallender Tropfen scharf bleibt
       verschwimmen 0.2..3      Sekunden, über die er danach verschwimmt           */
  var BASIS = {
    maxTropfen: E.maxTropfen, geschwindigkeit: E.geschwindigkeit.slice(),
    groesse: E.groesse.slice(), neuerTropfenMs: E.neuerTropfenMs.slice()
  };
  var STANDARD = { an: true, anzahl: BASIS.maxTropfen, tempo: 1, groesse: 1, haeufigkeit: 1,
                   fallSichtbar: E.klarSichtbarMs / 1000, verschwimmen: E.verschwimmDauerMs / 1000 };
  var aktiv = true, aktuell = Object.assign({}, STANDARD);

  function zahl(v, min, max, std) { v = Number(v); return isFinite(v) ? Math.min(max, Math.max(min, v)) : std; }

  function setze(o) {
    o = Object.assign({}, STANDARD, o || {});
    var neu = {
      an: o.an !== false,
      anzahl: Math.round(zahl(o.anzahl, 1, 12, STANDARD.anzahl)),
      tempo: zahl(o.tempo, 0.3, 2.5, 1),
      groesse: zahl(o.groesse, 0.6, 1.8, 1),
      haeufigkeit: zahl(o.haeufigkeit, 0.3, 3, 1),
      fallSichtbar: zahl(o.fallSichtbar, 0.2, 3, STANDARD.fallSichtbar),
      verschwimmen: zahl(o.verschwimmen, 0.2, 3, STANDARD.verschwimmen)
    };
    // laufende Tropfen sofort mit anpassen (kein Warten auf neue)
    var vF = neu.tempo / aktuell.tempo, rF = neu.groesse / aktuell.groesse;
    tropfen.forEach(function (t) { t.vBasis *= vF; t.vZiel *= vF; t.rBasis *= rF; t.rZiel *= rF; });

    E.maxTropfen = neu.anzahl;
    E.maxTropfenHandy = Math.max(1, Math.ceil(neu.anzahl / 2));
    E.geschwindigkeit = BASIS.geschwindigkeit.map(function (v) { return v * neu.tempo; });
    E.groesse = BASIS.groesse.map(function (v) { return v * neu.groesse; });
    E.neuerTropfenMs = BASIS.neuerTropfenMs.map(function (v) { return v / neu.haeufigkeit; });
    E.klarSichtbarMs = neu.fallSichtbar * 1000;
    E.verschwimmDauerMs = neu.verschwimmen * 1000;
    if (tropfen.length > E.maxTropfen) tropfen.length = E.maxTropfen;
    naechster = Math.min(naechster, performance.now() + E.neuerTropfenMs[0]);

    aktuell = neu;
    if (aktiv !== neu.an) {
      aktiv = neu.an;
      if (!canvas) return aktuell;
      if (aktiv) { starten(); }
      else { stoppen(); tropfen = []; spuren = []; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }
    return aktuell;
  }

  window.SynthoraTropfen = {
    setze: setze,
    werte: function () { return Object.assign({}, aktuell); },
    standard: function () { return Object.assign({}, STANDARD); }
  };

  if (window.SynthoraPflanzen) init();
  else document.addEventListener('synthora:pflanzen', init, { once: true });
})();
