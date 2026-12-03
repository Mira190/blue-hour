// A new driver taken over by a car that stands somewhere sets off from where it stands (issue 198).
//
// A ride's car is given a new driver (cars.js chauffeur) when it sets off with you in it, when it pulls away from
// beside you once you are out, and on a new way round a jam; the autopilot of your own car the same. A driver made
// without the car's place starts at its new way's kerb or lane, and that is not where the car pulled in (the kerb as
// the level draws it, a rail's opening, an end brought forward): the car slid sideways on the spot, at Hachiko onto
// the crowd waiting at the kerb. Two things are held here, with no browser:
//   - chauffeur({ at }) puts the car where it stands, from the kerb and from the lane, on a straight way and a bent one,
//     and eases it to its line as it goes, without a step sideways bigger than its speed gives it;
//   - no call in the game hands a car that is already driven to a new driver without its place: in rides.js every new
//     driver of a ride's car is made by takeOver, and every one in pilot.js is given at.
//   node tools/takeover_unit.js
'use strict';
const fs = require('fs'), path = require('path');
global.window = global; global.THREE = { REVISION: '128' };
require(path.join(__dirname, '..', 'web', 'game', 'cars.js'));
const fails = [];
const C = { half: 2.3, hw: 0.9, top: 1.5, wheelbase: 2.7 };
const straight = () => { const p = []; for (let y = 0; y <= 200; y += 5) p.push([0, y, 0]); return { pts: p }; };
const bent = () => { const p = []; for (let y = 0; y <= 60; y += 5) p.push([0, y, 0]); for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI / 2; p.push([20 - 20 * Math.cos(a), 60 + 20 * Math.sin(a), 0]); } for (let x = 25; x <= 140; x += 5) p.push([x, 80, 0]); return { pts: p }; };
const cases = [];
for (const [name, rt] of [['straight', straight], ['bent', bent]]) for (const from of ['kerb', 'lane']) for (const keep of [1, -1]) for (const [off, along] of [[2.6, 0.5], [1.0, 0], [3.9, 2.0], [0.2, -1.0]])
  cases.push({ name, rt, from, keep, at: { x: -off * keep, y: along, h: 0 } });
for (const c of cases) {
  const d = OECars.chauffeur(C, c.rt(), { keep: c.keep, from: c.from, kerbFit: () => 3.6 * 1, at: c.at }), st = d.st;
  const slide = Math.hypot(st.x - c.at.x, st.y - Math.max(0, c.at.y));
  const tag = `${c.name} from the ${c.from}, keep ${c.keep}, stood ${-c.at.x * c.keep} m off its line ${c.at.y} m along`;
  if (slide > 0.05) fails.push(`${tag}: the new driver put the car ${slide.toFixed(2)} m from where it stood`);
  // and on from there: never a step sideways more than its speed gives it
  let x = st.x, y = st.y, worst = 0;
  for (let i = 0; i < 300; i++) { d.update(1 / 30); const m = Math.hypot(st.x - x, st.y - y); worst = Math.max(worst, m - st.v / 30); x = st.x; y = st.y; }
  if (worst > 0.05) fails.push(`${tag}: once under way a step ${worst.toFixed(2)} m longer than its speed`);
}
// (and the same car without its place: the fault this guards against, seen, so that the test is not blind)
{ const d = OECars.chauffeur(C, straight(), { keep: 1, from: 'kerb', kerbFit: () => 3.6 }), st = d.st;
  if (Math.hypot(st.x + 2.6, st.y - 0.5) < 0.5) fails.push('blind: a driver made without the car\'s place started where it stood'); }
// every new driver of a car already driven is given its place
const src = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'game', f), 'utf8');
src('rides.js').split('\n').forEach((l, i) => { if (/o\.drv\s*=\s*OECars\.chauffeur\(\s*o\.C\b/.test(l)) fails.push(`rides.js:${i + 1}: a ride's car handed to a new driver without its place (use takeOver)`); });
src('pilot.js').split('\n').forEach((l, i) => { if (/o\.drv\s*=\s*OECars\.chauffeur\(/.test(l) && !/\bat:\s*o\.drv\.st\b/.test(l)) fails.push(`pilot.js:${i + 1}: your car handed to a new driver without its place (at: o.drv.st)`); });
if (!/const takeOver = \(o, rt, opts\) => OECars\.chauffeur\(o\.C, rt, Object\.assign\(\{\}, opts, \{ at: o\.drv\.st \}\)\)/.test(src('rides.js'))) fails.push('rides.js: takeOver no longer gives the new driver the car\'s place');
for (const f of fails) console.log('FAIL', f);
console.log(fails.length ? `${fails.length} failed` : `ok: ${cases.length} cars taken over where they stood, and every new driver in rides.js and pilot.js given its car's place`);
process.exit(fails.length ? 1 : 0);
