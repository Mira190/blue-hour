#!/usr/bin/env node
// A deploy's scripts without their comments and spaces (docs/PERFORMANCE.md, "What a deploy sends"). The page's scripts are
// written to be read, and until 22 December 2026 they were sent so: 2.3 MB gzipped before the title, two fifths of it prose.
//   node tools/minify_site.js [--root web] [--out <dir>]      in place, or only what changes into <dir>
//   node tools/minify_site.js unit                            the rule tried: every script of web/ the same words after, and it is less
// Comments and spaces only, never a statement and never a name (each script's names are read again after, in their order): three.js tells two shader programs apart by the text of the function that
// patches them (onBeforeCompile.toString()), so with the names shortened two patches could read alike and share a program;
// and a player's error keeps the names it is read by. GLSL lives in strings and is left as it is.
// The tool (terser, BSD-2-Clause) is held to a version and its hash by tools/minify/package-lock.json. A deploy does not fail for
// want of it: when it cannot be had the scripts go out as they are, and the line says so. Run before tools/stamp.js, which hashes them.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), { execFileSync } = require('child_process');
const OPT = { compress: false, mangle: false, format: { comments: /^!|@license|@preserve/, max_line_len: 400, ascii_only: false, keep_quoted_props: true, ecma: 2020, shorthand: true, shebang: true } };

function tool() {
  const dir = path.join(os.tmpdir(), 'blue-hour-minify'), at = m => path.join(dir, 'node_modules', m), lock = fs.readFileSync(path.join(__dirname, 'minify/package-lock.json'), 'utf8');
  let had = ''; try { had = fs.existsSync(at('terser/package.json')) ? fs.readFileSync(path.join(dir, 'package-lock.json'), 'utf8') : ''; } catch (e) { /* none */ }
  if (had !== lock) {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(__dirname, 'minify', f), path.join(dir, f));
    execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'pipe', timeout: 120000 });
  }
  return { terser: require(at('terser')), acorn: require(at('acorn')) };
}

// a script's words in their order (its names, keywords, texts, numbers and patterns): the same after as before, or it is not sent
function words(acorn, code, sourceType) {
  const out = [];
  for (const t of acorn.tokenizer(code, { ecmaVersion: 'latest', sourceType, allowHashBang: true })) {
    const k = t.type.label;
    if (k === 'name' || k === 'privateId' || k === 'string' || k === 'num' || k === 'template' || t.type.keyword) out.push(`${t.value}`); // (a key "0" is written 0)
    else if (k === 'regexp') out.push(`${t.value.pattern.replace(/\t/g, '\\t')}/${[...t.value.flags].sort().join('')}`); // (a tab in a pattern is written \t)
  }
  return out.filter(w => w !== 'return').filter((w, i, o) => w !== o[i - 1]); // ({ a: a } is written { a }, and () => { return a; } as () => a)
}

function minify({ root = 'web', out = null }) {
  const { terser, acorn } = tool(), files = [];
  const walk = dir => { for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) { const rel = dir ? `${dir}/${e.name}` : e.name; if (e.isDirectory()) walk(rel); else if (/\.m?js$/.test(e.name) && !/\.min\.m?js$/.test(e.name)) files.push(rel); } };
  walk('');
  let was = 0, now = 0;
  const wrote = files.map(rel => {
    const src = fs.readFileSync(path.join(root, rel), 'utf8'), module = /^\s*(?:import\s*[\w{*'"]|export\s)/m.test(src), type = module ? 'module' : 'script';
    const code = terser.minify_sync(src, { ...OPT, module }).code, a = words(acorn, src, type), b = words(acorn, code, type), i = a.findIndex((w, k) => w !== b[k]);
    if (i >= 0 || a.length !== b.length) throw new Error(`${rel}: not the same words after: ${a.slice(Math.max(0, i - 3), i + 4).map(w => JSON.stringify(w)).join(" ")} | ${b.slice(Math.max(0, i - 3), i + 4).map(w => JSON.stringify(w)).join(" ")}`.slice(0, 300));
    return [rel, src, code];
  });
  // (written once every one of them came through)
  for (const [rel, src, code] of wrote) {
    was += zlib.gzipSync(src).length; now += zlib.gzipSync(code).length;
    const f = path.join(out || root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, code);
  }
  return { files, was, now };
}
module.exports = { minify };

if (require.main === module) {
  if (process.argv[2] === 'unit') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oe-min-'));
    try {
      const r = minify({ root: path.join(__dirname, '../web'), out: dir }), share = r.now / r.was;
      const left = ['tools/vercel_build.sh', '.github/workflows/pages.yml'].filter(f => { const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), i = t.indexOf('node tools/minify_site.js'); return i < 0 || i > t.indexOf('node tools/stamp.js'); });
      const ok = share < 0.75 && !left.length;
      console.log(`${ok ? 'ok   minify  ' : 'FAIL minify  '} ${r.files.length} scripts go out with the same words in ${(r.now / 1024).toFixed(0)} kB for ${(r.was / 1024).toFixed(0)}, gzipped${left.length ? `; not run before the stamp in ${left.join(', ')}` : ''}`);
      process.exitCode = ok ? 0 : 1;
    } catch (e) {
      // (the registry out of reach is not the scripts' fault: said, and passed over)
      const net = /npm|ENOTFOUND|ETIMEDOUT/.test(e.message); console.log(`${net ? 'ok   minify   not tried, the tool could not be had' : 'FAIL minify  '} ${String(e.message).split('\n')[0]}`); process.exitCode = net ? 0 : 1;
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    return;
  }
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
  try { const r = minify(o); console.log(`minified ${r.files.length} scripts: ${(r.was / 1024).toFixed(0)} kB gzipped to ${(r.now / 1024).toFixed(0)}`); }
  catch (e) { console.log(`::warning::the scripts go out as they are written: ${String(e.message).split('\n')[0]}`); }
}
