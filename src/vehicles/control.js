// src/vehicles/control.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, HEAVY, PI, clamp, rnd, later } from '../core.js';
import { PLAY, hAt, seaY, solids } from '../levels/terrain.js';
import { _v } from '../weapons/rays.js';
import { puff } from '../fx.js';
import { hurtTruck, placeTruck, trucks } from './trucks.js';
import { aiDrive, bossDrive, moveVehicle } from './enemy.js';
import { curW, player, vm } from '../weapons/player.js';
import { heavyFire } from '../weapons/combat.js';
// ================= VEHICLE CONTROL =================
function nearestTruck() {
  let best = null, bd = 4.8;
  for (const t of trucks) {
    if (t.wrecked || t.team === 'enemy' || t.civ || t.launcher) continue;
    const d = Math.hypot(t.pos.x - player.pos.x, t.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function enterVehicle(t) {
  player.vehicle = t; t.team = 'ally'; vm.visible = false; player.ads = false;
  $('wn').textContent = t.kind === 'zu' ? 'معدل 23' : t.kind === 'rkt' ? 'راجمة صواريخ' : 'دوشكا 12.7'; $('heat').classList.remove('hide');
  later.say('أنت على الرشاش الثقيل. حرّك العصا للقيادة');
}
function exitVehicle() {
  const t = player.vehicle; if (!t) return;
  player.vehicle = null; vm.visible = true;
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
    for (const w of t.wheels) w.rotation.x += t.speed * dt / .42;
    // turret follows camera
    const want = Math.atan2(Math.sin(player.yaw + PI - t.yaw), Math.cos(player.yaw + PI - t.yaw));
    t.aimYaw = want; t.aimPitch = -player.pitch;
    if (later.input.fire && t.fireCd <= 0 && t.heat < 1) { heavyFire(t, true); t.fireCd = 60 / (t.kind === 'zu' ? 330 : t.kind === 'rkt' ? 110 : HEAVY.rpm); t.heat += .028; if (t.heat >= 1) { t.heat = 1.6; later.say('الرشاش حامي! انتظر'); } }
  } else if (t.boss && !t.wrecked) bossDrive(t, dt);
  else if (t.drive && t.team === 'enemy' && t.gunner && t.gunner.alive) aiDrive(t, dt);
  else if (Math.abs(t.speed) > .05) { t.speed *= 1 - dt * 1.6; moveVehicle(t, dt); }
  t.fireCd -= dt;
  placeTruck(t, dt);
  // dust thrown up behind the wheels on the move
  if (Math.abs(t.speed) > 3 && Math.random() < dt * Math.abs(t.speed) * .6 && later.player.pos.distanceTo(t.pos) < 170) {
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), side = Math.random() < .5 ? -1 : 1, bx = t.pos.x - s * 2.1 * Math.sign(t.speed) + c * side * .9, bz = t.pos.z - c * 2.1 * Math.sign(t.speed) - s * side * .9;
    puff(_v.set(bx, hAt(bx, bz) + .3, bz), { color: 0xc6a982, size: rnd(.9, 1.7), life: rnd(1.2, 2.2), grow: 2.4, op: .42, vel: new THREE.Vector3(rnd(-.5, .5), rnd(.4, 1), rnd(-.5, .5)) });
  }
  t.turret.rotation.y = t.aimYaw; t.gun.rotation.x = clamp(t.aimPitch, -.6, .35);
  t.g.updateMatrixWorld();
}


export { nearestTruck, enterVehicle, exitVehicle, updateTruck };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  exitVehicle: { get: () => exitVehicle, enumerable: true },
});
