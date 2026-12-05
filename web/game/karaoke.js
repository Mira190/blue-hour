// A karaoke box on Center Gai, on the walk (docs/PASTIMES.md): a narrow door with a lit stair behind its glass and a
// sign that hangs out over the street, and up the stair a small room of your own for half an hour: the screen, the
// tablet you choose a song on, a tambourine, a mic, and a window on the street's neon.
//
//   - The room is a scene of this module's, as the game centre's is (arcade.js): when you go up, the street fades and
//     the room is drawn in its place (`covers`), with its own lights; the city is not drawn under it.
//   - The songs are this game's own (web/assets/pastimes/songs.json): their words in Japanese on the screen, a line under
//     them in the page's language, and their music written on an offline context by the score's own voices (music.js
//     song()) when you choose one. A desktop plays it on the audio thread (a buffer on the music's bus); a phone as its
//     tune (audio.js tune: the system's player, docs/SOUND.md "A phone's music").
//   - You sing by keeping time: each sung note is a mark that comes to the ring, and a press (E, Space, or a tap
//     anywhere on a phone) on it sings it. Late or early is still sung, only less bright; a note let go is just let go.
//     Nothing fails and nothing stops the song. Your figure (a copy of the one you walk as) holds the mic to its mouth,
//     sways on the beat and shakes the tambourine; the room's light pulses with the beat and warms with each note sung.
//   - At the end a score, as the machines give one, out of a hundred and never under sixty, and a line said warmly.
//
//   create({ W, player, A, stage, renderer, touch, purse, ui: { say, buttons, head, fade, mode }, done(), rain() })
//   OEKaraoke.score(song) -> the score music.js renders; OEKaraoke.lines(song) -> each line's notes on the song's clock
'use strict';
window.OEKaraoke = (function () {
  const KEY = 'bh.karaoke.v1';
  const PRICE = 550;                       // half an hour and a drink, a weekday evening's price for one
  const IN = 0.16, NEAR = 0.32;            // a press within IN of a note sings it; within NEAR, softly
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tex = (w, h, fn, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    t.userData.canvas = c;
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.6, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k });
  const JP = '"Hiragino Sans","Noto Sans JP","Yu Gothic","Noto Sans CJK JP",sans-serif', LAT = '"Zalando Sans Expanded","Michroma","Public Sans",sans-serif';

  // ------------------------------------------------------------------ a song on its own clock (music.js beatTime)
  function score(s) {
    const chords = [], notes = [];
    let bar = 0;
    for (const c of s.intro) { const [a, q] = c.split(':'); chords.push([bar++, +a, q]); }
    s.lines.forEach((l, i) => {
      l.chords.forEach((c, j) => { const [a, q] = c.split(':'); chords.push([bar + j, +a, q]); });
      for (const [w, b, n, p] of l.segs) notes.push([bar * 4 + b, p, n]);
      bar += 2;
    });
    for (const c of s.outro) { const [a, q] = c.split(':'); chords.push([bar++, +a, q]); }
    return { bpm: s.bpm, root: s.root, style: s.style, swing: s.swing, bars: bar, chords, notes };
  }
  function lines(s) {
    const S = score(s), T = b => OEMusic.beatTime(S, b);
    return s.lines.map((l, i) => {
      const b0 = (s.intro.length + i * 2) * 4;
      return { i, t0: T(b0), t1: T(b0 + 8), notes: l.segs.map(([w, b, n]) => ({ w, t: T(b0 + b), t1: T(b0 + b + n), got: 0 })) };
    });
  }

  // a room's light as its surfaces see it reflected (metal, glaze, vinyl): a dark box with a few soft panels of the room's
  // own colours, prefiltered once when the room is made, by the world's own generator (world.js pmrem, whose blur target
  // is let go once a map is made: envSpare, tools/pmrem_check.py). Each panel: [colour, strength, the way it lies]
  function env(P, panels) {
    if (!P || !P.gen) return null;
    try {
      const sc = new THREE.Scene(), box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: 0x0b0a0e, side: THREE.BackSide }));
      sc.add(box);
      for (const [c, k, d] of panels) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
        const v = new THREE.Vector3(...d).normalize(); m.position.copy(v).multiplyScalar(4.6); m.lookAt(0, 0, 0); sc.add(m);
      }
      const rt = P.gen.fromScene(sc, 0.04);
      if (P.spare) P.spare(rt);
      sc.traverse(m => m.isMesh && (m.geometry.dispose(), m.material.dispose()));
      return rt;
    } catch (e) { return null; }
  }
  function create(o) {
    const { player, A } = o;
    let ext = null, room = null, on = null, songs = null, loading = false;
    const book = load();
    function load() {
      let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      return Object.assign({ best: {}, sung: 0 }, s && typeof s === 'object' ? s : {});
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* kept for this page */ } }
    function fetchSongs() {
      if (songs || loading) return; loading = true;
      fetch('assets/pastimes/songs.json').then(r => r.json()).then(d => { songs = d.songs; }).catch(e => console.warn('The karaoke box has no songs:', e)).finally(() => { loading = false; });
    }

    // ---------------------------------------------------------------- the door on the street (in the city's scene)
    // at: the door's middle on the front, a map point; n: out of the wall; d: along it; z: the street there
    function exterior(root, at, n, d, z, W) {
      fetchSongs();
      const g = new THREE.Group(); g.name = 'karaoke_door'; g.position.copy(W(at[0] + n[0] * 0.02, at[1] + n[1] * 0.02, z)); g.rotation.y = Math.atan2(n[0], -n[1]); root.add(g);
      const steel = std(0x1d1f24, 0.45, 0.7), dark = std(0x121318, 0.8);
      const DW = 0.96, DH = 2.15;
      // the stair seen up through the glass: a narrow flight lit from above, its nosings catching the light
      const stair = tex(256, 512, (c, w, h) => {
        const vx = w * 0.5, vy = h * 0.16;
        const wall = c.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#fff1d6'); wall.addColorStop(0.45, '#e9c99a'); wall.addColorStop(1, '#6e5440');
        c.fillStyle = wall; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(70,40,30,0.22)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(vx - 40, vy); c.lineTo(vx - 40, vy + 70); c.lineTo(0, h); c.fill(); // (the left wall, a shade darker)
        for (let i = 0; i < 16; i++) { // the steps, each a tread and a riser, closer together as they rise
          const k = Math.pow(i / 16, 0.6), y = h - k * (h - vy - 60), x0 = (w * 0.04) + k * (vx - 40 - w * 0.04), x1 = w - (w * 0.04) - k * (w - vx - 40 - w * 0.04);
          const th = 26 * (1 - k * 0.8);
          c.fillStyle = '#3c2a22'; c.fillRect(x0, y - th, x1 - x0, th);
          c.fillStyle = '#d8b07a'; c.fillRect(x0, y - th, x1 - x0, Math.max(1.5, 4 * (1 - k)));
        }
        c.fillStyle = 'rgba(255,245,220,0.9)'; c.fillRect(vx - 34, vy - 30, 68, 34); // the landing's light
        c.fillStyle = '#ff6fb5'; c.fillRect(w * 0.7, h * 0.42, 34, 48); c.fillStyle = '#5fd2ff'; c.fillRect(w * 0.7, h * 0.52, 34, 40); // posters on the stair's wall
        c.strokeStyle = 'rgba(40,30,25,0.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.86, h); c.lineTo(vx + 36, vy + 40); c.stroke(); // the handrail
      });
      const glassM = new THREE.MeshStandardMaterial({ map: stair, emissiveMap: stair, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.12, metalness: 0 });
      mesh(box(DW + 0.16, 0.1, 0.12), steel, 0, DH + 0.05, 0, g);
      for (const sx of [-1, 1]) mesh(box(0.08, DH, 0.12), steel, sx * (DW / 2 + 0.04), DH / 2, 0, g);
      const leaf = new THREE.Group(); leaf.name = 'karaoke_leaf'; g.add(leaf);
      mesh(box(DW, DH, 0.02), glassM, 0, DH / 2, -0.01, leaf);
      mesh(box(0.035, DH, 0.04), steel, -DW / 2 + 0.03, DH / 2, 0, leaf); mesh(box(0.035, DH, 0.04), steel, DW / 2 - 0.03, DH / 2, 0, leaf);
      mesh(box(DW, 0.06, 0.04), steel, 0, 0.03, 0, leaf); mesh(box(DW, 0.05, 0.04), steel, 0, DH - 0.03, 0, leaf);
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), std(0xb8bcc4, 0.25, 1), DW / 2 - 0.11, 1.05, 0.05, leaf); // the pull
      // over the door, its name in light
      const fascia = tex(1024, 160, (c, w, h) => {
        c.fillStyle = '#100c1a'; c.fillRect(0, 0, w, h);
        c.textBaseline = 'middle'; c.shadowColor = '#ff5fa8'; c.shadowBlur = 22; c.fillStyle = '#ffd6ea'; c.font = `700 88px ${JP}`; c.fillText('カラオケ', 34, h / 2 + 4);
        c.shadowColor = '#ffcf7a'; c.fillStyle = '#fff2d4'; c.font = `600 70px ${JP}`; c.fillText('月あかり', 440, h / 2 + 4);
        c.shadowBlur = 10; c.fillStyle = '#9fe6ff'; c.shadowColor = '#41c8ff'; c.font = `600 30px ${LAT}`; c.textAlign = 'right'; c.fillText('KARAOKE 3F', w - 34, h / 2 + 2);
      });
      const fasc = mesh(box(1.7, 0.27, 0.1), [steel, steel, steel, steel, new THREE.MeshStandardMaterial({ map: fascia, emissiveMap: fascia, emissive: 0xffffff, emissiveIntensity: 1 }), steel], 0, DH + 0.3, 0.06, g);
      // the sign that hangs out over the street, read from along it: a crescent, the word in pink, the floor
      const sode = tex(160, 640, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#171230'); gr.addColorStop(1, '#0b0a16'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ffcf7a'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#fff1c9'; c.shadowColor = '#ffcf7a'; c.shadowBlur = 16; c.beginPath(); c.arc(w / 2, 62, 30, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#171230'; c.shadowBlur = 0; c.beginPath(); c.arc(w / 2 + 13, 54, 27, 0, Math.PI * 2); c.fill(); // (the crescent: a disc with a disc taken out)
        c.shadowColor = '#ff4fa0'; c.shadowBlur = 24; c.fillStyle = '#ffd3ea'; c.font = `800 92px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        ['カ', 'ラ', 'オ', 'ケ'].forEach((k, i) => c.fillText(k, w / 2, 160 + i * 98));
        c.shadowColor = '#41c8ff'; c.fillStyle = '#c9f2ff'; c.font = `700 40px ${LAT}`; c.fillText('3F', w / 2, h - 46);
      });
      const signM = new THREE.MeshStandardMaterial({ map: sode, emissiveMap: sode, emissive: 0xffffff, emissiveIntensity: 1 });
      const sign = new THREE.Group(); sign.position.set(-DW / 2 - 0.45, 3.1, 0.4); g.add(sign);
      mesh(box(0.16, 2.2, 0.62), [signM, signM, dark, dark, steel, steel], 0, 1.1, 0, sign); // (its two faces, ±x, read from along the street; its edge out from the wall)
      for (const y of [0.25, 1.95]) mesh(box(0.04, 0.04, 0.12), steel, 0, y, -0.35, sign);
      // the stand on the paving, chalked: the price, a drink with it, one person welcome
      const board = tex(256, 384, (c, w, h) => {
        c.fillStyle = '#1f2a24'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a44'; c.lineWidth = 14; c.strokeRect(0, 0, w, h);
        c.fillStyle = 'rgba(245,240,226,0.92)'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `700 40px ${JP}`; c.fillText('30分', w / 2, 70); c.font = `800 62px ${LAT}`; c.fillText('¥550', w / 2, 140);
        c.font = `600 28px ${JP}`; c.fillText('ワンドリンク付', w / 2, 210);
        c.fillStyle = '#ffc6dd'; c.font = `700 30px ${JP}`; c.fillText('おひとり様', w / 2, 278); c.fillText('歓迎', w / 2, 318);
      });
      const easel = new THREE.Group(); easel.position.set(DW / 2 + 0.55, 0, 0.45); easel.rotation.y = -0.35; g.add(easel);
      const bm = std(0x6b4a2e, 0.7), face = new THREE.MeshStandardMaterial({ map: board, roughness: 0.95 });
      for (const s of [1, -1]) { const p = mesh(box(0.46, 0.7, 0.025), [bm, bm, bm, bm, s > 0 ? face : bm, s > 0 ? bm : face], 0, 0.36, s * 0.12, easel); p.rotation.x = -s * 0.17; }
      // the pool of the door's light on the paving
      const pc = tex(128, 128, c => { const r = c.createRadialGradient(64, 20, 4, 64, 20, 110); r.addColorStop(0, 'rgba(255,220,190,0.9)'); r.addColorStop(1, 'rgba(255,220,190,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
      const pool = mesh(new THREE.PlaneGeometry(2.2, 1.8), new THREE.MeshBasicMaterial({ map: pc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), 0, 0.03, 0.9, g); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1;
      ext = { g, at, n, d, z, glassM, fasc, signM, pool, leaf };
      return g;
    }
    function near(x, y, z) {
      if (!ext || on) return false;
      const rx = x - ext.at[0], ry = y - ext.at[1], out = rx * ext.n[0] + ry * ext.n[1], along = rx * ext.d[0] + ry * ext.d[1];
      return out > 0 && out < 2 && Math.abs(along) < 0.9 && Math.abs(z - ext.z) < 1.2;
    }
    function night(k) {
      if (!ext) return;
      ext.glassM.emissiveIntensity = 0.3 + k * 0.6; ext.fasc.material[4].emissiveIntensity = 0.55 + k * 0.95; ext.signM.emissiveIntensity = 0.5 + k * 1.0; ext.pool.material.opacity = k * 0.35;
    }

    // ---------------------------------------------------------------- the room (a scene of its own; metres, y up)
    // 2.6 m wide (x), 3.2 m deep (z, the door at 0 and the screen at -3.2), 2.4 m high
    const RW = 2.6, RD = 3.2, RH = 2.4;
    const SING = { x: -0.25, z: -1.95, face: 0.35 };   // where you stand to sing: before the screen, turned a little to the room
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x05040a);
      const hemi = new THREE.HemisphereLight(0xc9c0e8, 0x3a2028, 0.75); s.add(hemi);
      const envRT = env(o.pmrem && o.pmrem(), [[0x7a5cff, 2.2, [-1, 1, 0]], [0xff5fa8, 1.8, [1, 1, 0]], [0x9fb8ff, 2.5, [0, 0.3, -1]], [0xffe2bc, 3, [0, 1, 0.3]]]);
      if (envRT) s.environment = envRT.texture;
      const fill = new THREE.PointLight(0xffd2b0, 1.4, 4, 1.8); fill.position.set(0.9, 1.7, -0.5); s.add(fill); // (the sofa's side: a warm fill on faces turned to the room)
      const cam = new THREE.PerspectiveCamera(50, 1, 0.03, 30);
      // the walls: a printed paper of fine stripes, charcoal on charcoal (its only change of tone is the print's)
      const paper = tex(256, 256, (c, w, h) => { c.fillStyle = '#26232c'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { c.fillStyle = x % 32 === 0 ? '#2e2a35' : '#29262f'; c.fillRect(x, 0, 2, h); } }, [6, 3]);
      const wallM = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.85 });
      const wall = (w, h, x, y, z, ry) => { const m = mesh(new THREE.PlaneGeometry(w, h), wallM, x, y, z, s); m.rotation.y = ry; return m; };
      wall(RW, RH, 0, RH / 2, -RD, 0); wall(RD, RH, -RW / 2, RH / 2, -RD / 2, Math.PI / 2); wall(RD, RH, RW / 2, RH / 2, -RD / 2, -Math.PI / 2); wall(RW, RH, 0, RH / 2, 0, Math.PI);
      // the carpet: a dark ground with a small regular figure, low in contrast
      const carpet = tex(128, 128, (c, w, h) => { c.fillStyle = '#16151f'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e1c2a'; for (let y = 8; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 8; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } }, [8, 10]);
      const floor = mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }), 0, 0, -RD / 2, s); floor.rotation.x = -Math.PI / 2;
      const ceil = mesh(new THREE.PlaneGeometry(RW, RD), std(0x0d0c12, 0.9), 0, RH, -RD / 2, s); ceil.rotation.x = Math.PI / 2;
      // the cove round the ceiling: a strip of light behind a lip, its colour the room's (pulsed with the song)
      const coveM = glow(0x7a5cff, 1.4);
      for (const [w, x, z, ry] of [[RW - 0.1, 0, -RD + 0.06, 0], [RW - 0.1, 0, -0.06, 0], [RD - 0.1, -RW / 2 + 0.06, -RD / 2, Math.PI / 2], [RD - 0.1, RW / 2 - 0.06, -RD / 2, Math.PI / 2]]) {
        const c = mesh(box(w, 0.025, 0.025), coveM, x, RH - 0.09, z, s); c.rotation.y = ry;
        const lip = mesh(box(w, 0.08, 0.02), std(0x0d0c12, 0.8), x + (ry ? Math.sign(x) * -0.05 : 0), RH - 0.12, z + (ry ? 0 : Math.sign(z + RD / 2) * -0.05 || 0.05), s); lip.rotation.y = ry;
      }
      const coveL = [new THREE.PointLight(0x7a5cff, 3, 5, 1.5), new THREE.PointLight(0xff5fa8, 2.4, 5, 1.5)];
      coveL[0].position.set(-0.9, RH - 0.25, -2.6); coveL[1].position.set(0.9, RH - 0.25, -0.7); coveL.forEach(l => s.add(l));
      // two downlights, warm, over the table
      const downM = glow(0xfff0d8, 2);
      for (const z of [-1.1, -2.2]) { mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 20), downM, 0.55, RH - 0.005, z, s); }
      const down = new THREE.SpotLight(0xffe2bc, 7, 5, 0.75, 0.6, 1.6); down.position.set(0.55, RH - 0.02, -1.6); down.target.position.set(0.55, 0, -1.6); s.add(down, down.target);
      // the sofa: an L of burgundy vinyl, buttoned in channels, down the right wall and across the door's
      const vinyl = tex(256, 256, (c, w, h) => {
        c.fillStyle = '#5a1826'; c.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 64) { const g2 = c.createLinearGradient(x, 0, x + 64, 0); g2.addColorStop(0, 'rgba(0,0,0,0.28)'); g2.addColorStop(0.15, 'rgba(255,255,255,0.05)'); g2.addColorStop(0.5, 'rgba(255,255,255,0.08)'); g2.addColorStop(0.85, 'rgba(255,255,255,0.03)'); g2.addColorStop(1, 'rgba(0,0,0,0.3)'); c.fillStyle = g2; c.fillRect(x, 0, 64, h); }
        c.fillStyle = 'rgba(0,0,0,0.45)'; for (let x = 0; x < w; x += 64) for (let y = 32; y < h; y += 64) { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); }
      }, [3, 1]);
      const sofaM = new THREE.MeshStandardMaterial({ map: vinyl, roughness: 0.42, metalness: 0.0 }), baseM = std(0x15121a, 0.6);
      const sofa = (len, x, z, ry) => {
        const g2 = new THREE.Group(); g2.position.set(x, 0, z); g2.rotation.y = ry; s.add(g2);
        mesh(box(len, 0.32, 0.56), baseM, 0, 0.16, 0, g2);
        mesh(new THREE.BoxGeometry(len, 0.12, 0.56, 1, 1, 1), sofaM, 0, 0.38, 0, g2);
        const back = mesh(box(len, 0.58, 0.14), sofaM, 0, 0.71, -0.25, g2); back.rotation.x = -0.08;
      };
      sofa(RD - 0.7, RW / 2 - 0.3, -RD / 2 - 0.15, -Math.PI / 2); sofa(1.5, 0.35, -0.3, Math.PI);
      // the table: dark lacquer with a soft sheen, and what is on it
      const table = new THREE.Group(); table.position.set(0.5, 0, -1.6); s.add(table);
      const lacq = std(0x1b1412, 0.28, 0.05);
      mesh(box(0.62, 0.035, 1.25), lacq, 0, 0.44, 0, table);
      mesh(box(0.54, 0.4, 1.12), std(0x120e0d, 0.7), 0, 0.21, 0, table);
      // the tablet: the songs, lit
      const tabScreen = tex(512, 340, () => {});
      const tablet = new THREE.Group(); tablet.position.set(-0.08, 0.465, -0.15); tablet.rotation.y = 0.18; table.add(tablet);
      mesh(box(0.26, 0.012, 0.18), std(0x0e0f12, 0.3, 0.3), 0, 0, 0, tablet);
      const tabM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tabScreen, emissiveIntensity: 0.9, roughness: 0.2 });
      const tabFace = mesh(new THREE.PlaneGeometry(0.24, 0.16), tabM, 0, 0.0065, 0, tablet); tabFace.rotation.x = -Math.PI / 2; tabFace.rotation.z = Math.PI / 2;
      // a glass of oolong with ice, a coaster under it
      mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 24), std(0xe8e0d0, 0.9), 0.14, 0.46, 0.32, table);
      const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35, metalness: 0 });
      mesh(new THREE.CylinderGeometry(0.036, 0.031, 0.12, 24, 1, true), glassMat, 0.14, 0.523, 0.32, table);
      mesh(new THREE.CylinderGeometry(0.033, 0.029, 0.085, 24), new THREE.MeshStandardMaterial({ color: 0x8a4a18, roughness: 0.1, transparent: true, opacity: 0.78 }), 0.14, 0.506, 0.32, table);
      for (let i = 0; i < 3; i++) mesh(box(0.022, 0.022, 0.022), new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.1, transparent: true, opacity: 0.6 }), 0.13 + (i - 1) * 0.012, 0.548, 0.32 + (i % 2) * 0.01, table).rotation.set(i, i * 2, 0);
      // the second mic, in its cradle; the drinks card standing in its stand
      const micMake = (col) => {
        const m = new THREE.Group();
        mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.17, 18), std(col, 0.35, 0.6), 0, -0.085, 0, m);
        mesh(new THREE.SphereGeometry(0.026, 20, 14), std(0x9ea3ab, 0.45, 0.9, { wireframe: false }), 0, 0.012, 0, m);
        mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 18), std(0x2a2c31, 0.3, 0.8), 0, -0.006, 0, m);
        mesh(box(0.008, 0.02, 0.003), glow(0x41e0ff, 1.2), 0, -0.06, 0.016, m);
        return m;
      };
      const mic2 = micMake(0xe9e9ee); mic2.position.set(-0.16, 0.48, 0.42); mic2.rotation.set(Math.PI / 2 - 0.05, 0, 0.3); table.add(mic2);
      const menuCard = tex(200, 280, (c, w, h) => { c.fillStyle = '#f4efe4'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a1826'; c.fillRect(0, 0, w, 54); c.fillStyle = '#fff3e0'; c.font = `700 30px ${JP}`; c.textAlign = 'center'; c.fillText('ドリンク', w / 2, 38); c.fillStyle = '#33302b'; c.textAlign = 'left'; c.font = `500 20px ${JP}`; ['ウーロン茶', 'ジンジャーエール', 'カルピス', 'メロンソーダ', 'ホットコーヒー'].forEach((t, i) => { c.fillText(t, 16, 92 + i * 38); c.fillText('付', w - 36, 92 + i * 38); }); });
      const card = mesh(new THREE.PlaneGeometry(0.1, 0.14), new THREE.MeshStandardMaterial({ map: menuCard, roughness: 0.6, side: THREE.DoubleSide }), 0.18, 0.53, -0.48, table); card.rotation.set(0, -Math.PI / 2 + 0.25, 0);
      // the tambourine: a wooden hoop with five pairs of jingles, a skin over it
      const tamb = new THREE.Group();
      mesh(new THREE.TorusGeometry(0.1, 0.012, 10, 40), std(0xa0522d, 0.45), 0, 0, 0, tamb);
      const skin = mesh(new THREE.CircleGeometry(0.1, 36), std(0xefe4cc, 0.8, 0, { side: THREE.DoubleSide }), 0, 0, 0.008, tamb);
      skin.rotation.x = 0;
      const jingles = [];
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; for (const dz of [-0.006, 0.006]) { const j = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.003, 18), std(0xd9d3c3, 0.25, 1), Math.cos(a) * 0.1, Math.sin(a) * 0.1, dz, tamb); j.rotation.x = Math.PI / 2; jingles.push(j); } }
      tamb.position.set(-0.1, 0.475, -0.42); tamb.rotation.x = -Math.PI / 2; table.add(tamb);
      // the screen on the far wall, its two speakers, the machine on its shelf under it, its blue light
      const SW = 1.5, SH = 0.85;
      const screenTex = tex(768, 432, () => {});
      const screenM = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
      mesh(box(SW + 0.06, SH + 0.06, 0.05), std(0x0b0b0e, 0.3, 0.2), 0, 1.47, -RD + 0.035, s);
      const screen = mesh(new THREE.PlaneGeometry(SW, SH), screenM, 0, 1.47, -RD + 0.062, s);
      const scrL = new THREE.PointLight(0x9fb8ff, 1.2, 4, 1.8); scrL.position.set(0, 1.4, -RD + 0.6); s.add(scrL);
      for (const sx of [-1, 1]) {
        const sp = mesh(box(0.2, 0.34, 0.18), std(0x141418, 0.5), sx * (SW / 2 + 0.22), 1.95, -RD + 0.1, s);
        for (const [y, r] of [[0.07, 0.05], [-0.07, 0.07]]) mesh(new THREE.CircleGeometry(r, 24), std(0x0a0a0c, 0.9), 0, y, 0.091, sp);
      }
      mesh(box(1.0, 0.04, 0.34), std(0x1b1412, 0.4), 0, 0.92, -RD + 0.17, s);
      mesh(box(0.5, 0.12, 0.3), std(0x1a1c22, 0.4, 0.5), 0, 1.0, -RD + 0.16, s);
      mesh(box(0.3, 0.012, 0.003), glow(0x3fa9ff, 1.6), 0, 1.0, -RD + 0.311, s);
      // the window on the street's neon, through a pane with the evening's rain on it if it rains
      const outside = tex(512, 384, (c, w, h) => {
        const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0c1230'); sky.addColorStop(1, '#1b1430'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
        c.fillStyle = '#121019'; c.fillRect(20, 40, 300, h); // the block across the lane
        for (let y = 60; y < h; y += 46) for (let x = 36; x < 300; x += 52) { const lit = ((x * 7 + y * 3) % 5) < 3; c.fillStyle = lit ? (((x + y) % 3) ? '#f2d9a6' : '#cfe4ff') : '#1a1824'; c.fillRect(x, y, 34, 26); }
        c.shadowBlur = 28; c.textBaseline = 'middle';
        c.shadowColor = '#ff3d8b'; c.fillStyle = '#ffc2dc'; c.font = `800 70px ${JP}`; c.fillText('スナック', 300, 110);
        c.shadowColor = '#37e1ff'; c.fillStyle = '#c6f6ff'; c.font = `700 58px ${JP}`; c.save(); c.translate(440, 220); c.fillText('居酒屋', -60, 40); c.restore();
        c.shadowColor = '#ffb13d'; c.fillStyle = '#ffe2a8'; c.font = `700 44px ${LAT}`; c.fillText('BAR 2F', 330, 330);
      });
      const winM = new THREE.MeshBasicMaterial({ map: outside, toneMapped: true, color: 0xb8b8c8 });
      const win = mesh(new THREE.PlaneGeometry(0.9, 0.62), winM, -RW / 2 + 0.012, 1.55, -1.25, s); win.rotation.y = Math.PI / 2;
      const rainC = tex(256, 192, () => {}); const rainM = new THREE.MeshBasicMaterial({ map: rainC, transparent: true, opacity: 0, depthWrite: false });
      const pane = mesh(new THREE.PlaneGeometry(0.9, 0.62), rainM, -RW / 2 + 0.02, 1.55, -1.25, s); pane.rotation.y = Math.PI / 2;
      const frameM = std(0x2c2d33, 0.4, 0.6);
      for (const [w, h, y, z] of [[0.04, 0.7, 1.55, -1.25 - 0.47], [0.04, 0.7, 1.55, -1.25 + 0.47], [0.04, 0.04, 1.55 + 0.33, -1.25], [0.04, 0.04, 1.55 - 0.33, -1.25]]) mesh(box(0.06, h, z === -1.25 ? 0.98 : w), frameM, -RW / 2 + 0.03, y, z, s);
      for (let i = 0; i < 7; i++) mesh(box(0.012, 0.012, 0.9), std(0xd8d4cc, 0.6), -RW / 2 + 0.07, 1.27 + i * 0.09, -1.25, s); // the blind, drawn up most of the way
      const neonL = new THREE.PointLight(0xff4f9a, 1.1, 3.5, 1.6); neonL.position.set(-RW / 2 + 0.3, 1.6, -1.25); s.add(neonL);
      // the door, from inside: a slim window in it on the corridor's light
      mesh(box(0.9, 2.0, 0.04), std(0x2a2430, 0.5), -0.6, 1.0, -0.03, s);
      mesh(new THREE.PlaneGeometry(0.12, 0.9), glow(0xffe6c0, 0.6), -0.6, 1.35, -0.052, s).rotation.y = Math.PI;
      // the mic you sing with, and where it is held
      const mic = micMake(0x24262c);
      s.add(mic);
      return { s, envRT, cam, coveM, coveL, scrL, neonL, hemi, down, screenTex, screenM, tabScreen, tabM, tamb, tamb0: { p: tamb.position.clone(), r: tamb.rotation.clone(), parent: table }, jingles, mic, rainC, rainM, outside };
    }

    // ---------------------------------------------------------------- you, in the room: a copy of your own figure
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
    function figure() {
      if (room.me) { room.s.remove(room.me.holder); room.me = null; }
      try {
        const src = player.rig && player.rig.root;
        if (!src || !THREE.SkeletonUtils) return;
        const me = THREE.SkeletonUtils.clone(src);
        me.position.set(0, 0, 0); me.rotation.set(0, 0, 0); me.visible = true; me.traverse(m => { m.visible = true; if (m.isMesh) m.frustumCulled = false; });
        // (an umbrella opened against the street's rain is left at the door: its accessory, the group that holds a canopy)
        me.traverse(m => { if (m.children.some(c => c.userData && c.userData.canopy)) m.visible = false; });
        const holder = new THREE.Group(); holder.add(me); room.s.add(holder);
        const bone = n => me.getObjectByName(n.replace(/ /g, '_')) || me.getObjectByName(n);
        const B = {}; for (const n of ['Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head', 'Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 L Hand', 'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot']) B[n.slice(6).replace(/ /g, '')] = bone(n);
        const base = new Map(); me.traverse(b => { if (b.isBone) base.set(b, b.quaternion.clone()); });
        const fingers = []; me.traverse(b => { if (b.isBone && /R_Finger[1-4]$/.test(b.name)) fingers.push(b); });
        room.me = { holder, me, B, base, fingers, ok: !!(B.RHand && B.RForearm && B.RUpperArm && B.Head) };
      } catch (e) { console.warn('The karaoke box could not dress you:', e); }
    }
    // a bone turned so that the way to its child points along dir (world): whatever the rig's axes are
    function aim(b, child, dir) {
      if (!b || !child) return;
      b.updateWorldMatrix(true, true);
      b.getWorldPosition(v1); child.getWorldPosition(v2);
      const cur = v2.sub(v1).normalize();
      q1.setFromUnitVectors(cur, v3.copy(dir).normalize());
      b.parent.getWorldQuaternion(q2); b.getWorldQuaternion(q3);
      b.quaternion.copy(q2.invert().multiply(q1).multiply(q3));
      b.updateWorldMatrix(false, true);
    }
    // two bones to reach a point: the elbow (or the knee) put out along `pole`
    function reach(up, fore, end, target, pole) {
      if (!up || !fore || !end) return;
      up.updateWorldMatrix(true, true);
      const S = up.getWorldPosition(new THREE.Vector3()), E = fore.getWorldPosition(new THREE.Vector3()), H = end.getWorldPosition(new THREE.Vector3());
      const a = S.distanceTo(E), b = E.distanceTo(H), T = target.clone(), st = T.clone().sub(S), d = Math.min(st.length(), (a + b) * 0.999);
      st.normalize();
      const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
      const side = pole.clone().sub(st.clone().multiplyScalar(pole.dot(st))).normalize();
      const elbow = S.clone().addScaledVector(st, x).addScaledVector(side, h);
      aim(up, fore, elbow.clone().sub(S));
      fore.updateWorldMatrix(true, true);
      aim(fore, end, S.clone().addScaledVector(st, d).sub(fore.getWorldPosition(new THREE.Vector3())));
    }
    // each frame: the pose put back as the copy was made, then the mic to the mouth, the sway and the tambourine laid over
    // it (absolute, never added to the frame before: AGENTS.md, "A pose laid over an animation is taken off")
    function pose(t, beat, sing, shake) {
      const F = room.me; if (!F) return;
      for (const [b, q] of F.base) b.quaternion.copy(q);
      const h = F.holder, B = F.B;
      h.position.set(SING.x, 0, SING.z); h.rotation.y = Math.PI + SING.face; // (the figure's front is its +z: turned to the screen, and a little to the room)
      h.updateWorldMatrix(true, true);
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(h.quaternion), right = new THREE.Vector3(-1, 0, 0).applyQuaternion(h.quaternion), up = new THREE.Vector3(0, 1, 0);
      h.visible = on.phase !== 'menu' && on.phase !== 'cue'; room.mic.visible = h.visible; // (choosing: through your own eyes, down at the tablet)
      if (!F.ok) return;
      // stood: the legs straight under the hips, a little apart, whatever stride the walk left them in
      for (const [th, ca, ft, s] of [[B.LThigh, B.LCalf, B.LFoot, 1], [B.RThigh, B.RCalf, B.RFoot, -1]]) {
        if (!th || !ca || !ft) continue;
        aim(th, ca, up.clone().negate().addScaledVector(right, -s * 0.06).addScaledVector(fwd, 0.02));
        aim(ca, ft, up.clone().negate().addScaledVector(fwd, -0.03));
      }
      // the sway: the body's weight from one foot to the other on the bar, a nod of the head on the beat
      const sw = Math.sin(beat * Math.PI / 2) * (0.04 + 0.05 * sing), nod = Math.pow(Math.max(0, Math.cos((beat % 1) * Math.PI * 2)), 6) * (0.04 + 0.05 * sing);
      if (B.Spine) { B.Spine.updateWorldMatrix(true, false); q1.setFromAxisAngle(fwd, sw); B.Spine.getWorldQuaternion(q2); B.Spine.parent.getWorldQuaternion(q3); B.Spine.quaternion.copy(q3.invert().multiply(q1).multiply(q2)); }
      if (B.Head) { B.Head.updateWorldMatrix(true, false); q1.setFromAxisAngle(right, -nod + 0.05); B.Head.getWorldQuaternion(q2); B.Head.parent.getWorldQuaternion(q3); B.Head.quaternion.copy(q3.invert().multiply(q1).multiply(q2)); }
      // the mic held to the mouth: the right hand brought to a point before the chin, the elbow down and out
      B.Head.updateWorldMatrix(true, false);
      const head = B.Head.getWorldPosition(new THREE.Vector3());
      const mouth = head.clone().addScaledVector(fwd, 0.11).addScaledVector(up, 0.03); // (the head's joint is at the skull's foot: the mouth a little up and well forward of it)
      const hold = mouth.clone().addScaledVector(fwd, 0.03 + 0.05 * (1 - sing)).addScaledVector(up, -0.12 - 0.1 * (1 - sing)).addScaledVector(right, 0.03);
      reach(B.RUpperArm, B.RForearm, B.RHand, hold, up.clone().negate().addScaledVector(right, 0.8));
      // the tambourine in the other hand, held low and out, shaken
      const tH = head.clone().addScaledVector(up, -0.62 + shake * 0.06).addScaledVector(right, -0.34).addScaledVector(fwd, 0.18);
      reach(B.LUpperArm, B.LForearm, B.LHand, tH, up.clone().negate().addScaledVector(right, -0.7));
      // the mic in the hand: its head at the mouth's height, aimed at it
      B.RHand.updateWorldMatrix(true, false);
      const hp = B.RHand.getWorldPosition(new THREE.Vector3());
      const m = room.mic, toMouth = mouth.clone().sub(hp).normalize();
      m.position.copy(hp).addScaledVector(toMouth, 0.085); // (the handle in the fist, the head above it toward the mouth)
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toMouth);
      // the fingers closed round the handle: each joint of each finger aimed a little past the handle's middle, so the
      // chain wraps it (the copy's hands are open as the clip left them)
      const grip = hp.clone().addScaledVector(toMouth, 0.03);
      for (const f of F.fingers) {
        let b = f, k = 0;
        while (b && b.children.find(c => c.isBone) && k < 3) {
          const c = b.children.find(c => c.isBone); b.updateWorldMatrix(true, false);
          const bp = b.getWorldPosition(new THREE.Vector3()), axis = grip.clone().sub(bp);
          aim(b, c, axis.addScaledVector(fwd.clone().cross(toMouth).normalize(), -0.02 * (k + 1)).addScaledVector(up, -0.01 * k));
          b = c; k++;
        }
      }
      if (on && on.song) { // (the tambourine from the table into the left hand while a song plays)
        B.LHand.updateWorldMatrix(true, false);
        const T = room.tamb; if (T.parent !== room.s) room.s.add(T);
        B.LHand.getWorldPosition(T.position); T.position.addScaledVector(fwd, 0.05).addScaledVector(right, -0.06);
        T.lookAt(T.position.clone().add(right)); T.rotateZ(shake * 0.5);
      } else if (room.tamb.parent !== room.tamb0.parent) { const T = room.tamb; room.tamb0.parent.add(T); T.position.copy(room.tamb0.p); T.rotation.copy(room.tamb0.r); }
    }

    // ---------------------------------------------------------------- the screens: the song's picture and the tablet's list
    let lastDraw = 0;
    function drawScreen(now) {
      const c = room.screenTex.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height, S = on && on.song;
      // the picture: the night city out of focus, its lights drifting slowly
      const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0a1030'); bg.addColorStop(0.6, '#1b1440'); bg.addColorStop(1, '#2a1230'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const x = ((i * 137.5 + now * (6 + (i % 5) * 3)) % (w + 120)) - 60, y = h * 0.25 + ((i * 89) % 220), r = 14 + (i % 7) * 6;
        const col = ['255,170,90', '255,90,160', '120,200,255', '255,230,170'][i % 4];
        const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${col},0.42)`); rg.addColorStop(0.7, `rgba(${col},0.18)`); rg.addColorStop(1, `rgba(${col},0)`); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      g.textBaseline = 'middle';
      if (!S) { // between songs: the box's name and a word to choose one
        g.textAlign = 'center'; g.fillStyle = '#fff2d4'; g.shadowColor = '#ffcf7a'; g.shadowBlur = 18; g.font = `700 64px ${JP}`; g.fillText('月あかり', w / 2, h / 2 - 30);
        g.shadowBlur = 0; g.fillStyle = 'rgba(220,230,255,0.85)'; g.font = `500 28px ${JP}`; g.fillText(on && on.phase === 'cue' ? '準備中…' : '曲を選んでください', w / 2, h / 2 + 40);
        room.screenTex.needsUpdate = true; return;
      }
      const T = S.T, L = S.lines;
      if (T < (L[0] ? L[0].t0 : 0) - 0.4) { // the title card through the intro
        g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `700 70px ${JP}`; g.shadowColor = '#000'; g.shadowBlur = 12; g.fillText(S.song.title, w / 2, h / 2 - 10);
        g.font = `500 26px ${JP}`; g.fillStyle = 'rgba(255,240,220,0.85)'; g.fillText('作詞・作曲 ブルーアワー', w / 2, h / 2 + 52); g.shadowBlur = 0;
      }
      // two lines at a time, the one being sung wiped from white to the colour of the song, as the machines do
      const cur = S.line, show = [cur, cur + 1].filter(i => i >= 0 && i < L.length);
      show.forEach((i, k) => {
        const line = L[i], y = h - 120 + k * 64, txt = line.notes.map(n => n.w).join('');
        g.font = `800 ${k ? 40 : 46}px ${JP}`; g.textAlign = k ? 'right' : 'left';
        const tw = g.measureText(txt).width, x0 = k ? w - 60 : 60;
        const left = k ? x0 - tw : x0;
        g.lineWidth = 7; g.strokeStyle = 'rgba(10,8,30,0.9)'; g.strokeText(txt, x0, y);
        g.fillStyle = '#ffffff'; g.fillText(txt, x0, y);
        if (i === cur) { // the wipe: the sung part of the line in the song's colour, clipped
          let x = left, end = left;
          for (const n of line.notes) { const nw = g.measureText(n.w).width, f = clamp((T - n.t) / Math.max(0.05, n.t1 - n.t), 0, 1); if (f > 0) end = x + nw * f; x += nw; }
          g.save(); g.beginPath(); g.rect(left - 4, y - 40, end - left + 4, 80); g.clip(); g.fillStyle = '#ff7ab8'; g.fillText(txt, x0, y); g.restore();
        }
      });
      room.screenTex.needsUpdate = true;
    }
    function drawTablet(sel) {
      const c = room.tabScreen.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
      g.fillStyle = '#10131c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a1826'; g.fillRect(0, 0, w, 54); g.fillStyle = '#fff2d4'; g.font = `700 28px ${JP}`; g.textBaseline = 'middle'; g.fillText('曲をさがす', 20, 28);
      (songs || []).forEach((s, i) => {
        const y = 78 + i * 86; g.fillStyle = i === sel ? '#2c2346' : '#181c28'; g.fillRect(14, y, w - 28, 74);
        g.fillStyle = '#ffffff'; g.font = `700 30px ${JP}`; g.fillText(s.title, 30, y + 28);
        g.fillStyle = '#9fb3d9'; g.font = `500 18px ${LAT}`; g.fillText(`${s.bpm} BPM`, 30, y + 58);
        g.fillStyle = '#ff7ab8'; g.font = `700 26px ${JP}`; g.textAlign = 'right'; g.fillText('予約', w - 34, y + 38); g.textAlign = 'left';
      });
      room.tabScreen.needsUpdate = true;
    }
    function drawRain(k) {
      const c = room.rainC.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
      g.clearRect(0, 0, w, h);
      if (k <= 0) return;
      for (let i = 0; i < 90; i++) { // drops on the pane, and a few that have run
        const x = (i * 97.3) % w, y = (i * 57.1 + (i % 7) * 13) % h, r = 1.4 + (i % 4) * 0.7;
        g.fillStyle = 'rgba(220,230,255,0.55)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, 7); g.fill();
        if (i % 9 === 0) { g.strokeStyle = 'rgba(210,225,255,0.35)'; g.lineWidth = r * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 30 + (i % 5) * 10); g.stroke(); }
      }
      room.rainC.needsUpdate = true;
    }

    // ---------------------------------------------------------------- the overlay of the song: its words, the marks, the score
    let ui = null;
    function uiMake() {
      if (ui) return ui;
      const el = document.createElement('div'); el.className = 'g-karaoke'; el.id = 'g-karaoke'; el.hidden = true;
      el.innerHTML = `
        <div class="gk-top"><span class="eyebrow" id="gk-song"></span><i class="gk-time"><b id="gk-time"></b></i></div>
        <div class="gk-lane" id="gk-lane" aria-hidden="true"><span class="gk-ring" id="gk-ring"></span><div class="gk-marks" id="gk-marks"></div></div>
        <div class="gk-words" aria-live="off"><p class="gk-jp" id="gk-jp" lang="ja"></p><p class="gk-tr" id="gk-tr"></p><p class="gk-next" id="gk-next" lang="ja"></p></div>
        <div class="gk-score" id="gk-score" hidden><span class="eyebrow" id="gk-score-eb"></span><b id="gk-points"></b><p id="gk-line"></p><span class="mono" id="gk-best"></span></div>`;
      o.stage.appendChild(el);
      const $ = id => el.querySelector('#' + id);
      ui = { el, $, marks: $('gk-marks'), ring: $('gk-ring') };
      // a tap anywhere on the song sings (a phone's whole screen is the button: nothing to aim at)
      el.addEventListener('pointerdown', e => { if (on && on.song && on.phase === 'sing') { e.preventDefault(); if (A.start) A.start(); sing(); } });
      return ui;
    }
    const titled = s => { const t = OEI18n.t(`dyn.karaoke.${s.id}`); return t === s.title ? s.title : `${s.title} · ${t}`; }; // (in Japanese the title is its own)
    function songList() {
      o.ui.head(OEI18n.t('karaoke.name'), OEI18n.t('karaoke.sung', { n: book.sung }));
      o.ui.say(OEI18n.t('karaoke.say.choose'));
      const list = (songs || []).map((s, i) => ({ label: titled(s) + `${book.best[s.id] ? ` · ${book.best[s.id].toFixed(1)}` : ''}`, key: String(i + 1), primary: i === 0, act: () => choose(i) }));
      list.push({ label: OEI18n.t('karaoke.btn.out'), key: 'Esc', act: leave });
      o.ui.buttons(list);
      if (room) drawTablet(-1);
    }

    // ---------------------------------------------------------------- going up, choosing, singing, the score, going down
    function enter() {
      if (on) return;
      const P = o.purse && o.purse();
      if (P && P.show) P.show({}); // (paid at the counter at the stair's top: by the card or in cash, as the walk's purse has it, purse.js)
      const paid = P && P.spend ? P.spend(PRICE, 'karaoke') : true;
      if (!(paid === true || (paid && paid.ok))) { o.ui.mode(true); o.ui.head(OEI18n.t('karaoke.name'), ''); o.ui.say(OEI18n.t('karaoke.say.short', { price: `¥${PRICE}` })); o.ui.buttons([{ label: OEI18n.t('karaoke.btn.out'), key: 'Esc', act: () => o.ui.mode(false) }]); return; }
      fetchSongs();
      on = { phase: 'enter', t: 0, cam: null, song: null, shot: 0 };
      o.ui.mode(true); o.ui.fade(true);
      o.ui.head(OEI18n.t('karaoke.name'), ''); o.ui.say(''); o.ui.buttons([]);
      if (A.toy) A.toy('flap');
    }
    function inside() {
      if (!room) room = makeRoom();
      figure();
      on.phase = 'menu'; on.t = 0;
      drawRain(o.rain ? o.rain() : 0); room.rainM.opacity = o.rain && o.rain() > 0.05 ? 0.9 : 0;
      o.ui.fade(false);
      if (songs) { on.listed = true; songList(); } else { o.ui.say(OEI18n.t('karaoke.say.wait')); o.ui.buttons([{ label: OEI18n.t('karaoke.btn.out'), key: 'Esc', act: leave }]); }
      drawScreen(0);
    }
    const cache = new Map();
    // a song's music, written once a page on an offline context (music.js song: a second or two on a desktop); the songs
    // are written one after another as the room opens, so that the one chosen is mostly ready
    function render(i) {
      const s = songs[i], rate = A.tunes ? 22050 : 44100, key = `${s.id}@${rate}`;
      if (!cache.has(key)) cache.set(key, window.OEMusic && OEMusic.song ? OEMusic.song(score(s), rate) : Promise.reject(new Error('no music.js')));
      return cache.get(key);
    }
    let ahead = null;
    function prefetch() { if (ahead || !songs) return; ahead = songs.reduce((p, s, i) => p.then(() => render(i)).catch(() => null), Promise.resolve()); }
    function choose(i) {
      if (!on || !songs || !songs[i] || (on.phase !== 'menu' && on.phase !== 'score')) return;
      const s = songs[i];
      on.phase = 'cue'; on.t = 0; on.pick = i;
      drawTablet(i); drawScreen(0);
      o.ui.head(titled(s), ''); o.ui.say(OEI18n.t('karaoke.say.cue')); o.ui.buttons([]);
      if (ui) ui.$('gk-score').hidden = true;
      render(i).catch(e => { console.warn('karaoke: the song was not rendered', e); return null; }).then(buf => { if (on && on.phase === 'cue' && on.pick === i) begin(s, buf); });
    }
    function begin(s, buf) {
      const L = lines(s), S = { song: s, lines: L, T: -0.3, line: -1, hits: 0, credit: 0, n: L.reduce((a, l) => a + l.notes.length, 0), end: OEMusic.beatTime(score(s), score(s).bars * 4) + 1.2, src: null, tune: null, t0: 0, warm: 0, pulse: 0, shake: 0, beat: 0, gain: null };
      on.song = S; on.phase = 'sing'; on.t = 0; on.shot = -1;
      // the music: a desktop's on the audio thread, on the music's bus; a phone's as its tune (audio.js tune)
      if (buf) {
        try {
          if (A.tunes && A.tune && A.tuneWav) { S.tune = A.tune(A.tuneWav([buf.getChannelData(0), buf.getChannelData(1)], buf.sampleRate, 0.85)); }
          else if (A.ctx && A.musicBus) { const c = A.ctx, g = c.createGain(); g.gain.value = 0.85; const src = c.createBufferSource(); src.buffer = buf; src.connect(g); g.connect(A.musicBus()); S.t0 = c.currentTime + 0.12; src.start(S.t0); S.src = src; S.gain = g; S.T = -0.12; }
        } catch (e) { console.warn('karaoke: the song could not be played', e); }
      }
      uiMake(); ui.el.hidden = false; ui.$('gk-score').hidden = true; ui.marks.innerHTML = '';
      ui.$('gk-song').textContent = titled(s);
      S.dots = L.flatMap(l => l.notes.map(n => { const d = document.createElement('i'); ui.marks.appendChild(d); n.dot = d; return n; }));
      o.ui.mode(true); o.ui.say(''); o.ui.head('', '');
      o.ui.buttons([{ label: OEI18n.t('karaoke.btn.sing'), key: o.touch ? null : 'E', primary: true, act: () => sing() }, { label: OEI18n.t('karaoke.btn.stop'), key: 'Esc', act: () => finish(true) }]);
      o.stage.classList.add('karaoke-on');
    }
    // the song's clock: the audio's own where it plays (a buffer's start on the context, a tune's element), else the frames
    function clock() {
      const S = on.song;
      if (S.src && A.ctx && A.ctx.state === 'running') return A.ctx.currentTime - S.t0;
      if (S.tune && S.tune.el && !S.tune.el.paused) return S.tune.el.currentTime;
      return null;
    }
    // a press: the nearest note not yet sung within NEAR of now is sung (brighter the nearer); a press with none near
    // is only a shake of the tambourine
    function sing() {
      const S = on && on.song; if (!S || on.phase !== 'sing') return null;
      let best = null, bd = NEAR;
      for (const n of S.dots) { if (n.got) continue; const d = Math.abs(n.t - S.T); if (d < bd) { bd = d; best = n; } }
      S.shake = 1;
      if (A.toy) A.toy('tamb', best ? 1 : 0.7);
      if (!best) return null;
      const k = bd <= IN ? 1 : 0.6;
      best.got = k; S.credit += k; S.hits++;
      S.warm = Math.min(1, S.warm + 0.35 * k); S.pulse = Math.max(S.pulse, k);
      if (best.dot) best.dot.className = k === 1 ? 'got' : 'near';
      ui.ring.classList.remove('hit', 'soft'); void ui.ring.offsetWidth; ui.ring.classList.add(k === 1 ? 'hit' : 'soft');
      return { dt: +(S.T - best.t).toFixed(3), k };
    }
    function finish(early) {
      const S = on && on.song; if (!S) return;
      try { if (S.src) { S.gain.gain.setTargetAtTime(0, A.ctx.currentTime, 0.2); S.src.stop(A.ctx.currentTime + 1); } if (S.tune) S.tune.stop(1); } catch (e) { /* the context closed */ }
      o.stage.classList.remove('karaoke-on');
      const pts = S.n ? (S.credit / S.n) * 100 : 0, shown = Math.round((60 + 0.4 * pts) * 10) / 10;
      on.song = null; on.phase = 'score'; on.t = 0;
      uiMake(); ui.el.hidden = false; ui.marks.innerHTML = '';
      for (const id of ['gk-jp', 'gk-tr', 'gk-next']) ui.$(id).textContent = '';
      const id = S.song.id, best = book.best[id] || 0;
      if (!early) { book.sung++; if (shown > best) book.best[id] = shown; save(); }
      const tier = early ? 'early' : pts >= 85 ? 'a' : pts >= 65 ? 'b' : pts >= 40 ? 'c' : 'd';
      ui.$('gk-score').hidden = false;
      ui.$('gk-score-eb').textContent = OEI18n.t('karaoke.score.eyebrow');
      ui.$('gk-points').textContent = early ? '—' : OEI18n.t('karaoke.score.points', { n: shown.toFixed(1) });
      ui.$('gk-line').textContent = OEI18n.t(`dyn.karaoke.say.${tier}`);
      ui.$('gk-best').textContent = !early && shown > best && best ? OEI18n.t('karaoke.score.best') : best ? OEI18n.t('karaoke.score.was', { n: best.toFixed(1) }) : '';
      if (A.toy && !early) A.toy(pts >= 65 ? 'set' : 'new');
      on.last = { pts: +pts.toFixed(1), shown, sung: S.hits, of: S.n, tier };
      o.ui.head(OEI18n.t('karaoke.name'), OEI18n.t('karaoke.sung', { n: book.sung }));
      o.ui.say('');
      o.ui.buttons([{ label: OEI18n.t('karaoke.btn.again'), key: 'E', primary: true, act: () => { ui.$('gk-score').hidden = true; on.phase = 'menu'; songList(); } }, { label: OEI18n.t('karaoke.btn.out'), key: 'Esc', act: leave }]);
      drawScreen(0);
    }
    function leave() {
      if (!on) return;
      if (on.song) finish(true);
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
      if (ext && ext.leaf) ext.leaf.position.x = on && on.phase === 'enter' ? -Math.min(1, on.t / 0.4) * 0.9 : 0; // (the door slides open as you go in)
      if (!on) return;
      on.t += dt;
      if (on.phase === 'enter' && on.t > 0.6) inside();
      if (on.phase === 'leave' && on.t > 0.5) { out(); return; }
      if (!room || on.phase === 'enter') return;
      if (on.phase === 'menu' && songs) { prefetch(); if (!on.listed) { on.listed = true; songList(); } }
      const S = on.song;
      let beat = on.t * 1.2, sing01 = 0, shake = 0;
      if (S && on.phase === 'sing') {
        S.T += dt;
        const c = clock(); if (c != null && Math.abs(c - S.T) > 0.04) S.T = c; // (the audio's clock rules where there is one)
        const sc = score(S.song), spb = 60 / sc.bpm;
        beat = (S.T - OEMusic.beatTime(sc, 0)) / spb; S.beat = beat;
        // the line being sung: from its first note's lead-in to the next one's
        const L = S.lines; let li = -1; for (let i = 0; i < L.length; i++) if (S.T >= L[i].t0 - 0.9) li = i;
        if (li !== S.line) { S.line = li; words(); }
        wipe();
        // the marks: each note's dot coming in from the right to the ring, gone a beat after it
        const lead = 2.4;
        for (const n of S.dots) {
          const x = (n.t - S.T) / lead;
          if (x > 1.05 || x < -0.25) { if (n.dot.style.display !== 'none') n.dot.style.display = 'none'; continue; }
          n.dot.style.display = ''; n.dot.style.transform = `translateX(${(x * 100).toFixed(2)}cqw)`;
          if (!n.got && x < -0.1 && !n.dot.className) n.dot.className = 'gone';
        }
        ui.$('gk-time').style.transform = `scaleX(${clamp(S.T / S.end, 0, 1)})`;
        S.warm = Math.max(0, S.warm - dt * 0.35); S.pulse = Math.max(0, S.pulse - dt * 2.5); S.shake = Math.max(0, S.shake - dt * 5);
        sing01 = L.some(l => S.T >= l.t0 - 0.2 && S.T <= l.t1 - 0.3) ? 1 : 0;
        shake = Math.sin(S.shake * 18) * S.shake;
        if (S.T > S.end) finish(false);
      }
      // the light: the cove's colour breathing on the beat, warmer and brighter with each note sung
      const warm = S ? S.warm : 0, pulse = S ? S.pulse : 0, onBeat = S ? Math.pow(Math.max(0, Math.cos(((beat % 1) + 1) % 1 * Math.PI * 2)), 8) : 0;
      const ca = new THREE.Color(0x6a4cff).lerp(new THREE.Color(0xffa45a), warm * 0.8);
      room.coveM.emissive.copy(ca); room.coveM.emissiveIntensity = 1.1 + onBeat * 0.6 + pulse * 1.4;
      room.coveL[0].color.copy(ca); room.coveL[0].intensity = 2.6 + onBeat * 1.2 + pulse * 2.5;
      room.coveL[1].intensity = 2.0 + onBeat * 0.8 + pulse * 1.6;
      room.neonL.intensity = 0.9 + Math.sin(on.t * 1.7) * 0.08;
      room.scrL.intensity = 1.0 + onBeat * 0.3;
      pose(on.t, beat, sing01, shake);
      for (const j of room.jingles) j.position.z = (j.position.z > 0 ? 1 : -1) * (0.006 + Math.abs(shake) * 0.004);
      const now = performance.now();
      if (now - lastDraw > (o.touch ? 90 : 55)) { lastDraw = now; drawScreen(S ? S.T : on.t); }
      // the camera: a shot for each phase, and through the song one for each line in turn
      const want = shot();
      if (!on.cam) on.cam = { pos: want.pos.clone(), look: want.look.clone() };
      const kk = want.cut ? 1 : Math.min(1, dt * 2.6);
      on.cam.pos.lerp(want.pos, kk); on.cam.look.lerp(want.look, kk);
    }
    function words() {
      const S = on.song, L = S.lines, i = S.line;
      ui.$('gk-jp').innerHTML = '';
      if (i >= 0) for (const n of L[i].notes) { const sp = document.createElement('span'); sp.textContent = n.w; ui.$('gk-jp').appendChild(sp); n.span = sp; }
      const tr = i >= 0 ? OEI18n.t(`dyn.karaoke.${S.song.id}.${i}`) : '';
      const jp = i >= 0 ? L[i].notes.map(n => n.w).join('') : '';
      ui.$('gk-tr').textContent = tr === jp ? '' : tr; // (in Japanese the line is its own translation)
      ui.$('gk-next').textContent = i + 1 < L.length && i >= 0 ? L[i + 1].notes.map(n => n.w).join('') : '';
    }
    function wipe() {
      const S = on.song, l = S.lines[S.line]; if (!l) return;
      for (const n of l.notes) if (n.span) { n.span.style.setProperty('--k', (clamp((S.T - n.t) / Math.max(0.05, n.t1 - n.t), 0, 1) * 100).toFixed(1) + '%'); n.span.classList.toggle('got', n.got === 1); n.span.classList.toggle('near', n.got > 0 && n.got < 1); }
    }
    let tall = false;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function shot() {
      const f = SING, me = V(f.x, 0, f.z);
      if (on.phase === 'menu' || on.phase === 'cue') return { pos: tall ? V(0.92, 1.25, -0.7) : V(0.92, 1.18, -0.85), look: tall ? V(0.4, 0.5, -1.9) : V(0.38, 0.58, -2.0) }; // (from the sofa, down on the table: the tablet, the tambourine, the screen beyond)
      if (on.phase === 'score' || !on.song) return { pos: tall ? V(0.9, 1.4, -0.2) : V(0.95, 1.3, -0.35), look: V(-0.2, 1.2, -2.6) };
      const S = on.song, i = Math.max(0, S.line), kind = S.T < (S.lines[0] ? S.lines[0].t0 - 0.9 : 0) ? 'open' : ['back', 'front', 'side', 'front', 'wide', 'front', 'back', 'close'][i % 8];
      const cut = kind !== on.kind; on.kind = kind;
      const drift = (S.T - (S.lines[i] ? S.lines[i].t0 : 0)) * 0.025, back = tall ? 0.35 : 0;
      switch (kind) {
        case 'open': return { pos: V(1.05, 1.6, -0.25 + back), look: V(-0.3, 1.25, -2.5), cut }; // (the room, the screen, you)
        case 'back': return { pos: V(f.x + 0.45 - drift, 1.62, f.z + 1.05 + back), look: V(-0.05, 1.42, -3.2), cut }; // (over your shoulder to the screen)
        case 'front': return { pos: V(f.x - 0.35 + drift, 1.5, f.z - 0.95 - back * 0.5), look: V(f.x + 0.05, 1.42, f.z), cut }; // (from the screen's side: your face, the mic, the room behind)
        case 'side': return { pos: V(-0.95, 1.35, f.z - 0.25 - back * 0.5), look: V(f.x + 0.25, 1.4, f.z + 0.1), cut }; // (from the window, its neon on you)
        case 'wide': return { pos: V(1.08, 1.95, -0.15 + back * 0.5), look: V(f.x, 1.0, f.z - 0.4), cut };
        default: return { pos: V(f.x + 0.18 - drift, 1.52, f.z - 0.55 - back * 0.4), look: V(f.x, 1.5, f.z), cut }; // (close on you for the last line)
      }
    }
    function overlay(renderer, cam) {
      if (!on || !room || on.phase === 'enter') return;
      tall = cam.aspect < 1;
      const C = room.cam; C.fov = tall ? 68 : 50; C.aspect = cam.aspect; C.near = 0.03; C.updateProjectionMatrix();
      C.position.copy(on.cam.pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    function key(code, down) {
      if (!on || !down) return true;
      if (on.phase === 'sing') {
        if (code === 'Escape') finish(true);
        else if (code === 'KeyE' || code === 'Space' || code === 'Enter' || code === 'KeyJ' || code === 'KeyF') sing();
        return true;
      }
      if (on.phase === 'menu') { const i = +code.replace(/^(Digit|Numpad)/, '') - 1; if (/^(Digit|Numpad)[1-9]$/.test(code)) choose(i); else if (code === 'Enter' || code === 'KeyE') choose(0); else if (code === 'Escape') leave(); return true; }
      if (on.phase === 'score') { if (code === 'KeyE' || code === 'Enter') { ui.$('gk-score').hidden = true; on.phase = 'menu'; songList(); } else if (code === 'Escape') leave(); return true; }
      return true;
    }
    function letGo() {
      if (on && on.song) finish(true);
      if (room && room.envRT) room.envRT.dispose();
      if (room) { room.s.traverse(m => { if (m.isMesh) { m.geometry.dispose(); for (const q of [].concat(m.material)) { if (q.map && q.map.isCanvasTexture) q.map.dispose(); q.dispose(); } } }); room = null; }
      if (ui) ui.el.hidden = true;
      ext = null; on = null;
    }
    return {
      exterior, near, enter, leave, update, overlay, key, letGo, sing, choose,
      get on() { return !!on; }, get covers() { return !!on && !!room && on.phase !== 'enter'; }, get phase() { return on ? on.phase : null; },
      get song() { return on && on.song ? { id: on.song.song.id, T: on.song.T, line: on.song.line, hits: on.song.hits, n: on.song.n, end: on.song.end, audio: on.song.src ? 'buffer' : on.song.tune ? 'tune' : null, next: (() => { const S = on.song; let b = null; for (const n of S.dots) if (!n.got && n.t > S.T - NEAR && (!b || n.t < b.t)) b = n; return b ? b.t - S.T : null; })() } : null; },
      get last() { return on ? on.last : null; }, get songs() { return songs; }, get book() { return book; }, get ext() { return ext; }, get room() { return room; },
      street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null), price: PRICE,
    };
  }
  return { create, score, lines, env };
})();
