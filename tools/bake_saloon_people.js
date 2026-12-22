// The people seated in the trains' saloons (trains.js saloon), baked from the crowd's own cast: a few of the Rocketbox
// walkers (cities/shibuya/city.json game.crowd.cast), each made as the crowd makes a real walker (people.js person, their character's own clothes),
// seated as the crowd seats them (rig.animate 'sit'), and drawn from three sides, the front, three-quarters and the back,
// lit from above as a saloon's lamps light them, into an atlas the saloon samples on the bench places (docs/RAIL.md
// "The people in the saloons"). The page renders the cells (floats, linear); tools/bake_saloon_people.py downsamples them,
// takes them to sRGB, bleeds the colour into the clear texels round each figure (so a far mipmap has no dark fringe) and
// writes web/assets/vehicles/saloon_people.webp and its layout.
//   PORT=8800 xvfb-run -a node tools/bake_saloon_people.js [out.json]
const { chromium } = require('playwright');
const fs = require('fs');

// the cast: three women and three men of the walkers, business and casual
const CAST = ['R_Female_Adult_08_f016', 'R_Business_Male_06_m008', 'R_Business_Female_01_f005', 'R_Male_Adult_06', 'R_Female_Adult_13_f012', 'R_Male_Adult_02_shoulderbag'];
const VIEWS = [0, Math.PI / 4, Math.PI]; // (the front, three-quarters, the back: the figure turned before a fixed camera)
const CELL = { w: 0.5, h: 1.4, px: 2 * 72, py: 2 * 200 };
const SEAT = 0.43; // (the benches' cushion over the floor, m: trains.js saloon) // (metres a cell covers, from the floor; texels drawn, twice the atlas's)

(async () => {
  const out = process.argv[2] || '/tmp/saloon_people.json';
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.peopleLib && window.OEPeople', null, { timeout: 600000 });
  const cells = await p.evaluate(async ({ CAST, VIEWS, CELL, SEAT }) => {
    const g = window.__game, lib = g.peopleLib, R = g.renderer;
    for (const n of CAST) await lib.require(n);
    const scene = new THREE.Scene();
    // the saloon's light: the two lines of lamps overhead, a little in front of a seated person, and the white walls' and
    // the ceiling's light all round
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.6));
    const key = new THREE.DirectionalLight(0xfffaf2, 2.6); key.position.set(0.2, 3, 1.2); scene.add(key);
    const cam = new THREE.OrthographicCamera(-CELL.w / 2, CELL.w / 2, CELL.h, 0, 0.1, 20);
    cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
    const rt = new THREE.WebGLRenderTarget(CELL.px, CELL.py, { type: THREE.FloatType });
    const res = [], was = R.getClearAlpha(), wasC = R.getClearColor(new THREE.Color());
    for (let i = 0; i < CAST.length; i++) {
      // (as the crowd makes a real walker: their character's own clothes, at the crowd's own scale, people.js randomLook: a
      // woman 0.885 to 0.945, a man 0.94 to 1.0: a woman's middle, a man's least, which seats his head's top at 1.38 m)
      const look = { character: CAST[i], pattern: null, scale: /Female/.test(CAST[i]) ? 0.915 : 0.94 };
      const r = OEPeople.person(lib, look);
      // (seated on the bench as it is, its cushion 0.43 m over the floor, trains.js saloon: the hip joint just over it, the
      // feet on the floor. Without it a chair's height, and the people sat high in the windows)
      r.seatH = SEAT;
      for (let k = 0; k < 12; k++) r.animate(0.1, 0, 'sit', 1 + k * 0.1);
      scene.add(r.root);
      // which way the seated figure faces: its knees are ahead of its head
      r.root.rotation.y = 0; r.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(r.root), hp = new THREE.Vector3();
      (r.head || r.root).getWorldPosition(hp);
      const ahead = (box.min.z + box.max.z) / 2 > hp.z ? 0 : Math.PI;
      const row = [];
      for (const v of VIEWS) {
        r.root.rotation.y = ahead + v; r.root.position.set(0, 0, 0); r.root.updateMatrixWorld(true);
        R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(null);
        const px = new Float32Array(CELL.px * CELL.py * 4);
        R.readRenderTargetPixels(rt, 0, 0, CELL.px, CELL.py, px);
        let s = ''; const u8 = new Uint8Array(px.buffer); for (let q = 0; q < u8.length; q += 8192) s += String.fromCharCode.apply(null, u8.subarray(q, q + 8192));
        row.push(btoa(s));
      }
      // (where the seated figure is, over the floor: its head's joint and its top, checked against a seated person's, about
      // 1.28 m to the head's top for a woman and 1.34 m for a man; tools/bake_saloon_people.py fails one outside 1.22 to 1.40)
      r.root.rotation.y = ahead; r.root.updateMatrixWorld(true);
      const hb = new THREE.Box3().setFromObject(r.root), hd = new THREE.Vector3(); (r.head || r.root).getWorldPosition(hd);
      scene.remove(r.root);
      res.push({ character: CAST[i], views: row, head_m: +hd.y.toFixed(3), top_m: +hb.max.y.toFixed(3), scale: look.scale });
    }
    R.setClearColor(wasC, was);
    return res;
  }, { CAST, VIEWS, CELL, SEAT });
  fs.writeFileSync(out, JSON.stringify({ cell: CELL, views: ['front', 'three-quarter', 'back'], cast: cells }));
  console.log(`baked ${cells.length} people, ${VIEWS.length} views each: ${out}`);
  await b.close();
})();
