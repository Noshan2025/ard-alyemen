// src/fx.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { PI, camera, clamp, flash, isTouch, rnd, scene, later } from './core.js';
import { soft } from './levels/houses.js';
import { hAt, houses } from './levels/terrain.js';
import { collapseHouse, igniteTree, trees } from './levels/cities.js';
import { _v } from './weapons/rays.js';
// ================= FX =================
// smoke, fire and dust puffs: one pool drawn as two instanced batches (normal and additive), sorted far-to-near each frame,
// so a sky full of smoke costs two draw calls instead of one per puff
const SPN = 260, sprites = [];
for (let i = 0; i < SPN; i++) sprites.push({ p: new THREE.Vector3(), life: 0, delay: 0, col: new THREE.Color(), rot: 0, cur: 0, curOp: 0, add: false });
const spVS = `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iSR; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_vertex>
void main() { vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.); float c = cos(iSR.y), s = sin(iSR.y);
  mvPosition.xy += mat2(c, s, -s, c) * position.xy * iSR.x; vUv = uv; vCol = iCol; vCol.a *= smoothstep(.6, 3.5, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const spFS = `uniform sampler2D map; varying vec2 vUv; varying vec4 vCol;
#include <fog_pars_fragment>
void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vCol.rgb * t.rgb, t.a * vCol.a);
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
  const mt = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]), vertexShader: spVS, fragmentShader: spFS, transparent: true, depthWrite: false, fog: true, blending });
  mt.uniforms.map.value = soft;
  const m = new THREE.Mesh(geo, mt); m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, geo, P, C, SR };
}
const spN = spBatch(THREE.NormalBlending), spA = spBatch(THREE.AdditiveBlending);
let spI = 0;
function puff(p, opts) {
  const o = sprites[spI = (spI + 1) % sprites.length];
  o.add = !!opts.add; o.col.set(opts.color); o.rot = rnd(0, 6); o.p.copy(p); o.cur = opts.size; o.curOp = opts.op ?? 1;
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
    o.p.addScaledVector(o.vel, dt);
    o.cur = o.size * (1 + k * o.grow); o.curOp = o.op * (1 - k);
    o.d = o.p.distanceToSquared(camera.position); _live.push(o);
  }
  _live.sort((a, b) => b.d - a.d);
  for (const B of [spN, spA]) {
    let n = 0;
    for (const o of _live) {
      if (o.add !== (B === spA)) continue;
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
      puff(_v.set(q.x + rnd(-.6, .6), q.y + rnd(0, 1), q.z + rnd(-.6, .6)), { color: Math.random() < .5 ? 0x1f1b18 : 0x3b332c, size: q.r * rnd(.45, .65), life: rnd(4.5, 6.5), grow: 3.4, op: .8 * k + .15, vel: new THREE.Vector3(rnd(.8, 2), rnd(4.5, 7), rnd(-.5, .5)) }); }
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
const flights = [], _fa = new THREE.Vector3(), _fb = new THREE.Vector3();
for (let i = 0; i < 48; i++) {
  const core = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const glow = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0xff3a0a, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  core.visible = glow.visible = false; scene.add(core, glow); flights.push({ core, glow, busy: false });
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
    if (f.s >= f.L) { f.busy = false; f.core.visible = f.glow.visible = false; continue; }
    const head = flightAt(f, f.s, _fa), tail = flightAt(f, Math.max(0, f.s - clamp(f.v * .014, 3, 11)), _fb), len = head.distanceTo(tail);
    const near = Math.min(head.distanceTo(camera.position), tail.distanceTo(camera.position)) < 2.2;
    f.core.visible = f.glow.visible = len > .05 && !near; if (!f.core.visible) continue;
    for (const [m, k] of [[f.core, 1], [f.glow, 4.6]]) { m.position.lerpVectors(head, tail, .5); m.scale.set(f.w * k, f.w * k, len); m.lookAt(head); }
  }
}
// ---- flying debris: dark chunks thrown out by a blast, some still burning ----
const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: .9 }), debrisGeo = new THREE.BoxGeometry(1, 1, 1), debrisList = [];
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(debrisGeo, debrisMat); m.visible = false; m.castShadow = true; scene.add(m); debrisList.push({ m, t: 0 }); }
let dbI = 0;
function debris(p, n, radius) {
  for (let i = 0; i < n; i++) {
    const o = debrisList[dbI = (dbI + 1) % debrisList.length], a = rnd(0, PI * 2), sp = rnd(6, 14) * Math.sqrt(radius / 4);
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
const scorchMat = new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const scorches = [];
function explode(p, radius, dmg, byPlayer, bld) {
  if (byPlayer && later.net.on && !later.net.rx) later.net.boom(p, radius, dmg, bld); // everyone else sees it, and takes its damage
  if (bld) for (const h of houses) {
    if (h.dead) continue;
    const dx = Math.max(Math.abs(p.x - h.x) - h.w / 2, 0), dz = Math.max(Math.abs(p.z - h.z) - h.d / 2, 0), dd = Math.hypot(dx, dz);
    if (dd < .8 && p.y < h.top + 3) collapseHouse(h, Math.random() < .7);
    else if (dd < radius * .6 && Math.random() < .5) collapseHouse(h, false);
  }
  puff(_v.copy(p).setY(p.y + radius * .2), { color: 0xfff4dc, size: radius * 1.7, life: .09, grow: .5, add: true });                       // 1: the flash
  for (let i = 0; i < 12; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).multiplyScalar(radius * .25)), { color: i < 6 ? 0xffb347 : 0xff6a1a, size: radius * rnd(.35, .6), life: rnd(.45, .9), grow: 1.8, add: true, delay: rnd(.02, .08), vel: new THREE.Vector3(0, rnd(1, 3), 0) }); // 2: fireball
  if (radius >= 3) puff(_v.copy(p).setY(p.y + radius * .3), { color: 0xff8a2a, size: radius * .9, life: .7, grow: 1.2, add: true, delay: .05, vel: new THREE.Vector3(0, radius * .8, 0) });
  debris(p, radius >= 7 ? 12 : radius >= 3.5 ? 7 : 3, radius);                                                                                      // 3: fragments
  for (let i = 0; i < 14; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(radius * .3)), { color: i % 2 ? 0x3a322c : 0x6a5a4a, size: radius * rnd(.4, .7), life: rnd(1.8, 3.2), grow: 2.2, op: .85, vel: new THREE.Vector3(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)) });
  // sparks flung outwards, a ring of dust along the ground, and a column of black smoke that keeps rising for a while
  for (let i = 0; i < 14; i++) { const a = rnd(0, PI * 2), u = rnd(.2, 1); puff(_v.copy(p).setY(p.y + .5), { color: 0xffd9a0, size: rnd(.12, .28), life: rnd(.25, .6), add: true, grow: .3, vel: new THREE.Vector3(Math.cos(a) * (1 - u) * 22, u * 26, Math.sin(a) * (1 - u) * 22) }); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; puff(_v.set(p.x + Math.cos(a) * radius * .3, hAt(p.x, p.z) + .6, p.z + Math.sin(a) * radius * .3), { color: 0xb89a74, size: radius * .35, life: rnd(1.4, 2.2), grow: 3, op: .55, vel: new THREE.Vector3(Math.cos(a) * radius * .9, .4, Math.sin(a) * radius * .9) }); }
  if (radius >= 3.5) { plumes.push({ x: p.x, y: Math.max(p.y, hAt(p.x, p.z)) + .5, z: p.z, t: radius > 8 ? 16 : radius >= 5 ? 9 : 6, e: .25, r: radius }); if (plumes.length > (isTouch ? 4 : 6)) plumes.shift(); } // 4: the smoke column
  sup.v = Math.min(1, sup.v + Math.max(0, 1 - camera.position.distanceTo(p) / (radius * 4 + 6)) * .8);
  flash.position.copy(p).y += 2; flash.intensity = 60; flash.distance = radius * 6;
  const sc = new THREE.Mesh(new THREE.CircleGeometry(radius * .55, 16), scorchMat);
  sc.rotation.x = -PI / 2; sc.position.set(p.x, hAt(p.x, p.z) + .06, p.z); scene.add(sc); scorches.push(sc);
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
  later.onBoom?.(p, radius, byPlayer); // mission objects (hostages, the ammo depot) feel the blast too
}

export function __set_shake(v) { return (shake = v); }

export { sup, flights, arcTracer, updateFlights, debris, updateDebris, muzzleSmoke, sprites, spI, puff, plumes, updatePlumes, updateSprites, tracers, trGeo, trI, tracer, dust, blood, shake, scorchMat, scorches, explode };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  puff: { get: () => puff, enumerable: true },
  shake: { get: () => shake, enumerable: true },
  __set_shake: { value: __set_shake },
});
