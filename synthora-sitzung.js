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

  async function aktuellerNutzer() {
    if (!client) return null;
    var r = await client.auth.getSession();
    var s = r && r.data && r.data.session;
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

  var bereit = laden().catch(function (e) {
    console.warn('Profil konnte nicht geladen werden:', e);
    return null;
  });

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
    speichern: speichern,
    kontoChip: kontoChip,
    neuLaden: function () {
      bereit = laden().catch(function () { return null; });
      window.SynthoraSitzung.bereit = bereit;
      bereit.then(function (s) {
        if (s) pulsStarten();
        try { document.dispatchEvent(new CustomEvent('synthora:sitzung', { detail: s })); } catch (e) {}
      });
      return bereit;
    }
  };
})();
