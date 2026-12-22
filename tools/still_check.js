// The street without its pictures is one street (tools/still_page.js): two pages of one SEED, the second drawing more
// frames between its steps, stand to the last bit alike after every step, and the cars and the crowd have moved.
//   python3 -m http.server 8800 --directory web &
//   node -r ./tools/still_page.js tools/still_check.js [steps]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play'), { pinClock } = require('./pin_clock');
const PORT = process.env.PORT || 8800, STEPS = +(process.argv[2] || 12);
process.env.GAME_TIME = process.env.GAME_TIME || '17:57';

async function street(frames) {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 640, height: 400 } }), errors = [], at = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* no storage */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${PORT}/?walk=1`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 200000, polling: 100 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  for (let i = 0; i < STEPS; i++) {
    at.push(await p.evaluate(() => {
      const g = window.__game, sum = (A, f) => { let q = 0; for (const c of A) for (const x of f(c)) q = (q * 31 + Math.round((x || 0) * 1000)) | 0; return q; };
      g.advance(1);
      return { cars: sum(g.cars.C, c => [c.x, c.y, c.v]), crowd: sum(g.crowd.P, c => [c.x, c.y]) };
    }));
    await p.evaluate(n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), frames);
  }
  await b.close();
  return { at, errors };
}

(async () => {
  const [a, b] = await Promise.all([street(0), street(3)]), bad = [...a.errors, ...b.errors].slice(0, 3).map(e => `a page error: ${e}`);
  for (const k of ['cars', 'crowd']) {
    const i = a.at.findIndex((x, i) => x[k] !== b.at[i][k]);
    if (i >= 0) bad.push(`the ${k} of two streets of one seed part at second ${i + 1}`);
    if (new Set(a.at.map(x => x[k])).size < 2) bad.push(`the ${k} stand still`);
  }
  if (bad.length) { console.log('FAIL still_check: ' + bad.join('; ')); process.exit(1); }
  console.log(`ok   still_check: two streets of one seed are one for ${STEPS} s, however many frames are drawn between`);
})().catch(e => { console.log('FAIL still_check: ' + String(e).slice(0, 300)); process.exit(1); });
