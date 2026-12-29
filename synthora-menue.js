/* =====================================================================
   Synthora – gemeinsames Konto-Menü für ALLE Seiten
   * Klick auf den Namen oben rechts: ⚙️ Settings · 👤 Mein Profil · ↩ Abmelden
     (Settings und Profil öffnen sich direkt auf der aktuellen Seite)
   * Profilbild + grüner Punkt im Namens-Knopf
   * kleine Bausteine für die übrigen Module: dialog(), frage(), meldung()
   Benötigt: synthora-sitzung.js, synthora-daten.js
   ===================================================================== */
window.SynthoraMenue = (function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten;

  /* ---------- Dialoge (eigene Ebene über den Seiten-Dialogen) ---------- */
  var offen = [];
  function dialog(opts) {
    var d = document.createElement('div');
    d.className = 'dialog s-dialog' + (opts.klasse ? ' ' + opts.klasse : '');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-hidden', 'true');
    if (opts.id) d.id = opts.id;
    var box = document.createElement('div');
    box.className = 'dialog-box' + (opts.boxKlasse ? ' ' + opts.boxKlasse : '');
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'dialog-zu'; x.setAttribute('aria-label', 'Schließen'); x.textContent = '×';
    box.appendChild(x);
    d.appendChild(box);
    document.body.appendChild(d);
    var api = { el: d, box: box, offen: false, vorZu: null, nachZu: null, fokusVorher: null };
    api.auf = function (fokus) {
      if (api.offen) return;
      api.offen = true; api.fokusVorher = document.activeElement;
      offen.push(api);
      d.classList.add('offen'); d.setAttribute('aria-hidden', 'false');
      setTimeout(function () { var f = fokus && box.querySelector(fokus); (f || x).focus(); }, 60);
    };
    api.zu = async function (erzwingen) {
      if (!api.offen) return;
      if (!erzwingen && api.vorZu && (await api.vorZu()) === false) return;
      api.offen = false;
      offen = offen.filter(function (o) { return o !== api; });
      d.classList.remove('offen'); d.setAttribute('aria-hidden', 'true');
      if (api.nachZu) api.nachZu();
      if (api.fokusVorher && api.fokusVorher.focus) { try { api.fokusVorher.focus(); } catch (e) {} }
    };
    x.addEventListener('click', function () { api.zu(); });
    d.addEventListener('mousedown', function (e) { if (e.target === d) api.zu(); });
    return api;
  }
  // Escape schließt den obersten eigenen Dialog – vor den Seiten-Handlern (Capture)
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !offen.length) return;
    e.stopPropagation(); e.preventDefault();
    offen[offen.length - 1].zu();
  }, true);

  /* Sicherheitsabfrage */
  var frageD = null;
  function frage(text, ja, nein) {
    if (!frageD) {
      frageD = dialog({ klasse: 's-frage', boxKlasse: 'frage-box' });
      frageD.box.removeChild(frageD.box.querySelector('.dialog-zu'));
      frageD.text = document.createElement('p'); frageD.box.appendChild(frageD.text);
      var f = document.createElement('div'); f.className = 'dialog-fuss';
      frageD.nein = document.createElement('button'); frageD.nein.type = 'button'; frageD.nein.className = 'mini-knopf';
      frageD.ja = document.createElement('button'); frageD.ja.type = 'button'; frageD.ja.className = 'knopf knopf--klein';
      f.appendChild(frageD.nein); f.appendChild(frageD.ja); frageD.box.appendChild(f);
    }
    return new Promise(function (fertig) {
      var ergebnis = false;
      frageD.text.textContent = text;
      frageD.ja.textContent = ja || 'OK';
      frageD.nein.textContent = nein || 'Abbrechen';
      frageD.ja.onclick = function () { ergebnis = true; frageD.zu(); };
      frageD.nein.onclick = function () { frageD.zu(); };
      frageD.nachZu = function () { fertig(ergebnis); };
      frageD.auf();
      setTimeout(function () { frageD.nein.focus(); }, 70);
    });
  }

  /* kurze Meldung unten am Bildschirm */
  var toast = null, toastT;
  function meldung(text, fehler) {
    if (!toast) { toast = document.createElement('div'); toast.className = 's-meldung'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
    toast.textContent = text;
    toast.classList.toggle('fehler', !!fehler);
    toast.classList.add('da');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast.classList.remove('da'); }, fehler ? 5000 : 2800);
  }

  /* ---------- Konto-Knopf + Menü ---------- */
  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var knopf = null, menue = null, menueName = null;

  function menueBauen() {
    var chip = document.getElementById('kontoChip');
    if (chip && chip.tagName === 'A') {
      // Unterseite: Link zur Startseite wird zum Knopf mit Menü (für Gäste bleibt es der Link zum Anmelden)
      var box = document.createElement('div');
      box.className = 'profil kopf-konto';
      chip.parentNode.insertBefore(box, chip);
      box.appendChild(chip);
      chip.setAttribute('aria-haspopup', 'true');
      chip.setAttribute('aria-expanded', 'false');
      menue = document.createElement('div');
      menue.className = 'profil-menue'; menue.hidden = true;
      var p = document.createElement('p'); p.appendChild(document.createTextNode('Angemeldet als '));
      menueName = document.createElement('b'); p.appendChild(menueName); menue.appendChild(p);
      function eintrag(text, art) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.menue = art; menue.appendChild(b); return b;
      }
      eintrag('⚙️ Settings', 'settings');
      eintrag('📱 App', 'app');
      eintrag('👤 Mein Profil', 'profil');
      eintrag('✨ Neuigkeiten', 'neuigkeiten');
      menue.appendChild(document.createElement('hr'));
      var ab = eintrag('↩ Abmelden', 'abmelden'); ab.className = 'abmelden';
      box.appendChild(menue);
      knopf = chip;
      chip.addEventListener('click', function (e) {
        if (!chip.classList.contains('angemeldet')) return;          // Gast -> Startseite (Anmelden)
        e.preventDefault(); e.stopPropagation();
        menue.hidden = !menue.hidden;
        chip.setAttribute('aria-expanded', String(!menue.hidden));
      });
      document.addEventListener('click', function (e) { if (!menue.hidden && !e.target.closest('.kopf-konto')) menueZu(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menueZu(); });
    } else {
      knopf = document.getElementById('profilKnopf');              // Startseite: Menü kommt aus hauptseite.html
      menue = document.getElementById('profilMenue');
    }
    if (!menue) return;
    menue.addEventListener('click', function (e) {
      var b = e.target.closest('[data-menue]'); if (!b) return;
      var art = b.dataset.menue;
      menueZu();
      if (art === 'settings') oeffneSettings();
      else if (art === 'app') oeffneSettings('app');
      else if (art === 'profil') oeffneMeinProfil();
      else if (art === 'abmelden') abmelden();
      else if (art === 'neuigkeiten' && window.SynthoraVersion) window.SynthoraVersion.verlauf();
    });
  }
  function menueZu() {
    if (!menue) return;
    menue.hidden = true;
    if (knopf) knopf.setAttribute('aria-expanded', 'false');
  }
  async function abmelden() {
    try { if (window.SynthoraApp) await window.SynthoraApp.pushAus(); } catch (e) {}      // sonst kämen deine Erinnerungen weiter auf dieses Gerät
    try { if (S && S.client) await S.client.auth.signOut(); } catch (e) {}
    ['synthora-name', 'synthora-einstellungen', 'synthora-avatar'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    location.reload();
  }

  function oeffneSettings(reiter) {
    if (window.SynthoraSettings) window.SynthoraSettings.oeffne(reiter);
  }
  async function oeffneMeinProfil() {
    var s = S && await S.bereit;
    if (s && window.SynthoraProfil) window.SynthoraProfil.oeffne(s.profil.name);
  }

  /* Profilbild im Namens-Knopf (grüner Punkt bleibt davor) */
  function chipAvatar(name, url) {
    if (!knopf) return;
    var alt = knopf.querySelector('.avatar'); if (alt) alt.remove();
    if (!name || !D || !D.avatar) return;
    var a = D.avatar(name, url, 'mini');
    var punkt = knopf.querySelector('.profil-punkt');
    if (punkt && punkt.nextSibling) knopf.insertBefore(a, punkt.nextSibling); else knopf.appendChild(a);
  }
  function aktualisieren(s) {
    if (!knopf) return;
    if (s && s.profil) {
      chipAvatar(s.profil.name, s.profil.avatar_url);
      if (menueName) menueName.textContent = s.profil.name;
    } else chipAvatar(null);
  }

  function start() {
    menueBauen();
    var name = lies('synthora-name');
    if (name) chipAvatar(name, lies('synthora-avatar'));
    if (S) S.bereit.then(aktualisieren);
    document.addEventListener('synthora:sitzung', function (e) { aktualisieren(e.detail); });
    document.addEventListener('synthora:profil', function () { if (S) S.bereit.then(aktualisieren); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { dialog: dialog, frage: frage, meldung: meldung, oeffneSettings: oeffneSettings, oeffneMeinProfil: oeffneMeinProfil, aktualisieren: aktualisieren };
})();
