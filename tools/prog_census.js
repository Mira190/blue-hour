// The shader programs a page holds, counted and told apart (the first minute's work, December 2026). Every lost WebGL
// context the players' iPhones reported (docs/PLAYERS.md, telemetry "gl_lost": progs, progs_10s, progs_new) came after a
// burst of new programs, 231 to 304 of them held: on iOS each one is a Metal library and pipeline in the GPU process,
// memory that tools/mem_check.js (textures and buffers) does not count, and about 150 ms of the load to compile.
//   xvfb-run -a node tools/prog_census.js [phone|desktop] [seconds after the late parts=20]
// Opens the story's page as a phone (390x844 touch, low tier) or a desktop (1440x900, high), passes the title to the
// story, waits for the late parts (people, cars, trees, pictures, helicopter), lets the story run, then lists:
// the programs by name (the material's), the names with more than one program and what tells their keys apart (the
// parts of three.js's cache key that differ), and the programs not used by anything drawn now (usedTimes 0).
// JSON=file writes the census. MAX_PROGS=n fails past n programs.
const { chromium } = require('playwright');
const fs = require('fs');
const [kind = 'phone', secsArg = '20'] = process.argv.slice(2);
const phone = kind === 'phone';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  // (each program's source as it was given: three.js lets go of its shaders once it is linked)
  await ctx.addInitScript(() => {
    const shSrc = new WeakMap(); window.__progSrc = new WeakMap();
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      const P = C.prototype, ss = P.shaderSource, at = P.attachShader;
      P.shaderSource = function (sh, text) { shSrc.set(sh, text); return ss.call(this, sh, text); };
      P.attachShader = function (pr, sh) { window.__progSrc.set(pr, ((window.__progSrc.get(pr) || '') + '\n//\n' + (shSrc.get(sh) || ''))); return at.call(this, pr, sh); };
    }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const atTitle = await p.evaluate(() => window.__game.renderer.info.programs.length);
  await p.evaluate(() => { const g = window.__game; if (g.titleScreen) g.titleScreen('story'); const b = document.querySelector('#gt-story-go') || document.querySelector('#gt-play'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const w = document.querySelector('#gt-who-go'); if (w && !w.hidden) w.click(); });
  await p.evaluate(async () => { const g = window.__game; if (g.npcsReady) await g.npcsReady(); if (g.lateReady) await g.lateReady(); });
  await p.waitForTimeout(+secsArg * 1000);
  const r = await p.evaluate(() => {
    const progs = window.__game.renderer.info.programs;
    // the source each was compiled from (its shaders stay attached while it lives): two programs of one text are one shader
    // compiled twice, a cache key that tells apart what the shader does not (hero.js keyed by name, before December 2026)
    const src = q => ((window.__progSrc && window.__progSrc.get(q.program)) || '').replace(/^#define SHADER_NAME .*$/mg, ''); // (three.js writes the material's name into its text)
    return progs.map(q => ({ name: q.name || '?', key: q.cacheKey || '', used: q.usedTimes, src: src(q) }));
  });
  const by = new Map();
  for (const q of r) { if (!by.has(q.name)) by.set(q.name, []); by.get(q.name).push(q); }
  const texts = new Map();
  for (const q of r) if (q.src) texts.set(q.src, (texts.get(q.src) || []).concat([q]));
  const twice = [...texts.values()].filter(v => v.length > 1);
  const dup = twice.reduce((a, v) => a + v.length - 1, 0);
  console.log(`programs, ${kind}: ${atTitle} at the title, ${r.length} after the late parts and ${secsArg} s of the story; ${by.size} names; ${r.filter(q => !q.used).length} used by nothing drawn now`);
  const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length);
  console.log(`  ${dup} programs compiled from a text another program has (${twice.length} texts)${twice.length ? ': ' + twice.slice(0, 8).map(v => `${v.length}x ${v.map(q => q.name).slice(0, 3).join('/')}`).join(', ') : ''}`);
  for (const q of r) delete q.src;
  for (const [name, qs] of rows.slice(0, +(process.env.TOP || 40))) {
    let diff = '';
    if (qs.length > 1) {
      const parts = qs.map(q => q.key.split(','));
      const n = Array.from(parts.map(x => x.length)).reduce((m, v) => Math.max(m, v), -Infinity), d = [];
      for (let i = 0; i < n; i++) { const vals = new Set(parts.map(x => x[i])); if (vals.size > 1) d.push(`#${i}: ${[...vals].map(v => String(v).slice(0, 40)).join(' / ')}`); }
      diff = d.slice(0, 4).join('; ');
    }
    console.log(`  ${String(qs.length).padStart(3)}  ${name.slice(0, 40).padEnd(40)} ${diff.slice(0, 260)}`);
  }
  if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify({ kind, atTitle, programs: r }, null, 1));
  if (errors.length) console.log(`page errors: ${errors.slice(0, 3).join(' | ')}`);
  await b.close();
  if (process.env.MAX_DUP && dup > +process.env.MAX_DUP) { console.log(`FAIL: ${dup} programs of a text compiled before, over ${process.env.MAX_DUP}`); process.exit(1); }
  if (process.env.MAX_PROGS && r.length > +process.env.MAX_PROGS) { console.log(`FAIL: ${r.length} programs over ${process.env.MAX_PROGS}`); process.exit(1); }
})().catch(e => { console.error(e); process.exit(2); });
