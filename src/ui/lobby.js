// src/ui/lobby.js — the main menu / lobby: top bar, mission cards, loadout, fighter profile, and the map / tasks / logistics / settings windows.
// Everything the player earns is kept in localStorage (yemen_profile, yemen_kit, yemen_set).
import { $, LEVELS, LV, WEAPONS, SET, saveSet, isTouch, __set_loadout, FOES, SQUAD } from '../core.js';
import { setVolume } from '../audio.js';
import { initShop, drawShop, gearUp } from './shop.js';
import { mountYMap } from '../geo/ymap.js';

// ---------- icons: thin gold line art, one family ----------
const I = {
  net: '<svg viewBox="0 0 24 24"><circle cx="7" cy="8" r="2.6"/><circle cx="17" cy="8" r="2.6"/><path d="M2.5 19c.5-3.4 2.2-5 4.5-5s4 1.6 4.5 5M12.5 19c.5-3.4 2.2-5 4.5-5s4 1.6 4.5 5"/><path d="M10 8h4"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>',
  cross: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.2"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/><path d="M19 5l-6 6M16 4.5l3 .5.5 3"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  box: '<svg viewBox="0 0 24 24"><path d="M3 9h18v10H3z"/><path d="M5 9V6h14v3M3 13h18M10 13v2h4v-2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M10.3 2.8h3.4l.5 2.6 1.9.8 2.2-1.5 2.4 2.4-1.5 2.2.8 1.9 2.6.5v3.4l-2.6.5-.8 1.9 1.5 2.2-2.4 2.4-2.2-1.5-1.9.8-.5 2.6h-3.4l-.5-2.6-1.9-.8-2.2 1.5-2.4-2.4 1.5-2.2-.8-1.9-2.6-.5v-3.4l2.6-.5.8-1.9-1.5-2.2 2.4-2.4 2.2 1.5 1.9-.8z"/></svg>',
  spk: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><path d="M3 6h18v12H3z"/><path d="M3 6l9 7 9-7"/></svg>',
  power: '<svg viewBox="0 0 24 24"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>',
  coin: '<svg viewBox="0 0 24 24" class="fill"><circle cx="12" cy="12" r="9"/><text x="12" y="16.5" text-anchor="middle" font-size="11" font-weight="900">$</text></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
  mount: '<svg viewBox="0 0 24 24"><path d="M2 19l7-11 4 6 3-4 6 9z"/></svg>',
  rifle: '<svg viewBox="0 0 24 24"><path d="M2 11h14l2-2h4v3h-3l-1 2h-6l-1 4H8l1-4H5l-3-1z"/></svg>',
  pistol: '<svg viewBox="0 0 24 24"><path d="M3 7h16v4h-7l-1 2H9l-1 5H4l1.5-7H3z"/></svg>',
  nade: '<svg viewBox="0 0 24 24"><circle cx="11" cy="14" r="6"/><path d="M9 8V6h4v2M13 6l4-2 2 2"/></svg>',
  med: '<svg viewBox="0 0 24 24"><path d="M4 8h16v12H4z"/><path d="M9 8V5h6v3M12 11v6M9 14h6"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M2.5 4h3l2.2 11h10.6l2.2-8H6.3"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  wings: '<svg viewBox="0 0 64 40" class="fill"><path d="M32 38L18 20h8l6 8 6-8h8z"/><path d="M30 18L2 6l6 10 22 6zM34 18l28-12-6 10-22 6z" opacity=".85"/><path d="M32 4l3 6h-6z"/></svg>',
};
const ico = k => `<i class="ic">${I[k]}</i>`;

// ---------- persistent profile ----------
const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || 'null') || {}); } catch (e) { return d; } };
const P = load('yemen_profile', { name: 'صايل', xp: 0, coins: 0, kills: 0, deaths: 0, shots: 0, hits: 0, missions: 0, done: {}, seen: 0, daily: {}, claimed: {}, up: {}, skins: {}, skin: 0 });
if (P.name === 'أبو سيف' || P.name === 'أبو صايل') P.name = 'صايل'; // the old default names only; a name the player typed stays
const saveP = () => { try { localStorage.setItem('yemen_profile', JSON.stringify(P)); } catch (e) {} };
const RANKS = [[1, 'جندي'], [3, 'عريف'], [6, 'رقيب'], [10, 'ملازم'], [15, 'نقيب'], [21, 'رائد'], [28, 'مقدم'], [36, 'عقيد'], [45, 'عميد']];
const XP_LV = 500;
function rankInfo() {
  const lv = 1 + Math.floor(P.xp / XP_LV); let i = 0; while (i + 1 < RANKS.length && lv >= RANKS[i + 1][0]) i++;
  const a = (RANKS[i][0] - 1) * XP_LV, b = i + 1 < RANKS.length ? (RANKS[i + 1][0] - 1) * XP_LV : a + 20 * XP_LV;
  return { lv, rank: RANKS[i][1], pct: Math.min(100, Math.round((P.xp - a) / (b - a) * 100)), lvPct: Math.round(P.xp % XP_LV / XP_LV * 100) };
}
const today = () => new Date().toISOString().slice(0, 10);
function daily() { if (P.daily.d !== today()) P.daily = { d: today(), kills: 0, wins: 0, acc: 0, hard: 0 }; return P.daily; }

// ---------- loadout: primary / sidearm / attacker / equipment ----------
const PRIMARY = ['ak', 'm4', 'sn', 'pk', 'pkm', 'sg', 'amr'], ATTACK = ['gren', 'rpg', 'law', 'cg', 'kon', 'sam', 'stg'], EQUIP = ['med', 'bino'];
const IMG = { ak: 'ak', m4: 'm4', sn: 'svd', pk: 'pk', pkm: 'm60', amr: 'amr', rpg: 'rpg', law: 'law', gren: 'rgd', kon: 'kon', cg: 'cg', sam: 'sam', stg: 'stg', pst: 'pst', sg: 'sg' };
const EXTRA = { gren: { name: 'قنابل يدوية ×8', note: 'ضعف عدد القنابل' }, med: { name: 'حزمة طبية ×4', note: 'ضعف حزم الإسعاف' }, bino: { name: 'منظار ميداني', note: 'يكشف الأعداء على الخريطة المصغّرة حتى 150م' } };
const KIT = load('yemen_kit', { p: 'ak', a: 'rpg', e: 'med' });
if (!PRIMARY.includes(KIT.p)) KIT.p = 'ak'; if (!ATTACK.includes(KIT.a)) KIT.a = 'rpg'; if (!EQUIP.includes(KIT.e)) KIT.e = 'med';
const nameOf = k => WEAPONS[k]?.name || EXTRA[k]?.name || k;
function applyKit() {
  const lo = [KIT.p].concat(KIT.a !== 'gren' ? [KIT.a] : []); __set_loadout(lo);
  try { localStorage.setItem('yemen_loadout', JSON.stringify(lo)); localStorage.setItem('yemen_kit', JSON.stringify(KIT)); } catch (e) {}
}
// called right after a level spawns: the attacker / equipment slots change what you carry
function kitToPlayer(player) { player.gren = KIT.a === 'gren' ? 8 : 4; player.med = KIT.e === 'med' ? 4 : 2; player.bino = KIT.e === 'bino'; gearUp(player); }

// ---------- after every battle ----------
function recordBattle(player, win) {
  const d = daily(), acc = player.shots ? player.hits / player.shots : 0;
  P.kills += player.kills; P.shots += player.shots; P.hits += player.hits; d.kills += player.kills;
  if (win) { P.missions++; P.done[LV.id] = true; d.wins++; if (SET.mode === 'hard') d.hard++; } else P.deaths++;
  if (player.shots >= 10 && acc >= .4) d.acc++;
  const mult = { std: .8, real: 1, hard: 1.5 }[SET.mode] || 1;
  const xp = Math.round((player.kills * 12 + (win ? 300 : 40)) * mult), coins = Math.round((player.kills * 25 + (win ? 500 : 0)) * mult);
  P.xp += xp; P.coins += coins; saveP();
  return `+${xp} خبرة · +${coins} نقطة`;
}

// ---------- challenges ----------
const TASKS = [
  { id: 'd_k', day: 1, t: 'اقتل 25 عدواً اليوم', need: 25, cur: () => daily().kills, r: 300 },
  { id: 'd_w', day: 1, t: 'أكمل مهمة واحدة اليوم', need: 1, cur: () => daily().wins, r: 500 },
  { id: 'd_a', day: 1, t: 'أنهِ معركة بدقة 40٪ أو أكثر', need: 1, cur: () => daily().acc, r: 250 },
  { id: 'd_h', day: 1, t: 'انتصر على الوضع الصعب', need: 1, cur: () => daily().hard, r: 800 },
  { id: 't_5', t: 'طهّر 5 مناطق مختلفة', need: 5, cur: () => Object.keys(P.done).length, r: 1500 },
  { id: 't_10', t: 'طهّر المراحل الثلاث عشرة كلها', need: 13, cur: () => Object.keys(P.done).length, r: 5000 },
  { id: 't_m', t: 'أكمل 20 مهمة', need: 20, cur: () => P.missions, r: 2500 },
  { id: 't_k', t: 'اقتل 500 عدو', need: 500, cur: () => P.kills, r: 3000 },
];
const claimKey = t => t.day ? t.id + '@' + today() : t.id;

// ---------- level facts for the cards and the map ----------
const GOV = { haraz: 'محافظة صنعاء', sanaa: 'أمانة العاصمة', taiz: 'تعز', aden: 'عدن', shibam: 'حضرموت', marib: 'مأرب', socotra: 'أرخبيل سقطرى', hazm: 'الجوف', anan: 'الجوف', ghula: 'عمران', amran: 'عمران', saada: 'صعدة', hodeidah: 'الحديدة', hajjah: 'حجة', dhamar: 'ذمار' };
const GEO = { sanaa: [44.21, 15.35], aden: [45.03, 12.79], shibam: [48.63, 15.93], haraz: [43.95, 15.1], taiz: [44.02, 13.58], marib: [45.32, 15.46], socotra: [53.99, 12.65], hazm: [44.77, 16.16], anan: [44.35, 16.7], ghula: [43.97, 15.78], amran: [43.94, 15.66], saada: [43.76, 16.94], hodeidah: [42.95, 14.8], hajjah: [43.6, 15.69], dhamar: [44.4, 14.54] };
const YEMEN = [[42.75, 16.4], [43.2, 16.7], [44.2, 17.4], [45.2, 17.45], [46.4, 17.25], [47, 16.95], [47.6, 17.5], [48.8, 18.2], [49.1, 18.6], [52, 19], [53.1, 16.65], [52.2, 15.95], [51.2, 15.2], [49.6, 14.7], [48.7, 14], [47.9, 14], [47, 13.6], [45.6, 13.3], [45, 12.8], [44.3, 12.6], [43.5, 12.65], [43.25, 13.2], [43.2, 13.9], [42.9, 14.8], [42.65, 15.5], [42.8, 15.9]];

let deps = {};
function go(l) {
  if (!l?.on || l === LV) return;
  try { localStorage.setItem('yemen_lvl', l.id); } catch (e) {}
  $('load').classList.remove('hide'); $('lt').textContent = 'جاري تجهيز ' + l.name + '…';
  location.hash = l.id; location.reload();
}

// ---------- rendering ----------
function renderTop() {
  const r = rankInfo();
  $('rkName').textContent = r.rank; $('rkBar').style.width = r.pct + '%'; $('rkPct').textContent = r.pct + '%';
  $('coins').textContent = P.coins.toLocaleString('en-US'); $('kTot').textContent = P.kills.toLocaleString('en-US');
  $('qNews').classList.toggle('new', P.seen < NEWS_VER); $('qMute').innerHTML = I[SET.mute ? 'mute' : 'spk']; $('qMute').classList.toggle('on', SET.mute);
}
function renderProfile() {
  const r = rankInfo();
  if (document.activeElement !== $('pname')) $('pname').value = P.name;
  $('pRank').textContent = 'الرتبة: ' + r.rank; $('pLv').textContent = r.lv; $('pLvBar').style.width = r.lvPct + '%';
  $('sKD').textContent = (P.kills / Math.max(1, P.deaths)).toFixed(2);
  $('sAcc').textContent = (P.shots ? Math.round(P.hits / P.shots * 100) : 0) + '%';
  $('sMis').textContent = P.missions;
}
function renderCards() {
  $('lvls').innerHTML = LEVELS.map(l => {
    const done = P.done[l.id], cur = l === LV;
    return `<button class="card${cur ? ' sel' : ''}${l.on ? '' : ' locked'}" data-id="${l.id}" style="background-image:url(assets/maps/${l.id}.webp)" ${l.on ? '' : 'disabled'}>
      <span class="c-name">${l.name}</span><span class="c-gov">${GOV[l.id] || ''} · ${FOES[l.foe || 'ghuzat'].name}</span>
      <span class="badge ${done ? 'done' : l.on ? 'ok' : 'soon'}">${done ? 'مكتمل ✓' : l.on ? (cur ? 'المختارة' : 'متاح') : 'قريباً'}</span></button>`;
  }).join('');
  for (const b of $('lvls').children) b.onclick = () => go(LEVELS.find(x => x.id === b.dataset.id));
  $('msub').textContent = LV.sub + ' — العدو: ' + FOES[LV.foe || 'ghuzat'].name + (LV.convoy ? ' · مهمة اعتراض قافلة' : LV.ambush ? ' · مهمة تطهير كمائن' : '');
}
let slot = null;
function renderKit() {
  const showK = slot === 's' ? 'pst' : slot === 'a' && KIT.a !== 'gren' ? KIT.a : KIT.p, w = WEAPONS[showK]; // the secondary tab shows the Glock
  $('kitImg').src = IMG[showK] ? `assets/wpn/${IMG[showK]}.webp` : ''; $('kitImg').style.visibility = IMG[showK] ? '' : 'hidden';
  $('kitName').textContent = nameOf(showK);
  $('kitSpec').textContent = w ? `ضرر ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ${w.rpm} طلقة/د · مخزن ${w.mag} · مدى ${w.range} م` : '';
  const S = { p: ['rifle', 'الأساسي', nameOf(KIT.p)], s: ['pistol', 'الثانوي', 'مسدس غلوك'], a: ['nade', 'المهاجم', nameOf(KIT.a)], e: ['med', 'المعدات', nameOf(KIT.e)] };
  $('kitSlots').innerHTML = Object.entries(S).map(([k, [ic, lab, v]]) => `<button class="slot${slot === k ? ' on' : ''}" data-s="${k}">${ico(ic)}<b>${lab}</b><small>${v}</small></button>`).join('');
  for (const b of $('kitSlots').children) b.onclick = () => { slot = slot === b.dataset.s ? null : b.dataset.s; renderKit(); };
  const opts = { p: PRIMARY, a: ATTACK, e: EQUIP, s: ['pst'] }[slot];
  $('kitPick').classList.toggle('hide', !opts);
  if (opts) {
    $('kitPick').innerHTML = opts.map(k => `<button class="chip${KIT[slot] === k || (slot === 's') ? ' on' : ''}" data-k="${k}">${nameOf(k)}${EXTRA[k] ? `<small>${EXTRA[k].note}</small>` : ''}</button>`).join('');
    for (const b of $('kitPick').children) b.onclick = () => { if (slot !== 's') { KIT[slot] = b.dataset.k; applyKit(); } renderKit(); };
  }
}
function renderAll() { renderTop(); renderProfile(); renderCards(); renderKit(); }

// ---------- windows ----------
const NEWS_VER = 14;
const NEWS = [
  'المتجر مفتوح ومجاني الآن: خذ ما تريد من درع وتلقيم أسرع وإسعافات وقنابل وألغام ومتاريس إضافية، وألوان جديدة للسلاح، ونقاطك تبقى لك',
  'تخفيف تلقائي: إذا بطؤت اللعبة على جهازك تخفّف الرسوم وحدها لتصير أسرع، ويمكنك تغيير ذلك من الإعدادات',
  'عواصف رملية وأمطار أثناء المعركة تضعف الرؤية عليك وعلى العدو، واختر الجو الذي تريده من أسفل الشاشة الرئيسية',
  'مظليون للعدو يقفزون من طائرة إنزال: اضربهم في الجو أو أسقط الطائرة بالصاروخ الحراري قبل أن يقفزوا',
  'زوارق سريعة تهاجم من البحر في عدن والحديدة، وألغام مضادة للدروع تزرعها في الطريق بزر K أو زر «لغم» في الجوال',
  'دبابات للعدو في شوارع المدن: الرصاص لا يؤثر فيها، دمّرها بالآر بي جي أو الكونكورس أو الدرون، وضربها من الخلف أقوى',
  'معارك ليلية: اختر «ليل» من أسفل الشاشة الرئيسية، وشغّل المنظار الليلي بزر L أو زر «ليلي» في الجوال',
  'ثلاث محافظات جديدة بتضاريس ومبانٍ وشوارع حقيقية: عمران، صعدة، والحديدة على البحر الأحمر مع الميناء · وتحديث تعز وجبل صبر',
  'صاروخ ستريلا أرض-جو بقفل حراري لإسقاط المروحيات والدرونات، وصاروخ تكتيكي موجّه للأهداف البعيدة',
  'أعداء جدد: المهرّبون (اعترض القوافل قبل هروبها) وقطّاع الطرق (طهّر الكمائن على الطرق الجبلية)',
  'واجهة جديدة بالكامل: ملف المقاتل، تجهيز السلاح بأربع خانات، المهام اليومية، والخريطة التكتيكية',
  'نداءات المعركة باللهجة اليمنية، ومسدس للاشتباك داخل البيوت (زر مسدس أو B)',
  'صدى الجبال والوديان، صفير وفرقعة الرصاص، وتأخر صوت الانفجارات البعيدة',
  'أوامر الفرقة: لحاق بي / غطّني / هجوم، والإنعاش بعد الإصابة القاتلة',
  'قيادة الطقم من داخل المقصورة، وأداء أخف بكثير على الجوال',
];
function modal(id, title) {
  for (const s of document.querySelectorAll('.lb-sec')) s.classList.toggle('hide', s.dataset.s !== id);
  for (const b of document.querySelectorAll('.lb-nav button')) b.classList.toggle('on', b.dataset.m === id);
  $('lbMT').textContent = title; $('lbModal').classList.remove('hide');
  if (id === 'tasks') drawTasks(); if (id === 'shop') drawShop(true); if (id === 'map') drawMap(); if (id === 'logi') drawLogi('w'); if (id === 'news') { P.seen = NEWS_VER; saveP(); renderTop(); }
}
function closeModal() { $('lbModal').classList.add('hide'); for (const b of document.querySelectorAll('.lb-nav button')) b.classList.remove('on'); }
function drawTasks() {
  const row = t => { const c = Math.min(t.need, t.cur()), got = P.claimed[claimKey(t)], ok = c >= t.need;
    return `<div class="task${ok ? ' ok' : ''}"><div><b>${t.t}</b><div class="bar"><i style="width:${c / t.need * 100}%"></i></div><small>${c} / ${t.need}</small></div>
      <button class="chip${got ? '' : ok ? ' on' : ''}" data-id="${t.id}" ${ok && !got ? '' : 'disabled'}>${got ? 'تم الاستلام ✓' : ico('coin') + t.r}</button></div>`; };
  $('secTasks').innerHTML = `<h4>${ico('target')} المهام اليومية <small>تتجدد كل يوم</small></h4>${TASKS.filter(t => t.day).map(row).join('')}<h4>${ico('star')} التحديات التكتيكية</h4>${TASKS.filter(t => !t.day).map(row).join('')}`;
  for (const b of $('secTasks').querySelectorAll('button[data-id]')) b.onclick = () => { const t = TASKS.find(x => x.id === b.dataset.id); if (t.cur() < t.need || P.claimed[claimKey(t)]) return; P.claimed[claimKey(t)] = 1; P.coins += t.r; saveP(); renderTop(); drawTasks(); };
}
// the squad card: four fighters; tap one for his role, weapon and strength
function drawSquad() {
  $('sqdRow').innerHTML = SQUAD.map(m => `<button class="sqd-c" data-id="${m.id}"><img src="${m.img}" alt="${m.name}" onerror="this.style.visibility='hidden'"><b>${m.name}</b><small>${m.role}</small></button>`).join('');
  for (const b of $('sqdRow').children) b.onclick = () => {
    const m = SQUAD.find(x => x.id === b.dataset.id), on = b.classList.contains('on');
    for (const c of $('sqdRow').children) c.classList.remove('on');
    if (on) { $('sqdInfo').classList.add('hide'); return; }
    b.classList.add('on'); $('sqdInfo').classList.remove('hide');
    $('sqdInfo').innerHTML = `<b>${m.name}</b> — ${m.role}${m.ai ? '' : ' (أنت)'}<br>السلاح: ${m.wpn}<br>${m.perk}`;
  };
}
drawSquad();
let mapOn = false;
function drawMap() { // the interactive operations map of Yemen (src/geo/ymap.js)
  if (mapOn) return; mapOn = true;
  mountYMap($('secMap'), { onGo: go });
}
const VEH = [
  ['طقم دوشكا 12.7', 'رشاش ثقيل على صندوق هايلكس أو شاص · مدى 600م · يخترق السيارات'],
  ['طقم معدّل ZU-23', 'مدفع مضاد للطيران مزدوج · رمي سريع جداً · فعّال ضد الأطقم والمباني'],
  ['طقم راجمة صواريخ', 'رشقات صاروخية على مناطق التجمع · بطيء التلقيم'],
  ['شاص لاندكروزر', 'القيادة من المقصورة · المقعد الخلفي للرشاش · زر "مقعد" للتبديل'],
  ['هايلكس', 'أخف وأسرع · مقصورة مفتوحة'],
  ['هليكوبتر الإسناد', 'رشقات صاروخية على هدف تحدّده · تحتاج وقتاً قبل الطلب التالي'],
  ['طائرة نفاثة', 'غارة واحدة مدمّرة على هدف بعيد'],
  ['درون FPV', 'تقوده بنفسك وتفجّره على الهدف'],
  ['منصة صواريخ', 'صاروخ بعيد المدى عند السيطرة على المنصة'],
  ['صاروخ تكتيكي موجّه', 'من قائمة الإسناد (أو T): حدّد الهدف بالتصويب، فيصل الصاروخ من الخلف ويضرب من الأعلى · للمدرعات والتحصينات ومقرات العدو'],
  ['طائرة حربية معادية', 'تأتي على ارتفاع منخفض وتلقي صفًا من القنابل ثم تعود · ابتعد عن خط سيرها وأسقطها بالصاروخ الحراري · تطلق بالونات حرارية قد تخدع الصاروخ، فاضرب مرة ثانية'],
  ['مروحية معادية', 'تظهر في المعارك الطويلة وتقصف بالصواريخ · أسقطها بصاروخ ستريلا أرض-جو (وجّهه نحوها واضرب، والصاروخ يلحق حرارتها وحده)'],
];
function drawLogi(tab) {
  const W = Object.entries(WEAPONS).map(([k, w]) => `<div class="li">${IMG[k] ? `<img src="assets/wpn/${IMG[k]}.webp" alt="">` : ico(w.side ? 'pistol' : 'rifle')}<div><b>${w.name}</b><small>ضرر ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · ${w.rpm} طلقة/د · مخزن ${w.mag} · مدى ${w.range} م${w.zoom ? ' · مكبّر ×' + w.zoom : ''}${w.rocket ? ' · مقذوف' : ''}</small></div></div>`).join('');
  const V = VEH.map(([n, d]) => `<div class="li">${ico('box')}<div><b>${n}</b><small>${d}</small></div></div>`).join('');
  $('secLogi').innerHTML = `<div class="tabs"><button class="chip${tab === 'w' ? ' on' : ''}" data-t="w">الأسلحة</button><button class="chip${tab === 'v' ? ' on' : ''}" data-t="v">المركبات والإسناد</button></div><div class="list">${tab === 'w' ? W : V}</div>`;
  for (const b of $('secLogi').querySelectorAll('.tabs button')) b.onclick = () => drawLogi(b.dataset.t);
}

// ---------- wiring (once) ----------
function initLobby(d) {
  window.__lobbyOk = true; window.__bootReady?.(); // the lobby is up: the 25 s boot watchdog is no longer needed
  deps = d; applyKit(); initShop({ P, save: saveP, ico, onChange: renderTop });
  for (const [id, k] of [['qSet', 'gear'], ['qNews', 'mail']]) $(id).innerHTML = I[k] + (id === 'qNews' ? '<i class="dot"></i>' : '');
  $('lbLogo').innerHTML = I.wings;
  for (const el of document.querySelectorAll('[data-ic]')) el.insertAdjacentHTML('afterbegin', ico(el.dataset.ic));
  $('coinB').onclick = () => modal('shop', 'المتجر');
  $('qSet').onclick = () => modal('set', 'الإعدادات');
  $('qNews').onclick = () => { $('secNews').innerHTML = '<ul>' + NEWS.map(n => `<li>${n}</li>`).join('') + '</ul>'; modal('news', 'آخر التحديثات'); };
  $('qMute').onclick = () => { SET.mute = !SET.mute; saveSet(); setVolume(); renderTop(); };
  for (const b of document.querySelectorAll('.lb-nav button')) b.onclick = () => modal(b.dataset.m, b.textContent.trim());
  $('lbMX').onclick = closeModal; $('lbModal').onclick = e => { if (e.target === $('lbModal')) closeModal(); };
  $('kitSave').onclick = () => { applyKit(); slot = null; renderKit(); $('kitSave').classList.add('saved'); setTimeout(() => $('kitSave').classList.remove('saved'), 1200); };
  $('pname').onchange = () => { P.name = $('pname').value.trim().slice(0, 16) || 'صايل'; saveP(); renderProfile(); };
  $('tod').value = SET.night ? 'n' : 'd'; $('tod').onchange = () => { SET.night = $('tod').value === 'n'; saveSet(); $('load').classList.remove('hide'); $('lt').textContent = SET.night ? 'جاري تجهيز المعركة الليلية…' : 'جاري تجهيز معركة النهار…'; location.reload(); };
  $('wx').value = SET.wx; $('wx').onchange = () => { SET.wx = $('wx').value; saveSet(); };
  $('mode').value = SET.mode; $('mode').onchange = () => { SET.mode = $('mode').value; saveSet(); };
  const rng = (id, key, fmt) => { const r = $(id); r.value = SET[key]; $(id + 'V').textContent = fmt(SET[key]); r.oninput = () => { SET[key] = +r.value; $(id + 'V').textContent = fmt(SET[key]); saveSet(); setVolume(); }; };
  rng('msens', 'msens', v => v.toFixed(1)); rng('vol', 'vol', v => Math.round(v * 100) + '%'); rng('voice', 'voice', v => Math.round(v / 1.5 * 100) + '%');
  $('mouseRow').classList.toggle('hide', isTouch);
}

export { initLobby, renderAll, recordBattle, kitToPlayer, rankInfo, P as profile };
