// Small things that happen on the street, on the walk (docs/LOCALS.md, "Small things that happen"). Not a list of
// errands: a city's evening has moments that arise from who is out, the hour, the weather and the place, and that let
// you in if you want. Here five, each rare enough to be found and never announced:
//
//  - drop:  someone walking past drops a train pass (or, on a cold wet night, a glove) and walks on; a few metres later
//           they stop and pat their pockets. Picked up (E) and given back (E beside them), they thank you.
//  - way:   a visitor with a map on their phone comes up and asks for Hachiko. Point the way, or say you don't know, or
//           say it is close; pointed, they go.
//  - crowd: Haru (locals.js) plays and a few of the crowd stop and gather in front of him for a song or two.
//  - share: the rain comes on, and someone with an umbrella offers to share it as far as the station.
//  - wake:  before the last train, the salaryman dozing on his feet by the station (regulars.js `last`): wake him (E)
//           and he runs for the 00:33 instead of missing it.
//
// One at a time, the next not for a few minutes after; seeded by what is true now: the hour (`from`-`to`), the sky, where
// you are (near the square, far from the dog), who is out (Haru playing, the salaryman there). What you do is told to the
// regulars near enough to see it (locals.js saw): a kindness is remembered, and comes back in their greeting.
//
// Its people are the story's own figures (game.js storyFigure), made only once their character has come and where the
// camera is not looking; its gathering is the crowd's own walkers, lent as regulars.js lends them (crowd.enlist).
//
//   create({ THREE, world, W, stage, clock, rain, here, figure, ready, load, route, see, sees, walkable(x, y) -> z | null,
//            say(who, f, lines, done), ask(who, f, lines, choices, done), busy(), locals, regulars, crowd })
//     -> { tick(dt, hide), near(me) -> { text, act } | null, state(), force(kind), end() }
'use strict';
window.OEHappen = (function () {
  const HACHIKO = [374.8, -1046.5], STATION = [404.0, -1031.0]; // (the dog; the Hachiko exit's gates)
  const T = (k, v) => OEI18n.t(`dyn.happen.${k}`, v);
  const hm = s => { const m = /^(\d+):(\d+)$/.exec(s); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const night = m => (m < 240 ? m + 1440 : m);
  const inHours = (min, a, b) => { const t = night(min); return t >= night(hm(a)) && t <= night(hm(b)); };
  const GAP = [240, 480], FIRST = 120; // (s between them; and none for the first two minutes out: found, not a stream)

  function create(ctx) {
    const THREE = ctx.THREE;
    let cur = null, wait = FIRST, check = 0, t = 0, busy = false, wetWas = null, wetAt = -1e9, done = {};
    const layer = document.createElement('div'); layer.className = 'g-walk-marks g-happen'; layer.setAttribute('aria-hidden', 'true'); ctx.stage.appendChild(layer);
    const bubble = document.createElement('div'); bubble.className = 'g-walk-bark'; bubble.style.opacity = '0'; layer.appendChild(bubble);
    let bt = 0, bAt = null, bo = '';
    let lastBark = '';
    function bark(at, text, secs = 3.8) { bubble.textContent = text; bt = secs; bAt = at; bo = ''; lastBark = text; }
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const pick = a => a[Math.floor(Math.random() * a.length)];
    // a place on the pavement `r` metres from (x, y) where the camera is not looking, or null
    // out of sight: outside the frame, or behind something solid (a wall, a pillar, a kiosk). The frame alone left nowhere
    // to come from on an open corner of the square, where every pavement round you is in the frame (ride2, phone, 4 Dec 2026)
    const hidden = (X, Y, z) => !ctx.sees(X, Y, z + 1.2) || (!!ctx.seen && !ctx.seen(X, Y, z + 1.2));
    function unseenAt(x, y, r, away = null) {
      const o = away != null ? away : Math.random() * 6.283; // (every way round in turn from there, the nearest to `away` first)
      for (let k = 0; k < 24; k++) {
        const a = o + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2618, X = x + Math.sin(a) * r, Y = y + Math.cos(a) * r, z = ctx.walkable(X, Y);
        if (z != null && hidden(X, Y, z)) return [X, Y, z];
      }
      return null;
    }
    // where a lent walker comes from to stand at (x, y): a lent walker walks straight (actors.js regStep), so a point out of
    // sight from which the whole line to (x, y) is pavement on its level, out along `away` first and then either side of
    // it. Taken anywhere out of sight, they set off from behind the station's pillars and never came (ride2, 4 Dec 2026)
    function lineTo(x, y, away) {
      const z0 = ctx.walkable(x, y); if (z0 == null) return null;
      for (const r of [11, 14, 9, 17, 7]) for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
        const a = away + da, X = x + Math.sin(a) * r, Y = y + Math.cos(a) * r, z = ctx.walkable(X, Y);
        if (z == null || Math.abs(z - z0) > 0.6 || !hidden(X, Y, z)) continue;
        let clear = true;
        for (let s = 0.8; s < r && clear; s += 0.8) { const zz = ctx.walkable(x + Math.sin(a) * s, y + Math.cos(a) * s); if (zz == null || Math.abs(zz - z0) > 0.6) clear = false; }
        if (clear) return [X, Y, z];
      }
      return null;
    }
    // someone of the moment, made once their character has come (null until then: asked for meanwhile)
    function person(c, at, look) {
      if (ctx.ready && !ctx.ready(c)) { if (ctx.load) ctx.load(c); return null; }
      const name = T(`who.${cur.kind}`);
      const f = ctx.figure({ character: c, name, alive: true, look: look || {} }, [at[0], at[1]]);
      if (f) f.who = { name, role: T(`role.${cur.kind}`), alive: true, color: '#c8d3e0', voice: { pitch: cur.pitch || 200 } };
      return f;
    }
    function walk(f, to, pace = 1.15) { f.pace = pace; f.goal = [to[0], to[1]]; f.prog = null; const pts = ctx.route ? ctx.route(f.x, f.y, f.z, to[0], to[1]) : null; f.way = pts && pts.length > 1 ? pts.slice(1).map(q => [q[0], q[1]]) : [[to[0], to[1]]]; const q = f.way.shift(); f.walkTo(q[0], q[1], pace); }
    function step(f, dt) {
      if (!f) return;
      if (!f.to && f.way && f.way.length) { const q = f.way.shift(); f.walkTo(q[0], q[1], f.pace || 1.15); }
      f.animate(dt);
      // (held: walking and not 0.3 m further on for this long, someone in the way, you among them; read by each moment, so that
      // nobody stands pressing on a back for ever: the pass's owner stopped behind you and never noticed, ride2 4 Dec 2026)
      // (measured as getting nearer where they are going, not as moving: pushed round someone's shoulder they shuffle in place)
      const goal = f.goal || f.to, dg = goal ? Math.hypot(goal[0] - f.x, goal[1] - f.y) : 0, going = !!(f.to || (f.way && f.way.length));
      if (!going || !f.prog) f.prog = { d: dg, t: 0 }; else if (dg < f.prog.d - 0.3) f.prog = { d: dg, t: 0 }; else f.prog.t += dt;
      f.stuck = going ? f.prog.t : 0;
    }
    // (up to you by the walk's ways, the way asked again as you move: never through a wall)
    function toMe(f, me, pace) { if (!f.toMeAt || dist(f.toMeAt, [me.x, me.y]) > 2.5) { f.toMeAt = [me.x, me.y]; walk(f, [me.x, me.y], pace); } }
    const arrived = f => f && !f.to && !(f.way && f.way.length);
    function finish(after = true) {
      if (!cur) return;
      log.push(`${cur.kind} ended at ${cur.ph || 'start'} after ${(cur.t || 0).toFixed(1)} s, ${t.toFixed(1)}`); if (log.length > 8) log.shift();
      if (cur.f) { cur.f.remove(); cur.f = null; }
      if (cur.item) { ctx.world.remove(cur.item); cur.item.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); cur.item = null; } // (a card's faces are six materials, each disposed)
      if (cur.lent) for (const p of cur.lent) ctx.crowd.dismiss(p);
      done[cur.kind] = (done[cur.kind] || 0) + 1; cur = null; busy = false;
      if (after) wait = GAP[0] + Math.random() * (GAP[1] - GAP[0]);
    }
    // a kindness seen: the regulars near enough to see it remember it (locals.js saw)
    const kind = at => { if (ctx.locals && ctx.locals.saw) ctx.locals.saw('kind', at[0], at[1]); };

    // ---- the moments: when each may begin, how it begins, and how it goes
    const KINDS = {
      drop: {
        when: (me, min, wet) => me.mode === 'foot' && inHours(min, '16:00', '23:30') && !(done.drop >= 2),
        begin(me, min, wet) {
          // (from out of sight behind you to somewhere past you, on the pavement both ends: a few tried)
          // (every way round you in turn, from a random start: not left to chance, which missed now and then on a phone)
          let a0 = null, a1 = null;
          const o0 = Math.random() * 6.283;
          for (let k = 0; k < 24 && !a1; k++) for (const r0 of [12, 15, 10, 18, 8]) {
            if (a1) break;
            const a = o0 + k * 0.2618, X0 = me.x + Math.sin(a) * r0, Y0 = me.y + Math.cos(a) * r0, z0 = ctx.walkable(X0, Y0);
            if (z0 == null || !hidden(X0, Y0, z0)) continue;
            const away = a + Math.PI;
            for (let j = 0; j < 19 && !a1; j++) for (const r1 of [16, 20, 13, 24, 10]) { const b = away + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.17, X = me.x + Math.sin(b) * r1, Y = me.y + Math.cos(b) * r1, z = ctx.walkable(X, Y); if (z != null) { a0 = [X0, Y0, z0]; a1 = [X, Y, z]; break; } }
          }
          if (!a0 || !a1) { whyNot = !a0 ? 'nowhere out of sight to come from' : 'no pavement past you to go to'; return false; }
          cur.thing = wet && min > 18 * 60 ? 'glove' : 'pass'; cur.c = cur.thing === 'glove' ? 'R_Female_Adult_04' : 'R_Business_Male_03'; cur.pitch = cur.thing === 'glove' ? 230 : 165;
          cur.from = a0; cur.to = a1; cur.ph = 'make'; return true;
        },
        tick(dt, me) {
          if (cur.ph === 'make') { cur.f = person(cur.c, cur.from, cur.thing === 'glove' && ctx.rain() ? { acc: ['umbrella_open'] } : {}); if (cur.f) { walk(cur.f, cur.to); cur.ph = 'walk'; cur.best = 1e9; } else if ((cur.t += dt) > 60) finish(false); return; }
          step(cur.f, dt);
          const f = cur.f, d = dist([f.x, f.y], [me.x, me.y]);
          if (cur.ph === 'walk') { // (dropped as they pass nearest you, at their heel)
            if (d < cur.best && f.stuck < 5) cur.best = d; else if (cur.best < 7 || f.stuck >= 5) { cur.itemAt = [f.x - Math.sin(f.yaw || 0) * 0.4, f.y - Math.cos(f.yaw || 0) * 0.4]; cur.item = item(cur.thing, cur.itemAt[0], cur.itemAt[1], f.z); cur.ph = 'dropped'; }
            if (arrived(f)) finish(false);
          // (dropped: a few metres on they notice, stop and pat their pockets)
          } else if (cur.ph === 'dropped' && (arrived(f) || f.stuck > 4 || (cur.itemAt && dist([f.x, f.y], cur.itemAt) > 5.5))) { cur.ph = 'search'; cur.st = t; f.to = null; f.way = null; f.face(f.x - 1, f.y); if (f.rig && f.rig.setLook) f.rig.setLook({ clip: 'LookAround' }); bark([f.x, f.y, f.z + 2.2], T(`drop.search.${cur.thing}`)); }
          else if (cur.ph === 'search' && t - cur.st > 50 && !cur.held) { if (f.rig && f.rig.setLook) f.rig.setLook({ clip: null }); walk(f, unseenAt(f.x, f.y, 25) || [f.x + 20, f.y]); cur.ph = 'gone'; }
          else if (cur.ph === 'gone' && (arrived(f) || !ctx.sees(f.x, f.y, f.z + 1))) finish();
          if (d > 90) finish();
        },
        near(me) {
          if (cur.item && !cur.held && dist(cur.itemAt, [me.x, me.y]) < 1.4) return { text: T(`drop.pick.${cur.thing}`), act: () => { cur.held = true; cur.item.visible = false; if (cur.ph === 'dropped' || cur.ph === 'walk') { cur.ph = 'dropped'; } } };
          if (cur.held && cur.f && (cur.ph === 'search' || cur.ph === 'dropped') && dist([cur.f.x, cur.f.y], [me.x, me.y]) < 2.6) return { text: T(`drop.give.${cur.thing}`), act: () => {
            busy = true; const f = cur.f; f.to = null; f.way = null; f.face(me.x, me.y); if (f.rig && f.rig.setLook) f.rig.setLook({ clip: null });
            ctx.say(f.who, f, [T(`drop.thanks.${cur.thing}.1`), T(`drop.thanks.${cur.thing}.2`)], () => { busy = false; kind([f.x, f.y]); cur.kindly = true; walk(f, unseenAt(f.x, f.y, 25) || [f.x + 20, f.y]); cur.ph = 'gone'; });
          } };
          return null;
        },
      },
      way: {
        when: (me, min) => me.mode === 'foot' && inHours(min, '16:00', '22:30') && dist([me.x, me.y], HACHIKO) > 45 && dist([me.x, me.y], HACHIKO) < 220 && !(done.way >= 1),
        begin(me) { const a = unseenAt(me.x, me.y, 12); if (!a) return false; cur.from = a; cur.c = 'R_Female_Adult_01_f013_khaki'; cur.pitch = 240; cur.ph = 'make'; return true; },
        tick(dt, me) {
          if (cur.ph === 'make') { cur.f = person(cur.c, cur.from, { clip: 'Phone' }); if (cur.f) { cur.ph = 'come'; } else if ((cur.t += dt) > 60) finish(false); return; }
          const f = cur.f; step(f, dt);
          const d = dist([f.x, f.y], [me.x, me.y]);
          if (cur.ph === 'come') { toMe(f, me, 1.2); if (d < 1.9) { f.to = null; f.way = null; f.face(me.x, me.y); cur.ph = 'ask'; cur.st = t; bark([f.x, f.y, f.z + 2.2], T('way.bark')); } if (t - (cur.t0 || (cur.t0 = t)) > 60) { cur.ph = 'off'; walk(f, unseenAt(f.x, f.y, 25) || [f.x + 20, f.y]); } }
          else if (cur.ph === 'ask' && (d > 9 || t - cur.st > 45)) { bark([f.x, f.y, f.z + 2.2], T('way.left')); cur.ph = 'off'; walk(f, unseenAt(f.x, f.y, 25) || [f.x + 20, f.y]); }
          else if (cur.ph === 'going' && arrived(f)) { cur.ph = 'there'; f.face(HACHIKO[0], HACHIKO[1]); if (f.rig && f.rig.setLook) f.rig.setLook({ clip: 'Photo' }); cur.st = t; }
          else if (cur.ph === 'there' && t - cur.st > 40 && !ctx.sees(f.x, f.y, f.z + 1)) finish();
          else if (cur.ph === 'off' && (arrived(f) || !ctx.sees(f.x, f.y, f.z + 1))) finish();
          if (d > 120) finish();
        },
        near(me) {
          const f = cur.f;
          if (!f || cur.ph !== 'ask' || dist([f.x, f.y], [me.x, me.y]) > 3.2) return null;
          return { text: T('way.talk'), act: () => {
            busy = true; f.face(me.x, me.y);
            const ch = ['right', 'close', 'dunno'].map(k => ({ k, text: T(`way.c.${k}`) }));
            ctx.ask(f.who, f, [T('way.ask.1'), T('way.ask.2')], ch, c => {
              const k = c ? c.k : 'dunno';
              ctx.say(f.who, f, [T(`way.r.${k}`)], () => {
                busy = false;
                if (k === 'dunno') { cur.ph = 'off'; walk(f, unseenAt(f.x, f.y, 25) || [f.x + 20, f.y]); return; }
                kind([f.x, f.y]); if (f.rig && f.rig.setLook) f.rig.setLook({ clip: null });
                walk(f, [HACHIKO[0] + 3.5, HACHIKO[1] + 2.5]); cur.ph = 'going';
              });
            });
          } };
        },
      },
      crowd: {
        when: (me, min, wet) => { const h = ctx.locals && ctx.locals.state().find(q => q.id === 'haru'); return me.mode === 'foot' && !wet && h && h.out && !h.walking && inHours(min, '17:30', '23:20') && Math.hypot(h.x - me.x, h.y - me.y) < 45 && ctx.crowd && ctx.crowd.enlist && !(done.crowd >= 2); },
        begin(me) {
          const h = ctx.locals.state().find(q => q.id === 'haru'), pl = ctx.locals.plan('haru', ctx.clock(), false), face = pl && pl.face ? Math.atan2(pl.face[0] - h.x, pl.face[1] - h.y) : 0;
          cur.at = [h.x, h.y, h.z]; cur.lent = []; cur.goals = [];
          const n = 3 + Math.floor(Math.random() * 3);
          for (let i = 0; i < n; i++) { // (an arc in front of him, a little apart, turned to him)
            const a = face + (i - (n - 1) / 2) * 0.42, r = 2.7 + (i % 2) * 0.6, x = h.x + Math.sin(a) * r, y = h.y + Math.cos(a) * r;
            if (ctx.walkable(x, y) == null) continue;
            const o = { goal: { x, y, face: Math.atan2(h.x - x, h.y - y), pace: 0.8 }, there: false };
            const from = lineTo(x, y, Math.atan2(x - h.x, y - h.y)); if (!from) continue; // (walked to their place straight, as a lent walker walks: from out of sight along a clear line)
            const p = ctx.crowd.enlist(() => true, from[0], from[1], from[2], 0, o);
            if (p) { cur.lent.push(p); cur.goals.push(o); }
          }
          if (!cur.lent.length) return false;
          cur.st = t; cur.ph = 'gather'; return true;
        },
        tick(dt, me) {
          // (gathered: most of them within a step of their places; one held behind another's back is still listening)
          const there = cur.goals.filter((o, i) => cur.lent[i] && cur.lent[i].reg === o && (o.there || Math.hypot(cur.lent[i].x - o.goal.x, cur.lent[i].y - o.goal.y) < 1.0)).length;
          // (gathered when most are at their places; or, the song's start not waited for past a minute and a half, when any one is)
          if (cur.ph === 'gather' && (there >= Math.max(2, Math.ceil(cur.lent.length * 0.6)) || (there >= 1 && t - cur.st > 90))) { cur.ph = 'listen'; cur.st = t; if (ctx.locals.say) ctx.locals.say('haru', 'crowd'); }
          if ((cur.ph === 'listen' && t - cur.st > 150) || (cur.ph === 'gather' && t - cur.st > 180)) { // (the song done: they drift off the way they came, and go back to the crowd out of sight)
            for (const o of cur.goals) { const a = Math.random() * 6.283; o.goal = { x: o.goal.x + Math.sin(a) * 18, y: o.goal.y + Math.cos(a) * 18, face: null, pace: 0.9 }; }
            cur.ph = 'leave'; cur.st = t;
          }
          if (cur.ph === 'leave') { for (let i = cur.lent.length - 1; i >= 0; i--) { const p = cur.lent[i]; if (p.reg !== cur.goals[i] || (t - cur.st > 8 && !ctx.crowd.seen(p.x, p.y, p.z)) || t - cur.st > 60) { if (p.reg === cur.goals[i]) ctx.crowd.dismiss(p); cur.lent.splice(i, 1); cur.goals.splice(i, 1); } } if (!cur.lent.length) finish(); }
        },
        near: () => null,
      },
      share: {
        when: (me, min, wet) => me.mode === 'foot' && wet && t - wetAt < 90 && inHours(min, '16:00', '23:59') && !(done.share >= 1) && dist([me.x, me.y], STATION) < 160,
        begin(me) { const a = unseenAt(me.x, me.y, 11); if (!a) return false; cur.from = a; cur.c = 'R_Business_Female_02'; cur.pitch = 215; cur.ph = 'make'; return true; },
        tick(dt, me) {
          if (cur.ph === 'make') { cur.f = person(cur.c, cur.from, { acc: ['umbrella_open'] }); if (cur.f) cur.ph = 'come'; else if ((cur.t += dt) > 60) finish(false); return; }
          const f = cur.f; step(f, dt);
          const d = dist([f.x, f.y], [me.x, me.y]);
          if (cur.ph === 'come') { toMe(f, me, 1.3); if (d < 1.7) { f.to = null; f.way = null; f.face(me.x, me.y); cur.ph = 'offer'; cur.st = t; bark([f.x, f.y, f.z + 2.4], T('share.bark')); } if (t - (cur.t0 || (cur.t0 = t)) > 50) { cur.ph = 'off'; walk(f, STATION); } }
          else if (cur.ph === 'offer' && (d > 8 || t - cur.st > 30)) { bark([f.x, f.y, f.z + 2.4], T('share.left')); cur.ph = 'off'; walk(f, STATION); }
          else if (cur.ph === 'with') { if (arrived(f)) { bark([f.x, f.y, f.z + 2.4], T('share.there')); cur.ph = 'off'; cur.st = t; } }
          else if (cur.ph === 'off' && (arrived(f) || t - (cur.st || t) > 40) && !ctx.sees(f.x, f.y, f.z + 1)) finish();
          if (d > 120) finish();
        },
        near(me) {
          const f = cur.f;
          if (!f || cur.ph !== 'offer' || dist([f.x, f.y], [me.x, me.y]) > 3.2) return null;
          return { text: T('share.talk'), act: () => { busy = true; f.face(me.x, me.y); ctx.say(f.who, f, [T('share.r.1'), T('share.r.2')], () => { busy = false; kind([f.x, f.y]); cur.ph = 'with'; walk(f, STATION, 0.9); }); } };
        },
      },
      wake: {
        when: (me, min) => me.mode === 'foot' && inHours(min, '23:50', '00:27') && !(done.wake >= 1) && ctx.regulars && ctx.regulars.live().some(q => q.id === 'last' && q.there && Math.hypot(q.x - me.x, q.y - me.y) < 30),
        begin() { cur.ph = 'doze'; return true; },
        tick(dt, me) { const q = ctx.regulars.live().find(o => o.id === 'last'); if (!q || cur.ph === 'woken' && t - cur.st > 6) finish(); if (q) cur.q = q; if (cur.ph === 'doze' && !inHours(ctx.clock(), '23:50', '00:27')) finish(); },
        near(me) {
          const q = cur.q;
          if (!q || cur.ph !== 'doze' || Math.hypot(q.x - me.x, q.y - me.y) > 2.4) return null;
          return { text: T('wake.talk'), act: () => { cur.ph = 'woken'; cur.st = t; bark([q.x, q.y, 2.1], T('wake.bark'), 4.5); ctx.regulars.send('last', STATION, 1.7); kind([q.x, q.y]); } };
        },
      },
    };
    // a thing dropped: a train pass (an IC card, 86 by 54 mm) or a knitted glove, on the ground
    function item(kindOf, x, y, z) {
      const g = new THREE.Group(), M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
      if (kindOf === 'pass') {
        const card = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.0012, 0.054), [M('#e9ecef'), M('#e9ecef'), M('#3fa36b', 0.4), M('#f1f3f5', 0.5), M('#e9ecef'), M('#e9ecef')]);
        card.position.y = 0.002; card.rotation.y = Math.random() * 3; g.add(card);
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.002, 0.062), M('#1d2a3a', 0.7)); sleeve.position.set(0.01, 0.0008, 0.004); sleeve.rotation.y = card.rotation.y + 0.08; g.add(sleeve);
      } else {
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), M('#7b2a2a', 0.95)); palm.scale.set(1, 0.28, 1.6); palm.position.y = 0.017; g.add(palm);
        const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M('#7b2a2a', 0.95)); thumb.scale.set(1, 0.6, 1.8); thumb.position.set(0.055, 0.013, -0.02); thumb.rotation.y = 0.6; g.add(thumb);
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), M('#5e1f1f', 0.95)); cuff.rotation.x = Math.PI / 2; cuff.scale.set(1, 1, 0.45); cuff.position.set(0, 0.017, 0.1); g.add(cuff);
        g.rotation.y = Math.random() * 6.28;
      }
      const zz = ctx.walkable(x, y); g.position.copy(ctx.W(x, y, zz != null ? zz : z)); g.userData = { x, y };
      ctx.world.add(g); return g;
    }

    function tick(dt, hide) {
      t += dt;
      const me = ctx.here(), min = ctx.clock(), wet = !!ctx.rain();
      if (wetWas === false && wet) wetAt = t; wetWas = wet;
      if (cur) {
        if (!busy) KINDS[cur.kind].tick(dt, me); else if (cur.f) cur.f.animate(dt);
        // (anyone on their way out held a long while: the moment is over, taken away where nobody sees)
        if (cur && !busy && cur.f && /^(gone|off|going|with)$/.test(cur.ph) && cur.f.stuck > 25 && (!ctx.sees(cur.f.x, cur.f.y, cur.f.z + 1) || cur.f.stuck > 60)) finish();
      }
      // (one asked for that could not begin yet, nowhere out of sight to come from with the view as it was: asked again as
      // the view moves, for twenty seconds; a camera still coming to you after a jump framed the whole corner, ride2 4 Dec)
      else if (want && t < want.until) { if (t >= want.next) { want.next = t + 0.5; if (start(want.k)) want = null; } }
      else if ((wait -= dt) <= 0 && (check -= dt) <= 0 && !ctx.busy() && !window.__happenOff) { // (__happenOff: a harness that plays other beats holds them off, tools/walk_play.js)
        check = 2;
        const can = Object.keys(KINDS).filter(k => KINDS[k].when(me, min, wet));
        if (can.length && Math.random() < 0.06) { const k = can.includes('share') ? 'share' : can.includes('wake') ? 'wake' : pick(can); start(k); }
      }
      // the bubble over whoever said it
      if (bt > 0) { bt -= dt; const p = bAt && !hide ? ctx.see(bAt[0], bAt[1], bAt[2], { pad: 40, key: 'happen' }) : null; const o = !p || p.why || bt <= 0 ? '0' : bt < 0.6 ? (bt / 0.6).toFixed(2) : '1'; if (o !== bo) { bo = o; bubble.style.opacity = o; } if (p && !p.why) { const x = window.OEEdges ? OEEdges.clampX(ctx.stage, p.x, bubble.offsetWidth / 2, p.y - bubble.offsetHeight, p.y) : p.x; bubble.style.transform = `translate3d(${x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`; } }
      else if (bo !== '0') { bo = '0'; bubble.style.opacity = '0'; }
    }
    let whyNot = '', want = null;
    const log = []; // (how the last few ended, for a check that missed one)
    function start(k) { whyNot = ''; cur = { kind: k, t: 0 }; if (!KINDS[k].begin(ctx.here(), ctx.clock(), !!ctx.rain())) { cur = null; return false; } return true; }
    function near(me) { if (!cur || busy || me.mode !== 'foot') return null; return KINDS[cur.kind].near(me) || null; }
    return {
      tick, near,
      force: k => { if (cur) finish(false); wait = 0; want = null; if (start(k)) return true; want = { k, until: t + 20, next: t }; return 'pending'; }, // (for the checks: one now, or as soon as it can begin)
      whyNot: () => whyNot,
      log: () => log.slice(),
      when: k => KINDS[k].when(ctx.here(), ctx.clock(), !!ctx.rain()),
      end: () => { finish(false); wait = FIRST; },
      state: () => (cur ? { kind: cur.kind, ph: cur.ph, held: !!cur.held, thing: cur.thing || '', x: cur.f ? cur.f.x : cur.q ? cur.q.x : null, y: cur.f ? cur.f.y : cur.q ? cur.q.y : null, item: cur.itemAt || null, lent: cur.lent ? cur.lent.length : 0, bark: bt > 0 ? bubble.textContent : '', said: lastBark } : { kind: null, said: lastBark, wait, done: Object.assign({}, done), bark: bt > 0 ? bubble.textContent : '' }),
      get busy() { return busy; },
    };
  }
  return { create };
})();
