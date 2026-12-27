// The finder that answers by degrees (docs/STORY.md), on a frame whose task has `line`: stills of the trace far, near and
// in line, and a player who does not know the place finds it from the picture alone: the two images' places and sizes on
// the screen, nothing of the stand point. It says how long that takes at a walk (1.6 m a second) and how wide the place is.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   FRAME=2 xvfb-run -a node tools/finder_line.js out_dir [WxH]
// Fails if the trace is not there off the place, if its two images do not close as the place comes near, if the thing is
// formed or the release ready anywhere the two are apart, or if the player who reads only the picture does not get there.
const { chromium } = require('playwright');
const fs = require('fs');
const { skip, whole } = require('./draw_skip');
const [,, out = '/tmp/finder-line', size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, n = +(process.env.FRAME || 2) - 1;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }), errors = [], fail = m => { errors.push(m); console.log('FAIL', m); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
  await p.addInitScript(([n, t]) => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); localStorage.setItem('bh-story-late', JSON.stringify({ fi: n, left: 7 - n, prints: Array.from({ length: n }, (_, i) => ({ src: null, stamp: `frame ${i + 1}`, cap: '' })) })); } catch (e) { /* storage blocked */ } }, [n, process.env.TIER || (phone ? 'low' : 'medium')]);
  await skip(p, +(process.env.DRAW || 15));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 600000, polling: 300 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  // to the Stop's photograph: put beside whoever speaks and where the world stops, and their lines passed
  const t0 = Date.now();
  for (;;) {
    const s = await p.evaluate(() => { const g = window.__game, st = g.story.state, pl = g.player, fr = st.fr, go = a => { if (a) { pl.x = a[0] + 1; pl.y = a[1] + 1; const f = g.nav.floorAt(pl.x, pl.y, pl.z); if (f) pl.z = f.z; } };
      if (st.phase === 'go' && (st.beat === 'meet' || st.beat === 'approach')) go(st.beat === 'approach' ? fr.stop_at || st.target : st.target);
      return { beat: `${st.phase}/${st.beat}`, dlg: g.dlg.open && !g.dlg.free, up: st.phase === 'stop' && st.beat === 'shoot' }; });
    if (s.up) break;
    if (s.dlg) await p.keyboard.press('KeyE');
    if (Date.now() - t0 > 400000) { fail(`the frame's photograph never came: ${s.beat}`); await b.close(); process.exit(1); }
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(1200);
  // (the picture's own measure of the two: where each image's middle is on the screen, and how tall each is)
  await p.evaluate(() => {
    const g = window.__game, st = g.story.state, T = st.fr.task, R = T.relic;
    window.__look = () => { const a = Math.atan2(R.at[0] - g.player.x, R.at[1] - g.player.y); g.player.h = g.cam.yaw = a; };
    window.__put = (x, y) => { const f = g.nav.floorAt(x, y, g.player.z); g.player.x = x; g.player.y = y; if (f) g.player.z = f.z; window.__look(); };
    window.__read = () => { const pl = g.player, S = T.stand, d = Math.hypot(R.at[0] - pl.x, R.at[1] - pl.y), dir = (x, y) => Math.atan2(x, y) * 180 / Math.PI;
      const e = [R.at[0] + pl.x - S[0], R.at[1] + pl.y - S[1]], de = Math.hypot(e[0] - pl.x, e[1] - pl.y);
      let turn = dir(e[0] - pl.x, e[1] - pl.y) - dir(R.at[0] - pl.x, R.at[1] - pl.y); turn = ((turn + 540) % 360) - 180;
      return { turn: +turn.toFixed(1), size: +(d / de).toFixed(2), trace: st.relic ? st.relic.trace : -1, k: st.relic ? +st.relic.k.toFixed(2) : -1, ready: !!st.ready, sep: (() => { const q = g.story.lineUp(); if (!q) return -1; const ex = R.at[0] + q.by[0] - pl.x, ey = R.at[1] + q.by[1] - pl.y; let t = dir(ex, ey) - dir(R.at[0] - pl.x, R.at[1] - pl.y); t = ((t + 540) % 360) - 180; return +t.toFixed(1); })(), fix: document.getElementById('g-story-finder').dataset.fix, cam: !!st.cam, off: +Math.hypot(pl.x - S[0], pl.y - S[1]).toFixed(1) }; };
  });
  // (waited for in the game's own frames: on a slow page two seconds of the wall were a frame or two, and a read was of the place before)
  const frames = async n => { const f = await p.evaluate(() => window.__draw.frames); await p.waitForFunction(to => window.__draw.frames >= to, f + n, { timeout: 120000, polling: 30 }); };
  const T = await p.evaluate(() => { const T = window.__game.story.state.fr.task; return { stand: T.stand, at: T.relic.at }; });
  const ux = (T.at[0] - T.stand[0]), uy = (T.at[1] - T.stand[1]), L = Math.hypot(ux, uy), fx = ux / L, fy = uy / L;
  const at = async (name, back, side) => { await p.evaluate(([x, y]) => window.__put(x, y), [T.stand[0] - fx * back + fy * side, T.stand[1] - fy * back - fx * side]); await frames(3);
    await p.evaluate(() => { const s = window.__game.story; s.raise(false); s.raise(true); });
    await frames(40); await p.waitForTimeout(700);
    const r = await p.evaluate(() => window.__read()); await whole(p, () => p.screenshot({ path: `${out}/${name}.png` })); console.log(name, JSON.stringify(r)); return r; };
  const far = await at('1-far', L * 0.8, L * 0.75), near = await at('2-near', L * 0.22, L * 0.28), on = await at('3-in-line', 0.3, 0.2);
  // (the words come for a player who has stood ten seconds, not before)
  { // (read once their fade is over: 0.6 s of it, on a runner whose frames are long, was still under way 0.9 s on, 0.47 of 0.5, main's run 52101163879)
    const says = async () => { await p.waitForFunction(() => !document.querySelector('#g-story-finder .rf small').getAnimations().length, null, { timeout: 60000, polling: 100 }); return p.evaluate(() => +getComputedStyle(document.querySelector('#g-story-finder .rf small')).opacity); };
    await p.evaluate(([x, y]) => window.__put(x, y), [T.stand[0] - fx * L * 0.8 + fy * L * 0.75, T.stand[1] - fy * L * 0.8 - fx * L * 0.75]); await frames(5); await p.waitForTimeout(900);
    const at0 = await says(); await p.evaluate(() => { window.__game.story.state.lineStill = 9.9; }); await frames(12); await p.waitForTimeout(900); const at10 = await says();
    console.log(`the words: ${at0} as the player comes to a stop, ${at10} after ten seconds still`);
    if (at0 > 0.1 || at10 < 0.5) fail(`the finder's words are ${at0} at once and ${at10} after ten seconds still: they are for whoever stands`); }
  if (!(far.trace > 0.15)) fail(`far off, no trace in the finder (${far.trace})`);
  if (!(Math.abs(near.turn) < Math.abs(far.turn) && near.trace > far.trace)) fail(`nearer, the two do not close or come up: ${JSON.stringify([far, near])}`);
  if (!(Math.abs(far.sep) > 1.5 && Math.abs(near.sep) < Math.abs(far.sep) && Math.abs(on.sep) < 0.01)) fail(`what is shown between the two does not close: ${far.sep}, ${near.sep}, ${on.sep} degrees`);
  for (const r of [far, near]) if (r.k > 0.02 || r.ready) fail(`the two apart, and the thing formed or ready: ${JSON.stringify(r)}`);
  if (!(on.k >= 1 && on.ready && on.trace < 0.05)) fail(`in line, not settled into one: ${JSON.stringify(on)}`);
  // the player who reads only the picture: walks to the side the still image must move, and nearer or back as the old one is the larger or the smaller
  for (const [nm, back, side] of [['from behind and right', 9, 8], ['from the left', 1, -9], ['from close to it', -L * 0.55, 1.5]]) {
    await p.evaluate(([x, y]) => window.__put(x, y), [T.stand[0] - fx * back + fy * side, T.stand[1] - fy * back - fx * side]); await frames(3);
    let walked = 0, r = null;
    for (let i = 0; i < 90; i++) {
      r = await p.evaluate(() => window.__read()); if (r.fix === 'on') break;
      walked += await p.evaluate(r => { const g = window.__game, R = g.story.state.fr.task.relic, pl = g.player, dx = R.at[0] - pl.x, dy = R.at[1] - pl.y, d = Math.hypot(dx, dy), f = [dx / d, dy / d], s = [f[1], -f[0]];
        // (the old image to the right of the still one: a step to the left turns the still one toward it)
        const side = Math.abs(r.turn) > 3 ? -Math.sign(r.turn) : 0, fwd = r.size > 1.08 ? 1 : r.size < 0.93 ? -1 : 0, gain = Math.abs(r.turn) / 30, a = side * Math.min(1, gain + 0.2), l = Math.hypot(a, fwd) || 1, step = 0.4;
        const x = pl.x + (s[0] * a + f[0] * fwd) / l * step, y = pl.y + (s[1] * a + f[1] * fwd) / l * step; window.__put(x, y); return step; }, r);
      await frames(2);
    }
    console.log(`${nm}: ${r.fix === 'on' ? 'found' : 'not found'}, ${walked.toFixed(1)} m walked, ${(walked / 1.6).toFixed(0)} s at a walk; ends ${r.off} m from the authored point`);
    if (r.fix !== 'on') fail(`${nm}, reading only the picture, the place was not found: ${JSON.stringify(r)}`);
  }
  // how much ground counts
  const area = await p.evaluate(async () => { const g = window.__game, T = g.story.state.fr.task; let n = 0; for (let x = -4; x <= 4; x += 0.25) for (let y = -4; y <= 4; y += 0.25) { const q = g.story.lineUp && g.story.lineUp([T.stand[0] + x, T.stand[1] + y]); if (q && q.e <= 1) n++; } return n / 16; });
  console.log(`the ground from which the two are one: ${area.toFixed(1)} m2`);
  await b.close();
  if (errors.length) { console.log(`${errors.length} failure(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(2); });
