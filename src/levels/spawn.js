// src/levels/spawn.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { $, LV, PI, WEAPONS, clamp, lerp, loadout, rnd, scene, later, SQUAD } from '../core.js';
import { PLAY, hAt, houses, roadA, roadB, seaDist, seaY, solids, startPos, village } from './terrain.js';
import { castleTops, gateTops, posts, restoreHouses, setTree, trees, wallTowers } from './cities.js';
import { rotor } from '../audio.js';
import { npcs, spawnNpc } from '../characters.js';
import { spawnTruck, trucks } from '../vehicles/trucks.js';
import { boss, drones, endDrone, launchers, missiles, __set_boss } from '../vehicles/enemy.js';
import { beach } from './cover.js';
import { spawnStreet } from './regions.js';
import { addPickup, pickups, player, setWeapon } from '../weapons/player.js';
// ================= SPAWN WORLD =================
let checkpoint, levelBuilt = false;
const MATES = SQUAD.filter(s => s.ai), allyNames = MATES.map(s => s.name); // صقر، رعد، حيدر
function spawnLevel() {
  for (const n of npcs) scene.remove(n.g);
  npcs.length = 0;
  for (const t of trucks) scene.remove(t.g);
  trucks.length = 0; __set_boss(null); launchers.length = 0;
  if (player.drone) endDrone(); for (const d of drones) scene.remove(d.g); drones.length = 0; player.edT = rnd(30, 45);
  for (const s of missiles) scene.remove(s.m); missiles.length = 0;
  for (const p of later.projectiles) scene.remove(p.m);
  later.projectiles.length = 0;
  for (const a of later.aircraft) scene.remove(a.g);
  later.aircraft.length = 0; rotor(false);
  for (const t of trees) { t.burn = 0; t.burnt = false; t.heat = 0; t.char = 0; setTree(t); }
  restoreHouses();
  for (const p of pickups) scene.remove(p.m);
  pickups.length = 0;
  const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize();
  player.pos.copy(startPos); player.pos.y = hAt(startPos.x, startPos.z);
  player.yaw = Math.atan2(-dir.x, -dir.y); player.pitch = 0;
  Object.assign(player, { stance: 0, eyeH: 1.62, hp: 100, alive: true, vehicle: null, airCd: 0, misCd: 0, droneCd: 0, shots: 0, hits: 0, kills: 0, sqMode: 0, downed: false, bleed: 0, ads: false, reloading: 0, fireCd: 0, gren: 4, med: 2, healT: 0, lastShot: -99, voiceCd: 0, fleeCd: 0 });
  $('bQ').innerHTML = 'الفرقة<br>لحاق'; $('bleed').classList.add('hide'); $('sqm').classList.add('hide');
  player.weapons = [...loadout, 'pst'].map(k => ({ def: WEAPONS[k], mag: WEAPONS[k].mag, res: Infinity })); player.lastW = 0; // the pistol always rides along as the 4th
  setWeapon(0);
  // allies
  allyNames.forEach((nm, i) => spawnNpc('ally', 'ally', startPos.x - dir.x * (3 + i * 2) + dir.y * (i - 1) * 3, startPos.z - dir.y * (3 + i * 2) - dir.x * (i - 1) * 3, { slot: i, name: nm, role: MATES[i].ai, img: MATES[i].img }));
  // squad truck near start
  spawnTruck(startPos.x + dir.y * 6, startPos.z - dir.x * 6, Math.atan2(dir.x, dir.y), 'ally', 0xc9c2b0);
  if (LV.navy) { // a heavy machine gun and a twin 23 parked by the beach, pointing out at the fleet
    let n = 0; for (let i = 0; i < 900 && n < 2; i++) {
      const a = rnd(0, PI * 2), r = rnd(14, 62), x = startPos.x + Math.cos(a) * r, z = startPos.z + Math.sin(a) * r, d = -seaDist(x, z);
      if (d < 14 || d > 52 || hAt(x, z) > seaY + 7 || solids.some(o => x > o.x0 - 5 && x < o.x1 + 5 && z > o.z0 - 5 && z < o.z1 + 5) || trucks.some(t => Math.hypot(t.pos.x - x, t.pos.z - z) < 13)) continue;
      const e = 8; later.gunKind = n ? .1 : .9; spawnTruck(x, z, Math.atan2(seaDist(x + e, z) - seaDist(x - e, z), seaDist(x, z + e) - seaDist(x, z - e)), 'ally', 0xc9c2b0); later.gunKind = undefined; n++;
    }
  }
  // checkpoint (smugglers)
  const cp = checkpoint;
  for (let i = 0; i < 5; i++) spawnNpc('enemy', 'smug', cp.x + rnd(-8, 8) + dir.y * rnd(-6, 6), cp.y + rnd(-8, 8) - dir.x * rnd(-6, 6));
  const t1 = spawnTruck(cp.x + dir.x * 6 + dir.y * 4, cp.y + dir.y * 6 - dir.x * 4, Math.atan2(-dir.x, -dir.y) + .5, 'enemy', 0x7c6a4e);
  t1.gunner = spawnNpc('enemy', 'smug', t1.pos.x, t1.pos.z); t1.gunner.truck = t1;
  // fighters dug in behind the HESCO on the high ground over the road
  posts.slice(0, 3).forEach(([x, z, a]) => spawnNpc('enemy', 'merc', x - Math.sin(a) * .5, z - Math.cos(a) * .5));
  // village
  for (let i = 0, guard = 0; i < LV.inner && guard < 4000; guard++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.innerR);
    let x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (solids.some(s => x > s.x0 - 1 && x < s.x1 + 1 && z > s.z0 - 1 && z < s.z1 + 1)) continue;
    spawnNpc('enemy', i % 2 ? 'merc' : 'smug', x, z); i++;
  }
  // rooftop shooters
  houses.filter(h => !h.dead && (!LV.wallR || Math.hypot(h.x - village.x, h.z - village.z) < LV.wallR)).sort((a, b) => b.top - a.top).slice(0, LV.roofs).forEach(h => spawnNpc('enemy', 'merc', h.spot[0], h.spot[1], { y: h.top }));
  const t2 = LV.wallR || LV.rect ? spawnTruck(village.x + dir.y * 8, village.z - dir.x * 8, Math.atan2(-dir.x, -dir.y) + 1.2, 'enemy', 0x5e5a50)
    : spawnTruck(village.x + dir.x * -14 + dir.y * 9, village.z + dir.y * -14 - dir.x * 9, Math.atan2(-dir.x, -dir.y), 'enemy', 0x5e5a50);
  t2.gunner = spawnNpc('enemy', 'merc', t2.pos.x, t2.pos.z); t2.gunner.truck = t2;
  spawnStreet();
  // Taiz: guards on Bab Musa and the towers of Al-Qahira
  castleTops.forEach(([x, z, y]) => spawnNpc('enemy', 'merc', x, z, { y }));
  // supplies: first-aid kits and grenade crates on the approach and in the town
  for (let i = 0; i < 12; i++) {
    const f = i < 4 ? rnd(.15, .7) : 1, a = rnd(0, PI * 2), r = rnd(10, 40);
    let x = i < 4 ? lerp(roadA.x, roadB.x, f) + dir.y * rnd(5, 8) : village.x + Math.cos(a) * r, z = i < 4 ? lerp(roadA.y, roadB.y, f) - dir.x * rnd(5, 8) : village.z + Math.sin(a) * r;
    if (solids.some(s => x > s.x0 - .6 && x < s.x1 + .6 && z > s.z0 - .6 && z < s.z1 + .6)) continue;
    addPickup(i % 2 ? 'gren' : 'med', x, z);
  }
  // Marib: pickups with heavy machine guns roaming the open desert
  for (let i = 0; i < (LV.extraTrucks || 0); i++) {
    const a = Math.atan2(dir.y, dir.x) + PI + rnd(-1.6, 1.6), r = rnd(90, 170);
    const x = clamp(village.x + Math.cos(a) * r, -PLAY + 20, PLAY - 20), z = clamp(village.z + Math.sin(a) * r, -PLAY + 20, PLAY - 20);
    const t = spawnTruck(x, z, rnd(0, 6), 'enemy', [0x8a7350, 0x6e6a5a, 0xb9ad94][i % 3]);
    t.gunner = spawnNpc('enemy', 'smug', t.pos.x, t.pos.z); t.gunner.truck = t; t.drive = true; t.wp = i % 2;
    for (let k = 0; k < 2; k++) spawnNpc('enemy', 'smug', x + rnd(-6, 6), z + rnd(-6, 6));
  }
  // Aden and Socotra: smugglers working the beach
  for (const [x, z] of beach) { spawnNpc('enemy', Math.random() < .5 ? 'merc' : 'smug', x, z); if (Math.random() < .35) spawnNpc('enemy', 'smug', x + rnd(-4, 4), z + rnd(-4, 4)); } // dug in along the shore
  for (let i = 0, g = 0; LV.sea && !LV.navy && i < 5 && g < 3000; g++) {
    const x = rnd(-PLAY + 20, PLAY - 20), z = rnd(-PLAY + 20, PLAY - 20), h = hAt(x, z);
    if (h < seaY + .3 || h > seaY + 2 || Math.hypot(x - startPos.x, z - startPos.z) < 90) continue;
    spawnNpc('enemy', 'smug', x, z); i++;
  }
  // Sana'a: guards on Bab al-Yemen and the wall towers facing the approach
  if (LV.wallR) {
    for (const [x, z, y] of gateTops) spawnNpc('enemy', 'merc', x, z, { y });
    const ga = Math.atan2(-dir.y, -dir.x);
    wallTowers.filter(([x, z]) => { const d = Math.atan2(z - village.z, x - village.x) - ga; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.1; })
      .sort(() => Math.random() - .5).slice(0, 4).forEach(([x, z, y]) => spawnNpc('enemy', 'merc', x, z, { y }));
  }
  // ridge watchers
  for (let i = 0; !LV.wallR && i < 4; i++) {
    const a = Math.atan2(dir.y, dir.x) + rnd(-1.3, 1.3), r = rnd(80, 120);
    const x = village.x - Math.cos(a) * r * .6 + rnd(-30, 30), z = village.z - Math.sin(a) * r * .6 + rnd(-30, 30);
    spawnNpc('enemy', 'merc', clamp(x, -PLAY + 10, PLAY - 10), clamp(z, -PLAY + 10, PLAY - 10));
  }
  for (const n of npcs) if (n.team === 'enemy') n.yaw = Math.atan2(-dir.x, -dir.y) + rnd(-1, 1);
  enemyTotal = npcs.filter(n => n.team === 'enemy').length;
  startTime = performance.now();
  $('feed').innerHTML = '';
}
let enemyTotal = 0, startTime = 0;
export function __set_enemyTotal(v) { return (enemyTotal = v); }

export function __set_checkpoint(v) { return (checkpoint = v); }

export { checkpoint, levelBuilt, allyNames, spawnLevel, enemyTotal, startTime };
