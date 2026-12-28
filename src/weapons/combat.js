// src/weapons/combat.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, HEAVY, PI, camera, clamp, flash, rnd, later } from '../core.js';
import { hAt } from '../levels/terrain.js';
import { heatTree } from '../levels/cities.js';
import { _v, castRay } from './rays.js';
import { blood, dust, explode, puff, shake, tracer, __set_shake } from '../fx.js';
import { battleAmb, cry, duckZamil, sfx, speak, squadReady, whiz } from '../audio.js';
import { npcs } from '../characters.js';
import { _q, hurtTruck } from '../vehicles/trucks.js';
import { blowDrone, shootDrones } from '../vehicles/enemy.js';
import { addPickup, curW, player, vmFlash, vmMuzzle } from './player.js';
// ================= COMBAT =================
function hurtNpc(n, dmg, byPlayer, head, from) {
  if (!n.alive || n.downed) return;
  n.hp -= dmg;
  n.alerted = true;
  if (from) n.last = from.clone ? from.clone() : from;
  if (n.cryT <= 0 || n.hp <= 0) { cry(camera.position.distanceTo(n.pos), n.team === 'ally' ? .8 : 1, n.hp <= 0, n.team === 'ally'); n.cryT = rnd(.8, 1.6); }
  if (n.team === 'enemy' && n.hp > 0 && n.hp < n.mhp * .35 && !n.fled && !n.roof && !n.truck && Math.random() < .55) startFlee(n);
  if (n.hp <= 0) {
    if (n.team === 'ally') { n.downed = true; n.hp = 0; n.deadT = 0; later.feed(n.name + ' أُصيب! اقترب منه لإسعافه'); speak('down', n.name, 1.2); return; }
    n.alive = false; n.deadT = 0;
    if (n.team === 'enemy' && !n.truck) { const r = Math.random(); if (r < .3) addPickup(Math.random() < .55 ? 'med' : 'gren', n.pos.x + .8, n.pos.z, n.roof ? n.pos.y : undefined); }
    if (byPlayer) { player.kills++; later.feed((head ? 'طلقة رأس: ' : 'قتلت ') + n.name); }
    if (n.boss) { later.feed('سقط قائد المرتزقة!'); later.say('سقط القائد! الله أكبر'); }
    if (n.truck) { const t = n.truck; t.gunner = null; n.truck = null; if (!t.wrecked) { t.team = 'free'; later.feed('سيارة رشاش صارت فاضية، استولِ عليها!'); } n.pos.x += 1.5; n.pos.y = hAt(n.pos.x, n.pos.z); }
    later.checkWin();
  }
}
function startFlee(n) {
  n.fled = true; n.flee = rnd(7, 11); n.target = null;
  if (player.fleeCd <= 0 && n.pos.distanceTo(player.pos) < 130) { player.fleeCd = 22; setTimeout(() => { speak('flee'); }, 400); }
}
// ---- compass strip along the bottom edge (bearing: north = -Z on the real map) ----
const CMP_PX = 4; // pixels per degree
{ const S = $('cmpS'), N = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }; let h = '';
  for (let d = -360; d <= 720; d += 5) { const a = ((d % 360) + 360) % 360, x = (d + 360) * CMP_PX;
    h += `<b class="${a % 15 === 0 ? 'L' : ''}" style="left:${x}px"></b>`;
    if (N[a] !== undefined) h += `<span class="c" style="left:${x}px">${N[a]}</span>`; else if (a % 15 === 0) h += `<span style="left:${x}px">${a}</span>`; }
  S.innerHTML = h; }
let cmpLast = 1e9;
function updateCompass() {
  const deg = ((-camera.rotation.y * 180 / PI) % 360 + 360) % 360;
  if (Math.abs(deg - cmpLast) < .2) return; cmpLast = deg;
  const w = $('cmp').clientWidth; $('cmpS').style.transform = `translateX(${(w / 2 - (deg + 360) * CMP_PX).toFixed(1)}px)`;
}
function hurtPlayer(d, from) {
  duckZamil(); battleAmb(true);
  if (!player.alive) return;
  const v = player.vehicle;
  if (v && from && v.kind !== 'rkt' && !v.wrecked) { // bullets from the front ring off the steel plate
    const fa = v.yaw + v.aimYaw, dx = from.x - v.pos.x, dz = from.z - v.pos.z, L = Math.hypot(dx, dz) || 1;
    if ((Math.sin(fa) * dx + Math.cos(fa) * dz) / L > .55 && Math.random() < .75) { sfx('hit', 0, .5); puff(_v.copy(camera.position).add(new THREE.Vector3(Math.sin(fa) * .9 + rnd(-.3, .3), rnd(-.25, .1), Math.cos(fa) * .9)), { color: 0xffd08a, size: .22, life: .08, add: true }); return; }
  }
  if (v && !v.wrecked && Math.random() < .5) { hurtTruck(v, d * 3, false); return; }
  player.hp -= d; player.hurtT = 0;
  $('hurt').style.opacity = clamp(.35 + d / 30, 0, 1);
  if (player.hp <= 0) { player.hp = 0; player.alive = false; setTimeout(() => later.endGame(false), 1400); }
}
function npcHitChance(n, tgt, d) {
  let c = (n.team === 'ally' ? clamp(.55 - d * .004, .12, .55) : clamp(.36 - d * .0045, .015, .36)) * n.acc;
  const moving = tgt === player ? (Math.hypot(player.vel.x, player.vel.z) > 3 || (player.vehicle && Math.abs(player.vehicle.speed) > 3)) : tgt.walk > 0;
  if (moving) c *= .65;
  if (tgt === player && player.vehicle) c *= .8;
  return c;
}
function tgtPos(t, out) {
  if (t === player) return out.set(player.pos.x, player.pos.y + (player.vehicle ? 2.6 : 1.3), player.pos.z);
  return out.set(t.pos.x, t.pos.y + 1.25, t.pos.z);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function npcFire(n, heavy) {
  const t = n.target;
  const mp = heavy ? n.truck.muzzle.getWorldPosition(_a) : n.muzzle.getWorldPosition(_a);
  tgtPos(t, _b);
  const d = mp.distanceTo(_b);
  const hit = Math.random() < npcHitChance(n, t, d) * (heavy ? 1.1 : 1);
  const end = _d.copy(_b);
  if (!hit) { end.add(new THREE.Vector3(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).multiplyScalar(1 + d * .03)); if (t === player && d > 12 && Math.random() < .35) setTimeout(whiz, Math.min(400, d * 1.2)); }
  tracer(mp, end, heavy ? .08 : .03, heavy ? 0xff3010 : 0xffd27a);
  if (heavy && n.truck.kind === 'zu' && !hit) explode(end.clone().setY(Math.max(end.y, hAt(end.x, end.z))), 2, 0, false, false);
  puff(mp, { color: 0xffb050, size: heavy ? .7 : .35, life: .05, add: true });
  sfx('gun', camera.position.distanceTo(mp), heavy ? .9 : .6, heavy ? HEAVY.snd : [1200, .1, .8]);
  if (hit) {
    const dmg = heavy ? 12 : n.dmg;
    if (t === player) hurtPlayer(dmg, mp);
    else { hurtNpc(t, dmg * (n.team === 'ally' ? 1 : 1.2), false, false, n.pos); blood(end); }
  } else if (Math.random() < .5) dust(end.setY(Math.max(end.y, hAt(end.x, end.z))));
  if (n.team === 'enemy') alertNear(n.pos, 30);
}
function alertNear(p, r) { for (const n of npcs) if (n.team === 'enemy' && n.alive && !n.alerted && n.pos.distanceTo(p) < r) { n.alerted = true; n.react = rnd(.8, 1.6); n.last = player.pos.clone().add(new THREE.Vector3(rnd(-15, 15), 0, rnd(-15, 15))); } }

function eyePos(out) { return out.copy(camera.position); }
function camDir(out) { return camera.getWorldDirection(out); }
const breath = { p: 0, y: 0, air: 1, hold: false, tired: 0, rt: 0 };
let crossHitT = 0;
function playerFire() {
  if (player.drone) { const d = player.drone; blowDrone(d); return; }
  duckZamil(); battleAmb(true);
  const w = curW(), def = w.def;
  if (player.reloading > 0 || player.fireCd > 0) return;
  if (w.mag <= 0) { sfx('click'); if (w.res > 0) startReload(); player.fireCd = .25; return; }
  w.mag--; player.fireCd = 60 / def.rpm; player.shots++;
  const o = eyePos(_a.clone()), base = camDir(new THREE.Vector3());
  const moving = Math.hypot(player.vel.x, player.vel.z) > 1;
  const sp = def.spread * (player.ads ? (def.zoom > 3 ? .05 : .45) : 1) * (moving ? 1.6 : 1) * (player.onGround ? 1 : 2);
  const mzw = vmMuzzle.getWorldPosition(new THREE.Vector3());
  const now = performance.now() / 1000;
  if (now - player.lastShot > 14 && player.voiceCd <= 0 && npcs.some(n => n.team === 'enemy' && n.alive && n.pos.distanceTo(player.pos) < 160)) { speak('attack'); squadReady(); player.voiceCd = 8; }
  player.lastShot = now;
  if (def.guided) {
    const p = later.fireRocket(o.clone().addScaledVector(base, .8), base.clone(), true, 62, def.dmg, 8);
    p.guided = true; p.tgt = later.lockT > .6 ? later.lockTgt : null; p.grav = 0; p.life = 14;
    if (p.tgt) later.feed('الصاروخ مقفل على الهدف الحراري');
  } else if (def.rocket) {
    later.fireRocket(o.clone().addScaledVector(base, .8), base.clone(), true, 75);
  } else {
    let anyHit = false;
    for (let p = 0; p < (def.pellets || 1); p++) {
      const d = base.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(sp)).normalize();
      const h = castRay(o, d, def.range, 'ally');
      const hp = o.clone().addScaledVector(d, h.t);
      if (p < 2) tracer(mzw, hp, .025);
      if (shootDrones(o, d, Math.min(h.t, def.range), true)) { anyHit = true; continue; }
      if (h.kind === 'npc') { hurtNpc(h.obj, def.dmg * (h.head ? 2.6 : 1) * (h.obj.kind === 'merc' && !h.head ? .9 : 1), true, h.head, player.pos); blood(hp); anyHit = true; }
      else if (h.kind === 'truck') { hurtTruck(h.obj, def.truck || def.dmg * (def.kind === 'pkm' ? .45 : .3), true); puff(hp, { color: 0xffe0a0, size: .3, life: .08, add: true }); }
      else if (h.kind === 'tree') { heatTree(h.obj, def.dmg); puff(hp, { color: 0x5c6a32, size: .4, life: .4, grow: 1.5, op: .9, vel: new THREE.Vector3(0, -1, 0) }); }
      else if (h.t < def.range) dust(hp, def.zoom > 3);
    }
    if (anyHit) { player.hits++; crossHitT = .12; sfx('hit'); }
  }
  vmFlash.visible = true; vmFlash.material.rotation = rnd(0, 6); flashT = .04;
  flash.position.copy(camera.position); flash.intensity = 6; flash.distance = 10;
  recoil += def.kind === 'amr' ? .16 : def.kind === 'sn' ? .09 : def.rocket ? .12 : def.kind === 'sg' ? .08 : .028;
  player.pitch += (def.kind === 'amr' ? .045 : def.kind === 'sn' ? .02 : def.kind === 'sg' ? .025 : .006) * (player.ads ? .6 : 1);
  if (def.kind === 'amr') __set_shake(Math.max(shake, .25));
  player.yaw += rnd(-.003, .003);
  sfx('gun', 0, .85, def.snd);
  alertNear(player.pos, 80);
}
let recoil = 0, flashT = 0;
function startReload() {
  const w = curW();
  if (player.reloading > 0 || w.mag >= w.def.mag || w.res <= 0) return;
  player.reloading = w.def.reload; player.ads = false; sfx('click');
}

function heavyFire(t, byPlayer) {
  const mp = t.muzzle.getWorldPosition(new THREE.Vector3());
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(t.gun.getWorldQuaternion(_q));
  if (byPlayer) camDir(d);
  if (t.kind === 'rkt') return truckRocket(t, mp, d, byPlayer);
  d.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(HEAVY.spread)).normalize();
  const o = byPlayer ? camera.position.clone() : mp.clone();
  const h = castRay(o, d, HEAVY.range, byPlayer ? 'ally' : 'enemy');
  const hp = o.clone().addScaledVector(d, h.t);
  if (byPlayer) shootDrones(o, d, Math.min(h.t, HEAVY.range), true);
  const zu = t.kind === 'zu';
  // glowing red tracer; the 23 mm leaves a thick burning streak and a second faint glow around it
  tracer(mp, hp, zu ? .16 : .08, 0xff3010, zu ? .12 : .08); if (zu) tracer(mp, hp, .4, 0x801008, .1);
  puff(mp, { color: 0xff6a20, size: zu ? 1.8 : 1.0, life: .06, add: true });
  if (zu) {
    // high-explosive round: bursts on impact, blows up vehicles in a few hits (not right next to the firing truck)
    if (hp.distanceTo(t.pos) > 6) explode(hp, 2.6, 55, byPlayer, false);
    if (h.kind === 'truck') hurtTruck(h.obj, 150, byPlayer);
    puff(hp, { color: 0xff7a20, size: 2.2, life: .18, grow: 1.5, add: true });
    sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.3, [420, .32, 1.7]);
    if (byPlayer) { __set_shake(Math.max(shake, .3)); alertNear(t.pos, 200); player.shots++; }
    return;
  }
  if (h.kind === 'npc') { hurtNpc(h.obj, HEAVY.dmg * (h.head ? 2 : 1), byPlayer, h.head, t.pos); blood(hp); if (byPlayer) { crossHitT = .12; player.hits++; } }
  else if (h.kind === 'truck') { hurtTruck(h.obj, 48, byPlayer); puff(hp, { color: 0xffe0a0, size: .5, life: .08, add: true }); }
  else if (h.kind === 'tree') { heatTree(h.obj, HEAVY.dmg); puff(hp, { color: 0x5c6a32, size: .6, life: .4, grow: 1.5, op: .9 }); }
  else dust(hp, true);
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1, HEAVY.snd);
  if (byPlayer) { __set_shake(Math.max(shake, .12)); alertNear(t.pos, 140); player.shots++; }
}

// rocket technical: one rocket from the pod (a small scatter; salvos come from repeated shots)
function truckRocket(t, mp, d, byPlayer) {
  t.tube = ((t.tube || 0) + 1) % 12;
  mp.add(new THREE.Vector3(-.3 + (t.tube % 4) * .2, -.2 + (t.tube / 4 | 0) * .2, 0).applyQuaternion(t.gun.getWorldQuaternion(_q)));
  d = d.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)).multiplyScalar(byPlayer ? .012 : .035)).normalize();
  const pr = later.fireRocket(mp, d, byPlayer, 70, 170, 5.5); pr.owner = t; pr.grav = 2.2;
  for (let i = 0; i < 5; i++) puff(_v.copy(mp).addScaledVector(d, -1.2 - i * .4), { color: 0xcfc4b2, size: rnd(.8, 1.5), life: rnd(.8, 1.6), grow: 2, op: .5 });
  puff(mp, { color: 0xffa040, size: 1.2, life: .1, add: true });
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.1, [560, .3, 1]);
  if (byPlayer) { __set_shake(Math.max(shake, .15)); alertNear(t.pos, 200); player.shots++; }
}
export function __set_crossHitT(v) { return (crossHitT = v); }
export function __set_recoil(v) { return (recoil = v); }
export function __set_flashT(v) { return (flashT = v); }

export { hurtNpc, startFlee, CMP_PX, cmpLast, updateCompass, hurtPlayer, npcHitChance, tgtPos, _a, _b, _d, npcFire, alertNear, eyePos, camDir, breath, crossHitT, playerFire, recoil, flashT, startReload, heavyFire, truckRocket };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  _a: { get: () => _a, enumerable: true },
  _b: { get: () => _b, enumerable: true },
  _d: { get: () => _d, enumerable: true },
  camDir: { get: () => camDir, enumerable: true },
  crossHitT: { get: () => crossHitT, enumerable: true },
  __set_crossHitT: { value: __set_crossHitT },
  eyePos: { get: () => eyePos, enumerable: true },
  hurtNpc: { get: () => hurtNpc, enumerable: true },
  hurtPlayer: { get: () => hurtPlayer, enumerable: true },
  startFlee: { get: () => startFlee, enumerable: true },
  tgtPos: { get: () => tgtPos, enumerable: true },
});
