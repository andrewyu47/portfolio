/**
 * The prop shop: builders every scene can share. Sky domes (dusk, night, or drawn in pencil
 * on paper), procedural terrain (lit, or as a contour drawing), water, star fields, drifting
 * motes, glowing tubes that draw themselves, a glyph atlas for fields of letters, photo
 * prints, canvas text, and voxel bars.
 *
 * Most of these come from the Limits of Language deck (lib.js there). Each material that
 * can be drawn in pencil exposes `u.uPencil`, which the day mode sets to 1.
 */
import { THREE, U, GU, ADD, ADDA, PRE, col, V3, rng, lerp } from './core.js';

const GLN = `
float h12(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),u.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vnoise(p);p=p*2.03+17.1;a*=.5;}return v;}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`;
export { GLN };

/** Seeded 2D gradient noise for building geometry on the CPU. */
export function noise2(seed) {
  const r = rng(seed), P = new Uint16Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const a = G[P[P[xi] + yi]], b = G[P[P[xi + 1] + yi]], c = G[P[P[xi] + yi + 1]], d = G[P[P[xi + 1] + yi + 1]], u = f(xf), v = f(yf);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
}
export const fbm2 = (n, x, y, o = 5) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * n(x * f + i * 7.7, y * f - i * 3.1); f *= 2.03; a *= 0.5; } return v; };

export const smat = (o) => new THREE.ShaderMaterial(o);
export const PLANE_V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

/** A perspective camera that remembers its design field of view (the engine widens it on tall screens). */
export function cam(fov, p, look, near = 0.1, far = 4000) {
  const c = new THREE.PerspectiveCamera(fov, 16 / 9, near, far);
  c.position.copy(p);
  if (look) c.lookAt(look);
  c.userData.fov0 = fov;
  c.updateMatrixWorld();
  return c;
}
export function aim(c, p, look) { c.position.copy(p); c.lookAt(look); c.updateMatrixWorld(); }

export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.cv = cv; t.g = g;
  return t;
}

// A soft glow drawn white fading to black on an opaque square: additive blending then adds
// only the light, never a disc edge (the deck's "glowing discs" bug).
let _glow;
export function glowTex() {
  return _glow || (_glow = canvasTex(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, 255], [0.1, 170], [0.3, 60], [0.6, 14], [1, 0]].forEach(([o, v]) => r.addColorStop(o, `rgb(${v},${v},${v})`));
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  }));
}
export function glowSprite(color, size) {
  const m = new THREE.SpriteMaterial({ map: glowTex(), color: col(color), ...ADDA });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

// ---- sky dome (follows the camera) ----
const SKY_F = `${GLN}
varying vec3 vD;uniform vec3 uTop,uMid,uBot,uSun,uSunCol,uPaper,uInk;uniform float uSunSize,uGlow,uReveal,uPencil,uStars,uTime,uHaze;
void main(){vec3 d=normalize(vD);float y=d.y;
 vec3 c=y>0.?mix(uMid,uTop,pow(clamp(y+uHaze,0.,1.),.5)):mix(uMid,uBot,clamp(-y*5.,0.,1.));
 float sd=max(dot(d,uSun),0.);c+=uSunCol*(pow(sd,uGlow)*.55+pow(sd,90.)*.8);c+=uSunCol*5.*smoothstep(1.-uSunSize,1.-uSunSize*.4,sd);
 if(uStars>0.){vec3 g=d*190.;vec3 ip=floor(g);float r=h13(ip);vec3 fp=fract(g)-.5;float tw=.6+.4*sin(uTime*1.7+r*91.);
  c+=vec3(.9,.95,1.)*smoothstep(.22,0.,length(fp))*step(.982,r)*(r-.982)*55.*tw*uStars*smoothstep(-.05,.2,y);}
 float ang=acos(clamp(dot(d,uSun),-1.,1.));float ring=smoothstep(.0035,0.,abs(ang-.055))*step(.0001,uSunSize);
 float paperN=fbm(d.xz*40.+d.y*13.)*.05;vec3 pen=mix(uPaper*(1.-paperN),uInk,ring*.75);
 c=mix(c,pen,uPencil);c=mix(vec3(1.),c,uReveal);gl_FragColor=vec4(c,1.);}`;
export function makeSky(o = {}) {
  const u = {
    uTop: U(col(o.top || '#0b1a3a')), uMid: U(col(o.mid || '#e9895a')), uBot: U(col(o.bot || '#1a1410')), uSun: U((o.sun || V3(0, 0.05, -1)).clone().normalize()),
    uSunCol: U(col(o.sunCol || '#ffb070')), uSunSize: U(o.sunSize ?? 0.0011), uGlow: U(o.glow ?? 6), uReveal: U(1), uPencil: U(0), uPaper: U(col('#f4f1e8')), uInk: U(col('#2b2b30')),
    uStars: U(o.stars ?? 0), uTime: GU.uTime, uHaze: U(o.haze ?? 0),
  };
  const m = new THREE.Mesh(new THREE.SphereGeometry(o.r || 1500, 48, 24), smat({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: SKY_F,
  }));
  m.renderOrder = -100; m.frustumCulled = false; m.u = u;
  m.follow = (c) => m.position.copy(c.position);
  return m;
}

// ---- terrain: colored, pencil-drawn, or white ----
const TER_V = `varying vec3 vW,vN;varying float vH;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vH=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TER_F = `${GLN}
varying vec3 vW,vN;varying float vH;
uniform vec3 uSun,uSunCol,uAmbTop,uAmbBot,uFog,uPaper,uInk,uDrawC,uGrass,uDry;uniform float uFogD,uPencil,uReveal,uSea,uHi,uDraw,uDark,uContour;
void main(){vec3 n=normalize(vN);float slope=1.-n.y,h=vH,hh=h/uHi;
 vec3 grass=uGrass,dry=uDry,rock=vec3(.3,.27,.25),snow=vec3(.9,.92,.96),sand=vec3(.6,.53,.38);
 float nz=fbm(vW.xz*.03);vec3 c=mix(grass,dry,smoothstep(.2,.55,hh+nz*.3-.1));
 c=mix(c,rock,smoothstep(.32,.58,slope*1.5+hh*.25));c=mix(c,snow,smoothstep(.74,.86,hh+nz*.12)*smoothstep(.6,.3,slope));
 c=mix(sand,c,smoothstep(uSea+.4,uSea+2.2,h));
 float dif=max(dot(n,uSun),0.);vec3 lit=c*(uSunCol*dif*1.25+mix(uAmbBot,uAmbTop,n.y*.5+.5))*(1.-uDark);
 float dist=length(vW-cameraPosition);float fog=1.-exp(-dist*uFogD);lit=mix(lit,uFog,fog);
 float k=h*uContour;float fk=fract(k);float wk=fwidth(k)*1.1;float cl=1.-smoothstep(0.,wk,min(fk,1.-fk));
 float k5=h*uContour*.2;float f5=fract(k5);float w5=fwidth(k5)*1.6;cl=max(cl,1.-smoothstep(0.,w5,min(f5,1.-f5)));
 float sh=1.-dif;vec2 sp=gl_FragCoord.xy;float h1=step(.55,fract((sp.x+sp.y)*.11))*smoothstep(.3,.8,sh);float h2=step(.55,fract((sp.x-sp.y)*.11))*smoothstep(.6,.95,sh);
 float drawn=smoothstep(uDraw,uDraw-60.,length(vW.xz-uDrawC.xz));
 float ink=clamp(cl*.8+h1*.3+h2*.28,0.,1.)*(1.-fog*.9)*drawn;float grain=fbm(sp*.35)*.06;
 vec3 pen=mix(uPaper*(1.-grain),uInk,ink);
 vec3 o=mix(lit,pen,uPencil);o=mix(vec3(1.),o,uReveal);gl_FragColor=vec4(o,1.);}`;
export function makeTerrain(o = {}) {
  const S = o.size || 1600, N = o.seg || 220, amp = o.amp || 60, sc = o.scale || 0.005, n = noise2(o.seed || 7);
  const hf = (x, z) => {
    let h = fbm2(n, x * sc, z * sc, 6);
    const rd = 1 - Math.abs(n(x * sc * 0.45 + 9, z * sc * 0.45 - 3));
    h = (h * 0.75 + rd * rd * 0.5) * amp;
    return o.shape ? o.shape(x, z, h) : h;
  };
  const g = new THREE.PlaneGeometry(S, S, N, N);
  g.rotateX(-Math.PI / 2);
  const P = g.attributes.position;
  let hi = 1;
  for (let i = 0; i < P.count; i++) { const h = hf(P.getX(i), P.getZ(i)); P.setY(i, h); hi = Math.max(hi, h); }
  g.computeVertexNormals();
  const u = {
    uSun: U((o.sun || V3(-0.3, 0.25, -1)).clone().normalize()), uSunCol: U(col(o.sunCol || '#ffd2a0')), uAmbTop: U(col(o.ambTop || '#4c5f88')), uAmbBot: U(col(o.ambBot || '#2a2018')),
    uFog: U(col(o.fog || '#c98a6a')), uFogD: U(o.fogD ?? 0.003), uPencil: U(0), uReveal: U(1), uSea: U(o.sea ?? -999), uHi: U(hi), uPaper: U(col('#f4f1e8')), uInk: U(col('#34343a')),
    uDraw: U(1e6), uDrawC: U(V3()), uDark: U(o.dark ?? 0), uContour: U(o.contour ?? 0.22), uGrass: U(col(o.grass || '#29451a')), uDry: U(col(o.dry || '#6b5e33')),
  };
  const m = new THREE.Mesh(g, smat({ uniforms: u, vertexShader: TER_V, fragmentShader: TER_F }));
  m.u = u; m.h = hf; m.hi = hi;
  return m;
}

// ---- water ----
const WAT_F = `${GLN}
varying vec3 vW;uniform vec4 uSpec;uniform vec3 uSun,uSunCol,uSkyHi,uSkyLo,uDeep,uFog;uniform float uFogD,uTime,uReveal,uPencil,uAmp;uniform vec3 uPaper,uInk;
float hgt(vec2 p){float t=uTime;return (fbm(p*.05+vec2(t*.04,t*.02))*1.2+fbm(p*.19-vec2(t*.07,-t*.05))*.45+vnoise(p*.9+t*.3)*.12)*uAmp;}
void main(){vec2 p=vW.xz;float e=.35;float hx=hgt(p+vec2(e,0))-hgt(p-vec2(e,0)),hz=hgt(p+vec2(0,e))-hgt(p-vec2(0,e));
 vec3 n=normalize(vec3(-hx/(2.*e),1.,-hz/(2.*e)));vec3 v=normalize(cameraPosition-vW);float fr=pow(1.-max(dot(n,v),0.),4.)*.85+.05;
 vec3 r=reflect(-v,n);vec3 sky=mix(uSkyLo,uSkyHi,clamp(r.y*2.2,0.,1.));float sp=pow(max(dot(r,uSun),0.),uSpec.x)*uSpec.y+pow(max(dot(r,uSun),0.),uSpec.z)*uSpec.w;
 vec3 c=mix(uDeep,sky,fr)+uSunCol*sp;float dist=length(vW-cameraPosition);c=mix(c,uFog,1.-exp(-dist*uFogD));
 float stroke=step(.86,fract(vW.z*.4+fbm(vW.xz*.1)*2.))*.4*(1.-smoothstep(200.,500.,dist));vec3 pen=mix(uPaper,uInk,stroke);
 c=mix(c,pen,uPencil);c=mix(vec3(1.),c,uReveal);gl_FragColor=vec4(c,1.);}`;
export function makeWater(o = {}) {
  const u = {
    uSun: U((o.sun || V3(0, 0.1, -1)).clone().normalize()), uSunCol: U(col(o.sunCol || '#ffc890')), uSkyHi: U(col(o.skyHi || '#33508a')), uSkyLo: U(col(o.skyLo || '#e8a070')),
    uDeep: U(col(o.deep || '#061420')), uSpec: U(new THREE.Vector4(...(o.spec || [220, 9, 18, 0.35]))), uFog: U(col(o.fog || '#c98a6a')), uFogD: U(o.fogD ?? 0.003), uTime: GU.uTime, uReveal: U(1), uPencil: U(0), uAmp: U(o.amp ?? 1),
    uPaper: U(col('#f4f1e8')), uInk: U(col('#34343a')),
  };
  const g = new THREE.PlaneGeometry(o.size || 4000, o.size || 4000, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, smat({ uniforms: u, vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: WAT_F }));
  m.position.y = o.level ?? 0; m.u = u;
  return m;
}

// ---- star points ----
export function makeStars(n, o = {}) {
  const r = rng(o.seed || 3), R = o.r || 900, pos = new Float32Array(n * 3), sz = new Float32Array(n), cl = new Float32Array(n * 3), ph = new Float32Array(n);
  const band = o.band, bn = band ? band.clone().normalize() : null;
  for (let i = 0; i < n; i++) {
    let v = V3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    while (v.lengthSq() > 1 || v.lengthSq() < 0.01) v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    v.normalize();
    if (bn && r() < (o.bandAmt ?? 0.6)) { const d = v.dot(bn); v.addScaledVector(bn, -d * (1 - Math.pow(r(), 1.6) * (o.spread ?? 0.35))).normalize(); }
    if (o.upper) v.y = Math.abs(v.y) * 0.95 + 0.02;
    v.multiplyScalar(R * (o.depth ? 0.4 + r() * 0.6 : 1));
    pos.set([v.x, v.y, v.z], i * 3);
    sz[i] = (Math.pow(r(), 7) * 3.2 + 0.55) * (o.size || 1);
    const t = r();
    const c = t < 0.15 ? [0.7, 0.8, 1] : t > 0.9 ? [1, 0.85, 0.65] : [1, 0.97, 0.93];
    cl.set(c, i * 3); ph[i] = r() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const u = { uA: U(1), uPR: GU.uPR, uTime: GU.uTime, uTw: U(o.twinkle ?? 1) };
  const m = new THREE.Points(g, smat({
    uniforms: u, ...ADD,
    vertexShader: `attribute float aSize,aPh;attribute vec3 aCol;uniform float uPR,uTime,uA,uTw;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float tw=1.-uTw*.35*(.5+.5*sin(uTime*(1.1+fract(aPh)*2.)+aPh));gl_PointSize=aSize*uPR*2.;vC=aCol*tw*uA;}`,
    fragmentShader: `varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=smoothstep(.5,0.,d);a*=a;gl_FragColor=vec4(vC*a,a);}`,
  }));
  m.frustumCulled = false; m.u = u;
  return m;
}

// ---- floating motes (points drifting in a box) ----
export function makeMotes(n, o = {}) {
  const r = rng(o.seed || 11), box = o.box || V3(20, 10, 20), pos = new Float32Array(n * 3), sd = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { pos.set([(r() - 0.5) * box.x, (r() - 0.5) * box.y, (r() - 0.5) * box.z], i * 3); sd.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 4));
  const u = { uA: U(1), uPR: GU.uPR, uTime: GU.uTime, uBox: U(box), uC: U(col(o.color || '#ffe2b0')), uC2: U(col(o.color2 || o.color || '#ffe2b0')), uSize: U(o.size || 3), uFall: U(o.fall ?? 0.2), uSwirl: U(o.swirl ?? 0.4) };
  const m = new THREE.Points(g, smat({
    uniforms: u, ...ADD,
    vertexShader: `attribute vec4 aS;uniform float uPR,uTime,uA,uSize,uFall,uSwirl;uniform vec3 uBox,uC,uC2;varying vec3 vC;
void main(){vec3 p=position;float t=uTime;p.y=mod(p.y-t*uFall*(.4+aS.x)+uBox.y*.5,uBox.y)-uBox.y*.5;p.x+=sin(t*.3*uSwirl+aS.y*40.)*1.2*uSwirl;p.z+=cos(t*.27*uSwirl+aS.z*40.)*1.2*uSwirl;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uSize*(.5+aS.w)*uPR*30./max(1.,-mv.z);vC=mix(uC,uC2,aS.z)*uA*(.6+.4*sin(t*2.+aS.x*30.));}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d);gl_FragColor=vec4(vC*a,a);}`,
  }));
  m.frustumCulled = false; m.u = u;
  return m;
}

// ---- glowing tube that draws itself along a curve ----
export function glowTube(curve, o = {}) {
  const g = new THREE.TubeGeometry(curve, o.seg || 300, o.r || 0.35, 8, false);
  const u = { uP: U(0), uC: U(col(o.color || '#ffffff')), uI: U(o.i ?? 1.4), uTime: GU.uTime, uA: U(1) };
  const m = new THREE.Mesh(g, smat({
    uniforms: u, ...ADD,
    vertexShader: PLANE_V,
    fragmentShader: `uniform float uP,uI,uTime,uA;uniform vec3 uC;varying vec2 vUv;void main(){float x=vUv.x;if(x>uP)discard;float head=exp(-abs(x-uP)*70.)*step(uP,.999);float pulse=.65+.35*sin(x*90.-uTime*5.);float edge=pow(sin(vUv.y*3.14159),.6);gl_FragColor=vec4(uC*((.4+.6*pulse)*uI*edge+head*5.)*uA,1.);}`,
  }));
  m.u = u;
  return m;
}

// ---- glyph atlas + instanced glyph fields ----
const GLYPHS = ` !"'(),-.:;?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ΑΒΓΔΕΘΛΞΠΣΦΨΩαβγδεζηθικλμνξοπρστυφχψωάέήίόύώἀἐἦὁῇἘ{}[]<>/=_#$*+&|~@`;
let _atlas;
export function glyphAtlas() {
  if (_atlas) return _atlas;
  const Cn = 16, cs = 64, chars = [...GLYPHS], map = {};
  const tex = canvasTex(Cn * cs, Cn * cs, (g) => {
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 46px Newsreader, Georgia, "Times New Roman", serif';
    chars.forEach((ch, i) => { g.fillText(ch, (i % Cn + 0.5) * cs, (Math.floor(i / Cn) + 0.56) * cs); map[ch] = i; });
  });
  tex.colorSpace = THREE.NoColorSpace;
  return (_atlas = { tex, map, Cn });
}
/**
 * Many letters drawn as one instanced mesh. `o.base(i, r)` places glyph i; `o.pos` is GLSL
 * that moves it (it sees b, s, p, sz, a, tint and the uniforms uT, uP, uP2, uP3).
 */
export function glyphField(n, o) {
  const At = glyphAtlas(), r = rng(o.seed || 1), q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const base = new Float32Array(n * 3), cell = new Float32Array(n), seed = new Float32Array(n), cl = new Float32Array(n * 3), src = [...(o.text || 'abcdefghijklmnopqrstuvwxyz')];
  for (let i = 0; i < n; i++) {
    base.set(o.base(i, r), i * 3);
    const ch = src[o.seq ? i % src.length : (r() * src.length) | 0];
    cell[i] = At.map[ch] ?? At.map['?'];
    seed[i] = r();
    cl.set(o.color ? o.color(i, r) : [1, 1, 1], i * 3);
  }
  g.setAttribute('iBase', new THREE.InstancedBufferAttribute(base, 3)); g.setAttribute('iCell', new THREE.InstancedBufferAttribute(cell, 1));
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seed, 1)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(cl, 3));
  // Optional extra per-glyph attributes: { iTo: { size: 3, fn: (i) => [x, y, z] } }, declared in o.decl.
  for (const [name, ex] of Object.entries(o.extra || {})) {
    const arr = new Float32Array(n * ex.size);
    for (let i = 0; i < n; i++) arr.set(ex.fn(i), i * ex.size);
    g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, ex.size));
  }
  g.instanceCount = n;
  const u = { map: U(At.tex), uCols: U(At.Cn), uT: GU.uTime, uP: U(0), uP2: U(0), uP3: U(0), uSize: U(o.size || 1), uA: U(1), ...(o.uniforms || {}) };
  const m = new THREE.Mesh(g, smat({
    uniforms: u, ...(o.normal ? PRE : ADD),
    vertexShader: `attribute vec3 iBase;attribute float iCell,iSeed;attribute vec3 iCol;uniform float uCols,uT,uP,uP2,uP3,uSize,uA;${o.decl || ''}varying vec2 vUv;varying vec3 vCol;varying float vA;${GLN}
void main(){vec3 b=iBase;float s=iSeed;vec3 p=b;float sz=uSize;float a=uA;vec3 tint=iCol;${o.pos || ''}
 vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=position.xy*sz;gl_Position=projectionMatrix*mv;float cx=mod(iCell,uCols),cy=floor(iCell/uCols);
 vUv=vec2((cx+position.x+.5)/uCols,1.-(cy+.5-position.y)/uCols);vCol=tint;vA=a;}`,
    fragmentShader: `uniform sampler2D map;varying vec2 vUv;varying vec3 vCol;varying float vA;void main(){float a=texture2D(map,vUv).a*vA;if(a<.004)discard;gl_FragColor=vec4(vCol*a,a);}`,
  }));
  m.frustumCulled = false; m.u = u;
  return m;
}

// ---- text drawn on a canvas, as a plane in the world ----
/**
 * A plane showing text: { text, font, color, size: world height of one line, pad, align }.
 * Returns a mesh whose material fades with `m.u.uA`. Additive by default (for night scenes);
 * pass `normal: true` for opaque ink.
 */
export function textPlane(o) {
  const lines = String(o.text).split('\n');
  const px = o.px || 96, font = o.font || `300 ${px}px "Unbounded Deck", Unbounded, system-ui, sans-serif`;
  const meas = document.createElement('canvas').getContext('2d');
  meas.font = font;
  const w = Math.ceil(Math.max(...lines.map((l) => meas.measureText(l).width)) + px * 0.6);
  const lh = px * (o.lh || 1.18), h = Math.ceil(lh * lines.length + px * 0.4);
  const tex = canvasTex(w, h, (g) => {
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
    g.font = font; g.fillStyle = o.color || '#fff'; g.textBaseline = 'middle';
    g.textAlign = o.align || 'left';
    const x = o.align === 'center' ? w / 2 : o.align === 'right' ? w - px * 0.3 : px * 0.3;
    lines.forEach((l, i) => g.fillText(l, x, px * 0.2 + lh * (i + 0.5)));
  });
  const H = (o.size || 1) * lines.length * (o.lh || 1.18) + (o.size || 1) * 0.4, W = H * (w / h);
  const u = { map: U(tex), uA: U(1), uC: U(col(o.tint || '#ffffff')) };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), smat({
    uniforms: u, ...(o.normal ? PRE : ADD), side: THREE.DoubleSide,
    vertexShader: PLANE_V,
    fragmentShader: `uniform sampler2D map;uniform float uA;uniform vec3 uC;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float a=t.a*uA;gl_FragColor=vec4(t.rgb*uC*a,a);}`,
  }));
  m.u = u; m.w = W; m.h = H;
  return m;
}

// ---- photographs ----
const texLoader = new THREE.TextureLoader();
/** Load an image as a texture (sRGB). The texture is usable at once and fills in when loaded. */
export function loadTex(url, onload) {
  const t = texLoader.load(url, (tt) => { tt.needsUpdate = true; onload && onload(tt); });
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * A photographic print standing in the world: the picture inset in a white border, with
 * a thin back so it reads as a card from the side. `o.aspect` is width / height of the
 * picture. `m.u.uLit` dims it, `m.u.uA` fades it, `m.u.uDev` "develops" it from white.
 */
export function photoPrint(tex, o = {}) {
  const asp = o.aspect || 1.5, h = o.h || 6, w = h * asp, border = o.border ?? h * 0.06, bottom = o.bottom ?? border;
  const grp = new THREE.Group();
  const u = { map: U(tex), uLit: U(o.lit ?? 1), uA: U(1), uDev: U(1), uWarm: U(o.warm ?? 0) };
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), smat({
    uniforms: u, transparent: true,
    vertexShader: PLANE_V,
    fragmentShader: `uniform sampler2D map;uniform float uLit,uA,uDev,uWarm;varying vec2 vUv;void main(){vec3 c=texture2D(map,vUv).rgb;c=mix(c,c*vec3(1.08,1.,.88),uWarm);c=mix(vec3(.96,.95,.92),c,uDev);gl_FragColor=vec4(c*uLit,uA);}`,
  }));
  pic.position.z = 0.012;
  const cardM = new THREE.MeshBasicMaterial({ color: col(o.card || '#f3f1ea'), transparent: true });
  const card = new THREE.Mesh(new THREE.BoxGeometry(w + border * 2, h + border + bottom, 0.02), cardM);
  card.position.y = (border - bottom) / 2 - 0;
  card.position.y = -(bottom - border) / 2;
  grp.add(card, pic);
  grp.u = u; grp.card = cardM; grp.w = w + border * 2; grp.h = h + border + bottom; grp.pw = w; grp.ph = h;
  grp.fade = (a, lit = 1) => { u.uA.value = a; u.uLit.value = lit; cardM.opacity = a; cardM.color.setScalar(0.95 * lit); };
  /** The four corners of the picture in world space (for a selection box). */
  grp.corners = () => [V3(-w / 2, -h / 2, 0), V3(w / 2, -h / 2, 0), V3(w / 2, h / 2, 0), V3(-w / 2, h / 2, 0)].map((v) => pic.localToWorld(v));
  grp.cardCorners = () => {
    const W = w / 2 + border, B = -h / 2 - bottom, T = h / 2 + border;
    return [V3(-W, B, 0), V3(W, B, 0), V3(W, T, 0), V3(-W, T, 0)].map((v) => card.localToWorld(v.add(V3(0, -card.position.y, 0))));
  };
  return grp;
}

// ---- boxes in quantity (voxels, bars, seats) ----
/**
 * An instanced box set lit by a fixed light. `o.place(i, dummy)` positions each; colors per
 * instance via `o.color(i)` (hex or THREE.Color). Returns the mesh; call `m.refresh()` after
 * moving instances.
 */
export function boxes(n, o = {}) {
  const geo = o.geo || new THREE.BoxGeometry(1, 1, 1);
  const mat = o.mat || new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: o.rough ?? 0.6, metalness: o.metal ?? 0, emissive: col(o.emissive || '#000000') });
  const m = new THREE.InstancedMesh(geo, mat, n);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    if (o.place) o.place(i, d); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    if (o.color) m.setColorAt(i, o.color(i) instanceof THREE.Color ? o.color(i) : col(o.color(i)));
  }
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.dummy = d;
  m.refresh = () => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  return m;
}

/** A wireframe grid floor that fades into the distance. */
export function gridFloor(o = {}) {
  const size = o.size || 400, step = o.step || 4;
  const u = { uC: U(col(o.color || '#5f7fbf')), uA: U(o.a ?? 0.5), uStep: U(step), uFade: U(o.fade || size * 0.4), uPencil: U(0) };
  const g = new THREE.PlaneGeometry(size, size, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, smat({
    uniforms: u, ...ADD,
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uC;uniform float uA,uStep,uFade;varying vec3 vW;void main(){vec2 q=vW.xz/uStep;vec2 f=abs(fract(q-.5)-.5)/fwidth(q);float l=1.-min(min(f.x,f.y),1.);float d=length(vW.xz-cameraPosition.xz);float a=l*uA*exp(-d/uFade);gl_FragColor=vec4(uC*a,a);}`,
  }));
  m.u = u;
  return m;
}

export { ADD, ADDA, PRE };
