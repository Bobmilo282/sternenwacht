// Ton der Sternenwacht: Klaenge nach Ort und Wucht, Kugelrollen nach Tempo und Lage, Raum = grosser Kneipensaal
import { SR, Rollen, ausgang } from './klanglabor/klang.js';
import { Tisch } from './klanglabor/tisch.js';
import { Musik } from './musik.js';
import { Strom } from './klanglabor/strom.js';
const AUF = 1.5, AB = 1.3;
const LAUT = { rasselA1: .18, rasselA2: .39, rasselA3: .57, rasselB1: .18, rasselB2: .39, rasselB3: .57, loewe: 0.6, schwan: 0.5, pegasus: 0.5, skorpion: 0.75, walfisch: 0.45, treffer: 0.8, arm: .6, rad: .75, klappe: .8, stempel: .85, stempelab: .7, fallziel: .8, bank: 0.85, zufuhr: 0.75, start: 1, ende: .85, ruck: 0.75, tilt: 0.65, kuppel: .5, taste: .45, pilz: 1, krater: .95, schleuder: 1.2, rueckstoss: 1.1, auswurf: 1, ausstoss: 1.15, fall: 1, abschuss: 1.05, spannen: 1.1, licht: .6, ziel: .75, mission: .7, geschafft: .75, rang: .85, jackpot: .85, klopfer: .95, verloren: .9, wurmloch: 0.75, tor: 0.6, rampe: .8, planet: 0.7, schild: .8, schnuppe: 1.1, meteor: .85, raffke: .7, drache: 0.45, gummi: .4, metall: .4, kugeln: .6, tock: .7, klick: .55, dreh: .6, wumm: .6 };
const SCHWER = new Set(['treffer', 'bank', 'stempel', 'ruck', 'tilt', 'loewe', 'skorpion', 'aufL', 'aufR', 'abL', 'abR', 'pilz', 'krater', 'schleuder', 'rueckstoss', 'auswurf', 'ausstoss', 'fall', 'wurmloch', 'planet', 'abschuss', 'klopfer', 'wumm', 'meteor']);
const REGEL = new Set(['licht', 'ziel', 'mission', 'geschafft', 'rang', 'jackpot', 'raffke', 'schnuppe', 'verloren', 'tor', 'rampe', 'wurmloch', 'planet', 'rueckstoss', 'schild']);
// Glockenspiel der Tischmechanik: mit Musik uebernimmt sie diese Stellen; einzelne Glocken stimmen sich auf die Tonart ein
const GLOCKENFOLGE = new Set(['mission', 'geschafft', 'rang', 'jackpot']), GESTIMMT = new Set(['licht', 'ziel', 'rampe']);
const EREIGNIS = { pilz: 'pilz', krater: 'krater', schleuder: 'schleuder', abschuss: 'abschuss', planetFrei: 'ausstoss', meteor: 'meteor', gasse: 'klick', mondgasse: 'klick', bahnLinks: 'klick', bahnRechts: 'klick', stern: 'klick' };
const STERNE = { DRACHE: ['drache', 5], 'LÖWE': ['loewe', 2.6], SCHWAN: ['schwan', 2.4], PEGASUS: ['pegasus', 7], SKORPION: ['skorpion', 6.6], WALFISCH: ['walfisch', 4.6] };
export class Ton {
  constructor() { this.musik = new Musik(); this.vorrat = {}; this.zuletzt = {}; this.flip = {}; this.halten = {}; this.zahl = {}; this.lade().catch(e => { this.fehler = e.message; }); }
  // klaenge.bin: vorgerechnete Klaenge (klaenge_packen.mjs), verlustfrei als FLAC; Flipper und Hall zuerst
  async lade() {
    const b = await (await fetch('klaenge.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true), K = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, C = window.OfflineAudioContext ?? window.webkitOfflineAudioContext, c = new C(1, 1, SR);
    const hole = async name => { const [a, l, g, L] = K[name], d = (await c.decodeAudioData(b.slice(o + a, o + a + l))).getChannelData(0), V = []; let p = 0; for (const m of L) { const f = d.slice(p, p + m); for (let i = 0; i < m; i++) f[i] *= g; V.push(f); p += m; } if (name === 'hall') { this.hall = V; this.raum(); } else this.vorrat[name] = V; };
    const namen = Object.keys(K), erst = ['hall', 'aufL', 'aufR', 'abL', 'abR', 'start', 'zufuhr', 'spannen', 'abschuss']; for (const n of erst) await hole(n); await Promise.all([0, 1, 2].map(async w => { for (const [i, n] of namen.filter(n => !erst.includes(n)).entries()) if (i % 3 === w) await hole(n); })); this.fertig = true; this.musik.lade().catch(e => { this.musikfehler = e.message; });
  }
  raum() { if (!this.faltung || !this.hall || this.faltung.buffer) return; const [a, d] = this.hall, ir = this.c.createBuffer(2, a.length, SR); ir.copyToChannel(a, 0); ir.copyToChannel(d, 1); this.faltung.buffer = ir; }
  wecken() {
    if (this.c) { if (this.c.state !== 'running' && !this.angehalten) this.c.resume(); return; } const c = this.c = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
    this.pegel = .5; this.aus = ausgang(c, this.pegel);
    const h = this.faltung = c.createConvolver(); h.normalize = false; this.raum(); h.connect(this.aus);
    const nass = c.createGain(); nass.gain.value = .62; nass.connect(h); this.bus = c.createGain(); this.bus.connect(this.aus); this.bus.connect(nass); this.leise = c.createGain(); this.leise.connect(this.bus); this.rassel = c.createGain(); this.rassel.connect(this.aus.roh); this.rassel.connect(nass); this.schlaege = c.createGain(); this.schlaege.connect(this.bus); this.tisch = new Tisch(c, this.bus, (n, pan, g, t) => this.spiele(n, 5 + pan * 9, g, t)); this.schlaege.connect(this.tisch.ein); const mit = c.createGain(); mit.gain.value = .5; this.leise.connect(mit); mit.connect(this.tisch.ein); this.musik.verbinde(c, this.bus, nass, this.tisch.ein); this.rollen = [];                                   // Direktschall behaelt seine Seite, der Hall kommt aus dem Saal
    fetch('./klanglabor/rollen.json').then(r => r.json()).then(R => { const g = c.createGain(); g.gain.value = 1.5; g.connect(this.leise); for (let i = 0; i < 3; i++) setTimeout(() => this.rollen.push(new Rollen(c, g, R, 1, i + 1)), i * 400); });
  }
  halt(ja) { this.angehalten = ja; if (this.c) ja ? this.c.suspend() : this.c.resume(); }
  stumm(ja) { this.aus?.gain.setTargetAtTime(ja ? 0 : this.pegel, this.c.currentTime, .02); this.aus?.roh.gain.setTargetAtTime(ja ? 0 : .5, this.c.currentTime, .02); }
  // x in Metern quer (0..10), g Staerke
  spiele(n, x = 5, g = 1, t = 0, tempo = 1) {
    const V = this.vorrat[n], c = this.c; if (!c || !V?.length) return null; const i = this.zahl[n] = ((this.zahl[n] ?? Math.random() * 9 | 0) + 1 + (V.length > 3 ? Math.random() * 2 | 0 : 0)) % V.length; let d = V[i];
    if (!(d instanceof AudioBuffer)) { const b = c.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); d = V[i] = b; }
    const q = c.createBufferSource(), v = c.createGain(), p = c.createStereoPanner(); q.buffer = d; q.playbackRate.value = tempo * (GESTIMMT.has(n) ? this.musik.stimmung : 1); v.gain.value = g * (LAUT[n] ?? 1); p.pan.value = Math.max(-1, Math.min(1, (x - 5) / 5)) * .55; q.connect(v); v.connect(p); p.connect(n.startsWith('rassel') ? this.rassel : SCHWER.has(n) ? this.schlaege : this.leise); this.tisch.antwort(n, g / (n[0] === 'a' && 'LR'.includes(n.at(-1)) ? 1.4 : 1), x, t + (n === 'gummi' || n === 'metall' || n === 'fall' ? 0 : .01)); if (SCHWER.has(n) && g > .5) this.ducken(c.currentTime + t); q.start(c.currentTime + t); this.gespielt = (this.gespielt ?? 0) + 1; return { q, v };
  }
  // Ein schwerer Schlag verdeckt kurz alles andere, wie im Ohr neben dem echten Automaten
  ducken(t) { const d = this.leise.gain; d.cancelScheduledValues(t); d.setTargetAtTime(.38, t, .003); d.setTargetAtTime(1, t + .07, .07); this.musik.ducken(t); }
  einmal(n, sperre, ...r) { const t = this.c.currentTime; if (t - (this.zuletzt[n] ?? -9) < sperre) return; this.zuletzt[n] = t; this.spiele(n, ...r); }
  bild(z, dt, zug) {
    if (!this.c || this.c.state !== 'running') return;
    if (this.strom) this.strom.bild(this.hell ?? 0, z, dt); else if (this.fertig) this.strom = new Strom(this.c, this.leise, this.vorrat);   // Trafo, Lampen, Wackelkontakte
    if (this.geschaltet) { const b = this.geschaltet === 2; this.einmal(b ? 'schrittwerk' : 'relais', .09, 3.5 + 3 * Math.random(), (b ? .10 : .13) * (.6 + .7 * Math.random()), .02 * Math.random(), .9 + .2 * Math.random()); this.geschaltet = 0; }   // 2 = Blinkgeber
    { const k = z.mission ? Math.round(z.tank / 2.5) : 0; if (this.tankstand != null && k !== this.tankstand && Math.random() > .06) this.einmal('schrittwerk', .05, 4.7, .16 * (.6 + .7 * Math.random()), 0, .9 + .2 * Math.random()); this.tankstand = k; }
    if (z.er.some(e => ['pilz', 'krater', 'schleuder'].includes(e[0]))) this.strom?.last(z.er.some(e => e[0] === 'schleuder') ? 1 : .7);
    for (const [n, [w, da]] of Object.entries(z.f)) {                                                        // Flipper: Anzug beim Losschlagen, Rueckfall beim Aufsetzen
      const auf = Math.abs(w) > .03, S = n.endsWith('R') ? 'R' : 'L', x = S === 'L' ? 3.3 : 6.7, f = this.flip[n] ??= { auf: false }; if (!da) { f.auf = auf; continue; }
      const klein = !['UL', 'UR', 'FL', 'FR', 'L', 'R'].includes(n); if (auf && !f.auf) { const schwach = Math.random() < .07 ? .6 : 1; this.spiele('auf' + S, x, AUF * schwach * (klein ? .45 : 1), 0, klein ? 1.18 : 1); if (Math.random() < .5) this.spiele('glas', x, .02 + .06 * Math.random(), .012); if (!klein) { f.b = this.brumm(x); this.strom?.last(.8); } }
      if (!auf && f.auf) { this.spiele('ab' + S, x, AB * (klein ? .4 : 1), 0, klein ? 1.18 : 1); if (Math.random() < .3) this.spiele('ab' + S, x, AB * .22, .05 + .03 * Math.random()); if (f.b) { f.b.v.gain.setTargetAtTime(0, this.c.currentTime, .01); f.b.q.stop(this.c.currentTime + .1); f.b = null; } } f.auf = auf;
    }
    for (const [art, w, x, y] of z.st) { const g = Math.min(1.15, Math.pow(w / 1700, 1.25)); if (g < .06) continue; const m = x / 100; if (g > .85) this.einmal("wumm", .12, m, (g - .6) * 1.2, 0, .92 + .16 * Math.random());
      if (art === 'bande') { const rand = x < 75 || x > 880 || y < 190; this.einmal(rand ? 'metall' : 'gummi', .035, m, g, 0, .94 + .12 * Math.random()); } else if (art === 'kugeln') this.einmal('kugeln', .03, m, Math.min(1, g * 1.6)); else if (art === 'gummi') this.einmal('gummi', .03, m, g * .9); else if (['ziel', 'funk', 'sos', 'tank'].includes(art)) this.einmal('tock', .03, m, .35 + g); else this.einmal('gummi', .03, m, g * .7); }
    for (const [n, nr, x, , v] of z.er) { if (n === 'drehtor') for (let k = 0, t = 0; k < Math.min(12, nr * 1.4); k++) { this.spiele('dreh', x / 100, .8 - k * .045, t); t += .035 + .012 * k; } else if (EREIGNIS[n]) this.einmal(EREIGNIS[n], .03, x / 100, 1); }
    // Kugel verlaesst ein Loch: genau dann schiesst der Magnet; kommt sie vom Draht oder von der oberen Ebene, faellt sie auf die Platte
    z.k.forEach(([x, , , l], i) => { const a = this.lagen?.[i]; if (a === 4 && l > 0 && l < 4) this.spiele('ausstoss', x / 100, 1); else if ((a === 3 || a === 2) && l === 1) this.einmal('fall', .1, x / 100, 1); }); this.lagen = z.k.map(k => k[3]);
    const mu = this.musik.bild(z); for (const [t, g] of mu?.klopf ?? []) this.spiele('klopfer', 5, g, t);
    this.teile(z, !!mu); const da = new Set(z.toene.filter(n => REGEL.has(n) && !(mu && GLOCKENFOLGE.has(n)) && !(n === 'raffke' && z.er.some(e => e[0] === 'raffke')))), gross = ['rang', 'jackpot', 'geschafft', 'mission'].find(n => da.has(n)); for (const n of da) { if (gross && (n === 'licht' || n === 'ziel' || (['mission', 'geschafft', 'jackpot', 'rang'].includes(n) && n !== gross))) continue; this.einmal(n, .12, z.k[0] ? z.k[0][0] / 100 : 5); }
    if (zug > .02 && !this.spannt) this.feder = this.spiele('spannen', 9); if (zug < .01 && this.spannt) this.feder?.v.gain.setTargetAtTime(0, this.c.currentTime, .01); this.spannt = zug > .02;
    this.rollen.forEach((r, i) => { const k = z.k[i]; if (!k) return r.setze(0, null); const [x, , , lage, v] = k; r.setze(v * .0008, lage === 4 ? null : lage === 3 ? 'draht' : 'holz', (x / 100 - 5) / 5); });
  }
  stern(n, runde = 0) { const [k, x] = STERNE[n]; this.spiele(k, x, [1, .75, .55][runde] ?? .5); }
  // Bewegliche Teile: hoerbar, sobald sich im Tisch etwas veraendert
  teile(z, musik = false) {
    const n = { rang: z.rang, loch: z.loch, meteor: z.meteor != null, raffke: !!z.raffke, schild: z.schildOben, funk: z.funkOben.join(), bereit: z.bereit, vorbei: z.vorbei, tilt: z.tilt, ruettel: z.ruettel, ziel: z.ziel, punkte: z.punkte, klein: Object.entries(z.f).filter(([, f]) => f[1]).length }, a = this.alt; this.alt = n; if (!a) return;
    const neu = (a.vorbei && !n.vorbei) || n.punkte < a.punkte; if (neu) this.spiele('start', 5); else if (!a.vorbei && n.vorbei && !musik) this.spiele('ende', 5);
    if (a.rang !== n.rang || a.loch !== n.loch) this.einmal('rad', .5, 5); if (a.meteor !== n.meteor && !z.er.some(e => e[0] === 'meteor')) this.spiele('klappe', 5, n.meteor ? 1 : .7); if (a.raffke !== n.raffke) this.spiele('arm', 7);
    if (a.schild !== n.schild) this.spiele(n.schild ? 'stempel' : 'stempelab', 5); if (n.klein !== a.klein) this.spiele(n.klein > a.klein ? 'stempel' : 'stempelab', 5, 1, .03, .9);
    if (a.funk !== n.funk) { const v = a.funk.split(','), h = n.funk.split(','); if (h.some((q, i) => q === 'true' && v[i] === 'false')) this.spiele('bank', 5); else h.forEach((q, i) => { if (q !== v[i]) this.spiele('fallziel', 5, 1); }); }
    if (!a.bereit && n.bereit) this.spiele('zufuhr', 8.8, 1, neu ? 1.7 : 0); if (n.ruettel > a.ruettel + .5) this.spiele('ruck', 5); if (!a.tilt && n.tilt) this.spiele('tilt', 5); if (this.haelt && !z.halt) this.spiele('ausstoss', 6.2, .6); if (!this.haelt && z.halt) this.spiele('stempel', 6.2, .7); this.haelt = z.halt; if (a.ziel !== n.ziel) this.einmal('kuppel', 1, 5);
  }
  brumm(x) { const b = this.spiele('brumm', x, 0); if (b) { b.q.loop = true; b.v.gain.setTargetAtTime(.011, this.c.currentTime + .03, .03); } return b; }
}
