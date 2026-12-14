// Where a notice is placed under the corner's words (web/game/hud.js under(); story.css reads --under), without a
// browser: hud.js over a few stand-in elements. Fails if a notice put while the goal is drawn is not placed under the
// goal's foot, whatever the goal's class (at a Stop it comes back as .again: measured only as .on, the notice fell to
// its default height on the goal's words, a phone's frame 6 print, budget2 at 9c0be74f), or is placed under a goal that
// is not drawn (hidden, or faded out).
//   node tools/under_unit.js
'use strict';
const fs = require('fs'), path = require('path');
let fails = 0, oks = 0;
const fail = m => { fails++; console.log(`FAIL ${m}`); }, ok = () => { oks++; };

// a stand-in element: an id, classes, a box, a computed style
function el(id, cls = '', box = null, cs = {}) {
  const e = {
    id, classList: new Set(cls.split(' ').filter(Boolean)), children: [], dataset: {}, _box: box, _cs: Object.assign({ display: 'block', visibility: 'visible', opacity: '1' }, cs),
    style: { _p: {}, setProperty(k, v) { this._p[k] = v; }, removeProperty(k) { delete this._p[k]; } },
    getBoundingClientRect() { return this._box || { top: 0, bottom: 0, height: 0 }; },
    appendChild(c) { this.children.push(c); }, get firstChild() { return this.children[0]; },
    set innerHTML(v) { this._html = v; }, set className(v) { this._cls = v; },
  };
  e.classList.contains = c => e.classList.has(c);
  e.matches = sel => sel.split(',').some(s => (s = s.trim()).startsWith('.') ? s.slice(1).split('.').every(c => e.classList.has(c)) : matches(e, s)); // (as the page's, for drawn(): '.on')
  return e;
}
// (a selector of the kinds hud.js asks: '#id' or '#id.class', comma-separated)
const matches = (e, sel) => sel.split(',').some(s => { const [id, ...cls] = s.trim().replace(/^#/, '').split('.'); return e && e.id === id && cls.every(c => e.classList.has(c)); });

function place(goal, walk, story = true, told = null) {
  const toasts = el('g-toasts'), stage = el('game-stage', story ? 'story' : 'walk', { top: 0, bottom: 844, height: 844 });
  const all = [toasts, stage, goal, walk, told].filter(Boolean);
  stage.querySelector = sel => all.find(e => e !== stage && matches(e, sel)) || null;
  global.document = { querySelector: sel => all.find(e => matches(e, sel)) || null, createElement: () => el('', '') };
  global.getComputedStyle = e => e._cs || { display: 'block', visibility: 'visible', opacity: '1' };
  global.window = global;
  global.setTimeout = () => 0; global.setInterval = () => 0;
  delete global.OEHud;
  eval(fs.readFileSync(path.join(__dirname, '..', 'web/game/hud.js'), 'utf8'));
  global.OEHud.toast('A notice');
  return toasts.style._p['--under'] || null;
}

const goalAt = (cls, bottom, cs) => el('g-story-goal', cls, { top: 0, bottom, height: bottom }, cs);
for (const [name, goal, want] of [
  ['the goal drawn as .on', goalAt('on', 182), '182px'],
  ['the goal drawn as .again (a Stop)', goalAt('again', 182), '182px'],
  ['the goal drawn with no class', goalAt('', 140), '140px'],
  ['the goal hidden', goalAt('on', 182, { visibility: 'hidden' }), null],
  ['the goal faded out', goalAt('again', 182, { opacity: '0' }), null],
  ['the goal fading in (.on, opacity 0)', goalAt('on again', 182, { opacity: '0' }), '182px'],
  ['the goal not displayed', goalAt('on', 182, { display: 'none' }), null],
]) {
  const got = place(goal, null);
  if (got !== want) fail(`${name}: the notice placed at ${got} under it, not ${want}`); else ok();
}
// the walk's corner, the story's goal not drawn
{
  const walk = el('g-walk-where', 'on', { top: 0, bottom: 96, height: 96 });
  const got = place(goalAt('', 0, { display: 'none' }), walk, false);
  if (got !== '96px') fail(`the walk's corner: the notice placed at ${got}, not 96px`); else ok();
}
// the walk's story card up under the corner: a notice goes under the card, and the card keeps to the corner's foot
// (a notice of two lines of Japanese ran into 散歩の物語 · 2/6 on a desktop, issue 337's zh/ja fit)
{
  const walk = el('g-walk-where', 'on', { top: 0, bottom: 96, height: 96 });
  const got = place(goalAt('', 0, { display: 'none' }), walk, false, el('g-walk-told', 'on', { top: 198, bottom: 262, height: 64 }));
  if (got !== '262px') fail(`the walk's story card up: the notice placed at ${got}, not under the card at 262px`); else ok();
  const gone = place(goalAt('', 0, { display: 'none' }), walk, false, el('g-walk-told', '', { top: 198, bottom: 262, height: 64 }, { opacity: '0' }));
  if (gone !== '96px') fail(`the walk's story card gone: the notice placed at ${gone}, not under the corner at 96px`); else ok();
}
console.log(fails ? `${fails} failure(s), ${oks} ok` : `ok   under    a notice is placed under the corner's words as drawn, whatever its class (${oks} cases)`);
process.exit(fails ? 1 : 0);
