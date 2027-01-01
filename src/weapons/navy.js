// src/weapons/navy.js — the invaders' warships off Aden and Al-Hudaydah (LV.navy):
//  * Aden: a heavy missile cruiser, two stealth frigates and two patrol boats; Al-Hudaydah: two missile cruisers, a frigate,
//    a helicopter carrier and three patrol boats (the types follow the photographs the player chose)
//  * attack helicopters lift off from their decks, cruise missiles rise from their launch cells and come down by you
//    (red smoke marks the spot), and the gun ships shell the shore
//  * every rocket, guided missile, bomb or air strike of yours hurts them, and the squad fires rockets at them as well:
//    they burn, then the magazines go up one after another and the ship rolls over and sinks
import * as THREE from 'three';
import { shipLights } from '../levels/night.js';
import { NIGHT, LV, PI, rnd, clamp, scene, camera, canvasTex, isTouch, later } from '../core.js';
import { hAt, seaDist, seaY } from '../levels/terrain.js';
import { arcTracer, explode, puff, debris, sup, tracer, __set_shake, shake } from '../fx.js';
import { sfx } from '../audio.js';
import { npcs, makeChar, stepGait } from '../characters.js';
import { missiles, missileMesh } from '../vehicles/enemy.js';
import { rayBox, los } from './rays.js';
import { player } from './player.js';
import { hurtPlayer } from './combat.js';
import { makeHeli } from './air.js';
import { say, feed } from '../ui/hud.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _w = new THREE.Vector3(), _o = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 };
const ships = [];
const KIND = { cg: { name: 'طراد الصواريخ', hp: 1150, L: 151, W: 18, make: cruiser }, ff: { name: 'الفرقاطة', hp: 900, L: 113, W: 15, make: frigate }, bc: { name: 'الطراد الثقيل', hp: 1800, L: 173, W: 24, make: battlecruiser }, pb: { name: 'زورق الدورية', hp: 200, L: 19, W: 5, make: patrol, small: true }, fb: { name: 'الزورق السريع', hp: 85, L: 11.5, W: 3, make: speedboat, small: true }, lhd: { name: 'حاملة المروحيات', hp: 1700, L: 168, W: 27, make: carrier } };

// ---------- building ----------
// every solid part goes into one list of coloured triangles, so a whole ship is a single draw call
function builder() {
  const P = [], C = [], U = [], c = new THREE.Color(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a, b, d, hex) => {
    c.set(hex); e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); e1.cross(e2);
    const ax = Math.abs(e1.x), ay = Math.abs(e1.y), az = Math.abs(e1.z);
    for (const v of [a, b, d]) { P.push(v[0], v[1], v[2]); C.push(c.r, c.g, c.b); if (ay >= ax && ay >= az) U.push(v[0] / 12, v[2] / 12); else if (ax >= az) U.push(v[2] / 12, v[1] / 12); else U.push(v[0] / 12, v[1] / 12); }
  };
  const quad = (a, b, d, e, hex) => { tri(a, b, d, hex); tri(a, d, e, hex); };
  // a block whose top may be smaller than its foot: half sizes [x, z] below and above, with the top shifted by [dx, dz]
  const block = (x, y, z, hx, hz, h, hex, tx = hx, tz = hz, dx = 0, dz = 0) => {
    const b = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([i, k]) => [x + i, y, z + k]), t = [[-tx, -tz], [tx, -tz], [tx, tz], [-tx, tz]].map(([i, k]) => [x + dx + i, y + h, z + dz + k]);
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(b[k], t[k], t[n], b[n], hex); } quad(t[0], t[3], t[2], t[1], hex);
  };
  const tube = (x, y, z, r, h, hex, r2 = r, n = 10) => { for (let k = 0; k < n; k++) { const a = k / n * PI * 2, b = (k + 1) / n * PI * 2, p = (q, rr, yy) => [x + Math.cos(q) * rr, yy, z + Math.sin(q) * rr]; quad(p(a, r, y), p(a, r2, y + h), p(b, r2, y + h), p(b, r, y), hex); tri(p(a, r2, y + h), [x, y + h, z], p(b, r2, y + h), hex); } };
  const ball = (x, y, z, r, hex) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) { const q = (a, e) => [x + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r, z + Math.sin(a) * Math.cos(e) * r], a = k / 10 * PI * 2, b = (k + 1) / 10 * PI * 2, e = i / 4 * PI / 2, f = (i + 1) / 4 * PI / 2; quad(q(a, e), q(a, f), q(b, f), q(b, e), hex); } };
  // the hull: cross-sections from stern to bow, [z, half width at deck, half width at the water, deck height]
  const hull = (S, grey, deck, boot = '#16181a') => {
    const rows = ([z, w, l, y]) => [[l * .55, -4, z], [l * .97, -.3, z], [l, .7, z], [(l + w) / 2, (y + .7) / 2, z], [w, y, z]], col = ['#5a1f1a', boot, grey, grey];
    for (let i = 1; i < S.length; i++) { const A = rows(S[i - 1]), B = rows(S[i]);
      for (let k = 0; k < 4; k++) { quad(A[k], A[k + 1], B[k + 1], B[k], col[k]); const m = v => [-v[0], v[1], v[2]]; quad(m(A[k]), m(B[k]), m(B[k + 1]), m(A[k + 1]), col[k]); }
      const a = A[4], b = B[4]; quad([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], b, a, deck); }
    const A = rows(S[0]); for (let k = 0; k < 4; k++) quad([-A[k][0], A[k][1], A[k][2]], [-A[k + 1][0], A[k + 1][1], A[k + 1][2]], A[k + 1], A[k], col[k]);
  };
  const mesh = mt => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); g.computeBoundingSphere(); return new THREE.Mesh(g, mt); };
  return { tri, quad, block, tube, ball, hull, mesh };
}
let MT = null;
function mats() {
  if (MT) return MT;
  const plate = canvasTex(512, 512, (g, w, h) => { // welded plates, runs of rust and salt
    g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 128) { const v = rnd(222, 246) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + (y / 64 % 2) * 64, y, 126, 62); }
    for (let i = 0; i < 46; i++) { const x = rnd(0, w), y = rnd(0, h), l = rnd(20, 120), gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(122,66,32,${rnd(.15, .45)})`); gr.addColorStop(1, 'rgba(122,66,32,0)'); g.fillStyle = gr; g.fillRect(x, y, rnd(1, 4), l); }
    for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(255,255,255,${rnd(.05, .18)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(20, 90), rnd(1, 3)); }
  });
  plate.wrapS = plate.wrapT = THREE.RepeatWrapping;
  const pad = (long) => canvasTex(256, long ? 1024 : 256, (g, w, h) => {
    g.fillStyle = '#3b3f42'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '160,160,160'},.06)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 14), rnd(2, 14)); }
    g.strokeStyle = g.fillStyle = '#e9e6dc'; g.lineWidth = 5;
    if (long) { g.setLineDash([26, 20]); g.beginPath(); g.moveTo(92, 0); g.lineTo(92, h); g.stroke(); g.setLineDash([]); g.strokeStyle = '#d9b23a'; g.beginPath(); g.moveTo(174, 0); g.lineTo(174, h); g.stroke(); g.strokeStyle = '#e9e6dc'; for (let k = 0; k < 6; k++) { const y = 90 + k * 168; g.beginPath(); g.arc(92, y, 42, 0, 7); g.stroke(); g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.fillText(String(k + 1), 92, y + 14); } }
    else { g.strokeRect(10, 10, w - 20, h - 20); g.beginPath(); g.arc(128, 128, 78, 0, 7); g.stroke(); g.font = 'bold 92px Arial'; g.textAlign = 'center'; g.fillText('H', 128, 161); }
  });
  const foam = canvasTex(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.filter = 'blur(7px)'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 9; g.beginPath(); g.moveTo(30, h - 40); g.lineTo(30, 150); g.quadraticCurveTo(38, 60, 64, 26); g.quadraticCurveTo(90, 60, 98, 150); g.lineTo(98, h - 40); g.closePath(); g.stroke(); });
  MT = { hull: new THREE.MeshStandardMaterial({ vertexColors: true, map: plate, roughness: .62, metalness: .2, side: THREE.DoubleSide }), pad: new THREE.MeshStandardMaterial({ map: pad(false), roughness: .9 }), deck: new THREE.MeshStandardMaterial({ map: pad(true), roughness: .9 }), foam: new THREE.MeshBasicMaterial({ map: foam, transparent: true, depthWrite: false, opacity: .5 }) };
  return MT;
}
const GREY = '#8b949a', LIGHT = '#9ba4a8', DARK = '#565d62', DECK = '#4a4f53', BLACK = '#1a1e22';
function plane(w, l, mt, x, y, z, g) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mt); m.rotation.x = -PI / 2; m.rotation.z = PI; m.position.set(x, y, z); g.add(m); return m; }
function rail(B, pts, y) { for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 4)); for (const h of [.55, 1.05]) B.quad([x0, y + h, z0], [x0, y + h + .07, z0], [x1, y + h + .07, z1], [x1, y + h, z1], LIGHT); for (let k = 0; k <= n; k++) { const t = k / n; B.block(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, .05, .05, 1.1, LIGHT); } } }
function radar(g, x, y, z, w) { const r = new THREE.Group(), B = builder(); B.block(0, 0, 0, w, .2, 1.5, DARK); B.tube(0, -1, 0, .25, 1, DARK); r.add(B.mesh(mats().hull)); r.position.set(x, y, z); g.add(r); return r; }
// ---------- shared fittings ----------
// a bar or a pipe between two points
function pipe(B, a, b, r, hex, n = 8, cap = hex) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0); if (Math.abs(d.y) > .9) u.set(1, 0, 0); u.cross(d).normalize(); const v = new THREE.Vector3().crossVectors(d, u);
  const p = (c, k) => { const q = k / n * PI * 2, x = Math.cos(q) * r, y = Math.sin(q) * r; return [c[0] + u.x * x + v.x * y, c[1] + u.y * x + v.y * y, c[2] + u.z * x + v.z * y]; };
  for (let k = 0; k < n; k++) { B.quad(p(a, k), p(a, k + 1), p(b, k + 1), p(b, k), hex); if (n > 4) { B.tri(b, p(b, k), p(b, k + 1), cap); B.tri(a, p(a, k + 1), p(a, k), cap); } }
}
// an open lattice radar that turns: a curved net of thin bars on a post
function net(g, x, y, z, w, h, bend = .5) {
  const r = new THREE.Group(), B = builder(), at = (i, j) => [i * w, j * h + h * .55, -bend * (i * i * w * .5)];
  for (let i = -4; i <= 4; i++) pipe(B, at(i / 4, -.5), at(i / 4, .5), .07, DARK, 3); for (let j = -2; j <= 2; j++) for (let i = -4; i < 4; i++) pipe(B, at(i / 4, j / 4), at((i + 1) / 4, j / 4), .07, DARK, 3);
  B.tube(0, -.8, 0, .4, 1, DARK, .3, 6); pipe(B, [0, .2, .3], [0, h * .55, 1.7], .09, DARK, 4); B.block(0, h * .5, 1.6, .25, .25, .4, DARK); r.add(B.mesh(mats().hull)); r.position.set(x, y, z); g.add(r); return r;
}
// whip aerials, a ring of portholes along the hull, and the white number painted on the bow
const whip = (B, x, y, z, h) => B.tube(x, y, z, .07, h, LIGHT, .02, 4);
const along = (S, z) => { let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], b = S[i], t = (z - a[0]) / (b[0] - a[0]); return [0, 1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t); };
function skin(S, z, t, off = .07) { const [, w, l, y] = along(S, z); return [l + (w - l) * t + off, .7 + (y - .7) * t, z]; }
function ports(B, S, z0, z1, t, step = 4) { for (let z = z0; z < z1; z += step) for (const s of [-1, 1]) { const q = [[z, t], [z, t + .07], [z + .45, t + .07], [z + .45, t]].map(([a, b]) => { const p = skin(S, a, b); return [p[0] * s, p[1], p[2]]; }); B.quad(...q, BLACK); } }
function number(g, S, txt, z0, z1, t0, t1) {
  const map = canvasTex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = 'bold 112px Arial'; c.textAlign = 'center'; c.fillStyle = 'rgba(20,24,28,.85)'; c.fillText(txt, 133, 108); c.fillStyle = '#e9ecea'; c.fillText(txt, 127, 102); });
  const P = [], U = [], N = 6; for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const a = z0 + (z1 - z0) * i / N, b = z0 + (z1 - z0) * (i + 1) / N, u = k => s < 0 ? k / N : 1 - k / N, q = [[a, t0, u(i), 0], [b, t0, u(i + 1), 0], [b, t1, u(i + 1), 1], [a, t1, u(i), 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { const p = skin(S, q[k][0], q[k][1], .1); P.push(p[0] * s, p[1], p[2]); U.push(q[k][2], q[k][3]); } }
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); e.computeVertexNormals();
  g.add(new THREE.Mesh(e, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .7, side: THREE.DoubleSide, depthWrite: false })));
}
function gunTurret(g, x, y, z, k, twin) {
  const M = mats(), T = new THREE.Group(), Q = builder(); Q.tube(0, -.5, 0, 1.9 * k, .6, DARK, 1.9 * k, 12); Q.block(0, 0, -.2, 1.8 * k, 2.4 * k, 2.1 * k, LIGHT, 1.05 * k, 1.5 * k, 0, -.35 * k); T.add(Q.mesh(M.hull));
  const gun = new THREE.Group(), R = builder(); for (const s of twin ? [-.45, .45] : [0]) pipe(R, [s * k, 0, 0], [s * k, 0, 6.2 * k], .15 * k, DARK, 7); gun.add(R.mesh(M.hull)); gun.position.set(0, 1.15 * k, 1.1 * k); T.add(gun); T.position.set(x, y, z); g.add(T);
  return { turret: T, gun, muzzle: 6.3 * k };
}
const windows = (B, hx, y, z0, z1, zf, h = 1.1) => { B.quad([-hx, y, zf], [-hx, y + h, zf - .15], [hx, y + h, zf - .15], [hx, y, zf], BLACK); for (const s of [-1, 1]) B.quad([s * (hx + .04), y, z0], [s * (hx - .05), y + h, z0], [s * (hx - .05), y + h, z1], [s * (hx + .04), y, z1], BLACK); for (let x = -hx; x <= hx + .01; x += hx / 4) B.block(x, y, zf + .03, .07, .05, h, LIGHT); };

// ---------- the missile cruiser: slanted launch tubes down both sides, a pyramid mast under lattice radars ----------
function cruiser(g, i) {
  const M = mats(), B = builder(), C = '#7f898c', L = '#8d979a', S = [[-75, 7.4, 6.6, 5.6], [-60, 8.6, 8, 5.6], [-22, 9.2, 8.6, 5.8], [14, 9.2, 8.2, 6.2], [40, 7.8, 5.6, 7.3], [58, 5, 2.6, 8.8], [69, 2.4, .8, 10], [76, .3, .05, 10.9]];
  B.hull(S, C, DECK, '#7a2a20'); ports(B, S, -66, 52, .55, 3.6); ports(B, S, -30, 30, .3, 5);
  // eight pairs of great tubes, lifted towards the bow on sloping brackets
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = 8 + i * 8.2, y = along(S, z)[3]; for (const q of [0, 2.15]) { const x = s * (5.1 + q * .92 - Math.max(0, i - 2) * .9), y0 = y + .7 + (q ? 0 : .5); pipe(B, [x, y0, z - 5], [x, y0 + 3.5, z + 5.6], 1.02, L, 12, '#6f787b'); for (const e of [-2.4, 2.6]) { const a = (e + 5) / 10.6; pipe(B, [x, y0 + 3.5 * a, z + e - .25], [x, y0 + 3.5 * a + .08, z + e + .25], 1.12, C, 12); } }
    B.tri([s * 8.3, y, z - 3], [s * 8.3, y, z + 5], [s * 8.3, y + 2.6, z + 5], C); B.block(s * 6, y, z + 3.4, 1.9, .3, 2, DARK); }
  // the forward house, the bridge and the tapering mast tower
  B.block(0, 6, 24, 4.2, 17, 4.6, C, 3.8, 16); B.block(0, 10.4, 20, 6.4, 9, 4.2, C, 6, 8.4); B.block(0, 14.6, 21, 7.2, 6.6, 2.5, L, 6.9, 6.1); windows(B, 6.9, 15.3, 16, 27.2, 27.55); B.block(0, 17.1, 19.5, 5.4, 5.2, 2.2, C, 4.6, 4.5);
  B.block(0, 19.3, 18, 4, 4.3, 12.5, C, 1.5, 1.7, 0, -.8); B.block(0, 24, 17.4, 3.6, 3.4, .35, L); B.block(0, 28, 17.3, 3.1, 2.8, .35, L); B.block(0, 31.8, 17.2, 2.2, 2.2, .4, L); pipe(B, [0, 32, 16.6], [0, 41, 16.6], .22, L, 6);
  for (const [y, w] of [[25, 5.4], [29, 4.6]]) for (const s of [-1, 1]) { pipe(B, [0, y, 17.4], [s * w, y + .7, 17.4], .13, L, 4); B.block(s * w, y + .7, 17.4, .3, .3, 1.5, DARK); whip(B, s * w * .7, y + .4, 17.4, 2.6); }
  for (const [x, y, z, r] of [[-5.6, 17.2, 23.4, 1.25], [5.6, 17.2, 23.4, 1.25], [-4.6, 22.2, 16.5, 1.05], [4.6, 22.2, 16.5, 1.05], [0, 19.3, 23.8, 1.5]]) { B.tube(x, y, z, r * .7, .8, DARK, r * .6, 8); B.ball(x, y + .8, z, r, '#a7afb0'); }
  // funnels and the after tower with its second net, then the big tracking dish on its own house
  B.block(0, 6, -4, 6.2, 11, 7.2, C, 5.4, 10); for (const s of [-1, 1]) { B.block(s * 2.9, 13.2, -5, 1.9, 4.4, 4.6, L, 1.6, 3.7, 0, -.8); B.block(s * 2.9, 17.8, -5.8, 1.55, 3.5, .7, BLACK); }
  B.block(0, 13.2, 4.4, 2.3, 2.3, 11, C, .9, .9); B.block(0, 24, 4.4, 1.8, 1.8, .35, L);
  for (const s of [-1, 1]) for (const z of [-12, -2]) { pipe(B, [s * 7.3, 7.7, z], [s * 7.3, 7.7, z + 5.5], .85, z < -5 ? '#b9bdb6' : '#b0572c', 8); B.block(s * 7.3, 5.9, z + 2.7, .2, 1.8, 1, DARK); }
  B.block(0, 5.6, -36, 5.6, 9, 4.4, C, 5, 8.3); B.block(0, 10, -33.5, 2.4, 2.6, 3, L, 1.9, 2); pipe(B, [0, 15.3, -33.6], [0, 15.9, -32.2], 2.7, '#99a2a4', 14); B.ball(0, 13, -33.9, 2.1, '#99a2a4'); B.block(0, 5.6, -50, 4.6, 4.2, 4.6, C, 4.2, 3.8); B.block(0, 7, -54.1, 3.3, .15, 2.7, DARK);
  for (const [x, z] of [[-4, -24], [4, -24], [-5.6, -44], [5.6, -44], [-5, 11], [5, 11]]) { const y = z > 0 ? 13 : 6; B.tube(x, y - 1, z, 1, 1.6, C, .9, 8); B.ball(x, y + .6, z, .95, '#b6bcba'); pipe(B, [x, y + .8, z], [x + Math.sign(x) * 1.9, y + 1, z + .4], .13, DARK, 5); }
  for (let i = -1; i <= 1; i++) for (let k = 0; k < 3; k++) B.tube(i * 2.6, 5.75, -21 - k * 2.5, .95, .35, L, .95, 10);
  for (const s of [-1, 1]) { rail(B, [[s * 8.3, -60], [s * 7.1, -74]], 5.6); rail(B, [[s * 7.4, 42], [s * 4.8, 58], [s * 2.2, 69], [0, 75]], 8.2); whip(B, s * 5, 10.6, -28, 11); whip(B, s * 6, 17, 13, 7); } whip(B, 0, 10.6, 74.5, 5);
  for (const s of [-1, 1]) { const a = skin(S, 66, .72); B.block(a[0] * s, a[1] - 1, 66, .4, 1, 1.9, BLACK); }
  g.add(B.mesh(M.hull)); number(g, S, '10' + (6 + i), 34, 44, .3, .78); plane(12, 14, M.pad, 0, 5.72, -65, g);
  return { ...gunTurret(g, 0, 8.3, 51, 1.15, true), radars: [net(g, 0, 33, 18.2, 4.6, 5), net(g, 0, 25, 4.4, 5.2, 4)], pads: [[0, 5.72, -65]], cells: [[-6, 11, 20], [6, 11, 28], [0, 7, -23]],
    boxes: [[-9.1, 9.1, -4, 6, -75, 42], [-5.6, 5.6, -4, 8.8, 42, 60], [-2.4, 2.4, -1, 10.6, 60, 75], [-8.4, 8.4, 5, 11.5, 2, 39], [-6.8, 6.8, 9, 19, 10, 28], [-3, 3, 19, 33, 13, 22], [-6, 6, 5, 18, -16, 9], [-5.6, 5.6, 5, 11, -54, -27], [-2.5, 2.5, 10, 17, -37, -30]] };
}
// ---------- the stealth frigate: one smooth sloping slab, a radome on a tower, a slim mast ----------
function frigate(g, i) {
  const M = mats(), B = builder(), C = '#8996a0', L = '#9eaab2', S = [[-56, 6.3, 5.6, 5.6], [-40, 7.2, 6.6, 5.6], [-34, 7.4, 6.8, 5.6], [0, 7.6, 6.9, 5.9], [24, 7.1, 5.4, 6.4], [40, 5, 2.8, 7.4], [50, 2.5, 1, 8.3], [57, .25, .05, 9.1]];
  B.hull(S, C, DECK, '#1c2024'); ports(B, S, -52, -40, .6, 3);
  // the slab runs up from the hull without a break and steps down to the gun deck
  B.block(0, 5.7, -11, 7.5, 24, 7.2, L, 6, 22.8); B.block(0, 5.9, 18.5, 7.3, 6.5, 5.2, C, 6.1, 5.2, 0, -.6); B.block(0, 11.1, 16.8, 7.1, 6.4, 2.9, C, 6.6, 5.8); windows(B, 6.72, 11.9, 11.5, 22.6, 23.05, 1.25); B.block(0, 14, 16.4, 6.9, 6.3, .3, L);
  for (const s of [-1, 1]) { B.quad([s * 7.38, 6.6, -31], [s * 6.5, 11.4, -30.6], [s * 6.5, 11.4, -25.4], [s * 7.38, 6.6, -25.4], '#4d4038'); for (let z = -18; z < 8; z += 5.2) B.quad([s * 7.18, 7.7, z], [s * 7.05, 8.4, z], [s * 7.05, 8.4, z + .7], [s * 7.18, 7.7, z + .7], BLACK); }
  B.block(0, 5.8, -35.1, 4.3, .2, 5.4, DARK);
  // funnel block, radome tower, mast, forward radar pedestal
  B.block(0, 12.9, -23, 4.6, 6.2, 5, C, 3.4, 4.8, 0, -.5); B.block(0, 17.9, -23.5, 2.8, 4, .7, BLACK); B.block(0, 12.9, -11, 3.2, 3.6, 10.4, C, 1.9, 2.1, 0, .3); for (const s of [-1, 1]) B.block(s * 3.2, 20, -10.8, 1.9, .6, .35, DARK); B.tube(0, 23.3, -10.7, 2.35, .7, DARK, 2.35, 14); B.ball(0, 24.9, -10.7, 2.75, '#eceeec'); B.tube(0, 23.6, -10.7, 2.1, 1.6, '#eceeec', 2.75, 14);
  B.block(0, 12.9, -.5, 2.1, 3, 14, C, .6, .8, 0, 1); pipe(B, [0, 26.5, .6], [0, 41, .6], .3, L, 7); for (const [y, w] of [[27, 2.9], [32.5, 2.1], [36, 1.1]]) { B.block(0, y, .6, w, .8, .3, L); for (const s of [-1, 1]) { B.block(s * w, y + .3, .6, .22, .22, 1.3, DARK); pipe(B, [0, y - 1.8, .6], [s * w, y, .6], .09, L, 4); } } B.block(0, 40.4, .6, .55, .55, 2.2, DARK, .4, .4);
  B.block(0, 14.2, 9.4, 2.3, 2.8, 7.2, C, 1.3, 1.5); B.block(0, 14.3, 17.5, 1.5, 1.5, 1.8, L, 1, 1); B.ball(0, 16.1, 17.5, 1.05, '#aab4ba');
  B.quad([-4.6, 6.9, 30], [-3.6, 8.5, 26], [3.6, 8.5, 26], [4.6, 6.9, 30], L);
  for (const s of [-1, 1]) { for (let k = 0; k < 2; k++) pipe(B, [s * 1, 13.6, -4.6 - k * 2.4], [s * 6.4, 15.6, -4.6 - k * 2.4], .75, DARK, 8); rail(B, [[s * 6.9, -36], [s * 6.1, -55]], 5.6); rail(B, [[s * 6.5, 27], [s * 4.8, 40], [s * 2.3, 50], [0, 56]], 7); whip(B, s * 5.6, 14.2, 13, 9); whip(B, s * 5.4, 12.8, -29, 5); const a = skin(S, 49, .74); B.block(a[0] * s, a[1] - .6, 49, .3, .6, 1.1, BLACK); }
  g.add(B.mesh(M.hull)); number(g, S, '41' + (2 + i), 31, 41, .28, .78); plane(12, 18, M.pad, 0, 5.74, -45.5, g);
  return { ...gunTurret(g, 0, 8.1, 32.5, 1, false), radars: [net(g, 0, 22, 9.4, 2.9, 3.4)], pads: [[0, 5.74, -45.5]], cells: [[0, 15, -5]],
    boxes: [[-7.5, 7.5, -4, 5.9, -56, 28], [-5.3, 5.3, -4, 7.6, 28, 42], [-2.5, 2.5, -1, 9, 42, 56], [-7, 7, 5, 13, -35, 14], [-6.9, 6.9, 5, 14.2, 11, 25], [-4, 4, 12, 18.5, -29, -17], [-2.9, 2.9, 12, 28, -14, -7.5], [-1.8, 1.8, 12, 30, -3.5, 3], [-2.2, 2.2, 14, 25, 6.6, 12]] };
}
// ---------- the heavy cruiser: a long foredeck of red launch hatches before a stepped mountain of steel ----------
function battlecruiser(g) {
  const M = mats(), B = builder(), C = '#727b75', L = '#87908a', RED = '#8c3a2c', S = [[-86, 9.4, 8.4, 6.6], [-66, 11.4, 10.6, 6.6], [-20, 12.2, 11.4, 6.9], [20, 11.8, 10, 7.4], [46, 9.6, 6.6, 8.4], [66, 6.4, 2.8, 9.9], [79, 3, .8, 11.2], [87, .35, .05, 12.2]];
  B.hull(S, C, DECK, '#5d241c'); ports(B, S, -76, 62, .6, 3.4); ports(B, S, -50, 40, .33, 5); for (const s of [-1, 1]) for (let z = -78; z < 60; z += 6) { const a = skin(S, z, .44, .05), b = skin(S, z + 6, .44, .05); pipe(B, [a[0] * s, a[1], a[2]], [b[0] * s, b[1], b[2]], .16, L, 4); }
  // the red missile deck: twenty slanted hatches and two rows of round ones
  B.block(0, 7.7, 36, 7.4, 14, 1.3, RED, 7, 13.6); for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { B.block(-5 + i * 3.35, 9, 25.6 + k * 4.4, 1.35, 1.8, .4, '#a14a38', 1.2, 1.6); B.block(-5 + i * 3.35, 9.4, 25.6 + k * 4.4, .9, .16, .16, DARK); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.tube(s * 2.6, 9, 54 + k * 2.6, 1.05, .6, L, 1.05, 10);
  // superstructure in steps
  B.block(0, 7, 9, 9.4, 13, 5, C, 8.8, 12.2); B.block(0, 12, 8, 8, 10.4, 4.3, L, 7.4, 9.6); B.block(0, 16.3, 9, 7.2, 7.6, 3.2, C, 6.8, 7); windows(B, 6.85, 17.3, 3.4, 15.8, 16.5); B.block(0, 19.5, 7, 5.6, 6, 4.4, C, 4.6, 4.9); B.block(0, 23.9, 6, 4.1, 4.3, 5, L, 3.1, 3.2); B.block(0, 28.9, 5.6, 2.7, 2.8, 7, C, 1.1, 1.2);
  for (const [y, w] of [[24.5, 6.4], [29, 5]]) for (const s of [-1, 1]) { pipe(B, [0, y, 6], [s * w, y + .6, 6], .16, L, 4); B.block(s * w, y + .6, 6, .4, .4, 1.6, DARK); whip(B, s * w * .72, y + .3, 6, 3.4); } B.block(0, 35.7, 5.6, 2, 2, .4, L); pipe(B, [0, 36, 4.6], [0, 45, 4.6], .22, L, 6);
  B.block(0, 7, -14, 8.2, 9.8, 8, C, 7.2, 8.8); for (const z of [-11, -18]) { B.block(0, 15, z, 4.6, 2.7, 4.2, L, 3.8, 2.2, 0, -.5); B.block(0, 19.2, z - .5, 3.5, 2, .8, BLACK); } B.block(0, 15, -24.5, 2.9, 2.6, 11.5, C, 1.2, 1.1); B.block(0, 26.4, -24.5, 2, 2, .35, L);
  B.block(0, 6.8, -36, 7.4, 12, 5.2, C, 6.6, 11); B.block(0, 12, -34, 3.2, 4, 3.4, L, 2.6, 3.2); pipe(B, [0, 18, -34], [0, 18.8, -36], 2.9, '#98a19b', 14); B.ball(0, 15.3, -33.6, 2.2, '#98a19b');
  for (const [x, y, z, r] of [[-6.4, 19.5, 12.4, 1.7], [6.4, 19.5, 12.4, 1.7], [-7.4, 12, 18, 1.6], [7.4, 12, 18, 1.6], [-4.7, 24, 3, 1.3], [4.7, 24, 3, 1.3], [0, 23.9, 10.6, 1.6], [-5.6, 15, -7, 1.4], [5.6, 15, -7, 1.4]]) { B.tube(x, y - .2, z, r * .75, 1, DARK, r * .65, 8); B.ball(x, y + .8, z, r, '#a3aba4'); }
  for (const [x, z, y] of [[-8.6, 20, 7.4], [8.6, 20, 7.4], [-8.8, -28, 6.8], [8.8, -28, 6.8], [-7.8, -46, 6.7], [7.8, -46, 6.7]]) { B.tube(x, y, z, 1.25, 1.8, C, 1.05, 9); B.ball(x, y + 1.8, z, 1.1, '#b6bcb4'); pipe(B, [x, y + 2.1, z], [x + Math.sign(x) * 2.3, y + 2.3, z + .3], .15, DARK, 5); }
  for (const s of [-1, 1]) { for (const z of [-20, -6]) { pipe(B, [s * 10, 9.6, z], [s * 10, 9.6, z + 7], 1, '#c9cec6', 8); pipe(B, [s * 8.8, 7, z + 1], [s * 10.4, 11.4, z + 1], .14, DARK, 4); pipe(B, [s * 8.8, 7, z + 6], [s * 10.4, 11.4, z + 6], .14, DARK, 4); } rail(B, [[s * 11.2, -66], [s * 9.2, -85]], 6.6); rail(B, [[s * 9.1, 48], [s * 6.2, 66], [s * 2.8, 79], [0, 86]], 9.4); whip(B, s * 7, 12, -43, 10); const a = skin(S, 76, .74); B.block(a[0] * s, a[1] - 1, 76, .4, 1.1, 1.9, BLACK); }
  g.add(B.mesh(M.hull)); number(g, S, '305', 44, 57, .3, .8); plane(16, 20, M.pad, 0, 6.74, -75, g);
  const T = gunTurret(g, 0, 7.3, -54, 1.25, true); T.turret.rotation.y = PI;
  return { ...T, radars: [net(g, 0, 37, 6.6, 5, 5.4), net(g, 0, 27.4, -24.5, 5, 4)], pads: [[0, 6.74, -75]], cells: [[-3, 10, 30], [3, 10, 40], [0, 10, 56]],
    boxes: [[-12, 12, -4, 7.2, -86, 48], [-7.4, 7.4, -4, 10, 48, 68], [-3, 3, -1, 11.8, 68, 86], [-7.4, 7.4, 7, 9.4, 22, 50], [-9, 9, 6, 16.3, -4, 22], [-7.2, 7.2, 16, 24, 0, 17], [-3.4, 3.4, 23, 37, 1.5, 10], [-8, 8, 6, 15.4, -24, -4], [-4.6, 4.6, 15, 20.2, -21, -8], [-2.8, 2.8, 14, 28, -27, -22], [-7.2, 7.2, 6, 12.4, -48, -24], [-3.2, 3.2, 12, 20, -38, -30]] };
}
// ---------- the fast patrol boats that run up and down off the beach ----------
function patrol(g) {
  const M = mats(), B = builder(), C = '#5d666b', S = [[-9, 2.2, 1.9, 1.6], [-3, 2.5, 2.1, 1.7], [3, 2.3, 1.6, 1.9], [7, 1.3, .6, 2.3], [10, .1, .02, 2.7]];
  B.hull(S, C, '#4a5256', '#22262a'); B.block(0, 1.7, .6, 1.7, 2.8, 1.5, C, 1.25, 1.7, 0, -.3); B.quad([-1.35, 2.35, 2.9], [-1.15, 3.05, 2.1], [1.15, 3.05, 2.1], [1.35, 2.35, 2.9], BLACK); for (const s of [-1, 1]) { B.quad([s * 1.56, 2.3, -.8], [s * 1.38, 2.95, -.8], [s * 1.38, 2.95, 1.6], [s * 1.56, 2.3, 1.6], BLACK); B.tube(s * .8, 1.2, -9.3, .35, 1.1, '#dfe2e0', .3, 7); rail(B, [[s * 2.1, -3.4], [s * 2, -8.6]], 1.6); }
  B.quad([-1.5, 2.9, -2.4], [-1.3, 2.6, -6.4], [1.3, 2.6, -6.4], [1.5, 2.9, -2.4], '#9c9686'); B.quad([-1.5, 2.9, -2.4], [-1.9, 1.8, -2.6], [-1.8, 1.8, -6.4], [-1.3, 2.6, -6.4], '#8a8474'); B.quad([1.5, 2.9, -2.4], [1.3, 2.6, -6.4], [1.8, 1.8, -6.4], [1.9, 1.8, -2.6], '#8a8474');
  pipe(B, [-.9, 3.2, -.4], [-.5, 4.9, -.9], .07, LIGHT, 4); pipe(B, [.9, 3.2, -.4], [.5, 4.9, -.9], .07, LIGHT, 4); B.block(0, 4.9, -.9, .9, .3, .1, LIGHT); whip(B, .9, 3.2, -1, 5); B.ball(-.6, 5, -.9, .3, '#e4e6e2');
  B.tube(0, 1.7, -7.6, .15, 1, DARK); pipe(B, [0, 2.8, -7.2], [0, 2.9, -9.4], .07, DARK, 5); g.add(B.mesh(M.hull));
  return { ...gunTurret(g, 0, 2.1, 5, .32, false), radars: [radar(g, 0, 5.2, -.9, .8)], pads: [], cells: [], boxes: [[-2.5, 2.5, -1, 2.1, -9, 7], [-1.3, 1.3, -.5, 2.7, 7, 10], [-1.7, 1.7, 1.7, 3.3, -2.5, 3.4], [-.6, .6, 3, 5.6, -1.4, -.4]] };
}
// an open fast attack boat: planing hull, steering console, two outboards, a heavy machine gun on the bow and two men
function speedboat(g) {
  const M = mats(), B = builder(), C = '#6b7478';
  B.hull([[-5.4, 1.35, 1.2, .95], [-1, 1.5, 1.3, 1], [2.4, 1.25, .8, 1.2], [4.6, .62, .22, 1.45], [5.9, .05, .01, 1.65]], C, '#3d4447', '#22262a');
  for (const s of [-1, 1]) { pipe(B, [s * 1.38, 1.05, -5.2], [s * 1.5, 1.1, -1], .13, '#2b3033', 6); pipe(B, [s * 1.5, 1.1, -1], [s * 1.24, 1.3, 2.4], .13, '#2b3033', 6); pipe(B, [s * 1.24, 1.3, 2.4], [s * .1, 1.72, 5.8], .12, '#2b3033', 6); // the rubber rail
    B.block(s * .55, .5, -5.75, .24, .3, 1.15, '#1c2022', .2, .26); B.block(s * .55, 1.65, -5.72, .27, .4, .35, '#2f3639', .2, .3); B.block(s * .55, .96, -3.1, .3, .32, .45, '#4b3c2c'); }
  B.block(0, 1, -.6, .55, .3, .95, C, .5, .22); B.quad([-.5, 1.95, -.4], [-.42, 2.4, -.62], [.42, 2.4, -.62], [.5, 1.95, -.4], BLACK); B.block(0, 1, -2.1, .6, .25, .5, '#4b3c2c'); // console, windscreen, bench
  for (const s of [-1, 1]) pipe(B, [s * .9, 1, -4.4], [s * .9, 2.7, -4.6], .05, DARK, 5); pipe(B, [-.9, 2.7, -4.6], [.9, 2.7, -4.6], .05, DARK, 5); whip(B, .9, 2.7, -4.6, 2.2); B.tube(0, 1.15, 3, .13, .95, DARK, .08, 8); // mast, gun post
  g.add(B.mesh(M.hull)); const gun = new THREE.Group(), G = builder(); G.block(0, -.09, .1, .09, .36, .2, DARK); pipe(G, [0, .03, .4], [0, .03, 1.75], .035, '#24282a', 7); pipe(G, [0, .03, .45], [0, .03, 1], .055, '#33383a', 7); G.block(.2, -.12, .1, .1, .15, .22, '#56583c'); for (const s of [-1, 1]) { G.quad([s * .09, -.2, .5], [s * .5, -.2, .42], [s * .5, .32, .42], [s * .09, .36, .5], C); pipe(G, [s * .07, 0, -.26], [s * .1, .05, -.42], .02, '#24282a', 5); }
  gun.add(G.mesh(M.hull)); gun.position.set(0, 2.25, 3); gun.rotation.order = 'YXZ'; g.add(gun);
  const crew = [[0, 1.12, 2.15], [0, 1, -1.45]].map(([x, y, z]) => { const c = makeChar('merc'); scene.remove(c.g); c.g.position.set(x, y, z); g.add(c.g); c.target = true; for (let i = 0; i < 12; i++) stepGait(c, 0, .1); if (c.gun) c.gun.visible = false; return c; });
  return { gun1: gun, crew, radars: [], pads: [], cells: [], boxes: [[-1.5, 1.5, -.5, 1.3, -5.9, 3.5], [-.8, .8, -.3, 1.6, 3.5, 5.8], [-.6, .6, 1, 2.8, -2, 2.6]] };
}
function carrier(g) {
  const M = mats(), B = builder(), Y = 14;
  B.hull([[-84, 13.2, 11.5, Y], [-70, 13.5, 12, Y], [-20, 13.5, 12.2, Y], [30, 13.5, 11.2, Y], [54, 13.2, 7.4, Y], [70, 12, 3.6, Y], [80, 9.4, 1.2, Y], [84, 7, .3, Y]], GREY, DECK);
  // stern gate, side lift, openings along the hangar deck
  B.block(0, 1.2, -84.1, 8.5, .15, 7.6, BLACK); B.block(0, 9.6, -84.1, 11, .15, 2, DARK);
  for (const s of [-1, 1]) { for (const z of [-58, -36, 8, 34]) B.block(s * 12.55, 7.4, z, .55, 4.6, 3.4, BLACK, .9, 4.6, s * .2); for (let z = -76; z < 52; z += 6) B.block(s * 13.35, 12, z, .2, .5, .5, BLACK); B.block(s * 14.1, 12.9, -14, 1, 40, .5, DARK); rail(B, [[s * 13.4, -83], [s * 13.4, 54], [s * 12, 70]], Y); }
  B.block(15.5, 13.4, -52, 2.4, 7.5, .6, DARK);
  // the island, along the starboard edge
  B.block(10, Y, 2, 3, 22, 7, GREY, 2.7, 21); B.block(10, Y + 7, 6, 2.6, 13, 4.4, LIGHT, 2.3, 12); B.block(10, Y + 11.4, 11, 2.1, 5, 2.4, GREY, 1.9, 4.5);
  for (const [y, z0, z1, hx] of [[Y + 8.6, -5, 18, 2.52], [Y + 12.1, 6.6, 15.4, 2.06]]) for (const s of [-1, 1]) B.quad([10 + s * hx, y, z0], [10 + s * (hx - .06), y + 1.2, z0], [10 + s * (hx - .06), y + 1.2, z1], [10 + s * hx, y, z1], BLACK);
  B.quad([8, Y + 12.1, 15.97], [8.05, Y + 13.3, 15.75], [11.95, Y + 13.3, 15.75], [12, Y + 12.1, 15.97], BLACK);
  for (const z of [-12, 1]) { B.block(10, Y + 7, z - 1, 2, 3, 5.6, GREY, 1.6, 2.3, 0, -.6); B.block(10, Y + 12.6, z - 1.6, 1.6, 2.3, .9, BLACK); }
  for (const [z, h] of [[3, 15], [9.5, 11]]) { B.tube(10, Y + 11, z, .5, h, LIGHT, .2, 7); for (const q of [.45, .68, .9]) B.block(10, Y + 11 + h * q, z, 3 - q * 2, .15, .2, LIGHT); }
  B.ball(10, Y + 13.8, 13, 1.5, '#d9dcda'); B.ball(10, Y + 11.4, -4.5, 1.3, '#d9dcda');
  for (const [x, z] of [[10, 62], [-10, -80], [11, -78]]) { B.tube(x, Y, z, 1.1, 1, GREY); B.tube(x, Y + 1, z, .8, 1.4, '#e4e6e2'); B.ball(x, Y + 2.4, z, .8, '#e4e6e2'); }
  for (const z of [-30, -25, -66]) B.block(11, Y, z, 1, 1.8, 1.3, '#c9a63a', .9, 1.6); // deck tractors
  g.add(B.mesh(M.hull)); plane(20, 160, M.deck, -2.6, Y + .06, -3, g).material.map.anisotropy = 4;
  return { radars: [radar(g, 10, Y + 24, 3, 2.9), radar(g, 10, Y + 20.5, 9.5, 2)], pads: [[-7, Y + .06, 24], [-7, Y + .06, -34]], cells: [[-9, Y, 66]],
    boxes: [[-13.4, 13.4, -4, Y, -84, 62], [-10, 10, 2, Y, 62, 80], [7, 13, Y, Y + 7, -20, 24], [7.4, 12.6, Y + 7, Y + 13.4, -14, 19]] };
}
function parkHeli(s, i) {
  const H = makeHeli(), [x, y, z] = s.pads[i]; scene.remove(H.g); tint(H.g); H.g.position.set(x, y + 2.35, z); H.g.rotation.y = s.k === 'lhd' ? .25 : 0; s.g.add(H.g);
  H.g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } });
  return { H, t: 0 };
}
const _tm = new Map();
function tint(g) { g.traverse(o => { if (!o.isMesh || !o.material) return; if (!_tm.has(o.material)) { const m = o.material.clone(); m.color?.multiplyScalar(.55); m.color?.lerp(new THREE.Color(0x59606a), .4); _tm.set(o.material, m); } o.material = _tm.get(o.material); }); }

// ---------- fast boats: two or three at a time race in from the open sea, weave along the beach and rake it ----------
const fastPool = []; let fastT = 45;
const gradS = (x, z, o) => { const e = 8; return o.set(seaDist(x + e, z) - seaDist(x - e, z), 0, seaDist(x, z + e) - seaDist(x, z - e)).normalize(); }; // points out to sea
const _g1 = new THREE.Vector3(), _g2 = new THREE.Vector3(), _t = new THREE.Vector3();
function spawnFast(n = 2) {
  const P = player.pos; let S = null;
  for (let i = 0; i < 900 && !S; i++) { const a = rnd(0, PI * 2), r = rnd(180, 340), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (Math.abs(x) < 600 && Math.abs(z) < 600 && seaDist(x, z) > 48 && !ships.some(s => !s.small && Math.hypot(s.x - x, s.z - z) < s.L * .7)) S = [x, z]; }
  if (!S) return 0;
  for (let i = 0; i < n; i++) {
    let s = fastPool.find(s => !ships.includes(s)); if (!s) { const g = new THREE.Group(), K = KIND.fb; s = { k: 'fb', g, ...K.make(g) }; g.rotation.order = 'YXZ'; scene.add(g); const f = plane(K.W * 2.2, K.L * 1.25, mats().foam, 0, .3, -.6, g); f.renderOrder = 1; s.foam = f; s.parked = []; fastPool.push(s); }
    const K = KIND.fb, x = S[0] + i * 11, z = S[1] + i * 9, yaw = Math.atan2(P.x - x, P.z - z);
    Object.assign(s, { small: true, fast: true, name: K.name, hp: K.hp, mhp: K.hp, L: K.L, W: K.W, alive: true, ship: true, sink: 0, told: false, x, z, yaw, v: 13, bank: 0, pos: new THREE.Vector3(x, seaY - 2.6, z), fires: [], stage: 0, ph: rnd(0, 6), side: i % 2 ? 1 : -1, aimT: 0, goal: new THREE.Vector3(x, 0, z), gunT: rnd(2, 4), rktT: rnd(9, 16), burst: 0, sp: 0 });
    s.g.visible = s.foam.visible = true; for (const c of s.crew) c.g.visible = true; s.g.position.set(x, seaY, z); s.g.rotation.set(0, yaw, 0); s.g.updateMatrixWorld(true); ships.push(s);
  }
  feed('🚤 زوارق سريعة للعدو تهاجم من البحر!'); say('زوارق من البحر! اضربوها قبل أن تقترب'); return n;
}
function fastBoat(s, dt, T, P, far) {
  if ((s.aimT -= dt) <= 0) { s.aimT = .4; _t.set(P.x, 0, P.z); for (let i = 0; i < 8; i++) { const d = 40 - seaDist(_t.x, _t.z); if (Math.abs(d) < 3) break; _t.addScaledVector(gradS(_t.x, _t.z, _g1), clamp(d, -60, 60)); } gradS(_t.x, _t.z, _g1); const w = Math.sin(T * .17 * s.side + s.ph) * 58; s.goal.set(_t.x - _g1.z * w, 0, _t.z + _g1.x * w); } // weaving up and down the beach in front of you
  let hx = s.goal.x - s.x, hz = s.goal.z - s.z; const D = Math.hypot(hx, hz) || 1; hx /= D; hz /= D;
  const ah = seaDist(s.x + Math.sin(s.yaw) * 16, s.z + Math.cos(s.yaw) * 16); if (ah < 24) { gradS(s.x, s.z, _g2); const k = clamp((24 - ah) / 9, 0, 3); hx += _g2.x * k; hz += _g2.z * k; } // never up on to the sand
  for (const o of ships) { if (o === s || !o.g.visible) continue; const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz) || 1, R = o.small ? 13 : o.L * .62; if (d < R) { const k = (1 - d / R) * 4; hx += dx / d * k; hz += dz / d * k; } }
  const e = Math.atan2(hx, hz) - s.yaw, q = Math.atan2(Math.sin(e), Math.cos(e)), turn = clamp(q * 1.6, -.95, .95); s.yaw += turn * dt; s.bank += (turn * .34 - s.bank) * Math.min(1, dt * 3); s.v += ((D > 70 ? 17 : 11) * (1 - Math.abs(turn) * .25) - s.v) * Math.min(1, dt);
  const nx = s.x + Math.sin(s.yaw) * s.v * dt, nz = s.z + Math.cos(s.yaw) * s.v * dt; if (seaDist(nx, nz) > 7) { s.x = nx; s.z = nz; } else s.v = 3; s.pos.set(s.x, seaY - 2.6, s.z);
  s.g.position.set(s.x, seaY + .1 + Math.abs(Math.sin(T * 3.1 + s.ph)) * .28, s.z); s.g.rotation.set(-.09 + Math.sin(T * 3.1 + s.ph) * .05, s.yaw, -s.bank); s.foam.position.y = .35;
  if ((s.sp -= dt) < 0) { s.sp = far * .5; for (const k of [-1, 1]) puff(_b.set(s.x - Math.sin(s.yaw) * 5 + Math.cos(s.yaw) * k, seaY + .25, s.z - Math.cos(s.yaw) * 5 - Math.sin(s.yaw) * k), { color: 0xe9f1f1, size: rnd(.9, 1.5), life: 1.3, grow: 2, op: .55, vel: new THREE.Vector3(Math.cos(s.yaw) * k * 2, rnd(.6, 1.6), -Math.sin(s.yaw) * k * 2) }); }
  // the bow gun, then now and then a rocket
  const dP = Math.hypot(P.x - s.x, P.z - s.z), vis = (later.sight ?? 1) * 185; if (!player.alive || dP > vis) return;
  const a = Math.atan2(P.x - s.x, P.z - s.z) - s.yaw, w = Math.atan2(Math.sin(a), Math.cos(a)); s.gun1.rotation.y += Math.atan2(Math.sin(w - s.gun1.rotation.y), Math.cos(w - s.gun1.rotation.y)) * Math.min(1, dt * 5); s.gun1.rotation.x = -Math.atan2(P.y + 1 - seaY - 2.2, dP); { const c = s.crew[0].g, r = s.gun1.rotation.y; c.rotation.y = r; c.position.set(-Math.sin(r) * .85, 1.12, 3 - Math.cos(r) * .85); }
  if ((s.gunT -= dt) <= 0) {
    if (s.burst <= 0) { s.burst = 7; s.clear = los(_a.set(s.x, seaY + 2.4, s.z).clone(), _w.set(P.x, P.y + 1.2, P.z).clone()); if (!s.clear && Math.random() < .5) { s.burst = 0; s.gunT = 1.2; return; } }
    s.gunT = --s.burst > 0 ? .11 : rnd(1.8, 3.2); const m = new THREE.Vector3(0, .03, 1.8).applyMatrix4(s.gun1.matrixWorld), k = 1 + dP * .022, h = new THREE.Vector3(P.x + rnd(-k, k), P.y + rnd(-.2, 1.9), P.z + rnd(-k, k));
    arcTracer([m, h], 420, .07); puff(m, { color: 0xffb050, size: .8, life: .05, add: true }); sfx('gun', dP, .8, [800, .14, 1]); if (s.clear) { sup.v = Math.min(1, sup.v + .05); if (Math.random() < clamp(.17 - dP * .0007, .03, .15) * [1, .75, .5][player.stance || 0]) hurtPlayer(8, m); }
  }
  if ((s.rktT -= dt) <= 0) { s.rktT = rnd(14, 22); const m = new THREE.Vector3(0, 2.4, -1).applyMatrix4(s.g.matrixWorld), t = new THREE.Vector3(P.x + rnd(-6, 6), 0, P.z + rnd(-6, 6)); t.y = hAt(t.x, t.z) + .6 + .6 * (dP / 80) ** 2; later.fireRocket(m, t.sub(m).normalize(), false, 80, 90, 4.5); sfx('gun', dP, 1.1, [500, .35, 1]); }
}
function updateFast(dt) {
  for (let i = ships.length - 1; i >= 0; i--) if (ships[i].fast && !ships[i].g.visible) ships.splice(i, 1);
  if ((fastT -= dt) > 0) return; fastT = rnd(75, 105); if (alive().length && !ships.some(s => s.fast && s.alive)) spawnFast(Math.random() < .4 && !isTouch ? 3 : 2);
}
// ---------- the fleet of this battle ----------
function resetNavy() {
  for (const s of ships) s.g.visible = false; ships.length = 0;
  if (!LV.navy || later.net?.on) return;
  LV.navy.forEach(([k, x, z, yaw], i) => {
    const K = KIND[k]; let s = resetNavy.made?.[i];
    if (!s) { const g = new THREE.Group(); s = { k, g, ...K.make(g, i) }; if (NIGHT) s.lights = shipLights(g, K.L, K.W); const f = plane(K.W * 2.15, K.L * 1.13, mats().foam, 0, .16, 0, g); s.foam = f; f.rotation.z = 0; if (K.small) f.position.y = .5; f.renderOrder = 1; g.rotation.order = 'YXZ'; scene.add(g); (resetNavy.made ||= [])[i] = s; s.parked = s.pads.map(() => null); }
    Object.assign(s, { small: !!K.small, hx: x, hz: z, name: K.name, hp: K.hp, mhp: K.hp, L: K.L, W: K.W, y0: yaw, alive: true, ship: true, sink: 0, x, z, yaw, pos: new THREE.Vector3(x, seaY + 6, z), fires: [], stage: 0, misT: 14 + i * 13 + rnd(0, 6), gunT: 9 + i * 6 + rnd(0, 5), ph: i * 2.1 });
    s.g.visible = true; s.g.position.set(x, seaY, z); s.g.rotation.set(0, yaw, 0); s.g.updateMatrixWorld(true); s.foam.visible = true; for (const p of s.parked) if (p) { p.t = 0; p.H.g.visible = true; }
    if (s.turret) s.turret.rotation.y = k === 'bc' ? PI : 0; ships.push(s);
  });
  squadT = 9; lastPad = 0; fastT = rnd(38, 52);
}
const alive = () => ships.filter(s => s.alive && !s.small), big = () => ships.filter(s => !s.small); // the patrol boats are extra: the mission counts the warships
const toLocal = (s, p, out) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = p.x - s.x, z = p.z - s.z; out.x = x * c - z * n; out.y = p.y - s.g.position.y; out.z = x * n + z * c; return out; };
const toWorld = (s, x, y, z, out) => { s.g.updateMatrixWorld(); return out.set(x, y, z).applyMatrix4(s.g.matrixWorld); };
// the first ship along a ray (d is a unit vector): distance, or Infinity
function rayShip(o, d, maxT) {
  let best = Infinity, hit = null;
  for (const s of ships) {
    if (!s.g.visible || s.sink > 14) continue;
    const ox = s.x - o.x, oz = s.z - o.z, t = ox * d.x + oz * d.z; if (t < -s.L || t - s.L > maxT || Math.hypot(ox - d.x * t, oz - d.z * t) > s.L * .62 && Math.hypot(ox, oz) > s.L) continue;
    toLocal(s, o, _o); const c = Math.cos(s.yaw), n = Math.sin(s.yaw); _d.x = d.x * c - d.z * n; _d.y = d.y; _d.z = d.x * n + d.z * c;
    for (const [x0, x1, y0, y1, z0, z1] of s.boxes) { const q = rayBox(_o, _d, x0, x1, y0, y1, z0, z1); if (q < best && q <= maxT) { best = q; hit = s; } }
  }
  return { t: best, obj: hit };
}
// a rocket moved from a to b: where it met a ship, or null
function shipHit(a, b) { if (!ships.length) return null; const L = a.distanceTo(b); if (L < 1e-4) return null; _w.subVectors(b, a).divideScalar(L); const r = rayShip(a, _w, L + .4); return r.obj ? a.clone().addScaledVector(_w, Math.max(0, r.t - .2)) : null; }
// any blast near a hull wounds the ship
function shipBlast(p, radius, dmg, byPlayer) {
  if (!byPlayer || dmg <= 0 || radius < 3) return;
  for (const s of ships) {
    if (!s.alive) continue; toLocal(s, p, _o); let d = 1e9;
    for (const [x0, x1, y0, y1, z0, z1] of s.boxes) d = Math.min(d, Math.hypot(Math.max(x0 - _o.x, 0, _o.x - x1), Math.max(y0 - _o.y, 0, _o.y - y1), Math.max(z0 - _o.z, 0, _o.z - z1)));
    if (d < radius * .6) hurtShip(s, dmg * (1 - d / radius), _o);
  }
}
// bullets: a rifle barely marks a warship, the heavy guns chew through her, and a patrol boat cannot take much of either
const SHOT = { heavy: 5, zu: 10, amr: 24, sn: 4, pkm: 1.6, pk: 1.6 };
function shipShot(s, p, kind) {
  puff(p, { color: 0xffe0a0, size: kind === 'zu' ? 1.6 : .8, life: .1, add: true }); if (Math.random() < .3) puff(p, { color: 0x4a4642, size: 1.1, life: .9, grow: 2, op: .5, vel: new THREE.Vector3(.8, 1.6, 0) });
  toLocal(s, p, _o); hurtShip(s, (SHOT[kind] || .5) * (s.small ? 7 : 1), _o);
}
function hurtShip(s, dmg, at) {
  if (!s.alive) return;
  s.hp -= dmg; later.__set_crossHitT?.(.14); if (s.small && dmg < 60 && s.hp > 0) return;
  const fire = dmg > 60 || !s.small && (s.hp < s.mhp * .7 && s.stage < 1 || s.hp < s.mhp * .35 && s.stage < 2); // enough holes and something catches fire
  if (fire) { shipBoom(toWorld(s, at.x, Math.max(1.5, at.y), at.z, new THREE.Vector3()), clamp(5 + dmg / 90, 6, 11)); s.fires.push({ x: clamp(at.x, -s.W * .4, s.W * .4), y: Math.max(2, at.y), z: at.z, e: 0, k: clamp(dmg / 300, .5, 1.3) }); if (s.fires.length > 4) s.fires.splice(1, 1); }
  const st = s.hp <= 0 ? 3 : s.hp < s.mhp * .35 ? 2 : s.hp < s.mhp * .7 ? 1 : 0;
  if (st > s.stage && st < 3 && !s.small) { feed(st === 1 ? '🔥 اشتعلت النار في ' + s.name : '🔥 ' + s.name + ' على وشك الانفجار!'); if (st === 2) blast(s, 15); }
  s.stage = Math.max(s.stage, st);
  if (s.hp <= 0) { s.alive = false; s.sink = .01; s.boom = 0; s.nb = 0; s.side = Math.sign(at.x) || 1; player.kills++; feed(s.small ? '💥 تدمير ' + s.name : '💥 إصابة مخزن الذخيرة في ' + s.name + '!'); if (!s.small) say('انفجار في ' + s.name + '! الله أكبر'); }
}
// a real ship explosion: white flash, a rolling fireball that cools into black smoke, burning pieces trailing off
function shipBoom(p, R) {
  puff(p, { color: 0xfff2d0, size: R * 4, life: .16, grow: .4, add: true }); puff(p, { color: 0xff9a3c, size: R * 5.5, life: .5, grow: .3, op: .55, add: true });
  const n = isTouch ? 10 : 17;
  for (let i = 0; i < n; i++) { const a = rnd(0, PI * 2), u = rnd(0, 1), v = R * rnd(.5, 1.5);
    puff(_b.set(p.x + Math.cos(a) * R * .25, p.y + u * R * .3, p.z + Math.sin(a) * R * .25), { color: i % 3 ? 0xff8420 : 0xffc24a, hot: 2.6, to: i % 2 ? 0x17130f : 0x2b241f, cool: rnd(.22, .42), bill: true, size: R * rnd(.55, 1), life: rnd(2.6, 5), grow: 1.5, drag: 1.3, op: 1, vel: new THREE.Vector3(Math.cos(a) * v * (1 - u * .6), v * (.35 + u), Math.sin(a) * v * (1 - u * .6)) }); }
  for (let i = 0; i < 5; i++) { const a = rnd(0, PI * 2), vx = Math.cos(a) * R * rnd(.8, 1.8), vz = Math.sin(a) * R * rnd(.8, 1.8), vy = R * rnd(1.6, 2.8); // arcs of burning wreckage
    for (let k = 1; k < 7; k++) { const t = k * .22; puff(_b.set(p.x + vx * t, p.y + vy * t - 7 * t * t, p.z + vz * t), { color: 0xffa040, hot: 2, to: 0x3a332d, cool: .3, bill: true, size: R * .16 * (1.3 - k * .1), life: rnd(1.1, 1.9), grow: 1.6, delay: t * .8, op: .9 }); } }
}
function blast(s, r, x = rnd(-.3, .3) * s.W, y = s.small ? 2 : rnd(5, 12), z = rnd(-.4, .4) * s.L) {
  toWorld(s, x, y, z, _a); const q = _a.clone(); shipBoom(q, r); debris(q, 8, r); sfx('boom', camera.position.distanceTo(q) * .6, 1.6);
}
// white water thrown up by anything that bursts on the sea
function splash(x, z, r) {
  for (let i = 0; i < 9; i++) puff(_b.set(x + rnd(-.25, .25) * r, seaY + rnd(0, .4) * r, z + rnd(-.25, .25) * r), { color: 0xdfe9ea, size: r * rnd(.35, .6), life: rnd(.9, 1.6), grow: 1.5, op: .8, vel: new THREE.Vector3(rnd(-1, 1), r * rnd(.9, 2), rnd(-1, 1)) });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; puff(_b.set(x + Math.cos(a) * r * .3, seaY + .5, z + Math.sin(a) * r * .3), { color: 0xcfdcdd, size: r * .35, life: rnd(1, 1.7), grow: 2.4, op: .55, vel: new THREE.Vector3(Math.cos(a) * r, .6, Math.sin(a) * r) }); }
}
// where the next helicopter lifts off: the carrier first
let lastPad = 0;
function navyPad() {
  const L = alive().filter(s => s.stage < 2).sort((a, b) => (b.k === 'lhd') - (a.k === 'lhd')); if (!L.length) return null;
  const n = lastPad++, s = L[n % 3 === 2 ? L.length - 1 : 0], i = n % s.pads.length, [x, y, z] = s.pads[i], p = s.parked[i];
  if (p) { p.H.g.visible = false; p.t = 45; }
  feed('🚁 مروحية تُقلع من ' + s.name + '!'); say('مروحية تقلع من البارجة! جهّزوا الأرض-جو');
  return { pos: toWorld(s, x, y + 2.35, z, new THREE.Vector3()), yaw: s.yaw + (p ? p.H.g.rotation.y : 0), tint };
}
function launchCruise(s, P) {
  const [x, y, z] = s.cells[Math.random() * s.cells.length | 0], S = toWorld(s, x, y, z, new THREE.Vector3());
  const a = rnd(0, PI * 2), r = rnd(5, 17), T = new THREE.Vector3(P.x + Math.cos(a) * r, 0, P.z + Math.sin(a) * r); if (hAt(T.x, T.z) < seaY) T.set(P.x, 0, P.z); T.y = hAt(T.x, T.z);
  const dist = Math.hypot(T.x - S.x, T.z - S.z), m = missileMesh(); m.scale.setScalar(.75); m.position.copy(S);
  missiles.push({ m, S, T, H: clamp(dist * .42, 70, 170), ft: clamp(dist / 48, 6, 10), t: 0, byPlayer: false, team: 'enemy' });
  for (let i = 0; i < 16; i++) puff(_b.copy(S).add(_w.set(rnd(-3, 3), rnd(-1, 4), rnd(-3, 3))), { color: i % 3 ? 0xe2dccf : 0xb7ab98, size: rnd(3, 5.5), life: rnd(2.5, 4.5), grow: 2.6, op: .6, vel: new THREE.Vector3(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)) });
  for (let i = 0; i < 6; i++) puff(_b.copy(S).add(_w.set(rnd(-1, 1), rnd(0, 4), rnd(-1, 1))), { color: 0xffa040, size: rnd(2.5, 4.5), life: .6, add: true });
  const pd = camera.position.distanceTo(S); sfx('boom', pd, 1.1); setTimeout(() => sfx('jet', pd * .6, .8), 300);
  feed('🚀 ' + s.name + ' أطلقت صاروخًا! ابتعد عن الدخان الأحمر'); say('صاروخ من البحر! ابتعد عن الدخان الأحمر');
}
function shellShore(s, P) { // the bow gun: a low arc on to the beach
  const a = rnd(0, PI * 2), r = rnd(9, 26), T = _b.set(P.x + Math.cos(a) * r, 0, P.z + Math.sin(a) * r); T.y = hAt(T.x, T.z);
  s.turret.rotation.y = Math.atan2(T.x - s.x, T.z - s.z) - s.yaw; s.turret.updateMatrixWorld(true);
  const from = new THREE.Vector3(0, .1, s.muzzle).applyMatrix4(s.gun.matrixWorld), dx = T.x - from.x, dz = T.z - from.z, D = Math.hypot(dx, dz), v = 120, G = 9.8, t = D / v, vy = (T.y - from.y) / t + .5 * G * t, d = new THREE.Vector3(dx / D * v, vy, dz / D * v), sp = d.length();
  s.gun.rotation.x = -clamp(Math.atan2(vy, v), 0, .6);
  const p = later.fireRocket(from, d.divideScalar(sp), false, sp, s.small ? 45 : 110, s.small ? 2.6 : 5); p.grav = G; p.shell = true;
  puff(from, { color: 0xffd080, size: s.small ? 2 : 6, life: .12, add: true }); for (let i = 0; i < 6; i++) puff(_w.copy(from).addScaledVector(d, i * .9), { color: 0xa9a59c, size: rnd(2, 3.4) * (s.small ? .35 : 1), life: rnd(1.2, 2.2), grow: 2, op: .55 });
  sfx('gun', camera.position.distanceTo(from) * .5, 1.5, [300, .5, 1.6]);
}
// the squad's rocket men: a rocket at the nearest ship every now and then, aimed above it for the drop
let squadT = 9;
function squadRockets(dt) {
  if ((squadT -= dt) > 0) return; squadT = rnd(8, 13);
  const men = npcs.filter(n => n.team === 'ally' && n.alive && !n.downed && !n.seated), L = alive(); if (!men.length || !L.length) return;
  const n = men[Math.random() * men.length | 0], s = L.sort((a, b) => a.pos.distanceTo(n.pos) - b.pos.distanceTo(n.pos))[0], D = s.pos.distanceTo(n.pos);
  if (D > 440) return; const from = new THREE.Vector3(n.pos.x, n.pos.y + 1.65, n.pos.z), T = toWorld(s, 0, rnd(4, 9), rnd(-.3, .3) * s.L, new THREE.Vector3());
  if (!los(from, _a.copy(T).lerp(from, .08).clone())) { squadT = 3; return; }
  const v = 95, t = from.distanceTo(T) / v; T.y += .6 * t * t; T.add(_w.set(rnd(-1, 1), rnd(-.5, .7), rnd(-1, 1)).multiplyScalar(D * .012));
  n.yaw = Math.atan2(T.x - n.pos.x, T.z - n.pos.z); const d = T.sub(from).normalize();
  const p = later.fireRocket(from.addScaledVector(d, .9), d, true, v, 170, 6); p.mate = n.name;
  for (let i = 0; i < 6; i++) puff(_w.copy(from).addScaledVector(d, -1.6), { color: 0xcfc8bb, size: rnd(.6, 1.2), life: rnd(.8, 1.5), grow: 2.4, op: .6 });
  sfx('gun', camera.position.distanceTo(from), 1.2, [500, .35, 1]); feed('🚀 ' + n.name + ' أطلق صاروخًا على ' + s.name);
}
function updateNavy(dt) {
  if (!ships.length) return; updateFast(dt);
  const T = performance.now() / 1000, P = player.vehicle ? player.vehicle.pos : player.pos, far = isTouch ? .42 : .26;
  // the helicopters standing on deck appear once their model has loaded, one a frame
  outer: for (const s of ships) for (let i = 0; i < s.pads.length; i++) { const p = s.parked[i]; if (!p) { if (later.heliReady) { s.parked[i] = parkHeli(s, i); break outer; } } else if (p.t > 0 && (p.t -= dt) <= 0) p.H.g.visible = s.alive; }
  for (const s of ships) {
    if (!s.g.visible) continue;
    if (s.lights) s.lights.visible = s.alive && (s.stage < 2 || Math.sin(T * 23 + s.ph) > .3); // they flicker once she is badly hit, and go out with her
    for (const r of s.radars) if (s.alive) r.rotation.y += dt * 1.3;
    const burn = s.alive ? 0 : s.sink;
    if (s.alive && s.fast) fastBoat(s, dt, T, P, far);
    else if (s.alive && s.small) { // a racetrack off the beach at speed, bow up
      const w = T * .16 + s.ph, R = 34, x = s.hx + Math.sin(w) * R * 1.5 * Math.cos(s.y0) + Math.sin(w * 2) * R * .4 * Math.sin(s.y0), z = s.hz - Math.sin(w) * R * 1.5 * Math.sin(s.y0) + Math.sin(w * 2) * R * .4 * Math.cos(s.y0), dx = x - s.x, dz = z - s.z;
      if (dx * dx + dz * dz > 1e-7 && dx * dx + dz * dz < 9) { const y = Math.atan2(dx, dz); s.yaw += Math.atan2(Math.sin(y - s.yaw), Math.cos(y - s.yaw)) * Math.min(1, dt * 3); } s.x = x; s.z = z; s.pos.set(x, seaY + 2, z);
      s.g.position.set(x, seaY + Math.sin(T * 1.7 + s.ph) * .18, z); s.g.rotation.set(-.06 + Math.sin(T * 2.1 + s.ph) * .03, s.yaw, Math.sin(T * 1.3 + s.ph) * .05);
      if ((s.sp = (s.sp || 0) - dt) < 0) { s.sp = far * 1.3; puff(_b.set(x - Math.sin(s.yaw) * 10, seaY + .3, z - Math.cos(s.yaw) * 10), { color: 0xe4eeee, size: 1.6, life: 1.6, grow: 2, op: .5 }); }
      if (player.alive && (s.gunT -= dt) <= 0) { s.gunT = rnd(8, 14); if (P.distanceTo(s.pos) < 300) shellShore(s, P); }
    } else if (s.alive) { // riding the swell, listing a little once badly hit
      s.g.position.y = seaY + Math.sin(T * .5 + s.ph) * .22 - s.stage * .35; s.g.rotation.x = Math.sin(T * .37 + s.ph) * .005; s.g.rotation.z = Math.sin(T * .43 + s.ph) * .012 + s.stage * .022;
      if (s.stage < 2 && player.alive) {
        if ((s.misT -= dt) <= 0) { s.misT = rnd(34, 50); if (P.distanceTo(s.pos) < 620) launchCruise(s, P); }
        if (s.turret && (s.gunT -= dt) <= 0) { s.gunT = rnd(13, 21); if (P.distanceTo(s.pos) < 520) shellShore(s, P); }
      }
    } else { // magazines going up, then she rolls over and slides under by the stern
      s.sink += dt; const k = s.sink;
      if (k > s.boom && s.nb < (s.small ? 2 : 7)) { s.boom = k + rnd(.35, .85); blast(s, s.small ? 7 : s.nb === 3 ? 30 : rnd(12, 17)); if (s.nb === 3) { toWorld(s, 0, 8, 0, _a); debris(_a, 20, 26); __set_shake(Math.max(shake, clamp(1.5 - camera.position.distanceTo(_a) / 420, .2, 1))); } s.nb++; }
      const q = clamp((k - 2.5) / (s.small ? 6 : 20), 0, 1), e = q * q * (3 - 2 * q); s.g.rotation.x = -e * .34; s.g.rotation.z = (s.stage * .022) + s.side * -e * .62; s.g.position.y = seaY - .8 - e * 1.4 - Math.max(0, k - 11) ** 1.55 * .9; s.foam.visible = k < 6;
      if (k > 4 && k < 30 && Math.random() < dt * 9) { const a = rnd(-.45, .45) * s.L; puff(_b.set(s.x + Math.sin(s.yaw) * a + rnd(-9, 9), seaY + .4, s.z + Math.cos(s.yaw) * a + rnd(-9, 9)), { color: 0xdfe9ea, size: rnd(2, 5), life: rnd(1, 2), grow: 1.8, op: .7, vel: new THREE.Vector3(0, rnd(1, 4), 0) }); }
      if (!s.told && k > 9 && s.small) s.told = true;
      if (!s.told && k > 9) { s.told = true; const n = alive().length; feed(n ? `⚓ غرق ${s.name}! السفن الباقية: ${n}` : '⚓ غرقت كل البوارج!'); if (!n) say('البحر لنا! غرقت كل بوارج الغزاة'); later.checkWin(); }
      if (s.fast && k > 1.2) for (const c of s.crew) c.g.visible = false; if (k > (s.fast ? 12 : 32)) { s.g.visible = false; s.told = false; continue; }
    }
    for (const f of s.fires) { // flames and a leaning column of black smoke from every wound
      if ((f.e -= dt) > 0) continue; f.e = far * rnd(.8, 1.4); toWorld(s, f.x, f.y, f.z, _a); if (_a.y < seaY - 1) continue;
      const K = f.k * (1 + s.stage * .22); _a.x += rnd(-1, 1); _a.z += rnd(-1, 1);
      puff(_a, { color: 0xff7a1e, hot: 2.4, to: Math.random() < .5 ? 0x14110f : 0x2a2420, cool: .14, bill: true, size: rnd(5, 7.5) * K * (s.small ? .45 : 1), life: rnd(7, 10), grow: 3.6, op: .94, vel: new THREE.Vector3(rnd(2, 4), rnd(8, 11.5), rnd(-.7, .7)) });
      puff(_a, { color: Math.random() < .5 ? 0xff7a1e : 0xffb648, hot: 2.6, to: 0x6a2408, cool: 1, bill: true, size: rnd(3.4, 5.6) * K * (s.small ? .45 : 1), life: rnd(.5, .95), grow: .7, op: .95, vel: new THREE.Vector3(rnd(-.6, .9), rnd(3, 6), rnd(-.6, .6)) });
    }
  }
  squadRockets(dt);
}
const navyLine = () => LV.navy && ships.length ? (alive().length ? ` · البوارج: ${alive().length}/${big().length}` : ' · البوارج: غرقت ✓') : '';
const navyDone = () => !big().some(s => s.alive || s.sink < 9);
function drawNavy(g, W, max) { for (const s of ships) { if (!s.alive) continue; const x = clamp(W(s.x), 4, max - 4), y = clamp(W(s.z), 4, max - 4); g.save(); g.translate(x, y); g.rotate(-s.yaw); g.fillStyle = '#ff3b2f'; g.strokeStyle = '#fff'; g.lineWidth = .8; g.beginPath(); g.ellipse(0, 0, s.small ? 1.3 : 2.6, s.small ? 2.6 : 7, 0, 0, PI * 2); g.fill(); g.stroke(); g.restore(); } }

export { spawnFast, ships, resetNavy, updateNavy, hurtShip, navyLine, navyDone };
Object.defineProperties(later, {
  ships: { get: () => ships, enumerable: true }, rayShip: { value: rayShip }, shipHit: { value: shipHit }, shipBlast: { value: shipBlast }, shipShot: { value: shipShot }, hurtShipAt: { value: (s, p, dmg) => { toLocal(s, p, _o); hurtShip(s, dmg, _o); } }, splash: { value: splash },
  navyPad: { value: navyPad }, navyLine: { value: navyLine }, navyDone: { value: navyDone }, drawNavy: { value: drawNavy },
});
