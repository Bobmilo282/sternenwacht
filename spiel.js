import { Ton } from './ton.js';
import { Signal, Tafel } from './signal.js';
import { TOUCH, APP, finger, brummt } from './finger.js';
import { Kopf, BILDER } from './kopf.js';
import * as THREE from 'three';
import {GLTFLoader} from './lib/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from './lib/jsm/controls/OrbitControls.js';
import {EffectComposer} from './lib/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from './lib/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './lib/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from './lib/jsm/postprocessing/OutputPass.js';

addEventListener('unhandledrejection', () => { const l = document.getElementById('laden'); if (l) l.textContent = 'Laden hat nicht geklappt – bitte F5 drücken'; });
const S = window.sternenwacht, $ = i => document.getElementById(i), rahmen = $('rahmen');
const PX = 462, PY = 1085, ARM = [468, 775], KUPPEL = [468, 780], EBENE = 1.0;
const PILZE = [[286, 432], [452, 440], [372, 580]], KRATER = [[640, 452], [755, 512], [645, 572]];
const grad = Math.PI / 180, V3 = THREE.Vector3;

const r = new THREE.WebGLRenderer({canvas: $('bild'), antialias: false, powerPreference: 'high-performance'});
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
const szene = new THREE.Scene(); const NACHT = new THREE.Color(0x05060c); szene.background = NACHT;
const pm = new THREE.PMREMGenerator(r); szene.environment = pm.fromScene(studio(), 0.02).texture; szene.environmentIntensity = 1;
function studio() {                                  // dunkler Raum mit wenigen Lichtleisten, wie im Blender-Aufbau
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({color: new THREE.Color(0.02, 0.021, 0.035), side: THREE.BackSide})));
  for (const [x, y, z, b, t, f, h] of [[0, 20, -9, 9, 1.4, 0xfff1de, 3.2], [0, 22, 7, 8, 1.2, 0xeaf0ff, 2.2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, t), new THREE.MeshBasicMaterial({color: new THREE.Color(f).multiplyScalar(h), side: THREE.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  return s;
}
const kam = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
// Nur der Tisch wird beleuchtet: ein Strahler von oben, dazu Lampen im Spielfeld
const strahler = (x, y, z, zx, zz, f, st, w) => { const l = new THREE.SpotLight(f, st, 0, w, 0.7, 1.4); l.position.set(x, y, z); l.target.position.set(zx, 0, zz); szene.add(l, l.target); };
strahler(-9, 17, 5, 5, 6.5, 0xfff0dc, 175, 0.36); strahler(19, 17, 16, 5, 14.5, 0xe6ecff, 160, 0.38);   // von der Seite, damit sich nichts grell zur Kamera spiegelt
for (const [x, z, f, st] of [[1.5, 6.6, 0x59e7ff, 5], [2.4, 15.4, 0xffb060, 4], [6.9, 15.4, 0xffb060, 4], [3.7, 4.8, 0x7fb0ff, 5], [9.6, 24.6, 0xffe6c8, 7]]) { const l = new THREE.PointLight(f, st, 5, 2); l.position.set(x, 1.6, z); szene.add(l); }

const ziel = new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4});
const komp = new EffectComposer(r, ziel); komp.addPass(new RenderPass(szene, kam));
const glanz = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.45, 1.05);
// Am Handy: das Leuchten wird ohnehin weichgezeichnet, darum reicht dafuer eine kleinere Aufloesung (glanzMax Punkte je Bildpunkt)
let glanzMax = TOUCH ? 1.25 : 9; const glanzGroesse = glanz.setSize.bind(glanz); glanz.setSize = (b, h) => { const k = Math.min(1, glanzMax / r.getPixelRatio()); glanzGroesse(b * k, h * k); };
komp.addPass(glanz); komp.addPass(new OutputPass());
const maus = new OrbitControls(kam, r.domElement); maus.enabled = false;

// ---------- Kameras: Ort, Blickpunkt, noetiger Blickwinkel waagerecht und senkrecht
const KAMERAS = {
  1: {o: [5, 34, 37], z: [5, 0, 11.2], h: 18.8, v: 28.5},
  2: {o: [5, 18.5, 30.5], z: [5, 0, 17.2], h: 30, v: 29},
  3: {folgt: true, o: [0, 17.5, 12.5], h: 32, v: 27},
  4: {o: [5, 8.6, 32.5], z: [5, 0, 15.6], h: 42, v: 34},
  5: {frei: true, h: 28, v: 34},
  6: {o: [5, 30, 52], z: [5, 5.8, 6], h: 22, v: 41, kopf: true},
};
// Ansichten am Handy: immer ist die ganze Breite samt Seitenleisten zu sehen, die Kamera wandert nur hoch und runter
const HOCH = [{name: 'Nah', weit: 26}, {name: 'Von oben', o: [48, 10]}, {name: 'Flach', o: [14, 14.5]}], BREIT = 11;
// Querformat: voll = Anteil der Bildschirmbreite, den die vordere Tischkante einnimmt; der Rest ist links fuers Missionsziel und rechts fuer die Knoepfe
const QUER = [{name: 'Nah', o: [20, 13], voll: .64}, {name: 'Ganzer Tisch', o: [30, 16], v: 34}, {name: 'Flach', o: [10, 17], voll: .64}];
let kameraNr = 3, handy = false, folge = 15, unterkante = 23.5, hochNr = +(localStorage.sternAnsicht ?? 0) % HOCH.length || 0;
// Grafikstufen: beginnt mit der besten und geht nur so weit herunter, wie das Geraet es braucht
const STUFEN = [{p: 3, a: 4, g: 1, s: 1}, {p: 2.25, a: 2, g: 1, s: 4}, {p: 1.75, a: 2, g: 1, s: 4}, {p: 1.5, a: 2, g: 1, s: 4}, {p: 1.35, a: 2, g: 0, s: 8}, {p: 1.2, a: 2, g: 0, s: 0}];
// Handys beginnen mit Stufe 1 (auf dem Pixel gemessen: glatt). Die passende Stufe merkt sich das Geraet; einmal in der Woche wird die naechstschoenere probiert
const [gemerkt, gemerktAm] = (localStorage.sternStufe ?? '').split('|').map(Number), WOCHE = 7 * 864e5, probiert = gemerktAm > 0 && Date.now() - gemerktAm > WOCHE;
let stufe = gemerktAm > 0 ? Math.max(0, Math.min(STUFEN.length - 1, gemerkt - (probiert ? 1 : 0))) : TOUCH ? 1 : 0, gespeichert = gemerktAm > 0 && !probiert ? gemerkt : -1;
function stelle(n) { stufe = Math.min(STUFEN.length - 1, n); const s = STUFEN[stufe]; glanz.enabled = !!s.g; for (const t of [komp.renderTarget1, komp.renderTarget2]) if (t.samples !== s.a) { t.samples = s.a; t.dispose(); } groesse(); }
function groesse() {
  let b = innerWidth, h = innerHeight; if (handy) b = Math.min(b, Math.round(h * 9 / 19.5));
  rahmen.classList.toggle('schmal', b < 620); rahmen.classList.toggle('quer', b > h); rahmen.style.width = b + 'px'; rahmen.style.height = h + 'px';
  const p = Math.min(devicePixelRatio, TOUCH ? STUFEN[stufe].p : Math.min(2, STUFEN[stufe].p)); r.setPixelRatio(p); r.setSize(b, h, false); komp.setPixelRatio(p); komp.setSize(b, h); kam.aspect = b / h;
}
// Hochformat: die vordere Tischkante (z = 20.7, Leisten 1.5 hoch) passt genau in die Breite
function passend(hy, hz, breit = BREIT, kante = 20.75) {
  const neig = Math.atan2(hy, hz); let halb = 20 * grad, tief = 15;
  for (let i = 0; i < 7; i++) { tief = kante - hz + hy / Math.tan(neig + halb); halb = Math.min(40 * grad, Math.atan(breit / 2 / ((hy - 1.5) * Math.sin(neig) + (tief + hz - kante + .05) * Math.cos(neig)) / kam.aspect)); }
  return {hy, hz, neig, halb, tief, rand: Math.tan(neig - Math.atan2(hy - 1, tief + hz + 0.4)) / Math.tan(halb)};      // rand = wo die hintere Kante im Bild liegt, 1 = ganz oben
}
let handyBlick = null, folgeV = 0, kugAlt = null, kugV = 0, spielraum = 2; const WEIT = 2;
function amHandy(dt, z) {
  const quer = kam.aspect >= 1, k = (quer ? QUER : HOCH)[hochNr], kopf = quer ? 1 : 1 - 2 * $('anzeige').offsetHeight / rahmen.clientHeight, schluessel = kam.aspect.toFixed(3) + kopf.toFixed(2) + k.name;
  if (handyBlick?.schluessel !== schluessel) {
    let b; if (quer && k.voll) b = passend(...k.o, BREIT / k.voll, 19.9); else if (quer) { const [hy, hz] = k.o, neig = Math.atan2(hy, hz), halb = k.v / 2 * grad; b = {hy, hz, neig, halb, tief: 20.9 - hz + hy / Math.tan(neig + halb)}; } else if (k.o) b = passend(...k.o);
    else { let u = 52 * grad, o = 85 * grad; for (let i = 0; i < 14; i++) { const m = (u + o) / 2; b = passend(k.weit * Math.sin(m), k.weit * Math.cos(m)); if (b.rand < kopf) u = m; else o = m; } }                        // so steil, dass der Tisch bis unter die Punkte reicht
    handyBlick = {...b, schluessel}; folge = b.tief; folgeV = 0;
  }
  const {hy, hz, neig, halb, tief} = handyBlick, kug = z.k.length ? Math.max(...z.k.map(q => q[1])) / 100 : 99, ruht = z.bereit || z.vorbei;
  // Die Kugel bleibt in der Bildmitte (folge = Mitte des Bilds), nur am oberen und unteren Tischrand bleibt die Kamera stehen.
  // Ein kurzer Vorausblick gleicht die weiche Bewegung aus; Spruenge (neue Kugel, Wurmloch) zaehlen nicht als Tempo
  const oben = Math.min(tief, -0.6 - hz + hy / Math.tan(Math.max(.1, neig - halb * kopf))), grenze = v => Math.min(tief, Math.max(oben, v));
  const weg = kugAlt === null || dt <= 0 ? 0 : (kug - kugAlt) / dt, sprung = Math.abs(weg) > 60; kugAlt = kug; kugV = sprung ? 0 : kugV + (weg - kugV) * Math.min(1, dt * 20);
  const ziel = ruht ? (quer && k.voll ? tief + 3.4 : tief) : grenze(kug + Math.max(-3, Math.min(3, kugV * .12)));
  // Gedaempfte Feder: holt schnell auf, ohne zu rucken oder ueberzuschwingen
  const w0 = ruht || sprung ? 7 : 15; for (let i = 0; i < 4; i++) { const d = Math.min(dt, .05) / 4; folgeV += ((ziel - folge) * w0 * w0 - 2 * w0 * folgeV) * d; folge += folgeV * d; }
  // Nie weiter als ein Stueck hinter der Kugel zurueck; der Spielraum schrumpft nach einem Sprung sanft wieder
  const ab = Math.abs(folge - grenze(kug)); spielraum = ruht || sprung ? Math.max(ab, WEIT) : Math.max(WEIT, spielraum - dt * 25);
  if (!ruht && ab > spielraum) folge = grenze(kug) + Math.sign(folge - grenze(kug)) * spielraum;
  kam.position.set(5, hy, folge + hz); kam.lookAt(5, 0, folge); kam.fov = 2 * halb / grad;
  const w = rahmen.clientWidth, h = rahmen.clientHeight; if (quer) kam.setViewOffset(w, h, -w * .06, 0, w, h); else kam.clearViewOffset();      // links ist Platz fuer das Missionsziel
  kam.updateProjectionMatrix();
}
// Liegt die Anzeige auf der Abdeckung, rueckt die Wasserwaage nach rechts daneben
let tafelDa = false;
function zeigeTafel(ja) { tafel.g.visible = ja; if (ja === tafelDa) return; tafelDa = ja; const v = ja ? 1 : -1; for (const n of ['Fest__Libelle', 'Blase']) { const q = teil(n); if (!q) continue; for (const ort of new Set([q.position, merke(q).p])) { ort.x += 3.08 * v; ort.z -= .37 * v; } } }
function kamera(dt, z) {
  zeigeTafel(!(TOUCH && kam.aspect >= 1) || z.vorbei);      // quer steht der Text links neben dem Tisch
  if (kameraNr === 3 && (TOUCH || kam.aspect < 0.75)) return amHandy(dt, z);
  const k = KAMERAS[kameraNr];
  if (k.folgt) {
    const kugel = z.k.length ? Math.max(...z.k.map(q => q[1])) / 100 : 15;
    const halb = Math.max(k.v / 2 * grad, Math.atan(Math.tan(k.h * grad / 2) / kam.aspect)), neig = Math.atan2(k.o[1], k.o[2]);
    unterkante += ((z.bereit || z.vorbei ? 24.3 : 22.5) - unterkante) * Math.min(1, dt * 3);
    const tief = unterkante - k.o[2] + k.o[1] / Math.tan(neig + halb), hoch = Math.min(tief, -1.5 - k.o[2] + k.o[1] / Math.tan(Math.max(0.1, neig - halb)));
    folge += (Math.min(tief, Math.max(hoch, z.bereit || z.vorbei ? 99 : kugel * 0.9 + 0.6)) - folge) * Math.min(1, dt * 3.2);
    kam.position.set(5 + k.o[0], k.o[1], folge + k.o[2]); kam.lookAt(5, 0, folge);
  } else if (!k.frei) { kam.position.set(...k.o); kam.lookAt(...k.z); }
  // Die Tasten an den Seiten bleiben immer im Bild
  if (!k.frei) { kam.updateMatrixWorld(); const p = new V3(-0.98, 1.2, 20.1).applyMatrix4(kam.matrixWorldInverse); k.h = 2 * Math.atan(Math.abs(p.x) / -p.z * 1.02) / grad; }
  const w = 2 * Math.atan(Math.tan(k.h * grad / 2) / kam.aspect) / grad; kam.fov = Math.max(k.v, w); kam.updateProjectionMatrix();
  if (k.frei) maus.update();
}

const blick = (dt, z) => { kamera(dt, z); kopf.kamera(kam, 2 * $('anzeige').offsetHeight / rahmen.clientHeight / 2, rahmen.clientWidth, rahmen.clientHeight); };

// ---------- Laden
// tisch.glb.gz: dasselbe Modell, nur verlustfrei gepackt
async function tisch() { const q = await fetch('tisch.glb.gz'); let b = await q.arrayBuffer(); const k = new Uint8Array(b, 0, 2); if (k[0] === 31 && k[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return new GLTFLoader().parseAsync(b, ''); }
const tl = new THREE.TextureLoader(), laden = u => fetch(u).then(q => q.json());
const [glb, info, sterne, lichtbild, kopfGlb, kopfMass, ...kopfBild] = await Promise.all([tisch(), laden('teile.json'), laden('sterne.json'), tl.loadAsync('licht.jpg'), fetch('kopf/kopf.glb').then(q => q.arrayBuffer()).then(b => new GLTFLoader().parseAsync(b, '')), laden('kopf/kopf.json'), ...BILDER.map(n => tl.loadAsync(`kopf/kopf_${n}.webp`))]);
lichtbild.colorSpace = THREE.SRGBColorSpace; lichtbild.channel = 1; lichtbild.anisotropy = 8;
const teil = n => glb.scene.getObjectByName(n), lampen = [], durchsichtig = {};
szene.add(glb.scene); glb.scene.updateMatrixWorld(true);
const fertig = new Set();
glb.scene.traverse(o => {
  if (!o.isMesh) return;
  const m = o.material, n = m.name;
  if (n === 'Druck') {
    const g = o.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2), v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); uv[2 * i] = v.x / 10; uv[2 * i + 1] = 1 - v.z / 20.6; }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv, 2)); m.lightMap = lichtbild; m.lightMapIntensity = 4.4; m.envMapIntensity = 0.35; m.emissive.set(0); m.side = THREE.DoubleSide; m.userData.druck = true;
    m.onBeforeCompile = s => {                       // Planetenfenster ausschneiden
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(distance(vOrt.xz,vec2(${PX / 100},${PY / 100}))<.56) discard;`);
    };
  }
  if (fertig.has(m)) return; fertig.add(m);
  if (m.map) m.map.anisotropy = 8;
  if (n === 'Stahl quer') { m.color.multiplyScalar(0.22); m.roughness = 0.5; }
  if (n === 'Druck') { m.clearcoat = 0.35; m.clearcoatRoughness = 0.22; m.specularIntensity = 0.3; }
  m.emissiveIntensity = Math.min(m.emissiveIntensity, n === 'Birne' ? 4 : 2.2); if (['Tuerkis', 'Tankziel', 'Kanzel', 'Blase', 'Libelle', 'Zeiger'].includes(n)) m.emissiveIntensity = 0.35;
  const t = info.material[n]?.[0] ?? 0;
  if (n === 'Fenster') { Object.assign(m, {transparent: true, opacity: 0.06, roughness: 0.3, metalness: 0, envMapIntensity: 0.3, depthWrite: false}); m.color.set(0xffffff); }
  else if (t > 0.3) { m.transparent = true; m.opacity = 1 - t * 0.78; m.depthWrite = false; m.roughness = Math.min(m.roughness, 0.12); }
});
info.lampen.forEach((l, i) => { const o = teil('Lampe_' + i); if (!o) { lampen.push(null); return; } o.material = o.material.clone(); o.material.emissive = new THREE.Color(...l[2]); lampen.push({m: o.material, h: 0, f: new THREE.Color(...l[2])}); });
const grund = new Map(), merke = o => { if (o && !grund.has(o)) grund.set(o, {p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone()}); return grund.get(o); };
const versetze = (o, x, y, z) => { if (!o) return; const g = merke(o); o.position.set(g.p.x + x, g.p.y + y, g.p.z + z); };
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), HZ = new V3(0, 0, -1), Q = (a, w) => new THREE.Quaternion().setFromAxisAngle(a, w);
const drehe = (o, a, w) => { if (o) o.quaternion.copy(merke(o).q).premultiply(Q(a, w)); };

const flip = Object.fromEntries(['UL', 'UR', 'OL', 'OR', 'PL', 'PR'].map(n => [n, {o: teil('Flip_' + n), da: n[0] === 'U' || n === 'OR' ? 1 : 0, ri: n[1] === 'L' ? 1 : -1}]));
const naechster = (liste, o) => { const p = o.getWorldPosition(new V3()); return liste.findIndex(q => Math.hypot(q[0] / 100 - p.x, q[1] / 100 - p.z) < 0.2); };
const pilz = [], krater = [];
for (let i = 0; i < 6; i++) { const ring = teil('Ring_' + i), kappe = teil('Kappe_' + i), a = naechster(PILZE, ring), b = naechster(KRATER, ring); let licht; [kappe, teil('Pilz')].forEach(g => g?.traverse(o => { if (o.isMesh && o.material.name.startsWith('PilzLicht')) licht = o.material; })); (a >= 0 ? pilz : krater)[a >= 0 ? a : b] = {ring, kappe, licht, hell: licht?.emissiveIntensity ?? 1}; }
const feder = teil('Feder'), federBox = new THREE.Box3().setFromObject(feder), federOrt = new THREE.Group();
federOrt.position.set(0, 0, federBox.max.z); szene.add(federOrt); federOrt.attach(feder);
const globen = [...Array(9)].map((_, i) => teil('Globus_' + i)), strudel = teil('Strudel'), meteor = teil('Meteor'), klappe = teil('Klappe'), klappeLoch = teil('KlappeLoch');
const arm = teil('Arm'), kipp = teil('Kipp'), warte = teil('Warte'), ritzel = teil('Ritzel'), blase = teil('Blase'), schild = teil('Schild'), flagge = teil('Schiff');
const sling = [teil('SlingGummi_1'), teil('SlingGummi_-1'), teil('SlingGummi_0')].filter(Boolean).sort((a, b) => new THREE.Box3().setFromObject(a).min.x - new THREE.Box3().setFromObject(b).min.x);

// ---------- Kugeln mit Spiegelung der Umgebung und weichem Schatten
const wuerfel = new THREE.WebGLCubeRenderTarget(128, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter}), auge = new THREE.CubeCamera(0.2, 60, wuerfel); szene.add(auge);
const chrom = new THREE.MeshStandardMaterial({color: 0xf2f4fa, metalness: 1, roughness: 0.04, envMap: wuerfel.texture, envMapIntensity: 1.9, emissive: 0x9aa4c0, emissiveIntensity: 0.16});
const sb = document.createElement('canvas'); sb.width = sb.height = 64; { const c = sb.getContext('2d'), g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.55, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
const schattenM = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(sb), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4});
const kugeln = [...Array(6)].map(() => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.26, 48, 32), chrom), s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), schattenM); o.visible = s.visible = false; szene.add(o, s); return {o, s}; });

// ---------- Sternbilder erwachen
const bilder = {};
for (const [n, [d, x, y, b, w]] of Object.entries(sterne)) {
  const t = tl.load(`stern_${d}.jpg`); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: {t: {value: t}, n: {value: 0}, a: {value: 0}}, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D t;uniform float n,a;varying vec2 u;void main(){vec2 k=vec2(mod(n,8.),floor(n/8.));vec3 c=texture2D(t,vec2((k.x+clamp(u.x,.004,.996))/8.,1.-(k.y+1.-clamp(u.y,.004,.996))/7.)).rgb;float r=smoothstep(.5,.34,distance(u,vec2(.5)));gl_FragColor=vec4(pow(c,vec3(1.35))*vec3(5.,4.1,2.6)*a*r,.7*a*r);}'});
  const o = new THREE.Mesh(new THREE.PlaneGeometry(b / 100, b / 100).rotateX(-Math.PI / 2), m); o.position.set(x / 100, 0.012, y / 100); o.rotation.y = w * grad; o.visible = false; o.renderOrder = 2; szene.add(o); bilder[n] = {o, m, zeit: -1};
}
const wecken = (n, runden = 2) => { bilder[n].zeit = 0; bilder[n].runde = -1; bilder[n].ende = 56 / 24 * runden; };
// ---------- Sternschnuppe: Reihe kleiner Lichtpunkte
const schnuppe = new THREE.InstancedMesh(new THREE.CircleGeometry(0.034, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({toneMapped: false}), 54), mm = new THREE.Matrix4(), farbe = new THREE.Color(); let schnuppeZeit = 9;
for (let i = 0; i < 54; i++) { const u = i / 53; mm.makeTranslation((850 - 630 * u) / 100, 0.012, (1356 + 22 * Math.sin(u * Math.PI) - 34 * u) / 100); schnuppe.setMatrixAt(i, mm); schnuppe.setColorAt(i, farbe.setRGB(0, 0, 0)); } szene.add(schnuppe);

// ---------- Ton: alles gerechnet, siehe ton.js und klanglabor
const ton = new Ton(); let stumm = false;
const kopf = new Kopf(szene, kopfGlb, kopfMass, Object.fromEntries(BILDER.map((n, i) => [n, kopfBild[i]])), ton); ton.musik.bestwert = () => selbst ? Infinity : kopf.bestwert;

// ---------- Leuchtende Ziele und Leuchtanzeige
// Abweiser ueber den Aussenbahnen (Masse wie in plan.py, 7 = halbe Wandstaerke)
for (const p of [[[25, 1220], [51, 1310], [25, 1396]], [[900, 1310], [874, 1345], [900, 1420]]]) {
  const f = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x / 100, y / 100))), g = new THREE.ExtrudeGeometry(f, {depth: .2, bevelSize: .015, bevelThickness: .015, bevelSegments: 2}); g.rotateX(Math.PI / 2);
  const o = new THREE.Mesh(g, teil('Fest__Pfosten').material); o.position.y = .23; szene.add(o);
}
const signal = new Signal(szene, teil), tafel = new Tafel(szene); for (const n of ['Fest__Gelb', 'Fest__Kartenpapier', 'Fest__Tinte', 'Fest__Tinte_rot']) { const o = teil(n); if (o) o.visible = false; } tafel.hinweis = TOUCH ? 'TIPPEN' : 'LEERTASTE'; tafel.abschuss = TOUCH ? 'FINGER HALTEN' : 'LEERTASTE HALTEN';

// ---------- Tasten
const an = {l: false, r: false}; let zug = 0, zieht = false, selbst = false, z = null, stoss = [0, 0], pause = false;
const LINKS = ['ArrowLeft', 'KeyA', 'ShiftLeft'], RECHTS = ['ArrowRight', 'KeyD', 'ShiftRight'];
addEventListener('keydown', e => {
  ton.wecken(); if (kopf.name && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); if (e.code === 'ArrowLeft') kopf.buchstabe(-1); else if (e.code === 'ArrowRight') kopf.buchstabe(1); else if (e.repeat || kopf.t < kopf.fest) return; else if (e.code === 'Space' || e.code === 'Enter') kopf.weiter(); else if (e.code === 'Backspace') kopf.stelle(kopf.name.i - 1); else if (e.key.length === 1) kopf.tippe(e.key); return; }
  if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
  if (LINKS.includes(e.code)) { an.l = true; ton.spiele('taste', 0, .8); } else if (RECHTS.includes(e.code)) { an.r = true; ton.spiele('taste', 10, .8); }
  else if (e.code === 'Space') { e.preventDefault(); if (z?.vorbei) starten(); else { kopf.eilig = true; zieht = true; } }
  else if (e.code === 'Enter') starten();
  else if (e.code === 'KeyQ' || e.code === 'KeyE') tilten(e.code === 'KeyQ' ? 1 : -1);
  else if (/^Digit[1-6]$/.test(e.code)) setzeKamera(+e.code[5]);
  else if (e.code === 'KeyH') { handy = !handy; groesse(); } else if (e.code === 'KeyM') { stumm = !stumm; ton.stumm(stumm); } else if (e.code === 'KeyN') musikWeiter();
  else if (e.code === 'KeyO') spieltSelbst(!selbst); else if (e.code === 'KeyT') $('hilfe').hidden = !$('hilfe').hidden;
});
addEventListener('keyup', e => { if (LINKS.includes(e.code)) an.l = false; else if (RECHTS.includes(e.code)) an.r = false; else if (e.code === 'Space' && zieht) { zieht = false; S.feder(zug); zug = 0; } });
addEventListener('blur', () => { an.l = an.r = zieht = false; });
// ---------- Handy
let vorbeiSeit = -9e9, angehalten = false; document.body.classList.toggle('touch', TOUCH); if (TOUCH) $('hilfe').hidden = true;
const tilten = s => { S.ruetteln(s); stoss[0] += s * 0.22; stoss[1] -= 0.1; };
function voll() { if (TOUCH && !APP && !document.fullscreenElement) document.documentElement.requestFullscreen?.({navigationUI: 'hide'})?.catch(() => {}); }
function halte(ja) { angehalten = ja; an.l = an.r = zieht = false; zug = 0; ton.halt(ja); $('pause').classList.toggle('an', ja); $('pausentext').hidden = !ja; }
finger($('bild'), {
  zustand: () => ({frei: maus.enabled, pause: angehalten, vorbei: !z || z.vorbei, bereit: z?.bereit, vorbeiSeit}), wecken: () => ton.wecken(), weiter: () => { halte(false); voll(); },
  flipper: (i, ja) => { const n = i ? 'r' : 'l'; if (ja && !an[n]) { ton.spiele('taste', i ? 10 : 0, .8); if (!z.tilt) brummt(14); } an[n] = ja; },
  feder: ja => { if (ja) { kopf.eilig = true; zieht = true; } else if (zieht && !leer) { zieht = false; S.feder(zug); zug = 0; brummt(30); } },
  start: x => { starten(x); voll(); },
  ruetteln: s => { if (z && !z.vorbei && !z.bereit && !angehalten) tilten(s); },
});
// Neues Spiel; steht das Kopfteil noch bei der Abrechnung oder beim Namen, gehoert der Tipp dorthin
function starten(x = .5) { if (z?.vorbei && kopf.tipp(x)) return; S.start(); }
// Namen eintragen: grosse Buchstaben unter der Karte, gleiche Bedienung wie die Flipper
{ const feld = $('eintrag'), B = [...$('buchstaben').children]; kopf.wechsel = () => { const n = kopf.name; feld.hidden = !n; if (!n) return; $('platz').textContent = kopf.neu === 0 ? 'Neuer Bestwert! Dein Name:' : `Platz ${kopf.neu + 1}! Dein Name:`; B.forEach((b, i) => { b.textContent = n.b[i] === ' ' ? '–' : n.b[i]; b.classList.toggle('an', i === n.i); }); $('nameok').textContent = n.i === 2 || (n.bekannt && !n.anders) ? 'Fertig' : 'Weiter'; };
  B.forEach((b, i) => { b.onclick = () => { ton.wecken(); kopf.stelle(i); b.blur(); }; }); $('nameok').onclick = () => { ton.wecken(); if (kopf.t >= kopf.fest) kopf.weiter(); $('nameok').blur(); };
  for (const [id, d] of [['namezurueck', -1], ['namevor', 1]]) { let uhr; const halt = () => clearTimeout(uhr), b = $(id); b.onpointerdown = e => { e.preventDefault(); ton.wecken(); kopf.buchstabe(d); const lauf = () => { kopf.buchstabe(d); uhr = setTimeout(lauf, 120); }; halt(); uhr = setTimeout(lauf, 420); }; for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, halt); b.oncontextmenu = e => e.preventDefault(); } }
let leer = false; addEventListener('keydown', e => { if (e.code === 'Space') leer = true; }, true); addEventListener('keyup', e => { if (e.code === 'Space') leer = false; });
$('pause').onclick = () => { ton.wecken(); halte(!angehalten); }; $('tonknopf').onclick = () => { ton.wecken(); stumm = !stumm; ton.stumm(stumm); $('tonknopf').classList.toggle('aus', stumm); };
let ansageZeit; const ansagen = t => { const a = $('ansage'); a.textContent = t; a.hidden = false; clearTimeout(ansageZeit); ansageZeit = setTimeout(() => { a.hidden = true; }, 1200); };
$('ansicht').onclick = () => { hochNr = (hochNr + 1) % HOCH.length; localStorage.sternAnsicht = hochNr; ansagen((kam.aspect >= 1 ? QUER : HOCH)[hochNr].name); };
// Musik an, leise, aus: getrennt von den Geraeuschen, bleibt gemerkt
const musikBild = () => { $('musikknopf').dataset.art = ton.musik.art; }, musikWeiter = () => { ton.wecken(); ansagen({ an: 'Musik an', leise: 'Musik leise', aus: 'Musik aus' }[ton.musik.weiter()]); musikBild(); }; $('musikknopf').onclick = musikWeiter; musikBild();
// Zurueck-Taste in der App: haelt ein laufendes Spiel erst an (true), sonst darf das Fenster zugehen
window.zurueck = () => { if (!z || z.vorbei || angehalten) return false; halte(true); return true; }; if (APP) { $('zeigen').style.display = 'none'; $('pausentext').firstElementChild.append(document.createElement('br'), 'Zurück-Taste: Spiel verlassen'); }
document.addEventListener('visibilitychange', () => { if (document.hidden && z && !z.vorbei) halte(true); });
function setzeKamera(n) { kameraNr = n; maus.enabled = n === 5; if (n === 5) { maus.target.set(5, 0, 12); } }
// Der kleine Stern oben klappt die Knoepfe zum Vorfuehren auf; am Handy gehen sie nach der Wahl wieder zu, damit man den Effekt sieht
const zeigen = ja => { $('probenfeld').hidden = !ja; $('zeigen').classList.toggle('an', ja); }; $('zeigen').onclick = () => { ton.wecken(); zeigen($('probenfeld').hidden); $('zeigen').blur(); }; $('proben').addEventListener('click', e => { if (TOUCH && e.target !== $('proben')) zeigen(false); });
// Spielt von selbst weiter, auch ueber das Spielende hinaus, bis man es ausschaltet
let wartet = 0; const autoKnopf = document.createElement('button'); autoKnopf.id = 'auto'; $('proben').append(autoKnopf);
function spieltSelbst(ja) { selbst = ja; wartet = 0; autoKnopf.textContent = ja ? 'Spielt selbst: an' : 'Spielt selbst: aus'; autoKnopf.classList.toggle('an', ja); }
autoKnopf.onclick = () => { spieltSelbst(!selbst); if (angehalten) halte(false); autoKnopf.blur(); }; spieltSelbst(false);
function autoSpiel(dt) { if (!selbst || kopf.name) return; wartet = z.vorbei || z.bereit ? wartet + dt : 0; if (z.vorbei && wartet > 11) { S.start(); wartet = 0; } else if (z.bereit && !z.vorbei && wartet > 1.2) { S.feder(.8 + Math.random() * .2); wartet = 0; } }
for (const [t, w] of [['Raffke greift an', 'raffke'], ['Schwarzes Loch', 'loch'], ['Meteorit', 'meteor'], ['Schutzschild', 'schild'], ['Zusatz-Flipper', 'flipper'], ['Planet lädt', 'planet'], ['Zweite Kugel', 'kugeln']]) { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { S.probe(w); b.blur(); }; $('proben').append(b); }
for (const n of Object.keys(bilder)) { const b = document.createElement('button'); b.textContent = n[0] + n.slice(1).toLowerCase(); b.onclick = () => { wecken(n); b.blur(); }; $('proben').append(b); }
addEventListener('resize', groesse); stelle(stufe);

// ---------- Bild fuer Bild
let zugB = 0, zugV = 0; const druck = [0, 0], tastenM = ['L', 'R'].map(n => { let m; teil('Taste' + n)?.traverse(o => { if (o.isMesh && o.material.name === 'Taste_' + n) m = o.material; }); return m; });
const weich = {rad: 0, zeiger: 0, warte: 0, arm: -75, hoch: 1, meteor: 0, schild: 0, ziel: [0, 0, 0], sos: [0, 0, 0], funk: [1, 1, 1, 1]};
const nach = (a, b, t, dt) => a + (b - a) * Math.min(1, dt * t);
const RICHTUNG = {tor: [180, 850], pilz: [370, 500], rampe: [620, 700], stern: [468, 1200], bahnLinks: [70, 640], funk: [884, 1215], ziel: [732, 915], wurmloch: [318, 800]};
let zeit = 0, altWunsch = 0, altBilder = 0, bildNr = 0, altZiel = [0, 0, 0], altSos = [0, 0, 0], seite = 0, spiegelt = false;
let seitenAlt = '', warVorbei = true, dimmen = 1; const SCHUSS = {tor: 0, pilz: 1, wurmloch: 1, stern: 2, rampe: 3, ziel: 4}, HELL = new Set([9, 10, 11, 12, 37, 38, 39, 40, 41, 42, 54, 55, 57, 58]);
function lampe(i, h) { const l = lampen[i]; if (!l) return; if (!HELL.has(i)) h *= dimmen; l.h += (h - l.h) * 0.35; l.m.emissiveIntensity = 0.04 + 1.7 * l.h; l.m.color.copy(l.f).multiplyScalar(0.25 + 0.5 * l.h); }
function zeichnen(dt) {
  zeit += dt; const blink = Math.sin(zeit * 9) > 0 ? 1 : 0, langsam = 0.5 + 0.5 * Math.sin(zeit * 4);
  for (const [n, f] of Object.entries(flip)) { const [w, da] = z.f[n]; f.da = nach(f.da, da ? 1 : 0, 7, dt); drehe(f.o, Y, -f.ri * w); versetze(f.o, 0, -(1 - f.da) * 0.8, 0); f.o.visible = f.da > 0.03; }
  for (const [l, p] of [[z.pilz, pilz], [z.krater, krater]]) p.forEach((q, i) => { const s = l[i], g = l === z.pilz ? 0.17 : 0.09; versetze(q.ring, 0, -g * s, 0); versetze(q.kappe, 0, -0.03 * s, 0); if (q.licht) q.licht.emissiveIntensity = q.hell * (0.45 + 0.25 * (z.wach ? 1 : 0) + 2.6 * s); });
  sling.forEach((o, i) => { const s = z.schleuder[i]; versetze(o, (i ? -0.13 : 0.13) * s, 0, -0.05 * s); });
  if (zieht) { zug = Math.min(1, zug + dt * 1.1); zugB = zug; }
  // Loslassen: Zieher schnellt durch, federt kurz nach
  if (zieht) zugV = 0; else { zugV += (-zugB * 5200 - zugV * 34) * Math.min(dt, .017); zugB += zugV * Math.min(dt, .017); }
  versetze(teil('FederStab'), 0, 0, (zieht ? zug : zugB) * 0.9); federOrt.scale.z = 1 - 0.5 * (zieht ? zug : zugB);
  for (const [n, d, i] of [['L', selbst ? z.f.UL[0] < -.1 : an.l, 0], ['R', selbst ? z.f.UR[0] < -.1 : an.r, 1]]) { druck[i] = nach(druck[i], d && !z.tilt ? 1 : 0, 30, dt); versetze(teil('Taste' + n), (i ? -0.2 : 0.2) * druck[i], 0, 0); const m = tastenM[i]; if (m) m.emissiveIntensity = 0.35 + 1.9 * druck[i] + (z.vorbei ? 0.4 * langsam : 0); }
  for (let i = 0; i < 3; i++) { if (z.toene.includes('ziel')) { if (z.ziele[i] && !altZiel[i]) weich.ziel[i] = 1; if (z.sos[i] && !altSos[i]) weich.sos[i] = 1; } weich.ziel[i] = nach(weich.ziel[i], 0, 9, dt); weich.sos[i] = nach(weich.sos[i], 0, 9, dt); drehe(teil('Ziel_' + i), X, -0.32 * weich.ziel[i]); drehe(teil('Sos_' + i), X, -0.32 * weich.sos[i]); }
  altZiel = z.ziele; altSos = z.sos;
  for (let i = 0; i < 4; i++) { weich.funk[i] = nach(weich.funk[i], z.funkOben[i] ? 1 : 0, 14, dt); versetze(teil('FunkZiel_' + i), 0, -0.6 * (1 - weich.funk[i]), 0); }
  drehe(teil('Drehtor'), X, z.drehtor * 2);
  weich.schild = nach(weich.schild, z.schildOben ? 1 : 0, 10, dt); versetze(schild, 0, -0.45 * (1 - weich.schild), 0); if (schild) schild.visible = weich.schild > 0.04 && !(z.schildZeit < 5 && z.schildOben && blink && z.schildZeit > 0 && Math.sin(zeit * 14) > 0.6);
  // Planetenrad
  const soll = z.loch ? 9 : z.rang - 1; let d = ((soll - weich.rad + 5) % 10 + 10) % 10 - 5; weich.rad = (weich.rad + d * Math.min(1, dt * 2.2) + 10) % 10;
  [...globen, strudel].forEach((o, i) => { if (!o) return; const a = (((i - weich.rad + 5) % 10 + 10) % 10 - 5) * 36 * grad, R = 2.15; o.visible = Math.abs(a) < 1.3; const zz = PY / 100 - R * Math.sin(a);
    if (i < 9) { o.position.set(PX / 100, -0.645 - R * (1 - Math.cos(a)), zz); o.quaternion.copy(Q(X, -a - 62 * grad)).multiply(Q(HZ, 18 * grad)).multiply(Q(Y, zeit * (z.kern ? 1.6 : 0.25))); }
    else { o.position.set(PX / 100, -0.13 - (R + 0.5) * (1 - Math.cos(a)), zz); o.quaternion.copy(Q(Y, zeit * 3.4)).multiply(Q(X, -a)); } });
  weich.zeiger = nach(weich.zeiger, z.mission ? z.tank / 100 : 0, 4, dt); drehe(teil('Zeiger'), Y, 2 * Math.PI * (1 - weich.zeiger) * -1);
  // Meteorit
  weich.meteor = nach(weich.meteor, z.meteor != null ? 1 : 0, 3, dt); if (z.meteor != null) meteor.userData.w = z.meteor;
  { const w = meteor.userData.w ?? 1.57; meteor.visible = weich.meteor > 0.03; meteor.position.set((PX + 172 * Math.cos(w)) / 100, -0.3 + 0.5 * weich.meteor, (PY + 172 * Math.sin(w)) / 100); meteor.rotation.y = -w * 2.2; if (klappeLoch) klappeLoch.visible = weich.meteor > 0.05 && weich.meteor < 0.95; if (klappe) { klappe.material.color.setRGB(.16, .15, .2); klappe.material.roughness = .5; } if (klappe) klappe.visible = !klappeLoch?.visible; }
  // Raffke
  if (z.raffke) { weich.arm = nach(weich.arm, Math.atan2(z.raffke[0] - ARM[0], z.raffke[1] - ARM[1]) / grad, 6, dt); weich.hoch = nach(weich.hoch, 0, 4, dt); } else { weich.arm = nach(weich.arm, -75, 2.4, dt); weich.hoch = nach(weich.hoch, 1, 3, dt); }
  drehe(arm, Y, weich.arm * grad); drehe(kipp, X, -24 * weich.hoch * grad);
  if (flagge) { versetze(flagge, 0, 0.03 * Math.sin(zeit * 2.1), 0); drehe(flagge, X, 0.06 * Math.sin(zeit * 1.7)); }
  { const q = RICHTUNG[z.ziel] ?? RICHTUNG.stern, w = Math.atan2(q[0] - KUPPEL[0], q[1] - KUPPEL[1]); weich.warte = nach(weich.warte, w, 2, dt); drehe(warte, Y, weich.warte); drehe(ritzel, Y, -weich.warte * 70 / 9.5); }
  versetze(blase, 0.17 * Math.max(-1, Math.min(1, z.ruettel / 3.2)), 0, 0);
  // Nur das aktuelle Ziel leuchtet, alles andere tritt zurueck
  const zeigen = !z.vorbei && !z.bereit && !z.tilt; const jetzt = z.raffke && !(z.wunsch > 0) ? 'raffke' : z.ziel; signal.bild(dt, jetzt, zeigen, z, pilz); tafel.bild(z, zeit); dimmen = zeigen ? .4 : 1;
  // Lampen
  z.wach.forEach((a, i) => lampe(i, +a)); for (let i = 0; i < 5; i++) lampe(4 + i, z.mission ? (z.tank < 12 ? blink : +(i < z.lampenTank)) : 0.15);
  z.funk.forEach((a, i) => lampe(9 + i, a ? 1 : zeigen && jetzt === 'funk' ? signal.takt : 0)); z.sos.forEach((a, i) => lampe(13 + i, +a)); z.ziele.forEach((a, i) => lampe(16 + i, a ? 1 : 0));
  const monde = Math.round(z.monde / 18 * 12); for (let i = 0; i < 12; i++) lampe(19 + i, i < monde ? 1 : 0); for (let i = 0; i < 6; i++) lampe(31 + i, z.kern ? +((zeit * 8 | 0) % 6 === i) : +(i < z.rang % 6));
  for (let i = 0; i < 5; i++) lampe(37 + i, zeigen && SCHUSS[jetzt] === i ? signal.takt : 0);
  lampe(42, z.rettung > 0 ? (z.rettung < 4 ? blink : 1) : 0); for (const i of [43, 45]) lampe(i, .6); for (const i of [44, 46]) lampe(i, z.alarm ? blink : +(z.extra > 0));
  for (let i = 0; i < 7; i++) lampe(47 + i, +(i <= z.bonus)); lampe(54, 1); lampe(55, +(z.k.length > 1 || z.alarm)); lampe(56, z.schildZeit > 0 ? 1 : 0); lampe(57, +z.rueck[0]); lampe(58, +z.rueck[1]);
  // Sternbilder, Sternschnuppe
  if (z.bilder.length > altBilder) wecken(z.bilder.at(-1), 3); altBilder = z.bilder.length;
  for (const [n, b] of Object.entries(bilder)) { b.o.visible = b.zeit >= 0; if (b.zeit < 0) continue; b.zeit += dt; b.m.uniforms.n.value = Math.floor(b.zeit * 24) % 56; b.m.uniforms.a.value = Math.min(1, b.zeit * 3, Math.max(0, (b.ende - b.zeit) * 3)); const u = Math.floor(b.zeit * 24 / 56); if (b.zeit > b.ende) b.zeit = -1; else if (u !== b.runde && b.ende - b.zeit > 1) { b.runde = u; ton.stern(n, u); } }
  if (z.wunsch > altWunsch + 1) schnuppeZeit = 0; altWunsch = z.wunsch; schnuppeZeit += dt; schnuppe.visible = schnuppeZeit < 2; for (let i = 0; i < 54; i++) { const q = schnuppeZeit * 1.1 - i / 53, s = q >= 0 ? Math.exp(-q / .13) * 3 : 0; schnuppe.setColorAt(i, farbe.setRGB(s, s * .95, s * .8)); } schnuppe.instanceColor.needsUpdate = true;
  // Kugeln
  kugeln.forEach(({o, s}, i) => { const k = z.k[i]; o.visible = s.visible = !!k; if (!k) return; const [x, y, h, lage] = k; o.position.set(x / 100, h + (lage === 3 ? 0.2 : 0.26), y / 100);
    const unten = lage === 2 || (lage === 3 && x > 560 && y < 760) ? EBENE : 0, hoehe = Math.max(0, h - unten); s.position.set(x / 100 + 0.05 + hoehe * 0.12, unten + 0.014, y / 100 + 0.05 + hoehe * 0.1); const g = 0.78 + hoehe * 0.35; s.scale.set(g, 1, g); });
  stoss[0] = nach(stoss[0], 0, 9, dt); stoss[1] = nach(stoss[1], 0, 9, dt); kopf.bild(dt, z, {nah: (kameraNr === 5 || kameraNr === 6) && !handy, selbst, frei: maus.enabled}); blick(dt, z); kam.position.x += stoss[0] * 0.5; kam.position.z += stoss[1] * 0.5;
  // Spiegelung in der Kugel: jedes Mal nur eine der sechs Wuerfelseiten, damit die Last gleichmaessig bleibt
  const sp = STUFEN[stufe].s; if (sp && z.k.length && bildNr++ % sp === 0) {
    const p = kugeln[0].o; auge.position.copy(p.position); auge.updateMatrixWorld(true); kugeln.forEach(k => { k.o.visible = false; }); szene.background = szene.environment;
    if (!spiegelt) { spiegelt = true; auge.update(r, szene); } else { const alt = r.getRenderTarget(); wuerfel.texture.generateMipmaps = seite === 5; r.setRenderTarget(wuerfel, seite); r.render(szene, auge.children[seite]); r.setRenderTarget(alt); wuerfel.texture.generateMipmaps = true; seite = (seite + 1) % 6; }
    szene.background = NACHT; z.k.forEach((_, i) => { if (kugeln[i]) kugeln[i].o.visible = true; });
  }
  komp.render(dt);
  // Im Querformat steht das Ziel neben dem Tisch, denn die Leuchtanzeige wandert dort aus dem Bild
  { const a = tafel.jetzt, t = a.text + '|' + a.zahl + '|' + a.farbe + '|' + a.tank; if (t !== seitenAlt) { seitenAlt = t; $('seite').style.color = a.farbe; $('seitenwort').textContent = a.text; { const w = $('seitenwort'), n = Math.max(1, ...w.textContent.split(/\s+/).map(t => t.length)); w.style.fontSize = n > 9 ? (9.5 / n).toFixed(2) + 'em' : ''; }      // lange Woerter kleiner, damit sie nicht in den Tisch ragen
  $('seitenzahl').textContent = a.zahl || ''; $('seitentank').hidden = a.tank < 0; $('seitentank').firstChild.style.width = a.tank * 5 + '%'; } }
  // Anzeige; die Hilfe klappt beim Spielstart zu, damit sie die Leuchtanzeige nicht verdeckt
  $('ueber').hidden = !z.vorbei || !!kopf.name; $('seite').style.visibility = z.vorbei ? 'hidden' : ''; if (warVorbei && !z.vorbei) $('hilfe').hidden = true; if (!warVorbei && z.vorbei) vorbeiSeit = performance.now(); warVorbei = z.vorbei;
  $('punkte').textContent = z.punkte.toLocaleString('de-DE'); $('stand').innerHTML = z.vorbei ? (kopf.name ? 'Trag dich ein' : kopf.phase === 'ende' ? 'Spiel vorbei' : TOUCH ? 'Tippen: neues Spiel' : 'Leertaste: neues Spiel') : `Kugel ${z.kugel} · ${z.rangName}`;
}
let alt = performance.now(), mess = {n: 0, t: 0, lang: 0, fps: 0, anteil: 0};
// Gezaehlt werden die verspaeteten Bilder (laenger als 21 ms), denn die sieht man als Ruckeln, auch wenn der Durchschnitt noch gut aussieht.
// Ruckelt es, geht es Stufe fuer Stufe hinunter, bis es glatt laeuft. Hilft selbst die unterste nichts, liegt es nicht an der Grafik: zurueck zum Anfang
let schonzeit = 3, schlecht = 0, gut = 0, anfang = null, festBis = 0;
function passeAn() {
  if (document.hidden || angehalten) { schonzeit = 2; schlecht = gut = 0; return; } if (schonzeit > 0) { schonzeit--; return; }
  if (mess.anteil <= .06) { schlecht = 0; if (++gut === 4 && festBis < Infinity) { anfang = null; if (stufe !== gespeichert) { gespeichert = stufe; localStorage.sternStufe = stufe + '|' + Date.now(); } } return; }
  gut = 0; schlecht += mess.anteil > .25 ? 2 : 1; if (schlecht < 2 || performance.now() < festBis) return;
  schlecht = 0; anfang ??= {fps: mess.fps, stufe}; let n = stufe + 1; const wirkt = q => JSON.stringify({...STUFEN[q], p: Math.min(devicePixelRatio, STUFEN[q].p)}); while (n < STUFEN.length && wirkt(n) === wirkt(stufe)) n++;
  if (n < STUFEN.length) { stelle(n); schonzeit = 1; return; }
  if (mess.fps < anfang.fps * 1.08) stelle(anfang.stufe); anfang = null; festBis = performance.now() + 90000; schonzeit = 1;
}
function lauf(jetzt) {
  requestAnimationFrame(lauf); const abstand = jetzt - alt, dt = Math.min(0.05, abstand / 1000); alt = jetzt; if (pause) return;
  mess.n++; mess.t += abstand / 1000; if (abstand > 21) mess.lang++; if (mess.t > 1) { mess.fps = mess.n / mess.t; mess.anteil = mess.lang / mess.n; mess.n = mess.t = mess.lang = 0; passeAn(); }
  if (angehalten) { blick(dt, z); komp.render(dt); return; }
  z = JSON.parse(S.schritt(dt, an.l, an.r, selbst)); autoSpiel(dt); if (TOUCH) for (const [n] of z.er) if (n === 'pilz' || n === 'schleuder' || n === 'krater') { brummt(10); break; } { let s = 0; for (const l of lampen) if (l) { s += l.h; if (l.an ? l.h < .3 : l.h > .6) { l.an = !l.an; const j = performance.now(), blinkt = j - (l.zuletzt ?? -9e9) < 1600; l.zuletzt = j; ton.geschaltet = blinkt && ton.geschaltet !== 1 ? 2 : 1; } } ton.hell = s; } ton.bild(z, dt, zug); zeichnen(dt);
}
window.spiel = {kopf, komp, STUFEN, set glanzMax(v) { glanzMax = v; groesse(); }, finger, stelle: n => { festBis = Infinity; stelle(n); }, automatik: () => { festBis = 0; }, get stufe() { return stufe; }, hoch: n => { hochNr = n; }, signal, tafel, ton, tasten: (l, q, f) => { an.l = l; an.r = q; zieht = f; }, S, szene, kam, KAMERAS, glanz, r, setzeKamera, wecken, teil, lampen, get z() { return z; }, get fps() { return mess.fps; }, selbst: v => spieltSelbst(v), handy: v => { handy = v; groesse(); }, still: v => { pause = v; }, vor: (s, l = false, q = false, auto = true) => { for (let i = 0; i < s * 60; i++) z = JSON.parse(S.schritt(1 / 60, l, q, auto)); zeichnen(1 / 60); return z; }};
$('laden').remove(); requestAnimationFrame(lauf);
