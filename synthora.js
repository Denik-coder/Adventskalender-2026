/* =====================================================================
   Synthora – Interaktionen der Startseite
   * Kacheln: 3D-Neigung, Lichtschein, leuchtender Rahmen, weicher Reset
   * Klick-Sound + Zoom-Übergang zur Zielseite
   * Spiele-Auswahl (Snake / Rex), Suche, Profil-Menü, Begrüßung
   ===================================================================== */
(function () {
  'use strict';

  /* ===================== EINSTELLWERTE ===================== */
  var KACHEL = {
    maxNeigung: 7,        // Grad
    glaettung: 0.14,      // 0..1 – kleiner = träger/weicher
    sound: 'sounds/klick.mp3',
    lautstaerke: 0.55,
    wechselVerzoegerung: 430  // ms bis zur nächsten Seite (Sound + Zoom)
  };
  /* ========================================================= */

  var feinZeiger = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Sound ---------- */
  var klang = null;
  try {
    klang = new Audio(KACHEL.sound);
    klang.preload = 'none';                 // erst nach dem Seitenaufbau laden (siehe unten)
    window.addEventListener('load', function () { setTimeout(function () { klang.preload = 'auto'; klang.load(); }, 1500); });
    klang.volume = KACHEL.lautstaerke;
  } catch (e) {}
  function spielen() {
    if (!klang) return;
    try {
      klang.pause();
      klang.currentTime = 0;
      var p = klang.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  /* ---------- Seitenwechsel ---------- */
  function wechsle(url, e) {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return;   // neuer Tab: normal
    if (e) e.preventDefault();
    spielen();
    document.documentElement.classList.add('wechsel');
    setTimeout(function () { window.location.href = url; }, ruhig ? 150 : KACHEL.wechselVerzoegerung);
  }
  // Zurück-Taste (bfcache): Zustand zurücksetzen
  window.addEventListener('pageshow', function () {
    document.documentElement.classList.remove('wechsel');
    if (klang) { try { klang.pause(); } catch (e) {} }
  });

  /* ---------- Kachel-Tilt ---------- */
  var aktive = [];   // Kacheln, die gerade animiert werden
  var laeuft = false, letzte = 0;

  function Kachel(el) {
    this.el = el;
    this.fl = el.querySelector('.kachel-flaeche');
    this.rx = 0; this.ry = 0; this.an = 0; this.mx = 50; this.my = 50;
    this.zrx = 0; this.zry = 0; this.zan = 0; this.zmx = 50; this.zmy = 50;
    var self = this;
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { self.zan = 1; self.bewegen(e); } });
    el.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') self.bewegen(e); });
    el.addEventListener('pointerleave', function () { self.zrx = 0; self.zry = 0; self.zan = 0; anstossen(self); });
  }
  Kachel.prototype.bewegen = function (e) {
    var r = this.el.getBoundingClientRect();
    var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    px = Math.max(0, Math.min(1, px)); py = Math.max(0, Math.min(1, py));
    this.zry = (px - 0.5) * 2 * KACHEL.maxNeigung;
    this.zrx = -(py - 0.5) * 2 * KACHEL.maxNeigung;
    this.zmx = px * 100; this.zmy = py * 100;
    anstossen(this);
  };
  Kachel.prototype.schritt = function (k) {
    this.rx += (this.zrx - this.rx) * k; this.ry += (this.zry - this.ry) * k;
    this.an += (this.zan - this.an) * k;
    this.mx += (this.zmx - this.mx) * Math.min(1, k * 1.6); this.my += (this.zmy - this.my) * Math.min(1, k * 1.6);
    var s = this.el.style;
    this.el.classList.add('neigt');
    s.setProperty('--rx', this.rx.toFixed(3) + 'deg');
    s.setProperty('--ry', this.ry.toFixed(3) + 'deg');
    s.setProperty('--an', this.an.toFixed(3));
    s.setProperty('--mx', this.mx.toFixed(2) + '%');
    s.setProperty('--my', this.my.toFixed(2) + '%');
    return Math.abs(this.zrx - this.rx) + Math.abs(this.zry - this.ry) + Math.abs(this.zan - this.an) * 10 +
           Math.abs(this.zmx - this.mx) * 0.1 + Math.abs(this.zmy - this.my) * 0.1 > 0.01;
  };

  function anstossen(k) {
    if (aktive.indexOf(k) < 0) aktive.push(k);
    if (!laeuft) { laeuft = true; letzte = performance.now(); requestAnimationFrame(loop); }
  }
  function loop(t) {
    var dt = Math.min(0.05, (t - letzte) / 1000); letzte = t;
    var k = 1 - Math.pow(1 - KACHEL.glaettung, dt * 60);    // bildratenunabhängig
    aktive = aktive.filter(function (x) {
      if (x.schritt(k)) return true;
      if (!x.zan) x.el.classList.remove('neigt');         // wieder in Ruhe: 3D-Ebene auflösen -> volle Schärfe
      return false;
    });
    if (aktive.length) requestAnimationFrame(loop); else laeuft = false;
  }

  function kachelnEinrichten(wurzel) {
    wurzel.querySelectorAll('.kachel').forEach(function (el) {
      if (el._k) return;
      el._k = feinZeiger && !ruhig ? new Kachel(el) : true;
      el.addEventListener('click', function (e) {
        var ziel = el.getAttribute('data-aktion');
        if (ziel === 'spiele') { e.preventDefault(); spielen(); dialogAuf(); return; }
        if (el.classList.contains('kachel--leer')) {
          e.preventDefault();
          el.classList.remove('wackeln'); void el.offsetWidth; el.classList.add('wackeln');
          return;
        }
        var href = el.getAttribute('href');
        if (href) wechsle(href, e);
      });
    });
  }
  kachelnEinrichten(document);

  /* ---------- Dialoge (Spiele, Konto, Anpassen) ---------- */
  var zuletztFokus = null;
  function oeffne(d, fokusAuswahl) {
    if (!d) return;
    zuletztFokus = document.activeElement;
    d.classList.add('offen');
    d.setAttribute('aria-hidden', 'false');
    setTimeout(function () {
      var f = d.querySelector(fokusAuswahl || '.kachel, input, button:not(.dialog-zu)');
      if (f) f.focus();
    }, 60);
  }
  function schliesse(d) {
    if (!d || !d.classList.contains('offen')) return;
    d.classList.remove('offen');
    d.setAttribute('aria-hidden', 'true');
    if (zuletztFokus && zuletztFokus.focus) zuletztFokus.focus();
  }
  document.querySelectorAll('.dialog').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d) schliesse(d); });
    var zu = d.querySelector('.dialog-zu');
    if (zu) zu.addEventListener('click', function () { schliesse(d); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') document.querySelectorAll('.dialog.offen').forEach(schliesse);
  });

  var dialog = document.getElementById('spieleDialog');
  function dialogAuf() { oeffne(dialog); }
  document.querySelectorAll('[data-aktion="spiele"]').forEach(function (b) {
    if (!b.classList.contains('kachel')) b.addEventListener('click', function (e) { e.preventDefault(); dialogAuf(); });
  });

  /* Navigationslinks bekommen denselben Sound + Übergang */
  document.querySelectorAll('.nav a[href$=".html"], .nav a[href*=".html#"], .profil-menue a').forEach(function (a) {
    a.addEventListener('click', function (e) { wechsle(a.getAttribute('href'), e); });
  });

  /* für synthora-konto.js */
  window.Synthora = { wechsle: wechsle, spielen: spielen, oeffne: oeffne, schliesse: schliesse };

  /* ---------- Suche ---------- */
  var ZIELE = [
    { n: 'Semesterplaner', d: 'Studium, Termine, Klausuren, Mensa', u: 'semesterplaner.html', s: 'studium semester termine klausur vorlesung mensa dhbw stundenplan' },
    { n: 'Finanz-Hub', d: 'Währungen, Aktien & Krypto', u: 'finanzen.html', s: 'finanzen aktien krypto bitcoin ethereum währung dollar kurse börse geld' },
    { n: 'Snake', d: 'Zeitvertreib', u: 'snake.html', s: 'spiel games snake zeitvertreib' },
    { n: 'Rex', d: 'Zeitvertreib', u: 'rex.html', s: 'spiel games rex dino zeitvertreib' },
    { n: 'Wunschliste', d: 'Deine Wunschlisten', u: 'wunschliste.html', s: 'wunschliste wünsche geschenke ideen liste' },
    { n: 'Community', d: 'Teilen, entdecken, kommentieren', u: 'community.html', s: 'community teilen freunde listen watchlist profil kommentare' },
    { n: 'Adventskalender', d: 'Ideen für mich & andere', u: 'adventskalender.html', s: 'advent weihnachten geschenke ideen' },
    { n: 'Deko Zimmer', d: 'Wunschliste', u: 'deko-zimmer.html', s: 'deko zimmer funko figuren' },
    { n: 'Technik Gadgets', d: 'Wunschliste', u: 'technik-gadgets.html', s: 'technik gadgets kabel usb' },
    { n: 'Lifestyle (Mode)', d: 'Wunschliste', u: 'lifestyle-mode.html', s: 'mode kleidung lifestyle hemd hose' },
    { n: 'Potenzielle Weihnachtsgeschenke', d: 'Wunschliste', u: 'potenzielle-weihnachtsgeschenke.html', s: 'geschenke weihnachten' },
    { n: 'Wetter', d: 'Das Wichtigste auf einen Blick', u: 'wetter.html', s: 'wetter schnee temperatur info' },
    { n: 'Semesterplan-Widget', d: 'Für den iPhone-Homescreen', u: 'widget.html', s: 'widget iphone scriptable' }
  ];
  var eingabe = document.getElementById('suche');
  var liste = document.getElementById('sucheListe');
  var auswahl = 0, treffer = [];
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function suchen() {
    var q = norm(eingabe.value.trim());
    if (!q) { liste.hidden = true; return; }
    treffer = ZIELE.filter(function (z) { return norm(z.n + ' ' + z.d + ' ' + z.s).indexOf(q) >= 0; });
    auswahl = 0;
    liste.innerHTML = '';
    if (!treffer.length) {
      liste.innerHTML = '<li class="leer">Nichts gefunden.</li>';
    } else {
      treffer.forEach(function (z, i) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = z.u; a.textContent = z.n;
        var sm = document.createElement('small'); sm.textContent = z.d; a.appendChild(sm);
        if (i === 0) a.className = 'aktiv';
        a.addEventListener('click', function (e) { wechsle(z.u, e); });
        li.appendChild(a); liste.appendChild(li);
      });
    }
    liste.hidden = false;
  }
  eingabe.addEventListener('input', suchen);
  eingabe.addEventListener('focus', suchen);
  eingabe.addEventListener('keydown', function (e) {
    if (liste.hidden || !treffer.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      auswahl = (auswahl + (e.key === 'ArrowDown' ? 1 : -1) + treffer.length) % treffer.length;
      liste.querySelectorAll('a').forEach(function (a, i) { a.classList.toggle('aktiv', i === auswahl); });
    } else if (e.key === 'Enter') {
      e.preventDefault(); wechsle(treffer[auswahl].u);
    } else if (e.key === 'Escape') { liste.hidden = true; eingabe.blur(); }
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('.suche')) liste.hidden = true; });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== eingabe && !/input|textarea/i.test(document.activeElement.tagName)) {
      e.preventDefault(); eingabe.focus();
    }
  });

  /* ---------- Begrüßung (Name setzt synthora-konto.js nach dem Login) ---------- */
  function gruss(name) {
    var g = document.getElementById('gruss');
    if (!g) return;
    var d = new Date(), h = d.getHours();
    var t = h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : h < 22 ? 'Guten Abend' : 'Gute Nacht';
    var datum = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    g.textContent = t + (name ? ', ' + name : '') + ' · ' + datum;
  }
  gruss(null);
  window.Synthora.gruss = gruss;
})();
