// One way to play a page from a seed, for a harness whose case must replay the same each time: Math.random seeded from
// the page's start (the LCG every seeded harness used, written here once: bus_turn, ride_check, ride_pass, stray_clear, …),
// and window.__reseed(n) to draw from a number again mid-play, both the page's Math.random and the traffic's and the
// crowd's own draws (actors.js reseed). A play so seeded traces the same twice (box_lanes, stray_clear: December 2026).
//   const { seedPage, reseed } = require('./seed_page');
//   await seedPage(page, +(process.env.SEED || 1));   // before page.goto
//   await stillFrames(page);                           // after startPlay
//   await reseed(page, n);                             // in a play, from n (in the page: window.__reseed(n))
async function seedPage(p, seed = 1) {
  await p.addInitScript(s => {
    let x = (s >>> 0) || 1;
    Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    window.__seed0 = s;
    window.__reseed = n => { x = (n >>> 0) || 1; if (window.OEActors && window.OEActors.reseed) window.OEActors.reseed(n * 7 + 3); }; // (as stray_clear drew it first)
  }, seed >>> 0);
}
// the page's own frames stopped, after its start: the world moves only as the harness steps it, whatever the machine's pace
// (what the load ran in real time is washed out by a reseed at each case's start: stray_clear, box_lanes)
async function stillFrames(p) { await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); }
async function reseed(p, n) { await p.evaluate(n => { if (window.__reseed) window.__reseed(n); }, n >>> 0); }
// (a loop playing a seeded check over seeds reads its closing 'ok' line, never the absence of a FAIL one: a check that
// throws prints neither, and 30 of box_lanes' seeds were read as passes so)
module.exports = { seedPage, reseed, stillFrames };
