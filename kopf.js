// Kopfteil des Automaten: Glasbild mit einzelnen Lampen, Zahlenrollen, Bestenliste auf der Karte, Drehleuchte. Kasten und Licht kommen fertig gebacken aus Blender
// (entwuerfe/tisch3d/kopf_export.py), hier bewegt sich alles, was sich am echten Geraet bewegt.
import * as THREE from 'three';
const R = Math.random, Z = (a, b) => a + (b - a) * R(), klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), glatt = v => v * v * v * (v * (6 * v - 15) + 10);
const HOLEN = .055, HALTEN = .015, ZIEHEN = .055, TAKT = .14, N = 7;       // Zugmagnet, Klinke, Feder: Zeiten wie in kopfteil/mechanik.py
export const BILDER = ['glas', 'lampen', 'ziffern', 'rau', 'karte', 'kartenlicht', 'schrift', 'kasten'], ZEICHEN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ '];

// ---------- Zaehlwerk: jede Rolle hat Magnet, Klinke und Sperrrad; faellt eine Rolle auf 0, schaltet sie die naechste weiter
export class Zaehlwerk {
  constructor() { this.r = [...Array(N)].map(() => ({ z: 0, offen: 0, t: -1, null: false, f: Z(.93, 1.08), aus: 9 })); this.puls = () => {}; }
  dazu(p) { String(Math.max(0, Math.round(p))).slice(-N).padStart(N, '0').split('').forEach((c, i) => { this.r[i].offen += +c; }); }
  nullen() { for (const r of this.r) { r.offen = 0; r.null = true; } }
  setze(p) { String(Math.round(p)).slice(-N).padStart(N, '0').split('').forEach((c, i) => Object.assign(this.r[i], { z: +c, offen: 0, t: -1, null: false, aus: 9 })); }
  get ruhig() { return this.r.every(r => r.t < 0 && !r.offen && !(r.null && r.z)); }
  get wert() { return +this.r.map(r => r.z).join(''); }
  schritt(dt) {
    for (let i = N - 1; i >= 0; i--) {
      const r = this.r[i], v = dt * r.f; r.aus += dt;
      if (r.t >= 0) {
        const vor = r.t; r.t += v;
        if (vor < HOLEN + HALTEN + ZIEHEN && r.t >= HOLEN + HALTEN + ZIEHEN) { r.z = (r.z + 1) % 10; r.aus = 0; if (!r.z && i && !r.null) this.r[i - 1].offen++; }
        if (r.t >= TAKT) r.t = -1;
      }
      if (r.null && !r.z && r.t < 0) r.null = false;
      if (r.t < 0 && (r.offen > 0 || r.null)) { if (!r.null) r.offen--; r.t = 0; r.f = Z(.93, 1.08); this.puls(i); }      // kein Magnet zieht genau wie der andere
    }
  }
  weg(i) { const r = this.r[i], d = r.t; if (d >= HOLEN + HALTEN && d < HOLEN + HALTEN + ZIEHEN) return r.z + Math.pow((d - HOLEN - HALTEN) / ZIEHEN, 1.6); return r.z + (r.aus < .09 ? .035 * Math.exp(-r.aus * 45) * Math.sin(r.aus * 150) : 0); }
}

// ---------- Bestenliste: fuenf Plaetze, nur auf diesem Geraet gespeichert
const START = [['RAF', 1250000, 4], ['ADA', 900000, 3], ['TOM', 600000, 2], ['LUZ', 350000, 2], ['KAI', 150000, 1]];      // erfundene Eintraege, Punkte an 357 selbst gespielten Partien ausgerichtet
export class Liste {
  constructor() { try { const l = JSON.parse(localStorage.sternListe); if (Array.isArray(l) && l.length === 5 && l.every(e => typeof e[0] === 'string' && e[1] >= 0 && e[2] >= 1 && e[2] <= 9)) this.l = l; } catch { /* noch keine Liste */ } this.l ??= START.map(e => [...e]); }
  platz(p) { return p > 0 ? this.l.findIndex(e => p > e[1]) : -1; }
  rein(i, e) { this.l.splice(i, 0, e); this.l.length = 5; }
  merke() { try { localStorage.sternListe = JSON.stringify(this.l); } catch { /* kein Speicher */ } }
}

export class Kopf {
  constructor(szene, glb, D, T, ton) {
    this.D = D; this.T = T; this.ton = ton; const o = this.o = new THREE.Group(), k = this.k = new THREE.Group(); o.add(k); szene.add(o);
    k.position.set(D.ort[0], D.ort[2], -D.ort[1]); k.rotation.x = D.kipp; k.updateMatrixWorld(true); const zurueck = k.matrixWorld.clone().invert(), teil = n => glb.scene.getObjectByName(n);
    for (const [n, t] of Object.entries(T)) { t.anisotropy = 8; if (n !== 'rau') t.colorSpace = THREE.SRGBColorSpace; }
    const basis = (map, m = {}) => new THREE.MeshBasicMaterial({ map, ...m }), dazu = (g, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); k.add(q); return q; };
    // Kasten: glTF zaehlt die Bildhoehe von oben
    T.kasten.flipY = false; T.kasten.needsUpdate = true; const eigen = (n, m) => { const g = teil(n).geometry; teil(n).updateMatrixWorld(true); g.applyMatrix4(teil(n).matrixWorld).applyMatrix4(zurueck); return dazu(g, m); };
    this.kasten = eigen('Kasten', basis(T.kasten));
    // Glasbild in Bildpunkten des Drucks -> Ort
    const eh = (D.gx1 - D.gx0) / D.breite, gx = p => D.gx0 + p * eh, gy = p => D.gz1 - p * eh, tafel = (x0, x1, y0, y1, z, m, ord) => { const q = dazu(new THREE.PlaneGeometry(x1 - x0, y1 - y0), m, (x0 + x1) / 2, (y0 + y1) / 2, z); q.renderOrder = ord; return q; };
    this.glas = tafel(D.gx0, D.gx1, D.gz0, D.gz1, -.1, basis(T.glas, { transparent: true, depthWrite: false }), 11);
    // Mond: eine Lampe faehrt an einem Arm hinter dem Druck einmal ueber den Planeten und leuchtet durch
    this.mond = tafel(D.gx0, D.gx1, D.gz0, D.gz1, -.097, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: T.glas }, m: { value: new THREE.Vector3() }, s: { value: new THREE.Vector2(D.breite, D.hoehe) } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec3 m;uniform vec2 s;varying vec2 u;void main(){vec4 c=texture2D(t,u);float d=distance(vec2(u.x,1.-u.y)*s,m.xy);float k=smoothstep(92.,74.,d)*(.75+.25*exp(-d*d/1800.))+.22*exp(-d*d/26000.);gl_FragColor=vec4((c.rgb*1.5+vec3(.5,.48,.4))*k*m.z*c.a,1.);}' }), 12); this.mond.visible = false; this.mondZeit = -1;
    // Lampen
    this.lampen = {}; const [bb, bh] = D.bogen;
    Object.entries(D.lampen).forEach(([n, [x, y, b, h]], i) => { const f = D.felder[n], q = tafel(gx(f[0]), gx(f[2]), gy(f[3]), gy(f[1]), -.095 + .0004 * i, basis(T.lampen, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 13), uv = q.geometry.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, (x + uv.getX(j) * b) / bb, 1 - (y + (1 - uv.getY(j)) * h) / bh); this.lampen[n] = { q, h: 0, soll: 0 }; });
    // Rollen hinter dem Fenster, darueber der Schatten von Ober- und Unterkante
    T.ziffern.wrapT = THREE.RepeatWrapping; const rm = this.rollenM = basis(T.ziffern); this.rollen = D.rollen.map(([a, b]) => {
      const p = [], u = [], ix = [], S = 60; for (let j = 0; j <= S; j++) { const w = 2 * Math.PI * j / S; for (const [s, x] of [[0, a], [1, b]]) { p.push(x, D.rr * Math.sin(w), D.rr * Math.cos(w)); u.push(s, j / S); } if (j < S) ix.push(2 * j, 2 * j + 1, 2 * j + 3, 2 * j, 2 * j + 3, 2 * j + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return dazu(g, rm, 0, D.zr, -D.yr); });
    tafel(D.hx0, D.hx1, D.hz0, D.hz1, -.95, new THREE.MeshBasicMaterial({ color: 0x0b0806 }), 0);
    { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), v = x.createLinearGradient(0, 0, 0, 64); [[0, .72], [.2, .25], [.42, 0], [.62, 0], [.84, .3], [1, .75]].forEach(([s, a]) => v.addColorStop(s, `rgba(14,8,4,${a})`)); x.fillStyle = v; x.fillRect(0, 0, 4, 64); const f = D.felder.rollen; tafel(gx(f[0][0]) - .05, gx(f[6][2]) + .05, gy(f[0][3]), gy(f[0][1]), -.17, basis(new THREE.CanvasTexture(c), { transparent: true, depthWrite: false }), 10); }
    // Glatte Vorderseite: spiegelt die Raumlampen, Wischspuren machen sie stumpf
    this.front = tafel(D.gx0, D.gx1, D.gz0, D.gz1, -.07, new THREE.MeshStandardMaterial({ color: 0, roughness: 1, roughnessMap: T.rau, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 14);
    // Karte
    const c = this.c = document.createElement('canvas'); c.width = 1600; c.height = 547; this.ct = new THREE.CanvasTexture(c); this.ct.colorSpace = THREE.SRGBColorSpace; this.ct.anisotropy = 8;
    this.karte = tafel(D.kx0, D.kx1, D.kz0, D.kz1, -.09, basis(this.ct, { lightMap: T.kartenlicht, lightMapIntensity: D.kartenlicht * Math.PI }), 0); T.kartenlicht.channel = 0;
    const s = T.schrift.image; this.farbig = Object.fromEntries(Object.entries({ schwarz: '#1e161c', blau: '#18205c', rot: '#ac1c22' }).map(([n, f]) => { const q = document.createElement('canvas'); q.width = s.width; q.height = s.height; const x = q.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = f; x.fillRect(0, 0, q.width, q.height); return [n, q]; }));
    // Drehleuchte: Spiegel und Schneckenrad drehen um die stehende Birne
    const [lx, ly, lz] = D.leuchte, pivot = this.pivot = new THREE.Group(); pivot.position.set(lx, lz, -ly); k.add(pivot);
    const dreh = (n, m) => { const q = eigen(n, m); q.geometry.translate(-lx, -lz, ly); pivot.add(q); return q; }; dreh('Leuchtenspiegel', new THREE.MeshStandardMaterial({ color: 0xcfcfd4, metalness: 1, roughness: .18, side: THREE.DoubleSide })); dreh('Leuchtenrad', new THREE.MeshStandardMaterial({ color: 0x9e6e2b, metalness: 1, roughness: .3 }));
    this.birne = eigen('Alarmbirne', new THREE.MeshBasicMaterial({ color: 0x2a0d06 })); this.glocke = eigen('Glocke', new THREE.MeshStandardMaterial({ color: 0xb00d08, emissive: 0xff1206, emissiveIntensity: .04, roughness: .12, transparent: true, opacity: .62, depthWrite: false })); this.glocke.renderOrder = 9;
    { const q = document.createElement('canvas'); q.width = q.height = 128; const x = q.getContext('2d'), v = x.createRadialGradient(64, 64, 0, 64, 64, 64); [...Array(17)].map((_, i) => [i / 16, i > 15 ? 0 : .55 * Math.exp(-((i / 16) ** 2) * 22) + .3 * Math.exp(-(i / 16) * 7) * (1 - i / 16)]).forEach(([s, a]) => v.addColorStop(s, `rgba(255,255,255,${a})`)); x.fillStyle = v; x.fillRect(0, 0, 128, 128); this.schein = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(q), color: 0, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); this.schein.position.set(lx, lz + .5, -ly); this.schein.renderOrder = 15; k.add(this.schein); }
    this.dreht = 0; this.glut = 0;
    // Ablauf
    this.liste = new Liste(); this.werk = new Zaehlwerk(); this.werk.puls = i => { if (this.o.visible) ton.spiele('rolle', 3.6 + .45 * i, .34 * Z(.7, 1.15), 0, Z(.92, 1.09)); };
    this.phase = 'warte'; this.t = 0; this.weg = 1; this.eilig = false; this.vorbei = true; this.gespielt = false; this.zaehlt = true; this.neu = -1; this.fest = 0; this.punkte = 0; this.missionen = 0; this.zeit = 0; this.name = null; this.wechsel = () => {}; this.jubel = 0; this.karteNeu();
  }
  // ---------- Karte zeichnen
  schreib(x, text, farbe, px, y, rechts) { const Q = this.farbig[farbe], z = this.D.zeichen, f = 2 / 3; let b = 0; if (rechts) for (const c of text) b += z[c]?.[4] ?? 0; let p = px - b; for (const c of text) { const g = z[c] ?? z[' ']; x.drawImage(Q, g[0], g[1], g[2], g[3], (p - 3) * f, (y - 56) * f, g[2] * f, g[3] * f); p += g[4]; } return p; }
  karteNeu(blink = false) {
    const x = this.c.getContext('2d'), f = 2 / 3; x.drawImage(this.T.karte.image, 0, 0, 1600, 547);
    this.liste.l.forEach(([n, p, r], i) => { const y = 236 + i * 117, da = i === this.neu, F = da ? 'rot' : 'schwarz'; let m = 250; const name = da && this.name ? this.name.b : [...n.padEnd(3)]; name.forEach((c, j) => { const leer = da && this.name && j === this.name.i && blink; if (!leer) this.schreib(x, c === ' ' && da && this.name ? '_' : c, F, m, y); m += Math.max(78, this.D.zeichen[c]?.[4] ?? 0) + 4; });
      this.schreib(x, p.toLocaleString('de-DE'), F, 1360, y, true); const w = this.D.raenge[r - 1]; x.drawImage(this.farbig[da ? 'rot' : 'blau'], w[0], w[1], w[2], w[3], 1467 * f, (y - 48) * f, w[2] * f, w[3] * f); });
    this.ct.needsUpdate = true;
  }
  // ---------- Namen eintragen
  frage(platz, z) {
    this.neu = platz; let alt = null; try { alt = localStorage.sternName; } catch { /* kein Speicher */ } const bekannt = !!alt && [...alt].length === 3 && [...alt].every(c => ZEICHEN.includes(c));
    this.name = { b: bekannt ? [...alt] : ['A', 'A', 'A'], i: 0, bekannt, anders: false }; this.liste.rein(platz, ['', this.punkte, this.endrang]); this.geh('name'); this.karteNeu(); this.wechsel();
  }
  buchstabe(d) { const n = this.name; if (!n) return; n.b[n.i] = ZEICHEN[(ZEICHEN.indexOf(n.b[n.i]) + d + ZEICHEN.length) % ZEICHEN.length]; n.anders = true; this.ton.spiele('schrittwerk', d < 0 ? 0 : 10, .5, 0, Z(.95, 1.05)); this.karteNeu(); this.wechsel(); }
  tippe(c) { const n = this.name; c = c.toUpperCase(); if (!n || !ZEICHEN.includes(c)) return; n.b[n.i] = c; n.anders = true; this.ton.spiele('schrittwerk', 5, .5); if (n.i < 2) n.i++; this.karteNeu(); this.wechsel(); }
  stelle(i) { const n = this.name; if (!n) return; n.i = klemm(i, 0, 2); n.anders = true; this.karteNeu(); this.wechsel(); }
  weiter() { const n = this.name; if (!n) return; if (n.i < 2 && (n.anders || !n.bekannt)) { n.i++; this.ton.spiele('schrittwerk', 5, .6); this.karteNeu(); this.wechsel(); return; } this.fertig(); }
  fertig() { const n = this.name; if (!n) return; if (!n.b.join('').trim()) n.b = [...'AAA']; const s = n.b.join(''); this.liste.l[this.neu][0] = s; this.name = null; this.liste.merke(); try { localStorage.sternName = s; } catch { /* kein Speicher */ } this.ton.spiele('relais', 5, 1); this.geh('warte'); this.karteNeu(); this.wechsel(); }
  geh(p) { this.phase = p; this.t = 0; this.fest = p === 'warte' ? .9 : p === 'name' ? .7 : .3; }
  // Tippen oder Leertaste, solange kein Spiel laeuft. x = 0..1 quer. true = hier verbraucht, kein neues Spiel
  tipp(x = .5) {
    if (!this.vorbei) return false; if (this.t < this.fest) return true;
    if (this.phase === 'name') { if (x < 1 / 3) this.buchstabe(-1); else if (x > 2 / 3) this.buchstabe(1); else this.weiter(); return true; }
    if (this.phase === 'ende') { this.weg = 1; if (!this.laeuft) this.los(); this.werk.setze(this.punkte); this.schluss(); return true; }
    return false;
  }
  los() { this.laeuft = true; this.werk.setze(0); this.werk.dazu(this.punkte); if (this.missionen) this.mondZeit = 0; }
  schluss() { const p = this.zaehlt ? this.liste.platz(this.punkte) : -1; if (p < 0) return this.geh('warte'); if (p === 0) this.jubel = 7; this.frage(p); }
  get bestwert() { return this.liste.l[0][1]; }
  // ---------- Bild fuer Bild. nah = Kamera, die den Kasten auch im Spiel zeigt; selbst = Tisch spielt allein; frei = Mauskamera
  bild(dt, z, { nah = false, selbst = false, frei = false } = {}) {
    this.t += dt; this.zeit += dt;
    if (this.vorbei && !z.vorbei) { if (this.name) this.fertig(); this.geh('spiel'); this.gespielt = true; this.zaehlt = true; this.neu = -1; this.missionen = 0; this.jubel = 0; this.mondZeit = -1; this.gemeldet = 0; this.eilig = false; this.werk.nullen(); this.karteNeu(); }
    else if (!this.vorbei && z.vorbei) { this.geh('ende'); this.laeuft = false; this.punkte = z.punkte; this.endrang = z.rang; this.eilig = false; if (nah) { this.laeuft = true; } }
    else if (!z.vorbei && z.punkte < (this.gemeldet ?? 0)) { this.zaehlt = true; this.gemeldet = 0; this.missionen = 0; this.werk.nullen(); }      // mitten im Spiel neu begonnen
    this.vorbei = z.vorbei; if (selbst && !z.vorbei) this.zaehlt = false; if (z.toene.includes('geschafft')) { this.missionen++; if (this.o.visible) this.mondZeit = 0; }
    if (!z.vorbei) { if (nah && z.punkte > this.gemeldet) this.werk.dazu(z.punkte - this.gemeldet); this.gemeldet = z.punkte; }
    const oben = frei ? 0 : this.phase === 'spiel' ? 0 : this.phase === 'ende' && this.t < 1.4 ? 0 : 1; this.weg = frei ? 0 : klemm(this.weg + Math.sign(oben - this.weg) * dt / (oben ? 2 : this.eilig ? .35 : 1.5));
    if (this.phase === 'ende') { if (!this.laeuft && this.t > 2.7) this.los(); else if (this.laeuft && this.t > 4.7 && this.werk.ruhig) this.schluss(); }
    if (this.phase === 'name') { const b = (this.t * 2.4 | 0) % 2 === 1; if (b !== this.blinkt) { this.blinkt = b; this.karteNeu(b); } }
    this.o.visible = this.weg > .001 || nah || frei; this.werk.schritt(dt); if (!this.o.visible) return; this.rollen.forEach((q, i) => { q.rotation.x = 2 * Math.PI * (1 - (this.werk.weg(i) + .5) / 10); });
    // Lampen: Gluehfaeden brauchen einen Moment zum Hell- und Dunkelwerden, kalt sind sie rot
    if (this.jubel > 0) this.jubel -= dt; const jubelt = this.jubel > 0, warten = !this.gespielt, S = this.zeit, L = this.lampen, kreis = (S / .55 | 0) % 14, STERN = ['SCHWAN', 'LOEWE', 'DRACHE', 'WALFISCH', 'SKORPION', 'PEGASUS'], bilder = z.bilder.map(n => n.replace('Ö', 'OE'));
    for (let i = 1; i <= 9; i++) L['rang' + i].soll = jubelt ? +((S * 9 | 0) % 3 === i % 3) : warten ? +(kreis >= i - 1 && kreis < i + 3) : +(i <= z.rang); STERN.forEach((n, i) => { L[n].soll = jubelt ? +((S * 4 | 0) % 2 === i % 2) : warten ? +((S / 1.6 | 0) % 6 === i) : +bilder.includes(n); });
    for (let i = 1; i <= 3; i++) L[i].soll = +(!z.vorbei && z.kugel === i); L.TILT.soll = +z.tilt; L['SPIEL VORBEI'].soll = +z.vorbei;
    for (const l of Object.values(L)) { l.h += (l.soll - l.h) * (1 - Math.exp(-dt / (l.soll > l.h ? .07 : .09))); const p = l.h, e = 1.2 * Math.pow(p, 1.6); l.q.visible = p > .01; l.q.material.color.setRGB(e, e * (.35 + .65 * p), e * (.12 + .88 * p)); }
    // Beim Einschalten zuendet das Licht mit Flackern; danach zittert es kaum merklich mit dem Netz
    this.zuck = (this.zuck ?? 0) + (R() - .5) * .05 - (this.zuck ?? 0) * .1; const an = S < 1.5 ? (S < .25 ? 0 : Math.sin(S * 61) * Math.sin(S * 23) > .15 - S * .5 ? klemm(S / 1.1, .3, 1) : .12) : 1, G = an * (1 + .05 * this.zuck) * (jubelt ? .72 + .28 * Math.sin(S * 14) : 1); this.glas.material.color.setScalar(1.22 * G); this.rollenM.color.setRGB(.92 * G, .85 * G, .72 * G); this.kasten.material.color.setScalar(.75 + .25 * G); this.karte.material.color.setScalar(.35 + .8 * an);
    // Mond
    if (this.mondZeit >= 0) { this.mondZeit += dt; const u = this.mondZeit / 5.5, w = Math.PI * (1 + glatt(klemm(u)) * .98 + .01); this.mond.visible = u < 1; this.mond.material.uniforms.m.value.set(1136 + 640 * Math.cos(w), 1330 + 640 * Math.sin(w), Math.min(1, u * 9, (1 - u) * 9)); if (u >= 1) this.mondZeit = -1; } else this.mond.visible = false;
    // Drehleuchte: laeuft an und trudelt aus, der Spiegel wirft das Licht einmal je Umdrehung her
    const alarm = (z.alarm && !z.vorbei) || jubelt; this.tempo = (this.tempo ?? 0) + ((alarm ? 5.6 : 0) - (this.tempo ?? 0)) * Math.min(1, dt * (alarm ? 2.2 : 1.1)); this.glut += ((alarm ? 1 : 0) - this.glut) * Math.min(1, dt * 9); this.dreht -= this.tempo * dt * (1 + .03 * Math.sin(S * 7)); this.pivot.rotation.y = this.dreht; if (this.ton.strom) this.ton.strom.leuchte = this.o.visible ? this.tempo / 5.6 : 0;
    const her = Math.pow(Math.max(0, .5 + .5 * Math.cos(this.dreht)), 7), g = this.glut; this.birne.material.color.setRGB(.16 + 3 * g, .05 + 1.2 * g, .02 + .4 * g); this.glocke.material.emissiveIntensity = .04 + g * (.35 + 1.5 * her); this.schein.material.color.setRGB(g * (.12 + .85 * her), g * .05 * her, g * .02 * her); this.schein.scale.setScalar(6);
  }
  // Kamera zwischen Tisch und Kopfteil. frei = Anteil der Bildhoehe, den oben die Punkteanzeige braucht
  kamera(kam, frei, w, h) {
    if (this.weg <= 0) return; const b = glatt(this.weg), t = Math.tan(16 * Math.PI / 180), a = kam.aspect, quer = a >= 1, d = Math.max(7.75 / (t * a), 10.3 / (t * (1 - frei * (quer ? .35 : 1)))), H = 2 * d * t;
    const mitte = quer ? 11.2 + H * .01 : 20.9 + H * frei - H / 2, ort = this._o ??= new THREE.Vector3(), M = this._m ??= new THREE.Matrix4(), q = this._q ??= new THREE.Quaternion(), blick = this._b ??= new THREE.Vector3(); blick.set(5, mitte, -.6); const n = 9 * Math.PI / 180; ort.set(5, mitte + d * Math.sin(n), -.6 + d * Math.cos(n)); M.lookAt(ort, blick, kam.up); q.setFromRotationMatrix(M);
    kam.position.lerp(ort, b); kam.quaternion.slerp(q, b); kam.fov += (32 - kam.fov) * b; const v = kam.view?.enabled ? kam.view.offsetX : 0; if (v) kam.setViewOffset(w, h, v * (1 - b), 0, w, h); kam.updateProjectionMatrix();
  }
}
