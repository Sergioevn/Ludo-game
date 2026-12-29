// RESA CINEMATOGRAFICA: atmosfera fisica, nuvole volumetriche, finitura da pellicola.
// Ogni effetto è un passaggio separato, così si misura e si regola da solo.
import * as THREE from 'three';
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M4 = THREE.Matrix4;

// ---- sole a 10 gradi, un po' a destra della rotta ----
export const SUN_ALT = 10 * Math.PI / 180, SUN_AZ = 11 * Math.PI / 180;
export const SUN = new V3(Math.sin(SUN_AZ) * Math.cos(SUN_ALT), Math.sin(SUN_ALT), -Math.cos(SUN_AZ) * Math.cos(SUN_ALT));
// luna: prende il posto del sole quando è notte
export const MOON = new V3(.115, .335, -1).normalize();
// quote del sole per cui le ombre delle montagne sono già calcolate
const ALTS = [10, 6, 3, .8].map(a => a * Math.PI / 180), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const SH = { sunMap: { value: null }, sunMap2: { value: null }, sw: { value: new V4(1, 0, 0, 0) }, moonOn: { value: 0 } };
// il tempo del volo: sole alto 10 gradi, tramonto, notte
export function sky(t) {
  const deg = t < 11.5 ? 10 : t < 17.5 ? 10 - 9.2 * sm(11, 18, t) : Math.max(-8, .8 - (t - 17.5) * 2.1), d = t < 17.5 ? deg : Math.min(deg, 10 - 9.2 * sm(11, 18, 17.5)), alt = d * Math.PI / 180;
  const dir = new V3(Math.sin(SUN_AZ) * Math.cos(alt), Math.sin(alt), -Math.cos(SUN_AZ) * Math.cos(alt));
  return { deg: d, alt, dir, moon: d < -1.2, dayLight: sm(-1.2, 1.6, d), moonLight: sm(20.2, 23.5, t), night: sm(15.5, 21.5, t) };
}
const BR = [.005802, .013558, .0331], BM = .0042, BO = [.00065, .001881, .000085];

// Qualità: "piena" è la prima stesura senza risparmi, "gioco" quella ottimizzata.
export const Q = {
  piena: { half: 1, air: 48, cloudN: 48, cloudF: 36, light: 6, blur: 16, bloom: 1, lutSky: false, bakedSun: false },
  gioco: { half: .5, air: 14, cloudN: 22, cloudF: 16, light: 3, blur: 7, bloom: .5, lutSky: true, bakedSun: true }
};

const SCATTER = `
const float RG=6360.,RT=6460.;const vec3 BR=vec3(${BR}),BO=vec3(${BO.map(v => v.toFixed(6))});const float BM=${BM};
float rs(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,q=b*b-c;return q<0.?-1.:-b+sqrt(q);}
vec3 dens(float h){h=max(h,-40.);return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
vec3 sunT(vec3 p,vec3 s){float L=rs(p,s,RT)/float(LS);vec3 o=vec3(0.);for(int i=0;i<LS;i++)o+=dens(length(p+s*L*(float(i)+.5))-RG)*L;return exp(-(BR*o.x+BM*1.1*o.y+BO*o.z));}
vec3 skyScatter(vec3 d,vec3 s){
  vec3 o=vec3(0.,RG+.25,0.);d.y=max(d.y,.004);d=normalize(d);float L=rs(o,d,RT),mu=dot(d,s),pt=0.;vec3 od=vec3(0.),R=vec3(0.),M=vec3(0.),A=vec3(0.);
  for(int i=0;i<VS;i++){float u=float(i+1)/float(VS),t=L*u*u,dt=t-pt;vec3 p=o+d*(pt+dt*.5);vec3 q=dens(length(p)-RG)*dt;od+=q;pt=t;
    vec3 T=exp(-(BR*od.x+BM*1.1*od.y+BO*od.z))*sunT(p,s);R+=q.x*T;M+=q.y*T;A+=(q.x*BR+q.y*BM)*exp(-(BR*od.x+BM*od.y)*.6);}
  float g=.78,pr=.0597*(1.+mu*mu),pm=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 c=22.*(R*BR*pr+M*BM*pm)+A*vec3(.40,.47,.66)*.9;return c/(1.+dot(c,vec3(.3,.5,.2))*.34);}`;

const SKYUV = `uniform sampler2D skyLut;uniform vec3 sunS;vec3 skyL(vec3 d){float az=acos(clamp(dot(normalize(d.xz+1e-5),normalize(sunS.xz)),-1.,1.))/3.14159265;return texture(skyLut,vec2(az,sqrt(clamp(asin(clamp(d.y,0.,1.))/1.5708,0.,1.)))).rgb;}`;
const COMMON = `precision highp float;precision highp sampler3D;varying vec2 uv0;uniform vec3 sun,eye,sunCol;uniform float time;uniform mat4 invVP;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 world(vec2 u,float z){vec4 p=invVP*vec4(u*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}`;
// mappa d'ombra del sole: per ogni punto, la quota sopra la quale le montagne non lo coprono più
export const SUNMAP = { W: 760, D0: -160, L: 1900, nx: 256, nz: 512 };
export const SUNVIS = `uniform sampler2D sunMap,sunMap2;uniform vec4 sw;uniform float moonOn;vec2 suv(vec3 p){return vec2(p.x/${SUNMAP.W}.+.5,(-p.z+${-SUNMAP.D0}.)/${SUNMAP.L}.);}
  float sunVis(vec3 p){vec2 u=suv(p);float s=moonOn>.5?texture(sunMap2,u).r:dot(texture(sunMap,u),sw);return smoothstep(s-1.,s+3.,p.y);}`;
export function bakeSunMap(height) {
  const { W, D0, L, nx, nz } = SUNMAP, h = new Float32Array(nx * nz), out = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = Math.max(-7, height((i + .5) / nx * W - W / 2, D0 + (j + .5) / nz * L));
  const at = (x, d) => { const u = (x + W / 2) / W * nx - .5, v = (d - D0) / L * nz - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i > nx - 2 || j > nz - 2) return -7; const a = u - i, b = v - j, k = j * nx + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b; };
  const bake = (az, alt, out, n, ch) => { const sx = Math.sin(az), sd = Math.cos(az), T = Math.tan(alt), far = Math.min(1000, 135 / T + 40);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) / nx * W - W / 2, d = D0 + (j + .5) / nz * L; let m = -50; for (let t = 5; t < far; t += 3.5 + t * .035) { const q = at(x + sx * t, d + sd * t) - t * T; if (q > m) m = q; } out[(j * nx + i) * n + ch] = THREE.DataUtils.toHalfFloat(m); } };
  const A = new Uint16Array(nx * nz * 4), B = new Uint16Array(nx * nz * 2); ALTS.forEach((a, k) => bake(SUN_AZ, a, A, 4, k)); bake(Math.atan2(MOON.x, -MOON.z), Math.asin(MOON.y), B, 2, 0); for (let i = 0; i < h.length; i++) B[i * 2 + 1] = THREE.DataUtils.toHalfFloat(h[i]);
  const mk = (a, f) => { const t = new THREE.DataTexture(a, nx, nz, f, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  SH.sunMap.value = mk(A, THREE.RGBAFormat); SH.sunMap2.value = mk(B, THREE.RGFormat);
}

// ---- nuvole: poche e separate lungo la rotta [x, y, distanza, raggio] ----
const PUFFS = [[3, 27, 196, 21], [-24, 34, 262, 17], [6, 36, 322, 25], [30, 41, 392, 18], [-4, 33, 458, 23], [-31, 40, 545, 19], [2, 31, 618, 24], [27, 38, 700, 18], [-2, 36, 772, 23], [0, 31, 872, 44]];
const NP = 4, NT = 6;

export function cinema(r, scene, cam, creature, glow) {
  const gl = r.getContext(); if (!r.extensions.get('EXT_color_buffer_float') && !r.extensions.get('EXT_color_buffer_half_float')) throw Error('buffer HDR non disponibili');
  r.extensions.get('OES_texture_float_linear');
  const G = { ...SH, sunS: { value: SUN.clone() }, night: { value: 0 }, shaft: { value: 1 }, expo: { value: 1.36 }, moonDir: { value: MOON }, sun: { value: SUN.clone() }, eye: { value: new V3() }, sunCol: { value: new V3() }, time: { value: 0 }, invVP: { value: new M4() }, skyLut: { value: null }, noise: { value: null }, depth: { value: null }, seed: { value: 0 },
    puff: { value: Array.from({ length: NP }, () => new V4()) }, trail: { value: Array.from({ length: NT }, () => new V4()) }, px: { value: new V2() } };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const tri = new THREE.Mesh(geo); tri.frustumCulled = false; const S = new THREE.Scene(); S.add(tri); const oc = new THREE.Camera();
  const VS = 'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, uniforms = {}, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...G, ...uniforms }, defines, depthTest: false, depthWrite: false });
  const pass = (m, rt, layer) => { tri.material = m; r.setRenderTarget(rt, layer); r.render(S, oc); };
  const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  r.autoClear = true;

  // colore del sole dopo l'attraversamento dell'aria
  const sunColor = alt => { alt = Math.max(alt, -.004); const od = [0, 0, 0], RG = 6360, L = -RG * Math.sin(alt) + Math.sqrt((RG * Math.sin(alt)) ** 2 + 6460 ** 2 - RG ** 2), n = 60; for (let i = 0; i < n; i++) { const u = (i + 1) / n, u0 = i / n, t = (u * u + u0 * u0) / 2 * L, dt = (u * u - u0 * u0) * L, h = Math.max(0, Math.hypot(t * Math.cos(alt), RG + t * Math.sin(alt)) - RG); od[0] += Math.exp(-h / 8) * dt; od[1] += Math.exp(-h / 1.2) * dt; od[2] += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt; }
    return [0, 1, 2].map(k => 6.2 * Math.exp(-(BR[k] * od[0] + BM * 1.1 * od[1] + BO[k] * od[2]))); };

  // ---- texture calcolate una volta sola ----
  const lut = RT(128, 80), lutM = mk(`${COMMON}${SCATTER}uniform vec3 sunS;uniform float night;void main(){float a=uv0.x*3.14159265,e=uv0.y*uv0.y*1.5708;float sa=atan(sunS.x,-sunS.z)+a;vec3 c=skyScatter(vec3(sin(sa)*cos(e),sin(e),-cos(sa)*cos(e)),sunS);c+=night*mix(vec3(.021,.031,.082),vec3(.0032,.0065,.025),smoothstep(0.,.75,sin(e)));gl_FragColor=vec4(c,1.);}`, {}, { VS: 32, LS: 8 }); G.skyLut.value = lut.texture; let lutKey = '';
  const NS = 64, vol = new THREE.WebGL3DRenderTarget(NS, NS, NS, { depthBuffer: false }); vol.texture.wrapS = vol.texture.wrapT = vol.texture.wrapR = THREE.RepeatWrapping; vol.texture.minFilter = vol.texture.magFilter = THREE.LinearFilter;
  const nm = mk(`precision highp float;varying vec2 uv0;uniform float slice;
    vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float worley(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p);float m=1.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z);vec3 d=o+h3(mod(i+o,f)+f)-q;m=min(m,dot(d,d));}return 1.-clamp(sqrt(m),0.,1.);}
    float gr(vec3 i,vec3 q,vec3 o,float f){return dot(h3(mod(i+o,f)+f*3.)*2.-1.,q-o);}
    float perlin(vec3 p,float f){p*=f;vec3 i=floor(p),q=fract(p),u=q*q*q*(q*(q*6.-15.)+10.);
      return mix(mix(mix(gr(i,q,vec3(0),f),gr(i,q,vec3(1,0,0),f),u.x),mix(gr(i,q,vec3(0,1,0),f),gr(i,q,vec3(1,1,0),f),u.x),u.y),mix(mix(gr(i,q,vec3(0,0,1),f),gr(i,q,vec3(1,0,1),f),u.x),mix(gr(i,q,vec3(0,1,1),f),gr(i,q,vec3(1),f),u.x),u.y),u.z);}
    void main(){vec3 p=vec3(uv0,slice);float pf=perlin(p,4.)+.5*perlin(p,8.)+.25*perlin(p,16.);pf=clamp(pf*.6+.5,0.,1.);
      float w=worley(p,4.)*.625+worley(p,8.)*.25+worley(p,16.)*.125;float d=worley(p,8.)*.6+worley(p,16.)*.4;
      gl_FragColor=vec4(clamp(w+pf*(1.-w)*.62,0.,1.),d,pf,1.);}`, { slice: { value: 0 } });
  for (let i = 0; i < NS; i++) { nm.uniforms.slice.value = (i + .5) / NS; pass(nm, vol, i); } G.noise.value = vol.texture; nm.dispose();

  // ---- aria e nuvole ----
  const marchFS = `${COMMON}${SKYUV}${SCATTER}
    uniform sampler2D depth;uniform sampler3D noise;uniform vec4 puff[${NP}],trail[${NT}];uniform float seed,night,shaft;
    ${SUNVIS}
    float vis(vec3 p){
    #if BAKED==1
      return sunVis(p);
    #else
      float v=1.;for(int i=1;i<=28;i++){float t=5.+float(i*i)*.95;vec3 q=p+sun*t;v=min(v,smoothstep(-1.,3.,q.y-texture(sunMap2,suv(q)).g));}return v;
    #endif
    }
    vec3 skyC(vec3 d){
    #if LUTSKY==1
      return skyL(d);
    #else
      return skyScatter(d,sunS)+night*mix(vec3(.021,.031,.082),vec3(.0032,.0065,.025),smoothstep(0.,.75,d.y));
    #endif
    }
    const float LB=128.,LT=172.;
    // il varco lasciato dalla creatura: si allarga e poi si richiude alle sue spalle
    float hole(vec3 p){float k=1.;for(int i=0;i<${NT - 1};i++){vec3 a=trail[i].xyz,b=trail[i+1].xyz-a,q=p-a;float h=clamp(dot(q,b)/max(dot(b,b),1e-3),0.,1.);vec3 e=q-b*h;e.y*=1.45;float R=mix(trail[i].w,trail[i+1].w,h);k=min(k,smoothstep(R*.62,R*1.25,length(e)));}return k;}
    float puffD(vec3 p,bool fine){float e=-1.;for(int i=0;i<${NP};i++){vec3 q=(p-puff[i].xyz)/puff[i].w;q.y*=q.y<0.?2.7:1.75;e=max(e,1.-length(q));}
      if(e<=0.)return 0.;vec3 w=vec3(time*.35,0.,0.);vec3 n=texture(noise,(p+w)*.0215).rgb;n.r=n.r*.7+texture(noise,(p-w)*.034).r*.3;float d=e*1.35+(n.r-.74)*2.6;
      if(fine&&d>0.&&d<.5){float f=texture(noise,(p-w)*.061).g;d-=(1.-f)*.30*(1.-d*2.);}
      return d<=0.?0.:clamp(d*2.6,0.,1.)*hole(p);}
    float layerD(vec3 p,bool fine){float h=(p.y-LB)/(LT-LB);if(h<=0.||h>=1.)return 0.;vec3 w=vec3(time*.9,0.,time*.2);
      float c=texture(noise,vec3((p.xz+w.xz)*.00175,.37)).b;float n=texture(noise,(p+w)*vec3(.0068,.0085,.0068)).r;
      float d=n-.50-night*.13-(1.-smoothstep(.40,.60,c))*.42-pow(h,2.)*.22-(1.-smoothstep(0.,.14,h))*.32;
      if(fine&&d>0.&&d<.25)d-=(1.-texture(noise,p*.029).g)*.12;return clamp(d*3.2,0.,1.);}
    float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
    // luce di una particella di nuvola: auto-ombra verso il sole, bordo acceso in controluce
    vec3 shade(vec3 p,float d,float mu,bool near,float k){float od=0.,s=near?2.6:7.,t=s*.4;for(int i=0;i<LSTEP;i++){vec3 q=p+sun*t;od+=(near?puffD(q,false):layerD(q,false))*s;t+=s;s*=1.75;}od*=k;
      float ph=hg(mu,.82)*.42+hg(mu,.45)*.55+hg(mu,-.2)*.35;float b=exp(-od)+.24*exp(-od*.24)+.07*exp(-od*.07);
      float powder=1.-.55*exp(-d*5.);vec3 amb=mix(skyL(vec3(0.,.25,1.)),skyL(vec3(0.,.95,.2)),near?.45:.3)*.50;
      return sunCol*ph*b*powder*2.5*(near?vis(p+sun*4.):1.)+amb;}
    void main(){
      float z=texture(depth,uv0).r;vec3 ro=eye,far=world(uv0,.9999),rd=normalize(far-ro);bool bg=z>=.99999;float D=bg?1500.:min(length(world(uv0,z)-ro),1500.);
      float j=ign(gl_FragCoord.xy+5.588238*mod(seed,64.)),mu=dot(rd,sun);
      vec3 C=vec3(0.);float T=1.,tw=0.,ts=0.;
    #if CLOUDS==1
      // nuvole sulla rotta
      float a=1e5,b=0.;for(int i=0;i<${NP};i++){vec3 s=vec3(1.,1.75,1.)/puff[i].w;vec3 o=(ro-puff[i].xyz)*s,d=rd*s;float A=dot(d,d),B=dot(o,d),q=B*B-A*(dot(o,o)-1.);if(q>0.){q=sqrt(q);float t0=max((-B-q)/A,0.),t1=(-B+q)/A;if(t1>t0){a=min(a,t0);b=max(b,t1);}}}
      b=min(b,D);if(b>a){float ds=max((b-a)/float(CN),1.1);float t=a+ds*j;for(int i=0;i<CN;i++){if(t>b||T<.02)break;vec3 p=ro+rd*t;float d=puffD(p,true);if(d>.002){vec3 L=shade(p,d,mu,true,.20);float e=exp(-d*.24*ds);C+=T*(1.-e)*L;tw+=T*(1.-e);ts+=T*(1.-e)*t;T*=e;}t+=ds;}}
      // strato rotto sopra le cime
      if(rd.y>.03){float t0=max((LB-ro.y)/rd.y,0.),t1=min(min((LT-ro.y)/rd.y,D),1500.);if(t1>t0&&T>.02){float ds=min((t1-t0)/float(CF),15.);float t=t0+ds*j;for(int i=0;i<CF;i++){if(T<.02||t>t1)break;vec3 p=ro+rd*t;float d=layerD(p,true);if(d>.002){vec3 L=shade(p,d,mu,false,.055);float e=exp(-d*.075*ds);C+=T*(1.-e)*L;tw+=T*(1.-e);ts+=T*(1.-e)*t;T*=e;}t+=ds;}}}
    #endif
      float tc=tw>.001?ts/tw:1e5,al=1.-T;
      // aria: foschia, nebbia nelle valli e raggi tra le montagne
      vec3 I=vec3(0.);float A=1.,Ac=1.;
    #if AIR==1
      vec3 hd=normalize(vec3(rd.x,max(rd.y,.012),rd.z)),sk=skyC(hd)*mix(.55,1.,smoothstep(-.5,-.02,rd.y));float pt=0.;float R=bg?1100.:D;
      vec3 lit=sk*1.02,dark=mix(lit,sk*vec3(.20,.27,.42),shaft);
      for(int i=0;i<AN;i++){float u=(float(i)+1.)/float(AN),t=R*pow(u,1.7),dt=t-pt,m=pt+dt*j;vec3 p=ro+rd*m;
        float s=.0009+.0042*exp(-max(p.y+3.,0.)/13.)+.0011*exp(-max(p.y-20.,0.)/60.);float e=exp(-s*dt),v=vis(p);
        I+=A*(1.-e)*mix(dark,lit,v)*(m>tc?T:1.);A*=e;if(t<=tc)Ac=A;pt=t;}
    #endif
      gl_FragColor=vec4(C*Ac+I,A*T);}`;
  const marcher = (q, clouds, air) => mk(marchFS, {}, { VS: 24, LS: 6, LSTEP: q.light, CN: q.cloudN, CF: q.cloudF, AN: q.air, BAKED: +q.bakedSun, LUTSKY: +q.lutSky, CLOUDS: +clouds, AIR: +air });

  // ---- unione: scena + aria + nuvole, con ricostruzione che rispetta i contorni ----
  const compose = mk(`${COMMON}${SKYUV}uniform vec3 sunDisc;uniform sampler2D depth,scene,vol;uniform vec2 px,vt;
    float lin(float z){return 1./(1.0001-z);}uniform float night;uniform vec3 moonDir;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    vec3 nightSky(vec3 n){float m=dot(n,moonDir);vec3 c=vec3(.10,.14,.30)*(pow(max(m,0.),60.)*.8+pow(max(m,0.),700.)*1.6);
      vec3 o=normalize(moonDir+vec3(-.026,.021,0.));float disc=smoothstep(.99925,.99945,m)*(1.-smoothstep(.99905,.99935,dot(n,o)));c=mix(c,vec3(5.4,5.,4.2),disc);
      vec2 q=vec2(atan(n.x,-n.z),asin(clamp(n.y,-1.,1.)))*78.,g=floor(q);float r=h2(g);vec2 e=fract(q)-.5-(vec2(h2(g+3.),h2(g+7.))-.5)*.6;
      float band=exp(-pow((n.x*.75+n.y*.62-.32)*5.,2.)),st=step(.87-band*.2,r)*smoothstep(.16,.02,length(e))*(.55+.45*sin(time*2.+r*90.));
      return c+(st*(.5+1.6*h2(g+11.))*mix(vec3(.75,.85,1.),vec3(1.,.88,.68),h2(g+1.))+band*vec3(.030,.026,.058))*smoothstep(-.02,.15,n.y);}
    void main(){float z=texture(depth,uv0).r;vec3 rd=normalize(world(uv0,.9999)-eye);vec4 s=vec4(0.);float w=0.,lz=lin(z);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 u=uv0+vec2(x,y)*vt;float q=lin(texture(depth,u).r),k=(x==0?1.:.62)*(y==0?1.:.62)/(.04+abs(q-lz)/lz);s+=texture(vol,u)*k;w+=k;}s/=w;
      vec3 c;if(z>=.99999){float m=dot(rd,sunS);c=skyL(rd)*smoothstep(-.05,.02,rd.y+.05);c+=sunDisc*(smoothstep(.99958,.99978,m)*9.+pow(max(m,0.),900.)*.7)*step(0.,rd.y)+nightSky(rd)*night;}
      else{c=texture(scene,uv0).rgb;c=pow(max(c,0.),vec3(2.2))*1.25;}
      gl_FragColor=vec4(c*s.a+s.rgb,1.);}`, { scene: { value: null }, vol: { value: null }, vt: { value: new V2() }, sunDisc: { value: new V3() } });

  // ---- velocità: camera, corpo rigido e battito d'ali ----
  const vel = { prevVP: { value: new M4() }, VP: { value: new M4() }, rigid: { value: new M4() }, who: { value: new V3() }, prevModel: { value: new M4() }, shutter: { value: .5 } };
  const velCam = mk(`${COMMON}uniform sampler2D depth;uniform mat4 prevVP,rigid;uniform vec3 who;void main(){float z=texture(depth,uv0).r;vec3 p=world(uv0,min(z,.99995));vec4 q=vec4(p,1.);if(distance(p,who)<8.5)q=rigid*q;q=prevVP*q;gl_FragColor=vec4(uv0-(q.xy/q.w*.5+.5),0.,1.);}`, vel);
  const velMat = new THREE.ShaderMaterial({ uniforms: { ...G, ...vel }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 prev;uniform mat4 prevVP,prevModel;varying vec4 a,b;void main(){a=projectionMatrix*modelViewMatrix*vec4(position,1.);b=prevVP*prevModel*vec4(prev,1.);gl_Position=a;}', fragmentShader: 'varying vec4 a,b;uniform sampler2D depth;uniform vec2 px;void main(){float z=texture2D(depth,gl_FragCoord.xy*px).r;if(gl_FragCoord.z>z+.0004)discard;gl_FragColor=vec4((a.xy/a.w-b.xy/b.w)*.5,0.,1.);}' });
  const ghosts = new THREE.Scene(); ghosts.matrixAutoUpdate = false; const pairs = [];
  for (const m of creature.children) if (m.isMesh) { const p = m.geometry.attributes.position; m.geometry.setAttribute('prev', new THREE.BufferAttribute(p.array.slice(), 3).setUsage(THREE.DynamicDrawUsage)); const o = new THREE.Mesh(m.geometry, velMat); o.frustumCulled = false; o.matrixAutoUpdate = false; ghosts.add(o); pairs.push(o); }
  const blurM = n => mk(`${COMMON}uniform sampler2D src,velT;uniform float shutter,seed;void main(){vec2 v=texture(velT,uv0).xy*shutter;float l=length(v);v*=min(1.,.045/max(l,1e-6));vec3 c=texture(src,uv0).rgb;if(l<.0007){gl_FragColor=vec4(c,1.);return;}float j=ign(gl_FragCoord.xy+seed*2.3)-.5,w=1.;for(int i=0;i<N;i++){vec2 o=v*((float(i)+.5+j)/float(N)-.5);vec2 u=clamp(uv0+o,.001,.999);float k=smoothstep(0.,1.,.15+length(texture(velT,u).xy*shutter)/l);c+=texture(src,u).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`, { src: { value: null }, velT: { value: null }, shutter: vel.shutter }, { N: n });

  // ---- bagliore: solo le luci davvero forti ----
  const down = mk(`varying vec2 uv0;uniform sampler2D src;uniform vec2 tx;uniform float first,thr;void main(){vec3 c=(texture2D(src,uv0+tx*vec2(-1,-1)).rgb+texture2D(src,uv0+tx*vec2(1,-1)).rgb+texture2D(src,uv0+tx*vec2(-1,1)).rgb+texture2D(src,uv0+tx).rgb)*.25;if(first>.5){float l=max(c.r,max(c.g,c.b));c=min(c*smoothstep(thr,thr*1.9,l),vec3(16.));}gl_FragColor=vec4(c,1.);}`, { src: { value: null }, tx: { value: new V2() }, first: { value: 0 }, thr: { value: 2.6 } });
  const up = mk(`varying vec2 uv0;uniform sampler2D src;uniform vec2 tx;void main(){vec3 c=texture2D(src,uv0).rgb*4.;c+=(texture2D(src,uv0+tx*vec2(1,0)).rgb+texture2D(src,uv0-tx*vec2(1,0)).rgb+texture2D(src,uv0+tx*vec2(0,1)).rgb+texture2D(src,uv0-tx*vec2(0,1)).rgb)*2.;c+=texture2D(src,uv0+tx).rgb+texture2D(src,uv0-tx).rgb+texture2D(src,uv0+tx*vec2(1,-1)).rgb+texture2D(src,uv0+tx*vec2(-1,1)).rgb;gl_FragColor=vec4(c/16.*.85,1.);}`, { src: { value: null }, tx: { value: new V2() } }); up.blending = THREE.AdditiveBlending; up.transparent = true;

  // ---- finitura da pellicola ----
  const film = mk(`${COMMON}uniform sampler2D src,bloom;uniform vec2 px;uniform float seed,expo;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec3 hable(vec3 x){return ((x*(.22*x+.03)+.002)/(x*(.22*x+.30)+.06))-.0333;}
    void main(){vec2 d=uv0-.5;float r2=dot(d,d);vec2 o=d*r2*.011;
      vec3 c=vec3(texture(src,uv0+o).r,texture(src,uv0).g,texture(src,uv0-o).b)+texture(bloom,uv0).rgb*.16;
      c*=1.-smoothstep(.12,.62,r2)*.42;
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08);
      // curva filmica con spalla lunga: il bianco pieno resta fuori portata
      c=hable(max(c,0.)*expo)/hable(vec3(20.));c=mix(c,c*c*(3.-2.*c),.35);c=pow(max(c,0.),vec3(1./2.2));
      l=dot(c,vec3(.2126,.7152,.0722));c+=vec3(-.020,-.002,.034)*(1.-smoothstep(0.,.5,l));c*=mix(vec3(1.),vec3(1.035,1.,.93),smoothstep(.45,.95,l));
      float g=h(gl_FragCoord.xy+seed*17.13)+h(gl_FragCoord.yx+seed*31.7)-1.;c+=g*.028*(1.-.6*l);
      gl_FragColor=vec4(clamp(c,0.,.975),1.);}`, { src: { value: null }, bloom: { value: null } });
  const accum = mk('varying vec2 uv0;uniform sampler2D src;uniform float k;void main(){gl_FragColor=vec4(texture2D(src,uv0).rgb*k,1.);}', { src: { value: null }, k: { value: 1 } }); accum.blending = THREE.AdditiveBlending; accum.transparent = true;

  const lights = new THREE.Scene(), lightM = glow.map(({ obj, size, core, halo, amount, fade }) => { const m = new THREE.ShaderMaterial({ uniforms: { ...G, volT: { value: null }, res: { value: 800 }, amount: { value: 0 }, core: { value: new V3(...core) }, halo: { value: new V3(...halo) } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float res,time;varying float k,dz;void main(){vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;float d=-e.z;gl_PointSize=clamp(res*${size.toFixed(2)}/max(d,.1),2.,90.);dz=gl_Position.z/gl_Position.w*.5+.5;k=exp(-d*${fade})*smoothstep(4.,12.,d)*(.82+.18*sin(time*3.+position.x*7.));}`,
      fragmentShader: 'precision highp float;uniform sampler2D depth,volT;uniform vec2 px;uniform vec3 core,halo;uniform float amount;varying float k,dz;void main(){vec2 u=gl_FragCoord.xy*px;if(dz>texture2D(depth,u).r+.00002)discard;float r=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-r);gl_FragColor=vec4((core*smoothstep(.34,.16,r)+halo*g*g*g)*k*amount*(.3+.7*texture2D(volT,u).a),1.);}' });
    obj.material = m; obj.visible = true; lights.add(obj); return { m, amount }; });

  let q = Q.gioco, T = {}, volM, blur, path = [], first = true, W = 0, H = 0;
  function targets(w, h) {
    for (const t of Object.values(T)) (Array.isArray(t) ? t : [t]).forEach(x => x.dispose?.()); W = w; H = h;
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    T = { scene: RT(w, h, { depthBuffer: true, depthTexture: dt, samples: 4 }), vol: RT(w * q.half, h * q.half), hdr: RT(w, h), vel: RT(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), blur: RT(w, h), acc: RT(w, h), bloom: [] };
    let bw = w * q.bloom, bh = h * q.bloom; for (let i = 0; i < 5; i++) { T.bloom.push(RT(bw, bh)); bw /= 2; bh /= 2; }
    G.depth.value = dt; G.px.value.set(1 / w, 1 / h);
  }
  function quality(n) { q = Q[n]; volM?.dispose(); blur?.dispose(); volM = marcher(q, true, true); blur = blurM(q.blur); if (W) targets(W, H); }
  quality('gioco');

  const vp = new M4(), prevVP = new M4(), prevModel = new M4(), tmp = new M4();
  function prepare(t, dt, clock, frame) {
    cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); G.invVP.value.copy(vp).invert(); G.eye.value.copy(cam.position); G.time.value = clock; G.seed.value = frame % 64;
    const K = sky(t), dayC = sunColor(K.alt); G.sunS.value.copy(K.dir); G.sun.value.copy(K.moon ? MOON : K.dir); G.night.value = K.night; SH.moonOn.value = +K.moon;
    if (K.moon) G.sunCol.value.set(.50, .62, 1.0).multiplyScalar(.42 * K.moonLight); else G.sunCol.value.set(...dayC).multiplyScalar(K.dayLight);
    compose.uniforms.sunDisc.value.set(...dayC); G.shaft.value = K.moon ? .55 * K.moonLight : K.dayLight; G.expo.value = 1.36 + .42 * K.night; down.uniforms.thr.value = 2.6 - 1.75 * K.night;
    { const a = Math.max(.8, Math.min(10, K.deg)), D = [10, 6, 3, .8]; let i = 0; while (i < 2 && a < D[i + 1]) i++; const f = (D[i] - a) / (D[i] - D[i + 1]), w = [0, 0, 0, 0]; w[i] = 1 - f; w[i + 1] = f; SH.sw.value.set(...w); }
    { const key = K.deg.toFixed(2) + K.night.toFixed(2); if (key !== lutKey) { lutKey = key; pass(lutM, lut); } }
    for (const l of lightM) l.m.uniforms.amount.value = l.amount(t);
    const zc = cam.position.z, live = PUFFS.filter(p => -p[2] - p[3] < zc + 2).slice(0, NP); G.puff.value.forEach((v, i) => { const p = live[i]; p ? v.set(p[0], p[1], -p[2], p[3]) : v.set(0, -999, 0, 1); });
    // scia: il varco si apre attorno a lei e si richiude dopo circa un secondo e mezzo
    const c = creature.position; if (first || !path.length || Math.abs(path[0].z - c.z) > 40) path = []; if (!path.length || path[0].z - c.z > 1.2) path.unshift(c.clone()); while (path.length > 46) path.pop();
    const V = G.trail.value, cp = cam.position, back = n => path[Math.min(path.length - 1, n)];
    V[0].set(c.x, c.y + .5, c.z - 6, 6.5); V[1].set(c.x, c.y + .8, c.z + 1, 9.5); V[2].set((c.x + cp.x) / 2, (c.y + cp.y) / 2, (c.z + cp.z) / 2, 9.5); V[3].set(cp.x, cp.y, cp.z, 8);
    V[4].set(back(16).x, back(16).y + 1, back(16).z, 9); V[5].set(back(36).x, back(36).y + 2, back(36).z, 3);
    if (first) { prevVP.copy(vp); prevModel.copy(creature.matrixWorld); for (const o of pairs) o.geometry.attributes.prev.array.set(o.geometry.attributes.position.array); }
    vel.prevVP.value.copy(prevVP); vel.prevModel.value.copy(prevModel); vel.rigid.value.copy(prevModel).multiply(tmp.copy(creature.matrixWorld).invert()); vel.who.value.copy(creature.position); vel.shutter.value = .5 * Math.min(1.5, (1 / 60) / Math.max(dt, .004));
    for (const o of pairs) { o.matrix.copy(creature.matrixWorld); o.matrixWorld.copy(creature.matrixWorld); o.geometry.attributes.prev.needsUpdate = true; }
  }
  function commit() { prevVP.copy(vp); prevModel.copy(creature.matrixWorld); for (const o of pairs) o.geometry.attributes.prev.array.set(o.geometry.attributes.position.array); first = false; }
  const P = {
    scena() { r.setRenderTarget(T.scene); r.render(scene, cam); },
    volumi() { pass(volM, T.vol); },
    unione() { compose.uniforms.scene.value = T.scene.texture; compose.uniforms.vol.value = T.vol.texture; compose.uniforms.vt.value.set(1 / T.vol.width, 1 / T.vol.height); pass(compose, T.hdr); if (G.night.value > 0) { for (const l of lightM) { l.m.uniforms.volT.value = T.vol.texture; l.m.uniforms.res.value = H; } r.autoClear = false; r.setRenderTarget(T.hdr); r.render(lights, cam); r.autoClear = true; } },
    velocita() { pass(velCam, T.vel); r.autoClear = false; ghosts.matrixWorldAutoUpdate = false; r.setRenderTarget(T.vel); r.render(ghosts, cam); r.autoClear = true; },
    mosso() { blur.uniforms.src.value = T.hdr.texture; blur.uniforms.velT.value = T.vel.texture; pass(blur, T.blur); },
    bagliore(src) { const B = T.bloom; for (let i = 0; i < B.length; i++) { const s = i ? B[i - 1] : src; down.uniforms.src.value = s.texture; down.uniforms.tx.value.set(.5 / B[i].width, .5 / B[i].height); down.uniforms.first.value = i ? 0 : 1; pass(down, B[i]); } r.autoClear = false; for (let i = B.length - 1; i > 0; i--) { up.uniforms.src.value = B[i].texture; up.uniforms.tx.value.set(1 / B[i].width, 1 / B[i].height); pass(up, B[i - 1]); } r.autoClear = true; },
    pellicola(src, out = null) { film.uniforms.src.value = src.texture; film.uniforms.bloom.value = T.bloom[0].texture; pass(film, out); }
  };
  let frame = 0;
  const api = {
    Q, P, get T() { return T; }, size: targets, quality, reset() { first = true; path = []; },
    render(t, dt, clock) { prepare(t, dt, clock, ++frame); P.scena(); P.volumi(); P.unione(); P.velocita(); P.mosso(); P.bagliore(T.blur); P.pellicola(T.blur); commit(); },
    // registrazione: più istanti veri per ogni fotogramma, senza buffer di velocità
    record(n, step) { r.setRenderTarget(T.acc); r.clear(); for (let i = 0; i < n; i++) { const [t, dt, clock] = step(i, n); prepare(t, dt, clock, ++frame); P.scena(); P.volumi(); P.unione(); accum.uniforms.src.value = T.hdr.texture; accum.uniforms.k.value = 1 / n; r.autoClear = false; pass(accum, T.acc); r.autoClear = true; commit(); } P.bagliore(T.acc); P.pellicola(T.acc); },
    // cronometro: ogni passaggio ripetuto e chiuso leggendo un pixel, così il conto include la GPU
    measure(name, reps = 6) {
      const old = q; api.quality(name); const buf = new Uint8Array(4), px = new RT1(), sync = () => { r.setRenderTarget(px.t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
      P.scena(); P.volumi(); P.unione(); P.velocita(); P.mosso(); P.bagliore(T.blur); const only = [marcher(q, true, false), marcher(q, false, true)], out = {}; const run = (k, f) => { f(); sync(); const a = performance.now(); let n = 0, e = 0; do { for (let i = 0; i < reps; i++) f(); sync(); n += reps; e = performance.now() - a; } while (e < 160); out[k] = e / n; };
      run('Vuoto', () => {}); run('Scena 3D', P.scena); run('Nuvole volumetriche', () => pass(only[0], T.vol)); run('Cielo, nebbia e raggi', () => pass(only[1], T.vol)); run('Unione', P.unione); run('Velocità', P.velocita); run('Mosso', P.mosso); run('Bagliore', () => P.bagliore(T.blur)); run('Pellicola', () => P.pellicola(T.blur, T.acc));
      const v = out.Vuoto; delete out.Vuoto; for (const k in out) out[k] = Math.max(0, out[k] - v); only.forEach(m => m.dispose()); px.t.dispose(); api.quality(Object.keys(Q).find(k => Q[k] === old)); return out;
    }
  };
  function RT1() { this.t = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); pass(accum, this.t); }
  return api;
}
