// src/fx.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { NIGHT, LV, PI, camera, canvasTex, clamp, flash, isTouch, rnd, scene, later } from './core.js';
import { soft } from './levels/houses.js';
import { hAt, houses, seaY } from './levels/terrain.js';
import { collapseHouse, igniteTree, trees } from './levels/cities.js';
import { _v } from './weapons/rays.js';
// ================= FX =================
// smoke, fire and dust puffs: one pool drawn as two instanced batches (normal and additive), sorted far-to-near each frame,
// so a sky full of smoke costs two draw calls instead of one per puff
const SPN = LV.navy ? isTouch ? 480 : 820 : isTouch ? 300 : 440, sprites = [];
for (let i = 0; i < SPN; i++) sprites.push({ p: new THREE.Vector3(), life: 0, delay: 0, col: new THREE.Color(), rot: 0, cur: 0, curOp: 0, add: false });
const spVS = `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iSR; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_vertex>
void main() { vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.); float c = cos(iSR.y), s = sin(iSR.y);
  mvPosition.xy += mat2(c, s, -s, c) * position.xy * iSR.x; vUv = uv; vCol = iCol; vCol.a *= smoothstep(.6, 3.5, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const spFS = `uniform sampler2D map; uniform float uDim; // at night smoke and dust are dark; only the flames shine
 varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, t.a * vCol.a);
${NIGHT ? 'if (uDim > 0.) { float hi = max(vCol.r, max(vCol.g, vCol.b)), s = (hi - min(vCol.r, min(vCol.g, vCol.b))) / max(hi, .001); gl_FragColor.rgb *= mix(.05, 1., smoothstep(.72, .92, s) * smoothstep(.25, .6, hi)); }' : ''}
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`;
function spBatch(blending) {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(SPN * 3), 3), C = new THREE.InstancedBufferAttribute(new Float32Array(SPN * 4), 4), SR = new THREE.InstancedBufferAttribute(new Float32Array(SPN * 2), 2);
  for (const at of [P, C, SR]) at.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iPos', P); geo.setAttribute('iCol', C); geo.setAttribute('iSR', SR); geo.instanceCount = 0;
  const mt = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uDim: { value: blending === THREE.NormalBlending ? 1 : 0 } }]), vertexShader: spVS, fragmentShader: spFS, transparent: true, depthWrite: false, fog: true, blending });
  mt.uniforms.map.value = soft;
  const m = new THREE.Mesh(geo, mt); m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, geo, P, C, SR };
}
const spN = spBatch(THREE.NormalBlending), spA = spBatch(THREE.AdditiveBlending);
// the burning warships need thick, rolling smoke rather than soft dots: a billow picture, lit from above
const spB = spBatch(THREE.NormalBlending); // and so do blasts and falling houses on land
if (spB) spB.m.material.uniforms.map.value = canvasTex(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w); const L = [];
  for (let i = 0; i < 64; i++) { const a = rnd(0, 6.28), d = Math.sqrt(Math.random()) * 74; L.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rnd(20, 42) * (1 - d / 190)]); }
  L.sort((a, b) => b[1] - a[1]); // lower lobes first, the lit upper ones over them
  for (const [x, y, r] of L) { const v = 150 + (128 - y) * .8 | 0, q = g.createRadialGradient(x - r * .25, y - r * .4, r * .1, x, y, r); q.addColorStop(0, `rgba(${v + 60},${v + 60},${v + 60},.95)`); q.addColorStop(.6, `rgba(${v},${v},${v},.7)`); q.addColorStop(1, `rgba(${v - 50},${v - 50},${v - 50},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
});
let spI = 0;
function puff(p, opts) {
  const o = sprites[spI = (spI + 1) % sprites.length];
  o.add = !!opts.add; o.bill = spB && opts.bill; o.to = opts.to; o.drag = opts.drag || 0; o.col.set(opts.color); if (opts.hot) o.col.multiplyScalar(opts.hot); if (o.to !== undefined) { (o.c0 ||= new THREE.Color()).copy(o.col); (o.c1 ||= new THREE.Color()).set(o.to); o.cool = opts.cool || .3; } o.rot = o.bill ? rnd(-.8, .8) : rnd(0, 6); o.p.copy(p); o.cur = opts.size; o.curOp = opts.op ?? 1;
  Object.assign(o, { delay: opts.delay || 0, life: opts.life, max: opts.life, grow: opts.grow ?? 1, vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(), op: opts.op ?? 1, size: opts.size });
}
const _live = [];
function updateSprites(dt) {
  _live.length = 0;
  for (const o of sprites) {
    if (o.life <= 0) continue;
    if (o.delay > 0) { o.delay -= dt; if (o.delay > 0) continue; }
    o.life -= dt;
    if (o.life <= 0) continue;
    const k = 1 - o.life / o.max;
    if (o.drag) o.vel.multiplyScalar(Math.exp(-o.drag * dt));
    o.p.addScaledVector(o.vel, dt);
    o.cur = o.size * (1 + (o.bill ? Math.sqrt(k) : k) * o.grow); o.curOp = o.op * (o.bill ? Math.min(1, (1 - k) * 1.7) : 1 - k);
    if (o.to !== undefined) o.col.copy(o.c0).lerp(o.c1, Math.min(1, k / o.cool)); // fire cooling into smoke
    o.d = o.p.distanceToSquared(camera.position); _live.push(o);
  }
  _live.sort((a, b) => b.d - a.d);
  for (const B of spB ? [spN, spA, spB] : [spN, spA]) {
    let n = 0;
    for (const o of _live) {
      if (B !== (o.bill ? spB : o.add ? spA : spN)) continue;
      B.P.setXYZ(n, o.p.x, o.p.y, o.p.z); B.C.setXYZW(n, o.col.r, o.col.g, o.col.b, o.curOp); B.SR.setXY(n, o.cur, o.rot); n++;
    }
    B.geo.instanceCount = n; B.m.visible = n > 0;
    if (n) for (const at of [B.P, B.C, B.SR]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; }
  }
}
const plumes = [];
function updatePlumes(dt) {
  for (let i = plumes.length - 1; i >= 0; i--) {
    const q = plumes[i]; q.t -= dt; q.e -= dt;
    if (q.t <= 0) { plumes.splice(i, 1); continue; }
    if (q.e <= 0) { q.e = isTouch ? .24 : .16; const k = Math.min(1, q.t / 4);
      puff(_v.set(q.x + rnd(-.6, .6), q.y + rnd(0, 1), q.z + rnd(-.6, .6)), { color: Math.random() < .5 ? 0x1f1b18 : 0x3b332c, bill: true, size: q.r * rnd(.45, .65), life: rnd(4.5, 6.5), grow: 3.4, op: .8 * k + .15, vel: new THREE.Vector3(rnd(.8, 2), rnd(4.5, 7), rnd(-.5, .5)) }); }
  }
}
const tracers = [];
const trGeo = new THREE.BoxGeometry(1, 1, 1);
for (let i = 0; i < 60; i++) {
  const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.visible = false; scene.add(m); tracers.push({ m, life: 0 });
}
let trI = 0;
function tracer(a, b, w = .035, col = 0xffd27a, life = .07) {
  const cd = camera.position.distanceTo(a);
  if (cd < 4) { a = a.clone().lerp(b, Math.min(.6, (4 - cd) / Math.max(1, a.distanceTo(b)))); }
  const o = tracers[trI = (trI + 1) % tracers.length], l = a.distanceTo(b);
  if (l < .5) return;
  // draw a short streak, not a beam: and never right past the camera
  const L = Math.min(l, 10);
  let c = .5;
  for (let k = 0; k < 6; k++) {
    c = (L / 2 + Math.random() * (l - L)) / l;
    _v.lerpVectors(a, b, c);
    if (_v.distanceTo(camera.position) > 3 + L / 2) break;
    if (k === 5) return;
  }
  o.m.position.lerpVectors(a, b, c); o.m.scale.set(w, w, L); o.m.lookAt(b); o.m.visible = true; o.life = life; o.m.material.opacity = .95; o.m.material.color.setHex(col);
}
function dust(p, big) {
  puff(p, { color: 0xc9ab84, size: big ? 1.2 : .45, life: .5, grow: 2, op: .8, vel: new THREE.Vector3(0, 1, 0) });
}
function blood(p) { puff(p, { color: 0x7a1010, size: .35, life: .35, grow: 1.5, op: .9 }); }
let shake = 0;
const sup = { v: 0 }; // suppression: rounds cracking past and blasts nearby (0..1)
// ---- glowing red tracers that fly along the bullet's real (dropping) path ----
// each round burns: a white-hot head, an orange flame behind it and a red tail dying away
const flights = [], _fa = new THREE.Vector3(), _fb = new THREE.Vector3(), _fx = new THREE.Vector3(), _fy = new THREE.Vector3(), _fz = new THREE.Vector3(), _fm = new THREE.Matrix4();
const burnTex = canvasTex(32, 128, (g, w, h) => { // head at the top
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y / h, wd = (k < .08 ? Math.sqrt(k / .08) : 1 - (k - .08) * .97) * .95, u = Math.abs((x + .5) / w * 2 - 1) / Math.max(.02, wd), e = Math.max(0, 1 - u), heat = e * (1 - k * .62), i = (y * w + x) * 4;
    im.data[i] = 255; im.data[i + 1] = 255 * Math.min(1, .2 + heat * 1.5); im.data[i + 2] = 255 * Math.min(1, Math.max(.02, heat * 2 - .7)); im.data[i + 3] = 255 * Math.min(1, e * 2.6) * Math.min(1, (1 - k) * 9) * (1 - k * .35);
  }
  g.putImageData(im, 0, 0);
});
const burnGeo = new THREE.PlaneGeometry(1, 1), haloTex = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,252,235,1)'); r.addColorStop(.2, 'rgba(255,225,130,1)'); r.addColorStop(.36, 'rgba(255,120,20,.85)'); r.addColorStop(.6, 'rgba(255,70,5,.28)'); r.addColorStop(1, 'rgba(255,50,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const burnMat = new THREE.MeshBasicMaterial({ map: burnTex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false }), haloMat = new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, toneMapped: false });
for (let i = 0; i < 48; i++) {
  const core = new THREE.Mesh(burnGeo, burnMat), glow = new THREE.Sprite(haloMat);
  core.matrixAutoUpdate = false; core.frustumCulled = false; core.visible = glow.visible = false; scene.add(core, glow); flights.push({ core, glow, busy: false });
}
function arcTracer(pts, v, w = .055) {
  const f = flights.find(f => !f.busy); if (!f || pts.length < 2) return;
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  Object.assign(f, { pts, cum, s: 0, v, L: cum[cum.length - 1], w, busy: true });
}
function flightAt(f, s, out) {
  let i = 1; while (i < f.cum.length - 1 && f.cum[i] < s) i++;
  const a = f.cum[i - 1], b = f.cum[i]; return out.lerpVectors(f.pts[i - 1], f.pts[i], b > a ? (s - a) / (b - a) : 0);
}
function updateFlights(dt) {
  for (const f of flights) {
    if (!f.busy) continue;
    f.s += f.v * dt;
    if (f.s >= f.L) { // spent: the burning compound breaks up and skips off whatever it hit
      f.busy = false; f.core.visible = f.glow.visible = false;
      const e = f.pts[f.pts.length - 1]; if (f.L < 260) for (let i = 0; i < 2; i++) puff(e, { color: 0xff8a30, size: rnd(.12, .24), life: rnd(.2, .45), add: true, vel: new THREE.Vector3(rnd(-4, 4), rnd(2, 6), rnd(-4, 4)) });
      continue;
    }
    const head = flightAt(f, f.s, _fa), tail = flightAt(f, Math.max(0, f.s - clamp(f.v * .05, 5, 15)), _fb), dist = head.distanceTo(camera.position), len = head.distanceTo(tail);
    f.core.visible = f.glow.visible = len > .05 && dist > .6; if (!f.core.visible) continue;
    const w = f.w * 1.7 * Math.max(1, dist / 24); // stays a visible spark far away
    _fy.copy(head).sub(tail); _fz.copy(camera.position).sub(head); _fx.crossVectors(_fy, _fz); if (_fx.lengthSq() < 1e-8) _fx.set(1, 0, 0); _fx.normalize(); _fz.crossVectors(_fx, _fy).normalize();
    _fm.makeBasis(_fx.multiplyScalar(w), _fy, _fz); tail.add(head).multiplyScalar(.5); f.core.matrix.copy(_fm).setPosition(tail); f.core.matrixWorldNeedsUpdate = true;
    f.glow.position.copy(head); f.glow.scale.setScalar(w * rnd(4.2, 5.6) * Math.min(1, .3 + dist / 14));
  }
}
// ---- flying debris: dark chunks thrown out by a blast, some still burning ----
const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: .9 }), debrisGeo = (() => { const g = new THREE.IcosahedronGeometry(.62, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = .62 + .38 * Math.abs(Math.sin(x * 7.3 + z * 11.1) * Math.cos(y * 9.7 + x * 3.1)); P.setXYZ(i, x * k + y * .3, y * k, z * k); } g.computeVertexNormals(); return g; })(), debrisList = [];
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(debrisGeo, debrisMat); m.visible = false; m.castShadow = true; scene.add(m); debrisList.push({ m, t: 0 }); }
let dbI = 0;
function debris(p, n, radius) {
  for (let i = 0; i < n; i++) {
    const o = debrisList[dbI = (dbI + 1) % debrisList.length], a = rnd(0, PI * 2), sp = rnd(6, 14) * Math.sqrt(radius / 4);
    if (later.rubble?.(p.x + Math.cos(a) * .5, p.y + .7, p.z + Math.sin(a) * .5, rnd(.15, .5), rnd(.1, .35), rnd(.15, .5), Math.cos(a) * sp, rnd(5, 13), Math.sin(a) * sp, 0x4a4038, Math.random() < .4 ? rnd(.6, 1.4) : 0)) continue; // tumbling for real
    o.m.position.copy(p).y += .6; o.m.scale.set(rnd(.15, .55), rnd(.1, .35), rnd(.15, .6)); o.m.visible = true;
    Object.assign(o, { t: rnd(3, 5), v: new THREE.Vector3(Math.cos(a) * sp, rnd(6, 16), Math.sin(a) * sp), r: new THREE.Vector3(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), fire: Math.random() < .45 ? rnd(.6, 1.4) : 0, e: 0 });
  }
}
function updateDebris(dt) {
  for (const o of debrisList) {
    if (o.t <= 0) continue;
    o.t -= dt; if (o.t <= 0) { o.m.visible = false; continue; }
    const g = hAt(o.m.position.x, o.m.position.z);
    if (o.m.position.y > g + .1 || o.v.y > 0) { o.v.y -= 20 * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += o.r.x * dt; o.m.rotation.y += o.r.y * dt; o.m.rotation.z += o.r.z * dt; }
    if (o.m.position.y < g + .1) { o.m.position.y = g + .1; if (Math.abs(o.v.y) > 3) { o.v.y *= -.3; o.v.x *= .4; o.v.z *= .4; } else o.v.set(0, 0, 0); }
    if (o.fire > 0) { o.fire -= dt; o.e -= dt; if (o.e <= 0) { o.e = .05; puff(o.m.position, { color: Math.random() < .5 ? 0xff8a2a : 0x2c2622, size: rnd(.3, .6), life: rnd(.3, .7), grow: 1.4, add: Math.random() < .5, op: .8 }); } }
  }
}
// grey smoke from the muzzle of a heavy gun, and dust kicked off the ground by its blast
function muzzleSmoke(mp, d, ground) {
  puff(_v.copy(mp).addScaledVector(d, .5), { color: 0xb9b1a5, size: rnd(.35, .6), life: rnd(.9, 1.6), grow: 2.8, op: .3, vel: new THREE.Vector3(rnd(-.3, .3) + d.x * .8, rnd(.5, 1.1), rnd(-.3, .3) + d.z * .8) });
  if (ground && Math.random() < .4) { const x = mp.x + d.x * 2.5, z = mp.z + d.z * 2.5, y = hAt(x, z); if (mp.y - y < 4) puff(_v.set(x, y + .3, z), { color: 0xc2a47c, size: rnd(1, 1.7), life: rnd(.9, 1.5), grow: 2.2, op: .45, vel: new THREE.Vector3(d.x * 2.5, rnd(.5, 1), d.z * 2.5) }); }
}
const scorchMat = new THREE.MeshBasicMaterial({ color: 0x1a120c, map: canvasTex(128, 128, (g, w) => { // soot thrown outwards, fading to nothing at the rim
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.45, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, w, w); g.fillStyle = r; g.fillRect(0, 0, w, w);
  g.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), l = rnd(30, 60); g.lineWidth = rnd(1, 4); g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); g.stroke(); } }), transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const scorches = [], _z = new THREE.Vector3(), _up = new THREE.Vector3();
function explode(p, radius, dmg, byPlayer, bld) {
  later.blast?.(p, radius); // flags are thrown about
  if (byPlayer && later.net.on && !later.net.rx) later.net.boom(p, radius, dmg, bld); // everyone else sees it, and takes its damage
  if (bld) for (const h of houses) {
    if (h.dead) continue;
    const dx = Math.max(Math.abs(p.x - h.x) - h.w / 2, 0), dz = Math.max(Math.abs(p.z - h.z) - h.d / 2, 0), dd = Math.hypot(dx, dz);
    if (dd < .8 && p.y < h.top + 3) collapseHouse(h, Math.random() < .7);
    else if (dd < radius * .6 && Math.random() < .5) collapseHouse(h, false);
  }
  puff(_v.copy(p).setY(p.y + radius * .2), { color: 0xfff4dc, size: radius * 1.7, life: .09, grow: .5, add: true });                       // 1: the flash
  for (let i = 0, n = isTouch ? 7 : 12; i < n; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1.3), rnd(-1, 1)).multiplyScalar(radius * .32)), { color: i % 3 ? 0xff8420 : 0xffc24a, hot: 2.4, to: i % 2 ? 0x1b1612 : 0x3a322b, cool: rnd(.18, .36), bill: true, drag: 1.6, size: radius * rnd(.3, .55), life: rnd(1, 2), grow: 1.5, op: .95, vel: new THREE.Vector3(rnd(-1, 1) * radius * .5, rnd(.3, 1.1) * radius * .6, rnd(-1, 1) * radius * .5) }); // rolling fire that cools into smoke
  for (let i = 0; i < 5; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).multiplyScalar(radius * .25)), { color: i < 3 ? 0xffb347 : 0xff6a1a, size: radius * rnd(.35, .6), life: rnd(.45, .9), grow: 1.8, add: true, delay: rnd(.02, .08), vel: new THREE.Vector3(0, rnd(1, 3), 0) }); // 2: fireball
  if (radius >= 3) puff(_v.copy(p).setY(p.y + radius * .3), { color: 0xff8a2a, size: radius * .9, life: .7, grow: 1.2, add: true, delay: .05, vel: new THREE.Vector3(0, radius * .8, 0) });
  debris(p, radius >= 7 ? 12 : radius >= 3.5 ? 7 : 3, radius);                                                                                      // 3: fragments
  for (let i = 0; i < 14; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(radius * .3)), { color: i % 2 ? 0x3a322c : 0x6a5a4a, bill: true, size: radius * rnd(.4, .7), life: rnd(1.8, 3.2), grow: 2.2, op: .85, vel: new THREE.Vector3(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)) });
  // sparks flung outwards, a ring of dust along the ground, and a column of black smoke that keeps rising for a while
  for (let i = 0; i < 14; i++) { const a = rnd(0, PI * 2), u = rnd(.2, 1); puff(_v.copy(p).setY(p.y + .5), { color: 0xffd9a0, size: rnd(.12, .28), life: rnd(.25, .6), add: true, grow: .3, vel: new THREE.Vector3(Math.cos(a) * (1 - u) * 22, u * 26, Math.sin(a) * (1 - u) * 22) }); }
  const wet = LV.navy && hAt(p.x, p.z) < seaY - .4; if (wet && p.y < seaY + 2.5) later.splash?.(p.x, p.z, Math.min(radius, 12));
  if (!wet) for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; puff(_v.set(p.x + Math.cos(a) * radius * .3, hAt(p.x, p.z) + .6, p.z + Math.sin(a) * radius * .3), { color: 0xb89a74, bill: true, size: radius * .35, life: rnd(1.4, 2.2), grow: 3, op: .55, vel: new THREE.Vector3(Math.cos(a) * radius * .9, .4, Math.sin(a) * radius * .9) }); }
  if (radius >= 3.5) { plumes.push({ x: p.x, y: Math.max(p.y, hAt(p.x, p.z)) + .5, z: p.z, t: radius > 8 ? 16 : radius >= 5 ? 9 : 6, e: .25, r: radius }); if (plumes.length > (isTouch ? 4 : 6)) plumes.shift(); } // 4: the smoke column
  sup.v = Math.min(1, sup.v + Math.max(0, 1 - camera.position.distanceTo(p) / (radius * 4 + 6)) * .8);
  flash.position.copy(p).y += 2; flash.intensity = 60; flash.distance = radius * 6;
  const sc = new THREE.Mesh(new THREE.CircleGeometry(radius * .62, 16), scorchMat);
  const e = radius * .5; sc.quaternion.setFromUnitVectors(_z.set(0, 0, 1), _up.set((hAt(p.x - e, p.z) - hAt(p.x + e, p.z)) / (2 * e), 1, (hAt(p.x, p.z - e) - hAt(p.x, p.z + e)) / (2 * e)).normalize()); // lies along the slope
  sc.position.set(p.x, hAt(p.x, p.z) + .06, p.z); scene.add(sc); scorches.push(sc);
  if (wet) sc.visible = false;
  if (scorches.length > 16) scene.remove(scorches.shift());
  const pd = camera.position.distanceTo(p);
  shake = Math.max(shake, clamp(1.4 - pd / (radius * 6), 0, 1.2));
  later.sfx('boom', pd, radius > 8 ? 1.6 : 1.1);
  for (const n of later.npcs) {
    if (!n.alive) continue;
    const d = n.pos.distanceTo(p);
    if (d < radius) later.hurtNpc(n, dmg * (1 - d / radius) ** .7, byPlayer, false, p);
  }
  for (const v of later.trucks) { const d = v.pos.distanceTo(p); if (d < radius + 1.5 && !v.wrecked) later.hurtTruck(v, dmg * 1.4 * (1 - d / (radius + 1.5)), byPlayer); }
  for (const t of trees) if (Math.hypot(t.x - p.x, t.z - p.z) < radius + 2.5) igniteTree(t);
  for (const dr of [...later.drones]) if (!dr.dead && dr.pos.distanceTo(p) < radius + 1 && dr.pos.distanceTo(p) > .3) later.downDrone(dr, byPlayer);
  const d = later.player.pos.distanceTo(p);
  if (d < radius && later.player.alive) later.hurtPlayer(dmg * .55 * (1 - d / radius));
  later.shipBlast?.(p, radius, dmg, byPlayer);
  later.onBoom?.(p, radius, byPlayer); // mission objects (hostages, the ammo depot) feel the blast too
}

export function __set_shake(v) { return (shake = v); }

export { burnGeo, burnMat, haloMat, sup, flights, arcTracer, updateFlights, debris, updateDebris, muzzleSmoke, sprites, spI, puff, plumes, updatePlumes, updateSprites, tracers, trGeo, trI, tracer, dust, blood, shake, scorchMat, scorches, explode };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  puff: { get: () => puff, enumerable: true },
  shake: { get: () => shake, enumerable: true },
  __set_shake: { value: __set_shake },
});
