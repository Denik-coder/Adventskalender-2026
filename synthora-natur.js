/* =====================================================================
   Synthora – lebendige Orchideen auf der Startseite (Canvas)
   ---------------------------------------------------------------------
   * Phalaenopsis-Orchideen nach echten Vorbildern (6 echte Sorten + jede
     gemischte Farbe): Sepalen, runde Petalen mit Adernetz, Lippe mit
     Kallus und Ranken, Säule, Knospen, glänzende Blätter, Luftwurzeln
   * Alle Teile werden EINMAL hochauflösend gemalt und pro Bild nur bewegt
   * Bewegung: jedes Teil ist eine gedämpfte Feder, die vom Wind angetrieben
     wird. Der Wind ist aus Rauschen gebaut (wiederholt sich nie) und hat
     Böen, die weich anschwellen und über den Bildschirm wandern.
   * Jede Pflanze und jede Biene hat eine eigene kleine Leinwand
     -> viel weniger Bildpunkte pro Bild als eine bildschirmgroße Fläche
   * Wassertropfen: Linse, Haften-Gleiten, nasse Spur, Tropfen an der Spitze
   * Bienen: fliegen, prüfen Blüten, landen, krabbeln, putzen sich, trinken,
     drehen sich, ruhen auf Blättern, kreisen, jagen sich, fliehen vor der Maus
   Einstellbar: window.SynthoraTropfen / SynthoraBienen / SynthoraWind /
                SynthoraOrchideen  -> .setze(o) · .werte() · .standard()
   ===================================================================== */
(function () {
  'use strict';
  if (window.SynthoraOrchideen) return;          // nicht doppelt laden (Settings lädt die Datei auf Unterseiten nach)
  var ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===================== FARBEN DER ORCHIDEEN ===================== */
  /* Echte Sorten – Farben aus den Videos und dem Foto der schwarzen Orchidee */
  var SORTEN = {
    magenta: { name: 'Magenta', text: 'Kräftiges Magenta mit dunklen Adern – wie im Video',
      mitte: '#f6b4e6', grund: '#d1229f', rand: '#b0128a', saum: '#f6a8e6', ader: '#6e0558', sprenkel: 0.45, punkt: '#7a0860',
      lippe: '#a8086f', lippeHell: '#e4479f', seiten: '#7d0758', kallus: '#f6c21a', kallusPunkt: '#d0331c', saeule: '#fff0f4' },
    gefleckt: { name: 'Violett gesprenkelt', text: 'Lila mit dichten dunklen Sprenkeln zur Mitte hin',
      mitte: '#e9a6ec', grund: '#c157c9', rand: '#a83fb4', saum: '#e7b9ee', ader: '#7a2a86', sprenkel: 1, punkt: '#6d1470',
      lippe: '#9b1a7f', lippeHell: '#d64fb4', seiten: '#6f1268', kallus: '#f3c629', kallusPunkt: '#c4381d', saeule: '#fbeaf6' },
    weissrosa: { name: 'Weiß-Rosa', text: 'Weiße Blütenblätter mit rosa Adern und pinker Lippe',
      mitte: '#fffafd', grund: '#f8d6f2', rand: '#efb4e4', saum: '#fff4fc', ader: '#c45bbb', sprenkel: 0.05, punkt: '#b0389f',
      lippe: '#c0188c', lippeHell: '#ea6dbf', seiten: '#8d0e6b', kallus: '#f9c834', kallusPunkt: '#d9452a', saeule: '#ffffff',
      ao: 'rgba(150,60,130,0.18)', woelb: 'rgba(120,40,110,' },
    schwarz: { name: 'Schwarze Orchidee', text: 'Samtschwarz mit violettem Saum und leuchtend violettem Herz',
      mitte: '#8a3cc0', mitteBis: 0.22, grund: '#130a17', rand: '#0c060f', saum: '#1c0e26', ader: '#000000', aderStaerke: 0.7,
      sprenkel: 0, punkt: '#000000', glanz: 0.75, glitzer: 0.12, randLicht: '#8a4cc6', randBreite: 1.25, kanteHell: '#9c6cc8', kanteDunkel: '#000000',
      ao: null, woelb: 'rgba(0,0,0,', woelbHell: 'rgba(170,150,200,0.05)', durchscheinen: 'rgba(110,50,160,0.10)',
      lippe: '#1d1126', lippeHell: '#8d4fd0', seiten: '#2a0f3a', seitenHell: ['#f4eef8', '#b98be2'], seitenStreifen: '#2a0f3a',
      lippeSaum: '#e2d2ee', kallus: '#c9a25e', kallusHell: '#efd8a2', kallusDunkel: '#8a6430', kallusPunkt: '#3a2410',
      saeule: '#f7ede2', saeuleBasis: '#a462dc', knospe: '#2c1636', knospeHals: '#4a2a52' },
    weissgelb: { name: 'Weiß mit gelber Lippe', text: 'Reinweiß, die Lippe sonnengelb mit roten Streifen – aus dem Video',
      mitte: '#ffffff', grund: '#fbf9f5', rand: '#efe9df', saum: '#ffffff', ader: '#cdbfae', aderStaerke: 0.5, sprenkel: 0, punkt: '#c9a98a',
      lippe: '#f0a81e', lippeHell: '#ffd75a', seiten: '#c2471a', seitenHell: ['#fff8e2', '#ffe07a'], seitenStreifen: '#c8301c',
      kallus: '#ffd23a', kallusPunkt: '#d2401c', saeule: '#ffffff', saeuleBasis: '#f3e3c8', ao: 'rgba(120,100,70,0.16)', woelb: 'rgba(110,90,60,',
      durchscheinen: 'rgba(255,250,235,0.18)', kanteHell: '#ffffff', kanteDunkel: '#8a7a60', knospe: '#e9e4c8' },
    violettweiss: { name: 'Dunkelviolett, weißer Rand', text: 'Tiefes Violett mit hellem, fast weißem Saum – aus dem Video',
      mitte: '#8a3a9c', grund: '#5a1466', rand: '#c9a4d4', saum: '#fbf4fc', ader: '#2e0636', sprenkel: 0.3, punkt: '#2a0530',
      randLicht: '#f6eefa', randBreite: 2.6, lippe: '#4a0a52', lippeHell: '#b0409a', seiten: '#2c0434', kallus: '#f2c230', kallusPunkt: '#b02a18',
      saeule: '#f4e8f4', saeuleBasis: '#b878c8', knospe: '#7a2a86' }
  };
  var SORTEN_REIHE = ['magenta', 'gefleckt', 'weissrosa', 'schwarz', 'weissgelb', 'violettweiss'];

  function hexHsl(hex) {
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s * 100, l * 100];
  }
  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l);
    var f = function (n) { return Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  }
  /* Aus einer einzelnen Farbe eine ganze, natürlich wirkende Blüte ableiten */
  var paletteSpeicher = {};
  function ausFarbe(hex) {
    if (paletteSpeicher[hex]) return paletteSpeicher[hex];
    var c = hexHsl(hex), H = c[0], S = c[1], L = c[2];
    var grau = S < 12, dunkel = L < 24, hell = L > 84;
    var lipH = grau ? 322 : H, lipS = grau ? 70 : Math.max(55, S);
    var p = {
      mitte: hslHex(H, S * 0.65, dunkel ? L + 16 : Math.min(97, L + (100 - L) * 0.55)),
      grund: hex, rand: hslHex(H, Math.min(100, S * 1.05), L * 0.86),
      saum: hslHex(H, S * 0.6, dunkel ? L + 8 : Math.min(98, L + (100 - L) * 0.6)),
      ader: hslHex(H, Math.min(100, S + 10), hell ? 62 : Math.max(6, L * 0.45)), sprenkel: hell ? 0.05 : 0.35,
      punkt: hslHex(H, S, hell ? 55 : Math.max(8, L * 0.5)),
      lippe: hslHex(lipH, Math.min(100, lipS + 10), hell ? 42 : Math.max(14, L * 0.7)),
      lippeHell: hslHex(lipH, lipS, hell ? 62 : Math.min(80, L * 1.1 + 12)),
      seiten: hslHex(lipH, lipS, hell ? 30 : Math.max(9, L * 0.45)),
      kallus: '#f6c21a', kallusPunkt: '#d0331c', saeule: '#fff4f8', knospe: hslHex(H, S * 0.8, Math.max(20, L * 0.9))
    };
    if (hell) { p.ao = 'rgba(120,80,110,0.16)'; p.woelb = 'rgba(110,70,100,'; p.aderStaerke = 0.6; }
    if (dunkel) {
      p.glanz = 0.8; p.glitzer = 0.3; p.ao = null; p.woelb = 'rgba(0,0,0,';
      p.randLicht = hslHex(H, Math.max(40, S), 42); p.randBreite = 2; p.kanteHell = hslHex(H, 45, 62);
      p.mitte = hslHex(H, Math.max(45, S), 32); p.mitteBis = 0.22; p.lippeSaum = hslHex(H, 25, 86);
      p.seitenHell = ['#f4eef8', hslHex(H, 50, 70)];
    }
    paletteSpeicher[hex] = p;
    return p;
  }
  /* Blattfarben – nach dem Foto der fünf Orchideenblätter (Mittelfalte, eine Hälfte im Schatten, wachsiger Glanz) */
  var BLATT_SORTEN = {
    gruen: { name: 'Natürliches Grün', text: 'Glänzendes Grün wie bei echten Phalaenopsis',
      verlauf: ['#6f9c3c', '#3f7f2a', '#2f6a22', '#2a5c1f'], licht: '160,200,110', falte: '10,40,10', schatten: '0,20,5', ader: '200,235,160',
      glanz: '210,245,190', glanzStark: 1, rand: '190,230,150', randAlpha: 0.35, randBreite: 0.8, runzeln: 0.3, runzelHell: '225,255,210', runzelDunkel: '10,40,10', halb: 0, cyan: 0.07 },
    schwarz: { name: 'Schwarz', text: 'Wachsiges Schwarz mit silbrigem Glanz und Falten',
      verlauf: ['#2d2c30', '#1a191c', '#131215', '#0d0c0f'], licht: '62,62,70', falte: '0,0,0', schatten: '0,0,0', ader: '120,120,130',
      glanz: '200,200,214', glanzStark: 1.05, rand: '80,30,70', randAlpha: 0.7, randBreite: 1.3, runzeln: 1.1, runzelHell: '190,190,205', runzelDunkel: '0,0,0', halb: 0.5, cyan: 0.04 },
    magenta: { name: 'Magenta', text: 'Leuchtendes Magenta, im Licht rosa schimmernd',
      verlauf: ['#d8409a', '#c5167f', '#b11071', '#9d0c64'], licht: '255,150,205', falte: '90,0,50', schatten: '70,0,40', ader: '255,190,225',
      glanz: '255,180,222', glanzStark: 1.15, rand: '255,175,215', randAlpha: 0.3, randBreite: 0.9, runzeln: 0.8, runzelHell: '255,205,232', runzelDunkel: '90,0,50', halb: 0.38, cyan: 0.03 },
    violett: { name: 'Violett gesprenkelt', text: 'Lila mit unregelmäßigen dunklen Flecken',
      verlauf: ['#b977d8', '#a056c6', '#8f48b6', '#7e3da7'], licht: '235,200,255', falte: '50,0,70', schatten: '40,0,60', ader: '230,205,255',
      glanz: '235,210,255', glanzStark: 1, rand: '225,195,250', randAlpha: 0.3, randBreite: 0.9, runzeln: 0.7, runzelHell: '240,220,255', runzelDunkel: '50,0,70', halb: 0.34,
      sprenkel: 1, punkt: '#541769', cyan: 0.03 },
    weiss: { name: 'Weiß', text: 'Cremeweiß mit zartem rosa Schatten',
      verlauf: ['#fbf5ef', '#f7eff0', '#f3e9ec', '#eee2e7'], licht: '255,255,255', falte: '160,115,135', schatten: '150,105,125', ader: '220,190,200',
      glanz: '255,255,255', glanzStark: 0.8, rand: '255,255,255', randAlpha: 0.6, randBreite: 0.9, runzeln: 0.5, runzelHell: '255,255,255', runzelDunkel: '175,135,155', halb: 0.22, cyan: 0.04 },
    dunkelviolett: { name: 'Dunkelviolett, weißer Rand', text: 'Tiefes Aubergine mit scharfem cremeweißem Rand',
      verlauf: ['#501e5a', '#3e1647', '#35113e', '#2e0e36'], licht: '160,120,180', falte: '10,0,15', schatten: '5,0,10', ader: '170,130,190',
      glanz: '210,180,230', glanzStark: 1, rand: '120,80,140', randAlpha: 0.3, randBreite: 0.8, runzeln: 0.75, runzelHell: '215,190,235', runzelDunkel: '5,0,10', halb: 0.42,
      randWeiss: '#efe7d5', cyan: 0.02 }
  };
  var BLATT_REIHE = ['gruen', 'schwarz', 'magenta', 'violett', 'weiss', 'dunkelviolett'];
  function rgbStr(hex) { var c = hexRgb(hex); return c[0] + ',' + c[1] + ',' + c[2]; }
  var blattSpeicher = {};
  function blattAusFarbe(hex) {
    if (blattSpeicher[hex]) return blattSpeicher[hex];
    var c = hexHsl(hex), H = c[0], S = c[1], L = c[2], dunkel = L < 20, hell = L > 84;
    var b = { verlauf: [hslHex(H, S * 0.9, Math.min(96, L + 9)), hex, hslHex(H, S, L * 0.9), hslHex(H, S, L * 0.82)],
      licht: rgbStr(hslHex(H, S * 0.7, Math.min(95, L + 30))), falte: rgbStr(hslHex(H, S, L * 0.3)), schatten: rgbStr(hslHex(H, S, L * 0.25)),
      ader: rgbStr(hslHex(H, S * 0.6, Math.min(92, L + 28))), glanz: rgbStr(hslHex(H, S * 0.5, Math.min(97, L + 40))), glanzStark: 1.05,
      rand: rgbStr(hslHex(H, S * 0.6, Math.min(92, L + 28))), randAlpha: 0.32, randBreite: 0.9, runzeln: 0.7,
      runzelHell: rgbStr(hslHex(H, S * 0.5, Math.min(97, L + 38))), runzelDunkel: rgbStr(hslHex(H, S, L * 0.3)), halb: 0.36, cyan: 0.03 };
    if (dunkel) { b.licht = '62,62,70'; b.glanz = '200,200,214'; b.glanzStark = 1.05; b.runzeln = 1.05; b.runzelHell = '190,190,205'; b.halb = 0.5; }
    if (hell) { b.falte = '160,120,140'; b.schatten = '150,110,130'; b.runzelDunkel = '170,130,150'; b.halb = 0.22; b.glanzStark = 0.8; }
    blattSpeicher[hex] = b;
    return b;
  }
  function blattGueltig(v) { return typeof v === 'string' && (BLATT_SORTEN.hasOwnProperty(v) || /^#[0-9a-f]{6}$/i.test(v)); }
  function blattPalette(f) { return BLATT_SORTEN.hasOwnProperty(f) ? BLATT_SORTEN[f] : blattAusFarbe(String(f).toLowerCase()); }

  function farbeGueltig(v) { return typeof v === 'string' && (SORTEN.hasOwnProperty(v) || /^#[0-9a-f]{6}$/i.test(v)); }
  function palette(f) { return SORTEN.hasOwnProperty(f) ? SORTEN[f] : ausFarbe(String(f).toLowerCase()); }
  function F(S, k, std) { return S[k] !== undefined ? S[k] : std; }

  /* ===================== EINSTELLUNGEN ===================== */
  var STD = {
    tropfen: { an: true, anzahl: 6, tempo: 1, groesse: 1, haeufigkeit: 1, fallSichtbar: 0.9, verschwimmen: 1.1 },
    bienen: { an: true, anzahl: 3, tempo: 1, groesse: 1, verweilen: 1 },
    wind: { staerke: 1, boeen: true },
    orchideen: { or: 'schwarz', ur: 'schwarz', ul: 'schwarz', blaetter: { or: 'schwarz', ur: 'schwarz', ul: 'schwarz' } },
    groesse: { inhalt: 0.88, orchideen: 1, titel: 1, wuerfel: 1, kacheln: 1, pos: { titel: [0, 0], wuerfel: [0, 0], kacheln: [0, 0] } }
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
    wind: function (o) { return { staerke: zahl(o.staerke, 0, 2.5, 1), boeen: o.boeen !== false }; },
    orchideen: function (o) {
      var r = {};
      var bl = o.blaetter && typeof o.blaetter === 'object' ? o.blaetter : {};
      r.blaetter = {};
      ['or', 'ur', 'ul'].forEach(function (k) {
        r[k] = farbeGueltig(o[k]) ? (SORTEN.hasOwnProperty(o[k]) ? o[k] : o[k].toLowerCase()) : STD.orchideen[k];
        r.blaetter[k] = blattGueltig(bl[k]) ? (BLATT_SORTEN.hasOwnProperty(bl[k]) ? bl[k] : bl[k].toLowerCase()) : 'gruen';
      });
      return r;
    },
    groesse: function (o) {
      var p = o.pos && typeof o.pos === 'object' ? o.pos : {}, pos = {};
      ['titel', 'wuerfel', 'kacheln'].forEach(function (k) { var v = Array.isArray(p[k]) ? p[k] : [0, 0]; pos[k] = [zahl(v[0], -1, 1, 0), zahl(v[1], -1, 1, 0)]; });
      return { inhalt: zahl(o.inhalt, 0.6, 1.25, 0.88), orchideen: zahl(o.orchideen, 0.6, 1.5, 1),
               titel: zahl(o.titel, 0.6, 1.5, 1), wuerfel: zahl(o.wuerfel, 0.5, 1.6, 1), kacheln: zahl(o.kacheln, 0.6, 1.4, 1), pos: pos };
    }
  };
  var E = {};
  Object.keys(STD).forEach(function (k) { E[k] = JSON.parse(JSON.stringify(STD[k])); });
  function api(teil, nachher) {
    return {
      setze: function (o) {
        var alt = E[teil];
        // alte Speicherstände kennen nur Blütenfarben -> Blätter bleiben dort grün
        if (teil === 'orchideen' && o && (o.or || o.ur || o.ul) && !o.blaetter) o = Object.assign({ blaetter: { or: 'gruen', ur: 'gruen', ul: 'gruen' } }, o);
        E[teil] = PRUEF[teil](Object.assign({}, STD[teil], o || {}));
        if (nachher) nachher(alt, E[teil]);
        return JSON.parse(JSON.stringify(E[teil]));
      },
      werte: function () { return JSON.parse(JSON.stringify(E[teil])); },
      standard: function () { return JSON.parse(JSON.stringify(STD[teil])); }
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
  function klemm(v, a, b) { return v < a ? a : v > b ? b : v; }
  function glatt(x) { x = klemm(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }
  function leinwand(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function wahl(gewichte) {                         // gewichtete Zufallswahl: { name: gewicht }
    var summe = 0, k; for (k in gewichte) summe += gewichte[k];
    var x = zufall() * summe;
    for (k in gewichte) { x -= gewichte[k]; if (x <= 0) return k; }
    return k;
  }
  /* Rauschen: glatt, nicht periodisch -> Bewegung wiederholt sich nie */
  function hash(i) {
    i = Math.imul(i ^ 0x27d4eb2d, 0x165667b1); i ^= i >>> 15; i = Math.imul(i, 0x85ebca6b); i ^= i >>> 13;
    return (i >>> 0) / 2147483648 - 1;
  }
  function rauschen(x) { var i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); return mix(hash(i), hash(i + 1), u); }
  function fbm(x) { return rauschen(x) * 0.6 + rauschen(x * 2.07 + 17.31) * 0.28 + rauschen(x * 4.13 + 41.97) * 0.12; }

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

  /* ===================== MALER (einmalig, hochauflösend) ===================== */
  var U = 2;       // Bildpunkte je Entwurfseinheit beim Malen der Sprites
  function mitU(u, fn) { var alt = U; U = u; try { return fn(); } finally { U = alt; } }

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

  /* Blütenblatt (Petale/Sepale): Basis (0,0), Spitze bei (0,-len) */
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
  function maleBlatt(ctx, len, breite, basis, spitz, S, r, tau, dunkler, randStark) {
    var p = blattPfad(len, breite, basis, spitz), B = breite * U, Lx = len * U;
    ctx.save();
    ctx.shadowColor = 'rgba(20,0,20,0.45)'; ctx.shadowBlur = 5 * U; ctx.shadowOffsetY = 1.5 * U;
    ctx.fillStyle = S.grund; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    // Grundverlauf: Basis -> satt -> Rand
    var g = ctx.createRadialGradient(0, 0, len * 0.05 * U, 0, -len * 0.45 * U, len * 0.75 * U);
    g.addColorStop(0, S.mitte); g.addColorStop(F(S, 'mitteBis', 0.38), S.grund); g.addColorStop(0.85, S.rand); g.addColorStop(1, S.saum);
    ctx.fillStyle = g; ctx.fillRect(-B, -Lx * 1.1, B * 2, Lx * 1.2);
    // Wölbung: eine Seite im Licht, die andere schattig
    var w = ctx.createLinearGradient(-B * 0.6, 0, B * 0.6, 0);
    w.addColorStop(0, F(S, 'woelbHell', 'rgba(255,255,255,0.10)')); w.addColorStop(0.45, 'rgba(255,255,255,0)'); w.addColorStop(1, F(S, 'woelb', 'rgba(60,0,50,') + (0.22 + dunkler) + ')');
    ctx.fillStyle = w; ctx.fillRect(-B, -Lx * 1.1, B * 2, Lx * 1.2);
    // Schatten an der Basis (dort wölbt sich das Blatt nach hinten)
    var aoF = F(S, 'ao', 'rgba(70,0,55,0.35)');
    if (aoF) {
      var ao = ctx.createRadialGradient(0, 0, 0, 0, 0, len * 0.42 * U);
      ao.addColorStop(0, aoF); ao.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ao; ctx.fillRect(-B, -Lx * 0.5, B * 2, Lx * 0.6);
    }
    // Samtglanz (schwarze und sehr dunkle Sorten): breiter, silbrig-violetter Schimmer und feine Samtstruktur
    var glanz = F(S, 'glanz', 0);
    if (glanz) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      var sh = ctx.createLinearGradient(-B * 0.55, -Lx * 0.95, B * 0.45, -Lx * 0.15);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.36, 'rgba(95,86,112,' + 0.12 * glanz + ')');
      sh.addColorStop(0.5, 'rgba(160,152,180,' + 0.2 * glanz + ')'); sh.addColorStop(0.64, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh; ctx.fillRect(-B, -Lx * 1.1, B * 2, Lx * 1.2);
      for (var v = 0; v < len * breite * 0.35; v++) {
        ctx.fillStyle = 'rgba(190,175,215,' + (0.015 + r() * 0.035) * glanz + ')';
        ctx.fillRect((r() - 0.5) * B, -r() * Lx, 0.45 * U, 0.9 * U);
      }
      ctx.restore();
    }
    // Adern: viele feine Längsadern, fächerförmig von der Basis, dazu ein zartes Netz aus Queradern
    var n = Math.round(breite * 0.7), adern = [], st = F(S, 'aderStaerke', 1);
    ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var u = (i + 0.5) / n * 2 - 1, ex = u * breite * 0.5 * (1 + 0.06 * (r() - 0.5)), ey = -len * (0.97 - Math.pow(Math.abs(u), 1.6) * 0.3);
      var kx = ex * 0.62 + (r() - 0.5) * 2.5, ky = ey * 0.48;
      adern.push([u * basis * 0.32, kx, ky, ex, ey]);
      var ad = ctx.createLinearGradient(0, 0, ex * U, ey * U);
      ad.addColorStop(0, rgba(S.ader, 0.6 * st)); ad.addColorStop(0.5, rgba(S.ader, 0.34 * st)); ad.addColorStop(1, rgba(S.ader, 0.08 * st));
      ctx.strokeStyle = ad; ctx.lineWidth = (0.3 + r() * 0.25) * U;
      ctx.beginPath(); ctx.moveTo(u * basis * 0.32 * U, 0); ctx.quadraticCurveTo(kx * U, ky * U, ex * U, ey * U); ctx.stroke();
    }
    function aderPunkt(a, t) { var m = 1 - t; return [m * m * a[0] + 2 * m * t * a[1] + t * t * a[3], 2 * m * t * a[2] + t * t * a[4]]; }
    ctx.lineWidth = 0.22 * U;
    for (var j = 0; j < adern.length - 1; j++) {
      for (var z = 0; z < 4; z++) {
        if (r() < 0.35) continue;
        var t1 = 0.18 + r() * 0.65, A = aderPunkt(adern[j], t1), Bp = aderPunkt(adern[j + 1], t1 + (r() - 0.5) * 0.08);
        ctx.strokeStyle = rgba(S.ader, (0.16 * (1 - t1) + 0.05) * st);
        ctx.beginPath(); ctx.moveTo(A[0] * U, A[1] * U); ctx.lineTo(Bp[0] * U, Bp[1] * U); ctx.stroke();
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
    var gl = F(S, 'glitzer', 1);
    for (var qq = 0; qq < len * breite * 0.07 * gl; qq++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + r() * 0.22) + ')';
      ctx.fillRect((r() - 0.5) * B, -r() * Lx, 0.5 * U, 0.5 * U);
    }
    // Durchscheinen (Gegenlicht)
    var l = ctx.createRadialGradient(0, -Lx * 0.55, 0, 0, -Lx * 0.55, Lx * 0.55);
    l.addColorStop(0, F(S, 'durchscheinen', 'rgba(255,210,250,0.16)')); l.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = l; ctx.fillRect(-B, -Lx * 1.1, B * 2, Lx * 1.2);
    // weiche Kante: Licht von oben links streift den Rand, keine Kontur
    var kante = ctx.createLinearGradient(-B * 0.5, -Lx, B * 0.5, 0);
    kante.addColorStop(0, rgba(F(S, 'kanteHell', '#ffebfc'), 0.55)); kante.addColorStop(0.5, rgba(F(S, 'kanteHell', '#ffebfc'), 0.12)); kante.addColorStop(1, rgba(F(S, 'kanteDunkel', '#5a0046'), 0.25));
    ctx.strokeStyle = kante; ctx.lineWidth = 1.6 * U; ctx.filter = 'blur(' + (0.6 * U) + 'px)'; ctx.stroke(p);
    // farbiger Saum (z. B. violett bei der schwarzen Orchidee, weiß bei Dunkelviolett)
    if (S.randLicht) {
      ctx.strokeStyle = rgba(S.randLicht, 0.8); ctx.lineWidth = S.randBreite * (randStark || 1) * U; ctx.filter = 'blur(' + (0.7 * U) + 'px)'; ctx.stroke(p);
      ctx.strokeStyle = rgba(S.randLicht, 0.4); ctx.lineWidth = S.randBreite * 0.4 * (randStark || 1) * U; ctx.filter = 'none'; ctx.stroke(p);
    }
    ctx.filter = 'none';
    ctx.restore();
    if (tau) tauPerlen(ctx, p, [-breite / 2, -len, breite / 2, 0], Math.round(len * breite * 0.004 * tau), 0.5, 1.8, r);
  }

  /* Komplette Blüte als Sprite. Mittelpunkt = Säulenbasis. */
  function maleBluete(s, S, seed, tau) {
    var r = rng(seed);
    var R = s * 1.25, c = leinwand(R * 2 * U, R * 2 * U), ctx = c.getContext('2d');
    ctx.translate(R * U, R * U * 0.98);
    function teil(winkel, fn) { ctx.save(); ctx.rotate(winkel); fn(); ctx.restore(); }
    // seitliche Sepalen (hinten, nach unten) mit kräftigerem Saum, obere Sepale
    teil(Math.PI * 0.80, function () { maleBlatt(ctx, s * 0.92, s * 0.5, s * 0.14, 0.45, S, r, tau, 0.12, 1.9); });
    teil(-Math.PI * 0.80, function () { maleBlatt(ctx, s * 0.92, s * 0.5, s * 0.14, 0.45, S, r, tau, 0.12, 1.9); });
    teil(0.02, function () { maleBlatt(ctx, s * 1.06, s * 0.62, s * 0.15, 0.25, S, r, tau, 0.05, 1); });
    // große, runde Petalen links und rechts
    teil(-Math.PI * 0.45, function () { maleBlatt(ctx, s * 1.0, s * 1.15, s * 0.1, 0, S, r, tau, 0, 0.8); });
    teil(Math.PI * 0.45, function () { maleBlatt(ctx, s * 1.0, s * 1.15, s * 0.1, 0, S, r, tau, 0.08, 0.8); });
    maleLippe(ctx, s, S, r);
    maleSaeule(ctx, s, S);
    return { c: c, ox: R, oy: R * 0.98, u: U };
  }
  function maleLippe(ctx, s, S, r) {
    var u = U, sh = F(S, 'seitenHell', ['#fdeef0', '#f3c6dc']);
    // Seitenlappen: hochgewölbt, hell mit dunklen Streifen
    [-1, 1].forEach(function (seite) {
      var p = new Path2D();
      p.moveTo(seite * s * 0.05 * u, s * 0.08 * u);
      p.bezierCurveTo(seite * s * 0.32 * u, s * 0.12 * u, seite * s * 0.36 * u, -s * 0.12 * u, seite * s * 0.2 * u, -s * 0.2 * u);
      p.bezierCurveTo(seite * s * 0.12 * u, -s * 0.12 * u, seite * s * 0.08 * u, 0, seite * s * 0.04 * u, s * 0.05 * u);
      p.closePath();
      ctx.save();
      ctx.shadowColor = 'rgba(30,0,20,0.5)'; ctx.shadowBlur = 3 * u;
      var g = ctx.createLinearGradient(seite * s * 0.05 * u, s * 0.1 * u, seite * s * 0.3 * u, -s * 0.2 * u);
      g.addColorStop(0, sh[0]); g.addColorStop(0.5, sh[1]); g.addColorStop(1, S.lippeHell);
      ctx.fillStyle = g; ctx.fill(p);
      ctx.restore();
      ctx.save(); ctx.clip(p);
      for (var i = 0; i < 8; i++) {
        ctx.strokeStyle = rgba(F(S, 'seitenStreifen', S.seiten), 0.55 + r() * 0.3); ctx.lineWidth = (0.6 + r() * 0.4) * u;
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
    if (S.lippeSaum) {          // heller Saum nur an der Spitze des Mittellappens (schwarze Orchidee)
      var sg = ctx.createLinearGradient(0, s * 0.28 * u, 0, s * 0.56 * u);
      sg.addColorStop(0, rgba(S.lippeSaum, 0)); sg.addColorStop(0.6, rgba(S.lippeSaum, 0.85)); sg.addColorStop(1, rgba(S.lippeSaum, 0.95));
      ctx.strokeStyle = sg; ctx.lineWidth = 2.4 * u; ctx.filter = 'blur(' + 0.5 * u + 'px)'; ctx.stroke(m); ctx.filter = 'none';
    }
    ctx.restore();
    [-1, 1].forEach(function (seite) {
      ctx.strokeStyle = S.lippeSaum || S.lippe; ctx.lineWidth = 1.1 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(seite * s * 0.02 * u, s * 0.53 * u);
      ctx.bezierCurveTo(seite * s * 0.12 * u, s * 0.64 * u, seite * s * 0.2 * u, s * 0.6 * u, seite * s * 0.18 * u, s * 0.52 * u); ctx.stroke();
    });
    // Kallus: zweihöckrig, mit Punkten
    var k = new Path2D();
    k.moveTo(-s * 0.1 * u, s * 0.13 * u);
    k.bezierCurveTo(-s * 0.13 * u, s * 0.02 * u, -s * 0.06 * u, -s * 0.02 * u, -s * 0.02 * u, s * 0.04 * u);
    k.lineTo(s * 0.02 * u, s * 0.04 * u);
    k.bezierCurveTo(s * 0.06 * u, -s * 0.02 * u, s * 0.13 * u, s * 0.02 * u, s * 0.1 * u, s * 0.13 * u);
    k.quadraticCurveTo(0, s * 0.2 * u, -s * 0.1 * u, s * 0.13 * u);
    ctx.save();
    ctx.shadowColor = 'rgba(80,20,0,0.5)'; ctx.shadowBlur = 2 * u;
    var kg = ctx.createRadialGradient(0, s * 0.05 * u, 0, 0, s * 0.08 * u, s * 0.13 * u);
    kg.addColorStop(0, F(S, 'kallusHell', '#fff3a6')); kg.addColorStop(0.5, S.kallus); kg.addColorStop(1, F(S, 'kallusDunkel', '#d98c0a'));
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
    var u = U, basis = F(S, 'saeuleBasis', '#e6a9cf');
    ctx.save();
    ctx.shadowColor = 'rgba(60,0,40,0.55)'; ctx.shadowBlur = 3.5 * u; ctx.shadowOffsetY = 1.5 * u;
    var p = new Path2D();
    p.moveTo(-s * 0.05 * u, s * 0.04 * u);
    p.bezierCurveTo(-s * 0.075 * u, -s * 0.06 * u, -s * 0.05 * u, -s * 0.15 * u, 0, -s * 0.16 * u);
    p.bezierCurveTo(s * 0.05 * u, -s * 0.15 * u, s * 0.075 * u, -s * 0.06 * u, s * 0.05 * u, s * 0.04 * u);
    p.closePath();
    var g = ctx.createLinearGradient(0, s * 0.04 * u, 0, -s * 0.16 * u);
    g.addColorStop(0, basis); g.addColorStop(0.55, S.saeule); g.addColorStop(1, S.saeule);
    ctx.fillStyle = g; ctx.fill(p);
    var q = ctx.createLinearGradient(-s * 0.06 * u, 0, s * 0.06 * u, 0);
    q.addColorStop(0, 'rgba(90,20,70,0.25)'); q.addColorStop(0.4, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(90,20,70,0.2)');
    ctx.fillStyle = q; ctx.fill(p);
    ctx.restore();
    // Antherenkappe mit Glanzpunkt
    var a = ctx.createRadialGradient(-s * 0.012 * u, -s * 0.125 * u, 0, 0, -s * 0.11 * u, s * 0.045 * u);
    a.addColorStop(0, '#ffffff'); a.addColorStop(0.55, S.saeule); a.addColorStop(1, rgba(basis, 0.95));
    ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(0, -s * 0.11 * u, s * 0.04 * u, s * 0.035 * u, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(80,20,60,0.5)';          // Narbenhöhle unter der Kappe
    ctx.beginPath(); ctx.ellipse(0, -s * 0.045 * u, s * 0.022 * u, s * 0.016 * u, 0, 0, Math.PI * 2); ctx.fill();
  }

  /* Knospe: rundlich, grün an der Basis, zur Spitze in der Blütenfarbe */
  function maleKnospe(s, S, offen) {
    var c = leinwand(s * 2.4 * U, s * 2.6 * U), ctx = c.getContext('2d'), u = U;
    ctx.translate(s * 1.2 * u, s * 2.2 * u);
    var p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(-s * 0.95 * u, -s * 0.3 * u, -s * 0.8 * u, -s * 1.7 * u, 0, -s * 1.9 * u);
    p.bezierCurveTo(s * 0.8 * u, -s * 1.7 * u, s * 0.95 * u, -s * 0.3 * u, 0, 0);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 3 * u;
    var g = ctx.createLinearGradient(0, 0, 0, -s * 1.9 * u), kn = F(S, 'knospe', '#b35d9c');
    g.addColorStop(0, '#5f7f2c'); g.addColorStop(0.35, offen ? F(S, 'knospeHals', S.lippeHell) : '#8f8a3f'); g.addColorStop(1, offen ? S.grund : kn);
    ctx.fillStyle = g; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    var gl = ctx.createRadialGradient(-s * 0.3 * u, -s * 1.15 * u, 0, -s * 0.3 * u, -s * 1.15 * u, s * 0.8 * u);
    gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(-s * u, -2 * s * u, 2 * s * u, 2 * s * u);
    ctx.strokeStyle = 'rgba(60,20,40,0.35)'; ctx.lineWidth = 0.6 * u;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.2 * u); ctx.quadraticCurveTo(s * 0.25 * u, -s * 1.0 * u, 0, -s * 1.85 * u); ctx.stroke();
    if (S.randLicht) { ctx.strokeStyle = rgba(S.randLicht, 0.5); ctx.lineWidth = 1.4 * u; ctx.filter = 'blur(' + 0.6 * u + 'px)'; ctx.stroke(p); ctx.filter = 'none'; }
    ctx.restore();
    return { c: c, ox: s * 1.2, oy: s * 2.2, u: U };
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
  function maleLaub(len, breite, biegung, seed, tau, B) {
    B = B || BLATT_SORTEN.gruen;
    var r = rng(seed), rand = breite * 0.8 + Math.abs(biegung);
    var c = leinwand((len * 1.06 + 8) * U, (rand * 2 + 8) * U), ctx = c.getContext('2d');
    ctx.translate(4 * U, (rand + 4) * U);
    var p = laubPfad(len, breite, biegung), V = B.verlauf;
    function mitte(t) { return biegung * t * t; }
    ctx.save();
    ctx.shadowColor = 'rgba(0,10,5,0.55)'; ctx.shadowBlur = 6 * U; ctx.shadowOffsetY = 2 * U;
    ctx.fillStyle = V[1]; ctx.fill(p);
    ctx.restore();
    ctx.save(); ctx.clip(p);
    // Länge: Basis heller, Mitte satt, Spitze etwas dunkler
    var g = ctx.createLinearGradient(0, 0, len * U, 0);
    g.addColorStop(0, V[0]); g.addColorStop(0.25, V[1]); g.addColorStop(0.7, V[2]); g.addColorStop(1, V[3]);
    ctx.fillStyle = g; ctx.fillRect(0, -rand * U, len * 1.1 * U, rand * 2 * U);
    // Breite: eine Hälfte im Licht, scharfe Mittelfalte, die andere Hälfte im Schatten (wie auf dem Foto)
    var n = 30, h = B.halb || 0;
    for (var i = 0; i <= n; i++) {
      var x = len * i / n, yb = mitte(x / len);
      var q = ctx.createLinearGradient(0, (yb - breite * 0.55) * U, 0, (yb + breite * 0.55) * U);
      q.addColorStop(0, 'rgba(' + B.licht + ',' + (0.22 + h * 0.15) + ')'); q.addColorStop(0.4, 'rgba(' + B.licht + ',' + (h * 0.12) + ')');
      q.addColorStop(0.49, 'rgba(' + B.licht + ',' + (h * 0.18) + ')'); q.addColorStop(0.5, 'rgba(' + B.falte + ',0.5)');
      q.addColorStop(0.52, 'rgba(' + B.schatten + ',' + (0.08 + h * 0.4) + ')'); q.addColorStop(1, 'rgba(' + B.schatten + ',' + (0.35 + h * 0.35) + ')');
      ctx.fillStyle = q; ctx.fillRect(x * U, (yb - breite) * U, (len / n + 0.6) * U, breite * 2 * U);
    }
    // feine Längsadern
    ctx.lineWidth = 0.35 * U;
    for (var v = -6; v <= 6; v++) {
      if (!v) continue;
      ctx.strokeStyle = 'rgba(' + B.ader + ',' + (0.05 + r() * 0.05) + ')';
      ctx.beginPath();
      for (var t = 0; t <= 1.001; t += 0.05) {
        var X = len * t, Y = mitte(t) + v / 7 * breite * 0.48 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.95 + 0.15);
        if (t === 0) ctx.moveTo(X * U, Y * U); else ctx.lineTo(X * U, Y * U);
      }
      ctx.stroke();
    }
    // wachsige Runzeln: feine, leicht gebogene Streifen von der Mittelrippe zum Rand
    var nr = Math.round(len * breite * 0.03 * (B.runzeln || 0));
    ctx.lineCap = 'round';
    for (var k = 0; k < nr; k++) {
      var tt = 0.06 + r() * 0.86, seite = r() < 0.5 ? -1 : 1, x0 = len * tt, y0 = mitte(tt);
      var lang = breite * (0.25 + r() * 0.25), x1 = x0 + lang * (0.5 + r() * 0.5), y1 = y0 + seite * lang * (0.7 + r() * 0.3);
      var hellSeite = seite < 0;
      ctx.strokeStyle = hellSeite ? 'rgba(' + B.runzelHell + ',' + (0.04 + r() * 0.09) + ')' : 'rgba(' + B.runzelDunkel + ',' + (0.06 + r() * 0.1) + ')';
      ctx.lineWidth = (0.25 + r() * 0.5) * U;
      ctx.beginPath(); ctx.moveTo((x0 + 1) * U, (y0 + seite * 1.2) * U);
      ctx.quadraticCurveTo((x0 + x1) / 2 * U, (y0 + seite * lang * 0.25) * U, x1 * U, y1 * U); ctx.stroke();
    }
    // Flecken (gesprenkelte Sorte): unregelmäßig, mal einzeln, mal in Gruppen
    var ns = Math.round(len * breite * 0.016 * (B.sprenkel || 0));
    for (var f = 0; f < ns; f++) {
      var tf = 0.08 + r() * 0.88, qf = (r() - 0.5) * 0.85, fx = len * tf, fy = mitte(tf) + qf * breite;
      ctx.fillStyle = rgba(B.punkt || '#000000', 0.35 + r() * 0.5);
      ctx.beginPath(); ctx.ellipse(fx * U, fy * U, (0.5 + r() * 1.6) * U, (0.35 + r() * 1.1) * U, r() * 3, 0, Math.PI * 2); ctx.fill();
      if (r() < 0.35) { ctx.beginPath(); ctx.ellipse((fx + 1.4) * U, (fy + (r() - 0.5) * 2) * U, (0.3 + r() * 0.7) * U, (0.25 + r() * 0.5) * U, r() * 3, 0, Math.PI * 2); ctx.fill(); }
    }
    // Mittelrippe als feine helle Linie (Falte)
    ctx.strokeStyle = 'rgba(' + B.ader + ',0.25)'; ctx.lineWidth = 0.7 * U;
    ctx.beginPath(); for (var m = 0; m <= 1.001; m += 0.05) { var mx = len * m * 0.97; ctx[m ? 'lineTo' : 'moveTo'](mx * U, (mitte(m) + 0.6) * U); } ctx.stroke();
    // Glanzband (wachsige Oberfläche) – breit und weich
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var gs = B.glanzStark || 1;
    for (var hh = 0; hh < 18; hh++) {
      var t1 = 0.12 + hh * 0.045, X1 = len * t1, Y1 = mitte(t1) - breite * (0.2 + 0.05 * Math.sin(hh));
      var hg = ctx.createRadialGradient(X1 * U, Y1 * U, 0, X1 * U, Y1 * U, breite * 0.33 * U);
      hg.addColorStop(0, 'rgba(' + B.glanz + ',' + (0.08 * gs) + ')'); hg.addColorStop(1, 'rgba(' + B.glanz + ',0)');
      ctx.fillStyle = hg; ctx.fillRect((X1 - breite) * U, (Y1 - breite) * U, breite * 2 * U, breite * 2 * U);
    }
    ctx.strokeStyle = 'rgba(' + B.glanz + ',' + (0.16 * gs) + ')'; ctx.lineWidth = breite * 0.12 * U; ctx.lineCap = 'round';
    ctx.filter = 'blur(' + (breite * 0.06 * U) + 'px)';
    ctx.beginPath();
    for (var e = 0.18; e <= 0.86; e += 0.04) ctx[e === 0.18 ? 'moveTo' : 'lineTo'](len * e * U, (mitte(e) - breite * (0.2 + 0.06 * Math.sin(e * 9))) * U);
    ctx.stroke();
    ctx.filter = 'none';
    ctx.restore();
    if (B.cyan) { ctx.strokeStyle = 'rgba(120,220,240,' + B.cyan + ')'; ctx.lineWidth = 2 * U; ctx.stroke(p); }
    // scharfer cremeweißer Rand (Dunkelviolett) mit feiner dunkler Linie davor
    if (B.randWeiss) {
      ctx.strokeStyle = 'rgba(20,0,25,0.55)'; ctx.lineWidth = 4.8 * U; ctx.stroke(p);
      ctx.strokeStyle = B.randWeiss; ctx.lineWidth = 3.4 * U; ctx.stroke(p);
    }
    ctx.restore();
    ctx.save(); ctx.clip(p);
    ctx.strokeStyle = 'rgba(' + B.rand + ',' + B.randAlpha + ')'; ctx.lineWidth = B.randBreite * U; ctx.stroke(p);
    ctx.restore();
    if (tau) tauPerlen(ctx, p, [0, -rand, len, rand], Math.round(len * breite * 0.0035 * tau), 0.6, 2.6, r);
    return { c: c, ox: 4, oy: rand + 4, u: U };
  }

  /* ===================== PFLANZEN (Aufbau nach Vorbild) ===================== */
  /* Entwurfsboxen: 'or' oben rechts (hängend), 'ur' unten rechts, 'ul' unten links */
  var GRUPPEN = [
    { id: 'or', name: 'oben rechts', w: 420, h: 640, seed: 11, haengend: true,
      basis: [405, -14],
      blaetter: [{ w: 116, L: 208, B: 60, h: 26 }, { w: 144, L: 212, B: 64, h: 34 }, { w: 167, L: 192, B: 57, h: 24 }, { w: 98, L: 140, B: 48, h: 16, vorne: true }],
      wurzeln: [[[400, 0], [415, 90], [400, 170], [420, 260]], [[392, 4], [372, 70], [384, 140]]],
      rispen: [{ pts: [[392, 6], [330, 34], [276, 96], [256, 184], [262, 270], [252, 350], [256, 430], [250, 500]],
                 blueten: [[0.3, 46, -0.15], [0.42, 50, 0.12], [0.53, 46, -0.1], [0.63, 43, 0.14, -9], [0.742, 40, -0.12, 9], [0.832, 36, 0.1]],
                 knospen: [[0.9, 9, 1], [0.95, 7, 0], [0.99, 5, 0]], biegung: 0.32 }] },
    { id: 'ur', name: 'unten rechts', w: 430, h: 460, seed: 23,
      basis: [366, 456],
      blaetter: [{ w: -171, L: 236, B: 64, h: 26, vorne: true }, { w: -149, L: 214, B: 62, h: 30 }, { w: -58, L: 176, B: 56, h: 26 }, { w: -26, L: 150, B: 52, h: 22, vorne: true }],
      wurzeln: [[[352, 446], [306, 418], [270, 444]]],
      // langer Bogen nach links und ein kürzerer, steiler Stiel dahinter – jede Blüte: [Stelle, Größe, Drehung, seitlicher Abstand]
      rispen: [{ pts: [[372, 444], [388, 392], [394, 338], [386, 288], [364, 246], [330, 218], [298, 208]],
                 blueten: [[0.67, 38, 0.16, 8], [0.88, 30, -0.14, -6]],
                 knospen: [[0.95, 7, 0], [1, 5, 0]], biegung: 0.2 },
               { pts: [[360, 446], [352, 404], [334, 364], [300, 334], [254, 316], [204, 310], [152, 316], [106, 334], [68, 360]],
                 blueten: [[0.3, 48, 0.12, 10], [0.45, 40, -0.1, -15], [0.6, 45, 0.08, 14], [0.745, 34, -0.14, -12], [0.87, 28, 0.16, 8]],
                 knospen: [[0.93, 9, 1], [0.97, 7, 0], [1, 5, 0]], biegung: 0.22 }] },
    { id: 'ul', name: 'unten links', w: 380, h: 560, seed: 37,
      basis: [52, 556],
      blaetter: [{ w: -9, L: 238, B: 66, h: 30, vorne: true }, { w: -36, L: 214, B: 62, h: 32 }, { w: -68, L: 150, B: 52, h: 20 }, { w: -158, L: 140, B: 50, h: 18, vorne: true }],
      wurzeln: [[[62, 548], [112, 524], [146, 550]], [[44, 548], [10, 514], [-6, 536]]],
      rispen: [{ pts: [[78, 544], [116, 480], [160, 434], [210, 408], [258, 404], [296, 418]],
                 blueten: [[0.6, 41, -0.1, 6], [0.8, 32, 0.14, -8]],
                 knospen: [[0.91, 8, 1], [1, 5, 0]], biegung: 0.24 },
               { pts: [[64, 544], [88, 466], [106, 392], [112, 326], [104, 266], [84, 216], [54, 184], [20, 172]],
                 blueten: [[0.44, 47, -0.1, 14], [0.565, 38, 0.12, -16], [0.69, 43, -0.08, 14], [0.81, 34, 0.1, -10], [0.91, 27, -0.12, 6]],
                 knospen: [[0.95, 7, 0], [1, 5, 0]], biegung: 0.2 }] }
  ];

  /* Bildschirmposition der Boxen – auf breiten Bildschirmen größer */
  function boxen(W, H, faktor) {
    var klein = W <= 600, mittel = W <= 960, g = faktor || E.groesse.orchideen;
    var f = mittel ? 1 : klemm(1.12 * Math.sqrt(W / 1440), 1.12, 1.5);
    function hoehe(id) {
      if (klein) return { or: 0.42 * H, ur: 0.22 * H, ul: 0.27 * H }[id];
      if (mittel) return { or: Math.min(0.62 * H * g, 520 * g, 0.95 * H), ur: Math.min(0.38 * H * g, 340 * g), ul: Math.min(0.46 * H * g, 400 * g) }[id];
      return { or: Math.min(0.92 * H * g, 760 * f * g, 0.98 * H), ur: Math.min(0.6 * H * g, 470 * f * g, 0.8 * H), ul: Math.min(0.72 * H * g, 560 * f * g, 0.9 * H) }[id];
    }
    var deckkraft = klein ? 0.55 : mittel ? 0.85 : 1;
    return GRUPPEN.map(function (g) {
      var h = hoehe(g.id), s = h / g.h, w = g.w * s;
      var x = g.id === 'ul' ? -6 : W - w + (g.id === 'or' ? (klein ? 40 : 10) : 6);
      var y = g.id === 'or' ? 0 : H - h + 6;
      return { x: x, y: y, s: s, w: w, h: h, alpha: deckkraft };
    });
  }

  /* Handy: Orchideen bekommen feste Plätze in der Seite (scrollen mit, springen nicht) –
     die hängende neben dem Würfel, die beiden anderen im freien Streifen unter dem Text */
  var MOBIL_BREITE = 760, mobil = false;
  function mobilLayout(W) {
    var kopf = document.querySelector('.kopf'), buehne = document.querySelector('main.start .buehne'),
        unter = document.querySelector('main.start .hero p.unter'), titel = document.querySelector('main.start .kacheln-titel'), hero = document.querySelector('main.start .hero');
    if (!buehne || !unter || !titel || !hero) return null;
    var sy = window.scrollY;
    function oben(el) { return el.getBoundingClientRect().top + sy; }
    var yTop = kopf ? kopf.offsetHeight : 0, bB = oben(buehne) + buehne.offsetHeight;
    var text = unter.offsetParent ? unter : document.querySelector('main.start .hero-text');       // Unterzeile kann ausgeblendet sein
    var yS = oben(text) + text.offsetHeight + 6, yB = titel.offsetParent === null ? oben(hero) + hero.offsetHeight + 24 : oben(titel) - 4, streifen = Math.max(110, yB - yS);
    var f = Math.min(1.2, E.groesse.orchideen);
    var hOr = Math.min(bB - yTop, W * 1.25) * f, sOr = hOr / 640;
    var hUl = streifen / 0.8 * f, sUl = hUl / 560;
    var sUr = Math.min(streifen / 0.42 / 460, 0.55 * W / 400) * f, hUr = 460 * sUr;
    return { H: Math.floor(yB), boxen: [
      { s: sOr, w: 420 * sOr, h: hOr, x: W - 420 * sOr + 36 * sOr, y: yTop - 8, alpha: 0.95 },
      { s: sUr, w: 400 * sUr, h: hUr, x: W - 400 * sUr + 6, y: yB - hUr + 4, alpha: 0.95 },
      { s: sUl, w: 380 * sUl, h: hUl, x: -6, y: yB - hUl + 4, alpha: 0.95 }] };
  }
  var aktuelleBoxen = null;
  function layoutBerechnen() {
    W = window.innerWidth;
    mobil = W <= MOBIL_BREITE && !!document.querySelector('main.start .hero');
    document.body.classList.toggle('natur-mobil', mobil);       // macht unter dem Text Platz für die Orchideen
    var m = mobil ? mobilLayout(W) : null;
    if (m) { H = m.H; huelle.style.height = H + 'px'; aktuelleBoxen = m.boxen; }
    else { mobil = false; document.body.classList.remove('natur-mobil'); huelle.style.height = ''; H = window.innerHeight; aktuelleBoxen = boxen(W, H); }
    return aktuelleBoxen;
  }

  /* Pflanze aufbauen: Geometrie + Federn + gemalte Teile */
  function bauePflanze(g, box, farbe, tau, blattFarbe) {
    var r = rng(g.seed);
    var p = { g: g, box: box, farbe: farbe, blaetter: [], rispen: [], wurzeln: g.wurzeln };
    g.blaetter.forEach(function (bl) {
      var a = bl.w * Math.PI / 180;
      var bieg = bl.h * (Math.cos(a) >= 0 ? 1 : -1) * (g.haengend ? 0.6 : 1);
      p.blaetter.push({ a: a, akt: a, L: bl.L, B: bl.B, bieg: bieg, vorne: !!bl.vorne, seed: r() * 1000,
                        steif: 0.035 + r() * 0.02, f: { q: 0, v: 0, a: 0 }, w0: 2 * Math.PI * (0.45 + r() * 0.2), zeta: 0.3 + r() * 0.1 });
    });
    g.rispen.forEach(function (rs) {
      var pts = catmull(rs.pts, 46), seg = [];
      for (var i = 0; i < pts.length - 1; i++) seg.push({ l: Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), a: Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) });
      var rispe = { pts: pts, seg: seg, biegung: rs.biegung, blueten: [], knospen: [], seed: r() * 1000,
                    m1: { q: 0, v: 0, a: 0 }, m2: { q: 0, v: 0, a: 0 }, w1: 2 * Math.PI * (0.28 + r() * 0.08), w2: 2 * Math.PI * (0.7 + r() * 0.15),
                    akt: pts.map(function (q) { return q.slice(); }), wink: seg.map(function (s) { return s.a; }) };
      rs.blueten.forEach(function (bd, bi) {
        rispe.blueten.push({ t: bd[0], s: bd[1], dreh: bd[2], quer: bd[3] || 0, seite: bi % 2 ? 1 : -1, gier: 0.84 + r() * 0.16, seed: r() * 1000, nr: g.seed * 97 + bi,
                             f: { q: 0, v: 0, a: 0 }, w0: 2 * Math.PI * (0.9 + r() * 0.4), zeta: 0.11 + r() * 0.05 });
      });
      rs.knospen.forEach(function (kd, ki) {
        rispe.knospen.push({ t: kd[0], s: kd[1], offen: !!kd[2], seite: ki % 2 ? 1 : -1, seed: r() * 1000,
                             f: { q: 0, v: 0, a: 0 }, w0: 2 * Math.PI * (1.4 + r() * 0.5), zeta: 0.14 });
      });
      p.rispen.push(rispe);
    });
    malePflanze(p, farbe, tau, blattFarbe);
    return p;
  }
  function malePflanze(p, farbe, tau, blattFarbe) {
    var S = palette(farbe), g = p.g, bf = blattFarbe || p.blattFarbe || 'gruen', BP = blattPalette(bf);
    p.farbe = farbe; p.blattFarbe = bf;
    p.blaetter.forEach(function (bl, i) {
      var key = U + '|' + tau + '|' + bf;
      if (!bl.sp || bl.spKey !== key) { bl.sp = maleLaub(bl.L, bl.B, bl.bieg, g.seed * 31 + i, tau, BP); bl.spKey = key; }
    });
    p.rispen.forEach(function (rs) {
      rs.blueten.forEach(function (b) { b.sp = maleBluete(b.s, S, b.nr, tau ? 0.7 : 0); });
      rs.knospen.forEach(function (k) { k.sp = maleKnospe(k.s, S, k.offen); });
    });
  }

  /* ===================== WIND ===================== */
  var boeen = [], naechsteBoe = 5;
  function windBei(t, x) {               // x in CSS-Pixeln -> { w: gesamt, turb: schneller Anteil }
    var st = E.wind.staerke * (ruhig ? 0.35 : 1);
    if (!st) return NULL_WIND;
    var tl = t - x / 700;                 // Wind und Böen wandern von links nach rechts über den Bildschirm
    var mittel = 0.5 + 0.28 * fbm(tl * 0.031 + 3.7);
    var turb = 0.26 * fbm(tl * 0.27 + 11.1) + 0.08 * fbm(tl * 0.63 + 29.4);
    var g = 0;
    if (E.wind.boeen) {
      for (var i = 0; i < boeen.length; i++) {
        var b = boeen[i], u = (tl - b.t) / b.dauer;
        if (u > 0 && u < 1) g += b.a * (u < 0.3 ? glatt(u / 0.3) : glatt((1 - u) / 0.7)) * (1 + 0.3 * fbm(tl * 0.8 + b.seed));
      }
    }
    return { w: st * (mittel + turb + g), turb: st * (turb + g * 0.35) };
  }
  var NULL_WIND = { w: 0, turb: 0 };
  function boeenPflegen(t) {
    if (t > naechsteBoe) {
      boeen.push({ t: t, dauer: zw(3.5, 8), a: zw(0.35, 1.0), seed: zw(0, 500) });
      naechsteBoe = t + zw(7, 22);
    }
    if (boeen.length && t - boeen[0].t > 30) boeen.shift();
  }

  /* ===================== PHYSIK (feste Schritte, 120 pro Sekunde) ===================== */
  function feder(f, ziel, w0, zeta, dt, extra) {
    f.a = -w0 * w0 * (f.q - ziel) - 2 * zeta * w0 * f.v + (extra || 0);
    f.v += f.a * dt; f.q += f.v * dt;
  }
  function rispenForm1(i, n) { return Math.pow((i + 1) / n, 1.3); }
  function rispenForm2(i, n) { var x = (i + 1) / n; return x < 0.45 ? 0 : Math.pow((x - 0.45) / 0.55, 2); }
  function physik(dt, t) {
    boeenPflegen(t);
    pflanzen.forEach(function (p) {
      var bx = p.box.x + p.g.basis[0] * p.box.s;
      p.blaetter.forEach(function (bl) {
        var w = windBei(t, bx + Math.cos(bl.a) * bl.L * 0.6 * p.box.s);
        var ziel = bl.steif * (-Math.sin(bl.a)) * w.w * 1.3 + 0.018 * fbm(t * 0.4 + bl.seed) * E.wind.staerke;
        feder(bl.f, ziel, bl.w0, bl.zeta, dt);
      });
      p.rispen.forEach(function (rs) {
        var spitze = rs.pts[rs.pts.length - 1];
        var w = windBei(t, p.box.x + spitze[0] * p.box.s);
        feder(rs.m1, rs.biegung * 0.85 * w.w, rs.w1, 0.16, dt);
        feder(rs.m2, rs.biegung * 0.45 * w.turb + 0.02 * fbm(t * 0.5 + rs.seed) * E.wind.staerke, rs.w2, 0.2, dt);
        var tr = function (b, gewicht) {
          var i = Math.min(rs.seg.length - 1, Math.floor(b.t * rs.seg.length)), n = rs.seg.length;
          var basisBeschl = rs.m1.a * rispenForm1(i, n) + rs.m2.a * rispenForm2(i, n);    // der Stiel ruckt -> Blüte schwingt nach
          var a0 = rs.seg[i].a + Math.PI / 2;
          var wb = windBei(t, p.box.x + rs.pts[i][0] * p.box.s);
          var ziel = (-Math.sin(a0)) * wb.w * 0.09 * gewicht + 0.04 * fbm(t * 0.55 + b.seed) * E.wind.staerke;
          feder(b.f, ziel, b.w0, b.zeta, dt, -basisBeschl * 0.55);
        };
        rs.blueten.forEach(function (b) { tr(b, 1); });
        rs.knospen.forEach(function (k) { tr(k, 0.7); });
      });
    });
  }

  /* ===================== POSE PRO BILD ===================== */
  function pose() {
    pflanzen.forEach(function (p) { posePflanze(p); });
  }
  function posePflanze(p) {
    p.blaetter.forEach(function (bl) { bl.akt = bl.a + bl.f.q; });
    p.rispen.forEach(function (rs) {
      var n = rs.seg.length, x = rs.pts[0][0], y = rs.pts[0][1];
      rs.akt[0][0] = x; rs.akt[0][1] = y;
      for (var i = 0; i < n; i++) {
        var a0 = rs.seg[i].a;
        var a = a0 + (-Math.sin(a0)) * (rs.m1.q * rispenForm1(i, n) + rs.m2.q * rispenForm2(i, n));
        rs.wink[i] = a;
        x += Math.cos(a) * rs.seg[i].l; y += Math.sin(a) * rs.seg[i].l;
        rs.akt[i + 1][0] = x; rs.akt[i + 1][1] = y;
      }
      rs.blueten.forEach(function (b) { bluetenPose(rs, b, b.s * 0.42, false); });
      rs.knospen.forEach(function (k) { bluetenPose(rs, k, k.s * 0.6, true); });
    });
  }
  function rispenPunkt(rs, t) {
    var x = t * (rs.akt.length - 1), i = Math.min(rs.akt.length - 2, Math.floor(x)), f = x - i;
    return { p: [mix(rs.akt[i][0], rs.akt[i + 1][0], f), mix(rs.akt[i][1], rs.akt[i + 1][1], f)], a: rs.wink[Math.min(rs.wink.length - 1, i)] };
  }
  function bluetenPose(rs, b, stiel, knospe) {
    var q = rispenPunkt(rs, b.t);
    // Seite einmal aus der Ruhelage bestimmen – sonst springt die Blüte bei fast senkrechtem Stiel hin und her
    if (b.unten === undefined) { var i0 = Math.min(rs.seg.length - 1, Math.floor(b.t * rs.seg.length)); b.unten = Math.cos(rs.seg[i0].a) >= 0 ? 1 : -1; }
    var unten = b.unten;
    var schw = b.f.q;
    var na = q.a + unten * Math.PI / 2 * (knospe ? 0.55 : 0.85) + b.seite * 0.25 + schw;
    b.stiel0 = q.p;
    var qx = b.quer || 0;                      // seitlicher Abstand: Blüten sitzen abwechselnd links und rechts vom Stiel
    b.pos = [q.p[0] + Math.cos(na) * stiel - Math.sin(q.a) * qx, q.p[1] + Math.sin(na) * stiel + Math.cos(q.a) * qx];
    b.rot = knospe ? na - Math.PI / 2 : (b.dreh || 0) + schw * 1.5;
  }

  /* ===================== ZEICHNEN ===================== */
  /* Z = aktuelles Ziel: { ctx, ox, oy (CSS-Pixel-Ursprung der Leinwand), dpr } */
  var Z = null, ctx = null;
  function setzeZiel(z) { Z = z; ctx = z.ctx; }
  function sprite(sp, p, x, y, rot, sx, sy) {
    var k = p.box.s * Z.dpr, X = (p.box.x + x * p.box.s - Z.ox) * Z.dpr, Y = (p.box.y + y * p.box.s - Z.oy) * Z.dpr, c = Math.cos(rot), s = Math.sin(rot);
    ctx.setTransform(k * c * sx, k * s * sx, -k * s * sy, k * c * sy, X, Y);
    ctx.drawImage(sp.c, -sp.ox, -sp.oy, sp.c.width / sp.u, sp.c.height / sp.u);
  }
  function pflanzenRaum(p) { var k = p.box.s * Z.dpr; ctx.setTransform(k, 0, 0, k, (p.box.x - Z.ox) * Z.dpr, (p.box.y - Z.oy) * Z.dpr); }
  function rispeZeichnen(p, rs) {
    pflanzenRaum(p);
    var a = rs.akt, n = a.length, stueck = 6;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Stiel: dunkel grün-violett, zur Spitze dünner – in wenigen Stücken gezeichnet
    for (var i = 0; i < n - 1; i += stueck) {
      var f = i / (n - 1), e = Math.min(n - 1, i + stueck);
      ctx.strokeStyle = 'rgb(' + Math.round(mix(58, 92, f)) + ',' + Math.round(mix(64, 58, f)) + ',' + Math.round(mix(44, 70, f)) + ')';
      ctx.lineWidth = mix(4.4, 1.8, f);
      ctx.beginPath(); ctx.moveTo(a[i][0], a[i][1]);
      for (var j = i + 1; j <= e; j++) ctx.lineTo(a[j][0], a[j][1]);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,240,200,0.16)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(a[0][0] - 1, a[0][1]); for (var m = 1; m < n; m++) ctx.lineTo(a[m][0] - 1, a[m][1]); ctx.stroke();
    for (var q = 6; q < n * 0.5; q += 7) {          // Knoten mit kleinen Hochblättern
      var ang = rs.wink[q];
      ctx.fillStyle = 'rgba(96,84,60,0.95)';
      ctx.beginPath(); ctx.moveTo(a[q][0], a[q][1]);
      ctx.lineTo(a[q][0] + Math.cos(ang + 0.6) * 6, a[q][1] + Math.sin(ang + 0.6) * 6);
      ctx.lineTo(a[q][0] + Math.cos(ang) * 4, a[q][1] + Math.sin(ang) * 4); ctx.fill();
    }
    ctx.strokeStyle = 'rgb(110,112,70)'; ctx.lineWidth = 1.5;     // Blütenstielchen
    ctx.beginPath();
    rs.blueten.concat(rs.knospen).forEach(function (b) {
      ctx.moveTo(b.stiel0[0], b.stiel0[1]);
      ctx.quadraticCurveTo(mix(b.stiel0[0], b.pos[0], 0.3), mix(b.stiel0[1], b.pos[1], 0.8), b.pos[0], b.pos[1]);
    });
    ctx.stroke();
  }
  function wurzelnZeichnen(p) {
    pflanzenRaum(p);
    ctx.lineCap = 'round';
    p.wurzeln.forEach(function (w) {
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
  function pflanzeZeichnen(p, aBlatt, aBluete) {
    var A = aBlatt === undefined ? 1 : aBlatt, B = aBluete === undefined ? 1 : aBluete;
    ctx.globalAlpha = A;
    p.blaetter.forEach(function (bl) { if (!bl.vorne) sprite(bl.sp, p, p.g.basis[0], p.g.basis[1], bl.akt, 1, 1); });
    wurzelnZeichnen(p);
    ctx.globalAlpha = B;
    p.rispen.forEach(function (rs) {
      rispeZeichnen(p, rs);
      rs.knospen.forEach(function (kn) { sprite(kn.sp, p, kn.pos[0], kn.pos[1], kn.rot, 1, 1); });
      rs.blueten.forEach(function (b) { sprite(b.sp, p, b.pos[0], b.pos[1], b.rot, b.gier, 1); });
    });
    ctx.globalAlpha = A;
    p.blaetter.forEach(function (bl) { if (bl.vorne) sprite(bl.sp, p, p.g.basis[0], p.g.basis[1], bl.akt, 1, 1); });
    ctx.globalAlpha = 1;
  }

  /* ===================== ZUSTAND DER SEITE ===================== */
  var huelle = null, dpr = 1, W = 0, H = 0, pflanzen = [], fertig = false;

  /* Welt-Koordinaten (CSS-Pixel) von Punkten auf Blüten und Blättern */
  function blueteWelt(p, b, lx, ly) {
    var c = Math.cos(b.rot), s = Math.sin(b.rot);
    lx *= b.gier;
    return [p.box.x + (b.pos[0] + lx * c - ly * s) * p.box.s, p.box.y + (b.pos[1] + lx * s + ly * c) * p.box.s];
  }
  function blattWelt(p, bl, u, quer) {
    var x = bl.L * u, y = bl.bieg * u * u + quer * bl.B;
    var c = Math.cos(bl.akt), s = Math.sin(bl.akt);
    return [p.box.x + (p.g.basis[0] + x * c - y * s) * p.box.s, p.box.y + (p.g.basis[1] + x * s + y * c) * p.box.s];
  }

  /* ===================== WASSERTROPFEN ===================== */
  var tropfen = [], spuren = [], naechsterTropfen = 0, wege = [];
  function wegePunkte() {
    var l = [];
    pflanzen.forEach(function (p) {
      p.blaetter.forEach(function (bl) {
        l.push({ p: p, art: 'blatt', punkt: function (u) { return blattWelt(p, bl, 0.32 + u * 0.66, -0.1 * Math.min(1, (0.32 + u * 0.66) / 0.5)); } });
      });
      p.rispen.forEach(function (rs) {
        rs.blueten.forEach(function (b) {
          [[Math.PI * 0.8, 0.9], [-Math.PI * 0.8, 0.9], [0, 0.56]].forEach(function (d, di) {
            l.push({ p: p, art: 'bluete', punkt: function (u) {
              if (di < 2) { var len = b.s * mix(0.25, d[1], u); return blueteWelt(p, b, Math.sin(d[0]) * len, -Math.cos(d[0]) * len); }
              return blueteWelt(p, b, 0, b.s * mix(0.15, d[1], u));
            } });
          });
        });
      });
    });
    return l;
  }
  function wegAbwaerts(w) {
    var a = w.punkt(0.05), b = w.punkt(1);
    return b[1] - a[1] > Math.abs(b[0] - a[0]) * 0.25 && b[1] > 0 && b[1] < H && b[0] > 0 && b[0] < W;
  }
  function neuerTropfen(jetzt) {
    var kandidaten = wege.filter(wegAbwaerts);
    if (!kandidaten.length) return;
    var w = kandidaten[Math.floor(zufall() * kandidaten.length)];
    var s = w.p.box.s * E.tropfen.groesse;
    tropfen.push({ w: w, u: zw(0, 0.35), zustand: 'gleiten', r: 0, rZiel: zw(2.6, 4.2) * s * (w.art === 'bluete' ? 0.85 : 1),
                   v: 0, vBasis: zw(0.06, 0.12) * E.tropfen.tempo, haftet: 0, x: 0, y: 0, vx: 0, vy: 0, wachs: 0, spur: null });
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
        var q = d.w.punkt(Math.min(1, d.u));
        d.x = q[0]; d.y = q[1];
        d.r = Math.min(d.rZiel, d.r + dt * d.rZiel * 2.2);
      }
      if (d.zustand === 'gleiten') {
        if (d.haftet > 0) d.haftet -= dt;                 // Haften und Gleiten
        else {
          d.v = mix(d.v, d.vBasis * (0.6 + 0.8 * Math.abs(fbm(jetzt / 900 + d.rZiel))), 0.08);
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
        if (d.wachs > d.haengeZeit) { d.zustand = 'fallen'; d.fallStart = jetzt; d.vy = 0; d.vx = 0; if (d.spur) d.spur.ende = jetzt; }
        return true;
      }
      d.vy = Math.min(480, d.vy + 620 * dt);             // Fallen: Schwerkraft mit Luftwiderstand, Wind trägt seitlich
      d.vx = mix(d.vx, windBei(t, d.x).w * 30, 0.05);
      d.x += d.vx * dt; d.y += d.vy * dt;
      var alter = jetzt - d.fallStart, klar = E.tropfen.fallSichtbar * 1000, versch = E.tropfen.verschwimmen * 1000;
      d.unschaerfe = alter < klar ? 0 : Math.min(1, (alter - klar) / versch);
      return d.y < H + 40 && d.unschaerfe < 1;
    });
    spuren = spuren.filter(function (s) { return !s.ende || jetzt - s.ende < 4000; });
  }
  function spurenZeichnen(p, jetzt) {
    ctx.setTransform(Z.dpr, 0, 0, Z.dpr, -Z.ox * Z.dpr, -Z.oy * Z.dpr);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    spuren.forEach(function (s) {
      if (s.w.p !== p || s.u1 - s.u0 < 0.01) return;
      var a = s.ende ? 1 - (jetzt - s.ende) / 4000 : 1;
      ctx.beginPath();
      for (var u = s.u0, n = 0; u <= s.u1 + 1e-6; u += 0.025, n++) { var q = s.w.punkt(Math.min(u, s.u1)); ctx[n ? 'lineTo' : 'moveTo'](q[0], q[1]); }
      ctx.strokeStyle = 'rgba(0,20,10,' + (0.12 * a) + ')'; ctx.lineWidth = s.r * 0.9; ctx.stroke();
      ctx.strokeStyle = 'rgba(225,245,255,' + (0.2 * a) + ')'; ctx.lineWidth = s.r * 0.35; ctx.stroke();
    });
  }
  /* Ein Tropfen wirkt wie eine Linse: er zeigt die Umgebung verkleinert und kopfüber */
  function tropfenZeichnen(p, d) {
    var k = Z.dpr, r = d.r * k, x = (d.x - Z.ox) * k, y = (d.y - Z.oy) * k;
    if (r < 0.6) return;
    var streck = d.zustand === 'fallen' ? 1 + Math.min(0.5, d.vy / 900) : d.zustand === 'haengen' ? 1 + 0.25 * Math.min(1, d.wachs / d.haengeZeit) : 1.06;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = d.zustand === 'fallen' ? 1 - d.unschaerfe : 1;
    if (d.zustand !== 'fallen') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(x + r * 0.3, y + r * 0.45, r * 1.05, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    }
    var form = new Path2D();
    if (d.zustand === 'haengen') {          // Tropfenform: oben angeheftet, unten rund
      var hals = r * (0.9 + 0.8 * Math.min(1, d.wachs / d.haengeZeit));
      form.moveTo(x, y - r * 0.2);
      form.bezierCurveTo(x - r * 0.35, y + hals * 0.3, x - r, y + hals * 0.55, x - r, y + hals);
      form.arc(x, y + hals, r, Math.PI, 0, true);
      form.bezierCurveTo(x + r, y + hals * 0.55, x + r * 0.35, y + hals * 0.3, x, y - r * 0.2);
      y = y + hals;
    } else form.ellipse(x, y, r, r * streck, 0, 0, Math.PI * 2);
    if (p.fl && p.fl.schnapp) {            // Linse aus dem (halb aufgelösten) Schnappschuss der Leinwand
      var L = r * 2.6 * 0.5;
      ctx.save(); ctx.clip(form);
      ctx.fillStyle = 'rgba(170,210,190,0.18)'; ctx.fill(form);
      ctx.setTransform(-1, 0, 0, -1, x, y);
      ctx.drawImage(p.fl.schnapp, x * 0.5 - L, y * 0.5 - L, L * 2, L * 2, -r * 1.05, -r * 1.05 * streck, r * 2.1, r * 2.1 * streck);
      ctx.restore();
    }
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
    if (d.zustand === 'fallen' && d.unschaerfe > 0) {
      var u = d.unschaerfe, h = ctx.createRadialGradient(x, y, 0, x, y, r * (1.6 + u * 3));
      h.addColorStop(0, 'rgba(210,235,255,' + (0.25 * (1 - u)) + ')'); h.addColorStop(1, 'rgba(210,235,255,0)');
      ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x, y, r * (1.6 + u * 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ===================== BIENEN ===================== */
  var BIENE_L = 30;                 // Körperlänge in Entwurfseinheiten (Blüte ~ 100 breit) – etwas größer als in echt, damit man sie sieht
  var bienen = [], bienenTeile = null, maus = { x: -9999, y: -9999, t: -99 };

  /* Körperteile (ohne Beine, Fühler, Flügel – die bewegen sich) – Einheit: Körperlänge 1 */
  function maleBruststueckKopf() {
    var u = U * BIENE_L, c = leinwand(0.62 * u, 0.46 * u), x = c.getContext('2d'), r = rng(5);
    x.translate(0.14 * u, 0.24 * u);
    function ell(cx, cy, rx, ry, rot) { var p = new Path2D(); p.ellipse(cx * u, cy * u, rx * u, ry * u, rot || 0, 0, Math.PI * 2); return p; }
    // Brust: pelzig braun-orange
    var br = x.createRadialGradient(0.06 * u, -0.04 * u, 0, 0.08 * u, 0.01 * u, 0.17 * u);
    br.addColorStop(0, '#d2a05a'); br.addColorStop(0.55, '#956023'); br.addColorStop(1, '#4a2c0c');
    x.fillStyle = br; x.fill(ell(0.08, 0.01, 0.15, 0.14));
    for (var h = 0; h < 140; h++) {
      var a = r() * Math.PI * 2, rr = 0.12 + r() * 0.05;
      x.strokeStyle = 'rgba(' + Math.round(200 + r() * 45) + ',' + Math.round(150 + r() * 55) + ',' + Math.round(80 + r() * 45) + ',' + (0.3 + r() * 0.4) + ')';
      x.lineWidth = 0.008 * u;
      x.beginPath(); x.moveTo((0.08 + Math.cos(a) * rr * 0.8) * u, (0.01 + Math.sin(a) * rr * 0.8) * u);
      x.lineTo((0.08 + Math.cos(a) * (rr + 0.04)) * u, (0.01 + Math.sin(a) * (rr + 0.04)) * u); x.stroke();
    }
    // Kopf mit großem Facettenauge
    x.fillStyle = '#1b130c'; x.fill(ell(0.28, 0.04, 0.09, 0.11, -0.2));
    var au = x.createRadialGradient(0.29 * u, -0.005 * u, 0, 0.3 * u, 0.01 * u, 0.08 * u);
    au.addColorStop(0, '#3e3226'); au.addColorStop(1, '#1d150e');
    x.fillStyle = au; x.fill(ell(0.3, 0.01, 0.056, 0.08, -0.25));
    x.fillStyle = 'rgba(255,255,255,0.6)'; x.fill(ell(0.285, -0.03, 0.013, 0.02));
    x.fillStyle = 'rgba(210,180,120,0.5)'; x.fill(ell(0.34, 0.1, 0.03, 0.018, 0.4));     // Kiefer
    return { c: c, ox: 0.14 * BIENE_L, oy: 0.24 * BIENE_L, u: U };
  }
  function maleHinterleib() {
    var u = U * BIENE_L, c = leinwand(0.66 * u, 0.5 * u), x = c.getContext('2d');
    x.translate(0.62 * u, 0.17 * u);
    var ab = new Path2D(); ab.ellipse(-0.3 * u, 0.08 * u, 0.3 * u, 0.175 * u, 0.18, 0, Math.PI * 2);
    var g = x.createLinearGradient(0, -0.1 * u, 0, 0.3 * u);
    g.addColorStop(0, '#e3a84a'); g.addColorStop(0.55, '#ba741f'); g.addColorStop(1, '#5c3208');
    x.fillStyle = g; x.fill(ab);
    x.save(); x.clip(ab);
    for (var i = 0; i < 4; i++) {
      var bx = (-0.14 - i * 0.11) * u;
      x.fillStyle = 'rgba(30,18,8,0.9)';
      x.beginPath(); x.ellipse(bx, 0.08 * u, 0.045 * u, 0.22 * u, 0.18, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(235,200,120,0.35)';
      x.beginPath(); x.ellipse(bx + 0.045 * u, 0.08 * u, 0.012 * u, 0.2 * u, 0.18, 0, Math.PI * 2); x.fill();
    }
    var hl = x.createRadialGradient(-0.28 * u, -0.02 * u, 0, -0.28 * u, -0.02 * u, 0.2 * u);
    hl.addColorStop(0, 'rgba(255,240,210,0.45)'); hl.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = hl; x.fillRect(-0.65 * u, -0.3 * u, 0.8 * u, 0.6 * u);
    x.restore();
    x.fillStyle = '#2a190a'; x.beginPath(); x.ellipse(-0.6 * u, 0.12 * u, 0.02 * u, 0.012 * u, 0.4, 0, Math.PI * 2); x.fill();   // Stachelspitze
    return { c: c, ox: 0.62 * BIENE_L, oy: 0.17 * BIENE_L, u: U };
  }
  function bienenSkala() {
    if (!pflanzen.length) return 1;
    var s = 0; pflanzen.forEach(function (p) { s += p.box.s; });
    return s / pflanzen.length * E.bienen.groesse;
  }
  function bienenTeileBauen() {
    var uB = Math.min(5, Math.max(1.2, bienenSkala() * dpr * 1.25));
    if (bienenTeile && Math.abs(bienenTeile.u - uB) / uB < 0.15) return;
    mitU(uB, function () { bienenTeile = { u: uB, brust: maleBruststueckKopf(), leib: maleHinterleib() }; });
  }

  /* Ziele */
  function alleBlueten() {
    var l = [];
    pflanzen.forEach(function (p, pi) { p.rispen.forEach(function (rs) { rs.blueten.forEach(function (b) { l.push({ art: 'bluete', p: p, pi: pi, b: b }); }); }); });
    return l;
  }
  function sichtbar(q) { return q[0] > 20 && q[0] < W - 20 && q[1] > 70 && q[1] < H - 20; }
  function zielPunkt(z, lx, ly) {            // Landepunkt eines Ziels (CSS-Pixel)
    if (z.art === 'bluete') return blueteWelt(z.p, z.b, lx, ly);
    if (z.art === 'blatt') return blattWelt(z.p, z.bl, z.u + lx, -0.18 + ly);
    return [z.x, z.y];
  }
  function neueBlume(alt) {
    var bl = alleBlueten().filter(function (z) { return sichtbar(blueteWelt(z.p, z.b, 0, 0)); });
    if (!bl.length) return null;
    if (alt && alt.art === 'bluete' && zufall() < 0.7) {
      var gleich = bl.filter(function (z) { return z.pi === alt.pi && z.b !== alt.b; });
      if (gleich.length) return gleich[Math.floor(zufall() * gleich.length)];
    }
    return bl[Math.floor(zufall() * bl.length)];
  }
  function neuesBlatt() {
    var l = [];
    pflanzen.forEach(function (p) { p.blaetter.forEach(function (bl) { var z = { art: 'blatt', p: p, bl: bl, u: zw(0.45, 0.8) }; if (sichtbar(zielPunkt(z, 0, 0))) l.push(z); }); });
    return l.length ? l[Math.floor(zufall() * l.length)] : null;
  }
  function landeStelle(z) {                   // wo auf der Blüte/dem Blatt sitzt die Biene?
    if (z.art === 'blatt') return [0, 0];
    var s = z.b.s;
    if (zufall() < 0.68) return [zw(-0.04, 0.04) * s, zw(0.12, 0.2) * s];              // Lippe (häufigster Landeplatz)
    var a = (zufall() < 0.5 ? -1 : 1) * Math.PI * 0.45, d = zw(0.4, 0.62) * s;            // auf einem Petal
    return [Math.sin(a) * d, -Math.cos(a) * d];
  }

  function neueBiene(amRand) {
    var s = bienenSkala();
    var c = document.createElement('canvas');
    c.className = 'natur-biene'; c.setAttribute('aria-hidden', 'true');
    huelle.appendChild(c);
    var bi = { el: c, cx: c.getContext('2d'), x: 0, y: 0, vx: 0, vy: 0, blick: 1, pitch: 0, seed: zw(0, 1000), pollen: zufall() < 0.65,
               zustand: 'fliegen', zeit: 0, dauer: 0, ziel: null, lokal: [0, 0], heading: 0, gang: 0, flip: 1, beine: 0, fluegel: 1, gehV: 0,
               akt: null, aktZeit: 0, aktDauer: 0, sitzDauer: 0, fluchtT: 0, kopf: 0, ruessel: 0, putz: 0, ducken: 0, groesse: 0 };
    var start = neueBlume(null);
    if (amRand || !start) { randStart(bi); }
    else { var q = blueteWelt(start.p, start.b, 0, 0); bi.x = q[0] + zw(-220, 220) * s; bi.y = q[1] + zw(-160, 60) * s; }
    bi.ziel = neueBlume(null);
    return bi;
  }
  function randStart(bi) {
    var seite = wahl({ links: 1, rechts: 1, oben: 0.6 });
    bi.x = seite === 'links' ? -40 : seite === 'rechts' ? W + 40 : zw(0.15, 0.85) * W;
    bi.y = seite === 'oben' ? 40 : zw(0.25, 0.8) * H;
    bi.vx = seite === 'links' ? 120 : seite === 'rechts' ? -120 : 0; bi.vy = seite === 'oben' ? 80 : 0;
  }
  function bienenAbgleichen() {
    if (!huelle) return;
    var soll = !E.bienen.an ? 0 : (W < 600 ? Math.max(1, Math.ceil(E.bienen.anzahl / 2)) : E.bienen.anzahl);
    while (bienen.length > soll) { var b = bienen.pop(); b.el.remove(); }
    while (bienen.length < soll && alleBlueten().length) bienen.push(neueBiene(false));
    bienenTeileBauen();
    bienen.forEach(groesseBiene);
  }
  function groesseBiene(bi) {
    var s = bienenSkala(), seite = BIENE_L * 1.9 * s;
    if (Math.abs(bi.groesse - seite) < 0.5) return;
    bi.groesse = seite;
    bi.el.style.width = bi.el.style.height = seite + 'px';
    bi.el.width = bi.el.height = Math.ceil(seite * dpr);
  }

  /* Entscheidung nach dem Abflug: wohin als Nächstes? */
  function weiter(bi, vorher) {
    var w = wahl({ blume: 0.62, blatt: 0.1, kreisen: 0.12, raus: 0.1, jagen: bienen.length > 1 ? 0.06 : 0 });
    bi.zeit = 0;
    if (w === 'blatt') { var bl = neuesBlatt(); if (bl) { bi.ziel = bl; bi.zustand = 'fliegen'; return; } }
    if (w === 'kreisen') {
      var z = neueBlume(vorher) || vorher, m = z ? zielPunkt(z, 0, 0) : [W * 0.8, H * 0.5];
      bi.zustand = 'kreisen'; bi.kreis = { m: m, r: zw(40, 95) * bienenSkala(), w: (zufall() < 0.5 ? -1 : 1) * zw(1.6, 2.6), a: Math.atan2(bi.y - m[1], bi.x - m[0]) };
      bi.dauer = zw(2.5, 5.5); bi.ziel = z; return;
    }
    if (w === 'raus') {
      bi.zustand = 'raus'; var links = bi.x < W / 2;
      bi.ausgang = [links ? -80 : W + 80, Math.max(60, bi.y + zw(-200, 120))]; return;
    }
    if (w === 'jagen') {
      var andere = bienen.filter(function (o) { return o !== bi && o.zustand !== 'weg'; });
      if (andere.length) { bi.zustand = 'jagen'; bi.beute = andere[Math.floor(zufall() * andere.length)]; bi.dauer = zw(1.4, 2.8); return; }
    }
    bi.ziel = neueBlume(vorher); bi.zustand = 'fliegen';
  }
  /* Tätigkeiten auf der Blüte */
  function neueTaetigkeit(bi) {
    var z = bi.ziel, aufBlatt = z && z.art === 'blatt';
    var a = wahl(aufBlatt ? { putzen: 0.4, putzenHinten: 0.25, pause: 0.25, fluegel: 0.1 }
                          : { krabbeln: 0.3, trinken: 0.24, putzen: 0.16, putzenHinten: 0.08, fluegel: 0.08, drehen: 0.08, pause: 0.06 });
    bi.akt = a; bi.aktZeit = 0;
    if (a === 'krabbeln') {
      var s = z.b.s, w = zw(0, Math.PI * 2), d = zw(0.05, 0.4) * s;
      bi.lokalZiel = [klemm(Math.cos(w) * d, -0.5 * s, 0.5 * s), klemm(0.1 * s + Math.sin(w) * d * 0.8, -0.4 * s, 0.4 * s)];
      bi.aktDauer = 3;
    } else bi.aktDauer = { trinken: zw(1.4, 3.4), putzen: zw(1.4, 3), putzenHinten: zw(1, 2.2), fluegel: 0.5, drehen: 0.9, pause: zw(0.6, 1.8) }[a];
    if (a === 'drehen') bi.blick = -bi.blick;          // die Drehung selbst läuft weich über bi.flip
  }

  function bienenSchritt(dt, t) {
    var tempo = E.bienen.tempo * (ruhig ? 0.6 : 1), s = bienenSkala();
    bienen.forEach(function (bi, nr) {
      bi.zeit += dt;
      var w = windBei(t, bi.x);
      // Maus zu nah? -> erschrecken und wegfliegen
      if (bi.zustand !== 'weg' && bi.zustand !== 'flucht' && t - maus.t < 1.2 && Math.hypot(maus.x - bi.x, maus.y - bi.y) < 110 * Math.max(0.8, s)) {
        var dx = bi.x - maus.x, dy = bi.y - maus.y, dd = Math.hypot(dx, dy) || 1;
        bi.zustand = 'flucht'; bi.zeit = 0; bi.dauer = zw(0.7, 1.3);
        bi.vx = dx / dd * 340 * s * tempo; bi.vy = dy / dd * 340 * s * tempo - 60 * s;
      }
      // Blickrichtung: dreht sich weich um (wie ein Körper, der sich wendet) statt umzuklappen
      bi.flip = mix(bi.flip, bi.blick, 1 - Math.exp(-dt * (bi.zustand === 'sitzen' ? 4.5 : 5.5)));
      var fliegt = bi.zustand !== 'sitzen' && bi.zustand !== 'landen' && bi.zustand !== 'abheben' && bi.zustand !== 'weg';
      if (fliegt) {
        var ziel = null, vmax = 170 * s * tempo, nahHalt = 0;
        if (bi.zustand === 'fliegen') {
          if (!bi.ziel) { bi.ziel = neueBlume(null); if (!bi.ziel) return; }
          var zp = zielPunkt(bi.ziel, 0, 0);
          ziel = [zp[0] + bi.blick * 26 * s, zp[1] - 28 * s];
          var d = Math.hypot(ziel[0] - bi.x, ziel[1] - bi.y);
          if (d < 24 * s) { bi.zustand = 'pruefen'; bi.zeit = 0; bi.dauer = zw(0.6, 2.2); }
          nahHalt = 1;
        } else if (bi.zustand === 'pruefen') {
          var zp2 = zielPunkt(bi.ziel, 0, 0);
          // Schweben mit kleinen Ausweichbewegungen: die Biene „schaut sich die Blüte an“
          ziel = [zp2[0] + bi.blick * 24 * s + fbm(t * 0.8 + bi.seed) * 10 * s, zp2[1] - 26 * s + fbm(t * 0.65 + bi.seed + 50) * 7 * s];
          vmax = 50 * s * tempo; nahHalt = 1;
          bi.blick = zp2[0] > bi.x ? 1 : -1;
          if (bi.zeit > bi.dauer) {
            if (zufall() < 0.75 || bi.ziel.art === 'blatt') { bi.zustand = 'landen'; bi.zeit = 0; bi.von = [bi.x, bi.y]; bi.vonV = [bi.vx, bi.vy]; bi.lokal = landeStelle(bi.ziel); bi.ruessel = 0; bi.landDauer = zw(1.0, 1.4) / Math.sqrt(tempo); }
            else { bi.ziel = neueBlume(bi.ziel); bi.zustand = 'fliegen'; bi.zeit = 0; }     // diese Blüte gefällt ihr nicht
          }
        } else if (bi.zustand === 'kreisen') {
          var k = bi.kreis; k.a += k.w * dt * tempo;
          ziel = [k.m[0] + Math.cos(k.a) * k.r, k.m[1] + Math.sin(k.a) * k.r * 0.6 - 20 * s];
          vmax = 200 * s * tempo; nahHalt = 0.4;
          if (bi.zeit > bi.dauer) { bi.zustand = 'fliegen'; bi.zeit = 0; if (!bi.ziel) bi.ziel = neueBlume(null); }
        } else if (bi.zustand === 'jagen') {
          var o = bi.beute;
          ziel = o ? [o.x - (o.vx > 0 ? 1 : -1) * 30 * s, o.y + 8 * s] : [bi.x, bi.y];
          vmax = 260 * s * tempo;
          if (bi.zeit > bi.dauer || !o || o.zustand === 'weg') { bi.zustand = 'fliegen'; bi.zeit = 0; bi.ziel = neueBlume(null); }
        } else if (bi.zustand === 'raus') {
          ziel = bi.ausgang; vmax = 220 * s * tempo;
          if (bi.x < -50 || bi.x > W + 50 || bi.y < -50) { bi.zustand = 'weg'; bi.zeit = 0; bi.dauer = zw(3, 12); bi.el.style.visibility = 'hidden'; return; }
        } else if (bi.zustand === 'flucht') {
          bi.vx *= 1 - dt * 0.9; bi.vy *= 1 - dt * 0.9;
          if (bi.zeit > bi.dauer) { bi.zustand = 'fliegen'; bi.zeit = 0; bi.ziel = neueBlume(null); }
        }
        if (ziel) {
          var dx2 = ziel[0] - bi.x, dy2 = ziel[1] - bi.y, d2 = Math.hypot(dx2, dy2) || 1;
          var sp = Math.min(vmax, nahHalt ? d2 * 1.8 + 14 * s : vmax);
          // Suchflug: weiche, nie gleiche Schlenker (Rauschen statt Sinus)
          var wa = (bi.zustand === 'pruefen' ? 0.25 : 1) * 75 * s;
          var zvx = dx2 / d2 * sp + fbm(t * 0.9 + bi.seed) * wa, zvy = dy2 / d2 * sp + fbm(t * 1.1 + bi.seed + 31) * wa * 0.8;
          // Abstand zu anderen Bienen halten (außer beim Jagen)
          bienen.forEach(function (o) {
            if (o === bi || o.zustand === 'weg' || bi.zustand === 'jagen') return;
            var ex = bi.x - o.x, ey = bi.y - o.y, ed = Math.hypot(ex, ey);
            if (ed < 45 * s && ed > 0.01) { zvx += ex / ed * 120 * s; zvy += ey / ed * 120 * s; }
          });
          // weich beschleunigen und bremsen (begrenzte Beschleunigung, wie eine echte Biene)
          var nach = 1 - Math.exp(-dt * (bi.zustand === 'pruefen' ? 3.2 : 2.2));
          var ax = (zvx - bi.vx) * nach, ay = (zvy - bi.vy) * nach, am = Math.hypot(ax, ay), amax = 520 * s * tempo * dt;
          if (am > amax) { ax *= amax / am; ay *= amax / am; }
          bi.vx += ax; bi.vy += ay;
        }
        bi.vx += w.w * 22 * s * dt * 2; bi.vy += (w.turb * 10 * s) * dt;           // Wind trägt mit
        bi.x += bi.vx * dt; bi.y += bi.vy * dt;
        if (bi.zustand !== 'pruefen' && Math.abs(bi.vx) > 25 * s) bi.blick = bi.vx > 0 ? 1 : -1;
        bi.pitch = mix(bi.pitch, klemm(Math.atan2(bi.vy, Math.abs(bi.vx) + 30 * s) * 0.8, -0.6, 0.6), 1 - Math.exp(-dt * 6));
        bi.fluegel = Math.min(1, bi.fluegel + dt * 4); bi.beine = Math.max(0, bi.beine - dt * 2.5); bi.ducken = mix(bi.ducken, 0, 0.1);
        return;
      }
      if (bi.zustand === 'weg') {
        if (bi.zeit > bi.dauer) { randStart(bi); bi.zustand = 'fliegen'; bi.zeit = 0; bi.ziel = neueBlume(null); bi.el.style.visibility = ''; }
        return;
      }
      var lp;
      if (bi.zustand === 'landen') {
        // Landeanflug: weich abbremsen, kurz über der Stelle schweben, Beine ausstrecken, sanft aufsetzen
        var f = Math.min(1, bi.zeit / bi.landDauer), e = glatt(f);
        lp = zielPunkt(bi.ziel, bi.lokal[0], bi.lokal[1]);
        var schweb = 7 * s * (1 - glatt((f - 0.55) / 0.45));                    // die letzten Millimeter langsam
        var bx = bi.von[0] + bi.vonV[0] * bi.landDauer * 0.25 * f * (1 - f) * 2;   // Restschwung klingt aus
        bi.x = mix(bx, lp[0], e) + fbm(t * 0.9 + bi.seed) * 2 * s * (1 - f);
        bi.y = mix(bi.von[1], lp[1] - schweb, e);
        bi.pitch = mix(bi.pitch, -0.12 * (1 - f), 0.08);                         // Hinterleib leicht nach unten
        bi.beine = glatt((f - 0.3) / 0.55);
        bi.fluegel = 1;
        if (f >= 1) { bi.zustand = 'sitzen'; bi.zeit = 0; bi.sitzDauer = zw(3, 8) * E.bienen.verweilen; neueTaetigkeit(bi); }
        return;
      }
      if (bi.zustand === 'abheben') {
        // Abflug: Flügel entfalten, kurz vibrieren, Beine einziehen, langsam steigen, dann beschleunigen
        var fa = Math.min(1, bi.zeit / bi.abDauer), ea = glatt((fa - 0.25) / 0.75);
        lp = bi.ziel.art === 'blatt' ? zielPunkt(bi.ziel, 0, 0) : zielPunkt(bi.ziel, bi.lokal[0], bi.lokal[1]);
        bi.fluegel = Math.min(1, fa / 0.25);
        bi.beine = 1 - glatt((fa - 0.3) / 0.5);
        bi.x = lp[0] + bi.blick * 16 * s * ea * ea;
        bi.y = lp[1] - 30 * s * ea + fbm(t * 4 + bi.seed) * 0.8 * s * (1 - ea);
        bi.pitch = mix(bi.pitch, -0.18 * ea, 0.1);
        if (fa >= 1) {
          bi.vx = bi.blick * 8 * s; bi.vy = -6 * s;          // das Steigen endet weich – von hier beschleunigt die Biene sanft weiter
          var vorher = bi.ziel; bi.zustand = 'fliegen'; weiter(bi, vorher);
        }
        return;
      }
      // sitzen: Tätigkeiten
      var z = bi.ziel, aufBlatt = z.art === 'blatt';
      bi.aktZeit += dt;
      bi.fluegel = Math.max(0, bi.fluegel - dt / 0.45);                 // Flügel legen sich langsam an
      bi.beine = Math.min(1, bi.beine + dt * 3);
      var festhalten = w.w > 1.35 * Math.max(0.5, E.wind.staerke);        // kräftige Böe: festhalten, ducken
      bi.ducken = mix(bi.ducken, festhalten ? 1 : 0, 0.08);
      if (!festhalten && bi.akt === 'krabbeln') {
        var lx = bi.lokalZiel[0] - bi.lokal[0], ly = bi.lokalZiel[1] - bi.lokal[1], ld = Math.hypot(lx, ly);
        bi.gehV = mix(bi.gehV, ld > 1.5 ? 9 * tempo : 3 * tempo, 1 - Math.exp(-dt * 3));      // anlaufen und abbremsen
        var schritt = bi.gehV * dt;
        if (ld > schritt) {
          bi.lokal[0] += lx / ld * schritt; bi.lokal[1] += ly / ld * schritt; bi.gang += schritt * 1.1;
          var hz = Math.atan2(ly, lx), dh = Math.atan2(Math.sin(hz - bi.heading), Math.cos(hz - bi.heading));
          bi.heading += dh * (1 - Math.exp(-dt * 5));
          if (Math.abs(lx) > 0.3) bi.blick = lx > 0 ? 1 : -1;
        } else { bi.aktZeit = bi.aktDauer; bi.gehV = 0; }
      }
      if (bi.akt === 'trinken') bi.ruessel = mix(bi.ruessel, 1, 0.1); else bi.ruessel = mix(bi.ruessel, 0, 0.15);
      if (bi.aktZeit >= bi.aktDauer) {
        if (bi.zeit > bi.sitzDauer && !festhalten) {
          bi.zustand = 'abheben'; bi.zeit = 0; bi.abDauer = zw(0.9, 1.25) / Math.sqrt(tempo); bi.ruessel = 0; bi.akt = null;
          return;
        }
        neueTaetigkeit(bi);
      }
      lp = aufBlatt ? zielPunkt(z, 0, 0) : zielPunkt(z, bi.lokal[0], bi.lokal[1]);
      bi.x = lp[0]; bi.y = lp[1];
      var basisRot = aufBlatt ? z.bl.akt + (Math.cos(z.bl.akt) < 0 ? Math.PI : 0) : z.b.rot;
      var hd = bi.akt === 'krabbeln' ? klemm(Math.sin(bi.heading) * (bi.blick > 0 ? 1 : -1), -0.9, 0.9) * 0.7 : 0;
      bi.pitch = mix(bi.pitch, klemm(basisRot * 0.6, -0.5, 0.5) + hd + (bi.akt === 'trinken' ? 0.18 * (0.6 + 0.4 * Math.sin(bi.aktZeit * 5)) : 0), 0.12);
    });
  }

  /* Bein: zwei Glieder mit Knie (einfache inverse Kinematik) */
  function bein(c, R, Fu, a, b, breite, farbe) {
    var dx = Fu[0] - R[0], dy = Fu[1] - R[1], d = Math.min(a + b - 1e-4, Math.max(1e-4, Math.hypot(dx, dy)));
    var w = Math.atan2(dy, dx), A = Math.acos(klemm((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    var k = w - A, K = [R[0] + Math.cos(k) * a, R[1] + Math.sin(k) * a];
    c.strokeStyle = farbe; c.lineWidth = breite;
    c.beginPath(); c.moveTo(R[0], R[1]); c.lineTo(K[0], K[1]); c.stroke();
    c.lineWidth = breite * 0.75;
    c.beginPath(); c.moveTo(K[0], K[1]); c.lineTo(Fu[0], Fu[1]); c.lineTo(Fu[0] + 0.035, Fu[1] + 0.006); c.stroke();
    return K;
  }
  function bieneZeichnen(bi, t) {
    var c = bi.cx, Wc = bi.el.width, s = bienenSkala(), k = s * dpr * BIENE_L;     // 1 Körperlänge -> Gerätepixel
    bi.el.style.transform = 'translate3d(' + (bi.x - bi.groesse / 2).toFixed(1) + 'px,' + (bi.y - bi.groesse / 2).toFixed(1) + 'px,0)';
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, Wc, Wc);
    var sitzt = bi.zustand === 'sitzen', T = bienenTeile, beine = bi.beine;
    var flip = bi.flip;                                   // weiche Drehung: geht beim Wenden kurz durch die Seitenansicht
    if (Math.abs(flip) < 0.1) flip = flip < 0 ? -0.1 : 0.1;
    // Schatten auf der Blüte – wird beim Landen dunkler und kleiner
    if (beine > 0.05) {
      c.setTransform(k, 0, 0, k, Wc / 2, Wc / 2);
      c.fillStyle = 'rgba(30,0,25,' + (0.25 * beine) + ')'; c.beginPath(); c.ellipse(0.05, 0.36, 0.42 + 0.1 * (1 - beine), 0.09, 0, 0, Math.PI * 2); c.fill();
    }
    var bob = sitzt ? bi.ducken * 0.05 : fbm(t * 1.6 + bi.seed) * 0.035 * (1 - beine);
    var cp = Math.cos(bi.pitch), sp = Math.sin(bi.pitch);
    c.setTransform(k * cp * flip, k * sp, -k * sp * flip, k * cp, Wc / 2, Wc / 2 + bob * k);
    c.lineCap = 'round'; c.lineJoin = 'round';
    // Fußpositionen
    var wurzeln = [[0.15, 0.08], [0.08, 0.1], [0.01, 0.1]], stand = [[0.28, 0.3], [0.08, 0.32], [-0.13, 0.31]];
    function fuss(i, fern) {
      var R = wurzeln[i], p;
      var pend = fbm(t * 1.8 + bi.seed + i * 7) * 0.02;
      var flug = [R[0] - 0.05 - i * 0.03 + pend, R[1] + 0.16 + i * 0.05];     // im Flug: Beine hängen, Hinterbeine länger
      if (!sitzt) {
        p = [mix(flug[0], stand[i][0], beine), mix(flug[1], stand[i][1], beine)];   // beim Landen/Abheben weich zwischen beiden Haltungen
      } else {
        p = [stand[i][0], stand[i][1] - bi.ducken * 0.05];
        if (bi.akt === 'krabbeln' && bi.aktZeit < bi.aktDauer) {     // Dreifuß-Gang: drei Beine heben, drei stehen
          var gruppeA = (i === 1) === fern, ph = bi.gang * 9 + (gruppeA ? 0 : Math.PI);
          p[0] += 0.06 * Math.sin(ph); p[1] -= 0.045 * Math.max(0, Math.cos(ph));
        }
        if (i === 0 && bi.akt === 'putzen') {            // Vorderbeine putzen Kopf und Fühler
          var ph2 = t * 13 + (fern ? Math.PI : 0);
          p = [0.31 + 0.035 * Math.cos(ph2), 0.0 + 0.05 * Math.sin(ph2)];
        }
        if (i === 2 && bi.akt === 'putzenHinten') {      // Hinterbeine streifen den Hinterleib ab
          var ph3 = t * 11 + (fern ? Math.PI : 0);
          p = [-0.3 + 0.07 * Math.sin(ph3), 0.18 + 0.03 * Math.cos(ph3)];
        }
      }
      if (fern) { p = [p[0] + 0.025, p[1] - 0.018]; }
      return p;
    }
    var i;
    for (i = 0; i < 3; i++) bein(c, [wurzeln[i][0] + 0.02, wurzeln[i][1] - 0.02], fuss(i, true), 0.14, 0.17, 0.028, '#140d07');
    // hinterer Flügel
    fluegelZeichnen(c, bi, t, false);
    // Hinterleib: atmet (pumpt) und kippt leicht
    var pump = 1 + 0.035 * Math.sin(t * mix(6.5, 4.2, beine) + bi.seed);
    var kipp = mix(0.14, 0.05 * Math.sin(t * 0.9 + bi.seed) + bi.ducken * 0.1, beine);
    c.save(); c.translate(-0.02, 0.06); c.rotate(kipp); c.scale(1, pump); c.translate(0.02, -0.06);
    c.drawImage(T.leib.c, -T.leib.ox / BIENE_L, -T.leib.oy / BIENE_L, T.leib.c.width / T.leib.u / BIENE_L, T.leib.c.height / T.leib.u / BIENE_L);
    c.restore();
    c.drawImage(T.brust.c, -T.brust.ox / BIENE_L, -T.brust.oy / BIENE_L, T.brust.c.width / T.brust.u / BIENE_L, T.brust.c.height / T.brust.u / BIENE_L);
    // Fühler: gekniet, bewegen sich ständig ein wenig; beim Putzen nach unten gezogen
    var putzt = sitzt && bi.akt === 'putzen';
    for (var f = 0; f < 2; f++) {
      var b0 = [0.34 - f * 0.015, -0.05], a1 = (putzt ? -0.1 : -1.05 - f * 0.15) + fbm(t * 1.4 + bi.seed + f * 9) * 0.3;
      var a2 = a1 + (putzt ? 1.0 : 1.35) + fbm(t * 1.9 + bi.seed + f * 13) * 0.35;
      var m1 = [b0[0] + Math.cos(a1) * 0.1, b0[1] + Math.sin(a1) * 0.1], m2 = [m1[0] + Math.cos(a2) * 0.14, m1[1] + Math.sin(a2) * 0.14];
      c.strokeStyle = f ? '#1d140c' : '#120c06'; c.lineWidth = 0.02;
      c.beginPath(); c.moveTo(b0[0], b0[1]); c.lineTo(m1[0], m1[1]); c.lineTo(m2[0], m2[1]); c.stroke();
    }
    // Rüssel beim Trinken
    if (bi.ruessel > 0.05) {
      c.strokeStyle = 'rgba(70,40,15,0.95)'; c.lineWidth = 0.016;
      c.beginPath(); c.moveTo(0.35, 0.1); c.lineTo(0.35 + 0.05 * bi.ruessel, 0.1 + 0.13 * bi.ruessel); c.stroke();
    }
    // nahe Beine, Pollenhöschen
    var knie;
    for (i = 0; i < 3; i++) {
      knie = bein(c, wurzeln[i], fuss(i, false), 0.14, 0.17, 0.034, '#221509');
      if (i === 2 && bi.pollen) {
        var fu = fuss(2, false), px = mix(knie[0], fu[0], 0.45), py = mix(knie[1], fu[1], 0.45);
        var pg = c.createRadialGradient(px - 0.01, py - 0.01, 0, px, py, 0.06);
        pg.addColorStop(0, '#ffe46b'); pg.addColorStop(0.7, '#f2a81c'); pg.addColorStop(1, '#c47a0c');
        c.fillStyle = pg; c.beginPath(); c.ellipse(px, py, 0.055, 0.045, 0.3, 0, Math.PI * 2); c.fill();
      }
    }
    fluegelZeichnen(c, bi, t, true);
  }
  function fluegelZeichnen(c, bi, t, vorn) {
    var fl = bi.fluegel;
    c.save(); c.translate(0.04, -0.09);
    if (fl > 0.02) {
      c.save(); c.globalAlpha = Math.min(1, fl * 1.4);
      // schneller Flügelschlag (~230/s): verschwommener Fächer + eine zarte, scharfe Momentaufnahme
      for (var k = 0; k < 6; k++) {
        c.save(); c.rotate(-1.95 + k * 0.32);
        c.fillStyle = 'rgba(225,235,255,' + (vorn ? 0.075 : 0.06) + ')';
        c.beginPath(); c.ellipse(0, -0.24, 0.085, 0.25, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      var ph = -1.15 + 0.8 * Math.sin(t * 61 + bi.seed + (vorn ? 0 : 1.3));
      c.rotate(ph);
      c.strokeStyle = 'rgba(80,70,60,0.22)'; c.fillStyle = 'rgba(235,240,255,0.10)'; c.lineWidth = 0.008;
      c.beginPath(); c.ellipse(0, -0.24, 0.08, 0.25, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    }
    if (fl < 0.98) {
      // angelegt über dem Hinterleib (öffnet sich beim Entfalten); ab und zu ein kurzes Zucken
      c.save(); c.globalAlpha = 1 - fl;
      var zuck = bi.akt === 'fluegel' ? Math.sin(Math.min(1, bi.aktZeit / bi.aktDauer) * Math.PI) * 0.7 : 0;
      c.rotate(-zuck - fl * 0.9 + (vorn ? 0.1 : 0.03));
      var g = c.createLinearGradient(-0.4, 0, 0.02, 0);
      g.addColorStop(0, 'rgba(190,200,220,0.28)'); g.addColorStop(1, 'rgba(232,238,252,0.55)');
      c.fillStyle = g; c.strokeStyle = 'rgba(70,60,50,0.45)'; c.lineWidth = 0.008;
      c.beginPath(); c.ellipse(-0.19, vorn ? 0.01 : -0.015, 0.24, 0.065, 0.06, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(0.01, 0); c.lineTo(-0.3, 0.012); c.moveTo(-0.08, -0.03); c.lineTo(-0.22, 0.04); c.stroke();
      c.restore();
    }
    c.restore();
  }

  /* ===================== LEINWÄNDE DER SEITE ===================== */
  var flaechen = [];             // Leinwände: eine je Pflanze – überlappende Pflanzen teilen sich eine
  function leinwaendeAnpassen() {
    // Bereich jeder Pflanze (mit Rand für Schwingen und hängende Blüten) – bis zum unteren Bildschirmrand (fallende Tropfen)
    var rects = pflanzen.map(function (p) {
      var b = p.box, m = 70 * b.s;
      var x0 = Math.max(0, Math.floor(b.x - m)), x1 = Math.min(W, Math.ceil(b.x + b.w + m));
      var y0 = p.g.id === 'or' ? 0 : Math.max(0, Math.floor(b.y - m));
      return { x0: x0, x1: Math.max(x0 + 1, x1), y0: y0, y1: H, pflanzen: [p] };
    });
    function flaeche(r) { return (r.x1 - r.x0) * (r.y1 - r.y0); }
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
      var a = rects[i], b = rects[j];
      var u = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) };
      if (flaeche(u) < flaeche(a) + flaeche(b)) {      // gemeinsame Leinwand ist kleiner als zwei einzelne
        u.pflanzen = a.pflanzen.concat(b.pflanzen); rects[i] = u; rects.splice(j, 1); j = i;
      }
    }
    var summe = rects.reduce(function (n, r) { return n + flaeche(r); }, 0);
    var dz = Math.min(dpr, Math.sqrt(6.5e6 / Math.max(1, summe)));       // höchstens ~6,5 Mio. Bildpunkte insgesamt
    flaechen.forEach(function (f) { f.el.remove(); });
    flaechen = rects.map(function (r) {
      var f = { rect: { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 }, pflanzen: r.pflanzen, dz: dz };
      f.el = document.createElement('canvas'); f.el.className = 'natur-pflanze'; f.el.setAttribute('aria-hidden', 'true');
      huelle.insertBefore(f.el, huelle.firstChild); f.cx = f.el.getContext('2d');
      f.el.style.left = f.rect.x + 'px'; f.el.style.top = f.rect.y + 'px'; f.el.style.width = f.rect.w + 'px'; f.el.style.height = f.rect.h + 'px';
      f.el.style.opacity = r.pflanzen[0].box.alpha;
      f.el.width = Math.round(f.rect.w * dz); f.el.height = Math.round(f.rect.h * dz);
      f.cx.imageSmoothingQuality = 'high';                 // gedrehte Blüten und Blätter sauber abtasten
      f.schnapp = leinwand(f.el.width * 0.5, f.el.height * 0.5); f.schnappCx = f.schnapp.getContext('2d'); f.schnappZeit = 0;
      r.pflanzen.forEach(function (p) { p.fl = f; });
      return f;
    });
  }
  function spriteAufloesung(b) {
    var maxS = Math.max.apply(null, b.map(function (x) { return x.s; }));
    return Math.min(4, Math.max(1.2, maxS * dpr * 1.15));
  }
  function aufbauen() {
    var tau = E.tropfen.an ? 1 : 0, b = aktuelleBoxen || layoutBerechnen();
    mitU(spriteAufloesung(b), function () {
      if (!pflanzen.length) pflanzen = GRUPPEN.map(function (g, i) { return bauePflanze(g, b[i], E.orchideen[g.id], tau, E.orchideen.blaetter[g.id]); });
      else pflanzen.forEach(function (p, i) { p.box = b[i]; malePflanze(p, E.orchideen[p.g.id], tau, E.orchideen.blaetter[p.g.id]); });
    });
    fertig = true;
  }

  /* ===================== SCHLEIFE ===================== */
  var SCHRITT = 1 / 120, laeuft = false, letzte = 0, start = 0, rafId = 0, tPhys = 0, rest = 0;
  var messung = { n: 0, ms: 0 }, stillGemalt = false;
  function groesseAnpassen() {
    stillGemalt = false;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var b = layoutBerechnen();
    if (pflanzen.length) pflanzen.forEach(function (p, i) { p.box = b[i]; });
  }
  function ruheEnergie() {
    var e = 0;
    pflanzen.forEach(function (p) {
      p.blaetter.forEach(function (bl) { e += Math.abs(bl.f.v) + Math.abs(bl.f.q); });
      p.rispen.forEach(function (rs) { e += Math.abs(rs.m1.v) + Math.abs(rs.m1.q) + Math.abs(rs.m2.v) + Math.abs(rs.m2.q); rs.blueten.forEach(function (b) { e += Math.abs(b.f.v) + Math.abs(b.f.q); }); });
    });
    return e;
  }
  function bild(ms) {
    rafId = requestAnimationFrame(bild);
    var t0 = performance.now();
    var dt = Math.min(0.1, (ms - letzte) / 1000 || 0.016);
    letzte = ms;
    var still = !E.wind.staerke && !tropfen.length && !spuren.length && !bienen.length && !E.tropfen.an && !E.bienen.an && ruheEnergie() < 1e-3;
    if (still && stillGemalt) return;
    stillGemalt = still;
    // Physik in festen Schritten -> gleichmäßige Bewegung, egal wie viele Bilder der Rechner schafft
    rest += dt;
    var n = 0;
    while (rest >= SCHRITT && n < 14) { physik(SCHRITT, tPhys); tPhys += SCHRITT; rest -= SCHRITT; n++; }
    if (n >= 14) rest = 0;
    pose();
    var jetzt = ms, t = tPhys;
    tropfenSchritt(dt, jetzt, t);
    flaechen.forEach(function (f) {
      setzeZiel({ ctx: f.cx, ox: f.rect.x, oy: f.rect.y, dpr: f.dz });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, f.el.width, f.el.height);
      f.pflanzen.forEach(function (p) { pflanzeZeichnen(p); });
      if (jetzt - f.schnappZeit > 320 && tropfen.length) {       // Schnappschuss für die Linsen der Tropfen
        f.schnappCx.clearRect(0, 0, f.schnapp.width, f.schnapp.height);
        f.schnappCx.drawImage(f.el, 0, 0, f.schnapp.width, f.schnapp.height);
        f.schnappZeit = jetzt;
      }
      f.pflanzen.forEach(function (p) {
        spurenZeichnen(p, jetzt);
        tropfen.forEach(function (d) { if (d.w.p === p) tropfenZeichnen(p, d); });
      });
    });
    bienenSchritt(dt, t);
    bienen.forEach(function (b) { if (b.zustand !== 'weg') bieneZeichnen(b, t); });
    messung.n++; messung.ms += performance.now() - t0;
  }
  function starten() { if (laeuft || !fertig) return; laeuft = true; letzte = performance.now(); rafId = requestAnimationFrame(bild); }
  function stoppen() { laeuft = false; cancelAnimationFrame(rafId); }

  function neuBauen() {
    if (!huelle) return;
    aufbauen(); leinwaendeAnpassen(); pose(); wege = wegePunkte();
    tropfen = []; spuren = [];
    bienenTeile = null; bienenAbgleichen(); stillGemalt = false;
  }
  function init() {
    huelle = document.getElementById('natur');
    if (!huelle) return;
    groesseAnpassen();
    start = performance.now();
    tPhys = zw(0, 5000);              // jede Sitzung beginnt an einer anderen Stelle des Windes
    naechsteBoe = tPhys + zw(3, 9);
    neuBauen();
    huelle.classList.add('bereit');
    starten();
    var zuletzt = W, zuletztMobil = mobil;
    function neuAnordnen() {
      var altU = spriteAufloesung(pflanzen.map(function (p) { return p.box; }));
      groesseAnpassen();
      var neuU = spriteAufloesung(aktuelleBoxen);
      if (Math.abs(neuU - altU) / altU > 0.2 || (zuletzt <= 600) !== (W <= 600) || zuletztMobil !== mobil) neuBauen();
      else { leinwaendeAnpassen(); pose(); wege = wegePunkte(); bienenAbgleichen(); }
      zuletzt = W; zuletztMobil = mobil;
    }
    init.anordnen = neuAnordnen;
    window.addEventListener('resize', function () {
      // Handy: Adressleiste ein-/ausblenden ändert nur die Höhe -> nichts tun (sonst springen die Orchideen beim Scrollen)
      if (mobil && window.innerWidth === zuletzt) return;
      clearTimeout(init.t);
      init.t = setTimeout(neuAnordnen, 150);
    });
    // Handy: Plätze neu messen, wenn sich die Seite selbst verschiebt (Schrift geladen, Würfel bereit …)
    if (window.ResizeObserver) {
      var main = document.querySelector('main.start');
      var mGr = null;
      if (main) new ResizeObserver(function (e) {
        var r = e[0].contentRect, neu = [Math.round(r.width), Math.round(r.height)];
        // nur bei echten Änderungen (Breite oder deutlich andere Höhe) – nicht bei jedem Pixel der Adressleiste
        if (mobil && (!mGr || neu[0] !== mGr[0] || Math.abs(neu[1] - mGr[1]) > 24)) { mGr = neu; clearTimeout(init.r); init.r = setTimeout(neuAnordnen, 200); }
        else if (!mGr) mGr = neu;
      }).observe(main);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stoppen(); else starten(); });
    window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { maus.x = e.clientX; maus.y = e.clientY + (mobil ? window.scrollY : 0); maus.t = tPhys; } }, { passive: true });
  }

  /* ===================== VORSCHAU (Settings) ===================== */
  /* einzelne Blüte einer Farbe auf eine Leinwand malen */
  function vorschauBluete(canvas, farbe) {
    var cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height, d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * d); canvas.height = Math.round(ch * d);
    var s = Math.min(cw, ch) / 2.55, u = d * 1.05;
    var sp = mitU(u, function () { return maleBluete(s, palette(farbeGueltig(farbe) ? farbe : 'magenta'), 4242, 0); });
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(d, 0, 0, d, 0, 0);
    c.drawImage(sp.c, cw / 2 - sp.ox, ch / 2 - sp.oy + s * 0.1, sp.c.width / sp.u, sp.c.height / sp.u);
  }
  /* Bereiche einer Pflanze (für Klicks und Markierung): Blüten-Traube und Blätter-Büschel, in Leinwand-Pixeln */
  function bereicheVon(p) {
    var xs = [], ys = [], lx = [], ly = [], b = p.box;
    p.rispen.forEach(function (rs) { rs.blueten.forEach(function (bl) { xs.push(b.x + bl.pos[0] * b.s); ys.push(b.y + bl.pos[1] * b.s); }); });
    p.blaetter.forEach(function (bl) { [0.25, 0.55, 0.85].forEach(function (u) { var q = blattWelt(p, bl, u, 0); lx.push(q[0]); ly.push(q[1]); }); });
    function kreis(X, Y, extra) {
      var mx = X.reduce(function (a, v) { return a + v; }, 0) / X.length, my = Y.reduce(function (a, v) { return a + v; }, 0) / Y.length, r = 0;
      X.forEach(function (x, i) { r = Math.max(r, Math.hypot(x - mx, Y[i] - my)); });
      return { x: mx, y: my, r: r + extra };
    }
    return { blueten: kreis(xs, ys, 46 * b.s), blaetter: kreis(lx, ly, 30 * b.s) };
  }
  function markierung(c, d, k, text) {     // leuchtender, gestrichelter Ring + Schein
    c.setTransform(d, 0, 0, d, 0, 0);
    var g = c.createRadialGradient(k.x, k.y, k.r * 0.2, k.x, k.y, k.r * 1.25);
    g.addColorStop(0, 'rgba(94,231,242,0.16)'); g.addColorStop(0.7, 'rgba(169,139,255,0.10)'); g.addColorStop(1, 'rgba(169,139,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(k.x, k.y, k.r * 1.25, 0, Math.PI * 2); c.fill();
    c.save();
    c.shadowColor = 'rgba(94,231,242,0.9)'; c.shadowBlur = 10;
    c.strokeStyle = 'rgba(126,240,242,0.95)'; c.lineWidth = 2; c.setLineDash([7, 5]);
    c.beginPath(); c.arc(k.x, k.y, k.r, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
  function vorschauGroesse(canvas) {
    var cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height, d = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(cw * d) || canvas.height !== Math.round(ch * d)) { canvas.width = Math.round(cw * d); canvas.height = Math.round(ch * d); }
    return { cw: cw, ch: ch, d: d };
  }
  var vorschauSpeicher = {};
  function vorschauPflanze(g, box, farbe, blatt, u) {
    var key = g.id + '|' + farbe + '|' + blatt + '|' + u.toFixed(2) + '|' + box.s.toFixed(3);
    var p = vorschauSpeicher[key];
    if (!p) { p = mitU(u, function () { return bauePflanze(g, box, farbe, 0, blatt); }); vorschauSpeicher[key] = p; }
    p.box = box; posePflanze(p);
    var keys = Object.keys(vorschauSpeicher);
    if (keys.length > 40) keys.slice(0, keys.length - 20).forEach(function (k2) { delete vorschauSpeicher[k2]; });
    return p;
  }
  function farbenVon(o) {
    o = o || {}; var bl = o.blaetter || {}, r = { blaetter: {} };
    GRUPPEN.forEach(function (g) { r[g.id] = farbeGueltig(o[g.id]) ? o[g.id] : STD.orchideen[g.id]; r.blaetter[g.id] = blattGueltig(bl[g.id]) ? bl[g.id] : 'gruen'; });
    return r;
  }
  /* Die drei Orchideen genau wie auf der Startseite (Bildschirm 1440 × 900, verkleinert) – Standbild ohne Wind, Tropfen, Bienen.
     markiert = { id: 'or'|'ur'|'ul', teil: 'blueten'|'blaetter' } -> leuchtet, alles andere tritt zurück */
  function vorschauSzene(canvas, farben, markiert, groesse) {
    var m = vorschauGroesse(canvas), k = m.cw / 1440, f = farbenVon(farben);
    var b = boxen(1440, 900, groesse || E.groesse.orchideen).map(function (x) { return { x: x.x * k, y: x.y * k, s: x.s * k, w: x.w * k, h: x.h * k, alpha: 1 }; });
    var u = Math.min(3, Math.max(0.8, Math.max.apply(null, b.map(function (x) { return x.s; })) * m.d * 1.1));
    var c = canvas.getContext('2d'), altZ = Z, altC = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    setzeZiel({ ctx: c, ox: 0, oy: 0, dpr: m.d });
    var bereiche = [];
    GRUPPEN.forEach(function (g, i) {
      var p = vorschauPflanze(g, b[i], f[g.id], f.blaetter[g.id], u), br = bereicheVon(p);
      var ist = markiert && markiert.id === g.id;
      pflanzeZeichnen(p, !markiert || (ist && markiert.teil === 'blaetter') ? 1 : 0.45, !markiert || (ist && markiert.teil === 'blueten') ? 1 : 0.45);
      bereiche.push({ id: g.id, teil: 'blaetter', name: 'Blätter ' + g.name, x: br.blaetter.x, y: br.blaetter.y, r: br.blaetter.r });
      bereiche.push({ id: g.id, teil: 'blueten', name: 'Blüten ' + g.name, x: br.blueten.x, y: br.blueten.y, r: br.blueten.r });
    });
    if (markiert) bereiche.forEach(function (x) { if (x.id === markiert.id && x.teil === markiert.teil) markierung(c, m.d, x); });
    if (altZ) setzeZiel(altZ); else { Z = null; ctx = altC; }
    return bereiche;
  }
  /* Nahansicht: eine Orchidee groß, der gewählte Teil leuchtet */
  function vorschauNah(canvas, farben, id, teil) {
    var m = vorschauGroesse(canvas), f = farbenVon(farben), g = GRUPPEN.filter(function (x) { return x.id === id; })[0] || GRUPPEN[0];
    var probe = vorschauPflanze(g, { x: 0, y: 0, s: 1, w: g.w, h: g.h, alpha: 1 }, f[g.id], f.blaetter[g.id], 1);
    var br = bereicheVon(probe), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    [br.blueten, br.blaetter].forEach(function (k) { x0 = Math.min(x0, k.x - k.r); y0 = Math.min(y0, k.y - k.r); x1 = Math.max(x1, k.x + k.r); y1 = Math.max(y1, k.y + k.r); });
    var sk = Math.min(m.cw / (x1 - x0), m.ch / (y1 - y0)) * 0.98;
    var box = { x: (m.cw - (x1 - x0) * sk) / 2 - x0 * sk, y: (m.ch - (y1 - y0) * sk) / 2 - y0 * sk, s: sk, w: g.w * sk, h: g.h * sk, alpha: 1 };
    var u = Math.min(3.5, Math.max(1, sk * m.d * 1.1));
    var p = vorschauPflanze(g, box, f[g.id], f.blaetter[g.id], u);
    var c = canvas.getContext('2d'), altZ = Z, altC = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    setzeZiel({ ctx: c, ox: 0, oy: 0, dpr: m.d });
    pflanzeZeichnen(p, teil === 'blaetter' ? 1 : 0.5, teil === 'blueten' ? 1 : 0.5);
    if (altZ) setzeZiel(altZ); else { Z = null; ctx = altC; }
  }
  /* einzelnes Blatt einer Blattfarbe */
  function vorschauBlatt(canvas, farbe) {
    var m = vorschauGroesse(canvas), L = 200, Bb = 66, w = m.ch > m.cw ? -1.05 : -0.45;
    var bw = L * Math.abs(Math.cos(w)) + Bb * Math.abs(Math.sin(w)), bh = L * Math.abs(Math.sin(w)) + Bb * Math.abs(Math.cos(w));
    var sk = Math.min(m.cw / bw, m.ch / bh) * 0.92, u = Math.min(3, sk * m.d * 1.1);
    var sp = mitU(u, function () { return maleLaub(L, Bb, 12, 909, 0, blattPalette(blattGueltig(farbe) ? farbe : 'gruen')); });
    var c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    var k = sk * m.d, cx = m.cw / 2 - Math.cos(w) * L / 2 * sk, cy = m.ch / 2 - Math.sin(w) * L / 2 * sk;
    c.setTransform(k * Math.cos(w), k * Math.sin(w), -k * Math.sin(w), k * Math.cos(w), cx * m.d, cy * m.d);
    c.drawImage(sp.c, -sp.ox, -sp.oy, sp.c.width / sp.u, sp.c.height / sp.u);
  }

  /* ===================== ÖFFENTLICH ===================== */
  window.SynthoraTropfen = api('tropfen', function (alt, neu) {
    stillGemalt = false;
    if (!fertig) return;
    if (alt.an !== neu.an) { aufbauen(); wege = wegePunkte(); }     // Tau auf Blättern/Blüten an- oder ausschalten
    var rF = neu.groesse / alt.groesse, vF = neu.tempo / alt.tempo;
    tropfen.forEach(function (d) { d.rZiel *= rF; d.vBasis *= vF; });
    if (tropfen.length > neu.anzahl) tropfen.length = neu.anzahl;
  });
  window.SynthoraBienen = api('bienen', function (alt, neu) {
    stillGemalt = false;
    if (!fertig) return;
    if (alt.groesse !== neu.groesse) { bienenTeile = null; bienenTeileBauen(); }
    bienenAbgleichen();
  });
  window.SynthoraWind = api('wind', function () { stillGemalt = false; });
  /* Größe der Startseite (Inhalt zwischen den Orchideen) und der Orchideen */
  function groesseCss(g) {
    var st = document.documentElement.style;
    st.setProperty('--start-g', g.inhalt); st.setProperty('--g-titel', g.titel); st.setProperty('--g-wuerfel', g.wuerfel); st.setProperty('--g-kacheln', g.kacheln);
    ['titel', 'wuerfel', 'kacheln'].forEach(function (k) { st.setProperty('--p-' + k + '-x', g.pos[k][0]); st.setProperty('--p-' + k + '-y', g.pos[k][1]); });
  }
  window.SynthoraGroesse = api('groesse', function (alt, neu) {
    groesseCss(neu);
    stillGemalt = false;
    if (fertig && init.anordnen && (alt.orchideen !== neu.orchideen || alt.inhalt !== neu.inhalt)) { clearTimeout(init.g); init.g = setTimeout(init.anordnen, 80); }
  });
  var orchideenApi = api('orchideen', function (alt, neu) {
    stillGemalt = false;
    if (!fertig) return;
    var tau = E.tropfen.an ? 1 : 0, u = spriteAufloesung(pflanzen.map(function (p) { return p.box; }));
    pflanzen.forEach(function (p) {
      var k = p.g.id;
      if (alt[k] !== neu[k] || alt.blaetter[k] !== neu.blaetter[k]) mitU(u, function () { malePflanze(p, neu[k], tau, neu.blaetter[k]); });
    });
  });
  window.SynthoraOrchideen = Object.assign(orchideenApi, {
    SORTEN: SORTEN_REIHE.map(function (k) { return { id: k, name: SORTEN[k].name, text: SORTEN[k].text, farbe: SORTEN[k].grund }; }),
    PLAETZE: GRUPPEN.map(function (g) { return { id: g.id, name: g.name }; }),
    gueltig: farbeGueltig,
    name: function (f) { return SORTEN.hasOwnProperty(f) ? SORTEN[f].name : String(f).toUpperCase(); },
    BLAETTER: BLATT_REIHE.map(function (k) { return { id: k, name: BLATT_SORTEN[k].name, text: BLATT_SORTEN[k].text, farbe: BLATT_SORTEN[k].verlauf[1] }; }),
    vorschauBluete: vorschauBluete,
    vorschauSzene: vorschauSzene,
    vorschauNah: vorschauNah,
    vorschauBlatt: vorschauBlatt
  });
  // nur lesend: Zustand für Tests und Fehlersuche
  window.SynthoraNatur = {
    zustand: function () {
      function zaehle(l) { var o = {}; l.forEach(function (x) { o[x.zustand] = (o[x.zustand] || 0) + 1; }); return o; }
      var m = messung.n ? messung.ms / messung.n : 0; messung = { n: 0, ms: 0 };
      var px = 0; flaechen.forEach(function (f) { px += f.el.width * f.el.height; });
      return { laeuft: laeuft, tropfen: zaehle(tropfen), spuren: spuren.length, bienen: zaehle(bienen),
               taetigkeiten: bienen.map(function (b) { return b.zustand === 'sitzen' ? b.akt : b.zustand; }),
               msProBild: Math.round(m * 100) / 100, bildpunkte: px, blueten: alleBlueten().length,
               farben: Object.assign({}, E.orchideen), wind: Math.round(windBei(tPhys, W / 2).w * 100) / 100 };
    },
    probe: function () {           // Bildschirmposition einer Blüte (für Messungen der Bewegung)
      var p = pflanzen[0]; if (!p) return null;
      var b = p.rispen[0].blueten[3], q = blueteWelt(p, b, 0, 0);
      return [q[0], q[1], p.blaetter[0].akt, tPhys];
    },
    sichtbarkeit: function () {    // Anteil der Blütenmitte (Lippe und Säule), der frei liegt – je Blüte, von 0 bis 1
      var o = {};
      function deckt(sp, p, x, y, rot, sx, X, Y) {        // ist das Bild sp an der Stelle X/Y (Entwurf) undurchsichtig?
        var dx = X - x, dy = Y - y, c = Math.cos(rot), s = Math.sin(rot), lx = (dx * c + dy * s) / sx, ly = -dx * s + dy * c;
        var px = Math.round((lx + sp.ox) * sp.u), py = Math.round((ly + sp.oy) * sp.u);
        if (px < 0 || py < 0 || px >= sp.c.width || py >= sp.c.height) return false;
        if (!sp.alpha) sp.alpha = sp.c.getContext('2d').getImageData(0, 0, sp.c.width, sp.c.height).data;
        return sp.alpha[(py * sp.c.width + px) * 4 + 3] > 150;
      }
      pflanzen.forEach(function (p) {
        var alle = []; p.rispen.forEach(function (rs) { alle = alle.concat(rs.blueten); });
        o[p.g.id] = alle.map(function (b, i) {
          var n = 0, frei = 0;
          for (var a = -2; a <= 2; a++) for (var e = -1; e <= 3; e++) {
            var lx = a * b.s * 0.12, ly = e * b.s * 0.14, c = Math.cos(b.rot), s = Math.sin(b.rot), X = b.pos[0] + lx * c - ly * s, Y = b.pos[1] + lx * s + ly * c;
            var sx = p.box.x + X * p.box.s, sy = p.box.y + Y * p.box.s; n++;
            if (sx < 0 || sy < 75 || sx > W || sy > H) continue;
            var zu = alle.slice(i + 1).some(function (q) { return deckt(q.sp, p, q.pos[0], q.pos[1], q.rot, q.gier, X, Y); }) ||
              p.blaetter.some(function (bl) { return bl.vorne && deckt(bl.sp, p, p.g.basis[0], p.g.basis[1], bl.akt, 1, X, Y); });
            if (!zu) frei++;
          }
          return Math.round(frei / n * 100) / 100;
        });
      });
      return o;
    },
    bienen: function () { return bienen.map(function (b) { return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, zustand: b.zustand, akt: b.zustand === 'sitzen' ? b.akt : null }; }); }
  };

  // Gespeicherte Einstellungen sofort übernehmen -> die Orchideen werden nur einmal gemalt, gleich in den richtigen Farben
  (function () {
    var c = window.SynthoraStart && window.SynthoraStart.einstellungen; if (!c) return;
    [['groesse', 'SynthoraGroesse'], ['orchideen', 'SynthoraOrchideen'], ['tropfen', 'SynthoraTropfen'], ['bienen', 'SynthoraBienen'], ['wind', 'SynthoraWind']].forEach(function (x) { if (c[x[0]]) window[x[1]].setze(c[x[0]]); });
  })();

  // Erst nach dem ersten Bild der Seite malen (blockiert nicht den Seitenaufbau)
  function los() { if (!document.getElementById('natur')) return; 
    // dem Würfel in der Mitte kurz den Vortritt lassen (höchstens 0,3 s), damit sich beide nicht ausbremsen
    var w = document.getElementById('wuerfel'), ab = performance.now();
    requestAnimationFrame(function warte() {
      if (w && !/wuerfel--/.test(w.className) && performance.now() - ab < 300) requestAnimationFrame(warte); else setTimeout(init, 0);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
})();
