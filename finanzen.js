/* =====================================================================
   Synthora – Finanz-Hub: eigene Währungen, Aktien und Kryptos
   Gespeichert im Konto unter einstellungen.finanzen
   Datenquellen: Frankfurter (EZB-Kurse), Yahoo Finance (Aktien),
                 CoinGecko (Krypto), aktien.json (GitHub Action) als Reserve
   ===================================================================== */
(function () {
  'use strict';
  var D = window.SynthoraDaten, M = window.SynthoraModul, S = window.SynthoraSitzung;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Standard-Auswahl (Gäste & neue Konten) ---------- */
  var STANDARD = {
    waehrungen: ['USD', 'CHF', 'GBP', 'JPY'],
    aktien: [
      { s: 'UNH', n: 'UnitedHealth' }, { s: 'CVS', n: 'CVS Health' }, { s: 'BDX', n: 'Becton Dickinson' },
      { s: 'PFE', n: 'Pfizer' }, { s: 'SAN.PA', n: 'Sanofi' }, { s: 'BEI.DE', n: 'Beiersdorf' }
    ],
    krypto: [{ id: 'bitcoin', n: 'Bitcoin', sym: 'BTC' }, { id: 'ethereum', n: 'Ethereum', sym: 'ETH' }]
  };
  var MAX = { waehrungen: 15, aktien: 20, krypto: 15 };

  /* Währungen der Europäischen Zentralbank */
  var WAEHRUNGEN = {
    USD: 'US-Dollar', CHF: 'Schweizer Franken', GBP: 'Britisches Pfund', JPY: 'Japanischer Yen',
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
  function sauber(f) {
    f = f || {};
    var r = {
      waehrungen: (Array.isArray(f.waehrungen) ? f.waehrungen : STANDARD.waehrungen).filter(function (w) { return WAEHRUNGEN[w]; }),
      aktien: (Array.isArray(f.aktien) ? f.aktien : STANDARD.aktien).filter(function (a) { return a && a.s; }),
      krypto: (Array.isArray(f.krypto) ? f.krypto : STANDARD.krypto).filter(function (k) { return k && k.id; })
    };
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
    var ids = auswahl.krypto.map(function (k) { return k.id; });
    if (!ids.length) return;
    var KEY = 'syn-krypto-' + ids.slice().sort().join(',');
    var c = !neu && D.cache.lies(KEY, 900e3);
    var j = c ? c.d : await D.direktJson('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids.join(',')) +
                                          '&vs_currencies=eur&include_24hr_change=true');
    if (!j) { ids.forEach(function (id) { if (!kryptoDaten[id]) kryptoDaten[id] = { fehler: true }; }); return; }
    if (!c) D.cache.schreib(KEY, j);
    ids.forEach(function (id) {
      kryptoDaten[id] = j[id] ? { eur: j[id].eur, ch: j[id].eur_24h_change } : { fehler: true };
    });
  }

  /* Alle Aktien auf einmal über die Edge Function; nur wenn die nicht erreichbar ist,
     einzeln über den langsamen Browser-Weg */
  async function ladeAktien(liste, neu) {
    var offen = liste.filter(function (a) {
      if (neu) return true;
      var c = D.cache.lies('syn-aktie-' + a.s, 600e3);
      if (c) { aktienDaten[a.s] = c.d; return false; }
      return true;
    });
    malen();
    if (!offen.length) return;
    var j = await kurseFunktion({ symbole: offen.map(function (a) { return a.s; }) });
    if (j && j.kurse) {
      offen.forEach(function (a) {
        var k = j.kurse[a.s.toUpperCase()];
        var d = k ? { original: k.preis, waehrung: k.waehrung, ch: k.ch, name: k.name } : { fehler: true };
        aktienDaten[a.s] = d;
        if (!d.fehler) D.cache.schreib('syn-aktie-' + a.s, d);
      });
      malen();
      return;
    }
    await Promise.all(offen.map(function (a) {
      return ladeAktie(a, true).then(function (d) { aktienDaten[a.s] = d; malen(); });
    }));
  }

  async function allesLaden(neu) {
    $('stand').textContent = 'wird geladen …';
    kurse = await ladeKurse(neu);
    malen();
    await Promise.all([ladeKrypto(neu).then(malen), ladeAktien(auswahl.aktien, neu)]);
    standLetzt = Date.now();
    $('stand').textContent = 'Stand ' + D.uhrzeit(standLetzt) + ' Uhr';
  }

  /* =================== Anzeige =================== */
  function aenderung(ch) {
    var s = document.createElement('span');
    if (ch === null || ch === undefined || !isFinite(ch)) { s.className = 'ch leer'; s.textContent = ''; return s; }
    s.className = 'ch ' + (ch > 0.05 ? 'hoch' : ch < -0.05 ? 'runter' : 'gleich');
    s.textContent = (ch > 0 ? '+' : ch < 0 ? '−' : '±') + D.zahl(Math.abs(ch), 2) + ' %';
    return s;
  }
  function zeile(opts) {
    var r = document.createElement('div');
    r.className = 'zeile';
    var marke = document.createElement('span'); marke.className = 'marke'; marke.textContent = opts.marke;
    var mitte = document.createElement('span'); mitte.className = 'mitte';
    var n = document.createElement('b'); n.textContent = opts.name;
    var s = document.createElement('small'); s.textContent = opts.sub || '';
    mitte.appendChild(n);
    if (!opts.subBreit) mitte.appendChild(s);
    var w = document.createElement('span'); w.className = 'wert';
    if (opts.laedt) w.innerHTML = '<i class="lade"></i>';
    else w.textContent = opts.wert;
    if (opts.fehler) { w.classList.add('fehlt'); w.title = 'Kurs gerade nicht abrufbar'; }
    r.appendChild(marke); r.appendChild(mitte); r.appendChild(w); r.appendChild(aenderung(opts.ch));
    if (opts.subBreit && opts.sub) { s.className = 'zeile-sub'; r.appendChild(s); }   // eigene Zeile, nie abgeschnitten
    if (seite.bearbeiten) r.appendChild(M.zeilenWerkzeuge(opts.index, opts.laenge, opts.aktion));
    return r;
  }
  function leer(el, text) { var p = document.createElement('p'); p.className = 'modul-leer'; p.textContent = text; el.appendChild(p); }

  function malen() {
    // Währungen
    var w = $('listeWaehrungen'); w.innerHTML = '';
    auswahl.waehrungen.forEach(function (code, i) {
      var r = kurse && kurse.rates && kurse.rates[code];
      var v = kurse && kurse.vorher && kurse.vorher[code];
      w.appendChild(zeile({
        marke: code, name: WAEHRUNGEN[code] || code, sub: r ? '1 ' + code + ' = ' + D.preis(1 / r) + ' €' : '', subBreit: true,
        wert: r ? D.preis(r) + ' ' + code : '–', laedt: !kurse, fehler: kurse && !r,
        ch: r && v ? (r - v) / v * 100 : null,          // Veränderung von „1 € = x“ zum Vortag
        index: i, laenge: auswahl.waehrungen.length, aktion: aktion('waehrungen')
      }));
    });
    if (!auswahl.waehrungen.length) leer(w, 'Keine Währungen ausgewählt.');
    $('hinweisWaehrungen').textContent = kurse && kurse.datum ? 'EZB-Kurs vom ' + new Date(kurse.datum + 'T12:00').toLocaleDateString('de-DE') : '';

    // Aktien
    var a = $('listeAktien'); a.innerHTML = '';
    auswahl.aktien.forEach(function (x, i) {
      var d = aktienDaten[x.s];
      var eur = d && !d.fehler ? (d.eurDirekt !== undefined ? d.eurDirekt : inEuro(d.original, d.waehrung)) : null;
      var sub = x.s;
      if (d && !d.fehler && d.waehrung && d.waehrung.toUpperCase() !== 'EUR') sub += ' · ' + D.preis(d.original) + ' ' + d.waehrung;
      a.appendChild(zeile({
        marke: x.s.split('.')[0].slice(0, 4), name: x.n, sub: sub,
        wert: eur !== null ? D.preis(eur) + ' €' : (d && !d.fehler ? D.preis(d.original) + ' ' + d.waehrung : '–'),
        laedt: !d, fehler: d && d.fehler, ch: d && !d.fehler ? d.ch : null,
        index: i, laenge: auswahl.aktien.length, aktion: aktion('aktien')
      }));
    });
    if (!auswahl.aktien.length) leer(a, 'Keine Aktien ausgewählt.');

    // Krypto
    var k = $('listeKrypto'); k.innerHTML = '';
    auswahl.krypto.forEach(function (x, i) {
      var d = kryptoDaten[x.id];
      k.appendChild(zeile({
        marke: (x.sym || x.n).toUpperCase().slice(0, 4), name: x.n, sub: (x.sym || '').toUpperCase(),
        wert: d && !d.fehler ? D.preis(d.eur) + ' €' : '–', laedt: !d, fehler: d && d.fehler, ch: d && !d.fehler ? d.ch : null,
        index: i, laenge: auswahl.krypto.length, aktion: aktion('krypto')
      }));
    });
    if (!auswahl.krypto.length) leer(k, 'Keine Kryptowährungen ausgewählt.');

    ['waehrungen', 'aktien', 'krypto'].forEach(function (t) {
      var voll = auswahl[t].length >= MAX[t];
      var box = document.querySelector('[data-suche="' + t + '"]');
      if (box) box.classList.toggle('voll', voll);
    });
  }

  /* =================== Bearbeiten =================== */
  var vorher = null;     // Stand beim Start des Bearbeitens (für "Abbrechen")
  function geaendert() { malen(); seite.aendern(); }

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

  function suchenEinbauen() {
    // Währungen: lokale Liste
    $('neuWaehrungen').appendChild(M.suchfeld({
      platzhalter: '+ Währung, z. B. Franken', mindestens: 1,
      suche: async function (q) {
        q = q.toLowerCase();
        return Object.keys(WAEHRUNGEN).filter(function (c) {
          return auswahl.waehrungen.indexOf(c) < 0 && (c.toLowerCase().indexOf(q) >= 0 || WAEHRUNGEN[c].toLowerCase().indexOf(q) >= 0);
        }).map(function (c) { return { titel: WAEHRUNGEN[c], rechts: c, wert: c }; });
      },
      keinTreffer: function (q) {
        return /^(eur|euro?|€)/i.test(q.trim())
          ? 'Der Euro ist die Basis: Jede Zeile zeigt, was 1 € in der anderen Währung wert ist – und darunter umgekehrt, was 1 Einheit in Euro kostet.'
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
    onAbbrechen: function () { if (vorher) auswahl = vorher; vorher = null; },
    onModus: function () { malen(); }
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
    var anders = JSON.stringify(neu) !== JSON.stringify(auswahl);
    auswahl = neu;
    if (anders) malen();
    allesLaden(false);
  });

  // stündlich aktualisieren, solange die Seite offen ist
  setInterval(function () { if (!document.hidden) allesLaden(true); }, 3600e3);
})();
