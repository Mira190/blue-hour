// Textures dropped without dispose (issue 316): a phone's page to its title, the garbage collected, and three.js's count of
// the textures it has sent (renderer.info.memory.textures, which only dispose() takes down) against the three.js textures
// still alive that hold one. A texture let go of without dispose() is gone from the page and still counted, and WebGL holds
// its picture until the collector happens to take its handle: 0.3 to 1.3 MB at a phone's title, varying from play to play.
// Each texture is named by where the page made it (tools/gl_mem.js own) and by its size when first sent; those WebGL holds
// that no live texture names are listed with their makers.
//   xvfb-run -a node tools/tex_drop.js        (the page served on PORT, 8800; DROP_MAX=n: exit 1 above n, tools/check.sh mem)
const { chromium } = require('playwright');
const GM = require('./gl_mem');
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--js-flags=--expose-gc'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' });
  await ctx.addInitScript(() => { try { localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } });
  await ctx.addInitScript(GM.hook);
  await ctx.addInitScript(GM.own);
  // (each WebGL texture's maker, recorded when three.js first gives a texture its WebGL texture: renderer.properties)
  await ctx.addInitScript(() => {
    window.__glOwner = new WeakMap();
    const seek = () => {
      const g = window.__game, R = g && g.renderer;
      if (!R || !R.properties) { setTimeout(seek, 50); return; }
      const get = R.properties.get;
      R.properties.get = function (o) {
        const r = get.call(this, o);
        if (o && o.isTexture && r && r.__webglTexture && !window.__glOwner.has(r.__webglTexture)) window.__glOwner.set(r.__webglTexture, `${o.constructor.name}${o.name ? ` "${o.name}"` : ''} ${o.__at || '?'}`);
        return r;
      };
    };
    seek();
  });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && window.__game; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(3000 + 1000 * +(process.env.STAY || 0)); // (STAY=s: that long on the title first, its orbit, its crowd and its signs running)
  // (PLAY=s: and then into the story by taps, a screen at a time, as tools/play_minute.js goes, and that long in it: the
  // story's frames make and let go of what the title does not)
  if (+process.env.PLAY) {
    for (let k = 0; k < 14; k++) {
      const at = await p.evaluate(() => { const t = document.getElementById('g-title'), g = window.__game, ph = g && g.story && g.story.state.phase; return !t || t.hidden || (ph && ph !== 'idle' && ph !== 'dressed') ? 'in' : t.dataset.screen || 'menu'; });
      if (at === 'in') break;
      const vis = q => p.evaluate(q => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); return !!e && !e.hidden && r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; }, q);
      const sel = at === 'press' ? '#gt-press-go' : at === 'who' ? '#gt-who [data-c="W"]' : at === 'story' ? ((await vis('#gt-play')) ? '#gt-play' : '#gt-continue') : (await vis('#gt-story-go')) ? '#gt-story-go' : '#gt-play';
      await p.tap(sel, { timeout: 60000 }).catch(() => {});
      if (at === 'who') { await p.waitForTimeout(500); await p.tap('#gt-who-go', { timeout: 60000 }).catch(() => {}); }
      await p.waitForTimeout(1500);
    }
    await p.waitForTimeout(1000 * +process.env.PLAY);
  }
  const r = await p.evaluate(async () => {
    for (let i = 0; i < 3; i++) { if (window.gc) window.gc(); await new Promise(res => setTimeout(res, 300)); }
    const R = window.__game.renderer, live = new Set();
    for (const w of window.__texAll) { const t = w.deref(); if (!t) continue; const q = R.properties.get(t); if (q && q.__webglTexture) live.add(q.__webglTexture); }
    const counted = R.info.memory.textures, M = window.__mem.tex;
    const orphans = [];
    for (const [x, e] of M) if (!live.has(x)) orphans.push({ bytes: e.bytes, label: e.label, maker: window.__glOwner.get(x) || '(not three.js\'s, or made before the hook)' });
    orphans.sort((a, c) => c.bytes - a.bytes);
    // (and the live ones no material in the scene wears, maps or uniforms, its own and its program's: what holds them is not
    // the scene: a cache, a variant kept, a picture made ahead)
    const worn = new Set(); let root = window.__game.world; while (root.parent) root = root.parent;
    const add = v => { if (!v) return; if (Array.isArray(v)) { for (const x of v) add(x); return; } if (v.isTexture) worn.add(v); };
    root.traverse(o => { for (const m of [].concat(o.material || [])) { if (!m) continue; for (const v of Object.values(m)) add(v); for (const u of Object.values(m.uniforms || {})) add(u && u.value); const q = R.properties.get(m); for (const u of Object.values((q && q.uniforms) || {})) add(u && u.value); } });
    if (root.background && root.background.isTexture) worn.add(root.background); if (root.environment) worn.add(root.environment);
    const unworn = [];
    for (const w of window.__texAll) { const t = w.deref(); if (!t || worn.has(t) || t.isRenderTargetTexture) continue; const q = R.properties.get(t); if (!q || !q.__webglTexture) continue; const e = M.get(q.__webglTexture); unworn.push({ bytes: e ? e.bytes : 0, label: e ? e.label : '', maker: `${t.constructor.name}${t.name ? ` "${t.name}"` : ''} ${t.__at || '?'}` }); }
    unworn.sort((a, c) => c.bytes - a.bytes);
    return { unworn: unworn.slice(0, 30), unwornN: unworn.length, unwornMB: unworn.reduce((s, o) => s + o.bytes, 0) / 1048576, counted, live: live.size, held: M.size, orphans: orphans.slice(0, 40), orphanN: orphans.length, orphanMB: orphans.reduce((s, o) => s + o.bytes, 0) / 1048576 };
  });
  const dropped = r.counted - r.live;
  console.log(`live textures no material in the scene wears: ${r.unwornN}, ${r.unwornMB.toFixed(2)} MB`);
  const um = new Map(); for (const o of r.unworn) { const q = um.get(o.maker) || { n: 0, bytes: 0, labels: new Set() }; q.n++; q.bytes += o.bytes; q.labels.add(o.label); um.set(o.maker, q); }
  for (const [k, q] of [...um].sort((a, c) => c[1].bytes - a[1].bytes).slice(0, 15)) console.log(`  ${q.n} unworn, ${(q.bytes / 1048576).toFixed(2)} MB: ${k} [${[...q.labels].slice(0, 2).join('; ')}]`);
  console.log(`three.js counts ${r.counted} textures sent; ${r.live} live textures hold one; WebGL holds ${r.held}`);
  const byMaker = new Map();
  for (const o of r.orphans) { const k = o.maker; const q = byMaker.get(k) || { n: 0, bytes: 0, labels: new Set() }; q.n++; q.bytes += o.bytes; q.labels.add(o.label); byMaker.set(k, q); }
  for (const [k, q] of [...byMaker].sort((a, c) => c[1].bytes - a[1].bytes)) console.log(`  ${q.n} held for no live texture, ${(q.bytes / 1048576).toFixed(2)} MB: ${k} [${[...q.labels].slice(0, 3).join('; ')}]`);
  const max = process.env.DROP_MAX != null ? +process.env.DROP_MAX : null;
  const bad = max != null && dropped > max;
  console.log(`${bad ? 'FAIL' : 'ok  '} tex_drop: ${dropped} textures let go of without dispose at a phone's ${+process.env.PLAY ? `story, ${process.env.PLAY} s in` : 'title'}, WebGL holding ${r.orphanN} that no live texture names (${r.orphanMB.toFixed(2)} MB)${max != null ? ` (DROP_MAX ${max})` : ''}`);
  await b.close();
  process.exitCode = bad ? 1 : 0;
})().catch(e => { console.log('FAIL tex_drop:', String(e).slice(0, 300)); process.exit(1); });
