// Your car set down behind a taxi of the traffic, for the pursuits' harnesses (tools/pursuit_play.js, tools/walk_play.js):
// the tail's phone rings only with a taxi just ahead of your car (web/game/pursuit.js taxiAhead: 16 to 75 m ahead, going
// your way, in sight). Set down 30 m straight behind a taxi on the move, with no car within 6 m there, the harnesses found
// none in 75 s about one walk in ten on the runners ("no taxi on the move to set your car behind"): where the traffic
// queues, cars stand 7 m apart and every place 30 m behind a taxi had a car beside it; on a bend the place straight behind
// was off the carriageway. So each taxi of the traffic is tried at every distance behind it along its own lane, from the
// one asked outwards (20 to 70 m), on the move first and then any of them, stood in a queue too; the first place that is
// on the carriageway, on the floor, clear of the traffic, and from which the game offers that taxi as the one ahead, is
// taken. install(page) once the game is up; then window.__taxiBehind(back) in the page: { c, b } or null, your car at
// its wheel behind the taxi, at its pace.
async function install(page) {
  await page.evaluate(() => {
    window.__taxiBehind = (back = 30, tries = 300, skip = []) => { // (skip: taxis tried already, which had no way to ring for)
      const g = window.__game, S = g.pursuit(), P = g.player, R = g.roadNet, q0 = {}, q = {};
      const ds = []; for (let b = 20; b <= 70; b += 2.5) ds.push(b);
      ds.sort((u, v) => Math.abs(u - back) - Math.abs(v - back));
      // (where your car would stand b m behind taxi c along its own lane, as far off the line as it is)
      const behind = (c, b) => {
        const L = R.L[c.line]; if (!L) return null;
        const s = c.s - (c.dir > 0 ? 1 : -1) * b;
        if (s < 0 || s > L.len) return null;
        R.at(c.line, c.s, q0); const h0 = Math.atan2(q0.hx, q0.hy), off = (c.x - q0.x) * Math.cos(h0) - (c.y - q0.y) * Math.sin(h0);
        R.at(c.line, s, q); const h1 = Math.atan2(q.hx, q.hy), x = q.x + Math.cos(h1) * off, y = q.y - Math.sin(h1) * off;
        return { x, y, z: q.z, h: c.dir > 0 ? h1 : h1 + Math.PI };
      };
      const set = (c, at, v) => {
        if (P.mode !== 'car') g.enterCar();
        const m = g.myCar(), st = m.D.st, fx = Math.sin(at.h), fy = Math.cos(at.h);
        Object.assign(st, { x: at.x, y: at.y, z: at.z, h: at.h, vx: fx * v, vy: fy * v, v, speed: v, r: 0, steer: 0 });
        m.C.place(at.x, at.y, at.z, at.h); Object.assign(P, { x: at.x, y: at.y, z: at.z, h: at.h });
      };
      // (what refused, for a failure to say: each way a place behind a taxi is turned down counted, none left out. Some were
      // not counted, and walk4 on train-5's runner failed saying only that it found 26 taxis, nothing of why none would do)
      const why = { taxis: 0, offLine: 0, noFloor: 0, offLevel: 0, onKerb: 0, noPlace: 0, notAhead: 0, ahead: null };
      window.__taxiWhy = why;
      for (let i = 0; i < tries; i++) {
        const pass = i < 120 ? 0 : 1, cs = g.cars.live.filter(c => c.line >= 0 && c.taxi && !c.park && !skip.includes(c) && (pass ? true : c.v > 3) && Math.hypot(c.x - P.x, c.y - P.y) < (pass ? 900 : 500));
        cs.sort((u, v) => v.v - u.v);
        why.taxis = Math.max(why.taxis, cs.length);
        for (const c of cs) for (const b of ds) {
          const at = behind(c, b); if (!at) { why.offLine++; continue; }
          const f = g.nav.floorAt(at.x, at.y, at.z + 2);
          if (!f) { why.noFloor++; continue; }
          if (Math.abs(f.z - c.z) > 0.8) { why.offLevel++; continue; }
          // (on the kerb as a hero level draws it: false. Outside every hero level the drawn ground says nothing (null), and
          // the place is the taxi's own lane behind it, on the road: taken. Read as `!== true`, every taxi outside the
          // Scramble's level was turned down, and a walk with none of them moving inside it found none, issue 255's walk4)
          if (g.nav.carriageway && g.nav.carriageway(at.x, at.y) === false) { why.onKerb++; continue; }
          if (g.cars.live.some(o => o !== c && o.line >= 0 && Math.hypot(o.x - at.x, o.y - at.y) < 6)) { why.noPlace++; continue; }
          at.z = f.z; set(c, at, c.v);
          // (a second behind it at its pace, so that the chase camera has come round behind your car: it eases after a car set down)
          for (let k = 0; k < 10 && c.line >= 0; k++) { const a2 = behind(c, b); if (!a2) break; a2.z = at.z; set(c, a2, c.v); g.advance(0.1); }
          if (c.line >= 0 && S.taxiAhead() === c) return { c, b, v: c.v };
          why.notAhead++; const ta = S.taxiAhead(); why.ahead = ta ? 'another taxi' : c.line < 0 ? 'the taxi left the traffic' : 'none in sight ahead';
        }
        g.advance(0.25);
      }
      return null;
    };
  });
}
module.exports = { install };
