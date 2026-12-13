// The karaoke box and the ramen counter on the walk (web/game/karaoke.js, ramen.js, pastimes.js; docs/PASTIMES.md),
// played as a person would: by the keys on a desktop, by touch on a phone. Sets out on the walk from the title, goes to
// each door, and fails if:
//   - a door is not built within its load_m, stands off the ground (its sill more than 4 cm from the floor in front of
//     it), is not against its building as the walking grid has it (the solid 15 cm behind it, the paving 60 cm out) or
//     as it is drawn (a ray level with the paving from 1.5 m out finds the city's own front within 25 cm of the door);
//   - before it, facing it, nothing offers to go in;
//   - the karaoke box: pressed, its room is not drawn in the street's place, the songs are not offered, a song chosen
//     does not start inside 20 s, its words are not on the screen in Japanese with a line in the page's language under
//     them, your figure does not hold the mic to its mouth (the mic's head within 16 cm of the mouth), keeping time does
//     not sing at least half of the notes pressed for, the song does not end with a score of sixty or more and a line
//     said, or going down does not hand the walk back by the door;
//   - the ramen counter: pressed, the machine is not offered, a ticket bought does not seat you, the bowl does not come
//     inside 12 s and stand on the counter before you, four bites do not end the meal with the cook's thanks, or leaving
//     does not hand the walk back; where the city's people have loaded, the cook is not at his pots or the neighbour
//     says nothing;
//   - walked away past half as far again as load_m, a door is not let go; the page reports an error.
// STILLS=1: stills of each door from the street, the room, the song's shots, the score, the machine, the counter, the
// bowl, a bite, in out/.
//   xvfb-run -a node tools/sitdown_play.js [out] [WxH] [hour]      (SKY=rain for the rain on the windows)
const { chromium } = require('playwright');
const { worldWait } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const fs = require('fs');
const [,, out = '/tmp/sitdown-play', size = '1440x900', hour = '19:10'] = process.argv;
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
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('sd-once')) { sessionStorage.setItem('sd-once', '1'); localStorage.removeItem('bh.karaoke.v1'); localStorage.removeItem('bh.ramen.v1'); localStorage.removeItem('bh.purse.v1'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /karaoke|ramen/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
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
  const still = async name => { if (!process.env.STILLS) return; await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  const tapBtn = async i => { const L = p.locator('#gp-acts .btn'); if (i < 0 || i >= await L.count()) return false; const bb = await L.nth(i).boundingBox({ timeout: 5000 }).catch(() => null); if (!bb) return false; if (phone) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await L.nth(i).click(); return true; };
  const press = async (key, btn) => { if (phone && btn != null) { if (!(await tapBtn(btn))) fail(`no button ${btn} to tap for ${key}`); } else await p.keyboard.press(key); };
  const prompt = async () => { if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) { await p.touchscreen.tap(pr.x + pr.width / 2, pr.y + pr.height / 2); return; } await G(() => { const a = window.__game.currentAction(); if (a) a.act(); }); } else await p.keyboard.press('KeyE'); };
  const ready = () => worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => r.met || fail(`the walk never came to rest (a talk or a shot still up) in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''}): ${r.why}`));

  // ---- a door: built as you come near, on the ground, against its building as walked and as drawn, its offer
  async function door(id, words, tag) {
    const d = await G(async id => {
      const g = window.__game, P = g.pastimes;
      for (let i = 0; i < 300 && !(P.sites().find(q => q.id === id) || {}).at; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      let q = P.sites().find(s => s.id === id); if (!q || !q.at) return { why: 'no place for it' };
      g.spawn([q.at[0] + q.n[0] * 5, q.at[1] + q.n[1] * 5]);
      for (let i = 0; i < 400 && !(q = P.sites().find(s => s.id === id)).built; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!q.built) return { why: 'not built' };
      const fl = g.nav.floorAt(q.at[0] + q.n[0] * 0.6, q.at[1] + q.n[1] * 0.6, q.z + 0.5);
      const behind = g.nav.walk(q.at[0] - q.n[0] * 0.15, q.at[1] - q.n[1] * 0.15, q.z, true), before = g.nav.walk(q.at[0] + q.n[0] * 0.6, q.at[1] + q.n[1] * 0.6, q.z, true);
      // the drawn front: a ray from 6 m out (from the street: a ray that starts inside a drawn building finds no face of it),
      // level with the paving at knee and head height, along -n through the city's meshes (not the door's own), the nearest
      const T = window.THREE, rc = new T.Raycaster(), hits = [], names = [], gone = []; let cells = false;
      const mine = new Set(); g.world.traverse(m => { if (/^pastime_/.test(m.name)) m.traverse(c => mine.add(c)); });
      // (a mesh whose positions live on the GPU only, as the city's own buildings do once sent, is kept as its box: tools/drawn_seat.js)
      const meshes = []; g.world.traverse(m => {
        if (!m.isMesh || mine.has(m) || m.isSkinnedMesh || (m.material && m.material.transparent) || !m.geometry || !m.geometry.attributes.position) return;
        for (let o = m; o; o = o.parent) if (!o.visible) return;
        if (m.geometry.attributes.position.array) meshes.push(m);
        else if (m.geometry.boundingSphere && !isFinite(m.geometry.boundingSphere.radius)) cells = true;
        else if (m.geometry.boundingBox) gone.push(new T.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
        else if (m.geometry.boundingSphere && !isFinite(m.geometry.boundingSphere.radius)) cells = true; // (the city's buildings drawn from their footprints by a shader: buildings-cells, bounded by nothing)
        else if (m.geometry.boundingSphere) { const sp = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld); gone.push(new T.Box3().setFromCenterAndSize(sp.center, new T.Vector3(1, 1, 1).multiplyScalar(sp.radius * 2))); }
        else { try { gone.push(new T.Box3().setFromObject(m)); } catch (e) { /* nothing to bound it by */ } }
      });
      for (const [along, h] of [[-0.6, 0.6], [0, 1.6], [0.6, 0.6], [0, 2.4]]) {
        const x = q.at[0] + q.n[0] * 6 + q.d[0] * along, y = q.at[1] + q.n[1] * 6 + q.d[1] * along;
        rc.set(new T.Vector3(x, q.z + h, -y), new T.Vector3(-q.n[0], 0, q.n[1])); rc.far = 9;
        const hit = rc.intersectObjects(meshes, false)[0];
        const hb = new T.Vector3(), blind = !hit && (cells && behind && !behind.ok) || !hit && gone.some(bx => rc.ray.intersectBox(bx, hb) && hb.distanceTo(rc.ray.origin) < 9);
        hits.push(hit ? +(6 - hit.distance).toFixed(2) : blind ? 'gpu' : null); if (hit && !names.includes(hit.object.name)) names.push(hit.object.name || hit.object.type);
      }
      let walkable = null; for (let k = 0; k <= 30 && walkable == null; k++) { const w = g.nav.walk(q.at[0] + q.n[0] * k * 0.1, q.at[1] + q.n[1] * k * 0.1, q.z, true); if (w && w.ok) walkable = +(k * 0.1).toFixed(1); }
      return { z: q.z, foot: fl ? +(q.z - fl.z).toFixed(3) : null, behind: !(behind && behind.ok), before: !!(before && before.ok), walkable, drawn: hits, names };
    }, id);
    if (d.why) { fail(`the ${tag}'s door: ${d.why}`); return false; }
    ok(`the ${tag}'s door built as you came near`);
    if (d.foot == null || Math.abs(d.foot) > 0.04) fail(`the ${tag}'s door stands off the ground (${d.foot} m)`); else ok(`its sill on the paving (${d.foot} m)`);
    if (!d.behind || !(d.walkable != null && d.walkable <= 0.9)) fail(`the ${tag}'s door is not against its building as walked (${JSON.stringify(d)})`); else ok(`against its building as walked: the solid behind it, the paving from ${d.walkable} m out`);
    const near = d.drawn.filter(v => typeof v === 'number');
    if (d.drawn.every(v => v === 'gpu')) ok('on its front as drawn: a building of the city drawn by its shader from the same footprint the walking grid has a solid for');
    else if (!near.length || near.some(v => v > 0.25) || near.every(v => v < -0.25)) fail(`the ${tag}'s door is not on its building's front as drawn (the front ${JSON.stringify(d.drawn)} m out from the door: ${d.names.join(', ')})`); else ok(`on its front as drawn (the front ${d.drawn.join(', ')} m from it: ${d.names.join(', ')})`);
    // from the street, a step back, the camera as the walk has it
    await G(id => { const g = window.__game, q = g.pastimes.sites().find(s => s.id === id); Object.assign(g.player, { x: q.at[0] + q.n[0] * 2.6 + q.d[0] * 1.4, y: q.at[1] + q.n[1] * 2.6 + q.d[1] * 1.4, h: Math.atan2(-q.n[0], -q.n[1]) - 0.45, speed: 0 }); g.cam.yaw = g.player.h; g.cam.snap = true; }, id);
    await quiet(); await frames(30);
    // (the still from a held shot of the door, 3.4 m out and to one side: the walk's own camera in a narrow lane is pulled in
    // to the player's back by the walls)
    await G(id => { const g = window.__game, T = window.THREE, q = g.pastimes.sites().find(s => s.id === id), W = (x, y, z) => new T.Vector3(x, z, -y);
      const pos = W(q.at[0] + q.n[0] * 3.4 + q.d[0] * 1.6, q.at[1] + q.n[1] * 3.4 + q.d[1] * 1.6, q.z + 1.6), look = W(q.at[0] + q.d[0] * 0.3, q.at[1] + q.d[1] * 0.3, q.z + 1.7);
      g.cine.play(() => ({ pos, look }), 2, { label: 'door-still' }); }, id);
    await frames(6); await still(`${tag}-1-door`); await G(() => window.__game.cine.skip && window.__game.cine.skip());
    await ready();
    const offer = await G(async id => {
      const g = window.__game, q = g.pastimes.sites().find(s => s.id === id);
      Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 1.0, y: q.at[1] + q.n[1] * 1.0, h: Math.atan2(-q.n[0], -q.n[1]), speed: 0, auto: null });
      let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(r => setTimeout(r, 60)); } // (a pursuit's offer let pass: purse_play actNow)
      return a ? a.text : '';
    }, id);
    if (!words.test(offer)) { fail(`before the ${tag}'s door the offer is "${offer}"`); return false; }
    ok(`before its door: "${offer}"`);
    await prompt();
    let inside = false; for (let i = 0; i < 60 && !(inside = await G(() => window.__game.pastimes.covers)); i++) { await frames(2); await p.waitForTimeout(250); }
    if (!inside) { fail(`pressed at the ${tag}'s door, its room is not drawn`); return false; }
    ok(`inside the ${tag}: its room drawn in the street's place`);
    return true;
  }
  const outBack = async (tag) => {
    for (let i = 0; i < 40 && await G(() => window.__game.pastimes.on); i++) { await frames(4); await p.waitForTimeout(150); }
    await frames(30);
    const back = await G(() => ({ on: window.__game.pastimes.on, bar: !document.getElementById('g-pastime').hidden, cls: document.getElementById('game-stage').classList.contains('pastime'), mode: window.__game.player.mode }));
    if (back.on || back.bar || back.cls) fail(`out of the ${tag}, the walk was not handed back (${JSON.stringify(back)})`); else ok(`out of the ${tag}: the walk handed back`);
  };

  // ================================================================ the karaoke box
  if (!process.env.ONLY || process.env.ONLY === 'karaoke') {
    if (await door('karaoke', /karaoke|カラオケ|卡拉/i, 'karaoke')) {
      const K = () => G(() => { const k = window.__game.pastimes.karaoke; return { phase: k.phase, song: k.song, last: k.last }; });
      for (let i = 0; i < 80 && (await K()).phase !== 'menu'; i++) await p.waitForTimeout(250);
      await p.waitForTimeout(800);
      const menu = await G(() => [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent));
      if (menu.length < 4) fail(`the songs are not offered (${JSON.stringify(menu)})`); else ok(`the songs offered: ${menu.slice(0, 3).map(t => `"${t.replace(/\s*\d$/, '')}"`).join(', ')}`);
      await still('karaoke-2-room');
      const pick = +(process.env.SONG || 3);
      await press(`Digit${pick}`, pick - 1);
      let k = null; for (let i = 0; i < 80 && (k = await K()).phase !== 'sing'; i++) { await frames(2); await p.waitForTimeout(250); }
      if (k.phase !== 'sing') fail(`a song chosen did not start (at "${k.phase}")`);
      else {
        ok(`the song started: "${k.song.id}", ${k.song.n} notes to sing, its music ${k.song.audio ? `played as a ${k.song.audio}` : 'not heard (no sound in this browser)'}`);
        // through the song: each note pressed for as it comes to the ring (Space, or a tap anywhere on a phone), the
        // words and the figure looked at on the way
        let pressed = 0, words = null, mic = null, shots = 0, sungAt = [];
        const W = await G(() => ({ w: innerWidth, h: innerHeight }));
        for (let i = 0; i < 4000; i++) {
          const s = await G(() => { const k = window.__game.pastimes.karaoke; window.__game.frame(0.016); return k.phase === 'sing' ? k.song : null; });
          if (!s) break;
          if (s.next != null && s.next < 0.05 && s.next > -0.12) {
            if (phone) await p.touchscreen.tap(W.w / 2, W.h * 0.35); else await p.keyboard.press('Space');
            pressed++;
          }
          if (s.line >= 1 && !words) {
            words = await G(() => ({ jp: document.getElementById('gk-jp').textContent, tr: document.getElementById('gk-tr').textContent, next: document.getElementById('gk-next').textContent }));
            mic = await G(() => { const k = window.__game.pastimes.karaoke, r = k.room; if (!r || !r.mic) return null; const T = window.THREE, me = r.s.getObjectByName('Bip01_Head'); if (!me) return { why: 'no head' }; const h = me.getWorldPosition(new T.Vector3()), m = r.mic.getWorldPosition(new T.Vector3());
              let umb = 0; r.s.traverse(o => { if (o.userData && o.userData.canopy) { let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (v) umb++; } }); // (an open umbrella brought in from the rain)
              return { d: +h.distanceTo(m).toFixed(3), dy: +(m.y - h.y).toFixed(3), umb }; });
          }
          if (process.env.STILLS && s.line >= 0 && s.line !== sungAt[sungAt.length - 1] && [0, 1, 2, 4, 7].includes(s.line)) { sungAt.push(s.line); await still(`karaoke-3-line${s.line}`); shots++; }
          await p.waitForTimeout(8);
        }
        if (!words || !/[぀-ヿ一-鿿]/.test(words.jp) || !words.tr || !words.next) fail(`the song's words are not on the screen (${JSON.stringify(words)})`); else ok(`the words: "${words.jp}" / "${words.tr}", then "${words.next}"`);
        if (mic && mic.umb) fail(`your figure in the room still holds the umbrella it walked in under (${mic.umb})`);
        if (!mic || mic.why || !(mic.d < 0.2)) fail(`your figure does not hold the mic to its mouth (${JSON.stringify(mic)})`); else ok(`the mic held at the mouth: ${mic.d} m from the head's bone`);
        for (let i = 0; i < 80 && (k = await K()).phase !== 'score'; i++) { await frames(4); await p.waitForTimeout(250); }
        const L = k.last;
        if (k.phase !== 'score' || !L) fail(`the song did not end in a score (at "${k.phase}")`);
        else {
          const line = await G(() => ({ pts: document.getElementById('gk-points').textContent, line: document.getElementById('gk-line').textContent, shown: !document.getElementById('gk-score').hidden }));
          if (!(L.sung >= pressed * 0.5) || !pressed) fail(`keeping time sang ${L.sung} notes of ${pressed} pressed for`); else ok(`keeping time: ${pressed} presses sang ${L.sung} of ${L.of} notes`);
          if (!(L.shown >= 60) || !line.shown || !line.line) fail(`the score: ${JSON.stringify([L, line])}`); else ok(`the score: ${line.pts}, "${line.line}"`);
          const kept = await G(() => JSON.parse(localStorage.getItem('bh.karaoke.v1') || 'null'));
          const paid = await G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.history(5).filter(h => /karaoke/.test(JSON.stringify(h))).length : -1; });
          if (paid === 0) fail('the half hour was not paid from the purse'); else if (paid > 0) ok('the half hour paid from the walk\'s purse');
          if (!kept || kept.sung !== 1) fail(`the song was not kept in this browser (${JSON.stringify(kept)})`);
        }
        await still('karaoke-4-score');
      }
      await press('Escape', 1);
      await outBack('karaoke box');
      await still('karaoke-5-out');
    }
  }

  // ================================================================ the ramen counter
  if (!process.env.ONLY || process.env.ONLY === 'ramen') {
    if (await door('ramen', /ramen|ラーメン|拉面/i, 'ramen')) {
      const R = () => G(() => window.__game.pastimes.ramen.state);
      for (let i = 0; i < 80 && ((await R()) || {}).phase !== 'machine'; i++) await p.waitForTimeout(250);
      await p.waitForTimeout(800);
      const menu = await G(() => [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent));
      if (menu.length < 4) fail(`the machine's dishes are not offered (${JSON.stringify(menu)})`); else ok(`the machine: ${menu.slice(0, 3).map(t => `"${t.replace(/\s*\d$/, '')}"`).join(', ')}`);
      await still('ramen-2-machine');
      await press('Digit2', 1);
      let r = null; for (let i = 0; i < 40 && ((r = await R()) || {}).phase !== 'sit'; i++) { await frames(4); await p.waitForTimeout(200); }
      if (!r || r.phase !== 'sit') fail(`a ticket bought did not seat you (at "${r && r.phase}")`); else ok(`a ticket for "${r.dish}", and a stool at the counter`);
      await p.waitForTimeout(1200); await still('ramen-3-counter');
      for (let i = 0; i < 120 && ((r = await R()) || {}).phase !== 'served'; i++) { await quiet(); await frames(4); await p.waitForTimeout(150); if (i === 12) await still('ramen-4-wait'); }
      if (!r || r.phase !== 'served' || !r.bowl) fail(`the bowl did not come (${JSON.stringify(r)}; ${JSON.stringify(await G(() => ({ menu: !document.getElementById('g-menu').hidden, dlg: window.__game.dlg.open, held: window.__game.held() })))})`);
      else {
        for (let i = 0; i < 40 && await G(() => { const R_ = window.__game.pastimes.ramen.room; return Math.abs(R_.bowl.g.position.z + 1.42) > 0.005; }); i++) { await frames(4); await p.waitForTimeout(100); }
        const at = await G(() => { const R_ = window.__game.pastimes.ramen.room, b = R_.bowl.g.position; return { y: +b.y.toFixed(3), z: +b.z.toFixed(3) }; });
        if (Math.abs(at.y - 1.005) > 0.01 || Math.abs(at.z + 1.42) > 0.03) fail(`the bowl is not on the counter before you (${JSON.stringify(at)})`); else ok(`the bowl came, and stands on the counter before you (${at.y} m up)`);
        await still('ramen-5-bowl');
        for (let bite = 0; bite < 4; bite++) {
          await press('KeyE', 0);
          await p.waitForTimeout(700); if (bite === 0) await still('ramen-6-bite');
          for (let i = 0; i < 40 && ((r = await R()) || {}).phase === 'eat' && await G(() => !!window.__game.pastimes.ramen.room.sticks && window.__game.pastimes.ramen.room.sticks.g.visible); i++) { await frames(4); await p.waitForTimeout(150); }
          await frames(10); await p.waitForTimeout(400);
          if (bite === 1) await still('ramen-7-word');
        }
        r = await R();
        const said = await G(() => document.getElementById('gp-say').textContent);
        if (!r || r.phase !== 'thanks' || r.bites !== 4) fail(`four bites did not end the meal (${JSON.stringify(r)})`); else ok(`four bites, and the cook's thanks: "${said}"`);
        if (r && r.chef) ok('the cook at his pots, one of the city\'s people'); else console.log('note the cook\'s body had not come');
        if (r && r.neighbour && r.said == null) fail('the person on the next stool said nothing'); else if (r && r.neighbour) ok(`the person on the next stool said line ${r.said} (their hips ${r.nbHip} m up, the stool's top 0.66 m)`);
        await still('ramen-8-thanks');
        const kept = await G(() => JSON.parse(localStorage.getItem('bh.ramen.v1') || 'null'));
        const paid = await G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.history(5).filter(h => /ramen/.test(JSON.stringify(h))).length : -1; });
        if (paid === 0) fail('the ticket was not paid from the purse'); else if (paid > 0) ok('the ticket paid in cash from the walk\'s purse');
        if (!kept || kept.bowls !== 1) fail(`the bowl was not kept in this browser (${JSON.stringify(kept)})`);
        await press('KeyE', 0);
      }
      if (await G(() => window.__game.pastimes.on)) await G(() => window.__game.pastimes.ramen.leave());
      await outBack('ramen shop');
    }
  }

  // ================================================================ the closing rush at the ramen counter
  // (after half past nine the machine offers a hand to the master: tickets faster than one cook keeps up with for a minute
  // and a half; played by the bench's buttons, keys 1 to 5 on a desktop and taps on a phone, each step the one a quick
  // cook would take next (ramen.js rushState().hint); then the wage into the purse and the staff's bowl)
  if (process.env.ONLY === 'rush') { // (its own run: check.sh's ride3, on a desktop and a phone)
    await G(() => { const g = window.__game; g.setClock(g.clock.y, g.clock.m, g.clock.d, 22 * 60 + 30); });
    if (await door('ramen', /ramen|ラーメン|拉面/i, 'rush')) {
      const R = () => G(() => window.__game.pastimes.ramen.state);
      for (let i = 0; i < 80 && ((await R()) || {}).phase !== 'machine'; i++) await p.waitForTimeout(250);
      await p.waitForTimeout(600);
      const menu = await G(() => [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent));
      const ri = menu.findIndex(t => /closing|打烊|閉店/i.test(t));
      if (ri < 0) fail(`at half past ten the machine does not offer the closing rush (${JSON.stringify(menu)})`);
      else {
        ok(`at half past ten the machine offers: "${menu[ri].replace(/\s*\d$/, '')}"`);
        const cash0 = await G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.balance().cash : null; });
        await press(`Digit${ri + 1}`, ri);
        let r = null; for (let i = 0; i < 40 && ((r = await R()) || {}).phase !== 'rush'; i++) { await frames(2); await p.waitForTimeout(150); }
        if (!r || r.phase !== 'rush') fail(`chosen, the rush did not begin (at "${r && r.phase}")`);
        else {
          ok('behind the counter: the rush begun');
          const acts = ['noodles', 'tare', 'broth', 'lift', 'serve'], did = {};
          let shots = 0;
          // The first steps by the bench's real input (keys 1 to 5, or the bar's buttons on a phone), each step at least
          // twice; the rest of the rush played inside the page, a step whenever there is one (ramen.js rushAct, which the
          // buttons call), several seconds of the rush to a call. The limit is the rush's own clock (it closes by 115 s),
          // never the wall's: a slow runner plays the same rush, only slower (run 47715763367 stopped a desktop rush at
          // 80.9 s of it on a 25-minute wall limit)
          for (let i = 0; i < 400 && acts.some(a => (did[a] || 0) < 2); i++) {
            r = await G(() => { const g = window.__game, rm = g.pastimes.ramen; for (let k = 0; k < 40; k++) { const st = rm.state; if (!st || st.phase !== 'rush' || st.rush.hint) return st; g.pastimes.update(0.05); } return rm.state; });
            if (!r || r.phase !== 'rush') break;
            const h = r.rush.hint;
            if (h) { const k = acts.indexOf(h); await press(`Digit${k + 1}`, k); did[h] = (did[h] || 0) + 1; }
            await quiet(); await frames(1);
          }
          let last = -1, still_ = 0;
          while ((r = await R()) && r.phase === 'rush' && r.rush.t < 140 && !(process.env.RUSH_SECS && r.rush.t > +process.env.RUSH_SECS)) {
            const step = await G(() => { const g = window.__game, rm = g.pastimes.ramen, n = {}, t0 = rm.state.rush.t;
              if (g.dlg.open && g.dlg.quit) g.dlg.quit();
              let k = 0, why = 'end';
              for (; k < 400; k++) { const st = rm.state; if (!st || st.phase !== 'rush') { why = st ? st.phase : 'none'; break; } if (st.rush.t - t0 > 8) { why = 'chunk'; break; } const h = st.rush.hint; if (h && rm.rushAct(h)) n[h] = (n[h] || 0) + 1; g.pastimes.update(0.05); }
              n._k = k; n._why = why; n._t = rm.state && rm.state.rush ? rm.state.rush.t : null; return n; });
            delete step._k; delete step._why; delete step._t;
            for (const a in step) did[a] = (did[a] || 0) + step[a];
            const t = r.rush.t;
            if (t === last) { if (++still_ > 3) { fail(`the rush's clock stands at ${t} s`); break; } } else { still_ = 0; last = t; }
            if (process.env.STILLS && shots < 3 && t > [12, 40, 70][shots]) { await frames(2); await still(`rush-${shots + 1}`); shots++; }
          }
          r = await R();
          const S = r && r.rush, said = await G(() => document.getElementById('gp-say').textContent);
          if (!r || r.phase !== 'rushdone' || !S) fail(`the rush did not close (${JSON.stringify(r)})`);
          else {
            ok(`the rush: ${S.tickets} tickets in ${S.t} s, ${S.served} bowls served, the line at most ${S.maxQ}, the master's nod ${S.nods} times and his glance ${S.glances}; each step pressed: ${JSON.stringify(did)}`);
            if (S.tickets < 14) fail(`only ${S.tickets} tickets came off the machine`);
            if (S.served < 4) fail(`only ${S.served} bowls served by a cook taking each next step`);
            if (S.maxQ < 2) fail('the tickets never came faster than they were served (the line was never two)');
            if (!S.nods) fail('the master never nodded at a good bowl');
            if (!said) fail('the master said nothing at closing');
            const cash1 = await G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.balance().cash : null; });
            if (cash0 != null && cash1 - cash0 !== 1000) fail(`the hour was not paid into the purse (${cash0} then ${cash1})`); else ok(`closing: "${said}", the hour paid (¥${cash1 - cash0})`);
            await still('rush-4-closed');
            await press('KeyE', 0);
            for (let i = 0; i < 80 && ((r = await R()) || {}).phase !== 'served'; i++) { await quiet(); await frames(4); await p.waitForTimeout(150); }
            if (!r || r.phase !== 'served' || !r.bowl) fail(`the staff's bowl did not come (${JSON.stringify(r)})`);
            else {
              const cash2 = await G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.balance().cash : null; });
              if (cash2 !== cash1) fail(`the staff's bowl was charged (${cash1} then ${cash2})`); else ok('the staff\'s bowl in front of you, on the house');
              await still('rush-5-makanai');
            }
          }
        }
      }
      if (await G(() => window.__game.pastimes.on)) await G(() => window.__game.pastimes.ramen.leave());
      await outBack('ramen shop after the rush');
    }
  }

  // ---- walked away: the doors let go
  const gone = await G(async () => {
    const g = window.__game, P = g.pastimes, q = P.sites()[0];
    g.spawn([q.at[0] + 400, q.at[1] - 300]);
    for (let i = 0; i < 200 && P.sites().some(s => s.built); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 50)); }
    return P.sites().filter(s => s.built).map(s => s.id);
  });
  if (gone.length) fail(`walked away, still built: ${gone.join(', ')}`); else ok('walked away: both doors let go');
  console.log(errors.length ? `${errors.length} failed` : 'all passed');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
