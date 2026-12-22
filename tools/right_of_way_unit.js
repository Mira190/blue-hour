// The rule of who goes first (web/game/rightofway.js), asked of pairs both ways round: exactly one of the two goes, every
// time. Said in words where the rule stood, it was not so: of two million pairs 22,153 both waited and 22,305 both went,
// two nose to nose among the first. No browser, a second.
//   node tools/right_of_way_unit.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = { window: {}, Math, console };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/game/rightofway.js'), 'utf8'), ctx);
const R = ctx.window.OERight, bad = [];
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const J = [{ sig: true }, { sig: false }, { sig: true }];
const car = () => {
  const mv = rnd() < 0.5 ? { j: J[Math.floor(rnd() * 3)], a: { phase: Math.floor(rnd() * 2) }, e: rnd() < 0.95 ? { across: rnd() < 0.4 } : null } : null;
  return { x: rnd() * 8, y: rnd() * 8, h: rnd() * 2 * Math.PI, v: rnd() < 0.6 ? 0 : rnd() * 12, mv, mvT: Math.floor(rnd() * 5), toLine: rnd() < 0.3 ? undefined : rnd() * 20 - 3 };
};
const say = o => JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : k === 'j' ? J.indexOf(v) : v));
const count = { first: [0, 0], parts: [0, 0] };
for (let n = 0; n < 1000000; n++) {
  const c = car(), o = car(), near = () => (rnd() < 0.4 ? rnd() * 0.6 : rnd() * 12), d = near(), d2 = near(), cb = rnd() < 0.7, ob = rnd() < 0.7, ic = rnd() < 0.1 ? -1 : 1;
  for (const [name, p, q] of [['first', R.first(c, o, d, d2, ic, 2), R.first(o, c, d2, d, 2, ic)], ['parts', R.parts(c, o, cb, ob, ic, 2), R.parts(o, c, ob, cb, 2, ic)]]) {
    if (p !== q) continue;
    const k = count[name]; k[p ? 1 : 0]++;
    if (k[0] + k[1] === 1) bad.push(`${name}: both ${p ? 'go' : 'wait'}: d ${d.toFixed(2)}, d2 ${d2.toFixed(2)}, ${say(c)} and ${say(o)}`);
  }
}
for (const k of ['first', 'parts']) if (count[k][0] + count[k][1]) bad.push(`${k}: of 1,000,000 pairs ${count[k][0]} both wait and ${count[k][1]} both go`);
// (and what it says where a driver would know the answer)
const at = (x, y, h, more) => Object.assign({ x, y, h, v: 0, mv: null, mvT: 0, toLine: undefined }, more), S = J[0], box = (across, t) => ({ mv: { j: S, a: { phase: 0 }, e: { across } }, mvT: t });
const want = (name, got) => { if (!got) bad.push(name); };
want('the one in front of two touching goes on, the one behind it waits', R.first(at(0, 5, 0), at(0, 0, 0), 0.1, 0.1, 2, 1) && !R.first(at(0, 0, 0), at(0, 5, 0), 0.1, 0.1, 1, 2));
want('one that can no longer stop goes', R.first(at(0, 0, 0, { v: 10 }), at(5, 5, 1.5), 4, 1, 2, 1));
want('a turn across the oncoming traffic gives way at a signal, though it went in first', !R.first(at(0, 0, 0, box(true, 1)), at(5, 9, 3, box(false, 2)), 3, 3, 1, 2));
want('a car in the box goes before one still short of its line', R.first(at(0, 0, 0, box(false, 1)), at(5, 5, 1.5, { toLine: 3 }), 6, 1, 2, 1));
want('held by your car as it steps is a wait on your car', R.forYours({ why: 'held', front: { id: 'pilot' } }, 'pilot') && !R.forYours({ why: 'held', front: {} }, 'pilot') && !R.forYours({ why: 'you', youBy: 'ride on its way' }, 'pilot') && R.forYours({ why: 'you', youBy: 'ride on its way' }));
if (bad.length) { for (const m of bad) console.log(`FAIL right_of_way: ${m}`); process.exit(1); }
console.log('ok   right_of_way: asked of a million pairs both ways round, exactly one of the two goes');
