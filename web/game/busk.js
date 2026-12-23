// A busk on the walk (docs/STAGE.md): an evening's set by Hachiko or at the Scramble's corner, the first step of the
// way from the street to the stage.
//
//   - Two pitches, found on the pavement where buskers stand in the photographs: beside Haru's (locals.js), across the
//     station plaza from the dog, and at the corner of Center Gai's mouth on the crossing. Offered on foot from half
//     past four to twenty to midnight, never in the rain (an amp and a guitar do not go out in it).
//   - You choose what to play: a guitar, the stage piano, or your voice alone; then a song of the busk's own
//     (web/assets/stage/songs.json, written for this game), its music written by the score's own voices (music.js song:
//     a guitar strummed, two hands on the keys, or a hum and snapped fingers under the voice).
//   - You sing by keeping time (perform.js: the karaoke box's lane, shared): each press on a note opens your voice over
//     the backing (a desktop plays the tune and its backing as two buffers on the audio thread, the tune's gain raised
//     by each note sung); a phone plays the song as its tune (audio.js tune), the guide voice in it. Nothing fails.
//   - The street answers: a passer-by stops, then another, more as the song lands (crowd.enlist, as happen.js lends
//     them to Haru); some hold a phone up to film; at a song's end they clap, and a few throw a coin into the case,
//     which goes into your purse when you pack up (purse.js earn).
//   - Haru, if he is out at his pitch beside you, joins in on the second song: his guitar picks under yours.
//   - Packing up posts a clip of the set to the phone's feed (feed.js), and the followers come (perform.js book): half
//     of the clip's reach tonight, as the evening goes on, the rest over the next two nights, and word of mouth.
//
//   create({ scene, W, player, A, stage, touch, purse(), ui, crowd(), locals(), voice(), feed(), clock(), walkable(x, y),
//            wet(), daylight(), compile(obj), camera, look(), ended(from), toast(html) })
'use strict';
window.OEBusk = (function () {
  const HOURS = [16 * 60 + 30, 23 * 60 + 40];
  const NEAR_M = 2.2;                 // on the pitch, it is offered (not merely near it: the street's own moments go on round it)
  const MAX = { high: 7, touch: 4 };  // listeners at most
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  // the pitches: where to look for open pavement, which way to face, and Haru's beside one of them
  const PITCHES = [
    { id: 'hachiko', near: [392.6, -1038.2], face: [376.0, -1040.0], haru: true },   // (beside Haru's, turned as he is to the plaza and the dog)
    { id: 'corner', near: [336.5, -978.5], face: [360.0, -998.0], haru: false },     // (Center Gai's mouth, turned to the crossing)
  ];

  function create(o) {
    const { W, player, A } = o, P = window.OEPerform;
    let songs = null, loading = false, pitches = null, on = null, ui = null;
    const cache = new Map();
    let stamp = 0;
    window.addEventListener('keydown', e => { stamp = e.timeStamp; }, true); // (a press's own time, for the lane: perform.js pressAt)
    function fetchSongs() {
      if (songs || loading) return; loading = true;
      fetch('assets/stage/songs.json').then(r => r.json()).then(d => { songs = d; }).catch(e => console.warn('busk: no songs', e)).finally(() => { loading = false; });
    }
    const minute = () => { const c = o.clock(); return Date.UTC(c.y, c.m - 1, c.d) / 60000 + c.min; };
    const inHours = () => { const m = o.clock().min; return m >= HOURS[0] && m <= HOURS[1]; };

    // ---------------------------------------------------------------- the pitches: the nearest open pavement to each
    function findPitches() {
      const out = [];
      for (const q of PITCHES) {
        let best = null;
        for (let r = 0; r <= 3 && !best; r += 0.5) for (let a = 0; a < 12 && !best; a++) {
          const x = q.near[0] + Math.sin(a * 0.5236) * r, y = q.near[1] + Math.cos(a * 0.5236) * r, z = o.walkable(x, y);
          if (z == null) continue;
          // (room for the case and the audience: open paving 2.5 m before the pitch)
          const h = Math.atan2(q.face[0] - x, q.face[1] - y);
          if (o.walkable(x + Math.sin(h) * 2.5, y + Math.cos(h) * 2.5) == null) continue;
          best = { id: q.id, x, y, z, h, haru: q.haru };
        }
        if (best) out.push(best);
      }
      return out;
    }
    function pitchNear() {
      if (!pitches) { if (!o.walkable) return null; pitches = findPitches(); }
      for (const p of pitches) if (Math.hypot(player.x - p.x, player.y - p.y) < NEAR_M && Math.abs((player.z || p.z) - p.z) < 1.5) return p;
      return null;
    }

    // ---------------------------------------------------------------- the offer
    function action() {
      if (on || player.mode !== 'foot') return null;
      const p = pitchNear(); if (!p) return null;
      fetchSongs();
      if (o.wet && o.wet()) return null;
      if (!inHours()) return null;
      return { key: 'E', walk: true, text: OEI18n.t(`dyn.busk.act.${p.id}`), act: () => begin(p) };
    }

    // ---------------------------------------------------------------- setting up: the kit, the figure
    function begin(p) {
      if (on) return;
      fetchSongs();
      const root = new THREE.Group(); root.name = 'busk'; o.scene.add(root);
      root.position.copy(W(p.x, p.y, p.z));
      on = { peak: 0, p, root, phase: 'choose', t: 0, from: { pos: o.camera.position.clone(), look: o.look().clone() }, kit: null, band: null, F: null, songs: 0, coins: [], yen: 0, crowd: [], warm: 0, haru: false, shot: null, best: 0, sung: 0, of: 0, cam: null, kind: 'open' };
      Object.assign(player, { x: p.x, y: p.y, z: p.z, h: p.h, speed: 0 });
      o.ui.mode(true);
      o.ui.head(OEI18n.t('busk.name'), OEI18n.t('busk.fans', { n: P.book().fans }));
      o.ui.say(OEI18n.t('busk.say.choose'));
      o.ui.buttons([
        { label: OEI18n.t('busk.btn.guitar'), key: '1', primary: true, act: () => setup('guitar') },
        { label: OEI18n.t('busk.btn.keys'), key: '2', act: () => setup('keys') },
        { label: OEI18n.t('busk.btn.voice'), key: '3', act: () => setup('voice') },
        { label: OEI18n.t('busk.btn.leave'), key: 'Esc', act: () => end(true) },
      ]);
      // the figure: a copy of you, set at the pitch (the walk's own is put away while you play: pastimes.js camera `me`)
      on.F = P.figure(player.rig && player.rig.root, root);
      if (on.F) on.F.holder.visible = true;
      if (o.compile) o.compile(root);
    }
    // the kit laid out: the case open before you, the amp beside; the instrument chosen in your hands or before you
    function setup(band) {
      if (!on || on.phase !== 'choose') return;
      on.band = band;
      const root = on.root, kit = { case: P.caseOpen(), amp: P.amp() }, h = on.p.h;
      const fwd = [Math.sin(h), Math.cos(h)], right = [Math.cos(h), -Math.sin(h)];
      const at = (f, r) => new THREE.Vector3(fwd[0] * f + right[0] * r, 0, -(fwd[1] * f + right[1] * r)); // (map's x, y to the scene's x, -z)
      kit.case.position.copy(at(1.15, 0.15)); kit.case.rotation.y = Math.PI - h; root.add(kit.case);
      kit.amp.position.copy(at(0.25, 0.75)); kit.amp.rotation.y = Math.PI - h; root.add(kit.amp);
      if (band === 'guitar') { kit.inst = P.guitar(); root.add(kit.inst); }
      if (band === 'keys') { kit.inst = P.keyboard(); kit.inst.position.copy(at(0.42, 0)); kit.inst.rotation.y = -h; root.add(kit.inst); }
      if (band === 'voice') { kit.inst = P.micStand(1.5); kit.inst.position.copy(at(0.3, 0)); kit.inst.rotation.y = -h; root.add(kit.inst); }
      if (band !== 'voice') { kit.mic = P.micStand(1.52); kit.mic.position.copy(at(0.34, 0.08)); kit.mic.rotation.y = -h; root.add(kit.mic); }
      on.kit = kit;
      if (o.compile) o.compile(root);
      if (A.toy) A.toy('flap');
      on.phase = 'menu'; on.t = 0;
      menu();
    }
    const titled = s => { const t = OEI18n.t(`dyn.stage.song.${s.id}`); return t === s.title ? s.title : `${s.title} · ${t}`; };
    function menu() {
      if (!songs) { o.ui.say(OEI18n.t('busk.say.wait')); o.ui.buttons([{ label: OEI18n.t('busk.btn.pack'), key: 'Esc', act: () => pack() }]); on.waitMenu = true; return; }
      on.waitMenu = false;
      const list = songs.songs.filter(s => s.busk);
      o.ui.head(OEI18n.t('busk.name'), OEI18n.t('busk.fans', { n: P.book().fans }));
      o.ui.say(on.songs ? OEI18n.t('busk.say.again', { n: on.crowd.filter(c => c.there).length }) : OEI18n.t(`dyn.busk.pick.${on.band}`));
      const b = list.map((s, i) => ({ label: titled(s), key: String(i + 1), primary: i === 0, act: () => choose(s) }));
      b.push({ label: on.songs ? OEI18n.t('busk.btn.pack') : OEI18n.t('busk.btn.leave'), key: 'Esc', act: () => (on.songs ? pack() : end(true)) });
      o.ui.buttons(b);
    }
    // the song's music: a desktop's as its backing and its tune, a phone's as one tune with the guide voice in it
    function render(s, part) {
      const rate = A.tunes ? 22050 : 44100, key = `${s.id}:${on.band}:${on.haru ? 1 : 0}:${part}@${rate}`;
      if (!cache.has(key)) {
        const S = Object.assign(OEKaraoke.score(s), { band: on.band, duo: on.haru, part: part === 'mix' ? null : part, guide: part === 'mix' ? 0.75 : 1 });
        cache.set(key, window.OEMusic && OEMusic.song ? OEMusic.song(S, rate) : Promise.reject(new Error('no music.js')));
      }
      return cache.get(key);
    }
    function choose(s) {
      if (!on || on.phase !== 'menu') return;
      on.phase = 'cue'; on.t = 0; on.pick = s;
      // (Haru, out at his pitch beside yours, comes in on your second song)
      if (on.p.haru && on.songs >= 1 && !on.haru) {
        const L = o.locals && o.locals(), h = L && L.state().find(q => q.id === 'haru');
        if (h && h.out && !h.walking && Math.hypot(h.x - on.p.x, h.y - on.p.y) < 9) { on.haru = true; if (L.say) L.say('haru', 'join'); const b = P.book(); b.haru = (b.haru || 0) + 1; P.save(); }
      }
      o.ui.head(titled(s), ''); o.ui.say(OEI18n.t(on.haru ? 'busk.say.haru' : 'busk.say.cue')); o.ui.buttons([]);
      const parts = A.tunes ? ['mix'] : ['backing', 'lead'];
      Promise.all(parts.map(pt => render(s, pt))).catch(e => { console.warn('busk: the song was not rendered', e); return null; }).then(bufs => { if (on && on.phase === 'cue' && on.pick === s) play(s, bufs); });
    }

    // ---------------------------------------------------------------- the song
    function uiMake() {
      if (ui) return ui;
      const el = document.createElement('div'); el.className = 'g-karaoke g-busk'; el.id = 'g-busk'; el.hidden = true;
      el.innerHTML = `
        <div class="gk-top"><span class="eyebrow" id="gb-song"></span><i class="gk-time"><b id="gb-time"></b></i></div>
        <div class="gk-lane" id="gb-lane" aria-hidden="true"><span class="gk-ring"></span><div class="gk-marks"></div></div>
        <div class="gk-words" aria-live="off"><p class="gk-jp" id="gb-jp" lang="ja"></p><p class="gk-tr" id="gb-tr"></p></div>
        <div class="gb-crowd" id="gb-crowd"><b id="gb-n">0</b><span id="gb-nl"></span></div>`;
      o.stage.appendChild(el);
      const $ = id => el.querySelector('#' + id);
      ui = { el, $, lane: P.lane($('gb-lane')) };
      el.addEventListener('pointerdown', e => { if (on && on.song && on.phase === 'play') { e.preventDefault(); if (A.start) A.start(); press(e.timeStamp); } });
      return ui;
    }
    function play(s, bufs) {
      const L = OEKaraoke.lines(s), sc = OEKaraoke.score(s);
      const S = { s, lines: L, T: -0.3, line: -1, hits: 0, credit: 0, n: 0, end: OEMusic.beatTime(sc, sc.bars * 4) + 1.0, sc, src: [], tune: null, t0: 0, lead: null, lastHit: -9, pulse: 0, strum: 0 };
      S.notes = L.flatMap(l => l.notes); S.n = S.notes.length;
      on.song = S; on.phase = 'play'; on.t = 0; on.kind = null;
      try {
        if (bufs && A.tunes && A.tune && A.tuneWav) { const b = bufs[0]; S.tune = A.tune(A.tuneWav([b.getChannelData(0), b.getChannelData(1)], b.sampleRate, 0.9)); }
        else if (bufs && A.ctx && A.musicBus) {
          const c = A.ctx; S.t0 = c.currentTime + 0.12; S.T = -0.12;
          bufs.forEach((b, i) => { const g = c.createGain(); g.gain.value = i ? 0.3 : 0.9; const src = c.createBufferSource(); src.buffer = b; src.connect(g); g.connect(A.musicBus()); src.start(S.t0); S.src.push({ src, g }); if (i) S.lead = g; });
        }
      } catch (e) { console.warn('busk: the song could not be played', e); }
      uiMake(); ui.el.hidden = false;
      ui.$('gb-song').textContent = titled(s);
      ui.lane.set(S.notes);
      o.ui.say(on.songs ? '' : OEI18n.t(o.touch ? 'busk.say.how_touch' : 'busk.say.how'));
      o.ui.head('', '');
      o.ui.buttons([{ label: OEI18n.t('busk.btn.sing'), key: o.touch ? null : 'E', primary: true, act: () => press(0) }, { label: OEI18n.t('busk.btn.stop'), key: 'Esc', act: () => finish(true) }]);
      o.stage.classList.add('stage-on');
      gather(on.songs ? 0 : 2);
    }
    function clock() {
      const S = on.song;
      if (S.src.length && A.ctx && A.ctx.state === 'running') return A.ctx.currentTime - S.t0;
      if (S.tune && S.tune.el && !S.tune.el.paused) return S.tune.el.currentTime;
      return null;
    }
    // a press: the nearest note sung, the voice opened over the backing, the strum or the key struck
    function press(at) {
      const S = on && on.song; if (!S || on.phase !== 'play') return null;
      S.strum = 1;
      const b = P.book(), now = P.songNow(S, A), T = P.pressAt(now, at, b.lean), j = P.judge(S.notes, T);
      S.lastPress = { at, ms: performance.now(), now, T, lean: b.lean, clock: S.src.length && A.ctx && A.ctx.state === 'running' ? 'audio' : S.tune ? 'tune' : 'frames', k: j ? j.k : 0 }; // (for tools/stage_play.js)
      if (!j) return null;
      j.n.got = j.k; S.credit += j.k; S.hits++; S.lastHit = S.T; S.pulse = Math.max(S.pulse, j.k);
      on.warm = Math.min(1, on.warm + 0.05 * j.k);
      b.lean = P.learn(b.lean, j.dt);
      ui.lane.hit(j.k, j.n);
      if (S.lead && A.ctx) S.lead.gain.setTargetAtTime(j.k === 1 ? 1 : 0.75, A.ctx.currentTime, 0.015);
      return { dt: j.dt, k: j.k };
    }
    function finish(early) {
      const S = on && on.song; if (!S) return;
      try { for (const x of S.src) { x.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.25); x.src.stop(A.ctx.currentTime + 1.2); } if (S.tune) S.tune.stop(1); } catch (e) { /* the context closed */ }
      o.stage.classList.remove('stage-on');
      if (ui) { ui.el.hidden = true; ui.lane.clear(); }
      const k = S.n ? S.credit / S.n : 0;
      on.song = null; on.songs++; on.sung += S.hits; on.of += S.n; on.best = Math.max(on.best, early ? 0 : k);
      const there = on.crowd.filter(c => c.there).length;
      if (!early && A.toy) A.toy('clap', clamp(there / 6, 0.25, 1));
      if (!early) for (const c of on.crowd) if (c.there && !c.tossed && Math.random() < 0.35 + 0.5 * k) toss(c);
      on.last = { k: +k.toFixed(3), sung: S.hits, of: S.n, crowd: there, early: !!early };
      on.phase = 'menu'; on.t = 0;
      if (on.songs >= 3) { o.ui.say(OEI18n.t('busk.say.last')); o.ui.buttons([{ label: OEI18n.t('busk.btn.pack'), key: 'E', primary: true, act: () => pack() }]); }
      else menu();
    }

    // ---------------------------------------------------------------- the street answers: listeners, coins
    function startFrom(x, y, ang) { // (a walker comes from out of sight, along a clear line to their place)
      const C = o.crowd();
      for (let d = 10; d >= 5; d -= 1) { // (a passer-by from the stream going past: a few steps off, out of sight if anywhere is)
        const sx = x + Math.sin(ang) * d, sy = y + Math.cos(ang) * d, z = o.walkable(sx, sy);
        if (z != null && !C.seen(sx, sy, z + 1)) return [sx, sy, z];
      }
      const sx = x + Math.sin(ang) * 9, sy = y + Math.cos(ang) * 9, z = o.walkable(sx, sy);
      return z == null ? null : [sx, sy, z];
    }
    function gather(n) {
      const C = o.crowd && o.crowd(); if (!C || !C.enlist || !on) return;
      const max = o.touch ? MAX.touch : MAX.high, p = on.p;
      for (let i = 0; i < n && on.crowd.length < max; i++) {
        const j = on.crowd.length, side = (j % 2 ? 1 : -1) * Math.ceil(j / 2), a = p.h + side * 0.36 + (Math.random() - 0.5) * 0.1, r = 2.9 + (j % 3) * 0.55;
        const x = p.x + Math.sin(a) * r, y = p.y + Math.cos(a) * r;
        if (o.walkable(x, y) == null) { on.why = 'no paving at a listener\'s place'; continue; }
        const reg = { goal: { x, y, face: Math.atan2(p.x - x, p.y - y), pace: 0.85 }, there: false, clip: j % 3 === 1 ? 'Phone' : j % 3 === 2 ? 'Photo' : null };
        const from = startFrom(x, y, Math.atan2(x - p.x, y - p.y)); if (!from) { on.why = 'no way for a listener to come'; continue; }
        const q = C.enlist(() => true, from[0], from[1], from[2], 0, reg);
        if (!q) on.why = 'nobody in the crowd to lend';
        if (q) on.crowd.push({ q, reg, there: false, tossed: false, at: [x, y] });
      }
    }
    function toss(c) {
      const k = on.kit && on.kit.case; if (!k) return;
      c.tossed = true;
      const r = Math.random(), yen = r < 0.05 ? 500 : r < 0.6 ? 100 : r < 0.85 ? 50 : 10;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(yen === 500 ? 0.0132 : yen === 100 ? 0.0113 : yen === 50 ? 0.0105 : 0.0118, 0, 0.0018, 14), [10, 500].includes(yen) ? k.userData.coinM : k.userData.silver);
      m.geometry = new THREE.CylinderGeometry(m.geometry.parameters.radiusTop, m.geometry.parameters.radiusTop, 0.0018, 14);
      const from = W(c.q.x, c.q.y, c.q.z + 1.05).sub(on.root.position);
      const to = k.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.14, 0.078, (Math.random() - 0.5) * 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), k.rotation.y));
      m.position.copy(from); on.root.add(m);
      on.coins.push({ m, from, to, t: -Math.random() * 1.2, yen, landed: false });
    }
    function coinsStep(dt) {
      for (const c of on.coins) {
        if (c.landed) continue;
        c.t += dt; if (c.t < 0) { c.m.visible = false; continue; } c.m.visible = true;
        const k = Math.min(1, c.t / 0.7);
        c.m.position.lerpVectors(c.from, c.to, k); c.m.position.y += Math.sin(k * Math.PI) * 0.55;
        c.m.rotation.x += dt * 14; c.m.rotation.z += dt * 9;
        if (k >= 1) { c.landed = true; c.m.rotation.set(0, Math.random() * 6, 0); on.yen += c.yen; if (A.toy) A.toy('coin', 1 + Math.random() * 0.06); }
      }
    }

    // ---------------------------------------------------------------- packing up: the coins, the clip, the followers
    function pack() {
      if (!on || on.phase === 'pack' || on.phase === 'done') return;
      if (on.song) finish(true);
      for (const c of on.coins) if (!c.landed) { c.landed = true; on.yen += c.yen; }
      on.phase = 'pack'; on.t = 0;
      const b = P.book(), PU = o.purse && o.purse();
      if (on.yen && PU && PU.earn) { PU.show && PU.show({ which: 'cash' }); PU.earn(on.yen, 'busk'); }
      b.earned = (b.earned || 0) + on.yen;
      let reach = 0, add = 0;
      if (on.songs && on.of) {
        const crowd = on.crowd.filter(c => c.there).length, k = on.sung / on.of, night = o.clock().min > 18 * 60 ? 1.2 : 1;
        const tonightSets = b.clips.filter(c => !c.age).length;
        reach = Math.round((30 + 14 * on.peak + 60 * k) * night * (on.haru ? 1.3 : 1) * Math.pow(0.5, tonightSets) * Math.min(1, 0.5 + on.songs * 0.25));
        P.clip({ reach, at: minute(), got: 0, age: 0, band: on.band, pitch: on.p.id, haru: on.haru, k: +k.toFixed(2), crowd });
        add = P.tonight(minute() + 4);
        const F = o.feed && o.feed();
        if (F && on.shot) on.post = F.add({ img: on.shot, subj: 'busk', at: o.clock().min, sky: 'clear', night: o.clock().min > 17 * 60, kind: 'clip' });
        const V = o.voice && o.voice(); if (V && V.event) V.event('busk');
      }
      on.reach = reach;
      const there = on.crowd.filter(c => c.there).length;
      o.ui.head(OEI18n.t('busk.name'), OEI18n.t('busk.fans', { n: b.fans }));
      o.ui.say(on.songs ? OEI18n.t('busk.say.packed', { yen: `¥${on.yen.toLocaleString('en')}`, n: add, crowd: on.peak || there }) : '');
      o.ui.buttons([{ label: OEI18n.t('busk.btn.done'), key: 'E', primary: true, act: () => end(false) }]);
      if (b.live.invited && !b.live.told) { b.live.told = true; P.save(); if (o.toast) o.toast(`<b>${OEI18n.t('busk.invite.title')}</b><span>${OEI18n.t('busk.invite.text')}</span>`); }
      if (A.toy) A.toy('set');
    }
    function end(early) {
      if (!on) return;
      if (on.song) finish(true);
      const C = o.crowd && o.crowd();
      for (const c of on.crowd) { const g = c.reg.goal, a = Math.random() * 6.283; c.reg.goal = { x: g.x + Math.sin(a) * 18, y: g.y + Math.cos(a) * 18, face: null, pace: 0.9 }; }
      const lent = on.crowd.slice();
      setTimeout(() => { if (C) for (const c of lent) if (c.q.reg === c.reg) C.dismiss(c.q); }, 9000);
      on.root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); for (const x of [].concat(m.material)) { if (x.map && x.map.isCanvasTexture) x.map.dispose(); } } });
      o.scene.remove(on.root);
      if (ui) ui.el.hidden = true;
      o.stage.classList.remove('stage-on');
      const last = { packed: !early, yen: on.yen, songs: on.songs, reach: on.reach || 0, haru: on.haru, peak: on.peak || 0, band: on.band, pitch: on.p.id };
      Object.assign(player, { x: on.p.x, y: on.p.y, h: on.p.h, speed: 0 });
      if (player.rig) player.rig.root.visible = true; // (your own figure back where the copy played)
      const from = on.cam ? { pos: on.cam.pos.clone(), look: on.cam.look.clone() } : null;
      on = null; lastSet = last;
      o.ui.mode(false);
      if (o.ended && from) o.ended(from);
    }
    let lastSet = null;

    // ---------------------------------------------------------------- each frame
    let tickT = 0;
    function update(dt) {
      // (the followers: a new night's growth, and tonight's share of the clips as the evening goes on)
      if ((tickT -= dt) <= 0 && o.clock) {
        tickT = 5;
        const nn = P.tick(o.clock());
        if (nn > 0 && o.toast) o.toast(`<b>${OEI18n.t('busk.night.title')}</b><span>${OEI18n.t('busk.night.text', { n: nn, all: P.book().fans })}</span>`);
        P.tonight(minute());
      }
      if (!on) return;
      on.t += dt;
      if (on.waitMenu && songs) menu();
      coinsStep(dt);
      // the listeners: at their places, turned to you
      for (const c of on.crowd) if (!c.there && (c.reg.there || Math.hypot(c.q.x - c.at[0], c.q.y - c.at[1]) < 0.8)) c.there = true;
      on.peak = Math.max(on.peak || 0, on.crowd.filter(c => c.there).length);
      const S = on.song;
      let beat = on.t * 1.4, sing = 0;
      if (S && on.phase === 'play') {
        S.T += dt;
        const c = clock(); if (c != null && Math.abs(c - S.T) > 0.04) S.T = c;
        S.atMs = performance.now();
        const spb = 60 / S.sc.bpm; beat = (S.T - OEMusic.beatTime(S.sc, 0)) / spb; S.beat = beat;
        const L = S.lines; let li = -1; for (let i = 0; i < L.length; i++) if (S.T >= L[i].t0 - 0.9) li = i;
        if (li !== S.line) {
          // (a line done: if most of it was sung, one more stops to listen)
          if (S.line >= 0) { const l = L[S.line], got = l.notes.filter(n => n.got).length / Math.max(1, l.notes.length); if (got >= 0.5) gather(1); }
          S.line = li; words();
          if (li === 1 && !on.shot) on.wantShot = true; // (the clip's picture: the second line, the crowd come)
        }
        ui.lane.draw(S.T);
        ui.$('gb-time').style.transform = `scaleX(${clamp(S.T / S.end, 0, 1)})`;
        const n = on.crowd.filter(q => q.there).length; ui.$('gb-n').textContent = n; ui.$('gb-nl').textContent = OEI18n.t('busk.listening', { n });
        S.pulse = Math.max(0, S.pulse - dt * 2.5); S.strum = Math.max(0, S.strum - dt * 6);
        if (S.lead && A.ctx && S.T - S.lastHit > 0.7) S.lead.gain.setTargetAtTime(0.3, A.ctx.currentTime, 0.25); // (your voice back under the backing until you sing again)
        sing = L.some(l => S.T >= l.t0 - 0.2 && S.T <= l.t1 - 0.3) ? 1 : 0;
        if (S.T > S.end) finish(false);
      }
      // (your figure copied again when yours is swapped: the walk can begin on a stand-in while your model comes in, and a
      // copy of the stand-in has no bones to hold a guitar with)
      { const src = player.rig && player.rig.root; if (src && on.F && on.F.src !== src) { on.root.remove(on.F.holder); on.F = P.figure(src, on.root); if (on.F && o.compile) o.compile(on.F.holder); } }
      if (on.F) pose(beat, sing, S ? S.strum : 0, S ? S.T : on.t);
      if (on.kit && on.kit.amp) on.kit.amp.userData.lamp.visible = !!S;
      shotStep(dt, S);
    }
    function words() {
      const S = on.song, i = S.line, L = S.lines;
      ui.$('gb-jp').textContent = i >= 0 ? L[i].notes.map(n => n.w).join('') : '';
      const tr = i >= 0 ? OEI18n.t(`dyn.stage.song.${S.s.id}.${i}`) : '';
      ui.$('gb-tr').textContent = tr === ui.$('gb-jp').textContent ? '' : tr;
    }
    // you, playing: stood at the pitch, the instrument in your hands (or the mic before you), laid over the stood pose
    function pose(beat, sing, strum, T) {
      const F = on.F; on.posed = (on.posed || 0) + 1; // (counted: the busk is posed in the drawn frame only, and a check waits for one)
      if (!F.ok) { // (yours not in yet, a stand-in with no bones to hold it: the guitar stood against the amp till you are)
        const g = on.kit && on.band === 'guitar' && on.kit.inst, amp = on.kit && on.kit.amp, h = on.p.h;
        if (g && amp) { g.position.copy(amp.position).add(new THREE.Vector3(Math.cos(h) * 0.42, 0.5, Math.sin(h) * 0.42)); g.rotation.set(0, Math.PI - h, Math.PI / 2 - 0.22); }
        return;
      }
      P.restore(F);
      const sway = Math.sin(beat * Math.PI / 2) * (0.03 + 0.03 * sing);
      F.holder.position.set(0, 0, 0); F.holder.rotation.y = Math.PI - on.p.h; // (the figure's front, its +z, turned to the street: a map heading h faces the scene's (sin h, 0, -cos h))
      const fr = P.frame(F), B = F.B;
      P.stand(F, fr, sway * 3, 0.02);
      if (F.stance) { F.stance.bend(fr.fwd, sway); F.holder.updateWorldMatrix(true, true); } // (from the hips: perform.js dance)
      const nod = Math.pow(Math.max(0, Math.cos((beat % 1) * Math.PI * 2)), 6) * 0.05;
      P.turn(B.Head, fr.right, -nod + 0.04);
      const K = on.kit, band = on.band;
      if (!band) return; // (choosing what to play: stood, the hands as they hang)
      const chest = F.holder.position.clone().add(on.root.position).addScaledVector(fr.up, 1.28);
      const inRoot = v => v.clone().sub(on.root.position);
      if (band === 'guitar' && K && K.inst) {
        const g = K.inst; // (slung across the body: its middle before the right hip, the neck up to the left)
        const c = chest.clone().addScaledVector(fr.up, -0.33).addScaledVector(fr.right, 0.07).addScaledVector(fr.fwd, 0.1); // (its back against the belly: the body's middle 10 cm out, a little to the right)
        g.position.copy(inRoot(c));
        g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.right.clone().negate(), fr.up.clone(), fr.fwd.clone()));
        g.rotateZ(0.4);
        g.updateMatrixWorld(true);
        const chordFret = [0.44, 0.5, 0.38, 0.47][Math.floor(beat / 4) & 3];
        const neckP = g.localToWorld(new THREE.Vector3(chordFret, -0.04, -0.015)); // (the wrist under and behind the neck, the fingers over it)
        P.reach(B.LUpperArm, B.LForearm, B.LHand, neckP, fr.up.clone().negate().addScaledVector(fr.right, -0.6));
        const sp = g.localToWorld(new THREE.Vector3(-0.02, (strum - 0.5) * 0.09 + Math.sin(beat * Math.PI * 2) * 0.03, 0.06));
        P.reach(B.RUpperArm, B.RForearm, B.RHand, sp, fr.up.clone().negate().addScaledVector(fr.right, 0.7).addScaledVector(fr.fwd, -0.3));
      } else if (band === 'keys' && K && K.inst) {
        const kb = K.inst; kb.updateMatrixWorld(true);
        const pr = i => 0.012 * Math.max(0, Math.sin(beat * Math.PI * 2 + i)) + (strum > 0.5 ? 0.008 : 0);
        const lh = kb.localToWorld(new THREE.Vector3(-0.2, 1.0 - pr(0), 0.06)), rh = kb.localToWorld(new THREE.Vector3(0.12 + 0.05 * Math.sin(beat * 0.5), 1.0 - pr(1.5), 0.06)); // (the stand's +x is your right)
        P.reach(B.LUpperArm, B.LForearm, B.LHand, lh, fr.up.clone().negate().addScaledVector(fr.right, -0.8));
        P.reach(B.RUpperArm, B.RForearm, B.RHand, rh, fr.up.clone().negate().addScaledVector(fr.right, 0.8));
      } else {
        const st = K && K.inst; // (the voice alone: the right hand on the mic in its stand, the left out to the street at a line's end)
        const head = B.Head.getWorldPosition(new THREE.Vector3());
        const mic = st ? st.localToWorld(new THREE.Vector3(0, 1.48, 0.06)) : head.clone().addScaledVector(fr.fwd, 0.2);
        P.reach(B.RUpperArm, B.RForearm, B.RHand, mic.clone().addScaledVector(fr.up, -0.06), fr.up.clone().negate().addScaledVector(fr.right, 0.8));
        const open = sing ? 0.2 : 0.55;
        const lt = chest.clone().addScaledVector(fr.right, -0.35 - open * 0.2).addScaledVector(fr.up, -0.25 + open * 0.3).addScaledVector(fr.fwd, 0.25 + open * 0.15);
        P.reach(B.LUpperArm, B.LForearm, B.LHand, lt, fr.up.clone().negate().addScaledVector(fr.right, -0.8));
      }
    }
    // the shots: from where you were to the pitch; through a song one for each two bars in turn, cut on the line
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function want(S) {
      const p = on.p, tall = (o.camera.aspect || 1.6) < 1, fx = Math.sin(p.h), fy = Math.cos(p.h), rx = Math.cos(p.h), ry = -Math.sin(p.h);
      const at = (f, r, up) => W(p.x + fx * f + rx * r, p.y + fy * f + ry * r, p.z + up);
      const me = at(0, 0, 1.3), back = tall ? 1.6 : 0;
      if (!S) return { pos: at(4.4 + back, 1.2, 1.7 + back * 0.2), look: at(0, 0, 1.05) };
      const kind = S.line < 0 ? 'open' : ['front', 'back', 'low', 'wide', 'front', 'side'][S.line % 6];
      const cut = kind !== on.kind; on.kind = kind;
      const drift = (S.T - (S.lines[Math.max(0, S.line)] ? S.lines[Math.max(0, S.line)].t0 : 0)) * 0.05;
      switch (kind) {
        case 'open': return { pos: at(5.2 + back, 1.6 + drift, 1.75), look: at(0.6, 0, 1.1), cut };
        case 'back': return { pos: at(-1.4 - back * 0.4, -0.7, 1.72), look: at(4, 0.3, 1.2), cut }; // (over your shoulder to the ones who stopped, the street behind them)
        case 'low': return { pos: at(1.7 + back * 0.4, -0.75 + drift * 0.5, 0.95), look: me.clone().add(V(0, -0.2, 0)), cut };
        case 'wide': return { pos: at(7 + back, -2.5 - drift, 2.6), look: at(1.5, 0, 0.9), cut };
        case 'side': return { pos: at(1.2, 2.3 + back * 0.5, 1.45), look: me, cut };
        default: return { pos: at(2.4 + back - drift * 0.5, 0.35, 1.48), look: me, cut };
      }
    }
    function shotStep(dt, S) {
      const w = want(S && on.phase === 'play' ? S : null);
      if (!on.cam) on.cam = { pos: on.from.pos.clone(), look: on.from.look.clone() };
      const k = w.cut ? 1 : Math.min(1, dt * (on.t < 1.5 && !S ? 2 : 2.6));
      on.cam.pos.lerp(w.pos, k); on.cam.look.lerp(w.look, k);
    }
    function camera() { return on && on.cam ? { pos: on.cam.pos, look: on.cam.look, fov: (o.camera.aspect || 1.6) < 1 ? 58 : 46, near: 0.05, me: false } : null; }
    // after the frame: the clip's picture taken from it (a small JPEG of what the camera sees, while it is still in the canvas)
    function overlay(renderer) {
      if (!on || !on.wantShot) return;
      on.wantShot = false;
      try {
        const src = renderer.domElement, c = document.createElement('canvas'); c.width = 320; c.height = 400;
        const g = c.getContext('2d'), ar = src.width / src.height, tw = ar > 0.8 ? src.height * 0.8 : src.width, th = tw / 0.8;
        g.drawImage(src, (src.width - tw) / 2, (src.height - th) / 2, tw, th, 0, 0, c.width, c.height);
        on.shot = c.toDataURL('image/jpeg', 0.78);
      } catch (e) { on.shot = null; }
    }
    function key(code, down) {
      if (!on || !down) return true;
      if (on.phase === 'play') { if (code === 'Escape') finish(true); else if (['KeyE', 'Space', 'Enter', 'KeyJ', 'KeyF'].includes(code)) press(stamp); return true; }
      return false; // (the bar's own keys: pastimes.js hands them to its buttons)
    }
    function letGo() { if (on) end(true); }
    return {
      action, update, camera, overlay, key, letGo, press, choose, setup, pack, end, render,
      get on() { return !!on; }, get phase() { return on ? on.phase : null; }, get pitches() { if (!pitches && o.walkable) pitches = findPitches(); return pitches; },
      get state() { return on ? { phase: on.phase, band: on.band, songs: on.songs, crowd: on.crowd.length, there: on.crowd.filter(c => c.there).length, peak: on.peak || 0, coins: on.coins.length, yen: on.yen, haru: on.haru, shot: !!on.shot, last: on.last, listeners: on.crowd.map(c => ({ at: [+c.q.x.toFixed(1), +c.q.y.toFixed(1)], to: [+c.reg.goal.x.toFixed(1), +c.reg.goal.y.toFixed(1)], st: c.q.state, i: c.q.i })), why: on.why || '', figure: !!(on.F && on.F.ok), kit: on.kit ? Object.keys(on.kit) : [] } : null; },
      get song() { const S = on && on.song; return S ? { id: S.s.id, T: S.T, line: S.line, hits: S.hits, n: S.n, end: S.end, audio: S.src.length ? 'buffer' : S.tune ? 'tune' : null, next: P.next(S.notes, P.songNow(S, A)), ahead: P.ahead(S.notes, P.songNow(S, A)) } : null; },
      get notes() { const S = on && on.song; return S ? { now: P.songNow(S, A), t: S.notes.map(q => q.t), got: S.notes.map(q => q.got || 0), last: S.lastPress || null } : null; }, // (for tools/stage_play.js: a press made while the page is held)
      get songs() { return songs; }, get last() { return lastSet; }, get figure() { return on && on.F; }, get posed() { return on ? on.posed || 0 : 0; }, get kit() { return on && on.kit; },
    };
  }
  return { create, PITCHES, HOURS };
})();
