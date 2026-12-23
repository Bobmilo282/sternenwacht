// Musik der Sternenwacht. Vorgerechnet in musik.bin (musik/packen.mjs), schon durch Tonplatine und Papplautsprecher des Automaten;
// hier kommen das Gehaeuse, der Tisch und der Saal dazu, und hier wird entschieden, was wann spielt.
const TAKT = 24000, STUFEN = { an: 1, leise: .42, aus: 0 }, LAUT = 1;
const MISSION = { 'Asteroidenfeld': 'asteroiden', 'Signale prüfen': 'signale', 'Um den Mond': 'mond', 'Sprungtest': 'sprung', 'Durch den Sturm': 'sturm', 'Versorgungsflug': 'versorgung', 'Sternvermessung': 'vermessung', 'Notruf': 'notruf', 'Lange Reise': 'reise', 'Wurmlochkarte': 'wurmloch', 'Kometenjagd': 'kometen', 'Großes Fernrohr': 'fernrohr', 'Rand der Galaxis': 'galaxis', 'Große Konjunktion': 'konjunktion' };
const BILD = { 'LÖWE': 'loewe', SCHWAN: 'schwan', PEGASUS: 'pegasus', SKORPION: 'skorpion', WALFISCH: 'walfisch', DRACHE: 'drache' };
// Der Lautsprecher sitzt nicht im Ohr, sondern im Rueckkasten hinter Holz und Gitter, einen Meter vor dem Spieler: Hohlraum des Kastens,
// Rueckwuerfe von Glasscheibe, Seitenwaenden und Boden. Beide Ohren hoeren fast dasselbe, die Rueckwuerfe kommen aber leicht verschieden an.
export function gehaeuse(sr, seite) {
  let s = 4711; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, n = sr * .11 | 0, y = new Float32Array(n), W = 2 * Math.PI, ohr = seite ? 1 : -1;
  const stoss = (ms, a, dumpf) => { const o = ms * sr / 1000, c = Math.exp(-W * dumpf / sr); let g = 1 - c; for (let i = Math.ceil(o); i < n && g > 1e-5; i++) { y[i] += a * g * (i === Math.ceil(o) ? 1 - (Math.ceil(o) - o) * .5 : 1); g *= c; } };
  stoss(.05, .8, 5200);                                                                                      // Direkt durch das Gitter
  for (const [ms, a, d] of [[.62, .34, 6500], [1.25, -.2, 4200], [2.1, .24, 3600], [2.9, .16, 3000], [4.3, .2, 2400], [6.1, .13, 2000], [7.9, .12, 1700], [11.5, .08, 1500], [15.2, .06, 1300]]) stoss(ms * (1 + ohr * (.02 + .05 * r())) + .1, a * (.85 + .3 * r()), d);
  for (let k = 0; k < 34; k++) { const f = 125 * Math.pow(11, r()), T = (.035 + .05 * r()) * Math.pow(125 / f, .35), d = 6.9 / (T * sr), g = .0021 * (.4 + r()) * Math.pow(f / 300, .5), p = r() * W + ohr * .5 * r(), o = sr * .0006 | 0; for (let i = o; i < n; i++) y[i] += g * Math.sin(W * f * (i - o) / sr + p) * Math.exp(-d * (i - o)); }
  const c = 1 - Math.exp(-W * 170 / sr); let tief = 0; for (let i = 0; i < n; i++) { tief += (y[i] - tief) * c; y[i] -= .55 * tief; }                             // die kleine Kiste traegt keinen tiefen Bass
  for (let i = 0; i < 400; i++) y[n - 1 - i] *= i / 400; return y;
}
// ein -> Gehaeuse -> Saal (ziel, wie alle Geraeusche) und Tischplatte
export function automat(c, bus, nass, tisch) { const ein = c.createGain(), k = c.createConvolver(), b = c.createBuffer(2, c.sampleRate * .11 | 0, c.sampleRate), saal = c.createGain(), t = c.createGain(); b.copyToChannel(gehaeuse(c.sampleRate, 0), 0); b.copyToChannel(gehaeuse(c.sampleRate, 1), 1); k.normalize = false; k.buffer = b; ein.connect(k); k.connect(bus); saal.gain.value = .5; k.connect(saal); saal.connect(nass); if (tisch) { t.gain.value = .2; ein.connect(t); t.connect(tisch); } return ein; }
export class Musik {
  constructor(speicher = globalThis.localStorage) { this.sp = speicher; this.art = STUFEN[speicher?.sternMusik] === undefined ? 'an' : speicher.sternMusik; this.puffer = new Map(); this.warte = {}; this.kurz = null; this.jetzt = null; this.verlauf = []; this.stimmung = 1; this.einstieg = 0; }
  async lade() { const b = await (await fetch('musik.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true); this.K = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); this.b = b; this.o = 4 + n; for (const n of ['start', 'warten', 'rang1', 'verloren']) await this.hole(n); if (this.c) this.vorholen(); }
  // Auspacken laeuft im Hintergrund; kurze Stuecke bleiben im Speicher, von den Schleifen nur die zuletzt gebrauchten
  hole(n) { const X = this.K?.[n]; if (!X) return Promise.resolve(null); const da = this.puffer.get(n); if (da) { this.puffer.delete(n); this.puffer.set(n, da); return Promise.resolve(da); } return this.warte[n] ??= new (window.OfflineAudioContext ?? window.webkitOfflineAudioContext)(1, 1, TAKT).decodeAudioData(this.b.slice(this.o + X.a, this.o + X.a + X.n)).then(d => { delete this.warte[n]; this.puffer.set(n, d); const S = [...this.puffer.keys()].filter(k => this.K[k].art === 'l' && k !== this.jetzt?.n && k !== this.soll); while (S.length > 5) this.puffer.delete(S.shift()); return d; }); }
  async vorholen() { for (const n in this.K) if (this.K[n].art === 's') await this.hole(n); }
  verbinde(c, bus, nass, tisch) { this.c = c; this.pegel = c.createGain(); this.pegel.gain.value = LAUT * STUFEN[this.art]; this.duck = c.createGain(); this.pegel.connect(this.duck); this.duck.connect(automat(c, bus, nass, tisch)); this.schleifen = c.createGain(); this.schleifen.connect(this.pegel); if (this.K) this.vorholen(); }
  get aktiv() { return this.art !== 'aus' && !!this.K && !!this.c; }
  weiter() { this.stelle({ an: 'leise', leise: 'aus', aus: 'an' }[this.art]); return this.art; }
  stelle(a) { const war = this.art; this.art = a; if (this.sp) this.sp.sternMusik = a; if (!this.c) return; this.pegel.gain.setTargetAtTime(LAUT * STUFEN[a], this.c.currentTime, .06); if (a === 'aus') { this.stopp(.2); this.kurz = null; } else if (war === 'aus') this.soll = undefined; }
  ducken(t) { if (!this.duck) return; const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(.6, t, .004); d.setTargetAtTime(1, t + .09, .1); }
  // Quelle ab Zeit t; Schleifen laufen, bis sie abgeloest werden
  quelle(n, d, t, ziel, ab = 0) { const X = this.K[n], q = this.c.createBufferSource(), v = this.c.createGain(); q.buffer = d; if (X.art === 'l') { q.loop = true; q.loopStart = X.v; q.loopEnd = X.v + X.l; } q.connect(v); v.connect(ziel); q.start(t, X.art === 'l' ? X.v + ab : Math.max(0, X.v - .01)); this.verlauf.push([+t.toFixed(2), n]); if (this.verlauf.length > 60) this.verlauf.shift(); return { n, q, v, t, ab }; }
  stopp(aus = .05, t = this.c.currentTime) { const j = this.jetzt; if (!j) return; if (j.t >= t - .001) { j.v.gain.value = 0; j.q.stop(t); this.jetzt = null; return; } j.v.gain.cancelScheduledValues(t); j.v.gain.setTargetAtTime(0, t, aus / 3); j.q.stop(t + aus * 3); this.jetzt = null; }
  // Kurze Melodie: die Schleife schweigt so lange, denn zwei Melodien zugleich klingen falsch
  spiele(n, rang, t = this.c.currentTime + .02) {
    const X = this.K[n], j = this.c.currentTime; if (!X || (this.kurz && j < this.kurz.ende - .15 && this.kurz.rang > rang)) return false; const d = this.puffer.get(n); if (!d) { this.hole(n); return false; }
    if (this.kurz && j < this.kurz.ende) { this.kurz.v.gain.setTargetAtTime(0, t, .015); this.kurz.q.stop(t + .15); } const k = this.quelle(n, d, t, this.pegel); this.kurz = { ...k, rang, ende: t + X.l }; const g = this.schleifen.gain; g.cancelScheduledValues(j); g.setTargetAtTime(0, t, .02); g.setTargetAtTime(1, t + X.l - .01, .012); this.neuAb = t + X.l; return true;
  }
  // Welche Schleife passt gerade?
  wahl(z) { if (z.vorbei || z.tilt) return null; if (z.k.length > 1) return 'mehr'; if (z.loch) return 'loch'; if (z.raffke) return 'raffke'; if (z.mission) return 'm_' + (MISSION[z.mission] ?? 'asteroiden'); return z.bereit ? 'warten' : 'rang' + z.rang; }
  async wechsle(n, hart) {
    this.soll = n; if (n === null) { this.stopp(.25); return; } const d = this.puffer.get(n) ?? await this.hole(n); if (this.soll !== n || !this.aktiv || !d) return; const jt = this.c.currentTime, laeuft = this.kurz && jt < this.kurz.ende - .03; let t = laeuft ? this.kurz.ende : jt + .02;
    if (!laeuft && !hart && this.jetzt) { const J = this.jetzt, b = this.K[J.n].b, s = (t - J.t) / b; t = J.t + Math.ceil(s) * b; }                                          // auf den naechsten Schlag warten
    this.stopp(.04, t); let ab = 0; if (n.startsWith('rang')) { const L = this.K[n].l / 3; ab = this.einstieg % 2 * L; this.einstieg++; }                           // nicht jedes Mal dieselben ersten Takte
    this.jetzt = this.quelle(n, d, t, this.schleifen, ab); this.schleifen.gain.cancelScheduledValues(jt); if (laeuft) { this.schleifen.gain.setValueAtTime(0, Math.max(jt, this.kurz.t)); this.schleifen.gain.setValueAtTime(1, t); } else this.schleifen.gain.setTargetAtTime(1, jt, .01);
    this.stimmung = n.startsWith('rang') && +n[4] > 6 ? 2 ** (2 / 12) : 1;
  }
  // Einmal je Bild. Gibt zurueck, welche Ereignisse die Musik uebernommen hat; der Rest bleibt bei den Glocken
  bild(z, jetztMs = performance.now()) {
    const n = { rang: z.rang, vorbei: z.vorbei, punkte: z.punkte, bilder: z.bilder.join(), kugel: z.kugel, mission: z.mission, k: z.k.length, bereit: z.bereit, tilt: z.tilt }, a = this.alt; this.alt = n; if (!this.aktiv || !a) return null; const T = new Set(z.toene), klopf = [];
    const neu = (a.vorbei && !n.vorbei) || (!n.vorbei && n.punkte < a.punkte), los = (m, r, t) => this.spiele(m, r, t); let hart = false;
    if (neu) { this.einstieg = 0; this.kurz && (this.kurz.rang = 0); los('start', 8); hart = true; }
    else if (!a.vorbei && n.vorbei) { const best = +(this.sp?.sternBest ?? 0); this.stopp(.5); const t = this.c.currentTime + .75; this.kurz = null; if (los('ende' + a.rang, 9, t) && best > 0 && n.punkte > best) { const X = this.K['ende' + a.rang], d = this.puffer.get('best'); if (d) this.quelle('best', d, t + X.l + .35, this.pegel); } if (this.sp && n.punkte > best) this.sp.sternBest = n.punkte; }
    else if (!n.vorbei) {
      const bild = z.bilder.find(b => !a.bilder.split(',').includes(b)), M = MISSION[a.mission] ?? 'asteroiden';
      if (n.rang > a.rang) { if (los('ruf_rang' + n.rang, 7)) klopf.push([0, 1], [.52, .8], [2.6, 1]); this.hole('rang' + n.rang); }
      else if (a.k < 2 && n.k > 2) { if (los('mehr_ruf', 6)) klopf.push([0, 1], [.86, 1]); }
      else if (T.has('geschafft') && a.mission) los('fertig_' + M, 5);
      else if (bild) los('stern_' + BILD[bild], 5);
      else if (T.has('jackpot') || (T.has('geschafft') && !a.mission)) { if (los('jackpot', 5)) klopf.push([0, 1], [.95, 1]); }
      else if (n.mission && n.mission !== a.mission) los('ruf_' + (MISSION[n.mission] ?? 'asteroiden'), 4);
      else if (T.has('verloren') && n.kugel !== a.kugel) los('verloren', 6);
      else if (T.has('verloren') && a.mission && !n.mission) los('leer', 4);
      hart = a.bereit && !n.bereit;                                                                       // Abschuss: die Spannung loest sich sofort
    }
    // Kurze Zwischenzustaende (nachgelegte Kugel) loesen keinen Wechsel aus
    const w = this.wahl(z); if (w !== this.kandidat) { this.kandidat = w; this.seit = jetztMs; } const eilt = hart || w === null || (this.kurz && this.c.currentTime < this.kurz.ende); if (w !== this.soll && (eilt || jetztMs - this.seit > 220)) this.wechsle(w, hart);
    // Der Tank geht zu Ende: die Musik zieht an, wie bei einem Band, das schneller laeuft
    const j = this.jetzt; if (j) { const r = j.n.startsWith('m_') && z.mission ? z.tank <= 10 ? 1.12 : z.tank <= 20 ? 1.06 : 1 : 1; if (j.r !== undefined ? j.r !== r : r !== 1) { j.q.playbackRate.setTargetAtTime(r, this.c.currentTime, .12); } j.r = r; }
    return { klopf };
  }
}
