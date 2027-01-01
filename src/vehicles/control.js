// src/vehicles/control.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, HEAVY, PI, clamp, rnd, later } from '../core.js';
import { PLAY, hAt, seaY, solids } from '../levels/terrain.js';
import { _v } from '../weapons/rays.js';
import { puff } from '../fx.js';
import { hurtTruck, placeTruck, trucks, makeCab, CAB_FIT } from './trucks.js';
import { aiDrive, bossDrive, moveVehicle } from './enemy.js';
import { curW, player, vm } from '../weapons/player.js';
import { heavyFire } from '../weapons/combat.js';
import { npcs } from '../characters.js';
// ================= VEHICLE CONTROL =================
function nearestTruck() {
  let best = null, bd = 4.8;
  for (const t of trucks) {
    if (t.wrecked || t.civ || t.launcher || t.tank) continue;
    if (t.team === 'enemy' && (t.gunner && t.gunner.alive || npcs.some(n => n.truck === t && n.alive))) continue; // a technical whose crew are all dead can be taken
    const d = Math.hypot(t.pos.x - player.pos.x, t.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
const gunName = t => t.kind === 'zu' ? 'معدل 23' : t.kind === 'rkt' ? 'راجمة صواريخ' : 'دوشكا 12.7';
function enterVehicle(t) {
  const was = t.team; player.vehicle = t; t.team = 'ally'; vm.visible = false; player.ads = false;
  // you climb in behind the wheel; X (or the seat button) moves you up to the gun and back
  player.seat = 'drive'; player.seatK = 0; player._base = null; player.yaw = t.yaw + PI; player.pitch = -.05;
  if (!t.cab) { const fit = CAB_FIT[t.body] || CAB_FIT.shas; t.cab = makeCab(fit); t.g.add(t.cab.g); t.eye = new THREE.Vector3(.42, fit.ey + fit.dy, -.08 + fit.dz); }
  t.cab.g.visible = true;
  // a technical taken from the enemy: straight up into the bed, onto its gun
  if (was !== 'ally' || t.taken) { t.taken = true; player.seat = 'gun'; showSeat(t); later.say('على رشاش ' + gunName(t) + ' — X للانتقال إلى المقود'); }
  else { showSeat(t); later.say('أنت السائق. X للانتقال إلى الرشاش'); }
}
// from the driver's seat the model's double-sided body panels would hide the cab: show only their outer faces meanwhile
const ONE_SIDE = new WeakMap();
// the Hilux model's own cab (roll bar, windscreen frame, dash) sits right in front of the driver's eyes: while you drive it,
// a box around the driver's view (truck space: |x|<1.05, 1.28<y<2.6, -0.75<z<1.2) is cut out of the model, so the road ahead is clear
const CLIP_L = [[1, 0, 0, -1.05], [-1, 0, 0, -1.05], [0, -1, 0, 1.28], [0, 1, 0, -2.6], [0, 0, -1, -.75], [0, 0, 1, -1.2]].map(([x, y, z, c]) => new THREE.Plane(new THREE.Vector3(x, y, z), c));
const CLIP_W = CLIP_L.map(p => p.clone()), CLIPPED = new WeakMap();
function cabClip(t) { t.g.updateMatrixWorld(); for (let i = 0; i < 6; i++) CLIP_W[i].copy(CLIP_L[i]).applyMatrix4(t.g.matrixWorld); }
function cabView(t, on) {
  if (!t.hi) return;
  const cut = t.body === 'hilux';
  if (on && !t._orig) { t._orig = new Map(); t.hi.traverse(o => { if (!o.isMesh) return;
    if (cut) { t._orig.set(o, o.material); if (!CLIPPED.has(o.material)) { const m = o.material.clone(); m.side = THREE.FrontSide; m.clippingPlanes = CLIP_W; m.clipIntersection = true; CLIPPED.set(o.material, m); } o.material = CLIPPED.get(o.material); }
    else if (o.material.side === THREE.DoubleSide) { t._orig.set(o, o.material);
    if (!ONE_SIDE.has(o.material)) { const m = o.material.clone(); m.side = THREE.FrontSide; ONE_SIDE.set(o.material, m); } o.material = ONE_SIDE.get(o.material); } });
    if (cut) cabClip(t); }
  else if (!on && t._orig) { if (!t.wrecked) for (const [o, m] of t._orig) o.material = m; t._orig = null; }
}
function showSeat(t) {
  const drv = player.seat === 'drive'; cabView(t, drv);
  $('wn').textContent = drv ? 'السائق' : gunName(t); $('ch').classList.toggle('hide', drv); // no crosshair over the dashboard $('heat').classList.toggle('hide', drv); $('spd').classList.toggle('hide', !drv);
}
function switchSeat() {
  const t = player.vehicle; if (!t || t.wrecked) return;
  if (player.seat === 'drive') { player.seat = 'gun'; later.say('على الرشاش'); }
  else { player.seat = 'drive'; player._base = null; player.yaw = t.yaw + PI; player.pitch = -.05; later.say('خلف المقود'); }
  player.ads = false; showSeat(t);
}
// a parked enemy technical with its crew aboard sets off after you when you drive past it fast; two at most at a time
function joinChase(t) {
  const pv = player.vehicle; if (!pv || Math.abs(pv.speed) < 7) return false;
  if (Math.hypot(pv.pos.x - t.pos.x, pv.pos.z - t.pos.z) > 90) return false;
  if (trucks.filter(o => o.drive && o.chaser && !o.wrecked).length >= 2) return false;
  t.drive = t.chaser = true; t.alert = 10; return true;
}
function exitVehicle() {
  const t = player.vehicle; if (!t) return;
  player.vehicle = null; vm.visible = true; player.seat = null; $('spd').classList.add('hide'); $('ch').classList.remove('hide');
  if (t.cab) t.cab.g.visible = false; cabView(t, false);
  const sx = Math.cos(t.yaw) * 2.6, sz = -Math.sin(t.yaw) * 2.6;
  player.pos.set(t.pos.x + sx, hAt(t.pos.x + sx, t.pos.z + sz), t.pos.z + sz);
  t.speed = 0; $('heat').classList.add('hide'); $('wn').textContent = curW().def.name;
}
function updateTruck(t, dt) {
  if (t.wrecked) {
    if (t.smoke > 0) { t.smoke -= dt; if (Math.random() < dt * 8) puff(_v.copy(t.pos).setY(t.pos.y + 1.5), { color: 0x2c2622, size: 2, life: 3, grow: 2, op: .7, vel: new THREE.Vector3(rnd(-.4, .4), 3, rnd(-.4, .4)) }); if (Math.random() < dt * 6) puff(_v.copy(t.pos).setY(t.pos.y + 1.2), { color: 0xff7a20, size: 1.2, life: .3, add: true }); }
    return;
  }
  t.heat = Math.max(0, t.heat - dt * .35);
  // damage states: smoke, then fire, then cook-off explosion
  if (t.hp < 450 && Math.random() < dt * (t.hp < 220 ? 14 : 5)) puff(_v.copy(t.pos).add(new THREE.Vector3(Math.sin(t.yaw) * 1.3, 1.5, Math.cos(t.yaw) * 1.3)), { color: t.hp < 220 ? 0x221d1a : 0x77706a, size: 1.2, life: 2.5, grow: 2.2, op: .7, vel: new THREE.Vector3(rnd(-.4, .4), 2.6, rnd(-.4, .4)) });
  if (t.onFire) {
    if (Math.random() < dt * 16) puff(_v.copy(t.pos).add(new THREE.Vector3(Math.sin(t.yaw) * 1.3 + rnd(-.6, .6), 1.4, Math.cos(t.yaw) * 1.3 + rnd(-.6, .6))), { color: Math.random() < .5 ? 0xff7a1e : 0xffc04a, size: rnd(.6, 1.1), life: .5, grow: .6, add: true, vel: new THREE.Vector3(0, 2.2, 0) });
    t.hp -= dt * 22;
    if (t.hp <= 0) { hurtTruck(t, 1, !!t.lastBy); return; }
  }
  if (player.vehicle === t) {
    const th = -later.input.my, st = -later.input.mx;
    t.speed += th * (th * t.speed < 0 ? 16 : 7) * dt;
    t.speed -= t.slope * 9.8 * .55 * dt;
    t.speed *= 1 - dt * (Math.abs(th) > .1 ? .25 : 1.2);
    t.speed = clamp(t.speed, -6, 17);
    t.yaw += st * clamp(t.speed / 6, -1, 1) * 1.1 * dt;
    let nx = t.pos.x + Math.sin(t.yaw) * t.speed * dt, nz = t.pos.z + Math.cos(t.yaw) * t.speed * dt;
    let blocked = Math.abs(nx) > PLAY || Math.abs(nz) > PLAY || hAt(nx, nz) < seaY - .3;
    for (const s of solids) if (nx > s.x0 - 1.6 && nx < s.x1 + 1.6 && nz > s.z0 - 1.6 && nz < s.z1 + 1.6 && t.pos.y < s.y1 - 1) blocked = true;
    for (const o of trucks) if (o !== t && Math.hypot(o.pos.x - nx, o.pos.z - nz) < 3.6) blocked = true;
    if (blocked) t.speed *= -.2; else { t.pos.x = nx; t.pos.z = nz; }
    for (const w of t.wheels) w.rotation.x += t.speed * dt / (w.userData.r || .42);
    t.steerA = (t.steerA || 0) + (st * 2.4 - (t.steerA || 0)) * Math.min(1, dt * 8);
    if (t._orig && t.body === 'hilux') cabClip(t);
    if (t.cab) { t.cab.steer.rotation.z = t.steerA; t.cab.arms && t.cab.arms(); t.cab.needle.rotation.z = -2.2 + Math.min(1, Math.abs(t.speed) / 17) * 3.2; }
    // turret follows camera
    const want = Math.atan2(Math.sin(player.yaw + PI - t.yaw), Math.cos(player.yaw + PI - t.yaw));
    if (player.seat !== 'drive') { t.aimYaw = want; t.aimPitch = -player.pitch; }
    if (player.seat !== 'drive' && later.input.fire && t.fireCd <= 0 && t.heat < 1) { heavyFire(t, true); t.fireCd = 60 / (t.kind === 'zu' ? 330 : t.kind === 'rkt' ? 110 : HEAVY.rpm); t.heat += .028; if (t.heat >= 1) { t.heat = 1.6; later.say('الرشاش حامي! انتظر'); } }
  } else if (t.tank) later.tankDrive(t, dt);
  else if (t.boss && !t.wrecked) bossDrive(t, dt);
  else if (t.convoy && !t.wrecked && t.gunner && t.gunner.alive) later.convoyDrive(t, dt);
  else if (t.escort && !t.wrecked) later.escortDrive(t, dt);
  else if (t.drive && t.team === 'enemy' && t.gunner && t.gunner.alive) aiDrive(t, dt);
  else if (t.team === 'enemy' && !t.civ && !t.launcher && !t.wrecked && t.gunner && t.gunner.alive && joinChase(t)) aiDrive(t, dt);
  else if (Math.abs(t.speed) > .05) { t.speed *= 1 - dt * 1.6; moveVehicle(t, dt); }
  t.fireCd -= dt;
  placeTruck(t, dt);
  // dust thrown up behind the wheels on the move
  if (Math.abs(t.speed) > 3 && Math.random() < dt * Math.abs(t.speed) * .6 && later.player.pos.distanceTo(t.pos) < 170) {
    const back = player.vehicle === t ? 3.4 : 2.1; // our own truck: the dust is thrown out behind, not into the cab
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), side = Math.random() < .5 ? -1 : 1, bx = t.pos.x - s * back * Math.sign(t.speed) + c * side * .9, bz = t.pos.z - c * back * Math.sign(t.speed) - s * side * .9;
    puff(_v.set(bx, hAt(bx, bz) + .3, bz), { color: 0xc6a982, size: rnd(.9, 1.7), life: rnd(1.2, 2.2), grow: 2.4, op: .42, vel: new THREE.Vector3(rnd(-.5, .5), rnd(.4, 1), rnd(-.5, .5)) });
  }
  t.turret.rotation.y = t.aimYaw; t.gun.rotation.x = clamp(t.aimPitch, -.6, .35);
  t.g.updateMatrixWorld();
}


export { nearestTruck, enterVehicle, exitVehicle, updateTruck, switchSeat };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  switchSeat: { get: () => switchSeat, enumerable: true },
  exitVehicle: { get: () => exitVehicle, enumerable: true },
});
