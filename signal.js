// Das Ziel leuchtet selbst: jedes mit seinen eigenen Bauteilen, seiner Farbe und seinem Rhythmus. Es ist immer nur eines aktiv, die anderen glimmen.
// Dazu die Leuchtanzeige unter den Flippern in der Farbe des Ziels.
import * as THREE from 'three';
export const FARBE = { tor: 0x59e7ff, pilz: 0x6fb8ff, stern: 0xffdc8a, rampe: 0xffce30, bahnLinks: 0xffa63a, funk: 0xff8a30, ziel: 0xffe03a, wurmloch: 0xff5a48, raffke: 0xff5a48 };
const SCHEIN = { tor: [180, 890], pilz: [370, 490], stern: [468, 880], rampe: [620, 900], bahnLinks: [80, 780], funk: [840, 1216], ziel: [732, 965], wurmloch: [318, 830] };
// Welle 0..1 an der Stelle p (0..1) eines Laufs: kurz hell, dann sanft aus
const lauf = (t, p, scharf = 2) => Math.pow(.5 + .5 * Math.cos((t - p) * 2 * Math.PI), scharf);
export class Signal {
  constructor(szene, teil) {
    this.zeit = 0; this.gruppen = {}; const G = this.gruppen;
    // Teile aus einem nach Farbe zusammengefassten Netz nach Ort herausloesen
    const loese = (name, x0, x1, z0, z1) => {
      const o = teil(name), g = o.geometry, p = g.attributes.position, ix = g.index, v = new THREE.Vector3(), m = new THREE.Vector3(), drin = [], rest = [];
      for (let i = 0; i < ix.count; i += 3) { const d = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; m.set(0, 0, 0); for (const k of d) m.add(v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld)); m.divideScalar(3); (m.x > x0 && m.x < x1 && m.z > z0 && m.z < z1 ? drin : rest).push(...d); }
      if (!drin.length) console.warn('Signal: nichts gefunden', name, x0, z0);
      g.setIndex(rest); const h = g.clone(); h.setIndex(drin); const n = new THREE.Mesh(h, o.material.clone()); o.parent.add(n); n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); return n.material;
    };
    const eigen = (name, farbe) => { const o = teil(name); o.material = o.material.clone(); if (farbe) o.material.emissive = new THREE.Color(farbe); return o.material; };
    // m = Material, ruhe = Glimmen, hell = Spitze, w = Welle
    const dazu = (n, m, ruhe, hell, w) => (G[n] ??= { s: 0, l: [] }).l.push({ m, ruhe, hell, w });
    [[8.75, 8.93], [8.42, 8.6], [8.09, 8.27]].forEach(([a, b], i) => dazu('rampe', loese('Fest__Licht_gelb', 5.9, 6.5, a - .1, b + .1), .3, 4, t => .3 + .7 * lauf(t * 1.3, i / 3.6, 2)));
    dazu('tor', loese('Fest__Licht_tuerkis', 1.2, 2.4, 8.4, 8.6), .35, 3.6, t => .45 + .55 * lauf(t * .75, 0, 1));
    const F = [[4.68, 7.145], [4.98, 7.225], [5.2, 7.45], [5.285, 7.75], [5.2, 8.05], [4.98, 8.275], [4.68, 8.355], [4.38, 8.275], [4.16, 8.05], [4.075, 7.75], [4.16, 7.45], [4.38, 7.225]];
    F.forEach(([x, y], i) => dazu('stern', loese(i % 3 ? 'Fest__Licht_gelb' : 'Fest__Licht_tuerkis', x - .09, x + .09, y - .09, y + .09), .4, 4.2, t => .25 + .75 * lauf(t * .55, i / 6, 2)));
    dazu('stern', eigen('Teil_Warte_Kuppel', 0xb48cff), 0, .55, t => .7 + .3 * lauf(t * .55, 0, 1));
    [0, 1, 2].forEach(i => { dazu('ziel', eigen(`Teil_Ziel_${i}_Gelb`, 0xffc414), 0, 1.5, (t, z) => z.ziele[i] ? 0 : .45 + .55 * lauf(t * 1.1, i / 3, 2)); });
    [0, 1, 2, 3].forEach(i => { dazu('funk', eigen('FunkZiel_' + i, 0xff7a1c), 0, 1.6, (t, z) => z.funkOben[i] ? .45 + .55 * lauf(t * 1.1, i / 4, 2) : 0); });
    [['Fest__Licht_rot', 2.8, 3.6, 7.6, 8.4], ['Fest__Licht_gelb', .15, .4, 9, 9.9], ['Fest__Licht_gruen', 6.4, 7.1, 5.8, 6.5]].forEach(a => dazu('wurmloch', loese(...a), .35, 5, t => .45 + .55 * lauf(t * 1.1, 0, 1)));
    [['0_Kappe_blau', 0x2f86ff], ['1_Kappe_blau', 0x2f86ff], ['2_Kappe_gelb', 0xffb81c]].forEach(([n, f], i) => dazu('pilz', eigen('Teil_Kappe_' + n, f), 0, .95, t => .35 + .65 * lauf(t * .9, i / 3, 2)));
    dazu('bahnLinks', eigen('Teil_Drehtor_Gelb', 0xffa020), 0, 1.5, t => .3 + .7 * lauf(t * 1.3, .75, 2));
    // Drei eingelassene Winkel in der Bahn, wie auf der Rampe
    const f = new THREE.Shape(); [[-.2, .13], [0, -.05], [.2, .13], [.2, .27], [0, .09], [-.2, .27]].forEach(([x, y], i) => i ? f.lineTo(x, -y) : f.moveTo(x, -y)); const fg = new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2);
    [8.55, 8.1, 7.65].forEach((y, i) => { const m = new THREE.MeshStandardMaterial({ color: 0x6b4312, emissive: 0xffa020, roughness: .35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), o = new THREE.Mesh(fg, m); o.position.set(.75, .012, y); szene.add(o); dazu('bahnLinks', m, .06, 3.4, t => .35 + .65 * lauf(t * 1.3, i / 3.6, 2)); });
    dazu('raffke', eigen('Teil_Kipp_Zielscheibe'), .5, 3.4, t => .4 + .6 * lauf(t * 1.6, 0, 1));
    this.schein = new THREE.PointLight(0xffffff, 0, 3, 1.8); szene.add(this.schein); this.hell = 0;
  }
  // name = Schuss, da = aktiv, z = Zustand, pilze = Lichter der drei grossen Pilze
  bild(dt, name, da, z, pilze) {
    this.zeit += dt; const t = this.zeit, sanft = Math.min(1, dt * 5);
    for (const [n, g] of Object.entries(this.gruppen)) { g.s += ((da && n === name ? 1 : 0) - g.s) * sanft; for (const l of g.l) l.m.emissiveIntensity = l.ruhe * (1 - g.s) + l.hell * l.w(t, z) * g.s; }
    this.pilz = (this.pilz ?? 0) + ((da && name === 'pilz' ? 1 : 0) - (this.pilz ?? 0)) * sanft;
    pilze.forEach((q, i) => { if (q.licht) q.licht.emissiveIntensity = q.licht.emissiveIntensity * (da ? .6 + .4 * this.pilz : 1) + q.hell * 2.8 * this.pilz * (.4 + .6 * lauf(t * .9, i / 3, 2)); });
    // Lampe im Boden vor dem Ziel und ein leiser Widerschein in der Farbe des Ziels
    this.takt = .45 + .55 * lauf(t * .9, 0, 1); const o = name === 'raffke' ? z.raffke : SCHEIN[name];
    if (name !== this.name) { this.hell -= Math.min(this.hell, dt * 14); if (this.hell <= 0) this.name = name; } else this.hell += ((da ? 4.5 : 0) - this.hell) * sanft;
    if (this.name === name && o) { this.schein.color.set(FARBE[name]); this.schein.position.set(o[0] / 100, .7, o[1] / 100); } this.schein.intensity = this.hell * this.takt;
  }
}
// ---------- Leuchtanzeige unter den Flippern
export class Tafel {
  constructor(szene) {
    const c = this.c = document.createElement('canvas'); c.width = 1408; c.height = 144; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8;
    // Liegt unterhalb des V-foermigen Auslaufs (der reicht bis z = 19.62)
    const g = new THREE.Group(), kasten = new THREE.Mesh(new THREE.BoxGeometry(7.8, .8, .1), new THREE.MeshStandardMaterial({ color: 0x15171f, roughness: .45, metalness: .5 })), bild = new THREE.Mesh(new THREE.PlaneGeometry(7.54, .771), new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false })); bild.position.z = .055; g.add(kasten, bild); g.position.set(4.62, .9, 20.16); g.rotation.x = -1.48; szene.add(g); this.g = g; this.alt = ''; this.jetzt = { text: '', zahl: 0, farbe: '#fff', tank: -1 };
  }
  bild(z, zeit) {
    const [wort, zahl] = z.anzeige, blink = Math.sin(zeit * 9) > 0, tank = z.mission ? Math.max(0, Math.min(20, Math.ceil(z.tank / 5))) : -1; let text, zahlDa = 0, farbe = '#' + FARBE[z.anzeige[0] === 'RAFFKE' ? 'raffke' : z.ziel].toString(16).padStart(6, '0');
    if (z.vorbei) { text = z.punkte ? 'SPIEL VORBEI' : 'STERNENWACHT'; farbe = '#ffcf5a'; if (Math.floor(zeit / 2.5) % 2) text = this.hinweis; } else if (z.meldung) { text = z.meldung.toUpperCase(); farbe = '#f3ecd8'; } else if (z.bereit) { text = this.abschuss; farbe = '#f3ecd8'; } else { text = wort; zahlDa = zahl; }
    const rot = tank >= 0 && z.tank < 15 && blink, k = [text, zahlDa, farbe, tank, rot].join('|'); this.jetzt = { text, zahl: zahlDa, farbe, tank }; if (k === this.alt) return; this.alt = k;
    const c = this.c.getContext('2d'), B = this.c.width, H = this.c.height; c.fillStyle = '#04060b'; c.fillRect(0, 0, B, H); const hoch = tank >= 0 ? 116 : H, frei = B - 70 - (zahlDa ? 210 : 0); let p = tank >= 0 ? 116 : 128; c.textBaseline = 'middle'; c.font = `800 ${p}px "Segoe UI",Arial,sans-serif`; const w = c.measureText(text).width; if (w > frei) { p = p * frei / w | 0; c.font = `800 ${p}px "Segoe UI",Arial,sans-serif`; }
    c.shadowColor = farbe; c.shadowBlur = 16; c.fillStyle = farbe; c.textAlign = 'center'; c.fillText(text, zahlDa ? 35 + frei / 2 : B / 2, hoch / 2 + 4);
    if (zahlDa) { c.font = '800 118px "Segoe UI",Arial,sans-serif'; c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.fillText(zahlDa, B - 130, hoch / 2 + 4); } c.shadowBlur = 0;
    if (tank >= 0) for (let i = 0; i < 20; i++) { c.fillStyle = i < tank ? (rot ? '#ff4a30' : z.tank < 15 ? '#8a2418' : '#ffb52e') : '#1b2134'; c.fillRect(40 + i * 66.6, 122, 56, 15); }
    c.fillStyle = '#04060b38'; for (let i = 0; i < B; i += 5) c.fillRect(i, 0, 1, H); for (let i = 0; i < H; i += 5) c.fillRect(0, i, B, 1); this.t.needsUpdate = true;
  }
}
