// The dog's day in the page (web/game/dogday.js, dogstage.js; docs/DOG_DAY.md): the five minutes at 17:00 walked by a
// stand-in on the walk's own ways, the story's Akita put where he is, until the playable dog drives the same bus. He goes by
// greed: to whatever has caught him, and one thing done about it. Fails if:
//   - more than 15 s go by without a beat that somebody or something in the street played near him;
//   - more than one beat in ten finds nobody to play it;
//   - an event of the twelve is never begun by the end (named; a note, not a failure, where its hour or place was missed);
//   - more than ten people are made for it, or anything it made is left in the street afterwards;
//   - the page throws.
// Stills at the beats named in SHOTS (or the first eight with a line), out_dir/<desk|phone>-<event>-<part>.png.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
// The page takes minutes to load here and a stretch of it a minute to play, so a page can be kept and played again with the
// scripts as they are now: KEEP=1 leaves it open (its job goes on until it is stopped), and PAGE=1 plays in the one kept.
//   JOB_LIGHT=1 tools/job.sh run dogpage -- env KEEP=1 xvfb-run -a node tools/dogday_play.js <out_dir> [WxH]
//   PAGE=1 SECS=60 node tools/dogday_play.js <out_dir> [WxH] [seed]     (FROM=17:20 begins later)
// DO=glove:take,pigeons:bark plays those events only, and that done about each.
//   tools/job.sh run dogday -- xvfb-run -a node tools/dogday_play.js <out_dir> [WxH] [seed]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, OUT = '/tmp/dogday', size = '1440x900', seed = '1'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desk', PORT = process.env.PORT || 8800;
const SHOTS = (process.env.SHOTS || '').split(',').filter(Boolean), SECS = +(process.env.SECS || 300);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const KEEP = process.env.KEEP === '1', PAGE = process.env.PAGE === '1', CDP = process.env.CDP || '9333';
  const b = PAGE ? await chromium.connectOverCDP(`http://127.0.0.1:${CDP}`) : await chromium.launch({ headless: false, args: [...(KEEP ? [`--remote-debugging-port=${CDP}`] : []), '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = PAGE ? b.contexts().find(c => c.pages().some(q => q.url().includes(`:${PORT}/`))) : await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  let bad = 0; const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  if (!PAGE) await ctx.addInitScript(tier => { try { localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('oe3d-telemetry', 'off'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } window.__happenOff = true; }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = PAGE ? ctx.pages().find(q => q.url().includes(`:${PORT}/`)) : await ctx.newPage(); let threw = 0;
  p.on('pageerror', e => { if (threw++ < 5) fail(`pageerror: ${String(e.stack || e).slice(0, 400)}`); });
  p.on('crash', () => { console.log('FAIL the page crashed'); process.exit(1); });
  p.on('console', m => { if (/dogbus|dogday|dogstage/i.test(m.text())) console.log(`(page: ${m.text().slice(0, 300)})`); });
  if (!PAGE) await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on') && window.__game; }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 }).catch(() => fail('the ground of the crossing never came'));
  if (KEEP) { console.log('ok   the page is in and kept: PAGE=1 plays in it'); await new Promise(() => {}); }
  for (const f of ['dogbus', 'dogday', 'dogstage']) await p.addScriptTag({ url: `game/${f}.js?${Date.now()}` });
  await p.evaluate(async ([seed, secs, from, only]) => {
    if (window.__dd) { try { window.__dd.day.end(); window.__dd.stage.end(); } catch (e) { /* half made */ } window.__dd.akita.remove(); } // (one cut off before its end, in a page that is kept)
    const g = window.__game, THREE = window.THREE, data = await (await fetch(`data/shibuya/dogday.json?${Date.now()}`)).json();
    const DO = Object.fromEntries(only.split(',').filter(Boolean).map(q => q.split(':'))); if (only) { data.events = data.events.filter(e => DO[e.id]); data.glances = []; }
    const W3 = (x, y, z) => new THREE.Vector3(x, z, -y), v = new THREE.Vector3();
    let s = seed * 7919; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let q = Math.imul(s ^ (s >>> 15), 1 | s); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
    const bus = OEDogBus.create(), dog = bus.dog, c = g.camera, floor = (x, y, z) => { const f = g.nav.floorAt(x, y, z + 0.6); return f ? f.z : g.nav.terrain(x, y); };
    const inFrame = (x, y, z) => { v.set(x, z, -y).project(c); return Math.abs(v.x) < 1.02 && Math.abs(v.y) < 1.02 && v.z < 1; };
    const scr = g.junctions.J.find(j => j.scramble), hm = q => { const [h, m] = q.split(':').map(Number); return h * 60 + m; };
    const stage = OEDogStage.create({ THREE, world: g.world, W: W3, el: document.getElementById('game-stage'), bus, clock: () => g.clock.min, sees: inFrame, see: (x, y, z, o) => g.marks.see(x, y, z, o),
      seen: (x, y, z) => !g.nav.col.pick(c.position.x, -c.position.z, c.position.y, x, y, z),
      walkable: (x, y) => { const t0 = g.nav.terrain(x, y), f = g.nav.floorAt(x, y, t0 + 1.5), z = f ? f.z : t0, w = g.nav.walk(x, y, z + 0.6, true); return w.ok && Math.abs(w.z - z) < 0.3 && (!g.nav.carriageway || g.nav.carriageway(x, y) === false) ? z : null; },
      ground: floor, figure: (a, at) => g.storyFigure(a, at), ready: k => !!g.peopleLib.tpl[k], load: k => { Promise.resolve(g.peopleLib.require(k)).catch(e => console.warn(`dogstage: ${k}`, e)); },
      crowd: g.crowd, locals: () => g.locals(), regulars: () => g.regulars(), stray: () => g.stray, loose: () => g.loose(), walkOn: () => !!scr && scr.ph === 3 && scr.st === 'g', A: () => window.OEAudio });
    const START = hm(from || data.clock.start); g.clock.min = START; g.clock.own = true;
        const D = window.__dd = { bus, stage, data, t: 0, beats: [], shots: [], done: false, most: 0, path: null };
    const day = D.day = OEDogDay.create({ bus, data, clock: () => g.clock.min, near: stage.near, here: stage.here, play: b => { const m = stage.state().missed.length; stage.play(b); D.beats.push(Object.assign({ missed: stage.state().missed.length > m, d: Math.hypot(b.at[0] - dog.x, b.at[1] - dog.y) }, b)); if (b.line || b.part === 'catch') D.shots.push(D.beats.length - 1); } });
    const gd = g.G.story.episodes.map(e => e.guide).find(q => q && q.model), akita = D.akita = g.makeGuide(gd);
    const loop = [[378, -1044], [392, -1036], [402, -1030], [390, -1022], [364, -986], [364, -974], [346, -976], [338, -1006], [368, -1056]];
    // (stepped here and nowhere else, and drawn only for a still: a drawn frame costs ten steps on a software renderer)
    g.hold(true); if (!g.renderer.__draw) g.renderer.__draw = g.renderer.render; D.draw = on => { g.renderer.render = on ? g.renderer.__draw : () => {}; }; D.draw(false);
    g.spawn([378, -1044]); dog.x = 378; dog.y = -1044; let to = null, way = [], wait = 0, acted = '', pace = 1.6;
    const go = q => { const r = g.ways.walk({ x: dog.x, y: dog.y, z: dog.z }, { x: q[0], y: q[1] }); way = r && r.pts.length > 1 ? r.pts.slice(1).map(k => [k[0], k[1]]) : []; to = way.length ? q : null; if (!to) wait = 1; };
    const RATE = (hm(data.clock.end) - hm(data.clock.start)) / data.clock.secs; // minutes of the street a second
    D.step = (dt = 0.1) => {
      const on = day.state().on;
      if (on && !on.out && acted !== on.id) {
        const d = Math.hypot(on.at[0] - dog.x, on.at[1] - dog.y);
        if (d > 1.7 && !(D.aim === on.id && !way.length && wait <= 0) && D.aim !== on.id) { D.aim = on.id; go(on.at); pace = 3; }
        const th = DO[on.id] === 'take' && bus.things.find(q => q.whose === data.events.find(e => e.id === on.id).who);
        if (th && Math.hypot(th.at[0] - dog.x, th.at[1] - dog.y) > 0.8) { if (D.aim === on.id) { if (!way.length) way = [[th.at[0], th.at[1]]]; } } // (right up to what he takes)
        else if (d < 2.4 || (D.aim === on.id && !way.length && d < 5)) { const e = data.events.find(q => q.id === on.id), k = Object.keys(e.does); let a = DO[e.id] || k[Math.floor(rnd() * k.length)]; way = []; if (a === 'knock') a = e.thing === 'board1' ? 'dash' : 'knock'; if (a === 'take') { if (!bus.take()) wait = 3; } else if (a === 'stay' || a === 'come') wait = 3.2; else { bus.did(a, { id: e.thing }); if (a === 'sit') wait = 4; } acted = on.id; }
      } else if (on && on.out && only) { way = way.length > 1 ? [] : way; } // (played one by one: he stays to see it)
      else if (!way.length && (wait -= dt) <= 0) { go(loop[Math.floor(rnd() * loop.length)]); pace = 1.6; }
      if (dog.mouth && rnd() < dt / 9) bus.drop();
      if (way.length) { const q = way[0], dx = q[0] - dog.x, dy = q[1] - dog.y, d = Math.hypot(dx, dy), st = pace * dt; dog.h = Math.atan2(dx, dy); if (d <= st) { dog.x = q[0]; dog.y = q[1]; way.shift(); } else { dog.x += dx / d * st; dog.y += dy / d * st; } dog.speed = pace; if (dog.sit) bus.did('up'); } else dog.speed = 0;
      dog.z = floor(dog.x, dog.y, g.player.z);
      g.player.x = dog.x - Math.sin(dog.h) * 0.01; g.player.y = dog.y; g.player.z = dog.z; g.player.h = dog.h; g.player.rig.root.visible = false;
      akita.place(dog.x, dog.y, Math.PI / 2 - dog.h, true);
      if (dog.mouth && dog.mouth.obj) dog.mouth.obj.position.copy(W3(dog.x + Math.sin(dog.h) * 0.5, dog.y + Math.cos(dog.h) * 0.5, dog.z + 0.45));
      g.frame(dt); g.clock.min = START + D.t * RATE; akita.tick(dt);
      D.t += dt; day.tick(dt); stage.tick(dt, false); g.player.rig.root.visible = false;
      const st = stage.state(); D.most = Math.max(D.most, st.lent + st.made.length);
      return D.t >= secs;
    };
    // the camera at a dog's height behind him, turned to what is going on
    D.look = at => { const a = Math.atan2(at[0] - dog.x, at[1] - dog.y), e = [dog.x - Math.sin(a - 0.35) * 2.6, dog.y - Math.cos(a - 0.35) * 2.6]; c.position.copy(W3(e[0], e[1], dog.z + 1.05)); c.lookAt(W3(dog.x + (at[0] - dog.x) * 0.6, dog.y + (at[1] - dog.y) * 0.6, dog.z + 0.95)); c.updateMatrixWorld(); };
  }, [+seed, SECS, process.env.FROM || '', process.env.DO || '']);
  // walked in slices, a still where one is asked for
  let end = false, seen = 0, n = 0; const t0 = Date.now();
  while (!end) {
    const r = await p.evaluate(seen => { const D = window.__dd; let end = false; const t = performance.now(); while (!end && D.beats.length === seen && performance.now() - t < 1500) end = D.step(0.1); return { end, n: D.beats.length, t: D.t, b: D.beats.slice(seen).map(b => ({ e: b.event, p: b.part, line: b.line, cue: b.cue })) }; }, seen).catch(e => { fail(`a step threw: ${String(e).slice(0, 500)}`); return { end: true, n: seen, b: [] }; });
    end = r.end; seen = r.n;
    for (const q of r.b) { const name = `${q.e}-${q.p}`; if (SHOTS.length ? SHOTS.includes(name) : q.line && n < 8) {
      n++;
      await p.evaluate(() => { const D = window.__dd; for (let i = 0; i < 6; i++) D.step(0.1); const b = D.beats[D.beats.length - 1]; D.draw(true); const cat = b.event === 'calico' && window.__game.stray.cat; D.look(cat ? [cat.x, cat.y] : b.at); D.stage.tick(0.001, false); });
      await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/${tag}-${name}-${seen}.png`, timeout: 120000 }).catch(() => console.log(`(no still ${name})`));
      await p.evaluate(() => window.__dd.draw(false));
    } }
  }
  const R = await p.evaluate(() => { const D = window.__dd; const o = { t: D.t, beats: D.beats, most: D.most, state: D.day.state(), stage: D.stage.state(), all: D.data.events.map(e => e.id) }; D.day.end(); D.stage.end(); D.akita.remove(); D.draw(true); window.__game.hold(false); const left = []; window.__game.world.traverse(q => { if (/^dogday/.test(q.name || '')) left.push(q.name); }); o.left = left; o.after = D.stage.state(); return o; });
  const got = R.beats.filter(b => !b.missed); let gap = 0, at = 0, prev = 0; for (const s of [...got.map(b => b.t), R.t]) { if (s - prev > gap) { gap = s - prev; at = prev; } prev = s; }
  for (const b of R.beats) console.log(`     ${b.t.toFixed(1).padStart(6)}  ${b.event}.${b.part}  ${b.cue || ''}${b.missed ? '  NOBODY' : ''}  ${b.d.toFixed(0)} m`);
  (gap > 15 && !process.env.DO ? fail : ok)(`${tag}: the longest silence ${gap.toFixed(1)} s, from ${at.toFixed(0)} s (${got.length} beats played in ${R.t.toFixed(0)} s; ${Math.round((Date.now() - t0) / 1000)} s of the wall's)`);
  const miss = R.beats.length - got.length; (miss > R.beats.length / 10 ? fail : ok)(`${tag}: ${miss} of ${R.beats.length} beats found nobody to play them`);
  const begun = new Set(R.beats.map(b => b.event)), not = R.all.filter(e => !begun.has(e)); console.log(`${not.length ? 'note' : 'ok  '} ${tag}: ${R.all.length - not.length} of ${R.all.length} events begun${not.length ? `; not: ${not.join(', ')}` : ''}`);
  (R.most > 10 ? fail : ok)(`${tag}: ${R.most} people held for it at the most, ${R.stage.pictures} pictures taken of him`);
  (R.left.length || R.after.lent || R.after.made.length ? fail : ok)(`${tag}: nothing left in the street afterwards${R.left.length ? `: ${R.left.join(', ')}` : ''}`);
  await (PAGE ? Promise.resolve() : b.close()); console.log(bad ? `${bad} failure(s)` : 'dogday_play: all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
