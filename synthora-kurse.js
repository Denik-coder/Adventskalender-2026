/* =====================================================================
   Synthora – Aktienkurse, Kursverlauf und Kurs-Chart (für Finanzen + Community)
   * SynthoraKurse.preise(['AAPL', 'SAP.DE'])   -> { AAPL: { original, waehrung, ch, name } }
   * SynthoraKurse.verlauf('AAPL', '1y')        -> { waehrung, punkte: [[zeitMs, kurs], …] }
   * SynthoraKurse.chart({ s, n, ek, ekW, seit, vonEk, vonSeit, vonName })  -> Fenster mit Chart
   * SynthoraKurse.haltedauer('2026-03-12')     -> „9 Monate“
   Quelle: Supabase Edge Function „kurse“ (schnell), sonst Yahoo Finance direkt.
   Benötigt: synthora-sitzung.js, synthora-daten.js, synthora-menue.js (nur für chart)
   ===================================================================== */
window.SynthoraKurse = (function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten;

  var ZEITRAEUME = [
    { id: '1d', text: '1T', lang: 'Heute', intervall: '5m' },
    { id: '5d', text: '5T', lang: '5 Tage', intervall: '30m' },
    { id: '1mo', text: '1M', lang: '1 Monat', intervall: '1d' },
    { id: '6mo', text: '6M', lang: '6 Monate', intervall: '1d' },
    { id: '1y', text: '1J', lang: '1 Jahr', intervall: '1d' },
    { id: '5y', text: '5J', lang: '5 Jahre', intervall: '1wk' },
    { id: '10y', text: '10J', lang: '10 Jahre', intervall: '1wk' },
    { id: 'max', text: 'Max', lang: 'Gesamter Verlauf', intervall: '1mo' }
  ];
  var TAGE = { '1d': 1, '5d': 5, '1mo': 31, '6mo': 183, '1y': 366, '5y': 1827, '10y': 3653 };

  /* ---------- Edge Function ---------- */
  var funktionDa = true;
  async function funktion(body, ms) {
    if (!funktionDa || !S || !S.config) return null;
    var ctrl = new AbortController(), t = setTimeout(function () { ctrl.abort(); }, ms || 12000);
    try {
      var r = await fetch(S.config.url + '/functions/v1/kurse', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', apikey: S.config.key },
        body: JSON.stringify(body)
      });
      if (r.status === 404) { funktionDa = false; return null; }
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
    finally { clearTimeout(t); }
  }

  /* ---------- aktuelle Kurse ---------- */
  async function preise(symbole) {
    symbole = (symbole || []).filter(function (s, i, a) { return s && a.indexOf(s) === i; }).slice(0, 30);
    var out = {};
    if (!symbole.length) return out;
    var j = await funktion({ symbole: symbole });
    if (j && j.kurse) {
      symbole.forEach(function (s) {
        var k = j.kurse[s.toUpperCase()];
        if (k) out[s] = { original: k.preis, waehrung: k.waehrung, ch: k.ch, name: k.name };
      });
      return out;
    }
    await Promise.all(symbole.map(async function (s) {
      var y = await D.holJson('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '?interval=1d&range=1d');
      var m = y && y.chart && y.chart.result && y.chart.result[0] && y.chart.result[0].meta;
      if (m && m.regularMarketPrice > 0) {
        var v = m.chartPreviousClose || m.previousClose;
        out[s] = { original: m.regularMarketPrice, waehrung: m.currency || '', ch: v > 0 ? (m.regularMarketPrice - v) / v * 100 : null, name: m.longName || m.shortName || null };
      }
    }));
    return out;
  }

  /* ---------- Kursverlauf ---------- */
  var verlaufCache = {};
  function yahooAuswerten(j) {
    var r = j && j.chart && j.chart.result && j.chart.result[0];
    if (!r || !r.timestamp) return null;
    var c = (r.indicators && r.indicators.quote && r.indicators.quote[0] && r.indicators.quote[0].close) || [];
    var punkte = [];
    r.timestamp.forEach(function (t, i) { if (isFinite(c[i]) && c[i] !== null && c[i] > 0) punkte.push([t * 1000, c[i]]); });
    if (punkte.length < 2) return null;
    var m = r.meta || {};
    return { waehrung: m.currency || '', punkte: punkte, vorher: m.chartPreviousClose || null, name: m.longName || m.shortName || null };
  }
  async function verlauf(symbol, zeitraum) {
    var z = ZEITRAEUME.filter(function (x) { return x.id === zeitraum; })[0] || ZEITRAEUME[4];
    var key = symbol + '|' + z.id, c = verlaufCache[key];
    if (c && Date.now() - c.t < (z.id === '1d' ? 60e3 : z.id === '5d' ? 300e3 : 3600e3)) return c.d;
    var d = null;
    var j = await funktion({ verlauf: symbol, zeitraum: z.id }, 15000);
    if (j && j.verlauf && Array.isArray(j.verlauf.punkte) && j.verlauf.punkte.length > 1) d = j.verlauf;
    if (!d) d = yahooAuswerten(await D.holJson('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) +
                                                '?range=' + z.id + '&interval=' + z.intervall + '&includePrePost=false', 12000));
    if (d) verlaufCache[key] = { t: Date.now(), d: d };
    return d;
  }

  /* ---------- Krypto: aktuelle Kurse (CoinGecko, in Euro) und Verlauf ----------
     Verlauf zuerst über Binance (Euro-Paar, lange Historie), sonst CoinGecko (max. 1 Jahr) */
  async function preiseKrypto(ids) {
    ids = (ids || []).filter(function (s, i, a) { return s && a.indexOf(s) === i; }).slice(0, 30);
    var out = {};
    if (!ids.length) return out;
    var j = await D.direktJson('https://api.coingecko.com/api/v3/simple/price?ids=' + encodeURIComponent(ids.join(',')) + '&vs_currencies=eur&include_24hr_change=true');
    ids.forEach(function (id) { if (j && j[id] && j[id].eur > 0) out[id] = { original: j[id].eur, waehrung: 'EUR', ch: j[id].eur_24h_change }; });
    return out;
  }
  var BINANCE = { '1d': ['5m', 288], '5d': ['30m', 240], '1mo': ['2h', 372], '6mo': ['1d', 183], '1y': ['1d', 365], '5y': ['1w', 261], '10y': ['1w', 522], max: ['1w', 1000] };
  var GECKO_TAGE = { '1d': 1, '5d': 5, '1mo': 30, '6mo': 180, '1y': 365, '5y': 365, '10y': 365, max: 365 };
  async function verlaufKrypto(k, zeitraum) {
    var z = BINANCE[zeitraum] ? zeitraum : '1y';
    var key = 'k:' + k.id + '|' + z, c = verlaufCache[key];
    if (c && Date.now() - c.t < (z === '1d' ? 60e3 : 600e3)) return c.d;
    var d = null;
    if (k.sym && /^[A-Z0-9]{2,10}$/.test(k.sym)) {
      var b = await D.direktJson('https://api.binance.com/api/v3/klines?symbol=' + k.sym + 'EUR&interval=' + BINANCE[z][0] + '&limit=' + BINANCE[z][1], 10000);
      if (Array.isArray(b) && b.length > 1) {
        var p = b.map(function (x) { return [Number(x[0]), Number(x[4])]; }).filter(function (x) { return x[1] > 0; });
        if (p.length > 1) d = { waehrung: 'EUR', punkte: p, name: k.n };
      }
    }
    if (!d) {
      var g = await D.direktJson('https://api.coingecko.com/api/v3/coins/' + encodeURIComponent(k.id) + '/market_chart?vs_currency=eur&days=' + GECKO_TAGE[z], 12000);
      if (g && Array.isArray(g.prices) && g.prices.length > 1) d = { waehrung: 'EUR', punkte: g.prices.filter(function (x) { return x[1] > 0; }), name: k.n, begrenzt: GECKO_TAGE[z] < (TAGE[z] || 1e9) };
    }
    if (d) verlaufCache[key] = { t: Date.now(), d: d };
    return d;
  }

  /* ---------- Währungen: Verlauf der EZB-Kurse (Frankfurter), werktäglich ---------- */
  var FX_TAGE = { '5d': 9, '1mo': 31, '6mo': 183, '1y': 366, '5y': 1827, '10y': 3653, max: 10000 };
  async function verlaufWaehrung(basisW, code, zeitraum) {
    var z = FX_TAGE[zeitraum] ? zeitraum : '1y';
    var key = 'w:' + basisW + code + '|' + z, c = verlaufCache[key];
    if (c && Date.now() - c.t < 3600e3) return c.d;
    var ab = z === 'max' ? '1999-01-04' : new Date(Date.now() - FX_TAGE[z] * 864e5).toISOString().slice(0, 10);
    var quellen = [
      'https://api.frankfurter.dev/v1/' + ab + '..?base=' + basisW + '&symbols=' + code,
      'https://api.frankfurter.app/' + ab + '..?from=' + basisW + '&to=' + code
    ];
    var d = null;
    for (var i = 0; i < quellen.length && !d; i++) {
      var j = await D.direktJson(quellen[i], 15000);
      if (!j || !j.rates) continue;
      var p = Object.keys(j.rates).sort().map(function (t) { return [Date.parse(t + 'T12:00:00'), Number(j.rates[t][code])]; })
        .filter(function (x) { return x[1] > 0; });
      if (z === '5d') p = p.slice(-5);
      // sehr lange Verläufe ausdünnen (zeichnet schneller, sieht gleich aus)
      if (p.length > 900) { var n = Math.ceil(p.length / 900); p = p.filter(function (x, k) { return k % n === 0 || k === p.length - 1; }); }
      if (p.length > 1) d = { waehrung: code, punkte: p, name: code };
    }
    if (d) verlaufCache[key] = { t: Date.now(), d: d };
    return d;
  }

  /* ---------- Haltedauer / Einstand ---------- */
  function tageSeit(iso) {
    var t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00');
    return isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 864e5)) : null;
  }
  function haltedauer(iso) {
    var t = tageSeit(iso);
    if (t === null) return '';
    if (t < 1) return 'seit heute';
    if (t < 31) return t === 1 ? '1 Tag' : t + ' Tage';
    var monate = Math.floor(t / 30.44);
    if (monate < 12) return monate === 1 ? '1 Monat' : monate + ' Monate';
    var j = Math.floor(monate / 12), m = monate % 12;
    return (j === 1 ? '1 Jahr' : j + ' Jahre') + (m ? ' ' + (m === 1 ? '1 Monat' : m + ' Monate') : '');
  }
  function datum(iso) { var t = Date.parse(String(iso || '').slice(0, 10) + 'T12:00:00'); return isFinite(t) ? new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; }
  function heute() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function seitEinstand(aktuell, ek) { return isFinite(aktuell) && isFinite(ek) && ek > 0 ? (aktuell - ek) / ek * 100 : null; }
  function prozent(ch) {
    if (ch === null || !isFinite(ch)) return '';
    return (ch > 0 ? '+' : ch < 0 ? '−' : '±') + D.zahl(Math.abs(ch), 2) + ' %';
  }
  function chKlasse(ch) { return ch > 0.05 ? 'hoch' : ch < -0.05 ? 'runter' : 'gleich'; }

  /* ---------- Chart-Fenster ---------- */
  var d = null, aktie = null, zeitraum = '1y', daten = null, laufNr = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }

  function bauen() {
    d = window.SynthoraMenue.dialog({ klasse: 's-chart', boxKlasse: 'chart-box' });
    d.kopf = el('div', 'chart-kopf'); d.box.appendChild(d.kopf);
    d.zeiten = el('div', 'chart-zeiten'); d.zeiten.setAttribute('role', 'tablist'); d.zeiten.setAttribute('aria-label', 'Zeitraum');
    d.box.appendChild(d.zeiten);
    d.flaeche = el('div', 'chart-flaeche'); d.box.appendChild(d.flaeche);
    d.fuss = el('div', 'chart-fuss'); d.box.appendChild(d.fuss);
    window.addEventListener('resize', function () { if (d.offen && daten) zeichnen(); });
  }

  function zeitKnoepfe() {
    d.zeiten.innerHTML = '';
    var liste = aktie.art === 'waehrung' ? ZEITRAEUME.filter(function (z) { return z.id !== '1d'; }) : ZEITRAEUME.slice();
    if (aktie.seit && aktie.art !== 'waehrung') liste.push({ id: 'seit', text: 'Seit Kauf', lang: 'Seit deinem Kauf' });
    liste.forEach(function (z) {
      var b = el('button', 'chart-zeit', z.text); b.type = 'button'; b.setAttribute('role', 'tab');
      b.title = z.lang; b.setAttribute('aria-selected', String(z.id === zeitraum));
      b.addEventListener('click', function () { zeitraum = z.id; zeitKnoepfe(); laden(); });
      d.zeiten.appendChild(b);
    });
  }

  function zeitraumFuerSeit() {
    var t = tageSeit(aktie.seit) || 0;
    return ['1d', '5d', '1mo', '6mo', '1y', '5y', '10y'].filter(function (z) { return TAGE[z] >= t + 1; })[0] || 'max';
  }

  async function laden() {
    var nr = ++laufNr;
    d.flaeche.innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    var z = zeitraum === 'seit' ? zeitraumFuerSeit() : zeitraum;
    var v = aktie.art === 'krypto' ? await verlaufKrypto(aktie, z) : aktie.art === 'waehrung' ? await verlaufWaehrung(aktie.basis || 'EUR', aktie.s, z) : await verlauf(aktie.s, z);
    if (nr !== laufNr) return;
    if (!v) { daten = null; d.flaeche.innerHTML = ''; d.flaeche.appendChild(el('p', 'modul-leer', 'Der Kursverlauf ist gerade nicht abrufbar. Bitte später noch einmal versuchen.')); kopfZeigen(null); return; }
    var punkte = v.punkte;
    if (zeitraum === 'seit' && aktie.seit) {
      var ab = Date.parse(aktie.seit + 'T00:00:00');
      var gefiltert = punkte.filter(function (p) { return p[0] >= ab; });
      if (gefiltert.length >= 2) punkte = gefiltert;
    }
    daten = { punkte: punkte, waehrung: v.waehrung || aktie.ekW || '', z: z };
    zeichnen();
    if (v.begrenzt) d.fuss.appendChild(el('p', 'chart-hinweis', 'Für diese Kryptowährung gibt es hier nur den Verlauf des letzten Jahres.'));
  }

  function kopfZeigen(info) {
    d.kopf.innerHTML = '';
    var t = el('div', 'chart-titel');
    t.appendChild(el('span', 'marke', aktie.art === 'waehrung' ? aktie.s : aktie.art === 'krypto' ? String(aktie.sym || aktie.n).toUpperCase().slice(0, 4) : aktie.s.split('.')[0].slice(0, 4)));
    var n = el('div');
    n.appendChild(el('h2', null, aktie.n || aktie.s));
    n.appendChild(el('small', null, aktie.art === 'waehrung'
      ? '1 ' + (aktie.basis || 'EUR') + ' in ' + aktie.s + ' · EZB-Referenzkurse, werktäglich'
      : (aktie.art === 'krypto' ? (aktie.sym || '') + ' · Krypto' : aktie.s) + (daten && daten.waehrung ? ' · Kurse in ' + daten.waehrung : '')));
    t.appendChild(n);
    d.kopf.appendChild(t);
    if (!info) return;
    var r = el('div', 'chart-preis');
    r.appendChild(el('b', null, D.preis(info.letzter) + ' ' + info.w));
    var ch = el('span', 'ch ' + chKlasse(info.ch), prozent(info.ch) + ' · ' + (zeitraum === 'seit' ? 'seit Kauf' : ZEITRAEUME.filter(function (z) { return z.id === zeitraum; })[0].lang));
    r.appendChild(ch);
    d.kopf.appendChild(r);
  }

  function zeitText(ms, z) {
    var dt = new Date(ms);
    if (z === '1d') return dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    if (z === '5d') return dt.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' + dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    if (z === '1mo' || z === '6mo' || z === '1y') return dt.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
    return dt.toLocaleDateString('de-DE', { month: 'short', year: 'numeric' });
  }

  function zeichnen() {
    var p = daten.punkte, w = daten.waehrung;
    var erster = p[0][1], letzter = p[p.length - 1][1];
    var info = { letzter: letzter, w: w, ch: (letzter - erster) / erster * 100 };
    kopfZeigen(info);
    var steigt = letzter >= erster;
    var farbe = steigt ? '#3ee08f' : '#ff5c7a';

    var B = Math.max(280, d.flaeche.clientWidth || 640), H = Math.round(Math.min(340, Math.max(220, B * 0.45)));
    var L = 8, R = 64, O = 14, U = 28;
    var werte = p.map(function (x) { return x[1]; });
    var ek = isFinite(aktie.ek) && aktie.ek > 0 && (!aktie.ekW || !w || aktie.ekW === w) ? aktie.ek : null;
    var vonEk = isFinite(aktie.vonEk) && aktie.vonEk > 0 && (!aktie.vonEkW || !w || aktie.vonEkW === w) ? aktie.vonEk : null;
    var min = Math.min.apply(null, werte.concat(ek ? [ek] : [], vonEk ? [vonEk] : []));
    var max = Math.max.apply(null, werte.concat(ek ? [ek] : [], vonEk ? [vonEk] : []));
    if (max - min < max * 0.002) { max *= 1.001; min *= 0.999; }
    var pad = (max - min) * 0.08; min -= pad; max += pad;
    var t0 = p[0][0], t1 = p[p.length - 1][0];
    // gleichmäßig nach Index statt Zeit (Handelspausen/Wochenenden ohne Lücken)
    var x = function (i) { return L + (B - L - R) * (p.length === 1 ? 0 : i / (p.length - 1)); };
    var y = function (v) { return O + (H - O - U) * (1 - (v - min) / (max - min)); };
    var indexVon = function (ms) { var best = 0; for (var i = 0; i < p.length; i++) if (p[i][0] <= ms) best = i; return best; };

    var NS = 'http://www.w3.org/2000/svg';
    function s(tag, attr) { var e = document.createElementNS(NS, tag); for (var k in attr) e.setAttribute(k, attr[k]); return e; }
    var svg = s('svg', { width: B, height: H, viewBox: '0 0 ' + B + ' ' + H, role: 'img', 'aria-label': 'Kursverlauf ' + (aktie.n || aktie.s) + ', ' + prozent(info.ch) });
    var defs = s('defs', {});
    var gid = 'cv' + Math.random().toString(36).slice(2, 7);
    var grad = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.appendChild(s('stop', { offset: '0', 'stop-color': farbe, 'stop-opacity': '0.32' }));
    grad.appendChild(s('stop', { offset: '1', 'stop-color': farbe, 'stop-opacity': '0' }));
    defs.appendChild(grad); svg.appendChild(defs);

    // Gitter + Preisachse
    for (var g = 0; g <= 4; g++) {
      var v = min + (max - min) * g / 4, yy = y(v);
      svg.appendChild(s('line', { x1: L, x2: B - R, y1: yy, y2: yy, class: 'chart-gitter' }));
      var tx = s('text', { x: B - R + 8, y: yy + 4, class: 'chart-achse' }); tx.textContent = D.preis(v); svg.appendChild(tx);
    }
    // Zeitachse
    var n = Math.min(B < 460 ? 3 : 5, p.length);
    for (var k = 0; k < n; k++) {
      var i = Math.round(k * (p.length - 1) / Math.max(1, n - 1));
      var tt = s('text', { x: x(i), y: H - 8, class: 'chart-achse', 'text-anchor': k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle' });
      tt.textContent = zeitText(p[i][0], daten.z); svg.appendChild(tt);
    }
    // Fläche + Linie
    var pfad = p.map(function (q, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q[1]).toFixed(1); }).join(' ');
    svg.appendChild(s('path', { d: pfad + ' L' + x(p.length - 1).toFixed(1) + ' ' + (H - U) + ' L' + x(0) + ' ' + (H - U) + ' Z', fill: 'url(#' + gid + ')' }));
    svg.appendChild(s('path', { d: pfad, fill: 'none', stroke: farbe, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'chart-linie' }));

    // Einstandskurse
    function einstandLinie(wert, seit, klasse, text) {
      var yy = y(wert);
      svg.appendChild(s('line', { x1: L, x2: B - R, y1: yy, y2: yy, class: 'chart-ek ' + klasse }));
      var lab = s('text', { x: L + 4, y: yy - 5, class: 'chart-ek-text ' + klasse }); lab.textContent = text + ' ' + D.preis(wert); svg.appendChild(lab);
      var ms = Date.parse(String(seit || '').slice(0, 10) + 'T12:00:00');
      if (isFinite(ms) && ms >= t0 && ms <= t1) {
        var xi = x(indexVon(ms));
        svg.appendChild(s('line', { x1: xi, x2: xi, y1: O, y2: H - U, class: 'chart-seit ' + klasse }));
        svg.appendChild(s('circle', { cx: xi, cy: yy, r: 4.5, class: 'chart-seit-punkt ' + klasse }));
      }
    }
    if (vonEk) einstandLinie(vonEk, aktie.vonSeit, 'von', 'Kaufkurs ' + (aktie.vonName || 'Original'));
    if (ek) einstandLinie(ek, aktie.seit, 'eigen', aktie.einstandText || 'Dein Kaufkurs');

    // Fadenkreuz
    var kreuz = s('line', { y1: O, y2: H - U, class: 'chart-kreuz', visibility: 'hidden' });
    var punkt = s('circle', { r: 5, fill: farbe, stroke: '#0a0d13', 'stroke-width': 2, visibility: 'hidden' });
    svg.appendChild(kreuz); svg.appendChild(punkt);
    var tip = el('div', 'chart-tip'); tip.hidden = true;
    function zeige(clientX) {
      var b = svg.getBoundingClientRect();
      var rel = (clientX - b.left - L) / (B - L - R);
      var i = Math.max(0, Math.min(p.length - 1, Math.round(rel * (p.length - 1))));
      var xi = x(i), yi = y(p[i][1]);
      kreuz.setAttribute('x1', xi); kreuz.setAttribute('x2', xi); kreuz.setAttribute('visibility', 'visible');
      punkt.setAttribute('cx', xi); punkt.setAttribute('cy', yi); punkt.setAttribute('visibility', 'visible');
      var dt = new Date(p[i][0]);
      var wann = daten.z === '1d' || daten.z === '5d'
        ? dt.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + dt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
        : dt.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
      tip.innerHTML = '';
      tip.appendChild(el('b', null, D.preis(p[i][1]) + ' ' + w));
      tip.appendChild(el('span', null, wann));
      var chE = (p[i][1] - erster) / erster * 100;
      tip.appendChild(el('span', 'ch ' + chKlasse(chE), prozent(chE) + ' ab Beginn'));
      tip.hidden = false;
      var links = xi + 14 + 150 > B ? xi - 14 - tip.offsetWidth : xi + 14;
      tip.style.left = Math.max(0, links) + 'px'; tip.style.top = Math.max(0, yi - 30) + 'px';
    }
    function weg() { kreuz.setAttribute('visibility', 'hidden'); punkt.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    svg.addEventListener('pointermove', function (e) { zeige(e.clientX); });
    svg.addEventListener('pointerdown', function (e) { zeige(e.clientX); });
    svg.addEventListener('pointerleave', weg);

    d.flaeche.innerHTML = '';
    d.flaeche.appendChild(svg);
    d.flaeche.appendChild(tip);

    // Kennzahlen
    d.fuss.innerHTML = '';
    function kz(titel, wert, kl) { var b = el('div', 'chart-kz'); b.appendChild(el('span', null, titel)); b.appendChild(el('b', kl || null, wert)); d.fuss.appendChild(b); }
    kz('Tief', D.preis(Math.min.apply(null, werte)) + ' ' + w);
    kz('Hoch', D.preis(Math.max.apply(null, werte)) + ' ' + w);
    if (ek) {
      var c1 = seitEinstand(letzter, ek);
      kz((aktie.einstandText || 'Dein Kaufkurs') + (aktie.seit ? ' · ' + haltedauer(aktie.seit) : ''), D.preis(ek) + ' ' + w + ' (' + prozent(c1) + ')', 'ch ' + chKlasse(c1));
    }
    if (vonEk) {
      var c2 = seitEinstand(letzter, vonEk);
      kz('Kaufkurs ' + (aktie.vonName || 'Original') + (aktie.vonSeit ? ' · ' + haltedauer(aktie.vonSeit) : ''), D.preis(vonEk) + ' ' + w + ' (' + prozent(c2) + ')', 'ch ' + chKlasse(c2));
    }
  }

  async function chart(a) {
    if (!d) bauen();
    aktie = a;
    if (zeitraum === 'seit' && (!a.seit || a.art === 'waehrung')) zeitraum = '1y';
    if (a.art === 'waehrung' && zeitraum === '1d') zeitraum = '1y';
    daten = null;
    kopfZeigen(null);
    zeitKnoepfe();
    d.fuss.innerHTML = '';
    if (!a.s) a.s = a.id || a.sym || '';
    d.box.setAttribute('aria-label', 'Kursverlauf ' + (a.n || a.s));
    d.auf('.chart-zeit[aria-selected="true"]');
    await laden();
  }

  return { preise: preise, verlauf: verlauf, preiseKrypto: preiseKrypto, verlaufKrypto: verlaufKrypto, chart: chart, haltedauer: haltedauer, datum: datum, heute: heute, tageSeit: tageSeit,
           seitEinstand: seitEinstand, prozent: prozent, chKlasse: chKlasse, ZEITRAEUME: ZEITRAEUME };
})();
