/* =====================================================================
   Synthora – Startseite: gespeicherte Anordnung vor dem ersten Bild
   ---------------------------------------------------------------------
   Läuft als einziges Skript im <head> (winzig, blockiert kaum). Liest die
   zuletzt gespeicherten Einstellungen aus dem Browser und setzt Größen,
   Positionen und ausgeblendete Kacheln. Danach übernehmen synthora-natur.js
   (Größe) und synthora-konto.js (Kacheln) mit dem Stand aus dem Account.
   ===================================================================== */
(function () {
  'use strict';
  var e = null;
  try { if (localStorage.getItem('synthora-name')) e = JSON.parse(localStorage.getItem('synthora-einstellungen') || 'null'); } catch (x) {}
  window.SynthoraStart = { einstellungen: e };
  if (!e) return;
  function zahl(v, a, b, s) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : s; }
  var g = e.groesse, st = document.documentElement.style;
  if (g && typeof g === 'object') {
    st.setProperty('--start-g', zahl(g.inhalt, 0.6, 1.25, 0.88)); st.setProperty('--g-titel', zahl(g.titel, 0.6, 1.5, 1));
    st.setProperty('--g-wuerfel', zahl(g.wuerfel, 0.5, 1.6, 1)); st.setProperty('--g-kacheln', zahl(g.kacheln, 0.6, 1.4, 1));
    ['titel', 'wuerfel', 'kacheln'].forEach(function (k) {
      var p = g.pos && Array.isArray(g.pos[k]) ? g.pos[k] : [0, 0];
      st.setProperty('--p-' + k + '-x', zahl(p[0], -1, 1, 0)); st.setProperty('--p-' + k + '-y', zahl(p[1], -1, 1, 0));
    });
  }
  // Kacheln: bis synthora-konto.js läuft, per Stil ausblenden und sortieren
  var k = e.kacheln, IDS = ['semester', 'finanzen', 'spiele', 'wunsch', 'wetter', 'zukunft'], css = '';
  var a = e.anzeige && typeof e.anzeige === 'object' ? e.anzeige : {}, alleAus = false;
  if (k && typeof k === 'object') {
    var aus = IDS.filter(function (id) { return Array.isArray(k.aus) && k.aus.indexOf(id) >= 0; });
    alleAus = aus.length === IDS.length;
    if (alleAus) css += '.kacheln { display: none !important; }';
    aus.forEach(function (id) { css += '.kacheln .kachel[data-id="' + id + '"] { display: none; }'; });
    if (Array.isArray(k.reihenfolge)) IDS.forEach(function (id) { var i = k.reihenfolge.indexOf(id); css += '.kacheln .kachel[data-id="' + id + '"] { order: ' + (i < 0 ? 99 : i) + '; }'; });
  }
  // „Dashboard“, Knopf „Anpassen“ und Unterzeile (Schalter in den Settings)
  var dash = typeof a.dashboard === 'boolean' ? a.dashboard : !alleAus;
  if (!dash) css += (a.anpassen === false ? '#dashboard' : '#dashboard h2') + ' { display: none !important; }';
  if (a.unterzeile === false) css += 'main.start .hero p.unter { display: none; }';
  if (css) { var s = document.createElement('style'); s.id = 'startKacheln'; s.textContent = css; document.head.appendChild(s); }
})();
