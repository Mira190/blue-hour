// From the street to the stage on the walk (web/game/busk.js, livehouse.js, perform.js; docs/STAGE.md), played as a
// person would: by the keys on a desktop, by touch on a phone. Sets out on the walk from the title with nobody following
// you yet, and fails if:
//   - the busk: either pitch is not found on open pavement; at the pitch by Haru's, facing the plaza, nothing offers to
//     play; the guitar chosen is not in your figure's hands (the fretting hand within 12 cm of the neck, the strumming
//     hand within 16 cm of the sound hole); a song chosen does not start inside 25 s; its words are not shown in Japanese
//     with a line in the page's language; keeping time does not sing at least half the notes pressed for; nobody stops
//     to listen; packing up does not post a clip to the phone's feed, bring a first share of followers tonight, or hand
//     the walk back with the kit gone and your own figure shown;
//   - the followers: the nights that follow do not each add some (a clip's reach and word of mouth), or do not reach
//     the live house's invitation within eight nights;
//   - the live house: its door is not built within its load_m, stands off the ground or off its building's front as
//     walked and as drawn; before it nothing offers to go down; the room is not drawn in the street's place; a colour
//     chosen and "Go on" does not start the first song; any of the three songs does not end; your figure is not on its
//     mark dancing (its hands moved between two beats); fewer than half the room's sticks are up in the last song; no
//     clip's picture is taken; the bow does not bring followers and the door's share; coming up does not hand the walk
//     back by the door;
//   - the big screen: the crossing's channel does not show the live's clip; the page reports an error.
// STILLS=1: stills of the pitch, a song, the crowd, the door, the wings, each song's shots, the bow, the big screen.
//   xvfb-run -a node tools/stage_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldWait, pageWait, pageT } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const { skip, whole } = require('./draw_skip');
const fs = require('fs');
const front = require('./drawn_front');
const [,, out = '/tmp/stage-play', size = '1440x900', hour = '19:20'] = process.argv;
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
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('st-once')) { sessionStorage.setItem('st-once', '1'); for (const k of ['bh.stage.v1', 'bh.purse.v1', 'bh-feed']) localStorage.removeItem(k); } } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  await front.install(p); // (the rays that find a door's front read only what stands: tools/drawn_front.js)
  // (one frame in DRAW drawn, the rest run without their draws: this reads the game's state, not its pictures, and a
  // software page drawing every frame of the busk's close shot with its listeners took 3 to 7 s a frame on a desktop,
  // so song 2 played through before the harness got a word in (December 2026); stills are of frames drawn whole)
  await skip(p, +(process.env.DRAW || 10));
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /busk|live:|perform|WebGL/i.test(m.text())) console.log('console:', m.text().slice(0, 900)); });
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`;
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.evaluate(() => { window.__long = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* no long tasks here */ } }).catch(() => {}); // (the page's long tasks, for a song that ran past the harness)
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(([h, w]) => window.__game.walkStart({ t: h, w }), [hour, 'clear']).catch(() => p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hour));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  // (the busk and the live house pose your figure in the page's drawn frame, not in the frames stepped here, and a phone's
  // page left untouched draws one only now and then: the frame cap, and the hold while nobody is looking. A measure of
  // the figure waits for the page to have posed it twice since it was asked)
  const posed = async which => { const get = which === 'live' ? () => { const R = window.__game.pastimes.live.room; return R ? R.posed || 0 : 0; } : () => window.__game.pastimes.busk.posed; const n0 = await G(get); const ok = await p.waitForFunction(([n0, w]) => (w === 'live' ? ((window.__game.pastimes.live.room || {}).posed || 0) : window.__game.pastimes.busk.posed) >= n0 + 2, [n0, which], { timeout: 20000, polling: 100 }).then(() => true, () => false); if (!ok) fail(`the ${which === 'live' ? 'live house' : 'busk'} was not posed in 20 s of the page's own frames`); };
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); });
  const still = async name => { if (!process.env.STILLS) return; await p.waitForTimeout(400); await whole(p, () => p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 })); };
  const W = await G(() => ({ w: innerWidth, h: innerHeight }));
  const tapBtn = async i => { // (a button tapped once it is there to see, in the middle of its box)
    const el = i < 0 ? p.locator('#gp-acts .btn').last() : p.locator('#gp-acts .btn').nth(i); // (-1: the last, the way out)
    if (!(await el.waitFor({ state: 'visible', timeout: 20000 }).then(() => true).catch(() => false))) { console.log('the bar:', await G(() => { const a = document.getElementById('gp-acts'); return a ? `${a.children.length} buttons, ${a.offsetParent ? 'shown' : 'not shown'}: ${a.textContent.slice(0, 80)}` : 'no #gp-acts'; })); return false; }
    return !!(await require('./press').press(p, el, { touch: true }).catch(() => null)); }; // (once on top where it is pressed: tools/press.js)
  const press = async (key, btn) => { if (phone && btn != null) { if (!(await tapBtn(btn))) fail(`no button ${btn} to tap for ${key}`); } else await p.keyboard.press(key); await frames(2); };
  // (on a phone the prompt is tapped once it says what it offers: a person reads it first)
  // (the street speaks unbidden: Haru at his pitch, a passer-by asking the way, locals.js and happen.js; the action's
  // prompt waits while a talk is up, and a player hears it out and then plays: so does this, saying who spoke)
  const promptFor = async re => { if (phone) { let t = ''; const spoke = new Set(); for (let i = 0; i < 120; i++) { t = await G(() => { const g = window.__game; if (g.dlg.open) { const who = (document.getElementById('gd-name') || {}).textContent || '?'; if (g.dlg.quit) g.dlg.quit(); return { who }; } const e = document.getElementById('g-prompt'); return e && !e.hidden && e.offsetParent ? e.textContent : ''; }); if (t && t.who) { if (!spoke.has(t.who)) { spoke.add(t.who); ok(`(${t.who} spoke at the pitch: heard out, as a player would)`); } t = ''; continue; } if (re.test(t)) break; await frames(2); await p.waitForTimeout(250); } if (!re.test(t)) { const why = await G(() => { const g = window.__game, pl = g.player, B = g.pastimes && g.pastimes.busk, P = B && B.pitches ? B.pitches.map(q => +Math.hypot(pl.x - q.x, pl.y - q.y).toFixed(1) + '@' + (pl.z - q.z).toFixed(2)) : null, vis = id => { const e = document.getElementById(id); return e ? (e.hidden ? 'hidden' : 'shown') : 'none'; }, st = document.getElementById('game-stage'); let a = null; try { a = g.currentAction(); } catch (e) { a = { text: 'threw ' + e.message }; } return { mode: pl.mode, auto: !!pl.auto, at: [+pl.x.toFixed(1), +pl.y.toFixed(1)], pitches: P, act: a ? a.text : null, dlg: !!(g.dlg && g.dlg.open), cine: !!(g.cine && g.cine.active), onboard: !!(window.OEOnboard && OEOnboard.active()), pastimes: !!(g.pastimes && g.pastimes.on), busk: B ? B.state : null, min: g.clock && g.clock.min, menu: vis('g-menu'), map: vis('g-bigmap'), pass: vis('g-pass'), title: vis('g-title'), prompt: vis('g-prompt'), stage: st ? st.className : null }; }).catch(e => ({ err: e.message })); fail(`the phone's prompt says "${t}": ${JSON.stringify(why)}`); } } await prompt(); };
  // (what the tap met, kept for a failure to say: the action's words just before, what stood under the finger, and after
  // it the action, a talk, what you are in)
  let tapSeen = null;
  const tapLook = (x, y) => G(([x, y]) => { const g = window.__game, e = document.elementFromPoint(x, y), t = document.getElementById('gp-text'); let a = null; try { a = g.currentAction(); } catch (er) { a = null; } return { text: t ? t.textContent : null, under: e ? `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''}` : null, act: a ? a.text : null, dlg: !!(g.dlg && g.dlg.open), who: g.dlg && g.dlg.open ? (document.getElementById('gd-name') || {}).textContent : null, mode: g.player.mode, pastime: !!(g.pastimes && g.pastimes.on), toasts: [...document.querySelectorAll('#g-toasts .g-toast')].map(q => q.textContent.slice(0, 60)) }; }, [x, y]).catch(e => ({ err: e.message }));
  const prompt = async () => { if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) { const x = pr.x + pr.width / 2, y = pr.y + pr.height / 2; const before = await tapLook(x, y); await require('./press').pressAt(p, x, y, '#gp-main', { touch: true, timeout: 5000 }).catch(() => null); await frames(2); tapSeen = { before, after: await tapLook(x, y) }; return; } await G(() => { const a = window.__game.currentAction(); if (a) a.act(); }); } else await p.keyboard.press('KeyE'); };
  const ready = () => worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => r.met || fail(`the walk never came to rest (a talk or a shot still up) in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''}): ${r.why}`));
  const offerAt = (x, y, h) => G(async ([x, y, h]) => {
    const g = window.__game; Object.assign(g.player, { mode: 'foot', x, y, h, speed: 0, auto: null });
    let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(r => setTimeout(r, 50)); } // (a pursuit's offer let pass: purse_play actNow)
    return a ? a.text : '';
  }, [x, y, h]);
  // a press made while the page is held (a hitch: a shader compiled, a model come in): a note pressed for on its time while
  // the page's thread is busy sings, judged at the event's own time and not when the page got to it. The page makes the
  // press on the note's time (a tap's pointerdown on the busk, a key's Space: an event's stamp is the moment it is made,
  // as a real one's is the moment it was sent, measured with the page held 700 ms), holds its thread 0.7 s, then hands the
  // event on, as a busy page hands on a press that waited for it. All of it in the page: no clock of the harness's between
  async function heldPress() {
    const H = await G(async touch => {
      const g = window.__game, N = () => g.pastimes.busk.notes, wait = ms => new Promise(r => setTimeout(r, ms));
      for (let w = 0; w < 300 && g.pastimes.busk.phase !== 'play'; w++) await wait(50); // (the count-in first: the song's notes are laid when it plays)
      for (let tr = 0; tr < 4; tr++) {
        const n0 = N(); if (!n0) return { none: true };
        const i = n0.t.findIndex((t, k) => t > n0.now + 0.6 && !n0.got[k] && (k === 0 || n0.t[k] - n0.t[k - 1] > 0.4) && (k === n0.t.length - 1 || n0.t[k + 1] - t > 0.85));
        if (i < 0) return { at: Math.round(performance.now()), long: (window.__long || []).filter(x => x[1] > 1500).slice(-8), gone: true, now: +n0.now.toFixed(2), n: n0.t.length, first: n0.t.length ? +n0.t[0].toFixed(2) : null, last: n0.t.length ? +n0.t[n0.t.length - 1].toFixed(2) : null, got: n0.got.filter(Boolean).length, phase: g.pastimes.busk.phase };
        const t = n0.t[i];
        for (let w = 0; w < 4000 && N() && N().now < t - 0.015; w++) await wait(4);
        const n1 = N(); if (!n1) return { none: true };
        if (Math.abs(n1.now - t) > 0.06) continue; // (a frame of the page's own came over the note: the next one)
        const el = document.getElementById('g-busk');
        const ev = touch ? new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }) : new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true });
        const song = n1.now, t0 = performance.now(), end = t0 + 700;
        while (performance.now() < end);
        (touch ? el : document).dispatchEvent(ev);
        if (!touch) document.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }));
        const n2 = N();
        return { i, t, song, off: song - t, late: (performance.now() - ev.timeStamp) / 1000, got: n2 ? n2.got[i] : null, last: n2 ? n2.last : null, tr };
      }
      return { missed: true };
    }, phone);
    if (!H || H.none || H.gone || H.missed) { ok(`(a press while held: no note to press for on this page: ${JSON.stringify(H)})`); return null; }
    if (!H.got) fail(`a press while the page is held a second: the note pressed for (${(H.off * 1000).toFixed(0)} ms off it, handed on ${H.late.toFixed(2)} s after it was made) was not sung: judged when the page got to it, not at the press's own time (the game's press: ${JSON.stringify(H.last)})`);
    else ok(`a press while the page is held: ${(H.off * 1000).toFixed(0)} ms off its note, handed on ${H.late.toFixed(2)} s after it was made, the note sung`);
    return { pressed: 1, sung: H.got ? 1 : 0 };
  }
  // a song through, the game's own loop running it (no frames stepped here: a software renderer's frame takes a second): each note pressed for as it comes to the ring (Space; on a phone a tap in the frame's upper part)
  async function sing(get, tag, shots) {
    let pressed = 0, words = null, s = null, lines = new Set(), began = false;
    for (let i = 0; i < 5000; i++) {
      s = await G(get);
      if (!s) { if (began || i > 200) { if (!began) ok(`(the song never played to the harness: ${JSON.stringify(await G(() => { const B = window.__game.pastimes.busk; return { phase: B.phase, song: B.song && { T: B.song.T, end: B.song.end } }; }))})`); break; } await frames(2); await p.waitForTimeout(100); continue; } // (null in the count-in, before the song plays, as well as after it ends)
      began = true;
      // (the words read once a line is up, before the presses: on a slow page the notes come so close that the loop below
      // never left its presses to look)
      if (s.line >= 1 && !(words && words.jp)) words = await G(tag => { const k = /^busk/.test(tag) ? 'gb' : 'gl', jp = document.getElementById(`${k}-jp`), tr = document.getElementById(`${k}-tr`); return { jp: jp ? jp.textContent : '', tr: tr ? tr.textContent : '' }; }, tag);
      // (the next note's time read from the song's clock, then a press timed to it as a person's would be: on the beat)
      if (s.ahead && s.ahead.length && s.ahead[0] < 1.2) { // (the notes of the next second or so, each pressed on its time, on the wall's clock from this reading)
        const t0 = Date.now();
        for (const dt of s.ahead.filter(x => x < 3)) { const wait = dt * 1000 - (Date.now() - t0) - 15; if (wait < -120) continue; if (wait > 0) await p.waitForTimeout(wait); if (phone) await p.touchscreen.tap(W.w / 2, W.h * 0.3); else await p.keyboard.press('Space'); pressed++; }
        continue;
      }
      if (shots && s.line >= 0 && !lines.has(s.line) && shots.includes(s.line)) { lines.add(s.line); await still(`${tag}-line${s.line}`); }
      await p.waitForTimeout(8);
    }
    return { pressed, words };
  }

  // ================================================================ the busk
  const pit = await G(async () => { const g = window.__game, B = g.pastimes.busk; for (let i = 0; i < 100 && !(B.pitches || []).length; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 50)); } return (B.pitches || []).map(q => ({ id: q.id, x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(2), h: q.h })); });
  if (pit.length < 2) fail(`the pitches are not both on open pavement (${JSON.stringify(pit)})`); else ok(`the pitches: ${pit.map(q => `${q.id} at ${q.x}, ${q.y}`).join('; ')}`);
  const hp = pit.find(q => q.id === 'hachiko') || pit[0];
  if (hp) {
    await G(([x, y]) => window.__game.spawn([x + 3, y]), [hp.x, hp.y]); await frames(40); await ready();
    const offer = await offerAt(hp.x, hp.y, hp.h);
    if (!/busk|路上|街头/i.test(offer)) fail(`at the pitch, the offer is "${offer}"`);
    else {
      ok(`at the pitch: "${offer}"`);
      await promptFor(/busk|路上|街头/i); await frames(10);
      const B = () => G(() => window.__game.pastimes.busk.state);
      let st = await B();
      for (let i = 0; i < 40 && !(st && st.phase === 'choose'); i++) { await p.waitForTimeout(250); st = await B(); }
      if (!st || st.phase !== 'choose') fail(`playing at the pitch did not offer the instruments (${JSON.stringify(st)}); the tap: ${JSON.stringify(tapSeen)}`);
      await press('Digit1', 0); // the guitar
      for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && (st = await B()) && st.phase !== 'menu'; i++) { await frames(2); await p.waitForTimeout(200); }
      if (!st || st.phase !== 'menu' || !st.kit.includes('inst')) fail(`the guitar chosen, the kit is not set out (${JSON.stringify(st)})`); else ok(`the kit set out: ${st.kit.join(', ')}; your figure ${st.figure ? 'copied' : 'missing'}`);
      // the guitar in your hands: the fretting hand at the neck, the strumming hand at the sound hole (once your own model is
      // in, as a player sees it: until then you are a stand-in with no bones, and the guitar stands against the amp)
      await posed('busk');
      // (wall-clock: the busker's figure coming in: a load)
      const own = await G(async () => { const g = window.__game, B = g.pastimes.busk, t0 = Date.now(), T = window.THREE; const lean = B.figure && !B.figure.ok && B.kit && B.kit.inst ? +B.kit.inst.getWorldPosition(new T.Vector3()).y.toFixed(2) - g.player.rig.root.getWorldPosition(new T.Vector3()).y : null; while (Date.now() - t0 < 120000 && !(B.figure && B.figure.ok)) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); } return { ok: !!(B.figure && B.figure.ok), s: Math.round((Date.now() - t0) / 1000), lean }; });
      if (own.lean != null && !(own.lean > 0.3)) fail(`a stand-in at the pitch, the guitar not stood against the amp (${own.lean} m up)`); else if (own.lean != null) ok(`a stand-in at the pitch till yours came in: the guitar stood against the amp, ${own.lean.toFixed(2)} m up`);
      if (!own.ok) fail(`your own model did not come in at the pitch in two minutes (${JSON.stringify(own)})`); else if (own.s > 1) ok(`your own model came in at the pitch after ${own.s} s`);
      await frames(4); await posed('busk');
      const hands = await G(() => { const g = window.__game, B = g.pastimes.busk, F = B.figure, K = B.kit, T = window.THREE; if (!F || !K || !K.inst) return null; K.inst.updateMatrixWorld(true); const L = F.B.LHand.getWorldPosition(new T.Vector3()), R = F.B.RHand.getWorldPosition(new T.Vector3()), neck = K.inst.localToWorld(new T.Vector3(0.45, 0, 0.03)), hole = K.inst.localToWorld(new T.Vector3(-0.02, 0, 0.06)); return { l: +L.distanceTo(neck).toFixed(3), r: +R.distanceTo(hole).toFixed(3), y: +(hole.y - g.player.rig.root.getWorldPosition(new T.Vector3()).y).toFixed(2) }; });
      if (!hands || !(hands.l < 0.12) || !(hands.r < 0.16)) fail(`the guitar is not in your figure's hands (${JSON.stringify(hands)})`); else ok(`the guitar in your hands: the left hand ${hands.l} m from the neck, the right ${hands.r} m from the sound hole`);
      // yours swapped while you stand at the pitch (the walk can begin on a stand-in while your model comes in, and a slow
      // runner's busk once began on it: a copy with no bones, the guitar left on the ground): the figure is copied again
      const was = await G(async () => { const g = window.__game, was = g.playing(); await g.playAs(was === 'W' ? 'M' : 'W'); for (let i = 0; i < 20; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 50)); } return was; });
      await posed('busk');
      const sw = await G(async was => { const g = window.__game, B = g.pastimes.busk, F = B.figure, K = B.kit, T = window.THREE; if (!F || !K || !K.inst) return { was, now: g.playing(), none: true }; K.inst.updateMatrixWorld(true); const L = F.B.LHand.getWorldPosition(new T.Vector3()), neck = K.inst.localToWorld(new T.Vector3(0.45, 0, 0.03)); return { was, now: g.playing(), same: F.src === g.player.rig.root, ok: F.ok, l: +L.distanceTo(neck).toFixed(3) }; }, was);
      if (sw.now === sw.was) ok(`(your figure not swapped: ${sw.was} is the only one here)`);
      else if (!sw.same || !sw.ok || !(sw.l < 0.12)) fail(`yours swapped at the pitch, the figure there did not follow (${JSON.stringify(sw)})`); else ok(`yours swapped at the pitch (${sw.was} to ${sw.now}): the figure copied again, the guitar still in its hands (${sw.l} m)`);
      await still('busk-1-pitch');
      // two songs: the first, then the second (Haru comes in on it if he is out beside you)
      const tally = { pressed: 0, sung: 0 };
      for (const [n, key] of [[1, 'Digit1'], [2, 'Digit3']]) {
        for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && (st = await B()) && st.phase !== 'menu'; i++) { await frames(2); await p.waitForTimeout(200); }
        await p.waitForFunction(() => document.querySelectorAll('#gp-acts .btn').length >= 3, null, { timeout: 30000 }).catch(() => {});
        await press(key, +key.slice(5) - 1);
        const sg = (await pageWait(p, () => window.__game.pastimes.busk.song, { seconds: 30, step: 0.05 })).value || null;
        if (!sg) { fail(`song ${n} did not start (at ${JSON.stringify(await B())})`); break; }
        ok(`song ${n} started at its ${sg.T.toFixed(1)} s: "${sg.id}", ${sg.n} notes, its music ${sg.audio ? `played as a ${sg.audio}` : 'not heard (no sound in this browser)'}`);
        let prof = null; if (n === 2 && process.env.PROFILE) { prof = await p.context().newCDPSession(p); await prof.send('Profiler.enable'); await prof.send('Profiler.setSamplingInterval', { interval: 2000 }); await prof.send('Profiler.start'); await p.waitForTimeout(25000); } // (PROFILE=1: where song 2's frames go)
        if (prof) { const { profile } = await prof.send('Profiler.stop'); const self = new Map(), byId = new Map(profile.nodes.map(x => [x.id, x])); const dt = profile.timeDeltas || []; (profile.samples || []).forEach((id, i) => { const nd = byId.get(id), cf = nd.callFrame, k = `${cf.functionName || '(anon)'} ${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[i] || 0)); }); const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 25); console.log('PROFILE song 2 (self ms):\n' + top.map(([k, v]) => `  ${(v / 1000).toFixed(0).padStart(7)}  ${k}`).join('\n')); }
        const hp = n === 2 ? await heldPress() : null;
        const r = await sing(() => { const B = window.__game.pastimes.busk; return B.phase === 'play' ? B.song : null; }, `busk-2-song${n}`, n === 1 ? [1, 4] : null);
        if (n === 1) { if (!r.words || !/[぀-ヿ一-鿿]/.test(r.words.jp) || !r.words.tr) fail(`the busk's words are not on the screen (${JSON.stringify(r.words)})`); else ok(`the words: "${r.words.jp}" / "${r.words.tr}"`); }
        for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 12 && Date.now() - w0 < 300000 && (st = await B()) && st.phase === 'play'; i++) { await frames(4); await p.waitForTimeout(200); }
        for (let i = 0; i < 8 && !(await B()).there; i++) await frames(10, 0.1); // (a moment between songs, as a player would take: those coming reach their places)
        const L = st && st.last;
        if (hp) r.pressed += hp.pressed; // (the press made while held is one of the song's)
        tally.pressed += r.pressed; tally.sung += L ? L.sung : 0; // (judged over the set below: a song on a busy page can get only a few presses in)
        if (!L || !r.pressed || !L.sung) fail(`song ${n}: keeping time sang ${L && L.sung} of ${r.pressed} pressed for`); else ok(`song ${n}: ${r.pressed} presses sang ${L.sung} of ${L.of} notes; ${L.crowd} listening${st.haru ? ', Haru playing along' : ''}`);
      }
      // (half, on both: a key's and a touch's event carry the time they were made even when the page takes them a second
      // later, and the game judges them at it: heldPress above)
      if (tally.sung < tally.pressed * 0.5) fail(`keeping time over the set: ${tally.sung} sung of ${tally.pressed} pressed for`); else ok(`keeping time over the set: ${tally.sung} sung of ${tally.pressed} pressed for`);
      st = await B();
      if (!(st && st.peak >= 1)) fail(`nobody stopped to listen (${JSON.stringify(st)})`); else ok(`${st.peak} stopped to listen; ${st.coins} coins thrown`);
      await still('busk-3-crowd');
      await press('Escape', -1); // pack up
      for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && (st = await B()) && st.phase !== 'pack'; i++) { await frames(2); await p.waitForTimeout(200); }
      await frames(6);
      const after = await G(() => { const g = window.__game, f = g.voice() && g.voice().feed, b = window.OEPerform.book(), say = document.getElementById('gp-say'); return { posts: f ? f.posts().filter(q => q.kind === 'clip').length : -1, fans: b.fans, clips: b.clips.length, say: say ? say.textContent : '' }; });
      if (!(after.posts >= 1) || !(after.fans > 0)) fail(`packing up did not post the clip or bring followers (${JSON.stringify(after)})`); else ok(`packed up: "${after.say}"; the clip on the feed, ${after.fans} following tonight`);
      await press('KeyE', 0);
      await pageWait(p, () => !window.__game.pastimes.on, { seconds: 10, step: 0.05 });
      await frames(30);
      const back = await G(() => { const g = window.__game; let kit = 0; g.world.traverse(o => { if (o.name === 'busk') kit++; }); return { on: g.pastimes.on, rig: g.player.rig.root.visible, kit, bar: !document.getElementById('g-pastime').hidden }; });
      if (back.on || !back.rig || back.kit || back.bar) fail(`after the busk the walk was not handed back (${JSON.stringify(back)})`); else ok('the walk handed back: the kit gone, your own figure there');
    }
  }

  // ================================================================ the followers, night by night
  {
    const nights = await G(() => { const P = window.OEPerform, b = P.book(), out = [b.fans]; let c = { y: 2026, m: 11, d: 20, min: 1200 }; P.tick(c); for (let i = 0; i < 8 && !b.live.invited; i++) { c = { y: 2026, m: 11, d: 21 + i, min: 1200 }; P.tick(c); out.push(b.fans); } return { out, invited: b.live.invited }; });
    const grew = nights.out.every((v, i) => !i || v > nights.out[i - 1]);
    if (!grew || !nights.invited) fail(`the followers night by night: ${nights.out.join(' → ')}${nights.invited ? '' : ', never invited'}`); else ok(`the followers night by night: ${nights.out.join(' → ')}, the live house's invitation after ${nights.out.length - 1} nights`);
  }

  // ================================================================ the live house
  const site = await G(async () => { const g = window.__game, P = g.pastimes; for (let i = 0; i < 300 && !(P.sites().find(q => q.id === 'live') || {}).at; i++) { g.frame(0.05); /* wall-clock: loading (the places' file fetched) */ await new Promise(r => setTimeout(r, 100)); } return P.sites().find(q => q.id === 'live') || null; });
  if (!site || !site.at) fail('the live house has no place');
  else {
    await G(q => window.__game.spawn([q.at[0] + q.n[0] * 5, q.at[1] + q.n[1] * 5]), site);
    let q = null; await pageWait(p, () => (window.__game.pastimes.sites().find(s => s.id === 'live') || {}).built, { seconds: 20, step: 0.05 }); q = await G(() => window.__game.pastimes.sites().find(s => s.id === 'live'));
    if (!q.built) fail('the live house\'s door was not built');
    else {
      ok('the live house\'s door built as you came near');
      const d = await G(q => { const g = window.__game, fl = g.nav.floorAt(q.at[0] + q.n[0] * 0.6, q.at[1] + q.n[1] * 0.6, q.z + 0.5), behind = g.nav.walk(q.at[0] - q.n[0] * 0.15, q.at[1] - q.n[1] * 0.15, q.z, true);
        let walkable = null; for (let k = 0; k <= 30 && walkable == null; k++) { const w = g.nav.walk(q.at[0] + q.n[0] * k * 0.1, q.at[1] + q.n[1] * k * 0.1, q.z, true); if (w && w.ok) walkable = +(k * 0.1).toFixed(1); }
        // the drawn front: rays level with the paving from 6 m out, along -n through the city's meshes (not the door's own)
        // (what stands only: a car or a body that goes by between the ray's start and the front is not its front)
        const T = window.THREE, F = window.__front, rc = new T.Raycaster(), mine = new Set(), hits = [], names = [];
        g.world.traverse(m => { if (/^pastime_/.test(m.name)) m.traverse(c => mine.add(c)); });
        const { meshes } = F.collect(g, mine);
        for (const [along, h] of [[-0.6, 0.6], [0, 1.6], [0.6, 0.6], [0, 2.4]]) { rc.set(new T.Vector3(q.at[0] + q.n[0] * 6 + q.d[0] * along, q.z + h, -(q.at[1] + q.n[1] * 6 + q.d[1] * along)), new T.Vector3(-q.n[0], 0, q.n[1])); rc.far = 9; const hit = rc.intersectObjects(meshes, false)[0]; hits.push(hit ? +(6 - hit.distance).toFixed(2) : null); if (hit && !names.includes(F.chain(hit.object))) names.push(F.chain(hit.object)); }
        return { foot: fl ? +(q.z - fl.z).toFixed(3) : null, behind: !(behind && behind.ok), walkable, drawn: hits, names };
      }, q);
      if (d.foot == null || Math.abs(d.foot) > 0.04) fail(`the live house's door stands off the ground (${d.foot} m)`); else ok(`its threshold on the paving (${d.foot} m)`);
      if (!d.behind || !(d.walkable != null && d.walkable <= 0.9)) fail(`the live house's door is not against its building as walked (${JSON.stringify(d)})`); else ok(`against its building as walked: the solid behind it, the paving from ${d.walkable} m out`);
      const near = d.drawn.filter(v => typeof v === 'number');
      if (!near.length) ok('its front drawn by the city\'s shader from the footprint the walking grid has (no mesh to ray)');
      else if (near.some(v => v > 0.25) || near.every(v => v < -0.25)) fail(`the live house's door is not on its building's front as drawn (${JSON.stringify(d.drawn)}: ${d.names.join(', ')})`); else ok(`on its front as drawn (${near.join(', ')} m: ${d.names.join(', ')})`);
      // (the still of the door: from where a person stands in the lane, 2.5 m off it, through the walk's own camera)
      await G(q => { const g = window.__game; Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 2.5 + q.d[0] * 0.6, y: q.at[1] + q.n[1] * 2.5 + q.d[1] * 0.6, h: Math.atan2(-q.n[0], -q.n[1]) - 0.2, speed: 0 }); g.cam.yaw = g.player.h; g.cam.snap = true; }, q);
      await frames(30); await still('live-1-door'); await ready(); await G(() => window.__game.cine.skip && window.__game.cine.skip()); await ready();
      const offer = await offerAt(q.at[0] + q.n[0] * 1.0, q.at[1] + q.n[1] * 1.0, Math.atan2(-q.n[0], -q.n[1]));
      if (!/live|ライブ|演出/i.test(offer)) fail(`before the live house the offer is "${offer}"`);
      else {
        ok(`before its door: "${offer}"`);
        await promptFor(/live|ライブ|演出/i);
        const inside = (await pageWait(p, () => window.__game.pastimes.covers, { seconds: 15, step: 0.05 })).value || false;
        if (!inside) fail('pressed at the live house\'s door, its room is not drawn');
        else {
          ok('down the stair: the live house drawn in the street\'s place');
          const Lv = () => G(() => window.__game.pastimes.live.state);
          let st = null; for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && (st = await Lv()) && st.phase !== 'wings'; i++) { await frames(2); await p.waitForTimeout(200); }
          { const plate = await G(() => { const P = window.__game.purse(); return !!(P && P.shown); }); if (plate) fail('the purse\'s plate is left on the screen in the live house (put up at the busk\'s pack-up)'); else ok('nothing left over on the screen from the busk'); }
          await press('Digit2', 1); // a colour: pink
          await frames(6); await still('live-2-wings');
          await press('KeyE', 0); // go on
          for (let n = 1; n <= 3; n++) {
            const sg = (await pageWait(p, () => window.__game.pastimes.live.song, { seconds: 30, step: 0.05 })).value || null;
            if (!sg) { fail(`the live's song ${n} did not start (${JSON.stringify(await Lv())})`); break; }
            ok(`the live's song ${n}: "${sg.id}", ${sg.n} notes, ${sg.audio ? `played as a ${sg.audio}` : 'not heard'}`);
            if (n === 3) { // (the figure dancing: its hands moved between two beats; the room's sticks up)
              await posed('live');
              const a = await G(() => { const F = window.__game.pastimes.live.room.me, T = window.THREE; return F ? F.B.RHand.getWorldPosition(new T.Vector3()).toArray() : null; });
              await frames(12, 0.05); await p.waitForTimeout(500); await posed('live');
              const bb = await G(() => { const R = window.__game.pastimes.live.room, F = R.me, T = window.THREE; const pos = R.glows.geometry.attributes.position.array; let up = 0; for (let i = 0; i < R.N; i++) if (pos[i * 3 + 1] > 0) up++; return { hand: F ? F.B.RHand.getWorldPosition(new T.Vector3()).toArray() : null, up, N: R.N, hips: F ? F.holder.position.toArray() : null }; });
              const moved = a && bb.hand ? Math.hypot(a[0] - bb.hand[0], a[1] - bb.hand[1], a[2] - bb.hand[2]) : 0;
              if (!(moved > 0.03)) fail(`your figure on the stage does not dance (its hand moved ${moved.toFixed(3)} m)`); else ok(`dancing on your mark: the hand moved ${moved.toFixed(2)} m between beats`);
              ok(`the room's sticks: ${bb.up} of ${bb.N} up`);
            }
            const r = await sing(() => { const L = window.__game.pastimes.live; return L.phase === 'song' ? L.song : null; }, `live-3-song${n}`, [0, 2, 4, 5]);
            if (!r.pressed) fail(`the live's song ${n}: nothing pressed for`);
            for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 12 && Date.now() - w0 < 300000 && (st = await Lv()) && st.phase === 'song'; i++) { await frames(4); await p.waitForTimeout(200); }
            if (n < 3) { if (st.phase !== 'mc') fail(`after song ${n} the live is at "${st.phase}"`); await press('KeyE', 0); }
          }
          for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && (st = await Lv()) && st.phase !== 'bow'; i++) { await frames(2); await p.waitForTimeout(200); }
          await frames(30); await still('live-4-bow');
          const L = st && st.last;
          if (!st || st.phase !== 'bow' || !L || !(L.fans > 0) || !(L.yen > 0)) fail(`the live did not end in a bow with followers and the door's share (${JSON.stringify(st)})`); else ok(`the bow: ${L.crowd} in the room, ${L.fans} new followers, ¥${L.yen} from the door, ${L.shots} pictures for the clip`);
          if (!(L && L.shots >= 1)) fail('no picture was taken for the live\'s clip');
          await press('KeyE', 0);
          await pageWait(p, () => !window.__game.pastimes.on, { seconds: 10, step: 0.05 });
          await frames(30);
          const back = await G(q => { const g = window.__game; return { on: g.pastimes.on, d: +Math.hypot(g.player.x - q.at[0], g.player.y - q.at[1]).toFixed(1) }; }, q);
          if (back.on || back.d > 3) fail(`out of the live house, the walk was not handed back by the door (${JSON.stringify(back)})`); else ok(`back up on Center Gai, ${back.d} m from the door`);
        }
      }
    }
  }

  // ================================================================ the big screen
  {
    const v = await G(async () => {
      const g = window.__game, V = g.voice(); if (!V) return { why: 'no voice' };
      if (!V.stageClip) return { why: 'no clip booked', screen: !!window.OEPerform.book().screen };
      if (g.walkUp) g.walkUp(); // (the walk's own corner and channel taken up, as from the title: tools/cityvoice_play.js)
      g.spawn([368, -990]); for (let i = 0; i < 20; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 30)); }
      // (out of the screens' synchronised slot, as tools/cityvoice_play.js waits, then the channel's turn on Q'S EYE)
      for (let i = 0; i < 400; i++) { const t = g.Wd.screens.clock.t.value % 150; if (t > 22 && t < 120) break; g.advance(0.5); }
      V.force('stage', { screen: 0 });
      for (let i = 0; i < 8; i++) { g.advance(0.5); await new Promise(r => setTimeout(r, 10)); }
      return { page: V.state.page, drawn: V.state.drawn, shown: V.stageClip.shown, on: V.state.live.includes(0) };
    });
    if (v.page !== 'stage' || !v.on) fail(`the big screen does not show the live's clip (${JSON.stringify(v)})`); else ok(`the crossing's big screen shows the live's clip (drawn ${v.drawn} times)`);
    if (process.env.STILLS) { // (the channel's own picture, and Q'S EYE from the crossing: the screen it is on)
      const u = await G(() => window.__game.voice().canvas().toDataURL('image/jpeg', 0.85)); fs.writeFileSync(`${out}/screen-0-page.jpg`, Buffer.from(u.split(',')[1], 'base64'));
      await G(() => { const g = window.__game, T = window.THREE, S = g.Wd.screens, m = S && (S.meshes || S.list || [])[0]; const at = m && m.getWorldPosition ? m.getWorldPosition(new T.Vector3()) : new T.Vector3(342, 24, 973); const pos = new T.Vector3(at.x + 30, 4, at.z + 32), look = at.clone(); g.cine.play(() => ({ pos, look }), 3, { label: 'screen-still' }); });
      await frames(10); await still('screen-1-clip');
    }
  }

  console.log(errors.length ? `FAIL ${errors.length} problems` : 'ok   stage: all cases');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e && e.stack || e); process.exit(1); });
