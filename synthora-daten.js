/* =====================================================================
   Synthora – gemeinsame Helfer zum Laden von Daten
   * direktJson(url)   – einfacher Abruf mit Zeitlimit
   * holJson(url)      – wie direktJson, versucht bei Blockade (CORS) zusätzlich
                         öffentliche Weiterleiter
   * cache.lies / cache.schreib – kleiner Zwischenspeicher im Browser
   ===================================================================== */
window.SynthoraDaten = (function () {
  'use strict';

  async function mitFrist(url, ms) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, ms || 8000);
    try { return await fetch(url, { cache: 'no-store', signal: ctrl.signal }); }
    finally { clearTimeout(t); }
  }

  async function direktJson(url, ms) {
    try {
      var r = await mitFrist(url, ms || 8000);
      if (!r || !r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  /* Manche Anbieter (z. B. Yahoo Finance) erlauben keinen direkten Zugriff aus dem
     Browser. Dann wird es über öffentliche Weiterleiter versucht. */
  var WEGE = [
    function (u) { return u; },
    function (u) { return 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u); },
    function (u) { return 'https://corsproxy.io/?url=' + encodeURIComponent(u); },
    function (u) { return 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u); }
  ];
  var besterWeg = 0;     // merkt sich, welcher Weg zuletzt funktioniert hat

  async function holJson(url, ms) {
    var reihenfolge = [besterWeg].concat(WEGE.map(function (_, i) { return i; }).filter(function (i) { return i !== besterWeg; }));
    for (var k = 0; k < reihenfolge.length; k++) {
      var i = reihenfolge[k];
      try {
        var r = await mitFrist(WEGE[i](url), ms || 8000);
        if (!r || !r.ok) continue;
        var t = await r.text();
        if (!t || t.length < 2) continue;
        var j = JSON.parse(t);
        besterWeg = i;
        return j;
      } catch (e) {}
    }
    return null;
  }

  var cache = {
    lies: function (k, maxAlterMs) {
      try {
        var r = JSON.parse(localStorage.getItem(k) || 'null');
        if (r && Date.now() - r.t < maxAlterMs) return r;
      } catch (e) {}
      return null;
    },
    schreib: function (k, d) { try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} },
    weg: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  function uhrzeit(ms) { return new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }

  function zahl(v, stellen) {
    return v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
  }
  /* sinnvolle Nachkommastellen je nach Größenordnung */
  function preis(v) {
    var a = Math.abs(v);
    var st = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
    return zahl(v, st);
  }

  function entprellen(fn, ms) {
    var t;
    return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); };
  }

  /* ---------- Leuchtendes Namensschild ----------
     stil (profile.namensstil, einstellbar in den Settings → Namensstil):
       { v:2, schrift, farben:[#rrggbb…], effekt, tempo, fuellung, rand:[…], randFliesst, leuchten, staerke }
     Ältere Form { rahmen1, rahmen2, text, glow, leuchten:Zahl } wird weiter verstanden.
     Alles wird hier geprüft – fremde Profile können kein CSS einschleusen. */
  var SCHRIFTEN = {
    sora:       { n: 'Sora', css: '"Sora", "Inter", sans-serif' },
    inter:      { n: 'Inter', css: '"Inter", system-ui, sans-serif' },
    orbitron:   { n: 'Orbitron', g: 'Orbitron:wght@700', css: '"Orbitron", sans-serif', s: 0.9 },
    audiowide:  { n: 'Audiowide', g: 'Audiowide', css: '"Audiowide", sans-serif' },
    pressstart: { n: 'Press Start 2P', g: 'Press+Start+2P', css: '"Press Start 2P", monospace', s: 0.66 },
    bebas:      { n: 'Bebas Neue', g: 'Bebas+Neue', css: '"Bebas Neue", sans-serif', s: 1.2 },
    righteous:  { n: 'Righteous', g: 'Righteous', css: '"Righteous", sans-serif' },
    bungee:     { n: 'Bungee', g: 'Bungee', css: '"Bungee", sans-serif', s: 0.9 },
    spacemono:  { n: 'Space Mono', g: 'Space+Mono:wght@700', css: '"Space Mono", monospace' },
    playfair:   { n: 'Playfair Display', g: 'Playfair+Display:wght@700', css: '"Playfair Display", serif' },
    cinzel:     { n: 'Cinzel', g: 'Cinzel:wght@700', css: '"Cinzel", serif' },
    pacifico:   { n: 'Pacifico', g: 'Pacifico', css: '"Pacifico", cursive', s: 0.95 },
    lobster:    { n: 'Lobster', g: 'Lobster', css: '"Lobster", cursive', s: 1.05 },
    caveat:     { n: 'Caveat', g: 'Caveat:wght@700', css: '"Caveat", cursive', s: 1.3 },
    marker:     { n: 'Permanent Marker', g: 'Permanent+Marker', css: '"Permanent Marker", cursive' }
  };
  var EFFEKTE = {
    statisch:   'Statisch',
    verlauf:    'Farbverlauf',
    welle:      'Welle',
    atmen:      'Atmen',
    zyklus:     'Farbzyklus',
    regenbogen: 'Regenbogenwelle',
    funkeln:    'Funkeln'
  };
  var REGENBOGEN = ['#ff3b3b', '#ff9f1c', '#ffe14d', '#3dff7a', '#2ee6ff', '#4d6bff', '#c04dff'];
  var STANDARD_STIL = { v: 2, schrift: 'sora', farben: ['#ffffff'], effekt: 'statisch', tempo: 1, fuellung: '#0a0d14',
                        rand: ['#5ee7f2', '#a98bff'], randFliesst: false, leuchten: true, staerke: 0.9 };
  function istFarbe(v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); }
  function farbe(v, std) { return istFarbe(v) ? v.toLowerCase() : std; }
  function farbListe(l, max, std) {
    var r = (Array.isArray(l) ? l : []).filter(istFarbe).map(function (x) { return x.toLowerCase(); }).slice(0, max);
    return r.length ? r : std.slice();
  }
  function zahlIn(v, min, max, std) { v = Number(v); return isFinite(v) ? Math.max(min, Math.min(max, v)) : std; }
  function namensstil(stil) {
    stil = stil && typeof stil === 'object' ? stil : {};
    var S = STANDARD_STIL;
    if (stil.v !== 2 && (stil.rahmen1 || stil.text || stil.leuchten !== undefined)) {   // alte Form
      var l = zahlIn(stil.leuchten, 0, 1.5, S.staerke);
      return Object.assign({}, S, {
        farben: [farbe(stil.text, '#ffffff')],
        rand: [farbe(stil.rahmen1, S.rand[0]), farbe(stil.rahmen2, S.rand[1])],
        leuchten: l > 0, staerke: l || S.staerke
      });
    }
    return {
      v: 2,
      schrift: SCHRIFTEN[stil.schrift] ? stil.schrift : S.schrift,
      farben: farbListe(stil.farben, 6, S.farben),
      effekt: EFFEKTE[stil.effekt] ? stil.effekt : S.effekt,
      tempo: zahlIn(stil.tempo, 0.25, 3, S.tempo),
      fuellung: farbe(stil.fuellung, S.fuellung),
      rand: farbListe(stil.rand, 3, S.rand),
      randFliesst: stil.randFliesst === true,
      leuchten: stil.leuchten !== false,
      staerke: zahlIn(stil.staerke, 0.1, 1.5, S.staerke)
    };
  }

  /* Google-Schriften nur laden, wenn sie gebraucht werden */
  var geladeneSchriften = {};
  function schriftLaden(key) {
    var f = SCHRIFTEN[key];
    if (!f || !f.g || geladeneSchriften[key]) return;
    geladeneSchriften[key] = true;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + f.g + '&display=swap';
    document.head.appendChild(l);
  }

  /* Farb-Helfer */
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function hex(r) { return '#' + r.map(function (x) { return ('0' + Math.round(Math.max(0, Math.min(255, x))).toString(16)).slice(-2); }).join(''); }
  function mische(a, b, t) { var x = rgb(a), y = rgb(b); return hex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function verlaufFarbe(p, t) {             // Farbe an Stelle t (0..1) entlang der Palette
    if (p.length === 1) return p[0];
    var x = t * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x));
    return mische(p[i], p[i + 1], x - i);
  }

  /* Animationen (Tastatur-Effekte) als CSS-Keyframes – einmal pro Palette */
  var animBox = null, animFertig = {};
  function keyframes(art, p) {
    var key = art + p.join('');
    var h = 5381; for (var i = 0; i < key.length; i++) h = ((h * 33) ^ key.charCodeAt(i)) >>> 0;
    var name = 'ns-' + art + '-' + h.toString(36);
    if (animFertig[name]) return name;
    var n = p.length, teile = [];
    if (art === 'atmen') {
      p.forEach(function (c, k) {
        var a = k / n * 100, m = (k + 0.5) / n * 100, e = (k + 1) / n * 100 - 0.01;
        teile.push(a.toFixed(2) + '%{color:' + c + ';opacity:.22}', m.toFixed(2) + '%{color:' + c + ';opacity:1}', e.toFixed(2) + '%{color:' + c + ';opacity:.22}');
      });
    } else if (art === 'funkeln') {
      var blitz = p[1] || '#ffffff';
      teile.push('0%,72%,100%{color:' + p[0] + '}', '80%{color:' + blitz + ';text-shadow:0 0 12px ' + blitz + ',0 0 22px ' + blitz + '}', '88%{color:' + p[0] + '}');
    } else {
      p.concat([p[0]]).forEach(function (c, k) { teile.push((k / n * 100).toFixed(2) + '%{color:' + c + '}'); });
    }
    if (!animBox) { animBox = document.createElement('style'); animBox.id = 'namensstil-animationen'; document.head.appendChild(animBox); }
    animBox.appendChild(document.createTextNode('@keyframes ' + name + '{' + teile.join('') + '}\n'));
    animFertig[name] = true;
    return name;
  }

  function namensschild(name, stil, href) {
    var s = namensstil(stil);
    var e = document.createElement(href ? 'a' : 'span');
    e.className = 'namensschild' + (s.leuchten ? '' : ' ohne-leuchten') + (s.randFliesst ? ' rand-fliesst' : '');
    if (href) e.href = href;
    name = String(name || 'Unbekannt');
    var f = SCHRIFTEN[s.schrift];
    schriftLaden(s.schrift);
    e.style.fontFamily = f.css;
    if (f.s) e.style.setProperty('--n-s', String(f.s));
    var rand = s.rand.length === 1 ? [s.rand[0], s.rand[0]] : s.rand;
    e.style.setProperty('--n-rand', rand.join(', '));
    e.style.setProperty('--n-rand-f', rand.concat(rand.slice().reverse().slice(1)).join(', '));
    e.style.setProperty('--n-r1', rand[0]);
    e.style.setProperty('--n-r2', rand[rand.length - 1]);
    e.style.setProperty('--n-fill', s.fuellung);
    e.style.setProperty('--n-text', s.farben[0]);
    e.style.setProperty('--n-l', String(s.leuchten ? s.staerke : 0));

    var sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = name; e.appendChild(sr);
    var t = document.createElement('span'); t.className = 'ns-text'; t.setAttribute('aria-hidden', 'true');
    var zeichen = Array.from(name);
    var p = s.effekt === 'regenbogen' ? REGENBOGEN : s.farben;
    if ((s.effekt === 'welle' || s.effekt === 'zyklus') && p.length === 1) p = [p[0], mische(p[0], '#ffffff', 0.65)];
    var anim = null, dauer = 0;
    if (s.effekt === 'welle' || s.effekt === 'regenbogen' || s.effekt === 'zyklus') { anim = keyframes('w', p); dauer = 1.1 * p.length / s.tempo; }
    else if (s.effekt === 'atmen') { anim = keyframes('atmen', p); dauer = 3.2 * p.length / s.tempo; }
    else if (s.effekt === 'funkeln') { anim = keyframes('funkeln', p); dauer = 2.6 / s.tempo; }
    zeichen.forEach(function (z, i) {
      var b = document.createElement('span');
      b.textContent = z;
      if (s.effekt === 'verlauf') b.style.color = verlaufFarbe(p, zeichen.length > 1 ? i / (zeichen.length - 1) : 0);
      if (anim) {
        var verz = 0;
        if (s.effekt === 'welle' || s.effekt === 'regenbogen') verz = -i * dauer / Math.max(8, zeichen.length * 1.6);
        if (s.effekt === 'funkeln') verz = -((i * 7 + 3) % 11) / 11 * dauer;
        b.style.animation = anim + ' ' + dauer.toFixed(2) + 's linear ' + verz.toFixed(2) + 's infinite';
      }
      t.appendChild(b);
    });
    e.appendChild(t);
    return e;
  }

  /* ---------- Profilbild (oder Anfangsbuchstabe) mit Online-Punkt ----------
     online: true = grün, false = rot, undefined = kein Punkt */
  function avatarUrl(u) {
    return typeof u === 'string' && /^https:\/\/[A-Za-z0-9.-]+\/storage\/v1\/object\/public\/profilbilder\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(u) ? u : null;
  }
  function avatar(name, url, klasse, online) {
    var a = document.createElement('span');
    a.className = 'avatar' + (klasse ? ' ' + klasse : '');
    var u = avatarUrl(url);
    var buchstabe = document.createElement('b');
    buchstabe.textContent = (Array.from(String(name || '?'))[0] || '?').toUpperCase();
    a.appendChild(buchstabe);
    if (u) {
      var img = document.createElement('img');
      img.src = u; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.onerror = function () { img.remove(); };
      a.appendChild(img);
    }
    if (online === true || online === false) a.appendChild(onlinePunkt(online));
    return a;
  }
  function onlinePunkt(online) {
    var p = document.createElement('i');
    p.className = 'online-punkt ' + (online ? 'ist-online' : 'ist-offline');
    p.title = online ? 'Online' : 'Offline';
    p.setAttribute('role', 'img');
    p.setAttribute('aria-label', online ? 'online' : 'offline');
    return p;
  }

  /* Orchideen der Startseite: echte Sorten, Plätze, Standard (Namen auch für Settings & Community) */
  var ORCHIDEEN = {
    sorten: { magenta: 'Magenta', gefleckt: 'Violett gesprenkelt', weissrosa: 'Weiß-Rosa', schwarz: 'Schwarze Orchidee', weissgelb: 'Weiß mit gelber Lippe', violettweiss: 'Dunkelviolett, weißer Rand' },
    blaetter: { gruen: 'Natürliches Grün', schwarz: 'Schwarz', magenta: 'Magenta', violett: 'Violett gesprenkelt', weiss: 'Weiß', dunkelviolett: 'Dunkelviolett, weißer Rand' },
    plaetze: { or: 'oben rechts', ur: 'unten rechts', ul: 'unten links' },
    standard: { or: 'schwarz', ur: 'schwarz', ul: 'schwarz' }, blattStandard: 'schwarz'
  };
  function orchideen(o) {             // gespeicherte Orchideen-Farben bereinigen
    o = o && typeof o === 'object' ? o : {};
    var r = { blaetter: {} }, bl = o.blaetter && typeof o.blaetter === 'object' ? o.blaetter : {};
    // früher gespeicherte Blütenfarben ohne Blattfarbe behalten ihre grünen Blätter; neue Nutzer und Gäste: schwarz
    var blattStd = Object.keys(ORCHIDEEN.plaetze).some(function (k) { return typeof o[k] === 'string'; }) ? 'gruen' : ORCHIDEEN.blattStandard;
    Object.keys(ORCHIDEEN.plaetze).forEach(function (k) {
      var v = o[k], w = bl[k];
      r[k] = typeof v === 'string' && ORCHIDEEN.sorten.hasOwnProperty(v) ? v : istFarbe(v) ? v.toLowerCase() : ORCHIDEEN.standard[k];
      r.blaetter[k] = typeof w === 'string' && ORCHIDEEN.blaetter.hasOwnProperty(w) ? w : istFarbe(w) ? w.toLowerCase() : blattStd;
    });
    return r;
  }
  function orchideenName(v) { return ORCHIDEEN.sorten.hasOwnProperty(v) ? ORCHIDEEN.sorten[v] : 'eigene Farbe ' + String(v).toUpperCase(); }
  function blattName(v) { return ORCHIDEEN.blaetter.hasOwnProperty(v) ? ORCHIDEEN.blaetter[v] : 'eigene Farbe ' + String(v).toUpperCase(); }

  return { direktJson: direktJson, ORCHIDEEN: ORCHIDEEN, orchideen: orchideen, orchideenName: orchideenName, blattName: blattName, holJson: holJson, cache: cache, uhrzeit: uhrzeit, zahl: zahl, preis: preis, entprellen: entprellen,
           namensschild: namensschild, namensstil: namensstil, STANDARD_STIL: STANDARD_STIL, SCHRIFTEN: SCHRIFTEN, EFFEKTE: EFFEKTE,
           schriftLaden: schriftLaden, avatar: avatar, avatarUrl: avatarUrl, onlinePunkt: onlinePunkt, mische: mische, istFarbe: istFarbe };
})();
