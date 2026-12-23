// Strom im Automaten: Netztrafo, Gluehlampen, Wackelkontakte, Drehmotor. Alles aus 50-Hz-Netz gerechnet, laeuft in Schleifen.
import { SR, zufall } from './klang.js';
const W = 6.283185307;
// Schleife ohne Naht: das Ende wird in den Anfang ueberblendet
const naht = (f, d) => { const n = d * SR | 0, u = SR * .25 | 0, a = f(n + u), o = a.slice(0, n); for (let i = 0; i < u; i++) { const t = i / u; o[i] = a[i] * Math.sqrt(t) + a[n + i] * Math.sqrt(1 - t); } return o; };
const wandern = (r, traege) => { let z = 0, v = 0; return () => { if (r() < 1 / (traege * SR)) z = r() * 2 - 1; v += (z - v) * 3 / (traege * SR); return v; }; };
class Schwinger { constructor(f, T) { const d = Math.exp(-6.9 / (T * SR)); this.a = 2 * d * Math.cos(W * f / SR); this.b = -d * d; this.g = Math.sin(W * f / SR); this.y = this.z = 0; } geh(e) { const y = this.a * this.y + this.b * this.z + e * this.g; this.z = this.y; this.y = y; return y; } }
// Trafo: Kern zieht sich 100-mal je Sekunde zusammen; lockere Bleche und das Montageblech schnarren mit, nie ganz gleich
export const trafo = (s = 1) => naht(n => {
  const r = zufall(s * 97), y = new Float32Array(n), am = wandern(r, .5), fm = wandern(r, 1.4), obertoene = [1, .62, .34, .30, .13, .17, .07, .05, .06, .03], ph = obertoene.map(() => r() * W);
  const bleche = [...Array(16)].map(() => [new Schwinger(420 * Math.pow(9, r()), .006 + .016 * r()), .4 + r()]); let p = 0, alt = 0, laune = .5, soll = .5;
  for (let i = 0; i < n; i++) {
    p += 100 * (1 + .0012 * fm()) / SR; let v = 0; for (let k = 0; k < obertoene.length; k++) v += obertoene[k] * Math.sin(W * p * (k + 1) + ph[k]); v *= .30 * (1 + .22 * am());
    const c = p % 1; let e = 0; if (c < alt) { if (r() < .06) soll = Math.pow(r(), 1.6); laune += (soll - laune) * .12; e = laune * (.7 + .6 * r()); } alt = c; if (Math.abs(c - .47) < .5 * 100 / SR) e += laune * .5 * r();
    let b = 0; for (const [q, g] of bleche) b += g * q.geh(e); y[i] = v * .8 + .42 * Math.tanh(b * .42);
  } return y;
}, 6);
// Gluehlampen: Wendel zittern im Takt des Netzes, jede in ihrem eigenen hellen Ton; zusammen ein feines Surren
export const lampen = (s = 1) => naht(n => {
  const r = zufall(s * 131 + 9), y = new Float32Array(n), L = [...Array(34)].map(() => ({ q: new Schwinger(1300 * Math.pow(5, r()), .004 + .02 * r()), g: Math.pow(r(), 1.8), v: r() * .08, am: wandern(r, .3 + r()) })); let t = 0;
  for (let i = 0; i < n; i++) { t += 100 / SR; const c = t % 1; for (const l of L) { const u = (c + l.v) % 1, h = Math.pow(Math.sin(Math.PI * u), 14); y[i] += l.q.geh((h + .25 * (r() - .5) * h) * .06 * l.g * (1 + .6 * l.am())); } } for (let k = 0; k < 3; k++) { let z = 0; const a = 1 - Math.exp(-W * 750 / SR); for (let i = 0; i < n; i++) { z += (y[i] - z) * a; y[i] -= z; } } return y;
}, 5);
// Spaltmotor der Drehleuchte mit Schneckengetriebe: Brummen, Laeufer, leicht eiernde Zaehne, trockenes Lager
export const motor = (s = 1) => naht(n => {
  const r = zufall(s * 53 + 3), y = new Float32Array(n), G = [...Array(9)].map(() => new Schwinger(500 * Math.pow(6, r()), .005 + .012 * r())); let a = 0, z = 0, alt = 0, x = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, ei = 1 + .35 * Math.sin(W * .9 * t); a += 46.5 / SR; z += 32.4 * (1 + .01 * Math.sin(W * .9 * t)) / SR; const c = z % 1; let e = c < alt ? (.5 + .8 * r()) * ei : 0; alt = c; let g = 0; for (const q of G) g += q.geh(e); x += ((r() * 2 - 1) - x) * .22; y[i] = .10 * Math.sin(W * 100 * t) + .06 * Math.sin(W * 200 * t + 1) + .07 * Math.sin(W * a) * ei + .05 * Math.sin(W * a * 11 + .8 * Math.sin(W * a)) + .16 * Math.tanh(g * .5) + x * .035 * (1 + .5 * Math.sin(W * a)); } return y;
}, 100 / 9 / 2);
// Wackelkontakt an einer Lampenfassung: ein paar trockene Funken
export const knistern = s => { const r = zufall(s * 211 + 5), n = SR * .16 | 0, y = new Float32Array(n), q = new Schwinger(2600 + 2600 * r(), .004); let k = 0; for (let i = 0; i < n; i++) { const h = Math.pow(Math.abs(Math.sin(W * 50 * i / SR)), 4); if (r() < .006 * h * Math.exp(-i / (SR * .05))) k = (r() - .5) * 2; y[i] = q.geh(k) + k * .3; k *= .5; } return y; };
// Getriebemotor unter dem Tisch: Zahneingriff mit einem schlechten Zahn, Unwucht, trockenes Lager, Last schwankt. welle/zahn in Hz, bruch = Zaehne je Umdrehung
const getriebe = (s, d, { welle, zaehne, netz, rauh, lo, hi, poltern = 0, schlupf = .012 }) => naht(n => {
  const r = zufall(s * 61 + 11), y = new Float32Array(n), G = [...Array(12)].map(() => new Schwinger(lo * Math.pow(hi / lo, r()), .004 + .014 * r())), last = wandern(r, .4), fett = wandern(r, .9), fehl = [...Array(zaehne)].map(() => .55 + .9 * r() * r()); fehl[r() * zaehne | 0] = 2.3; fehl[r() * zaehne | 0] = .15;
  let u = r(), z = 0, x = 0, x2 = 0, nr = 0, still = 0; const bauch = new Schwinger(74, .12), pl = 1 - Math.exp(-W * 160 / SR);
  for (let i = 0; i < n; i++) {
    const v = 1 + schlupf * last() * 6 + .02 * Math.sin(W * u); u += welle * v / SR; z += welle * zaehne * v / SR; let e = 0; if (z >= 1) { z -= 1; nr = (nr + 1) % zaehne; e = fehl[nr] * (.7 + .6 * r()); if (r() < .015) still = .6 + r(); } if (still > 0) { still -= 8 / SR; }
    let g = 0; for (const q of G) g += q.geh(e * (still > 0 ? 1.5 : 1)); const w = r() * 2 - 1; x += (w - x) * .18; x2 += (w - x2) * pl; const reib = x * rauh * (1 + .8 * fett()) * (.6 + .4 * Math.sin(W * u + .6));
    y[i] = netz * (Math.sin(W * 100 * i / SR) + .5 * Math.sin(W * 200 * i / SR + .7) + .35 * Math.sin(W * 300 * i / SR + 2)) * (1 + .25 * last()) + .2 * Math.tanh(g * .45) + reib + poltern * bauch.geh(x2 * .5 + e * .05);
  } return y;
}, d);
export const planetrad = s => getriebe(s, 7.3, { welle: .83, zaehne: 23, netz: .02, rauh: .045, lo: 600, hi: 3800 });
export const wagen = s => getriebe(s + 3, 6.1, { welle: 1.9, zaehne: 14, netz: .02, rauh: .09, lo: 320, hi: 2600, poltern: .012, schlupf: .025 });
export const stellmotor = s => getriebe(s + 7, 4.7, { welle: 3.7, zaehne: 17, netz: .035, rauh: .07, lo: 700, hi: 5200, schlupf: .03 });
// Holz und Blech setzen sich, wenn die Lampen den Kasten waermen
export const knacken = s => { const r = zufall(s * 307 + 1), n = SR * .22 | 0, y = new Float32Array(n), holz = s % 3 !== 0, G = [...Array(11)].map(() => new Schwinger((holz ? 260 : 900) * Math.pow(holz ? 7 : 5, r()), (holz ? .012 : .03) * (.5 + r()))), T = [.002]; while (r() < .5 && T.length < 4) T.push(T.at(-1) + .008 + .05 * r()); for (let i = 0; i < n; i++) { let e = 0; T.forEach((t, k) => { const j = i - (t * SR | 0); if (j >= 0 && j < 30) e += (r() - .3) * Math.pow(.55, k); }); for (const q of G) y[i] += q.geh(e) * .5; y[i] = Math.tanh(y[i]); } return y; };
// Trockenes Lager: haken und rutschen, die Hoehe kippt
export const quietschen = s => { const r = zufall(s * 401 + 3), d = .16 + .3 * r(), n = (d + .03) * SR | 0, y = new Float32Array(n), f0 = 900 + 1100 * r(), G = [1, 2.7, 4.1].map(k => new Schwinger(f0 * k, .012)); let p = 0; const f = wandern(r, .05), a = wandern(r, .03); for (let i = 0; i < n; i++) { p += f0 * (.93 + .12 * i / n + .05 * f()) / SR; let e = 0; if (p >= 1) { p -= 1; e = r() < .12 ? 0 : .6 + .8 * r(); } let g = 0; for (const q of G) g += q.geh(e); const h = Math.min(1, i / 700, (n - i) / 1800) * Math.max(0, .6 + .8 * a()); y[i] = Math.tanh(g * .5) * h + (r() - .5) * .05 * h; } return y; };
export const PEGEL = { trafo: .024, lampen: .27, knistern: .035, planetrad: .15, wagen: .19, stell: .20, knacken: .045, quietschen: .012 };       // so leise, dass es erst in Spielpausen auffaellt
const Z = (a, b) => a + (b - a) * Math.random();
export class Strom {
  constructor(c, ziel, V, zusatz = 1) {                                 // V: vorgerechnete Klaenge aus klaenge.bin
    this.c = c; this.zusatz = zusatz; const puffer = d => { if (d instanceof AudioBuffer) return d; const b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }; this.netz = c.createGain(); this.netz.gain.value = 0; this.netz.connect(ziel);
    const lauf = (d, g, x) => { const q = c.createBufferSource(), v = c.createGain(), k = c.createBiquadFilter(), p = c.createStereoPanner(); q.buffer = puffer(d); q.loop = true; v.gain.value = g; k.type = 'highshelf'; k.frequency.value = 900; p.pan.value = (x - 5) / 5 * .55; q.connect(k).connect(v).connect(p).connect(this.netz); q.start(0, Math.random() * q.buffer.duration); return { q, v, k, g, w: 1, r: 1 }; };
    this.s = { trafo: lauf(V.trafo[0], PEGEL.trafo * zusatz, 4.2), lampen: lauf(V.netzlampen[0], 0, 5.8), planetrad: lauf(V.planetrad[0], 0, 4.6), wagen: lauf(V.wagen[0], 0, 4.6), stell: lauf(V.stellmotor[0], 0, 7) };
    this.einzeln = { knistern: V.knistern.map(puffer), knacken: V.knacken.map(puffer), quietschen: V.quietschen.map(puffer) }; this.letzter = {}; const t = c.currentTime; this.netz.gain.setTargetAtTime(1, t, .35); this.dran = { knistern: t + Z(4, 12), knacken: t + Z(9, 25), quietschen: t + Z(6, 15) }; this.laune = 0;
  }
  // Einzelgeraeusch: nie dieselbe Fassung zweimal hintereinander, Tonhoehe, Staerke und Ort verschieden
  einmal(n, g = 1, x = Z(1, 9), spaeter = 0) {
    const L = this.einzeln[n], c = this.c; let i = Math.random() * L.length | 0; if (i === this.letzter[n]) i = (i + 1) % L.length; this.letzter[n] = i; const q = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner();
    q.buffer = L[i]; q.playbackRate.value = Z(.88, 1.14); v.gain.value = PEGEL[n] * this.zusatz * g * Z(.35, 1.1); p.pan.value = (x - 5) / 5 * .55; q.connect(v).connect(p).connect(this.netz); q.start(c.currentTime + spaeter);
  }
  stelle(n, tempo, laut, traege = .06) { const s = this.s[n], t = this.c.currentTime, g = laut * PEGEL[n] * this.zusatz * s.w; if (Math.abs(g - s.g) > Math.max(.0004, s.g * .04)) { s.g = g; s.v.gain.setTargetAtTime(g, t, traege); } const r = tempo * s.r; if (laut > 0 && Math.abs(r - (s.alt ?? 0)) > .006) { s.alt = r; s.q.playbackRate.setTargetAtTime(r, t, traege); } }
  // hell: Summe der leuchtenden Lampen; z: Zustand des Tischs
  bild(hell, z, dt) {
    const t = this.c.currentTime, s = this.s;
    if (t > this.laune) {                                                 // nichts laeuft lange gleich: Last, Fett und Bleche aendern sich in unregelmaessigen Schritten
      this.laune = t + Z(.25, 1.6); const k = Object.values(s)[Math.random() * 5 | 0]; k.w = Math.max(.6, Math.min(1.45, k.w + Z(-.28, .28))); k.k.gain.setTargetAtTime(Z(-5, 4), t, Z(.1, .7)); if (k !== s.trafo && k !== s.lampen) k.r = Z(.955, 1.035);   // Netzbrummen bleibt bei 100 Hz, Motoren eiern
    }
    this.stelle('trafo', 1, 1, .3); this.stelle('lampen', 1, Math.min(1.5, Math.sqrt(Math.max(0, hell) / 14)));
    if (z) {
      const strudel = z.loch, schnell = z.kern; this.stelle('planetrad', strudel ? 1.75 : schnell ? 1.45 : .92, strudel ? 1.5 : schnell ? 1.25 : .75, .35);
      const m = z.meteor, a = this.meteor; this.meteor = m; const vm = m != null && a != null && dt > 0 ? Math.min(1.6, Math.abs(((m - a + 9.4248) % 6.2832) - 3.1416) / dt) : 0; this.vm = (this.vm ?? 0) + (vm - (this.vm ?? 0)) * .12; this.stelle('wagen', .7 + .4 * Math.min(1.4, this.vm), m != null ? .35 + .5 * Math.min(1.4, this.vm) : 0, .1);
      let w = null; if (z.raffke) w = z.raffke[0] / 100; const va = w != null && this.arm != null && dt > 0 ? Math.min(3, Math.abs(w - this.arm) / dt) : 0; this.arm = w; this.va = (this.va ?? 0) + (va - (this.va ?? 0)) * .15; this.stelle('stell', .75 + .16 * this.va, w != null ? .18 + .3 * this.va : (this.leuchte ?? 0) > .04 ? .3 * this.leuchte : 0, .07); if (w == null && this.leuchte > .04) this.stelle('stell', .6 + .55 * this.leuchte, .32 * this.leuchte, .07);   // Motor der Drehleuchte im Kopfteil
    }
    for (const [n, a, b] of [['knistern', 6, 24], ['knacken', 12, 48], ['quietschen', 9, 34]]) if (t > this.dran[n]) { this.dran[n] = t + Z(a, b); const x = n === 'quietschen' ? 4.6 : Z(1, 9); this.einmal(n, 1, x); if (Math.random() < .35) this.einmal(n, .6, x, Z(.12, .7)); }
  }
  // Ein Magnet zieht: die Netzspannung sackt kurz ab, danach brummt der Trafo einen Moment lauter; manchmal funkt dabei ein loser Kontakt
  last(s = 1) { s *= Z(.75, 1.15); const g = this.netz.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - .5 * s, t, .008); g.setTargetAtTime(1 + .45 * s, t + Z(.05, .09), .03); g.setTargetAtTime(1, t + .2, Z(.1, .25)); if (Math.random() < .10 * s) this.einmal('knistern', 1.3, undefined, Z(.03, .2)); if (Math.random() < .05) this.einmal('knacken', 1.1, undefined, Z(.1, .5)); }
}
