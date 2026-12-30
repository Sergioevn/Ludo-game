// SCHERMATA DI INGRESSO: notte su Napoli, il Vesuvio disegna uno spicchio di pizza, poi la transizione verso il gioco.
// Le frasi si cambiano qui sotto. Un tocco avvia, un secondo tocco salta.
(function () {
'use strict';
const TXT = { avvio: 'TOCCA PER INIZIARE', allarme: 'NAPOLI HA BISOGNO DI TE', nome: 'LUDO', titolo: 'LA LEGA DELLA PIZZA', sfida: 'TI SFIDA!', salta: 'TOCCA PER SALTARE' };
const page = location.pathname.split('/').pop();
if (location.hash || !['', 'index.html', 'index'].includes(page)) return; // solo all'apertura, non al ritorno in palestra
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const root = document.createElement('div'); root.id = 'ingresso'; root.setAttribute('role', 'button'); root.setAttribute('aria-label', 'Ludo. La Lega della Pizza. Tocca per iniziare.');
root.style.cssText = 'position:fixed;inset:0;z-index:100;background:#05060f;touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent';
const cv = document.createElement('canvas'); cv.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated'; root.append(cv); document.body.append(root);
const c = cv.getContext('2d'), W = 180; let H = 390, back, snap;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const box = (x, y, w, h, k, g = c) => { g.fillStyle = k; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

// carattere a pixel, lo stesso della lotta
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789./À -+?!’';
const F = ['0e11111f111111','1e11111e11111e','0f10101010100f','1e11111111111e','1f10101e10101f','1f10101e101010','0f10101711110f','1111111f111111','0e04040404040e','0702020212120c','11121418141211','1010101010101f','111b1515111111','11191915131311','0e11111111110e','1e11111e101010','0e11111115120d','1e11111e141211','0f10100e01011e','1f040404040404','1111111111110e','11111111110a04','1111111515150a','11110a040a1111','11110a04040404','1f01020408101f','0e11131519110e','040c040404040e','0e11010204081f','1e01010e01011e','02060a121f0202','1f10101e01011e','0e10101e11110e','1f010204080808','0e11110e11110e','0e11110f01010e','00000000000606','01010204081010','0e11111f111111','00000000000000','0000001f000000','0004041f040400','0e110102040004','04040404040004','06020400000000'];
function text(s, y, z, k, cx = W / 2) { let x = Math.round(cx - (s.length * 6 - 1) * z / 2); for (const ch of s.toUpperCase()) { const b = F[ABC.indexOf(ch)]; if (b) for (let i = 0; i < 7; i++) { const r = parseInt(b.slice(i * 2, i * 2 + 2), 16); for (let j = 0; j < 5; j++) if (r >> (4 - j) & 1) box(x + j * z, y + i * z, z, z, k); } x += 6 * z; } }
const label = (s, y, z, k, cx) => { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) text(s, y + b, z, '#0a0b1c', (cx ?? W / 2) + a); text(s, y, z, k, cx); };

// Ludo di spalle, sprite del gioco
const LUDO = new Image(), RIM = {}; LUDO.src = 'art/ludo.png';
function ludo(col, x, y, k) { // k = colore del contorno in controluce
  if (!LUDO.complete || !LUDO.naturalWidth) return; const id = col + k; let r = RIM[id];
  if (k && !r) { r = RIM[id] = document.createElement('canvas'); r.width = 132; r.height = 108; const g = r.getContext('2d'); g.drawImage(LUDO, col * 132, 216, 132, 108, 0, 0, 132, 108); g.globalCompositeOperation = 'source-in'; g.fillStyle = k; g.fillRect(0, 0, 132, 108); }
  c.imageSmoothingEnabled = true; if (k) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(r, x + a, y + b, 92, 75); c.drawImage(LUDO, col * 132, 216, 132, 108, x, y, 92, 75); c.imageSmoothingEnabled = false;
}

function city() { // sfondo fermo: cielo, golfo, vulcano e tetti
  const g = back.getContext('2d'); back.width = W; back.height = H;
  const bands = ['#070818', '#0b0d24', '#101331', '#171a40', '#21214d', '#2f2958', '#40305f']; bands.forEach((k, i) => box(0, H * .74 * i / 7, W, H * .74 / 7 + 1, k, g)); box(0, H * .74, W, H, '#40305f', g);
  for (let y = 0; y < H * .74; y += 2) { const i = Math.floor(y / (H * .74 / 7)), f = y / (H * .74 / 7) - i; if (f > .6 && i < 6) for (let x = (y / 2) % 2 * 2; x < W; x += 4) box(x, y, 2, 1, bands[i + 1], g); }
  const base = H * .70; g.fillStyle = '#1a1838'; for (let x = 0; x < W; x++) { const a = 58 * Math.exp(-(((x - 62) / 36) ** 2)), b = 48 * Math.exp(-(((x - 98) / 34) ** 2)); g.fillRect(x, Math.round(base - Math.max(a, b) - 4), 1, 90); }
  const row = (y, k, lit, seed, tall) => { let x = -4, i = 0; while (x < W) { const w = 9 + Math.floor(rnd(seed + i) * 13), h = 14 + rnd(seed + i + 50) * tall, top = y - h; box(x, top, w, H, k, g);
      const t = rnd(seed + i + 90); if (t < .25) { g.fillStyle = k; g.beginPath(); g.arc(x + w / 2, top + 1, w * .42, Math.PI, 0); g.fill(); box(x + w / 2, top - w * .42 - 5, 1, 6, k, g); } else if (t < .45) { g.fillStyle = k; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w / 2, top - 15); g.lineTo(x + w, top); g.fill(); } else if (t < .7) { box(x + 2, top - 4, 3, 5, k, g); box(x + w - 4, top - 8, 1, 8, k, g); }
      for (let yy = top + 4; yy < y + 60; yy += 6) for (let xx = x + 2; xx < x + w - 2; xx += 4) if (rnd(xx * 3.1 + yy * 7.7 + seed) > .72) box(xx, yy, 2, 3, lit, g); x += w; i++; } };
  row(H * .72, '#15142f', '#8a5a3f', 11, 34); row(H * .80, '#0e0e24', '#e0a04c', 47, 46);
}
function slice(x, y, z) { // uno spicchio di pizza
  c.save(); c.translate(x, y); c.scale(z, z); const tri = (w, h, y0, k) => { c.fillStyle = k; c.beginPath(); c.moveTo(-w, y0); c.quadraticCurveTo(0, y0 - 6, w, y0); c.lineTo(0, y0 + h); c.fill(); };
  tri(19, 38, -13, '#3a1c22'); tri(16.5, 32, -11, '#f2a93b'); c.strokeStyle = '#7d3a22'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-17, -13); c.quadraticCurveTo(0, -20, 17, -13); c.stroke();
  for (const [a, b, r] of [[-7, -5, 3.4], [6, -4, 3.8], [0, 6, 3.2]]) { c.fillStyle = '#a92a1e'; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } c.fillStyle = '#23683a'; for (const [a, b, q] of [[0, -8, .5], [-4, 3, -.7], [4, 4, .9]]) { c.beginPath(); c.ellipse(a, b, 3, 1.5, q, 0, 7); c.fill(); } c.restore();
}
function night(t, on, zoom) {
  const cx = W / 2, sy = H * .25, gust = calm ? 0 : t; c.save(); c.translate(cx, H * .55); c.scale(zoom, zoom); c.translate(-cx, -H * .55);
  c.drawImage(back, 0, 0);
  // nuvole basse
  for (let i = 0; i < 26; i++) { const x = ((rnd(i) * 260 + gust * (3 + rnd(i + 9) * 5)) % 260) - 40, y = H * (.08 + rnd(i + 30) * .34), r = 12 + rnd(i + 60) * 20, near = Math.exp(-(((x - cx) / 62) ** 2) - (((y - sy) / 48) ** 2)) * on; c.fillStyle = `rgba(${74 + 150 * near | 0},${72 + 120 * near | 0},${118 + 20 * near | 0},${.16 + .14 * near})`; for (const [a, b, q] of [[0, 0, 1], [-.8, .22, .65], [.85, .18, .7]]) { c.beginPath(); c.ellipse(x + a * r, y + b * r, r * q, r * q * .42, 0, 0, 7); c.fill(); } }
  // il Vesuvio si accende: fumo, braci e uno spicchio incandescente tra le nuvole
  const vx = 62, vy = H * .70 - 60, path = f => [vx + (cx - vx) * ease(0, 1, f) + Math.sin(f * 7 + t * 1.3) * 6 * f, vy + (sy + 18 - vy) * f];
  if (on > 0) {
    const gl = c.createRadialGradient(vx, vy, 2, vx, vy, 58); gl.addColorStop(0, `rgba(255,120,50,${.75 * on})`); gl.addColorStop(1, 'rgba(255,80,40,0)'); c.fillStyle = gl; c.fillRect(0, vy - 60, W, 120);
    for (let k = 0; k < 3; k++) for (let y = 0; y < 34; y++) box(vx - 3 + k * 3 + Math.round(Math.sin(y * .35 + k * 2) * 3 + (k - 1) * y * .5), vy + 2 + y, 2, 1, `rgba(255,${150 - y * 2},60,${(1 - y / 34) * on})`);
    for (let i = 0; i < 30; i++) { const f = (i / 30 + t * .06) % 1, [x, y] = path(f), q = 5 + f * 17; c.fillStyle = `rgba(${190 - f * 70 | 0},${96 + f * 14 | 0},${84 + f * 52 | 0},${.30 * on * (1 - f * .45)})`; c.beginPath(); c.arc(x + Math.sin(i * 5) * q * .5, y + Math.cos(i * 3) * 4, q, 0, 7); c.fill(); }
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + t * .12, q = 13 + rnd(i) * 8; c.fillStyle = `rgba(150,88,120,${.34 * on})`; c.beginPath(); c.arc(cx + Math.cos(a) * 40, sy + 2 + Math.sin(a) * 34, q, 0, 7); c.fill(); }
    const h = c.createRadialGradient(cx, sy, 6, cx, sy, 62); h.addColorStop(0, `rgba(255,170,70,${(.60 + .10 * Math.sin(t * 5)) * on})`); h.addColorStop(1, 'rgba(255,90,60,0)'); c.fillStyle = h; c.fillRect(0, sy - 64, W, 130);
    c.globalAlpha = on; slice(cx, sy - 6, 1.75); c.globalAlpha = 1;
    for (let i = 0; i < 34; i++) { const f = (rnd(i) + t * (.16 + rnd(i + 5) * .2)) % 1, [x, y] = path(f); box(x + (rnd(i + 8) - .5) * (14 + 70 * f), y, 1 + (i % 3 === 0), 1 + (i % 3 === 0), `rgba(255,${190 - f * 80 | 0},90,${(1 - f) * on})`); }
  }
  // cornicione e Ludo
  const ry = H * .87, lx = cx - 24; let ly = ry - 67; box(0, ry, W, H - ry + 60, '#0a0a1a'); box(0, ry, W, 3, '#3d3560'); box(0, ry + 6, W, 1, '#211e3d'); for (let x = 4; x < W; x += 18) box(x, ry + 9, 9, 14, '#131228');
  // alla sfida salta con il pugno in alto
  const hop = calm || state !== 'scena' ? 0 : clamp((ora() - CUE.sfida + .12) / .75), up = Math.round(Math.sin(hop * Math.PI) * 34), hero = state === 'scena' && ora() > CUE.sfida - .12, pose = hero && (calm || hop < .94) ? 6 : 0, hx = lx - 22, hy = ry - 73 - up; ly -= up;
  ludo(pose, hx, hy, on > .5 ? '#d9825a' : '#6f74ad');
  // mantello: una tovaglia a quadri al vento
  for (let j = 0; j < 15; j++) for (let i = 0; i < 12; i++) { const f = i / 11, wind = Math.sin(t * 5.2 - f * 4.2 + j * .12) * 4.4 * f, x = lx + 25 + i * 4.6 * (1 + j * .012), y = ly + 38 + j * (1.0 + 1.0 * f) * 1.12 + wind - f * 5 + j * .5; const q = (Math.floor(i / 2) + Math.floor(j / 3)) % 2; box(x, y, 6, 3, q ? '#d8322c' : i / 2 % 2 < 1 && j % 6 < 3 ? '#fff4e2' : '#f3a79c'); }
  box(lx + 12, ly + 35, 24, 3, '#d8322c'); c.save(); c.beginPath(); c.rect(hx + 8, hy, 72, 45); c.clip(); ludo(pose, hx, hy, ''); c.restore();
  c.restore();
  if (!calm) { c.fillStyle = 'rgba(170,190,255,.30)'; for (let i = 0; i < 90; i++) { const v = 330 + rnd(i) * 170, y = (rnd(i + 7) * H + t * v) % (H + 20) - 10, x = (rnd(i + 3) * (W + 60) - t * 46 % (W + 60) + W + 60) % (W + 60) - 20; c.fillRect(x | 0, y | 0, 1, 6); } }
  const v = c.createRadialGradient(cx, H * .45, H * .25, cx, H * .5, H * .68); v.addColorStop(0, '#05060f00'); v.addColorStop(1, '#05060f88'); c.fillStyle = v; c.fillRect(0, 0, W, H);
}
// titolo: arriva grande e si schianta
function slam(s, y, z, k, t, at) { const u = clamp((t - at) / .22); if (u <= 0) return; const q = 1 + (1 - u) ** 2 * 3.2; c.save(); c.globalAlpha = u; c.translate(W / 2, y + 3.5 * z); c.scale(q, q); c.translate(-W / 2, -y - 3.5 * z); for (let d = Math.min(3, z); d > 0; d--) text(s, y + d, z, '#5b1220', W / 2 + d); label(s, y, z, k); c.restore(); }

// ---------- suoni originali ----------
let ac, bus; const hz = n => 440 * 2 ** ((n - 69) / 12);
function tone(n, at, len, vol, type = 'square', to) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(hz(n), at); if (to) o.frequency.exponentialRampToValueAtTime(hz(to), at + len); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0004, at + len); o.connect(g); g.connect(bus); o.start(at); o.stop(at + len + .02); }
function noise(at, len, vol, f) { const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = vol; s.connect(q); q.connect(g); g.connect(bus); s.start(at); }
function score() {
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { return; } bus = ac.createGain(); bus.gain.value = .8; bus.connect(ac.destination); const s = ac.currentTime + .05;
  noise(s + .35, 1.8, .55, 260); for (const n of [31, 38]) tone(n, s, 6.8, .06, 'sawtooth'); noise(s + CUE.fuoco, 1.6, .7, 190); tone(28, s + CUE.fuoco, 1.4, .12, 'sawtooth', 40);
  for (let i = 0; i < 17; i++) { tone([38, 38, 41, 38, 43, 38, 41, 36][i % 8], s + 1.7 + i * .28, .24, .05 + i * .002, 'triangle'); if (i % 2 === 0) noise(s + 1.7 + i * .28, .16, .3, 150); }
  [[62, 1.7, 1.1], [65, 2.8, .55], [64, 3.35, .5]].forEach(([n, a, l]) => { tone(n, s + a, l, .035, 'sawtooth'); tone(n - 5, s + a, l, .025, 'sawtooth'); });
  noise(s + CUE.nome, .5, .8, 420); for (const n of [50, 57, 62, 66]) tone(n, s + CUE.nome, 1.3, .035, 'sawtooth'); noise(s + CUE.sfida, .4, .6, 600); for (const n of [51, 57, 63]) tone(n, s + CUE.sfida, .7, .04);
  for (let i = 0; i < 20; i++) tone(56 + [0, 7, 3, 10, 6, 13, 9, 16][i % 8] + Math.floor(i / 8) * 4, s + CUE.via + i * .055, .07, .05); tone(40, s + CUE.via + 1.1, .5, .08, 'sawtooth', 76);
}
const CUE = { fuoco: 1.5, nome: 3.9, titolo: 4.4, sfida: 5.5, via: 6.7, buio: 7.9, fine: 8.65 };

let state = 'attesa', t = 0, last = performance.now(), clock = 0;
const ora = () => t; // tempo della sequenza, diverso dall'orologio dello sfondo
function size() { H = Math.round(W * clamp(innerHeight / Math.max(1, innerWidth), .55, 2.4)); cv.width = W; cv.height = H; back = back || document.createElement('canvas'); city(); snap = null; }
function done() { state = 'finito'; removeEventListener('resize', size); removeEventListener('keydown', key, true); root.remove(); if (bus) { bus.gain.setTargetAtTime(0, ac.currentTime, .08); setTimeout(() => ac.close().catch(() => {}), 700); } }
function tap() { if (state === 'attesa') { state = 'scena'; t = 0; score(); } else if (state === 'scena' && t > .5 && t < CUE.buio) { t = CUE.buio; if (bus) bus.gain.setTargetAtTime(0, ac.currentTime, .05); } }
function key(e) { e.stopImmediatePropagation(); if (e.key === 'Tab') return; e.preventDefault(); if (!e.repeat) tap(); }
root.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); root.addEventListener('click', e => { e.stopPropagation(); tap(); }); addEventListener('keydown', key, true); addEventListener('resize', size);

function show(now) {
  if (state === 'finito') return; const d = clamp((now - last) / 1000, 0, .1); last = now; clock += d; if (state === 'scena') t += d; c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0);
  if (state === 'attesa') { night(clock, .0, 1); label(TXT.nome, H * .16, 7, '#fff4d7'); label(TXT.titolo, H * .16 + 60, 1, '#ffcd42'); if (clock % 1.1 < .7) label(TXT.avvio, H * .93, 1, '#ffffff'); }
  else if (t < CUE.via) {
    const flick = t < CUE.fuoco ? 0 : t < CUE.fuoco + .4 ? [1, 0, .7, .2, 1][Math.floor((t - CUE.fuoco) * 12.4) % 5] : 1, hit = [CUE.nome, CUE.sfida].reduce((m, a) => Math.max(m, t > a + .18 ? Math.exp(-(t - a - .18) * 9) : 0), 0);
    c.save(); if (!calm) c.translate(Math.round(Math.sin(t * 90) * 4 * hit), Math.round(Math.cos(t * 77) * 4 * hit)); night(clock, calm && t > CUE.fuoco ? 1 : flick, 1 + .10 * ease(1.6, CUE.via, t));
    if (t < CUE.nome - .15 && t > 2.1) label(TXT.allarme.slice(0, Math.ceil((t - 2.1) * 26)), H * .47, 1, '#fff4d7');
    slam(TXT.nome, H * .41, 7, '#fff4d7', t, CUE.nome); slam(TXT.titolo, H * .41 + 60, 1, '#ffcd42', t, CUE.titolo); slam(TXT.sfida, H * .41 + 76, 3, '#ff5a3c', t, CUE.sfida); c.restore();
    const bolt = t > .35 ? Math.exp(-(t - .35) * 5) * .5 : 0; if (bolt > .02 && !calm) { c.fillStyle = `rgba(205,215,255,${bolt})`; c.fillRect(0, 0, W, H); }
    if (t > 1) { c.globalAlpha = .55; text(TXT.salta, H - 12, 1, '#b9b6d6'); c.globalAlpha = 1; }
    snap = null;
  } else if (t < CUE.buio) { // transizione da sfida: due lampi, strisce che si separano, spirale di tessere
    if (!snap) { snap = document.createElement('canvas'); snap.width = W; snap.height = H; snap.getContext('2d').drawImage(cv, 0, 0); }
    const u = (t - CUE.via) / (CUE.buio - CUE.via), s = calm ? 0 : ease(.25, 1, u); box(0, 0, W, H, '#05060f');
    for (let y = 0; y < H; y += 6) { const k = (y / 6) % 2 ? 1 : -1; c.drawImage(snap, 0, y, W, 6, Math.round(k * s * s * W * .9 + Math.sin(y * .09 + u * 16) * 9 * s), y, W, 6); }
    if (!calm && u < .3) { const f = Math.max(0, Math.sin(u / .3 * Math.PI * 2 - .4)); c.fillStyle = `rgba(255,244,215,${.55 * f})`; c.fillRect(0, 0, W, H); }
    const n = 18, cols = W / n, rows = Math.ceil(H / n), list = spiral(cols, rows), m = Math.floor(list.length * ease(.3, .97, u)); for (let i = 0; i < m; i++) box(list[i][0] * n, list[i][1] * n, n, n, i > m - 7 ? '#ffcd42' : '#05060f');
  } else { // si apre sul gioco, a forma di spicchio
    const q = ease(CUE.buio, CUE.fine, t); root.style.background = 'transparent'; c.clearRect(0, 0, W, H); box(0, 0, W, H, '#05060f'); c.globalCompositeOperation = 'destination-out'; const r = q * H * 1.7; c.beginPath(); c.moveTo(W / 2 - r * .62, H * .46 - r * .5); c.quadraticCurveTo(W / 2, H * .46 - r * .74, W / 2 + r * .62, H * .46 - r * .5); c.lineTo(W / 2, H * .46 + r * .75); c.fill(); c.globalCompositeOperation = 'source-over'; if (t >= CUE.fine) return done();
  }
  requestAnimationFrame(show);
}
let memo; function spiral(w, h) { if (memo && memo.k === w + 'x' + h) return memo; const o = []; let a = 0, b = 0, p = w - 1, q = h - 1; while (a <= p && b <= q) { for (let x = a; x <= p; x++) o.push([x, b]); b++; for (let y = b; y <= q; y++) o.push([p, y]); p--; if (b <= q) for (let x = p; x >= a; x--) o.push([x, q]); q--; if (a <= p) for (let y = q; y >= b; y--) o.push([a, y]); a++; } o.k = w + 'x' + h; return memo = o; }
size(); requestAnimationFrame(show);
window.Ingresso = { salta: done, tempo(v) { state = 'scena'; t = v; }, get stato() { return state; } };
})();
