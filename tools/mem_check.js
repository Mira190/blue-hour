// What a city's game holds in memory on a phone, at its peak: the page's JavaScript heap (the page and its
// Workers), the GPU memory WebGL was asked for (every texture, buffer and renderbuffer, summed per object as
// it is uploaded, resized and deleted, and the canvas's own buffers), and the renderer process's resident
// memory as the operating system counts it. An iPhone kills a tab's WebContent process that grows past
// about 1-1.5 GB (less on older phones) and Safari then shows "A problem repeatedly occurred". The budget is a
// ceiling just above the heaviest live map on the phone tier (quality.js lean), so that a change that adds memory there
// fails here rather than on a phone (docs/PERFORMANCE.md, "On a phone").
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/mem_check.js shibuya [more cities...]
// It opens #play-<city> as an iPhone (390 x 844 CSS pixels at 3x, touch, the phone's user agent) on the
// low tier, plays (the NPCs, the helicopter, the cars' and trees' near models all loaded, as a player
// walking round would have them), then reads the peak. Prints one line per city and the largest
// textures and buffers; exits 1 when a city goes over its budget:
//   MEM_GPU   peak GPU memory, MB (default 270: quality.js budget, a tenth above the heaviest live map at the level a phone starts at, issues 406 and 443)
//   MEM_DUP   programs compiled from a text another program has (default 0: a cache key that tells apart what the shader does not)
//   MEM_HEAP  settled JS heap of the page and its Workers, MB (default 400: a tenth above the heaviest live map's district)
// The clock is pinned (GAME_TIME, 2026-11-02T10:00 in the city's time zone unless given; "live": the real clock), as the
// game check's is: the weather is a hash of the date and the lamps follow the hour, so on the real clock the same code
// measured 263 MB one morning and 283 the next, in the rain. Then the heaviest hour a player meets is asked for, not
// waited for: rain at ten at night (the wet street's mirror, the umbrellas, the lamps and the windows lit), held
// WET seconds (default 12), with AT's conversation still up in it (one state, the heaviest: issues 110 and 141), and the
// peak counts it. The line says which part the peak fell in and how far under the budget it is. TRACE=1: the GPU
// memory's course, each megabyte up or down with what was asked for or let go. PHONE=0 leaves the phone out.
// Then the page as a desktop opens it (issue 20; DESK=0 leaves it out): the story at 1440 x 900 on the high tier, to its
// title card, and the vertex buffers its loader sent by the loader's own log (world.js uploadBuffers,
// `buffers: n objects, N MB`; a model that comes late logs `late buffers:`, listed and not counted: issue 159;
// DESK_WAIT=s watches the page that much longer for them) against MEM_DESK (default 140 MB: the map round the player, docs/PERFORMANCE.md "A desktop's
// map round the player", sent 125 where the whole map sent 283), with the time to the title and the GPU's buffers then.
// QUERY='?district=off' measures the whole map on the phone tier, to compare with its district (pipeline/district.py).
// AT=x,y: the player put there before the heaviest hour (a level fetched only near one place: frame 5's, AT=521.9,-1074.1),
// with what each hero level loaded there holds, and then a conversation's depth of field there (FX=0 leaves it out).
// OWN=n: at AT, the n largest textures, each with the meshes that hold it or the script line that made it. HERO_SEEN=1: at AT,
// how many of each level's meshes the visibility sweep (visibility.js) says may be seen (tools/hero_unseen.js asks the GPU).
// TIER=low|medium|high (default low). QUERY=?a=b adds a query to the page's address. LV=n: the phone's set at level n (quality.js level: 0 the fullest, 2 what a phone starts at, 3 the lightest). SNAP=file (%c for the city) writes a heap snapshot at the end (tools/heap_owners.js). JSON=1 prints the result as JSON. TOP=n lists n largest (default 8).
const { chromium } = require('playwright');
const { logger: browserLog, watch: watchPage } = require('./browser_watch'); // (what the browser says of its GPU, in the log: issue 49)
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const fs = require('fs');
const cities = process.argv.slice(2).length ? process.argv.slice(2) : ['shibuya'];
const DUP_MAX = +(process.env.MEM_DUP || 0); // (programs of one text allowed: none)
const GPU_MB = +(process.env.MEM_GPU || 270), HEAP_MB = +(process.env.MEM_HEAP || 400), TOP = +(process.env.TOP || 8);
const MB = v => (v / 1048576).toFixed(0);

// Chromium's processes (one browser at a time runs here), with each one's proportional set size (its own pages
// and its share of shared ones)
const hasProc = fs.existsSync('/proc/self/smaps_rollup');
function procs() {
  const out = [];
  if (!hasProc) return out;
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const cmd = fs.readFileSync(`/proc/${d}/cmdline`, 'utf8');
      if (!/chrom/i.test(cmd.split('\0')[0])) continue;
      const type = (/--type=([\w-]+)/.exec(cmd) || [])[1] || 'browser';
      const pss = +(/^Pss:\s+(\d+)/m.exec(fs.readFileSync(`/proc/${d}/smaps_rollup`, 'utf8')) || [])[1] * 1024 || 0;
      out.push({ pid: +d, type, pss });
    } catch (e) { /* gone */ }
  }
  return out;
}

async function measure(b, city) {
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
  });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  // LV=n: a phone's set at level n (quality.js level: 0 the fullest, 2 what a phone starts at, 3 the lightest)
  if (process.env.LV) await ctx.addInitScript(n => { try { localStorage.setItem('bh-lv', n); } catch (e) { /* storage blocked */ } }, process.env.LV);
  // (OWN: every texture given a picture is noted with where in the page's scripts that was, to name those no material holds)
  if (process.env.OWN) await ctx.addInitScript(() => {
    window.__memOwn = true; window.__texAll = new Set();
    const hook = () => {
      const T = window.THREE, d = T && Object.getOwnPropertyDescriptor(T.Texture.prototype, 'needsUpdate');
      if (!d || !d.set) return;
      Object.defineProperty(T.Texture.prototype, 'needsUpdate', { configurable: true, get: d.get, set(v) {
        if (v && !this.__memAt) { this.__memAt = (new Error().stack || '').split('\n').filter(l => /\.js/.test(l) && !/three|mem_check/.test(l)).slice(0, 3).map(l => l.replace(/^.*\/(\w[\w.-]*\.js):(\d+):\d+\)?$/, '$1:$2').trim()).join(' < '); window.__texAll.add(new WeakRef(this)); }
        d.set.call(this, v);
      } });
    };
    if (window.THREE) hook(); else addEventListener('three-ready', hook, { once: true });
  });
  await ctx.addInitScript(require('./gl_mem').hook); // (every texture, buffer and renderbuffer WebGL is asked for, summed: window.__mem)
  // each program's source as it was given (three.js lets go of its shaders once linked), for the programs of one text below
  await ctx.addInitScript(() => {
    const shSrc = new WeakMap(); window.__progSrc = new WeakMap();
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
      if (!C) continue;
      const P = C.prototype, ss = P.shaderSource, at = P.attachShader;
      P.shaderSource = function (sh, text) { shSrc.set(sh, text); return ss.call(this, sh, text); };
      P.attachShader = function (pr, sh) { window.__progSrc.set(pr, (window.__progSrc.get(pr) || '') + '\n//\n' + (shSrc.get(sh) || '')); return at.call(this, pr, sh); };
    }
  });
  // TRACK=1: every array buffer of a megabyte or more the page makes, receives from a Worker or fetches, with where, kept
  // as a weak reference: those still alive at the end (after a collection), summed by where they came from
  if (process.env.TRACK) await ctx.addInitScript(() => {
    const live = window.__bufs = [], MIN = 1 << 20;
    const where = () => { const l = (new Error().stack || '').split('\n').slice(3).find(x => /localhost/.test(x) && !/vendor\/three/.test(x)); return l ? l.trim().replace(/^at /, '').replace(/https?:\/\/localhost:\d+\//g, '') : '?'; };
    const track = (b, why) => { const buf = b && (b.buffer || b); if (buf && buf.byteLength >= MIN) live.push({ r: new WeakRef(buf), n: buf.byteLength, why }); };
    // (only ArrayBuffer is wrapped: a Proxy on the typed-array constructors breaks three.js's type checks. A typed
    // array made straight from a length allocates its buffer in C++, so the big main-thread ones are read instead
    // from the scene by OWNERS; this catches what a Worker sends and what is fetched)
    const AB = window.ArrayBuffer;
    window.ArrayBuffer = new Proxy(AB, { construct(t, a, nt) { const r = Reflect.construct(t, a, nt === window.ArrayBuffer ? t : nt); if (r.byteLength >= MIN) track(r, `ArrayBuffer ${where()}`); return r; } });
    window.ArrayBuffer.prototype = AB.prototype;
    const ab = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = function () { const u = this.url.split('/').slice(-2).join('/'); return ab.call(this).then(b => { track(b, `fetch ${u}`); return b; }); };
    const scan = (v, why, d = 0) => {
      if (!v || typeof v !== 'object' || d > 6) return;
      if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) { track(v, why); return; }
      for (const c of Array.isArray(v) ? v : Object.values(v)) scan(c, why, d + 1);
    };
    const W = window.Worker;
    window.Worker = new Proxy(W, { construct(t, a) { const w = new t(...a), u = String(a[0]).split('/').pop(); w.addEventListener('message', e => scan(e.data, `from worker ${u}`)); return w; } });
    window.__bufReport = () => {
      const by = {};
      for (const e of live) if (e.r.deref()) by[e.why] = (by[e.why] || 0) + e.n;
      return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(v / 1048576).toFixed(1)} ${k}`);
    };
  });
  const p = await ctx.newPage();
  watchPage(p);
  await pinClock(p, city, process.env.GAME_TIME || '2026-11-02T10:00');
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  // SAMPLE=1: where the live objects were allocated (the sampling heap profiler, from the start), by function and script line
  if (process.env.SAMPLE) { await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 65536 }); }
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  p.on('crash', () => errors.push('the page crashed'));
  // the heap of the page and each of its Workers (CDP: Runtime.getHeapUsage on each target)
  const heaps = async () => {
    let s = 0;
    try { const u = await cdp.send('Runtime.getHeapUsage'); s += u.usedSize + (u.backingStorageSize || 0); } catch (e) { /* busy */ }
    for (const w of p.workers()) {
      try { s += await w.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : 0)); } catch (e) { /* gone */ }
    }
    return s;
  };
  let peakHeap = 0, peakRss = { renderer: 0, gpu: 0 }, stop = false;
  const sampler = (async () => {
    while (!stop) {
      peakHeap = Math.max(peakHeap, await heaps());
      const ps = procs();
      // the newest renderer is this page's (the context was made just now)
      const r = ps.filter(q => q.type === 'renderer').sort((a, b) => b.pid - a.pid)[0];
      const g = ps.filter(q => q.type === 'gpu-process').reduce((a, q) => a + q.pss, 0);
      if (r) peakRss.renderer = Math.max(peakRss.renderer, r.pss);
      peakRss.gpu = Math.max(peakRss.gpu, g);
      await new Promise(r => setTimeout(r, 400));
    }
  })();
  const t0 = Date.now();
  let ok = true, map = null, district = null, progs = null;
  // the parts of the run, each with the GPU memory held as it ended and the peak so far: the peak's part is named
  const parts = [];
  const part = async name => { const m = await p.evaluate(() => ({ now: window.__mem.sum, peak: window.__mem.peak, t: performance.now() / 1000 })).catch(() => null); if (m) parts.push({ name, now: m.now, peak: m.peak, t: m.t }); };
  try {
    await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.QUERY || '?walk=1'}#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction('window.__game', null, { timeout: 400000 });
    await startPlay(p); // (the title card up, Play pressed and the game started: tools/start_play.js, #423)
    // what a player walking round meets: every NPC's character, the helicopter, the cars' and trees' near models
    await p.evaluate(async () => {
      const g = window.__game;
      if (g.npcsReady) await g.npcsReady();
      if (g.heli && g.heli.want) await g.heli.want();
      if (g.lateReady) await g.lateReady();
    });
    await part('the load and the first play');
    // Programs of one text (December 2026): two programs compiled from the same source are one shader compiled twice, a cache
    // key that tells apart what the shader does not. The hero levels keyed theirs by level and material name, 22 of a phone's
    // 202 programs, each a compile behind the title and, on an iPhone, a Metal pipeline in the GPU process, where every lost
    // context the players reported came after a burst of new programs (docs/PERFORMANCE.md, "The hero levels' programs")
    progs = await p.evaluate(() => {
      const ps = window.__game.renderer.info.programs, texts = new Map();
      for (const q of ps) { const t = ((window.__progSrc && window.__progSrc.get(q.program)) || '').replace(/^#define SHADER_NAME .*$/mg, ''); if (t) texts.set(t, (texts.get(t) || []).concat([q])); }
      const twice = [...texts.values()].filter(v => v.length > 1);
      // (with the parts of their cache keys that differ, which say whose key tells apart what the shader does not)
      const differ = v => { const parts = v.map(q => String(q.cacheKey || '').split(',')), n = parts.reduce((m, x) => Math.max(m, x.length), 0), d = []; for (let i = 0; i < n && d.length < 2; i++) { const s = new Set(parts.map(x => x[i])); if (s.size > 1) d.push([...s].map(x => String(x).slice(-60)).join(' / ')); } return d.join('; '); };
      return { n: ps.length, dup: twice.reduce((a, v) => a + v.length - 1, 0), twice: twice.slice(0, 6).map(v => `${v.length}x ${v.slice(0, 3).map(q => q.name || '?').join('/')} [${differ(v)}]`) };
    }).catch(() => null);
    // the map built round the player (world.js mapAt, issue 443): the player taken to the map's far corner and back, as a
    // helicopter or a train would take them, so the peak counts the cells of both places while they change over; the
    // cell under the player must come back whole each time
    map = await p.evaluate(async () => {
      const W = window.__game.Wd, st = W && W.mapStream;
      if (!st) return null;
      const G = st.grid, at0 = st.at.slice(), v0 = st.vertices, out = { cells: st.cells.size, vertices: v0, moves: [] };
      const lodAt = (x, y) => st.lods[Math.floor((y - G.y0) / G.size) * G.nx + Math.floor((x - G.x0) / G.size)];
      // (the far corner of where the player can go: the frame, a district's on a phone, not the cells' grid, which is the whole map's)
      const F = window.__game.scene.frame;
      const far = [at0[0] < (F.x[0] + F.x[1]) / 2 ? F.x[1] - 300 : F.x[0] + 300, at0[1] < (F.y[0] + F.y[1]) / 2 ? F.y[1] - 300 : F.y[0] + 300];
      const own = W.mapAt; // (the game's own call each second would take the map back to where the player stands)
      W.mapAt = () => null;
      try {
        for (const [x, y] of [far, at0]) {
          const n = await own(x, y, true);
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          out.moves.push({ changed: n, ms: Math.round(st.ms), vertices: st.vertices, here: lodAt(x, y) });
        }
      } finally { W.mapAt = own; }
      out.back = st.vertices === v0;
      return out;
    });
    await part('the map moved to the far corner and back');
    // a phone's district (pipeline/district.py, world.js load): loaded where the map has one, everything the game
    // names inside it, and its edge held on foot (a walk out along a street that the edge cuts) and in the air
    district = await p.evaluate(async want => {
      const g = window.__game, sc = g.scene, F = sc.frame, out = { want, on: !!sc.district, frame: [F.x, F.y] };
      if (!out.on) return out;
      const inF = (a, m = 0) => a[0] >= F.x[0] - m && a[0] <= F.x[1] + m && a[1] >= F.y[0] - m && a[1] <= F.y[1] + m;
      const G = g.G, named = [].concat(G.npcs || [], G.spots || [], G.travel || [], G.helipads || [], (G.trains || {}).stations || [], (G.wharves || []).map(w => ({ id: w.id, at: w.terminal })));
      out.outside = named.filter(o => o.at && !inF(o.at)).map(o => o.id || o.name);
      const ids = new Set((G.npcs || []).map(n => n.id));
      out.lost = (G.quests || []).filter(q => !ids.has(q.giver) || (q.steps || []).some(s => (s.npc && !ids.has(s.npc)) || (s.at && !inF(s.at)))).map(q => q.id);
      out.quests = (G.quests || []).length;
      g.hold(true);
      let end = null;
      for (const r of G.paths.foot.concat(G.paths.road)) {
        const q = r.p, n = q.length;
        for (const [x, y, ax, ay] of [[q[0], q[1], q[3], q[4]], [q[n - 3], q[n - 2], q[n - 6], q[n - 5]]]) if (!end && (x === F.x[0] * 10 || x === F.x[1] * 10 || y === F.y[0] * 10 || y === F.y[1] * 10) && Math.hypot(x - ax, y - ay) > 20) end = [x / 10, y / 10, ax / 10, ay / 10];
        if (end) break;
      }
      if (end) {
        const was = [g.player.x, g.player.y, g.player.z], [x, y, ax, ay] = end, d = Math.hypot(x - ax, y - ay), ux = (x - ax) / d, uy = (y - ay) / d;
        g.spawn([x - ux * 15, y - uy * 15]);
        for (let i = 0; i < 10; i++) g.advance(1 / 30);
        g.player.heading = Math.atan2(ux, uy); if (g.cam) g.cam.yaw = g.player.heading;
        for (let i = 0; i < 25 * 15; i++) g.advance(1 / 15, ['KeyW']);
        out.walked = { end: [x, y], to: [Math.round(g.player.x), Math.round(g.player.y)], held: inF([g.player.x, g.player.y], 8) };
        out.said = [...document.querySelectorAll('#g-toasts > *')].some(e => /edge of this district/.test(e.textContent)) || /edge of this district/.test(document.getElementById('g-toasts').dataset.next || ''); // (said, or waiting its turn behind another line: hud.js says one at a time in the story)
        g.spawn(was.slice(0, 2), was[2] + 0.5);
        for (let i = 0; i < 10; i++) g.advance(1 / 30);
      }
      g.hold(false);
      return out;
    }, !!(await p.evaluate(c => { const e = (window.OE_CITIES || []).find(q => q.id === c); return e && e.lean_pack; }, city)) && !/map=whole|district=off/.test(process.env.QUERY || '') && (process.env.TIER || 'low') === 'low');
    if (district.want !== district.on) { ok = false; errors.push(`a phone's district: ${district.want ? 'not loaded' : 'loaded where none was wanted'}`); }
    if (district.on && ((district.outside || []).length || (district.lost || []).length || (district.walked && !district.walked.held))) { ok = false; errors.push(`a phone's district: ${JSON.stringify(district)}`); }
    if (map) {
      if (map.moves.some(m => m.here !== undefined && m.here !== 0) || !map.moves[0].changed || !map.back) { ok = false; errors.push(`the map round the player: ${JSON.stringify(map)}`); }
    }
    await p.waitForTimeout(+(process.env.SETTLE || 8) * 1000);
    await part('the walk to the district\'s edge, settled');
    // AT=x,y: then the player is put there and the page settles, so that what only that place loads (a hero level fetched
    // near it alone, game.hero[].load_m: frame 5's Miyamasu, AT=521.9,-1074.1) is held with the rest at the peak
    if (process.env.AT) {
      const at = process.env.AT.split(',').map(Number);
      await p.evaluate(([x, y]) => { const g = window.__game; g.spawn([x, y]); for (let i = 0; i < 10; i++) g.advance(1 / 30); }, at);
      await p.waitForTimeout(+(process.env.SETTLE || 8) * 1000 + 6000);
      const lv = await p.evaluate(() => { const g = window.__game, H = g.hero && g.hero(); return H ? H.state().map(h => `${h.id} ${h.state}${h.shown ? ' shown' : ''}`).join(', ') : 'no levels'; });
      console.log(`  at ${at.join(', ')}: ${lv}`);
      // what each loaded level holds there: its textures (texels, four bytes each, a third more for the mips) and its
      // geometry (vertex and index bytes), each counted once, shared pictures where they are held (issue 105)
      const held = await p.evaluate(() => {
        const g = window.__game, H = g.hero && g.hero();
        if (!H || !H.levels) return [];
        const seenT = new Set(), seenG = new Set();
        return H.levels.filter(L => L.root).map(L => {
          let tex = 0, geo = 0, verts = 0, nTex = 0;
          const top = [];
          for (const r of [L.root, L.fineRoot]) if (r) r.traverse(o => {
            if (!o.isMesh) return;
            if (!seenG.has(o.geometry)) {
              seenG.add(o.geometry);
              for (const a of Object.values(o.geometry.attributes)) geo += a.array.byteLength;
              if (o.geometry.index) geo += o.geometry.index.array.byteLength;
              verts += o.geometry.attributes.position ? o.geometry.attributes.position.count : 0;
            }
            for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
              const t = m && m[k];
              if (!t || seenT.has(t) || !t.image || !t.image.width) continue;
              seenT.add(t); nTex++;
              const b = t.image.width * t.image.height * 4 * (t.generateMipmaps === false ? 1 : 4 / 3);
              tex += b; top.push([b, `${t.name || '?'} ${t.image.width}x${t.image.height}`]);
            }
          });
          top.sort((a, b) => b[0] - a[0]);
          return `${L.h.id}: textures ${(tex / 1048576).toFixed(1)} MB (${nTex}; ${top.slice(0, 4).map(q => `${(q[0] / 1048576).toFixed(1)} ${q[1]}`).join(', ')}), geometry ${(geo / 1048576).toFixed(1)} MB (${verts.toLocaleString()} vertices)`;
        });
      }).catch(e => [String(e)]);
      for (const l of held) console.log(`    ${l}`);
      // OWN=n: the n largest textures held there, each with the three.js texture and the meshes (or the pass) that hold it
      if (process.env.OWN) console.log(`    held by:\n      ${(await p.evaluate(n => {
        const g = window.__game, R = g.renderer, scene = g.Wd.world.parent || g.Wd.world, by = new Map();
        const note = (t, who) => { if (!t || !t.isTexture) return; const w = R.properties.get(t).__webglTexture; if (!w) return; if (!by.has(w)) by.set(w, { t, who: new Set() }); by.get(w).who.add(who); };
        scene.traverse(o => {
          if (!o.material) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            for (const k in m) if (m[k] && m[k].isTexture) note(m[k], `${o.name || o.type}${o.visible ? '' : ' (hidden)'}/${m.name || m.type}.${k}`);
            if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) note(v, `${o.name || o.type}/${m.name || m.type}.u.${k}`); }
          }
        });
        for (const r of window.__texAll || []) { const t = r.deref(); if (t) note(t, `made at ${t.__memAt}`); }
        return [...window.__mem.tex].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, n).map(([w, e]) => {
          const h = by.get(w);
          return `${(e.bytes / 1048576).toFixed(1)} MB ${e.label} ${h ? `"${h.t.name || ''}" ${[...h.who].slice(0, 3).join(', ')}${h.who.size > 3 ? ` +${h.who.size - 3}` : ''}` : '(no material: a target or a pass)'}${e.stack ? ` [${e.stack}]` : ''}`;
        });
      }, +process.env.OWN).catch(e => [String(e)])).join('\n      ')}`);
      if (process.env.HERO_SEEN) console.log(`    seen: ${await p.evaluate(() => {
        const g = window.__game, H = g.hero && g.hero(), V = window.OEVis, T = window.THREE;
        const box = new T.Box3(), c = new T.Vector3(), s = new T.Vector3();
        return H.levels.filter(L => L.root).map(L => {
          let n = 0, k = 0, vb = 0, vs = 0;
          L.root.traverse(o => {
            if (!o.isMesh) return;
            box.setFromObject(o); box.getCenter(c); box.getSize(s);
            const b = Object.values(o.geometry.attributes).reduce((a, q) => a + q.array.byteLength, 0) + (o.geometry.index ? o.geometry.index.array.byteLength : 0);
            n++; vb += b;
            if (!V || V.seen(c.x, -c.z, box.max.y, Math.hypot(s.x, s.z) / 2)) { k++; vs += b; }
          });
          return `${L.h.id} ${k}/${n} meshes (${(vs / 1048576).toFixed(1)} of ${(vb / 1048576).toFixed(1)} MB) live=${V && V.live} where=${V && JSON.stringify(V.where())}`;
        }).join('; ');
      }).catch(e => String(e))}`);
      await part(`at ${at.join(', ')}, settled`);
      // then a conversation's shot there, the camera's depth of field drawn for a few seconds (atmosphere.js: the post
      // stack's target made for it, let go a few seconds after it ends), held in the peak: frame 5's talk (issue 105). FX=0 leaves it out
      if (process.env.FX !== '0') {
        await p.evaluate(() => { const A = window.__game.atmos, f = A.camFx; A.__fx = f; A.camFx = o => f.call(A, o || { focus: 3, aperture: 0.08 }); });
        await p.waitForTimeout(6000);
        await part(`at ${at.join(', ')}, a conversation's depth of field`);
        // (and it stays up into the rain below: a conversation in the rain at night is the heaviest a player holds, and
        // the peak is read with both held. The shot used to end here and the rain begin six seconds of the wall later,
        // while the page lets the shot's target go a few seconds of its own frames after: on a slow run the target was
        // still held when the rain's came, on a quick one it had gone, and the peak read 257 to 260 MB by which, 266 to
        // 271 before issue 105: issues 110 and 141)
      }
    }
    // the heaviest hour: rain at ten at night, on the game's own clock and weather, drawn for WET seconds
    const wet = await p.evaluate(() => {
      const g = window.__game, c = g.clock;
      if (!g.weather || !g.setClock || !c) return false;
      g.setClock(c.y, c.m, c.d, 22 * 60);
      g.weather.set('rain', { now: true });
      return true;
    }).catch(() => false);
    const talking = await p.evaluate(() => !!window.__game.atmos.__fx).catch(() => false);
    if (wet) { await p.waitForTimeout(+(process.env.WET || 12) * 1000); await part(`rain at ten at night${talking ? ', the conversation still on' : ''}`); }
    if (talking) await p.evaluate(() => { const A = window.__game.atmos; A.camFx = A.__fx; delete A.__fx; });
  } catch (e) { ok = false; errors.push(String(e).slice(0, 200)); }
  stop = true;
  await sampler;
  let smaps = null;
  try {
    const r = procs().filter(q => q.type === 'renderer').sort((a, b) => b.pid - a.pid)[0], by = {};
    let name = '';
    for (const line of fs.readFileSync(`/proc/${r.pid}/smaps`, 'utf8').split('\n')) {
      const m = /^[0-9a-f]+-[0-9a-f]+ \S+ \S+ \S+ \S+\s*(.*)$/.exec(line);
      if (m) { name = (m[1] || '[anon]').replace(/\/.*\//, ''); continue; }
      const p = /^Pss:\s+(\d+)/.exec(line);
      if (p) by[name] = (by[name] || 0) + +p[1] * 1024;
    }
    smaps = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${MB(v)}`).join(', ');
  } catch (e) { /* gone */ }
  const r = await p.evaluate(top => window.__memReport(top), TOP).catch(() => null);
  const steps = await p.evaluate(() => window.__steps || []).catch(() => []);
  const trace = process.env.TRACE ? await p.evaluate(() => window.__mem.log).catch(() => []) : null; // (TRACE=1: the GPU memory's course, each megabyte up or down)
  // the pictures packed as ASTC blocks on the device (web/tex.js), where the renderer decodes them (SwiftShader does: run without xvfb-run)
  const astc = await p.evaluate(() => (window.OETex && OETex.stats.on ? { packed: OETex.stats.packed, kept: OETex.stats.kept, mb: OETex.stats.bytes / 1048576, worst: OETex.stats.worst, s: OETex.stats.ms / 1000, log: OETex.stats.log } : null)).catch(() => null);
  // a hero level's pictures on a phone: those the low tier does not draw are never decoded, the rest decoded one at a time
  // and made smaller as they come (gltf.js oeSmall). A level that came in with none of its pictures let go before their
  // decoding has lost the rule: its 89 MB of full-size pictures at once were an iPhone's death at the title (29 November)
  const small = await p.evaluate(() => { const g = window.__game, H = g && g.hero && g.hero(); return { st: window.OESmallStats || null, ready: H ? H.levels.filter(L => L.state === 'ready').length : 0 }; }).catch(() => null);
  if (small && small.ready && (!small.st || !small.st.dropped)) errors.push(`a hero level came in on the phone with no picture left undecoded (gltf.js oeSmall: ${JSON.stringify(small.st)})`);
  try { await cdp.send('HeapProfiler.collectGarbage'); } catch (e) { /* */ }
  const heapEnd = await heaps();
  // SNAP=file: a heap snapshot of the page after the collection, for tools/heap_owners.js (who keeps the array buffers)
  if (process.env.SNAP) {
    const out = fs.createWriteStream(process.env.SNAP.replace('%c', city));
    const chunk = e => out.write(e.chunk);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', chunk);
    await cdp.send('HeapProfiler.enable').catch(() => {});
    await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false }).catch(e => errors.push(String(e).slice(0, 200)));
    cdp.off('HeapProfiler.addHeapSnapshotChunk', chunk);
    await new Promise(r => out.end(r));
  }
  const split = await cdp.send('Runtime.getHeapUsage').catch(() => ({}));
  const tracked = process.env.TRACK ? await p.evaluate(() => window.__bufReport()).catch(e => [String(e)]) : null;
  let sampled = null;
  if (process.env.SAMPLE) {
    const { profile } = await cdp.send('HeapProfiler.getSamplingProfile');
    const by = {};
    const walk = (n, stack) => {
      const f = n.callFrame, here = f.url ? `${f.functionName || '(anon)'} ${f.url.split('/').slice(-2).join('/')}:${f.lineNumber + 1}` : f.functionName;
      const st = f.url && !/vendor\/three/.test(f.url) ? here : stack; // (the page's own line that asked, not three.js's)
      if (n.selfSize) by[st || here] = (by[st || here] || 0) + n.selfSize;
      for (const c of n.children) walk(c, st);
    };
    walk(profile.head, '');
    sampled = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => `${MB(v)} ${k}`);
  }
  // OWNERS=1: whose typed arrays the page holds: the scene's geometry by mesh, then what the game object reaches by key
  const owners = !process.env.OWNERS ? null : await p.evaluate(() => {
    const seen = new Set(), by = {}, add = (k, a) => { const b = a.buffer || a; if (seen.has(b)) return; seen.add(b); by[k] = (by[k] || 0) + b.byteLength; };
    const g = window.__game;
    g.Wd.world.traverse(o => {
      if (!o.geometry) return;
      const geo = o.geometry, mat = Array.isArray(o.material) ? o.material[0] : o.material, k = `mesh ${o.name || `${o.type}:${(mat && (mat.name || (mat.map && mat.map.name) || mat.type)) || ''}:${o.renderOrder}`}${o.parent && o.parent.name ? ` < ${o.parent.name}` : ''}`; // (a mesh without a name: by its material)
      for (const n in geo.attributes) if (geo.attributes[n].array) add(k, geo.attributes[n].array);
      if (geo.index && geo.index.array) add(k, geo.index.array);
      if (o.instanceMatrix && o.instanceMatrix.array) add(k, o.instanceMatrix.array);
    });
    const walk = (v, k, d, vis) => {
      if (!v || typeof v !== 'object' || vis.has(v)) return;
      vis.add(v);
      if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) { add(k, v); return; }
      if (d > 6 || v.isObject3D || v.isMaterial || v.isTexture || v instanceof Node || v === window) return;
      try { for (const c of Array.isArray(v) ? v : Object.values(v)) walk(c, k, d + 1, vis); } catch (e) { /* getter */ }
    };
    for (const k of Object.keys(g)) { try { walk(g[k], `game.${k}`, 0, new Set()); } catch (e) { /* getter */ } }
    for (const k of Object.keys(window)) if (/^OE|^__/.test(k) && k !== '__game' && k !== '__mem') { try { walk(window[k], k, 0, new Set()); } catch (e) { /* */ } }
    return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(v / 1048576).toFixed(1)} ${k}`);
  }).catch(e => [String(e)]);
  const pr = await p.evaluate(() => { const c = document.getElementById('game-gl'); return c ? { w: c.width, h: c.height } : null; }).catch(() => null);
  await ctx.close();
  return { city, ok, map, district, progs, parts, trace, steps, astc, smaps, owners, heapEnd, split, sampled, tracked, s: (Date.now() - t0) / 1000, heap: peakHeap, rss: hasProc ? peakRss : null, gl: r, canvas: pr, errors };
}

// the desktop's load to the title: the loader's upload before it, by its own log line
async function desktop(b, city) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } });
  await ctx.addInitScript(() => {
    const M = window.__deskBuf = { buf: new Map(), sum: 0 }, P = WebGL2RenderingContext.prototype, bind = P.bindBuffer, data = P.bufferData, del = P.deleteBuffer, bound = new Map();
    P.bindBuffer = function (t, x) { bound.set(t, x); return bind.call(this, t, x); };
    P.bufferData = function (t, d) { const x = bound.get(t); if (x) { const n = typeof d === 'number' ? d : d ? d.byteLength : 0; M.sum += n - (M.buf.get(x) || 0); M.buf.set(x, n); } return data.apply(this, arguments); };
    P.deleteBuffer = function (x) { M.sum -= M.buf.get(x) || 0; M.buf.delete(x); return del.call(this, x); };
  });
  const p = await ctx.newPage();
  watchPage(p);
  await pinClock(p, city, process.env.GAME_TIME || '2026-11-02T10:00');
  const lines = [], errors = [];
  p.on('console', m => { const t = m.text(); if (/^(buffers|late buffers|buildings):/.test(t)) lines.push(`${((Date.now() - t0) / 1000).toFixed(0)} s ${t}`); });
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  const t0 = Date.now();
  let title = null, gl = 0, move = null;
  try {
    await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.DESK_QUERY || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 250 });
    title = (Date.now() - t0) / 1000;
    gl = await p.evaluate(() => window.__deskBuf.sum);
    if (process.env.DESK_WAIT) { await p.waitForTimeout(+process.env.DESK_WAIT * 1000); lines.push(`(after ${process.env.DESK_WAIT} s more: ${await p.evaluate(() => { const g = window.__game, H = g.hero && g.hero(); return `the GPU's buffers ${(window.__deskBuf.sum / 1048576).toFixed(0)} MB; ${H ? H.state().map(h => `${h.id} ${h.state}`).join(', ') : ''}; the player at ${g.player.x.toFixed(0)}, ${g.player.y.toFixed(0)}`; })})`); }
    // the free game's map moved: the player taken to the map's far corner and back, the cell under the player whole each time
    move = await p.evaluate(async () => {
      const W = window.__game.Wd, st = W && W.mapStream, F = window.__game.scene.frame;
      if (!st) return null;
      const G = st.grid, at0 = st.at.slice(), v0 = st.vertices, out = { vertices: v0, moves: [] };
      const lodAt = (x, y) => st.lods[Math.floor((y - G.y0) / G.size) * G.nx + Math.floor((x - G.x0) / G.size)];
      const far = [at0[0] < (F.x[0] + F.x[1]) / 2 ? F.x[1] - 300 : F.x[0] + 300, at0[1] < (F.y[0] + F.y[1]) / 2 ? F.y[1] - 300 : F.y[0] + 300];
      for (const [x, y] of [far, at0]) {
        const n = await W.mapAt(x, y, true);
        out.moves.push({ changed: n, ms: Math.round(st.ms), vertices: st.vertices, here: lodAt(x, y) });
      }
      out.back = st.vertices === v0;
      return out;
    });
    if (!move || !move.back || move.moves.some(m => m.here !== 0 || !m.changed)) errors.push(`the map round the player: ${JSON.stringify(move)}`);
    // the sun's shadow map and the shadow cache's depth hold a depth image alone: three.js gives each a colour texture as
    // large as the map, which no draw reads (16 MB each at 4096 px), and world.js depthOnly lets it go
    const sh = await p.evaluate(() => { const W = window.__game.Wd; return W && W.shadowState ? W.shadowState() : null; });
    lines.push(`shadow maps: ${sh ? `${sh.size} px, colour image held by the sun's ${sh.colour[0]}, the cache's ${sh.colour[1]}` : 'none'}`);
    if (!sh || sh.colour[0] !== false || sh.colour[1] !== false) errors.push(`a shadow framebuffer holds a colour image no draw reads, or was not built (world.js depthOnly): ${JSON.stringify(sh)}`);
  } catch (e) { errors.push(String(e).slice(0, 200)); }
  await ctx.close();
  const up = lines.map(l => /^\d+ s buffers: (\d+) objects, (\d+) MB/.exec(l)).filter(Boolean);
  // (the loader's own set: a model that comes late, a hero level, is sent when it has come, before the title on one run
  // and after it on the next, and says so in its own line, which is listed and not counted: issue 159)
  const late = lines.map(l => /^\d+ s late buffers: (\d+) objects, (\d+) MB/.exec(l)).filter(Boolean);
  return { title, gl, move, upload: up.length ? up.reduce((a, m) => a + +m[2], 0) : null, late: late.reduce((a, m) => a + +m[2], 0), lines, errors };
}

(async () => {
  const b = await chromium.launch(Object.assign({ logger: browserLog() }, process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--enable-precise-memory-info'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] }));
  const out = [];
  let fail = false;
  if (process.env.PHONE !== '0') for (const city of cities) {
    const m = await measure(b, city);
    out.push(m);
    const gpu = m.gl ? m.gl.peak : 0, heap = m.heapEnd || m.heap; // the heap once it has settled (a collection after the run)
    const over = [];
    if (!m.ok) over.push('did not load');
    if (gpu > GPU_MB * 1048576) over.push(`GPU ${MB(gpu)} MB over ${GPU_MB}`);
    if (heap > HEAP_MB * 1048576) over.push(`heap ${MB(heap)} MB over ${HEAP_MB}`);
    if ((m.errors || []).some(e => /no picture left undecoded/.test(e))) over.push('a hero level\'s pictures decoded whole (gltf.js oeSmall)');
    if (m.progs && m.progs.dup > DUP_MAX) over.push(`${m.progs.dup} programs compiled from a text another program has, over ${DUP_MAX}: ${m.progs.twice.join(', ')}`);
    if (over.length) fail = true;
    if (process.env.JSON) continue;
    console.log(`${over.length ? 'FAIL' : 'ok  '} ${city}: GPU peak ${MB(gpu)} MB (${(GPU_MB - gpu / 1048576).toFixed(1)} MB under its ${GPU_MB}; textures ${m.gl ? MB(m.gl.tex) : '?'}, buffers ${m.gl ? MB(m.gl.buf) : '?'}, renderbuffers ${m.gl ? MB(m.gl.rb) : '?'} at the end; canvas ${m.canvas ? `${m.canvas.w}x${m.canvas.h}` : '?'}), JS heap peak ${MB(m.heap)} MB (${MB(m.heapEnd)} at the end after a collection: page objects ${MB(m.split.usedSize || 0)}, its array buffers ${MB(m.split.backingStorageSize || 0)}), ${m.rss ? `renderer process ${MB(m.rss.renderer)} MB, GPU process ${MB(m.rss.gpu)} MB` : 'process memory unavailable'}, ${m.s.toFixed(0)} s${over.length ? ` - ${over.join('; ')}` : ''}`);
    if (m.astc) {
      console.log(`     pictures in ASTC blocks: ${m.astc.packed} packed (${m.astc.mb.toFixed(1)} MB of blocks, the worst ${m.astc.worst.toFixed(1)} dB), ${m.astc.kept} kept as they were`);
      if (process.env.ASTC_LOG) for (const l of m.astc.log) console.log(`       ${l.kept ? 'kept  ' : 'packed'} ${String(l.w).padStart(4)}x${String(l.h).padEnd(4)} ${l.db == null ? '' : `${l.db} dB`}${l.adb ? ` alpha ${l.adb}` : ''} ${l.name}${l.why ? ` (${l.why})` : ''}`);
    }
    if (process.env.STEPS && m.steps && m.steps.length) console.log(`     the load's steps (second, GPU MB, heap MB): ${m.steps.map(q => `${q.step} ${q.t}s ${MB(q.gpu)}/${MB(q.heap)}`).join(' | ')}`);
    if (m.parts && m.parts.length) { // (the part the peak rose in last is the one it fell in)
      let at = m.parts[0].name;
      for (let i = 1; i < m.parts.length; i++) if (m.parts[i].peak > m.parts[i - 1].peak) at = m.parts[i].name;
      console.log(`     the peak fell in: ${at}; held as each part ended: ${m.parts.map(q => `${q.name} ${MB(q.now)} MB (peak so far ${MB(q.peak)})`).join(', ')}`);
    if (m.progs) console.log(`     programs: ${m.progs.n}, ${m.progs.dup} of them compiled from a text another has${m.progs.twice.length ? ` (${m.progs.twice.join(', ')})` : ''}`);
    }
    if (m.trace) { let k = 0; for (const [t, sum, what] of m.trace) { while (k < m.parts.length && m.parts[k].t < t) console.log(`       -- ${m.parts[k++].name} ended`); console.log(`       ${t.toFixed(2)} s ${(sum / 1048576).toFixed(1)} MB ${what}`); } }
    if (m.district && m.district.on) console.log(`     a phone's district: ${m.district.frame[0].join('..')} by ${m.district.frame[1].join('..')} m, ${m.district.quests} quests${m.district.walked ? `; a walk out at ${m.district.walked.end.map(Math.round)} stopped at ${m.district.walked.to}${m.district.said ? ', and the game said so' : ''}` : ''}`);
    if (m.map) console.log(`     the map round the player: ${m.map.cells} cells, ${m.map.vertices.toLocaleString()} vertices of buildings; to the far corner ${m.map.moves[0].changed} cells built again in ${m.map.moves[0].ms} ms (${m.map.moves[0].vertices.toLocaleString()} vertices there), back ${m.map.moves[1].changed} in ${m.map.moves[1].ms} ms`);
    for (const e of m.errors || []) if (/the map round/.test(e)) console.log(`     ${e}`);
    if (m.gl) {
      console.log(`     textures (${m.gl.nTex}): ${m.gl.topTex.join(', ')}`);
      console.log(`     buffers (${m.gl.nBuf}): ${m.gl.topBuf.join(', ')}`);
      if (m.owners) console.log(`     typed arrays (MB) by owner: ${m.owners.join(', ')}`);
      if (m.tracked) console.log(`     live array buffers (MB) by where they came from:\n       ${m.tracked.join('\n       ')}`);
      if (m.sampled) console.log(`     live objects (MB) by where they were made:\n       ${m.sampled.join('\n       ')}`);
      if (m.smaps) console.log(`     renderer memory by mapping: ${m.smaps}`);
      if (m.gl.topRb.length) console.log(`     renderbuffers: ${m.gl.topRb.join(', ')}`);
    }
    for (const e of m.errors.slice(0, 5)) console.log(`     error: ${e}`);
  }
  if (process.env.DESK !== '0') for (const city of cities) {
    const DESK_MB = +(process.env.MEM_DESK || 140), d = await desktop(b, city);
    const bad = d.upload == null || d.upload > DESK_MB || d.errors.length;
    if (bad) fail = true;
    if (!process.env.JSON) {
      console.log(`${bad ? 'FAIL' : 'ok  '} ${city} on a desktop: ${d.upload == null ? 'no upload logged' : `${d.upload} MB of vertex buffers sent by the loader`} (budget ${DESK_MB}${d.late ? `; ${d.late} MB more by models that came late, while the page was watched` : ''}), the title after ${d.title == null ? '?' : d.title.toFixed(0)} s, the GPU's buffers then ${MB(d.gl)} MB`);
      for (const l of d.lines) console.log(`     ${l}`);
      if (d.move) console.log(`     the map round the player: ${d.move.vertices.toLocaleString()} vertices of buildings; to the far corner ${d.move.moves[0].changed} cells built again in ${d.move.moves[0].ms} ms, back ${d.move.moves[1].changed} in ${d.move.moves[1].ms} ms`);
      for (const e of d.errors.slice(0, 5)) console.log(`     error: ${e}`);
    }
    out.push(Object.assign({ city, desktop: true }, d));
  }
  if (process.env.JSON) console.log(JSON.stringify(out, null, 1));
  await b.close();
  process.exit(fail ? 1 : 0);
})();
