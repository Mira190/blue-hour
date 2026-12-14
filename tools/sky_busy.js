// SHIBUYA SKY's visitors on a busy machine (issue 327): the walk's page, its CPU slowed RATE times (the DevTools
// protocol's throttling, as tools/crowd_cost.js slows it: a slow machine, or one shared with other work), the player set
// on the roof's deck looking at the stage group, and the world run in frames for up to LIMIT s of the wall clock. Fails if
// fewer of the roof's visitors are drawn than the data keeps there, and prints for each character they wear where its way
// in stood (people.js lib.stream: asked, its file, parsed, its hair, its warm-up begun, shown) and the upload queue's state
// (world.js uploadStats), so that a character that never comes says why.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   tools/job.sh run skybusy -- xvfb-run -a node tools/sky_busy.js [WxH]        RATE=4 LIMIT=90 (PHONE: a 390x844 size)
// Exits 1 on any failure.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startPlay } = require('./start_play');
const G = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'data', 'shibuya', 'game.json'), 'utf8'));
const [,, size = '960x600'] = process.argv;
const RATE = +(process.env.RATE || 4), LIMIT = +(process.env.LIMIT || 90);
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = phone ? await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' })
    : await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(t => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, phone ? 'low' : 'high');
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  // (the roof at its busiest: an evening hour the deck is open, as tools/visitors_check.js pins its clock)
  await require('./pin_clock').pinClock(p, 'shibuya', process.env.SKY_TIME || '19:30');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 900000 });
  await p.evaluate(() => window.__game.hold(true, true));
  await startPlay(p);
  await p.evaluate(() => { const g = window.__game; g.advance(1); if (g.cine && g.cine.active && g.cine.skip) g.cine.skip(); g.advance(3); });
  const grp = ((G.visitors || {}).groups || []).find(g => g.id === 'sky-stage');
  if (!grp) { fail('no sky-stage group in game.visitors'); await b.close(); process.exit(1); }
  const want = grp.people.filter(q => !phone || q.phone).length;
  // the machine made busy, then the player taken up to the roof, as one who takes the lift
  const cdp = await ctx.newCDPSession(p);
  if (RATE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  const [cx, cy, cz] = grp.at;
  const t0 = Date.now();
  let shown = [], last = 0;
  await p.evaluate(([x, y, z, fx, fy]) => {
    const g = window.__game, f = g.nav.floorAt(x, y, z + 1);
    Object.assign(g.player, { x, y, z: f ? f.z : z, h: Math.atan2(fx - x, fy - y), speed: 0, vz: 0 });
    { const c = g.clock; g.__min0 = c.min; g.setClock(c.y, c.m, c.d, 19 * 60 + 30); } // (an evening the deck is open, whatever hour the walk set out at)
    g.cam.yaw = g.player.h; g.cam.pitch = 0.08; g.advance(0.3); g.hold(false);
  }, [cx + 10, cy - 6, cz, cx - 20, cy + 10]);
  while (Date.now() - t0 < LIMIT * 1000) {
    // (the page let run on its own loop, as a player's does, and looked at once a second: frames run by the harness inside
    // one call starve the page's own idle and frame callbacks, where its uploads go up, and measure the harness)
    await p.waitForTimeout(1000);
    shown = await p.evaluate(() => { const g = window.__game; return g.visitors ? g.visitors.shown().filter(v => v.group === 'sky-stage') : []; });
    if (shown.length >= want) break;
    if (Date.now() - last > 15000) { last = Date.now(); console.log(`     (${((Date.now() - t0) / 1000).toFixed(0)} s: ${shown.length} of ${want} drawn)`); }
  }
  const s = ((Date.now() - t0) / 1000).toFixed(1);
  const why = await p.evaluate(() => {
    const g = window.__game, L = g.peopleLib, vs = g.visitors;
    const chars = new Set(); const gs = vs ? (typeof vs.groups === 'function' ? vs.groups() : vs.groups) : []; for (const G of gs || []) if ((G.g ? G.g.id : G.id) === 'sky-stage') for (const v of G.people) if (v.rig) chars.add(v.rig.character);
    const now = Math.round(performance.now()), rows = {};
    for (const c of chars) {
      const T = (L && L.stream && L.stream[c]) || {};
      rows[c] = { tpl: !!(L && L.tpl[c]), loading: !!(L && L.loading[c]), warming: !!(L && L.warming && L.warming[c]), parked: !!(L && L.parked && L.parked[c]), urged: !!(L && L.urged && L.urged[c]), hurried: !!(L && L.hurried && L.hurried[c]), stream: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +((now - v) / 1000).toFixed(1)])), up: (() => { const t = L && (L.tpl[c] || (L.warming && L.warming[c])); return t && t.scene && t.scene.userData.upAt ? +((now - t.scene.userData.upAt) / 1000).toFixed(1) : null; })() };
    }
    return { rows, up: window.OEWorld && OEWorld.uploadStats ? OEWorld.uploadStats() : null };
  }).catch(e => ({ error: String(e) }));
  if (RATE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  // the deck's own hours (game.json hours, issue 327): its visitors there while it is open, none once it has closed, and
  // there again in the morning once it opens
  const H = (G.hours || {})[grp.hours] || null;
  if (!H) fail(`SHIBUYA SKY's group names no hours of game.hours (${grp.hours})`);
  else {
    const at = async hm => { const [hh, mm] = hm.split(':').map(Number); return p.evaluate(async min => { const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, min); for (let i = 0; i < 10; i++) { g.advance(0.1); await new Promise(r => setTimeout(r, 0)); } return g.visitors.shown().filter(v => v.group === 'sky-stage').length; }, hh * 60 + mm); };
    const shut = (h, m) => { const [a, b] = h.split(':').map(Number); return a * 60 + b + m; }, hm = t => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    const late = await at(hm(shut(H.close, 1))), early = await at(hm(shut(H.open, -30))), back = await at(hm(shut(H.open, 30)));
    if (late) fail(`after the deck closes (${H.close}), ${late} of its visitors are still drawn`); else ok(`after the deck closes at ${H.close}, nobody on it`);
    if (early) fail(`before the deck opens (${H.open}), ${early} of its visitors are drawn`); else ok(`before it opens at ${H.open}, nobody on it`);
    if (back < Math.min(want, shown.length)) fail(`once the deck opens (${H.open}), ${back} of its visitors drawn, not ${Math.min(want, shown.length)}`); else ok(`open again in the morning: ${back} on it`);
    // and its lift (hours "lift"): out of the hours its street stop takes nobody up to an empty deck and says when it
    // opens, and in them it offers the ride
    const lift = (G.lifts || []).find(l => l.id === H.lift);
    if (!H.lift || !lift) fail(`SHIBUYA SKY's hours name no lift of game.lifts (${H.lift}): a player rides up to an empty deck out of its hours`);
    else {
      // (stood at the stop and the world run on until its prompt comes, up to 120 s of the world: SKY GATE's hall is a level
      // fetched as you come to it, and asked at once a runner's phone had nothing to say there, the train's mem, issue 327.
      // Nothing by then: why, in the page's own terms)
      const offer = async t => p.evaluate(async ([min, at]) => {
        const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, min);
        let a = null;
        for (let i = 0; i < 600 && !(a && a.text); i++) {
          Object.assign(g.player, { x: at[0], y: at[1], z: at[2], speed: 0, vz: 0 }); g.advance(0.2); g.frame(0.05);
          a = g.currentAction(); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0));
        }
        if (a && a.text) return { key: a.key || '', text: a.text || '', act: !!a.act };
        const h = g.hero && g.hero(), lv = h && h.state ? h.state().map(q => `${q.id}:${q.state}`).join(' ') : '?';
        return { key: '', text: '', act: false, why: `dialogue ${!!(g.dlg && g.dlg.open)}, a sheet ${!!(g.uiOpen && g.uiOpen())}, cine ${!!(g.cine && g.cine.active)}, tour ${!!(window.OEOnboard && OEOnboard.active())}; you ${g.player.mode} at ${g.player.x.toFixed(1)},${g.player.y.toFixed(1)},${g.player.z.toFixed(1)}, the stop ${at.map(v => v.toFixed(1)).join(',')}; levels ${lv}` };
      }, [t, lift.stops[0].at]);
      const shutA = await offer(shut(H.last || H.close, 5)), openA = await offer(19 * 60 + 30);
      if (!shutA || shutA.act || !shutA.text.includes(H.open)) fail(`after the last entry (${H.last || H.close}) SKY's lift at the street ${shutA && shutA.text ? (shutA.act ? `offers "${shutA.text}"` : `says "${shutA.text}", not when it opens`) : `says nothing (${shutA && shutA.why})`}`);
      else ok(`after the last entry, its lift says "${shutA.text}"`);
      if (!openA || !openA.act) fail(`at 19:30 SKY's lift at the street offers no ride up (${openA && openA.text ? openA.text : `nothing: ${openA && openA.why}`})`); else ok(`at 19:30 its lift offers "${openA.text}"`);
    }
  }
  if (shown.length < want) {
    fail(`with the machine ${RATE} times slower, ${shown.length} of SHIBUYA SKY's ${want} visitors drawn in ${s} s`);
    console.log(`     (each character's way in, s ago: ${JSON.stringify(why).slice(0, 3000)})`);
  } else ok(`with the machine ${RATE} times slower, all ${want} of SHIBUYA SKY's visitors drawn in ${s} s`);
  await b.close();
  console.log(bad ? `${bad} failures` : 'sky_busy ok');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${String(e).slice(0, 400)}`); process.exit(1); });
