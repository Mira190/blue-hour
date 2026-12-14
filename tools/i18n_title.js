// The title in a language, as a still: node tools/i18n_title.js out_dir [WxH] [lang]. Opens the page with ?lang=, waits for the
// title, takes it (menu) and its Options screen; prints the language the page holds, the html lang, and every overflow of
// the title's own text past its frame. A first look at the words laid out (docs/I18N.md); the full play is tools/i18n_play.js.
const { chromium } = require('playwright'); const fs = require('fs');
const [,, out = '/tmp/i18n-title', size = '1440x900', lang = 'zh'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number);
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: Math.min(w, h) < 500, isMobile: Math.min(w, h) < 500 });
  const errors = []; p.on('pageerror', e => { errors.push(String(e)); console.log('pageerror:', String(e).slice(0, 300)); });
  fs.mkdirSync(out, { recursive: true });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?lang=${lang}${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => JSON.stringify({ lang: OEI18n.lang, html: document.documentElement.lang })));
  await p.screenshot({ path: `${out}/title-${lang}-${size}.png` });
  await p.evaluate(() => document.getElementById('gt-opts-go') && document.getElementById('gt-opts-go').click());
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/options-${lang}-${size}.png` });
  console.log(await p.evaluate(() => JSON.stringify([...document.querySelectorAll('#gm-lang button')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')))));
  await b.close();
  if (errors.length) process.exit(1);
})();
