// How a person turns to look and how they bend (web/game/people.js posture; docs/BODY.md, Looking and bending), held to what a skeleton can do: real
// characters and their real clips on an empty stage, no town. Exit 1 on a miss.
//   node tools/posture_play.js [out_dir]      out_dir: a picture of each pose as well
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2] || '', PORT = process.env.PORT || 8800, WHO = (process.env.WHO || 'R_Business_Male_06,R_Female_Adult_04,R_Male_Adult_12_daypack,R_Business_Female_01_f005').split(',');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), fails = []; if (out) fs.mkdirSync(out, { recursive: true });
  await Promise.all(WHO.map(async who => {
    const p = await b.newPage({ viewport: { width: 420, height: 520 } }); p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 500)); });
    await p.route('**/__posture.html*', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'posture_stage.html'), 'utf8') }));
    await p.goto(`http://localhost:${PORT}/__posture.html?who=${who}`); await p.waitForFunction('window.ready', null, { timeout: 60000 });
    const q = await p.evaluate(() => {
      const { T, rig, clips } = S, D = 57.2958, o = { yaw: 0, nod: 0, tilt: 0, neck: 0, miss: 0, n: 0, still: 0, wind: 0, foot: 0, out: 0, jump: 0, at: '' }, v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion(), P = rig.stance, B = P.bones, t0 = [100];
      const run = (n, sp = 0) => { for (let i = 0; i < n; i++) rig.animate(1 / 30, sp, 'ground', t0[0] += 1 / 30); }, eyes = () => { P.face(q); B.Head.getWorldPosition(v); return v.add(w.set(0, 0.08, 0.08).applyQuaternion(q)); };
      const off = to => { const e = eyes().clone(); P.face(q); return new T.Vector3(0, 0, 1).applyQuaternion(q).angleTo(new T.Vector3().subVectors(to, e)) * D; };
      for (const clip of clips) { rig.setLook({ clip }); rig.lookTarget = null; run(45); const own = Object.assign({}, P.read());
        for (let k = 0; k < 16; k++) for (const [d, h] of [[0.7, 0.4], [1.2, 0.45], [3, 1.5]]) { const a = k / 16 * 6.283, to = new T.Vector3(Math.sin(a) * d, h, Math.cos(a) * d); rig.lookTarget = to; run(40); const r = P.read(); o.n++;
          if (Math.abs(r.yaw) * D > o.yaw) { o.yaw = Math.abs(r.yaw) * D; o.at = `${clip} ${k}/${d}`; } o.nod = Math.max(o.nod, Math.abs(r.nod) * D); o.tilt = Math.max(o.tilt, Math.abs(r.tilt) * D - Math.abs(own.tilt) * D);
          const can = Math.abs(a > 3.1416 ? a - 6.283 : a) < 0.8; if (can) { const m = off(to) - (h < 1 && d < 1 ? 20 : 0); if (m > o.miss) { o.miss = m; o.missAt = `${clip} ${k}/${d}`; } } }
        // (time held: nothing winds. A point carried round them: nothing jumps)
        rig.lookTarget = new T.Vector3(1, 1.2, 0.6); run(30); B.Head.getWorldQuaternion(q); const q0 = q.clone(); for (let i = 0; i < 60; i++) rig.animate(0, 0, 'ground', t0[0]); B.Head.getWorldQuaternion(q); o.wind = Math.max(o.wind, q0.angleTo(q) * D);
        let last = null; for (let i = 0; i < 360; i++) { const a = i / 360 * 6.283; rig.lookTarget = new T.Vector3(Math.sin(a) * 1.5, 1.2, Math.cos(a) * 1.5); rig.animate(1e-3, 0, 'ground', t0[0]); B.Head.getWorldQuaternion(q); if (last) o.jump = Math.max(o.jump, last.angleTo(q) * D); last = q.clone(); } }
      // bends: the feet stay, and the weight stays over them
      rig.setLook({ clip: null }); rig.lookTarget = null; run(60); const f0 = [B.L_Foot, B.R_Foot].map(x => x.getWorldPosition(new T.Vector3())), g0 = [B.L_Foot, B.R_Foot].map(x => x.getWorldQuaternion(new T.Quaternion())), W = [['Pelvis', 0.14], ['Spine1', 0.14], ['Spine2', 0.22], ['Head', 0.08], ['L_UpperArm', 0.05], ['R_UpperArm', 0.05], ['L_Thigh', 0.1], ['R_Thigh', 0.1], ['L_Calf', 0.06], ['R_Calf', 0.06]], X = new T.Vector3(1, 0, 0);
      const com = () => { let z = 0, m = 0; for (const [n, k] of W) { z += B[n].getWorldPosition(v).z * k; m += k; } return z / m; }, z0 = com();
      for (const [a, arm, knees] of [[1.2, 1.2, 1], [0.85, 1.75, 0], [0.6, 0.95, 0], [1.2, 2.5, 0], [0.7, 2.35, 0], [-0.5, 1.75, 0]]) { P.off(); P.bend(X, a, knees ? 0.15 : 0); P.arms(X.clone().negate(), arm, 0.1); if (knees) { P.onKnees(1); for (const d of ['L', 'R']) o.hands = Math.max(o.hands || 0, B[d + '_Hand'].getWorldPosition(v).distanceTo(B[d + '_Calf'].getWorldPosition(w)) * 100); } [B.L_Foot, B.R_Foot].forEach((x, i) => { o.foot = Math.max(o.foot, x.getWorldPosition(v).distanceTo(f0[i]) * 100); o.sole = Math.max(o.sole || 0, x.getWorldQuaternion(q).angleTo(g0[i]) * D); const K = B[i ? 'R_Calf' : 'L_Calf'].getWorldPosition(new T.Vector3()), H = B[i ? 'R_Thigh' : 'L_Thigh'].getWorldPosition(new T.Vector3()); const A = f0[i], t = (H.y - K.y) / (H.y - A.y), z = H.z + (A.z - H.z) * t; o.knee = Math.min(o.knee ?? 9, (K.z - z) * 100); }); { const c = (com() - z0) * 100; o.each = (o.each || '') + ` ${a}:${c.toFixed(0)}`; if (arm < 2.2) o.out = Math.max(o.out, c); } /* (a lunge, arms at 2.3 and over, is a fall already) */ P.off(); run(1); }
      return o;
    });
    const bad = []; if (q.yaw > 57) bad.push('a neck turned too far'); if (q.nod > 50) bad.push('a neck bent too far'); if (q.tilt > 20) bad.push('a head laid on its shoulder'); if (q.miss > 20) bad.push('not looking at it'); if (q.wind > 0.1) bad.push('winds with time held'); if (q.jump > 5) bad.push('a jump'); if (q.sole > 3) bad.push('soles lifted by a bend'); if (q.knee < -2) bad.push('a knee bent backwards'); if (q.foot > 1.5) bad.push('feet moved by a bend'); if (q.hands > 17) bad.push('hands not on their knees'); if (q.out > 9) bad.push('weight not over the feet');
    console.log(`${bad.length ? 'FAIL' : 'ok'} ${who}: ${q.n} looks: head on chest turned ${q.yaw.toFixed(0)} deg at most (${q.at}), nodded ${q.nod.toFixed(0)}, tilted ${q.tilt.toFixed(0)} past the clip's; off what is ahead of them, less the eyes' 20 at what is by their feet, ${q.miss.toFixed(0)} (${q.missAt}); time held ${q.wind.toFixed(2)}; ${q.jump.toFixed(1)} a degree of its way; bent: feet moved ${q.foot.toFixed(1)} cm and turned ${q.sole.toFixed(0)} deg, knees ${q.knee.toFixed(0)} cm before the line from hip to foot at least, weight ${q.out.toFixed(1)} cm forward (${q.each}); wrists ${q.hands.toFixed(0)} cm from the knees${bad.length ? `: ${bad.join(', ')}` : ''}`); fails.push(...bad);
    if (out) for (const n of ['down', 'side', 'knees', 'reach', 'laugh', 'up', 'wind', 'grab', 'back', 'pick']) { await p.evaluate(n => S.show(n), n); await p.screenshot({ path: path.join(out, `${who}-${n}.png`) }); }
    await p.close();
  }));
  console.log(fails.length ? `FAIL posture_play: ${[...new Set(fails)].join(', ')}` : 'posture_play: ok'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
