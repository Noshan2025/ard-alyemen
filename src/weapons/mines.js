// src/weapons/mines.js — the player's anti-tank mines (key K): laid on the road just ahead, armed after a moment, set off by
// any enemy vehicle that drives over them. Offline only.
import * as THREE from 'three';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
import { $, rnd, scene, later } from '../core.js';
import { hAt, seaY, solids } from '../levels/terrain.js';
import { groundLift } from '../levels/streets.js';
import { hurtTruck, trucks } from '../vehicles/trucks.js';
import { explode, puff } from '../fx.js';
import { sfx } from '../audio.js';
import { feed, say } from '../ui/hud.js';
import { player } from './player.js';
const mines = []; let left = 5, GEO = null, MATL = null;
function model() {
  if (!GEO) { const L = [], c = new THREE.Color(), cyl = (r0, r1, h, y, hex, n = 28) => { const g = new THREE.CylinderGeometry(r0, r1, h, n).toNonIndexed(), k = g.attributes.position.count, a = new Float32Array(k * 3); g.deleteAttribute('uv'); g.translate(0, y, 0); c.set(hex); for (let i = 0; i < k; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
    cyl(.17, .18, .07, .035, 0x5d6040); cyl(.175, .175, .012, .045, 0x3c3e2a); cyl(.11, .125, .03, .083, 0x6b6e4a); cyl(.04, .045, .022, .108, 0x2c2d22, 14); GEO = mergeGeometries(L); MATL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }); }
  const m = new THREE.Mesh(GEO, MATL); m.castShadow = m.receiveShadow = true; return m;
}
const show = () => { $('bKn').textContent = left; };
function resetMines() { for (const m of mines) scene.remove(m.m); mines.length = 0; left = player.mineMax || 5; show(); $('bK').classList.toggle('hide', later.net.on); }
function layMine() {
  if (later.net.on) return say('الألغام غير متاحة في اللعب الجماعي');
  if (player.vehicle || !player.alive || player.downed || player.drone) return say('لا تستطيع زرع لغم الآن');
  if (left <= 0) return say('استهلكت كل ألغامك في هذه المهمة');
  const x = player.pos.x - Math.sin(player.yaw) * 1.3, z = player.pos.z - Math.cos(player.yaw) * 1.3, y = hAt(x, z);
  if (!player.onGround || player.pos.y > y + 1 || y < seaY + .05 || solids.some(s => x > s.x0 - .2 && x < s.x1 + .2 && z > s.z0 - .2 && z < s.z1 + .2)) return say('المكان لا يصلح للغم، ازرعه على أرض مكشوفة');
  if (mines.some(m => Math.hypot(m.x - x, m.z - z) < 1.2)) return say('يوجد لغم هنا، ابتعد خطوة');
  const m = model(), e = .3; m.position.set(x, y + groundLift(x, z), z); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(hAt(x - e, z) - hAt(x + e, z), 2 * e, hAt(x, z - e) - hAt(x, z + e)).normalize()); scene.add(m);
  mines.push({ m, x, z, arm: 1.5 }); left--; show(); sfx('click'); for (let i = 0; i < 4; i++) puff(m.position, { color: 0xb9a07a, size: .35, life: .6, grow: 1.5, op: .5, vel: new THREE.Vector3(rnd(-.4, .4), .4, rnd(-.4, .4)) });
  feed('💣 زُرع لغم مضاد للدروع — بقي ' + left);
}
function over(t, q) { if (t.tank) return later.inTank(t, q); const dx = q.x - t.pos.x, dz = q.z - t.pos.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return Math.abs(dx * c - dz * s) < 1.25 && Math.abs(dx * s + dz * c) < 2.5; }
function updateMines(dt) {
  for (let i = mines.length - 1; i >= 0; i--) {
    const q = mines[i]; if (q.arm > 0) { if ((q.arm -= dt) <= 0) sfx('click', 1, .6); continue; }
    const t = trucks.find(t => t.team === 'enemy' && !t.wrecked && over(t, q.m.position)); if (!t) continue;
    scene.remove(q.m); mines.splice(i, 1); const p = q.m.position.clone().setY(q.m.position.y + .3);
    if (t.tank) { t.halt = 9; t.speed = 0; } hurtTruck(t, t.tank ? 620 : 1200, true); explode(p, 5.5, 120, true, false); player.hits++;
    if (!t.wrecked) { feed('💥 اللغم قطع جنزير الدبابة! اضربها الآن وهي واقفة'); say('توقفت الدبابة! اضربها بالصاروخ'); } else feed('💥 اللغم دمّر ' + (t.tank ? 'الدبابة' : 'سيارة العدو'));
  }
}
Object.defineProperties(later, { drawMines: { value: (g, W) => { g.fillStyle = '#ffb02e'; for (const m of mines) { g.beginPath(); g.arc(W(m.x), W(m.z), 1.7, 0, 7); g.fill(); } } } });
export { mines, layMine, resetMines, updateMines };
