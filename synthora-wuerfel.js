/* =====================================================================
   Synthora – schwarzer Hochglanz-Zauberwürfel (Three.js / WebGL)
   ---------------------------------------------------------------------
   * 27 Einzelsteine: Chrom-Körper mit abgerundeten Kanten + schwarze
     Lack-Kacheln (Klarlack) auf jeder Aussenseite.
   * Keine Farben: jede Kachel sieht nur durch Licht & Reflexionen
     anders aus (Umgebungs-Reflexionen aus einem eigenen "Fotostudio").
   * Bewegung: langsames Taumeln des ganzen Würfels + echte
     Schicht-Drehungen (wie beim Verdrehen eines Zauberwürfels).
   ===================================================================== */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ===================== EINSTELLWERTE ===================== */
const W = {
  drehTempo: 0.22,          // Grund-Drehung um die Hochachse (rad/s)
  zugDauer: 0.85,           // Dauer einer Schicht-Drehung (s)
  zugPause: [0.35, 1.1],    // Pause zwischen zwei Zügen (s)
  zuegeProFolge: 7,         // danach wird zurückgedreht + kurze Ruhephase
  ruhePhase: 2.2,           // s
  mausNeigung: 0.18,        // wie stark der Würfel der Maus folgt (rad)
  belichtung: 1.05
};
/* ========================================================= */

const host = document.getElementById('wuerfel');
const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    host.classList.add('wuerfel--fallback');
    return;
  }
  /* Schärfe: auf normalen Bildschirmen (1 Bildpunkt pro Pixel) mit doppelter Auflösung rechnen und
     genau 2:1 verkleinern – glatte Kanten und Glanzlichter statt Treppchen. Retina/Handy: volle Auflösung. */
  const dichte = () => { const d = window.devicePixelRatio || 1; return d < 2 ? d * 2 : Math.min(d, 3); };
  renderer.setPixelRatio(dichte());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = W.belichtung;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 15.5);

  /* ---------- Fotostudio als Reflexions-Umgebung ---------- */
  function studio() {
    const env = new THREE.Scene();
    const raum = new THREE.Mesh(
      new THREE.BoxGeometry(40, 40, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.012, 0.02), side: THREE.BackSide })
    );
    env.add(raum);
    function panel(w, h, farbe, staerke, pos, blick) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(...farbe).multiplyScalar(staerke), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(...blick);
      env.add(m);
    }
    // grosse Softboxen oben / oben-hinten (weiche, edle Hauptreflexion auf der Oberseite)
    panel(16, 8, [1, 1, 1], 5, [0, 18, 3], [0, 0, 0]);
    // gestreifte Softbox oben-hinten: die Oberseite bekommt wandernde Glanzbänder statt flacher Fläche
    [[3.2, 10, 1.4], [2.2, 12.5, 0.45], [1.4, 14.5, 2.6], [3.0, 16.5, 0.7]].forEach(([h, y, hell]) =>
      panel(26, h, [0.93, 0.95, 1], hell, [0, y, -(26 - y)], [0, 0, 0]));
    // Ring aus senkrechten Lichtstreifen unterschiedlicher Helligkeit:
    // dadurch spiegelt jede Kachel je nach Winkel etwas anderes
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      const hell = [2.0, 0.35, 3.4, 0.7, 0.2, 2.6, 0.5, 1.5, 0.3, 2.2][i];
      const breite = [1.2, 2.4, 0.8, 1.8, 3, 1, 2, 1.3, 2.6, 0.8][i];
      panel(breite, 16, [0.95, 0.96, 1], hell, [Math.cos(a) * 18, 1, Math.sin(a) * 18], [0, 1, 0]);
    }
    // farbige Streiflichter: kühles Cyan rechts, Violett links (Akzentfarben der Seite)
    panel(1.8, 24, [0.45, 0.9, 1], 2.4, [17.5, 0, 6], [0, 0, 0]);
    panel(1.8, 24, [0.72, 0.5, 1], 2.2, [-17.5, 0, 4], [0, 0, 0]);
    // dunkler, warmer "Boden" mit Verlauf (wie im Referenzvideo) + Horizontbänder
    [[0.16, -19.5], [0.3, -17], [0.5, -14.5]].forEach(([hell, y], i) =>
      panel(40, 14 - i * 4, [0.5, 0.34, 0.26], hell, [0, y, 0], [0, 0, 0]));
    panel(40, 1.6, [0.62, 0.52, 0.72], 1.1, [0, -2, -19.5], [0, -2, 0]);
    panel(40, 1.6, [0.62, 0.52, 0.72], 0.8, [0, -2, 19.5], [0, -2, 0]);
    // kleine, sehr helle Punktlichter -> funkelnde Lichtpunkte auf den Kacheln
    const spot = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(40) });
    [[6, 9, 14], [-9, 5, 14], [11, -3, 12], [-3, 13, 10]].forEach(p => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), spot);
      s.position.set(...p); env.add(s);
    });
    // Kontur-Licht von hinten
    panel(16, 1.2, [1, 1, 1], 1.6, [0, 6, -18], [0, 0, 0]);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(env, 0.015).texture;
    pmrem.dispose();
    return tex;
  }
  scene.environment = studio();

  // zusätzlich ein paar echte Lichter für knackige Glanzpunkte
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 7, 9); scene.add(key);
  const rimC = new THREE.PointLight(0x5ee7f2, 14, 30, 1.6); rimC.position.set(7, -2, 4); scene.add(rimC);
  const rimV = new THREE.PointLight(0xb07bff, 14, 30, 1.6); rimV.position.set(-7, 3, 3); scene.add(rimV);

  /* ---------- Materialien ---------- */
  const chrom = new THREE.MeshPhysicalMaterial({
    color: 0xc8ccd6, metalness: 1, roughness: 0.16, envMapIntensity: 1.25
  });
  const lack = new THREE.MeshPhysicalMaterial({
    color: 0x050507, metalness: 0.15, roughness: 0.05,
    clearcoat: 1, clearcoatRoughness: 0.02,
    ior: 1.6, envMapIntensity: 1.6, specularIntensity: 1
  });
  const kern = new THREE.MeshStandardMaterial({ color: 0x020203, metalness: 0.2, roughness: 0.6 });

  /* ---------- Geometrien ---------- */
  const ABSTAND = 1.0;
  const koerperGeo = new RoundedBoxGeometry(0.965, 0.965, 0.965, 6, 0.11);
  const innenGeo = new RoundedBoxGeometry(0.9, 0.9, 0.9, 2, 0.05);

  function rundesQuadrat(g, r) {
    const s = new THREE.Shape(), h = g / 2;
    s.moveTo(-h + r, -h);
    s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
    s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
    s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
    s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
    return s;
  }
  const kachelGeo = new THREE.ExtrudeGeometry(rundesQuadrat(0.82, 0.12), {
    depth: 0.02, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 5, curveSegments: 14
  });
  kachelGeo.computeVertexNormals();

  /* ---------- Würfel aufbauen ---------- */
  const wuerfel = new THREE.Group();
  const neigung = new THREE.Group();   // Maus-Neigung
  neigung.add(wuerfel);
  scene.add(neigung);

  const steine = [];
  const SEITEN = [
    { n: [1, 0, 0], rot: [0, Math.PI / 2, 0] }, { n: [-1, 0, 0], rot: [0, -Math.PI / 2, 0] },
    { n: [0, 1, 0], rot: [-Math.PI / 2, 0, 0] }, { n: [0, -1, 0], rot: [Math.PI / 2, 0, 0] },
    { n: [0, 0, 1], rot: [0, 0, 0] }, { n: [0, 0, -1], rot: [0, Math.PI, 0] }
  ];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const stein = new THREE.Group();
    stein.position.set(x * ABSTAND, y * ABSTAND, z * ABSTAND);
    stein.add(new THREE.Mesh(koerperGeo, chrom));
    stein.add(new THREE.Mesh(innenGeo, kern));
    SEITEN.forEach(sd => {
      if ((sd.n[0] && sd.n[0] === x) || (sd.n[1] && sd.n[1] === y) || (sd.n[2] && sd.n[2] === z)) {
        const k = new THREE.Mesh(kachelGeo, lack);
        k.rotation.set(...sd.rot);
        k.position.set(sd.n[0] * 0.475, sd.n[1] * 0.475, sd.n[2] * 0.475);
        stein.add(k);
      }
    });
    wuerfel.add(stein);
    steine.push(stein);
  }

  /* ---------- Schicht-Drehungen ---------- */
  const ACHSEN = ['x', 'y', 'z'];
  let zug = null, folge = [], rueckweg = [], pauseBis = 0.8, zeit = 0;
  const dreher = new THREE.Group();
  wuerfel.add(dreher);

  function zufallsZug(letzter) {
    let z;
    do {
      z = { achse: ACHSEN[Math.floor(Math.random() * 3)], schicht: [-1, 0, 1][Math.floor(Math.random() * 3)],
            richtung: Math.random() < 0.5 ? 1 : -1, viertel: Math.random() < 0.18 ? 2 : 1 };
    } while (letzter && letzter.achse === z.achse && letzter.schicht === z.schicht);
    return z;
  }

  function zugStarten(z) {
    dreher.rotation.set(0, 0, 0);
    dreher.updateMatrixWorld();
    steine.forEach(s => {
      if (Math.round(s.position[z.achse] / ABSTAND) === z.schicht) dreher.attach(s);
    });
    zug = { ...z, t: 0, dauer: W.zugDauer * (z.viertel === 2 ? 1.35 : 1) };
  }

  function zugBeenden() {
    dreher.updateMatrixWorld();
    [...dreher.children].forEach(s => {
      wuerfel.attach(s);
      s.position.set(Math.round(s.position.x), Math.round(s.position.y), Math.round(s.position.z)).multiplyScalar(ABSTAND);
      // Rotation auf exakte 90°-Schritte einrasten
      const e = new THREE.Euler().setFromQuaternion(s.quaternion);
      const r = v => Math.round(v / (Math.PI / 2)) * (Math.PI / 2);
      s.rotation.set(r(e.x), r(e.y), r(e.z));
    });
    dreher.rotation.set(0, 0, 0);
    zug = null;
  }

  const ease = t => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;   // easeInOutQuart

  function naechsterZug() {
    if (!folge.length && !rueckweg.length) {
      // neue Folge planen
      let letzter = null;
      for (let i = 0; i < W.zuegeProFolge; i++) { letzter = zufallsZug(letzter); folge.push(letzter); }
      rueckweg = folge.slice().reverse().map(z => ({ ...z, richtung: -z.richtung }));
    }
    if (folge.length) return folge.shift();
    const z = rueckweg.shift();
    if (!rueckweg.length) z.danachRuhe = true;
    return z;
  }

  /* ---------- Maus / Größe / Sichtbarkeit ---------- */
  let mx = 0, my = 0, nx = 0, ny = 0;
  window.addEventListener('pointermove', e => {
    mx = (e.clientX / window.innerWidth) * 2 - 1;
    my = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function groesse() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));   // ganze Pixel -> kein Weichzeichnen
    renderer.setPixelRatio(dichte());
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(groesse).observe(host);
  groesse();

  let sichtbar = true, laeuft = false, letzte = performance.now();
  new IntersectionObserver(e => { sichtbar = e[0].isIntersecting; if (sichtbar) los(); }, { threshold: 0 }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) los(); });

  function los() {
    if (laeuft) return;
    laeuft = true; letzte = performance.now();
    requestAnimationFrame(frame);
  }

  wuerfel.rotation.set(0.52, -0.62, 0.05);
  let basisY = -0.62;

  function frame(jetzt) {
    if (!sichtbar || document.hidden) { laeuft = false; return; }
    const dt = Math.min(0.05, (jetzt - letzte) / 1000); letzte = jetzt;
    zeit += dt;

    // Taumeln: Hochachse + sanftes Kippen (wie im GIF)
    basisY += dt * W.drehTempo * (ruhig ? 0.3 : 1);
    wuerfel.rotation.y = basisY;
    wuerfel.rotation.x = 0.5 + Math.sin(zeit * 0.31) * 0.16;
    wuerfel.rotation.z = Math.sin(zeit * 0.23 + 1) * 0.09;
    neigung.position.y = Math.sin(zeit * 0.8) * 0.08;   // leichtes Schweben

    // Maus-Neigung (weich)
    nx += (mx - nx) * Math.min(1, dt * 2.5); ny += (my - ny) * Math.min(1, dt * 2.5);
    neigung.rotation.y = nx * W.mausNeigung;
    neigung.rotation.x = ny * W.mausNeigung * 0.7;

    // Umgebung dreht sich minimal -> Lichtreflexe wandern über die Kacheln
    scene.environmentRotation.y = zeit * 0.05;

    if (!ruhig) {
      if (zug) {
        zug.t += dt / zug.dauer;
        const p = ease(Math.min(1, zug.t));
        dreher.rotation[zug.achse] = p * zug.richtung * zug.viertel * Math.PI / 2;
        if (zug.t >= 1) {
          const ruhe = zug.danachRuhe;
          zugBeenden();
          pauseBis = zeit + (ruhe ? W.ruhePhase : W.zugPause[0] + Math.random() * (W.zugPause[1] - W.zugPause[0]));
        }
      } else if (zeit > pauseBis) {
        zugStarten(naechsterZug());
      }
    }

    renderer.render(scene, camera);
    host.classList.add('wuerfel--bereit');
    requestAnimationFrame(frame);
  }
  los();
}

if (host) {
  try { start(); } catch (e) { console.warn('Würfel konnte nicht starten:', e); host.classList.add('wuerfel--fallback'); }
}
