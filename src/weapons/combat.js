// src/weapons/combat.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, HEAVY, PI, camera, clamp, flash, rnd, later, SET, FOES, LV } from '../core.js';
import { hAt } from '../levels/terrain.js';
import { heatTree } from '../levels/cities.js';
import { _v, castRay, blockedShot } from './rays.js';
import { arcTracer, blood, dust, explode, muzzleSmoke, puff, shake, sup, tracer, __set_shake } from '../fx.js';
import { battleAmb, crack, cry, duckZamil, sfx, speak, squadReady, whiz, reloadSnd, playSample } from '../audio.js';
import { npcs } from '../characters.js';
import { _q, hurtTruck } from '../vehicles/trucks.js';
import { blowDrone, shootDrones } from '../vehicles/enemy.js';
import { addPickup, curW, player, vmFlash, vmMuzzle } from './player.js';
const _ft = new THREE.Vector3();
// ================= COMBAT =================
function hurtNpc(n, dmg, byPlayer, head, from) {
  if (!n.alive || n.downed || n.onCar?.tank && !n.onCar.wrecked) return; // behind the armour
  if (later.net.on && later.net.hurt(n, dmg, byPlayer, head, from)) return; // another player's body, or a co-op enemy run by the host
  if (n.team === 'ally' && n.vest && !head) dmg *= .6; // the plates stop much of it
  n.hp -= dmg;
  n.alerted = true;
  if (from) n.last = from.clone ? from.clone() : from;
  if (n.cryT <= 0 || n.hp <= 0) { cry(camera.position.distanceTo(n.pos), n.team === 'ally' ? .8 : 1, n.hp <= 0, n.team === 'ally'); n.cryT = rnd(.8, 1.6); }
  if (n.team === 'enemy' && n.hp > 0 && n.hp < n.mhp * .35 && !n.fled && !n.roof && !n.truck && Math.random() < .55) startFlee(n);
  if (n.hp <= 0) {
    if (n.team === 'ally') { n.downed = true; n.hp = 0; n.deadT = 0; later.feed(n.name + ' أُصيب! اقترب منه لإسعافه'); speak('down', n.name, 1.2); return; }
    n.alive = false; n.deadT = 0;
    if (n.team === 'enemy' && !n.truck) { const r = Math.random(); if (r < .3) addPickup(Math.random() < .55 ? 'med' : 'gren', n.pos.x + .8, n.pos.z, n.roof ? n.pos.y : undefined);
      // the fallen man's weapon stays on the ground: mostly a Kalashnikov, now and then a PKM or an RPG
      if (Math.random() < .5) { const q = Math.random(); addPickup('wpn', n.pos.x - .6, n.pos.z + .4, n.roof ? n.pos.y : undefined, q < .16 ? 'pk' : q < .26 ? 'rpg' : 'ak'); } }
    if (byPlayer) { player.kills++; later.feed((head ? 'طلقة رأس: ' : 'قتلت ') + n.name); }
    if (n.boss) { later.feed('سقط ' + FOES[LV.foe || 'ghuzat'].boss + '!'); later.say('سقط القائد! الله أكبر'); }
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
  $('cmpD').textContent = String(Math.round(deg) % 360).padStart(3, '0') + '°';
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
  if (player.downed) return; // no countdown while down: hits do not finish you
  d *= { std: .7, real: 1, hard: 1.4 }[SET.mode] || 1; // difficulty mode
  d *= player.armorK || 1; // the vest from the store
  player.hp -= d; player.hurtT = 0; sup.v = Math.min(1, sup.v + .35);
  $('hurt').style.opacity = clamp(.35 + d / 30, 0, 1);
  if (player.hp <= 0) {
    // like Squad: a fatal hit puts you down bleeding while a squadmate can still reach you; otherwise it is over
    if (!v && !later.net.on && later.npcs.some(n => n.team === 'ally' && n.alive && !n.downed)) {
      player.hp = 1; player.downed = true; player.bleed = 18; player.stance = 0; player.ads = false;
      later.say(player.med > 0 ? 'أُصبت! تقدر ترمي وأنت على الأرض — اضغط الإسعاف لتنهض' : 'أُصبت! ارمِ من الأرض حتى يصل المسعف'); speak('down', 'أنت', 1); return;
    }
    playerDies();
  }
}
function playerDies() { if (later.net.on) return later.net.died(); player.hp = 0; player.alive = false; player.downed = false; setTimeout(() => later.endGame(false), 1400); }
function npcHitChance(n, tgt, d) {
  let c = (n.team === 'ally' ? clamp(.55 - d * .004, .12, .55) : clamp(.36 - d * .0045, .015, .36)) * n.acc;
  const moving = tgt === player ? (Math.hypot(player.vel.x, player.vel.z) > 3 || (player.vehicle && Math.abs(player.vehicle.speed) > 3)) : tgt.walk > 0;
  if (moving) c *= .65;
  if (tgt === player && player.vehicle) c *= player.seat === 'drive' ? .6 : .8;
  if (tgt === player && !player.vehicle) c *= [1, .75, .5][player.stance || 0];
  if (tgt === player) c *= { std: .85, real: 1, hard: 1.2 }[SET.mode] || 1;
  return c;
}
function tgtPos(t, out) {
  if (t === player) return out.set(player.pos.x, player.pos.y + (player.vehicle ? (player.seat === 'drive' ? 1.75 : 2.6) : [1.3, .85, .3][player.stance || 0]), player.pos.z);
  return out.set(t.pos.x, t.pos.y + (t.crouch ? .8 : 1.25), t.pos.z);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const NPC_SND = Object.assign([1200, .1, .8], { w: 'npc' }), ZU_SND = Object.assign([420, .32, 1.7], { w: 'zu' }), MRL_SND = Object.assign([560, .3, 1], { w: 'mrl' });
function npcFire(n, heavy) {
  const t = n.target;
  const mp = heavy ? n.truck.muzzle.getWorldPosition(_a) : n.muzzle.getWorldPosition(_a);
  tgtPos(t, _b);
  const d = mp.distanceTo(_b);
  let hit = Math.random() < npcHitChance(n, t, d) * (heavy ? 1.1 : 1);
  const end = _d.copy(_b);
  // the round has to get there: a wall, a barricade or a crest in between takes it instead
  const bt = blockedShot(mp, _b);
  if (bt < Infinity) { hit = false; end.copy(mp).addScaledVector(_v.subVectors(_b, mp).normalize(), bt); }
  if (t !== player) t.supT = 3; // whoever is shot at feels it
  if (!hit && bt < Infinity) { dust(end.clone()); if (t === player && d > 6) setTimeout(() => { crack(d, heavy); sup.v = Math.min(1, sup.v + .08); }, Math.min(450, d * 1.1)); }
  else if (!hit) { end.add(new THREE.Vector3(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).multiplyScalar(1 + d * .03));
    // the round reaches you before its report does: crack + whine and the suppression land together, at the bullet's arrival
    if (t === player && d > 6 && (Math.random() < .75 || heavy)) setTimeout(() => { crack(d, heavy); sup.v = Math.min(1, sup.v + (heavy ? .3 : .14)); }, Math.min(450, d * 1.1)); }
  if (heavy) arcTracer(arcPts(mp, end, BAL.heavy[0]), BAL.heavy[0] * .6, .07); else tracer(mp, end, .04, 0xff8a34);
  if (heavy) muzzleSmoke(mp, _v.subVectors(end, mp).normalize().clone(), true);
  if (heavy && n.truck.kind === 'zu' && !hit) explode(end.clone().setY(Math.max(end.y, hAt(end.x, end.z))), 2, 0, false, false);
  puff(mp, { color: 0xffb050, size: heavy ? .7 : .35, life: .05, add: true });
  sfx('gun', camera.position.distanceTo(mp), heavy ? .9 : .6, heavy ? HEAVY.snd : NPC_SND);
  if (hit) {
    const dmg = heavy ? 12 : n.dmg;
    if (t === player) hurtPlayer(dmg, mp);
    else { hurtNpc(t, dmg * (n.team === 'ally' ? 1 : 1.2), false, false, n.pos); if (t.onCar?.tank) puff(end, { color: 0xffe0a0, size: .35, life: .08, add: true }); else blood(end); if (n.role === 'heavy' && t.truck) hurtTruck(t.truck, 16); } // رعد cripples the technicals
  } else if (Math.random() < .5) dust(end.setY(Math.max(end.y, hAt(end.x, end.z))));
  if (n.team === 'enemy') alertNear(n.pos, 30);
  if (later.net.on) later.net.efire(n, mp, end, heavy);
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
  const sp = def.spread * (player.ads ? (def.zoom > 3 ? .05 : .45) : 1) * (moving ? 1.6 : 1) * (player.onGround ? 1 : 2) * (player.downed ? .8 : [1, .75, .55][player.stance || 0]) * (1 + sup.v * .8);
  const mzw = vmMuzzle.getWorldPosition(new THREE.Vector3());
  const now = performance.now() / 1000;
  if (now - player.lastShot > 14 && player.voiceCd <= 0 && npcs.some(n => n.team === 'enemy' && n.alive && n.pos.distanceTo(player.pos) < 160)) { speak('attack'); squadReady(); player.voiceCd = 8; }
  player.lastShot = now;
  if (def.guided) {
    later.samFire(o.clone().addScaledVector(base, .9), base.clone(), !def.air);
  } else if (def.rocket) {
    later.fireRocket(o.clone().addScaledVector(base, .8), base.clone(), true, 75, def.kind === 'cg' ? def.dmg : undefined, undefined, mzw);
    backBlast(o, base);
    puff(mzw, { color: 0xffc070, size: .9, life: .09, grow: .6, add: true }); // the charge kicks the round out of the tube
    for (let i = 0; i < 6; i++) puff(mzw, { color: 0xd6cfc2, size: rnd(.12, .22), life: rnd(.3, .5), grow: 2, op: .3, vel: new THREE.Vector3(-base.z * (i % 2 ? 2 : -2), rnd(-.3, .3), base.x * (i % 2 ? 2 : -2)) }); // thrown to the sides, so the round stays in sight
  } else {
    let anyHit = false;
    for (let p = 0; p < (def.pellets || 1); p++) {
      const d = base.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(sp)).normalize();
      const pts = [], h = ballistic(o, d, def.kind, def.range, 'ally', pts);
      const hp = h.p;
      // every third rifle round is a tracer, every sniper round; the tracer flies the real curved path from the muzzle
      const tr = def.kind !== 'sg'; // every round a burning tracer
      if (p === 0 && later.net.on) later.net.fire(mzw, hp, def.snd);
      if (tr && p === 0) { pts[0] = mzw.clone(); arcTracer(pts, (BAL[def.kind] || BAL.ak)[0] * .34, def.kind === 'amr' ? .13 : .1); }
      else if (p < 2) tracer(mzw, hp, .02);
      if (shootDrones(o, d, Math.min(h.t, def.range), true)) { anyHit = true; continue; }
      if (later.shootAir(o, d, Math.min(h.t, def.range), def.dmg)) { anyHit = true; continue; }
      if (h.kind === 'npc') { hurtNpc(h.obj, def.dmg * (h.head ? 2.6 : 1) * (h.obj.kind === 'merc' && !h.head ? .9 : 1), true, h.head, player.pos); blood(hp); anyHit = true; }
      else if (h.kind === 'truck') { // the fuel tank, low under the rear of the body, catches fire far sooner than the sheet metal around it
        const lp = h.obj.g.worldToLocal(_ft.copy(hp)), tank = lp.z < -.5 && lp.z > -2.2 && lp.y < 1.05 && lp.y > .2, k = tank ? 3.5 : 1;
        if (h.obj.tank) sfx('hit', h.t, .4); hurtTruck(h.obj, h.obj.tank ? def.truck ? 112 : 12 : (def.truck || def.dmg * (def.kind === 'pkm' ? .45 : .3)) * k, true); puff(hp, { color: tank ? 0xff9a3a : 0xffe0a0, size: tank ? .5 : .3, life: tank ? .2 : .08, add: true }); }
      else if (h.kind === 'tree') { heatTree(h.obj, def.dmg); puff(hp, { color: 0x5c6a32, size: .4, life: .4, grow: 1.5, op: .9, vel: new THREE.Vector3(0, -1, 0) }); }
      else if (h.kind === 'ship') { later.shipShot(h.obj, hp, def.kind); anyHit = true; }
      else if (h.kind !== 'none') { if (!(h.kind === 'wall' && later.roomShot(hp, d, def.dmg))) dust(hp, def.zoom > 3); }
    }
    if (anyHit) { player.hits++; crossHitT = .12; sfx('hit'); }
  }
  if (def.kind === 'sg') { later.racked(); playSample('sgk', .5, rnd(.97, 1.03), 18000, .3); } // pump the next shell in
  // no flame at the muzzle: only the burning round is seen leaving
  flash.position.copy(camera.position); flash.intensity = 6; flash.distance = 10;
  // kick by weapon: [view-model recoil, muzzle climb, camera shake]; steadier crouched and prone
  const K = KICK[def.kind] || (def.rocket ? [.12, .012, .3] : KICK.ak), st = [1, .8, .55][player.stance || 0];
  recoil += K[0] * st; player.pitch += K[1] * st * (player.ads ? .65 : 1); __set_shake(Math.max(shake, K[2] * st));
  player.yaw += rnd(-1, 1) * K[1] * .4 * st;
  sfx('gun', 0, .85, def.snd);
  alertNear(player.pos, 80);
}
let recoil = 0, flashT = 0;
const KICK = { sam: [.05, .02, .7], pst: [.055, .018, .16], ak: [.036, .013, .3], m4: [.028, .009, .24], pkm: [.032, .011, .34], sg: [.09, .03, .5], sn: [.1, .032, .55], amr: [.17, .06, .9] };
// ---- ballistics: rounds fly at their muzzle speed and drop under gravity; sights are zeroed, so a round crosses the aim line at the zero range ----
const GRAV = 9.8 * 1.5, BAL = { ak: [715, 100], m4: [910, 100], pkm: [825, 150], sg: [400, 30], sn: [830, 200], amr: [850, 300], heavy: [840, 150] };
const _bp = new THREE.Vector3(), _bv = new THREE.Vector3(), _bd = new THREE.Vector3();
// rounds cracking past within a few metres pin enemies down: they break for the nearest cover
function suppress(o, d, len) {
  for (const n of npcs) {
    if (n.team !== 'enemy' || !n.alive) continue;
    const px = n.pos.x - o.x, py = n.pos.y + 1 - o.y, pz = n.pos.z - o.z, t = px * d.x + py * d.y + pz * d.z;
    if (t < 0 || t > len) continue;
    if ((px - d.x * t) ** 2 + (py - d.y * t) ** 2 + (pz - d.z * t) ** 2 < 9) n.supT = 3;
  }
}
function ballistic(o, d, kind, range, team, pts) {
  const [v, Z] = BAL[kind] || BAL.ak;
  _bv.copy(d); _bv.y += GRAV * Z / (2 * v * v); _bv.normalize().multiplyScalar(v);
  _bp.copy(o); if (pts) pts.push(o.clone());
  let flown = 0; const dt = .05;
  while (flown < range) {
    const len = Math.min(_bv.length() * dt, range - flown);
    _bd.copy(_bv).normalize();
    const h = castRay(_bp, _bd, len, team);
    if (team === 'ally') suppress(_bp, _bd, Math.min(len, h.t));
    if (h.t < len - 1e-4) { h.p = _bp.clone().addScaledVector(_bd, h.t); h.dist = flown + h.t; if (pts) pts.push(h.p.clone()); return h; }
    _bp.addScaledVector(_bd, len); flown += len; _bv.y -= GRAV * dt; if (pts) pts.push(_bp.clone());
  }
  return { t: range, kind: 'none', p: _bp.clone(), dist: range };
}
// points along the drop curve between two points (for tracers of rounds whose hit was decided another way)
function arcPts(a, b, v) {
  const L = a.distanceTo(b), tf = L / v, n = Math.max(2, Math.ceil(L / 25)), out = [];
  for (let i = 0; i <= n; i++) { const k = i / n, q = a.clone().lerp(b, k); q.y += GRAV * tf * tf * .5 * k * (1 - k); out.push(q); }
  return out;
}
function startReload() {
  const w = curW();
  if (player.reloading > 0 || w.mag >= w.def.mag || w.res <= 0) return;
  player.reloading = player.rlT = w.def.reload * (player.loadK || 1); player.ads = false; player.rlS = reloadSnd(w.def.kind, player.rlT); if (!player.rlS) sfx('click');
}

function heavyFire(t, byPlayer) {
  const mp = t.muzzle.getWorldPosition(new THREE.Vector3());
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(t.gun.getWorldQuaternion(_q));
  if (byPlayer) camDir(d);
  if (t.kind === 'rkt') return truckRocket(t, mp, d, byPlayer);
  d.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(HEAVY.spread)).normalize();
  const o = byPlayer ? camera.position.clone() : mp.clone(), pts = [];
  const far = LV.navy && byPlayer ? 720 : HEAVY.range; // the heavy guns reach the ships
  const h = ballistic(o, d, 'heavy', far, byPlayer ? 'ally' : 'enemy', pts);
  const hp = h.p;
  if (byPlayer) { shootDrones(o, d, Math.min(h.dist, far), true); later.shootAir(o, d, Math.min(h.dist, far), HEAVY.dmg * 2.2); if (h.kind === 'ship') { later.shipShot(h.obj, hp, t.kind === 'zu' ? 'zu' : 'heavy'); crossHitT = .12; player.hits++; } }
  const zu = t.kind === 'zu';
  // glowing red tracer; the 23 mm leaves a thick burning streak and a second faint glow around it
  pts[0] = mp.clone(); arcTracer(pts, BAL.heavy[0] * .6, zu ? .14 : .08);
  if (!byPlayer) puff(mp, { color: 0xff6a20, size: zu ? 1.8 : 1.0, life: .06, add: true });
  muzzleSmoke(mp, d, true);
  const into = h.kind === 'wall' && later.roomShot(hp, d, zu ? Infinity : HEAVY.dmg);
  if (zu) {
    // high-explosive round: bursts on impact, blows up vehicles in a few hits (not right next to the firing truck)
    if (hp.distanceTo(t.pos) > 6) explode(hp, 2.6, 55, byPlayer, false);
    if (h.kind === 'truck') hurtTruck(h.obj, h.obj.tank ? 104 : 150, byPlayer);
    puff(hp, { color: 0xff7a20, size: 2.2, life: .18, grow: 1.5, add: true });
    sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.3, ZU_SND);
    if (byPlayer) { __set_shake(Math.max(shake, .55)); player.pitch += .006; alertNear(t.pos, 200); player.shots++; }
    return;
  }
  if (h.kind === 'npc') { hurtNpc(h.obj, HEAVY.dmg * (h.head ? 2 : 1), byPlayer, h.head, t.pos); blood(hp); if (byPlayer) { crossHitT = .12; player.hits++; } }
  else if (h.kind === 'truck') { hurtTruck(h.obj, 48, byPlayer); puff(hp, { color: 0xffe0a0, size: .5, life: .08, add: true }); }
  else if (h.kind === 'tree') { heatTree(h.obj, HEAVY.dmg); puff(hp, { color: 0x5c6a32, size: .6, life: .4, grow: 1.5, op: .9 }); }
  else if (h.kind !== 'none' && !into) dust(hp, true);
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1, HEAVY.snd);
  if (byPlayer) { __set_shake(Math.max(shake, .42)); player.pitch += .0035; player.yaw += rnd(-.002, .002); alertNear(t.pos, 140); player.shots++; }
}

// Carl Gustaf back-blast: a cone of flame and grey-white smoke thrown out of the venturi behind the gunner, dust kicked
// up off the ground, and a warning shout if one of the squad stands in the danger area behind (about 30 m, 60 degrees)
function backBlast(o, d) {
  const back = d.clone().setY(0).normalize().negate(), side = new THREE.Vector3(-back.z, 0, back.x);
  const v0 = new THREE.Vector3(o.x, o.y - .1, o.z).addScaledVector(back, .9).addScaledVector(side, -.25);
  for (let i = 0; i < 5; i++) puff(_v.copy(v0).addScaledVector(back, i * .6), { color: 0xffb050, size: 1.1 + i * .3, life: .12 + i * .02, add: true });
  for (let i = 0; i < 16; i++) { const s = rnd(1, 9), w = rnd(-.45, .45) * s;
    puff(_v.copy(v0).addScaledVector(back, s).addScaledVector(side, w).setY(v0.y + rnd(-.5, .6)), { color: i % 3 ? 0xd9d2c4 : 0xbfb5a2, size: rnd(1, 2.2), life: rnd(1.4, 3), grow: 3, op: .55,
      vel: back.clone().multiplyScalar(rnd(2, 6)).add(new THREE.Vector3(rnd(-1, 1), rnd(.3, 1.4), rnd(-1, 1))), delay: s * .015 }); }
  const g0 = hAt(v0.x, v0.z);
  for (let i = 0; i < 10; i++) { const s = rnd(2, 12); puff(_v.copy(v0).addScaledVector(back, s).addScaledVector(side, rnd(-.4, .4) * s).setY(g0 + .3), { color: 0xb59a72, size: rnd(1.5, 3), life: rnd(2, 3.5), grow: 2.5, op: .5, vel: new THREE.Vector3(rnd(-1, 1), rnd(.5, 1.5), rnd(-1, 1)), delay: s * .02 }); }
  for (let i = 0; i < 8; i++) { const sd = i % 2 ? 1 : -1; puff(_v.copy(v0).addScaledVector(side, sd * rnd(1.2, 3)).addScaledVector(back, rnd(-1.5, .5)).setY(g0 + .4), { color: 0xc2a47a, size: rnd(1.2, 2.2), life: rnd(1.5, 2.5), grow: 2.5, op: .45, vel: side.clone().multiplyScalar(sd * rnd(1, 3)).add(new THREE.Vector3(0, rnd(.4, 1), 0)) }); } // dust thrown out at the gunner's sides
  __set_shake(Math.max(shake, .6));
  const mate = npcs.find(n => n.team === 'ally' && n.alive && !n.downed && (() => { const dx = n.pos.x - o.x, dz = n.pos.z - o.z, L = Math.hypot(dx, dz); return L < 30 && L > .5 && (dx * back.x + dz * back.z) / L > .5; })());
  if (mate) later.say(mate.name + ': انتبه للنفث! كنت ورا ظهرك');
}

// rocket technical: one rocket from the pod (a small scatter; salvos come from repeated shots)
function truckRocket(t, mp, d, byPlayer) {
  t.tube = ((t.tube || 0) + 1) % 12;
  mp.add(new THREE.Vector3(-.3 + (t.tube % 4) * .2, -.2 + (t.tube / 4 | 0) * .2, 0).applyQuaternion(t.gun.getWorldQuaternion(_q)));
  d = d.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)).multiplyScalar(byPlayer ? .012 : .035)).normalize();
  const pr = later.fireRocket(mp, d, byPlayer, 70, 170, 5.5); pr.owner = t; pr.grav = 2.2;
  for (let i = 0; i < 5; i++) puff(_v.copy(mp).addScaledVector(d, -1.2 - i * .4), { color: 0xcfc4b2, size: rnd(.8, 1.5), life: rnd(.8, 1.6), grow: 2, op: .5 });
  puff(mp, { color: 0xffa040, size: 1.2, life: .1, add: true });
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.1, MRL_SND);
  if (byPlayer) { __set_shake(Math.max(shake, .15)); alertNear(t.pos, 200); player.shots++; }
}
export function __set_crossHitT(v) { return (crossHitT = v); }
export function __set_recoil(v) { return (recoil = v); }
export function __set_flashT(v) { return (flashT = v); }

export { playerDies, hurtNpc, startFlee, CMP_PX, cmpLast, updateCompass, hurtPlayer, npcHitChance, tgtPos, _a, _b, _d, npcFire, alertNear, eyePos, camDir, breath, crossHitT, playerFire, recoil, flashT, startReload, heavyFire, truckRocket, ballistic, arcPts, BAL, KICK };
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
