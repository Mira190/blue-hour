// The calico looked at by herself (blender/build_cat.py; docs/STRAY.md): web/assets/animals/calico.glb loaded with the
// page's own GLTFLoader (web/gltf.js), drawn as companion.js draws an animal (its whiskers thinned to a pixel, the little
// light of its own), in each of her clips at a moment of it, from the side, the front and three quarters, lit at dusk on
// a street's grey; and the guide's Akita beside her at the same scale, for her size. A grid of stills for the eye.
//   node tools/cat_shot.js [out.png]        (serve web/ on PORT, 8800)
const { chromium } = require('playwright');
const fs = require('fs');
const PORT = process.env.PORT || 8800;
const out = process.argv[2] || '/tmp/cat.png';
const CLIPS = (process.env.CLIPS || 'idle,walk,sit,eat,trot').split(',');
const W = 1500, H = 300 * CLIPS.length;
const PAGE = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#000">
<canvas id=c style="display:block"></canvas>
<script src="./game/companion.js"></script>
<script type="importmap">{"imports": {"three": "./vendor/three/three.module.min.js", "three/addons/": "./vendor/three/addons/"}}</script>
<script type="module">
import * as THREE from 'three';
window.THREE = THREE;
const { GLTFLoader } = await import('./gltf.js');
const { clone } = await import('three/addons/utils/SkeletonUtils.js');
const CLIPS = ${JSON.stringify(CLIPS)}, W = ${W}, H = ${H};
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
const cat = await new GLTFLoader().loadAsync('./assets/animals/calico.glb');
const dog = await new GLTFLoader().loadAsync('./assets/animals/akita.glb');
for (const g of [cat, dog]) g.scene.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true;
  o.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\\n\\ttotalEmissiveRadiance += diffuseColor.rgb * 0.3;'); };
  if (/whisker/i.test(o.material.name)) OECompanion.thin(o); });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a3f4c);
scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x4a3a34, 1.1));
const key = new THREE.DirectionalLight(0xffe2c0, 1.6); key.position.set(1.5, 3, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.1, far: 10 }); scene.add(key);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.92 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const cols = 5, cw = W / cols, rh = H / CLIPS.length;
const views = [[0, 1.25, 0.22, 30], [Math.PI / 2, 1.35, 0.24, 30], [Math.PI / 4, 1.25, 0.3, 30], [Math.PI * 0.85, 1.3, 0.3, 30]];
const why = [];
for (let r = 0; r < CLIPS.length; r++) {
  const name = CLIPS[r], m = clone(cat.scene); scene.add(m);
  const mix = new THREE.AnimationMixer(m), c = cat.animations.find(a => a.name === name);
  if (!c) { why.push('no clip ' + name); scene.remove(m); continue; }
  mix.clipAction(c).play(); mix.update(c.duration * 0.3); m.updateMatrixWorld(true);
  for (let k = 0; k < cols; k++) {
    const x = k * cw, y = (CLIPS.length - 1 - r) * rh;
    renderer.setViewport(x, y, cw, rh); renderer.setScissor(x, y, cw, rh);
    const cam = new THREE.PerspectiveCamera(30, cw / rh, 0.02, 50);
    if (k < 4) { const [a, d, h, ] = views[k]; cam.position.set(Math.cos(a) * d, h, -Math.sin(a) * d); cam.lookAt(-0.05, 0.17, 0); }
    else { // (beside the Akita: her size)
      const dm = clone(dog.scene); dm.position.set(0, 0, -0.6); scene.add(dm); const dmx = new THREE.AnimationMixer(dm); const dc = dog.animations.find(a => a.name === (name === 'eat' ? 'idle' : name)) || dog.animations[0]; dmx.clipAction(dc).play(); dmx.update(0.3);
      cam.position.set(0.3, 0.7, 2.4); cam.lookAt(0, 0.3, -0.3); renderer.render(scene, cam); scene.remove(dm); continue; }
    renderer.render(scene, cam);
  }
  scene.remove(m);
}
window.done = why;
</script>`;
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
  const origin = `http://localhost:${PORT}`;
  await p.route(`${origin}/__cat.html*`, r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto(`${origin}/__cat.html`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.done, null, { timeout: 240000 });
  console.log(await p.evaluate(() => window.done));
  await p.locator('#c').screenshot({ path: out });
  await b.close();
  console.log('wrote', out);
})().catch(e => { console.error(e); process.exit(1); });
