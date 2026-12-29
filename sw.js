/* =====================================================================
   Synthora – Service Worker (macht aus der Website eine App)
   ---------------------------------------------------------------------
   Läuft im Hintergrund zwischen Seite und Internet:
     * Seiten (HTML): immer erst das Internet, bei Funkloch der gespeicherte
       Stand -> Updates sind sofort da, auch ohne Strg+Umschalt+R
     * Dateien mit ?v=… und Schriften: ändern sich nie -> aus dem Speicher
     * Daten (json, Termine, Mensa): erst Internet, sonst gespeicherter Stand
     * Bilder: sofort aus dem Speicher, im Hintergrund erneuern
     * Kurse, Wetter, Supabase (Konto, Community): NIE gespeichert
   Dazu Mitteilungen (Push) und was beim Antippen passiert.
   Notbremse: AUS = true hochladen -> löscht alle Speicher und schaltet sich ab.
   ===================================================================== */
'use strict';
const AUS = false;
const SPEICHER = { seiten: 'synthora-seiten-1', dateien: 'synthora-dateien-1', bilder: 'synthora-bilder-1' };
const SEITEN = ['hauptseite.html', 'semesterplaner.html', 'finanzen.html', 'wetter.html', 'wunschliste.html', 'community.html', 'snake.html', 'rex.html'];
const GEDULD = 4000;                       // ms: so lange darf das Internet brauchen, bevor der gespeicherte Stand kommt
const WURZEL = new URL('./', self.location).href;
const FEST = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(three@0\.170\.0|@supabase\/supabase-js@[\d.]+)\//;      // Bibliotheken mit fester Version

/* ---------- Einrichten: Seiten holen und alles, was sie zum Starten brauchen ---------- */
self.addEventListener('install', e => {
  if (AUS) { self.skipWaiting(); return; }
  e.waitUntil((async () => {
    const seiten = await caches.open(SPEICHER.seiten), dateien = await caches.open(SPEICHER.dateien);
    await seiten.add(new Request('offline.html', { cache: 'no-cache' }));
    await Promise.allSettled(['bilder/synthora-logo.webp', 'bilder/wuerfel-vorschau.webp', 'favicon.svg', 'bilder/app/symbol-192.png'].map(async u => (await caches.open(SPEICHER.bilder)).add(new URL(u, WURZEL).href)));
    const noetig = new Set();
    await Promise.allSettled(SEITEN.map(async s => {
      const r = await fetch(s, { cache: 'no-cache' });
      if (!r.ok) return;
      const html = await r.clone().text();
      await seiten.put(new URL(s, WURZEL).href, r);
      for (const m of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g)) {
        const u = new URL(m[1], WURZEL).href;
        if (u.startsWith(WURZEL) || FEST.test(u)) noetig.add(u);
      }
    }));
    await Promise.allSettled([...noetig].map(async u => {
      if (await dateien.match(u)) return;
      const r = await fetch(u, u.startsWith(WURZEL) ? {} : { mode: 'cors', credentials: 'omit' });
      if (r.ok) await dateien.put(u, r);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const behalten = AUS ? [] : Object.values(SPEICHER);
  for (const k of await caches.keys()) if (k.startsWith('synthora-') && !behalten.includes(k)) await caches.delete(k);
  if (AUS) { await self.registration.unregister(); return; }
  await self.clients.claim();
})()));

/* ---------- Wege zur Antwort ---------- */
async function ablegen(name, schluessel, antwort) {
  if (!antwort || !antwort.ok || antwort.type === 'opaque') return;
  try {
    const c = await caches.open(name);
    await c.put(schluessel, antwort);
    // neue Fassung (?v=…) -> ältere Fassungen derselben Datei wegräumen
    const u = new URL(schluessel);
    if (u.searchParams.has('v')) for (const k of await c.keys()) { const a = new URL(k.url); if (a.pathname === u.pathname && a.origin === u.origin && a.search !== u.search) await c.delete(k); }
  } catch (x) { /* Speicher voll: dann eben ohne */ }
}
async function ausSpeicher(name, schluessel) { return (await caches.open(name)).match(schluessel); }

/* erst Internet, nach GEDULD oder bei Fehler der gespeicherte Stand */
function erstInternet(e, name, schluessel, anfrage, notfall) {
  const netz = fetch(anfrage).then(async r => {
    // umgeleitete Antworten dürfen für Seitenaufrufe nicht direkt weitergereicht werden
    if (r.redirected) r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
    e.waitUntil(ablegen(name, schluessel, r.clone()));
    return r;
  });
  netz.catch(() => {});
  return (async () => {
    const alt = await ausSpeicher(name, schluessel);
    try {
      if (!alt) return await netz;
      return await Promise.race([netz, new Promise((ok, nein) => setTimeout(nein, GEDULD))]);
    } catch (x) {
      return alt || (notfall && await notfall()) || Response.error();
    }
  })();
}
async function erstSpeicher(e, name, schluessel, anfrage) {
  const alt = await ausSpeicher(name, schluessel);
  if (alt) return alt;
  const r = await fetch(anfrage);
  e.waitUntil(ablegen(name, schluessel, r.clone()));
  return r;
}
async function speicherUndErneuern(e, name, schluessel, anfrage) {
  const alt = await ausSpeicher(name, schluessel);
  const netz = fetch(anfrage).then(r => { e.waitUntil(ablegen(name, schluessel, r.clone())); return r; });
  if (alt) { e.waitUntil(netz.catch(() => {})); return alt; }
  return netz;
}

self.addEventListener('fetch', e => {
  const a = e.request;
  if (AUS || a.method !== 'GET' || a.headers.has('range')) return;          // Ton wird stückweise geladen -> normal durchlassen
  const u = new URL(a.url), eigen = a.url.startsWith(WURZEL);
  if (!eigen) { if (FEST.test(a.url)) e.respondWith(erstSpeicher(e, SPEICHER.dateien, a.url, a)); return; }
  if (a.mode === 'navigate') {
    const seite = u.origin + u.pathname;
    e.respondWith(erstInternet(e, SPEICHER.seiten, seite, new Request(a.url, { cache: 'no-cache', credentials: 'same-origin' }), () => ausSpeicher(SPEICHER.seiten, WURZEL + 'offline.html')));
    return;
  }
  const pfad = u.pathname;
  if (/\/(sw\.js|manifest\.webmanifest)$|\.mp3$/.test(pfad)) return;
  if (u.searchParams.has('v') || /\/schriften\//.test(pfad)) e.respondWith(erstSpeicher(e, SPEICHER.dateien, a.url, a));
  else if (/\.(json|js|css)$/.test(pfad)) e.respondWith(erstInternet(e, SPEICHER.dateien, u.origin + pfad, a));      // Dateien ohne ?v= können sich ändern
  else if (/\.(png|jpe?g|webp|svg|ico|gif)$/.test(pfad)) e.respondWith(speicherUndErneuern(e, SPEICHER.bilder, u.origin + pfad, a));
});

/* ---------- Mitteilungen ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (x) { d = { text: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(String(d.titel || 'Synthora').slice(0, 80), {
    body: String(d.text || '').slice(0, 300), lang: 'de', tag: d.tag || undefined, renotify: !!d.tag,
    icon: 'bilder/app/symbol-192.png', badge: 'bilder/app/punkt-96.png', data: { ziel: String(d.ziel || 'hauptseite.html') }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let ziel = new URL((e.notification.data && e.notification.data.ziel) || 'hauptseite.html', WURZEL).href;
  if (!ziel.startsWith(WURZEL)) ziel = WURZEL + 'hauptseite.html';          // nur eigene Seiten
  e.waitUntil((async () => {
    const offen = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const da = offen.find(c => c.url.split(/[?#]/)[0] === ziel.split(/[?#]/)[0]) || offen[0];
    if (!da) return self.clients.openWindow(ziel);
    await da.focus();
    if (da.url.split(/[?#]/)[0] !== ziel.split(/[?#]/)[0] && da.navigate) return da.navigate(ziel).catch(() => self.clients.openWindow(ziel));
  })());
});
