// The street's small happenings (web/game/happen.js; docs/LOCALS.md "Small things that happen"), without a browser.
// Fails if:
//   - a line any of them can say or show is missing in English, Chinese or Japanese, or is the English unchanged;
//   - one begins in the first minute out, or another within two and a half minutes of the last, or one begins outside its
//     hour, sky or place (the way to Hachiko asked beside Hachiko, an umbrella offered in the dry, the salaryman woken at
//     nine);
//   - a dropped pass is not dropped near you as its owner passes, cannot be picked up, or given back is not thanked and
//     told to the regulars near (locals.js saw);
//   - the visitor does not come up and ask, or pointed the way does not go to Hachiko;
//   - the few who stop for Haru are not the crowd's own, lent, turned to him, given back after the song;
//   - the umbrella's offer cannot be taken, or the salaryman woken is not sent for his train.
//   node tools/happen_unit.js
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
let fails = 0, oks = 0;
const fail = m => { fails++; console.log(`FAIL ${m}`); }, ok = () => { oks++; };
const expect = (c, m) => (c ? ok(m) : fail(m));
// (materials as arrays, as the pass's card has: disposed each)
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
const el = () => ({ classList: { add() {}, toggle() {}, remove() {} }, appendChild() {}, setAttribute() {}, dataset: {}, style: {}, querySelector: () => el(), textContent: '' });
global.window = global;
global.OEI18n = require('./i18n_node')();
global.document = { createElement: el };
eval(fs.readFileSync(path.join(R, 'web/game/happen.js'), 'utf8'));
const src = fs.readFileSync(path.join(R, 'web/game/happen.js'), 'utf8');

// ---- the words: every key the script names, in all three languages
const D = Object.fromEntries(['en', 'zh', 'ja'].map(l => [l, JSON.parse(fs.readFileSync(path.join(R, `web/i18n/${l}.json`), 'utf8'))]));
const keys = new Set();
for (const m of src.matchAll(/T\(`([^`]+)`\)|T\('([^']+)'\)/g)) {
  const k = m[1] || m[2];
  const ex = k.replace('${cur.thing}', 'pass|glove').replace('${cur.kind}', 'drop|way|share').replace('${k}', 'right|close|dunno');
  const alts = [''];
  for (const part of ex.split('.')) { const opts = part.split('|'); const next = []; for (const a of alts) for (const o of opts) next.push(a ? `${a}.${o}` : o); alts.splice(0, alts.length, ...next); }
  for (const a of alts) keys.add(`dyn.happen.${a}`);
}
for (const k of keys) for (const l of ['en', 'zh', 'ja']) { const v = D[l][k]; if (typeof v !== 'string' || !v.trim()) fail(`${l}: ${k} has no words`); else if (l !== 'en' && v === D.en[k]) fail(`${l}: ${k} is the English unchanged`); }
for (const k of Object.keys(D.en)) if (k.startsWith('dyn.happen.') && !keys.has(k)) fail(`en: ${k} is asked for by nothing`);
ok();

// ---- a world: the clock, the sky, you, people made, a crowd to lend, the regulars
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
let min = hm('20:00'), wet = false, me = { x: 330, y: -1000, z: 15, mode: 'foot' }, said = [], answers = [], saw = [], cued = [], sent = [];
const figs = []; let blocked = false, jitter = false; // (blocked: nobody walks a step, someone in the way of each)
const figure = (a, at) => {
  const f = { name: a.name, x: at[0], y: at[1], z: 15, yaw: 0, to: null, look: a.look, rig: { setLook(l) { f.lookNow = l; } },
    walkTo(x, y, v = 1.15) { f.to = [x, y, v]; }, face() {}, remove() { f.gone = true; },
    animate(dt) { if (f.to && jitter) { f.jx = -(f.jx || 0.4); f.x += f.jx; return; } if (!f.to || blocked) return; const dx = f.to[0] - f.x, dy = f.to[1] - f.y, d = Math.hypot(dx, dy), s = f.to[2] * dt; if (d <= s) { f.x = f.to[0]; f.y = f.to[1]; f.to = null; } else { f.x += dx / d * s; f.y += dy / d * s; f.yaw = Math.atan2(dx, dy); } } };
  figs.push(f); return f;
};
const lent = [];
const crowd = { enlist: (want, x, y, z, h, reg) => { const p = { x, y, z, reg }; lent.push(p); return p; }, dismiss: p => { p.reg = null; p.back = true; }, seen: () => false };
let haru = { id: 'haru', out: true, walking: false, x: 392, y: -1034, z: 15 };
let last = null;
const locals = { saw: (k, x, y) => saw.push(k), say: (id, k) => cued.push(`${id}.${k}`), state: () => [haru], plan: () => ({ face: [376, -1036] }) };
const regulars = { live: () => (last ? [last] : []), send: (id, at) => { sent.push([id, at]); return true; } };
let walkOk = () => 15;
const H = OEHappen.create({ THREE: any, world: any, W: () => any, stage: el(), clock: () => min, rain: () => wet, here: () => me, figure,
  ready: () => true, route: (x, y, z, tx, ty) => [[x, y, z], [tx, ty, z]], see: () => ({ x: 1, y: 1, why: '' }), sees: () => false,
  walkable: (x, y) => walkOk(x, y), busy: () => false, locals, regulars, crowd,
  say: (who, f, lines, done) => { said.push(lines); done(); }, ask: (who, f, lines, choices, done) => { said.push(lines); const k = answers.shift(); done(choices.find(c => c.k === k) || null); } });
const run = (s, dt = 0.25) => { for (let t = 0; t < s; t += dt) H.tick(dt, false); };
const st = () => H.state();

// ---- rare: nothing in the first minute, then at most one at a time, a gap after
const t0 = Date.now(); let first = null;
for (let s = 0; s < 115 && !first; s += 0.25) { H.tick(0.25, false); if (st().kind) first = s; }
expect(first == null, `nothing happens in the first two minutes out (${first})`);

// ---- outside their hour, sky or place
min = hm('09:00'); expect(!H.when('drop'), 'no pass dropped at nine in the morning');
min = hm('20:00'); me.x = HACH()[0] + 3; me.y = HACH()[1]; expect(!H.when('way'), 'nobody asks the way to Hachiko beside Hachiko');
me.x = 330; me.y = -1000; wet = false; expect(!H.when('share'), 'no umbrella offered in the dry');
last = { id: 'last', x: 331, y: -1000, there: true }; min = hm('21:00'); expect(!H.when('wake'), 'the salaryman not woken at nine'); last = null;
function HACH() { return [374.8, -1046.5]; }

// ---- drop: passes you, drops it, stops; picked up, given back, thanked; the regulars told
min = hm('20:00'); wet = false; me = { x: 330, y: -1000, z: 15, mode: 'foot' };
expect(H.force('drop'), 'a pass dropped: begun');
run(1);
const f0 = figs[figs.length - 1];
expect(f0 && st().ph === 'walk', `its owner made and walking (${JSON.stringify(st())})`);
// (you stand on their way: they pass you)
me.x = (f0.x + f0.to[0]) / 2; me.y = (f0.y + f0.to[1]) / 2;
run(30);
expect(st().item && Math.hypot(st().item[0] - me.x, st().item[1] - me.y) < 8, `dropped near you as they passed (${JSON.stringify(st())})`);
expect(st().ph === 'search' && /Where|glove/.test(st().said), `a few metres on they stop and look for it (${st().ph}; "${st().said}")`);
me.x = st().item[0] + 0.5; me.y = st().item[1];
let n = H.near(me);
expect(n && /Pick up the (train pass|glove)/.test(n.text), `beside it: "${n && n.text}"`);
n.act();
me.x = f0.x + 1.5; me.y = f0.y;
n = H.near(me);
expect(n && /Give back/.test(n.text), `beside them, held: "${n && n.text}"`);
said = []; saw = []; n.act();
expect(said.length && /mine|knitted/.test(said[0][0]) && saw.includes('kind'), `given back: thanked ("${said[0] && said[0][0]}"), and the regulars near told (${saw})`);
run(60);
expect(!st().kind && st().wait >= 170, `done, and the next not for a while (${JSON.stringify(st())})`);

// ---- out of sight is behind something too: on an open corner where every pavement is in the frame, the pass's owner
// still comes from behind a wall (seen() false), and from nowhere where all is in sight and nothing hides
{ const mk = (seen) => OEHappen.create({ THREE: any, world: any, W: () => any, stage: el(), clock: () => min, rain: () => false, here: () => ({ x: 330, y: -1000, z: 15, mode: 'foot' }), figure,
    ready: () => true, route: (x, y, z, tx, ty) => [[x, y, z], [tx, ty, z]], see: () => ({ x: 1, y: 1, why: '' }), sees: () => true, seen, walkable: () => 15, busy: () => false, locals, regulars, crowd, say() {}, ask() {} });
  const H2 = mk((x, y) => x > 335), H3 = mk(() => true);
  min = hm('20:00');
  expect(H2.force('drop'), `all in the frame, some of it behind a wall: a pass may be dropped (${H2.whyNot()})`);
  const r3 = H3.force('drop'), w3 = H3.whyNot(); for (let q = 0; q < 25; q += 0.25) H3.tick(0.25, false);
  expect(r3 === 'pending' && H3.state().kind !== 'drop' && /out of sight/.test(w3), `all in the frame and nothing hides: asked again for twenty seconds, none, and it says why (${r3}, ${w3})`);
  H2.end(); H3.end(); }

// ---- held in the way: the pass's owner, unable to get past you, still drops it and stops to look; one on their way out held
// a long while is taken away, the moment over (the owner stood behind the player and never noticed: ride2, 4 Dec 2026)
{ H.end(); min = hm('20:00'); me = { x: 330, y: -1000, z: 15, mode: 'foot' };
  expect(H.force('drop'), 'held: begun'); run(1); blocked = true; run(12);
  expect(st().ph === 'search' && st().item, `held from the start: dropped where they stand and looking for it (${st().ph})`);
  blocked = false; H.end();
  // (pushed round a shoulder they shuffle back and forth half a metre: still held)
  expect(H.force('drop'), 'held, shuffling: begun'); run(1); jitter = true; run(12); jitter = false;
  expect(st().ph === 'search' && st().item, `held and shuffling in place: dropped and looking for it (${st().ph})`);
  H.end();
  // (in sight all the while, so not taken away for being out of it: only the hold ends it)
  const Hs = OEHappen.create({ THREE: any, world: any, W: () => any, stage: el(), clock: () => min, rain: () => false, here: () => me, figure,
    ready: () => true, route: (x, y, z, tx, ty) => [[x, y, z], [tx, ty, z]], see: () => ({ x: 1, y: 1, why: '' }), sees: () => true, seen: () => false, walkable: () => 15, busy: () => false, locals, regulars, crowd, say() {}, ask() {} });
  const rs = s2 => { for (let q = 0; q < s2; q += 0.25) Hs.tick(0.25, false); };
  expect(Hs.force('drop'), 'held on the way out: begun'); rs(1); blocked = true; rs(12); blocked = false; rs(52);
  const ph0 = Hs.state().ph; blocked = true; rs(70);
  expect(ph0 === 'gone' && !Hs.state().kind, `held on their way out, in sight: the moment over after a minute (${ph0} then ${Hs.state().kind})`);
  blocked = false; Hs.end(); }

// ---- way: the visitor comes up and asks; pointed, goes to Hachiko
me = { x: 330, y: -1000, z: 15, mode: 'foot' };
expect(H.force('way'), 'the way asked: begun');
run(20);
expect(st().ph === 'ask' && /Hachiko/.test(st().said), `the visitor came up and asked ("${st().said}", ${st().ph})`);
n = H.near(me); expect(n && /visitor/.test(n.text), `the prompt beside them: "${n && n.text}"`);
said = []; saw = []; answers = ['right']; n.act();
expect(said.length === 2 && /dog/.test(said[0][0]) && saw.includes('kind'), 'asked, answered, thanked, the kindness told');
run(120);
const fv = figs[figs.length - 1];
expect(Math.hypot(fv.x - HACH()[0], fv.y - HACH()[1]) < 6, `pointed, they went to Hachiko (${fv.x.toFixed(1)}, ${fv.y.toFixed(1)})`);
run(60);

// ---- crowd: a few of the crowd lent to stand for Haru's song, turned to him, then given back
// (the pavement only west of x 398 and south of y -1028: every one lent comes along a line that is pavement all the way)
walkOk = (x, y) => (x < 398 && y < -1028 ? 15 : null);
me = { x: 395, y: -1030, z: 15, mode: 'foot' }; lent.length = 0; cued = [];
expect(H.force('crowd'), 'a few stop for Haru: begun');
expect(lent.length >= 3 && lent.every(p => p.reg && Math.hypot(p.reg.goal.x - haru.x, p.reg.goal.y - haru.y) < 3.6), `three to five of the crowd lent, their places round him (${lent.length})`);
{ const clear = p => { const g = p.reg.goal, d = Math.hypot(g.x - p.x, g.y - p.y); for (let s = 0; s <= d; s += 0.4) if (walkOk(p.x + (g.x - p.x) * s / d, p.y + (g.y - p.y) * s / d) == null) return false; return true; };
  expect(lent.every(clear), `every one lent sets off along a line that is pavement all the way to their place (${lent.map(p => [p.x.toFixed(0), p.y.toFixed(0)]).join(' ')})`); }
for (const p of lent) { p.reg.there = true; }
run(1);
expect(st().ph === 'listen' && cued.includes('haru.crowd'), `gathered: Haru says so (${st().ph}, ${cued})`);
run(160);
expect(lent.every(p => p.back), 'after the song, every one given back to the crowd');
walkOk = () => 15;

// ---- share: the rain comes on; the offer, taken, walks you to the station
me = { x: 380, y: -1010, z: 15, mode: 'foot' }; wet = false; run(1); wet = true; run(0.5);
expect(H.when('share'), 'the rain just come: an umbrella may be offered');
expect(H.force('share'), 'the umbrella: begun');
run(15);
const fu = figs[figs.length - 1];
expect(st().ph === 'offer' && fu.look && fu.look.acc && fu.look.acc.includes('umbrella_open'), `she came up with her umbrella open and offered (${st().ph}, "${st().said}")`);
n = H.near(me); said = []; saw = []; n.act();
expect(said.length && saw.includes('kind') && st().ph === 'with', 'taken: a word, and she walks to the station');
run(120);
wet = false;

// ---- wake: the salaryman by the station before the last train; woken, sent for it
min = hm('00:10'); me = { x: 380, y: -1030, z: 15, mode: 'foot' }; last = { id: 'last', x: 381, y: -1030, there: true };
expect(H.when('wake'), 'ten past midnight, him there: he may be woken');
expect(H.force('wake'), 'the salaryman: begun'); run(0.5);
n = H.near(me); expect(n && /Wake him/.test(n.text), `beside him: "${n && n.text}"`);
sent = []; n.act(); run(0.5);
expect(sent.length && sent[0][0] === 'last' && /last/i.test(st().said || ''), `woken: sent for his train ("${st().said}")`);

console.log(fails ? `${fails} failure(s), ${oks} passed` : `happen: all ${oks} passed`);
process.exit(fails ? 1 : 0);
