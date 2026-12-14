// A far tower at night is a lit body banded by floor, never a checkerboard (web/farcity.js, issue 281).
// The review of the far skyline's night (December 2026): every far tower read as the same grey-blue checkerboard of pixel
// squares, its floors and its runs along them grouped to a pixel and each cell lit or dark at random. A photograph of the
// skyline at night from SHIBUYA SKY has its towers as soft lit bodies with fine horizontal bands. So the rule is the
// material's, at every distance a storey is under two pixels.
// A bare page (three.js and farcity.js only, its own renderer and camera, at the screen's size) stands TOWERS far towers
// of PLATEAU's sizes 4 to 6 km off, at 21:00, and looks at them from 420 m up, as the helicopter does. It draws them twice:
// lit, and once more with each tower in its own flat colour (its seed), so that a pair of pixels is counted only inside
// one tower's face. Over every such pair it sums the light's change between neighbours across (along a floor) and
// between neighbours up (from floor to floor), each over the light. Bands change from floor to floor and not along it;
// cells change both ways. Fails when the change across is over LIMIT (0.35) of the change up, or when the towers are
// unlit (their mean light under a floor, a sign the page drew nothing).
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/far_bands.js [WxH, 1440x900]
const { chromium } = require('playwright');
const [,, size = '1440x900'] = process.argv;
const LIMIT = +(process.env.LIMIT || 0.35), STRIPES = +(process.env.STRIPES || 0.1), TOWERS = +(process.env.TOWERS || 40);
const PORT = process.env.PORT || 8800, ROOT = `http://localhost:${PORT}/`;
const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">
<script type="importmap">{"imports": {"three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/"}}</script>
<script type="module">
import * as T from 'three';
window.THREE = Object.assign({}, T);
await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'farcity.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
// farcity.bin's records (decode): n, then each [k, seed, h*10, g*10, ring of k points (x2, y2) in half metres], tallest first
const N = ${TOWERS}, recs = [];
let r = 7;
const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < N; i++) {
  const a = -0.5 + (i % 10) * 0.11 + rnd() * 0.04, d = 4000 + Math.floor(i / 10) * 600 + rnd() * 300;
  const cx = Math.sin(a) * d, cy = Math.cos(a) * d, w = 30 + rnd() * 30, dp = 30 + rnd() * 30;
  recs.push({ h: 120 + rnd() * 120, g: 0, seed: Math.floor(rnd() * 256), ring: [[cx - w / 2, cy - dp / 2], [cx + w / 2, cy - dp / 2], [cx + w / 2, cy + dp / 2], [cx - w / 2, cy + dp / 2]] });
}
recs.sort((p, q) => q.h - p.h);
const buf = new ArrayBuffer(4 + recs.length * (6 + 4 * 4)), dv = new DataView(buf);
dv.setUint32(0, recs.length, true);
let o = 4;
for (const q of recs) {
  dv.setUint8(o, 4); dv.setUint8(o + 1, q.seed); dv.setUint16(o + 2, Math.round(q.h * 10), true); dv.setInt16(o + 4, Math.round(q.g * 10), true); o += 6;
  for (const [x, y] of q.ring) { dv.setInt16(o, Math.round(x * 2), true); dv.setInt16(o + 2, Math.round(y * 2), true); o += 4; }
}
const U = { uNight: { value: 1 }, uHour: { value: 21 } };
const far = OEFarCity.create({ bin: buf, meta: { centre: [0, 0] }, cards: null }, { U });
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
scene.add(far.group);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 20000);
camera.position.set(0, 420, 0); camera.lookAt(0, 150, -5000); camera.updateMatrixWorld();
far.update(camera);
// each tower in its own flat colour: its seed (aFc.z, thousandths) in red and green
const id = new THREE.ShaderMaterial({
  vertexShader: 'attribute vec4 aFc; varying float vS; void main() { vS = aFc.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying float vS; void main() { float s = floor(vS + 0.5); gl_FragColor = vec4(mod(s, 256.0) / 255.0, floor(s / 256.0) / 255.0, 1.0, 1.0); }' });
const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
const read = () => { const p = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
renderer.render(scene, camera); const lit = read();
scene.overrideMaterial = id; renderer.render(scene, camera); const ids = read(); scene.overrideMaterial = null;
const L = i => 0.2126 * lit[i] + 0.7152 * lit[i + 1] + 0.0722 * lit[i + 2], same = (i, j) => ids[i + 2] && ids[j + 2] && ids[i] === ids[j] && ids[i + 1] === ids[j + 1];
let across = 0, up = 0, sum = 0, n = 0, face = 0, stripe = 0;
for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
  const i = 4 * (y * W + x), r = i + 4, u = i + 4 * W;
  if (!ids[i + 2]) continue;
  face++; sum += L(i);
  if (same(i, r) && same(i, u)) { across += Math.abs(L(r) - L(i)); up += Math.abs(L(u) - L(i)); n++; const a = L(i) + 6, c = L(u) + 6; if (Math.max(a, c) > 2 * Math.min(a, c)) stripe++; }
}
window.__far = { stripe: stripe / Math.max(n, 1), across: across / Math.max(n, 1), up: up / Math.max(n, 1), mean: sum / Math.max(face, 1), face, pairs: n, W, H };
</script>`;
(async () => {
  const [w, h] = size.split('x').map(Number);
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ args });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.route(ROOT + '__far_bands.html', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto(ROOT + '__far_bands.html');
  try { await p.waitForFunction(() => window.__far, null, { timeout: 120000 }); }
  catch (e) { console.log(`FAIL far_bands ${size}: the page drew nothing (${errs.join(' ') || e.message})`); await b.close(); process.exit(1); }
  const r = await p.evaluate(() => window.__far);
  await b.close();
  const ratio = r.across / Math.max(r.up, 1e-6);
  const line = `${size}: across a floor ${r.across.toFixed(2)}, up the floors ${r.up.toFixed(2)}, ${ratio.toFixed(2)} of it (at most ${LIMIT}); floor to floor over 2 to 1 at ${(100 * r.stripe).toFixed(1)}% of pairs (at most ${100 * STRIPES}%); the towers' mean light ${r.mean.toFixed(1)} of 255 over ${r.face} pixels, ${r.pairs} pairs`;
  if (r.face < 2000 || r.pairs < 1000) { console.log(`FAIL far_bands ${size}: too little of the towers drawn to judge (${r.face} pixels; ${errs.join(' ')})`); process.exit(1); }
  if (r.mean < 3) { console.log(`FAIL far_bands ${line}: the towers are unlit`); process.exit(1); }
  if (ratio > LIMIT) { console.log(`FAIL far_bands ${line}: a far tower is a checkerboard of lit and dark cells, not a body banded by floor (web/farcity.js, issue 281)`); process.exit(1); }
  if (r.stripe > STRIPES) { console.log(`FAIL far_bands ${line}: a far tower is a barcode of wholly lit and wholly dark floors, not a body of mid-toned floors (web/farcity.js, issue 281)`); process.exit(1); }
  console.log(`ok   far_bands ${line}`);
})();
