// The dog's day in the page (?dog=1; web/game/dogday.js, dogstage.js, dogwire.js; docs/DOG_DAY.md): the five minutes at 17:00
// played by the dog himself (dog.js), a hand on his stick that knows the walk's ways, his own bark and his own mouth. The hand
// is greedy: to whatever has caught him, and one thing done about it. It steps the page's own frames, 20 to a second of the
// game's time, and draws only the ones it keeps. Fails if:
//   - more than 15 s go by without a beat that somebody or something in the street played within notice of him;
//   - more than one beat in ten finds nobody to play it; more than ten people are held for the day at once;
//   - a word is said and is not on the picture (its box empty, or off it), or the street's loose things are not drawn;
//   - anything the day made is left in the street once it is over; or the page throws.
// Which of the twelve were begun is told, not judged: one play does not come by them all.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   tools/job.sh run dogday -- xvfb-run -a node tools/dogday_play.js <out_dir> [WxH] [seed]
//   SECS=60 (of the 300); FROM=17:20; DO=glove:take,pigeons:bark (those events only, and that done about each);
//   SHOTS=glove-took,film-in (the stills wanted; else the first eight with a line)
// The page takes minutes to load here and a stretch of the day a minute to play, so a page can be kept, and the day played
// again in it with its scripts as they are now: KEEP=1 leaves it open, PAGE=1 plays in the one kept.
//   JOB_LIGHT=1 tools/job.sh run dogpage -- env KEEP=1 xvfb-run -a node tools/dogday_play.js <out_dir> [WxH]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const { skip } = require('./draw_skip');
const E = process.env, [,, OUT = '/tmp/dogday', size = '1440x900', seed = '1'] = process.argv, [W, H] = size.split('x').map(Number);
const phone = W < 600, tag = phone ? 'phone' : 'desk', PORT = E.PORT || 8800, CDP = E.CDP || '9333', KEEP = E.KEEP === '1', PAGE = E.PAGE === '1';
const COUNT = E.COUNT === '1', counts = []; // (COUNT=1: what a frame asks of the GPU, every twenty seconds of the day and once with his nose down, beside the story's own budgets on that tier)
const SHOTS = (E.SHOTS || '').split(',').filter(Boolean), DO = Object.fromEntries((E.DO || '').split(',').filter(Boolean).map(q => q.split(':')));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let bad = 0, threw = 0; const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  const b = PAGE ? await chromium.connectOverCDP(`http://127.0.0.1:${CDP}`) : await chromium.launch({ headless: false, args: [...(KEEP ? [`--remote-debugging-port=${CDP}`] : []), '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = PAGE ? b.contexts()[0].pages()[0] : await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone })).newPage();
  p.on('pageerror', e => { if (threw++ < 4) fail(`pageerror: ${String(e.stack || e).slice(0, 400)}`); });
  p.on('crash', () => { console.log('FAIL the page crashed'); process.exit(1); });
  p.on('console', m => { if (/dogbus|dogday|dogstage|dogwire/i.test(m.text())) console.log(`(page: ${m.text().slice(0, 300)})`); });
  if (!PAGE) {
    await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, E.TIER || (phone ? 'low' : 'high'));
    await skip(p, 1e9); // (not a frame drawn but those kept)
    if (COUNT) { await p.addInitScript(require('./gl_mem').hook); await p.addInitScript(require('./beat_count').hook); }
    await p.goto(`http://localhost:${PORT}/?dog=1&lang=${E.LANG_ || 'en'}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction('window.__game && window.__game.dogPlay && window.__game.dogPlay.on && window.__game.dogPlay.dog.ready && window.__game.dogDay && window.__game.dogDay.day', null, { timeout: 900000, polling: 500 });
    await p.evaluate(() => { window.__frames = { cbs: [], t: performance.now() }; window.requestAnimationFrame = cb => { window.__frames.cbs.push(cb); return window.__frames.cbs.length; }; });
    await p.waitForFunction(() => window.__frames.cbs.length, null, { timeout: 60000, polling: 100 });
    if (KEEP) { console.log('ok   the page is in and kept: PAGE=1 plays in it'); await new Promise(() => {}); }
  }
  for (const f of ['dogday', 'dogstage', 'dogscent']) await p.addScriptTag({ url: `game/${f}.js?${Date.now()}` });
  await p.evaluate(async ([seed, from, DO]) => {
    const g = window.__game, P = g.dogPlay, Y = g.dogDay, only = Object.keys(DO), D = window.__dd = { t: 0, beats: [], most: 0, said: 0, unseen: [], hidden: 0, props: new Set() };
    await Y.again({ from, only: only.length ? only : null });
    let s = seed * 7919; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
    const loop = [[378, -1044], [392, -1036], [402, -1030], [390, -1022], [364, -986], [364, -974], [346, -976], [338, -1006], [368, -1056]];
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), me = () => [g.player.x, g.player.y];
    let way = [], push = 0.5, wait = 0, aim = '', acted = '', stuck = 0, seen = 0;
    const go = (q, k) => { const r = g.ways.walk({ x: g.player.x, y: g.player.y, z: g.player.z }, { x: q[0], y: q[1] }); way = r && r.pts.length > 1 ? r.pts.slice(1).map(c => [c[0], c[1]]) : [q]; push = k; };
    const frame = (hand, draw) => { const F = window.__frames; let x = 0, y = 0; if (hand) { const r = Math.atan2(hand[0] - g.player.x, hand[1] - g.player.y) - g.cam.yaw; x = Math.sin(r) * push; y = Math.cos(r) * push; } g.stick(x, y); window.__draw.on = !!draw; F.t += 50; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    // one frame: what the hand wants of him now
    D.step = draw => {
      const on = Y.day && Y.day.state().on, m = me();
      if (wait > 0) wait -= 0.05;
      else if (on && !on.out && acted !== on.id) {
        const e = Y.data.events.find(q => q.id === on.id), k = Object.keys(e.does), act = D.act && D.act.id === on.id ? D.act.a : (D.act = { id: on.id, a: DO[on.id] || k[Math.floor(rnd() * k.length)] }).a;
        const th = act === 'take' && P.bus.things.find(q => q.id === e.offer), b1 = e.thing === 'board1' && /dash|knock/.test(act) && g.locals && Y.stage && window.__board && window.__board(), to = th ? th.at : b1 ? [b1.x, b1.y] : on.at, d = far(to, m);
        if (aim !== on.id || (!way.length && d > 1.2)) { aim = on.id; go(to, d > 7 ? 1 : 0.55); }
        const r = act === 'take' ? 0.8 : /dash|knock/.test(act) ? 0.65 : Math.min(2, e.r);
        if (d < r) { way = []; acted = on.id; if (act === 'bark') P.bark(); else if (act === 'take') P.mouth(); else if (act === 'dash' || act === 'knock') wait = 0.5; else wait = 6; }
      } else if (on && on.out && only.length) way = []; // (played by itself: he stays to see it)
      else if (!way.length) { go(loop[Math.floor(rnd() * loop.length)], 0.5); }
      if (P.bus.dog.mouth && rnd() < 0.05 / 9) P.mouth();
      while (way.length && far(way[0], m) < 0.7) way.shift();
      stuck = way.length && P.state.v < 0.3 && wait <= 0 ? stuck + 0.05 : 0; if (stuck > 2) { way = []; stuck = 0; wait = 0.3; }
      frame(wait > 0 ? null : way[0] || null, draw); D.t += 0.05;
      if (seen !== Y.day.played().length) D.bare();
      if (Y.day) { const L = Y.day.played(), miss = Y.stage.state().missed; for (; seen < L.length; seen++) D.beats.push(Object.assign({ d: far(L[seen].at, me()), missed: miss.some(q => q === `${L[seen].event}.${L[seen].part} (${L[seen].who})`) }, L[seen])); const st = Y.stage.state(); D.most = Math.max(D.most, st.lent + st.made.length);
        // (as drawn: the word's own box, not what the stage says it said)
        if (st.line && st.line !== D.line) { D.line = st.line; D.said++; const r = document.querySelector('.g-dogday .g-walk-bark').getBoundingClientRect(); if (!(r.width > 8 && r.height > 8 && r.left > -2 && r.top > -2 && r.right < innerWidth + 2 && r.bottom < innerHeight + 2)) D.unseen.push(st.line); }
        if (Y.loose && !Y.loose.root.visible) D.hidden++; }
    };
    D.bare = () => { if (!Y.day) return; for (const q of P.bus.things) if (q.id !== 'glove' && P.bus.dog.mouth !== q && !(q.obj && q.obj.parent && q.obj.visible)) D.props.add(q.id); };
    window.__board = () => { const L = Y.loose; return L && L.items.find(q => q.id === 'board1'); };
    D.warm = () => frame(null, true);
    D.still = () => { for (let i = 0; i < 3; i++) frame(null, true); };
  }, [+seed, E.FROM || '', DO]);
  await p.evaluate(async () => { for (let i = 0; i < 24; i++) { window.__dd.warm(); await new Promise(r => setTimeout(r, 60)); } }); // (what a page that never drew has still to compile and send)
  const t0 = Date.now(); let seen = 0, n = 0, end = false; const S = await p.evaluate(() => window.__game.dogDay.data.clock.secs), secs = Math.min(S, +(E.SECS || S));
  const count = async sniff => { await p.evaluate(s => { if (s) window.__game.dogPlay.bus.did('sniff'); for (let i = 0; i < 12; i++) window.__dd.step(false); for (let i = 0; i < 3; i++) window.__dd.warm(); }, sniff);
    await require('./beat_count').begin(p); await p.evaluate(() => window.__dd.warm()); const c = await require('./beat_count').end(p); if (sniff) await p.evaluate(() => window.__game.dogPlay.bus.did('unsniff')); counts.push(Object.assign({ t: await p.evaluate(() => Math.round(window.__dd.t)), sniff }, c));
    // (as beat_budget.py has it: what the scene and the passes shade, in canvases)
    const q = counts[counts.length - 1], px = await p.evaluate(() => { const c = document.querySelector('#game-gl'); return c.width * c.height; }); q.px_x = +(((q.pass_px || 0) + (q.scene_px || 0)) / px).toFixed(2); };
  let nextCount = 8;
  while (!end) {
    if (COUNT && await p.evaluate(() => window.__dd.t) > nextCount) { nextCount += 20; await count(false); if (counts.length % 4 === 1) await count(true); }
    const r = await p.evaluate(([seen, secs]) => { const D = window.__dd, t = performance.now(); while (D.t < secs && D.beats.length === seen && performance.now() - t < 1500) D.step(false); return { end: D.t >= secs, n: D.beats.length, b: D.beats.slice(seen) }; }, [seen, secs]).catch(e => { fail(`a step threw: ${String(e).slice(0, 500)}`); return { end: true, n: seen, b: [] }; });
    end = r.end; seen = r.n;
    for (const q of r.b) { const name = `${q.event}-${q.part}`; if (SHOTS.length ? SHOTS.includes(name) : q.line && n < 8) {
      n++; await p.evaluate(() => { for (let i = 0; i < 14; i++) window.__dd.step(false); window.__dd.still(); });
      await p.screenshot({ path: `${OUT}/${tag}-${name}-${seen}.png`, timeout: 120000 }).catch(() => console.log(`(no still ${name})`));
    } }
  }
  const R = await p.evaluate(() => { const D = window.__dd, Y = window.__game.dogDay, o = { t: D.t, beats: D.beats, most: D.most, said: D.said, unseen: D.unseen, bare: [...D.props], hidden: D.hidden, stage: Y.stage.state(), all: Y.data.events.map(e => e.id), owner: window.__game.dogPlay.state.owner }; Y.end(); const left = []; window.__game.world.traverse(q => { if (/^dogday/.test(q.name || '')) left.push(q.name); }); return Object.assign(o, { left, after: Y.stage.state() }); });
  const got = R.beats.filter(b => !b.missed && b.d <= 45); let gap = 0, at = 0, prev = 0; for (const s of [...got.map(b => b.t), R.t]) { if (s - prev > gap) { gap = s - prev; at = prev; } prev = s; }
  for (const b of R.beats) console.log(`     ${b.t.toFixed(1).padStart(6)}  ${b.event}.${b.part}  ${b.cue || ''}${b.missed ? '  NOBODY' : ''}  ${b.d.toFixed(0)} m`);
  (gap > 15 && !E.DO ? fail : ok)(`${tag}: the longest silence ${gap.toFixed(1)} s, from ${at.toFixed(0)} s (${got.length} beats in ${R.t.toFixed(0)} s; ${Math.round((Date.now() - t0) / 1000)} s of the wall's)`);
  const miss = R.beats.filter(b => b.missed).length; (miss > R.beats.length / 10 ? fail : ok)(`${tag}: ${miss} of ${R.beats.length} beats found nobody to play them`);
  const begun = new Set(R.beats.map(b => b.event)), not = R.all.filter(e => !begun.has(e)); console.log(`${not.length ? 'note' : 'ok  '} ${tag}: ${R.all.length - not.length} of ${R.all.length} events begun${not.length ? `; not: ${not.join(', ')}` : ''}`);
  (R.unseen.length || R.hidden > 20 ? fail : ok)(`${tag}: ${R.said - R.unseen.length} of ${R.said} words on the picture${R.unseen.length ? `; not: ${R.unseen.slice(0, 4).join(', ')}` : ''}${R.hidden > 20 ? `; the loose things not drawn in ${R.hidden} frames` : ''}`);
  if (R.bare.length) fail(`${tag}: offered him and not drawn: ${R.bare.join(', ')}`);
  (R.most > 10 ? fail : ok)(`${tag}: ${R.most} people held for it at the most, ${R.stage.pictures} pictures taken of him`);
  (R.left.length || R.after.lent || R.after.made.length ? fail : ok)(`${tag}: nothing left in the street afterwards${R.left.length ? `: ${R.left.join(', ')}` : ''}`);
  if (COUNT) { // (against the heaviest of the story's own beats on this tier: tools/budgets)
    const B = JSON.parse(fs.readFileSync(require('path').join(__dirname, 'budgets', 'shibuya.json'), 'utf8'))[phone ? 'phone' : 'desktop'], L = Object.values(B.beats || B).filter(q => q && q.draws);
    for (const c of counts) console.log(`     at ${c.t} s${c.sniff ? ', sniffing' : ''}: ${['draws', 'tris', 'passes', 'px_x', 'tex_mb', 'gpu_mb'].map(k => `${k} ${c[k]}`).join(', ')}`);
    for (const k of ['draws', 'tris', 'passes', 'px_x', 'tex_mb', 'gpu_mb']) { if (!counts.length || counts.some(c => !(+c[k] > 0))) { fail(`${tag}: ${k} was not counted`); continue; } const v = counts.map(c => +c[k]).sort((x, y) => y - x), h = v[1] ?? v[0], m = L.reduce((a, q) => Math.max(a, q[k] || 0), 0); (h > m ? fail : ok)(`${tag}: ${k} ${h} (the second heaviest of ${v.length} frames), the story's heaviest beat is allowed ${m}`); }
  }
  if (!PAGE) await b.close(); console.log(bad ? `${bad} failure(s)` : 'dogday_play: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
