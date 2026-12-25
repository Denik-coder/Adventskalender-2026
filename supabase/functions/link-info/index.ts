// =====================================================================
//  Synthora – Supabase Edge Function "link-info"
//
//  1) { "url": "<Shop-Link>" }   -> { titel, bild, preis, waehrung, shop, herkunft }
//     Liest Name, Bild und Preis aus einer Produktseite. Viele Suchwege:
//       • schema.org-Produktdaten (JSON-LD, auch verschachtelt / Varianten)
//       • Microdata (itemprop="price") und Meta-Tags (product:price:amount …)
//       • Amazon-spezifisch (Preisfelder, Bilder, ASIN)
//       • IKEA-spezifisch (aufgeteilte Preise 79 + ,99)
//       • eingebettete App-Daten (Next.js, __PRELOADED_STATE__, data-…-props)
//       • sichtbare Preisfelder (class="…price…")
//     Erkennt Bot-Sperren und Umleitungen auf die Startseite und versucht es
//     dann über "Jina Reader" (öffnet die Seite in einem echten Browser).
//
//  2) { "bild": "<Bild- oder Seiten-Link>" }  -> liefert das Bild selbst (binär)
//     Damit kann die Webseite fremde Bilder herunterladen, verkleinern und im
//     eigenen Speicher ablegen (keine kaputten Bilder durch Hotlink-Sperren).
//     Ist der Link eine Webseite, wird deren Produktbild genommen.
//
//  EINRICHTEN: Edge Functions -> "link-info" -> Code ersetzen -> Deploy.
//  "Verify JWT" muss AUS sein.
//  Optional: Secret JINA_API_KEY (kostenlos auf jina.ai) für mehr Abrufe pro Minute.
// =====================================================================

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
const GRENZE = 30;                        // Anfragen pro Minute und IP
const CORS = {
  "Access-Control-Allow-Origin": ERLAUBTE_SEITEN_START,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "content-type, x-bild-quelle",
};
const MAX_SEITE = 8_000_000;      // bis 8 MB einer Seite lesen (Shopseiten sind groß)
const MAX_BILD = 12_000_000;      // Bilder bis 12 MB
const ZEITLIMIT_MS = 12000;
const JINA_KEY = Deno.env.get("JINA_API_KEY") ?? "";

const BROWSER_KOPF: Record<string, string> = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "de-DE,de;q=0.9,en-US;q=0.7,en;q=0.6",
  "Cache-Control": "no-cache",
  "Pragma": "no-cache",
  "Upgrade-Insecure-Requests": "1",
  "Sec-Ch-Ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
};

function antwort(daten: unknown, status = 200) {
  return new Response(JSON.stringify(daten), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

/* ------------------------------------------------------------------ */
/*  Sicherheit: nur öffentliche Webseiten                              */
/* ------------------------------------------------------------------ */
function erlaubt(u: URL): boolean {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || /\.(localhost|local|internal|lan|home|corp)$/.test(h)) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false;   // keine IP-Adressen
  if (!h.includes(".")) return false;
  if (h.endsWith(".supabase.co") || h.endsWith(".supabase.in")) return false;   // nicht die eigene Infrastruktur
  return true;
}

type Abruf = { status: number; typ: string; bytes: Uint8Array; endUrl: string };

async function holen(start: URL, maxBytes: number, kopf: Record<string, string>, ms = ZEITLIMIT_MS): Promise<Abruf | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    let url = start;
    for (let i = 0; i < 8; i++) {
      const r = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: kopf });
      const ort = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && ort) {
        try { await r.body?.cancel(); } catch { /* egal */ }
        const weiter = new URL(ort, url);
        if (!erlaubt(weiter)) return null;
        url = weiter;
        continue;
      }
      const typ = (r.headers.get("content-type") ?? "").toLowerCase();
      const laenge = Number(r.headers.get("content-length") ?? "0");
      if (laenge > maxBytes * 1.5) { try { await r.body?.cancel(); } catch { /* egal */ } return { status: 413, typ, bytes: new Uint8Array(), endUrl: url.toString() }; }
      if (!r.body) return { status: r.status, typ, bytes: new Uint8Array(), endUrl: url.toString() };
      const leser = r.body.getReader();
      const teile: Uint8Array[] = [];
      let n = 0;
      while (n < maxBytes) {
        const { done, value } = await leser.read();
        if (done) break;
        teile.push(value); n += value.length;
      }
      try { await leser.cancel(); } catch { /* egal */ }
      const bytes = new Uint8Array(n);
      let o = 0;
      for (const t2 of teile) { bytes.set(t2, o); o += t2.length; }
      return { status: r.status, typ, bytes, endUrl: url.toString() };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function alsText(a: Abruf): string {
  let zs = (a.typ.match(/charset=([\w-]+)/) ?? [])[1];
  if (!zs) {
    const kopf = new TextDecoder("latin1").decode(a.bytes.subarray(0, 4096));
    zs = (kopf.match(/<meta[^>]+charset=["']?([\w-]+)/i) ?? [])[1];
  }
  try { return new TextDecoder((zs ?? "utf-8").toLowerCase()).decode(a.bytes); }
  catch { return new TextDecoder("utf-8").decode(a.bytes); }
}

/* ------------------------------------------------------------------ */
/*  Hilfen zum Auslesen                                                */
/* ------------------------------------------------------------------ */
function entities(s: string): string {
  return s
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#x27;/gi, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&euro;/g, "€")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}
function text(s: string): string {
  return entities(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function meta(html: string, ...namen: string[]): string | null {
  for (const n of namen) {
    const e = n.replace(/[.*+?^${}()|[\]\\:]/g, "\\$&");
    const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)\\s*=\\s*["']${e}["'][^>]*?content\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i");
    const re2 = new RegExp(`<meta[^>]+content\\s*=\\s*(["'])([\\s\\S]*?)\\1[^>]*?(?:property|name|itemprop)\\s*=\\s*["']${e}["']`, "i");
    const m = html.match(re1) ?? html.match(re2);
    if (m && m[2].trim()) return entities(m[2]).trim();
  }
  return null;
}

/* Geldbetrag aus Text/Zahl lesen: 1.234,56 · 1,234.56 · 179,- · 1.299 · "€ 79,99" */
function betrag(v: unknown): number | null {
  if (typeof v === "number") return isFinite(v) && v > 0 && v < 1e7 ? Math.round(v * 100) / 100 : null;
  if (typeof v !== "string") return null;
  let s = entities(v).replace(/ |\s/g, "");
  const m = s.match(/\d[\d.,']*(?:[.,](?:\d{1,2}|-|–))?/);
  if (!m) return null;
  s = m[0].replace(/'/g, "").replace(/[.,](?:-|–)$/, "");
  const punkt = s.lastIndexOf("."), komma = s.lastIndexOf(",");
  if (punkt >= 0 && komma >= 0) {
    s = komma > punkt ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (komma >= 0) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) && !/,\d{1,2}$/.test(s) ? s.replace(/,/g, "") : s.replace(/,(?=.*,)/g, "").replace(",", ".");
  } else if (punkt >= 0) {
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");              // 1.299 = Tausendertrenner
  }
  const n = parseFloat(s);
  return isFinite(n) && n > 0 && n < 1e7 ? Math.round(n * 100) / 100 : null;
}

function waehrungAus(s: unknown): string | null {
  if (typeof s !== "string") return null;
  if (/€|eur/i.test(s)) return "EUR";
  if (/chf|fr\./i.test(s)) return "CHF";
  if (/£|gbp/i.test(s)) return "GBP";
  if (/\$|usd/i.test(s)) return "USD";
  const m = s.trim().toUpperCase().match(/^[A-Z]{3}$/);
  return m ? m[0] : null;
}

type Kandidat<T> = { wert: T; punkte: number; quelle: string };
class Sammler<T> {
  liste: Kandidat<T>[] = [];
  add(wert: T | null | undefined, punkte: number, quelle: string) {
    if (wert === null || wert === undefined || (typeof wert === "string" && !wert.trim())) return;
    this.liste.push({ wert, punkte, quelle });
  }
  bester(): Kandidat<T> | null {
    return this.liste.slice().sort((a, b) => b.punkte - a.punkte)[0] ?? null;
  }
}

/* ------------------------------------------------------------------ */
/*  1) schema.org JSON-LD (tief durchsuchen)                           */
/* ------------------------------------------------------------------ */
function jsonParsen(roh: string): any {
  const s = roh.trim().replace(/^<!--|-->$/g, "").replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, "");
  try { return JSON.parse(s); } catch { /* weiter */ }
  try { return JSON.parse(s.replace(/[\u0000-\u001f]+/g, " ")); } catch { /* weiter */ }
  try { return JSON.parse(s.replace(/,\s*([}\]])/g, "$1").replace(/[\u0000-\u001f]+/g, " ")); } catch { return null; }
}

function typen(o: any): string {
  return ([] as unknown[]).concat(o?.["@type"] ?? []).map(String).join(",");
}

function bildVon(x: any): string | null {
  if (!x) return null;
  if (typeof x === "string") return x;
  if (Array.isArray(x)) { for (const y of x) { const b = bildVon(y); if (b) return b; } return null; }
  return x.contentUrl ?? x.url ?? x["@id"] ?? null;
}

function angebote(o: any): any[] {
  const r: any[] = [];
  const rein = (x: any) => { if (!x) return; if (Array.isArray(x)) x.forEach(rein); else r.push(x); };
  rein(o?.offers);
  if (Array.isArray(o?.hasVariant)) o.hasVariant.forEach((v: any) => rein(v?.offers));
  return r;
}

function preisAusAngebot(a: any): { preis: number | null; waehrung: string | null } {
  if (!a || typeof a !== "object") return { preis: null, waehrung: null };
  let w = a.priceCurrency ?? null;
  let p = betrag(a.price) ?? betrag(a.lowPrice) ?? null;
  const spez = ([] as any[]).concat(a.priceSpecification ?? []);
  // Streichpreise (UVP) überspringen, Verkaufspreis bevorzugen
  const verkauf = spez.find((s) => !/Strikethrough|ListPrice|MSRP/i.test(String(s?.priceType ?? ""))) ?? null;
  if (p === null && verkauf) { p = betrag(verkauf.price); w = w ?? verkauf.priceCurrency; }
  if (p === null && a.offers) { const t = preisAusAngebot(([] as any[]).concat(a.offers)[0]); p = t.preis; w = w ?? t.waehrung; }
  return { preis: p, waehrung: w };
}

function jsonLd(html: string, titel: Sammler<string>, bild: Sammler<string>, preis: Sammler<number>, waehrung: Sammler<string>) {
  const bloecke = [...html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)];
  const alle: any[] = [];
  const sammeln = (x: any, tiefe = 0) => {
    if (!x || typeof x !== "object" || tiefe > 8) return;
    if (Array.isArray(x)) { x.forEach((y) => sammeln(y, tiefe + 1)); return; }
    alle.push(x);
    for (const k of Object.keys(x)) if (x[k] && typeof x[k] === "object") sammeln(x[k], tiefe + 1);
  };
  for (const b of bloecke) sammeln(jsonParsen(b[1]));

  const produkte = alle.filter((o) => /(^|,)(Product|ProductGroup|IndividualProduct|ProductModel|Book|Vehicle|SoftwareApplication)(,|$)/i.test(typen(o)));
  for (const p of produkte) {
    if (p.name) titel.add(text(String(p.name)), 100, "json-ld");
    bild.add(bildVon(p.image), 100, "json-ld");
    for (const a of angebote(p)) {
      const { preis: pr, waehrung: w } = preisAusAngebot(a);
      const verfuegbar = !/OutOfStock|Discontinued|SoldOut/i.test(String(a?.availability ?? ""));
      preis.add(pr, verfuegbar ? 100 : 95, "json-ld");
      if (pr !== null) waehrung.add(waehrungAus(w), 100, "json-ld");
    }
  }
  // einzelne Offer-Objekte ohne Produkt drumherum
  for (const o of alle.filter((o) => /(^|,)(Offer|AggregateOffer)(,|$)/i.test(typen(o)))) {
    const { preis: pr, waehrung: w } = preisAusAngebot(o);
    preis.add(pr, 80, "json-ld-offer");
    if (pr !== null) waehrung.add(waehrungAus(w), 80, "json-ld-offer");
  }
}

/* ------------------------------------------------------------------ */
/*  2) Microdata + Meta-Tags                                           */
/* ------------------------------------------------------------------ */
function microdata(html: string, preis: Sammler<number>, waehrung: Sammler<string>, bild: Sammler<string>, titel: Sammler<string>) {
  for (const m of html.matchAll(/<[^>]+itemprop\s*=\s*["']price["'][^>]*>/gi)) {
    const tag = m[0];
    const c = tag.match(/content\s*=\s*["']([^"']+)["']/i);
    if (c) preis.add(betrag(c[1]), 90, "microdata");
    else {
      const rest = html.slice(m.index! + tag.length, m.index! + tag.length + 120);
      preis.add(betrag(text(rest.split("<")[0] || rest)), 75, "microdata-text");
    }
  }
  const w = html.match(/itemprop\s*=\s*["']priceCurrency["'][^>]*content\s*=\s*["']([A-Za-z]{3})["']/i)
        ?? html.match(/content\s*=\s*["']([A-Za-z]{3})["'][^>]*itemprop\s*=\s*["']priceCurrency["']/i);
  if (w) waehrung.add(w[1].toUpperCase(), 85, "microdata");
  for (const m of html.matchAll(/<(?:img|link|meta|source)\b[^>]*itemprop\s*=\s*["']image["'][^>]*>/gi)) {
    const a = attribut(m[0], "content") ?? attribut(m[0], "href") ?? bildAusTag(m[0]);
    if (a) { bild.add(a, 75, "microdata"); break; }
  }
  const mn = html.match(/<[^>]+itemprop\s*=\s*["']name["'][^>]*content\s*=\s*["']([^"']+)["']/i);
  if (mn) titel.add(entities(mn[1]), 70, "microdata");
}

function attribut(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i"));
  return m && m[2].trim() ? entities(m[2]).trim() : null;
}
/* Bildadresse aus einem <img>: Lazy-Loading (data-src) und srcset (größte Variante) beachten */
function bildAusTag(tag: string): string | null {
  for (const n of ["data-zoom-image", "data-large", "data-src-large", "data-original", "data-lazy-src", "data-src"]) {
    const v = attribut(tag, n); if (v && !v.startsWith("data:")) return v;
  }
  const set = attribut(tag, "srcset") ?? attribut(tag, "data-srcset");
  if (set) {
    const teile = set.split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0] && !x[0].startsWith("data:"));
    teile.sort((a, b) => (parseFloat(b[1] ?? "0") || 0) - (parseFloat(a[1] ?? "0") || 0));
    if (teile[0]) return teile[0][0];
  }
  const src = attribut(tag, "src");
  return src && !src.startsWith("data:") ? src : null;
}
/* Reserve: typische Produktbild-Container (Galerie, Zoom, Hauptbild) */
function produktBilder(html: string, bild: Sammler<string>) {
  let n = 0;
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    if (++n > 300) break;
    const tag = m[0];
    const kennung = (attribut(tag, "class") ?? "") + " " + (attribut(tag, "id") ?? "") + " " + (attribut(tag, "data-testid") ?? "");
    if (!/product|produkt|gallery|galerie|zoom|hero|main-?image|primary|pdp|article-image|artikelbild|landing/i.test(kennung)) continue;
    if (/logo|icon|badge|thumb|avatar|sprite|rating|flag|payment/i.test(kennung)) continue;
    const u = bildAusTag(tag);
    if (u) { bild.add(u, 35, "produktbild"); return; }
  }
}

function metaTags(html: string, titel: Sammler<string>, bild: Sammler<string>, preis: Sammler<number>, waehrung: Sammler<string>) {
  titel.add(meta(html, "og:title"), 80, "og:title");
  titel.add(meta(html, "twitter:title"), 70, "twitter:title");
  bild.add(meta(html, "og:image:secure_url", "og:image", "og:image:url"), 90, "og:image");
  bild.add(meta(html, "twitter:image", "twitter:image:src"), 80, "twitter:image");
  const ls = html.match(/<link[^>]+rel\s*=\s*["']image_src["'][^>]*href\s*=\s*["']([^"']+)["']/i);
  if (ls) bild.add(entities(ls[1]), 70, "image_src");

  const sale = betrag(meta(html, "product:sale_price:amount", "og:sale_price:amount"));
  preis.add(sale, 92, "meta-sale");
  preis.add(betrag(meta(html, "product:price:amount", "og:price:amount", "product:price")), 88, "meta-price");
  if (/preis|price/i.test(meta(html, "twitter:label1") ?? "")) preis.add(betrag(meta(html, "twitter:data1")), 80, "twitter-preis");
  waehrung.add(waehrungAus(meta(html, "product:price:currency", "og:price:currency", "product:sale_price:currency")), 88, "meta");
}

/* ------------------------------------------------------------------ */
/*  3) Amazon                                                           */
/* ------------------------------------------------------------------ */
function asinAus(u: URL): string | null {
  const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN|o\/ASIN)\/([A-Z0-9]{10})/i);
  return m ? m[1].toUpperCase() : null;
}
function istAmazon(u: URL) { return /(^|\.)amazon\.[a-z.]+$/i.test(u.hostname) || /(^|\.)amzn\.(to|eu)$/i.test(u.hostname); }

function amazon(html: string, url: URL, titel: Sammler<string>, bild: Sammler<string>, preis: Sammler<number>, waehrung: Sammler<string>) {
  const t = html.match(/<span[^>]+id\s*=\s*["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
  if (t) titel.add(text(t[1]), 98, "amazon-titel");

  // Preis im Hauptpreis-Bereich
  const bereiche = ["corePriceDisplay_desktop_feature_div", "corePrice_feature_div", "corePrice_desktop", "apex_desktop", "price_inside_buybox", "newBuyBoxPrice", "priceblock_ourprice", "priceblock_dealprice", "tp_price_block_total_price_ww"];
  for (const id of bereiche) {
    const i = html.indexOf(`id="${id}"`);
    if (i < 0) continue;
    const stueck = html.slice(i, i + 6000);
    const off = stueck.match(/class\s*=\s*["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)</i);
    if (off) { preis.add(betrag(off[1]), 97, "amazon-preis"); waehrung.add(waehrungAus(off[1]), 90, "amazon"); break; }
    const ganz = stueck.match(/a-price-whole[^>]*>([\d.,\s]+)<[\s\S]{0,200}?a-price-fraction[^>]*>(\d+)</i);
    if (ganz) { preis.add(betrag(ganz[1].replace(/[.,\s]/g, "") + "," + ganz[2]), 96, "amazon-preis"); break; }
    const direkt = stueck.match(/>\s*([\d.]+,\d{2})\s*(?:€|&nbsp;€)/);
    if (direkt) { preis.add(betrag(direkt[1]), 90, "amazon-preis"); break; }
  }
  for (const m of html.matchAll(/name\s*=\s*["']items\[0\.base\]\[customerVisiblePrice\]\[amount\]["'][^>]*value\s*=\s*["']([\d.]+)["']/gi)) preis.add(betrag(m[1]), 95, "amazon-formular");
  const pa = html.match(/"priceAmount"\s*:\s*([\d.]+)/);
  if (pa) preis.add(betrag(Number(pa[1])), 93, "amazon-json");
  const ap = html.match(/data-asin-price\s*=\s*["']([\d.]+)["']/i);
  if (ap) preis.add(betrag(Number(ap[1])), 85, "amazon-attr");

  // Bilder
  const hires = html.match(/data-old-hires\s*=\s*["'](https:[^"']+)["']/i);
  if (hires) bild.add(hires[1], 98, "amazon-bild");
  const hr = html.match(/"hiRes"\s*:\s*"(https:[^"]+)"/);
  if (hr) bild.add(hr[1], 97, "amazon-bild");
  const dyn = html.match(/data-a-dynamic-image\s*=\s*["']\{&quot;(https:[^&]+)&quot;/i) ?? html.match(/data-a-dynamic-image\s*=\s*'\{"(https:[^"]+)"/i);
  if (dyn) bild.add(dyn[1], 95, "amazon-bild");
  const lg = html.match(/"large"\s*:\s*"(https:\/\/m\.media-amazon\.com[^"]+)"/);
  if (lg) bild.add(lg[1], 94, "amazon-bild");
  const asin = asinAus(url);
  if (asin) bild.add(`https://images-na.ssl-images-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_.jpg`, 5, "amazon-asin");   // letzte Reserve
}

/* ------------------------------------------------------------------ */
/*  4) IKEA und andere aufgeteilte Preise                              */
/* ------------------------------------------------------------------ */
function geteiltePreise(html: string, preis: Sammler<number>) {
  const m = html.match(/class\s*=\s*["'][^"']*price__integer[^"']*["'][^>]*>\s*([\d.\s]+?)\s*<[\s\S]{0,300}?class\s*=\s*["'][^"']*price__decimal[^"']*["'][^>]*>\s*[.,]?\s*(\d{1,2})/i);
  if (m) preis.add(betrag(m[1].replace(/[.\s]/g, "") + "," + m[2]), 86, "preis-geteilt");
  else {
    const m2 = html.match(/class\s*=\s*["'][^"']*price__integer[^"']*["'][^>]*>\s*([\d.\s]+?)\s*</i);
    if (m2) preis.add(betrag(m2[1].replace(/[.\s]/g, "")), 70, "preis-geteilt");
  }
}

/* ------------------------------------------------------------------ */
/*  5) eingebettete App-Daten (Next.js, Redux-Zustand, data-…-props)    */
/* ------------------------------------------------------------------ */
const PREIS_SCHLUESSEL: [RegExp, number][] = [
  [/^(salePrice|salesPrice|finalPrice|sellingPrice|currentPrice|offerPrice|priceToPay|actualPrice|displayPriceValue|priceNumeral|specialPrice|bestPrice|customerPrice|grossPrice)$/i, 66],
  [/^(price|priceAmount|priceValue|amount|value|preis|verkaufspreis|productPrice)$/i, 58],
  [/^(lowPrice|minPrice|fromPrice)$/i, 50],
];
/* Schlüssel/Klassen, die KEIN Verkaufspreis sind (Streichpreis, Versand, Grundpreis …).
   Geprüft werden ganze Wortteile: "oldPrice", "price--strike", "unit_price" – nicht "properties". */
const NICHT_WOERTER = new Set(["old", "was", "before", "strike", "strikethrough", "striked", "crossed", "uvp", "rrp", "msrp", "list", "regular",
  "original", "previous", "reference", "shipping", "versand", "delivery", "unit", "grund", "grundpreis", "base", "per", "monthly", "rate",
  "rates", "deposit", "pfand", "tax", "vat", "discount", "saving", "savings", "ersparnis", "installment", "installments", "financing", "insurance"]);
function woerter(k: string): string[] {
  return k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean);
}
function istNichtPreis(k: string): boolean { return woerter(k).some((w) => NICHT_WOERTER.has(w) || w.startsWith("strike")); }
const NICHT_PREIS = { test: istNichtPreis };

function appDaten(html: string, preis: Sammler<number>, waehrung: Sammler<string>, titel: Sammler<string>, bild: Sammler<string>) {
  const quellen: string[] = [];
  for (const m of html.matchAll(/<script[^>]*(?:id\s*=\s*["']__NEXT_DATA__["']|type\s*=\s*["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/gi)) quellen.push(m[1]);
  for (const m of html.matchAll(/window\.(?:__PRELOADED_STATE__|__INITIAL_STATE__|__APOLLO_STATE__|__NUXT__|__STATE__|INITIAL_DATA)\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/gi)) quellen.push(m[1]);
  for (const m of html.matchAll(/data-[\w-]*(?:props|state|product|data)\s*=\s*"(\{[^"]{20,}\})"/gi)) quellen.push(entities(m[1]));

  const zaehler = new Map<number, { n: number; punkte: number; w: string | null }>();
  let geprueft = 0;
  const pruefen = (o: any, tiefe: number, eltern: string) => {
    if (!o || typeof o !== "object" || tiefe > 14 || geprueft > 60000) return;
    geprueft++;
    if (Array.isArray(o)) { for (const x of o.slice(0, 200)) pruefen(x, tiefe + 1, eltern); return; }
    const w = typeof o.currency === "string" ? o.currency : typeof o.currencyCode === "string" ? o.currencyCode : typeof o.priceCurrency === "string" ? o.priceCurrency : null;
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (NICHT_PREIS.test(k) || NICHT_PREIS.test(eltern)) { if (v && typeof v === "object") pruefen(v, tiefe + 1, k); continue; }
      for (const [re, p] of PREIS_SCHLUESSEL) {
        if (!re.test(k)) continue;
        let zahl: number | null = null;
        if (typeof v === "number" || typeof v === "string") {
          if ((k === "amount" || k === "value") && !/price|preis/i.test(eltern) && !w) break;     // "amount" nur in Preis-Zusammenhang
          zahl = /cent/i.test(k) ? (Number(v) / 100) : betrag(v);
        } else if (v && typeof v === "object") {
          zahl = betrag(v.amount ?? v.value ?? v.current ?? v.price ?? v.gross ?? (v.centAmount !== undefined ? Number(v.centAmount) / 100 : undefined));
        }
        if (zahl !== null) {
          const e = zaehler.get(zahl) ?? { n: 0, punkte: 0, w: null };
          e.n++; e.punkte = Math.max(e.punkte, p); e.w = e.w ?? w ?? (v && typeof v === "object" ? (v.currency ?? v.currencyCode ?? null) : null);
          zaehler.set(zahl, e);
        }
        break;
      }
      if (v && typeof v === "object") pruefen(v, tiefe + 1, k);
    }
  };
  for (const q of quellen.slice(0, 12)) {
    const j = jsonParsen(q);
    if (j) pruefen(j, 0, "");
  }
  // häufigster Preis mit der besten Schlüssel-Wertung gewinnt
  const rang = [...zaehler.entries()].sort((a, b) => (b[1].punkte + Math.min(b[1].n, 6) * 2) - (a[1].punkte + Math.min(a[1].n, 6) * 2));
  if (rang.length) {
    const [z, e] = rang[0];
    preis.add(z, Math.min(70, e.punkte + Math.min(e.n, 6)), "app-daten");
    if (e.w) waehrung.add(waehrungAus(e.w), 60, "app-daten");
  }

  // auch rohe Muster ohne vollständiges JSON (z. B. abgeschnittene Zustände)
  if (!rang.length) {
    const roh = new Map<number, number>();
    for (const m of entities(html).matchAll(/"(?:salePrice|finalPrice|sellingPrice|currentPrice|priceNumeral|price|priceAmount)"\s*:\s*\{?\s*(?:"(?:amount|value|current)"\s*:\s*)?"?(\d{1,6}(?:[.,]\d{1,2})?)"?/g)) {
      const z = betrag(m[1]);
      if (z !== null) roh.set(z, (roh.get(z) ?? 0) + 1);
      if (roh.size > 200) break;
    }
    const best = [...roh.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) preis.add(best[0], 45 + Math.min(best[1], 5), "app-muster");
  }
  void titel; void bild;
}

/* ------------------------------------------------------------------ */
/*  6) sichtbare Preisfelder (letzte Reserve)                           */
/* ------------------------------------------------------------------ */
function sichtbarePreise(html: string, preis: Sammler<number>, waehrung: Sammler<string>) {
  const geld = /(?:€|EUR)\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|,-|,–)?|\d+(?:,\d{2})?)|(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|,-|,–)|\d+,\d{2}|\d+)\s*(?:€|EUR(?![A-Za-z]))/;
  const treffer = new Map<number, number>();
  let n = 0;
  for (const m of html.matchAll(/<(\w+)[^>]+(?:class|id|data-test(?:id)?)\s*=\s*["'][^"']*(?:price|preis)[^"']*["'][^>]*>([\s\S]{0,400}?)<\/\1>/gi)) {
    if (++n > 400) break;
    const attr = (m[0].slice(0, m[0].indexOf(">")).match(/(?:class|id|data-test(?:id)?)\s*=\s*["']([^"']*)["']/gi) ?? []).join(" ");
    if (istNichtPreis(attr)) continue;
    const t = text(m[2]);
    if (/UVP|statt|vorher|früher|unverbindlich|Grundpreis|Versand|\/\s?(?:kg|g|l|ml|m|Stück|St\.)\b|pro\s/i.test(t)) continue;
    if ((t.match(/\d[\d.,]*\s*(?:€|EUR)|€\s*\d/g) ?? []).length > 1) continue;      // Bereich mit mehreren Preisen
    const g = t.match(geld);
    if (!g) continue;
    const z = betrag(g[1] ?? g[2]);
    if (z !== null) treffer.set(z, (treffer.get(z) ?? 0) + (treffer.size === 0 ? 3 : 1));   // erster Treffer zählt mehr
  }
  const best = [...treffer.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) { preis.add(best[0], 40 + Math.min(best[1], 8), "sichtbar"); waehrung.add("EUR", 30, "sichtbar"); }
}

/* ------------------------------------------------------------------ */
/*  Titel säubern, Sperrseiten erkennen                                 */
/* ------------------------------------------------------------------ */
function titelSaeubern(t: string, shop: string, host: string): string {
  let s = t.replace(/\s+/g, " ").trim();
  s = s.replace(/^Amazon\.[a-z.]+\s*:\s*/i, "").replace(/\s*:\s*Amazon\.[a-z.]+\s*:.*$/i, "").replace(/\s*:\s*Amazon\.[a-z.]+$/i, "");
  const marke = (host.replace(/^www\./, "").split(".")[0] || "").toLowerCase();
  const teile = s.split(/\s+(?:\||–|—|-|::|·)\s+/);
  while (teile.length > 1) {
    const letzter = teile[teile.length - 1].toLowerCase();
    if ((marke && letzter.replace(/[^a-z]/g, "").includes(marke.replace(/[^a-z]/g, ""))) || (shop && letzter.includes(shop.toLowerCase())) || /online|shop|kaufen|günstig|bestellen/.test(letzter)) teile.pop();
    else break;
  }
  s = teile.join(" - ").replace(/\s+(?:online\s+)?(?:kaufen|bestellen)(?:\s+bei\s+\S+)?$/i, "").trim();
  return s.slice(0, 160);
}

const SPERRE = /robot check|captcha|access denied|zugriff verweigert|just a moment|attention required|are you a human|pardon our interruption|request blocked|bot detection|sicherheitsüberprüfung|verify you are human|enable javascript and cookies|ungewöhnlich(?:er|en) (?:datenverkehr|aktivitäten)|security check|forbidden|too many requests/i;

function istSperre(a: Abruf, html: string, start: URL): boolean {
  if ([401, 403, 429, 503].includes(a.status)) return true;
  const t = (html.match(/<title[^>]*>([^<]*)<\/title>/i) ?? [])[1] ?? "";
  if (SPERRE.test(t) || (html.length < 60000 && SPERRE.test(html.slice(0, 60000)))) return true;
  try {   // Umleitung auf die Startseite = Produkt nicht erreicht
    const end = new URL(a.endUrl);
    if (start.pathname.length > 3 && (end.pathname === "/" || end.pathname === "") && end.hostname.replace(/^www\./, "") === start.hostname.replace(/^www\./, "")) return true;
  } catch { /* egal */ }
  return false;
}

/* ------------------------------------------------------------------ */
/*  Alles zusammen                                                     */
/* ------------------------------------------------------------------ */
type Ergebnis = { titel: string | null; bild: string | null; preis: number | null; waehrung: string | null; shop: string; herkunft: Record<string, string>; punkte: number };

function auslesen(html: string, seitenUrl: URL, startUrl: URL): Ergebnis {
  const titel = new Sammler<string>(), bild = new Sammler<string>(), preis = new Sammler<number>(), waehrung = new Sammler<string>();
  jsonLd(html, titel, bild, preis, waehrung);
  microdata(html, preis, waehrung, bild, titel);
  metaTags(html, titel, bild, preis, waehrung);
  if (istAmazon(seitenUrl) || istAmazon(startUrl)) amazon(html, asinAus(startUrl) ? startUrl : seitenUrl, titel, bild, preis, waehrung);
  geteiltePreise(html, preis);
  appDaten(html, preis, waehrung, titel, bild);
  sichtbarePreise(html, preis, waehrung);
  produktBilder(html, bild);
  const h1 = html.match(/<h1[^>]*>([\s\S]{1,400}?)<\/h1>/i);
  if (h1) titel.add(text(h1[1]), 60, "h1");
  const tt = html.match(/<title[^>]*>([\s\S]{1,400}?)<\/title>/i);
  if (tt) titel.add(text(tt[1]), 40, "title");

  const shop = meta(html, "og:site_name") ?? seitenUrl.hostname.replace(/^www\./, "");
  const p = preis.bester(), w = waehrung.bester(), b = bild.bester();
  // Titel: Ist der Name aus den Produktdaten nur der Anfang eines ausführlicheren Titels
  // (IKEA: "UPPLAND" vs. "UPPLAND 3er-Sofa, Blekinge weiß"), den ausführlicheren nehmen.
  let t = titel.bester();
  if (t) {
    const kurz = t.wert.trim().toLowerCase();
    const laenger = titel.liste
      .filter((k) => k !== t && k.punkte >= 40)
      .map((k) => ({ k, sauber: titelSaeubern(k.wert, meta(html, "og:site_name") ?? "", seitenUrl.hostname) }))
      .filter((x) => x.sauber.toLowerCase().includes(kurz) && x.sauber.length > kurz.length + 3 && x.sauber.length <= kurz.length + 120)
      .sort((x, y) => y.k.punkte - x.k.punkte)[0];
    if (laenger && kurz.length < 40) t = { wert: laenger.sauber, punkte: t.punkte, quelle: t.quelle + "+" + laenger.k.quelle };
  }

  // Bilder: absolute https-Adresse, Logos meiden
  let bildUrl: string | null = null;
  const bilder = bild.liste.slice().sort((x, y) => y.punkte - x.punkte);
  for (const k of bilder) {
    try {
      const u = new URL(entities(k.wert).trim(), seitenUrl);
      if (u.protocol === "http:") u.protocol = "https:";
      if (!erlaubt(u)) continue;
      if (/logo|sprite|placeholder|blank\.gif|transparent|favicon/i.test(u.pathname) && bilder.length > 1 && k !== bilder[bilder.length - 1]) continue;
      bildUrl = u.toString(); break;
    } catch { /* weiter */ }
  }
  return {
    titel: t ? titelSaeubern(t.wert, shop, seitenUrl.hostname) : null,
    bild: bildUrl,
    preis: p ? p.wert : null,
    waehrung: p ? (w?.wert ?? "EUR") : null,
    shop,
    herkunft: { titel: t?.quelle ?? "-", bild: b?.quelle ?? "-", preis: p?.quelle ?? "-" },
    punkte: (t ? 1 : 0) + (bildUrl ? 1 : 0) + (p ? 2 : 0),
  };
}

function zusammenfuehren(a: Ergebnis, b: Ergebnis | null): Ergebnis {
  if (!b) return a;
  const r = { ...a, herkunft: { ...a.herkunft } };
  if (!r.titel && b.titel) { r.titel = b.titel; r.herkunft.titel = "jina:" + b.herkunft.titel; }
  if (!r.bild && b.bild) { r.bild = b.bild; r.herkunft.bild = "jina:" + b.herkunft.bild; }
  if (r.preis === null && b.preis !== null) { r.preis = b.preis; r.waehrung = b.waehrung; r.herkunft.preis = "jina:" + b.herkunft.preis; }
  return r;
}

/* Amazon-Links vereinfachen (Tracking weg, Kurzlinks auflösen passiert beim Abruf) */
function normalisieren(u: URL): URL {
  if (istAmazon(u)) {
    const asin = asinAus(u);
    if (asin && !/amzn\./i.test(u.hostname)) return new URL(`https://${u.hostname}/dp/${asin}?th=1&psc=1`);
  }
  return u;
}

async function ueberJina(url: URL): Promise<string | null> {
  const kopf: Record<string, string> = { "Accept": "text/html", "X-Return-Format": "html", "X-Timeout": "25", "X-Locale": "de-DE" };
  if (JINA_KEY) kopf["Authorization"] = `Bearer ${JINA_KEY}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 28000);
  try {
    const r = await fetch("https://r.jina.ai/" + url.toString(), { headers: kopf, signal: ctrl.signal });
    if (!r.ok) return null;
    const s = await r.text();
    return s.length > 200 ? s.slice(0, MAX_SEITE) : null;
  } catch { return null; } finally { clearTimeout(t); }
}

async function produktInfos(start: URL) {
  const ziel = normalisieren(start);
  const a = await holen(ziel, MAX_SEITE, BROWSER_KOPF);
  let erg: Ergebnis | null = null;
  let gesperrt = true;
  if (a && a.bytes.length && /html|xml|text\/plain/.test(a.typ || "text/html")) {
    const html = alsText(a);
    gesperrt = istSperre(a, html, ziel);
    if (!gesperrt) erg = auslesen(html, new URL(a.endUrl), start);
  }
  // Zweiter Versuch über Jina, wenn gesperrt oder Preis/Bild fehlen
  if (!erg || erg.preis === null || !erg.bild || !erg.titel) {
    const html2 = await ueberJina(ziel);
    if (html2 && !SPERRE.test((html2.match(/<title[^>]*>([^<]*)/i) ?? [])[1] ?? "")) {
      const e2 = auslesen(html2, ziel, start);
      erg = erg ? zusammenfuehren(erg, e2) : e2;
      if (erg) erg.herkunft.weg = gesperrt ? "jina" : "direkt+jina";
    }
  }
  if (erg && !erg.herkunft.weg) erg.herkunft.weg = "direkt";
  return { erg, gesperrt };
}

/* ------------------------------------------------------------------ */
/*  Bild herunterladen (für die Übernahme in den eigenen Speicher)      */
/* ------------------------------------------------------------------ */
const BILD_KOPF = { ...BROWSER_KOPF, "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8", "Sec-Fetch-Dest": "image", "Sec-Fetch-Mode": "no-cors" };

async function bildLiefern(start: URL): Promise<Response> {
  let a = await holen(start, MAX_BILD, { ...BILD_KOPF, "Referer": start.origin + "/" });
  if (a && a.typ.includes("html")) {
    // Das ist eine Webseite: deren Produktbild nehmen
    const e = auslesen(alsText(a), new URL(a.endUrl), start);
    if (!e.bild) return antwort({ fehler: "Auf dieser Seite wurde kein Bild gefunden" }, 404);
    const b = new URL(e.bild);
    a = await holen(b, MAX_BILD, { ...BILD_KOPF, "Referer": start.origin + "/" });
  }
  if (!a || a.status >= 400 || !a.bytes.length) return antwort({ fehler: "Bild nicht erreichbar" }, 502);
  if (a.status === 413) return antwort({ fehler: "Bild zu groß" }, 413);
  let typ = a.typ.split(";")[0].trim();
  // Typ notfalls an den ersten Bytes erkennen
  const b0 = a.bytes;
  if (!typ.startsWith("image/")) {
    if (b0[0] === 0xff && b0[1] === 0xd8) typ = "image/jpeg";
    else if (b0[0] === 0x89 && b0[1] === 0x50) typ = "image/png";
    else if (b0[0] === 0x47 && b0[1] === 0x49) typ = "image/gif";
    else if (b0[8] === 0x57 && b0[9] === 0x45 && b0[10] === 0x42 && b0[11] === 0x50) typ = "image/webp";
    else if (b0[4] === 0x66 && b0[5] === 0x74 && b0[6] === 0x79 && b0[7] === 0x70) typ = "image/avif";
    else return antwort({ fehler: "Der Link führt zu keinem Bild" }, 415);
  }
  if (typ === "image/svg+xml") return antwort({ fehler: "SVG-Bilder werden nicht unterstützt" }, 415);
  return new Response(a.bytes, { headers: { ...CORS, "Content-Type": typ, "Cache-Control": "no-store", "X-Bild-Quelle": a.endUrl.slice(0, 500) } });
}

/* ------------------------------------------------------------------ */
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

  const roh = String(body?.bild ?? body?.url ?? "").trim();
  let url: URL;
  try { url = new URL(roh); } catch { return antwort({ fehler: "Ungültiger Link" }, 400); }
  if (!erlaubt(url) || roh.length > 2000) return antwort({ fehler: "Dieser Link wird nicht unterstützt" }, 400);

  if (body?.bild) return await bildLiefern(url);

  const { erg, gesperrt } = await produktInfos(url);
  if (!erg || (!erg.titel && !erg.bild && erg.preis === null)) {
    return antwort({ fehler: gesperrt ? "Der Shop blockiert automatische Abfragen" : "Keine Produktinfos gefunden" }, gesperrt ? 502 : 404);
  }
  return antwort({ titel: erg.titel, bild: erg.bild, preis: erg.preis, waehrung: erg.waehrung, shop: erg.shop, herkunft: erg.herkunft });
}
