/* =====================================================================
   Synthora – Objekte direkt auf der Startseite verschieben
   ---------------------------------------------------------------------
   Wird erst geladen, wenn es in Settings › 📐 Größe eingeschaltet wird.
   Über der Seite liegt dann eine unsichtbare Fläche (nichts wird
   versehentlich angeklickt) mit je einem Rahmen für Überschrift, Würfel
   und Kacheln (nur gemeinsam):
     * ziehen = verschieben, rastet an der Bildschirmmitte und an den
       anderen Objekten ein (Umschalt gedrückt = frei)
     * Punkt an der Ecke = Größe; die anderen Objekte bleiben dabei stehen
     * Pfeiltasten = 1 Pixel (mit Umschalt 10), + und − = Größe
     * Enter / Fertig = speichern, Escape / Abbrechen = wie vorher
   start({ groesse, standard, zeigen(g), fertig(), abbrechen() })
   ===================================================================== */
window.SynthoraVerschieben = (function () {
  'use strict';
  var ZIELE = [
    { id: 'titel', name: 'Überschrift', min: 0.6, max: 1.5, wahl: ['main.start .hero-text'] },
    { id: 'kacheln', name: 'Kacheln', min: 0.6, max: 1.4, wahl: ['main.start .kacheln-titel', 'main.start .kacheln'] },
    { id: 'wuerfel', name: 'Würfel', min: 0.5, max: 1.6, wahl: ['main.start .buehne'], rand: 0.17 }      // der Würfel füllt nur die Mitte seiner Fläche
  ];
  var FANG = 7, OBEN = 84;                    // Einrast-Abstand (px), Höhe der Kopfleiste
  var an = null;

  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; }
  function klemm(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function start(o) {
    if (an) return;
    var g = JSON.parse(JSON.stringify(o.groesse)), haupt = document.querySelector('main.start');
    var flaeche = el('div', 'vm-flaeche'), lx = el('div', 'vm-linie x'), ly = el('div', 'vm-linie y');
    lx.hidden = ly.hidden = true;
    flaeche.setAttribute('role', 'application'); flaeche.setAttribute('aria-label', 'Startseite anordnen');
    var teile = ZIELE.map(function (z) { return Object.assign({}, z, { els: z.wahl.map(function (w) { return document.querySelector(w); }).filter(function (e) { return e && e.offsetParent !== null; }) }); })
      .filter(function (z) { return z.els.length; });

    /* sichtbarer Bereich eines Objekts in Bildschirm-Pixeln */
    function rechteck(z) {
      var l = 1e9, t = 1e9, r = -1e9, b = -1e9;
      z.els.forEach(function (e) { var q = e.getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); });
      var x = (r - l) * (z.rand || 0), y = (b - t) * (z.rand || 0);
      return { l: l + x, t: t + y, r: r - x, b: b - y, x: (l + r) / 2, y: (t + b) / 2 };
    }
    function anwenden() { g = JSON.parse(JSON.stringify(o.zeigen(g))); }
    function breite() { return haupt.getBoundingClientRect().width || 1200; }
    function rahmenSetzen() {
      teile.forEach(function (z) {
        var q = rechteck(z), m = z.rand ? 0 : 10, s = z.rahmen.style;
        s.left = q.l - m + 'px'; s.top = q.t - m + 'px'; s.width = q.r - q.l + 2 * m + 'px'; s.height = q.b - q.t + 2 * m + 'px';
      });
    }
    /* Mitte des Objekts bleibt immer im Fenster – nichts geht verloren */
    function setze(z, startQ, startPos, dx, dy, frei) {
      dx = klemm(startQ.x + dx, 30, innerWidth - 30) - startQ.x;
      dy = klemm(startQ.y + dy, OBEN, innerHeight - 30) - startQ.y;
      var fx = null, fy = null;
      if (!frei) {
        var bx = FANG, by = FANG, ox = dx, oy = dy;
        function pruefX(ziel, eigen) { var a = ziel - (eigen + ox); if (Math.abs(a) < bx) { bx = Math.abs(a); dx = ox + a; fx = ziel; } }
        function pruefY(ziel, eigen) { var a = ziel - (eigen + oy); if (Math.abs(a) < by) { by = Math.abs(a); dy = oy + a; fy = ziel; } }
        pruefX(innerWidth / 2, startQ.x);
        teile.forEach(function (n) {
          if (n === z) return; var q = rechteck(n);
          pruefX(q.l, startQ.l); pruefX(q.x, startQ.x); pruefX(q.r, startQ.r);
          pruefY(q.t, startQ.t); pruefY(q.y, startQ.y); pruefY(q.b, startQ.b);
        });
      }
      lx.hidden = fx === null; ly.hidden = fy === null;
      if (fx !== null) lx.style.left = fx + 'px';
      if (fy !== null) ly.style.top = fy + 'px';
      var w = breite();
      g.pos[z.id] = [startPos[0] + dx / w, startPos[1] + dy / w];
      anwenden(); rahmenSetzen();
    }
    /* Größe ändern: alle Objekte behalten ihre Mitte */
    function skaliere(z, neu) {
      var vorher = teile.map(rechteck);
      g[z.id] = Math.round(klemm(neu, z.min, z.max) * 100) / 100;
      anwenden();
      var w = breite();
      teile.forEach(function (n, i) { var q = rechteck(n); g.pos[n.id][0] += (vorher[i].x - q.x) / w; g.pos[n.id][1] += (vorher[i].y - q.y) / w; });
      anwenden(); rahmenSetzen();
    }

    teile.forEach(function (z) {
      var r = z.rahmen = el('div', 'vm-rahmen'); r.dataset.ziel = z.id; r.tabIndex = 0;
      r.setAttribute('role', 'button'); r.setAttribute('aria-label', z.name + ' verschieben: Pfeiltasten. Größe: Plus und Minus');
      r.appendChild(el('span', 'vm-name', z.name));
      var ecke = el('span', 'vm-ecke'); ecke.title = 'Größe ändern'; r.appendChild(ecke);
      function ziehen(e, ziel, los, bei) {
        if (e.button) return;
        e.preventDefault(); e.stopPropagation(); r.focus({ preventScroll: true });
        ziel.setPointerCapture(e.pointerId); r.classList.add('zieht');
        var fn = los(e);
        function weiter(ev) { fn(ev); }
        function ende() { r.classList.remove('zieht'); lx.hidden = ly.hidden = true; ziel.removeEventListener('pointermove', weiter); ziel.removeEventListener('pointerup', ende); ziel.removeEventListener('pointercancel', ende); }
        ziel.addEventListener('pointermove', weiter); ziel.addEventListener('pointerup', ende); ziel.addEventListener('pointercancel', ende);
      }
      r.addEventListener('pointerdown', function (e) {
        ziehen(e, r, function (a) { var q = rechteck(z), p = g.pos[z.id].slice(); return function (ev) { setze(z, q, p, ev.clientX - a.clientX, ev.clientY - a.clientY, ev.shiftKey); }; });
      });
      ecke.addEventListener('pointerdown', function (e) {
        ziehen(e, ecke, function (a) {
          var q = rechteck(z), s0 = g[z.id], d0 = Math.max(20, Math.hypot(a.clientX - q.x, a.clientY - q.y));
          return function (ev) { skaliere(z, s0 * Math.hypot(ev.clientX - q.x, ev.clientY - q.y) / d0); };
        });
      });
      flaeche.appendChild(r);
    });
    flaeche.appendChild(lx); flaeche.appendChild(ly);

    var leiste = el('div', 'vm-leiste'), p = el('p');
    p.appendChild(el('b', null, '🖱️ Verschieben ist an. ')); p.appendChild(document.createTextNode('Ziehen = Position, Punkt an der Ecke = Größe.'));
    leiste.appendChild(p);
    function knopf(text, klasse, fn) { var b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', fn); leiste.appendChild(b); return b; }
    knopf('↺ Standard', 'mini-knopf', function () { g = JSON.parse(JSON.stringify(Object.assign({}, o.standard, { orchideen: g.orchideen }))); anwenden(); rahmenSetzen(); });
    knopf('Abbrechen', 'mini-knopf', function () { schluss(o.abbrechen); });
    var fertig = knopf('Fertig', 'knopf knopf--voll', function () { schluss(o.fertig); });

    function taste(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schluss(o.abbrechen); return; }
      if (e.key === 'Enter' && !(e.target.closest && e.target.closest('.vm-leiste'))) { e.preventDefault(); schluss(o.fertig); return; }
      var r = document.activeElement, z = teile.filter(function (x) { return x.rahmen === r; })[0];
      if (!z) return;
      var s = e.shiftKey ? 10 : 1, k = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (k) { e.preventDefault(); setze(z, rechteck(z), g.pos[z.id].slice(), k[0], k[1], true); }
      else if (e.key === '+' || e.key === '-') { e.preventDefault(); skaliere(z, g[z.id] + (e.key === '+' ? 0.02 : -0.02)); }
    }
    function schluss(fn) {
      if (!an) return;
      an = null;
      window.removeEventListener('keydown', taste, true); window.removeEventListener('resize', rahmenSetzen); window.removeEventListener('scroll', rahmenSetzen);
      flaeche.remove(); leiste.remove(); document.body.classList.remove('vm-an');
      fn();
    }
    window.addEventListener('keydown', taste, true); window.addEventListener('resize', rahmenSetzen); window.addEventListener('scroll', rahmenSetzen, { passive: true });
    document.body.appendChild(flaeche); document.body.appendChild(leiste); document.body.classList.add('vm-an');
    an = true;
    rahmenSetzen(); fertig.focus({ preventScroll: true });
  }
  return { start: start, aktiv: function () { return !!an; } };
})();
