// The street's lights on the ground (web/sheen.js; docs/LOOK.md "The ground knows its lights"), on a page of its own and no
// map: a floor of one dark tone with joints cut in its normal map, a lamp and a shop front beyond it, and what the ground
// gives back read off the picture in linear light. A few seconds, on each tier's number of lights. It fails on:
//   - no gleam on the line between the eye and a lamp, or as much of it well to the side;
//   - a wet floor whose gleam is not brighter and narrower than the dry one's;
//   - a joint's two sides lit alike by a low light (no relief);
//   - anything at all by day, from a light behind a wall, or from a front that faces away;
//   - a phone's places given to lights out of its frame, or a wet street's streaks dropped to save what a dry one can spare;
//   - a signal's red or a braking car's lamps left out, or left behind;
//   - a level's paving or its paint wetted as a wall is, or left dry (weather.js dressOf);
//   - a white bar darkened by the rain as the asphalt round it is, by the film, in a puddle or under the mirror at night (L132);
//   - the film's grain a pattern where the street is, a kilometre from the origin, or a light's streak cut off at an edge;
//   - a reflection brighter than its light as drawn; a shader that asks for a texture of its own.
//   PORT=8800 node tools/sheen_check.js        [OUT=dir: the stills, for the eye]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = `http://localhost:${process.env.PORT || 8800}/`;
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} sheen ${what}`); if (!ok) fails++; };
const HTML = `<!doctype html><meta charset="utf-8"><body><script type="importmap">{"imports": {"three": "${BASE}vendor/three/three.module.min.js"}}</script>
<script type="module">import * as T from 'three'; window.THREE = T; for (const f of ['night.js', 'sheen.js', 'game/weather.js', 'mirror.js']) await new Promise(r => { const s = document.createElement('script'); s.src = '${BASE}' + f; s.onload = r; document.head.append(s); }); window.READY = 1;</script>`;
(async () => {
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] } : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => check(false, `the page threw: ${String(e).slice(0, 200)}`));
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) check(false, `the page said: ${m.text().slice(0, 300)}`); });
  await p.route('**/sheen-page.html', r => r.fulfill({ contentType: 'text/html', body: HTML }));
  await p.goto(`${BASE}sheen-page.html`);
  await p.waitForFunction('window.READY', null, { timeout: 30000 });
  await p.evaluate(() => {
    const LAMP = [0, 30, 8.6, 0, 0, 0.5, 0.5, 230, 207, 175, 2], SHOP = [0, 34, 1.9, 0, -1, 5, 1.6, 0.45, 0.42, 0.36, 1];
    // o: tier; lights; rough; bump: joints in the normal map; night; hour; hide: a wall before every light
    window.scene1 = ({ tier = 'high', lights = [LAMP], rough = 0.8, bump = false, night = 1, hour = 19, hide = false, png = false, flank = false }) => {
      const R = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }); R.setSize(640, 400);
      OESheen.setTier(tier);
      const S = new THREE.Scene(), m = new THREE.MeshStandardMaterial({ color: 0x404040, roughness: rough, metalness: 0 });
      if (bump) { // (ridges across the way to the light, 1 m apart: one side leans to it, the other away)
        const d = new Uint8Array(4 * 4); for (let i = 0; i < 4; i++) d.set([128, i < 2 ? 160 : 96, 250, 255], i * 4);
        const t = new THREE.DataTexture(d, 1, 4); Object.assign(t, { wrapS: 1000, wrapT: 1000, needsUpdate: true }); t.repeat.set(1, 200); m.normalMap = t;
      }
      m.onBeforeCompile = sh => { const n = q => (q.match(/uniform sampler/g) || []).length, was = n(sh.fragmentShader); OESheen.patch(sh); window.lastSamplers = n(sh.fragmentShader) - was; };
      const f = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), m); S.add(f);
      const cam = new THREE.PerspectiveCamera(55, 1.6, 0.1, 500); cam.position.set(0, 1.65, 0); cam.lookAt(0, 0, -12); cam.updateMatrixWorld(true);
      const G = OESheen.create({ levels: [{ at: [0, 0], r: 500, bake: 1, lights }], seen: hide ? () => false : null });
      for (let i = 0; i < 30; i++) G.update(cam, 0.1, { night, hour });
      const T = new THREE.WebGLRenderTarget(640, 400, { type: THREE.FloatType }), px = new Float32Array(4), v = new THREE.Vector3();
      R.setRenderTarget(T); R.render(S, cam);
      const at = (x, y) => { v.set(x, 0, -y).project(cam); R.readRenderTargetPixels(T, Math.round((v.x + 1) * 320), Math.round((v.y + 1) * 200), 1, 1, px); return px[1]; };
      const all = new Float32Array(640 * 400 * 4); R.readRenderTargetPixels(T, 0, 0, 640, 400, all);
      let max = 0, sum = 0; for (let i = 1; i < all.length; i += 4) { max = Math.max(max, all[i]); sum += all[i]; }
      const row = []; for (let y = 4; y < 6; y += 0.05) row.push(at(0, y));
      const out = { on: at(0, 14), side: at(6, 14), near: at(0, 6), max, mean: sum / 256e3, lo: row.reduce((m, v) => Math.min(m, v)), hi: row.reduce((m, v) => Math.max(m, v)), units: R.info.programs.length, samplers: window.lastSamplers };
      out.half = 0; for (let x = 0; x < 9; x += 0.05) if (at(x, 14) > out.on / 2) out.half = x; else break;
      if (flank) { const y = 18, q = []; for (let x = 0; x < 40; x += 0.1) q.push(at(x, y)); out.flank = q.slice(1).reduce((m, v, i) => Math.max(m, Math.abs(v - q[i])), 0) / q[0]; out.q0 = q[0]; }
      if (png) { R.setRenderTarget(null); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.5; R.render(S, cam); out.png = R.domElement.toDataURL(); }
      R.dispose(); R.forceContextLoss(); return out;
    };
    window.LAMP = LAMP; window.SHOP = SHOP;
  });
  const run = (o, L = 'LAMP') => p.evaluate(([o, L]) => scene1({ ...o, lights: eval(L) }), [o, `[${L}]`]);
  const f = v => v.toFixed(4), keep = (n, r) => { if (process.env.OUT && r.png) { fs.mkdirSync(process.env.OUT, { recursive: true }); fs.writeFileSync(path.join(process.env.OUT, `${n}.png`), Buffer.from(r.png.split(',')[1], 'base64')); } };
  for (const tier of ['high', 'medium', 'low']) {
    const dry = await run({ tier, png: true }), wet = await run({ tier, rough: 0.25, png: true }); keep(`${tier}-dry`, dry); keep(`${tier}-wet`, wet);
    check(dry.on > 0.004 && dry.on > dry.side * 1.25, `${tier}: a lamp gleams on dry ground on the way to it (${f(dry.on)}, ${f(dry.side)} six metres aside)`);
    check(wet.on > dry.on * 1.4 && wet.half < dry.half * 0.5, `${tier}: a wet street makes it a streak (${f(wet.on)}, half as bright ${wet.half.toFixed(2)} m aside; dry ${f(dry.on)}, ${dry.half.toFixed(2)} m)`);
    check(wet.max <= 0.95, `${tier}: no pixel over the most a lamp may put there (${f(wet.max)})`);
  }
  const shop = await run({ png: true }, 'SHOP'); keep('shop', shop);
  check(shop.on > 0.002, `a shop front gleams before it (${f(shop.on)})`);
  const low = await run({ rough: 0.45 }, '[0, 14, 1.9, 0, -1, 5, 1.6, 0.45, 0.42, 0.36, 1]');
  check(low.max < 0.45, `a shop front's image on the ground is under the front as drawn, 0.45 (${f(low.max)})`);
  const bump = await run({ bump: true, png: true }, 'SHOP, LAMP'); keep('joints', bump);
  check(bump.hi - bump.lo > 0.002, `a low light picks out the joints (${f(bump.lo)} to ${f(bump.hi)})`);
  const none = [['by day', await run({ night: 0 })], ['from a light behind a wall', await run({ hide: true })], ['from a front that faces away', await run({}, '[0, 34, 1.9, 0, 1, 5, 1.6, 0.45, 0.42, 0.36, 1]')]];
  for (const [w, r] of none) check(r.max === 0, `nothing ${w} (${f(r.max)})`);
  // a tall frame keeps its places for the lights whose image can be in it, though brighter ones stand to its side
  const kept = await p.evaluate(() => {
    OESheen.setTier('low'); const cam = new THREE.PerspectiveCamera(55, 390 / 844, 0.1, 500); cam.position.set(0, 1.65, 0); cam.lookAt(0, 1, -12); cam.updateMatrixWorld(true);
    const shop = (x, y, k) => [x, y, 1.9, 0, -1, 2, 1.6, k, k, k, 1], G = OESheen.create({ levels: [{ at: [0, 0], r: 500, lights: [...Array.from({ length: 12 }, (_, i) => shop(-24 - i, 18, 0.9)), ...Array.from({ length: 5 }, (_, i) => shop(-8 + 4 * i, 40, 0.3))] }] });
    G.update(cam, 0.1, { night: 1, hour: 19 }); return G.slots.filter(s => s.e && Math.abs(s.e.x) < 9).length;
  });
  check(kept === 5, `a phone's tall frame has the lights before it among its own (${kept} of 5)`);
  // a phone's dry street has fewer lit than its places, its wet one all of them, and medium's as many on both
  const lit = await p.evaluate(() => {
    const shop = (x, y) => [x, y, 1.9, 0, -1, 2, 1.6, 0.6, 0.6, 0.6, 1], W = OEWeather.U.uOeWet, out = {};
    const cam = new THREE.PerspectiveCamera(55, 390 / 844, 0.1, 500); cam.position.set(0, 1.65, 0); cam.lookAt(0, 1, -12); cam.updateMatrixWorld(true);
    for (const tier of ['low', 'medium']) {
      OESheen.setTier(tier); const G = OESheen.create({ levels: [{ at: [0, 0], r: 500, lights: Array.from({ length: 16 }, (_, i) => shop(-3 + 2 * (i % 4), 20 + 5 * (i >> 2))) }] });
      out[tier] = [0, 1, 0].map(w => { W.value = w; for (let i = 0; i < 30; i++) G.update(cam, 0.1, { night: 1, hour: 19 }); return OESheen.uniforms.uSheenC.value.filter(c => c.w > 0).length; });
    }
    W.value = 0; return { ...out, count: OESheen.COUNT };
  });
  check(lit.low[1] === lit.count.low && lit.low[0] < lit.low[1] && lit.low[0] >= 5 && lit.low[2] === lit.low[0], `a phone's wet street keeps every light, and its dry one no more than are seen (dry, wet, dry again: ${lit.low})`);
  check(lit.medium.every(n => n === lit.count.medium), `medium has all of its own on both (${lit.medium})`);
  // a signal's red and a braking car's lamps are among them, and go as they do
  const red = await p.evaluate(() => {
    OESheen.setTier('low'); const cam = new THREE.PerspectiveCamera(55, 1.6, 0.1, 500); cam.position.set(0, 1.65, 0); cam.lookAt(0, 1, -12); cam.updateMatrixWorld(true);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([3, 5, -25]), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array([0.3, 0.02, 0.01]), 3));
    const car = { x: -2, y: 14, z: 0, h: 0, half: 2.2, line: 1, brk: 1 }, live = [car], G = OESheen.create({ signals: () => ({ geometry: g }), cars: () => live });
    const go = () => { for (let i = 0; i < 20; i++) G.update(cam, 0.1, { night: 1 }); return G.slots.map((s, i) => [s.e, OESheen.uniforms.uSheenC.value[i]]).filter(([e, c]) => e && c.w > 0); };
    const on = go(), tail = on.find(([e]) => e.x < 0), sig = on.find(([e]) => e.x > 0), out = { n: on.length, sig: sig && sig[1].x / sig[1].y, tail: tail && tail[1].x, at: tail && tail[0].y };
    car.brk = 0; const off = go().find(([e]) => e.x < 0); out.eased = off && off[1].x; g.attributes.color.array.fill(0); live.length = 0; out.gone = go().length; return out;
  });
  check(red.n === 2 && red.sig > 5 && Math.abs(red.at - 11.75) < 0.1 && red.eased < red.tail * 0.5 && red.gone === 0, `a red signal and a braking car's tail, and neither once they are off (${JSON.stringify(red)})`);
  // the grain, numbered as the crossing's own cells are (L113): 4096 of them, and how many values they take; and a wide streak's flank, past
  // where the grain ends, where it falls away and never steps
  const grain = await p.evaluate(() => {
    const R = new THREE.WebGLRenderer(), T = new THREE.WebGLRenderTarget(64, 64, { type: THREE.FloatType }), S = new THREE.Scene(), px = new Float32Array(64 * 64 * 4), out = {};
    const m = new THREE.ShaderMaterial({ uniforms: { o: { value: new THREE.Vector2() } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform vec2 o; ${OESheen.NOISE} void main() { gl_FragColor = vec4(oeSheenH(floor(gl_FragCoord.xy) + o)); }` });
    S.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); R.setRenderTarget(T);
    for (const [n, x, y] of [['origin', 0, 0], ['crossing', 6150, 16700]]) { m.uniforms.o.value.set(x, y); R.render(S, new THREE.Camera()); R.readRenderTargetPixels(T, 0, 0, 64, 64, px); out[n] = new Set(Array.from({ length: 4096 }, (_, i) => Math.round(px[i * 4] * 1e4))).size; }
    R.dispose(); return out;
  });
  check(grain.crossing > 2000 && grain.origin > 2000, `the wet grain is no pattern at the crossing (${grain.crossing} values in 4096 cells, ${grain.origin} at the origin)`);
  const flank = await run({ tier: 'low', rough: 0.25, flank: true }, 'SHOP');
  check(flank.flank < 0.12, `a streak has no edge (its steepest step in 10 cm is ${(flank.flank * 100).toFixed(1)} % of its middle)`);
  const late = await run({ hour: 23.9 }, 'SHOP');
  check(late.on < shop.on * 0.3, `the shop fronts' gleam goes as they shut (${f(late.on)} at 23:54, ${f(shop.on)} at 19:00)`);
  check(shop.samplers === 0, `no texture of its own (${shop.samplers})`);
  // every ground the rain wets is wetted as ground: a level's paving, by its mark, and the paint on it (L112)
  const wetted = await p.evaluate(() => {
    const how = (o, d) => { const m = new THREE.MeshStandardMaterial(o); Object.assign(m.userData, d); return OEWeather.dressOf(m, new THREE.Mesh(new THREE.BufferGeometry(), m)); };
    return { paving: how({}, { paving: true }), paint: how({ transparent: true, depthWrite: false }, { paving: true, oeDecal: true }), wall: how({}, {}), glass: how({ transparent: true }, {}) };
  });
  check([wetted.paving, wetted.paint].every(w => w && +w[0].puddles > 0 && w[0].gloss == null), `the rain wets a level's paving and its paint as ground, with puddles (${JSON.stringify([wetted.paving, wetted.paint].map(w => w && w[1]))})`);
  check(wetted.wall && !wetted.wall[0].puddles && !wetted.glass, 'and a wall as a wall, and glass not at all');
  // a white bar stays white in the rain: what is left of it wet, beside what is left of asphalt, as a decal and as the ground's
  // own shader tells it, on the film alone (a phone) and under the mirror's hold-down at night (a desktop)
  const bars = await p.evaluate(() => {
    const R = new THREE.WebGLRenderer(); R.setSize(64, 64);
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100); cam.position.set(0, 6, 0); cam.lookAt(0, 0, -0.01); cam.updateMatrixWorld(true);
    const T = new THREE.WebGLRenderTarget(64, 64, { type: THREE.FloatType }), px = new Float32Array(64 * 64 * 4), U = OEWeather.U;
    for (const k of ['uOeWind', 'uOeOccBox', 'uOeOccTilt', 'uOeTrailBox']) if (U[k] && !U[k].value) U[k].value = new THREE.Vector4(); // (what the weather sets once it runs)
    const mean = (kind, wet, tier) => {
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), o = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), m);
      m.userData.paving = true; if (kind === 'decal') m.userData.oeDecal = true;
      const how = kind === 'ground' ? { ...OEWeather.dressOf(m, o)[0], sealed: 'barK' } : OEWeather.dressOf(m, o)[0];
      if (kind === 'ground') m.userData.oeSealed = 'barK';
      m.onBeforeCompile = sh => { if (kind === 'ground') sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat barK = 1.0;'); OEWeather.patch(sh, how); };
      m.customProgramCacheKey = () => kind;
      const M = OEMirror.create({ U: { uNight: { value: 1 } } }, R, cam, { tier }); M.patch(m);
      M.uniforms.uMirrorOn.value = 1; M.uniforms.uWetM.value = wet; U.uOeWet.value = wet;
      const S = new THREE.Scene(); S.add(o, new THREE.HemisphereLight(0xffffff, 0xffffff, 1)); R.setRenderTarget(T); R.render(S, cam);
      R.readRenderTargetPixels(T, 0, 0, 64, 64, px); let s = 0; for (let i = 1; i < px.length; i += 4) s += px[i]; m.dispose(); return s / 4096;
    };
    const out = {}; for (const tier of ['low', 'high']) for (const k of ['asphalt', 'decal', 'ground']) out[`${tier} ${k}`] = +(mean(k, 1, tier) / mean(k, 0, tier)).toFixed(3);
    U.uOeWet.value = 0; R.dispose(); return out;
  });
  for (const tier of ['low', 'high']) for (const k of ['decal', 'ground']) check(bars[`${tier} ${k}`] > 0.7 && bars[`${tier} asphalt`] < 0.65, `a white bar stays white in the rain, ${tier}, ${k === 'decal' ? "a level's paint" : "the ground's own"} (${bars[`${tier} ${k}`]} of its dry light; asphalt keeps ${bars[`${tier} asphalt`]})`);
  await b.close();
  process.exitCode = fails ? 1 : 0;
})();
