/* =====================================================================
   Synthora – Wunschlisten
   * mehrere Listen pro Konto (Tabelle wunschlisten), Wünsche (Tabelle wuensche)
   * Bilder hochladen (Supabase Storage "wunschbilder") oder Bild-Link
   * "Infos holen": Name/Bild/Preis aus Shop-Link (Edge Function "link-info")
   * Top-Wünsche ⭐, Erfüllt ✓, Gesamtpreis
   * einmaliger Import der Adventskalender-Wünsche (wunschliste-bestand.json)
   Datenbank: supabase-wunschliste.sql
   ===================================================================== */
(function () {
  'use strict';
  var S = window.SynthoraSitzung, D = window.SynthoraDaten;
  var $ = function (id) { return document.getElementById(id); };
  var db = S.client;

  var EMOJIS = ['🎁', '🎄', '🎂', '📱', '🏠', '👕', '🎮', '📚', '🎧', '✈️', '⚽', '🍳', '💄', '🧸', '🔧', '💡'];
  var BUCKET = 'wunschbilder';
  var MAX_BILD_PX = 1200;

  var nutzer = null, profil = null;
  var listen = [], wuensche = [], aktiveId = null;
  var STAND_KEY = 'synthora-wunschliste-aktiv';

  /* =================== kleine Helfer =================== */
  function euro(v) { return v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
  function sichereUrl(u) { return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null; }
  function bildQuelle(u) { return sichereUrl(u) || (typeof u === 'string' && /^bilder\/[A-Za-z0-9._-]+$/.test(u) ? u : null); }
  function status(t, fehler) {
    var s = $('speicherStatus'); s.textContent = t || ''; s.classList.toggle('fehler', !!fehler);
    clearTimeout(status.t); if (t && !fehler) status.t = setTimeout(function () { s.textContent = ''; }, 2500);
  }
  function fehlerText(e) {
    var m = (e && e.message) || '';
    if (/Maximal/.test(m)) return m;
    if (/relation .* does not exist|could not find the table/i.test(m)) return 'Die Wunschlisten-Tabellen fehlen noch (supabase-wunschliste.sql ausführen).';
    return 'Das hat nicht geklappt. Bitte noch einmal versuchen.';
  }
  function preisLesen(s) {
    s = String(s || '').trim().replace(/[€\s]/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) && n >= 0 && n < 1e8 ? Math.round(n * 100) / 100 : NaN;
  }

  /* =================== Dialoge =================== */
  var letzterFokus = null;
  function dialogAuf(d, fokus) {
    letzterFokus = document.activeElement;
    d.classList.add('offen'); d.setAttribute('aria-hidden', 'false');
    setTimeout(function () { var f = fokus && d.querySelector(fokus); if (f) f.focus(); }, 60);
  }
  function dialogZu(d) {
    d.classList.remove('offen'); d.setAttribute('aria-hidden', 'true');
    if (letzterFokus && letzterFokus.focus) letzterFokus.focus();
  }
  function schliessen(d) {
    if (d.id === 'wunschDialog') wunschDialogZu(false);              // räumt ungenutzte Uploads auf
    else if (d.id === 'frageDialog') $('frageNein').click();
    else dialogZu(d);
  }
  document.querySelectorAll('.dialog').forEach(function (d) {
    d.addEventListener('mousedown', function (e) { if (e.target === d) schliessen(d); });
    var zu = d.querySelector('.dialog-zu'); if (zu) zu.addEventListener('click', function () { schliessen(d); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') document.querySelectorAll('.dialog.offen').forEach(schliessen);
  });

  function frage(text, knopfText) {
    return new Promise(function (fertig) {
      var d = $('frageDialog');
      $('frageText').textContent = text;
      $('frageJa').textContent = knopfText || 'Löschen';
      function ende(ja) { $('frageJa').onclick = $('frageNein').onclick = null; dialogZu(d); fertig(ja); }
      $('frageJa').onclick = function () { ende(true); };
      $('frageNein').onclick = function () { ende(false); };
      dialogAuf(d, '#frageNein');
    });
  }

  /* =================== Laden =================== */
  async function laden() {
    var a = await db.from('wunschlisten').select('*').eq('besitzer', nutzer.id).order('position').order('erstellt');
    if (a.error) throw a.error;
    var b = await db.from('wuensche').select('*').eq('besitzer', nutzer.id).order('position').order('erstellt');
    if (b.error) throw b.error;
    listen = a.data || []; wuensche = b.data || [];
    var gemerkt = null; try { gemerkt = localStorage.getItem(STAND_KEY); } catch (e) {}
    if (!listen.some(function (l) { return l.id === aktiveId; })) {
      aktiveId = listen.some(function (l) { return l.id === gemerkt; }) ? gemerkt : (listen[0] && listen[0].id) || null;
    }
  }

  /* =================== Anzeige =================== */
  function aktiveListe() { return listen.filter(function (l) { return l.id === aktiveId; })[0] || null; }
  function wuenscheVon(id) {
    return wuensche.filter(function (w) { return w.liste_id === id; }).sort(function (x, y) {
      if (x.erfuellt !== y.erfuellt) return x.erfuellt ? 1 : -1;     // erfüllte nach unten
      if (x.top !== y.top) return x.top ? -1 : 1;                     // Top-Wünsche nach oben
      return (x.position - y.position) || (x.erstellt < y.erstellt ? -1 : 1);
    });
  }

  function malen() {
    $('ladeHinweis').hidden = true;
    var r = $('listenReiter'); r.innerHTML = '';
    listen.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'reiter-knopf'; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(l.id === aktiveId));
      var anzahl = wuensche.filter(function (w) { return w.liste_id === l.id && !w.erfuellt; }).length;
      b.textContent = l.emoji + ' ' + l.titel;
      var z = document.createElement('small'); z.textContent = anzahl; b.appendChild(z);
      b.addEventListener('click', function () { aktiveId = l.id; try { localStorage.setItem(STAND_KEY, l.id); } catch (e) {} malen(); });
      r.appendChild(b);
    });
    var plus = document.createElement('button');
    plus.type = 'button'; plus.className = 'reiter-knopf reiter-plus'; plus.textContent = '+ Liste';
    plus.addEventListener('click', function () { listeDialog(null); });
    r.appendChild(plus);

    var gesamt = wuensche.length;
    $('unterzeile').textContent = listen.length
      ? listen.length + (listen.length === 1 ? ' Liste · ' : ' Listen · ') + gesamt + (gesamt === 1 ? ' Wunsch' : ' Wünsche')
      : 'Lege deine erste Liste an';

    var l = aktiveListe();
    $('listeBereich').hidden = !l;
    if (!l) {
      if (!listen.length && $('importKarte').hidden) {
        var leer = document.createElement('div'); leer.className = 'listen-leer';
        leer.innerHTML = '<p>Noch keine Wunschliste.</p>';
        var k = document.createElement('button'); k.type = 'button'; k.className = 'knopf knopf--klein'; k.textContent = '+ Erste Liste anlegen';
        k.addEventListener('click', function () { listeDialog(null); });
        leer.appendChild(k); r.appendChild(leer);
      }
      return;
    }
    $('listeEmoji').textContent = l.emoji;
    $('listeTitel').textContent = l.titel;
    $('listeBeschreibung').hidden = !l.beschreibung;
    $('listeBeschreibung').textContent = l.beschreibung || '';

    var ws = wuenscheVon(l.id);
    var offen = ws.filter(function (w) { return !w.erfuellt; });
    var summeOffen = offen.reduce(function (s, w) { return s + (w.preis !== null ? Number(w.preis) : 0); }, 0);
    var ohnePreis = offen.filter(function (w) { return w.preis === null; }).length;
    var erf = ws.length - offen.length;
    var teile = [];
    teile.push(offen.length + (offen.length === 1 ? ' offener Wunsch' : ' offene Wünsche'));
    if (offen.length) teile.push('Gesamt ' + euro(summeOffen) + (ohnePreis ? ' (+ ' + ohnePreis + ' ohne Preis)' : ''));
    if (erf) teile.push(erf + ' erfüllt');
    $('listeSumme').textContent = teile.join(' · ');

    var g = $('wunschRaster'); g.innerHTML = '';
    ws.forEach(function (w) { g.appendChild(karte(w)); });
    if (!ws.length) {
      var p = document.createElement('div'); p.className = 'listen-leer';
      p.innerHTML = '<p>Diese Liste ist noch leer.</p>';
      var k2 = document.createElement('button'); k2.type = 'button'; k2.className = 'knopf knopf--klein'; k2.textContent = '+ Ersten Wunsch hinzufügen';
      k2.addEventListener('click', function () { wunschDialog(null); });
      p.appendChild(k2); g.appendChild(p);
    }
  }

  function karte(w) {
    var a = document.createElement('article');
    a.className = 'wunsch-karte' + (w.top ? ' ist-top' : '') + (w.erfuellt ? ' ist-erfuellt' : '');

    var bild = document.createElement('div'); bild.className = 'wunsch-bild';
    var q = bildQuelle(w.bild_url);
    if (q) {
      var img = document.createElement('img'); img.src = q; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.onerror = function () { bild.classList.add('ohne'); img.remove(); };
      bild.appendChild(img);
    } else bild.classList.add('ohne');
    var ph = document.createElement('span'); ph.className = 'platzhalter'; ph.textContent = '🎁'; bild.appendChild(ph);

    var stern = document.createElement('button');
    stern.type = 'button'; stern.className = 'stern'; stern.textContent = w.top ? '★' : '☆';
    stern.title = w.top ? 'Kein Top-Wunsch mehr' : 'Als Top-Wunsch markieren';
    stern.setAttribute('aria-pressed', String(w.top));
    stern.addEventListener('click', function () { umschalten(w, 'top'); });
    bild.appendChild(stern);
    if (w.preis !== null) { var pb = document.createElement('span'); pb.className = 'preis-plakette'; pb.textContent = euro(Number(w.preis)); bild.appendChild(pb); }
    if (w.erfuellt) { var eb = document.createElement('span'); eb.className = 'erfuellt-plakette'; eb.textContent = '✓ Erfüllt'; bild.appendChild(eb); }
    if (w.top && !w.erfuellt) { var tb = document.createElement('span'); tb.className = 'top-band'; tb.textContent = '⭐ Top-Wunsch'; bild.appendChild(tb); }
    a.appendChild(bild);

    var inhalt = document.createElement('div'); inhalt.className = 'wunsch-inhalt';
    var h = document.createElement('h3'); h.textContent = w.name; inhalt.appendChild(h);
    if (w.notiz) { var n = document.createElement('p'); n.className = 'wunsch-notiz'; n.textContent = w.notiz; inhalt.appendChild(n); }

    var akt = document.createElement('div'); akt.className = 'wunsch-aktionen';
    var link = sichereUrl(w.link);
    if (link) {
      var l = document.createElement('a'); l.className = 'mini-knopf shop-knopf'; l.href = link; l.target = '_blank'; l.rel = 'noopener noreferrer';
      l.textContent = '🛒 Zum Shop';
      try { l.title = 'Öffnet ' + new URL(link).hostname.replace(/^www\./, ''); } catch (e) {}
      akt.appendChild(l);
    }
    function k(txt, titel, fn, kl) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'mini-knopf ' + (kl || '');
      b.textContent = txt; b.title = titel; b.setAttribute('aria-label', titel);
      b.addEventListener('click', fn); akt.appendChild(b); return b;
    }
    k(w.erfuellt ? '↺' : '✓', w.erfuellt ? 'Wieder offen' : 'Als erfüllt abhaken', function () { umschalten(w, 'erfuellt'); }, w.erfuellt ? '' : 'erfuellt-knopf');
    k('✎', 'Bearbeiten', function () { wunschDialog(w); });
    k('🗑', 'Löschen', function () { wunschLoeschen(w); }, 'gefahr');
    inhalt.appendChild(akt);
    a.appendChild(inhalt);
    return a;
  }

  /* =================== Aktionen: Wünsche =================== */
  async function umschalten(w, feld) {
    var neu = !w[feld];
    w[feld] = neu; malen();                                         // sofort zeigen
    var r = await db.from('wuensche').update((function () { var o = {}; o[feld] = neu; return o; })()).eq('id', w.id);
    if (r.error) { w[feld] = !neu; malen(); status(fehlerText(r.error), true); }
    else status(feld === 'erfuellt' ? (neu ? 'Als erfüllt abgehakt ✓' : 'Wieder offen ✓') : (neu ? 'Top-Wunsch ✓' : 'Gespeichert ✓'));
  }

  async function wunschLoeschen(w) {
    if (!(await frage('„' + w.name + '“ wirklich löschen?'))) return;
    var r = await db.from('wuensche').delete().eq('id', w.id);
    if (r.error) { status(fehlerText(r.error), true); return; }
    bildAufraeumen(w.bild_url);
    wuensche = wuensche.filter(function (x) { return x.id !== w.id; });
    malen(); status('Gelöscht ✓');
  }

  /* ---------- Bilder ---------- */
  function eigenerSpeicherPfad(url) {
    var marke = '/storage/v1/object/public/' + BUCKET + '/';
    if (typeof url !== 'string' || url.indexOf(S.config.url + marke) !== 0) return null;
    var pfad = decodeURIComponent(url.slice((S.config.url + marke).length));
    return pfad.indexOf(nutzer.id + '/') === 0 ? pfad : null;
  }
  function bildAufraeumen(url) {
    var p = eigenerSpeicherPfad(url);
    if (p) db.storage.from(BUCKET).remove([p]).then(function () {}, function () {});
  }
  async function bildVerkleinern(datei) {
    var bmp = await createImageBitmap(datei);
    var f = Math.min(1, MAX_BILD_PX / Math.max(bmp.width, bmp.height));
    var c = document.createElement('canvas');
    c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);   // transparente PNGs auf Weiß
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.86); });
  }
  function zufallsName() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  async function bildHochladen(datei) {
    if (!/^image\//.test(datei.type || '')) throw new Error('Bitte eine Bilddatei wählen.');
    if (datei.size > 25 * 1024 * 1024) throw new Error('Das Bild ist zu groß (max. 25 MB).');
    var blob = null, typ = 'image/jpeg', endung = 'jpg';
    try { blob = await bildVerkleinern(datei); } catch (e) { blob = null; }
    if (!blob) {
      // Browser kann das Bild nicht umrechnen (z. B. HEIC in Chrome): Original hochladen, wenn erlaubt
      var erlaubt = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
      if (!erlaubt[datei.type]) throw new Error('Dieses Bildformat wird nicht unterstützt. Bitte als JPG oder PNG speichern.');
      if (datei.size > 5 * 1024 * 1024) throw new Error('Das Bild ist zu groß (max. 5 MB).');
      blob = datei; typ = datei.type; endung = erlaubt[datei.type];
    }
    var pfad = nutzer.id + '/' + zufallsName() + '.' + endung;
    var r = await db.storage.from(BUCKET).upload(pfad, blob, { contentType: typ, upsert: false });
    if (r.error) throw r.error;
    return db.storage.from(BUCKET).getPublicUrl(pfad).data.publicUrl;
  }

  /* ---------- Dialog: Wunsch ---------- */
  var bearbeitet = null, bildAktuell = null, neuHochgeladen = [];

  function bildZeigen(url) {
    bildAktuell = url || null;
    var v = $('wBildVorschau'); v.innerHTML = '';
    var q = bildQuelle(url);
    if (q) { var i = document.createElement('img'); i.src = q; i.alt = 'Vorschau'; i.referrerPolicy = 'no-referrer'; v.appendChild(i); }
    else { var s = document.createElement('span'); s.textContent = 'Kein Bild'; v.appendChild(s); }
    $('wBildWeg').hidden = !q;
    $('wBildUrl').value = sichereUrl(url) && !eigenerSpeicherPfad(url) ? url : '';
  }

  function wunschDialog(w) {
    bearbeitet = w; neuHochgeladen = [];
    $('wunschDialogTitel').textContent = w ? 'Wunsch bearbeiten' : 'Neuer Wunsch';
    $('wLink').value = w && w.link || '';
    $('wName').value = w ? w.name : '';
    $('wPreis').value = w && w.preis !== null ? String(w.preis).replace('.', ',') : '';
    $('wTop').checked = !!(w && w.top);
    $('wNotiz').value = w && w.notiz || '';
    $('wFehler').hidden = true; $('wInfoStatus').hidden = true;
    bildZeigen(w ? w.bild_url : null);
    autoFelder = {};
    dialogAuf($('wunschDialog'), w ? '#wName' : '#wLink');
  }

  function wunschDialogZu(gespeichert) {
    // hochgeladene, aber nicht verwendete Bilder wieder entfernen
    neuHochgeladen.forEach(function (u) { if (!gespeichert || u !== bildAktuell) bildAufraeumen(u); });
    neuHochgeladen = [];
    dialogZu($('wunschDialog'));
  }
  $('wAbbrechen').addEventListener('click', function () { wunschDialogZu(false); });

  $('wDatei').addEventListener('change', async function () {
    var f = this.files && this.files[0]; this.value = '';
    if (!f) return;
    $('wFehler').hidden = true;
    $('wBildVorschau').innerHTML = '<i class="lade"></i>';
    try {
      var url = await bildHochladen(f);
      neuHochgeladen.push(url);
      bildZeigen(url);
    } catch (e) {
      console.warn('Bild-Upload fehlgeschlagen:', e);
      bildZeigen(bildAktuell);
      $('wFehler').textContent = (e && e.message && /Bild/.test(e.message)) ? e.message : 'Hochladen fehlgeschlagen. Ist supabase-wunschliste.sql ausgeführt?';
      $('wFehler').hidden = false;
    }
  });
  /* ---------- Fremde Bilder übernehmen ----------
     Das Bild wird über die Edge Function geholt, im Browser verkleinert und in den
     eigenen Speicher hochgeladen. So bleibt es dauerhaft sichtbar, auch wenn der
     Shop das direkte Einbinden sperrt oder das Bild später löscht. */
  function bildLinkAufloesen(u) {
    // Google-/Bing-Bildersuche: das eigentliche Bild steckt im Parameter
    try {
      var x = new URL(u);
      var echt = x.searchParams.get('imgurl') || x.searchParams.get('mediaurl') || x.searchParams.get('img_url');
      if (echt && /^https?:\/\//i.test(echt)) return echt;
    } catch (e) {}
    return u;
  }
  function bildPruefen(u) {           // lädt der Browser das Bild direkt? (Notlösung)
    return new Promise(function (ok) {
      var i = new Image(); i.referrerPolicy = 'no-referrer';
      var t = setTimeout(function () { ok(false); }, 8000);
      i.onload = function () { clearTimeout(t); ok(i.naturalWidth > 40 && i.naturalHeight > 40); };
      i.onerror = function () { clearTimeout(t); ok(false); };
      i.src = u;
    });
  }
  async function bildUebernehmen(u) {
    u = bildLinkAufloesen(u);
    try {
      var r = await fetch(S.config.url + '/functions/v1/link-info', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.config.key },
        body: JSON.stringify({ bild: u })
      });
      var typ = r.headers.get('content-type') || '';
      if (r.ok && typ.indexOf('image/') === 0) {
        var blob = await r.blob();
        var groesse = await bildMasse(blob);
        if (groesse && (groesse.w < 60 || groesse.h < 60)) throw new Error('zu klein');   // Platzhalter-Pixel
        var url = await bildHochladen(blob);
        neuHochgeladen.push(url);
        return { url: url, eigen: true };
      }
    } catch (e) { console.warn('Bild-Übernahme über die Funktion fehlgeschlagen:', e); }
    // Notlösung: direkt verlinken, wenn der Browser es anzeigen kann
    if (await bildPruefen(u)) return { url: u, eigen: false };
    return null;
  }
  async function bildMasse(blob) {
    try { var b = await createImageBitmap(blob); var m = { w: b.width, h: b.height }; if (b.close) b.close(); return m; }
    catch (e) { return null; }
  }

  var bildLaedt = false;
  async function bildLinkSetzen(u, hinweisEl) {
    if (!sichereUrl(u)) { $('wFehler').textContent = 'Der Bild-Link muss mit https:// beginnen.'; $('wFehler').hidden = false; return false; }
    $('wFehler').hidden = true;
    bildLaedt = true; $('wSpeichern').disabled = true;
    $('wBildVorschau').innerHTML = '<i class="lade"></i>';
    try {
      var e = await bildUebernehmen(u);
      if (e) { bildZeigen(e.url); return true; }
      bildZeigen(bildAktuell);
      var f = $('wFehler');
      f.textContent = 'Dieses Bild konnte nicht geladen werden. Tipp: Rechtsklick auf das Bild → „Bildadresse kopieren“ – oder das Bild speichern und hochladen.';
      f.hidden = false;
      return false;
    } finally {
      bildLaedt = false; $('wSpeichern').disabled = false;
    }
  }
  $('wBildUrl').addEventListener('change', function () {
    var u = this.value.trim();
    if (!u) { bildZeigen(null); return; }
    bildLinkSetzen(u);
  });
  $('wBildUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); } });
  $('wBildWeg').addEventListener('click', function () { bildZeigen(null); });

  /* ---------- Infos aus Link holen (Edge Function "link-info") ----------
     Auto-ausgefüllte Felder dürfen bei einem neuen Klick überschrieben werden,
     selbst getippte Eingaben bleiben unangetastet. */
  var autoFelder = {};
  ['wName', 'wPreis'].forEach(function (id) { $(id).addEventListener('input', function () { autoFelder[id] = false; }); });

  async function inEuro(betrag, waehrung) {
    if (!waehrung || waehrung === 'EUR') return { wert: betrag };
    var j = await D.direktJson('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=' + encodeURIComponent(waehrung));
    var k = j && j.rates && j.rates[waehrung];
    return k ? { wert: Math.round(betrag / k * 100) / 100, hinweis: 'umgerechnet aus ' + betrag.toLocaleString('de-DE') + ' ' + waehrung } : null;
  }

  async function infosHolen(automatisch) {
    var u = $('wLink').value.trim();
    var s = $('wInfoStatus');
    if (!sichereUrl(u)) { if (!automatisch) { s.textContent = 'Bitte zuerst einen Link mit https:// einfügen.'; s.hidden = false; } return; }
    s.textContent = '✨ Hole Infos … (bei manchen Shops bis zu 30 Sekunden)'; s.hidden = false;
    $('wInfos').disabled = true; $('wSpeichern').disabled = true;
    try {
      var r = await fetch(S.config.url + '/functions/v1/link-info', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.config.key },
        body: JSON.stringify({ url: u })
      });
      var j = null; try { j = await r.json(); } catch (x) {}
      if (!j || (!r.ok && !j.fehler)) throw new Error(r.status === 404 ? 'fehlt' : 'fehler');   // 404 ohne eigene Meldung = Funktion fehlt
      if (!r.ok || j.fehler) {
        s.textContent = (j && j.fehler ? j.fehler : 'Keine Infos gefunden') + ' – bitte von Hand ausfüllen.';
        return;
      }
      if (j.herkunft) console.info('link-info:', j.herkunft);
      var gefuellt = [], fehlt = [];
      if (j.titel && (!$('wName').value.trim() || autoFelder.wName)) { $('wName').value = j.titel; autoFelder.wName = true; gefuellt.push('Name'); }
      var preisHinweis = '';
      if (typeof j.preis === 'number') {
        if (!$('wPreis').value.trim() || autoFelder.wPreis) {
          var e = await inEuro(j.preis, j.waehrung);
          if (e) {
            $('wPreis').value = e.wert.toFixed(2).replace('.', ',');
            autoFelder.wPreis = true; gefuellt.push('Preis');
            if (e.hinweis) preisHinweis = ' (' + e.hinweis + ')';
          }
        }
      } else fehlt.push('Preis');
      if (j.bild) {
        if (!bildAktuell || autoFelder.bild) {
          s.textContent = '✨ ' + (gefuellt.length ? gefuellt.join(', ') + ' übernommen – ' : '') + 'lade Bild …';
          var b = await bildUebernehmen(j.bild);
          if (b) { bildZeigen(b.url); autoFelder.bild = true; gefuellt.push('Bild'); }
          else fehlt.push('Bild');
        }
      } else fehlt.push('Bild');
      var text = gefuellt.length ? '✨ Übernommen: ' + gefuellt.join(', ') + preisHinweis + (j.shop ? ' · ' + j.shop : '') : 'Nichts Neues – die Felder sind schon ausgefüllt.';
      if (fehlt.length) text += ' · Nicht gefunden: ' + fehlt.join(', ') + ' – bitte ergänzen.';
      s.textContent = text;
    } catch (e) {
      s.textContent = e && e.message === 'fehlt'
        ? 'Die Funktion „link-info“ ist noch nicht eingerichtet – bitte von Hand ausfüllen.'
        : 'Infos konnten nicht geholt werden – bitte von Hand ausfüllen.';
    } finally {
      $('wInfos').disabled = false; $('wSpeichern').disabled = bildLaedt;
    }
  }
  $('wInfos').addEventListener('click', function () { infosHolen(false); });
  $('wLink').addEventListener('change', function () { if (!$('wName').value.trim()) infosHolen(true); });

  $('wunschForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = $('wFehler'); f.hidden = true;
    var name = $('wName').value.trim();
    var link = $('wLink').value.trim();
    var preis = preisLesen($('wPreis').value);
    if (!name) { f.textContent = 'Bitte einen Namen eingeben.'; f.hidden = false; $('wName').focus(); return; }
    if (link && !sichereUrl(link)) { f.textContent = 'Der Link muss mit https:// beginnen.'; f.hidden = false; $('wLink').focus(); return; }
    if (preis !== null && isNaN(preis)) { f.textContent = 'Der Preis ist ungültig (z. B. 19,99).'; f.hidden = false; $('wPreis').focus(); return; }
    var daten = {
      name: name.slice(0, 160), link: link || null, preis: preis, bild_url: bildAktuell,
      notiz: $('wNotiz').value.trim().slice(0, 600) || null, top: $('wTop').checked
    };
    var knopf = $('wSpeichern'); knopf.disabled = true;
    try {
      var r;
      if (bearbeitet) {
        r = await db.from('wuensche').update(daten).eq('id', bearbeitet.id).select().single();
        if (r.error) throw r.error;
        if (bearbeitet.bild_url && bearbeitet.bild_url !== daten.bild_url) bildAufraeumen(bearbeitet.bild_url);
        wuensche = wuensche.map(function (x) { return x.id === bearbeitet.id ? r.data : x; });
      } else {
        var pos = wuensche.filter(function (x) { return x.liste_id === aktiveId; }).reduce(function (m, x) { return Math.max(m, x.position); }, -1) + 1;
        daten.liste_id = aktiveId; daten.position = pos;
        r = await db.from('wuensche').insert(daten).select().single();
        if (r.error) throw r.error;
        wuensche.push(r.data);
      }
      wunschDialogZu(true);
      malen(); status('Gespeichert ✓');
    } catch (err) {
      console.warn(err);
      f.textContent = fehlerText(err); f.hidden = false;
    } finally {
      knopf.disabled = false;
    }
  });

  /* =================== Aktionen: Listen =================== */
  var listeBearbeitet = null;
  (function emojisZeigen() {
    var box = $('emojiWahl');
    EMOJIS.forEach(function (em) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = em; b.setAttribute('aria-label', 'Symbol ' + em);
      b.addEventListener('click', function () { $('lEmoji').value = em; });
      box.appendChild(b);
    });
  })();

  function listeDialog(l) {
    listeBearbeitet = l;
    $('listeDialogTitel').textContent = l ? 'Liste bearbeiten' : 'Neue Liste';
    $('lEmoji').value = l ? l.emoji : '🎁';
    $('lTitel').value = l ? l.titel : '';
    $('lBeschreibung').value = l && l.beschreibung || '';
    $('lFehler').hidden = true;
    dialogAuf($('listeDialog'), '#lTitel');
  }
  $('lAbbrechen').addEventListener('click', function () { dialogZu($('listeDialog')); });
  $('neueListeKnopf').addEventListener('click', function () { listeDialog(null); });
  $('listeBearbeiten').addEventListener('click', function () { listeDialog(aktiveListe()); });

  $('listeForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var titel = $('lTitel').value.trim(), emoji = $('lEmoji').value.trim() || '🎁';
    if (!titel) { $('lFehler').textContent = 'Bitte einen Namen eingeben.'; $('lFehler').hidden = false; return; }
    var daten = { titel: titel.slice(0, 60), emoji: Array.from(emoji).slice(0, 2).join('').slice(0, 8), beschreibung: $('lBeschreibung').value.trim().slice(0, 300) || null };
    $('lSpeichern').disabled = true;
    try {
      var r;
      if (listeBearbeitet) {
        r = await db.from('wunschlisten').update(daten).eq('id', listeBearbeitet.id).select().single();
        if (r.error) throw r.error;
        listen = listen.map(function (x) { return x.id === r.data.id ? r.data : x; });
      } else {
        daten.position = listen.reduce(function (m, x) { return Math.max(m, x.position); }, -1) + 1;
        r = await db.from('wunschlisten').insert(daten).select().single();
        if (r.error) throw r.error;
        listen.push(r.data); aktiveId = r.data.id;
        try { localStorage.setItem(STAND_KEY, aktiveId); } catch (x) {}
      }
      dialogZu($('listeDialog')); malen(); status('Gespeichert ✓');
    } catch (err) {
      console.warn(err);
      $('lFehler').textContent = fehlerText(err); $('lFehler').hidden = false;
    } finally {
      $('lSpeichern').disabled = false;
    }
  });

  $('listeLoeschen').addEventListener('click', async function () {
    var l = aktiveListe(); if (!l) return;
    var anzahl = wuensche.filter(function (w) { return w.liste_id === l.id; }).length;
    if (!(await frage('Liste „' + l.titel + '“' + (anzahl ? ' mit ' + anzahl + (anzahl === 1 ? ' Wunsch' : ' Wünschen') : '') + ' wirklich löschen?', 'Liste löschen'))) return;
    var bilder = wuensche.filter(function (w) { return w.liste_id === l.id; }).map(function (w) { return w.bild_url; });
    var r = await db.from('wunschlisten').delete().eq('id', l.id);
    if (r.error) { status(fehlerText(r.error), true); return; }
    bilder.forEach(bildAufraeumen);
    listen = listen.filter(function (x) { return x.id !== l.id; });
    wuensche = wuensche.filter(function (w) { return w.liste_id !== l.id; });
    aktiveId = listen[0] ? listen[0].id : null;
    malen(); status('Liste gelöscht ✓');
  });
  $('wunschNeu').addEventListener('click', function () { wunschDialog(null); });

  /* =================== Import der Adventskalender-Wünsche =================== */
  function importAnbieten() {
    var e = profil.einstellungen || {};
    var istNiklas = String(profil.name || '').toLowerCase() === 'niklas';
    $('importKarte').hidden = !(istNiklas && !e.wunschImport);
  }
  $('importNein').addEventListener('click', async function () {
    $('importKarte').hidden = true;
    try { profil.einstellungen = await S.speichern({ wunschImport: 'abgelehnt' }); } catch (e) {}
    malen();
  });
  $('importJa').addEventListener('click', async function () {
    var knopf = this; knopf.disabled = true; $('importNein').disabled = true;
    $('importText').textContent = 'Übernehme deine Wünsche …';
    try {
      var r = await fetch('wunschliste-bestand.json', { cache: 'no-store' });
      var bestand = await r.json();
      var start = listen.reduce(function (m, x) { return Math.max(m, x.position); }, -1) + 1;
      for (var i = 0; i < bestand.listen.length; i++) {
        var b = bestand.listen[i];
        var l = await db.from('wunschlisten').insert({ titel: b.titel, emoji: b.emoji, position: start + i }).select().single();
        if (l.error) throw l.error;
        listen.push(l.data);
        var zeilen = b.wuensche.map(function (w, n) {
          return { liste_id: l.data.id, name: w.name, link: w.link, preis: w.preis, bild_url: w.bild_url, notiz: w.notiz, top: !!w.top, position: n };
        });
        if (zeilen.length) {
          var w2 = await db.from('wuensche').insert(zeilen).select();
          if (w2.error) throw w2.error;
          wuensche = wuensche.concat(w2.data);
        }
      }
      profil.einstellungen = await S.speichern({ wunschImport: 'erledigt' });
      $('importKarte').hidden = true;
      aktiveId = listen[listen.length - bestand.listen.length].id;
      malen(); status(bestand.listen.length + ' Listen übernommen ✓');
    } catch (err) {
      console.warn(err);
      $('importText').textContent = fehlerText(err);
      knopf.disabled = false; $('importNein').disabled = false;
    }
  });

  /* =================== Start =================== */
  S.kontoChip($('kontoChip'));
  S.bereit.then(async function (s) {
    if (!s || !db) {
      $('ladeHinweis').hidden = true;
      $('gastHinweis').hidden = false;
      return;
    }
    nutzer = s.nutzer; profil = s.profil;
    $('neueListeKnopf').hidden = false;
    try {
      await laden();
      importAnbieten();
      malen();
    } catch (e) {
      console.warn(e);
      $('ladeHinweis').hidden = true;
      status(fehlerText(e), true);
    }
  });
})();
