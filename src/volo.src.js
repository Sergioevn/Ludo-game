// IL VOLO — scena 3D a bassa risoluzione (effetto pixel), pensata per stupire, non per sfidare.
// Si ricompila con: npx esbuild volo.src.js --bundle --minify --format=iife --outfile=../dist/volo.js
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

// ====== TESTI (qui si cambiano le frasi) ======
const TXT = {
  luogo: 'POSILLIPO · SUL TETTO',
  titolo: 'In volo con Zefira',
  invito: 'Tieniti forte e goditi il panorama. Se vuoi, trascina il dito per virare.',
  parti: 'Decolla',
  aiuto: 'Trascina il dito per virare',
  discesa: 'Si scende… non sbirciare!',
  fineLuogo: 'CAIAZZO',
  fineTitolo: 'Pepe in Grani',
  fine: 'Ludo, dopo tutte queste pizze virtuali, direi che è ora di assaggiarle davvero. Ti regalo una degustazione per noi due. ♥',
  ancora: 'Rivola', palestra: 'Palestra'
};
const DUR = 34, DIVE = 29.5, SPEED = 26;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 5) * .17;

// ---------- terreno: mare con isolotti, poi colline ----------
const isles = [[-62, 95, 30, 26], [74, 165, 38, 32], [-95, 215, 44, 34], [48, 60, 13, 12]];
function height(x, d) {
  let h = -7;
  for (const [ix, id, r, top] of isles) { const q = Math.hypot(x - ix, d - id) / r; h = Math.max(h, -7 + (top + 7) * (1 - q * q) * (.65 + .6 * noise(x * .09, d * .09))); }
  const land = smooth(270, 350, d + 70 * (noise(x * .018, 3) - .5));
  if (land > 0) {
    const valley = .22 + .78 * smooth(8, 115, Math.abs(x - 14 * Math.sin(d * .012)));
    h = Math.max(h, lerp(-7, 3 + 46 * fbm(x * .017, d * .017) * valley, land));
  }
  return h;
}

// ---------- colori del cielo nel tempo ----------
const C = h => new THREE.Color(h);
const keys = [
  { t: 0, top: C('#3d7fd0'), mid: C('#9cc6e6'), hor: C('#ffdca6'), sun: C('#fff2c4'), light: C('#ffe3b0'), amb: C('#7d8fc0'), cloud: C('#fff6e6'), shade: C('#c7a9cf'), sea: C('#1f7fa8') },
  { t: 11, top: C('#5a4fae'), mid: C('#d9799a'), hor: C('#ffb060'), sun: C('#ffe29a'), light: C('#ffb27c'), amb: C('#76609f'), cloud: C('#ffdcb8'), shade: C('#b2669a'), sea: C('#39599c') },
  { t: 18, top: C('#232360'), mid: C('#7b3f8c'), hor: C('#ff7f5e'), sun: C('#ff9a62'), light: C('#d9788c'), amb: C('#55498a'), cloud: C('#d98aa8'), shade: C('#54407f'), sea: C('#262f6b') },
  { t: 24, top: C('#080d2c'), mid: C('#1b2560'), hor: C('#45508f'), sun: C('#c9d6ff'), light: C('#6f82c8'), amb: C('#343d78'), cloud: C('#7484c4'), shade: C('#262e62'), sea: C('#111a46') },
  { t: 99, top: C('#080d2c'), mid: C('#1b2560'), hor: C('#45508f'), sun: C('#c9d6ff'), light: C('#6f82c8'), amb: C('#343d78'), cloud: C('#7484c4'), shade: C('#262e62'), sea: C('#111a46') }];
const U = { time: { value: 0 }, night: { value: 0 }, sunDir: { value: new THREE.Vector3() }, sunY: { value: 0 }, fogD: { value: .0052 } };
for (const k of ['top', 'mid', 'hor', 'sun', 'light', 'amb', 'cloud', 'shade', 'sea']) U[k] = { value: new THREE.Color() };
function palette(t) {
  let i = 0; while (t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], f = smooth(a.t, b.t, t);
  for (const k in a) if (k !== 't') U[k].value.lerpColors(a[k], b[k], f);
  U.night.value = smooth(15, 23, t);
  const alt = lerp(.26, -.16, smooth(0, 21, t));
  U.sunDir.value.set(-.12, alt, -1).normalize();
}
const FOG = `uniform vec3 hor,mid;uniform float fogD;vec3 fog(vec3 c,vec3 w){float d=distance(w,cameraPosition);float f=1.-exp(-pow(d*fogD,1.7));return mix(c,mix(hor,mid,.25),f);}`;

function mat(vs, fs, o = {}) {
  const { uniforms, ...rest } = o;
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: vs, fragmentShader: fs, ...rest });
}

function makeSky() {
  const m = mat(`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    `varying vec3 d;uniform vec3 top,mid,hor,sun,sunDir;uniform float night,time;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){vec3 n=normalize(d);float y=n.y;
      vec3 c=mix(hor,mid,smoothstep(-.02,.28,y));c=mix(c,top,smoothstep(.2,.75,y));
      float s=max(dot(n,sunDir),0.);float day=1.-night;
      c+=sun*(pow(s,9.)*.28+pow(s,60.)*.35)*day;
      c=mix(c,sun*1.05,smoothstep(.9962,.9972,s)*day);
      // luna
      vec3 md=normalize(vec3(.13,.36,-1.));float ms=dot(n,md);
      c+=vec3(.55,.62,.95)*(pow(max(ms,0.),40.)*.3+pow(max(ms,0.),400.)*.35)*night;
      float disc=smoothstep(.9975,.9980,ms)*night;vec3 md2=normalize(vec3(.095,.385,-1.));
      disc*=1.-smoothstep(.9975,.9980,dot(n,md2));c=mix(c,vec3(1.,.97,.86),disc);
      // stelle e via lattea
      vec2 q=vec2(atan(n.x,-n.z),asin(clamp(y,-1.,1.)))*62.;vec2 g=floor(q);float r=h(g);
      vec2 o=fract(q)-.5-(vec2(h(g+3.),h(g+7.))-.5)*.6;
      float band=exp(-pow((n.x*.75+n.y*.62-.32)*5.,2.));
      float st=step(.88-band*.2,r)*smoothstep(.17,.05,length(o))*(.55+.45*sin(time*2.+r*90.));
      c+=(st*mix(vec3(.75,.85,1.),vec3(1.,.9,.7),h(g+1.))+band*vec3(.16,.13,.3)*.8)*night*smoothstep(-.02,.2,y);
      gl_FragColor=vec4(c,1.);}`, { side: THREE.BackSide, depthWrite: false });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

function makeSea() {
  const g = new THREE.PlaneGeometry(1400, 1000); g.rotateX(-Math.PI / 2); g.translate(0, 0, -300);
  return new THREE.Mesh(g, mat(`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `varying vec3 w;uniform vec3 sea,sun,sunDir;uniform float time,night;${FOG}
    void main(){vec2 p=w.xz;float far=distance(w,cameraPosition);
      float a=sin(p.x*.35+time*1.1+sin(p.y*.21)*2.)+sin(p.y*.55-time*1.4+sin(p.x*.17)*2.5);
      float b=sin(p.x*1.3-time*2.1+p.y*.4)+sin(p.y*1.7+time*1.8+sin(p.x*.6));
      vec3 v=normalize(cameraPosition-w);float fr=pow(1.-max(v.y,0.),3.);
      vec3 c=mix(sea*.8,mix(hor,mid,.5),fr*.75);c+=.035*a;
      vec3 r=reflect(-v,normalize(vec3(a*.05+b*.045,1.,b*.06)));
      float s=max(dot(r,normalize(sunDir+vec3(0.,.03,0.))),0.);
      c+=sun*(pow(s,40.)*.5+step(.985,s)*.5*smoothstep(25.,90.,far))*(1.-night);
      c+=step(1.72,b+a*.12)*.13*exp(-far*.012);
      gl_FragColor=vec4(fog(c,w),1.);}`));
}

function makeLand() {
  const W = 420, L = 1250, S = 6, nx = W / S, nz = L / S | 0, pos = [], P = (i, j) => { const x = i * S - W / 2 + (hash(i, j) - .5) * 3, d = j * S + (hash(j, i) - .5) * 3; return [x, height(x, d), -d]; };
  const grid = []; for (let j = 0; j <= nz; j++) { grid.push([]); for (let i = 0; i <= nx; i++) grid[j].push(P(i, j)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i], d = grid[j + 1][i + 1];
    if (Math.max(a[1], b[1], c[1], d[1]) < -.5) continue;
    pos.push(...a, ...b, ...d, ...a, ...d, ...c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = mat(`varying vec3 w,n;void main(){w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `varying vec3 w,n;uniform vec3 light,amb,sunDir;uniform float night;${FOG}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*4375.85);}
    void main(){vec3 N=normalize(n);
      vec2 q=mat2(.86,.5,-.5,.86)*w.xz;vec2 cell=floor(q/vec2(17.,12.));float r=h(cell),k=h(cell+5.);
      vec3 c=mix(vec3(.30,.47,.22),vec3(.52,.58,.27),k);
      if(r>.72)c=vec3(.80,.68,.34);else if(r<.22)c=vec3(.20,.37,.20);
      float s=r>.45&&r<.72?step(.0,sin((k>.5?q.x:q.y)*2.4)):0.;c=mix(c,vec3(.45,.36,.24),s*.6);
      vec2 e=fract(q/vec2(17.,12.));c*=(e.x<.04||e.y<.05)?.72:1.;
      float slope=1.-N.y;c=mix(c,vec3(.72,.63,.54),smoothstep(.32,.5,slope));
      c=mix(vec3(.95,.83,.62),c,smoothstep(.6,1.6,w.y));
      vec3 sd=normalize(vec3(sunDir.x-.5,max(sunDir.y,.0)+.45,sunDir.z*.5));
      float l=max(dot(N,sd),0.);l=floor(l*5.+.5)/5.;
      c*=amb*1.05+light*l*.95;
      gl_FragColor=vec4(fog(c,w),1.);}`);
  return new THREE.Mesh(g, m);
}

// geometrie con attributo "part": 0 colore istanza, 1 tetto, 2 finestra, 3 tronco
function part(g, p) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(p), 1)); return g; }
function join(list) {
  const g = new THREE.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['part', 1]]) { const a = []; for (const q of list) a.push(...q.attributes[k].array); g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); }
  return g;
}
const objMat = () => mat(`attribute float part;varying float p;varying vec3 w,n,col;void main(){p=part;col=instanceColor;w=(instanceMatrix*vec4(position,1.)).xyz;n=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  `varying float p;varying vec3 w,n,col;uniform vec3 light,amb,sunDir;uniform float night;${FOG}
  void main(){vec3 c=p<.5?col:p<1.5?vec3(.80,.36,.22):p<2.5?vec3(.25,.27,.38):vec3(.4,.28,.2);
    vec3 sd=normalize(vec3(sunDir.x-.5,max(sunDir.y,.0)+.45,.35));
    c*=amb*1.15+light*max(dot(normalize(n),sd),0.);
    if(p>1.5&&p<2.5&&fract(sin(floor(w.x*.7)*12.9+floor(w.z*.7)*78.2)*437.5)>.22)c=mix(c,vec3(1.,.80,.40),night);
    gl_FragColor=vec4(fog(c,w),1.);}`);
function instanced(g, items) {
  const m = new THREE.InstancedMesh(g, objMat(), items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.y = q.r || 0; o.scale.set(q.sx, q.sy, q.sz ?? q.sx); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(q.c)); });
  m.frustumCulled = false; return m;
}
function glowTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, inner); g.addColorStop(.25, outer); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
function points(list, tex, size) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
  const m = new THREE.PointsMaterial({ map: tex, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

function makeVillages(scene) {
  const win = (x, y, z, ry) => { const g = new THREE.PlaneGeometry(.26, .32); g.rotateY(ry); g.translate(x, y, z); return part(g, 2); };
  const roof = new THREE.ConeGeometry(.82, .42, 4); roof.rotateY(Math.PI / 4); roof.translate(0, 1.21, 0);
  const base = new THREE.BoxGeometry(1, 1.6, 1); base.translate(0, .2, 0);
  const wins = []; for (const s of [-.24, .24]) for (const y of [.3, .72]) { wins.push(win(s, y, .51, 0), win(.51, y, s, Math.PI / 2), win(-.51, y, s, -Math.PI / 2)); }
  const house = join([part(base, 0), part(roof, 1), ...wins]);
  const list = [], lamps = [], walls = ['#fff0d2', '#ffd9a0', '#f7b58f', '#f3c5b5', '#fbe6b0', '#e9d6c4'];
  const add = (x, d, s, h, r) => list.push({ x, y: height(x, d), z: -d, sx: s, sy: h, r, c: walls[rnd() * walls.length | 0] });
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1, cx = side * (20 + rnd() * 38), cd = 365 + i * 42;
    for (let k = 0; k < 44; k++) {
      const a = k * 2.4, r = 2.6 * Math.sqrt(k + 1.5), x = cx + Math.cos(a) * r * 1.15, d = cd + Math.sin(a) * r;
      add(x, d, 2.1 + rnd() * 1.5, 2.2 + rnd() * 1.9, Math.round(rnd() * 3) * .35 - .5);
      if (k % 2) lamps.push([x + 2, height(x, d) + 3, -d + 2]);
    }
    add(cx, cd, 2.6, 9.5, 0);
  }
  for (const [x, d] of [[-55, 88], [-60, 97], [-51, 97], [70, 158], [76, 168], [66, 170]]) add(x, d, 3, 3, .3);
  for (let i = 0; i < 260; i++) { const x = (rnd() - .5) * 260, d = 360 + rnd() * 700; lamps.push([x, height(x, d) + 1.6, -d]); }
  scene.add(instanced(house, list));
  const cy = new THREE.ConeGeometry(.5, 3.4, 5); cy.translate(0, 1.9, 0);
  const cyp = join([part(cy, 0)]);
  const ol = new THREE.IcosahedronGeometry(1, 0); ol.scale(1, .8, 1); ol.translate(0, 1.35, 0); const tr = new THREE.BoxGeometry(.25, 1.2, .25); tr.translate(0, .4, 0);
  const olive = join([part(ol, 0), part(tr, 3)]);
  const A = [], B = [];
  for (let i = 0; i < 5200; i++) {
    const x = (rnd() - .5) * 300, d = 50 + rnd() * 1050, y = height(x, d); if (y < 1.6 || noise(x * .05, d * .05) < .47) continue;
    const s = .8 + rnd() * .9;
    if (rnd() < .22) A.push({ x, y, z: -d, sx: s * 1.2, sy: s * 1.4, c: '#2f5a3c' }); else B.push({ x, y, z: -d, sx: s * 1.25, sy: s * 1.2, r: rnd() * 6, c: rnd() < .5 ? '#7f9a5a' : '#4f7f42' });
  }
  scene.add(instanced(cyp, A), instanced(olive, B));
  const l = points(lamps, glowTex('rgba(255,240,190,1)', 'rgba(255,170,70,.55)'), 3.2); scene.add(l); return l;
}

// ---------- nuvole ----------
function cloudTex(k) {
  const S = 96, c = document.createElement('canvas'); c.width = S; c.height = 64; const x = c.getContext('2d'), im = x.createImageData(S, 64), b = [];
  for (let i = 0; i < 11; i++) { const u = i / 10; b.push([14 + u * 68, 44 - Math.sin(u * Math.PI) * (10 + rnd() * 16), 8 + Math.sin(u * Math.PI) * (7 + rnd() * 7)]); }
  for (let j = 0; j < 64; j++) for (let i = 0; i < S; i++) {
    let a = 0, l = 0; for (const [p, q, r] of b) { const dx = (i - p) / r, dy = (j - q) / r, e = 1 - dx * dx - dy * dy; if (e > a) { a = e; } if (e > 0) l = Math.max(l, clamp(.5 - dy * .55 - dx * .12)); }
    const fl = clamp((57 - j) / 9), n = fbm(i * .13 + k * 20, j * .16) - .42, v = a * 2.6 * fl + n * 1.1, o = (j * S + i) * 4;
    im.data[o] = Math.round(clamp(l + n * .5) * 5) / 5 * 255; im.data[o + 3] = clamp(Math.round(v * 4) / 4) * 255 * clamp(Math.min(i, S - 1 - i) / 5) * clamp(j / 4);
  }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; return t;
}
function makeClouds(scene) {
  const all = [];
  for (let i = 0; i < 170; i++) { const d = 215 + rnd() * 215; all.push([(rnd() - .5) * 270, 20 + rnd() * 6 - 5 * Math.abs(d - 320) / 110, d, 24 + rnd() * 26]); }   // mare di nuvole
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; all.push([s * (48 + rnd() * 95), 44 + rnd() * 26, 90 + i * 38, 42 + rnd() * 34]); }    // torri ai lati
  for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1; all.push([s * (13 + rnd() * 8), 36 + rnd() * 8, 236 + i * 21, 13 + rnd() * 8]); }       // sfiorate da vicino
  for (let i = 0; i < 60; i++) all.push([(rnd() - .5) * 170, 8 + rnd() * 34, 850 + rnd() * 120, 34 + rnd() * 24]);                                  // discesa
  all.sort((a, b) => b[2] - a[2]);
  const quad = new THREE.PlaneGeometry(1, .66), per = 4;
  // quattro texture, un solo ordine di profondità: gruppi consecutivi per fascia
  const bands = 24, texs = Array.from({ length: per }, (_, k) => cloudTex(k));
  for (let b = 0; b < bands; b++) {
    const part = all.slice(Math.floor(b * all.length / bands), Math.floor((b + 1) * all.length / bands));
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
    g.setAttribute('inst', new THREE.InstancedBufferAttribute(new Float32Array(part.flatMap(q => [q[0], q[1], -q[2], q[3]])), 4)); g.instanceCount = part.length;
    const m = mat(`attribute vec4 inst;varying vec2 v;varying vec3 w;varying float near;uniform float time;void main(){float f=fract(sin(inst.x*3.7)*91.);v=vec2(f>.5?uv.x:1.-uv.x,uv.y);
      vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);w=inst.xyz+r*position.x*inst.w+vec3(0.,1.,0.)*position.y*inst.w;w.x+=sin(time*.2+inst.x)*1.5;
      vec4 e=viewMatrix*vec4(w,1.);near=-e.z;gl_Position=projectionMatrix*e;}`,
      `varying vec2 v;varying vec3 w;varying float near;uniform sampler2D tex;uniform vec3 cloud,shade;${FOG}void main(){vec4 q=texture2D(tex,v);float a=q.a*smoothstep(3.,20.,near)*.93;if(a<.02)discard;
      vec3 c=mix(shade,cloud,q.r);float d=distance(w,cameraPosition);c=mix(c,mix(hor,mid,.25),1.-exp(-pow(d*fogD*.8,1.7)));gl_FragColor=vec4(c,a);}`,
      { uniforms: { tex: { value: texs[b % per] } }, transparent: true, depthWrite: false });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1 + b; scene.add(o);
  }
}

// ---------- Zefira: razza del vento, creatura originale ----------
const NU = 44, NV = 16;
function makeZefira() {
  const grp = new THREE.Group(), N = (NU + 1) * (NV + 1), pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), side = new Float32Array(N * 2), idx = [];
  for (let s = 0; s < 2; s++) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = s * N + j * (NU + 1) + i; uv[k * 2] = i / NU * 2 - 1; uv[k * 2 + 1] = j / NV; side[k] = s; }
  for (let s = 0; s < 2; s++) for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = s * N + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; s ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('under', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
  const m = mat(`attribute float under;varying float b;varying vec2 v;varying vec3 n,w;void main(){b=under;v=uv;n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `varying float b;varying vec2 v;varying vec3 n,w;uniform vec3 light,amb,sunDir,hor;uniform float night,time;
    void main(){float u=abs(v.x);vec3 N=normalize(n);
      vec3 c=mix(vec3(.93,.38,.30),vec3(1.,.66,.30),smoothstep(.1,.75,u));c=mix(c,vec3(1.,.87,.52),smoothstep(.72,1.,u));
      c=mix(c,vec3(.55,.16,.34),smoothstep(.16,.0,u)*.75);
      float edge=smoothstep(.86,1.,v.y)+smoothstep(.07,0.,v.y);c=mix(c,vec3(1.,.90,.62),clamp(edge,0.,1.)*.85);
      if(b>.5)c=vec3(1.,.93,.80);
      vec3 sd=normalize(vec3(sunDir.x-.4,max(sunDir.y,0.)+.7,-.25));float l=.5+.5*dot(N,sd);l=floor(l*6.+.5)/6.;
      vec3 o=c*(amb*.75+light*l*.85+.12);
      vec3 V=normalize(cameraPosition-w);o+=hor*pow(1.-abs(dot(N,V)),3.)*.35;
      // macchie di luce lungo le ali
      vec2 q=vec2(u*9.,v.y*5.);vec2 f=fract(q)-.5;vec2 id=floor(q);float r=fract(sin(id.x*41.3+id.y*17.7)*733.);
      float sp=smoothstep(.12+.2*r,.05,length(f*vec2(1.1,.9)))*step(.45,r)*step(b,.5)*step(.12,u);
      float puls=.65+.35*sin(time*2.4-u*7.);o=mix(o,vec3(1.,.96,.72),sp*(.35+.65*night)*puls);
      o+=vec3(1.,.62,.25)*night*(sp*.4+smoothstep(.9,1.,v.y)*.45*puls);
      gl_FragColor=vec4(o,1.);}`, { side: THREE.DoubleSide });
  const body = new THREE.Mesh(g, m); body.frustumCulled = false; grp.add(body);

  // code a nastro
  const tails = [-1, 0, 1].map(k => { const n = 26, tg = new THREE.BufferGeometry(), p = new Float32Array((n + 1) * 2 * 3), a = new Float32Array((n + 1) * 2), ix = []; for (let i = 0; i <= n; i++) { a[i * 2] = a[i * 2 + 1] = i / n; if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } tg.setAttribute('position', new THREE.BufferAttribute(p, 3)); tg.setAttribute('a', new THREE.BufferAttribute(a, 1)); tg.setIndex(ix);
    const o = new THREE.Mesh(tg, mat(`attribute float a;varying float t;void main(){t=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying float t;uniform vec3 light;uniform float night;void main(){vec3 c=mix(vec3(.93,.42,.32),vec3(1.,.9,.6),t);gl_FragColor=vec4(c*mix(light+.15,vec3(1.),max(night,t*.6)),1.-pow(t,4.));}`, { side: THREE.DoubleSide, transparent: true })); o.frustumCulled = false; o.renderOrder = 40; grp.add(o); return { k, n, tg, p }; });

  // corna morbide sul davanti
  const flat = c => mat(`varying vec3 n;void main(){n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec3 n;uniform vec3 light,amb,col;void main(){gl_FragColor=vec4(col*(amb*.8+light*(.45+.5*max(n.y,0.))+.1),1.);}`, { uniforms: { col: { value: C(c) } } });
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.5, 7), flat('#ffb05a')); h.position.set(s * .75, .12, -3); h.rotation.set(-1.35, 0, s * .3); grp.add(h);
    const e = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), flat('#2b1a35')); e.position.set(s * 1.02, .32, -2.25); grp.add(e); }

  // Ludo (gli stessi sprite del gioco)
  const spr = grid => { const c = document.createElement('canvas'); c.width = 16; c.height = 22; const x = c.getContext('2d'); grid.forEach((r, j) => [...r].forEach((z, i) => { if (PAL[z]) { x.fillStyle = PAL[z]; x.fillRect(i, j, 1, 1); } })); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  const tb = spr(BACK), ts = spr(SIDE), ludo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tb, alphaTest: .5, transparent: false })); ludo.scale.set(1.6, 2.2, 1); ludo.center.set(.5, .06); ludo.position.set(0, .5, .1); grp.add(ludo);

  const edge = u => { const a = Math.abs(u); return [lerp(-2.6, 1.7, Math.pow(a, 1.55)) - .5 * Math.exp(-a * a * 60), lerp(2.3, 2.35, a) - 1.25 * Math.sin(Math.pow(a, .8) * Math.PI) * .9]; };
  const wing = (u, t, amp) => { const a = Math.abs(u), ph = t * 3.1 - a * 1.5; return { y: amp * (1.95 * Math.pow(a, 1.45) * Math.sin(ph) + .55 * a * a), x: Math.sign(u) * (6.4 * a - .85 * amp * a * a * Math.abs(Math.sin(ph))) }; };
  return { grp, ludo, tb, ts, tip: (s, t, amp) => { const w = wing(s, t, amp); return new THREE.Vector3(w.x, w.y, 2); },
    update(t, amp) {
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU * 2 - 1, v = j / NV, a = Math.abs(u), w = wing(u, t - v * .16, amp), [z0, z1] = edge(u), k = j * (NU + 1) + i;
        const th = (.62 * Math.exp(-a * a * 16) + .13 * (1 - a)) * Math.pow(Math.sin(Math.PI * clamp(v * .93 + .035)), .6);
        for (let s = 0; s < 2; s++) { const o = (s * N + k) * 3; pos[o] = w.x; pos[o + 1] = w.y + (s ? -th * .7 : th); pos[o + 2] = lerp(z0, z1, v); }
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
      for (const T of tails) { const L = T.k ? 5.5 : 9; for (let i = 0; i <= T.n; i++) { const f = i / T.n, wd = (T.k ? .13 : .2) * (1 - f * .75), x = T.k * (.55 + f * 1.3) + Math.sin(t * 2.2 - f * 5 + T.k) * f * .7, y = Math.sin(t * 3.1 - 1 - f * 4) * f * .75 + .05, z = 2 + f * L; for (let s = 0; s < 2; s++) { const o = (i * 2 + s) * 3; T.p[o] = x + (s ? wd : -wd); T.p[o + 1] = y; T.p[o + 2] = z; } } T.tg.attributes.position.needsUpdate = true; }
      ludo.position.y = .5 + Math.sin(t * 3.1 - .6) * .07;
    } };
}
const PAL = { k: '#21172a', h: '#46262a', m: '#743c2c', l: '#a45b33', f: '#f9ba82', p: '#eb8965', r: '#f64421', g: '#ffd63c', s: '#59c6ee', b: '#187dbc', d: '#253049', a: '#545f2d', v: '#868549', w: '#fff8e4' };
const FEET = ['....kaakkaak....', '....kaakkaak....', '....kwwkkwwk....', '....kkkkkkkk....'];
const BACK = ['.....kkkkkk.....', '...kkhhmmhhkk...', '..khhmmllmmhhk..', '.khhmmmmlmmhhhk.', '.khmmhhhhhmhhhk.', '.khmhhmmhhmmhhk.', 'khhhmhmmhhmmhhhk', 'khhmhmhhmmhhmhhk', 'khghhmhhhmhhhghk', 'khhhhmhhmhhhmhhk', 'khhmhhhhmhmmhhhk', 'khhhmhhmhhhhhmmk', 'khhhhmhhhhmhhmhk', 'khkfkhmhkhhksmhk', '.kkfkkhkkkskfhk.', '..kfkdddssdkfk..', '..kkkaasbaakk...', '...kkvskkvvkk...', ...FEET];
const SIDE = ['.....kkkkkk.....', '...kkhhmmhhkk...', '..khhmmllmmhhk..', '.khhmmhhmmlmhhk.', '.khmmhhhhhmmhhk.', '.khmhhhhhhhffpk.', 'khhhhmhhhhfffpk.', 'khhhmmhhhfkkffk.', 'khhhhhhhgfkkffk.', 'khhmhhhggfffppfk', 'khhmhhhhhfffffk.', 'khhhmhhhfkkffk..', 'khhhhmhhdkskk...', 'khhhhhhhfksdk...', '.khmhkkkfksdk...', '..kkkddkfksbk...', '....kaakkssbk...', '....kvvkkvak....', ...FEET];

// ---------- musica originale, sintetizzata ----------
function music(ac) {
  if (!ac) return () => {};
  const out = ac.createGain(), t0 = ac.currentTime + .15, hz = n => 440 * 2 ** ((n - 69) / 12); out.gain.setValueAtTime(.0001, t0 - .1); out.gain.exponentialRampToValueAtTime(.5, t0 + 2.5);
  const del = ac.createDelay(1), fb = ac.createGain(); del.delayTime.value = .375; fb.gain.value = .34; out.connect(ac.destination); out.connect(del); del.connect(fb); fb.connect(del); fb.connect(ac.destination);
  const note = (n, at, len, vol, type) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz(n); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(.6, len * .25)); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g); g.connect(out); o.start(at); o.stop(at + len + .05); };
  const chords = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 57, 61, 64, 71]], bar = 3;
  const mel = [[78, 0, 1.5], [76, 1.5, .75], [74, 2.25, .75], [73, 0, 2.2], [74, 0, 1.1], [79, 1.1, 1.8], [76, 0, 2.7]], owner = [0, 0, 0, 1, 2, 2, 3];
  for (let b = 0; b < 15; b++) { const c = chords[b % 4], at = t0 + b * bar;
    note(c[0], at, bar * 1.15, .10, 'triangle'); for (const n of c.slice(1, 4)) note(n, at, bar * 1.2, .028, 'sawtooth');
    for (let i = 0; i < 8; i++) note(c[1 + [0, 2, 1, 3, 2, 3, 1, 2][i]] + 12, at + i * bar / 8, .5, .035, 'triangle');
    if (b >= 3) mel.forEach(([n, o, l], i) => { if (owner[i] === b % 4) note(n + (b > 8 && b < 11 ? 0 : 0), at + o, l, .055, 'sine'); }); }
  return () => { try { const n = ac.currentTime; out.gain.cancelScheduledValues(n); out.gain.setTargetAtTime(0, n, .5); fb.gain.setTargetAtTime(0, n, .5); } catch {} };
}

// ---------- pagina ----------
const CSS = `#volo{position:fixed;inset:0;z-index:50;background:#14192f;overflow:hidden;color:#192041;font:bold 16px monospace;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
#volo *{box-sizing:border-box}#volo>canvas,#volo .fin{position:absolute;inset:0;width:100%;height:100%}#volo>canvas{image-rendering:pixelated}
#volo .fin{opacity:0;overflow:hidden;background:#120d22}#volo .fin img{width:100%;height:100%;object-fit:cover;object-position:50% 40%;transform-origin:50% 62%;transform:scale(2.7);filter:blur(9px) brightness(.55)}
#volo .fin.on{opacity:1}#volo .fin.on img{transform:scale(1);filter:none;transition:transform 6.5s cubic-bezier(.45,.02,.2,1),filter 2.6s ease-out}
#volo .fin i{position:absolute;top:-4%;width:9px;height:7px;background:#ff5fa8;border-radius:60% 0;animation:petalo linear infinite}@keyframes petalo{to{transform:translate(70px,108vh) rotate(720deg)}}
#volo .velo{position:absolute;inset:0;background:#dfe3f7;opacity:0;pointer-events:none}
#volo .msg{position:absolute;left:0;right:0;bottom:9%;text-align:center;color:#fff9df;font-size:17px;text-shadow:0 2px 0 #18203b,0 0 12px #18203b;opacity:0;transition:opacity .7s;pointer-events:none}
#volo section{position:absolute;z-index:3;left:50%;translate:-50% 0;bottom:calc(16px + env(safe-area-inset-bottom));width:min(92vw,420px);border:4px solid #18203b;background:#fff3d4;border-radius:15px;padding:14px 15px 17px;text-align:center;box-shadow:0 5px #18203b;transition:transform .9s cubic-bezier(.2,1.3,.4,1),opacity .5s}
#volo section.giu{transform:translateY(130%);opacity:0;pointer-events:none}#volo small{font-size:13px;letter-spacing:1px;color:#a03124}#volo h1{font-size:27px;letter-spacing:-1px;margin:5px 0}#volo p{font:600 16px/1.35 system-ui;margin:4px 0 14px}
#volo button,#volo a{display:inline-block;font:bold 16px monospace;background:#ffcd42;color:#192041;padding:10px 16px;border:4px solid #192041;box-shadow:0 4px #192041;border-radius:11px;text-decoration:none;margin:0 4px;cursor:pointer}#volo a{background:#fffaf0}`;
let ui, W3, ac, stopMusic = () => {}, state = 'off', T = 0, last = 0, clock = 0, steer = { x: 0, y: 0, tx: 0, ty: 0 }, drag = null, slow = 0, res = 540;

function build() {
  if (ui) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const root = document.createElement('div'); root.id = 'volo';
  root.innerHTML = '<canvas></canvas><div class="fin"><img alt="Un tavolo per due sotto l\'insegna Pepe in Grani" src="art/cortile.webp"></div><div class="velo"></div><div class="msg" role="status"></div><section class="giu" aria-live="polite"><small></small><h1></h1><p></p><button></button><a href="./index.html#palestra"></a></section>';
  document.body.append(root); const q = s => root.querySelector(s);
  ui = { root, cv: q('canvas'), fin: q('.fin'), velo: q('.velo'), msg: q('.msg'), card: q('section'), sm: q('small'), h: q('h1'), p: q('p'), btn: q('button'), a: q('a') };
  for (let i = 0; i < 16; i++) { const e = document.createElement('i'); e.style.cssText = `left:${i * 6.3 - 6}%;animation-duration:${7 + (i * 37 % 6)}s;animation-delay:${-(i * 53 % 11)}s;opacity:${.55 + (i % 4) * .12}`; ui.fin.append(e); }
  ui.a.textContent = TXT.palestra; ui.btn.onclick = () => begin();
  root.onpointerdown = e => { if (state !== 'fly') return; try { ac?.resume(); } catch {} drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: steer.tx, sy: steer.ty }; };
  root.onpointermove = e => { if (drag?.id !== e.pointerId) return; steer.tx = clamp(drag.sx + (e.clientX - drag.x) / 110, -1, 1); steer.ty = clamp(drag.sy - (e.clientY - drag.y) / 150, -1, 1); };
  root.onpointerup = root.onpointercancel = () => { drag = null; };
  window.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k && state === 'fly') { steer.tx = clamp(steer.tx + k[0] * .3, -1, 1); steer.ty = clamp(steer.ty + k[1] * .3, -1, 1); } });
  window.addEventListener('resize', size);
  document.addEventListener('visibilitychange', () => { try { if (document.hidden) ac?.suspend(); else ac?.resume(); } catch {} });
  try { W3 = world(); size(); } catch (e) { console.warn('3D non disponibile', e); W3 = null; }
}
function size() {
  if (!W3) return; const w = ui.root.clientWidth || innerWidth, h = ui.root.clientHeight || innerHeight, k = res / Math.max(w, h) ;
  W3.r.setSize(Math.round(w * k), Math.round(h * k), false); W3.cam.aspect = w / h; W3.cam.fov = w < h ? 66 : 50; W3.cam.updateProjectionMatrix();
}
function world() {
  seed = 7;
  const r = new THREE.WebGLRenderer({ canvas: ui.cv, antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, .56, .3, 900), sea = makeSea(), z = makeZefira();
  scene.add(makeSky(), sea, makeLand(), z.grp); const lamps = makeVillages(scene); makeClouds(scene);
  // lanterne di carta che salgono nella notte
  const lan = []; for (let i = 0; i < 190; i++) { const d = 505 + rnd() * 330, s = rnd() < .5 ? -1 : 1; lan.push([s * (5 + rnd() * 48), 15 + rnd() * 38, -d]); }
  const lanterns = points(lan, glowTex('rgba(255,250,215,1)', 'rgba(255,150,50,.75)'), 3.6); lanterns.renderOrder = 30; scene.add(lanterns);
  // stormo
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.35, 0, 0, .3, -1.3, 0, .25, 0, 0, -.35, 1.3, 0, .25, 0, 0, .3], 3));
  const birds = Array.from({ length: 11 }, (_, i) => { const m = new THREE.Mesh(bg.clone(), new THREE.MeshBasicMaterial({ color: '#fff7e6', side: THREE.DoubleSide })); const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1; m.userData = { x: s * k * 1.9, z: k * 1.7, p: i * .7 }; m.frustumCulled = false; scene.add(m); return m; });
  // scie dalle punte delle ali
  const TN = 40, trails = [-1, 1].map(s => { const g = new THREE.BufferGeometry(), p = new Float32Array(TN * 6), a = new Float32Array(TN * 2), ix = []; for (let i = 0; i < TN; i++) { a[i * 2] = a[i * 2 + 1] = i / (TN - 1); if (i < TN - 1) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    const o = new THREE.Mesh(g, mat(`attribute float a;varying float t;void main(){t=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `varying float t;uniform float night;void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(1.,.78,.42),night),(1.-t)*(.3+.4*night));}`, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.frustumCulled = false; o.renderOrder = 41; scene.add(o); return { s, g, p, pts: [] }; });
  return { r, scene, cam, sea, z, lamps, lanterns, lan, birds, trails, look: new THREE.Vector3() };
}
const ALT = [[0, 9], [3, 7], [6, 11], [9.5, 33], [14.5, 35], [18, 31], [22, 29], [27, 33], [30, 38], [34, 26]];
function alt(t) { let i = 0; while (i < ALT.length - 2 && t > ALT[i + 1][0]) i++; return lerp(ALT[i][1], ALT[i + 1][1], smooth(ALT[i][0], ALT[i + 1][0], t)); }
const pathX = t => 7 * Math.sin(t * .42) * smooth(2, 6, t);
// camera: angolo attorno a Zefira (0 = da dietro), distanza, altezza
const CAM = [[0, 2.35, 11, 1.2], [2.2, 1.7, 11, 1.8], [6, .0, 11.5, 3.6], [11, .0, 11, 3.4], [13.4, -.75, 14, 5], [16.5, .0, 12, 4], [20, .32, 12, 3.4], [25, -.12, 12.5, 4.2], [29, 0, 11, 4], [34, 0, 8, 5]];
function camAt(t) { let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++; const f = smooth(CAM[i][0], CAM[i + 1][0], t); return [1, 2, 3].map(k => lerp(CAM[i][k], CAM[i + 1][k], f)); }

function draw(t, dt) {
  const { r, scene, cam, sea, z, lamps, lanterns, birds, trails, look } = W3;
  U.time.value = clock; palette(t);
  const k = 1 - Math.exp(-2.6 * dt); steer.x += (steer.tx - steer.x) * k; steer.y += (steer.ty - steer.y) * k; if (!drag) { steer.tx *= Math.exp(-.5 * dt); steer.ty *= Math.exp(-.5 * dt); }
  const px = pathX(t) + steer.x * 6.5, py = alt(t) + steer.y * 3.2, pz = -t * SPEED, vy = (alt(t + .2) - alt(t - .2)) / .4, vx = (pathX(t + .2) - pathX(t - .2)) / .4;
  const amp = clamp(.72 + vy * .06, .38, 1.15);
  z.update(clock, amp); z.grp.position.set(px, py + Math.sin(clock * 3.1 + 2.6) * .28, pz);
  z.grp.rotation.set(clamp(vy * .035, -.4, .4) + steer.y * .1, -vx * .035 - (steer.tx - steer.x) * .25, -vx * .075 - (steer.tx - steer.x) * .75 - steer.x * .12);
  z.grp.updateMatrixWorld();
  let [an, di, he] = camAt(t); const tall = clamp(1.5 - cam.aspect, .75, 1), shake = 0; di *= 1.42 * tall; he = he * 1.5 * tall + .6;
  cam.position.set(px * .72 + Math.sin(an) * di, Math.max(py * 1 + he - steer.y * .8, 2.2), pz + Math.cos(an) * di);
  look.set(lerp(px, px * .85, .5), py + .9 + (1 - Math.min(1, Math.abs(an))) * .6 + shake, pz - 7 * Math.max(0, Math.cos(an))); cam.up.set(vx * .012 * Math.cos(an), 1, 0); cam.lookAt(look);
  const beside = Math.abs(Math.sin(an)) > .62; z.ludo.material.map = beside ? z.ts : z.tb; z.ludo.scale.x = beside && Math.sin(an) > 0 ? 1.6 : beside ? -1.6 : 1.6;
  { const c = U.light.value, a = U.night.value; z.ludo.material.color.setRGB(clamp(c.r * .8 + .3 - a * .02), clamp(c.g * .8 + .3), clamp(c.b * .8 + .3)); }
  sea.position.z = pz;
  lamps.material.opacity = smooth(14, 21, t) * .95; lanterns.material.opacity = smooth(17.5, 21, t);
  { const a = lanterns.geometry.attributes.position; W3.lan.forEach((q, i) => { a.array[i * 3] = q[0] + Math.sin(clock * .5 + i) * 1.2; a.array[i * 3 + 1] = q[1] + (t - 20) * (.4 + (i % 5) * .12); }); a.needsUpdate = true; }
  const bt = smooth(3.5, 7.5, t), bo = smooth(12.5, 16, t);
  birds.forEach((b, i) => { b.visible = t > 3 && t < 16.5; const u = b.userData; b.position.set(px * .6 + 11 - bt * 3.5 + u.x * (1 + bo) + bo * 45, py + 3.4 + Math.sin(clock + i) * .4 + bo * 16, pz - 13 + u.z + (1 - bt) * 42 - bo * 30); const f = Math.sin(clock * 9 + u.p) * .65, a = b.geometry.attributes.position; a.setY(2, f); a.setY(4, f); a.needsUpdate = true; b.material.color.copy(U.cloud.value).lerp(U.light.value, .2); });
  for (const T of trails) { const p = z.grp.localToWorld(z.tip(T.s, clock, amp)); T.pts.unshift(p); if (T.pts.length > 40) T.pts.pop(); for (let i = 0; i < 40; i++) { const q = T.pts[Math.min(i, T.pts.length - 1)], w = .05 * (1 - i / 40); for (let s = 0; s < 2; s++) { const o = (i * 2 + s) * 3; T.p[o] = q.x; T.p[o + 1] = q.y + (s ? w : -w); T.p[o + 2] = q.z; } } T.g.attributes.position.needsUpdate = true; }
  r.render(scene, cam);
}
function message(s) { if (s) ui.msg.textContent = s; ui.msg.style.opacity = s ? 1 : 0; }
function begin() {
  build(); clearTimeout(ui.timer); try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
  stopMusic(); stopMusic = music(ac); T = 0; steer = { x: 0, y: 0, tx: 0, ty: 0 }; if (W3) W3.trails.forEach(t => { t.pts = []; });
  ui.card.classList.add('giu'); ui.fin.classList.remove('on'); ui.velo.style.transition = 'none'; ui.velo.style.opacity = 1; ui.velo.style.background = '#fff3d8';
  state = 'fly'; loop(); if (!W3) reveal();
}
function reveal() {
  state = 'end'; message(''); ui.velo.style.background = '#dfe3f7'; ui.velo.style.opacity = 1;
  ui.timer = setTimeout(() => { ui.fin.classList.add('on'); ui.velo.style.transition = 'opacity 2.4s ease-in'; ui.velo.style.opacity = 0;
    ui.timer = setTimeout(() => { stopMusic(); ui.sm.textContent = TXT.fineLuogo; ui.h.textContent = TXT.fineTitolo; ui.p.textContent = TXT.fine; ui.btn.textContent = TXT.ancora; ui.card.classList.remove('giu'); }, 7600); }, 900);
}
let running = false;
function loop() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
function frame(now) {
  if (state === 'end' || state === 'off' || !W3) { running = false; return; }
  const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now; clock += dt;
  if (raw > .034 && raw < .3) { if (++slow > 50 && res > 330) { res -= 90; slow = 0; size(); } } else if (slow > 0) slow -= .5;
  if (state === 'fly') {
    T += dt; const v = Math.max(1 - smooth(0, 1.6, T), smooth(DUR - 2.6, DUR - .2, T)); ui.velo.style.opacity = v; if (T > 5) ui.velo.style.background = '#dfe3f7';
    message(T > 5.5 && T < 9.5 ? TXT.aiuto : T > DIVE - .3 && T < DUR - 1 ? TXT.discesa : '');
  }
  draw(state === 'fly' ? T : 7.6 + Math.sin(clock * .2) * .3, dt);
  if (state === 'fly' && T >= DUR) reveal();
  requestAnimationFrame(frame);
}
window.Volo = {
  start(audio) { ac = audio || ac; begin(); },
  intro() { build(); state = 'intro'; ui.sm.textContent = TXT.luogo; ui.h.textContent = TXT.titolo; ui.p.textContent = TXT.invito; ui.btn.textContent = TXT.parti; ui.card.classList.remove('giu'); loop(); },
  _test(t) { build(); state = 'off'; ui.card.classList.add('giu'); ui.velo.style.opacity = 0; clock = t; for (let i = 40; i >= 0; i--) { clock = t - i * .033; if (i < 40) draw(t - i * .033, .033); } }
};
