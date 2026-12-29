/* =====================================================================
   Synthora – Benutzerkonten (Supabase Auth)
   ---------------------------------------------------------------------
   * Registrieren / Anmelden nur mit Name + Passwort
     (intern wird daraus eine Schein-E-Mail, weil Supabase eine verlangt)
   * Profil-Menü, Abmelden, persönliche Begrüßung
   * wendet die gespeicherten Kacheln und Tropfen an – eingestellt werden sie
     in den Settings (synthora-settings.js), die hier die Live-Vorschau nutzen
   ===================================================================== */

/* Zugangsdaten (URL, Key, nutzerDomain) stehen in synthora-sitzung.js */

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
    ['kontoDialog'].forEach(function (id) {
      var d = document.getElementById(id);
      if (!d) return;
      d.addEventListener('click', function (e) { if (e.target === d) S.schliesse(d); });
      var zu = d.querySelector('.dialog-zu');
      if (zu) zu.addEventListener('click', function () { S.schliesse(d); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') document.querySelectorAll('#kontoDialog.offen').forEach(S.schliesse);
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
    kachelBox.hidden = !sichtbar; kachelnDa = sichtbar > 0;
    zeileZeigen();
    var vorab = $('startKacheln'); if (vorab) vorab.remove();        // Vorab-Stil aus synthora-start.js wird nicht mehr gebraucht
  }

  /* ---------- Was auf der Startseite steht (Settings › Dashboard › Anzeige) ----------
     anpassen: Knopf „Anpassen“ · dashboard: Strich mit „Dashboard“ (ohne eigene Wahl: nur wenn Kacheln da sind) · unterzeile */
  var kachelnDa = true, anzeige = {};
  function zeileZeigen() {
    var titel = typeof anzeige.dashboard === 'boolean' ? anzeige.dashboard : kachelnDa;
    var knopf = anzeige.anpassen !== false && pKnopf.classList.contains('angemeldet');
    $('dashboard').querySelector('h2').hidden = !titel;
    $('anpassenKnopf2').hidden = !knopf;
    $('dashboard').hidden = !titel && !knopf;
  }
  function anzeigeAnwenden(a) {
    anzeige = a && typeof a === 'object' ? a : {};
    document.querySelector('main.start .hero p.unter').hidden = anzeige.unterzeile === false;
    zeileZeigen();
  }

  /* ---------- Natur: Wassertropfen, Bienen, Wind ---------- */
  function natur(api, w) { api = window[api]; if (api) api.setze(w || api.standard()); }
  function tropfenAnwenden(t) { natur('SynthoraTropfen', t); }
  function bienenAnwenden(b) { natur('SynthoraBienen', b); }
  function windAnwenden(w) { natur('SynthoraWind', w); }
  function orchideenAnwenden(o) { natur('SynthoraOrchideen', o); }
  function leiterAnwenden(l) { natur('SynthoraLeiter', l); }
  function groesseAnwenden(g) { natur('SynthoraGroesse', g); }
  function naturAnwenden(e) { e = e || {}; groesseAnwenden(e.groesse); orchideenAnwenden(e.orchideen); leiterAnwenden(e.leiter); tropfenAnwenden(e.tropfen); bienenAnwenden(e.bienen); windAnwenden(e.wind); }

  /* gespeicherten Stand sofort anwenden -> kein Springen beim Laden */
  var cacheEinst = null;
  try { cacheEinst = JSON.parse(lies(CACHE_EINST) || 'null'); } catch (e) {}
  if (cacheEinst && lies(CACHE_NAME)) { anzeigeAnwenden(cacheEinst.anzeige); anwenden(cacheEinst.kacheln); naturAnwenden(cacheEinst); }

  /* ---------- Anzeige je nach Login-Zustand ---------- */
  function zeigeAngemeldet(name) {
    pName.textContent = name;
    pMenueName.textContent = name;
    pKnopf.classList.add('angemeldet');
    pKnopf.setAttribute('aria-label', 'Profil von ' + name);
    zeileZeigen();
    if (S.gruss) S.gruss(name);
  }
  function zeigeAbgemeldet() {
    pName.textContent = 'Anmelden';
    pKnopf.classList.remove('angemeldet');
    pKnopf.removeAttribute('aria-label');
    pMenue.hidden = true;
    if (S.gruss) S.gruss(null);
    anzeigeAnwenden(null);
    anwenden(null);
    naturAnwenden(null);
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
    try { if (window.SynthoraApp) await window.SynthoraApp.pushAus(); } catch (e) {}      // sonst kämen deine Erinnerungen weiter auf dieses Gerät
    if (client) { try { await client.auth.signOut(); } catch (e) {} }
    abgemeldet();
  });
  function settingsAuf(reiter) {
    if (!nutzer) { if (!navigator.onLine && lies(CACHE_NAME)) { if (window.SynthoraMenue) window.SynthoraMenue.meldung('Dafür brauchst du kurz Internet.'); return; } kontoDialogAuf('login'); return; }
    if (window.SynthoraSettings) window.SynthoraSettings.oeffne(reiter);
  }
  $('anpassenKnopf2').addEventListener('click', function () { settingsAuf('dashboard'); });
  // Live-Vorschau für die Settings
  window.SynthoraDashboard = { anwenden: anwenden, anzeige: anzeigeAnwenden, tropfen: tropfenAnwenden, bienen: bienenAnwenden, wind: windAnwenden, orchideen: orchideenAnwenden, leiter: leiterAnwenden, groesse: groesseAnwenden };
  document.addEventListener('synthora:profil', function (e) {
    var p = e.detail; if (!p || !p.einstellungen) return;
    if (profil) profil.einstellungen = p.einstellungen;
    schreib(CACHE_EINST, JSON.stringify(p.einstellungen));
    anzeigeAnwenden(p.einstellungen.anzeige); anwenden(p.einstellungen.kacheln); naturAnwenden(p.einstellungen);
  });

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
      fehler('Konten sind noch nicht eingerichtet. Trage in synthora-sitzung.js die Supabase-URL und den Schlüssel ein (Anleitung: supabase-konten.sql).');
      kSenden.disabled = true;
    }
    S.oeffne(kDialog, '#kontoName');
  }

  function mailVon(name) {
    var n = name.trim().toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/\./g, '_');
    return n + '@' + window.SynthoraSitzung.config.nutzerDomain;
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
      return 'Supabase lehnt die interne Adresse ab. (Admin: in synthora-sitzung.js eine andere „nutzerDomain“ eintragen.)';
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
  async function angemeldet(user, beimStart) {
    nutzer = user;
    if (!beimStart && window.SynthoraSitzung) window.SynthoraSitzung.neuLaden();   // Settings, Profil & Co. kennen den neuen Nutzer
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
      anzeigeAnwenden(profil.einstellungen.anzeige);
      anwenden(profil.einstellungen.kacheln);
      naturAnwenden(profil.einstellungen);
    } catch (e) {
      console.warn('Profil konnte nicht geladen werden:', e);
      profil = { name: name, einstellungen: cacheEinst || {} };
    }
  }
  function abgemeldet() {
    var warAngemeldet = !!nutzer;
    nutzer = null; profil = null;
    schreib(CACHE_NAME, null); schreib(CACHE_EINST, null); schreib('synthora-avatar', null);
    if (warAngemeldet && window.SynthoraSitzung) window.SynthoraSitzung.neuLaden();
    zeigeAbgemeldet();
  }

  /* ---------- Supabase starten ---------- */
  client = window.SynthoraSitzung && window.SynthoraSitzung.client;
  if (!client) {
    console.warn('Supabase nicht verfügbar (Bibliothek nicht geladen oder keine Zugangsdaten in synthora-sitzung.js).');
    if (lies(CACHE_NAME)) abgemeldet();
    return;
  }
  client.auth.getSession().then(function (r) {
    var s = r && r.data && r.data.session;
    if (s) { angemeldet(s.user, true); return; }
    // Ohne Internet lässt sich die Anmeldung nur nicht erneuern -> gespeicherten Stand behalten, nicht abmelden
    if (lies(CACHE_NAME) && r && r.error && window.SynthoraSitzung.istNetz(r.error)) {
      window.addEventListener('online', function () { client.auth.getSession().then(function (x) { var y = x && x.data && x.data.session; if (y) angemeldet(y.user); }); }, { once: true });
      return;
    }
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
