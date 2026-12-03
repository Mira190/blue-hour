// The koban's eye on the walk (web/game/koban.js), played in the page: the walk set out at the blue hour, the player put
// where the officer can and cannot see them, the world advanced, and what the box did read back.
//   1. on the pavement by the box for 10 s: nothing noticed;
//   2. in the Scramble's box while its walk is on: nothing noticed;
//   3. in the box while the cars have their green: the whistle and a word (stage 1), then the firmer word (stage 2), the
//      officer's line in the toast and the mark under the hour, in the page's language; a still with frames running;
//   4. back on the pavement: forgotten in under 40 s, the mark gone;
//   5. on the carriageway between junctions, within sight: noticed as a crossing away from the crossing ('road');
//   6. your car through a red within sight (koban.note, as game.js redLight calls it): noticed at once, no second toast;
//   6b. a car of the traffic taken within sight (koban.note 'take', game.js takeNow): noticed at once; on foot again,
//      forgotten within 9 s;
//   7. far from the box, in a road: nothing.
//   xvfb-run -a node tools/koban_play.js [out_dir] [WxH]          LANG=en|zh|ja
const { chromium } = require('playwright');
const fs = require('fs');
const [,, OUT = '/tmp/koban', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desktop';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('crash', () => { console.log('the page crashed'); process.exit(1); });
  await p.addInitScript(([tier, lang]) => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      if (lang) localStorage.setItem('bh-lang', lang);
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false }));
    } catch (e) { /* storage blocked */ }
  }, [process.env.TIER || (phone ? 'low' : 'high'), process.env.LANG_UI || '']);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  if (!(await p.evaluate(() => !!(window.__game.koban && window.__game.koban())))) { fail('no koban on the walk'); await b.close(); process.exit(1); }
  // (the page's own frames for a while, so the hero level and its ground are in before the box asks where the road is)
  // (the world's clock moved on as it waits: what comes in as the player stands there comes in by it as by the frames)
  { const t0 = Date.now(); let got = false;
    while (!got && Date.now() - t0 < 20 * 60000) got = await p.evaluate(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }).catch(() => false) || (await p.waitForTimeout(1000), false);
    if (!got) fail('the hero level\'s carriageway never answered at the Scramble'); else console.log(`the hero level's ground answers, ${Math.round((Date.now() - t0) / 1000)} s after setting out`); }

  // the places: the Scramble (the box's nearest), a spot on its pavement by the box, a carriageway between junctions in
  // sight of the box, and a road far off
  const at = await p.evaluate(() => {
    const g = window.__game, k = g.koban(), [kx, ky] = k.at, nav = g.nav;
    const S = g.junctions.scrambles.slice().sort((a, b) => Math.hypot(a.x - kx, a.y - ky) - Math.hypot(b.x - kx, b.y - ky))[0];
    const floor = (x, y) => { const t = nav.terrain(x, y), f = nav.floorAt(x, y, t + 1.5); return f ? f.z : t; };
    let pave = null, road = null;
    for (let r = 4; r < 40 && !pave; r += 1) for (let a = 0; a < 6.28 && !pave; a += 0.2) { const x = kx + Math.cos(a) * r, y = ky + Math.sin(a) * r; if (nav.carriageway(x, y) === false && nav.walk(x, y, floor(x, y) + 0.6, true).ok) pave = [x, y]; }
    for (let r = 10; r < 85 && !road; r += 2) for (let a = 0; a < 6.28 && !road; a += 0.1) { const x = kx + Math.cos(a) * r, y = ky + Math.sin(a) * r; if (k.offence(x, y) === 'road') road = [x, y]; }
    return { S: [S.x, S.y], reach: S.reach, pave, road, far: [kx + 400, ky + 400] };
  });
  console.log(`the box at ${await p.evaluate(() => window.__game.koban().at.join(', '))}; the Scramble at ${at.S.map(v => v.toFixed(1))}, pavement ${at.pave && at.pave.map(v => v.toFixed(1))}, a road between junctions ${at.road && at.road.map(v => v.toFixed(1))}`);
  if (!at.pave) fail('no pavement found by the box'); if (!at.road) fail('no carriageway between junctions within sight of the box');

  // stand at (x, y) for s seconds of the world, held there; fn: a phase of the Scramble to wait for first ('walk' | 'cars')
  const stand = (xy, s, phase) => p.evaluate(([xy, s, phase, S]) => {
    const g = window.__game, pl = g.player, J = g.junctions.scrambles.find(j => j.x === S[0] && j.y === S[1]), k = g.koban();
    const put = () => { pl.x = xy[0]; pl.y = xy[1]; const t = g.nav.terrain(xy[0], xy[1]), f = g.nav.floorAt(xy[0], xy[1], t + 1.5); pl.z = f ? f.z : t; pl.speed = 0; };
    const J0 = J && (J.co || J), want = phase === 'walk' ? () => J0.ph === 3 && J0.st === 'g' && J0.t < 4 : phase === 'cars' ? () => J0.ph !== 3 && J0.st === 'g' && J0.t > 2 && J0.t < 6 : () => true;
    for (let i = 0; i < 900 && !want(); i++) g.advance(0.2); // (the lights' own cycle, never set by hand)
    put();
    let top = 0, log = [];
    for (let t = 0; t < s; t += 0.2) { put(); g.advance(0.2); top = Math.max(top, k.state.stage); if (log.length < 40 && (!log.length || log[log.length - 1][1] !== k.state.stage)) log.push([+t.toFixed(1), k.state.stage, k.state.why, J0.ph, J0.st]); }
    const toast = [...document.querySelectorAll('.g-toast')].map(e => e.textContent).pop() || '';
    const m = document.querySelector('#g-walk-where .k');
    return { top, stage: k.state.stage, lvl: +k.state.lvl.toFixed(2), why: k.state.why, told: k.state.told, toast, mark: m && !m.hidden ? m.textContent : '', hard: !!(m && m.classList.contains('hard')), log };
  }, [xy, s, phase, at.S]);

  const lang = await p.evaluate(() => OEI18n.lang), who = await p.evaluate(() => OEI18n.t('koban.who'));
  // 1. on the pavement
  let r = await stand(at.pave, 10);
  if (r.top) fail(`on the pavement by the box: noticed (${JSON.stringify(r)})`); else ok('on the pavement by the box for 10 s: nothing noticed');
  // 2. in the box on the walk
  r = await stand(at.S, 3.4, 'walk');
  if (r.top) fail(`in the Scramble on its walk: noticed (${JSON.stringify(r.log)})`); else ok('in the Scramble while its walk is on: nothing noticed');
  // 3. in the box against the light (the stage climbs while the cars have their green; the lights are left to run)
  const told0 = r.told;
  r = await stand(at.S, 4.6, 'cars');
  if (r.top < 2 || r.why !== 'box') fail(`in the Scramble against the light for 4.6 s: stage ${r.top}, why "${r.why}" (${JSON.stringify(r.log)})`);
  else ok(`in the Scramble against the light: whistled at and warned (stage ${r.top}, ${r.told - told0} words)`);
  if (!r.toast.includes(who)) fail(`the officer's word is not in the toast ("${r.toast}")`); else ok(`the toast: "${r.toast}"`);
  if (!r.mark || !r.hard) fail(`the mark under the hour: "${r.mark}", hard ${r.hard}`); else ok(`the mark under the hour: "${r.mark}" (${lang})`);
  // a still at once, the officer's word still up, and one after the page's own frames have run, the player held in the box
  await p.screenshot({ path: `${OUT}/koban-${tag}-${lang}-word.png`, timeout: 120000 }).catch(() => console.log('(no still)'));
  await p.evaluate(S => { const g = window.__game; g.__kobanHold = setInterval(() => { const pl = g.player; pl.x = S[0]; pl.y = S[1]; }, 30); }, at.S);
  { const t0 = await p.evaluate(() => window.__game.t()); await p.waitForFunction(t0 => window.__game.t() > t0 + 0.6, t0, { timeout: 300000, polling: 100 }).catch(() => {}); }
  await p.screenshot({ path: `${OUT}/koban-${tag}-${lang}-watched.png`, timeout: 120000 }).catch(() => console.log('(no still)'));
  await p.evaluate(() => clearInterval(window.__game.__kobanHold));
  // 4. forgotten
  r = await stand(at.pave, 40);
  if (r.stage || r.mark) fail(`40 s back on the pavement: still stage ${r.stage} (${r.lvl}), mark "${r.mark}"`); else ok('back on the pavement: forgotten within 40 s, the mark gone');
  // 5. across the traffic between junctions
  if (at.road) {
    r = await stand(at.road, 2.4);
    if (r.top < 1 || r.why !== 'road') fail(`on the carriageway between junctions: stage ${r.top}, why "${r.why}"`); else ok(`on the carriageway between junctions: noticed ("${r.toast}")`);
    await stand(at.pave, 40);
  }
  // 6. your car through a red, in sight (as game.js redLight calls it)
  r = await p.evaluate(S => { const k = window.__game.koban(), n = document.querySelectorAll('.g-toast').length, got = k.note('red', { x: S[0] + 20, y: S[1] }); return { got, stage: k.state.stage, toast: [...document.querySelectorAll('.g-toast')].map(e => e.textContent).pop() || '', n }; }, at.S);
  if (!r.got || r.stage !== 1 || !r.toast.includes(who)) fail(`a red run in sight: ${JSON.stringify(r)}`); else ok(`a red run in sight: noticed at once ("${r.toast}")`);
  await stand(at.pave, 40);
  // 6b. a car of the traffic taken in sight (as game.js takeNow calls it): noticed at once; out of it on foot, forgotten
  // sooner than a walk against the light is (twice as fast, from the first second)
  r = await p.evaluate(S => { const k = window.__game.koban(), got = k.note('take', { x: S[0] + 20, y: S[1] }); return { got, stage: k.state.stage, took: k.state.took, toast: [...document.querySelectorAll('.g-toast')].map(e => e.textContent).pop() || '' }; }, at.S);
  if (!r.got || r.stage !== 1 || !r.took || !r.toast.includes(who)) fail(`a car taken in sight: ${JSON.stringify(r)}`); else ok(`a car taken in sight: noticed at once ("${r.toast}")`);
  await stand(at.pave, 9);
  r = await p.evaluate(() => ({ ...window.__game.koban().state }));
  if (r.stage !== 0) fail(`out of the car taken, on the pavement 9 s: still noticed (${JSON.stringify(r)})`); else ok('out of the car taken: forgotten within 9 s on the pavement');
  await stand(at.pave, 10);
  // 7. far off
  r = await p.evaluate(F => ({ got: window.__game.koban().note('red', { x: F[0], y: F[1] }), why: window.__game.koban().offence(F[0], F[1]) }), at.far);
  r.top = (await stand(at.far, 3)).top;
  if (r.got || r.top) fail(`400 m off: noticed (${JSON.stringify(r)})`); else ok('far from the box: nothing noticed, on foot or at the wheel');
  console.log(bad ? `FAIL ${bad}` : 'ok   the koban: every case as it should be');
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
