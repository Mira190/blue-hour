// Is another STILL_SEED another street? tools/still_page.js deals the page's dice, and the traffic and the crowd draw from a
// deal of their own (actors.js reseed): a seed that reached the first alone made twelve plays of a sweep one play (L65).
// Its page half is run here as written, with a page's few names stood in for, so no browser and no library is needed.
//   node tools/still_seed_unit.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, 'still_page.js'), 'utf8');
const a = src.indexOf('function stillTime(SEED) {'), b = src.indexOf('\n}\n', a);
if (a < 0 || b < 0) { console.log('FAIL still_seed: tools/still_page.js has no stillTime(SEED) to read'); process.exit(1); }
const street = seed => {
  const M = Object.create(Math), w = { requestAnimationFrame: () => 0 };
  vm.runInNewContext(`${src.slice(a, b + 2)}\nstillTime(${seed});`, { window: w, performance: {}, Math: M, Date, setInterval: () => 0, Object });
  let dealt = null;
  w.OEActors = { reseed: v => { dealt = v; } };
  return { dice: [M.random(), M.random(), M.random()].join(), dealt };
};
const bad = [], seen = new Map(), one = street(1);
if (one.dealt !== null) bad.push(`seed 1 deals the traffic and the crowd again (${one.dealt}): it is their deal as the page has it`);
for (let s = 2; s <= 40; s++) {
  const r = street(s);
  if (r.dealt == null) { bad.push(`seed ${s} does not reach the traffic's and the crowd's own deal`); break; }
  if (r.dice === one.dice) bad.push(`seed ${s} has the page's dice of seed 1`);
  if (seen.has(r.dealt)) bad.push(`seeds ${seen.get(r.dealt)} and ${s} deal the traffic and the crowd alike`);
  seen.set(r.dealt, s);
  if (street(s).dice !== r.dice || street(s).dealt !== r.dealt) bad.push(`seed ${s} is not the same twice`);
}
for (const l of bad) console.log(`FAIL still_seed: ${l}`);
if (!bad.length) console.log('ok   still_seed: 40 seeds, each with dice and a street of its own, and the same twice');
process.exit(bad.length ? 1 : 0);
