// src/levels/cities.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { HOUSE, placePart } from './blend.js';
import { isTouch, LV, PI, camera, canvasTex, canvasTexHi, clamp, lerp, mergeByMaterial, rnd, scene, later } from '../core.js';
import { STY, doorMat, groundMats, relief, roofMat, soft, stoneFill, upperMats, whiteMat } from './houses.js';
import { PLAY, addSolid, box, castle, crenels, crown, hAt, houses, roadA, roadB, seaY, segDist, solids, texBox, village, vnoise } from './terrain.js';
import { mergeGeometries } from '../../lib/utils/BufferGeometryUtils.js';
// ---- facades for Aden, Shibam, Marib, Socotra ----
function plasterFill(g, w, h, base, streak) {
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { const v = rnd(-13, 13); g.fillStyle = `rgba(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0},.5)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 7), rnd(1, 3)); }
  if (streak) for (let i = 0; i < 45; i++) { g.fillStyle = `rgba(70,45,25,${rnd(.05, .14)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(20, 80)); }
}
function facadeTex(o) {
  return canvasTexHi(256, 256, (g, w, h) => {
    if (o.stone) stoneFill(g, w, h, o.base, o.bh || 11, o.mor); else plasterFill(g, w, h, o.base, o.streak);
    for (let f = 0; f < 2; f++) {
      const fy = f * 128;
      if (o.cornice) { g.fillStyle = o.cornice; g.fillRect(0, fy, w, 7); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, fy + 7, w, 3); }
      if (o.win === 'none') continue;
      const cols = o.cols || 2;
      for (let b = 0; b < cols; b++) {
        const cx = (b + .5) * w / cols, top = fy + (o.wy || 36);
        if (o.win === 'louver') {
          g.fillStyle = o.trim; g.fillRect(cx - 27, top - 7, 54, 78);
          g.fillStyle = o.shutter; g.fillRect(cx - 21, top, 42, 64);
          g.fillStyle = 'rgba(0,0,0,.33)'; for (let k = 0; k < 12; k++) g.fillRect(cx - 21, top + 3 + k * 5, 42, 1.6);
          g.fillRect(cx - 1, top, 2, 64);
          g.fillStyle = o.trim; g.fillRect(cx - 31, top + 66, 62, 6);
        } else {
          const ww = o.ww || 16, wh = o.wh || 22;
          if (o.trim) { g.fillStyle = o.trim; g.fillRect(cx - ww / 2 - 5, top - 5, ww + 10, wh + 10); }
          g.fillStyle = '#5a3a22'; g.fillRect(cx - ww / 2 - 2, top - 2, ww + 4, wh + 4);
          g.fillStyle = '#1c120b'; g.fillRect(cx - ww / 2, top, ww, wh);
          g.fillStyle = '#5a3a22'; g.fillRect(cx - 1, top, 2, wh);
        }
      }
    }
  });
}
function arcadeTex(o) {
  return canvasTexHi(256, 128, (g, w, h) => {
    if (o.stone) stoneFill(g, w, h, o.base, 15, o.mor); else plasterFill(g, w, h, o.base, o.streak);
    for (let b = 0; b < 2; b++) {
      const cx = 64 + b * 128;
      if (o.arch) {
        g.fillStyle = o.trim || '#efe9de'; g.beginPath(); g.arc(cx, 52, 36, PI, 0); g.lineTo(cx + 36, 128); g.lineTo(cx - 36, 128); g.fill();
        g.fillStyle = '#20160f'; g.beginPath(); g.arc(cx, 54, 29, PI, 0); g.lineTo(cx + 29, 128); g.lineTo(cx - 29, 128); g.fill();
      } else { g.fillStyle = '#4a3020'; g.fillRect(cx - 9, 50, 18, 26); g.fillStyle = '#1c120b'; g.fillRect(cx - 7, 52, 14, 22); }
    }
  });
}
const fmat = t => relief(t);
const hex = c => (c[0] << 16) | (c[1] << 8) | c[2];
let RS = null;
function regionStyles() {
  if (RS) return RS;
  RS = {};
  // Crater, Aden: plastered blocks, louvred wooden shutters, arcaded shop floors
  RS.aden = [[236, 230, 216, '#3f6b4a'], [232, 210, 152, '#6b4a2a'], [196, 210, 214, '#2f5a6b'], [222, 182, 150, '#5a3a22'], [214, 220, 196, '#4b6a3a']].map(([r, gg, b, sh]) => {
    const base = [r, gg, b], u = fmat(facadeTex({ base, win: 'louver', shutter: sh, trim: '#f6f2ea', cornice: '#f3eee4', wy: 30 }));
    return { u, u2: u, g: fmat(arcadeTex({ base: [r - 14, gg - 14, b - 14], arch: true, trim: '#f3eee4' })), sb: 0, maf: 0, crown: false, pm: later.mat(hex([r - 8, gg - 8, b - 8])), par: 1, col: base, fh: 3.4, gh: 4.4 };
  });
  // Shibam: sun-dried mud brick, lime-washed upper storeys
  const mudU = fmat(facadeTex({ base: [150, 112, 76], streak: true, win: 'small', cols: 3, ww: 14, wh: 20, wy: 52 }));
  const mudW = fmat(facadeTex({ base: [234, 228, 214], streak: true, win: 'small', cols: 3, ww: 14, wh: 20, wy: 52 }));
  RS.shibam = { g: fmat(arcadeTex({ base: [140, 104, 70], streak: true })), u: mudU, u2: mudW, topN: 2, sb: 0, maf: 0, crown: false, pm: later.mat(0xebe6da), par: .8, col: [150, 112, 76], fh: 3.0 };
  const limeW = fmat(facadeTex({ base: [246, 244, 238], win: 'small', cols: 3, ww: 13, wh: 19, wy: 52, trim: '#ffffff' }));
  const whiteRoof = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .9 });
  RS.shibam.u2 = limeW; RS.shibam.rm = whiteRoof; RS.shibam.topN = 2; RS.shibam.pm = later.mat(0xf6f4ee);
  RS.shibamB = { ...RS.shibam, topN: 1 };
  RS.shibamT = { ...RS.shibam, topN: 3 };
  RS.shibamW = { ...RS.shibam, g: fmat(arcadeTex({ base: [232, 228, 218] })), u: limeW, u2: limeW, topN: 0, col: [240, 236, 228] };
  RS.shibamM = { ...RS.shibam, u2: mudU, rm: roofMat, topN: 0, pm: later.mat(0x9a7450) };
  // Marib: mud houses of the old town
  const mu = fmat(facadeTex({ base: [168, 128, 88], streak: true, win: 'small', cols: 2, ww: 16, wh: 20, wy: 50, trim: '#ddd2bd' }));
  RS.mud = { g: fmat(arcadeTex({ base: [160, 120, 82], streak: true })), u: mu, u2: mu, sb: 0, maf: 0, crown: false, pm: later.mat(0xa8805a), par: .7, col: [168, 128, 88] };
  RS.sand = fmat(facadeTex({ stone: true, base: [204, 176, 132], mor: '#a88a5e', bh: 16, win: 'none' }));
  // Socotra: rough limestone and lime-washed houses
  const socS = fmat(facadeTex({ stone: true, base: [178, 170, 152], mor: '#d8d0bf', bh: 13, win: 'small', cols: 2, ww: 18, wh: 22, wy: 50, trim: '#ece6da' }));
  const socW = fmat(facadeTex({ base: [236, 233, 225], win: 'small', cols: 2, ww: 18, wh: 22, wy: 50, trim: '#6b8a9a' }));
  RS.soco = [
    { g: fmat(arcadeTex({ stone: true, base: [170, 162, 146], mor: '#d4ccba' })), u: socS, u2: socS, sb: 0, maf: 0, crown: false, pm: later.mat(0xb2aa98), par: .6, col: [178, 170, 152] },
    { g: fmat(arcadeTex({ base: [230, 226, 216] })), u: socW, u2: socW, sb: 0, maf: 0, crown: false, pm: later.mat(0xe8e4da), par: .6, col: [236, 233, 225] },
  ];
  return RS;
}
function roofEdge(S, x, z, w, d, y) {
  if (S.crown !== false) return crown(x, z, w, d, y);
  const ph = S.par ?? .9, m = S.pm || whiteMat;
  box(w + .1, ph, .25, m, x, y + ph / 2, z - d / 2 + .12); box(w + .1, ph, .25, m, x, y + ph / 2, z + d / 2 - .12);
  box(.25, ph, d - .4, m, x - w / 2 + .12, y + ph / 2, z); box(.25, ph, d - .4, m, x + w / 2 - .12, y + ph / 2, z);
}
function buildHouse(x, z, w, d, floors, st) {
  const S = typeof st === 'number' ? { g: groundMats[st], u: upperMats[st], u2: upperMats[st < 3 ? (st + 1) % 3 : st], sb: .5, maf: .45, crown: true, col: STY[st].up } : st;
  const c0 = scene.children.length, k0 = crenels.length;
  let y0 = 1e9; for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) y0 = Math.min(y0, hAt(x + ox * w / 2, z + oz * d / 2));
  y0 -= .6;
  const gh = S.gh || 4.0, fh = S.fh || 3.1;
  texBox(w, gh, d, S.g, (S.rm || roofMat), x, y0 + gh / 2, z, 7, 3.4);
  let y = y0 + gh;
  const ups = floors - 1, setback = ups >= 4 && Math.random() < (S.sb || 0);
  const topN = S.topN && ups > 1 ? Math.min(S.topN, ups - 1) : 0;
  const lower = setback ? 2 : ups - topN;
  if (lower > 0) { texBox(w, lower * fh, d, S.u, (S.rm || roofMat), x, y + lower * fh / 2, z, 7, fh * 2); y += lower * fh; }
  let tw = w, td = d;
  if (setback) {
    roofEdge(S, x, z, w, d, y);
    tw = w - 1.4; td = d - 1.4;
    const rest = ups - 2;
    texBox(tw, rest * fh, td, S.u2, (S.rm || roofMat), x, y + rest * fh / 2, z, 7, fh * 2);
    y += rest * fh;
  } else if (topN > 0) { texBox(w, topN * fh, d, S.u2, (S.rm || roofMat), x, y + topN * fh / 2, z, 7, fh * 2); y += topN * fh; }
  roofEdge(S, x, z, tw, td, y);
  const top = y + (S.crown === false ? .05 : .28);
  const maf = Math.random() < (S.maf || 0) && tw > 6;
  if (maf) { const mx = x + tw / 2 - 1.4, mz = z + td / 2 - 1.4; texBox(2.6, 2.8, 2.6, S.u, (S.rm || roofMat), mx, y + 1.4, mz, 7, 6.2); roofEdge(S, mx, mz, 2.6, 2.6, y + 2.8); }
  const dx = village.x - x, dz = village.z - z;
  const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), doorMat); dm.receiveShadow = true;
  if (Math.abs(dx) > Math.abs(dz)) { dm.position.set(x + Math.sign(dx) * (w / 2 + .02), y0 + 2, z); dm.rotation.y = Math.sign(dx) * PI / 2; }
  else { dm.position.set(x, y0 + 2, z + Math.sign(dz) * (d / 2 + .02)); dm.rotation.y = dz > 0 ? 0 : PI; }
  // the carved wooden door in its arched surround (Blender model), standing on the ground at the door; the flat picture where it can't load
  if (!placePart(HOUSE, 'door', H_MATS, dm.position.x, Math.max(y0 + .6, hAt(dm.position.x, dm.position.z) - .06), dm.position.z, dm.rotation.y)) scene.add(dm);
  // gypsum frames, arch bands and sills round the painted qamariya windows of the upper storeys, lined up with the painting
  if (!isTouch && (UPPER.has(S.u) || UPPER.has(S.u2))) { // phones keep the painted windows only: the frames would add ~0.5 M triangles in Sana'a
    const wins = (bw, bd, yb, nf, mt) => { if (!UPPER.has(mt) || nf <= 0) return;
      for (const [nx, nz, W, sx0, sz0, tx, tz] of [[1, 0, bd, x + bw / 2, z + bd / 2, 0, -1], [-1, 0, bd, x - bw / 2, z - bd / 2, 0, 1], [0, 1, bw, x - bw / 2, z + bd / 2, 1, 0], [0, -1, bw, x + bw / 2, z - bd / 2, -1, 0]])
        for (let u = 1.75; u + .98 <= W; u += 3.5) { if (u < .98) continue;
          for (let f = 0; f < nf; f++) placePart(HOUSE, 'win', H_MATS, sx0 + tx * u + nx * .005, yb + f * fh, sz0 + tz * u + nz * .005, Math.atan2(nx, nz), 1, fh / 3.1); } };
    const yU = y0 + gh;
    if (lower > 0) wins(w, d, yU, lower, S.u);
    if (setback) wins(tw, td, yU + lower * fh, ups - 2, S.u2); else if (topN > 0) wins(w, d, yU + lower * fh, topN, S.u2);
  }
  // split air-conditioner outdoor units hung on the side walls of the upper storeys, as on most town houses in Yemen
  if (ups > 0 && Math.min(w, d) > 3.5 && !S.noAC) {
    const doorX = Math.abs(dx) > Math.abs(dz), sides = doorX ? [[0, 1], [0, -1], [-Math.sign(dx), 0]] : [[1, 0], [-1, 0], [0, -Math.sign(dz)]];
    const n = Math.random() < .55 ? 1 + (Math.random() < .35 ? 1 : 0) : 0;
    for (let k = 0; k < n; k++) {
      const [sx, sz] = sides[(Math.random() * sides.length) | 0], fl = (Math.random() * Math.min(ups, lower || ups)) | 0, FW = sx ? d : w;
      // between two windows: the painted windows sit at 1.75 m + 3.5 m steps from the face's start, so the piers are at 3.5 m steps
      const slots = []; for (let u = 3.5; u <= FW - 1; u += 3.5) slots.push(u); if (!slots.length) continue;
      const us = slots[(Math.random() * slots.length) | 0], along = (sx ? -sx : sz) * (us - FW / 2);
      const ay = y0 + gh + fl * fh + rnd(.9, 1.5);
      const ax = sx ? x + sx * (w / 2 + .17) : x + along, az = sz ? z + sz * (d / 2 + .17) : z + along, ry = sx ? PI / 2 : 0;
      const u = new THREE.Mesh(AC_GEO, AC_M); u.position.set(ax, ay, az); u.rotation.y = ry; u.castShadow = true; scene.add(u);
      const f = new THREE.Mesh(AC_FAN, AC_DARK); f.position.set(ax + sx * .155, ay, az + sz * .155); f.rotation.y = sx ? sx * PI / 2 : (sz > 0 ? 0 : PI); scene.add(f);
      const br = new THREE.Mesh(AC_BR, AC_DARK); br.position.set(ax, ay - .3, az); br.rotation.y = ry; scene.add(br);
    }
  }
  for (let i = c0; i < scene.children.length; i++) scene.children[i].userData.hid = houses.length;
  const h = { x, z, w, d, top, top0: top, y0, spot: [x - (maf ? tw / 4 : 0), z - (maf ? td / 4 : 0)], solid: addSolid(x, z, w / 2, d / 2, y0, top), cr: [k0, crenels.length], parts: [], col: S.col };
  houses.push(h);
  return h;
}
let crenIM = null;
const _cq = new THREE.Quaternion(), _cs = new THREE.Vector3(), _cp = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _cm = new THREE.Matrix4(), _ce = new THREE.Euler();
const AC_GEO = new THREE.BoxGeometry(.82, .56, .3), AC_FAN = new THREE.CircleGeometry(.19, 14), AC_BR = new THREE.BoxGeometry(.9, .04, .34);
const AC_M = new THREE.MeshStandardMaterial({ color: 0xdedcd4, roughness: .55 }), AC_DARK = new THREE.MeshStandardMaterial({ color: 0x2c2d2e, roughness: .7, metalness: .3 });
const UPPER = new Set(upperMats);
const H_MATS = (() => { const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const gyp = S(0xefe9de, .9); return { _: gyp, gypsum: gyp, wood: S(0x5b3a22, .75), wood2: S(0x3e2615, .8), iron: S(0x262422, .5, .6), stone: S(0x9a8a74, .95) }; })();
function crenMatrix(i, hide) {
  const [x, y, z, rot, corner] = crenels[i], hgt = corner ? .9 : .5;
  _cq.setFromAxisAngle(_up, rot ? PI / 2 : 0);
  if (hide) _cs.set(0, 0, 0); else _cs.set(corner ? .38 : .3, hgt, corner ? .38 : .16);
  _cp.set(x, y + hgt / 2, z);
  return _cm.compose(_cp, _cq, _cs);
}
function buildCrenels() {
  crenIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), whiteMat, Math.max(1, crenels.length));
  crenIM.count = crenels.length;
  for (let i = 0; i < crenels.length; i++) crenIM.setMatrixAt(i, crenMatrix(i));
  crenIM.castShadow = true; scene.add(crenIM);
}
// ---- air-strike damage: a house loses its upper storeys or comes down completely ----
let rubbleIM = null;
function rubbleAdd(x, y, z, k, col) {
  if (!rubbleIM) {
    rubbleIM = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 3000);
    rubbleIM.count = 0; rubbleIM.castShadow = rubbleIM.receiveShadow = true; rubbleIM.frustumCulled = false; scene.add(rubbleIM);
  }
  if (rubbleIM.count >= 3000) return;
  _ce.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); _cq.setFromEuler(_ce); _cs.set(k * rnd(.7, 1.5), k * rnd(.4, .9), k); _cp.set(x, y, z);
  rubbleIM.setMatrixAt(rubbleIM.count, _cm.compose(_cp, _cq, _cs));
  const v = rnd(.7, 1); rubbleIM.setColorAt(rubbleIM.count, _col.setRGB(col[0] / 255 * v, col[1] / 255 * v, col[2] / 255 * v, THREE.SRGBColorSpace));
  rubbleIM.count++; rubbleIM.instanceMatrix.needsUpdate = true; if (rubbleIM.instanceColor) rubbleIM.instanceColor.needsUpdate = true;
}
function collapseHouse(h, full, quiet) {
  if (h.dead || (!full && h.broken) || !h.parts.length) return;
  const span = h.top0 - h.y0, cut = full ? h.y0 + rnd(.9, 1.6) : h.y0 + span * rnd(.42, .62);
  if (!h.saved && !quiet) h.saved = h.parts.map(p => { const a = p.geo.attributes.position, ys = new Float32Array(p.c); for (let i = 0; i < p.c; i++) ys[i] = a.getY(p.s + i); return ys; });
  for (const p of h.parts) { const a = p.geo.attributes.position; for (let i = p.s; i < p.s + p.c; i++) { const y = a.getY(i); if (y > cut) a.setY(i, cut + (y - cut) * .02); } a.needsUpdate = true; }
  if (crenIM) { for (let i = h.cr[0]; i < h.cr[1]; i++) if (crenels[i][1] > cut - .3) crenIM.setMatrixAt(i, crenMatrix(i, true)); crenIM.instanceMatrix.needsUpdate = true; }
  const col = h.col || [150, 130, 110];
  for (let i = 0, n = full ? 60 : 30; i < n; i++) {
    const out = full ? 2.8 : .6, x = h.x + rnd(-1, 1) * (h.w / 2 + out), z = h.z + rnd(-1, 1) * (h.d / 2 + out);
    const inside = Math.abs(x - h.x) < h.w / 2 && Math.abs(z - h.z) < h.d / 2, k = rnd(.25, full ? 1.2 : .8);
    rubbleAdd(x, inside ? (full ? h.y0 + .6 + rnd(0, 1.6) : cut + rnd(0, .4)) : hAt(x, z) + k * .3, z, k, col);
  }
  if (!full) for (let i = 0; i < 16; i++) { const x = h.x + rnd(-1, 1) * (h.w / 2 + 2.5), z = h.z + rnd(-1, 1) * (h.d / 2 + 2.5); if (Math.abs(x - h.x) > h.w / 2 || Math.abs(z - h.z) > h.d / 2) rubbleAdd(x, hAt(x, z) + .2, z, rnd(.3, .8), col); }
  h.solid.y1 = h.top = full ? h.y0 + 2.6 : cut;
  h.broken = true; if (full) h.dead = true;
  for (const m of later.npcs) if (m.alive && m.roof && Math.abs(m.pos.x - h.x) < h.w / 2 + .6 && Math.abs(m.pos.z - h.z) < h.d / 2 + .6 && m.pos.y > h.top + .3) { m.pos.y = h.top; if (!quiet) later.hurtNpc(m, full ? 999 : 140, true, false, m.pos); }
  if (quiet) return;
  if (!later.player.vehicle && Math.abs(later.player.pos.x - h.x) < h.w / 2 + .4 && Math.abs(later.player.pos.z - h.z) < h.d / 2 + .4 && later.player.pos.y > h.top + .3) { later.player.vel.y = 0; later.hurtPlayer(35); }
  for (let i = 0; i < 26; i++) later.puff(new THREE.Vector3(h.x + rnd(-1, 1) * h.w * .6, lerp(h.y0, h.top0, Math.random()), h.z + rnd(-1, 1) * h.d * .6), { color: i % 3 ? 0x9a8a76 : 0x6e6254, size: rnd(4, 8), life: rnd(3, 6), grow: 1.8, op: .8, vel: new THREE.Vector3(rnd(-1.5, 1.5), rnd(.5, 3), rnd(-1.5, 1.5)) });
  const dist = camera.position.distanceTo(later._v.set(h.x, h.y0, h.z));
  later.sfx('rumble', dist, 1.5);
  later.__set_shake(Math.max(later.shake, clamp(1 - dist / 200, .15, .7)));
  later.feed(full ? 'انهار المبنى بالكامل بعد الغارة' : 'انهار جزء من المبنى بعد الغارة');
}
function restoreHouses() {
  for (const h of houses) if (h.broken && h.saved) {
    h.parts.forEach((p, j) => { const a = p.geo.attributes.position, ys = h.saved[j]; for (let i = 0; i < p.c; i++) a.setY(p.s + i, ys[i]); a.needsUpdate = true; });
    if (crenIM && !h.perm) { for (let i = h.cr[0]; i < h.cr[1]; i++) crenIM.setMatrixAt(i, crenMatrix(i)); crenIM.instanceMatrix.needsUpdate = true; }
    h.solid.y1 = h.top = h.perm ? h.permTop : h.top0; h.broken = !!h.perm; h.dead = !!h.permDead; h.saved = null;
  }
  if (rubbleIM) { rubbleIM.count = rubbleBase; rubbleIM.instanceMatrix.needsUpdate = true; }
}
// ---- shared landmarks ----
function makeBoat(x, z, yaw, k = 1, y) {
  const g = new THREE.Group(); g.position.set(x, y ?? seaY + .05, z); g.rotation.y = yaw; g.scale.setScalar(k); scene.add(g);
  const wood = later.mat(0x6b4a2e), dk = later.mat(0x3a2818), white = later.mat(0xe9e4d8), blue = later.mat(0x2f5f8a);
  box(2.4, 1.0, 7, wood, 0, .4, 0, g); box(2.0, .9, 2.4, wood, 0, .6, 3.8, g).rotation.x = -.35; box(2.5, .18, 7.2, blue, 0, .95, 0, g);
  box(1.6, .9, 1.8, white, 0, 1.4, -2, g);
  if (k > .9) {
    box(.14, 7, .14, dk, 0, 4, .6, g);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.2), new THREE.MeshStandardMaterial({ color: 0xe9e2cf, side: THREE.DoubleSide, roughness: .9 }));
    sail.position.set(0, 4.4, 1.4); sail.rotation.set(.1, PI / 2, 0); g.add(sail);
  }
  return g;
}
function seaBoats(n) {
  for (let i = 0, c = 0; i < 600 && c < n; i++) {
    const x = rnd(-PLAY - 80, PLAY + 80), z = rnd(-PLAY - 80, PLAY + 80);
    if ([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => hAt(x + a, z + b) > seaY - 1.2)) continue;
    makeBoat(x, z, rnd(0, 6), rnd(.8, 1.25)); c++;
  }
}
function buildFort(qx, qz, qy, W, D) {
  for (const [x, z, w, d] of [[qx, qz - D / 2, W, 2.2], [qx, qz + D / 2, W, 2.2], [qx - W / 2, qz, 2.2, D], [qx + W / 2, qz, 2.2, D]]) {
    texBox(w, 7, d, groundMats[0], roofMat, x, qy + 3.5, z, 7, 3.4); addSolid(x, z, w / 2, d / 2, qy - 2, qy + 7);
    crown(x, z, w, d, qy + 7);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = qx + sx * W / 2, z = qz + sz * D / 2;
    texBox(5, 10, 5, groundMats[0], roofMat, x, qy + 5, z, 7, 3.4); crown(x, z, 5, 5, qy + 10); addSolid(x, z, 2.5, 2.5, qy - 2, qy + 10.3);
    castleTops.push([x, z, qy + 10.3]);
  }
  texBox(9, 14, 8, groundMats[1], roofMat, qx + 4, qy + 7, qz, 7, 3.4); crown(qx + 4, qz, 9, 8, qy + 14); addSolid(qx + 4, qz, 4.5, 4, qy - 2, qy + 14.3);
  castleTops.push([qx + 4, qz, qy + 14.3]);
  texBox(7, 6, 6, upperMats[3], roofMat, qx - 7, qy + 3, qz + 3, 7, 6.2); crown(qx - 7, qz + 3, 7, 6, qy + 6);
  addSolid(qx - 7, qz + 3, 3.5, 3, qy - 2, qy + 6);
}
function whiteMosque(ax, az, w, d, domes, minH) {
  const ay = hAt(ax, az) - .4;
  box(w, 6, d, domeMat, ax, ay + 3, az); addSolid(ax, az, w / 2, d / 2, ay, ay + 6); crown(ax, az, w, d, ay + 6);
  for (const [ox, oz, r] of domes) { const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI / 2), domeMat); dm.position.set(ax + ox, ay + 6.1, az + oz); dm.castShadow = true; scene.add(dm); }
  if (minH) minaret(ax + w / 2 + 1.6, az - d / 2 + 1.6, true);
}
function souq(cx, cz, ga, avoid) {
  for (let i = 0; i < 10; i++) {
    const a = ga + .6 + i / 10 * (PI * 2 - 1.2), r = 12.5 + (i % 2) * 2.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (avoid && Math.hypot(x - avoid[0], z - avoid[1]) < 15) continue;
    stall(x, z, -a + PI / 2);
  }
}
const sites = [];
// ---- Aden: Crater inside the old volcano, Al-Aidroos mosque, the cisterns, Sira fortress, dhows ----
function buildAden() {
  const S = regionStyles(), cx = village.x, cz = village.z;
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x), ga = Math.atan2(u.y, u.x);
  const ax = cx - u.x * 24 + pp.x * 10, az = cz - u.y * 24 + pp.y * 10;
  whiteMosque(ax, az, 18, 13, [[0, 0, 3.6], [-5.5, 0, 2.2], [5.5, 0, 2.2]], true);
  souq(cx, cz, ga, [ax, az]);
  const R = LV.flatR - 8, sp = 11.5;
  if (OSM) { // Crater's buildings on their real footprints, its real streets paved
    osmStreets(R + 70);
    for (const b of OSM.blds) {
      let A = 0, mx = 0, mz = 0; for (let i = 0; i < b.length; i++) { const [x1, z1] = b[i], [x2, z2] = b[(i + 1) % b.length]; A += x1 * z2 - x2 * z1; mx += x1; mz += z1; }
      const sz = clamp(Math.sqrt(Math.abs(A) / 2) * 1.05, 4.5, 13), x = cx + mx / b.length, z = cz + mz / b.length, r = Math.hypot(x - cx, z - cz);
      if (r < 15 || r > R + 60 || hAt(x, z) < seaY + 1.5 || segDist(x, z, roadA, roadB)[0] < 6 + sz / 2 || osmClear(x, z) < sz * .45) continue;
      if (Math.abs(x - ax) < 11 + sz / 2 && Math.abs(z - az) < 9 + sz / 2) continue;
      const w = sz * rnd(.9, 1.1), d = sz * rnd(.9, 1.1);
      if (houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + .6 && Math.abs(o.z - z) < (o.d + d) / 2 + .6)) continue;
      buildHouse(x, z, w, d, 3 + (Math.random() * 4 | 0), S.aden[Math.random() * S.aden.length | 0]);
    }
  }
  for (let gz = -R; gz <= R; gz += sp) for (let gx2 = -R; gx2 <= R; gx2 += sp) { // the grid fills in what the map leaves out
    const x = cx + gx2 + rnd(-.8, .8), z = cz + gz + rnd(-.8, .8), r = Math.hypot(x - cx, z - cz);
    if (r > R || r < 17 || segDist(x, z, roadA, roadB)[0] < 9.5 || hAt(x, z) < seaY + 1.5) continue;
    if (OSM && (osmClear(x, z) < 4.5 || houses.some(o => Math.abs(o.x - x) < o.w / 2 + 5.5 && Math.abs(o.z - z) < o.d / 2 + 5.5))) continue;
    if (Math.abs(x - ax) < 15 && Math.abs(z - az) < 14) continue;
    buildHouse(x, z, rnd(8, 10), rnd(8, 10), 3 + (Math.random() * 4 | 0), S.aden[Math.random() * S.aden.length | 0]);
  }
  // the city spills out over every flat patch between the crater walls and the sea
  const J = later.jawfStyles().jawf;
  for (let i = 0, n = 0; i < 4000 && n < 70; i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR + 4, 200), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12) continue;
    const y = hAt(x, z), sl = Math.abs(hAt(x + 5, z) - hAt(x - 5, z)) + Math.abs(hAt(x, z + 5) - hAt(x, z - 5));
    if (y < seaY + 1.5 || sl > 2.2 || y > village.y + 14 || segDist(x, z, roadA, roadB)[0] < 10 || later.inStreet(x, z, 4)) continue;
    const w = rnd(8, 11), d = rnd(8, 11);
    if (houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.z - z) < (o.d + d) / 2 + 3) || solids.some(sl2 => x > sl2.x0 - 6 && x < sl2.x1 + 6 && z > sl2.z0 - 6 && z < sl2.z1 + 6)) continue;
    buildHouse(x, z, w, d, 2 + (Math.random() * 5 | 0), Math.random() < .55 ? S.aden[Math.random() * S.aden.length | 0] : J[Math.random() * J.length | 0]); n++;
  }
  // the Aden cisterns at the foot of the crater wall
  const tx = cx - u.x * (LV.flatR + 4), tz = cz - u.y * (LV.flatR + 4);
  const cmat = new THREE.MeshStandardMaterial({ map: groundMats[1].map, roughness: .95, side: THREE.DoubleSide });
  for (const [ox, r] of [[-9, 6], [6, 4.5]]) {
    const x = tx + pp.x * ox, z = tz + pp.y * ox, y = hAt(x, z);
    const geo = new THREE.CylinderGeometry(r, r, 3.2, 28, 1, true), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 6);
    const c = new THREE.Mesh(geo, cmat); c.position.set(x, y + .8, z); c.castShadow = true; scene.add(c);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(r, 28), later.mat(0x4f6f6a)); fl.rotation.x = -PI / 2; fl.position.set(x, y - .2, z); scene.add(fl);
  }
  buildFort(castle.x, castle.z, castle.y - .5, 24, 18);
  seaBoats(6);
}
// ---- Shibam: the walled mud-brick tower city in Wadi Hadhramaut ----
function buildShibam() {
  const S = regionStyles(), cx = village.x, cz = village.z, HX = LV.rect[0], HZ = LV.rect[1];
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  const txx = HX / Math.max(1e-3, Math.abs(u.x)), tzz = HZ / Math.max(1e-3, Math.abs(u.y)), tg = Math.min(txx, tzz);
  const G = { x: cx + u.x * tg, z: cz + u.y * tg, perp: txx < tzz ? [0, 1] : [1, 0] };
  const ax = cx - u.x * 16, az = cz - u.y * 16, ay = hAt(ax, az) - .4;
  box(14, 6, 11, domeMat, ax, ay + 3, az); addSolid(ax, az, 7, 5.5, ay, ay + 6); roofEdge({ crown: false, pm: domeMat, par: .8 }, ax, az, 14, 11, ay + 6);
  minaret(ax + 7.5, az + 5, true);
  const px = cx + u.x * (tg - 20) + pp.x * 16, pz = cz + u.y * (tg - 20) + pp.y * 16;
  buildHouse(px, pz, 15, 12, 6, { ...S.shibam, topN: 3 });
  const sp = 9.0, pick = () => { const r = Math.random(); return r < .3 ? S.shibam : r < .5 ? S.shibamT : r < .68 ? S.shibamW : r < .86 ? S.shibamB : S.shibamM; };
  if (OSM) { // every tower on its real footprint (505 buildings mapped in OpenStreetMap)
    const placed = [[ax, az, 7.5, 6], [px, pz, 8, 6.5]];
    for (const b of OSM.blds) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of b) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const w = clamp(x1 - x0 - .5, 3, 14), d = clamp(z1 - z0 - .5, 3, 14), x = cx + (x0 + x1) / 2, z = cz + (z0 + z1) / 2;
      const ox = Math.abs(x - cx), oz = Math.abs(z - cz), inside = ox < HX - 2.5 && oz < HZ - 2.5;
      if (!inside && (ox > HX + 40 || oz > HZ + 40 || (ox < HX + 3 && oz < HZ + 3))) continue;
      if (segDist(x, z, roadA, roadB)[0] < 4 + Math.max(w, d) / 2 || Math.hypot(x - cx, z - cz) < 8) continue;
      if (placed.some(p => Math.abs(p[0] - x) < p[2] + w / 2 - .3 && Math.abs(p[1] - z) < p[3] + d / 2 - .3)) continue;
      placed.push([x, z, w / 2, d / 2]);
      const edge = Math.max(ox / HX, oz / HZ);
      buildHouse(x, z, w, d, inside ? 5 + (Math.random() * (edge > .8 ? 3 : 5) | 0) : 2 + (Math.random() * 3 | 0), pick());
    }
  }
  else for (let gz = -HZ + 6; gz <= HZ - 6; gz += sp) for (let gx2 = -HX + 6; gx2 <= HX - 6; gx2 += sp) {
    const x = cx + gx2 + rnd(-.4, .4), z = cz + gz + rnd(-.4, .4);
    if (Math.hypot(x - cx, z - cz) < 12 || segDist(x, z, roadA, roadB)[0] < 7) continue;
    if (Math.abs(x - ax) < 12 && Math.abs(z - az) < 11) continue;
    if (Math.abs(x - px) < 15 && Math.abs(z - pz) < 13) continue;
    const edge = Math.max(Math.abs(gx2) / HX, Math.abs(gz) / HZ);
    buildHouse(x, z, rnd(7.2, 8.4), rnd(7.2, 8.4), 5 + (Math.random() * (edge > .8 ? 3 : 5) | 0), pick());
  }
  const wh = 7.5, segs = [], lime = { crown: false, pm: later.mat(0xebe6da), par: .7 };
  for (let x = -HX; x < HX; x += 8) segs.push([cx + x + 4, cz - HZ, 8, 2], [cx + x + 4, cz + HZ, 8, 2]);
  for (let z = -HZ; z < HZ; z += 8) segs.push([cx - HX, cz + z + 4, 2, 8], [cx + HX, cz + z + 4, 2, 8]);
  for (const [x, z, w, d] of segs) {
    if (Math.hypot(x - G.x, z - G.z) < 7.5) continue;
    const y = hAt(x, z); texBox(w + .1, wh, d + .1, mudMat, roofMat, x, y + wh / 2 - 1, z, 6, 4); addSolid(x, z, w / 2, d / 2, y - 2, y + wh - 1);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + sx * HX, z = cz + sz * HZ, y = hAt(x, z);
    texBox(5, 10, 5, mudMat, roofMat, x, y + 4, z, 6, 4); roofEdge(lime, x, z, 5, 5, y + 9); addSolid(x, z, 2.5, 2.5, y - 2, y + 9); castleTops.push([x, z, y + 9]);
  }
  for (const s of [-1, 1]) {
    const x = G.x + G.perp[0] * s * 6, z = G.z + G.perp[1] * s * 6, y = hAt(x, z);
    texBox(5, 11, 5, mudMat, roofMat, x, y + 4.5, z, 6, 4); roofEdge(lime, x, z, 5, 5, y + 10); addSolid(x, z, 2.5, 2.5, y - 2, y + 10); castleTops.push([x, z, y + 10]);
  }
  const gy = hAt(G.x, G.z); texBox(G.perp[0] ? 8 : 4, 3.5, G.perp[0] ? 4 : 8, mudMat, roofMat, G.x, gy + 7.2, G.z, 6, 4);
}
// ---- Marib: the old mud town on its mound, Arsh Bilqis and Mahram Bilqis in the desert ----
function tent(x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rot; scene.add(g);
  const cloth = later.mat(0x2b2521);
  for (const s of [-1, 1]) { const b = box(6, .08, 2.4, cloth, 0, 1.25, s * 1.05, g); b.rotation.x = s * .55; }
  for (const px of [-2.8, 0, 2.8]) box(.08, 2.2, .08, later.mat(0x6b4a2c), px, 1.1, 0, g);
  addSolid(x, z, 3, 3, g.position.y, g.position.y + 1.4);
}
function buildMarib() {
  const S = regionStyles(), cx = village.x, cz = village.z, sand = S.sand, J0 = later.jawfStyles().jawf;
  const real = realHouses(() => Math.random() < .8 ? J0[(Math.random() * J0.length) | 0] : S.mud, { R: LV.flatR + 90, max: 110, floors: () => 2 + (Math.random() * 4 | 0) });
  for (let i = 0, n = 0; i < 1200 && n < (real ? 0 : 30); i++) {
    const a = rnd(0, PI * 2), r = rnd(10, LV.flatR - 10), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6.5, 8.5), d = rnd(6.5, 8.5);
    if (segDist(x, z, roadA, roadB)[0] < 8 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.8 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.8)) continue;
    const modern = Math.random() < .8, J = later.jawfStyles().jawf;
    const h = modern ? buildHouse(x, z, w + 3, d + 3, 3 + (Math.random() * 5 | 0), J[(Math.random() * J.length) | 0]) : buildHouse(x, z, w, d, 3 + (Math.random() * 2 | 0), S.mud);
    h.ruin = Math.random() < .14 ? 1 : 0; n++;
  }
  // Freedom square: a garden with palms and hedges around a very tall flag pole
  { const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
    const fx = cx + u.x * 14 + pp.x * 19, fz = cz + u.y * 14 + pp.y * 19, fy = hAt(fx, fz), ang = Math.atan2(u.x, u.y);
    later.rotBox(22, .5, 16, later.mat(0x5e8a3a), fx, fy, fz, ang);
    for (const [ox, oz, w, d] of [[0, 8, 22, .8], [0, -8, 22, .8], [11, 0, .8, 16], [-11, 0, .8, 16]]) { const q = new THREE.Vector2(ox, oz).rotateAround(new THREE.Vector2(), ang); later.rotBox(w, 1, d, later.mat(0x3f6e2c), fx + q.y, fy + .6, fz + q.x, ang); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; later.palm(fx + Math.cos(a) * 6.5, fz + Math.sin(a) * 5, rnd(5, 7)); }
    later.flagPole(fx, fz, 30);
    addSolid(fx, fz, 1, 1, fy, fy + 30); }
  // Marib's dual carriageway is lined with palms
  if (later.street.on) for (let s2 = later.street.s0; s2 < later.street.s1; s2 += 11) for (const sd of [-1, 1]) { const Q = later.streetPt(s2 + (sd > 0 ? 5 : 0), sd * 5.5); later.palm(Q.x, Q.y, rnd(4.5, 6.5)); }
  // Arsh Bilqis (the Bar'an temple): a walled stone court, the raised sanctuary with its stair,
  // the five monolithic pillars and a broken sixth, set among fields and palm groves
  const A = sites[0], ay = A.y - .3, blk = S.sand;
  const wall = (ox, oz, w, d, h) => { texBox(w, h, d, blk, blk, A.x + ox, ay + h / 2, A.z + oz, 4, 2); addSolid(A.x + ox, A.z + oz, w / 2, d / 2, ay - 1, ay + h); };
  wall(0, 13, 34, 1.6, 2.6); wall(-16.2, 0, 1.6, 26, 2.6); wall(16.2, 0, 1.6, 26, 2.6);
  wall(-11, -13, 12, 1.6, 2.6); wall(11, -13, 12, 1.6, 2.6);               // front wall with the entrance gap
  wall(-15, -16, 6, 6, 3.4); wall(4, -17, 7, 6, 3.2); wall(-9, -15.5, 9, 3, 2.2); // the projecting forecourt blocks
  texBox(13, 3.4, 10, blk, blk, A.x, ay + 1.7, A.z + 6.5, 5, 2); addSolid(A.x, A.z + 6.5, 6.5, 5, ay - 1, ay + 3.4);
  for (let k = 0; k < 6; k++) texBox(4, .58, .7, blk, blk, A.x, ay + .29 + k * .56, A.z + 1.2 - k * .7, 2, 1);  // the stair
  for (let i = 0; i < 6; i++) {
    const x = A.x - 3.4 + i * 1.36, h = i === 5 ? 4.2 : 12;
    texBox(1.05, h, 1.05, blk, blk, x, ay + 3.4 + h / 2, A.z + 5, 2, 4); addSolid(x, A.z + 5, .55, .55, ay, ay + 3.4 + h);
  }
  texBox(7.2, .7, 1.3, blk, blk, A.x - .7, ay + 15.75, A.z + 5, 3, 1);
  for (let k = 0; k < 9; k++) texBox(rnd(.8, 2), rnd(.4, 1.2), rnd(.8, 2), blk, blk, A.x + rnd(-13, 13), ay + .4, A.z + rnd(-10, -1), 1, 1);
  for (const st of sites) {
    for (let k = 0; k < 7; k++) { const a = rnd(0, PI * 2), r = rnd(52, 85); later.fieldPatch(st.x + Math.cos(a) * r, st.z + Math.sin(a) * r, rnd(18, 34), rnd(14, 26), rnd(0, PI), k % 3 ? 0 : 1); }
    for (let k = 0; k < 22; k++) { const a = rnd(0, PI * 2), r = rnd(34, 90), x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r; if (Math.abs(x) < PLAY - 10 && Math.abs(z) < PLAY - 10 && segDist(x, z, roadA, roadB)[0] > 9) later.palm(x, z, rnd(5, 9)); }
  }
  // Mahram Bilqis: oval enclosure wall and pillared entrance hall
  const B = sites[1], by = B.y - .4, ea = 40, eb = 27, ns = 48;
  for (let i = 0; i < ns; i++) {
    const a = i / ns * PI * 2, a2 = (i + 1) / ns * PI * 2;
    if (Math.cos(a) > .93) continue;
    const x1 = B.x + Math.cos(a) * ea, z1 = B.z + Math.sin(a) * eb, x2 = B.x + Math.cos(a2) * ea, z2 = B.z + Math.sin(a2) * eb;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1) + .3, h = 4.5 + 3 * (1 - Math.abs(Math.sin(a)));
    const m = texBox(1.6, h, len, sand, sand, mx, by + h / 2, mz, 6, 3); m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    addSolid(mx, mz, Math.abs(x2 - x1) / 2 + .8, Math.abs(z2 - z1) / 2 + .8, by - 1, by + h);
  }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const x = B.x + ea + 5 + r * 5, z = B.z - 7.5 + i * 5;
    texBox(1, 8, 1, sand, sand, x, by + 4, z, 3, 3); addSolid(x, z, .5, .5, by, by + 8);
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR + 25, 210), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 20 || Math.abs(z) > PLAY - 20 || segDist(x, z, roadA, roadB)[0] < 12 || sites.some(s => Math.hypot(s.x - x, s.z - z) < 55)) continue;
    tent(x, z, rnd(0, 3));
  }
}
// ---- Socotra: coastal village under the Hajhir mountains, dhows, bottle trees ----
function buildSocotra() {
  const S = regionStyles(), cx = village.x, cz = village.z;
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  const ax = cx - u.x * 14 + pp.x * 8, az = cz - u.y * 14 + pp.y * 8, ay = hAt(ax, az) - .4;
  box(11, 4.5, 9, domeMat, ax, ay + 2.25, az); addSolid(ax, az, 5.5, 4.5, ay, ay + 4.5); roofEdge({ crown: false, pm: domeMat, par: .7 }, ax, az, 11, 9, ay + 4.5);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 8, 0, PI * 2, 0, PI / 2), domeMat); dm.position.set(ax, ay + 4.6, az); scene.add(dm);
  box(2.2, 9, 2.2, domeMat, ax + 6.5, ay + 4.5, az - 4); addSolid(ax + 6.5, az - 4, 1.1, 1.1, ay, ay + 9);
  const tp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8, 0, PI * 2, 0, PI / 2), domeMat); tp.position.set(ax + 6.5, ay + 9, az - 4); scene.add(tp);
  const R = LV.flatR - 6, sp = 13;
  const real = realHouses(() => S.soco[Math.random() < .6 ? 0 : 1], { R: LV.flatR + 80, max: 90, floors: () => 1 + (Math.random() * 2.4 | 0), skip: (x, z) => Math.abs(x - ax) < 13 && Math.abs(z - az) < 12 });
  for (let gz = -R; gz <= R; gz += sp) for (let gx2 = -R; gx2 <= R; gx2 += sp) {
    const x = cx + gx2 + rnd(-2, 2), z = cz + gz + rnd(-2, 2), r = Math.hypot(x - cx, z - cz);
    if (r > R || r < 12 || Math.random() < .22 || segDist(x, z, roadA, roadB)[0] < 8 || hAt(x, z) < seaY + 1.2) continue;
    if (Math.abs(x - ax) < 12 && Math.abs(z - az) < 11) continue;
    if (real && houses.some(h => Math.hypot(h.x - x, h.z - z) < 12)) continue;
    buildHouse(x, z, rnd(7, 10), rnd(6, 9), 1 + (Math.random() * 2.4 | 0), S.soco[Math.random() < .6 ? 0 : 1]);
  }
  seaBoats(5);
  for (let i = 0, c = 0; i < 800 && c < 4; i++) {
    const x = rnd(-PLAY, PLAY), z = rnd(-PLAY, PLAY), h = hAt(x, z);
    if (h < seaY + .2 || h > seaY + 1.4) continue;
    makeBoat(x, z, rnd(0, 6), .8, h + .15); c++;
  }
  // bottle trees (Adenium socotranum) on the rocky ground
  const trunk = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xb9a99a, roughness: .9 }), 60);
  const flw = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xe0628f, roughness: .8, flatShading: true }), 60);
  let bi = 0;
  for (let i = 0; i < 3000 && bi < 60; i++) {
    const x = rnd(-PLAY, PLAY), z = rnd(-PLAY, PLAY), y = hAt(x, z);
    if (y < seaY + 3 || Math.hypot(x - cx, z - cz) < LV.flatR + 8 || segDist(x, z, roadA, roadB)[0] < 8) continue;
    const k = rnd(.6, 1.3);
    _cq.identity(); _cs.set(.75 * k, 1.1 * k, .75 * k); _cp.set(x, y + .8 * k, z); trunk.setMatrixAt(bi, _cm.compose(_cp, _cq, _cs));
    _cs.set(.9 * k, .45 * k, .9 * k); _cp.set(x, y + 2 * k, z); flw.setMatrixAt(bi, _cm.compose(_cp, _cq, _cs)); bi++;
  }
  trunk.count = flw.count = bi; trunk.castShadow = flw.castShadow = true; scene.add(trunk, flw);
}
function buildVillage() {
  later.wavers.length = 0;
  const before = new Set(scene.children);
  if (LV.id === 'sanaa') buildSanaa();
  if (LV.id === 'taiz') buildTaiz();
  if (LV.id === 'aden') buildAden();
  if (LV.id === 'shibam') buildShibam();
  if (LV.id === 'marib') buildMarib();
  if (LV.id === 'socotra') buildSocotra();
  if (LV.id === 'hazm') later.buildHazm();
  if (LV.id === 'anan') later.buildAnan();
  if (LV.id === 'ghula') later.buildGhula();
  if (LV.id === 'amran') later.buildAmran();
  if (LV.id === 'saada') later.buildSaada();
  if (LV.id === 'hodeidah') later.buildHodeidah();
  if (LV.id === 'hajjah') { later.buildHajjah(); buildFort(castle.x, castle.z, castle.y - .5, 26, 20); }
  if (LV.id === 'dhamar') later.buildDhamar();
  later.buildStreet();
  if (LV.id === 'haraz') later.buildHaraz();
  // low stone walls + sandbags
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a7155, roughness: 1 });
  const bag = new THREE.MeshStandardMaterial({ color: 0xb59a6e, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = rnd(0, PI * 2), r = rnd(46, 70) + (LV.rect ? 30 : 0), x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (segDist(x, z, roadA, roadB)[0] < 8 || later.inStreet(x, z)) continue;
    const l = rnd(6, 14), rot = Math.random() < .5;
    const m = box(rot ? .7 : l, 1.1, rot ? l : .7, stone, x, hAt(x, z) + .4, z);
    m.castShadow = true;
  }
  buildCrenels();
  // HESCO barriers (wire-mesh baskets filled with sand) at the checkpoint and along the town's edge
  const hesco = (x, z, ang, n) => { const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let k = 0; k < n; k++) { const px = x + ca * (k - (n - 1) / 2) * 1.36, pz = z - sa * (k - (n - 1) / 2) * 1.36, y = hAt(px, pz);
      const m = box(1.32, 1.5, 1.32, hescoMat, px, y + .65, pz); m.rotation.y = ang; addSolid(px, pz, .7, .7, y - .2, y + 1.4); } };
  for (let i = 0; i < 8; i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR * .7, LV.flatR + 20), x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (segDist(x, z, roadA, roadB)[0] < 9 || later.inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < o.w / 2 + 6 && Math.abs(o.z - z) < o.d / 2 + 6)) continue;
    if (OSM && osmClear(x, z) < 1) continue;
    hesco(x, z, -a + PI / 2, 3 + (Math.random() * 4 | 0));
  }
  // checkpoint on the road
  const cp = new THREE.Vector2().lerpVectors(roadA, roadB, LV.cp);
  const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize();
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const px = cp.x - dir.y * s * (6 + k * 1.2) + dir.x * k * .8, pz = cp.y + dir.x * s * (6 + k * 1.2) + dir.y * k * .8;
    const m = box(2.4, .8, .8, bag, px, hAt(px, pz) + .35, pz); m.rotation.y = Math.atan2(dir.x, dir.y) + PI / 2;
  }
  for (const sd of [-1, 1]) { const hx = cp.x - dir.y * sd * 10.5 - dir.x * 3, hz = cp.y + dir.x * sd * 10.5 - dir.y * 3; hesco(hx, hz, Math.atan2(dir.x, dir.y) + PI / 2, 4); }
  // fighting positions on the high ground over the road and the valley: a U of HESCO baskets with sandbags on the front
  posts.length = 0;
  for (let g = 0; posts.length < 5 && g < 900; g++) {
    const q = new THREE.Vector2().lerpVectors(roadA, roadB, rnd(.08, .95)), side = Math.random() < .5 ? -1 : 1, off = rnd(26, 120);
    const x = q.x - dir.y * side * off, z = q.y + dir.x * side * off;
    if (Math.abs(x) > PLAY - 20 || Math.abs(z) > PLAY - 20 || Math.hypot(x - village.x, z - village.z) < LV.flatR * .7) continue;
    const y = hAt(x, z), sl = Math.abs(hAt(x + 3, z) - hAt(x - 3, z)) + Math.abs(hAt(x, z + 3) - hAt(x, z - 3));
    if (y < hAt(q.x, q.y) + 4 || sl > 3.2 || (LV.sea && y < seaY + 2)) continue;   // it has to look down on the road
    if (posts.some(p => Math.hypot(p[0] - x, p[1] - z) < 45) || houses.some(o => Math.abs(o.x - x) < o.w / 2 + 8 && Math.abs(o.z - z) < o.d / 2 + 8) || solids.some(s => x > s.x0 - 6 && x < s.x1 + 6 && z > s.z0 - 6 && z < s.z1 + 6)) continue;
    const a = Math.atan2(q.x - x, q.y - z), fx = Math.sin(a), fz = Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
    hesco(x + fx * 1.8, z + fz * 1.8, a, 3);
    for (const s of [-1, 1]) hesco(x + rx * s * 2.7 + fx * .4, z + rz * s * 2.7 + fz * .4, a + PI / 2, 2);
    for (const s of [-1, 1]) { const bx = x + fx * 2.8 + rx * s * 1.25, bz = z + fz * 2.8 + rz * s * 1.25, m = box(2.4, .55, .8, bag, bx, hAt(bx, bz) + .25, bz); m.rotation.y = a + PI / 2; }
    posts.push([x, z, a]);
  }
  mergeStatic(scene.children.filter(c => !before.has(c) && c.isMesh && !c.isInstancedMesh && !c.userData.dyn));
  for (const h of houses) if (h.ruin) { collapseHouse(h, h.ruin === 2, true); h.perm = true; h.permTop = h.top; h.permDead = !!h.dead; } // old Marib: already in ruins
  rubbleBase = rubbleIM ? rubbleIM.count : 0;
  return cp;
}
// merge static meshes by material: hundreds of draw calls become a handful
let rubbleBase = 0;
function mergeStatic(list) {
  const buckets = new Map();
  for (const m of list) {
    m.updateMatrixWorld(true);
    const hid = m.userData.hid;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const mt = Array.isArray(m.material) ? m.material[gr.materialIndex] : m.material;
      if (!buckets.has(mt)) buckets.set(mt, { p: [], n: [], u: [], vc: 0, parts: [] });
      const b = buckets.get(mt), a = g.attributes;
      if (hid != null) b.parts.push([hid, b.vc, gr.count]);
      b.vc += gr.count;
      b.p.push(a.position.array.slice(gr.start * 3, (gr.start + gr.count) * 3));
      b.n.push(a.normal.array.slice(gr.start * 3, (gr.start + gr.count) * 3));
      b.u.push(a.uv ? a.uv.array.slice(gr.start * 2, (gr.start + gr.count) * 2) : new Float32Array(gr.count * 2));
    }
    g.dispose(); m.geometry.dispose(); m.removeFromParent();
  }
  const small = [];
  const cat = arrs => { let L = 0; for (const x of arrs) L += x.length; const o = new Float32Array(L); let k = 0; for (const x of arrs) { o.set(x, k); k += x.length; } return o; };
  for (const [mt, b] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cat(b.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(cat(b.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(cat(b.u), 2));
    g.computeBoundingSphere();
    for (const [hid, s, c] of b.parts) houses[hid].parts.push({ geo: g, s, c });
    const m = new THREE.Mesh(g, mt); m.castShadow = m.receiveShadow = true; scene.add(m);
    if (b.vc < 30000) { m.castShadow = false; small.push(b); } // its shadow goes into the shared caster below
  }
  // one shadow caster for all the small material buckets: dozens of shadow-pass draw calls become one.
  // It is invisible in the main pass (no colour, no depth) and only renders into the shadow map.
  if (small.length > 1) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(cat(small.flatMap(b => b.p)), 3)); g.computeBoundingSphere();
    let base = 0; for (const b of small) { for (const [hid, s, c] of b.parts) houses[hid].parts.push({ geo: g, s: base + s, c }); base += b.vc; } // collapses follow into the shadow
    const m = new THREE.Mesh(g, SHADOW_ONLY); m.castShadow = true; m.receiveShadow = false; m.userData.shadowOnly = true; scene.add(m);
  }
}
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
// ---- Taiz: old city at the foot of Jabal Sabir, Al-Ashrafiya, Bab Musa, Al-Qahira castle ----
const castleTops = [];
function buildTaiz() {
  const cx = village.x, cz = village.z;
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x), ga = Math.atan2(u.y, u.x), up = new THREE.Vector3(0, 1, 0);
  // Al-Ashrafiya mosque: white hall, domes, twin white minarets
  const ax = cx - u.x * 26 - pp.x * 8, az = cz - u.y * 26 - pp.y * 8, ay = hAt(ax, az) - .4;
  box(22, 6.5, 15, domeMat, ax, ay + 3.25, az); addSolid(ax, az, 11, 7.5, ay, ay + 6.5);
  crown(ax, az, 22, 15, ay + 6.5);
  for (const [ox, oz, r] of [[0, 0, 4], [-6.5, 0, 2.6], [6.5, 0, 2.6], [0, 4.6, 2.2], [0, -4.6, 2.2]]) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI / 2), domeMat); d.position.set(ax + ox, ay + 6.6, az + oz); d.castShadow = true; scene.add(d);
  }
  minaret(ax - 9, az - 9.5, true); minaret(ax + 9, az - 9.5, true);
  // souq square
  for (let i = 0; i < 10; i++) {
    const a = ga + .6 + i / 10 * (PI * 2 - 1.2), r = 12.5 + (i % 2) * 2.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.hypot(x - ax, z - az) < 15) continue;
    stall(x, z, -a + PI / 2);
  }
  // old-city houses: plaster, ochre and stone, 3-6 storeys, tight alleys
  const R = LV.flatR - 10, sp = 11.5;
  for (let gz = -R; gz <= R; gz += sp) for (let gx2 = -R; gx2 <= R; gx2 += sp) {
    const x = cx + gx2 + rnd(-1.2, 1.2), z = cz + gz + rnd(-1.2, 1.2), r = Math.hypot(x - cx, z - cz);
    if (r > R || r < 18 || segDist(x, z, roadA, roadB)[0] < 9) continue;
    if (Math.abs(x - ax) < 19 && Math.abs(z - az) < 19) continue;
    if (vnoise(x * .04 + 3, z * .04) > .74) { gardens.push([x, z]); continue; }
    const k = Math.random(), st = k < .38 ? 3 : k < .66 ? 4 : k < .86 ? 0 : 1;
    buildHouse(x, z, rnd(6.6, 8.8), rnd(6.6, 8.8), 3 + (Math.random() * 4 | 0), st);
  }
  // houses climbing the lower slopes of Jabal Sabir and the hills around
  const CC = later.jawfStyles().color;
  const real = realHouses(() => { const k = Math.random(); return k < .55 ? CC[(Math.random() * CC.length) | 0] : k < .75 ? 3 : k < .9 ? 4 : 0; },
    { r0: R + 12, R: 330, max: 230, gap: 2.5, slope: .75, floors: () => 2 + (Math.random() * 4 | 0), skip: (x, z) => Math.hypot(x - castle.x, z - castle.z) < 32 });
  // villages of brown stone clinging to the slopes of Jabal Sabir, with their field terraces, and the city's real streets
  if (real) { realHouses(() => Math.random() < .6 ? 0 : CC[(Math.random() * CC.length) | 0], { r0: 330, R: 430, max: 60, gap: 2, slope: 1.2, floors: () => 2 + (Math.random() * 3 | 0) }); }
  osmStreets(330);
  for (let i = 0, n = 0; i < 5000 && n < (real ? 0 : 150); i++) {
    const a = rnd(0, PI * 2), r = rnd(R + 12, 260), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12 || segDist(x, z, roadA, roadB)[0] < 12 || Math.hypot(x - castle.x, z - castle.z) < 32) continue;
    const sl = Math.abs(hAt(x + 4, z) - hAt(x - 4, z)) + Math.abs(hAt(x, z + 4) - hAt(x, z - 4));
    if (sl > 6 || later.inStreet(x, z, 4) || houses.some(o => Math.hypot(o.x - x, o.z - z) < 10.5)) continue;
    if (vnoise(x * .02 + 7, z * .02) < .3) continue; // the city climbs the hills in dense quarters
    const k = Math.random();
    buildHouse(x, z, rnd(7, 9.5), rnd(7, 9.5), 2 + (Math.random() * 4 | 0), k < .55 ? CC[(Math.random() * CC.length) | 0] : k < .75 ? 3 : k < .9 ? 4 : 0); n++;
  }
  // Bab Musa: stone gatehouse over the road at the edge of the old city
  const G = new THREE.Vector2(cx + u.x * (R + 6), cz + u.y * (R + 6)), gy = hAt(G.x, G.y) - .4;
  const gate = new THREE.Group(); gate.position.set(G.x, gy, G.y); gate.rotation.y = -ga + PI / 2; scene.add(gate);
  for (const sd of [-1, 1]) {
    texBox(5, 11, 5.5, groundMats[0], roofMat, sd * 5.6, 5.5, 0, 7, 3.4, gate);
    box(5.3, .3, 5.8, whiteMat, sd * 5.6, 11.15, 0, gate);
    const wp = new THREE.Vector3(sd * 5.6, 0, 0).applyAxisAngle(up, gate.rotation.y);
    addSolid(G.x + wp.x, G.y + wp.z, 3.2, 3.2, gy, gy + 11.3);
    castleTops.push([G.x + wp.x, G.y + wp.z, gy + 11.3]);
  }
  texBox(6.4, 4.5, 5.5, upperMats[3], roofMat, 0, 8.75, 0, 7, 6.2, gate);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.05, .26, 6, 20, PI), whiteMat); arch.position.set(0, 3.5, 2.8); gate.add(arch);
  mergeByMaterial(gate);
  // Al-Qahira castle on its knoll: curtain wall with towers, keep, white crenellations
  buildFort(castle.x, castle.z, castle.y - .5, 30, 22);
}
// ---- Old Sana'a: walled city, Bab al-Yemen, tower houses, souq, mosques, gardens ----
const wallTowers = [], gateTops = [], gardens = [];
const mudTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#9a7752'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const v = Math.random() * 40 - 20; g.fillStyle = `rgba(${120 + v},${92 + v},${62 + v},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  g.strokeStyle = 'rgba(70,50,32,.35)'; g.lineWidth = 1; for (let y = 8; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 2); g.stroke(); }
}, 1);
const mudMat = new THREE.MeshStandardMaterial({ map: mudTex, roughness: 1 });
const hescoTex = canvasTex(128, 128, (g, w, h) => { // geotextile bag behind a square wire mesh, with darker upright posts
  g.fillStyle = '#b8a07a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const v = rnd(-22, 22); g.fillStyle = `rgba(${150 + v},${128 + v},${96 + v},.35)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(60,45,30,.35)'); gr.addColorStop(.15, 'rgba(0,0,0,0)'); gr.addColorStop(.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,45,30,.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(90,70,50,.5)'; g.fillRect(0, h - 14, w, 14);
  g.strokeStyle = 'rgba(70,66,60,.75)'; g.lineWidth = 1.2; for (let k = 0; k <= w; k += 10.67) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
  g.fillStyle = 'rgba(60,56,50,.9)'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
}, 1);
const hescoMat = new THREE.MeshStandardMaterial({ map: hescoTex, roughness: .95 });

const domeMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: .85 });
function minaret(x, z, white) {
  const y0 = hAt(x, z) - .5;
  texBox(4.2, 6, 4.2, groundMats[1], roofMat, x, y0 + 3, z, 7, 3.4);
  const shaftMat = white ? domeMat : upperMats[2];
  const geo = new THREE.CylinderGeometry(1.35, 1.75, 20, 16, 1, true);
  if (!white) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 3); }
  const sh = new THREE.Mesh(geo, shaftMat); sh.position.set(x, y0 + 16, z); sh.castShadow = true; scene.add(sh);
  for (const [yy, r, hh] of [[y0 + 11, 1.85, .35], [y0 + 20.5, 2.3, .55], [y0 + 26, 1.5, .4]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 16), whiteMat); b.position.set(x, yy, z); b.castShadow = true; scene.add(b);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 3.4, 12), white ? domeMat : upperMats[2]); top.position.set(x, y0 + 27.9, z); scene.add(top);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 8, 0, PI * 2, 0, PI / 2), domeMat); dm.position.set(x, y0 + 29.6, z); dm.castShadow = true; scene.add(dm);
  addSolid(x, z, 2.1, 2.1, y0, y0 + 30);
}
function stall(x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rot; scene.add(g);
  const wood = later.mat(0x6b4a2c), cloth = later.mat([0xb8452e, 0x2f6aa3, 0xd9a032, 0x497a3a, 0xe8e0cf][Math.random() * 5 | 0]);
  for (const [px, pz] of [[-1.3, -.9], [1.3, -.9], [-1.3, .9], [1.3, .9]]) box(.1, 2.5, .1, wood, px, 1.25, pz, g);
  const aw = box(3, .06, 2.3, cloth, 0, 2.5, -.1, g); aw.rotation.x = .12;
  box(2.6, .9, .9, wood, 0, .45, .5, g);
  for (let i = 0; i < 4; i++) box(.45, .45, .45, later.mat([0xc9a46a, 0x8a5a2b, 0xd8c7a0][i % 3]), -1 + i * .65, 1.12, .5, g);
  addSolid(x, z, 1.4, 1.4, g.position.y, g.position.y + .95);
  mergeByMaterial(g, [], true);
}
// ---- real street network from OpenStreetMap (© OpenStreetMap contributors, ODbL), baked to game units around the town centre ----
let OSM = null, osmSeg = null;
const posts = []; // hilltop fighting positions [x, z, facing]
function osmSegments() {
  if (osmSeg || !OSM) return osmSeg || [];
  osmSeg = [];
  for (const r of OSM.roads) { const h = Math.max(1.7, r.w * .55); for (let i = 1; i < r.p.length; i++) osmSeg.push([village.x + r.p[i - 1][0], village.z + r.p[i - 1][1], village.x + r.p[i][0], village.z + r.p[i][1], h, r]); }
  return osmSeg;
}
function realHouses(pick, o = {}) {
  // houses standing where the real buildings are (footprints from OpenStreetMap / Microsoft / Google via Overture Maps).
  // The terrain is squeezed about 3.7x into the map, so a real footprint is smaller than a game house: the position is
  // real, the size is game-sized, and where real houses stand closer than that only some of them are built.
  if (!OSM || !OSM.blds || !OSM.blds.length) return 0;
  const cx = village.x, cz = village.z, r0 = o.r0 ?? 0, R = o.R ?? LV.flatR + 60, max = o.max ?? 120, gap = o.gap ?? 1.2;
  const list = OSM.blds.map((b, i) => {
    let A = 0, mx = 0, mz = 0; for (let k = 0; k < b.length; k++) { const [x1, z1] = b[k], [x2, z2] = b[(k + 1) % b.length]; A += x1 * z2 - x2 * z1; mx += x1; mz += z1; }
    const x = cx + mx / b.length, z = cz + mz / b.length; return { x, z, A: Math.abs(A) / 2, f: OSM.fl ? OSM.fl[i] : 0, r: Math.hypot(x - cx, z - cz) };
  }).filter(b => b.r >= r0 && b.r <= R).sort((a, b) => a.r - b.r);
  let n = 0;
  for (const b of list) {
    if (n >= max) break;
    const s = clamp(Math.sqrt(b.A) * (o.k ?? 1.6), o.min ?? 6, o.maxS ?? 11), w = s * rnd(.9, 1.1), d = s * rnd(.9, 1.1), { x, z } = b;
    if (Math.abs(x) > PLAY - 10 || Math.abs(z) > PLAY - 10 || segDist(x, z, roadA, roadB)[0] < 6 + s / 2 || (LV.sea && hAt(x, z) < seaY + 1.2)) continue;
    const sl = Math.abs(hAt(x + s / 2, z) - hAt(x - s / 2, z)) + Math.abs(hAt(x, z + s / 2) - hAt(x, z - s / 2));
    if (sl > s * (o.slope ?? .9) || later.inStreet(x, z, 3) || (o.skip && o.skip(x, z, s))) continue;
    if (houses.some(h => Math.abs(h.x - x) < (h.w + w) / 2 + gap && Math.abs(h.z - z) < (h.d + d) / 2 + gap)) continue;
    if (solids.some(q => x > q.x0 - s / 2 - 1 && x < q.x1 + s / 2 + 1 && z > q.z0 - s / 2 - 1 && z < q.z1 + s / 2 + 1)) continue;
    buildHouse(x, z, w, d, b.f > 0 ? clamp(b.f, 1, 9) : o.floors(b.r), pick(b.r)); n++;
  }
  return n;
}
function osmClear(x, z) { // distance from (x,z) to the edge of the nearest real street (negative = on the street)
  let best = 1e9;
  for (const [ax, az, bx, bz, h] of osmSegments()) {
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - h; if (d < best) best = d;
  }
  return best;
}
function osmStreets(maxR, asphalt) { // cobbled (or asphalt) ribbons along the real streets, draped over the ground
  const P = [], N = [], U = [], cx = village.x, cz = village.z;
  for (const [ax, az, bx, bz, h] of osmSegments()) {
    if (Math.hypot(ax - cx, az - cz) > maxR && Math.hypot(bx - cx, bz - cz) > maxR) continue;
    if (LV.cones && Math.max(hAt(ax, az), hAt(bx, bz)) > village.y + 2.5) continue; // no street climbs the volcanic cones
    let dx = bx - ax, dz = bz - az; const L = Math.hypot(dx, dz); if (L < .01) continue; dx /= L; dz /= L;
    const sx = ax - dx * h * .6, sz = az - dz * h * .6, len = L + h * 1.2, n = Math.max(1, Math.ceil(len / 3)), px = -dz * h, pz = dx * h;
    for (let i = 0; i < n; i++) {
      const t0 = i / n * len, t1 = (i + 1) / n * len, q = [];
      for (const [t, sd] of [[t0, -1], [t0, 1], [t1, 1], [t1, -1]]) { const x = sx + dx * t + px * sd, z = sz + dz * t + pz * sd; q.push([x, hAt(x, z) + .1, z, t / 3.2, (sd + 1) * h / 3.2]); }
      for (const k of [0, 1, 2, 0, 2, 3]) { const v = q[k]; P.push(v[0], v[1], v[2]); N.push(0, 1, 0); U.push(v[3], v[4]); }
    }
  }
  if (!P.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: later.paveYellow, color: asphalt ? 0x7a7672 : 0xb2a38c, roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
}
function buildSanaa() {
  const R = LV.wallR, cx = village.x, cz = village.z;
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  const gateA = Math.atan2(u.y, u.x);
  const mos = OSM ? { x: cx + 28, z: cz + 70 } : { x: cx - u.x * 24 + pp.x * 6, z: cz - u.y * 24 + pp.y * 6 }; // with the real map: the Great Mosque where it really stands
  // Great Mosque hall + minarets
  const my = hAt(mos.x, mos.z) - .4;
  texBox(20, 6, 14, groundMats[1], roofMat, mos.x, my + 3, mos.z, 7, 3.4); addSolid(mos.x, mos.z, 10, 7, my, my + 6);
  crown(mos.x, mos.z, 20, 14, my + 6);
  const dm = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 10, 0, PI * 2, 0, PI / 2), domeMat); dm.position.set(mos.x + 4, my + 6.2, mos.z); dm.castShadow = true; scene.add(dm);
  minaret(mos.x - 12.5, mos.z - 4, false);
  minaret(mos.x + 12.5, mos.z + 5, true);
  const m3 = { x: cx + u.x * 46 + pp.x * 40, z: cz + u.y * 46 + pp.y * 40 }; minaret(m3.x, m3.z, false);
  // souq stalls around the central square
  for (let i = 0; i < 12; i++) {
    const a = gateA + .5 + i / 12 * (PI * 2 - 1), r = 13 + (i % 2) * 2.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.hypot(x - mos.x, z - mos.z) < 14) continue;
    stall(x, z, -a + PI / 2);
  }
  // tower houses on a jittered grid with alleys; the Saila (road) runs from the gate to the square
  const sp = OSM ? 10.4 : 11.2, used = [], placed = [];
  const blocked = (x, z, hw, hd) => segDist(x, z, roadA, roadB)[0] < 8 + Math.max(hw, hd) || (Math.abs(x - mos.x) < 11 + hw && Math.abs(z - mos.z) < 8 + hd)
    || [[mos.x - 12.5, mos.z - 4], [mos.x + 12.5, mos.z + 5], [m3.x, m3.z]].some(([a, b]) => Math.hypot(x - a, z - b) < 4 + Math.max(hw, hd))
    || placed.some(p => Math.abs(p[0] - x) < p[2] + hw + .5 && Math.abs(p[1] - z) < p[3] + hd + .5);
  const put = (x, z, w, d, fl, st) => { buildHouse(x, z, w, d, fl, st); placed.push([x, z, w / 2, d / 2]); used.push(1); };
  if (OSM) { // with the real map: tower houses front onto both sides of every real street and alley, like the old city's lanes
    for (const [ax, az, bx, bz, h] of osmSegments()) {
      const L = Math.hypot(bx - ax, bz - az); if (L < 2) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let t = rnd(1, 4); t < L; t += rnd(6.8, 8.4)) for (const sd of [-1, 1]) {
        const hw = rnd(2.7, 3.9), hd = rnd(2.7, 3.9), off = h + Math.max(hw, hd) + .3;
        const x = ax + dx * t - dz * off * sd, z = az + dz * t + dx * off * sd, r = Math.hypot(x - cx, z - cz);
        if (r > R - 8 || r < 19 || osmClear(x, z) < Math.max(hw, hd) * 1.05 || blocked(x, z, hw, hd)) continue;
        put(x, z, hw * 2, hd * 2, 4 + (Math.random() * 4 | 0), 2);
      }
    }
  }
  for (let gz = -R; gz <= R; gz += sp) for (let gx2 = -R; gx2 <= R; gx2 += sp) { // then fill what is left of each block
    const x = cx + gx2 + rnd(-1, 1), z = cz + gz + rnd(-1, 1), r = Math.hypot(x - cx, z - cz);
    if (r > R - 9 || r < 19) continue;
    let w = rnd(6.6, 8.6), d = rnd(6.6, 8.6);
    if (OSM) { const cl = osmClear(x, z); if (cl < 2.8) continue; const m = Math.min(1, (cl - .2) * 2 / Math.max(w, d)); w *= m; d *= m; }
    else if (vnoise(x * .035 + 9, z * .035) > .72) { gardens.push([x, z]); continue; }
    if (blocked(x, z, w / 2, d / 2)) continue;
    put(x, z, w, d, 4 + (Math.random() * 4 | 0), 2);
  }
  // a few lower houses outside the walls
  for (let i = 0, n = 0; i < (OSM ? 3000 : 300) && n < (OSM ? 70 : 14); i++) {
    const a = rnd(0, PI * 2), r = rnd(R + 24, OSM ? 175 : 250), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 15 || Math.abs(z) > PLAY - 15 || segDist(x, z, roadA, roadB)[0] < 14) continue;
    if (OSM) { const cl = osmClear(x, z); if (cl < 4.5 || cl > 12) continue; } // the newer city outside the walls lines the real streets
    if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 16)) continue;
    buildHouse(x, z, rnd(7, 10), rnd(7, 10), 2 + (Math.random() * 2 | 0), Math.random() * 3 | 0); n++;
  }
  // city wall of mud brick with round towers; gap for Bab al-Yemen
  const segL = 3.6, nSeg = Math.round(PI * 2 * R / segL), gap = 6.5 / R;
  const wallIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mudMat, nSeg);
  const towIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.12, 1, 14), mudMat, 80);
  const merIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), whiteMat, nSeg * 3 + 200);
  const bandIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), whiteMat, nSeg * 2), capIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14), whiteMat, 160); let bi = 0, ci = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let wi = 0, ti = 0, mi = 0;
  for (let i = 0; i < nSeg; i++) {
    const a = i / nSeg * PI * 2, da = Math.atan2(Math.sin(a - gateA), Math.cos(a - gateA));
    if (Math.abs(da) < gap) continue;
    const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, y = hAt(x, z);
    q.setFromAxisAngle(up, -a); sc.set(2.6, 9, segL + .3); p.set(x, y + 3.2, z); m4.compose(p, q, sc); wallIM.setMatrixAt(wi++, m4);
    for (let k = -1; k <= 1; k++) {
      const ox = Math.cos(a) * .9, oz = Math.sin(a) * .9, tx = -Math.sin(a) * k * 1.15, tz = Math.cos(a) * k * 1.15;
      sc.set(.5, .9, .6); p.set(x + ox + tx, y + 8.1, z + oz + tz); m4.compose(p, q, sc); merIM.setMatrixAt(mi++, m4);
    }
    for (const by of [7.55, 3.2]) { sc.set(2.7, by > 5 ? .35 : .22, segL + .32); p.set(x, y + by, z); m4.compose(p, q, sc); bandIM.setMatrixAt(bi++, m4); }
    addSolid(x, z, 2.1, 2.1, y - 2, y + 7.7);
    if (i % 9 === 0 && Math.abs(da) > gap * 2.5) {
      const tx = cx + Math.cos(a) * (R + .6), tz = cz + Math.sin(a) * (R + .6), ty = hAt(tx, tz);
      sc.set(3.1, 12, 3.1); p.set(tx, ty + 4.2, tz); q.identity(); m4.compose(p, q, sc); towIM.setMatrixAt(ti++, m4);
      for (const cy of [10.1, 5.5]) { sc.set(3.2, cy > 8 ? .4 : .25, 3.2); p.set(tx, ty + cy, tz); m4.compose(p, q, sc); capIM.setMatrixAt(ci++, m4); }
      q.setFromAxisAngle(up, -a);
      addSolid(tx, tz, 2.9, 2.9, ty - 2, ty + 10.2);
      wallTowers.push([tx, tz, ty + 10.2]);
    }
  }
  wallIM.count = wi; towIM.count = ti; merIM.count = mi; bandIM.count = bi; capIM.count = ci;
  later.pavedDisc(cx, cz, R - 2);
  if (OSM) osmStreets(R + 60);
  for (const im of [wallIM, towIM, merIM, bandIM, capIM]) { im.castShadow = im.receiveShadow = true; scene.add(im); }
  // Bab al-Yemen: two stone towers, a decorated gatehouse over the arch
  const G = new THREE.Vector2(cx + u.x * R, cz + u.y * R), gy = hAt(G.x, G.y) - .4;
  const gate = new THREE.Group(); gate.position.set(G.x, gy, G.y); gate.rotation.y = -gateA + PI / 2; scene.add(gate);
  for (const sd of [-1, 1]) {
    texBox(6, 14, 6.5, groundMats[0], roofMat, sd * 6.4, 7, 0, 7, 3.4, gate);
    box(6.3, .3, 6.8, whiteMat, sd * 6.4, 14.15, 0, gate);
    for (let k = -2; k <= 2; k++) for (const e of [-1, 1]) box(.35, .7, .2, whiteMat, sd * 6.4 + k * 1.3, 14.6, e * 3.3, gate);
    const wp = new THREE.Vector3(sd * 6.4, 0, 0).applyAxisAngle(up, gate.rotation.y);
    addSolid(G.x + wp.x, G.y + wp.z, 3.6, 3.6, gy, gy + 14.3);
    gateTops.push([G.x + wp.x, G.y + wp.z, gy + 14.3]);
  }
  texBox(6.9, 6, 6.5, upperMats[0], roofMat, 0, 10.6, 0, 7, 6.2, gate);
  box(7.1, .4, 6.8, whiteMat, 0, 7.5, 0, gate);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.3, .28, 6, 20, PI), whiteMat); arch.position.set(0, 4.3, 3.3); gate.add(arch);
  const arch2 = arch.clone(); arch2.position.z = -3.3; gate.add(arch2);
  box(.5, 4.4, 6.5, mudMat, -3.2, 2.2, 0, gate); box(.5, 4.4, 6.5, mudMat, 3.2, 2.2, 0, gate);
  mergeByMaterial(gate);
}

const trees = [];
let trunkIM, crownIM;
const TREES = {
  acacia: { th: 2.9, tr: 1, ch: 4.3, cs: [1, 1], cr: 3.1, h: [.24, .3], s: [.1, .3], l: [.78, .92], broad: true }, // full leafy shade tree
  palm: { th: 6.8, tr: .9, ch: 6.9, cs: [1, 1], cr: 2.6, h: [.2, .26], s: [.4, .55], l: [.3, .38] },
  dragon: { th: 3.4, tr: 2.2, ch: 3.7, cs: [3.3, 1.5], cr: 2.9, h: [.22, .3], s: [.25, .4], l: [.15, .21] },
};
const TT = TREES[LV.tree || 'acacia'];
// extra species planted beside the level's own: the ficus street tree with its clipped round head, and the tall pencil cypress
const SPT = {
  ficus: { th: 2.3, tr: 1, ch: 3.1, cs: [.82, .62], cr: 2.4, h: [.25, .3], s: [.3, .45], l: [.42, .52], broad: true, tk: [.7, .78] },
  cypress: { th: 1.4, tr: .9, ch: 4.6, cs: [1, 1], cr: 1.3, h: [.27, .32], s: [.35, .5], l: [.3, .38] },
};
let MAIN = null; const SPEC = {};
const treeT = t => (t.sp || MAIN).T;
// the cypress: small leaf cards packed into a tall flame-shaped spindle, about 8 m
function cypressCrown() {
  const pos = [], nor = [], uv = [], col = [], idx = [], u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let k = 0; k < 90; k++) {
    const y = rnd(-3.8, 3.9), t = (y + 3.8) / 7.7, R = 1.05 * Math.sin(Math.min(1, t * 1.25 + .08) * PI * .5) * (1 - t * .85) + .08, th = rnd(0, PI * 2), r = R * Math.sqrt(rnd(.2, 1));
    const cx = Math.cos(th) * r, cz = Math.sin(th) * r, n = new THREE.Vector3(Math.cos(th), .6, Math.sin(th)).normalize();
    q.setFromEuler(new THREE.Euler(rnd(-.3, .3), rnd(0, PI), rnd(-.3, .3))); u.set(1, 0, 0).applyQuaternion(q); v.set(0, 1, 0).applyQuaternion(q);
    const sw = rnd(.7, 1.1), sh2 = rnd(1.2, 1.8), shade = THREE.MathUtils.clamp(.75 + t * .3 + r / (R + .01) * .15, .7, 1.2), b = pos.length / 3;
    for (const [a1, a2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(cx + (u.x * a1 * sw + v.x * a2 * sh2) / 2, y + (u.y * a1 * sw + v.y * a2 * sh2) / 2, cz + (u.z * a1 * sw + v.z * a2 * sh2) / 2);
      nor.push(n.x, n.y, n.z); uv.push((a1 + 1) / 2, (a2 + 1) / 2); col.push(shade, shade, shade);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
function leafMat() { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: leafTex(), alphaTest: .4, vertexColors: true, roughness: .9, side: THREE.DoubleSide, emissive: 0x1c2a10 }); return m; }
function makeSpecies(kind, n) {
  const T = SPT[kind], broad = !!T.broad;
  const trunk = new THREE.InstancedMesh(broad ? broadTrunk() : new THREE.CylinderGeometry(.12, .2, 1, 6), new THREE.MeshStandardMaterial({ map: barkTex(), color: 0xb8a890, roughness: 1 }), n);
  const crown = new THREE.InstancedMesh(broad ? broadCrown() : cypressCrown(), leafMat(), n);
  crown.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: crown.material.map, alphaTest: .45 });
  for (const m of [trunk, crown]) { m.castShadow = m.receiveShadow = true; m.count = 0; scene.add(m); }
  return (SPEC[kind] = { T, trunk, crown, n: 0, max: n });
}
// add a tree of a given species (or the level's own when kind is null); returns false when that species is full
function plantTree(x, z, k, kind) {
  const S = kind ? SPEC[kind] : MAIN; if (!S || (kind && S.n >= S.max)) return false;
  const T = S.T, i = kind ? S.n++ : trees.filter(o => !o.sp).length;
  const t = { x, y: hAt(x, z), z, k, sp: kind ? S : null, i, burn: 0, burnt: false, heat: 0, char: 0, tint: new THREE.Color().setHSL(rnd(...T.h), rnd(...T.s), rnd(...T.l)) };
  trees.push(t); setTree(t); if (kind) S.trunk.count = S.crown.count = S.n; return t;
}
function crownGeo() {
  if (LV.tree === 'palm') { // a fan of drooping fronds
    const ps = [], ns = [];
    for (let k = 0; k < 11; k++) {
      const f = new THREE.BoxGeometry(.55, .05, 3.6).toNonIndexed(); f.translate(0, 0, 1.8); f.rotateX(k < 8 ? rnd(.35, .7) : rnd(-.5, -.2)); f.rotateY(k / 11 * PI * 2 + rnd(-.15, .15));
      ps.push(f.attributes.position.array); ns.push(f.attributes.normal.array);
    }
    const g = new THREE.BufferGeometry(), cat = arr => { const o = new Float32Array(arr.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of arr) { o.set(x, i); i += x.length; } return o; };
    g.setAttribute('position', new THREE.BufferAttribute(cat(ps), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat(ns), 3)); return g;
  }
  if (LV.tree === 'dragon') return new THREE.SphereGeometry(1, 16, 6, 0, PI * 2, 0, PI / 2); // the umbrella crown of the dragon's blood tree
  return broadCrown();
}
// real leaves (Poly Haven island_tree_02, CC0) arranged into a leaf-cluster card texture; see assets/trees/LICENSE.txt
const _tl = new THREE.TextureLoader();
function leafTex() { const t = _tl.load('assets/trees/leafcluster.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function barkTex() { const t = _tl.load('assets/trees/bark.webp'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// the canopy: about seventy crossed leaf cards filling a lumpy dome, lit as one round mass, darker underneath and inside
function broadCrown() {
  const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
  const lumps = [[0, .3, 0, 1.9], [1.5, -.2, .4, 1.4], [-1.5, -.1, -.4, 1.45], [.4, -.25, 1.5, 1.35], [-.4, -.2, -1.5, 1.4], [1, .9, -.7, 1.25], [-.9, .85, .8, 1.25], [0, 1.4, 0, 1.1]];
  for (let k = 0; k < 74; k++) {
    const L = lumps[k % lumps.length], th = rnd(0, PI * 2), ph = Math.acos(rnd(-.55, 1)), r = L[3] * Math.sqrt(rnd(.35, 1));
    c.set(L[0] + r * Math.sin(ph) * Math.cos(th), L[1] + r * Math.cos(ph) * .8, L[2] + r * Math.sin(ph) * Math.sin(th));
    n.copy(c).sub(new THREE.Vector3(0, -.4, 0)).normalize(); n.y += .9; n.normalize(); // lean the normals up so the sunlit canopy reads green, not black
    q.setFromEuler(new THREE.Euler(rnd(0, PI), rnd(0, PI), rnd(0, PI))); u.set(1, 0, 0).applyQuaternion(q); v.set(0, 1, 0).applyQuaternion(q);
    const sz = rnd(1.5, 2.2), sh = THREE.MathUtils.clamp(.78 + (c.y + 1) * .14 + (r / L[3]) * .18, .7, 1.25), b = pos.length / 3;
    for (const [a1, a2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c.x + (u.x * a1 + v.x * a2) * sz / 2, c.y + (u.y * a1 + v.y * a2) * sz / 2, c.z + (u.z * a1 + v.z * a2) * sz / 2);
      nor.push(n.x, n.y, n.z); uv.push((a1 + 1) / 2, (a2 + 1) / 2); col.push(sh, sh, sh);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
// trunk that forks into three limbs reaching up into the canopy, in metres
function broadTrunk() {
  const parts = [], lim = (r0, r1, a, b) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, v.length(), 7, 1); g.translate(0, v.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate(a.x, a.y, a.z); parts.push(g.toNonIndexed()); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), F = V(0, 2.3, 0);
  lim(.3, .2, V(0, -.3, 0), F); lim(.42, .28, V(0, -.3, 0), V(0, .35, 0)); // trunk and a flared foot
  lim(.17, .07, F, V(1.4, 3.8, .4)); lim(.16, .07, F, V(-1.3, 3.7, -.5)); lim(.15, .06, F, V(.2, 4.3, 1.3)); lim(.12, .05, F.clone().setY(1.8), V(-1.1, 3, 1)); lim(.12, .05, F.clone().setY(2), V(.9, 3.1, -1.1));
  return mergeGeometries(parts);
}
const BURNT = new THREE.Color(0x15110d), _col = new THREE.Color();
// natural boulders: a round mesh pushed in and out by noise, so each reads as a weathered stone rather than a cut shape
function boulderGeo() {
  const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, v = new THREE.Vector3();
  const n3 = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * Math.sin(y * 2.7 - z * 1.7) * Math.sin(z * 2.3 + x * 1.9);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const d = 1 + n3(v.x, v.y, v.z) * .22 + n3(v.x * 3.1, v.y * 3.1, v.z * 3.1) * .07; v.multiplyScalar(d); if (v.y < -.35) v.y = -.35 + (v.y + .35) * .3; P.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const _envTex = (f, srgb, rep) => { const t = _tl.load('models/env/' + f); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = 4; return t; };
// a leafy shrub (qat / coffee / crops): crossed leaf cards instead of a solid blob
function shrubGeo() {
  const parts = [];
  for (let k = 0; k < 5; k++) { const q = new THREE.PlaneGeometry(1.7, 1.5); q.translate(0, .55, 0); q.rotateY(k / 5 * PI + rnd(-.2, .2)); q.rotateX(rnd(-.15, .15)); parts.push(q); }
  const top = new THREE.PlaneGeometry(1.5, 1.5); top.rotateX(-PI / 2); top.translate(0, 1.05, 0); parts.push(top);
  return mergeGeometries(parts);
}
// terrace wall: a long box whose stone texture repeats along its length instead of stretching
function wallGeo() {
  const g = new THREE.BoxGeometry(1, 1, 1), uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const k = f * 4 + v; if (f < 2) uv.setXY(k, uv.getX(k) * 3.4, uv.getY(k) * 1); else if (f < 4) uv.setXY(k, uv.getX(k) * .6, uv.getY(k) * 3.4); else uv.setXY(k, uv.getX(k) * .6, uv.getY(k)); }
  return g;
}
function buildNature() {
  const rocks = new THREE.InstancedMesh(boulderGeo(), new THREE.MeshStandardMaterial({ color: LV.pal === 'socotra' ? 0xe8e4dc : 0xc4b4a2, map: _envTex('rock.jpg', true), normalMap: _envTex('rock_n.jpg'), roughness: .95 }), 420);
  const MT = later.street ? later.street.medTrees : [], TN = LV.treeN || 170;
  trunkIM = new THREE.InstancedMesh(TT.broad ? broadTrunk() : new THREE.CylinderGeometry(LV.tree === 'palm' ? .16 : .12, LV.tree === 'palm' ? .24 : .2, 1, 6), TT.broad ? new THREE.MeshStandardMaterial({ map: barkTex(), color: 0xb8a890, roughness: 1 }) : new THREE.MeshStandardMaterial({ color: LV.tree === 'palm' ? 0x6b5640 : LV.tree === 'dragon' ? 0x8f8578 : 0x4e3a28, roughness: 1 }), TN);
  crownIM = new THREE.InstancedMesh(crownGeo(), TT.broad ? new THREE.MeshStandardMaterial({ color: 0xffffff, map: leafTex(), alphaTest: .4, vertexColors: true, roughness: .9, side: THREE.DoubleSide, emissive: 0x1c2a10 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, side: LV.tree ? THREE.DoubleSide : THREE.FrontSide }), TN);
  trees.length = 0; MAIN = { T: TT, trunk: trunkIM, crown: crownIM };
  for (const k in SPEC) delete SPEC[k];
  makeSpecies('ficus', MT.length + 40); makeSpecies('cypress', 30);
  if (TT.broad) crownIM.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: crownIM.material.map, alphaTest: .45 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let ri = 0;
  const clear = (x, z) => Math.hypot(x - village.x, z - village.z) > (LV.clearR || (LV.wallR ? LV.wallR + 9 : 50)) && hAt(x, z) > seaY + .8 && (!LV.treeLow || hAt(x, z) < village.y + LV.treeLow) && (!LV.grove || vnoise(x * .03 + 9, z * .03) > .42) && (!LV.forest || (hAt(x, z) > seaY + 5 && vnoise(x * .025 + 4, z * .025) > .38)) && segDist(x, z, roadA, roadB)[0] > 7 && !later.inStreet(x, z, 4) && !houses.some(o => Math.abs(o.x - x) < o.w / 2 + 2 && Math.abs(o.z - z) < o.d / 2 + 2);
  for (const [gx3, gz3] of gardens) for (let k = 0; k < 2 && trees.length < Math.min(60, TN); k++) { // garden trees: ficus, cypress or the local tree
    const x = gx3 + rnd(-3, 3), z = gz3 + rnd(-3, 3), r = Math.random();
    if (r < .35 && plantTree(x, z, rnd(.8, 1.05), 'ficus')) continue;
    if (r < .55 && LV.tree !== 'palm' && plantTree(x, z, rnd(.85, 1.15), 'cypress')) continue;
    const t = plantTree(x, z, rnd(.9, 1.3), null); t.tint.setHSL(rnd(.2, .28), rnd(.35, .5), rnd(.22, .3)).lerp(new THREE.Color().setHSL(rnd(...TT.h), rnd(...TT.s), rnd(...TT.l)), TT.broad ? 1 : 0);
  }
  MT.forEach(([x, z], j) => { // the avenue's median: clipped ficus, with a pair of cypresses now and then
    const cyp = LV.tree !== 'palm' && j % 5 === 2;
    const t = plantTree(x, z, cyp ? rnd(.8, .95) : rnd(.85, 1), cyp ? 'cypress' : 'ficus'); if (t) t.y += .2, setTree(t);
  });
  for (let i = 0; i < (LV.forest ? 40000 : 9000) && (ri < 420 || trees.length < TN); i++) {
    const ext = LV.forest && trees.length > 200 ? 330 : 420, x = rnd(-ext, ext), z = rnd(-ext, ext);
    if (!clear(x, z)) continue;
    const y = hAt(x, z), sl = Math.abs(hAt(x + 2, z) - hAt(x - 2, z)) + Math.abs(hAt(x, z + 2) - hAt(x, z - 2));
    if (ri < 420 && (sl > 1.2 || Math.random() < .25)) {
      const k = rnd(.4, Math.random() < .1 ? 3.2 : 1.4);
      e.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); q.setFromEuler(e); s.set(k * rnd(.8, 1.6), k * rnd(.5, 1), k); p.set(x, y + k * .2, z);
      m4.compose(p, q, s); rocks.setMatrixAt(ri++, m4);
    } else if (trees.filter(o => !o.sp).length < TN && sl < 1.4) {
      if (TT.broad && Math.random() < .12 && plantTree(x, z, rnd(.85, 1.2), 'ficus')) continue; // a few ficus among the acacias
      plantTree(x, z, rnd(.8, 1.4), null);
    }
  }
  rocks.count = ri; trunkIM.count = crownIM.count = trees.filter(o => !o.sp).length;
  for (const m of [rocks, trunkIM, crownIM]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  // Haraz terraces: dry-stone retaining walls on the contours, crops just uphill of them
  const walls = new THREE.InstancedMesh(wallGeo(), new THREE.MeshStandardMaterial({ color: 0x9c958c, map: _envTex('stonewall.jpg', true), normalMap: _envTex('stonewall_n.jpg'), roughness: 1 }), 1600);
  const crops = new THREE.InstancedMesh(shrubGeo(), new THREE.MeshStandardMaterial({ color: 0x9ab070, map: leafTex(), alphaTest: .4, side: THREE.DoubleSide, roughness: .9, emissive: 0x141e0a }), 1400);
  crops.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: crops.material.map, alphaTest: .45 });
  const up = new THREE.Vector3(0, 1, 0);
  let wi = 0, ci = 0;
  for (const [gx3, gz3] of gardens) for (let c = 0; c < 9 && ci < 1398; c++) {
    const ux = gx3 + rnd(-4.5, 4.5), uz = gz3 + rnd(-4.5, 4.5), k = rnd(.35, .55);
    q.setFromAxisAngle(up, rnd(0, 3)); s.set(k, k * 1.3, k); p.set(ux, hAt(ux, uz) - k * .08, uz); m4.compose(p, q, s); crops.setMatrixAt(ci++, m4);
  }
  for (let i = 0; LV.terr && i < 60000 && wi < 1600; i++) {
    const a = rnd(0, PI * 2), r = rnd(58, 300), x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (Math.abs(x) > 340 || Math.abs(z) > 340 || segDist(x, z, roadA, roadB)[0] < 8 || later.inStreet(x, z, 4)) continue;
    if (vnoise(x * .018 + 5, z * .018) < .42) continue;
    const y = hAt(x, z), gxv = (hAt(x + 1, z) - hAt(x - 1, z)) / 2, gzv = (hAt(x, z + 1) - hAt(x, z - 1)) / 2, sl = Math.hypot(gxv, gzv);
    if (sl < .1 || sl > .75 || (y % 1.8) > .3) continue;
    q.setFromAxisAngle(up, Math.atan2(-gzv, gxv)); s.set(.6, .8, 3.4); p.set(x, y + .15, z);
    m4.compose(p, q, s); walls.setMatrixAt(wi++, m4);
    if (ci < 1398 && Math.random() < .6) for (let c = 0; c < 2; c++) {
      const ux = x - gxv / sl * rnd(.8, 1.6) + rnd(-1.2, 1.2), uz = z - gzv / sl * rnd(.8, 1.6) + rnd(-1.2, 1.2);
      q.setFromAxisAngle(up, rnd(0, 3)); const k = rnd(.35, .6); s.set(k, k * 1.2, k); p.set(ux, hAt(ux, uz) - k * .08, uz);
      m4.compose(p, q, s); crops.setMatrixAt(ci++, m4);
    }
  }
  walls.count = wi; crops.count = ci;
  walls.castShadow = walls.receiveShadow = crops.castShadow = true;
  scene.add(walls, crops);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff1df, transparent: true, opacity: rnd(.35, .6), fog: false, depthWrite: false }));
    const a = rnd(0, PI * 2), r = rnd(700, 1500);
    c.position.set(Math.cos(a) * r, village.y + rnd(260, 420), Math.sin(a) * r); c.scale.set(rnd(500, 900), rnd(90, 160), 1);
    scene.add(c);
  }
}
const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _ts = new THREE.Vector3(), _tp = new THREE.Vector3();
function setTree(t) {
  const S = t.sp || MAIN, T = S.T, k = t.k, sh = 1 - t.char * .45, tk = T.tk || [1, 1];
  if (T.broad) { _tq.setFromAxisAngle(_up, t.z * 5.1 % 6.28); _ts.set(k * tk[0], k * tk[1], k * tk[0]); _tp.set(t.x, t.y, t.z); }
  else { _tq.identity(); _ts.set(T.tr * k, T.th * k, T.tr * k); _tp.set(t.x, t.y + T.th * k / 2, t.z); }
  _tm.compose(_tp, _tq, _ts); S.trunk.setMatrixAt(t.i, _tm);
  _tq.setFromAxisAngle(_up, t.x * 7.3 % 6.28); _ts.set(T.cs[0] * k * sh, T.cs[1] * k * sh, T.cs[0] * k * sh); _tp.set(t.x, t.y + T.ch * k, t.z); _tm.compose(_tp, _tq, _ts); S.crown.setMatrixAt(t.i, _tm);
  S.crown.setColorAt(t.i, _col.copy(t.tint).lerp(BURNT, t.char));
  S.trunk.instanceMatrix.needsUpdate = S.crown.instanceMatrix.needsUpdate = true;
  if (S.crown.instanceColor) S.crown.instanceColor.needsUpdate = true;
}
function igniteTree(t) { if (t.burnt || t.burn > 0) return; t.burn = 16; t.spread = false; }
function heatTree(t, dmg) { if (t.burnt || t.burn > 0) return; t.heat += dmg; if (t.heat > 90) igniteTree(t); }
const fireLight = new THREE.PointLight(0xff8a30, 0, 26, 2);
scene.add(fireLight);
function updateFires(dt) {
  let near = null, nd = 1e9;
  for (const t of trees) {
    if (t.burn <= 0) continue;
    t.burn -= dt;
    const T = treeT(t), k = t.k, cy = t.y + T.ch * k, life = t.burn / 16;
    const inten = life > .8 ? (1 - life) * 5 : life > .2 ? 1 : life * 5;
    if (Math.random() < dt * 26 * inten) later.puff(new THREE.Vector3(t.x + rnd(-1.4, 1.4) * k * (T.broad ? 1.6 : 1), cy + rnd(-.9, .9) * k, t.z + rnd(-1.4, 1.4) * k * (T.broad ? 1.6 : 1)), { color: Math.random() < .5 ? 0xff7a1e : 0xffc04a, size: rnd(1, 1.9) * k, life: rnd(.4, .8), grow: .6, add: true, vel: new THREE.Vector3(0, 2.6, 0) });
    if (Math.random() < dt * 7) later.puff(new THREE.Vector3(t.x, cy + 1.5 * k, t.z), { color: 0x2e2824, size: 2.4 * k, life: 4, grow: 2.6, op: .65, vel: new THREE.Vector3(rnd(-.6, .6), 3.4, rnd(-.6, .6)) });
    const c = Math.min(1, 1 - life + .15);
    if (c - t.char > .04) { t.char = c; setTree(t); }
    if (!t.spread && t.burn < 10) { t.spread = true; for (const o of trees) if (o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 9 && Math.random() < .5) igniteTree(o); }
    for (const n of later.npcs) if (n.alive && !n.downed && Math.hypot(n.pos.x - t.x, n.pos.z - t.z) < 2.4) later.hurtNpc(n, 20 * dt, false);
    if (later.player.alive && !later.player.vehicle && Math.hypot(later.player.pos.x - t.x, later.player.pos.z - t.z) < 2.4) later.hurtPlayer(14 * dt);
    const d = camera.position.distanceTo(later._v.set(t.x, cy, t.z)); if (d < nd) { nd = d; near = t; }
    if (t.burn <= 0) { t.burnt = true; t.char = 1; setTree(t); }
  }
  if (near && nd < 60) { fireLight.position.set(near.x, near.y + treeT(near).ch * near.k, near.z); fireLight.intensity = rnd(14, 22); } else fireLight.intensity = 0;
}

export function __set_OSM(v) { return (OSM = v); }

export { treeT, plasterFill, facadeTex, arcadeTex, fmat, hex, RS, regionStyles, roofEdge, buildHouse, crenIM, _cq, _cs, _cp, _up, _cm, _ce, crenMatrix, buildCrenels, rubbleIM, rubbleAdd, collapseHouse, restoreHouses, makeBoat, seaBoats, buildFort, whiteMosque, souq, sites, buildAden, buildShibam, tent, buildMarib, buildSocotra, buildVillage, rubbleBase, mergeStatic, castleTops, buildTaiz, wallTowers, gateTops, gardens, mudTex, mudMat, hescoTex, hescoMat, domeMat, minaret, stall, OSM, osmSeg, osmSegments, osmClear, osmStreets, buildSanaa, trees, trunkIM, crownIM, TREES, TT, crownGeo, BURNT, _col, buildNature, _tm, _tq, _ts, _tp, setTree, igniteTree, heatTree, fireLight, updateFires, realHouses, posts };
// names that earlier modules use at run time (reached through `later`, so every module still runs in the original order)
Object.defineProperties(later, {
  sites: { get: () => sites, enumerable: true },
});
