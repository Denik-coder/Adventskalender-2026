/* =====================================================================
   Synthora – gemeinsame Sitzung (Supabase) für alle Seiten
   ---------------------------------------------------------------------
   * Zugangsdaten an EINER Stelle
   * SynthoraSitzung.bereit      -> Promise: { nutzer, profil } oder null (Gast)
   * SynthoraSitzung.speichern(teil) -> mischt { schluessel: wert } in die
     Einstellungen des eigenen Profils (andere Teile bleiben unberührt)
   * SynthoraSitzung.kontoChip(el) -> zeigt Name bzw. "Anmelden" in der Kopfzeile
   Benötigt vorher: supabase-js (CDN)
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
  var cfg = SYNTHORA_SUPABASE;
  var CACHE_NAME = 'synthora-name', CACHE_EINST = 'synthora-einstellungen';
  function schreib(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  var client = null;
  if (cfg.url && cfg.key && window.supabase && window.supabase.createClient) {
    client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'synthora-auth' }
    });
  }

  /* Liegt es nur am Internet? navigator.onLine allein reicht nicht: bei WLAN ohne Internet steht dort trotzdem „online“ */
  function istNetz(e) { return !navigator.onLine || !!e && (e.name === 'AuthRetryableFetchError' || e.name === 'TypeError' || /failed to fetch|networkerror|load failed|fetch failed/i.test(e.message || '')); }
  async function aktuellerNutzer() {
    if (!client) return null;
    // Bei totem Netz probiert die Bibliothek bis zu 30 s – nach 5 s mit dem gespeicherten Stand weitermachen
    var frage = client.auth.getSession(), zuSpaet = false;
    frage.then(function (x) { if (zuSpaet && x && x.data && x.data.session) window.SynthoraSitzung.neuLaden(); }, function () {});     // kam doch noch an
    var r = await Promise.race([frage, new Promise(function (ok, nein) { setTimeout(function () { zuSpaet = true; nein(new TypeError('Anmeldung nicht erreichbar')); }, navigator.onLine ? 5000 : 800); })]);
    var s = r && r.data && r.data.session;
    if (!s && r && r.error && istNetz(r.error)) throw r.error;        // nur nicht erreichbar, nicht abgemeldet
    return s ? s.user : null;
  }

  async function laden() {
    var nutzer = await aktuellerNutzer();
    if (!nutzer) return null;
    // erweiterte Spalten (Profilbild, Über mich, Namensstil) – fehlen sie noch (SQL nicht ausgeführt), reicht die Grundform
    var r = await client.from('profile').select('name, einstellungen, namensstil, avatar_url, avatar_privat, bio, erstellt').eq('id', nutzer.id).single();
    if (r.error) r = await client.from('profile').select('name, einstellungen').eq('id', nutzer.id).single();
    if (r.error) throw r.error;
    var profil = r.data;
    profil.einstellungen = profil.einstellungen || {};
    schreib(CACHE_NAME, profil.name);
    schreib(CACHE_EINST, JSON.stringify(profil.einstellungen));
    schreib('synthora-avatar', profil.avatar_url || null);
    return { nutzer: nutzer, profil: profil };
  }

  /* Ohne Internet: letzter gespeicherter Stand (nur zum Ansehen), damit Finanzen, Settings & Co. weiter deine Auswahl zeigen */
  function gespeichert() {
    if (!lies(CACHE_NAME)) return null;
    try {
      var a = JSON.parse(lies('synthora-auth') || 'null'); if (!a || !a.user) return null;
      return { nutzer: a.user, offline: true, profil: { name: lies(CACHE_NAME), einstellungen: JSON.parse(lies(CACHE_EINST) || '{}') || {}, avatar_url: lies('synthora-avatar') } };
    } catch (e) { return null; }
  }
  function holen() {
    return laden().catch(function (e) { console.warn('Profil konnte nicht geladen werden:', e); return istNetz(e) ? gespeichert() : null; });
  }
  var bereit = holen();
  // wieder online: echten Stand nachladen
  window.addEventListener('online', function () { bereit.then(function (s) { if (s && s.offline) window.SynthoraSitzung.neuLaden(); }); });

  /* Online-Status: etwa jede Minute "ich bin da" melden, solange die Seite sichtbar ist */
  var puls = null;
  function pulsStarten() {
    if (puls || !client) return;
    function melden() {
      if (document.visibilityState === 'hidden') return;
      bereit.then(function (s) { if (s) client.rpc('ich_bin_da').then(function () {}, function () {}); });
    }
    melden();
    puls = setInterval(melden, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') melden(); });
  }
  bereit.then(function (s) { if (s) pulsStarten(); });

  /* Teil-Einstellungen speichern: zuerst über die Datenbank-Funktion (sicher bei
     mehreren offenen Seiten), sonst lesen-mischen-schreiben als Ausweichweg. */
  async function speichern(teil) {
    var nutzer = await aktuellerNutzer();
    if (!nutzer) throw new Error('nicht angemeldet');
    var r = await client.rpc('einstellungen_mischen', { teil: teil });
    var neu;
    if (!r.error) {
      neu = r.data;
    } else {
      var fehlt = r.error.code === 'PGRST202' || r.error.code === '42883' || /function/i.test(r.error.message || '');
      if (!fehlt) throw r.error;
      var alt = await client.from('profile').select('einstellungen').eq('id', nutzer.id).single();
      if (alt.error) throw alt.error;
      var gemischt = Object.assign({}, alt.data.einstellungen || {}, teil);
      var u = await client.from('profile').update({ einstellungen: gemischt }).eq('id', nutzer.id).select('einstellungen').single();
      if (u.error) throw u.error;
      neu = u.data.einstellungen;
    }
    if (!neu || typeof neu !== 'object') neu = {};
    schreib(CACHE_EINST, JSON.stringify(neu));
    return neu;
  }

  /* Kopfzeilen-Chip für Unterseiten */
  function kontoChip(el) {
    if (!el) return;
    var name = lies(CACHE_NAME);
    function zeige(n) {
      el.classList.toggle('angemeldet', !!n);
      el.querySelector('[data-name]').textContent = n || 'Anmelden';
      el.title = n ? 'Angemeldet als ' + n : 'Zur Startseite und anmelden';
    }
    zeige(name);
    bereit.then(function (s) { zeige(s ? s.profil.name : null); });
  }

  window.SynthoraSitzung = {
    client: client,
    config: cfg,
    bereit: bereit,
    istNetz: istNetz,
    speichern: speichern,
    kontoChip: kontoChip,
    neuLaden: function () {
      bereit = holen();
      window.SynthoraSitzung.bereit = bereit;
      bereit.then(function (s) {
        if (s) pulsStarten();
        try { document.dispatchEvent(new CustomEvent('synthora:sitzung', { detail: s })); } catch (e) {}
      });
      return bereit;
    }
  };
})();
