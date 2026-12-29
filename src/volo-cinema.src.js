// IL VOLO — scena 3D a bassa risoluzione (effetto pixel), pensata per stupire, non per sfidare.
// VERSIONE CINEMA (di prova). Il modello di Lugia, le animazioni, la musica e il finale sono quelli di volo.src.js.
// Si ricompila con: npx esbuild src/volo-cinema.src.js --bundle --minify --format=iife --outfile=volo-cinema.js
import * as THREE from 'three';
import { cinema, bakeSunMap, SUNVIS, SH, sky, MOON } from './cinema.js';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
THREE.ColorManagement.enabled = false;

// ====== TESTI (qui si cambiano le frasi) ======
const TXT = {
  luogo: 'POSILLIPO · SUL TETTO',
  titolo: 'In volo con Lugia',
  invito: 'Tieniti forte e goditi il panorama. Se vuoi, trascina il dito per virare.',
  parti: 'Decolla',
  aiuto: 'Trascina il dito per virare',
  discesa: 'Si scende… non sbirciare!',
  fineLuogo: 'CAIAZZO',
  fineTitolo: 'Pepe in Grani',
  fine: 'Buon Natale amore ❤️',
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
const ridge = (x, d) => { const a = 1 - Math.abs(2 * noise(x * .0125 + 4, d * .0125) - 1), b = 1 - Math.abs(2 * noise(x * .031, d * .031 + 8) - 1); return a * a * .8 + b * .2; };
const isles = [[66, 292, 54, 92], [-62, 95, 30, 26], [74, 165, 38, 32], [-95, 215, 44, 34], [48, 60, 13, 12]];
function height(x, d) {
  let h = -7;
  for (const [ix, id, r, top] of isles) { const q = Math.hypot(x - ix, d - id) / r; h = Math.max(h, -7 + (top + 7) * (1 - q * q) * (.65 + .6 * noise(x * .09, d * .09))); }
  const land = smooth(270, 350, d + 70 * (noise(x * .018, 3) - .5));
  if (land > 0) {
    const valley = .22 + .78 * smooth(8, 115, Math.abs(x - 14 * Math.sin(d * .012)));
    h = Math.max(h, lerp(-7, 3 + 46 * fbm(x * .017, d * .017) * valley, land));
    const side = smooth(52, 135, Math.abs(x)) * smooth(330, 440, d), end = smooth(1000, 1180, d);
    h += Math.max(side, end) * (18 + 92 * ridge(x, d));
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
const REF = [{ top: C('#4a72c4'), shade: C('#bf8fb8'), hor: C('#edb385'), mid: C('#99a8c7'), light: C('#ffcf9a'), amb: C('#6f7fb0'), sun: C('#ffd9a0'), sea: C('#1d6285'), cloud: C('#fff0dc') },
  { top: C('#3a3578'), shade: C('#7a4d88'), hor: C('#f08a5c'), mid: C('#8b5a90'), light: C('#ff9d6c'), amb: C('#6a5c98'), sun: C('#ff9a62'), sea: C('#33417c'), cloud: C('#eaa595') },
  { top: C('#080d2c'), shade: C('#262e62'), hor: C('#4a5796'), mid: C('#28346f'), light: C('#7587c9'), amb: C('#39457f'), sun: C('#c9d6ff'), sea: C('#101a42'), cloud: C('#8c9cd6') }], tmpC = new THREE.Color();
function palette(t) {
  const K = sky(t), a = smooth(11.5, 17, t), b = K.night, dl = K.moon ? K.moonLight : K.dayLight;
  for (const k in REF[0]) U[k].value.copy(REF[0][k]).lerp(REF[1][k], a).lerp(REF[2][k], b);
  U.night.value = K.night; U.moonK.value = dl; U.sunDir.value.copy(K.moon ? MOON : K.dir);
}
const FOG = `uniform vec3 hor,mid;uniform float moonK;vec3 fog(vec3 c,vec3 w){return c;}${SUNVIS}`; // la foschia ora la calcola l'atmosfera
Object.assign(U, SH, { moonK: { value: 1 } });

function mat(vs, fs, o = {}) {
  const { uniforms, ...rest } = o;
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: vs, fragmentShader: fs, ...rest });
}

function makeSea() {
  const g = new THREE.PlaneGeometry(5000, 3600); g.rotateX(-Math.PI / 2); g.translate(0, 0, -1500);
  return new THREE.Mesh(g, mat(`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    `varying vec3 w;uniform vec3 sea,sun,sunDir;uniform float time,night;${FOG}
    void main(){vec2 p=w.xz;float far=distance(w,cameraPosition);
      float a=sin(p.x*.35+time*1.1+sin(p.y*.21)*2.)+sin(p.y*.55-time*1.4+sin(p.x*.17)*2.5);
      float b=sin(p.x*1.3-time*2.1+p.y*.4)+sin(p.y*1.7+time*1.8+sin(p.x*.6));
      vec3 v=normalize(cameraPosition-w);float fr=pow(1.-max(v.y,0.),3.);
      vec3 c=mix(sea*.8,mix(hor,mid,.5),fr*.75);c+=.035*a;
      vec3 r=reflect(-v,normalize(vec3(a*.05+b*.045,1.,b*.06)));
      float s=max(dot(r,normalize(sunDir+vec3(0.,.03,0.))),0.);
      float sv=sunVis(w+vec3(0.,1.,0.));c*=.72+.28*sv;c+=sun*(pow(s,40.)*.42+pow(s,420.)*1.5)*sv*moonK;
      c+=step(1.72,b+a*.12)*.13*exp(-far*.012);
      gl_FragColor=vec4(fog(c,w),1.);}`));
}

function makeLand() {
  const W = 700, L = 1470, S = 7, nx = W / S, nz = L / S | 0, pos = [], P = (i, j) => { const x = i * S - W / 2 + (hash(i, j) - .5) * 3, d = j * S + (hash(j, i) - .5) * 3; return [x, height(x, d), -d]; };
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
      float v=sunVis(w+N*2.5+vec3(0.,1.5,0.));float l=max(dot(N,normalize(sunDir+vec3(0.,.22,0.))),0.);
      c*=amb*(.62+.32*N.y)+light*l*1.55*v*moonK;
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
    float v=sunVis(w+vec3(0.,2.5,0.));c*=amb*.85+light*(.18+max(dot(normalize(n),normalize(sunDir+vec3(0.,.3,0.))),0.))*1.25*v*moonK;
    if(p>1.5&&p<2.5&&fract(sin(floor(w.x*.7)*12.9+floor(w.z*.7)*78.2)*437.5)>.22)c=mix(c,vec3(1.75,1.28,.62),night);
    gl_FragColor=vec4(fog(c,w),1.);}`);
// Case e alberi divisi a fasce: si disegnano solo quelle inquadrate.
function instanced(g, items) {
  const all = new THREE.Group(), n = 90; items = [...items].sort((a, b) => b.z - a.z); for (let i = 0; i < items.length; i += n) all.add(band(g, items.slice(i, i + n))); return all;
}
function band(g, items) {
  const m = new THREE.InstancedMesh(g, objMat(), items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.y = q.r || 0; o.scale.set(q.sx, q.sy, q.sz ?? q.sx); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(q.c)); });
  m.computeBoundingSphere(); return m;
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
    const x = (rnd() - .5) * 300, d = 50 + rnd() * 1050, y = height(x, d); if (y < 1.6 || y > 62 || noise(x * .05, d * .05) < .47) continue;
    const s = .8 + rnd() * .9;
    if (rnd() < .22) A.push({ x, y, z: -d, sx: s * 1.2, sy: s * 1.4, c: '#2f5a3c' }); else B.push({ x, y, z: -d, sx: s * 1.25, sy: s * 1.2, r: rnd() * 6, c: rnd() < .5 ? '#7f9a5a' : '#4f7f42' });
  }
  scene.add(instanced(cyp, A), instanced(olive, B));
  const l = points(lamps, glowTex('rgba(255,240,190,1)', 'rgba(255,170,70,.55)'), 3.2); scene.add(l); return l;
}

// Lugia vola lungo -Z. Sezioni ellittiche raccordate per collo, muso, coda e ali.
function makeLugia() {
  const grp = new THREE.Group(), V = THREE.Vector3;
  const white='#fbfbff', blue='#253e94', cyan='#8ec4fc', ink='#101837';
  const skin=mat(`
    attribute vec3 coat; varying vec3 tint,n,w;
    void main(){ tint=coat; n=normalize(mat3(modelMatrix)*normal);
      w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    `varying vec3 tint,n,w;uniform vec3 light,sunDir,hor;uniform float night;
    void main(){
      vec3 N=normalize(n), V=normalize(cameraPosition-w);
      float l=.5+.5*dot(N,normalize(sunDir+vec3(-.4,.95,.2)));
      float rim=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
      vec3 diff=mix(vec3(.48,.57,.79),vec3(1.,.98,.97),smoothstep(.2,.87,l));
      vec3 lit=tint*diff*mix(vec3(1.),vec3(.69,.78,1.),night);
      lit+=rim*mix(vec3(1.,.67,.33),vec3(.44,.8,1.),night)*.42;
      gl_FragColor=vec4(lit,1.);}`,{side:THREE.DoubleSide});
  // Vertici condivisi su ciascun anello per ottenere normali continue.
  const surfaces=[];
  function shape(sections,col,axis='z',bend=null,belly=false) {
    const n=14, g=new THREE.BufferGeometry(), p=[], colors=[], idx=[];
    const curve=new THREE.CatmullRomCurve3(sections.map(a=>new V(...a)),false,'catmullrom',.42);
    const radii=new THREE.CatmullRomCurve3(sections.map(a=>new V(a[3],a[4],0)),false,'catmullrom',.42);
    const count=(sections.length-1)*3;
    for(let i=0;i<=count;i++){
      const u=i/count,b=curve.getPoint(u),r=radii.getPoint(u);
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n, h=Math.sin(a), x=Math.cos(a)*r.x;
        p.push(b.x+(axis==='z'?x:0),b.y+r.y*h,b.z+(axis==='x'?x:0));
        const color=C(belly&&h<-.56&&b.z<1.38&&b.z> -2.35?cyan:col);
        colors.push(color.r,color.g,color.b);
        if(i){const k=i*n+j,m=i*n+(j+1)%n;idx.push(k-n,m-n,k,m-n,m,k)}
      }
    }
    const pos=new THREE.Float32BufferAttribute(p,3);
    g.setAttribute('position',pos);g.setAttribute('coat',new THREE.Float32BufferAttribute(colors,3));g.setIndex(idx);
    g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,skin);mesh.frustumCulled=false;grp.add(mesh);
    if(bend){pos.setUsage(THREE.DynamicDrawUsage);surfaces.push({g,pos,rest:pos.array.slice(),bend})}
  }
  const flap=(x,t,amp)=> {
    const f=clamp((Math.abs(x)-.64)/5.55);
    return .13+amp*(.76+.24*Math.cos(t*1.35))*Math.sin(t*3.1-.98*f);
  };
  function wing(out,i,x,y,z,t,amp){
    const s=Math.sign(x), d=Math.max(0,Math.abs(x)-.64);
    const a=flap(x,t,amp), b=flap(s*(.64+d*.34),t,amp);
    out[i]=s*(.64+d*(.48*Math.cos(a)+.52*Math.cos(b)));
    out[i+1]=y+d*(.48*Math.sin(a)+.52*Math.sin(b))+.14*z*Math.cos(t*3.1)*d/5;
    out[i+2]=z+.16*d*Math.abs(a);
  }
  function tail(out,i,x,y,z,t){
    const f=clamp((z-1.1)/5.25);
    out[i]=x+f*f*1.13*Math.sin(t*2.15-f*3.8);
    out[i+1]=y+f*.42*Math.sin(t*3.1-f*4);
    out[i+2]=z;
  }
  // Muso, collo, ventre e coda in una superficie continua.
  shape([[0,1.14,-4.75,.008,.01],[0,1.32,-4.57,.28,.2],[0,1.39,-4.25,.48,.37],
    [0,1.47,-3.88,.59,.53],[0,1.46,-3.56,.54,.49],[0,1.22,-3.21,.41,.38],
    [0,.68,-2.36,.44,.44],[0,.18,-1.56,.72,.69],[0,0,-.55,1.11,.92],
    [0,-.02,.35,1.15,.93],[0,-.05,1.14,.91,.72],[0,-.1,2,.48,.41],
    [0,-.15,3,.31,.26],[0,-.22,4.7,.19,.16],[0,-.12,5.9,.105,.1],[0,.04,6.35,.005,.005]],white,'z',tail,true);
  shape([[0,1.72,-4.13,.14,.08],[0,1.88,-3.65,.32,.22],[0,2.14,-3.03,.22,.14],[0,2.39,-2.55,.006,.008]],white);
  for(const s of [-1,1]){
    const mirror=arr=>arr.map(([x,...rest])=>[x*s,...rest]);
    const part=(rows,color=white)=>shape(mirror(rows),color);
    part([[.4,1.43,-4.41,.016,.02],[.555,1.58,-4,.09,.18],[.64,1.76,-3.64,.09,.18],[.84,2.22,-3.02,.01,.01]],blue);
    part([[.47,1.47,-4.34,.01,.01],[.595,1.54,-4.12,.064,.095],[.646,1.66,-3.86,.008,.008]]);
    part([[.566,1.52,-4.24,.006,.01],[.644,1.54,-4.14,.04,.085],[.658,1.56,-4.07,.008,.008]],ink);
    part([[.04,1.23,-4.72,.012,.008],[.282,1.25,-4.57,.02,.018],[.452,1.27,-4.32,.006,.004]],ink);
    // Piedi raccolti e tre dita.
    part([[.58,-.35,.18,.12,.1],[.84,-.53,.81,.41,.4],[.88,-.62,1.4,.29,.26],[.84,-.67,1.85,.32,.16],[.84,-.67,2.03,.01,.01]]);
    for(let j=-1;j<=1;j++)part([[.85+j*.16,-.67,1.7,.095,.1],[.85+j*.22,-.7,2,.126,.11],[.84+j*.26,-.74,2.25-.09*Math.abs(j),.01,.01]]);
    shape(mirror([[.04,-.16,5.2,.04,.03],[.22,.04,5.57,.13,.21],[.4,.36,5.99,.013,.01]]),blue,'z',tail);
    // Braccio, polso e cinque dita aperte a ventaglio.
    const sail=rows=>shape(mirror(rows),white,'x',wing);
    sail([[.66,.08,-.85,.49,.36],[1.32,.18,-.9,.76,.35],[2.5,.29,-.65,.58,.23],
      [3.34,.34,-.51,.64,.19],[4.12,.33,-.19,1.03,.18],[4.68,.3,.04,1.17,.145],[5.01,.3,.13,.65,.09],[5.12,.3,.17,.01,.008]]);
    for(let j=-2;j<=2;j++){
      const end=6.23-.22*j*j, z=.6+j*.72;
      sail([[4.05,.33,-.17+j*.31,.22,.115],[4.69,.32,.06+j*.443,.29,.15],
        [end-.23,.39,z-.12,.31,.13],[end,.43,z,.16,.075],[end+.05,.45,z+.02,.01,.01]]);
    }
  }
  // Placche dorsali, libere in corrispondenza della sella.
  for(const [z,y,r] of [[.62,.75,.9],[1.15,.54,.85],[1.69,.32,.74],[2.2,.18,.56],[2.7,.11,.41]]){
    shape([[0,y,z-.19,.06,.05],[0,y+.19*r,z,.38*r,.19*r],[0,y+.41*r,z+.36,.43*r,.14*r],[0,y+.51*r,z+.51,.27*r,.02]],blue,'z',tail);
  }
  // Ludo (gli stessi sprite del gioco)
  const spr = grid => { const c = document.createElement('canvas'); c.width = 16; c.height = 22; const x = c.getContext('2d'); grid.forEach((r, j) => [...r].forEach((z, i) => { if (PAL[z]) { x.fillStyle = PAL[z]; x.fillRect(i, j, 1, 1); } })); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  // Gambe piegate ai lati del dorso, anche nella vista di profilo.
  const tb = spr([...BACK.slice(0,17), '...kkvvvvvvkk...', '..kavvkkkkvvak..', '..kavk....kvak..', '..kwwk....kwwk..', '..kkkk....kkkk..']),
    ts = spr([...SIDE.slice(0,17), '....kkvvvvvvvkk.', '.....kkkkkkvvvk.', '..........kvvk..', '..........kwwwk.', '..........kkkkk.']), ludo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tb, alphaTest: .5, transparent: false })); ludo.scale.set(1.6, 2.2, 1); ludo.center.set(.5, .06); ludo.position.set(0, .5, .1); grp.add(ludo);
  ludo.position.set(0,.68,-.36);
  const tipBuffer=new Float32Array(3);
  return {grp,ludo,tb,ts,
    tip(s,t,amp){wing(tipBuffer,0,s*6.28,.45,.62,t,amp);return new V(...tipBuffer)},
    update(t,amp){
      for(const {g,pos,rest,bend} of surfaces){
        for(let i=0;i<rest.length;i+=3) bend(pos.array,i,rest[i],rest[i+1],rest[i+2],t,amp);
        pos.needsUpdate=true;g.computeVertexNormals();
      }
      ludo.material.rotation=-.09*Math.sin(t*3.1)*amp;
    }
  };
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
#volo *{box-sizing:border-box}#volo>canvas,#volo .fin{position:absolute;inset:0;width:100%;height:100%}#volo>canvas{image-rendering:auto}
#volo .fin{opacity:0;overflow:hidden;background:#120d22}#volo .fin img{width:100%;height:100%;object-fit:cover;object-position:50% 40%;transform-origin:50% 62%;transform:scale(2.7);filter:blur(9px) brightness(.55)}
#volo .fin.on{opacity:1}#volo .fin.on img{transform:scale(1);filter:none;transition:transform 6.5s cubic-bezier(.45,.02,.2,1),filter 2.6s ease-out}
#volo .fin i{position:absolute;top:-4%;width:9px;height:7px;background:#ff5fa8;border-radius:60% 0;animation:petalo linear infinite}@keyframes petalo{to{transform:translate(70px,108vh) rotate(720deg)}}
#volo .velo{position:absolute;inset:0;background:#dfe3f7;opacity:0;pointer-events:none}
#volo .msg{position:absolute;left:0;right:0;bottom:9%;text-align:center;color:#fff9df;font-size:17px;text-shadow:0 2px 0 #18203b,0 0 12px #18203b;opacity:0;transition:opacity .7s;pointer-events:none}
#volo section{position:absolute;z-index:3;left:50%;translate:-50% 0;bottom:calc(16px + env(safe-area-inset-bottom));width:min(92vw,420px);border:4px solid #18203b;background:#fff3d4;border-radius:15px;padding:14px 15px 17px;text-align:center;box-shadow:0 5px #18203b;transition:transform .9s cubic-bezier(.2,1.3,.4,1),opacity .5s}
#volo section.giu{transform:translateY(130%);opacity:0;pointer-events:none}#volo small{font-size:13px;letter-spacing:1px;color:#a03124}#volo h1{font-size:27px;letter-spacing:-1px;margin:5px 0}#volo p{font:600 16px/1.35 system-ui;margin:4px 0 14px}
#volo button,#volo a{display:inline-block;font:bold 16px monospace;background:#ffcd42;color:#192041;padding:10px 16px;border:4px solid #192041;box-shadow:0 4px #192041;border-radius:11px;text-decoration:none;margin:0 4px;cursor:pointer}#volo a{background:#fffaf0}`;
let ui, W3, ac, stopMusic = () => {}, state = 'off', T = 0, last = 0, clock = 0, steer = { x: 0, y: 0, tx: 0, ty: 0 }, drag = null, slow = 0, res = 844, REC = false, LEVEL = 0, avg = 16, held = 0, tried = 0;
const LEVELS = [844, 720, 600, 500];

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
  try { W3 = ui.cv.getContext('webgl2',{antialias:false,powerPreference:'high-performance'})?world():portable(); size(); } catch (e) { console.warn('Ripiego su Canvas 2D',e); W3=portable();size(); }
}
function size() {
  if (!W3) return; const w = ui.root.clientWidth || innerWidth, h = ui.root.clientHeight || innerHeight, k = Math.min(1.25, res / Math.max(w, h));
  const rw = Math.round(w * k), rh = Math.round(h * k); W3.r.setSize(rw, rh, false); W3.cine?.size(rw, rh); W3.cam.aspect = w / h; W3.cam.fov = w < h ? 66 : 50; W3.cam.updateProjectionMatrix();
}
// Se WebGL2 non è disponibile, proiettiamo gli stessi vertici e la stessa camera su Canvas 2D.
function portable(){
  const cv=ui.cv.cloneNode();ui.cv.replaceWith(cv);ui.cv=cv;
  const c=cv.getContext('2d',{alpha:false}),z=makeLugia(),cam=new THREE.PerspectiveCamera(66,.56,.3,900);
  let depth;
  const r={setSize(w,h){cv.width=w;cv.height=h;depth=new Float32Array(w*h)}};
  const m=new THREE.Matrix4(),v=new THREE.Vector3(),n=new THREE.Vector3(),normal=new THREE.Matrix3();
  const color=k=>'#'+U[k].value.getHexString();
  function render(t){
    const w=cv.width,h=cv.height,N=U.night.value,H=h*(.48-steer.y*.055),X=w*(.5-steer.x*.12);
    const sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,color('top'));sky.addColorStop(.64,color('mid'));sky.addColorStop(1,color('hor'));
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const sunY=H-h*(.18-t*.009);
    const glow=c.createRadialGradient(X,sunY,0,X,sunY,h*.27);
    glow.addColorStop(0,'#ffffdf');glow.addColorStop(.14,color('sun'));glow.addColorStop(.15,'#ffb47588');glow.addColorStop(1,'#ffad7100');
    c.fillStyle=glow;c.fillRect(0,0,w,H);
    c.fillStyle=color('sea');c.fillRect(0,H,w,h);
    const rand=i=>Math.abs(Math.sin(i*84.257)*15673)%1;
    for(let i=1;i<230;i++){
      const u=(rand(i)+t*.13)%1;
      c.globalAlpha=.35*N*(1+Math.sin(clock*2+i));c.fillStyle='#fffbec';
      c.fillRect(w*rand(i+314),H*rand(i+703),1.6,1.6);
      c.globalAlpha=.33*(1-N);c.fillStyle=color('sun');
      c.fillRect(X+(rand(i+15)-.5)*w*(.14+u),H+u*u*h*.6,2+u*8,1);
    }
    c.globalAlpha=1;
    for(let b=0;b<5;b++){
      const k=b*.052,shift=clock*(.15+k*1.6);
      c.fillStyle=b===0?color('shade'):color('amb');
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w+3;x+=3){
        const u=(x-X)/w, hill=.035*Math.sin(u*11+shift+b*6.8)+.02*Math.cos(u*23-shift)+.005*Math.sin(u*61+b);
        c.lineTo(x,H+h*(k+hill+.065-.28*Math.abs(u)+(.9-smooth(5,14,t))*.55*Math.exp(-u*u*16)))
      }
      c.lineTo(w,h);c.fill();c.fillStyle='rgba(8,14,54,'+(.14+b*.14)+')';c.fill();
    }
    for(let i=0;i<600;i++){
      const u=(rand(i)+clock*.064)%1,dx=(rand(i+500)-.5)*w*(.7+u*2);
      c.globalAlpha=N*.88;c.fillStyle=i%3?'#ffc068':'#fff5b4';
      c.fillRect(X+dx,H+h*(.12+u*u*.54),1+2*u,1+u);
    }
    for(let i=0;i<42;i++){
      const u=(rand(i)+clock*.093)%1,x=X+(i%2?1:-1)*(.07+rand(i+5)*.49)*w*(.4+u*2),y=H+h*(rand(i+35)-.5)*1.25-u*h*.23;
      c.globalAlpha=N*Math.sin(Math.PI*u);c.fillStyle='#ffb643';c.shadowColor='#ff852e';c.shadowBlur=9;
      c.fillRect(x,y,1+u*5,2+u*7)
    }
    c.shadowBlur=0;c.globalAlpha=1;
    cam.updateMatrixWorld();m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(z.grp.matrixWorld);
    normal.getNormalMatrix(z.grp.matrixWorld);
    const image=c.getImageData(0,0,w,h),data=image.data;depth.fill(2);
    for(const obj of z.grp.children){
      if(!obj.isMesh)continue;
      const g=obj.geometry,{position:P,normal:A,coat:B}=g.attributes,idx=g.index.array;
      const a=g.userData.screen??=new Float32Array(P.count*6);
      for(let j=0;j<P.count;j++){
        const i=j*6;v.fromBufferAttribute(P,j).applyMatrix4(m);n.fromBufferAttribute(A,j).applyMatrix3(normal);
        a[i]=(1+v.x)*w*.5;a[i+1]=(1-v.y)*h*.5;a[i+2]=v.z;
        const l=.76+.24*n.y-.08*n.z;
        a[i+3]=255*l*B.getX(j)*(1-.24*N);a[i+4]=255*l*B.getY(j)*(1-.16*N);a[i+5]=255*(.45+.55*l)*B.getZ(j);
      }
      for(let j=0;j<idx.length;j+=3){
        const i=idx[j]*6,b=idx[j+1]*6,d=idx[j+2]*6,x=a[i],y=a[i+1],bx=a[b]-x,by=a[b+1]-y,dx=a[d]-x,dy=a[d+1]-y,D=bx*dy-by*dx;
        if(Math.abs(D)<.001)continue;
        const left=Math.max(0,Math.ceil(x+Math.min(0,bx,dx))),right=Math.min(w-1,x+Math.max(0,bx,dx)),bot=Math.min(h-1,y+Math.max(0,by,dy));
        for(let Y=Math.max(0,Math.ceil(y+Math.min(0,by,dy)));Y<=bot;Y++)for(let X=left;X<=right;X++){
          const u=((X-x)*dy-(Y-y)*dx)/D,vv=((Y-y)*bx-(X-x)*by)/D,F=1-u-vv;
          if(u<0||vv<0||F<0)continue;
          const k=Y*w+X,Z=a[i+2]*F+a[b+2]*u+a[d+2]*vv;
          if(Z>=depth[k])continue;
          depth[k]=Z;
          for(let l=0;l<3;l++)data[k*4+l]=a[i+3+l]*F+a[b+3+l]*u+a[d+3+l]*vv
        }
      }
    }
    c.putImageData(image,0,0);
    const rider=z.ludo;v.copy(rider.position).applyMatrix4(m);
    const scale=h*.5*cam.projectionMatrix.elements[5]/cam.position.distanceTo(z.grp.localToWorld(rider.position.clone()));
    c.save();c.imageSmoothingEnabled=false;c.translate(w*.5*(1+v.x),h*.5*(1-v.y));c.rotate(-rider.material.rotation);
    c.scale(Math.sign(rider.scale.x),1);c.drawImage(rider.material.map.image,-.8*scale,-2.05*scale,1.6*scale,2.2*scale);c.restore();
  }
  return {r,z,cam,look:new THREE.Vector3(),trails:[],render};
}

function world() {
  seed = 7;
  const r = new THREE.WebGLRenderer({ canvas: ui.cv, antialias: false, powerPreference: 'high-performance' }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, .56, .5, 2600), sea = makeSea(), z = makeLugia();
  bakeSunMap(height); scene.add(sea, makeLand(), z.grp); const lamps = makeVillages(scene); 
  // lanterne di carta che salgono nella notte
  const lan = []; for (let i = 0; i < 190; i++) { const d = 505 + rnd() * 330, s = rnd() < .5 ? -1 : 1; lan.push([s * (5 + rnd() * 48), 15 + rnd() * 38, -d]); }
  const lanterns = points(lan, glowTex('rgba(255,250,215,1)', 'rgba(255,150,50,.75)'), 3.6); lanterns.renderOrder = 30;
  // stormo
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.35, 0, 0, .3, -1.3, 0, .25, 0, 0, -.35, 1.3, 0, .25, 0, 0, .3], 3));
  const birds = Array.from({ length: 11 }, (_, i) => { const m = new THREE.Mesh(bg.clone(), new THREE.MeshBasicMaterial({ color: '#fff7e6', side: THREE.DoubleSide })); const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1; m.userData = { x: s * k * 1.9, z: k * 1.7, p: i * .7 }; m.frustumCulled = false; scene.add(m); return m; });
  // scie dalle punte delle ali
  const TN = 40, trails = [-1, 1].map(s => { const g = new THREE.BufferGeometry(), p = new Float32Array(TN * 6), a = new Float32Array(TN * 2), ix = []; for (let i = 0; i < TN; i++) { a[i * 2] = a[i * 2 + 1] = i / (TN - 1); if (i < TN - 1) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    const o = new THREE.Mesh(g, mat(`attribute float a;varying float t;void main(){t=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `varying float t;uniform float night;void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(1.,.78,.42),night),(1.-t)*(.3+.4*night));}`, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); o.frustumCulled = false; o.renderOrder = 41; scene.add(o); return { s, g, p, pts: [] }; });
  const cine = cinema(r, scene, cam, z.grp, [{ obj: lamps, size: 1.5, core: [3.4, 2.1, .9], halo: [.55, .28, .09], fade: .0028, amount: t => smooth(14.5, 20, t) }, { obj: lanterns, size: 2.7, core: [4.2, 2.3, .85], halo: [.75, .30, .08], fade: .0045, amount: t => smooth(17.5, 21, t) }]);
  return { cine, r, scene, cam, sea, z, lamps, lanterns, lan, birds, trails, look: new THREE.Vector3() };
}
const ALT = [[0, 9], [3, 7], [6, 11], [9.5, 33], [14.5, 35], [18, 31], [22, 29], [27, 33], [30, 38], [34, 26]];
function alt(t) { let i = 0; while (i < ALT.length - 2 && t > ALT[i + 1][0]) i++; return lerp(ALT[i][1], ALT[i + 1][1], smooth(ALT[i][0], ALT[i + 1][0], t)); }
const pathX = t => 7 * Math.sin(t * .42) * smooth(2, 6, t);
// camera: angolo attorno a Lugia (0 = da dietro), distanza, altezza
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
  let [an, di, he] = camAt(t); const tall = clamp(1.5 - cam.aspect, .75, 1), shake = 0; di *= 1.42 * tall; di=Math.max(di, (Math.abs(Math.cos(an))>.8?7.25:6.7)/(Math.tan(cam.fov*Math.PI/360)*cam.aspect)); he = he * 1.5 * tall + .6;
  cam.position.set(px * .72 + Math.sin(an) * di, Math.max(py * 1 + he - steer.y * .8, 2.2), pz + Math.cos(an) * di);
  look.set(lerp(px, px * .85, .5), py + (state==='intro' ? -1.65 : .9) + (1 - Math.min(1, Math.abs(an))) * .6 + shake, pz - 7 * Math.max(0, Math.cos(an))); cam.up.set(vx * .012 * Math.cos(an), 1, 0); cam.lookAt(look);
  const beside = Math.abs(Math.sin(an)) > .62; z.ludo.material.map = beside ? z.ts : z.tb; z.ludo.position.y=beside?.61:.82; z.ludo.scale.x = beside && Math.sin(an) > 0 ? 1.6 : beside ? -1.6 : 1.6;
  { const c = U.light.value, a = U.night.value; z.ludo.material.color.setRGB(clamp(c.r * .8 + .3 - a * .02), clamp(c.g * .8 + .3), clamp(c.b * .8 + .3)); }
  if(W3.render)return W3.render(t);
  sea.position.z = pz;
  if (t > 17) { const a = lanterns.geometry.attributes.position; W3.lan.forEach((q, i) => { a.array[i * 3] = q[0] + Math.sin(clock * .5 + i) * 1.2; a.array[i * 3 + 1] = q[1] + (t - 20) * (.4 + (i % 5) * .12); }); a.needsUpdate = true; }
  const bt = smooth(3.5, 7.5, t), bo = smooth(12.5, 16, t);
  birds.forEach((b, i) => { b.visible = t > 3 && t < 16.5; const u = b.userData; b.position.set(px * .6 + 11 - bt * 3.5 + u.x * (1 + bo) + bo * 45, py + 3.4 + Math.sin(clock + i) * .4 + bo * 16, pz - 13 + u.z + (1 - bt) * 42 - bo * 30); const f = Math.sin(clock * 9 + u.p) * .65, a = b.geometry.attributes.position; a.setY(2, f); a.setY(4, f); a.needsUpdate = true; b.scale.setScalar(.5); b.material.color.copy(U.cloud.value).lerp(U.light.value, .2); });
  for (const T of trails) { const p = z.grp.localToWorld(z.tip(T.s, clock, amp)); T.pts.unshift(p); if (T.pts.length > 40) T.pts.pop(); for (let i = 0; i < 40; i++) { const q = T.pts[Math.min(i, T.pts.length - 1)], w = .05 * (1 - i / 40); for (let s = 0; s < 2; s++) { const o = (i * 2 + s) * 3; T.p[o] = q.x; T.p[o + 1] = q.y + (s ? w : -w); T.p[o + 2] = q.z; } } T.g.attributes.position.needsUpdate = true; }
  if (!REC) W3.cine.render(t, dt, clock);
}
function message(s) { if (s) ui.msg.textContent = s; ui.msg.style.opacity = s ? 1 : 0; }
function begin() {
  build(); clearTimeout(ui.timer); try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
  stopMusic(); stopMusic = music(ac); T = 0; steer = { x: 0, y: 0, tx: 0, ty: 0 }; if (W3) { W3.trails.forEach(t => { t.pts = []; }); W3.cine?.reset(); }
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
  const raw = (now - last) / 1000, dt = clamp(raw, 0, .1); last = now; clock += dt;
  // Se il telefono non regge i 60, si abbassa la risoluzione a gradini; se non serve (schermo bloccato a 30) si torna indietro.
  if (raw > 0 && raw < .2) { avg += (raw * 1000 - avg) * .06; held++; if (held > 70 && avg > 18.8 && LEVEL < 3 && tried < 9) { LEVEL++; tried++; held = 0; res = LEVELS[LEVEL]; size(); } else if (held > 70 && LEVEL === 3 && tried < 9 && Math.abs(avg - 33.3) < .7) { tried = 9; LEVEL = 0; res = LEVELS[0]; size(); } }
  if (fpsEl) fpsEl.textContent = Math.round(1000 / avg) + ' fps · ' + res + 'p';
  if (state === 'fly') {
    T += dt; const v = Math.max(1 - smooth(0, 1.6, T), smooth(DUR - 2.6, DUR - .2, T)); ui.velo.style.opacity = v; if (T > 5) ui.velo.style.background = '#dfe3f7';
    message(T > 5.5 && T < 9.5 ? TXT.aiuto : T > DIVE - .3 && T < DUR - 1 ? TXT.discesa : '');
  }
  draw(state === 'fly' ? T : 1.65 + Math.sin(clock * .32) * .46, dt);
  if (state === 'fly' && T >= DUR) reveal();
  requestAnimationFrame(frame);
}
let fpsEl = null;
// ---------- strumenti della pagina di prova: cronometro e registrazione ----------
function makeTools() {
  const css = document.createElement('style'); css.textContent = `#lab{position:fixed;z-index:60;right:8px;top:calc(8px + env(safe-area-inset-top));display:flex;gap:6px;align-items:center;font:bold 12px ui-monospace,monospace;color:#fff}#lab button,#lab a{font:inherit;color:#192041;background:#fff3d4;border:2px solid #192041;border-radius:8px;padding:7px 9px;text-decoration:none}#lab span{background:#192041cc;padding:6px 8px;border-radius:8px}#tab{position:fixed;z-index:70;inset:auto 10px 14px;background:#fff3d4;color:#192041;border:4px solid #192041;border-radius:14px;padding:12px;font:13px/1.5 ui-monospace,monospace;max-height:80vh;overflow:auto;white-space:pre-wrap}#tab table{width:100%;border-collapse:collapse}#tab td,#tab th{text-align:right;padding:2px 3px;border-bottom:1px solid #19204122}#tab td:first-child,#tab th:first-child{text-align:left}#tab button{font:bold 14px ui-monospace,monospace;margin-top:9px;padding:8px 12px;background:#ffcd42;border:3px solid #192041;border-radius:9px;color:inherit}`; document.head.append(css);
  const lab = document.createElement('div'); lab.id = 'lab'; lab.innerHTML = '<span>– fps</span><button>Misura</button><button>Registra</button><a href="index.html">Gioco</a>'; document.body.append(lab);
  fpsEl = lab.firstChild; const [bm, br] = lab.querySelectorAll('button');
  const sheet = html => { document.getElementById('tab')?.remove(); const d = document.createElement('div'); d.id = 'tab'; d.innerHTML = html; const b = document.createElement('button'); b.textContent = 'Chiudi'; b.onclick = () => d.remove(); d.append(b); document.body.append(d); return d; };
  const busy = f => async () => { if (!W3?.cine || REC) return; bm.disabled = br.disabled = true; const s = state, wasT = T; state = 'off'; await new Promise(r => setTimeout(r, 120)); try { await f(); } catch (e) { sheet('Non riuscito: ' + e.message); } REC = false; bm.disabled = br.disabled = false; T = wasT; W3.cine.reset(); state = s; if (s !== 'end') loop(); };
  bm.onclick = busy(async () => {
    sheet('Misuro ogni effetto…'); await new Promise(r => setTimeout(r, 80)); const list = Volo.measure(12.1), k = Object.keys(list.gioco), sum = o => Object.values(o).reduce((a, b) => a + b, 0), f = v => v.toFixed(1);
    const rows = k.sort((a, b) => list.piena[b] - list.piena[a]).map(n => `<tr><td>${n}</td><td>${f(list.piena[n])}</td><td>${f(list.gioco[n])}</td></tr>`).join('');
    sheet(`<b>Millisecondi per fotogramma (${list.size})</b><table><tr><th>Effetto</th><th>Prima</th><th>Ora</th></tr>${rows}<tr><th>Totale</th><th>${f(sum(list.piena))}</th><th>${f(sum(list.gioco))}</th></tr></table>Per i 60 fps il totale deve stare sotto 16,7.`);
  });
  br.onclick = busy(async () => {
    if (!window.VideoEncoder) throw Error('questo browser non sa creare video. Prova con Safari o Chrome aggiornati.');
    const FPS = 30, N = 8, cv = ui.cv, box = sheet('Preparo il video…'), oldRes = res; res = 1280; { const k = 1280 / Math.max(ui.root.clientWidth, ui.root.clientHeight), w = Math.round(ui.root.clientWidth * k / 2) * 2, h = Math.round(ui.root.clientHeight * k / 2) * 2; W3.r.setSize(w, h, false); W3.cine.size(w, h); }
    try {
      let codec; for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'vp09.00.40.08']) if ((await VideoEncoder.isConfigSupported({ codec: c, width: cv.width, height: cv.height, bitrate: 14e6, framerate: FPS })).supported) { codec = c; break; } if (!codec) throw Error('nessun formato video disponibile.');
      const mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: codec[0] === 'a' ? 'avc' : 'vp9', width: cv.width, height: cv.height }, fastStart: 'in-memory' }); let err; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { err = e; } }); enc.configure({ codec, width: cv.width, height: cv.height, bitrate: 14e6, framerate: FPS });
      REC = true; const total = Math.round((Volo.recSeconds || DUR - .5) * FPS); W3.trails.forEach(t => { t.pts = []; }); W3.cine.reset(); const c0 = 0;
      for (let i = 0; i < total; i++) {
        W3.cine.record(N, (s, n) => { const t = (i + s / n * .5) / FPS, dt = s ? .5 / FPS / n : 1 / FPS; clock = c0 + t; draw(t, dt); return [t, dt, clock]; });
        const fr = new VideoFrame(cv, { timestamp: i / FPS * 1e6, duration: 1e6 / FPS }); enc.encode(fr, { keyFrame: i % 60 === 0 }); fr.close(); if (err) throw err;
        if (i % 6 === 0 || enc.encodeQueueSize > 6) { box.firstChild.textContent = `Registro il volo: ${Math.round(i / total * 100)}%. Tieni lo schermo acceso.`; await new Promise(r => setTimeout(r, 0)); }
      }
      await enc.flush(); mux.finalize(); const file = new Blob([mux.target.buffer], { type: 'video/mp4' }), d = sheet('Video pronto (' + (file.size / 1e6).toFixed(1) + ' MB, senza audio).\n'), a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = 'volo-ludo.mp4'; a.textContent = 'Scarica il video'; d.insertBefore(a, d.lastChild); Volo.lastVideo = file;
    } finally { res = oldRes; size(); }
  });
}

window.Volo = {
  start(audio) { ac = audio || ac; begin(); },
  intro() { build(); state = 'intro'; ui.sm.textContent = TXT.luogo; ui.h.textContent = TXT.titolo; ui.p.textContent = TXT.invito; ui.btn.textContent = TXT.parti; ui.card.classList.remove('giu'); loop(); },
  tools: makeTools,
  measure(t) { Volo._pose(t); const c = W3.cine, piena = c.measure('piena', 3), gioco = c.measure('gioco', 6); return { piena, gioco, size: ui.cv.width + '×' + ui.cv.height }; },
  _pose(t) { build(); const s = REC; clock = t; W3.cine.reset(); for (let i = 40; i > 0; i--) { REC = i > 2; clock = t - (i - 1) / 60; draw(clock, 1 / 60); } REC = s; },
  _raw() { return { W3, setClock(c) { clock = c; }, draw, rec(v) { REC = v; }, begin, get T() { return T; } }; },
  _test(t) { build(); state = 'off'; ui.card.classList.add('giu'); ui.velo.style.opacity = 0; clock = t; W3.cine.reset(); for (let i = 40; i >= 0; i--) { clock = t - i * .033; if (i < 40) draw(t - i * .033, .033); } }
};
