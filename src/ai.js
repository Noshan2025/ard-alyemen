// src/ai.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { HEAVY, PI, clamp, lerp, rnd, later } from './core.js';
import { PLAY, hAt, seaY, solids } from './levels/terrain.js';
import { _v, los } from './weapons/rays.js';
import { npcs } from './characters.js';
import { truckMount } from './vehicles/trucks.js';
import { player } from './weapons/player.js';
import { _a, _b, alertNear, npcFire, tgtPos, truckRocket } from './weapons/combat.js';
// ================= AI =================
function findTarget(n) {
  const eye = _a.set(n.pos.x, n.pos.y + 1.55, n.pos.z);
  let best = null, bd = 1e9;
  const range = n.team === 'ally' ? 120 : n.alerted ? 115 : 70;
  const fwdX = Math.sin(n.yaw), fwdZ = Math.cos(n.yaw);
  const consider = (t) => {
    tgtPos(t, _b);
    const d = eye.distanceTo(_b);
    if (d > range || d >= bd) return;
    if (n.team === 'enemy' && !n.alerted && d > 28) {
      const dot = ((_b.x - eye.x) * fwdX + (_b.z - eye.z) * fwdZ) / d;
      if (dot < .35) return;
    }
    if (!los(eye, _b)) return;
    best = t; bd = d;
  };
  if (n.team === 'enemy') {
    if (player.alive) consider(player);
    for (const m of npcs) if (m.team === 'ally' && m.alive && !m.downed) consider(m);
  } else for (const m of npcs) if (m.team === 'enemy' && m.alive) consider(m);
  return best;
}
function moveNpc(n, gx2, gz2, speed, dt) {
  const dx = gx2 - n.pos.x, dz = gz2 - n.pos.z, d = Math.hypot(dx, dz);
  if (d < .6) { n.walk = 0; return true; }
  const s = Math.min(d, speed * dt);
  let nx = n.pos.x + dx / d * s, nz = n.pos.z + dz / d * s;
  for (const b of solids) {
    if (nx > b.x0 - .4 && nx < b.x1 + .4 && nz > b.z0 - .4 && nz < b.z1 + .4 && n.pos.y < b.y1 - .5) {
      // slide around
      const ox = Math.min(Math.abs(nx - (b.x0 - .4)), Math.abs(nx - (b.x1 + .4))), oz = Math.min(Math.abs(nz - (b.z0 - .4)), Math.abs(nz - (b.z1 + .4)));
      if (ox < oz) nx = n.pos.x; else nz = n.pos.z;
    }
  }
  if (hAt(nx, nz) < seaY - .4) { nx = n.pos.x; nz = n.pos.z; }
  n.pos.x = clamp(nx, -PLAY, PLAY); n.pos.z = clamp(nz, -PLAY, PLAY);
  n.walk = speed;
  n.yawGoal = Math.atan2(dx, dz);
  return false;
}
function turnTo(n, yaw, dt, k = 8) {
  let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  n.yaw += d * Math.min(1, dt * k);
}
function updateNpc(n, dt) {
  if (!n.alive || n.downed) {
    n.deadT += dt;
    const k = Math.min(1, n.deadT * 3);
    n.g.rotation.set(-k * PI / 2 * .98, n.yaw, 0);
    n.g.position.set(n.pos.x, n.pos.y + k * .15, n.pos.z);
    if (!n.alive && n.deadT > 25) n.g.visible = false;
    if (n.downed) {
      const d = player.pos.distanceTo(n.pos);
      if (d < 2.6 && player.alive && !player.vehicle) {
        later.__set_reviveTarget(n); n.rev = (n.rev || 0) + dt;
        if (n.rev > 2.5) { n.downed = false; n.hp = 80; n.rev = 0; n.deadT = 0; n.g.rotation.set(0, n.yaw, 0); later.feed('تم إسعاف ' + n.name); }
      } else n.rev = 0;
    }
    return;
  }
  if (n.truck) { n.pos.copy(truckMount(n.truck, _v)); n.pos.y -= 1.0; }
  if (n.inside && n.onCar && !n.onCar.wrecked) { n.pos.set(...n.inside).applyMatrix4(n.onCar.g.matrixWorld); n.g.visible = false; }
  else if (!n.roof) n.pos.y = hAt(n.pos.x, n.pos.z);
  n.think -= dt; n.react -= dt; n.fireCd -= dt;
  if (n.think <= 0) {
    n.think = rnd(.25, .45);
    const t = findTarget(n);
    if (t && t !== n.target && n.team === 'enemy') n.react = rnd(.7, 1.4);
    if (t && n.flee > 0) {} else if (t) { n.target = t; n.alerted = true; n.last = tgtPos(t, new THREE.Vector3()); if (n.team === 'enemy') alertNear(n.pos, 30); }
    else n.target = null;
  }
  const t = n.target;
  n.walk = 0;
  if (t && (t.alive === false || t.downed)) n.target = null;
  n.cryT -= dt;
  if (n.flee > 0 && n.team === 'enemy') n.target = null;
  if (n.team === 'ally') allyMove(n, dt);
  else if (!n.truck && !n.roof) enemyMove(n, dt);
  if (n.target) {
    tgtPos(n.target, _b);
    const yaw = Math.atan2(_b.x - n.pos.x, _b.z - n.pos.z);
    if (n.truck) {
      const tr = n.truck;
      const ly = Math.atan2(Math.sin(yaw - tr.yaw), Math.cos(yaw - tr.yaw));
      tr.aimYaw = lerp(tr.aimYaw, ly, Math.min(1, dt * 3));
      const mp = truckMount(tr, _a);
      tr.aimPitch = lerp(tr.aimPitch, -Math.atan2(_b.y - mp.y, Math.hypot(_b.x - mp.x, _b.z - mp.z)), Math.min(1, dt * 3));
      n.yaw = yaw;
    } else turnTo(n, yaw, dt, 10);
    if (n.react <= 0 && n.fireCd <= 0 && !(n.flee > 0)) {
      const rk = n.truck && n.truck.kind === 'rkt';
      if (rk) { const tr = n.truck, mp = tr.muzzle.getWorldPosition(new THREE.Vector3()); tgtPos(n.target, _b); const dd = mp.distanceTo(_b);
        const dir = _b.clone().sub(mp); dir.y += dd * dd * 1.1 / (2 * 70 * 70) * 2.2 / 1.1; truckRocket(tr, mp, dir.normalize(), false); }
      else npcFire(n, !!n.truck);
      if (--n.burst <= 0) { n.burst = rk ? 4 : n.truck ? 6 + (Math.random() * 5 | 0) : 2 + (Math.random() * 3 | 0); n.fireCd = rk ? rnd(5, 8) : n.team === 'ally' ? rnd(.6, 1.4) : rnd(1.8, 3.6); }
      else n.fireCd = rk ? .35 : 60 / (n.truck ? HEAVY.rpm : n.rpm);
    }
  } else if (n.yawGoal != null && n.walk > 0) turnTo(n, n.yawGoal, dt, 6);
  // animate
  n.phase = (n.phase || 0) + dt * n.walk * 2.2;
  const sw = n.walk > 0 ? Math.sin(n.phase) * .6 : 0;
  n.legs[0].rotation.x = sw; n.legs[1].rotation.x = -sw; if (n.rig) n.rig.apply();
  n.g.position.copy(n.pos); n.g.rotation.set(0, n.yaw, 0);
}
function allyMove(n, dt) {
  const mode = player.sqMode;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const off = [[-3.5, -3], [3.5, -3], [0, -6.5]][n.slot];
  let gx2 = player.pos.x - fz * off[0] + fx * off[1], gz2 = player.pos.z + fx * off[0] + fz * off[1];
  if (player.vehicle) { gx2 = player.pos.x + off[0]; gz2 = player.pos.z + off[1] - 4; }
  if (mode === 2) { if (!n.hold) n.hold = n.pos.clone(); gx2 = n.hold.x; gz2 = n.hold.z; } else n.hold = null;
  if (mode === 1) {
    let best = null, bd = 1e9;
    for (const e of npcs) if (e.team === 'enemy' && e.alive && e.alerted) { const d = e.pos.distanceTo(n.pos); if (d < bd) { bd = d; best = e; } }
    if (best && (bd > 28 || !n.target)) { gx2 = best.pos.x + (n.slot - 1) * 5; gz2 = best.pos.z + (n.slot - 1) * 3; }
  }
  const d = Math.hypot(gx2 - n.pos.x, gz2 - n.pos.z);
  if (n.target && mode !== 1 && d < 14) return;
  if (d > 1.5) moveNpc(n, gx2, gz2, d > 12 ? 6.5 : 4.2, dt);
}
function enemyMove(n, dt) {
  if (n.flee > 0) { // running for their lives, away from the player
    n.flee -= dt;
    const ax = n.pos.x - player.pos.x, az = n.pos.z - player.pos.z, L = Math.hypot(ax, az) || 1;
    moveNpc(n, n.pos.x + ax / L * 8 + rnd(-2, 2), n.pos.z + az / L * 8 + rnd(-2, 2), 5.8, dt);
    n.target = null;
    return;
  }
  if (!n.alerted) {
    n.wait -= dt;
    if (n.wait <= 0) {
      if (!n.goal) n.goal = new THREE.Vector3(n.home.x + rnd(-8, 8), 0, n.home.z + rnd(-8, 8));
      if (moveNpc(n, n.goal.x, n.goal.z, 1.3, dt)) { n.goal = null; n.wait = rnd(2, 6); }
    }
    return;
  }
  if (n.target) {
    n.strafe = (n.strafe || 0) - dt;
    if (n.strafe <= 0) { n.strafe = rnd(2, 4); n.goal = n.pos.clone().add(new THREE.Vector3(rnd(-5, 5), 0, rnd(-5, 5))); }
    tgtPos(n.target, _b);
    const d = n.pos.distanceTo(_b);
    if (d > 60) { moveNpc(n, _b.x, _b.z, 3.5, dt); return; }
    if (n.goal && moveNpc(n, n.goal.x, n.goal.z, 2.5, dt)) n.goal = null;
  } else if (n.last) {
    if (moveNpc(n, n.last.x, n.last.z, 3.6, dt) || n.pos.distanceTo(n.last) < 8) n.last = null;
  }
}


export { findTarget, moveNpc, turnTo, updateNpc, allyMove, enemyMove };
