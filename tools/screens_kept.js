// The screens of the last plays, laid out again with the interface as it is now, before the push (docs/LESSONS.md L73).
//
// Whether the words fit a phone's screen and can be read over the picture is measured on screens a play writes down (UI_DUMP,
// tools/ui_dump.js), and only the play took the time: 87 failures of docs/FAILURES.md, a word over a button or a grey too pale,
// each heard after an episode had been played for it. So a play that passes keeps its screens, here in this clone and, from main,
// on the branch check-passes beside main's passes, and a change to a style sheet, to index.html, hud.js or edges.js is held against
// them on a page without the game (tools/blank_stage.js): the same measures, tools/ui_fit.js and tools/legible.js, no other rule.
//   node tools/screens_kept.js keep <target> <dir>   the screens a play wrote down, kept (tools/check.sh, after a pass)
//   node tools/screens_kept.js check [target ...]    each kept set measured with the page as it is in web/ (served at PORT);
//                                                    exit 1 on a screen that does not fit or a line that cannot be read
// What it cannot say: a screen whose markup or words changed since is measured with the old ones. The play has the last word, and
// where a script that writes the screens changed with the sheet, a miss here is said (note) and not failed.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { spawn, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const PASSES = process.env.CHECK_PASSES_REF || 'origin/check-passes', OUT = process.env.CHECK_OUT || '/tmp/oe-check';
const FILE = t => `screens-${t}.json.br`;
// (packed with every long data: picture once: a print stands in fifty screens after it, 20 MB of budget1's; and with a window that
// sees from one screen to the next, where gzip's 32 KB sees none of it)
const PIC = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{400,}/g;
function pack(o) {
  const pics = [], at = new Map();
  const text = JSON.stringify(o.screens).replace(PIC, u => { if (!at.has(u)) { at.set(u, pics.length); pics.push(u); } return `@@pic${at.get(u)}@@`; });
  const raw = Buffer.from(JSON.stringify({ ...o, screens: text, pics })), c = zlib.constants;
  return zlib.brotliCompressSync(raw, { params: { [c.BROTLI_PARAM_QUALITY]: 7, [c.BROTLI_PARAM_LGWIN]: 24, [c.BROTLI_PARAM_SIZE_HINT]: raw.length } });
}
function unpack(b) { const o = JSON.parse(zlib.brotliDecompressSync(b)); o.screens = JSON.parse(o.screens.replace(/@@pic(\d+)@@/g, (_, i) => o.pics[+i])); return o; }
const store = () => process.env.CHECK_STORE || path.join(git('rev-parse', '--absolute-git-dir').toString().trim(), 'oe-screens');
// (each target's measures, as tools/check.sh makes them after its play: the sizes laid out, and whether its lines are read)
const PHONE = '390x844,360x740';
const SETS = { budget1: [PHONE, 1], budget2: [PHONE, 1], budget3: [PHONE, 1], walk2: [PHONE, 0], sidep: ['844x390,932x430', 0], story1: [null, 1], story2: [null, 1], story3: [null, 1] };

function keep(target, dir) {
  if (!SETS[target]) throw new Error(`${target}: not a target whose screens are measured`);
  const all = {};
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) all[f] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!Object.keys(all).length) throw new Error(`no screens in ${dir}`);
  fs.mkdirSync(store(), { recursive: true });
  const f = path.join(store(), FILE(target));
  fs.writeFileSync(f, pack({ at: git('rev-parse', 'HEAD').toString().trim(), when: Date.now(), screens: all }));
  console.log(`${Object.keys(all).length} screens of ${target} kept (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`);
}

// a target's newest screens of this clone's plays and main's
function kept(target) {
  const got = [];
  try { got.push(unpack(fs.readFileSync(path.join(store(), FILE(target))))); } catch (e) { /* none of this clone's */ }
  try { got.push(unpack(git('show', `${PASSES}:${FILE(target)}`))); } catch (e) { /* none of main's yet */ }
  return got.sort((a, b) => b.when - a.when)[0] || null;
}

const run = (cmd, env) => new Promise(done => {
  const c = spawn('node', cmd, { cwd: ROOT, env: { ...process.env, ...env } }); let out = '';
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
  c.on('close', code => done({ code, out }));
});

async function check(names) {
  const jobs = [], none = [];
  for (const t of names) {
    const k = kept(t); if (!k) { none.push(t); continue; }
    const [sizes, read] = SETS[t], seen = new Set(), at = k.at.slice(0, 8);
    // (a screen that differs from one before it in its numbers alone, a clock, a count of metres, is the same screen here)
    const files = Object.keys(k.screens).filter(f => { const d = k.screens[f], s = JSON.stringify([d.html, d.stage, d.root, d.body, d.vw]).replace(PIC, '').replace(/-?\d+(\.\d+)?/g, '0'); return !seen.has(s) && seen.add(s); });
    // (in parts of twenty or so, side by side: a part is a browser of its own)
    for (let i = 0, n = Math.ceil(files.length / 20); i < n; i++) {
      const d = path.join(OUT, `kept-${t}-${i}`); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
      for (const f of files.filter((_, j) => j % n === i)) fs.writeFileSync(path.join(d, f), JSON.stringify(k.screens[f]));
      if (sizes) jobs.push({ t, at, what: 'fit', cmd: ['tools/ui_fit.js', `${d}-fit`, d], env: { BLANK: '1', SIZES: sizes, WORDS: '0' }, n: /all (\d+) screens fit/ });
      if (read) jobs.push({ t, at, what: 'read', cmd: ['tools/legible.js', `${d}-read`, d], env: {}, n: /(\d+) lines measured/ });
    }
  }
  if (!jobs.length) { console.log(`ok   screens  none kept yet to lay out again (${none.join(', ')}): the plays measure theirs`); return 0; }
  // (what writes the screens, changed since the play that wrote these: the old markup under the new sheet)
  const wrote = f => /^web\/(game\/(?!edges|hud)[^/]*\.js|i18n\/|data\/[^/]*\/i18n\/)|^cities\/.*city\.json$/.test(f);
  const moved = {}; for (const j of jobs) if (!(j.at in moved)) { try { moved[j.at] = git('diff', '--name-only', j.at, '--', 'web', 'cities').toString().split('\n').filter(wrote); } catch (e) { moved[j.at] = ['its commit is not in this clone']; } }
  const sum = {}, bad = [], q = jobs.slice();
  await Promise.all(Array.from({ length: +(process.env.LANES || 4) }, async () => {
    for (let j = q.shift(); j; j = q.shift()) {
      const r = await run(j.cmd, j.env), s = sum[`${j.t} ${j.what}`] = sum[`${j.t} ${j.what}`] || { n: 0 };
      s.n += +((j.n.exec(r.out) || [])[1] || 0);
      if (r.code === 0) continue;
      const lines = r.out.split('\n').filter(l => /^FAIL|^  - |Error/.test(l) && !/^FAIL \d+ of \d+ screens/.test(l));
      for (const l of lines.length ? lines : [`ended ${r.code} and said nothing`]) bad.push({ j, l: l.replace(/^FAIL /, '').trim() });
    }
  }));
  for (const { j, l } of bad.slice(0, 12)) console.log(`${moved[j.at].length ? 'note' : 'FAIL'} screens  ${j.t}, as played at ${j.at}: ${l.slice(0, 260)}`);
  const hard = bad.filter(b => !moved[b.j.at].length).length;
  if (bad.length && !hard) console.log(`note screens  not failed: ${moved[bad[0].j.at].slice(0, 3).join(', ')} changed since and may write them another way; the play says`);
  if (!hard) console.log(`ok   screens  the last plays' screens under the sheets as they are: ${Object.entries(sum).map(([k, s]) => `${k} ${s.n}`).join(', ')}${none.length ? `; none kept of ${none.join(', ')}` : ''}`);
  return hard ? 1 : 0;
}

if (require.main === module) (async () => {
  const [cmd, ...a] = process.argv.slice(2);
  if (cmd === 'keep') { keep(a[0], a[1]); return 0; }
  if (cmd === 'check') return check(a.length ? a : Object.keys(SETS));
  console.log('node tools/screens_kept.js keep <target> <dir> | check [target ...]'); return 2;
})().then(c => process.exit(c), e => { console.log(`FAIL screens  ${e.message}`); process.exit(1); });
