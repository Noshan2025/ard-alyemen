// src/perf.js — graphics level. 'auto' watches the real frame rate during a battle and eases the picture in small steps that
// never recompile a shader (fewer pixels, no multisampling, the sun's shadows redrawn less often); it goes back when that buys
// nothing. The level it settles on is kept, and a device that needed the last step starts the next visit in full light mode.
import { $, SET, saveSet, isTouch, renderer, rt, sun } from './core.js';
const STEP = [[1, 4, 1], [.82, 2, 2], [.68, 0, 3], [.56, 0, 5]]; // share of the pixels' width, samples, frames between shadows
const LOW = isTouch ? 27 : 34, HIGH = 56, SPAN = 3;
let resize = () => {}, t = 0, n = 0, warm = 6, good = 0, tried = null, lock = false, best = -1, told = false, tick = 0, even = 0, was = 0;
const PF = { fps: 0, log: [] };
const full = () => Math.min(devicePixelRatio, isTouch ? 1.5 : 2);
function apply() {
  const [k, s, every] = SET.gfx === 'auto' && !SET.lite ? STEP[SET.aq] : STEP[0], p = full();
  renderer.setPixelRatio(SET.lite ? Math.min(1, p) * (SET.gfx === 'auto' ? isTouch ? .9 : .8 : 1) : Math.min(p, Math.max(p * k, isTouch ? .85 : .66)));
  const sm = isTouch || SET.lite ? 0 : s; if (rt.samples !== sm) { rt.samples = sm; rt.dispose(); }
  sun.shadow.autoUpdate = every === 1; sun.shadow.needsUpdate = true; apply.every = every; resize();
}
function chips() {
  for (const [id, g] of [['gfxA', 'auto'], ['gfx0', 'full'], ['gfx1', 'lite']]) $(id).classList.toggle('on', SET.gfx === g);
  $('gfxN').textContent = SET.gfx !== 'auto' ? '' : SET.lite || SET.aq ? 'اللعبة خفّفت الرسوم لتناسب جهازك' : 'تقيس سرعة جهازك أثناء المعركة وتخفّف الرسوم وحدها إذا بطؤت';
}
function set(g) {
  SET.gfx = g; SET.lite = g === 'lite'; SET.aq = 0; lock = false; best = -1; tried = null; saveSet();
  sun.castShadow = !SET.lite; apply(); chips();
}
function initPerf(onResize) {
  resize = onResize; sun.castShadow = !SET.lite; apply(); chips();
  $('gfxA').onclick = () => set('auto'); $('gfx0').onclick = () => set('full'); $('gfx1').onclick = () => set('lite');
}
// a battle starts or goes on after a pause: the first seconds load models and say nothing about the device
function restPerf() { t = n = good = even = 0; warm = 6; tried = null; }
function to(q, why) {
  PF.log.push([SET.aq, q, Math.round(PF.fps), why]); SET.aq = q; saveSet(); apply(); chips(); warm = 1.5; t = n = good = even = 0;
}
function updatePerf(ms, feed) {
  if (!sun.shadow.autoUpdate && ++tick % apply.every === 0) sun.shadow.needsUpdate = true;
  if (SET.gfx !== 'auto') return;
  if (ms > 400) return; // the page was away, or a one-off hitch
  if ((warm -= ms / 1000) > 0) return;
  if (Math.abs(ms - 33.33) < 2.5) even++;
  t += ms / 1000; n++; if (t < SPAN) return;
  const fps = PF.fps = n / t, cap = even > n * .93; t = n = even = 0;
  if (cap && SET.aq === 0) return; // a screen or a battery saver that holds 30 frames: nothing to gain
  if (!told && was && fps > was * 1.08) { told = true; feed('⚙️ خفّفت اللعبة الرسوم لتصير أسرع على جهازك'); }
  if (SET.lite) { // light since this visit began: if it runs with plenty to spare, the next visit tries one step better
    good = fps > HIGH ? good + 1 : 0; if (good === 15 && SET.aq === 3) { SET.aq = 2; saveSet(); } return;
  }
  if (tried) { // did the last step help? if neither of two did, the picture is not what slows the game (or the screen is capped)
    if (SET.aq - tried.q >= 2 && fps < tried.fps * 1.08) { lock = true; const q = tried.q; tried = null; return to(q, 'no gain'); }
  }
  if (fps < LOW && SET.aq < 3 && !lock) {
    if (good === -1) best = SET.aq + 1; // it had just been raised: never again this visit
    tried ??= { q: SET.aq, fps }; was ||= fps; return to(SET.aq + 1, 'slow');
  }
  if (fps >= LOW) tried = null;
  if (good === -1) good = 0;
  good = fps > HIGH ? good + 1 : 0;
  if (good >= 7 && SET.aq > 0 && best !== SET.aq) { to(SET.aq - 1, 'fast'); good = -1; }
}
export { initPerf, updatePerf, restPerf, PF };
