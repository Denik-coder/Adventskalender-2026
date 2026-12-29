// =====================================================================
//  Synthora – Supabase Edge Function "erinnern" (Mitteilungen aufs Handy)
//
//  { "art": "schluessel" }  -> { schluessel }  öffentlicher Push-Schlüssel für den Browser
//  { "art": "test" }        -> schickt eine Probe-Mitteilung an die eigenen Geräte (nur angemeldet)
//  { "art": "takt" }        -> verschickt alles Fällige; ruft nur die Datenbank auf (geheimer Kopf x-takt)
//
//  EINRICHTEN
//   1. supabase-app.sql im SQL Editor ausführen
//   2. Edge Functions -> Deploy a new function -> Via Editor -> Name: erinnern
//      -> diesen Code einfügen -> Deploy
//   3. In der Funktion unter "Details"/"Settings": "Verify JWT" AUSSCHALTEN und speichern
//  Es müssen KEINE Schlüssel eingetragen werden: Das Push-Schlüsselpaar erzeugt die
//  Funktion beim ersten Aufruf selbst und legt es gesperrt in der Datenbank ab.
// =====================================================================
import webpush from "npm:web-push@3.6.7";

const SEITE = "https://denik-coder.github.io";
const WEBSITE = SEITE + "/Adventskalender-2026/";
const URL_DB = Deno.env.get("SUPABASE_URL") ?? "";
const DIENST = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

type Geraet = { nutzer: string; endpoint: string; p256dh: string; auth: string };
type Nachricht = { titel: string; text: string; ziel: string; tag?: string };

function antwort(daten: unknown, status = 200, cors = false): Response {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (cors) Object.assign(h, { "Access-Control-Allow-Origin": SEITE, "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" });
  return new Response(JSON.stringify(daten), { status, headers: h });
}
/* Datenbank-Funktion mit Dienst-Rechten aufrufen */
async function db(name: string, werte: Record<string, unknown> = {}) {
  const r = await fetch(`${URL_DB}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: DIENST, Authorization: `Bearer ${DIENST}`, "Content-Type": "application/json" }, body: JSON.stringify(werte) });
  if (!r.ok) throw new Error(`${name}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function schluessel(): Promise<{ oeffentlich: string; privat: string; takt: string }> {
  let s = await db("push_schluessel_lesen");
  if (!s) throw new Error("supabase-app.sql fehlt");
  if (!s.oeffentlich) { const k = webpush.generateVAPIDKeys(); s = await db("push_schluessel_setzen", { p_oeffentlich: k.publicKey, p_privat: k.privateKey }); }
  return s;
}
async function senden(geraete: Geraet[], n: Nachricht, s: { oeffentlich: string; privat: string }): Promise<number> {
  let ok = 0;
  await Promise.all(geraete.map(async (g) => {
    try {
      await webpush.sendNotification({ endpoint: g.endpoint, keys: { p256dh: g.p256dh, auth: g.auth } }, JSON.stringify(n),
        { vapidDetails: { subject: WEBSITE, publicKey: s.oeffentlich, privateKey: s.privat }, TTL: 6 * 3600, urgency: "high", timeout: 10000 });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db("push_geraet_weg", { p_endpoint: g.endpoint }).catch(() => {});     // App gelöscht oder abgeschaltet
      else console.error("Push fehlgeschlagen:", code ?? String(e));
    }
  }));
  return ok;
}
/* Termine von morgen aus dem Semesterplan (termine.js auf der Website) */
async function termineMorgen(): Promise<string | null> {
  const r = await fetch(WEBSITE + "termine.js", { signal: AbortSignal.timeout(10000) });
  if (!r.ok) return null;
  const morgen = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date(Date.now() + 24 * 3600 * 1000));
  const l: { titel: string; art: string; von: string; raum?: string; datum: string }[] = [];
  for (const m of (await r.text()).matchAll(/^\s*(\{"titel".*\}),?\s*$/gm)) { try { const t = JSON.parse(m[1]); if (t.datum === morgen) l.push(t); } catch { /* Zeile überspringen */ } }
  if (!l.length) return null;
  l.sort((a, b) => a.von.localeCompare(b.von));
  return l.slice(0, 5).map((t) => `${t.von} ${t.art === "pruefung" ? "❗ " : ""}${t.titel}${t.raum ? " · " + t.raum : ""}`).join("\n");
}
function gleich(a: string, b: string): boolean {            // Vergleich ohne Rückschluss über die Antwortzeit
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const vonSeite = req.headers.get("origin") === SEITE;
  if (req.method === "OPTIONS") return antwort({}, vonSeite ? 200 : 403, vonSeite);
  if (req.method !== "POST") return antwort({ fehler: "nur POST" }, 405);
  let art = "";
  try { art = String((await req.json()).art ?? ""); } catch { return antwort({ fehler: "kein JSON" }, 400, vonSeite); }
  try {
    if (art === "takt") {
      const s = await schluessel();
      if (!gleich(req.headers.get("x-takt") ?? "", s.takt)) return antwort({ fehler: "verboten" }, 403);
      let n = 0;
      const faellig: { nutzer: string; erinnerung: number; text: string }[] = await db("push_faellig") ?? [];
      if (faellig.length) {
        const g: Geraet[] = await db("push_geraete", { p_nutzer: [...new Set(faellig.map((f) => f.nutzer))] }) ?? [];
        for (const f of faellig) n += await senden(g.filter((x) => x.nutzer === f.nutzer), { titel: "⏰ Erinnerung", text: f.text, ziel: "hauptseite.html", tag: "e" + f.erinnerung }, s);
      }
      const abends: { nutzer: string }[] = await db("push_termine_heute") ?? [];
      if (abends.length) {
        const text = await termineMorgen().catch(() => null);
        if (text) n += await senden(await db("push_geraete", { p_nutzer: abends.map((x) => x.nutzer) }) ?? [], { titel: "📅 Morgen auf dem Plan", text, ziel: "semesterplaner.html", tag: "termine" }, s);
      }
      return antwort({ gesendet: n });
    }
    if (!vonSeite) return antwort({ fehler: "verboten" }, 403);
    if (art === "schluessel") return antwort({ schluessel: (await schluessel()).oeffentlich }, 200, true);
    if (art === "test") {
      const r = await fetch(`${URL_DB}/auth/v1/user`, { headers: { apikey: DIENST, Authorization: req.headers.get("authorization") ?? "" } });
      const id = r.ok ? (await r.json()).id : null;
      if (!id) return antwort({ fehler: "nicht angemeldet" }, 401, true);
      const g: Geraet[] = await db("push_geraete", { p_nutzer: [id] }) ?? [];
      return antwort({ gesendet: await senden(g, { titel: "Synthora", text: "Mitteilungen funktionieren 🎉", ziel: "hauptseite.html", tag: "test" }, await schluessel()) }, 200, true);
    }
    return antwort({ fehler: "unbekannt" }, 400, true);
  } catch (e) {
    console.error(e);
    return antwort({ fehler: "Fehler in der Funktion" }, 500, vonSeite);
  }
});
