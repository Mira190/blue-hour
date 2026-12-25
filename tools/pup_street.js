// The puppy in the street he is for: the dog mode's own page (?dog=1) with web/assets/animals/akita_pup.glb given where it
// asks for the adult's file, its clock stepped by hand. Nothing in web/ knows of it: until the game takes him, this is how he is seen.
//   xvfb-run -a node tools/pup_street.js out_dir [WxH]
//   VIEWS=lens,front,three,side,behind,face   HOURS=blue,night (a lit hour's name, or minutes of the day)   MODEL=akita (the adult, to compare)
//   ZOOM=1: closer; TIER=high|medium|low
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { skip } = require('./draw_skip');
const [,, out = '/tmp/pup-street', size = '1440x900'] = process.argv, [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
const VIEWS = (process.env.VIEWS || 'lens,front,three,side,behind,face').split(','), HOURS = (process.env.HOURS || 'blue').split(','), MODEL = process.env.MODEL || 'akita_pup';
async function open(b, o = {}) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  p.on('pageerror', e => console.log('PAGEERROR', String(e.stack || e).slice(0, 300)));
  if (MODEL !== 'akita') for (const x of ['glb', 'lod.json']) await p.route(`**/animals/akita.${x}*`, r => r.fulfill({ path: path.join(__dirname, `../web/assets/animals/${MODEL}.${x}`), contentType: x === 'glb' ? 'model/gltf-binary' : 'application/json' }));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || (phone ? 'low' : 'medium'));
  await skip(p, 6);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 });
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  // (the coat's light as companion.js draws it: his own 0.3, and with window.__rim the outline its RIM means to add. The page loads it before
  // dog.js, so RIM is empty there and he has no outline today)
  const src = fs.readFileSync(path.join(__dirname, '../web/game/companion.js'), 'utf8'), RIM = JSON.parse('"' + /window\.OEDog \? '(.*?)' : ''/.exec(src)[1].replace(/"/g, '\\"') + '"');
  await p.evaluate(RIM => {
    // (how solid he is, 0..1: companion.js shade(), which a model put in here does not go through)
    window.__shade = a => { for (const m of window.__mats) { OEGrounding.over(m, a >= 1 && !m.userData.thin); m.opacity = a; m.depthWrite = a > 0.5 && !m.userData.thin; } };
    // another model put in his place on a page that is up: its own clips, its own mixer
    window.__swap = async url => {
      window.__mats = [];
      const d = window.__game.dogPlay.dog, g = await new Promise((ok, no) => new THREE.GLTFLoader().load(`${url}?${Math.random()}`, ok, null, no)), m = g.scene;
      m.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = !/Guard/.test(o.name); o.material.userData.noPeek = true;
        o.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * 0.3;' + (window.__rim ? RIM : '')); };
        (window.__mats = window.__mats || []).push(o.material);
        if (/whisker/i.test(o.material.name)) OECompanion.thin(o); });
      window.__shade(1);
      for (const c of d.root.children) if (c.type === 'Group') c.visible = false;
      if (window.__pup) d.root.remove(window.__pup);
      d.root.add(m); window.__pup = m; window.__mix = new THREE.AnimationMixer(m); window.__anims = g.animations; return g.animations.map(a => a.name);
    };
    const F = window.__fr, g = window.__game, d = g.dogPlay, lens = d.lens;
    window.__step = (draw, fps = 30) => { window.__draw.all = !!draw; window.__draw.frames = 1; F.t += 1000 / fps; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    // (a view: its angle off his heading, how far, how high, what height it looks at, how far ahead of him, its field)
    window.__view = null;
    d.lens = dt => { lens(dt); const v = window.__view; if (!v) return; const r = d.dog.root.position, a = d.dog.root.rotation.y, c = g.camera, k = v[4] || 0, fx = Math.cos(a), fz = -Math.sin(a), q = a + v[0];
      c.position.set(r.x + fx * k + Math.cos(q) * v[1], r.y + v[2], r.z + fz * k - Math.sin(q) * v[1]); c.fov = v[5] || 30; c.updateProjectionMatrix(); c.lookAt(r.x + fx * k, r.y + v[3], r.z + fz * k); c.updateMatrixWorld(true); };
    const css = document.createElement('style'); css.textContent = '.dog-ui, .g-hud, .hint, .g-walk-bark { opacity: 0 !important }'; document.head.appendChild(css);
  }, RIM);
  return p;
}
const AT = { front: [0, 2.0, 0.42, 0.24, 0], three: [0.7, 2.0, 0.55, 0.23, 0], side: [1.57, 2.0, 0.40, 0.23, 0], behind: [2.75, 2.0, 0.85, 0.22, 0], face: [0.35, 0.95, 0.45, 0.34, 0.15], face0: [0.1, 0.85, 0.40, 0.34, 0.15], person: [0.9, 4.6, 1.3, 0.75, 0, 34] };
module.exports = { open, AT, phone, size };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const t0 = Date.now(), p = await open(b); console.log(`up after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await p.evaluate(() => { for (let i = 0; i < 170; i++) window.__step(false); });
  for (const hour of HOURS) {
    if (hour !== 'blue') await p.evaluate(k => window.__hour(k), hour).catch(e => console.log('hour', String(e).slice(0, 200)));
    for (const v of VIEWS) {
      await p.evaluate(v => { window.__view = v; for (let k = 0; k < 3; k++) window.__step(true); }, AT[v] || null);
      await p.screenshot({ path: path.join(out, `${MODEL}-${hour}-${v}-${size}.png`), timeout: 120000 });
    }
  }
  console.log(`done after ${((Date.now() - t0) / 1000).toFixed(0)} s`); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
