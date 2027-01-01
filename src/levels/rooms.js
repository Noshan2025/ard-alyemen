// src/levels/rooms.js — rooms that burn: a round, rocket, grenade or drone that goes in through a window sets the room alight;
// flames lick out of the opening, black smoke rolls up the wall, the fire may reach the next windows, and soot stays behind.
import * as THREE from 'three';
import { SET, camera, clamp, isTouch, rnd, scene, later } from '../core.js';
import { houses } from './terrain.js';
import { puff } from '../fx.js';
import { fireLight } from './cities.js';
import { sfx } from '../audio.js';

const MAXF = isTouch || SET.lite ? 5 : 10, MAXS = 40, BURN = 48;
const fires = [], soot = [], heat = new Map();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _t = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

// the window (if any) a ray o + d*t, t < maxT, goes in through. The walls' own triangles say where on the facade picture it lands,
// and the picture remembers where its openings were drawn.
function windowAt(o, d, maxT) {
  let bt = maxT, B = null;
  for (const h of houses) {
    if (h.dead || h.gone || !h.parts.length) continue;
    const r = Math.hypot(h.w, h.d) / 2 + (h.shop ? 4 : 1), hx = h.x - o.x, hz = h.z - o.z, k = clamp(hx * d.x + hz * d.z, 0, maxT);
    if (Math.hypot(hx - d.x * k, hz - d.z * k) > r) continue;
    for (const part of h.parts) {
      const P = part.geo.attributes.position, U = part.geo.attributes.uv, open = part.geo.userData.open;
      if (!U) continue; // shadow caster, contact shade
      for (let i = part.s; i < part.s + part.c; i += 3) {
        _a.fromBufferAttribute(P, i); _e1.fromBufferAttribute(P, i + 1).sub(_a); _e2.fromBufferAttribute(P, i + 2).sub(_a);
        _p.crossVectors(d, _e2); const det = _e1.dot(_p); if (det < 1e-7) continue; // outer faces only
        _t.copy(o).sub(_a); const u = _t.dot(_p) / det; if (u < 0 || u > 1) continue;
        _q.crossVectors(_t, _e1); const v = d.dot(_q) / det; if (v < 0 || u + v > 1) continue;
        const t = _e2.dot(_q) / det; if (t < 0 || t >= bt) continue;
        if (!open) { if (_e1.lengthSq() + _e2.lengthSq() > 6) { bt = t; B = null; } continue; } // a plain wall in front; sills and rails do not count
        bt = t; B = { h, open, i, P, U, u, v };
      }
    }
  }
  if (!B) return null;
  const { h, open, i, P, U, u, v } = B, ux = U.getX(i), uy = U.getY(i), a1 = U.getX(i + 1) - ux, b1 = U.getY(i + 1) - uy, a2 = U.getX(i + 2) - ux, b2 = U.getY(i + 2) - uy, D = a1 * b2 - a2 * b1;
  if (Math.abs(D) < 1e-9) return null;
  const x = ux + a1 * u + a2 * v, y = uy + b1 * u + b2 * v, fx = x - Math.floor(x), fy = y - Math.floor(y);
  const R = open.find(r => fx > r[0] && fx < r[1] && fy > r[2] && fy < r[3]); if (!R) return null;
  _a.fromBufferAttribute(P, i); _e1.fromBufferAttribute(P, i + 1).sub(_a); _e2.fromBufferAttribute(P, i + 2).sub(_a);
  const n = new THREE.Vector3().crossVectors(_e1, _e2).normalize(); if (Math.abs(n.y) > .4) return null;
  const at = new THREE.Vector3().copy(o).addScaledVector(d, bt); if (h.shop && at.y < h.y0 + 4.7) return null; // roller shutters down there
  const Tu = _e1.clone().multiplyScalar(b2).addScaledVector(_e2, -b1).divideScalar(D), Tv = _e2.clone().multiplyScalar(a1).addScaledVector(_e1, -a2).divideScalar(D); // metres per picture
  const p = at.clone().addScaledVector(Tu, (R[0] + R[1]) / 2 - fx).addScaledVector(Tv, (R[2] + R[3]) / 2 - fy);
  return { h, n, at, p, w: Tu.length() * (R[1] - R[0]), ht: Tv.length() * (R[3] - R[2]), Tu, Tv, open, key: p.x.toFixed(1) + '|' + p.y.toFixed(1) + '|' + p.z.toFixed(1) };
}

// ---- drawing: every burning window is one instance of a flame sheet, every burnt one an instance of a soot fan: two draw calls in all ----
const quad = new THREE.PlaneGeometry(1, 1), fq = new THREE.InstancedBufferGeometry(); fq.index = quad.index; fq.attributes.position = quad.attributes.position; fq.attributes.uv = quad.attributes.uv;
const aF = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4);
const aMi = new THREE.InstancedInterleavedBuffer(new Float32Array(MAXF * 16), 16); for (let i = 0; i < 4; i++) fq.setAttribute('iM' + i, new THREE.InterleavedBufferAttribute(aMi, 4, i * 4)); fq.setAttribute('iF', aF); fq.instanceCount = 0;
const FW = 1.9, FH = 3.3, FB = .12; // the sheet, in window widths and heights; the share of it below the sill
const fireMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { time: { value: 0 } },
  vertexShader: `attribute vec4 iM0, iM1, iM2, iM3, iF; varying vec2 vUv; varying vec4 vF; void main() { vUv = uv; vF = iF; gl_Position = projectionMatrix * viewMatrix * mat4(iM0, iM1, iM2, iM3) * vec4(position, 1.); }`,
  fragmentShader: `uniform float time; varying vec2 vUv; varying vec4 vF; // iF: strength, seed, window height (m), width (m)
  float H(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float N(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec2 q = vec2((vUv.x - .5) * ${FW.toFixed(2)}, vUv.y * ${FH.toFixed(2)} - ${FB.toFixed(2)}); // window: |x| < .5, 0 < y < 1
    vec2 m = vec2(q.x * vF.w, q.y * vF.z); float t = time * 1.9 + vF.y * 9.;
    float n = N(vec2(m.x * 2.6 + vF.y * 31., m.y * 1.7 - t * 1.6)) * .6 + N(vec2(m.x * 6. - vF.y * 7., m.y * 3.6 - t * 3.)) * .4;
    float in0 = step(abs(q.x), .5) * step(0., q.y) * step(q.y, 1.);
    // the room: a furnace glow, brightest low down, flames moving across it
    float room = in0 * (.5 + .5 * (1. - q.y)) * (.05 + n * 1.5);
    // tongues pouring out under the lintel and up the wall, narrowing and breaking up as they rise
    float up = clamp((q.y - .25) / ${(FH - FB - .25).toFixed(2)}, 0., 1.), side = 1. - smoothstep(.34, .8 - up * .42, abs(q.x + (n - .5) * .7 * up));
    float tongue = smoothstep(.05, .6, q.y) * side * smoothstep(up * .85 + .02, up * .85 + .3, n + .3);
    float f = max(room, tongue * (1.3 - up * .6)) * vF.x; if (f < .02) discard;
    vec3 c = mix(vec3(.28, .02, .0), vec3(1.05, .2, .015), smoothstep(.05, .55, f)); c = mix(c, vec3(1.5, .55, .07), smoothstep(.7, 1.3, f));
    gl_FragColor = vec4(c, max(in0 * min(1., vF.x * 2.) * .96, smoothstep(.02, .4, f) * .92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const fireIM = new THREE.Mesh(fq, fireMat); fireIM.frustumCulled = false; fireIM.renderOrder = 3; fireIM.userData.dyn = true; scene.add(fireIM);
const sootTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), im = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const q = (1 - y / 127) * 2.9 - .15, u = Math.abs(x / 31.5 - 1) * .85, w = Math.sin(x * .7) * .05 + Math.sin(x * 1.9 + 2) * .04;
    const win = u < .5 && q > 0 && q < 1, up = clamp((q - .6) / 2.1, 0, 1), fan = q > .6 ? clamp(1 - (u - .36 - up * .14) / .28, 0, 1) * (1 - up) * (1 + w * 4) : clamp(1 - (u - .48) / .12, 0, 1) * clamp((q + .15) / .4, 0, 1) * .5;
    im.data[(y * 64 + x) * 4 + 3] = 255 * clamp(win ? .93 : fan * .85, 0, 1); }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
const sootIM = new THREE.InstancedMesh(quad, new THREE.MeshBasicMaterial({ color: 0x0b0908, map: sootTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MAXS);
sootIM.count = 0; sootIM.frustumCulled = false; sootIM.renderOrder = 2; sootIM.userData.dyn = true; scene.add(sootIM);
function sheet(W, kw, kh, below, out, arr, i) { // a sheet over window W: kw widths by kh heights, starting `below` heights under the sill
  const w = W.w * kw, h = W.ht * kh; _e1.crossVectors(_up, W.n).normalize();
  _m.makeBasis(_a.copy(_e1).multiplyScalar(w), _b.set(0, h, 0), W.n).setPosition(_c.copy(W.p).addScaledVector(W.n, out).setY(W.p.y - W.ht * (.5 + below) + h / 2)); _m.toArray(arr, i * 16);
}
function drawSoot() { soot.forEach((s, i) => sheet(s, 1.7, 2.9, .15, .07, sootIM.instanceMatrix.array, i)); sootIM.count = soot.length; sootIM.instanceMatrix.needsUpdate = true; }

const glassOut = W => { for (let i = 0; i < 7; i++) puff(_p.copy(W.at || W.p), { color: 0xdfeaf0, size: rnd(.06, .16), life: rnd(.3, .6), grow: .8, op: .9, vel: _q.copy(W.n).multiplyScalar(rnd(1, 4)).add(_t.set(rnd(-2, 2), rnd(-1, 2.5), rnd(-2, 2))) }); sfx('hit', camera.position.distanceTo(W.p), .6); };
function ignite(W, big, gen = 0) {
  if (fires.some(f => f.key === W.key)) { if (big) for (const f of fires) if (f.key === W.key) f.t = Math.max(f.t, BURN * .8); return; }
  if (fires.length >= MAXF) fires.shift();
  fires.push(Object.assign(W, { t: BURN, age: big ? 1.5 : 0, gen, next: rnd(7, 12), seed: Math.random(), fl: 0, sm: 0 }));
  if (!soot.some(s => s.key === W.key)) { soot.push(W); if (soot.length > MAXS) soot.shift(); drawSoot(); }
  if (big) for (let i = 0; i < 16; i++) { const k = rnd(3, 11); puff(_p.copy(W.p).addScaledVector(W.n, .3), { color: i % 3 ? 0xff7a1e : 0xffc860, size: rnd(.7, 1.5), life: rnd(.3, .75), grow: 2, add: true, vel: _q.copy(W.n).multiplyScalar(k).add(_t.set(rnd(-1.5, 1.5), rnd(0, 3), rnd(-1.5, 1.5))) }); }
}
// something flies in: p is where it struck (the collision box may stand a little off the wall), d its direction. power: bullet damage, or Infinity for a warhead
function roomShot(p, d, power, back = 1.5) {
  const W = windowAt(_c.copy(p).addScaledVector(d, -back).clone(), d, back + 7); if (!W) return false;
  const k = (heat.get(W.key) || 0) + power; heat.set(W.key, k); if (power < 1e4) glassOut(W);
  puff(_p.copy(W.at).addScaledVector(W.n, .1), { color: 0xff9a40, size: .5, life: .12, add: true });
  if (k >= 60) { const was = fires.length; ignite(W, power >= 1e4); if (!was && !roomShot.told) { roomShot.told = true; later.feed('اشتعلت الغرفة! اللهب يخرج من الشباك'); } }
  return true;
}
function spread(f) { // to a neighbouring window of the same wall, above sooner than beside
  const c = []; for (const R of f.open) for (const du of [-1, 0, 1]) for (const dv of [0, 1]) c.push([(R[0] + R[1]) / 2 + du, (R[2] + R[3]) / 2 + dv]);
  const o = f.open.map(R => [(R[0] + R[1]) / 2, (R[2] + R[3]) / 2]);
  const L = []; for (const [u, v] of c) for (const [u0, v0] of o) { const q = f.p.clone().addScaledVector(f.Tu, u - u0).addScaledVector(f.Tv, v - v0), dist = q.distanceTo(f.p); if (dist > .8 && dist < 5.5 && q.y > f.p.y - .5) L.push([dist - (q.y > f.p.y + 1 ? 1.5 : 0) + rnd(0, .8), q]); }
  L.sort((a, b) => a[0] - b[0]); const d = f.n.clone().negate();
  for (const [, q] of L.slice(0, 8)) { const W = windowAt(q.addScaledVector(f.n, .6), d, 1.2); if (W && W.h === f.h && !soot.some(s => s.key === W.key)) { ignite(W, false, f.gen + 1); return; } }
}
function updateRooms(dt) {
  if (!fires.length) { if (fq.instanceCount) fq.instanceCount = 0; return; }
  fireMat.uniforms.time.value += dt; let near = null, nd = 60;
  for (let i = fires.length - 1; i >= 0; i--) {
    const f = fires[i]; f.t -= dt; f.age += dt;
    if (f.t <= 0 || f.h.dead || f.p.y > f.h.top) { fires.splice(i, 1); continue; }
    const k = Math.min(1, f.age / 2.5) * Math.min(1, f.t / 9), dist = camera.position.distanceTo(f.p), far = dist > 160 ? .4 : 1, wd = f.w * .4; f.k = k;
    if (dist < nd) { nd = dist; near = f; }
    const at = () => _p.crossVectors(_up, f.n).multiplyScalar(rnd(-wd, wd)).add(f.p);
    if ((f.fl -= dt) <= 0) { f.fl = (isTouch ? .13 : .075) / far; at().addScaledVector(f.n, rnd(.1, .35)).y += f.ht * rnd(-.2, .45);
      puff(_p, { color: Math.random() < .55 ? 0xff7a1e : 0xffb848, size: f.w * rnd(.55, 1.05) * (.5 + .5 * k), life: rnd(.45, .95), grow: .8, add: true, op: .9 * k, vel: _q.copy(f.n).multiplyScalar(rnd(.9, 2.4)).add(_t.set(rnd(-.3, .3), rnd(1.8, 3.6), rnd(-.3, .3))) }); }
    if ((f.sm -= dt) <= 0) { f.sm = (isTouch ? .4 : .24) / far; at().addScaledVector(f.n, .5).y += f.ht * .8;
      puff(_p, { color: Math.random() < .6 ? 0x1c1815 : 0x352e28, size: f.w * rnd(.7, 1.1), life: rnd(2.8, 4.2), grow: 3, op: .35 + .4 * k, vel: _q.copy(f.n).multiplyScalar(rnd(.3, .9)).add(_t.set(rnd(.1, .8), rnd(2.4, 3.8), rnd(-.3, .3))) }); }
    if (f.gen < 2 && (f.next -= dt) <= 0) { f.next = f.gen ? 99 : rnd(10, 16); if (fires.length < MAXF && fires.filter(o => o.h === f.h).length < 4) spread(f); }
  }
  fires.forEach((f, i) => { sheet(f, FW, FH, FB, .1, aMi.array, i); aF.setXYZW(i, f.k || 0, f.seed, f.ht, f.w); });
  aMi.needsUpdate = aF.needsUpdate = true; fq.instanceCount = fires.length;
  if (near && fireLight.intensity === 0) { fireLight.position.copy(near.p).addScaledVector(near.n, 1.6); fireLight.intensity = rnd(16, 26) * near.k; }
}
function resetRooms() { fires.length = soot.length = 0; heat.clear(); sootIM.count = 0; fq.instanceCount = 0; roomShot.told = false; }
export { windowAt, roomShot, updateRooms, resetRooms, fires, soot };
Object.defineProperties(later, { roomShot: { value: roomShot }, resetRooms: { value: resetRooms } });
