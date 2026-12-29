// src/geo/ymap.js — interactive operations map of Yemen: Sentinel-2 mosaic, governorate lines, the real road network
// with road distances between the mission governorates, towns, districts and (zoomed in) villages and hamlets.
// Click a mission marker to go straight to it. Drag to pan, wheel / pinch to zoom.
import { LEVELS } from '../core.js';

// governorate names as written on official maps (the OCHA source drops hamzas and writes ه for ة)
const GOVN = { 'اب': 'إب', 'ابين': 'أبين', 'امانة العاصمه': 'أمانة العاصمة', 'حجه': 'حجة', 'الحديده': 'الحديدة', 'شبوه': 'شبوة', 'صعده': 'صعدة', 'المهره': 'المهرة', 'ريمه': 'ريمة', 'مارب': 'مأرب' };
const D = {}; let BOX = null, IMG = null, base = null;
const cells = new Map();
function getJ(u) { return fetch(u).then(r => r.ok ? r.json() : null).catch(() => null); }
function load() {
  if (base) return base;
  base = Promise.all([getJ('geo/yemen_box.json'), getJ('geo/yemen.json'), getJ('geo/roads.json'), new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/sat/yemen.webp'; })])
    .then(([b, y, r, i]) => { BOX = b; D.y = y; D.r = r; IMG = i; });
  return base;
}
const mercY = la => Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360));
// lon/lat -> image pixels of the mosaic
function ll2i(lo, la) { const W = BOX.w, H = BOX.h; return [(lo - BOX.lo0) / (BOX.lo1 - BOX.lo0) * W, (mercY(BOX.la1) - mercY(la)) / (mercY(BOX.la1) - mercY(BOX.la0)) * H]; }
function i2ll(x, y) { const lo = BOX.lo0 + x / BOX.w * (BOX.lo1 - BOX.lo0), m = mercY(BOX.la1) - y / BOX.h * (mercY(BOX.la1) - mercY(BOX.la0)); return [lo, (2 * Math.atan(Math.exp(m)) - Math.PI / 2) * 180 / Math.PI]; }
const kmBetween = (a, b) => { const R = 6371, p = Math.PI / 180, dla = (b[1] - a[1]) * p, dlo = (b[0] - a[0]) * p, h = Math.sin(dla / 2) ** 2 + Math.cos(a[1] * p) * Math.cos(b[1] * p) * Math.sin(dlo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

// the place each mission sits on (from the level geography files)
const MIS = { sanaa: [44.2125, 15.3535], aden: [45.03, 12.79], taiz: [44.02, 13.58], hodeidah: [42.95, 14.8], dhamar: [44.4, 14.543], marib: [45.32, 15.46], amran: [43.94, 15.66], hajjah: [43.605, 15.694], saada: [43.76, 16.94], shibam: [48.63, 15.93], hazm: [44.77, 16.16], socotra: [53.99, 12.65], haraz: [43.95, 15.1], anan: [44.4475, 16.8558], ghula: [43.97, 15.78] };

function mountYMap(host, { onGo, title } = {}) {
  host.innerHTML = `<div class="ym"><canvas></canvas><div class="ymb"><button data-z="1">＋</button><button data-z="-1">－</button><button data-z="0">⤢</button></div>
    <div class="ymi"></div></div><p class="mhint">${title || ''}اسحب للتحريك وكبّر لرؤية القرى والمحلّات · اضغط على علامة مهمة للانتقال إليها · المسافات بالكيلومتر على الطرق الرئيسية حسب بيانات OpenStreetMap</p>`;
  const wrap = host.querySelector('.ym'), cv = wrap.querySelector('canvas'), g = cv.getContext('2d'), info = wrap.querySelector('.ymi');
  let k = 1, ox = 0, oy = 0, W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1), hits = [], meas = null;
  const toS = (x, y) => [(x - ox) * k, (y - oy) * k];
  const fit = () => { k = Math.min(W / BOX.w, H / BOX.h) * 1.05; ox = (BOX.w - W / k) / 2; oy = (BOX.h - H / k) / 2; };
  function size() { const r = wrap.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
  function needCells() { // villages: only cells on screen, only zoomed in
    if (k < 1.6) return [];
    const [a0, b1] = i2ll(ox, oy), [a1, b0] = i2ll(ox + W / k, oy + H / k), out = [];
    for (const c of D.y.cells) { const [lo, la] = c.split('_').map(Number); if (lo + 1 < a0 || lo > a1 || la + 1 < b0 || la > b1) continue;
      if (!cells.has(c)) { cells.set(c, null); getJ('geo/p/' + c + '.json').then(v => { cells.set(c, v || []); draw(); }); }
      else if (cells.get(c)) out.push(cells.get(c)); }
    return out;
  }
  function line(arr, i0) { g.beginPath(); for (let i = i0; i < arr.length; i += 2) { const [x, y] = toS(...ll2i(arr[i], arr[i + 1])); i === i0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
  function label(t, x, y, sz, col, boxes, wt = 700) {
    g.font = `${wt} ${sz}px Tajawal, sans-serif`; const w = g.measureText(t).width, b = [x - w / 2 - 2, y - sz, x + w / 2 + 2, y + 3];
    if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false; boxes.push(b);
    g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); return true;
  }
  function draw() {
    if (!BOX) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#10263b'; g.fillRect(0, 0, W, H);
    if (IMG) { g.imageSmoothingQuality = 'high'; g.drawImage(IMG, ox, oy, W / k, H / k, 0, 0, W, H); }
    g.lineJoin = g.lineCap = 'round'; g.textAlign = 'center';
    // governorate borders
    g.setLineDash([5, 4]); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.7)';
    for (const l of D.y.gov) if (l[0] === 1) line(l, 1);
    g.setLineDash([]);
    // road network
    for (const r of D.r.net) { g.strokeStyle = r[0] <= 1 ? 'rgba(255,196,90,.75)' : 'rgba(255,240,210,.4)'; g.lineWidth = r[0] <= 1 ? 1.6 : .8; line(r, 1); }
    // mission-to-mission roads with distances
    const boxes = [];
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2.6;
    for (const L of D.r.links) { const f = L.p.flat(); line(f, 0); }
    // mission markers first, so their names win the space
    hits = [];
    for (const l of LEVELS) { const p = MIS[l.id]; if (!p) continue; const [x, y] = toS(...ll2i(...p));
      g.fillStyle = l.on ? '#c8201e' : '#666'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke();
      label(l.name.split(' –')[0], x, y - 11, 15, '#ffe9b8', boxes, 800); hits.push([x, y, l]); }
    g.font = '700 11px Tajawal, sans-serif';
    for (const L of D.r.links) { const m = L.p[L.p.length >> 1], [x, y] = toS(...ll2i(...m)); const t = L.km + ' كم';
      const w = g.measureText(t).width + 8; const b = [x - w / 2, y - 8, x + w / 2, y + 7]; if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b);
      g.fillStyle = 'rgba(15,106,58,.92)'; g.fillRect(b[0], b[1], w, 15); g.fillStyle = '#fff'; g.fillText(t, x, y + 4); }
    // the 22 governorates, always labelled
    for (const t of D.y.admin) { if (t[3] !== 4) continue; const [x, y] = toS(...ll2i(t[0], t[1])); if (x < -30 || y < -30 || x > W + 30 || y > H + 30) continue;
      label(GOVN[t[2]] || t[2], x, y, k < 1 ? 15 : 17, '#ffd27a', boxes, 800); }
    // towns, districts, villages — more as you zoom in
    for (const t of D.y.towns) { if (t[3] > (k > 1 ? 1 : 0) && k < .9) continue; const [x, y] = toS(...ll2i(t[0], t[1])); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      if (label(t[2], x, y - 4, t[3] ? 12 : 14, '#fff', boxes)) { g.fillStyle = '#fff'; g.fillRect(x - 1.5, y - 1.5, 3, 3); } }
    if (k > 1.1) for (const t of D.y.admin) { if (t[3] < 5) continue; const [x, y] = toS(...ll2i(t[0], t[1])); if (x < 0 || y < 0 || x > W || y > H) continue; label(GOVN[t[2]] || t[2], x, y, 11, '#b9e3ff', boxes, 600); }
    const lim = k > 6 ? 6 : k > 3.5 ? 5 : k > 2.3 ? 3 : 1;
    for (const arr of needCells()) for (const t of arr) { if (t[3] > lim || t[3] < 1) continue; const [x, y] = toS(...ll2i(t[0], t[1])); if (x < 0 || y < 0 || x > W || y > H) continue;
      if (label(t[2], x, y - 3, t[3] <= 2 ? 12 : 11, t[3] <= 2 ? '#fff' : '#ffeccc', boxes, t[3] <= 2 ? 700 : 600)) { g.fillStyle = '#ffeccc'; g.beginPath(); g.arc(x, y + 1, 1.6, 0, 7); g.fill(); } }
    // measuring
    if (meas) { const pts = meas.map(p => toS(...ll2i(...p))); g.strokeStyle = '#7fe0ff'; g.setLineDash([7, 5]); g.lineWidth = 2; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#7fe0ff'; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }
    // scale bar
    const kmPerPx = kmBetween(i2ll(ox, oy + H / k / 2), i2ll(ox + 100 / k, oy + H / k / 2)) / 100, km = [1, 2, 5, 10, 20, 50, 100, 200].find(v => v / kmPerPx > 60) || 200, px = km / kmPerPx;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(10, H - 30, px + 16, 22); g.fillStyle = '#fff'; g.fillRect(18, H - 14, px, 3); g.font = '600 11px Tajawal'; g.fillText(km + ' كم', 18 + px / 2, H - 18);
    g.textAlign = 'right'; g.font = '500 9px sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Contains modified Copernicus Sentinel data · © OpenStreetMap contributors · OCHA COD-AB', W - 6, H - 6);
  }
  function zoomAt(f, sx, sy) { const nk = Math.min(40, Math.max(Math.min(W / BOX.w, H / BOX.h) * .8, k * f)); ox += sx / k - sx / nk; oy += sy / k - sy / nk; k = nk; draw(); }
  // input: drag / pinch / wheel / click
  const ptr = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return;
    if (ptr.size === 2) { ptr.set(e.pointerId, [e.offsetX, e.offsetY]); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = 99; return; }
    const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; moved += Math.abs(dx) + Math.abs(dy); ox -= dx / k; oy -= dy / k; ptr.set(e.pointerId, [e.offsetX, e.offsetY]); draw(); });
  const up = e => { const was = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; if (!was || moved > 8) return;
    const h = hits.find(([x, y]) => Math.hypot(x - e.offsetX, y - e.offsetY) < 16);
    if (h) { const l = h[2]; info.innerHTML = `<b>${l.name}</b><br>${l.sub || ''}<br><button class="go">${l.on ? 'ابدأ هذه المهمة ←' : 'غير متاحة'}</button>`; info.classList.add('on');
      info.querySelector('.go').onclick = () => l.on && onGo && onGo(l); meas = null; draw(); return; }
    // otherwise: two clicks measure the straight-line distance
    const ll = i2ll(ox + e.offsetX / k, oy + e.offsetY / k); meas = meas && meas.length === 1 ? [meas[0], ll] : [ll];
    info.innerHTML = meas.length === 2 ? `المسافة المباشرة: <b>${kmBetween(...meas).toFixed(1)} كم</b>` : 'اضغط نقطة ثانية لقياس المسافة'; info.classList.add('on'); draw(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => ptr.delete(e.pointerId));
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.25 : .8, e.offsetX, e.offsetY); }, { passive: false });
  for (const b of wrap.querySelectorAll('.ymb button')) b.onclick = () => { const z = +b.dataset.z; if (!z) { fit(); draw(); } else zoomAt(z > 0 ? 1.5 : .67, W / 2, H / 2); };
  const ro = new ResizeObserver(() => { const ok = W; size(); if (!ok && BOX) fit(); draw(); }); ro.observe(wrap);
  load().then(() => { size(); fit(); draw(); });
}
export { mountYMap };
