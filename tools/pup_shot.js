// The puppy looked at by himself (blender/build_pup.py): web/assets/animals/akita_pup.glb through the page's own loader
// (web/gltf.js), drawn as companion.js draws an animal, on a street's grey. Not the street's own light: for that, the
// game with him in the adult's place (PUP=1 of tools/pup_street.js).
//   node tools/pup_shot.js [out.png]        (serve web/ on PORT, 8800)
//   VIEWS=front,three,side,back,above,face,...  LIGHT=dusk|night|day|graze  CLIP=idle AT=0.3  MODEL=akita  SIZE=520  LEAN=1 (a phone's index)
//   MARK=Mouth: what is of that material is drawn magenta, and how many pixels of it each view shows is printed (a shut mouth: none)
//   EYES=0.3 (looks aside), JAW=0.4, LID=1.2, EAR=0.3: a bone turned by hand
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8800, out = process.argv[2] || '/tmp/pup.png';
const O = { views: (process.env.VIEWS || 'front,three,side,back,above,face').split(','), light: process.env.LIGHT || 'dusk', clip: process.env.CLIP || 'idle', at: (process.env.AT || '0').split(',').map(Number), model: process.env.MODEL || 'akita_pup',
  size: +process.env.SIZE || 520, lean: !!process.env.LEAN, eyes: +process.env.EYES || 0, jaw: +process.env.JAW || 0, lid: +process.env.LID || 0, ear: +process.env.EAR || 0, cols: +process.env.COLS || 3, mark: process.env.MARK || '' };
const PAGE = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c style="display:block"></canvas>
<script src="./game/companion.js"></script>
<script type="importmap">{"imports": {"three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/"}}</script>
<script type="module">
import * as THREE from 'three';
window.THREE = THREE;
const O = ${JSON.stringify(O)};
const { GLTFLoader } = await import('./gltf.js');
const n = O.views.length * O.at.length, cols = Math.min(O.cols, n), S = O.size, rows = Math.ceil(n / cols);
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: !O.lean, preserveDrawingBuffer: true });
R.setSize(cols * S, rows * S); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.setScissorTest(true); R.shadowMap.enabled = true;
const g = await new GLTFLoader().loadAsync('./assets/animals/' + O.model + '.glb'), m = g.scene, B = {};
m.traverse(o => { if (o.isBone) B[o.name] = o; if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = !/Guard/.test(o.name); 
  o.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\\n\\ttotalEmissiveRadiance += diffuseColor.rgb * ' + (O.light === 'day' ? '0.0' : '0.3') + ';'); };
  if (/whisker/i.test(o.material.name)) OECompanion.thin(o);
  if (O.mark && new RegExp(O.mark).test(o.material.name)) o.material = new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false }); });
const seen = {};
if (O.lean) { const L = await (await fetch('./assets/animals/' + O.model + '.lod.json')).json(); for (const p of Object.values(L.parts)) m.traverse(o => { if (o.isMesh && o.geometry.attributes.position.count === p.vertices) { const b = Uint8Array.from(atob(p.index), c => c.charCodeAt(0)).buffer; o.geometry.setIndex(new THREE.BufferAttribute(p.bits === 16 ? new Uint16Array(b) : new Uint32Array(b), 1)); } }); }
const scene = new THREE.Scene(); scene.add(m);
const L = { graze: [0x2c4078, 0x6a70a8, 0x3a2430, 0.5, 0xffe6c8, 2.8], dusk: [0x3a3f4c, 0x8fa3c8, 0x4a3a34, 1.1, 0xffe2c0, 1.6], night: [0x14161f, 0x5a6a94, 0x2a2226, 0.8, 0xffc890, 1.0], day: [0xa9b6c4, 0xdfe9f5, 0x8a8074, 1.7, 0xfff2df, 2.6] }[O.light];
scene.background = new THREE.Color(L[0]); scene.add(new THREE.HemisphereLight(L[1], L[2], L[3]));
const key = new THREE.DirectionalLight(L[4], L[5]); key.position.set(...(O.light === 'graze' ? [2.2, 2.4, 1.9] : [1.5, 3, 2.2])); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.002;
Object.assign(key.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 0.1, far: 10 }); scene.add(key);
if (O.light === 'graze') { const q = new THREE.DirectionalLight(0xff3050, 2.2); q.position.set(-2.5, 1.4, -1.6); scene.add(q); }   // (a hard light from ahead and a red one behind: between them every hollow of the face shows)
if (O.light === 'night') { const p = new THREE.DirectionalLight(0xff4fa0, 0.9); p.position.set(-2, 1, -2); scene.add(p); }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.92 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const K = O.model === 'akita' ? 1.9 : 1;
const V = { front: [0, 1.45, 0.42, 0, 0.23, 0], three: [0.75, 1.45, 0.50, 0, 0.22, 0], side: [1.57, 1.45, 0.34, 0.02, 0.23, 0], back: [2.75, 1.5, 0.75, 0, 0.22, 0], above: [3.14, 2.6, 1.7, 0, 0.24, 0, 30], face: [0.12, 0.72, 0.42, 0.17, 0.345, 0], face34: [0.7, 0.72, 0.42, 0.15, 0.345, 0], faceside: [1.57, 0.72, 0.38, 0.16, 0.35, 0], low: [0.35, 1.3, 0.12, 0, 0.22, 0], close: [0.25, 0.42, 0.38, 0.2, 0.345, 0], rump: [3.14, 1.4, 0.45, 0, 0.23, 0], mouth: [0.3, 0.42, 0.24, 0.19, 0.30, 0], under: [0.0, 0.5, 0.12, 0.17, 0.29, 0], eye: [0.42, 0.24, 0.37, 0.215, 0.35, 0.03 * -1] };
const mix = new THREE.AnimationMixer(m), c = g.animations.find(a => a.name === O.clip); if (c) mix.clipAction(c).play();
const q = new THREE.Quaternion(), T = (b, ax, a) => { if (B[b] && a) B[b].quaternion.multiply(q.setFromAxisAngle(ax, a)); }, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
let i = 0, tri = 0;
for (const at of O.at) { mix.setTime(at * (c ? c.duration : 1) * 0.9999);
  T('eyeL', Y, O.eyes); T('eyeR', Y, O.eyes); T('jaw', Z, -O.jaw); T('earL', X, -O.ear); T('earR', X, O.ear); for (const s of 'LR') if (O.lid) { const a = 24 * Math.PI / 180 * (s === 'L' ? -1 : 1); T('lid' + s, new THREE.Vector3(Math.sin(a) * -1, 0, Math.cos(a)).set(Math.sin(-a), 0, Math.cos(a)), -O.lid); }
  for (const v of O.views) { const [a, d, h, x, y, z, f] = V[v], cam = new THREE.PerspectiveCamera(f || 28, 1, 0.02, 60), px = i % cols * S, py = (rows - 1 - Math.floor(i / cols)) * S; i++;
    cam.position.set((x + Math.cos(a) * d) * K, h * K, (z - Math.sin(a) * d) * K); cam.lookAt(x * K, y * K, z * K); R.setViewport(px, py, S, S); R.setScissor(px, py, S, S); R.render(scene, cam); tri = R.info.render.triangles;
    if (O.mark) { const gl = R.getContext(), b = new Uint8Array(S * S * 4); gl.readPixels(px, py, S, S, gl.RGBA, gl.UNSIGNED_BYTE, b); let k = 0; for (let j = 0; j < b.length; j += 4) if (b[j] > 200 && b[j + 1] < 60 && b[j + 2] > 200) k++; seen[v + '@' + at] = k; } } }
window.done = Object.assign({ tri, bones: Object.keys(B).length }, O.mark ? { seen } : {});
</script>`;
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const n = O.views.length * O.at.length, cols = Math.min(O.cols, n), p = await b.newPage({ viewport: { width: cols * O.size, height: Math.ceil(n / cols) * O.size } });
  p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300))); p.on('console', m => /error|warn/i.test(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 300)));
  const origin = `http://localhost:${PORT}`;
  await p.route(`${origin}/__pup.html*`, r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto(`${origin}/__pup.html`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.done, null, { timeout: 120000 });
  console.log(JSON.stringify(await p.evaluate(() => window.done)));
  await p.locator('#c').screenshot({ path: out }); await b.close(); console.log('wrote', out);
})().catch(e => { console.error(e); process.exit(1); });
