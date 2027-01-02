// src/core.js — part of game.js, split into modules (same order, same behaviour)
import * as THREE from 'three';
// shared hand-off point for names a module needs from a module that loads after it
const later = {};
const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

// ================= DATA =================
const WEAPONS = {
  ak:  { name: 'كلاشنكوف', dmg: 42, rpm: 600, mag: 30, reserve: 420, spread: .016, auto: true, reload: 2.2, range: 260, kind: 'ak', snd: [1400, .11, .9] },
  m4:  { name: 'إم 4', dmg: 41, rpm: 780, mag: 30, reserve: 450, spread: .010, auto: true, reload: 2.0, range: 280, kind: 'm4', snd: [1900, .09, .8] },
  pk:  { name: 'رشاش بي كي إم', dmg: 42, rpm: 650, mag: 100, reserve: 600, spread: .028, auto: true, reload: 4.2, range: 300, kind: 'pkm', model: 'pk', snd: [1100, .13, 1] },
  pkm: { name: 'رشاش إم 60', dmg: 42, rpm: 650, mag: 100, reserve: 600, spread: .028, auto: true, reload: 4.2, range: 300, kind: 'pkm', snd: [1100, .13, 1] },
  sg:  { name: 'شوزن', dmg: 17, pellets: 9, rpm: 75, mag: 7, reserve: 84, spread: .075, auto: false, reload: 2.8, range: 50, kind: 'sg', snd: [800, .2, 1.1] },
  sn:  { name: 'قنّاص', dmg: 170, rpm: 45, mag: 5, reserve: 60, spread: .0015, auto: false, reload: 3.0, range: 650, kind: 'sn', zoom: 4.5, snd: [700, .25, 1.2] },
  amr: { name: 'قنّاص عيار 50', dmg: 420, rpm: 35, mag: 5, reserve: 45, spread: .001, auto: false, reload: 3.6, range: 900, kind: 'amr', zoom: 6, truck: 160, snd: [420, .45, 1.6] },
  kon: { name: 'كونكورس حراري', dmg: 650, rpm: 20, mag: 1, reserve: 9, spread: .002, auto: false, reload: 2.2, range: 700, kind: 'kon', rocket: true, guided: true, zoom: 2.4, snd: [380, .55, 1.3] },
  sam: { name: 'ستريلا أرض-جو', dmg: 900, rpm: 15, mag: 1, reserve: 4, spread: .002, auto: false, reload: 3.4, range: 1400, kind: 'sam', rocket: true, guided: true, air: true, zoom: 1.8, snd: [300, .7, 1.5] },
  cg:  { name: 'كارل غوستاف M4', dmg: 380, rpm: 22, mag: 1, reserve: 8, spread: .003, auto: false, reload: 3.2, range: 700, kind: 'cg', rocket: true, zoom: 2, snd: [420, .55, 1.5] }, // 84 mm recoilless rifle, reloaded through the venturi
  stg: { name: 'ستينغر أرض-جو', dmg: 900, rpm: 15, mag: 1, reserve: 4, spread: .002, auto: false, reload: 3.4, range: 1500, kind: 'stg', rocket: true, guided: true, air: true, zoom: 1.8, snd: [300, .7, 1.5] }, // FIM-92: same infrared lock as the Strela
  law: { name: 'لاو M72', dmg: 240, rpm: 30, mag: 1, reserve: 10, spread: .004, auto: false, reload: 1.4, range: 400, kind: 'law', rocket: true, snd: [540, .33, 1] },
  pst: { name: 'مسدس غلوك', dmg: 34, rpm: 420, mag: 17, reserve: 170, spread: .013, auto: false, reload: 1.3, range: 70, kind: 'pst', side: true, snd: [2300, .07, .55] }, // sidearm for close quarters inside houses
  rpg: { name: 'آر بي جي', dmg: 280, rpm: 30, mag: 1, reserve: 14, spread: .004, auto: false, reload: 1.6, range: 450, kind: 'rpg', rocket: true, snd: [500, .35, 1] },
};
// ---- sideways mode: some in-app browsers (Instagram on iPhone) never rotate; the page then turns itself 90 degrees ----
let SIDE = false;
const sideOn = () => SIDE && innerHeight > innerWidth && document.getElementById('rot')?.classList.contains('need');
const VW = () => sideOn() ? innerHeight : innerWidth, VH = () => sideOn() ? innerWidth : innerHeight;
const TX = t => sideOn() ? t.clientY : t.clientX, TY = t => sideOn() ? innerWidth - t.clientX : t.clientY;
// the enemy faction of each level: invaders, smugglers or highway bandits
const FOES = { ghuzat: { name: 'الغزاة', one: 'غازٍ', boss: 'قائد الغزاة', of: 'الغزاة' }, smug: { name: 'المهرّبون', one: 'مهرّب', boss: 'زعيم المهرّبين', of: 'المهرّبين' }, bandit: { name: 'قطّاع الطرق', one: 'قاطع طريق', boss: 'زعيم قطّاع الطرق', of: 'قطّاع الطرق' } };
const LEVELS = [
  { id: 'haraz', name: 'جبال حراز', note: 'متاحة', on: true, file: 'haraz.json', osm: 'osm/haraz.json', terr: true, flatR: 62, road: 185, cp: .45, inner: 9, innerR: 46, roofs: 3,
    title: 'طهّر منطقة حراز', done: 'تم تطهير حراز', go: 'تقدّم على الطريق نحو القرية', load: 'تضاريس حراز', camR: 95, camH: 32,
    sub: 'جبال حراز: قرى حجرية معلّقة فوق المدرجات. قُد فرقتك، استولِ على سيارات الرشاشات الثقيلة، واطلب الإسناد الجوي لتطهير المنطقة من المهربين والغزاة.' },
  { id: 'sanaa', name: 'صنعاء القديمة', note: 'متاحة', on: true, file: 'sanaa.json', osm: 'osm/sanaa.json', flatR: 132, road: 210, cp: .3, inner: 16, innerR: 92, roofs: 6, wallR: 106,
    title: 'طهّر صنعاء القديمة', done: 'تم تطهير صنعاء القديمة', go: 'تقدّم نحو باب اليمن', load: 'تضاريس صنعاء', camR: 175, camH: 75,
    sub: 'صنعاء القديمة: ادخل من باب اليمن مع فرقتك، طهّر السوق والأزقة وأسطح البيوت والسور من المهربين والغزاة.' },
  { id: 'taiz', name: 'تعز وجبل صبر', note: 'متاحة', on: true, file: 'taiz.json', osm: 'osm/taiz.json', hs: .12, median: 'tree', street: 140, terr: true, flatR: 82, road: 200, cp: .4, inner: 13, innerR: 66, roofs: 5, castle: true,
    defend: true, title: 'اثبت في الموقع وطهّر تعز', done: 'صمدت في الموقع وتم تطهير تعز', go: 'اذهب إلى الموقع المحصّن واثبت فيه', load: 'تضاريس تعز وجبل صبر', camR: 150, camH: 60,
    sub: 'تعز تحت جبل صبر: ادخل من باب موسى، طهّر السوق والأزقة حول الجامع الأشرفية، واستعد قلعة القاهرة من الغزاة.' },
  { id: 'aden', name: 'عدن – كريتر', on: true, file: 'aden.json', osm: 'osm/aden.json', hs: .45, jag: 1.3, sea: true, coast: 170, shore: 'sea/aden.json', play: 430, at: [215, -124], osmOff: [-39, -12], startA: .97,
    fogFar: 1050, navy: [['bc', 440, -345, .93], ['ff', 466, 312, .15], ['ff', 592, 205, .55], ['pb', 372, -215, .6], ['pb', 440, 215, 1.2]], tree: 'palm', clearR: 26, treeN: 110, treeLow: 16, flatR: 92, road: 190, cp: .35, inner: 15, innerR: 74, roofs: 7, castle: true, pal: 'aden', fog: 0xcfc3ae,
    title: 'طهّر كريتر', done: 'تم تطهير عدن', go: 'تقدّم على الساحل نحو كريتر وأغرق البوارج بالصواريخ', load: 'تضاريس عدن', camR: 165, camH: 70,
    sub: 'عدن – كريتر: مدينة داخل فوهة بركان خامد على البحر. طهّر الأسواق والعمارات ذات الشبابيك الخشبية، وحصن صيرة فوق التل، والشاطئ. بوارج الغزاة في البحر تطلق المروحيات والصواريخ: أغرقها بصواريخك أنت وفرقتك.' },
  { id: 'shibam', name: 'شبام حضرموت', on: true, file: 'shibam.json', osm: 'osm/shibam.json', at: [-27, -11], hs: .25, tree: 'palm', clearR: 110, treeN: 160, treeLow: 6, grove: true, flatR: 125, road: 210, cp: .35, inner: 16, innerR: 56, roofs: 9, rect: [96, 66], pal: 'shibam', fog: 0xd9bc96,
    title: 'طهّر شبام', done: 'تم تطهير شبام', go: 'تقدّم نحو بوابة السور', load: 'تضاريس وادي حضرموت', camR: 150, camH: 80,
    sub: 'شبام حضرموت: مدينة الأبراج الطينية داخل سورها في وادي حضرموت. القناصة فوق الأسطح العالية، فاستخدم القناص 12.7 والإسناد الجوي.' },
  { id: 'marib', name: 'مأرب', on: true, file: 'marib.json', osm: 'osm/marib.json', hs: .14, dunes: 1.8, mound: 0, street: 150, chase: 2, median: 'palm', tree: 'acacia', treeN: 45, clearR: 60, flatR: 62, road: 230, cp: .4, inner: 10, innerR: 48, roofs: 5, sites: true, pal: 'marib', fog: 0xe3c491, extraTrucks: 3, foe: 'smug', convoy: true,
    escort: true, title: 'رافق قافلة الإمداد إلى مأرب', done: 'وصلت قافلة الإمداد وتم تطهير مأرب', go: 'رافق شاحنات الإمداد على الطريق نحو المدينة', load: 'تضاريس مأرب', camR: 140, camH: 55,
    sub: 'مأرب: مدينة حديثة بشوارعها المزروعة بالنخيل وميدان العلم، وحولها المزارع وعرش بلقيس ومحرم بلقيس. سيارات رشاشات تطاردك في الشارع؛ استخدم الكونكورس الحراري ضدها.' },
  { id: 'socotra', name: 'سقطرى', on: true, file: 'socotra.json', osm: 'osm/socotra.json', hs: .2, sea: true, coast: 150, tree: 'dragon', treeN: 1300, forest: true, fogFar: 900, clearR: 40, flatR: 72, road: 180, cp: .4, inner: 11, innerR: 52, roofs: 4, pal: 'socotra', fog: 0xcfe2ea,
    title: 'طهّر سقطرى', done: 'تم تطهير سقطرى', go: 'تقدّم نحو القرية الساحلية', load: 'تضاريس سقطرى', camR: 140, camH: 55,
    sub: 'سقطرى: جزيرة أشجار دم الأخوين تحت جبال حجهر. المهربون على الساحل وقواربهم في البحر، طهّر القرية الساحلية والمرتفعات.' },
  { id: 'hazm', name: 'الجوف – الحزم', on: true, file: 'hazm.json', osm: 'osm/hazm.json', hs: .3, tree: 'acacia', treeN: 70, clearR: 70, flatR: 92, road: 250, cp: .25, inner: 14, innerR: 66, roofs: 6, extraTrucks: 2, chase: 2, street: 160, pal: 'jawf', fog: 0xe0caa0, foe: 'smug', convoy: true,
    title: 'طهّر الحزم', done: 'تم تطهير الحزم', go: 'تقدّم في شارع السوق نحو مركز المدينة', load: 'تضاريس الجوف', camR: 160, camH: 60,
    sub: 'الجوف – الحزم: مدينة صحراوية على طريق مأرب. شارع سوق طويل بالمحلات والسيارات، وسيارات رشاشات تطاردك فيه. احذر القناصة فوق المحلات.' },
  { id: 'anan', name: 'برط العنان', on: true, zamil: 'voice/anan_shila.mp3', zamilName: 'شيلة برط العنان', file: 'anan.json', hs: .12, tree: 'acacia', treeN: 90, clearR: 60, flatR: 74, road: 210, cp: .35, inner: 12, innerR: 52, roofs: 6, street: 90, pal: 'anan', fog: 0xd6c6aa, foe: 'bandit', ambush: true,
    title: 'طهّر العنان', done: 'تم تطهير العنان', go: 'تقدّم نحو بيوت الطين البرجية', load: 'تضاريس جبال برط', camR: 150, camH: 70,
    sub: 'برط العنان: مدينة الطين القديمة ببيوتها البرجية في جبال برط شمال الجوف. اشتباكات في شارع السوق، ثم بين أبراج الطين.' },
  { id: 'amran', name: 'عمران', on: true, file: 'amran.json', osm: 'osm/amran.json', at: [0, 0], hs: .2, tree: 'acacia', treeN: 70, clearR: 60, flatR: 84, road: 200, cp: .35, inner: 16, innerR: 62, roofs: 8, street: 110, chase: 1, extraTrucks: 1, fog: 0xd2c8b4, foe: 'ghuzat',
    hostage: true, title: 'حرّر الرهائن في عمران', done: 'تم تحرير الرهائن وتطهير عمران', go: 'تقدّم نحو البيت المحتجز فيه الرهائن', load: 'تضاريس عمران', camR: 150, camH: 60,
    sub: 'عمران: مدينة البيوت الحجرية السوداء في القاع الواسع بين الجبال شمال صنعاء. الغزاة متحصّنون خلف دشم الـ HESCO وفي الأطقم حول المدينة القديمة. طهّرها بيتاً بيتاً.' },
  { id: 'saada', name: 'صعدة', on: true, file: 'saada.json', osm: 'osm/saada.json', at: [0, 0], hs: .22, terr: true, tree: 'acacia', treeN: 60, clearR: 60, flatR: 86, road: 200, cp: .4, inner: 18, innerR: 64, roofs: 10, street: 90, chase: 1, extraTrucks: 1, tough: 1.2, fog: 0xd8c7a8, foe: 'ghuzat',
    depot: true, title: 'فجّر مخزن الذخيرة في صعدة', done: 'تم تفجير المخزن وتطهير صعدة', go: 'تقدّم عبر الشِّعاب نحو مخزن الذخيرة', load: 'تضاريس صعدة', camR: 150, camH: 64,
    sub: 'صعدة: بيوت الطين المبنية بالزّبور طبقة فوق طبقة، وجبال وعرة تحيط بالمدينة. الغزاة في مواقع مشرفة على الشِّعاب والطرق؛ اصعد إليهم وطهّر المرتفعات قبل دخول المدينة.' },
  { id: 'hodeidah', name: 'الحديدة', on: true, file: 'hodeidah.json', osm: 'osm/hodeidah.json', at: [-178, 125], osmOff: [178, -125], startA: -2.37, hs: .45, sea: true, coast: 170, shore: 'sea/hodeidah.json', play: 430,
    fogFar: 1050, navy: [['ff', -395, 340, -.9], ['cg', -478, 60, 2.5], ['lhd', -625, 225, .66], ['cg', -610, -75, .8], ['pb', -395, 232, .5], ['pb', -405, 5, .7], ['pb', -360, 400, .5]], tree: 'palm', clearR: 26, treeN: 140, treeLow: 16, flatR: 90, road: 200, cp: .35, inner: 14, innerR: 66, roofs: 7, street: 120, chase: 2, extraTrucks: 2, fog: 0xdcd6c6, foe: 'smug', convoy: true, port: true,
    title: 'اعترض قافلة التهريب في الحديدة', done: 'تم اعتراض القافلة وتطهير الحديدة', go: 'تقدّم نحو الميناء قبل أن تهرب القافلة', load: 'ساحل تهامة', camR: 160, camH: 60,
    sub: 'الحديدة على البحر الأحمر: نخيل وشاطئ رملي وطريق ساحلي وميناء. المهرّبون يحمّلون قافلة شاحنات وأطقم عند الميناء؛ اعترضها ودمّرها قبل أن تهرب، ثم طهّر الكورنيش والمدينة. بوارج الغزاة في البحر تطلق المروحيات والصواريخ: أغرقها بصواريخك أنت وفرقتك.' },
  { id: 'ghula', name: 'غولة عجيب', on: true, file: 'ghula.json', osm: 'osm/ghula.json', hs: .2, terr: true, tree: 'acacia', treeN: 90, clearR: 60, flatR: 70, road: 200, cp: .4, inner: 16, innerR: 58, roofs: 8, street: 80, chase: 1, extraTrucks: 1, fog: 0xcfc6b4, foe: 'bandit', ambush: true,
    title: 'طهّر غولة عجيب', done: 'تم تطهير غولة عجيب', go: 'تقدّم بين المزارع نحو القرية', load: 'تضاريس غولة عجيب', camR: 150, camH: 60,
    sub: 'غولة عجيب: قرى حجرية وسط المزارع والصوب الزراعية تحت الجبل، ونقيل الغولة يتلوّى صاعداً الجرف. قنّاصة فوق البيوت وسيارات رشاشات. طارد المهربين والغزاة بين البيوت والمزارع.' },
  { id: 'hajjah', name: 'حجة', on: true, file: 'hajjah.json', osm: 'osm/hajjah.json', at: [0, 0], hs: .2, terr: true, castle: true, castleH: 30, tree: 'acacia', treeN: 70, clearR: 60, flatR: 74, road: 190, cp: .4, inner: 18, innerR: 60, roofs: 10, street: 80, chase: 1, extraTrucks: 1, tough: 1.2, fog: 0xd4c8b2, foe: 'ghuzat',
    title: 'طهّر حجة', done: 'تم تطهير حجة', go: 'اصعد الطريق الجبلي نحو المدينة', load: 'تضاريس جبال حجة', camR: 150, camH: 70,
    sub: 'حجة: مدينة البيوت الحجرية العالية على حافة الجبال، والمدرّجات تنحدر تحتها، وقلعة القاهرة فوق القمة. الغزاة خلف دشم الـ HESCO على الطرق المتعرّجة؛ اصعد إليهم واستعد القلعة.' },
  { id: 'dhamar', name: 'ذمار', on: true, file: 'dhamar.json', osm: 'osm/dhamar.json', at: [0, 0], hs: .2, cones: 6, pal: 'dhamar', tree: 'acacia', treeN: 50, clearR: 60, flatR: 88, road: 230, cp: .35, inner: 16, innerR: 66, roofs: 8, street: 140, chase: 2, extraTrucks: 2, fog: 0xcfc9bc, foe: 'smug', convoy: true,
    title: 'اعترض قافلة التهريب في ذمار', done: 'تم اعتراض القافلة وتطهير ذمار', go: 'تقدّم على طريق الهضبة نحو المدينة', load: 'هضبة ذمار', camR: 160, camH: 60,
    sub: 'ذمار: هضبة عالية واسعة تحيط بها جبال بركانية سوداء، وأحياء قديمة من الحجر والآجر ومآذن. المهرّبون يمرّرون قوافلهم ومخازنهم على طريق الهضبة؛ اعترضها عند نقاط التفتيش ثم طهّر المدينة.' },
];
// lobby order: the big cities first, then the towns, then the mountains and countryside (5 rows of 3)
// the squad: the player leads, the three others are the AI squadmates (src/ai.js reads their role)
const SQUAD = [
  { id: 'sayel', name: 'صايل', role: 'قائد الفرقة / اقتحام', img: 'assets/avatar-abu-sayel.webp?v=3', wpn: 'التجهيز الذي تختاره', perk: 'يقود الفرقة ويصدر الأوامر: لحاق، تغطية، هجوم. يدخل أولاً ويحدد الأهداف للفريق.' },
  { id: 'saqr', name: 'صقر', role: 'قناص واستطلاع', img: 'assets/avatar-abu-saqr.webp', ai: 'sniper', wpn: 'بندقية قنص دراغونوف SVD + منظار', perk: 'يرصد الأعداء البعيدين ويكشفهم على الخريطة للفرقة، ويصيبهم بطلقة واحدة دقيقة من مسافة بعيدة.' },
  { id: 'raad', name: 'رعد', role: 'إسناد ثقيل ومضاد آليات', img: 'assets/avatar-abu-raad.webp?v=3', ai: 'heavy', wpn: 'رشاش ثقيل PKM + قاذف', perk: 'نيران إسناد كثيفة تثبّت العدو في مكانه، ويستهدف الأطقم والآليات أولاً ويُعطبها.' },
  { id: 'haidar', name: 'حيدر', role: 'مسعف ميداني', img: 'assets/avatar-abu-haidar.webp', ai: 'medic', wpn: 'كلاشنكوف قصير + حقيبة إسعاف', perk: 'يندفع أسرع من غيره لإنعاش أي مصاب، أنت أو أحد رفاقك، ويرفعه بوقت أقصر وبصحة أعلى.' },
];
const ORDER = ['sanaa', 'aden', 'taiz', 'hodeidah', 'dhamar', 'marib', 'amran', 'hajjah', 'saada', 'shibam', 'hazm', 'socotra', 'haraz', 'anan', 'ghula'];
LEVELS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
let LV = LEVELS[0];
try { const want = location.hash.slice(1) || localStorage.getItem('yemen_lvl'); const f = LEVELS.find(l => l.id === want && l.on); if (f) LV = f; } catch (e) {}
const HEAVY = { name: 'رشاش ثقيل', dmg: 75, rpm: 520, spread: .02, range: 400, snd: [600, .2, 1.4] };
// each weapon's sound carries its key so the audio picks that gun's own recording
for (const k in WEAPONS) WEAPONS[k].snd.w = k; HEAVY.snd.w = 'dshk';

let loadout = ['ak', 'pkm', 'rpg'];
// player settings: look sensitivity and graphics level (lite = phones that struggle: 1x pixels, no sun shadows, shorter view of distant figures)
// mode: std (forgiving) / real / hard; vol & voice: master and battle-call volume; msens: mouse sensitivity
const SET = { sens: 1, msens: 1, lite: false, vol: .8, voice: 1, mute: false, mode: 'real', night: false, wx: 'auto', gfx: 'auto', aq: 0, blur: true };
try { const o = JSON.parse(localStorage.getItem('yemen_set') || 'null');
  if (o) { SET.sens = clamp(+o.sens || 1, .4, 2.2); SET.msens = clamp(+o.msens || 1, .4, 2.2); SET.gfx = ['auto', 'full', 'lite'].includes(o.gfx) ? o.gfx : o.lite ? 'lite' : 'auto'; SET.aq = clamp(o.aq | 0, 0, 3); SET.lite = SET.gfx === 'lite' || (SET.gfx === 'auto' && SET.aq === 3); SET.vol = clamp(o.vol ?? .8, 0, 1); SET.voice = clamp(o.voice ?? 1, 0, 1.5); SET.mute = !!o.mute; SET.blur = o.blur !== false; SET.night = !!o.night; SET.wx = ['auto', 'clear', 'dust', 'rain'].includes(o.wx) ? o.wx : 'auto'; SET.mode = ['std', 'real', 'hard'].includes(o.mode) ? o.mode : 'real'; } } catch (e) {}
function saveSet() { try { localStorage.setItem('yemen_set', JSON.stringify(SET)); } catch (e) {} }
try { const s = JSON.parse(localStorage.getItem('yemen_loadout') || 'null'); if (Array.isArray(s) && s.length >= 1 && s.length <= 3 && s.every(k => WEAPONS[k] && !WEAPONS[k].side)) loadout = s; } catch (e) {}

const NIGHT = SET.night; // night battle: chosen in the lobby, fixed until the page loads again
// ================= RENDERER =================
if (NIGHT) THREE.ShaderChunk.lights_fragment_end += '\n#ifndef KEEP_LIT\ntotalEmissiveRadiance *= .05;\n#endif\n'; // the soft fill many materials carry for daylight would glow in the dark
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.localClippingEnabled = true; // the driver's view through the Hilux cab
// shader checks read logs that come back null once a phone has taken the GPU back: skip them (they only help while developing)
renderer.debug.checkShaderErrors = false;
// when iOS reclaims graphics memory, keep the page alive so three.js can rebuild; reload if the GPU never comes back
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(canvas._lostT); canvas._lostT = setTimeout(() => location.reload(), 5000); });
canvas.addEventListener('webglcontextrestored', () => clearTimeout(canvas._lostT));
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // phones: plain filtered shadows
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const FOGC = new THREE.Color(0xd9b48e);
scene.fog = new THREE.Fog(FOGC, 30, 620); // a light dust haze from 30 m out, so ridges and valleys separate by distance
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 3000);
camera.rotation.order = 'YXZ';
scene.add(camera);

// sun placed where it sits in the Poly Haven sky photo (CC0), so shadows match the sky
const sunDir = NIGHT ? new THREE.Vector3(-.52, .5, .62).normalize() /* the moon */ : (() => { const el = (.566 - .5) * PI, az = (.5996 - .5) * 2 * PI; /* low evening sun (Poly Haven qwantani_sunset, CC0) */ return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize(); })();
const SOFT = true; // Sana'a's street: open shadows, a softer grade and almost no grain
const hemi = new THREE.HemisphereLight(0xffe4c4, 0x5b4733, 1.1); scene.add(hemi);
// real sky light: image-based lighting from an HDR photo of the sky (reflections and soft fill on every model)
import('../lib/loaders/RGBELoader.js').then(({ RGBELoader }) => new RGBELoader().setDataType(THREE.FloatType).load('models/env/sky.hdr', t => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  { // a "pure sky" photo is black below the horizon: fill that half with sunlit sand, so metal and shaded sides pick up ground bounce
    const { data, width: W, height: H } = t.image, c = 4;
    for (let i = 0; i < data.length; i++) if (!(data[i] < 40)) data[i] = 40; // the sun disc in the photo is far too bright for half-float lighting: cap it (the DirectionalLight is the sun)
    let hr = 0, hg = 0, hb = 0; for (let x = 0; x < W; x++) { const k = ((H / 2 - 2) * W + x) * c; hr += data[k]; hg += data[k + 1]; hb += data[k + 2]; }
    const L = (hr + hg + hb) / 3 / W, sr = L * .95, sg = L * .74, sb = L * .5;
    for (let y = H / 2 - 4; y < H; y++) { const f = Math.min(1, (y - (H / 2 - 4)) / 8); for (let x = 0; x < W; x++) { const k = (y * W + x) * c; data[k] += (sr - data[k]) * f; data[k + 1] += (sg - data[k + 1]) * f; data[k + 2] += (sb - data[k + 2]) * f; } }
    if (NIGHT) for (let i = 0; i < data.length; i += 4) { const l = Math.min(3, (data[i] + data[i + 1] + data[i + 2]) / 3); data[i] = l * .5; data[i + 1] = l * .72; data[i + 2] = l * 1.15; } // the same sky, drained to moonlight
    t.needsUpdate = true;
  }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  scene.environmentIntensity = SOFT ? .62 : .5; hemi.intensity = SOFT ? .72 : .6; hemi.groundColor.set(0xa8835a); // warm light bounced off the sand
  if (NIGHT) nightFill();
})).catch(() => {});
const sun = new THREE.DirectionalLight(0xffb06a, 2.7); // golden late-afternoon light
function nightFill() { scene.environmentIntensity = .2; hemi.intensity = .55; hemi.color.set(0x8fb0ea); hemi.groundColor.set(0x3a4560); }
if (NIGHT) { sun.color.set(0xa9c4ff); sun.intensity = .95; nightFill(); }
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 500 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
// ---- camera look: the scene is drawn into an HDR buffer, then graded like footage from a real camera ----
// (light sharpening, slight lens colour fringe at the edges, filmic tone curve, warm desert grade, vignette, fine grain)
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 });
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), postScene = new THREE.Scene();
const postMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: rt.texture }, px: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, hurt: { value: 0 }, sup: { value: 0 }, nv: { value: 0 } },
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D t;uniform vec2 px;uniform float time,hurt,sup,nv;varying vec2 vU;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 d=vU-.5;float r2=dot(d,d);
  vec2 ca=d*r2*.0035;
  vec3 c=vec3(texture2D(t,vU+ca).r,texture2D(t,vU).g,texture2D(t,vU-ca).b);
  vec3 nb=texture2D(t,vU+vec2(px.x,0.)).rgb+texture2D(t,vU-vec2(px.x,0.)).rgb+texture2D(t,vU+vec2(0.,px.y)).rgb+texture2D(t,vU-vec2(0.,px.y)).rgb;
  vec3 sh=clamp(c*4.-nb,-.25,.25)/(1.+c);c=max(c+sh*.12,0.);
  float se=smoothstep(.16,.8,r2*1.8)*sup; // under fire only the rim of the view softens: the enemy must stay visible
  if(se>.01){vec3 bl=texture2D(t,vU+d*px*-18.*se).rgb+texture2D(t,vU+vec2(px.x,-px.y)*2.5*se).rgb+texture2D(t,vU-vec2(px.x,-px.y)*2.5*se).rgb+texture2D(t,vU-px*2.5*se).rgb;c=mix(c,bl*.25,min(1.,se*1.3));}
  ${NIGHT ? 'float dl=dot(c,vec3(.3,.6,.1));c*=1.+.9*(1.-smoothstep(0.,.10,dl));c+=vec3(.0006,.0009,.0016);if(nv>0.){vec3 w=vec3(.35,.5,.3);float a=dot(c,w);a+=.5*max(0.,dot(texture2D(t,vU+px*5.).rgb+texture2D(t,vU-px*5.).rgb+texture2D(t,vU+vec2(px.x,-px.y)*9.).rgb+texture2D(t,vU-vec2(px.x,-px.y)*9.).rgb,w)*.25-.25);c=mix(c,vec3(a*9.5/(1.+a*2.4)),nv);}' : ''}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  vec3 g=gl_FragColor.rgb;
  float l=dot(g,vec3(.299,.587,.114));
  g=mix(vec3(l),g,.9);
  g=(g-.5)*${SOFT ? '1.02' : '1.07'}+.5;
  ${NIGHT ? 'g=mix(vec3(l)*vec3(.78,.95,1.28),g,.45+.55*smoothstep(.04,.4,l));' : 'g*=vec3(1.03,1.0,.95);g+=vec3(.012,.008,0.)*(1.-l);'}
  g*=1.-smoothstep(.15,.8,r2*1.6)*.3;
  g=mix(g,vec3(.55,0.,0.),hurt*smoothstep(.05,.5,r2*2.)*.6);
  float le=dot(g,vec3(.299,.587,.114));g=mix(g,vec3(le)*.5,se*.5);
  g+=(hash(vU*1000.+fract(time)*61.)-.5)*${SOFT ? '.005' : '.016'};
  ${NIGHT ? 'if(nv>0.){float L=dot(g,vec3(.33));L+=(hash(floor(vU/px*.5)+fract(time*7.)*91.)-.5)*.09;L*=1.-smoothstep(.16,.36,r2)*.85;g=mix(g,vec3(.16,1.,.34)*L+vec3(.55)*L*L*L,nv);}' : ''}
  gl_FragColor=vec4(clamp(g,0.,1.),1.);
  #include <colorspace_fragment>
}`
});
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
const flash = new THREE.PointLight(0xffb060, 0, 18, 2);
scene.add(flash);

const skyTex = new THREE.TextureLoader().load('models/env/sky.jpg'); skyTex.colorSpace = THREE.SRGBColorSpace;
skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter; skyTex.wrapS = THREE.RepeatWrapping; // no seam where the image wraps round
const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x6f92bd) }, hor: { value: FOGC.clone() }, sun: { value: sunDir }, map: { value: skyTex } },
  vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // photographed sky (upper half of an equirect image); it fades into the level's haze colour at the horizon
  fragmentShader: 'uniform vec3 top,hor,sun;uniform sampler2D map;varying vec3 vP;void main(){vec3 d=normalize(vP);float h=max(d.y,0.);vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5,asin(h)*.6366198);vec3 ph=texture2D(map,uv).rgb;ph=mix(ph,hor*1.05,.12);vec3 c=mix(hor,ph,smoothstep(.0,.25,h));float s=max(dot(d,normalize(sun)),0.);c+=vec3(1.,.55,.25)*(pow(s,6.)*.35+pow(s,200.)*1.5);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
}));
if (NIGHT) { // stars, a faint band of the Milky Way and the moon
  sky.material.uniforms.hor.value.set(0x1a2844);
  sky.material.fragmentShader = `uniform vec3 hor,sun;varying vec3 vP;
float h3(vec3 p){uvec3 v=uvec3(ivec3(floor(p))+1000)*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;return float(v.x>>8u)/16777216.;}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float st(vec3 d,float k,float th){vec3 p=d*k,i=floor(p);float r=h3(i);vec3 o=vec3(h3(i+7.),h3(i+13.),h3(i+29.))*.6+.2;return step(th,r)*smoothstep(.17,.02,length(fract(p)-o))*(.35+1.6*h3(i+3.));}
void main(){vec3 d=normalize(vP);float h=max(d.y,0.);vec3 c=mix(hor,vec3(.008,.013,.030),smoothstep(0.,.5,h));
 float band=exp(-pow(dot(d,normalize(vec3(.55,.35,-.75)))*3.4,2.));float cl=n3(d*5.)*.6+n3(d*13.)*.4;
 c+=vec3(.020,.022,.032)*band*smoothstep(.3,.8,cl);
 float up=smoothstep(.03,.3,h);c+=vec3(.85,.92,1.)*(st(d,95.,.965-.03*band)*.5+st(d,42.,.975)*1.1)*up;
 float s=max(dot(d,normalize(sun)),0.);c+=vec3(.30,.38,.55)*(pow(s,14.)*.05+pow(s,260.)*.28);
 float m=smoothstep(.99970,.99978,s);c=mix(c,vec3(1.5,1.55,1.5)*(.62+.5*n3(d*85.)),m);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
}
sky.renderOrder = NIGHT ? 1 : -1; // the starry sky costs more per pixel: drawn last, only where nothing hides it
scene.add(sky);

// ================= TEXTURES =================
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}
// facades are drawn at twice the resolution, then weathered: fine grain, rain streaks under ledges, darker base
function canvasTexHi(w, h, draw, rep) {
  return canvasTex(w * 2, h * 2, (g) => {
    g.save(); g.scale(2, 2); draw(g, w, h);
    for (let i = 0; i < w * h / 18; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.07)' : 'rgba(255,250,240,.06)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(.5, 1.6), rnd(.5, 1.6)); }
    for (let i = 0; i < 28; i++) { const x = rnd(0, w), y = rnd(0, h), l = rnd(14, 60), gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(40,28,18,${rnd(.06, .16)})`); gr.addColorStop(1, 'rgba(40,28,18,0)'); g.fillStyle = gr; g.fillRect(x, y, rnd(1, 4), l); }
    g.restore();
  }, rep);
}
// photographed gravelly sand (Poly Haven, CC0) in grey, tinted per level by the terrain's vertex colours
const groundTex = new THREE.TextureLoader().load('models/env/ground.jpg'), groundNor = new THREE.TextureLoader().load('models/env/ground_n.jpg');
groundTex.colorSpace = THREE.SRGBColorSpace;
for (const t of [groundTex, groundNor]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(300, 300); t.anisotropy = isTouch ? 4 : 8; }
export function __set_SIDE(v) { return (SIDE = v); }
export function __set_loadout(v) { return (loadout = v); }

// ---- draw-call saver: fold the still meshes under `root` into one mesh per material (moving parts listed in `skip` stay apart) ----
const _mA = new THREE.Matrix4(), _mI = new THREE.Matrix4(), _p3 = new THREE.Vector3(), _n3 = new THREE.Vector3(), _nm = new THREE.Matrix3();
const FLAT = new Map();
const matKey = (m, flat) => {
  if (!m.isMeshStandardMaterial || m.map || m.normalMap || m.transparent || m.vertexColors || m.name === 'body' || m.name === 'glass') return m; // paint and glass keep their own material
  if (flat && m.emissive.getHex() === 0) return 'flat|' + Math.round(m.roughness * 5) / 5 + '|' + Math.round(m.metalness * 5) / 5;
  return [m.type, m.color.getHex(), m.emissive.getHex(), m.roughness, m.metalness, m.side].join('|'); // same look = same bucket
};
// a far-away stand-in for a textured model: every part painted the average colour of its texture, merged flat
const _avgC = new Map();
function texAvg(t) {
  if (_avgC.has(t)) return _avgC.get(t);
  const c = new THREE.Color(1, 1, 1);
  try { const cv = document.createElement('canvas'); cv.width = cv.height = 4; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(t.image, 0, 0, 4, 4);
    const d = cx.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    c.setRGB(r / 4080, g / 4080, b / 4080, THREE.SRGBColorSpace); } catch (e) { /* unreadable image: keep white */ }
  _avgC.set(t, c); return c;
}
function lowPoly(proto) {
  const g = proto.clone(true);
  g.traverse(o => { if (o.isMesh && o.material.name !== 'body') { const m = o.material, c = m.color.clone(); if (m.map) c.multiply(texAvg(m.map));
    o.material = new THREE.MeshStandardMaterial({ color: c, roughness: .7, metalness: .1 }); } });
  mergeByMaterial(g, [], true); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function mergeByMaterial(root, skip = [], flat = false) {
  root.updateMatrixWorld(true); _mI.copy(root.matrixWorld).invert();
  const skipSet = new Set(skip), buckets = new Map(), done = [];
  const walk = o => {
    for (const c of o.children) {
      if (skipSet.has(c) || c.isSkinnedMesh || c.isBone || c.isSprite || c.isInstancedMesh || c.userData.dyn) continue;
      if (c.isMesh && !c.children.length && !Array.isArray(c.material) && c.visible && c.geometry.attributes.position) {
        const key = matKey(c.material, flat);
        if (!buckets.has(key)) buckets.set(key, { list: [], cast: false, recv: false, mt: c.material });
        const b = buckets.get(key); b.list.push(c); b.cast ||= c.castShadow; b.recv ||= c.receiveShadow; done.push(c);
      } else if (!c.isMesh) walk(c);
    }
  };
  walk(root);
  for (const [key, b] of buckets) {
    if (b.list.length < 2) continue;
    let mt = b.mt; const vc = typeof key === 'string' && key.startsWith('flat');
    if (vc) { const r = Math.round(b.list.reduce((a, m) => a + m.material.roughness, 0) / b.list.length * 10) / 10, me = Math.round(b.list.reduce((a, m) => a + m.material.metalness, 0) / b.list.length * 10) / 10;
      const fk = r + '|' + me; if (!FLAT.has(fk)) FLAT.set(fk, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: me })); mt = FLAT.get(fk); }
    let nv = 0; for (const m of b.list) nv += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), CO = vc ? new Float32Array(nv * 3) : null; let k = 0;
    for (const m of b.list) {
      const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index;
      _mA.multiplyMatrices(_mI, m.matrixWorld); _nm.getNormalMatrix(_mA); const flip = _mA.determinant() < 0;
      const cnt = ix ? ix.count : pa.count;
      for (let i = 0; i < cnt; i++) {
        const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i, v = ix ? ix.getX(j) : j;
        _p3.fromBufferAttribute(pa, v).applyMatrix4(_mA); P[k * 3] = _p3.x; P[k * 3 + 1] = _p3.y; P[k * 3 + 2] = _p3.z;
        if (na) { _n3.fromBufferAttribute(na, v).applyMatrix3(_nm).normalize(); N[k * 3] = _n3.x; N[k * 3 + 1] = _n3.y; N[k * 3 + 2] = _n3.z; }
        if (ua) { U[k * 2] = ua.getX(v); U[k * 2 + 1] = ua.getY(v); }
        if (CO) { const c = m.material.color; CO[k * 3] = c.r; CO[k * 3 + 1] = c.g; CO[k * 3 + 2] = c.b; }
        k++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (CO) geo.setAttribute('color', new THREE.BufferAttribute(CO, 3));
    if (!b.list.every(m => m.geometry.attributes.normal)) geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mm = new THREE.Mesh(geo, mt); mm.castShadow = b.cast; mm.receiveShadow = b.recv; mm.name = 'merged';
    for (const m of b.list) m.parent.remove(m);
    root.add(mm);
  }
  return root;
}

export { NIGHT, FOES, SET, saveSet, mergeByMaterial, lowPoly, later, $, isTouch, rnd, clamp, lerp, PI, WEAPONS, SIDE, sideOn, VW, VH, TX, TY, LEVELS, LV, HEAVY, loadout, canvas, renderer, scene, FOGC, camera, sunDir, hemi, sun, rt, postCam, postScene, postMat, flash, skyTex, sky, canvasTex, canvasTexHi, groundTex, groundNor, SQUAD };
