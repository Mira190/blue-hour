// The commissions played (docs/COMMISSIONS.md "Checks"): for each note of commissions.js, the walk set to its hour and
// sky, the player stood near its subject, photo mode opened and its lens turned onto the subject from a ring of places
// round it (near to far, low to high), until the frame meets the note; then the shot is taken. Fails on a note no place
// meets, a shot that met it and was not kept or not paid, a note that met nothing and said nothing, or the notebook's
// page without the print. A still of each kept shot goes to OUT, for the contact sheet.
//   xvfb-run -a node tools/commissions_play.js [OUT]          (VW=390 VH=844 for a phone; ONLY=id,id)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || '/tmp/commissions';
const SZ = (process.argv[3] || '').split('x'); // (a size given as tools/check.sh gives it: 390x844)
const VW = +(SZ[1] ? SZ[0] : process.env.VW || 1440), VH = +(SZ[1] ? SZ[1] : process.env.VH || 900), phone = VW < 600;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
// each note's hour (minutes), sky, and where the walk is set down to stream its subject in
const PLAN = {
  yamanote: { min: 16 * 60, sky: 'clear', near: [420, -985] },
  ginza: { min: 16 * 60 + 30, sky: 'clear', near: [548, -1030] },
  s109: { min: 19 * 60 + 30, sky: 'clear', near: [300, -1000] },
  green: { min: 17 * 60, sky: 'clear', near: [506, -1112], z: 236 }, // (on SHIBUYA SKY's roof: the note asks for the crossing from high over it)
  hachiko: { min: 15 * 60, sky: 'rain', near: [380, -1040] },
  koban: { min: 21 * 60, sky: 'clear', near: [402, -1020] },
  nonbei: { min: 22 * 60, sky: 'clear', near: [447.4, -963] },
  cat: { min: 12 * 60 + 30, sky: 'clear', near: [375.9, -1049.5] },
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('cm-once')) { sessionStorage.setItem('cm-once', '1'); localStorage.removeItem('bh.commissions.v1'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
  // (a shot saves a PNG by a link's click: the downloads are let go)
  p.on('download', d => d.cancel().catch(() => {}));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__game.walkStart({ t: 'blue', w: 'clear' }));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  const G = (fn, a) => p.evaluate(fn, a);
  // (a talk of the walk's people up: put away, as a player would, before photo mode, which waits for it)
  const hush = () => G(async () => { const g = window.__game; for (let i = 0; i < 20 && (g.dlg.open || g.cine.active); i++) { if (g.dlg.quit) g.dlg.quit(); else if (g.dlg.close) g.dlg.close(); if (g.cine.active) g.cine.skip(); g.frame(0.05); await new Promise(r => setTimeout(r, 20)); } return g.dlg.open; });
  const C = await G(() => { const c = window.__game.commissions; return c ? c.LIST.map(q => q.id) : null; });
  if (!C) { fail('no commissions on the walk (window.__game.commissions)'); await b.close(); process.exit(1); }
  // every note open, for the play (a player meets them three at a time, the next as one is kept)
  await G(ids => { const c = window.__game.commissions; c.forget(); for (const id of ids) c.offer(id); }, C);
  const cash0 = await G(() => window.__game.purse().balance().cash);
  let paidSum = 0;
  for (const id of C) {
    if (ONLY && !ONLY.includes(id)) continue;
    const P = PLAN[id];
    // ---- the hour, the sky, the walk set down near the subject and the world round it streamed in
    await G(async ([P]) => {
      const g = window.__game; if (g.photo.on) g.photoMode(false);
      if (g.dlg.open && g.dlg.quit) g.dlg.quit(); if (g.cine.active) g.cine.skip();
      g.setClock(g.clock.y, g.clock.m, g.clock.d, P.min);
      if (g.weather && g.weather.set) g.weather.set(P.sky, { now: true });
      g.spawn(P.near, P.z);
      for (let i = 0, w0 = Date.now(); i < 140 && Date.now() - w0 < 90000; i++) { g.frame(0.05); g.marks.frame(); if (g.finds) g.finds.update(0.05); await new Promise(r => setTimeout(r, 30)); }
    }, [P]);
    // ---- a moving subject waited for: a car of the line in its stretch, the walk lit with time left to take it, the cat made
    const there = await G(async id => {
      const g = window.__game, c = g.commissions, want = id === 'green' ? () => { const X = g.crowd.plazas && g.crowd.plazas.length; return X && c.where(id).length && (() => { let b = null; for (const q of g.crowd.plazas) if (!b || Math.hypot(q.x - 368, q.y + 1002) < Math.hypot(b.x - 368, b.y + 1002)) b = q; const left = b.j.green[3] - 6 - b.j.t; return b.walk() && left > Math.min(10, (b.j.green[3] - 6) * 0.6); })(); } : () => { const n = c.LIST.find(q => q.id === id).near * 0.85; return c.where(id).some(q => Math.hypot(q.x - g.player.x, q.y - g.player.y) < n); }; // (a train's car near enough to where you stand)
      // (waited on the world's clock, up to five minutes of it (two and a half of the scramble's cycles), never the wall's:
      // a runner slower than a session's machine gave up before the world got there, and the lens was turned on a red
      // crossing 324 times. The wall's cap is only for a world that has stopped. The walk is taken with time left in it:
      // one caught in its last seconds ended while the lens was turned)
      let i = 0; const w0 = Date.now();
      for (; !want() && i < 3000 && Date.now() - w0 < 900000; i++) { g.frame(0.1); if (g.finds) g.finds.update(0.1); if (i % 25 === 24) await new Promise(r => setTimeout(r, 20)); }
      return { at: c.where(id), met: !!want(), s: i / 10, wall: Math.round((Date.now() - w0) / 1000) };
    }, id);
    if (!there.met || !there.at.length) { fail(`${id}: its subject never came in ${there.s} s of the world's time (${there.wall} s of the wall; ${JSON.stringify(there.at)})`); continue; }
    await hush();
    // ---- photo mode, the lens turned onto the subject from a ring of places round it until the frame meets the note
    const r = await G(async id => {
      const g = window.__game, c = g.commissions, ph = g.photo, THREE = window.THREE, note = c.LIST.find(q => q.id === id);
      g.photoMode(true);
      if (!g.photo.on) { const t = document.getElementById('g-title'); return { why: `photo mode did not open (title ${t && !t.hidden ? 'shown' : 'hidden'}, closeup ${!!g.closeup}, cine ${g.cine.active && g.cine.label}, dlg ${g.dlg.open})` }; }
      const tries = [], RAD = Math.PI / 180;
      // (the nearest the note allows first: a subject's size over a frame's share, then further and higher)
      const dists = note.above ? [140, 200, 260] : [note.h / 0.5, note.h / 0.3, note.h / 0.2, note.h / 0.12].map(d => Math.min(d, note.near * 0.9)).filter((d, i, a) => a.indexOf(d) === i);
      const pitches = note.above ? [55, 70, 40] : [4, 12, 22, 35];
      const fovs = [g.camera.fov, 30, 18];
      // (the lens where photo mode puts it, photo.js photoCamera, without a frame drawn for each place tried)
      const pose = window.__cmPose = () => { const cam = g.camera; window.OECine.around(ph.focus, ph.az, ph.dist * Math.cos(ph.pitch), ph.dist * Math.sin(ph.pitch), cam.position); cam.position.y = Math.max(cam.position.y, g.nav.groundBelow(cam.position.x, -cam.position.z, cam.position.y) + 0.4); cam.up.set(0, 1, 0); cam.lookAt(ph.focus); cam.fov = ph.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
      for (const P0 of c.where(id).sort((a, b) => Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y)).slice(0, 6)) {
        for (const fov of fovs) for (const d of dists) for (const pit of pitches) for (let a = 0; a < 360; a += 30) {
          const look = new THREE.Vector3(P0.x, P0.z, -P0.y);
          ph.focus.copy(look); ph.anchor.copy(look);
          Object.assign(ph, { az: a * RAD, pitch: pit * RAD, dist: d * 50 / fov, fov });
          pose();
          const j = c.judge(id);
          if (!j.why) return { at: [a, pit, +d.toFixed(1), fov], look: [P0.x, P0.y, P0.z], j, tries: tries.length };
          tries.push(j.why);
          if (tries.length % 60 === 59) await new Promise(r => setTimeout(r, 0));
        }
      }
      const n = {}; for (const w of tries) n[w] = (n[w] || 0) + 1;
      return { why: 'no place met it', n };
    }, id);
    if (r.why) { fail(`${id}: ${r.why} ${JSON.stringify(r.n || '')}`); continue; }
    // ---- taken: kept on its note, paid into the purse, the print on the notebook's page
    const before = await G(() => window.__game.purse().balance().cash);
    await p.waitForTimeout(600);
    const j3 = await G(id => { window.__cmPose(); const j = window.__game.commissions.judge(id); window.__game.snapPhoto(); return j; }, id);
    if (j3.why) console.log(`(${id}: at the shot itself the frame says ${JSON.stringify(j3)})`);
    await p.waitForTimeout(500);
    const k = await G(id => { const g = window.__game, c = g.commissions, e = c.done()[id]; return { kept: !!e, img: !!(e && e.img), pay: e ? e.pay : 0, cash: g.purse().balance().cash, open: c.open() }; }, id);
    if (!k.kept) fail(`${id}: met (${JSON.stringify(r.j)}) and not kept`);
    else if (!k.img) fail(`${id}: kept without its print`);
    else if (k.cash - before !== k.pay) fail(`${id}: kept, and the purse took ${k.cash - before} for ¥${k.pay}`);
    else { paidSum += k.pay; ok(`${id}: met from ${JSON.stringify(r.at)} (az°, pitch°, m, fov) after ${r.tries} tries, ${r.j.d} m off, ${(r.j.share * 100).toFixed(0)}% of the frame's height; kept and ¥${k.pay} paid`); }
    await G(() => { const g = window.__game, c = g.photo; c.on && g.photoMode(false); });
    // (the still: the frame as it was taken, from photo mode once more)
    await G(async ([id, at, lk]) => { const g = window.__game, ph = g.photo, THREE = window.THREE; g.photoMode(true); const look = new THREE.Vector3(lk[0], lk[2], -lk[1]); ph.focus.copy(look); ph.anchor.copy(look); Object.assign(ph, { az: at[0] * Math.PI / 180, pitch: at[1] * Math.PI / 180, dist: at[2] * 50 / at[3], fov: at[3] }); window.__cmPose(); for (let i = 0; i < 3; i++) g.frame(0); }, [id, r.at, r.look]);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/${id}-${VW}x${VH}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
    await G(() => { const g = window.__game; if (g.photo.on) g.photoMode(false); });
  }
  // ---- the notebook's tab: the notes, the kept ones with their prints
  await G(() => { const g = window.__game; g.finds.show('@comm'); });
  await p.waitForTimeout(700);
  const pg = await G(() => { const e = document.getElementById('g-book'); return { open: !e.hidden, notes: e.querySelectorAll('.gc-note').length, prints: e.querySelectorAll('.gc-note.done img').length, tab: !!e.querySelector('[data-id="@comm"]') }; });
  if (!pg.open || !pg.tab || !pg.notes) fail(`the notebook's commissions page: ${JSON.stringify(pg)}`);
  else ok(`the notebook's commissions page: ${pg.notes} notes, ${pg.prints} prints`);
  await p.screenshot({ path: `${out}/notebook-${VW}x${VH}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
  // ---- a frame with the subject in it that misses says what it wants (the koban by day: not at this hour)
  if (!ONLY || ONLY.includes('koban')) {
    await hush();
    const miss = await G(async () => {
      const g = window.__game, c = g.commissions, THREE = window.THREE;
      c.forget(); c.offer('koban');
      g.setClock(g.clock.y, g.clock.m, g.clock.d, 12 * 60); g.spawn([402, -1020]); for (let i = 0; i < 30; i++) g.frame(0.05);
      for (let i = 0; i < 20 && g.dlg.open; i++) { if (g.dlg.quit) g.dlg.quit(); g.frame(0.05); }
      g.photoMode(true); const w = c.where('koban')[0], ph = g.photo; ph.focus.copy(new THREE.Vector3(w.x, w.z, -w.y)); ph.anchor.copy(ph.focus);
      for (let a = 0; a < 360; a += 30) { Object.assign(ph, { az: a * Math.PI / 180, pitch: 8 * Math.PI / 180, dist: 16, fov: 50 }); window.__cmPose(); if (c.judge('koban').why === 'light') break; }
      const why = c.judge('koban').why;
      document.querySelectorAll('.g-toast, #g-toast').forEach(e => { e.dataset.was = e.textContent; });
      g.snapPhoto();
      // (the word waits its turn behind the shot's own notice: hud.js toast, one at a time)
      let t = '';
      for (let i = 0; i < 80 && !/After dark/i.test(t); i++) { await new Promise(r => setTimeout(r, 250)); t = [...document.querySelectorAll('.g-toast')].map(e => e.textContent).join(' | ') + ' | ' + ((document.getElementById('g-toasts') || {}).dataset || {}).next; } // (shown, or waiting its turn: hud.js toast; a runner's slow frames keep the shot's own notice up longer)
      const talk = document.getElementById('game-stage').classList.contains('talk-on');
      t = `${c.said}${/After dark/i.test(t) ? ' (shown)' : talk ? ' (held behind a talk)' : ' (not shown)'}`;
      g.photoMode(false);
      return { why, t, kept: !!c.done().koban, me: c.judge('koban').me };
    });
    if (miss.kept) fail(`the koban by day was kept: ${JSON.stringify(miss)}`);
    else if (miss.why !== 'light' || !/After dark/i.test(miss.t) || /not shown/.test(miss.t)) fail(`the koban by day: no word of what the note wants (${JSON.stringify(miss)})`);
    else ok(`the koban by day is not kept, and the note says so: "${miss.t}"`);
  }
  const cash1 = await G(() => window.__game.purse().balance().cash);
  console.log(`paid ¥${paidSum} in all; the purse's cash ${cash0} -> ${cash1}`);
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'commissions: all well');
  process.exit(errors.length ? 1 : 0);
})();
