// Open Earth 3D: decodes packed data (pack.js) off the main thread (issue 201). The page sends a pack's
// bytes; this inflates and decodes them and sends the object back, its typed arrays (the landmark
// meshes' vertex lists, the roof meshes' bytes) handed over rather than copied, so that what the main
// thread still does is take in the plain part of the object.
// A pack sent with a key (keep) is copied back instead and kept here, so that a later message can build
// from it without the page sending it again: { build: key, opt } makes the buildings' walls, roofs and
// decks (buildings-geo.js, issue 344) and sends their vertex arrays back, handed over, then lets the pack go;
// { raster: key, opt } lays the landmarks on the walking model's grid (game/navcells.js) in the same way.
'use strict';
// (a deployed page gives its workers the build, ?b=: what a worker imports is asked for by it, so that it is that commit's; index.html's guard)
{ const b = /[?&]b=(\w+)/.exec(self.location.search), raw = self.importScripts; if (b) self.importScripts = (...u) => raw.apply(self, u.map(x => `${x}?b=${b[1]}`)); }
importScripts('pack.js');
// the buffers under the typed arrays in v, each once
function buffers(v, out) {
  if (!v || typeof v !== 'object') return;
  if (ArrayBuffer.isView(v)) { out.add(v.buffer); return; }
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) if (v[i] && typeof v[i] === 'object') buffers(v[i], out); return; }
  for (const k in v) buffers(v[k], out);
}
const kept = new Map();
let jobs = Promise.resolve();
let triangulate = null;
// what build() runs on, fetched as soon as the buildings are kept here (decode, keep), not when the walls are asked for: on a
// phone's network the scripts and three.js's core came 2.2 s after the walls were asked for, and the walls themselves took
// 0.6 s (a phone's title, December 2026)
let ready = null;
function prepare() {
  if (!ready) ready = (async () => {
    if (!self.OEBuildingsGeo) importScripts('sun.js', 'buildings-geo.js');
    if (!triangulate) { // three.js's own triangulation (Earcut), as the page's: the same faces
      const { ShapeUtils } = await import(new URL(`vendor/three/three.core.min.js${(/[?&]b=(\w+)/.exec(self.location.search) || [''])[0].replace(/^&/, '?')}`, self.location.href).href);
      triangulate = (c, h) => ShapeUtils.triangulateShape(c, h);
    }
  })();
  ready = ready.catch(e => { ready = null; throw e; }); // (a failure is tried again when the walls are asked for)
  return ready;
}
async function build(key, opt) {
  const B = kept.get(key);
  if (!B) throw new Error(`no ${key} kept`);
  kept.delete(key);
  await prepare();
  // as the page does to its copy (world.js load): demolished solids flat, the roofs unpacked
  for (const si of opt.demolished || []) if (B.s[si]) B.s[si][3] = B.s[si][2];
  self.Sun.roofs(B);
  const out = await self.OEBuildingsGeo.build(B, Object.assign({}, opt, { triangulate }));
  // (the game's surface model is a job of its own, dsm() below, asked for after the walls: the walls go back as soon as
  // they are built, and the page builds on while this one is made. The buildings kept for it, as the page had them)
  if (opt.dsmNext) kept.set(`${key}:dsm`, B);
  return out;
}
// the game's 2 m surface model with the building on top of each cell (game.js), on the ground it walks: made from the
// buildings the walls were built from, once the walls have gone back (a phone's title, December 2026: posted together,
// the page waited 2 s for a surface model nothing read until the walking model was made)
function dsm(key, opt) {
  const B = kept.get(`${key}:dsm`);
  if (!B) throw new Error(`no ${key} kept for its surface model`);
  kept.delete(`${key}:dsm`);
  const t0 = performance.now(), G = self.Sun.buildDSM(opt.T, B.s, Object.assign({ ids: true }, opt.frame));
  delete G.ground; // (a function: the page puts it back)
  return { dsm: G, ms: performance.now() - t0 };
}
function raster(key, opt) {
  const LM = kept.get(key);
  if (!LM) throw new Error(`no ${key} kept`);
  kept.delete(key);
  if (!self.OENavCells) importScripts('game/navcells.js');
  const t0 = performance.now(), N = self.OENavCells, out = N.pack(N.raster(LM, opt.strips, opt.grid, opt.unwalked), opt.strips);
  out.ms = performance.now() - t0;
  return out;
}
self.onmessage = async e => {
  const { id, buf, keep, lean, build: key, raster: rkey, dsm: dkey, opt } = e.data;
  try {
    if (key || rkey || dkey) { // (in the order asked: the walls are wanted first, and build() waits on an import)
      const job = jobs.then(() => (key ? build(key, opt) : dkey ? dsm(dkey, opt) : raster(rkey, opt)));
      jobs = job.catch(() => {});
      const a = await job, set = new Set();
      buffers(a, set);
      self.postMessage({ id, obj: a }, [...set]);
      return;
    }
    const t0 = performance.now(), obj = await self.OEPack.decode(buf), set = new Set();
    // (lean: the landmark meshes flagged "detail" go back empty, the low tier never drawing them; a kept copy keeps them)
    const out = lean ? self.OEPack.dropDetail(obj) : obj;
    if (keep) { kept.set(keep, obj); self.postMessage({ id, obj: out, ms: performance.now() - t0 }); if (keep === 'buildings') prepare().catch(() => {}); return; }
    buffers(out, set);
    self.postMessage({ id, obj: out, ms: performance.now() - t0 }, [...set]);
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
