// A talk's box and the prompt over it, on the real page (issue 337's zh/ja fit): on a desktop the prompt stood at a fixed
// 120 px from the foot, and a talk of two lines of Japanese grew its box into it, the speaker's name 太郎 against the
// prompt's G (walk-8-taro-talk, 1024x768 and 1440x900). hud.js gives the box's height (--g-dlg-h) and index.html lifts
// the prompt over it. Fails if, with a box of one line or of three, in English or in Japanese, the prompt's words come
// within 8 px of the box's.
//   xvfb-run -a node tools/talk_prompt_unit.js        (serve web/ on PORT, 8800 by default)
'use strict';
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8800;
const SIZES = (process.env.SIZES || '1440x900,1024x768').split(',');

(async () => {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  let fails = 0, oks = 0;
  for (const lang of ['ja', 'en']) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 200)));
    // (the street held still once the page is up, as tools/ui_fit.js holds it: the game's frame puts its own prompt back)
    await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), q = []; window.__hold = false; window.requestAnimationFrame = fn => (window.__hold ? (q.push(fn), 0) : raf(fn)); });
    await p.addInitScript(l => { try { localStorage.setItem('bh-lang', l); localStorage.setItem('bh-quality', 'low'); } catch (e) { /* storage blocked */ } }, lang);
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => { window.__hold = true; });
    for (const size of SIZES) {
      const [w, h] = size.split('x').map(Number);
      await p.setViewportSize({ width: w, height: h });
      for (const lines of [1, 3]) {
        let r = null;
        for (let k = 0; k < 4 && !(r && r.shown); k++) r = await p.evaluate(async ([lang, lines]) => {
          const T = document.getElementById('g-title'); if (T) T.hidden = true;
          const stage = document.getElementById('game-stage'); stage.classList.remove('cine', 'book-on', 'titled'); stage.classList.add('walk');
          const gd = document.getElementById('gd'), pr = document.getElementById('g-prompt');
          const say = lang === 'ja' ? 'ここから見ると、スクランブルは時計の文字盤だ。みんな待って、みんな一斉に動く。' : 'From up here the Scramble is a clock face. Everyone waits, and everyone goes at once.';
          gd.classList.remove('free', 'cut'); gd.hidden = false;
          document.getElementById('gd-name').textContent = lang === 'ja' ? '太郎' : 'Taro';
          document.getElementById('gd-role').textContent = lang === 'ja' ? '写真家' : 'photographer';
          document.getElementById('gd-text').textContent = Array(lines).fill(say).join(' ');
          pr.hidden = false; pr.style.transition = 'none';
          const main = document.getElementById('gp-main'), alt = document.getElementById('gp-alt');
          if (main) main.hidden = true;
          if (alt) { alt.hidden = false; alt.classList.add('walk-ok'); document.getElementById('gp-alt-text').textContent = lang === 'ja' ? '屋上から降下' : 'Jump from the roof'; }
          stage.classList.remove('cine', 'titled'); pr.hidden = false; if (alt) alt.hidden = false;
          await new Promise(res => setTimeout(res, 60));
          const a = (alt || pr).getBoundingClientRect(), head = gd.querySelector('.gd-head') || gd, g = head.getBoundingClientRect(), box = gd.getBoundingClientRect();
          return { gap: +(g.top - a.bottom).toFixed(1), promptBottom: +a.bottom.toFixed(1), boxTop: +box.top.toFixed(1), shown: a.height > 0 && getComputedStyle(pr).visibility !== 'hidden', why: (() => { const o = []; for (let x = alt || pr; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.1 || x.hidden) o.push(`${x.id || x.className}:${c.display}/${c.visibility}/${c.opacity}${x.hidden ? '/hidden' : ''}`); } return o.join(' ') + ` h${a.height} style[${pr.style.cssText}] stage[${stage.className}]`; })() };
        }, [lang, lines]);
        // (the page's own timers may hide the prompt again between the set-up and the measure: tried again, four times)
        const key = `${lang} ${size}, a talk of ${lines === 1 ? 'one line' : 'three lines'}`;
        if (!r.shown) { fails++; console.log(`FAIL ${key}: the prompt not drawn, nothing measured (${r.why})`); continue; }
        if (r.gap < 8) { fails++; console.log(`FAIL ${key}: the prompt's foot ${r.gap} px from the speaker's name (prompt to ${r.promptBottom}, box from ${r.boxTop})`); } else oks++;
      }
    }
    await p.close();
  }
  await b.close();
  console.log(fails ? `FAIL talk_prompt: ${fails} failure(s), ${oks} ok` : `ok   talk_prompt  the prompt stands over a talk's box as tall as it is, in English and in Japanese (${oks} cases)`);
  process.exit(fails ? 1 : 0);
})();
