// What stands at points of the time view's picture (web/game/then.js), for finding what is not of its era: the walk set
// out, the view opened at an era, and a ray cast through each point given; prints the object hit, and for the city's or
// the era's buildings its bid, name, way and height, and the presence the view gives it.
//   xvfb-run -a node tools/then_probe.js <era> "x,y x,y ..." [WxH] [still.png]       (x, y: pixels of the picture)
const { chromium } = require('playwright');
const [,, eraId = '1964', pts = '720,450', size = '1440x900', still = ''] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 200)));
  await p.addInitScript(() => { window.__thenProbe = 1; try { localStorage.setItem('bh-quality', 'high'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear' })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__game && window.__game.player && document.querySelector('.walk-on'), null, { timeout: 900000, polling: 1000 });
  await p.evaluate(() => window.__game.thenOpen());
  await p.waitForFunction(() => { const v = window.__game.thenView(); return v && v.on; }, null, { timeout: 120000 });
  await p.evaluate(id => window.__game.thenView().go(['1964', '1973', '1990s', '2012', 'today', 'plan'].indexOf(id)), eraId);
  await p.waitForFunction(id => { const s = window.__game.thenView().state(); return s.era === id && !s.changing; }, eraId, { timeout: 60000 });
  await p.waitForTimeout(2500);
  if (still) await p.screenshot({ path: still });
  if (still && process.env.NOSHADOW) { await p.evaluate(() => { const r = window.__game.renderer; r.shadowMap.enabled = false; window.__game.world.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); } }); }); await p.waitForTimeout(4000); await p.screenshot({ path: still.replace('.png', '-noshadow.png') }); }
  const r = await p.evaluate(pts => {
    const g = window.__game, T = window.THREE, cam = g.world.parent ? null : null, out = [];
    const camera = (() => { let c = null; g.world.traverse(o => { if (!c && o.isCamera) c = o; }); return c; })() || g.camera;
    const rc = new T.Raycaster(), W = innerWidth, H = innerHeight;
    for (const s of pts.split(' ')) {
      const [x, y] = s.split(',').map(Number);
      rc.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), window.__thenCam || camera);
      const hits = rc.intersectObjects(g.world.children, true).filter(q => { for (let o = q.object; o; o = o.parent) if (!o.visible) return false; return true; }); // (what is drawn: none of a hidden group's)
      const q = hits[0];
      if (!q) { out.push([s, 'nothing']); continue; }
      const o = q.object, bid = o.geometry && o.geometry.attributes.bid && q.face ? o.geometry.attributes.bid.getX(q.face.a) : null;
      out.push([s, o.name || o.type, o.parent && o.parent.name, Math.round(q.distance), bid, q.point.toArray().map(Math.round)]);
    }
    return out;
  }, pts);
  for (const x of r) console.log(JSON.stringify(x));
  await b.close();
})();
