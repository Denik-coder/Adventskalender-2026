// =====================================================================
//  Synthora – Supabase Edge Function "kurse"
//  Holt Aktienkurse und durchsucht Aktien SERVERSEITIG (schnell, ohne
//  Browser-Sperren). Quellen: Finnhub (US-Aktien, mit deinem Schlüssel)
//  und Yahoo Finance (weltweit, ohne Schlüssel).
//
//  EINRICHTEN (im Supabase-Dashboard, ohne Programme):
//   1. Links "Edge Functions" -> "Deploy a new function" -> "Via Editor"
//   2. Name:  kurse
//   3. Den GESAMTEN Inhalt dieser Datei in den Editor kopieren -> "Deploy function"
//   4. In der Funktion unter "Details"/"Settings": "Verify JWT with legacy secret"
//      bzw. "Enforce JWT verification" AUSSCHALTEN und speichern
//      (Kurse sind öffentlich; auch Gäste sollen sie sehen)
//   5. "Edge Functions" -> "Secrets": neuen Secret anlegen
//        Name:  FINNHUB_KEY     Wert: dein Finnhub-API-Schlüssel
//
//  Aufruf (POST, JSON):
//    { "symbole": ["AAPL", "SAP.DE"] }  -> { "kurse": { "AAPL": {preis, waehrung, ch, name}, ... } }
//    { "suche": "apple" }               -> { "treffer": [ {symbol, name, boerse, typ}, ... ] }
//    { "verlauf": "AAPL", "zeitraum": "1y" } -> { "verlauf": { waehrung, punkte: [[zeitMs, kurs], ...], name } }
//        zeitraum: 1d, 5d, 1mo, 6mo, 1y, 5y, 10y, max
// =====================================================================

const FINNHUB_KEY = Deno.env.get("FINNHUB_KEY") ?? "";
const MAX_SYMBOLE = 30;
const CACHE_MS = 30 * 1000;              // Kurse 30 Sekunden zwischenspeichern (schont das Finnhub-Limit)
const SYMBOL_MUSTER = /^[A-Za-z0-9.^=-]{1,15}$/;

// ---------------------------------------------------------------------
// Schutz vor fremder Nutzung
//  * Nur deine Website darf die Funktion aus dem Browser nutzen (Origin-Prüfung)
//  * Höchstens GRENZE Anfragen pro Minute und IP-Adresse
//  Andere Seiten bekommen 403, Vielfrager 429. Eigene Domain? Hier ergänzen.
// ---------------------------------------------------------------------
const ERLAUBTE_SEITEN = ["https://denik-coder.github.io"];
const zaehler = new Map<string, { start: number; n: number }>();
function erlaubteSeite(req: Request): string | null {
  const o = req.headers.get("origin") ?? "";
  if (ERLAUBTE_SEITEN.includes(o)) return o;
  const r = req.headers.get("referer") ?? "";
  return ERLAUBTE_SEITEN.find((s) => r.startsWith(s + "/")) ?? null;
}
function zuViele(req: Request): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unbekannt";
  const jetzt = Date.now(), z = zaehler.get(ip);
  if (!z || jetzt - z.start > 60_000) { zaehler.set(ip, { start: jetzt, n: 1 }); }
  else if (++z.n > GRENZE) return true;
  if (zaehler.size > 5000) zaehler.clear();          // Speicher klein halten
  return false;
}
function mitCors(antwort: Response, seite: string): Response {
  antwort.headers.set("Access-Control-Allow-Origin", seite);
  antwort.headers.set("Vary", "Origin");
  return antwort;
}
const ERLAUBTE_SEITEN_START = ERLAUBTE_SEITEN[0];
const GRENZE = 120;                        // Anfragen pro Minute und IP
const CORS = {
  "Access-Control-Allow-Origin": ERLAUBTE_SEITEN_START,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Kurs = { preis: number; waehrung: string; ch: number | null; name: string | null; quelle: string };
const cache = new Map<string, { t: number; d: Kurs | null }>();

function antwort(daten: unknown, status = 200) {
  return new Response(JSON.stringify(daten), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function holeJson(url: string, ms = 7000): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (Synthora)", "Accept": "application/json" } });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// Finnhub: nur US-Kürzel (ohne Punkt) im kostenlosen Plan
async function finnhub(symbol: string): Promise<Kurs | null> {
  if (!FINNHUB_KEY || symbol.includes(".") || symbol.includes("^") || symbol.includes("=")) return null;
  const q = await holeJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_KEY}`);
  if (!q || !q.c || q.c <= 0) return null;
  return { preis: q.c, waehrung: "USD", ch: typeof q.dp === "number" ? q.dp : null, name: null, quelle: "finnhub" };
}

// Yahoo: weltweit; range=1d -> chartPreviousClose ist der Schlusskurs des Vortags
async function yahoo(symbol: string): Promise<Kurs | null> {
  for (const host of ["query1", "query2"]) {
    const j = await holeJson(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`);
    const m = j?.chart?.result?.[0]?.meta;
    if (m && m.regularMarketPrice > 0) {
      const vorher = m.chartPreviousClose ?? m.previousClose;
      return {
        preis: m.regularMarketPrice,
        waehrung: m.currency ?? "",
        ch: vorher > 0 ? ((m.regularMarketPrice - vorher) / vorher) * 100 : null,
        name: m.longName ?? m.shortName ?? null,
        quelle: "yahoo",
      };
    }
  }
  return null;
}

async function kurs(symbol: string): Promise<Kurs | null> {
  const c = cache.get(symbol);
  if (c && Date.now() - c.t < CACHE_MS) return c.d;
  const d = (await finnhub(symbol)) ?? (await yahoo(symbol));
  cache.set(symbol, { t: Date.now(), d });
  return d;
}

// Kursverlauf (Chart) über Yahoo – kurze Zeiträume fein, lange grob aufgelöst
const INTERVALL: Record<string, string> = { "1d": "5m", "5d": "30m", "1mo": "1d", "6mo": "1d", "1y": "1d", "5y": "1wk", "10y": "1wk", "max": "1mo" };
const verlaufCache = new Map<string, { t: number; d: unknown }>();
async function verlauf(symbol: string, zeitraum: string) {
  const key = symbol + "|" + zeitraum;
  const c = verlaufCache.get(key);
  const haltbar = zeitraum === "1d" ? 60e3 : zeitraum === "5d" ? 300e3 : 3600e3;
  if (c && Date.now() - c.t < haltbar) return c.d;
  for (const host of ["query1", "query2"]) {
    const j = await holeJson(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${zeitraum}&interval=${INTERVALL[zeitraum]}&includePrePost=false`, 10000);
    const r = j?.chart?.result?.[0];
    if (!r?.timestamp) continue;
    const close: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
    const punkte: [number, number][] = [];
    r.timestamp.forEach((t: number, i: number) => { const v = close[i]; if (typeof v === "number" && v > 0) punkte.push([t * 1000, Math.round(v * 10000) / 10000]); });
    if (punkte.length < 2) continue;
    const d = { waehrung: r.meta?.currency ?? "", punkte, name: r.meta?.longName ?? r.meta?.shortName ?? null };
    verlaufCache.set(key, { t: Date.now(), d });
    return d;
  }
  return null;
}

async function suche(q: string) {
  const j = await holeJson(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&lang=de-DE&region=DE`);
  if (j?.quotes) {
    return j.quotes
      .filter((x: any) => x.symbol && /^(EQUITY|ETF|MUTUALFUND|INDEX)$/.test(x.quoteType ?? ""))
      .map((x: any) => ({ symbol: x.symbol, name: (x.shortname ?? x.longname ?? x.symbol).trim(), boerse: x.exchDisp ?? "", typ: x.typeDisp ?? "" }));
  }
  if (FINNHUB_KEY) {   // Reserve: Finnhub-Suche
    const f = await holeJson(`https://finnhub.io/api/v1/search?q=${encodeURIComponent(q)}&token=${FINNHUB_KEY}`);
    if (f?.result) {
      return f.result.slice(0, 10).map((x: any) => ({ symbol: x.symbol, name: x.description ?? x.symbol, boerse: "", typ: x.type ?? "" }));
    }
  }
  return null;
}

Deno.serve(async (req) => {
  const seite = erlaubteSeite(req);
  if (!seite) return new Response(JSON.stringify({ fehler: "Nicht erlaubt" }), { status: 403, headers: { "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return mitCors(new Response("ok", { headers: CORS }), seite);
  if (req.method !== "POST") return mitCors(antwort({ fehler: "Nur POST" }, 405), seite);
  if (zuViele(req)) return mitCors(antwort({ fehler: "Zu viele Anfragen – bitte kurz warten" }, 429), seite);
  return mitCors(await bearbeiten(req), seite);
});

async function bearbeiten(req: Request): Promise<Response> {

  let body: any;
  try { body = await req.json(); } catch { return antwort({ fehler: "Ungültiges JSON" }, 400); }

  if (typeof body?.suche === "string") {
    const q = body.suche.trim().slice(0, 60);
    if (q.length < 1) return antwort({ treffer: [] });
    const treffer = await suche(q);
    return treffer === null ? antwort({ fehler: "Suche nicht erreichbar" }, 502) : antwort({ treffer });
  }

  if (typeof body?.verlauf === "string") {
    const sym = body.verlauf.trim().toUpperCase();
    const z = typeof body.zeitraum === "string" && INTERVALL[body.zeitraum] ? body.zeitraum : "1y";
    if (!SYMBOL_MUSTER.test(sym)) return antwort({ fehler: "Ungültiges Kürzel" }, 400);
    const v = await verlauf(sym, z);
    return antwort({ verlauf: v });          // null = nichts gefunden (kein 404: das hieße „Funktion fehlt“)
  }

  const symbole: string[] = Array.isArray(body?.symbole) ? body.symbole : [];
  const gueltig = [...new Set(symbole.filter((s) => typeof s === "string" && SYMBOL_MUSTER.test(s)).map((s) => s.toUpperCase()))]
    .slice(0, MAX_SYMBOLE);
  const ergebnisse = await Promise.all(gueltig.map(async (s) => [s, await kurs(s)] as const));
  const kurse: Record<string, Kurs | null> = {};
  for (const [s, k] of ergebnisse) kurse[s] = k;
  return antwort({ kurse, stand: new Date().toISOString() });
}
