// A night behind the counter in Nonbei Yokocho (web/game/nonbei.js, pastimes.js; docs/BAR.md), played as a person would:
// by the keys on a desktop, by touch on a phone. Sets out on the walk from the title, goes to the bar's door in the lane
// by the tracks, and plays the whole night through. Fails if:
//   - the door is not built within its load_m, stands off the ground (its sill more than 4 cm from the floor before it),
//     is not against its building as walked (the solid 15 cm behind it, the paving within 0.9 m out) or as drawn (a ray
//     level with the paving from the lane finds the city's own front within 25 cm of it); the lane's lanterns not hung;
//   - before it, facing it, nothing offers to mind the bar;
//   - the shutter does not go up, the lantern is not lit, the bar is not drawn in the street's place;
//   - any step of the night offers no button to go on (a dead end), or takes longer than it should;
//   - a customer does not come in, sit (where the city's people have loaded: their hips on the stool), take a towel and a
//     dish, be served what they asked (a highball poured to its lines, sake lifted at the warmth they asked) and told
//     how it came out, tell their story with its two choices, and leave;
//   - no train goes by in the night;
//   - last orders, the shutter down and the envelope do not pay into the walk's purse (¥6,000 and what was left), the
//     night is not kept, or the walk is not handed back with the shutter down;
//   - walked away past half as far again as load_m, the bar is not let go; the page reports an error.
// STILLS=1: stills of the lane, the shutter, the lantern, the bar, each customer, the drinks, the train, the close.
//   xvfb-run -a node tools/bar_play.js [out] [WxH] [hour]      (SKY=rain for the rain on the door's glass)
const { chromium } = require('playwright');
const { worldWait } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const fs = require('fs');
const [,, out = '/tmp/bar-play', size = '1440x900', hour = '21:10'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('bar-once')) { sessionStorage.setItem('bar-once', '1'); localStorage.removeItem('bh.bar.v1'); localStorage.removeItem('bh.purse.v1'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /nonbei|bar:/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`;
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(([h, w]) => window.__game.walkStart({ t: h, w }), [hour, process.env.SKY || 'clear']).catch(() => p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hour));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); });
  // the bar's own time stepped from here (pastimes.update, which the page calls only from its drawn frames: __game.frame does
  // not move a room's clock, and a slow runner draws slowly), n steps of dt; returns the bar's clock
  const tick = (n = 10, dt = 0.05) => G(([n, dt]) => { const P = window.__game.pastimes; for (let i = 0; i < n; i++) P.update(dt); const s_ = P.bar.state; return s_ ? s_.clock : null; }, [n, dt]);
  const still = async name => { if (!process.env.STILLS) return; await frames(3, 0.03); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  const btns = () => G(() => [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent.trim()));
  const tapBtn = async i => { const L = p.locator('#gp-acts .btn'); if (i < 0 || i >= await L.count()) return false; const bb = await L.nth(i).boundingBox({ timeout: 5000 }).catch(() => null); if (!bb) return false; if (phone) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await L.nth(i).click(); return true; };
  // a press as a person makes it: a key on a desktop (E for the first button, 1-3 for an answer), a tap on a phone
  const press = async (i = 0) => { if (phone) return tapBtn(i); await p.keyboard.press(i === 0 ? 'KeyE' : `Digit${i + 1}`); return true; };
  const S = () => G(() => window.__game.pastimes.bar.state);
  const prompt = async () => { if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) { await p.touchscreen.tap(pr.x + pr.width / 2, pr.y + pr.height / 2); return; } await G(() => { const a = window.__game.currentAction(); if (a) a.act(); }); } else await p.keyboard.press('KeyE'); };
  const ready = () => worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => r.met || fail(`the walk never came to rest (a talk or a shot still up) in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''}): ${r.why}`));

  // ---- the door: built as you come near, on the ground, against its building as walked and as drawn; the lane hung
  const d = await G(async () => {
    const g = window.__game, P = g.pastimes, id = 'bar';
    for (let i = 0; i < 300 && !(P.sites().find(q => q.id === id) || {}).at; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    let q = P.sites().find(s => s.id === id); if (!q || !q.at) return { why: 'no place for it' };
    g.spawn([q.at[0] + q.n[0] * 1.2 + q.d[0] * 4, q.at[1] + q.n[1] * 1.2 + q.d[1] * 4]);
    for (let i = 0; i < 400 && !(q = P.sites().find(s => s.id === id)).built; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    if (!q.built) return { why: 'not built' };
    const fl = g.nav.floorAt(q.at[0] + q.n[0] * 0.6, q.at[1] + q.n[1] * 0.6, q.z + 0.5);
    const behind = g.nav.walk(q.at[0] - q.n[0] * 0.15, q.at[1] - q.n[1] * 0.15, q.z, true);
    const T = window.THREE, rc = new T.Raycaster(), hits = [], names = [];
    const mine = new Set(); g.world.traverse(m => { if (/^pastime_/.test(m.name)) m.traverse(c => mine.add(c)); });
    const meshes = []; let cells = false; const gone = [];
    g.world.traverse(m => {
      if (!m.isMesh || mine.has(m) || m.isSkinnedMesh || (m.material && m.material.transparent) || !m.geometry || !m.geometry.attributes.position) return;
      for (let o = m; o; o = o.parent) if (!o.visible) return;
      if (m.geometry.attributes.position.array) meshes.push(m);
      else if (m.geometry.boundingSphere && !isFinite(m.geometry.boundingSphere.radius)) cells = true;
      else if (m.geometry.boundingBox) gone.push(new T.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
    });
    // (from 1.8 m out in the lane, which is narrow: a ray level with the paving, back along -n to the front)
    for (const [along, h] of [[-0.4, 0.6], [0, 1.6], [0.4, 0.6], [0, 2.1]]) {
      const x = q.at[0] + q.n[0] * 1.8 + q.d[0] * along, y = q.at[1] + q.n[1] * 1.8 + q.d[1] * along;
      rc.set(new T.Vector3(x, q.z + h, -y), new T.Vector3(-q.n[0], 0, q.n[1])); rc.far = 5;
      const hit = rc.intersectObjects(meshes, false)[0];
      const hb = new T.Vector3(), blind = !hit && ((cells && behind && !behind.ok) || gone.some(bx => rc.ray.intersectBox(bx, hb) && hb.distanceTo(rc.ray.origin) < 5));
      hits.push(hit ? +(1.8 - hit.distance).toFixed(2) : blind ? 'gpu' : null); if (hit && !names.includes(hit.object.name)) names.push(hit.object.name || hit.object.type);
    }
    let walkable = null; for (let k = 0; k <= 30 && walkable == null; k++) { const w = g.nav.walk(q.at[0] + q.n[0] * k * 0.1, q.at[1] + q.n[1] * k * 0.1, q.z, true); if (w && w.ok) walkable = +(k * 0.1).toFixed(1); }
    const B = P.bar, lanterns = B.ext ? B.ext.lanterns.length : 0;
    return { z: q.z, foot: fl ? +(q.z - fl.z).toFixed(3) : null, behind: !(behind && behind.ok), walkable, drawn: hits, names, lanterns };
  });
  if (d.why) { fail(`the bar's door: ${d.why}`); await b.close(); process.exit(1); }
  ok('the bar\'s door built as you came near');
  if (d.foot == null || Math.abs(d.foot) > 0.04) fail(`the bar's door stands off the ground (${d.foot} m)`); else ok(`its sill on the paving (${d.foot} m)`);
  if (!d.behind || !(d.walkable != null && d.walkable <= 0.9)) fail(`the bar's door is not against its building as walked (${JSON.stringify(d)})`); else ok(`against its building as walked: the solid behind it, the lane's paving from ${d.walkable} m out`);
  { const near = d.drawn.filter(v => typeof v === 'number');
    if (d.drawn.every(v => v === 'gpu')) ok('on its front as drawn: the city\'s building drawn by its shader from the footprint the walking grid has a solid for');
    else if (!near.length || near.some(v => v > 0.25) || near.every(v => v < -0.25)) fail(`the bar's door is not on its building's front as drawn (${JSON.stringify(d.drawn)}: ${d.names.join(', ')})`);
    else ok(`on its front as drawn (the front ${d.drawn.join(', ')} m from it)`); }
  if (!(d.lanterns >= 12)) fail(`the lane's lanterns and signs are not hung (${d.lanterns})`); else ok(`the lane hung with ${d.lanterns} lanterns and lit signs`);
  // a still of the lane from along it, the bar's front and the lanterns
  // (from the walk's own camera, the player in the lane a few doors along, facing the bar)
  await G(() => { const g = window.__game, q = g.pastimes.sites().find(s => s.id === 'bar');
    Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 1.1 - q.d[0] * 5, y: q.at[1] + q.n[1] * 1.1 - q.d[1] * 5, h: Math.atan2(q.d[0], q.d[1]), speed: 0, auto: null }); g.cam.yaw = g.player.h; g.cam.snap = true; });
  await quiet(); await frames(40); await still('bar-1-lane');
  await ready();
  const offer = await G(async () => {
    const g = window.__game, q = g.pastimes.sites().find(s => s.id === 'bar'), B = g.pastimes.bar;
    const dx = B.ext ? B.ext.DX : 0;
    Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 0.9 + q.d[0] * dx, y: q.at[1] + q.n[1] * 0.9 + q.d[1] * dx, h: Math.atan2(-q.n[0], -q.n[1]), speed: 0, auto: null });
    let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(r => setTimeout(r, 60)); } // (a pursuit's offer let pass: purse_play actNow)
    return a ? a.text : '';
  });
  if (!/bar|Tomarigi|止まり木|栖木/i.test(offer)) { fail(`before the bar's door the offer is "${offer}"`); await b.close(); process.exit(1); }
  ok(`before its door: "${offer}"`);
  await prompt();

  // ---- the night, step by step: whatever the bar asks, a person's answer; a step with nothing to press is a dead end
  const t0 = Date.now(); let stood = 0, lastClock = -1, clock0 = null;
  const phases = []; let st = null, last = '', same = 0, seen = { char: {}, arrive: new Set(), served: {}, quality: {}, asked: {}, body: {}, hip: {} }, stills = new Set(), trains = 0, pressed = 0;
  const shot = async (k, name) => { if (!stills.has(k)) { stills.add(k); await still(name); } };
  for (let step = 0; step < 4000; step++) {
    if (process.env.UPTO && await G(n => { const s_ = window.__game.pastimes.bar.state; return s_ && s_.phase === 'wait' && s_.n >= n; }, +process.env.UPTO)) await G(() => window.__game.pastimes.bar.close());
    st = await S();
    if (!st) break;
    const B = await btns();
    if (st.phase !== (phases[phases.length - 1] || '')) phases.push(st.phase);
    const key = `${st.phase}|${st.who}|${B.join('/')}`;
    if (key === last) same++; else { same = 0; last = key; }
    if (st.who) { seen.arrive.add(st.who); if (st.char) seen.char[st.who] = st.char; if (st.body) seen.body[st.who] = true; if (st.hip != null) seen.hip[st.who] = st.hip; }
    trains = Math.max(trains, st.trains);
    if (st.phase === 'shutter') { await shot('shutter', 'bar-2-shutter'); }
    if (st.phase === 'lantern') { if (!(st.shutter > 0.95)) fail(`the shutter did not go up (${st.shutter})`); else if (!stills.has('up')) { stills.add('up'); ok('the shutter rolled up'); } await shot('lantern', 'bar-3-shutter-up'); }
    if (st.phase === 'wait' && st.n < 0) { const cov = await G(() => window.__game.pastimes.covers); if (!cov) fail('inside, the bar is not drawn in the street\'s place'); else if (!stills.has('inside')) { stills.add('inside'); ok(`inside: the bar drawn in the street's place, the lantern lit (${st.lit})`); } await shot('in', 'bar-4-inside'); }
    if (st.phase === 'greet') await shot(`greet-${st.who}`, `bar-5-${st.n}-${st.who}`);
    if (st.phase === 'train') await shot('train', 'bar-8-train');
    if (st.who && st.quality) seen.quality[st.who] = st.quality; // (on a phone a quick tap can be past 'served' before it is looked at)
    if (st.phase === 'served') { await shot(`served-${st.who}`, `bar-6-${st.n}-${st.who}-drink`); }
    if (st.phase === 'ask') { seen.asked[st.who] = (seen.asked[st.who] || 0) + 1; }
    if (st.phase === 'last') await shot('last', 'bar-9-last');
    // the pours: started by a press, stopped by a press at the line (frames stepped here, as a steady hand)
    if ((st.phase === 'whisky' || st.phase === 'soda') && B.length === 1 && /Stop|停|止/.test(B[0])) {
      const want = st.phase === 'whisky' ? 0.042 + (st.who === 'ren' ? -0.006 : 0) : 0.128;
      await G(([ph, want]) => { const P = window.__game.pastimes; for (let k = 0; k < 2000; k++) { const s_ = P.bar.state; if (!s_ || s_.phase !== ph || s_.level >= want) return; P.update(0.02); } }, [st.phase, want]); // (the bar's own clock stepped until the line, as a hand watches it)
      await press(0); pressed++;
      if (st.phase === 'soda') await shot(`soda-${st.who}`, `bar-7-${st.n}-pour`);
      continue;
    }
    if (st.phase === 'warm') { // (lifted when the warmth asked is reached: its name on the bar's line)
      const want = await G(() => { const B_ = window.__game.pastimes.bar, w = B_.CAST[B_.state.who].kan, K = B_.KAN, i = K.findIndex(k => k[1] === w); return [K[i][0], (K[i + 1] || [99])[0]]; });
      await G(t => { const P = window.__game.pastimes; for (let k = 0; k < 2000; k++) { const s_ = P.bar.state; if (!s_ || s_.phase !== 'warm' || s_.temp >= t) return; P.update(0.02); } }, want[0] + 1);
      await shot(`warm-${st.who}`, `bar-7-${st.n}-warm`);
      await press(0); pressed++; continue;
    }
    if (B.length) {
      // (an answer: the first on even customers, the last on odd, so both ways of leaving are played)
      const i = st.phase === 'ask' ? (st.n % 2 ? B.length - 1 : 0) : 0;
      await press(i); pressed++;
      await tick(4, 0.05); await frames(1);
      continue;
    }
    // nothing to press: a moment of the bar's own (a door, a pour, the train); stepped on, and a dead end if it lasts
    const c = await tick(10, 0.05); await frames(1);
    // (bounded by the bar's own clock, never the wall's: a slow runner plays the same night, only slower)
    if (clock0 == null) clock0 = c;
    if (c === lastClock) { if (++stood > 3) { fail(`the bar's clock stands at ${c} s (at "${st.phase}")`); break; } } else { stood = 0; lastClock = c; }
    if (same > 120) { fail(`a dead end at "${st.phase}" (${st.who || 'no one'}): nothing to press for ${same} looks, ${(same * 0.5).toFixed(0)} s of the bar's clock`); break; }
    if (c - clock0 > 1500) { fail(`the night ran past 1,500 s of the bar's own clock (at "${st.phase}")`); break; }
  }
  const t1 = ((Date.now() - t0) / 1000).toFixed(0);
  console.log('phases:', phases.slice(0, 40).join(' '));
  ok(`the night played to its end in ${t1} s, ${pressed} presses`);
  const people = Object.keys(seen.quality);
  if (seen.arrive.size < (process.env.UPTO ? +process.env.UPTO : 4)) fail(`only ${seen.arrive.size} customers came in (${[...seen.arrive].join(', ')})`); else ok(`${seen.arrive.size} customers: ${[...seen.arrive].join(', ')}`);
  for (const w of seen.arrive) {
    if (!seen.quality[w]) fail(`${w} was not served`); else ok(`${w} served, and said how it came out: "${seen.quality[w]}"`);
    if ((seen.asked[w] || 0) < 2) fail(`${w} asked you nothing (${seen.asked[w] || 0} choices)`);
    if (seen.body[w]) { if (!(seen.hip[w] > 0.6 && seen.hip[w] < 1.05)) fail(`${w} does not sit on the stool (hips ${seen.hip[w]} m up, the stool 0.66)`); else ok(`${w} on the stool, as one of the city's people (hips ${seen.hip[w]} m up)`); }
    else console.log(`note ${w}'s body had not come`);
  }
  { const bodies = Object.values(seen.char), dup = bodies.filter((c, i) => bodies.indexOf(c) !== i);
    if (dup.length) fail(`two customers of one night in one body: ${JSON.stringify(seen.char)}`); else ok(`each customer their own body: ${JSON.stringify(seen.char)}`);
    const regs = await G(() => (window.OELocals ? OELocals.CAST.map(c => c.character) : []));
    for (const w of ['tamura', 'michiko', 'ren']) if (seen.char[w] && regs.includes(seen.char[w])) fail(`${w}, a stranger, sat in the body of one of the street's regulars (${seen.char[w]})`);
    for (const [w, ch] of [['kuze', 'R_Male_Adult_13_m017_grey'], ['haru', 'R_Male_Adult_06_m024_brown']]) if (seen.char[w] && seen.char[w] !== ch) console.log(`note ${w} sat as ${seen.char[w]}, his own body (${ch}) not come`); }
  if (people.filter(w => seen.quality[w] === 'good').length < 2) fail(`drinks made at their marks came out off: ${JSON.stringify(seen.quality)}`);
  if (!trains) fail('no train went by in the night'); else ok(`${trains} train${trains > 1 ? 's' : ''} by on the embankment`);
  const end = await G(() => { const P = window.__game.purse && window.__game.purse(), h = P ? P.history(5).filter(x => /bar/.test(JSON.stringify(x))) : null; return { paid: h ? h.map(x => x.d) : null, book: JSON.parse(localStorage.getItem('bh.bar.v1') || 'null') }; });
  if (end.paid && !(end.paid.length && end.paid[0] >= 6000)) fail(`the envelope was not paid into the purse (${JSON.stringify(end.paid)})`); else if (end.paid) ok(`paid into the walk's purse: ¥${end.paid[0]}`);
  if (!end.book || end.book.nights !== 1) fail(`the night was not kept (${JSON.stringify(end.book)})`); else ok(`kept: ${end.book.nights} night, served ${JSON.stringify(end.book.served)}`);
  await still('bar-10-out');
  for (let i = 0; i < 40 && await G(() => window.__game.pastimes.on); i++) { await frames(4); await p.waitForTimeout(150); }
  await frames(30);
  const back = await G(() => ({ on: window.__game.pastimes.on, bar: !document.getElementById('g-pastime').hidden, cls: document.getElementById('game-stage').classList.contains('pastime'), shut: window.__game.pastimes.bar.ext ? window.__game.pastimes.bar.ext.open : null }));
  if (back.on || back.bar || back.cls) fail(`out of the bar, the walk was not handed back (${JSON.stringify(back)})`); else ok('out of the bar: the walk handed back');
  if (back.shut != null && back.shut > 0.05) fail(`the shutter is not down behind you (${back.shut})`); else ok('the shutter down behind you');

  // ---- walked away: the bar let go
  const gone = await G(async () => {
    const g = window.__game, P = g.pastimes, q = P.sites().find(s => s.id === 'bar');
    g.spawn([q.at[0] - 300, q.at[1] - 200]);
    for (let i = 0; i < 200 && P.sites().find(s => s.id === 'bar').built; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 50)); }
    return P.sites().find(s => s.id === 'bar').built;
  });
  if (gone) fail('walked away, the bar is still built'); else ok('walked away: the bar let go');
  console.log(errors.length ? `${errors.length} failed` : 'all passed');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
