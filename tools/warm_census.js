// What the load's shader warm-up compiles, and when each program is first drawn (the first minute's work, December 2026).
// The warm-up between the game built and its first frame was 8 to 10 s of a phone's way to its title (tools/title_path.js):
// this lists every program linked before the first frame, and whether the title drew it, whether the opening and the first
// beat (the AFTER seconds after Play, 60) drew it, or nothing drew it in that time: those are what the warm-up could leave
// for behind the title. And the programs of one material name, which link once for each set of defines.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/warm_census.js [phone|desktop] [out.json]
const { chromium } = require('playwright');
const fs = require('fs');
const [kind = 'phone', out = ''] = process.argv.slice(2);
const phone = kind === 'phone', AFTER = +(process.env.AFTER || 60) * 1000, TITLE_S = +(process.env.TITLE_S || 15) * 1000;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, phone ? 'low' : 'high');
  await ctx.addInitScript(() => {
    // every program linked (its time and the link's own time on the main thread) and each one's first draw
    const L = window.__link = new Map(), U = window.__use = new Map();
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      const P = C.prototype, link = P.linkProgram, use = P.useProgram;
      P.linkProgram = function (pr) { const t = performance.now(); try { return link.call(this, pr); } finally { if (!L.has(pr)) L.set(pr, { at: t, ms: performance.now() - t }); } };
      P.useProgram = function (pr) { if (pr && !U.has(pr)) U.set(pr, performance.now()); return use.call(this, pr); };
    }
  });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && window.__game; }, null, { timeout: 1200000, polling: 250 });
  const titleAt = await p.evaluate(() => performance.now());
  await p.waitForTimeout(TITLE_S);
  const playAt = await p.evaluate(() => { document.getElementById('gt-play').click(); return performance.now(); });
  await p.waitForTimeout(AFTER);
  const r = await p.evaluate(([titleAt, playAt]) => {
    const g = window.__game, R = g.renderer, mk = k => { const m = performance.getEntriesByName(`oe:${k}`, 'mark')[0]; return m ? m.startTime : null; };
    const M = { built: mk('built'), frame: mk('frame'), title: titleAt, play: playAt };
    const rows = [];
    for (const q of R.info.programs) {
      const l = window.__link.get(q.program), u = window.__use.get(q.program);
      rows.push({ name: q.name || '?', key: (q.cacheKey || '').slice(0, 400), linkAt: l ? l.at : null, linkMs: l ? l.ms : null, useAt: u == null ? null : u });
    }
    // and those linked and let go (no longer in three.js's list) are not counted: what the load keeps is what it made for
    return { M, rows, n: window.__link.size };
  }, [titleAt, playAt]);
  await b.close();
  const { M, rows } = r, s = x => (x / 1000).toFixed(1);
  const pre = rows.filter(q => q.linkAt != null && q.linkAt < M.frame);
  const inWarm = pre.filter(q => q.linkAt >= M.built);
  const byTitle = pre.filter(q => q.useAt != null && q.useAt < M.play), byPlay = pre.filter(q => q.useAt != null && q.useAt >= M.play), never = pre.filter(q => q.useAt == null);
  console.log(`${kind}: built ${s(M.built)} s, first frame ${s(M.frame)}, title ${s(M.title)}, Play ${s(M.play)}; ${rows.length} programs held, ${r.n} linked in all`);
  console.log(`  linked before the first frame: ${pre.length} (${inWarm.length} in the warm-up after the build), of them drawn by the title ${byTitle.length}, first drawn after Play ${byPlay.length}, not drawn in ${AFTER / 1000} s after Play ${never.length}`);
  const sum = l => l.reduce((a, q) => a + (q.linkMs || 0), 0);
  console.log(`  their links' time on the main thread: drawn by the title ${s(sum(byTitle))} s, after Play ${s(sum(byPlay))} s, not drawn ${s(sum(never))} s`);
  const names = l => { const c = {}; for (const q of l) c[q.name] = (c[q.name] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}${v > 1 ? ` x${v}` : ''}`).join(', '); };
  console.log(`  not drawn: ${names(never)}`);
  console.log(`  first drawn after Play: ${names(byPlay)}`);
  // one name, several programs: the defines that tell them apart
  const by = {}; for (const q of pre) (by[q.name] = by[q.name] || []).push(q);
  console.log('  names with more than one program before the first frame:');
  for (const [n, l] of Object.entries(by).filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 12)) {
    const parts = l.map(q => q.key.split(',')); const diff = new Set();
    for (let i = 0; i < parts.reduce((m, x) => Math.max(m, x.length), 0); i++) { const v = new Set(parts.map(x => x[i])); if (v.size > 1) diff.add(i); }
    console.log(`    ${n} x${l.length}: key parts that differ at ${[...diff].slice(0, 8).join(', ')}${l.some(q => q.useAt == null) ? ` (${l.filter(q => q.useAt == null).length} not drawn)` : ''}`);
  }
  if (out) fs.writeFileSync(out, JSON.stringify(r, null, 1));
})().catch(e => { console.error(e); process.exit(2); });
