/* =====================================================================
   Synthora – Bausteine für persönliche Module (Finanzen, Wetter, …)
   * suchfeld(): Eingabefeld mit Vorschlagsliste (Tastatur + Maus)
   * seite():    Bearbeiten-Knopf, Gast-Hinweis, Speichern-Status
   ===================================================================== */
window.SynthoraModul = (function () {
  'use strict';
  var D = window.SynthoraDaten;

  /* opts: { platzhalter, suche: async q -> [{titel, sub, rechts, wert}], waehle: wert -> void, mindestens }
     Liefert das Element, das in die Seite eingehängt wird. */
  function suchfeld(opts) {
    var box = document.createElement('div');
    box.className = 'modul-suche';
    var inp = document.createElement('input');
    inp.type = 'search'; inp.placeholder = opts.platzhalter || 'Suchen …';
    inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('aria-label', opts.platzhalter || 'Suchen');
    var liste = document.createElement('ul');
    liste.className = 'modul-vorschlaege'; liste.hidden = true;
    box.appendChild(inp); box.appendChild(liste);

    var treffer = [], aktiv = 0, nr = 0;

    function zeige(info) {
      liste.innerHTML = '';
      if (info) {
        var li = document.createElement('li'); li.className = 'info'; li.textContent = info;
        liste.appendChild(li); liste.hidden = false; return;
      }
      if (!treffer.length) { liste.hidden = true; return; }
      treffer.forEach(function (t, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button'; b.className = i === aktiv ? 'aktiv' : '';
        var n = document.createElement('span'); n.className = 't'; n.textContent = t.titel;
        b.appendChild(n);
        if (t.sub) { var s = document.createElement('small'); s.textContent = t.sub; b.appendChild(s); }
        if (t.rechts) { var r = document.createElement('em'); r.textContent = t.rechts; b.appendChild(r); }
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Fokus behalten
        b.addEventListener('click', function () { waehle(i); });
        li.appendChild(b); liste.appendChild(li);
      });
      liste.hidden = false;
    }
    function waehle(i) {
      var t = treffer[i]; if (!t) return;
      inp.value = ''; treffer = []; zeige();
      opts.waehle(t.wert);
      inp.focus();
    }
    var suchen = D.entprellen(async function () {
      var q = inp.value.trim();
      var meinNr = ++nr;
      if (q.length < (opts.mindestens || 2)) { treffer = []; zeige(); return; }
      zeige('Suche …');
      var r = [];
      try { r = await opts.suche(q); } catch (e) { r = null; }
      if (meinNr !== nr) return;                 // veraltete Antwort
      if (r === null) { treffer = []; zeige('Suche gerade nicht erreichbar.'); return; }
      treffer = r.slice(0, 8); aktiv = 0;
      zeige(treffer.length ? null : (opts.keinTreffer ? opts.keinTreffer(q) : 'Nichts gefunden.'));
    }, 300);

    inp.addEventListener('input', suchen);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!treffer.length) return;
        e.preventDefault();
        aktiv = (aktiv + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length;
        zeige();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (treffer.length) waehle(aktiv);
        else if (opts.direkt && inp.value.trim()) { var v = inp.value.trim(); inp.value = ''; zeige(); opts.direkt(v); }
      } else if (e.key === 'Escape') { treffer = []; zeige(); }
    });
    inp.addEventListener('blur', function () { setTimeout(function () { liste.hidden = true; }, 150); });
    inp.addEventListener('focus', function () { if (treffer.length) zeige(); });
    box.fokus = function () { inp.focus(); };
    return box;
  }

  /* Seite mit Bearbeiten-Modus.
     opts: { onModus(bearbeiten:boolean), standardText } -> { angemeldet, status(text), bearbeiten } */
  function seite(opts) {
    var knopf = document.getElementById('bearbeitenKnopf');
    var gast = document.getElementById('gastHinweis');
    var status = document.getElementById('speicherStatus');
    var api = { angemeldet: false, bearbeiten: false };
    var statusTimer;
    api.status = function (t, fehler) {
      status.textContent = t || '';
      status.classList.toggle('fehler', !!fehler);
      clearTimeout(statusTimer);
      if (t && !fehler && /✓/.test(t)) statusTimer = setTimeout(function () { status.textContent = ''; }, 2200);
    };
    api.setzeAngemeldet = function (ja) {
      api.angemeldet = ja;
      knopf.hidden = !ja;
      gast.hidden = ja;
    };
    knopf.addEventListener('click', function () {
      api.bearbeiten = !api.bearbeiten;
      document.body.classList.toggle('bearbeiten', api.bearbeiten);
      knopf.textContent = api.bearbeiten ? '✓ Fertig' : '✎ Bearbeiten';
      knopf.setAttribute('aria-pressed', String(api.bearbeiten));
      opts.onModus(api.bearbeiten);
    });
    return api;
  }

  /* Entfernen-/Verschieben-Knöpfe für eine Zeile */
  function zeilenWerkzeuge(index, laenge, aktion) {
    var w = document.createElement('span');
    w.className = 'zeile-werkzeuge';
    function k(txt, label, fn, aus) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', label); b.title = label;
      b.disabled = !!aus;
      b.addEventListener('click', fn);
      w.appendChild(b);
    }
    k('▲', 'nach oben', function () { aktion('hoch', index); }, index === 0);
    k('▼', 'nach unten', function () { aktion('runter', index); }, index === laenge - 1);
    k('×', 'entfernen', function () { aktion('weg', index); });
    w.lastChild.className = 'weg';
    return w;
  }

  function verschiebe(liste, aktion, i) {
    var l = liste.slice();
    if (aktion === 'weg') l.splice(i, 1);
    else if (aktion === 'hoch' && i > 0) l.splice(i - 1, 0, l.splice(i, 1)[0]);
    else if (aktion === 'runter' && i < l.length - 1) l.splice(i + 1, 0, l.splice(i, 1)[0]);
    return l;
  }

  return { suchfeld: suchfeld, seite: seite, zeilenWerkzeuge: zeilenWerkzeuge, verschiebe: verschiebe };
})();
