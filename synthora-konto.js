/* =====================================================================
   Synthora – Benutzerkonten (Supabase Auth)
   ---------------------------------------------------------------------
   * Registrieren / Anmelden nur mit Name + Passwort
     (intern wird daraus eine Schein-E-Mail, weil Supabase eine verlangt)
   * Profil-Menü, Abmelden, persönliche Begrüßung
   * Dashboard anpassen: Kacheln ein-/ausblenden und sortieren,
     gespeichert im eigenen Profil (Tabelle "profile", siehe supabase-konten.sql)
   ===================================================================== */

/* ===================== EINSTELLUNGEN ===================== */
var SYNTHORA_SUPABASE = {
  url: 'https://bxykblyoxlvetpsiapfm.supabase.co',
  // öffentlicher "publishable" Key – darf in der Webseite stehen (NIE den secret Key eintragen!)
  key: 'sb_publishable_v-gyCqQlNhi1z8Mln3HsQw_fWphLNKw',
  // Aus "Name" wird intern  name@<nutzerDomain>. Es werden nie Mails verschickt.
  // Falls Supabase beim Registrieren "Email address is invalid" meldet,
  // hier eine andere existierende Domain eintragen.
  nutzerDomain: 'denik-coder.github.io'
};
/* ========================================================= */

(function () {
  'use strict';

  // Hilfsfunktionen aus synthora.js – mit einfachem Ersatz, falls eine ältere
  // (zwischengespeicherte) synthora.js geladen wurde. So bleiben die Knöpfe immer bedienbar.
  var S = window.Synthora || {};
  if (!S.oeffne) S.oeffne = function (d, sel) {
    d.classList.add('offen'); d.setAttribute('aria-hidden', 'false');
    var f = sel && d.querySelector(sel); if (f) setTimeout(function () { f.focus(); }, 60);
  };
  if (!S.schliesse) S.schliesse = function (d) { d.classList.remove('offen'); d.setAttribute('aria-hidden', 'true'); };
  if (!S.wechsle) S.wechsle = function (url) { window.location.href = url; };
  if (!window.Synthora) {          // alte synthora.js: Schließen-Knöpfe selbst verdrahten
    ['kontoDialog', 'anpassenDialog'].forEach(function (id) {
      var d = document.getElementById(id);
      if (!d) return;
      d.addEventListener('click', function (e) { if (e.target === d) S.schliesse(d); });
      var zu = d.querySelector('.dialog-zu');
      if (zu) zu.addEventListener('click', function () { S.schliesse(d); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') document.querySelectorAll('#kontoDialog.offen, #anpassenDialog.offen').forEach(S.schliesse);
    });
  }
  var $ = function (id) { return document.getElementById(id); };
  var NAME_MUSTER = /^[A-Za-z0-9ÄÖÜäöüß._-]{3,20}$/;
  var CACHE_NAME = 'synthora-name', CACHE_EINST = 'synthora-einstellungen', GAST = 'synthora-gast';

  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function schreib(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  // "Als Gast fortfahren" gilt für diesen Besuch (Tab). Beim nächsten Besuch kommt das Login-Fenster wieder.
  function istGast() { try { return sessionStorage.getItem(GAST) === '1'; } catch (e) { return false; } }
  function merkeGast() { try { sessionStorage.setItem(GAST, '1'); } catch (e) {} }
  try { localStorage.removeItem('synthora-willkommen-gesehen'); } catch (e) {}   // alter Merker

  /* ---------- Elemente ---------- */
  var pKnopf = $('profilKnopf'), pName = $('profilName'), pMenue = $('profilMenue'), pMenueName = $('profilMenueName');
  var kDialog = $('kontoDialog'), kForm = $('kontoForm'), kName = $('kontoName'), kPw = $('kontoPw'), kPw2 = $('kontoPw2');
  var kFehler = $('kontoFehler'), kSenden = $('kontoSenden'), feldPw2 = $('feldPw2'), kRegeln = $('kontoRegeln');
  var reiterLogin = $('reiterLogin'), reiterNeu = $('reiterNeu');
  var aDialog = $('anpassenDialog'), aListe = $('anpassenListe'), aStatus = $('anpassenStatus');
  var kachelBox = document.querySelector('.kacheln');

  var client = null, nutzer = null, profil = null, modus = 'login';

  /* ---------- Kacheln ---------- */
  var STANDARD = [].map.call(kachelBox.querySelectorAll('.kachel[data-id]'), function (k) { return k.getAttribute('data-id'); });
  function kachel(id) { return kachelBox.querySelector('.kachel[data-id="' + id + '"]'); }

  function sauber(k) {           // ungültige / veraltete Einträge aussortieren
    k = k || {};
    var reihe = (k.reihenfolge || []).filter(function (id) { return STANDARD.indexOf(id) >= 0; });
    STANDARD.forEach(function (id) { if (reihe.indexOf(id) < 0) reihe.push(id); });   // neue Kacheln hinten anhängen
    var aus = (k.aus || []).filter(function (id) { return STANDARD.indexOf(id) >= 0; });
    return { reihenfolge: reihe, aus: aus };
  }

  function anwenden(k) {
    k = sauber(k);
    k.reihenfolge.forEach(function (id) { var el = kachel(id); if (el) kachelBox.appendChild(el); });
    var sichtbar = 0;
    STANDARD.forEach(function (id) {
      var weg = k.aus.indexOf(id) >= 0;
      kachel(id).hidden = weg;
      if (!weg) sichtbar++;
    });
    $('kachelnLeer').hidden = sichtbar > 0;
  }

  /* ---------- Wassertropfen ---------- */
  var T = window.SynthoraTropfen;
  function tropfenAnwenden(t) { if (T) T.setze(t || T.standard()); }

  /* gespeicherten Stand sofort anwenden -> kein Springen beim Laden */
  var cacheEinst = null;
  try { cacheEinst = JSON.parse(lies(CACHE_EINST) || 'null'); } catch (e) {}
  if (cacheEinst && lies(CACHE_NAME)) { anwenden(cacheEinst.kacheln); tropfenAnwenden(cacheEinst.tropfen); }

  /* ---------- Anzeige je nach Login-Zustand ---------- */
  function zeigeAngemeldet(name) {
    pName.textContent = name;
    pMenueName.textContent = name;
    pKnopf.classList.add('angemeldet');
    pKnopf.setAttribute('aria-label', 'Profil von ' + name);
    $('anpassenKnopf2').hidden = false;
    if (S.gruss) S.gruss(name);
  }
  function zeigeAbgemeldet() {
    pName.textContent = 'Anmelden';
    pKnopf.classList.remove('angemeldet');
    pKnopf.removeAttribute('aria-label');
    pMenue.hidden = true;
    $('anpassenKnopf2').hidden = true;
    if (S.gruss) S.gruss(null);
    anwenden(null);
    tropfenAnwenden(null);
  }
  if (lies(CACHE_NAME)) zeigeAngemeldet(lies(CACHE_NAME)); else zeigeAbgemeldet();

  /* ---------- Profil-Knopf / Menü ---------- */
  function menueZu() { pMenue.hidden = true; pKnopf.setAttribute('aria-expanded', 'false'); }
  pKnopf.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!pKnopf.classList.contains('angemeldet')) { kontoDialogAuf('login'); return; }
    pMenue.hidden = !pMenue.hidden;
    pKnopf.setAttribute('aria-expanded', String(!pMenue.hidden));
  });
  document.addEventListener('click', function (e) { if (!pMenue.hidden && !e.target.closest('.profil')) menueZu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menueZu(); });

  $('abmeldenKnopf').addEventListener('click', async function () {
    menueZu();
    if (client) { try { await client.auth.signOut(); } catch (e) {} }
    abgemeldet();
  });
  $('anpassenKnopf').addEventListener('click', function () { menueZu(); anpassenAuf(); });
  $('anpassenKnopf2').addEventListener('click', anpassenAuf);

  /* ---------- Anmelde-Dialog ---------- */
  function setzeModus(m) {
    modus = m;
    var neu = m === 'neu';
    reiterLogin.setAttribute('aria-selected', String(!neu));
    reiterNeu.setAttribute('aria-selected', String(neu));
    feldPw2.hidden = !neu;
    kRegeln.hidden = !neu;
    kPw.setAttribute('autocomplete', neu ? 'new-password' : 'current-password');
    kSenden.textContent = neu ? 'Konto erstellen' : 'Anmelden';
    fehler('');
  }
  reiterLogin.addEventListener('click', function () { setzeModus('login'); kName.focus(); });
  reiterNeu.addEventListener('click', function () { setzeModus('neu'); kName.focus(); });

  kDialog.querySelector('.pw-zeigen').addEventListener('click', function () {
    var zeigen = kPw.type === 'password';
    kPw.type = kPw2.type = zeigen ? 'text' : 'password';
    this.setAttribute('aria-label', zeigen ? 'Passwort verbergen' : 'Passwort anzeigen');
    this.setAttribute('aria-pressed', String(zeigen));
    this.classList.toggle('an', zeigen);
  });

  function fehler(text) { kFehler.textContent = text; kFehler.hidden = !text; }
  kForm.addEventListener('input', function () { if (client) fehler(''); });
  $('gastKnopf').addEventListener('click', function () { merkeGast(); S.schliesse(kDialog); });

  function kontoDialogAuf(m) {
    setzeModus(m || 'login');
    if (!client) {
      fehler('Konten sind noch nicht eingerichtet. Trage in synthora-konto.js die Supabase-URL und den Schlüssel ein (Anleitung: supabase-konten.sql).');
      kSenden.disabled = true;
    }
    S.oeffne(kDialog, '#kontoName');
  }

  function mailVon(name) {
    var n = name.trim().toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/\./g, '_');
    return n + '@' + SYNTHORA_SUPABASE.nutzerDomain;
  }

  function uebersetze(err) {
    var c = (err && (err.code || err.error_code)) || '', m = ((err && err.message) || '').toLowerCase();
    if (c === 'invalid_credentials' || m.indexOf('invalid login') >= 0) return 'Name oder Passwort ist falsch.';
    if (c === 'user_already_exists' || m.indexOf('already registered') >= 0) return 'Dieser Name ist schon vergeben.';
    if (m.indexOf('database error saving new user') >= 0) return 'Dieser Name ist schon vergeben oder nicht erlaubt.';
    if (c === 'weak_password' || m.indexOf('password should') >= 0) return 'Das Passwort ist zu schwach. Nimm mindestens 8 Zeichen, gern mit Zahlen und Sonderzeichen.';
    if (c === 'email_not_confirmed' || m.indexOf('not confirmed') >= 0)
      return 'Konto noch nicht bestätigt. (Admin: In Supabase unter Authentication → Sign In / Providers → User Signups „Confirm email“ ausschalten.)';
    if (c === 'email_address_invalid' || m.indexOf('invalid') >= 0 && m.indexOf('email') >= 0)
      return 'Supabase lehnt die interne Adresse ab. (Admin: in synthora-konto.js eine andere „nutzerDomain“ eintragen.)';
    if (c.indexOf('rate_limit') >= 0 || m.indexOf('rate limit') >= 0) return 'Zu viele Versuche. Bitte warte kurz und probiere es dann noch einmal.';
    if (c === 'signup_disabled' || c === 'email_provider_disabled' || m.indexOf('signups are disabled') >= 0 || m.indexOf('signups not allowed') >= 0)
      return 'Registrieren ist gerade nicht möglich. (Admin: In Supabase unter Authentication → Sign In / Providers „Allow new users to sign up“ und bei „Email“ den Schalter „Enable Email provider“ einschalten.)';
    if (m.indexOf('fetch') >= 0 || m.indexOf('network') >= 0) return 'Keine Verbindung zum Server. Bist du online?';
    return 'Das hat nicht geklappt: ' + ((err && err.message) || 'unbekannter Fehler');
  }

  kForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (!client) return;
    var name = kName.value.trim(), pw = kPw.value;
    if (!NAME_MUSTER.test(name)) { fehler('Der Name braucht 3–20 Zeichen: Buchstaben, Zahlen, Punkt, Unterstrich oder Bindestrich.'); kName.focus(); return; }
    if (pw.length < 8) { fehler('Das Passwort braucht mindestens 8 Zeichen.'); kPw.focus(); return; }
    if (modus === 'neu' && pw !== kPw2.value) { fehler('Die beiden Passwörter stimmen nicht überein.'); kPw2.focus(); return; }

    fehler('');
    kSenden.disabled = true;
    var alt = kSenden.textContent;
    kSenden.textContent = modus === 'neu' ? 'Konto wird erstellt …' : 'Anmelden …';
    try {
      var r = modus === 'neu'
        ? await client.auth.signUp({ email: mailVon(name), password: pw, options: { data: { name: name } } })
        : await client.auth.signInWithPassword({ email: mailVon(name), password: pw });
      if (r.error) { fehler(uebersetze(r.error)); return; }
      if (!r.data || !r.data.session) {
        fehler('Konto erstellt, aber noch nicht aktiv. (Admin: In Supabase unter Authentication → Sign In / Providers → User Signups „Confirm email“ ausschalten.)');
        return;
      }
      kForm.reset();
      S.schliesse(kDialog);
      if (S.spielen) S.spielen();
      await angemeldet(r.data.session.user);
    } catch (err) {
      fehler(uebersetze(err));
    } finally {
      kSenden.disabled = false;
      kSenden.textContent = alt;
    }
  });

  /* ---------- Sitzung ---------- */
  async function angemeldet(user) {
    nutzer = user;
    var name = (user.user_metadata && user.user_metadata.name) || user.email.split('@')[0];
    zeigeAngemeldet(name);
    schreib(CACHE_NAME, name);
    try {
      var r = await client.from('profile').select('name, einstellungen').eq('id', user.id).single();
      if (r.error) throw r.error;
      profil = r.data;
      profil.einstellungen = profil.einstellungen || {};
      zeigeAngemeldet(profil.name);
      schreib(CACHE_NAME, profil.name);
      schreib(CACHE_EINST, JSON.stringify(profil.einstellungen));
      anwenden(profil.einstellungen.kacheln);
      tropfenAnwenden(profil.einstellungen.tropfen);
    } catch (e) {
      console.warn('Profil konnte nicht geladen werden:', e);
      profil = { name: name, einstellungen: cacheEinst || {} };
    }
  }
  function abgemeldet() {
    nutzer = null; profil = null;
    schreib(CACHE_NAME, null); schreib(CACHE_EINST, null);
    zeigeAbgemeldet();
  }

  /* ---------- Dashboard anpassen ---------- */
  var entwurf = null;

  function titelVon(id) { var h = kachel(id).querySelector('h3'); return h ? h.textContent : id; }

  function listeZeichnen() {
    aListe.innerHTML = '';
    entwurf.reihenfolge.forEach(function (id, i) {
      var an = entwurf.aus.indexOf(id) < 0;
      var li = document.createElement('li');
      li.className = an ? '' : 'aus';

      var schalter = document.createElement('label');
      schalter.className = 'schalter';
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = an; cb.setAttribute('role', 'switch');
      cb.setAttribute('aria-label', titelVon(id) + ' anzeigen');
      cb.addEventListener('change', function () {
        if (cb.checked) entwurf.aus = entwurf.aus.filter(function (x) { return x !== id; });
        else entwurf.aus.push(id);
        aenderung();
      });
      schalter.appendChild(cb);
      schalter.appendChild(document.createElement('i'));

      var t = document.createElement('span');
      t.className = 'anpassen-name'; t.textContent = titelVon(id);

      function pfeil(txt, richtung, label) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pfeil'; b.textContent = txt; b.setAttribute('aria-label', titelVon(id) + ' ' + label);
        var ziel = i + richtung;
        b.disabled = ziel < 0 || ziel >= entwurf.reihenfolge.length;
        b.addEventListener('click', function () {
          var r = entwurf.reihenfolge;
          r.splice(ziel, 0, r.splice(i, 1)[0]);
          aenderung();
          var neu = aListe.children[ziel] && aListe.children[ziel].querySelectorAll('.pfeil')[richtung < 0 ? 0 : 1];
          if (neu && !neu.disabled) neu.focus();
        });
        return b;
      }
      li.appendChild(schalter); li.appendChild(t);
      li.appendChild(pfeil('▲', -1, 'nach oben')); li.appendChild(pfeil('▼', 1, 'nach unten'));
      aListe.appendChild(li);
    });
  }
  function aenderung() { aStatus.textContent = ''; listeZeichnen(); anwenden(entwurf); }   // Live-Vorschau

  function gespeichert() { return sauber(profil && profil.einstellungen && profil.einstellungen.kacheln); }

  /* Regler für die Wassertropfen (Live-Vorschau, gespeichert im Konto) */
  var tEntwurf = null;
  var REGLER = [
    { id: 'tropfenAnzahl', feld: 'anzahl', text: function (v) { return String(v); } },
    { id: 'tropfenTempo', feld: 'tempo', text: prozent },
    { id: 'tropfenGroesse', feld: 'groesse', text: prozent },
    { id: 'tropfenHaeufigkeit', feld: 'haeufigkeit', text: prozent },
    { id: 'tropfenFall', feld: 'fallSichtbar', text: sekunden },
    { id: 'tropfenVerschwimmen', feld: 'verschwimmen', text: sekunden }
  ];
  function sekunden(v) { return v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'; }
  function prozent(v) { return Math.round(v * 100) + ' %'; }
  function tGespeichert() {
    var std = T ? T.standard() : {};
    return Object.assign(std, profil && profil.einstellungen && profil.einstellungen.tropfen);
  }
  function fuellung(inp) {
    var p = (inp.value - inp.min) / (inp.max - inp.min) * 100;
    inp.style.setProperty('--p', p + '%');
  }
  function reglerZeichnen() {
    $('tropfenAn').checked = tEntwurf.an !== false;
    $('tropfenRegler').classList.toggle('aus', tEntwurf.an === false);
    REGLER.forEach(function (r) {
      var inp = $(r.id);
      inp.value = tEntwurf[r.feld];
      $(r.id + 'Wert').textContent = r.text(Number(inp.value));
      fuellung(inp);
    });
  }
  function tAenderung() { aStatus.textContent = ''; if (T) tEntwurf = T.setze(tEntwurf); reglerZeichnen(); }
  REGLER.forEach(function (r) {
    $(r.id).addEventListener('input', function () {
      if (!tEntwurf) return;
      tEntwurf[r.feld] = Number(this.value);
      tAenderung();
    });
  });
  $('tropfenAn').addEventListener('change', function () {
    if (!tEntwurf) return;
    tEntwurf.an = this.checked;
    tAenderung();
  });

  function anpassenAuf() {
    if (!nutzer) { kontoDialogAuf('login'); return; }
    entwurf = gespeichert();
    tEntwurf = tGespeichert();
    aStatus.textContent = '';
    listeZeichnen();
    reglerZeichnen();
    S.oeffne(aDialog, '.anpassen-liste input');
  }
  // Schließen ohne Speichern -> Vorschau verwerfen
  new MutationObserver(function () {
    if (!aDialog.classList.contains('offen') && entwurf) {
      anwenden(gespeichert()); tropfenAnwenden(tGespeichert());
      entwurf = null; tEntwurf = null;
    }
  }).observe(aDialog, { attributes: true, attributeFilter: ['class'] });

  $('anpassenReset').addEventListener('click', function () {
    entwurf = sauber(null); aenderung();
    if (T) { tEntwurf = T.standard(); tAenderung(); }
  });

  $('anpassenSpeichern').addEventListener('click', async function () {
    if (!nutzer || !entwurf) return;
    var knopf = this;
    knopf.disabled = true; aStatus.textContent = 'Speichern …';
    var neu = Object.assign({}, profil.einstellungen, {
      kacheln: { reihenfolge: entwurf.reihenfolge.slice(), aus: entwurf.aus.slice() },
      tropfen: Object.assign({}, tEntwurf)
    });
    try {
      var r = await client.from('profile').update({ einstellungen: neu }).eq('id', nutzer.id).select('einstellungen').single();
      if (r.error) throw r.error;
      profil.einstellungen = r.data.einstellungen;
      schreib(CACHE_EINST, JSON.stringify(profil.einstellungen));
      aStatus.textContent = 'Gespeichert ✓';
      setTimeout(function () { S.schliesse(aDialog); }, 450);
    } catch (e) {
      console.warn(e);
      aStatus.textContent = 'Speichern fehlgeschlagen.';
    } finally {
      knopf.disabled = false;
    }
  });

  /* ---------- Supabase starten ---------- */
  var cfg = SYNTHORA_SUPABASE;
  if (!cfg.url || !cfg.key || !window.supabase || !window.supabase.createClient) {
    if (cfg.url && cfg.key) console.warn('Supabase-Bibliothek nicht geladen.');
    if (lies(CACHE_NAME)) abgemeldet();
    return;
  }
  client = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'synthora-auth' }
  });
  client.auth.getSession().then(function (r) {
    var s = r && r.data && r.data.session;
    if (s) { angemeldet(s.user); return; }
    if (lies(CACHE_NAME)) abgemeldet();
    // Nicht angemeldet: bei jedem neuen Besuch zuerst das Willkommens-Fenster (Anmelden / Registrieren / Gast).
    // Innerhalb desselben Besuchs (Tab) kommt es nicht noch einmal.
    if (!istGast()) {
      merkeGast();      // innerhalb dieses Besuchs nicht erneut aufdrängen (z. B. nach Snake zurück)
      setTimeout(function () { kontoDialogAuf('login'); }, 500);
    }
  });
  client.auth.onAuthStateChange(function (ereignis) {
    if (ereignis === 'SIGNED_OUT') abgemeldet();
  });
})();
