// Your car driven at every road deck a car in the drive area can reach (the bridges, ramps and viaducts decks.js lays
// from the map's lines; the owner's report: the car stood on the footway inside the Shuto's ramp at Shibuya, "it clips
// straight through it"). Each run of deck that touches the planned area (game.bounds.ground) is driven by the car's own
// physics (cars.js drive().step, the game's clock held, the traffic left out):
//   up      from the road 18 m before each end of the deck on the ground, along the deck, 40 m onto it: it must
//           climb on with no step it can't take, and stand on the deck as drawn
//   down    from 30 m up the deck, down past that end onto the road: no drop at the end (a deck's end standing over
//           the road it joins: closed #173)
//   side    at each low span (the slab 0.3 to 4 m over the ground beside it), across from 7 m off its edge at 8 m/s
//   rail    from the deck's middle across at its parapet
// It fails where the car's body is ever inside a deck's slab or parapet as drawn (decks.js mesh: the surface, THICK
// under it, a parapet PARAPET over it PARAPET_W inside each edge), measured from the drawn geometry and not from the
// car's own collision, where an up or a down run stands short of its end, and where an end steps more than a kerb.
//   xvfb-run -a node tools/deck_drive.js [outDir]       (STILLS=1 with outDir: a chase still of each place that
//                                                        failed, or of every place with STILLS=all; PHONE=1 a phone's;
//                                                        STILLS=at STILL_AT="x,y[,1 side|2 rail|3 up];...": the drive that
//                                                        starts nearest each place, played and taken from the chase camera)
//   ONLY=60,61  the runs to drive (by their index in deckPlan.runs, as the list prints them)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startPlay } = require('./start_play');
const OUT = process.argv[2] || '';
const STILLS = process.env.STILLS || '';
const PHONE = !!process.env.PHONE;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = PHONE ? await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    : await b.newContext({ viewport: STILLS ? { width: 1440, height: 900 } : { width: 640, height: 400 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(([q]) => { try { localStorage.setItem('bh-quality', q); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } }, [STILLS ? 'high' : 'low']);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1${process.env.BAKE_OFF ? '&bake=off' : ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await startPlay(p);
  await p.evaluate(() => { const g = window.__game; if (g.cine && g.cine.active) g.cine.skip(); });
  await p.waitForFunction(() => window.__game.myCar && window.__game.myCar(), null, { timeout: 180000 });
  await p.evaluate(() => window.__game.hold(true));
  const res = await p.evaluate(([only]) => {
    const g = window.__game, nav = g.nav, D = g.myCar().D, C = g.myCar().C, st = D.st, poly = g.G.bounds.ground.poly;
    const THICK = 0.9, PARAPET = 0.9, KERB = (window.OECars && OECars.CAR_STEP) || 0.25; // (decks.js, cars.js)
    const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
    // (where a car can be: inside the area and short of its last SOFT metres, where bounds.js brakes it to a stop)
    const SOFT = g.G.bounds.ground.soft || 22;
    const toEdge = (x, y) => { let m = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return m; };
    const reach = (x, y) => inside(x, y) && toEdge(x, y) > SOFT;
    // the run's drawn segments (nav's decks are the runs' pieces: decksAt hands each with its height)
    // is a point of the car's body, its wheels at z, in a deck's slab or parapet as drawn? (the body from its bumper, a
    // little over a kerb, to 1.4 m: what is lower is a kerb it mounts, what is higher it passes under)
    // (in by more than TOL: what is measured here, the body's height from its pitch and the floor along its axis, and what
    // the car reckons, from the floor it reaches at each end, part by a few centimetres crawling up a steep bank)
    const TOL = 0.05, z0b = KERB + 0.1 + TOL, z1b = 1.4 - TOL; // (a car's bumper is about 0.35 m up)
    function inDeck(x, y, z) {
      let hit = null;
      nav.decksAt(x, y, (h, d) => {
        if (hit) return;
        if (h > z + z0b && h - THICK < z + z1b) { hit = { what: 'slab', over: +(h - z).toFixed(2) }; return; }
        if (!d.par) return;
        const ex = (d.bx - d.ax) / d.L, ey = (d.by - d.ay) / d.L, sv = -(x - d.ax) * ey + (y - d.ay) * ex, t = Math.max(0, Math.min(1, ((x - d.ax) * ex + (y - d.ay) * ey) / d.L));
        const hs = d.hl ? (sv > 0 ? d.hl : d.hr) : null, hw = hs ? hs[0] + (hs[1] - hs[0]) * t : d.hw;
        if (Math.abs(sv) < hw - d.par) return;
        // (the parapets the mesh draws on this piece: none where another deck at that level carries on past the edge,
        // decks.js parapetSides, which game.js hands to nav's pieces as pl and pr)
        const drawn = d.pl !== undefined ? (sv > 0 ? d.pl : d.pr) : true;
        if (drawn && h + PARAPET > z + z0b && h < z + z1b) hit = { what: 'parapet', over: +(h - z).toFixed(2) };
      });
      return hit;
    }
    function bodyIn() {
      const fx = Math.sin(st.h), fy = Math.cos(st.h);
      for (const u of [C.half - 0.1, C.half / 2, 0, -C.half / 2, 0.1 - C.half]) {
        // (the body's height at each point down its length: on the floor under its axis there, where one is within 0.35 m
        // of where the car's pitch puts it, since the pitch eases in behind the slope and up a 12 % ramp the bonnet read
        // 0.31 m under the deck it stood on; the same across it, as the body is one piece)
        const ax = st.x + fx * u, ay = st.y + fy * u, ze = st.z + Math.sin(-st.pitch || 0) * u, f = u ? nav.floorAt(ax, ay, ze + 0.35 - nav.STEP, true) : null, zb = f && f.z > ze ? f.z : ze;
        for (const w of [C.hw - 0.05, 0, 0.05 - C.hw]) {
          const x = ax + fy * w, y = ay - fx * w, h = inDeck(x, y, zb);
          if (h) return Object.assign(h, { x: +x.toFixed(1), y: +y.toFixed(1) });
        }
      }
      return null;
    }
    const posts = []; const postsNear = (x, y, r) => { posts.length = 0; if (g.posts && g.posts.near) g.posts.near(x, y, r, q => posts.push(q)); return posts; };
    const floorAt = (x, y, z) => { const f = nav.floorAt(x, y, z - (nav.STEP - KERB), true); return f ? f.z : null; };
    // put the car at (x, y) heading h, on what it would stand on there (reached from zHint)
    function place(x, y, h, zHint) {
      const f = floorAt(x, y, zHint + KERB);
      Object.assign(st, { x, y, z: f != null ? f : zHint, h, vx: 0, vy: 0, r: 0, steer: 0, vz: 0, air: false, reverse: false, pitch: 0, roll: 0, v: 0, speed: 0 });
      return f != null;
    }
    // drive along the polyline P ([x, y] ...) at about vWant, steering onto it, until s along it reaches sEnd or time out
    function follow(P, vWant, sEnd, T) {
      const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const proj = () => { let best = null; for (let i = 0; i + 1 < P.length; i++) { const ax = P[i][0], ay = P[i][1], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((st.x - ax) * dx + (st.y - ay) * dy) / L2)), d = Math.hypot(st.x - ax - dx * t, st.y - ay - dy * t); if (!best || d < best.d) best = { d, s: cum[i] + t * Math.sqrt(L2) }; } return best; };
      const at = s => { let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]))); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
      const dt = 1 / 60, ev = [];
      let t = 0, still = 0, q = proj(), worst = null, events = [];
      while (t < T && q.s < sEnd) {
        const [tx, ty] = at(q.s + 7), want = Math.atan2(tx - st.x, ty - st.y), turn = Math.max(-1, Math.min(1, ang(want - st.h) * 2));
        ev.length = 0;
        D.step(dt, { fwd: st.v < vWant ? 1 : 0, turn, handbrake: false }, { boxes: [], people: [], posts: postsNear(st.x, st.y, 10) }, ev);
        for (const e of ev) if (e.speed > 1) events.push(`${e.type}${e.what ? ':' + e.what : ''}`);
        const bi = bodyIn(); if (bi && !worst) worst = Object.assign(bi, { s: +q.s.toFixed(1) });
        still = st.speed < 0.3 ? still + dt : 0;
        if (still > 2.5) break;
        t += dt; q = proj();
      }
      const left = sEnd - q.s, off = q.d;
      return { s: q.s, reached: q.s >= sEnd, inside: worst, events: [...new Set(events)], z: st.z, at: `${st.x.toFixed(1)},${st.y.toFixed(1)} z ${st.z.toFixed(2)}, ${off.toFixed(1)} m off the way, ${left.toFixed(1)} m short` };
    }
    // straight across from (x, y) heading h at vWant for T seconds (or until it stops)
    function across(x, y, h, z, vWant, T) {
      if (!place(x, y, h, z)) return null;
      const dt = 1 / 60, ev = []; let t = 0, worst = null, events = [], still = 0;
      while (t < T) {
        ev.length = 0;
        D.step(dt, { fwd: st.v < vWant ? 1 : 0, turn: 0, handbrake: false }, { boxes: [], people: [], posts: postsNear(st.x, st.y, 10) }, ev);
        for (const e of ev) if (e.speed > 1) events.push(`${e.type}${e.what ? ':' + e.what : ''}`);
        const bi = bodyIn(); if (bi && !worst) worst = bi;
        still = st.speed < 0.3 ? still + dt : 0;
        if (still > 1.5) break;
        t += dt;
      }
      return { inside: worst, events: [...new Set(events)] };
    }
    // the road a deck's end at (x, y, z) joins, len metres of it away from the deck (which runs along (ux, uy)), far end
    // first: the deck's own line on past its end, or straight on where the line ends
    function approach(x, y, z, ux, uy, len) {
      const out = [], a = {}, q = g.roadNet.nearest(x, y, 6, z, 2.5);
      if (q) {
        g.roadNet.at(q.line, q.s, a);
        const dir = a.hx * ux + a.hy * uy > 0 ? -1 : 1, Ln = g.roadNet.L[q.line].len;
        for (let k = 2; k <= len; k += 2) { const s = q.s + dir * k; if (s < 0 || s > Ln) break; g.roadNet.at(q.line, s, a); out.push([a.x, a.y]); }
      }
      let [lx, ly] = out.length ? out[out.length - 1] : [x, y], dx = -ux, dy = -uy;
      if (out.length > 1) { const [px, py] = out[out.length - 2], d = Math.hypot(lx - px, ly - py) || 1; dx = (lx - px) / d; dy = (ly - py) / d; }
      for (let k = out.length * 2 + 2; k <= len; k += 2) { lx += dx * 2; ly += dy * 2; out.push([lx, ly]); }
      return out.reverse();
    }
    // can the car stand at (x, y) heading h, near z: its footprint over no ledge of more than a kerb, on no drop, in no deck?
    function standsAt(x, y, h, z) {
      const fx = Math.sin(h), fy = Math.cos(h), base = floorAt(x, y, z + KERB);
      if (base == null) return false;
      for (const u of [C.half - 0.1, 0, 0.1 - C.half]) for (const w of [C.hw - 0.05, 0, 0.05 - C.hw]) {
        const px = x + fx * u + fy * w, py = y + fy * u - fx * w, lo = floorAt(px, py, base + KERB), hi = nav.floorAt(px, py, base + 0.1, true);
        if (lo == null || lo < base - 0.6 || (hi && hi.z > lo + KERB) || inDeck(px, py, lo)) return false;
      }
      return true;
    }
    // is the road to a deck's end one a car drives? (each 2 m of it but its last 3, where the deck's foot is)
    function drivable(way) {
      let z = nav.terrain(way[0][0], way[0][1]);
      for (let i = 0; i + 1 < way.length; i++) {
        const [x, y] = way[i], [x2, y2] = way[i + 1], f = floorAt(x, y, z + KERB);
        if (f == null) return false;
        z = f;
        if (Math.hypot(x2 - way[way.length - 1][0], y2 - way[way.length - 1][1]) < 3) break;
        if (!standsAt(x, y, Math.atan2(x2 - x, y2 - y), z)) return false;
      }
      return true;
    }
    const runs = [], fails = [], places = [], closed = [], starts = [];
    window.__deckDrive = { across, place, follow };
    g.deckPlan.runs.forEach((r, ri) => {
      if (r.kind !== 'road' || !r.pts.some(q => inside(q[0], q[1]))) return;
      if (only && !only.includes(ri)) return;
      const P = r.pts, n = P.length, lift = P.map(q => q[2] - nav.terrain(q[0], q[1]));
      const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const L = cum[n - 1], row = { ri, c: r.c, w: +r.w.toFixed(1), L: +L.toFixed(0), a: P[0].slice(0, 2).map(v => +v.toFixed(0)), b: P[n - 1].slice(0, 2).map(v => +v.toFixed(0)), top: +Array.from(lift).reduce((m, v) => Math.max(m, v), -Infinity).toFixed(1), tests: 0 };
      runs.push(row);
      const fail = (kind, why, x, y, h) => { fails.push(`run ${ri} (${r.c}) ${kind}: ${why}`); places.push({ ri, kind, x, y, h }); };
      // up and down each end on the ground
      for (const [e, sg] of [[0, 1], [n - 1, -1]]) {
        if (lift[e] > 1.6) continue; // (an end on another deck: the next run carries on)
        const i2 = e + sg, dx = P[i2][0] - P[e][0], dy = P[i2][1] - P[e][1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
        // the way up: from the road before the end (straight on from the deck's first piece), along the deck
        const road = approach(P[e][0], P[e][1], P[e][2], ux, uy, 18), way = road.slice();
        for (let i = e; i >= 0 && i < n; i += sg) way.push([P[i][0], P[i][1]]);
        const sOn = 18 + Math.min(40, L - 2);
        if (!reach(way[0][0], way[0][1]) || !reach(P[e][0], P[e][1])) continue; // (an end the car is braked short of)
        if (place(way[0][0], way[0][1], Math.atan2(way[1][0] - way[0][0], way[1][1] - way[0][1]), nav.terrain(way[0][0], way[0][1]))) {
          row.tests++; starts.push({ ri, kind: 'up', x: way[0][0], y: way[0][1], h: st.h, z: st.z, way, sOn });
          const u = follow(way, 8, sOn, 40), open = drivable(road.concat([[P[e][0], P[e][1]]]));
          // (an end whose road is no road for a car, a median or another deck's foot where the data's line runs: no way
          // on, so only the body is held out of the deck there)
          if (!open) closed.push(`run ${ri} (${r.c}): its end at ${P[e][0].toFixed(0)},${P[e][1].toFixed(0)} has no road to it a car can drive${u.reached ? '' : `; driven at it, the car stood ${(18 - u.s).toFixed(1)} m short`}`);
          if (!u.reached && open) fail('up', `stood ${(u.s - 18).toFixed(1)} m along the deck from its end at ${P[e][0].toFixed(0)},${P[e][1].toFixed(0)}: at ${u.at} (${u.events.join(' ') || 'no event'})`, st.x, st.y, st.h);
          if (u.inside) fail('up', `the body in the deck's ${u.inside.what} (${u.inside.over} m over the wheels) at ${u.inside.x},${u.inside.y}, ${(u.inside.s - 18).toFixed(1)} m from its end`, u.inside.x, u.inside.y, st.h);
        }
        // the way down: from 30 m up the deck, down past the end onto the road
        const back = way.slice(road.length).reverse(); back.push(...road.slice().reverse());
        const bc = [0]; for (let i = 1; i < back.length; i++) bc.push(bc[i - 1] + Math.hypot(back[i][0] - back[i - 1][0], back[i][1] - back[i - 1][1]));
        const s0 = Math.max(0, bc[bc.length - 1] - 18 - Math.min(30, L - 2)), k0 = bc.findIndex(c => c >= s0), dn = back.slice(Math.max(0, k0));
        const hd = Math.atan2(dn[1][0] - dn[0][0], dn[1][1] - dn[0][1]), zi = r.pts[Math.max(0, Math.min(n - 1, e + sg * (way.length - road.length - 1 - k0)))];
        let zd = null; nav.decksAt(dn[0][0], dn[0][1], h => { if (zd === null || Math.abs(h - (zi ? zi[2] : h)) < Math.abs(zd - (zi ? zi[2] : h))) zd = h; });
        if (zd != null && place(dn[0][0], dn[0][1], hd, zd)) {
          row.tests++;
          const zEnd = floorAt(P[e][0], P[e][1], P[e][2] + 0.5), zBefore = (() => { let z = null; nav.decksAt(P[e][0] + ux * 1.5, P[e][1] + uy * 1.5, h => { if (z === null || Math.abs(h - P[e][2]) < Math.abs(z - P[e][2])) z = h; }); return z; })();
          const v = follow(dn, 8, bc[bc.length - 1] - s0 - 18 + 8, 40); // (8 m past the deck's end, on the road)
          const out = drivable(road.concat([[P[e][0], P[e][1]]]));
          if (!v.reached && out) fail('down', `stood short of the road past its end at ${P[e][0].toFixed(0)},${P[e][1].toFixed(0)}: at ${v.at} (${v.events.join(' ') || 'no event'})`, st.x, st.y, st.h);
          if (v.inside) fail('down', `the body in the deck's ${v.inside.what} at ${v.inside.x},${v.inside.y}`, v.inside.x, v.inside.y, st.h);
          if (zBefore != null && zEnd != null && Math.abs(zBefore - zEnd) > KERB) fail('down', `its end at ${P[e][0].toFixed(0)},${P[e][1].toFixed(0)} steps ${(zBefore - zEnd).toFixed(2)} m onto the road`, P[e][0], P[e][1], hd);
        }
      }
      // across at the low spans, from each side
      for (let s = 4; s < L - 4; s += 10) {
        let i = 1; while (i < n - 1 && cum[i] < s) i++;
        const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), x = P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, y = P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t;
        const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        const z = P[i - 1][2] + (P[i][2] - P[i - 1][2]) * t;
        for (const sd of [1, -1]) {
          const ox = x + nx * sd * (r.w / 2 + 7), oy = y + ny * sd * (r.w / 2 + 7), gz = nav.terrain(ox, oy), over = z - gz;
          if (over < 0.3 || over > 4 || !reach(ox, oy)) continue;
          if (nav.offGround(ox, oy) || floorAt(ox, oy, gz + KERB) == null || Math.abs(floorAt(ox, oy, gz + KERB) - gz) > 0.5) continue;
          // (a start the car could stand at: not in a wall or a deck)
          const h = Math.atan2(-nx * sd, -ny * sd);
          if (!place(ox, oy, h, gz) || bodyIn()) continue;
          row.tests++; starts.push({ ri, kind: 'side', x: ox, y: oy, h, z: gz });
          const a = across(ox, oy, h, gz, 8, 2.2);
          if (a && a.inside) fail('side', `driven at its side ${s.toFixed(0)} m along (the deck ${over.toFixed(1)} m up), the body in its ${a.inside.what} at ${a.inside.x},${a.inside.y}`, ox, oy, h);
        }
        // at its parapet from its middle, where it stands half a metre up or more
        if (r.parapet !== false && z - nav.terrain(x, y) > 0.5 && reach(x, y)) for (const sd of [1, -1]) {
          const h = Math.atan2(nx * sd, ny * sd);
          if (!place(x, y, h, z)) continue;
          if (Math.abs(st.z - z) > 0.3) continue;
          row.tests++; starts.push({ ri, kind: 'rail', x, y, h, z });
          const a = across(x, y, h, z, 6, 2.2);
          if (a && (a.inside || Math.abs(st.z - z) > 1)) fail('rail', `driven at its parapet ${s.toFixed(0)} m along, ${a.inside ? `the body in its ${a.inside.what} at ${a.inside.x},${a.inside.y}` : `off the deck to ${st.z.toFixed(1)} m (${(z - st.z).toFixed(1)} m down)`}`, x, y, h);
        }
      }
    });
    return { runs, fails, places, closed, starts };
  }, [ONLY]);
  for (const r of res.runs) console.log(`run ${r.ri} ${r.c} ${r.w} m wide, ${r.L} m from ${r.a} to ${r.b}, ${r.top} m up at most: ${r.tests} drives`);
  const n = res.runs.reduce((s, r) => s + r.tests, 0);
  for (const c of res.closed) console.log(`closed ${c}`);
  for (const f of res.fails) console.log(`FAIL ${f}`);
  console.log(`${res.fails.length ? 'FAIL' : 'ok  '} ${res.runs.length} road decks in the drive area, ${n} drives, ${res.fails.length} faults`);
  if (OUT && STILLS === 'at') {
    // a still of each place in STILL_AT ("x,y;x,y..."): the drive at a deck that starts nearest it (at its side, or at
    // its parapet from the deck) played as the check plays it, then the car at the wheel where it ended, from the chase
    // camera: on main and on a fix the same places
    const want = (process.env.STILL_AT || '').split(';').filter(Boolean).map(q => q.split(',').map(Number));
    // (your car is shown once its shaders are compiled, game.js parkLater: the frames run until it is)
    await p.evaluate(() => window.__game.hold(false));
    // (and shown here when that waits on more than the stills give it: a shader compiled in the frame that draws it is
    // only a slow frame in a still)
    await p.waitForFunction(() => window.__game.myCar().C.group.visible, null, { timeout: 60000, polling: 1000 }).catch(() => p.evaluate(() => { window.__game.myCar().C.group.visible = true; }));
    for (const [k, [wx, wy, wk]] of want.entries()) {
      const pool = res.starts.filter(q => !wk || q.kind === ['', 'side', 'rail', 'up'][wk]);
      const q = pool.reduce((b, c) => (!b || Math.hypot(c.x - wx, c.y - wy) < Math.hypot(b.x - wx, b.y - wy) ? c : b), null);
      if (!q) continue;
      const end = await p.evaluate(qq => { const g = window.__game, dd = window.__deckDrive; g.hold(true);
        const a = qq.kind === 'up' ? (dd.place(qq.x, qq.y, qq.h, qq.z), dd.follow(qq.way, 8, Math.min(qq.sOn, 30), 12)) : dd.across(qq.x, qq.y, qq.h, qq.z, 8, 2.2); const st = g.myCar().D.st;
        return { inside: a && a.inside, x: st.x, y: st.y, z: st.z, h: st.h }; }, q);
      // (at the wheel where it stopped, the game stepped on its own clock until the chase camera is round behind it: the
      // world held, the car at rest)
      await p.evaluate(e => { const g = window.__game, st = g.myCar().D.st;
        if (g.player.mode !== 'car') g.enterCar();
        Object.assign(st, { x: e.x, y: e.y, z: e.z, h: e.h, vx: 0, vy: 0, r: 0, vz: 0, v: 0, speed: 0 });
        for (let i = 0; i < 20; i++) { Object.assign(st, { vx: 0, vy: 0, r: 0 }); g.frame(0.1); }
        // (and seen from behind it, drawn back and up, through the game's film camera as tools/scramble_shot.js frames a
        // view: the chase view's own camera stood over the deck's far side, which hid the car)
        const fx = Math.sin(st.h), fy = Math.cos(st.h), W = (x, y, z) => new THREE.Vector3(x, z, -y);
        const pose = { pos: W(st.x - fx * 9, st.y - fy * 9, st.z + 4.5), look: W(st.x + fx * 4, st.y + fy * 4, st.z + 0.6) };
        g.cine.stop(); g.cine.play(() => pose, 1e9, { label: 'film' });
        for (let i = 0; i < 4; i++) g.frame(0.1); }, end); // (frame: the world and the camera)
      await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))); // (drawn: a frame in software takes seconds)
      if (process.env.DEBUG) console.log(await p.evaluate(() => { const g = window.__game, C = g.myCar().C, c = g.camera.position; let n = 0, v = 0; C.group.traverse(o => { if (o.isMesh) { n++; if (o.visible) v++; } }); return JSON.stringify({ vis: C.group.visible, n, v, cam: [c.x, c.y, -c.z].map(x => +x.toFixed(1)), car: [C.group.position.x, C.group.position.y, -C.group.position.z].map(x => +x.toFixed(1)), mode: g.cam.mode, layers: C.group.layers.mask }); }));
      const name = `${PHONE ? 'phone' : 'desktop'}_${k}_${q.kind}_${Math.round(q.x)}_${Math.round(q.y)}.png`;
      await p.screenshot({ path: path.join(OUT, name) });
      await p.evaluate(() => window.__game.cine.stop());
      console.log(`still ${name}: ${end.inside ? `the body in the deck's ${end.inside.what}` : 'held out of the deck'}`);
    }
  } else if (OUT && STILLS) {
    // a chase still of each place: the car put there at rest, at the wheel
    const seen = new Set(), list = STILLS === 'all' ? res.places : res.places.filter(q => !seen.has(q.ri + q.kind) && seen.add(q.ri + q.kind));
    await p.evaluate(() => window.__game.hold(false));
    for (const [k, q] of list.slice(0, 12).entries()) {
      await p.evaluate(qq => { const g = window.__game, st = g.myCar().D.st, f = g.nav.floorAt(qq.x, qq.y, g.nav.terrain(qq.x, qq.y) + 0.3, true);
        Object.assign(st, { x: qq.x, y: qq.y, z: f ? f.z : g.nav.terrain(qq.x, qq.y), h: qq.h, vx: 0, vy: 0, r: 0, steer: 0, vz: 0, air: false });
        if (g.player.mode !== 'car') g.enterCar(); g.cam.mode = 'chase'; }, q);
      await p.waitForTimeout(4000);
      await p.screenshot({ path: path.join(OUT, `${PHONE ? 'phone' : 'desktop'}_${k}_run${q.ri}_${q.kind}.png`) });
    }
  }
  await b.close();
  process.exit(res.fails.length ? 1 : 0);
})();
