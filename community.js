/* =====================================================================
   Synthora – Community
   * Feed mit Filter (Art) und Sortierung (neu / beliebt), Profilseiten
   * Beiträge: Wunschlisten (live), Finanz-Auswahl, Wetter-Orte, Dashboard-Looks (Momentaufnahme)
   * ❤️ Likes, 💬 Kommentare (mit ❤️), „Ich schenke das“ (Reservierungen)
   * Übernehmen: Wünsche/Listen kopieren, Auswahl hinzufügen oder ersetzen
   * Per Link geteilte Listen (community.html?link=…) – auch ohne Konto lesbar
   Datenbank: supabase-community.sql
   ===================================================================== */
(function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten;
  var db = S.client;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);

  var ART = {
    wunschliste: { icon: '🎁', name: 'Wunschliste' },
    finanzen: { icon: '💰', name: 'Finanz-Auswahl' },
    wetter: { icon: '🌤️', name: 'Wetter-Orte' },
    dashboard: { icon: '⚙️', name: 'Dashboard-Look' }
  };
  var KACHELN = { semester: '📅 Semesterplaner', finanzen: '💰 Finanz-Hub', spiele: '🎮 Zeitvertreib', wunsch: '🎁 Wunschliste', wetter: '🌤️ Wetter & Info', zukunft: '💡 Zukunft & Ideen' };
  var SEITE = 24;

  var ich = null, profil = null;
  var namen = {};                 // id -> Name
  var meineLikes = {};            // beitrag_id -> true
  var beitraege = [], offset = 0, filterArt = '', sortierung = 'neu', profilFilter = null;
  var offen = null;               // aktuell geöffneter Beitrag

  /* =================== Helfer =================== */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function euro(v) { return Number(v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
  function sichereUrl(u) { return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null; }
  function bildQuelle(u) { return sichereUrl(u) || (typeof u === 'string' && /^bilder\/[A-Za-z0-9._-]+$/.test(u) ? u : null); }
  function wann(iso) {
    var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return 'gerade eben';
    if (s < 3600) return 'vor ' + Math.floor(s / 60) + ' Min.';
    if (s < 86400) return 'vor ' + Math.floor(s / 3600) + ' Std.';
    if (s < 86400 * 7) { var t = Math.floor(s / 86400); return 'vor ' + t + (t === 1 ? ' Tag' : ' Tagen'); }
    return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function status(t, fehler) {
    var s = $('speicherStatus'); if (!s) return;
    s.textContent = t || ''; s.classList.toggle('fehler', !!fehler);
    clearTimeout(status.t); if (t && !fehler) status.t = setTimeout(function () { s.textContent = ''; }, 2600);
  }
  function fehlerText(e) {
    var m = (e && e.message) || '';
    if (/Maximal|Zu viele|Bitte zuerst|Eigene Wünsche|nicht freigegeben/.test(m)) return m;
    if (/duplicate key.*beitraege_liste/i.test(m)) return 'Diese Liste ist schon veröffentlicht.';
    if (/does not exist|could not find/i.test(m)) return 'Die Community-Tabellen fehlen noch (supabase-community.sql ausführen).';
    return 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
  }
  async function namenLaden(ids) {
    var fehlen = ids.filter(function (i) { return i && !namen[i]; });
    fehlen = fehlen.filter(function (v, i) { return fehlen.indexOf(v) === i; });
    if (!fehlen.length) return;
    var r = await db.rpc('profilnamen', { ids: fehlen });
    (r.data || []).forEach(function (p) { namen[p.id] = p.name; });
  }
  function profilLink(id) {
    var n = namen[id] || 'Unbekannt';
    var a = el('a', 'autor', n); a.href = 'community.html?profil=' + encodeURIComponent(n);
    return a;
  }

  /* =================== Dialoge =================== */
  var fokusVorher = null;
  function auf(d, f) { fokusVorher = document.activeElement; d.classList.add('offen'); d.setAttribute('aria-hidden', 'false'); setTimeout(function () { var x = f && d.querySelector(f); if (x) x.focus(); }, 60); }
  function zu(d) { d.classList.remove('offen'); d.setAttribute('aria-hidden', 'true'); if (d.id === 'beitragDialog') { offen = null; try { history.replaceState(null, '', location.pathname + (profilFilter ? '?profil=' + encodeURIComponent(profilFilter.name) : '')); } catch (e) {} } if (fokusVorher && fokusVorher.focus) fokusVorher.focus(); }
  document.querySelectorAll('.dialog').forEach(function (d) {
    d.addEventListener('mousedown', function (e) { if (e.target === d) zu(d); });
    var x = d.querySelector('.dialog-zu'); if (x) x.addEventListener('click', function () { zu(d); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = document.querySelectorAll('.dialog.offen'); if (o.length) zu(o[o.length - 1]); } });
  function frage(text, ja) {
    return new Promise(function (fertig) {
      var d = $('frageDialog'); $('frageText').textContent = text; $('frageJa').textContent = ja || 'OK';
      function ende(x) { $('frageJa').onclick = $('frageNein').onclick = null; zu(d); fertig(x); }
      $('frageJa').onclick = function () { ende(true); }; $('frageNein').onclick = function () { ende(false); };
      auf(d, '#frageNein');
    });
  }

  /* =================== Feed =================== */
  async function feedLaden(neu) {
    if (neu) { beitraege = []; offset = 0; $('feed').innerHTML = ''; }
    var q = db.from('beitraege').select('*');
    if (filterArt) q = q.eq('art', filterArt);
    if (profilFilter) q = q.eq('besitzer', profilFilter.id);
    q = sortierung === 'beliebt' ? q.order('likes', { ascending: false }).order('erstellt', { ascending: false }) : q.order('erstellt', { ascending: false });
    var r = await q.range(offset, offset + SEITE - 1);
    if (r.error) { status(fehlerText(r.error), true); return; }
    var neue = r.data || [];
    offset += neue.length;
    beitraege = beitraege.concat(neue);
    await namenLaden(neue.map(function (b) { return b.besitzer; }));
    await likesLaden(neue.map(function (b) { return b.id; }));
    await vorschauenLaden(neue);
    neue.forEach(function (b) { $('feed').appendChild(karte(b)); });
    $('mehrLaden').hidden = neue.length < SEITE;
    if (!beitraege.length) {
      var l = el('div', 'listen-leer');
      l.appendChild(el('p', null, profilFilter ? 'Hier wurde noch nichts geteilt.' : 'Noch keine Beiträge' + (filterArt ? ' in dieser Kategorie' : '') + ' – sei die/der Erste!'));
      if (!profilFilter || profilFilter.id === ich.id) { var k = el('button', 'knopf knopf--klein', '+ Teilen'); k.type = 'button'; k.addEventListener('click', function () { teilenDialog(); }); l.appendChild(k); }
      $('feed').appendChild(l);
    }
  }
  async function likesLaden(ids) {
    if (!ids.length) return;
    var r = await db.from('beitrag_likes').select('beitrag_id').in('beitrag_id', ids);
    (r.data || []).forEach(function (x) { meineLikes[x.beitrag_id] = true; });
  }

  /* Vorschau für Wunschlisten: erste Bilder + Anzahl + Summe (live aus der Liste) */
  var vorschau = {};
  async function vorschauenLaden(liste) {
    var ids = liste.filter(function (b) { return b.liste_id; }).map(function (b) { return b.liste_id; });
    if (!ids.length) return;
    var r = await db.from('wuensche').select('liste_id, bild_url, preis, erfuellt, top, position').in('liste_id', ids);
    (r.data || []).forEach(function (w) {
      var v = vorschau[w.liste_id] = vorschau[w.liste_id] || { bilder: [], anzahl: 0, summe: 0 };
      if (w.erfuellt) return;
      v.anzahl++; if (w.preis !== null) v.summe += Number(w.preis);
      if (bildQuelle(w.bild_url) && v.bilder.length < 4) v.bilder.push(w.bild_url);
    });
  }

  function karte(b) {
    var a = el('article', 'beitrag-karte art-' + b.art);
    a.tabIndex = 0; a.setAttribute('role', 'button'); a.setAttribute('aria-label', ART[b.art].name + ': ' + b.titel);
    var kopf = el('div', 'bk-kopf');
    kopf.appendChild(el('span', 'beitrag-art', ART[b.art].icon + ' ' + ART[b.art].name));
    kopf.appendChild(el('span', 'bk-zeit', wann(b.erstellt)));
    a.appendChild(kopf);
    a.appendChild(el('h3', null, b.titel));

    var v = el('div', 'bk-vorschau');
    var i = b.inhalt || {};
    if (b.art === 'wunschliste') {
      var pv = vorschau[b.liste_id] || { bilder: [], anzahl: 0, summe: 0 };
      var bilder = el('div', 'bk-bilder');
      pv.bilder.forEach(function (u) { var img = el('img'); img.src = bildQuelle(u); img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; bilder.appendChild(img); });
      if (!pv.bilder.length) bilder.appendChild(el('span', 'bk-leer', '🎁'));
      v.appendChild(bilder);
      v.appendChild(el('p', 'bk-info', pv.anzahl + (pv.anzahl === 1 ? ' Wunsch' : ' Wünsche') + (pv.summe ? ' · ' + euro(pv.summe) : '')));
    } else if (b.art === 'finanzen') {
      var c = el('div', 'bk-chips');
      [].concat((i.aktien || []).map(function (x) { return x.s; }), (i.krypto || []).map(function (x) { return x.sym || x.n; }), i.waehrungen || [])
        .slice(0, 10).forEach(function (t) { c.appendChild(el('span', null, t)); });
      v.appendChild(c);
      v.appendChild(el('p', 'bk-info', (i.aktien || []).length + ' Aktien · ' + (i.krypto || []).length + ' Kryptos · ' + (i.waehrungen || []).length + ' Währungen' + (i.basis && i.basis !== 'EUR' ? ' · Basis ' + i.basis : '')));
    } else if (b.art === 'wetter') {
      var c2 = el('div', 'bk-chips');
      ((i.orte || []).slice(0, 8)).forEach(function (o) { c2.appendChild(el('span', null, '📍 ' + o.n)); });
      v.appendChild(c2);
      v.appendChild(el('p', 'bk-info', (i.orte || []).length + ' Orte'));
    } else if (b.art === 'dashboard') {
      var c3 = el('div', 'bk-chips');
      var k = i.kacheln || {};
      (k.reihenfolge || Object.keys(KACHELN)).forEach(function (id) {
        if ((k.aus || []).indexOf(id) >= 0 || !KACHELN[id]) return;
        c3.appendChild(el('span', null, KACHELN[id]));
      });
      v.appendChild(c3);
      var t = i.tropfen;
      v.appendChild(el('p', 'bk-info', t ? (t.an === false ? '💧 Tropfen aus' : '💧 ' + (t.anzahl || 6) + ' Tropfen · Tempo ' + Math.round((t.tempo || 1) * 100) + ' %') : '💧 Standard-Tropfen'));
    }
    a.appendChild(v);

    var fuss = el('div', 'bk-fuss');
    var autor = el('span', 'bk-autor'); autor.appendChild(document.createTextNode('von ')); autor.appendChild(profilLink(b.besitzer));
    fuss.appendChild(autor);
    var z = el('span', 'bk-zahlen');
    z.appendChild(likeKnopf(b, true));
    z.appendChild(el('span', 'bk-kommentare', '💬 ' + b.kommentare));
    fuss.appendChild(z);
    a.appendChild(fuss);

    a.addEventListener('click', function (e) { if (e.target.closest('a, button')) return; beitragOeffnen(b); });
    a.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target === a) beitragOeffnen(b); });
    return a;
  }

  function likeKnopf(b, klein) {
    var k = el('button', 'like-knopf' + (meineLikes[b.id] ? ' an' : '') + (klein ? ' klein' : ''));
    k.type = 'button';
    function zeigen() {
      k.textContent = (meineLikes[b.id] ? '❤️ ' : '🤍 ') + b.likes;
      k.classList.toggle('an', !!meineLikes[b.id]);
      k.setAttribute('aria-pressed', String(!!meineLikes[b.id]));
      k.title = meineLikes[b.id] ? 'Gefällt mir nicht mehr' : 'Gefällt mir';
    }
    zeigen();
    k.addEventListener('click', async function (e) {
      e.stopPropagation();
      if (k.disabled) return;
      k.disabled = true;
      var an = !meineLikes[b.id];
      meineLikes[b.id] = an; b.likes = Math.max(0, b.likes + (an ? 1 : -1)); allesLikeAktualisieren(b);
      var r = an ? await db.from('beitrag_likes').insert({ beitrag_id: b.id })
                 : await db.from('beitrag_likes').delete().eq('beitrag_id', b.id).eq('nutzer', ich.id);
      if (r.error && !/duplicate/i.test(r.error.message || '')) { meineLikes[b.id] = !an; b.likes = Math.max(0, b.likes + (an ? -1 : 1)); allesLikeAktualisieren(b); status(fehlerText(r.error), true); }
      k.disabled = false;
    });
    k._zeigen = zeigen; k._beitrag = b.id;
    return k;
  }
  function allesLikeAktualisieren(b) {
    document.querySelectorAll('.like-knopf').forEach(function (k) { if (k._beitrag === b.id && k._zeigen) k._zeigen(); });
  }

  /* =================== Beitrag ansehen =================== */
  async function beitragOeffnen(b) {
    offen = b;
    try { history.replaceState(null, '', location.pathname + '?b=' + b.id); } catch (e) {}
    $('bArt').textContent = ART[b.art].icon + ' ' + ART[b.art].name;
    $('bTitel').textContent = b.titel;
    var m = $('bMeta'); m.innerHTML = '';
    m.appendChild(document.createTextNode('von ')); m.appendChild(profilLink(b.besitzer));
    m.appendChild(document.createTextNode(' · ' + wann(b.erstellt) + (b.geaendert && b.art !== 'wunschliste' && new Date(b.geaendert) - new Date(b.erstellt) > 60000 ? ' · aktualisiert ' + wann(b.geaendert) : '')));
    $('bBeschreibung').hidden = !b.beschreibung; $('bBeschreibung').textContent = b.beschreibung || '';
    aktionenZeigen(b);
    $('bInhalt').innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    $('kListe').innerHTML = ''; $('kFehler').hidden = true; $('kText').value = '';
    auf($('beitragDialog'));
    await inhaltZeigen(b);
    await kommentareLaden(b);
  }

  function aktionenZeigen(b) {
    var box = $('bAktionen'); box.innerHTML = '';
    box.appendChild(likeKnopf(b, false));
    function k(text, fn, kl) { var x = el('button', 'mini-knopf ' + (kl || ''), text); x.type = 'button'; x.addEventListener('click', fn); box.appendChild(x); return x; }
    k('🔗 Link kopieren', async function () {
      var url = location.origin + location.pathname + '?b=' + b.id;
      try { await navigator.clipboard.writeText(url); this.textContent = '✓ Kopiert'; } catch (e) { prompt('Link zum Beitrag:', url); }
    });
    if (b.besitzer === ich.id) {
      if (b.art !== 'wunschliste') k('↻ Mit aktuellem Stand aktualisieren', function () { beitragAktualisieren(b); });
      k('✎ Bearbeiten', function () { teilenDialog(b); });
      k('🗑 Nicht mehr teilen', function () { beitragLoeschen(b); }, 'gefahr');
    } else if (b.art === 'finanzen' || b.art === 'wetter') {
      k('➕ Zu meiner Auswahl hinzufügen', function () { auswahlUebernehmen(b, false); });
      k('⇄ Meine Auswahl ersetzen', function () { auswahlUebernehmen(b, true); });
    } else if (b.art === 'dashboard') {
      k('🎨 Look übernehmen', function () { lookUebernehmen(b); });
    } else if (b.art === 'wunschliste') {
      k('📋 Ganze Liste übernehmen', function () { listeKopieren(b); });
    }
  }

  async function inhaltZeigen(b) {
    var box = $('bInhalt'); box.innerHTML = '';
    var i = b.inhalt || {};
    if (b.art === 'wunschliste') {
      var r = await db.from('wuensche').select('*').eq('liste_id', b.liste_id).order('position');
      if (r.error) { box.appendChild(el('p', 'modul-leer', fehlerText(r.error))); return; }
      var ws = sortiereWuensche(r.data || []);
      await wunschRasterZeigen(box, ws, { token: null, eigen: b.besitzer === ich.id });
    } else if (b.art === 'finanzen') {
      var t = el('div', 'inhalt-gruppen');
      gruppe(t, '💱 Währungen' + (i.basis && i.basis !== 'EUR' ? ' (Basis ' + i.basis + ')' : ''), (i.waehrungen || []).map(function (c) { return c; }));
      gruppe(t, '📈 Aktien & ETFs', (i.aktien || []).map(function (a) { return a.n + ' · ' + a.s; }));
      gruppe(t, '🪙 Krypto', (i.krypto || []).map(function (k) { return k.n + (k.sym ? ' · ' + k.sym : ''); }));
      box.appendChild(t);
    } else if (b.art === 'wetter') {
      var t2 = el('div', 'inhalt-gruppen');
      gruppe(t2, '📍 Orte', (i.orte || []).map(function (o) { return o.n + ([o.region, o.land].filter(Boolean).length ? ' · ' + [o.region, o.land].filter(Boolean).join(', ') : ''); }));
      box.appendChild(t2);
    } else if (b.art === 'dashboard') {
      var t3 = el('div', 'inhalt-gruppen');
      var k = i.kacheln || {};
      gruppe(t3, '🧩 Kacheln (Reihenfolge)', (k.reihenfolge || Object.keys(KACHELN)).filter(function (id) { return KACHELN[id]; })
        .map(function (id) { return KACHELN[id] + ((k.aus || []).indexOf(id) >= 0 ? ' (ausgeblendet)' : ''); }));
      var tr = i.tropfen;
      gruppe(t3, '💧 Wassertropfen', !tr ? ['Standard'] : tr.an === false ? ['ausgeschaltet'] : [
        'Anzahl ' + (tr.anzahl || 6), 'Geschwindigkeit ' + Math.round((tr.tempo || 1) * 100) + ' %', 'Größe ' + Math.round((tr.groesse || 1) * 100) + ' %',
        'Häufigkeit ' + Math.round((tr.haeufigkeit || 1) * 100) + ' %', 'Sichtbar beim Fallen ' + (tr.fallSichtbar || 0.9) + ' s', 'Verschwimmen ' + (tr.verschwimmen || 1.1) + ' s']);
      box.appendChild(t3);
    }
  }
  function gruppe(box, titel, eintraege) {
    var g = el('div', 'inhalt-gruppe');
    g.appendChild(el('h4', null, titel + ' · ' + eintraege.length));
    var c = el('div', 'bk-chips');
    eintraege.forEach(function (e) { c.appendChild(el('span', null, e)); });
    if (!eintraege.length) c.appendChild(el('span', 'leer', '–'));
    g.appendChild(c); box.appendChild(g);
  }
  function sortiereWuensche(ws) {
    return ws.slice().sort(function (x, y) {
      if (x.erfuellt !== y.erfuellt) return x.erfuellt ? 1 : -1;
      if (x.top !== y.top) return x.top ? -1 : 1;
      return (x.position - y.position) || (x.erstellt < y.erstellt ? -1 : 1);
    });
  }

  /* Wunsch-Karten mit „Ich schenke das“ und „Übernehmen“ (Community + Link-Ansicht) */
  async function wunschRasterZeigen(box, ws, opt) {
    var reserv = {};
    if (ich && !opt.eigen && ws.length) {               // Status nur für Angemeldete (Überraschungsschutz)
      var r = await db.rpc('reservierung_status', { p_ids: ws.map(function (w) { return w.id; }), p_token: opt.token || null });
      (r.data || []).forEach(function (x) { reserv[x.wunsch_id] = x; });
    }
    var offene = ws.filter(function (w) { return !w.erfuellt; });
    var summe = offene.reduce(function (s, w) { return s + (w.preis !== null ? Number(w.preis) : 0); }, 0);
    box.appendChild(el('p', 'bk-info', offene.length + (offene.length === 1 ? ' offener Wunsch' : ' offene Wünsche') + (summe ? ' · Gesamt ' + euro(summe) : '') +
      (opt.eigen ? ' · Reservierungen siehst du bei deinen eigenen Wünschen nicht – damit die Überraschung bleibt 🎁' : '')));
    var g = el('div', 'wunsch-raster');
    ws.forEach(function (w) { g.appendChild(wunschKarte(w, reserv[w.id], opt)); });
    if (!ws.length) g.appendChild(el('p', 'modul-leer', 'Diese Liste ist noch leer.'));
    box.appendChild(g);
  }

  function wunschKarte(w, res, opt) {
    var a = el('article', 'wunsch-karte' + (w.top ? ' ist-top' : '') + (w.erfuellt ? ' ist-erfuellt' : '') + (res && res.reserviert && !res.von_mir ? ' ist-reserviert' : ''));
    var bild = el('div', 'wunsch-bild');
    var q = bildQuelle(w.bild_url);
    if (q) { var img = el('img'); img.src = q; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.onerror = function () { bild.classList.add('ohne'); img.remove(); }; bild.appendChild(img); }
    else bild.classList.add('ohne');
    bild.appendChild(el('span', 'platzhalter', '🎁'));
    if (w.preis !== null && w.preis !== undefined) bild.appendChild(el('span', 'preis-plakette', euro(w.preis)));
    if (w.top && !w.erfuellt) bild.appendChild(el('span', 'top-band', '⭐ Top-Wunsch'));
    if (w.erfuellt) bild.appendChild(el('span', 'erfuellt-plakette', '✓ Erfüllt'));
    else if (res && res.reserviert) bild.appendChild(el('span', 'reserviert-plakette', res.von_mir ? '🎁 Von dir reserviert' : '🎁 Wird schon verschenkt'));
    a.appendChild(bild);

    var inh = el('div', 'wunsch-inhalt');
    inh.appendChild(el('h3', null, w.name));
    if (w.notiz) inh.appendChild(el('p', 'wunsch-notiz', w.notiz));
    var akt = el('div', 'wunsch-aktionen');
    var link = sichereUrl(w.link);
    if (link) { var l = el('a', 'mini-knopf shop-knopf', '🛒 Zum Shop'); l.href = link; l.target = '_blank'; l.rel = 'noopener noreferrer'; akt.appendChild(l); }
    if (!opt.eigen && !w.erfuellt) {
      if (!ich) {
        var g = el('a', 'mini-knopf schenken-knopf', '🎁 Ich schenke das'); g.href = 'hauptseite.html'; g.title = 'Zum Reservieren bitte anmelden'; akt.appendChild(g);
      } else if (!res || !res.reserviert || res.von_mir) {
        var s = el('button', 'mini-knopf schenken-knopf' + (res && res.von_mir ? ' an' : ''), res && res.von_mir ? '↺ Nicht mehr schenken' : '🎁 Ich schenke das');
        s.type = 'button';
        s.title = res && res.von_mir ? 'Reservierung aufheben' : 'Heimlich reservieren – der Besitzer sieht das nicht';
        s.addEventListener('click', function () { reservieren(w, !(res && res.von_mir), opt, a); });
        akt.appendChild(s);
      }
    }
    if (ich && !opt.eigen) {
      var u = el('button', 'mini-knopf', '📋'); u.type = 'button'; u.title = 'In meine Wunschliste übernehmen'; u.setAttribute('aria-label', 'In meine Wunschliste übernehmen');
      u.addEventListener('click', function () { wunschUebernehmen(w); });
      akt.appendChild(u);
    }
    inh.appendChild(akt);
    a.appendChild(inh);
    return a;
  }

  async function reservieren(w, an, opt, karteEl) {
    var r = await db.rpc('wunsch_reservieren', { p_wunsch: w.id, p_an: an, p_token: opt.token || null });
    if (r.error) { status(fehlerText(r.error), true); alert(fehlerText(r.error)); return; }
    var ergebnis = r.data;
    if (ergebnis === 'vergeben') alert('Schade – jemand anderes verschenkt das schon.');
    var neu = { reserviert: ergebnis === 'reserviert' || ergebnis === 'vergeben', von_mir: ergebnis === 'reserviert' };
    karteEl.replaceWith(wunschKarte(w, neu, opt));
    status(ergebnis === 'reserviert' ? 'Reserviert 🎁 – der Besitzer sieht das nicht' : ergebnis === 'frei' ? 'Reservierung aufgehoben' : '');
  }

  /* =================== Übernehmen =================== */
  async function meineListen() {
    var r = await db.from('wunschlisten').select('id, titel, emoji, position').eq('besitzer', ich.id).order('position');
    return r.data || [];
  }
  async function wunschUebernehmen(w) {
    var listen = await meineListen();
    var sel = $('uListe'); sel.innerHTML = '';
    listen.forEach(function (l) { var o = el('option', null, l.emoji + ' ' + l.titel); o.value = l.id; sel.appendChild(o); });
    var neu = el('option', null, '➕ Neue Liste „Übernommen“'); neu.value = '__neu'; sel.appendChild(neu);
    var d = $('uebernehmenDialog');
    var ok = await new Promise(function (fertig) {
      $('uJa').onclick = function () { fertig(true); }; $('uNein').onclick = function () { fertig(false); };
      auf(d, '#uListe');
    });
    $('uJa').onclick = $('uNein').onclick = null; zu(d);
    if (!ok) return;
    var ziel = sel.value;
    if (ziel === '__neu') {
      var l = await db.from('wunschlisten').insert({ titel: 'Übernommen', emoji: '📋', position: listen.length }).select().single();
      if (l.error) { status(fehlerText(l.error), true); return; }
      ziel = l.data.id;
    }
    var r = await db.from('wuensche').insert({ liste_id: ziel, name: w.name, link: w.link, preis: w.preis, bild_url: w.bild_url, notiz: w.notiz, top: false, position: 9999 });
    status(r.error ? fehlerText(r.error) : '„' + w.name.slice(0, 40) + '“ übernommen ✓', !!r.error);
  }

  async function listeKopieren(b) {
    var l = await db.from('wunschlisten').select('titel, emoji, beschreibung').eq('id', b.liste_id).single();
    var w = await db.from('wuensche').select('*').eq('liste_id', b.liste_id).order('position');
    if (l.error || w.error) { status(fehlerText(l.error || w.error), true); return; }
    if (!(await frage('Die Liste „' + l.data.titel + '“ mit ' + w.data.length + ' Wünschen als Kopie in deine Wunschliste übernehmen?', 'Übernehmen'))) return;
    var listen = await meineListen();
    var neu = await db.from('wunschlisten').insert({ titel: (l.data.titel + ' (von ' + (namen[b.besitzer] || '…') + ')').slice(0, 60), emoji: l.data.emoji, beschreibung: l.data.beschreibung, position: listen.length }).select().single();
    if (neu.error) { status(fehlerText(neu.error), true); return; }
    var zeilen = w.data.filter(function (x) { return !x.erfuellt; }).map(function (x, n) {
      return { liste_id: neu.data.id, name: x.name, link: x.link, preis: x.preis, bild_url: x.bild_url, notiz: x.notiz, top: x.top, position: n };
    });
    if (zeilen.length) { var r = await db.from('wuensche').insert(zeilen); if (r.error) { status(fehlerText(r.error), true); return; } }
    status('Liste übernommen ✓ – du findest sie in deiner Wunschliste');
  }

  async function auswahlUebernehmen(b, ersetzen) {
    var teil = b.art, neu = b.inhalt || {};
    if (ersetzen && !(await frage('Deine ' + (teil === 'finanzen' ? 'Finanz-Auswahl' : 'Wetter-Orte') + ' durch diese ersetzen?', 'Ersetzen'))) return;
    var eigene = (profil.einstellungen || {})[teil] || null;
    var ergebnis;
    if (teil === 'finanzen') {
      var alt = eigene || { waehrungen: ['USD', 'CHF', 'GBP', 'JPY'], aktien: [], krypto: [] };
      function misch(a, b2, key, max) {
        var r = (a || []).slice();
        (b2 || []).forEach(function (x) { if (r.length < max && !r.some(function (y) { return key(y) === key(x); })) r.push(x); });
        return r;
      }
      ergebnis = ersetzen ? JSON.parse(JSON.stringify(neu)) : {
        basis: alt.basis || 'EUR',
        waehrungen: misch(alt.waehrungen, neu.waehrungen, function (x) { return x; }, 15).filter(function (c) { return c !== (alt.basis || 'EUR'); }),
        aktien: misch(alt.aktien, neu.aktien, function (x) { return String(x.s).toUpperCase(); }, 20),
        krypto: misch(alt.krypto, neu.krypto, function (x) { return x.id; }, 15)
      };
    } else {
      var altO = (eigene && eigene.orte) || [];
      var key = function (o) { return Number(o.lat).toFixed(2) + ',' + Number(o.lon).toFixed(2); };
      var orte = ersetzen ? (neu.orte || []).slice() : altO.slice();
      if (!ersetzen) (neu.orte || []).forEach(function (o) { if (orte.length < 12 && !orte.some(function (x) { return key(x) === key(o); })) orte.push(o); });
      ergebnis = { orte: orte.slice(0, 12) };
    }
    try {
      var o = {}; o[teil] = ergebnis;
      profil.einstellungen = await S.speichern(o);
      status((ersetzen ? 'Ersetzt' : 'Hinzugefügt') + ' ✓ – siehe ' + (teil === 'finanzen' ? 'Finanz-Hub' : 'Wetter'));
    } catch (e) { status(fehlerText(e), true); }
  }

  async function lookUebernehmen(b) {
    if (!(await frage('Kachel-Reihenfolge und Tropfen-Einstellungen von „' + b.titel + '“ für dein Dashboard übernehmen?', 'Übernehmen'))) return;
    var i = b.inhalt || {}, o = {};
    if (i.kacheln) o.kacheln = i.kacheln;
    if (i.tropfen) o.tropfen = i.tropfen;
    try { profil.einstellungen = await S.speichern(o); status('Look übernommen ✓ – schau aufs Dashboard'); }
    catch (e) { status(fehlerText(e), true); }
  }

  /* =================== Kommentare =================== */
  var meineKLikes = {};
  async function kommentareLaden(b) {
    var r = await db.from('kommentare').select('*').eq('beitrag_id', b.id).order('erstellt', { ascending: true });
    var box = $('kListe'); box.innerHTML = '';
    if (r.error) { box.appendChild(el('p', 'modul-leer', fehlerText(r.error))); return; }
    var ks = r.data || [];
    await namenLaden(ks.map(function (k) { return k.besitzer; }));
    if (ks.length) {
      var l = await db.from('kommentar_likes').select('kommentar_id').in('kommentar_id', ks.map(function (k) { return k.id; }));
      (l.data || []).forEach(function (x) { meineKLikes[x.kommentar_id] = true; });
    }
    ks.forEach(function (k) { box.appendChild(kommentarEl(k, b)); });
    if (!ks.length) box.appendChild(el('p', 'modul-leer', 'Noch keine Kommentare.'));
  }
  function kommentarEl(k, b) {
    var d = el('div', 'kommentar');
    var kopf = el('div', 'k-kopf');
    kopf.appendChild(profilLink(k.besitzer));
    kopf.appendChild(el('span', 'k-zeit', wann(k.erstellt)));
    d.appendChild(kopf);
    d.appendChild(el('p', 'k-text', k.text));
    var akt = el('div', 'k-aktionen');
    var like = el('button', 'like-knopf klein' + (meineKLikes[k.id] ? ' an' : '')); like.type = 'button';
    function zeigen() { like.textContent = (meineKLikes[k.id] ? '❤️ ' : '🤍 ') + k.likes; like.classList.toggle('an', !!meineKLikes[k.id]); like.setAttribute('aria-pressed', String(!!meineKLikes[k.id])); }
    zeigen();
    like.addEventListener('click', async function () {
      if (like.disabled) return; like.disabled = true;
      var an = !meineKLikes[k.id]; meineKLikes[k.id] = an; k.likes = Math.max(0, k.likes + (an ? 1 : -1)); zeigen();
      var r = an ? await db.from('kommentar_likes').insert({ kommentar_id: k.id }) : await db.from('kommentar_likes').delete().eq('kommentar_id', k.id).eq('nutzer', ich.id);
      if (r.error && !/duplicate/i.test(r.error.message || '')) { meineKLikes[k.id] = !an; k.likes = Math.max(0, k.likes + (an ? -1 : 1)); zeigen(); }
      like.disabled = false;
    });
    akt.appendChild(like);
    if (k.besitzer === ich.id || b.besitzer === ich.id) {
      var weg = el('button', 'mini-knopf gefahr klein', 'Löschen'); weg.type = 'button';
      weg.addEventListener('click', async function () {
        if (!(await frage('Diesen Kommentar löschen?', 'Löschen'))) return;
        var r = await db.from('kommentare').delete().eq('id', k.id);
        if (r.error) { status(fehlerText(r.error), true); return; }
        b.kommentare = Math.max(0, b.kommentare - 1); d.remove(); karteAktualisieren(b);
      });
      akt.appendChild(weg);
    }
    d.appendChild(akt);
    return d;
  }
  $('kForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var t = $('kText').value.trim(); if (!t || !offen) return;
    var b = offen;
    $('kSenden').disabled = true; $('kFehler').hidden = true;
    var r = await db.from('kommentare').insert({ beitrag_id: b.id, text: t.slice(0, 1000) }).select().single();
    $('kSenden').disabled = false;
    if (r.error) { $('kFehler').textContent = fehlerText(r.error); $('kFehler').hidden = false; return; }
    $('kText').value = '';
    var leer = $('kListe').querySelector('.modul-leer'); if (leer) leer.remove();
    namen[ich.id] = namen[ich.id] || profil.name;
    $('kListe').appendChild(kommentarEl(r.data, b));
    b.kommentare++; karteAktualisieren(b);
  });
  $('kText').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('kForm').requestSubmit(); });

  function karteAktualisieren(b) {
    document.querySelectorAll('.beitrag-karte').forEach(function (k) {
      var lk = k.querySelector('.like-knopf');
      if (lk && lk._beitrag === b.id) { var z = k.querySelector('.bk-kommentare'); if (z) z.textContent = '💬 ' + b.kommentare; }
    });
  }

  /* =================== Teilen / Bearbeiten / Löschen =================== */
  var bearbeiteter = null;
  async function teilenDialog(b, vorgabe) {
    bearbeiteter = b || null;
    $('tFehler').hidden = true;
    $('tTitel').textContent = b ? 'Beitrag bearbeiten' : 'Mit der Community teilen';
    $('tSpeichern').textContent = b ? 'Speichern' : 'Veröffentlichen';
    $('tArtFeld').hidden = !!b;
    $('tArt').value = b ? b.art : (vorgabe && vorgabe.art) || 'wunschliste';
    $('tTitelFeld').value = b ? b.titel : '';
    $('tBeschreibung').value = b ? b.beschreibung || '' : '';
    await listenAuswahl(vorgabe && vorgabe.liste);
    artGeaendert(true);
    auf($('teilenDialog'), b ? '#tTitelFeld' : '#tArt');
  }
  async function listenAuswahl(vorwahl) {
    var sel = $('tListe'); sel.innerHTML = '';
    var listen = await meineListen();
    var veroeff = await db.from('beitraege').select('liste_id').eq('besitzer', ich.id).eq('art', 'wunschliste');
    var schon = (veroeff.data || []).map(function (x) { return x.liste_id; });
    listen.forEach(function (l) {
      var o = el('option', null, l.emoji + ' ' + l.titel + (schon.indexOf(l.id) >= 0 ? ' (schon geteilt)' : ''));
      o.value = l.id; o.disabled = schon.indexOf(l.id) >= 0; o.dataset.titel = l.titel; sel.appendChild(o);
    });
    if (vorwahl) sel.value = vorwahl;
    if (!sel.value || (sel.selectedOptions[0] && sel.selectedOptions[0].disabled)) {
      var frei = Array.prototype.find.call(sel.options, function (o) { return !o.disabled; });
      if (frei) sel.value = frei.value;
    }
  }
  function artGeaendert(start) {
    var art = $('tArt').value;
    $('tListeFeld').hidden = !!bearbeiteter || art !== 'wunschliste';
    if (!bearbeiteter && (!$('tTitelFeld').value || !start)) {
      var name = profil.name;
      var vor = { wunschliste: ($('tListe').selectedOptions[0] && $('tListe').selectedOptions[0].dataset.titel) || 'Meine Wunschliste',
                  finanzen: 'Watchlist von ' + name, wetter: 'Meine Wetter-Orte', dashboard: 'Dashboard-Look von ' + name }[art];
      $('tTitelFeld').value = vor;
    }
  }
  $('tArt').addEventListener('change', function () { artGeaendert(false); });
  $('tListe').addEventListener('change', function () { if (!bearbeiteter) artGeaendert(false); });
  $('tAbbrechen').addEventListener('click', function () { zu($('teilenDialog')); });
  $('teilenKnopf').addEventListener('click', function () { teilenDialog(); });

  function inhaltFuer(art) {
    var e = profil.einstellungen || {};
    if (art === 'finanzen') return e.finanzen || { basis: 'EUR', waehrungen: ['USD', 'CHF', 'GBP', 'JPY'], aktien: [], krypto: [] };
    if (art === 'wetter') return e.wetter || { orte: [] };
    if (art === 'dashboard') return { kacheln: e.kacheln || null, tropfen: e.tropfen || null };
    return {};
  }
  $('teilenForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var titel = $('tTitelFeld').value.trim(), beschr = $('tBeschreibung').value.trim();
    var f = $('tFehler'); f.hidden = true;
    if (!titel) { f.textContent = 'Bitte einen Titel eingeben.'; f.hidden = false; return; }
    $('tSpeichern').disabled = true;
    try {
      var r;
      if (bearbeiteter) {
        r = await db.from('beitraege').update({ titel: titel.slice(0, 80), beschreibung: beschr.slice(0, 500) || null }).eq('id', bearbeiteter.id).select().single();
        if (r.error) throw r.error;
        Object.assign(bearbeiteter, r.data);
        zu($('teilenDialog')); status('Gespeichert ✓');
        if (offen && offen.id === bearbeiteter.id) beitragOeffnen(bearbeiteter);
        feedLaden(true);
        return;
      }
      var art = $('tArt').value;
      if (art === 'wunschliste' && !$('tListe').value) { f.textContent = 'Du hast noch keine (freie) Wunschliste zum Teilen.'; f.hidden = false; return; }
      var daten = { art: art, titel: titel.slice(0, 80), beschreibung: beschr.slice(0, 500) || null, inhalt: inhaltFuer(art), liste_id: art === 'wunschliste' ? $('tListe').value : null };
      r = await db.from('beitraege').insert(daten).select().single();
      if (r.error) throw r.error;
      zu($('teilenDialog')); status('Veröffentlicht ✓');
      await feedLaden(true);
    } catch (e) {
      console.warn(e); f.textContent = fehlerText(e); f.hidden = false;
    } finally { $('tSpeichern').disabled = false; }
  });

  async function beitragAktualisieren(b) {
    var r = await db.from('beitraege').update({ inhalt: inhaltFuer(b.art) }).eq('id', b.id).select().single();
    if (r.error) { status(fehlerText(r.error), true); return; }
    Object.assign(b, r.data); status('Aktualisiert ✓');
    beitragOeffnen(b); feedLaden(true);
  }
  async function beitragLoeschen(b) {
    if (!(await frage('„' + b.titel + '“ nicht mehr teilen? Likes und Kommentare werden gelöscht.' + (b.art === 'wunschliste' ? ' Die Liste selbst bleibt dir erhalten.' : ''), 'Nicht mehr teilen'))) return;
    var r = await db.from('beitraege').delete().eq('id', b.id);
    if (r.error) { status(fehlerText(r.error), true); return; }
    zu($('beitragDialog')); status('Nicht mehr geteilt ✓'); feedLaden(true);
  }

  /* =================== Filter =================== */
  document.querySelectorAll('.filter-chips .reiter-knopf').forEach(function (k) {
    k.addEventListener('click', function () {
      filterArt = k.dataset.art;
      document.querySelectorAll('.filter-chips .reiter-knopf').forEach(function (x) { x.setAttribute('aria-selected', String(x === k)); });
      feedLaden(true);
    });
  });
  $('sortierung').addEventListener('change', function () { sortierung = this.value; feedLaden(true); });
  $('mehrLaden').addEventListener('click', function () { feedLaden(false); });

  /* =================== Per Link geteilte Liste =================== */
  async function linkAnsicht(token) {
    $('ladeHinweis').hidden = true;
    var box = $('linkAnsicht'); box.hidden = false;
    if (!/^[0-9a-f-]{36}$/i.test(token)) { box.appendChild(el('p', 'gast-hinweis', 'Dieser Link ist ungültig.')); return; }
    var r = await db.rpc('liste_per_link', { p_token: token });
    if (r.error || !r.data) {
      box.appendChild(el('p', 'gast-hinweis', r.error ? fehlerText(r.error) : 'Diese Liste gibt es nicht (mehr) – vielleicht wurde der Link zurückgezogen.'));
      return;
    }
    var d = r.data, l = d.liste;
    var kopf = el('div', 'seiten-kopf');
    var t = el('div');
    var h = el('h1', null, l.emoji + ' ' + l.titel); t.appendChild(h);
    t.appendChild(el('p', null, 'Wunschliste von ' + (l.besitzer_name || 'jemandem') + ' · per Link geteilt'));
    kopf.appendChild(t); box.appendChild(kopf);
    if (l.beschreibung) box.appendChild(el('p', 'liste-beschreibung', l.beschreibung));
    if (!ich) {
      var hinweis = el('p', 'gast-hinweis');
      hinweis.innerHTML = '🎁 Du möchtest etwas davon schenken? <a href="hauptseite.html">Melde dich an</a> und öffne den Link noch einmal – dann kannst du Wünsche heimlich reservieren, damit nichts doppelt geschenkt wird.';
      box.appendChild(hinweis);
    }
    await wunschRasterZeigen(box, d.wuensche || [], { token: token, eigen: !!d.ist_besitzer });
  }

  /* =================== Start =================== */
  S.kontoChip($('kontoChip'));
  S.bereit.then(async function (s) {
    if (s) { ich = s.nutzer; profil = s.profil; namen[ich.id] = profil.name; }
    var link = params.get('link');
    if (link) { await linkAnsicht(link); return; }
    $('ladeHinweis').hidden = true;
    if (!s || !db) { $('gastHinweis').hidden = false; return; }

    $('feedAnsicht').hidden = false;
    $('meinProfil').href = 'community.html?profil=' + encodeURIComponent(profil.name);

    var pn = params.get('profil');
    if (pn) {
      var r = await db.rpc('profil_nach_name', { p_name: pn });
      var p = r.data && r.data[0];
      if (!p) { $('feed').appendChild(el('p', 'gast-hinweis', 'Dieses Profil gibt es nicht.')); return; }
      profilFilter = p; namen[p.id] = p.name;
      $('feedTitel').textContent = p.id === ich.id ? 'Mein Profil' : p.name;
      $('feedUnterzeile').textContent = p.id === ich.id ? 'Alles, was du mit der Community teilst' : 'Alles, was ' + p.name + ' mit der Community teilt';
      $('profilKarte').hidden = false;
      $('profilAvatar').textContent = (p.name || '?').slice(0, 1).toUpperCase();
      $('profilName').textContent = p.name;
      $('profilInfo').textContent = 'Mitglied seit ' + new Date(p.erstellt).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      $('meinProfil').hidden = p.id === ich.id;
      $('teilenKnopf').hidden = p.id !== ich.id;
    }
    await feedLaden(true);

    // direkter Link auf einen Beitrag (?b=…) oder Teilen-Vorgabe (?teilen=…)
    var bid = params.get('b');
    if (bid) {
      var b = beitraege.filter(function (x) { return x.id === bid; })[0];
      if (!b) { var e = await db.from('beitraege').select('*').eq('id', bid).single(); b = e.data; if (b) { await namenLaden([b.besitzer]); await likesLaden([b.id]); } }
      if (b) beitragOeffnen(b); else status('Dieser Beitrag existiert nicht mehr.', true);
    }
    var t = params.get('teilen');
    if (t && ART[t]) { teilenDialog(null, { art: t, liste: params.get('liste') }); history.replaceState(null, '', location.pathname); }
  });
})();
