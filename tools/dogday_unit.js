// The density of the dog's day (web/game/dogday.js; docs/DOG_DAY.md), without a browser: the five minutes at 17:00 lived
// by a dog that wanders at random, one that goes by greed to whatever is nearest and does something about it, one that
// lies where he is and one that never stops running, over twenty seeds each. Read from what the stage was asked to play
// and where the dog was then, not from what the director says of itself. Fails if:
//   - more than 15 s go by, from the first second to the last, without something new that he can notice from where he is;
//   - three things or more go on at once (beats of three events within four seconds);
//   - any beat is played twice, or an event catches him twice;
//   - fewer than three things worth a dog's nose lie within fifteen metres of him at any second;
//   - an event is shown before the thing it offers him is there (the stage had nothing to put down, and nothing was drawn);
//   - a line the day can say is missing in English, Chinese or Japanese, or a line is there that nothing says.
// What it does not know: where a dog can really walk (he goes straight between places on the loop), and how any of it looks.
//   node tools/dogday_unit.js [-v]
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), V = process.argv.includes('-v'), SEEDS = 20, DT = 0.1, MAX_GAP = 15, NOSE_M = 15, NOSES = 3;
global.window = global;
for (const f of ['dogbus', 'dogday']) (0, eval)(fs.readFileSync(path.join(R, `web/game/${f}.js`), 'utf8'));
const data = JSON.parse(fs.readFileSync(path.join(R, 'web/data/shibuya/dogday.json'), 'utf8'));
const loose = JSON.parse(fs.readFileSync(path.join(R, 'web/data/shibuya/loose.json'), 'utf8')).spots.flatMap(s => s.items.map(i => i.at));
const fails = new Set(), fail = m => fails.add(m);
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

// ---- the words
const lines = new Set(), said = e => { for (const b of [e.catch, e.call, ...Object.values(e.out).flatMap(o => [...o.beats, ...(o.echo ? [o.echo.beat] : [])])]) if (b.line) lines.add(`dyn.dogday.${e.id}.${b.line}`); };
data.events.forEach(said);
for (const g of data.glances) if (g.line) lines.add(`dyn.dogday.glance.${g.line}`);
for (let i = 1; i <= 4; i++) lines.add(`dyn.dogday.driver.${i}`); // (dogstage.js drivers)
const D = Object.fromEntries(['en', 'zh', 'ja'].map(l => [l, JSON.parse(fs.readFileSync(path.join(R, `web/i18n/${l}.json`), 'utf8'))]));
for (const k of lines) for (const l of ['en', 'zh', 'ja']) if (!(D[l][k] || '').trim()) fail(`${l}: ${k} has no words`); else if (l !== 'en' && D[l][k] === D.en[k]) fail(`${l}: ${k} is the English unchanged`);
for (const k of Object.keys(D.en)) if (k.startsWith('dyn.dogday.') && !lines.has(k)) fail(`${k} is said by nothing`);

// ---- the loop: Hachiko's square, the station's wall, the crossing, the north-west corner, Center Gai's mouth
const LOOP = [[368, -1056], [378, -1044], [392, -1036], [402, -1030], [390, -1022], [376, -1014], [364, -1002], [352, -1004], [338, -1008], [342, -992], [358, -986], [364, -974], [346, -976], [338, -981]];
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
const ACTS = ['bark', 'sit', 'dash', 'take', 'sniff'];

function live(kind, seed) {
  const rnd = rng(seed * 7919 + kind.length), pick = a => a[Math.floor(rnd() * a.length)];
  const bus = OEDogBus.create(), dog = bus.dog, S = data.clock, beats = [];
  let t = 0;
  const clock = () => hm(S.start) + (hm(S.end) - hm(S.start)) * t / S.secs;
  const start = pick(LOOP); dog.x = start[0]; dog.y = start[1];
  const bare = new Set();
  const day = OEDogDay.create({ bus, data, clock, near: (x, y) => { const a = rnd() * 6.283, r = 3 + rnd() * 4; return [x + Math.sin(a) * r, y + Math.cos(a) * r]; }, here: () => true,
    play: b => { const e = data.events.find(q => q.id === b.event); if (e && e.offer && b.part === 'catch' && !bus.things.some(q => q.id === e.offer)) bare.add(e.id); beats.push(Object.assign({ at0: t, d: Math.hypot(b.at[0] - dog.x, b.at[1] - dog.y) }, b)); } });
  let to = null, wait = 0, pace = 1.2, acted = '', minNose = 99, noseAt = 0, nextAct = 2 + rnd() * 6;
  const act = a => { if (a === 'take') { if (dog.mouth) bus.drop(); else bus.take(); } else if (a === 'dash') { dog.speed = 5; bus.did('dash'); } else { bus.did(a); if (a === 'sit') wait = 2 + rnd() * 4; } };
  for (let i = 0; i <= S.secs / DT; i++, t = i * DT) {
    const on = day.state().on;
    if (kind === 'greed') { // (to whatever has caught him, and one thing done about it)
      if (on && !on.out && acted !== on.id) { to = on.at; pace = 3; if (Math.hypot(to[0] - dog.x, to[1] - dog.y) < 1.8) { const e = data.events.find(q => q.id === on.id), a = pick(Object.keys(e.does)); if (a === 'knock') bus.did('knock', { id: e.thing }); else if (a === 'stay' || a === 'come') wait = e.offer ? 6 : 3; else act(a); acted = on.id; to = null; } }
      else if (!to && wait <= 0) { to = LOOP.slice().sort((a, b) => Math.hypot(a[0] - dog.x, a[1] - dog.y) - Math.hypot(b[0] - dog.x, b[1] - dog.y))[1 + Math.floor(rnd() * 3)]; pace = 1.4; }
    } else if (kind === 'runs') { if (!to) { to = pick(LOOP); pace = 5.5; } }
    else if (kind === 'random') { if (!to && wait <= 0) { to = pick(LOOP); pace = 0.9 + rnd() * 2.6; } if (t > nextAct) { nextAct = t + 3 + rnd() * 9; act(pick(ACTS)); if (rnd() < 0.3) { to = null; wait = 1 + rnd() * 5; } } }
    wait -= DT;
    if (to && wait <= 0) { const dx = to[0] - dog.x, dy = to[1] - dog.y, d = Math.hypot(dx, dy); dog.h = Math.atan2(dx, dy); if (d < pace * DT + 0.3) { to = null; wait = kind === 'random' ? rnd() * 5 : 0; } else { dog.x += dx / d * pace * DT; dog.y += dy / d * pace * DT; } dog.speed = to ? pace : 0; } else dog.speed = 0;
    if (dog.speed && dog.sit) bus.did('up');
    day.tick(DT);
    if (i % 10 === 0) { const n = day.noses(NOSE_M, loose); if (n < minNose) { minNose = n; noseAt = [Math.round(dog.x), Math.round(dog.y)]; } }
  }
  // what of it he could notice: a catch by the sense it is noticed by, the rest within sight
  const sense = b => (b.part === 'catch' || b.part === 'call') ? { smell: 45, sound: 45, sight: 24 }[data.events.find(e => e.id === b.event).sense] : 24;
  const got = beats.filter(b => b.d <= sense(b));
  let gap = 0, gapAt = 0, prev = 0;
  for (const s of [...got.map(b => b.at0), S.secs]) { if (s - prev > gap) { gap = s - prev; gapAt = prev; } prev = s; }
  let heap = 0; for (const b of got) heap = Math.max(heap, new Set(got.filter(q => q.at0 >= b.at0 && q.at0 < b.at0 + 4).map(q => (q.event === 'glance' ? q.part : q.event))).size);
  const key = b => [b.event, b.part, b.cue, b.line].join('|'), twice = beats.map(key).filter((k, i, A) => A.indexOf(k) !== i);
  const caught = beats.filter(b => b.part === 'catch').map(b => b.event);
  if (bare.size) fail(`${[...bare].join(', ')}: shown before what he can take is there`);
  return { kind, seed, gap, gapAt, heap, minNose, noseAt, twice: [...new Set([...twice, ...caught.filter((k, i) => caught.indexOf(k) !== i)])], events: caught.length, beats: got.length, unseen: beats.length - got.length, state: day.state(), got };
}
for (const kind of ['random', 'greed', 'lies', 'runs']) {
  const A = Array.from({ length: SEEDS }, (_, i) => live(kind, i + 1));
  const w = A.reduce((a, b) => (b.gap > a.gap ? b : a)), h = A.reduce((a, b) => (b.heap > a.heap ? b : a)), n = A.reduce((a, b) => (b.minNose < a.minNose ? b : a)), tw = A.find(a => a.twice.length);
  const mean = f => (A.reduce((s, a) => s + f(a), 0) / A.length).toFixed(1);
  if (w.gap > MAX_GAP) fail(`${kind}, seed ${w.seed}: ${w.gap.toFixed(1)} s with nothing new, from ${w.gapAt.toFixed(0)} s (${A.filter(a => a.gap > MAX_GAP).length} of ${SEEDS} days)`);
  if (h.heap > 2) fail(`${kind}, seed ${h.seed}: ${h.heap} things at once`);
  if (tw) fail(`${kind}, seed ${tw.seed}: played twice: ${tw.twice.join(', ')}`);
  if (n.minNose < NOSES) fail(`${kind}, seed ${n.seed}: ${n.minNose} things within ${NOSE_M} m at ${n.noseAt}`);
  console.log(`${kind.padEnd(6)} longest gap ${w.gap.toFixed(1)} s (mean of the days' longest ${mean(a => a.gap)}); events ${mean(a => a.events)} of ${data.events.length}, ${mean(a => a.beats)} beats noticed (${mean(a => a.got.filter(b => b.event === 'glance').length)} of them somebody noticing him), ${mean(a => a.unseen)} not; at once ${h.heap}; noses within ${NOSE_M} m, the fewest ${n.minNose} at ${n.noseAt}`);
  if (V) for (const b of w.got) console.log(`   ${b.at0.toFixed(1).padStart(6)}  ${b.event}.${b.part}  ${b.cue || ''}  ${b.line || ''}  ${b.d.toFixed(0)} m`);
}
for (const f of [...fails].slice(0, 12)) console.log(`FAIL ${f}`);
if (fails.size > 12) console.log(`FAIL and ${fails.size - 12} more`);
if (!fails.size) console.log(`ok   dogday: ${SEEDS * 4} days of five minutes: never ${MAX_GAP} s without something new, never three at once, nothing twice, ${NOSES} things or more within ${NOSE_M} m at every second`);
process.exit(fails.size ? 1 : 0);
