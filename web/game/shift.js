// The night shift at the corner shop, on the walk (docs/SHIFT.md): in by the staff door at ten, the card in the time
// clock, and seven hours behind the counter of the same room you buy at (konbini.js builds it; this module works it).
// The night's strangers come in one by one from the street: you scan what they bring, warm a bento, ladle the oden,
// ask about a bag and choose its size, take a card on the reader or count the change out of the drawer; between them
// you face the shelves. A rush after the last trains, then quiet; a delivery at three; a regular or two who come back
// on another night and remember you. At five the card comes out of the clock, the night's pay goes into the purse, and
// a few lines in your own voice say what the night was.
//
//   - Clear goals, at once: the bar says what is wanted now and offers it first (E or a tap); nothing waits on a guess.
//   - Every action answers: the item turns under the scanner and beeps, the microwave hums and dings, the ladle drops
//     the daikon in the cup, the coins land, a faced shelf clicks into line. Sounds are audio.js toys (the audio thread).
//   - Low stakes: a wrong bag or a wrong count is said and put right; nothing is lost. What you do still matters a
//     little: the man for the last train makes it or does not, by how quickly he is served; the change you counted is
//     remembered in the night's note.
//   - The people: each one or two lines, in three languages (i18n `dyn.shift.c.<who>.*`). Who you served is kept in this
//     browser (KEY), and on another night some say they remember you. Rie of the shop by the crossing (locals.js) comes
//     in on her break; if you have met her by the machines she knows you.
//   - Time: the shift's own clock, 22:00 to 05:00, quick when the shop is empty (faster on Wait), slow while you serve.
//     The walk's clock is set to ten as you clock in and to five the next morning as you come out.
//
//   OEShift.create({ room, A, ui, purse(), people, person(sex, k), month(), wet(), clock(), setClock(...), touch, done() })
'use strict';
window.OEShift = (function () {
  const KEY = 'bh.shift.v1';
  const START = 22 * 60, END = 29 * 60;           // ten at night to five in the morning, minutes from the evening's midnight
  const WAGE = { base: 1300, night: 1.25 };       // a Center Gai shop's nights: ¥1,300 an hour by day, the legal 25% after ten
  const RATE = { idle: 2.2, wait: 9, busy: 0.18 }; // the shift's minutes a second: the shop empty, Wait pressed, serving
  const DOOR = [-0.8, 1.75], Q = [[0.3, -0.72], [0.05, 0.2], [-0.25, 1.0]];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;
  const hm = m => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  const tr = (k, v) => OEI18n.t(k, v);
  // a list as the language says one ("daikon, egg and konbu"; 大根、玉子、結び昆布)
  const listOf = l => { try { return new Intl.ListFormat(OEI18n.lang === 'zh' ? 'zh-CN' : OEI18n.lang || 'en', { type: 'conjunction' }).format(l); } catch (e) { return l.join(', '); } };
  const ODEN_MONTHS = [9, 10, 11, 12, 1, 2]; // (the chains' season: early September to the end of February)

  // the night's people: who, what they bring, how they pay, a bag or not; sex and k pick a body of the crowd's cast, a
  // named one is their own (locals.js); `oden` is asked for before the till, `way` after it
  function cast(o) {
    const season = ODEN_MONTHS.includes(o.month ? o.month() : 12), wet = !!(o.wet && o.wet());
    return {
      overtime: { sex: 'f', k: 2, buy: ['bento', 'tea'], pay: 'ic', bag: true, warm: true },
      students: { sex: 'm', k: 5, buy: ['crisps', 'soda', 'noodles'], pay: 'cash', note: 1000, bag: true },
      grey: { sex: 'm', k: 9, buy: ['onigiri_salmon'], pay: 'cash', exact: true, bag: false },
      driver: season ? { sex: 'm', k: 4, oden: ['daikon', 'egg', 'konbu'], buy: ['coffee_can'], pay: 'cash', note: 1000, bag: false } : { sex: 'm', k: 4, buy: ['onigiri_tuna', 'coffee_can'], pay: 'cash', note: 1000, bag: false },
      haru: { char: 'R_Male_Adult_06_m024_brown', sex: 'm', k: 6, buy: ['water', 'noodles'], pay: 'cash', exact: true, bag: false },
      lasttrain: { sex: 'm', k: 7, buy: ['energy', 'onigiri_tuna'], pay: 'ic', bag: false, hurry: 45 },
      date: { sex: 'f', k: 6, buy: ['coffee_can', 'coffee_can', 'sandwich'], pay: 'ic', bag: true },
      [wet ? 'umbrella' : 'thirsty']: wet ? { sex: 'm', k: 1, buy: ['umbrella'], pay: 'cash', note: 1000, bag: false } : { sex: 'm', k: 3, buy: ['water'], pay: 'cash', note: 1000, bag: false },
      rie: { char: 'R_Female_Adult_08_f016', sex: 'f', k: 1, buy: ['melonpan', 'milktea'], pay: 'cash', exact: true, bag: false },
      early: { sex: 'f', k: 8, buy: ['paper', 'milktea'], pay: 'cash', note: 1000, bag: false },
      tourist: { sex: 'f', k: 10, buy: wet ? ['onigiri_salmon', 'umbrella'] : ['onigiri_salmon', 'tea'], pay: 'ic', bag: false, way: true },
    };
  }
  // the night's order: who comes in when (the rush in the half hour before the last trains, 0:42 and 0:52 from Shibuya)
  function plan(C) {
    const at = (t) => { const [h, m] = t.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };
    const P = [['22:12', 'overtime'], ['22:46', 'students'], ['23:02', 'grey'], ['23:31', 'driver'], ['23:56', 'haru'],
      ['00:30', 'lasttrain'], ['00:32', 'date'], ['00:34', C.umbrella ? 'umbrella' : 'thirsty'], ['01:04', 'restock'],
      ['01:58', 'grey'], ['02:38', 'rie'], ['03:12', 'delivery'], ['04:12', 'early'], ['04:36', 'tourist']];
    return P.map(([t, id], i) => ({ at: at(t), id, i, done: false }));
  }

  function create(o) {
    const R = o.room, A = o.A || {}, G = window.OEGoods;
    const toy = (n, v) => { if (A.toy) A.toy(n, v); };
    const C = cast(o), wet = !!(o.wet && o.wet());
    let mem = null;
    try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
    if (!mem || mem.v !== 1) mem = { v: 1, nights: 0, paid: 0, met: {}, notes: [] };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* storage blocked: kept for this page */ } };
    let rieKnows = false; try { const L = JSON.parse(localStorage.getItem('bh-locals') || '{}'); rieKnows = !!(L.who && L.who.rie && L.who.rie.met > 0); } catch (e) { /* none */ }
    const night = { min: START, events: plan(C), served: 0, scans: 0, change: 0, wrong: 0, bags: 0, faced: 0, umbrellas: 0, made: null, rie: false, haru: false, grey: 0, way: null, early: false };
    const S = { phase: 'in', t: 0, cam: { pos: new THREE.Vector3(3.45, 1.6, -2.2), look: new THREE.Vector3(3.45, 1.32, -3.25) }, spot: 'clock', btns: [], q: [], cur: null, task: null, fast: false, tally: null, speed: 1, anims: [], pause: null };
    const camV = { pos: new THREE.Vector3(), look: new THREE.Vector3() };

    // ---------------------------------------------------------------- the bar: the goal, the words, what you can do
    function bar(head, say, btns) {
      S.btns = btns || [];
      o.ui.head(tr('shift.name'), head != null ? head : `${hm(night.min)}`);
      if (say != null) o.ui.say(say);
      o.ui.buttons(S.btns.map(b => ({ label: b.label, key: b.key, primary: !!b.primary, act: () => press(b) })));
    }
    function press(b) { if (S.btns.indexOf(b) < 0 || S.busy > 0) return; b.act(); }
    // (what someone says: their own line if they have one, else the night's common answer, shift.r.*)
    const line = (who, k, v) => `${tr(`dyn.shift.who.${who}`)} — ${OEI18n.has(`dyn.shift.c.${who}.${k}`) ? tr(`dyn.shift.c.${who}.${k}`, v) : tr(`dyn.shift.r.${k}`, v)}`;

    // ---------------------------------------------------------------- the camera's places behind the counter
    const SPOTS = {
      clock: [[3.4, 1.6, -2.2], [3.45, 1.32, -3.25]],
      till: [[-0.08, 1.63, -2.62], [0.32, 1.24, -0.62]], // (over the clerk's shoulder: the counter, the one served, the till at the frame's right)
      floor: [[0.7, 1.72, -2.75], [-0.5, 1.05, 1.9]],
      micro: [[-1.05, 1.45, -2.05], [-1.48, 1.02, -2.92]],
      oden: [[-0.42, 1.58, -2.12], [-0.5, 0.98, -1.45]],
      shelf: [[-2.25, 1.35, -0.55], [-2.25, 0.72, 0.75]],
      chill: [[-2.35, 1.45, -1.55], [-3.55, 0.95, -1.6]],
    };
    const go = spot => { S.spot = spot; };

    // ---------------------------------------------------------------- tweens: things moved by hand, quickly and surely
    function tween(obj, to, secs, opt = {}) {
      return new Promise(res => S.anims.push({ obj, from: obj.position.clone(), to: to.clone ? to.clone() : new THREE.Vector3(...to), t: 0, secs, spin: opt.spin || 0, ry0: obj.rotation.y, arc: opt.arc || 0, at: opt.at, fired: false, res }));
    }
    function animTick(dt) {
      for (let i = S.anims.length - 1; i >= 0; i--) {
        const a = S.anims[i]; a.t += dt; const k = smooth(clamp(a.t / a.secs, 0, 1));
        a.obj.position.lerpVectors(a.from, a.to, k); a.obj.position.y += Math.sin(Math.PI * k) * a.arc;
        if (a.spin) a.obj.rotation.y = a.ry0 + a.spin * k;
        if (a.at && !a.fired && a.t >= a.at.t) { a.fired = true; a.at.fn(); }
        if (a.t >= a.secs) { S.anims.splice(i, 1); a.res(); }
      }
    }

    // ---------------------------------------------------------------- the night's people: in, served, out
    function bodyFor(c, cu) {
      if (cu.body !== undefined || cu.asking > 8) { if (cu.asking > 8 && cu.body === undefined) cu.body = null; return; }
      let rig = null;
      try {
        if (c.char && o.people && o.people.loaded) { // (one of the walk's own people, in their own body: asked for once, made when it has come)
          if (!cu.needed) { cu.needed = true; o.people.need(c.char); }
          if (o.people.loaded().includes(c.char)) { const r = o.people.make({ character: c.char, clip: 'Idle' }); if (r && !r.pending) rig = r; }
          else if (cu.asking < 5) return;
        }
        if (!rig && o.person) rig = o.person(c.sex, c.k);
      } catch (e) { cu.body = null; return; }
      if (rig && rig.root) { cu.body = rig; rig.noWave = true; rig.root.traverse(m => { if (m.isMesh) m.frustumCulled = false; }); R.s.add(rig.root); rig.root.position.set(DOOR[0], 0, DOOR[1]); rig.root.rotation.y = Math.PI; }
    }
    function arrive(ev) {
      const c = C[ev.id];
      const cu = { id: ev.id, c, ev, x: DOOR[0], z: DOOR[1], to: null, phase: 'in', t: 0, body: undefined, asking: 0, items: [], total: 0, talk: 0, back: (mem.met[ev.id] || 0) > 0, second: ev.id === 'grey' && night.grey > 0, waited: 0 };
      S.q.push(cu); toy('door');
      if (wet) { R.front.wet.visible = true; }
    }
    function queueSpots() { let i = 0; for (const cu of S.q) if (cu.phase === 'in' || cu.phase === 'queue') cu.to = Q[Math.min(i++, Q.length - 1)]; }
    function walkTick(dt) {
      for (let i = S.q.length - 1; i >= 0; i--) {
        const cu = S.q[i]; cu.asking += dt;
        if (cu.body === undefined) bodyFor(cu.c, cu);
        let speed = 0;
        if (cu.to) {
          const dx = cu.to[0] - cu.x, dz = cu.to[1] - cu.z, d = Math.hypot(dx, dz);
          if (d > 0.03) { const st = Math.min(d, 1.25 * dt); cu.x += dx / d * st; cu.z += dz / d * st; speed = 1.25; if (cu.body) cu.body.root.rotation.y = Math.atan2(dx, dz); }
          else { cu.to = null; if (cu.phase === 'out') { gone(cu); continue; } if (cu.body) cu.body.root.rotation.y = Math.PI; }
        }
        if (cu.body) { cu.body.root.position.set(cu.x, 0, cu.z); cu.talk = Math.max(0, cu.talk - dt); cu.body.animate(dt, speed, cu.talk > 0 && !speed ? 'talk' : 'ground', S.t); }
      }
      // the door's two leaves slide for whoever is at it
      const at = S.q.some(cu => Math.hypot(cu.x - DOOR[0], cu.z - DOOR[1]) < 1.4);
      for (const l of R.front.leaves) { const want = l.x0 + l.sx * (at ? 0.8 : 0); l.g.position.x += (want - l.g.position.x) * Math.min(1, dt * 6); }
    }
    function gone(cu) {
      if (cu.body) R.s.remove(cu.body.root);
      for (const it of cu.items) R.s.remove(it.g);
      if (cu.bagG) R.s.remove(cu.bagG);
      S.q.splice(S.q.indexOf(cu), 1);
    }
    // at the counter: the hello, the oden first if asked, what they bring set down on their side
    function serve(cu) {
      S.cur = cu; cu.phase = 'counter'; cu.t = 0; cu.served0 = S.t;
      go('till');
      const ids = cu.c.buy.slice();
      cu.items = ids.map((id, i) => { const g = G.make(id); g.position.set(-0.08 + i * 0.15, 0.975, -1.33); g.rotation.y = (i % 2 ? 0.3 : -0.2); R.s.add(g); return { id, g, scanned: false, price: G.ITEMS[id].price }; });
      R.disp.show('いらっしゃいませ', '');
      cu.talk = 2.5;
      const k = cu.second ? 'again' : cu.back ? 'back' : 'hello';
      if (cu.c.oden) return odenAsk(cu, line(cu.id, k));
      scanStep(cu, line(cu.id, k));
    }
    function scanStep(cu, said) {
      const left = cu.items.filter(i => !i.scanned).length;
      if (!left) return afterScan(cu);
      bar(`${hm(night.min)} · ${tr('shift.goal.scan', { n: left })}`, said != null ? said : undefined,
        [{ label: tr('shift.btn.scan'), key: 'E', primary: true, want: true, act: () => scanOne(cu) }]);
    }
    async function scanOne(cu) {
      const it = cu.items.find(i => !i.scanned); if (!it) return;
      it.scanned = true; S.busy = 1; o.ui.buttons([]);
      const k = cu.items.indexOf(it);
      await tween(it.g, [0.6, 1.12, -1.58], 0.32, { arc: 0.05 });
      await tween(it.g, [0.6, 1.12, -1.58], 0.34, { spin: Math.PI * 2, at: { t: 0.18, fn: () => { toy('scan'); night.scans++; cu.total += it.price; R.disp.show(G.ITEMS[it.id].till, yen(cu.total)); } } });
      await tween(it.g, [0.32 - k * 0.15, 0.975, -1.66], 0.3, { arc: 0.04 });
      S.busy = 0; scanStep(cu);
    }
    // the oden: the order said, picked from the wells with the ladle, the broth over it, the lid on
    function odenAsk(cu, said) {
      cu.oden = { want: cu.c.oden.slice(), got: [] };
      R.oden.cup.visible = true; go('oden');
      odenBar(cu, said);
    }
    function odenBar(cu, said) {
      const left = cu.oden.want.filter(w => !cu.oden.got.includes(w));
      if (!left.length) {
        bar(`${hm(night.min)} · ${tr('shift.goal.oden_done')}`, said, [{ label: tr('shift.btn.broth'), key: 'E', primary: true, want: true, act: async () => { S.busy = 1; o.ui.buttons([]); toy('ladle', 0.6); await wait(0.6); toy('lid'); S.busy = 0;
          const price = cu.oden.got.reduce((a, w) => a + G.ODEN[w].price, 0);
          cu.items.push({ id: 'oden', g: (() => { const g = new THREE.Group(); R.s.add(g); return g; })(), scanned: true, price, oden: true });
          cu.total += price; R.disp.show(`おでん ×${cu.oden.got.length}`, yen(cu.total)); // (the till's own words, as its screen has them)
          go('till'); scanStep(cu, line(cu.id, 'oden_thanks')); } }]);
        return;
      }
      const ids = Object.keys(G.ODEN);
      bar(`${hm(night.min)} · ${tr('shift.goal.oden', { list: listOf(cu.oden.want.map(w => tr(`dyn.shift.oden.${w}`))) })}`, said,
        ids.map((w, i) => ({ label: `${tr(`dyn.shift.oden.${w}`)} <span class="num">${yen(G.ODEN[w].price)}</span>`, key: String(i + 1), primary: w === left[0], want: w === left[0], act: () => odenPick(cu, w) })));
    }
    async function odenPick(cu, w) {
      if (!cu.oden.want.includes(w) || cu.oden.got.includes(w)) { cu.talk = 1.5; night.wrong++; return odenBar(cu, line(cu.id, 'oden_not')); }
      cu.oden.got.push(w); S.busy = 1; o.ui.buttons([]);
      const p = R.oden.pieces.find(q => q.id === w && q.m.parent === R.oden.g && q.m.visible);
      if (p) {
        const wp = new THREE.Vector3(); p.m.getWorldPosition(wp); R.oden.g.remove(p.m); R.s.add(p.m); p.m.position.copy(wp);
        await tween(p.m, [-0.2, 1.06, -1.36], 0.42, { arc: 0.1 }); toy('ladle'); p.m.visible = false;
      } else { toy('ladle'); await wait(0.3); }
      S.busy = 0; odenBar(cu, line(cu.id, 'oden_yes'));
    }
    const wait = secs => new Promise(res => S.anims.push({ obj: new THREE.Object3D(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, secs, res }));
    // after the scanner: a bento warmed if they want it, the bag, the payment
    function afterScan(cu) {
      if (cu.c.warm && !cu.warmed) {
        return bar(`${hm(night.min)} · ${tr('shift.goal.warm')}`, undefined, [{ label: tr('shift.btn.warm_ask'), key: 'E', primary: true, want: true, act: () => { cu.talk = 1.4; cu.warmed = 'asked';
          bar(`${hm(night.min)} · ${tr('shift.goal.warm')}`, line(cu.id, 'warm_yes'), [{ label: tr('shift.btn.micro'), key: 'E', primary: true, want: true, act: () => microwave(cu) }]); } }]);
      }
      if (cu.c.bag !== undefined && !cu.bagDone) return bagAsk(cu);
      payStep(cu);
    }
    async function microwave(cu) {
      const it = cu.items.find(i => i.id === 'bento'); cu.warmed = true; S.busy = 1; o.ui.buttons([]); go('micro');
      const M = R.micro;
      toy('micro_door'); M.door.rotation.y = -1.7;
      await tween(it.g, [-1.51, 0.98, -2.9], 0.55, { arc: 0.12 });
      M.door.rotation.y = 0; toy('micro_door', 0.8);
      M.inner.material.emissiveIntensity = 1.1; M.panel.material.emissiveIntensity = 1.2; toy('hum');
      o.ui.say(tr('shift.say.warming'));
      const t0 = S.t; while (S.t - t0 < 3.6) { M.plate.rotation.y += 0.05; it.g.rotation.y += 0.05; await wait(0.05); }
      M.inner.material.emissiveIntensity = 0; M.panel.material.emissiveIntensity = 0; toy('ding');
      await wait(0.4); M.door.rotation.y = -1.7; toy('micro_door');
      await tween(it.g, [0.17, 0.975, -1.66], 0.55, { arc: 0.12 }); M.door.rotation.y = 0;
      go('till'); S.busy = 0; afterScan(cu);
    }
    // the bag: asked, answered, its size chosen (the least that holds it all, goods.js bagFor)
    function bagAsk(cu) {
      bar(`${hm(night.min)} · ${tr('shift.goal.bag')}`, undefined, [{ label: tr('shift.btn.bag_ask'), key: 'E', primary: true, want: true, act: () => {
        cu.talk = 1.4;
        if (!cu.c.bag) { cu.bagDone = true; o.ui.say(line(cu.id, 'bag_no')); return payStep(cu, true); }
        const right = G.bagFor(cu.items.filter(i => !i.oden).map(i => i.id));
        bar(`${hm(night.min)} · ${tr('shift.goal.bag_size')}`, line(cu.id, 'bag_yes'), G.BAGS.map((B, k) => ({ label: `${tr(`dyn.shift.bag.${B.id}`)} <span class="num">${yen(B.price)}</span>`, key: String(k + 1), primary: k === right, want: k === right, act: () => bagPick(cu, k, right) })));
      } }]);
    }
    async function bagPick(cu, k, right) {
      if (k < right) { night.wrong++; cu.talk = 1.2; toy('bag', 0.5); return o.ui.say(tr('shift.say.bag_small')); }
      cu.bagDone = true; S.busy = 1; o.ui.buttons([]);
      const B = G.BAGS[k]; cu.total += B.price; night.bags++;
      R.disp.show(`レジ袋 ${B.id}`, yen(cu.total));
      const g = G.bag(k); g.position.set(-0.05, 0.975, -1.58); g.scale.setScalar(0.01); R.s.add(g); cu.bagG = g;
      toy('bag');
      for (let i = 0; i < 6; i++) { g.scale.setScalar(0.2 + i * 0.16); await wait(0.03); } g.scale.setScalar(1);
      for (const it of cu.items) if (!it.oden) { await tween(it.g, [-0.05, 1.08, -1.58], 0.22, { arc: 0.06 }); it.g.visible = false; toy('bag', 0.4); }
      S.busy = 0; payStep(cu, false, k > right ? tr('shift.say.bag_big') : undefined);
    }
    // the payment: the card on the reader, or the money in the tray and the change counted out of the drawer
    function payStep(cu, keepSay, said) {
      const c = cu.c; go('till');
      R.disp.show('お会計', yen(cu.total));
      const head = `${hm(night.min)} · ${tr('shift.goal.pay', { yen: yen(cu.total) })}`;
      if (c.pay === 'ic') {
        cu.talk = 1;
        return bar(head, keepSay ? undefined : (said || line(cu.id, 'card')), [{ label: tr('shift.btn.reader'), key: 'E', primary: true, want: true, act: async () => { S.busy = 1; o.ui.buttons([]); R.reader.material.emissiveIntensity = 1.4; await wait(0.7); toy('tap'); R.reader.material.emissiveIntensity = 0.4; S.busy = 0; paid(cu); } }]);
      }
      const given = c.exact ? cu.total : Math.max(c.note, Math.ceil(cu.total / 1000) * 1000);
      cu.given = given; cu.owed = given - cu.total; cu.count = [];
      if (!cu.owed) return bar(head, keepSay ? undefined : line(cu.id, 'exact'), [{ label: tr('shift.btn.take', { yen: yen(given) }), key: 'E', primary: true, want: true, act: async () => { S.busy = 1; o.ui.buttons([]); toy('cash'); await wait(0.5); S.busy = 0; paid(cu); } }]);
      bar(head, keepSay ? undefined : (said || line(cu.id, 'cash', { yen: yen(given) })), [{ label: tr('shift.btn.drawer', { yen: yen(given) }), key: 'E', primary: true, want: true, act: async () => {
        S.busy = 1; o.ui.buttons([]); toy('drawer'); await tween(R.drawer, [0, -0.06, -0.3], 0.3); S.busy = 0; R.disp.show('おつり', yen(cu.owed)); changeBar(cu); } }]);
    }
    const COINS = [500, 100, 50, 10, 5, 1];
    function changeBar(cu, said) {
      const n = cu.count.reduce((a, b) => a + b, 0), left = cu.owed - n;
      const next = COINS.find(c => c <= left);
      const btns = COINS.map((c, i) => ({ label: yen(c), key: String(i + 1), want: left > 0 && c === next, act: () => { cu.count.push(c); toy('coin', c >= 100 ? 0.9 : 1.15); changeBar(cu); } }));
      if (cu.count.length) btns.push({ label: tr('shift.btn.undo'), key: '0', act: () => { cu.count.pop(); changeBar(cu); } });
      btns.unshift({ label: tr('shift.btn.hand', { n: yen(n), owed: yen(cu.owed) }), key: 'E', primary: left === 0, want: left === 0, act: () => handChange(cu) });
      bar(`${hm(night.min)} · ${tr('shift.goal.change', { owed: yen(cu.owed) })}`, said != null ? said : tr('shift.say.counted', { n: yen(n), owed: yen(cu.owed) }), btns);
    }
    async function handChange(cu) {
      const n = cu.count.reduce((a, b) => a + b, 0);
      if (n !== cu.owed) { night.wrong++; cu.talk = 1.5; return changeBar(cu, line(cu.id, n < cu.owed ? 'short' : 'over', { yen: yen(Math.abs(cu.owed - n)) })); }
      S.busy = 1; o.ui.buttons([]); toy('change'); night.change += cu.owed;
      await tween(R.drawer, [0, -0.06, -0.02], 0.25); toy('drawer', 0.6); S.busy = 0; paid(cu);
    }
    // paid: the receipt, the thanks, a question about the way for one of them, and out
    function paid(cu) {
      toy('till'); night.served++; mem.met[cu.id] = (mem.met[cu.id] || 0) + 1;
      if (cu.id === 'grey') night.grey++;
      if (cu.id === 'rie') night.rie = true;
      if (cu.id === 'haru') night.haru = true;
      if (cu.c.buy.includes('umbrella')) night.umbrellas += cu.c.buy.filter(b => b === 'umbrella').length;
      R.disp.show('ありがとうございました', yen(cu.total));
      if (cu.c.way && !cu.wayDone) {
        cu.talk = 2;
        return bar(`${hm(night.min)} · ${tr('shift.goal.way')}`, line(cu.id, 'way'), [
          { label: tr('shift.btn.way_right'), key: '1', primary: true, want: true, act: () => { cu.wayDone = true; night.way = true; bye(cu, line(cu.id, 'way_thanks')); } },
          { label: tr('shift.btn.way_wrong'), key: '2', act: () => { cu.wayDone = true; night.way = false; bye(cu, line(cu.id, 'way_doubt')); } }]);
      }
      let k = 'thanks';
      if (cu.c.hurry) { const fast = (S.t - cu.served0) <= cu.c.hurry; night.made = fast; k = fast ? 'made' : 'missed'; }
      if (cu.id === 'rie') k = rieKnows ? 'thanks_known' : 'thanks';
      bye(cu, line(cu.id, k));
    }
    function bye(cu, said) {
      cu.talk = 2.4; cu.phase = 'bye'; cu.t = 0;
      bar(`${hm(night.min)}`, said, []);
      cu.byeAt = S.t + 2.6;
    }

    // ---------------------------------------------------------------- the shelves: filled, then faced
    function messUp(slots, n) { // (what a rush leaves: gaps, and what is left pushed back and turned)
      const full = slots.filter(q => !q.empty);
      for (let k = 0; k < n && full.length; k++) { const q = full.splice((k * 7 + 3) % full.length, 1)[0]; q.empty = true; R.slotSet(q, null); }
      for (const q of slots) if (!q.empty) { q.off = ((q.i * 37) % 9) / 9 * 0.12; q.rot = (((q.i * 53) % 7) - 3) * 0.07; R.slotSet(q, q.off, q.rot); }
    }
    function take(id) { // (sold from the shelf: one slot of it emptied)
      const q = R.shelfSlots.find(s => s.id === id && !s.empty); if (q) { q.empty = true; R.slotSet(q, null); }
    }
    function restock(kind) {
      const slots = kind === 'chill' ? R.chillSlots : R.shelfSlots.filter(q => q.row >= 1);
      if (kind === 'chill') messUp(slots, 26); else messUp(slots, 16);
      S.task = { kind, slots, phase: 'ask' };
      const said = kind === 'chill' ? tr('shift.say.delivery') : tr('shift.say.low');
      bar(`${hm(night.min)} · ${tr(kind === 'chill' ? 'shift.goal.chill' : 'shift.goal.shelf')}`, said, [{ label: tr(kind === 'chill' ? 'shift.btn.sign' : 'shift.btn.to_shelf'), key: 'E', primary: true, want: true, act: () => { if (kind === 'chill') toy('punch', 0.5); go(kind === 'chill' ? 'chill' : 'shelf'); fillBar(); } }]);
    }
    function fillBar() {
      const T = S.task, gaps = T.slots.filter(q => q.empty).length;
      if (gaps) return bar(`${hm(night.min)} · ${tr('shift.goal.fill', { n: gaps })}`, tr('shift.say.fill'), [{ label: tr('shift.btn.fill'), key: 'E', primary: true, want: true, act: fillSome }]);
      bar(`${hm(night.min)} · ${tr('shift.goal.face')}`, tr('shift.say.face'), [{ label: tr('shift.btn.face'), key: 'E', primary: true, want: true, act: faceUp }]);
    }
    async function fillSome() {
      S.busy = 1; o.ui.buttons([]);
      const gaps = S.task.slots.filter(q => q.empty).slice(0, 3);
      for (const q of gaps) { q.empty = false; q.off = 0.3; q.rot = 0; for (let k = 0; k <= 5; k++) { R.slotSet(q, 0.3 - k * 0.04, 0, 0.02 * (5 - k) / 5); await wait(0.02); } q.off = 0.1; toy('shelf', 0.8 + Math.random() * 0.3); }
      S.busy = 0; fillBar();
    }
    async function faceUp() {
      S.busy = 1; o.ui.buttons([]);
      const sl = S.task.slots.slice().sort((a, b) => a.x - b.x);
      for (let step = 0; step <= 8; step++) { const k = step / 8; for (const q of sl) R.slotSet(q, (q.off || 0) * (1 - k), (q.rot || 0) * (1 - k)); await wait(0.04); }
      for (const q of sl) { q.off = 0; q.rot = 0; }
      toy('faced'); night.faced++;
      S.busy = 0;
      bar(`${hm(night.min)}`, tr('shift.say.faced'), [{ label: tr('shift.btn.back'), key: 'E', primary: true, want: true, act: () => { S.task = null; go('floor'); idleBar(); } }]);
    }

    // ---------------------------------------------------------------- in, the night, out
    function begin() {
      const c = o.clock ? o.clock() : null;
      if (c && o.setClock) { night.day = c.min < 300 ? [c.y, c.m, c.d - 1] : [c.y, c.m, c.d]; o.setClock(night.day[0], night.day[1], night.day[2], START); }
      R.tc.scr.show('21:58'); go('clock');
      const back = mem.nights > 0;
      bar('21:58', `${tr('dyn.shift.who.owner')} — ${tr(back ? 'shift.owner.back' : 'shift.owner.hello', { n: mem.nights + 1 })}`, [{ label: tr('shift.btn.punch_in'), key: 'E', primary: true, want: true, act: async () => {
        S.busy = 1; o.ui.buttons([]); const cd = R.tc.card; const y0 = cd.position.clone();
        await tween(cd, [0.3, 0.1, 0.02], 0.4); toy('punch'); R.tc.scr.show('22:00'); await wait(0.35); await tween(cd, y0, 0.35);
        S.busy = 0; S.phase = 'night'; go('floor');
        bar(`22:00`, `${tr('dyn.shift.who.owner')} — ${tr('shift.owner.go')}`, [{ label: tr('shift.btn.wait'), key: 'E', primary: true, want: true, act: () => { S.fast = true; } }]);
      } }]);
    }
    function idleBar() {
      if (S.phase !== 'night') return;
      const next = night.events.find(e => !e.done);
      bar(null, tr(wet ? 'shift.say.quiet_rain' : night.min < 24 * 60 + 30 ? 'shift.say.quiet' : 'shift.say.quiet_late'), [{ label: tr('shift.btn.wait'), key: 'E', primary: true, want: true, act: () => { S.fast = true; } },
        { label: tr('shift.btn.out_early'), key: 'Esc', act: () => endNight(true) }]);
      S.idleNext = next;
    }
    function endNight(early) {
      if (S.phase === 'end') return;
      S.phase = 'end'; night.early = !!early; S.task = null;
      for (const cu of S.q.slice()) { cu.phase = 'out'; cu.to = DOOR; }
      S.cur = null; go('clock');
      bar(hm(night.min), `${tr('dyn.shift.who.morning')} — ${tr(early ? 'shift.morning.early' : 'shift.morning.hello')}`, [{ label: tr('shift.btn.punch_out'), key: 'E', primary: true, want: true, act: async () => {
        S.busy = 1; o.ui.buttons([]); const cd = R.tc.card, y0 = cd.position.clone();
        await tween(cd, [0.3, 0.1, 0.02], 0.4); toy('punch'); R.tc.scr.show(hm(night.min)); await wait(0.35); await tween(cd, y0, 0.35);
        S.busy = 0; tally();
      } }]);
    }
    // the night's pay into the purse, and what it was, in your own words
    function tally() {
      // (paid by the minute: time worked may not be rounded down, as the labour ministry has it)
      const worked = Math.floor(Math.max(0, night.min - START)), hours = worked / 60;
      const rate = Math.round(WAGE.base * WAGE.night), pay = Math.floor(worked * rate / 60);
      const P = o.purse ? o.purse() : null;
      if (P && pay > 0) P.earn(pay, 'shift', 'cash');
      if (P && P.show) P.show({ for: 'shift' });
      mem.nights++; mem.paid += pay;
      const note = noteOf(hours);
      mem.notes = (mem.notes || []).concat([{ t: new Date().toISOString().slice(0, 10), pay, served: night.served }]).slice(-10);
      save();
      S.tally = { pay, hours, rate, note, served: night.served };
      const el = document.createElement('div'); el.className = 'gp-card gs-tally'; el.id = 'gs-tally';
      const h = document.createElement('h3'); h.textContent = tr('shift.tally.title', { n: mem.nights });
      const b = document.createElement('span'); b.className = 'gp-badge'; b.textContent = `${yen(pay)}`;
      const p1 = document.createElement('p'); p1.textContent = tr('shift.tally.pay', { hours: `${Math.floor(hours)}:${String(worked % 60).padStart(2, '0')}`, rate: yen(rate), pay: yen(pay) });
      const p2 = document.createElement('p'); p2.textContent = tr('shift.tally.count', { served: night.served, scans: night.scans, faced: night.faced });
      const p3 = document.createElement('p'); p3.className = 'gs-note'; p3.textContent = note;
      el.append(b, h, p1, p2, p3);
      const host = document.querySelector('.g-pastime') || document.body; host.appendChild(el); S.tallyEl = el;
      toy('faced');
      bar(hm(night.min), tr('shift.say.paid', { pay: yen(pay) }), [{ label: tr('shift.btn.morning'), key: 'E', primary: true, want: true, act: finish }]);
    }
    function noteOf(hours) {
      const L = [];
      L.push(night.early ? tr('shift.note.short', { h: hours.toFixed(1).replace(/\.0$/, '') }) : tr('shift.note.open'));
      if (night.made === true) L.push(tr('shift.note.made')); else if (night.made === false) L.push(tr('shift.note.missed'));
      if (night.grey >= 2) L.push(tr('shift.note.grey'));
      if (night.haru) L.push(tr('shift.note.haru'));
      if (night.rie) L.push(tr(rieKnows ? 'shift.note.rie_known' : 'shift.note.rie'));
      if (night.umbrellas) L.push(tr('shift.note.rain', { n: night.umbrellas }));
      if (night.way === true) L.push(tr('shift.note.way'));
      if (night.change > 0) L.push(tr(night.wrong ? 'shift.note.change_wrong' : 'shift.note.change', { yen: yen(night.change), n: night.wrong }));
      L.push(tr(night.early ? 'shift.note.close_early' : 'shift.note.close'));
      return L.join(' ');
    }
    function finish() {
      if (S.tallyEl) { S.tallyEl.remove(); S.tallyEl = null; }
      for (const cu of S.q.slice()) gone(cu);
      if (o.setClock && night.day && !night.early) o.setClock(night.day[0], night.day[1], night.day[2], END);
      else if (o.setClock && night.day) o.setClock(night.day[0], night.day[1], night.day[2], night.min);
      R.front.wet.visible = false; R.oden.cup.visible = false;
      S.phase = 'done';
      window.__shiftLast = { faced: night.faced, served: night.served, scans: night.scans, wrong: night.wrong, bags: night.bags, change: night.change, made: night.made, note: S.tally && S.tally.note, pay: S.tally && S.tally.pay }; // (for the checks: tools/shift_play.js)
      if (o.done) o.done(S.tally);
    }

    // ---------------------------------------------------------------- each frame
    function update(dt) {
      dt *= S.speed;
      S.t += dt;
      animTick(dt);
      walkTick(dt);
      if (R.front.rain) { R.front.rain.material.opacity = wet ? 0.55 : 0; if (wet) R.front.rainT.offset.y -= dt * 0.35; }
      if (S.phase !== 'night') return;
      // the clock: quick when the shop is empty, slow while someone is at the till or a shelf is being faced
      const busy = S.cur || S.task || S.q.length;
      night.min = Math.min(END, night.min + dt * (busy ? RATE.busy : S.fast ? RATE.wait : RATE.idle));
      if (busy) S.fast = false;
      // who is due comes in (the queue's next place); a task waits until the counter is free
      for (const e of night.events) {
        if (e.done || night.min < e.at) continue;
        if (e.id === 'restock' || e.id === 'delivery') { if (!S.cur && !S.task && !S.q.length) { e.done = true; if (e.id === 'restock') { take('tea'); take('soda'); } restock(e.id === 'delivery' ? 'chill' : 'shelf'); } break; }
        e.done = true; arrive(e); queueSpots(); break;
      }
      // the next at the counter, once there
      if (!S.cur && !S.task) {
        const cu = S.q.find(q => q.phase === 'in' || q.phase === 'queue');
        if (cu) { if (!cu.to) serve(cu); else if (!S.waiting) { S.waiting = true; go('floor'); bar(null, tr('shift.say.coming'), []); } }
        else if (!S.q.length && !S.idleShown) { S.idleShown = true; idleBar(); }
      }
      if (S.cur) { S.waiting = false; S.idleShown = false; }
      // the one paid goes, the next steps up
      for (const cu of S.q) if (cu.phase === 'bye' && S.t >= cu.byeAt) {
        cu.phase = 'out'; cu.to = DOOR; if (S.cur === cu) S.cur = null;
        for (const it of cu.items) { if (it.g.visible && !it.oden) { it.g.visible = false; } } if (cu.bagG) cu.bagG.visible = false;
        for (const id of cu.c.buy) take(id);
        S.q.splice(S.q.indexOf(cu), 1); S.q.push(cu); // (the one going out walks behind the queue's places)
        queueSpots(); S.idleShown = false;
      }
      for (const cu of S.q) if (cu.phase === 'in' && !cu.to && S.cur !== cu) cu.phase = 'queue';
      if (!S.cur && !S.task && night.min >= END && !S.q.some(c => c.phase !== 'out')) endNight(false);
      if (S.fast && !busy) o.ui.head(tr('shift.name'), `${hm(night.min)} · ${tr('shift.goal.wait')}`);
      else if (!busy && Math.floor(night.min) !== S.lastMin) { S.lastMin = Math.floor(night.min); o.ui.head(tr('shift.name'), hm(night.min)); }
    }
    function overlay(renderer, cam) {
      const sp = SPOTS[S.spot] || SPOTS.till, tall = cam.aspect < 1;
      const pos = camV.pos.set(...sp[0]), look = camV.look.set(...sp[1]);
      if (tall) { const d = pos.clone().sub(look).normalize(); pos.addScaledVector(d, 0.4); }
      const k = Math.min(1, (S.dtCam || 0.05) * 3.2);
      S.cam.pos.lerp(pos, k); S.cam.look.lerp(look, k);
      const C2 = R.cam; C2.fov = tall ? 70 : 50; C2.aspect = cam.aspect; C2.updateProjectionMatrix();
      C2.position.copy(S.cam.pos); C2.lookAt(S.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(R.s, C2);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    const KEYS = { KeyE: 'E', Enter: 'E', Space: 'E', Escape: 'Esc', Backspace: '0' };
    function key(code, down) {
      if (!down) return true;
      const k = KEYS[code] || (/^Digit(\d)$/.exec(code) || [])[1] || (/^Numpad(\d)$/.exec(code) || [])[1];
      if (!k) return true;
      const b = S.btns.find(q => q.key === k);
      if (b) press(b);
      else if (k === 'Esc' && S.phase === 'night') pauseBar();
      return true;
    }
    function pauseBar() {
      const was = S.btns.slice(), said = document.getElementById('gp-say') ? document.getElementById('gp-say').textContent : '';
      bar(null, tr('shift.say.pause'), [{ label: tr('shift.btn.keep'), key: 'E', primary: true, want: true, act: () => { S.btns = was; o.ui.say(said); o.ui.buttons(was.map(b => ({ label: b.label, key: b.key, primary: !!b.primary, act: () => press(b) }))); } },
        { label: tr('shift.btn.out_early'), key: 'Esc', act: () => endNight(true) }]);
    }
    if (window.OEGoods) begin();
    else { bar('', tr('shift.say.closed'), [{ label: tr('shift.btn.morning'), key: 'E', primary: true, act: () => o.done && o.done(null) }]); }
    if (wet) R.front.wet.visible = true;
    const odenSeason = ODEN_MONTHS.includes(o.month ? o.month() : 12); R.oden.g.visible = odenSeason;
    return {
      update: dt => { S.dtCam = dt; update(dt); }, overlay, key,
      get phase() { return S.phase; }, get min() { return night.min; }, get spot() { return S.spot; }, get busy() { return S.busy > 0; },
      get cur() { return S.cur ? { id: S.cur.id, phase: S.cur.phase, total: S.cur.total, owed: S.cur.owed, body: !!S.cur.body } : null; },
      get queue() { return S.q.map(c => ({ id: c.id, phase: c.phase, body: !!c.body })); },
      // (for the checks: the button the night wants now, and the night so far)
      want: () => S.btns.findIndex(b => b.want), buttons: () => S.btns.map(b => b.key),
      press: i => { const b = S.btns[i]; if (b) press(b); },
      set speed(v) { S.speed = v; }, get speed() { return S.speed; },
      state: () => Object.assign({}, night, { events: night.events.filter(e => e.done).length, of: night.events.length, tally: S.tally, nights: mem.nights, met: Object.assign({}, mem.met), phase: S.phase, task: S.task ? S.task.kind : null, oden: odenSeason, wet }),
      end: () => endNight(true),
    };
  }
  return { create, KEY, WAGE, START, END };
})();
