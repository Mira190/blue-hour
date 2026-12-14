// The watch for a model drawn in part (issue 241; tools/whole_check.js, tools/walk_play.js): given to a page with
// addInitScript, it wraps the game's renderer as soon as there is one, outside the draw gate (web/world.js gate), and
// sees each draw of the scene asked for: drawn or held (the renderer's count of draws before and after it). A model is a
// child of the scene with a skinned mesh in it (a person, the guide), or one marked whole (userData.whole: a car, the
// helicopter). A frame that drew one of a model's meshes and held another is counted, with the model and its meshes:
// window.__whole { frames, draws, held, splitFrames, split: [...] }.
function wholeWatch() {
  // the watch, set on the renderer as soon as the game has one (outside the gate: it sees each draw asked for)
  const watch = () => {
    const g = window.__game;
    if (!g || !g.renderer || !g.world) { setTimeout(watch, 50); return; }
    const R = g.renderer, world = g.world, draw = R.renderBufferDirect, unitOf = new WeakMap(), isModel = new WeakMap();
    const S = window.__whole = { frames: 0, draws: 0, held: 0, split: [], splitFrames: 0, car: null };
    // (and your own car on the walk: when it was made and when first shown, in seconds of the page and frames drawn. It
    // was kept hidden until its pictures had gone up in their turn, behind the whole city's, a minute and more on a slow
    // GPU while the walk sets out: no car to call in its first minute, issue 289)
    // (and where its wait goes: each upload and compile asked for a model marked whole, from asked to done, in seconds)
    S.warm = [];
    if (window.OEWorld && !OEWorld.__watched) {
      OEWorld.__watched = true;
      for (const k of ['upload', 'compile']) {
        const f = OEWorld[k]; if (typeof f !== 'function') continue;
        OEWorld[k] = function (r, obj) {
          const out = f.apply(this, arguments);
          // (and anything asked as handed to the player, whatever it is: the one rule of world.js upload, issue 289)
          const handed = !!(arguments[2] && (arguments[2].handed || arguments[2].now));
          if (obj && ((obj.userData && obj.userData.whole) || handed) && S.warm.length < 60) {
            const e = { k, name: obj.name || (obj.children[0] && obj.children[0].name) || '', t: +(performance.now() / 1000).toFixed(1), waiting: OEWorld.uploadStats ? OEWorld.uploadStats().waiting : null, first: !!(arguments[2] && arguments[2].first), handed };
            if (k === 'upload') { const ts = new Set(); obj.traverse(o => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture && !v.isRenderTargetTexture && v.image) ts.add(v); }); e.tex = ts.size; e.texKinds = [...ts].slice(0, 12).map(t => `${t.name || t.constructor.name}:${(t.image && (t.image.width || (t.image[0] && t.image[0].width))) || '?'}`); }
            S.warm.push(e);
            // (and how many pictures the queue sent between the ask and the last of these: its order, what a slow frame does not change)
            if (k === 'upload' && OEWorld.uploadStats) { e.sent0 = OEWorld.uploadStats().sent; e.low0 = (u => u.sent - (u.handed || 0))(OEWorld.uploadStats()); } // (low: those sent of a class after the player's, world.js upload handed: others handed are not behind it)
            Promise.resolve(out).then(() => { e.done = +(performance.now() / 1000).toFixed(1); if (e.sent0 != null) { e.sent1 = OEWorld.uploadStats().sent; e.low1 = (u => u.sent - (u.handed || 0))(OEWorld.uploadStats()); } });
          }
          return out;
        };
      }
    }
    // (and what the walk's notebook makes, and when: nothing of the walk's is made before the walk is yours. Made in its
    // opening's film, the notebook's things went to the GPU among the load's pictures and your car's, main's walk2)
    S.finds = [];
    if (window.OEFindKit && !OEFindKit.__watched) {
      OEFindKit.__watched = true;
      const mk = OEFindKit.make;
      OEFindKit.make = function (f) { const t0 = performance.now(), out = mk.apply(this, arguments); if (S.finds.length < 80) { const st = document.getElementById('game-stage'); S.finds.push({ id: f && f.id, t: +(t0 / 1000).toFixed(1), ms: Math.round(performance.now() - t0), on: !!(st && st.classList.contains('walk-on')) }); } return out; }; // (on: the walk yours as it was made, read then: the watch's own clock comes late in a long frame)
    }
    setInterval(() => { if (window.OEWorld && OEWorld.uploadStats) { S.sentNow = OEWorld.uploadStats().sent; S.lowNow = (u => u.sent - (u.handed || 0))(OEWorld.uploadStats()); } }, 500); // (the queue's count now, for an upload not done yet)
    const carWatch = setInterval(() => {
      if (S.walkOn == null && document.getElementById('game-stage') && document.getElementById('game-stage').classList.contains('walk-on')) S.walkOn = performance.now() / 1000;
      const c = g.myCar && g.myCar(), grp = c && c.C && c.C.group;
      if (!grp) return;
      const t = performance.now() / 1000, f = R.info.render.frame;
      if (!S.car) S.car = { made: t, madeF: f, shown: null, shownF: null };
      if (S.car.shown === null && grp.visible) { S.car.shown = t; S.car.shownF = f; }
      if (S.car.shown !== null && S.walkOn != null) clearInterval(carWatch);
    }, 100);
    let frame = -1, cur = new Map();
    const model = o => { // (the model a mesh is part of: the scene's child holding it, if a person or marked whole)
      if (unitOf.has(o)) return unitOf.get(o);
      let u = null, q = o;
      for (; q && q.parent; q = q.parent) { if (q.userData && q.userData.whole) { u = q; break; } if (q.parent === world) break; }
      if (!u && q && q.parent === world) {
        if (!isModel.has(q)) { let s = false; q.traverse(c => { if (c.isSkinnedMesh) s = true; }); isModel.set(q, s); }
        if (isModel.get(q)) u = q;
      }
      unitOf.set(o, u);
      return u;
    };
    // (what three.js draws nothing of: no positions, or a draw range or group of none; renderBufferDirect returns before a call)
    const empty = (g, grp) => { if (!g) return true; const p = g.attributes && g.attributes.position, n = g.index ? g.index.count : p ? p.count : 0; return !n || g.drawRange.count === 0 || (grp && grp.count === 0); };
    const close = () => {
      let bad = false;
      for (const [u, e] of cur) if (e.held.size && e.drawn.size) {
        bad = true;
        if (S.split.length < 40) S.split.push({ at: S.frames, walk: document.getElementById('game-stage').classList.contains('walk-on'), name: u.name || (u.userData && u.userData.who) || u.uuid.slice(0, 8), where: [+u.position.x.toFixed(1), +(-u.position.z).toFixed(1)], drawn: [...e.drawn].slice(0, 4), held: [...e.held].slice(0, 4) });
      }
      if (bad) S.splitFrames++;
      cur = new Map();
    };
    R.renderBufferDirect = function (camera, sc, geometry, material, object, group) {
      if (sc !== world || !object) return draw.apply(this, arguments);
      const f = R.info.render.frame;
      if (f !== frame) { if (frame >= 0) close(); frame = f; S.frames++; }
      // (and a part the gate drew ahead through a pixel's scissor, its pipeline made while the model waits, is held, not drawn:
      // world.js gate predraw, counted in its n.pre)
      const G = R.__gate && R.__gate.n, p0 = G ? G.pre || 0 : 0;
      const u = model(object), n0 = R.info.render.calls, r = draw.apply(this, arguments), drew = R.info.render.calls > n0 && !(G && (G.pre || 0) > p0);
      // (a mesh with nothing to draw makes no draw call though nothing held it: a car's judge of its near and far meshes,
      // Car_*_lod, an empty geometry whose onBeforeRender chooses them, read as held while the rest of the car drew, and
      // the walk's check failed your car called in its first seconds as drawn in part, issue 289)
      if (!drew && empty(geometry, group)) return r;
      S.draws++; if (!drew) S.held++;
      if (u) {
        let e = cur.get(u); if (!e) cur.set(u, e = { drawn: new Set(), held: new Set() });
        const nm = `${object.name || object.type}/${(material && material.name) || '-'}`;
        (drew ? e.drawn : e.held).add(nm);
      }
      return r;
    };
  };
  watch();
}
// its lines for a log, and the failure, if any
function wholeReport(S) {
  if (!S) return { lines: [], fail: 'the watch for a model drawn in part never came on' };
  const lines = [`${S.frames} frames watched, ${S.draws} draws asked, ${S.held} held by the gate; ${S.splitFrames} frames drew a model in part`];
  for (const s of S.split.slice(0, 8)) lines.push(`  frame ${s.at}${s.walk ? ' (the walk handed over)' : ''}: ${s.name} at (${s.where.join(', ')}) drew ${s.drawn.join(', ')} and held ${s.held.join(', ')}`);
  return { lines, fail: S.splitFrames ? `${S.splitFrames} frames drew a person or a model in part (some of its meshes drawn, others held: a head with no body, issue 241)` : null };
}
// your own car (issue 289): its pictures sent ahead of the queue, not behind the levels' and the city's (they waited 95 to
// 123 s there), and the car shown within CAR_S seconds of the walk being yours (or of being made, if later). What is left
// between the two is its shaders' compile, a GPU's own time (30 to 60 s on a software renderer).
// The order is judged by count, not by the clock: of the pictures the queue sent between the car's ask and the last of
// its own, no more than CAR_AHEAD were not the car's (the slot the ask came in, and what another 'now' asked with it).
// Seconds were the measure first (CAR_UP, 10 s), and a slow runner's frames alone took it to 22 s with the order right
// (walk4 on gl-fit, run 49116776780, passed when run again): the queue sends a picture a slot, a slot a frame, and a
// frame on a software renderer is a second or two. The seconds stay as a guard against a queue that stopped (CAR_HANG).
const CAR_AHEAD = +(process.env.CAR_AHEAD || 4), CAR_HANG = +(process.env.CAR_HANG || 120), CAR_S = +(process.env.CAR_S || 60);
function carReport(S, now) {
  const c = S && S.car;
  if (!c) return { line: 'your car not made yet', fail: null };
  const up = (S.warm || []).find(e => e.k === 'upload' && e.t >= c.made - 5), upS = up ? (up.done == null ? now : up.done) - up.t : null;
  const sent1 = up && (up.sent1 != null ? up.sent1 : S.sentNow), low1 = up && (up.low1 != null ? up.low1 : S.lowNow);
  const ahead = up && up.low0 != null && low1 != null ? Math.max(0, low1 - up.low0) : up && up.sent0 != null && sent1 != null ? Math.max(0, sent1 - up.sent0 - (up.done == null ? 0 : up.tex || 0)) : null; // (others' of a class after the player's: what the player is handed before it is not behind it)
  const from = Math.max(c.made, S.walkOn == null ? Infinity : S.walkOn), wait = c.shown === null ? (from === Infinity ? 0 : now - from) : Math.max(0, c.shown - from);
  const line = `your car: made at ${c.made.toFixed(0)} s, its pictures sent in ${upS == null ? '?' : upS.toFixed(1)} s${ahead == null ? '' : ` with ${ahead} of others' sent meanwhile`}, shown ${c.shown === null ? 'not yet' : `at ${c.shown.toFixed(0)} s (${(c.shown - c.made).toFixed(0)} s after it was made)`}, the walk yours at ${S.walkOn == null ? '-' : S.walkOn.toFixed(0)} s`;
  const fails = [];
  if (ahead != null && ahead > CAR_AHEAD) fails.push(`its pictures sent after ${ahead} of others' (over ${CAR_AHEAD}: behind the levels' and the city's, issue 289)`);
  if (upS != null && upS > CAR_HANG) fails.push(`its pictures not sent ${upS.toFixed(0)} s after they were asked for (over ${CAR_HANG} s: the queue stopped)`);
  if (wait > CAR_S) fails.push(`not shown ${wait.toFixed(0)} s after the walk was yours (over ${CAR_S} s, issue 289)`);
  return { line, fail: fails.length ? `your car on the walk: ${fails.join('; ')} (${line})` : null };
}
// the walk's notebook: nothing made before the walk is yours, and what is made, one at a time (finds.js)
function findsReport(S) {
  const F = (S && S.finds) || [], on = S && S.walkOn;
  const early = F.filter(e => !e.on);
  const line = `the notebook's things made: ${F.length}${F.length ? ` (first at ${F[0].t} s, the longest ${Array.from(F.map(e => e.ms)).reduce((m, v) => Math.max(m, v), -Infinity)} ms)` : ''}, the walk yours at ${on == null ? '-' : on.toFixed(0)} s`;
  return { line, fail: early.length ? `the notebook made ${early.length} thing(s) before the walk was yours (${early.slice(0, 5).map(e => `${e.id} at ${e.t} s`).join(', ')}): its pictures and programs went in among the load's (${line})` : null };
}
// what the player is handed (world.js upload's handed class: your car, a car taken and its driver, the helicopter at its
// pad, the one you play): each one's pictures sent with no more than CAR_AHEAD of others' going before them, by the
// queue's order, not the wall's seconds. Sent first, in the levels' class, the helicopter's and the one you play waited
// behind two hundred pictures and more as the walk set out, as your car's had (issue 289)
function handedReport(S, now) {
  const H = ((S && S.warm) || []).filter(e => e.k === 'upload' && e.handed && e.sent0 != null);
  if (!H.length) return { line: 'nothing handed to the player sent yet', fail: null };
  const rows = H.map(e => { const l1 = e.low1 != null ? e.low1 : S.lowNow; const ahead = e.low0 == null || l1 == null ? null : Math.max(0, l1 - e.low0); return { name: e.name || (e.handed ? 'handed' : '?'), ahead, s: (e.done == null ? now : e.done) - e.t }; });
  const bad = rows.filter(r => r.ahead != null && r.ahead > CAR_AHEAD);
  const line = `handed to the player: ${rows.map(r => `${r.name} after ${r.ahead == null ? '?' : r.ahead} of others' in ${r.s.toFixed(1)} s`).join(', ')}`;
  return { line, fail: bad.length ? `what the player is handed waited behind others' pictures: ${bad.map(r => `${r.name} after ${r.ahead} (over ${CAR_AHEAD})`).join(', ')}; world.js upload's handed class, issue 289 (${line})` : null };
}
module.exports = { wholeWatch, wholeReport, carReport, findsReport, handedReport };
