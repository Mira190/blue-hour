// The street's regulars who talk (web/game/locals.js; docs/LOCALS.md), played in the page as a person would: the walk set
// out at an hour and under a sky, the player put near where the clock puts each of them, and their talk opened with E (on
// a phone, a tap on the prompt). Fails if:
//   - near where the clock puts one of them nobody is made there, or their character does not come;
//   - within ten metres there is no pale mark over them, or at arm's length no "Talk to <name>" prompt;
//   - the prompt does not open their talk in the story's box under their name, with the first topic's answers, or an
//     answer chosen (its number key; on a phone a tap) is not replied to and remembered in this browser;
//   - the rain begun does not put up Saki's umbrella, or Haru does not walk to his dry place under the eaves;
//   - a photograph with Mr Kuze in it does not have his word over his head;
//   - the page opened again (a second visit, the same browser) does not greet with what you answered last;
//   - the page throws.
// Stills of each beat (out_dir/<desk|phone>-<beat>.png): the four of them where they stand, each talk's shot with its
// answers, the rain, the photograph's word, and Haru's pitch at night.
//   xvfb-run -a node tools/locals_play.js [out_dir] [WxH] [blue|night]
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const { answer } = require('./answer'); // (an answer chosen as a player does, past hud.js's guard: tools/answer.js)
const fs = require('fs');
const [,, OUT = '/tmp/locals', size = '1440x900', hour = 'blue'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desk';
const PORT = process.env.PORT || 8800;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  await ctx.addInitScript(([tier, lang, hour]) => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      if (lang) localStorage.setItem('bh-lang', lang);
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: 'clear', film: false }));
    } catch (e) { /* storage blocked */ }
  }, [process.env.TIER || (phone ? 'low' : 'high'), process.env.LANG_UI || 'en', hour]);
  const open = async () => {
    const p = await ctx.newPage();
    p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
    p.on('crash', () => { console.log('the page crashed'); process.exit(1); });
    p.on('console', m => { if (/unavailable|locals/i.test(m.text())) console.log(`(page: ${m.text().slice(0, 200)})`); });
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
    return p;
  };
  let p = await open();
  if (!(await p.evaluate(() => !!(window.__game.locals && window.__game.locals())))) { fail('no regulars on the walk (locals.js)'); await b.close(); process.exit(1); }
  const shot = n => p.screenshot({ path: `${OUT}/${tag}-${n}.png`, timeout: 120000 }).catch(() => console.log(`(no still ${n})`));
  const frames = n => p.evaluate(async n => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); } }, n);
  const L = () => p.evaluate(() => window.__game.locals().state());
  const one = async id => (await L()).find(q => q.id === id);
  // stand `d` metres from where the clock puts them (or from them, once made), on the side away from `side`, looking at them
  const beside = (id, d, side = 0) => p.evaluate(([id, d, side]) => {
    const g = window.__game, Lc = g.locals(), s = Lc.state().find(q => q.id === id), pl = Lc.plan(id, g.clock.min, !!(g.weather && g.weather.state.rain > 0.15));
    const x0 = s.out ? s.x : pl.x, y0 = s.out ? s.y : pl.y, f = pl && pl.face ? Math.atan2(pl.face[0] - x0, pl.face[1] - y0) : 0, a = f + side;
    g.spawn([x0 + Math.sin(a) * d, y0 + Math.cos(a) * d]);
    const h = Math.atan2(x0 - g.player.x, y0 - g.player.y); g.player.h = h; g.cam.yaw = h + (d > 3 ? 0.15 : 0); // (a little to one side: the player's own back is not between the eye and them)
    for (let i = 0; i < 4; i++) g.frame(0.05);
    return [Math.round(g.player.x * 10) / 10, Math.round(g.player.y * 10) / 10];
  }, [id, d, side]);
  const prompt = () => p.evaluate(() => { const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t ? t.textContent : ''; });
  const act = async () => { if (phone) { const r = await p.locator('#gp-main').boundingBox(); if (r) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); } else await p.keyboard.press('KeyE'); await p.waitForTimeout(400); };
  const box = () => p.evaluate(() => { const b = document.getElementById('gd'); return b && !b.hidden ? { name: document.getElementById('gd-name').textContent, line: (window.__game.dlg.line || {}).text || '', choices: [...document.querySelectorAll('#gd-choices button')].map(e => e.textContent) } : null; });
  const toChoices = () => p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 80 && g.dlg.open && !g.dlg.hasChoices; i++) { g.dlg.next(false); for (let k = 0; k < 3; k++) g.frame(0.05); await new Promise(r => setTimeout(r, 0)); } return g.dlg.hasChoices; });
  const through = () => p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 80 && g.dlg.open; i++) { g.dlg.next(false); g.frame(0.05); await new Promise(r => setTimeout(r, 0)); } return g.dlg.open; });
  const choose = async k => { if (!(await answer(p, k, { phone }))) fail(`answer ${k + 1}: pressed three times and never taken`); await p.waitForTimeout(500); }; // (past hud.js's guard: tools/answer.js)
  // made, and drawn as themselves (their character come): the page's own frames, waited for
  const drawn = id => worldFor(p, id => { const g = window.__game; g.frame(0.05); const s = g.locals().state().find(q => q.id === id); if (!s.out) return false; const f = [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); return !!(f && f.rig && g.peopleLib && g.peopleLib.tpl && g.peopleLib.tpl[f.character]); }, id, { timeout: 600000, polling: 500 }).then(() => true, () => false);

  // the hero level's ground in before anyone is put on it
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 }).catch(() => fail('the hero level never came in'));
  await p.evaluate(() => { try { localStorage.removeItem('bh-locals'); } catch (e) { /* storage blocked */ } window.__game.locals().clear(); });
  const names = { saki: 'Saki', kuze: 'Mr Kuze', haru: 'Haru', rie: 'Rie' };
  const first = { saki: 0, kuze: 2, haru: 0, rie: 0 }; // (the answer chosen at each first talk: Mr Kuze's "Can I help?")
  // (the clock to a minute they are out by their routine: the world's own clock goes on while the page is waited for, and
  // Rie's break is half an hour in each)
  const outNow = id => p.evaluate(id => { const g = window.__game, L = g.locals(), wet = !!(g.weather && g.weather.state.rain > 0.15), c = g.clock; for (let k = 0; k < 120; k++) { const m = (c.min + k) % 1440, q = L.plan(id, m, wet); if (q && !q.off) { if (k) g.setClock(c.y, c.m, c.d, m); return m; } } return null; }, id);
  for (const id of process.env.ONLY ? [] : ['saki', 'kuze', 'haru', 'rie']) {
    if ((await outNow(id)) == null) { fail(`${names[id]}: out at no minute in the next two hours`); continue; }
    await beside(id, 50);
    if (!(await drawn(id))) { const ch = await p.evaluate(id => { const g = window.__game, s = g.locals().state().find(q => q.id === id), f = [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); return f ? { character: f.character, tpl: !!(g.peopleLib.tpl || {})[f.character], rig: f.rig && f.rig.character } : null; }, id); console.log(`(${id}: ${JSON.stringify(ch)})`); fail(`${names[id]}: not made near where the clock puts them, or never drawn (${JSON.stringify(await one(id))})`); continue; }
    const s0 = await one(id);
    ok(`${names[id]} out at (${s0.x.toFixed(1)}, ${s0.y.toFixed(1)}, ${s0.z.toFixed(2)})`);
    await beside(id, 6, 0.1); await frames(20);
    await shot(`${hour}-${id}-stands`);
    // (its opacity eased by the page's own frames: waited for)
    const mk = await worldFor(p, id => { window.__game.frame(0.05); const e = document.querySelector(`.g-locals .g-walk-mark[data-id="local:${id}"]`); return e && +getComputedStyle(e).opacity > 0.2; }, id, { timeout: 30000, polling: 250 }).then(() => true, () => false);
    if (!mk) fail(`${names[id]}: no mark over them at six metres (${(await one(id)).mark})`); else ok(`${names[id]}: a pale mark at six metres`);
    await outNow(id); await beside(id, 1.7, 0.3); await frames(6);
    await worldFor(p, n => { window.__game.frame(0.05); const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t && t.textContent.includes(n); }, names[id], { timeout: 30000, polling: 250 }).catch(() => {});
    const pr = await prompt();
    if (!new RegExp(names[id]).test(pr)) { fail(`${names[id]}: at arm's length the prompt is "${pr}"`); continue; }
    await act(); await frames(30);
    const bx = await box();
    if (!bx || !bx.name.includes(names[id].replace('Mr ', ''))) { fail(`${names[id]}: E did not open their talk (${JSON.stringify(bx)})`); continue; }
    await toChoices(); await frames(20);
    const bc = await box();
    if (!bc || bc.choices.length < 2) fail(`${names[id]}: no answers to choose from (${JSON.stringify(bc)})`); else ok(`${names[id]}: "${bx.line.slice(0, 60)}" ... ${bc.choices.length} answers`);
    await shot(`${hour}-${id}-talk`);
    await choose(first[id]); await frames(10);
    const br = await box();
    await through(); await frames(10);
    const m = (await one(id)).mem;
    if (!m || !Object.keys(m.heard).length) fail(`${names[id]}: the answer is not remembered (${JSON.stringify(m)})`); else ok(`${names[id]}: answered "${Object.values(m.heard)[0]}", replied "${br ? br.line.slice(0, 50) : ''}", warmth ${m.warm}`);
  }

  // Haru's pitch close to: the amp, the mic on its stand and the case open at his feet, with him
  { await outNow('haru'); await beside('haru', 50); await drawn('haru'); await beside('haru', 2.2, 1.1); await p.evaluate(() => { const c = window.__game.cam; if ('pitch' in c) c.pitch = Math.max(c.pitch, 0.45); if ('dist' in c) c.dist = Math.min(c.dist, 3); }); await frames(30);
    const hk = await one('haru');
    if (!hk.kit || !hk.kitAt || Math.hypot(hk.kitAt[0] - hk.x, hk.kitAt[1] - hk.y) > 1.5 || hk.posts < 2) fail(`Haru's pitch: his things are not by him, or not solid (${JSON.stringify(hk, ['x', 'y', 'kit', 'kitAt', 'posts'])})`); else ok(`Haru's pitch: the amp, the stand and the case by him, ${hk.posts} of them solid`);
    await shot(`${hour}-haru-pitch`);
    if (process.env.ONLY === 'pitch') { await b.close(); console.log(bad ? `${bad} failure(s)` : 'pitch: all passed'); process.exit(bad ? 1 : 0); } }

  // the photograph: Mr Kuze in it, his word over his head
  await beside('kuze', 5, 0.4); await frames(10);
  const said = await p.evaluate(() => { const g = window.__game; g.photoMode(true); g.snapPhoto(); g.photoMode(false); for (let i = 0; i < 10; i++) g.frame(0.05); return g.locals().state().find(q => q.id === 'kuze').bark; });
  if (!said) fail('a photograph of Mr Kuze: no word from him'); else ok(`a photograph of Mr Kuze: "${said}"`);
  await frames(4); await shot(`${hour}-kuze-photo`);
  await worldFor(p, () => { window.__game.frame(0.05); return !document.querySelector('.game-stage.photo'); }, null, { timeout: 60000, polling: 300 }).catch(() => {});
  await frames(60); // (the album's card for the view gone)

  // the rain: Saki's umbrella up, Haru to the eaves
  await outNow('saki'); await beside('saki', 6, 0.6); await frames(10);
  const shut = await p.evaluate(() => { const m = document.getElementById('g-menu'), out = { menu: !!(m && !m.hidden), photo: !!window.__game.photo.on }; if (out.photo) window.__game.photoMode(false); if (out.menu) window.__game.toggleMenu(); return out; });
  if (shut.menu || shut.photo) console.log(`(after the photograph: ${JSON.stringify(shut)}, put away)`);
  await p.evaluate(() => { const g = window.__game; g.weather.set('rain', { now: true }); });
  await worldFor(p, () => { const g = window.__game; g.frame(0.05); return g.weather.state.rain > 0.15; }, null, { timeout: 120000, polling: 200 }).catch(() => fail('the rain never came'));
  await frames(60);
  const sr = await one('saki');
  if (!sr.umbrella) fail(`the rain: Saki's umbrella is not up (${JSON.stringify(sr)})`); else ok(`the rain: Saki's umbrella up${sr.bark ? `, "${sr.bark}"` : ''}`);
  await shot(`${hour}-saki-rain`);
  await outNow('haru'); await beside('haru', 50); await drawn('haru'); await beside('haru', 8, 0.6);
  for (let i = 0; i < 14; i++) { await frames(50); if (process.env.ONLY) console.log(`(haru ${JSON.stringify(await one('haru'), ['x', 'y', 'to', 'way', 'held', 'walking'])})`); }
  const hr = await one('haru'), want = await p.evaluate(() => { const g = window.__game; return g.locals().plan('haru', g.clock.min, true); });
  if (!hr.out || Math.hypot(hr.x - want.x, hr.y - want.y) > 3) fail(`the rain: Haru is not under the eaves (${JSON.stringify(hr)}, wants ${JSON.stringify(want)})`); else ok('the rain: Haru under the eaves');
  await shot(`${hour}-haru-rain`);
  await p.evaluate(() => window.__game.weather.set('clear', { now: true })); await frames(20);

  // the street's small happenings (happen.js), each made to happen now and played as a person would
  if (process.env.ONLY !== 'pitch' && process.env.ONLY !== 'rain') {
    const H = () => p.evaluate(() => window.__game.happen().state());
    const until = (fn, arg, s = 240) => worldFor(p, ([f, a]) => { window.__game.frame(0.05); return new Function('a', `return (${f})(a)`)(a); }, [fn.toString(), arg], { timeout: s * 1000, polling: 100 }).then(() => true, () => false);
    // a pass dropped: stood on an open pavement, its owner passes, drops it, stops; picked up and given back
    await p.evaluate(() => { const g = window.__game; g.setClock(g.clock.y, g.clock.m, g.clock.d, 20 * 60); g.spawn([339, -1014]); }); // (by Saki's corner, not on her: stood on, she remembers you too close)
    await frames(10);
    // (the camera brought to you first: put down by a teleport, it was still coming from the last place, far off, and had the
    // whole corner in its frame, so the pass's owner had nowhere out of sight to come from; a walk never jumps)
    await p.evaluate(() => { const g = window.__game, h = g.player.h; g.cam.yaw = h; for (let i = 0; i < 60; i++) g.frame(0.05); });
    await p.evaluate(() => window.__game.happen().force('drop'));
    if (!(await until(() => window.__game.happen().state().kind === 'drop', null, 60))) fail(`a pass dropped: it could not begin by Saki's corner (${await p.evaluate(() => window.__game.happen().whyNot())}; ended ${JSON.stringify(await p.evaluate(() => window.__game.happen().log()))}; now ${JSON.stringify(await H())}; ${JSON.stringify(await p.evaluate(() => { const g = window.__game, nav = g.nav, me = g.player, cam = g.camera, c = { at: [Math.round(me.x), Math.round(me.y)], cam: [cam.position.x, -cam.position.z, cam.position.y].map(v => Math.round(v)), mode: me.mode, walk: 0, outFrame: 0, behind: 0 }; cam.updateMatrixWorld(); const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let k = 0; k < 24; k++) for (const r of [12, 15, 10, 18, 8]) { const a = k * 0.2618, X = me.x + Math.sin(a) * r, Y = me.y + Math.cos(a) * r, t0 = nav.terrain(X, Y), f = nav.floorAt(X, Y, t0 + 1.5), z = f ? f.z : t0, w = nav.walk(X, Y, z + 0.6, true); if (!(w.ok && Math.abs(w.z - z) < 0.3 && nav.carriageway(X, Y) === false)) continue; c.walk++; if (!fr.containsPoint(new THREE.Vector3(X, z + 1.2, -Y))) c.outFrame++; if (nav.col.pick(cam.position.x, -cam.position.z, cam.position.y, X, Y, z + 1.2)) c.behind++; } return c; }))})`);
    else {
      // (you on their way)
      await until(() => { const s = window.__game.happen().state(); return s.ph === 'walk'; }, null, 300);
      await p.evaluate(() => { const g = window.__game, s = g.happen().state(); const f = [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); if (f && f.to) { g.spawn([(f.x + f.to[0]) / 2, (f.y + f.to[1]) / 2]); } });
      const dropped = await until(() => window.__game.happen().state().ph === 'search', null, 120);
      const hs = await H();
      if (!dropped || !hs.item) fail(`a pass dropped: never dropped near you, or its owner never stopped (${JSON.stringify(hs)})`);
      else {
        // (0.6 m from it, on the side away from its owner: within the 1.4 m it is offered at with a passer-by's shoulder to
        // spare. Set down at 1.17 m, a passer-by's shoulder, 0.55 m (game.js, people are solid), put you out of reach between
        // the prompt and the press: you 1.65 m from the pass, ride2, December 2026)
        await p.evaluate(([at, s]) => { const g = window.__game, ox = at[0] - (s.x ?? at[0] - 1), oy = at[1] - (s.y ?? at[1]), od = Math.hypot(ox, oy) || 1; g.spawn([at[0] + ox / od * 0.6, at[1] + oy / od * 0.6]); const h = Math.atan2(at[0] - g.player.x, at[1] - g.player.y); g.player.h = h; g.cam.yaw = h; }, [hs.item, hs]); await frames(10);
        await shot(`${hour}-happen-dropped`);
        const pr1 = await worldFor(p, () => { window.__game.frame(0.05); const t = document.getElementById('gp-text'); return t && /Pick up/.test(t.textContent); }, null, { timeout: 30000, polling: 200 }).then(() => true, () => false);
        if (!pr1) fail(`beside the dropped ${hs.thing}: no prompt to pick it up ("${await prompt()}")`);
        else {
          await act(); await frames(4);
          const took = await H();
          if (!took.held) fail(`the press offered "Pick up" did not pick it up (now "${await prompt()}", dialogue ${JSON.stringify(await box())}; ${JSON.stringify(took)}; ${JSON.stringify(await p.evaluate(at => { const g = window.__game, pl = g.player, s = g.happen().state(); return { you: [+pl.x.toFixed(2), +pl.y.toFixed(2)], mode: pl.mode, toItem: +Math.hypot(pl.x - at[0], pl.y - at[1]).toFixed(2), toOwner: s.x != null ? +Math.hypot(pl.x - s.x, pl.y - s.y).toFixed(2) : null, busy: g.happen().busy }; }, hs.item))})`);
          await p.evaluate(s => { const g = window.__game; g.spawn([s.x + 1.4, s.y + 0.6]); const h = Math.atan2(s.x - g.player.x, s.y - g.player.y); g.player.h = h; g.cam.yaw = h; }, await H()); await frames(6);
          const pr2 = await worldFor(p, () => { window.__game.frame(0.05); const t = document.getElementById('gp-text'); return t && /Give back/.test(t.textContent); }, null, { timeout: 30000, polling: 200 }).then(() => true, () => false);
          if (!pr2 && took.held) fail(`picked up, beside its owner: no prompt to give it back ("${await prompt()}"; ${JSON.stringify(await p.evaluate(() => { const g = window.__game, s = g.happen().state(); return { s, you: [g.player.x, g.player.y].map(v => +v.toFixed(1)), mode: g.player.mode, d: s.x != null ? +Math.hypot(s.x - g.player.x, s.y - g.player.y).toFixed(2) : null, action: (g.currentAction() || {}).text || '' }; }))})`);
          else { await act(); await frames(20); const bx = await box(); await shot(`${hour}-happen-given`); await through(); if (!bx || !/mine|knitted/.test(bx.line)) fail(`given back: no thanks (${JSON.stringify(bx)})`); else ok(`a ${hs.thing} dropped, picked up and given back: "${bx.line.slice(0, 50)}"`); }
        }
      }
    }
    await p.evaluate(() => window.__game.happen().end());
    // the way to Hachiko asked: the visitor comes up; pointed, goes
    await p.evaluate(() => { const g = window.__game; g.spawn([339, -1014]); }); await frames(10);
    if (!(await p.evaluate(() => window.__game.happen().force('way')))) fail('the way asked: it could not begin by Saki\'s corner');
    else {
      const asked = await until(() => window.__game.happen().state().ph === 'ask', null, 300);
      if (!asked) fail(`the way asked: the visitor never came up (${JSON.stringify(await H())})`);
      else {
        await shot(`${hour}-happen-way`);
        const pr = await worldFor(p, () => { window.__game.frame(0.05); const t = document.getElementById('gp-text'); return t && /visitor/.test(t.textContent); }, null, { timeout: 30000, polling: 200 }).then(() => true, () => false);
        if (!pr) fail(`the visitor beside you: no prompt ("${await prompt()}")`);
        else { await act(); await toChoices(); await frames(10); await shot(`${hour}-happen-way-ask`); await choose(0); await through(); await frames(40); const w = await H(); if (w.ph !== 'going' && w.ph !== 'there') fail(`pointed the way, the visitor does not go (${JSON.stringify(w)})`); else ok(`the way to Hachiko asked, answered, and the visitor goes (${w.ph})`); }
      }
    }
    await p.evaluate(() => window.__game.happen().end());
    // a few stop for Haru's song
    await outNow('haru'); await beside('haru', 50); await drawn('haru'); await beside('haru', 7, 0.9);
    if (!(await p.evaluate(() => window.__game.happen().force('crowd')))) fail(`a few stop for Haru: it could not begin (${JSON.stringify(await one('haru'), ['out', 'walking'])})`);
    else {
      const gathered = await until(() => window.__game.happen().state().ph === 'listen', null, 300);
      if (!gathered) fail(`a few stop for Haru: they never gathered (${JSON.stringify(await H())})`); else ok(`a few of the crowd stop for Haru's song (${(await H()).lent})`);
      await frames(20); await shot(`${hour}-happen-crowd`);
    }
    await p.evaluate(() => window.__game.happen().end());
  }

  // a second visit: the page again, this browser's memory
  const before = (await one('saki')).mem;
  await p.close();
  p = await open();
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 }).catch(() => {});
  await outNow("saki"); await beside("saki", 50);
  if (await drawn('saki')) {
    await beside('saki', 1.7, 0.3); await frames(6);
    // (her talk offered before E is pressed, and her box open before it is read, both waited for in the world's frames, as
    // the first visit waits: pressed at once, on a slow runner the prompt was not yet hers and the box never opened, a
    // greeting of null, ride4 on train-4 c95e557d; and #304, the same step reading another line, December 2026)
    await worldFor(p, () => { window.__game.frame(0.05); const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t && t.textContent.includes('Saki'); }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    // (what she remembers as the page holds it now, read from the visit's memory as it came back from this browser: the
    // greeting is chosen from that, and it must be what she knew when the page was closed)
    const now2 = (await one('saki')).mem;
    for (const k of ['last', 'lastDid', 'lastDidVisit', 'lastVisit']) if ((now2 || {})[k] !== (before || {})[k]) fail(`a second visit: Saki's ${k} came back ${JSON.stringify((now2 || {})[k])}, not ${JSON.stringify((before || {})[k])} as the page was closed`);
    await act();
    await worldFor(p, () => { window.__game.frame(0.05); const b = document.getElementById('gd'); return b && !b.hidden && (window.__game.dlg.line || {}).text; }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    const bx = await box();
    // (what she remembers you by: the last thing she saw you do, if it was on that visit, before the last thing you said)
    // (every deed she can remember has its line now, OELocals.DIDS and tools/locals_unit.js: one without is a fault, said so)
    const want2 = await p.evaluate(m => OEI18n.t(`dyn.locals.saki.back.${m.lastDid && m.lastDidVisit === m.lastVisit ? `did_${m.lastDid}` : m.last}`), now2);
    if (/^dyn\./.test(want2)) fail(`a second visit: Saki has no word for what she remembers (${want2})`);
    if (!bx || bx.line !== want2) fail(`a second visit: Saki's greeting is "${bx && bx.line}", not the one for what she remembers ("${want2}")`); else ok(`a second visit: Saki remembers you: "${bx.line.slice(0, 60)}"`);
    await shot(`${hour}-saki-visit2`);
    await through();
  } else fail('a second visit: Saki never drawn');

  await b.close();
  console.log(bad ? `${bad} failure(s)` : `locals ${tag} ${hour}: all passed`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
