// src/levels/missions.js — who you fight, and the extra objective some levels carry:
//  * smugglers (المهرّبون): a convoy of lorries and fast technicals loads up beyond the town and runs for the desert or
//    the coast road once it is alerted; stop every vehicle before it gets away
//  * highway bandits (قطّاع الطرق): ambushes dug in along the mountain road between you and the town; clear each one
// The faction's name shows in the mission text, in the HUD and on every enemy.
import * as THREE from 'three';
import { $, LV, PI, rnd, clamp, scene, later, FOES } from '../core.js';
import { hAt, PLAY, village, roadA, roadB, seaY, solids, box } from './terrain.js';
import { npcs, spawnNpc, mat } from '../characters.js';
import { trucks, spawnTruck } from '../vehicles/trucks.js';
import { moveVehicle } from '../vehicles/enemy.js';
import { player } from '../weapons/player.js';
import { say, feed } from '../ui/hud.js';
import { __set_enemyTotal, enemyTotal } from './spawn.js';

const FOE = () => FOES[LV.foe || 'ghuzat'];
const M = { convoy: [], route: [], go: false, escaped: 0, t: 0, ambush: [], said: {} };

// ---------- the smuggling convoy ----------
function convoyRoute() {
  // from a loading ground past the town (away from where we come in), out along a track to the edge of the map
  const u = new THREE.Vector2(roadB.x - roadA.x, roadB.y - roadA.y).normalize(), v = new THREE.Vector2(-u.y, u.x);
  const dry = (x, z) => Math.abs(x) < PLAY - 18 && Math.abs(z) < PLAY - 18 && hAt(x, z) > seaY + 1;
  const R = (LV.innerR || 60) + 40;
  let side = 1;
  for (const sd of [1, -1]) { const x = village.x + u.x * R + v.x * sd * 120, z = village.z + u.y * R + v.y * sd * 120; if (dry(x, z)) { side = sd; break; } }
  const pts = [];
  for (const [f, s] of [[R, 0], [R + 30, 40], [R + 50, 110], [R + 70, 190]]) {
    let x = village.x + u.x * f + v.x * side * s, z = village.z + u.y * f + v.y * side * s;
    x = clamp(x, -PLAY + 20, PLAY - 20); z = clamp(z, -PLAY + 20, PLAY - 20);
    for (let k = 0; k < 12 && !dry(x, z); k++) { x -= v.x * side * 12; z -= v.y * side * 12; }
    pts.push(new THREE.Vector2(x, z));
  }
  // and on to the nearest edge of the map: that is where they get away
  const L = pts[pts.length - 1], ex = Math.abs(L.x) > Math.abs(L.y) ? Math.sign(L.x) * (PLAY - 8) : L.x, ez = Math.abs(L.x) > Math.abs(L.y) ? L.y : Math.sign(L.y) * (PLAY - 8);
  pts.push(new THREE.Vector2(ex, ez));
  return pts;
}
function spawnConvoy() {
  M.route = convoyRoute(); M.convoy.length = 0; M.go = false; M.escaped = 0; M.t = 0;
  const [a, b] = M.route, yaw = Math.atan2(b.x - a.x, b.y - a.y);
  // two lorries with tarpaulin loads and a technical leading them
  for (let k = 0; k < 3; k++) {
    const x = a.x - Math.sin(yaw) * k * 11, z = a.y - Math.cos(yaw) * k * 11;
    const t = spawnTruck(x, z, yaw, 'enemy', [0x8a6a3e, 0xb5ad98, 0x6e7a5a][k]);
    if (k > 0) { // the cargo under a tarpaulin, lashed down
      const c = box(2, 1.1, 2.6, mat(0x5b5a3e), 0, 2.05, -1.3, t.g); c.castShadow = true;
      box(2.06, .12, 2.66, mat(0x47462f), 0, 2.62, -1.3, t.g);
      t.hp *= 1.4;
    }
    t.convoy = true; t.drive = false; t.cw = 1; t.mhp0 = t.hp;
    const n = spawnNpc('enemy', 'smug', x, z); n.truck = t; t.gunner = n; n.convoyDriver = true;
    M.convoy.push(t);
  }
  // a few guards at the loading ground
  for (let k = 0; k < 4; k++) spawnNpc('enemy', 'smug', a.x + rnd(-10, 10), a.y + rnd(-10, 10));
}
function convoyDrive(t, dt) {
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  if (!M.go) { t.speed *= 1 - dt * 2; return; }
  const W = M.route[t.cw]; if (!W) return;
  const tx = W.x, tz = W.y, dd = Math.hypot(tx - t.pos.x, tz - t.pos.z);
  if (dd < 10) { t.cw++; if (t.cw >= M.route.length) { escape(t); return; } }
  const want = Math.hypot(P.x - t.pos.x, P.z - t.pos.z) < 40 ? 13 : 10;
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += .9 * dt; }
  else {
    const dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.4 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    t.speed += clamp(want * (Math.abs(dy) > 1.2 ? .5 : 1) - t.speed, -12 * dt, 5 * dt);
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
function escape(t) {
  if (t.gone) return; t.gone = true; M.escaped++;
  scene.remove(t.g); t.wrecked = true; t.hp = 0;
  for (const n of npcs) if (n.truck === t && n.alive) { n.alive = false; n.g.visible = false; }
  feed('⚠️ مركبة من قافلة التهريب هربت!');
  later.endGame(false, 'هربت قافلة التهريب');
}
function updateConvoy(dt) {
  if (!M.convoy.length) return;
  M.t += dt;
  const P = player.vehicle ? player.vehicle.pos : player.pos, a = M.route[0];
  if (!M.go) {
    const near = Math.hypot(P.x - a.x, P.z - a.y) < 230, alerted = M.convoy.some(t => t.hp < t.mhp0) || npcs.some(n => n.alive && n.team === 'enemy' && n.alerted && Math.hypot(n.pos.x - a.x, n.pos.z - a.y) < 40);
    if (near || alerted || M.t > 150) { M.go = true; feed('⚠️ قافلة التهريب انطلقت! اعترضها قبل أن تهرب'); say('القافلة تتحرك! اقطعوا عليها الطريق'); }
  }
}
function convoyLeft() { return M.convoy.filter(t => !t.wrecked && t.gunner && t.gunner.alive).length; } // a lorry whose driver is dead is stopped for good

// ---------- bandit ambushes on the road ----------
function spawnAmbushes() {
  M.ambush.length = 0;
  const L = roadA.distanceTo(roadB), u = new THREE.Vector2(roadB.x - roadA.x, roadB.y - roadA.y).normalize(), v = new THREE.Vector2(-u.y, u.x);
  for (const [f, k] of [[.3, 0], [.5, 1], [.68, 2]]) {
    const s = L * f, side = k % 2 ? -1 : 1, cx = roadA.x + u.x * s, cz = roadA.y + u.y * s, grp = [];
    // the road block: boulders rolled across the road and a burnt-out car
    if (k === 0) {
      for (let i = -2; i <= 2; i++) { const x = cx + v.x * i * 2.4, z = cz + v.y * i * 2.4, r = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(.8, 1.2), 0), mat(0x7d6e5c)); r.position.set(x, hAt(x, z) + .5, z); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); scene.add(r); r.userData.dyn = true; M.ambushProps = (M.ambushProps || []).concat(r); }
    }
    for (let i = 0; i < 4; i++) {
      const x = cx + v.x * side * rnd(16, 30) + u.x * rnd(-14, 14), z = cz + v.y * side * rnd(16, 30) + u.y * rnd(-14, 14);
      if (solids.some(q => x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1)) continue;
      const n = spawnNpc('enemy', 'smug', x, z); n.ambush = k; grp.push(n);
    }
    M.ambush.push({ grp, cleared: false, x: cx, z: cz });
  }
}
function updateAmbush() {
  for (const [i, a] of M.ambush.entries()) {
    if (a.cleared || a.grp.some(n => n.alive)) continue;
    a.cleared = true; const left = M.ambush.filter(o => !o.cleared).length;
    feed(`✅ تم تطهير الكمين ${i + 1}` + (left ? ` · بقي ${left}` : ' · الطريق آمن'));
    if (!left) say('الطريق صار آمن! تقدّموا');
  }
}

// ---------- start of a level, every frame, and the HUD line ----------
function startMissions() {
  for (const r of M.ambushProps || []) scene.remove(r); M.ambushProps = [];
  M.convoy.length = 0; M.ambush.length = 0;
  if (LV.convoy) spawnConvoy();
  if (LV.ambush) spawnAmbushes();
  // every enemy carries the faction's name
  for (const n of npcs) if (n.team === 'enemy') n.name = n.boss ? FOE().boss : FOE().one;
  $('obj').textContent = LV.title + ' · العدو: ' + FOE().name;
  __set_enemyTotal(npcs.filter(n => n.team === 'enemy').length);
}
function updateMissions(dt) {
  updateConvoy(dt); updateAmbush();
  const tot = npcs.filter(n => n.team === 'enemy').length; if (tot > enemyTotal) __set_enemyTotal(tot); // enemies that join during the fight
  for (const n of npcs) if (n.team === 'enemy' && !n.named) { n.name = n.boss ? FOE().boss : FOE().one; n.named = true; } // late arrivals too
}
function missionLine() {
  if (LV.convoy && M.convoy.length) { const l = convoyLeft(); return l ? ` · القافلة: ${l} مركبات ${M.go ? '— تهرب!' : 'متوقفة'}` : ' · القافلة: دُمّرت ✓'; }
  if (LV.ambush && M.ambush.length) return ` · الكمائن: ${M.ambush.filter(a => a.cleared).length}/${M.ambush.length}`;
  return '';
}
function missionDone() { return (!LV.convoy || !convoyLeft()) && (!LV.ambush || M.ambush.every(a => a.cleared)); }

export { M as mission, startMissions, updateMissions, missionLine, missionDone, convoyDrive };
Object.defineProperties(later, {
  convoyDrive: { get: () => convoyDrive, enumerable: true },
  missionLine: { get: () => missionLine, enumerable: true },
  missionDone: { get: () => missionDone, enumerable: true },
});
