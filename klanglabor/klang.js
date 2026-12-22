// Klangwerkstatt Sternenwacht: alles gerechnet, keine Aufnahmen
export const SR = 48000;
export function zufall(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function band(x, lo, hi, mal = 2) {                                   // Bandpass, mehrfach hintereinander
  const f0 = Math.sqrt(lo * hi), Q = f0 / (hi - lo), w = 2 * Math.PI * f0 / SR, a = Math.sin(w) / (2 * Q), c = Math.cos(w), b = a / (1 + a), a1 = -2 * c / (1 + a), a2 = (1 - a) / (1 + a);
  for (let r = 0; r < mal; r++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } }
  return x;
}
const eff = x => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length) || 1; };
const SIGMA = [7, 7, 4.4, 8, 8.5, 7, 6];
// Schlag: je Band ein Traeger (Eigentoene unten, Rauschen oben), geformt von der gemessenen trockenen Huelle
export function schlag(K, art, { saat = 1, kraft = 1, eq = null, fehler = 0 } = {}) {
  const D = K[art], n = D.huelle[0].length * 48, aus = new Float32Array(n + 960), r = zufall(saat), z = zufall(saat * 7919 + 13), nv = () => (z() + z() + z() + z() - 2) * 1.73, kn = [0, 4, 10, 20, 40, 80, 200], alle = kn.map(() => nv()), zeit = 1 + .05 * fehler * nv(), wucht = Math.pow(10, 1.1 * fehler * nv() / 20); let nach = kn.map(() => 0), e0 = 0, e1 = 0;
  D.huelle.forEach((h, b) => {
    const lo = K.kanten[b], hi = K.kanten[b + 1], x = new Float32Array(n), ton = Math.min(1, Math.max(0, (Math.log(6000) - Math.log(lo)) / Math.log(6000 / 900))) * (1 - (D.rauh ?? 0));
    for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; band(x, lo, hi); const e = eff(x), y = new Float32Array(n);
    nach = nach.map(v => .45 * v + .89 * nv()); const st = nach.map((v, i) => Math.pow(10, fehler * SIGMA[i] * Math.max(-1.7, Math.min(1.7, v * .93 + alle[i] * .35)) / 20)); let j = 0;   // je Schlag trifft die Mechanik etwas anders
    let q = 0; for (const [f, a] of D.toene[b]) { const p = r() * 6.283, w = 2 * Math.PI * f * (1 + (r() - .5) * .006) / SR; q += a * a / 2; for (let i = 0; i < n; i++) y[i] += a * Math.sin(w * i + p); } q = Math.sqrt(q);
    const g = kraft * (eq ? eq[b] : 1) * (1 + (r() - .5) * .16) * Math.pow(kraft, lo / 9000);       // fester Schlag klingt heller
    for (let i = 0; i < n; i++) { const t = i / 48 * zeit, k = Math.min(h.length - 2, t | 0), u = Math.min(1, t - k), tm = t - 5; while (j < 5 && tm > kn[j + 1]) j++; const m = Math.max(0, Math.min(1, (tm - kn[j]) / (kn[j + 1] - kn[j]))), a = (h[k] * (1 - u) + h[k + 1] * u) * (st[j] * (1 - m) + st[j + 1] * m), a0 = h[k] * (1 - u) + h[k + 1] * u; e0 += a0 * a0; e1 += a * a; aus[i] += g * a * (Math.sqrt(ton) * y[i] / q + Math.sqrt(1 - ton) * x[i] / e); }
  });
  if (fehler) { const g = wucht * Math.sqrt(e0 / e1); for (let i = 0; i < aus.length; i++) aus[i] *= g; }   // Klangfarbe streut, Gesamtstaerke bleibt im Rahmen
  return aus;
}
// Ein Tastendruck mit allen Eigenheiten: liefert Teile [{t, ton, g}] in Sekunden; seite 0 links, 1 rechts; halt = Haltezeit
export function tastendruck(K, { saat = 1, seite = 0, halt = .25, fehler = 1, gAuf = 1.5, gAb = 1.3 } = {}) {
  const r = zufall(saat * 31 + 5), teile = [], dran = p => r() < p * fehler, schwach = dran(.09) ? .5 + r() * .25 : 1, S = seite && fehler ? 1.07 : 1;     // selten zieht die Spule schwach (Kontakt oxidiert)
  const auf = schlag(K, 'auf', { saat, fehler }), ab = schlag(K, 'ab', { saat: saat + 500, fehler }), ver = d => { if (S === 1) return d; return Float32Array.from({ length: d.length / S | 0 }, (_, i) => { const p = i * S, k = p | 0, f = p - k; return d[k] * (1 - f) + (d[k + 1] ?? 0) * f; }); };
  const t0 = fehler * r() * .004, t1 = halt + fehler * (r() - .3) * .012; teile.push({ t: t0, ton: ver(auf), g: gAuf * schwach * (seite ? .94 : 1) }, { t: t1, ton: ver(ab), g: gAb });
  if (dran(.3)) { let d = .045 + r() * .035, t = t1, g = gAb * (.16 + r() * .2); for (let k = 0; k < 2; k++) { t += d; teile.push({ t, ton: ver(schlag(K, 'ab', { saat: saat + 900 + k, fehler })), g }); d *= .55; g *= .4; } }              // Flipper prellt am Anschlag nach
  if (dran(.55)) teile.push({ t: t0 + .012, ton: klappern(saat), g: fehler * gAuf * (.02 + .05 * r()) });
  if (fehler && halt > .06) teile.push({ t: t0 + .02, ton: brummen(halt - .02, saat, seite), g: fehler * .010 });
  return teile;
}
// Lockere Teile (Glasscheibe, Lampenfassung) schnarren kurz nach: Stoesse in kuerzer werdendem Abstand
export function klappern(saat) {
  const r = zufall(saat + 77), n = SR * .22 | 0, y = new Float32Array(n), f = [1450 + r() * 700, 2600 + r() * 900, 4100 + r() * 1500]; let t = .002, d = .011 + r() * .009, g = 1;
  while (t < .19 && d > .0012) { const i0 = t * SR | 0; f.forEach((h, k) => { for (let i = i0; i < Math.min(n, i0 + 900); i++) y[i] += g / (1 + k * .5) * Math.sin(6.2832 * h * (i - i0) / SR) * Math.exp(-(i - i0) / (150 - 30 * k)); }); t += d * (.85 + r() * .3); d *= .87; g *= .84; } return y;
}
// Gehaltene Spule brummt mit doppelter Netzfrequenz
export function brummen(dauer, saat, seite = 0) {
  const n = Math.max(1, dauer * SR | 0), y = new Float32Array(n), r = zufall(saat + 31), p = r(), v = [1, .55, .38, .3, .16, .12, .07]; let w = 0;
  for (let i = 0; i < n; i++) { w = (w + (r() - .5) * .02) * .9995; const ph = 6.2832 * (100 * i / SR + p); let a = 0; for (let k = 0; k < 7; k++) a += v[k] * Math.sin(ph * (k + 1) + k * (seite ? 1.3 : .7)); y[i] = a * (1 + w) * Math.min(1, i / 900, (n - i) / 300); } return y;
}
// Hall aus gemessenen Kennwerten (Vergleich mit der Aufnahme)
export function hallWerte(K, saat = 5) {
  const n = SR * .9 | 0, ir = new Float32Array(n), r = zufall(saat);
  K.raum.t60.forEach((t, b) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; band(x, K.kanten[b], K.kanten[b + 1]); const e = eff(x), bw = (K.kanten[b + 1] - K.kanten[b]) / (SR / 2), g = Math.sqrt(K.raum.g[b] * bw / 48); for (let i = 48; i < n; i++) ir[i] += x[i] / e * g * Math.pow(10, -3 * i / SR / t); });
  ir[0] = 1; return ir;
}
// Hall eines ausgedachten Raums: erste Rueckwuerfe von Waenden, Boden und Decke, danach Nachhall nach Sabine/Eyring
const OKT = [88, 177, 354, 707, 1414, 2828, 5657, 11314, 20000];
export const WAENDE = { kneipe: null, kahl: [.05, .05, .05, .06, .07, .08, .09, .11], wohnzimmer: [.14, .15, .17, .2, .24, .27, .3, .35], gedaempft: [.25, .35, .45, .55, .6, .62, .65, .7] };
export function hallRaum(L, B, H, art, seite = 0, abstand = .9, glas = 1) {
  const al = art === 'kneipe' ? kneipe(L, B, H) : WAENDE[art], kn = art === 'kneipe', V = L * B * H, S = 2 * (L * B + L * H + B * H), c = 343, r = zufall(11 + seite), m = 4 * V / S, T = al.map((a, i) => .161 * V / (-S * Math.log(1 - a) + 4 * V * [0, 0, .0003, .0006, .001, .002, .006, .02][i]));
  const n = Math.ceil(SR * Math.min(3, Math.max(...T) * 1.1 + .05)), ir = new Float32Array(n), q = [L * .5, B * .3, 1], o = [L * .5 + (seite ? .09 : -.09), B * .3 + abstand * .8, 1.45];
  const d0 = Math.hypot(...q.map((v, i) => v - o[i])), am = al.slice(2, 6).reduce((s, v) => s + v / 4, 0); ir[0] = 1;
  const D = [L, B, H]; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) { const o_ = Math.abs(x) + Math.abs(y) + Math.abs(z); if (!o_ || o_ > 2) continue; const p = [x, y, z].map((k, i) => k * D[i] + (k & 1 ? D[i] - q[i] : q[i])), d = Math.hypot(...p.map((v, i) => v - o[i])), i0 = Math.round((d - d0) / c * SR); if (i0 > 0 && i0 + 3 < n) { const g = d0 / d * Math.pow(1 - am, o_ / 2); if (kn) { const b = 30 + d * 14 | 0; for (let k = 0; k < 14; k++) { const j = i0 + (r() * r() * b | 0); if (j < n) ir[j] += g * .3 * (r() < .5 ? -1 : 1); } ir[i0] += g * .3; } else { ir[i0] += g * .5; ir[i0 + 1] += g * .35; ir[i0 + 2] += g * .15; } } }
  const los = Math.round(m / c * SR); T.forEach((t, b) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; band(x, OKT[b], OKT[b + 1]); const e = eff(x), bw = (OKT[b + 1] - OKT[b]) / (SR / 2), A = .161 * V / t, E = 16 * Math.PI * d0 * d0 / A * (1 - al[b]), g = Math.sqrt(E * bw * 13.8 / (t * SR)); for (let i = 0; i < n; i++) ir[i] += x[i] / e * g * Math.pow(10, -3 * i / SR / t) * Math.min(1, i / los); });
  if (kn && glas) for (let k = 0; k < 40; k++) { const f = 1900 + r() * 5200, z = .12 + r() * .35, p = r() * 6.283, i1 = (.006 + r() * .03) * SR | 0, g = glas * .0012 * (.4 + r()); for (let i = i1; i < n; i++) ir[i] += g * Math.sin(6.2832 * f * i / SR + p) * Math.exp(-6.9 * (i - i1) / SR / z); }   // Glaeser und Flaschen schwingen leise mit
  if (kn) for (let k = 0; k < 9; k++) { const f = 29 + 5.5 * k + 3 * r(), z = .22 + .2 * r(), g = .00007 * (.6 + .8 * r()), p = r() * 6.283; for (let i = 90; i < n; i++) ir[i] += g * Math.sin(6.2832 * f * i / SR + p) * Math.exp(-6.9 * (i - 90) / SR / z); }   // Dielenboden schwingt bei harten Schlaegen mit
  return { ir, T };
}
// Kneipensaal: Schluckflaechen in m2 je Oktave (125 Hz ... 8 kHz, unten verlaengert)
function kneipe(L, B, H) {
  const F = L * B, W = 2 * (L + B) * H, S = 2 * F + W, t = [
    [W * .72, [.28, .28, .22, .17, .09, .10, .11, .11]],      // Holzvertaefelung
    [W * .28, [.12, .15, .20, .28, .35, .40, .45, .50]],      // Bilder, Schilder, Dartscheiben, Regale: raue Flaeche
    [F, [.15, .15, .11, .10, .07, .06, .07, .08]],            // Dielenboden
    [F, [.14, .14, .10, .06, .05, .04, .04, .05]],            // Decke mit Balken
    [F * .22, [.25, .30, .42, .56, .64, .68, .70, .72]],      // Polsterbaenke und Hocker
    [F * .09, [.08, .10, .15, .25, .35, .45, .50, .55]],      // Tuch der Billardtische
    [F * .15, [.10, .10, .08, .06, .06, .06, .07, .08]]];     // Tische, Tresen, Glas
  return t[0][1].map((_, i) => t.reduce((s, [f, a]) => s + f * a[i], 0) / S);
}
// --- Rollende Kugel: Oberflaeche als Strecke (1 s = 1 m bei 1 m/s), abgefahren mit Kugeltempo; die Platte klingt ueber ihre gemessenen Eigentoene ---
export function strecke(saat = 3, fehler = 0) {
  const n = SR * 6, x = new Float32Array(n), r = zufall(saat), u = SR * .004, z = []; let lang = 0; for (let i = 0; i <= n / u + 1; i++) { lang += ((r() + r() + r() - 1.5) - lang) * .16; z.push(Math.exp(1.0 * (r() + r() - 1) + 1.9 * lang)); }
  for (let i = 0; i < n; i++) { const t = i / u, k = t | 0, f = t - k; x[i] = (r() * 2 - 1) * (z[k] * (1 - f) + z[k + 1] * f); }
  for (let k = 0; k < 6 * 13; k++) { const i = r() * (n - 300) | 0, g = 3.5 + 7 * r() * r(), l = 20 + r() * 50; for (let j = 0; j < 300; j++) x[i + j] += (r() * 2 - 1) * g * Math.exp(-j / l); }   // Staub, Naehte, Lampenrand
  if (fehler) { let a = .5; for (let p = 0; p < n - 60; p += Math.PI * .027 * SR * (1 + (r() - .5) * .03)) { a = Math.max(0, Math.min(1, a + (r() - .5) * .7)); const i = p | 0; for (let j = 0; j < 50; j++) x[i + j] += (r() * 2 - 1) * 5 * a * fehler * Math.exp(-j / 14); } }   // kleine Macke: tickt je Umdrehung, mal auf der Bahn, mal daneben
  for (let i = 0; i < 960; i++) { const a = i / 960; x[n - 960 + i] = x[n - 960 + i] * (1 - a) + x[i] * a; } const y = x.slice(960), e = eff(y); return y.map(v => v / e);
}
export function platte(R, saat = 4) {
  const n = SR * .22 | 0, ir = new Float32Array(n), r = zufall(saat);
  R.ziel.forEach((q, b) => { const lo = R.kanten[b], hi = R.kanten[b + 1], x = new Float32Array(n), f = R.spitzen.filter(s => s >= lo && s < hi); while (f.length < 5) f.push(lo + (hi - lo) * r());
    f.forEach((h, k) => { const T = .11 * Math.pow(300 / Math.max(h, 150), .55), p = r() * 6.283, a = k < f.length && R.spitzen.includes(h) ? 1 : .55; for (let i = 0; i < n; i++) x[i] += a * Math.sin(6.2832 * h * i / SR + p) * Math.exp(-6.9 * i / SR / T); });
    let e = 0; for (const v of x) e += v * v; const g = Math.sqrt(q / e); for (let i = 0; i < n; i++) ir[i] += g * x[i]; });
  for (let i = 0; i < 40; i++) ir[i] *= i / 40; let e = 0; for (const v of ir) e += v * v; return ir.map(v => v / Math.sqrt(e));
}
// Der hohle Kasten unter der Platte: 80 g Stahl rollen, der Kasten droehnt tief mit
export function bauch() { const n = SR * .3 | 0, ir = new Float32Array(n), r = zufall(55); for (const [f, a, T] of [[41, .8, .24], [54, 1, .22], [69, .9, .19], [87, .75, .16], [112, .55, .13], [143, .4, .1]]) { const p = r() * 6.283; for (let i = 0; i < n; i++) ir[i] += a * Math.sin(6.2832 * f * i / SR + p) * Math.exp(-6.9 * i / SR / T) * Math.min(1, i / 60); } let e = 0; for (const v of ir) e += v * v; return ir.map(v => v / Math.sqrt(e)); }
const METALL = [[150, -17], [207, -11], [287, -10], [396, -8], [548, -8], [758, -5], [1048, -6], [1449, -4], [2004, -2], [2770, -1], [3831, -2], [5296, 0], [7323, -3], [10125, -10], [14000, -22]];   // gemessen: Kugeln im Metallkaefig (CC0 867623)
export function draht(saat = 8) {
  const n = SR * .4 | 0, ir = new Float32Array(n), r = zufall(saat); for (let b = 0; b < 14; b++) for (let k = 0; k < 5; k++) { const f = METALL[b][0] * Math.pow(METALL[b + 1][0] / METALL[b][0], r()), T = (.07 + .2 * r()) * Math.pow(1500 / f, .35), p = r() * 6.283, a = Math.pow(10, METALL[b][1] / 20) / Math.sqrt(T); for (let i = 0; i < n; i++) ir[i] += a * Math.sin(6.2832 * f * i / SR + p) * Math.exp(-6.9 * i / SR / T); }
  let e = 0; for (const v of ir) e += v * v; return ir.map(v => v / Math.sqrt(e));
}
export class Rollen {
  constructor(ctx, ziel, R, fehler = 1, saat = 1) {
    this.ctx = ctx; this.fehler = fehler; this.r = zufall(saat * 97 + 3); this.weg = 0; this.naechst = .05; this.tAlt = null; this.luftBis = 0; const G = (g = 0) => { const n = ctx.createGain(); n.gain.value = g; return n; }, B = d => { const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; }, F = d => { const c = ctx.createConvolver(); c.normalize = false; c.buffer = B(d); return c; };
    this.pan = ctx.createStereoPanner(); this.pan.connect(ziel); this.q = ctx.createBufferSource(); this.q.buffer = B(strecke(3, fehler)); this.q.loop = true; this.hell = ctx.createBiquadFilter(); this.hell.type = 'highshelf'; this.hell.frequency.value = 900;
    this.holz = G(); this.dr = G(); const p = F(platte(R)), p2 = F(platte(R, 21)), d = F(draht()), rest = G(.45); this.q.connect(this.hell); this.hell.connect(this.holz); this.hell.connect(this.dr); this.mitte = G(1); this.rand = G(0); this.holz.connect(this.mitte); this.holz.connect(this.rand); this.mitte.connect(p); this.rand.connect(p2); p2.connect(this.pan); this.stossZu = G(1); this.stossZu.connect(p); this.bauch = G(.35); const bk = F(bauch()); this.holz.connect(bk); this.stossZu.connect(bk); bk.connect(this.bauch); this.bauch.connect(this.pan); this.stossDr = G(1); this.stossDr.connect(d); this.dr.connect(d); this.dr.connect(rest); rest.connect(p); p.connect(this.pan); d.connect(this.pan); this.q.start();
  }
  // Lampenrand, Schraube, Naht, Schweissstelle: kurzer Stoss; bei Tempo hebt die Kugel manchmal ab und setzt wieder auf
  ereignis(v, art, t) {
    const r = this.r, k = this.fehler * .03 * Math.pow(Math.min(v, 4), 1.4) * (.25 + 1.1 * r() * r()); this.stoss(k, t, art);
    if (art === 'holz' && v > 1.2 && r() < .22 * this.fehler) { const d = .012 + r() * .022; this.luftBis = t + d; this.stoss(k * 1.6, t + d, art); if (r() < .5) this.stoss(k * .5, t + d * 1.6, art); }
  }
  stoss(k, t, art = 'holz') {
    const n = 96 + this.r() * 90 | 0, b = this.ctx.createBuffer(1, n, SR), y = b.getChannelData(0); for (let i = 0; i < n; i++) y[i] = Math.sin(Math.PI * i / n) * (.6 + .8 * (this.r() - .5)); const q = this.ctx.createBufferSource(), g = this.ctx.createGain(); q.buffer = b; g.gain.value = k * (art === 'draht' ? .8 : 1); q.connect(g); g.connect(art === 'draht' ? this.stossDr : this.stossZu); q.start(t);
  }
  // v in m/s, art 'holz' | 'draht' | null (Luft), seite -1..1
  setze(v, art, seite = 0, t = this.ctx.currentTime, tau = .015) {
    const w = Math.max(.05, Math.min(v, 5)), g = v < .02 ? 0 : .022 * Math.pow(w, 1.7) * Math.sqrt(w) / (1 + .12 * w * w);
    this.q.playbackRate.setTargetAtTime(w, t, tau); this.hell.gain.setTargetAtTime(Math.max(-14, Math.min(12, 4.5 * Math.log2(w))), t, tau);
    const s = this.fehler ? Math.min(1, Math.abs(seite)) : 0; this.mitte.gain.setTargetAtTime(Math.sqrt(1 - .8 * s), t, tau); this.rand.gain.setTargetAtTime(Math.sqrt(.8 * s), t, tau);   // am Rand klingt die Platte anders
    if (this.tAlt !== null && this.fehler && v > .15 && art) { this.weg += v * Math.min(.05, Math.max(0, t - this.tAlt)); if (this.weg > this.naechst) { this.ereignis(v, art, t); this.naechst = this.weg + (art === 'draht' ? .11 + this.r() * .02 : .05 + .3 * this.r() * this.r() / Math.max(.3, this.fehler)); } } this.tAlt = t;
    const luft = t < this.luftBis; this.holz.gain.setTargetAtTime(art === 'holz' && !luft ? g : 0, t, luft ? .002 : tau); this.dr.gain.setTargetAtTime(art === 'draht' ? g * .6 : 0, t, tau); this.pan.pan.setTargetAtTime(seite * .6, t, tau);
  }
}
// Ausgang: laesst harte Anschlaege durch (Regler greift erst nach 14 ms), faengt nur Spitzen weich ab
export function ausgang(ctx, laut = 1, [schwelle, knie, mass, frei, los] = [-9, 8, 2, .02, .2]) {
  const e = ctx.createGain(), c = ctx.createDynamicsCompressor(), g = ctx.createGain(), w = ctx.createWaveShaper(), n = 2049, k = new Float32Array(n); e.gain.value = laut; c.threshold.value = schwelle; c.knee.value = knie; c.ratio.value = mass; c.attack.value = frei; c.release.value = los; g.gain.value = .5;
  for (let i = 0; i < n; i++) { const v = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(v); k[i] = Math.sign(v) * (a < .65 ? a : .65 + .33 * Math.tanh((a - .65) / .33)); } w.curve = k; w.oversample = '4x'; e.connect(c); c.connect(g); g.connect(w); w.connect(ctx.destination); e.ende = w; e.roh = ctx.createGain(); e.roh.gain.value = .5; e.roh.connect(w); return e;       // g = 0.5, weil die Kennlinie bis 2 reicht
}
