/* =====================================================================
   Synthora – Teilen mit der Community, direkt auf der jeweiligen Seite
   * SynthoraTeilen.oeffne('finanzen' | 'wetter' | 'dashboard', { quelle })
       Finanzen: Währungen / Aktien & ETFs / Krypto einzeln wählbar
       Settings: Dashboard / Orchideen / Regentropfen / Bienen / Wind / Namensstil einzeln wählbar
   * SynthoraTeilen.teileFeld(art, quelle) + inhalt(art, gewaehlt, quelle)
     werden auch vom Teilen-Formular der Community-Seite benutzt.
   ===================================================================== */
window.SynthoraTeilen = (function () {
  'use strict';
  var S = window.SynthoraSitzung, M = window.SynthoraMenue;

  var TEILE = {
    finanzen: [
      { key: 'waehrungen', text: '💱 Währungen', zahl: function (q) { return (q.waehrungen || []).length; } },
      { key: 'aktien', text: '📈 Aktien & ETFs', zahl: function (q) { return (q.aktien || []).length; } },
      { key: 'krypto', text: '🪙 Krypto', zahl: function (q) { return (q.krypto || []).length; } }
    ],
    dashboard: [
      { key: 'kacheln', text: '🧩 Dashboard' },
      { key: 'orchideen', text: '🌸 Orchideen-Farben' },
      { key: 'tropfen', text: '💧 Regentropfen' },
      { key: 'bienen', text: '🐝 Bienen' },
      { key: 'wind', text: '🍃 Wind' },
      { key: 'namensstil', text: '✨ Namensstil' }
    ]
  };
  var NAMEN = { finanzen: 'Finanz-Auswahl', wetter: 'Wetter-Orte', dashboard: 'Settings-Look' };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function kopie(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }

  /* Quelle = was geteilt wird. Ohne Angabe: gespeicherte Einstellungen des Profils */
  function quelleAus(art, profil) {
    var e = (profil && profil.einstellungen) || {};
    if (art === 'finanzen') return e.finanzen || {};
    if (art === 'wetter') return e.wetter || {};
    if (art === 'dashboard') return { kacheln: e.kacheln || null, orchideen: e.orchideen || null, tropfen: e.tropfen || null, bienen: e.bienen || null, wind: e.wind || null, namensstil: (profil && profil.namensstil) || null };
    return {};
  }

  function inhalt(art, gewaehlt, quelle) {
    var q = quelle || {};
    if (art === 'finanzen') {
      var o = { basis: q.basis || 'EUR', teile: gewaehlt.slice() };
      gewaehlt.forEach(function (k) { o[k] = kopie(q[k] || []); });
      // Aktien mit eigenem Einstand (Kurs + seit wann) teilen – übernommene Einstände anderer nicht weitergeben
      if (o.aktien) o.aktien = o.aktien.map(function (a) {
        var x = { s: a.s, n: a.n };
        if (a.ek) { x.ek = a.ek; x.ekW = a.ekW || ''; x.seit = a.seit || null; }
        return x;
      });
      if (o.krypto) o.krypto = o.krypto.map(function (k) {
        var x = { id: k.id, n: k.n, sym: k.sym };
        if (k.ek) { x.ek = k.ek; x.ekW = 'EUR'; x.seit = k.seit || null; }
        return x;
      });
      return o;
    }
    if (art === 'wetter') return { orte: kopie(q.orte || []) };
    if (art === 'dashboard') {
      var d = { teile: gewaehlt.slice() };
      gewaehlt.forEach(function (k) { if (q[k]) d[k] = kopie(q[k]); });
      return d;
    }
    return {};
  }

  /* Ankreuz-Chips für die Teile (Finanzen / Settings) */
  function teileFeld(art, quelle) {
    var liste = TEILE[art];
    var box = el('div', 'teile-feld');
    box.gewaehlt = function () { return liste ? Array.prototype.map.call(box.querySelectorAll('input:checked'), function (c) { return c.value; }) : []; };
    if (!liste) { box.hidden = true; return box; }
    box.appendChild(el('span', 'teile-titel', 'Was genau möchtest du teilen?'));
    var chips = el('div', 'kopie-listen');
    liste.forEach(function (t) {
      var l = el('label', 'kopie-chip');
      var c = document.createElement('input'); c.type = 'checkbox'; c.value = t.key; c.checked = true;
      l.appendChild(c);
      var n = t.zahl && quelle ? t.zahl(quelle) : null;
      l.appendChild(document.createTextNode(' ' + t.text + (n !== null ? ' (' + n + ')' : '')));
      chips.appendChild(l);
    });
    box.appendChild(chips);
    return box;
  }

  /* ---------- Fenster ---------- */
  var d = null;
  function bauen() {
    d = M.dialog({ klasse: 's-teilen', boxKlasse: 'teilen-box' });
    var f = el('form'); f.noValidate = true;
    d.box.appendChild(f);
    d.titel = el('h2', null, 'Mit der Community teilen'); f.appendChild(d.titel);
    f.appendChild(el('p', 'feld-hinweis', 'Geteilte Inhalte sehen alle angemeldeten Mitglieder – als Momentaufnahme deines aktuellen Stands. Du bleibst auf dieser Seite.'));
    d.teileOrt = el('div'); f.appendChild(d.teileOrt);
    var t = el('label', 'feld'); t.appendChild(el('span', null, 'Titel *'));
    d.titelFeld = document.createElement('input'); d.titelFeld.maxLength = 80; d.titelFeld.required = true; t.appendChild(d.titelFeld); f.appendChild(t);
    var b = el('label', 'feld'); b.appendChild(el('span', null, 'Beschreibung'));
    d.beschr = document.createElement('textarea'); d.beschr.rows = 3; d.beschr.maxLength = 500; d.beschr.placeholder = 'optional – z. B. wofür die Auswahl gut ist';
    b.appendChild(d.beschr); f.appendChild(b);
    d.fehler = el('p', 'konto-fehler'); d.fehler.hidden = true; f.appendChild(d.fehler);
    var fuss = el('div', 'dialog-fuss');
    var ab = el('button', 'mini-knopf', 'Abbrechen'); ab.type = 'button'; ab.addEventListener('click', function () { d.zu(); });
    d.senden = el('button', 'knopf knopf--klein', '🌍 Teilen'); d.senden.type = 'submit';
    fuss.appendChild(ab); fuss.appendChild(d.senden); f.appendChild(fuss);
    d.form = f;

    d.fertig = el('div', 'teilen-fertig'); d.fertig.hidden = true;
    d.fertig.appendChild(el('p', 'teilen-haken', '✓'));
    d.fertigText = el('h2', null, 'Geteilt!'); d.fertig.appendChild(d.fertigText);
    d.fertig.appendChild(el('p', 'feld-hinweis', 'Alle angemeldeten Mitglieder können es jetzt in der Community sehen, liken und übernehmen.'));
    var ff = el('div', 'dialog-fuss');
    d.ansehen = el('a', 'mini-knopf', 'In der Community ansehen'); d.ansehen.target = '_self';
    var schl = el('button', 'knopf knopf--klein', 'Fertig'); schl.type = 'button'; schl.addEventListener('click', function () { d.zu(); });
    ff.appendChild(d.ansehen); ff.appendChild(schl); d.fertig.appendChild(ff);
    d.box.appendChild(d.fertig);

    f.addEventListener('submit', senden);
  }

  async function oeffne(art, opts) {
    opts = opts || {};
    var s = S && await S.bereit;
    if (!s) { M.meldung('Teilen geht nur mit Konto – bitte anmelden.', true); return; }
    if (!d) bauen();
    d.art = art;
    d.quelle = opts.quelle || quelleAus(art, s.profil);
    d.form.hidden = false; d.fertig.hidden = true;
    d.fehler.hidden = true;
    d.titel.textContent = (art === 'dashboard' ? '⚙️ Settings' : art === 'finanzen' ? '💰 Finanzen' : '🌤️ Wetter-Orte') + ' teilen';
    d.teileOrt.innerHTML = '';
    d.teile = teileFeld(art, d.quelle);
    d.teileOrt.appendChild(d.teile);
    var name = s.profil.name;
    d.titelFeld.value = opts.titel || { finanzen: 'Watchlist von ' + name, wetter: 'Wetter-Orte von ' + name, dashboard: 'Look von ' + name }[art] || '';
    d.beschr.value = '';
    d.auf('input');
  }

  async function senden(e) {
    e.preventDefault();
    var titel = d.titelFeld.value.trim();
    var gew = d.teile.gewaehlt();
    function fehler(t) { d.fehler.textContent = t; d.fehler.hidden = false; }
    d.fehler.hidden = true;
    if (TEILE[d.art] && !gew.length) { fehler('Bitte mindestens einen Teil auswählen.'); return; }
    if (!titel) { fehler('Bitte einen Titel eingeben.'); d.titelFeld.focus(); return; }
    var daten = { art: d.art, titel: titel.slice(0, 80), beschreibung: d.beschr.value.trim().slice(0, 500) || null, inhalt: inhalt(d.art, gew, d.quelle), liste_id: null };
    d.senden.disabled = true;
    try {
      var r = await S.client.from('beitraege').insert(daten).select('id').single();
      if (r.error) throw r.error;
      d.form.hidden = true; d.fertig.hidden = false;
      d.fertigText.textContent = '„' + daten.titel + '“ ist geteilt!';
      d.ansehen.href = 'community.html?b=' + encodeURIComponent(r.data.id);
      setTimeout(function () { d.ansehen.focus(); }, 50);
    } catch (err) {
      console.warn(err);
      var m = (err && err.message) || '';
      fehler(/Maximal|Zu viele/.test(m) ? m : /does not exist|could not find/i.test(m) ? 'Die Community-Tabellen fehlen noch (supabase-community.sql ausführen).' : 'Das hat nicht geklappt. Bitte noch einmal versuchen.');
    } finally { d.senden.disabled = false; }
  }

  return { oeffne: oeffne, teileFeld: teileFeld, inhalt: inhalt, quelleAus: quelleAus, TEILE: TEILE, NAMEN: NAMEN };
})();
