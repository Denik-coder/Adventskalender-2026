/* =====================================================================
   Synthora – Farbkreis zum Mischen eigener Farben
   * Kreis: Farbton rundherum, Sättigung nach innen (Mitte = weiß)
   * Regler für die Helligkeit, Hex-Feld (#rrggbb), Vorschau
   SynthoraFarbrad.erstelle({ wert: '#ff3366', aendern: function (hex) {} })
     -> Element mit .setze(hex) und .wert()
   ===================================================================== */
window.SynthoraFarbrad = (function () {
  'use strict';

  function hsvZuRgb(h, s, v) {
    var f = function (n) { var k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5) * 255, f(3) * 255, f(1) * 255];
  }
  function rgbZuHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return { h: h, s: max ? d / max : 0, v: max };
  }
  function zuHex(rgb) { return '#' + rgb.map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join(''); }
  function vonHex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  function erstelle(opts) {
    opts = opts || {};
    var GROESSE = 200;
    var box = document.createElement('div');
    box.className = 'farbrad';

    var flaeche = document.createElement('div'); flaeche.className = 'farbrad-kreis';
    var c = document.createElement('canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = GROESSE * dpr;
    c.setAttribute('role', 'slider');
    c.setAttribute('aria-label', 'Farbkreis: Farbton und Sättigung (Pfeiltasten)');
    c.tabIndex = 0;
    var punkt = document.createElement('span'); punkt.className = 'farbrad-punkt';
    flaeche.appendChild(c); flaeche.appendChild(punkt);

    var seite = document.createElement('div'); seite.className = 'farbrad-seite';
    var vorschau = document.createElement('span'); vorschau.className = 'farbrad-vorschau';
    var hexFeld = document.createElement('input');
    hexFeld.type = 'text'; hexFeld.maxLength = 7; hexFeld.spellcheck = false; hexFeld.autocomplete = 'off';
    hexFeld.setAttribute('aria-label', 'Farbe als Hex-Code');
    var hellLabel = document.createElement('label'); hellLabel.className = 'farbrad-hell';
    var hellText = document.createElement('span'); hellText.textContent = 'Helligkeit';
    var hell = document.createElement('input');
    hell.type = 'range'; hell.min = '0.05'; hell.max = '1'; hell.step = '0.01';
    hellLabel.appendChild(hellText); hellLabel.appendChild(hell);
    seite.appendChild(vorschau); seite.appendChild(hexFeld); seite.appendChild(hellLabel);

    box.appendChild(flaeche); box.appendChild(seite);

    var hsv = { h: 0, s: 1, v: 1 };
    var ctx = c.getContext('2d');
    var gezeichnetV = -1;

    function zeichnen() {
      if (gezeichnetV === hsv.v) return;
      gezeichnetV = hsv.v;
      var n = c.width, r = n / 2, img = ctx.createImageData(n, n), d = img.data;
      for (var y = 0; y < n; y++) {
        for (var x = 0; x < n; x++) {
          var dx = x - r + 0.5, dy = y - r + 0.5, dist = Math.sqrt(dx * dx + dy * dy), i = (y * n + x) * 4;
          if (dist > r) { d[i + 3] = 0; continue; }
          var h = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360;
          var rgb = hsvZuRgb(h, Math.min(1, dist / (r - 1)), hsv.v);
          d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
          d[i + 3] = dist > r - 1 ? Math.round((r - dist) * 255) : 255;     // weiche Kante
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    function anzeigen(ausHex) {
      zeichnen();
      var w = GROESSE / 2, winkel = hsv.h * Math.PI / 180;
      punkt.style.left = (w + Math.cos(winkel) * hsv.s * (w - 1)) + 'px';
      punkt.style.top = (w - Math.sin(winkel) * hsv.s * (w - 1)) + 'px';
      var h = wert();
      punkt.style.background = h;
      vorschau.style.background = h;
      if (!ausHex) hexFeld.value = h;
      hell.value = String(hsv.v);
      hell.style.setProperty('--hell-farbe', zuHex(hsvZuRgb(hsv.h, hsv.s, 1)));
      c.setAttribute('aria-valuetext', h);
    }
    function wert() { return zuHex(hsvZuRgb(hsv.h, hsv.s, hsv.v)); }
    function melden() { if (opts.aendern) opts.aendern(wert()); }

    function ausZeiger(e) {
      var b = c.getBoundingClientRect();
      var dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2;
      hsv.h = (Math.atan2(-dy, dx) * 180 / Math.PI + 360) % 360;
      hsv.s = Math.min(1, Math.sqrt(dx * dx + dy * dy) / (b.width / 2));
      if (hsv.v < 0.06) hsv.v = 1;
      anzeigen(); melden();
    }
    var ziehen = false;
    c.addEventListener('pointerdown', function (e) { ziehen = true; try { c.setPointerCapture(e.pointerId); } catch (x) {} ausZeiger(e); e.preventDefault(); });
    c.addEventListener('pointermove', function (e) { if (ziehen) ausZeiger(e); });
    c.addEventListener('pointerup', function () { ziehen = false; });
    c.addEventListener('pointercancel', function () { ziehen = false; });
    c.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowLeft') hsv.h = (hsv.h + 355) % 360;
      else if (k === 'ArrowRight') hsv.h = (hsv.h + 5) % 360;
      else if (k === 'ArrowUp') hsv.s = Math.min(1, hsv.s + 0.05);
      else if (k === 'ArrowDown') hsv.s = Math.max(0, hsv.s - 0.05);
      else return;
      e.preventDefault(); anzeigen(); melden();
    });
    hell.addEventListener('input', function () { hsv.v = Number(hell.value); anzeigen(); melden(); });
    hexFeld.addEventListener('input', function () {
      var t = hexFeld.value.trim();
      if (t[0] !== '#') t = '#' + t;
      if (/^#[0-9a-f]{6}$/i.test(t)) { var x = vonHex(t); hsv = rgbZuHsv(x[0], x[1], x[2]); anzeigen(true); melden(); }
    });
    hexFeld.addEventListener('blur', function () { hexFeld.value = wert(); });

    box.setze = function (h) {
      if (!/^#[0-9a-f]{6}$/i.test(h || '')) return;
      var x = vonHex(h); hsv = rgbZuHsv(x[0], x[1], x[2]); anzeigen();
    };
    box.wert = wert;
    box.setze(opts.wert || '#ff3366');
    return box;
  }

  return { erstelle: erstelle };
})();
