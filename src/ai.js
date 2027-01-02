// src/ai.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { NIGHT, HEAVY, PI, clamp, lerp, rnd, later } from './core.js';
import { PLAY, hAt, seaY, solids } from './levels/terrain.js';
import { _v, los } from './weapons/rays.js';
import { npcs, stepGait } from './characters.js';
import { groundLift } from './levels/streets.js';
import { navStep, crowdStep } from './nav.js';
import { speak, mateSay } from './audio.js';
import { truckMount } from './vehicles/trucks.js';
import { player, ATW } from './weapons/player.js';
import { _a, _b, alertNear, npcFire, tgtPos, truckRocket } from './weapons/combat.js';
// ================= AI =================
function findTarget(n) {
  const eye = _a.set(n.pos.x, n.pos.y + 1.55, n.pos.z);
  let best = null, bd = 1e9;
  const range = (n.team === 'ally' ? (n.role === 'sniper' ? 230 : 120) : n.alerted ? 115 : 70) * (NIGHT ? n.team === 'ally' ? .8 : n.alerted ? .75 : .55 : 1) * (later.sight ?? 1); // darkness, sand and rain hides both sides, and you can creep closer
  const fwdX = Math.sin(n.yaw), fwdZ = Math.cos(n.yaw);
  const consider = (t) => {
    tgtPos(t, _b);
    const d0 = eye.distanceTo(_b), d = n.role === 'heavy' && t.truck ? d0 * .35 : n.role === 'sniper' ? Math.abs(d0 - 90) : d0; // heavy support goes for the technicals first, the sniper for the far ones
    if (d0 > range || d >= bd) return;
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
  let dx = gx2 - n.pos.x, dz = gz2 - n.pos.z, d = Math.hypot(dx, dz);
  if (d < .6) { n.walk = 0; return true; }
  const c = crowdStep(n, gx2, gz2, speed);
  if (c) { // walking with the others
    n.pos.x = clamp(c.x, -PLAY, PLAY); n.pos.z = clamp(c.z, -PLAY, PLAY);
    if (c.end) { n.walk = 0; return true; }
    n.walk = c.v > .3 ? c.v : 0; if (c.v > .3) n.yawGoal = Math.atan2(c.vx, c.vz);
    return false;
  }
  const w = d > 2 ? navStep(n, gx2, gz2, dt) : null; if (w) { dx = w.x - n.pos.x; dz = w.z - n.pos.z; d = Math.hypot(dx, dz) || 1; } // round the houses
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
// nearest piece of hard cover (a wall, HESCO, a car-sized block) near (x,z), on the side away from the threat (tx,tz)
function coverSpot(x, z, tx, tz, r, out) {
  let best = null, bd = 1e9;
  for (const s of solids) {
    if (s.y1 - s.y0 < .9) continue;
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
    if (Math.abs(cx - x) > r + 6 || Math.abs(cz - z) > r + 6) continue;
    let ux = cx - tx, uz = cz - tz; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L;
    const hw = (s.x1 - s.x0) / 2, hd = (s.z1 - s.z0) / 2, t = Math.min(hw / (Math.abs(ux) || 1e-3), hd / (Math.abs(uz) || 1e-3)) + .7;
    const px = cx + ux * t, pz = cz + uz * t, d = Math.hypot(px - x, pz - z);
    if (d < r && d < bd) { bd = d; best = s; out.set(px, 0, pz); }
  }
  return best ? out : null;
}
// who the squad is shooting at, or where the player is looking
function threatXZ(out) {
  let best = null, bd = 1e9;
  for (const e of npcs) if (e.team === 'enemy' && e.alive && e.alerted) { const d = e.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = e; } }
  if (best && bd < 160) return out.set(best.pos.x, 0, best.pos.z);
  return out.set(player.pos.x - Math.sin(player.yaw) * 60, 0, player.pos.z - Math.cos(player.yaw) * 60);
}
const _cv = new THREE.Vector3(), _th = new THREE.Vector3();
// a healthy squadmate runs to a downed comrade (or the player), crawls the last metres under fire and patches them up
function medicDuty(n, dt) {
  const pat = n.patient; if (!pat) return false;
  const isP = pat === player, ok = isP ? player.downed && player.alive : pat.downed;
  if (!ok) { n.patient = null; n.crawl = false; return false; }
  const pp = isP ? player.pos : pat.pos, d = Math.hypot(pp.x - n.pos.x, pp.z - n.pos.z);
  n.crawl = d < 7 && !!n.target;
  if (d > 2) { moveNpc(n, pp.x, pp.z, n.role === 'medic' ? (n.crawl ? 2.6 : 9.5) : n.crawl ? 1.8 : 7.5, dt); n.yawGoal = Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z); n.revT = 0; return true; }
  n.walk = 0; n.revT = (n.revT || 0) + dt; turnTo(n, Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z), dt, 6);
  if (n.revT > (n.role === 'medic' ? .9 : 1.6)) { // a quick patch-up and back on your feet
    n.revT = 0; n.patient = null; n.crawl = false;
    const med = n.role === 'medic';
    if (isP) { player.downed = false; player.bleed = 0; player.hp = med ? 60 : 35; player.hurtT = 0; speak('revived', n.name); }
    else { pat.downed = false; pat.hp = med ? 100 : 60; pat.rev = 0; pat.deadT = 0; later.feed(n.name + ' أسعف ' + pat.name); }
  }
  return true;
}
// صقر: scans with the binoculars and marks the far enemies for the squad (minimap and tactical map)
function spot(n) {
  if ((n.spotCd = (n.spotCd || 0) - .35) > 0) return; n.spotCd = 1.5;
  const eye = _a.set(n.pos.x, n.pos.y + 1.6, n.pos.z), now = performance.now(); let fresh = 0;
  for (const e of npcs) { if (e.team !== 'enemy' || !e.alive) continue; tgtPos(e, _b); const d = eye.distanceTo(_b);
    if (d > 240 || !los(eye, _b)) continue; if (!(e.spotT > now)) fresh++; e.spotT = now + 9000; }
  if (fresh >= 2 && !(n.spokeT > now)) { n.spokeT = now + 20000; later.feed(n.name + ': رصدت ' + fresh + ' أعداء — معلَّمين على الخريطة'); mateSay('spot', n); }
}
function pickMedics() {
  const hurt = [];
  if (player.downed && player.alive) hurt.push(player);
  for (const m of npcs) if (m.team === 'ally' && m.downed) hurt.push(m);
  for (const h of hurt) {
    if (npcs.some(m => m.patient === h)) continue;
    let best = null, bd = 1e9; const hp = h.pos;
    for (const m of npcs) if (m !== h && m.team === 'ally' && m.alive && !m.downed && !m.patient && !m.truck) { const d = m.pos.distanceTo(hp) * (m.role === 'medic' ? .3 : 1); if (d < bd) { bd = d; best = m; } } // the medic answers first
    if (best) { best.patient = h; if (h === player) setTimeout(() => speak('medic', best.name), 1200); }
  }
}
// enemy anti-tank gunner: about one enemy in ten carries a Carl Gustaf on his shoulder. He fires it at the player's
// vehicle (or now and then at the player on foot) from 25 to 180 m, with a shout first and a long reload after
function enemyAT(n, dt) {
  n.atCd = (n.atCd ?? rnd(3, 8)) - dt; if (n.atCd > 0 || n.target !== player || !player.alive) return false;
  const d = n.pos.distanceTo(player.pos); if (d < 25 || d > 180) return false;
  if (!player.vehicle && Math.random() > .25) { n.atCd = rnd(6, 10); return false; }
  const from = new THREE.Vector3(n.pos.x, n.pos.y + 1.5, n.pos.z), aim = tgtPos(player, new THREE.Vector3());
  aim.add(new THREE.Vector3(rnd(-1, 1), rnd(-.5, .8), rnd(-1, 1)).multiplyScalar(d / 70));
  const dir = aim.sub(from); dir.y += d * d * 1.2 / (2 * 75 * 75); dir.normalize();
  later.fireRocket(from.addScaledVector(dir, 1.2), dir, false, 75, 300, 6.5);
  for (let i = 0; i < 8; i++) later.puff(new THREE.Vector3(n.pos.x, n.pos.y + 1.4, n.pos.z).addScaledVector(dir, -1.5 - i * .9), { color: 0xd6cebf, size: rnd(1, 2), life: rnd(1.2, 2.4), grow: 3, op: .5 });
  if (player.voiceCd2 === undefined || player.voiceCd2 <= 0) { later.say(player.vehicle ? 'صاروخ مضاد للدروع على السيارة! انتبه!' : 'صاروخ! انبطح!'); player.voiceCd2 = 6; }
  n.atCd = rnd(14, 22); n.fireCd = 2.5; turnTo(n, Math.atan2(dir.x, dir.z), dt, 20);
  return true;
}
function updateNpc(n, dt) {
  if (n.para) return later.paraStep(n, dt); // still under his parachute
  if (n.at === undefined) n.at = n.team === 'enemy' && !n.truck && !n.roof && !n.inside && !n.boss && Math.random() < .1;
  if (player.voiceCd2 > 0 && n === npcs[0]) player.voiceCd2 -= dt;
  if (n.at && n.atGun === undefined && ATW.cg) { const m = ATW.cg.clone(true); m.scale.setScalar(.95); m.rotation.y = PI; m.position.set(-.2, 1.47, .05); n.g.add(m); n.atGun = m; } // the launcher rides on his right shoulder
  if (!n.alive || n.downed) {
    n.deadT += dt;
    const k = Math.min(1, n.deadT * 3);
    n.g.rotation.set(-k * PI / 2 * .98, n.yaw, 0);
    n.g.position.set(n.pos.x, n.pos.y + (n.lf || 0) + k * .15, n.pos.z);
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
  if (n.puppet) return later.net.puppet(n, dt); // moved by the network, not by the AI
  if (n.truck) {
    const t = n.truck;
    if (t.kind === 'dshk') { // on his feet in the bed, hands on the spade grips, turning with the gun
      t.turret.updateWorldMatrix(true, false); n.pos.set(0, -1.29, -.86).applyMatrix4(t.turret.matrixWorld);
      const e = t.turret.matrixWorld.elements; n.yaw = Math.atan2(e[8], e[10]);
    } else if (t.kind === 'zu') { // seated on the mount's left seat, feet on the footrest, turning with the guns
      t.turret.updateWorldMatrix(true, false); n.pos.set(-.74, -.95, -.2).applyMatrix4(t.turret.matrixWorld);
      const e = t.turret.matrixWorld.elements; n.yaw = Math.atan2(e[8], e[10]); n.seated = true;
    } else if (t.kind === 'rkt') { // on his feet in the bed beside the pod, by the elevating lever on its left
      t.turret.updateWorldMatrix(true, false); n.pos.set(-.62, -1.04, -.45).applyMatrix4(t.turret.matrixWorld);
      const e = t.turret.matrixWorld.elements; n.yaw = Math.atan2(e[8], e[10]);
    } else { n.pos.copy(truckMount(t, _v)); n.pos.y -= 1.0; }
    if (n.gun && n.gun.visible) n.gun.visible = false;
  }
  if (n.inside && n.onCar && !n.onCar.wrecked) { n.pos.set(...n.inside).applyMatrix4(n.onCar.g.matrixWorld); n.g.visible = false; }
  else if (!n.roof && !n.truck) n.pos.y = hAt(n.pos.x, n.pos.z);
  n.think -= dt; n.react -= dt; n.fireCd -= dt;
  if (n.think <= 0) {
    n.think = rnd(.25, .45);
    if (n.role === 'sniper') spot(n);
    const t = findTarget(n);
    if (t && t !== n.target && n.team === 'enemy') n.react = rnd(.7, 1.4);
    if (t && n.flee > 0) {} else if (t) { if (n.role === 'heavy' && t.truck && n.target !== t) mateSay('truck', n); n.target = t; n.alerted = true; n.last = tgtPos(t, new THREE.Vector3()); if (n.team === 'enemy') alertNear(n.pos, 30); }
    else n.target = null;
  }
  const t = n.target;
  n.walk = 0;
  if (t && (t.alive === false || t.downed)) n.target = null;
  n.cryT -= dt;
  if (n.flee > 0 && n.team === 'enemy') n.target = null;
  const med = n.team === 'ally' && medicDuty(n, dt);
  if (n.team === 'ally' && !med) allyMove(n, dt);
  else if (n.team !== 'ally' && !n.truck && !n.roof) enemyMove(n, dt);
  if (n.target && !(med && (n.revT > 0 || n.crawl))) {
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
    if (n.at && n.react <= 0 && !(n.flee > 0) && enemyAT(n, dt)) {} // an anti-tank round instead of the rifle this time
    else if (n.react <= 0 && n.fireCd <= 0 && !(n.flee > 0)) {
      const rk = n.truck && n.truck.kind === 'rkt';
      if (rk) { const tr = n.truck, mp = tr.muzzle.getWorldPosition(new THREE.Vector3()); tgtPos(n.target, _b); const dd = mp.distanceTo(_b);
        const dir = _b.clone().sub(mp); dir.y += dd * dd * 1.1 / (2 * 70 * 70) * 2.2 / 1.1; truckRocket(tr, mp, dir.normalize(), false); }
      else npcFire(n, !!n.truck);
      if (n.role === 'sniper') { n.burst = 1; n.fireCd = rnd(1.6, 2.6); }
      else if (--n.burst <= 0) { n.burst = rk ? 4 : n.role === 'heavy' ? 7 + (Math.random() * 6 | 0) : n.truck ? 6 + (Math.random() * 5 | 0) : 2 + (Math.random() * 3 | 0); n.fireCd = rk ? rnd(5, 8) : n.team === 'ally' ? (player.sqMode === 1 ? rnd(.25, .6) : rnd(.6, 1.4)) : rnd(1.8, 3.6); }
      else n.fireCd = rk ? .35 : 60 / (n.truck ? HEAVY.rpm : n.rpm);
    }
  } else if (n.yawGoal != null && n.walk > 0) turnTo(n, n.yawGoal, dt, 6);
  // animate
  stepGait(n, n.walk, dt);
  if (n.seated) { if (n.truck) { n.legs[0].rotation.x = n.legs[1].rotation.x = -1.45; if (n.rig) n.rig.apply(); } else n.seated = false; }
  // crouched behind cover between bursts, up to fire
  n.supT = (n.supT || 0) - dt;
  const inCover = n.cover && Math.hypot(n.pos.x - n.cover.x, n.pos.z - n.cover.z) < 1.1;
  n.crouch = !!(inCover && n.target && n.fireCd > .35 && !n.truck);
  n.ck = lerp(n.ck || 0, n.crouch ? 1 : 0, Math.min(1, dt * 8));
  const lf = n.roof || n.truck || n.inside ? 0 : groundLift(n.pos.x, n.pos.z); n.lf = n.lf === undefined ? lf : lerp(n.lf, lf, Math.min(1, dt * 12)); // feet on the paving, not in it
  n.g.position.copy(n.pos); n.g.position.y += n.lf - n.ck * .45;
  if (n.crawl) { n.g.rotation.set(-PI / 2 * .92, n.yaw, 0); n.g.position.y += .18; } // flat on the belly, dragging towards the wounded
  else n.g.rotation.set(0, n.yaw, 0);
}
// squad orders: 0 follow me, 1 cover me (hold cover around the player and lay down fire), 2 attack (bound forward cover to cover),
// 3 go there: run to the marked spot, spread a few metres apart, and hold it from the nearest cover
function allyMove(n, dt) {
  const mode = player.sqMode;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const off = [[-3.5, -3], [3.5, -3], [0, -6.5]][n.slot];
  let gx2 = player.pos.x - fz * off[0] + fx * off[1], gz2 = player.pos.z + fx * off[0] + fz * off[1], sp = 0;
  if (player.vehicle) { gx2 = player.pos.x + off[0]; gz2 = player.pos.z + off[1] - 4; }
  threatXZ(_th);
  n.coverT = (n.coverT || 0) - dt;
  if (mode === 1 && !player.vehicle) { // fan out 5-8 m towards the threat, each behind the nearest hard cover
    const tx = _th.x - player.pos.x, tz = _th.z - player.pos.z, L = Math.hypot(tx, tz) || 1, ux = tx / L, uz = tz / L, side = (n.slot - 1) * 5;
    gx2 = player.pos.x + ux * 5 - uz * side; gz2 = player.pos.z + uz * 5 + ux * side;
  }
  if (mode === 3 && player.sqPt && !player.vehicle) { const P = player.sqPt; gx2 = P.x + (n.slot - 1) * 3.5; gz2 = P.z + (n.slot === 2 ? -3 : 1.5); sp = Math.hypot(gx2 - n.pos.x, gz2 - n.pos.z) > 8 ? 6.4 : 0; }
  if (mode === 2) {
    let best = null, bd = 1e9;
    for (const e of npcs) if (e.team === 'enemy' && e.alive && e.alerted) { const d = e.pos.distanceTo(n.pos); if (d < bd) { bd = d; best = e; } }
    if (best && (bd > 22 || !n.target)) { const k = bd > 40 ? .55 : .3; gx2 = lerp(n.pos.x, best.pos.x, k) + (n.slot - 1) * 4; gz2 = lerp(n.pos.z, best.pos.z, k) + (n.slot - 1) * 3; sp = 6.2; }
  }
  // under fire, or ordered to cover: go for a real piece of cover near the spot, re-chosen every couple of seconds
  if ((mode === 1 || mode === 3 || n.target) && !player.vehicle) {
    if (n.coverT <= 0) { n.coverT = rnd(1.6, 2.6); const cv = n._cv || (n._cv = new THREE.Vector3()); n.cover = coverSpot(gx2, gz2, _th.x, _th.z, mode === 1 ? 9 : 7, cv) || (mode !== 2 && coverSpot(player.pos.x + (n.slot - 1) * 4, player.pos.z, _th.x, _th.z, 14, cv)) || null; }
    if (n.cover) { gx2 = n.cover.x; gz2 = n.cover.z; }
  } else n.cover = null;
  const d = Math.hypot(gx2 - n.pos.x, gz2 - n.pos.z);
  if (n.target && mode === 0 && !n.cover && d < 14) return;
  if (d > (n.cover ? .7 : 1.5)) moveNpc(n, gx2, gz2, sp || (d > 12 ? 6.5 : n.target ? 5 : 4.2), dt);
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
  // under heavy fire: break for the nearest wall or barricade on the far side from the shooter, and stay there
  if (n.target && n.supT > 0 && !n.roof) {
    tgtPos(n.target, _b);
    n.coverT = (n.coverT || 0) - dt;
    if (n.coverT <= 0) { n.coverT = rnd(1.8, 3); const cv = n._cv || (n._cv = new THREE.Vector3()); n.cover = coverSpot(n.pos.x, n.pos.z, _b.x, _b.z, 14, cv); }
    if (n.cover) { if (n.pos.distanceTo(_v.set(n.cover.x, n.pos.y, n.cover.z)) > .8) moveNpc(n, n.cover.x, n.cover.z, 5.6, dt); return; }
  } else if (n.team === 'enemy' && !(n.supT > 0)) n.cover = null;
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


export { findTarget, moveNpc, turnTo, updateNpc, allyMove, enemyMove, coverSpot, pickMedics };
