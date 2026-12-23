// Bodies on the ground (web/game/grounding.js; docs/LOOK.md "Bodies on the ground"), on a page of its own and no map: a
// floor of one tone, people, a dog, a car and a street lamp, drawn by the part the game draws them with, and the light left
// on the floor read back. A few seconds, where the same thing seen in the game is a load of minutes; so it is played
// before the push (tools/check.sh BLANK_JS). It fails on:
//   - a person whose feet darken nothing, or darken it further off than a body does (a third at the feet, an eighth half a metre off, 2 % at 1.6 m);
//   - a car that does not darken the road under it and at its sills;
//   - no shadow away from the lamp, one towards it, or any lamp's shadow with the lamps off;
//   - the walk's floor 3.5 cm under or over the drawn one, or a street of one in twelve, taking any of it away;
//   - the road's paint drawn over it, or it drawn over an animal's paws (under its lift of 5 cm);
//   - more drawn than the cap, or anything drawn past the reach.
//   PORT=8800 node tools/grounding_check.js        [OUT=dir: the still, for the eye; DEPTH=0 the ordinary depth alone]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = `http://localhost:${process.env.PORT || 8800}/`;
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} grounding ${what}`); if (!ok) fails++; };
const HTML = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><body><canvas id="c"></canvas>
<script type="importmap">{"imports": {"three": "${BASE}vendor/three/three.module.min.js"}}</script>
<script type="module">import * as T from 'three'; window.THREE = T; const s = document.createElement('script'); s.src = '${BASE}game/grounding.js'; s.onload = () => { window.READY = 1; }; document.head.append(s);</script>`;
// everyone the street draws is told to it: a kind of body left out stands on lit paving again, and no still of the others says so
const gather = (/const groundGather = add => \{([\s\S]*?)\n  \};/.exec(fs.readFileSync(path.join(__dirname, '../web/game/game.js'), 'utf8')) || [])[1] || '';
const gone = Object.entries({ you: 'player.rig', 'the story\'s people': 'of storyFigs', 'the map\'s people': 'of npcs', 'the guide': 'guideSeg()', 'the crowd': 'crowd.P', 'the cars': 'carBoxes(' }).filter(([, k]) => !gather.includes(k)).map(([k]) => k);
check(!gone.length, `game.js tells it of everyone it draws on the street${gone.length ? `: not of ${gone.join(', ')}` : ''}`);
(async () => {
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] } : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
  p.on('pageerror', e => check(false, `the page threw: ${String(e).slice(0, 200)}`));
  p.on('console', m => { if (m.type() === 'error') check(false, `the page said: ${m.text().slice(0, 300)}`); });
  await p.route('**/grounding-page.html', r => r.fulfill({ contentType: 'text/html', body: HTML }));
  await p.goto(`${BASE}grounding-page.html`);
  await p.waitForFunction('window.READY', null, { timeout: 30000 });
  await p.evaluate(() => {
    const LAMP = [0, 0, 8, 1];
    // one scene: gap the walk's floor over the drawn one (m), grade the street's rise along x, night the lamps on
    window.scene1 = ({ reversed, gap = 0, grade = 0, night = 1, sun = -0.1, cap = 50, reach = 60, crowd = 0, still = false, paw = false }) => {
      const old = document.getElementById('c'), cv = old.cloneNode(); old.replaceWith(cv);
      const R = new THREE.WebGLRenderer({ canvas: cv, antialias: still, reversedDepthBuffer: reversed, preserveDrawingBuffer: true });
      R.setSize(1000, 640); R.outputColorSpace = still ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
      const S = new THREE.Scene(); S.background = new THREE.Color(0.5, 0.5, 0.5);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.5, 0.5) }));
      floor.rotation.z = Math.atan(grade); S.add(floor);
      // (the road's paint over all of it, see-through and drawn at -1 as hero.js draws it: on the zebra it hid every shadow until it was in here)
      const paint = floor.clone(); paint.material = floor.material.clone(); Object.assign(paint.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); paint.renderOrder = -1; S.add(paint);
      const z = x => x * grade;
      const G = OEGrounding.create({ scene: S, cap, reach, lamps: [LAMP], floor: (x, y) => z(x) + gap });
      const people = [[6, 0], [6, 3], [-3, 5]], car = { x: 14, y: -6, z: z(14) + gap, h: 0.4, hl: 2.2, hw: 0.85, top: 1.45 };
      for (let i = 0; i < crowd; i++) people.push([-30 + (i % 20) * 2, -40 + Math.floor(i / 20) * 2]);
      if (still) { // (stand-ins for the eye: what they are does not matter to what is read)
        const m = new THREE.MeshBasicMaterial({ color: 0x3a4250 });
        for (const [x, y] of people) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.34, 6, 16), m); q.position.set(x, z(x) + 0.84, -y); S.add(q); }
        const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 4.4), m); c.position.set(car.x, z(car.x) + 0.85, -car.y); c.rotation.y = -car.h; S.add(c);
      }
      if (paw) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.12), OEGrounding.over(new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.4, alphaTest: 0.2 }), !paw.fade)); q.position.set(8, 0.02, -8); S.add(q); }
      const cam = new THREE.PerspectiveCamera(50, 1000 / 640, 0.3, 4000);
      const draw = (at, look) => {
        cam.position.set(at[0], at[2], -at[1]); cam.lookAt(look[0], look[2], -look[1]); cam.updateMatrixWorld(true);
        for (let i = 0; i < 60; i++) G.frame(cam, { night, sun }, add => { for (const [x, y] of people) add.body(x, y, z(x) + gap); add.body(8, 8, z(8) + gap, 0.12, 0.6, 8.6, 8); add.car(car); });
        R.render(S, cam);
      };
      const gl = R.getContext(), px = new Uint8Array(4), v = new THREE.Vector3();
      // the share of the light left on the floor at (x, y)
      const left = (x, y, up = 0) => { v.set(x, z(x) + up, -y).project(cam); gl.readPixels(Math.round((v.x + 1) * 500), Math.round((v.y + 1) * 320), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return +(px[0] / 127.5).toFixed(3); };
      return { draw, left, G, done: () => { G.dispose(); R.dispose(); R.forceContextLoss(); } };
    };
    window.read = o => {
      const s = scene1(o), z = x => x * (o.grade || 0), out = {};
      s.draw([6, 9.5, 1.65 + z(6)], [6, 3, z(6)]); // a person at (6, 3), 6.5 m off, from a person's eyes; the lamp to their left and behind
      const D = Math.hypot(6, 3), ux = 6 / D, uy = 3 / D;
      out.feet = s.left(6, 3.1); out.half = s.left(5.75, 3.43); out.far = s.left(4.55, 3.7); out.away = s.left(6 + ux * 0.9, 3 + uy * 0.9); out.toward = s.left(6 - ux * 0.9, 3 - uy * 0.9); out.bare = s.left(3.6, 6.4);
      s.draw([14, 2, 1.65 + z(14)], [14, -6, z(14)]);
      out.under = s.left(14, -6); out.sill = s.left(14 + 0.92 * Math.cos(0.4), -6 - 0.92 * Math.sin(0.4)); out.road = s.left(17.6, -5);
      s.done(); return out;
    };
  });
  const near = (a, x, tol) => Math.abs(a - x) <= tol;
  for (const reversed of process.env.DEPTH === '0' ? [false] : [true, false]) {
    const d = reversed ? 'reversed depth' : 'ordinary depth';
    const day = await p.evaluate(r => read({ reversed: r, night: 0 }), reversed), nite = await p.evaluate(r => read({ reversed: r }), reversed);
    check(day.feet < 0.6 && near(day.half, 0.88, 0.05) && day.far > 0.97 && day.bare > 0.985, `${d}: a person takes the sky's light at their feet and lets it go within two metres (left at the feet ${day.feet}, half a metre off ${day.half}, 1.6 m ${day.far}, beside ${day.bare})`);
    check(day.under < 0.25 && day.sill > 0.35 && day.sill < 0.75 && day.road > 0.97, `${d}: a car darkens the road under it (${day.under}), half at its sills (${day.sill}), none a metre and a half off (${day.road})`);
    check(nite.away < day.away - 0.12 && near(nite.toward, day.toward, 0.02), `${d}: the lamp's shadow falls away from it (${nite.away} against ${day.away} without) and not towards it (${nite.toward}, ${day.toward})`);
    // (its place on the drawn floor moves by what the floors differ, seen from a person's eyes: 14 cm at 6.5 m, so the feet's own point is held loosely)
    for (const [what, o] of [['the walk\'s floor 3.5 cm under the drawn one', { gap: -0.035 }], ['the walk\'s floor 3.5 cm over it', { gap: 0.035 }], ['a street of one in twelve', { grade: 1 / 12 }]]) {
      const q = await p.evaluate(o => read(o), { reversed, night: 0, ...o });
      check(q.feet < 0.8 && near(q.half, day.half, 0.05) && near(q.under, day.under, 0.12), `${d}: ${what} takes none of it away (feet ${q.feet}, half a metre ${q.half}, under the car ${q.under})`);
    }
  }
  for (const reversed of [true, false]) {
    const shot = fade => p.evaluate(([r, fade]) => {   // (a white paw 4 cm high, its alpha 0.4 as a coat's, in the middle of a dog's shade, seen from a dog's play's lens)
      const s = scene1({ reversed: r, night: 0, paw: { fade } }); s.draw([8, 9.6, 0.9], [8, 8, 0]); const o = s.left(8.02, 8.0, 0.035); s.done(); return o;
    }, [reversed, fade]), paw = await shot(false), faint = await shot(true);
    check(paw > 1.8, `${reversed ? 'reversed depth' : 'ordinary depth'}: an animal's paw keeps its own white in its own shade (${(paw / 2).toFixed(2)} of it), and nothing shows through it`);
    check(faint < paw - 0.2, `${reversed ? 'reversed depth' : 'ordinary depth'}: and as he fades the street shows through (${(faint / 2).toFixed(2)})`);
  }
  const many = await p.evaluate(() => { const s = scene1({ reversed: true, cap: 50, crowd: 300 }); s.draw([-10, 0, 1.65], [-10, -20, 0]); const o = s.G.stats; s.done(); return o; });
  check(many.bodies <= 50 && many.drawn <= 150 && many.reach < 60, `three hundred people and a cap of 50: ${many.bodies} bodies in ${many.drawn} quads, the reach drawn in to ${many.reach} m`);
  if (process.env.OUT) {
    fs.mkdirSync(process.env.OUT, { recursive: true });
    await p.evaluate(() => { const s = scene1({ reversed: true, still: true, crowd: 60 }); s.draw([9, 11, 1.7], [6, 0, 0.4]); });
    await p.locator('#c').screenshot({ path: path.join(process.env.OUT, 'grounding.png') });
  }
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(`FAIL grounding ${e.message.split('\n')[0]}`); process.exit(1); });
