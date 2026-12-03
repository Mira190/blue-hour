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
    const carWatch = setInterval(() => {
      const c = g.myCar && g.myCar(), grp = c && c.C && c.C.group;
      if (!grp) return;
      const t = performance.now() / 1000, f = R.info.render.frame;
      if (!S.car) S.car = { made: t, madeF: f, shown: null, shownF: null };
      if (S.car.shown === null && grp.visible) { S.car.shown = t; S.car.shownF = f; clearInterval(carWatch); }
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
      const u = model(object), n0 = R.info.render.calls, r = draw.apply(this, arguments), drew = R.info.render.calls > n0;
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
// your own car's wait from made to shown, and the failure past CAR_S seconds (issue 289: its pictures at the head of
// the queue, it is shown in seconds; in their turn, behind the city's, it was not shown in a minute)
const CAR_S = +(process.env.CAR_S || 40);
function carReport(S, now) {
  const c = S && S.car;
  if (!c) return { line: 'your car not made yet', fail: null };
  const wait = (c.shown === null ? now : c.shown) - c.made;
  return { line: c.shown === null ? `your car not shown ${wait.toFixed(0)} s after it was made` : `your car shown ${wait.toFixed(1)} s (${c.shownF - c.madeF} frames) after it was made`,
    fail: wait > CAR_S ? `your car on the walk ${c.shown === null ? 'not yet shown' : 'shown only'} ${wait.toFixed(0)} s after it was made (over ${CAR_S} s: its pictures waited behind the city's, issue 289)` : null };
}
module.exports = { wholeWatch, wholeReport, carReport };
