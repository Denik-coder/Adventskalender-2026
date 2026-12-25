/* =====================================================================
   Synthora – Merken-Knopf (Lesezeichen / Bookmarklet)
   ---------------------------------------------------------------------
   Diese Funktion wird NICHT auf Synthora ausgeführt, sondern als
   Lesezeichen auf der Produktseite, die man gerade ansieht. Sie liest
   Name, Preis, Bild und Link aus der Seite und öffnet Synthora mit diesen
   Daten. Sie muss deshalb komplett eigenständig sein (keine äußeren
   Variablen), denn wunschliste.js macht daraus mit toString() den
   Lesezeichen-Code.
   ===================================================================== */
window.SynthoraMerkenImShop = function (ZIEL) {
  try {
    var d = document;
    var q = function (s) { try { return d.querySelector(s); } catch (e) { return null; } };
    var qa = function (s) { try { return Array.prototype.slice.call(d.querySelectorAll(s)); } catch (e) { return []; } };
    var txt = function (e) { return e ? String(e.getAttribute && e.getAttribute('content') || e.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
    var meta = function (n) { var e = q('meta[property="' + n + '"]') || q('meta[name="' + n + '"]') || q('meta[itemprop="' + n + '"]'); return e ? (e.getAttribute('content') || '').trim() : ''; };
    var betrag = function (v) {
      if (typeof v === 'number') return v > 0 && v < 1e7 ? Math.round(v * 100) / 100 : null;
      var s = String(v || '').replace(/ |\s/g, '');
      var m = s.match(/\d[\d.,']*(?:[.,](?:\d{1,2}|-|–))?/);
      if (!m) return null;
      s = m[0].replace(/'/g, '').replace(/[.,](?:-|–)$/, '');
      var p = s.lastIndexOf('.'), k = s.lastIndexOf(',');
      if (p >= 0 && k >= 0) s = k > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
      else if (k >= 0) s = s.replace(',', '.');
      else if (p >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
      var n = parseFloat(s);
      return n > 0 && n < 1e7 ? Math.round(n * 100) / 100 : null;
    };
    var streich = /old|was|before|strike|uvp|rrp|msrp|regular|original|previous|crossed|unit|grund|base|shipping|versand|delivery|monthly|rate|saving|discount/i;

    var name = '', preis = null, bild = '', waehrung = '';

    /* 1) schema.org-Produktdaten */
    var produkt = null;
    var such = function (o, t) {
      if (!o || typeof o !== 'object' || t > 8) return;
      if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) such(o[i], t + 1); return; }
      var ty = [].concat(o['@type'] || []).join(',');
      if (!produkt && /(^|,)(Product|ProductGroup|IndividualProduct)(,|$)/.test(ty)) produkt = o;
      for (var k in o) if (o[k] && typeof o[k] === 'object') such(o[k], t + 1);
    };
    qa('script[type="application/ld+json"]').forEach(function (s) { try { such(JSON.parse(s.textContent), 0); } catch (e) {} });
    if (produkt) {
      name = String(produkt.name || '');
      var im = produkt.image; im = Array.isArray(im) ? im[0] : im;
      bild = typeof im === 'string' ? im : (im && (im.contentUrl || im.url)) || '';
      var angebote = [].concat(produkt.offers || []);
      [].concat(produkt.hasVariant || []).forEach(function (v) { angebote = angebote.concat(v && v.offers || []); });
      for (var i = 0; i < angebote.length && preis === null; i++) {
        var a = angebote[i] || {};
        preis = betrag(a.price) || betrag(a.lowPrice);
        if (preis === null) [].concat(a.priceSpecification || []).forEach(function (sp) {
          if (preis === null && sp && !/Strikethrough|ListPrice/i.test(String(sp.priceType || ''))) preis = betrag(sp.price);
        });
        waehrung = a.priceCurrency || waehrung;
      }
    }

    /* 2) Amazon */
    var at = q('#productTitle');
    if (at) name = txt(at);
    if (/amazon\./.test(location.hostname)) {
      var bereiche = ['#corePriceDisplay_desktop_feature_div', '#corePrice_feature_div', '#corePrice_desktop', '#apex_desktop', '#apex_offerDisplay_desktop', '#newAccordionRow_0', '#price_inside_buybox', '#priceblock_ourprice', '#priceblock_dealprice'];
      for (var b = 0; b < bereiche.length && preis === null; b++) {
        var c = q(bereiche[b]);
        if (!c) continue;
        var pay = c.querySelector('.priceToPay .a-offscreen, .apexPriceToPay .a-offscreen, .a-price:not([data-a-strike]) .a-offscreen');
        if (pay && betrag(txt(pay))) preis = betrag(txt(pay));
        if (preis === null) {
          var w = c.querySelector('.priceToPay .a-price-whole, .a-price:not([data-a-strike]) .a-price-whole');
          var f = c.querySelector('.priceToPay .a-price-fraction, .a-price:not([data-a-strike]) .a-price-fraction');
          if (w) preis = betrag(txt(w).replace(/[.,]$/, '') + ',' + (f ? txt(f) : '00'));
        }
        if (preis === null && /^#priceblock/.test(bereiche[b])) preis = betrag(txt(c));
      }
      var ai = q('#landingImage') || q('#imgBlkFront') || q('#main-image') || q('#imgTagWrapperId img');
      if (ai) bild = ai.getAttribute('data-old-hires') || ai.getAttribute('src') || bild;
      waehrung = waehrung || 'EUR';
    }

    /* 3) Meta-Tags, Microdata */
    if (!name) name = meta('og:title') || meta('twitter:title') || txt(q('h1')) || d.title;
    if (!bild) bild = meta('og:image') || meta('og:image:secure_url') || meta('twitter:image');
    if (preis === null) preis = betrag(meta('product:price:amount') || meta('og:price:amount'));
    if (preis === null) { var ip = q('[itemprop="price"]'); if (ip) preis = betrag(ip.getAttribute('content') || txt(ip)); }
    waehrung = waehrung || meta('product:price:currency') || meta('og:price:currency');

    /* 4) sichtbare Preisfelder (MediaMarkt, Saturn & Co. nutzen data-test="…price…") */
    if (preis === null) {
      var felder = qa('[data-test*="price" i], [data-testid*="price" i], [class*="price" i], [class*="Price"], [id*="price" i]');
      for (var j = 0; j < felder.length && j < 400 && preis === null; j++) {
        var e = felder[j];
        var kennung = (e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) + ' ' + (e.id || '') + ' ' + (e.getAttribute('data-test') || '') + ' ' + (e.getAttribute('data-testid') || '');
        if (streich.test(kennung) || e.closest('s, del, [data-a-strike]')) continue;
        if (!e.offsetParent && e.getClientRects().length === 0) continue;         /* unsichtbar */
        var t = txt(e);
        if (t.length > 60) continue;
        if (/UVP|statt|vorher|früher|unverbindlich|Grundpreis|Versand|\/\s?(?:kg|g|l|ml|m|Stück|St\.)\b|pro\s/i.test(t)) continue;
        if ((t.match(/\d[\d.,]*\s*(?:€|EUR)|€\s*\d/g) || []).length > 1) continue;   /* Bereich mit mehreren Preisen -> inneres Feld nehmen */
        var g = t.match(/(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|,-|,–)|\d+,\d{2}|\d+)\s*€|€\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|,-)?|\d+(?:,\d{2})?)/);
        if (g) preis = betrag(g[1] || g[2]);
      }
    }

    /* 5) Bild-Reserve: größtes sichtbares Bild im oberen Seitenbereich */
    if (!bild) {
      var best = null, flaeche = 0;
      qa('img').slice(0, 300).forEach(function (img) {
        var r = img.getBoundingClientRect();
        var a2 = r.width * r.height;
        if (r.top < 1400 && r.width > 150 && r.height > 150 && a2 > flaeche && !/logo|icon|sprite/i.test(img.src + ' ' + img.className)) { flaeche = a2; best = img; }
      });
      if (best) bild = best.currentSrc || best.src;
    }

    /* Aufräumen */
    name = name.replace(/^Amazon\.[a-z.]+\s*:\s*/i, '').replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '')
      .replace(/\s*[|–—-]\s*(MediaMarkt|Saturn|OTTO|IKEA[^|]*|Galaxus|Zalando|Amazon[^|]*|eBay|Kaufland|Thalia|Douglas|Lidl|Tchibo|notebooksbilliger[^|]*|Cyberport|Alternate)\s*$/i, '')
      .replace(/\s+(?:online\s+)?(?:kaufen|bestellen)(?:\s+bei\s+\S+)?$/i, '').trim().slice(0, 160);
    try { if (bild) bild = new URL(bild, location.href).href; } catch (e) { bild = ''; }
    if (!/^https:/i.test(bild)) bild = bild.replace(/^http:/i, 'https:');
    if (!/^https:\/\//i.test(bild)) bild = '';

    var link = location.href;
    var asin = location.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
    if (asin && /amazon\./.test(location.hostname)) link = location.origin + '/dp/' + asin[1].toUpperCase();
    else { var kan = q('link[rel="canonical"]'); if (kan && /^https:\/\//.test(kan.href)) link = kan.href; }

    var daten = { n: name, p: preis, w: (waehrung || 'EUR').toUpperCase().slice(0, 3), b: bild, l: link.slice(0, 2000), s: location.hostname.replace(/^www\./, '') };
    var ziel = ZIEL + '#merken=' + encodeURIComponent(JSON.stringify(daten));
    /* Bewusst location statt window.open: eine Webseite kann window.open überschreiben und auf eine
       gefälschte Seite umleiten – location.href kann sie nicht verändern. Ziel ist immer Synthora. */
    location.href = ziel;
  } catch (fehler) {
    alert('Synthora: Auf dieser Seite konnte der Wunsch leider nicht gelesen werden.');
  }
};
