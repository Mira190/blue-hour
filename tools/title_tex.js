// What the title holds on the GPU once what loads behind it is in, and how much of it the title's view draws (December
// 2026: a desktop's settled title held 1.2 to 1.4 GB, an 8 GB M2 died on its title at 'late helicopter'). Opens the story's
// page, waits on the title for the late queue (lateReady) and the hero levels round the camera, then for FRAMES frames marks
// every texture bound for a draw, and lists the textures by what owns them (the material's mesh, or the loader's label):
// bytes held, bytes the title's frames drew with, and the nearest owner's distance from the camera.
//   xvfb-run -a node tools/title_tex.js [desktop|phone] [top=30]
// Prints the totals (held, drawn, never drawn) and the largest owners. JSON=file writes every texture.
const { chromium } = require('playwright');
const fs = require('fs');
const [kind = 'desktop', topArg = '30'] = process.argv.slice(2);
const phone = kind === 'phone', FRAMES = +(process.env.FRAMES || 20);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await ctx.addInitScript(() => { window.__memOwn = true; }); // (gl_mem.js: where a big texture was made, the script's lines)
  await ctx.addInitScript(require('./gl_mem').hook);
  // (every texture bound while __drawn is on: what the title's own frames draw with)
  await ctx.addInitScript(() => {
    for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const bt = P.bindTexture;
      P.bindTexture = function (t, x) { if (window.__drawn && x) window.__drawn.add(x); return bt.call(this, t, x); };
    }
  });
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const atTitle = await p.evaluate(() => window.__mem.sum);
  await p.evaluate(async () => {
    const g = window.__game, t = performance.now();
    if (g.lateReady) await Promise.race([g.lateReady(), new Promise(r => setTimeout(r, 240000))]);
    const lv = () => { const h = g.hero && g.hero(); return !h || !h.levels || !h.levels.some(L => L.state === 'loading'); };
    while (!lv() && performance.now() - t < 300000) await new Promise(r => setTimeout(r, 250));
  });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(async n => {
    window.__drawn = new Set();
    await new Promise(res => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : res()); f(); });
    const drawn = window.__drawn; window.__drawn = null;
    const g = window.__game, R = g.renderer, cam = g.camera || null, M = window.__mem;
    // three.js's textures by their WebGLTexture, with the meshes that use them
    const own = new Map(), cp = new (window.THREE.Vector3)(), wp = new (window.THREE.Vector3)();
    if (cam) cam.getWorldPosition(cp);
    let root = g.world && g.world.isObject3D ? g.world : null; while (root && root.parent) root = root.parent; // (the scene the world is drawn in)
    const visit = o => {
      // (a material's own maps, its uniforms', and those its patches gave it: a picture in a uniform belongs to it too)
      const texOf = m => { const out = [...Object.values(m || {})]; for (const U of [m && m.uniforms, (() => { try { return R.properties.get(m).uniforms; } catch (e) { return null; } })()]) if (U) for (const u of Object.values(U)) if (u && u.value) out.push(...[].concat(u.value)); return out; };
      for (const m of [].concat(o.material || [])) for (const v of texOf(m)) {
        if (!v || !v.isTexture) continue;
        let gt = null; try { gt = R.properties.get(v).__webglTexture; } catch (e) { /* none */ }
        if (!gt) continue;
        let e = own.get(gt); if (!e) own.set(gt, e = { names: new Set(), d: Infinity, visible: false });
        let nm = o.name || ''; for (let q = o.parent; !nm && q; q = q.parent) nm = q.name || '';
        e.names.add((nm || o.type).replace(/[-_ ]?\d+$/, '').slice(0, 40));
        try { o.getWorldPosition(wp); e.d = Math.min(e.d, wp.distanceTo(cp)); } catch (er) { /* no place */ }
        let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) { vis = false; break; }
        if (vis) e.visible = true;
      }
    };
    if (root) root.traverse(visit);
    const rows = [];
    for (const [gt, e] of M.tex) {
      const o = own.get(gt);
      rows.push({ mb: e.bytes / 1048576, label: e.label || '', owner: o ? [...o.names].slice(0, 3).join(',') : '(no mesh: a target, a pass, a pool)', d: o ? Math.round(o.d) : null, visible: o ? o.visible : null, drawn: drawn.has(gt), made: e.stack || undefined });
    }
    return { rows, sum: M.sum };
  }, FRAMES);
  const mb = x => x.toFixed(0);
  const held = r.rows.reduce((a, q) => a + q.mb, 0), drawn = r.rows.filter(q => q.drawn).reduce((a, q) => a + q.mb, 0);
  console.log(`title, ${kind}: GPU ${mb(atTitle / 1048576)} MB as it showed, ${mb(r.sum / 1048576)} MB settled; textures ${r.rows.length}, ${mb(held)} MB held, ${mb(drawn)} MB drawn by the title's ${FRAMES} frames, ${mb(held - drawn)} MB never drawn there`);
  const by = new Map();
  for (const q of r.rows) { const k = q.owner; const e = by.get(k) || { n: 0, mb: 0, drawn: 0, d: q.d, visible: q.visible }; e.n++; e.mb += q.mb; if (q.drawn) e.drawn += q.mb; if (q.d != null && (e.d == null || q.d < e.d)) e.d = q.d; by.set(k, e); }
  const rows = [...by.entries()].sort((a, b) => b[1].mb - a[1].mb).slice(0, +topArg);
  for (const [k, e] of rows) console.log(`  ${mb(e.mb).padStart(5)} MB  ${mb(e.drawn).padStart(5)} drawn  ${String(e.n).padStart(3)} tex  ${e.d == null ? '   -' : String(e.d).padStart(5) + ' m'}  ${e.visible === false ? 'hidden ' : ''}${k}`);
  if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(r.rows, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(2); });
