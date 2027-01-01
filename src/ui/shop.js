// src/ui/shop.js — the store: what the coins earned in battle buy. Gear upgrades count in the player's own missions only (group
// play stays even); gun colours show everywhere. Bought things live in the profile as P.up = { id: level } and P.skins / P.skin.
import { $, later } from '../core.js';
const FREE = true; // the opening period: everything costs nothing and no coins are taken; false brings the prices below back
const UP = [
  { id: 'armor', ic: 'shield', n: 'درع واقٍ', c: [2000, 5000, 10000], d: ['يخفّف الإصابة 10٪', 'يخفّف الإصابة 18٪', 'يخفّف الإصابة 25٪'] },
  { id: 'load', ic: 'rifle', n: 'تلقيم سريع', c: [2500, 6000], d: ['التلقيم أسرع 15٪', 'التلقيم أسرع 30٪'] },
  { id: 'med', ic: 'med', n: 'إسعافات إضافية', c: [1500, 4000], d: ['+1 إسعاف في كل مهمة', '+2 إسعاف في كل مهمة'] },
  { id: 'gren', ic: 'nade', n: 'قنابل إضافية', c: [1500, 4000], d: ['+2 قنبلة في كل مهمة', '+4 قنابل في كل مهمة'] },
  { id: 'mine', ic: 'target', n: 'ألغام إضافية', c: [1500, 4000], d: ['+2 لغم في كل مهمة', '+4 ألغام في كل مهمة'] },
  { id: 'bag', ic: 'box', n: 'متاريس إضافية', c: [1500, 4000], d: ['+1 متراس في كل مهمة', '+2 متراس في كل مهمة'] },
];
const SKINS = [
  { id: 0, n: 'اللون الأصلي', c: 0, bg: 'linear-gradient(135deg,#25272a 55%,#6b3a1c 55%)' },
  { id: 1, n: 'رملي صحراوي', c: 1500, bg: 'linear-gradient(135deg,#b3946a,#8f734e)' },
  { id: 2, n: 'أسود ليلي', c: 1500, bg: 'linear-gradient(135deg,#1c1d20,#08090a)' },
  { id: 3, n: 'تمويه جبلي', c: 2500, bg: 'radial-gradient(circle at 25% 35%,#2d3a20 0 22%,transparent 23%),radial-gradient(circle at 70% 65%,#57402a 0 24%,transparent 25%),radial-gradient(circle at 60% 15%,#161a12 0 14%,transparent 15%),#69704a' },
  { id: 4, n: 'ألوان علم اليمن', c: 4000, bg: 'linear-gradient(#b3141c 33%,#e8e6e0 33% 66%,#111 66%)' },
  { id: 5, n: 'ذهبي', c: 12000, bg: 'linear-gradient(135deg,#8a5d14,#f0cd6a 45%,#a8741c)' },
];
let P, save, ico, onChange, ask = null;
function initShop(d) {
  ({ P, save, ico, onChange } = d); const o = v => v && typeof v === 'object' ? v : {};
  P.up = o(P.up); P.skins = o(P.skins); if (!SKINS.some(s => s.id === P.skin && (!s.c || P.skins[s.id]))) P.skin = 0;
  later.skin.value = P.skin;
}
const lvl = id => { const u = UP.find(x => x.id === id); return Math.max(0, Math.min(u.c.length, P.up[id] | 0)); };
// what the bought gear does to the fighter at the start of a mission
function gearUp(player) {
  const on = !later.net.on, L = id => on ? lvl(id) : 0;
  player.armorK = [1, .9, .82, .75][L('armor')]; player.loadK = [1, .85, .7][L('load')];
  player.med += L('med'); player.gren += L('gren') * 2; player.mineMax = 5 + L('mine') * 2; player.bagMax = 3 + L('bag');
}
const fmt = v => v.toLocaleString('en-US');
function pay(key, cost, give) {
  if (FREE) { give(); save(); onChange(); return drawShop(); }
  if (P.coins < cost) return;
  if (ask !== key) { ask = key; return drawShop(); } // the second tap buys
  ask = null; P.coins -= cost; give(); save(); onChange(); drawShop();
}
function drawShop(fresh) {
  if (fresh) ask = null;
  const btn = (key, cost) => FREE ? `<button class="chip on" data-k="${key}">مجاني</button>` : P.coins < cost ? `<button class="chip" disabled>${ico('coin')}${fmt(cost)}</button>` : `<button class="chip${ask === key ? ' sure' : ' on'}" data-k="${key}">${ask === key ? 'تأكيد الشراء' : ico('coin') + fmt(cost)}</button>`;
  const up = UP.map(u => { const l = lvl(u.id), max = l >= u.c.length;
    return `<div class="li">${ico(u.ic)}<div><b>${u.n} <span class="pips">${u.c.map((_, i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</span></b><small>${max ? 'عندك: ' + u.d[l - 1] : (l ? 'عندك: ' + u.d[l - 1] + ' · التالي: ' : '') + u.d[l]}</small></div>${max ? '<button class="chip" disabled>مكتمل ✓</button>' : btn('u:' + u.id, u.c[l])}</div>`; }).join('');
  const sk = SKINS.map(s => { const own = !s.c || P.skins[s.id];
    return `<div class="li"><span class="swt" style="background:${s.bg}"></span><div><b>${s.n}</b></div>${P.skin === s.id ? '<button class="chip" disabled>مستخدم ✓</button>' : own ? `<button class="chip on" data-w="${s.id}">استخدم</button>` : btn('s:' + s.id, s.c)}</div>`; }).join('');
  $('secShop').innerHTML = `<div class="wal">${ico('coin')}<b>${fmt(P.coins)}</b><small>${FREE ? 'نقطة · المتجر مجاني الآن: خذ ما تريد ونقاطك تبقى لك' : 'نقطة · تكسبها من المعارك والمهام اليومية'}</small></div><h4>التجهيزات <small>تعمل في مهماتك، ولا تعمل في اللعب الجماعي</small></h4><div class="list shp">${up}</div><h4>ألوان السلاح</h4><div class="list shp">${sk}</div>`;
  for (const b of $('secShop').querySelectorAll('[data-k]')) b.onclick = () => { const [k, id] = b.dataset.k.split(':');
    if (k === 'u') { const u = UP.find(x => x.id === id), l = lvl(id); if (l < u.c.length) pay(b.dataset.k, u.c[l], () => { P.up[id] = l + 1; }); }
    else { const s = SKINS[+id]; if (!P.skins[id]) pay(b.dataset.k, s.c, () => { P.skins[id] = 1; wear(s.id); }); } };
  for (const b of $('secShop').querySelectorAll('[data-w]')) b.onclick = () => { ask = null; wear(+b.dataset.w); save(); drawShop(); };
}
function wear(id) { P.skin = id; later.skin.value = id; }
export { initShop, drawShop, gearUp, UP, SKINS };
