/* =====================================================================
   Synthora – App-Funktionen (auf allen Seiten eingebunden)
   ---------------------------------------------------------------------
   * meldet den Service Worker an (sw.js: Offline-Speicher, Mitteilungen)
   * Installieren: Knopf des Browsers (Chrome/Edge/Android) oder Anleitung (iPhone)
   * Hinweis „Neue Version“, wenn die App lange offen war; Anzeige „Offline“
   * Mitteilungen ein- und ausschalten, eigene Erinnerungen
   Bedient wird alles über Settings › 📱 App (synthora-settings.js).
   ===================================================================== */
window.SynthoraApp = (function () {
  'use strict';
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var angebot = null, hoerer = [];
  function lies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function schreib(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function installiert() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function melde() { hoerer.slice().forEach(function (f) { try { f(); } catch (e) {} }); }
  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; }

  /* ---------- Service Worker ---------- */
  var kann = 'serviceWorker' in navigator && window.isSecureContext;
  var bereit = new Promise(function (ok) {
    if (!kann) return ok(null);
    function los() { navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(ok, function (e) { console.warn('Offline-Speicher:', e); ok(null); }); }
    // erst wenn die Seite steht – das Einrichten soll das erste Laden nicht bremsen
    if (document.readyState === 'complete') setTimeout(los, 1200); else window.addEventListener('load', function () { setTimeout(los, 1200); });
  });

  /* ---------- Installieren ---------- */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); angebot = e; melde(); karte(); });
  window.addEventListener('appinstalled', function () { angebot = null; schreib('synthora-app-karte', 'weg'); melde(); });
  function installierbar() { return installiert() ? 'fertig' : angebot ? 'knopf' : ios ? 'ios' : 'menue'; }
  async function installieren() {
    if (!angebot) return false;
    var a = angebot; angebot = null;
    a.prompt();
    var r = await a.userChoice; melde();
    return r && r.outcome === 'accepted';
  }
  /* einmalige, kleine Karte auf dem Handy */
  function karte() {
    if (lies('synthora-app-karte') || installiert() || !matchMedia('(pointer: coarse)').matches || !document.querySelector('main.start') || document.querySelector('.app-karte')) return;
    if (installierbar() !== 'knopf' && installierbar() !== 'ios') return;
    setTimeout(function warte() {
      if (document.querySelector('.dialog.offen')) { setTimeout(warte, 3000); return; }
      if (document.querySelector('.app-karte')) return;
      var k = el('div', 'app-karte'), bild = el('img'); bild.src = 'bilder/app/symbol-192.png'; bild.alt = ''; k.appendChild(bild);
      var t = el('div'); t.appendChild(el('b', null, 'Synthora als App'));
      t.appendChild(el('small', null, ios ? 'Unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.' : 'Eigenes Symbol, startet schneller, geht auch offline.')); k.appendChild(t);
      function weg() { schreib('synthora-app-karte', 'weg'); k.remove(); }
      if (!ios) { var i = el('button', 'app-karte-ja', 'Installieren'); i.type = 'button'; i.addEventListener('click', function () { weg(); installieren(); }); k.appendChild(i); }
      var x = el('button', 'app-karte-zu', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Schließen'); x.addEventListener('click', weg); k.appendChild(x);
      document.body.appendChild(k);
    }, 6000);
  }

  /* ---------- Offline-Anzeige und neue Version ---------- */
  var streifen = null, kontoWeg = false;                 // kontoWeg: WLAN ohne Internet – der Browser hält sich für online, das Konto ist aber nicht erreichbar
  function netz() {
    var weg = !navigator.onLine || kontoWeg;
    if (weg && !streifen) { streifen = el('div', 'app-offline', '📴 Offline – du siehst den gespeicherten Stand'); streifen.setAttribute('role', 'status'); document.body.appendChild(streifen); }
    if (!weg && streifen) { streifen.remove(); streifen = null; }
    melde();
  }
  var zuletzt = Date.now();
  function versionPruefen() {
    var V = window.SynthoraVersion && window.SynthoraVersion.VERSION;
    if (!V || document.hidden || !navigator.onLine || Date.now() - zuletzt < 30 * 60000 || document.querySelector('.app-neu')) return;
    zuletzt = Date.now();
    fetch('hauptseite.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = t.match(/v(\d+\.\d+\.\d+) <b>/);
      if (!m || m[1] === V || window.SynthoraVersion.vergleiche(m[1], V) <= 0) return;
      var n = el('div', 'app-karte app-neu'); n.appendChild(el('span', null, '✨'));
      var d = el('div'); d.appendChild(el('b', null, 'Neue Version ' + m[1])); d.appendChild(el('small', null, 'Einmal neu laden, dann ist sie da.')); n.appendChild(d);
      var b = el('button', 'app-karte-ja', 'Neu laden'); b.type = 'button'; b.addEventListener('click', function () { location.reload(); }); n.appendChild(b);
      document.body.appendChild(n);
    }).catch(function () {});
  }

  /* ---------- Mitteilungen ---------- */
  function sitzung() { return window.SynthoraSitzung; }
  function pushKann() { return kann && 'PushManager' in window && 'Notification' in window; }
  async function funktion(art) {
    var S = sitzung(), h = { 'Content-Type': 'application/json' };
    var r = await S.client.auth.getSession(), t = r.data && r.data.session && r.data.session.access_token;
    if (t) h.Authorization = 'Bearer ' + t;
    var a = await fetch(S.config.url + '/functions/v1/erinnern', { method: 'POST', headers: h, body: JSON.stringify({ art: art }) });
    var d = null; try { d = await a.json(); } catch (e) {}
    if (!a.ok || !d) { var f = new Error('Funktion ' + a.status); f.fehlt = a.status === 404 || a.status === 500; throw f; }
    return d;
  }
  function bytes(s) { s = (s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/'); var r = atob(s), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
  async function abo() { if (!pushKann()) return null; var r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; }
  async function eintragen(s) {
    var j = s.toJSON(), g = (ios ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Gerät') + (/Edg\//.test(ua) ? ' · Edge' : /Firefox/.test(ua) ? ' · Firefox' : /Chrome/.test(ua) ? ' · Chrome' : /Safari/.test(ua) ? ' · Safari' : '');
    var r = await sitzung().client.rpc('push_anmelden', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_geraet: g });
    if (r.error) throw r.error;
  }
  /* 'an' | 'aus' | 'gesperrt' (im Browser verboten) | 'ios' (erst installieren) | 'nein' (Browser kann es nicht) */
  async function pushStand() {
    if (ios && !installiert()) return 'ios';
    if (!pushKann()) return 'nein';
    if (Notification.permission === 'denied') return 'gesperrt';
    return Notification.permission === 'granted' && (await abo()) && lies('synthora-push') ? 'an' : 'aus';
  }
  async function pushAn() {
    // Erlaubnis zuerst: der Browser verlangt, dass die Frage direkt auf das Antippen folgt
    if ((await Notification.requestPermission()) !== 'granted') return 'gesperrt';
    var reg = await bereit; if (!reg) throw new Error('kein Service Worker');
    var k = bytes((await funktion('schluessel')).schluessel), s = await reg.pushManager.getSubscription();
    if (s) await s.unsubscribe();                                         // evtl. alter Schlüssel
    s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
    try { await eintragen(s); } catch (e) { await s.unsubscribe(); throw e; }
    schreib('synthora-push', '1'); melde();
    return 'an';
  }
  async function pushAus() {
    var s = await abo();
    try { localStorage.removeItem('synthora-push'); } catch (e) {}
    if (s) { try { await sitzung().client.from('push_abos').delete().eq('endpoint', s.endpoint); } catch (e) {} await s.unsubscribe(); }
    melde();
  }
  /* Der Browser darf die Adresse eines Geräts ändern -> einmal am Tag abgleichen */
  async function auffrischen() {
    var S = sitzung(); if (!S || !lies('synthora-push') || !navigator.onLine) return;
    var heute = new Date().toDateString(); if (lies('synthora-push-tag') === heute) return;
    var s = await S.bereit, a = await abo(); if (!s || s.offline || !a) return;
    await eintragen(a); schreib('synthora-push-tag', heute);
  }

  /* ---------- Eigene Erinnerungen ---------- */
  var erinnerungen = {
    liste: async function () { var r = await sitzung().client.from('erinnerungen').select('id, text, faellig, wiederholung').eq('aktiv', true).order('faellig'); if (r.error) throw r.error; return r.data; },
    neu: async function (text, wann, wdh) { var r = await sitzung().client.from('erinnerungen').insert({ text: text, faellig: wann.toISOString(), wiederholung: wdh }); if (r.error) throw r.error; },
    weg: async function (id) { var r = await sitzung().client.from('erinnerungen').delete().eq('id', id); if (r.error) throw r.error; }
  };
  /* Welche Seiten sind für offline gespeichert? */
  async function offlineSeiten() {
    if (!kann || !window.caches) return [];
    try { var c = await caches.open('synthora-seiten-1'); return (await c.keys()).map(function (k) { return k.url.split('/').pop(); }); } catch (e) { return []; }
  }

  function stil() {
    var s = document.createElement('style');
    s.textContent = '.app-karte{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));translate:-50% 0;z-index:70;display:flex;align-items:center;gap:.8rem;width:min(430px,calc(100vw - 1.6rem));padding:.75rem .85rem;border-radius:16px;background:#111826;color:#eef2f8;border:1px solid rgba(94,231,242,.35);box-shadow:0 18px 50px rgba(0,0,0,.55);font:400 .9rem/1.4 Inter,system-ui,sans-serif}' +
      '.app-karte img{width:42px;height:42px;border-radius:10px}.app-karte div{flex:1;min-width:0}.app-karte b{display:block;font-weight:600}.app-karte small{color:#a7b0c0;font-size:.8rem}' +
      '.app-karte button{font:inherit;cursor:pointer;color:#eef2f8;background:none;border:0;padding:.45rem .6rem;border-radius:10px}.app-karte .app-karte-ja{background:linear-gradient(120deg,rgba(94,231,242,.25),rgba(169,139,255,.3));border:1px solid rgba(94,231,242,.5);font-weight:600;white-space:nowrap}' +
      '.app-offline{position:fixed;left:50%;bottom:calc(46px + env(safe-area-inset-bottom,0px));translate:-50% 0;z-index:60;pointer-events:none;white-space:nowrap;padding:.4rem 1rem;border-radius:999px;background:rgba(24,20,10,.94);color:#ffdf9e;border:1px solid rgba(255,190,80,.4);font:500 .8rem/1.4 Inter,system-ui,sans-serif}';
    document.head.appendChild(s);
  }
  function start() {
    stil(); netz(); if (ios) karte();
    if (window.SynthoraSitzung) window.SynthoraSitzung.bereit.then(function (s) { kontoWeg = !!(s && s.offline); netz(); });
    document.addEventListener('synthora:sitzung', function (e) { kontoWeg = !!(e.detail && e.detail.offline); netz(); });
    window.addEventListener('online', netz); window.addEventListener('offline', netz);
    document.addEventListener('visibilitychange', versionPruefen); setInterval(versionPruefen, 10 * 60000);
    auffrischen().catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  return { installiert: installiert, installierbar: installierbar, installieren: installieren, beiAenderung: function (f) { hoerer.push(f); return function () { hoerer = hoerer.filter(function (x) { return x !== f; }); }; },
    pushStand: pushStand, pushAn: pushAn, pushAus: pushAus, test: function () { return funktion('test'); }, erinnerungen: erinnerungen, offlineSeiten: offlineSeiten, bereit: bereit };
})();
