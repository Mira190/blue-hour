// A live house in a basement off Center Gai, on the walk (docs/STAGE.md): the end of the way from the street to the
// stage. LIVE HOUSE HOTARU B1 (ホタル, the firefly: an invented name) has a stair down from the street beside a lit board
// with tonight's bill. Its open slot goes to acts with a following: when the clips of your busks have brought enough
// followers (perform.js INVITE), the board has your name on it and the man at the door lets you down.
//
//   - The room is a scene of this module's, as the karaoke box's is (karaoke.js): going down, the street fades and the
//     room is drawn in its place, with its own lights (a few: a front wash, a back light in the song's colour, the
//     beams drawn as light in the haze); the city is not drawn under it.
//   - A small live house's room (Tokyo's hold 100 to 300, most of them below the street): black walls and ceiling, a
//     stage 60 cm up, a truss of moving heads over it, the PA's booth at the back. As at a small idol live, the music
//     is a backing track from the booth and you sing over it with a headset mic, so both hands are free to dance.
//   - The room waves light sticks on the beat, in the colour you chose (an idol's own colour, oshi-iro, which the room
//     takes up), more of them and higher as the songs land; they clap at each song's end.
//   - Three songs (web/assets/stage/songs.json `set`): the lane of the karaoke box and the busk (perform.js), your
//     voice opened over the backing by each note sung on a desktop, a phone's tune with the guide voice in it. Your
//     dance is a few moves of eight counts (perform.js dance), laid over your stood pose on the song's beat.
//   - The camera cuts on the bar lines: from the back over the room's sticks, close on you, from behind you over the
//     stage to the room (the shot of the night), wide.
//   - Afterwards: the door's share, new followers, the clip on the feed, and the Scramble's big screens show the clip
//     one evening (voice.js `stage`).
//
//   create({ pmrem, player, A, stage, renderer, touch, purse, rain, ui: { say, buttons, head, fade, mode }, done(),
//            feed(), voice(), clock(), toast(html) })
'use strict';
window.OELive = (function () {
  const COLOURS = { sky: '#6fd4ff', pink: '#ff7ab8', lemon: '#ffe46b', mint: '#6dffc2' };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const JP = '"Hiragino Sans","Noto Sans JP","Yu Gothic","Noto Sans CJK JP",sans-serif', LAT = '"Zalando Sans Expanded","Michroma","Public Sans",sans-serif';
  const tex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.userData.canvas = c; return t; };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.6, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k });
  const STAGE_Z = -6.4, STAGE_H = 0.6, SPOT = { x: 0, z: -7.6 }; // (the stage's front edge, its height; where you stand on it)

  function create(o) {
    const { player, A } = o, P = window.OEPerform;
    let ext = null, room = null, on = null, songs = null, loading = false, ui = null;
    let stamp = 0;
    window.addEventListener('keydown', e => { stamp = e.timeStamp; }, true);
    function fetchSongs() {
      if (songs || loading) return; loading = true;
      fetch('assets/stage/songs.json').then(r => r.json()).then(d => { songs = d; }).catch(e => console.warn('live: no songs', e)).finally(() => { loading = false; });
    }

    // ---------------------------------------------------------------- the stair down from the street, and its board
    function bill(invited) {
      return tex(256, 384, (c, w, h) => {
        c.fillStyle = '#0d0c10'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d9ff7a'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#d9ff7a'; c.font = `800 22px ${LAT}`; c.textAlign = 'center'; c.fillText('LIVE HOUSE', w / 2, 46);
        c.font = `900 64px ${JP}`; c.fillText('ホタル', w / 2, 112); c.font = `700 20px ${LAT}`; c.fillText('B1  ↓', w / 2, 140);
        c.fillStyle = '#f3efe6'; c.font = `700 20px ${JP}`; c.fillText('本日の出演', w / 2, 186);
        const acts = ['夜行バス', 'ミカヅキ商会', invited ? 'OPEN SLOT  ★ YOU' : 'OPEN SLOT  —', 'シロツメクサ'];
        acts.forEach((a, i) => { c.fillStyle = invited && i === 2 ? '#ffd27e' : '#e6e1d8'; c.font = `${invited && i === 2 ? 800 : 600} ${i === 2 ? 20 : 22}px ${i === 2 ? LAT : JP}`; c.fillText(a, w / 2, 226 + i * 34); });
        c.fillStyle = '#9b968c'; c.font = `600 16px ${LAT}`; c.fillText('OPEN 18:30  START 19:00', w / 2, 362);
      });
    }
    function exterior(root, at, n, d, z, W) {
      fetchSongs();
      const g = new THREE.Group(); g.name = 'live_door'; g.position.copy(W(at[0] + n[0] * 0.02, at[1] + n[1] * 0.02, z)); g.rotation.y = Math.atan2(n[0], -n[1]); root.add(g);
      const steel = std(0x1d1f24, 0.45, 0.7), dark = std(0x0e0e11, 0.9);
      const DW = 1.1, DH = 2.2;
      // the stair seen going down through the open doorway: treads lit from below by the club's own light
      const stair = tex(256, 512, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a1416'); gr.addColorStop(0.5, '#2a1d22'); gr.addColorStop(1, '#5a2a3a');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) { const k = i / 14, y = h * 0.32 + k * h * 0.68, th = 10 + k * 26; c.fillStyle = `rgba(${40 + k * 140},${30 + k * 40},${40 + k * 70},1)`; c.fillRect(w * (0.2 - k * 0.17), y, w * (0.6 + k * 0.34), th * 0.35); c.fillStyle = '#c8ff6a'; c.globalAlpha = 0.5 * k; c.fillRect(w * (0.2 - k * 0.17), y, w * (0.6 + k * 0.34), 2); c.globalAlpha = 1; }
        for (let i = 0; i < 9; i++) { c.fillStyle = ['#ff6fb5', '#5fd2ff', '#ffe46b', '#e6e1d8'][i % 4]; c.globalAlpha = 0.75; c.fillRect(w * 0.06 + (i % 3) * 22, h * 0.3 + Math.floor(i / 3) * 38, 18, 30); } // (the posters stuck to the stair's wall)
        c.globalAlpha = 1;
      });
      const holeM = new THREE.MeshStandardMaterial({ map: stair, emissiveMap: stair, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.9 });
      mesh(new THREE.PlaneGeometry(DW, DH), holeM, 0, DH / 2, -0.005, g);
      mesh(box(DW + 0.16, 0.1, 0.12), steel, 0, DH + 0.05, 0, g);
      for (const sx of [-1, 1]) mesh(box(0.08, DH, 0.12), steel, sx * (DW / 2 + 0.04), DH / 2, 0, g);
      // the lightbox over the door: HOTARU B1 in the firefly's green
      const sign = tex(512, 128, (c, w, h) => { c.fillStyle = '#0b0c0a'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9ff7a'; c.font = `900 72px ${JP}`; c.textAlign = 'left'; c.fillText('ホタル', 26, 92); c.font = `800 44px ${LAT}`; c.fillText('B1', 300, 88); c.fillStyle = '#ffd27e'; c.beginPath(); c.arc(462, 64, 14, 0, Math.PI * 2); c.fill(); });
      const signM = new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.4 });
      mesh(box(1.3, 0.34, 0.1), dark, 0, DH + 0.32, 0.03, g);
      mesh(new THREE.PlaneGeometry(1.24, 0.3), signM, 0, DH + 0.32, 0.082, g);
      // the A-frame board on the pavement beside the door: tonight's bill
      const board = new THREE.Group(); board.position.set(DW / 2 + 0.55, 0, 0.55); board.rotation.y = -0.35; g.add(board);
      const billT = bill(P.book().live.invited), billM = new THREE.MeshStandardMaterial({ map: billT, emissiveMap: billT, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.5 });
      for (const s of [-1, 1]) { const f = mesh(box(0.56, 0.86, 0.025), std(0x18171b, 0.6), 0, 0.5, s * 0.1, board); f.rotation.x = s * 0.17; if (s > 0) { const face = mesh(new THREE.PlaneGeometry(0.5, 0.75), billM, 0, 0, 0.014, f); face.name = 'bill'; } }
      ext = { g, at, n, d, z, holeM, signM, billM, billT, invited: P.book().live.invited };
    }
    function near(x, y) {
      if (!ext || on) return false;
      const dx = x - (ext.at[0] + ext.n[0] * 0.9), dy = y - (ext.at[1] + ext.n[1] * 0.9);
      return Math.hypot(dx, dy) < 1.4;
    }
    function night(k) {
      if (!ext) return;
      ext.signM.emissiveIntensity = 0.4 + k * 1.6; ext.holeM.emissiveIntensity = 0.35 + k * 0.6; ext.billM.emissiveIntensity = 0.2 + k * 0.7;
      const inv = P.book().live.invited;
      if (inv !== ext.invited) { ext.invited = inv; const t = bill(inv); ext.billM.map = ext.billM.emissiveMap = t; ext.billM.needsUpdate = true; ext.billT.dispose(); ext.billT = t; }
    }

    // ---------------------------------------------------------------- the room
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x020203); s.fog = new THREE.FogExp2(0x0a0810, 0.035);
      const R = { s, cam: new THREE.PerspectiveCamera(50, 1.6, 0.05, 60) };
      const wallM = std(0x0d0d10, 0.92), floorM = std(0x141317, 0.55, 0.1), stageM = std(0x070708, 0.75, 0.05), trussM = std(0x2a2b30, 0.4, 0.8);
      const env = OEKaraoke.env(o.pmrem && o.pmrem(), [[0xff7ab8, 2.2, [0, 0.4, -1]], [0x6fd4ff, 1.6, [-1, 0.6, 0]], [0xffe1b0, 1.2, [0, 1, 0.4]]]);
      if (env) { s.environment = env.texture; R.envRT = env; }
      mesh(new THREE.PlaneGeometry(10, 15).rotateX(-Math.PI / 2), floorM, 0, 0, -3, s);
      mesh(new THREE.PlaneGeometry(10, 15).rotateX(Math.PI / 2), std(0x040405, 1), 0, 3.8, -3, s); // (the ceiling: black, as a live house's is, so the wash does not light it)
      for (const sx of [-1, 1]) mesh(new THREE.PlaneGeometry(15, 3.8).rotateY(-sx * Math.PI / 2), wallM, sx * 5, 1.9, -3, s);
      mesh(new THREE.PlaneGeometry(10, 3.8).rotateY(Math.PI), wallM, 0, 1.9, 4.5, s);
      // the stage: its deck 60 cm up, its black skirt, the white tape of the spike marks
      mesh(box(7.2, STAGE_H, 4), stageM, 0, STAGE_H / 2, STAGE_Z - 2, s);
      mesh(box(7.2, 0.02, 0.04), std(0xe8e4dc, 0.6), 0, STAGE_H + 0.01, STAGE_Z - 0.03, s);
      mesh(box(0.25, 0.005, 0.03), std(0xe8e4dc, 0.6), SPOT.x, STAGE_H + 0.004, SPOT.z, s);
      // the back curtain, its folds, and the room's name lit over it
      const curt = tex(512, 256, (c, w, h) => { for (let x = 0; x < w; x++) { const v = 10 + 12 * (0.5 + 0.5 * Math.sin(x * 0.19)) + 6 * Math.sin(x * 0.053); c.fillStyle = `rgb(${v},${v * 0.9},${v * 1.1})`; c.fillRect(x, 0, 1, h); } });
      mesh(new THREE.PlaneGeometry(7.2, 3.6), std(0xffffff, 0.95, 0, { map: curt }), 0, 1.8, STAGE_Z - 3.95, s);
      const logo = tex(1024, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9ff7a'; c.font = `900 150px ${JP}`; c.textAlign = 'center'; c.fillText('ホタル', w / 2 - 80, 180); c.font = `800 72px ${LAT}`; c.fillText('B1', w / 2 + 250, 176); });
      R.logoM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: logo, emissiveIntensity: 1.4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      mesh(new THREE.PlaneGeometry(3.2, 0.8), R.logoM, 0, 2.9, STAGE_Z - 3.9, s);
      // the monitors at the lip and the amp stacks at the sides
      for (const sx of [-1.6, 1.6]) { const w = mesh(box(0.6, 0.32, 0.42), std(0x111114, 0.7), sx, STAGE_H + 0.16, STAGE_Z - 0.35, s); w.rotation.x = -0.45; }
      for (const sx of [-1, 1]) { mesh(box(0.8, 1.6, 0.55), std(0x121215, 0.8), sx * 3.2, STAGE_H + 0.8, STAGE_Z - 2.6, s); mesh(new THREE.PlaneGeometry(0.66, 1.4), std(0x050506, 0.95), sx * 3.2, STAGE_H + 0.8, STAGE_Z - 2.32, s); }
      // the PA's booth at the back, its desk's little lights
      mesh(box(2.2, 1.1, 1.0), std(0x18181c, 0.7), 2.6, 0.55, 3.6, s);
      R.desk = mesh(new THREE.PlaneGeometry(1.8, 0.5).rotateX(-1.1), glow(0x3a6cff, 0.6), 2.6, 1.13, 3.4, s);
      // the truss and its moving heads: each a lamp and the beam it throws through the haze (light drawn, not added)
      mesh(box(7.6, 0.25, 0.25), trussM, 0, 3.45, STAGE_Z - 0.4, s); mesh(box(7.6, 0.25, 0.25), trussM, 0, 3.45, STAGE_Z - 3, s);
      const beamTex = tex(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); const x = c.createLinearGradient(0, 0, w, 0); x.addColorStop(0, 'rgba(0,0,0,1)'); x.addColorStop(0.5, 'rgba(0,0,0,0)'); x.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = x; c.fillRect(0, 0, w, h); });
      R.heads = [];
      for (let i = 0; i < 6; i++) {
        const x = -3 + i * 1.2, z = i % 2 ? STAGE_Z - 3 : STAGE_Z - 0.4;
        const head = new THREE.Group(); head.position.set(x, 3.25, z); s.add(head);
        mesh(box(0.2, 0.26, 0.2), std(0x18181b, 0.5, 0.6), 0, 0, 0, head);
        const lens = mesh(new THREE.CircleGeometry(0.06, 16), glow(0xffffff, 2), 0, -0.135, 0, head); lens.rotation.x = Math.PI / 2;
        const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, map: beamTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 20, 1, true).translate(0, -3, 0), bm); head.add(cone); cone.position.y = -0.12;
        R.heads.push({ head, cone, lens, bm, ph: i * 0.9, side: i % 2 });
      }
      // the light: a dim house light, the front wash on you, the back light in the song's colour, a wash over the room
      s.add(new THREE.HemisphereLight(0x2a2440, 0x050407, 0.08));
      const front = new THREE.SpotLight(0xffe7cf, 40, 18, 0.32, 0.6, 1.6); front.position.set(0, 3.4, 1.5); front.target.position.set(SPOT.x, 1.2, SPOT.z); s.add(front, front.target);
      const back = new THREE.SpotLight(0xff7ab8, 60, 14, 0.6, 0.7, 1.6); back.position.set(0, 3.3, STAGE_Z - 3.2); back.target.position.set(0, 0.8, STAGE_Z + 1.5); s.add(back, back.target);
      const room = new THREE.PointLight(0x6fd4ff, 2, 12, 1.8); room.position.set(0, 3.4, 1.0); s.add(room); // (a low wash over the room's heads)
      Object.assign(R, { front, back, roomL: room });
      // the room: a hundred-odd people, standing close, backlit by the stage (seen from the stage they are shapes and the
      // light they hold); a body and a head each, and an arm raised with its stick, waved on the beat
      const N = o.touch ? 70 : 110;
      // (a standing person turned on a lathe: legs, hips, waist, chest, shoulders, neck, head; flattened front to back, as
      // a body is; from the stage, backlit, the eye reads the outline and the light held over it, not a face)
      const prof = [[0, 0.07], [0.11, 0.075], [0.45, 0.1], [0.8, 0.15], [0.92, 0.175], [1.05, 0.15], [1.25, 0.175], [1.38, 0.2], [1.44, 0.17], [1.47, 0.06], [1.52, 0.055], [1.56, 0.085], [1.63, 0.1], [1.7, 0.095], [1.76, 0.07], [1.79, 0.0]].map(([y, r]) => new THREE.Vector2(r, y));
      const merged = new THREE.LatheGeometry(prof, 12); merged.scale(1.12, 1, 0.72); merged.computeVertexNormals();
      const crowdM = std(0x060508, 0.95, 0, { envMapIntensity: 0.1 }); // (dark clothes, backlit: an outline and the light held over it)
      R.people = new THREE.InstancedMesh(merged, crowdM, N); R.people.frustumCulled = false; s.add(R.people);
      const armG = new THREE.CylinderGeometry(0.03, 0.042, 0.62, 6).translate(0, 0.31, 0);
      R.arms = new THREE.InstancedMesh(armG, crowdM, N); R.arms.frustumCulled = false; s.add(R.arms);
      const stickG = new THREE.CylinderGeometry(0.016, 0.016, 0.24, 6).translate(0, 0.74, 0);
      R.stickM = new THREE.MeshBasicMaterial({ color: 0xbbbbbb, fog: false });
      R.sticks = new THREE.InstancedMesh(stickG, R.stickM, N); R.sticks.frustumCulled = false; s.add(R.sticks);
      const spr = tex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
      const gp = new Float32Array(N * 3), gc = new Float32Array(N * 3), gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
      R.glows = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.42, map: spr, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); R.glows.frustumCulled = false; s.add(R.glows);
      R.crowd = [];
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < N; i++) {
        const row = Math.floor(i / 14), x = -4.2 + (i % 14) * 0.62 + (rnd() - 0.5) * 0.3 + (row % 2) * 0.3, z = STAGE_Z + 0.75 + row * 0.62 + (rnd() - 0.5) * 0.25;
        R.crowd.push({ x, z, h: (rnd() - 0.5) * 0.4, s: 0.92 + rnd() * 0.16, ph: rnd() * 0.5, side: rnd() < 0.5 ? -1 : 1, white: rnd() < 0.18, keen: rnd() });
      }
      R.N = N;
      return R;
    }
    const M4 = () => new THREE.Matrix4();
    function crowdStep(beat, energy, colour, clap) {
      const R = room, m = M4(), a = M4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3();
      const gp = R.glows.geometry.attributes.position.array, gc = R.glows.geometry.attributes.color.array, col = new THREE.Color(colour), wh = new THREE.Color(0xf4f6ff), stickCol = new THREE.Color();
      for (let i = 0; i < R.N; i++) {
        const c = R.crowd[i], up = c.keen < 0.35 + energy * 0.65; // (the keener ones raise their sticks first; all of them by the last song)
        const bounce = Math.max(0, Math.sin((beat + c.ph * 0.2) * Math.PI)) * 0.05 * energy;
        sc.set(c.s, c.s, c.s);
        m.compose(new THREE.Vector3(c.x, bounce, c.z), q.setFromEuler(e.set(0, c.h, 0)), sc); R.people.setMatrixAt(i, m);
        // the arm: from the shoulder, up and waved side to side on the beat (a swing each beat, as a room does), or down
        const sw = Math.sin((beat + c.ph) * Math.PI) * 0.55, lift = up ? (clap ? 0.2 : 0.15 + 0.05 * energy) : 2.7;
        e.set(0, c.h, up ? c.side * 0.05 + sw : c.side * 0.2, 'YXZ'); e.x = up ? -lift * 0.3 : 0; if (!up) e.z = c.side * (Math.PI - 0.25);
        q.setFromEuler(e);
        const sh = new THREE.Vector3(c.x + c.side * 0.19 * c.s, 1.38 * c.s + bounce, c.z);
        a.compose(sh, q, sc); R.arms.setMatrixAt(i, a); R.sticks.setMatrixAt(i, a);
        const tip = new THREE.Vector3(0, 0.78, 0).applyQuaternion(q).multiplyScalar(c.s).add(sh);
        gp[i * 3] = tip.x; gp[i * 3 + 1] = up ? tip.y : -9; gp[i * 3 + 2] = tip.z;
        stickCol.copy(c.white ? wh : col).multiplyScalar(up ? 0.55 : 0); // (the glow added over the frame: kept under white so the colour stays the colour)
        gc[i * 3] = stickCol.r; gc[i * 3 + 1] = stickCol.g; gc[i * 3 + 2] = stickCol.b;
        R.sticks.setColorAt(i, up ? (c.white ? wh : col) : new THREE.Color(0x111111));
      }
      R.people.instanceMatrix.needsUpdate = R.arms.instanceMatrix.needsUpdate = R.sticks.instanceMatrix.needsUpdate = true;
      if (R.sticks.instanceColor) R.sticks.instanceColor.needsUpdate = true;
      R.glows.geometry.attributes.position.needsUpdate = R.glows.geometry.attributes.color.needsUpdate = true;
    }
    // you, on the stage: a copy of your figure, a headset mic at your cheek
    function figure() {
      if (room.me) { room.s.remove(room.me.holder); room.me = null; }
      const F = P.figure(player.rig && player.rig.root, room.s); if (!F) return;
      if (F.B.Head) { const h = P.headset(); h.position.set(0.02, 0.06, 0.1); F.B.Head.add(h); }
      room.me = F;
    }

    // ---------------------------------------------------------------- going down, the set, coming up
    function enter() {
      if (on) return;
      const b = P.book();
      if (!b.live.invited) { o.ui.mode(true); o.ui.head(OEI18n.t('live.name'), OEI18n.t('busk.fans', { n: b.fans })); o.ui.say(OEI18n.t('live.say.not_yet', { n: P.INVITE - b.fans, need: P.INVITE })); o.ui.buttons([{ label: OEI18n.t('live.btn.ok'), key: 'Esc', act: () => o.ui.mode(false) }]); return; }
      fetchSongs();
      on = { phase: 'enter', t: 0, cam: null, song: null, i: 0, credit: 0, n: 0, warm: 0, shots: [], crowd: clamp(Math.round(b.fans / 4), 40, room ? room.N : 110) };
      o.ui.mode(true); o.ui.fade(true); o.ui.head(OEI18n.t('live.name'), ''); o.ui.say(''); o.ui.buttons([]);
      if (A.toy) A.toy('door');
    }
    function inside() {
      if (!room) room = makeRoom();
      figure();
      on.phase = 'wings'; on.t = 0; on.crowd = Math.min(on.crowd, room.N);
      o.ui.fade(false);
      wings();
    }
    function wings() {
      const b = P.book();
      o.ui.head(OEI18n.t('live.name'), OEI18n.t('live.full', { n: on.crowd }));
      if (!b.live.colour) {
        o.ui.say(OEI18n.t('live.say.colour'));
        o.ui.buttons(Object.keys(COLOURS).map((k, i) => ({ label: OEI18n.t(`dyn.live.colour.${k}`), key: String(i + 1), primary: i === 0, act: () => { b.live.colour = k; b.colour = COLOURS[k]; P.save(); wings(); } })));
        return;
      }
      o.ui.say(OEI18n.t('live.say.wings', { n: on.crowd }));
      o.ui.buttons([{ label: OEI18n.t('live.btn.go'), key: 'E', primary: true, act: () => next() }, { label: OEI18n.t('live.btn.out'), key: 'Esc', act: leave }]);
    }
    const setList = () => (songs ? songs.set.map(id => songs.songs.find(s => s.id === id)).filter(Boolean) : []);
    const titled = s => { const t = OEI18n.t(`dyn.stage.song.${s.id}`); return t === s.title ? s.title : `${s.title} · ${t}`; };
    const cache = new Map();
    function render(s, part) {
      const rate = A.tunes ? 22050 : 44100, key = `${s.id}:${part}:${on ? on.crowd : 0}@${rate}`;
      if (!cache.has(key)) cache.set(key, OEMusic.song(Object.assign(OEKaraoke.score(s), { style: s.style, band: 'band', part: part === 'mix' ? null : part, guide: part === 'mix' ? 0.75 : 1, applause: part === 'lead' ? 0 : on ? on.crowd : 60 }), rate));
      return cache.get(key);
    }
    function next() {
      if (!on || !songs) { if (on) o.ui.say(OEI18n.t('busk.say.wait')); return; }
      const L = setList(), s = L[on.i];
      if (!s) return bow();
      on.phase = 'cue'; on.t = 0; on.pick = s;
      o.ui.head(OEI18n.t('live.song', { n: on.i + 1, of: L.length }), titled(s)); o.ui.say(OEI18n.t(on.i ? 'live.say.mc' : 'live.say.first')); o.ui.buttons([]);
      const parts = A.tunes ? ['mix'] : ['backing', 'lead'];
      Promise.all(parts.map(p => render(s, p))).catch(e => { console.warn('live: the song was not rendered', e); return null; }).then(bufs => { if (on && on.phase === 'cue' && on.pick === s) play(s, bufs); });
      // (the next one written while this one plays)
      if (L[on.i + 1]) setTimeout(() => { if (on) parts.forEach(p => render(L[on.i + 1] || s, p).catch(() => null)); }, 4000);
    }
    function uiMake() {
      if (ui) return ui;
      const el = document.createElement('div'); el.className = 'g-karaoke g-live'; el.id = 'g-live'; el.hidden = true;
      el.innerHTML = `
        <div class="gk-top"><span class="eyebrow" id="gl-song"></span><i class="gk-time"><b id="gl-time"></b></i></div>
        <div class="gk-lane" id="gl-lane" aria-hidden="true"><span class="gk-ring"></span><div class="gk-marks"></div></div>
        <div class="gk-words" aria-live="off"><p class="gk-jp" id="gl-jp" lang="ja"></p><p class="gk-tr" id="gl-tr"></p></div>`;
      o.stage.appendChild(el);
      const $ = id => el.querySelector('#' + id);
      ui = { el, $, lane: P.lane($('gl-lane')) };
      el.addEventListener('pointerdown', e => { if (on && on.song && on.phase === 'song') { e.preventDefault(); if (A.start) A.start(); press(e.timeStamp); } });
      return ui;
    }
    function play(s, bufs) {
      const L = OEKaraoke.lines(s), sc = OEKaraoke.score(s);
      const S = { s, sc, lines: L, notes: L.flatMap(l => l.notes), T: -0.3, line: -1, hits: 0, credit: 0, end: OEMusic.beatTime(sc, sc.bars * 4) + 2.6, src: [], tune: null, t0: 0, lead: null, lastHit: -9, pulse: 0 };
      on.song = S; on.phase = 'song'; on.t = 0; on.kind = null;
      try {
        if (bufs && A.tunes && A.tune && A.tuneWav) { const b = bufs[0]; S.tune = A.tune(A.tuneWav([b.getChannelData(0), b.getChannelData(1)], b.sampleRate, 0.9)); }
        else if (bufs && A.ctx && A.musicBus) {
          const c = A.ctx; S.t0 = c.currentTime + 0.12; S.T = -0.12;
          bufs.forEach((b, i) => { const g = c.createGain(); g.gain.value = (i ? 0.3 : 0.9) * A.RECORD; const src = c.createBufferSource(); src.buffer = b; src.connect(g); g.connect(A.musicBus()); src.start(S.t0); S.src.push({ src, g }); if (i) S.lead = g; });
        }
      } catch (e) { console.warn('live: the song could not be played', e); }
      uiMake(); ui.el.hidden = false; ui.$('gl-song').textContent = titled(s); ui.lane.set(S.notes);
      o.ui.say(''); o.ui.head('', '');
      o.ui.buttons([{ label: OEI18n.t('busk.btn.sing'), key: o.touch ? null : 'E', primary: true, act: () => press(0) }]);
      o.stage.classList.add('stage-on');
    }
    function clock() {
      const S = on.song;
      if (S.src.length && A.ctx && A.ctx.state === 'running') return A.ctx.currentTime - S.t0;
      if (S.tune && S.tune.el && !S.tune.el.paused) return S.tune.el.currentTime;
      return null;
    }
    function press(at) {
      const S = on && on.song; if (!S || on.phase !== 'song') return null;
      const b = P.book(), j = P.judge(S.notes, P.pressAt(P.songNow(S, A), at, b.lean));
      if (!j) return null;
      j.n.got = j.k; S.credit += j.k; S.hits++; S.lastHit = S.T; S.pulse = Math.max(S.pulse, j.k);
      on.warm = Math.min(1, on.warm + 0.03 * j.k); b.lean = P.learn(b.lean, j.dt);
      ui.lane.hit(j.k, j.n);
      if (S.lead && A.ctx) S.lead.gain.setTargetAtTime((j.k === 1 ? 1 : 0.75) * A.RECORD, A.ctx.currentTime, 0.015);
      return { dt: j.dt, k: j.k };
    }
    function songEnd() {
      const S = on.song;
      try { for (const x of S.src) { x.g.gain.setTargetAtTime(0, A.ctx.currentTime, 0.3); x.src.stop(A.ctx.currentTime + 1.5); } if (S.tune) S.tune.stop(1); } catch (e) { /* the context closed */ }
      o.stage.classList.remove('stage-on'); if (ui) { ui.el.hidden = true; ui.lane.clear(); }
      on.credit += S.credit; on.n += S.notes.length; on.song = null; on.i++;
      on.phase = 'mc'; on.t = 0;
      const L = setList();
      if (on.i >= L.length) { bow(); return; }
      o.ui.head(OEI18n.t('live.name'), ''); o.ui.say(OEI18n.t(`dyn.live.between.${on.i}`));
      o.ui.buttons([{ label: OEI18n.t('live.btn.next'), key: 'E', primary: true, act: () => next() }]);
    }
    function bow() {
      on.phase = 'bow'; on.t = 0;
      const b = P.book(), k = on.n ? on.credit / on.n : 0, before = b.fans;
      b.live.played++; b.live.best = Math.max(b.live.best, +k.toFixed(3));
      b.fans = Math.min(P.CAP_LIVE, b.fans + Math.round(on.crowd * 0.8 + 260 * k));
      const yen = 2000 + on.crowd * 30; // (the door's share for an open slot: a little, as a small room pays)
      const PU = o.purse && o.purse(); if (PU && PU.earn) { PU.show && PU.show({ which: 'cash' }); PU.earn(yen, 'live'); }
      b.earned = (b.earned || 0) + yen;
      const img = on.shots[1] || on.shots[0] || null;
      const c = o.clock ? o.clock() : null;
      if (c) b.screen = { img, night: P.nightOf(c), shown: 0, at: c.min, crowd: on.crowd }; // (the big screens show it from this evening on: voice.js `stage`)
      P.save();
      const F = o.feed && o.feed(); if (F && img) F.add({ img, subj: 'live', at: c ? c.min : 0, sky: 'clear', night: true, kind: 'clip' });
      const V = o.voice && o.voice(); if (V && V.stage) V.stage(b.screen); if (V && V.event) V.event('live');
      on.last = { k: +k.toFixed(3), fans: b.fans - before, yen, crowd: on.crowd, shots: on.shots.length };
      o.ui.head(OEI18n.t('live.name'), OEI18n.t('busk.fans', { n: b.fans }));
      o.ui.say(OEI18n.t('live.say.end', { n: b.fans - before, yen: `¥${yen.toLocaleString('en')}` }));
      o.ui.buttons([{ label: OEI18n.t('live.btn.out'), key: 'E', primary: true, act: leave }]);
      if (A.toy) A.toy('clap', 1);
    }
    function leave() {
      if (!on) return;
      if (on.song) { on.i = 99; songEnd(); }
      on.phase = 'leave'; on.t = 0; o.ui.fade(true); o.ui.buttons([]); o.ui.say('');
      if (ui) ui.el.hidden = true;
    }
    function out() {
      on = null; o.ui.fade(false); o.ui.mode(false);
      if (o.done) o.done();
    }

    // ---------------------------------------------------------------- each frame
    function update(dt, k) {
      night(k);
      if (!on) return;
      on.t += dt;
      if (on.phase === 'enter' && on.t > 0.6) inside();
      if (on.phase === 'leave' && on.t > 0.5) { out(); return; }
      if (!room || on.phase === 'enter') return;
      const S = on.song, L = setList();
      let beat = on.t * 1.6, energy = 0.25 + on.i * 0.15 + on.warm * 0.4, move = 'step', sing = 0;
      if (S && on.phase === 'song') {
        S.T += dt;
        const c = clock(); if (c != null && Math.abs(c - S.T) > 0.04) S.T = c;
        S.atMs = performance.now();
        beat = (S.T - OEMusic.beatTime(S.sc, 0)) / (60 / S.sc.bpm);
        let li = -1; for (let i = 0; i < S.lines.length; i++) if (S.T >= S.lines[i].t0 - 0.9) li = i;
        if (li !== S.line) { S.line = li; words(); if ((on.i === 0 && li === 2) || (on.i === 2 && li === 4) || (on.i === 1 && li === 5)) on.wantShot = true; }
        ui.lane.draw(S.T); ui.$('gl-time').style.transform = `scaleX(${clamp(S.T / S.end, 0, 1)})`;
        S.pulse = Math.max(0, S.pulse - dt * 2.5);
        if (S.lead && A.ctx && S.T - S.lastHit > 0.7) S.lead.gain.setTargetAtTime(0.3 * A.RECORD, A.ctx.currentTime, 0.25);
        const lastBar = S.T > S.lines[S.lines.length - 1].t1;
        move = lastBar ? 'wave' : S.line < 0 ? 'step' : ['step', 'step', 'point', 'point', 'heart', 'wave'][S.line] || 'step';
        energy = clamp(0.45 + on.i * 0.2 + on.warm * 0.5, 0, 1);
        sing = S.lines.some(l => S.T >= l.t0 - 0.2 && S.T <= l.t1 - 0.3) ? 1 : 0;
        if (S.T > S.end) songEnd();
      } else if (on.phase === 'bow') { move = on.t < 2.5 ? 'bow' : 'wave'; energy = 1; beat = on.t * 2; }
      else if (on.phase === 'wings' || on.phase === 'cue') move = 'step';
      // you: in the wings before the first song, on your mark after
      const at = on.phase === 'wings' || (on.phase === 'cue' && on.i === 0) ? new THREE.Vector3(2.5, STAGE_H, STAGE_Z - 1.3) : new THREE.Vector3(SPOT.x, STAGE_H, SPOT.z); // (in the wings: stage right, before the amp stack)
      if (room.me && player.rig && player.rig.root && room.me.src !== player.rig.root) figure(); // (yours swapped while you were down here: copied again, as the busk does)
      if (room.me) room.posed = (room.posed || 0) + 1; // (counted: danced in the drawn frame only, and a check waits for one)
      const dz = room.me ? P.dance(room.me, at, on.phase === 'wings' ? -Math.PI / 2 : 0, on.phase === 'wings' || (on.phase === 'cue' && on.i === 0) ? 'step' : move, beat, on.phase === 'wings' ? 0.2 : energy) : null;
      // the light: the back light and the beams in the song's colour, on the beat; the room's sticks in yours
      const b = P.book(), mine = b.colour || COLOURS.sky, onBeat = Math.pow(Math.max(0, Math.cos(((beat % 1) + 1) % 1 * Math.PI * 2)), 6), pulse = S ? S.pulse : 0;
      const bar = Math.floor(beat / 8), hues = [mine, '#ff7ab8', '#9d7bff', '#ffb36b'], hc = new THREE.Color(S || on.phase === 'bow' ? hues[((bar % 4) + 4) % 4] : '#40304a');
      room.back.color.copy(hc); room.back.intensity = (S ? 40 : 14) + onBeat * 50 * energy + pulse * 30;
      room.front.intensity = on.phase === 'wings' ? 6 : 34 + pulse * 10;
      room.roomL.color.copy(new THREE.Color(mine)); room.roomL.intensity = 0.8 + onBeat * 1.6 * energy;
      room.logoM.emissiveIntensity = 1.0 + onBeat * 0.8;
      for (const h of room.heads) {
        const sw = Math.sin(beat * Math.PI / 4 + h.ph) * 0.45 * (S ? 1 : 0.3);
        h.head.rotation.set(h.side ? -0.9 + 0.2 * Math.sin(beat * 0.25 + h.ph) : 0.55, 0, sw);
        h.bm.color.copy(hc); h.bm.opacity = (S || on.phase === 'bow' ? 0.13 + onBeat * 0.12 * energy : 0.05);
        h.lens.material.emissive.copy(hc);
      }
      room.desk.material.emissiveIntensity = 0.5 + 0.3 * Math.sin(on.t * 3);
      crowdStep(beat, on.phase === 'wings' ? 0.1 : energy, mine, dz && dz.clap);
      // the camera: a shot for each phase, cut on the bar lines in a song
      const want = shot(S);
      if (!on.cam) on.cam = { pos: want.pos.clone(), look: want.look.clone() };
      const kk = want.cut ? 1 : Math.min(1, dt * 2.4);
      on.cam.pos.lerp(want.pos, kk); on.cam.look.lerp(want.look, kk);
    }
    function words() {
      const S = on.song, i = S.line;
      const jp = i >= 0 ? S.lines[i].notes.map(n => n.w).join('') : '', tr = i >= 0 ? OEI18n.t(`dyn.stage.song.${S.s.id}.${i}`) : '';
      ui.$('gl-jp').textContent = jp; ui.$('gl-tr').textContent = tr === jp ? '' : tr;
    }
    let tall = false;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function shot(S) {
      const me = V(SPOT.x, STAGE_H + 1.35, SPOT.z), back = tall ? 1.2 : 0;
      if (on.phase === 'wings' || (on.phase === 'cue' && on.i === 0)) return { pos: V(4.5, STAGE_H + 1.65, STAGE_Z - 2.0 - back * 0.3), look: V(-0.8, 1.3, STAGE_Z + 2.6) }; // (from the wing, past you, the room beyond the stage's edge)
      if (on.phase === 'bow') return { pos: V(0, STAGE_H + 1.5, STAGE_Z - 3.2), look: V(0, 1.3, 2.5) };
      if (!S) return { pos: V(0, 2.4, 3.6 + back * 0.4), look: V(0, 1.5, STAGE_Z - 1.5) };
      const bars2 = Math.floor(Math.max(0, (S.T - OEMusic.beatTime(S.sc, 0)) / (60 / S.sc.bpm)) / 8);
      const kind = ['crowd', 'close', 'rev', 'side', 'crowd', 'wide', 'rev', 'close'][(bars2 + on.i * 3) % 8];
      const cut = kind !== on.kind; on.kind = kind;
      const drift = ((S.T % 6) / 6) * 0.3;
      switch (kind) {
        case 'crowd': return { pos: V(-1.2 + drift, 2.5, 2.4 + back), look: V(SPOT.x, STAGE_H + 1.1, SPOT.z), cut }; // (from the back over the room's sticks)
        case 'close': return { pos: V(SPOT.x + 0.9 - drift, STAGE_H + 1.45, SPOT.z + 1.55), look: me, cut }; // (from the stage's lip, never back into the front row: on a tall screen the wider lens takes the room)
        case 'rev': return { pos: V(SPOT.x - 0.6, STAGE_H + 1.75, SPOT.z - 1.6 - back * 0.3), look: V(0, 1.4, 1.5), cut }; // (from behind you, over the stage, to the room: the shot of the night)
        case 'side': return { pos: V(2.3, STAGE_H + 1.55, SPOT.z + 1.1), look: V(SPOT.x - 0.4, STAGE_H + 1.25, SPOT.z - 0.2), cut }; // (on the stage, past the monitors, not through them)
        default: return { pos: V(3.4 - drift, 3.0, 3.8 + back), look: V(0, 1.2, STAGE_Z - 1.2), cut };
      }
    }
    function overlay(renderer, cam) {
      if (!on || !room || on.phase === 'enter') return;
      tall = cam.aspect < 1;
      const C = room.cam; C.fov = tall ? 70 : 52; C.aspect = cam.aspect; C.near = 0.05; C.updateProjectionMatrix();
      C.position.copy(on.cam.pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
      if (on.wantShot) { // (the clip's picture: taken from the frame just drawn, while it is still in the canvas)
        on.wantShot = false;
        try { const src = renderer.domElement, c = document.createElement('canvas'); c.width = 384; c.height = 216; const ar = src.width / src.height, tw = ar > 16 / 9 ? src.height * 16 / 9 : src.width, th = tw * 9 / 16; c.getContext('2d').drawImage(src, (src.width - tw) / 2, (src.height - th) / 2, tw, th, 0, 0, 384, 216); on.shots.push(c.toDataURL('image/jpeg', 0.78)); } catch (e) { /* tainted or lost */ }
      }
    }
    function key(code, down) {
      if (!on || !down) return true;
      if (on.phase === 'song') { if (['KeyE', 'Space', 'Enter', 'KeyJ', 'KeyF'].includes(code)) press(stamp); return true; }
      return false;
    }
    function letGo() {
      if (on && on.song) { try { for (const x of on.song.src) x.src.stop(); if (on.song.tune) on.song.tune.stop(0); } catch (e) { /* gone */ } }
      if (room && room.envRT) room.envRT.dispose();
      if (room) { room.s.traverse(m => { if (m.isMesh || m.isPoints) { m.geometry.dispose(); for (const q of [].concat(m.material)) { if (q.map && q.map.isCanvasTexture) q.map.dispose(); if (q.emissiveMap && q.emissiveMap.isCanvasTexture) q.emissiveMap.dispose(); q.dispose(); } } }); room = null; }
      if (ui) ui.el.hidden = true;
      ext = null; on = null;
    }
    return {
      exterior, near, enter, leave, update, overlay, key, letGo, press, next,
      get on() { return !!on; }, get covers() { return !!on && !!room && on.phase !== 'enter'; }, get phase() { return on ? on.phase : null; },
      get song() { const S = on && on.song; return S ? { id: S.s.id, T: S.T, line: S.line, hits: S.hits, n: S.notes.length, end: S.end, audio: S.src.length ? 'buffer' : S.tune ? 'tune' : null, next: P.next(S.notes, P.songNow(S, A)), ahead: P.ahead(S.notes, P.songNow(S, A)) } : null; },
      get last() { return on ? on.last : null; }, get state() { return on ? { phase: on.phase, i: on.i, crowd: on.crowd, shots: on.shots.length, warm: on.warm, figure: !!(room && room.me && room.me.ok), last: on.last || null } : null; },
      get room() { return room; }, get ext() { return ext; },
      street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null), price: 0, COLOURS,
    };
  }
  return { create, COLOURS };
})();
