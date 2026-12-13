// The viewfinder takes the play's interface off in the frame it comes up (photo mode, game.js photoMode; story.css
// .game-stage.photo): on the walk, standing and a moment after setting out (the place's card and the stick's hint coming
// in), the viewfinder is entered and in the next frame every element outside it that still draws words is a fault. The
// coordinator's review of a phone's still (December 2026): the place's card and "THE STICK WALKS..." faded in under the
// viewfinder's DONE and ADJUST.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/photo_hud_check.js [WxH ...]      (default 1440x900 390x844)
// Prints a line a size and exits 1 on any fault. tools/walk_play.js plays probe() in the walk's first part (walk1).
'use strict';
const { chromium } = require('playwright');
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ['1440x900', '390x844'];
const PORT = process.env.PORT || 8800;

// probe(page) on a walk's page: the faults as lines, none when the viewfinder takes the play's words off at once
async function probe(p) {
  const faults = [];
  for (const when of ['standing', 'setting out']) {
    const left = await p.evaluate(async when => {
      const g = window.__game, st = document.getElementById('game-stage');
      // (the play's words on the screen first, the walk's corner at its fullest: entered with nothing showing, the
      // viewfinder has nothing to take off and the probe tests nothing, as the counterexample showed in the walk's
      // first part)
      const corner = () => { const e = st.querySelector('#g-walk-where'); if (!e) return 0; let op = 1; for (let x = e; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; op *= +cs.opacity; } return op; };
      if (g.photo && g.photo.on) g.photoMode(false);
      const t0 = performance.now();
      for (let i = 0; i < 200 && corner() < 0.9 && performance.now() - t0 < 30000; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); } // (10 s of the world's, and of the page's own frames: the corner fades in on them)
      if (corner() < 0.9) return [`the walk's corner never came up to be taken off (at ${corner().toFixed(2)})`];
      if (when === 'setting out') { g.stick(0, 0.5); for (let i = 0; i < 6; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); } }
      g.photoMode(true); g.stick(0, 0);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      // (each element with words of its own, drawn: visible, on the screen, and at more than 2 per cent of itself
      // through every ancestor's opacity; the viewfinder's own interface is its)
      const view = st.querySelector('.g-photo');
      const out = [];
      for (const e of st.querySelectorAll('*')) {
        if (view && (view === e || view.contains(e))) continue;
        const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
        if (!own) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
        let op = 1, shown = true;
        for (let x = e; x && x !== document.body; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') { shown = false; break; } op *= +cs.opacity; }
        if (shown && op > 0.02) out.push(`${e.id ? '#' + e.id : e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()} "${own.slice(0, 40)}" at ${op.toFixed(2)}`);
      }
      g.photoMode(false);
      for (let i = 0; i < 4; i++) g.frame(0.05);
      return out;
    }, when);
    if (left.length) faults.push(`${when}: the viewfinder up, ${left.length} of the play's words still drawn: ${left.slice(0, 6).join('; ')}`);
  }
  return faults;
}

module.exports = { probe };

if (require.main === module) (async () => {
  let bad = 0;
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  for (const size of sizes) {
    const [W, H] = size.split('x').map(Number), phone = W < 600;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone });
    await ctx.addInitScript(tier => { try { localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
    const p = await ctx.newPage();
    p.on('pageerror', e => { bad++; console.log(`FAIL ${size} pageerror: ${String(e).slice(0, 200)}`); });
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
    const f = await probe(p);
    for (const x of f) { bad++; console.log(`FAIL ${size} ${x}`); }
    if (!f.length) console.log(`ok   ${size}: the viewfinder up, standing and setting out, none of the play's words drawn`);
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
