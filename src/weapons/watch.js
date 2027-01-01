// src/weapons/watch.js — the fighter's wristwatch: a black digital field watch on an olive rubber strap, worn on the back of the left wrist,
// its face turned to the side the shooter sees with the weapon in hand, cut to the section of the model's own forearm
import * as THREE from 'three';
import { NIGHT } from '../core.js';
const V3 = THREE.Vector3, TAU = Math.PI * 2;

// the outline of the arm across its axis at x: its reach from the middle in n directions
function section(pts, idx, x, c, n) {
  const seg = [], out = new Float32Array(n);
  for (let t = 0; t < idx.length; t += 3) { const hit = [];
    for (let e = 0; e < 3; e++) { const a = pts[idx[t + e]], b = pts[idx[t + (e + 1) % 3]]; if (!a || !b) { hit.length = 0; break; } if ((a.x - x) * (b.x - x) < 0) { const k = (x - a.x) / (b.x - a.x); hit.push([a.y + (b.y - a.y) * k - c[0], a.z + (b.z - a.z) * k - c[1]]); } }
    if (hit.length === 2) seg.push(hit); }
  for (let i = 0; i < n; i++) { const g = i / n * TAU, dy = Math.sin(g), dz = Math.cos(g);
    for (const [p, q] of seg) { const ey = q[0] - p[0], ez = q[1] - p[1], den = dy * ez - dz * ey; if (Math.abs(den) < 1e-9) continue; const r = (p[0] * ez - p[1] * ey) / den, k = (p[0] * dz - p[1] * dy) / den; if (r > 0 && k >= -.001 && k <= 1.001) out[i] = Math.max(out[i], r); } }
  return out;
}
// seven-segment figures: which of a b c d e f g are lit
const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const DAYS = { S: '01111 10000 10000 01110 00001 00001 11110', U: '10001 10001 10001 10001 10001 10001 01110', N: '10001 11001 10101 10101 10011 10001 10001', M: '10001 11011 10101 10101 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', T: '11111 00100 00100 00100 00100 00100 00100', E: '11111 10000 10000 11110 10000 10000 11111', W: '10001 10001 10001 10101 10101 11011 10001', D: '11110 10001 10001 10001 10001 10001 11110', H: '10001 10001 10001 11111 10001 10001 10001', F: '11111 10000 10000 11110 10000 10000 10000', R: '11110 10001 10001 11110 10100 10010 10001', I: '01110 00100 00100 00100 00100 00100 01110', A: '01110 10001 10001 11111 10001 10001 10001' };
function digit(g, n, x, y, w, h, t) { // x, y = top left
  const H = (X, Y) => { g.beginPath(); g.moveTo(X + t * .15, Y); g.lineTo(X + t * .6, Y - t / 2); g.lineTo(X + w - t * .6, Y - t / 2); g.lineTo(X + w - t * .15, Y); g.lineTo(X + w - t * .6, Y + t / 2); g.lineTo(X + t * .6, Y + t / 2); g.fill(); };
  const V = (X, Y) => { const l = h / 2; g.beginPath(); g.moveTo(X, Y + t * .15); g.lineTo(X + t / 2, Y + t * .6); g.lineTo(X + t / 2, Y + l - t * .6); g.lineTo(X, Y + l - t * .15); g.lineTo(X - t / 2, Y + l - t * .6); g.lineTo(X - t / 2, Y + t * .6); g.fill(); };
  const on = SEG[n]; if (on.includes('a')) H(x, y); if (on.includes('g')) H(x, y + h / 2); if (on.includes('d')) H(x, y + h); if (on.includes('f')) V(x, y); if (on.includes('b')) V(x + w, y); if (on.includes('e')) V(x, y + h / 2); if (on.includes('c')) V(x + w, y + h / 2);
}
// the screen shows the player's own clock: day, hours and minutes, seconds, month-day
function screen() {
  const ring = document.createElement('canvas'), c = document.createElement('canvas'); ring.width = ring.height = c.width = c.height = 320; const q = ring.getContext('2d'), g = c.getContext('2d'); q.translate(160, 160);
  q.fillStyle = '#0b0c0c'; q.fillRect(-160, -160, 320, 320);
  for (let i = 0; i < 60; i++) { q.save(); q.rotate(i / 60 * TAU); q.fillStyle = i % 5 ? '#6f7370' : '#b9bcb6'; if (i % 5) q.fillRect(-1, -152, 2, 13); q.restore(); }
  q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 17px Arial'; q.fillStyle = '#b9bcb6'; for (let i = 1; i < 12; i++) { q.save(); q.rotate(i / 12 * TAU); q.fillText(String(i * 5).padStart(2, '0'), 0, -145); q.restore(); }
  q.fillStyle = '#c8342a'; q.beginPath(); q.moveTo(-9, -155); q.lineTo(9, -155); q.lineTo(0, -138); q.fill();
  q.fillStyle = '#030504'; q.beginPath(); q.arc(0, 0, 130, 0, TAU); q.fill();
  const LIT = '#8fe62e', t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; let was = -1;
  const draw = () => { const d = new Date(), sec = d.getSeconds(); if (sec === was || document.hidden) return; was = sec; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(ring, 0, 0); g.translate(160, 160);
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * TAU); g.fillStyle = i <= sec ? LIT : '#3f5f22'; g.beginPath(); g.moveTo(-4, -124); g.lineTo(4, -124); g.lineTo(0, -114); g.fill(); g.restore(); }
    g.fillStyle = LIT; const day = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d.getDay()]; [...day].forEach((ch, k) => DAYS[ch].split(' ').forEach((row, y) => [...row].forEach((b, x) => { if (b === '1') g.fillRect(-58 + k * 41 + x * 6.6, -88 + y * 6.2, 5.6, 5.2); })));
    const h = d.getHours() % 12 || 12, m = d.getMinutes(); if (h > 9) digit(g, 1, -106, -28, 24, 58, 9); digit(g, h % 10, -70, -28, 27, 58, 9); g.fillRect(-31, -14, 8, 8); g.fillRect(-31, 10, 8, 8); digit(g, m / 10 | 0, -11, -28, 27, 58, 9); digit(g, m % 10, 30, -28, 27, 58, 9);
    digit(g, sec / 10 | 0, 70, 2, 12, 28, 5); digit(g, sec % 10, 91, 2, 12, 28, 5);
    const date = (d.getMonth() + 1) + '-' + d.getDate(), wide = ch => ch === '1' ? 12 : ch === '-' ? 22 : 25; let X = -[...date].reduce((n, ch) => n + wide(ch), -9) / 2; // month-day, centred
    for (const ch of date) { if (ch === '-') g.fillRect(X, 67, 13, 5); else digit(g, +ch, ch === '1' ? X - 13 : X, 54, 15, 32, 5.5); X += wide(ch); }
    t.needsUpdate = true; };
  draw(); setInterval(draw, 250); return t;
}
function strapTex() { // olive rubber: a raised middle with a honeycomb, a groove along each edge
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#454a35'; g.fillRect(0, 0, 512, 64); let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.lineWidth = 1.6; for (let y = 0; y < 5; y++) for (let x = 0; x < 43; x++) { const X = x * 12 + (y % 2) * 6, Y = 12 + y * 10; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(X + Math.sin(k / 6 * TAU) * 5.6, Y + Math.cos(k / 6 * TAU) * 5.6); g.closePath(); g.fillStyle = '#4e543c'; g.fill(); g.strokeStyle = '#2b2f21'; g.stroke(); }
  g.fillStyle = '#3f4431'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 56, 512, 8); g.fillStyle = '#23261b'; g.fillRect(0, 7, 512, 2); g.fillRect(0, 55, 512, 2);
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? 'rgba(10,12,6,.14)' : 'rgba(170,165,130,.10)'; g.fillRect(rnd() * 512, rnd() * 64, 1 + rnd() * 4, 1 + rnd() * 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// mesh: the arms as they hold the weapon (the skin near the hand turns with it, so the strap is cut to this very pose), fore: the forearm bone
// X: how far down the forearm (the cuff ends at .184, the wrist bends at .271)
// toward: which way the face looks round the arm [y, z]: +y the thumb's side, -y the little finger's, -z the back of the wrist
let MAT = null;
export function wristWatch(mesh, fore, toward, X) {
  if (!MAT) { const lcd = screen(); MAT = { strap: new THREE.MeshStandardMaterial({ map: strapTex(), color: 0xa8a8a8, roughness: .82, side: THREE.DoubleSide }), dial: new THREE.MeshStandardMaterial({ map: lcd, color: 0x8a8a8a, emissive: 0xffffff, emissiveMap: lcd, emissiveIntensity: .75, roughness: .2, metalness: 0 }), body: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .15, roughness: .55 }) }; }
  MAT.dial.defines.KEEP_LIT = ''; if (NIGHT) MAT.dial.emissiveIntensity = .12;
  const geo = mesh.geometry, left = geo.userData.left, inv = fore.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const pa = geo.attributes.position, pts = [], N = 48, W = .0088, g = new THREE.Group(); g.name = 'watch';
  for (let i = 0; i < pa.count; i++) { let p = null; if (left[i]) { p = mesh.getVertexPosition(i, new V3()).applyMatrix4(inv); if (Math.hypot(p.y, p.z) > .075) p = null; } pts.push(p); }
  const idx = geo.index.array, c = [0, -.008], secs = [X - W, X, X + W].map(x => section(pts, idx, x, c, N));
  const rad = (i, k) => { const a = secs[k]; let m = 0; for (let j = -1; j <= 1; j++) m += a[(i + j + N) % N]; return Math.max(m / 3, a[i % N]); };
  // strap: a rounded band round the arm
  const prof = [[-1, .0002, 0], [-1, .002, .08], [-.82, .003, .16], [0, .0033, .5], [.82, .003, .84], [1, .002, .92], [1, .0002, 1]], P = [], U = [], I = [], M = prof.length;
  for (let i = 0; i <= N; i++) { const a = i / N * TAU; for (const [x, h, v] of prof) { const e = x < 0 ? 0 : 2, r = rad(i, 1) + (rad(i, e) - rad(i, 1)) * Math.abs(x) + h; P.push(X + x * W, c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r); U.push(i / N * 2, v); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.setIndex(I); sg.computeVertexNormals();
  g.add(new THREE.Mesh(sg, MAT.strap));
  // case: turned from one profile, lugs and crown; it sits flat on the strap, facing out the way it is told
  const out = new V3(0, ...toward).normalize(), ang = (Math.atan2(out.y, out.z) + TAU) % TAU, r0 = rad(Math.round(ang / TAU * N) % N, 1), right = new V3(1, 0, 0), up = new V3().crossVectors(out, right);
  const face = new THREE.Group(); face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out)); face.position.set(X, c[0], c[1]).addScaledVector(out, r0 + .0005);
  const body = MAT.body, BLACK = [.018, .019, .02], GREY = [.085, .087, .088], OLIVE = [.03, .035, .02], put = (to, geo, col, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, body); m.userData.col = col; m.position.set(x, y, z); to.add(m); return m; };
  const turn = a => new THREE.LatheGeometry(a.map(q => new THREE.Vector2(...q)), LATHE).rotateX(Math.PI / 2);
  put(face, turn([[0, -.001], [.0178, -.001], [.0192, .0006], [.0192, .0046], [.0186, .0052], [.0198, .0058], [.0198, .0076], [.0188, .0088], [.0164, .0092], [.0154, .0088], [.0150, .0078]]), BLACK);
  for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, x = Math.cos(a) * .0177, y = Math.sin(a) * .0177; put(face, new THREE.CylinderGeometry(.0013, .0013, .0008, 10).rotateX(Math.PI / 2), GREY, x, y, .0092); put(face, new THREE.BoxGeometry(.0019, .0004, .0004).rotateZ(a), BLACK, x, y, .0095); } // the four screws
  for (const a of [0, 1, 2, 3]) put(face, new THREE.BoxGeometry(.0004, .0022, .0004).rotateZ(a * Math.PI / 2), GREY, Math.sin(a * Math.PI / 2) * -.0177, Math.cos(a * Math.PI / 2) * .0177, .0091);
  for (const sx of [-1, 1]) for (const a of [-.42, .42]) put(face, new THREE.CylinderGeometry(.0017, .0019, .0034, 10).rotateZ(-sx * Math.PI / 2 + sx * a), GREY, sx * Math.cos(a) * .0202, Math.sin(a) * .0202, .003); // buttons
  for (const sy of [-1, 1]) { const l = put(face, new THREE.BoxGeometry(.0192, .0078, .004), OLIVE, 0, sy * .0192, .0008); l.rotation.x = -sy * .5; } // the strap's shoulders
  const dial = new THREE.Mesh(new THREE.CircleGeometry(.0153, 40), MAT.dial); dial.position.z = .0079; face.add(dial);
  g.add(face);
  // buckle on the far side
  const ba = ang + Math.PI, br = rad(Math.round(ba / TAU * N) % N, 1) + .0042, bo = new V3(0, Math.sin(ba), Math.cos(ba)), bk = new THREE.Group(); bk.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, new V3().crossVectors(bo, right), bo)); bk.position.set(X, c[0], c[1]).addScaledVector(bo, br);
  for (const [x, y, w, h] of [[-.0104, 0, .0018, .012], [.0104, 0, .0018, .012], [0, .0056, .0224, .0018], [0, -.0056, .0224, .0018], [0, 0, .0016, .011]]) { put(bk, new THREE.BoxGeometry(w, h, .0018), BLACK, x, y, 0); }
  g.add(bk);
  // the whole case in one piece: three things to draw instead of thirteen
  g.updateMatrixWorld(true); const bits = []; g.traverse(o => { if (o.isMesh && o.material === body) bits.push(o); }); const SP = [], SN = [], SC = [];
  for (const o of bits) { const q = o.geometry.toNonIndexed().applyMatrix4(o.matrixWorld); SP.push(...q.attributes.position.array); SN.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) SC.push(...o.userData.col); o.parent.remove(o); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); mg.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(SC, 3)); g.add(new THREE.Mesh(mg, body)); g.remove(bk);
  return g;
}
const LATHE = 36;
