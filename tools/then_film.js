// A film of the walk's time view changing its years (web/game/then.js), for looking at what a player sees between two
// eras: the buildings coming down and rising in turn, the lamps and the picture taking their years. The change is slowed
// (window.__thenSlow) so that a software renderer's frames cover it, and the stills are put together at FPS.
//   xvfb-run -a node tools/then_film.js out_dir [WxH] [from,to,...]      (default: today,1964,today)
// Writes out_dir/then-<WxH>.mp4 and its frames (out_dir/f/*.jpg).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const [,, out = '/tmp/then-film', size = '1440x900', seq = 'today,1964,today'] = process.argv;
const SLOW = +(process.env.SLOW || 10), FPS = +(process.env.FPS || 15), ERAS = ['1964', '1973', '1990s', '2012', 'today', 'plan'];
(async () => {
  const [w, h] = size.split('x').map(Number), phone = w < 500;
  fs.mkdirSync(`${out}/f`, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 200)));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear' })); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__game && window.__game.player && document.querySelector('.walk-on'), null, { timeout: 900000, polling: 1000 });
  await p.evaluate(() => window.__game.thenOpen());
  await p.waitForFunction(() => { const v = window.__game.thenView(); return v && v.on; }, null, { timeout: 120000 });
  let n = 0;
  const steps = seq.split(',');
  await p.evaluate(i => window.__game.thenView().go(i), ERAS.indexOf(steps[0]));
  await p.waitForFunction(() => !window.__game.thenView().state().changing, null, { timeout: 60000 });
  await p.waitForTimeout(3000);
  const grab = async () => p.screenshot({ path: `${out}/f/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 88 });
  for (let k = 0; k < FPS; k++) await grab(); // (a second held on the first year)
  for (const id of steps.slice(1)) {
    await p.evaluate(s => { window.__thenSlow = s; }, SLOW);
    await p.evaluate(i => window.__game.thenView().go(i), ERAS.indexOf(id));
    while (await p.evaluate(() => window.__game.thenView().state().changing)) await grab();
    for (let k = 0; k < FPS * 1.5; k++) await grab(); // (held on the year, its card read)
  }
  await b.close();
  const mp4 = `${out}/then-${size}.mp4`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${out}/f/%04d.jpg`, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '22', mp4]);
  console.log(`${n} frames, ${mp4}`);
})();
