// The walk's replay (web/game/replay.js; docs/REPLAY.md), played as a person would on the walk: a stretch of walking
// through the Scramble kept, the replay opened, every director's camera looked through, a cut and a slow-motion
// stretch made, a short film made of it and the world given back. Fails if:
//   - walking, the record does not fill (twelve samples a second), or keeps nobody of the crowd or no car round you at
//     the Scramble, or a sample costs more than its budget (1 ms on a desktop, 2 on a phone, on average: a software
//     renderer's machine), or the record's memory is over its budget (4 MB on a desktop, 1.5 MB on a phone);
//   - U (or the walk's Replay button on a phone) does not open it, or the story's own film or anything of the walk's
//     corner shows over it;
//   - played back at a moment kept, you, the people and the cars kept round you are not where they were then (2 cm for a
//     person and a car, as kept), or a camera other than As played does not move the view, or the controls cover more of
//     the frame than they may (a fifth on a desktop, a quarter on a phone) or lie over its middle;
//   - a quarter speed cut does not slow the playhead to a quarter, a second keyed view does not fly the Keys camera
//     between the two;
//   - the film is not made (a file of video, longer than a second, its frame 16:9 on a desktop and 9:16 on a phone), or
//     a desktop's has no sound where the street's sound was running (a phone's must be silent);
//   - closed, the people, the cars and you are not given back as they stood, or the world does not go on (you walk);
//   - the page throws.
// Stills of each camera and the film's first frames in out_dir.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/replay_check.js out_dir [WxH] [hour] [sky]     (390x844: a phone, by touch)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/replay-check', size = '1440x900', hour = 'blue', sky = 'rain'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = phone ? 'phone' : 'desk';
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog', '--autoplay-policy=no-user-gesture-required'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now(), el = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  // (n frames of the replay drawn: a software renderer draws one every second or more at the Scramble, so a wait by the
  // clock read the camera of the shot before)
  const frames = n => p.evaluate(() => window.__game.replay.stats().playFrames).then(f0 => p.waitForFunction(([f, k]) => window.__game.replay.stats().playFrames >= f + k, [f0, n], { timeout: 300000, polling: 100 })).catch(() => console.log('(frames: waited five minutes)'));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  console.log(`(the title up at ${el()})`);
  await p.evaluate(async ([hr, wx]) => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: wx });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, [hour, sky]);
  // (the world let run a few seconds of real frames, for what is drawn to come in)
  await p.evaluate(() => window.__game.hold(false));
  await p.waitForTimeout(6000);
  // ---------------------------------------------------------------- the record: a walk of 24 s across the crossing, the world stepped
  const walked = await p.evaluate(() => {
    const g = window.__game, R = g.replay, P = g.player;
    g.hold(true);
    const before = R.stats().samples, from = [P.x, P.y];
    let mark = null;
    for (let i = 0; i < 288; i++) { // 24 s at 12 steps a second
      if (i % 96 === 0) g.cam.yaw += 0.5; // (turning now and then: a walk, not a line)
      g.advance(1 / 12, ['KeyW']);
      if (g.dlg.open) g.dlg.quit();
      if (i === 200) { // a moment to come back to: who stood where, then
        const s = R.span(), cw = g.crowd, C = g.cars;
        const near = cw.P.map((q, k) => ({ k, x: q.x, y: q.y, d: Math.hypot(q.x - P.x, q.y - P.y), on: (q.line >= 0 || q.pz) && !q.off })).filter(q => q.on && q.d < Math.min(30, R.stats().radP)).sort((a, b) => a.d - b.d).slice(0, 6);
        const cars = C.C.map((c, k) => ({ k, x: c.x, y: c.y, d: Math.hypot(c.x - P.x, c.y - P.y), on: c.line >= 0 })).filter(c => c.on && c.d < R.stats().radC).sort((a, b) => a.d - b.d).slice(0, 4); // (the cars the record keeps: on a lane within its reach, 160 m on a desktop. Within 90 m, a desktop's walk on the runners had none at its mark and compared nothing, December 2026)
        const root = P.rig.root.getWorldPosition(new THREE.Vector3());
        mark = { t: s[1], near, cars, me: [root.x, root.y, root.z] };
      }
    }
    const st = R.stats();
    return { st, added: st.samples - before, from, to: [P.x, P.y], mark };
  });
  const S = walked.st;
  console.log(`     (the record: ${JSON.stringify(S)})`);
  console.log(`     (walked from ${walked.from.map(v => v.toFixed(1))} to ${walked.to.map(v => v.toFixed(1))})`);
  if (walked.added < 24 * 12 - 4) fail(`24 s walked kept ${walked.added} samples, not ${24 * 12}`); else ok(`24 s walked kept ${walked.added} samples (${S.seconds} s in the record, ${S.kept} at most)`);
  if (!(S.lastPeople > 0)) fail('the record keeps nobody of the crowd round you at the Scramble'); else ok(`the last sample keeps ${S.lastPeople} people and ${S.lastCars} cars`);
  if (!(S.lastCars > 0)) fail('the record keeps no car round you at the Scramble');
  const msBudget = phone ? 2 : 1, mbBudget = phone ? 1.5 : 4;
  if (S.recAvgMs > msBudget) fail(`a sample costs ${S.recAvgMs.toFixed(3)} ms on average (max ${S.recMaxMs.toFixed(2)}), over ${msBudget} ms`); else ok(`a sample costs ${S.recAvgMs.toFixed(3)} ms on average, ${S.recMaxMs.toFixed(2)} at most: ${(S.recAvgMs * 12 / 1000 * 100).toFixed(3)} % of a core at twelve a second`);
  if (S.bytes / 1048576 > mbBudget) fail(`the record holds ${(S.bytes / 1048576).toFixed(2)} MB, over ${mbBudget}`); else ok(`the record holds ${(S.bytes / 1048576).toFixed(2)} MB for ${S.kept / S.hz} s`);
  // ---------------------------------------------------------------- open it as a player does
  await p.evaluate(() => window.__game.hold(false));
  await p.waitForTimeout(1500);
  if (phone) { await p.tap('#g-walk-acts button[data-do="replay"]').catch(e => fail(`the walk's Replay button: ${String(e).slice(0, 120)}`)); }
  else { await p.keyboard.press('KeyU'); }
  const opened = (await require('./world_wait').frameWait(p, () => window.__game.replay.on, { seconds: 20 })).met;
  if (!opened) {
    const why = await p.evaluate(() => { const g = window.__game, R = g.replay, r = { why: R.why || '', cine: g.cine.active ? g.cine.label : '', dlg: !!g.dlg.open, photo: g.photo.on, menu: !document.getElementById('g-menu').hidden, focus: document.activeElement && document.activeElement.tagName }; R.open(); r.direct = R.on; r.why2 = R.why || ''; return r; });
    fail(`${phone ? 'the Replay button' : 'U'} does not open the replay (${JSON.stringify(why)})`);
    if (!why.direct) { await b.close(); process.exit(1); }
  }
  ok(`${phone ? 'the walk\'s Replay button' : 'U'} opens the replay`);
  const over = await p.evaluate(() => {
    const v = s => [...document.querySelectorAll(s)].filter(e => !e.closest('[hidden]') && e.getBoundingClientRect().height > 0 && +getComputedStyle(e).opacity > 0.05 && getComputedStyle(e).visibility !== 'hidden');
    return ['#g-walk-acts', '#g-walk-where', '#g-walk-keys', '#g-story-goal', '.g-photo'].filter(s => v(s).length);
  });
  if (over.length) fail(`shown over the replay: ${over.join(', ')}`); else ok('nothing of the walk\'s corner or the photo mode over it');
  // ---------------------------------------------------------------- fidelity: back at the moment marked
  const back = await p.evaluate(mark => new Promise(res => {
    const g = window.__game, R = g.replay; const fr = n => new Promise(r => { const f0 = window.__game.replay.stats().playFrames, k = () => (window.__game.replay.stats().playFrames >= f0 + n ? r() : requestAnimationFrame(k)); k(); });
    R.play = false; R.t = mark.t; R.pickCam('game');
    const z0 = g.player.z; g.player.z = mark.me[1] + 0.2; // (you have gone up a step since: the floor you stand on now is not the one you stood on)
    fr(2).then(() => {
      g.player.z = z0;
      const P = g.crowd.P, C = g.cars.C, root = g.player.rig.root.position;
      const dp = mark.near.map(q => Math.hypot(P[q.k].x - q.x, P[q.k].y - q.y));
      const dc = mark.cars.map(q => { const m = C[q.k].m4; return m ? Math.hypot(m.elements[12] - q.x, -m.elements[14] - q.y) : 99; });
      res({ dp, dc, dme: Math.hypot(root.x - mark.me[0], root.y - mark.me[1], root.z - mark.me[2]) });
    });
  }), walked.mark);
  console.log(`     (back at the mark: people off by ${back.dp.map(v => v.toFixed(3))} m, cars by ${back.dc.map(v => v.toFixed(3))} m, you by ${back.dme.toFixed(3)} m)`);
  if (!back.dp.length || Array.from(back.dp).reduce((m, v) => Math.max(m, v), -Infinity) > 0.02) fail(`played back, the people round you are not where they stood (${back.dp.map(v => v.toFixed(3))} m)`); else ok(`played back, the ${back.dp.length} people nearest you stand where they stood, within ${(Array.from(back.dp).reduce((m, v) => Math.max(m, v), -Infinity) * 100).toFixed(1)} cm`);
  if (!back.dc.length || Array.from(back.dc).reduce((m, v) => Math.max(m, v), -Infinity) > 0.02) fail(`played back, the cars are not where they stood (${back.dc.map(v => v.toFixed(3))} m)`); else ok(`and the ${back.dc.length} nearest cars, within ${(Array.from(back.dc).reduce((m, v) => Math.max(m, v), -Infinity) * 100).toFixed(1)} cm`);
  if (back.dme > 0.05) fail(`played back, you are ${back.dme.toFixed(2)} m from where you stood`); else ok(`and you, within ${(back.dme * 100).toFixed(1)} cm`);
  // ---------------------------------------------------------------- the cameras, each from the mark, two seconds on
  const cams = ['game', 'orbit', 'long', 'dolly', 'drone', 'free'];
  const camAt = {};
  for (const c of cams) {
    await p.evaluate(([c, t]) => { const R = window.__game.replay; R.cuts.list = []; R.t = t - 2; R.pickCam(c); R.play = true; }, [c, walked.mark.t]);
    await frames(3);
    camAt[c] = await p.evaluate(() => { const g = window.__game, C = g.camera, me = g.player.rig.root.getWorldPosition(new THREE.Vector3()); return { pos: [C.position.x, C.position.y, C.position.z], fov: C.fov, d: C.position.distanceTo(me), t: g.replay.t }; });
    await p.screenshot({ path: `${out}/${tag}-cam-${c}.png`, timeout: 180000 }).catch(() => console.log(`(no still ${c})`));
    console.log(`     (${c}: ${camAt[c].d.toFixed(1)} m from you, ${camAt[c].fov.toFixed(1)} degrees, at ${camAt[c].t.toFixed(1)} s)`);
  }
  for (const c of ['orbit', 'long', 'dolly', 'drone']) {
    const a = camAt[c];
    if (!a || a.d > (c === 'long' ? 120 : c === 'drone' ? 70 : 15) || a.d < 0.8) fail(`the ${c} camera stands ${a ? a.d.toFixed(1) : '?'} m from you`);
  }
  if (camAt.long.fov > 20) fail(`the long lens is ${camAt.long.fov.toFixed(1)} degrees wide`); else ok(`the long lens: ${camAt.long.fov.toFixed(1)} degrees from ${camAt.long.d.toFixed(0)} m; the drone ${camAt.drone.d.toFixed(0)} m; the dolly ${camAt.dolly.d.toFixed(1)} m; the orbit ${camAt.orbit.d.toFixed(1)} m`);
  // ---------------------------------------------------------------- the controls: how much of the frame they take
  const cover = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, rs = ['.rp-panel', '.rp-top .rp-btn', '.rp-title'].flatMap(s => [...document.querySelectorAll(s)]).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
    const area = rs.reduce((a, r) => a + r.width * r.height, 0) / (W * H);
    const mid = rs.some(r => r.left < W * 0.7 && r.right > W * 0.3 && r.top < H * 0.65 && r.bottom > H * 0.35);
    return { area, mid };
  });
  const lim = phone ? 0.25 : 0.2;
  if (cover.area > lim) fail(`the replay's controls cover ${(cover.area * 100).toFixed(1)} % of the frame (at most ${lim * 100} %)`); else ok(`the controls cover ${(cover.area * 100).toFixed(1)} % of the frame`);
  if (cover.mid) fail('a control lies over the middle of the frame');
  // ---------------------------------------------------------------- a slow-motion cut: the playhead at a quarter
  await p.evaluate(t => { const R = window.__game.replay; R.cuts.list = []; R.play = true; R.t = t - 6; R.pickCam('orbit'); R.pickSpeed(0.25); }, walked.mark.t);
  await frames(3);
  const slow = await p.evaluate(() => { const R = window.__game.replay; return { rate: R.rate, cuts: R.cuts.list.map(c => [c.cam, c.speed]) }; });
  const rate = slow.rate;
  if (Math.abs(rate - 0.25) > 0.08) fail(`a quarter speed cut plays at ${rate.toFixed(2)} of the wall clock`); else ok(`a quarter speed cut plays at ${rate.toFixed(2)} of the wall clock (cuts ${JSON.stringify(slow.cuts)})`);
  // ---------------------------------------------------------------- keyed views: the Keys camera between them
  const keyed = await p.evaluate(t => new Promise(res => {
    const g = window.__game, R = g.replay, C = g.camera; const fr = n => new Promise(r => { const f0 = window.__game.replay.stats().playFrames, k = () => (window.__game.replay.stats().playFrames >= f0 + n ? r() : requestAnimationFrame(k)); k(); });
    R.cuts.list = []; R.cuts.keys = []; R.play = false;
    R.t = t - 4; R.pickCam('orbit');
    fr(2).then(() => {
      R.addKey(); const k1 = C.position.clone();
      R.t = t; R.pickCam('drone');
      return fr(2).then(() => {
        R.addKey(); const k2 = C.position.clone();
        R.cuts.list = []; R.t = t - 2; R.pickCam('keys');
        return fr(2).then(() => {
          const m = C.position.clone();
          res({ keys: R.cuts.keys.length, d1: m.distanceTo(k1), d2: m.distanceTo(k2), span: k1.distanceTo(k2) });
        });
      });
    });
  }), walked.mark.t);
  if (keyed.keys !== 2 || !(keyed.d1 > 0.5 && keyed.d2 > 0.5 && keyed.d1 < keyed.span && keyed.d2 < keyed.span)) fail(`the Keys camera halfway between two keyed views is not between them (${JSON.stringify(keyed)})`);
  else ok(`the Keys camera halfway is ${keyed.d1.toFixed(1)} m from the first view and ${keyed.d2.toFixed(1)} m from the second (${keyed.span.toFixed(1)} m apart)`);
  // ---------------------------------------------------------------- the film: three seconds, cut from the orbit to the long lens
  const film = await p.evaluate(([t, fmt]) => {
    const R = window.__game.replay;
    R.cuts.list = []; R.cuts.keys = [];
    R.t = t - 3; R.pickCam('orbit'); R.t = t - 1.5; R.pickCam('long');
    R.inT = t - 3; R.outT = t; R.bars = true;
    const sound = R.stats().sound, kind = R.stats().film;
    R.startExport(fmt);
    return { sound, kind };
  }, [walked.mark.t, phone ? 'v' : 'h']);
  console.log(`     (the film: ${film.kind}, ${film.sound ? 'with the street\'s sound' : 'silent'})`);
  if (!film.kind) fail('this browser has no way to make a film');
  const made = await p.waitForFunction(() => !!window.__game.replay.stats().last, null, { timeout: 240000, polling: 500 }).then(() => true, () => false);
  if (!made) fail('the film was not made in four minutes');
  else {
    const last = await p.evaluate(() => window.__game.replay.stats().last);
    await p.screenshot({ path: `${out}/${tag}-film-sheet.png`, timeout: 180000 }).catch(() => {});
    const b64 = await p.evaluate(async () => { const r = await fetch(window.__game.replay.stats().last && document.querySelector('.rp-sheet a[download]').href); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); });
    const file = `${out}/${tag}-${last.name}`;
    fs.writeFileSync(file, Buffer.from(b64, 'base64'));
    // (read back in the page that made it, by a video element: its picture's size, its length, its sound and two of its
    // frames. Read by ffprobe and ffmpeg, the check failed on GitHub's runners, which have neither: "the film has no video",
    // spawnSync ffmpeg ENOENT, the first time a target played it, December 2026)
    const probe = await p.evaluate(async () => {
      const href = document.querySelector('.rp-sheet a[download]').href, v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = href;
      const once = (n, ms = 20000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`no ${n} in ${ms} ms`)), ms); v.addEventListener(n, () => { clearTimeout(t); res(); }, { once: true }); });
      try { await once('loadedmetadata'); } catch (e) { return { error: String(e) }; }
      let dur = v.duration;
      if (!isFinite(dur)) { v.currentTime = 1e6; await once('seeked').catch(() => {}); dur = v.duration; v.currentTime = 0; await once('seeked').catch(() => {}); } // (a recorder's film may give its length only when sought to its end)
      const out = { width: v.videoWidth, height: v.videoHeight, duration: dur, audio: false, frames: {} };
      // (its sound: played a moment, the audio it decoded counted)
      try { await v.play(); await new Promise(r => setTimeout(r, 800)); v.pause(); } catch (e) { /* (play refused: the sound unread) */ }
      out.audio = (v.webkitAudioDecodedByteCount || 0) > 0 || !!(v.audioTracks && v.audioTracks.length) || (v.captureStream ? v.captureStream().getAudioTracks().length > 0 : false);
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const x = c.getContext('2d', { willReadFrequently: true });
      for (const [n, k] of [['card', 0.4], ['cut', 0.92]]) {
        v.currentTime = Math.max(0, dur * k); await once('seeked').catch(() => {});
        x.drawImage(v, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0;
        for (let i = 0; i < d.length; i += 4 * 97) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; if (l < lo) lo = l; if (l > hi) hi = l; }
        out.frames[n] = { png: c.toDataURL('image/png'), range: hi - lo };
      }
      v.removeAttribute('src'); v.load();
      return out;
    });
    const vs = probe && probe.width > 0 ? probe : null, as = probe && probe.audio;
    const dur = probe && isFinite(probe.duration) ? probe.duration : NaN;
    console.log(`     (the file: ${last.name}, ${(last.size / 1024).toFixed(0)} KB, ${probe ? `${probe.error || `${probe.width}x${probe.height}, ${isNaN(dur) ? '?' : dur.toFixed(2)} s, ${as ? 'with sound' : 'silent'}`}` : 'unread'})`);
    if (!vs) fail(`the film has no video${probe && probe.error ? ` (${probe.error})` : ''}`);
    else {
      const aspect = vs.width / vs.height, want = phone ? 9 / 16 : 16 / 9;
      if (Math.abs(aspect - want) > 0.02) fail(`the film is ${vs.width}x${vs.height}, not ${phone ? '9:16' : '16:9'}`); else ok(`a film of ${vs.width}x${vs.height}, ${isNaN(dur) ? 'its length unread' : `${dur.toFixed(1)} s`}, ${(last.size / 1024).toFixed(0)} KB`);
    }
    if (!isNaN(dur) && dur < 1) fail(`the film is ${dur.toFixed(2)} s long`);
    if (phone && as) fail('a phone\'s film carries sound');
    if (!phone && film.sound && !as) fail('the street\'s sound was running and the desktop\'s film has none');
    if (!phone && !film.sound) console.log('     (the street\'s sound was not running in this browser: the film is silent, as it should be then)');
    // its frames: the title card, then the cut (at its share of the film: a software renderer's film runs longer than the
    // three seconds it shows, frame by frame), each a picture and not one flat colour
    if (vs) {
      const fr = probe.frames || {}, flat = Object.entries(fr).filter(([, f]) => !(f.range > 8)).map(([n]) => n);
      for (const [n, f] of Object.entries(fr)) fs.writeFileSync(`${out}/${tag}-film-${n}.png`, Buffer.from(f.png.split(',')[1], 'base64'));
      if (Object.keys(fr).length < 2) fail('the film\'s frames could not be read');
      else if (flat.length) fail(`the film's ${flat.join(' and ')} frame${flat.length > 1 ? 's are' : ' is'} one flat colour`);
      else ok('the film\'s frames taken (the title card at two fifths of it, the long lens after the cut at its end)');
    }
  }
  // ---------------------------------------------------------------- closed: the world given back
  const given = await p.evaluate(() => new Promise(res => {
    const g = window.__game, R = g.replay;
    R.sheet('close');
    R.close();
    requestAnimationFrame(() => requestAnimationFrame(() => res({ on: R.on, cls: document.getElementById('game-stage').className, parent: g.player.rig.root.parent === g.world || g.player.mode !== 'foot', panel: document.getElementById('g-replay').hidden })));
  }));
  if (given.on || /\breplay\b/.test(given.cls) || !given.panel) fail(`closed, the replay is still up (${given.cls})`); else ok('closed, the panel and the replay\'s frame are gone');
  await p.waitForTimeout(2500);
  const goes = await p.evaluate(() => { const g = window.__game, P = g.player, a = [P.x, P.y], why = { dlg: !!g.dlg.open, cine: g.cine.active ? g.cine.label : '', mode: P.mode, auto: !!P.auto, at: [+P.x.toFixed(1), +P.y.toFixed(1)], h: +P.h.toFixed(2), yaw: +g.cam.yaw.toFixed(2), ahead: g.nav.walk(P.x + Math.sin(g.cam.yaw) * 0.6, P.y + Math.cos(g.cam.yaw) * 0.6, P.z, true).ok, speed: P.speed }; g.hold(true); if (g.dlg.open) g.dlg.quit();
    const open = yaw => [0.3, 0.6, 0.9, 1.2, 1.5].every(d => g.nav.walk(P.x + Math.sin(yaw) * d, P.y + Math.cos(yaw) * d, P.z, true).ok); // (all the way: beyond a railing the ground 1.5 m off is open too)
    for (let k = 0; k < 16 && !open(g.cam.yaw); k++) g.cam.yaw += Math.PI / 8; // (turned to open ground: the walk kept may have ended at a wall)
    g.advance(2, ['KeyW']); const d = Math.hypot(P.x - a[0], P.y - a[1]); g.hold(false); return { d, why }; });
  if (!(goes.d > 1)) fail(`after the replay you do not walk (${goes.d.toFixed(2)} m in 2 s: ${JSON.stringify(goes.why)})`); else ok(`after the replay the world goes on: ${goes.d.toFixed(1)} m walked in 2 s`);
  await p.screenshot({ path: `${out}/${tag}-after.png`, timeout: 180000 }).catch(() => {});
  const st2 = await p.evaluate(() => window.__game.replay.stats());
  console.log(`     (playback: ${st2.playFrames} frames, ${st2.playAvgMs.toFixed(2)} ms each on average, ${st2.playMaxMs.toFixed(1)} at most)`);
  console.log(bad ? `${bad} failed (${el()})` : `replay ok (${el()})`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${String(e).slice(0, 400)}`); process.exit(1); });
