// The hidden places (web/game/secrets.js; docs/SECRETS.md), found on foot as a person would: from the walk's start along
// the walk's own ways (route.js) to Nonbei Yokocho's lanes and then to the Shibuya River's head, holding the key down
// (or, on a phone, the stick). Fails if:
//   - the way there is not found, or walking it does not reach the place (stuck, or more than 2 m off its end);
//   - a place is not built within its load_m, or standing in it the game does not know it (secrets.inside), its sound is
//     not the place's (secrets.sound: the lane's room and mix, the culvert's), or its notebook page is not taken;
//   - anything it draws floats or is buried, read against the drawn meshes and not the walking grid (AGENTS.md: "The
//     walking grid is not the picture"): a lane's floor is the first thing a ray down meets along it and stands within
//     6 cm of the ground drawn under it; each bar's front within 15 cm of its row's face as the city draws it (a ray from
//     the lane's middle to the face); the walker's feet on the floor drawn; the culvert's mouth set in the channel's head
//     wall (a ray along the channel meets its frame within 25 cm of the wall), and the water falling down the Stream's
//     wall stands on the wall;
//   - turned round at each step along the lanes and at the river's head (16 ways, the view dragged up and down), the
//     lens stands inside a building or a ray from the head to the lens crosses what is drawn over the walker (an eave, a
//     sign, the wires): the camera never goes through a ceiling or a wall (tools/cam_ceiling.js's rule);
//   - walked away, a place is not let go.
// STILLS=1: stills of each place into out/ (the lane's mouth, inside it, the train going by, the door ajar; the plaza's
// rail over the mouth, the mouth from the walk, the falling water).
//   xvfb-run -a node tools/secrets_play.js [out] [WxH] [blue|night|live]
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const fs = require('fs');
const front = require('./drawn_front');
const [,, out = '/tmp/secrets-play', size = '1440x900', hour = 'blue'] = process.argv; // (hour: the walk's, blue, night or live)
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.removeItem('bh-secrets'); localStorage.removeItem('bh-notebook'); } catch (e) { /* storage blocked */ } });
  // (stills at the desktop tier: a software renderer picks the low one for itself)
  if (process.env.STILLS && !phone) await ctx.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  const p = await ctx.newPage();
  await front.install(p); // (the rays that find a door's front read only what stands: tools/drawn_front.js)
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /hidden places/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en`;
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hour);
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  const ready = () => worldFor(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); return !g.dlg.open && !g.cine.active && !g.arriving(); }, null, { timeout: 90000, polling: 300 }).catch(() => {});
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  const still = async name => { if (!process.env.STILLS) return; await frames(12); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 86 }); console.log('still', name); };
  await G(async () => { const g = window.__game; for (let i = 0; i < 300 && !(g.secrets && g.secrets.data); i++) { g.frame(0.05); /* wall-clock: loading (the secrets' file) */ await new Promise(r => setTimeout(r, 100)); } });
  const D = await G(() => window.__game.secrets.data && window.__game.secrets.data.places);
  // (the walk's ways are built while the title shows, and finished once you play: route.js)
  await worldFor(p, () => { const g = window.__game; g.frame(0.05); return g.ways && g.ways.ready; }, null, { timeout: 600000, polling: 500 });
  if (!D) { fail('the hidden places\' data did not load'); await b.close(); process.exit(1); }
  console.log('clock', JSON.stringify(await G(() => { const g = window.__game; return { m: g.clock.m, d: g.clock.d, min: g.clock.min, lamp: +g.secrets.U.uLamp.value.toFixed(2) }; })));
  ok(`the data: ${D.nonbei.bars.length} bars in Nonbei's lanes, the river's head at ${D.river.head}`);
  // the stick (a phone) or W (a desktop), held as a person holds it
  let cdp = null;
  const hold = async on => {
    if (!phone) { await p.keyboard[on ? 'down' : 'up']('KeyW'); return; }
    // (the stick is on the screen once nothing is over the walk: a word said, the notebook's slip coming in)
    // (and not under a cut or the arrival still playing: the walk's opening was skipped by a Space pressed at a time of the
    // wall's, and on a slow runner it was still on, the touch controls put away under it: 'no stick on the phone', main at
    // 71aea039. A player's tap skips them; so does the game's own settle)
    await worldFor(p, () => { const e = document.getElementById('gt-joy'); const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); if (g.cine && g.cine.active && g.cine.skip) g.cine.skip(); if (g.arriving && g.arriving() && g.settleArrival) g.settleArrival(); g.frame(0.05); return e && e.getBoundingClientRect().width > 0; }, null, { timeout: 60000, polling: 250 }).catch(() => {});
    const j = await p.locator('#gt-joy').boundingBox();
    if (!j) return fail(`no stick on the phone (${await p.evaluate(() => { const g = window.__game, st = document.getElementById('game-stage'), e = document.getElementById('gt-joy'), t = document.getElementById('g-touch'); return JSON.stringify({ mode: g.player.mode, cine: g.cine && g.cine.active ? g.cine.label || true : false, arriving: !!(g.arriving && g.arriving()), dlg: !!g.dlg.open, title: !document.getElementById('g-title').hidden, stage: st ? st.className : '', joyHidden: !!(e && e.hidden), touchHidden: !!(t && t.hidden), touchDisplay: t ? getComputedStyle(t).display : '' }); }).catch(() => '')})`);
    if (!cdp) cdp = await ctx.newCDPSession(p);
    const cx = j.x + j.width / 2, cy = j.y + j.height / 2;
    if (!on) return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - i * 6, id: 1 }] }); await p.waitForTimeout(40); }
  };
  // walk the way to (x, y) the walk's own router gives, the view turned along it as a player steers, up to secs of the
  // game's time; returns where it ended and whether it got there
  const walkTo = async (to, secs = 240) => {
    await ready();
    const way = await G(([x, y]) => { const g = window.__game, me = g.player, r = g.ways.walk({ x: me.x, y: me.y, z: me.z }, { x, y }); return r ? r.pts.map(q => (Array.isArray(q) ? [q[0], q[1]] : [q.x, q.y])) : null; }, to);
    if (!way) return { ok: false, why: 'no way found' };
    await hold(true);
    const r = await G(async ([way, secs, to]) => {
      const g = window.__game, me = g.player; let k = 1, best = Infinity, still = 0, tries = 0;
      for (let i = 0; i < secs * 20; i++) {
        while (k < way.length - 1 && Math.hypot(way[k][0] - me.x, way[k][1] - me.y) < 1.6) k++;
        const [wx, wy] = way[k], yaw = Math.atan2(wx - me.x, wy - me.y);
        g.cam.yaw = yaw; g.cam.yawTo = null; g.cam.lastInput = g.t();
        if (g.dlg.open && g.dlg.quit) g.dlg.quit();
        g.frame(0.05);
        if (!isFinite(g.camera.position.x) || !isFinite(me.x) || !isFinite(me.z)) return { ok: false, why: 'not finite', me: [me.x, me.y, me.z, me.h, me.mode], cam: [g.cam.yaw, g.cam.pitch, g.cam.dist], wp: way[k], k, i };
        const d = Math.hypot(to[0] - me.x, to[1] - me.y);
        if (d < 1.2) return { ok: true, at: [me.x, me.y, me.z], secs: i / 20 };
        if (d < best - 0.3) { best = d; still = 0; } else if (++still > 800) { // (40 s: a red light and the traffic over the crossing
          //  before it, and the crowd at the kerb. Then asked again from here, as a player looks again for a way)
          const r2 = (tries++ < 3) && g.ways.walk({ x: me.x, y: me.y, z: me.z }, { x: to[0], y: to[1] });
          if (!r2) {
            // (what holds the walker: the step ahead towards the next point, as the walk tests it, and what is there)
            const [wx, wy] = way[k], a = Math.atan2(wx - me.x, wy - me.y), ax = me.x + Math.sin(a) * 0.5, ay = me.y + Math.cos(a) * 0.5, f = g.nav.floorAt(ax, ay, me.z + 0.5);
            const w = g.nav.walk(ax, ay, me.z, true);
            // (and what stands within a pace and a half: people, cars, posts and the story's own, and what they are)
            const by = []; g.crowd && g.crowd.P.forEach((q, i) => { if (i < g.crowd.active && (q.line >= 0 || q.pz) && Math.hypot(q.x - me.x, q.y - me.y) < 1.5) by.push(`walker ${q.x.toFixed(2)},${q.y.toFixed(2)} ${q.ph || q.state || ''}`); });
            if (g.cars && g.cars.near) g.cars.near(me.x, me.y, 4, c => by.push(`car ${c.x.toFixed(2)},${c.y.toFixed(2)} h${(+c.h || 0).toFixed(2)} v${(+c.v || 0).toFixed(1)} ${c.why || ''} ${c.half}x${c.hw}`), me.z);
            if (g.posts && g.posts.near) g.posts.near(me.x, me.y, 1.5, q => by.push(`${q.kind} ${q.x.toFixed(2)},${q.y.toFixed(2)} r${q.r}`), me.z);
            const sl = g.nav.slide(me.x, me.y, me.z, Math.sin(a) * 0.3, Math.cos(a) * 0.3);
            return { why: 'stuck', by, slide: [+(sl.x - me.x).toFixed(2), +(sl.y - me.y).toFixed(2), !!sl.hit], speed: +(me.speed || 0).toFixed(2), exact: [me.x, me.y], ahead: { floor: f && [f.kind, +f.z.toFixed(2)], walk: w && (w.ok || w.why || w) }, at: [+me.x.toFixed(1), +me.y.toFixed(1), +me.z.toFixed(2)], next: way[k], ok: false, d, k, n: way.length, mode: me.mode, near: way.slice(Math.max(0, k - 2), k + 3) };
          }
          way = r2.pts.map(q => (Array.isArray(q) ? [q[0], q[1]] : [q.x, q.y])); k = 1; still = 0; best = d;
        }
        if (i % 20 === 19) await new Promise(r => setTimeout(r, 0));
      }
      return { ok: false, why: 'out of time', at: [me.x, me.y, me.z] };
    }, [way, secs, to]);
    await hold(false); await frames(4);
    r.way = way.length; return r;
  };
  // face (x, y) from where you stand, the view level
  const face = (x, y, pitch = 0.05) => G(([x, y, pitch]) => { const g = window.__game, me = g.player; me.h = Math.atan2(x - me.x, y - me.y); g.cam.yaw = me.h; g.cam.pitch = pitch; g.cam.snap = true; g.cam.lastInput = g.t(); for (let i = 0; i < 8; i++) g.frame(0.05); }, [x, y, pitch]);
  // the drawn world under a point, read by rays through the meshes drawn (not people, not sprites)
  const drawnDown = (pts, from = 1.5) => G(([pts, from]) => {
    const g = window.__game, T = window.THREE, rc = new T.Raycaster(), meshes = [];
    g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array || q.material.colorWrite === false) return; for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); });
    return pts.map(([x, y, z]) => {
      rc.set(new T.Vector3(x, z + from, -y), new T.Vector3(0, -1, 0)); rc.far = from + 3;
      const h = rc.intersectObjects(meshes, false).filter(q => !q.object.material.transparent);
      return h.slice(0, 3).map(q => ({ name: q.object.name, z: +(q.point.y).toFixed(3) }));
    });
  }, [pts, from]);

  // the notebook's pages, once the game has drawn: a page is taken in the page's own drawn frame (secrets.update), which
  // frames() steps past (it steps the world alone), so a slow machine was asked before it had drawn one
  const pages = id => G(async id => {
    const F = window.__game.finds; if (!F || !F.found) return null;
    for (let i = 0; i < 20 && !F.found()[id]; i++) await new Promise(r => requestAnimationFrame(r));
    return Object.keys(F.found());
  }, id);
  const ONLY = process.env.ONLY || '';
  // ================================================================== Nonbei Yokocho
  const camBad = [];
  const N = D.nonbei, west = N.lanes.find(l => l.id === 'west'), east = N.lanes.find(l => l.id === 'east');
  const start = await G(() => { const g = window.__game; return [g.player.x, g.player.y]; });
  const mouth = west.line[0];
  // (to a metre short of the lane's mouth, on the footway by the tracks)
  const camCheck = async (label) => {
    const r = await G(label => {
      // (the drawn world: every mesh drawn and opaque, not a person; the lens's line from the head through any of them is
      // the lens through a wall, an eave, a sign: the drawn meshes decide, never the walking grid's raster)
      const g = window.__game, T = window.THREE, F = window.__front, rc = new T.Raycaster(), me = g.player, drawn = [], moves = window.__moves = window.__moves || {};
      g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array || q.material.transparent || q.material.alphaTest > 0 || /_rail$/.test(q.name) || q.material.colorWrite === false) return; for (let o = q; o; o = o.parent) if (!o.visible) return; if (!F.stands(q)) { moves[F.chain(q)] = 1; return; } drawn.push(q); }); // (what stands only, tools/drawn_front.js: a walker's bag is a mesh of its own on a body, and one passing the lens in the west lane read as the city. A railing's bars, or a see-through panel, are seen through: not a wall)
      const bad = drawn.length > 10 ? [] : [{ at: label, why: `only ${drawn.length} meshes stand here to ask: nothing measured` }];
      for (let a = 0; a < 16; a++) for (const pitch of [-0.35, 0.05, 0.6]) {
        // (where the lens comes to rest for that view: snapped there as a cut puts it, then settled; on its way between two
        // views it eases, which is the view turning, not where it stands)
        g.cam.yaw = a / 16 * Math.PI * 2; g.cam.pitch = pitch; g.cam.lastInput = g.t(); g.cam.snap = true;
        for (let i = 0; i < 16; i++) g.frame(0.05);
        const c = g.camera.position, head = new T.Vector3(me.x, me.z + 1.6, -me.y);
        const dir = c.clone().sub(head), L = dir.length();
        if (L > 0.2) { rc.set(head, dir.normalize()); rc.far = L; const h = rc.intersectObjects(drawn, false)[0]; if (h) bad.push({ at: label, yaw: a * 22.5, pitch, why: `through ${F.chain(h.object)}`, d: +h.distance.toFixed(2), lens: +L.toFixed(2), hit: [+h.point.x.toFixed(2), +(-h.point.z).toFixed(2), +(h.point.y - me.z).toFixed(2)], me: [+me.x.toFixed(2), +me.y.toFixed(2)] }); }
      }
      g.cam.pitch = 0.05;
      return bad;
    }, label);
    camBad.push(...r);
  };
  // (ONLY=leg: only the walk from the end of Nonbei's east lane to the river's head, the longest leg)
  if (ONLY === 'leg') await G(L => { const g = window.__game; g.spawn([L[0][0] + (L[1][0] - L[0][0]) * 0.85, L[0][1] + (L[1][1] - L[0][1]) * 0.85]); for (let i = 0; i < 20; i++) g.frame(0.05); }, [D.nonbei.lanes[1].line[0], D.nonbei.lanes[1].line[D.nonbei.lanes[1].line.length - 1]]);
  // (under the west lane's name board at its north end, a step at a time: ONLY=gate, this alone. The lens went out through it)
  const underGate = async () => {
    const a = west.line[0], z = west.line[west.line.length - 1];
    for (const k of [0.82, 0.86, 0.9, 0.94]) {
      await G(([x, y]) => { const g = window.__game, me = g.player, f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1); Object.assign(me, { x, y, z: f ? f.z : g.nav.terrain(x, y), mode: 'foot', speed: 0, auto: null }); for (let i = 0; i < 4; i++) g.frame(0.05); }, [a[0] + (z[0] - a[0]) * k, a[1] + (z[1] - a[1]) * k]);
      await camCheck(`west ${k}, by the board`);
      // (and wherever the lens may be lifted to there, past a crowd or a wall: whatever of the bar's lane a line from the head meets,
      // the lens's own walls stop it there or before. How high it is lifted turns on who is about, and one play in many met it)
      camBad.push(...await G(k => {
        const g = window.__game, T = window.THREE, me = g.player, lane = g.world.getObjectByName('bar_lane'), rc = new T.Raycaster(), bad = [], head = new T.Vector3(me.x, me.z + 1.6, -me.y);
        lane.updateMatrixWorld(true);
        for (let a = 0; a < 48; a++) for (const up of [0.1, 0.2, 0.3, 0.4, 0.5]) {
          const d = new T.Vector3(Math.sin(a * Math.PI / 24), up, -Math.cos(a * Math.PI / 24)).normalize(); rc.set(head, d); rc.far = 5.5;
          const h = rc.intersectObject(lane, true)[0]; if (!h) continue;
          const free = g.nav.clearFraction(head, head.clone().addScaledVector(d, 5.5)) * 5.5;
          if (free > h.distance + 0.05) bad.push({ at: `west ${k}, a line ${a * 7.5} up ${up}`, why: 'past a thing of the lane that is no wall to the lens', d: +h.distance.toFixed(2), free: +free.toFixed(2), hit: [+h.point.x.toFixed(2), +(-h.point.z).toFixed(2), +(h.point.y - me.z).toFixed(2)] });
        }
        return bad;
      }, k));
    }
  };
  if (ONLY === 'gate') {
    await G(([x, y]) => { window.__game.spawn([x, y]); }, west.line[west.line.length - 1]);
    const up = await worldFor(p, () => { const g = window.__game; g.frame(0.05); return !!g.world.getObjectByName('bar_lane') && g.secrets.live().includes('nonbei'); }, null, { timeout: 120000, polling: 250 }).then(() => true, () => false);
    if (!up) fail('the lane and its bar not built by its north end'); else await underGate();
    if (camBad.length) fail(`the lens through what is drawn or in a building, ${camBad.length} times: ${JSON.stringify(camBad.slice(0, 6))}`); else ok('the lens clear of the lane\'s name board');
    await b.close(); process.exit(errors.length ? 1 : 0);
  }
  if (!ONLY) {
  const toMouth = await walkTo([mouth[0], mouth[1] - 1.2]);
  if (!toMouth.ok) fail(`from the walk's start ${start.map(v => v.toFixed(1))} the way to Nonbei's west lane was not walked: ${JSON.stringify(toMouth)}`);
  else ok(`walked from the walk's start to Nonbei's west lane in ${toMouth.secs.toFixed(0)} s (${toMouth.way} points)`);
  const built = await G(() => window.__game.secrets.live());
  if (!built.includes('nonbei')) fail(`at the lane's mouth Nonbei is not built (${built})`); else ok('the lanes built as you come to them');
  await face(mouth[0] + (west.line[1][0] - mouth[0]) * 0.2, mouth[1] + (west.line[1][1] - mouth[1]) * 0.2);
  await still('nonbei-mouth');
  // up the west lane to its far end, and the camera turned round at each step of it
  const lane = async (L, name) => {
    const a = L.line[0], z = L.line[L.line.length - 1], to = [a[0] + (z[0] - a[0]) * 0.85, a[1] + (z[1] - a[1]) * 0.85];
    const r = await walkTo(to, 120);
    if (!r.ok) { fail(`up Nonbei's ${name} lane: ${JSON.stringify(r)}`); return; }
    ok(`walked up the ${name} lane (${r.secs.toFixed(0)} s)`);
    const w = await G(() => { const g = window.__game, me = g.player; for (let i = 0; i < 4; i++) g.frame(0.05); return { inside: g.secrets.inside, sound: g.secrets.sound, me: [+me.x.toFixed(2), +me.y.toFixed(2), me.mode], at: g.secrets.where(me.x, me.y) }; });
    if (!w.inside || w.inside.id !== 'nonbei') fail(`in the ${name} lane the game does not know where you are (${JSON.stringify(w)})`);
    else if (!w.sound || w.sound.verb !== 'lane' || w.sound.mix !== 'lane') fail(`in the ${name} lane the sound is not the lane's (${JSON.stringify(w.sound)})`);
    else ok(`in the ${name} lane: its room and its mix`);
    // the camera at four points along it
    for (const k of [0.15, 0.4, 0.65, 0.9]) {
      const q = [a[0] + (z[0] - a[0]) * k, a[1] + (z[1] - a[1]) * k];
      await G(([x, y]) => { const g = window.__game, me = g.player, f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1); Object.assign(me, { x, y, z: f ? f.z : g.nav.terrain(x, y), mode: 'foot', speed: 0, auto: null }); for (let i = 0; i < 4; i++) g.frame(0.05); }, q);
      await camCheck(`${name} ${k}`);
    }
  };
  await lane(west, 'west');
  if (await G(() => !!window.__game.world.getObjectByName('bar_lane'))) await underGate();
  const page = await pages('place_nonbei');
  if (page && !page.includes('place_nonbei')) fail(`standing in the lanes, the notebook has no page for them (${page})`); else if (page) ok('the notebook took the lanes\' page'); else ok('(no notebook on the page)');
  // the ground and the fronts against what is drawn
  // the lane's floor where it lays one (outside a hero level's circle): the first thing drawn, on the ground drawn under it
  const pts = N.floor.map(([x0, y0, z0, x1, y1, z1]) => [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  const down = await drawnDown(pts);
  const floatBad = down.map((h, i) => ({ h, at: pts[i].map(v => +v.toFixed(1)) })).filter(({ h }) => !h.length || !/secret_nonbei_floor/.test(h[0].name) || (h[1] && h[0].z - h[1].z > 0.06));
  if (floatBad.length) fail(`the lanes' floor is not the first thing drawn, or stands off the ground under it: ${JSON.stringify(floatBad.slice(0, 4))}`); else ok(`the lanes' floor drawn on the ground, nothing over it (${pts.length} bays)`);
  const fronts = await G(bars => {
    // (the city's wall: what stands only, a body in the lane between the ray's start and the front is not a wall)
    const g = window.__game, T = window.THREE, F = window.__front, rc = new T.Raycaster(), all = [], mine = [];
    g.world.traverse(q => { if (q.isMesh && !q.isSkinnedMesh && q.geometry && q.geometry.attributes.position && q.geometry.attributes.position.array && q.material.colorWrite !== false) { if (F.stands(q)) all.push(q); if (/secret_nonbei_front/.test(q.name)) mine.push(q); } });
    const bad = [];
    for (const b of bars) {
      const mx = (b.a[0] + b.b[0]) / 2, my = (b.a[1] + b.b[1]) / 2, z = Array.from(b.ground).reduce((m, v) => Math.min(m, v), Infinity) + 3.2;
      const o = new T.Vector3(mx + b.n[0] * 0.9, z, -(my + b.n[1] * 0.9)), d = new T.Vector3(-b.n[0], 0, b.n[1]);
      rc.set(o, d); rc.far = 2;
      const hm = rc.intersectObjects(mine, false)[0], hc = rc.intersectObjects(all.filter(q => !/secret_/.test(q.name)), false)[0];
      if (!hm) bad.push({ bar: b.name, why: 'no front' });
      else if (hc && Math.abs(hc.distance - hm.distance) > 0.15) bad.push({ bar: b.name, front: +hm.distance.toFixed(2), wall: +hc.distance.toFixed(2) });
      else if (hc && hc.distance < hm.distance - 0.01) bad.push({ bar: b.name, why: 'the city\'s wall over the front', front: +hm.distance.toFixed(2), wall: +hc.distance.toFixed(2) });
    }
    return bad;
  }, N.bars);
  if (fronts.length) fail(`bars' fronts off their rows' faces: ${JSON.stringify(fronts.slice(0, 5))}`); else ok(`every bar's front on its row's face (${N.bars.length})`);
  // the bar's own lane (docs/BAR.md, nonbei.js) hangs its neighbours' sign boxes on the west row's fronts: each on the
  // front as drawn (a ray from it towards the row meets the wall within 0.3 m), not in the air in front of it
  const signs = await G(() => {
    const g = window.__game, T = window.THREE, rc = new T.Raycaster(), lane = g.world.getObjectByName('bar_lane');
    if (!lane) return null;
    const walls = []; g.world.traverse(q => { if (q.isMesh && /secret_nonbei_front|secret_nonbei_wood/.test(q.name)) walls.push(q); });
    const out = [];
    lane.updateMatrixWorld(true);
    lane.traverse(q => {
      if (!q.isMesh || !q.geometry || !q.geometry.parameters || q.geometry.parameters.height == null || Math.abs(q.geometry.parameters.height - 0.42) > 0.01 || q.geometry.parameters.depth == null) return;
      // (from half a metre out, so that a box let a little into the wall still finds it: its middle 0.08 m in is flush)
      const w = q.getWorldPosition(new T.Vector3()); rc.set(w.clone().add(new T.Vector3(-0.5, 0, 0)), new T.Vector3(1, 0, 0)); rc.far = 3;
      const h = rc.intersectObjects(walls, false)[0];
      out.push({ at: [+w.x.toFixed(2), +(-w.z).toFixed(2)], d: h ? +(h.distance - 0.5).toFixed(2) : null });
    });
    return out;
  });
  if (signs === null) ok('(the bar\'s lane not built here)');
  else { const off = signs.filter(q => q.d == null || q.d > 0.3 || q.d < -0.15); if (off.length) fail(`the bar's sign boxes off the west row's fronts: ${JSON.stringify(off.slice(0, 4))} of ${signs.length}`); else ok(`the bar's ${signs.length} sign boxes on the west row's fronts`); }
  const feet = await G(() => { const g = window.__game, me = g.player; return [me.x, me.y, me.z]; });
  const under = (await drawnDown([feet], 1.0))[0];
  if (!under.length || Math.abs(under[0].z - feet[2]) > 0.08) fail(`the walker's feet are off the floor drawn (${feet[2].toFixed(3)} over ${JSON.stringify(under)})`); else ok('the walker\'s feet on the floor drawn');
  // the door ajar, and the train going by
  if (process.env.STILLS) {
    const aj = await G(() => { const r = window.__game.secrets.root('nonbei'); return r && r.userData.ajar ? r.userData.ajar.at : null; });
    if (aj) { await G(([x, y]) => { const g = window.__game, me = g.player, f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1); Object.assign(me, { x, y, z: f ? f.z : me.z, mode: 'foot', speed: 0 }); for (let i = 0; i < 4; i++) g.frame(0.05); }, [aj[0] - 1.2, aj[1] - 2.2]); await face(aj[0] + 0.4, aj[1] + 0.3, 0.12); await still('nonbei-ajar'); }
    // a train on the Yamanote line beside the lane (trains.js: its place is a function of its time alone)
    const tr = await G(async () => {
      const g = window.__game, T = g.trains || (g.rail && g.rail.trains);
      return !!T;
    });
    await G(([x, y]) => { const g = window.__game, me = g.player; Object.assign(me, { x, y, mode: 'foot', speed: 0 }); }, [west.line[0][0] + (west.line[1][0] - west.line[0][0]) * 0.3, west.line[0][1] + (west.line[1][1] - west.line[0][1]) * 0.3]);
    await face(west.line[1][0], west.line[1][1], 0.05);
    await still('nonbei-west');
    if (tr) ok('(trains on the page)');
  }
  await lane(east, 'east');
  if (process.env.STILLS) { await face(east.line[0][0], east.line[0][1], 0.08); await still('nonbei-east'); }

  }
  // ================================================================== the river's head
  const R = D.river, stand = R.stand;
  const toRiver = await walkTo(stand, 420);
  if (!toRiver.ok) fail(`from Nonbei the way to the river's head was not walked: ${JSON.stringify(toRiver)}`); else ok(`walked on to the river's head in ${toRiver.secs.toFixed(0)} s (${toRiver.way} points)`);
  const rb = await G(() => window.__game.secrets.live());
  if (!rb.includes('river')) fail(`at the river's head it is not built (${rb})`); else ok('the river\'s head built as you come to it');
  if (ONLY) ok('(the river alone)'); else if (!rb.includes('nonbei')) ok('Nonbei let go behind you'); else fail('walked on to the river, Nonbei was not let go');
  const rw = await G(() => ({ inside: window.__game.secrets.inside, sound: window.__game.secrets.sound }));
  if (!rw.inside || rw.inside.id !== 'river' || !rw.sound || rw.sound.verb !== 'culvert') fail(`at the river's head: ${JSON.stringify(rw)}`); else ok('at the river\'s head: the culvert\'s room and the river\'s mix');
  const page2 = await pages('place_river');
  if (page2 && !page2.includes('place_river')) fail('the notebook has no page for the river\'s head'); else if (page2) ok('the notebook took the river\'s page');
  // the mouth in the head wall: a ray down the channel's axis from 10 m out meets the frame within 25 cm of the wall
  const mouthHit = await G(R => {
    const g = window.__game, T = window.THREE, rc = new T.Raycaster(), mine = [];
    g.secrets.root('river').traverse(q => { if (q.isMesh && /secret_river_wall/.test(q.name)) mine.push(q); });
    const [hx, hy] = R.head, [ux, uy] = R.u, [vx, vy] = R.v, z = R.bed + R.mouth.h + 0.6, t = R.mouth.w / 2 + 0.2;
    const o = new T.Vector3(hx + ux * 10 + vx * t, z, -(hy + uy * 10 + vy * t)); rc.set(o, new T.Vector3(-ux, 0, uy)); rc.far = 12;
    const h = rc.intersectObjects(mine, false)[0];
    // and the falling water's stone on the Stream's wall: a ray across the channel meets it within 25 cm of the wall
    const s = 15, tz = R.water + 2, o2 = new T.Vector3(hx + ux * s, tz, -(hy + uy * s)), dv = new T.Vector3(vx * R.side, 0, -vy * R.side);
    rc.set(o2, dv); rc.far = 8; const h2 = rc.intersectObjects(mine, false)[0];
    return { mouth: h ? +(10 - h.distance).toFixed(3) : null, wall: h2 ? +(R.w / 2 - h2.distance).toFixed(3) : null };
  }, R);
  if (mouthHit.mouth == null || Math.abs(mouthHit.mouth) > 0.25) fail(`the culvert's frame is not on the head wall: ${JSON.stringify(mouthHit)}`); else ok(`the culvert's mouth set in the head wall (${mouthHit.mouth} m)`);
  if (mouthHit.wall == null || Math.abs(mouthHit.wall) > 0.25) fail(`the falling water's stone is not on the Stream's wall: ${JSON.stringify(mouthHit)}`); else ok(`the falling water on the Stream's wall (${mouthHit.wall} m)`);
  await camCheck('river stand');
  if (process.env.STILLS) {
    // from the walk, looking back up the channel at the mouth
    await face(R.head[0], R.head[1], 0.42); await still('river-mouth');
    // from the plaza's edge over the mouth, looking down the channel at the falling water
    const over = [R.head[0] - R.u[0] * 1.2 + R.v[0] * R.side * 1.5, R.head[1] - R.u[1] * 1.2 + R.v[1] * R.side * 1.5];
    await G(([x, y]) => { const g = window.__game, me = g.player, f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1); Object.assign(me, { x, y, z: f ? f.z : g.nav.terrain(x, y), mode: 'foot', speed: 0 }); for (let i = 0; i < 4; i++) g.frame(0.05); }, over);
    await camCheck('river plaza');
    await face(R.head[0] + R.u[0] * 30, R.head[1] + R.u[1] * 30, 0.5); await still('river-down');
  }
  // walked away from both: let go
  const gone = await G(async () => { const g = window.__game; g.spawn([376.9, -1013.1]); for (let i = 0; i < 40; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 30)); } return g.secrets.live(); });
  if (gone.length) fail(`back at the Scramble, still built: ${gone}`); else ok('back at the Scramble, both let go');
  { const m = await G(() => Object.keys(window.__moves || {})); if (m.length) console.log(`      (left out of the lens's walls, as they do not stand: ${m.length}; ${m.slice(0, 12).join('; ').slice(0, 900)})`); }
  if (camBad.length) fail(`the lens through what is drawn or in a building, ${camBad.length} times: ${JSON.stringify(camBad.slice(0, 6))}`); else ok('the lens clear of the eaves, the signs, the wires and the walls at every step');
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'secrets: all passed');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
