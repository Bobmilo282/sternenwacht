// Der Tisch als Klangkoerper: Kasten droehnt nach, lose Teile heben ab und schlagen auf, je nach Wucht
import { SR, zufall } from './klang.js';
const W = 6.283185307;
// Wie stark ein Klang den Tisch anstoesst (1 = Schleuder)
export const KRAFT = { schleuder: 1, ausstoss: 1, rueckstoss: 1, bank: 1, klopfer: .95, abschuss: .95, ruck: .95, tilt: .85, treffer: .9, pilz: .8, auswurf: .85, wurmloch: .75, planet: .7, stempel: .65, fall: .55, auf: .6, aufL: .6, aufR: .6, zufuhr: .6, start: .5, krater: .5, meteor: .8, rad: .3, klappe: .5, fallziel: .35, stempelab: .35, ab: .25, abL: .25, abR: .25, tor: .5, schild: .5, rampe: .35, verloren: .5, wumm: .55, metall: .4, tock: .3, gummi: .25, skorpion: .4 };
// Teil: [Andruck in g, Rueckprall, Eigentoene von, bis, Anzahl, Ausklang s, Anteil, Spiel in mm]
const TEILE = {
  A: [[.3, .62, 1300, 8500, 24, .06, 1.1, .5], [.45, .55, 420, 5200, 34, .16, 1.1, 1.6], [.4, .5, 900, 5200, 18, .03, .7, .35], [.5, .6, 2400, 10500, 14, .045, .7, .2], [.8, .5, 380, 3600, 26, .1, .8, .6], [.95, .72, 1900, 9000, 12, .16, .8, 4]],        // Glasscheibe, Muenztuer, Kunststoffdecken, Lampenfassungen, Rueckkasten mit Riegel, Kipp-Pendel
  B: [[.32, .62, 1400, 9000, 24, .06, 1, .45], [.25, .65, 1700, 9500, 20, .26, .9, .7], [.4, .5, 1000, 5600, 14, .025, .6, .4], [1, .72, 2600, 11500, 10, .035, 1, 90], [.6, .58, 900, 7500, 26, .1, 1, .3], [.9, .6, 1100, 7000, 14, .05, .7, 2.5]] };   // Glasscheibe, Drahtrampe, Ziele, wartende Stahlkugeln, Spulenbuegel, loser Hebel
const ir = {};
function teilIr(s, i, [, , lo, hi, zahl, T]) {
  if (ir[s + i]) return ir[s + i]; const r = zufall(300 + i * 31 + (s === 'B' ? 700 : 0)), n = SR * .24 | 0, y = new Float32Array(n);
  for (let k = 0; k < zahl; k++) { const f = lo * Math.pow(hi / lo, r()), d = 6.9 / (T * (.4 + 1.2 * r()) * Math.pow(lo / f, .3) * SR), g = Math.sqrt(-Math.log(r() * .998 + 1e-3)), p = r() * W; for (let j = 0; j < n; j++) y[j] += g * Math.sin(W * f * j / SR + p) * Math.exp(-d * j); }
  let e = 0; for (const v of y) e += v * v; e = Math.sqrt(e); return ir[s + i] = y.map(v => v / e);
}
// Tischplatte schwingt mit stark Vielfachen der Erdbeschleunigung; jedes Teil wird als springende Masse verfolgt
export function rasseln(falte, seite, stark, saat, zaehl = null) {
  const r = zufall(saat * 57 + 3), n = SR * 1.1 | 0, a = new Float32Array(n), aus = new Float32Array(n);
  for (const [f, g, T] of [[24, .55, 1.25], [37, .8, 1.1], [58, 1, .95], [83, .9, .75], [121, .7, .55], [176, .5, .4]]) { const p = r() * W, h = f * (.95 + .1 * r()), d = 6.9 / (T * SR), v = g * (.7 + .6 * r()) * stark * 9.81 / 1.8; for (let i = 0; i < n; i++) a[i] += v * Math.sin(W * h * i / SR + p) * Math.exp(-d * i) * Math.min(1, i / 60); }
  TEILE[seite].forEach((q, i) => {
    const G = q[0] * 9.81 * (.8 + .4 * r()), e = new Float32Array(n), dt = 1 / SR; const auf = (j, s) => { if (s < .006) return; z++; const k = Math.pow(s, .8), l = 2 + r() * 5 | 0; for (let m = 0; m < l && j + m < n; m++) e[j + m] += k * (r() * 2 - .6) * Math.sin(Math.PI * (m + .5) / l); }, H = q[7] * .001 * (.7 + .6 * r()); let y = 0, v = 0, z = 0;
    for (let j = 0; j < n; j++) { const b = -G - a[j]; if (y <= 0 && v <= 0 && b <= 0) { y = 0; v = 0; continue; } v += b * dt; y += v * dt; if (y < 0) { auf(j, -v); y = 0; v = -v * q[1] * (.7 + .6 * r()); if (v < .004) v = 0; } else if (y > H) { auf(j, v); y = H; v = -v * q[1] * (.7 + .6 * r()); } }
    zaehl?.push(z); if (z) { const w = falte(e, teilIr(seite, i, q)); for (let j = 0; j < n; j++) aus[j] += w[j] * q[6]; }
  });
  for (let j = 0; j < 4800; j++) aus[n - 1 - j] *= j / 4800; return aus.map(v => Math.tanh(v * 5));
}
// Holzkasten auf vier Stahlbeinen: lange tiefe Eigentoene, dichte Mitten
export function koerper(seite = 0) {
  const n = SR * .6 | 0, y = new Float32Array(n), r = zufall(71), q = zufall(72 + seite);
  for (let k = 0; k < 74; k++) { const f = k < 14 ? 42 * Math.pow(6, k / 13) * (.97 + .06 * r()) : 250 * Math.pow(8, r()), T = (k < 14 ? .46 : .2) * Math.pow((k < 14 ? 42 : 250) / f, .3) * (.6 + .8 * r()), g = (k < 14 ? .4 : .6 * Math.pow(250 / f, .5)) * Math.sqrt(-Math.log(r() * .998 + 1e-3)), p = q() * W, d = 6.9 / (T * SR); for (let i = 0; i < n; i++) y[i] += g * Math.sin(W * f * i / SR + p) * Math.exp(-d * i) * Math.min(1, i / 90); }
  let e = 0; for (const v of y) e += v * v; e = Math.sqrt(e); return y.map(v => v / e);
}
export class Tisch {
  // ziel: Ausgang; hol(name, pan, gain, zeit) spielt eine vorbereitete Rassel-Fassung
  constructor(ctx, ziel, hol, droehn = .2) { this.c = ctx; this.hol = hol; this.e = 0; this.t = 0; const b = ctx.createBuffer(2, SR * .6 | 0, SR); b.copyToChannel(koerper(0), 0); b.copyToChannel(koerper(1), 1); const k = ctx.createConvolver(), g = ctx.createGain(); k.normalize = false; k.buffer = b; g.gain.value = droehn; this.ein = ctx.createGain(); this.ein.connect(k); k.connect(g); g.connect(ziel); }
  // Schlaege kurz nacheinander schaukeln den Tisch auf
  antwort(n, g = 1, x = 5, t = 0) {
    const k = KRAFT[n]; if (!k) return; const jetzt = this.c.currentTime; this.e *= Math.exp(-(jetzt - this.t) / .3); this.t = jetzt; const s = Math.min(1.3, k * Math.min(1.2, g) + .35 * this.e); this.e = Math.min(1.2, this.e + k * g); if (s < .16) return;
    const st = s < .4 ? 1 : s < .72 ? 2 : 3, v = s / [.3, .58, 1][st - 1], w = (x - 5) / 5; this.hol('rasselA' + st, -.65, v * (1 - .35 * w), t); this.hol('rasselB' + st, .65, v * (1 + .35 * w), t + .001);
  }
}
