// src/levels/houselook.js — what makes a plain house block read as a lived-in house: drawn windows and doors with glass, bars, curtains
// and carved wood; sills, hoods and balconies as real geometry; tanks, dishes, washing lines and column stubs on the roofs.
import * as THREE from 'three';
import { PI, isTouch, SET, rnd, scene } from '../core.js';
import { opening, photoMat } from './photo.js';
const LITE = isTouch || SET.lite;
// ---- windows drawn on the facade picture (the photo shader sets every opening back into the wall) ----
function glass(g, x, y, w, h, i) {
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#4d5f68'); gr.addColorStop(.35, '#2c383f'); gr.addColorStop(1, '#151a1d'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  if (i % 3 === 0) { g.fillStyle = ['#a99b82', '#7f8a86', '#a88a78'][(i / 3 | 0) % 3]; g.globalAlpha = .75; g.fillRect(x, y, w * .36, h); g.fillRect(x + w * .8, y, w * .2, h); g.globalAlpha = 1; // a curtain half drawn
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < w * .36; k += 2.4) g.fillRect(x + k, y, .8, h); }
}
// kind 'mod': glazed leaves behind iron bars; 'mud': carved wooden leaves; 'shut': wooden shutters
function pane(g, cx, top, ww, wh, kind, i) {
  const x = cx - ww / 2;
  if (kind === 'mod') {
    const fr = ['#8b8f90', '#6a5644', '#d9d5cb'][i % 3];
    g.fillStyle = fr; g.fillRect(x, top, ww, wh); glass(g, x + 1.6, top + 1.6, ww - 3.2, wh - 3.2, i);
    g.fillStyle = fr; g.fillRect(cx - .9, top, 1.8, wh); g.fillRect(x, top + wh * .3, ww, 1.4);
    if (i % 4 !== 1) { g.fillStyle = i % 2 ? '#c9c5ba' : '#3b3a38'; for (let k = 1; k < 7; k++) g.fillRect(x + k * ww / 7 - .35, top, .7, wh); for (const f of [.18, .5, .82]) g.fillRect(x, top + wh * f, ww, .8); } // iron bars
  } else if (kind === 'mud') {
    g.fillStyle = '#5d4835'; g.fillRect(x, top, ww, wh); g.fillStyle = '#7a614a'; g.fillRect(x + 1, top + 1, ww - 2, wh - 2);
    const lw = (ww - 5) / 2;
    for (const s of [0, 1]) { const lx = x + 2 + s * (lw + 1), open = (i + s) % 3 === 0;
      g.fillStyle = open ? '#1a1510' : '#4c3a2a'; g.fillRect(lx, top + 2, lw, wh * .56);
      if (!open) { g.fillStyle = '#87705a'; for (let a = 0; a < lw; a += 2.4) g.fillRect(lx + a, top + 2, .8, wh * .56); for (let b = 0; b < wh * .56; b += 2.4) g.fillRect(lx, top + 2 + b, lw, .8); } // lattice
      g.fillStyle = '#5a4532'; g.fillRect(lx + .8, top + wh * .66, lw - 1.6, wh * .26); g.fillStyle = '#8a725a'; g.fillRect(lx + 1.8, top + wh * .7, lw - 3.6, 1); }
  } else { g.fillStyle = '#5d4835'; g.fillRect(x, top, ww, wh); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, top, ww, 1.8); // shade under the lintel
  opening(g, x, top, ww, wh);
}
// a shop or store opening on the ground floor: wooden leaves or a roller shutter in the arch, now and then one standing open
function arcadeDoor(g, cx, y, r, H, i) {
  const c = ['#5f6f66', '#6f5a45', '#7d8488', '#51656f'][i % 4]; g.save(); g.beginPath(); g.arc(cx, y, r, PI, 0); g.lineTo(cx + r, H); g.lineTo(cx - r, H); g.clip();
  g.fillStyle = '#17130f'; g.fillRect(cx - r, y - r, r * 2, H); g.fillStyle = '#39454a'; g.fillRect(cx - r, y - r, r * 2, r); g.strokeStyle = '#b9b2a2'; g.lineWidth = 1.6;
  for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(cx, y); g.lineTo(cx - Math.cos(k * PI / 6) * r, y - Math.sin(k * PI / 6) * r); g.stroke(); } // iron fanlight
  g.beginPath(); g.arc(cx, y, r * .5, PI, 0); g.stroke();
  g.fillStyle = c; g.fillRect(cx - r, y, r * 2, H - y); g.fillStyle = 'rgba(0,0,0,.3)'; for (let k = y; k < H; k += 3.2) g.fillRect(cx - r, k, r * 2, 1); g.fillStyle = 'rgba(255,255,255,.12)'; for (let k = y + 1.2; k < H; k += 3.2) g.fillRect(cx - r, k, r * 2, .8);
  g.fillStyle = '#c9c2b2'; g.fillRect(cx - r, y - 1, r * 2, 2.4); g.restore(); opening(g, cx - r, y, r * 2, H - y, true);
}
// ---- materials ----
const _pm = {};
const pmat = c => _pm[c] || (_pm[c] = photoMat(new THREE.MeshStandardMaterial({ color: c, roughness: .93 }), 'plaster', { house: true, ns: .8 }));
const S = (c, r, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const M = { conc: S(0x9b958a, .95), iron: S(0x4a4540, .7, .4), black: S(0x1b1c1d, .6), white: S(0xd9d6cc, .6), blue: S(0x3f6f8f, .6), dish: Object.assign(S(0xb9b8b2, .6, .2), { side: THREE.DoubleSide }), wood: S(0x6b543d, .85),
  cloth: [0xb9b2a4, 0x7d5552, 0x566a80, 0x8a8a5c, 0x3d3d42].map(c => Object.assign(S(c, .95), { side: THREE.DoubleSide })) };
const DOORS = [null, null, 0x3f6358, 0x47606f, 0x6e6a60, 0x7a4f3c].map(c => c && S(c, .55, .15)); // painted steel doors beside the wooden ones
// many boxes as one mesh. list: [w, h, d, x, y, z]
const UNIT = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
function boxes(list, mat) {
  if (!list.length) return; const P = UNIT.attributes.position.array, N = UNIT.attributes.normal.array, n = P.length, p = new Float32Array(n * list.length), q = new Float32Array(n * list.length);
  list.forEach(([w, h, d, x, y, z], i) => { const o = i * n; for (let k = 0; k < n; k += 3) { p[o + k] = P[k] * w + x; p[o + k + 1] = P[k + 1] * h + y; p[o + k + 2] = P[k + 2] * d + z; } q.set(N, o); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n / 3 * 2 * list.length), 2));
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m);
}
// windows per face: the picture is stretched a little so a whole number of windows fits and none is cut at a corner
const bays = (W, cols) => Math.max(1, Math.round(W * cols / 7));
// sills, sun hoods and balconies on the four faces of the upper storeys. win: { cols, y0, y1 (metres above the floor line), w, kind }
function dress(x, z, w, d, yb, nf, fh, win, mat, front) {
  if (!win || nf <= 0 || LITE) return; const L = [], rail = [];
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const W = nx ? d : w, D = (nx ? w : d) / 2, n = bays(W, win.cols), st = W / n, ww = win.w * st * win.cols / 7;
    const put = (list, u, y, a, h, out, o = 0) => { const c = D + o + out / 2; list.push(nx ? [out, h, a, x + nx * c, y, z + u] : [a, h, out, x + u, y, z + nz * c]); };
    const isF = front && front[0] === nx && front[1] === nz, bal = isF && win.kind !== 'mud' && Math.random() < .5 ? (Math.random() * n) | 0 : -1;
    for (let i = 0; i < n; i++) { const u = (i + .5) * st - W / 2;
      for (let f = 0; f < nf; f++) { const y = yb + f * fh;
        if (i === bal) { put(L, u, y + .05, ww + .7, .14, .95); put(L, u, y + win.y0 - .06, ww + .7, .06, .06, .89);
          for (let k = 0; k <= 8; k++) put(rail, u + (k / 8 - .5) * (ww + .62), y + win.y0 / 2, .03, win.y0 - .1, .03, .9);
          for (const s of [-1, 1]) for (let k = 0; k < 4; k++) put(rail, u + s * (ww + .62) / 2, y + win.y0 / 2, .03, win.y0 - .1, .03, .1 + k * .22);
        } else put(L, u, y + win.y0 - .05, ww + .22, .08, win.kind === 'mud' ? .07 : .12);
        if (win.kind === 'mod') put(L, u, y + win.y1 + .1, ww + .4, .07, .38);
      } }
  }
  boxes(L, mat); boxes(rail, M.iron);
}
let TANK = null, DISH = null;
function part(geo, mat, x, y, z, ry = 0, s = 1) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; scene.add(m); }
// what stands on the roof. The middle stays free for the men posted there; o: { old: historic mud or stone town, modern: concrete }
function roofStuff(x, z, w, d, y, o) {
  if (!TANK) { TANK = new THREE.LatheGeometry([[0, 0], [.52, 0], [.55, .06], [.55, .9], [.46, 1.06], [.2, 1.14], [.19, 1.24], [0, 1.25]].map(a => new THREE.Vector2(...a)), LITE ? 10 : 14);
    DISH = new THREE.SphereGeometry(.75, 12, 4, 0, PI * 2, 0, .72); DISH.translate(0, -.75, 0); DISH.scale(1, 1, 1); DISH.rotateX(-PI / 2 + .75 + PI); }
  const hw = w / 2 - 1.15, hd = d / 2 - 1.15; if (hw < 1.2 || hd < 1.2) return;
  if (Math.random() < (o.old ? .35 : .75)) { const tx = x + hw, tz = z - hd, n = Math.random() < .3 && hd > 2.2 ? 2 : 1, tm = [M.black, M.black, M.white, M.blue][(Math.random() * 4) | 0];
    for (let k = 0; k < n; k++) { boxes([[1.05, .35, .18, tx, y + .17, tz + k * 1.25 - .33], [1.05, .35, .18, tx, y + .17, tz + k * 1.25 + .33]], M.conc); part(TANK, tm, tx, y + .35, tz + k * 1.25, 0, rnd(.88, 1.05)); } }
  if (Math.random() < (o.old ? .3 : .6)) { const dx = x - hw, dz = z + hd; boxes([[.06, .9, .06, dx, y + .45, dz], [.5, .05, .5, dx, y + .03, dz]], M.iron); part(DISH, M.dish, dx, y + 1, dz, -.5, rnd(.75, 1.05)); }
  if (!LITE && Math.random() < .3) { const lz = z + hd + .35, L = Math.min(3.4, hw * 1.5), x0 = x + hw - L; // a washing line
    boxes([[.05, 1.7, .05, x0, y + .85, lz], [.05, 1.7, .05, x0 + L, y + .85, lz], [L, .015, .015, x0 + L / 2, y + 1.62, lz]], M.iron);
    for (let u = .35; u < L - .5; u += rnd(.6, .95)) { const g = new THREE.PlaneGeometry(rnd(.4, .7), rnd(.6, 1.05)); g.translate(0, -g.parameters.height / 2, 0); part(g, M.cloth[(Math.random() * 5) | 0], x0 + u, y + 1.62, lz); } }
  if (o.modern && Math.random() < .35) { const c = [], r = []; // columns left ready for the next storey
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = x + sx * (w / 2 - .2), pz = z + sz * (d / 2 - .2); c.push([.3, 1.15, .3, px, y + .57, pz]); if (!LITE) for (const [a, b] of [[.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]]) r.push([.025, .75, .025, px + a, y + 1.5, pz + b]); }
    boxes(c, M.conc); boxes(r, M.iron); }
}
export { pane, glass, arcadeDoor, pmat, boxes, bays, dress, roofStuff, DOORS };
