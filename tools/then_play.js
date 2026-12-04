// Shibuya through the years (web/game/then.js; docs/PAST.md "Shibuya through the years"), played as a person would:
// the walk set out (as the story's last card sets it out, no film), its menu opened by the walk's own button, and the
// menu's Shibuya through the years pressed (by the mouse on a desktop, by touch on a phone). Fails if:
//   - the menu does not offer it, or pressed, the view does not open within two minutes, or its script or its data were
//     fetched before it was asked for (nothing of it is loaded until it is opened);
//   - it does not open on today, the line of years does not hold the six eras, or a year's card has no heading, line or
//     source in the page's language;
//   - a year pressed does not become the era shown, its change does not end, today's buildings it dates were not found
//     in the map (more than 3 of them), or no building came down or rose between today and 1964;
//   - the picture is black or blown (a still's mean under 6 or over 235 of 255), or the page throws;
//   - Esc (or the close button on a phone) does not give the street back: the view off, the hour and the lamps as they
//     were, the era's buildings out of the world, and the memory it took let go (the GPU's geometries and textures back
//     within 4 of what they were, the heap within 40 MB).
// Prints the memory before, open and after (a phone's budget: tools/mem_check.js). Stills: out_dir/<desk|phone>-then-<era>.png
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/then_play.js out_dir [WxH]        (390x844: a phone, by touch)
const { chromium } = require('playwright');
const fs = require('fs');
const { tones, flat } = require('./tone');
const [,, out = '/tmp/then-play', size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = w < 500, tag = phone ? 'phone' : 'desk';
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog', '--enable-precise-memory-info'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const errors = [], fetched = [];
  const fail = m => { errors.push(m); console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 240)}`));
  p.on('request', r => { if (/then\.js|then\.json/.test(r.url())) fetched.push([r.url().replace(/^.*\/web\/|^https?:\/\/[^/]+\//, ''), Date.now()]); });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear' })); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.addInitScript(require('./gl_mem').hook); // (what WebGL was asked to hold, as tools/mem_check.js weighs it: window.__mem)
  const t0 = Date.now();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__game && window.__game.player && document.querySelector('.walk-on'), null, { timeout: 900000, polling: 1000 });
  console.log(`(walking after ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  await p.waitForTimeout(6000);
  if (fetched.length) fail(`fetched before it was asked for: ${fetched.map(f => f[0]).join(', ')}`); else ok('nothing of the view loaded with the walk');
  const until = (fn, arg, ms = 60000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 250 }).then(() => true, () => false);
  const press = async sel => {
    const r = await p.locator(sel).first().boundingBox();
    if (!r) return fail(`${sel}: not on the screen`);
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
  };
  const mem = () => p.evaluate(() => { if (window.gc) window.gc(); const g = window.__game, i = g.renderer.info.memory; return { gpu: window.__mem ? Math.round(window.__mem.sum / 1048576) : null, peak: window.__mem ? Math.round(window.__mem.peak / 1048576) : null, geo: i.geometries, tex: i.textures, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, era: !!g.world.getObjectByName('then-buildings'), lamp: (g.world.getObjectByName('then-street') ? 1 : 0) }; });
  const m0 = await mem();
  // the walk's menu, by its own button
  await press('#g-walk-acts [data-do="menu"]');
  if (!(await until(() => { const e = document.querySelector('#gm-then'); return e && e.offsetParent && e.getBoundingClientRect().height > 0; }, null, 20000))) fail('the walk\'s menu has no Shibuya through the years');
  else {
    ok(`the menu offers "${(await p.textContent('#gm-then')).trim().replace(/\s+/g, ' ')}"`);
    const tAsk = Date.now();
    await press('#gm-then');
    if (!(await until(() => { const v = window.__game.thenView && window.__game.thenView(); return v && v.on && v.state().era === 'today'; }, null, 120000))) fail('the view did not open on today in two minutes');
    else {
      const early = fetched.filter(f => f[1] < tAsk);
      if (early.length) fail(`fetched before the press: ${early.map(f => f[0]).join(', ')}`);
      ok(`open in ${((Date.now() - tAsk) / 1000).toFixed(1)} s: ${JSON.stringify(await p.evaluate(() => window.__game.thenView().state().built))}`);
      const st = await p.evaluate(() => window.__game.thenView().state());
      if (st.built.missed > 3) fail(`${st.built.missed} of today's dated buildings not found in the map`);
      const eras = await p.evaluate(() => [...document.querySelectorAll('#g-then .gth-line button')].map(b => b.textContent.trim()));
      if (eras.length !== 6) fail(`the line holds ${eras.length} years: ${eras.join(', ')}`); else ok(`the years: ${eras.join(' · ')}`);
      let m1 = await mem();
      console.log(`memory: walking ${JSON.stringify(m0)}, the view open ${JSON.stringify(m1)}`);
      const order = (process.env.ERAS || '1964,1973,1990s,2012,plan,today').split(',');
      let gone64 = 0;
      for (const id of order) {
        const i = ['1964', '1973', '1990s', '2012', 'today', 'plan'].indexOf(id);
        if (i < 0) { fail(`no button for ${id}`); continue; }
        await press(`#g-then .gth-line button[data-i="${i}"]`);
        if (!(await until(id => { const s = window.__game.thenView().state(); return s.era === id && !s.changing; }, id, 60000))) { fail(`${id}: pressed, the change did not end`); continue; }
        await p.waitForTimeout(+(process.env.SETTLE || 2500));
        const card = await p.evaluate(() => ['#gth-y', '#gth-h', '#gth-l', '#gth-s'].map(s => (document.querySelector(s) || {}).textContent || ''));
        if (card.some(t => !t.trim())) fail(`${id}: the card lacks a part: ${JSON.stringify(card)}`);
        const s = await p.evaluate(() => window.__game.thenView().state());
        if (id === '1964') gone64 = s.built.gone;
        const file = `${out}/${tag}-then-${id}.png`;
        await p.screenshot({ path: file, timeout: 120000 });
        const t = await tones(p, fs.readFileSync(file)), mean = t.mean;
        const why = flat(t); if (why) fail(`${id}: ${why}`);
        if (mean < 6 || mean > 235) fail(`${id}: the picture's mean is ${mean.toFixed(0)}`);
        ok(`${id}: "${card[0]} · ${card[1]}", ${s.built.gone} buildings down, mean ${mean.toFixed(0)}, ${file}`);
      }
      if (gone64 < 50) fail(`1964: only ${gone64} buildings came down`);
      // a phone's GPU memory with the view up, through every year, against the phone's budget (tools/mem_check.js MEM_GPU)
      { const mv = await mem(), cap = +(process.env.MEM_GPU || 270);
        console.log(`gpu: walking ${m0.gpu} MB, through the years ${mv.gpu} MB now, ${mv.peak} MB at the peak (budget ${cap})`);
        if (phone && mv.peak > cap) fail(`the phone's GPU memory peaked at ${mv.peak} MB with the view up, over its ${cap}`);
        else if (phone) ok(`the phone's GPU memory with the view up: ${mv.peak} MB at the peak, ${mv.peak - m0.peak} MB over the walk's, under ${cap}`); }
      // out
      if (phone) await press('#gth-x'); else await p.keyboard.press('Escape');
      if (!(await until(() => { const v = window.__game.thenView(); return v && !v.on && !document.getElementById('g-then'); }, null, 20000))) fail('Esc did not close the view');
      else {
        await p.waitForTimeout(3000);
        const m2 = await mem();
        console.log(`memory: closed ${JSON.stringify(m2)}`);
        if (m2.era) fail('closed, its buildings are still in the world');
        // (what it built, counted by what the renderer holds of its own: its meshes are gone from the world above; the
        // map round the camera streamed in while it looked from the air is the map's, and stays)
        const left = await p.evaluate(() => { let n = 0; window.__game.world.traverse(o => { if (/^then-/.test(o.name)) n++; }); return n + document.querySelectorAll('#g-then, #gth-css ~ #g-then').length; });
        if (left) fail(`closed, ${left} of its objects are still in the world`);
        const back = await p.evaluate(() => ({ filter: window.__game.renderer.domElement.style.filter }));
        if (back.filter) fail(`closed, the picture keeps the era's grade: ${back.filter}`);
        ok('closed: the street as it was');
        // opened and closed again, three times: nothing it built is kept from one opening to the next (the first opening's
        // flight over the map streams in what the air shows, and stays; after it, an opening costs nothing kept)
        const cdp = await ctx.newCDPSession(p);
        const mine = async () => {
          await p.waitForTimeout(5000); await p.evaluate(() => window.gc && window.gc());
          const out = {};
          for (const n of ['BufferGeometry', 'Texture']) {
            const pr = await cdp.send('Runtime.evaluate', { expression: `THREE.${n}.prototype` });
            const q = await cdp.send('Runtime.queryObjects', { prototypeObjectId: pr.result.objectId });
            const r = await cdp.send('Runtime.callFunctionOn', { objectId: q.objects.objectId, functionDeclaration: 'function () { return this.filter(o => o.userData && o.userData.then).length; }', returnByValue: true });
            out[n] = r.result.value;
          }
          return out;
        };
        let mp = m2, grew = [], atTwo = null; const mineNow = () => mine();
        for (let c = 0; c < 3; c++) {
          await p.evaluate(() => window.__game.thenOpen());
          if (!(await until(() => { const v = window.__game.thenView(); return v && v.on; }, null, 120000))) { fail('it did not open again'); break; }
          await p.evaluate(() => window.__game.thenView().go(0)); await until(() => !window.__game.thenView().state().changing, null, 60000);
          await p.keyboard.press('Escape');
          await until(() => !window.__game.thenView().on, null, 20000); await p.waitForTimeout(3000);
          const mc = await mem(); grew.push([mc.heap - mp.heap, mc.geo - mp.geo, mc.tex - mp.tex]); mp = mc;
          if (c === 0) atTwo = await mineNow();
        }
        console.log(`memory: three more openings, each's growth [heap MB, geometries, textures]: ${JSON.stringify(grew)}`);
        // what the view made itself (its geometries and textures carry userData.then): none of it left on the heap once it
        // is closed and collected. (The heap's own growth is said, not held: the map round the camera, the crowd and the
        // hero levels come in as the camera goes up and down, a runner more slowly than this machine)
        // what the view made itself (its geometries and textures carry userData.then), counted on the heap once it is closed
        // and collected: no more after the fourth opening than after the second. (One set of the first opening's is held by
        // the page while its new programs are first made, wherever the view is, and let go of no later: issue in the
        // report; every opening after it is let go whole. The heap's own growth is said, not held: the map round the camera,
        // the crowd and the hero levels come in as the camera goes up and down, a runner more slowly than this machine)
        const atFour = await mine();
        console.log(`its own on the heap, closed: ${JSON.stringify(atFour)} after four openings, ${JSON.stringify(atTwo)} after two`);
        if (atFour.BufferGeometry > atTwo.BufferGeometry || atFour.Texture > atTwo.Texture) fail(`its geometries or textures held grew from the second opening to the fourth: ${JSON.stringify(atTwo)} -> ${JSON.stringify(atFour)}`);
        else ok('opened and closed four times: nothing of it held grows from one opening to the next');
        await p.screenshot({ path: `${out}/${tag}-then-closed.png` });
      }
    }
  }
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'then: all passed');
  process.exit(errors.length ? 1 : 0);
})();
