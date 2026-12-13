// The collision world's overlap() against the reference it replaced (web/game/collision.js overlapRef: every wall of every box
// asked), query by query, while the walk is played on a phone at the Scramble: the crowd's rooms and walls, the player's, the
// traffic's. overlap() passes a box over by its outline and asks its band once (December 2026, tools/play_minute.js); a person's
// path is the same only if every answer is, so the check fails on the first query the two answer differently.
//   xvfb-run -a node tools/overlap_same.js            (PORT=n: a server there, as tools/check.sh starts; SECONDS of play, 60)
'use strict';
const { chromium } = require('playwright');
const SECONDS = +(process.env.SECONDS || 60);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ }
    // every collision world made from here on answers each overlap() both ways, and counts where they differ
    const S = window.__ovl = { n: 0, bad: 0, first: null, worlds: 0 };
    let C;
    Object.defineProperty(window, 'OECollision', { configurable: true, get: () => C, set: v => {
      C = v;
      const create = v.create;
      v.create = function (...a) {
        const api = create.apply(this, a), own = api.overlap;
        if (!api.overlapRef) return api;
        S.worlds++;
        api.overlap = function (x, y, r, zlo, zhi, skip) {
          const got = own(x, y, r, zlo, zhi, skip), ref = api.overlapRef(x, y, r, zlo, zhi, skip);
          S.n++;
          if (got !== ref) { S.bad++; if (!S.first) S.first = { x, y, r, zlo, zhi, got, ref, skip: !!skip }; }
          return got;
        };
        return api;
      };
    } });
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => window.__game && window.__game.crowd && window.__game.crowd.active > 50, null, { timeout: 1200000, polling: 1000 });
  const t0 = await p.evaluate(() => window.__game.crowd.t || 0);
  await p.waitForFunction(([t0, s]) => (window.__game.crowd.t || 0) - t0 >= s, [t0, SECONDS], { timeout: 1500000, polling: 2000 }).catch(() => {});
  const r = await p.evaluate(() => Object.assign({ t: window.__game.crowd.t, active: window.__game.crowd.active }, window.__ovl));
  await b.close();
  if (errors.length) console.log(`page errors: ${errors.slice(0, 3).join(' | ')}`);
  if (!r.worlds || r.n < 1000) { console.log(`FAIL overlap: ${r.n} queries in ${r.worlds} collision worlds, too few to say (the crowd's time ${(r.t - t0).toFixed(0)} s)`); process.exit(1); }
  if (r.bad) { console.log(`FAIL overlap: ${r.bad} of ${r.n} queries answered otherwise than the reference, the first ${JSON.stringify(r.first)}`); process.exit(1); }
  console.log(`ok   overlap: ${r.n} queries of ${r.active} walkers' ${(r.t - t0).toFixed(0)} s at the Scramble, in ${r.worlds} collision worlds, each answered as the reference answers it`);
})().catch(e => { console.log('FAIL overlap:', String(e).slice(0, 300)); process.exit(1); });
