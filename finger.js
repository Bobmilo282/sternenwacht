// Bedienung am Handy: linke und rechte Bildschirmhaelfte = Flipper, Finger halten = Feder spannen, Handy schuetteln = ruetteln.
export const TOUCH = matchMedia('(pointer: coarse)').matches || /[?&]handy/.test(location.search);
// In der Spielestube-App: eigenes Fenster, Vibration nach der Einstellung der App
export const APP = /SpielestubeApp/.test(navigator.userAgent), STILL = /ohneVibration/.test(navigator.userAgent);
export const brummt = ms => { if (STILL) return; try { ruhe = performance.now() + ms + 90; navigator.vibrate?.(ms); } catch { /* ohne Vibration */ } };
let ruhe = 0;                                      // eigene Vibration nicht fuer Schuetteln halten
// g: {zustand(), flipper(seite, an), feder(an), start(), wecken(), ruetteln(richtung), weiter()}; flaeche = Bereich zum Tippen
export function finger(flaeche, g) {
  const unten = new Map(); let gefragt = false, vorbeiSeit = 0;
  const stand = () => { const w = [...unten.values()]; g.flipper(0, w.includes('L')); g.flipper(1, w.includes('R')); g.feder(w.includes('F')); };
  flaeche.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && !TOUCH) return; const z = g.zustand(); if (z.frei) return; e.preventDefault(); g.wecken(); if (z.pause) { unten.set(e.pointerId, 'P'); return; }
    if (z.vorbei) { unten.set(e.pointerId, performance.now() - z.vorbeiSeit > 900 ? 'S' : '-'); return; }
    const r = flaeche.getBoundingClientRect(); unten.set(e.pointerId, z.bereit ? 'F' : e.clientX - r.left < r.width / 2 ? 'L' : 'R'); stand();
  });
  const los = e => { const w = unten.get(e.pointerId); if (!w) return; unten.delete(e.pointerId); g.wecken(); if (e.type === 'pointerup') { if (w === 'S' && ![...unten.values()].includes('S')) { sensor(); const r = flaeche.getBoundingClientRect(); g.start((e.clientX - r.left) / r.width); } if (w === 'P') g.weiter(); } stand(); };
  addEventListener('pointerup', los); addEventListener('pointercancel', los); addEventListener('blur', () => { unten.clear(); stand(); });
  flaeche.addEventListener('contextmenu', e => e.preventDefault());
  // Schuetteln: nur Bewegung in der Bildebene zaehlt, Tippen drueckt nach hinten und loest darum nichts aus
  let zuletzt = 0; const schuettelt = e => {
    const a = e.acceleration; if (!a || a.x == null) return; const t = performance.now(), s = Math.hypot(a.x, a.y); finger.spitze = Math.max((finger.spitze ?? 0) * .995, s); finger.messungen = (finger.messungen ?? 0) + 1;
    if (t < ruhe || t - zuletzt < 420 || s < finger.schwelle || s < Math.abs(a.z ?? 0) * 1.1) return; zuletzt = t; const w = screen.orientation?.angle ?? window.orientation ?? 0, q = w === 90 ? -a.y : w === 270 || w === -90 ? a.y : a.x; g.ruetteln(Math.abs(q) < 1.5 ? (Math.random() < .5 ? -1 : 1) : q > 0 ? 1 : -1);
  }, horche = () => { removeEventListener('devicemotion', schuettelt); addEventListener('devicemotion', schuettelt); };
  // iPhone (und neuere Browser) fragen beim ersten Start um Erlaubnis; gelauscht wird auf jeden Fall
  function sensor() { if (gefragt) return; gefragt = true; const D = window.DeviceMotionEvent; if (!D) return; horche(); D.requestPermission?.().then(horche).catch(() => {}); }
}
finger.schwelle = 8;
