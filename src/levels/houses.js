// src/levels/houses.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
import { LV, PI, canvasTex, canvasTexHi, rnd } from '../core.js';
import { glass } from './houselook.js';
import { facadeCanvas, opening, photoMat, wall, wallMat } from './photo.js';
// ---- Yemeni tower houses (Haraz / Sana'a style) ----
const STY = [
  { st: [92, 74, 58], up: [124, 96, 70], mor: '#463526' },   // Haraz brown stone
  { st: [74, 71, 68], up: [94, 88, 82], mor: '#35312d' },    // dark basalt
  { st: [104, 80, 58], up: [146, 100, 66], mor: '#563823' }, // fired-brick upper floors
  { st: [120, 108, 92], up: [214, 206, 190], mor: '#cbbfa9' }, // lime-plastered (Taiz)
  { st: [112, 96, 78], up: [206, 172, 120], mor: '#c09a64' },  // ochre-painted (Taiz)
];
function stoneFill(g, w, h, base, bh, mor, kind) {
  if (wall(g, w, h, kind || (bh < 10 ? 'brick' : 'stone'), base)) return; // photographed brick or stone
  g.fillStyle = mor; g.fillRect(0, 0, w, h);
  const m = Math.max(.6, bh * .1), e = Math.max(.5, bh * .1);
  for (let y = 0; y < h; y += bh) {
    let x = -Math.random() * bh * 2;
    while (x < w) {
      const bw = rnd(bh * 1.3, bh * 2.7), v = rnd(-16, 16);
      g.fillStyle = `rgb(${base[0] + v | 0},${base[1] + v * .9 | 0},${base[2] + v * .8 | 0})`;
      g.fillRect(x + m, y + m, bw - 2 * m, bh - 2 * m);
      g.fillStyle = 'rgba(255,240,220,.14)'; g.fillRect(x + m, y + m, bw - 2 * m, e);              // lit top edge
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + m, y + bh - m - e, bw - 2 * m, e);           // shadowed lower edge
      if (bh > 8) for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,245,230'},.07)`; g.fillRect(x + rnd(2, bw - 5), y + rnd(2, bh - 4), rnd(2, 6), rnd(1, 3)); }
      x += bw;
    }
  }
}
const QCOL = ['#c0392b', '#2e6fb5', '#e2b93b', '#3e9a5a'];
function qamariya(g, cx, y, r, seed) {
  g.fillStyle = '#f2ede3'; g.beginPath(); g.arc(cx, y, r + 6, PI, 0); g.fill();
  for (let k = 0; k < 6; k++) { g.fillStyle = QCOL[(k + seed) % 4]; g.beginPath(); g.moveTo(cx, y); g.arc(cx, y, r, PI + k * PI / 6, PI + (k + 1) * PI / 6); g.fill(); }
  g.strokeStyle = '#f2ede3'; g.lineWidth = 2.5;
  for (let k = 0; k <= 6; k++) { g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + Math.cos(PI + k * PI / 6) * r, y + Math.sin(PI + k * PI / 6) * r); g.stroke(); }
  g.beginPath(); g.arc(cx, y, r * .42, PI, 0); g.stroke();
}
function frieze(g, w, y) {
  g.fillStyle = '#efe9de'; g.fillRect(0, y, w, 4); g.fillRect(0, y + 15, w, 3); g.fillRect(0, y + 21, w, 1.5);
  for (let x = 0; x < w; x += 12) { g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x + 6, y + 13); g.lineTo(x + 12, y + 4); g.fill(); }
  for (let x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, y + 18.5); g.lineTo(x + 2.5, y + 16); g.lineTo(x + 5, y + 18.5); g.lineTo(x + 2.5, y + 21); g.fill(); } // diamond row
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 22.5, w, 2);
}
function upperTex(s, seed) {
  return facadeCanvas(256, 256, (g, w, h) => {
    stoneFill(g, w, h, s.up, 6.5, s.mor, LV.id === 'sanaa' || s === STY[2] ? 'brick' : 'stone'); // the highland towns outside Sana'a build in stone to the top
    for (let f = 0; f < 2; f++) {
      const fy = f * 128;
      frieze(g, w, fy);
      for (let b = 0; b < 2; b++) {
        const cx = 64 + b * 128, top = fy + 66;
        g.fillStyle = '#efe9de'; g.fillRect(cx - 34, top - 6, 68, 62);
        g.fillStyle = s.mor; g.fillRect(cx - 31, top - 3, 62, 56);
        g.fillStyle = '#efe9de'; g.fillRect(cx - 29, top - 1, 58, 52);
        for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(cx - 32 + k * 8, top + 58, 1.8, 0, 7); g.fill(); } // dotted sill band
        for (const sx of [-48, 48]) { g.fillRect(cx + sx - 5, top + 6, 10, 10); g.fillStyle = '#1b120b'; g.fillRect(cx + sx - 3, top + 8, 6, 6); g.fillStyle = '#efe9de'; } // small lights
        g.fillStyle = '#665039'; g.fillRect(cx - 24, top, 48, 46); opening(g, cx - 24, top, 48, 46);
        for (const s of [0, 1]) { const lx = cx - 22 + s * 23, i = seed * 3 + b * 5 + f * 7 + s; // two leaves: glazed above, a carved panel below; some shutters stay closed
          if (i % 5 === 2) { g.fillStyle = '#54402d'; g.fillRect(lx, top + 2, 21, 42); g.fillStyle = '#7d654c'; for (let k = 0; k < 9; k++) g.fillRect(lx + 1, top + 4 + k * 4.4, 19, 1.2); continue; }
          glass(g, lx, top + 2, 21, 29, i); g.fillStyle = '#665039'; g.fillRect(lx + 9.8, top + 2, 1.4, 29); g.fillRect(lx, top + 16, 21, 1.4);
          g.fillStyle = '#4f3b29'; g.fillRect(lx + 1, top + 34, 19, 9); g.fillStyle = '#7d654c'; g.fillRect(lx + 4, top + 37, 13, 1.2); g.fillRect(lx + 4, top + 40, 13, 1.2); }
        qamariya(g, cx, top - 8, 23, seed + b + f);
        g.fillStyle = '#efe9de';
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(cx + k * 11, top - 40, 2.2, 0, 7); g.fill(); }
      }
    }
  });
}
function floorTex(s) {
  return facadeCanvas(256, 128, (g, w, h) => {
    stoneFill(g, w, h, s.st, 10.5, s.mor);
    for (const cx of [64, 192]) { g.fillStyle = '#e8e1d4'; g.fillRect(cx - 9, 34, 18, 30); g.fillStyle = '#140d08'; g.fillRect(cx - 4, 38, 8, 22); opening(g, cx - 4, 38, 8, 22); }
  });
}
const doorTex = canvasTexHi(64, 128, (g) => {
  g.fillStyle = '#efe9de'; g.fillRect(0, 0, 64, 128); g.beginPath(); g.arc(32, 34, 30, PI, 0); g.fill();
  g.fillStyle = '#4b2d18'; g.fillRect(8, 36, 48, 92); g.beginPath(); g.arc(32, 36, 24, PI, 0); g.fill();
  g.fillStyle = '#2f1c0f'; for (let x = 8; x < 56; x += 8) g.fillRect(x, 36, 1.5, 92);
  g.fillStyle = '#b89a5a'; for (let y = 50; y < 128; y += 18) for (let x = 13; x < 56; x += 12) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
});
const relief = (t, r = .93) => t.userData.data ? wallMat(t, r) : new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: r });
const upperMats = STY.map((s, i) => relief(upperTex(s, i)));
const groundMats = STY.map(s => relief(floorTex(s), .97));
const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: .8 });
const whiteMat = photoMat(new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: .9 }), 'plaster', { house: true, ns: .7 });
const roofMat = photoMat(new THREE.MeshStandardMaterial({ color: 0xb3a288, roughness: .97 }), 'plaster', { house: true, ns: 1.2 });
const soft = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });


export { STY, stoneFill, QCOL, qamariya, frieze, upperTex, floorTex, doorTex, relief, upperMats, groundMats, doorMat, whiteMat, roofMat, soft };
