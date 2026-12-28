import * as THREE from 'three';

{
const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

// ================= DATA =================
const WEAPONS = {
  ak:  { name: 'كلاشنكوف', dmg: 34, rpm: 600, mag: 30, reserve: 420, spread: .016, auto: true, reload: 2.2, range: 260, kind: 'ak', snd: [1400, .11, .9] },
  m4:  { name: 'إم 4', dmg: 29, rpm: 780, mag: 30, reserve: 450, spread: .010, auto: true, reload: 2.0, range: 280, kind: 'm4', snd: [1900, .09, .8] },
  pkm: { name: 'رشاش بي كي إم', dmg: 40, rpm: 650, mag: 100, reserve: 600, spread: .028, auto: true, reload: 4.2, range: 300, kind: 'pkm', snd: [1100, .13, 1] },
  sg:  { name: 'شوزن', dmg: 17, pellets: 9, rpm: 75, mag: 7, reserve: 84, spread: .075, auto: false, reload: 2.8, range: 50, kind: 'sg', snd: [800, .2, 1.1] },
  sn:  { name: 'قنّاص', dmg: 170, rpm: 45, mag: 5, reserve: 60, spread: .0015, auto: false, reload: 3.0, range: 650, kind: 'sn', zoom: 4.5, snd: [700, .25, 1.2] },
  amr: { name: 'قنّاص عيار 50', dmg: 420, rpm: 35, mag: 5, reserve: 45, spread: .001, auto: false, reload: 3.6, range: 900, kind: 'amr', zoom: 6, truck: 160, snd: [420, .45, 1.6] },
  kon: { name: 'كونكورس حراري', dmg: 650, rpm: 20, mag: 1, reserve: 9, spread: .002, auto: false, reload: 2.2, range: 700, kind: 'kon', rocket: true, guided: true, zoom: 2.4, snd: [380, .55, 1.3] },
  law: { name: 'لاو M72', dmg: 240, rpm: 30, mag: 1, reserve: 10, spread: .004, auto: false, reload: 1.4, range: 400, kind: 'law', rocket: true, snd: [540, .33, 1] },
  rpg: { name: 'آر بي جي', dmg: 280, rpm: 30, mag: 1, reserve: 14, spread: .004, auto: false, reload: 1.6, range: 450, kind: 'rpg', rocket: true, snd: [500, .35, 1] },
};
// ---- sideways mode: some in-app browsers (Instagram on iPhone) never rotate; the page then turns itself 90 degrees ----
let SIDE = false;
const sideOn = () => SIDE && innerHeight > innerWidth && document.getElementById('rot')?.classList.contains('need');
const VW = () => sideOn() ? innerHeight : innerWidth, VH = () => sideOn() ? innerWidth : innerHeight;
const TX = t => sideOn() ? t.clientY : t.clientX, TY = t => sideOn() ? innerWidth - t.clientX : t.clientY;
const LEVELS = [
  { id: 'haraz', name: 'جبال حراز', note: 'متاحة', on: true, file: 'haraz.json', terr: true, flatR: 62, road: 185, cp: .45, inner: 9, innerR: 46, roofs: 3,
    title: 'طهّر منطقة حراز', done: 'تم تطهير حراز', go: 'تقدّم على الطريق نحو القرية', load: 'تضاريس حراز', camR: 95, camH: 32,
    sub: 'جبال حراز: قرى حجرية معلّقة فوق المدرجات. قُد فرقتك، استولِ على سيارات الرشاشات الثقيلة، واطلب الإسناد الجوي لتطهير المنطقة من المهربين والمرتزقة.' },
  { id: 'sanaa', name: 'صنعاء القديمة', note: 'متاحة', on: true, file: 'sanaa.json', osm: 'osm/sanaa.json', flatR: 132, road: 210, cp: .3, inner: 16, innerR: 92, roofs: 6, wallR: 106,
    title: 'طهّر صنعاء القديمة', done: 'تم تطهير صنعاء القديمة', go: 'تقدّم نحو باب اليمن', load: 'تضاريس صنعاء', camR: 175, camH: 75,
    sub: 'صنعاء القديمة: ادخل من باب اليمن مع فرقتك، طهّر السوق والأزقة وأسطح البيوت والسور من المهربين والمرتزقة.' },
  { id: 'taiz', name: 'تعز وجبل صبر', note: 'متاحة', on: true, file: 'taiz.json', hs: .12, median: 'tree', street: 140, terr: true, flatR: 82, road: 200, cp: .4, inner: 13, innerR: 66, roofs: 5, castle: true,
    title: 'طهّر تعز', done: 'تم تطهير تعز', go: 'تقدّم نحو باب موسى', load: 'تضاريس تعز وجبل صبر', camR: 150, camH: 60,
    sub: 'تعز تحت جبل صبر: ادخل من باب موسى، طهّر السوق والأزقة حول الجامع الأشرفية، واستعد قلعة القاهرة من المرتزقة.' },
  { id: 'aden', name: 'عدن – كريتر', on: true, file: 'aden.json', osm: 'osm/aden.json', hs: .45, jag: 1.3, sea: true, coast: 170, tree: 'palm', clearR: 26, treeN: 110, treeLow: 16, flatR: 92, road: 190, cp: .35, inner: 15, innerR: 74, roofs: 7, castle: true, pal: 'aden', fog: 0xcfc3ae,
    title: 'طهّر كريتر', done: 'تم تطهير عدن', go: 'تقدّم نحو كريتر داخل فوهة البركان', load: 'تضاريس عدن', camR: 165, camH: 70,
    sub: 'عدن – كريتر: مدينة داخل فوهة بركان خامد على البحر. طهّر الأسواق والعمارات ذات الشبابيك الخشبية، وحصن صيرة فوق التل، وقوارب المهربين على الساحل.' },
  { id: 'shibam', name: 'شبام حضرموت', on: true, file: 'shibam.json', osm: 'osm/shibam.json', at: [-27, -11], hs: .25, tree: 'palm', clearR: 110, treeN: 160, treeLow: 6, grove: true, flatR: 125, road: 210, cp: .35, inner: 16, innerR: 56, roofs: 9, rect: [96, 66], pal: 'shibam', fog: 0xd9bc96,
    title: 'طهّر شبام', done: 'تم تطهير شبام', go: 'تقدّم نحو بوابة السور', load: 'تضاريس وادي حضرموت', camR: 150, camH: 80,
    sub: 'شبام حضرموت: مدينة الأبراج الطينية داخل سورها في وادي حضرموت. القناصة فوق الأسطح العالية، فاستخدم القناص 12.7 والإسناد الجوي.' },
  { id: 'marib', name: 'مأرب', on: true, file: 'marib.json', hs: .14, dunes: 4, mound: 0, street: 150, chase: 2, median: 'palm', tree: 'acacia', treeN: 45, clearR: 60, flatR: 62, road: 230, cp: .4, inner: 10, innerR: 48, roofs: 5, sites: true, pal: 'marib', fog: 0xe3c491, extraTrucks: 3,
    title: 'طهّر مأرب', done: 'تم تطهير مأرب', go: 'تقدّم في الشارع نحو ميدان العلم', load: 'تضاريس مأرب', camR: 140, camH: 55,
    sub: 'مأرب: مدينة حديثة بشوارعها المزروعة بالنخيل وميدان العلم، وحولها المزارع وعرش بلقيس ومحرم بلقيس. سيارات رشاشات تطاردك في الشارع؛ استخدم الكونكورس الحراري ضدها.' },
  { id: 'socotra', name: 'سقطرى', on: true, file: 'socotra.json', hs: .2, sea: true, coast: 150, tree: 'dragon', treeN: 1300, forest: true, fogFar: 900, clearR: 40, flatR: 72, road: 180, cp: .4, inner: 11, innerR: 52, roofs: 4, pal: 'socotra', fog: 0xcfe2ea,
    title: 'طهّر سقطرى', done: 'تم تطهير سقطرى', go: 'تقدّم نحو القرية الساحلية', load: 'تضاريس سقطرى', camR: 140, camH: 55,
    sub: 'سقطرى: جزيرة أشجار دم الأخوين تحت جبال حجهر. المهربون على الساحل وقواربهم في البحر، طهّر القرية الساحلية والمرتفعات.' },
  { id: 'hazm', name: 'الجوف – الحزم', on: true, file: 'hazm.json', hs: .3, tree: 'acacia', treeN: 70, clearR: 70, flatR: 92, road: 250, cp: .25, inner: 14, innerR: 66, roofs: 6, extraTrucks: 2, chase: 2, street: 160, pal: 'jawf', fog: 0xe0caa0,
    title: 'طهّر الحزم', done: 'تم تطهير الحزم', go: 'تقدّم في شارع السوق نحو مركز المدينة', load: 'تضاريس الجوف', camR: 160, camH: 60,
    sub: 'الجوف – الحزم: مدينة صحراوية على طريق مأرب. شارع سوق طويل بالمحلات والسيارات، وسيارات رشاشات تطاردك فيه. احذر القناصة فوق المحلات.' },
  { id: 'anan', name: 'برط العنان', on: true, zamil: 'voice/anan_shila.mp3', zamilName: 'شيلة برط العنان', file: 'anan.json', hs: .12, tree: 'acacia', treeN: 90, clearR: 60, flatR: 74, road: 210, cp: .35, inner: 12, innerR: 52, roofs: 6, street: 90, pal: 'anan', fog: 0xd6c6aa,
    title: 'طهّر العنان', done: 'تم تطهير العنان', go: 'تقدّم نحو بيوت الطين البرجية', load: 'تضاريس جبال برط', camR: 150, camH: 70,
    sub: 'برط العنان: مدينة الطين القديمة ببيوتها البرجية في جبال برط شمال الجوف. اشتباكات في شارع السوق، ثم بين أبراج الطين.' },
  { id: 'ghula', name: 'غولة عجيب', on: true, file: 'ghula.json', hs: .2, terr: true, tree: 'acacia', treeN: 90, clearR: 60, flatR: 70, road: 200, cp: .4, inner: 26, innerR: 58, roofs: 12, street: 80, chase: 2, extraTrucks: 3, tough: 1.4, fog: 0xcfc6b4,
    title: 'طهّر غولة عجيب', done: 'تم تطهير غولة عجيب', go: 'تقدّم بين المزارع نحو القرية', load: 'تضاريس غولة عجيب', camR: 150, camH: 60,
    sub: 'غولة عجيب: قرى حجرية وسط المزارع والصوب الزراعية تحت الجبل، ونقيل الغولة يتلوّى صاعداً الجرف. أشدّ المراحل مقاومة: رجال كثيرون وقنّاصة فوق البيوت وسيارات رشاشات. طارد المهربين والمرتزقة بين البيوت والمزارع.' },
];
let LV = LEVELS[0];
try { const want = location.hash.slice(1) || localStorage.getItem('yemen_lvl'); const f = LEVELS.find(l => l.id === want && l.on); if (f) LV = f; } catch (e) {}
const HEAVY = { name: 'رشاش ثقيل', dmg: 75, rpm: 520, spread: .02, range: 400, snd: [600, .2, 1.4] };

let loadout = ['ak', 'pkm', 'rpg'];
try { const s = JSON.parse(localStorage.getItem('yemen_loadout') || 'null'); if (Array.isArray(s) && s.length === 3 && s.every(k => WEAPONS[k])) loadout = s; } catch (e) {}

// ================= RENDERER =================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const FOGC = new THREE.Color(0xd9b48e);
scene.fog = new THREE.Fog(FOGC, 50, 620);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 3000);
camera.rotation.order = 'YXZ';
scene.add(camera);

// sun placed where it sits in the Poly Haven sky photo (CC0), so shadows match the sky
const sunDir = (() => { const el = (.793 - .5) * PI, az = (.607 - .5) * 2 * PI; return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize(); })();
const hemi = new THREE.HemisphereLight(0xffe4c4, 0x5b4733, 1.1); scene.add(hemi);
// real sky light: image-based lighting from an HDR photo of the sky (reflections and soft fill on every model)
import('./lib/loaders/RGBELoader.js').then(({ RGBELoader }) => new RGBELoader().setDataType(THREE.FloatType).load('models/env/sky.hdr', t => {
  t.mapping = THREE.EquirectangularReflectionMapping;
  { // a "pure sky" photo is black below the horizon: fill that half with sunlit sand, so metal and shaded sides pick up ground bounce
    const { data, width: W, height: H } = t.image, c = 4;
    let hr = 0, hg = 0, hb = 0; for (let x = 0; x < W; x++) { const k = ((H / 2 - 2) * W + x) * c; hr += data[k]; hg += data[k + 1]; hb += data[k + 2]; }
    const L = (hr + hg + hb) / 3 / W, sr = L * .95, sg = L * .74, sb = L * .5;
    for (let y = H / 2 - 4; y < H; y++) { const f = Math.min(1, (y - (H / 2 - 4)) / 8); for (let x = 0; x < W; x++) { const k = (y * W + x) * c; data[k] += (sr - data[k]) * f; data[k + 1] += (sg - data[k + 1]) * f; data[k + 2] += (sb - data[k + 2]) * f; } }
    t.needsUpdate = true;
  }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  scene.environmentIntensity = .8; hemi.intensity = .75; hemi.groundColor.set(0xa8835a); // warm light bounced off the sand
})).catch(() => {});
const sun = new THREE.DirectionalLight(0xffc68a, 3.0);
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
  uniforms: { t: { value: rt.texture }, px: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, hurt: { value: 0 } },
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D t;uniform vec2 px;uniform float time,hurt;varying vec2 vU;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 d=vU-.5;float r2=dot(d,d);
  vec2 ca=d*r2*.0035;
  vec3 c=vec3(texture2D(t,vU+ca).r,texture2D(t,vU).g,texture2D(t,vU-ca).b);
  vec3 nb=texture2D(t,vU+vec2(px.x,0.)).rgb+texture2D(t,vU-vec2(px.x,0.)).rgb+texture2D(t,vU+vec2(0.,px.y)).rgb+texture2D(t,vU-vec2(0.,px.y)).rgb;
  vec3 sh=clamp(c*4.-nb,-.25,.25)/(1.+c);c=max(c+sh*.12,0.);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  vec3 g=gl_FragColor.rgb;
  float l=dot(g,vec3(.299,.587,.114));
  g=mix(vec3(l),g,.9);
  g=(g-.5)*1.07+.5;
  g*=vec3(1.03,1.0,.95);
  g+=vec3(.012,.008,0.)*(1.-l);
  g*=1.-smoothstep(.15,.8,r2*1.6)*.3;
  g=mix(g,vec3(.55,0.,0.),hurt*smoothstep(.05,.5,r2*2.)*.6);
  g+=(hash(vU*1000.+fract(time)*61.)-.5)*.016;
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
  fragmentShader: 'uniform vec3 top,hor,sun;uniform sampler2D map;varying vec3 vP;void main(){vec3 d=normalize(vP);float h=max(d.y,0.);vec2 uv=vec2(atan(d.z,d.x)*.1591549+.5,asin(h)*.6366198);vec3 ph=texture2D(map,uv).rgb;ph=mix(ph,hor*1.05,.3);vec3 c=mix(hor,ph,smoothstep(.0,.35,h));float s=max(dot(d,normalize(sun)),0.);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
}));
sky.renderOrder = -1;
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
// ---- Yemeni tower houses (Haraz / Sana'a style) ----
const STY = [
  { st: [92, 74, 58], up: [124, 96, 70], mor: '#463526' },   // Haraz brown stone
  { st: [74, 71, 68], up: [94, 88, 82], mor: '#35312d' },    // dark basalt
  { st: [104, 80, 58], up: [146, 100, 66], mor: '#563823' }, // fired-brick upper floors
  { st: [120, 108, 92], up: [214, 206, 190], mor: '#cbbfa9' }, // lime-plastered (Taiz)
  { st: [112, 96, 78], up: [206, 172, 120], mor: '#c09a64' },  // ochre-painted (Taiz)
];
function stoneFill(g, w, h, base, bh, mor) {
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
  return canvasTexHi(256, 256, (g, w, h) => {
    stoneFill(g, w, h, s.up, 6.5, s.mor);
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
        g.fillStyle = '#5b3a22'; g.fillRect(cx - 24, top, 48, 46);
        g.fillStyle = '#2a1a10'; g.fillRect(cx - 1.5, top, 3, 46);
        for (let k = 1; k < 4; k++) g.fillRect(cx - 24, top + k * 11.5, 48, 1.5);
        qamariya(g, cx, top - 8, 23, seed + b + f);
        g.fillStyle = '#efe9de';
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(cx + k * 11, top - 40, 2.2, 0, 7); g.fill(); }
      }
    }
  });
}
function floorTex(s) {
  return canvasTexHi(256, 128, (g, w, h) => {
    stoneFill(g, w, h, s.st, 10.5, s.mor);
    for (const cx of [64, 192]) { g.fillStyle = '#e8e1d4'; g.fillRect(cx - 9, 34, 18, 30); g.fillStyle = '#140d08'; g.fillRect(cx - 4, 38, 8, 22); }
  });
}
const doorTex = canvasTexHi(64, 128, (g) => {
  g.fillStyle = '#efe9de'; g.fillRect(0, 0, 64, 128); g.beginPath(); g.arc(32, 34, 30, PI, 0); g.fill();
  g.fillStyle = '#4b2d18'; g.fillRect(8, 36, 48, 92); g.beginPath(); g.arc(32, 36, 24, PI, 0); g.fill();
  g.fillStyle = '#2f1c0f'; for (let x = 8; x < 56; x += 8) g.fillRect(x, 36, 1.5, 92);
  g.fillStyle = '#b89a5a'; for (let y = 50; y < 128; y += 18) for (let x = 13; x < 56; x += 12) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
});
const relief = (t, r = .93) => new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: r });
const upperMats = STY.map((s, i) => relief(upperTex(s, i)));
const groundMats = STY.map(s => relief(floorTex(s), .97));
const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: .8 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xece5d8, roughness: .9 });
const roofMat = new THREE.MeshStandardMaterial({ color: 0xbfae94, roughness: .97 });
const soft = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

// ================= TERRAIN =================
let N, SIZE, H;
const HS = 0.135, PLAY = 300;
const castle = new THREE.Vector3();
let seaY = -1e9;
let village = new THREE.Vector3(), startPos = new THREE.Vector3(), roadA = new THREE.Vector2(), roadB = new THREE.Vector2();
function hRaw(x, z) {
  const u = clamp((x / SIZE + .5) * (N - 1), 0, N - 1.001), v = clamp((z / SIZE + .5) * (N - 1), 0, N - 1.001);
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j;
  const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
  return lerp(lerp(a, b, fu), lerp(c, d, fu), fv);
}
const hAt = hRaw;
const gx = i => (i / (N - 1) - .5) * SIZE;
function segDist(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.y - a.y, l = dx * dx + dz * dz;
  const t = clamp(((px - a.x) * dx + (pz - a.y) * dz) / l, 0, 1);
  return [Math.hypot(px - (a.x + dx * t), pz - (a.y + dz * t)), t];
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

function prepareTerrain(data) {
  N = data.n; SIZE = 1280;
  H = new Float32Array(data.h.map(v => v * (LV.hs || HS)));
  // smooth
  for (let p = 0; p < 2; p++) {
    const o = H.slice();
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += o[(j + b) * N + i + a];
      H[j * N + i] = s / 9;
    }
  }
  if (LV.sea) seaY = (data.sea || 0) * (LV.hs || HS);
  const wet = (x, z, m) => hAt(x, z) < seaY + m;
  if (LV.dunes) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // procedural barchan dunes on the flat desert
    const x = gx(i), z = gx(j), w = vnoise(x * .008 + 7, z * .008), r = Math.abs(Math.sin(x * .03 + z * .011 + vnoise(x * .012, z * .012) * 5));
    H[j * N + i] += LV.dunes * Math.pow(r, 2.5) * (.35 + w);
  }
  // find flattest spot near center for the village
  let best = 1e9;
  const SR = LV.wallR ? 56 : LV.coast ? 200 : 130;
  for (let z = -SR; z <= SR; z += 8) for (let x = -SR; x <= SR; x += 8) {
    if (Math.abs(x) > PLAY - LV.flatR - 20 || Math.abs(z) > PLAY - LV.flatR - 20) continue;
    const c = hAt(x, z); let s = 0;
    if (LV.sea) { // keep the town on dry land, and (for a harbour town) with the sea in sight
      if (wet(x, z, .8)) continue;
      for (let k = 0; k < 8; k++) if (wet(x + Math.cos(k * .785) * LV.flatR * .8, z + Math.sin(k * .785) * LV.flatR * .8, .6)) s += 400;
      if (LV.coast) { let cd = 1e9; for (let k = 0; k < 24; k++) for (let r = 20; r < LV.coast && r < cd; r += 8) if (wet(x + Math.cos(k * .2618) * r, z + Math.sin(k * .2618) * r, 0)) cd = r; if (cd > LV.coast) s += 3000; }
    }
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2; for (const r of [14, 30]) { const d = hAt(x + Math.cos(a) * r, z + Math.sin(a) * r) - c; s += d * d; } }
    if (s < best) { best = s; village.set(x, LV.sea ? Math.max(c, seaY + 1.8) : c, z); }
  }
  if (LV.at) village.set(LV.at[0], hAt(LV.at[0], LV.at[1]), LV.at[1]); // the town stands where the real one does
  // start point: direction with gentlest path
  let bc = 1e9, bdir = 0;
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * PI * 2, ex = village.x + Math.cos(a) * LV.road, ez = village.z + Math.sin(a) * LV.road;
    if (Math.abs(ex) > PLAY - 20 || Math.abs(ez) > PLAY - 20) continue;
    let m = 0, prev = hAt(village.x, village.z);
    for (let s = 1; s <= 17; s++) { const h = hAt(village.x + Math.cos(a) * s * 10, village.z + Math.sin(a) * s * 10); m = Math.max(m, Math.abs(h - prev)); prev = h; if (h < seaY + 1.5) m = 1e6; }
    if (hAt(ex, ez) < seaY + 2) continue;
    if (m < bc) { bc = m; bdir = a; }
  }
  roadA.set(village.x + Math.cos(bdir) * (LV.road + 10), village.z + Math.sin(bdir) * (LV.road + 10));
  roadB.set(village.x, village.z);
  setupStreet();
  const ha = hAt(roadA.x, roadA.y), hb = village.y;
  // flatten village + road
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = gx(i), z = gx(j), k = j * N + i;
    const d = Math.hypot(x - village.x, z - village.z);
    const w = clamp((LV.flatR - d) / 26, 0, 1);
    H[k] = lerp(H[k], village.y, w * w * (3 - 2 * w));
    const [rd, t] = segDist(x, z, roadA, roadB);
    const mk = street.on && t * street.L > street.s0 - 14 && t * street.L < street.s1 + 14;
    const rw = mk ? clamp((21 - rd) / 8, 0, 1) : clamp((11 - rd) / 6, 0, 1);
    if (rw > 0) H[k] = lerp(H[k], lerp(ha, hb, t), rw * rw * (3 - 2 * rw) * (mk ? 1 : .85));
  }
  if (LV.mound) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { // the old town sits on its own tell
    const d = Math.hypot(gx(i) - village.x, gx(j) - village.z), w = clamp((LV.flatR + 8 - d) / 30, 0, 1);
    H[j * N + i] += LV.mound * w * w * (3 - 2 * w);
  }
  village.y = hAt(village.x, village.z);
  if (LV.jag) { // Aden: raise the crater walls into the sharp, gullied volcanic ridges of Jabal Shamsan
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, e = H[k] - village.y, x = gx(i), z = gx(j);
      if (e <= 3 || Math.hypot(x - village.x, z - village.z) < LV.flatR + 10) continue;
      const w = clamp((e - 3) / 14, 0, 1), rid = 1 - Math.abs(vnoise(x * .018 + 3, z * .018) * 2 - 1), gul = vnoise(x * .07, z * .07);
      H[k] += w * (e * LV.jag * (.55 + rid * .8) + (gul - .5) * 14 * w);
    }
  }
  if (LV.sites) { // Arsh Bilqis and Mahram Bilqis out in the desert
    const ra = Math.atan2(roadA.y - village.z, roadA.x - village.x);
    for (const off of [2.1, -2.0]) {
      let x = 0, z = 0;
      for (const r of [150, 130, 110, 95]) { x = village.x + Math.cos(ra + off) * r; z = village.z + Math.sin(ra + off) * r; if (Math.abs(x) < PLAY - 50 && Math.abs(z) < PLAY - 50) break; }
      x = clamp(x, -PLAY + 50, PLAY - 50); z = clamp(z, -PLAY + 50, PLAY - 50);
      const y = hAt(x, z);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(gx(i) - x, gx(j) - z), w = clamp((52 - d) / 22, 0, 1); if (w > 0) H[j * N + i] = lerp(H[j * N + i], y, w * w * (3 - 2 * w)); }
      sites.push(new THREE.Vector3(x, hAt(x, z), z));
    }
  }
  if (LV.castle) { // Al-Qahira castle: the highest knoll near the city, away from the road
    let bh = -1e9;
    for (const r of [96, 112, 128]) for (let k = 0; k < 36; k++) {
      const a = k / 36 * PI * 2, x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
      if (Math.abs(x) > PLAY - 30 || Math.abs(z) > PLAY - 30 || segDist(x, z, roadA, roadB)[0] < 45) continue;
      const h = hAt(x, z); if (h > bh) { bh = h; castle.set(x, h, z); }
    }
    castle.y = Math.max(castle.y, village.y + 18); // the castle sits on its own knoll above the old city
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = gx(i), z = gx(j), k = j * N + i, d = Math.hypot(x - castle.x, z - castle.z);
      const w = clamp((58 - d) / 36, 0, 1); if (w > 0) H[k] = Math.max(H[k], lerp(H[k], castle.y, w * w * (3 - 2 * w)));
    }
    castle.y = hAt(castle.x, castle.z);
  }
  startPos.set(roadA.x, hAt(roadA.x, roadA.y), roadA.y);
}

const solids = []; // AABBs {x0,x1,z0,z1,y0,y1}
function buildTerrain() {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1);
  geo.rotateX(-PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, hAt(pos.getX(k), pos.getZ(k)));
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, col = new Float32Array(pos.count * 3), c = new THREE.Color(), t = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), ny = nor.getY(k);
    const n = vnoise(x * .05, z * .05), n2 = vnoise(x * .2, z * .2);
    const slope = 1 - ny;
    c.setRGB(.66 + n * .08, .52 + n * .06, .36 + n * .04, THREE.SRGBColorSpace); // dry soil
    const band = (y / 1.6) % 1;
    const dc = Math.hypot(x - village.x, z - village.z);
    if (LV.wallR && dc < LV.wallR + 4) { t.setRGB(.6 + n2 * .06, .53 + n2 * .05, .44 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, .85); } // packed earth / paving inside the walls
    else if (LV.wallR && slope < .12 && n > .55) { t.setRGB(.5, .5, .3, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .55) * 4, 0, .7)); } // fields of the Sana'a basin
    if (LV.terr && slope < .22 && n > .38) { // Haraz terraces
      t.setRGB(band < .55 ? .46 : .56, band < .55 ? .5 : .54, band < .55 ? .26 : .32, THREE.SRGBColorSpace);
      c.lerp(t, clamp((n - .38) * 3, 0, .85));
    }
    if (slope > .2) { t.setRGB(.5 + n2 * .1, .43 + n2 * .08, .36 + n2 * .06, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .2) * 3.5, 0, 1)); }
    if (LV.pal === 'aden' && y > village.y + 9 && dc > LV.flatR + 6) { t.setRGB(.27 + n2 * .1, .21 + n2 * .07, .18 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((y - village.y - 9) / 10, 0, .9)); }
    if (LV.id === 'taiz' && slope > .06 && dc > LV.flatR) { t.setRGB(.36 + n2 * .1, .42 + n2 * .1, .26 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .06) * 3, 0, .6) * clamp(n * 1.6, 0, 1)); }
    if (LV.pal === 'aden') { if (slope > .07) { t.setRGB(.3 + n2 * .08, .26 + n2 * .06, .24 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .07) * 4, 0, .92)); } } // dark volcanic rock of the crater
    if (LV.pal === 'shibam') {
      if (slope > .25) { t.setRGB(.62 + n2 * .08, .46 + n2 * .06, .33, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .25) * 2.5, 0, .9)); }
      else if (y < village.y + 4 && n > .5 && dc > 92) { t.setRGB(.36, .44, .22, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .5) * 4, 0, .75)); } // irrigated fields of the wadi
    }
    if (LV.pal === 'marib') { t.setRGB(.86 + n2 * .05, .72 + n2 * .05, .5 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, dc < LV.flatR + 6 ? .35 : .8); }
    if (LV.pal === 'jawf') { t.setRGB(.82 + n2 * .05, .7 + n2 * .05, .52 + n2 * .04, THREE.SRGBColorSpace); c.lerp(t, dc < LV.flatR + 6 ? .3 : .65); }
    if (LV.pal === 'anan' && slope > .12) { t.setRGB(.42 + n2 * .08, .37 + n2 * .06, .32 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .12) * 3, 0, .85)); }
    if (LV.pal === 'socotra') { t.setRGB(.6 + n2 * .06, .58 + n2 * .05, .52 + n2 * .05, THREE.SRGBColorSpace); c.lerp(t, .6);
      if (slope > .08) { t.setRGB(.74 + n2 * .1, .73 + n2 * .1, .7 + n2 * .08, THREE.SRGBColorSpace); c.lerp(t, clamp((slope - .08) * 4, 0, .85)); } // grey-white limestone
      if (y > seaY + 5 && vnoise(x * .025 + 4, z * .025) > .38) { t.setRGB(.46 + n2 * .1, .5 + n2 * .1, .34, THREE.SRGBColorSpace); c.lerp(t, .35); }
      if (n > .55 && slope < .3) { t.setRGB(.42, .5, .3, THREE.SRGBColorSpace); c.lerp(t, clamp((n - .55) * 3, 0, .6)); } }
    if (LV.sea && y < seaY + 2.2) { if (LV.pal === 'socotra') t.setRGB(.97, .95, .9, THREE.SRGBColorSpace); else t.setRGB(.9, .84, .7, THREE.SRGBColorSpace); c.lerp(t, clamp((seaY + 2.2 - y) / 1.2, 0, .95)); } // beach
    if (LV.sea && y < seaY) { const dp = clamp((seaY - y) / 7, 0, 1); t.setRGB(lerp(.55, .05, dp), lerp(.92, .35, dp), lerp(.86, .55, dp), THREE.SRGBColorSpace); c.lerp(t, .9); } // turquoise shallows over white sand, deep blue further out
    const [rd] = segDist(x, z, roadA, roadB);
    if (rd < 4.5) { if (LV.wallR) t.setRGB(.5, .48, .45, THREE.SRGBColorSpace); else t.setRGB(.74, .62, .47, THREE.SRGBColorSpace); c.lerp(t, clamp((4.5 - rd) / 2, 0, .9)); }
    col.set([c.r, c.g, c.b], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundTex, normalMap: groundNor, normalScale: new THREE.Vector2(.9, .9), roughness: .97 }));
  m.receiveShadow = true;
  scene.add(m);
  if (LV.sea) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: LV.pal === "aden" ? 0x2aa7bd : 0x27c0cf, emissive: 0x0b5a6a, emissiveIntensity: .55, roughness: .22, metalness: 0, transparent: true, opacity: .72, depthWrite: false }));
    w.rotation.x = -PI / 2; w.position.y = seaY; w.receiveShadow = true; scene.add(w);
  }
}

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  (parent || scene).add(m); return m;
}
function addSolid(x, z, hw, hd, y0, y1) { const s = { x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0, y1 }; solids.push(s); return s; }

const houses = [], crenels = [];
function texBox(w, h, d, side, top, x, y, z, tw, th, parent) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  for (const f of [0, 1, 4, 5]) { const span = (f < 2 ? d : w) / tw; for (let v = 0; v < 4; v++) { const k = f * 4 + v; uv.setXY(k, uv.getX(k) * span, uv.getY(k) * h / th); } }
  const m = new THREE.Mesh(geo, [side, side, top, top, side, side]);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m;
}
// white parapet band + stepped merlons (shurrafat) along the roof edge
function crown(x, z, w, d, y) {
  box(w + .24, .28, d + .24, whiteMat, x, y + .14, z);
  const n = (L, f) => { const c = Math.max(2, Math.round(L / .85)); for (let i = 0; i <= c; i++) f(-L / 2 + L * i / c, i === 0 || i === c); };
  n(w, (o, corner) => { for (const sz of [-1, 1]) crenels.push([x + o, y + .28, z + sz * d / 2, 0, corner]); });
  n(d, (o, corner) => { if (!corner) for (const sx of [-1, 1]) crenels.push([x + sx * w / 2, y + .28, z + o, 1, false]); });
}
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
    return { u, u2: u, g: fmat(arcadeTex({ base: [r - 14, gg - 14, b - 14], arch: true, trim: '#f3eee4' })), sb: 0, maf: 0, crown: false, pm: mat(hex([r - 8, gg - 8, b - 8])), par: 1, col: base, fh: 3.4, gh: 4.4 };
  });
  // Shibam: sun-dried mud brick, lime-washed upper storeys
  const mudU = fmat(facadeTex({ base: [150, 112, 76], streak: true, win: 'small', cols: 3, ww: 14, wh: 20, wy: 52 }));
  const mudW = fmat(facadeTex({ base: [234, 228, 214], streak: true, win: 'small', cols: 3, ww: 14, wh: 20, wy: 52 }));
  RS.shibam = { g: fmat(arcadeTex({ base: [140, 104, 70], streak: true })), u: mudU, u2: mudW, topN: 2, sb: 0, maf: 0, crown: false, pm: mat(0xebe6da), par: .8, col: [150, 112, 76], fh: 3.0 };
  const limeW = fmat(facadeTex({ base: [246, 244, 238], win: 'small', cols: 3, ww: 13, wh: 19, wy: 52, trim: '#ffffff' }));
  const whiteRoof = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: .9 });
  RS.shibam.u2 = limeW; RS.shibam.rm = whiteRoof; RS.shibam.topN = 2; RS.shibam.pm = mat(0xf6f4ee);
  RS.shibamB = { ...RS.shibam, topN: 1 };
  RS.shibamT = { ...RS.shibam, topN: 3 };
  RS.shibamW = { ...RS.shibam, g: fmat(arcadeTex({ base: [232, 228, 218] })), u: limeW, u2: limeW, topN: 0, col: [240, 236, 228] };
  RS.shibamM = { ...RS.shibam, u2: mudU, rm: roofMat, topN: 0, pm: mat(0x9a7450) };
  // Marib: mud houses of the old town
  const mu = fmat(facadeTex({ base: [168, 128, 88], streak: true, win: 'small', cols: 2, ww: 16, wh: 20, wy: 50, trim: '#ddd2bd' }));
  RS.mud = { g: fmat(arcadeTex({ base: [160, 120, 82], streak: true })), u: mu, u2: mu, sb: 0, maf: 0, crown: false, pm: mat(0xa8805a), par: .7, col: [168, 128, 88] };
  RS.sand = fmat(facadeTex({ stone: true, base: [204, 176, 132], mor: '#a88a5e', bh: 16, win: 'none' }));
  // Socotra: rough limestone and lime-washed houses
  const socS = fmat(facadeTex({ stone: true, base: [178, 170, 152], mor: '#d8d0bf', bh: 13, win: 'small', cols: 2, ww: 18, wh: 22, wy: 50, trim: '#ece6da' }));
  const socW = fmat(facadeTex({ base: [236, 233, 225], win: 'small', cols: 2, ww: 18, wh: 22, wy: 50, trim: '#6b8a9a' }));
  RS.soco = [
    { g: fmat(arcadeTex({ stone: true, base: [170, 162, 146], mor: '#d4ccba' })), u: socS, u2: socS, sb: 0, maf: 0, crown: false, pm: mat(0xb2aa98), par: .6, col: [178, 170, 152] },
    { g: fmat(arcadeTex({ base: [230, 226, 216] })), u: socW, u2: socW, sb: 0, maf: 0, crown: false, pm: mat(0xe8e4da), par: .6, col: [236, 233, 225] },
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
  scene.add(dm);
  for (let i = c0; i < scene.children.length; i++) scene.children[i].userData.hid = houses.length;
  const h = { x, z, w, d, top, top0: top, y0, spot: [x - (maf ? tw / 4 : 0), z - (maf ? td / 4 : 0)], solid: addSolid(x, z, w / 2, d / 2, y0, top), cr: [k0, crenels.length], parts: [], col: S.col };
  houses.push(h);
  return h;
}
let crenIM = null;
const _cq = new THREE.Quaternion(), _cs = new THREE.Vector3(), _cp = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _cm = new THREE.Matrix4(), _ce = new THREE.Euler();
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
  for (const m of npcs) if (m.alive && m.roof && Math.abs(m.pos.x - h.x) < h.w / 2 + .6 && Math.abs(m.pos.z - h.z) < h.d / 2 + .6 && m.pos.y > h.top + .3) { m.pos.y = h.top; if (!quiet) hurtNpc(m, full ? 999 : 140, true, false, m.pos); }
  if (quiet) return;
  if (!player.vehicle && Math.abs(player.pos.x - h.x) < h.w / 2 + .4 && Math.abs(player.pos.z - h.z) < h.d / 2 + .4 && player.pos.y > h.top + .3) { player.vel.y = 0; hurtPlayer(35); }
  for (let i = 0; i < 26; i++) puff(new THREE.Vector3(h.x + rnd(-1, 1) * h.w * .6, lerp(h.y0, h.top0, Math.random()), h.z + rnd(-1, 1) * h.d * .6), { color: i % 3 ? 0x9a8a76 : 0x6e6254, size: rnd(4, 8), life: rnd(3, 6), grow: 1.8, op: .8, vel: new THREE.Vector3(rnd(-1.5, 1.5), rnd(.5, 3), rnd(-1.5, 1.5)) });
  const dist = camera.position.distanceTo(_v.set(h.x, h.y0, h.z));
  sfx('rumble', dist, 1.5);
  shake = Math.max(shake, clamp(1 - dist / 200, .15, .7));
  feed(full ? 'انهار المبنى بالكامل بعد الغارة' : 'انهار جزء من المبنى بعد الغارة');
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
  const wood = mat(0x6b4a2e), dk = mat(0x3a2818), white = mat(0xe9e4d8), blue = mat(0x2f5f8a);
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
  const J = jawfStyles().jawf;
  for (let i = 0, n = 0; i < 4000 && n < 70; i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR + 4, 200), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12) continue;
    const y = hAt(x, z), sl = Math.abs(hAt(x + 5, z) - hAt(x - 5, z)) + Math.abs(hAt(x, z + 5) - hAt(x, z - 5));
    if (y < seaY + 1.5 || sl > 2.2 || y > village.y + 14 || segDist(x, z, roadA, roadB)[0] < 10 || inStreet(x, z, 4)) continue;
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
    const fl = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat(0x4f6f6a)); fl.rotation.x = -PI / 2; fl.position.set(x, y - .2, z); scene.add(fl);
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
  const wh = 7.5, segs = [], lime = { crown: false, pm: mat(0xebe6da), par: .7 };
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
  const cloth = mat(0x2b2521);
  for (const s of [-1, 1]) { const b = box(6, .08, 2.4, cloth, 0, 1.25, s * 1.05, g); b.rotation.x = s * .55; }
  for (const px of [-2.8, 0, 2.8]) box(.08, 2.2, .08, mat(0x6b4a2c), px, 1.1, 0, g);
  addSolid(x, z, 3, 3, g.position.y, g.position.y + 1.4);
}
function buildMarib() {
  const S = regionStyles(), cx = village.x, cz = village.z, sand = S.sand;
  for (let i = 0, n = 0; i < 1200 && n < 30; i++) {
    const a = rnd(0, PI * 2), r = rnd(10, LV.flatR - 10), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6.5, 8.5), d = rnd(6.5, 8.5);
    if (segDist(x, z, roadA, roadB)[0] < 8 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.8 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.8)) continue;
    const modern = Math.random() < .8, J = jawfStyles().jawf;
    const h = modern ? buildHouse(x, z, w + 3, d + 3, 3 + (Math.random() * 5 | 0), J[(Math.random() * J.length) | 0]) : buildHouse(x, z, w, d, 3 + (Math.random() * 2 | 0), S.mud);
    h.ruin = Math.random() < .14 ? 1 : 0; n++;
  }
  // Freedom square: a garden with palms and hedges around a very tall flag pole
  { const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
    const fx = cx + u.x * 14 + pp.x * 19, fz = cz + u.y * 14 + pp.y * 19, fy = hAt(fx, fz), ang = Math.atan2(u.x, u.y);
    rotBox(22, .5, 16, mat(0x5e8a3a), fx, fy, fz, ang);
    for (const [ox, oz, w, d] of [[0, 8, 22, .8], [0, -8, 22, .8], [11, 0, .8, 16], [-11, 0, .8, 16]]) { const q = new THREE.Vector2(ox, oz).rotateAround(new THREE.Vector2(), ang); rotBox(w, 1, d, mat(0x3f6e2c), fx + q.y, fy + .6, fz + q.x, ang); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; palm(fx + Math.cos(a) * 6.5, fz + Math.sin(a) * 5, rnd(5, 7)); }
    flagPole(fx, fz, 30);
    addSolid(fx, fz, 1, 1, fy, fy + 30); }
  // Marib's dual carriageway is lined with palms
  if (street.on) for (let s2 = street.s0; s2 < street.s1; s2 += 11) for (const sd of [-1, 1]) { const Q = streetPt(s2 + (sd > 0 ? 5 : 0), sd * 5.5); palm(Q.x, Q.y, rnd(4.5, 6.5)); }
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
    for (let k = 0; k < 7; k++) { const a = rnd(0, PI * 2), r = rnd(52, 85); fieldPatch(st.x + Math.cos(a) * r, st.z + Math.sin(a) * r, rnd(18, 34), rnd(14, 26), rnd(0, PI), k % 3 ? 0 : 1); }
    for (let k = 0; k < 22; k++) { const a = rnd(0, PI * 2), r = rnd(34, 90), x = st.x + Math.cos(a) * r, z = st.z + Math.sin(a) * r; if (Math.abs(x) < PLAY - 10 && Math.abs(z) < PLAY - 10 && segDist(x, z, roadA, roadB)[0] > 9) palm(x, z, rnd(5, 9)); }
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
  for (let gz = -R; gz <= R; gz += sp) for (let gx2 = -R; gx2 <= R; gx2 += sp) {
    const x = cx + gx2 + rnd(-2, 2), z = cz + gz + rnd(-2, 2), r = Math.hypot(x - cx, z - cz);
    if (r > R || r < 12 || Math.random() < .22 || segDist(x, z, roadA, roadB)[0] < 8 || hAt(x, z) < seaY + 1.2) continue;
    if (Math.abs(x - ax) < 12 && Math.abs(z - az) < 11) continue;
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
  wavers.length = 0;
  const before = new Set(scene.children);
  if (LV.id === 'sanaa') buildSanaa();
  if (LV.id === 'taiz') buildTaiz();
  if (LV.id === 'aden') buildAden();
  if (LV.id === 'shibam') buildShibam();
  if (LV.id === 'marib') buildMarib();
  if (LV.id === 'socotra') buildSocotra();
  if (LV.id === 'hazm') buildHazm();
  if (LV.id === 'anan') buildAnan();
  if (LV.id === 'ghula') buildGhula();
  buildStreet();
  if (LV.id === 'haraz') buildHaraz();
  // low stone walls + sandbags
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a7155, roughness: 1 });
  const bag = new THREE.MeshStandardMaterial({ color: 0xb59a6e, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = rnd(0, PI * 2), r = rnd(46, 70) + (LV.rect ? 30 : 0), x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (segDist(x, z, roadA, roadB)[0] < 8 || inStreet(x, z)) continue;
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
    if (segDist(x, z, roadA, roadB)[0] < 9 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < o.w / 2 + 6 && Math.abs(o.z - z) < o.d / 2 + 6)) continue;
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
  const cat = arrs => { let L = 0; for (const x of arrs) L += x.length; const o = new Float32Array(L); let k = 0; for (const x of arrs) { o.set(x, k); k += x.length; } return o; };
  for (const [mt, b] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(cat(b.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(cat(b.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(cat(b.u), 2));
    g.computeBoundingSphere();
    for (const [hid, s, c] of b.parts) houses[hid].parts.push({ geo: g, s, c });
    const m = new THREE.Mesh(g, mt); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
}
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
  const CC = jawfStyles().color;
  for (let i = 0, n = 0; i < 5000 && n < 150; i++) {
    const a = rnd(0, PI * 2), r = rnd(R + 12, 260), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 12 || Math.abs(z) > PLAY - 12 || segDist(x, z, roadA, roadB)[0] < 12 || Math.hypot(x - castle.x, z - castle.z) < 32) continue;
    const sl = Math.abs(hAt(x + 4, z) - hAt(x - 4, z)) + Math.abs(hAt(x, z + 4) - hAt(x, z - 4));
    if (sl > 6 || inStreet(x, z, 4) || houses.some(o => Math.hypot(o.x - x, o.z - z) < 10.5)) continue;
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
  const wood = mat(0x6b4a2c), cloth = mat([0xb8452e, 0x2f6aa3, 0xd9a032, 0x497a3a, 0xe8e0cf][Math.random() * 5 | 0]);
  for (const [px, pz] of [[-1.3, -.9], [1.3, -.9], [-1.3, .9], [1.3, .9]]) box(.1, 2.5, .1, wood, px, 1.25, pz, g);
  const aw = box(3, .06, 2.3, cloth, 0, 2.5, -.1, g); aw.rotation.x = .12;
  box(2.6, .9, .9, wood, 0, .45, .5, g);
  for (let i = 0; i < 4; i++) box(.45, .45, .45, mat([0xc9a46a, 0x8a5a2b, 0xd8c7a0][i % 3]), -1 + i * .65, 1.12, .5, g);
  addSolid(x, z, 1.4, 1.4, g.position.y, g.position.y + .95);
}
// ---- real street network from OpenStreetMap (© OpenStreetMap contributors, ODbL), baked to game units around the town centre ----
let OSM = null, osmSeg = null;
function osmSegments() {
  if (osmSeg || !OSM) return osmSeg || [];
  osmSeg = [];
  for (const r of OSM.roads) { const h = Math.max(1.7, r.w * .55); for (let i = 1; i < r.p.length; i++) osmSeg.push([village.x + r.p[i - 1][0], village.z + r.p[i - 1][1], village.x + r.p[i][0], village.z + r.p[i][1], h, r]); }
  return osmSeg;
}
function osmClear(x, z) { // distance from (x,z) to the edge of the nearest real street (negative = on the street)
  let best = 1e9;
  for (const [ax, az, bx, bz, h] of osmSegments()) {
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - h; if (d < best) best = d;
  }
  return best;
}
function osmStreets(maxR) { // cobbled ribbons along the real streets, draped over the ground
  const P = [], N = [], U = [], cx = village.x, cz = village.z;
  for (const [ax, az, bx, bz, h] of osmSegments()) {
    if (Math.hypot(ax - cx, az - cz) > maxR && Math.hypot(bx - cx, bz - cz) > maxR) continue;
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
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paveYellow, color: 0xb2a38c, roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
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
  pavedDisc(cx, cz, R - 2);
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
}

const trees = [];
let trunkIM, crownIM;
const TREES = {
  acacia: { th: 2.4, tr: 1, ch: 2.6, cs: [2.6, 1.1], cr: 2.1, h: [.17, .24], s: [.3, .45], l: [.2, .28] },
  palm: { th: 6.8, tr: .9, ch: 6.9, cs: [1, 1], cr: 2.6, h: [.2, .26], s: [.4, .55], l: [.3, .38] },
  dragon: { th: 3.4, tr: 2.2, ch: 3.7, cs: [3.3, 1.5], cr: 2.9, h: [.22, .3], s: [.25, .4], l: [.15, .21] },
};
const TT = TREES[LV.tree || 'acacia'];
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
  return new THREE.IcosahedronGeometry(1, 1);
}
const BURNT = new THREE.Color(0x15110d), _col = new THREE.Color();
function buildNature() {
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: LV.pal === 'socotra' ? 0xcac6bc : 0x8c7a66, roughness: 1, flatShading: true }), 420);
  const TN = LV.treeN || 170;
  trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(LV.tree === 'palm' ? .16 : .12, LV.tree === 'palm' ? .24 : .2, 1, 6), new THREE.MeshStandardMaterial({ color: LV.tree === 'palm' ? 0x6b5640 : LV.tree === 'dragon' ? 0x8f8578 : 0x4e3a28, roughness: 1 }), TN);
  crownIM = new THREE.InstancedMesh(crownGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, side: LV.tree ? THREE.DoubleSide : THREE.FrontSide }), TN);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let ri = 0;
  const clear = (x, z) => Math.hypot(x - village.x, z - village.z) > (LV.clearR || (LV.wallR ? LV.wallR + 9 : 50)) && hAt(x, z) > seaY + .8 && (!LV.treeLow || hAt(x, z) < village.y + LV.treeLow) && (!LV.grove || vnoise(x * .03 + 9, z * .03) > .42) && (!LV.forest || (hAt(x, z) > seaY + 5 && vnoise(x * .025 + 4, z * .025) > .38)) && segDist(x, z, roadA, roadB)[0] > 7 && !inStreet(x, z, 4) && !houses.some(o => Math.abs(o.x - x) < o.w / 2 + 2 && Math.abs(o.z - z) < o.d / 2 + 2);
  for (const [gx3, gz3] of gardens) for (let k = 0; k < 2 && trees.length < Math.min(60, TN); k++) {
    const x = gx3 + rnd(-3, 3), z = gz3 + rnd(-3, 3), y = hAt(x, z);
    const t = { x, y, z, k: rnd(.9, 1.3), i: trees.length, burn: 0, burnt: false, heat: 0, char: 0, tint: new THREE.Color().setHSL(rnd(.2, .28), rnd(.35, .5), rnd(.22, .3)) };
    trees.push(t); setTree(t);
  }
  for (let i = 0; i < (LV.forest ? 40000 : 9000) && (ri < 420 || trees.length < TN); i++) {
    const ext = LV.forest && trees.length > 200 ? 330 : 420, x = rnd(-ext, ext), z = rnd(-ext, ext);
    if (!clear(x, z)) continue;
    const y = hAt(x, z), sl = Math.abs(hAt(x + 2, z) - hAt(x - 2, z)) + Math.abs(hAt(x, z + 2) - hAt(x, z - 2));
    if (ri < 420 && (sl > 1.2 || Math.random() < .25)) {
      const k = rnd(.4, Math.random() < .1 ? 3.2 : 1.4);
      e.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); q.setFromEuler(e); s.set(k * rnd(.8, 1.6), k * rnd(.5, 1), k); p.set(x, y + k * .2, z);
      m4.compose(p, q, s); rocks.setMatrixAt(ri++, m4);
    } else if (trees.length < TN && sl < 1.4) {
      const t = { x, y, z, k: rnd(.8, 1.4), i: trees.length, burn: 0, burnt: false, heat: 0, char: 0, tint: new THREE.Color().setHSL(rnd(...TT.h), rnd(...TT.s), rnd(...TT.l)) };
      trees.push(t); setTree(t);
    }
  }
  rocks.count = ri; trunkIM.count = crownIM.count = trees.length;
  for (const m of [rocks, trunkIM, crownIM]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  // Haraz terraces: dry-stone retaining walls on the contours, crops just uphill of them
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x8a735a, roughness: 1, flatShading: true }), 1600);
  const crops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x4d6a2c, roughness: 1, flatShading: true }), 1400);
  const up = new THREE.Vector3(0, 1, 0);
  let wi = 0, ci = 0;
  for (const [gx3, gz3] of gardens) for (let c = 0; c < 9 && ci < 1398; c++) {
    const ux = gx3 + rnd(-4.5, 4.5), uz = gz3 + rnd(-4.5, 4.5), k = rnd(.35, .55);
    q.setFromAxisAngle(up, rnd(0, 3)); s.set(k, k * 1.3, k); p.set(ux, hAt(ux, uz) + k * .6, uz); m4.compose(p, q, s); crops.setMatrixAt(ci++, m4);
  }
  for (let i = 0; LV.terr && i < 60000 && wi < 1600; i++) {
    const a = rnd(0, PI * 2), r = rnd(58, 300), x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (Math.abs(x) > 340 || Math.abs(z) > 340 || segDist(x, z, roadA, roadB)[0] < 8 || inStreet(x, z, 4)) continue;
    if (vnoise(x * .018 + 5, z * .018) < .42) continue;
    const y = hAt(x, z), gxv = (hAt(x + 1, z) - hAt(x - 1, z)) / 2, gzv = (hAt(x, z + 1) - hAt(x, z - 1)) / 2, sl = Math.hypot(gxv, gzv);
    if (sl < .1 || sl > .75 || (y % 1.8) > .3) continue;
    q.setFromAxisAngle(up, Math.atan2(-gzv, gxv)); s.set(.6, 1.0, 3.4); p.set(x, y + .25, z);
    m4.compose(p, q, s); walls.setMatrixAt(wi++, m4);
    if (ci < 1398 && Math.random() < .6) for (let c = 0; c < 2; c++) {
      const ux = x - gxv / sl * rnd(.8, 1.6) + rnd(-1.2, 1.2), uz = z - gzv / sl * rnd(.8, 1.6) + rnd(-1.2, 1.2);
      q.setFromAxisAngle(up, rnd(0, 3)); const k = rnd(.35, .6); s.set(k, k * 1.2, k); p.set(ux, hAt(ux, uz) + k * .6, uz);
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
  const k = t.k, sh = 1 - t.char * .45;
  _tq.identity(); _ts.set(TT.tr * k, TT.th * k, TT.tr * k); _tp.set(t.x, t.y + TT.th * k / 2, t.z); _tm.compose(_tp, _tq, _ts); trunkIM.setMatrixAt(t.i, _tm);
  _tq.setFromAxisAngle(_up, t.x * 7.3 % 6.28); _ts.set(TT.cs[0] * k * sh, TT.cs[1] * k * sh, TT.cs[0] * k * sh); _tp.set(t.x, t.y + TT.ch * k, t.z); _tm.compose(_tp, _tq, _ts); crownIM.setMatrixAt(t.i, _tm);
  crownIM.setColorAt(t.i, _col.copy(t.tint).lerp(BURNT, t.char));
  trunkIM.instanceMatrix.needsUpdate = crownIM.instanceMatrix.needsUpdate = true;
  if (crownIM.instanceColor) crownIM.instanceColor.needsUpdate = true;
}
function igniteTree(t) { if (t.burnt || t.burn > 0) return; t.burn = 16; t.spread = false; }
function heatTree(t, dmg) { if (t.burnt || t.burn > 0) return; t.heat += dmg; if (t.heat > 150) igniteTree(t); }
const fireLight = new THREE.PointLight(0xff8a30, 0, 26, 2);
scene.add(fireLight);
function updateFires(dt) {
  let near = null, nd = 1e9;
  for (const t of trees) {
    if (t.burn <= 0) continue;
    t.burn -= dt;
    const k = t.k, cy = t.y + TT.ch * k, life = t.burn / 16;
    const inten = life > .8 ? (1 - life) * 5 : life > .2 ? 1 : life * 5;
    if (Math.random() < dt * 26 * inten) puff(new THREE.Vector3(t.x + rnd(-1.4, 1.4) * k, cy + rnd(-.9, .9) * k, t.z + rnd(-1.4, 1.4) * k), { color: Math.random() < .5 ? 0xff7a1e : 0xffc04a, size: rnd(1, 1.9) * k, life: rnd(.4, .8), grow: .6, add: true, vel: new THREE.Vector3(0, 2.6, 0) });
    if (Math.random() < dt * 7) puff(new THREE.Vector3(t.x, cy + 1.5 * k, t.z), { color: 0x2e2824, size: 2.4 * k, life: 4, grow: 2.6, op: .65, vel: new THREE.Vector3(rnd(-.6, .6), 3.4, rnd(-.6, .6)) });
    const c = Math.min(1, 1 - life + .15);
    if (c - t.char > .04) { t.char = c; setTree(t); }
    if (!t.spread && t.burn < 10) { t.spread = true; for (const o of trees) if (o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 9 && Math.random() < .5) igniteTree(o); }
    for (const n of npcs) if (n.alive && !n.downed && Math.hypot(n.pos.x - t.x, n.pos.z - t.z) < 2.4) hurtNpc(n, 20 * dt, false);
    if (player.alive && !player.vehicle && Math.hypot(player.pos.x - t.x, player.pos.z - t.z) < 2.4) hurtPlayer(14 * dt);
    const d = camera.position.distanceTo(_v.set(t.x, cy, t.z)); if (d < nd) { nd = d; near = t; }
    if (t.burn <= 0) { t.burnt = true; t.char = 1; setTree(t); }
  }
  if (near && nd < 60) { fireLight.position.set(near.x, near.y + TT.ch * near.k, near.z); fireLight.intensity = rnd(14, 22); } else fireLight.intensity = 0;
}

// ================= LINE OF SIGHT / RAYS =================
const _v = new THREE.Vector3();
function los(a, b) {
  const d = a.distanceTo(b), n = Math.ceil(d / 2);
  for (let i = 1; i < n; i++) {
    _v.lerpVectors(a, b, i / n);
    if (_v.y < hAt(_v.x, _v.z) + .15) return false;
    for (const s of solids) if (_v.x > s.x0 && _v.x < s.x1 && _v.z > s.z0 && _v.z < s.z1 && _v.y > s.y0 && _v.y < s.y1) return false;
  }
  return true;
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return Infinity; const t = -b - Math.sqrt(h); return t > 0 ? t : Infinity;
}
function rayBox(o, d, x0, x1, y0, y1, z0, z1) {
  let tmin = 0, tmax = Infinity;
  for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-8) { if (oo < a || oo > b) return Infinity; continue; }
    let t1 = (a - oo) / dd, t2 = (b - oo) / dd; if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return Infinity;
  }
  return tmin > 0 ? tmin : Infinity;
}
function rayTerrain(o, d, maxT) {
  let prev = 0;
  for (let t = 1; t <= maxT; t += 1.2) {
    const y = o.y + d.y * t;
    if (y < hAt(o.x + d.x * t, o.z + d.z * t)) {
      let a = prev, b = t;
      for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (o.y + d.y * m < hAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
      return b;
    }
    prev = t;
  }
  return Infinity;
}
const HITS = [[1.63, .15, 'head'], [1.28, .27], [.95, .25], [.5, .2]];
const _c = new THREE.Vector3();
// returns {t, kind, obj, head}
function castRay(o, d, maxT, shooterTeam) {
  let best = { t: Math.min(maxT, rayTerrain(o, d, maxT)), kind: 'ground' };
  for (const s of solids) { const t = rayBox(o, d, s.x0, s.x1, s.y0, s.y1, s.z0, s.z1); if (t < best.t) best = { t, kind: 'wall' }; }
  for (const n of npcs) {
    if (!n.alive || n.team === shooterTeam || n.downed) continue;
    if (Math.abs(n.pos.x - o.x) > maxT + 2 && Math.abs(n.pos.z - o.z) > maxT + 2) continue;
    for (const [hy, r, part] of HITS) {
      _c.set(n.pos.x, n.pos.y + hy, n.pos.z);
      const t = raySphere(o, d, _c, r);
      if (t < best.t) best = { t, kind: 'npc', obj: n, head: part === 'head' };
    }
  }
  for (const tr of trees) {
    if (Math.abs(tr.x - o.x) > maxT || Math.abs(tr.z - o.z) > maxT) continue;
    const k = tr.k * (1 - tr.char * .45);
    let t = raySphere(o, d, _c.set(tr.x, tr.y + TT.ch * tr.k, tr.z), TT.cr * k);
    t = Math.min(t, raySphere(o, d, _c.set(tr.x, tr.y + TT.th * .45 * tr.k, tr.z), .3 * TT.tr * tr.k));
    if (t < best.t) best = { t, kind: 'tree', obj: tr };
  }
  for (const v of trucks) {
    if (v === player.vehicle) continue;
    const c = Math.cos(-v.yaw), s = Math.sin(-v.yaw);
    const lx = o.x - v.pos.x, lz = o.z - v.pos.z;
    const lo = { x: lx * c + lz * s, y: o.y - v.pos.y, z: -lx * s + lz * c }, ld = { x: d.x * c + d.z * s, y: d.y, z: -d.x * s + d.z * c };
    const bx = v.box || [1.05, 2.0, 2.4], t = rayBox(lo, ld, -bx[0], bx[0], .3, bx[1], -bx[2], bx[2]);
    if (t < best.t) best = { t, kind: 'truck', obj: v };
  }
  return best;
}

// ================= FX =================
const sprites = [];
for (let i = 0; i < 260; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, fog: true }));
  s.visible = false; scene.add(s); sprites.push({ s, life: 0 });
}
let spI = 0;
function puff(p, opts) {
  const o = sprites[spI = (spI + 1) % sprites.length];
  const m = o.s.material;
  m.blending = opts.add ? THREE.AdditiveBlending : THREE.NormalBlending;
  m.color.set(opts.color); m.opacity = opts.op ?? 1; m.rotation = rnd(0, 6);
  o.s.position.copy(p); o.s.scale.setScalar(opts.size); o.s.visible = true;
  Object.assign(o, { life: opts.life, max: opts.life, grow: opts.grow ?? 1, vel: opts.vel ? opts.vel.clone() : new THREE.Vector3(), op: opts.op ?? 1, size: opts.size });
}
const plumes = [];
function updatePlumes(dt) {
  for (let i = plumes.length - 1; i >= 0; i--) {
    const q = plumes[i]; q.t -= dt; q.e -= dt;
    if (q.t <= 0) { plumes.splice(i, 1); continue; }
    if (q.e <= 0) { q.e = .16; const k = Math.min(1, q.t / 4);
      puff(_v.set(q.x + rnd(-.6, .6), q.y + rnd(0, 1), q.z + rnd(-.6, .6)), { color: Math.random() < .5 ? 0x1f1b18 : 0x3b332c, size: q.r * rnd(.35, .5), life: rnd(3.5, 5), grow: 3.2, op: .75 * k + .2, vel: new THREE.Vector3(rnd(.8, 2), rnd(4.5, 7), rnd(-.5, .5)) }); }
  }
}
function updateSprites(dt) {
  for (const o of sprites) {
    if (o.life <= 0) continue;
    o.life -= dt;
    if (o.life <= 0) { o.s.visible = false; continue; }
    const k = 1 - o.life / o.max;
    o.s.position.addScaledVector(o.vel, dt);
    o.s.scale.setScalar(o.size * (1 + k * o.grow));
    o.s.material.opacity = o.op * (1 - k);
  }
}
const tracers = [];
const trGeo = new THREE.BoxGeometry(1, 1, 1);
for (let i = 0; i < 60; i++) {
  const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.visible = false; scene.add(m); tracers.push({ m, life: 0 });
}
let trI = 0;
function tracer(a, b, w = .035, col = 0xffd27a, life = .07) {
  const cd = camera.position.distanceTo(a);
  if (cd < 4) { a = a.clone().lerp(b, Math.min(.6, (4 - cd) / Math.max(1, a.distanceTo(b)))); }
  const o = tracers[trI = (trI + 1) % tracers.length], l = a.distanceTo(b);
  if (l < .5) return;
  // draw a short streak, not a beam: and never right past the camera
  const L = Math.min(l, 10);
  let c = .5;
  for (let k = 0; k < 6; k++) {
    c = (L / 2 + Math.random() * (l - L)) / l;
    _v.lerpVectors(a, b, c);
    if (_v.distanceTo(camera.position) > 3 + L / 2) break;
    if (k === 5) return;
  }
  o.m.position.lerpVectors(a, b, c); o.m.scale.set(w, w, L); o.m.lookAt(b); o.m.visible = true; o.life = life; o.m.material.opacity = .95; o.m.material.color.setHex(col);
}
function dust(p, big) {
  puff(p, { color: 0xc9ab84, size: big ? 1.2 : .45, life: .5, grow: 2, op: .8, vel: new THREE.Vector3(0, 1, 0) });
}
function blood(p) { puff(p, { color: 0x7a1010, size: .35, life: .35, grow: 1.5, op: .9 }); }
let shake = 0;
const scorchMat = new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const scorches = [];
function explode(p, radius, dmg, byPlayer, bld) {
  if (bld) for (const h of houses) {
    if (h.dead) continue;
    const dx = Math.max(Math.abs(p.x - h.x) - h.w / 2, 0), dz = Math.max(Math.abs(p.z - h.z) - h.d / 2, 0), dd = Math.hypot(dx, dz);
    if (dd < .8 && p.y < h.top + 3) collapseHouse(h, Math.random() < .7);
    else if (dd < radius * .6 && Math.random() < .5) collapseHouse(h, false);
  }
  for (let i = 0; i < 12; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)).multiplyScalar(radius * .25)), { color: i < 6 ? 0xffb347 : 0xff6a1a, size: radius * rnd(.35, .6), life: rnd(.35, .6), grow: 1.6, add: true });
  for (let i = 0; i < 14; i++) puff(_v.copy(p).add(new THREE.Vector3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(radius * .3)), { color: i % 2 ? 0x3a322c : 0x6a5a4a, size: radius * rnd(.4, .7), life: rnd(1.8, 3.2), grow: 2.2, op: .85, vel: new THREE.Vector3(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)) });
  // sparks flung outwards, a ring of dust along the ground, and a column of black smoke that keeps rising for a while
  for (let i = 0; i < 14; i++) { const a = rnd(0, PI * 2), u = rnd(.2, 1); puff(_v.copy(p).setY(p.y + .5), { color: 0xffd9a0, size: rnd(.12, .28), life: rnd(.25, .6), add: true, grow: .3, vel: new THREE.Vector3(Math.cos(a) * (1 - u) * 22, u * 26, Math.sin(a) * (1 - u) * 22) }); }
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; puff(_v.set(p.x + Math.cos(a) * radius * .3, hAt(p.x, p.z) + .6, p.z + Math.sin(a) * radius * .3), { color: 0xb89a74, size: radius * .35, life: rnd(1.4, 2.2), grow: 3, op: .55, vel: new THREE.Vector3(Math.cos(a) * radius * .9, .4, Math.sin(a) * radius * .9) }); }
  if (radius >= 3.5) { plumes.push({ x: p.x, y: Math.max(p.y, hAt(p.x, p.z)) + .5, z: p.z, t: radius > 8 ? 9 : 5.5, e: 0, r: radius }); if (plumes.length > 4) plumes.shift(); }
  flash.position.copy(p).y += 2; flash.intensity = 60; flash.distance = radius * 6;
  const sc = new THREE.Mesh(new THREE.CircleGeometry(radius * .55, 16), scorchMat);
  sc.rotation.x = -PI / 2; sc.position.set(p.x, hAt(p.x, p.z) + .06, p.z); scene.add(sc); scorches.push(sc);
  if (scorches.length > 16) scene.remove(scorches.shift());
  const pd = camera.position.distanceTo(p);
  shake = Math.max(shake, clamp(1.4 - pd / (radius * 6), 0, 1.2));
  sfx('boom', pd, radius > 8 ? 1.6 : 1.1);
  for (const n of npcs) {
    if (!n.alive) continue;
    const d = n.pos.distanceTo(p);
    if (d < radius) hurtNpc(n, dmg * (1 - d / radius) ** .7, byPlayer, false, p);
  }
  for (const v of trucks) { const d = v.pos.distanceTo(p); if (d < radius + 1.5 && !v.wrecked) hurtTruck(v, dmg * 1.4 * (1 - d / (radius + 1.5)), byPlayer); }
  for (const t of trees) if (Math.hypot(t.x - p.x, t.z - p.z) < radius + 2.5) igniteTree(t);
  for (const dr of [...drones]) if (!dr.dead && dr.pos.distanceTo(p) < radius + 1 && dr.pos.distanceTo(p) > .3) downDrone(dr, byPlayer);
  const d = player.pos.distanceTo(p);
  if (d < radius && player.alive) hurtPlayer(dmg * .55 * (1 - d / radius));
}

// ================= AUDIO =================
let AC, master, noise;
function audioInit() {
  try {
    // iPhone: let game sound play even when the ring/silent switch is on silent
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .55; master.connect(AC.destination);
      noise = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    AC.resume();
  } catch (e) {}
}
// recorded gunfire: real shots, a passing-bullet whizz and a distant battle bed (synth is the fallback)
const SND = { shot: ['voice/shot1.mp3', 'voice/shot2.mp3', 'voice/shot3.mp3', 'voice/shot4.mp3'], whiz: ['voice/whiz1.mp3'], amb: ['voice/battle_amb.mp3'] }, sndBuf = {};
function loadSnd() {
  if (!AC) return;
  for (const k in SND) for (const u of SND[k]) if (!(u in sndBuf)) { sndBuf[u] = null; fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { sndBuf[u] = d; }).catch(() => { delete sndBuf[u]; }); }
}
function playSample(kind, vol, rate = 1, lp = 20000) {
  const ready = SND[kind].filter(u => sndBuf[u]); if (!ready.length) return false;
  const src = AC.createBufferSource(); src.buffer = sndBuf[ready[Math.random() * ready.length | 0]]; src.playbackRate.value = rate;
  const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(); return src;
}
let ambSrc = null;
function battleAmb(on) {
  if (!on) { try { ambSrc?.src.stop(); } catch (e) {} ambSrc = null; return; }
  if (ambSrc || !AC || !sndBuf['voice/battle_amb.mp3']) return;
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = sndBuf['voice/battle_amb.mp3']; src.loop = true; g.gain.value = .22;
  src.connect(g); g.connect(master); src.start(); ambSrc = { src, g };
}
function whiz() { if (AC && AC.state === 'running') playSample('whiz', rnd(.5, .8), rnd(.85, 1.2)); }
function sfx(type, dist = 0, k = 1, p) {
  if (!AC || AC.state !== 'running') return;
  const t = AC.currentTime, vol = clamp(k / (1 + dist / 22), 0, 1.5);
  if (vol < .02) return;
  // real recorded shot: pitch follows the weapon (heavier gun = deeper), distance muffles it
  if (type === 'gun' && playSample('shot', vol * p[2] * 1.25, clamp(p[0] / 1300, .55, 1.45) * rnd(.94, 1.06), 16000 / (1 + dist / 25))) return;
  const src = AC.createBufferSource(); src.buffer = noise; src.playbackRate.value = rnd(.9, 1.1);
  const f = AC.createBiquadFilter(), g = AC.createGain();
  src.connect(f); f.connect(g); g.connect(master);
  let dur;
  if (type === 'gun') { f.type = 'lowpass'; f.frequency.value = p[0] / (1 + dist / 80); dur = p[1] * (1 + dist / 120); g.gain.setValueAtTime(vol * p[2], t); }
  else if (type === 'boom') { f.type = 'lowpass'; f.frequency.value = 380; dur = 1.6; g.gain.setValueAtTime(vol * 1.6, t); }
  else if (type === 'click') { f.type = 'highpass'; f.frequency.value = 3000; dur = .05; g.gain.setValueAtTime(vol * .4, t); }
  else if (type === 'hit') { f.type = 'bandpass'; f.frequency.value = 2500; dur = .06; g.gain.setValueAtTime(vol * .7, t); }
  else if (type === 'rumble') { f.type = 'lowpass'; f.frequency.value = 220; dur = 3.2; g.gain.setValueAtTime(vol * 1.8, t); }
  else if (type === 'jet') { f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(1500, t + 2.5); dur = 3.5; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol * 1.4, t + 1.6); }
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  src.start(t, rnd(0, 1)); src.stop(t + dur + .05);
  if (type === 'gun' || type === 'boom' || type === 'rumble') {
    const o = AC.createOscillator(), og = AC.createGain();
    o.frequency.setValueAtTime(type === 'boom' ? 90 : 160, t); o.frequency.exponentialRampToValueAtTime(30, t + (type === 'boom' ? .8 : .12));
    og.gain.setValueAtTime(vol * (type === 'boom' ? 1.4 : .6), t); og.gain.exponentialRampToValueAtTime(.001, t + (type === 'boom' ? .9 : .14));
    o.connect(og); og.connect(master); o.start(t); o.stop(t + 1);
  }
}
// a short human cry: a voiced sawtooth through vowel formants, pitch falling
function cry(dist, k, death, ally) {
  if (!AC || AC.state !== 'running') return;
  const t = AC.currentTime, vol = clamp(k / (1 + dist / 16), 0, 1); if (vol < .03) return;
  const f0 = rnd(140, 215) * (ally ? .9 : 1), dur = death ? rnd(.7, 1.05) : rnd(.28, .48);
  const o = AC.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0 * 1.3, t); o.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur * .2); o.frequency.exponentialRampToValueAtTime(f0 * .62, t + dur);
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = rnd(5, 9); lg.gain.value = f0 * .05; lfo.connect(lg); lg.connect(o.frequency);
  const g = AC.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol * .55, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  const vowel = Math.random() < .5 ? [[rnd(700, 820), 7, 1], [rnd(1150, 1300), 9, .55], [2600, 12, .2]] : [[rnd(380, 450), 7, 1], [rnd(850, 950), 9, .5], [2500, 12, .2]];
  for (const [ff, q, gg] of vowel) { const b = AC.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = AC.createGain(); bg.gain.value = gg * 3.2; o.connect(b); b.connect(bg); bg.connect(g); }
  const src = AC.createBufferSource(); src.buffer = noise; const nf = AC.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1600; const ng = AC.createGain(); ng.gain.value = .22; src.connect(nf); nf.connect(ng); ng.connect(g);
  g.connect(master); o.start(t); lfo.start(t); src.start(t, rnd(0, 1)); o.stop(t + dur + .05); lfo.stop(t + dur + .05); src.stop(t + dur + .05);
}
// ---- voice lines in Yemeni dialect (the device's Arabic voice) with subtitles ----
const LINES = {
  attack: ['فوقهم يا رجال، ولا يبقى واحد يا حمران العيون!', 'فوقهم فوقهم يا رجال!', 'فوقهم! فوقهم! لا تخلّوهم!'],
  flee: ['شردوا! شردوا يا رجال!', 'شردووو شردووو! الحقوهم!', 'شوفوهم شردوا! لا تخلّوهم!'],
  nade: ['قنبلة!', 'انتبهوا، قنبلة!'],
  yes: ['أبشر يا قائد!', 'حاضرين!', 'على أمرك!'],
  ready: ['أبشر يا شيخ!', 'اشتد يا شيخ!', 'أبشر! اشتد يا شيخ!', 'أبشر أبشر!'],
  down: ['أنا مصاب! إسعاف!', 'أصابوني يا قائد!'],
  heal: ['الحمد لله، تعافيت'],
};
let arVoice = null, voiceT = 0, subT = 0;
function pickVoice() { try { const vs = speechSynthesis.getVoices(); arVoice = vs.find(v => /^ar[-_](YE|SA)/i.test(v.lang)) || vs.find(v => /^ar/i.test(v.lang)) || null; } catch (e) {} }
try { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); } catch (e) {}
// the commander's own recorded voice (Yemeni dialect) for the attack and flee calls
const CLIPS = {
  attack: [['voice/attack3.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى واحد يا حمران العيون!'], ['voice/attack3.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى واحد يا حمران العيون!'], ['voice/attack1.mp3', 'فوقهم يا رجال! فوقهم! ولا يبقى منهم واحد!'], ['voice/attack2.mp3', 'فوقهم يا رجال! فوقهم!']],
  sq0: [['voice/sq_sayel.mp3', 'أبشر يا شيخ واشتد!']],
  sq1: [['voice/sq_theeb.mp3', 'أبشر أبشر!']],
  sq2: [['voice/sq_nimr.mp3', 'فوقهم كلهم! أبشر أبشر!']],
  flee: [['voice/flee1.mp3', 'شردوا! شردوا!'], ['voice/flee2.mp3', 'شردوا! لاذوا بالفرار!'], ['voice/flee3.mp3', 'شردوا! تركوا معداتهم خلفهم!'], ['voice/flee4.mp3', 'وها هم يفرون من رجال الرجال!']],
};
const clipBuf = {};
let voiceSrc = null;
function loadClips() {
  if (!AC) return;
  for (const k in CLIPS) for (const [u] of CLIPS[k]) if (!(u in clipBuf)) {
    clipBuf[u] = null;
    fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { clipBuf[u] = d; }).catch(() => { delete clipBuf[u]; });
  }
}
// a war poem (zamil) that rallies the men before the fighting; it drops into the background once shooting starts
let zamil = null; const zamilBuf = {};
function startZamil() {
  stopZamil();
  if (!LV.zamil || !AC) return;
  const go = buf => {
    if (state !== 'play' && state !== 'menu') return;
    const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = buf; g.gain.value = 1.15;
    src.connect(g); g.connect(master); src.start(); zamil = { src, g, ducked: false };
    feed('🎙️ ' + (LV.zamilName || 'زامل'));
  };
  if (zamilBuf[LV.zamil]) go(zamilBuf[LV.zamil]);
  else { const u = LV.zamil; fetch(u).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(d => { zamilBuf[u] = d; if (LV.zamil === u) go(d); }).catch(() => {}); }
}
function duckZamil() { if (!zamil || zamil.ducked) return; zamil.ducked = true; const t = AC.currentTime; zamil.g.gain.cancelScheduledValues(t); zamil.g.gain.setValueAtTime(zamil.g.gain.value, t); zamil.g.gain.linearRampToValueAtTime(.28, t + 2.5); }
function stopZamil() { if (!zamil) return; try { zamil.src.stop(); } catch (e) {} zamil = null; }
function playClip(kind) {
  const ready = (CLIPS[kind] || []).filter(([u]) => clipBuf[u]);
  if (!ready.length || !AC || AC.state !== 'running') return null;
  const [u, text] = ready[Math.random() * ready.length | 0];
  try { voiceSrc?.stop(); } catch (e) {}
  try { window.speechSynthesis?.cancel(); } catch (e) {}
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = clipBuf[u]; g.gain.value = 1.7;
  src.connect(g); g.connect(master); src.start(); voiceSrc = src;
  return text;
}
function speak(kind, who = 'أنت', pitch = 1) {
  if (who === 'أنت') { const t = playClip(kind); if (t) { $('vsub').textContent = who + ': ' + t; subT = 3.2; return; } }
  const L = LINES[kind], text = L[Math.random() * L.length | 0];
  $('vsub').textContent = who + ': ' + text; subT = 2.6;
  try {
    if (!window.speechSynthesis) return;
    if (!arVoice) pickVoice();
    const u = new SpeechSynthesisUtterance(text.replace(/و{3,}/g, 'وو')); u.lang = arVoice ? arVoice.lang : 'ar-SA'; if (arVoice) u.voice = arVoice;
    u.rate = kind === 'attack' || kind === 'flee' || kind === 'nade' ? 1.15 : 1; u.pitch = pitch; u.volume = 1;
    if (kind === 'attack' || kind === 'flee') speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}
// after 'فوقهم يا رجال' the squad answers in turn: أبشر / اشتد يا شيخ
function squadReady() {
  // each squad member answers with his own recorded voice; the device voice only if a recording is missing
  const a = npcs.filter(n => n.team === 'ally' && n.alive && !n.downed).sort(() => Math.random() - .5);
  const L = LINES.ready.slice().sort(() => Math.random() - .5);
  a.forEach((n, i) => setTimeout(() => {
    const k = 'sq' + n.slot, ready = (CLIPS[k] || []).filter(([u]) => clipBuf[u]);
    if (ready.length && AC && AC.state === 'running') {
      const [u, text] = ready[0]; const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = clipBuf[u]; g.gain.value = 1.5;
      src.connect(g); g.connect(master); src.start(); $('vsub').textContent = n.name + ': ' + text; subT = 2.6; return;
    }
    $('vsub').textContent = n.name + ': ' + L[i % L.length]; subT = 2.4;
    try { if (!window.speechSynthesis) return; if (!arVoice) pickVoice(); const u = new SpeechSynthesisUtterance(L[i % L.length]); u.lang = arVoice ? arVoice.lang : 'ar-SA'; if (arVoice) u.voice = arVoice; u.rate = 1.15; u.pitch = [1.25, .8, 1.05][i % 3]; u.volume = 1; speechSynthesis.speak(u); } catch (e) {}
  }, 1500 + i * 1700));
}
function allyReply(kind = 'yes') { const a = npcs.filter(n => n.team === 'ally' && n.alive && !n.downed); if (a.length) setTimeout(() => speak(kind, a[Math.random() * a.length | 0].name, 1.25), 1300); }
let rotorNode = null;
function rotor(on) {
  if (!AC) return;
  if (on && !rotorNode) {
    const src = AC.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = AC.createGain(); g.gain.value = 0;
    const lfo = AC.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 13;
    const lg = AC.createGain(); lg.gain.value = .25;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master); src.start(); lfo.start();
    rotorNode = { src, lfo, g, base: .25 };
  } else if (!on && rotorNode) { rotorNode.src.stop(); rotorNode.lfo.stop(); rotorNode = null; }
}

// ================= CHARACTERS =================
const matCache = {};
const mat = c => matCache[c] || (matCache[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .88 }));
function camoTex(cols, blob) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = cols[0]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = cols[1 + (i % (cols.length - 1))]; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(2, blob), rnd(1.5, blob * .7), rnd(0, 3), 0, 7); g.fill(); }
  });
}
function plaidTex(a, b, c) {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.globalAlpha = .7; g.fillStyle = b; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 6, h); g.fillRect(0, i, w, 6); }
    g.globalAlpha = .9; g.fillStyle = c; for (let i = 8; i < 64; i += 16) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); }
  });
}
const tm = t => new THREE.MeshStandardMaterial({ map: t, roughness: .9 });
const DRESS = {
  ally: { body: tm(camoTex(['#b9a57c', '#8f7a52', '#6d5a3c', '#cdbd98'], 9)), vest: mat(0x6b6447), head: tm(plaidTex('#efe9df', '#b3261e', '#b3261e')), helmet: false },
  smug: { body: tm(plaidTex('#3c3a36', '#55524c', '#2a2826')), legs: tm(plaidTex('#2f4a6b', '#e6e1d6', '#151515')), vest: mat(0x2a2622), head: tm(plaidTex('#c9b48a', '#7a3a24', '#3c2a1a')), helmet: false, skirt: true },
  merc: { body: tm(camoTex(['#5b6142', '#3e432c', '#7b7a55', '#2d2f22'], 8)), vest: mat(0x6f6248), head: mat(0x4a5035), helmet: true },
};
// human figure: tapered legs and boots, hips, chest wider than the waist, shoulders, neck, a face with beard and eyes,
// two-part arms holding a detailed rifle. Skin tone, beard and clothing colours vary per person.
const SKIN = [0x8a5a3c, 0x7a4e33, 0x9a6845, 0x6b432b, 0xa0714d], BEARD = [0x1a1410, 0x241b14, 0x2e241c, 0x3a3a38];
const THOBE = [0xe9e4d8, 0xd8d0bf, 0xcfc8b8], JACKET = [0x3b3c3f, 0x2d2a28, 0x4a4239, 0x34383d, 0x5a5247];
const SPH = new THREE.SphereGeometry(1, 12, 10), HELM = new THREE.SphereGeometry(1, 12, 8, 0, PI * 2, 0, PI * .55), CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
function blob(geo, m, sx, sy, sz, x, y, z, parent) { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
// ---- our squad: "BPRE Rifleman" by Kihan_lee (sketchfab.com/dlrlgks1013), CC BY 4.0; mesh simplified, posed with a rifle,
// shirt and trousers recoloured per soldier ----
const OUTFITS = [[0x5b6142, 0x8c7b55], [0x9b8462, 0x535838], [0x44474b, 0xa08c64], [0x7d6f50, 0x3f432c]]; // [shirt, trousers]; 0 = the player
let rifModel = null, SU = null; const rifMats = [];
const rifReady = Promise.all([import('./lib/loaders/GLTFLoader.js'), import('./lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) => new Promise(ok => new GLTFLoader().load('models/rif.glb', gl => {
  SU = su; const root = gl.scene; let base = null;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; m.transparent = false; m.alphaTest = .5; m.depthWrite = true; if (m.name === 'rifle_man') base = m; } });
  if (base && base.map && base.map.image) {
    const img = base.map.image, W = img.width, H = img.height, src = document.createElement('canvas'); src.width = W; src.height = H;
    const sx = src.getContext('2d'); sx.drawImage(img, 0, 0); const px = sx.getImageData(0, 0, W, H);
    for (const [shirt, pants] of OUTFITS) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d'), out = cx.createImageData(W, H), a = px.data, b = out.data;
      const S = [shirt >> 16 & 255, shirt >> 8 & 255, shirt & 255], P = [pants >> 16 & 255, pants >> 8 & 255, pants & 255];
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], g = a[i + 1], bl = a[i + 2], L = (r + g + bl) / 3;
        let t = null, k = 0;
        if (r > 45 && r > g * 2 && r > bl * 1.8) { t = S; k = L / 58; }                    // red shirt
        else if (bl > 35 && bl > r * 1.15 && bl > g * 1.05) { t = P; k = L / 62; }         // blue jeans
        if (t) { b[i] = Math.min(255, t[0] * k); b[i + 1] = Math.min(255, t[1] * k); b[i + 2] = Math.min(255, t[2] * k); }
        else { b[i] = r; b[i + 1] = g; b[i + 2] = bl; }
        b[i + 3] = a[i + 3];
      }
      cx.putImageData(out, 0, 0);
      const tex = new THREE.CanvasTexture(c); tex.flipY = base.map.flipY; tex.colorSpace = base.map.colorSpace; tex.anisotropy = 4;
      const m = base.clone(); m.map = tex; rifMats.push(m);
    }
  }
  const m = new THREE.Group(); m.add(root); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m); root.scale.multiplyScalar(1.82 / (bb.max.y - bb.min.y));
  rifModel = root; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const RIF_POSE = [['R_UpperArm', [0, 0, 1], 1.05], ['R_UpperArm', [1, 0, 0], -.35], ['R_UpperArm', [0, 1, 0], .1], ['R_Forearm', [1, 0, 0], -1.45], ['R_Forearm', [0, 1, 0], .15],
  ['L_UpperArm', [0, 0, 1], -.95], ['L_UpperArm', [1, 0, 0], -.95], ['L_UpperArm', [0, 1, 0], -.25], ['L_Forearm', [0, 1, 0], -.55], ['L_Forearm', [1, 0, 0], -.45]];
// mercenaries: "Soldier" by doctortex (sketchfab.com/doctortex), CC BY 4.0; mesh simplified, textures downsized, posed in code
let mercModel = null;
const mercReady = Promise.all([import('./lib/loaders/GLTFLoader.js'), import('./lib/utils/SkeletonUtils.js')]).then(([{ GLTFLoader }, su]) => new Promise(ok => new GLTFLoader().load('models/merc.glb', gl => {
  SU = su; const root = gl.scene;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material.transparent = false; o.material.depthWrite = true; } });
  const m = new THREE.Group(); m.add(root); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m); root.scale.multiplyScalar(1.82 / (bb.max.y - bb.min.y));
  mercModel = root; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const MERC_POSE = [['mixamorigRightArm', [0, 0, 1], 1.35], ['mixamorigRightArm', [1, 0, 0], -.35], ['mixamorigRightArm', [0, 1, 0], .1], ['mixamorigRightForeArm', [1, 0, 0], -1.45], ['mixamorigRightForeArm', [0, 1, 0], .15],
  ['mixamorigLeftArm', [0, 0, 1], -1.25], ['mixamorigLeftArm', [1, 0, 0], -.95], ['mixamorigLeftArm', [0, 1, 0], -.25], ['mixamorigLeftForeArm', [0, 1, 0], -.55], ['mixamorigLeftForeArm', [1, 0, 0], -.45]];
const RIG = {
  ally: { model: () => rifModel, pose: RIF_POSE, thigh: ['L_Thigh', 'R_Thigh'], calf: ['L_Calf', 'R_Calf'] },
  smug: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'], tint: 0x7f8f62 },
  merc: { model: () => mercModel, pose: MERC_POSE, thigh: ['mixamorigLeftUpLeg', 'mixamorigRightUpLeg'], calf: ['mixamorigLeftLeg', 'mixamorigRightLeg'] }
};
let rifCount = 0;
function makeRifleman(outfit, kind = 'ally') {
  const R = RIG[kind], g = new THREE.Group(), m = SU.clone(R.model()); g.add(m); g.updateMatrixWorld(true);
  if (R.tint) { R.mats = R.mats || {}; m.traverse(o => { if (o.isMesh && /^(Top|Bottom|Hat)mat/.test(o.material.name)) { const k = o.material.name; if (!R.mats[k]) { R.mats[k] = o.material.clone(); R.mats[k].color.setHex(R.tint); } o.material = R.mats[k]; } }); }
  const bones = {}; m.traverse(o => { if (o.isBone) bones[o.name.replace(/_\d+$/, '').replace(/^Bip001_/, '')] = o; if (o.isMesh && o.material.name === 'rifle_man' && rifMats[outfit]) o.material = rifMats[outfit]; });
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3();
  const rw = (b, axis, ang) => { b.getWorldQuaternion(qa); b.parent.getWorldQuaternion(qb); b.quaternion.copy(qb.invert().multiply(new THREE.Quaternion().setFromAxisAngle(ax.set(...axis), ang).multiply(qa))); b.updateMatrixWorld(true); };
  for (const [n, a, v] of R.pose) if (bones[n]) rw(bones[n], a, v);
  // legs: swing about the body's side axis, expressed in each bone's own frame
  const leg = n => { const b = bones[n]; if (!b) return null; const q = b.getWorldQuaternion(new THREE.Quaternion()).invert(); return { b, rest: b.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0).applyQuaternion(q) }; };
  const L = R.thigh.map(leg), K = R.calf.map(leg);
  const legs = [new THREE.Object3D(), new THREE.Object3D()], tq = new THREE.Quaternion();
  const rig = { apply() { for (let i = 0; i < 2; i++) { const a = legs[i].rotation.x; if (L[i]) L[i].b.quaternion.copy(L[i].rest).multiply(tq.setFromAxisAngle(L[i].axis, a)); if (K[i]) K[i].b.quaternion.copy(K[i].rest).multiply(tq.setFromAxisAngle(K[i].axis, Math.max(0, -a) * 1.1)); } } };
  // rifle held across the chest
  const gun = new THREE.Group(); gun.position.set(-.07, 1.27, .36); g.add(gun);
  const gm = mat(0x1d1b19), wood = mat(0x6b3a1e);
  box(.06, .1, .45, gm, 0, 0, 0, gun); box(.025, .025, .38, gm, 0, .02, .4, gun); box(.06, .06, .2, wood, 0, -.01, .2, gun);
  box(.05, .16, .07, gm, 0, -.11, .07, gun).rotation.x = -.35; box(.05, .1, .05, wood, 0, -.08, -.12, gun).rotation.x = .3;
  box(.05, .09, .3, wood, 0, -.02, -.36, gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(-.07, 1.29, .82); g.add(muzzle);
  scene.add(g);
  return { g, legs, muzzle, rig };
}
function makeChar(kind) {
  if (kind === 'ally' && rifModel) return makeRifleman(1 + (rifCount++ % 3));
  if (kind === 'merc' && mercModel) return makeRifleman(-1, 'merc');
  if (kind === 'smug' && mercModel) return makeRifleman(-1, 'smug');
  const C = DRESS[kind], g = new THREE.Group(), pick = a => a[Math.random() * a.length | 0];
  const skin = mat(pick(SKIN)), beard = mat(pick(BEARD)), boot = mat(kind === 'smug' ? 0x3a2a1c : 0x241c15);
  const civil = kind === 'smug', jacket = civil ? mat(pick(JACKET)) : C.body, thobe = mat(pick(THOBE));
  const legs = [];
  for (const sx of [-.12, .12]) {
    const l = new THREE.Group(); l.position.set(sx, .92, 0); g.add(l);
    if (civil) { blob(SPH, skin, .06, .05, .06, 0, -.86, .02, l); box(.12, .05, .26, mat(0x4a3424), 0, -.89, .05, l); } // bare ankles and sandals under the ma'awaz
    else {
      box(.19, .46, .21, C.body, 0, -.22, 0, l);            // thigh
      box(.16, .42, .18, C.body, 0, -.62, .01, l);          // shin
      box(.17, .14, .28, boot, 0, -.86, .05, l);            // boot
      box(.18, .05, .3, mat(0x14100c), 0, -.93, .05, l);    // sole
    }
    legs.push(l);
  }
  if (civil) {
    // ma'awaz (wrap skirt) or thobe, belt with jambiya, tailored jacket on top
    const skirtM = Math.random() < .5 ? C.legs : thobe;
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(.24, .29, .86, 12), skirtM); sk.position.y = .5; sk.castShadow = true; g.add(sk);
    box(.48, .08, .3, mat(0x3b2a1a), 0, .96, 0, g);
    const j = box(.07, .26, .05, mat(0xb08a3c), .03, .9, .19, g); j.rotation.z = .5;
  } else box(.46, .22, .27, C.body, 0, .98, 0, g);          // hips
  // torso: waist then broader chest, shoulders rounded
  box(.42, .3, .25, civil ? thobe : C.body, 0, 1.18, 0, g);
  box(.52, .3, .29, civil ? jacket : C.body, 0, 1.43, 0, g);
  for (const sx of [-.27, .27]) blob(SPH, civil ? jacket : C.body, .1, .09, .12, sx, 1.53, 0, g);
  if (civil) { box(.13, .5, .02, thobe, 0, 1.3, .15, g); for (const sx of [-.2, .2]) box(.05, .6, .3, jacket, sx, 1.3, 0, g); } // shirt front between the jacket lapels
  else {
    box(.55, .44, .33, C.vest, 0, 1.33, 0, g);               // plate carrier / chest rig
    for (const sx of [-.16, 0, .16]) box(.12, .15, .06, mat(kind === 'merc' ? 0x4e4836 : 0x5a5a3c), sx, 1.22, .19, g); // magazine pouches
    box(.4, .06, .05, mat(0x2a2a22), 0, 1.5, .17, g);
  }
  // neck and head
  const nk = new THREE.Mesh(CYL, skin); nk.scale.set(.065, .12, .065); nk.position.y = 1.62; g.add(nk);
  const hd = new THREE.Group(); hd.position.y = 1.76; g.add(hd);
  blob(SPH, skin, .11, .135, .12, 0, 0, 0, hd);
  blob(SPH, skin, .03, .045, .03, 0, -.01, .12, hd);                         // nose
  for (const sx of [-.045, .045]) { box(.03, .012, .01, mat(0x0d0b0a), sx, .03, .113, hd); box(.05, .012, .01, beard, sx, .06, .112, hd); } // eyes, brows
  for (const sx of [-.11, .11]) blob(SPH, skin, .02, .035, .025, sx, .005, 0, hd); // ears
  if (Math.random() < .85) { blob(SPH, beard, .105, .08, .1, 0, -.075, .03, hd); box(.07, .014, .01, beard, 0, -.03, .118, hd); } // beard and moustache
  if (C.helmet) {
    blob(SPH, C.head, .135, .12, .145, 0, .02, -.005, hd).geometry = HELM;
    box(.08, .05, .04, mat(0x1a1a1a), 0, .1, .135, hd);                        // NVG mount
    for (const sx of [-.1, .1]) box(.012, .1, .02, mat(0x2a2a22), sx, -.04, .03, hd); // chin straps
  } else {
    // shemagh wrapped as a turban, loose tail over the shoulder
    const wr = new THREE.Mesh(new THREE.TorusGeometry(.105, .045, 8, 16), C.head); wr.rotation.x = PI / 2; wr.position.y = .07; wr.castShadow = true; hd.add(wr);
    blob(SPH, C.head, .11, .06, .115, 0, .1, 0, hd);
    box(.09, .28, .04, C.head, -.09, -.17, -.1, hd).rotation.z = .15;
  }
  // arms in a firing grip: upper arm, forearm, hand
  const arm = (sx, ry, rx, len2, hx, hz) => {
    const sh = new THREE.Group(); sh.position.set(sx, 1.5, .02); sh.rotation.set(rx, ry, 0); g.add(sh);
    const sleeve = civil ? jacket : C.body;
    box(.12, .12, .3, sleeve, 0, 0, .15, sh);
    const el = new THREE.Group(); el.position.set(0, 0, .3); el.rotation.y = -ry * 1.4; sh.add(el);
    box(.1, .1, len2, sleeve, 0, 0, len2 / 2, el);
    blob(SPH, skin, .05, .045, .06, 0, 0, len2 + .03, el);
  };
  arm(.25, -.35, .25, .26); arm(-.24, .5, .18, .3);
  // rifle: receiver, barrel, curved magazine, stock, grip
  const gun = new THREE.Group(); gun.position.set(.06, 1.38, .52); g.add(gun);
  const gm = mat(0x1d1b19), wood = mat(0x6b3a1e);
  box(.06, .1, .45, gm, 0, 0, 0, gun); box(.025, .025, .38, gm, 0, .02, .4, gun); box(.06, .06, .2, wood, 0, -.01, .2, gun);
  box(.05, .16, .07, gm, 0, -.11, .07, gun).rotation.x = -.35; box(.05, .1, .05, wood, 0, -.08, -.12, gun).rotation.x = .3;
  box(.05, .09, .3, wood, 0, -.02, -.36, gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(.06, 1.4, .98); g.add(muzzle);
  scene.add(g);
  return { g, legs, muzzle };
}

const npcs = [];
function spawnNpc(team, kind, x, z, opts = {}) {
  const m = makeChar(kind);
  const n = {
    team, kind, ...m, pos: new THREE.Vector3(x, opts.y ?? hAt(x, z), z), home: new THREE.Vector3(x, 0, z),
    yaw: rnd(0, 6), hp: team === 'ally' ? 160 : kind === 'merc' ? 110 : 90, alive: true, downed: false,
    alerted: false, react: 0, think: rnd(0, .3), target: null, last: null, fireCd: rnd(.5, 1.5), burst: 3,
    walk: 0, goal: null, wait: rnd(0, 3), roof: opts.y != null, truck: null, deadT: 0, slot: opts.slot ?? 0,
    acc: team === 'ally' ? 1 : kind === 'merc' ? 1 : .8, dmg: team === 'ally' ? 28 : kind === 'merc' ? 7 : 6,
    rpm: kind === 'merc' ? 700 : 600, name: team === 'ally' ? opts.name : kind === 'merc' ? 'مرتزق' : 'مهرّب', flee: 0, cryT: 0
  };
  if (team === 'enemy' && LV.tough) { n.hp *= LV.tough; n.acc *= 1.15; n.dmg = Math.round(n.dmg * 1.25); }
  n.mhp = n.hp;
  npcs.push(n); return n;
}

// ================= TRUCKS =================
const trucks = [];
function makeTruck(color) {
  // single-cab desert pickup (the classic "shas"): sand body, brown door stripe, black bumper and grille, white steel rims
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .15 }), dark = mat(0x161616), trim = mat(0x2b2b2b);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: .08, metalness: .6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe9e9e9, roughness: .3, metalness: .7 }), lamp = new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0x6b6450, roughness: .2 });
  const stripe = mat(0x5a2f1e), red = new THREE.MeshStandardMaterial({ color: 0xa31612, emissive: 0x3a0605 }), amber = new THREE.MeshStandardMaterial({ color: 0xe39a2a, emissive: 0x3a2405 });
  // body panels are side profiles extruded across the width with rounded (bevelled) edges, so the silhouette matches the real truck
  const ext = (pts, width, m, bev = .04, x = 0, holes) => {
    const sh = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: width - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
    geo.rotateY(-PI / 2); geo.translate(x + (width - bev * 2) / 2, 0, 0);
    const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  };
  const arch = (cz, r, n = 10) => { const out = []; for (let i = 0; i <= n; i++) { const a = PI * i / n; out.push([cz + Math.cos(a) * r, .43 + Math.sin(a) * r]); } return out; };
  box(1.5, .22, 4.6, dark, 0, .6, -.05, g);                                          // ladder frame
  // lower body: nose, front wings, doors, bed sides; wheel arches cut into the bottom edge
  const cut = cz => arch(cz, .58).reverse().filter(([, v]) => v > .82);      // rear-to-front along the bottom edge
  ext([[2.4, .82], [2.44, 1.18], [2.36, 1.33], [1.2, 1.38], [-.4, 1.4], [-2.48, 1.38], [-2.5, .82], [-2.04, .82], ...cut(-1.45), [-.86, .82], [.96, .82], ...cut(1.55), [2.14, .82]], 1.86, body, .05);
  // wheel arches: the bottom edge follows the wheel, built as panels around each arch
  for (const cz of [1.55, -1.45]) for (const sx of [-1, 1]) {
    const ring = new THREE.Shape(); ring.absarc(0, 0, .64, 0, PI, false); ring.lineTo(-.56, 0); ring.absarc(0, 0, .56, PI, 0, true); ring.lineTo(.64, 0);
    const rg2 = new THREE.ExtrudeGeometry(ring, { depth: .16, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }); rg2.rotateY(PI / 2);
    const fl = new THREE.Mesh(rg2, trim); fl.position.set(sx > 0 ? .9 : -1.06, .5, cz); fl.castShadow = true; g.add(fl);
    box(.02, .55, 1.12, dark, sx * .9, .6, cz, g);                                    // dark wheel well behind the tyre
  }
  // cab: upright greenhouse with a raked windscreen, rounded roof edges
  ext([[-.44, 1.38], [-.44, 2.1], [-.38, 2.16], [.8, 2.16], [.88, 2.1], [1.16, 1.4]], 1.8, body, .06);
  ext([[-.3, 1.52], [-.3, 2.0], [.76, 2.0], [.98, 1.52]], 1.87, glass, 0);           // side windows (both sides)
  ext([[.93, 2.1], [1.21, 1.44], [1.24, 1.44], [.96, 2.1]], 1.64, glass, 0);         // windscreen
  ext([[-.52, 1.56], [-.52, 2.02], [-.5, 2.02], [-.5, 1.56]], 1.5, glass, 0);       // rear window
  for (const sx of [-1, 1]) box(.03, .5, .05, dark, sx * .92, 1.76, .14, g);          // vent-window divider
  ext([[.92, 1.39], [.92, 1.42], [2.3, 1.37], [2.3, 1.34]], 1.7, body, .03);         // hood crease
  for (const sx of [-1, 1]) {
    box(.06, .36, .36, dark, sx * .63, 1.12, 2.49, g);                                // square headlamp housing
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .05, 18), lamp); hl.rotation.x = PI / 2; hl.position.set(sx * .63, 1.12, 2.53); g.add(hl);
    box(.16, .08, .05, amber, sx * .66, .9, 2.5, g);                               // indicator
    box(.04, .05, .38, dark, sx * 1.02, 1.62, 1.0, g).rotation.y = sx * .35;        // mirror arm
    box(.05, .26, .2, dark, sx * 1.14, 1.66, .9, g);                                 // mirror
    box(.02, .08, 3.7, stripe, sx * .985, 1.26, .0, g);                              // side stripe
    box(.02, .035, 3.7, stripe, sx * .985, 1.16, .0, g);
    box(.2, .05, 1.3, trim, sx * 1.0, .7, .35, g);                                   // side step
    box(.08, .16, .05, red, sx * .8, 1.05, -2.57, g);                               // tail lamp
    box(.04, .04, .14, chrome, sx * .985, 1.34, .55, g);                             // door handle
    for (const [z0, z1] of [[-.44, -.4], [1.15, 1.18]]) box(.02, .5, z1 - z0, dark, sx * .985, 1.1, (z0 + z1) / 2, g); // door shut lines
  }
  box(1.0, .38, .05, dark, 0, 1.12, 2.5, g);                                         // grille
  for (let i = 0; i < 4; i++) box(.96, .025, .06, trim, 0, .98 + i * .09, 2.52, g);
  ext([[2.38, .56], [2.62, .56], [2.66, .7], [2.62, .82], [2.38, .82]], 1.98, dark, .03); // front bumper
  for (const sx of [-.5, .5]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .72, 8), dark); bar.position.set(sx, 1.08, 2.66); g.add(bar); }
  box(1.12, .05, .05, dark, 0, 1.43, 2.66, g);                                        // brush-guard top bar
  box(.5, .12, .02, mat(0xf2f2ea), 0, .69, 2.68, g);                                  // number plate
  // bed: floor, flat sides with a top rail, tailgate
  box(1.76, .08, 2.02, trim, 0, .98, -1.45, g);
  for (const sx of [-1, 1]) box(.1, .06, 2.06, body, sx * .9, 1.41, -1.45, g);
  box(1.86, .06, .1, body, 0, 1.41, -2.47, g);
  // wheels: black tyres, white steel rims
  const wg = new THREE.CylinderGeometry(.43, .43, .32, 18); wg.rotateZ(PI / 2);
  const rg = new THREE.CylinderGeometry(.25, .25, .34, 14); rg.rotateZ(PI / 2);
  const hg = new THREE.CylinderGeometry(.08, .08, .36, 8); hg.rotateZ(PI / 2);
  const wheels = [];
  for (const [x, z] of [[-.95, 1.55], [.95, 1.55], [-.95, -1.45], [.95, -1.45]]) {
    const w = new THREE.Mesh(wg, dark); w.position.set(x, .43, z); w.castShadow = true;
    w.add(new THREE.Mesh(rg, chrome)); w.add(new THREE.Mesh(hg, trim)); g.add(w); wheels.push(w);
  }
  // load on the bed: rolled brown tarpaulin behind the cab, blue rope, a jerrycan
  const tarp = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 1.7, 10), mat(0x8a5a32)); tarp.rotation.z = PI / 2; tarp.position.set(0, 1.27, -.15); tarp.scale.set(1, 1, .8); tarp.castShadow = true; g.add(tarp);
  for (const x of [-.5, .1, .6]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.33, .02, 5, 12), mat(0x2f5fa8)); r.rotation.y = PI / 2; r.position.set(x, 1.27, -.15); g.add(r); }
  box(.22, .34, .14, mat(0x3f5a2a), .72, 1.13, -2.3, g);
  // swoosh stripe in red-brown, as painted on many Yemeni pickups
  for (const sx of [-1, 1]) for (const [z, l, r] of [[1.2, 1.3, .1], [.1, 1.1, -.05], [-1.3, 1.6, 0]]) { const st = box(.02, .08, l, mat(0x8e2a1c), sx * 1.005, .98 + r * 2, z, g); st.rotation.x = r; }
  // the real Land Cruiser 79 model replaces the drawn body when it has loaded; the guns below stay the same
  // about a third of them are the old battered camo Hilux with a roll bar instead
  const useHilux = hiluxModel && (!shasModel || Math.random() < .5);
  if (useHilux || shasModel) {
    for (const c of [...g.children]) g.remove(c);
    wheels.length = 0;
    const m = (useHilux ? hiluxModel : shasModel).clone(true), M = shasMats;
    if (useHilux) m.traverse(o => { if (o.isMesh) { if (o.material.name === 'FrontColor') o.material = M._; o.castShadow = true; } });
    else m.traverse(o => { if (o.isMesh) { o.material = o.material.name === 'body' ? body : (M[o.material.name] || M._); o.castShadow = true; } });
    g.add(m);
  }
  const kr = Math.random(), kind = kr < .3 ? 'zu' : kr < .55 ? 'rkt' : 'dshk', gm = mat(0x23251f), olive = mat(0x5d6148);
  let turret, gun, mz;
  if (kind === 'rkt') {
    // rocket technical: a 12-tube rocket pod on a pivot frame in the truck bed
    box(.9, .5, .8, olive, 0, 1.35, -1.35, g); box(.16, .5, .16, gm, 0, 1.75, -1.35, g);
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.35); g.add(turret);
    box(.7, .08, .5, gm, 0, -.04, 0, turret);
    gun = new THREE.Group(); gun.position.y = .38; turret.add(gun);
    box(.92, .7, .12, olive, 0, 0, -.55, gun); box(.92, .7, .1, olive, 0, 0, .55, gun);
    const tube = new THREE.CylinderGeometry(.085, .085, 1.4, 10), tm = mat(0x4b5038), hole = new THREE.MeshBasicMaterial({ color: 0x0b0b0a });
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const x = -.3 + c * .2, y = -.2 + r * .2;
      const m = new THREE.Mesh(tube, tm); m.rotation.x = PI / 2; m.position.set(x, y, 0); gun.add(m);
      const h = new THREE.Mesh(new THREE.CircleGeometry(.065, 10), hole); h.position.set(x, y, .705); gun.add(h);
    }
    box(.06, .5, .06, gm, -.52, -.3, -.2, gun);
    mz = .75;
  } else if (kind === 'dshk') {
    // 12.7 mm DShK on a tall pedestal: finned barrel, conical flash hider, spade grips, ammo box
    box(.14, 1.2, .14, gm, 0, 1.65, -1.25, g); box(.5, .06, .5, gm, 0, 1.08, -1.25, g);
    turret = new THREE.Group(); turret.position.set(0, 2.3, -1.25); g.add(turret);
    gun = new THREE.Group(); turret.add(gun);
    box(.16, .2, .8, gm, 0, 0, .1, gun);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .7, 10), gm); fin.rotation.x = PI / 2; fin.position.set(0, .02, .75); gun.add(fin);
    const brl = new THREE.Mesh(new THREE.CylinderGeometry(.035, .04, .8, 8), gm); brl.rotation.x = PI / 2; brl.position.set(0, .02, 1.45); gun.add(brl);
    const fh = new THREE.Mesh(new THREE.CylinderGeometry(.08, .04, .18, 8), gm); fh.rotation.x = PI / 2; fh.position.set(0, .02, 1.9); gun.add(fh);
    box(.04, .1, .25, gm, -.1, -.04, -.38, gun); box(.04, .1, .25, gm, .1, -.04, -.38, gun);
    box(.16, .2, .3, olive, .2, -.06, .1, gun);                                // ammo box
    box(.06, .3, .06, gm, 0, -.2, 1.0, gun).rotation.x = .4;                    // front sight post
    // gun shield like the local technicals: a welded steel plate with a sighting window and two angled wings
    const st = new THREE.MeshStandardMaterial({ color: 0x7a7458, roughness: .75, metalness: .2 });
    box(1.4, .42, .04, st, 0, -.2, .6, turret); box(.32, .52, .04, st, -.54, .27, .6, turret); box(.32, .52, .04, st, .54, .27, .6, turret); box(1.4, .06, .04, st, 0, .56, .6, turret);
    for (const sx of [-1, 1]) box(.45, .8, .04, st, sx * .86, .1, .46, turret).rotation.y = sx * -.6;
    box(.03, .3, .03, gm, -.22, .38, .62, turret); box(.03, .3, .03, gm, .22, .38, .62, turret); // window bars
    mz = 2.0;
  } else {
    // twin 23 mm anti-aircraft gun: wide carriage, seat, two long barrels with flash hiders
    box(1.1, .6, .9, olive, 0, 1.42, -1.3, g);
    turret = new THREE.Group(); turret.position.set(0, 2.05, -1.3); g.add(turret);
    box(1.0, .5, .6, olive, 0, -.1, 0, turret); box(.35, .05, .35, gm, -.45, -.05, -.45, turret);
    gun = new THREE.Group(); turret.add(gun);
    for (const sx of [-.2, .2]) {
      box(.18, .26, .9, olive, sx, .2, .1, gun);
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(.04, .045, 2.1, 8), gm); b2.rotation.x = PI / 2; b2.position.set(sx, .22, 1.6); gun.add(b2);
      const f2 = new THREE.Mesh(new THREE.CylinderGeometry(.065, .05, .22, 8), gm); f2.rotation.x = PI / 2; f2.position.set(sx, .22, 2.7); gun.add(f2);
      box(.12, .28, .22, olive, sx * 2.2, .15, .15, gun);                       // magazine boxes on the sides
      if (sx > 0) { const st = new THREE.MeshStandardMaterial({ color: 0x55593f, roughness: .6, metalness: .5 }); box(1.4, .55, .05, st, 0, .05, .42, turret); for (const k of [-1, 1]) box(.45, .55, .05, st, k * .82, .05, .28, turret).rotation.y = k * -.6; }
    }
    mz = 2.8;
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, .02, mz); gun.add(muzzle);
  scene.add(g);
  return { g, turret, gun, muzzle, wheels, kind };
}
const SHAS = [0xd8cbb0, 0xe6e0d2, 0xcdbd9b, 0xbfae8c];
function spawnTruck(x, z, yaw, team, color) {
  color = SHAS[(Math.random() * SHAS.length) | 0];
  const t = { ...makeTruck(color), pos: new THREE.Vector3(x, hAt(x, z), z), yaw, speed: 0, hp: 700, team, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0 };
  trucks.push(t); placeTruck(t, 0); return t;
}
const _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
function placeTruck(t, dt) {
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
  const hf = hAt(t.pos.x + fx * 1.6, t.pos.z + fz * 1.6), hb = hAt(t.pos.x - fx * 1.6, t.pos.z - fz * 1.6);
  const hl = hAt(t.pos.x + fz * .9, t.pos.z - fx * .9), hr = hAt(t.pos.x - fz * .9, t.pos.z + fx * .9);
  t.pos.y = (hf + hb + hl + hr) / 4;
  const pitch = Math.atan2(hb - hf, 3.2), roll = Math.atan2(hl - hr, 1.8);
  t.g.position.copy(t.pos);
  t.g.rotation.set(0, 0, 0); t.g.rotation.order = 'YXZ';
  t.g.rotation.set(pitch, t.yaw, roll);
  t.slope = (hf - hb) / 3.2;
}
function hurtTruck(t, dmg, byPlayer) {
  if (t.wrecked) return;
  t.hp -= dmg; if (byPlayer) t.lastBy = true;
  if (t.hp < 220 && !t.onFire) { t.onFire = true; if (t.team === 'enemy' || player.vehicle === t) say(player.vehicle === t ? 'السيارة تحترق! انزل بسرعة' : t.launcher ? 'منصة العدو تحترق' : 'سيارة العدو تحترق'); }
  if (t.hp <= 0) {
    t.wrecked = true; t.hp = 0;
    t.g.traverse(o => { if (o.isMesh) o.material = mat(0x1c1915); });
    explode(_v.copy(t.pos).setY(t.pos.y + 1.2), t.civ ? 7.5 : 9, t.civ ? 170 : 220, byPlayer);
    for (const n of npcs) if (n.onCar === t && n.alive) hurtNpc(n, 999, byPlayer);
    t.smoke = 20;
    if (t.gunner && t.gunner.alive) hurtNpc(t.gunner, 999, byPlayer);
    if (player.vehicle === t) { exitVehicle(); hurtPlayer(70); }
    if (t.launcher && t.team === 'ally') { feed('العدو دمّر منصة صواريخنا!'); say('خسرنا منصة الصواريخ'); }
    if (t.team === 'enemy') {
      feed(t.launcher ? (byPlayer ? 'دمّرت منصة صواريخ العدو!' : 'تدمير منصة صواريخ العدو!') : t.boss ? 'تفجّرت سيارة قائد المرتزقة!' : byPlayer ? 'دمّرت سيارة رشاش للعدو' : 'تدمير سيارة رشاش للعدو');
      for (const n of npcs) if (n.team === 'enemy' && n.alive && !n.fled && !n.roof && !n.truck && n.pos.distanceTo(t.pos) < 30 && Math.random() < .45) startFlee(n);
    }
  }
}
function truckMount(t, out) { return out.set(0, 2.85, -2.15).applyMatrix4(t.g.matrixWorld); }
function gunnerEye(t, out) { // behind the gun, looking through the shield's window
  const k = t.kind; t.turret.updateWorldMatrix(true, false);
  return out.set(0, k === 'zu' ? .62 : k === 'rkt' ? .95 : .42, k === 'zu' ? -.85 : k === 'rkt' ? -1.5 : -1.05).applyMatrix4(t.turret.matrixWorld);
}

// ================= MARKET STREETS: asphalt, sidewalks, shops, signs, stalls, poles, parked cars =================
const street = { on: false, s0: 0, s1: 0, L: 0, cars: [], shops: [], spots: [], ang: 0 };
function streetPt(s, lat, out = new THREE.Vector2()) {
  const dx = (roadB.x - roadA.x) / street.L, dz = (roadB.y - roadA.y) / street.L;
  return out.set(roadA.x + dx * s + dz * lat, roadA.y + dz * s - dx * lat);
}
function setupStreet() {
  street.L = roadA.distanceTo(roadB);
  street.s1 = street.L - (LV.wallR ? LV.wallR + 14 : LV.rect ? Math.max(LV.rect[0], LV.rect[1]) : LV.innerR + 12);
  street.s0 = Math.max(24, street.s1 - (LV.street || 120));
  street.on = street.s1 - street.s0 > 40;
  street.ang = Math.atan2(roadB.x - roadA.x, roadB.y - roadA.y);
  street.cars.length = 0; street.shops.length = 0; street.spots.length = 0;
}
function inStreet(x, z, pad = 0) {
  if (!street.on) return false;
  const [rd, t] = segDist(x, z, roadA, roadB), s = t * street.L;
  return rd < 17 + pad && s > street.s0 - 6 - pad && s < street.s1 + 6 + pad;
}
const asphaltTex = canvasTexHi(128, 512, (g, w, h) => {
  g.fillStyle = '#4a4a4c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = rnd(55, 95) | 0; g.fillStyle = `rgba(${v},${v},${v + 2},.55)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 2.5), rnd(1, 2.5)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,20,22,${rnd(.08, .22)})`; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(6, 26), rnd(10, 60), rnd(0, 3), 0, PI * 2); g.fill(); }
  // tyre-polished lanes, patch repairs, cracks, sand blown onto the edges
  for (const lx of [w * .3, w * .7]) { const gr = g.createLinearGradient(lx - 14, 0, lx + 14, 0); gr.addColorStop(0, 'rgba(20,20,22,0)'); gr.addColorStop(.5, 'rgba(20,20,22,.22)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); g.fillStyle = gr; g.fillRect(lx - 14, 0, 28, h); }
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '30,30,32' : '95,95,98'},.5)`; g.fillRect(rnd(15, w - 45), rnd(0, h - 60), rnd(14, 34), rnd(20, 60)); }
  g.strokeStyle = 'rgba(18,18,18,.55)'; g.lineWidth = .8;
  for (let i = 0; i < 14; i++) { let x = rnd(0, w), y = rnd(0, h); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += rnd(-6, 6); y += rnd(-3, 12); g.lineTo(x, y); } g.stroke(); }
  for (const [x0, dir] of [[0, 1], [w, -1]]) { const gr = g.createLinearGradient(x0, 0, x0 + dir * 22, 0); gr.addColorStop(0, 'rgba(190,160,115,.55)'); gr.addColorStop(1, 'rgba(190,160,115,0)'); g.fillStyle = gr; g.fillRect(Math.min(x0, x0 + dir * 22), 0, 22, h); }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(185,155,110,${rnd(.1, .35)})`; const e = Math.random() < .5; g.fillRect(e ? rnd(0, 30) : rnd(w - 30, w), rnd(0, h), rnd(1, 3), rnd(1, 3)); }
  // worn paint
  g.fillStyle = 'rgba(235,232,220,.8)'; g.fillRect(5, 0, 4, h); g.fillRect(w - 9, 0, 4, h);
  g.fillStyle = 'rgba(240,236,224,.85)'; for (let y = 0; y < h; y += 128) g.fillRect(w / 2 - 2, y + 20, 4, 70);
  g.fillStyle = 'rgba(74,74,76,.55)'; for (let i = 0; i < 260; i++) g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 4));
});
asphaltTex.anisotropy = 4;
const curbTex = canvasTex(128, 32, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1d1d1d' : '#e8c22a'; g.fillRect(i * 32, 0, 32, h); } g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 300; i++) g.fillRect(rnd(0, w), rnd(0, h), 2, 2); });
const paveTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#a39c90'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = rnd(-14, 14) | 0; g.fillStyle = `rgb(${160 + v},${153 + v},${142 + v})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
  for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(60,50,40,.12)'; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
});
const SHOPS = ['بقالة الخير', 'مطعم السعادة', 'صيدلية الشفاء', 'اتصالات وجوالات', 'مخبز الأمانة', 'ملابس الأناقة', 'بنشر وتغيير زيوت', 'مكتبة النور', 'عسل بلدي', 'بن يمني', 'حلويات الأصيل', 'مفروشات الوطن', 'صرافة الأمين', 'ذهب ومجوهرات', 'أدوات كهربائية', 'خضار وفواكه', 'لحوم طازجة', 'قطع غيار سيارات', 'معرض الأثاث', 'كافتيريا الربيع'];
const SIGNC = [['#b3261e', '#fff'], ['#1f5fa8', '#fff'], ['#0f7a4a', '#fff'], ['#f0c419', '#3a2205'], ['#f4f1ea', '#a8201a'], ['#5b2a86', '#fff'], ['#e3711b', '#fff'], ['#202020', '#f5c518']];
let shopSignN = 0, signMats = null, shutterMats = null, awnMats = null, shopWall = null;
function streetMats() {
  if (signMats) return;
  signMats = SHOPS.map((t, i) => {
    const [bg, fg] = SIGNC[i % SIGNC.length];
    return new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = fg; g.font = '800 64px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText(LV.id === 'anan' && i < 2 ? ['بقالة البراري', 'مجوهرات أبو ربيش'][i] : t, w / 2, h / 2 + 4, w - 40);
      g.fillStyle = 'rgba(0,0,0,.12)'; for (let k = 0; k < 40; k++) g.fillRect(rnd(0, w), rnd(0, h), rnd(4, 30), 2);
    }) });
  });
  shutterMats = ['#7d8790', '#5f7b8a', '#3f6e5a', '#8a8f6a', '#a05a3a', '#6a6f78'].map(c => new THREE.MeshStandardMaterial({ roughness: .55, metalness: .35, map: canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 1.5); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y + 2, w, 1); }
    g.fillStyle = 'rgba(40,25,10,.25)'; for (let i = 0; i < 30; i++) g.fillRect(rnd(0, w), rnd(h * .5, h), rnd(1, 3), rnd(6, 30));
    g.fillStyle = '#2a2a2a'; g.fillRect(w / 2 - 8, h - 10, 16, 5);
  }) }));
  awnMats = [['#c8372d', '#f2efe6'], ['#1f6fb2', '#f2efe6'], ['#2f8a4c', '#f4e9c8'], ['#e2a21c', '#fff'], ['#8a3d8f', '#f1e6f2']].map(([a, b]) => new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide, map: canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, h); } }) }));
  const pal = LV.pal === 'shibam' || LV.pal === 'marib' || LV.pal === 'anan' ? [[176, 136, 96], [196, 160, 118], [214, 196, 168]]
    : LV.pal === 'aden' || LV.pal === 'socotra' ? [[234, 230, 220], [214, 224, 220], [232, 214, 170]]
    : [[214, 200, 176], [196, 190, 182], [226, 216, 196], [190, 176, 150], [206, 214, 200]];
  shopWall = pal.map(base => fmat(facadeTex({ base, streak: true, win: 'small', cols: 2, ww: 26, wh: 30, wy: 40, trim: '#e9e3d6' })));
}
function rotBox(w, h, d, m, x, y, z, a) { const b = box(w, h, d, m, x, y, z); b.rotation.y = a; return b; }
function buildStreet() {
  if (!street.on) {
    // still lay asphalt on the approach road
    laySurface(0, Math.min(street.L - 8, street.L), 3.6, asphaltTex, .14, 8);
    return;
  }
  streetMats();
  const a = street.ang, L = street.L, s0 = street.s0, s1 = street.s1;
  const roadEnd = LV.wallR || LV.rect ? s1 + 8 : L - 10;
  laySurface(0, roadEnd, 3.6, asphaltTex, .14, 8);
  // sidewalks with painted curbs
  const P = new THREE.Vector2(), sideM = new THREE.MeshStandardMaterial({ map: paveTex, roughness: .95 }), curbM = new THREE.MeshStandardMaterial({ map: curbTex, roughness: .8 });
  const cps = checkpointS();
  for (let s = s0; s < s1; s += 4) for (const sd of [-1, 1]) {
    streetPt(s + 2, sd * 4.85, P); const y = hAt(P.x, P.y);
    if (y < seaY + 1) continue;
    rotBox(2.3, .22, 4.02, sideM, P.x, y + .02, P.y, a);
    streetPt(s + 2, sd * 3.72, P); rotBox(.22, .3, 4.02, curbM, P.x, hAt(P.x, P.y) + .06, P.y, a);
  }
  // a planted median with painted curbs down the boulevard
  if (LV.median) for (let s = s0 + 4; s < s1 - 4; s += 16) {
    const Q = streetPt(s + 5, 0), y = hAt(Q.x, Q.y);
    rotBox(1.5, .3, 10, curbM, Q.x, y + .1, Q.y, a); rotBox(1.2, .32, 9.7, sideM, Q.x, y + .12, Q.y, a);
    if (LV.median === 'palm') palm(Q.x, Q.y, rnd(4, 5.5));
    else { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 2.6, 6), mat(0x5a4632)); tr.position.set(Q.x, y + 1.4, Q.y); tr.castShadow = true; scene.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshStandardMaterial({ color: 0x3f6e2c, roughness: .9, flatShading: true })); cr.position.set(Q.x, y + 3.3, Q.y); cr.scale.set(1.2, .85, 1.2); cr.castShadow = true; scene.add(cr); }
  }
  // shops on both sides
  const wallMats = shopWall, up = new THREE.Vector3();
  for (const sd of [-1, 1]) {
    let s = s0 + rnd(2, 6);
    while (s < s1 - 6) {
      const w = rnd(5.5, 8.5), D = rnd(7, 9.5), floors = Math.random() < .55 ? 1 : 2, mid = s + w / 2;
      if (Math.abs(mid - cps) < 11 || Math.random() < .12) { s += w + rnd(2.5, 5); continue; }
      const C = streetPt(mid, sd * (6.3 + D / 2)); const y0g = hAt(C.x, C.y);
      const aw = Math.abs(Math.cos(a)) * D + Math.abs(Math.sin(a)) * w, ad = Math.abs(Math.sin(a)) * D + Math.abs(Math.cos(a)) * w;
      if (y0g < seaY + 1.2 || houses.some(o => !o.shop && Math.abs(o.x - C.x) < (o.w + aw) / 2 + 1 && Math.abs(o.z - C.y) < (o.d + ad) / 2 + 1) || solids.some(sl => C.x > sl.x0 - 3 && C.x < sl.x1 + 3 && C.y > sl.z0 - 3 && C.y < sl.z1 + 3)) { s += w + 2; continue; }
      buildShop(C.x, C.y, w, D, floors, sd, a, mid);
      s += w + (Math.random() < .25 ? rnd(3, 5) : .15);
    }
  }
  // street stalls, umbrellas and goods
  const umb = [0xc8372d, 0x1f6fb2, 0xe2a21c, 0x2f8a4c, 0xd85b9a], fruit = [0xd8452b, 0xf0a51c, 0x6aa63a, 0xe9d24a];
  for (let i = 0; i < 12; i++) {
    const s = rnd(s0 + 6, s1 - 6); if (Math.abs(s - cps) < 12) continue;
    const sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * 5.2), y = hAt(Q.x, Q.y) + .22;
    rotBox(1.6, .8, 1.1, mat(0x6b4a2e), Q.x, y + .4, Q.y, a + rnd(-.2, .2));
    for (let k = 0; k < 5; k++) box(.3, .22, .3, mat(fruit[k % 4]), Q.x + rnd(-.6, .6), y + .9, Q.y + rnd(-.4, .4));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 6), mat(0xdedede)); pole.position.set(Q.x, y + 1.2, Q.y); pole.castShadow = true; scene.add(pole);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.5, .7, 10, 1, true), new THREE.MeshStandardMaterial({ color: umb[i % 5], roughness: .8, side: THREE.DoubleSide }));
    cone.position.set(Q.x, y + 2.55, Q.y); cone.castShadow = true; scene.add(cone);
  }
  // power poles with sagging wires along one side, plus two billboards at the market entrance
  const tops = [];
  for (let s = s0 - 10; s < s1 + 6; s += 24) {
    const Q = streetPt(s, -5.6), y = hAt(Q.x, Q.y);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.11, .16, 9, 7), mat(0x6e6a63)); p.position.set(Q.x, y + 4.5, Q.y); p.castShadow = true; scene.add(p);
    rotBox(.12, .12, 1.8, mat(0x3a3a3a), Q.x, y + 8.6, Q.y, a + PI / 2);
    tops.push(new THREE.Vector3(Q.x, y + 8.6, Q.y));
  }
  const wireM = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  for (let i = 1; i < tops.length; i++) for (const off of [-.7, .7]) {
    const A = tops[i - 1], B = tops[i], pts = [];
    const ox = Math.cos(a) * off, oz = -Math.sin(a) * off;
    for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(new THREE.Vector3(lerp(A.x, B.x, t) + ox, lerp(A.y, B.y, t) - Math.sin(t * PI) * .9, lerp(A.z, B.z, t) + oz)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
  }
  const ads = [['مؤسسة الأمل للتجارة', '#0f5e9c'], ['مستشفى السلام', '#b3261e'], ['جامعة العلوم', '#0f7a4a']];
  for (let i = 0; i < 2; i++) {
    const s = s0 - 4 + i * 30, sd = i ? 1 : -1, Q = streetPt(s, sd * 10.5), y = hAt(Q.x, Q.y);
    const [txt, bg] = ads[(Math.random() * 3) | 0];
    const bm = new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, h - 56, w, 56);
      g.fillStyle = '#fff'; g.font = '800 70px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText(txt, w / 2, 120, w - 30);
      g.fillStyle = bg; g.font = '700 34px Cairo, Tahoma, Arial'; g.fillText('خدمة على مدار الساعة', w / 2, h - 16, w - 30);
    }) });
    for (const o of [-2.2, 2.2]) { const pp = streetPt(s + o, sd * 10.5); const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 6, 6), mat(0x55585c)); p.position.set(pp.x, hAt(pp.x, pp.y) + 3, pp.y); p.castShadow = true; scene.add(p); }
    const b = rotBox(.15, 3, 6.2, mat(0x2a2a2a), Q.x, y + 6.5, Q.y, a);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.8), bm); f.position.set(Q.x - Math.cos(a) * sd * .1, y + 6.5, Q.y + Math.sin(a) * sd * .1); f.rotation.y = a + (sd > 0 ? -PI / 2 : PI / 2); f.rotation.y += PI; scene.add(f);
    const f2 = f.clone(); f2.rotation.y += PI; f2.position.set(Q.x + Math.cos(a) * sd * .1, y + 6.5, Q.y - Math.sin(a) * sd * .1); scene.add(f2);
    b.castShadow = true;
  }
  // parked cars along the curbs (spawned with the level so they can burn and be rebuilt)
  const types = ['sedan', 'taxi', 'van', 'pickup', 'suv', 'sedan', 'van', 'taxi'];
  for (let i = 0, g = 0; i < 14 && g < 200; g++) {
    const s = rnd(s0 + 5, s1 - 5), sd = Math.random() < .5 ? -1 : 1;
    if (Math.abs(s - cps) < 14 || street.cars.some(c => Math.abs(c.s - s) < 6.5 && c.sd === sd)) continue;
    const Q = streetPt(s, sd * 2.35); if (hAt(Q.x, Q.y) < seaY + 1) continue;
    street.cars.push({ s, sd, x: Q.x, z: Q.y, yaw: a + (Math.random() < .5 ? 0 : PI), type: types[i % types.length] }); i++;
  }
  // street fighting positions: sidewalks and the gaps between parked cars
  for (let i = 0; i < 40; i++) { const s = rnd(s0 + 4, s1 - 4), sd = Math.random() < .5 ? -1 : 1, Q = streetPt(s, sd * rnd(4.4, 5.6)); if (Math.abs(s - cps) > 8) street.spots.push([Q.x, Q.y]); }
}
// the checkpoint sits at LV.cp along the road
function checkpointS() { return (LV.cp || .4) * street.L; }
// a road surface (asphalt) draped on the terrain from s=a to s=b
function laySurface(sa, sb, hw, tex, lift, rep) {
  const n = Math.max(2, Math.ceil((sb - sa) / 2)), cols = [-hw, -hw / 2, 0, hw / 2, hw], P = new THREE.Vector2();
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = lerp(sa, sb, i / n);
    for (let j = 0; j < cols.length; j++) { streetPt(s, cols[j], P); pos.push(P.x, hAt(P.x, P.y) + lift, P.y); uv.push(j / (cols.length - 1), s / rep); }
  }
  const C = cols.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < C - 1; j++) { const k = i * C + j; idx.push(k, k + C, k + 1, k + 1, k + C, k + C + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; scene.add(m); return m;
}
function buildShop(x, z, w, D, floors, sd, a, s) {
  const c0 = scene.children.length;
  let y0 = 1e9; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const px = x + Math.cos(a) * u * D / 2 + Math.sin(a) * v * w / 2, pz = z - Math.sin(a) * u * D / 2 + Math.cos(a) * v * w / 2; y0 = Math.min(y0, hAt(px, pz)); }
  y0 -= .5;
  const H = floors * 3.5 + .5, wm = shopWall[(Math.random() * shopWall.length) | 0];
  texBox(D, H, w, wm, roofMat, x, y0 + H / 2, z, 7, 7).rotation.y = a;
  rotBox(D + .35, .28, w + .35, whiteMat, x, y0 + H + .14, z, a); // cornice
  // the face toward the road
  const nx = -sd * Math.cos(a), nz = sd * Math.sin(a), fy = Math.atan2(nx, nz), fx = x + nx * (D / 2 + .03), fz = z + nz * (D / 2 + .03);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * .82, 2.9), shutterMats[(Math.random() * shutterMats.length) | 0]);
  sh.position.set(fx, y0 + .5 + 1.45, fz); sh.rotation.y = fy; sh.receiveShadow = true; scene.add(sh);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(w * .94, 1.15), signMats[LV.id === 'anan' && shopSignN % 3 < 2 ? shopSignN++ % 3 : (shopSignN++, (Math.random() * signMats.length) | 0)]);
  sg.position.set(fx + nx * .05, y0 + 4.05, fz + nz * .05); sg.rotation.y = fy; scene.add(sg);
  if (Math.random() < .55) { const aw = rotBox(1.7, .05, w * .86, awnMats[(Math.random() * awnMats.length) | 0], fx + nx * .8, y0 + 3.3, fz + nz * .8, a); aw.rotateZ(sd * .28); }
  for (let i = c0; i < scene.children.length; i++) scene.children[i].userData.hid = houses.length;
  // collision: small boxes over the rotated footprint
  const top = y0 + H + .28, parts = [];
  for (let u = -D / 2 + 1; u <= D / 2 - .9; u += 1.9) for (let v = -w / 2 + 1; v <= w / 2 - .9; v += 1.9) {
    const px = x + Math.cos(a) * u + Math.sin(a) * v, pz = z - Math.sin(a) * u + Math.cos(a) * v;
    parts.push(addSolid(px, pz, 1.05, 1.05, y0, top));
  }
  const solid = { get y1() { return parts[0].y1; }, set y1(v) { for (const p of parts) p.y1 = v; } };
  const aw = Math.abs(Math.cos(a)) * D + Math.abs(Math.sin(a)) * w, ad = Math.abs(Math.sin(a)) * D + Math.abs(Math.cos(a)) * w;
  const h = { x, z, w: aw * .8, d: ad * .8, top, top0: top, y0, spot: [x, z], solid, cr: [crenels.length, crenels.length], parts: [], col: [200, 190, 170], shop: true };
  houses.push(h); street.shops.push(h);
  return h;
}
// ---- civilian vehicles: sedans, taxis, Hiace minibuses, pickups, Land Cruisers ----
function makeCar(type, color) {
  const g = new THREE.Group(), body = mat(color), dark = mat(0x161616), trim = mat(0xbfc3c6);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1c2a36, roughness: .15, metalness: .6 });
  const wheels = []; let top = 1.5, hw = 1, hl = 2.3, wr = .34, wz = 1.35;
  if (type === 'van') {
    box(1.9, 1.75, 4.8, body, 0, 1.3, 0, g); box(1.92, .32, 4.82, mat(0x1f7a46), 0, 1.15, 0, g);
    box(1.94, .5, 3.4, glass, 0, 1.75, -.55, g); box(1.75, .7, .06, glass, 0, 1.7, 2.41, g).rotation.x = -.15;
    box(1.6, .18, .08, trim, 0, .6, 2.42, g); top = 2.2; hw = 1; hl = 2.45; wz = 1.6; wr = .36;
  } else if (type === 'suv') {
    box(1.9, .85, 4.7, body, 0, .95, 0, g); box(1.82, .7, 2.9, body, 0, 1.72, -.35, g);
    box(1.86, .45, 2.6, glass, 0, 1.75, -.25, g); box(1.7, .5, .06, glass, 0, 1.72, 1.13, g).rotation.x = -.3;
    box(1.4, .5, .25, mat(0x2a2a2a), 0, 1.0, -2.45, g); top = 2.1; hw = 1; hl = 2.4; wr = .4; wz = 1.45;
  } else if (type === 'pickup') {
    box(1.85, .7, 4.9, body, 0, .85, 0, g); box(1.8, .75, 1.6, body, 0, 1.55, .55, g);
    box(1.82, .42, 1.4, glass, 0, 1.6, .55, g); box(1.65, .5, .06, glass, 0, 1.55, 1.37, g).rotation.x = -.35;
    box(1.6, .1, 2.0, dark, 0, 1.22, -1.4, g);
    for (let i = 0; i < 3; i++) box(rnd(.5, .8), rnd(.3, .6), rnd(.5, .8), mat([0x8a6b3e, 0x3d6b8a, 0xb8b0a0][i]), rnd(-.4, .4), 1.45, -1.0 - i * .5, g);
    top = 1.95; hl = 2.5; wr = .38;
  } else { // sedan / taxi
    box(1.78, .62, 4.4, body, 0, .7, 0, g); box(1.62, .58, 2.2, type === 'taxi' ? mat(0xf4f1e8) : body, 0, 1.28, -.15, g);
    box(1.66, .38, 2.0, glass, 0, 1.3, -.15, g); box(1.5, .45, .06, glass, 0, 1.25, .97, g).rotation.x = -.55; box(1.5, .42, .06, glass, 0, 1.25, -1.28, g).rotation.x = .5;
    if (type === 'taxi') box(.5, .18, .25, mat(0xffe14d), 0, 1.66, -.1, g);
    top = 1.6; hl = 2.2; wr = .31; wz = 1.3;
  }
  box(.36, .14, .05, mat(0xfff4d0), -.62, .85, hl + .02, g); box(.36, .14, .05, mat(0xfff4d0), .62, .85, hl + .02, g);
  box(.3, .12, .05, mat(0xb01515), -.66, .9, -hl - .02, g); box(.3, .12, .05, mat(0xb01515), .66, .9, -hl - .02, g);
  const wg = new THREE.CylinderGeometry(wr, wr, .26, 12); wg.rotateZ(PI / 2);
  for (const [x, z] of [[-.88, wz], [.88, wz], [-.88, -wz], [.88, -wz]]) { const w = new THREE.Mesh(wg, dark); w.position.set(x, wr, z); w.castShadow = true; g.add(w); wheels.push(w); }
  const turret = new THREE.Group(), gun = new THREE.Group(), muzzle = new THREE.Object3D(); g.add(turret); turret.add(gun); gun.add(muzzle);
  scene.add(g);
  return { g, turret, gun, muzzle, wheels, box: [hw + .05, top, hl + .1], top };
}
const CAR_COLORS = { sedan: [0xf2f2f0, 0xc9ccd0, 0x2d4a7a, 0x7a1f1f, 0x1d1d1d], taxi: [0xf2c51c], van: [0xf4f4f2, 0xebe8df], pickup: [0xf4f4f2, 0xd8d2c2, 0x8a1d1d, 0x2b3f63], suv: [0xf4f4f2, 0x26292c, 0xb9ad94, 0x8c8f93] };
function spawnCar(c) {
  const cols = CAR_COLORS[c.type] || CAR_COLORS.sedan;
  const t = { ...makeCar(c.type, cols[(Math.random() * cols.length) | 0]), pos: new THREE.Vector3(c.x, hAt(c.x, c.z), c.z), yaw: c.yaw, speed: 0, hp: c.type === 'van' ? 320 : 260, team: 'civ', civ: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0 };
  trucks.push(t); placeTruck(t, 0); return t;
}
// ---- the mercenary commander's black SUV: he rides on the roof and runs when you close in ----
// Land Cruiser 300 model: "2022-toyota-land-cruiser-300-vxr" by 007 (sketchfab.com/tangwang920), CC BY 4.0; interior, engine and badges removed, simplified
// Land Cruiser 79 pickup: "Toyota Land Cruiser 2016 شاص 76" by DR1KING100K (sketchfab.com/DR1KING100K), CC BY 4.0; rims, badge and textures removed, simplified, repainted
let shasModel = null;
const shasMats = (() => {
  const S = (c, r = .6, m = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const glass = S(0x1b2630, .08, .6), tyre = S(0x1a1a1a, .95, 0), trim = S(0x2b2b2b, .7, .1), metal = S(0x9a9a95, .35, .7);
  return { _: trim, window_glass: glass, back_glass: glass, glass, material_10: tyre, vehicle_generic_5tyrewallblack: tyre, vehicle_generic_434tyrewallblack: S(0xe2e2dc, .5, .3),
    dinghyblack: S(0x2a2a27, .85, .05), chrome: metal, SILVER: metal, iT_mattmetal__PAINT_4: metal, red_3dad: S(0xa01010, .4, .1), RED_7ZAM: S(0xa01010, .4, .1),
    HEADLIGHT_ORANGE: S(0xe08a20, .4, .1), material: S(0x8a7a5c, .9, 0), carpaint: S(0xc9b48c) };
})();
const shasReady = import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/shas.glb', g => {
  const root = g.scene, bb = new THREE.Box3().setFromObject(root), k = 5.3 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k + .04);
  shasModel = new THREE.Group(); shasModel.add(root); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
// old camo Hilux technical: "TOYOTA DO AFEGANISTÃO (LOW POLY)" by lm9241221 (sketchfab.com/lm9241221), CC BY 4.0; its fixed gun and ground disc removed
// first-person AKM: "AK-47" by Lokeig (sketchfab.com/lokeig), CC BY-NC 4.0 (free, non-commercial use only); normal map dropped
let akModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/ak.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // the model's barrel points along +x; the view model's points along -z
  r.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material.side = THREE.FrontSide; } });
  akModel = new THREE.Group(); akModel.add(r); akModel.updateMatrixWorld(true);
  if (player.weapons?.length && curW().def.kind === 'ak') buildViewModel('ak');
})).catch(() => {});
// first-person SVD: "SVD 63 - Dragunov" by Lokeig (sketchfab.com/lokeig), CC BY-NC 4.0 (free, non-commercial use only); spare scope removed, textures downsized
// first-person M4A1: "M4A1 01 FBX" by Jeyhun1985 (sketchfab.com/Jeyhun1985), CC BY 4.0; sling removed, mesh simplified
let m4Model = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/m4.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) { o.castShadow = false; const c = o.material.color; if (c.r + c.g + c.b < .05) c.setHex(0x1c1d1f); o.material.roughness = .5; o.material.metalness = .45; } });
  m4Model = new THREE.Group(); m4Model.add(r); m4Model.updateMatrixWorld(true);
  if (player.weapons?.length && curW().def.kind === 'm4') buildViewModel('m4');
})).catch(() => {});
// first-person machine gun: "M60 Machine Gun - Vietnam War" by Kingy (sketchfab.com/kingy), CC BY-NC 4.0 (free, non-commercial use only); display copy removed, textures downsized
let m60Model = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/m60.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  m60Model = new THREE.Group(); m60Model.add(r); m60Model.updateMatrixWorld(true);
  if (WEAPONS.pkm) WEAPONS.pkm.name = 'رشاش إم 60';
  if (player.weapons?.length && curW().def.kind === 'pkm') { buildViewModel('pkm'); $('wn').textContent = curW().def.name; }
})).catch(() => {});
// RPG-7: "RPG 7 ( Free Model )" by javadbayat (sketchfab.com/javadbayat), CC BY 4.0; LAW: "LAW Light Anti-Tank weapon M72" by Vziuh (sketchfab.com/Vziuh), CC BY 4.0
// (the LAW scene's closed copy removed; both converted and downsized)
let rpgModel = null, lawModel = null;
for (const [file, set, rot, kind] of [['models/rpg.glb', m => rpgModel = m, PI / 2, 'rpg'], ['models/law.glb', m => lawModel = m, PI, 'law']])
  import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load(file, gl => {
    const r = gl.scene; r.rotation.y = rot;
    r.traverse(o => { if (o.isMesh) o.castShadow = false; });
    const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true); set(m);
    if (player.weapons?.length && curW().def.kind === kind) buildViewModel(kind);
  })).catch(() => {});
// .50 cal sniper: "Palestinian Ghoul Sniper" by Ahmad Qasem (sketchfab.com/ahmadqasem), CC BY 4.0; textures downsized
let amrModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/amr.glb', gl => {
  const r = gl.scene; r.rotation.y = PI / 2;                     // barrel along +x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  amrModel = new THREE.Group(); amrModel.add(r); amrModel.updateMatrixWorld(true);
  if (player.weapons?.length && curW().def.kind === 'amr') buildViewModel('amr');
})).catch(() => {});
let svdModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/svd.glb', gl => {
  const r = gl.scene; r.rotation.y = -PI / 2;                    // barrel along -x in the model
  r.traverse(o => { if (o.isMesh) o.castShadow = false; });
  svdModel = new THREE.Group(); svdModel.add(r); svdModel.updateMatrixWorld(true);
  if (player.weapons?.length && curW().def.kind === 'sn') buildViewModel('sn');
})).catch(() => {});
let hiluxModel = null;
const hiluxReady = import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/hilux.glb', g => {
  const root = g.scene, bb = new THREE.Box3().setFromObject(root), k = 5.0 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
  hiluxModel = new THREE.Group(); hiluxModel.add(root); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
let suvModel = null;
// loaded on demand: where the loader or the model is unavailable the game simply runs without the SUV
const suvReady = import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/suv.glb', g => {
  const root = g.scene, glass = new THREE.MeshStandardMaterial({ color: 0x0d1418, roughness: .05, metalness: .7 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x101113, roughness: .28, metalness: .55 });
  root.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true;
    const n = o.material.name || '';
    if (/1350010001/.test(n)) o.material = paint;
    else if (/Glass_011/.test(n)) o.material = glass;
    else { o.material.transparent = /Light/.test(n); o.material.opacity = 1; o.material.alphaTest = /Grid|Rim/.test(n) ? .4 : 0; o.material.depthWrite = true; }
  });
  const bb = new THREE.Box3().setFromObject(root), k = 4.98 / (bb.max.z - bb.min.z);
  root.scale.setScalar(k); root.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k);
  suvModel = new THREE.Group(); suvModel.add(root); ok(true);
}, undefined, () => ok(false)))).catch(() => false);
let boss = null;
// ---- ballistic missile launchers on both sides: "Iskander-M (low-poly)" by Inmate (sketchfab.com/Inmate3108), CC BY 4.0 ----
let iskModel = null;
const iskReady = import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new Promise(ok => new GLTFLoader().load('models/isk.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = 13 / (bb.max.z - bb.min.z);
  m.scale.setScalar(k); m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m);
  r.position.set(-(bb.min.x + bb.max.x) / 2 / k, -bb.min.y / k, -(bb.min.z + bb.max.z) / 2 / k); m.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(m);
  r.traverse(o => { if (o.isMesh && new THREE.Box3().setFromObject(o).max.y > bb.max.y * .85) o.userData.missile = true; });
  iskModel = m; ok(true);
}, undefined, () => ok(false)))).catch(() => false);
const launchers = [], missiles = [];
function spawnLaunchers() {
  if (!iskModel) return;
  for (const s of missiles) scene.remove(s.m); missiles.length = 0;
  launchers.length = 0;
  const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize();
  const free = (x, z) => Math.abs(x) < PLAY - 15 && Math.abs(z) < PLAY - 15 && hAt(x, z) > seaY + .5
    && !solids.some(o => x > o.x0 - 9 && x < o.x1 + 9 && z > o.z0 - 9 && z < o.z1 + 9)
    && !trucks.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 12)
    && Math.abs(hAt(x + dir.x * 6, z + dir.y * 6) - hAt(x - dir.x * 6, z - dir.y * 6)) < 2.2 && Math.abs(hAt(x + dir.y * 3, z - dir.x * 3) - hAt(x - dir.y * 3, z + dir.x * 3)) < 1.4;
  for (const [team, bx, bz, r0, r1] of [['enemy', village.x, village.z, 55, 90], ['ally', startPos.x, startPos.z, -24, -14]]) {
    let x = null, z = null;
    for (let i = 0; i < 400 && x === null; i++) {
      const f = rnd(r0, r1) * (i < 200 ? 1 : 1.3), side = rnd(-1, 1) * (team === 'ally' ? 14 : 30) * (1 + i / 200);
      const px = bx + dir.x * f + dir.y * side, pz = bz + dir.y * f - dir.x * side;
      if (free(px, pz)) { x = px; z = pz; }
    }
    if (x === null) continue;
    const g = iskModel.clone(true); scene.add(g);
    const mis = []; g.traverse(o => { if (o.userData.missile) mis.push(o); });
    const t = { g, wheels: [], turret: new THREE.Object3D(), gun: new THREE.Object3D(), muzzle: new THREE.Object3D(), pos: new THREE.Vector3(x, hAt(x, z), z),
      yaw: Math.atan2(dir.x, dir.y) + (team === 'enemy' ? PI : 0) + rnd(-.3, .3), speed: 0, hp: 750, team, launcher: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0,
      box: [1.5, 3.4, 6.4], top: 3.4, mis, misT: rnd(22, 32), reloadT: 0, revealed: false };
    trucks.push(t); launchers.push(t); placeTruck(t, 0); t.g.updateMatrixWorld(true);
  }
}
function missileMesh() {
  const g = new THREE.Group(), c = new THREE.MeshStandardMaterial({ color: 0x3c4434, roughness: .6, metalness: .3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, 5.4, 12), c); body.rotation.x = PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.46, 1.8, 12), c); nose.rotation.x = PI / 2; nose.position.z = 3.6; g.add(nose);
  for (let k = 0; k < 4; k++) { const f = box(.06, 1.1, 1.1, c, 0, 0, -2.4, g); f.rotation.z = k * PI / 2; f.position.set(Math.sin(k * PI / 2) * .7, Math.cos(k * PI / 2) * .7, -2.3); }
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffb04a, blending: THREE.AdditiveBlending, depthWrite: false })); fl.scale.set(2.6, 2.6, 1); fl.position.z = -3.3; g.add(fl);
  scene.add(g); return g;
}
function launchMissile(L, T, byPlayer) {
  const S = new THREE.Vector3(0, 9.5, -5.2).applyMatrix4(L.g.matrixWorld);
  const hid = L.mis.find(m => m.visible); if (hid) hid.visible = false;
  if (!L.mis.some(m => m.visible)) L.reloadT = 30;
  const dist = Math.hypot(T.x - S.x, T.z - S.z), H = clamp(dist * .38, 90, 240), ft = clamp(dist / 60, 6, 12);
  const m = missileMesh(); m.position.copy(S);
  missiles.push({ m, S: S.clone(), T: T.clone(), H, ft, t: 0, byPlayer, team: L.team });
  for (let i = 0; i < 22; i++) puff(_v.copy(S).add(new THREE.Vector3(rnd(-3, 3), rnd(-8, 0), rnd(-3, 3))), { color: i % 3 ? 0xd9d0c2 : 0xb7ab98, size: rnd(2.5, 4.5), life: rnd(2.5, 4.5), grow: 3, op: .6, vel: new THREE.Vector3(rnd(-2, 2), rnd(0, 3), rnd(-2, 2)) });
  for (let i = 0; i < 8; i++) puff(_v.copy(S).add(new THREE.Vector3(rnd(-1, 1), rnd(-4, 0), rnd(-1, 1))), { color: 0xffa040, size: rnd(1.5, 3), life: .5, add: true });
  const pd = camera.position.distanceTo(S); sfx('boom', pd, 1.5); setTimeout(() => sfx('jet', pd, .8), 200); shake = Math.max(shake, clamp(1 - pd / 120, 0, .6));
}
function updateMissiles(dt) {
  for (let i = missiles.length - 1; i >= 0; i--) {
    const s = missiles[i]; s.t += dt; const u = Math.min(1, s.t / s.ft);
    const p = new THREE.Vector3().lerpVectors(s.S, s.T, u); p.y += s.H * 4 * u * (1 - u);
    if (p.distanceToSquared(s.m.position) > 1e-6) s.m.lookAt(p);
    s.m.position.copy(p);
    if (Math.random() < dt * 45) puff(_v.copy(p), { color: 0xd6cdbf, size: rnd(1.4, 2.4), life: rnd(2, 3.5), grow: 2.4, op: .45 });
    if (!s.byPlayer && s.ft - s.t < 5 && Math.random() < dt * 10) puff(_v.copy(s.T).add(new THREE.Vector3(rnd(-.4, .4), .5, rnd(-.4, .4))), { color: 0xd8342a, size: 2, life: 2.5, grow: 3, op: .75, vel: new THREE.Vector3(rnd(-.4, .4), 2.2, rnd(-.4, .4)) });
    if (!s.byPlayer && !s.warn2 && s.ft - s.t < 3) { s.warn2 = true; if (player.pos.distanceTo(s.T) < 30) say('الصاروخ سيسقط عندك! ابتعد الآن'); }
    if (u >= 1) { explode(s.T.clone().setY(hAt(s.T.x, s.T.z) + .5), 15, 300, s.byPlayer, true); scene.remove(s.m); missiles.splice(i, 1); }
  }
}
function updateLaunchers(dt) {
  if (player.misCd > 0) player.misCd -= dt;
  const P = player.vehicle ? player.vehicle.pos : player.pos;
  for (const L of launchers) {
    if (L.wrecked) continue;
    if (L.reloadT > 0 && (L.reloadT -= dt) <= 0) for (const m of L.mis) m.visible = true;
    if (L.team !== 'enemy') continue;
    const d = Math.hypot(P.x - L.pos.x, P.z - L.pos.z);
    if (d > 650 || d < 50 || !L.mis.some(m => m.visible)) continue;
    if ((L.misT -= dt) > 0) continue;
    L.misT = rnd(40, 55);
    const ally = launchers.find(o => o.team === 'ally' && !o.wrecked);
    const T = ally && Math.random() < .3 ? ally.pos.clone().add(new THREE.Vector3(rnd(-8, 8), 0, rnd(-8, 8))) : P.clone().add(new THREE.Vector3(rnd(-14, 14), 0, rnd(-14, 14)));
    T.y = hAt(T.x, T.z);
    launchMissile(L, T, false); L.revealed = true;
    feed('⚠️ منصة العدو أطلقت صاروخًا باليستيًا! ابتعد عن الدخان الأحمر');
    say('صاروخ قادم! ابتعد عن الدخان الأحمر');
  }
}
// ---- FPV suicide drones: "FPV-dron_NonStop" by Viktor_ (sketchfab.com/Viktor.Zhuravlev), CC BY 4.0; mesh simplified ----
let fpvModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/fpv.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = .9 / (bb.max.x - bb.min.x); m.scale.setScalar(k); m.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(m); r.position.sub(bb.getCenter(new THREE.Vector3()).divideScalar(k));
  fpvModel = m;
})).catch(() => {});
const drones = [];
function makeDrone() {
  let g;
  if (fpvModel) g = fpvModel.clone(true);
  else { g = new THREE.Group(); const dk = mat(0x1d1f1b); box(.55, .03, .06, dk, 0, 0, 0, g).rotation.y = PI / 4; box(.55, .03, .06, dk, 0, 0, 0, g).rotation.y = -PI / 4; box(.12, .1, .2, mat(0x2a6fb0), 0, .07, 0, g); }
  const w = new THREE.Group(); w.add(g); scene.add(w); return w;
}
function spawnDrone(team, from, tgt) {
  const g = makeDrone(); g.position.copy(from);
  const d = { g, pos: g.position, vel: new THREE.Vector3(0, 2, 0), team, tgt, life: team === 'ally' ? 32 : 45, dead: false, buzz: 0 };
  drones.push(d); return d;
}
function downDrone(d, byPlayer) {
  if (d.dead) return; d.dead = true;
  if (player.drone === d) endDrone();
  scene.remove(d.g); drones.splice(drones.indexOf(d), 1);
  explode(d.pos.clone(), 3.2, 60, byPlayer, false);
  for (let i = 0; i < 6; i++) puff(_v.copy(d.pos), { color: 0x2a2622, size: rnd(.3, .6), life: rnd(1, 2), grow: 1.5, op: .8, vel: new THREE.Vector3(rnd(-3, 3), rnd(-4, 1), rnd(-3, 3)) });
}
function blowDrone(d) {                                  // reached its target: full warhead
  if (d.dead) return; d.dead = true;
  if (player.drone === d) endDrone();
  scene.remove(d.g); drones.splice(drones.indexOf(d), 1);
  explode(d.pos.clone(), d.team === 'ally' ? 6.5 : 5, d.team === 'ally' ? 320 : 150, d.team === 'ally', true);
}
// a shot along o + d*t (t < maxT) that passes a drone brings it down
function shootDrones(o, d, maxT, byPlayer) {
  for (const dr of drones) {
    if (dr === player.drone) continue;
    _b.copy(dr.pos).sub(o); const t = _b.dot(d); if (t < 0 || t > maxT) continue;
    if (_b.addScaledVector(d, -t).length() < .75) { downDrone(dr, byPlayer); if (byPlayer && dr.team === 'enemy') { feed('أسقطت درون العدو في الجو!'); crossHitT = .12; } return true; }
  }
  return false;
}
function endDrone() {
  const d = player.drone; if (!d) return;
  player.drone = null; canvas.style.filter = ''; $('dronehud')?.classList.add('hide');
  camera.position.set(player.pos.x, player.pos.y + 1.62, player.pos.z);
  if (d.homeYaw != null) { player.yaw = d.homeYaw; player.pitch = d.homePitch; }
}
function callDrone() {
  $('air').classList.add('hide');
  if (player.drone) return;
  if (player.vehicle) return say('انزل من السيارة أولًا');
  if (player.droneCd > 0) return say('الدرون جاهز بعد ' + Math.ceil(player.droneCd) + ' ثانية');
  const f = camDir(new THREE.Vector3());
  const d = spawnDrone('ally', eyePos(new THREE.Vector3()).addScaledVector(f, 1.2).add(new THREE.Vector3(0, .6, 0)), null);
  d.vel.copy(f).multiplyScalar(8); d.homeYaw = player.yaw; d.homePitch = player.pitch;
  player.drone = d; player.droneCd = 35; player.ads = false; d.g.visible = false;
  if (!$('dronehud')) { const e = document.createElement('div'); e.id = 'dronehud'; e.style.cssText = 'position:absolute;left:50%;top:70px;transform:translateX(-50%);color:#9dff8a;font-weight:800;font-size:15px;text-shadow:0 1px 3px #000;pointer-events:none;z-index:5'; $('hud').appendChild(e); }
  $('dronehud').classList.remove('hide');
  say(isTouch ? 'أنت تقود الدرون: وجّهه بالسحب، وزر الإطلاق للتفجير' : 'أنت تقود الدرون: وجّهه بالفأرة، والنقر للتفجير');
}
function updateDrones(dt) {
  if (player.droneCd > 0) player.droneCd -= dt;
  // the enemy sends a suicide drone now and then while their side still fights
  if ((player.edT = (player.edT ?? rnd(30, 45)) - dt) <= 0) {
    player.edT = rnd(28, 45);
    const P = player.vehicle ? player.vehicle.pos : player.pos;
    if (npcs.some(n => n.team === 'enemy' && n.alive) && Math.hypot(P.x - village.x, P.z - village.z) < 420 && drones.filter(d => d.team === 'enemy').length < 2) {
      const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize(), side = rnd(-40, 40), f = rnd(40, 80);
      const x = village.x + dir.x * f + dir.y * side, z = village.z + dir.y * f - dir.x * side;
      const allies = npcs.filter(n => n.team === 'ally' && n.alive);
      const tgt = Math.random() < .7 || !allies.length ? player : allies[Math.random() * allies.length | 0];
      spawnDrone('enemy', new THREE.Vector3(x, hAt(x, z) + 30, z), tgt);
      feed('⚠️ درون انتحاري للعدو يقترب! صوّب عليه وأسقطه'); say('درون قادم! أسقطه');
    }
  }
  for (let i = drones.length - 1; i >= 0; i--) {
    const d = drones[i]; d.life -= dt;
    const gy = hAt(d.pos.x, d.pos.z);
    if (d === player.drone) {
      const f = camDir(_d), sp = clamp(24 - input.my * 10, 12, 34);
      d.vel.lerp(f.multiplyScalar(sp), Math.min(1, dt * 4));
      $('dronehud').textContent = 'درون · البطارية ' + Math.max(0, Math.ceil(d.life)) + ' · ' + Math.round(d.pos.y - gy) + ' م';
      if (!player.alive) { endDrone(); }
    } else if (d.team === 'enemy') {
      if (d.tgt !== player && !(d.tgt && d.tgt.alive)) d.tgt = player;
      const aim = tgtPos(d.tgt, _b), hd = Math.hypot(aim.x - d.pos.x, aim.z - d.pos.z);
      if (hd > 22) aim.y = Math.max(aim.y, gy) + 12;
      const want = aim.sub(d.pos).normalize().multiplyScalar(hd > 22 ? 21 : 25);
      d.vel.lerp(want, Math.min(1, dt * 2.2));
      if ((d.buzz -= dt) <= 0) { d.buzz = .5; const dd = camera.position.distanceTo(d.pos); if (dd < 90) sfx('gun', dd, .25, [2200, .45, .15]); }
      // allies near the drone try to shoot it down
      for (const n of npcs) if (n.team === 'ally' && n.alive && n.pos.distanceTo(d.pos) < 45 && Math.random() < dt * .12) { tracer(_a.set(n.pos.x, n.pos.y + 1.4, n.pos.z), d.pos, .02); downDrone(d, false); feed(n.name + ' أسقط درون العدو'); break; }
      if (d.dead) continue;
    } else {                                              // our drone whose pilot let go: keep flying straight
    }
    d.pos.addScaledVector(d.vel, dt);
    if (d.vel.lengthSq() > .01) { d.g.rotation.order = 'YXZ'; d.g.rotation.set(-clamp(d.vel.y / 30, -.6, .6) - .25, Math.atan2(d.vel.x, d.vel.z), 0); }
    // impact: ground, buildings, vehicles, people (our drone hits enemies; theirs hits us)
    let hit = d.pos.y < gy + .35 || d.life <= 0 || Math.abs(d.pos.x) > PLAY || Math.abs(d.pos.z) > PLAY;
    if (!hit) for (const o of solids) if (d.pos.x > o.x0 && d.pos.x < o.x1 && d.pos.z > o.z0 && d.pos.z < o.z1 && d.pos.y < (o.y1 ?? 99)) { hit = true; break; }
    if (!hit) for (const t of trucks) if (!t.wrecked && _v.copy(t.pos).setY(t.pos.y + 1.3).distanceTo(d.pos) < (t.launcher ? 4 : 2.6) && (d.team === 'ally' ? t.team === 'enemy' : t.team !== 'enemy')) { hit = true; break; }
    if (!hit) for (const n of npcs) if (n.alive && (d.team === 'ally' ? n.team === 'enemy' : n.team === 'ally') && _v.set(n.pos.x, n.pos.y + 1, n.pos.z).distanceTo(d.pos) < 1.8) { hit = true; break; }
    if (!hit && d.team === 'enemy' && _v.set(player.pos.x, player.pos.y + 1, player.pos.z).distanceTo(d.pos) < 1.9) hit = true;
    if (hit) blowDrone(d);
  }
}
function callMissile() {
  $('air').classList.add('hide');
  const L = launchers.find(o => o.team === 'ally' && !o.wrecked);
  if (!L) return say(launchers.length ? 'منصة صواريخنا مدمّرة' : 'لا توجد منصة صواريخ في هذه المرحلة');
  if (player.misCd > 0) return say('الصاروخ جاهز بعد ' + Math.ceil(player.misCd) + ' ثانية');
  if (!L.mis.some(m => m.visible)) return say('المنصة تعيد التذخير');
  const E = launchers.find(o => o.team === 'enemy' && !o.wrecked);
  let T = aimGround();
  if (E && E.revealed && (!T || T.distanceTo(E.pos) < 60)) T = E.pos.clone();
  if (!T) return say(E ? 'صوّب على الأرض لتحديد الهدف، أو انتظر حتى تكشف منصة العدو' : 'صوّب على الأرض لتحديد الهدف');
  if (T.distanceTo(player.pos) < 30) return say('الهدف قريب جدًا منك!');
  T.add(new THREE.Vector3(rnd(-3, 3), 0, rnd(-3, 3))); T.y = hAt(T.x, T.z);
  launchMissile(L, T, true); player.misCd = 40;
  say(E && T.distanceTo(E.pos) < 12 ? 'أُطلق الصاروخ على منصة العدو' : 'أُطلق الصاروخ');
}
function spawnBoss() {
  if (!suvModel || boss) return;
  let x = village.x, z = village.z;
  for (let i = 0; i < 300; i++) {
    const a = rnd(0, PI * 2), r = rnd(14, 40), px = village.x + Math.cos(a) * r, pz = village.z + Math.sin(a) * r;
    if (solids.some(o => px > o.x0 - 4 && px < o.x1 + 4 && pz > o.z0 - 4 && pz < o.z1 + 4) || trucks.some(o => Math.hypot(o.pos.x - px, o.pos.z - pz) < 7)) continue;
    x = px; z = pz; break;
  }
  const g = suvModel.clone(true); scene.add(g);
  const t = { g, wheels: [], turret: new THREE.Object3D(), gun: new THREE.Object3D(), muzzle: new THREE.Object3D(), pos: new THREE.Vector3(x, hAt(x, z), z), yaw: rnd(0, PI * 2), speed: 0, hp: 900, team: 'enemy', boss: true, gunner: null, wrecked: false, heat: 0, fireCd: 0, aimYaw: 0, aimPitch: 0, fireT: 0, box: [1.0, 1.95, 2.5], top: 1.95 };
  trucks.push(t); placeTruck(t, 0);
  // the leader drives, a bodyguard rides beside him; both sit inside (hidden) and die with the car, or by shots through the glass
  const n = spawnNpc('enemy', 'merc', x, z, { y: t.pos.y + 1, name: 'قائد المرتزقة' });
  n.name = 'قائد المرتزقة'; n.onCar = t; n.boss = true; n.inside = [.42, .45, .25]; n.hp = n.mhp = 420; n.acc *= 1.2; n.g.visible = false;
  const gd = spawnNpc('enemy', 'merc', x, z, { y: t.pos.y + 1 }); gd.name = 'حارس القائد'; gd.onCar = t; gd.inside = [-.42, .45, .25]; gd.hp = gd.mhp = 160; gd.g.visible = false;
  boss = t; t.rider = n;
}
function bossDrive(t, dt) {
  const P = player.vehicle ? player.vehicle.pos : player.pos, d = Math.hypot(P.x - t.pos.x, P.z - t.pos.z), n = t.rider;
  if (!t.run && (d < 110 || (n && n.alerted) || t.hp < 900)) { t.run = true; feed('قائد المرتزقة يهرب بسيارته! طارده'); say('القائد يهرب! لحّقوه'); }
  if (!t.run || !n || !n.alive) { t.speed *= 1 - dt * 1.5; if (Math.abs(t.speed) > .05) moveVehicle(t, dt); return; }
  // run away from the player; slide along the map edge instead of stopping there
  let ax = t.pos.x - P.x, az = t.pos.z - P.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
  let tx = t.pos.x + ax * 70, tz = t.pos.z + az * 70;
  if (Math.abs(tx) > PLAY - 25) tx = Math.sign(tx) * (PLAY - 25), tz += (t.side || (t.side = Math.random() < .5 ? 1 : -1)) * 60;
  if (Math.abs(tz) > PLAY - 25) tz = Math.sign(tz) * (PLAY - 25), tx += (t.side || 1) * 60;
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; t.side = -(t.side || 1); }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += .9 * dt; }
  else {
    const want = d < 40 ? 17 : d > 200 ? 8 : 14, dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.6 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    t.speed += clamp(want * (Math.abs(dy) > 1.2 ? .55 : 1) - t.speed, -12 * dt, 7 * dt);
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
// ---- enemy technicals that patrol, chase and flee along the road ----
function moveVehicle(t, dt) {
  let nx = t.pos.x + Math.sin(t.yaw) * t.speed * dt, nz = t.pos.z + Math.cos(t.yaw) * t.speed * dt;
  let blocked = Math.abs(nx) > PLAY || Math.abs(nz) > PLAY || hAt(nx, nz) < seaY - .3;
  for (const s of solids) if (nx > s.x0 - 1.4 && nx < s.x1 + 1.4 && nz > s.z0 - 1.4 && nz < s.z1 + 1.4 && t.pos.y < s.y1 - 1) { blocked = true; break; }
  for (const o of trucks) if (o !== t && Math.hypot(o.pos.x - nx, o.pos.z - nz) < 3.6) { blocked = true; if (o.civ && Math.abs(t.speed) > 7 && !o.wrecked) hurtTruck(o, Math.abs(t.speed) * 6, false); break; }
  if (blocked) { t.speed *= -.25; t.stuck = (t.stuck || 0) + dt; } else { t.pos.x = nx; t.pos.z = nz; t.stuck = Math.max(0, (t.stuck || 0) - dt * .5); }
  for (const w of t.wheels) w.rotation.x += t.speed * dt / .42;
  // run-over
  if (!player.vehicle && player.alive && Math.abs(t.speed) > 5 && Math.hypot(player.pos.x - t.pos.x, player.pos.z - t.pos.z) < 2.6 && (t.hitCd || 0) <= 0) { hurtPlayer(40); t.hitCd = 1.2; shake = Math.max(shake, .6); }
  t.hitCd = (t.hitCd || 0) - dt;
}
function aiDrive(t, dt) {
  const P = player.vehicle ? player.vehicle.pos : player.pos, d = Math.hypot(P.x - t.pos.x, P.z - t.pos.z);
  t.seeT = (t.seeT || 0) - dt;
  if (t.seeT <= 0) { t.seeT = .5; t.sees = d < 75 || (d < 170 && los(_a.set(t.pos.x, t.pos.y + 2.4, t.pos.z), _c.set(P.x, P.y + 1.5, P.z))); if (t.sees) t.alert = 8; }
  t.alert = (t.alert || 0) - dt;
  let tx, tz, want;
  if (t.hp < 280) { // flee away from the player
    const ax = t.pos.x - P.x, az = t.pos.z - P.z, l = Math.hypot(ax, az) || 1;
    tx = clamp(t.pos.x + ax / l * 60, -PLAY + 20, PLAY - 20); tz = clamp(t.pos.z + az / l * 60, -PLAY + 20, PLAY - 20); want = 14;
    if (!t.fledSaid && d < 150) { t.fledSaid = true; feed('سيارة العدو تهرب! طاردها'); }
  } else if (t.alert > 0) { // chase: circle the player at fighting range
    t.orb = (t.orb || (Math.random() < .5 ? 1 : -1));
    const ang = Math.atan2(t.pos.z - P.z, t.pos.x - P.x) + t.orb * .55, R = player.vehicle ? 22 : 30;
    tx = clamp(P.x + Math.cos(ang) * R, -PLAY + 15, PLAY - 15); tz = clamp(P.z + Math.sin(ang) * R, -PLAY + 15, PLAY - 15); want = d > 60 ? 13 : 8;
  } else { // patrol up and down the road
    const ends = [Math.max(20, street.s0 - 30), Math.min(street.L - 25, (street.on ? street.s1 : street.L * .7))];
    const Q = streetPt(ends[t.wp || 0], (t.wp ? 1.8 : -1.8));
    tx = Q.x; tz = Q.y; want = 7;
    if (Math.hypot(tx - t.pos.x, tz - t.pos.z) < 8) t.wp = t.wp ? 0 : 1;
  }
  if (t.stuck > .8) { t.rev = 1.1; t.stuck = 0; }
  if (t.rev > 0) { t.rev -= dt; t.speed = Math.max(t.speed - 14 * dt, -5); t.yaw += (t.orb || 1) * .9 * dt; }
  else {
    const dy = Math.atan2(Math.sin(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw), Math.cos(Math.atan2(tx - t.pos.x, tz - t.pos.z) - t.yaw));
    t.yaw += clamp(dy, -1, 1) * 1.5 * dt * clamp(Math.abs(t.speed) / 5, .35, 1);
    const tgt = want * (Math.abs(dy) > 1.2 ? .55 : 1);
    t.speed += clamp(tgt - t.speed, -12 * dt, 6 * dt);
  }
  t.speed -= t.slope * 9.8 * .4 * dt;
  moveVehicle(t, dt);
}
// ---- decorative palms, farm fields and the national flag ----
const palmTrunk = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 1 }), palmLeaf = new THREE.MeshStandardMaterial({ color: 0x4f7a32, roughness: .9, side: THREE.DoubleSide, flatShading: true });
function palm(x, z, h) {
  const y = hAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(.17, .27, h, 6), palmTrunk); tr.position.y = h / 2; tr.castShadow = true; g.add(tr);
  const fg = new THREE.PlaneGeometry(.7, 3.2, 1, 3); fg.translate(0, 1.6, 0); const pa = fg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, -Math.pow(pa.getY(i) / 3.2, 2) * 1.4); fg.computeVertexNormals();
  for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(fg, palmLeaf); f.position.y = h; f.rotation.set(0, k / 9 * PI * 2 + rnd(-.2, .2), 0); f.rotateX(-rnd(.7, 1.1)); f.castShadow = true; g.add(f); }
  g.updateMatrixWorld(true); for (const c of g.children.slice()) scene.attach(c); scene.remove(g);
}
const fieldTex = [canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6f8f3a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(40,60,20,.45)'; g.fillRect(0, y, w, 3); } for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${120 + rnd(-30, 30)},${150 + rnd(-30, 30)},60,.5)`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }),
  canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a7a55'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(200,170,130,.3)'; g.fillRect(0, y + 4, w, 2); } })];
const fieldMats = fieldTex.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
function fieldPatch(x, z, w, d, ang, kind) {
  if (Math.abs(x) > PLAY + 40 || Math.abs(z) > PLAY + 40) return;
  const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 3), Math.ceil(d / 3)); g.rotateX(-PI / 2); g.rotateY(ang);
  const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, hAt(x + pa.getX(i), z + pa.getZ(i)) + .08);
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 8, uv.getY(i) * d / 8);
  const m = new THREE.Mesh(g, fieldMats[kind]); m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m);
}
// old-city paving: irregular basalt and limestone flags from a jittered grid (seamless), dust in the joints
const paveYellow = canvasTexHi(256, 256, (g, w, h) => {
  g.fillStyle = '#6a5a44'; g.fillRect(0, 0, w, h);
  const N = 8, cs = w / N, C = [];
  for (let j = 0; j < N; j++) { C[j] = []; for (let i = 0; i < N; i++) C[j][i] = [rnd(-.28, .28) * cs, rnd(-.28, .28) * cs]; }
  const cor = (i, j) => { const c = C[(j + N) % N][(i + N) % N]; return [i * cs + c[0], j * cs + c[1]]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const pts = [cor(i, j), cor(i + 1, j), cor(i + 1, j + 1), cor(i, j + 1)], mx = pts.reduce((s, p) => s + p[0], 0) / 4, my = pts.reduce((s, p) => s + p[1], 0) / 4;
    const v = rnd(-18, 18), dark = Math.random() < .55, col = dark ? [92 + v, 86 + v, 78 + v] : [170 + v, 150 + v, 118 + v];
    for (const [ox, oy] of [[0, 0], [-w, 0], [0, -h], [-w, -h]]) {
      const poly = (k, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], n) => { const X = mx + (x - mx) * k + ox, Y = my + (y - my) * k + oy; n ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); };
      poly(.9, `rgb(${col})`);
      poly(.72, `rgba(255,245,225,.06)`);   // worn, polished centre
    }
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd(150, 200) | 0},${rnd(125, 165) | 0},${rnd(90, 120) | 0},${rnd(.05, .2)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 3)); } // dust
});
function pavedDisc(x, z, R) {
  const g = new THREE.RingGeometry(0, R, 72, 36); g.rotateX(-PI / 2);
  const pa = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pa.count; i++) { pa.setY(i, hAt(x + pa.getX(i), z + pa.getZ(i)) + .07); uv.setXY(i, pa.getX(i) / 3.2, pa.getZ(i) / 3.2); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paveYellow, bumpMap: paveYellow, bumpScale: 2.5, roughness: .85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.position.set(x, 0, z); m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
}
const wavers = [];
function flagPole(x, z, H) {
  const y = hAt(x, z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, H, 10), new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: .6, roughness: .35 })); p.position.set(x, y + H / 2, z); p.castShadow = true; scene.add(p);
  const tex = canvasTex(192, 128, (g, w, h) => { g.fillStyle = '#ce1126'; g.fillRect(0, 0, w, h / 3); g.fillStyle = '#ffffff'; g.fillRect(0, h / 3, w, h / 3); g.fillStyle = '#000000'; g.fillRect(0, h * 2 / 3, w, h / 3 + 1); });
  const fg = new THREE.PlaneGeometry(9, 6, 18, 6); fg.translate(4.5, 0, 0);
  const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .8 })); f.position.set(x + .2, y + H - 3.2, z); f.castShadow = true; f.userData.dyn = true; scene.add(f);
  wavers.push({ f, base: Float32Array.from(fg.attributes.position.array) });
}
function updateWavers(t) {
  for (const w of wavers) {
    const pa = w.f.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) { const bx = w.base[i * 3], by = w.base[i * 3 + 1]; pa.setZ(i, Math.sin(bx * .9 - t * 4 + by * .2) * bx * .09); pa.setY(i, by - bx * .03); }
    pa.needsUpdate = true; w.f.geometry.computeVertexNormals();
  }
}
// ---- Ghulat Ajeeb (Raydah, Amran): stone villages among fields and greenhouses below the escarpment, the Ghula pass ----
function layPath(pts, hw, tex, lift = .18) {
  const pos = [], uv = [], idx = []; let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l;
    if (i) acc += pts[i].distanceTo(pts[i - 1]);
    for (const k of [-1, 0, 1]) { const x = pts[i].x + px * hw * k, z = pts[i].y + pz * hw * k; pos.push(x, Math.max(hAt(x, z), hAt(pts[i].x, pts[i].y) - .4) + lift, z); uv.push((k + 1) / 2, acc / 8); }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 2; j++) { const k = i * 3 + j; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.userData.dyn = true; scene.add(m);
}
function buildGhula() {
  const cx = village.x, cz = village.z, J = jawfStyles().jawf;
  // the village: old stone tower houses and newer block houses
  for (let i = 0, n = 0; i < 1500 && n < 26; i++) {
    const a = rnd(0, PI * 2), r = rnd(10, LV.flatR - 8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6.5, 9), d = rnd(6.5, 9);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || inStreet(x, z, 3) || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 2.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 2.5)) continue;
    buildHouse(x, z, w, d, 2 + (Math.random() * 3 | 0), Math.random() < .6 ? (Math.random() < .7 ? 0 : 2) : J[(Math.random() * J.length) | 0]); n++;
  }
  // Beit Sayel: the first village on the road into al-Ghula, with a blue road sign at its edge;
  // across the road, al-Tair fuel station (canopy, pumps, kiosk, sign)
  {
    const board = (txt, sub, bg, w0, h0, par, y) => {
      const tex = canvasTex(512, 192, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#fff'; g.font = '800 66px Cairo, Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
        g.fillText(txt, w / 2, h / 2 - 18, w - 50); g.font = '600 34px Arial'; g.direction = 'ltr'; g.fillText(sub, w / 2, h / 2 + 50, w - 50);
      });
      const gm = mat(0x8a8d90), bd = box(w0, h0, .08, gm, 0, y, 0, par); bd.material = [gm, gm, gm, gm, new THREE.MeshStandardMaterial({ map: tex, roughness: .5 }), gm]; return bd;
    };
    const ux = roadB.x - roadA.x, uz = roadB.y - roadA.y, L = Math.hypot(ux, uz), dx = ux / L, dz = uz / L, face = Math.atan2(-dx, -dz);
    const px = roadA.x + ux * .3 + dz * 26, pz = roadA.y + uz * .3 - dx * 26;
    for (let i = 0, n = 0; i < 400 && n < 9; i++) {
      const a = rnd(0, PI * 2), r = rnd(3, 24), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (segDist(x, z, roadA, roadB)[0] < 9 || houses.some(o => Math.hypot(o.x - x, o.z - z) < 10)) continue;
      buildHouse(x, z, rnd(6.5, 9), rnd(6.5, 9), 2 + (Math.random() * 3 | 0), Math.random() < .6 ? 0 : J[(Math.random() * J.length) | 0]); n++;
    }
    const sx = roadA.x + ux * .22 + dz * 6, sz = roadA.y + uz * .22 - dx * 6;
    const sg = new THREE.Group(); sg.position.set(sx, hAt(sx, sz), sz); sg.rotation.y = face; scene.add(sg);
    for (const o of [-1.3, 1.3]) box(.1, 2.6, .1, mat(0x8a8d90), o, 1.3, 0, sg);
    board('قرية بيت صايل', 'Bait Sayel', '#1d4f9a', 3.2, 1.2, sg, 2.9);
    LV.spots = { sign: [sx, sz, face] };
    // fuel station on the other side of the road
    const fx = roadA.x + ux * .26 - dz * 16, fz = roadA.y + uz * .26 + dx * 16, fy = hAt(fx, fz);
    const st = new THREE.Group(); st.position.set(fx, fy, fz); st.rotation.y = Math.atan2(dz, -dx); scene.add(st);
    box(16, .25, 12, mat(0x6e6e70), 0, .1, 0, st);                                   // concrete forecourt
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 3], [5, 3]]) box(.4, 4.6, .4, mat(0xf2f2ee), x, 2.4, z, st);
    box(12.5, .6, 8.5, mat(0xf4f4f0), 0, 5, 0, st); box(12.6, .3, 8.6, mat(0x1f8a4c), 0, 4.65, 0, st); // canopy with green band
    for (const x of [-2.5, 2.5]) { box(.8, 1.5, .5, mat(0xe9e6de), x, .95, 0, st); box(.82, .35, .52, mat(0x1f8a4c), x, 1.5, 0, st); box(.3, .25, .02, mat(0x111111), x, 1.2, .26, st); }
    box(7, 3.2, 4, mat(0xe8e2d4), 0, 1.6, -8, st); box(7.2, .3, 4.2, mat(0x1f8a4c), 0, 3.3, -8, st); // kiosk
    box(1.2, 2.2, .05, mat(0x2b3b44), 0, 1.1, -5.98, st);
    const pole = new THREE.Group(); pole.position.set(7.5, 0, 5.5); st.add(pole);
    box(.25, 5.5, .25, mat(0x8a8d90), 0, 2.75, 0, pole);
    board('محطة الطير للمحروقات', 'AL-TAIR FUEL STATION', '#1f8a4c', 4.4, 1.6, pole, 6.2).rotation.y = 0;
    addSolid(fx, fz, 3.6, 3.6, fy - 1, fy + 3.2);
  }
  // hamlets, fields and greenhouses across the plain
  const ghM = new THREE.MeshStandardMaterial({ color: 0xe9ece6, roughness: .35, transparent: true, opacity: .85, side: THREE.DoubleSide });
  for (let i = 0, f = 0, hh = 0, gh = 0; i < 3000 && (f < 40 || hh < 24 || gh < 14); i++) {
    const a = rnd(0, PI * 2), r = rnd(LV.flatR + 6, 280), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 15 || Math.abs(z) > PLAY - 15 || segDist(x, z, roadA, roadB)[0] < 10 || inStreet(x, z, 4)) continue;
    const sl = Math.abs(hAt(x + 6, z) - hAt(x - 6, z)) + Math.abs(hAt(x, z + 6) - hAt(x, z - 6));
    if (sl > 3) continue;
    const k = Math.random();
    if (k < .55 && f < 40) { fieldPatch(x, z, rnd(16, 34), rnd(12, 26), rnd(0, PI), Math.random() < .5 ? 0 : 1); f++; }
    else if (k < .8 && gh < 14) { // plastic greenhouse tunnels
      if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 16)) continue;
      const ang = rnd(0, PI), y = hAt(x, z), L = rnd(14, 24), tg = new THREE.CylinderGeometry(2.6, 2.6, L, 12, 1, true, 0, PI);
      tg.rotateZ(PI / 2); const t = new THREE.Mesh(tg, ghM); t.rotation.y = ang; t.position.set(x, y - .2, z); t.castShadow = true; scene.add(t); gh++;
    } else if (hh < 24) {
      if (houses.some(o => Math.hypot(o.x - x, o.z - z) < 14)) continue;
      buildHouse(x, z, rnd(6.5, 9), rnd(6.5, 9), 2 + (Math.random() * 2 | 0), Math.random() < .5 ? 0 : J[(Math.random() * J.length) | 0]); hh++;
    }
  }
  // Naqil al-Ghula: switchbacks up the steepest face near the village
  let best = null, bs = 0;
  for (let k = 0; k < 48; k++) for (const r of [120, 160, 200]) {
    const a = k / 48 * PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > PLAY - 40 || Math.abs(z) > PLAY - 40) continue;
    const gxv = hAt(x + 8, z) - hAt(x - 8, z), gzv = hAt(x, z + 8) - hAt(x, z - 8), g = Math.hypot(gxv, gzv);
    if (g > bs) { bs = g; best = { x, z, ux: gxv / g, uz: gzv / g }; }
  }
  if (best && bs > 4) {
    const pts = [], px = -best.uz, pz = best.ux;
    let x = best.x - best.ux * 40, z = best.z - best.uz * 40;
    for (let leg = 0; leg < 7; leg++) {
      const sd = leg % 2 ? -1 : 1;
      for (let t = 0; t <= 1; t += .1) pts.push(new THREE.Vector2(x + px * sd * (t - .5) * 50 + best.ux * t * 10, z + pz * sd * (t - .5) * 50 + best.uz * t * 10));
      x += best.ux * 12; z += best.uz * 12;
      for (let t = 0; t <= 1; t += .25) { const a = (t - .5) * PI; pts.push(new THREE.Vector2(x - best.ux * 2 + px * sd * 25 + px * sd * Math.cos(a) * 5, z - best.uz * 2 + pz * sd * 25 + pz * sd * Math.cos(a) * 5)); }
    }
    layPath(pts, 3.4, asphaltTex);
  }
}
// ---- Al-Jawf: Al-Hazm (concrete desert town on the Marib road) and Barat al-Anan (mud tower houses) ----
function jawfStyles() {
  const S = regionStyles();
  if (!S.jawf) {
    S.jawf = [[222, 208, 182], [206, 202, 194], [232, 226, 212], [214, 196, 160], [200, 212, 204], [222, 214, 228]].map(base => {
      const u = fmat(facadeTex({ base, streak: true, win: 'small', cols: 2, ww: 22, wh: 26, wy: 44, trim: '#f1ede4' }));
      return { g: fmat(arcadeTex({ base: [base[0] - 10, base[1] - 10, base[2] - 10] })), u, u2: u, sb: 0, maf: .2, crown: false, pm: mat(hex([base[0] - 18, base[1] - 18, base[2] - 18])), par: .8, col: base, fh: 3.3, gh: 3.8 };
    });
    // zabur: courses of puddled mud, each course slightly proud, small windows framed in white gypsum
    const zab = canvasTex(256, 256, (g, w, h) => {
      plasterFill(g, w, h, [152, 116, 80], true);
      for (let y = 0; y < h; y += 26) { g.fillStyle = 'rgba(60,35,15,.38)'; g.fillRect(0, y, w, 4); g.fillStyle = 'rgba(255,230,190,.16)'; g.fillRect(0, y + 4, w, 3); }
      for (let f = 0; f < 2; f++) for (let b = 0; b < 2; b++) { const cx = (b + .5) * w / 2, top = f * 128 + 46; g.fillStyle = '#efe8da'; g.fillRect(cx - 13, top - 6, 26, 38); g.fillStyle = '#1c120b'; g.fillRect(cx - 8, top, 16, 26); }
    });
    S.color = [[236, 190, 196], [176, 206, 226], [238, 214, 140], [244, 242, 236], [180, 220, 196], [240, 196, 160], [214, 214, 230]].map(base => {
      const u = fmat(facadeTex({ base, streak: true, win: 'small', cols: 3, ww: 20, wh: 24, wy: 44, trim: '#ffffff' }));
      return { g: fmat(arcadeTex({ base: [base[0] - 16, base[1] - 16, base[2] - 16] })), u, u2: u, sb: 0, maf: .15, crown: false, pm: mat(hex(base)), par: .8, col: base, fh: 3.2, gh: 3.8 };
    });
    const zu = fmat(zab);
    S.zabur = { g: zu, u: zu, u2: zu, sb: 0, maf: 0, crown: false, pm: mat(0x9a7450), par: .9, col: [152, 116, 80], fh: 3.0, gh: 3.2 };
  }
  return S;
}
function buildHazm() {
  const S = jawfStyles(), cx = village.x, cz = village.z;
  // a grid of concrete blocks around the centre, cut by the main road
  for (let i = 0, n = 0; i < 1600 && n < 46; i++) {
    const a = rnd(0, PI * 2), r = rnd(12, LV.flatR - 6), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(8, 12), d = rnd(8, 12);
    if (segDist(x, z, roadA, roadB)[0] < 9 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3.5 && Math.abs(o.z - z) < (o.d + d) / 2 + 3.5)) continue;
    buildHouse(x, z, w, d, 1 + (Math.random() * 3 | 0) + (Math.random() < .2 ? 1 : 0), S.jawf[(Math.random() * S.jawf.length) | 0]); n++;
  }
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx + pp.x * 26 - u.x * 10, cz + pp.y * 26 - u.y * 10, 16, 12, [[0, 0, 3.4]], true);
  for (let i = 0; i < 5; i++) { const a = rnd(0, PI * 2), r = rnd(LV.flatR + 30, 220), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (Math.abs(x) < PLAY - 20 && Math.abs(z) < PLAY - 20 && segDist(x, z, roadA, roadB)[0] > 14) tent(x, z, rnd(0, 3)); }
}
// ---- Haraz: tall tower houses of dressed brown stone packed on the mountain top, rows of small windows
// framed in white gypsum with a little round fanlight, plain stone parapets; stepped field terraces below ----
function harazStyles() {
  const R = regionStyles();
  if (!R.haraz) {
    const up = (base, mor, seed) => canvasTexHi(256, 256, (g, w, h) => {
      stoneFill(g, w, h, base, 5.5, mor);
      for (let f = 0; f < 2; f++) for (let b = 0; b < 3; b++) {
        if ((seed + f * 3 + b) % 7 === 3) continue; // the odd blank bay
        const cx = (b + .5) * w / 3 + ((seed * 7 + f * 5 + b * 3) % 9 - 4), top = f * 128 + 50, ww = 15, wh = 24;
        g.fillStyle = '#ece6da'; g.fillRect(cx - ww / 2 - 5, top - 5, ww + 10, wh + 9);            // gypsum frame
        g.beginPath(); g.arc(cx, top - 6, ww / 2 + 4, PI, 0); g.fill();                         // round fanlight frame
        g.fillStyle = '#16100b'; g.fillRect(cx - ww / 2, top, ww, wh);                            // the opening
        g.fillStyle = (seed + b + f) % 3 ? '#e9e3d6' : '#c9a94a'; g.beginPath(); g.arc(cx, top - 6, ww / 2, PI, 0); g.fill(); // alabaster / tinted glass
        g.fillStyle = '#3b2616'; g.fillRect(cx - .8, top, 1.6, wh); g.fillRect(cx - ww / 2, top + wh / 2, ww, 1.4);        // shutter frame
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(cx - ww / 2 - 5, top + wh + 4, ww + 10, 2);    // sill shadow
      }
      g.fillStyle = 'rgba(236,230,218,.55)'; g.fillRect(0, 2, w, 2.5); g.fillRect(0, 130, w, 2.5);  // thin lime course between storeys
    });
    const gr = (base, mor) => canvasTexHi(256, 128, (g, w, h) => {
      stoneFill(g, w, h, base, 11, mor);
      for (const cx of [48, 208]) { g.fillStyle = '#ddd5c6'; g.fillRect(cx - 6, 40, 12, 18); g.fillStyle = '#120c08'; g.fillRect(cx - 3, 43, 6, 13); } // slit windows
    });
    const P = [[[178, 148, 108], '#7a6248'], [[164, 136, 100], '#6c5640'], [[188, 160, 120], '#836a4e'], [[154, 130, 100], '#64503c']];
    R.haraz = P.map(([base, mor], i) => {
      const u = relief(up(base, mor, i * 3)), u2 = relief(up(base.map(v => v + 6), mor, i * 3 + 1));
      return { g: relief(gr(base.map(v => v - 14), mor), .97), u, u2, sb: .12, maf: .3, crown: false, pm: mat(hex(base.map(v => v - 8))), par: .7, col: base, fh: 3.0, gh: 3.6, topN: 1 };
    });
  }
  return R.haraz;
}
function buildHaraz() {
  const S = harazStyles(), cx = village.x, cz = village.z;
  // packed tight like the mountain villages: narrow lanes, taller houses toward the crest
  for (let i = 0, n = 0; i < 2400 && n < 30; i++) {
    const a = rnd(0, PI * 2), r = Math.sqrt(Math.random()) * (LV.flatR - 12) + 4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 9), d = rnd(6, 9);
    if (segDist(x, z, roadA, roadB)[0] < 7 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 1.3 && Math.abs(o.z - z) < (o.d + d) / 2 + 1.3)) continue;
    const fl = 3 + (Math.random() * 3 | 0) + (r < 25 ? 1 + (Math.random() * 2 | 0) : 0);
    buildHouse(x, z, w, d, fl, S[(Math.random() * S.length) | 0]); n++;
  }
  // dry-stone field terraces stepping down the slopes around the village
  const tm = new THREE.MeshStandardMaterial({ color: 0xa88a66, roughness: 1 }), green = new THREE.MeshStandardMaterial({ color: 0x6f7f3c, roughness: 1 });
  for (let ring = 0; ring < 7; ring++) {
    const R0 = LV.flatR + 6 + ring * 9;
    for (let a = 0; a < PI * 2; a += 7 / R0) {
      const x = cx + Math.cos(a) * R0, z = cz + Math.sin(a) * R0;
      if (segDist(x, z, roadA, roadB)[0] < 10 || Math.abs(x) > PLAY - 6 || Math.abs(z) > PLAY - 6) continue;
      const y = hAt(x, z), wall = box(7.4, 1.1, .7, tm, x, y + .1, z); wall.rotation.y = -a + PI / 2; wall.castShadow = wall.receiveShadow = true;
      if (Math.random() < .35) { const c = box(rnd(1.2, 2.5), .5, rnd(.8, 1.6), green, x + Math.cos(a) * 2, hAt(x + Math.cos(a) * 2, z + Math.sin(a) * 2) + .2, z + Math.sin(a) * 2); c.rotation.y = rnd(0, 3); }
    }
  }
}
function buildAnan() {
  const S = jawfStyles(), cx = village.x, cz = village.z;
  for (let i = 0, n = 0; i < 1600 && n < 30; i++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.flatR - 8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, w = rnd(6, 8.5), d = rnd(6, 8.5);
    if (segDist(x, z, roadA, roadB)[0] < 8 + Math.max(w, d) / 2 || houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 2 && Math.abs(o.z - z) < (o.d + d) / 2 + 2)) continue;
    buildHouse(x, z, w, d, 3 + (Math.random() * 4 | 0), S.zabur); n++;
  }
  const u = new THREE.Vector2(roadA.x - cx, roadA.y - cz).normalize(), pp = new THREE.Vector2(-u.y, u.x);
  whiteMosque(cx - pp.x * 20 - u.x * 8, cz - pp.y * 20 - u.y * 8, 13, 10, [[0, 0, 3]], true);
}
// street fighters: on the sidewalks, on parked cars and on shop roofs
function spawnStreet() {
  for (const c of street.cars) c.t = spawnCar(c);
  if (!street.on) return;
  const sp = street.spots.slice().sort(() => Math.random() - .5);
  for (let i = 0; i < Math.min(6, sp.length); i++) spawnNpc('enemy', i % 2 ? 'merc' : 'smug', sp[i][0], sp[i][1]);
  street.cars.filter(c => c.t && (c.type === 'van' || c.type === 'pickup' || c.type === 'suv')).slice(0, 3).forEach(c => { const n = spawnNpc('enemy', 'smug', c.t.pos.x, c.t.pos.z, { y: c.t.pos.y + c.t.top }); n.onCar = c.t; });
  street.shops.filter(h => !h.dead).sort(() => Math.random() - .5).slice(0, 3).forEach(h => spawnNpc('enemy', 'merc', h.spot[0], h.spot[1], { y: h.top }));
  // a technical patrolling the market street; it chases you when it sees you
  for (let i = 0; i < (LV.chase ?? 1); i++) {
    const Q = streetPt(street.s1 - 8 - i * 30, i % 2 ? -1.8 : 1.8);
    const t = spawnTruck(Q.x, Q.y, street.ang + PI, 'enemy', [0x9a8a6a, 0x5c5e52][i % 2]);
    t.gunner = spawnNpc('enemy', 'smug', t.pos.x, t.pos.z); t.gunner.truck = t; t.drive = true; t.wp = 0;
  }
}

// ================= PLAYER =================
const player = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, hp: 100, alive: true, onGround: true,
  w: 0, weapons: [], ads: false, adsK: 0, fireCd: 0, reloading: 0, hurtT: 0, vehicle: null, crouch: false,
  shots: 0, hits: 0, kills: 0, airCd: 0, misCd: 0, droneCd: 0, sqMode: 0, reviveT: 0, gren: 4, med: 2, healT: 0, lastShot: -99, voiceCd: 0, fleeCd: 0
};
// ---- grenades, first-aid kits and supply pickups ----
const crossTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#2f6b3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(25, 12, 14, 40); g.fillRect(12, 25, 40, 14); g.strokeStyle = '#1d4425'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60); });
const crateTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#4d5536'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b03a'; g.fillRect(0, 26, w, 12); g.strokeStyle = '#2c311f'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60); });
const pickMats = { med: new THREE.MeshStandardMaterial({ map: crossTex, roughness: .7 }), gren: new THREE.MeshStandardMaterial({ map: crateTex, roughness: .8 }), ammo: new THREE.MeshStandardMaterial({ color: 0x4d5a2c, roughness: .75 }) };
const pickups = [];
function addPickup(type, x, z, y) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(type === 'med' ? .55 : .7, .38, .45), pickMats[type]); m.castShadow = true;
  const py = y ?? hAt(x, z); m.position.set(x, py + .25, z); scene.add(m);
  pickups.push({ type, m, x, z, y: py });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.m.rotation.y += dt * 1.5;
    if (!player.alive || player.vehicle || Math.hypot(player.pos.x - p.x, player.pos.z - p.z) > 1.8 || Math.abs(player.pos.y - p.y) > 2) continue;
    if (p.type === 'med') { if (player.med >= 4) continue; player.med++; feed('أخذت حقيبة إسعاف أولي'); }
    else if (p.type === 'ammo') {
      // refill every carried weapon: rifles a few magazines, launchers a couple of rockets
      let got = false;
      for (const w of player.weapons) { const cap = w.def.reserve; if (w.res >= cap) continue; // never reached now: ammo is unlimited
        w.res = Math.min(cap, w.res + (w.def.rocket ? 2 : w.def.mag * (w.def.mag >= 30 ? 3 : 4))); got = true; }
      if (!got) continue; feed('أخذت ذخيرة');
    }
    else { if (player.gren >= 6) continue; player.gren = Math.min(6, player.gren + 2); feed('أخذت قنابل يدوية'); }
    sfx('click'); scene.remove(p.m); pickups.splice(i, 1);
  }
}
const grenGeo = new THREE.SphereGeometry(.09, 10, 8);
// hand grenade: "RGD-5" by Навіжена Лярва (sketchfab.com/khalibiorn), CC BY 4.0; textures downsized
let rgdModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/rgd.glb', gl => {
  const r = gl.scene; r.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), k = .14 / Math.max(sz.x, sz.y, sz.z);
  r.scale.multiplyScalar(k); m.updateMatrixWorld(true); r.position.sub(new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()));
  rgdModel = m;
})).catch(() => {});
function throwGrenade() {
  if (state !== 'play' || !player.alive || player.vehicle) return;
  if (player.gren <= 0) return say('ما عندك قنابل');
  player.gren--;
  const d = camDir(new THREE.Vector3()); d.y += .28; d.normalize();
  const m = rgdModel ? rgdModel.clone(true) : new THREE.Mesh(grenGeo, mat(0x3d4a2c)); m.position.copy(camera.position).addScaledVector(d, .6); m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); scene.add(m);
  projectiles.push({ m, vel: d.multiplyScalar(17).add(_v.set(player.vel.x, 0, player.vel.z)), byPlayer: true, life: 9, dmg: 210, radius: 7.5, grav: 9.8, gren: true, fuse: 2.8, trail: 0 });
  if (player.voiceCd <= 0) { speak('nade'); player.voiceCd = 3; }
}
function useMed() {
  if (state !== 'play' || !player.alive) return;
  if (player.med <= 0) return say('ما عندك إسعاف');
  if (player.hp >= 100) return say('صحتك كاملة');
  player.med--; player.healT = 3; sfx('click'); feed('استخدمت الإسعاف الأولي');
}
// ---- detailed weapon parts: side profiles extruded to thickness, wood grain and worn metal ----
const gunTex = {
  wood: canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#7b3f1c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${rnd(30, 70)},${rnd(12, 30)},5,${rnd(.15, .45)})`; g.lineWidth = rnd(.5, 2.2); g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .03 + i) * rnd(1, 4)); g.stroke(); } g.fillStyle = 'rgba(255,190,120,.08)'; g.fillRect(0, h * .3, w, h * .15); }),
  metal: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#26272a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { const v = rnd(20, 70) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.35)`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), 1); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,150,155,.18)'; g.fillRect(rnd(0, w), rnd(0, h), rnd(3, 14), 1); } }),
  poly: canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1c1c1d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(80,80,80,${rnd(.1, .3)})`; g.fillRect(rnd(0, w), rnd(0, h), 1, 1); } }),
};
const gunMat = {
  metal: new THREE.MeshStandardMaterial({ map: gunTex.metal, color: 0xbfc0c4, metalness: .55, roughness: .42 }),
  wood: new THREE.MeshStandardMaterial({ map: gunTex.wood, roughness: .48, metalness: .05 }),
  poly: new THREE.MeshStandardMaterial({ map: gunTex.poly, roughness: .7 }),
  tan: new THREE.MeshStandardMaterial({ map: gunTex.poly, color: 0xc9b089, roughness: .75 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: .85 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x5b6142, roughness: .95 }),
};
// pts are [u, v]: u forward toward the muzzle, v up; t = thickness across
function gProf(g, pts, t, m, bev = .006) {
  const sh = new THREE.Shape(); pts.forEach(([u, v], i) => i ? sh.lineTo(u, v) : sh.moveTo(u, v));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -(t - bev * 2) / 2); geo.rotateY(PI / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
  const me = new THREE.Mesh(geo, m); g.add(me); return me;
}
function gCyl(g, r, u0, u1, v, m, x = 0, seg = 12, r2 = r) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, u1 - u0, seg), m); c.rotation.x = -PI / 2; c.position.set(x, v, -(u0 + u1) / 2); g.add(c); return c; }
function gBox(g, w, h, l, u, v, m, x = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, v, -u); g.add(b); return b; }
function curvedMag(g, u0, w, len, bend, t, m) {
  const f = [], r = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8, du = bend * Math.pow(k, 1.5); f.push([u0 + w + du + .006 * k, -.05 - len * k]); r.push([u0 + du - .004 * k, -.05 - len * k]); }
  return gProf(g, [...f, ...r.reverse()], t, m, .004);
}
function hands(g, gripU, gripV, foreU, foreV) {
  const M = gunMat;
  const hand = (u, v, x, rx) => { const h = new THREE.Mesh(new THREE.CapsuleGeometry(.032, .07, 4, 8), M.glove); h.position.set(x, v, -u); h.rotation.set(rx, 0, PI / 2); g.add(h);
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(.011, .04, 3, 6), M.glove); f.position.set(x - .035, v - .02, -u + (k - 1.5) * .022); f.rotation.set(0, 0, .3); g.add(f); } };
  hand(gripU, gripV, .012, .2); hand(foreU, foreV, -.02, 0);
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(.034, .042, .34, 10), M.sleeve); s1.position.set(.07, gripV - .09, -gripU + .24); s1.rotation.set(PI / 2 - .35, 0, 0); g.add(s1);
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(.032, .04, .46, 10), M.sleeve); s2.position.set(-.11, foreV - .12, -foreU + .3); s2.rotation.set(PI / 2 - .3, .35, 0); g.add(s2);
}
function buildAK(g) {
  const M = gunMat, o = new THREE.Group(); o.position.z = .05; g.add(o);
  gProf(o, [[-.13, -.05], [.29, -.05], [.29, .03], [.27, .045], [-.09, .052], [-.13, .036]], .066, M.metal);          // receiver + dust cover
  for (let k = 0; k < 4; k++) gBox(o, .068, .004, .006, -.06 + k * .015, .053, M.metal);                                 // cover ribs
  gProf(o, [[-.13, .036], [-.13, -.045], [-.22, -.068], [-.47, -.122], [-.49, -.124], [-.49, .012], [-.47, .018], [-.22, .022]], .05, M.wood); // stock
  gProf(o, [[-.492, -.126], [-.5, -.126], [-.5, .014], [-.492, .014]], .052, M.metal);                                   // butt plate
  gProf(o, [[.035, -.05], [-.025, -.05], [-.085, -.19], [-.075, -.205], [-.03, -.2]], .052, M.wood);                      // pistol grip
  gProf(o, [[.06, -.05], [.065, -.095], [.03, -.1], [.0, -.07], [.006, -.066], [.03, -.088], [.055, -.084], [.05, -.05]], .016, M.metal); // trigger guard
  gProf(o, [[.04, -.05], [.045, -.075], [.035, -.08]], .01, M.metal);                                                     // trigger
  curvedMag(o, .085, .078, .23, .11, .05, M.metal);                                                                       // 30-round magazine
  for (let k = 1; k < 4; k++) gBox(o, .052, .004, .07, .13 + .03 * k * k * .5, -.05 - .055 * k, M.metal);
  gProf(o, [[.29, -.046], [.48, -.038], [.485, -.01], [.48, .022], [.29, .026]], .062, M.wood);                           // lower handguard
  gCyl(o, .024, .3, .45, .045, M.wood, 0, 12, .022);                                                                      // upper handguard
  gCyl(o, .013, .45, .6, .045, M.metal); gBox(o, .03, .03, .03, .6, .04, M.metal);                                       // gas tube + block
  gCyl(o, .0115, .28, .79, .002, M.metal);                                                                                // barrel
  gCyl(o, .004, .3, .74, -.02, M.metal);                                                                                  // cleaning rod
  gBox(o, .03, .05, .035, .71, .02, M.metal); gBox(o, .006, .03, .006, .71, .055, M.metal);                             // front sight block + post
  gBox(o, .05, .02, .06, .3, .05, M.metal); gBox(o, .044, .01, .1, .36, .062, M.metal);                                  // rear sight
  const br = gCyl(o, .016, .79, .835, .002, M.metal); br.rotation.z = .2;                                                 // slant brake
  gCyl(o, .007, .2, .24, .015, M.metal, .04).rotation.set(0, 0, PI / 2);                                                  // charging handle
  gBox(o, .006, .016, .1, .12, .01, M.metal, .036); gBox(o, .008, .03, .012, .06, -.01, M.metal, .038);                 // selector
  return -.84;
}
function buildM4(g) {
  const M = gunMat, o = new THREE.Group(); o.position.z = .05; g.add(o);
  gProf(o, [[-.1, -.05], [.24, -.05], [.26, -.02], [.26, .04], [-.1, .04]], .064, M.poly);                               // upper/lower receiver
  for (let k = 0; k < 14; k++) gBox(o, .045, .012, .008, -.08 + k * .024, .048, M.poly);                                 // flat-top rail
  gProf(o, [[-.1, .03], [-.1, -.04], [-.4, -.06], [-.42, -.105], [-.44, -.105], [-.44, .025], [-.2, .028]], .05, M.tan);   // stock
  gCyl(o, .016, -.3, -.1, .0, M.poly);                                                                                    // buffer tube
  gProf(o, [[.03, -.05], [-.025, -.05], [-.075, -.185], [-.06, -.198], [-.015, -.19]], .05, M.tan);                       // grip
  gProf(o, [[.06, -.05], [.06, -.085], [.0, -.08], [.0, -.06]], .014, M.poly);
  curvedMag(o, .09, .07, .2, .05, .05, M.tan);
  gCyl(o, .036, .26, .56, .0, M.tan, 0, 8);                                                                               // handguard
  for (let k = 0; k < 12; k++) gBox(o, .04, .01, .01, .28 + k * .024, .04, M.poly);
  gCyl(o, .01, .56, .8, .0, M.poly);                                                                                      // barrel
  gProf(o, [[.62, .008], [.66, .008], [.65, .07], [.635, .07]], .02, M.poly);                                             // A-frame front sight
  gCyl(o, .014, .78, .83, .0, M.poly);                                                                                    // flash hider
  gCyl(o, .022, .04, .14, .085, M.poly); gBox(o, .03, .03, .06, .09, .058, M.poly);                                       // red-dot sight
  return -.84;
}
const vm = new THREE.Group(); vm.scale.setScalar(.5); camera.add(vm);
let vmGun = null, vmMuzzle = new THREE.Object3D(), vmFlash;
vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xffc070, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
vmFlash.renderOrder = 999;
// replace the drawn rifle in g with a textured model fitted to the same length and position; returns the new muzzle z
function fitGunModel(g, model, top, grow = 1) {
  const bb = new THREE.Box3().setFromObject(g);
  for (const c of [...g.children]) g.remove(c);
  const m = model.clone(true), mb = new THREE.Box3().setFromObject(m), k = (bb.max.z - bb.min.z) * grow / (mb.max.z - mb.min.z);
  m.scale.multiplyScalar(k); m.position.set(-(mb.min.x + mb.max.x) / 2 * k, (bb.max.y - top) - mb.max.y * k, bb.max.z - mb.max.z * k);
  g.add(m); return bb.max.z - (mb.max.z - mb.min.z) * k;
}
function buildViewModel(kind) {
  if (vmGun) vm.remove(vmGun);
  const g = new THREE.Group(), dk = new THREE.MeshStandardMaterial({ color: 0x1f1e1c, roughness: .55, metalness: .5 }), wood = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: .7 }), tan = new THREE.MeshStandardMaterial({ color: 0x8f7b58, roughness: .8 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: .9 }), sleeve = new THREE.MeshStandardMaterial({ color: 0x5b6142, roughness: .9 });
  const B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const C = (r, l, m, x, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), m); c.rotation.x = PI / 2; c.position.set(x, y, z); g.add(c); return c; };
  let mz = -.75;
  if (kind === 'rpg') {
    C(.055, 1.0, new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: .7 }), 0, 0, -.2);
    const w = new THREE.Mesh(new THREE.ConeGeometry(.08, .28, 10), new THREE.MeshStandardMaterial({ color: 0x5a6040 })); w.rotation.x = -PI / 2; w.position.set(0, 0, -.82); g.add(w);
    C(.06, .2, wood, 0, -.02, -.1); B(.03, .14, .05, dk, 0, -.1, .05); B(.03, .08, .12, dk, .05, .07, -.25); mz = -.95;
    if (rpgModel) mz = fitGunModel(g, rpgModel, -.06, 1.05);
  } else if (kind === 'kon') { // Konkurs launch tube with the thermal sight block
    C(.075, 1.1, new THREE.MeshStandardMaterial({ color: 0x4a5236, roughness: .7 }), 0, .02, -.25);
    B(.1, .12, .2, dk, -.11, .06, -.05); C(.035, .12, dk, -.11, .07, .1); B(.05, .14, .06, dk, 0, -.12, .02); B(.04, .16, .04, dk, .06, -.18, -.35); mz = -.82;
  } else if (kind === 'ak' || kind === 'm4') {
    mz = kind === 'ak' ? buildAK(g) : buildM4(g);
    if (kind === 'ak' && akModel) fitGunModel(g, akModel, .015);
    if (kind === 'm4' && m4Model) fitGunModel(g, m4Model, .01);
    hands(g, -.02, -.14, .42, -.04);
  } else {
    const long = kind === 'amr' ? .95 : kind === 'sn' ? .75 : kind === 'pkm' ? .6 : kind === 'sg' ? .55 : .45;
    B(.07, .1, .42, dk, 0, 0, -.08);
    C(.016, long, dk, 0, .02, -.3 - long / 2);
    if (kind === 'ak') { B(.06, .07, .3, wood, 0, -.02, -.42); B(.05, .2, .08, dk, 0, -.14, -.12).rotation.x = .35; B(.06, .11, .28, wood, 0, -.03, .24); }
    if (kind === 'm4') { B(.07, .08, .32, tan, 0, .0, -.4); B(.05, .17, .07, dk, 0, -.12, -.12).rotation.x = .2; B(.05, .09, .26, tan, 0, -.02, .24); B(.04, .06, .08, dk, 0, .09, -.08); }
    if (kind === 'pkm') { B(.1, .12, .5, dk, 0, -.01, -.15); B(.12, .13, .13, new THREE.MeshStandardMaterial({ color: 0x3a3d2c }), .05, -.12, -.1); B(.06, .1, .3, wood, 0, -.03, .28); }
    if (kind === 'sg') { C(.022, .5, dk, 0, -.02, -.5); B(.07, .07, .2, wood, 0, -.06, -.42); B(.06, .12, .3, wood, 0, -.04, .24); }
    if (kind === 'amr') { const ol = new THREE.MeshStandardMaterial({ color: 0x3d4130, roughness: .6 }); B(.09, .13, .6, ol, 0, -.01, -.18); C(.034, .36, dk, 0, .11, -.12); C(.03, .1, dk, 0, .02, -1.28); B(.07, .04, .1, dk, 0, .02, -1.28); B(.07, .14, .34, ol, 0, -.03, .28); B(.05, .14, .07, dk, 0, -.13, -.02); for (const s of [-1, 1]) { const bp = B(.015, .015, .3, dk, s * .04, -.1, -.6); bp.rotation.x = -.9; } }
    if (kind === 'sn') { C(.03, .32, dk, 0, .1, -.1); B(.06, .1, .45, new THREE.MeshStandardMaterial({ color: 0x5b5236 }), 0, -.02, -.25); B(.05, .12, .3, new THREE.MeshStandardMaterial({ color: 0x5b5236 }), 0, -.02, .26); }
    B(.03, .1, .04, dk, 0, -.08, .05);
    mz = -.3 - long - .02;
    if (kind === 'sn' && svdModel) mz = fitGunModel(g, svdModel, -.03, 1.25);
    if (kind === 'amr' && amrModel) mz = fitGunModel(g, amrModel, -.04, 1.3);
    if (kind === 'pkm' && m60Model) mz = fitGunModel(g, m60Model, -.02, 1.3);
    if (kind === 'law' && lawModel) mz = fitGunModel(g, lawModel, -.07, 1.45);
  }
  // arms
  if (kind !== 'ak' && kind !== 'm4') {
  B(.07, .07, .3, sleeve, .07, -.12, .3).rotation.x = .2;
  B(.06, .06, .09, glove, .02, -.08, .08);
  B(.07, .07, .4, sleeve, -.09, -.13, -.05).rotation.set(.15, -.3, 0);
  B(.06, .06, .09, glove, -.02, -.05, -.3);
  }
  g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.depthTest = true; } });
  vmMuzzle.position.set(0, .02, mz); g.add(vmMuzzle); vmMuzzle.add(vmFlash); vmFlash.scale.setScalar(.28); vmFlash.visible = false;
  vm.add(g); vmGun = g;
}

function curW() { return player.weapons[player.w]; }
function setWeapon(i) {
  if (player.vehicle) { say('انزل من السيارة لتبديل السلاح'); return; }
  player.w = i; player.reloading = 0; player.ads = false;
  buildViewModel(curW().def.kind);
  $('wn').textContent = curW().def.name;
  say('🔫 ' + curW().def.name);
  sfx('click');
}

// ================= SPAWN WORLD =================
let checkpoint, levelBuilt = false;
const allyNames = ['أبو صايل', 'أبو ذيب', 'أبو نمر'];
function spawnLevel() {
  for (const n of npcs) scene.remove(n.g);
  npcs.length = 0;
  for (const t of trucks) scene.remove(t.g);
  trucks.length = 0; boss = null; launchers.length = 0;
  if (player.drone) endDrone(); for (const d of drones) scene.remove(d.g); drones.length = 0; player.edT = rnd(30, 45);
  for (const s of missiles) scene.remove(s.m); missiles.length = 0;
  for (const p of projectiles) scene.remove(p.m);
  projectiles.length = 0;
  for (const a of aircraft) scene.remove(a.g);
  aircraft.length = 0; rotor(false);
  for (const t of trees) { t.burn = 0; t.burnt = false; t.heat = 0; t.char = 0; setTree(t); }
  restoreHouses();
  for (const p of pickups) scene.remove(p.m);
  pickups.length = 0;
  const dir = new THREE.Vector2().subVectors(roadB, roadA).normalize();
  player.pos.copy(startPos); player.pos.y = hAt(startPos.x, startPos.z);
  player.yaw = Math.atan2(-dir.x, -dir.y); player.pitch = 0;
  Object.assign(player, { hp: 100, alive: true, vehicle: null, airCd: 0, misCd: 0, droneCd: 0, shots: 0, hits: 0, kills: 0, sqMode: 0, ads: false, reloading: 0, fireCd: 0, gren: 4, med: 2, healT: 0, lastShot: -99, voiceCd: 0, fleeCd: 0 });
  $('bQ').innerHTML = 'الفرقة<br>لحاق';
  player.weapons = loadout.map(k => ({ def: WEAPONS[k], mag: WEAPONS[k].mag, res: Infinity }));
  setWeapon(0);
  // allies
  allyNames.forEach((nm, i) => spawnNpc('ally', 'ally', startPos.x - dir.x * (3 + i * 2) + dir.y * (i - 1) * 3, startPos.z - dir.y * (3 + i * 2) - dir.x * (i - 1) * 3, { slot: i, name: nm }));
  // squad truck near start
  spawnTruck(startPos.x + dir.y * 6, startPos.z - dir.x * 6, Math.atan2(dir.x, dir.y), 'ally', 0xc9c2b0);
  // checkpoint (smugglers)
  const cp = checkpoint;
  for (let i = 0; i < 5; i++) spawnNpc('enemy', 'smug', cp.x + rnd(-8, 8) + dir.y * rnd(-6, 6), cp.y + rnd(-8, 8) - dir.x * rnd(-6, 6));
  const t1 = spawnTruck(cp.x + dir.x * 6 + dir.y * 4, cp.y + dir.y * 6 - dir.x * 4, Math.atan2(-dir.x, -dir.y) + .5, 'enemy', 0x7c6a4e);
  t1.gunner = spawnNpc('enemy', 'smug', t1.pos.x, t1.pos.z); t1.gunner.truck = t1;
  // village
  for (let i = 0, guard = 0; i < LV.inner && guard < 4000; guard++) {
    const a = rnd(0, PI * 2), r = rnd(8, LV.innerR);
    let x = village.x + Math.cos(a) * r, z = village.z + Math.sin(a) * r;
    if (solids.some(s => x > s.x0 - 1 && x < s.x1 + 1 && z > s.z0 - 1 && z < s.z1 + 1)) continue;
    spawnNpc('enemy', i % 2 ? 'merc' : 'smug', x, z); i++;
  }
  // rooftop shooters
  houses.filter(h => !h.dead && (!LV.wallR || Math.hypot(h.x - village.x, h.z - village.z) < LV.wallR)).sort((a, b) => b.top - a.top).slice(0, LV.roofs).forEach(h => spawnNpc('enemy', 'merc', h.spot[0], h.spot[1], { y: h.top }));
  const t2 = LV.wallR || LV.rect ? spawnTruck(village.x + dir.y * 8, village.z - dir.x * 8, Math.atan2(-dir.x, -dir.y) + 1.2, 'enemy', 0x5e5a50)
    : spawnTruck(village.x + dir.x * -14 + dir.y * 9, village.z + dir.y * -14 - dir.x * 9, Math.atan2(-dir.x, -dir.y), 'enemy', 0x5e5a50);
  t2.gunner = spawnNpc('enemy', 'merc', t2.pos.x, t2.pos.z); t2.gunner.truck = t2;
  spawnStreet();
  // Taiz: guards on Bab Musa and the towers of Al-Qahira
  castleTops.forEach(([x, z, y]) => spawnNpc('enemy', 'merc', x, z, { y }));
  // supplies: first-aid kits and grenade crates on the approach and in the town
  for (let i = 0; i < 12; i++) {
    const f = i < 4 ? rnd(.15, .7) : 1, a = rnd(0, PI * 2), r = rnd(10, 40);
    let x = i < 4 ? lerp(roadA.x, roadB.x, f) + dir.y * rnd(5, 8) : village.x + Math.cos(a) * r, z = i < 4 ? lerp(roadA.y, roadB.y, f) - dir.x * rnd(5, 8) : village.z + Math.sin(a) * r;
    if (solids.some(s => x > s.x0 - .6 && x < s.x1 + .6 && z > s.z0 - .6 && z < s.z1 + .6)) continue;
    addPickup(i % 2 ? 'gren' : 'med', x, z);
  }
  // Marib: pickups with heavy machine guns roaming the open desert
  for (let i = 0; i < (LV.extraTrucks || 0); i++) {
    const a = Math.atan2(dir.y, dir.x) + PI + rnd(-1.6, 1.6), r = rnd(90, 170);
    const x = clamp(village.x + Math.cos(a) * r, -PLAY + 20, PLAY - 20), z = clamp(village.z + Math.sin(a) * r, -PLAY + 20, PLAY - 20);
    const t = spawnTruck(x, z, rnd(0, 6), 'enemy', [0x8a7350, 0x6e6a5a, 0xb9ad94][i % 3]);
    t.gunner = spawnNpc('enemy', 'smug', t.pos.x, t.pos.z); t.gunner.truck = t; t.drive = true; t.wp = i % 2;
    for (let k = 0; k < 2; k++) spawnNpc('enemy', 'smug', x + rnd(-6, 6), z + rnd(-6, 6));
  }
  // Aden and Socotra: smugglers working the beach
  for (let i = 0, g = 0; LV.sea && i < 5 && g < 3000; g++) {
    const x = rnd(-PLAY + 20, PLAY - 20), z = rnd(-PLAY + 20, PLAY - 20), h = hAt(x, z);
    if (h < seaY + .3 || h > seaY + 2 || Math.hypot(x - startPos.x, z - startPos.z) < 90) continue;
    spawnNpc('enemy', 'smug', x, z); i++;
  }
  // Sana'a: guards on Bab al-Yemen and the wall towers facing the approach
  if (LV.wallR) {
    for (const [x, z, y] of gateTops) spawnNpc('enemy', 'merc', x, z, { y });
    const ga = Math.atan2(-dir.y, -dir.x);
    wallTowers.filter(([x, z]) => { const d = Math.atan2(z - village.z, x - village.x) - ga; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 1.1; })
      .sort(() => Math.random() - .5).slice(0, 4).forEach(([x, z, y]) => spawnNpc('enemy', 'merc', x, z, { y }));
  }
  // ridge watchers
  for (let i = 0; !LV.wallR && i < 4; i++) {
    const a = Math.atan2(dir.y, dir.x) + rnd(-1.3, 1.3), r = rnd(80, 120);
    const x = village.x - Math.cos(a) * r * .6 + rnd(-30, 30), z = village.z - Math.sin(a) * r * .6 + rnd(-30, 30);
    spawnNpc('enemy', 'merc', clamp(x, -PLAY + 10, PLAY - 10), clamp(z, -PLAY + 10, PLAY - 10));
  }
  for (const n of npcs) if (n.team === 'enemy') n.yaw = Math.atan2(-dir.x, -dir.y) + rnd(-1, 1);
  enemyTotal = npcs.filter(n => n.team === 'enemy').length;
  startTime = performance.now();
  $('feed').innerHTML = '';
}
let enemyTotal = 0, startTime = 0;

// ================= COMBAT =================
function hurtNpc(n, dmg, byPlayer, head, from) {
  if (!n.alive || n.downed) return;
  n.hp -= dmg;
  n.alerted = true;
  if (from) n.last = from.clone ? from.clone() : from;
  if (n.cryT <= 0 || n.hp <= 0) { cry(camera.position.distanceTo(n.pos), n.team === 'ally' ? .8 : 1, n.hp <= 0, n.team === 'ally'); n.cryT = rnd(.8, 1.6); }
  if (n.team === 'enemy' && n.hp > 0 && n.hp < n.mhp * .35 && !n.fled && !n.roof && !n.truck && Math.random() < .55) startFlee(n);
  if (n.hp <= 0) {
    if (n.team === 'ally') { n.downed = true; n.hp = 0; n.deadT = 0; feed(n.name + ' أُصيب! اقترب منه لإسعافه'); speak('down', n.name, 1.2); return; }
    n.alive = false; n.deadT = 0;
    if (n.team === 'enemy' && !n.truck) { const r = Math.random(); if (r < .3) addPickup(Math.random() < .55 ? 'med' : 'gren', n.pos.x + .8, n.pos.z, n.roof ? n.pos.y : undefined); }
    if (byPlayer) { player.kills++; feed((head ? 'طلقة رأس: ' : 'قتلت ') + n.name); }
    if (n.boss) { feed('سقط قائد المرتزقة!'); say('سقط القائد! الله أكبر'); }
    if (n.truck) { const t = n.truck; t.gunner = null; n.truck = null; if (!t.wrecked) { t.team = 'free'; feed('سيارة رشاش صارت فاضية، استولِ عليها!'); } n.pos.x += 1.5; n.pos.y = hAt(n.pos.x, n.pos.z); }
    checkWin();
  }
}
function startFlee(n) {
  n.fled = true; n.flee = rnd(7, 11); n.target = null;
  if (player.fleeCd <= 0 && n.pos.distanceTo(player.pos) < 130) { player.fleeCd = 22; setTimeout(() => { speak('flee'); }, 400); }
}
// ---- compass strip along the bottom edge (bearing: north = -Z on the real map) ----
const CMP_PX = 4; // pixels per degree
{ const S = $('cmpS'), N = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }; let h = '';
  for (let d = -360; d <= 720; d += 5) { const a = ((d % 360) + 360) % 360, x = (d + 360) * CMP_PX;
    h += `<b class="${a % 15 === 0 ? 'L' : ''}" style="left:${x}px"></b>`;
    if (N[a] !== undefined) h += `<span class="c" style="left:${x}px">${N[a]}</span>`; else if (a % 15 === 0) h += `<span style="left:${x}px">${a}</span>`; }
  S.innerHTML = h; }
let cmpLast = 1e9;
function updateCompass() {
  const deg = ((-camera.rotation.y * 180 / PI) % 360 + 360) % 360;
  if (Math.abs(deg - cmpLast) < .2) return; cmpLast = deg;
  const w = $('cmp').clientWidth; $('cmpS').style.transform = `translateX(${(w / 2 - (deg + 360) * CMP_PX).toFixed(1)}px)`;
}
function hurtPlayer(d, from) {
  duckZamil(); battleAmb(true);
  if (!player.alive) return;
  const v = player.vehicle;
  if (v && from && v.kind !== 'rkt' && !v.wrecked) { // bullets from the front ring off the steel plate
    const fa = v.yaw + v.aimYaw, dx = from.x - v.pos.x, dz = from.z - v.pos.z, L = Math.hypot(dx, dz) || 1;
    if ((Math.sin(fa) * dx + Math.cos(fa) * dz) / L > .55 && Math.random() < .75) { sfx('hit', 0, .5); puff(_v.copy(camera.position).add(new THREE.Vector3(Math.sin(fa) * .9 + rnd(-.3, .3), rnd(-.25, .1), Math.cos(fa) * .9)), { color: 0xffd08a, size: .22, life: .08, add: true }); return; }
  }
  if (v && !v.wrecked && Math.random() < .5) { hurtTruck(v, d * 3, false); return; }
  player.hp -= d; player.hurtT = 0;
  $('hurt').style.opacity = clamp(.35 + d / 30, 0, 1);
  if (player.hp <= 0) { player.hp = 0; player.alive = false; setTimeout(() => endGame(false), 1400); }
}
function npcHitChance(n, tgt, d) {
  let c = (n.team === 'ally' ? clamp(.55 - d * .004, .12, .55) : clamp(.36 - d * .0045, .015, .36)) * n.acc;
  const moving = tgt === player ? (Math.hypot(player.vel.x, player.vel.z) > 3 || (player.vehicle && Math.abs(player.vehicle.speed) > 3)) : tgt.walk > 0;
  if (moving) c *= .65;
  if (tgt === player && player.vehicle) c *= .8;
  return c;
}
function tgtPos(t, out) {
  if (t === player) return out.set(player.pos.x, player.pos.y + (player.vehicle ? 2.6 : 1.3), player.pos.z);
  return out.set(t.pos.x, t.pos.y + 1.25, t.pos.z);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
function npcFire(n, heavy) {
  const t = n.target;
  const mp = heavy ? n.truck.muzzle.getWorldPosition(_a) : n.muzzle.getWorldPosition(_a);
  tgtPos(t, _b);
  const d = mp.distanceTo(_b);
  const hit = Math.random() < npcHitChance(n, t, d) * (heavy ? 1.1 : 1);
  const end = _d.copy(_b);
  if (!hit) { end.add(new THREE.Vector3(rnd(-1, 1), rnd(-.6, 1), rnd(-1, 1)).multiplyScalar(1 + d * .03)); if (t === player && d > 12 && Math.random() < .35) setTimeout(whiz, Math.min(400, d * 1.2)); }
  tracer(mp, end, heavy ? .08 : .03, heavy ? 0xff3010 : 0xffd27a);
  if (heavy && n.truck.kind === 'zu' && !hit) explode(end.clone().setY(Math.max(end.y, hAt(end.x, end.z))), 2, 0, false, false);
  puff(mp, { color: 0xffb050, size: heavy ? .7 : .35, life: .05, add: true });
  sfx('gun', camera.position.distanceTo(mp), heavy ? .9 : .6, heavy ? HEAVY.snd : [1200, .1, .8]);
  if (hit) {
    const dmg = heavy ? 12 : n.dmg;
    if (t === player) hurtPlayer(dmg, mp);
    else { hurtNpc(t, dmg * (n.team === 'ally' ? 1 : 1.2), false, false, n.pos); blood(end); }
  } else if (Math.random() < .5) dust(end.setY(Math.max(end.y, hAt(end.x, end.z))));
  if (n.team === 'enemy') alertNear(n.pos, 30);
}
function alertNear(p, r) { for (const n of npcs) if (n.team === 'enemy' && n.alive && !n.alerted && n.pos.distanceTo(p) < r) { n.alerted = true; n.react = rnd(.8, 1.6); n.last = player.pos.clone().add(new THREE.Vector3(rnd(-15, 15), 0, rnd(-15, 15))); } }

function eyePos(out) { return out.copy(camera.position); }
function camDir(out) { return camera.getWorldDirection(out); }
const breath = { p: 0, y: 0, air: 1, hold: false, tired: 0, rt: 0 };
let crossHitT = 0;
function playerFire() {
  if (player.drone) { const d = player.drone; blowDrone(d); return; }
  duckZamil(); battleAmb(true);
  const w = curW(), def = w.def;
  if (player.reloading > 0 || player.fireCd > 0) return;
  if (w.mag <= 0) { sfx('click'); if (w.res > 0) startReload(); player.fireCd = .25; return; }
  w.mag--; player.fireCd = 60 / def.rpm; player.shots++;
  const o = eyePos(_a.clone()), base = camDir(new THREE.Vector3());
  const moving = Math.hypot(player.vel.x, player.vel.z) > 1;
  const sp = def.spread * (player.ads ? (def.zoom > 3 ? .05 : .45) : 1) * (moving ? 1.6 : 1) * (player.onGround ? 1 : 2);
  const mzw = vmMuzzle.getWorldPosition(new THREE.Vector3());
  const now = performance.now() / 1000;
  if (now - player.lastShot > 14 && player.voiceCd <= 0 && npcs.some(n => n.team === 'enemy' && n.alive && n.pos.distanceTo(player.pos) < 160)) { speak('attack'); squadReady(); player.voiceCd = 8; }
  player.lastShot = now;
  if (def.guided) {
    const p = fireRocket(o.clone().addScaledVector(base, .8), base.clone(), true, 62, def.dmg, 8);
    p.guided = true; p.tgt = lockT > .6 ? lockTgt : null; p.grav = 0; p.life = 14;
    if (p.tgt) feed('الصاروخ مقفل على الهدف الحراري');
  } else if (def.rocket) {
    fireRocket(o.clone().addScaledVector(base, .8), base.clone(), true, 75);
  } else {
    let anyHit = false;
    for (let p = 0; p < (def.pellets || 1); p++) {
      const d = base.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(sp)).normalize();
      const h = castRay(o, d, def.range, 'ally');
      const hp = o.clone().addScaledVector(d, h.t);
      if (p < 2) tracer(mzw, hp, .025);
      if (shootDrones(o, d, Math.min(h.t, def.range), true)) { anyHit = true; continue; }
      if (h.kind === 'npc') { hurtNpc(h.obj, def.dmg * (h.head ? 2.6 : 1) * (h.obj.kind === 'merc' && !h.head ? .9 : 1), true, h.head, player.pos); blood(hp); anyHit = true; }
      else if (h.kind === 'truck') { hurtTruck(h.obj, def.truck || def.dmg * (def.kind === 'pkm' ? .45 : .3), true); puff(hp, { color: 0xffe0a0, size: .3, life: .08, add: true }); }
      else if (h.kind === 'tree') { heatTree(h.obj, def.dmg); puff(hp, { color: 0x5c6a32, size: .4, life: .4, grow: 1.5, op: .9, vel: new THREE.Vector3(0, -1, 0) }); }
      else if (h.t < def.range) dust(hp, def.zoom > 3);
    }
    if (anyHit) { player.hits++; crossHitT = .12; sfx('hit'); }
  }
  vmFlash.visible = true; vmFlash.material.rotation = rnd(0, 6); flashT = .04;
  flash.position.copy(camera.position); flash.intensity = 6; flash.distance = 10;
  recoil += def.kind === 'amr' ? .16 : def.kind === 'sn' ? .09 : def.rocket ? .12 : def.kind === 'sg' ? .08 : .028;
  player.pitch += (def.kind === 'amr' ? .045 : def.kind === 'sn' ? .02 : def.kind === 'sg' ? .025 : .006) * (player.ads ? .6 : 1);
  if (def.kind === 'amr') shake = Math.max(shake, .25);
  player.yaw += rnd(-.003, .003);
  sfx('gun', 0, .85, def.snd);
  alertNear(player.pos, 80);
}
let recoil = 0, flashT = 0;
function startReload() {
  const w = curW();
  if (player.reloading > 0 || w.mag >= w.def.mag || w.res <= 0) return;
  player.reloading = w.def.reload; player.ads = false; sfx('click');
}

function heavyFire(t, byPlayer) {
  const mp = t.muzzle.getWorldPosition(new THREE.Vector3());
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(t.gun.getWorldQuaternion(_q));
  if (byPlayer) camDir(d);
  if (t.kind === 'rkt') return truckRocket(t, mp, d, byPlayer);
  d.add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(HEAVY.spread)).normalize();
  const o = byPlayer ? camera.position.clone() : mp.clone();
  const h = castRay(o, d, HEAVY.range, byPlayer ? 'ally' : 'enemy');
  const hp = o.clone().addScaledVector(d, h.t);
  if (byPlayer) shootDrones(o, d, Math.min(h.t, HEAVY.range), true);
  const zu = t.kind === 'zu';
  // glowing red tracer; the 23 mm leaves a thick burning streak and a second faint glow around it
  tracer(mp, hp, zu ? .16 : .08, 0xff3010, zu ? .12 : .08); if (zu) tracer(mp, hp, .4, 0x801008, .1);
  puff(mp, { color: 0xff6a20, size: zu ? 1.8 : 1.0, life: .06, add: true });
  if (zu) {
    // high-explosive round: bursts on impact, blows up vehicles in a few hits (not right next to the firing truck)
    if (hp.distanceTo(t.pos) > 6) explode(hp, 2.6, 55, byPlayer, false);
    if (h.kind === 'truck') hurtTruck(h.obj, 150, byPlayer);
    puff(hp, { color: 0xff7a20, size: 2.2, life: .18, grow: 1.5, add: true });
    sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.3, [420, .32, 1.7]);
    if (byPlayer) { shake = Math.max(shake, .3); alertNear(t.pos, 200); player.shots++; }
    return;
  }
  if (h.kind === 'npc') { hurtNpc(h.obj, HEAVY.dmg * (h.head ? 2 : 1), byPlayer, h.head, t.pos); blood(hp); if (byPlayer) { crossHitT = .12; player.hits++; } }
  else if (h.kind === 'truck') { hurtTruck(h.obj, 48, byPlayer); puff(hp, { color: 0xffe0a0, size: .5, life: .08, add: true }); }
  else if (h.kind === 'tree') { heatTree(h.obj, HEAVY.dmg); puff(hp, { color: 0x5c6a32, size: .6, life: .4, grow: 1.5, op: .9 }); }
  else dust(hp, true);
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1, HEAVY.snd);
  if (byPlayer) { shake = Math.max(shake, .12); alertNear(t.pos, 140); player.shots++; }
}

// rocket technical: one rocket from the pod (a small scatter; salvos come from repeated shots)
function truckRocket(t, mp, d, byPlayer) {
  t.tube = ((t.tube || 0) + 1) % 12;
  mp.add(new THREE.Vector3(-.3 + (t.tube % 4) * .2, -.2 + (t.tube / 4 | 0) * .2, 0).applyQuaternion(t.gun.getWorldQuaternion(_q)));
  d = d.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)).multiplyScalar(byPlayer ? .012 : .035)).normalize();
  const pr = fireRocket(mp, d, byPlayer, 70, 170, 5.5); pr.owner = t; pr.grav = 2.2;
  for (let i = 0; i < 5; i++) puff(_v.copy(mp).addScaledVector(d, -1.2 - i * .4), { color: 0xcfc4b2, size: rnd(.8, 1.5), life: rnd(.8, 1.6), grow: 2, op: .5 });
  puff(mp, { color: 0xffa040, size: 1.2, life: .1, add: true });
  sfx('gun', byPlayer ? 0 : camera.position.distanceTo(mp), 1.1, [560, .3, 1]);
  if (byPlayer) { shake = Math.max(shake, .15); alertNear(t.pos, 200); player.shots++; }
}
// ================= PROJECTILES =================
const projectiles = [];
const rocketGeo = new THREE.CylinderGeometry(.05, .05, .6, 8); rocketGeo.rotateX(PI / 2);
function fireRocket(p, d, byPlayer, speed, dmg = 280, radius = 7) {
  const m = new THREE.Mesh(rocketGeo, mat(0x4a5236)); m.position.copy(p); m.lookAt(p.clone().add(d)); scene.add(m);
  const pr = { m, vel: d.clone().multiplyScalar(speed), byPlayer, life: 8, dmg, radius, grav: 1.2, trail: 0 };
  projectiles.push(pr); return pr;
}
// thermal lock: the hottest target near the crosshair (burning or running vehicles first, then people)
let lockTgt = null, lockT = 0;
function updateLock(dt) {
  const def = curW().def, el = $('lock');
  if (!def.guided || player.vehicle || !player.alive || !player.ads) { lockTgt = null; lockT = 0; el.classList.add('hide'); canvas.style.filter = ''; return; }
  canvas.style.filter = player.adsK > .8 ? 'grayscale(1) contrast(1.5) brightness(1.15)' : '';
  const o = camera.position, d = camDir(_d); let best = null, bs = .1;
  const test = (p, w, obj) => { _b.copy(p).sub(o); const L = _b.length(); if (L > 700 || L < 15) return; const ang = Math.acos(clamp(_b.dot(d) / L, -1, 1)) * w; if (ang < bs && los(_a.copy(o), _c.copy(p))) { bs = ang; best = obj; } };
  for (const t of trucks) if (!t.wrecked && t.team === 'enemy') test(_v.copy(t.pos).setY(t.pos.y + 1.2), .6, t);
  for (const n of npcs) if (n.alive && n.team === 'enemy') test(_v.set(n.pos.x, n.pos.y + 1.2, n.pos.z), 1, n);
  if (best && best === lockTgt) lockT = Math.min(1, lockT + dt * .9); else { lockTgt = best; lockT = 0; }
  if (!lockTgt) { el.classList.add('hide'); return; }
  const tp = (lockTgt.wheels ? _v.copy(lockTgt.pos).setY(lockTgt.pos.y + 1.2) : _v.set(lockTgt.pos.x, lockTgt.pos.y + 1.2, lockTgt.pos.z)).project(camera);
  el.classList.remove('hide'); el.classList.toggle('on', lockT > .6);
  el.style.left = (tp.x * .5 + .5) * VW() + 'px'; el.style.top = (-tp.y * .5 + .5) * VH() + 'px';
  el.textContent = lockT > .6 ? 'مقفل' : 'تتبّع…';
}
function dropBomb(p, vel) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.1, 4, 8), mat(0x50544a)); m.position.copy(p); scene.add(m);
  projectiles.push({ m, vel: vel.clone(), byPlayer: true, life: 15, dmg: 520, radius: 14, grav: 9.8, bomb: true, trail: 0 });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt; p.vel.y -= p.grav * dt;
    if (p.guided) { // Konkurs: home on the locked heat source, otherwise ride the line of sight to the crosshair
      let aim = null;
      if (p.tgt && (p.tgt.wheels ? !p.tgt.wrecked : p.tgt.alive)) aim = _v.copy(p.tgt.pos).setY(p.tgt.pos.y + 1.1);
      else if (p.byPlayer && player.alive && curW().def.guided) aim = _v.copy(camera.position).addScaledVector(camDir(_d), camera.position.distanceTo(p.m.position) + 40);
      if (aim) { const sp = p.vel.length(), want = aim.sub(p.m.position).normalize(); p.vel.normalize().lerp(want, Math.min(1, dt * 2.6)).normalize().multiplyScalar(sp); }
    }
    if (p.gren) {
      p.fuse -= dt;
      const np = _v.copy(p.m.position).addScaledVector(p.vel, dt), gy = hAt(np.x, np.z);
      let bounce = np.y < gy + .17;
      for (const s of solids) if (np.x > s.x0 && np.x < s.x1 && np.z > s.z0 && np.z < s.z1 && np.y > s.y0 && np.y < s.y1) { p.vel.x *= -.35; p.vel.z *= -.35; np.copy(p.m.position); break; }
      if (bounce) { np.y = gy + .17; p.vel.y = Math.abs(p.vel.y) * .3; p.vel.x *= .6; p.vel.z *= .6; if (Math.abs(p.vel.y) > 1) sfx('click', camera.position.distanceTo(np), .5); }
      p.m.position.copy(np); p.m.rotation.x += dt * Math.min(8, Math.hypot(p.vel.x, p.vel.z) * 1.5);
      if (p.fuse <= 0) { explode(p.m.position.clone().setY(p.m.position.y + .2), p.radius, p.dmg, true); scene.remove(p.m); projectiles.splice(i, 1); }
      continue;
    }
    const prev = p.m.position.clone();
    p.m.position.addScaledVector(p.vel, dt);
    p.m.lookAt(_v.copy(p.m.position).add(p.vel));
    if (p.bomb) p.m.rotateX(PI / 2);
    if (!p.bomb && (p.trail -= dt) <= 0) { p.trail = .02; puff(p.m.position, { color: 0xbdb3a6, size: .5, life: 1.2, grow: 3, op: .6 }); puff(p.m.position, { color: 0xffa040, size: .3, life: .06, add: true }); }
    const pos = p.m.position;
    let hit = pos.y < Math.max(hAt(pos.x, pos.z), seaY) || p.life <= 0;
    if (!hit) for (const s of solids) if (pos.x > s.x0 && pos.x < s.x1 && pos.z > s.z0 && pos.z < s.z1 && pos.y > s.y0 && pos.y < s.y1) { hit = true; break; }
    if (!hit && !p.bomb) {
      if (!(p.guided && p.tgt && p.tgt.wheels)) for (const n of npcs) if (n.alive && n.team === (p.byPlayer ? 'enemy' : 'ally') && _v.set(n.pos.x, n.pos.y + 1, n.pos.z).distanceTo(pos) < 1.1) { hit = true; break; }
      for (const t of trucks) if (!t.wrecked && t !== player.vehicle && t !== p.owner && _v.copy(t.pos).setY(t.pos.y + 1.1).distanceTo(pos) < 2.3) { hit = true; p.direct = t; break; }
    }
    if (hit) {
      if (pos.y < hAt(pos.x, pos.z)) pos.copy(prev);
      if (p.direct) hurtTruck(p.direct, p.dmg, p.byPlayer); // a direct hit on the vehicle
      explode(pos.clone(), p.radius, p.dmg, p.byPlayer, p.bomb);
      scene.remove(p.m); projectiles.splice(i, 1);
    }
  }
}

// ================= AIR SUPPORT =================
const aircraft = [];
// attack helicopter: "Boeing AH-64D Apache Combat Helicopter" by Muhamad Mirza Arrafi (Sketchfab), CC BY 4.0;
// main and tail rotors split into their own parts so they can spin
let heliModel = null;
import('./lib/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load('models/heli.glb', gl => {
  const r = gl.scene; r.rotation.y = -PI / 2;                    // nose along +x in the model -> +z here
  r.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const m = new THREE.Group(); m.add(r); m.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(m); const k = 16 / (bb.max.z - bb.min.z);
  m.scale.setScalar(k); m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m);
  r.position.sub(bb.getCenter(new THREE.Vector3()).divideScalar(k)); m.updateMatrixWorld(true);
  for (const [name, piv] of [['rotor', 'rotP'], ['tail', 'tailP']]) {
    const n = r.getObjectByName(name); if (!n) continue;
    const c = new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3());
    const p = new THREE.Group(); p.name = piv; p.position.copy(m.worldToLocal(c)); m.add(p); p.updateMatrixWorld(true); p.attach(n);
  }
  heliModel = m;
})).catch(() => {});
function makeHeli() {
  if (heliModel) {
    const g = new THREE.Group(), m = heliModel.clone(true); g.add(m);
    const rot = m.getObjectByName('rotP') || new THREE.Group(), tr = m.getObjectByName('tailP') || new THREE.Group();
    scene.add(g); return { g, rot, tr };
  }
  const g = new THREE.Group(), c = mat(0x4b5340), dk = mat(0x1d1f1b);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), c); body.scale.set(1.3, 1.25, 3); body.castShadow = true; g.add(body);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 10, 0, PI * 2, 0, PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: .2, metalness: .6 })); glass.position.set(0, .3, 1.9); glass.rotation.x = .9; glass.scale.set(1, 1, .9); g.add(glass);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.18, .38, 6, 8), c); tail.rotation.x = PI / 2; tail.position.set(0, .4, -5); g.add(tail);
  box(.1, 1.6, .9, c, 0, 1.1, -7.8, g);
  box(4, .12, .7, c, 0, -.2, .2, g);
  for (const s of [-1.8, 1.8]) { const pod = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 1.3, 8), dk); pod.rotation.x = PI / 2; pod.position.set(s, -.45, .3); g.add(pod); }
  for (const s of [-.9, .9]) box(.08, .08, 3.4, dk, s, -1.35, .2, g);
  const rot = new THREE.Group(); rot.position.y = 1.45; g.add(rot);
  for (let k = 0; k < 4; k++) box(.35, .05, 7.2, dk, 0, 0, 0, rot).rotation.y = k * PI / 4;
  const tr = new THREE.Group(); tr.position.set(.2, 1.2, -7.9); g.add(tr);
  box(.04, 1.6, .15, dk, 0, 0, 0, tr);
  scene.add(g); return { g, rot, tr };
}
// ground-attack jet in the style of the Su-25: slim fuselage, bubble canopy, engine pods under straight shoulder wings,
// tall fin, bombs and rocket pods on pylons, desert camouflage
let jetCamo = null;
function makeJet() {
  if (!jetCamo) jetCamo = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b59a6c'; g.fillRect(0, 0, w, h);
    for (const [c, n, r] of [['#7a6142', 14, 34], ['#5f6a48', 12, 28], ['#cdb88e', 10, 20]]) for (let i = 0; i < n; i++) {
      g.fillStyle = c; g.beginPath(); const x = rnd(0, w), y = rnd(0, h);
      for (let k = 0; k < 9; k++) { const a = k / 9 * PI * 2, rr = r * rnd(.5, 1.1); g.lineTo(x + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr * .8); }
      g.fill();
    }
    g.strokeStyle = 'rgba(40,35,25,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  const g = new THREE.Group(), camo = new THREE.MeshStandardMaterial({ map: jetCamo, roughness: .7, metalness: .2 });
  const belly = new THREE.MeshStandardMaterial({ color: 0x8fa3b0, roughness: .6, metalness: .25 }), dk = mat(0x2a2d30), metal = new THREE.MeshStandardMaterial({ color: 0x55585b, roughness: .35, metalness: .8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x24333d, roughness: .05, metalness: .7, transparent: true, opacity: .85 });
  // fuselage: lathe profile along z (nose at +z)
  const prof = [[0, 7.6], [.12, 7.3], [.42, 6.4], [.62, 5.2], [.78, 3.6], [.84, 1.5], [.82, -1.5], [.72, -4.2], [.5, -6.3], [.36, -7.2]].map(([r, z]) => new THREE.Vector2(r, z));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), camo); fus.rotation.x = PI / 2; fus.rotation.z = PI; fus.scale.set(1, 1, 1.1); g.add(fus);
  const fusB = fus.clone(); fusB.material = belly; fusB.scale.set(.98, 1, 1.06); fusB.position.y = -.06; g.add(fusB);
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.4, 4), metal); pit.rotation.x = PI / 2; pit.position.z = 8.3; g.add(pit);  // pitot
  // canopy and its frame
  const can = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 10, 0, PI * 2, 0, PI / 2), glass); can.scale.set(1, .85, 2.3); can.position.set(0, .62, 3.4); g.add(can);
  box(.05, .5, .05, dk, 0, .95, 4.25, g); box(.9, .05, .05, dk, 0, .62, 2.3, g);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, 5), camo); spine.position.set(0, .7, -.8); g.add(spine);
  // straight, slightly swept shoulder wings with thickness and wingtip pods
  const wsh = new THREE.Shape(); wsh.moveTo(0, 1.6); wsh.lineTo(7.2, .2); wsh.lineTo(7.2, -1.1); wsh.lineTo(0, -1.6); wsh.closePath();
  const wgeo = new THREE.ExtrudeGeometry(wsh, { depth: .18, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 1 });
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(wgeo, camo); w.rotation.x = PI / 2; w.position.set(0, .35, -.4); w.scale.x = sx; w.rotation.y = -sx * .04; g.add(w);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(.16, 1.6, 4, 8), metal); tip.rotation.x = PI / 2; tip.position.set(sx * 7.3, .28, -.3); g.add(tip);
    // engine nacelle hugging the fuselage, intake in front, glowing nozzle behind
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, 5.6, 14), camo); nac.rotation.x = PI / 2; nac.position.set(sx * 1.05, .05, -1.6); g.add(nac);
    const ink = new THREE.Mesh(new THREE.TorusGeometry(.42, .1, 6, 14), dk); ink.position.set(sx * 1.05, .05, 1.2); g.add(ink);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(.42, .36, .7, 14, 1, true), metal); noz.rotation.x = PI / 2; noz.position.set(sx * 1.05, .05, -4.7); g.add(noz);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(.36, 14), new THREE.MeshBasicMaterial({ color: 0xff7a2a })); glow.position.set(sx * 1.05, .05, -4.9); glow.rotation.y = PI; g.add(glow);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xff9a40, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.position.set(sx * 1.05, .05, -5.6); fl.scale.set(1.4, 1.4, 1); g.add(fl);
    // tailplanes
    const tp = new THREE.Shape(); tp.moveTo(0, .9); tp.lineTo(2.8, -.2); tp.lineTo(2.8, -.9); tp.lineTo(0, -1.1); tp.closePath();
    const t = new THREE.Mesh(new THREE.ExtrudeGeometry(tp, { depth: .1, bevelEnabled: false }), camo); t.rotation.x = PI / 2; t.position.set(0, .45, -6.4); t.scale.x = sx; g.add(t);
    // pylons: an iron bomb inboard, a rocket pod outboard
    for (const [px, kind] of [[2.6, 'bomb'], [4.4, 'pod']]) {
      box(.08, .3, 1.2, dk, sx * px, .02, -.4, g);
      if (kind === 'bomb') {
        const bm = new THREE.Mesh(new THREE.CapsuleGeometry(.2, 1.4, 4, 10), mat(0x4a5040)); bm.rotation.x = PI / 2; bm.position.set(sx * px, -.32, -.3); g.add(bm);
        for (let k = 0; k < 4; k++) box(.02, .3, .3, mat(0x4a5040), sx * px, -.32, -1.3, g).rotation.z = k * PI / 4;
      } else {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, 1.9, 12), mat(0x5d6148)); pod.rotation.x = PI / 2; pod.position.set(sx * px, -.34, -.3); g.add(pod);
        const face = new THREE.Mesh(new THREE.CircleGeometry(.24, 12), dk); face.position.set(sx * px, -.34, .66); g.add(face);
      }
    }
  }
  // tall swept fin with a rudder line
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(2.8, 0); fin.lineTo(3.2, 3.0); fin.lineTo(2.3, 3.0); fin.closePath();
  const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: .12, bevelEnabled: false }), camo); fm.rotation.y = PI / 2; fm.position.set(-.06, .6, -4.3); g.add(fm);
  box(.14, 2.4, .05, dk, 0, 1.9, -6.3, g).rotation.x = -.3;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(1.15);
  scene.add(g); return { g };
}
let markerT = 0, markerP = new THREE.Vector3();
function aimGround() {
  const o = camera.position, d = camDir(new THREE.Vector3());
  const t = Math.min(rayTerrain(o, d, 380), castRay(o, d, 380, 'ally').t);
  if (!isFinite(t) || t >= 380) return null;
  return o.clone().addScaledVector(d, t);
}
function callAir(type) {
  $('air').classList.add('hide');
  if (player.airCd > 0) return say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية');
  const tgt = aimGround();
  if (!tgt) return say('صوّب على الأرض لتحديد الهدف');
  if (tgt.distanceTo(player.pos) < 25) return say('الهدف قريب جدًا منك!');
  markerP.copy(tgt); markerT = 14;
  const dir = new THREE.Vector3(tgt.x - player.pos.x, 0, tgt.z - player.pos.z).normalize();
  if (type === 'heli') {
    const h = makeHeli();
    const start = tgt.clone().addScaledVector(dir, -520).setY(tgt.y + 70);
    h.g.position.copy(start);
    aircraft.push({ type, ...h, pos: h.g.position, target: tgt, phase: 'in', shots: 10, cd: 0, t: 0, dir });
    rotor(true);
    say('الهليكوبتر في الطريق');
  } else {
    const j = makeJet(), speed = 120, alt = 75;
    const start = tgt.clone().addScaledVector(dir, -1000).setY(tgt.y + alt);
    j.g.position.copy(start);
    aircraft.push({ type, ...j, pos: j.g.position, target: tgt, vel: dir.clone().multiplyScalar(speed), lead: speed * Math.sqrt(2 * alt / 9.8), dropped: 0, t: 0 });
    setTimeout(() => sfx('jet', 0, 1), 3500);
    say('الطائرة في الطريق، ابتعد عن الهدف');
  }
  player.airCd = 50;
}
function updateAir(dt) {
  if (markerT > 0) { markerT -= dt; if (Math.random() < dt * 14) puff(_v.copy(markerP).add(new THREE.Vector3(rnd(-.3, .3), .5, rnd(-.3, .3))), { color: 0xd8342a, size: 1.4, life: 3, grow: 2.5, op: .7, vel: new THREE.Vector3(rnd(-.6, .6), 3, rnd(-.6, .6)) }); }
  for (let i = aircraft.length - 1; i >= 0; i--) {
    const a = aircraft[i]; a.t += dt;
    if (a.type === 'heli') {
      a.rot.rotation.y += dt * 28; a.tr.rotation.x += dt * 40;
      const toT = new THREE.Vector3().subVectors(a.target, a.pos); toT.y = 0;
      const dist = toT.length();
      if (a.phase === 'in') {
        const v = toT.normalize().multiplyScalar(dist > 160 ? 45 : 18);
        a.pos.addScaledVector(v, dt); a.pos.y = lerp(a.pos.y, a.target.y + 42, dt * .6);
        a.g.rotation.set(-.15, Math.atan2(v.x, v.z), 0);
        if (dist < 115) a.phase = 'atk';
      } else if (a.phase === 'atk') {
        a.pos.addScaledVector(toT.normalize(), dt * 6);
        a.g.rotation.y = Math.atan2(toT.x, toT.z);
        if ((a.cd -= dt) <= 0) {
          a.cd = .4;
          let aim = a.target.clone().add(new THREE.Vector3(rnd(-7, 7), 0, rnd(-7, 7)));
          const en = npcs.filter(n => n.alive && n.team === 'enemy' && n.pos.distanceTo(a.target) < 30);
          if (en.length && Math.random() < .7) aim = en[Math.random() * en.length | 0].pos.clone();
          for (const t of trucks) if (t.team === 'enemy' && !t.wrecked && t.pos.distanceTo(a.target) < 30 && Math.random() < .5) aim = t.pos.clone();
          const from = new THREE.Vector3((a.shots % 2 ? 1.8 : -1.8), -.5, 1).applyMatrix4(a.g.matrixWorld);
          fireRocket(from, aim.sub(from).normalize(), true, 95, 230, 6.5);
          sfx('gun', camera.position.distanceTo(a.pos), 1.2, [600, .3, 1]);
          if (--a.shots <= 0) { a.phase = 'out'; a.t = 0; }
        }
      } else {
        a.pos.addScaledVector(a.dir, dt * 55); a.pos.y += dt * 8;
        a.g.rotation.set(-.2, Math.atan2(a.dir.x, a.dir.z), 0);
        if (a.t > 12) { scene.remove(a.g); aircraft.splice(i, 1); rotor(false); continue; }
      }
      if (rotorNode) rotorNode.g.gain.value = clamp(1.2 / (1 + camera.position.distanceTo(a.pos) / 60), 0, .9);
    } else {
      if (a.dropped >= 3) { a.climb = Math.min((a.climb || 0) + dt * 30, 45); a.vel.y = a.climb; a.bank = Math.min((a.bank || 0) + dt * .9, 1.1); a.vel.applyAxisAngle(_up, dt * .35); if (!a.flares && a.climb > 12) { a.flares = true; for (let k = 0; k < 14; k++) puff(a.pos.clone().add(new THREE.Vector3(rnd(-2, 2), -1, rnd(-2, 2))), { color: 0xffe0a0, size: 1.1, life: 2.2, grow: .4, op: 1, add: true, vel: new THREE.Vector3(rnd(-14, 14), rnd(-14, -4), rnd(-14, 14)) }); sfx('jet', camera.position.distanceTo(a.pos), .7); } }
      else a.bank = Math.sin(a.t * .7) * .12;
      a.pos.addScaledVector(a.vel, dt);
      a.g.rotation.set(-Math.atan2(a.vel.y, Math.hypot(a.vel.x, a.vel.z)), Math.atan2(a.vel.x, a.vel.z), a.bank || 0, 'YXZ');
      if (Math.random() < dt * 30) puff(_v.set(0, .1, -6.4).applyMatrix4(a.g.matrixWorld), { color: 0x9a948a, size: 1.6, life: 1.6, grow: 3, op: .22, vel: new THREE.Vector3() });
      const hd = Math.hypot(a.target.x - a.pos.x, a.target.z - a.pos.z);
      const ahead = (a.target.x - a.pos.x) * a.vel.x + (a.target.z - a.pos.z) * a.vel.z > 0;
      if (a.dropped < 3 && ahead && hd <= a.lead + a.dropped * 10) { dropBomb(a.pos.clone().setY(a.pos.y - 1), a.vel.clone().multiplyScalar(.98)); a.dropped++; }
      if (a.t > 30) { scene.remove(a.g); aircraft.splice(i, 1); }
    }
  }
}

// ================= AI =================
function findTarget(n) {
  const eye = _a.set(n.pos.x, n.pos.y + 1.55, n.pos.z);
  let best = null, bd = 1e9;
  const range = n.team === 'ally' ? 120 : n.alerted ? 115 : 70;
  const fwdX = Math.sin(n.yaw), fwdZ = Math.cos(n.yaw);
  const consider = (t) => {
    tgtPos(t, _b);
    const d = eye.distanceTo(_b);
    if (d > range || d >= bd) return;
    if (n.team === 'enemy' && !n.alerted && d > 28) {
      const dot = ((_b.x - eye.x) * fwdX + (_b.z - eye.z) * fwdZ) / d;
      if (dot < .35) return;
    }
    if (!los(eye, _b)) return;
    best = t; bd = d;
  };
  if (n.team === 'enemy') {
    if (player.alive) consider(player);
    for (const m of npcs) if (m.team === 'ally' && m.alive && !m.downed) consider(m);
  } else for (const m of npcs) if (m.team === 'enemy' && m.alive) consider(m);
  return best;
}
function moveNpc(n, gx2, gz2, speed, dt) {
  const dx = gx2 - n.pos.x, dz = gz2 - n.pos.z, d = Math.hypot(dx, dz);
  if (d < .6) { n.walk = 0; return true; }
  const s = Math.min(d, speed * dt);
  let nx = n.pos.x + dx / d * s, nz = n.pos.z + dz / d * s;
  for (const b of solids) {
    if (nx > b.x0 - .4 && nx < b.x1 + .4 && nz > b.z0 - .4 && nz < b.z1 + .4 && n.pos.y < b.y1 - .5) {
      // slide around
      const ox = Math.min(Math.abs(nx - (b.x0 - .4)), Math.abs(nx - (b.x1 + .4))), oz = Math.min(Math.abs(nz - (b.z0 - .4)), Math.abs(nz - (b.z1 + .4)));
      if (ox < oz) nx = n.pos.x; else nz = n.pos.z;
    }
  }
  if (hAt(nx, nz) < seaY - .4) { nx = n.pos.x; nz = n.pos.z; }
  n.pos.x = clamp(nx, -PLAY, PLAY); n.pos.z = clamp(nz, -PLAY, PLAY);
  n.walk = speed;
  n.yawGoal = Math.atan2(dx, dz);
  return false;
}
function turnTo(n, yaw, dt, k = 8) {
  let d = yaw - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  n.yaw += d * Math.min(1, dt * k);
}
function updateNpc(n, dt) {
  if (!n.alive || n.downed) {
    n.deadT += dt;
    const k = Math.min(1, n.deadT * 3);
    n.g.rotation.set(-k * PI / 2 * .98, n.yaw, 0);
    n.g.position.set(n.pos.x, n.pos.y + k * .15, n.pos.z);
    if (!n.alive && n.deadT > 25) n.g.visible = false;
    if (n.downed) {
      const d = player.pos.distanceTo(n.pos);
      if (d < 2.6 && player.alive && !player.vehicle) {
        reviveTarget = n; n.rev = (n.rev || 0) + dt;
        if (n.rev > 2.5) { n.downed = false; n.hp = 80; n.rev = 0; n.deadT = 0; n.g.rotation.set(0, n.yaw, 0); feed('تم إسعاف ' + n.name); }
      } else n.rev = 0;
    }
    return;
  }
  if (n.truck) { n.pos.copy(truckMount(n.truck, _v)); n.pos.y -= 1.0; }
  if (n.inside && n.onCar && !n.onCar.wrecked) { n.pos.set(...n.inside).applyMatrix4(n.onCar.g.matrixWorld); n.g.visible = false; }
  else if (!n.roof) n.pos.y = hAt(n.pos.x, n.pos.z);
  n.think -= dt; n.react -= dt; n.fireCd -= dt;
  if (n.think <= 0) {
    n.think = rnd(.25, .45);
    const t = findTarget(n);
    if (t && t !== n.target && n.team === 'enemy') n.react = rnd(.7, 1.4);
    if (t && n.flee > 0) {} else if (t) { n.target = t; n.alerted = true; n.last = tgtPos(t, new THREE.Vector3()); if (n.team === 'enemy') alertNear(n.pos, 30); }
    else n.target = null;
  }
  const t = n.target;
  n.walk = 0;
  if (t && (t.alive === false || t.downed)) n.target = null;
  n.cryT -= dt;
  if (n.flee > 0 && n.team === 'enemy') n.target = null;
  if (n.team === 'ally') allyMove(n, dt);
  else if (!n.truck && !n.roof) enemyMove(n, dt);
  if (n.target) {
    tgtPos(n.target, _b);
    const yaw = Math.atan2(_b.x - n.pos.x, _b.z - n.pos.z);
    if (n.truck) {
      const tr = n.truck;
      const ly = Math.atan2(Math.sin(yaw - tr.yaw), Math.cos(yaw - tr.yaw));
      tr.aimYaw = lerp(tr.aimYaw, ly, Math.min(1, dt * 3));
      const mp = truckMount(tr, _a);
      tr.aimPitch = lerp(tr.aimPitch, -Math.atan2(_b.y - mp.y, Math.hypot(_b.x - mp.x, _b.z - mp.z)), Math.min(1, dt * 3));
      n.yaw = yaw;
    } else turnTo(n, yaw, dt, 10);
    if (n.react <= 0 && n.fireCd <= 0 && !(n.flee > 0)) {
      const rk = n.truck && n.truck.kind === 'rkt';
      if (rk) { const tr = n.truck, mp = tr.muzzle.getWorldPosition(new THREE.Vector3()); tgtPos(n.target, _b); const dd = mp.distanceTo(_b);
        const dir = _b.clone().sub(mp); dir.y += dd * dd * 1.1 / (2 * 70 * 70) * 2.2 / 1.1; truckRocket(tr, mp, dir.normalize(), false); }
      else npcFire(n, !!n.truck);
      if (--n.burst <= 0) { n.burst = rk ? 4 : n.truck ? 6 + (Math.random() * 5 | 0) : 2 + (Math.random() * 3 | 0); n.fireCd = rk ? rnd(5, 8) : n.team === 'ally' ? rnd(.6, 1.4) : rnd(1.8, 3.6); }
      else n.fireCd = rk ? .35 : 60 / (n.truck ? HEAVY.rpm : n.rpm);
    }
  } else if (n.yawGoal != null && n.walk > 0) turnTo(n, n.yawGoal, dt, 6);
  // animate
  n.phase = (n.phase || 0) + dt * n.walk * 2.2;
  const sw = n.walk > 0 ? Math.sin(n.phase) * .6 : 0;
  n.legs[0].rotation.x = sw; n.legs[1].rotation.x = -sw; if (n.rig) n.rig.apply();
  n.g.position.copy(n.pos); n.g.rotation.set(0, n.yaw, 0);
}
function allyMove(n, dt) {
  const mode = player.sqMode;
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  const off = [[-3.5, -3], [3.5, -3], [0, -6.5]][n.slot];
  let gx2 = player.pos.x - fz * off[0] + fx * off[1], gz2 = player.pos.z + fx * off[0] + fz * off[1];
  if (player.vehicle) { gx2 = player.pos.x + off[0]; gz2 = player.pos.z + off[1] - 4; }
  if (mode === 2) { if (!n.hold) n.hold = n.pos.clone(); gx2 = n.hold.x; gz2 = n.hold.z; } else n.hold = null;
  if (mode === 1) {
    let best = null, bd = 1e9;
    for (const e of npcs) if (e.team === 'enemy' && e.alive && e.alerted) { const d = e.pos.distanceTo(n.pos); if (d < bd) { bd = d; best = e; } }
    if (best && (bd > 28 || !n.target)) { gx2 = best.pos.x + (n.slot - 1) * 5; gz2 = best.pos.z + (n.slot - 1) * 3; }
  }
  const d = Math.hypot(gx2 - n.pos.x, gz2 - n.pos.z);
  if (n.target && mode !== 1 && d < 14) return;
  if (d > 1.5) moveNpc(n, gx2, gz2, d > 12 ? 6.5 : 4.2, dt);
}
function enemyMove(n, dt) {
  if (n.flee > 0) { // running for their lives, away from the player
    n.flee -= dt;
    const ax = n.pos.x - player.pos.x, az = n.pos.z - player.pos.z, L = Math.hypot(ax, az) || 1;
    moveNpc(n, n.pos.x + ax / L * 8 + rnd(-2, 2), n.pos.z + az / L * 8 + rnd(-2, 2), 5.8, dt);
    n.target = null;
    return;
  }
  if (!n.alerted) {
    n.wait -= dt;
    if (n.wait <= 0) {
      if (!n.goal) n.goal = new THREE.Vector3(n.home.x + rnd(-8, 8), 0, n.home.z + rnd(-8, 8));
      if (moveNpc(n, n.goal.x, n.goal.z, 1.3, dt)) { n.goal = null; n.wait = rnd(2, 6); }
    }
    return;
  }
  if (n.target) {
    n.strafe = (n.strafe || 0) - dt;
    if (n.strafe <= 0) { n.strafe = rnd(2, 4); n.goal = n.pos.clone().add(new THREE.Vector3(rnd(-5, 5), 0, rnd(-5, 5))); }
    tgtPos(n.target, _b);
    const d = n.pos.distanceTo(_b);
    if (d > 60) { moveNpc(n, _b.x, _b.z, 3.5, dt); return; }
    if (n.goal && moveNpc(n, n.goal.x, n.goal.z, 2.5, dt)) n.goal = null;
  } else if (n.last) {
    if (moveNpc(n, n.last.x, n.last.z, 3.6, dt) || n.pos.distanceTo(n.last) < 8) n.last = null;
  }
}

// ================= VEHICLE CONTROL =================
function nearestTruck() {
  let best = null, bd = 4.8;
  for (const t of trucks) {
    if (t.wrecked || t.team === 'enemy' || t.civ || t.launcher) continue;
    const d = Math.hypot(t.pos.x - player.pos.x, t.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function enterVehicle(t) {
  player.vehicle = t; t.team = 'ally'; vm.visible = false; player.ads = false;
  $('wn').textContent = t.kind === 'zu' ? 'معدل 23' : t.kind === 'rkt' ? 'راجمة صواريخ' : 'دوشكا 12.7'; $('heat').classList.remove('hide');
  say('أنت على الرشاش الثقيل. حرّك العصا للقيادة');
}
function exitVehicle() {
  const t = player.vehicle; if (!t) return;
  player.vehicle = null; vm.visible = true;
  const sx = Math.cos(t.yaw) * 2.6, sz = -Math.sin(t.yaw) * 2.6;
  player.pos.set(t.pos.x + sx, hAt(t.pos.x + sx, t.pos.z + sz), t.pos.z + sz);
  t.speed = 0; $('heat').classList.add('hide'); $('wn').textContent = curW().def.name;
}
function updateTruck(t, dt) {
  if (t.wrecked) {
    if (t.smoke > 0) { t.smoke -= dt; if (Math.random() < dt * 8) puff(_v.copy(t.pos).setY(t.pos.y + 1.5), { color: 0x2c2622, size: 2, life: 3, grow: 2, op: .7, vel: new THREE.Vector3(rnd(-.4, .4), 3, rnd(-.4, .4)) }); if (Math.random() < dt * 6) puff(_v.copy(t.pos).setY(t.pos.y + 1.2), { color: 0xff7a20, size: 1.2, life: .3, add: true }); }
    return;
  }
  t.heat = Math.max(0, t.heat - dt * .35);
  // damage states: smoke, then fire, then cook-off explosion
  if (t.hp < 450 && Math.random() < dt * (t.hp < 220 ? 14 : 5)) puff(_v.copy(t.pos).add(new THREE.Vector3(Math.sin(t.yaw) * 1.3, 1.5, Math.cos(t.yaw) * 1.3)), { color: t.hp < 220 ? 0x221d1a : 0x77706a, size: 1.2, life: 2.5, grow: 2.2, op: .7, vel: new THREE.Vector3(rnd(-.4, .4), 2.6, rnd(-.4, .4)) });
  if (t.onFire) {
    if (Math.random() < dt * 16) puff(_v.copy(t.pos).add(new THREE.Vector3(Math.sin(t.yaw) * 1.3 + rnd(-.6, .6), 1.4, Math.cos(t.yaw) * 1.3 + rnd(-.6, .6))), { color: Math.random() < .5 ? 0xff7a1e : 0xffc04a, size: rnd(.6, 1.1), life: .5, grow: .6, add: true, vel: new THREE.Vector3(0, 2.2, 0) });
    t.hp -= dt * 22;
    if (t.hp <= 0) { hurtTruck(t, 1, !!t.lastBy); return; }
  }
  if (player.vehicle === t) {
    const th = -input.my, st = -input.mx;
    t.speed += th * (th * t.speed < 0 ? 16 : 7) * dt;
    t.speed -= t.slope * 9.8 * .55 * dt;
    t.speed *= 1 - dt * (Math.abs(th) > .1 ? .25 : 1.2);
    t.speed = clamp(t.speed, -6, 17);
    t.yaw += st * clamp(t.speed / 6, -1, 1) * 1.1 * dt;
    let nx = t.pos.x + Math.sin(t.yaw) * t.speed * dt, nz = t.pos.z + Math.cos(t.yaw) * t.speed * dt;
    let blocked = Math.abs(nx) > PLAY || Math.abs(nz) > PLAY || hAt(nx, nz) < seaY - .3;
    for (const s of solids) if (nx > s.x0 - 1.6 && nx < s.x1 + 1.6 && nz > s.z0 - 1.6 && nz < s.z1 + 1.6 && t.pos.y < s.y1 - 1) blocked = true;
    for (const o of trucks) if (o !== t && Math.hypot(o.pos.x - nx, o.pos.z - nz) < 3.6) blocked = true;
    if (blocked) t.speed *= -.2; else { t.pos.x = nx; t.pos.z = nz; }
    for (const w of t.wheels) w.rotation.x += t.speed * dt / .42;
    // turret follows camera
    const want = Math.atan2(Math.sin(player.yaw + PI - t.yaw), Math.cos(player.yaw + PI - t.yaw));
    t.aimYaw = want; t.aimPitch = -player.pitch;
    if (input.fire && t.fireCd <= 0 && t.heat < 1) { heavyFire(t, true); t.fireCd = 60 / (t.kind === 'zu' ? 330 : t.kind === 'rkt' ? 110 : HEAVY.rpm); t.heat += .028; if (t.heat >= 1) { t.heat = 1.6; say('الرشاش حامي! انتظر'); } }
  } else if (t.boss && !t.wrecked) bossDrive(t, dt);
  else if (t.drive && t.team === 'enemy' && t.gunner && t.gunner.alive) aiDrive(t, dt);
  else if (Math.abs(t.speed) > .05) { t.speed *= 1 - dt * 1.6; moveVehicle(t, dt); }
  t.fireCd -= dt;
  placeTruck(t, dt);
  t.turret.rotation.y = t.aimYaw; t.gun.rotation.x = clamp(t.aimPitch, -.6, .35);
  t.g.updateMatrixWorld();
}

// ================= INPUT =================
const input = { mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, sprint: false, keys: {} };
const touches = new Map();
const joy = $('joy'), joyK = joy.firstElementChild;
const tz = $('tz');
function lookSens() { const z = player.ads ? (player.vehicle ? .45 : curW().def.zoom ? 1 / curW().def.zoom : .6) : 1; return z; }
tz.addEventListener('touchstart', e => {
  e.preventDefault(); audioInit();
  for (const t of e.changedTouches) {
    if (TX(t) < VW() * .42 && !touches.has('joy')) {
      touches.set(t.identifier, { type: 'joy', sx: TX(t), sy: TY(t) }); touches.set('joy', 1);
      joy.style.left = TX(t) + 'px'; joy.style.top = TY(t) + 'px'; joy.classList.remove('hide');
    } else touches.set(t.identifier, { type: 'look', lx: TX(t), ly: TY(t) });
  }
}, { passive: false });
addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    const o = touches.get(t.identifier); if (!o) continue;
    e.preventDefault();
    if (o.type === 'joy') {
      let dx = TX(t) - o.sx, dy = TY(t) - o.sy; const l = Math.hypot(dx, dy), m = 50;
      if (l > m) { dx *= m / l; dy *= m / l; }
      input.mx = dx / m; input.my = dy / m; input.sprint = l > 70;
      joyK.style.transform = `translate(${dx}px,${dy}px)`;
    } else {
      input.lookX += (TX(t) - o.lx); input.lookY += (TY(t) - o.ly); o.lx = TX(t); o.ly = TY(t);
    }
  }
}, { passive: false });
function endTouch(e) {
  for (const t of e.changedTouches) {
    const o = touches.get(t.identifier); if (!o) continue;
    if (o.type === 'joy') { touches.delete('joy'); input.mx = input.my = 0; input.sprint = false; joy.classList.add('hide'); joyK.style.transform = ''; }
    if (o.type === 'fire') { input.fire = false; $('bF').classList.remove('act'); }
    touches.delete(t.identifier);
  }
}
addEventListener('touchend', endTouch); addEventListener('touchcancel', endTouch);
function tbtn(id, fn) {
  const b = $(id);
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); audioInit(); fn(e); }, { passive: false });
  b.addEventListener('click', e => { if (!isTouch) fn(e); });
}
tbtn('bF', e => { input.fire = true; $('bF').classList.add('act'); for (const t of e.changedTouches) touches.set(t.identifier, { type: 'fire', lx: TX(t), ly: TY(t) }); if (!curW().def.auto && !player.vehicle) playerFire(); });
tbtn('bA', () => { player.ads = !player.ads; $('bA').classList.toggle('act', player.ads); });
tbtn('bR', () => startReload());
tbtn('bJ', () => jump());
tbtn('bW', () => cycleWeapon());
// tapping the weapon name / ammo box also switches weapon
$('wn').parentElement.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); cycleWeapon(); }, { passive: false });
tbtn('bE', () => toggleVehicle());
tbtn('bS', () => { if (player.airCd > 0 && player.droneCd > 0 && !(launchers.some(o => o.team === 'ally' && !o.wrecked) && player.misCd <= 0)) say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية'); else $('air').classList.toggle('hide'); });
tbtn('aH', () => callAir('heli'));
tbtn('aJ', () => callAir('jet'));
tbtn('aM', () => callMissile());
tbtn('aD', () => callDrone());
tbtn('bQ', () => cycleSquad());
tbtn('bP', () => pauseGame());
tbtn('bG', () => throwGrenade());
tbtn('bM', () => useMed());
function jump() { if (player.onGround && !player.vehicle) { player.vel.y = 5.2; player.onGround = false; } }
function cycleWeapon() { setWeapon((player.w + 1) % player.weapons.length); }
function toggleVehicle() { if (player.vehicle) exitVehicle(); else { const t = nearestTruck(); if (t) enterVehicle(t); } }
function cycleSquad() { player.sqMode = (player.sqMode + 1) % 3; if (player.sqMode === 1) { speak('attack'); squadReady(); player.voiceCd = 6; } else if (Math.random() < .5) allyReply(); say('الفرقة: ' + ['لحاق بي', 'هجوم', 'ثبات في المكان'][player.sqMode]); $('bQ').innerHTML = ['الفرقة<br>لحاق', 'الفرقة<br>هجوم', 'الفرقة<br>ثبات'][player.sqMode]; }

// desktop
function mdown(e) {
  if (state !== 'play' || isTouchEvt) return;
  audioInit();
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) { input.fire = true; if (!curW().def.auto && !player.vehicle) playerFire(); }
  if (e.button === 2) player.ads = true;
}
let isTouchEvt = false;
addEventListener('touchstart', () => { isTouchEvt = true; }, { capture: true, passive: true });
tz.addEventListener('mousedown', mdown);
addEventListener('mouseup', e => { if (e.button === 0) input.fire = false; if (e.button === 2) player.ads = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) { input.lookX += e.movementX * .8; input.lookY += e.movementY * .8; } });
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (state !== 'play') return;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'Space') jump();
  if (/^Digit[1-3]$/.test(e.code) && +e.code[5] <= player.weapons.length) setWeapon(+e.code[5] - 1);
  if (e.code === 'KeyE') toggleVehicle();
  if (e.code === 'KeyF') { if (player.airCd > 0 && player.droneCd > 0 && !(launchers.some(o => o.team === 'ally' && !o.wrecked) && player.misCd <= 0)) say('الإسناد الجوي جاهز بعد ' + Math.ceil(player.airCd) + ' ثانية'); else $('air').classList.toggle('hide'); }
  if (e.code === 'KeyH') callAir('heli');
  if (e.code === 'KeyM') callMissile();
  if (e.code === 'KeyV') { if (player.drone) blowDrone(player.drone); else callDrone(); }
  if (e.code === 'KeyJ') callAir('jet');
  if (e.code === 'KeyQ') cycleSquad();
  if (e.code === 'KeyG') throwGrenade();
  if (e.code === 'KeyV') useMed();
  if (e.code === 'Escape' || e.code === 'KeyP') pauseGame();
});
addEventListener('keyup', e => { input.keys[e.code] = false; });
addEventListener('wheel', e => { if (state === 'play') setWeapon((player.w + (e.deltaY > 0 ? 1 : player.weapons.length - 1)) % player.weapons.length); });

// ================= HUD =================
let msgT = 0, reviveTarget = null;
function say(t) { $('msg').textContent = t; msgT = 2.5; }
function feed(t) {
  const d = document.createElement('div'); d.textContent = t; $('feed').prepend(d);
  setTimeout(() => d.remove(), 5000);
  while ($('feed').children.length > 4) $('feed').lastChild.remove();
}
let mmBase;
function buildMinimap() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const im = g.createImageData(128, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const x = (i / 127 - .5) * PLAY * 2, z = (j / 127 - .5) * PLAY * 2;
    const h = hAt(x, z), s = hAt(x + 4, z + 4) - h;
    const v = clamp(140 + (h - village.y) * .9 - s * 14, 40, 230);
    const k = (j * 128 + i) * 4; im.data[k] = v; im.data[k + 1] = v * .82; im.data[k + 2] = v * .62; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const W = x => (x / (PLAY * 2) + .5) * 128;
  g.strokeStyle = 'rgba(240,220,180,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W(roadA.x), W(roadA.y)); g.lineTo(W(roadB.x), W(roadB.y)); g.stroke();
  if (LV.wallR) { g.strokeStyle = 'rgba(120,80,45,.95)'; g.lineWidth = 2.5; g.beginPath(); g.arc(W(village.x), W(village.z), LV.wallR / (PLAY * 2) * 128, 0, PI * 2); g.stroke(); }
  if (LV.rect) { g.strokeStyle = 'rgba(120,80,45,.95)'; g.lineWidth = 2.5; const k = 128 / (PLAY * 2); g.strokeRect(W(village.x - LV.rect[0]), W(village.z - LV.rect[1]), LV.rect[0] * 2 * k, LV.rect[1] * 2 * k); }
  for (const s of sites) { g.fillStyle = '#c9a66b'; g.fillRect(W(s.x) - 3, W(s.z) - 3, 6, 6); }
  if (LV.sea) { const im2 = g.getImageData(0, 0, 128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) if (hAt((i / 127 - .5) * PLAY * 2, (j / 127 - .5) * PLAY * 2) < seaY) { const k = (j * 128 + i) * 4; im2.data[k] = 40; im2.data[k + 1] = 95; im2.data[k + 2] = 120; } g.putImageData(im2, 0, 0); g.strokeStyle = 'rgba(240,220,180,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(W(roadA.x), W(roadA.y)); g.lineTo(W(roadB.x), W(roadB.y)); g.stroke(); }
  if (LV.castle) { g.fillStyle = '#7a5a3a'; g.fillRect(W(castle.x) - 4, W(castle.z) - 3, 8, 6); }
  g.fillStyle = '#efe6d6'; for (const h of houses) g.fillRect(W(h.x) - 1.2, W(h.z) - 1.2, 2.4, 2.4);
  mmBase = c;
}
const mmc = $('mm').getContext('2d');
function drawMinimap() {
  const W = x => (x / (PLAY * 2) + .5) * 128;
  mmc.drawImage(mmBase, 0, 0);
  for (const t of trucks) { mmc.fillStyle = t.wrecked ? '#333' : t.civ ? '#a8a8a8' : t.team === 'enemy' ? '#ff3b2f' : t.team === 'free' ? '#ffd23f' : '#6fe36a'; mmc.fillRect(W(t.pos.x) - 3, W(t.pos.z) - 3, 6, 6); }
  for (const n of npcs) {
    if (!n.alive) continue;
    if (n.team === 'enemy' && !(n.alerted && n.target)) continue;
    mmc.fillStyle = n.team === 'ally' ? (n.downed ? '#ffd23f' : '#6fe36a') : '#ff3b2f';
    mmc.beginPath(); mmc.arc(W(n.pos.x), W(n.pos.z), 2.4, 0, 7); mmc.fill();
  }
  if (markerT > 0) { mmc.strokeStyle = '#ff3b2f'; mmc.lineWidth = 2; const x = W(markerP.x), y = W(markerP.z); mmc.beginPath(); mmc.moveTo(x - 4, y - 4); mmc.lineTo(x + 4, y + 4); mmc.moveTo(x + 4, y - 4); mmc.lineTo(x - 4, y + 4); mmc.stroke(); }
  const px = W(player.pos.x), pz = W(player.pos.z);
  mmc.save(); mmc.translate(px, pz); mmc.rotate(-player.yaw + PI);
  mmc.fillStyle = '#fff'; mmc.beginPath(); mmc.moveTo(0, 6); mmc.lineTo(4, -4); mmc.lineTo(-4, -4); mmc.fill(); mmc.restore();
}
function updateHud(dt) {
  $('hp').firstElementChild.style.width = player.hp + '%';
  $('hp').firstElementChild.style.background = player.hp > 50 ? '#7bd35a' : player.hp > 25 ? '#ffc23d' : '#ff4a3a';
  const w = curW();
  if (player.vehicle) { $('am').innerHTML = '∞'; $('heat').firstElementChild.style.width = clamp(player.vehicle.heat, 0, 1) * 100 + '%'; }
  else $('am').innerHTML = player.reloading > 0 ? '<small>تلقيم…</small>' : `${w.mag}<small> / ∞</small>`;
  const left = npcs.filter(n => n.team === 'enemy' && n.alive).length;
  $('cnt').textContent = `الأعداء المتبقون: ${left} من ${enemyTotal}`;
  $('sq').innerHTML = npcs.filter(n => n.team === 'ally').map(n => `${n.name}: ${n.downed ? '<b style="color:#ffd23f">مُصاب</b>' : Math.max(0, n.hp | 0)}`).join('<br>');
  if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('msg').textContent = ''; }
  if (subT > 0) { subT -= dt; if (subT <= 0) $('vsub').textContent = ''; }
  $('inv').textContent = `قنابل ${player.gren} · إسعاف ${player.med}`;
  $('bG').innerHTML = 'قنبلة<br>' + player.gren; $('bM').innerHTML = 'إسعاف<br>' + player.med;
  updateLock(dt);
  $('ch').classList.toggle('hit', crossHitT > 0); crossHitT -= dt;
  const sc = player.ads && curW().def.zoom && !player.vehicle && player.adsK > .9;
  $('scope').classList.toggle('hide', !sc); if (sc) { const kk = curW().def.kind === 'kon'; $('retS').style.display = kk ? 'none' : ''; $('retK').style.display = kk ? '' : 'none'; } $('ch').style.opacity = sc ? 0 : (player.ads ? .5 : 1);
  vm.visible = !sc && !player.vehicle && player.alive && !player.drone;
  const nt = !player.vehicle && nearestTruck();
  $('bE').classList.toggle('hide', !(player.vehicle || nt));
  $('bE').textContent = player.vehicle ? 'نزول' : 'ركوب'; $('bW').classList.toggle('hide', !!player.vehicle);
  if (!isTouch && nt && msgT <= 0) say('اضغط E لركوب سيارة الرشاش');
  $('bS').style.opacity = player.airCd > 0 ? .45 : 1;
  $('bS').innerHTML = player.airCd > 0 ? Math.ceil(player.airCd) : 'إسناد<br>جوي';
  const rv = $('rev');
  if (reviveTarget && reviveTarget.downed && reviveTarget.rev > 0) { rv.classList.remove('hide'); rv.firstElementChild.style.width = reviveTarget.rev / 2.5 * 100 + '%'; } else rv.classList.add('hide');
  reviveTarget = null;
}

// ================= PLAYER UPDATE =================
function updatePlayer(dt) {
  if (!player.alive) { camera.position.y = lerp(camera.position.y, player.pos.y + .4, dt * 3); camera.rotation.z = lerp(camera.rotation.z, .6, dt * 3); return; }
  const k = input.keys, mx = input.mx, my = input.my;
  const sens = .0042 * lookSens();
  player.yaw -= input.lookX * sens; player.pitch -= input.lookY * sens; player.lookDX = clamp((player.lookDX || 0) + input.lookX * .3, -14, 14);
  input.lookX = input.lookY = 0;
  player.pitch = clamp(player.pitch, -1.35, 1.35);
  player.hurtT += dt;
  if (player.hurtT > 4 && player.hp < 100) player.hp = Math.min(100, player.hp + dt * 18);
  $('hurt').style.opacity = Math.max(0, parseFloat($('hurt').style.opacity || 0) - dt * .8);
  if (player.airCd > 0) player.airCd -= dt;
  player.voiceCd -= dt; player.fleeCd -= dt;
  if (player.healT > 0) { player.healT -= dt; player.hp = Math.min(100, player.hp + dt * 22); }

  if (player.vehicle) {
    const t = player.vehicle;
    player.pos.copy(t.pos);
    gunnerEye(t, camera.position);
    player.vel.set(Math.sin(t.yaw) * t.speed, 0, Math.cos(t.yaw) * t.speed);
  } else {
    const sprint = (input.sprint || k.ShiftLeft) && !player.ads && my < -.3;
    const sp = player.ads ? 2.6 : sprint ? 7.2 : 4.6;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    const rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    const vx = (fx * -my + rx * mx) * sp, vz = (fz * -my + rz * mx) * sp;
    player.vel.x = lerp(player.vel.x, vx, Math.min(1, dt * 10)); player.vel.z = lerp(player.vel.z, vz, Math.min(1, dt * 10));
    let nx = player.pos.x + player.vel.x * dt, nz = player.pos.z + player.vel.z * dt;
    const gh = hAt(player.pos.x, player.pos.z);
    if ((player.onGround && hAt(nx, nz) - gh > 1.25 * Math.hypot(nx - player.pos.x, nz - player.pos.z) + .02) || hAt(nx, nz) < seaY - .5) { nx = player.pos.x; nz = player.pos.z; }
    for (const s of solids) {
      if (player.pos.y > s.y1 - .3) continue;
      if (nx > s.x0 - .35 && nx < s.x1 + .35 && nz > s.z0 - .35 && nz < s.z1 + .35) {
        if (player.pos.x > s.x0 - .35 && player.pos.x < s.x1 + .35) nz = player.pos.z; else nx = player.pos.x;
      }
    }
    for (const t of trucks) {
      const dx = nx - t.pos.x, dz = nz - t.pos.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < 1.35 && Math.abs(lz) < 2.7) { nx = player.pos.x; nz = player.pos.z; }
    }
    player.pos.x = clamp(nx, -PLAY, PLAY); player.pos.z = clamp(nz, -PLAY, PLAY);
    player.vel.y -= 13 * dt; player.pos.y += player.vel.y * dt;
    let floor = hAt(player.pos.x, player.pos.z);
    for (const h of houses) if (Math.abs(player.pos.x - h.x) < h.w / 2 && Math.abs(player.pos.z - h.z) < h.d / 2 && player.pos.y >= h.top - .4) floor = Math.max(floor, h.top);
    if (player.pos.y <= floor) { player.pos.y = floor; player.vel.y = 0; player.onGround = true; } else if (player.pos.y > floor + .3) player.onGround = false;
    const bob = player.onGround ? Math.sin(performance.now() / (sprint ? 85 : 130)) * Math.hypot(player.vel.x, player.vel.z) * .006 : 0;
    camera.position.set(player.pos.x, player.pos.y + 1.62 + bob, player.pos.z);
    // weapon
    const w = curW();
    player.fireCd -= dt;
    if (player.reloading > 0) {
      player.reloading -= dt;
      if (player.reloading <= 0) { const need = w.def.mag - w.mag; w.mag += need; w.res = Infinity; sfx('click'); }
    }
    if (input.fire && w.def.auto) playerFire();
    if (w.mag === 0 && w.res > 0 && player.reloading <= 0 && player.fireCd <= 0 && !input.fire) startReload();
  }
  // camera
  player.adsK = lerp(player.adsK, player.ads ? 1 : 0, Math.min(1, dt * 12));
  const def = curW().def;
  const fovT = player.vehicle ? lerp(72, 42, player.adsK) : lerp(72, def.zoom ? 72 / def.zoom : 50, player.adsK);
  if (Math.abs(camera.fov - fovT) > .05) { camera.fov = fovT; camera.updateProjectionMatrix(); }
  const sh = shake * shake;
  const scoped = player.ads && def.zoom && !player.vehicle && player.adsK > .5, now2 = performance.now() / 1000;
  if (scoped) {
    const hold = input.keys.ShiftLeft || input.keys.ShiftRight;
    breath.hold = hold && breath.air > 0; breath.air = clamp(breath.air + (breath.hold ? -dt / 4.5 : dt / 3), 0, 1);
    if (hold && breath.air <= 0) breath.tired = 2.5; if (breath.tired > 0) breath.tired -= dt;
    const amp = (breath.hold ? .08 : breath.tired > 0 ? 2.2 : 1) * (isTouch ? .55 : 1) * (player.crouch ? .6 : 1) * (Math.hypot(player.vel.x, player.vel.z) > 1 ? 2.5 : 1) * .0032 / Math.max(1, def.zoom / 4.5);
    breath.p = lerp(breath.p, Math.sin(now2 * 1.6) * amp + Math.sin(now2 * 3.9) * amp * .25, Math.min(1, dt * 6));
    breath.y = lerp(breath.y, Math.sin(now2 * 1.05 + 1) * amp * .8 + Math.sin(now2 * 2.7) * amp * .2, Math.min(1, dt * 6));
  } else { breath.p *= .8; breath.y *= .8; breath.air = Math.min(1, breath.air + dt / 3); }
  camera.rotation.set(player.pitch + breath.p + rnd(-1, 1) * sh * .03 + recoil * .3, player.yaw + breath.y + rnd(-1, 1) * sh * .03, 0);
  if (scoped) { // the scope's shadow drifts with the breathing and the walk, the reticle stays on the aim point
    const st = $('scope').style, bob = Math.sin(now2 * 9) * Math.hypot(player.vel.x, player.vel.z) * 1.6;
    st.setProperty('--sx', (clamp(breath.y * -2600 + player.lookDX * 2, -28, 28)).toFixed(1) + 'px'); st.setProperty('--sy', (clamp(breath.p * 2600 + bob + recoil * 140, -28, 28)).toFixed(1) + 'px');
    player.lookDX *= .85;
    if ((breath.rt -= dt) <= 0) { breath.rt = .2; const h = castRay(camera.position, camDir(_v), def.range, 'ally'); $('scopeRng').textContent = h && h.t < def.range ? Math.round(h.t) + ' m' : '---'; }
    $('scopeBr').textContent = isTouch ? '' : breath.tired > 0 ? 'نفَسك متقطّع…' : breath.hold ? 'حابس النفَس' : 'اضغط Shift لحبس النفَس';
  }

  shake = Math.max(0, shake - dt * 1.6);
  recoil = Math.max(0, recoil - dt * (recoil * 12 + .05));
  // view model pose
  const rl = player.reloading > 0 ? Math.sin(clamp(1 - player.reloading / def.reload, 0, 1) * PI) : 0;
  const sway = Math.sin(performance.now() / 160) * Math.hypot(player.vel.x, player.vel.z) * .0025;
  vm.position.set(lerp(.16, 0, player.adsK) + sway, lerp(-.17, def.kind === 'sn' ? -.085 : -.095, player.adsK) - rl * .15 + Math.abs(sway) * .5, lerp(-.5, -.36, player.adsK) + recoil * .8);
  vm.rotation.set(recoil * 1.2 + rl * .6, rl * .4, rl * .3);
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) vmFlash.visible = false; }
}

// ================= GAME FLOW =================
let state = 'load';
function checkWin() {
  if (state !== 'play') return;
  if (!npcs.some(n => n.team === 'enemy' && n.alive)) setTimeout(() => endGame(true), 1500);
}
function endGame(win) {
  if (state !== 'play') return;
  state = 'end'; document.exitPointerLock?.(); stopZamil(); battleAmb(false);
  const secs = (performance.now() - startTime) / 1000 | 0;
  $('et').textContent = win ? LV.done : 'سقطت في المعركة';
  $('es').textContent = `القتلى: ${player.kills} · الدقة: ${player.shots ? Math.round(player.hits / player.shots * 100) : 0}% · الوقت: ${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`;
  $('end').classList.remove('hide'); $('hud').classList.add('hide');
  rotor(false); canvas.style.filter = '';
}
function startGame() {
  audioInit(); loadClips(); loadSnd(); startZamil(); suvReady.then(spawnBoss); iskReady.then(spawnLaunchers);
  try { if (window.speechSynthesis) { pickVoice(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {}
  $('menu').classList.add('hide'); $('end').classList.add('hide'); $('pause').classList.add('hide');
  $('hud').classList.remove('hide');
  $('tb').classList.toggle('hide', !isTouch);
  $('rot').classList.toggle('need', true); resize();
  if (isTouch) { try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
  spawnLevel();
  state = 'play';
  say(isTouch ? LV.go : 'انقر للتحكم بالفأرة · WASD للحركة');
}
function pauseGame() {
  if (state !== 'play') return;
  state = 'pause'; document.exitPointerLock?.();
  $('pause').classList.remove('hide');
}
function toMenu() {
  state = 'menu'; rotor(false); stopZamil(); battleAmb(false);
  for (const id of ['end', 'pause', 'hud']) $(id).classList.add('hide');
  $('menu').classList.remove('hide'); $('rot').classList.remove('need'); resize();
}
$('go').onclick = startGame;
$('er').onclick = startGame;
$('em').onclick = toMenu; $('pm').onclick = toMenu;
$('pc').onclick = () => { $('pause').classList.add('hide'); state = 'play'; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

function buildMenu() {
  $('lvls').innerHTML = LEVELS.map(l => `<button class="lv ${l.on ? 'on' : ''} ${l === LV ? 'sel' : ''}" data-id="${l.id}" ${l.on ? '' : 'disabled'}>${l.name}<small>${l === LV ? '✓ المرحلة المختارة' : l.on ? 'اضغط للانتقال' : l.note}</small></button>`).join('');
  for (const b of $('lvls').children) b.onclick = () => {
    const l = LEVELS.find(x => x.id === b.dataset.id);
    if (!l?.on || l === LV) return;
    try { localStorage.setItem('yemen_lvl', l.id); } catch (e) {}
    $('load').classList.remove('hide'); $('lt').textContent = 'جاري تجهيز ' + l.name + '…';
    location.hash = l.id; location.reload();
  };
  $('msub').textContent = LV.sub;
  const draw = () => {
    $('wps').innerHTML = Object.entries(WEAPONS).map(([k, w]) => `<button class="wp ${loadout.includes(k) ? 'on' : ''}" data-k="${k}">${w.name}</button>`).join('');
    for (const b of $('wps').children) b.onclick = () => {
      const k = b.dataset.k;
      if (loadout.includes(k)) { if (loadout.length > 1) loadout = loadout.filter(x => x !== k); }
      else { loadout.push(k); if (loadout.length > 3) loadout.shift(); }
      try { localStorage.setItem('yemen_loadout', JSON.stringify(loadout)); } catch (e) {}
      draw();
    };
  };
  draw();
  $('hint').textContent = isTouch
    ? 'اليسار: عصا الحركة · اسحب على اليمين لتحريك النظر · زر "إسناد جوي" ثم صوّب على الهدف واختر هليكوبتر أو طائرة · اقترب من سيارة فاضية واضغط "ركوب"'
    : 'WASD حركة · الفأرة نظر · نقر يسار إطلاق · يمين تصويب · R تلقيم · 1-3 السلاح · G قنبلة · V إسعاف · E ركوب · F إسناد جوي (H هليكوبتر، J طائرة) · Q أوامر الفرقة (هجوم = فوقهم) · Shift ركض';
}

// ================= LOOP =================
function resize() {
  const sd = sideOn(); document.documentElement.classList.toggle('side', sd);
  document.body.style.width = sd ? innerHeight + 'px' : ''; document.body.style.height = sd ? innerWidth + 'px' : '';
  const w = VW(), h = VH();
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(); rt.setSize(Math.round(w * pr), Math.round(h * pr)); postMat.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr));
}
addEventListener('resize', resize);
let last = performance.now(), mmT = 0, menuT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (state === 'load') return;
  if (state === 'menu') {
    menuT += dt * .05;
    camera.position.set(village.x + Math.cos(menuT) * LV.camR, village.y + LV.camH, village.z + Math.sin(menuT) * LV.camR);
    camera.lookAt(village.x, village.y + 6, village.z);
    camera.rotation.order = 'YXZ';
    vm.visible = false;
  }
  if (state === 'play') {
    if (!touches.has('joy')) { const k = input.keys; input.mx = (k.KeyA || k.ArrowLeft ? -1 : 0) + (k.KeyD || k.ArrowRight ? 1 : 0); input.my = (k.KeyW || k.ArrowUp ? -1 : 0) + (k.KeyS || k.ArrowDown ? 1 : 0); }
    for (const t of trucks) updateTruck(t, dt);
    updateWavers(performance.now() / 1000);
    const dIn = player.drone ? [input.mx, input.my] : null; if (dIn) { input.mx = 0; input.my = 0; }
    updatePlayer(dt);
    if (dIn) { input.mx = dIn[0]; input.my = dIn[1]; }
    updateDrones(dt);
    if (player.drone) { camera.position.copy(player.drone.pos).add(_v.set(0, .25, 0)); canvas.style.filter = 'saturate(.35) contrast(1.15)'; }
    for (const n of npcs) updateNpc(n, dt);
    updateProjectiles(dt);
    updatePickups(dt);
    updateFires(dt);
    updateAir(dt); updateLaunchers(dt); updateMissiles(dt);
    updateHud(dt);
    if ((mmT += dt) > .1) { mmT = 0; drawMinimap(); }
  }
  if (state === 'play' || state === 'menu' || state === 'end') {
    updateSprites(dt); updatePlumes(dt);
    for (const o of tracers) if (o.life > 0) { o.life -= dt; if (o.life <= 0) o.m.visible = false; }
    if (state !== 'play') for (const t of trucks) if (t.wrecked) updateTruck(t, dt);
  }
  flash.intensity = Math.max(0, flash.intensity - dt * 160);
  const fp = state === 'play' ? player.pos : village;
  sun.target.position.set(fp.x, fp.y, fp.z);
  sun.position.copy(fp).addScaledVector(sunDir, 250);
  sky.position.copy(camera.position);
  if (state === 'play') updateCompass();
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); postMat.uniforms.time.value = now / 1000; renderer.render(postScene, postCam);
}

// ================= BOOT =================
async function boot() {
  resize();
  const bar = $('bar').firstElementChild;
  $('obj').textContent = LV.title;
  scene.fog.far = LV.fogFar || 620;
  if (LV.fog) { FOGC.set(LV.fog); scene.fog.color.copy(FOGC); sky.material.uniforms.hor.value.copy(FOGC); }
  const res = await fetch(LV.file);
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; bar.style.width = (total ? got / total * 100 : Math.min(95, got / 1600)) + '%'; $('lt').textContent = `جاري تحميل ${LV.load}… ${(got / 1024) | 0} ك.ب`; }
  const data = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  await Promise.race([Promise.all([shasReady, hiluxReady, rifReady, mercReady]), new Promise(r => setTimeout(r, 15000))]);
  if (LV.osm) try { OSM = await (await fetch(LV.osm)).json(); } catch (e) { OSM = null; }
  prepareTerrain(data);
  buildTerrain();
  checkpoint = buildVillage();
  buildNature();
  buildMinimap();
  spawnLevel();
  buildMenu();
  $('load').classList.add('hide');
  $('menu').classList.remove('hide');
  state = 'menu';
  window.__game = { WEAPONS, boss: () => boss, drones, spawnDrone, callDrone, blowDrone, aircraft, makeJet, makeHeli, launchers, missiles, launchMissile, callMissile, street, LV, village, roadA, roadB, castle, player, npcs, trucks, trees, houses, hAt, fire: () => { player.fireCd = 0; playerFire(); }, state: () => state, start: startGame, callAir, enterVehicle, nearestTruck, setWeapon, cam: camera, throwGrenade, useMed, collapseHouse, projectiles, pickups, speak, sites, seaY: () => seaY, explode, startFlee };
}
// keep the chosen loadout across page updates
window.claude?.hot?.snapshot?.(() => ({ loadout }));
const restore = d => { if (Array.isArray(d?.loadout) && d.loadout.every(k => WEAPONS[k])) loadout = d.loadout; };
if (window.claude?.hot?.ready) window.claude.hot.ready(restore); else restore(window.claude?.hot?.data ?? {});
requestAnimationFrame(frame);
boot().catch(e => { $('lt').textContent = 'تعذّر التحميل: ' + e.message; console.error(e); });
$('sideBtn').addEventListener('click', () => { SIDE = true; resize(); });
$('sideBtn').addEventListener('touchend', e => { e.preventDefault(); SIDE = true; resize(); }, { passive: false });

}

