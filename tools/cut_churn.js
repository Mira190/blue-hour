// Which parts of web/game/game.js (or any one-closure script) the recent branches touched (issue 131; docs/SEAMS.md,
// "What to cut next"). For each commit since a date that changed the file (merges left out: their change is their
// branch's), the lines it changed are read against the file as that commit left it and named by the closure-level
// statement they fall in (a function's name, or the first name a `const`/`let` declares) and by the section ("// ----"
// line) round it. A statement counts once a commit, so the numbers are commits, not lines.
// With --branches it reads instead the remote branches main has not merged: what each changes, against their merge
// base with main, by the same names: the work in flight a cut must stay out of.
//   node tools/cut_churn.js [web/game/game.js] [--since 2026-11-28] [--top 40]
//   node tools/cut_churn.js web/game/game.js --branches [--since 2026-12-02]     # (branches last changed since then)
const ts = require('typescript'), { execFileSync } = require('child_process');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = args.find(a => /\.js$/.test(a)) || 'web/game/game.js', since = opt('--since', '2026-11-28'), top = +opt('--top', 40);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const blob = (rev) => { try { return git('show', `${rev}:${file}`); } catch (e) { return ''; } };
// the closure-level statements of one version of the file: [first line, last line, name, section]
function statements(text) {
  if (!text) return [];
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ESNext, true), line = p => sf.getLineAndCharacterOfPosition(p).line + 1;
  let fn = null;
  (function find(n) { if ((ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isFunctionDeclaration(n)) && n.body && ts.isBlock(n.body) && (!fn || n.end - n.pos > fn.end - fn.pos)) fn = n; ts.forEachChild(n, find); })(sf);
  if (!fn) return [];
  const heads = [];
  text.split('\n').forEach((l, i) => { const m = /^  \/\/ -{4,} ?(.*)$/.exec(l); if (m) heads.push([i + 1, m[1].replace(/[:(].*/, '').trim().slice(0, 40) || '?']); });
  const sectionOf = l => { let s = '(head)'; for (const [hl, n] of heads) if (hl <= l) s = n; return s; };
  return fn.body.statements.map(st => {
    let name = null;
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) name = st.name.text;
    else if (ts.isVariableStatement(st)) { const d = st.declarationList.declarations[0]; name = ts.isIdentifier(d.name) ? d.name.text : '{…}'; }
    else name = `(${ts.SyntaxKind[st.kind]})`;
    const a = line(st.getFullStart() + (st.getFullText().length - st.getFullText().trimStart().length)), b = line(st.end);
    return [a, b, name, sectionOf(a)];
  });
}
// the lines a diff changed, in its new file (a deletion counts at the line after it)
function changed(diff) {
  const out = [];
  for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) { const s = +m[1], n = m[2] === undefined ? 1 : +m[2]; if (n === 0) out.push(s + 1); else for (let i = 0; i < n; i++) out.push(s + i); }
  return out;
}
function touched(rev, base) {
  const st = statements(blob(rev)), hit = new Map();
  for (const l of changed(git('diff', '-U0', base, rev, '--', file))) {
    const s = st.find(([a, b]) => a <= l && l <= b);
    if (s) hit.set(s[2], s[3]);
  }
  return hit;
}
if (args.includes('--branches')) {
  for (const r of git('branch', '-r', '--no-merged', 'origin/main', '--sort=-committerdate').split('\n').map(s => s.trim()).filter(s => s && !/HEAD|check-passes|live/.test(s))) {
    let base; try { base = git('merge-base', 'origin/main', r).trim(); } catch (e) { continue; }   // (a branch from before the shallow clone's history)
    if (git('log', '-1', '--format=%cs', r).trim() < since) continue;
    const hit = touched(r, base);
    if (hit.size) console.log(`${r}  ${git('log', '-1', '--format=%cs', r).trim()}  ${[...hit.keys()].join(' ')}`);
  }
  process.exit(0);
}
const byName = new Map(), bySection = new Map();
const commits = git('log', `--since=${since}`, '--no-merges', '--format=%H', '--', file).split('\n').filter(Boolean);
for (const c of commits) {
  const hit = touched(c, `${c}^`), secs = new Set();
  for (const [n, s] of hit) { const k = `${n}\t${s}`; byName.set(k, (byName.get(k) || 0) + 1); secs.add(s); }
  for (const s of secs) bySection.set(s, (bySection.get(s) || 0) + 1);
}
const now = statements(blob('HEAD')), size = new Map();
for (const [a, b, , s] of now) size.set(s, (size.get(s) || 0) + b - a + 1);
console.log(`${commits.length} commits to ${file} since ${since}\n\nby section (commits, lines now):`);
for (const [s, n] of [...bySection].sort((x, y) => y[1] - x[1])) console.log(`  ${String(n).padStart(4)}  ${String(size.get(s) || 0).padStart(5)}  ${s}`);
console.log(`\nby statement (commits):`);
for (const [k, n] of [...byName].sort((x, y) => y[1] - x[1]).slice(0, top)) { const [nm, s] = k.split('\t'); console.log(`  ${String(n).padStart(4)}  ${nm}  (${s})`); }
