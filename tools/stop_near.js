// Nothing that hangs in the stopped air fills the frame, however near the lens it comes (web/game/stopfx.js oeNear).
// The first-minute session's stills of the opening film on a phone: a handbill half a metre off the film's camera,
// grey and blocky over a fifth of the frame (December 2026). What hangs is placed round the player, and a film's or a
// print's camera stands anywhere, so the rule is the material's, for every camera that draws it.
// A bare page (three.js and stopfx.js only, its own renderer and camera, at the screen's size) sets one of each thing
// that hangs (the handbill, a ginkgo leaf, a pigeon) square to the lens at each of DISTS metres, in three turns, draws
// it alone on a plain ground and counts the pixels it covers. Fails when any covers more than LIMIT of the frame
// (default 0.1: a handbill full size at 2 m covers 8%), at either field of view (the story's 55 degrees and a long lens's 20).
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/stop_near.js [WxH, 390x844]
const { chromium } = require('playwright');
const [,, size = '390x844'] = process.argv;
const LIMIT = +(process.env.LIMIT || 0.1), DISTS = (process.env.DISTS || '0.2,0.35,0.5,0.8,1.2,2,3,5,8').split(',').map(Number);
const PORT = process.env.PORT || 8800, ROOT = `http://localhost:${PORT}/`;
const PAGE = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000">
<script type="importmap">{"imports": {"three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/"}}</script>
<script type="module">
import * as T from 'three';
import { GLTFLoader } from './gltf.js';
window.THREE = Object.assign({}, T, { GLTFLoader });
await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'game/stopfx.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.5));
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 500); camera.position.set(0, 1.6, 0); camera.lookAt(0, 1.6, -10); camera.updateMatrixWorld();
const fx = OEStopFX.create({ THREE, world: scene, audio: () => null, sound: () => false });
fx.air(new THREE.Vector3(0, 0, 0));
for (let i = 0; i < 400 && !fx.groups().length; i++) { await new Promise(r => setTimeout(r, 50)); fx.tick(0.016, 1, new THREE.Vector3(0, 0, 0)); }
window.__near = { fx, renderer, scene, camera, ready: fx.groups().length > 0 };
</script>`;
(async () => {
  const [w, h] = size.split('x').map(Number);
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ args });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.route(ROOT + '__stop_near.html', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto(ROOT + '__stop_near.html');
  await p.waitForFunction(() => window.__near, null, { timeout: 120000 });
  if (!(await p.evaluate(() => window.__near.ready))) { console.log('FAIL stop_near: the stopped air never came (stop.glb)', errs.join(' ')); process.exit(1); }
  const rows = await p.evaluate(({ DISTS }) => {
    const { fx, renderer, scene, camera } = window.__near, [leaves, birds] = fx.groups(), THREE = window.THREE;
    scene.traverse(o => { if (o.isPoints) o.visible = false; });
    const kinds = [['handbill', leaves.children[2], 0.46], ['leaf', leaves.children[0], 0.115], ['pigeon', birds.children[0], 1.35]];
    const all = [...leaves.children, ...birds.children], gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), out = [];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), fwd = new THREE.Vector3();
    const turns = [new THREE.Euler(0, 0, 0), new THREE.Euler(Math.PI / 2, 0, 0), new THREE.Euler(0, Math.PI / 2, 0)];
    for (const fov of [55, 20]) {
      camera.fov = fov; camera.updateProjectionMatrix(); camera.getWorldDirection(fwd);
      for (const [name, mesh, s] of kinds) {
        all.forEach(m => { m.visible = m === mesh; m.material.opacity = 1; });
        const count = mesh.count; mesh.count = 1;
        for (const d of DISTS) {
          let worst = 0;
          for (const e of turns) {
            P.copy(camera.position).addScaledVector(fwd, d).sub(leaves.parent.position);
            M.compose(P, Q.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(e)), S.setScalar(s)); mesh.setMatrixAt(0, M); mesh.instanceMatrix.needsUpdate = true;
            renderer.render(scene, camera); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] > 6) n++;
            worst = Math.max(worst, n / (W * H));
          }
          out.push({ fov, name, d, share: +worst.toFixed(4) });
        }
        mesh.count = count;
      }
    }
    return out;
  }, { DISTS });
  const over = rows.filter(r => r.share > LIMIT);
  for (const fov of [55, 20]) for (const k of ['handbill', 'leaf', 'pigeon']) console.log(`  ${fov}° ${k.padEnd(9)} ${rows.filter(r => r.fov === fov && r.name === k).map(r => `${r.d} m ${(r.share * 100).toFixed(1)}%`).join(' · ')}`);
  if (errs.length) console.log('page errors:', errs.join(' | '));
  if (over.length) { console.log(`FAIL stop_near (${size}): ${over.length} placings of a thing that hangs cover more than ${(LIMIT * 100).toFixed(0)}% of the frame, the most ${over.sort((a, b) => b.share - a.share).slice(0, 3).map(r => `${r.name} at ${r.d} m (${r.fov}°) ${(r.share * 100).toFixed(1)}%`).join(', ')}`); process.exit(1); }
  console.log(`ok   stop_near (${size}): nothing that hangs covers more than ${(LIMIT * 100).toFixed(0)}% of the frame from 0.2 m out, at 55° and 20° (the most ${(rows.reduce((m, r) => Math.max(m, r.share), 0) * 100).toFixed(1)}%)`);
  await b.close();
})();
