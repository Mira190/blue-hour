// The online layer's interface (web/game/online.js; docs/ONLINE.md), held without a browser: the API version 1 as the
// contract (contracts/online.json) has it, the local backend's answers, the limits, the moderation of a line of one's
// own, the anonymising of a walk, the remote client with no endpoint and with a server that fails, and the place's
// seed (web/data/shibuya/online.json: every phrase in the three languages, every note on an anchor of its kind or on
// the ground, every walk inside the area, nothing that names anyone). Fails (FAIL lines, exit 1) on any of them.
//   node tools/online_check.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const O = require(path.join(ROOT, 'web/game/online.js'));
const contract = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/online.json'), 'utf8'));
const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/shibuya/online.json'), 'utf8'));
const i18n = Object.fromEntries(['en', 'zh', 'ja'].map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, `web/i18n/${l}.json`), 'utf8'))]));
let bad = 0, sec = 0;
const fail = m => { bad++; console.log(`FAIL ${m}`); };
const ok = m => console.log(`ok   ${m}`);
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };

(async () => {
  // ---- the contract and the code say the same
  sec = bad;
  if (contract.version !== O.VERSION) fail(`contract version ${contract.version}, code ${O.VERSION}`);
  for (const [k, list] of [['kinds', O.KINDS], ['reactions', O.REACTIONS], ['reasons', O.REASONS], ['phrases', O.PHRASES]])
    if (JSON.stringify(contract[k]) !== JSON.stringify(list)) fail(`contract ${k} ${JSON.stringify(contract[k])} against the code's ${JSON.stringify(list)}`);
  for (const [k, v] of Object.entries(contract.limits)) if (JSON.stringify(O.LIMITS[k]) !== JSON.stringify(v)) fail(`limit ${k}: contract ${JSON.stringify(v)}, code ${JSON.stringify(O.LIMITS[k])}`);
  const methods = ['status', 'phrases', 'postNote', 'notesNear', 'react', 'report', 'ghostsNear', 'uploadWalk', 'flush'];
  const probe = O.create({ seed, storage: mem() });
  for (const m of methods) if (typeof probe[m] !== 'function') fail(`the API has no ${m}`);
  if (bad === sec) ok(`version ${O.VERSION}: the contract's lists and limits are the code's, and the API has ${methods.length} calls`);

  // ---- every phrase in three languages, every reaction and form named
  sec = bad;
  const keys = [...O.PHRASES.map(p => `dyn.online.phrase.${p}`), ...O.REACTIONS.map(r => `dyn.online.react.${r}`), ...O.KINDS.map(k => `dyn.online.kind.${k}`), ...O.REASONS.map(r => `dyn.online.reason.${r}`)];
  const miss = keys.filter(k => !['en', 'zh', 'ja'].every(l => i18n[l][k]));
  if (miss.length) fail(`words missing in a language: ${miss.join(', ')}`); else ok(`${keys.length} phrases, reactions, forms and reasons in English, Chinese and Japanese`);

  // ---- the seed
  sec = bad;
  const anchors = new Map((seed.anchors || []).map(a => [a.id, a]));
  if (!seed.area || !Array.isArray(seed.area.at) || !(seed.area.r > 0)) fail('the seed has no area');
  for (const n of seed.notes || []) {
    const asDraft = Object.assign({}, n, { text: n.text ? n.text.en : '' }); // (a seed's line is in three languages: each is checked below)
    if (O.validDraft(asDraft, { freeText: true })) fail(`seed note ${n.id}: ${O.validDraft(asDraft, { freeText: true })}`);
    if (n.kind !== 'chalk') { const a = anchors.get(n.anchor); if (!a) fail(`seed note ${n.id}: anchor ${n.anchor} not in the seed`); else if (a.kind !== n.kind) fail(`seed note ${n.id}: a ${n.kind} on a ${a.kind} anchor`); }
    if (n.text) { if (typeof n.text !== 'object' || !['en', 'zh', 'ja'].every(l => typeof n.text[l] === 'string' && n.text[l].length)) fail(`seed note ${n.id}: its line not in three languages`); else for (const l of ['en', 'zh', 'ja']) if (O.textProblem(n.text[l])) fail(`seed note ${n.id}: its ${l} line would be refused`); }
    if (Math.hypot(n.at[0] - seed.area.at[0], n.at[1] - seed.area.at[1]) > seed.area.r) fail(`seed note ${n.id} outside the area`);
  }
  for (const a of seed.anchors || []) if (!['paper', 'sticker'].includes(a.kind) || a.at.length !== 3 || !Number.isFinite(a.face)) fail(`anchor ${a.id}: ${JSON.stringify(a)}`);
  for (const w of seed.walks || []) {
    if (!Array.isArray(w.pts) || w.pts.length < 3) { fail(`seed walk ${w.id}: no path`); continue; }
    if (w.pts.some(q => Math.hypot(q[1] - seed.area.at[0], q[2] - seed.area.at[1]) > seed.area.r)) fail(`seed walk ${w.id} leaves the area`);
    if (w.pts.some((q, i) => i && q[0] <= w.pts[i - 1][0])) fail(`seed walk ${w.id}: time does not run on`);
  }
  if (bad === sec) ok(`the seed: ${(seed.anchors || []).length} anchors, ${(seed.notes || []).length} notes, ${(seed.walks || []).length} walks, all in the area and in their forms`);

  // ---- the local backend
  sec = bad;
  let t = Date.UTC(2026, 11, 3, 9);
  const st = mem(), on = O.create({ seed, storage: st, now: () => t });
  const S0 = seed.area.at;
  let r = await on.notesNear(S0[0], S0[1], 200);
  if (!r.ok || r.notes.length !== (seed.notes || []).length) fail(`notesNear the Scramble: ${r.notes && r.notes.length} of ${(seed.notes || []).length} seed notes`);
  for (let i = 1; i < r.notes.length; i++) if (Math.hypot(r.notes[i].at[0] - S0[0], r.notes[i].at[1] - S0[1]) < Math.hypot(r.notes[i - 1].at[0] - S0[0], r.notes[i - 1].at[1] - S0[1]) - 1e-6) { fail('notesNear not nearest first'); break; }
  const at = [S0[0] + 3, S0[1] + 2, 1.2];
  r = await on.postNote({ at, kind: 'chalk', phrase: 'waited', lang: 'en', hour: 1090, sky: 'rain' });
  if (!r.ok || !r.note.mine || r.note.day !== O.dayOf(t) || r.note.hour !== 1090) fail(`postNote: ${JSON.stringify(r)}`);
  const mine = r.note;
  if ('who' in mine || 'device' in mine || 'author' in mine || 'made' in mine) fail('a note says something of who left it');
  if ((await on.postNote({ at, kind: 'chalk', phrase: 'late', lang: 'en' })).error !== 'here') fail('a second note of yours to the same spot the same day was taken');
  if ((await on.postNote({ at: [at[0] + 9, at[1], 1], kind: 'paper', phrase: 'late', lang: 'en' })).error !== 'invalid') fail('a paper note with nothing to tie it to was taken');
  if ((await on.postNote({ at: [at[0] + 9, at[1], 1], kind: 'chalk', phrase: 'not-a-phrase', lang: 'en' })).error !== 'invalid') fail('a phrase the game did not write was taken');
  if ((await on.postNote({ at: [at[0] + 9, at[1], 1], kind: 'chalk', phrase: 'late', text: 'hello', lang: 'en' })).error !== 'text_off') fail('a line of one\'s own was taken with the flag off');
  r = await on.postNote({ at: [at[0] + 9, at[1], 1], kind: 'chalk', phrase: 'late', lang: 'en' });
  r = await on.postNote({ at: [at[0] + 18, at[1], 1], kind: 'chalk', phrase: 'late', lang: 'en' });
  if (!r.ok) fail(`the third note in ten minutes refused: ${r.error}`);
  if ((await on.postNote({ at: [at[0] + 27, at[1], 1], kind: 'chalk', phrase: 'late', lang: 'en' })).error !== 'rate') fail('a fourth note in ten minutes was taken');
  t += 11 * 60000;
  if (!(await on.postNote({ at: [at[0] + 27, at[1], 1], kind: 'chalk', phrase: 'late', lang: 'en' })).ok) fail('after ten minutes a note is still refused');
  r = await on.react(mine.id, 'thanks');
  if (!r.ok || r.counts.thanks !== 1) fail(`react: ${JSON.stringify(r)}`);
  if ((await on.react(mine.id, 'same')).error !== 'again') fail('a second reaction to one note was taken');
  if ((await on.react(mine.id, 'shout')).error !== 'invalid') fail('a reaction the game has not was taken');
  const sid = (seed.notes || [])[0] && seed.notes[0].id;
  if (sid) {
    await on.report(sid, 'unkind');
    r = await on.notesNear(S0[0], S0[1], 200);
    if (r.notes.some(n => n.id === sid)) fail('a reported note is still shown to whoever reported it');
  }
  // (kept across a page: the same storage, a new facade)
  const on2 = O.create({ seed, storage: st, now: () => t });
  r = await on2.notesNear(at[0], at[1], 5);
  if (!r.notes.some(n => n.id === mine.id && n.reacted === 'thanks')) fail('what was left and reacted to is not kept in this browser');
  t += 31 * 86400000;
  r = await on2.notesNear(at[0], at[1], 5);
  if (r.notes.some(n => n.mine)) fail('a note of yours outlived its thirty days');
  if (bad === sec) ok('the local backend: post, near, react once, report, kept, limits (3 in 10 min, one a spot a day), thirty days');

  // ---- a line of one's own
  sec = bad;
  const fx = O.create({ seed, storage: mem(), flags: { freeText: true } });
  const lines = { 'see you at nine': true, 'call me 090 1234 5678': false, 'www.example.com': false, 'me@example.com': false, 'line: kagami77': false, '@someone': false, '<b>hi</b>': false, ['x'.repeat(49)]: false, '雨の匂いがした': true, '下次见': true };
  let k = 0;
  for (const [s, want] of Object.entries(lines)) {
    const res = await fx.postNote({ at: [S0[0] - 60 + 10 * k++, S0[1] + 40, 1], kind: 'chalk', phrase: 'quiet', text: s, lang: 'en' });
    if (res.ok !== want && !(want && res.error === 'rate')) fail(`a line of one's own "${s.slice(0, 20)}": ${res.ok ? 'taken' : res.error}, expected ${want ? 'taken' : 'refused'}`);
  }
  if (bad === sec) ok('a line of one\'s own: off by default; links, addresses, handles, numbers, markup and long lines refused');

  // ---- a walk anonymised
  sec = bad;
  const area = seed.area, walk = [];
  for (let s = 0; s <= 150; s++) walk.push([1000 + s, area.at[0] - 60 + s * 0.9, area.at[1] + 5 * Math.sin(s / 20)]);
  const A = O.anonWalk(walk, area);
  if (!A) fail('a walk of 135 m in the area was not kept');
  else {
    if (A[0][0] !== 0) fail('the walk keeps its clock time');
    const d0 = Math.hypot(A[0][1] - walk[0][1], A[0][2] - walk[0][2]), d1 = Math.hypot(A[A.length - 1][1] - walk[150][1], A[A.length - 1][2] - walk[150][2]);
    if (d0 < 24 || d1 < 24) fail(`the walk's ends are kept (${d0.toFixed(1)} m and ${d1.toFixed(1)} m from where it began and ended)`);
    if (A.some(q => q[1] * 2 !== Math.round(q[1] * 2) || q[2] * 2 !== Math.round(q[2] * 2))) fail('the walk is not rounded to half a metre');
  }
  if (O.anonWalk(walk.slice(0, 30), area)) fail('a walk of 27 m was kept');
  const away = walk.map(q => [q[0], q[1] + 500, q[2]]);
  if (O.anonWalk(away, area)) fail('a walk outside the area was kept');
  r = await on.uploadWalk(walk, { hour: 1093, sky: 'rain' });
  if (!r.ok || r.walk.hour !== 1095 || !r.walk.mine) fail(`uploadWalk: ${JSON.stringify(r).slice(0, 200)}`);
  r = await on.ghostsNear(area.at[0], area.at[1], 120);
  if (!r.ok || r.walks.length < Math.min(6, (seed.walks || []).length)) fail(`ghostsNear: ${r.walks && r.walks.length} walks`);
  if (r.walks.some(w => w.pts.some(q => q.length !== 3))) fail('a walk carries more than time and place');
  if (bad === sec) ok(`a walk: ends cut ${25} m, clock time and fine place thrown away, the hour to the quarter; ${r.walks.length} walks near the Scramble`);

  // ---- the remote client: not connected, and a server that fails
  sec = bad;
  const rs = mem(), rem = O.create({ backend: 'remote', storage: rs, seed });
  r = await rem.postNote({ at, kind: 'chalk', phrase: 'waited', lang: 'en' });
  if (r.ok || r.error !== 'not_connected' || !r.queued || rem.status().queued !== 1) fail(`remote with no endpoint: ${JSON.stringify(r)}`);
  r = await rem.notesNear(at[0], at[1], 20);
  if (r.ok || !Array.isArray(r.notes)) fail('remote with no endpoint: notesNear does not answer with a list');
  if (rem.status().connected) fail('remote says it is connected with no endpoint');
  let calls = [];
  const down = O.create({ backend: 'remote', endpoint: 'https://example.invalid/api', storage: mem(), fetch: async (u, o) => { calls.push([o.method, u, o.headers]); throw new Error('net'); } });
  const T0 = Date.now(); r = await down.react('n1', 'thanks');
  if (r.ok || r.error !== 'offline' || calls.length !== 3 || !r.queued) fail(`remote down: ${JSON.stringify(r)} after ${calls.length} tries`);
  if (Date.now() - T0 < 2000) fail('remote down: no back-off between tries');
  if (calls[0] && (calls[0][2]['x-bh-api'] !== '1' || !/^Bearer [a-z0-9]{20,}$/.test(calls[0][2].authorization))) fail(`remote: headers ${JSON.stringify(calls[0][2])}`);
  calls = [];
  const srv = new Map();
  const up = O.create({ backend: 'remote', endpoint: 'https://example.invalid/api', storage: mem(), fetch: async (u, o) => {
    calls.push([o.method, u.replace('https://example.invalid/api', ''), o.body ? JSON.parse(o.body) : null]);
    const body = o.body ? JSON.parse(o.body) : null;
    if (o.method === 'POST' && /\/notes$/.test(u)) { const n = Object.assign({ id: 'r1', counts: {}, day: 1 }, body); srv.set('r1', n); return { ok: true, status: 201, json: async () => ({ note: n }) }; }
    if (o.method === 'GET' && /\/notes\?/.test(u)) return { ok: true, status: 200, json: async () => ({ notes: [...srv.values()] }) };
    if (/reactions$/.test(u)) return { ok: false, status: 429, json: async () => ({ error: 'rate', retry_s: 60 }) };
    return { ok: true, status: 202, json: async () => ({}) };
  } });
  r = await up.postNote({ at, kind: 'chalk', phrase: 'waited', lang: 'ja' });
  const want = contract.http.find(e => e.op === 'postNote');
  if (!r.ok || calls[0][0] !== want.method || !new RegExp('^' + want.path.replace(/\{\w+\}/g, '[^/?]+') + '$').test(calls[0][1])) fail(`remote post: ${JSON.stringify(calls[0])}`);
  r = await up.notesNear(at[0], at[1], 20);
  if (!r.ok || r.notes.length !== 1) fail('remote notesNear');
  r = await up.react('r1', 'thanks');
  if (r.ok || r.error !== 'rate' || r.retry !== 60 || r.queued) fail(`remote 429: ${JSON.stringify(r)}`);
  for (const e of contract.http) if (!calls.length && !e.path.startsWith('/v1/')) fail(`contract path ${e.path} not under /v1/`);
  if (bad === sec) ok('the remote client: not connected answers at once and keeps writes; a server down is tried three times with back-off; 429 is a limit, not kept; paths as the contract has them');

  console.log(bad ? `${bad} failure(s)` : 'online: all passed');
  process.exit(bad ? 1 : 0);
})();
