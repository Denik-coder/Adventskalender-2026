/* =====================================================================
   Synthora – Spiel-Rekorde im Account (Snake, Rex)
   ---------------------------------------------------------------------
   * Angemeldet: Rekord liegt in den Einstellungen des eigenen Profils
     (rekordSnake / rekordRex – je Spiel ein eigener Schlüssel, damit sich
     zwei offene Spiele nicht gegenseitig überschreiben) und zusätzlich als
     Kopie im Browser, falls gerade kein Internet da ist.
   * Gast: wie bisher nur im Browser (snake-best / rex-best).
   * Ein Gast-Rekord wird beim Anmelden einmal übernommen, wenn er höher ist –
     aber nur vom ersten Account, damit Rekorde auf einem gemeinsamen Gerät
     nicht zu einem anderen Nutzer wandern.
   Das Spiel stellt vorher window.SpielRekord = { name, wert(), setze(n) } bereit.
   Benötigt vorher: supabase-js, synthora-sitzung.js
   ===================================================================== */
(function () {
  'use strict';
  var spiel = window.SpielRekord, S = window.SynthoraSitzung;
  if (!spiel || !S || !S.client) return;
  var GAST = spiel.name + '-best', VON = GAST + '-von';
  var FELD = 'rekord' + spiel.name.charAt(0).toUpperCase() + spiel.name.slice(1);
  var uid = null, laeuft = false, nochmal = false;

  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function schreib(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function zahl(x) { x = Math.floor(Number(x)); return x > 0 && x < 1e7 ? x : 0; }
  function hinweis(t) { var e = document.getElementById('rekordOrt'); if (e) e.textContent = t; }
  function kopie() { return GAST + ':' + uid; }

  async function nutzerId() {
    var r = await S.client.auth.getSession(), s = r && r.data && r.data.session;
    return s ? s.user.id : null;
  }

  /* Browser und Account abgleichen: der höhere Rekord gewinnt immer */
  async function abgleichen() {
    if (laeuft) { nochmal = true; return; }
    laeuft = true;
    try {
      do {
        nochmal = false;
        if (await nutzerId() !== uid) throw new Error('Account gewechselt');
        var r = await S.client.from('profile').select('einstellungen').eq('id', uid).single();
        if (r.error) throw r.error;
        var konto = zahl((r.data.einstellungen || {})[FELD]), hier = zahl(lies(kopie()));
        hier = Math.max(hier, zahl(spiel.wert()));
        if (hier > konto) { var teil = {}; teil[FELD] = hier; await S.speichern(teil); }
        var hoch = Math.max(hier, konto, zahl(spiel.wert()));
        schreib(kopie(), String(hoch));
        if (hoch !== spiel.wert()) spiel.setze(hoch);
      } while (nochmal);
      hinweis('☁️ Dein Rekord ist in deinem Account gespeichert.');
    } catch (e) {
      console.warn('Rekord noch nicht im Account gespeichert:', e);
      hinweis('⚠️ Account gerade nicht erreichbar – dein Rekord ist in diesem Browser gemerkt und wird später übertragen.');
    } finally { laeuft = false; }
  }

  async function verbinden() {
    await S.bereit;
    var id = await nutzerId();
    if (!id) { hinweis('Dein Rekord gilt nur in diesem Browser. Melde dich auf der Startseite an, um ihn im Account zu speichern.'); return; }
    uid = id;
    // Gast-Rekord übernehmen – außer er gehört schon einem anderen Account ("uid|wert")
    var gast = zahl(lies(GAST)), von = (lies(VON) || '').split('|');
    var fremd = von[0] && von[0] !== uid && zahl(von[1]) === gast;
    if (gast && !fremd) schreib(VON, uid + '|' + gast);
    var start = Math.max(zahl(lies(kopie())), fremd ? 0 : gast);
    schreib(kopie(), String(start));
    spiel.setze(start);
    await abgleichen();
  }

  window.SynthoraRekord = {
    /* neuer Rekord aus dem Spiel; false = Gast (das Spiel speichert selbst im Browser) */
    neu: function (n) {
      if (!uid) return false;
      schreib(kopie(), String(zahl(n)));
      abgleichen();
      return true;
    }
  };
  window.addEventListener('online', function () { if (uid) abgleichen(); });
  verbinden().catch(function (e) { console.warn('Rekorde:', e); });
})();
