// What the loading plate shows a player while the game loads, and whether the page could have moved it: the plate's line,
// its stage and its bar in every frame the page paints, the load's stages (the oe: marks), and every long task (over 50 ms) of the main
// thread, from the page opening to the title. The players' telemetry (docs/PLAYERS.md "load closed"): the largest group of
// loads closed was phones, visible, between the packs decoded and the build done, a median 2.7 s into that stage, half of
// them loaded again within two minutes: a plate that looked stuck, not a slow network.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/plate_watch.js [phone|desktop] [cable|4g|fast3g|none]
// Prints each change of the plate (time, bar %, stage, line), then for each stage of the load: how long it took, how long
// the plate stood still in it (the longest stretch with neither its bar nor its line changing), the main thread's long
// tasks in it (count, total, the longest) and the share of the stage they took. STILL_MAX=s fails a load whose plate stood
// still longer than s from the packs decoded to the first frame (the build and the warm-up); LONG_MAX=ms one with a longer task there.
const { chromium } = require('playwright');
const [kind = 'phone', netName = 'none'] = process.argv.slice(2);
const phone = kind === 'phone';
const NETS = { cable: { latency: 5, down: 20e6, up: 5e6 }, '4g': { latency: 85, down: 9e6, up: 1.5e6 }, fast3g: { latency: 150, down: 1.6e6, up: 0.75e6 }, none: null };
const NET = NETS[netName];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await ctx.addInitScript(() => {
    window.__plate = []; window.__long = [];
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([+(e.startTime / 1000).toFixed(2), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* no long tasks */ }
    let last = '';
    // (what is painted: read in each frame the page makes, as the player sees it. A poll every 100 ms missed a line painted
    // between two long tasks, and a watch on the page's text saw lines set and replaced with no frame between, never shown)
    const look = () => {
      const bar = document.getElementById('g-load-bar'), msg = document.getElementById('g-load-msg'), st = document.getElementById('g-load-stage'), l = document.getElementById('g-loader');
      if (!l || l.hidden) return;
      const w = bar ? (parseFloat(bar.style.width) || 0) : 0, now = `${w.toFixed(1)}|${st ? st.textContent.trim() : ''}|${msg ? msg.textContent.trim() : ''}`;
      if (now !== last) { window.__plate.push([+(performance.now() / 1000).toFixed(2), now]); last = now; }
    };
    const frame = () => { look(); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  });
  const p = await ctx.newPage();
  if (NET) { const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.latency, downloadThroughput: NET.down / 8, uploadThroughput: NET.up / 8 }); }
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden; }, null, { timeout: 900000, polling: 250 });
  const r = await p.evaluate(() => ({ plate: window.__plate, long: window.__long, marks: performance.getEntriesByType('mark').filter(m => /^oe:/.test(m.name)).map(m => [+(m.startTime / 1000).toFixed(2), m.name.slice(3)]), title: +(performance.now() / 1000).toFixed(2) }));
  await b.close();
  console.log(`the plate, ${kind}, ${netName} (s, bar %, stage | line):`);
  for (const [t, v] of r.plate) console.log(`  ${String(t).padStart(6)}  ${v}`);
  const at = n => (r.marks.find(m => m[1] === n) || [])[0];
  const stages = [['open', 0, at('fetched')], ['fetched', at('fetched'), at('decoded')], ['decoded', at('decoded'), at('built')], ['built', at('built'), at('frame')], ['frame', at('frame'), r.title]];
  let fail = false;
  for (const [name, a, z] of stages) {
    if (a == null || z == null) continue;
    const ch = r.plate.map(q => q[0]).filter(t => t >= a && t <= z);
    const pts = [a, ...ch, z]; let still = 0; for (let i = 1; i < pts.length; i++) still = Math.max(still, pts[i] - pts[i - 1]);
    const lt = r.long.filter(([t]) => t >= a && t < z), tot = lt.reduce((s, q) => s + q[1], 0), mx = lt.reduce((s, q) => Math.max(s, q[1]), 0);
    console.log(`stage ${name.padEnd(8)} ${(z - a).toFixed(1).padStart(6)} s, the plate still for ${still.toFixed(1)} s at most; ${lt.length} long tasks, ${(tot / 1000).toFixed(1)} s (${Math.round(100 * tot / 1000 / Math.max(0.01, z - a))} %), the longest ${mx} ms`);
    if ((name === 'decoded' || name === 'built') && process.env.STILL_MAX && still > +process.env.STILL_MAX) { console.log(`FAIL: the plate stood still ${still.toFixed(1)} s in the stage ${name} (STILL_MAX ${process.env.STILL_MAX})`); fail = true; }
    if ((name === 'decoded' || name === 'built') && process.env.LONG_MAX && mx > +process.env.LONG_MAX) { console.log(`FAIL: a task of ${mx} ms while the build ran (LONG_MAX ${process.env.LONG_MAX})`); fail = true; }
  }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
