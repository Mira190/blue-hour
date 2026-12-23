// The crowd's people on a blank page, in seconds (L56): people.js's own crowd renderer over a made row of walkers, with no
// map, to look at whom it deals and how they are made up before a still in the game. Two rows of them stood facing the lens,
// whole and then as their far copies, and a close look at faces; what it measures:
//   - who stands next to whom: neighbours by number (people who walk together) of one body, and of one body under one head;
//   - how many people a cast gives: bodies, faces, and bodies under faces;
//   - draws and triangles, whole and far, and that nothing was compiled for a head's change.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/cast_check.js [out_dir] [phone|desktop] [people, 24]
// Fails on two neighbours of one body, on fewer than FACES (1.3) people a body over the row, or on a page error.
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/cast-check', tier = 'phone', count = '24'] = process.argv;
(async () => {
  const phone = tier === 'phone';
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] } : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text().slice(0, 600)); });
  await p.addInitScript(t => { window.OEV = u => u; try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, phone ? 'low' : 'high');
  fs.mkdirSync(out, { recursive: true });
  // (the page's scripts without its game: three.js, the tiers and the people)
  await p.route('**/cast-near.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#222"></body>' }));
  const base = `http://localhost:${process.env.PORT || 8800}/`;
  await p.goto(`${base}cast-near.html`);
  const html = await (await p.request.get(base)).text(), mod = /<script type="importmap">[\s\S]*?<\/script>/.exec(html);
  const boot = [...html.matchAll(/<script type="module"[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(t => /window\.THREE/.test(t) || /three-ready/.test(t));
  await p.setContent(`<!doctype html><base href="${base}"><body style="margin:0;overflow:hidden">${mod ? mod[0] : ''}<script type="module">${boot || ''}</script></body>`);
  await p.waitForFunction(() => window.THREE && THREE.GLTFLoader && THREE.SkeletonUtils, null, { timeout: 60000 });
  for (const f of ['quality.js', 'game/people.js']) await p.addScriptTag({ url: base + f }); // (their own globals only)
  const r = await p.evaluate(async ([n, phone]) => {
    const W = 1600, H = 900, cv = document.createElement('canvas'); document.body.appendChild(cv);
    const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    gl.setPixelRatio(1); gl.setSize(W, H); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.info.autoReset = false;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x8b93a0);
    sc.add(new THREE.HemisphereLight(0xdfe9f5, 0x7a7468, 1.8)); const key = new THREE.DirectionalLight(0xfff2e0, 2.2); key.position.set(3, 4, 5); sc.add(key);
    const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 100);
    const lib = await OEPeople.load('assets/people/'), G = await (await fetch('data/shibuya/game.json')).json(), CC = G.crowd.cast;
    const k = phone ? 4 : 10, real = CC.f.slice(0, k).concat(CC.m.slice(0, k));
    await Promise.all(real.map(c => lib.require(c)));
    const per = Math.ceil(n / 2), P = [];
    for (let i = 0; i < n; i++) { const x = (i % per - (per - 1) / 2) * 0.78, y = i < per ? 0 : 1.1; P.push({ id: i, line: 0, x, y, z: i < per ? 0 : 0.42, h: Math.PI, v: 0, phase: i, mode: 'walk', moving: false }); }
    OEPeople.setStyle(G.crowd.style);
    const R = OEPeople.crowdRenderer(sc, lib, { uTime: { value: 0 } }, P, { near: n, nearR: 60, style: G.crowd.style, camera: null, real, realHeight: G.crowd.height });
    window.__c = { gl, sc, cam, lib, P, R, n, look: (ex, ey, ez, tx, ty, tz, fov) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(ex, ez, -ey); cam.lookAt(tx, tz, -ty); cam.updateMatrixWorld(); },
      draw: near => { R.nearCap = near ? null : 0; for (let t = 0; t < 2; t++) { R.begin(0.03, 0, 0, t * 0.03, n); for (let i = 0; i < n; i++) R.place(i, P[i], false); R.end(); } gl.info.reset(); gl.render(sc, cam); return { calls: gl.info.render.calls, tris: gl.info.render.triangles, programs: gl.info.programs.length, whole: R.active.size }; } };
    const S = window.__c, res = {};
    S.look(0, -9.6 * n / 24, 1.6, 0, 0.5, 1.0, 26 + 8 * (n < 20));
    res.whole = S.draw(true); res.wholeAgain = S.draw(true);
    res.who = P.map(q => ({ body: q.far, head: q.wear && q.wear.head, skin: q.wear && q.wear.skin.map(v => +v.toFixed(2)), dress: q.dress, tall: +(q.crown || 0).toFixed(2) }));
    return res;
  }, [+count, phone]);
  await p.locator('canvas').screenshot({ path: `${out}/${tier}-whole.png` });
  const far = await p.evaluate(() => __c.draw(false));
  await p.locator('canvas').screenshot({ path: `${out}/${tier}-far.png` });
  for (let k = 0; k < 2; k++) { await p.evaluate(k => { const S = window.__c, x = k ? 2.0 : -2.0; S.look(x * 1.2, -4.2, 1.6, x * 1.2, 0, 1.3, 32); S.draw(true); }, k); await p.locator('canvas').screenshot({ path: `${out}/${tier}-faces${k}.png` }); }
  await b.close();
  const W = r.who, body = new Set(W.map(q => q.body)).size, faces = new Set(W.map(q => q.head)).size, people = new Set(W.map(q => `${q.body}|${q.head}`)).size;
  const next = W.filter((q, i) => i && q.body === W[i - 1].body);
  console.log(`${tier}: ${W.length} people of ${body} bodies and ${faces} faces: ${people} bodies under faces; ${next.length} neighbours of one body`);
  console.log(`whole ${JSON.stringify(r.whole)}, drawn again ${JSON.stringify(r.wholeAgain)}, far ${JSON.stringify(far)}`);
  for (const q of W.slice(0, +(process.env.LIST || 0))) console.log(' ', JSON.stringify(q));
  const bad = [];
  if (next.length) bad.push(`${next.length} neighbours of one body (people.js realOf, the deal)`);
  if (people < (+process.env.FACES || 1.3) * body) bad.push(`${people} people of ${body} bodies: heads are not worn in turn (people.js headsOf, wear)`);
  if (errors.length) bad.push(`page errors: ${errors.slice(0, 3).join(' | ')}`);
  for (const q of bad) console.log(`FAIL cast ${q}`);
  if (!bad.length) console.log('ok   cast the crowd\'s cast: no two neighbours of one body, heads worn in turn');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
