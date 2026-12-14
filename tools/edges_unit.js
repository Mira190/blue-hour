// A bubble said in the world keeps out of the screen's own words and buttons (web/game/edges.js under, which places.js's
// chatter takes): a visitor's line lay over the walk's menu (Hour, sky, story) on a phone, walk2, December 2026.
// A bare page (edges.js alone) at a phone's size, with the walk's menu and a notice under it where the runner's screen had
// them, asks where a bubble must stand: one across the menu goes under it, and under the notice it would then lie over; one
// clear of both stays where it is; one across the touch keys' column goes under it too. Fails on any other answer.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   node tools/edges_unit.js
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8800, ROOT = `http://localhost:${PORT}/`;
const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0"><div class="game-stage" id="st" style="position:relative;width:390px;height:844px">
<div id="g-walk-acts" class="on" style="position:absolute;left:12px;top:300px;width:366px;height:44px">Hour · sky · story</div>
<div id="g-toasts"><div class="g-toast" style="position:absolute;left:20px;top:360px;width:300px;height:40px">a notice</div></div>
<div id="g-touch"><div class="gt-btns" style="position:absolute;left:300px;top:600px;width:80px;height:160px"></div></div></div>
<script src="game/edges.js"></script>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.route(ROOT + '__edges_unit.html', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto(ROOT + '__edges_unit.html');
  const r = await p.evaluate(() => {
    const st = document.getElementById('st'), u = box => (OEEdges.under ? OEEdges.under(st, box) : 'none');
    return { menu: u({ left: 100, right: 300, top: 280, bottom: 330 }), clear: u({ left: 100, right: 300, top: 480, bottom: 530 }), keys: u({ left: 250, right: 350, top: 620, bottom: 660 }) };
  });
  await b.close();
  const bad = [];
  if (r.menu !== 408) bad.push(`a bubble across the walk's menu stands under ${r.menu} (wanted 408: under the menu, and under the notice it would then lie over)`);
  if (r.clear !== null) bad.push(`a bubble clear of the screen's words is moved (to ${r.clear})`);
  if (r.keys !== 768) bad.push(`a bubble across the touch keys stands under ${r.keys} (wanted 768)`);
  if (bad.length) { for (const m of bad) console.log(`FAIL edges_unit: ${m} (web/game/edges.js under)`); process.exit(1); }
  console.log("ok   edges_unit: a bubble said in the world keeps out of the walk's menu, a notice and the touch keys, and one clear of them stays");
})();
