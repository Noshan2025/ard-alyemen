// src/levels/mosque.js — the mosques: arched windows with plaster frames, a carved door under its arch, a drum and crescent on the
// dome, a railed minaret, the real name over the door; and the real mosques of each town where the map has them.
import * as THREE from 'three';
import { LV, PI, canvasTex, scene, isTouch } from '../core.js';
import { PLAY, addSolid, box, crown, hAt, houses, roadA, roadB, seaY, segDist, solids, texBox, village } from './terrain.js';
import { doorMat, roofMat, whiteMat } from './houses.js';
import { real } from './real.js';
import { stoneWallMat } from './mountain.js';
const stoneHall = () => stoneWallMat();
import { later } from '../core.js';
const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: .35, metalness: .8 }), glass = new THREE.MeshStandardMaterial({ color: 0x24363a, roughness: .25, metalness: .2 }), green = new THREE.MeshStandardMaterial({ color: 0x2c6b4a, roughness: .6 });
const arch = (s, w, h) => { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w * .55); s.quadraticCurveTo(-w / 2, h - w * .12, 0, h); s.quadraticCurveTo(w / 2, h - w * .12, w / 2, h - w * .55); s.lineTo(w / 2, 0); s.closePath(); return s; };
const cache = {};
function archGeo(w, h) { const k = w + ':' + h; if (cache[k]) return cache[k]; const o = new THREE.Shape(); arch(o, w + .36, h + .22); const i = new THREE.Path(); arch(i, w, h - .02); i.curves.forEach(() => 0); o.holes.push(i);
  return cache[k] = { frame: new THREE.ExtrudeGeometry(o, { depth: .12, bevelEnabled: false, curveSegments: 6 }), pane: new THREE.ShapeGeometry(arch(new THREE.Shape(), w, h), 6) }; }
const put = (g, m, x, y, z, ry = 0) => { const q = new THREE.Mesh(g.clone(), m); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = true; scene.add(q); return q; };
function crescent(x, y, z, s = 1) { put(new THREE.CylinderGeometry(.035 * s, .05 * s, 1 * s, 6), gold, x, y + .5 * s, z); put(new THREE.SphereGeometry(.13 * s, 8, 6), gold, x, y + .35 * s, z); const c = new THREE.Mesh(new THREE.TorusGeometry(.24 * s, .045 * s, 6, 14, PI * 1.5), gold); c.position.set(x, y + 1.2 * s, z); c.rotation.z = PI * .75; scene.add(c); }
function plate(name, x, y, z, ry, w = 4.4) {
  const t = canvasTex(512, 96, (g, W, H) => { g.fillStyle = '#14563a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9b650'; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12); g.fillStyle = '#fbf3d8'; g.font = '700 50px Amiri, Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(name, W / 2, H / 2 + 3, W - 50); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .1875), new THREE.MeshStandardMaterial({ map: t, roughness: .6 })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.dyn = true; scene.add(m);
}
const used = new Set();
// dress a hall whose walls stand at ax,az (w x d, H high from y): windows on all sides, the door and the name on the side facing the town
function dressHall(ax, az, w, d, y, H, name, k = 1) { // k: how large the openings are
  const dx = village.x - ax, dz = village.z - az, F = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dz) || 1], W = archGeo(k, 2.3 * k), D = archGeo(1.9 * k, 3.4 * k);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const L = nx ? d : w, R = (nx ? w : d) / 2, ry = Math.atan2(nx, nz), front = nx === F[0] && nz === F[1], n = Math.max(2, Math.round(L / (3 * k))), at = (u, o) => [ax + nx * (R + o) + (nx ? 0 : u), az + nz * (R + o) + (nx ? u : 0)];
    for (let i = 0; i < n; i++) { const u = (i + .5) * L / n - L / 2; if (front && Math.abs(u) < 1.9 * k) continue; const [x, z] = at(u, .005); put(W.pane, glass, x, y + 1.9, z, ry); put(W.frame, whiteMat, x, y + 1.9, z, ry); const [sx, sz] = at(u, .12); put(new THREE.BoxGeometry(1.5 * k, .12, .28), whiteMat, sx, y + 1.84, sz, ry); }
    const [bx, bz] = at(0, .03); put(new THREE.BoxGeometry(L + .2, .16, .22), whiteMat, bx, y + H - .7, bz, ry); put(new THREE.BoxGeometry(L + .16, .5, .16), whiteMat, bx, y + .55, bz, ry);
    if (front) { const [x, z] = at(0, .01), g = hAt(...at(0, .6)), y0 = Math.max(y + .1, g - .05); put(D.pane, doorMat, x, y0, z, ry); put(D.frame, whiteMat, x, y0, z, ry); const [px, pz] = at(0, .16); if (name) plate(name, px, y0 + 4.05 < y + H - .9 ? y0 + 4.05 : y + H - 1.2, pz, ry); const [tx, tz] = at(0, .7); put(new THREE.BoxGeometry(3, .18, 1.3), whiteMat, tx, y0 - .02, tz, ry); } }
}
function dome(x, y, z, r, m) { put(new THREE.CylinderGeometry(r * .98, r * 1.04, r * .34, 20), whiteMat, x, y + r * .17, z);
  const g = new THREE.LatheGeometry(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI / 2; return new THREE.Vector2(Math.max(.001, Math.cos(a) * r * (1 + .05 * Math.sin(a * 2))), Math.sin(a) ** .92 * r * 1.08); }), 22); put(g, m, x, y + r * .34, z); crescent(x, y + r * 1.38, z, Math.max(.6, r * .28)); }
// the nearest named mosque on the map not used yet: the town's big mosque carries its real name
function nameNear(x, z, R = 130) { let b = null, bd = R; for (const m of real()?.mosques || []) if (m[2] && m[2] !== 'المسجد' && /مسجد|جامع/.test(m[2]) && !used.has(m)) { const d = Math.hypot(m[0] - x, m[1] - z); if (d < bd) { bd = d; b = m; } } if (b) used.add(b); return b ? b[2] : ''; }
let done = false;
function realMosques(domeMat, minaret) { // the rest of them, where they really stand
  if (done || !real()) return; done = true; let n = 0; const max = isTouch ? 6 : 12, spots = [];
  const L = real().mosques.filter(m => !used.has(m)).map(m => [Math.hypot(m[0] - village.x, m[1] - village.z), m]).sort((a, b) => a[0] - b[0]);
  for (const [r, m] of L) { if (n >= max || r > 290) break; const [x, z, nm] = m, w = Math.min(13, 8 + (m[3] || 0) * .5) , d = w * .85, y = hAt(x, z);
    if (Math.abs(x) > PLAY - 14 || Math.abs(z) > PLAY - 14 || (LV.sea && y < seaY + 1.4) || segDist(x, z, roadA, roadB)[0] < 9 + w / 2 || later.inStreet(x, z, 9 + w / 2) || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 26)) continue;
    if (Math.abs(hAt(x + w / 2, z) - hAt(x - w / 2, z)) + Math.abs(hAt(x, z + d / 2) - hAt(x, z - d / 2)) > 5) continue;
    if (houses.some(h => Math.abs(h.x - x) < (h.w + w) / 2 + 3 && Math.abs(h.z - z) < (h.d + d) / 2 + 3) || solids.some(q => x > q.x0 - w / 2 - 3 && x < q.x1 + w / 2 + 3 && z > q.z0 - d / 2 - 3 && z < q.z1 + d / 2 + 3)) continue;
    let yb = 1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) yb = Math.min(yb, hAt(x + a * w / 2, z + b * d / 2)); yb -= .4;
    hall(x, z, w, d, yb, domeMat, /مسجد|جامع|مصلى/.test(nm) ? nm : nm ? 'مسجد ' + nm : ''); dome(x, yb + 5.5, z, w * .2, n % 3 === 1 ? green : domeMat); if (n % 2 === 0) { addMin(x + w / 2 + 1.5, z - d / 2 + 1.5, minaret); } spots.push([x, z]); n++; }
}
const addMin = (x, z, f) => f(x, z, true);
function hall(x, z, w, d, y, mat, name) { const H = 5.5, stone = ['taiz', 'hajjah', 'haraz', 'ghula'].includes(LV.id); texBox(w, H, d, stone ? stoneHall() : mat, roofMat, x, y + H / 2, z, 4, 4); addSolid(x, z, w / 2, d / 2, y, y + H); crown(x, z, w, d, y + H); dressHall(x, z, w, d, y, H, name); }
export { dressHall, dome, crescent, nameNear, realMosques, put, gold, glass, archGeo };
