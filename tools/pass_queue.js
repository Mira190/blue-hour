// A ride behind a car stood for good in its lane, the lane beside it driving on (issue 328 item 8; web/game/cars.js
// gapAhead): the free game's taxi pulled up behind your car left in the lane on the street from Dogenzaka's foot, and when
// the queue there drove off it read every car going on up the lane beside it as one coming the other way, and stood behind
// your car 20 s and more. Staged on a straight way of the page's own chauffeur (OECars.chauffeur), nothing else on it:
//   - your car stood 8 m ahead in the ride's lane (still: true, as rides.js gives it);
//   - a car going the ride's way in the lane it would swing out into, 20 m ahead and on at 8 m/s;
// the ride must go round your car within T s (8). And, the other way, a car coming at it in that lane holds it behind
// your car until it has gone by (the rule kept).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pass_queue.js          (PORT)
const { chromium } = require('playwright');
const T = +(process.env.T || 8);
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.OECars && window.THREE', null, { timeout: 400000, polling: 500 });
  const r = await p.evaluate(T => {
    const C = { half: 2.3, hw: 0.9, top: 1.5, wheelbase: 2.7 }, play = oncoming => {
      const d = OECars.chauffeur(C, { pts: [[0, 0], [0, 400]] }, { keep: 1, from: 'lane', v: 0, id: 'ride' }), st = d.st;
      d.update(0.01, []);
      const fx = Math.sin(st.h), fy = Math.cos(st.h), nx = fy, ny = -fx;
      const yours = { x: st.x + fx * 8, y: st.y + fy * 8, h: st.h, half: C.half, hw: C.hw, v: 0, still: true, stay: true };
      // (the lane it swings out into: on its far side from the kerb, keep 1; a car there 20 m on, going its way or coming)
      const side = 2.4, other = { x: st.x + fx * 20 + nx * side, y: st.y + fy * 20 + ny * side, h: oncoming ? st.h + Math.PI : st.h, half: C.half, hw: C.hw, v: 8 };
      if (oncoming) { other.x = st.x + fx * 60 + nx * side; other.y = st.y + fy * 60 + ny * side; }
      let t = 0, round = null, why = '';
      for (; t < T; t += 0.05) {
        const s = oncoming ? -1 : 1; other.x += Math.sin(st.h) * other.v * 0.05 * s; other.y += Math.cos(st.h) * other.v * 0.05 * s;
        d.update(0.05, [yours, other]);
        if (st.passNo) why = st.passNo;
        const a = (st.x - yours.x) * fx + (st.y - yours.y) * fy;
        if (a > C.half * 2 + 1) { round = +t.toFixed(2); break; }
      }
      return { round, why, s: +st.s.toFixed(1), shift: +st.shift.toFixed(2), otherAt: +((other.x - st.x) * fx + (other.y - st.y) * fy).toFixed(1) };
    };
    return { on: play(false), coming: play(true) };
  }, T);
  let bad = 0;
  if (r.on.round == null) { bad++; console.log(`FAIL behind your car stood in its lane, the lane beside driving on its way: still behind it after ${T} s (${r.on.s} m along, swung ${r.on.shift} m; not round: ${r.on.why || '-'})`); }
  else console.log(`ok   behind your car stood in its lane, the lane beside driving on its way: round it in ${r.on.round} s`);
  if (r.coming.round != null && r.coming.otherAt > 0) { bad++; console.log(`FAIL a car coming at it in the lane beside: swung out round your car at ${r.coming.round} s with that car ${r.coming.otherAt} m ahead`); }
  else console.log(`ok   a car coming at it in the lane beside: it waits behind your car until it has gone by (${r.coming.round == null ? `still behind after ${T} s` : `round at ${r.coming.round} s, that car past it`})`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
