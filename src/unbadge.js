// src/unbadge.js — the soldier avatars come with a foreign army's flag, unit badges, ranks and name tapes painted on their
// clothes. Each is covered, on the picture itself as it loads, with plain cloth from elsewhere on the same picture.
// A patch: [x, y, w, h, sourceX, sourceY]; without a source the area is flattened to its own average (a blank tape).
const SLEEVES = [[130, 536, 84, 116, 112, 660], [809, 536, 84, 116, 830, 660]], CHEST = [[403, 557, 72, 25, 440, 70], [548, 554, 74, 27, 500, 90], [496, 598, 40, 40, 470, 60]];
const VEST = [[484, 367, 54, 14], [566, 946, 36, 42, 480, 40]], CAP = [[431, 294, 51, 20, 398, 313]];
const BODY = {
  1: [...SLEEVES, ...VEST], 2: [...SLEEVES, [403, 559, 54, 24, 440, 70], [564, 554, 54, 24, 500, 90], CHEST[2]],
  3: [[127, 505, 96, 101, 780, 90], [795, 505, 108, 101, 780, 90], ...VEST], 4: [...SLEEVES, ...VEST],
  5: [[130, 517, 84, 114, 112, 215], [809, 517, 84, 114, 820, 225], ...CHEST], 6: [...SLEEVES, ...CHEST] };
const mean = (d, keep = () => true) => { const m = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (keep(i / 4)) { n++; for (let k = 0; k < 3; k++) m[k] += d[i + k]; } return m.map(v => v / (n || 1)); };
function cover(g, [x, y, w, h, sx, sy], relief) {
  const F = 5, to = g.getImageData(x, y, w, h), d = to.data, from = sx == null ? null : g.getImageData(sx, sy, w, h).data;
  // match the light of the cloth around the badge
  const edge = mean(d, i => { const a = i % w, b = i / w | 0; return a < 4 || b < 4 || a >= w - 4 || b >= h - 4; }), own = mean(from || d), gain = own.map((v, k) => relief ? 1 : Math.min(1.25, Math.max(.8, edge[k] / (v || 1))));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = Math.min(1, (Math.min(i, j, w - 1 - i, h - 1 - j) + .5) / F), a = e * e * (3 - 2 * e), q = (j * w + i) * 4;
    for (let k = 0; k < 3; k++) { const v = from ? from[q + k] * gain[k] : own[k]; d[q + k] += (v - d[q + k]) * a; } }
  g.putImageData(to, x, y);
}
export function unbadge(root, id) {
  const seen = new Set();
  root.traverse(o => { const m = o.isMesh && o.material; if (!m) return;
    const list = /_body/.test(m.name) ? BODY[id] : /_head/.test(m.name) && (id === 2 || id >= 5) ? CAP : null; if (!list) return;
    for (const t of [m.map, m.normalMap]) { // the colours, and the relief that would still show the badge's outline
      if (!t || !t.image || seen.has(t)) continue; seen.add(t);
      const c = document.createElement('canvas'), w = c.width = t.image.width, k = w / (list === CAP ? 512 : 1024); c.height = t.image.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0); for (const p of list) cover(g, p.map(v => Math.round(v * k)), t === m.normalMap); t.image = c; t.needsUpdate = true; } });
}
