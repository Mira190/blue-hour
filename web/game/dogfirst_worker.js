// The puppy alone, before the street is there (dogfirst.js): drawn on a thread of his own, so that the build of the town
// on the page's never holds him. A worker has no import map, so three's own addons are read as text and their bare names
// put to addresses. Metres; he stands at the origin and the lens before him on +z.
let T, scene, cam, ren, mix, root, cur, last = 0, over = null, touched = 0, stroke = 0;
let yaw = -1.2, aim = -1.2; // (rad about y: at -PI/2 his nose is to the lens, as the model faces +x)
const acts = {}, FRONT = -Math.PI / 2, gaps = [], IDLES = ['tilt', 'pant', 'yawn', 'pant', 'shake', 'pant', 'bow'];
let idleN = 0, idleAt = 5;
const text = async (u, names) => {
  let s = await (await fetch(u)).text();
  for (const k in names) s = s.split(`'${k}'`).join(`'${names[k]}'`);
  return URL.createObjectURL(new Blob([s], { type: 'text/javascript' }));
};
function play(name, once) {
  const a = acts[name]; if (!a || a === cur) return;
  a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat); a.clampWhenFinished = true; a.play();
  if (cur) a.crossFadeFrom(cur, 0.18); cur = a;
}
async function start(m) {
  const B = m.base, three = B + 'vendor/three/three.module.min.js', A = B + 'vendor/three/addons/';
  const pup = fetch(B + 'assets/animals/akita_pup.glb').then(r => { if (!r.ok) throw new Error('puppy ' + r.status); return r.arrayBuffer(); });
  const loader = Promise.all([text(A + 'utils/BufferGeometryUtils.js', { three }), text(A + 'utils/SkeletonUtils.js', { three })])
    .then(([g, k]) => text(A + 'loaders/GLTFLoader.js', { three, '../utils/BufferGeometryUtils.js': g, '../utils/SkeletonUtils.js': k })).then(u => import(u));
  const [t, L, M, bytes] = await Promise.all([import(three), loader, import(A + 'libs/meshopt_decoder.module.js'), pup]);
  T = t;
  const gl = new L.GLTFLoader(); gl.setMeshoptDecoder(M.MeshoptDecoder);
  const g = await gl.parseAsync(bytes, B);
  ren = new T.WebGLRenderer({ canvas: m.canvas, antialias: true, alpha: true });
  ren.toneMapping = T.ACESFilmicToneMapping; ren.shadowMap.enabled = true;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, 0.05, 20); size(m);
  scene.add(new T.HemisphereLight(0xc4ccff, 0x8a6250, 2));
  const key = new T.DirectionalLight(0xffdfba, 2.8); key.position.set(0.7, 1.6, 2); key.castShadow = true;
  key.shadow.mapSize.set(512, 512); key.shadow.radius = 5; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.6, bottom: -0.6, near: 0.5, far: 5 });
  const rim = new T.DirectionalLight(0xff9ac8, 1.1); rim.position.set(-1.5, 1, -1.5);
  // (from the lens's side, a third of the key: without it a brown band stood beside his eye between the key and the rim, and his cheek looked hollow)
  const fill = new T.DirectionalLight(0xffe6d0, 1); fill.position.set(-0.6, 0.5, 2);
  const floor = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShadowMaterial({ opacity: 0.4 })); floor.rotation.x = FRONT; floor.receiveShadow = true;
  root = g.scene; root.traverse(o => { if (o.isMesh) { o.castShadow = !/guard|whisker/i.test(o.name + (o.material.name || '')); o.receiveShadow = true; o.frustumCulled = false; } });
  scene.add(key, fill, rim, floor, root);
  mix = new T.AnimationMixer(root); for (const a of g.animations) acts[a.name] = mix.clipAction(a);
  mix.addEventListener('finished', () => { if (!over) play('pant'); });
  play('pant'); frame();
}
function size(m) {
  ren.setPixelRatio(m.dpr); ren.setSize(m.w, m.h, false);
  const tall = m.w < m.h; cam.aspect = m.w / m.h; cam.fov = tall ? 40 : 30;
  cam.position.set(0, 0.36, 1.5); cam.lookAt(0, 0.25, 0); cam.updateProjectionMatrix();
}
// to where the game's lens is, seen from him: [the lens from him, its quaternion, its angle, his own turn], all in the game's world.
// Only how the two stand to each other is seen, so he turns and the lens draws straight up to its place
function handOver(m) {
  const o = new T.Vector3(...m.at), phi = Math.atan2(o.x, o.z), back = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -phi);
  const turn = m.turn - phi, d = Math.atan2(Math.sin(turn - yaw), Math.cos(turn - yaw));
  over = { t: 0, p0: cam.position.clone(), q0: cam.quaternion.clone(), f0: cam.fov, y0: yaw, p1: o.applyQuaternion(back), q1: back.multiply(new T.Quaternion(...m.q)), f1: m.fov, y1: yaw + d };
  play('idle');
}
function frame() {
  const now = performance.now(), dt = Math.min(0.1, (now - (last || now)) / 1000);
  if (last) gaps.push(now - last); last = now;
  if (over) {
    over.t = Math.min(1, over.t + dt / 0.6); const k = over.t * over.t * (3 - 2 * over.t);
    cam.position.lerpVectors(over.p0, over.p1, k); cam.quaternion.slerpQuaternions(over.q0, over.q1, k); cam.fov = over.f0 + (over.f1 - over.f0) * k; cam.updateProjectionMatrix();
    yaw = over.y0 + (over.y1 - over.y0) * k;
    if (over.t === 1 && !over.said) { over.said = true; postMessage({ over: 1 }); }
  } else {
    yaw += (aim - yaw) * Math.min(1, dt * 5);
    if (now - touched > 2500) aim += (FRONT + 0.3 - aim) * Math.min(1, dt * 1.5); // (left alone he looks back to you)
    if ((idleAt -= dt) < 0) { idleAt = 4 + Math.random() * 3; if (now - touched > 2500) play(IDLES[idleN++ % IDLES.length], true); }
  }
  root.rotation.y = yaw; mix.update(dt); ren.render(scene, cam);
  if (gaps.length === 1) postMessage({ first: 1 });
  requestAnimationFrame(frame);
}
onmessage = e => {
  const m = e.data;
  if (m.canvas) { start(m).catch(err => postMessage({ err: String(err && err.message || err) })); return; }
  if (m.gaps) { postMessage({ gaps }); return; }
  if (!root) return;
  if (m.w) size(m);
  else if (m.at && m.q) handOver(m);
  else if (over) return;
  else if (m.tap) { touched = performance.now(); play('bark', true); }
  else if (m.x != null) {
    touched = performance.now(); aim = FRONT + 0.15 + m.x * 0.8;
    if (m.down && (stroke += m.d) > 0.4) { stroke = 0; play('wag', true); } // (stroked: d in widths of the screen)
  }
};
if (typeof requestAnimationFrame !== 'function') self.requestAnimationFrame = f => setTimeout(f, 16);
