// A screen is written down as somebody could have been shown it (tools/ui_dump.js, L181): where a notice is put as
// the screen is asked for, and the page moves the story's chip out of their way in its next frame, as the game does, forty screens written
// down one after another hold none with a notice up and the chip not moved. Five seconds, on a page of its own.
//   node tools/ui_dump_check.js
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const { dump } = require('./ui_dump');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-dump-'));
  await p.setContent('<div id="game-stage"><canvas id="game-gl"></canvas><div id="g-toasts"></div><div id="g-story-chip" class="on">x</div></div>');
  await p.evaluate(() => {
    const box = document.getElementById('g-toasts'), chip = document.getElementById('g-story-chip');
    const frame = () => { requestAnimationFrame(frame); chip.style.top = box.children.length ? '9px' : ''; const t = performance.now(); while (performance.now() - t < 20); }; // (a frame with some work in it)
    requestAnimationFrame(frame);
  });
  let up = 0, wrong = 0;
  for (let i = 0; i < 40; i++) {
    const f = path.join(dir, `${i}.json`); const put = p.evaluate(on => { document.getElementById('g-toasts').innerHTML = on ? '<div class="g-toast">said</div>' : ''; }, i % 2 === 0); await dump(p, f); await put; // (not waited for: the screen is asked for in the same breath)
   
    const h = JSON.parse(fs.readFileSync(f, 'utf8')).html.join(''), said = /g-toast"/.test(h), moved = /top: 9px/.test(h);
    if (said) up++; if (said !== moved) wrong++;
  }
  await b.close(); fs.rmSync(dir, { recursive: true });
  if (wrong || !up) { console.log(`FAIL ui_dump: ${wrong} of 40 screens written down between a notice and the frame that makes room for it (${up} with a notice up)`); process.exit(1); }
  console.log(`ok   ui_dump: 40 screens, ${up} with a notice up, none written down before the frame that makes room for it`);
})();
