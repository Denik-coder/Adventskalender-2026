/* =====================================================================
   Synthora – Settings (auf jeder Seite über das Konto-Menü erreichbar)
   Reiter: 🧩 Dashboard · 🌸 Orchideen · 💡 LEDs · 📐 Größe · 💧 Regentropfen · 🐝 Bienen · 🍃 Wind · ✨ Namensstil · 🖼️ Profilbild · 📝 Über mich · 📱 App
   * Alles ist ein Entwurf: erst „Speichern“ übernimmt es ins Konto,
     Schließen ohne Speichern verwirft (mit Nachfrage).
   * Auf der Startseite gibt es eine Live-Vorschau für Kacheln und Tropfen.
   * 🌍 Teilen: Dashboard / Orchideen / Regentropfen / Bienen / Wind / Namensstil einzeln auswählbar.
   Speicherorte: profile.einstellungen (kacheln, orchideen, leiter, groesse, tropfen, bienen, wind, farben),
                 profile.namensstil, profile.avatar_url/avatar_privat, profile.bio
   ===================================================================== */
window.SynthoraSettings = (function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten, M = window.SynthoraMenue;

  var REITER = [
    { id: 'dashboard', icon: '🧩', text: 'Dashboard' },
    { id: 'orchideen', icon: '🌸', text: 'Orchideen' },
    { id: 'leiter', icon: '💡', text: 'LEDs' },
    { id: 'groesse', icon: '📐', text: 'Größe' },
    { id: 'tropfen', icon: '💧', text: 'Regentropfen' },
    { id: 'bienen', icon: '🐝', text: 'Bienen' },
    { id: 'wind', icon: '🍃', text: 'Wind' },
    { id: 'namensstil', icon: '✨', text: 'Namensstil' },
    { id: 'profilbild', icon: '🖼️', text: 'Profilbild' },
    { id: 'ueber', icon: '📝', text: 'Über mich' },
    { id: 'app', icon: '📱', text: 'App' }
  ];
  var KACHELN = [
    ['semester', '📅 Semesterplaner'], ['finanzen', '💰 Finanz-Hub'], ['spiele', '🎮 Zeitvertreib'],
    ['wunsch', '🎁 Wunschliste'], ['wetter', '🌤️ Wetter & Info'], ['zukunft', '💡 Zukunft & Ideen']
  ];
  var KACHEL_IDS = KACHELN.map(function (k) { return k[0]; });
  var TROPFEN_STD = { an: true, anzahl: 6, tempo: 1, groesse: 1, haeufigkeit: 1, fallSichtbar: 0.9, verschwimmen: 1.1 };
  var REGLER = [
    { feld: 'anzahl', text: 'Anzahl', min: 1, max: 12, step: 1, zeige: function (v) { return String(v); } },
    { feld: 'tempo', text: 'Geschwindigkeit', min: 0.3, max: 2.5, step: 0.1, zeige: prozent },
    { feld: 'groesse', text: 'Größe', min: 0.6, max: 1.8, step: 0.1, zeige: prozent },
    { feld: 'haeufigkeit', text: 'Häufigkeit', min: 0.3, max: 3, step: 0.1, zeige: prozent },
    { feld: 'fallSichtbar', text: 'Sichtbar beim Fallen', min: 0.2, max: 3, step: 0.1, zeige: sekunden },
    { feld: 'verschwimmen', text: 'Verschwimmen', min: 0.2, max: 3, step: 0.1, zeige: sekunden }
  ];
  var BIENEN_STD = { an: true, anzahl: 3, tempo: 1, groesse: 1, verweilen: 1 };
  var BIENEN_REGLER = [
    { feld: 'anzahl', text: 'Anzahl', min: 1, max: 8, step: 1, zeige: function (v) { return String(v); } },
    { feld: 'tempo', text: 'Fluggeschwindigkeit', min: 0.4, max: 2, step: 0.1, zeige: prozent },
    { feld: 'groesse', text: 'Größe', min: 0.6, max: 1.6, step: 0.1, zeige: prozent },
    { feld: 'verweilen', text: 'Wie lange sie auf einer Blüte bleibt', min: 0.3, max: 3, step: 0.1, zeige: function (v) { return 'ca. ' + sekundenGanz(5.5 * v); }, enden: ['kürzer', 'länger'] }
  ];
  var WIND_STD = { staerke: 1, boeen: true };
  var STANDARD_FARBEN = {
    schrift: ['#ffffff', '#5ee7f2', '#a98bff', '#ff5ad8', '#ff3b6b', '#ff9f1c', '#ffe14d', '#3dff7a', '#00ffc3', '#2ee6ff', '#4d6bff', '#c04dff', '#ffd36b', '#b8c2d6'],
    fuellung: ['#0a0d14', '#000000', '#111827', '#1e1b4b', '#2e1065', '#3b0764', '#0c4a6e', '#064e3b', '#422006', '#4c0519', '#1f2937', '#ffffff'],
    rand: ['#5ee7f2', '#a98bff', '#ff5ad8', '#ff3b6b', '#ff9f1c', '#ffe14d', '#3dff7a', '#2ee6ff', '#4d6bff', '#c04dff', '#ffffff', '#ffd36b'],
    blatt: ['#3f7f2a', '#5a9e3a', '#2a5c1f', '#7fae4a', '#1e3d1a', '#2d2c30', '#c5167f', '#a056c6', '#3e1647', '#f7eff0', '#c9a25e', '#4d6bff', '#2ee6ff', '#ff9f43'],
    leiter: ['#5ee7f2', '#6aa8ff', '#b98bff', '#ff5ad8', '#ff3b6b', '#ff9f1c', '#ffe14d', '#3dff7a', '#00ffc3', '#ffffff'],
    orchidee: ['#d1229f', '#e0569e', '#f06aa8', '#c157c9', '#8e44c8', '#5a1466', '#2a1240', '#ffffff', '#fff1c9', '#ffd23a', '#ff9f43', '#ff5a5a', '#e8384f', '#9be15d', '#5ee7f2', '#4d6bff']
  };
  var MAX_EIGENE = 10;
  var BUCKET = 'profilbilder';

  function prozent(v) { return Math.round(v * 100) + ' %'; }
  function sekundenGanz(v) { return Math.round(v) + ' Sekunden'; }
  function sekunden(v) { return v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function kopie(o) { return o === undefined || o === null ? o : JSON.parse(JSON.stringify(o)); }
  function gleich(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function schalter(an, label, fn) {
    var l = el('label', 'schalter'); l.title = label;
    var c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!an; c.setAttribute('role', 'switch'); c.setAttribute('aria-label', label);
    c.addEventListener('change', function () { fn(c.checked); });
    l.appendChild(c); l.appendChild(el('i')); return l;
  }
  function regler(text, wert, min, max, step, zeige, fn) {
    var l = el('label', 'regler');
    var kopf = el('span'); kopf.appendChild(document.createTextNode(text + ' '));
    var o = el('output', null, zeige(wert)); kopf.appendChild(o); l.appendChild(kopf);
    var i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = wert;
    function f() { i.style.setProperty('--p', ((i.value - min) / (max - min) * 100) + '%'); }
    f();
    i.addEventListener('input', function () { var v = Number(i.value); o.textContent = zeige(v); f(); fn(v); });
    l.appendChild(i); return l;
  }

  function kachelnSauber(k) {
    k = k || {};
    var reihe = (k.reihenfolge || []).filter(function (id) { return KACHEL_IDS.indexOf(id) >= 0; });
    KACHEL_IDS.forEach(function (id) { if (reihe.indexOf(id) < 0) reihe.push(id); });
    return { reihenfolge: reihe, aus: (k.aus || []).filter(function (id) { return KACHEL_IDS.indexOf(id) >= 0; }) };
  }
  function tropfenSauber(t) { return Object.assign({}, TROPFEN_STD, window.SynthoraTropfen ? window.SynthoraTropfen.standard() : {}, t || {}); }
  function bienenSauber(b) { return Object.assign({}, BIENEN_STD, b || {}); }
  function windSauber(w) { return Object.assign({}, WIND_STD, w || {}); }
  function bioSauber(b) {
    b = b && typeof b === 'object' ? b : {};
    return { text: String(b.text || '').slice(0, 300), alter: String(b.alter || '').slice(0, 3), geburtsort: String(b.geburtsort || '').slice(0, 40), lieblingstier: String(b.lieblingstier || '').slice(0, 40) };
  }
  function farbenSauber(f) {
    f = f && typeof f === 'object' ? f : {};
    var o = {};
    ['schrift', 'fuellung', 'rand', 'orchidee', 'blatt', 'leiter'].forEach(function (k) { o[k] = (Array.isArray(f[k]) ? f[k] : []).filter(D.istFarbe).slice(0, MAX_EIGENE); });
    return o;
  }

  /* ---------- Zustand ---------- */
  var d = null, sitzung = null, ich = null;
  var entwurf = null, original = null, reiter = 'dashboard';
  var hochgeladen = [];             // in dieser Sitzung hochgeladene, noch nicht gespeicherte Profilbilder

  function vorschauDashboard(k, t, b, w, o, l, g, a) {
    var SD = window.SynthoraDashboard;
    if (!SD) return;
    if (o && SD.orchideen) SD.orchideen(o);
    if (l && SD.leiter) SD.leiter(l);
    if (g && SD.groesse) SD.groesse(g);
    if (a && SD.anzeige) SD.anzeige(a);
    if (k && SD.anwenden) SD.anwenden(k);
    if (t && SD.tropfen) SD.tropfen(t);
    if (b && SD.bienen) SD.bienen(b);
    if (w && SD.wind) SD.wind(w);
  }
  function geaendert() {
    return Object.keys(entwurf).filter(function (k) { return !gleich(entwurf[k], original[k]); });
  }
  function aendern() {
    var g = geaendert();
    d.status.textContent = g.length ? 'Noch nicht gespeichert' : '';
    d.status.classList.remove('fehler');
    d.speichern.disabled = !g.length;
  }

  /* ---------- Aufbau ---------- */
  function bauen() {
    d = M.dialog({ klasse: 's-settings', boxKlasse: 'settings-box' });
    d.box.setAttribute('aria-labelledby', 'settingsTitel');
    var kopf = el('div', 'settings-kopf');
    var h = el('h2', null, '⚙️ Settings'); h.id = 'settingsTitel'; kopf.appendChild(h);
    d.unter = el('p', null, ''); kopf.appendChild(d.unter);
    d.box.appendChild(kopf);

    var lay = el('div', 'settings-layout');
    d.nav = el('nav', 'settings-reiter'); d.nav.setAttribute('role', 'tablist'); d.nav.setAttribute('aria-label', 'Bereiche');
    REITER.forEach(function (r) {
      var b = el('button', 'settings-reiter-knopf'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.reiter = r.id;
      b.appendChild(el('span', 'sr-icon', r.icon)); b.appendChild(el('span', null, r.text));
      b.addEventListener('click', function () { zeigeReiter(r.id); });
      d.nav.appendChild(b);
    });
    d.nav.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var i = REITER.findIndex(function (r) { return r.id === reiter; });
      i = (i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + REITER.length) % REITER.length;
      zeigeReiter(REITER[i].id);
      d.nav.querySelector('[data-reiter="' + REITER[i].id + '"]').focus();
    });
    d.inhalt = el('div', 'settings-inhalt'); d.inhalt.setAttribute('role', 'tabpanel');
    lay.appendChild(d.nav); lay.appendChild(d.inhalt);
    d.box.appendChild(lay);

    var fuss = el('div', 'settings-fuss');
    d.reset = el('button', 'mini-knopf', '↺ Zurücksetzen'); d.reset.type = 'button'; d.reset.title = 'Diesen Reiter auf Standard zurücksetzen';
    d.reset.addEventListener('click', zuruecksetzen);
    d.teilen = el('button', 'mini-knopf', '🌍 Teilen'); d.teilen.type = 'button'; d.teilen.title = 'Dashboard, Orchideen, Regentropfen, Bienen, Wind oder Namensstil mit der Community teilen';
    d.teilen.addEventListener('click', teilen);
    d.status = el('span', 'anpassen-status'); d.status.setAttribute('role', 'status');
    d.speichern = el('button', 'knopf knopf--voll', 'Speichern'); d.speichern.type = 'button';
    d.speichern.addEventListener('click', function () { speichern(); });
    fuss.appendChild(d.reset); fuss.appendChild(d.teilen); fuss.appendChild(d.status); fuss.appendChild(d.speichern);
    d.box.appendChild(fuss);

    d.vorZu = async function () {
      if (verschiebt) return true;                       // Fenster macht nur Platz für das Verschieben auf der Startseite
      if (!geaendert().length) return true;
      return await M.frage('Deine Änderungen sind noch nicht gespeichert. Verwerfen?', 'Verwerfen', 'Weiter bearbeiten');
    };
    d.nachZu = function () {
      d.inhalt.innerHTML = '';                           // Vorschau (Leinwände) nicht unsichtbar weiterlaufen lassen
      if (verschiebt) return;
      // Vorschau zurücksetzen, nicht gespeicherte Uploads wegräumen
      vorschauDashboard(original.kacheln, original.tropfen, original.bienen, original.wind, original.orchideen, original.leiter, original.groesse, original.anzeige);
      hochgeladen.forEach(function (u) { if (u !== original.avatar_url) bildLoeschen(u); });
      hochgeladen = [];
    };
  }

  async function oeffne(r) {
    var s = S && await S.bereit;
    if (!s) { location.href = 'hauptseite.html'; return; }
    sitzung = s; ich = s.nutzer;
    if (!d) bauen();
    var p = s.profil, e = p.einstellungen || {};
    original = {
      kacheln: kachelnSauber(e.kacheln),
      tropfen: tropfenSauber(e.tropfen),
      orchideen: D.orchideen(e.orchideen),
      leiter: leiterSauber(e.leiter),
      groesse: groesseSauber(e.groesse),
      anzeige: anzeigeSauber(e.anzeige),
      app: { termine: !!(e.app && e.app.termine) },
      bienen: bienenSauber(e.bienen),
      wind: windSauber(e.wind),
      farben: farbenSauber(e.farben),
      namensstil: D.namensstil(p.namensstil),
      avatar_url: p.avatar_url || null,
      avatar_privat: !!p.avatar_privat,
      bio: bioSauber(p.bio)
    };
    entwurf = kopie(original);
    hochgeladen = [];
    d.unter.textContent = 'Angemeldet als ' + p.name + ' · gespeichert wird in deinem Konto';
    reiter = REITER.some(function (x) { return x.id === r; }) ? r : reiter;
    d.auf();
    zeigeReiter(reiter);
    aendern();
    d.status.textContent = '';
  }

  function zeigeReiter(id) {
    reiter = id;
    d.nav.querySelectorAll('[data-reiter]').forEach(function (b) {
      var an = b.dataset.reiter === id;
      b.setAttribute('aria-selected', String(an)); b.tabIndex = an ? 0 : -1;
      if (an && b.scrollIntoView && d.nav.scrollWidth > d.nav.clientWidth) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    d.inhalt.innerHTML = '';
    d.inhalt.scrollTop = 0;
    ({ dashboard: zeichneDashboard, orchideen: zeichneOrchideen, leiter: zeichneLeiter, groesse: zeichneGroesse, tropfen: zeichneTropfen, bienen: zeichneBienen, wind: zeichneWind, namensstil: zeichneNamensstil, profilbild: zeichneProfilbild, ueber: zeichneUeber, app: zeichneApp })[id]();
    d.reset.hidden = id === 'profilbild' || id === 'ueber' || id === 'app';
  }
  function abschnitt(titel, text) {
    var s = el('section', 'settings-abschnitt');
    if (titel) s.appendChild(el('h3', null, titel));
    if (text) s.appendChild(el('p', 'settings-text', text));
    d.inhalt.appendChild(s);
    return s;
  }
  function hinweisVorschau(box) {
    if (!window.SynthoraDashboard) box.appendChild(el('p', 'settings-text klein', 'Die Live-Vorschau siehst du auf der Startseite. Gespeichert wird es trotzdem schon hier.'));
  }

  /* ---------- 🧩 Dashboard ---------- */
  function zeichneDashboard() {
    var s = abschnitt('🧩 Kacheln', 'Blende Bereiche aus und ändere die Reihenfolge auf deinem Dashboard.');
    hinweisVorschau(s);
    var ul = el('ul', 'anpassen-liste');
    var k = entwurf.kacheln;
    k.reihenfolge.forEach(function (id, i) {
      var titel = (KACHELN.filter(function (x) { return x[0] === id; })[0] || [id, id])[1];
      var an = k.aus.indexOf(id) < 0;
      var li = el('li', an ? '' : 'aus');
      li.appendChild(schalter(an, titel + ' anzeigen', function (j) {
        if (j) k.aus = k.aus.filter(function (x) { return x !== id; }); else k.aus.push(id);
        nachKacheln();
      }));
      li.appendChild(el('span', 'anpassen-name', titel));
      [['▲', -1, 'nach oben'], ['▼', 1, 'nach unten']].forEach(function (p) {
        var b = el('button', 'pfeil', p[0]); b.type = 'button'; b.setAttribute('aria-label', titel + ' ' + p[2]);
        var ziel = i + p[1];
        b.disabled = ziel < 0 || ziel >= k.reihenfolge.length;
        b.addEventListener('click', function () {
          k.reihenfolge.splice(ziel, 0, k.reihenfolge.splice(i, 1)[0]);
          nachKacheln();
          var neu = d.inhalt.querySelectorAll('.anpassen-liste li')[ziel];
          var f = neu && neu.querySelectorAll('.pfeil')[p[1] < 0 ? 0 : 1];
          if (f && !f.disabled) f.focus();
        });
        li.appendChild(b);
      });
      ul.appendChild(li);
    });
    s.appendChild(ul);
    zeichneAnzeige();
  }
  /* ---------- Was auf der Startseite steht ---------- */
  function anzeigeSauber(a) {
    a = a && typeof a === 'object' ? a : {};
    var o = { anpassen: a.anpassen !== false, unterzeile: a.unterzeile !== false };
    if (typeof a.dashboard === 'boolean') o.dashboard = a.dashboard;      // ohne eigene Wahl: sichtbar, solange Kacheln da sind
    return o;
  }
  function dashboardTitelDa() { return typeof entwurf.anzeige.dashboard === 'boolean' ? entwurf.anzeige.dashboard : sichtbareKacheln().length > 0; }
  function zeichneAnzeige() {
    var s = abschnitt('👁️ Anzeige', 'Was sonst noch auf der Startseite steht – unabhängig davon, ob Kacheln zu sehen sind.');
    var ul = el('ul', 'anpassen-liste anzeige-liste'), a = entwurf.anzeige;
    [['anpassen', '⚙️ Knopf „Anpassen“', 'Öffnet die Settings. Ausgeschaltet kommst du über deinen Namen oben rechts hierher.', a.anpassen],
     ['dashboard', '➖ Strich mit „Dashboard“', 'Die Überschrift über den Kacheln.', dashboardTitelDa()],
     ['unterzeile', '💬 Text unter der Überschrift', '„Semesterplaner, Finanzen, Games & mehr – alles an einem Ort.“', a.unterzeile]].forEach(function (x) {
      var li = el('li', x[3] ? '' : 'aus');
      li.dataset.anzeige = x[0];
      li.appendChild(schalter(x[3], x[1] + ' anzeigen', function (an) {
        a[x[0]] = an; li.classList.toggle('aus', !an);
        var SD = window.SynthoraDashboard; if (SD && SD.anzeige) SD.anzeige(a);
        aendern();
      }));
      var n = el('span', 'anpassen-name', x[1]); n.appendChild(el('small', null, x[2])); li.appendChild(n);
      ul.appendChild(li);
    });
    s.appendChild(ul);
  }
  function nachKacheln() { vorschauDashboard(entwurf.kacheln); zeigeReiter('dashboard'); aendern(); }

  /* ---------- 🌸 Orchideen ---------- */
  /* Die Malfunktionen stecken in synthora-natur.js; auf Unterseiten wird die Datei nur für die Vorschau nachgeladen */
  var MEIN_V = ((document.currentScript && document.currentScript.src) || '').split('?')[1] || '';
  var naturLaden = null, leiterLaden = null;
  function skriptLaden(datei) {
    return new Promise(function (ok, fehler) {
      var sc = document.createElement('script'); sc.src = datei + (MEIN_V ? '?' + MEIN_V : '');
      sc.onload = ok; sc.onerror = fehler; document.head.appendChild(sc);
    });
  }
  function naturBereit() {
    if (window.SynthoraOrchideen) return Promise.resolve(window.SynthoraOrchideen);
    if (!naturLaden) naturLaden = skriptLaden('synthora-natur.js').then(function () { return window.SynthoraOrchideen; });
    return naturLaden;
  }
  function leiterBereit() {
    if (window.SynthoraLeiter) return Promise.resolve(window.SynthoraLeiter);
    if (!leiterLaden) leiterLaden = skriptLaden('synthora-leiter.js').then(function () { return window.SynthoraLeiter; });
    return leiterLaden;
  }

  /* Mini-Startseite als Standbild (Leiste oben, Leiterbahnen, Überschrift, Würfel, Kacheln, Orchideen) –
     wie die Startseite in einem 1440 × 900 großen Fenster, ohne Wind, Bienen und Tropfen */
  var KACHEL_NAMEN = { semester: 'Semesterplaner', finanzen: 'Finanz-Hub', spiele: 'Zeitvertreib', wunsch: 'Wunschliste', wetter: 'Wetter & Info', zukunft: 'Zukunft & Ideen' };
  function sichtbareKacheln() {
    var k = entwurf.kacheln || {}, aus = k.aus || [], alle = Object.keys(KACHEL_NAMEN);
    return (k.reihenfolge || []).filter(function (id) { return alle.indexOf(id) >= 0; }).concat(alle.filter(function (id) { return (k.reihenfolge || []).indexOf(id) < 0; }))
      .filter(function (id) { return aus.indexOf(id) < 0; });
  }
  function miniSeite(o) {
    var rahmen = el('div', 'vs-rahmen');
    var leiter = document.createElement('canvas'); leiter.className = 'vs-leiter';
    var natur = document.createElement('canvas'); natur.className = 'vs-natur';
    var seite = el('div', 'vs-seite'); seite.setAttribute('aria-hidden', 'true');
    var kopf = el('div', 'vs-kopf');
    var logo = document.createElement('img'); logo.src = 'bilder/synthora-logo.webp'; logo.alt = ''; kopf.appendChild(logo);
    ['Dashboard', 'Studium', 'Finanzen', 'Games', 'Wunschliste', 'Community'].forEach(function (t, i) { kopf.appendChild(el('span', i ? '' : 'an', t)); });
    var rechts = el('span', 'vs-rechts'); rechts.appendChild(el('span', 'vs-suche', 'Suche')); rechts.appendChild(el('span', 'vs-chip', '● ' + ((sitzung && sitzung.profil && sitzung.profil.name) || 'Niklas'))); kopf.appendChild(rechts);
    var inhalt = el('div', 'vs-inhalt');
    var hero = el('div', 'vs-hero'), text = el('div', 'vs-text');
    text.appendChild(el('span', 'vs-gruss', '● Guten Tag'));
    var h1 = el('h1'); h1.appendChild(document.createTextNode('Your Digital ')); h1.appendChild(el('span', null, 'Universe Begins')); h1.appendChild(document.createTextNode(' Here'));
    text.appendChild(h1); var unter = el('p', null, 'Semesterplaner, Finanzen, Games & mehr – alles an einem Ort.'); unter.hidden = !entwurf.anzeige.unterzeile; text.appendChild(unter);
    var wuerfel = document.createElement('img'); wuerfel.src = 'bilder/wuerfel-vorschau.webp'; wuerfel.alt = ''; wuerfel.className = 'vs-wuerfel';
    var buehne = el('div', 'vs-buehne'); buehne.appendChild(wuerfel);
    hero.appendChild(text); hero.appendChild(buehne);
    var titel = el('div', 'vs-titel'), titelText = el('span', 'vs-titel-text', 'Dashboard'), titelKnopf = el('span', 'vs-anpassen', '⚙️ Anpassen');
    titelText.hidden = !dashboardTitelDa(); titelKnopf.hidden = !entwurf.anzeige.anpassen; titel.hidden = titelText.hidden && titelKnopf.hidden;
    titel.appendChild(titelText); titel.appendChild(titelKnopf);
    var kacheln = el('div', 'vs-kacheln');
    // nur die Kacheln, die auch auf der Startseite zu sehen sind – in deiner Reihenfolge
    sichtbareKacheln().forEach(function (id) { var k = el('div', 'vs-kachel'); k.appendChild(el('i')); k.appendChild(el('b', null, KACHEL_NAMEN[id])); kacheln.appendChild(k); });
    var kachelGruppe = el('div', 'vs-kachelgruppe'); kachelGruppe.appendChild(titel); kachelGruppe.appendChild(kacheln);
    kacheln.hidden = !kacheln.children.length; kachelGruppe.hidden = kacheln.hidden && titel.hidden;
    inhalt.appendChild(hero); inhalt.appendChild(kachelGruppe);
    seite.appendChild(kopf); seite.appendChild(inhalt);
    var marke = el('div', 'vs-marke'); marke.hidden = true;
    rahmen.appendChild(leiter); rahmen.appendChild(natur); rahmen.appendChild(seite); rahmen.appendChild(marke);
    var zustand = { bereiche: [] };
    function stil() {
      var w = rahmen.clientWidth; if (!w) return;
      var k = w / 1440, gr = (o.groesse ? o.groesse() : entwurf.groesse) || GROESSE_STD, g = gr.inhalt;
      seite.style.transform = 'scale(' + k + ')';
      seite.style.setProperty('--vg', g);
      seite.style.setProperty('--vgt', gr.titel); seite.style.setProperty('--vgw', gr.wuerfel); seite.style.setProperty('--vgk', gr.kacheln);
      ['titel', 'wuerfel', 'kacheln'].forEach(function (z) { var pp = (gr.pos && gr.pos[z]) || [0, 0]; seite.style.setProperty('--v' + z + '-x', pp[0]); seite.style.setProperty('--v' + z + '-y', pp[1]); });
    }
    function malen() {
      stil();
      var w = rahmen.clientWidth; if (!w) return;
      var k = w / 1440;
      var lz = o.leiter ? o.leiter() : entwurf.leiter;
      leiter.hidden = lz && lz.an === false;
      var lpx = Math.min(1440 * 0.38, 820) * k;
      leiter.style.width = leiter.style.height = lpx + 'px'; leiter.style.top = 60 * k + 'px';
      leiterBereit().then(function (L) { if (L && leiter.isConnected && !leiter.hidden) L.statisch(leiter, lz, lpx); }).catch(function () {});
      naturBereit().then(function (N) {
        if (!N || !natur.isConnected) return;
        var m = o.markiert ? o.markiert() : null;
        zustand.bereiche = N.vorschauSzene(natur, entwurf.orchideen, m, entwurf.groesse ? entwurf.groesse.orchideen : 1);
        var b = m && zustand.bereiche.filter(function (x) { return x.id === m.id && x.teil === m.teil; })[0];
        marke.hidden = !b;
        if (b) {
          marke.textContent = (m.teil === 'blaetter' ? '🍃 Blätter ' : '🌸 Blüten ') + D.ORCHIDEEN.plaetze[m.id];
          marke.style.left = Math.max(4, Math.min(w - 150, b.x - 60)) + 'px';
          marke.style.top = Math.max(4, b.y - b.r - 26) + 'px';
        }
      }).catch(function () {});
    }
    if (o.klick) {
      rahmen.classList.add('klickbar');
      rahmen.addEventListener('click', function (e) {
        var r = rahmen.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = 1e9;
        zustand.bereiche.forEach(function (b) { var dd = Math.hypot(b.x - x, b.y - y) / b.r; if (dd < bd) { bd = dd; best = b; } });
        if (best && bd < 1.6) o.klick(best);
      });
    }
    // Verschieben: Überschrift, Würfel und Kacheln (nur gemeinsam) mit Maus oder Finger ziehen
    if (o.ziehen) {
      rahmen.classList.add('ziehbar');
      [[text, 'titel', 'Überschrift'], [buehne, 'wuerfel', 'Würfel'], [kachelGruppe, 'kacheln', 'Kacheln']].forEach(function (z) {
        var elz = z[0], key = z[1];
        elz.classList.add('vs-ziehbar'); elz.dataset.name = z[2]; elz.dataset.ziel = key;
        elz.addEventListener('pointerdown', function (e) {
          e.preventDefault(); elz.setPointerCapture(e.pointerId); elz.classList.add('zieht');
          var gr = entwurf.groesse, k = rahmen.clientWidth / 1440, vb = Math.min(1209 * gr.inhalt, 1408);
          var start = [e.clientX, e.clientY], von = gr.pos[key].slice();
          function bewegen(ev) {
            var dx = (ev.clientX - start[0]) / k / vb, dy = (ev.clientY - start[1]) / k / vb;
            gr.pos[key] = [Math.max(-1, Math.min(1, von[0] + dx)), Math.max(-1, Math.min(1, von[1] + dy))];
            o.ziehen(key);
          }
          function loslassen() { elz.classList.remove('zieht'); elz.removeEventListener('pointermove', bewegen); elz.removeEventListener('pointerup', loslassen); elz.removeEventListener('pointercancel', loslassen); }
          elz.addEventListener('pointermove', bewegen); elz.addEventListener('pointerup', loslassen); elz.addEventListener('pointercancel', loslassen);
        });
      });
    }
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { malen(); }); ro.observe(rahmen); }
    setTimeout(malen, 0);
    return { el: rahmen, malen: malen, stil: stil };
  }

  var orchideeGewaehlt = 'or', orchideeTeil = 'blueten';
  function zeichneOrchideen() {
    var O = D.ORCHIDEEN;
    var s = abschnitt('🌸 Orchideen', 'Tippe in der Vorschau auf Blüten oder Blätter einer Orchidee und wähle darunter die Farbe – sie wechselt sofort.');
    hinweisVorschau(s);
    var mini = miniSeite({ markiert: function () { return { id: orchideeGewaehlt, teil: orchideeTeil }; },
      klick: function (b) { orchideeGewaehlt = b.id; orchideeTeil = b.teil; aktualisieren(true); } });
    s.appendChild(mini.el);

    // Auswahl: welche Orchidee, Blüten oder Blätter – dazu die Nahansicht
    var wahl = el('div', 'orchideen-wahl');
    var nah = document.createElement('canvas'); nah.className = 'orchideen-nah'; nah.setAttribute('role', 'img');
    var steuer = el('div', 'orchideen-steuer');
    var plaetze = el('div', 'orchideen-plaetze'); plaetze.setAttribute('role', 'radiogroup'); plaetze.setAttribute('aria-label', 'Welche Orchidee?');
    Object.keys(O.plaetze).forEach(function (k) {
      var b = el('button', 'orchideen-platz'); b.type = 'button'; b.dataset.platz = k; b.setAttribute('role', 'radio');
      b.appendChild(el('b', null, 'Orchidee ' + O.plaetze[k])); b.appendChild(el('span', null, '')); b.appendChild(el('span', 'blatt-info', ''));
      b.addEventListener('click', function () { orchideeGewaehlt = k; aktualisieren(true); });
      plaetze.appendChild(b);
    });
    var teile = el('div', 'orchideen-teile'); teile.setAttribute('role', 'radiogroup'); teile.setAttribute('aria-label', 'Blüten oder Blätter');
    [['blueten', '🌸 Blüten'], ['blaetter', '🍃 Blätter']].forEach(function (t) {
      var b = el('button', 'orchideen-teil', t[1]); b.type = 'button'; b.dataset.teil = t[0]; b.setAttribute('role', 'radio');
      b.addEventListener('click', function () { orchideeTeil = t[0]; aktualisieren(true); });
      teile.appendChild(b);
    });
    steuer.appendChild(plaetze); steuer.appendChild(teile);
    wahl.appendChild(nah); wahl.appendChild(steuer);
    s.appendChild(wahl);

    var s2 = abschnitt('', '');
    var s2t = el('h3'), s2p = el('p', 'settings-text');
    s2.appendChild(s2t); s2.appendChild(s2p);
    var karten = el('div', 'orchideen-sorten');
    s2.appendChild(karten);
    var s3 = abschnitt('🎨 Farben', 'Eine Grundfarbe wählen oder selbst mischen – Schattierung, Adern und Glanz passen sich automatisch an.');
    var farbHalter = el('div');
    s3.appendChild(farbHalter);

    function wert() { return orchideeTeil === 'blaetter' ? entwurf.orchideen.blaetter[orchideeGewaehlt] : entwurf.orchideen[orchideeGewaehlt]; }
    function setze(f) {
      if (orchideeTeil === 'blaetter') entwurf.orchideen.blaetter[orchideeGewaehlt] = f; else entwurf.orchideen[orchideeGewaehlt] = f;
      nachOrchideen(); aktualisieren(false);
    }
    function kartenNeu() {
      karten.innerHTML = '';
      var bl = orchideeTeil === 'blaetter', liste = bl ? O.blaetter : O.sorten;
      s2t.textContent = bl ? '✨ Echte Blattfarben' : '✨ Echte Orchideen';
      s2p.textContent = bl ? 'Nach dem Foto der Orchideenblätter: Mittelfalte, wachsiger Glanz, Flecken und Rand.' : 'Farben nach echten Videos und Fotos – mit allen Details der jeweiligen Sorte.';
      Object.keys(liste).forEach(function (id) {
        var k = el('button', 'orchideen-sorte'); k.type = 'button'; k.dataset.sorte = id;
        var cv = document.createElement('canvas'); cv.className = 'orchideen-sorte-bild'; cv.setAttribute('aria-hidden', 'true');
        k.appendChild(cv); k.appendChild(el('b', null, liste[id]));
        k.addEventListener('click', function () { setze(id); });
        karten.appendChild(k);
      });
      naturBereit().then(function (N) {
        if (!N) return;
        karten.querySelectorAll('.orchideen-sorte-bild').forEach(function (cv) { if (cv.isConnected) N[bl ? 'vorschauBlatt' : 'vorschauBluete'](cv, cv.parentNode.dataset.sorte); });
      }).catch(function () { karten.appendChild(el('p', 'settings-text klein', 'Die Vorschau konnte nicht geladen werden.')); });
    }
    function farbenNeu() {
      farbHalter.innerHTML = '';
      farbHalter.appendChild(farbBereich({ eigene: orchideeTeil === 'blaetter' ? 'blatt' : 'orchidee', max: 1,
        lesen: function () { var v = wert(); return D.istFarbe(v) ? [v] : []; },
        setzen: function (l) { if (l[0]) setze(l[0].toLowerCase()); } }));
    }
    function aktualisieren(neuAufbauen) {
      plaetze.querySelectorAll('.orchideen-platz').forEach(function (b) {
        var an = b.dataset.platz === orchideeGewaehlt;
        b.classList.toggle('aktiv', an); b.setAttribute('aria-checked', String(an));
        b.querySelector('span').textContent = '🌸 ' + D.orchideenName(entwurf.orchideen[b.dataset.platz]);
        b.querySelector('.blatt-info').textContent = '🍃 ' + D.blattName(entwurf.orchideen.blaetter[b.dataset.platz]);
      });
      teile.querySelectorAll('.orchideen-teil').forEach(function (b) { var an = b.dataset.teil === orchideeTeil; b.classList.toggle('aktiv', an); b.setAttribute('aria-checked', String(an)); });
      if (neuAufbauen) { kartenNeu(); farbenNeu(); }
      karten.querySelectorAll('.orchideen-sorte').forEach(function (k) { var an = wert() === k.dataset.sorte; k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); });
      nah.setAttribute('aria-label', 'Nahansicht: ' + (orchideeTeil === 'blaetter' ? 'Blätter' : 'Blüten') + ' der Orchidee ' + O.plaetze[orchideeGewaehlt]);
      mini.malen();
      naturBereit().then(function (N) { if (N && nah.isConnected) N.vorschauNah(nah, entwurf.orchideen, orchideeGewaehlt, orchideeTeil); }).catch(function () {});
    }
    aktualisieren(true);
  }
  function nachOrchideen() {
    var SD = window.SynthoraDashboard;
    if (SD && SD.orchideen) SD.orchideen(entwurf.orchideen);
    aendern();
  }

  /* ---------- 💡 LEDs (Leiterbahnen oben links) ---------- */
  var LEITER_ARTEN = [['original', 'Original-Synthora', 'Glasröhren mit breitem Lichtband und Glasknöpfen'], ['cyber', 'Cyber-Röhren', 'Dicke Röhren mit einzelnen LED-Chips, Metallringen und dunklen Abschnitten']];
  var LEITER_STD = { an: true, stil: 'original', effekt: 'lauflicht', tempo: 1, helligkeit: 1, farben: 'synthora' };
  var LEITER_SCHEMEN = [['synthora', 'Synthora'], ['regenbogen', 'Regenbogen'], ['polar', 'Polarlicht'], ['glut', 'Glut'], ['neon', 'Neon']];
  function leiterSauber(l) {
    l = Object.assign({}, LEITER_STD, l && typeof l === 'object' ? l : {});
    if (l.stil !== 'cyber') l.stil = 'original';
    if (Array.isArray(l.farben)) { l.farben = l.farben.filter(D.istFarbe).slice(0, 3); if (!l.farben.length) l.farben = 'synthora'; }
    else if (!LEITER_SCHEMEN.some(function (x) { return x[0] === l.farben; })) l.farben = 'synthora';
    return l;
  }
  function zeichneLeiter() {
    var l = entwurf.leiter;
    var s = abschnitt(null);
    var h = el('h3', 'mit-schalter', '💡 LEDs');
    h.appendChild(schalter(l.an !== false, 'LEDs anzeigen', function (an) { l.an = an; gruppe.classList.toggle('aus', !an); nachLeiter(); }));
    s.appendChild(h);
    s.appendChild(el('p', 'settings-text', 'Die leuchtenden Glasröhren oben links auf der Startseite. Wähle zwischen zwei Arten, dazu Effekt, Tempo, Helligkeit und Farben.'));
    hinweisVorschau(s);
    var mini = miniSeite({ leiter: function () { return entwurf.leiter; } });
    s.appendChild(mini.el);
    var gruppe = el('div', 'regler-gruppe' + (l.an === false ? ' aus' : ''));
    // Art der LEDs: zwei Karten mit echtem Bild
    var arten = el('div', 'leiter-arten'); arten.setAttribute('role', 'radiogroup'); arten.setAttribute('aria-label', 'Art der LEDs');
    function artenMalen() {
      leiterBereit().then(function (L) { arten.querySelectorAll('canvas').forEach(function (cv) { if (L && cv.isConnected) L.statisch(cv, Object.assign({}, l, { an: true, stil: cv.dataset.stil }), cv.clientWidth || 200); }); }).catch(function () {});
    }
    LEITER_ARTEN.forEach(function (x) {
      var b = el('button', 'leiter-art' + (l.stil === x[0] ? ' aktiv' : '')); b.type = 'button'; b.dataset.stil = x[0]; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(l.stil === x[0]));
      var cv = document.createElement('canvas'); cv.dataset.stil = x[0]; b.appendChild(cv);
      var n = el('span'); n.appendChild(el('b', null, x[1])); n.appendChild(el('small', null, x[2])); b.appendChild(n);
      b.addEventListener('click', function () { l.stil = x[0]; arten.querySelectorAll('button').forEach(function (y) { y.classList.toggle('aktiv', y === b); y.setAttribute('aria-checked', String(y === b)); }); nachLeiter(); schemenMalen(); });
      arten.appendChild(b);
    });
    gruppe.appendChild(el('span', 'farb-titel', 'Art der LEDs')); gruppe.appendChild(arten);
    var eff = el('div', 'leiter-effekte'); eff.setAttribute('role', 'radiogroup'); eff.setAttribute('aria-label', 'Effekt');
    [['lauflicht', '⚡ Lauflicht'], ['welle', '🌊 Farbwelle'], ['atmen', '🫧 Atmen'], ['ruhig', '◐ Ruhig']].forEach(function (x) {
      var b = el('button', 'orchideen-teil' + (l.effekt === x[0] ? ' aktiv' : ''), x[1]); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(l.effekt === x[0]));
      b.addEventListener('click', function () { l.effekt = x[0]; eff.querySelectorAll('button').forEach(function (y) { y.classList.toggle('aktiv', y === b); y.setAttribute('aria-checked', String(y === b)); }); nachLeiter(); });
      eff.appendChild(b);
    });
    gruppe.appendChild(eff);
    gruppe.appendChild(regler('Geschwindigkeit', l.tempo, 0.2, 3, 0.1, prozent, function (v) { l.tempo = v; nachLeiter(); }));
    gruppe.appendChild(regler('Helligkeit', l.helligkeit, 0.3, 1.6, 0.05, prozent, function (v) { l.helligkeit = v; nachLeiter(); }));
    var schemen = el('div', 'leiter-schemen');
    function schemenMalen() {
      schemen.innerHTML = '';
      LEITER_SCHEMEN.concat([['eigene', 'Eigene Farben']]).forEach(function (x) {
        var an = x[0] === 'eigene' ? Array.isArray(l.farben) : l.farben === x[0];
        var b = el('button', 'orchideen-sorte' + (an ? ' aktiv' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(an));
        var cv = document.createElement('canvas'); cv.className = 'leiter-schema-bild'; b.appendChild(cv); b.appendChild(el('b', null, x[1]));
        b.addEventListener('click', function () {
          if (x[0] === 'eigene') { if (!Array.isArray(l.farben)) l.farben = ['#5ee7f2', '#ff5ad8', '#ffe14d']; }
          else l.farben = x[0];
          nachLeiter(); schemenMalen(); artenMalen(); eigeneZeigen();
        });
        schemen.appendChild(b);
        leiterBereit().then(function (L) { if (L && cv.isConnected) L.statisch(cv, Object.assign({}, l, { farben: x[0] === 'eigene' ? (Array.isArray(l.farben) ? l.farben : ['#5ee7f2', '#ff5ad8', '#ffe14d']) : x[0], an: true }), cv.clientWidth || 96); }).catch(function () {});
      });
    }
    var eigeneBox = el('div');
    function eigeneZeigen() {
      eigeneBox.innerHTML = '';
      if (!Array.isArray(l.farben)) return;
      eigeneBox.appendChild(el('span', 'farb-titel', 'Deine LED-Farben (bis zu 3)'));
      eigeneBox.appendChild(farbBereich({ eigene: 'leiter', max: 3, lesen: function () { return l.farben; }, setzen: function (x) { l.farben = x.slice(0, 3); nachLeiter(); schemenMalen(); artenMalen(); } }));
    }
    gruppe.appendChild(el('span', 'farb-titel', 'Farben'));
    gruppe.appendChild(schemen); gruppe.appendChild(eigeneBox);
    s.appendChild(gruppe);
    artenMalen(); schemenMalen(); eigeneZeigen();
    zeichneLeiter.mini = mini;
  }
  function nachLeiter() {
    var SD = window.SynthoraDashboard;
    if (SD && SD.leiter) SD.leiter(entwurf.leiter);
    if (zeichneLeiter.mini && zeichneLeiter.mini.el.isConnected) zeichneLeiter.mini.malen();
    aendern();
  }

  /* ---------- 📐 Größe ---------- */
  var GROESSE_STD = { inhalt: 0.88, orchideen: 1, titel: 1, wuerfel: 1, kacheln: 1, pos: { titel: [0, 0], wuerfel: [0, 0], kacheln: [0, 0] } };
  function groesseSauber(g) {
    g = g && typeof g === 'object' ? g : {};
    function z(v, a, b, st) { v = Number(v); return isFinite(v) && v !== 0 ? Math.min(b, Math.max(a, v)) : st; }
    var p = g.pos && typeof g.pos === 'object' ? g.pos : {}, pos = {};
    ['titel', 'wuerfel', 'kacheln'].forEach(function (k) { var v = Array.isArray(p[k]) ? p[k] : [0, 0]; pos[k] = [Math.min(1, Math.max(-1, Number(v[0]) || 0)), Math.min(1, Math.max(-1, Number(v[1]) || 0))]; });
    return { inhalt: z(g.inhalt, 0.6, 1.25, 0.88), orchideen: z(g.orchideen, 0.6, 1.5, 1), titel: z(g.titel, 0.6, 1.5, 1), wuerfel: z(g.wuerfel, 0.5, 1.6, 1), kacheln: z(g.kacheln, 0.6, 1.4, 1), pos: pos };
  }
  function zeichneGroesse() {
    var g = entwurf.groesse, mitKacheln = sichtbareKacheln().length > 0 || dashboardTitelDa() || entwurf.anzeige.anpassen;       // nichts davon zu sehen -> hier auch weg
    var s = abschnitt('📐 Größe & Anordnung', (mitKacheln ? 'Wie groß Überschrift, Würfel und Kacheln sind – und wo sie stehen. Zieh sie in der Vorschau einfach an ihren Platz (die Kacheln bewegen sich gemeinsam).' : 'Wie groß Überschrift und Würfel sind – und wo sie stehen. Zieh sie in der Vorschau einfach an ihren Platz.') + ' Gilt für große Bildschirme; auf dem Handy passt sich alles von selbst an.');
    s.appendChild(freiSchalter());
    hinweisVorschau(s);
    var mini = miniSeite({ groesse: function () { return entwurf.groesse; }, ziehen: function () { nachGroesse(mini); } });
    s.appendChild(mini.el);
    var knoepfe = el('div', 'groesse-knoepfe');
    var zurueck = el('button', 'mini-knopf', '↺ Positionen zurücksetzen'); zurueck.type = 'button';
    zurueck.addEventListener('click', function () { g.pos = { titel: [0, 0], wuerfel: [0, 0], kacheln: [0, 0] }; nachGroesse(mini); });
    knoepfe.appendChild(el('span', 'settings-text klein', mitKacheln ? '✋ Überschrift, Würfel oder Kacheln in der Vorschau ziehen' : '✋ Überschrift oder Würfel in der Vorschau ziehen')); knoepfe.appendChild(zurueck);
    s.appendChild(knoepfe);
    var gruppe = el('div', 'regler-gruppe groesse-regler');
    function mitEnden(r, a, b) { var en = el('span', 'regler-enden'); en.appendChild(el('span', null, '◂ ' + a)); en.appendChild(el('span', null, b + ' ▸')); r.appendChild(en); return r; }
    [['inhalt', 'Alles zusammen', 0.6, 1.25], ['titel', 'Überschrift', 0.6, 1.5], ['wuerfel', 'Würfel', 0.5, 1.6], ['kacheln', 'Kacheln', 0.6, 1.4], ['orchideen', 'Orchideen', 0.6, 1.5]].forEach(function (x) {
      if (x[0] === 'kacheln' && !mitKacheln) return;
      gruppe.appendChild(mitEnden(regler(x[1], g[x[0]], x[2], x[3], 0.01, prozent, function (v) { g[x[0]] = v; nachGroesse(mini); }), 'kleiner', 'größer'));
    });
    s.appendChild(gruppe);
  }
  /* 🖱️ Frei verschieben: direkt auf der Startseite mit Maus oder Finger (synthora-verschieben.js wird erst dann geladen) */
  var verschiebt = false, verschiebenLaden = null;
  function freiSchalter() {
    var box = el('div', 'frei-box'), hier = !!document.querySelector('main.start'), breit = window.innerWidth > 860;
    var n = el('span', 'frei-text'); n.appendChild(el('b', null, '🖱️ Direkt auf der Startseite verschieben'));
    n.appendChild(el('small', null, breit ? 'Einschalten, Objekte mit der Maus an ihren Platz ziehen und an der Ecke größer oder kleiner machen. „Fertig“ speichert und schaltet es wieder aus. Lieber klassisch? Unten in der Vorschau geht es genauso.' : 'Geht auf großen Bildschirmen – auf dem Handy ordnet sich alles von selbst an.'));
    var sch = schalter(false, 'Direkt auf der Startseite verschieben', async function (an) {
      if (!an) return;
      if (hier) { freiStart(); return; }
      if (geaendert().length && !(await M.frage('Dafür geht es zur Startseite. Nicht gespeicherte Änderungen verwerfen?', 'Zur Startseite', 'Hier bleiben'))) { zeigeReiter('groesse'); return; }
      location.href = 'hauptseite.html#verschieben';
    });
    if (!breit) { sch.querySelector('input').disabled = true; box.classList.add('aus'); }
    box.appendChild(n); box.appendChild(sch);
    return box;
  }
  async function freiStart() {
    try {
      if (!window.SynthoraVerschieben) await (verschiebenLaden = verschiebenLaden || skriptLaden('synthora-verschieben.js'));
    } catch (e) { verschiebenLaden = null; M.meldung('Konnte nicht geladen werden. Bist du online?', true); zeigeReiter('groesse'); return; }
    var vorher = kopie(entwurf.groesse);
    verschiebt = true;
    await d.zu();
    function zurueck() { verschiebt = false; d.auf(); zeigeReiter('groesse'); aendern(); }
    window.SynthoraVerschieben.start({
      groesse: entwurf.groesse, standard: groesseSauber(null),
      zeigen: function (g) { entwurf.groesse = groesseSauber(g); window.SynthoraDashboard.groesse(entwurf.groesse); return entwurf.groesse; },
      fertig: async function () {
        var anderes = geaendert().some(function (k) { return k !== 'groesse'; });
        if (anderes) { zurueck(); return; }                // in anderen Reitern ist noch etwas offen -> dort weitermachen
        if (await speichern()) { verschiebt = false; M.meldung('Anordnung gespeichert ✓'); }
        else zurueck();                                    // Fehlermeldung steht im Fenster, nichts geht verloren
      },
      abbrechen: function () { entwurf.groesse = vorher; window.SynthoraDashboard.groesse(vorher); zurueck(); }
    });
  }
  function nachGroesse(mini) {
    var SD = window.SynthoraDashboard;
    if (SD && SD.groesse) SD.groesse(entwurf.groesse);
    if (mini) mini.stil();                                    // Positionen und Größen sofort
    clearTimeout(nachGroesse.t); nachGroesse.t = setTimeout(function () { if (mini) mini.malen(); }, 120);   // Orchideen etwas später
    aendern();
  }

  /* ---------- 💧 Regentropfen ---------- */
  function zeichneTropfen() {
    var t = entwurf.tropfen;
    var s = abschnitt(null);
    var h = el('h3', 'mit-schalter', '💧 Wassertropfen');
    h.appendChild(schalter(t.an !== false, 'Wassertropfen anzeigen', function (an) { t.an = an; gruppe.classList.toggle('aus', !an); nachTropfen(); }));
    s.appendChild(h);
    s.appendChild(el('p', 'settings-text', 'Die Tropfen, die über Blätter und Blüten der Orchideen auf der Startseite gleiten, sich an der Spitze sammeln und herabfallen.'));
    hinweisVorschau(s);
    var gruppe = el('div', 'regler-gruppe' + (t.an === false ? ' aus' : ''));
    REGLER.forEach(function (r) {
      gruppe.appendChild(regler(r.text, t[r.feld], r.min, r.max, r.step, r.zeige, function (v) { t[r.feld] = v; nachTropfen(); }));
    });
    s.appendChild(gruppe);
  }
  function nachTropfen() {
    if (window.SynthoraTropfen) entwurf.tropfen = Object.assign(entwurf.tropfen, window.SynthoraTropfen.setze(entwurf.tropfen));
    aendern();
  }

  /* ---------- 🐝 Bienen ---------- */
  function zeichneBienen() {
    var b = entwurf.bienen;
    var s = abschnitt(null);
    var h = el('h3', 'mit-schalter', '🐝 Bienen');
    h.appendChild(schalter(b.an !== false, 'Bienen anzeigen', function (an) { b.an = an; gruppe.classList.toggle('aus', !an); nachBienen(); }));
    s.appendChild(h);
    s.appendChild(el('p', 'settings-text', 'Honigbienen, die zwischen den Orchideen fliegen, vor einer Blüte schweben, landen und ein wenig herumkrabbeln.'));
    hinweisVorschau(s);
    var gruppe = el('div', 'regler-gruppe' + (b.an === false ? ' aus' : ''));
    BIENEN_REGLER.forEach(function (r) {
      var rg = regler(r.text, b[r.feld], r.min, r.max, r.step, r.zeige, function (v) { b[r.feld] = v; nachBienen(); });
      if (r.enden) { var en = el('span', 'regler-enden'); en.appendChild(el('span', null, '◂ ' + r.enden[0])); en.appendChild(el('span', null, r.enden[1] + ' ▸')); rg.appendChild(en); }
      gruppe.appendChild(rg);
    });
    s.appendChild(gruppe);
  }
  function nachBienen() {
    if (window.SynthoraBienen) entwurf.bienen = Object.assign(entwurf.bienen, window.SynthoraBienen.setze(entwurf.bienen));
    aendern();
  }

  /* ---------- 🍃 Wind ---------- */
  function zeichneWind() {
    var w = entwurf.wind;
    var s = abschnitt('🍃 Wind', 'Wie stark sich Blätter, Blütenstiele und Blüten der Orchideen im Wind bewegen. 0 % = Windstille.');
    hinweisVorschau(s);
    var gruppe = el('div', 'regler-gruppe');
    gruppe.appendChild(regler('Windstärke', w.staerke, 0, 2.5, 0.1, prozent, function (v) { w.staerke = v; nachWind(); }));
    var z = el('div', 'regler mit-schalter-zeile');
    var k = el('span'); k.appendChild(document.createTextNode('Windböen '));
    k.appendChild(el('small', 'settings-text', 'ab und zu ein kräftigerer Stoß'));
    z.appendChild(k);
    z.appendChild(schalter(w.boeen !== false, 'Windböen', function (an) { w.boeen = an; nachWind(); }));
    gruppe.appendChild(z);
    s.appendChild(gruppe);
  }
  function nachWind() {
    if (window.SynthoraWind) entwurf.wind = Object.assign(entwurf.wind, window.SynthoraWind.setze(entwurf.wind));
    aendern();
  }

  /* ---------- ✨ Namensstil ---------- */
  var nsVorschau = null;
  function nachName() {
    if (nsVorschau) {
      nsVorschau.innerHTML = '';
      var gross = D.namensschild(sitzung.profil.name, entwurf.namensstil); gross.classList.add('riesig');
      nsVorschau.appendChild(gross);
      var zeile = el('p', 'ns-vorschau-klein');
      zeile.appendChild(document.createTextNode('So sieht es in der Community aus: von '));
      zeile.appendChild(D.namensschild(sitzung.profil.name, entwurf.namensstil));
      nsVorschau.appendChild(zeile);
    }
    aendern();
  }
  function zeichneNamensstil() {
    var ns = entwurf.namensstil;
    var oben = el('div', 'ns-vorschau-box');
    nsVorschau = el('div', 'ns-vorschau'); oben.appendChild(nsVorschau);
    d.inhalt.appendChild(oben);
    nachName();

    // Schriftart
    var s1 = abschnitt('🔤 Schriftart');
    var g = el('div', 'schrift-raster');
    Object.keys(D.SCHRIFTEN).forEach(function (key) {
      var f = D.SCHRIFTEN[key];
      D.schriftLaden(key);
      var b = el('button', 'schrift-wahl'); b.type = 'button';
      b.setAttribute('aria-pressed', String(ns.schrift === key));
      var probe = el('span', 'schrift-probe', sitzung.profil.name); probe.style.fontFamily = f.css; if (f.s) probe.style.fontSize = (1.05 * f.s) + 'rem';
      b.appendChild(probe); b.appendChild(el('small', null, f.n));
      b.addEventListener('click', function () {
        ns.schrift = key;
        g.querySelectorAll('.schrift-wahl').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        nachName();
      });
      g.appendChild(b);
    });
    s1.appendChild(g);

    // Schriftfarbe + Effekt
    var s2 = abschnitt('🌈 Farbe der Buchstaben', 'Wie bei einer RGB-Tastatur: wähle einen Effekt und die Farben, die darüber laufen.');
    var eff = el('div', 'effekt-wahl');
    var tempoBox = el('div');
    Object.keys(D.EFFEKTE).forEach(function (key) {
      var b = el('button', 'effekt-knopf', D.EFFEKTE[key]); b.type = 'button';
      b.setAttribute('aria-pressed', String(ns.effekt === key));
      b.addEventListener('click', function () {
        ns.effekt = key;
        eff.querySelectorAll('.effekt-knopf').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        tempoZeigen(); farbHinweis(); nachName();
      });
      eff.appendChild(b);
    });
    s2.appendChild(eff);
    tempoBox.appendChild(regler('Tempo', ns.tempo, 0.25, 3, 0.05, prozent, function (v) { ns.tempo = v; nachName(); }));
    s2.appendChild(tempoBox);
    function tempoZeigen() { tempoBox.hidden = ns.effekt === 'statisch' || ns.effekt === 'verlauf'; }
    tempoZeigen();
    var hinweis = el('p', 'settings-text klein');
    function farbHinweis() {
      hinweis.textContent = ns.effekt === 'regenbogen' ? 'Die Regenbogenwelle nutzt immer alle Regenbogenfarben.'
        : ns.effekt === 'statisch' ? 'Statisch nutzt die erste gewählte Farbe.'
        : ns.effekt === 'funkeln' ? 'Funkeln: erste Farbe als Grundfarbe, zweite blitzt auf (sonst Weiß).'
        : 'Wähle bis zu 6 Farben – sie laufen in dieser Reihenfolge über deinen Namen.';
    }
    farbHinweis();
    s2.appendChild(hinweis);
    s2.appendChild(farbBereich({ eigene: 'schrift', max: 6, lesen: function () { return ns.farben; }, setzen: function (l) { ns.farben = l; nachName(); } }));

    // Füllung
    var s3 = abschnitt('🎨 Füllung', 'Die Farbe innerhalb des Rahmens um deinen Namen.');
    s3.appendChild(farbBereich({ eigene: 'fuellung', max: 1, lesen: function () { return [ns.fuellung]; }, setzen: function (l) { ns.fuellung = l[0]; nachName(); } }));

    // Rand
    var s4 = abschnitt('⭕ Rand', 'Eine Farbe oder bis zu drei als Verlauf.');
    var fl = el('div', 'zeile-schalter');
    fl.appendChild(el('span', null, 'Rand fließt (animierter Verlauf)'));
    fl.appendChild(schalter(ns.randFliesst, 'Rand fließt', function (an) { ns.randFliesst = an; nachName(); }));
    s4.appendChild(fl);
    s4.appendChild(farbBereich({ eigene: 'rand', max: 3, lesen: function () { return ns.rand; }, setzen: function (l) { ns.rand = l; nachName(); } }));

    // Leuchten
    var s5 = abschnitt(null);
    var h = el('h3', 'mit-schalter', '💡 Leuchten');
    var reg = regler('Intensität', ns.staerke, 0.1, 1.5, 0.05, prozent, function (v) { ns.staerke = v; nachName(); });
    h.appendChild(schalter(ns.leuchten, 'Name leuchtet', function (an) { ns.leuchten = an; reg.classList.toggle('aus', !an); nachName(); }));
    s5.appendChild(h);
    s5.appendChild(el('p', 'settings-text', 'Schaltet das Leuchten von Schrift und Rand ein oder aus.'));
    reg.classList.add('regler-einzeln'); if (!ns.leuchten) reg.classList.add('aus');
    s5.appendChild(reg);
  }

  /* Farbauswahl: Auswahl, Standardfarben, eigene Farben (max. 10), Farbkreis zum Mischen */
  function farbBereich(o) {
    var box = el('div', 'farb-bereich');
    var gewaehltBox = el('div', 'farb-gewaehlt');
    var stdBox = el('div', 'farb-reihe');
    var eigeneBox = el('div', 'farb-reihe');
    var eigeneTitel = el('span', 'farb-titel');
    function swatch(c, aktiv, fn, label) {
      var b = el('button', 'farbfeld' + (aktiv ? ' aktiv' : '')); b.type = 'button';
      b.style.background = c; b.title = label || c; b.setAttribute('aria-label', (label || 'Farbe') + ' ' + c);
      b.setAttribute('aria-pressed', String(!!aktiv));
      b.addEventListener('click', fn);
      return b;
    }
    function waehle(c) {
      var l = o.lesen().slice();
      if (o.max === 1) l = [c];
      else if (l.indexOf(c) >= 0) { if (l.length > 1) l.splice(l.indexOf(c), 1); }
      else if (l.length < o.max) l.push(c);
      else l[l.length - 1] = c;
      o.setzen(l); zeichnen();
    }
    function zeichnen() {
      var l = o.lesen();
      gewaehltBox.innerHTML = '';
      if (o.max > 1) {
        gewaehltBox.appendChild(el('span', 'farb-titel', 'Gewählt (' + l.length + '/' + o.max + ')'));
        var reihe = el('div', 'farb-reihe');
        l.forEach(function (c, i) {
          var chip = el('span', 'farb-chip');
          chip.appendChild(el('i', null)).style.background = c;
          chip.appendChild(el('span', null, c));
          if (l.length > 1) {
            var x = el('button', 'farb-weg', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Farbe ' + c + ' entfernen');
            x.addEventListener('click', function () { var n = o.lesen().slice(); n.splice(i, 1); o.setzen(n); zeichnen(); });
            chip.appendChild(x);
          }
          reihe.appendChild(chip);
        });
        gewaehltBox.appendChild(reihe);
      }
      stdBox.innerHTML = '';
      STANDARD_FARBEN[o.eigene].forEach(function (c) { stdBox.appendChild(swatch(c, l.indexOf(c) >= 0, function () { waehle(c); }, 'Standardfarbe')); });
      var eig = entwurf.farben[o.eigene];
      eigeneTitel.textContent = 'Deine Farben (' + eig.length + '/' + MAX_EIGENE + ')';
      eigeneBox.innerHTML = '';
      eig.forEach(function (c, i) {
        var w = el('span', 'farbfeld-halter');
        w.appendChild(swatch(c, l.indexOf(c) >= 0, function () { waehle(c); }, 'Eigene Farbe'));
        var x = el('button', 'farbfeld-weg', '×'); x.type = 'button'; x.title = 'Aus deinen Farben löschen'; x.setAttribute('aria-label', 'Eigene Farbe ' + c + ' löschen');
        x.addEventListener('click', function () { entwurf.farben[o.eigene].splice(i, 1); zeichnen(); aendern(); });
        w.appendChild(x);
        eigeneBox.appendChild(w);
      });
      if (!eig.length) eigeneBox.appendChild(el('span', 'farb-leer', 'Noch keine – misch dir unten eine und speichere sie.'));
      speichernKnopf.disabled = eig.length >= MAX_EIGENE;
      speichernKnopf.textContent = eig.length >= MAX_EIGENE ? 'Speicher voll (10/10)' : '💾 In meinen Farben speichern';
    }
    // Mischer
    var mischKnopf = el('button', 'mini-knopf farb-mischen', '🎨 Eigene Farbe mischen'); mischKnopf.type = 'button';
    var mischer = el('div', 'farb-mischer'); mischer.hidden = true;
    var aktuelle = o.lesen()[o.lesen().length - 1] || '#ff3366';
    var rad = window.SynthoraFarbrad.erstelle({ wert: aktuelle, aendern: function (h) { aktuelle = h; } });
    mischer.appendChild(rad);
    var mk = el('div', 'farb-mischer-knoepfe');
    var nutzen = el('button', 'knopf knopf--klein', '➕ Verwenden'); nutzen.type = 'button';
    nutzen.addEventListener('click', function () { waehle(rad.wert()); });
    var speichernKnopf = el('button', 'mini-knopf', ''); speichernKnopf.type = 'button';
    speichernKnopf.addEventListener('click', function () {
      var c = rad.wert(), eig = entwurf.farben[o.eigene];
      if (eig.indexOf(c) < 0 && eig.length < MAX_EIGENE) { eig.push(c); aendern(); }
      zeichnen();
    });
    mk.appendChild(nutzen); mk.appendChild(speichernKnopf);
    mischer.appendChild(mk);
    mischKnopf.setAttribute('aria-expanded', 'false');
    mischKnopf.addEventListener('click', function () {
      mischer.hidden = !mischer.hidden;
      mischKnopf.setAttribute('aria-expanded', String(!mischer.hidden));
      mischKnopf.textContent = mischer.hidden ? '🎨 Eigene Farbe mischen' : '▴ Farbmischer schließen';
    });

    box.appendChild(gewaehltBox);
    box.appendChild(el('span', 'farb-titel', 'Standardfarben'));
    box.appendChild(stdBox);
    box.appendChild(eigeneTitel);
    box.appendChild(eigeneBox);
    box.appendChild(mischKnopf);
    box.appendChild(mischer);
    zeichnen();
    return box;
  }

  /* ---------- 🖼️ Profilbild ---------- */
  function zeichneProfilbild() {
    var s = abschnitt('🖼️ Profilbild', 'Dein Bild erscheint in deinem Profil, oben neben deinem Namen und in der Mitgliederliste.');
    var reihe = el('div', 'bild-einstellung');
    var vor = el('div', 'bild-vorschau-gross');
    vor.appendChild(D.avatar(sitzung.profil.name, entwurf.avatar_url, 'riesig'));
    reihe.appendChild(vor);
    var rechts = el('div', 'bild-aktionen');
    var datei = el('label', 'knopf knopf--klein datei-knopf');
    datei.appendChild(document.createTextNode(entwurf.avatar_url ? '📷 Anderes Bild' : '📷 Bild hochladen'));
    var input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.className = 'sr-only';
    datei.appendChild(input);
    rechts.appendChild(datei);
    if (entwurf.avatar_url) {
      var weg = el('button', 'mini-knopf gefahr', '🗑 Bild entfernen'); weg.type = 'button';
      weg.addEventListener('click', function () { entwurf.avatar_url = null; zeigeReiter('profilbild'); aendern(); });
      rechts.appendChild(weg);
    }
    var info = el('p', 'settings-text klein', 'JPG, PNG oder WebP. Das Bild wird quadratisch zugeschnitten und verkleinert.');
    rechts.appendChild(info);
    var status = el('p', 'settings-text klein'); rechts.appendChild(status);
    reihe.appendChild(rechts);
    s.appendChild(reihe);

    input.addEventListener('change', async function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (!f) return;
      status.textContent = 'Bild wird vorbereitet …';
      try {
        var blob = await quadrat(f, 400);
        status.textContent = 'Hochladen …';
        var pfad = ich.id + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
        var r = await S.client.storage.from(BUCKET).upload(pfad, blob, { contentType: 'image/jpeg', upsert: false });
        if (r.error) throw r.error;
        var url = S.client.storage.from(BUCKET).getPublicUrl(pfad).data.publicUrl;
        hochgeladen.push(url);
        entwurf.avatar_url = url;
        zeigeReiter('profilbild'); aendern();
      } catch (e) {
        console.warn(e);
        var m = (e && e.message) || '';
        status.textContent = /bucket|not found/i.test(m) ? 'Der Speicher für Profilbilder fehlt noch (supabase-profil-clubs.sql ausführen).'
          : /lesen|decode/i.test(m) ? 'Dieses Bildformat kann dein Browser nicht öffnen – bitte JPG oder PNG nehmen.'
          : 'Hochladen hat nicht geklappt. Bitte noch einmal versuchen.';
      }
    });

    var s2 = abschnitt(null);
    var h = el('h3', 'mit-schalter', '👁️ Für andere sichtbar');
    h.appendChild(schalter(!entwurf.avatar_privat, 'Profilbild für andere Mitglieder sichtbar', function (an) {
      entwurf.avatar_privat = !an; sicht.textContent = text(); aendern();
    }));
    s2.appendChild(h);
    function text() {
      return entwurf.avatar_privat
        ? '🔒 Privat: Nur du siehst dein Bild. Alle anderen sehen den Anfangsbuchstaben deines Namens.'
        : '🌍 Alle angemeldeten Mitglieder sehen dein Profilbild. Gäste sehen es nie.';
    }
    var sicht = el('p', 'settings-text', text()); s2.appendChild(sicht);
    s2.appendChild(el('p', 'settings-text klein', '💡 Tipp: Ein Bild, auf dem man dich nicht eindeutig erkennt (z. B. ein Motiv, Haustier oder Avatar), ist oft die entspanntere Wahl.'));
  }

  function quadrat(datei, px) {
    return new Promise(function (ok, nein) {
      var url = URL.createObjectURL(datei), img = new Image();
      img.onload = function () {
        var n = Math.min(img.naturalWidth, img.naturalHeight);
        if (!n) { URL.revokeObjectURL(url); nein(new Error('Bild nicht lesbar')); return; }
        var c = document.createElement('canvas'); c.width = c.height = Math.min(px, n);
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#10141d'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, (img.naturalWidth - n) / 2, (img.naturalHeight - n) / 2, n, n, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : nein(new Error('Bild nicht lesbar')); }, 'image/jpeg', 0.88);
      };
      img.onerror = function () { URL.revokeObjectURL(url); nein(new Error('Bild nicht lesbar')); };
      img.src = url;
    });
  }
  function eigenerPfad(u) {
    var m = typeof u === 'string' && u.match(/\/storage\/v1\/object\/public\/profilbilder\/([0-9a-f-]{36}\/[A-Za-z0-9._-]+)$/);
    return m && ich && m[1].indexOf(ich.id + '/') === 0 ? m[1] : null;
  }
  function bildLoeschen(u) {
    var p = eigenerPfad(u);
    if (p) S.client.storage.from(BUCKET).remove([p]).then(function () {}, function () {});
  }

  /* ---------- 📝 Über mich ---------- */
  var WARNUNGEN = [
    [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, 'eine E-Mail-Adresse'],
    [/(\+|00)\d[\d \/-]{6,}|\b0\d{2,5}[ \/-]?\d{3,}/, 'eine Telefonnummer'],
    [/\b[a-zäöüß-]+(straße|strasse|str\.|weg|gasse|allee|platz|ring|damm)\s*\d+/i, 'eine Adresse'],
    [/\b\d{5}\b/, 'eine Postleitzahl'],
    [/\b\d{1,2}\.\s?\d{1,2}\.\s?(19|20)?\d{2}\b/, 'ein genaues Datum (z. B. Geburtstag)'],
    [/\b[A-Z]{2}\d{2}(\s?\d{4}){3,}/i, 'eine Kontonummer'],
    [/https?:\/\/|www\.|(^|\s)@[a-z0-9_.]{3,}/i, 'einen Link oder Nutzernamen von anderen Plattformen'],
    [/\b(schule|gymnasium|realschule|grundschule|arbeite bei|arbeitgeber)\b/i, 'deine Schule oder deinen Arbeitsplatz']
  ];
  function zeichneUeber() {
    var b = entwurf.bio;
    var s = abschnitt('📝 Über mich', 'Erzähl der Community ein bisschen von dir – wie eine Bio. Alles ist freiwillig.');
    var schutz = el('div', 'datenschutz-hinweis');
    schutz.appendChild(el('b', null, '🔒 Kurz nachgedacht, bevor du etwas einträgst'));
    schutz.appendChild(el('p', null, 'Alles hier sehen alle Mitglieder. Einzeln wirken Angaben oft harmlos – zusammen verraten sie schnell mehr, als man denkt: wer du bist, wo du wohnst, wann du wo bist. Und was einmal im Netz steht, bekommt man kaum zurück.'));
    var ul = el('ul');
    ['Keine Adresse, Telefonnummer, E-Mail oder Kontodaten.', 'Kein vollständiges Geburtsdatum – das Alter reicht.', 'Lieber eine Region statt des genauen Ortes, keine Schule oder Arbeitsstelle.', 'Frag dich: Würde ich das auch einem Fremden auf der Straße erzählen?']
      .forEach(function (t) { ul.appendChild(el('li', null, t)); });
    schutz.appendChild(ul);
    s.appendChild(schutz);

    var warn = el('p', 'bio-warnung'); warn.hidden = true; warn.setAttribute('role', 'status');
    function pruefen() {
      var alles = [b.text, b.geburtsort, b.lieblingstier].join(' \n ');
      var funde = WARNUNGEN.filter(function (w) { return w[0].test(alles); }).map(function (w) { return w[1]; });
      warn.hidden = !funde.length;
      warn.textContent = funde.length ? '⚠️ Sieht aus, als stünde hier ' + funde.join(', ') + '. Magst du das wirklich mit allen teilen?' : '';
    }

    var t = el('label', 'feld');
    var tk = el('span', null, 'Text'); var zaehler = el('small', null, ''); tk.appendChild(document.createTextNode(' ')); tk.appendChild(zaehler);
    t.appendChild(tk);
    var ta = document.createElement('textarea'); ta.rows = 4; ta.maxLength = 300; ta.value = b.text; ta.placeholder = 'z. B. Was du gern machst, worauf du gerade Lust hast …';
    function zaehlen() { zaehler.textContent = '(' + ta.value.length + '/300)'; }
    zaehlen();
    ta.addEventListener('input', function () { b.text = ta.value; zaehlen(); pruefen(); aendern(); });
    t.appendChild(ta); s.appendChild(t);

    var fragen = el('div', 'bio-fragen');
    window.SynthoraProfil.FRAGEN.forEach(function (f) {
      var l = el('label', 'feld');
      l.appendChild(el('span', null, f.icon + ' ' + f.text));
      var i = document.createElement('input');
      i.value = b[f.key]; i.maxLength = f.key === 'alter' ? 3 : 40; i.autocomplete = 'off';
      if (f.key === 'alter') { i.inputMode = 'numeric'; i.placeholder = 'z. B. 24'; }
      if (f.key === 'geburtsort') i.placeholder = 'z. B. Bayern oder Hamburg';
      if (f.key === 'lieblingstier') i.placeholder = 'z. B. Otter';
      i.addEventListener('input', function () {
        if (f.key === 'alter') { i.value = i.value.replace(/\D/g, '').slice(0, 3); if (Number(i.value) > 120) i.value = '120'; }
        b[f.key] = i.value; pruefen(); aendern();
      });
      l.appendChild(i);
      fragen.appendChild(l);
    });
    s.appendChild(fragen);
    s.appendChild(warn);
    pruefen();
  }

  /* ---------- 📱 App: Installieren, offline, Mitteilungen, Erinnerungen ---------- */
  function zeichneApp() {
    var A = window.SynthoraApp;
    if (!A) { abschnitt('📱 App', 'Wird noch geladen – öffne diesen Reiter gleich noch einmal.'); return; }
    // Installieren
    var s1 = abschnitt('📱 Synthora als App', 'Eigenes Symbol, startet ohne Browserleiste und schneller.');
    var stand = el('div', 'app-kasten'); s1.appendChild(stand);
    function installZeigen() {
      stand.innerHTML = '';
      var z = A.installierbar(), t = el('span'); stand.appendChild(t);
      if (z === 'fertig') { t.textContent = '✅ Du benutzt Synthora gerade als App.'; return; }
      if (z === 'ios') { t.textContent = 'iPhone & iPad: In Safari unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“ und „Hinzufügen“.'; return; }
      if (z === 'menue') { t.textContent = 'Im Menü deines Browsers: „App installieren“ (Chrome, Edge) oder „Zum Startbildschirm hinzufügen“. Steht das dort nicht, ist Synthora schon installiert oder dein Browser kann es nicht.'; return; }
      t.textContent = 'Dein Browser kann Synthora jetzt installieren.';
      var b = el('button', 'knopf', '⬇️ Installieren'); b.type = 'button'; b.addEventListener('click', function () { A.installieren().then(installZeigen); }); stand.appendChild(b);
    }
    installZeigen();
    var ab = A.beiAenderung(function () { if (!stand.isConnected) { ab(); return; } installZeigen(); });
    // Offline
    var s2 = abschnitt('📴 Ohne Internet', 'Diese Seiten sind auf diesem Gerät gespeichert. Weitere kommen dazu, sobald du sie einmal öffnest. Kurse, Wetter und Community brauchen immer Internet.');
    var off = el('div', 'app-seiten'); s2.appendChild(off);
    A.offlineSeiten().then(function (l) {
      var N = { 'hauptseite.html': 'Startseite', 'semesterplaner.html': 'Semesterplaner', 'finanzen.html': 'Finanz-Hub', 'wetter.html': 'Wetter', 'wunschliste.html': 'Wunschliste', 'community.html': 'Community', 'snake.html': 'Snake', 'rex.html': 'Rex', 'adventskalender.html': 'Adventskalender' };
      l = l.filter(function (x) { return N[x]; });
      if (!l.length) off.appendChild(el('span', 'settings-text klein', 'Noch nichts gespeichert – lade die Startseite einmal neu.'));
      l.forEach(function (x) { off.appendChild(el('span', 'app-seite', '✓ ' + N[x])); });
    });
    // Mitteilungen
    var s3 = abschnitt(null), h = el('h3', 'mit-schalter', '🔔 Mitteilungen'), platz = el('span'); platz.style.display = 'contents'; h.appendChild(platz); s3.appendChild(h);
    var info = el('p', 'settings-text', 'Für dieses Gerät. Sie kommen auch an, wenn Synthora geschlossen ist.'); s3.appendChild(info);
    var mehr = el('div', 'app-kasten'); mehr.hidden = true; s3.appendChild(mehr);
    var probe = el('button', 'mini-knopf', '🧪 Probe-Mitteilung'); probe.type = 'button';
    probe.addEventListener('click', async function () { probe.disabled = true; try { var r = await A.test(); M.meldung(r.gesendet ? 'Unterwegs – sie sollte gleich da sein.' : 'Kein Gerät erreicht. Schalte die Mitteilungen einmal aus und wieder an.', !r.gesendet); } catch (e) { M.meldung('Hat nicht geklappt. Bist du online?', true); } probe.disabled = false; });
    mehr.appendChild(probe);
    function pushZeigen() {
      A.pushStand().then(function (z) {
        platz.innerHTML = ''; mehr.hidden = z !== 'an';
        if (z === 'ios') { info.textContent = 'Auf iPhone und iPad gehen Mitteilungen nur in der installierten App (ab iOS 16.4). Füg Synthora zuerst zum Home-Bildschirm hinzu.'; return; }
        if (z === 'nein') { info.textContent = 'Dieser Browser kann leider keine Mitteilungen.'; return; }
        if (z === 'gesperrt') { info.textContent = 'Mitteilungen sind im Browser für diese Seite blockiert. Erlaube sie über das Symbol links neben der Adresse und lade neu.'; return; }
        platz.appendChild(schalter(z === 'an', 'Mitteilungen auf diesem Gerät', async function (an) {
          try { if (an) { if (await A.pushAn() === 'an') M.meldung('Mitteilungen sind an ✓'); } else await A.pushAus(); }
          catch (e) { console.warn(e); M.meldung(e.fehlt || /push_anmelden|schema cache/.test(e.message || '') ? 'Dafür fehlt noch die Einrichtung in Supabase (supabase-app.sql und Funktion „erinnern“).' : 'Hat nicht geklappt. Bist du online?', true); }
          pushZeigen();
        }));
      });
    }
    pushZeigen();
    var ul = el('ul', 'anpassen-liste'), li = el('li');
    li.appendChild(schalter(entwurf.app.termine, 'Termine am Vorabend', function (an) { entwurf.app.termine = an; aendern(); }));
    var n = el('span', 'anpassen-name', '📅 Termine am Vorabend'); n.appendChild(el('small', null, 'Gegen 18 Uhr, was morgen im Semesterplan steht. Gilt für alle deine Geräte, danach „Speichern“ drücken.')); li.appendChild(n); ul.appendChild(li); s3.appendChild(ul);
    // Eigene Erinnerungen
    var s4 = abschnitt('⏰ Eigene Erinnerungen', 'Kommen auf allen Geräten an, auf denen Mitteilungen eingeschaltet sind.');
    var form = el('form', 'app-form');
    var text = document.createElement('input'); text.type = 'text'; text.maxLength = 200; text.required = true; text.placeholder = 'Woran soll ich dich erinnern?'; text.setAttribute('aria-label', 'Text der Erinnerung');
    var wann = document.createElement('input'); wann.type = 'datetime-local'; wann.required = true; wann.setAttribute('aria-label', 'Wann');
    var v = new Date(Date.now() + 3600000); v.setMinutes(0, 0, 0); v = new Date(v - v.getTimezoneOffset() * 60000); wann.value = v.toISOString().slice(0, 16);
    var wdh = document.createElement('select'); wdh.setAttribute('aria-label', 'Wiederholung'); [['einmal', 'einmal'], ['taeglich', 'jeden Tag'], ['woechentlich', 'jede Woche']].forEach(function (x) { var o = el('option', null, x[1]); o.value = x[0]; wdh.appendChild(o); });
    var dazu = el('button', 'knopf', '+ Hinzufügen'); dazu.type = 'submit';
    [text, wann, wdh, dazu].forEach(function (x) { form.appendChild(x); }); s4.appendChild(form);
    var liste = el('ul', 'anpassen-liste'); s4.appendChild(liste);
    function listeZeigen() {
      A.erinnerungen.liste().then(function (l) {
        liste.innerHTML = '';
        if (!l.length) liste.appendChild(el('li', 'app-leer', 'Noch keine Erinnerungen.'));
        l.forEach(function (x) {
          var li2 = el('li'), dt = new Date(x.faellig), art = { taeglich: 'jeden Tag, ', woechentlich: 'jede Woche, ' }[x.wiederholung] || '';
          var n2 = el('span', 'anpassen-name', x.text); n2.appendChild(el('small', null, art + (art ? 'nächstes Mal ' : '') + dt.toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' Uhr')); li2.appendChild(n2);
          var w = el('button', 'pfeil', '×'); w.type = 'button'; w.setAttribute('aria-label', '„' + x.text + '“ löschen'); w.addEventListener('click', function () { w.disabled = true; A.erinnerungen.weg(x.id).then(listeZeigen, function () { w.disabled = false; M.meldung('Löschen hat nicht geklappt.', true); }); });
          li2.appendChild(w); liste.appendChild(li2);
        });
      }, function (e) { liste.innerHTML = ''; liste.appendChild(el('li', 'app-leer', !navigator.onLine ? 'Dafür brauchst du kurz Internet.' : 'Erinnerungen sind noch nicht eingerichtet (supabase-app.sql fehlt).')); form.hidden = true; });
    }
    form.addEventListener('submit', async function (e) {
      e.preventDefault(); var t = text.value.trim(), w = new Date(wann.value);
      if (!t || isNaN(w)) return;
      if (w < Date.now()) { M.meldung('Der Zeitpunkt liegt in der Vergangenheit.', true); return; }
      dazu.disabled = true;
      try { await A.erinnerungen.neu(t, w, wdh.value); text.value = ''; listeZeigen(); if (await A.pushStand() !== 'an') M.meldung('Gespeichert. Schalte noch die Mitteilungen ein, damit sie ankommt.'); }
      catch (x) { M.meldung(/50/.test(x.message || '') ? 'Höchstens 50 Erinnerungen.' : 'Speichern hat nicht geklappt.', true); }
      dazu.disabled = false;
    });
    listeZeigen();
  }

  /* ---------- Zurücksetzen / Speichern / Teilen ---------- */
  function zuruecksetzen() {
    if (reiter === 'dashboard') { entwurf.kacheln = kachelnSauber(null); entwurf.anzeige = anzeigeSauber(null); vorschauDashboard(entwurf.kacheln, null, null, null, null, null, null, entwurf.anzeige); }
    else if (reiter === 'tropfen') { entwurf.tropfen = tropfenSauber(null); nachTropfen(); }
    else if (reiter === 'bienen') { entwurf.bienen = bienenSauber(null); nachBienen(); }
    else if (reiter === 'orchideen') { entwurf.orchideen = D.orchideen(null); nachOrchideen(); }
    else if (reiter === 'leiter') { entwurf.leiter = leiterSauber(null); nachLeiter(); }
    else if (reiter === 'groesse') { entwurf.groesse = groesseSauber(null); nachGroesse(); }
    else if (reiter === 'wind') { entwurf.wind = windSauber(null); nachWind(); }
    else if (reiter === 'namensstil') { entwurf.namensstil = D.namensstil(null); }
    zeigeReiter(reiter); aendern();
  }

  async function speichern() {
    var g = geaendert();
    if (!g.length) return true;
    d.speichern.disabled = true;
    d.status.classList.remove('fehler');
    d.status.textContent = 'Speichern …';
    try {
      var einst = {}, spalten = {};
      if (g.indexOf('kacheln') >= 0) einst.kacheln = kopie(entwurf.kacheln);
      ['tropfen', 'bienen', 'wind', 'orchideen', 'leiter', 'groesse', 'anzeige', 'app'].forEach(function (k) { if (g.indexOf(k) >= 0) einst[k] = kopie(entwurf[k]); });
      if (g.indexOf('farben') >= 0) einst.farben = kopie(entwurf.farben);
      if (g.indexOf('namensstil') >= 0) spalten.namensstil = kopie(entwurf.namensstil);
      if (g.indexOf('avatar_url') >= 0) spalten.avatar_url = entwurf.avatar_url;
      if (g.indexOf('avatar_privat') >= 0) spalten.avatar_privat = entwurf.avatar_privat;
      if (g.indexOf('bio') >= 0) {
        var b = bioSauber(entwurf.bio), leer = !b.text.trim() && !b.alter && !b.geburtsort.trim() && !b.lieblingstier.trim();
        spalten.bio = leer ? null : { text: b.text.trim(), alter: b.alter, geburtsort: b.geburtsort.trim(), lieblingstier: b.lieblingstier.trim() };
      }
      var p = sitzung.profil;
      if (Object.keys(spalten).length) {
        var r = await S.client.from('profile').update(spalten).eq('id', ich.id).select('id').single();
        if (r.error) throw r.error;
        Object.keys(spalten).forEach(function (k) { p[k] = spalten[k]; });
      }
      if (Object.keys(einst).length) p.einstellungen = await S.speichern(einst);
      // altes Profilbild und nicht benutzte Uploads aufräumen
      if (g.indexOf('avatar_url') >= 0 && original.avatar_url) bildLoeschen(original.avatar_url);
      hochgeladen.forEach(function (u) { if (u !== entwurf.avatar_url) bildLoeschen(u); });
      hochgeladen = [];
      try { localStorage.setItem('synthora-avatar', p.avatar_url || ''); } catch (e) {}
      original = kopie(entwurf);
      d.status.textContent = 'Gespeichert ✓';
      try { document.dispatchEvent(new CustomEvent('synthora:profil', { detail: p })); } catch (e) {}
      if (reiter === 'profilbild') zeigeReiter('profilbild');
      return true;
    } catch (e) {
      console.warn(e);
      var m = (e && e.message) || '';
      d.status.textContent = /column|namensstil|avatar|bio|schema cache/i.test(m)
        ? 'Speichern fehlgeschlagen – bitte zuerst supabase-profil-clubs.sql in Supabase ausführen.'
        : /profil_avatar_url/.test(m) ? 'Dieses Bild kann nicht verwendet werden.' : 'Speichern fehlgeschlagen. Bitte noch einmal versuchen.';
      d.status.classList.add('fehler');
      return false;
    } finally {
      d.speichern.disabled = !geaendert().length;
    }
  }

  async function teilen() {
    if (geaendert().length) {
      if (!(await M.frage('Geteilt wird dein gespeicherter Stand. Jetzt erst speichern und dann teilen?', 'Speichern & teilen'))) return;
      if (!(await speichern())) return;
    }
    window.SynthoraTeilen.oeffne('dashboard', { quelle: { kacheln: original.kacheln, orchideen: original.orchideen, tropfen: original.tropfen, bienen: original.bienen, wind: original.wind, namensstil: original.namensstil } });
  }

  // von einer Unterseite aus eingeschaltet: hauptseite.html#verschieben
  if (location.hash === '#verschieben' && document.querySelector('main.start')) {
    history.replaceState(null, '', location.pathname + location.search);
    if (window.innerWidth > 860) S.bereit.then(function (s) { if (s) oeffne('groesse').then(freiStart); });
  }

  return { oeffne: oeffne, KACHELN: KACHELN };
})();
