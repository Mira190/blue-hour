// Stills of the walk's air challenges (docs/AIR.md), as a player sees them: each course from the helicopter's chase view
// as it comes to its first gate and to its middle one (the beam laid across the way, the next pointing up), and a jump:
// the free fall, the canopy open over the city, the final over its mark. At the hour asked, on the size asked.
//   xvfb-run -a node tools/air_shot.js out_dir [WxH] [hour: day|blue|night] [sky: clear|rain]
// Then: python3 tools/contact_sheet.py out_dir/*.png -o sheet.jpg (or as that tool asks).
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/air-shot', size = '1440x900', hour = 'blue', sky = 'clear'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = `${phone ? 'phone' : 'desk'}-${hour}`;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log(`FAIL pageerror: ${String(e).slice(0, 300)}`); });
  fs.mkdirSync(out, { recursive: true });
  // (stills force the desktop's tier: AGENTS.md; a phone's frame keeps its own size)
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const hr = { day: 'noon', blue: 'blue', dusk: 'blue', night: 'night' }[hour] || hour;
  await p.evaluate(async ([hr, sky]) => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: sky });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
    g.walkUp();
    for (let i = 0; i < 8; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
    g.air().pinWind([0, 0]); g.chute().pinWind([0, 0]);
  }, [hr, sky]);
  // (the helicopter's own model in before you get in, not the kit's stand-in: the model takes its place only with nobody aboard)
  await p.evaluate(() => { const g = window.__game, h = g.heli, P = g.player, st = h.st; Object.assign(P, { x: st.x + 4, y: st.y + 4, z: st.z }); g.advance(0.05); h.want(); if (h.hurry) h.hurry(); g.hold(false); });
  await p.waitForFunction(() => window.__game.heli.loaded(), null, { timeout: 600000, polling: 1000 }).catch(() => console.log('(the helicopter\'s model not in after 10 minutes)'));
  await p.evaluate(() => { const g = window.__game; g.hold(true); g.enterHeli(); for (let i = 0; i < 60; i++) g.advance(0.05); });
  // a frame let run until what is near the camera has come in (the map is built round the player), then taken
  const shot = async (name, ms = 9000) => {
    await p.evaluate(() => window.__game.hold(false));
    await p.waitForTimeout(ms);
    await p.screenshot({ path: `${out}/${tag}-${name}.png`, timeout: 240000 }); // (the world running: a held page draws no frame to take)
    await p.evaluate(() => window.__game.hold(true));
    console.log(`ok   ${tag}-${name}.png`);
  };
  const courses = await p.evaluate(() => window.__game.air().courses.map(c => c.id));
  for (const id of courses) {
    for (const which of ['first', 'middle']) {
      await p.evaluate(([id, which]) => {
        const g = window.__game, A = g.air(), st = g.heli.st;
        A.start(id);
        const C = A.course, k = which === 'first' ? 0 : Math.floor(C.gates.length / 2);
        A.at(k); // (the gates before it flown: their lamps up, this one's across the way, the next's pointing up)
        const G = C.gates[k], n = G.n, back = 55;
        Object.assign(st, { x: G.at[0] - n[0] * back, y: G.at[1] - n[1] * back, z: G.at[2] - 1.6, h: Math.atan2(n[0], n[1]), vx: n[0] * 12, vy: n[1] * 12, vz: 0, landed: false, on: true, yawRate: 0 });
        g.heli.place();
        g.cam.yaw = st.h; g.cam.pitch = 0.12; g.cam.dist = 20;
        // (the lamps swung as a flight leaves them: this gate's down across the way, the next's up)
        for (let i = 0; i < 120; i++) { g.stick(0, 0.3, 0); g.advance(0.05); Object.assign(st, { x: G.at[0] - n[0] * back, y: G.at[1] - n[1] * back, z: G.at[2] - 1.6 }); g.heli.place(); }
        g.stick(0, 0, 0);
      }, [id, which]);
      await shot(`${id}-${which}`);
    }
    await p.evaluate(() => window.__game.air().stop(true));
  }
  // a jump onto Sakura Stage's H: the free fall, the canopy, the final
  await p.evaluate(() => {
    const g = window.__game, C = g.chute(), J = C.data.find(j => j.id === 'sakura'), T = J.target.at, st = g.heli.st;
    Object.assign(st, { x: T[0] + 30, y: T[1] - 320, z: T[2] + 520, vx: 0, vy: 0, vz: 0, landed: false, on: true });
    g.heli.place(); g.advance(0.05); C.arm(J); g.advance(0.05);
    C.jumpFromHeli(J);
    for (let i = 0; i < 70; i++) g.advance(0.05);
  });
  await shot('fall', 5000);
  await p.evaluate(() => {
    const g = window.__game, C = g.chute(), st = C.state, T = C.armed.target.at;
    C.deploy(false);
    for (let i = 0; i < 90; i++) g.advance(0.05);
    // (turned towards the mark, the city ahead)
    st.h = Math.atan2(T[0] - st.x, T[1] - st.y);
    for (let i = 0; i < 30; i++) g.advance(0.05);
  });
  await shot('canopy');
  await p.evaluate(() => {
    const g = window.__game, C = g.chute(), st = C.state, T = C.armed.target.at;
    // (on the final: 70 m out and 30 m over the mark, flying at it)
    const a = Math.atan2(st.x - T[0], st.y - T[1]);
    Object.assign(st, { x: T[0] + Math.sin(a) * 70, y: T[1] + Math.cos(a) * 70, z: T[2] + 30, h: a + Math.PI, u: 10 });
    for (let i = 0; i < 20; i++) g.advance(0.05);
  });
  await shot('final');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
