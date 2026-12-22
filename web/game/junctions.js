// Junctions: where the traffic's roads meet, and the rules it keeps there.
// A junction is a node of the road network (actors.network) where three or more road pieces end,
// or a few such nodes close together and joined by short pieces: a divided road crossing another
// is drawn as two to four nodes a carriageway apart, and is one junction. Its arms are the pieces
// that lead out of it; a car comes up an arm, waits at the stop line if it must, and crosses to
// another arm by the pieces inside.
//   signals  where OpenStreetMap maps traffic signals at a junction (game.json props, from
//            Overture: pipeline/road_rules.py), its arms take turns: the main road's and the side
//            road's (by the arms' directions), each green, then amber, then all red. A phase
//            stays green while nobody waits on the other; amber is long enough to stop from the
//            speed limit, and a car that can't stop by the line goes on. Without mapped signals,
//            a junction of two main roads gets them.
//   signs    a mapped stop sign on an arm makes its cars stop at the line before they go; a stop
//            or give-way sign, or a lesser road, gives way to cars coming on the main road.
//   arrows   a big junction of two main roads (four arms or more, the main road two-way) gets a
//            protected turn phase after the main road's: the turn across the oncoming traffic
//            (right where the traffic keeps left) has its arrow while the rest of the junction is
//            red. It is skipped when nobody waits to turn, as SCATS skips it.
//   turns    a turn OpenStreetMap bans (Overture's prohibited_transitions, game.json "nt" on the
//            road piece it starts from: pipeline/road_rules.py) is not among an arm's exits.
//   hours    a turn banned only at some hours ("ntw"), and a street shut to cars at some hours
//            ("tb": Japan's school roads in the morning, a shopping street by day, Amsterdam's
//            streets open to cars only for their deliveries' hours), are left out by the game's
//            clock (setClock): no car chooses them then, the rides' router goes round, and no car
//            is put on such a street then. One already on it drives out.
//   lanes    a main road (motorway, trunk, primary, a one-way secondary) has two lanes each way:
//            the one beside the centre line (or on the keep side of a one-way street) for every
//            movement, and the other for going straight ahead onto a road like it. Each lane's
//            movement has its own way across. Where OpenStreetMap counts one lane each way on a
//            main road (game.json "nl", pipeline/road_lanes.py) it has one, smoothed along the
//            road between junctions: a stretch of two shorter than SHORT2 between stretches of one
//            has one, and a stretch of one shorter than SHORT1 between stretches of two keeps two,
//            so that nobody has to merge and move out again within a few metres. A car in the
//            second lane moves across before it ends (actors.js), looking along the road past the
//            pieces between junctions (laneRun) to where it does.
//   scramble a junction a city names in opts.scrambles (Shibuya's scramble: scene landmarks) runs
//            Japan's 歩車分離 (pedestrian-only phase) after the cross road's: every arm's traffic
//            held at red while the walkers cross every way at once, the diagonals too, and nobody
//            walks in the traffic's phases. Shibuya's own cycle was timed at 140 s with 47 of walk
//            (docs/ROADS.md, "The junctions' capacity"); the game keeps the walk its crowd needs to
//            cross and runs the traffic's two turns in what is left of a cycle of two minutes at
//            most, each as long as its queues ask (issue 175). Its two turns are the split of its
//            arms that crosses least (stages), and a junction with signals too near it to queue
//            between runs from its controller (follow).
//   timing   a game's lights, not a city's: quiet, nobody waits at a red longer than RED (10 s), as the
//            real cycle (a minute or two) scaled down; busy, the cycle stretches with the load, up to
//            LOAD_MAX times (adapt: a green that ends with its queue still there was too short, as
//            SCATS lengthens a cycle as its degree of saturation nears 1). A real controller's maximum green starts
//            timing when a car calls on a conflicting phase (NEMA TS 2 actuated control); here a
//            green ends in time for the first to come up to another phase's red (or to press for
//            the walk) to have theirs within RED of it: its amber (AMBER, a second more on a fast
//            road) and its all red (ALLRED) count against that. Greens run up to about 13 s on a
//            main road and 8 s on a side road while their traffic keeps coming, the other way
//            empty; a phase with nobody waiting on the other turns after CALL more. The arrow
//            comes only while nobody waits on the cross road (the turn filters through the
//            oncoming traffic on the main road's green otherwise, as SCATS skips an arrow); a
//            crossing between junctions walks 4 s and flashes 2. A green gaps out (SCATS, vehicle-actuated
//            signals): someone waiting on another phase and no car coming on this one, it ends
//            after GAP_MIN. The scramble's walk is the one wait longer than RED: a car coming up as
//            it starts waits for its crowd to cross. You are seen as the traffic is: at the wheel a
//            call for your phase, on foot at a kerb the button (want, urgeWalk: game.js), so RED
//            holds for you; at a scramble the phase you wait for comes next, MIN_G into the one
//            before it at most, its walk skipped for your car if it hasn't started (or the cross
//            road's turn skipped for you on foot), never the same turn twice running. A ride you
//            are in or that comes for you has
//            priority (cars.js chauffeur). tools/traffic_check.js measures the waits at a red.
//   walkers  the crowd crosses an arm's road at a junction with signals while that arm's traffic is
//            held at red, and presses the button for it; it waits at the kerb otherwise.
//   the box  a car goes in only when its movement (from its arm to its exit) crosses no movement
//            already in the junction whose car has yet to pass where the two ways cross (past),
//            and when there is room for it on its exit beyond the
//            junction, so a queue never locks a junction up. A car that has waited longest goes
//            first: one turning across the oncoming traffic gets its turn.
// The signal heads are modelled here: a pole at the kerb by the stop line with its lantern facing
// the arm, a second one across the junction, and on a main road a mast arm with a lantern over the
// lane; vertical red, amber, green, or Japan's horizontal lights on an arm over the road. An arm
// with a turn arrow has an arrow lantern beside the one over its lane. Every arm's crossing has a
// walk signal on each kerb, facing across: a red figure standing, a green one walking, the red
// flashing while those already out finish crossing. Their lamps follow the phases and glow after dark.
'use strict';
window.OEJunctions = (function () {
  const RANK = { motorway: 7, trunk: 6, primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 1 };
  const ROADW = { motorway: 14, trunk: 12, primary: 12, secondary: 10, tertiary: 9, residential: 7, unclassified: 6, living_street: 5 };
  // a road piece's carriageway, kerb to kerb: the surveyed width where the map has one (game.json cw: pipeline/road_width.py,
  // docs/ROADS.md), else its class's
  const wOf = l => (l && l.cw) || ROADW[l && l.c] || 7;
  const LINK = 24;      // a piece this short joining two junction nodes lies inside one junction (m)
  const SPAN = 42;      // and a junction is no wider than this (m)
  const SCR_W_POST = 5.0; // (m: a scramble's walk signal stands this far to the side of its crosswalk's line, clear of its stripes (up to 8 m wide) and the crowd spread across them)
  const SCR_V = 1.45, SCR_MIN = 15; // a scramble's crowd's pace across (m/s) and its shortest walk (s)
  // a scramble's cycle (issue 175, docs/ROADS.md "The junctions' capacity"): no longer than SCR_CYCLE, nor than
  // SCR_SHARE times its walk (Shibuya's Scramble timed at 140 s with 47 of walk, a third; here its walk is the 28 s its
  // crowd takes at the game's pace and the cycle 118 at most, 109's fork 15 and 63). What is left after the walk and
  // the changes is its traffic's, split as the Scramble's is (44 s to 33). Each turn runs SCR_GMIN at least, and on
  // while its queues are there to its share; SCR_GAP after the last of its queue has gone it ends. SCR_CLEAR: the all
  // red between its two turns (the walk's is longer: a wide box, and the crowd). SCR_URGED: with you on foot at its
  // kerb, the turn that cannot be passed over for your walk runs this long at most
  const SCR_CYCLE = 120, SCR_SHARE = 4.2, SCR_SPLIT = 0.57, SCR_GMIN = 7, SCR_GAP = 4, SCR_CLEAR = 2, SCR_URGED = 12;
  const ZIP_RUN = 40;   // (m: a two-lane piece shorter than this into a junction whose one way on goes into one lane: both lanes zip)
  const NEAR = 12;      // (m: two junctions with signals whose lines are nearer than this run from one controller: follow)
  const COORD = 45;     // (m: two scrambles with less road than this between their lines run on one cycle: coordinate)
  const COORD_LAG = 0;  // (s: the lesser one's turns after the greater one's. None: its arm from the greater one is green through both of that one's turns instead, a.thru)
  let earlyOn = true; // (a check's switch: setEarly)
  const EARLY_SLOT = 6, EARLY_MAX = 12; // s: a follower's side roads' early turn while its scramble's arm on the road they share is green (follow), once a cycle: its least and most. At 20 s, twice a cycle, the road they share gave the side roads 43 s of each cycle at 17:57
  const AMBER = 3, ALLRED = 1, CALL = 12, GAP_MIN = 5, FLASH = 3, RED = 10; // seconds; a phase with nobody waiting on the other turns after CALL more; nobody waits at a red longer than RED
  const JAM_M = 18; // (m of a way's cost for each car standing on its next piece: choose)
  const LOAD_MAX = 3, LOAD_UP = 0.25, LOAD_DOWN = 0.1; // (a junction's cycle stretched to its load: adapt)
  const MID_CLEAR = 2; // (s: a crossing's walk flashing after its green, before its all red: 2 + 4 + 2 + 2 = RED for its cars)
  const W = (x, y, z) => new THREE.Vector3(x, z, -y);
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  let seed = 4242;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  // lanes each way on a road piece: two on a main road, one elsewhere; and a lane's offset from the
  // first lane's (m, towards the kerb on a two-way road, across to the other side on a one-way one)
  const TWO = { motorway: 1, trunk: 1, primary: 1 };
  // the place along an arm's piece d metres back from where its traffic meets the junction (the
  // piece's end, or for a crossing between junctions the crossing itself)
  const alongArm = (l, a, d) => (a.mid != null ? a.mid + (a.end ? -d : d) : a.end ? l.len - d : d);
  // ... and two on any street the survey has wide enough for them (Dogenzaka-shita, 16.7 m; Koen-dori's foot, 14.7 m:
  // tertiary roads by their class, four lanes in fact; streets.js roomForTwo, issue 196)
  const byClass = l => (TWO[l.c] || (l.ow && l.c === 'secondary') || OEStreets.roomForTwo(l) ? 2 : 1);
  const lanesOf = l => l.lanes || byClass(l); // (l.lanes: OSM's count, smoothed: create)
  const SHORT2 = 120, SHORT1 = 40; // m
  // the bus lines on a piece (game.json bl: [line, step, way, ...], pipeline/bus_lines.py): the line a bus keeps to where
  // it runs the piece this way (want: its own; under 0, any, the (-1 - want)th of them), or -1; and that line's step there
  const lineOn = (l, way, want) => {
    const b = l && l.bl; if (!b) return -1;
    let first = -1, n = 0;
    for (let i = 0; i < b.length; i += 3) if (b[i + 2] === way) { if (b[i] === want) return want; if (first < 0) first = b[i]; n++; }
    if (want < -1 && n > 1) { let k = (-1 - want) % n; for (let i = 0; i < b.length; i += 3) if (b[i + 2] === way && k-- === 0) return b[i]; }
    return first;
  };
  const stepOn = (l, line, way) => { const b = l && l.bl; if (b) for (let i = 0; i < b.length; i += 3) if (b[i] === line && b[i + 2] === way) return b[i + 1]; return -1; };
  // a lane's offset from the first lane's place (LANE to the keep side of the line): the second lane
  // across from it on a two-way road, inside it on a one-way road (the pair about centred); and the
  // only lane of a one-way road on the line itself, the middle of its carriageway (#177). Cars ease
  // from one lane's place to the next at a lane change's rate where two roads meet (actors.js loT)
  const ONE_LANE = 1.7;
  // ... and a single track (game.json st: two ways on a carriageway two cars do not pass on) down its middle too. On a
  // surveyed two-way street narrower than two lanes at their usual places, each lane's middle a quarter of the way across
  const centred = l => !!(l && (l.st || (l.ow && lanesOf(l) < 2)));
  const shiftOf = (l, ln) => (ln ? (l.ow ? -3.2 : 3.0) : centred(l) ? -ONE_LANE : l.cw > 0 && !l.ow ? Math.min(0, l.cw / 4 - ONE_LANE) : 0);
  // a surveyed carriageway too narrow for two lanes each way where they are driven (a one-way pair 1.7 m and 1.5 m either
  // side of the line, a two-way road's outer lane 4.7 m off it): one lane, whatever its class
  const tight = l => l.cw > 0 && l.cw < (l.ow ? 6.4 : 11.2);

  // net: actors.network of the roads; opts.signals, .stops, .giveWay: mapped points [x, y, z, ...]
  // in decimetres; keep: the side the traffic keeps to; lane: its lane's offset from the line (m)
  function create(net, { signals = null, stops = [], giveWay = [], keep = 'left', lane = 1.7, midCrossings = null, scrambles = null, foot = null } = {}) {
    const L = net.L, side = keep === 'right' ? -1 : 1, tmp = {};
    // is a line's end (0 its start, 1 its end) at the edge of the map: within 120 m of the box round every road
    let box = null;
    const atEdge = (l, end) => {
      if (!box) { box = [Infinity, Infinity, -Infinity, -Infinity]; for (const q of L) for (let k = 0; k < q.pts.length; k += 3) { box[0] = Math.min(box[0], q.pts[k]); box[1] = Math.min(box[1], q.pts[k + 1]); box[2] = Math.max(box[2], q.pts[k]); box[3] = Math.max(box[3], q.pts[k + 1]); } }
      const k = end ? l.pts.length - 3 : 0, x = l.pts[k], y = l.pts[k + 1];
      return x < box[0] + 120 || x > box[2] - 120 || y < box[1] + 120 || y > box[3] - 120;
    };
    const nodeKey = (line, end) => { const l = L[line], k = end ? l.pts.length / 3 - 1 : 0; return net.key(l.pts[3 * k], l.pts[3 * k + 1]); };
    // can a car leave a node along line `line` from its end `end` (0: with its points)?
    const canLeave = (line, end) => (end === 0 ? L[line].ow !== -1 : L[line].ow !== 1);
    const canReach = (line, end) => (end === 1 ? L[line].ow !== -1 : L[line].ow !== 1);
    // the banned turns: (line, the end a car reaches) -> [[line, the end it enters by, steps]]
    // (game.json "nt" names pieces by their place in paths.road; network() drops the shortest)
    const byI0 = new Map(), bans = new Map();
    L.forEach((l, i) => byI0.set(l.i0 != null ? l.i0 : i, i));
    let nBans = 0;
    L.forEach((l, i) => { if (l.nt) for (const [e, k, e2, n] of l.nt) { const i2 = byI0.get(k); if (i2 == null) continue; const key = i * 2 + e; if (!bans.has(key)) bans.set(key, []); bans.get(key).push([i2, e2, n]); nBans++; } });
    net.bans = bans; // (the rides' router keeps to them too: cars.js)
    // ------------------------------------------------ lanes each way, from OSM's counts
    // a road between junctions: the pieces joined end to end at nodes where only two meet
    const through = (line, end) => { const v = net.nodes.get(nodeKey(line, end)); if (!v || v.length !== 2) return null; const o = v[0][0] === line && v[0][1] === end ? v[1] : v[0]; return o[0] === line ? null : o; }; // [line, its end there]
    {
      for (const l of L) l.lanes = byClass(l) > 1 && (l.nl === 1 || tight(l)) ? 1 : byClass(l);
      const seen = new Set();
      for (let i = 0; i < L.length; i++) {
        if (seen.has(i)) continue;
        // the chain i is on, from one end to the other
        let a = i, ae = 0;
        for (let n = 0; n < 200; n++) { const o = through(a, ae); if (!o || o[0] === i) break; a = o[0]; ae = 1 - o[1]; }
        const chain = [];
        for (let b = a, be = ae, n = 0; n < 400; n++) { if (seen.has(b)) break; seen.add(b); chain.push(b); const o = through(b, 1 - be); if (!o) break; b = o[0]; be = o[1]; }
        if (chain.length < 3) continue;
        // runs of the same count; a short one between two of the other count takes theirs
        for (let pass = 0; pass < 2; pass++) {
          const runs = [];
          for (const b of chain) { const n = L[b].lanes; if (runs.length && runs[runs.length - 1].n === n) { const r = runs[runs.length - 1]; r.ids.push(b); r.len += L[b].len; } else runs.push({ n, ids: [b], len: L[b].len }); }
          for (let k = 1; k < runs.length - 1; k++) {
            const r = runs[k];
            if (runs[k - 1].n !== r.n && runs[k + 1].n !== r.n && byClass(L[r.ids[0]]) > 1 && r.len < (r.n > 1 ? SHORT2 : SHORT1) && (pass === 0) === (r.n > 1)) for (const b of r.ids) L[b].lanes = runs[k - 1].n;
          }
        }
      }
    }
    // how far the second lane runs on past the end `end` of line (where a car going that way leaves
    // it), along the road to the next junction: 0 if it ends there, Infinity if it reaches a junction
    const runs = new Map();
    function laneRun(line, end) {
      const key = line * 2 + end;
      if (runs.has(key)) return runs.get(key);
      runs.set(key, 0); // (a loop)
      const o = through(line, end);
      let r = Infinity;
      if (o) { const l2 = L[o[0]]; r = lanesOf(l2) < 2 || !l2.ow !== !L[line].ow || !canReach(o[0], 1 - o[1]) ? 0 : l2.len + laneRun(o[0], 1 - o[1]); }
      runs.set(key, r);
      return r;
    }
    // the turns banned at some hours, as bans but with the times: (line, end) -> [[line, end, steps, windows]]
    const bansT = new Map();
    let nBansT = 0;
    L.forEach((l, i) => { if (l.ntw) for (const [e, k, e2, n, W] of l.ntw) { const i2 = byI0.get(k); if (i2 == null) continue; const key = i * 2 + e; if (!bansT.has(key)) bansT.set(key, []); bansT.get(key).push([i2, e2, n, W]); nBansT++; } });
    // the game's clock, which the timed rules go by: () => { dow (0 Monday .. 6 Sunday), min (of the day) }
    let clockOf = null;
    const setClock = fn => { clockOf = fn; };
    const inWin = (W, t) => W.some(w => ((w[0] >> t.dow) & 1) && t.min >= w[1] && t.min < w[2]);
    // is line shut to a car going along it that way (dir 1 with its points, -1 against) at time t (now)?
    function shutNow(line, dir, t = clockOf && clockOf()) {
      const l = L[line];
      if (!l || !l.tb || !t) return false;
      for (const [way, shut, W] of l.tb) if (!way || way === dir) { if (shut ? inWin(W, t) : !inWin(W, t)) return true; }
      return false;
    }
    // the windows of the turns banned at some hours that the way from arm (line, end) by steps is one of
    function bannedAt(line, end, steps) {
      if (!bansT.size) return null;
      let out = null;
      for (let i = 0; i < steps.length; i++) {
        const from = i === 0 ? line * 2 + end : steps[i - 1][0] * 2 + 1 - steps[i - 1][1], B = bansT.get(from);
        if (!B) continue;
        for (const [l2, e2, n, W] of B) for (let k = i; k < steps.length && (n > 1 || k === i); k++) if (steps[k][0] === l2 && steps[k][1] === e2) (out = out || []).push(W);
      }
      return out;
    }
    // is exit e closed at time t (now)? a turn banned then, or onto a street shut then
    function closedNow(e, t = clockOf && clockOf()) {
      if (!t) return false;
      if (e.tw && e.tw.some(W => inWin(W, t))) return true;
      return shutNow(e.m.line, e.m.end === 0 ? 1 : -1, t);
    }
    net.shutNow = shutNow; // (the rides' router keeps off them: cars.js)
    net.turnShut = (from, line, end) => { const B = bansT.get(from), t = clockOf && clockOf(); return !!(B && t && B.some(b => b[2] === 1 && b[0] === line && b[1] === end && inWin(b[3], t))); };
    // is the way from arm (line, end reached) by these steps ([line, end entered], ...) a banned turn?
    function banned(line, end, steps) {
      if (!bans.size) return false;
      for (let i = 0; i < steps.length; i++) {
        const from = i === 0 ? line * 2 + end : steps[i - 1][0] * 2 + 1 - steps[i - 1][1], B = bans.get(from);
        if (!B) continue;
        for (const [l2, e2, n] of B) for (let k = i; k < steps.length && (n > 1 || k === i); k++) if (steps[k][0] === l2 && steps[k][1] === e2) return true;
      }
      return false;
    }
    // ------------------------------------------------ the junction nodes, joined into junctions
    const deg = new Map();
    for (const [k, v] of net.nodes) if (v.length >= 3) deg.set(k, v);
    const parent = new Map(), pos = new Map(), members = new Map();
    for (const [k, v] of deg) { parent.set(k, k); const [i, e] = v[0], l = L[i], j = e ? l.pts.length / 3 - 1 : 0; pos.set(k, [l.pts[3 * j], l.pts[3 * j + 1], l.pts[3 * j + 2]]); members.set(k, [k]); }
    const find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
    const wide = (a, b) => { // would joining these two make a junction wider than SPAN?
      for (const p of members.get(a)) for (const q of members.get(b)) { const P = pos.get(p), Q = pos.get(q); if (Math.hypot(P[0] - Q[0], P[1] - Q[1]) > SPAN) return true; }
      return false;
    };
    const order = L.map((l, i) => i).filter(i => L[i].len <= LINK).sort((a, b) => L[a].len - L[b].len);
    for (const i of order) {
      const a = nodeKey(i, 0), b = nodeKey(i, 1);
      if (a === b || !deg.has(a) || !deg.has(b)) continue;
      const ra = find(a), rb = find(b);
      if (ra === rb || wide(ra, rb)) continue;
      parent.set(rb, ra); members.set(ra, members.get(ra).concat(members.get(rb)));
    }
    const J = [];
    for (const [k] of deg) if (find(k) === k) J.push({ id: J.length, nodes: members.get(k), arms: [], inner: new Set() });
    // arms: the pieces leading out; inside: the short pieces joining two of its nodes
    const armOf = new Map(); // line * 2 + end -> arm
    for (const j of J) {
      const set = new Set(j.nodes);
      let cx = 0, cy = 0, cz = 0;
      for (const k of j.nodes) { const P = pos.get(k); cx += P[0]; cy += P[1]; cz += P[2]; }
      j.x = cx / j.nodes.length; j.y = cy / j.nodes.length; j.z = cz / j.nodes.length;
      for (const k of j.nodes) for (const [line, end] of deg.get(k)) {
        const other = nodeKey(line, 1 - end);
        if (set.has(other) && L[line].len <= LINK) { j.inner.add(line); continue; }
        net.at(line, end ? Math.max(0, L[line].len - 6) : Math.min(L[line].len, 6), tmp);
        const P = pos.get(k), out = Math.atan2(tmp.x - P[0], tmp.y - P[1]); // the arm's bearing, out of the junction
        const a = { j, i: j.arms.length, line, end, node: k, x: P[0], y: P[1], z: P[2], out, c: L[line].c, rank: RANK[L[line].c] || 2,
          in: canReach(line, end), exit: canLeave(line, end), back: 4, phase: 0, sign: null, exits: null };
        j.arms.push(a); armOf.set(line * 2 + end, a);
      }
    }
    // the stop line: back from the node by half the widest road crossing there, and a crossing's width
    for (const j of J) for (const a of j.arms) {
      let w = 0;
      for (const [line] of deg.get(a.node)) if (line !== a.line) w = Math.max(w, wOf(L[line]));
      a.back = Math.max(3.5, Math.min(11, w / 2 + 1.8, L[a.line].len * 0.4));
      // (and behind a footway the survey lays across the arm's mouth, l.fw (pipeline/road_width.py): a car waits at the light
      // on the carriageway, never on the footway. By 109 the cars at the light of the street from the north stood with three
      // corners on the footway laid across its mouth, issue 251)
      const fw = L[a.line].fw, f = fw ? fw[a.end] : 0;
      if (f > 0) a.back = Math.max(a.back, Math.min(L[a.line].len * 0.6, f + 0.4));
      // (and at a bus berth's end, behind where a bus stands its layover with its nose at the end of the berth's line, l.bs
      // (pipeline/bus_ways.py; actors.js stands it there): past the line, the bus was in the junction's box for its 150 to
      // 480 s, and every arm gave way to it. By the west exit's pool, berth 4868's buses stood 1.9 m into 802's box and the
      // street from Dogenzaka's foot queued behind them: a taxi called there went 3 m in 20 s, issue 328 item 8)
      const bl = L[a.line];
      if (bl.by && a.in) a.back = Math.min(a.back, Math.max(0.5, bl.len - (bl.bs || bl.len - 3) - 0.3));
    }
    // ------------------------------------------------ signals and signs
    const near = (flat, fn) => { for (let i = 0; i + 2 < flat.length; i += 3) fn(flat[i] / 10, flat[i + 1] / 10); };
    const nearestJ = (x, y, r) => { // the junction with a node within r of (x, y)
      let best = null, bd = r;
      for (const j of byCell(x, y)) for (const k of j.nodes) { const P = pos.get(k), d = Math.hypot(P[0] - x, P[1] - y); if (d < bd) { bd = d; best = j; } }
      return best;
    };
    const cells = new Map(), CELL = 60;
    for (const j of J) { const ck = `${Math.floor(j.x / CELL)},${Math.floor(j.y / CELL)}`; if (!cells.has(ck)) cells.set(ck, []); cells.get(ck).push(j); }
    function byCell(x, y) {
      const out = [], c0 = Math.floor(x / CELL), r0 = Math.floor(y / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const g = cells.get(`${c0 + a},${r0 + b}`); if (g) out.push(...g); }
      return out;
    }
    const mapped = signals && signals.length > 0;
    // (a wide junction's signals are mapped at its stop lines, further back than 22 m from where its roads' lines
    // meet: one that finds no junction that near is the junction's whose arm it stands on, within 50 m. Miyamasuzaka's
    // crossing of Meiji-dori had its signals 27 and 37 m back and ran without lights: the cross street starved, and
    // its queue stood back through the Scramble to 109, issue 167)
    if (mapped) near(signals, (x, y) => {
      let j = nearestJ(x, y, 22);
      if (!j) { const q = net.nearest(x, y, 8); let bd = 50; if (q) for (const k of byCell(x, y)) for (const a of k.arms) { if (a.line !== q.line || !a.in) continue; const d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; j = k; } } }
      if (j) j.mapped = (j.mapped || 0) + 1;
    });
    const signArm = (x, y, kind) => { // the arm a sign stands beside, near its stop line
      let best = null, bd = 9;
      for (const j of byCell(x, y)) for (const a of j.arms) {
        if (!a.in || Math.hypot(a.x - x, a.y - y) > 25) continue;
        const q = net.nearest(x, y, bd);
        if (q && q.line === a.line && q.d < bd) { bd = q.d; best = a; }
      }
      if (best) best.sign = kind;
    };
    near(giveWay, (x, y) => signArm(x, y, 'give_way'));
    near(stops, (x, y) => signArm(x, y, 'stop'));
    for (const j of J) {
      const ins = j.arms.filter(a => a.in);
      // the phases: arms along the main road's axis, and the others
      if (ins.length >= 2 && j.arms.length >= 3) {
        const main = ins.reduce((m, a) => (a.rank > m.rank ? a : m), ins[0]);
        for (const a of j.arms) { const d = Math.abs(angle(2 * a.out, 2 * main.out)) / 2; a.phase = d < Math.PI / 4 ? 0 : 1; }
      }
      const both = ins.some(a => a.phase === 0) && ins.some(a => a.phase === 1);
      const main2 = j.arms.filter(a => a.rank >= 3 && a.c !== 'motorway').length >= 2 && j.arms.every(a => a.c !== 'motorway');
      // (and where a primary or trunk road is crossed by a road of tertiary class or above, there are lights whether the
      // map has them or not: no such crossing in a Japanese city runs on give-way, and the survey's signal nodes are
      // missing at some, Meiji-dori's crossing of Route 246 among them)
      const big = main2 && j.arms.some(a => a.phase === 0 && a.rank >= 5) && ins.some(a => a.phase === 1 && a.rank >= 3);
      j.sig = both && (mapped ? !!j.mapped || big : main2);
      if (j.sig) {
        const top = p => Math.max(0, ...j.arms.filter(a => a.phase === p).map(a => a.rank));
        j.green = [8 + top(0), 5 + top(1), 3 + 0.25 * top(0)]; // (s: 13 on a primary road, 8 on a tertiary across it, 4 for an arrow)
        // (the longest red: RED, and twice that where a trunk road is crossed. Route 246's junction under the expressway
        // at Dogenzaka-shita, nine arms and a box 50 m across, with a queue on every arm, turned every 3.7 s of green in
        // a cycle of 17 with 10 of it amber and all red: 1.3 cars of a queue of 6.4 a green, the cars from the side
        // street stood 195 s, and the drive from the Scramble's kerb to 109 stood there every other time, issue 175)
        j.red = top(0) >= 6 ? 2 * RED : RED;
        // a protected turn across after the main road's phase: at a big junction of two main roads
        const mainIn = j.arms.filter(a => a.in && a.phase === 0);
        j.arrow = j.arms.length >= 4 && top(0) >= 4 && top(1) >= 3 && mainIn.length >= 2 && mainIn.some(a => !L[a.line].ow);
        const fast = Math.max(...j.arms.map(a => L[a.line].v || 11));
        j.amber = fast > 16 ? AMBER + 1 : AMBER;
        j.ph = rnd() < 0.5 ? 0 : 1; j.st = 'g'; j.t = rnd() * j.green[j.ph]; j.nxt = 1 - j.ph; // each junction somewhere in its cycle
        for (const a of j.arms) a.sign = null; // the lights rule here
      }
      j.active = []; j.pend = []; j.near = []; j.demand = [0, 0, 0]; j.seen = -1;
    }
    // the scrambles: a fourth phase (3), the walkers', every arm red; the traffic's turns kept short.
    // opts.scrambles: [x, y], or { node: [x, y], lines: the mapped crosswalks [[[x, y], [x, y]], ...] }
    // (Shibuya's, scene landmarks.scramble). Its crosswalks (j.walks: segments [ax, ay, bx, by]) are
    // those lines, or else the crowd's footways (opts.foot) that cross its arms within SCR_R; each
    // arm's stop line stands just behind the outermost, and the walkers wait at their ends.
    let nScramble = 0;
    const SCR_R = 26, SCR_W = 3; // (m: how far out a scramble's crosswalks may be, their half-width)
    const crossAt = (a, R, segs, fn) => { // where segments [ax, ay, bx, by] cross arm a's road within R of the node: fn(d along the arm, seg, sine)
      const l = L[a.line], d1 = Math.min(l.len - 1, R), P = [];
      for (let d = 0; d <= d1 + 1e-6; d += 1) { net.at(a.line, Math.max(0, Math.min(l.len, alongArm(l, a, d))), tmp); P.push(tmp.x, tmp.y); }
      for (const g of segs) {
        const ex = g[2] - g[0], ey = g[3] - g[1], fl = Math.hypot(ex, ey);
        if (fl < 1e-3) continue;
        for (let r = 2; r < P.length; r += 2) {
          const bx = P[r - 2], by = P[r - 1], gx = P[r] - bx, gy = P[r + 1] - by, den = ex * gy - ey * gx;
          if (Math.abs(den) < 1e-6) continue;
          const u = ((bx - g[0]) * gy - (by - g[1]) * gx) / den, v = ((bx - g[0]) * ey - (by - g[1]) * ex) / den;
          if (u < 0 || u > 1 || v < 0 || v > 1 || Math.abs(den) / (fl * Math.hypot(gx, gy)) < 0.5) continue; // (along the road, not across it)
          fn(r / 2 - 1 + v, g, Math.abs(den) / (fl * Math.hypot(gx, gy))); // (and the sine of the angle between them)
        }
      }
    };
    for (const o of scrambles || []) {
      const [x, y] = Array.isArray(o) ? o : o.node || o.at || [];
      if (x == null) continue;
      const j = nearestJ(x, y, 30);
      if (!j || j.mid != null || j.scramble || j.arms.filter(a => a.in).length < 2) continue;
      // (OSM maps a scramble's signals at its stop lines, often farther out than a junction's own:
      // Shibuya's stand 30 m from its node. Named a scramble, it has signals.)
      if (!j.sig) {
        j.sig = true;
        j.amber = Math.max(...j.arms.map(a => L[a.line].v || 11)) > 16 ? AMBER + 1 : AMBER;
        for (const a of j.arms) a.sign = null;
      }
      j.arrow = false; // (the turns across go in the traffic's own phases: the walk takes the time an arrow would)
      j.scramble = true; nScramble++;
      // the crosswalks: the mapped ones, or the footways crossing the arms near the node
      let segs = [], R = SCR_R;
      if (o.lines && o.lines.length) {
        segs = o.lines.map((q, i) => Object.assign([q[0][0], q[0][1], q[q.length - 1][0], q[q.length - 1][1]], { w: o.widths && o.widths[i] }));
        R = Math.max(...segs.map(g => Math.max(Math.hypot(g[0] - j.x, g[1] - j.y), Math.hypot(g[2] - j.x, g[3] - j.y)))) + 3;
      } else if (foot) {
        const cand = [];
        for (const fi of new Set(foot.near(j.x, j.y, 0, SCR_R + 12))) {
          const f = foot.L[fi], m = f.pts.length / 3;
          for (let k = 1; k < m; k++) cand.push([f.pts[3 * k - 3], f.pts[3 * k - 2], f.pts[3 * k], f.pts[3 * k + 1]]);
        }
        const keep = new Set();
        for (const a of j.arms) crossAt(a, SCR_R, cand, (d, g) => keep.add(g));
        segs = [...keep];
      }
      j.walks = segs; j.reach = R; j.mapped3 = !!(o.lines && o.lines.length); // (a landmark's own: its crowd the thickest)
      // each arm's stop line: back behind its outermost crosswalk, where it is painted: the band's half width as measured
      // and the stop line's distance before it (road_ground `xw`, `xb`: cities/shibuya/scramble.py CROSSWALKS, STOP_BACK),
      // square to the band. Taken as 3 m a side, the cars of the Scramble's northern arm stood with their noses on its
      // 9.2 m band, 2.6 m past the painted line, and one left in the road behind them had no way to the kerb across the
      // band's end: off in 34 s, a car standing for it, tools/stray_clear.js on train-5's runner
      const bare = [];
      for (const a of j.arms) {
        let far = 0;
        crossAt(a, R, segs, (d, g, sn) => { const e = g.w ? d + (g.w / 2 + (o.stopBack ?? 2)) / Math.max(0.5, sn) : d + SCR_W + 1; if (d > 2 && e > far) far = e; });
        if (far > 2) a.back = Math.max(a.back, Math.min(L[a.line].len - 1.5, far)); else bare.push(a);
      }
      // (an arm with no crosswalk mapped across it still stops its traffic outside the box, as far out as the others')
      const backs = j.arms.filter(a => !bare.includes(a)).map(a => a.back).sort((p, q) => p - q);
      if (backs.length) for (const a of bare) a.back = Math.max(a.back, Math.min(L[a.line].len - 1.5, backs[backs.length >> 1]));
      // its walk as long as its longest crosswalk takes at the crowd's brisk pace (SCR_V, actors.js xSpeed),
      // with a few seconds to step out, and no longer: the cars' red is the walk (#199)
      const longest = segs.reduce((m, w) => Math.max(m, Math.hypot(w[2] - w[0], w[3] - w[1])), 0);
      j.green = [10, 8, 0, Math.max(SCR_MIN, Math.min(32, Math.ceil(longest / SCR_V + 5)))]; j.allred = 4; // (and longer all-red round the walk: a wide box to clear)
      // (its turns were 10 s and 8 s, a game's: with 3 s of amber, 4 of all red and 4 to 6 before the first car was
      // away, a turn passed one car, 55 to 64 an hour a lane, and a drive across stood through three cycles, issue 175.
      // They are its real cycle's now: timing)
      timing(j);
      j.ph = 3; j.st = 'g'; j.t = 4; j.nxt = 0; // (the game opens on the walk: the crowd already stepping out)
    }
    // the junctions with signals too near a scramble to queue between (follow)
    for (const S of J) if (S.scramble) for (const a of S.arms) {
      const b = armOf.get(a.line * 2 + 1 - a.end), K = b && b.j;
      if (!K || K === S || !K.sig || K.scramble || K.mid != null || K.lead || L[a.line].len - a.back - b.back >= NEAR) continue;
      K.lead = S; K.leadPh = b.phase; K.leadArm = a; K.leadIn = b; K.arrow = false; K.ph = b.phase; K.st = 'g'; K.t = 0; K.nxt = 1 - b.phase;
    }
    // a scramble joined to a greater one by a road with room for fewer than a turn's cars (COORD m between their
    // lines, through a junction run from it if one lies between) runs on that one's cycle: coordinate
    // (the arm with signals at the far end of arm a's road, on through junctions without signals straight ahead, and
    // the road up to its line: the Scramble's western road has such a junction part way to 109)
    const beyond = arm => {
      let a = arm, len = 0;
      for (let n = 0; n < 4; n++) {
        const c = armOf.get(a.line * 2 + 1 - a.end);
        len += L[a.line].len;
        if (!c) { const nx = net.only ? net.only(a.line, 1 - a.end) : null; if (!nx) return null; a = { line: nx[0], end: nx[1] }; continue; } // (two pieces that simply follow one another)
        if (c.j.sig) return { c, len: len - c.back };
        let o = null;
        for (const q of c.j.arms) if (q !== c && q.exit && (!o || Math.abs(angle(q.out, c.out + Math.PI)) < Math.abs(angle(o.out, c.out + Math.PI)))) o = q;
        if (!o || Math.abs(angle(o.out, c.out + Math.PI)) > 0.6) return null;
        a = o;
      }
      return null;
    };
    for (const K of J) if (K.scramble) for (const a of K.arms) {
      const b0 = armOf.get(a.line * 2 + 1 - a.end);
      let from = a;
      if (b0 && b0.j.lead === K && b0 === b0.j.leadIn) { // (on through the junction run from it, along the road they share)
        from = b0.j.arms.find(q => q !== b0 && q.phase === b0.j.leadPh && q.exit);
        if (!from) continue;
      }
      const r = beyond(from), b = r && r.c, X = b && b.j;
      if (!X || X === K || !X.scramble || X.co || K.co || r.len - from.back >= COORD || !(X.green[3] > K.green[3]) || !a.in || !b.in) continue;
      K.co = X; K.coK = a; K.coS = b;
      // (all its own traffic in the one turn, with the greater one's turn for the road they share: Bunkamura-dori in a
      // turn of its own with the Scramble's north-south found the 29 m between the two full each time, left so by
      // Dogenzaka's cars as the east-west green ended, and stood 150 s; in one turn its cars take theirs with
      // Dogenzaka's by the junction's own rule, the longest waiting first, while that road drains)
      for (const q of K.arms) if (q.in) q.phase = a.phase;
      a.thru = true;
    }
    const scrambleNear = (x, y) => J.find(j => j.scramble && Math.hypot(j.x - x, j.y - y) < j.reach + 4);
    const inScramble = (x, y) => J.some(j => j.scramble && Math.hypot(j.x - x, j.y - y) < j.reach); // (in a scramble's box: no car is put there)
    // ------------------------------------------------ crossings between junctions
    // A pedestrian crossing mapped on a road away from any junction (opts.midCrossings: game.json's
    // props crossing_signals and crossing_zebra, from OSM's tags: pipeline/road_rules.py) is a
    // junction of its own with no way to turn (j.mid: the place along its piece), and an arm for
    // the traffic heading for each end of the piece, its stop line back from the stripes. One with
    // signals runs two phases: the traffic's green, which the walkers' button ends after a while
    // (phase 1: their walk, all the traffic held), and back. At a zebra the traffic gives way at
    // the line to anyone on the stripes or stepping onto them (actors.js).
    const mids = new Map(); // line -> its crossings, along it
    let nMid = 0, nZebra = 0;
    const midAt = (flat, sig) => near(flat || [], (x, y) => {
      if (nearestJ(x, y, 16) || scrambleNear(x, y)) return; // at a junction: its own walk signals, or none (a scramble's reach farther out)
      const q = net.nearest(x, y, 9);
      if (!q) return;
      const l = L[q.line];
      // (clear of a junction at either end by a queue of three, so that one waiting at its red is out of
      // that junction; nearer, it is the junction's own crossing)
      const clear = end => (armOf.get(q.line * 2 + end) ? 25 : 12);
      if (q.s < clear(0) || q.s > l.len - clear(1) || innerLine(q.line) || l.c === 'motorway') return;
      const on = mids.get(q.line) || [];
      if (on.some(o => Math.abs(o.mid - q.s) < 25)) return; // (one per stretch: a crossing with an island is mapped as two)
      net.at(q.line, q.s, tmp);
      const j = { id: J.length, mid: q.s, line: q.line, nodes: [], arms: [], inner: new Set(), x: tmp.x, y: tmp.y, z: tmp.z, hx: tmp.hx, hy: tmp.hy, sig, half: wOf(l) / 2,
        green: [10, 4, 0], amber: (l.v || 11) > 16 ? AMBER + 1 : AMBER, allred: 2, ph: 0, st: 'g', t: rnd() * 20, nxt: 1, active: [], pend: [], near: [], demand: [0, 0, 0], seen: -1 };
      for (const end of [1, 0]) { // (the traffic heading for each end)
        if (!canReach(q.line, end)) continue;
        net.at(q.line, Math.max(0, Math.min(l.len, q.s + (end ? -6 : 6))), tmp);
        j.arms.push({ j, i: j.arms.length, line: q.line, end, mid: q.s, node: null, x: j.x, y: j.y, z: j.z, out: Math.atan2(tmp.x - j.x, tmp.y - j.y), c: l.c, rank: RANK[l.c] || 2,
          in: true, exit: true, back: wOf(l) > 9 ? 3.6 : 3.0, phase: 0, sign: null, exits: [] });
      }
      if (!j.arms.length) return;
      J.push(j); on.push(j); on.sort((a, b) => a.mid - b.mid); mids.set(q.line, on);
      if (sig) nMid++; else nZebra++;
    });
    const innerLine = line => J.some(j => j.inner.has(line));
    if (midCrossings) { midAt(midCrossings.signals, true); midAt(midCrossings.zebra, false); }
    // A level crossing (#355; none on this map yet, tools/autopilot_step.js railStep lays one to check it): where a track crosses a road at (x, y), w metres of rail
    // corridor along the road. To the traffic it is a crossing between junctions with lights of its own: an arm for
    // the traffic heading for each end of the piece, its stop line 2.5 m short of the corridor, red while the
    // crossing is shut (state(): 'open', 'warning' for the first seconds of its alarm, when a car that can stop
    // does and one on the rails drives on, or 'closed'). The traffic and the rides stop at it as at any crossing's
    // red, and keep the rails clear: none goes onto them without room beyond for the whole car (actors.js, cars.js
    // chauffeur, by j.rail). No walk is signalled over it and no lantern is built for it: its gates are the railway's.
    // Returns the crossing, or null where no road passes there.
    const rails = [];
    function addRail({ x, y, z = null, w = 6, state = () => 'open', t = null }) {
      const q = z != null ? net.nearest(x, y, 12, z, 3.5) || net.nearest(x, y, 12) : net.nearest(x, y, 12);
      if (!q) return null;
      const l = L[q.line], half = w / 2;
      if (q.s < half + 4 || q.s > l.len - half - 4) return null; // (at the very end of a piece: no room for its lines)
      net.at(q.line, q.s, tmp);
      const j = { id: J.length, mid: q.s, line: q.line, nodes: [], arms: [], inner: new Set(), x: tmp.x, y: tmp.y, z: tmp.z, hx: tmp.hx, hy: tmp.hy, sig: true, half: wOf(l) / 2,
        green: [1e9, 1e9, 0], amber: AMBER, allred: 0, ph: 0, st: 'g', t: 0, nxt: 0, active: [], pend: [], near: [], demand: [0, 0, 0], seen: -1, rail: { w, state, t } };
      for (const end of [1, 0]) {
        net.at(q.line, Math.max(0, Math.min(l.len, q.s + (end ? -6 : 6))), tmp);
        j.arms.push({ j, i: j.arms.length, line: q.line, end, mid: q.s, node: null, x: j.x, y: j.y, z: j.z, out: Math.atan2(tmp.x - j.x, tmp.y - j.y), c: l.c, rank: RANK[l.c] || 2,
          in: true, exit: true, back: half + 2.5, phase: 0, sign: null, exits: [] });
      }
      const on = mids.get(q.line) || [];
      J.push(j); on.push(j); on.sort((a, b) => a.mid - b.mid); mids.set(q.line, on); rails.push(j);
      return j;
    }
    // a crossing taken off again (the check's own, tools/autopilot_step.js railStep): out of the junctions, its
    // street's crossings (the entry gone with the last of them) and the railways'
    function dropRail(j) {
      for (const list of [J, rails]) { const i = list.indexOf(j); if (i >= 0) list.splice(i, 1); }
      const on = mids.get(j.line);
      if (on) { const i = on.indexOf(j); if (i >= 0) on.splice(i, 1); if (!on.length) mids.delete(j.line); }
    }
    // ------------------------------------------------ where a car can go from an arm
    // every exit from arm a: { m (the arm it leaves by), steps: [[line, end entered], ...] } by the
    // pieces inside, as the traffic's next() gives them; a turn back the way it came only if nothing else
    // the one lane every way on goes from at the next junction along way out e (from a road la), when the stretch to it is
    // too short to move across on (under 60 m, as `room` below) and has two lanes of the same kind all the way; else null.
    // A lane that ends at a junction (two lanes into one beyond it) is taken from the junction before: let in from
    // either lane, half the cars came to the line of the next in the lane that ends and waited there for a gap in a
    // queue that stood. Shibuya's one-way street north of Hachiko, 48 m from 813 to 812, whose one way on goes from
    // its second lane: a car stood 60 to 100 s at 812's line so, a bus 337 s, and the street behind them (issue 276's notes)
    const landLater = []; // ([arm, exit] whose landing lane is not known yet: exits, prepare)
    function oneLaneOn(e, la) {
      let li = e.m.line, end = 1 - e.m.end, run = L[li].len - e.m.back;
      const same = l => lanesOf(l) > 1 && !l.ow === !la.ow;
      if (!same(L[li])) return null;
      for (let k = 0; k < 4 && !armOf.get(li * 2 + end); k++) { const o = through(li, end); if (!o || !same(L[o[0]])) return null; li = o[0]; end = 1 - o[1]; run += L[li].len; }
      const b = armOf.get(li * 2 + end);
      if (!b || !b.in || b === e.m || run - b.back >= 60) return null;
      // (its junction prepared first: the second lane that ends before a junction (prepare, a lane in another arm's way) is
      // taken away from its ways on there, and read before that, both lanes still had them. So Shibuya's 1470 let its cars
      // in from both lanes onto the 24 m to 1471, whose second lane ends: half of them came to 1471's line in a lane with no
      // way on and moved across, or stood, in a queue; 19 such ways in on the map, issue 306)
      if (!b.j.ready && !b.j.inExits) prepare(b.j);
      if (b.j.making || b.j.inExits) return undefined; // (still being worked out, further up the stack: its lanes not final yet)
      const ex = exits(b), on = new Set();
      for (const x of ex) { if (!x.lanes) return undefined; for (const ln of x.lanes) on.add(ln); } // (one still being worked out, round a loop: no answer yet, exits' landLater)
      return on.size === 1 ? on.values().next().value : null;
    }
    // (its junction marked while an arm's exits are worked out: oneLaneOn neither prepares it nor reads it then, for an arm of
    // it still has its exits without their lanes. Prepared from there the page failed to start, 'map' of undefined)
    function exits(a) {
      if (a.exits) return a.exits;
      a.j.inExits = (a.j.inExits || 0) + 1;
      try { return exitsOf(a); } finally { a.j.inExits--; }
    }
    function exitsOf(a) {
      const j = a.j, out = [], seen = new Map([[a.node, null]]), queue = [a.node];
      while (queue.length) {
        const k = queue.shift();
        for (const [line, end] of net.nodes.get(k) || []) {
          if (line === a.line) continue;
          if (j.inner.has(line)) {
            if (!canLeave(line, end)) continue;
            const k2 = nodeKey(line, 1 - end);
            if (seen.has(k2)) continue;
            seen.set(k2, [k, line, end]); queue.push(k2);
          } else {
            const m = armOf.get(line * 2 + end);
            if (!m || !m.exit) continue;
            const steps = [[line, end]];
            for (let n = k; seen.get(n); n = seen.get(n)[0]) steps.unshift([seen.get(n)[1], seen.get(n)[2]]);
            if (!banned(a.line, a.end, steps)) out.push({ m, steps, turn: angle(m.out, a.out + Math.PI), tw: bannedAt(a.line, a.end, steps) });
            else a.bans = (a.bans || 0) + 1;
          }
        }
      }
      // not the other carriageway of the same road, back the way it came, nor a road no car can get
      // along (net.avoid: through a building, route.js), unless that is all there is
      // nor, given another way, a short stub that ends in nothing (the map's edge, a lane the data
      // leaves unjoined), where a car could only turn round
      // nor a one-way street of any length that ends in nothing inside the map (a road the data leaves off where it
      // goes under cover: Shibuya's Route 246 stops at the station it passes under, 79 m past junction 946), where a
      // car cannot even turn round: in sight it stood at the end, in the wall there, then backed out the whole way
      // into the junction behind and held it (car 184, 69 s). At the map's edge such a street is the way out of
      // the map, and stays
      const stub = e => { const far = 1 - e.m.end, l = L[e.m.line]; return (l.len < 40 || (l.ow && !atEdge(l, far))) && !armOf.get(e.m.line * 2 + far) && !net.next(e.m.line, far, true); };
      // nor a quiet street of the road plan (pipeline/road_plan.py: a cul-de-sac and what only it serves, the stub before
      // a closure), unless the car is on one already and that is its way out
      const av = net.avoid, ok0 = out.filter(e => !(av && av[e.m.line])), ok1 = ok0.filter(e => !stub(e) && !L[e.m.line].quiet), ok = ok1.length ? ok1 : ok0, pool = ok.length ? ok : out;
      const fwd = pool.filter(e => Math.abs(e.turn) < 2.6);
      a.exits = fwd.length ? fwd : pool;
      // the lanes a movement goes from, on a road with two each way (lane 0 is the one by the centre
      // line on a two-way road, the one on the keep side of a one-way road: shiftOf): where OSM paints
      // arrows on the lanes (game.json "tl", pipeline/road_lanes.py), the lanes whose arrows show its
      // way, the half of the road's lanes on lane 0's side standing for lane 0 and the other half for
      // lane 1; elsewhere straight ahead from either onto a road with two of the same kind (both
      // one-way, or both two-way) 60 m long or more, a turn across the oncoming traffic from the lane
      // nearer the middle of the road and a turn the other way from the one nearer the kerb. Two side
      // by side only where the road beyond has the room (two lanes, 60 m long); else the one that
      // way: the inner for a turn across, else the outer
      const la = L[a.line], two = lanesOf(la) > 1, inner = la.ow ? 1 : 0;
      const tl = la.tl && la.tl.find(t => t[0] === a.end);
      let ar = null;
      if (tl) {
        const osm = tl[1].split('|'), from0 = (side > 0) === !!la.ow ? osm : osm.slice().reverse(), h = Math.ceil(osm.length / 2);
        ar = two && osm.length > 1 ? [from0.slice(0, h).join(''), from0.slice(h).join('')] : [osm.join('')];
      }
      for (const e of a.exits) {
        const lm = L[e.m.line], way = Math.abs(e.turn) < 0.45 ? 't' : e.turn > 0 ? 'r' : 'l';
        e.across = Math.abs(e.turn) < 2.6 && e.turn * side > 0.5; // across the oncoming traffic
        const room = two && lanesOf(lm) > 1 && lm.len + laneRun(e.m.line, 1 - e.m.end) >= 60 && (way !== 't' || !la.ow === !lm.ow); // (not onto a stretch too short to move across on before the next junction, or before its second lane ends)
        let ls = ar ? ar.map((s, ln) => (s.includes(way) ? ln : -1)).filter(ln => ln >= 0) : [];
        if (!ls.length) ls = !two ? [0] : Math.abs(e.turn) < 0.5 ? [0, 1] : e.across ? [inner] : [1 - inner]; // (and where arrows leave this way out: a gap in the data) // (arrows that leave this way out: a gap in the data)
        if (ls.length > 1 && !room) ls = Math.abs(e.turn) < 0.5 ? [0] : [e.across ? inner : 1 - inner];
        if (ls.length > 1) { const s1 = oneLaneOn(e, la); if (s1 != null && ls.includes(s1)) ls = [s1]; }
        // (and the lane every car of this way lands in, whichever it comes from, where the stretch beyond has one lane with a
        // way on at its next line, too short to move across on: oneLaneOn. Where that lane alone is let in, the other lane of
        // this arm, left with no way on, is given this way back below, and its cars came onto the stretch in the lane that
        // ends: so they land in the one lane, the two lanes zipping into it in the box (zips), as into a road narrowed to
        // one lane. 13 ways in on the map fed a lane that ends so, 1470's onto the 24 m to 1471 among them, issue 306)
        { const s2 = oneLaneOn(e, L[e.m.line]); e.land = s2 != null && lanesOf(L[e.m.line]) > 1 ? s2 : null; if (s2 === undefined) landLater.push([a, e]); }
        e.lanes = ls;
      }
      // (every lane has a way on: where the arrows leave one with none, the way nearest straight ahead)
      for (let ln = 0; ln < (two ? 2 : 1); ln++) if (a.exits.length && !a.exits.some(e => e.lanes.includes(ln))) {
        const e = a.exits.reduce((p, q) => (Math.abs(q.turn) < Math.abs(p.turn) ? q : p));
        e.lanes = e.lanes.concat(ln).sort();
        // (no room for two side by side beyond: this lane's alone, its cars moving across on the way up to the line, as a
        // road that narrows is driven. Unless that leaves the other lane with no way on on a piece too short to move across
        // on (ZIP_RUN): then both keep it and zip into the one lane beyond, conflict. Narrowed lane by lane, junction 800's
        // arm 2 sent its one way on from lane 1, and the cars turning onto its 26 m from 109's fork came in lane 0 and
        // stood there for good: none of that arm's cars went on in 8 minutes, issue 306. Zipped on a longer piece, at
        // junction 812, the cars caught in its box held the drive to 109 three times in six: there they move across)
        if (e.lanes.length > 1 && !(lanesOf(L[e.m.line]) > 1 && L[e.m.line].len + laneRun(e.m.line, 1 - e.m.end) >= 60) && !(la.len < ZIP_RUN && e.lanes.some(x => x !== ln && !a.exits.some(f => f !== e && f.lanes.includes(x))))) e.lanes = [ln];
      }
      a.lanes = two && a.exits.some(e => e.lanes.includes(1)) ? 2 : 1;
      return a.exits;
    }
    // choose an exit: ahead more often than a turn, and a main road more often than a lane
    let trips = null; // (where the traffic is going, trips.js: set by the game once the roads to keep off are known)
    // (trip: the place the car is bound for, trips.js, or -1: its exits are weighed by how near each brings it)
    // (a line's last step, for a bus to know that its line ends here; and who holds a terminal's berth: the bus sent into
    // it, while it is on it or on its way there)
    let lastStep = null;
    const lastOf = k => {
      if (!lastStep) { lastStep = new Map(); for (const l of L) if (l.bl) for (let i = 0; i < l.bl.length; i += 3) if (!(lastStep.get(l.bl[i]) >= l.bl[i + 1])) lastStep.set(l.bl[i], l.bl[i + 1]); }
      return lastStep.has(k) ? lastStep.get(k) : -1;
    };
    const berthBy = new Map(), BERTH_TAKE = 0.75;
    // (held only while the bus is on the berth or has it in its way ahead: sent to it here and then given another way
    // out, by actors.js busKeeps where its lane does not reach the berth, it skips its layover and the hold lapses. A hold
    // kept by car.berth alone stayed with a bus that had driven on, and the berth stood empty, taken, until it left the
    // street)
    // (its way ahead: the exit it takes now, ex, and those chosen looking on to the next junctions, exA and ex2, and the steps)
    const exTo = (e, line) => !!(e && e.m && e.m.line === line);
    const bound = (c, line) => c.line === line || exTo(c.ex, line) || exTo(c.exA && c.exA.e, line) || exTo(c.ex2 && c.ex2.e, line) || exTo(c.exN && c.exN.e, line) || !!(c.plan && c.plan.some(q => q[0] === line));
    const berthFree = (line, car) => { const r = berthBy.get(line); return !r || r.car === car || !bound(r.car, line); };
    const holdBerth = (line, car) => berthBy.set(line, { car, t: performance.now() });
    function choose(a, hw = 0, half = 0, trip = -1, bus = false, car = null) {
      let ex = exits(a);
      if (!ex.length) return null;
      if (bus && ex.length > 1) {
        // a bus runs its line: the piece with the line's next step, taken whatever else is offered. Where its line ends
        // (a terminal, the edge of what the lines were read over) it takes up one that goes on from here; and where none
        // does it keeps to the streets the routes take, as before the lines were known
        let w = null;
        if (car && net.busLines) {
          const way = a.end ? 1 : -1, la = L[a.line], k = lineOn(la, way, car.bl == null ? -1 : car.bl);
          if (k >= 0) {
            const n = stepOn(la, k, way);
            let best = null, bn = Infinity;
            for (const e of ex) { const n2 = stepOn(L[e.m.line], k, e.m.end ? -1 : 1); if (n2 > n && n2 - n <= 2 && n2 < bn) { bn = n2; best = e; } }
            if (best) { w = [best]; car.bl = k; }
            // (at a terminal's pool, a bus at the start of its line (its first few pieces: out of the terminal and round
            // to the pool, as the west exit's lines leave Mark City north round the pool's arc) or at its end lays over in
            // a free berth, pipeline/bus_ways.py by, and takes up a line again where the berth comes out by the pool's
            // mouth, back into the terminal. Most do, not all. Until December 2026 the buses stood at the street's kerb
            // west of the west exit's pool, and its berths were empty)
            if ((!best || lastOf(k) - n <= 3 || n <= 3) && ex.some(e => L[e.m.line].by) && Math.random() < BERTH_TAKE) {
              const free = ex.filter(e => L[e.m.line].by && berthFree(e.m.line, car));
              if (free.length) { const e = free[Math.floor(Math.random() * free.length)]; holdBerth(e.m.line, car); w = [e]; car.berth = e.m.line; }
            }
          }
          if (!w) { const on = ex.filter(e => lineOn(L[e.m.line], e.m.end ? -1 : 1, -1) >= 0); if (on.length) w = on; }
        }
        if (!w) w = ex.filter(e => L[e.m.line].bus);
        if (w.length) ex = w;
      }
      if (hw && net.fit && ex.length > 1) { const w = ex.filter(e => net.fit[e.m.line] >= hw); if (w.length) ex = w; } // (not into a street too narrow for it, if there is another way: #202)
      // (nor onto a piece shorter than it up to the next line that can't be crossed with the junction there, a piece
      // that comes straight back to this junction: a bus out of Shinjuku's 1195 onto one stood across it 69 s, at the
      // red of the arm it came back to, its movement never out of the junction)
      if (half && ex.length > 1) { const w = ex.filter(e => reach(e) >= 2 * half + 2.5 || after(e, 2 * half + 3)); if (w.length) ex = w; }
      if (clockOf && ex.some(e => e.tw || L[e.m.line].tb)) { // (not a way closed at this hour, if there is another)
        const t = clockOf(), open = ex.filter(e => !closedNow(e, t));
        if (open.length) ex = open;
      }
      if (ex.length > 1 && a.j.scramble) { // (out of a scramble, not into a one-way street that leads nowhere, mapped as ending in its station square, say, to wait at its end over the crosswalk, if there is another way)
        const on = ex.filter(e => { const l = L[e.m.line]; return !(l.ow && !net.next(e.m.line, 1 - e.m.end, true)); });
        if (on.length) ex = on;
      }
      let sum = 0;
      // (bound for a place: each exit's cost of the way there against the best of them, 70 m dearer a third as likely;
      // an exit with no way there next to never)
      let near = null, best = Infinity;
      if (trip >= 0 && trips && ex.length > 1) { near = ex.map(e => trips.cost(trip, e.m.line, e.m.end === 0 ? 1 : -1)); best = Math.min(...near); if (!(best < Infinity)) near = null; }
      // (and the road as it is: each car standing on an exit's piece is a wait of about one car's start at a green, 2.3 s,
      // or 18 m at a town street's pace, on that way. The fields are worked out once, for empty roads, and a street with a
      // queue on it drew as many as one without: at the evening's peak the one-way block behind 109 took cars in faster
      // than its give-way exits let them out, filled from 11 cars to 20 in four minutes and stood. A driver who sees the
      // street ahead standing takes the next best way, as route guidance sends traffic round a queue; every exit standing
      // alike, the choice is as before)
      const J0 = net.jam;
      const jamOf = i => (J0 ? J0[ex[i].m.line] * JAM_M : 0);
      let jBest = Infinity;
      if (J0) for (let i = 0; i < ex.length; i++) jBest = Math.min(jBest, (near ? near[i] : 0) + jamOf(i));
      // (a car with nowhere to be, on a road that carries traffic, keeps to such roads where it can: a back street is for
      // the cars bound into it, as a town's road hierarchy keeps through traffic on its arterials)
      const mainHere = (a.rank || 0) >= RANK.tertiary, mainOut = !near && mainHere && ex.some(e => e.m.rank >= RANK.tertiary);
      const w = ex.map((e, i) => { const v = Math.max(0.15, (1 + 1.6 * Math.cos(e.turn)) * (0.6 + 0.2 * e.m.rank)) * (mainOut && e.m.rank < RANK.tertiary ? 0.2 : 1) * (near ? (near[i] < Infinity ? Math.exp(-(near[i] + jamOf(i) - (J0 ? jBest : best)) / 64) : 1e-3) : J0 ? Math.exp(-(jamOf(i) - jBest) / 64) : 1); sum += v; return v; });
      let r = rnd() * sum;
      for (let i = 0; i < ex.length; i++) if ((r -= w[i]) < 0) return ex[i];
      return ex[ex.length - 1];
    }
    // ------------------------------------------------ movements: their ways across, and the stop lines
    // A movement's way: points PSTEP apart in its lane, from its arm's stop line along the pieces
    // across to its exit, out to the stop line there, the lane smoothed round corners as the
    // traffic's is (actors.js lanePos). Two movements whose ways come within a car's width of each
    // other cross. Each arm's stop line is set back from where the roads' widths put it until a car
    // waiting there is clear of the other arms' ways across. Worked out for a junction the first
    // time a car comes up to it.
    const PSTEP = 1.2;
    function wayOf(a, e, ln = 0) {
      const chain = [[a.line, a.end ? 1 : -1]].concat(e.steps.map(([li, en]) => [li, en === 0 ? 1 : -1]));
      let total = a.back + e.m.back;
      for (let i = 0; i < e.steps.length - 1; i++) total += L[e.steps[i][0]].len;
      let q = 0, li = chain[0][0], di = chain[0][1];
      const s0 = di > 0 ? L[li].len - a.back : a.back, sb = Math.max(0, Math.min(L[li].len, s0 - di * 2 * PSTEP)), behind = Math.abs(s0 - sb);
      let si = sb;
      const Q = [];
      for (let d = 0; d <= total + behind + 2 * PSTEP; d += PSTEP) {
        if (si < 0 || si > L[li].len) {
          if (q + 1 >= chain.length) break;
          const over = si > L[li].len ? si - L[li].len : -si;
          q++; li = chain[q][0]; di = chain[q][1];
          si = di > 0 ? over : L[li].len - over;
          if (si < 0 || si > L[li].len) break;
        }
        net.at(li, si, tmp);
        Q.push(tmp.x, tmp.y);
        si += di * PSTEP;
      }
      const n = Q.length / 2, k0 = Math.round(behind / PSTEP), k1 = Math.max(k0 + 1, n - 2), out = []; // (not the two points past the far line)
      for (let k = k0; k < Math.min(n, k1); k++) {
        const ka = Math.max(0, k - 2), kb = Math.min(n - 1, k + 2);
        let hx = Q[2 * kb] - Q[2 * ka], hy = Q[2 * kb + 1] - Q[2 * ka + 1];
        const h = Math.hypot(hx, hy) || 1; hx /= h; hy /= h;
        const off = wayOff(a, e, ln, Math.min(1, Math.max(0, (k - k0) / Math.max(1, k1 - 1 - k0))));
        out.push(Q[2 * k] - hy * off, Q[2 * k + 1] + hx * off);
      }
      return new Float32Array(out);
    }
    // a movement's place across its box, f of the way from its arm's stop line (0) to the far one (1): how far its lane's
    // middle is from the road's line, + to the keep side (lane + shift, times side), the same for the way worked out above
    // and for the car that drives it (actors.js, its lane offset in a box), so that where the junction keeps its movements
    // apart, and the signal poles out of (driven), is where its cars are. The way eases from the arm's lane to the lane of
    // the road it leaves by, at every junction: held to the arm's place over the box, a car turning from a two-way street
    // into a one-way one whose one lane keeps to its middle came out of the box a lane's width off that lane and eased
    // across only on the piece after, at junction 1995 into the signal pole at its mouth (issue 285); and across the
    // Scramble's box the way out of a one-way street ran up the middle of the two-way road it left by, read as crossing
    // the cars from the north (issue 175)
    function wayOff(a, e, ln, f) {
      const lm = L[e.m.line], off0 = (lane + shiftOf(L[a.line], ln)) * side, off1 = (lane + shiftOf(lm, lanesOf(lm) > 1 ? (e.land != null ? e.land : ln) : 0)) * side, sm = u => u * u * (3 - 2 * u);
      if (!a.j.scramble) return off0 + (off1 - off0) * sm(f);
      // (across a scramble's wide box it keeps to its own side of the box: out to the keep side early, back towards the
      // middle late. Eased evenly over the whole way, a car out of a one-way street (its lane in the middle) turning into a
      // two-way road, and one from that road's lane bound for another one-way street, each came half way to the middle of
      // the box and passed the other there 1.7 m apart: read as crossing, the Scramble's arms 1 and 4, both of the cross
      // turn, each held the other out of its green, 9 to 21 s of it, and their queues stood 150 s, main's roads check, run
      // 461; #224)
      const early = off0 + (off1 - off0) * sm(Math.min(1, 2 * f)), late = off0 + (off1 - off0) * sm(Math.max(0, 2 * f - 1));
      return (early - late) * side > 0 ? early : late;
    }
    // how long a movement's way is, its arm's stop line to the far one (m)
    function wayLen(a, e) {
      if (e.len != null) return e.len;
      let t = a.back + e.m.back;
      for (let i = 0; i < e.steps.length - 1; i++) t += L[e.steps[i][0]].len;
      return (e.len = t);
    }
    // do two ways come within r of each other?
    function close(A, B, r) {
      const r2 = r * r;
      for (let i = 0; i < A.length; i += 2) for (let k = 0; k < B.length; k += 2) { const dx = A[i] - B[k], dy = A[i + 1] - B[k + 1]; if (dx * dx + dy * dy < r2) return true; }
      return false;
    }
    // where a car waiting at arm a's line stands (a box: centre, direction, half length and width)
    function waiting(a, ln = 0) {
      const l = L[a.line], d = a.back + 2.5, s = a.end ? l.len - d : d, dir = a.end ? 1 : -1;
      net.at(a.line, Math.max(0, Math.min(l.len, s)), tmp);
      const hx = tmp.hx * dir, hy = tmp.hy * dir, off = (lane + shiftOf(l, ln)) * side;
      return { x: tmp.x - hy * off, y: tmp.y + hx * off, hx, hy };
    }
    function inWay(w, W, gl, gw) {
      for (let i = 0; i < W.length; i += 2) { const dx = W[i] - w.x, dy = W[i + 1] - w.y; if (Math.abs(dx * w.hx + dy * w.hy) < gl && Math.abs(-dx * w.hy + dy * w.hx) < gw) return true; }
      return false;
    }
    function prepare(j) {
      if (j.ready) return;
      j.ready = true; j.making = true;
      const ins = j.arms.filter(a => a.in);
      for (const a of ins) exits(a);
      const ways = () => { for (const a of ins) for (const e of a.exits) { e.ways = e.lanes.map(ln => wayOf(a, e, ln)); e.way = e.ways[0]; } };
      const crossed = (a, w) => ins.some(b => b !== a && b.exits.some(e => e.m !== a && e.ways.some(W => inWay(w, W, 2.4 + 0.6, 0.95 + 1.1))));
      for (let pass = 0; pass < 2; pass++) {
        ways();
        for (const a of ins) {
          const max = Math.max(a.back, Math.min(16, L[a.line].len * 0.6));
          for (let ln = 0; ln < a.lanes; ln++) for (let w = waiting(a, ln); a.back < max && crossed(a, w); w = waiting(a, ln)) a.back = Math.min(max, a.back + 0.6);
        }
      }
      // a second lane whose car waiting at the line would still be in another arm's way (where two
      // roads merge, say) ends before the junction: its cars move across in time
      // a second lane whose car waiting at the line would still be in another arm's way, or that
      // comes within a car's width of another arm's lanes on the way up to the line (two roads that
      // merge), ends before the junction: its cars move across in time
      const upTo = (a, ln) => { // the lane's points from the line back 40 m
        const l = L[a.line], P = [], off = (lane + shiftOf(l, ln)) * side, dir = a.end ? 1 : -1;
        for (let d = a.back; d < a.back + 40 && d < l.len; d += 2) { net.at(a.line, a.end ? l.len - d : d, tmp); P.push(tmp.x - tmp.hy * dir * off, tmp.y + tmp.hx * dir * off); }
        return P;
      };
      for (const a of ins) {
        if (a.lanes < 2) continue;
        const P = upTo(a, 1);
        if (crossed(a, waiting(a, 1)) || j.arms.some(b => b !== a && b.line !== a.line && (close(P, upTo(b, 0), 3.2) || (b.lanes > 1 && close(P, upTo(b, 1), 3.2))))) { a.lanes = 1; for (const e of a.exits) e.lanes = [0]; }
      }
      ways();
      // (and the ways whose landing lane waited on a junction being worked out round a loop, this one among them: answered
      // now, and their way across drawn to it. 1779's onto the 47 m to 1776, prepared each from the other)
      j.making = false;
      for (let i = landLater.length - 1; i >= 0; i--) {
        const [a2, e2] = landLater[i], s2 = oneLaneOn(e2, L[e2.m.line]);
        if (s2 === undefined) continue;
        landLater.splice(i, 1);
        if (s2 == null || lanesOf(L[e2.m.line]) < 2) continue;
        e2.land = s2;
        if (e2.ways) { e2.ways = e2.lanes.map(ln => wayOf(a2, e2, ln)); e2.way = e2.ways[0]; }
      }
      j.cx = new Map();
      // (a box with a way across over 30 m, as a scramble's: there a long vehicle sweeps its own way, 4.4 m wide, not the
      // whole junction (may). Route 246's junction under the expressway, with a bus in it on most of its greens, held the
      // side street's car at its line 150 s, and the drive behind it, which is how main's roads check failed)
      j.wideBox = ins.some(a => a.exits.some(e => e.way && (e.way.length / 2 - 1) * PSTEP > 30));
      if (j.scramble) stages(j, ins);
    }
    // a scramble's two turns for its traffic, set by what crosses (issue 175): the arms are put in the two stages so
    // that as little as can be of what moves in one stage crosses the rest of it, as a signal engineer groups the
    // movements that can run together. By the arms' bearings alone (create), Shibuya's Scramble had the one-way street
    // from the station's front, whose every way across cuts both ways of the east-west road, in the east-west road's
    // turn: one car from it held both of that road's lines for its whole way across, 50 m, and a green passed one car.
    // The real junction runs east-west, then north-south, then the walk (docs/ROADS.md). Each pair of ways across
    // from different arms that cross counts by how often each is taken (choose's weights); the arm of the greatest
    // road stays in the first stage, and the stages as they were stand unless another split crosses a fifth less
    function timing(j) {
      const walk = j.green[3], cap = Math.min(SCR_CYCLE, SCR_SHARE * walk), lost = 3 * (j.amber || AMBER) + 2 * j.allred + SCR_CLEAR;
      const veh = Math.max(2 * SCR_GMIN + 6, cap - walk - lost);
      j.green[0] = Math.round(veh * SCR_SPLIT); j.green[1] = Math.round(veh) - j.green[0];
      j.cycle = j.green[0] + j.green[1] + walk + lost;
    }
    function stages(j, ins) {
      if (ins.length < 3 || ins.length > 8 || j.co) return; // (one run on another's cycle keeps the road they share in one turn: coordinate)
      const M = [], X = [];
      for (const a of ins) for (const e of a.exits) M.push([ins.indexOf(a), a.i, e.m.i, Math.max(0.15, 1 + 1.6 * Math.cos(e.turn))]);
      for (let u = 0; u < M.length; u++) for (let v = u + 1; v < M.length; v++) if (M[u][0] !== M[v][0] && conflict(j, M[u][1], M[u][2], M[v][1], M[v][2])) X.push([M[u][0], M[v][0], M[u][3] * M[v][3]]);
      const cost = mask => { let s = 0; for (const [p, q, w] of X) if (((mask >> p) & 1) === ((mask >> q) & 1)) s += w; return s; };
      let now = 0; ins.forEach((a, i) => { if (a.phase === 1) now |= 1 << i; });
      const main = ins.indexOf(ins.reduce((m, a) => (a.rank > m.rank || (a.rank === m.rank && a.phase === 0 && m.phase !== 0) ? a : m), ins[0]));
      let best = now, bc = cost(now) * 0.8;
      for (let mask = 1; mask < (1 << ins.length) - 1; mask++) { if ((mask >> main) & 1) continue; const c = cost(mask); if (c < bc - 1e-9) { bc = c; best = mask; } }
      if (best === now) return;
      ins.forEach((a, i) => { a.phase = (best >> i) & 1; });
      j.staged = true; timing(j); dirty.add(j);
    }
    // where two ways across a junction cross: how far along the way of movement (k, m), from its line, its last point
    // within r of the way of (k2, m2) lies (m); -1 where they never come that near, Infinity where a way is not known.
    // A car that has gone that far, and its tail with it, is out of the other's way: may()
    function zoneEnd(j, k, m, k2, m2, r) {
      const Z = j.zx || (j.zx = new Map()), key = (((k * 32 + m) * 32 + k2) * 32 + m2) * 2 + (r > 3 ? 1 : 0);
      if (Z.has(key)) return Z.get(key);
      const e1 = wayFor(j, k, m), e2 = wayFor(j, k2, m2), A = e1 && e1.ways && e1.ways[e1.lanes.indexOf(m >> 4)], B = e2 && e2.ways && e2.ways[e2.lanes.indexOf(m2 >> 4)];
      let v = Infinity;
      if (A && B) { v = -1; const r2 = r * r; for (let i = A.length - 2; i >= 0 && v < 0; i -= 2) for (let q = 0; q < B.length; q += 2) { const dx = A[i] - B[q], dy = A[i + 1] - B[q + 1]; if (dx * dx + dy * dy < r2) { v = (i / 2) * PSTEP; break; } } }
      Z.set(key, v);
      return v;
    }
    // where two ways across a junction first come within r of each other: how far along the way of movement (k, m), from
    // its line, its first point within r of the way of (k2, m2) lies (m); -1 where they never come that near
    function zoneStart(j, k, m, k2, m2, r) {
      const Z = j.zs || (j.zs = new Map()), key = (((k * 32 + m) * 32 + k2) * 32 + m2) * 2 + (r > 3 ? 1 : 0);
      if (Z.has(key)) return Z.get(key);
      const e1 = wayFor(j, k, m), e2 = wayFor(j, k2, m2), A = e1 && e1.ways && e1.ways[e1.lanes.indexOf(m >> 4)], B = e2 && e2.ways && e2.ways[e2.lanes.indexOf(m2 >> 4)];
      let v = -1;
      if (A && B) { const r2 = r * r; for (let i = 0; i < A.length && v < 0; i += 2) for (let q = 0; q < B.length; q += 2) { const dx = A[i] - B[q], dy = A[i + 1] - B[q + 1]; if (dx * dx + dy * dy < r2) { v = (i / 2) * PSTEP; break; } } }
      Z.set(key, v);
      return v;
    }
    // (a turn across the oncoming traffic gives way to it, as the rule of the road has it (Japan's Road Traffic Act art. 37,
    // and every country's): at a signalled junction, a car turning across that is in the box but short of where its way meets
    // the oncoming car's, and can still stop short of it, does not hold that car out; it waits there, at the middle, and goes
    // in a gap or as the green ends. Held out by it, the oncoming queue stood: the Scramble's arms 0 and 3, each the other's
    // oncoming, lost 15 to 18 s of a 31 s green to it, 4.5 cars a green at headways of 5.5 to 6 s, #224)
    function yields(j, o, a, e, k, m) {
      if (!j.sig || !o.c.mv || !o.c.mv.e || !o.c.mv.e.across || (e && e.across) || j.arms[o.k].phase !== a.phase) return false;
      const z = zoneStart(j, o.k, o.m, k, m, 2.8), p = progress(j, o);
      if (z < 0 || p < 0) return false;
      const room = z - (p + (o.c.half || 2.4)) - 0.5, v = o.c.v || 0;
      return room > 0 && v * v / 8 < room; // (short of it, and able to stop there at 4 m/s²)
    }
    // how far along its way across the car of movement o (in j.active) is, from its line (m); -1 when it is not on it
    // (followed along its way from one step to the next, never found afresh: the way of a turn that doubles back, the
    // Scramble's from the station's front round into Dogenzaka, passes itself 3 m off, and the nearest of all its
    // points to a car on the way in was one on the way out. Read as past every crossing, it had the cars it was yet
    // to cross let in on it, and stood in the middle of the box through a whole cycle)
    const progress = (j, o) => (o.pi != null ? o.pi * PSTEP : -1);
    function track(j, o) {
      const e = wayFor(j, o.k, o.m), A = e && e.ways && e.ways[e.lanes.indexOf(o.m >> 4)];
      if (!A || o.c.x == null) return;
      const i0 = o.pi || 0, i1 = Math.min(A.length / 2 - 1, i0 + 6);
      let bi = -1, bd = 9;
      for (let i = i0; i <= i1; i++) { const dx = A[2 * i] - o.c.x, dy = A[2 * i + 1] - o.c.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; bi = i; } }
      if (bi >= 0) o.pi = bi;
    }
    // has the car of movement o gone by where its way crosses that of movement (k, m), its tail and 1.5 m more?
    const TAIL = 1.5;
    function past(j, o, k, m, r = 2.8) {
      const z = zoneEnd(j, o.k, o.m, k, m, r);
      if (z < 0) return true;
      if (z === Infinity || (o.m === m && o.k !== k)) return false; // (into the same lane of the same road: followed out, not crossed)
      // (two lanes of one arm into a road with one: the second goes once the first, tail and all, is by where their two ways
      // come together, and follows it out. Held until the first had gone by the last place they were near, the end of its
      // way, it waited for the whole way across, and the fork they share passed a fifth fewer cars, issue 306)
      if (o.k === k && (o.m & 15) === (m & 15) && zips(j, k, m)) { const z0 = zoneStart(j, o.k, o.m, k, m, r), p = progress(j, o); return z0 < 0 || (p >= 0 && p - (o.c.half || 2.4) > z0 + TAIL); }
      const p = progress(j, o);
      return p >= 0 && p - (o.c.half || 2.4) > z + TAIL;
    }
    // two lanes of arm k going into one road with one lane between here and its next junction (exits: no lane left with no
    // way on): they zip, one car at a time from either, as a road narrowed to one lane is driven
    const zips = (j, k, m) => { const e = wayFor(j, k, m); return !!e && e.lanes.length > 1 && (lanesOf(L[e.m.line]) < 2 || e.land != null); }; // (or into the one lane it lands in: exits, land)
    // a movement is its exit's arm and its lane: m + 16 * lane (mv() gives a car's)
    const wayFor = (j, k, m) => (j.arms[k].exits || []).find(e => e.m.i === (m & 15));
    const mv = (c, e) => e.m.i + (c.ln && e.lanes && e.lanes.includes(c.ln) ? 16 * c.ln : 0);
    function conflict(j, k, m, k2, m2) {
      if (k === k2 && (m >> 4) === (m2 >> 4)) return false; // one behind the other in a lane: the car ahead is braked for
      if (m === m2) return true;  // into the same road, from the same lane
      if (k === k2 && (m & 15) === (m2 & 15) && !zips(j, k, m)) return false; // side by side from one arm into the road's two lanes
      // (side by side from one arm to two roads: where their ways across come close, by the ways below)
      const C = j.cx || (j.cx = new Map()), key = ((k * 32 + m) * 32 + k2) * 32 + m2;
      if (C.has(key)) return C.get(key);
      const e1 = wayFor(j, k, m), e2 = wayFor(j, k2, m2), w1 = e1 && e1.ways && e1.ways[e1.lanes.indexOf(m >> 4)], w2 = e2 && e2.ways && e2.ways[e2.lanes.indexOf(m2 >> 4)];
      const v = !w1 || !w2 || close(w1, w2, 2.8);
      C.set(key, v);
      return v;
    }
    // the light an arm shows a car leaving by exit e (an exit, a movement number, or none: the
    // light for straight ahead): 'g', 'y' or 'r', or null where there are no signals. Phase 2 is
    // the arrow for the turn across, after the main road's phase (0); the turners keep their green
    // from one into the other.
    const intoLead = a => { if (a.intoLead === undefined) a.intoLead = !!(a.j.lead && a.phase !== a.j.leadPh && exits(a).some(e => e.m === a.j.leadIn)); return a.intoLead; }; // (a side road with a turn onto the road its junction shares with the scramble it follows, toward it)
    function light(a, e = null) {
      const j = a.j;
      if (!j.sig) return null;
      const st = j.st === 'g' ? 'g' : j.st === 'y' ? 'y' : 'r';
      if (typeof e === 'number') e = wayFor(j, a.i, e);
      // (a follower's side road in its scramble's walk: its turn onto the road they share, toward the scramble, held, and its
      // lantern red, its turns away on their green arrow (arrow); that turn has its green in the side roads' early slot, follow)
      if (j.lead && j.lead.ph === 3 && a.phase !== j.leadPh && intoLead(a) && (!e || e.m === j.leadIn)) return 'r';
      // (and in its early slot the arm on the road it shares, from its scramble, keeps its green: its cars drain the short
      // road toward this junction, the way the side road's turn goes into, and they cross nothing of it. Held with the rest
      // of the shared road's turn, the 7.6 m from 803 filled, 803's ways onto it waited for room, its arm was counted
      // full and its turn passed over, and 804's queue behind 803's arm 1 stood 150 s: the train's roads, ad78386a)
      if (j.lead && j.early && a === j.leadIn) return 'g';
      const turn = j.arrow && a.phase === 0 && e && e.across;
      if (j.ph === 2) return turn ? st : 'r';
      if (j.ph !== a.phase) return a.thru && j.ph < 2 ? st : 'r'; // (the arm from the greater scramble, green in both of that one's turns: coordinate)
      if (turn && j.nxt === 2 && j.st !== 'g') return 'g';
      return st;
    }
    // the arrow an arm's turn across shows (for its lantern): 'g', 'y', 'r', or '' (none lit: the
    // turn filters through the oncoming traffic on the main road's green)
    function arrow(a) {
      const j = a.j;
      if (j.sig && j.lead && a.phase !== j.leadPh && intoLead(a)) return j.lead.ph === 3 && j.ph === a.phase ? (j.st === 'g' ? 'g' : j.st === 'y' ? 'y' : 'r') : ''; // (its turns away, in the walk: light)
      if (!j.sig || !j.arrow || a.phase !== 0) return '';
      if (j.ph === 2) return j.st === 'g' ? 'g' : j.st === 'y' ? 'y' : 'r';
      if (j.ph === 0 && (j.st === 'g' || j.nxt === 2)) return j.nxt === 2 && j.st !== 'g' ? 'g' : '';
      return 'r';
    }
    // may a walker step out across arm a's road now? While its traffic is held at red, the phase
    // green for the others (not the arrow's), and not in the last seconds before it may end
    function walk(a) {
      const j = a.j;
      if (j.rail) return false; // (a level crossing: no walk across the road is signalled there)
      if (!j.sig) return true;
      if (j.lead && j.early && a === j.leadIn) return false; // (its cars keep their green in the early slot, light; and the side road's turn crosses its crossing)
      if (j.scramble) return j.ph === 3 && j.st === 'g' && j.t < j.green[3] - 6;
      return j.ph !== a.phase && j.ph !== 2 && j.st === 'g' && !(j.call && j.t > (j.gEnd != null ? j.gEnd : j.green[j.ph]) - FLASH);
    }
    // the seconds a walker stepping out across arm a now has before the traffic may move (a
    // scramble's walk, its flashing and its change; elsewhere as long as they like)
    function walkLeft(a) {
      const j = a.j;
      if (!j.scramble) return Infinity;
      if (j.ph !== 3) return 0;
      return j.st === 'g' ? j.green[3] - j.t + j.amber + j.allred : j.st === 'y' ? j.amber - j.t + j.allred : j.allred - j.t;
    }
    // a walker waits to cross arm a: the button calls the phase that lets them
    function call(a) {
      const j = a.j;
      if (!j.sig) return;
      if (j.seen !== frame) { j.seen = frame; j.near.length = 0; j.demand[0] = j.demand[1] = j.demand[2] = 0; }
      ping(j, a.phase === 0 ? 1 : 0);
    }
    // a vehicle with priority coming up arm a (a ride on its way to you, as a bus has priority at
    // some signals, called from far enough out that the change is made by the time it gets there):
    // the other road's green ends once it has run a few seconds, through amber as ever, and its own
    // green is held for it (up to HOLD past when it would have ended) while it comes on
    // (a scramble's walk under way runs its course, its crowd out on the road; one not yet started
    // waits for the ride's turn. A crossing's walk under way runs its few seconds too.)
    const MIN_G = 4, HOLD = 6;
    const MP_MIN = 8, MP_MAX = 1.6; // (max-pressure: the least green before a blocked phase gives way, and how far a busy one runs on, never past RED's cap)
    function toward(j, p, hold = true) {
      if (j.lead) return; // (run from the scramble beside it: follow)
      if (j.co) { toward(j.co, p === 3 ? 3 : p === j.coK.phase ? j.coS.phase : 1 - j.coS.phase, hold); return; } // (on another's cycle: asked of that one)
      if (j.ph === p && j.st === 'g') { if (hold) j.hold = frame; return; }
      if ((j.ph === 3 || (j.mid != null && j.ph === 1)) && j.st === 'g') return; // (in their change, the phase after them may still be chosen)
      // (a scramble's turn passed over for you comes the next time round whatever: never the same one
      // twice running, while you stand at its kerb or sit at its line; j.skip)
      const after = j.st === 'g' ? (j.ph === 0 ? 1 : j.ph === 1 ? 3 : 0) : j.nxt;
      if (j.scramble && after !== p && j.skip === after) return;
      if (j.ph !== p && j.st === 'g' && j.t >= (j.scramble ? SCR_GMIN : MIN_G)) { j.st = 'y'; j.t = 0; j.nxt = p; dirty.add(j); } // (its phase next: not the arrow's, nor the walk's; a scramble's turn has its least first, since 4 s of it passes nobody across a box that wide)
      else if (j.st !== 'g' && j.nxt !== p && j.ph !== p) j.nxt = p; // (changing already: to its phase next)
      else return;
      if (j.scramble && after !== p) j.skip = after;
    }
    function priority(a) { if (a.j.sig) toward(a.j, a.phase); }
    // you, at the wheel, stopped or slowing for arm a's line (game.js): a call for its phase, as a car of
    // the traffic makes, so RED holds for you; at a scramble the walk not started waits for your turn
    function want(a) {
      const j = a.j;
      if (!j.sig) return;
      a.wanted = frame; // (your car at its line, which the traffic's queues do not count: follow's early slot)
      if (j.seen !== frame) { j.seen = frame; j.near.length = 0; j.demand[0] = j.demand[1] = j.demand[2] = 0; }
      ping(j, a.phase);
      if (j.scramble) toward(j, a.phase, false);
    }
    // you, on foot at a kerb of arm a's road: the button pressed, so RED holds for you; at a scramble its
    // walk next, the cross road's turn skipped
    function urgeWalk(a) {
      const j = a.j;
      if (!j.sig) return;
      call(a);
      // (at a scramble on another's cycle the greater one's turns are kept short for you, none of them passed over or cut:
      // stood at 109's kerb you cut the Scramble's turns to 4 s, 110 m off, and its north arm stood 150 s, issue 175)
      if (j.scramble) { (j.co || j).urged = frame; if (!j.co) toward(j, 3, false); }
      else if (j.lead && a.phase === j.leadPh) { const S = j.lead; (S.co || S).urged = frame; if (!S.co) toward(S, 3, false); } // (across the road it shares with a scramble: on that one's walk)
    }
    // the scramble j's walk in `inS` seconds (the game opening on it): every arm held at red until then, or
    // the walk already that far in (inS < 0)
    function walkIn(j, inS) {
      if (!j || !j.scramble) return;
      if (j.co) j = j.co;
      if (inS > 0) { j.st = 'r'; j.nxt = 3; j.t = (j.allred || ALLRED) - inS; } else { j.ph = 3; j.st = 'g'; j.t = -inS; }
      j.walkNow = j.ph === 3 && j.st === 'g'; dirty.add(j);
    }
    // about how long until arm a's light is green for a vehicle with priority there (0 if it is, or
    // there are no signals): what is left of the change, and of the other road's few seconds first
    function toGreen(a) {
      const j = a.j;
      if (!j.sig || light(a) === 'g') return 0;
      if (j.rail) return j.rail.t ? Math.max(0, +j.rail.t() || 0) : 25; // (a level crossing: until its train has passed, as the railway says, or about a train's time)
      const amber = j.amber || AMBER, allred = j.allred || ALLRED, change = amber + allred;
      if (j.ph === 3 && j.st === 'g') return Math.max(0, j.green[3] - j.t) + change; // (the scramble's walk runs its course; a call makes its phase next)
      if (j.st === 'g') return Math.max(0, MIN_G - j.t) + change; // the other road's green
      if (j.st === 'y') return amber - j.t + allred + (j.nxt === a.phase ? 0 : MIN_G + change); // (its own green ending: round again)
      return Math.max(0, allred - j.t) + (j.nxt === a.phase ? 0 : MIN_G + change);
    }
    let frame = 0, clock = 0;
    // a call for phase p this frame (j.demand, which the first call of a frame clears), and when the
    // last came (j.dAt): the traffic far from you steps every few frames, so a phase is waited for
    // while its calls keep coming within half a second, not only in the frames they come in
    function ping(j, p) { j.demand[p] = 1; (j.dAt || (j.dAt = [-1e9, -1e9, -1e9]))[p] = clock; }
    const waitedFor = (j, p) => !!j.dAt && clock - j.dAt[p] < 0.5;
    const dirty = new Set(); // (the junctions whose signals changed this frame, for the heads)
    const NONE = [0, 0, 0];
    // an arm's standing in giving way at a junction without signals: its road's rank, none behind a sign; and the
    // arm of a piece too short to wait on, out of a junction with signals just behind (KEEP m between the two lines),
    // first of all, so that its cars clear the box behind rather than stand across it (#283: Shinjuku's 1103, 27 m from
    // the scramble 1105 by piece 2452, 6 m between the lines, held a car of 1105's turn on the piece while it gave way,
    // and 1105's queue behind stood through its turn's greens, a minute at a time)
    const KEEP = 12;
    // (the short piece's first place is for a car on it, clearing the box behind: not for one still at that junction's
    // line, crossing the two together, which can wait there. Given it, the stream out of 1105's turn into 1103 never
    // let 1103's arm 0, waiting on the same turn, in: car c, when given, is the one asking)
    function rankOf(a, c = null) {
      if (a.sign) return 0;
      if (a.keep === undefined) { const b = armOf.get(a.line * 2 + 1 - a.end); a.keep = !a.j.sig && !!b && b.j !== a.j && !!b.j.sig && L[a.line].len - a.back - b.back < KEEP; }
      return a.rank + (a.keep && !(c && c.line >= 0 && c.line !== a.line) ? 3 : 0);
    }
    // a car coming up arm a, `eta` seconds from its stop line, to leave by exit m (or -1): seen by
    // the signals (a call for its phase) and by cars giving way to it
    function approach(c, a, m, eta) {
      const j = a.j;
      if (j.seen !== frame) { j.seen = frame; j.near.length = 0; j.demand[0] = j.demand[1] = j.demand[2] = 0; }
      // (the cars coming this frame; the requests before them in the frame see the last frame's)
      j.near.push({ c, k: a.i, m, eta, rank: rankOf(a, c) });
      if (eta < 12) ping(j, a.phase);
      if (j.arrow && a.phase === 0 && eta < 6 && m >= 0) { const e = wayFor(j, a.i, m); if (e && e.across) ping(j, 2); } // a car to turn across: the arrow
    }
    // may car c go into the junction from arm a, out by exit e, now (t)? It joins the movements in
    // it if so (true); else why not: 'cross' (a movement in it crosses its way), 'turn' (one waiting
    // longer crosses it) or 'give' (it gives way to a car coming on the main road)
    const WAITED = 5; // seconds at the line after which a waiting car's turn comes before newcomers'
    const LONG = 3.5; // a vehicle longer than twice this (a bus) has the junction to itself: it swings wide
    const WIDE = 4.4; // (m: in a scramble's box, what comes this near a long vehicle's way crosses it)
    // (and, given a2 and e2, the junction just after, which it crosses with this one: both or neither)
    function request(c, a, e, t, a2 = null, e2 = null) {
      const r = may(c, a, e, t);
      if (r !== true) return r;
      if (a2) { const r2 = may(c, a2, e2, t); if (r2 !== true) return r2; }
      enter(c, a, e, t);
      if (a2) enter(c, a2, e2, t);
      return true;
    }
    function may(c, a, e, t) {
      const j = a.j, k = a.i, m = mv(c, e);
      for (const o of j.active) if (o.c === c && o.k === k && o.m === m) return true; // (in it already, this way)
      if (j.scramble && j.busy > 0 && !(j.ph < 2 && j.st === 'g' && j.t > 2)) return 'walk'; // (none into a scramble's box with anyone still out crossing it, #197; 2 s into a green, the last of them is let be: the all-red before it has waited for them, and a longer wait cut its short greens to a few seconds)
      // (but not the movement of a car behind it on its own piece: one that left this junction onto a piece that comes back to
      // it, queued behind c, can't clear the box until c goes, and c stood at the line for good, Sydney's junction 583, Shibuya's 813)
      const behind = o => o.c.line === c.line && o.c.line >= 0 && o.c.dir === c.dir && (o.c.s - c.s) * c.dir < 0;
      // (a long vehicle's turn takes the whole junction, the arm's other lane too: a bus from one lane of Sydney's 461 held
      // the car turning from the other 63 s)
      // (nor a movement whose car stands behind a queue that comes back to c: it can't clear the junction before c goes.
      // Kyoto's 327: a ride in the junction behind a bus behind the car waiting at its line for the ride's movement)
      // (nor a movement whose car has stood 6 s in the box for your car or a ride: it clears only when that one moves, and
      // that one may be waiting on c. Under the expressway at Dogenzaka-shita the autopilot, just out of the box, waited
      // on the car coming up the side street; a car in the box behind the autopilot waited on it; and the side street's
      // car was refused the box for that one's movement, 275 s, which is how main's roads check failed after issue 196)
      // (or stands behind one that does)
      const forYou = o => { if ((o.c.v || 0) >= 0.3) return false; for (let x = o.c, n = 0; x && n < 6; n++) { if (OERight.forYours(x) && (x.still || 0) > 6) return true; x = x.front; } return false; };
      const waitsOnMe = o => { for (let x = o.c, n = 0; x && n < 8; n++) { const f = x.front || x.block; if (f === c) return (o.c.v || 0) < 0.3; if (!f || f.line == null) return false; x = f; } return false; };
      // (and for a ride, not a movement whose car has stood 6 s held by another car in the box: a knot in the junction that
      // its movement's way across can't clear; the ride's driver goes by in the room there is, its own eyes stopping it short
      // of any car. The taxi coming for you stood 10 s so at Fushimi Inari's 39, #283)
      const knot = o => !!c.P && (o.c.v || 0) < 0.3 && (o.c.still || 0) > 6 && (o.c.why === 'held' || o.c.why === 'car') && !!o.c.front && o.c.front.line != null && !!o.c.front.mv && o.c.front.mv.j === j;
      // (a long vehicle stood a while in the box for someone on foot no longer sweeps the whole junction: only its own way
      // across counts, as anyone's does. A bus held so in Shinjuku's 1105 by a walker kept every arm out a whole cycle, #331)
      const stood = o => o.c.half > LONG && (o.c.v || 0) < 0.3 && (o.c.still || 0) > 4 && (o.c.why === 'person' || o.c.why === 'walk' || o.c.heldBy === 'person');
      // (a movement in the box holds another out only until its car, tail and all, has gone by where their two ways
      // cross: past. It held the other for its whole way across, 43 to 64 m of Shibuya's Scramble, 8 to 10 s: a car
      // turning across the oncoming road took that road's whole green, and one late out of the last turn the first 4 to
      // 6 s of the next, issue 175. And in a scramble's wide box a long vehicle sweeps its own way 4.4 m wide, not the
      // whole junction: a bus going straight over held the oncoming lane 20 m from it at its line)
      // (and never the one car a knot was undone by letting this one past: actors.js knots, c.waive)
      const waived = o => !!c.waive && o.c === c.waive;
      c.xBy = null; // (the car whose movement holds it out, when it is held: the traffic's graph of who waits on whom, actors.js knots)
      for (const o of j.active) {
        if (o.c === c || behind(o) || waitsOnMe(o) || knot(o) || forYou(o) || waived(o)) continue;
        // (not two lanes of one arm zipping into one: a bus follows the car ahead of it there as anyone does. Held out of the
        // box while any car from the lane beside it was in it, a bus at junction 812 stood 112 s as that lane's cars went by
        // turns into the one lane beyond, issue 224)
        const zip = o.k === k && (o.m & 15) === (m & 15) && zips(j, k, m);
        const long = !zip && (o.k !== k || (o.m >> 4) !== (m >> 4)) && (c.half > LONG || o.c.half > LONG) && !stood(o);
        if (long && !j.scramble && !j.wideBox) { c.xBy = o.c; return 'cross'; }
        if (long ? zoneEnd(j, o.k, o.m, k, m, WIDE) >= 0 && !past(j, o, k, m, WIDE) : conflict(j, k, m, o.k, o.m) && !past(j, o, k, m) && !yields(j, o, a, e, k, m)) { c.xBy = o.c; return 'cross'; }
      }
      const mine = j.pend.find(o => o.c === c);
      for (const o of j.pend) {
        if (o === mine || (mine && o.since >= mine.since) || t - o.since < WAITED || o.c.line < 0) continue;
        if (j.sig && light(j.arms[o.k], o.m) === 'r') continue; // (its light has turned red since)
        if (!j.sig && rankOf(a, c) > rankOf(j.arms[o.k]) + 2) continue; // (one waiting on another arm doesn't hold a piece too short to wait on clearing the box behind it: rankOf)
        if (c.P && OERight.forYours(o.c)) continue; // (a car of the traffic standing for a ride, or for you, doesn't hold a ride's turn: each waited on the other, half a minute in Shinjuku's game check)
        if (c.P && (o.c.why === 'cross' || o.c.why === 'room') && (o.c.still || 0) > 4) continue; // (nor one that has stood held by others for a while: its turn can't be taken, and the ride waited on it for 40 s under load)
        if (o.c.why === 'room' && (o.c.still || 0) > 4) continue;
        // (nor one that waits here only as the second of two junctions it crosses together, held at the first by its light:
        // the cars at 109's fork, red, were waited on at the junction beside it by the car with the green there, 79 s)
        if (o.c.wj2 === j && o.c.wj !== j && o.c.why === 'light') continue;
        if (o.c.why === 'narrow' && (o.c.still || 0) > 4) continue; // (nor one waiting at its line for a car coming up a way out too narrow for both: that car may be the one waiting on it here, each for the other, 69 s at Fushimi Inari, #283) // (nor, for anyone, one waiting for room beyond the junction: it can't take its turn, and the movements across its way stood behind it, 96 s at Shinjuku's 1195 at 18:00, #178)
        // (nor one crossing this junction with a signalled one just after, too close to wait between, whose light
        // there is not green: it can't take its turn. Read as waiting for room, it was passed over for good, and
        // as waiting for its turn, the cars from that junction's box stood in it behind the one at this line:
        // Shinjuku's 1103, whose arm 0 waits on 1105's turn 6 m on, stood 389 s so, #331)
        const x2 = o.c.ex2, e0 = x2 && x2.e ? wayFor(j, o.k, o.m) : null;
        if (e0 && x2.a.line === e0.m.line && x2.a.j.sig && light(x2.a, x2.e) !== 'g') continue;
        if (waived(o)) continue;
        if (conflict(j, k, m, o.k, o.m)) { c.xBy = o.c; return 'turn'; }
      }
      if (!j.sig && j.seen >= frame - 1 && !(mine && t - mine.since > 3 * WAITED)) { // give way to the main road: a car on a greater arm coming, not stopped
        const me = rankOf(a, c);
        for (const o of j.near) if (o.c !== c && o.rank > me && o.eta < 3.2 && o.c.v > 1.5 && (o.m < 0 || conflict(j, k, m, o.k, o.m))) { c.xBy = o.c; return 'give'; }
      }
      return true;
    }
    // the junction a car comes up to just after leaving by exit e, when the piece between is shorter
    // than `len` up to its line (too short to wait on: the two are crossed together), or null
    function after(e, len) {
      const m = e.m, a2 = armAt(m.line, 1 - m.end);
      return a2 && a2.j !== m.j && L[m.line].len - m.back - a2.back < len ? a2 : null;
    }
    // how far along exit e's piece a car can wait: up to the stop line of the junction at its far end
    function reach(e) {
      const m = e.m, a2 = armOf.get(m.line * 2 + 1 - m.end), M = mids.get(m.line);
      if (M && M.length) { // (none left on it once one is taken off: tools/autopilot_step.js railStep) // (or up to the line of a crossing between junctions on it)
        const X = m.end === 0 ? M[0] : M[M.length - 1], a = X.arms.find(b => b.end === 1 - m.end);
        if (a) return (m.end === 0 ? X.mid : L[m.line].len - X.mid) - a.back - m.back;
      }
      return L[m.line].len - m.back - (a2 && a2.in ? a2.back : 0); // (an arm of this same junction too: a piece that comes back to it has its line to stop at, Shinjuku's 1195, #264)
    }
    function enter(c, a, e, t, forced = false) { // into the junction: its movement joins those in it
      const j = a.j, m = mv(c, e);
      if (forced) overLine++; // (a car already over the line: the checks count these)
      unwait(c);
      if (c.mv && c.mv.j === j) release(c);
      else if (c.mv) { release(c, 'mv0'); c.mv0 = c.mv; } // still leaving the last one
      if (c.mv0 && c.mv0.j === j) c.mv0 = null; // (one movement a car at a junction: one it came back to, its exit changed, replaces the one it had)
      for (let i = j.active.length - 1; i >= 0; i--) if (j.active[i].c === c) j.active.splice(i, 1);
      j.active.push({ c, k: a.i, m, t, forced });
      c.mv = { j, a, e }; c.mvT = t;
    }
    // car c is waiting at the line for its movement: the longest waiting goes first
    function wait(c, a, e, t) {
      const j = a.j;
      if (!j.pend.some(o => o.c === c)) j.pend.push({ c, k: a.i, m: mv(c, e), since: t });
    }
    // the car is clear of a junction (c.mv: the one it is coming up to or in; c.mv0: the one before,
    // which it may still be leaving as it comes up to the next close by)
    function release(c, key = 'mv') {
      const mv = c[key];
      if (mv) { const A = mv.j.active, i = A.findIndex(o => o.c === c); if (i >= 0) A.splice(i, 1); }
      c[key] = null;
    }
    function unwait(c) { // no longer waiting at a line
      if (c.wj) { const P = c.wj.pend, i = P.findIndex(o => o.c === c); if (i >= 0) P.splice(i, 1); c.wj = null; }
      if (c.wj2) { const P = c.wj2.pend, i = P.findIndex(o => o.c === c); if (i >= 0) P.splice(i, 1); c.wj2 = null; }
    }
    function forget(c) { // the car leaves the traffic (or turns round): out of every junction it is in or waiting at
      release(c); release(c, 'mv0');
      unwait(c);
    }
    // movements in one junction at once that cross, pairs: let in by the junction (by construction
    // none), and with a car found over its line (it couldn't stop, or was put back there or turned
    // round: the checks count these apart)
    let crossed = 0, crossedOver = 0, overLine = 0; const crossLog = []; // (the first few, for tools/traffic_check.js)
    const seenPairs = new Set(), carIds = new WeakMap();
    let nCar = 0;
    const carId = c => { let i = carIds.get(c); if (i == null) carIds.set(c, i = nCar++); return i; };
    const conflicts = () => crossed;
    const innerAll = new Set();
    for (const j of J) for (const i of j.inner) innerAll.add(i);
    const inner = line => innerAll.has(line);
    // a junction run from the scramble beside it (create: their lines nearer than NEAR, no room for a car between):
    // the road they share has its green through both of the scramble's turns, and the roads across it, with the
    // walkers over the shared road, theirs with the scramble's walk. One controller for two junctions too close to
    // queue between, as closely spaced signals are run. Its queues for the scramble count at the scramble's arm
    function follow(j, dt) {
      // (the scramble's traffic has its turn on the road they share: not in its walk, nor, for one on another's
      // cycle, in the turn it sits out; then the side roads have theirs here too)
      const S = j.lead, P = j.leadPh, Q = 1 - P, open = p => p !== 3;
      const now = open(S.ph), next = S.st === 'g' ? now : open(S.nxt);
      let ph = now ? P : Q, st = S.st !== 'g' && now !== next ? S.st : 'g';
      // (and the side roads' turn early, for a slot while the scramble's arm on the road they share is still green, where
      // they have a queue: in its walk alone, their turn onto that road toward it could not clear, a car a cycle got onto
      // the 7.6 m from 800 to 803 and waited there for 803's green, and the next a whole cycle more. Measured at 17:57,
      // 800's side road onto it and 803's arm on it were green together 0 % of the time; the walk's drive from 477,-726
      // stood 47 to 82 s at 800 and ran over its limit in a third of its plays. Its own amber and all-red either side)
      const sideWants = () => j.arms.some(a => a.in && a.phase === Q && ((a.qn || 0) > 0 || frame - (a.wanted ?? -1e9) < 60) && exits(a).some(e => e.m === j.leadIn));
      // (after the scramble's turn has had its share, or at once where one of them has stood red with a car for half its cycle:
      // waited for alone, the share never came in a turn that ended early, its own arms empty, and the side road had no green
      // that cycle, nor the next: 800's arm 0 red 141 s in a cycle of 113, a runner's roads, 22 December 2026)
      const owed = () => j.arms.some(a => a.in && a.phase === Q && (a.redQ || 0) > (S.cycle || 113) / 2 && exits(a).some(e => e.m === j.leadIn));
      if (!now) j.earlyUsed = false; // (once a cycle: the walk begins the next)
      if (earlyOn && !j.early && now && ph === P && st === 'g' && S.st === 'g' && light(j.leadArm) === 'g' && (S.t >= (S.green[S.ph] || 0) || owed()) && j.t >= GAP_MIN && !j.earlyUsed && sideWants()) { j.early = { s: 'y', t: 0 }; j.earlyUsed = true; }
      if (j.early) {
        const X = j.early;
        X.t += dt;
        if (!now) j.early = null; // (the scramble's walk: the side roads' turn anyway)
        else {
          if (X.s === 'y' && X.t >= AMBER) { X.s = 'r'; X.t = 0; } else if (X.s === 'r' && X.t >= ALLRED + 1) { X.s = 'g'; X.t = 0; }
          else if (X.s === 'g' && (X.t >= EARLY_MAX || (X.t >= EARLY_SLOT && !sideWants()))) { X.s = 'y2'; X.t = 0; } // (as long as its queue lasts, EARLY_SLOT to EARLY_MAX)
          else if (X.s === 'y2' && X.t >= AMBER) { X.s = 'r2'; X.t = 0; }
          else if (X.s === 'r2' && X.t >= ALLRED + 1) j.early = null;
          if (j.early) { ph = X.s === 'y' || X.s === 'r' ? P : Q; st = X.s === 'y' || X.s === 'y2' ? 'y' : X.s === 'r' || X.s === 'r2' ? 'r' : 'g'; }
        }
      }
      if (ph !== j.ph || st !== j.st) { j.ph = ph; j.st = st; j.t = 0; dirty.add(j); } else j.t += dt;
      j.nxt = ph === P ? Q : P; j.call = true; j.cut = null; j.mpOn = false;
      j.gEnd = ph === Q && st === 'g' && S.ph === 3 ? j.t + Math.max(0, S.green[3] - S.t) - 3 : Infinity;
      const was = j.walkNow;
      j.walkNow = !(j.t > j.gEnd - FLASH);
      if (was !== j.walkNow) dirty.add(j);
      let q = 0; for (const a of j.arms) if (a.in && a.phase === P && a !== j.leadIn) q += a.qn || 0;
      j.leadArm.qnX = q;
    }
    // a scramble on a greater one's cycle (create: 109's fork, 29 m of road for four cars from the Scramble's western
    // line). Each on its own cycle, the Scramble's east-west green filled that road in its first seconds and stood
    // full for the rest, and 109's emptied it into a red: three cars a cycle from Miyamasuzaka, a queue of fourteen,
    // 306 s to 109 (issue 175). On one cycle the road they share has its green at both together, its cars through the
    // two in one run, the other roads theirs together, and the walks together: closely spaced signals on a common
    // cycle. Its queues count at the greater one, whose turns are run for both
    function coordinate(K, dt) {
      const S = K.co, pS = K.coS.phase, pK = K.coK.phase, map = p => (p === 3 ? 3 : p === pS ? pK : 1 - pK);
      // (in step with it. The arm from the greater one, a.thru, is green through both of that one's turns, nothing of
      // this junction's own moving in the second: the tail of the Scramble's east-west green, and what its other turn
      // sends round from the station's front, run on through instead of standing on the 29 m between at a red, where
      // a bus let round stood in the middle of the Scramble through the walk, issue 175. A lag of a car's time
      // between the two was tried first: it cleared that road westbound and left the eastbound cars four a cycle)
      const H = K.coH || (K.coH = [{ c: -1e9, ph: S.ph, st: S.st, nxt: S.nxt }]), last = H[H.length - 1];
      if (last.ph !== S.ph || last.st !== S.st) H.push({ c: clock, ph: S.ph, st: S.st, nxt: S.nxt }); else last.nxt = S.nxt;
      while (H.length > 1 && H[1].c <= clock - COORD_LAG) H.shift();
      const was0 = H[0], ph = map(was0.ph), st = was0.st;
      if (ph !== K.ph || st !== K.st) dirty.add(K);
      K.ph = ph; K.st = st; K.t = Math.min(clock - COORD_LAG - was0.c, 1e6); K.nxt = map(was0.nxt); K.green[3] = S.green[3]; K.allred = S.allred; K.amber = S.amber; K.cycle = S.cycle;
      K.call = true; K.cut = null; K.mpOn = false;
      const was = K.walkNow;
      K.walkNow = K.ph === 3 && K.t < K.green[3] - 6;
      if (was !== K.walkNow) dirty.add(K);
      // (a full arm, its head waiting for room beyond, is left out, its turn not run for it; but not past its cycle: an arm
      // with a queue has its green within it. Left out for good, 803's arm 1 stood red 130 s with 804's queue behind it while
      // the 7.6 m it goes onto stood full, and 801 passed its turn over: the train's roads, ad78386a)
      const owed = a => (a.redQ || 0) > (S.cycle || 113);
      const Q = p => { let n = 0; for (const a of K.arms) if (a.in && a.phase === p && (!a.full || owed(a))) n += (a.qn || 0) + (a.qnX || 0); return n; };
      const q = S.coQ || (S.coQ = [0, 0]);
      q[pS] = Q(pK); q[1 - pS] = 0; S.coPs = pS;
    }
    // step the signals; and drop movements whose car has gone (taken, put back elsewhere)
    // the cycle follows the load (SCATS's degree of saturation; Webster's optimum cycle grows as 1 / (1 - Y)): a fixed
    // longest red of RED made every green at a busy junction 4 to 6 s long, of which the first car's start and the change
    // after it took most; a cycle of 18 s spent 8 of it on amber and all red and passed two cars a green, so that at the
    // evening's peak every queue grew without end, spilled back over the junctions before it and closed rings of waits
    // (the knots). A green that ends with its queue still standing (not one waiting for room beyond, which no green
    // serves) was too short: the junction's load goes up a step, stretching its greens and its longest red together;
    // one that ends with its queue gone gives a little back. Quiet, a junction keeps the short game cycle; at the peak it
    // runs up to LOAD_MAX times it, as a real controller lengthens its cycle as its degree of saturation nears 1
    function adapt(j, ph, stageQ) {
      let q = 0, blocked = true;
      for (const a of j.arms) if (a.in && a.phase === ph && (a.qn || 0) > 0) { q += a.qn; if (!a.full) blocked = false; }
      const was = j.load || 1;
      j.load = q > 0 && !blocked ? Math.min(LOAD_MAX, was + LOAD_UP) : q === 0 ? Math.max(1, was - LOAD_DOWN) : was;
    }
    function update(dt, t) {
      frame++; clock += dt;
      for (const j of J) {
        if (j.sig) for (const a of j.arms) { a.qn = a.qn1 || 0; a.full = !!a.full1; a.lost = !!a.lost1; a.qn1 = 0; a.full1 = a.lost1 = false; } // (last frame's queues, counted by the traffic as it went)
        // (and how long each arm has stood red with a queue: an arm with demand has its green within its cycle, owed: below)
        if (j.sig && j.ready) for (const a of j.arms) if (a.in) a.redQ = (a.qn || 0) > 0 && light(a) !== 'g' ? (a.redQ || 0) + dt : 0;
        if (j.active.length) for (let i = j.active.length - 1; i >= 0; i--) { const o = j.active[i]; if (o.c.line < 0 || (!o.c.mv || o.c.mv.j !== j) && (!o.c.mv0 || o.c.mv0.j !== j)) j.active.splice(i, 1); else if (j.ready) track(j, o); }
        if (j.pend.length) for (let i = j.pend.length - 1; i >= 0; i--) { const o = j.pend[i]; if (o.c.line < 0 || (o.c.wj !== j && o.c.wj2 !== j) || t - o.since > 180) j.pend.splice(i, 1); }
        for (let x = 0; x < j.active.length; x++) for (let y = x + 1; y < j.active.length; y++) {
          const p = j.active[x], q = j.active[y];
          const pair = `${j.id}:${carId(p.c)}:${p.k}:${p.m}:${carId(q.c)}:${q.k}:${q.m}`; // (a pair once: a car asks again every frame while it waits, or crosses two close junctions together)
          if (conflict(j, p.k, p.m, q.k, q.m) && !seenPairs.has(pair) && !past(j, p, q.k, q.m) && !past(j, q, p.k, p.m)) { seenPairs.add(pair); if (p.forced || q.forced) crossedOver++; else crossed++; if (crossLog.length < 20) { crossLog.push(`${p.forced || q.forced ? 'over the line: ' : ''}junction ${j.id}${j.sig ? ` phase ${j.ph} ${j.st} at ${j.t.toFixed(1)} s` : ''}: arm ${p.k} to ${p.m} in at ${p.t} and arm ${q.k} to ${q.m} in at ${q.t}${p.c === q.c ? ', the same car' : ''}, now ${t.toFixed(1)}${p.forced ? ` (the first over the line: ${p.c.overWhy})` : q.forced ? ` (the second over the line: ${q.c.overWhy})` : ''}`); } }
        }
        if (!j.sig) continue;
        // (a level crossing: its lights are the railway's state, not a cycle: amber for its alarm's first seconds, red while it is shut)
        if (j.rail) { const s = j.rail.state(), ph = s === 'closed' ? 1 : 0, st = s === 'warning' ? 'y' : 'g'; if (ph !== j.ph || st !== j.st) { j.ph = ph; j.st = st; j.t = 0; } else j.t += dt; continue; }
        if (j.lead) { follow(j, dt); continue; }
        if (j.co) { coordinate(j, dt); continue; }
        j.t += dt;
        // the phase after this one: the main road's (0), its arrow (2) when someone waits to turn
        // across, the cross road's (1); a call from another phase ends this one's green
        const D = j.seen >= frame - 2 ? j.demand : NONE, W = p => !!D[p] || waitedFor(j, p), arrowCall = j.arrow && W(2);
        const call = j.scramble ? 1 : j.mid != null ? (j.ph === 0 ? W(1) : 1) : j.ph === 0 ? W(1) || arrowCall : j.ph === 1 ? W(0) || arrowCall : 1; // (a crossing's walk, once called, always ends)
        j.call = !!call;
        const wasWalk = j.walkNow;
        // since when each of the traffic's phases (0, 1) has been waited for at its red: since the first
        // car came up to it (or someone pressed for the walk it gives), or since it turned red with
        // them still there; not while it shows green or amber
        const ask = j.ask || (j.ask = [null, null]);
        for (let p = 0; p < 2; p++) if (!waitedFor(j, p) || (j.ph === p && j.st !== 'r')) ask[p] = null; else if (ask[p] == null) ask[p] = clock;
        // the green must end by then for the longest waiting to have theirs within RED, through the change
        let cap = Infinity;
        if (j.st === 'g' && j.ph < 2 && !j.scramble && !(j.mid != null && j.ph === 1)) { // (a scramble's turns are short and fixed: its walk, not they, is what it is waited through)
          const q = 1 - j.ph;
          if (ask[q] != null) cap = Math.max(MIN_G, j.t + ask[q] + (j.red || RED) * (j.load || 1) - j.amber - (j.allred || ALLRED) - clock);
        }
        const held = j.hold != null && j.hold >= frame - 2 && j.ph !== 2 && j.t < Math.min(j.green[j.ph], cap) + HOLD; // (a vehicle with priority coming: held green for it)
        // gap-out (as SCATS and vehicle-actuated signals do): someone waits on another phase and no
        // car is coming on this one, so its green ends after GAP_MIN, the walk over first (FLASH)
        // (not at a scramble: its walk always calls, and a car is seen coming only on the last piece of its arm. Where
        // that piece is short, as at 109's fork between two junctions 30 m apart, the queue behind stands on the pieces
        // before it, unseen: each turn gapped out after 4 or 5 s with one car through, one turn in 80 s, and the queue
        // stood 150 s and more, issue 167. A scramble's turns are fixed, as its cap above says)
        if (j.st === 'g' && j.cut == null && call && !W(j.ph) && !j.scramble && j.ph !== 2 && j.ph !== 3 && !(j.mid != null && j.ph === 1) && j.t >= GAP_MIN - FLASH) j.cut = Math.max(j.t, GAP_MIN - FLASH) + FLASH;
        // capacity-aware max-pressure (Varaiya 2013; Gregoire et al. 2014), on top: a phase's pressure is the cars
        // queued at its arms' lines (a.qn, counted by the traffic, actors.js), an arm whose head car waits for
        // room beyond counting none (serving it moves nobody). A green whose queues are all blocked so ends
        // after MP_MIN when another phase has cars waiting; one whose queues still far outweigh the next
        // phase's runs on, up to MP_MAX times its green but never past `cap`, so no red is waited over RED.
        // Only the queues at hand: nothing to forecast
        // a scramble's turn (issue 175): as long as its share of the cycle (timing) while its queues are there, and
        // ended SCR_GAP after the last of them has gone and nobody is within 6 s of its lines, SCR_GMIN at least: an
        // actuated signal's minimum, extension and maximum (SUMO's actuated lights, A/B Street's variable stages). An
        // arm whose head waits for room beyond counts for nothing: its green moves nobody. With you on foot at its
        // kerb its turn is SCR_URGED at most
        let gLen = j.green[j.ph] * (j.ph < 2 && !j.scramble && j.mid == null ? j.load || 1 : 1);
        const stageQ = ph => { let n = j.coQ ? j.coQ[ph] : 0; for (const a of j.arms) if (a.in && a.phase === ph) n += (a.qn || 0) + (a.qnX || 0); return n; };
        if (j.scramble && j.st === 'g' && j.ph === 3 && j.t < dt * 1.5) j.g0At = null;
        if (j.scramble && j.st === 'g' && j.ph < 2) {
          // (the traffic's time split between its two turns by the queues that wait as each begins, the longest of each
          // turn's arms, as a signal's split follows its critical flows: 109's fork gave Dogenzaka's downhill arm, a turn
          // of its own, 12 s of 29 whatever stood on it, and a queue of six took two cycles. The two together stay
          // within the cycle: the second has what the first left)
          if (j.t < dt * 1.5) {
            const crit = ph => { let m = 0; for (const a of j.arms) if (a.in && a.phase === ph) m = Math.max(m, (a.qn || 0) + (a.qnX || 0)); return m; };
            const c0 = crit(0), c1 = crit(1), veh = j.green[0] + j.green[1];
            j.gNow = c0 + c1 > 0 ? Math.max(SCR_GMIN + 3, Math.min(veh - SCR_GMIN - 3, veh * crit(j.ph) / (c0 + c1))) : j.green[j.ph];
            if (j.coQ) j.gNow = Math.min(j.gNow, j.green[j.ph]); // (with another on its cycle, no turn past its own share: the other's wait is this one's whole red)
            if (j.ph === 0) j.g0At = clock; else if (j.g0At != null) j.gNow = Math.max(SCR_GMIN, Math.min(j.gNow, veh - (clock - j.g0At - (j.amber || AMBER) - SCR_CLEAR)));
          }
          gLen = j.gNow || gLen;
          if (j.urged != null && j.urged >= frame - 2) gLen = Math.min(gLen, j.coQ && j.ph === j.coPs ? SCR_URGED + 8 : SCR_URGED); // (the turn another scramble's traffic shares, a little longer)
          let q = j.coQ ? j.coQ[j.ph] : 0; for (const a of j.arms) if (a.in && a.phase === j.ph && !a.full) q += (a.qn || 0) + (a.qnX || 0);
          if (!q && j.seen >= frame - 2) for (const o of j.near) if (j.arms[o.k].phase === j.ph && o.eta < 6 && (o.c.v || 0) > 1) { q = 1; break; }
          j.gapT = q > 0 || j.t < dt * 1.5 ? 0 : (j.gapT || 0) + dt;
          if (j.cut == null && j.t >= SCR_GMIN && j.gapT >= SCR_GAP) j.cut = j.t;
        }
        if (j.st === 'g' && j.ph < 2 && !(j.mid != null)) {
          const pr = ph => { let n = 0; for (const a of j.arms) if (a.in && a.phase === ph && !a.full) n += a.qn || 0; return n; };
          const other = j.ph === 0 ? 1 : 0, mine = pr(j.ph), next = pr(other);
          let blocked = false;
          for (const a of j.arms) if (a.in && a.phase === j.ph && (a.qn || 0) > 0) { blocked = !!a.full; if (!blocked) break; }
          // (not a scramble's turn while the scramble on its cycle has cars for it, nor in its first 14 s: the road between
          // the two stands full as the turn begins and empties as both go green, and the Scramble's east arm, its head
          // waiting those seconds for room, had its green cut at 8 s with 109's queues still to pass, issue 175)
          if (j.cut == null && blocked && mine === 0 && next > 0 && j.t >= (j.scramble ? MP_MIN + 6 : MP_MIN) && !(j.coQ && j.coQ[j.ph] > 0)) { j.cut = j.t; j.mpCut = (j.mpCut || 0) + 1; }
          const was = j.mpOn;
          j.mpOn = !j.scramble && j.cut == null && mine >= 3 && mine > 2 * next + 1 && j.t < Math.min(gLen * MP_MAX, cap - FLASH); // (a scramble's turn is its share already)
          if (was && !j.mpOn && j.cut == null && j.t > gLen - FLASH) { j.cut = j.t + FLASH; j.mpExt = true; } // (run on past its green: it ends after the walkers' flash, never at once)
        } else j.mpOn = false;
        const end = j.gEnd = Math.min(j.cut != null ? (j.mpExt ? j.cut : Math.min(gLen, j.cut)) : j.mpOn ? Infinity : gLen, cap);
        if (j.st === 'g' && !held) {
          if (j.ph === 2 ? j.t >= j.green[2] || (j.t >= 3 && !W(2)) || (W(1) && j.t >= 2) : j.t >= end && (call || (j.t >= j.green[j.ph] + CALL && j.mid == null))) { // (a crossing's traffic keeps its green till someone calls)
            if (j.ph < 2 && !j.scramble && j.mid == null) adapt(j, j.ph, stageQ);
            j.st = 'y'; j.t = 0; dirty.add(j);
            // (the arrow only while nobody waits on the cross road, and after it the cross road's turn only
            // if someone waits for it, else back to the main road's: RED holds for both)
            // (a scramble's turn with nobody waiting on it is passed over, as an actuated signal skips a stage: the walk
            // sooner, or after the walk the turn that has a queue)
            // (never the same turn twice running: a queue the signals do not see, round a bend or behind a junction
            // without lights, has its turn at least every other cycle)
            const need = ph => W(ph) || stageQ(ph) > 0 || j.missed === ph;
            const skip = ph => { if (need(ph)) { if (j.missed === ph) j.missed = null; return false; } j.missed = ph; return true; };
            j.nxt = j.scramble ? (j.ph === 0 ? (skip(1) ? 3 : 1) : j.ph === 1 ? 3 : need(1) && skip(0) ? 1 : 0) : j.ph === 0 ? (arrowCall && !W(1) ? 2 : 1) : j.ph === 2 ? (W(1) ? 1 : 0) : 0;
          }
        } else if (j.st === 'y' && j.t >= (j.mid != null && j.ph === 1 ? MID_CLEAR : j.amber)) { j.st = 'r'; j.t = 0; dirty.add(j); } // (a crossing's walk ends in its flashing, not a car's amber)
        // (the walk's all-red is held 10 s at most for the last of its crowd, not 25: one walker lingering on the road
        // kept every arm of Shinjuku's 1105 red a further 6 to 10 s a cycle, and the cars stop for anyone in their way)
        else if (j.st === 'r' && j.t >= (j.scramble && j.ph < 2 && j.nxt < 2 ? SCR_CLEAR : j.allred || ALLRED) && !(j.ph === 3 && j.busy > 0 && j.t < j.allred + 10) && !(j.nxt === 3 && j.active.length && j.t < j.allred + 20)) { j.ph = j.nxt; j.st = 'g'; j.t = 0; j.cut = null; j.mpExt = j.mpOn = false; if (j.skip === j.ph) j.skip = null; dirty.add(j); } // (a scramble's all-red held a few seconds more for the last of its crowd out on its road, j.busy (actors.js), or of the cars in its box: up to 20 s for those, as long as the Scramble's longest way across, 64 m round from the station's front, takes a car let in on the last of its green; at 12 the walk came on with it in the middle, issue 175)
        j.walkNow = j.scramble ? j.ph === 3 && j.t < j.green[3] - 6 : !(j.call && j.t > end - FLASH);
        if (j.walkNow !== wasWalk) dirty.add(j); // (the walk signals: the walk is over)
      }
      if (heads) heads.update(dirty);
      dirty.clear();
    }
    // where the crowd's footways (fnet: actors.network) cross the arms' roads at the junctions with
    // signals, from the junction's node out to just past the stop line: per footway line, [{ s
    // (along it), a (the arm), kerb (from there back to the kerb, along the footway) }]
    // (road(x, y): is that in a carriageway? A scramble's crosswalk counts as one kerb to kerb only
    // where both its ends are on a pavement; a footway with none such crosses its arms as anywhere else,
    // on the scramble's walk)
    function crossings(fnet, road = null) {
      const out = new Map(), F = fnet.L, R2 = [];
      let n = 0;
      for (const j of J) {
        if (!j.sig) continue;
        let skip = null;
        if (j.scramble) { n += scrambleCrossings(j, fnet, out, road); skip = new Set([...out.keys()].filter(fi => out.get(fi).some(x => x.scramble === j))); }
        for (const a of j.arms) {
          const l = L[a.line], d1 = Math.min(l.len, a.back + 2.5);
          R2.length = 0;
          // (a crossing between junctions on a one-way road has one arm, toward the traffic coming: its stripes
          // reach a little past the crossing's own point too, which the other arm would cover on a two-way road)
          const d0 = a.mid != null && j.arms.length === 1 ? -Math.min(6, d1) : 0;
          for (let d = d0; d <= d1 + 1e-6; d += 1) { net.at(a.line, Math.max(0, Math.min(l.len, alongArm(l, a, d))), tmp); R2.push(tmp.x, tmp.y); }
          const half = wOf(L[a.line]) / 2;
          for (const fi of new Set(fnet.near(a.x, a.y, 0, d1 + 12))) {
            if (skip && skip.has(fi)) continue;
            const f = F[fi], m = f.pts.length / 3;
            for (let k = 1; k < m; k++) {
              const ax = f.pts[3 * k - 3], ay = f.pts[3 * k - 2], ex = f.pts[3 * k] - ax, ey = f.pts[3 * k + 1] - ay, fl = Math.hypot(ex, ey);
              if (fl < 1e-3) continue;
              for (let r = 2; r < R2.length; r += 2) {
                const bx = R2[r - 2], by = R2[r - 1], gx = R2[r] - bx, gy = R2[r + 1] - by, den = ex * gy - ey * gx;
                if (Math.abs(den) < 1e-6) continue;
                const u = ((bx - ax) * gy - (by - ay) * gx) / den, v = ((bx - ax) * ey - (by - ay) * ex) / den;
                if (u < 0 || u > 1 || v < 0 || v > 1) continue;
                const sin = Math.abs(den) / (fl * Math.hypot(gx, gy));
                if (sin < 0.5) continue; // along the road, not across it
                if (!out.has(fi)) out.set(fi, []);
                out.get(fi).push({ s: f.cum[k - 1] + u * fl, a, kerb: Math.min(10, (half + 0.2) / sin), at: j.scramble ? j : null });
                n++;
              }
            }
          }
        }
      }
      out.count = n;
      return out;
    }
    // a scramble's crossings: the stretches of the crowd's footways that run along its crosswalks
    // (j.walks), each one crossing from kerb to kerb, the diagonals too; its walkers wait at either end
    function scrambleCrossings(j, fnet, out, road) {
      const F = fnet.L, a = j.arms.find(q => q.in) || j.arms[0], W = j.walks || [];
      let n = 0;
      j.spans = [];
      const on = (x, y, hx, hy) => W.some(g => {
        const ex = g[2] - g[0], ey = g[3] - g[1], L2 = ex * ex + ey * ey;
        if (L2 < 1) return false;
        if (Math.abs(hx * ex + hy * ey) < 0.8 * Math.sqrt(L2)) return false; // (along it, not across its end)
        const t = ((x - g[0]) * ex + (y - g[1]) * ey) / L2;
        return t > -0.02 && t < 1.02 && Math.abs((x - g[0]) * ey - (y - g[1]) * ex) / Math.sqrt(L2) < SCR_W;
      });
      for (const fi of new Set(fnet.near(j.x, j.y, 0, j.reach + 12))) {
        const f = F[fi], spans = [];
        let s0 = -1, last = -1;
        for (let s = 0; s <= f.len + 1e-6; s += 0.5) {
          fnet.at(fi, s, tmp);
          if (Math.hypot(tmp.x - j.x, tmp.y - j.y) > j.reach || !on(tmp.x, tmp.y, tmp.hx, tmp.hy)) continue;
          if (s0 < 0 || s - last > 1.5) { if (s0 >= 0) spans.push([s0, last]); s0 = s; }
          last = s;
        }
        if (s0 >= 0) spans.push([s0, last]);
        for (const [p, q] of spans) {
          if (q - p < 3) continue;
          // (and the crosswalk kerb to kerb, for the scramble's own crowd: once, however many footways run along it)
          const A = fnet.at(fi, p, {}), B = fnet.at(fi, q, {}), ux = (B.x - A.x) / (q - p), uy = (B.y - A.y) / (q - p);
          const wet = (x, y, k) => road(x + ux * 3 * k, y + uy * 3 * k) && road(x + ux * 5 * k, y + uy * 5 * k); // (still in a road a few metres on)
          if (road && (wet(A.x, A.y, -1) || wet(B.x, B.y, 1))) continue; // (landing in a road: not a crosswalk kerb to kerb)
          if (!j.spans.some(w => Math.min(Math.hypot(w[0] - A.x, w[1] - A.y) + Math.hypot(w[3] - B.x, w[4] - B.y), Math.hypot(w[0] - B.x, w[1] - B.y) + Math.hypot(w[3] - A.x, w[4] - A.y)) < 5)) j.spans.push([A.x, A.y, A.z, B.x, B.y, B.z]);
          if (!out.has(fi)) out.set(fi, []);
          out.get(fi).push({ s: (p + q) / 2, a, kerb: (q - p) / 2 + 0.3, scramble: j, at: j });
          out.get(fi).scramble = true; // (a footway the crowd spreads out on: actors.js)
          n++;
        }
      }
      return n;
    }
    // the arm a car on `line` heading for its end `end` comes up to, or null (not a junction, or inside one)
    const armAt = (line, end) => { const a = armOf.get(line * 2 + end); if (!a || !a.in) return null; if (!a.j.ready) prepare(a.j); return a; };
    // ------------------------------------------------ the signal heads
    let heads = null;
    // is (x, y) where the traffic drives at a junction: within a vehicle's half-width (a bus's, which swings widest) and a
    // pole's radius of any lane's way across j or a junction near it, from behind its stop
    // line to the line beyond (wayOf)? The poles were set clear of the carriageways as drawn (their kerbs, wOf), but the
    // traffic drives its lanes and its ways across, which cut a corner and put a second lane 4.7 m off the road's line:
    // a pole inside them is one a car comes to a stand at in the middle of the box, holding every way it crosses through
    // their greens (junction 1995's walk-signal post on the turn into its one-way arm; 1972's and 938's poles), and the
    // queues behind stand 150 s. The ways are worked out here for the junctions near a pole (prepare), not when a car
    // first comes, so that the poles and the traffic read the same stop lines
    // (and a bus's nose, NOSE m on from its middle along the way it points there: its half length, 6 m, and the step it
    // brakes ahead by. Its middle keeps to the way and its nose swings out past it: at 1974 the bus turning onto Meiji-dori
    // stopped each time for a pole 3 m clear of its way, its nose 1.5 m from it, L67)
    const DRIVEN_HW = 1.3, DRIVEN_RUN = 20, NOSE = 7.6;
    function noseBy(W, x, y, R) {
      for (let i = 0; i + 3 < W.length; i += 2) { // (each length of the way, from both its ends: where it bends, the nose is between the two)
        const tx = W[i + 2] - W[i], ty = W[i + 3] - W[i + 1], n = Math.hypot(tx, ty) || 1;
        for (const k of [i, i + 2]) {
          const dx = x - W[k], dy = y - W[k + 1], a = (dx * tx + dy * ty) / n;
          if (a > 0 && a < NOSE && Math.abs(dx * ty - dy * tx) / n < R) return true;
        }
      }
      return false;
    }
    function driven(j, x, y, r) {
      const R = DRIVEN_HW + r + 0.15, R2 = R * R;
      for (const k of J) {
        if (k.rail || k.mid != null || Math.abs(k.x - x) > 60 || Math.abs(k.y - y) > 60) continue; // (any junction's: a pole of one stood in the box of another beside it, 791's)
        prepare(k);
        for (const a of k.arms) if (a.in) for (const e of a.exits || []) for (const W of e.ways || []) {
          for (let i = 0; i < W.length; i += 2) { const dx = W[i] - x, dy = W[i + 1] - y; if (dx * dx + dy * dy < R2) return true; }
          if (L[a.line].bus && L[e.m.line].bus && noseBy(W, x, y, R)) return true;
        }
        // (and the first DRIVEN_RUN m of every piece into and out of it, as wide as its lanes lie, or a lane of a two-way
        // street, from which a car turning in eases across to its own over these metres: on a one-way street 3.5 m wide
        // (791's arm 3) a car come off the cross street drove a metre off its middle, its body over the kerb, and stood at
        // the walk post there, past the end of its way)
        for (const a of k.arms) {
          const l = L[a.line];
          let band = lane;
          // (on a one-way street whose lanes are set off its line, a car turning in from a two-way street comes in a lane's
          // width out on the other side of that shift and eases across: junction 1995's arm 1, a one-lane one-way street 4.1 m
          // wide with its lane 1.7 m off the line, had a signal pole 3.42 m off it, outside a band of 3.22 m, and the cars
          // turning in from the side street stood at it, as the Scramble's queues now let more of them through, issue 276's notes)
          for (let ln = 0; ln < lanesOf(l); ln++) band = Math.max(band, Math.abs(lane + shiftOf(l, ln)));
          band += R;
          // (a one-way arm that a two-way arm of this junction turns into: the car comes out of the box at the place it had
          // in the two-way street's lane, a lane's width out on the far side of the one-way's shifted lane, and eases across
          // after; so out to there over the metres it leaves the box by. Junction 1995's arm 1, one lane 4.1 m wide set 1.7 m
          // off its line, had a signal pole 3.42 m off it, and the cars turning in from the side street stood at it, as the
          // signals now give that street its turns, issue 276's notes)
          const turnIn = l.ow && !a.in && k.arms.some(b => b.in && !L[b.line].ow), wide = turnIn ? lane + Math.abs(shiftOf(l, 0)) + R : 0;
          for (let d = 0; d <= DRIVEN_RUN && d <= l.len; d += 1) {
            net.at(a.line, Math.max(0, Math.min(l.len, alongArm(l, a, d))), tmp);
            const dx = x - tmp.x, dy = y - tmp.y, along = dx * tmp.hx + dy * tmp.hy;
            if (Math.abs(along) < 0.6 && Math.abs(dx * tmp.hy - dy * tmp.hx) < (d <= a.back + 3 ? Math.max(band, wide) : band)) return true;
          }
        }
      }
      return false;
    }
    function build(world, { style = {}, ground = null, eye = null, clear = null } = {}) {
      // (a follower's side roads with a turn into their scramble and one away: an arrow lantern for the turn away, which
      // goes in the walk while the turn into it is held, light. The arrow points that turn's way)
      for (const j of J) if (j.sig && j.lead && (prepare(j), true)) for (const a of j.arms) if (a.in && a.phase !== j.leadPh && intoLead(a)) {
        const away = exits(a).find(e => e.m !== j.leadIn);
        a.arrowK = away ? (Math.abs(away.turn) < 0.45 ? 1 : away.turn > 0 ? 2 : 0) : null;
      }
      heads = signalHeads(world, J, net, { style, side, lane, ground, light, arrow, walk, foot, clear, driven });
      if (heads && eye) heads.watch(eye);
      return heads;
    }
    function stats() {
      const sj = J.filter(j => j.sig && j.mid == null);
      return { overLine, crossedOver, crossLog, junctions: J.length, signals: sj.length, arrows: sj.filter(j => j.arrow).length, bans: nBans, timedBans: nBansT, timedShut: L.filter(l => l.tb).length, bannedExits: J.reduce((n, j) => n + j.arms.reduce((m, a) => m + (a.bans || 0), 0), 0), mapped: J.filter(j => j.sig && j.mapped).length, heads: heads ? heads.count : 0, midSignals: nMid, zebras: nZebra, scrambles: nScramble,
        stops: J.reduce((n, j) => n + j.arms.filter(a => a.sign === 'stop').length, 0), giveWays: J.reduce((n, j) => n + j.arms.filter(a => a.sign === 'give_way').length, 0) };
    }
    // the crossings between junctions on a piece, along it (or null)
    const midsOn = line => mids.get(line) || null;
    net.midsOn = midsOn; // (the rides' router notes the crossings along a route: cars.js)
    // the longest red the traffic on road piece `line` can be shown at either end of it: a scramble's cycle less its
    // own turn's least, or that of the scramble a junction is run from; 0 elsewhere (a game's lights: RED)
    function longRed(line) {
      let s = 0;
      for (let end = 0; end < 2; end++) { const a = armOf.get(line * 2 + end), j = a && a.in ? a.j.lead || a.j : null; if (j && j.scramble && j.cycle) s = Math.max(s, j.cycle - SCR_GMIN); else if (j && j.sig && !j.rail) s = Math.max(s, (j.red || RED) * (j.load || 1) + (j.amber || AMBER) + (j.allred || ALLRED)); }
      return s;
    }
    return { setEarly: v => { earlyOn = !!v; }, J, berthFree, holdBerth, longRed, inScramble, scrambles: J.filter(j => j.scramble), midsOn, armAt, exits, choose, setTrips: t => { trips = t; }, trips: () => trips, addRail, dropRail, rails, laneRun, setClock, shutNow, closedNow, light, arrow, walk, walkLeft, call, want, urgeWalk, armBy: (line, end) => armOf.get(line * 2 + end) || null, walkIn, RED, crossings, lanesOf, shiftOf, wayOff, wayLen, centred: line => centred(L[line]), mv, approach, priority, toGreen, request, enter, after, reach, wait, unwait, release, forget, update, build, stats, conflict, conflicts, inner, get heads() { return heads; } };
  }

  // ------------------------------------------------------------ signal heads
  // the style of a country's signals: lanterns vertical or horizontal (Japan), on poles at the kerb
  // or on arms over the road, their colours. A city may set its own (game.signals in city.json).
  const STYLES = {
    default: { layout: 'vertical', pole: '#5d6266', housing: '#1b1d1f', board: '#141516', border: '#d9d6cc', mast: 4, far: true },
    Australia: { layout: 'vertical', pole: '#8e9398', housing: '#17191b', board: '#121314', border: '#e2dfd4', mast: 4, far: true },
    Japan: { layout: 'horizontal', pole: '#a3a7a8', housing: '#9ea2a3', board: null, border: null, mast: 1, far: true },
    France: { layout: 'vertical', pole: '#3b4145', housing: '#24292c', board: null, border: null, mast: 99, far: true },
    Netherlands: { layout: 'vertical', pole: '#2a2d30', housing: '#16181a', board: '#16181a', border: '#e8e6e0', mast: 99, far: true },
    China: { layout: 'vertical', pole: '#6f7478', housing: '#1a1c1e', board: '#141516', border: null, mast: 4, far: true },
  };
  const LIT = { r: [3.4, 0.16, 0.05], y: [3.1, 1.25, 0.04], g: [0.1, 2.3, 1.05] }; // linear, bright enough to bloom
  const DARK = { r: [0.07, 0.012, 0.01], y: [0.07, 0.045, 0.01], g: [0.01, 0.06, 0.045] };
  const WALK = { r: [3.0, 0.22, 0.08], g: [0.4, 3.0, 2.0], off: [0.035, 0.03, 0.028] }; // the walk signals' figures, lit and dark
  // clear(x, y, z, r): the nearest spot to (x, y) where a pole of radius r stands clear of every
  // carriageway ([x, y]), or null: a pole put at one road's kerb can stand in another's lanes
  // where several roads meet at odd angles (Shibuya's scramble), and the traffic would drive
  // through it; it steps back behind the kerb, its mast lengthened to reach the same lane
  function signalHeads(world, J, net, { style = {}, side = 1, lane = 1.7, ground = null, light, arrow = () => '', walk = () => true, foot = null, clear = null, driven = () => false }) {
    const S = Object.assign({}, STYLES.default, STYLES[style.country] || {}, style), horiz = S.layout === 'horizontal';
    // (and out of the traffic's ways: junctions.js driven. A spot clear of the kerbs but in a way is moved off; none found, no pole)
    let inWays = 0;
    const place = (x, y, z, r, j = null) => { const q = clear ? clear(x, y, z, r) : [x, y]; if (q && j && driven(j, q[0], q[1], r)) { inWays++; return null; } return q; };
    const list = []; // poles: { a (the arm it faces), x, y, z, h (the way its lanterns face: towards the arm's traffic), mast (its arm's length), side (+1 on the keep side) }
    const tmp = {};
    // (on a scramble's crosswalk: its stripes, up to 8 m wide, or just past their ends; a pole there stood out on the stripes)
    const onWalk = (j, x, y) => j.scramble && (j.walks || []).some(w => {
      const len = Math.hypot(w[2] - w[0], w[3] - w[1]);
      if (len < 1) return false;
      const ux = (w[2] - w[0]) / len, uy = (w[3] - w[1]) / len, t = (x - w[0]) * ux + (y - w[1]) * uy;
      return t > -2.5 && t < len + 2.5 && Math.abs((x - w[0]) * uy - (y - w[1]) * ux) < SCR_W_POST - 0.3;
    });
    // (the nearest line within 10 m, by nearD's cells kept by 4 m (actors.js): within 12 m, which its cells take, and then
    // nearer than 10. The same line and distance as nearest(x, y, 10), which signalHeads asked thousands of times, a list and
    // a Set a call: 0.6 s of a phone's way to its title)
    const qL = {}, inLanes = (x, y) => { const q = net.nearD ? net.nearD(x, y, 12, qL) : net.nearest(x, y, 10); return !!q && q.d < 10 && q.d < wOf(net.L[q.line]) / 2 + 0.3; };
    for (const j of J) {
      if (!j.sig) continue;
      for (const a of j.arms) {
        if (!a.in) continue;
        const l = net.L[a.line];
        // (at a scramble, set back along the arm until clear of its crosswalks; none if it never is)
        // (and clear of every road's drawn width, not just its own: beside a dual carriageway's other half, or a wider
        // street meeting it, a pole at its own kerb stood out in their lanes; out a little further, else none)
        let d = a.back + 0.8, s = alongArm(l, a, d), clearOf = false, wider = 0;
        for (let k = 0; k <= 10 && !clearOf; k++) {
          d = a.back + 0.8 + k; s = alongArm(l, a, d);
          net.at(a.line, Math.max(0, Math.min(l.len, s)), tmp);
          const dir = a.end ? 1 : -1;
          for (const w of [0, 1, 2, 3]) {
            const kb = wOf(net.L[a.line]) / 2 + 0.7 + w, x = tmp.x - tmp.hy * dir * kb * side, y = tmp.y + tmp.hx * dir * kb * side;
            if (!onWalk(j, x, y) && !inLanes(x, y) && !driven(j, x, y, 0.09)) { clearOf = true; wider = w; break; }
          }
        }
        if (!clearOf) continue;
        const dir = a.end ? 1 : -1, hx = tmp.hx * dir, hy = tmp.hy * dir; // the way the arm's traffic drives
        const kerb = wOf(net.L[a.line]) / 2 + 0.7 + wider;
        const gz = (x, y) => { const g = ground ? ground(x, y, tmp) : null; return g != null ? g : tmp.z; };
        // the near-side pole at the stop line, the lantern facing the driver (who comes along h)
        const h = Math.atan2(-hx, -hy), rank = a.rank;
        const px = tmp.x - hy * kerb * side, py = tmp.y + hx * kerb * side;
        const mast = rank >= S.mast ? Math.max(0, kerb - lane - (horiz ? 0 : 0.2)) : 0; // out over the lane
        const near = place(px, py, gz(px, py), 0.09, j);
        if (near && !onWalk(j, near[0], near[1])) list.push({ a, x: near[0], y: near[1], z: gz(near[0], near[1]), h, mast: mast ? mast + Math.hypot(near[0] - px, near[1] - py) : 0, side });
        // the far one, across the junction on the other side, for the same arm
        if (S.far && a.j.arms.length >= 3) {
          // (across a scramble's wide box: to the arm opposite, its stop line set back behind its crosswalk)
          const opp = a.j.scramble ? a.j.arms.filter(b => b !== a).reduce((m, b) => (Math.abs(angle(b.out, a.out)) > Math.abs(angle(m.out, a.out)) ? b : m)) : null;
          const far = opp ? a.back + opp.back : a.back + Math.max(...a.j.arms.filter(b => b !== a).map(b => b.back)) + Math.min(14, 2 * Math.hypot(a.x - a.j.x, a.y - a.j.y) + 2);
          const fx = tmp.x + hx * far + hy * kerb * side, fy = tmp.y + hy * far - hx * kerb * side;
          if (net.nearest(fx, fy, 2.2) || inLanes(fx, fy) || onWalk(a.j, fx, fy)) continue; // that would stand in a road, or on a scramble's stripes
          const far2 = place(fx, fy, gz(fx, fy), 0.09, a.j);
          if (far2 && !onWalk(a.j, far2[0], far2[1])) list.push({ a, x: far2[0], y: far2[1], z: gz(far2[0], far2[1]), h, mast: 0, side: -side });
        }
      }
    }
    const n = list.length;
    if (!n) return null;
    const mat = hex => new THREE.MeshStandardMaterial({ color: lin(hex), roughness: 0.55, metalness: 0.35 });
    const geo = {};
    // a lantern: the housing, the board behind it, a visor over each lamp; faces +z, centred on its middle lamp
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const merge = parts => { // the parts as one geometry (positions and normals)
      let n2 = 0;
      const gs = parts.map(g => g.index ? g.toNonIndexed() : g);
      for (const g of gs) n2 += g.attributes.position.count;
      const P = new Float32Array(n2 * 3), N = new Float32Array(n2 * 3);
      let o = 0;
      for (const g of gs) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setAttribute('normal', new THREE.BufferAttribute(N, 3));
    };
    const step = 0.3, lamps = [-1, 0, 1]; // the lamps' places along the lantern
    const at = i => (horiz ? [lamps[i] * step, 0] : [0, -lamps[i] * step]); // red first: on top, or on the right of a horizontal one (Japan: green, amber, red from the left)
    const visor = i => { const [x, y] = at(i); return new THREE.CylinderGeometry(0.125, 0.125, 0.2, 10, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, y + 0.005, 0.2); };
    geo.housing = merge([horiz ? box(1.02, 0.36, 0.22, 0, 0, 0) : box(0.36, 1.0, 0.22, 0, 0, 0), visor(0), visor(1), visor(2)]);
    if (S.board) geo.board = horiz ? box(1.3, 0.62, 0.02, 0, 0, -0.12) : box(0.6, 1.28, 0.02, 0, 0, -0.12);
    if (S.border) { // a thin bright rim on the board's face, as on the lanterns' target boards (black from behind)
      const [bw, bh] = horiz ? [1.3, 0.62] : [0.6, 1.28], t = 0.045, z = -0.105;
      geo.border = merge([box(bw, t, 0.012, 0, bh / 2 - t / 2, z), box(bw, t, 0.012, 0, -bh / 2 + t / 2, z), box(t, bh, 0.012, bw / 2 - t / 2, 0, z), box(t, bh, 0.012, -bw / 2 + t / 2, 0, z)]);
    }
    geo.lens = new THREE.CircleGeometry(0.105, 18).translate(0, 0, 0.115);
    const pole = new THREE.CylinderGeometry(0.07, 0.085, 1, 8).translate(0, 0.5, 0); // scaled to its height
    const armG = new THREE.CylinderGeometry(0.055, 0.065, 1, 6).rotateZ(Math.PI / 2).translate(0.5, 0, 0); // along +x, scaled to its length
    const meshes = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
    const inst = (g, m, count) => { const M = new THREE.InstancedMesh(g, m, count); M.castShadow = true; M.receiveShadow = true; M.matrixAutoUpdate = false; meshes.push(M); world.add(M); return M; };
    // lanterns: one bracketed to every pole at head height and a little (out: m) towards the road, and
    // one hung over the lane from a mast; Japan's are all over the road, but on a pole without an arm
    const lanterns = [];
    for (const o of list) {
      if (!horiz || !o.mast) lanterns.push({ o, out: 0.32, up: horiz ? 3.0 : 2.75 });
      if (o.mast) lanterns.push({ o, out: o.mast, up: horiz ? 5.72 : 5.3 });
    }
    // arrow lanterns: beside the lantern over the lane (towards the middle of the road), or the
    // pole's own; Japan's under the lantern
    const arrows = [];
    for (const o of list) {
      if (o.side !== side || (!(o.a.j.arrow && o.a.phase === 0) && o.a.arrowK == null)) continue;
      arrows.push(horiz ? { o, out: o.mast || 0.32, up: (o.mast ? 5.72 : 3.0) - 0.45 } : { o, out: (o.mast || 0.32) + (geo.board ? 0.66 : 0.5), up: o.mast ? 5.3 : 2.75 });
    }
    // walk signals: a slim post on each kerb of every arm's crossing, the lantern facing across
    const POST_AT = []; for (const dd of [0, 1.2, 2.4]) for (const w of [0, 0.8, 1.6, 2.4, 3.2, 4.0]) POST_AT.push([w, dd]); // (m: out from the kerb, and along the road from the crosswalk's edge)
    const peds = [], dropped = []; // (dropped: walk posts with no place clear of the carriageways near their kerb)
    for (const j of J) {
      if (!j.sig) continue;
      if (j.scramble && j.walks && j.walks.length) { // (a scramble's: at both ends of each crosswalk, behind the kerb on the pavement, facing across)
        const a = j.arms.find(q => q.in) || j.arms[0];
        const W2 = j.walks.filter(w => Math.hypot(w[2] - w[0], w[3] - w[1]) >= 4);
        // (clear of every crosswalk's stripes and of the crowd massed behind each of its kerbs, about 5 m
        // deep and its stripes' width: a post there stood on the stripes' edge and split the crowd)
        const clear2 = (px, py) => W2.every(w => {
          const len = Math.hypot(w[2] - w[0], w[3] - w[1]), ux = (w[2] - w[0]) / len, uy = (w[3] - w[1]) / len;
          const t = (px - w[0]) * ux + (py - w[1]) * uy, d = Math.abs((px - w[0]) * uy - (py - w[1]) * ux);
          return d > SCR_W_POST - 0.3 || t < -5.5 || t > len + 5.5;
        });
        const inRoad = (px, py, m = 1.5) => { const q = net.nearest(px, py, 10); return !!q && q.d < (wOf(net.L[q.line]) / 2) + m; };
        // (and on a pavement: by a footway the crowd walks, where it runs along the kerb, not out across the road)
        const paved = (px, py) => { if (!foot) return true; const f = foot.nearest(px, py, 3, j.z, 3); return !!f && !inRoad(f.x, f.y, 0.3); };
        for (const w of W2) {
          const len = Math.hypot(w[2] - w[0], w[3] - w[1]), ux = (w[2] - w[0]) / len, uy = (w[3] - w[1]) / len;
          for (const [ex, ey, k] of [[w[0], w[1], -1], [w[2], w[3], 1]]) {
            // (on the side away from the box, the outside of the corner, else the other)
            let best = null;
            for (const sd of [1, -1]) for (const back of [1.6, 2.6, 3.6]) {
              const px = ex + ux * k * back + uy * sd * SCR_W_POST, py = ey + uy * k * back - ux * sd * SCR_W_POST;
              if (inRoad(px, py) || !clear2(px, py) || !paved(px, py) || driven(j, px, py, 0.07)) continue;
              const far = Math.hypot(px - j.x, py - j.y);
              if (!best || far > best.far + 0.5) best = { px, py, far };
            }
            if (!best) continue; // (no room on that corner: the crosswalk's other posts are seen from it)
            const { px, py } = best;
            if (peds.some(o => Math.hypot(o.x - px, o.y - py) < 1)) continue; // (not two in one spot)
            const g = ground ? ground(px, py, { z: j.z, deck: 0 }) : null, z = g != null ? g : j.z, q = place(px, py, z, 0.07, j);
            if (q && clear2(q[0], q[1])) peds.push({ a, x: q[0], y: q[1], z, h: Math.atan2(-ux * k, -uy * k), scr: true });
          }
        }
        continue;
      }
      for (const a of (j.mid != null ? j.arms.slice(0, 1) : j.arms)) { // (a crossing between junctions: one post on each kerb)
        const l = net.L[a.line], d0 = Math.max(1.5, a.back - 1.6), kerb = wOf(l) / 2 + 0.55;
        for (const k of [1, -1]) {
          // (clear of every road's lanes, a wider one meeting it too: out a little further, then
          // along the road a little, still by its crosswalk, then round about for room clear of the carriageways (clear, roads.js kerbside), else none)
          const spot = (w, d) => { net.at(a.line, Math.max(0, Math.min(l.len, alongArm(l, a, d))), tmp); return [tmp.x - tmp.hy * (kerb + w) * k, tmp.y + tmp.hx * (kerb + w) * k]; };
          let w = null, px, py;
          for (const [w1, dd] of POST_AT) { [px, py] = spot(w1, d0 + dd); if (!net.nearest(px, py, 2.0) && !inLanes(px, py) && !driven(j, px, py, 0.07)) { w = w1; break; } }
          if (w == null) [px, py] = spot(0, d0);
          if (w == null && net.nearest(px, py, 2.0)) continue; // that would stand in a road
          const g = ground ? ground(px, py, tmp) : null, z = g != null ? g : tmp.z, q = place(px, py, z, 0.07, j);
          if (q) peds.push({ a, x: q[0], y: q[1], z, h: Math.atan2(tmp.hy * k, -tmp.hx * k) }); // (facing across, to the far kerb)
          else dropped.push({ a, x: px, y: py, z });
        }
      }
    }
    const poleM = inst(pole, mat(S.pole), list.length), arms = list.filter(o => o.mast), armM = arms.length ? inst(armG, mat(S.pole), arms.length) : null;
    const housM = inst(geo.housing, mat(S.housing), lanterns.length);
    const boardM = geo.board ? inst(geo.board, mat(S.board), lanterns.length) : null, borderM = geo.border ? inst(geo.border, new THREE.MeshStandardMaterial({ color: lin(S.border), roughness: 0.4 }), lanterns.length) : null;
    // (both sides, as the arrows' lights are: one program for the two, issue 60; a lens's back is inside its housing)
    const lensM = [0, 1, 2].map(() => { const M = inst(geo.lens, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true, side: THREE.DoubleSide }), lanterns.length); M.castShadow = false; return M; });
    let ai = 0;
    list.forEach((o, i) => {
      q.setFromAxisAngle(up, Math.PI - o.h);
      const top = (o.mast ? 6.0 : 3.25);
      m4.compose(W(o.x, o.y, o.z), q, sc.set(1, top, 1));
      poleM.setMatrixAt(i, m4);
      if (o.mast) { // the arm out over the road (towards its middle: the model's +x on the keep side)
        const qa = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, o.side > 0 ? 0 : Math.PI));
        m4.compose(W(o.x, o.y, o.z + 5.95), qa, sc.set(o.mast + 0.3, 1, 1));
        armM.setMatrixAt(ai++, m4);
      }
    });
    // the lamp lenses: [mesh, instance] per lantern, coloured by its arm's light
    const lamp = [];
    lanterns.forEach((L2, i) => {
      const o = L2.o;
      q.setFromAxisAngle(up, Math.PI - o.h);
      // towards the road from its pole: the left of the way it faces, on the keep side
      const out = L2.out * o.side, x = o.x - Math.cos(o.h) * out, y = o.y + Math.sin(o.h) * out;
      m4.compose(W(x, y, o.z + L2.up), q, sc.set(1, 1, 1));
      housM.setMatrixAt(i, m4);
      if (boardM) boardM.setMatrixAt(i, m4);
      if (borderM) borderM.setMatrixAt(i, m4);
      for (let k = 0; k < 3; k++) {
        const [lx, ly] = at(k), m = m4.clone().multiply(new THREE.Matrix4().makeTranslation(lx, ly, 0));
        lensM[k].setMatrixAt(i, m);
      }
      lamp.push(o.a);
    });
    // the arrow lanterns: a housing like the others, three arrow lamps (red, amber, green; the arrow
    // points the way of the turn across: right where the traffic keeps left)
    let arrH = null, arrL = null;
    if (arrows.length) {
      const sh = new THREE.Shape(), d = side > 0 ? 1 : -1;
      [[-0.075, 0.025], [0.01, 0.025], [0.01, 0.07], [0.085, 0], [0.01, -0.07], [0.01, -0.025], [-0.075, -0.025]].forEach(([x, y], i) => (i ? sh.lineTo(x * d, y) : sh.moveTo(x * d, y)));
      const arrowG = new THREE.ShapeGeometry(sh).translate(0, 0, 0.116);
      arrH = inst(horiz ? merge([box(1.02, 0.36, 0.22, 0, 0, 0)]) : geo.housing, mat(S.housing), arrows.length);
      const arrB = !horiz && geo.board ? inst(geo.board, mat(S.board), arrows.length) : null, arrR = !horiz && geo.border ? inst(geo.border, new THREE.MeshStandardMaterial({ color: lin(S.border), roughness: 0.4 }), arrows.length) : null;
      // (Japan's: left, ahead and right, green only, under the lantern; the turn's lights on its arrow)
      const turnG = k => (k === 1 ? arrowG.clone().rotateZ(Math.PI / 2 * d) : k === (d > 0 ? 0 : 2) ? arrowG.clone().rotateZ(Math.PI) : arrowG);
      arrL = [0, 1, 2].map(k => { const M = inst(horiz ? turnG(k) : arrowG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true, side: THREE.DoubleSide }), arrows.length); M.castShadow = false; return M; });
      arrows.forEach((A, i) => {
        const o = A.o;
        q.setFromAxisAngle(up, Math.PI - o.h);
        const out = A.out * o.side, x = o.x - Math.cos(o.h) * out, y = o.y + Math.sin(o.h) * out;
        m4.compose(W(x, y, o.z + A.up), q, sc.set(1, 1, 1));
        arrH.setMatrixAt(i, m4);
        if (arrB) arrB.setMatrixAt(i, m4);
        if (arrR) arrR.setMatrixAt(i, m4);
        for (let k = 0; k < 3; k++) { const [lx, ly] = at(k); arrL[k].setMatrixAt(i, m4.clone().multiply(new THREE.Matrix4().makeTranslation(lx, ly, 0))); }
      });
    }
    // the walk signals: post, housing, the red figure over the green one (lit or dark)
    let pedPole = null, pedH = null, pedL = null;
    if (peds.length) {
      const fig = walking => { // a figure, white on clear, to be tinted
        const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 7;
        g.beginPath(); g.arc(32, 11, 6.5, 0, 6.3); g.fill();
        const seg = (a, b, c2, d2) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d2); g.stroke(); };
        if (walking) { seg(32, 22, 29, 40); seg(29, 40, 19, 58); seg(29, 40, 40, 57); seg(31, 25, 20, 36); seg(31, 25, 43, 34); }
        else { g.lineWidth = 9; seg(32, 22, 32, 40); g.lineWidth = 7; seg(29, 40, 27, 58); seg(35, 40, 37, 58); seg(28, 24, 22, 40); seg(36, 24, 42, 40); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      };
      pedPole = inst(new THREE.CylinderGeometry(0.05, 0.06, 1, 6).translate(0, 0.5, 0), mat(S.pole), peds.length);
      pedH = inst(box(0.3, 0.62, 0.17, 0, 0, 0), mat(S.housing), peds.length);
      pedL = [false, true].map(w => { const M = inst(new THREE.PlaneGeometry(0.22, 0.22).translate(0, w ? -0.14 : 0.14, 0.088), new THREE.MeshBasicMaterial({ color: 0xffffff, map: fig(w), transparent: true, alphaTest: 0.3, toneMapped: true }), peds.length); M.castShadow = false; return M; });
      peds.forEach((o, i) => {
        q.setFromAxisAngle(up, Math.PI - o.h);
        m4.compose(W(o.x, o.y, o.z), q, sc.set(1, 2.55, 1)); pedPole.setMatrixAt(i, m4);
        m4.compose(W(o.x, o.y, o.z + 2.2), q, sc.set(1, 1, 1));
        pedH.setMatrixAt(i, m4); pedL[0].setMatrixAt(i, m4); pedL[1].setMatrixAt(i, m4);
      });
    }
    for (const M of meshes) { M.instanceMatrix.needsUpdate = true; M.computeBoundingSphere && M.computeBoundingSphere(); }
    // the poles, arms and housings never move: drawn by cell (buildings.js cellInstances, so the shadow map and
    // the view take only the cells in sight) and kept in the sun's cached shadow (world.js shadowCache); the
    // lenses, arrows and walk figures change colour and cast no shadow
    for (const M of meshes) if (M.castShadow) { if (window.OEBuildings && OEBuildings.cellInstances) OEBuildings.cellInstances(M); M.userData.shadowStatic = true; }
    // the glow of the lit lamps after dark (and a little by day): one point per lantern, at its lit lamp
    const gpos = new Float32Array(lanterns.length * 3), gcol = new Float32Array(lanterns.length * 3);
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const glowMat = new THREE.PointsMaterial({ size: 2.2, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, sizeAttenuation: true });
    const glowGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(gpos, 3)).setAttribute('color', new THREE.BufferAttribute(gcol, 3));
    const glows = new THREE.Points(glowGeo, glowMat);
    glows.frustumCulled = false;
    world.add(glows);
    const aShown = new Array(arrows.length).fill(null), pShown = new Array(peds.length).fill(null);
    const shown = new Array(lanterns.length).fill(''), c3 = new THREE.Color(), lp = new THREE.Vector3(), mm = new THREE.Matrix4();
    const order = horiz ? { g: 0, y: 1, r: 2 } : { r: 0, y: 1, g: 2 };
    // a lamp's glow is seen from in front of it: towards the eye, faded out beside it and gone behind
    const face = lanterns.map(L2 => [Math.sin(L2.o.h), Math.cos(L2.o.h)]), lit = new Array(lanterns.length).fill(null);
    let eyeAt = null, tick = 0;
    // each junction's lamps, arrows and walk signals, so a change re-lights only its own
    const byJ = new Map(), of = j => { if (!byJ.has(j)) byJ.set(j, { L: [], A: [], P: [] }); return byJ.get(j); };
    lamp.forEach((a, i) => of(a.j).L.push(i));
    arrows.forEach((A, i) => of(A.o.a.j).A.push(i));
    peds.forEach((o, i) => of(o.a.j).P.push(i));
    const flashing = j => j.st === 'g' && j.walkNow === false && (!j.scramble || j.ph === 3); // (its walk is over, its red figures flash)
    let first = true, lastBlink = null;
    // dirty: the junctions whose signals changed (all of them the first time)
    function update(dirty = null) {
      let changed = false, ch2 = false;
      const blink = (performance.now() % 1000) < 550, all = first || !dirty;
      first = false;
      const each = (fn, key, also = null) => { // fn(i) for the lamps of `key` at the junctions changed (and those also() picks)
        if (all) { for (const g of byJ.values()) for (const i of g[key]) fn(i); return; }
        for (const j of dirty) { const g = byJ.get(j); if (g) for (const i of g[key]) fn(i); }
        if (also) for (const [j, g] of byJ) if (!dirty.has(j) && also(j)) for (const i of g[key]) fn(i);
      };
      each(i => {
        const s = light(lamp[i]) || 'r';
        if (shown[i] === s) return;
        shown[i] = s; changed = true;
        for (const k of ['r', 'y', 'g']) { const C = s === k ? LIT[k] : DARK[k]; lensM[order[k]].setColorAt(i, c3.setRGB(C[0], C[1], C[2])); }
        lensM[order[s]].getMatrixAt(i, mm);
        lp.setFromMatrixPosition(mm);
        gpos[3 * i] = lp.x; gpos[3 * i + 1] = lp.y; gpos[3 * i + 2] = lp.z;
        lit[i] = LIT[s];
      }, 'L');
      if (changed) {
        for (const M of lensM) if (M.instanceColor) M.instanceColor.needsUpdate = true;
        glowGeo.attributes.position.needsUpdate = true;
      }
      // the arrows and the walk signals (the red figure flashes while the walk is over but the
      // arm's traffic is still held)
      if (arrows.length) each(i => {
        const s = arrow(arrows[i].o.a);
        if (aShown[i] === s) return;
        aShown[i] = s; ch2 = true;
        const kA = arrows[i].o.a.arrowK != null && !(arrows[i].o.a.j.arrow && arrows[i].o.a.phase === 0) ? arrows[i].o.a.arrowK : side > 0 ? 2 : 0; // (the turn across's arrow, or a follower's side road's turn away)
        if (horiz) for (let k = 0; k < 3; k++) { const C = s === 'g' && k === kA ? LIT.g : DARK.g; arrL[k].setColorAt(i, c3.setRGB(C[0], C[1], C[2])); }
        else for (const k of ['r', 'y', 'g']) { const C = s === k ? LIT[k] : DARK[k]; arrL[order[k]].setColorAt(i, c3.setRGB(C[0], C[1], C[2])); }
      }, 'A');
      if (ch2) for (const M of arrL) M.instanceColor.needsUpdate = true;
      ch2 = false;
      if (peds.length) each(i => {
        const a = peds[i].a, w = walk(a), held = !w && (a.j.scramble ? a.j.ph === 3 : a.j.ph !== a.phase) && a.j.st === 'g', s = w ? 'g' : held && !blink ? 'o' : 'r';
        if (pShown[i] === s) return;
        pShown[i] = s; ch2 = true;
        const R = s === 'r' ? WALK.r : WALK.off, G = s === 'g' ? WALK.g : WALK.off;
        pedL[0].setColorAt(i, c3.setRGB(R[0], R[1], R[2])); pedL[1].setColorAt(i, c3.setRGB(G[0], G[1], G[2]));
      }, 'P', blink !== lastBlink ? flashing : null);
      if (ch2) for (const M of pedL) M.instanceColor.needsUpdate = true;
      lastBlink = blink;
      if (eyeAt && (changed || ++tick % 4 === 0)) { // (in plan: x east, y north = -z; a few times a second will do)
        const ex = eyeAt.position.x, ey = -eyeAt.position.z;
        for (let i = 0; i < lamp.length; i++) {
          const dx = ex - gpos[3 * i], dy = ey + gpos[3 * i + 2], d = Math.hypot(dx, dy) || 1, C = lit[i];
          const f = d > 600 ? 0 : Math.max(0, Math.min(1, ((dx * face[i][0] + dy * face[i][1]) / d - 0.15) / 0.5)) / 3.5;
          gcol[3 * i] = C[0] * f; gcol[3 * i + 1] = C[1] * f; gcol[3 * i + 2] = C[2] * f;
        }
        glowGeo.attributes.color.needsUpdate = true;
      }
    }
    function watch(eye) { eyeAt = eye; }
    // after dark the lamps' glow shows (night: 0 by day to 1 at night)
    function setNight(night) { glowMat.opacity = 0.12 + 0.88 * night; glowMat.size = 1.4 + 1.6 * night; }
    setNight(0);
    update();
    return { count: lanterns.length, poles: list.length, inWays, arrows: arrows.length, walks: peds.length, update, setNight, watch, meshes, glows, list,
      walkPosts: peds.filter(o => o.scr), // (a scramble's own, standing away from the road's kerbs: for the crowd to walk round)
      walkShown: j => peds.map((o, i) => (o.a.j === j ? pShown[i] : null)).filter(v => v != null), // (what a junction's walk signals show: 'g', 'r', or 'o' flashing off)
      peds, dropped }; // (the walk signals, { a: its arm, x, y, z, h }: walkcalls.js sounds them)
  }

  return { create, STYLES, RANK, lanesOf, shiftOf, centred, lineOn, stepOn };
})();
