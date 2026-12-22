// Two of one body side by side (issue 321). The crowd is cast once, a few dozen bodies over its hundreds, so any two of
// one body who walk the same way meet; at the Scramble's kerbs they stood shoulder to shoulder, the same face and ponytail
// in two colours (far-band's and hero-albedo's sheets at dusk). actors.js slotFree passes over a place within TWIN_R of
// someone of one's own body standing; this stands the Scramble's crowd at dusk (CROWD of the map's people, DRY seconds
// of the game) and every 10 s for SAMPLES samples lists each two of one character (people.js p.far: the body drawn
// and its face) standing at their places within NEAR m of each other and R of the crossing's middle. Fails (exit 1) on
// more than RATIO of what chance would give (below). Prints how many stood there at each sample, so that a pass is seen
// to have measured a crowd.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/kerb_twins.js [WxH, default 1440x900]   (390x844: a phone; DRY=90 SAMPLES=6 CROWD=1600 RATIO TIER PORT)
(async () => {
  const { chromium } = require('playwright');
  const { startPlay } = require('./start_play');
  const [,, size = '1440x900'] = process.argv;
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, DRY = +(process.env.DRY || 90), SAMPLES = +(process.env.SAMPLES || 6);
  const NEAR = 1.5, R = 45, MID = [369, -1001];
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  const errors = [];
  p.on('pageerror', e => { errors.push(String(e)); console.log(`pageerror: ${String(e).slice(0, 300)}`); });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  await startPlay(p, { asIs: true });
  await p.evaluate(async crowd => {
    const g = window.__game, pl = g.player, nav = g.nav, at = [356.0, -985.3];
    for (let i = 0; i < 200 && g.arriving && g.arriving(); i++) { g.settleArrival(); g.advance(0.1); }
    if (g.cine && g.cine.active) g.cine.skip();
    g.setClock(g.clock.y, 10, 10, 17 * 60 + 38); g.clock.scale = 1;
    if (g.crowdAuto) g.crowdAuto(false); g.crowd.active = Math.min(g.crowd.P.length, crowd);
    if (g.weather) g.weather.set('clear', { now: true });
    pl.x = at[0]; pl.y = at[1]; const f = nav.floorAt(pl.x, pl.y, nav.terrain(pl.x, pl.y) + 1); pl.z = f ? f.z : nav.terrain(pl.x, pl.y); pl.mode = 'foot'; pl.speed = 0;
  }, +(process.env.CROWD || 1600));
  const play = s => p.evaluate(n => { const g = window.__game; for (let i = 0; i < n; i++) { g.player.speed = 0; if (g.cine && g.cine.active) g.cine.skip(); g.advance(1); } }, Math.round(s));
  for (let t = 0; t < DRY; t += 10) await play(10);
  const twins = [];
  let cast = 0, seenT = 0, chanceT = 0;
  for (let s = 0; s < SAMPLES; s++) {
    const r = await p.evaluate(([NEAR, R, MID]) => {
      const g = window.__game, P = g.crowd.P, st = [], bodyOf = q => q.far || (q.look && q.look.character); // (the body drawn, people.js p.far; look.character is the doll's it was cast from, and counted by it this passed on people nobody saw, L80)
      for (let i = 0; i < g.crowd.active; i++) {
        const q = P[i];
        const who = bodyOf(q);
        if (!who || !q.T || (q.ph !== 'wait' && q.ph !== 'linger') || Math.hypot(q.x - q.T.x, q.y - q.T.y) > 0.6) continue;
        if (Math.hypot(q.x - MID[0], q.y - MID[1]) > R) continue;
        st.push(q);
      }
      const out = [];
      let close = 0;
      for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
        const a = st[i], c = st[j];
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d < NEAR) close++;
        if (bodyOf(a) !== bodyOf(c)) continue;
        const mates = (a.lead >= 0 ? a.lead : a.id) === (c.lead >= 0 ? c.lead : c.id);
        if (d < NEAR) out.push({ who: bodyOf(a), d: +d.toFixed(2), at: [+a.x.toFixed(1), +a.y.toFixed(1)], ids: [a.id, c.id], mates, ph: a.ph + '/' + c.ph });
      }
      const share = {}; for (const q of st) share[bodyOf(q)] = (share[bodyOf(q)] || 0) + 1;
      const chance = close * Object.values(share).reduce((t, n) => t + (n / st.length) ** 2, 0);
      return { standing: st.length, bodies: new Set(st.map(bodyOf)).size, twins: out, close, chance, share: Object.entries(share).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, n]) => `${k} ${Math.round(100 * n / st.length)}%`).join(', '), mates: out.filter(t => t.mates).length };
    }, [NEAR, R, MID]);
    cast = Math.max(cast, r.standing); seenT += r.twins.length; chanceT += r.chance;
    console.log(`sample ${s + 1}: ${r.standing} standing within ${R} m of the crossing, ${r.bodies} bodies among them, ${r.twins.length} two(s) of one body within ${NEAR} m (${r.mates} of them one group's; the most: ${r.share})`);
    for (const t of r.twins) if (!twins.some(q => q.ids.join() === t.ids.join())) twins.push(t);
    await play(10);
  }
  await b.close();
  if (errors.length) { console.log(`FAIL ${errors.length} page error(s)`); process.exit(1); }
  if (cast < 20) { console.log(`FAIL only ${cast} stood at the Scramble's kerbs: nothing measured`); process.exit(1); }
  // (none at all is more than a crowd of twelve bodies can give, a third of them one: held to at most RATIO of what chance
  // would stand side by side, the neighbours within NEAR m of one body as often as the bodies' shares make them. Without
  // actors.js TWIN_R it was 1.0 of chance, and with it about a half)
  // (measured over five plays of each, December 2026: with the rule, 0.58 to 0.87 of chance on a desktop and 0.47 to 0.85
  // on a phone; without it 0.97 to 0.99 and 0.85 to 1.03. A desktop's 330 standing part the two at 0.92; a phone's 120 are
  // too few to, and hold it only from breaking outright, at 0.95)
  const RATIO = +(process.env.RATIO || (phone ? 0.95 : 0.92)), k = chanceT ? seenT / chanceT : 0;
  const said = `${seenT} two(s) of one body side by side over the samples against ${chanceT.toFixed(0)} by chance (${k.toFixed(2)} of it), up to ${cast} standing`;
  if (k > RATIO) { console.log(`FAIL two of one body stand side by side as often as chance has them: ${said}, held to ${RATIO}; e.g. ${twins.slice(0, 4).map(t => `${t.who} ${t.d} m at (${t.at})`).join('; ')}`); process.exit(1); }
  console.log(`ok   two of one body side by side at the Scramble: ${said}, held to ${RATIO}`);
})();
