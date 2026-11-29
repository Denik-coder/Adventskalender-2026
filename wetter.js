/* =====================================================================
   Synthora – Wetter: eigene Orte mit aktuellem Wetter + 5-Tage-Vorschau
   Gespeichert im Konto unter einstellungen.wetter.orte
   Datenquelle: Open-Meteo (Vorhersage + Ortssuche), kein Schlüssel nötig
   ===================================================================== */
(function () {
  'use strict';
  var D = window.SynthoraDaten, M = window.SynthoraModul, S = window.SynthoraSitzung;
  var $ = function (id) { return document.getElementById(id); };

  var STANDARD = { orte: [{ n: 'Friedrichshafen', region: 'Baden-Württemberg', land: 'Deutschland', lat: 47.65, lon: 9.48 }] };
  var MAX = 12;

  var WMO = {
    0: ['☀️', 'Klar'], 1: ['🌤️', 'Überwiegend klar'], 2: ['⛅', 'Teils bewölkt'], 3: ['☁️', 'Bedeckt'],
    45: ['🌫️', 'Nebel'], 48: ['🌫️', 'Reifnebel'],
    51: ['🌦️', 'Leichter Niesel'], 53: ['🌦️', 'Niesel'], 55: ['🌦️', 'Starker Niesel'],
    56: ['🌧️', 'Gefrierender Niesel'], 57: ['🌧️', 'Gefrierender Niesel'],
    61: ['🌧️', 'Leichter Regen'], 63: ['🌧️', 'Regen'], 65: ['🌧️', 'Starker Regen'],
    66: ['🌧️', 'Gefrierender Regen'], 67: ['🌧️', 'Gefrierender Regen'],
    71: ['🌨️', 'Leichter Schneefall'], 73: ['🌨️', 'Schneefall'], 75: ['❄️', 'Starker Schneefall'], 77: ['🌨️', 'Schneegriesel'],
    80: ['🌦️', 'Regenschauer'], 81: ['🌦️', 'Regenschauer'], 82: ['⛈️', 'Starke Schauer'],
    85: ['🌨️', 'Schneeschauer'], 86: ['❄️', 'Starke Schneeschauer'],
    95: ['⛈️', 'Gewitter'], 96: ['⛈️', 'Gewitter mit Hagel'], 99: ['⛈️', 'Gewitter mit Hagel']
  };
  function wmo(c, nacht) {
    var w = WMO[c] || ['🌡️', '—'];
    if (nacht && (c === 0 || c === 1)) return ['🌙', c === 0 ? 'Klar' : 'Überwiegend klar'];
    return w;
  }

  var auswahl = kopie(STANDARD);
  var daten = {};          // schluessel(ort) -> Wetter | { fehler: true }

  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  function schluessel(o) { return o.lat.toFixed(2) + ',' + o.lon.toFixed(2); }
  function sauber(w) {
    var orte = w && Array.isArray(w.orte) ? w.orte : STANDARD.orte;
    var ok = function (o) { return o && isFinite(o.lat) && isFinite(o.lon) && o.n; };
    return {
      orte: orte.filter(ok),
      // aus der Community übernommene Orte – eigener Bereich mit Herkunft
      uebernommen: (w && Array.isArray(w.uebernommen) ? w.uebernommen : []).filter(function (b) { return b && b.id && b.inhalt; }).map(function (b) {
        return { id: b.id, von_id: b.von_id || null, von_name: b.von_name || '', titel: b.titel || '', zeit: b.zeit || null, inhalt: { orte: (b.inhalt.orte || []).filter(ok) } };
      })
    };
  }
  function alleOrte() {
    var r = auswahl.orte.slice();
    (auswahl.uebernommen || []).forEach(function (b) { b.inhalt.orte.forEach(function (o) { if (!r.some(function (x) { return schluessel(x) === schluessel(o); })) r.push(o); }); });
    return r;
  }

  /* =================== Laden =================== */
  async function laden(neu) {
    var orte = alleOrte();
    if (!orte.length) { malen(); $('stand').textContent = ''; return; }
    var KEY = 'syn-wetter-' + orte.map(schluessel).join(';');
    var c = !neu && D.cache.lies(KEY, 1800e3);
    var j = c ? c.d : null;
    if (!j) {
      $('stand').textContent = 'wird geladen …';
      j = await D.direktJson('https://api.open-meteo.com/v1/forecast' +
        '?latitude=' + orte.map(function (o) { return o.lat.toFixed(4); }).join(',') +
        '&longitude=' + orte.map(function (o) { return o.lon.toFixed(4); }).join(',') +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&timezone=auto&forecast_days=5', 10000);
      if (j) D.cache.schreib(KEY, j);
    }
    if (!j) {
      orte.forEach(function (o) { daten[schluessel(o)] = { fehler: true }; });
      $('stand').textContent = 'gerade nicht erreichbar';
      malen(); return;
    }
    var arr = Array.isArray(j) ? j : [j];
    orte.forEach(function (o, i) { daten[schluessel(o)] = arr[i] && arr[i].current ? arr[i] : { fehler: true }; });
    $('stand').textContent = 'Stand ' + D.uhrzeit(c ? c.t : Date.now()) + ' Uhr';
    malen();
  }

  /* =================== Anzeige =================== */
  function karte(o, i, ue) {
    var d = daten[schluessel(o)];
    var k = document.createElement('article');
    k.className = 'wetter-karte';

    var kopf = document.createElement('header');
    var t = document.createElement('div');
    var h = document.createElement('h2'); h.textContent = o.n;
    var sub = document.createElement('small'); sub.textContent = [o.region, o.land].filter(Boolean).join(' · ');
    t.appendChild(h); t.appendChild(sub);
    kopf.appendChild(t);
    if (seite.bearbeiten) kopf.appendChild(ue ? ueWerkzeuge(ue.bi, i, o) : M.zeilenWerkzeuge(i, auswahl.orte.length, aktion));
    k.appendChild(kopf);

    if (!d) { var l = document.createElement('p'); l.className = 'modul-leer'; l.innerHTML = '<i class="lade"></i>'; k.appendChild(l); return k; }
    if (d.fehler) { var f = document.createElement('p'); f.className = 'modul-leer'; f.textContent = 'Wetter gerade nicht abrufbar.'; k.appendChild(f); return k; }

    var cur = d.current, w = wmo(cur.weather_code, cur.is_day === 0);
    var jetzt = document.createElement('div');
    jetzt.className = 'wetter-jetzt';
    jetzt.innerHTML = '<span class="ico"></span><div><b class="tmp"></b><span class="txt"></span></div>';
    jetzt.querySelector('.ico').textContent = w[0];
    jetzt.querySelector('.tmp').textContent = Math.round(cur.temperature_2m) + '°';
    jetzt.querySelector('.txt').textContent = w[1];
    k.appendChild(jetzt);

    var info = document.createElement('div');
    info.className = 'wetter-info';
    [['Gefühlt', Math.round(cur.apparent_temperature) + '°'],
     ['Wind', Math.round(cur.wind_speed_10m) + ' km/h'],
     ['Feuchte', Math.round(cur.relative_humidity_2m) + ' %']].forEach(function (x) {
      var s = document.createElement('span');
      s.innerHTML = '<small></small><b></b>';
      s.querySelector('small').textContent = x[0]; s.querySelector('b').textContent = x[1];
      info.appendChild(s);
    });
    k.appendChild(info);

    if (d.daily && d.daily.time) {
      var tage = document.createElement('div');
      tage.className = 'wetter-tage';
      d.daily.time.forEach(function (tag, n) {
        var el = document.createElement('div');
        var name = n === 0 ? 'Heute' : new Date(tag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short' });
        el.innerHTML = '<small></small><span class="ico"></span><b></b><em></em>';
        el.querySelector('small').textContent = name;
        el.querySelector('.ico').textContent = wmo(d.daily.weather_code[n])[0];
        el.querySelector('.ico').title = wmo(d.daily.weather_code[n])[1];
        el.querySelector('b').textContent = Math.round(d.daily.temperature_2m_max[n]) + '° / ' + Math.round(d.daily.temperature_2m_min[n]) + '°';
        var p = d.daily.precipitation_probability_max && d.daily.precipitation_probability_max[n];
        el.querySelector('em').textContent = isFinite(p) && p > 0 ? '💧 ' + p + ' %' : '';
        tage.appendChild(el);
      });
      k.appendChild(tage);
    }
    return k;
  }

  function malen() {
    var g = $('wetterKarten'); g.innerHTML = '';
    auswahl.orte.forEach(function (o, i) { g.appendChild(karte(o, i)); });
    if (!auswahl.orte.length) {
      var p = document.createElement('p'); p.className = 'modul-leer';
      p.textContent = 'Noch keine Orte. Füge oben einen Ort hinzu.';
      g.appendChild(p);
    }
    $('neuOrt').classList.toggle('voll', auswahl.orte.length >= MAX);

    // übernommene Orte: eigener Bereich je Herkunft
    (auswahl.uebernommen || []).forEach(function (b, bi) {
      var titel = document.createElement('h2'); titel.className = 'wetter-bereich-titel';
      titel.appendChild(document.createTextNode('📥 ' + (b.titel || 'Übernommen') + ' · von '));
      var info = herkunftStil[b.von_id] || {}, name = info.name || b.von_name || 'Unbekannt';
      titel.appendChild(D.namensschild(name, info.stil, 'community.html?profil=' + encodeURIComponent(name)));
      if (seite.bearbeiten) {
        var weg = document.createElement('button'); weg.type = 'button'; weg.className = 'mini-knopf gefahr'; weg.textContent = '🗑 Bereich entfernen';
        weg.addEventListener('click', function () { auswahl.uebernommen.splice(bi, 1); seite.aendern(); malen(); });
        titel.appendChild(weg);
      }
      g.appendChild(titel);
      b.inhalt.orte.forEach(function (o, i) { var k = karte(o, i, { bi: bi }); k.classList.add('ist-uebernommen'); g.appendChild(k); });
    });
  }

  var herkunftStil = {};
  async function herkunftLaden() {
    var ids = (auswahl.uebernommen || []).map(function (b) { return b.von_id; }).filter(function (x) { return x && !herkunftStil[x]; });
    if (!ids.length || !S.client) return;
    try { var r = await S.client.rpc('profilnamen', { ids: ids }); (r.data || []).forEach(function (p) { herkunftStil[p.id] = { name: p.name, stil: p.namensstil }; }); } catch (e) {}
  }
  function ueWerkzeuge(bi, i, o) {
    var w = document.createElement('span'); w.className = 'zeile-werkzeuge';
    var rein = document.createElement('button'); rein.type = 'button'; rein.className = 'rein'; rein.textContent = '➕ Meine';
    rein.title = 'Zu meinen Orten verschieben'; rein.setAttribute('aria-label', rein.title);
    rein.addEventListener('click', function () {
      if (auswahl.orte.length < MAX && !auswahl.orte.some(function (x) { return schluessel(x) === schluessel(o); })) auswahl.orte.push(o);
      entfernen(bi, i);
    });
    var weg = document.createElement('button'); weg.type = 'button'; weg.className = 'weg'; weg.textContent = '×';
    weg.title = 'Entfernen'; weg.setAttribute('aria-label', 'Entfernen');
    weg.addEventListener('click', function () { entfernen(bi, i); });
    w.appendChild(rein); w.appendChild(weg);
    return w;
  }
  function entfernen(bi, i) {
    auswahl.uebernommen[bi].inhalt.orte.splice(i, 1);
    if (!auswahl.uebernommen[bi].inhalt.orte.length) auswahl.uebernommen.splice(bi, 1);
    seite.aendern(); malen();
  }

  /* =================== Bearbeiten =================== */
  var vorher = null;     // Stand beim Start des Bearbeitens (für "Abbrechen")

  function aktion(was, i) { auswahl.orte = M.verschiebe(auswahl.orte, was, i); seite.aendern(); malen(); laden(false); }

  function hinzufuegen(o) {
    if (auswahl.orte.length >= MAX) { seite.status('Maximal ' + MAX + ' Orte.', true); return; }
    if (auswahl.orte.some(function (x) { return schluessel(x) === schluessel(o); })) { seite.status('Dieser Ort ist schon in deiner Liste.', true); return; }
    auswahl.orte.push(o);
    seite.aendern(); malen(); laden(false);
  }

  $('neuOrt').prepend(M.suchfeld({
    platzhalter: '+ Ort hinzufügen, z. B. Ravensburg',
    suche: async function (q) {
      var j = await D.direktJson('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=8&language=de&format=json');
      if (!j) return null;
      return (j.results || []).map(function (r) {
        return { titel: r.name, sub: [r.admin1, r.country].filter(Boolean).join(' · '), rechts: r.country_code || '',
                 wert: { n: r.name, region: r.admin1 || '', land: r.country || '', lat: Math.round(r.latitude * 1e4) / 1e4, lon: Math.round(r.longitude * 1e4) / 1e4 } };
      });
    },
    waehle: hinzufuegen
  }));

  $('standortKnopf').addEventListener('click', function () {
    if (!navigator.geolocation) { seite.status('Dein Browser kann den Standort nicht bestimmen.', true); return; }
    seite.status('Standort wird ermittelt …');
    navigator.geolocation.getCurrentPosition(function (p) {
      hinzufuegen({ n: 'Mein Standort', region: '', land: '', lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100 });
    }, function () { seite.status('Standort nicht freigegeben.', true); }, { timeout: 10000, maximumAge: 600000 });
  });

  /* =================== Start =================== */
  var seite = M.seite({
    onStart: function () { vorher = kopie(auswahl); },
    onFertig: function () { return S.speichern({ wetter: kopie(auswahl) }); },
    onAbbrechen: function () { if (vorher) { auswahl = vorher; laden(false); } vorher = null; },
    onModus: function () { malen(); },
    teilen: function () {
      var q = kopie(auswahl); delete q.uebernommen;          // Übernommenes gehört anderen – wird nicht weitergeteilt
      window.SynthoraTeilen.oeffne('wetter', { quelle: q });
    }
  });
  $('aktualisieren').addEventListener('click', function () { daten = {}; malen(); laden(true); });
  S.kontoChip($('kontoChip'));

  try {
    var cache = JSON.parse(localStorage.getItem('synthora-einstellungen') || 'null');
    if (cache && cache.wetter && localStorage.getItem('synthora-name')) auswahl = sauber(cache.wetter);
  } catch (e) {}
  malen();

  S.bereit.then(function (s) {
    seite.setzeAngemeldet(!!s);
    auswahl = s ? sauber(s.profil.einstellungen.wetter) : sauber(kopie(STANDARD));
    herkunftLaden().then(malen);
    malen();
    laden(false);
  });
  setInterval(function () { if (!document.hidden) laden(true); }, 1800e3);
})();
