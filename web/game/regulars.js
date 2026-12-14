// The street's own people (issue 168; docs/STORY.md "The street's own people"). The crowd is a flow: it has no one in
// it. A place is remembered for the two or three people you came to recognise, so a handful of the crowd are given a
// routine that the clock carries and that says who they are without a word: the man who waits at Hachiko every
// evening, the patrol on its round, the girl who leaves when the shutters come down, the one who misses the last train.
//
// What it costs, from first principles:
//  - A routine is data, not simulation: a few rows of clock time and place per person (game.json `regulars`, from
//    cities/<city>/city.json game.regulars). Where someone is at any minute is a function of the clock alone (plan):
//    standing at a row's place, or on the straight way to the next row's place so as to be there at its time.
//  - Out of reach they cost nothing: no body, no step. Four times a second each routine's place is worked out (a
//    dozen subtractions each) and nothing else. When you come within IN metres of where one is at that minute, a
//    walker the crowd already has, of the body and the clothes that person wears, is lent to the routine
//    (crowd.enlist) and put there, where the camera is not looking; beyond OUT metres, or when the routine goes
//    indoors, it is given back. No model, no texture and no draw is added: the lent walker is drawn in the slot it
//    always had. At most `cap` are lent at once (6), the nearest first; that two or three are in sight at once is the routines'
//    own doing, by where and when they are written, not the cap's (nobody comes into being within 30 m of the camera,
//    so one squeezed out by a cap as you come near could never be met).
//  - While lent they walk straight to where the clock says they should be and stand there (actors.js regStep): one
//    comparison a frame each.
// Things to find (never announced): a row can hold only in the rain or only when it is dry (`if`), a row's minute can
// differ each night (`vary`: minutes, drawn from the date), two routines can be written to meet, and a person can turn
// to whoever has stood by them a while, once a night (`notice`).
//
//   create({ data, crowd, clock: () => minutes of the day, day: () => a number of the date, rain: () => bool,
//            here: () => ({ x, y, z, mode }), ground: (x, y, z) => z })
//     -> { tick(dt), plan(id, min, rain), live() -> [{ id, x, y }], people }
window.OERegulars = (function () {
  const IN = 110, OUT = 150, WALK = 1.15; // (m; m/s: the pace a routine's legs are timed at)
  const hm = s => { const m = /^(\d+):(\d+)$/.exec(s); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  // a number from the date and a name, the same all night: 0..n-1
  function draw(day, name, n) { let h = (day * 2654435761) >>> 0; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619) >>> 0; h = (h ^ (h >>> 15)) >>> 0; return n > 0 ? h % n : 0; }
  function create({ data, crowd, clock, day, rain, here, ground, redress = null, foot = null }) {
    const cap = data.cap || 3;
    // the evening runs past midnight: a row's minute before `turn` (04:00) belongs to the night before
    const TURN = 240, night = m => (m < TURN ? m + 1440 : m);
    const people = (data.people || []).map(r => ({ id: r.id, who: r.who || '', first: r.first || 0, clip: (r.wear && r.wear.clip) || null, want: r.wear || {}, notice: r.notice || null, with: r.with || null, every: r.every || 0, until: r.until ? night(hm(r.until)) : 0, rows: r.rows.map(q => ({ t: night(hm(q.t)), vary: q.vary || 0, seed: q.seed || null, at: q.at || null, face: q.face || null, off: !!q.off, if: q.if || null, pace: q.pace || 0 })), p: null, goal: { x: 0, y: 0, face: null, pace: 0.9 }, noticed: -1, near: 0, look: 0 }));
    // where they are at `min` (minutes of the day) under that sky: null when indoors; else { x, y, face, to: where they
    // are bound, or null when standing }
    function plan(r, min, wet, d) {
      // (sent somewhere tonight, happen.js: someone woken for the last train goes for it, and is given back once there)
      if (r.sent && r.sent.d === d) return r.sent.gone ? null : { x: r.sent.at[0], y: r.sent.at[1], face: null, to: null, pace: r.sent.pace || 1.3 };
      let t = night(min);
      const rows = r.rows.filter(q => !q.if || (q.if === 'rain') === wet);
      // (a round: the rows are one turn of it, walked again every `every` minutes until `until`)
      if (r.every && rows.length) { if (t >= r.until) return null; if (t >= rows[0].t) t = rows[0].t + (t - rows[0].t) % r.every; }
      let k = -1;
      const at = i => rows[i].t + (rows[i].vary ? draw(d, rows[i].seed || r.id + i, rows[i].vary) : 0); // (seed: two routines that share one draw the same minute: they meet)
      for (let i = 0; i < rows.length; i++) if (at(i) <= t) k = i;
      if (k < 0) return null;
      const a = rows[k], b = rows[k + 1];
      if (a.off) return null;
      const face = a.face ? Math.atan2(a.face[0] - a.at[0], a.face[1] - a.at[1]) : null;
      if (b && b.at) {
        const dx = b.at[0] - a.at[0], dy = b.at[1] - a.at[1], len = Math.hypot(dx, dy), need = len / (WALK * (b.pace || 1)) / 60, left = at(k + 1) - t; // (minutes)
        if (len > 0.5 && left < need) { const f = 1 - left / need; return { x: a.at[0] + dx * f, y: a.at[1] + dy * f, face: null, to: b.at, pace: b.pace || 1 }; }
      }
      return { x: a.at[0], y: a.at[1], face, to: null, pace: 1 };
    }
    // (a straight way from (x, y) to the place on the pavement every half metre, and a minute's walk at most)
    function walkable(x, y, pl) {
      const d = Math.hypot(pl.x - x, pl.y - y);
      if (!foot || d / WALK > 60) return false;
      const n = Math.ceil(d / 0.5);
      for (let i = 0; i <= n; i++) if (!foot(x + (pl.x - x) * i / n, y + (pl.y - y) * i / n)) return false;
      return true;
    }
    // a place out of sight on the pavement round (pl.x, pl.y) that someone could walk in from: on ground at its level, not seen, and
    // the straight way from it to the place on the pavement all along (foot: off the crowd's road and the drawn carriageway,
    // ground to stand on, every half metre), the nearest such within a minute's walk; null if none
    function entry(pl, z) {
      if (!foot) return null;
      let best = null, bd = Infinity;
      for (const d of [12, 18, 25, 35, 45, 55]) {
        if (d / WALK > 60 || d >= bd) break;
        for (let k = 0; k < 16; k++) {
          const a = k * Math.PI / 8, x = pl.x + Math.sin(a) * d, y = pl.y + Math.cos(a) * d, zz = ground(x, y);
          if (zz == null || Math.abs(zz - z) > 1.5 || crowd.seen(x, y, zz)) continue;
          if (walkable(x, y, pl) && d < bd) { bd = d; best = { x, y, z: zz }; }
        }
      }
      return best;
    }
    let acc = 0, t = 0;
    function tick(dt) {
      t += dt;
      const me = here(), min = clock(), wet = rain(), d = day();
      // those lent: where they should be now, each frame (a comparison); given back when far, indoors or taken from us
      let n = 0;
      for (const r of people) {
        if (!r.p) continue;
        if (r.p.reg !== r || r.p.line < 0 || r.p.state !== 'reg') { r.p = null; continue; }
        const pl = plan(r, min, wet, d), far = Math.hypot(r.p.x - me.x, r.p.y - me.y);
        if (far > OUT || (!pl && !crowd.seen(r.p.x, r.p.y, r.p.z))) { give(r); continue; }
        n++;
        if (r.sent && r.sent.d === d && !r.sent.gone && r.p.reg.there) r.sent.gone = true; // (there: gone in, given back once unseen)
        if (!pl) continue; // (indoors by the clock but in sight: they stand where they are until nobody is looking)
        const g = r.goal;
        g.x = pl.to ? pl.to[0] : pl.x; g.y = pl.to ? pl.to[1] : pl.y; g.pace = 0.9 * pl.pace; g.face = pl.face;
        // (someone who has stood by them a while: they turn and look, once a night; a person noticed, not a prompt)
        if (r.notice && me.mode === 'foot' && r.noticed !== d && !pl.to && r.p.reg.there) {
          const dm = Math.hypot(me.x - r.p.x, me.y - r.p.y);
          r.near = dm < (r.notice.r || 5) ? r.near + dt : 0;
          if (r.near > (r.notice.after || 8)) { r.noticed = d; r.look = t + (r.notice.hold || 6); r.near = 0; }
        }
        if (r.look > t) g.face = Math.atan2(me.x - r.p.x, me.y - r.p.y);
      }
      if ((acc += dt) < 0.25) return;
      acc = 0;
      // those not lent: lent when you come within reach of where the clock puts them, the nearest first, where the
      // camera is not looking (found there, not seen arriving)
      // (the nearest first; one who cannot be lent now, in sight where the clock puts them or with nobody of that body
      // and those clothes free, is passed over for the next nearest: a few subtractions each)
      const C = [];
      for (const r of people) {
        if (r.p) continue;
        const pl = plan(r, min, wet, d);
        if (!pl) continue;
        const dd = Math.hypot(pl.x - me.x, pl.y - me.y);
        if (dd < IN) C.push({ r, pl, dd });
      }
      C.sort((a, b) => a.dd - b.dd);
      for (const { r, pl, dd } of C) {
        if (n >= cap) { // (all lent: one of them out of sight is given back for this one: one who comes `first` less, else the farthest, 25 m farther off than this one)
          let far = null, fd = dd + 25, fr = r.first;
          for (const o of people) if (o.p && !crowd.seen(o.p.x, o.p.y, o.p.z)) { const od = Math.hypot(o.p.x - me.x, o.p.y - me.y); if (o.first < fr || (o.first === fr && od > fd)) { far = o; fd = od; fr = o.first; } }
          if (!far) { r.why = `all ${cap} lent, none out of sight to give back`; return; }
          give(far); n--;
        }
        const z = ground(pl.x, pl.y);
        if (z == null) { r.why = 'no ground where the clock puts them'; continue; }
        // (where the clock puts them in sight: lent where someone comes from instead, out of sight on the pavement round it, and
        // walked in from there, straight and on the pavement all the way, within a minute's walk. Lent only out of sight, a
        // busker in the open square never came to anyone who walked at him: in sight within 30 m always, and from further off
        // the square in view, regulars_play)
        // (one of that body; in its own clothes if one is free, else given them: a body and its clothes are some forty to
        // a crowd, four or five walkers each, and all of them could be in sight at a kerb)
        const w = r.want, body = q => !w.cast || q.far === w.cast, h = pl.face ?? (pl.to ? Math.atan2(pl.to[0] - pl.x, pl.to[1] - pl.y) : 0);
        let from = null, p = null;
        if (crowd.seen(pl.x, pl.y, z)) {
          // (else one of the crowd already walking within a minute's walk of the place, of that body and in those clothes,
          // with a straight way to it on the pavement: taken where it is, and it turns off to its place. An open square
          // seen from afar has no corner out of sight round it, regulars_play)
          from = entry(pl, z);
          if (!from) {
            p = crowd.enlist(q => body(q) && (w.dress == null || q.dress === w.dress) && Math.abs(q.z - z) < 1.5 && walkable(q.x, q.y, pl), pl.x, pl.y, z, h, r, true);
            if (!p) { r.why = 'where the clock puts them is in sight, with no way in from out of sight on the pavement and nobody of that body and those clothes walking within a minute of it'; continue; }
            from = { x: p.x, y: p.y, z: p.z, walker: true };
          }
        }
        const ax = from ? from.x : pl.x, ay = from ? from.y : pl.y, az = from ? from.z : z, ah = from ? Math.atan2(pl.x - from.x, pl.y - from.y) : h;
        if (!p) p = crowd.enlist(q => body(q) && (w.dress == null || q.dress === w.dress), ax, ay, az, ah, r) || (redress && w.dress != null ? crowd.enlist(body, ax, ay, az, ah, r) : null);
        if (!p) { r.why = `nobody of that body${w.dress != null ? ' and those clothes' : ''} free in the crowd`; continue; }
        if (w.dress != null && p.dress !== w.dress) { const d0 = p.dress; if (!redress(p, w.dress)) { crowd.dismiss(p); r.why = 'its clothes could not be put on'; continue; } p.dress0 = d0; }
        { r.why = null; r.p = p; r.goal.x = pl.to ? pl.to[0] : pl.x; r.goal.y = pl.to ? pl.to[1] : pl.y; r.goal.face = pl.face; r.goal.pace = from ? 1 : 0.9 * pl.pace; r.from = from; r.putSeen = !(from && from.walker) && crowd.seen(p.x, p.y, p.z); return; } // (one a turn; putSeen: for the checks, whether the camera saw where it was put)
      }
    }
    // given back to the crowd, in the clothes it had
    function give(r) { const p = r.p; r.p = null; if (p.dress0 != null && redress) { redress(p, p.dress0); p.dress0 = null; } crowd.dismiss(p); }
    // (for the checks: tonight's minute of each of a routine's rows under that sky, the draw of the date in it)
    const when = (id, wet) => { const r = people.find(q => q.id === id), d = day(); return r ? r.rows.filter(q => !q.if || (q.if === 'rain') === !!wet).map((q, i) => ({ t: q.t + (q.vary ? draw(d, q.seed || r.id + i, q.vary) : 0), off: q.off })) : []; };
    // (one of them sent to a place tonight: happen.js wakes the salaryman for his train)
    const send = (id, at, pace) => { const r = people.find(q => q.id === id); if (!r) return false; r.sent = { at, pace, d: day(), gone: false }; return true; };
    // (why one in reach was not lent, the last time it was asked: for the checks)
    const whyNot = id => { const r = people.find(q => q.id === id); return r ? r.why || null : null; };
    return { tick, when, send, whyNot, plan: (id, min, wet) => { const r = people.find(q => q.id === id); return r ? plan(r, min, !!wet, day()) : null; }, live: () => people.filter(r => r.p).map(r => ({ id: r.id, x: r.p.x, y: r.p.y, z: r.p.z, h: r.p.h, there: !!r.p.reg.there, from: r.from || null, putSeen: !!r.putSeen })), people, cap, IN, OUT };
  }
  return { create };
})();
