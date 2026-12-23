// A picture taken on a page that draws one frame in n is of the page as it is now (tools/draw_skip.js), however it is asked
// for: a blank page paints its canvas red, then green, and a plain page.screenshot() is green. No map: three seconds.
//   node tools/draw_skip_check.js
const { chromium } = require('playwright');
const { skip, eye } = require('./draw_skip');
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 64, height: 64 } });
  await skip(p, 1000);
  await p.goto('about:blank'); await p.reload();
  await p.evaluate(() => {
    document.body.innerHTML = '<canvas width=64 height=64 style="position:fixed;inset:0"></canvas>';
    const gl = document.querySelector('canvas').getContext('webgl2', { preserveDrawingBuffer: true }); window.tone = [1, 0, 0];
    window.__draw.frames = 0;
    const f = () => { gl.clearColor(...window.tone, 1); gl.clear(gl.COLOR_BUFFER_BIT); requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.tone = [0, 1, 0]; });
  await p.waitForTimeout(300);
  const png = (await p.screenshot()).toString('base64');
  const [r, g] = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas').getContext('2d'); c.drawImage(i, 0, 0); return [...c.getImageData(30, 30, 1, 1).data]; }, png);
  // (and a still for the eye that does not come ends no check)
  p.screenshot = () => Promise.reject(new Error('Timeout')); const kept = await eye(p, 'none.png').then(() => true, () => false);
  await b.close();
  const now = g > 200 && r < 50, ok = now && kept;
  console.log(ok ? 'ok   draw_skip_check: a picture of a page that skips its draws is of the page now' : now ? 'FAIL draw_skip_check: a still for the eye that did not come threw' : `FAIL draw_skip_check: the picture is of an earlier frame (red ${r}, green ${g})`);
  process.exit(ok ? 0 : 1);
})().catch(e => { console.log('FAIL draw_skip_check: ' + String(e).slice(0, 200)); process.exit(1); });
