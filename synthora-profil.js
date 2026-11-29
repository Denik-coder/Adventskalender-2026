/* =====================================================================
   Synthora – Profil-Ansicht
   * SynthoraProfil.oeffne(name)  – Profil als Fenster auf der aktuellen Seite
   * SynthoraProfil.kopf(p)       – Kopf (großes Profilbild, Online-Punkt, Name, Club)
   * SynthoraProfil.ueberMich(p)  – „Über mich“-Abschnitt
   Daten: rpc profil_nach_name (supabase-profil-clubs.sql)
   ===================================================================== */
window.SynthoraProfil = (function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten, M = window.SynthoraMenue;
  var ART = { wunschliste: '🎁', finanzen: '💰', wetter: '🌤️', dashboard: '⚙️' };
  var FRAGEN = [
    { key: 'alter', icon: '🎂', text: 'Alter' },
    { key: 'geburtsort', icon: '📍', text: 'Geburtsort' },
    { key: 'lieblingstier', icon: '🐾', text: 'Lieblingstier' }
  ];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function profilUrl(name) { return 'community.html?profil=' + encodeURIComponent(name); }
  function clubUrl(id) { return 'community.html?club=' + encodeURIComponent(id); }

  function clubChip(p, klein) {
    if (!p.club_id) return null;
    var a = el('a', 'club-chip' + (p.ist_anfuehrer ? ' ist-anfuehrer' : '') + (klein ? ' klein' : ''));
    a.href = clubUrl(p.club_id);
    a.title = 'Zum Club ' + (p.club_name || '');
    a.appendChild(el('span', 'club-symbol', p.club_symbol || '🛡️'));
    a.appendChild(el('span', null, p.club_name || 'Club'));
    if (p.ist_anfuehrer) a.appendChild(el('b', 'anfuehrer-titel', '👑 Clubanführer'));
    return a;
  }

  function kopf(p) {
    var k = el('div', 'profil-kopf');
    k.appendChild(D.avatar(p.name, p.avatar_url, 'riesig'));
    var t = el('div', 'profil-kopf-text');
    var zeile = el('div', 'profil-name-zeile');
    if (p.online === true || p.online === false) zeile.appendChild(D.onlinePunkt(p.online));
    var n = D.namensschild(p.name, p.namensstil); n.classList.add('riesig');
    zeile.appendChild(n);
    t.appendChild(zeile);
    var info = [];
    if (p.online === true) info.push('online');
    else if (p.online === false) info.push('offline');
    if (p.erstellt) info.push('Mitglied seit ' + new Date(p.erstellt).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }));
    t.appendChild(el('p', 'profil-seit', info.join(' · ')));
    var c = clubChip(p);
    if (c) t.appendChild(c);
    k.appendChild(t);
    return k;
  }

  function ueberMich(p, eigen) {
    var b = p.bio && typeof p.bio === 'object' ? p.bio : {};
    var fakten = FRAGEN.filter(function (f) { return typeof b[f.key] === 'string' && b[f.key].trim(); });
    var text = typeof b.text === 'string' ? b.text.trim() : '';
    var box = el('section', 'ueber-mich');
    box.appendChild(el('h3', null, '📝 Über mich'));
    if (!text && !fakten.length) {
      box.appendChild(el('p', 'modul-leer', eigen ? 'Noch leer – in den Settings unter „Über mich“ kannst du etwas eintragen.' : 'Noch nichts eingetragen.'));
      return box;
    }
    if (text) box.appendChild(el('p', 'bio-text', text.slice(0, 300)));
    if (fakten.length) {
      var l = el('div', 'bio-fakten');
      fakten.forEach(function (f) {
        var x = el('span', 'bio-fakt');
        x.appendChild(el('span', null, f.icon + ' ' + f.text));
        x.appendChild(el('b', null, b[f.key].trim().slice(0, 40)));
        l.appendChild(x);
      });
      box.appendChild(l);
    }
    return box;
  }

  async function laden(name) {
    var r = await S.client.rpc('profil_nach_name', { p_name: name });
    if (r.error) throw r.error;
    return r.data && r.data[0];
  }

  /* ---------- Profil-Fenster ---------- */
  var d = null;
  async function oeffne(name) {
    var s = S && await S.bereit;
    if (!s) { location.href = 'hauptseite.html'; return; }
    if (!d) { d = M.dialog({ klasse: 's-profil', boxKlasse: 'profil-box' }); d.inhalt = el('div'); d.box.appendChild(d.inhalt); }
    d.inhalt.innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    d.auf();
    var p;
    try { p = await laden(name); } catch (e) { console.warn(e); }
    d.inhalt.innerHTML = '';
    if (!p) { d.inhalt.appendChild(el('p', 'gast-hinweis', 'Dieses Profil konnte nicht geladen werden.')); return; }
    var eigen = p.id === s.nutzer.id;
    if (eigen) p.online = true;                      // man selbst ist ja gerade da
    d.box.setAttribute('aria-label', eigen ? 'Mein Profil' : 'Profil von ' + p.name);
    d.inhalt.appendChild(kopf(p));
    var akt = el('div', 'profil-aktionen');
    if (eigen) {
      var k = el('button', 'mini-knopf', '⚙️ Profil bearbeiten'); k.type = 'button';
      k.addEventListener('click', function () { d.zu(true); if (window.SynthoraSettings) window.SynthoraSettings.oeffne('profilbild'); });
      akt.appendChild(k);
    }
    var alle = el('a', 'mini-knopf', '🌍 Alle Beiträge in der Community'); alle.href = profilUrl(p.name);
    akt.appendChild(alle);
    d.inhalt.appendChild(akt);
    d.inhalt.appendChild(ueberMich(p, eigen));

    var geteilt = el('section', 'profil-geteilt');
    geteilt.appendChild(el('h3', null, '🌍 Geteilt'));
    d.inhalt.appendChild(geteilt);
    var r = await S.client.from('beitraege').select('id, art, titel, likes, kommentare, erstellt').eq('besitzer', p.id)
      .order('erstellt', { ascending: false }).limit(12);
    var liste = r.data || [];
    if (!liste.length) geteilt.appendChild(el('p', 'modul-leer', 'Noch nichts geteilt.'));
    var ul = el('div', 'profil-beitraege');
    liste.forEach(function (b) {
      var a = el('a', 'profil-beitrag'); a.href = 'community.html?b=' + encodeURIComponent(b.id);
      a.appendChild(el('span', 'pb-icon', ART[b.art] || '•'));
      a.appendChild(el('span', 'pb-titel', b.titel));
      a.appendChild(el('span', 'pb-zahlen', '❤️ ' + (b.likes || 0) + '  💬 ' + (b.kommentare || 0)));
      ul.appendChild(a);
    });
    geteilt.appendChild(ul);
  }

  return { oeffne: oeffne, kopf: kopf, ueberMich: ueberMich, clubChip: clubChip, laden: laden, profilUrl: profilUrl, clubUrl: clubUrl, FRAGEN: FRAGEN };
})();
