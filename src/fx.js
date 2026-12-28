// src/fx.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { PI, camera, clamp, flash, rnd, scene, later } from './core.js';
import { soft } from './levels/houses.js';
import { hAt, houses } from './levels/terrain.js';
import { collapseHouse, igniteTree, trees } from './levels/cities.js';
import { _v } from './weapons/rays.js';
// ================= FX =================
const sprites = [];
for (let i = 0; i < 260; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, fog: true }));
  s.visible = false; scene.add(s); sprites.push({ s, life: 0 });
}
let spI = 0;
function puff(p, opts) {
  const o = sprites[spI = (spI + 1) % sprites.length];
  const m = o.s.material;
  m.blending = opts.add ? THREE.AdditiveBlending : THREE.NormalBlending;
  m.color.set(opts.color); m.opacity = opts.op ?? 1; m.rotation = rnd(0, 6);
  o.s.position.copy(p); o.s.scale.setScalar(opts.size); o.s.visible = true;
  Object.assign(o, { life: opts.life, max: opts.life, grow: opts.grow ?? 1, vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(), op: opts.op ?? 1, size: opts.size });
}
const plumes = [];
function updatePlumes(dt) {
  for (let i = plumes.length - 1; i >= 0; i--) {
    const q = plumes[i]; q.t -= dt; q.e -= dt;
    if (q.t <= 0) { plumes.splice(i, 1); continue; }
    if (q.e <= 0) { q.e = .16; const k = Math.min(1, q.t / 4);
      puff(_v.set(q.x + rnd(-.6, .6), q.y + rnd(0, 1), q.z + rnd(-.6, .6)), { color: Math.random() < .5 ? 0x1f1b18 : 0x3b332c, size: q.r * rnd(.35, .5), life: rnd(3.5, 5), grow: 3.2, op: .75 * k + .2, vel: new THREE.Vector3(rnd(.8, 2), rnd(4.5, 7), rnd(-.5, .5)) }); }
  }
}
function updateSprites(dt) {
  for (const o of sprites) {
    if (o.life <= 0) continue;
    o.life -= dt;
    if (o.life <= 0) { o.s.visible = false; continue; }
    const k = 1 - o.life / o.max;
    o.s.position.addScaledVector(o.vel, dt);
    o.s.scale.setScalar(o.size * (1 + k * o.grow));
    o.s.material.opacity = o.op * (1 - k);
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
const scorchMat = new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const scorches = [];
function explode(p, radius, dmg, byPlayer, bld) {
  if (bld) for (const h of houses) {
    if (h.dead) continue;
    const dx = Math.max(Math.abs(p.x - h.x) - h.w / 2, 0), dz = Math.max(Math.abs(p.z - h.z) - h.d / 2, 0), dd = Math.hypot(dx, dz);
    if (dd < .8 && p.y < h.top + 3) collapseHouse(h, Math.random() < .7);
    else if (dd < radius * .6 && Math.random() < .5) collapseHouse(h, false);
  }
  for (let i = 0; i < 12; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).multiplyScalar(radius * .25)), { color: i < 6 ? 0xffb347 : 0xff6a1a, size: radius * rnd(.35, .6), life: rnd(.35, .6), grow: 1.6, add: true });
  for (let i = 0; i < 14; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(radius * .3)), { color: i % 2 ? 0x3a322c : 0x6a5a4a, size: radius * rnd(.4, .7), life: rnd(1.8, 3.2), grow: 2.2, op: .85, vel: new THREE.Vector3(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)) });
  // sparks flung outwards, a ring of dust along the ground, and a column of black smoke that keeps rising for a while
  for (let i = 0; i < 14; i++) { const a = rnd(0, PI * 2), u = rnd(.2, 1); puff(_v.copy(p).setY(p.y + .5), { color: 0xffd9a0, size: rnd(.12, .28), life: rnd(.25, .6), add: true, grow: .3, vel: new THREE.Vector3(Math.cos(a) * (1 - u) * 22, u * 26, Math.sin(a) * (1 - u) * 22) }); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; puff(_v.set(p.x + Math.cos(a) * radius * .3, hAt(p.x, p.z) + .6, p.z + Math.sin(a) * radius * .3), { color: 0xb89a74, size: radius * .35, life: rnd(1.4, 2.2), grow: 3, op: .55, vel: new THREE.Vector3(Math.cos(a) * radius * .9, .4, Math.sin(a) * radius * .9) }); }
  if (radius >= 3.5) { plumes.push({ x: p.x, y: Math.max(p.y, hAt(p.x, p.z)) + .5, z: p.z, t: radius > 8 ? 9 : 5.5, e: 0, r: radius }); if (plumes.length > 4) plumes.shift(); }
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
}

export function __set_shake(v) { return (shake = v); }

export { sprites, spI, puff, plumes, updatePlumes, updateSprites, tracers, trGeo, trI, tracer, dust, blood, shake, scorchMat, scorches, explode };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  puff: { get: () => puff, enumerable: true },
  shake: { get: () => shake, enumerable: true },
  __set_shake: { value: __set_shake },
});
