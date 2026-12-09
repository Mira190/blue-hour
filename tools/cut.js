// Cuts a section of web/game/game.js out into a part of its own (issue 131; docs/SEAMS.md, "The cut of game.js").
//
// game.js is one closure: every function in it can name every variable of it, so nothing says what a section needs
// of the rest or gives it. This moves the closure's statements between two lines into a file of their own, as a
// function of one argument, `g`: the rest of the game, by name. TypeScript's checker says which name is which (a
// local that shadows a name of the closure is left alone), so
//   - every use in the section of a name the rest of the closure declares becomes `g.name`, and the line that takes
//     the section's place in game.js hands over an object with a getter for each (and a setter where the name is a
//     `let`): what the part asks of the game, each name once, in one place;
//   - the names the section declares and the rest uses are returned by the part and taken back, by name, on that
//     same line: what the part offers.
// Nothing else is touched: no line outside the section moves, none inside it is reformatted, comments stay.
// A local of the section's own called `g` is renamed `g_` (it would hide the part's `g`).
// It refuses a section with a statement half inside it, an `await` or a `return` at the closure's level, and a `let`
// of the section that the rest uses (the rest would hold a copy): KEEP=name leaves such a declaration in game.js.
// And one whose statements, as the part is made, call a function of the rest that names what the part gives back (it
// is not given back yet): AFTER=line leaves such a call in game.js, after the part's line.
//   node tools/cut.js web/game/game.js <first line> <last line>                      # what the cut would ask and offer
//   node tools/cut.js web/game/game.js <first> <last> web/game/pilot.js OEGamePilot  # make it (then add the script to web/index.html
//                                                                                    # before game.js, and its part to contracts/parts.json)
// Needs TypeScript (installed globally on a session's machine). Play every check after a cut: a name used before the
// part is made (the closure's functions were hoisted; the part's are not) shows at the page's load.
const ts = require('typescript'), fs = require('fs'), path = require('path');
const KEEP = (process.env.KEEP || '').split(',').filter(Boolean), kept = [];   // (KEEP=name,...: those declarations of the section stay in game.js, before the part: a let the rest reads)
const AFTER = (process.env.AFTER || '').split(',').filter(Boolean).map(Number), after = [];   // (AFTER=line,...: those statements of the section, calls, run in game.js once the part is made: see "runs back" below)
const [,, file, A, B, out, glob] = process.argv;
if (!file || !A || !B) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => /^\/\/   node/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(2); }
const a = +A, b = +B;
const program = ts.createProgram([file], { allowJs: true, checkJs: false, noEmit: true, target: ts.ScriptTarget.ESNext, noResolve: true, noLib: true, types: [] });
const checker = program.getTypeChecker(), sf = program.getSourceFile(path.resolve(file)) || program.getSourceFiles().find(s => !s.isDeclarationFile);
const text = sf.text, lineOf = p => sf.getLineAndCharacterOfPosition(p).line + 1, starts = sf.getLineStarts();
let fn = null;
(function find(n) { if ((ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isFunctionDeclaration(n)) && n.body && ts.isBlock(n.body) && (!fn || n.end - n.pos > fn.end - fn.pos)) fn = n; ts.forEachChild(n, find); })(sf);
const from = starts[a - 1], to = b < starts.length ? starts[b] : text.length;   // whole lines
const inside = n => n.getStart() >= from && n.end <= to;
const die = m => { console.error(`cut: ${m}`); process.exit(1); };
// the closure's own names: symbol -> { name, kind, inS }
const names = new Map();
const bind = (name, kind, inS) => { if (ts.isIdentifier(name)) { const s = checker.getSymbolAtLocation(name); if (s) names.set(s, { name: name.text, kind, inS }); } else for (const e of name.elements) if (e.name) bind(e.name, kind, inS); };
for (const p of fn.parameters) bind(p.name, 'const', false);
for (const st of fn.body.statements) {
  let inS = inside(st);
  if (inS && ts.isVariableStatement(st) && st.declarationList.declarations.some(d => ts.isIdentifier(d.name) && KEEP.includes(d.name.text))) {
    const l0 = starts[lineOf(st.getStart()) - 1], l1 = starts[lineOf(st.end)];
    if (text.slice(l0, st.getStart()).trim() || /\S/.test(text.slice(st.end, l1).replace(/\/\/.*/, ''))) die(`the kept statement at line ${lineOf(st.getStart())} shares its line`);
    kept.push([l0, l1]); inS = false;
  }
  if (inS && AFTER.includes(lineOf(st.getStart()))) {
    const l0 = starts[lineOf(st.getStart()) - 1], l1 = starts[lineOf(st.end)];
    if (!ts.isExpressionStatement(st)) die(`AFTER: the statement at line ${lineOf(st.getStart())} is not an expression`);
    if (text.slice(l0, st.getStart()).trim() || /\S/.test(text.slice(st.end, l1).replace(/\/\/.*/, ''))) die(`AFTER: the statement at line ${lineOf(st.getStart())} shares its line`);
    after.push([l0, l1]); inS = false;
  }
  if (!inS && ![...kept, ...after].some(k => k[0] <= st.getStart() && st.end <= k[1]) && st.getStart() < to && st.end > from) die(`the statement at line ${lineOf(st.getStart())} to ${lineOf(st.end)} is half inside lines ${a} to ${b}`);
  if (ts.isVariableStatement(st)) { const k = st.declarationList.flags & ts.NodeFlags.Const ? 'const' : 'let'; for (const d of st.declarationList.declarations) bind(d.name, k, inS); }
  else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) bind(st.name, 'function', inS);
  if (inS) (function top(n) { // nothing at the closure's own level that a function of its own could not do
    if (ts.isFunctionLike(n)) return;
    if (ts.isAwaitExpression(n)) die(`an await at the closure's level, line ${lineOf(n.getStart())}`);
    if (ts.isReturnStatement(n)) die(`a return at the closure's level, line ${lineOf(n.getStart())}`);
    ts.forEachChild(n, top);
  })(st);
}
const asks = new Map(), offers = new Map(), edits = [], early = [];
let locals = 0;   // (the section's own locals called g)
(function walk(n) {
  if (ts.isIdentifier(n)) {
    const p = n.parent;
    const short = ts.isShorthandPropertyAssignment(p) && p.name === n;
    const named = (ts.isPropertyAccessExpression(p) && p.name === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertyDeclaration(p)) && p.name === n)
      || (ts.isBindingElement(p) && p.propertyName === n) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p);
    if (!named) {
      const s = short ? checker.getShorthandAssignmentValueSymbol(p) : checker.getSymbolAtLocation(n), d = s && names.get(s);
      const declares = d && (((ts.isVariableDeclaration(p) || ts.isBindingElement(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p)) && p.name === n));
      if (d && !declares) {
        const here = n.getStart() >= from && n.end <= to && ![...kept, ...after].some(k => k[0] <= n.getStart() && n.end <= k[1]);
        if (here && !d.inS) { asks.set(d.name, d.kind); edits.push([n.getStart(), n.end, short ? `${d.name}: g.${d.name}` : `g.${d.name}`]); }
        else if (!here && d.inS) { offers.set(d.name, d.kind); if (n.getStart() < from) early.push(`${d.name} (line ${lineOf(n.getStart())})`); }
      }
      // (a local of the section's own called g, a canvas's context or a group, would hide the part's `g` from every
      // name of the game's beside it: `g.world.add(g)`. It is renamed g_, by its symbol, wherever it is said)
      else if (!d && n.text === 'g' && n.getStart() >= from && n.end <= to) { locals++; edits.push([n.getStart(), n.end, short ? 'g: g_' : 'g_']); }
    }
  }
  ts.forEachChild(n, walk);
})(fn.body);
// What runs back (found on 9 December 2026, the first cut of the cars: the page stopped at its load on "Cannot access
// 'kerbNear' before initialization"). The closure's functions were hoisted: a statement of the section that called a
// function of the rest, which called a function of the section, worked. Cut, the section's functions reach the rest
// only when the part's call has returned, by the names it gives back; while its own statements run, those names are
// not yet there. So the statements the part runs as it is made are followed through every function they call (their
// own and the rest's, and any of them handed on as a value, which a maker may call at once; not into a function only made
// there), and a function of the rest that names one of what the part
// gives back is a fault, with the way to it. AFTER=line leaves such a call in game.js, run once the part is made.
const bodyOf = new Map();
for (const st of fn.body.statements) {
  if (ts.isFunctionDeclaration(st) && st.name && st.body) bodyOf.set(checker.getSymbolAtLocation(st.name), st.body);
  else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) bodyOf.set(checker.getSymbolAtLocation(d.name), d.initializer.body);
}
const runsBack = [], ran = new Set();
function runs(n, way, rest) {   // (rest: n is the rest's code, not the section's)
  if (ts.isFunctionLike(n)) return;
  if (ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
    const s = checker.getSymbolAtLocation(n), d = s && names.get(s);
    if (d && rest && d.inS && offers.has(d.name)) runsBack.push(`${way.join(' -> ')} names ${d.name} (line ${lineOf(n.getStart())})`);
    const body = s && bodyOf.get(s);   // (called, or handed on as it is made, to a maker outside that may call it there and then)
    if (d && body && !ran.has(s)) { ran.add(s); const w = [...way, `${d.name}()`]; if (ts.isBlock(body)) ts.forEachChild(body, c => runs(c, w, !d.inS)); else runs(body, w, !d.inS); }
  }
  ts.forEachChild(n, c => runs(c, way, rest));
}
for (const st of fn.body.statements) if (inside(st) && ![...kept, ...after].some(k => k[0] <= st.getStart() && st.end <= k[1])) runs(st, [`line ${lineOf(st.getStart())}`], false);
const badLet = [...offers].filter(([, k]) => k === 'let').map(([n]) => n);
console.log(`lines ${a} to ${b}: ${b - a + 1} lines\nasks (${asks.size}): ${[...asks.keys()].sort().join(' ')}\noffers (${offers.size}): ${[...offers.keys()].sort().join(' ')}`);
// (and the rest's own code above the section that names what the part gives back: hoisted, a function of the section
// could be called from there while the closure waited on an await above the section, a handler or a timer; cut, it is
// not there until the part is made. Each such name is read by a person first: EARLY_OK=1 once it cannot run before)
if (early.length && !process.env.EARLY_OK) { console.log(`named above the section: ${early.join(', ')}`); die('the rest names what the part gives back above it (EARLY_OK=1 once each is seen not to run before the part is made)'); }
if (runsBack.length) { console.log(`runs back into the part before it is made:\n  ${runsBack.join('\n  ')}`); die('a statement of the section reaches a function of the rest that names what the part gives back (AFTER=line)'); }
if (badLet.length) die(`the rest of game.js uses the section's own let ${badLet.join(', ')}: it would hold a copy`);
if (locals) { if (/\bg_\b/.test(text.slice(from, to))) die('the section has a local g and says g_ too'); console.log(`a local called g, said ${locals} times, becomes g_`); }
if (!out) process.exit(0);
if (!/^[A-Z]\w+$/.test(glob || '')) die('the part\'s global, like OEGamePilot');
let sec = text.slice(from, to);
for (const [s, e, t] of [...edits, ...[...kept, ...after].map(k => [k[0], k[1], ''])].sort((x, y) => y[0] - x[0])) sec = sec.slice(0, s - from) + t + sec.slice(e - from);
const give = [...offers.keys()].sort(), want = [...asks.keys()].sort();
const head = `// ${path.basename(out)}: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").\n// \`g\` is the rest of the game, by name. What this part asks of it:\n//   ${wrap(want.join(', '))}\n// and what it gives back:\n//   ${wrap(give.join(', '))}\n'use strict';\nwindow.${glob} = function (g) {\n`;
function wrap(s) { const o = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).length > 112) { o.push(l); l = w; } else l = l ? `${l} ${w}` : w; } o.push(l); return o.join('\n//   '); }
fs.writeFileSync(out, `${head}${sec.replace(/\n*$/, '\n')}  return { ${give.join(', ')} };\n};\n`);
const getters = want.map(n => `get ${n}() { return ${n}; }${asks.get(n) === 'let' ? `, set ${n}(v) { ${n} = v; }` : ''}`).join(', ');
const first = text.slice(from, to).split('\n')[0];
const line = `${/^\s*\/\/ -{4,}/.test(first) ? `${first.replace(/\s*$/, '')}: ${path.relative(path.dirname(file), out)} (tools/cut.js)\n` : ''}${kept.map(k => text.slice(k[0], k[1])).join('')}  const { ${give.join(', ')} } = ${glob}({ ${getters} });\n${after.map(k => text.slice(k[0], k[1])).join('')}${/\n\s*\n$/.test(text.slice(from, to)) ? '\n' : ''}`;
fs.writeFileSync(file, text.slice(0, from) + line + text.slice(to));
console.log(`wrote ${out} (${sec.split('\n').length} lines, ${edits.length} names of the game's now g.name) and one line in ${file}`);
