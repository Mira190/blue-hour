// A phone's lost WebGL context restored in place (web/glcare.js, world.js rebuildGPU, buildings.js stream.rebuild): the
// page is not loaded again, what the phone let go of once uploaded (the ground's tiles, the landmarks, the map's cells,
// the tiles' pictures) is made again from what the page still holds, the frames held meanwhile, the next frame drawn,
// the player where they stood; and what the restore took, in time and in GPU memory (tools/gl_mem.js), is printed.
// Played as an iPhone on the low tier on the walk; the loss is WEBGL_lose_context's, given back as a phone's GPU process
// gives it.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/phone_restore.js            (LOSSES=n: lost and given back n times, default 2)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
require('./browser_watch'); // (which functions the page ran, for tools/check_cache.py)
const LOSSES = +(process.env.LOSSES || 2);
(async () => {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } });
  await ctx.addInitScript(require('./gl_mem').hook);
  const p = await ctx.newPage(), port = process.env.PORT || 8800, fails = [], warn = [], errors = [];
  const fail = m => { fails.push(m); console.log('FAIL', m); };
  const ok = m => console.log('ok  ', m);
  p.on('pageerror', e => { errors.push(String(e)); console.log('pageerror:', String(e).slice(0, 240)); });
  p.on('console', m => { const t = m.text(); if (m.type() === 'warning' || m.type() === 'error' || /rebuild|glcare/i.test(t)) { warn.push(t); if (/rebuild|glcare|onRestored/i.test(t)) console.log('console:', t.slice(0, 300)); } });
  let reloaded = false; p.on('framenavigated', f => { if (f === p.mainFrame() && seen) reloaded = true; });
  let seen = false;
  await p.goto(`http://localhost:${port}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.care', null, { timeout: 600000 });
  await startPlay(p);
  await p.waitForTimeout(6000);
  seen = true;
  const info = () => p.evaluate(() => { const g = window.__game, M = window.__mem; return { gpuOnly: !!(g.world && false), at: [g.player.x, g.player.y], care: Object.assign({}, g.care.stats), lost: g.care.lost, mb: M ? +(M.sum / 1048576).toFixed(1) : null, peak: M ? +(M.peak / 1048576).toFixed(1) : null, heap: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, note: !!document.querySelector('.gl-note:not([hidden])') }; });
  const s0 = await info();
  console.log('before', JSON.stringify(s0));
  if (process.env.TOP) console.log('held before:', JSON.stringify(await p.evaluate(k => window.__memReport ? window.__memReport(k) : null, +process.env.TOP)).slice(0, 2500));
  for (let n = 1; n <= LOSSES; n++) {
    const pre = await p.evaluate(() => window.__mem ? +(window.__mem.sum / 1048576).toFixed(1) : null).catch(() => null), preHeap = await p.evaluate(() => performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null).catch(() => null);
    await p.evaluate(() => { try { sessionStorage.removeItem('bh-gl-reload'); } catch (e) { /* storage blocked */ } window.__same = true; const gl = document.getElementById('game-gl').getContext('webgl2'); window.__lc = gl.getExtension('WEBGL_lose_context'); window.__lc.loseContext(); });
    await p.waitForTimeout(800);
    // (the lost context's objects go with it, and nothing deletes them one by one: the count starts again from what the
    // context given back is sent, tools/gl_mem.js)
    await p.evaluate(() => { const M = window.__mem; if (M) { M.tex.clear(); M.buf.clear(); M.rb.clear(); M.sum = 0; M.peak = 0; } });
    const held = await p.evaluate(() => !!window.__game.care.lost);
    const t0 = Date.now(), e0 = errors.length;
    await p.evaluate(() => window.__lc.restoreContext());
    await p.waitForFunction(n => { const g = window.__game; return !g || (g.care.stats.drawn >= n) || g.care.stats.reloads > 0; }, n, { timeout: 240000, polling: 250 }).catch(() => {});
    if (reloaded) { fail(`loss ${n}: the page loaded again instead of restoring in place (${warn.filter(t => /rebuild|onRestored|glcare/.test(t)).slice(-2).join(' / ').slice(0, 300)})`); break; }
    const s1 = await info().catch(() => ({ care: {}, at: s0.at })), same = await p.evaluate(() => !!window.__same).catch(() => false);
    const rebuilt = await p.evaluate(() => { const g = window.__game; return g && g.worldRebuilt ? g.worldRebuilt() : null; }).catch(() => null);
    const ms = Date.now() - t0, errs = errors.slice(e0);
    console.log(`loss ${n}`, JSON.stringify({ held, ms, rebuilt, care: s1.care, mb: s1.mb, peak: s1.peak }));
    if (process.env.TOP) console.log(`held after loss ${n}:`, JSON.stringify(await p.evaluate(k => window.__memReport ? window.__memReport(k) : null, +process.env.TOP).catch(() => null)).slice(0, 2500));
    // (textures whose picture is gone: drawn as nothing once a context comes back)
    const blank = await p.evaluate(() => { const out = []; const seenT = new Set(); window.__game.world.traverse(o => { if (!o.material || !o.visible) return; for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap']) { const t = m[k]; if (!t || seenT.has(t)) continue; seenT.add(t); const im = t.image; const w = im && (im.width || im.videoWidth || (im.data && im.width)); if (!im || !w || (im.tagName === 'IMG' && !im.src)) { const path = []; for (let q = o; q && path.length < 4; q = q.parent) path.push(q.name || q.type); out.push(`${path.join('<')}.${k} (${t.name || ''} ${im ? im.tagName || im.constructor.name : 'no image'} repeat ${t.repeat.x.toFixed(3)} src '${im && im.getAttribute ? im.getAttribute('src') : ''}' cur '${im && im.currentSrc ? im.currentSrc.split('/').slice(-2).join('/') : ''}' ${im ? im.naturalWidth + 'x' + im.naturalHeight : ''})`); } } }); return out.slice(0, 12); });
    if (!same) fail(`loss ${n}: the page was loaded again`);
    else if (!held) fail(`loss ${n}: the frames did not hold while the context was away`);
    else if (errs.length) fail(`loss ${n}: a script error after the restore (${errs[0].slice(0, 160)})`);
    else if (!(s1.care.drawn >= n) || s1.note) fail(`loss ${n}: not drawn again (drawn ${s1.care.drawn}, note ${s1.note})`);
    else if (Math.hypot(s1.at[0] - s0.at[0], s1.at[1] - s0.at[1]) > 1.5) fail(`loss ${n}: the player moved ${Math.hypot(s1.at[0] - s0.at[0], s1.at[1] - s0.at[1]).toFixed(1)} m`);
    else ok(`loss ${n}: restored in place on a phone in ${ms} ms (rebuild ${s1.care.rebuildMs} ms), drawn again, GPU ${pre} MB just before the loss and ${s1.mb} once drawn again (peak ${s1.peak}), the script's heap ${preHeap} MB before and ${s1.heap} after`);
    if (rebuilt && rebuilt.blanks) fail(`loss ${n}: at the restore, ${rebuilt.blanks} textures had no picture to send again: ${rebuilt.blank.join(', ')}`);
    await p.waitForTimeout(3000);
  }
  await b.close();
  console.log(fails.length ? `FAIL phone restore: ${fails.length} problems` : `phone restore: ${LOSSES} losses restored in place`);
  process.exit(fails.length ? 1 : 0);
})();
