// The street's regulars who talk (web/game/locals.js; docs/LOCALS.md), without a browser. Fails if:
//   - a line any of them can say (a greeting, a topic's lines, choices and replies, a word in passing, a goodbye, each
//     reaction's bark, each memory's greeting) is missing in English, Chinese or Japanese, or is the English unchanged;
//   - a routine does not put them out at the walk's blue hour and at its night (in the dry and in the rain), or does not
//     take them in at their hour (Rie between breaks, Mr Kuze after twenty to ten, Haru after his last song, Saki after
//     her last train);
//   - near where the clock puts them they are not made, or far off they are not taken away, or they are made before their
//     own character has come (the stand-in was the player's own body);
//   - a first talk does not open on their first greeting with the first topic's choices; a choice does not move how they
//     feel and open the next topic only at its warmth; a second talk the same night is not the "again" greeting;
//   - on a new visit (the page again, the same browser) the greeting is not the one for what you said last, or for what
//     you did last (a photograph) when that is the more specific; a horn before you first talk is not in the greeting;
//   - a cold one (two steps down) offers a topic, or talks more than their cold line;
//   - the rain, the hour, a horn, a photograph, standing too close and a car you took do not each say their bark once,
//     the rain does not put up the umbrellas of those who carry one, or a reaction is said twice in a night.
//   node tools/locals_unit.js
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
let fails = 0, oks = 0;
const fail = m => { fails++; console.log(`FAIL ${m}`); }, ok = m => { oks++; if (process.env.VERBOSE) console.log(`ok   ${m}`); };
const expect = (c, m) => (c ? ok(m) : fail(m));

// a THREE that takes anything and gives itself back: the props are made but not drawn
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any), apply: () => any, construct: () => any, set: () => true });
const store = {};
const el = () => ({ classList: { add() {}, toggle() {}, remove() {} }, appendChild() {}, setAttribute() {}, dataset: {}, style: {}, querySelector: () => el(), textContent: '' });
global.window = global;
global.OEI18n = require('./i18n_node')();
global.document = { createElement: el };
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
eval(fs.readFileSync(path.join(R, 'web/game/locals.js'), 'utf8')); // (defines window.OELocals)
const CAST = OELocals.CAST;

// ---- the words, in all three languages
const D = Object.fromEntries(['en', 'zh', 'ja'].map(l => [l, JSON.parse(fs.readFileSync(path.join(R, `web/i18n/${l}.json`), 'utf8'))]));
const keep = new Set((JSON.parse(fs.readFileSync(path.join(R, 'web/i18n/keep.json'), 'utf8')).keep) || []);
const need = [];
for (const c of CAST) {
  const p = `dyn.locals.${c.id}.`;
  for (const k of ['role', 'hello', 'again', 'back', 'back.warm', 'back.cold', 'cold', 'small.any', 'small.again', 'small.rain', 'bye.any', 'bye.warm', 'bye.cold', 'bark.rain', 'bark.hour', 'bark.honk', 'bark.close', 'bark.photo', 'bark.took', 'bark.kind']) need.push(p + k);
  // (every deed they can remember has its word tonight and on the next visit: Saki had none for standing too close, and a
  // second visit's greeting fell back without the harness knowing why, ride2 of 4 December 2026)
  for (const k of OELocals.DIDS) need.push(`${p}seen.${k}`, `${p}back.did_${k}`);
  if (c.id === 'haru') need.push(`${p}bark.crowd`, `${p}bark.join`); // (and his word as he comes in on your busk: busk.js)
  for (const k of c.back) need.push(`${p}back.${k}`);
  for (const t of c.topics) { need.push(`${p}t.${t.id}.1`); for (const ch of t.choices) need.push(`${p}t.${t.id}.c.${ch.k}`, `${p}t.${t.id}.r.${ch.k}`); }
}
for (const k of need) for (const l of ['en', 'zh', 'ja']) {
  const v = D[l][k];
  if (typeof v !== 'string' || !v.trim()) fail(`${l}: ${k} has no words`);
  else if (l !== 'en' && v === D.en[k] && !keep.has(k)) fail(`${l}: ${k} is the English unchanged`);
}
// (every key of theirs in English is one the code can ask for: none left over from a line taken out)
const asked = new Set(need);
for (const k of Object.keys(D.en)) if (k.startsWith('dyn.locals.') && !asked.has(k) && !/\.(t\.[a-z_]+\.\d|t\.[a-z_]+\.r\.[a-z_]+\.\d|bark\.photo_warm)/.test(k)) fail(`en: ${k} is asked for by nothing`);
ok(`${need.length} lines in three languages`);

// ---- a page: the clock, the sky, where you are, and the talk's box answered from a queue
const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
let min = hm('16:55'), wet = false, me = { x: 0, y: 0, z: 0, mode: 'foot', taken: false }, inSight = false;
const made = [];
const figure = (a, at) => {
  const f = { name: a.name, x: at[0], y: at[1], at0: at.slice(), z: 0, to: null, gone: false, look: a.look, rig: { setLook(l) { f.lookNow = Object.assign({}, l); } },
    walkTo(x, y) { f.to = [x, y]; }, face() {}, animate() { if (f.to) { f.x = f.to[0]; f.y = f.to[1]; f.to = null; } }, remove() { f.gone = true; } };
  made.push(f); return f;
};
let said = [], answers = [];
const ctx = () => ({ THREE: any, world: any, W: () => any, stage: el(), lean: false,
  clock: () => min, rain: () => wet, here: () => me, figure,
  see: () => ({ x: 10, y: 10, why: '' }), sees: () => inSight, seen: () => true, busy: () => false, post: () => ({}), unpost() {},
  say: (who, f, lines, done) => { said.push({ who: who.name, lines, choices: null }); done(); },
  ask: (who, f, lines, choices, done) => { said.push({ who: who.name, lines, choices: choices.map(c => c.k) }); const k = answers.shift(); done(k == null ? null : choices.find(c => c.k === k)); } });
let L = OELocals.create(ctx());
const run = (s, dt = 0.25) => { for (let t = 0; t < s; t += dt) L.tick(dt, false); };
const st = id => L.state().find(q => q.id === id);
const at = id => { const c = CAST.find(q => q.id === id), r = L.plan(id, min, wet); return r && !r.off ? [r.x, r.y] : null; };
const goTo = (id, d = 2) => { const a = at(id); me = Object.assign(me, { x: a[0] + d, y: a[1] }); };
const key = (id, k) => OEI18n.t(`dyn.locals.${id}.${k}`);

// ---- the routines
const want = { haru: ['16:55', '21:00', '23:45'], rie: ['16:55', '21:00', '00:45'], kuze: ['16:55', '21:00', '21:45'], saki: ['16:55', '21:00', '00:08'] };
const away = { haru: ['00:00', '16:30'], rie: ['17:20', '21:20', '01:30'], kuze: ['22:00', '15:00'], saki: ['00:15', '16:00'] };
for (const w of [false, true]) for (const c of CAST) {
  for (const t of want[c.id]) { const p = L.plan(c.id, hm(t), w); expect(p && !p.off && Number.isFinite(p.x), `${c.id} out at ${t}${w ? ' in the rain' : ''}`); }
  for (const t of away[c.id]) { const p = L.plan(c.id, hm(t), w); expect(!p || p.off, `${c.id} in at ${t}${w ? ' in the rain' : ''} (${JSON.stringify(p)})`); }
}

// ---- made near, taken away far
L.begin();
goTo('saki', 30); run(1);
expect(st('saki').out, 'Saki made when you come within reach of where the clock puts her');
expect(!st('haru').out || Math.hypot(st('haru').x - me.x, st('haru').y - me.y) < 95, 'nobody made out of reach');
me.x += 400; run(1);
expect(!st('saki').out, 'Saki taken away when you go far');

// ---- never made as somebody else: until their own character has come, nobody, and the character asked for
{ const asked = [], c0 = ctx(); c0.ready = () => false; c0.load = c => asked.push(c);
  const L2 = OELocals.create(c0); L2.begin(); const m0 = made.length; goTo('saki', 30);
  for (let i = 0; i < 8; i++) L2.tick(0.25, false);
  expect(made.length === m0 && !L2.state().find(q => q.id === 'saki').out, 'Saki not made before her character has come (no stand-in)');
  expect(asked.includes(CAST.find(q => q.id === 'saki').character), 'her character asked for while she waits to be made');
  L2.end(); }

// ---- seen and near as a break begins: out of the door, not out of the air
{ const L3 = OELocals.create(ctx()); L3.begin(); inSight = true; const m0 = min; min = hm('17:41'); goTo('rie', 12);
  for (let i = 0; i < 4; i++) L3.tick(0.25, false);
  const f = made.slice().reverse().find(q => q.name.startsWith('Rie')), door = CAST.find(q => q.id === 'rie').rows.find(q => q.off).at;
  expect(L3.state().find(q => q.id === 'rie').out && f && Math.hypot(f.at0[0] - door[0], f.at0[1] - door[1]) < 0.01, `in sight twelve metres off, Rie comes out of the shop's door (${f && f.at0})`);
  L3.end(); inSight = false; min = m0; }

// ---- a first talk, a choice, the next topic at its warmth, the same night again
goTo('saki'); run(1);
const n0 = L.near(me);
expect(n0 && n0.id === 'saki', `the prompt beside Saki (${n0 && n0.id})`);
said = []; answers = ['company']; n0.act();
expect(said[0] && said[0].lines[0] === key('saki', 'hello'), `first talk opens on her hello (${said[0] && said[0].lines[0]})`);
expect(said[0] && JSON.stringify(said[0].choices) === JSON.stringify(['company', 'not_coming', 'call']), 'first talk asks the first topic with its three answers');
expect(said[1] && said[1].lines[0] === key('saki', 't.wait.r.company'), 'the answer chosen is replied to');
let m = st('saki').mem;
expect(m.warm === 1 && m.heard.wait === 'company' && m.last === 'company', `the answer moved her a step and is remembered (${JSON.stringify(m)})`);
said = []; answers = ['last']; L.talk('saki');
expect(said[0] && said[0].lines[0] === key('saki', 'again'), `a second talk tonight is "again" (${said[0] && said[0].lines[0]})`);
expect(said[0] && said[0].choices && said[0].choices[0] === 'last', 'the second topic opens at warmth 1');
said = []; answers = [null]; L.talk('saki');
expect(said[0] && said[0].choices && said[0].choices.includes('message'), 'the third topic opens at warmth 2');
expect(!('osaka' in st('saki').mem.heard), 'a talk closed with no answer leaves its topic to be asked again');
said = []; answers = ['message']; L.talk('saki');
expect(st('saki').mem.last === 'message' && st('saki').mem.warm === 3, 'the third answer kept');
said = []; L.talk('saki');
expect(said[0] && !said[0].choices && said[0].lines.length >= 2, 'with every topic told, a word in passing and a goodbye');

// ---- a new visit: the page again, the same browser
L.end(); L = OELocals.create(ctx()); L.begin(); goTo('saki'); run(1);
said = []; L.talk('saki');
expect(said[0] && said[0].lines[0] === key('saki', 'back.message'), `the next visit, what you said last comes back (${said[0] && said[0].lines[0]})`);

// ---- reactions: a horn before talking is in the greeting; once a night each
goTo('rie'); run(1);
expect(st('rie').out, 'Rie out on her break at 16:55');
L.honk(me.x, me.y); run(0.5);
expect(st('rie').bark === key('rie', 'bark.honk'), `a horn near Rie: her word (${st('rie').bark})`);
said = []; answers = ['served']; L.talk('rie');
expect(said[0] && said[0].lines[0] === key('rie', 'seen.honk'), `the horn is in her greeting (${said[0] && said[0].lines[0]})`);
run(5); L.honk(me.x, me.y); run(0.25);
expect(st('rie').tonight.did.honk === 1, 'a second horn is not said again tonight');
expect(st('rie').mem.warm === -2, `a horn and a rude answer: two steps down (${st('rie').mem.warm})`);
said = []; L.talk('rie');
expect(said[0] && !said[0].choices && said[0].lines[said[0].lines.length - 1] === key('rie', 'cold'), 'cold, she offers nothing but her cold line');

// ---- a kindness to a stranger seen from near (happen.js): a word, and the next talk tonight opens on it
{ const L6 = OELocals.create(ctx()); L6.begin(); min = hm('17:45'); goTo('kuze', 3); for (let i = 0; i < 4; i++) L6.tick(0.25, false);
  const at0 = L6.state().find(q => q.id === 'kuze');
  const who = L6.saw('kind', at0.x + 6, at0.y);
  expect(who.includes('kuze') && L6.state().find(q => q.id === 'kuze').bark === key('kuze', 'bark.kind'), `a kindness six metres from Mr Kuze: his word (${who})`);
  said = []; answers = [null]; L6.talk('kuze');
  expect(said[0] && said[0].lines[0] === key('kuze', 'seen.kind'), `and his greeting is of it (${said[0] && said[0].lines[0]})`);
  L6.end(); }

// ---- a photograph, the next visit's greeting
goTo('kuze'); run(1);
const ph = L.photo({ sees: () => true });
expect(ph.includes('kuze') && st('kuze').bark === key('kuze', 'bark.photo'), 'a photograph with Mr Kuze in it: his word');
L.end(); L = OELocals.create(ctx()); L.begin(); goTo('kuze'); run(1);
said = []; answers = ['help']; L.talk('kuze');
expect(said[0] && said[0].lines[0] === key('kuze', 'back.did_photo'), `the next visit, the photograph comes back though you never talked (${said[0] && said[0].lines[0]})`);

// ---- the rain: a word, and the umbrella up
goTo('saki'); run(1); wet = false; run(0.5); wet = true; run(1);
expect(st('saki').bark === key('saki', 'bark.rain') || st('saki').tonight.did.rain, 'the rain begun with Saki out: her word');
expect(st('saki').umbrella, 'the rain puts up Saki\'s umbrella');
wet = false; run(1);
expect(!st('saki').umbrella, 'and down when it stops');

// ---- too close, and a car you took
goTo('haru', 0.4); min = hm('21:00'); run(1); goTo('haru', 0.4); run(2.5);
{ const h = st('haru'); expect(h.kitAt && Math.hypot(h.kitAt[0] - h.x, h.kitAt[1] - h.y) < 1.5 && h.posts >= 2, `Haru's things set down by him and solid (${JSON.stringify([h.x, h.y, h.kitAt, h.posts])})`); }
expect(st('haru').tonight.did.close === 1, `stood too close to Haru: his word (${JSON.stringify(st('haru').tonight.did)})`);
me.mode = 'car'; me.taken = true; goTo('haru', 8); run(0.5);
expect(st('haru').tonight.did.took === 1, 'a car you took driven past Haru: he saw');
me.mode = 'foot'; me.taken = false;

// ---- the hour: Haru's last song, said with you near as the row begins
goTo('haru', 3); min = hm('23:39'); run(1); min = hm('23:41'); run(1);
expect(st('haru').tonight.did.hour === 1, 'twenty to midnight beside Haru: the last song');

// ---- the generated word (localsvoice.js): off by default; guardrails; the mock through the interface; the fallback
eval(fs.readFileSync(path.join(R, 'web/game/localsvoice.js'), 'utf8'));
{ const V = OELocalsVoice;
  // every written word in passing, goodbye and greeting passes the guard in its own language (the guard is not tighter
  // than the voice the writers gave them)
  let n = 0;
  for (const l of ['en', 'zh', 'ja']) for (const c of CAST) for (const k of ['small.any', 'small.again', 'small.rain', 'bye.any', 'bye.warm', 'hello', 'again']) {
    const t = D[l][`dyn.locals.${c.id}.${k}`]; if (!t) continue; n++;
    const g = V.guard(t, { lang: l, c }); if (!g.text) fail(`guard: the written ${l} ${c.id}.${k} is refused (${g.why}): "${t}"`);
  }
  ok(`guard: ${n} written lines pass`);
  const bad = [['As an AI language model, I cannot stand here.', 'en'], ['Check www.example.com for my songs!', 'en'], ['This game is fun 🎸', 'en'],
    ['x'.repeat(200), 'en'], ['今晚的雨很大。', 'en'], ['The rain is heavy tonight.', 'ja'], ['今晚的雨很大。', 'ja'], ['今夜は雨がひどいね。', 'zh'],
    ['I hate you, idiot.', 'en'], ['Meet me at eleven, here is my number.', 'en'], ['Line one.\nLine two.', 'en'], ['- a list\n- of things', 'en']];
  for (const [t, l] of bad) { const g = V.guard(t, { lang: l }); if (g.text) fail(`guard: "${t.slice(0, 40)}" (${l}) passed`); }
  ok(`guard: ${bad.length} lines out of the street, too long, in another language, unkind or more than a line refused`);
  const words = k => OEI18n.t(`dyn.locals.${k}`), c = CAST.find(q => q.id === 'haru');
  const pr = V.prompt({ c, words, mem: { met: 2, warm: 2, last: 'everyone', lastDid: 'photo' }, moment: { time: '21:00', sky: 'rain', place: 'Hachiko Square' }, lang: 'ja' });
  expect(/Japanese/.test(pr.system) && /Never mention games/.test(pr.system) && /under 70 characters/.test(pr.system) && /Haru/.test(pr.system) && /everyone/.test(pr.user) && /photograph/.test(pr.user) && /21:00/.test(pr.user) && /rain/.test(pr.user), 'the prompt: the person, their own lines, the rules, the language, the memory and the moment');
  expect(V.create({ words }).on === false, 'no backend: the path is off');
}
// played through the regulars: with the mock, the word in passing is generated; with a bad backend, the written line
const playVoice = async backend => {
  const c0 = ctx(); c0.voice = OELocalsVoice.create({ backend, words: k => OEI18n.t(`dyn.locals.${k}`) }); c0.moment = () => ({ time: '21:00', sky: 'clear', place: 'Hachiko Square' });
  const L4 = OELocals.create(c0); L4.begin(); min = hm('21:00'); wet = false;
  const keepNow = store['bh-locals']; const k = JSON.parse(keepNow); k.who.kuze = { met: 1, warm: 3, heard: { birds: 'help', wife: 'worth', station: 'crossing' }, last: 'help', lastVisit: 1 }; store['bh-locals'] = JSON.stringify(k);
  const L5 = OELocals.create(c0); L5.begin(); goTo('kuze', 2);
  for (let i = 0; i < 4; i++) L5.tick(0.25, false);
  await new Promise(r => setTimeout(r, 120)); L5.tick(0.25, false);
  said = []; L5.talk('kuze');
  const st5 = L5.state().find(q => q.id === 'kuze'); L4.end(); L5.end();
  return { said: st5.said, line: said[0] ? said[0].lines[1] : '', stats: c0.voice.stats };
};
(async () => {
  const g1 = await playVoice('mock');
  expect(g1.said === 'generated' && g1.stats.used === 1, `with the mock, Mr Kuze's word in passing is the generated one (${JSON.stringify(g1)})`);
  const g2 = await playVoice('mock-bad');
  expect(g2.said === 'written' && g2.line === OEI18n.t('dyn.locals.kuze.small.any') && g2.stats.fell['out of the street'] === 1, `with a backend out of the street, the written line (${JSON.stringify(g2)})`);
  console.log(fails ? `${fails} failure(s), ${oks} passed` : `locals: all ${oks} passed`);
  process.exit(fails ? 1 : 0);
})();

