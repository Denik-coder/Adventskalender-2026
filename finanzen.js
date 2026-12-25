/* =====================================================================
   Synthora – Finanz-Hub: eigene Währungen, Aktien und Kryptos
   Gespeichert im Konto unter einstellungen.finanzen
   Datenquellen: Frankfurter (EZB-Kurse), Yahoo Finance (Aktien),
                 CoinGecko (Krypto), aktien.json (GitHub Action) als Reserve
   ===================================================================== */
(function () {
  'use strict';
  var D = window.SynthoraDaten, M = window.SynthoraModul, S = window.SynthoraSitzung, K = window.SynthoraKurse;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Standard-Auswahl (Gäste & neue Konten) ---------- */
  var STANDARD = {
    basis: 'EUR',
    haupt: 'EUR',             // Hauptwährung für Aktien & Krypto (groß); die andere (€/$) steht in Klammern dahinter
    waehrungen: ['USD', 'CHF', 'GBP', 'JPY'],
    aktien: [
      { s: 'UNH', n: 'UnitedHealth' }, { s: 'CVS', n: 'CVS Health' }, { s: 'BDX', n: 'Becton Dickinson' },
      { s: 'PFE', n: 'Pfizer' }, { s: 'SAN.PA', n: 'Sanofi' }, { s: 'BEI.DE', n: 'Beiersdorf' }
    ],
    krypto: [{ id: 'bitcoin', n: 'Bitcoin', sym: 'BTC' }, { id: 'ethereum', n: 'Ethereum', sym: 'ETH' }]
  };
  var MAX = { waehrungen: 15, aktien: 20, krypto: 15 };
  var ZEICHEN = { EUR: '€', USD: '$', GBP: '£', JPY: '¥' };

  /* ===================== AKTUALISIERUNG ===================== */
  var TAKT = {
    aktienMs: 60e3,      // Aktien jede Minute (Finnhub/Yahoo kostenlos: mehr geht nicht)
    kryptoMs: 60e3,      // Krypto ohne Livestream jede Minute (CoinGecko)
    waehrungMs: 3600e3   // EZB-Kurse erscheinen nur einmal am Tag
  };

  /* Währungen der Europäischen Zentralbank */
  var WAEHRUNGEN = {
    EUR: 'Euro', USD: 'US-Dollar', CHF: 'Schweizer Franken', GBP: 'Britisches Pfund', JPY: 'Japanischer Yen',
    CNY: 'Chinesischer Yuan', AUD: 'Australischer Dollar', CAD: 'Kanadischer Dollar', NZD: 'Neuseeland-Dollar',
    SEK: 'Schwedische Krone', NOK: 'Norwegische Krone', DKK: 'Dänische Krone', ISK: 'Isländische Krone',
    PLN: 'Polnischer Złoty', CZK: 'Tschechische Krone', HUF: 'Ungarischer Forint', RON: 'Rumänischer Leu',
    BGN: 'Bulgarischer Lew', TRY: 'Türkische Lira', ILS: 'Israelischer Schekel', INR: 'Indische Rupie',
    KRW: 'Südkoreanischer Won', SGD: 'Singapur-Dollar', HKD: 'Hongkong-Dollar', THB: 'Thailändischer Baht',
    MYR: 'Malaysischer Ringgit', IDR: 'Indonesische Rupiah', PHP: 'Philippinischer Peso', BRL: 'Brasilianischer Real',
    MXN: 'Mexikanischer Peso', ZAR: 'Südafrikanischer Rand'
  };

  var auswahl = kopie(STANDARD);
  var kurse = null;           // { rates: {USD: 1.08, …}, vorher: {…}, datum }
  var aktienDaten = {};       // Symbol -> { eur, ch, original, waehrung, name } | { fehler: true }
  var kryptoDaten = {};       // id -> { eur, ch }
  var eigeneAktien = null;    // aktien.json der GitHub Action
  var standLetzt = null;

  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  /* Aktie mit Einstand: ek = Kurs beim Hinzufügen (in ekW), seit = Datum;
     von… = Einstand der Person, von der die Aktie aus der Community übernommen wurde */
  var DATUM = /^\d{4}-\d{2}-\d{2}$/;
  function aktieSauber(a) {
    var o = { s: String(a.s), n: String(a.n || a.s) };
    if (isFinite(a.ek) && a.ek > 0) { o.ek = Number(a.ek); o.ekW = String(a.ekW || '').slice(0, 5); o.seit = DATUM.test(a.seit) ? a.seit : K.heute(); }
    if (isFinite(a.vonEk) && a.vonEk > 0) { o.vonEk = Number(a.vonEk); o.vonEkW = String(a.vonEkW || '').slice(0, 5); if (DATUM.test(a.vonSeit)) o.vonSeit = a.vonSeit; o.vonName = String(a.vonName || '').slice(0, 20); }
    return o;
  }
  function kryptoSauber(k) {
    var o = { id: String(k.id), n: String(k.n || k.id), sym: String(k.sym || '').toUpperCase().slice(0, 10) };
    if (isFinite(k.ek) && k.ek > 0) { o.ek = Number(k.ek); o.ekW = 'EUR'; o.seit = DATUM.test(k.seit) ? k.seit : K.heute(); }
    if (isFinite(k.vonEk) && k.vonEk > 0) { o.vonEk = Number(k.vonEk); o.vonEkW = 'EUR'; if (DATUM.test(k.vonSeit)) o.vonSeit = k.vonSeit; o.vonName = String(k.vonName || '').slice(0, 20); }
    return o;
  }
  function sauber(f) {
    f = f || {};
    var r = {
      basis: WAEHRUNGEN[f.basis] ? f.basis : 'EUR',
      haupt: f.haupt === 'USD' ? 'USD' : 'EUR',
      waehrungen: (Array.isArray(f.waehrungen) ? f.waehrungen : STANDARD.waehrungen).filter(function (w) { return WAEHRUNGEN[w] && w !== (WAEHRUNGEN[f.basis] ? f.basis : 'EUR'); }),
      aktien: (Array.isArray(f.aktien) ? f.aktien : STANDARD.aktien).filter(function (a) { return a && a.s; }).map(aktieSauber),
      krypto: (Array.isArray(f.krypto) ? f.krypto : STANDARD.krypto).filter(function (k) { return k && k.id; }).map(kryptoSauber),
      // aus der Community übernommene Watchlists – eigene Karten mit Herkunft
      uebernommen: (Array.isArray(f.uebernommen) ? f.uebernommen : []).filter(function (b) { return b && b.id && b.inhalt; }).map(function (b) {
        var i = b.inhalt || {};
        return { id: b.id, von_id: b.von_id || null, von_name: b.von_name || '', titel: b.titel || '', zeit: b.zeit || null,
                 inhalt: { waehrungen: (i.waehrungen || []).filter(function (w) { return WAEHRUNGEN[w]; }), aktien: (i.aktien || []).filter(function (a) { return a && a.s; }).map(aktieSauber), krypto: (i.krypto || []).filter(function (k) { return k && k.id; }).map(kryptoSauber) } };
      })
    };
    return r;
  }
  /* alles, was angezeigt wird (eigene + übernommene), ohne Doppelte */
  function alleAktien() {
    var r = auswahl.aktien.slice();
    (auswahl.uebernommen || []).forEach(function (b) { b.inhalt.aktien.forEach(function (a) { if (!r.some(function (x) { return x.s === a.s; })) r.push(a); }); });
    return r;
  }
  function alleKrypto() {
    var r = auswahl.krypto.slice();
    (auswahl.uebernommen || []).forEach(function (b) { b.inhalt.krypto.forEach(function (k) { if (!r.some(function (x) { return x.id === k.id; })) r.push(k); }); });
    return r;
  }

  /* =================== Daten laden =================== */
  function datumMinus(tage) {
    var d = new Date(Date.now() - tage * 864e5);
    return d.toISOString().slice(0, 10);
  }

  async function ladeKurse(neu) {
    var KEY = 'syn-fx-v1';
    var c = !neu && D.cache.lies(KEY, 3600e3);
    if (c) return c.d;
    var von = datumMinus(8);
    var quellen = [
      'https://api.frankfurter.dev/v1/' + von + '..?base=EUR',
      'https://api.frankfurter.app/' + von + '..?from=EUR'
    ];
    for (var i = 0; i < quellen.length; i++) {
      var j = await D.direktJson(quellen[i]);
      if (j && j.rates) {
        var tage = Object.keys(j.rates).sort();
        if (!tage.length) continue;
        var e = { rates: j.rates[tage[tage.length - 1]], vorher: tage.length > 1 ? j.rates[tage[tage.length - 2]] : null, datum: tage[tage.length - 1] };
        D.cache.schreib(KEY, e);
        return e;
      }
    }
    var x = await D.direktJson('https://open.er-api.com/v6/latest/EUR');
    if (x && x.rates) { var e2 = { rates: x.rates, vorher: null, datum: null }; D.cache.schreib(KEY, e2); return e2; }
    return null;
  }

  /* Supabase Edge Function "kurse" (schnell, serverseitig). null = nicht erreichbar */
  var funktionDa = true;
  async function kurseFunktion(body) {
    if (!funktionDa) return null;
    var cfg = S.config;
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, 12000);
    try {
      var r = await fetch(cfg.url + '/functions/v1/kurse', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', apikey: cfg.key },
        body: JSON.stringify(body)
      });
      if (r.status === 404) { funktionDa = false; console.warn('Edge Function "kurse" ist noch nicht eingerichtet.'); return null; }
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
    finally { clearTimeout(t); }
  }

  function inEuro(preis, waehrung) {
    if (!isFinite(preis)) return null;
    var w = String(waehrung || '').trim();
    if (w === 'GBp' || w === 'GBX') { preis /= 100; w = 'GBP'; }
    else if (w === 'ILA') { preis /= 100; w = 'ILS'; }
    else if (w === 'ZAc') { preis /= 100; w = 'ZAR'; }
    w = w.toUpperCase();
    if (w === 'EUR') return preis;
    if (kurse && kurse.rates && kurse.rates[w]) return preis / kurse.rates[w];
    return null;
  }

  async function ladeAktie(a, neu) {
    var KEY = 'syn-aktie-' + a.s;
    var c = !neu && D.cache.lies(KEY, 1800e3);
    if (c) return c.d;
    var j = await D.holJson('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(a.s) + '?interval=1d&range=1d');
    var m = j && j.chart && j.chart.result && j.chart.result[0] && j.chart.result[0].meta;
    if (m && isFinite(m.regularMarketPrice) && m.regularMarketPrice > 0) {
      var vorher = m.chartPreviousClose || m.previousClose;
      var d = {
        original: m.regularMarketPrice, waehrung: m.currency || '',
        ch: isFinite(vorher) && vorher > 0 ? (m.regularMarketPrice - vorher) / vorher * 100 : null,
        name: m.longName || m.shortName || null
      };
      D.cache.schreib(KEY, d);
      return d;
    }
    // Reserve: aktien.json der GitHub Action (nur für die dort gepflegten Werte)
    if (eigeneAktien === null) {
      var e = await D.direktJson('aktien.json?t=' + Date.now(), 5000);
      eigeneAktien = (e && e.aktien) || [];
    }
    var treffer = eigeneAktien.filter(function (x) { return x.name === a.n; })[0];
    if (treffer) return { eurDirekt: treffer.eur, ch: treffer.ch, waehrung: 'EUR', original: treffer.eur };
    return { fehler: true };
  }

  async function ladeKrypto(neu) {
    var ids = alleKrypto().map(function (k) { return k.id; });
    if (!ids.length) return;
    var KEY = 'syn-krypto-' + ids.slice().sort().join(',');
    var c = !neu && D.cache.lies(KEY, 900e3);
    var j = c ? c.d : await D.direktJson('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids.join(',')) +
                                          '&vs_currencies=eur&include_24hr_change=true');
    if (!j) { ids.forEach(function (id) { if (!kryptoDaten[id]) kryptoDaten[id] = { fehler: true }; }); return; }
    if (!c) D.cache.schreib(KEY, j);
    ids.forEach(function (id) {
      var alt = kryptoDaten[id];
      if (alt && alt.live && Date.now() - alt.t < 20000) return;     // Livestream ist aktueller
      kryptoDaten[id] = j[id] ? { eur: j[id].eur, ch: j[id].eur_24h_change, t: Date.now() } : { fehler: true };
    });
    einstandErfassen();
  }

  /* ---------- Krypto live: Binance-Livestream (kostenlos, ohne Schlüssel) ----------
     Für jede Kryptowährung mit Euro-Handelspaar (z. B. BTCEUR) kommt etwa jede Sekunde
     ein neuer Kurs. Ohne Euro-Paar bleibt es bei der minütlichen CoinGecko-Abfrage. */
  var live = { ws: null, schluessel: '', verbunden: false, wartet: null };
  function liveStarten() {
    var paare = {};
    alleKrypto().forEach(function (k) {
      if (k.sym && /^[A-Z0-9]{2,10}$/.test(k.sym)) paare[(k.sym + 'EUR').toLowerCase()] = k.id;
    });
    var schluessel = Object.keys(paare).sort().join('/');
    if (document.hidden || !schluessel) { liveStoppen(); return; }
    if (live.ws && live.schluessel === schluessel) return;
    liveStoppen();
    live.schluessel = schluessel;
    var url = 'wss://stream.binance.com:9443/stream?streams=' + Object.keys(paare).map(function (p) { return p + '@miniTicker'; }).join('/');
    var ws;
    try { ws = new WebSocket(url); } catch (e) { return; }
    live.ws = ws;
    var letzteAnzeige = {};
    ws.onopen = function () { live.verbunden = true; kopfzeilen(); };
    ws.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      var d = m && m.data;
      if (!d || !d.s) return;
      var id = paare[d.s.toLowerCase()];
      var c = parseFloat(d.c), o = parseFloat(d.o);
      if (!id || !(c > 0)) return;
      var alt = kryptoDaten[id];
      kryptoDaten[id] = { eur: c, ch: o > 0 ? (c - o) / o * 100 : null, live: true, t: Date.now() };
      var jetzt = Date.now();
      if (jetzt - (letzteAnzeige[id] || 0) >= 900) {          // höchstens ~1x pro Sekunde zeichnen
        letzteAnzeige[id] = jetzt;
        auffrischen('k:' + id, alt && !alt.fehler ? alt.eur : null);
        standZeigen();
      }
    };
    ws.onclose = function () {
      live.verbunden = false; kopfzeilen();
      if (live.ws === ws) {                                    // unerwartet getrennt -> später neu verbinden
        live.ws = null; live.schluessel = '';
        clearTimeout(live.wartet);
        live.wartet = setTimeout(liveStarten, 15000);
      }
    };
    ws.onerror = function () { try { ws.close(); } catch (x) {} };
  }
  function liveStoppen() {
    clearTimeout(live.wartet);
    if (live.ws) { var w = live.ws; live.ws = null; live.schluessel = ''; try { w.close(); } catch (e) {} }
    live.verbunden = false;
  }

  /* Alle Aktien auf einmal über die Edge Function; nur wenn die nicht erreichbar ist,
     einzeln über den langsamen Browser-Weg */
  async function ladeAktien(liste, neu) {
    var offen = liste.filter(function (a) {
      if (neu) return true;
      var c = D.cache.lies('syn-aktie-' + a.s, TAKT.aktienMs);
      if (c) { aktienDaten[a.s] = c.d; return false; }
      return true;
    });
    if (!offen.length) { malen(); return; }
    var j = await kurseFunktion({ symbole: offen.map(function (a) { return a.s; }) });
    if (j && j.kurse) {
      offen.forEach(function (a) {
        var k = j.kurse[a.s.toUpperCase()];
        var d = k ? { original: k.preis, waehrung: k.waehrung, ch: k.ch, name: k.name } : { fehler: true };
        var alt = aktienDaten[a.s];
        if (d.fehler && alt && !alt.fehler) return;            // kurzer Aussetzer: alten Kurs behalten
        aktienDaten[a.s] = d;
        if (!d.fehler) D.cache.schreib('syn-aktie-' + a.s, d);
        auffrischen('a:' + a.s, alt && !alt.fehler ? alt.original : null);
      });
      einstandErfassen();
      return;
    }
    await Promise.all(offen.map(function (a) {
      return ladeAktie(a, true).then(function (d) { aktienDaten[a.s] = d; malen(); });
    }));
    einstandErfassen();
  }

  /* Einstandskurs merken: Aktien und Kryptos ohne Einstand bekommen den aktuellen Kurs + heutiges Datum.
     Neu hinzugefügte landen so im Entwurf (gespeichert mit „Fertig“); ältere Einträge
     werden einmalig still nachgetragen. Nur für Angemeldete. */
  var stillSpeichern = D.entprellen(function () {
    if (!seite.angemeldet || seite.bearbeiten) return;
    S.speichern({ finanzen: kopie(auswahl) }).catch(function (e) { console.warn('Einstand nicht gespeichert', e); });
  }, 1500);
  function einstandErfassen() {
    if (!seite.angemeldet) return;
    var neu = 0;
    function aktie(a) {
      if (a.ek) return;
      var d = aktienDaten[a.s];
      if (!d || d.fehler || !isFinite(d.original) || d.original <= 0) return;
      a.ek = d.original; a.ekW = d.waehrung || ''; a.seit = K.heute(); neu++;
    }
    function krypto(k) {
      if (k.ek) return;
      var d = kryptoDaten[k.id];
      if (!d || d.fehler || !isFinite(d.eur) || d.eur <= 0) return;
      k.ek = d.eur; k.ekW = 'EUR'; k.seit = K.heute(); neu++;
    }
    auswahl.aktien.forEach(aktie); auswahl.krypto.forEach(krypto);
    (auswahl.uebernommen || []).forEach(function (b) { b.inhalt.aktien.forEach(aktie); b.inhalt.krypto.forEach(krypto); });
    if (!neu) return;
    alleAuffrischen('a:'); alleAuffrischen('k:');
    if (!seite.bearbeiten) stillSpeichern();
  }

  /* Kaufkurse nachtragen (z. B. Watchlists, die vor 0.9.0 geteilt wurden):
     1) übernommene Karten holen fehlende Kaufkurse der teilenden Person aus deren Beitrag
     2) eigene geteilte Watchlists bekommen fehlende Kaufkurse aus der eigenen Auswahl */
  var nachgetragen = false;
  async function kaufkurseNachtragen() {
    if (nachgetragen || !seite.angemeldet || !S.client) return;
    var s0 = await S.bereit; if (!s0) return;
    nachgetragen = true;
    var schluessel = function (typ, x) { return typ === 'aktien' ? x.s : x.id; };
    try {
      // 1) übernommene Karten
      var bl = (auswahl.uebernommen || []).filter(function (b) {
        return ['aktien', 'krypto'].some(function (t) { return b.inhalt[t].some(function (x) { return !x.vonEk; }); });
      });
      if (bl.length) {
        var r = await S.client.from('beitraege').select('id, inhalt').in('id', bl.map(function (b) { return b.id; }));
        var neu = 0;
        (r.data || []).forEach(function (post) {
          var b = bl.filter(function (x) { return x.id === post.id; })[0], i = post.inhalt || {};
          ['aktien', 'krypto'].forEach(function (t) {
            (i[t] || []).forEach(function (q) {
              if (!q.ek) return;
              b.inhalt[t].forEach(function (x) {
                if (x.vonEk || schluessel(t, x) !== schluessel(t, q)) return;
                x.vonEk = q.ek; x.vonEkW = t === 'krypto' ? 'EUR' : q.ekW || ''; x.vonSeit = q.seit || null; x.vonName = b.von_name || ''; neu++;
              });
            });
          });
        });
        if (neu && !seite.bearbeiten) { malen(); stillSpeichern(); }
      }
      // 2) eigene geteilte Watchlists
      var eig = await S.client.from('beitraege').select('id, inhalt').eq('besitzer', s0.nutzer.id).eq('art', 'finanzen');
      for (var k = 0; k < (eig.data || []).length; k++) {
        var post = eig.data[k], inh = JSON.parse(JSON.stringify(post.inhalt || {})), geaendert = false;
        ['aktien', 'krypto'].forEach(function (t) {
          (inh[t] || []).forEach(function (q) {
            if (q.ek) return;
            var mein = auswahl[t].filter(function (x) { return x.ek && schluessel(t, x) === schluessel(t, q); })[0];
            if (mein) { q.ek = mein.ek; q.ekW = t === 'krypto' ? 'EUR' : mein.ekW || ''; q.seit = mein.seit; geaendert = true; }
          });
        });
        if (geaendert) await S.client.from('beitraege').update({ inhalt: inh }).eq('id', post.id);
      }
    } catch (e) { console.warn('Kaufkurse nachtragen', e); }
  }

  function standZeigen() {
    standLetzt = Date.now();
    $('stand').textContent = 'Stand ' + new Date(standLetzt).toLocaleTimeString('de-DE') + ' Uhr' + (live.verbunden ? ' · Krypto live' : '');
  }

  async function allesLaden(neu) {
    $('stand').textContent = 'wird geladen …';
    kurse = await ladeKurse(neu);
    malen();
    await Promise.all([ladeKrypto(neu).then(malen), ladeAktien(alleAktien(), neu).then(malen)]);
    standZeigen();
    liveStarten();
  }

  /* regelmäßig nachladen – nur solange die Seite sichtbar ist */
  var takte = [];
  function takteStarten() {
    takte.forEach(clearInterval);
    takte = [
      setInterval(function () { ladeAktien(alleAktien(), true).then(standZeigen); }, TAKT.aktienMs),
      setInterval(function () { ladeKrypto(true).then(function () { alleAuffrischen('k:'); standZeigen(); }); }, TAKT.kryptoMs),
      setInterval(async function () { kurse = await ladeKurse(true) || kurse; alleAuffrischen('w:'); }, TAKT.waehrungMs)
    ];
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { takte.forEach(clearInterval); takte = []; liveStoppen(); }
    else { takteStarten(); ladeAktien(alleAktien(), true); ladeKrypto(true).then(function () { alleAuffrischen('k:'); }); liveStarten(); }
  });

  /* =================== Anzeige =================== */
  function basis() { return auswahl.basis || 'EUR'; }
  function zeichen(c) { return ZEICHEN[c] || c; }
  function kurs(code) {                     // wie viel von "code" 1 € wert ist
    if (code === 'EUR') return 1;
    return kurse && kurse.rates ? kurse.rates[code] : null;
  }
  function kursVorher(code) {
    if (code === 'EUR') return 1;
    return kurse && kurse.vorher ? kurse.vorher[code] : null;
  }

  /* Aktien & Krypto: immer Euro UND Dollar – die Hauptwährung groß, die andere in Klammern dahinter */
  function hauptW() { return auswahl.haupt === 'USD' ? 'USD' : 'EUR'; }
  function nebenW() { return hauptW() === 'USD' ? 'EUR' : 'USD'; }
  function ausEuro(eur, c) { var k = kurs(c); return eur !== null && eur !== undefined && isFinite(eur) && k ? eur * k : null; }
  function doppel(eur, istBetrag) {
    var h = ausEuro(eur, hauptW()), n = ausEuro(eur, nebenW());
    if (h === null) return null;
    var f = function (v, c) { return istBetrag ? betrag(v, zeichen(c)) : D.preis(v) + ' ' + zeichen(c); };
    return { h: f(h, hauptW()), n: n === null ? '' : f(n, nebenW()), wert: h };
  }
  function doppelSetzen(elm, dw, ersatz) {
    elm.textContent = '';
    if (!dw) { elm.textContent = ersatz || '–'; return; }
    elm.appendChild(el('span', 'dw-h', dw.h));
    if (dw.n) elm.appendChild(el('span', 'dw-n', '(' + dw.n + ')'));
  }

  function aenderung(ch) {
    var s = document.createElement('span');
    setzeAenderung(s, ch);
    return s;
  }
  function setzeAenderung(s, ch) {
    if (ch === null || ch === undefined || !isFinite(ch)) { s.className = 'ch leer'; s.textContent = ''; return; }
    s.className = 'ch ' + (ch > 0.05 ? 'hoch' : ch < -0.05 ? 'runter' : 'gleich');
    s.textContent = (ch > 0 ? '+' : ch < 0 ? '−' : '±') + D.zahl(Math.abs(ch), 2) + ' %';
  }

  /* Zeilendaten je Eintrag (Schlüssel: w:USD, a:AAPL, k:bitcoin) */
  function datenWaehrung(code, i) {
    var r = kurs(code), b = kurs(basis()), rv = kursVorher(code), bv = kursVorher(basis());
    var x = r && b ? r / b : null, xv = rv && bv ? rv / bv : null;     // 1 Basis = x code
    return {
      key: 'w:' + code, marke: code, name: WAEHRUNGEN[code] || code, subBreit: true,
      sub: x ? '1 ' + code + ' = ' + D.preis(1 / x) + ' ' + zeichen(basis()) : '',
      wert: x ? D.preis(x) + ' ' + code : '–', zahl: x, laedt: !kurse, fehler: kurse && !x,
      ch: x && xv ? (x - xv) / xv * 100 : null, waehrung: code,
      index: i, laenge: auswahl.waehrungen.length, aktion: aktion('waehrungen')
    };
  }
  /* Depot-Werte einer Zeile: aktueller Wert, heute und seit Einstand – jeweils in % und als Betrag (Basiswährung) */
  function depot(x, jetzt, jetztW, eurJetzt, chHeute, ekInEuro) {
    // Beträge in Euro (daraus Haupt- und Nebenwährung); fehlen die Wechselkurse (noch), in der Kurswährung
    var o = { heuteEur: null, heuteOrig: null, ek: null, von: null, origW: ZEICHEN[jetztW] || jetztW || '' };
    if (chHeute !== null && isFinite(chHeute)) {
      if (eurJetzt !== null) o.heuteEur = eurJetzt - eurJetzt / (1 + chHeute / 100);
      if (jetzt !== null) o.heuteOrig = jetzt - jetzt / (1 + chHeute / 100);
    }
    function einstand(wert, waehr, seit) {
      var gleich = !waehr || !jetztW || waehr === jetztW;
      var ee = ekInEuro(wert, waehr);
      return {
        wert: wert, waehr: waehr || '', seit: seit || null, eur: ee,
        ch: gleich && jetzt !== null ? K.seitEinstand(jetzt, wert) : null,
        absEur: eurJetzt !== null && ee !== null ? eurJetzt - ee : null,
        absOrig: gleich && jetzt !== null ? jetzt - wert : null
      };
    }
    if (x.ek) o.ek = einstand(x.ek, x.ekW, x.seit);
    if (x.vonEk) { o.von = einstand(x.vonEk, x.vonEkW, x.vonSeit); o.von.name = x.vonName || 'Original'; }
    return o;
  }
  function datenAktie(x, i) {
    var d = aktienDaten[x.s];
    var eur = d && !d.fehler ? (d.eurDirekt !== undefined ? d.eurDirekt : inEuro(d.original, d.waehrung)) : null;
    var sub = x.s, wa = d && !d.fehler && d.waehrung ? d.waehrung.toUpperCase() : '';
    if (wa && wa !== 'EUR' && wa !== 'USD') sub += ' · ' + D.preis(d.original) + ' ' + d.waehrung;     // Börsenwährung, falls weder € noch $
    var jetzt = d && !d.fehler ? d.original : null, ch = d && !d.fehler ? d.ch : null;
    return {
      key: 'a:' + x.s, marke: x.s.split('.')[0].slice(0, 4), name: x.n, sub: sub, aktie: x, typ: 'aktien',
      depot: depot(x, jetzt, d && d.waehrung, eur, ch, function (w, wa2) { return inEuro(w, wa2 || (d && d.waehrung)); }),
      doppel: doppel(eur), wert: d && !d.fehler ? D.preis(d.original) + ' ' + d.waehrung : '–', zahl: jetzt,
      laedt: !d, fehler: d && d.fehler, ch: ch,
      index: i, laenge: auswahl.aktien.length, aktion: aktion('aktien')
    };
  }
  function datenKrypto(x, i) {
    var d = kryptoDaten[x.id];
    var eur = d && !d.fehler ? d.eur : null;
    var ch = d && !d.fehler ? d.ch : null;
    return {
      key: 'k:' + x.id, marke: (x.sym || x.n).toUpperCase().slice(0, 4), name: x.n, sub: (x.sym || '').toUpperCase(), aktie: x, typ: 'krypto',
      depot: depot(x, eur, 'EUR', eur, ch, function (w) { return w; }),
      doppel: doppel(eur), wert: eur !== null ? D.preis(eur) + ' €' : '–', zahl: eur, live: d && d.live,
      laedt: !d, fehler: d && d.fehler, ch: ch,
      index: i, laenge: auswahl.krypto.length, aktion: aktion('krypto')
    };
  }
  function datenFuer(key) {
    var t = key.slice(0, 1), id = key.slice(2), i;
    if (t === 'w') { i = auswahl.waehrungen.indexOf(id); return i < 0 ? null : datenWaehrung(id, i); }
    if (t === 'a') { for (i = 0; i < auswahl.aktien.length; i++) if (auswahl.aktien[i].s === id) return datenAktie(auswahl.aktien[i], i); }
    if (t === 'k') { for (i = 0; i < auswahl.krypto.length; i++) if (auswahl.krypto[i].id === id) return datenKrypto(auswahl.krypto[i], i); }
    // nur in übernommenen Blöcken vorhanden
    var bl = auswahl.uebernommen || [];
    for (var b = 0; b < bl.length; b++) {
      var inh = bl[b].inhalt;
      if (t === 'w' && inh.waehrungen.indexOf(id) >= 0) return datenWaehrung(id, 0);
      if (t === 'a') { var a = inh.aktien.filter(function (x) { return x.s === id; })[0]; if (a) return datenAktie(a, 0); }
      if (t === 'k') { var k = inh.krypto.filter(function (x) { return x.id === id; })[0]; if (k) return datenKrypto(k, 0); }
    }
    return null;
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function betrag(v, w) {
    if (v === null || !isFinite(v)) return '';
    var a = Math.abs(v); if (a < 0.005) { v = 0; a = 0; }
    return (v > 0 ? '+' : v < 0 ? '−' : '±') + (a >= 1000 ? D.zahl(a, 0) : a === 0 || a >= 0.01 ? D.zahl(a, 2) : D.preis(a)) + ' ' + (w || zeichen(basis()));
  }
  function zeile(opts) {
    var r = document.createElement('div');
    r.className = 'zeile' + (opts.depot ? ' depot' : '');
    r.setAttribute('data-key', opts.key);
    var marke = el('span', 'marke', opts.marke);
    var mitte = el('span', 'mitte');
    mitte.appendChild(el('b', null, opts.name));
    var s = el('small', null, opts.sub || '');
    if (!opts.subBreit) mitte.appendChild(s);
    var w = el('span', 'wert');
    fuelleWert(w, opts);
    r.appendChild(marke); r.appendChild(mitte);
    if (opts.depot) {
      // Spalten wie im Depot: Kurs/Einstand · % heute/+/- heute · % gesamt/+/- gesamt
      mitte.appendChild(el('small', 'd-seit', ''));
      var k1 = el('span', 'd-spalte d-kurs'); k1.appendChild(w); r.appendChild(k1);
      var kk = el('span', 'd-spalte d-kauf'); kk.appendChild(el('span', 'd-ek', '')); r.appendChild(kk);
      var k2 = el('span', 'd-spalte d-heute'); k2.appendChild(aenderung(opts.ch)); k2.appendChild(el('small', 'd-abs', '')); r.appendChild(k2);
      var k3 = el('span', 'd-spalte d-gesamt'); k3.appendChild(el('span', 'ch leer')); k3.appendChild(el('small', 'd-abs', '')); r.appendChild(k3);
      var von = el('span', 'd-von'); von.hidden = true;
      von.appendChild(el('span', 'd-von-name', '')); von.appendChild(el('span', 'd-von-ek', ''));
      var vg = el('span', 'd-spalte d-von-gesamt'); vg.appendChild(el('span', 'ch leer')); vg.appendChild(el('small', 'd-abs', '')); von.appendChild(vg);
      r.appendChild(von);
      depotFuellen(r, opts);
    } else {
      r.appendChild(w);
      var chEl = aenderung(opts.ch);
      if (opts.waehrung) chEl.title = 'Tägliche Veränderung in % (zum Vortag)';
      r.appendChild(chEl);
    }
    if (opts.subBreit) { s.className = 'zeile-sub'; r.appendChild(s); }   // eigene Zeile, nie abgeschnitten
    if (seite.bearbeiten) {
      var wz = M.zeilenWerkzeuge(opts.index, opts.laenge, opts.aktion);
      if (opts.aktie && opts.aktion) wz.insertBefore(einstandKnopf(opts.aktie, opts.typ, r), wz.firstChild);
      r.appendChild(wz);
    } else if (opts.waehrung) {
      // Währung antippen: Verlauf des Wechselkurses (ohne Kaufkurs)
      r.classList.add('klickbar'); r.tabIndex = 0; r.setAttribute('role', 'button');
      r.setAttribute('aria-label', opts.name + ': Kursverlauf anzeigen'); r.title = 'Kursverlauf anzeigen';
      var wOeffnen = function () { K.chart({ art: 'waehrung', s: opts.waehrung, basis: basis(), n: opts.name }); };
      r.addEventListener('click', function (e) { if (!e.target.closest('a, button, form')) wOeffnen(); });
      r.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === r) { e.preventDefault(); wOeffnen(); } });
    } else if (opts.aktie) {
      // Antippen öffnet den Kursverlauf
      r.classList.add('klickbar'); r.tabIndex = 0; r.setAttribute('role', 'button');
      r.setAttribute('aria-label', opts.name + ': Kursverlauf anzeigen');
      r.title = 'Kursverlauf anzeigen';
      var oeffnen = function () {
        var a = opts.aktie;
        K.chart({ art: opts.typ === 'krypto' ? 'krypto' : 'aktie', s: a.s, id: a.id, sym: a.sym, n: a.n,
                  ek: a.ek, ekW: a.ekW, seit: a.seit, einstandText: a.vonEk ? 'Dein Kaufkurs' : 'Kaufkurs',
                  vonEk: a.vonEk, vonEkW: a.vonEkW, vonSeit: a.vonSeit, vonName: a.vonName });
      };
      r.addEventListener('click', function (e) { if (!e.target.closest('a, button, form')) oeffnen(); });
      r.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === r) { e.preventDefault(); oeffnen(); } });
    }
    return r;
  }
  function chSetzen(span, ch, titel) {
    span.className = 'ch ' + (ch === null || !isFinite(ch) ? 'leer' : K.chKlasse(ch));
    span.textContent = ch === null || !isFinite(ch) ? '' : K.prozent(ch);
    if (titel) span.title = titel;
  }
  function absSetzen(small, eur, orig, origW) {
    var v = eur !== null && eur !== undefined && isFinite(eur) ? eur : orig;
    doppelSetzen(small, eur !== null && eur !== undefined ? doppel(eur, true) : null, orig !== null && orig !== undefined && isFinite(orig) ? betrag(orig, origW) : '');
    small.className = 'd-abs ' + (v === null || v === undefined || !isFinite(v) ? '' : v > 0.004 ? 'hoch' : v < -0.004 ? 'runter' : 'gleich');
  }
  function einstandText(e) { return D.preis(e.wert) + ' ' + zeichen(e.waehr); }
  function depotFuellen(r, o) {
    var dp = o.depot, ek = dp.ek;
    var seit = r.querySelector('.d-seit');
    seit.textContent = ek && ek.seit ? '📅 ' + K.datum(ek.seit) + ' · ' + K.haltedauer(ek.seit) : '';
    seit.title = ek && ek.seit ? (dp.von ? 'Von dir gekauft am ' : 'Gekauft am ') + K.datum(ek.seit) : '';
    var dek = r.querySelector('.d-ek');
    if (ek) doppelSetzen(dek, doppel(ek.eur), einstandText(ek)); else dek.textContent = '–';
    dek.classList.toggle('fehlt', !ek);
    dek.title = ek ? (dp.von ? 'Dein Kaufkurs: ' : 'Kaufkurs: ') + D.preis(ek.wert) + ' ' + ek.waehr + (ek.seit ? ' am ' + K.datum(ek.seit) : '') : 'Noch kein Kaufkurs gespeichert';
    absSetzen(r.querySelector('.d-heute .d-abs'), dp.heuteEur, dp.heuteOrig, dp.origW);
    chSetzen(r.querySelector('.d-gesamt .ch'), ek ? ek.ch : null, 'Veränderung seit dem Kauf');
    absSetzen(r.querySelector('.d-gesamt .d-abs'), ek ? ek.absEur : null, ek ? ek.absOrig : null, dp.origW);
    var v = r.querySelector('.d-von');
    v.hidden = !dp.von;
    if (dp.von) {
      v.querySelector('.d-von-name').textContent = 'Kaufkurs ' + dp.von.name + (dp.von.seit ? ' · 📅 ' + K.datum(dp.von.seit) + ' · ' + K.haltedauer(dp.von.seit) : '');
      doppelSetzen(v.querySelector('.d-von-ek'), doppel(dp.von.eur), einstandText(dp.von));
      v.querySelector('.d-von-ek').title = 'Kaufkurs ' + dp.von.name + ': ' + D.preis(dp.von.wert) + ' ' + dp.von.waehr;
      chSetzen(v.querySelector('.ch'), dp.von.ch, 'Veränderung seit dem Kauf von ' + dp.von.name);
      absSetzen(v.querySelector('.d-abs'), dp.von.absEur, dp.von.absOrig, dp.origW);
    }
  }
  /* Spaltenköpfe für Aktien und Krypto */
  function depotKopf() {
    var k = el('div', 'depot-kopf');
    k.setAttribute('aria-hidden', 'true');
    k.appendChild(el('span', 'dk-name', 'Name'));
    [['Kurs', 'aktuell', 'dk-kurs'], ['Kaufkurs', 'beim Kauf', 'dk-kauf'], ['% heute', '+/− heute', 'dk-heute'], ['% gesamt', '+/− gesamt', 'dk-gesamt']].forEach(function (t) {
      var s = el('span', 'dk-spalte ' + t[2]); s.appendChild(el('b', null, t[0])); s.appendChild(el('small', null, t[1])); k.appendChild(s);
    });
    return k;
  }
  /* Spaltenköpfe für Währungen: deutlich machen, dass es die Veränderung zum Vortag ist */
  function waehrungKopf() {
    var k = el('div', 'waehrung-kopf');
    k.setAttribute('aria-hidden', 'true');
    k.appendChild(el('span', 'dk-name', 'Währung'));
    var a = el('span', 'dk-spalte'); a.appendChild(el('b', null, 'Kurs')); a.appendChild(el('small', null, '1 ' + zeichen(basis()) + ' in …')); k.appendChild(a);
    var b = el('span', 'dk-spalte'); b.appendChild(el('b', null, '% heute')); b.appendChild(el('small', null, 'zum Vortag')); k.appendChild(b);
    return k;
  }
  /* Einstand von Hand ändern (nur im Bearbeiten-Modus, eigene Aktien/Kryptos) */
  function einstandKnopf(a, typ, zeileEl) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'rein ek-knopf'; b.textContent = '✎ Kaufkurs';
    b.title = 'Kaufkurs und Kaufdatum ändern'; b.setAttribute('aria-label', 'Kaufkurs von ' + a.n + ' ändern');
    b.addEventListener('click', function () {
      var alt = zeileEl.querySelector('.ek-form'); if (alt) { alt.remove(); return; }
      var f = document.createElement('form'); f.className = 'ek-form';
      var krypto = typ === 'krypto';
      var d = krypto ? kryptoDaten[a.id] : aktienDaten[a.s];
      var jetzt = d && !d.fehler ? (krypto ? d.eur : d.original) : null;
      var waehr = krypto ? 'EUR' : a.ekW || (d && d.waehrung) || '';
      var l1 = document.createElement('label'); l1.textContent = 'Kaufkurs' + (waehr ? ' (' + waehr + ')' : '');
      var p = document.createElement('input'); p.type = 'text'; p.inputMode = 'decimal'; p.required = true;
      p.value = a.ek ? String(a.ek).replace('.', ',') : jetzt !== null ? String(jetzt).replace('.', ',') : '';
      l1.appendChild(p);
      var l2 = document.createElement('label'); l2.textContent = 'Gekauft am';
      var t = document.createElement('input'); t.type = 'date'; t.value = a.seit || K.heute(); t.max = K.heute();
      l2.appendChild(t);
      var ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'mini-knopf'; ok.textContent = '✓ Übernehmen';
      f.appendChild(l1); f.appendChild(l2); f.appendChild(ok);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = Number(p.value.replace(/\./g, '').replace(',', '.'));
        if (!isFinite(v) || v <= 0) { p.setCustomValidity('Bitte einen Kurs größer 0 eingeben'); p.reportValidity(); return; }
        a.ek = v; a.ekW = waehr; a.seit = DATUM.test(t.value) ? t.value : K.heute();
        geaendert();
      });
      p.addEventListener('input', function () { p.setCustomValidity(''); });
      zeileEl.appendChild(f);
      p.focus(); p.select();
    });
    return b;
  }
  function fuelleWert(w, opts) {
    if (opts.laedt) w.innerHTML = '<i class="lade"></i>';
    else if (opts.depot) doppelSetzen(w, opts.doppel, opts.wert);
    else w.textContent = opts.wert;
    w.classList.toggle('fehlt', !!opts.fehler);
    w.title = opts.fehler ? 'Kurs gerade nicht abrufbar' : '';
  }

  /* einen Wert an Ort und Stelle aktualisieren, mit kurzem Aufblinken */
  function auffrischen(key, alteZahl) {
    var zeilen = document.querySelectorAll('.zeile[data-key="' + key.replace(/"/g, '') + '"]');
    var o = datenFuer(key);
    if (!zeilen.length || !o) { malen(); return; }
    Array.prototype.forEach.call(zeilen, function (r) {
      var eigen = o;
      if (r.dataset.block !== undefined) {               // Zeile einer übernommenen Karte: eigener Eintrag (anderer Einstand)
        var bl = (auswahl.uebernommen || [])[Number(r.dataset.block)], x = bl && bl.inhalt[r.dataset.typ][Number(r.dataset.idx)];
        if (x) eigen = r.dataset.typ === 'aktien' ? datenAktie(x, 0) : r.dataset.typ === 'krypto' ? datenKrypto(x, 0) : datenWaehrung(x, 0);
      }
      zeileAuffrischen(r, eigen, alteZahl);
    });
  }
  function zeileAuffrischen(r, o, alteZahl) {
    var w = r.querySelector('.wert');
    fuelleWert(w, o);
    setzeAenderung(r.querySelector('.ch'), o.ch);
    var sub = r.querySelector('.zeile-sub') || r.querySelector('.mitte small');
    if (sub) sub.textContent = o.sub || '';
    if (o.depot && r.classList.contains('depot')) depotFuellen(r, o);
    if (alteZahl !== null && alteZahl !== undefined && o.zahl !== null && o.zahl !== alteZahl) {
      w.classList.remove('blink-hoch', 'blink-runter'); void w.offsetWidth;
      w.classList.add(o.zahl > alteZahl ? 'blink-hoch' : 'blink-runter');
    }
  }
  function alleAuffrischen(praefix) {
    var gesehen = {};
    document.querySelectorAll('.zeile[data-key^="' + praefix + '"]').forEach(function (r) {
      var k = r.getAttribute('data-key'); if (gesehen[k]) return; gesehen[k] = true; auffrischen(k, null);
    });
  }
  function leer(el, text) { var p = document.createElement('p'); p.className = 'modul-leer'; p.textContent = text; el.appendChild(p); }

  function kopfzeilen() {
    var b = basis(), name = WAEHRUNGEN[b] || b;
    $('kopfWaehrungen').textContent = '1 ' + zeichen(b) + ' in …';
    var hw = WAEHRUNGEN[hauptW()] + ' (' + zeichen(nebenW()) + ')';
    $('kopfAktien').textContent = 'in ' + hw + ' · jede Minute';
    $('kopfKrypto').innerHTML = '';
    if (live.verbunden) { var l = document.createElement('span'); l.className = 'live-punkt'; l.textContent = 'Live'; $('kopfKrypto').appendChild(l); }
    $('kopfKrypto').appendChild(document.createTextNode(' in ' + hw + ' · 24 h'));
    document.querySelectorAll('#hauptWahl button').forEach(function (b) { var an = b.dataset.w === hauptW(); b.classList.toggle('aktiv', an); b.setAttribute('aria-checked', String(an)); });
    $('basisAnzeige').textContent = name + ' (' + b + ')';
  }

  function malen() {
    kopfzeilen();
    var w = $('listeWaehrungen'); w.innerHTML = '';
    if (auswahl.waehrungen.length) w.appendChild(waehrungKopf());
    auswahl.waehrungen.forEach(function (code, i) { w.appendChild(zeile(datenWaehrung(code, i))); });
    if (!auswahl.waehrungen.length) leer(w, 'Keine Währungen ausgewählt.');
    $('hinweisWaehrungen').textContent = kurse && kurse.datum ? 'EZB-Kurs vom ' + new Date(kurse.datum + 'T12:00').toLocaleDateString('de-DE') + ' · wird stündlich geprüft' : '';

    var a = $('listeAktien'); a.innerHTML = '';
    if (auswahl.aktien.length) a.appendChild(depotKopf());
    auswahl.aktien.forEach(function (x, i) { a.appendChild(zeile(datenAktie(x, i))); });
    if (!auswahl.aktien.length) leer(a, 'Keine Aktien ausgewählt.');

    var k = $('listeKrypto'); k.innerHTML = '';
    if (auswahl.krypto.length) k.appendChild(depotKopf());
    auswahl.krypto.forEach(function (x, i) { k.appendChild(zeile(datenKrypto(x, i))); });
    if (!auswahl.krypto.length) leer(k, 'Keine Kryptowährungen ausgewählt.');

    uebernommenMalen();

    ['waehrungen', 'aktien', 'krypto'].forEach(function (t) {
      var voll = auswahl[t].length >= MAX[t];
      var box = document.querySelector('[data-suche="' + t + '"]');
      if (box) box.classList.toggle('voll', voll);
    });
  }

  /* ---------- Übernommene Watchlists: eigene Karten mit Herkunft ---------- */
  var herkunftStil = {};
  async function herkunftLaden() {
    var ids = (auswahl.uebernommen || []).map(function (b) { return b.von_id; }).filter(function (x) { return x && !herkunftStil[x]; });
    if (!ids.length || !S.client) return;
    try { var r = await S.client.rpc('profilnamen', { ids: ids }); (r.data || []).forEach(function (p) { herkunftStil[p.id] = { name: p.name, stil: p.namensstil }; }); } catch (e) {}
  }
  function uebernommenMalen() {
    document.querySelectorAll('.uebernommen-modul').forEach(function (x) { x.remove(); });
    var raster = document.querySelector('.module');
    (auswahl.uebernommen || []).forEach(function (b, bi) {
      var art = document.createElement('article'); art.className = 'modul uebernommen-modul' + (b.inhalt.aktien.length || b.inhalt.krypto.length ? ' depot-modul' : '');
      var h = document.createElement('header');
      var t = document.createElement('h2'); t.textContent = '📥 ' + (b.titel || 'Übernommen'); h.appendChild(t);
      var sp = document.createElement('span'); sp.textContent = 'in ' + WAEHRUNGEN[hauptW()] + ' (' + zeichen(nebenW()) + ')'; h.appendChild(sp);
      art.appendChild(h);
      var kopf = document.createElement('div'); kopf.className = 'uebernommen-kopf';
      var info = herkunftStil[b.von_id] || {};
      var name = info.name || b.von_name || 'Unbekannt';
      kopf.appendChild(document.createTextNode('Übernommen von '));
      kopf.appendChild(D.namensschild(name, info.stil, 'community.html?profil=' + encodeURIComponent(name)));
      if (b.zeit) kopf.appendChild(document.createTextNode(' · am ' + new Date(b.zeit).toLocaleDateString('de-DE')));
      art.appendChild(kopf);

      function teil(titel, eintraege, datenFn, typ) {
        if (!eintraege.length) return;
        art.appendChild(Object.assign(document.createElement('p'), { className: 'ue-teil', textContent: titel }));
        art.appendChild(typ !== 'waehrungen' ? depotKopf() : waehrungKopf());
        eintraege.forEach(function (x, i) {
          var z = zeile(Object.assign(datenFn(x, i), { aktion: null }));
          z.dataset.block = bi; z.dataset.typ = typ; z.dataset.idx = i;
          var alt = z.querySelector('.zeile-werkzeuge'); if (alt) alt.remove();
          if (seite.bearbeiten) z.appendChild(ueWerkzeuge(bi, typ, i, x));
          art.appendChild(z);
        });
      }
      teil('💱 Währungen', b.inhalt.waehrungen, datenWaehrung, 'waehrungen');
      teil('📈 Aktien & ETFs', b.inhalt.aktien, datenAktie, 'aktien');
      teil('🪙 Krypto', b.inhalt.krypto, datenKrypto, 'krypto');
      if (seite.bearbeiten) {
        var akt = document.createElement('div'); akt.className = 'ue-aktionen';
        var alle = document.createElement('button'); alle.type = 'button'; alle.className = 'mini-knopf'; alle.textContent = '➕ Alles zu meinen';
        alle.addEventListener('click', function () {
          ['waehrungen', 'aktien', 'krypto'].forEach(function (typ) { b.inhalt[typ].slice().forEach(function (x) { zuMeinen(typ, x); }); });
          auswahl.uebernommen.splice(bi, 1); geaendert();
        });
        var weg = document.createElement('button'); weg.type = 'button'; weg.className = 'mini-knopf gefahr'; weg.textContent = '🗑 Karte entfernen';
        weg.addEventListener('click', function () { auswahl.uebernommen.splice(bi, 1); geaendert(); });
        akt.appendChild(alle); akt.appendChild(weg); art.appendChild(akt);
      }
      raster.appendChild(art);
    });
  }
  function zuMeinen(typ, x) {
    var schluessel = typ === 'aktien' ? function (y) { return y.s; } : typ === 'krypto' ? function (y) { return y.id; } : function (y) { return y; };
    if (typ === 'waehrungen' && x === basis()) return;
    if (auswahl[typ].length < MAX[typ] && !auswahl[typ].some(function (y) { return schluessel(y) === schluessel(x); })) auswahl[typ].push(x);
  }
  function ueWerkzeuge(bi, typ, i, x) {
    var w = document.createElement('span'); w.className = 'zeile-werkzeuge';
    var rein = document.createElement('button'); rein.type = 'button'; rein.className = 'rein'; rein.textContent = '➕ Meine';
    rein.title = 'In meine eigene Liste verschieben'; rein.setAttribute('aria-label', rein.title);
    rein.addEventListener('click', function () { zuMeinen(typ, x); auswahl.uebernommen[bi].inhalt[typ].splice(i, 1); aufraeumen(bi); geaendert(); });
    var weg = document.createElement('button'); weg.type = 'button'; weg.className = 'weg'; weg.textContent = '×';
    weg.title = 'Entfernen'; weg.setAttribute('aria-label', 'Entfernen');
    weg.addEventListener('click', function () { auswahl.uebernommen[bi].inhalt[typ].splice(i, 1); aufraeumen(bi); geaendert(); });
    w.appendChild(rein); w.appendChild(weg);
    return w;
  }
  function aufraeumen(bi) {               // leere Karte automatisch entfernen
    var i = auswahl.uebernommen[bi].inhalt;
    if (!i.waehrungen.length && !i.aktien.length && !i.krypto.length) auswahl.uebernommen.splice(bi, 1);
  }

  /* =================== Bearbeiten =================== */
  var vorher = null;     // Stand beim Start des Bearbeitens (für "Abbrechen")
  function geaendert() { malen(); seite.aendern(); liveStarten(); }

  function aktion(teil) {
    return function (was, i) { auswahl[teil] = M.verschiebe(auswahl[teil], was, i); geaendert(); };
  }

  function hinzufuegen(teil, eintrag, schluessel) {
    if (auswahl[teil].length >= MAX[teil]) { seite.status('Maximal ' + MAX[teil] + ' Einträge.', true); return false; }
    var schon = auswahl[teil].some(function (x) { return schluessel(x) === schluessel(eintrag); });
    if (schon) { seite.status('Ist schon in deiner Liste.', true); return false; }
    auswahl[teil].push(eintrag);
    geaendert();
    return true;
  }

  function passt(c, q) { return c.toLowerCase().indexOf(q) >= 0 || WAEHRUNGEN[c].toLowerCase().indexOf(q) >= 0 || (zeichen(c) === q); }

  function suchenEinbauen() {
    // Basiswährung wählen
    $('basisWahl').appendChild(M.suchfeld({
      platzhalter: 'Basis ändern, z. B. Dollar', mindestens: 1,
      suche: async function (q) {
        q = q.toLowerCase();
        return Object.keys(WAEHRUNGEN).filter(function (c) { return c !== basis() && passt(c, q); })
          .map(function (c) { return { titel: WAEHRUNGEN[c], rechts: c, wert: c }; });
      },
      waehle: function (c) {
        var alt = basis();
        auswahl.basis = c;
        auswahl.waehrungen = auswahl.waehrungen.filter(function (x) { return x !== c; });
        if (alt !== c && auswahl.waehrungen.indexOf(alt) < 0 && auswahl.waehrungen.length < MAX.waehrungen) auswahl.waehrungen.unshift(alt);
        geaendert();
      }
    }));

    // Währungen: lokale Liste
    $('neuWaehrungen').appendChild(M.suchfeld({
      platzhalter: '+ Währung, z. B. Franken', mindestens: 1,
      suche: async function (q) {
        q = q.toLowerCase();
        return Object.keys(WAEHRUNGEN).filter(function (c) {
          return c !== basis() && auswahl.waehrungen.indexOf(c) < 0 && passt(c, q);
        }).map(function (c) { return { titel: WAEHRUNGEN[c], rechts: c, wert: c }; });
      },
      keinTreffer: function (q) {
        return passt(basis(), q.toLowerCase())
          ? (WAEHRUNGEN[basis()] + ' ist gerade deine Basiswährung. Eine andere Basis wählst du oben unter „Basiswährung“.')
          : 'Nichts gefunden.';
      },
      waehle: function (c) { hinzufuegen('waehrungen', c, function (x) { return x; }); }
    }));

    // Aktien: Yahoo-Suche, Enter übernimmt ein eingetipptes Kürzel direkt
    $('neuAktien').appendChild(M.suchfeld({
      platzhalter: '+ Aktie oder ETF, z. B. Apple',
      suche: async function (q) {
        var f = await kurseFunktion({ suche: q });
        if (f && f.treffer) {
          return f.treffer.map(function (x) {
            return { titel: x.name, sub: [x.boerse, x.typ].filter(Boolean).join(' · '), rechts: x.symbol, wert: { s: x.symbol, n: x.name } };
          });
        }
        var j = await D.holJson('https://query1.finance.yahoo.com/v1/finance/search?q=' + encodeURIComponent(q) +
                                '&quotesCount=10&newsCount=0&lang=de-DE&region=DE');
        if (!j) return null;
        return (j.quotes || []).filter(function (x) {
          return x.symbol && /^(EQUITY|ETF|MUTUALFUND|INDEX)$/.test(x.quoteType || '');
        }).map(function (x) {
          return { titel: x.shortname || x.longname || x.symbol, sub: [x.exchDisp, x.typeDisp].filter(Boolean).join(' · '),
                   rechts: x.symbol, wert: { s: x.symbol, n: (x.shortname || x.longname || x.symbol).trim() } };
        });
      },
      keinTreffer: function () { return 'Nichts gefunden. Tipp: Kürzel eingeben (z. B. AAPL, SAP.DE) und Enter drücken.'; },
      direkt: async function (kuerzel) {
        kuerzel = kuerzel.toUpperCase().replace(/\s+/g, '');
        if (!/^[A-Z0-9.^=-]{1,15}$/.test(kuerzel)) { seite.status('Ungültiges Kürzel.', true); return; }
        seite.status('Prüfe ' + kuerzel + ' …');
        var j = await kurseFunktion({ symbole: [kuerzel] });
        var k = j && j.kurse && j.kurse[kuerzel];
        var d = k ? { original: k.preis, waehrung: k.waehrung, ch: k.ch, name: k.name } : (j ? { fehler: true } : await ladeAktie({ s: kuerzel, n: kuerzel }, true));
        if (d.fehler) { seite.status('Zu „' + kuerzel + '“ wurde kein Kurs gefunden.', true); return; }
        aktienDaten[kuerzel] = d;
        hinzufuegen('aktien', { s: kuerzel, n: d.name || kuerzel }, function (x) { return x.s; });
      },
      waehle: function (w) {
        if (hinzufuegen('aktien', w, function (x) { return x.s; })) ladeAktien([w], true);
      }
    }));

    // Krypto: CoinGecko-Suche
    $('neuKrypto').appendChild(M.suchfeld({
      platzhalter: '+ Krypto, z. B. Solana',
      suche: async function (q) {
        var j = await D.direktJson('https://api.coingecko.com/api/v3/search?query=' + encodeURIComponent(q));
        if (!j) return null;
        return (j.coins || []).map(function (c) {
          return { titel: c.name, sub: c.market_cap_rank ? 'Rang ' + c.market_cap_rank : '', rechts: (c.symbol || '').toUpperCase(),
                   wert: { id: c.id, n: c.name, sym: (c.symbol || '').toUpperCase() } };
        });
      },
      waehle: function (w) {
        if (hinzufuegen('krypto', w, function (x) { return x.id; })) ladeKrypto(true).then(malen);
      }
    }));
  }

  /* =================== Start =================== */
  var seite = M.seite({
    onStart: function () { vorher = kopie(auswahl); },
    onFertig: function () { return S.speichern({ finanzen: kopie(auswahl) }); },
    onAbbrechen: function () { if (vorher) auswahl = vorher; vorher = null; setTimeout(liveStarten, 0); },
    onModus: function () { malen(); },
    teilen: function () {
      var q = kopie(auswahl); delete q.uebernommen;          // Übernommenes gehört anderen – wird nicht weitergeteilt
      window.SynthoraTeilen.oeffne('finanzen', { quelle: q });
    }
  });
  /* Hauptwährung umschalten – wirkt sofort und wird gleich gespeichert (Gäste: in diesem Browser) */
  document.querySelectorAll('#hauptWahl button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (auswahl.haupt === b.dataset.w) return;
      auswahl.haupt = b.dataset.w;
      try { localStorage.setItem('synthora-hauptwaehrung', auswahl.haupt); } catch (e) {}
      malen();
      if (seite.angemeldet && !seite.bearbeiten) { S.speichern({ finanzen: kopie(auswahl) }).catch(function (e) { console.warn('Hauptwährung nicht gespeichert', e); }); }
    });
  });
  $('aktualisieren').addEventListener('click', function () {
    aktienDaten = {}; kryptoDaten = {}; malen(); allesLaden(true);
  });
  suchenEinbauen();
  S.kontoChip($('kontoChip'));

  // Bis das Profil da ist, die zuletzt gespeicherte Auswahl zeigen (kein Springen)
  try {
    var cache = JSON.parse(localStorage.getItem('synthora-einstellungen') || 'null');
    if (cache && cache.finanzen && localStorage.getItem('synthora-name')) auswahl = sauber(cache.finanzen);
  } catch (e) {}
  malen();

  S.bereit.then(function (s) {
    seite.setzeAngemeldet(!!s);
    var neu = s ? sauber(s.profil.einstellungen.finanzen) : kopie(STANDARD);
    if (!s) { try { if (localStorage.getItem('synthora-hauptwaehrung') === 'USD') neu.haupt = 'USD'; } catch (e) {} }
    var anders = JSON.stringify(neu) !== JSON.stringify(auswahl);
    auswahl = neu;
    if (anders) malen();
    herkunftLaden().then(malen);
    allesLaden(false).then(function () { setTimeout(kaufkurseNachtragen, 2500); });
  });

  takteStarten();
})();
