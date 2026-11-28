// =====================================================================
//  Synthora – Supabase Edge Function "link-info"
//  Liest aus einem Shop-Link automatisch Name, Bild und (wenn möglich)
//  Preis aus. Funktioniert bei den meisten Shops (Otto, Galaxus, MediaMarkt,
//  Zalando, IKEA, …). Amazon blockiert solche Abfragen manchmal – dann
//  bitte die Felder von Hand ausfüllen.
//
//  EINRICHTEN (wie bei "kurse"):
//   1. "Edge Functions" -> "Deploy a new function" -> "Via Editor"
//   2. Name:  link-info
//   3. Gesamten Inhalt dieser Datei einfügen -> "Deploy function"
//   4. In der Funktion "Verify JWT" / "Enforce JWT verification" AUSSCHALTEN
//
//  Aufruf (POST, JSON):  { "url": "https://www.otto.de/p/..." }
//  Antwort:              { "titel", "bild", "preis", "waehrung", "shop" }
// =====================================================================

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_BYTES = 1_500_000;     // höchstens 1,5 MB einer Seite lesen
const ZEITLIMIT_MS = 9000;

function antwort(daten: unknown, status = 200) {
  return new Response(JSON.stringify(daten), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Nur öffentliche Webseiten abrufen – keine internen Adressen
function erlaubt(u: URL): boolean {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false;   // keine IP-Adressen
  if (!h.includes(".")) return false;
  return true;
}

async function seiteLaden(url: URL): Promise<{ html: string; endUrl: string } | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ZEITLIMIT_MS);
  try {
    let aktuell = url;
    for (let i = 0; i < 5; i++) {                 // Weiterleitungen selbst prüfen
      const r = await fetch(aktuell, {
        redirect: "manual", signal: ctrl.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml",
          "Accept-Language": "de-DE,de;q=0.9,en;q=0.6",
        },
      });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
        const weiter = new URL(r.headers.get("location")!, aktuell);
        if (!erlaubt(weiter)) return null;
        aktuell = weiter;
        continue;
      }
      if (!r.ok || !r.body) return null;
      const typ = r.headers.get("content-type") ?? "";
      if (!typ.includes("html")) return null;
      const leser = r.body.getReader();
      const teile: Uint8Array[] = [];
      let gelesen = 0;
      while (gelesen < MAX_BYTES) {
        const { done, value } = await leser.read();
        if (done) break;
        teile.push(value); gelesen += value.length;
      }
      try { await leser.cancel(); } catch { /* egal */ }
      const alles = new Uint8Array(gelesen);
      let o = 0;
      for (const t2 of teile) { alles.set(t2, o); o += t2.length; }
      return { html: new TextDecoder("utf-8").decode(alles), endUrl: aktuell.toString() };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function entities(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}

function meta(html: string, ...namen: string[]): string | null {
  for (const n of namen) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']+)["']`, "i");
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, "i");
    const m = html.match(re1) ?? html.match(re2);
    if (m) return entities(m[1]);
  }
  return null;
}

function zahl(v: unknown): number | null {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v !== "string") return null;
  let s = v.replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");   // 1.234,56
  else s = s.replace(/,/g, "");                                                                                   // 1,234.56
  const n = parseFloat(s);
  return isFinite(n) && n >= 0 && n < 1e8 ? n : null;
}

// schema.org Product aus JSON-LD
function jsonLd(html: string): { titel?: string; bild?: string; preis?: number | null; waehrung?: string } {
  const bloecke = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of bloecke) {
    let daten: any;
    try { daten = JSON.parse(b[1].trim()); } catch { continue; }
    const liste: any[] = Array.isArray(daten) ? daten : daten?.["@graph"] ?? [daten];
    for (const d of liste) {
      const typ = [].concat(d?.["@type"] ?? []).join(",");
      if (!/Product/i.test(typ)) continue;
      const angebote = [].concat(d.offers ?? []);
      const a: any = angebote[0] ?? {};
      const preis = zahl(a.price ?? a.lowPrice ?? a.priceSpecification?.price);
      const bild = typeof d.image === "string" ? d.image : Array.isArray(d.image) ? (typeof d.image[0] === "string" ? d.image[0] : d.image[0]?.url) : d.image?.url;
      return { titel: d.name ? entities(String(d.name)) : undefined, bild, preis, waehrung: a.priceCurrency ?? a.priceSpecification?.priceCurrency };
    }
  }
  return {};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return antwort({ fehler: "Nur POST" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return antwort({ fehler: "Ungültiges JSON" }, 400); }
  let url: URL;
  try { url = new URL(String(body?.url ?? "").trim()); } catch { return antwort({ fehler: "Ungültiger Link" }, 400); }
  if (!erlaubt(url) || url.toString().length > 2000) return antwort({ fehler: "Dieser Link wird nicht unterstützt" }, 400);

  const seite = await seiteLaden(url);
  if (!seite) return antwort({ fehler: "Seite nicht erreichbar oder blockiert" }, 502);
  const html = seite.html;

  const ld = jsonLd(html);
  const titelTag = html.match(/<title[^>]*>([^<]{1,300})<\/title>/i);
  let titel = ld.titel ?? meta(html, "og:title", "twitter:title") ?? (titelTag ? entities(titelTag[1]) : null);
  if (titel) titel = titel.slice(0, 160);
  let bild = ld.bild ?? meta(html, "og:image", "og:image:url", "twitter:image", "image");
  if (bild) { try { bild = new URL(bild, seite.endUrl).toString(); } catch { bild = null; } }
  if (bild && !/^https?:\/\//i.test(bild)) bild = null;
  const preis = ld.preis ?? zahl(meta(html, "product:price:amount", "og:price:amount", "price"));
  const waehrung = (ld.waehrung ?? meta(html, "product:price:currency", "og:price:currency", "priceCurrency") ?? "EUR").toUpperCase().slice(0, 3);
  const shop = meta(html, "og:site_name") ?? new URL(seite.endUrl).hostname.replace(/^www\./, "");

  if (!titel && !bild && preis === null) return antwort({ fehler: "Keine Produktinfos gefunden" }, 404);
  return antwort({ titel, bild, preis, waehrung, shop });
});
