// A car taken on the walk, and what the street does about it (game.js carToTake, takeCar; docs/STORY.md "The walk",
// *A car of the traffic*). The car comes with its driver at the wheel (game.js prepCar: made and warmed before you ask
// for it). E, and the driver is out of the seat on their side, onto the road beside the door, turns round on the spot as
// someone does who has only now understood, and calls after you in Japanese, a few words in a bubble over their head
// with the words in the player's own language under them (and spoken, where the browser has a Japanese voice). Then
// they step back to the kerb and watch their car go. The street notices: the people near turn their heads to the car and
// some stop where they are, and the cars queued behind it sound their horns, one short toot and then another.
// Nobody is hurt, nothing is chased.
//
// Nothing here makes a model or knows the map: game.js gives the driver's rig (already in the car's seat), the door, a
// place on the pavement, and asks tick() each frame.
//
//   create({ THREE, world, W(x, y, z) -> THREE.Vector3, stage, project(x, y, z) -> { x, y } | null, crowd (actors.js),
//            cars (the traffic, actors.js), honk(gain, pitch), ground(x, y, z) -> z | null, clock() -> the world's s,
//            seen(x, y, z) -> true when the camera sees it, audible() -> 0..1 (sound on and the street heard) })
//   out(rig, C, { x, y, z, h }, { door: [x, y], away: [x, y, z] | null, n: 1..3, deep })  the driver out of car C
//   notice(c, { x, y, z, h })  the street's turn of the head and the horns behind, for car c of the traffic taken there
//   tick(dt, car: { x, y, z } | null, hide)  each frame; car: the taken car's place now (the driver watches it go)
//   clear()  the driver gone, the bubble down, nobody looking
'use strict';
window.OETaken = (function () {
  const OUT_S = 0.7;     // s from the seat to the road beside the door
  const TURN_S = 0.42;   // the turn back to the car, with a little overshoot: a start, not a pivot
  const SAY_AT = 0.75, SAY_S = 3.6; // the call after you, and how long its bubble stays
  const BACK_AT = 3.2;   // then back to the kerb, a few steps
  const GONE_S = 9, GONE_M = 40, KEEP_S = 60; // gone once the car is out of reach and they are out of sight
  const LOOK_M = 16, STOP_M = 9; // the people who turn their heads, and those near enough to stop and stare
  const HONK_M = 40;     // the cars behind in its lane that sound their horns
  const ease = t => t * t * (3 - 2 * t);
  const back = t => { const s = 1.9; t -= 1; return 1 + (s + 1) * t * t * t + s * t * t; }; // (ease out with an overshoot)
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));

  // the driver's words: Japanese said, the player's language under it (none under it in Japanese)
  function words(n) {
    const ja = OEI18n.t(`dyn.take.ja.${n}`), sub = OEI18n.lang === 'ja' ? '' : OEI18n.t(`dyn.take.sub.${n}`);
    return { ja, sub };
  }
  let voices = null;
  function speak(text, level, deep) { // (the browser's own voice, as the platform's announcements are: trains.js say)
    const ss = window.speechSynthesis;
    if (!ss || !window.SpeechSynthesisUtterance || level <= 0.05 || ss.speaking || ss.pending) return false;
    if (!voices || !voices.length) voices = ss.getVoices();
    const ja = (voices || []).filter(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('ja'));
    const v = ja.find(q => /female|kyoko|haruka|nanami|sayaka/i.test(q.name) !== !!deep) || ja[0];
    if (!v) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.rate = 1.15; u.pitch = deep ? 0.9 : 1.2; u.volume = Math.min(1, level);
    ss.speak(u);
    return true;
  }

  function create({ THREE, world, W, stage, project, crowd, cars, honk, ground, clock, seen, audible }) {
    let d = null; // the driver out of the car: { rig, t0, x, y, z, h, from, to, door, away, n, car }
    const st = { out: false, said: '', heads: 0, honks: 0, phase: '' }; // (read by a harness: tools/take_car.js, tools/walk_play.js)
    const watchers = [], toots = [];
    const eye = new THREE.Vector3(), V = new THREE.Vector3();
    // the bubble over the driver's head: the walk's call-out (walktalk.js bark), its Japanese and its subtitle
    const el = document.createElement('div');
    el.className = 'g-walk-bark g-taken-say'; el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span lang="ja"></span><small></small>';
    (stage || document.body).appendChild(el);
    let sayT = -1, bw = 200;

    function out(rig, C, car, { door, away = null, n = 1, deep = false } = {}) {
      clearDriver();
      // (from where the seat is, on the ground beside it, to the road beside the door, through the driver's door: it opens
      // as they get up, a third of a second, and is shut again once they are out, issue 288; cars.js doorFor. A model
      // with none of its own, they pass through its place in the body as before)
      if (C.doorFor) C.doorFor(OUT_S + 0.25);
      C.body.updateWorldMatrix(true, true);
      const s = C.body.localToWorld(V.copy(C.seats.driver || C.seats[Object.keys(C.seats)[0]]));
      if (rig.root.parent) rig.root.parent.remove(rig.root);
      world.add(rig.root);
      rig.root.scale.setScalar(1); rig.legRake = rig.reach = null; // (out of the seat at their own size: game.js stepOut)
      const fx = s.x, fy = -s.z, side = Math.atan2(door[0] - fx, door[1] - fy);
      d = { rig, t0: clock(), x: fx, y: fy, z: car.z, h: side, from: [fx, fy], door, away, n, deep, toCar: 0, said: false, car: { x: car.x, y: car.y, z: car.z } };
      place();
      st.out = true; st.phase = 'out'; st.said = '';
    }
    function place() {
      const g = ground(d.x, d.y, d.z + 0.6);
      if (g != null && Math.abs(g - d.z) < 1.2) d.z = g;
      d.rig.root.position.copy(W(d.x, d.y, d.z));
      d.rig.root.rotation.y = Math.PI - d.h;
    }

    function notice(c, at) {
      const t = clock(), fx = Math.sin(at.h), fy = Math.cos(at.h);
      eye.copy(W(at.x, at.y, at.z + 1.1));
      // the people near: heads turned to the car, and those nearest stop where they are a moment
      let n = 0;
      for (const p of crowd.P) {
        if (!(p.line >= 0 || p.pz) || p.state === 'reg' || Math.abs(p.z - at.z) > 3) continue;
        const r = Math.hypot(p.x - at.x, p.y - at.y);
        if (r > LOOK_M) continue;
        p.eye = eye; watchers.push({ p, until: t + 2.5 + Math.random() * 3 + (LOOK_M - r) * 0.12 });
        if (r < STOP_M) p.pause = Math.max(p.pause || 0, 1 + Math.random() * 1.8);
        n++;
      }
      st.heads = n;
      // the cars queued behind it in its lane: a toot each, the nearest first, the next a beat after
      const behind = [];
      for (const q of cars.live) {
        if (q === c || q.line < 0) continue;
        const dx = q.x - at.x, dy = q.y - at.y, along = dx * fx + dy * fy, across = -dx * fy + dy * fx;
        if (along > -2 || along < -HONK_M || Math.abs(across) > 2.6 || Math.abs(ang(q.h - at.h)) > 0.6 || Math.abs(q.z - at.z) > 3) continue;
        behind.push([-along, q]);
      }
      behind.sort((a, b) => a[0] - b[0]);
      behind.slice(0, 2).forEach(([r, q], i) => toots.push({ t: t + 0.9 + i * 1.1 + Math.random() * 0.3, gain: Math.min(1, 14 / Math.max(6, r)) * 0.9, pitch: q.bus ? 0.75 : 0.94 + Math.random() * 0.14, twice: i === 0 }));
      st.honks = Math.min(2, behind.length);
    }

    function tick(dt, car, hide) {
      const t = clock();
      if (car) eye.copy(W(car.x, car.y, car.z + 1.1)); // (they watch it go)
      for (let i = watchers.length - 1; i >= 0; i--) if (t > watchers[i].until || !car) { if (watchers[i].p.eye === eye) watchers[i].p.eye = null; watchers.splice(i, 1); }
      for (let i = toots.length - 1; i >= 0; i--) {
        const o = toots[i];
        if (t < o.t) continue;
        if (honk) honk(o.gain, o.pitch);
        if (o.twice) { o.twice = false; o.t = t + 0.28; continue; } // (a short double toot, as a driver who wants you to move gives)
        toots.splice(i, 1);
      }
      if (!d) { if (sayT >= 0) bubble(dt, hide); return; }
      const a = t - d.t0;
      if (car) d.car = { x: car.x, y: car.y, z: car.z };
      let speed = 0, mode = 'ground';
      if (a < OUT_S) { // out of the seat to the road beside the door
        const k = ease(a / OUT_S), px = d.x, py = d.y;
        d.x = d.from[0] + (d.door[0] - d.from[0]) * k; d.y = d.from[1] + (d.door[1] - d.from[1]) * k;
        speed = dt > 0 ? Math.hypot(d.x - px, d.y - py) / dt : 0;
      } else if (a < OUT_S + TURN_S) { // the start: round on the spot to the car
        if (d.h0 == null) d.h0 = d.h;
        d.toCar = Math.atan2(d.car.x - d.x, d.car.y - d.y);
        d.h = d.h0 + ang(d.toCar - d.h0) * back(Math.min(1, (a - OUT_S) / TURN_S));
        st.phase = 'turn';
      } else if (a > BACK_AT && d.away && Math.hypot(d.away[0] - d.x, d.away[1] - d.y) > 0.1) { // back to the kerb
        const dx = d.away[0] - d.x, dy = d.away[1] - d.y, r = Math.hypot(dx, dy), s = Math.min(r, 1.4 * dt);
        d.x += dx / r * s; d.y += dy / r * s; speed = dt > 0 ? s / dt : 0;
        const h = Math.atan2(dx, dy); d.h += ang(h - d.h) * Math.min(1, dt * 7);
        st.phase = 'back';
      } else { // standing, turned to the car as it goes
        const h = Math.atan2(d.car.x - d.x, d.car.y - d.y); d.h += ang(h - d.h) * Math.min(1, dt * 3);
        st.phase = a > BACK_AT ? 'watch' : st.phase;
      }
      if (a >= SAY_AT && !d.said) {
        d.said = true;
        const w = words(d.n);
        el.querySelector('span').textContent = w.ja; const sm = el.querySelector('small'); sm.textContent = w.sub; sm.hidden = !w.sub;
        sayT = SAY_S; st.said = w.ja;
        el.style.opacity = '0'; bw = el.offsetWidth || 200; // (its width, read once as its words are set)
        if (d.rig.wave) d.rig.wave(t); // (an arm up after you: hey!)
        speak(w.ja, audible ? audible() : 1, d.deep);
      }
      d.rig.lookTarget = a > OUT_S * 0.6 ? V.copy(W(d.car.x, d.car.y, d.car.z + 1.1)) : null;
      place();
      d.rig.animate(dt, speed, mode, t);
      bubble(dt, hide);
      // gone once the car is out of reach and nobody sees them, or a minute on
      const far = Math.hypot(d.car.x - d.x, d.car.y - d.y);
      if ((a > GONE_S && far > GONE_M && !seen(d.x, d.y, d.z + 1)) || a > KEEP_S) clearDriver();
    }
    function bubble(dt, hide) {
      if (sayT < 0) return;
      sayT -= dt;
      const at = d ? project(d.x, d.y, d.z + 2.05) : null;
      const on = sayT > 0 && !!at && !hide;
      if (at) { // (kept inside the screen, its pointer still over the head: by the edge of a phone's screen the driver's words ran off it)
        const half = bw / 2, x = window.OEEdges ? OEEdges.clampX(stage, at.x, half, at.y - el.offsetHeight, at.y) : Math.max(half + 8, Math.min((stage ? stage.clientWidth : innerWidth) - half - 8, at.x)); // (and clear of the keys at the screen's edge: edges.js)
        el.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translateY(-100%)`;
        el.style.setProperty('--ax', `${Math.max(-half + 12, Math.min(half - 12, at.x - x)).toFixed(1)}px`);
      }
      el.style.opacity = on ? '1' : '0';
      if (sayT <= 0) sayT = -1;
    }
    function clearDriver() {
      if (!d) return;
      if (d.rig.root.parent) d.rig.root.parent.remove(d.rig.root);
      d = null; st.out = false; st.phase = 'gone';
      el.style.opacity = '0'; sayT = -1;
    }
    function clear() {
      clearDriver();
      for (const w of watchers) if (w.p.eye === eye) w.p.eye = null;
      watchers.length = 0; toots.length = 0;
    }
    return { out, notice, tick, clear, state: st, get driver() { return d; } };
  }
  return { create };
})();
