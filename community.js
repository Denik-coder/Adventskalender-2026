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
  var S = window.SynthoraSitzung, D = window.SynthoraDaten, P = window.SynthoraProfil, T = window.SynthoraTeilen;
  var db = S.client;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);

  var ART = {
    wunschliste: { icon: '🎁', name: 'Wunschliste' },
    finanzen: { icon: '💰', name: 'Finanz-Auswahl' },
    wetter: { icon: '🌤️', name: 'Wetter-Orte' },
    dashboard: { icon: '⚙️', name: 'Settings-Look' }
  };
  var KACHELN = { semester: '📅 Semesterplaner', finanzen: '💰 Finanz-Hub', spiele: '🎮 Zeitvertreib', wunsch: '🎁 Wunschliste', wetter: '🌤️ Wetter & Info', zukunft: '💡 Zukunft & Ideen' };
  var SEITE = 24;

  var ich = null, profil = null;
  var namen = {};                 // id -> Name
  var stile = {};                 // id -> Namensstil (leuchtendes Namensschild)
  var avatare = {};               // id -> Profilbild-URL (leer bei privat)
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
    // zusätzlich als gut sichtbare Meldung unten (der Status oben liegt oft hinter einem offenen Fenster)
    if (t && window.SynthoraMenue && !/…$/.test(t)) window.SynthoraMenue.meldung(t, fehler);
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
    (r.data || []).forEach(function (p) { namen[p.id] = p.name; stile[p.id] = p.namensstil || null; avatare[p.id] = p.avatar_url || null; });
  }
  function profilLink(id) {
    var n = namen[id] || 'Unbekannt';
    return D.namensschild(n, stile[id], 'community.html?profil=' + encodeURIComponent(n));
  }
  /* kleines Profilbild + leuchtender Name */
  function autor(id) {
    var w = el('span', 'autor');
    w.appendChild(D.avatar(namen[id] || '?', avatare[id], 'mini'));
    w.appendChild(profilLink(id));
    return w;
  }
  function teileVon(i, alle) { return Array.isArray(i.teile) && i.teile.length ? i.teile : alle; }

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
      var ft = teileVon(i, ['waehrungen', 'aktien', 'krypto']);
      [].concat(ft.indexOf('aktien') >= 0 ? (i.aktien || []).map(function (x) { return x.s; }) : [],
                ft.indexOf('krypto') >= 0 ? (i.krypto || []).map(function (x) { return x.sym || x.n; }) : [],
                ft.indexOf('waehrungen') >= 0 ? i.waehrungen || [] : [])
        .slice(0, 10).forEach(function (t) { c.appendChild(el('span', null, t)); });
      v.appendChild(c);
      var fi = [];
      if (ft.indexOf('aktien') >= 0) fi.push((i.aktien || []).length + ' Aktien');
      if (ft.indexOf('krypto') >= 0) fi.push((i.krypto || []).length + ' Kryptos');
      if (ft.indexOf('waehrungen') >= 0) fi.push((i.waehrungen || []).length + ' Währungen' + (i.basis && i.basis !== 'EUR' ? ' (Basis ' + i.basis + ')' : ''));
      v.appendChild(el('p', 'bk-info', fi.join(' · ')));
      var lange = [].concat(ft.indexOf('aktien') >= 0 ? i.aktien || [] : [], ft.indexOf('krypto') >= 0 ? i.krypto || [] : [])
        .filter(function (a) { return a.seit; }).sort(function (x, y) { return x.seit < y.seit ? -1 : 1; })[0];
      if (lange && window.SynthoraKurse.tageSeit(lange.seit) >= 1) v.appendChild(el('p', 'bk-info bk-halten', '⏳ hält ' + lange.n + ' seit ' + window.SynthoraKurse.haltedauer(lange.seit)));
    } else if (b.art === 'wetter') {
      var c2 = el('div', 'bk-chips');
      ((i.orte || []).slice(0, 8)).forEach(function (o) { c2.appendChild(el('span', null, '📍 ' + o.n)); });
      v.appendChild(c2);
      v.appendChild(el('p', 'bk-info', (i.orte || []).length + ' Orte'));
    } else if (b.art === 'dashboard') {
      var dt = teileVon(i, ['kacheln', 'tropfen']);
      if (dt.indexOf('namensstil') >= 0 && i.namensstil) {
        var nv = el('div', 'bk-namensstil'); nv.appendChild(D.namensschild(namen[b.besitzer] || 'Name', i.namensstil)); v.appendChild(nv);
      }
      if (dt.indexOf('kacheln') >= 0) {
        var c3 = el('div', 'bk-chips');
        var k = i.kacheln || {};
        (k.reihenfolge || Object.keys(KACHELN)).forEach(function (id) {
          if ((k.aus || []).indexOf(id) >= 0 || !KACHELN[id]) return;
          c3.appendChild(el('span', null, KACHELN[id]));
        });
        v.appendChild(c3);
      }
      var di = [];
      if (dt.indexOf('kacheln') >= 0) di.push('🧩 Dashboard');
      if (dt.indexOf('tropfen') >= 0) { var t = i.tropfen; di.push(t ? (t.an === false ? '💧 Tropfen aus' : '💧 ' + (t.anzahl || 6) + ' Tropfen · Tempo ' + Math.round((t.tempo || 1) * 100) + ' %') : '💧 Standard-Tropfen'); }
      if (dt.indexOf('orchideen') >= 0) di.push('🌸 Orchideen');
      if (dt.indexOf('bienen') >= 0) { var bn = i.bienen; di.push(bn ? (bn.an === false ? '🐝 Bienen aus' : '🐝 ' + (bn.anzahl || 3) + ' Bienen') : '🐝 Standard-Bienen'); }
      if (dt.indexOf('wind') >= 0) di.push('🍃 Wind ' + Math.round(((i.wind && i.wind.staerke) != null ? i.wind.staerke : 1) * 100) + ' %');
      if (dt.indexOf('namensstil') >= 0) di.push('✨ Namensstil');
      v.appendChild(el('p', 'bk-info', di.join(' · ')));
    }
    a.appendChild(v);

    var fuss = el('div', 'bk-fuss');
    var au = el('span', 'bk-autor'); au.appendChild(document.createTextNode('von ')); au.appendChild(autor(b.besitzer));
    fuss.appendChild(au);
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
    m.appendChild(document.createTextNode('von ')); m.appendChild(autor(b.besitzer));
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
      k('📥 Übernehmen', async function () {
        var knopf = this;
        knopf.disabled = true; knopf.textContent = '⏳ Übernehme …';
        var ok = await auswahlUebernehmen(b);
        knopf.textContent = ok ? '✓ Übernommen' : '📥 Übernehmen';
        knopf.classList.toggle('erledigt', !!ok);
        knopf.disabled = false;
      });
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
      var ft = teileVon(i, ['waehrungen', 'aktien', 'krypto']);
      if (ft.indexOf('waehrungen') >= 0) gruppe(t, '💱 Währungen' + (i.basis && i.basis !== 'EUR' ? ' (Basis ' + i.basis + ')' : ''), (i.waehrungen || []).map(function (c) { return c; }));
      if (ft.indexOf('aktien') >= 0) t.appendChild(depotTabelle(i.aktien || [], b, 'aktien'));
      if (ft.indexOf('krypto') >= 0) t.appendChild(depotTabelle(i.krypto || [], b, 'krypto'));
      if (ft.length < 3) t.appendChild(el('p', 'bk-info', 'Geteilt wurde nur: ' + ft.map(function (x) { return { waehrungen: 'Währungen', aktien: 'Aktien & ETFs', krypto: 'Krypto' }[x]; }).join(', ')));
      box.appendChild(t);
    } else if (b.art === 'wetter') {
      var t2 = el('div', 'inhalt-gruppen');
      gruppe(t2, '📍 Orte', (i.orte || []).map(function (o) { return o.n + ([o.region, o.land].filter(Boolean).length ? ' · ' + [o.region, o.land].filter(Boolean).join(', ') : ''); }));
      box.appendChild(t2);
    } else if (b.art === 'dashboard') {
      var t3 = el('div', 'inhalt-gruppen');
      var dt = teileVon(i, ['kacheln', 'tropfen']);
      if (dt.indexOf('namensstil') >= 0 && i.namensstil) {
        var ng = el('div', 'inhalt-gruppe'); ng.appendChild(el('h4', null, '✨ Namensstil'));
        var nv = el('div', 'bk-namensstil gross'); var ns = D.namensschild(namen[b.besitzer] || 'Name', i.namensstil); ns.classList.add('gross'); nv.appendChild(ns);
        var nsi = D.namensstil(i.namensstil);
        ng.appendChild(nv);
        ng.appendChild(el('p', 'bk-info', 'Schrift ' + D.SCHRIFTEN[nsi.schrift].n + ' · Effekt ' + D.EFFEKTE[nsi.effekt] + ' · ' + (nsi.leuchten ? 'leuchtet' : 'leuchtet nicht')));
        t3.appendChild(ng);
      }
      var k = i.kacheln || {};
      if (dt.indexOf('kacheln') >= 0) gruppe(t3, '🧩 Kacheln (Reihenfolge)', (k.reihenfolge || Object.keys(KACHELN)).filter(function (id) { return KACHELN[id]; })
        .map(function (id) { return KACHELN[id] + ((k.aus || []).indexOf(id) >= 0 ? ' (ausgeblendet)' : ''); }));
      var tr = i.tropfen;
      if (dt.indexOf('tropfen') >= 0) gruppe(t3, '💧 Wassertropfen', !tr ? ['Standard'] : tr.an === false ? ['ausgeschaltet'] : [
        'Anzahl ' + (tr.anzahl || 6), 'Geschwindigkeit ' + Math.round((tr.tempo || 1) * 100) + ' %', 'Größe ' + Math.round((tr.groesse || 1) * 100) + ' %',
        'Häufigkeit ' + Math.round((tr.haeufigkeit || 1) * 100) + ' %', 'Sichtbar beim Fallen ' + (tr.fallSichtbar || 0.9) + ' s', 'Verschwimmen ' + (tr.verschwimmen || 1.1) + ' s']);
      if (dt.indexOf('orchideen') >= 0) {
        var oc = D.orchideen(i.orchideen);
        gruppe(t3, '🌸 Orchideen', Object.keys(D.ORCHIDEEN.plaetze).map(function (k) { return D.ORCHIDEEN.plaetze[k] + ': ' + D.orchideenName(oc[k]) + ' · Blätter ' + D.blattName(oc.blaetter[k]); }));
      }
      var bi = i.bienen;
      if (dt.indexOf('bienen') >= 0) gruppe(t3, '🐝 Bienen', !bi ? ['Standard'] : bi.an === false ? ['ausgeschaltet'] : [
        'Anzahl ' + (bi.anzahl || 3), 'Fluggeschwindigkeit ' + Math.round((bi.tempo || 1) * 100) + ' %', 'Größe ' + Math.round((bi.groesse || 1) * 100) + ' %',
        'Verweilen ' + Math.round((bi.verweilen || 1) * 100) + ' %']);
      var wi = i.wind;
      if (dt.indexOf('wind') >= 0) gruppe(t3, '🍃 Wind', !wi ? ['Standard'] : [
        'Windstärke ' + Math.round((wi.staerke != null ? wi.staerke : 1) * 100) + ' %', wi.boeen === false ? 'ohne Böen' : 'mit Böen']);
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
    if (!ws.length) { box.appendChild(el('p', 'modul-leer', 'Diese Liste ist noch leer.')); return; }
    // Top-Wünsche gesondert, dann die übrigen, erfüllte zuletzt
    var gruppen = [
      ['⭐ Top-Wünsche', ws.filter(function (w) { return w.top && !w.erfuellt; }), 'bereich-top'],
      [null, ws.filter(function (w) { return !w.top && !w.erfuellt; }), 'bereich-normal'],
      ['✓ Erfüllt', ws.filter(function (w) { return w.erfuellt; }), 'bereich-erfuellt']
    ];
    var mitTop = gruppen[0][1].length > 0;
    gruppen.forEach(function (gr) {
      if (!gr[1].length) return;
      var sec = el('section', 'wunsch-bereich ' + gr[2]);
      var titel = gr[0] || (mitTop ? '🎁 Weitere Wünsche' : null);
      if (titel) sec.appendChild(el('h3', 'wunsch-bereich-titel', titel));
      var g = el('div', 'wunsch-raster');
      gr[1].forEach(function (w) { g.appendChild(wunschKarte(w, reserv[w.id], opt)); });
      sec.appendChild(g); box.appendChild(sec);
    });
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
    var r = await db.from('wunschlisten').select('id, titel, emoji, position, herkunft').eq('besitzer', ich.id).order('position');
    return r.data || [];
  }
  function herkunftVon(b, listenTitel) {
    return { von_id: b.besitzer, von_name: namen[b.besitzer] || '', beitrag_id: b.id, liste_titel: listenTitel || b.titel, zeit: new Date().toISOString() };
  }
  /* Sammelliste für einzeln übernommene Wünsche (eine pro Nutzer, erscheint unter "📥 Übernommen") */
  async function sammelListe() {
    var r = await db.from('wunschlisten').select('id, herkunft, position').eq('besitzer', ich.id);
    var alle = r.data || [];
    var da = alle.filter(function (l) { return l.herkunft && l.herkunft.sammel; })[0];
    if (da) return da.id;
    var n = await db.from('wunschlisten').insert({ titel: 'Einzeln übernommen', emoji: '📥', position: alle.length, herkunft: { sammel: true } }).select().single();
    if (n.error) throw n.error;
    return n.data.id;
  }
  async function wunschUebernehmen(w) {
    var b = offen;
    try {
      var ziel = await sammelListe();
      var r = await db.from('wuensche').insert({ liste_id: ziel, name: w.name, link: w.link, preis: w.preis, bild_url: w.bild_url, notiz: w.notiz, top: false, position: 9999,
                                                 herkunft: herkunftVon(b, b && b.titel) });
      if (r.error) throw r.error;
      status('„' + w.name.slice(0, 40) + '“ übernommen ✓ – in deiner Wunschliste unter 📥 Übernommen');
    } catch (e) { status(fehlerText(e), true); }
  }

  async function listeKopieren(b) {
    var l = await db.from('wunschlisten').select('titel, emoji, beschreibung').eq('id', b.liste_id).single();
    var w = await db.from('wuensche').select('*').eq('liste_id', b.liste_id).order('position');
    if (l.error || w.error) { status(fehlerText(l.error || w.error), true); return; }
    if (!(await frage('Die Liste „' + l.data.titel + '“ mit ' + w.data.length + ' Wünschen als Kopie in deine Wunschliste übernehmen?', 'Übernehmen'))) return;
    var listen = await meineListen();
    var her = herkunftVon(b, l.data.titel);
    var neu = await db.from('wunschlisten').insert({ titel: l.data.titel.slice(0, 60), emoji: l.data.emoji, beschreibung: l.data.beschreibung, position: listen.length, herkunft: her }).select().single();
    if (neu.error) { status(fehlerText(neu.error), true); return; }
    var zeilen = w.data.filter(function (x) { return !x.erfuellt; }).map(function (x, n) {
      return { liste_id: neu.data.id, name: x.name, link: x.link, preis: x.preis, bild_url: x.bild_url, notiz: x.notiz, top: x.top, position: n, herkunft: her };
    });
    if (zeilen.length) { var r = await db.from('wuensche').insert(zeilen); if (r.error) { status(fehlerText(r.error), true); return; } }
    status('Liste übernommen ✓ – in deiner Wunschliste unter 📥 Übernommen');
  }

  /* Beim Übernehmen: Einstand der teilenden Person bleibt als „von…“ erhalten,
     dein eigener Einstand ist der aktuelle Kurs von heute (sonst trägt ihn der Finanz-Hub nach) */
  async function kryptoMitEinstand(liste, vonName) {
    var K = window.SynthoraKurse, jetzt = {};
    try { jetzt = await K.preiseKrypto(liste.map(function (k) { return k.id; })); } catch (e) {}
    return liste.map(function (k) {
      var x = { id: k.id, n: k.n, sym: k.sym };
      if (k.ek) { x.vonEk = k.ek; x.vonEkW = 'EUR'; x.vonSeit = k.seit || null; x.vonName = vonName; }
      var p = jetzt[k.id];
      if (p && p.original > 0) { x.ek = p.original; x.ekW = 'EUR'; x.seit = K.heute(); }
      return x;
    });
  }
  async function aktienMitEinstand(aktien, vonName) {
    var K = window.SynthoraKurse, jetzt = {};
    try { jetzt = await K.preise(aktien.map(function (a) { return a.s; })); } catch (e) {}
    return aktien.map(function (a) {
      var x = { s: a.s, n: a.n };
      if (a.ek) { x.vonEk = a.ek; x.vonEkW = a.ekW || ''; x.vonSeit = a.seit || null; x.vonName = vonName; }
      var p = jetzt[a.s];
      if (p && p.original > 0) { x.ek = p.original; x.ekW = p.waehrung || ''; x.seit = K.heute(); }
      return x;
    });
  }

  /* Aktien/Kryptos eines geteilten Beitrags – gleiche Depot-Spalten wie im Finanz-Hub:
     Kurs/Einstand · % heute/+/− heute · % gesamt/+/− gesamt (Beträge je Stück in der Kurswährung) */
  function depotTabelle(liste, b, art) {
    var K = window.SynthoraKurse, krypto = art === 'krypto', wer = namen[b.besitzer] || '';
    var g = el('div', 'inhalt-gruppe');
    g.appendChild(el('h4', null, (krypto ? '🪙 Krypto · ' : '📈 Aktien & ETFs · ') + liste.length));
    var box = el('div', 'aktien-tabelle');
    if (liste.length) {
      var kopf = el('div', 'depot-kopf'); kopf.setAttribute('aria-hidden', 'true');
      kopf.appendChild(el('span', 'dk-name', 'Name'));
      [['Kurs', 'aktuell', 'dk-kurs'], ['Kaufkurs', 'von ' + wer, 'dk-kauf'], ['% heute', '+/− heute', 'dk-heute'], ['% gesamt', '+/− gesamt', 'dk-gesamt']].forEach(function (t) {
        var sp = el('span', 'dk-spalte ' + t[2]); sp.appendChild(el('b', null, t[0])); sp.appendChild(el('small', null, t[1])); kopf.appendChild(sp);
      });
      box.appendChild(kopf);
    }
    var zeilen = {};
    function betrag(v, w) {
      if (v === null || !isFinite(v)) return '';
      var a = Math.abs(v); if (a < 0.005) { v = 0; a = 0; }
      return (v > 0 ? '+' : v < 0 ? '−' : '±') + (a >= 1000 ? D.zahl(a, 0) : a === 0 || a >= 0.01 ? D.zahl(a, 2) : D.preis(a)) + ' ' + w;
    }
    function absKl(v) { return 'd-abs ' + (v === null || !isFinite(v) ? '' : v > 0 ? 'hoch' : v < 0 ? 'runter' : 'gleich'); }
    liste.forEach(function (a) {
      var key = krypto ? a.id : a.s;
      var z = el('div', 'zeile depot klickbar');
      z.tabIndex = 0; z.setAttribute('role', 'button'); z.setAttribute('aria-label', a.n + ': Kursverlauf anzeigen'); z.title = 'Kursverlauf anzeigen';
      z.appendChild(el('span', 'marke', krypto ? String(a.sym || a.n).toUpperCase().slice(0, 4) : a.s.split('.')[0].slice(0, 4)));
      var m = el('span', 'mitte'); m.appendChild(el('b', null, a.n)); m.appendChild(el('small', null, krypto ? (a.sym || '') : a.s));
      if (a.seit) { var sd = el('small', 'd-seit', '📅 ' + K.datum(a.seit) + ' · ' + K.haltedauer(a.seit)); sd.title = wer + ' hält ' + a.n + ' seit ' + K.datum(a.seit); m.appendChild(sd); }
      z.appendChild(m);
      var k1 = el('span', 'd-spalte d-kurs'); var w = el('span', 'wert'); w.innerHTML = '<i class="lade"></i>'; k1.appendChild(w);
      z.appendChild(k1);
      var kk = el('span', 'd-spalte d-kauf');
      var ekEl = el('span', 'd-ek' + (a.ek ? '' : ' fehlt'), a.ek ? D.preis(a.ek) + ' ' + (krypto ? '€' : a.ekW === 'USD' ? '$' : a.ekW || '') : '–');
      ekEl.title = a.ek ? 'Kaufkurs von ' + wer : 'Kein Kaufkurs gespeichert';
      kk.appendChild(ekEl); z.appendChild(kk);
      var k2 = el('span', 'd-spalte d-heute'); var ch = el('span', 'ch leer'); var ah = el('small', 'd-abs'); k2.appendChild(ch); k2.appendChild(ah); z.appendChild(k2);
      var k3 = el('span', 'd-spalte d-gesamt'); var cg = el('span', 'ch leer'); var ag = el('small', 'd-abs'); k3.appendChild(cg); k3.appendChild(ag); z.appendChild(k3);
      function oeffnen() { K.chart({ art: krypto ? 'krypto' : 'aktie', s: a.s, id: a.id, sym: a.sym, n: a.n, ek: a.ek, ekW: krypto ? 'EUR' : a.ekW, seit: a.seit, einstandText: 'Kaufkurs ' + wer }); }
      z.addEventListener('click', oeffnen);
      z.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === z) { e.preventDefault(); oeffnen(); } });
      zeilen[key] = { a: a, w: w, ch: ch, ah: ah, cg: cg, ag: ag };
      box.appendChild(z);
    });
    if (!liste.length) box.appendChild(el('span', 'leer', '–'));
    g.appendChild(box);
    if (liste.some(function (a) { return !a.ek; })) {
      g.appendChild(el('p', 'bk-info', b.besitzer === ich.id
        ? 'Tipp: Kaufkurse werden in geteilten Watchlists automatisch ergänzt, sobald du den Finanz-Hub öffnest.'
        : 'Fehlende Kaufkurse ergänzt Synthora automatisch, sobald ' + wer + ' den Finanz-Hub öffnet – übernommene Watchlists bekommen sie dann auch.'));
    }
    (krypto ? K.preiseKrypto(Object.keys(zeilen)) : K.preise(Object.keys(zeilen))).then(function (p) {
      Object.keys(zeilen).forEach(function (key) {
        var r = zeilen[key], k = p[key];
        if (!k) { r.w.textContent = '–'; r.w.classList.add('fehlt'); return; }
        var wa = krypto ? '€' : (k.waehrung || '');
        r.w.textContent = D.preis(k.original) + ' ' + wa;
        if (k.ch !== null && isFinite(k.ch)) {
          r.ch.className = 'ch ' + K.chKlasse(k.ch); r.ch.textContent = K.prozent(k.ch);
          var hv = k.original - k.original / (1 + k.ch / 100); r.ah.textContent = betrag(hv, wa); r.ah.className = absKl(hv);
        }
        if (r.a.ek && (krypto || !r.a.ekW || !k.waehrung || r.a.ekW === k.waehrung)) {
          var x = K.seitEinstand(k.original, r.a.ek);
          r.cg.className = 'ch ' + K.chKlasse(x); r.cg.textContent = K.prozent(x); r.cg.title = 'Veränderung seit dem Kauf';
          var gv = k.original - r.a.ek; r.ag.textContent = betrag(gv, wa); r.ag.className = absKl(gv);
        }
      });
    });
    return g;
  }

  async function auswahlUebernehmen(b) {
    var teil = b.art;
    var eigene = JSON.parse(JSON.stringify((profil.einstellungen || {})[teil] || {}));
    // Nur den Bereich "übernommen" ergänzen – die eigene Auswahl (oder deren Standard) bleibt unberührt
    var bloecke = Array.isArray(eigene.uebernommen) ? eigene.uebernommen : [];
    var i = b.inhalt || {};
    var block = {
      id: b.id, von_id: b.besitzer, von_name: namen[b.besitzer] || '', titel: b.titel, zeit: new Date().toISOString(),
      inhalt: teil === 'finanzen'
        ? { waehrungen: (i.waehrungen || []).slice(0, 15), aktien: await aktienMitEinstand((i.aktien || []).slice(0, 20), namen[b.besitzer] || ''), krypto: await kryptoMitEinstand((i.krypto || []).slice(0, 15), namen[b.besitzer] || '') }
        : { orte: (i.orte || []).slice(0, 12) }
    };
    var schon = bloecke.some(function (x) { return x.id === b.id; });
    bloecke = bloecke.filter(function (x) { return x.id !== b.id; });
    bloecke.unshift(block);
    if (bloecke.length > 8) bloecke = bloecke.slice(0, 8);
    eigene.uebernommen = bloecke;
    try {
      var o = {}; o[teil] = eigene;
      profil.einstellungen = await S.speichern(o);
      status((schon ? 'Aktualisiert' : 'Übernommen') + ' ✓ – siehe ' + (teil === 'finanzen' ? 'Finanz-Hub' : 'Wetter') + ' unter 📥 Übernommen');
      return true;
    } catch (e) { status(fehlerText(e), true); return false; }
  }

  async function lookUebernehmen(b) {
    var i = b.inhalt || {}, dt = teileVon(i, ['kacheln', 'tropfen']);
    var teile = dt.filter(function (x) { return i[x]; });
    var namenT = { kacheln: 'Dashboard-Kacheln', orchideen: 'Orchideen-Farben', tropfen: 'Regentropfen', bienen: 'Bienen', wind: 'Wind', namensstil: 'Namensstil' };
    if (!teile.length) { status('In diesem Beitrag ist nichts zum Übernehmen.', true); return; }
    if (!(await frage(teile.map(function (x) { return namenT[x]; }).join(', ') + ' von „' + b.titel + '“ für dich übernehmen? Deine bisherigen Einstellungen dafür werden ersetzt.', 'Übernehmen'))) return;
    var o = {};
    if (teile.indexOf('kacheln') >= 0) o.kacheln = i.kacheln;
    ['orchideen', 'tropfen', 'bienen', 'wind'].forEach(function (x) { if (teile.indexOf(x) >= 0) o[x] = x === 'orchideen' ? D.orchideen(i[x]) : i[x]; });
    try {
      if (Object.keys(o).length) profil.einstellungen = await S.speichern(o);
      if (teile.indexOf('namensstil') >= 0) {
        var ns = D.namensstil(i.namensstil);
        var r = await db.from('profile').update({ namensstil: ns }).eq('id', ich.id).select('id').single();
        if (r.error) throw r.error;
        profil.namensstil = ns; stile[ich.id] = ns;
      }
      status('Übernommen ✓ – ' + teile.map(function (x) { return namenT[x]; }).join(', '));
    } catch (e) { status(fehlerText(e), true); }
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
    kopf.appendChild(autor(k.besitzer));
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
    var listen = (await meineListen()).filter(function (l) { return !l.herkunft; });   // übernommene Listen kann man nicht teilen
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
  var teileFeld = null;
  function quelle(art) {
    var q = JSON.parse(JSON.stringify(T.quelleAus(art, profil) || {}));
    delete q.uebernommen;                    // Übernommenes von anderen wird nicht weitergeteilt
    return q;
  }
  function artGeaendert(start) {
    var art = $('tArt').value;
    $('tListeFeld').hidden = !!bearbeiteter || art !== 'wunschliste';
    $('tTeile').innerHTML = '';
    teileFeld = bearbeiteter ? null : T.teileFeld(art, quelle(art));
    if (teileFeld) $('tTeile').appendChild(teileFeld);
    if (!bearbeiteter && (!$('tTitelFeld').value || !start)) {
      var name = profil.name;
      var vor = { wunschliste: ($('tListe').selectedOptions[0] && $('tListe').selectedOptions[0].dataset.titel) || 'Meine Wunschliste',
                  finanzen: 'Watchlist von ' + name, wetter: 'Wetter-Orte von ' + name, dashboard: 'Look von ' + name }[art];
      $('tTitelFeld').value = vor;
    }
  }
  $('tArt').addEventListener('change', function () { artGeaendert(false); });
  $('tListe').addEventListener('change', function () { if (!bearbeiteter) artGeaendert(false); });
  $('tAbbrechen').addEventListener('click', function () { zu($('teilenDialog')); });
  $('teilenKnopf').addEventListener('click', function () { teilenDialog(); });

  function inhaltFuer(art, teile) {
    if (art === 'wunschliste') return {};
    var alle = (T.TEILE[art] || []).map(function (t) { return t.key; });
    return T.inhalt(art, teile && teile.length ? teile : alle, quelle(art));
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
      var gew = teileFeld ? teileFeld.gewaehlt() : [];
      if (T.TEILE[art] && !gew.length) { f.textContent = 'Bitte mindestens einen Teil auswählen.'; f.hidden = false; return; }
      var daten = { art: art, titel: titel.slice(0, 80), beschreibung: beschr.slice(0, 500) || null, inhalt: inhaltFuer(art, gew), liste_id: art === 'wunschliste' ? $('tListe').value : null };
      r = await db.from('beitraege').insert(daten).select().single();
      if (r.error) throw r.error;
      zu($('teilenDialog')); status('Veröffentlicht ✓');
      await feedLaden(true);
    } catch (e) {
      console.warn(e); f.textContent = fehlerText(e); f.hidden = false;
    } finally { $('tSpeichern').disabled = false; }
  });

  async function beitragAktualisieren(b) {
    var r = await db.from('beitraege').update({ inhalt: inhaltFuer(b.art, (b.inhalt || {}).teile) }).eq('id', b.id).select().single();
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

  /* =================== Mitglieder =================== */
  var mitglieder = [];
  function seit(iso) { return iso ? 'Mitglied seit ' + new Date(iso).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }) : ''; }
  async function mitgliederAnsicht() {
    $('mitgliederAnsicht').hidden = false;
    var box = $('mitgliederListe');
    box.innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    var r = await db.rpc('mitglieder');
    box.innerHTML = '';
    if (r.error) { box.appendChild(el('p', 'gast-hinweis', /mitglieder/.test(r.error.message || '') ? 'Die Mitgliederliste braucht supabase-profil-clubs.sql.' : fehlerText(r.error))); return; }
    mitglieder = (r.data || []).slice();
    mitglieder.forEach(function (m) { if (m.id === ich.id) m.online = true; namen[m.id] = m.name; stile[m.id] = m.namensstil || null; avatare[m.id] = m.avatar_url || null; });
    mitglieder.sort(function (x, y) { return (y.online - x.online) || x.name.localeCompare(y.name, 'de'); });
    var on = mitglieder.filter(function (m) { return m.online; }).length;
    $('mitgliederInfo').textContent = mitglieder.length + (mitglieder.length === 1 ? ' Mitglied' : ' Mitglieder') + ' · ' + on + ' online';
    mitgliederZeigen();
  }
  function mitgliederZeigen() {
    var q = $('mitgliederSuche').value.trim().toLowerCase();
    var box = $('mitgliederListe'); box.innerHTML = '';
    var liste = mitglieder.filter(function (m) { return !q || m.name.toLowerCase().indexOf(q) >= 0 || (m.club_name || '').toLowerCase().indexOf(q) >= 0; });
    liste.forEach(function (m) {
      var z = el('div', 'mitglied-zeile' + (m.id === ich.id ? ' ich' : ''));
      var url = 'community.html?profil=' + encodeURIComponent(m.name);
      z.addEventListener('click', function (e) { if (!e.target.closest('a')) location.href = url; });
      z.appendChild(D.avatar(m.name, m.avatar_url, 'klein', !!m.online));
      var mitte = el('div', 'mitglied-mitte');
      mitte.appendChild(D.namensschild(m.name, m.namensstil, url));
      mitte.appendChild(el('small', null, (m.online ? '🟢 online · ' : '') + seit(m.erstellt) + (m.id === ich.id ? ' · das bist du' : '')));
      z.appendChild(mitte);
      var c = P.clubChip(m, true);
      z.appendChild(c || el('span', 'kein-club', 'kein Club'));
      box.appendChild(z);
    });
    if (!liste.length) box.appendChild(el('p', 'modul-leer', 'Niemand gefunden.'));
  }
  $('mitgliederSuche').addEventListener('input', mitgliederZeigen);

  /* =================== Clubs =================== */
  var SYMBOLE = ['🛡️', '🦉', '🐺', '🦊', '🐉', '🦁', '🚀', '🎮', '📚', '🎵', '⚽', '🎨', '💻', '🌙', '🔥', '🌿', '🍕', '🏆', '💎', '⚡'];
  var clubs = [], mitgliedschaften = [], meinClub = null;
  async function clubsDatenLaden() {
    var a = await db.from('clubs').select('*').order('erstellt', { ascending: true });
    if (a.error) throw a.error;
    var b = await db.from('club_mitglieder').select('nutzer, club_id, beigetreten').order('beigetreten', { ascending: true });
    if (b.error) throw b.error;
    clubs = a.data || []; mitgliedschaften = b.data || [];
    var m = mitgliedschaften.filter(function (x) { return x.nutzer === ich.id; })[0];
    meinClub = m ? m.club_id : null;
    await namenLaden(mitgliedschaften.map(function (x) { return x.nutzer; }).concat(clubs.map(function (c) { return c.anfuehrer; })));
  }
  function mitgliederVon(id) { return mitgliedschaften.filter(function (x) { return x.club_id === id; }); }
  function clubFehler(e) {
    var m = (e && e.message) || '';
    if (/relation .*club|does not exist|could not find/i.test(m)) return 'Die Clubs brauchen supabase-profil-clubs.sql.';
    if (/Club|Clubanführer|Nachricht|anmelden|warten|Person/.test(m)) return m;
    return 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
  }
  function anfuehrerZeile(c) {
    var z = el('div', 'club-anfuehrer');
    z.appendChild(el('span', 'krone', '👑'));
    z.appendChild(el('span', 'anfuehrer-label', 'Clubanführer'));
    if (c.anfuehrer) z.appendChild(autor(c.anfuehrer)); else z.appendChild(el('span', null, '–'));
    return z;
  }
  async function clubsAnsicht() {
    $('clubsAnsicht').hidden = false;
    var box = $('clubListe');
    box.innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    try { await clubsDatenLaden(); } catch (e) { box.innerHTML = ''; box.appendChild(el('p', 'gast-hinweis', clubFehler(e))); $('clubGruendenKnopf').hidden = true; return; }
    box.innerHTML = '';
    $('clubGruendenKnopf').hidden = !!meinClub;
    var sortiert = clubs.slice().sort(function (x, y) { return (y.id === meinClub) - (x.id === meinClub) || mitgliederVon(y.id).length - mitgliederVon(x.id).length; });
    sortiert.forEach(function (c) {
      var k = el('article', 'club-karte' + (c.id === meinClub ? ' mein-club' : ''));
      var kopf = el('div', 'club-karte-kopf');
      kopf.appendChild(el('span', 'club-symbol gross', c.symbol));
      var t = el('div');
      t.appendChild(el('h3', null, c.name));
      t.appendChild(el('small', null, '👥 ' + mitgliederVon(c.id).length + ' Mitglied' + (mitgliederVon(c.id).length === 1 ? '' : 'er') + (c.id === meinClub ? ' · dein Club' : '')));
      kopf.appendChild(t);
      k.appendChild(kopf);
      if (c.beschreibung) k.appendChild(el('p', 'club-beschreibung', c.beschreibung));
      k.appendChild(anfuehrerZeile(c));
      var akt = el('div', 'club-aktionen');
      var an = el('a', 'mini-knopf', c.id === meinClub ? '💬 Zum Club-Chat' : 'Ansehen'); an.href = 'community.html?club=' + encodeURIComponent(c.id);
      akt.appendChild(an);
      if (c.id !== meinClub) {
        var b = el('button', 'knopf knopf--klein', meinClub ? 'Wechseln' : 'Beitreten'); b.type = 'button';
        b.addEventListener('click', function () { beitreten(c); });
        akt.appendChild(b);
      }
      k.appendChild(akt);
      box.appendChild(k);
    });
    if (!clubs.length) {
      var l = el('div', 'listen-leer');
      l.appendChild(el('p', null, 'Noch keine Clubs – gründe den ersten!'));
      var g = el('button', 'knopf knopf--klein', '+ Club gründen'); g.type = 'button'; g.addEventListener('click', clubGruendenDialog);
      l.appendChild(g); box.appendChild(l);
    }
  }
  async function beitreten(c) {
    try {
      if (meinClub && meinClub !== c.id) {
        var alt = clubs.filter(function (x) { return x.id === meinClub; })[0];
        if (!(await frage('Du bist schon in „' + (alt ? alt.name : 'einem Club') + '“. Dort austreten und „' + c.name + '“ beitreten?', 'Wechseln'))) return;
        var v = await db.rpc('club_verlassen'); if (v.error) throw v.error;
      }
      var r = await db.rpc('club_beitreten', { p_club: c.id });
      if (r.error) throw r.error;
      location.href = 'community.html?club=' + encodeURIComponent(c.id);
    } catch (e) { status(clubFehler(e), true); }
  }

  /* Club gründen / bearbeiten */
  var clubBearbeiten = null, cdSymbol = SYMBOLE[0];
  (function symboleZeigen() {
    SYMBOLE.forEach(function (sy) {
      var b = el('button', null, sy); b.type = 'button'; b.setAttribute('aria-label', 'Symbol ' + sy);
      b.addEventListener('click', function () { cdSymbol = sy; symbolMarkieren(); });
      $('cdSymbole').appendChild(b);
    });
  })();
  function symbolMarkieren() { $('cdSymbole').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === cdSymbol)); }); }
  function clubGruendenDialog(c) {
    clubBearbeiten = c && c.id ? c : null;
    $('cdTitel').textContent = clubBearbeiten ? 'Club bearbeiten' : 'Club gründen';
    $('cdSpeichern').textContent = clubBearbeiten ? 'Speichern' : 'Gründen';
    $('cdName').value = clubBearbeiten ? clubBearbeiten.name : '';
    $('cdName').disabled = !!clubBearbeiten;
    $('cdBeschreibung').value = clubBearbeiten ? clubBearbeiten.beschreibung || '' : '';
    cdSymbol = clubBearbeiten ? clubBearbeiten.symbol : SYMBOLE[0];
    symbolMarkieren();
    $('cdFehler').hidden = true;
    auf($('clubDialog'), clubBearbeiten ? '#cdBeschreibung' : '#cdName');
  }
  $('clubGruendenKnopf').addEventListener('click', function () { clubGruendenDialog(); });
  $('cdAbbrechen').addEventListener('click', function () { zu($('clubDialog')); });
  $('clubForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = $('cdFehler'); f.hidden = true;
    var name = $('cdName').value.trim(), beschr = $('cdBeschreibung').value.trim();
    if (!clubBearbeiten && (name.length < 3 || name.length > 30)) { f.textContent = 'Der Name braucht 3–30 Zeichen.'; f.hidden = false; return; }
    if (/[<>]/.test(name)) { f.textContent = 'Bitte keine spitzen Klammern im Namen.'; f.hidden = false; return; }
    $('cdSpeichern').disabled = true;
    try {
      if (clubBearbeiten) {
        var b = await db.rpc('club_bearbeiten', { p_beschreibung: beschr.slice(0, 300), p_symbol: cdSymbol });
        if (b.error) throw b.error;
        zu($('clubDialog')); location.reload(); return;
      }
      var r = await db.rpc('club_gruenden', { p_name: name, p_beschreibung: beschr.slice(0, 300) || null, p_symbol: cdSymbol });
      if (r.error) throw r.error;
      zu($('clubDialog'));
      location.href = 'community.html?club=' + encodeURIComponent(r.data);
    } catch (err) { f.textContent = clubFehler(err); f.hidden = false; }
    finally { $('cdSpeichern').disabled = false; }
  });

  /* Ein Club: Mitglieder + Chat */
  var chatLetzte = 0, chatTimer = null, chatBox = null, chatClub = null;
  async function clubAnsicht(id) {
    var box = $('clubAnsicht'); box.hidden = false; box.innerHTML = '<p class="modul-leer"><i class="lade"></i></p>';
    try { await clubsDatenLaden(); } catch (e) { box.innerHTML = ''; box.appendChild(el('p', 'gast-hinweis', clubFehler(e))); return; }
    var c = clubs.filter(function (x) { return x.id === id; })[0];
    box.innerHTML = '';
    if (!c) { box.appendChild(el('p', 'gast-hinweis', 'Diesen Club gibt es nicht (mehr).')); return; }
    var drin = meinClub === c.id, binAnfuehrer = c.anfuehrer === ich.id;
    var ms = mitgliederVon(c.id);

    var kopf = el('div', 'seiten-kopf club-kopf');
    var t = el('div', 'club-titel');
    t.appendChild(el('span', 'club-symbol riesig', c.symbol));
    var tt = el('div');
    tt.appendChild(el('h1', null, c.name));
    tt.appendChild(el('p', null, '👥 ' + ms.length + ' Mitglied' + (ms.length === 1 ? '' : 'er') + ' · gegründet ' + new Date(c.erstellt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })));
    t.appendChild(tt);
    kopf.appendChild(t);
    var akt = el('div', 'seiten-aktionen');
    var zur = el('a', 'mini-knopf', '← Alle Clubs'); zur.href = 'community.html?ansicht=clubs'; akt.appendChild(zur);
    if (binAnfuehrer) { var be = el('button', 'mini-knopf', '✎ Bearbeiten'); be.type = 'button'; be.addEventListener('click', function () { clubGruendenDialog(c); }); akt.appendChild(be); }
    if (drin) {
      var raus = el('button', 'mini-knopf gefahr', '🚪 Verlassen'); raus.type = 'button';
      raus.addEventListener('click', async function () {
        var text = ms.length <= 1 ? 'Du bist das letzte Mitglied – der Club „' + c.name + '“ wird dabei gelöscht. Wirklich verlassen?'
          : binAnfuehrer ? 'Du bist Clubanführer. Wenn du gehst, übernimmt das Mitglied, das am längsten dabei ist. Wirklich verlassen?'
          : '„' + c.name + '“ wirklich verlassen?';
        if (!(await frage(text, 'Verlassen'))) return;
        var r = await db.rpc('club_verlassen');
        if (r.error) { status(clubFehler(r.error), true); return; }
        location.href = 'community.html?ansicht=clubs';
      });
      akt.appendChild(raus);
    } else {
      var rein = el('button', 'knopf knopf--klein', meinClub ? 'Zu diesem Club wechseln' : 'Beitreten'); rein.type = 'button';
      rein.addEventListener('click', function () { beitreten(c); });
      akt.appendChild(rein);
    }
    kopf.appendChild(akt);
    box.appendChild(kopf);
    if (c.beschreibung) box.appendChild(el('p', 'liste-beschreibung', c.beschreibung));

    var lay = el('div', 'club-layout');
    // Mitglieder (Anführer zuerst, hervorgehoben)
    var mBox = el('section', 'club-mitglieder');
    mBox.appendChild(el('h2', null, '👥 Mitglieder'));
    await namenLaden(ms.map(function (m) { return m.nutzer; }));
    var on = {};
    try { var o = await db.rpc('profilnamen', { ids: ms.map(function (m) { return m.nutzer; }) }); (o.data || []).forEach(function (x) { on[x.id] = !!x.online; }); } catch (e) {}
    ms.slice().sort(function (x, y) { return (y.nutzer === c.anfuehrer) - (x.nutzer === c.anfuehrer); }).forEach(function (m) {
      var istA = m.nutzer === c.anfuehrer;
      var z = el('div', 'club-mitglied' + (istA ? ' ist-anfuehrer' : ''));
      z.appendChild(D.avatar(namen[m.nutzer] || '?', avatare[m.nutzer], 'klein', on[m.nutzer]));
      var mitte = el('div', 'mitglied-mitte');
      mitte.appendChild(profilLink(m.nutzer));
      mitte.appendChild(el('small', null, istA ? '👑 Clubanführer' : 'dabei seit ' + new Date(m.beigetreten).toLocaleDateString('de-DE')));
      z.appendChild(mitte);
      if (binAnfuehrer && !istA) {
        var u = el('button', 'mini-knopf klein', '👑 Übergeben'); u.type = 'button'; u.title = 'Clubführung an ' + (namen[m.nutzer] || '') + ' übergeben';
        u.addEventListener('click', async function () {
          if (!(await frage('Die Clubführung an ' + (namen[m.nutzer] || 'dieses Mitglied') + ' übergeben? Du bist danach normales Mitglied.', 'Übergeben'))) return;
          var r = await db.rpc('club_anfuehrer_uebergeben', { p_neu: m.nutzer });
          if (r.error) { status(clubFehler(r.error), true); return; }
          clubAnsicht(c.id);
        });
        z.appendChild(u);
      }
      mBox.appendChild(z);
    });
    lay.appendChild(mBox);

    // Chat
    var cBox = el('section', 'club-chat');
    cBox.appendChild(el('h2', null, '💬 Club-Chat'));
    if (!drin) {
      cBox.appendChild(el('p', 'chat-gesperrt', '🔒 Den Chat sehen nur Mitglieder. Tritt bei, um mitzulesen und mitzuschreiben.'));
    } else {
      chatBox = el('div', 'chat-verlauf'); chatBox.setAttribute('role', 'log'); chatBox.setAttribute('aria-live', 'polite');
      cBox.appendChild(chatBox);
      var form = el('form', 'chat-form');
      var ta = document.createElement('textarea'); ta.rows = 1; ta.maxLength = 1000; ta.placeholder = 'Nachricht an den Club …'; ta.setAttribute('aria-label', 'Nachricht');
      var send = el('button', 'knopf knopf--klein', 'Senden'); send.type = 'submit';
      form.appendChild(ta); form.appendChild(send);
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var text = ta.value.trim(); if (!text) return;
        send.disabled = true;
        var r = await db.rpc('club_schreiben', { p_text: text });
        send.disabled = false;
        if (r.error) { status(clubFehler(r.error), true); return; }
        ta.value = '';
        await chatLaden();
        ta.focus();
      });
      cBox.appendChild(form);
      chatClub = c.id; chatLetzte = 0;
      await chatLaden();
      clearInterval(chatTimer);
      chatTimer = setInterval(function () { if (!document.hidden) chatLaden(); }, 4000);
    }
    lay.appendChild(cBox);
    box.appendChild(lay);
  }
  var chatLaedt = false;
  async function chatLaden() {
    if (!chatBox || chatLaedt) return;
    chatLaedt = true;
    try {
      var r = await db.from('club_nachrichten').select('*').eq('club_id', chatClub).gt('id', chatLetzte).order('id', { ascending: true }).limit(200);
      if (r.error) return;
      var neu = r.data || [];
      if (!neu.length) { if (!chatLetzte && !chatBox.children.length) chatBox.appendChild(el('p', 'modul-leer chat-leer', 'Noch keine Nachrichten – sag Hallo! 👋')); return; }
      var leer = chatBox.querySelector('.chat-leer'); if (leer) leer.remove();
      await namenLaden(neu.map(function (n) { return n.autor; }).filter(Boolean));
      var unten = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 60;
      neu.forEach(function (n) {
        chatLetzte = Math.max(chatLetzte, n.id);
        if (n.art === 'system') { chatBox.appendChild(el('p', 'chat-system', n.text + ' · ' + wann(n.erstellt))); return; }
        var m = el('div', 'chat-nachricht' + (n.autor === ich.id ? ' von-mir' : ''));
        var k = el('div', 'chat-kopf');
        if (n.autor) k.appendChild(autor(n.autor)); else k.appendChild(el('span', null, 'Gelöschtes Konto'));
        k.appendChild(el('span', 'k-zeit', wann(n.erstellt)));
        m.appendChild(k);
        m.appendChild(el('p', 'chat-text', n.text));
        chatBox.appendChild(m);
      });
      if (unten || chatLetzte === neu[neu.length - 1].id) chatBox.scrollTop = chatBox.scrollHeight;
    } finally { chatLaedt = false; }
  }

  /* =================== Start =================== */
  S.kontoChip($('kontoChip'));
  function reiterMarkieren(bereich) {
    $('communityReiter').hidden = false;
    $('communityReiter').querySelectorAll('a').forEach(function (a) {
      var an = a.dataset.bereich === bereich;
      a.classList.toggle('aktiv', an);
      if (an) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  S.bereit.then(async function (s) {
    if (s) { ich = s.nutzer; profil = s.profil; namen[ich.id] = profil.name; stile[ich.id] = profil.namensstil || null; avatare[ich.id] = profil.avatar_url || null; }
    var link = params.get('link');
    if (link) { await linkAnsicht(link); return; }
    $('ladeHinweis').hidden = true;
    if (!s || !db) { $('gastHinweis').hidden = false; return; }

    var ansicht = params.get('ansicht'), clubId = params.get('club');
    if (clubId) { reiterMarkieren('clubs'); await clubAnsicht(clubId); return; }
    if (ansicht === 'mitglieder') { reiterMarkieren('mitglieder'); await mitgliederAnsicht(); return; }
    if (ansicht === 'clubs') { reiterMarkieren('clubs'); await clubsAnsicht(); return; }

    reiterMarkieren(params.get('profil') ? 'mitglieder' : 'feed');
    $('feedAnsicht').hidden = false;
    $('meinProfil').href = 'community.html?profil=' + encodeURIComponent(profil.name);

    var pn = params.get('profil');
    if (pn) {
      var p = null;
      try { p = await P.laden(pn); } catch (e) {
        var alt = await db.rpc('profil_nach_name', { p_name: pn });      // falls nur ältere Funktion vorhanden
        p = alt.data && alt.data[0];
      }
      if (!p) { $('feed').appendChild(el('p', 'gast-hinweis', 'Dieses Profil gibt es nicht.')); return; }
      profilFilter = p; namen[p.id] = p.name; stile[p.id] = p.namensstil || stile[p.id] || null; avatare[p.id] = p.avatar_url || null;
      var eigen = p.id === ich.id;
      if (eigen) p.online = true;
      $('feedTitel').textContent = eigen ? 'Mein Profil' : 'Profil';
      $('feedUnterzeile').textContent = eigen ? 'So sehen dich die anderen Mitglieder' : 'Was ' + p.name + ' mit der Community teilt';
      $('profilKarte').hidden = false;
      $('profilBeitraegeTitel').hidden = false;
      $('profilKopf').innerHTML = ''; $('profilKopf').appendChild(P.kopf(p));
      if (eigen) {
        var bt = el('button', 'mini-knopf profil-bearbeiten', '⚙️ Profil bearbeiten'); bt.type = 'button';
        bt.addEventListener('click', function () { if (window.SynthoraSettings) window.SynthoraSettings.oeffne('profilbild'); });
        $('profilKopf').appendChild(bt);
      }
      $('profilUeber').innerHTML = ''; $('profilUeber').appendChild(P.ueberMich(p, eigen));
      $('meinProfil').hidden = eigen;
      $('teilenKnopf').hidden = !eigen;
      document.addEventListener('synthora:profil', function () { if (eigen) location.reload(); });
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
