/**
 * The slide in the landscape: both ends of the talk. A white slide (the window's own shape)
 * stands on two legs in a dusk (or dawn) landscape. At the opener the camera starts so close
 * that the slide fills the window, an exact copy of the loading slide, and pulls back; at
 * the end it flies the other way, into a slide that says goodbye.
 *
 * The slide's face is drawn from the page itself: `faceFromDom` copies the position, size and
 * color of each Arial line in a DOM element onto a canvas, so the handoff between the HTML
 * slide and the 3D one cannot be seen.
 */
import { THREE, E, V3, U, clamp, lerp, sstep } from '../core.js';
import { makeSky, makeTerrain, makeMotes, canvasTex, cam, aim, smat, PLANE_V, loadTex } from '../lib.js';
import { view } from '../engine.js';

export const SLIDE_H = 9;
export const SLIDE_Y = 13.6;

/** Draw single-line Arial texts at the places the DOM shows them, scaled by k. */
export function faceFromDom(g, W, H, els, k) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  for (const el of els) {
    if (!el) continue;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize), lh = cs.lineHeight === 'normal' ? fs * 1.15 : parseFloat(cs.lineHeight);
    g.font = `${cs.fontWeight} ${fs * k}px Arial, Helvetica, sans-serif`;
    g.fillStyle = cs.color;
    g.textBaseline = 'alphabetic';
    const align = cs.textAlign === 'center' || cs.textAlign === 'start' && el.parentElement && getComputedStyle(el.parentElement).justifyItems === 'center' ? 'center' : cs.textAlign;
    const text = el.textContent.trim();
    // Wrap the way the browser does for a short heading: greedily, at the element's width.
    const words = text.split(/\s+/), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (line && g.measureText(t).width > (r.width + 2) * k) { lines.push(line); line = w; } else line = t;
    }
    lines.push(line);
    lines.forEach((ln, i) => {
      const base = (r.top + i * lh + (lh - 1.117 * fs) / 2 + 0.905 * fs) * k;
      let x = r.left * k;
      if (align === 'center') { g.textAlign = 'center'; x = (r.left + r.width / 2) * k; }
      else if (align === 'right' || align === 'end') { g.textAlign = 'right'; x = r.right * k; }
      else g.textAlign = 'left';
      g.fillText(ln, x, base);
    });
  }
}

/**
 * Build the landscape, the slide and its two faces. o: { dawn, faceA(g, W, H, k), faceB(g, W, H, k, img) , photo }
 * Returns parts and helpers; the scene drives them in update().
 */
export function slideWorld(ctx, o = {}) {
  const scene = new THREE.Scene();
  const low = view.tier === 'low';
  const sunD = o.dawn ? V3(-0.42, 0.06, -1) : V3(0.16, 0.075, -1);
  const terrain = makeTerrain({
    size: 2600, seg: low ? 150 : 230, amp: 80, scale: 0.0038, seed: o.dawn ? 33 : 21, sun: sunD,
    sunCol: o.dawn ? '#ffc6a0' : '#ffb985', ambTop: o.dawn ? '#6c7fb0' : '#5a6a9a', ambBot: o.dawn ? '#3a3040' : '#3a2a22',
    fog: o.dawn ? '#d9a59a' : '#dc9c78', fogD: 0.0019,
    shape: (x, z, h) => lerp(6, h, sstep(46, 190, Math.hypot(x, z))),
  });
  const sky = makeSky(o.dawn
    ? { top: '#2a3a6e', mid: '#f4b08e', bot: '#3a3040', sun: sunD, sunCol: '#ffc49a', glow: 5, sunSize: 0.0011 }
    : { top: '#1b2a55', mid: '#f2a172', bot: '#3a2a22', sun: sunD, sunCol: '#ffb27a', glow: 5, sunSize: 0.0009 });
  const motes = makeMotes(low ? 160 : 320, { box: V3(120, 30, 120), color: '#ffd9a8', size: 2.2, fall: 0.05, swirl: 0.6, seed: 4 });
  motes.position.set(0, 16, 0);
  scene.add(sky, terrain, motes);

  // The slide takes the window's shape, so at full size it fills the window exactly.
  const asp = clamp(view.w / view.h, 0.42, 2.6);
  const SW = SLIDE_H * asp;
  const k = Math.min(2, 2400 / Math.max(view.w, view.h));
  const W = Math.round(view.w * k), H = Math.round(view.h * k);
  const tA = canvasTex(W, H, (g) => o.faceA ? o.faceA(g, W, H, k) : (g.fillStyle = '#fff', g.fillRect(0, 0, W, H)));
  const tB = canvasTex(W, H, (g) => o.faceB ? o.faceB(g, W, H, k, null) : (g.fillStyle = '#fff', g.fillRect(0, 0, W, H)));
  if (o.photo && o.faceB) {
    const img = new Image();
    img.onload = () => { o.faceB(tB.g, W, H, k, img); tB.needsUpdate = true; };
    img.src = o.photo;
  }
  const face = smat({
    uniforms: { tA: U(tA), tB: U(tB), p: U(0), uLit: U(1) }, vertexShader: PLANE_V,
    // The deck's slide change: a checkerboard of cells wiping from one face to the next.
    fragmentShader: `uniform sampler2D tA,tB;uniform float p,uLit;varying vec2 vUv;void main(){vec2 n=vec2(10.,6.);vec2 c=floor(vUv*n);vec2 f=fract(vUv*n);float odd=mod(c.x+c.y,2.);float k=clamp(p*2.-odd,0.,1.);float m=step(f.x,k-.0001);gl_FragColor=vec4(mix(texture2D(tA,vUv).rgb,texture2D(tB,vUv).rgb,m)*uLit,1.);}`,
  });
  const slide = new THREE.Mesh(new THREE.PlaneGeometry(SW, SLIDE_H), face);
  slide.position.set(0, SLIDE_Y, 0);
  const frameM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const back = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.28, SLIDE_H + 0.28, 0.3), frameM);
  back.position.set(0, SLIDE_Y, -0.17);
  const legs = [-SW * 0.34, SW * 0.34].map((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.24, SLIDE_Y - SLIDE_H / 2 - 4, 0.24), frameM); l.position.set(x, (SLIDE_Y - SLIDE_H / 2 + 4) / 2, -0.3); return l; });
  scene.add(slide, back, ...legs);
  const corners = [V3(-SW / 2, -SLIDE_H / 2, 0), V3(SW / 2, -SLIDE_H / 2, 0), V3(SW / 2, SLIDE_H / 2, 0), V3(-SW / 2, SLIDE_H / 2, 0)].map((v) => v.add(slide.position));

  const camera = cam(40, V3(0, SLIDE_Y, 30), slide.position.clone(), 0.1, 6000);
  /** Distance at which the slide exactly fills the window, for the camera's current field of view. */
  const fillDist = () => (SLIDE_H / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const white = new THREE.Color('#ffffff'), dark = new THREE.Color('#202024');
  /** reveal 0 is a white void, 1 the full landscape. */
  const setReveal = (rv, look) => {
    sky.u.uReveal.value = terrain.u.uReveal.value = rv;
    frameM.color.copy(white).lerp(dark, rv * 0.92);
    face.uniforms.uLit.value = 1 - 0.28 * rv;
    motes.u.uA.value = rv;
    look.tone = rv; look.bloom[0] = 0.55 * rv; look.grain = 0.03 * rv; look.vig = 0.38 * rv;
  };
  const setDay = (on) => { sky.u.uPencil.value = terrain.u.uPencil.value = on ? 1 : 0; motes.visible = !on; };
  return { scene, camera, sky, terrain, motes, slide, face, corners, fillDist, setReveal, setDay, SW, tA, tB, frameM };
}
