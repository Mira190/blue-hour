// The dog's toy played (web/game/dog.js, ?dog=1; docs/DOG.md): a hand that knows the way turns him in the open, runs him
// through the crossing's crowd, takes the glove, is chased, stands and teases, runs on, and lets go of it. It steps the page's own frames
// at 30 a second of the game's time, draws only the ones it keeps, and exits 1 where the toy breaks one of its promises:
//   turned a right angle at a run within 0.45 s; in 30 s through the crowd never held up over 0.3 s by anybody, nobody thrown aside, under a second against a leg; the chase
//   never nearer than 0.6 m, and never lost while he waits for them; the glove back in its owner's hand at the end.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/dog_play.js out_dir [WxH]        FILM=1: every frame of it kept, and made into out_dir/dog.mp4
//   ATTACH=9222: on the page a browser with that debugging port has open already (KEEP=9222 opens one and leaves it), with
//   dog.js as it is now put in the place of the one it runs: a change to it is played in seconds, not after a load.
//   ONLY=turn,crowd,theft,pet: those parts. LANG_=zh: the words. COST=1: what a frame at his height draws
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { skip } = require('./draw_skip');
const { execFileSync } = require('child_process');
const least = (L, k) => L.reduce((m, q) => Math.min(m, q[k]), Infinity), most = (L, k) => L.reduce((m, q) => Math.max(m, q[k]), 0);
const [,, out = '/tmp/dog', size = '1440x900'] = process.argv;
const ONLY = (process.env.ONLY || 'turn,crowd,theft,pet').split(','), FILM = !!process.env.FILM;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  fs.mkdirSync(out, { recursive: true });
  const at = process.env.ATTACH, b = at ? await chromium.connectOverCDP(`http://127.0.0.1:${at}`) : await chromium.launch({ headless: !process.env.DISPLAY, args: [...(process.env.KEEP ? [`--remote-debugging-port=${process.env.KEEP}`] : []), '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = at ? b.contexts()[0].pages()[0] : await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  const fails = [], fail = m => { fails.push(m); console.log('FAIL', m); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)} ${(e.stack || '').split('\n').slice(1, 3).join(' | ').slice(0, 260)}`));
  if (!at) await p.addInitScript(t => {
    try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, o) { return get.call(this, type, /webgl/.test(type) ? Object.assign({}, o, { preserveDrawingBuffer: true }) : o); };
    window.__n = { calls: 0, tris: 0 };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = WebGL2RenderingContext.prototype[k]; WebGL2RenderingContext.prototype[k] = function (...a) { window.__n.calls++; window.__n.tris += (/Elements/.test(k) ? a[1] : a[2]) / 3 * (/Instanced/.test(k) ? a[a.length - 1] : 1); return f.apply(this, a); }; }
  }, process.env.TIER || (phone ? 'low' : 'medium'));
  const plain = p.screenshot; if (!at) await skip(p, 1e9); p.screenshot = plain; // (whole() would wait for frames that stand still here)
  // (not a frame drawn but those kept, __step)
  const t0 = Date.now(), say = m => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
  if (!at) await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=${process.env.LANG_ || 'en'}${process.env.Q || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'game', 'dog.js'), 'utf8');
  if (at) await p.evaluate(src => { const g = window.__game, D = g.dogPlay; (0, eval)(src); D.swap(window.OEDog); }, src);
  await p.waitForFunction("window.__game || /could not/.test((document.getElementById('g-load-msg') || {}).textContent)", null, { timeout: 600000, polling: 500 });
  if (!await p.evaluate(() => !!window.__game)) { console.log('FAIL the page did not start'); process.exit(1); }
  await p.waitForFunction('window.__game && window.__game.dogPlay && window.__game.dogPlay.on && window.__game.dogPlay.dog.ready', null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => window.__game.peopleLib.tpl.R_Business_Female_04_f003, null, { timeout: 300000, polling: 500 }).catch(() => fail('her model did not come'));
  await p.waitForFunction(() => window.__game.dogPlay.state.upMs, null, { timeout: 300000, polling: 100 }); say(`on the street, the dark lifted after ${await p.evaluate(() => window.__game.dogPlay.state.upMs)} ms`);
  await p.evaluate(() => {
    if (!window.__frames) { window.__frames = { cbs: [], t: performance.now() }; window.requestAnimationFrame = cb => { window.__frames.cbs.push(cb); return window.__frames.cbs.length; }; }
    // one frame of the page, 1/30 s; hand: { to: [x, y], push } or { dir (from the way he faces), push }
    window.__step = (hand, draw) => {
      const g = window.__game, d = g.dogPlay, F = window.__frames; let x = 0, y = 0;
      if (hand) { const a = hand.to ? Math.atan2(hand.to[0] - g.player.x, hand.to[1] - g.player.y) : hand.dir, r = a - g.cam.yaw; x = Math.sin(r) * hand.push; y = Math.cos(r) * hand.push; }
      g.stick(x, y); window.__draw.on = draw; F.t += 1000 / 30; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t);
      let near = 99, shoved = 0; const was = window.__was || new Map(), now = new Map(); for (let i = 0; i < g.crowd.active; i++) { const p = g.crowd.P[i]; if (p.line >= 0 || p.pz) { const x = p.rx ?? p.x, y = p.ry ?? p.y, e = Math.hypot(x - g.player.x, y - g.player.y); near = Math.min(near, e); if (e < 2.5) { const w = was.get(p); if (w) shoved = Math.max(shoved, Math.hypot(x - w[0], y - w[1]) * 30); now.set(p, [x, y]); } } }
      window.__was = now; return { near, shoved, x: g.player.x, y: g.player.y, v: d.state.v, h: d.state.h, gap: d.state.gap, owner: d.state.owner, mouth: d.state.mouth };
    };
  });
  await p.waitForFunction(() => window.__frames.cbs.length, null, { timeout: 60000, polling: 100 });
  if (process.env.KEEP) { say('kept open'); await new Promise(() => {}); }
  let film = 0, shots = 0;
  const still = async name => { for (let k = 0; k < 6; k++) { await p.evaluate(() => window.__step(window.__hand || null, true)); await p.waitForTimeout(200); } /* (four: what comes into view is compiled as it is first drawn, and drawn whole the frame after) */ await p.waitForTimeout(300); await p.evaluate(() => { for (let i = 0; i < 2; i++) window.__step(window.__hand || null, true); }); await p.screenshot({ path: path.join(out, `${String(++shots).padStart(2, '0')}-${name}.png`), timeout: 300000 }); say(`still ${name}`); };
  // play the hand for so many seconds at most; way(last, t) -> the hand, or false: there; steps in one trip to the page unless a film is kept
  const play = async (secs, way, arg = null) => {
    const n = Math.round(secs * 30);
    if (!FILM) return p.evaluate(([src, n, arg]) => { const way = (0, eval)(`(${src})`), L = []; let last = null; window.__mem = {}; for (let i = 0; i < n; i++) { const q = way(last, i / 30, window.__game, arg, window.__mem); if (q === false) break; window.__hand = q; last = window.__step(window.__hand, false); L.push(last); } return L; }, [way.toString(), n, arg]);
    const L = [];
    await p.evaluate(([src]) => { window.__way = (0, eval)(`(${src})`); window.__mem = {}; window.__last = null; }, [way.toString()]);
    for (let i = 0; i < n; i++) { const e = await p.evaluate(([i, arg]) => { const q = window.__way(window.__last, i / 30, window.__game, arg, window.__mem); if (q === false) return null; window.__hand = q; return (window.__last = window.__step(window.__hand, i % 2 === 0)); }, [i, arg]); if (!e) break; L.push(e); if (i % 2 === 0) await p.screenshot({ path: path.join(out, `f${String(film++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 82, timeout: 300000 }); }
    return L;
  };
  await play(5, () => null); await still('start'); // (the opening first: he faces the lens, and it swings round behind him)
  if (ONLY.includes('turn')) {
    const L = await play(1.6, (l, t, g, a, m) => { if (m.h == null) m.h = g.dogPlay.state.h; return { dir: m.h + (t < 0.8 ? 0 : Math.PI / 2), push: 1 }; });
    const h0 = L[23].h, i = L.slice(24).findIndex(q => Math.abs(Math.atan2(Math.sin(q.h - h0 - Math.PI / 2), Math.cos(q.h - h0 - Math.PI / 2))) < 0.17), first = L.slice(24).findIndex(q => Math.abs(q.h - h0) > 0.02);
    const up = L.findIndex(q => q.v > 4); console.log(`turn: begins ${first < 0 ? 'never' : Math.round((first + 1) * 33)} ms after the stick, a right angle in ${i < 0 ? 'never' : Math.round((i + 1) * 33)} ms at ${L[23].v.toFixed(1)} m/s; 4 m/s in ${up < 0 ? 'never' : Math.round((up + 1) * 33)} ms`);
    if (i < 0 || (i + 1) / 30 > 0.45) fail('a right angle at a run took over 0.45 s');
  }
  if (ONLY.includes('crowd')) {
    const j = await p.evaluate(() => { const j = window.__game.junctions.J.find(q => q.scramble && Math.hypot(q.x - window.__game.player.x, q.y - window.__game.player.y) < 80); return [j.x, j.y]; });
    const s0 = await p.evaluate(() => Object.assign({}, window.__game.dogPlay.state));
    // (straight at people: whoever stands thickest 4 to 10 m off, chosen again as he comes to them; round the box's middle he ran where nobody was,
    // and passed with his steering taken out)
    const run = secs => play(secs, (l, t, g, j, m) => {
      const X = g.player.x, Y = g.player.y;
      if (!m.to || t > m.until || Math.hypot(m.to[0] - X, m.to[1] - Y) < 0.8) {
        const P = g.crowd.P.slice(0, g.crowd.active).filter(p => (p.line >= 0 || p.pz) && Math.hypot(p.x - X, p.y - Y) < 14 && Math.hypot(p.x - j[0], p.y - j[1]) < 22).map(p => [p.x, p.y]);
        let best = null, n = -1; for (const q of P) { const d = Math.hypot(q[0] - X, q[1] - Y); if (d < 4 || d > 10) continue; const c = P.filter(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 2).length; if (c > n) { n = c; best = q; } }
        m.to = best || j; m.until = t + 2;
      }
      return { to: m.to, push: 1 };
    }, j);
    let L = await run(FILM ? 9 : 4); await still('crowd-1'); if (!FILM) { L = L.concat(await run(13)); await still('crowd-2'); L = L.concat(await run(13)); }
    const s = await p.evaluate(() => Object.assign({}, window.__game.dogPlay.state)), secs = L.length / 30, mean = L.reduce((a, q) => a + q.v, 0) / L.length;
    const near = await p.evaluate(() => { const g = window.__game, P = g.crowd.P; let n = 0; for (let i = 0; i < g.crowd.active; i++) if ((P[i].line >= 0 || P[i].pz) && Math.hypot(P[i].x - g.player.x, P[i].y - g.player.y) < 12) n++; return n; });
    console.log(`crowd: ${secs.toFixed(0)} s, ${mean.toFixed(1)} m/s on average, held up ${s.stuck - s0.stuck} times for ${(s.stuckT - s0.stuckT).toFixed(1)} s, against a leg ${(s.brushed - s0.brushed).toFixed(1)} s, the nearest he passed ${least(L, 'near').toFixed(2)} m, within a metre of somebody ${(L.filter(q => q.near < 1).length / 30).toFixed(1)} s, nobody by him moved faster than ${most(L, 'shoved').toFixed(1)} m/s; ${near} people within 12 m at the end`);
    if (s.stuck > s0.stuck) fail('held up in the crowd');
    if (most(L, 'shoved') > 3.2) fail('somebody was thrown out of his way'); // (15 m/s before actors.js soft)
    if (s.brushed - s0.brushed > 1) fail('he runs through legs'); // (1.4 s of 30 with his steering taken out)
    if (L.filter(q => q.near < 1).length / L.length < 0.1) fail('there was no crowd to run through');
  }
  if (ONLY.includes('pet')) {
    // (stood still where people walk: he sits, somebody comes, crouches and pets him, as long as he stays; and he runs off)
    const J = await p.evaluate(() => { const j = window.__game.junctions.J.find(q => q.scramble && Math.hypot(q.x - window.__game.player.x, q.y - window.__game.player.y) < 80); window.__acts = []; window.__game.dogPlay.bus.on('*', e => window.__acts.push(e.act + (e.by ? `:${String(e.by).split(':')[0]}` : ''))); return [j.x, j.y]; });
    await play(16, (l, t, g, j, m) => { const P = g.crowd.P.slice(0, g.crowd.active).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - g.player.x, q.y - g.player.y) < 6).length; const o = g.dogPlay.owner; return t > 2 && P > 6 && Math.hypot(o.x - g.player.x, o.y - g.player.y) > 7 ? false : { to: m.to && t < m.until ? m.to : (m.until = t + 3, m.to = (Q => { let b = null, most = 0; for (const q of Q) { const k = Q.filter(r => Math.hypot(r.x - q.x, r.y - q.y) < 5).length; if (k > most) { most = k; b = [q.x, q.y]; } } return b; })(g.crowd.P.slice(0, g.crowd.active).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - j[0], q.y - j[1]) < 26)) || j), push: 1 }; }, J); // (to where they stand thickest: out on the road at a red light there is nobody to come)
    const T = await play(24, (l, t, g) => (g.dogPlay.state.petted ? false : null)), n = await p.evaluate(() => window.__game.dogPlay.state.petted || 0);
    console.log(`petted: ${n ? `after ${(T.length / 30).toFixed(1)} s of standing still` : 'nobody came'}`); if (!n) fail(`he sat and nobody came to pet him: ${await p.evaluate(() => { const g = window.__game, d = g.dogPlay; return `asked${d.state.calls || ' nobody'}; sat ${d.state.sit}, still ${d.state.v}, her ${d.state.owner}; ${g.crowd.P.slice(0, g.crowd.active).filter(q => Math.hypot(q.x - g.player.x, q.y - g.player.y) < 9).map(q => q.state + (q.pz ? '/' + q.ph : '')).join(' ')}`; })}`);
    else {
      await play(1, () => null); await still('petted'); await play(3, () => null); await still('petted-2');
      const low = await p.evaluate(() => { const g = window.__game, V = new THREE.Vector3(); let y = 9; for (const r of [...g.dogPlay.petter ? [g.dogPlay.petter.rig()] : []]) if (r) { r.root.updateMatrixWorld(true); r.root.traverse(b => { if (b.isBone && /_Head$/.test(b.name)) { b.getWorldPosition(V); y = V.y - g.player.z; } }); } return y; });
      console.log(`their head is ${low.toFixed(2)} m over the ground`); if (!(low < 1.25)) fail('whoever pets him has not crouched');
      await play(0.5, (l, t, g) => ({ dir: g.dogPlay.state.h, push: 0.4 })); await still('off-again'); await play(3, () => null);
    }
    // (his nose down, by the key as a hand holds it, and up again as it is let go; at a walk meanwhile)
    await p.keyboard.down('KeyQ'); const N = await play(1.2, (l, t, g) => ({ dir: g.dogPlay.state.h, push: 1 })); await still('sniff'); await p.keyboard.up('KeyQ');
    const after = await p.evaluate(() => window.__game.dogPlay.bus.dog.sniff); if (N[N.length - 1].v > 1.8 || after) fail(`sniffing: ${N[N.length - 1].v.toFixed(1)} m/s with his nose down, ${after ? 'and it stayed down' : ''}`);
    const acts = await p.evaluate(() => window.__acts.join(' ')); console.log(`said on the bus: ${acts}`); if (n && !/sit.*petted.*up.*shake.*sniff( up)? unsniff/.test(acts)) fail('the bus did not hear him sit and be petted');
  }
  if (ONLY.includes('theft')) {
    const toOwner = (l, t, g) => { const o = g.dogPlay.owner, d = Math.hypot(o.x - g.player.x, o.y - g.player.y); return d < 1.3 ? false : { to: [o.x, o.y], push: d < 3 ? 0.5 : 1 }; };
    await play(12, toOwner); await p.evaluate(() => { window.__hand = null; window.__said = []; window.__game.dogPlay.bus.on('*', e => window.__said.push(e.act)); }); await still('before');
    await p.evaluate(() => window.__game.dogPlay.mouth()); if (await p.evaluate(() => window.__game.dogPlay.state.mouth) !== 'glove') fail('the glove was not taken');
    await play(0.7, () => null); await still('taken');
    const j = await p.evaluate(() => { const j = window.__game.junctions.J.find(q => q.scramble && Math.hypot(q.x - window.__game.player.x, q.y - window.__game.player.y) < 80); return [j.x, j.y]; });
    const loop = (l, t, g, j, m) => { const P = [[0, 0], [9, 4], [0, 9], [-9, 2], [-2, -7]]; m.i = m.i || 0; const to = [j[0] + P[m.i][0], j[1] + P[m.i][1]]; if (Math.hypot(to[0] - g.player.x, to[1] - g.player.y) < 2.2) m.i = (m.i + 1) % P.length; const gap = g.dogPlay.state.gap; return { to, push: gap > 7 ? 0.5 : 0.9 }; };
    const C = await play(5, loop, j); await still('chase'); C.push(...await play(5, loop, j));
    const T = await play(12, l => (l && l.gap < 1.4 ? false : null)); /* (she may be getting her breath: until she has come) */ await still('tease');
    // (her head goes towards what she bends for: it went back from it, in a film, with every number right)
    const lean = () => p.evaluate(() => { const o = window.__game.dogPlay.owner, V = new THREE.Vector3(), at = {}; o.rig.root.updateMatrixWorld(true); o.rig.root.traverse(b => { if (b.isBone && /(_Head|_Pelvis|_R_Hand)$/.test(b.name)) { b.getWorldPosition(V); at[b.name.slice(-4)] = [V.x, -V.z]; } }); const y = o.yaw || 0; const on = q => (q[0] - at.lvis[0]) * Math.sin(y) + (q[1] - at.lvis[1]) * Math.cos(y); return [on(at.Head), on(at.Hand)]; });
    let far = -9, hand = -9; for (let i = 0; i < 16; i++) { await play(0.2, () => null); const [k, q] = await lean(); hand = Math.max(hand, q); if (k > far) { far = k; if (k > 0.3 && !lean.shot) { lean.shot = true; await still('reach'); } } }
    console.log(`she bends ${far.toFixed(2)} m forward at the head, ${hand.toFixed(2)} at the hand`); if (hand < 0.35) fail('her hands do not go out to him'); if (far < 0.25) fail('she does not bend towards him');
    const gaps = C.map(q => q.gap), low = least(C.concat(T), 'gap');
    console.log(`chase: the gap ${gaps.slice().sort((a, b) => a - b)[gaps.length >> 1].toFixed(1)} m at the median, ${most(C, 'gap').toFixed(1)} at most; standing still, ${T[T.length - 1].gap.toFixed(1)} m after ${(T.length / 30).toFixed(1)} s; never nearer than ${low.toFixed(2)}`);
    if (low < 0.6) fail('caught'); if (T[T.length - 1].gap > 3.5) fail('did not come to him where he stood');
    // (left behind: away from her at a full run, till she stops for breath)
    await play(16, (l, t, g, j, m) => { if (g.dogPlay.state.puffs) return false; const P = [[0, 0], [12, 6], [-12, 6], [-4, -12]]; m.i = m.i || 0; let to = [j[0] + P[m.i][0], j[1] + P[m.i][1]]; const o = g.dogPlay.owner; if (Math.hypot(to[0] - g.player.x, to[1] - g.player.y) < 2.5) { m.i = [0, 1, 2, 3].filter(i => i !== m.i).sort((a, b) => Math.hypot(j[0] + P[b][0] - o.x, j[1] + P[b][1] - o.y) - Math.hypot(j[0] + P[a][0] - o.x, j[1] + P[a][1] - o.y))[0]; to = [j[0] + P[m.i][0], j[1] + P[m.i][1]]; } return { to, push: 1 }; }, j);
    await play(1, (l, t, g) => (t < 0.4 ? { to: [g.dogPlay.owner.x, g.dogPlay.owner.y], push: 0.4 } : null)); await still('out-of-breath');
    await play(1.4, () => null); await still('looks-for-him'); await play(1, () => null);
    if (!await p.evaluate(() => window.__game.dogPlay.state.puffs)) fail('left behind, she never stopped for breath');
    C.push(...await play(2.5, loop, j)); await p.evaluate(() => window.__game.dogPlay.mouth());
    await play(1.6, (l, t, g, a, m) => { if (m.h == null) m.h = g.dogPlay.state.h; return { dir: m.h, push: 0.5 }; }); await play(1.2, () => null); await still('let-go');
    // (never picked up before it can be seen: the lens round, and he looking back)
    await play(8, (l, t, g) => (g.dogPlay.state.owner === 'pick' && g.dogPlay.state.ownT > 0.6 ? false : null)); await still('picking-up');
    if (!await p.evaluate(() => window.__game.dogPlay.state.pickSeen)) fail('the glove was picked up unseen');
    await play(3, () => null); await still('back');
    const s = await p.evaluate(() => Object.assign({}, window.__game.dogPlay.state)); console.log(`back: ${s.owner}, ${s.returns} returned, ${s.thefts} taken`);
    const said = await p.evaluate(() => { window.__game.dogPlay.bark(); return window.__said.join(' '); }); console.log(`said on the bus: ${said}`); if (!/take.*dash.*drop.*bark/.test(said)) fail('the bus did not hear what he did');
    if (!s.returns) fail('the glove did not go back to its owner');
    // (stood still with it, he loses it, and she gives him the next thing to do: off with it, and calling him; and he can have it again)
    await play(12, toOwner); await p.evaluate(() => window.__game.dogPlay.mouth()); const G = await play(20, () => (window.__game.dogPlay.state.grabs ? false : null)); await still('she-has-it');
    const D = await play(12, () => (window.__game.dogPlay.state.dares ? false : null)); await still('dares-him'); const e = await p.evaluate(() => ({ grabs: window.__game.dogPlay.state.grabs || 0, dares: window.__game.dogPlay.state.dares || 0, m: window.__game.dogPlay.state.mouth }));
    console.log(`stood still with it: ${e.grabs ? `she has it back after ${(G.length / 30).toFixed(1)} s` : 'she never got it'}; ${e.dares ? `and calls him ${(D.length / 30).toFixed(1)} s later, ${D[D.length - 1].gap.toFixed(1)} m off` : 'and nothing more'}`);
    if (!e.grabs || e.m || !e.dares) fail('stood still with it, there was nothing more to do'); await play(12, toOwner); if (await p.evaluate(() => { window.__game.dogPlay.mouth(); return window.__game.dogPlay.state.mouth; }) !== 'glove') fail('it could not be taken a second time');
    // (stood still with it, the lens stands too: following her to a place at its own right it went round him for ever, seen in a film)
    // (she has it back once more, and he takes it from her in the same moment, before she is off)
    await play(20, () => (window.__game.dogPlay.state.grabs > 1 ? false : null)); await play(3, (l, t, g) => { const d = g.dogPlay, o = d.owner; if (d.state.mouth) return false; d.mouth(); return d.state.mouth ? false : { to: [o.x, o.y], push: 1 }; }); if (await p.evaluate(() => window.__game.dogPlay.state.mouth) !== 'glove') fail('he could not take it back at once');
    await play(5, (l, t, g, a, m) => { if (m.y != null) window.__turned = (window.__turned || 0) + Math.atan2(Math.sin(g.cam.yaw - m.y), Math.cos(g.cam.yaw - m.y)); m.y = g.cam.yaw; return null; }); const turned = await p.evaluate(() => Math.abs(window.__turned || 0)); console.log(`the lens turned ${turned.toFixed(1)} rad in 5 s of standing`); if (turned > 3.3) fail('the lens goes round and round');
  }
  if (process.env.COST) { const c = await p.evaluate(() => { window.__n = { calls: 0, tris: 0 }; window.__step(null, true); return window.__n; }); console.log(`cost: ${c.calls} draws, ${(c.tris / 1e6).toFixed(2)} M triangles a frame, ${await p.evaluate(() => window.__game.quality ? window.__game.quality.name : '')}`); }
  if (!at) await b.close();
  if (FILM) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '15', '-i', path.join(out, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', path.join(out, 'dog.mp4')]); for (const f of fs.readdirSync(out)) if (/^f\d{5}\.jpg$/.test(f)) fs.unlinkSync(path.join(out, f)); say('dog.mp4'); }
  console.log(fails.length ? `dog_play: ${fails.length} failed` : 'dog_play: ok');
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
