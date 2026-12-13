// Stills of the walk's talks close to the face (the talks' performances, docs/STORY.md "The talks"): Saki at her kerb
// (web/game/locals.js) and Taro on the roof (walktalk.js "Above the crossing"), each talk opened as a player opens it and
// its first line typed on, a still of the whole frame and of the speaker's face every few tenths of a second while the
// line is typed (mouth moving), and one after it (mouth shut). Prints for each still the face's weights: the jaw
// (viseme_aa; the open of face.state, all the vowels), the lids (eyeBlink), and whether the speaker carries a face at all (no face: "no shapes").
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/talk_face_shot.js out_dir [WxH] [blue|night]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [,, OUT = '/tmp/talk-face', size = '1440x900', hour = 'blue'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desk';
const PORT = process.env.PORT || 8800;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(([tier, hour]) => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: 'clear', film: false }));
    } catch (e) { /* storage blocked */ }
  }, [process.env.TIER || (phone ? 'low' : 'high'), hour]);
  const p = await ctx.newPage();
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log(`pageerror: ${String(e).slice(0, 300)}`); });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 }).catch(() => {});
  const frames = n => p.evaluate(async n => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); } }, n);
  // the speaker's face this frame: where its head is on the screen, and its jaw and lids
  const face = () => p.evaluate(() => {
    const g = window.__game, cam = g.camera, f = g.faces && g.faces(), who = g.dlg.line && g.dlg.line.npc, rigs = [];
    let how = 'not chosen';
    // (the one this still is of, as the harness put them: never "whoever's talk is open", which framed Saki for Rie)
    if (window.__tfsRig) rigs.push(window.__tfsRig);
    for (const [rig, o] of f || []) if (rig === window.__tfsRig) how = o.line ? 'speaking' : o.listen ? 'listening' : 'chosen';
    for (const rig of rigs) {
      let head = null; rig.root.traverse(b => { if (b.isBone && /Head$/.test(b.name) && !head) head = b; });
      if (!head) continue;
      const V = cam.position.constructor, w = head.getWorldPosition(new V()), d = w.distanceTo(cam.position), v = w.clone().add(new V(0, 0.06, 0)).project(cam);
      const ms = (rig.face && rig.face.meshes) || [], dict = ms.length && ms[0].morphTargetDictionary;
      const at = k => (dict && k in dict ? +ms.reduce((v, m) => Math.max(v, m.morphTargetDictionary && k in m.morphTargetDictionary ? m.morphTargetInfluences[m.morphTargetDictionary[k]] : 0), 0).toFixed(2) : null); // (the largest of the face's meshes: head, teeth)
      return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, s: Math.max(160, Math.min(520, 0.55 / (d * Math.tan(cam.fov * Math.PI / 360)) * innerHeight / 2)),
        shapes: !!dict, jaw: at('viseme_aa'), blink: at('eyeBlink'), typing: !!(g.dlg.line && g.dlg.line.at < g.dlg.line.text.length), how, open: rig.face ? +rig.face.state.open.toFixed(2) : null, who: who ? who.name : null };
    }
    return null;
  });
  const shoot = async (name, r) => {
    await p.evaluate(() => new Promise(res => { if (!window.__draw) return res(); window.__draw.all = true; requestAnimationFrame(() => requestAnimationFrame(res)); }));
    try {
      await p.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), timeout: 300000 });
      if (r) {
        const c = { x: Math.max(0, Math.min(W - r.s, r.x - r.s / 2)), y: Math.max(0, Math.min(H - r.s, r.y - r.s / 2)), width: Math.min(r.s, W), height: Math.min(r.s, H) };
        await p.screenshot({ path: path.join(OUT, `${tag}-${name}-face.png`), clip: c, timeout: 300000 });
      }
    } finally { await p.evaluate(() => { if (window.__draw) window.__draw.all = false; }).catch(() => {}); }
  };
  const film = async who => {
    for (let k = 0; k < 6; k++) {
      await frames(k ? 5 : 8);
      const r = await face();
      if (!r) { console.log(`${who} ${k}: no talking face chosen`); bad++; break; }
      console.log(`${who} ${k}: ${r.shapes ? `jaw ${r.jaw} lids ${r.blink} open ${r.open}, ${r.how || 'no face chosen'}` : 'no shapes'}${r.typing ? ' (typing)' : ''} [${r.who}]`);
      await shoot(`${who}-${k}`, r);
    }
    await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 200 && g.dlg.line && g.dlg.line.at < g.dlg.line.text.length; i++) g.frame(0.05); });
    await frames(10);
    const r = await face();
    if (r) { console.log(`${who} after the line: ${r.shapes ? `jaw ${r.jaw} lids ${r.blink}` : 'no shapes'}`); await shoot(`${who}-said`, r); }
    await p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 80 && g.dlg.open; i++) { g.dlg.next(false); g.frame(0.05); await new Promise(r => setTimeout(r, 0)); } });
    await frames(10);
  };

  // WHO (comma separated, default saki,taro): a regular of locals.js is put out by the clock and talked to with E; Taro in
  // his turn of the walk's line; anyone else of the map's people (nagi, aoi, ren ...) stood beside and given a line
  const WHO = (process.env.WHO || 'saki,taro').split(',');
  const LOCALS = await p.evaluate(() => { const L = window.__game.locals && window.__game.locals(); return L ? L.state().map(q => q.id) : []; });
  for (const id of WHO) {
    let why;
    await p.evaluate(() => { const g = window.__game; window.__tfsRig = null; if (g.dlg.open) g.dlg.drop(); const K = g.pastimes && g.pastimes.konbini; if (K && K.on) K.leave(); for (let i = 0; i < 30; i++) g.frame(0.05); });
    if (id === 'clerk') {
      // the konbini's clerk: in at the shop's door, a rice ball asked for at the till (the clerk says its price)
      why = await p.evaluate(async () => {
        const g = window.__game, P = g.pastimes, S = P.shops.sites.find(s => s.kind === 'konbini'), K = P.konbini;
        if (!S) return 'no shop';
        g.spawn([S.at[0] - 4, S.at[1] - 6]);
        for (let i = 0; i < 300 && !K.ext; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 50)); }
        if (!K.ext) return 'its front never built';
        const e = K.ext; g.spawn([e.at[0] + e.n[0] * 1.2, e.at[1] + e.n[1] * 1.2]);
        K.enter();
        for (let i = 0; i < 400 && !(K.covers && K.clerk && K.clerk.face !== undefined); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 60)); }
        if (!K.clerk) return `no clerk (${K.clerkWhy})`;
        window.__tfsRig = K.clerk;
        for (let i = 0; i < 40; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); }
        K.buy(0);
        return K.clerk.face ? '' : `the clerk (${K.clerkWhy}) has no face`;
      });
      if (why) { console.log(`clerk: ${why}`); bad++; } else await film('clerk');
      continue;
    }
    if (LOCALS.includes(id)) {
      why = await p.evaluate(async id => {
        const g = window.__game, L = g.locals(), c = g.clock;
        for (let k = 0; k < 240; k++) { const m = (c.min + k) % 1440, q = L.plan(id, m, false); if (q && !q.off) { if (k) g.setClock(c.y, c.m, c.d, m); break; } }
        const pl = L.plan(id, g.clock.min, false); if (!pl) return 'no plan';
        g.spawn([pl.x + 30, pl.y]);
        for (let i = 0; i < 400; i++) { g.frame(0.05); const s = L.state().find(q => q.id === id); const f = s.out && [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); if (f && f.rig) break; if (i % 10 === 9) await new Promise(r => setTimeout(r, 50)); }
        const s = L.state().find(q => q.id === id); if (!s.out) return 'not out';
        const fig = [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); window.__tfsRig = fig && fig.rig;
        const fa = pl.face ? Math.atan2(pl.face[0] - s.x, pl.face[1] - s.y) : 0, a = fa + 0.3;
        g.spawn([s.x + Math.sin(a) * 1.7, s.y + Math.cos(a) * 1.7]);
        g.player.h = Math.atan2(s.x - g.player.x, s.y - g.player.y); g.cam.yaw = g.player.h;
        for (let i = 0; i < 10; i++) g.frame(0.05);
        return '';
      }, id);
      if (!why) {
        if (phone) { const r = await p.locator('#gp-main').boundingBox().catch(() => null); if (r) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); } else await p.keyboard.press('KeyE');
        await p.waitForTimeout(300);
        if (!(await p.evaluate(() => !!window.__game.dlg.open))) why = 'E opened no talk';
      }
    } else {
      why = await p.evaluate(async id => {
        const g = window.__game, T3 = window.THREE, n = g.npcs.find(q => q.id === id), t = g.walkTalk();
        if (!n) return 'not among the map\'s people';
        if (id === 'taro' && t) t.startAt('air');
        let at = null;
        for (const da of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
          const x = n.x + Math.sin((n.h || 0) + da) * 1.6, y = n.y + Math.cos((n.h || 0) + da) * 1.6;
          if (!g.nav.walk(x, y, n.z, true).ok || !g.nav.room(x, y, n.z, 0.35) || !g.nav.floorAt(x, y, n.z + 1)) continue;
          if (g.nav.clearFraction(new T3.Vector3(x, n.z + 1.55, -y), new T3.Vector3(n.x, n.z + 1.55, -n.y)) < 0.99) continue;
          at = [x, y]; break;
        }
        if (!at) return 'nowhere to stand beside them';
        const pl = g.player; pl.x = at[0]; pl.y = at[1]; pl.z = n.z; pl.vz = 0; pl.speed = 0; pl.ground = true; pl.h = Math.atan2(n.x - pl.x, n.y - pl.y); g.cam.snap = true;
        g.advance(0.3);
        for (let i = 0; i < 300 && !(n.rig && n.rig.face); i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 50)); }
        window.__tfsRig = n.rig;
        if (id === 'taro' && t) return t.talk(n) ? '' : 'nothing to say';
        return g.talkAs(id, ['Have you been waiting long? The lights have changed twice, and still nobody has come.', 'I keep thinking she will be on the next train.']) ? '' : 'talkAs refused';
      }, id);
    }
    if (why) { console.log(`${id}: ${why}`); bad++; } else await film(id);
  }
  await b.close();
  console.log(bad ? `${bad} fault(s)` : 'done');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(String(e).slice(0, 400)); process.exit(1); });
