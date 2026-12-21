// Every storage key the page reads or writes is its own (bh-*, and the walk's pastimes' bh.*): none of the project it was
// split from (issue 116). It reads the source alone, and was a step of the launch check until 21 December 2026, so a key
// named wrongly was heard from a runner after a page had been opened; twelve of the failure ledger's shards were this line.
//   node tools/storage_keys_check.js        static `storage`; counterexample static.storage
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), WEB = path.join(ROOT, 'web');
const bad = []; let keys = 0;
(function scan(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['vendor', 'data', 'assets'].includes(e.name)) scan(f); continue; }
    if (!/\.(m?js|html)$/.test(e.name)) continue;
    const text = fs.readFileSync(f, 'utf8'), at = m => `${path.relative(ROOT, f)}:${text.slice(0, m.index).split('\n').length}`;
    // every key given to the storage as a literal, and every constant the files name a key by
    for (const m of text.matchAll(/(?:local|session)Storage\.(?:get|set|remove)Item\(\s*(['"`])([^'"`$]*)/g)) { keys++; if (!/^bh[-.]/.test(m[2])) bad.push(`${at(m)}: ${m[2]}`); }
    for (const m of text.matchAll(/\b(?:[A-Z_]*KEY|KEEP|WORDS|ALIVE|CLOSED)\b\s*=\s*(?:\(?\w*\)?\s*=>\s*)?(['"`])(oe3d-|oe-)/g)) bad.push(`${at(m)}: ${m[0].slice(0, 40)}`);
  }
})(WEB);
for (const b of bad) console.log(`FAIL storage ${b}: a storage key in web/ is the page's own, bh-* or bh.*`);
if (!keys) console.log('FAIL storage no key was read in web/: the pattern no longer fits how the page keeps things');
if (!bad.length && keys) console.log(`ok   storage: ${keys} keys given to the storage by name, each the page's own`);
process.exit(bad.length || !keys ? 1 : 0);
