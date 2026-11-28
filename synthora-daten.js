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

  return { direktJson: direktJson, holJson: holJson, cache: cache, uhrzeit: uhrzeit, zahl: zahl, preis: preis, entprellen: entprellen };
})();
