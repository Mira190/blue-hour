// Whether anything made after Play compiles a program of its own when it first shows (docs/PERFORMANCE.md "Compiled before
// Play"). The things the game makes once the story is under way (the Stop's air, the things of 1964, the regulars' kits: the
// pigeons, the busker's amp) each keep a spare, made behind the title and compiled there (stopfx.js, past.js, locals.js warm;
// game.js lateWarm), so that their programs are made before Play and found made when they come. A thing with no spare was
// linked in the frame it first showed: the pigeons, 2.7 s on a runner, 43 s after Play (mem's frame_gl, twice in a day,
// December 2026), and a check that waits for them to come by is a check of the clock.
// So this asks each of them for a sample made as it makes its own (lateSamples), once the title's warm-up is done and Play
// pressed, and compiles it as the game compiles what comes late (game.js compileFor, through lateCompile): three.js makes
// its programs there and then, and any program it makes is one the title did not, which fails.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/first_use.js            (a desktop, high, and a phone, low; TIERS=high or low for one)
// A system that makes things after Play adds its sample to game.js lateSamples (and its spare to the title's lateWarm).
const { chromium } = require('playwright');
const TIERS = (process.env.TIERS || 'high,low').split(','), PORT = process.env.PORT || 8800;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  let fail = 0;
  for (const tier of TIERS) {
    const phone = tier === 'low', T = phone ? 'phone' : 'desktop';
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, tier);
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${PORT}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && window.__game && window.__game.lateWarm; }, null, { timeout: 1200000, polling: 500 });
    // the title's warm-up of what comes late: begun a second after the title, once the hero level round the start is in, and
    // given the time a player gives the title (SETTLE s, 30): its programs are asked for at once (game.js spareWarm), its
    // pictures go up behind the title's own, which may take minutes here and are not what this asks about
    const t0 = Date.now();
    await p.waitForFunction(() => { const s = window.__game.lateState(); return ['stopfx', 'locals', 'past'].every(k => s[k]); }, null, { timeout: 600000, polling: 250 });
    const begun = (Date.now() - t0) / 1000;
    await p.waitForTimeout(+(process.env.SETTLE || 30) * 1000);
    console.log(`${T}: the title's warm-up of what comes late begun ${begun.toFixed(0)} s after the title; Play pressed ${((Date.now() - t0) / 1000).toFixed(0)} s after it (${JSON.stringify(await p.evaluate(() => window.__game.lateState()))})`);
    await p.evaluate(() => document.getElementById('gt-play').click());
    await p.waitForFunction(() => { const s = window.__game.story.state; return s.phase !== 'idle' && s.phase !== 'dressed'; }, null, { timeout: 600000, polling: 250 });
    const out = await p.evaluate(async () => {
      const g = window.__game, R = g.renderer, L = g.lateSamples(), res = {};
      for (const [k, f] of Object.entries(L)) {
        if (!f) { res[k] = 'none'; continue; }
        const o = await f();
        if (!o) { res[k] = 'no kit'; continue; }
        g.world.add(o);
        const n0 = R.info.programs.length;
        const done = g.lateCompile(o); // (three.js makes the programs in this call; the promise waits on the GPU)
        res[k] = R.info.programs.slice(n0).map(q => q.name || '?');
        await Promise.resolve(done).catch(() => {});
        g.world.remove(o);
      }
      return res;
    });
    for (const [k, v] of Object.entries(out)) {
      if (!Array.isArray(v)) { console.log(`note ${T} ${k}: ${v}`); continue; }
      if (v.length) { fail++; console.log(`FAIL ${T} ${k}: made after Play, it compiled ${v.length} program${v.length > 1 ? 's' : ''} the title did not (${v.join(', ')}): a spare in its warm (lateWarm)`); }
      else console.log(`ok   ${T} ${k}: made after Play, every program it draws with made before`);
    }
    if (errors.length) { fail++; console.log(`FAIL ${T}: page errors: ${errors.slice(0, 2).join(' | ')}`); }
    await ctx.close();
  }
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
