// The dog's day: what he comes across, and when (docs/DOG_DAY.md). A director, not a list of errands: it knows where he is,
// what he has met, the hour and what each thing left behind, and calls the next where he will notice it, by a smell, a
// sound or a movement. It draws nothing and makes nobody: what a beat looks like is the stage's (`play`), which is handed
// a cue, a place and perhaps a line, so that the whole of it can be walked through in seconds without a page
// (tools/dogday_unit.js).
//
//   An event: something catches him (catch); nothing done, it tries once more (call); what he does decides how it goes
//   (does -> out), and doing nothing is an ending too (other). Each ending leaves an echo, played later, once.
//   - Never a gap: from one beat he can notice to the next, GAP s at the most.
//   - Never a heap: one event at a time, and at most one other thing beside it.
//   - Between events, and wherever a silence is coming, somebody of the crowd notices him (glances): one beat, one person,
//     and most of them take his picture. They are what the day is told back in.
//   - A breath is as long as what is left can pay for: the fewer things to come, the further apart (tempo).
//   - Nothing twice: a beat is played once in a day. He walks off from one half way: it waits as it is, and goes on from
//     there if he comes back.
//
//   create({ bus, data (data/<map>/dogday.json), clock() -> minutes, dry() -> bool, near(x, y, who) -> [x, y] | null (a place by him
//            to stage something), here(who) -> bool (that person is out), play(beat) }) -> { tick(dt), state(), left(), noses(r), end() }
//     beat: { event, part, cue, line, at: [x, y], who, echo }
'use strict';
window.OEDogDay = (function () {
  const GAP = 15;                                    // s: nothing longer without something new (the design's figure; the check's too)
  const CARRY = { smell: 45, sound: 45, sight: 24 }; // m: how far each is noticed from
  const CALL = 8, OTHER = 16;                        // s from the catch: it tries again; it ends by itself
  const BREATH = 4, BREATH_BIG = 8;                  // s after an ending before the next, at the least
  const SOON = 4;                                    // s: beats of two things within it are two at once, and a third waits
  const STAY = 2.5, STAY_BY = 5, COME = 1.6;         // s stood still by it, and by something he could take; m, walked right up to it
  const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

  function create(ctx) {
    const { bus, data } = ctx, dog = bus.dog;
    let t = 0, last = 0, rest = 0, glanced = 0, cur = null, still = 0, lastWho = '';
    const book = new Map(data.events.map(e => [e.id, { e, st: 'new', at: null, k: 0, t: 0, out: null }])); // new | open (left half way) | done
    const glances = (data.glances || []).slice();
    const echoes = [];   // { event, who, at, after, hour, beat, due }
    const played = [];   // (every beat, for the check and for the pictures at the end)
    const dist = at => Math.hypot(at[0] - dog.x, at[1] - dog.y);
    const inHour = q => { const m = ctx.clock(); return (!q.from || m >= hm(q.from)) && (!q.to || m < hm(q.to)); };
    const out = who => !ctx.here || ctx.here(who);
    function say(event, part, beat, at, who, echo) {
      const b = { t, event, part, cue: beat.cue || null, line: beat.line ? `dyn.dogday.${event}.${beat.line}` : null, at: [at[0], at[1]], who, echo: !!echo };
      played.push(b);
      // (new to him only where he can notice it: a beat played behind his back as he runs off ends no silence)
      if (dist(at) <= (part === 'catch' || part === 'call' ? CARRY[book.get(event).e.sense] : CARRY.sight)) last = t;
      if (ctx.play) ctx.play(b);
    }
    const crowded = who => { const w = new Set(); for (let i = played.length - 1; i >= 0 && t - played[i].t < SOON; i--) w.add(played[i].event === 'glance' ? played[i].part : played[i].event); w.delete(who); return w.size > 1; };
    // the breath after an ending: the play's time left shared among the beats left, never near a gap
    function tempo(big) {
      const S = data.clock, secs = Math.max(0, S.secs - t); let n = echoes.length + glances.length;
      for (const r of book.values()) if (r.st !== 'done' && inHour(r.e) && (r.e.at === 'near' || dist(r.e.at) <= CARRY[r.e.sense])) n += 3; // (only what could come where he is)
      return Math.max(big ? BREATH_BIG : BREATH, Math.min(GAP - 5, secs / Math.max(1, n)));
    }
    const heard = r => dist(r.at) <= CARRY[r.e.sense];

    // ---- the next: something at hand before something far, what must be now before what can wait, and what can be
    // staged anywhere kept for where there is nothing else
    function next() {
      let best = null, bs = -1e9;
      for (const r of book.values()) {
        if (r.st === 'done' || r.wait > t || !inHour(r.e) || !out(r.e.who)) continue;
        const near = r.e.at === 'near', at = r.at || (near ? null : r.e.at);
        const d = at ? dist(at) : 0;
        if (at && d > CARRY[r.e.sense]) continue;
        if (r.st === 'open' && d > r.e.r * 2) continue; // (left half way: only when he is back at it)
        const s = (near ? -30 : -d) + (r.e.to || r.e.from ? 12 : 0) + (r.e.who === lastWho ? -40 : 0) + (at && d > 1 ? 6 * Math.cos(Math.atan2(at[0] - dog.x, at[1] - dog.y) - dog.h) : 0);
        if (s > bs) { bs = s; best = r; }
      }
      return best;
    }
    function begin(r) {
      if (r.e.at === 'near' && !r.at) { const p = ctx.near ? ctx.near(dog.x, dog.y, r.e.who) : [dog.x + 4, dog.y]; if (!p) { r.wait = t + 3; return false; } r.at = p; } else if (!r.at) r.at = r.e.at;
      cur = r; lastWho = r.e.who;
      if (r.st === 'new') { r.t = 0; r.k = 0; r.out = null; r.st = 'on'; if (r.e.offer) bus.offer({ id: r.e.offer, kind: r.e.offer, whose: r.e.who, at: [r.at[0], r.at[1], dog.z], reach: Math.min(1.4, r.e.r) }); say(r.e.id, 'catch', r.e.catch, r.at, r.e.who); } /* (offered before it is shown: the stage puts down what is offered) */ else r.st = 'on';
      return true;
    }
    function decide(r, o) { r.out = o; r.k = 0; r.t = 0; }
    function finish(r) {
      const O = r.e.out[r.out];
      r.st = 'done'; r.how = r.out; cur = null; rest = tempo(r.e.big);
      if (r.e.offer) bus.withdraw(r.e.offer);
      if (O.echo) echoes.push({ event: r.e.id, who: r.e.who, at: O.echo.at === 'near' ? null : r.at, due: t + O.echo.after, hour: O.echo.hour ? hm(O.echo.hour) : 0, beat: O.echo.beat });
    }
    // ---- what he did, told to the one that is on
    const off = bus.on('*', a => {
      const r = cur; if (!r || (r.out && !(a.act === 'take' && r.soft))) return; // (he sat or stood by it a while, and then took it after all: taken)
      const o = r.e.does[a.act]; if (!o) return;
      if (a.act === 'take' ? !(a.thing && a.thing.id === r.e.offer) : a.act === 'knock' ? !(a.id === r.e.thing) : dist(r.at) > r.e.r) return;
      decide(r, o); r.soft = a.act === 'sit';
    });

    function echo(force) {
      const m = ctx.clock();
      const k = echoes.findIndex(q => (q.due <= t || (force && !q.hour)) && m >= q.hour && (cur ? cur.e.who !== q.who : true) && (!q.at || (dist(q.at) < CARRY.sight && out(q.who))));
      if (k < 0) return false;
      const q = echoes.splice(k, 1)[0], at = q.at || (ctx.near && ctx.near(dog.x, dog.y, q.who)) || [dog.x, dog.y];
      say(q.event, 'echo', q.beat, at, q.who, true); lastWho = q.who; rest = Math.max(rest, BREATH);
      return true;
    }
    // somebody notices him: where he is, now
    function glance() {
      if (!glances.length) return false;
      const at = ctx.near ? ctx.near(dog.x, dog.y, glances[0].who) : [dog.x + 4, dog.y]; if (!at) return false;
      const q = glances.shift();
      say('glance', q.id, q, at, q.who); glanced = t;
      return true;
    }

    function tick(dt) {
      t += dt; still = dog.speed < 0.25 ? still + dt : 0;
      const r = cur;
      if (r) {
        r.t += dt;
        const d = dist(r.at);
        if (!r.out) {
          if (r.e.does.stay && still > (r.e.offer ? STAY_BY : STAY) && d < r.e.r) { decide(r, r.e.does.stay); r.soft = true; }
          else if (r.e.does.come && d < COME) decide(r, r.e.does.come);
          else if (!heard(r)) { r.st = 'open'; cur = null; }
          else if (r.k === 0 && r.t >= CALL) { r.k = 1; say(r.e.id, 'call', r.e.call, r.at, r.e.who); }
          // (nobody near enough to have been part of it: left open, and the next one called)
          else if (r.t >= OTHER) { if (d <= CARRY.sight) decide(r, 'other'); else { r.st = 'open'; cur = null; rest = 0; } }
        }
        if (cur && r.out) {
          const B = r.e.out[r.out].beats;
          while (r.k < B.length && r.t >= B[r.k].t) { say(r.e.id, r.out, B[r.k], r.at, r.e.who); r.k++; }
          if (r.k >= B.length) finish(r);
        }
      } else if ((rest -= dt) <= 0) {
        if (!(echoes.some(q => q.due <= t) && echo(false))) { 
          // (glances spread over the play, one between two events, not kept for its end)
          if (!crowded('') && glances.length && t - glanced > Math.max(SOON * 3, (data.clock.secs - t) / (glances.length + 1)) && glance()) rest = tempo(false);
          else { const n = crowded('') ? null : next(); if (n) begin(n); }
         }
      }
      bus.busy = !!cur && dist(cur.at) < cur.e.r + 3;
      // (about to be a gap, whatever the reason: something left from before is brought on beside it)
      if (t - last > GAP - 4 && !crowded('')) echo(true) || glance();
    }

    // what there is worth a nose within r metres: the people and dishes there or whose trail passes, what can be taken, and
    // the things that can be pushed (`things`: the street's loose ones, [x, y] each)
    function noses(rr = 15, things = []) {
      const ids = new Set(), seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, k = L ? Math.max(0, Math.min(1, ((dog.x - a[0]) * dx + (dog.y - a[1]) * dy) / L)) : 0; return Math.hypot(a[0] + dx * k - dog.x, a[1] + dy * k - dog.y); };
      for (const s of data.trails) if (inHour(s)) for (let i = 0; i + 1 < s.trail.length; i++) if (seg(s.trail[i], s.trail[i + 1]) <= rr) { ids.add(s.who || s.dish); break; }
      for (const r of book.values()) if (r.at && r.st === 'on' && dist(r.at) <= rr) ids.add(r.e.who);
      for (const q of bus.things) if (dist(q.at) <= rr) ids.add(q.id);
      things.forEach((q, i) => { if (dist(q) <= rr) ids.add(`thing${i}`); });
      return ids.size;
    }
    for (const s of data.trails) bus.scent({ id: `trail-${s.id}`, who: s.who, dish: s.dish, hue: s.hue, at: s.trail[0], trail: s.trail, k: 1 });

    return {
      tick, noses, GAP,
      state: () => ({ t, on: cur ? { id: cur.e.id, out: cur.out, t: cur.t, at: cur.at } : null, quiet: t - last, met: [...book.values()].filter(r => r.st === 'done').map(r => [r.e.id, r.how]), open: [...book.values()].filter(r => r.st === 'open').map(r => r.e.id), echoes: echoes.length }),
      played: () => played.slice(), left: () => echoes.slice(),
      // (keep: the stretch is over and he is still out in it: what he smells stays)
      end(keep) { off(); bus.busy = false; if (!keep) for (const s of data.trails) bus.unscent(`trail-${s.id}`); if (cur && cur.e.offer) bus.withdraw(cur.e.offer); cur = null; },
    };
  }
  return { create, GAP, CARRY };
})();
