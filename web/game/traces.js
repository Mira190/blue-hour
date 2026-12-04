// Others on the walk, drawn (docs/ONLINE.md): the notes people left in the city and the faint walkers of other
// evenings, behind the walk's menu's Others (off until there is a backend that holds other people). The data and its
// rules are online.js's; this is what you see, read, leave and hear nothing of:
//   - a note is something that belongs where it is: a folded paper tied to the top rail of a guard rail, as an
//     omikuji is tied at a shrine; a round sticker on a post at eye height; chalk on the paving, in a hand. A paper or
//     a sticker is on one of the place's anchors, measured from the drawn meshes (tools/online_seed.js); chalk lies on
//     the floor you stand on. Near one (2.4 m), a line at the foot of the frame offers it (U, or a tap); read, it
//     shows what was said, the walk's hour and sky it was left at, how many days ago, and three stamps to leave for it,
//     and Report;
//   - Leave a note (the corner's button while Others is on): what form it takes is what is at hand (a rail, a post,
//     the ground), the words are the game's phrases, and a line of one's own only where online.js's flags allow;
//   - walkers of other evenings cross the Scramble on the paths they walked (online.js ghostsNear), a figure of the
//     crowd's own drawn as glass: cool, faint, brighter at the edges, fading in as it comes and out as it goes. At most
//     three at once on a desktop's high tier, two on its middle, one on a phone;
//   - while Others is on, your own path over the Scramble is kept anonymised (online.js uploadWalk) for others to pass.
// Nothing of it is drawn, kept or asked for inside an episode of the story: only out on the walk.
//
//   create({ THREE, world, camera, stage, online, seed, W(x, y, z) -> THREE vector, walking() -> bool, player() ->
//            { x, y, z, h, mode }, clock() -> minute, sky() -> kind, ground(x, y, z) -> z | null, people: { make(look),
//            need(character) }, tier: 'high' | 'medium' | 'low', touch, key(k) -> its sign, toast(html), lang() -> 'en' }
//     -> { tick(dt), on() -> bool, set(bool), leave(), read(id), close(), state() }
'use strict';
window.OETraces = (function () {
  const KEY = 'bh-others';
  const NEAR = 2.4, FETCH_M = 25, FETCH_S = 20, DRAW_R = 60, CHALK_N = 8;
  const GHOST_CHARS = ['R_Female_Adult_14_f016', 'R_Male_Adult_09', 'R_Business_Female_04_f013', 'R_Male_Adult_05_m008', 'R_Female_Adult_17_f011', 'R_Male_Adult_10'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const T = (k, o) => (window.OEI18n ? OEI18n.t(k, o) : k);
  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`;
  const SEAL = { thanks: '謝', same: '同', light: '灯' };

  function create(ctx) {
    const { THREE, world, stage } = ctx;
    // (nothing of it is fetched or built until Others is first shown: the seed, the interface's backend, the shapes)
    let seed = {}, online = null, booting = null;
    const anchors = new Map();
    function boot() {
      if (online || booting) return booting;
      booting = (ctx.seedUrl ? fetch(ctx.seedUrl).then(r => (r.ok ? r.json() : {})).catch(() => ({})) : Promise.resolve(ctx.seed || {})).then(s => {
        seed = s || {}; for (const a of seed.anchors || []) anchors.set(a.id, a);
        online = ctx.online(seed); kit();
        if (shown) { fetchNotes(true); renderUi(); }
      });
      return booting;
    }
    let shown = false;
    try { shown = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage blocked: off */ }
    const root = new THREE.Group(); root.name = 'others'; root.visible = false;
    world.add(root);

    // ---- materials and the shapes they share (made once, on the first boot)
    let paperMat = null, sheet = null, stickerMat = null, paperGeo = null;
    // (lit as the street is: the world's street lights after dark (world.js streetLit), as a person's clothes are)
    const lit = m => { if (!ctx.lit) return m; m.onBeforeCompile = sh => ctx.lit(sh); m.customProgramCacheKey = () => 'others-lit'; return m; };
    function kit() {
    if (paperMat) return;
    paperMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
    paperMat.name = 'others_paper'; lit(paperMat);
    // a sticker sheet: four printed motifs in a row, as a street's stickers are (a moon, an umbrella, a sparrow, a seal)
    sheet = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      const bg = ['#1d2c4a', '#f3efe4', '#e9c46a', '#f3efe4'], ink = ['#f3e7c8', '#24324f', '#2a2a2a', '#b3261e'];
      for (let i = 0; i < 4; i++) {
        const x = i * 128 + 64, y = 64;
        g.fillStyle = '#f7f4ec'; g.beginPath(); g.arc(x, y, 62, 0, 7); g.fill(); // (its white cut edge)
        g.fillStyle = bg[i]; g.beginPath(); g.arc(x, y, 56, 0, 7); g.fill();
        g.fillStyle = ink[i]; g.strokeStyle = ink[i]; g.lineWidth = 5; g.lineCap = 'round';
        if (i === 0) { g.beginPath(); g.arc(x - 4, y, 30, 0, 7); g.fill(); g.fillStyle = bg[0]; g.beginPath(); g.arc(x + 10, y - 8, 27, 0, 7); g.fill(); }
        else if (i === 1) { g.beginPath(); g.arc(x, y + 4, 34, Math.PI, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, y + 36); g.arc(x - 7, y + 36, 7, 0, Math.PI); g.stroke(); }
        else if (i === 2) { g.beginPath(); g.ellipse(x - 4, y + 6, 26, 18, -0.2, 0, 7); g.fill(); g.beginPath(); g.arc(x + 20, y - 12, 13, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + 31, y - 12); g.lineTo(x + 42, y - 8); g.lineTo(x + 31, y - 6); g.fill(); g.beginPath(); g.moveTo(x - 26, y + 4); g.lineTo(x - 46, y - 8); g.lineTo(x - 30, y + 16); g.fill(); }
        else { g.lineWidth = 6; g.beginPath(); g.arc(x, y, 40, 0, 7); g.stroke(); g.font = '600 46px "Shippori Mincho", "Hiragino Mincho ProN", "Noto Serif CJK JP", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('灯', x, y + 2); }
      }
      const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      return t;
    })();
    stickerMat = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.42, metalness: 0, transparent: true, alphaTest: 0.5 });
    stickerMat.name = 'others_sticker'; lit(stickerMat);
    // the paper: a strip folded long, tied round the rail in a knot, its two ends hanging (built once, 1 draw a note)
    paperGeo = (() => {
      const parts = [];
      // (an omikuji's strip folded long and knotted: some 4 cm across the knot, its ends 16 cm, a hand's length, so that
      // it reads at a few metres as the paper it is; the rail's own top runs through the knot)
      const knot = new THREE.BoxGeometry(0.075, 0.05, 0.06); knot.translate(0, -0.008, 0); parts.push(knot);
      for (const s of [-1, 1]) { const t = new THREE.PlaneGeometry(0.042, 0.16, 1, 3); t.translate(0, -0.095, 0); t.rotateZ(s * 0.28); t.rotateY(s * 0.35); t.translate(s * 0.012, -0.012, 0.012 * s); parts.push(t); }
      return merge(THREE, parts);
    })();
    }

    // ---- what is drawn: one entry a note near you
    const drawn = new Map(); // id -> { note, obj, tex }
    let notes = [], lastFetch = { x: 1e9, y: 1e9, t: -1e9 }, clockS = 0, fetching = false;
    function stickerGeo(r, cell) {
      const th = Math.min(2.4, 0.1 / Math.max(0.03, r)), g = new THREE.CylinderGeometry(r + 0.0035, r + 0.0035, 0.1, 14, 1, true, -th / 2, th);
      const uv = g.attributes.uv, pos = g.attributes.position;
      for (let i = 0; i < uv.count; i++) { const a = Math.atan2(pos.getX(i), pos.getZ(i)); const u = 0.5 + (a / th) * Math.min(1, th * (r + 0.0035) / 0.1); uv.setXY(i, (cell + Math.max(0, Math.min(1, u))) / 4, uv.getY(i)); }
      return g;
    }
    function chalkTex(n) {
      const c = document.createElement('canvas'); c.width = 768; c.height = 256;
      const g = c.getContext('2d');
      const line = T(`dyn.online.phrase.${n.phrase}`), own = textOf(n);
      g.fillStyle = 'rgba(238, 236, 230, 0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const fit = (s, px, y) => { let f = px; do { g.font = `400 ${f}px Caveat, "Bradley Hand", "Hiragino Maru Gothic ProN", "Noto Sans CJK JP", "PingFang SC", cursive`; f -= 4; } while (g.measureText(s).width > 700 && f > 24); g.fillText(s, 384, y); };
      fit(line, 78, own ? 92 : 124);
      if (own) fit(own, 58, 178);
      // (chalk is a stick dragged over stone: its line breaks where the stone's grain is high. A grain of dots taken out
      // of what was drawn, the paving's own scale; nothing added)
      const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
      let s = 1;
      for (const ch of n.id) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
      for (let i = 3; i < a.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; if (a[i] && (s >>> 24) < 70) a[i] = a[i] * 0.35; }
      g.putImageData(d, 0, 0);
      const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      return t;
    }
    function textOf(n) {
      if (!n.text) return '';
      if (typeof n.text === 'object') return n.text[ctx.lang()] || n.text.en || '';
      return n.text;
    }
    // a paper's place along its rail: the notes at one anchor tied side by side, as a shrine's rack fills
    function slotOf(n) {
      const same = notes.filter(q => q.anchor && q.anchor === n.anchor);
      const i = same.findIndex(q => q.id === n.id);
      return i <= 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.09;
    }
    function make(n) {
      const a = n.anchor ? anchors.get(n.anchor) : null;
      let obj = null, tex = null;
      if (n.kind === 'paper' && a) {
        obj = new THREE.Mesh(paperGeo, paperMat);
        const s = slotOf(n), ax = Math.cos(a.face), ay = -Math.sin(a.face); // (along the rail: across its face)
        obj.position.copy(ctx.W(a.at[0] + ax * s, a.at[1] + ay * s, a.at[2]));
        obj.rotation.y = Math.PI - a.face;
        obj.rotation.z = ((n.id.charCodeAt(n.id.length - 1) % 7) - 3) * 0.05;
      } else if (n.kind === 'sticker' && a) {
        const cell = [...n.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 3) % 4;
        obj = new THREE.Mesh(stickerGeo(a.r || 0.06, cell), stickerMat);
        const cx = a.at[0] - Math.sin(a.face) * ((a.r || 0.06) + 0.004), cy = a.at[1] - Math.cos(a.face) * ((a.r || 0.06) + 0.004);
        obj.position.copy(ctx.W(cx, cy, a.at[2] - 0.12 + (slotOf(n) * 0.9)));
        obj.rotation.y = Math.PI - a.face + Math.PI;
      } else if (n.kind === 'chalk') {
        tex = chalkTex(n);
        const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        m.name = 'others_chalk'; lit(m);
        obj = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.45), m);
        obj.rotation.x = -Math.PI / 2;
        const z = ctx.ground(n.at[0], n.at[1], n.at[2] + 0.6);
        obj.position.copy(ctx.W(n.at[0], n.at[1], (z != null ? z : n.at[2]) + 0.006));
        obj.rotation.z = n.face != null ? -n.face : ([...n.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 628) / 100;
        obj.renderOrder = 2;
      }
      if (!obj) return null;
      obj.name = `note_${n.id}`; obj.userData.note = n.id;
      obj.castShadow = false; obj.receiveShadow = n.kind !== 'chalk';
      root.add(obj);
      return { note: n, obj, tex, fade: 0 };
    }
    function drop(id) {
      const d = drawn.get(id); if (!d) return;
      root.remove(d.obj);
      if (d.note.kind !== 'paper') d.obj.geometry.dispose();
      if (d.tex) { d.tex.dispose(); d.obj.material.dispose(); }
      drawn.delete(id);
    }
    function redraw() { for (const id of [...drawn.keys()]) drop(id); sync(); }
    function sync() {
      const me = ctx.player();
      const want = notes.filter(n => Math.hypot(n.at[0] - me.x, n.at[1] - me.y) < DRAW_R);
      const chalk = want.filter(n => n.kind === 'chalk').slice(0, CHALK_N).map(n => n.id);
      const keep = new Set(want.filter(n => n.kind !== 'chalk' || chalk.includes(n.id)).map(n => n.id));
      for (const id of [...drawn.keys()]) if (!keep.has(id)) drop(id);
      for (const n of want) if (keep.has(n.id) && !drawn.has(n.id)) { const d = make(n); if (d) drawn.set(n.id, d); }
    }
    async function fetchNotes(force) {
      if (fetching || !online) return;
      const me = ctx.player();
      if (!force && Math.hypot(me.x - lastFetch.x, me.y - lastFetch.y) < FETCH_M && clockS - lastFetch.t < FETCH_S) return;
      fetching = true; lastFetch = { x: me.x, y: me.y, t: clockS };
      const r = await online.notesNear(me.x, me.y, DRAW_R + FETCH_M + 5, { limit: 60 }); // (wide enough to lay what is near you until the next fetch)
      fetching = false;
      notes = r.notes || [];
      for (const n of notes) { const d = drawn.get(n.id); if (d) d.note = n; }
      if (shown) sync();
    }
    if (window.OEI18n) OEI18n.on(() => { for (const d of drawn.values()) if (d.note.kind === 'chalk') { drop(d.note.id); } if (shown) sync(); renderUi(); });

    // ---- the walkers of other evenings
    const CAP = ctx.touch ? 1 : { high: 3, medium: 2, low: 1 }[ctx.tier] || 1;
    const ghosts = []; // { walk, rig, t, mats, alpha }
    let walks = [], walksAt = -1e9, nextGhost = 2, ghostSeq = 0;
    function ghostMaterial() {
      const m = new THREE.MeshLambertMaterial({ color: 0x9fb7e0, emissive: 0x1b2a48, transparent: true, opacity: 0, depthWrite: false });
      m.name = 'others_glass';
      m.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          { vec3 nv = normalize(normal); float rim = 1.0 - abs(dot(nv, normalize(vViewPosition)));
            gl_FragColor.rgb += vec3(0.6, 0.72, 0.95) * pow(rim, 2.0) * 1.25;
            gl_FragColor.a *= 0.42 + 0.58 * pow(rim, 1.4); }`);
      };
      return m;
    }
    const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
    depthMat.name = 'others_glass_depth';
    function dress(rig) {
      const mat = ghostMaterial(), extra = [];
      rig.root.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = false;
        if (o.isSkinnedMesh) {
          // (a pass of depth alone first, of the same skin: the glass shows its nearest face, never an arm through a body)
          const d = new THREE.SkinnedMesh(o.geometry, depthMat);
          d.bind(o.skeleton, o.bindMatrix); d.frustumCulled = false; d.renderOrder = 8; d.name = 'others_glass_depth';
          if (o.morphTargetInfluences) d.morphTargetInfluences = o.morphTargetInfluences;
          extra.push([o.parent, d]);
          o.renderOrder = 9;
        }
        o.material = mat;
      });
      for (const [p, d] of extra) p.add(d);
      return mat;
    }
    function ghostAt(w, t) {
      const P = w.pts; let j = 0;
      while (j < P.length - 2 && P[j + 1][0] < t) j++;
      const A = P[j], B = P[j + 1] || A, s = B[0] > A[0] ? Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))) : 0;
      return { x: A[1] + (B[1] - A[1]) * s, y: A[2] + (B[2] - A[2]) * s, h: Math.hypot(B[1] - A[1], B[2] - A[2]) > 0.05 ? Math.atan2(B[1] - A[1], B[2] - A[2]) : null, // (standing: the way it last faced)
        v: B[0] > A[0] ? Math.hypot(B[1] - A[1], B[2] - A[2]) / (B[0] - A[0]) : 0 };
    }
    async function spawn() {
      const me = ctx.player();
      const near = walks.filter(w => !ghosts.some(g => g.walk.id === w.id) && w.pts.some(q => Math.hypot(q[1] - me.x, q[2] - me.y) < 55));
      if (!near.length || !ctx.people) return;
      const w = near[(ghostSeq++ * 7 + Math.floor(clockS)) % near.length];
      // (begun where its path is nearest you, less a few seconds: it comes towards where you are)
      let k = 0, kd = 1e9; w.pts.forEach((q, i) => { const d = Math.hypot(q[1] - me.x, q[2] - me.y); if (d < kd) { kd = d; k = i; } });
      const t0 = Math.max(0, w.pts[k][0] - 12 - (ghostSeq % 3) * 4), ch = GHOST_CHARS[w.look % GHOST_CHARS.length];
      const g = { walk: w, rig: null, t: t0, end: w.pts[w.pts.length - 1][0], alpha: 0, mat: null, id: ghostSeq };
      ghosts.push(g);
      // (made at once from what is loaded: a character not yet in stands in by one of its sex (game.js makeRig), and is
      // asked for, for the next walker; a walker never waits on a download)
      Promise.resolve().then(() => ctx.people.need(ch)).catch(() => {});
      await null;
      if (!ghosts.includes(g)) return;
      const rig = ctx.people.make({ character: ch, clip: 'Walk' });
      if (!rig || !rig.root) { ghosts.splice(ghosts.indexOf(g), 1); return; }
      rig.root.name = `others_walker_${g.id}`;
      g.mat = dress(rig); g.rig = rig;
      root.add(rig.root);
    }
    function unspawn(g) {
      if (g.rig) { root.remove(g.rig.root); if (g.mat) g.mat.dispose(); }
      ghosts.splice(ghosts.indexOf(g), 1);
    }
    function ghostTick(dt) {
      if (!online) return;
      if (clockS - walksAt > 60) { walksAt = clockS; const me = ctx.player(); online.ghostsNear(me.x, me.y, 160, { limit: 12 }).then(r => { walks = (r.walks || []).filter(w => w.pts && w.pts.length > 2); }); }
      nextGhost -= dt;
      if (nextGhost <= 0 && ghosts.length < CAP && walks.length) { nextGhost = 6 + (ghostSeq % 4) * 3; spawn(); }
      for (const g of ghosts.slice()) {
        if (!g.rig) continue;
        g.t += dt;
        const p = ghostAt(g.walk, g.t), me = ctx.player();
        const left = g.end - g.t, far = Math.hypot(p.x - me.x, p.y - me.y);
        if (left <= 0 || far > 90) { unspawn(g); continue; }
        // (in as it comes, out as it goes: three seconds each, and fainter close to you, as a reflection is)
        const want = Math.min(1, (g.t - (g.t0 != null ? g.t0 : (g.t0 = g.t))) / 3, left / 3) * Math.min(1, Math.max(0.35, (far - 1.2) / 4));
        g.alpha += (want - g.alpha) * Math.min(1, dt * 3);
        g.mat.opacity = 0.42 * g.alpha; // (under half opaque: seen as glass is, among the crowd and through it)
        g.rig.root.visible = g.alpha > 0.01;
        const z = ctx.ground(p.x, p.y, (g.z != null ? g.z : me.z) + 0.8);
        if (z != null) g.z = z;
        g.rig.root.position.copy(ctx.W(p.x, p.y, g.z != null ? g.z : me.z));
        if (p.h != null) g.h = g.h == null ? p.h : g.h + Math.atan2(Math.sin(p.h - g.h), Math.cos(p.h - g.h)) * Math.min(1, dt * 5);
        g.rig.root.rotation.y = Math.PI - (g.h || 0);
        if (g.rig.animate) g.rig.animate(dt, p.v > 0.2 ? Math.min(1.8, p.v) : 0, 'ground', clockS);
      }
    }

    // ---- your own path over the Scramble, while Others is on: a second at a time, sent anonymised when you leave the
    // area, stop for long, or put Others away
    let trail = [], trailT = 0;
    function trailTick(dt) {
      const me = ctx.player(), a = seed.area;
      trailT += dt;
      if (trailT < 1) return;
      trailT = 0;
      const inside = a && me.mode === 'foot' && Math.hypot(me.x - a.at[0], me.y - a.at[1]) <= a.r;
      if (inside) trail.push([Math.round(clockS), me.x, me.y]);
      if ((!inside && trail.length) || trail.length >= 240) sendTrail();
    }
    function sendTrail() {
      const t = trail; trail = [];
      if (t.length > 20 && online) online.uploadWalk(t, { hour: ctx.clock(), sky: ctx.sky() });
    }

    // ---- what is shown over the picture: the line offering the note near you, the reading card, the leaving card,
    // the corner's button, and the menu's choice
    const offer = document.createElement('button');
    offer.type = 'button'; offer.id = 'g-note-offer'; offer.className = 'g-note-offer'; offer.hidden = true;
    stage.appendChild(offer);
    const card = document.createElement('div');
    card.id = 'g-note'; card.className = 'g-note'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false');
    stage.appendChild(card);
    let leaveBtn = null, reading = null, leaving = null, nearest = null;
    function acts() {
      const a = stage.querySelector('#g-walk-acts');
      if (!a) return;
      if (!leaveBtn) {
        leaveBtn = document.createElement('button');
        leaveBtn.type = 'button'; leaveBtn.id = 'g-note-leave'; leaveBtn.className = 'g-note-act';
        leaveBtn.addEventListener('click', e => { e.stopPropagation(); leave(); });
      }
      leaveBtn.innerHTML = `<i class="note" aria-hidden="true"></i><span>${esc(OEI18n.t('online.leave'))}</span>${ctx.touch ? '' : `<kbd>${esc(ctx.key('J'))}</kbd>`}`;
      // (in the corner's row only while it is offered: a button kept there hidden is still one of the row's, to whatever
      // lays the row out or reads it, tools/walk_play.js "something unseen lies over the walk's buttons")
      const want = shown && ctx.walking() && ctx.player().mode === 'foot';
      if (want && leaveBtn.parentNode !== a) a.insertBefore(leaveBtn, a.firstChild);
      else if (!want && leaveBtn.parentNode) leaveBtn.remove();
    }
    // the menu's choice: Others, hidden or shown (walk.js takes the field into the walk's Options)
    const field = document.createElement('div');
    field.className = 'field gm-others'; field.id = 'gm-others-f';
    const host = document.querySelector('#g-menu .g-panel');
    function renderField() {
      field.innerHTML = `<span class="note">${esc(OEI18n.t('online.menu.label'))}</span><div class="seg" id="gm-others" role="radiogroup"><button type="button" data-o="off" aria-pressed="${!shown}">${esc(OEI18n.t('online.menu.off'))}</button><button type="button" data-o="on" aria-pressed="${shown}">${esc(OEI18n.t('online.menu.on'))}</button></div><small class="gm-others-sub">${esc(OEI18n.t('online.menu.sub'))}</small>`;
    }
    renderField();
    if (host) host.appendChild(field);
    field.addEventListener('click', e => { const b = e.target.closest('button[data-o]'); if (b) set(b.dataset.o === 'on'); });

    function ago(day) {
      const d = Math.max(0, window.OEOnline ? OEOnline.dayOf(Date.now()) - day : 0);
      return d === 0 ? OEI18n.t('online.read.today') : d === 1 ? OEI18n.t('online.read.yesterday') : OEI18n.t('online.read.days', { n: d });
    }
    function readHtml(n) {
      const own = textOf(n);
      const meta = [T(`dyn.online.kind.${n.kind}`), n.hour != null ? hm(n.hour) : '', n.sky ? T(`dyn.walk.sky.${['clear', 'overcast', 'fog', 'drizzle', 'rain', 'storm', 'snow'].includes(n.sky) ? n.sky : 'clear'}`) : '', ago(n.day)].filter(Boolean).join(' · ');
      const stamps = OEOnline.REACTIONS.map(k => `<button type="button" class="stamp${n.reacted === k ? ' on' : ''}" data-react="${k}" ${n.reacted ? 'disabled' : ''} aria-label="${esc(T(`dyn.online.react.${k}`))}"><b aria-hidden="true">${SEAL[k]}</b><span>${esc(T(`dyn.online.react.${k}`))}</span><small class="num">${n.counts[k] || 0}</small></button>`).join('');
      return `<div class="in"><header><small>${esc(meta)}</small><button type="button" class="x" data-do="close" aria-label="${esc(OEI18n.t('online.close'))}">×</button></header>
<p class="ph">${esc(T(`dyn.online.phrase.${n.phrase}`))}</p>${own ? `<p class="own" lang="${esc(typeof n.text === 'object' ? ctx.lang() : n.lang)}">${esc(own)}</p>` : ''}
${n.mine ? `<p class="mine">${esc(OEI18n.t('online.read.mine'))}</p>` : `<div class="stamps" role="group" aria-label="${esc(OEI18n.t('online.read.leave_stamp'))}">${stamps}</div>`}
<footer>${n.mine ? '' : `<button type="button" class="rep" data-do="report">${esc(OEI18n.t('online.report.ask'))}</button>`}<span class="by">${esc(OEI18n.t('online.read.anon'))}</span></footer></div>`;
    }
    function reportHtml(n) {
      return `<div class="in"><header><small>${esc(OEI18n.t('online.report.title'))}</small><button type="button" class="x" data-do="close" aria-label="${esc(OEI18n.t('online.close'))}">×</button></header>
<p class="sub">${esc(OEI18n.t('online.report.sub'))}</p><div class="reasons">${OEOnline.REASONS.map(r => `<button type="button" data-reason="${r}">${esc(T(`dyn.online.reason.${r}`))}</button>`).join('')}</div>
<footer><button type="button" class="rep" data-do="back">${esc(OEI18n.t('online.back'))}</button></footer></div>`;
    }
    function here() {
      const me = ctx.player(), opts = [];
      for (const a of anchors.values()) {
        const d = Math.hypot(a.at[0] - me.x, a.at[1] - me.y);
        if (d < NEAR + 0.6 && Math.abs((a.ground != null ? a.ground : a.at[2]) - me.z) < 0.8 && !opts.some(o => o.kind === a.kind && o.d < d)) { for (let i = opts.length - 1; i >= 0; i--) if (opts[i].kind === a.kind) opts.splice(i, 1); opts.push({ kind: a.kind, anchor: a.id, d, at: a.at.slice() }); }
      }
      const f = ctx.ground(me.x, me.y, me.z + 0.6);
      opts.push({ kind: 'chalk', anchor: null, at: [me.x + Math.sin(me.h) * 0.9, me.y + Math.cos(me.h) * 0.9, f != null ? f : me.z], face: me.h });
      return opts;
    }
    function leaveHtml(L) {
      const free = online.flags.freeText;
      return `<div class="in"><header><small>${esc(OEI18n.t('online.leave.title'))}</small><button type="button" class="x" data-do="close" aria-label="${esc(OEI18n.t('online.close'))}">×</button></header>
<div class="forms" role="radiogroup" aria-label="${esc(OEI18n.t('online.leave.form'))}">${['paper', 'sticker', 'chalk'].map(k => { const o = L.opts.find(q => q.kind === k); return `<button type="button" data-form="${k}" aria-pressed="${L.form === k}" ${o ? '' : 'disabled'}><span>${esc(T(`dyn.online.kind.${k}`))}</span><small>${esc(o ? T(`dyn.online.form.${k}`) : OEI18n.t('online.leave.none'))}</small></button>`; }).join('')}</div>
<div class="phrases" role="radiogroup" aria-label="${esc(OEI18n.t('online.leave.words'))}">${online.phrases().map(p => `<button type="button" data-phrase="${p}" aria-pressed="${L.phrase === p}">${esc(T(`dyn.online.phrase.${p}`))}</button>`).join('')}</div>
${free ? `<label class="own"><span>${esc(OEI18n.t('online.leave.own'))}</span><input type="text" maxlength="${online.limits.textMax}" value="${esc(L.text || '')}" autocomplete="off" spellcheck="false"></label>` : ''}
<p class="sub">${esc(L.msg || OEI18n.t('online.leave.sub'))}</p>
<footer><button type="button" class="btn primary" data-do="post" ${L.phrase ? '' : 'disabled'}>${esc(OEI18n.t('online.leave.go'))}</button><button type="button" class="btn" data-do="close">${esc(OEI18n.t('online.leave.not_now'))}</button></footer></div>`;
    }
    function renderUi() {
      renderField();
      acts();
      if (reading) card.innerHTML = reading.report ? reportHtml(reading.n) : readHtml(reading.n);
      else if (leaving) card.innerHTML = leaveHtml(leaving);
      card.dataset.mode = reading ? 'read' : leaving ? 'leave' : '';
      card.hidden = !(reading || leaving);
    }
    function read(id) {
      const n = notes.find(q => q.id === id);
      if (!n) return false;
      leaving = null; reading = { n, report: false }; renderUi();
      return true;
    }
    function leave() {
      if (!shown || !online || !ctx.walking() || ctx.player().mode !== 'foot') return false;
      const opts = here();
      const best = opts.find(o => o.kind === 'paper') || opts.find(o => o.kind === 'sticker') || opts[opts.length - 1];
      reading = null; leaving = { opts, form: best.kind, phrase: null, text: '', msg: '' }; renderUi();
      return true;
    }
    function close() { reading = null; leaving = null; renderUi(); }
    card.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      e.stopPropagation();
      if (b.dataset.do === 'close') return close();
      if (b.dataset.do === 'back' && reading) { reading.report = false; return renderUi(); }
      if (b.dataset.do === 'report' && reading) { reading.report = true; return renderUi(); }
      if (b.dataset.reason && reading) {
        const id = reading.n.id; await online.report(id, b.dataset.reason);
        notes = notes.filter(q => q.id !== id); drop(id); close();
        ctx.toast(esc(OEI18n.t('online.report.done')));
        return;
      }
      if (b.dataset.react && reading && !reading.n.reacted) {
        const r = await online.react(reading.n.id, b.dataset.react);
        if (r.ok) { reading.n = Object.assign({}, reading.n, { reacted: b.dataset.react, counts: r.counts }); const i = notes.findIndex(q => q.id === reading.n.id); if (i >= 0) notes[i] = reading.n; }
        else if (r.error === 'rate') ctx.toast(esc(OEI18n.t('dyn.online.err.rate')));
        renderUi();
        return;
      }
      if (b.dataset.form && leaving) { leaving.form = b.dataset.form; return renderUi(); }
      if (b.dataset.phrase && leaving) { const i = card.querySelector('.own input'); if (i) leaving.text = i.value; leaving.phrase = b.dataset.phrase; leaving.msg = ''; return renderUi(); }
      if (b.dataset.do === 'post' && leaving && leaving.phrase) {
        const o = leaving.opts.find(q => q.kind === leaving.form) || leaving.opts[leaving.opts.length - 1];
        const i = card.querySelector('.own input'); const text = i ? i.value.trim() : '';
        const r = await online.postNote({ at: o.at, kind: o.kind, anchor: o.anchor, phrase: leaving.phrase, text, lang: ctx.lang(), hour: ctx.clock(), sky: ctx.sky() });
        if (!r.ok) { leaving.msg = T(`dyn.online.err.${['rate', 'here', 'text', 'text_off'].includes(r.error) ? r.error : 'failed'}`); return renderUi(); }
        if (o.face != null) r.note.face = o.face;
        notes.unshift(r.note); sync(); close();
        ctx.toast(esc(OEI18n.t('online.left', { time: hm(ctx.clock()) })));
      }
    });
    card.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    offer.addEventListener('click', e => { e.stopPropagation(); if (nearest) read(nearest.id); });
    // (keys while out on the walk: U reads the note near you, J leaves one; nothing while you type)
    addEventListener('keydown', e => {
      if (!shown || !ctx.walking() || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
      if (e.code === 'KeyU' && nearest && !reading) { e.preventDefault(); read(nearest.id); }
      else if (e.code === 'KeyJ' && !leaving) { e.preventDefault(); leave(); }
      else if (e.code === 'Escape' && (reading || leaving)) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
    }, true);

    function offerTick() {
      const me = ctx.player();
      let best = null, bd = NEAR;
      if (me.mode === 'foot') for (const d of drawn.values()) { const n = d.note, a = n.anchor && anchors.get(n.anchor), at = a ? a.at : n.at; const dist = Math.hypot(at[0] - me.x, at[1] - me.y); if (dist < bd && Math.abs((a && a.ground != null ? a.ground : n.at[2]) - me.z) < 1.2) { bd = dist; best = n; } }
      if (best !== nearest) {
        nearest = best;
        if (best) offer.innerHTML = `<span>${esc(T(`dyn.online.near.${best.kind}`))}</span><b>${esc(OEI18n.t('online.read.go'))}</b>${ctx.touch ? '' : `<kbd>${esc(ctx.key('U'))}</kbd>`}`;
      }
      offer.hidden = !best || !!reading || !!leaving;
    }

    function set(on) {
      shown = !!on;
      try { localStorage.setItem(KEY, shown ? '1' : '0'); } catch (e) { /* storage blocked: for this page */ }
      if (!shown) { sendTrail(); for (const id of [...drawn.keys()]) drop(id); for (const g of ghosts.slice()) unspawn(g); close(); offer.hidden = true; }
      else { boot(); fetchNotes(true); }
      renderUi();
      return shown;
    }
    let was = false, wasFoot = null, laid = { x: 1e9, y: 1e9 };
    function tick(dt) {
      clockS += dt;
      const live = shown && ctx.walking();
      root.visible = live;
      if (live !== was) { was = live; acts(); if (!live) { close(); offer.hidden = true; for (const g of ghosts.slice()) unspawn(g); sendTrail(); } else { boot(); fetchNotes(true); } }
      if (!live) return;
      { const foot = ctx.player().mode === 'foot'; if (foot !== wasFoot) { wasFoot = foot; acts(); } } // (a note is left on foot: in a car J is the autopilot's)
      fetchNotes(false);
      { const me = ctx.player(); if (Math.hypot(me.x - laid.x, me.y - laid.y) > 4) { laid = { x: me.x, y: me.y }; sync(); } } // (what is near laid again as you go, from the list fetched)
      offerTick();
      ghostTick(dt);
      trailTick(dt);
    }
    function state() {
      return { on: shown, live: shown && ctx.walking(), notes: notes.length, drawn: [...drawn.values()].map(d => ({ id: d.note.id, kind: d.note.kind, at: [d.obj.position.x, -d.obj.position.z, d.obj.position.y] })),
        ghosts: ghosts.filter(g => g.rig).map(g => ({ id: g.walk.id, alpha: +g.alpha.toFixed(2), at: [g.rig.root.position.x, -g.rig.root.position.z, g.rig.root.position.y] })),
        nearest: nearest && nearest.id, reading: reading && reading.n.id, leaving: !!leaving, trail: trail.length, status: online ? online.status() : null, walks: walks.length, anchors: anchors.size };
    }
    renderUi();
    return { tick, on: () => shown, set, leave, read, close, state, root, redraw, ready: () => boot(), api: () => online, notesNow: () => notes.slice() };
  }

  // non-indexed geometries into one (position, normal, uv)
  function merge(THREE, list) {
    const pos = [], nor = [], uv = [];
    for (let g of list) {
      if (g.index) g = g.toNonIndexed();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return out;
  }
  return { create };
})();
