// The field notebook, on the walk (docs/FINDS.md). Round the Scramble and its streets are a few dozen small things a
// walker in Shibuya notices if they look: the art on a manhole cover, a sticker on the back of a sign, a cat on the
// stone, an Inari's fox in its red bib, a plate the 1964 city left. None is marked. Nothing pulses or glows. You notice
// one by looking at it from close (the camera's gaze resting on it, near enough to see it), or by taking a photograph
// of it in photo mode, and it is written into the notebook: a page for each, your photograph on it if you took one, a
// line in your own voice, and where and when you found it. A quiet chime and the page are the reward.
//
//   - Made round you (findkit.js): a thing is made when the walk comes within load_m of it and let go beyond half as
//     far again (docs/PERFORMANCE.md "What is not seen costs nothing"). A thing of the day or of the night is made only
//     at its hour (the cat by day on Hachiko's stone, by night on a wall in Nonbei Yokocho).
//   - Noticed by looking: within its reach `see` (a thing's own, by its size), its face towards the eye, near the
//     middle of the frame, big enough on the screen to be read, nothing between (marks.js see: the walls, your own
//     body), held there DWELL seconds; a glance that passes does not count. On a phone the same, the middle of the
//     frame being where the thumbs turn the view.
//   - Photographed: photo mode's shot (photo.js snapPhoto) takes every thing in frame big enough to be read in the
//     photograph, and puts the photograph on its page (a smaller copy of the frame, kept in this browser).
//   - Kept in this browser, versioned (KEY, V): { v, found: { id: { t, min, d, m, sky, where, img } } }. A full store
//     lets the oldest photograph go first, its page kept.
//
//   create({ data: game.finds, scene, camera (getter), marks, stage, touch, low, A, isWalk(), canLook(), clock(),
//            sky(), where(x, y), daylight(), eye(), ground(x, y, z) -> the ground drawn there now, tabs() -> [another part's tab], standIn(f) -> [x, y, z] where another
//            part draws the thing now, or 'away' when it is drawn somewhere else and is not here })
//   .update(dt)   each frame on the walk; .photo(canvas) from photo mode's shot; .open(on) the notebook (J, its button)
'use strict';
window.OEFinds = (function () {
  const KEY = 'bh-notebook', V = 1;
  const DWELL = 1.1;      // s the eye rests on a thing before it is noticed (A-Frame's fuse is 1.5 s; a walker's glance is shorter)
  const MIDDLE = 0.42;    // of the frame's half-width and half-height round its middle: where the eye rests
  const LEGIBLE = 0.009;  // the least share of the frame's height a thing takes to be read: an 8 cm sticker 8 m from the chase camera, about 8 px of 900
  const PHOTO_MID = 0.85, PHOTO_LEGIBLE = 0.008;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const t = (k, o) => OEI18n.t(k, o);

  function create(o) {
    const list = (o.data && o.data.list) || [], loadM = (o.data && o.data.load_m) || 45;
    const stamps = (o.data && o.data.stamps) || []; // (the stations' stamp stands: { id, stamp, at, h, stand, src })
    const live = new Map(); // id -> { f, m (findkit's), held (s), seen }
    const stands = new Map(); // a stamp stand made round you: id -> { f, m }
    let book = load(), ui = null, open = false, page = null, slip = null, slipT = 0, frameN = 0;
    const V3 = new THREE.Vector3(), V4 = new THREE.Vector3();

    // ------------------------------------------------------------------ what this browser keeps
    function load() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      if (!s || typeof s !== 'object' || s.v !== V || typeof s.found !== 'object') return { v: V, found: {}, stamps: {} };
      const found = {}, st = {};
      for (const [id, e] of Object.entries(s.found)) if (list.some(f => f.id === id) && e && typeof e.t === 'number') found[id] = e; // (a thing taken out of the map since is not shown)
      for (const [id, e] of Object.entries(s.stamps || {})) if (stamps.some(f => f.stamp === id) && e && typeof e.t === 'number') st[id] = e; // (the stamps pressed: an optional part of version 1)
      return { v: V, found, stamps: st };
    }
    function save() {
      for (;;) {
        try { localStorage.setItem(KEY, JSON.stringify(book)); return true; } catch (e) {
          const withImg = Object.values(book.found).filter(q => q.img).sort((a, b) => a.t - b.t);
          if (!withImg.length) return false;
          withImg[0].img = ''; // (the oldest photograph lets go first; its page is kept)
        }
      }
    }

    // ------------------------------------------------------------------ made round you, at its hour
    const ofHour = f => { if (!f.hour) return true; const dl = o.daylight(); return f.hour === 'day' ? dl > 0.25 : dl <= 0.25; };
    function near(f) { const e = o.eye(); const a = f.at || f.post; return Math.hypot(a[0] - e[0], a[1] - e[1]); }
    function update(dt) {
      if (!o.isWalk()) { if (live.size) for (const id of [...live.keys()]) letGo(id); for (const S of stands.values()) { o.scene.remove(S.m.group); S.m.dispose(); } stands.clear(); return; }
      frameN++;
      // (who is near is asked every tenth frame: a few dozen distances)
      let made = false;
      if (frameN % 10 === 1) for (const f of list) {
        if (f.kind === 'place') continue; // (a hidden place is the place itself: secrets.js notes it as you stand in it)
        const d = near(f), L = live.get(f.id), want = d < loadM && ofHour(f);
        // (one made a look: made all at once, Hachiko's five held the page's thread a quarter second and more, main's walk2,
        // December 2026. o.warm, if given, is waited on before it is shown; the game gives none: game.js says why)
        if (want && !L) { if (made) continue; made = true; const m = OEFindKit.make(f, { px: o.low ? 256 : 512 }); if (m) { const L2 = { f, m, held: 0, ready: !o.warm }; if (o.warm) { m.group.visible = false; Promise.resolve(o.warm(m.group)).catch(() => {}).then(() => { L2.ready = true; m.group.visible = true; }); } o.scene.add(m.group); live.set(f.id, L2); } }
        else if (L && (d > loadM * 1.5 || !ofHour(f))) letGo(f.id);
      }
      let madeS = false;
      if (frameN % 10 === 6) for (const f of stamps) { // (the stamp stands, made and let go the same way)
        const d = near(f), S = stands.get(f.id);
        // (as the things: one made a look, hidden until its pictures and programs are in through the page's queue)
        if (d < loadM && !S) { if (madeS) continue; madeS = true; const m = OEFindKit.make(Object.assign({ kind: 'stamp', place: 'stand' }, f), { px: o.low ? 256 : 512 }); if (m) { const S2 = { f, m, ready: !o.warm }; if (o.warm) { m.group.visible = false; Promise.resolve(o.warm(m.group)).catch(() => {}).then(() => { S2.ready = true; m.group.visible = true; }); } o.scene.add(m.group); stands.set(f.id, S2); } }
        else if (S && d > loadM * 1.5) { o.scene.remove(S.m.group); S.m.dispose(); stands.delete(f.id); }
      }
      for (const L of live.values()) settle(L.m, L.f, L.f.place === 'ground'); // (each frame: a few at most, a floor asked each)
      for (const S of stands.values()) settle(S.m, S.f, true);
      const eyeW = o.camera.position, ctx = { eye: eyeW, held: false };
      const looking = o.canLook() === '';
      for (const L of live.values()) {
        if (!L.ready) continue; // (not shown yet: nothing to notice)
        // (a thing drawn by another part where it is now, o.standIn: the cat is the calico of stray.js. Its own model is
        // not drawn, and it is noticed where she is)
        { const q = o.standIn && o.standIn(L.f); if (q === 'away') { L.m.group.visible = false; L.held = 0; continue; } if (q) { L.m.group.visible = false; L.m.at.set(q[0], q[2] + 0.2, -q[1]); } else if (!L.m.group.visible) L.m.group.visible = true; }
        const ok = looking && !book.found[L.f.id] && seen(L, false);
        L.held = ok ? L.held + dt : Math.max(0, L.held - dt * 2);
        if (L.m.tick) { ctx.held = L.held > 0.4 || (book.found[L.f.id] && looking && seen(L, false, true)); L.m.tick(dt, ctx); }
        if (L.held >= DWELL) noticed(L.f, null);
      }
      if (slipT > 0 && (slipT -= dt) <= 0 && slip) slip.classList.remove('on');
    }
    // a thing laid on the ground or a stamp's stand on it, on the ground drawn now (o.ground: the walk's floor, which is the
    // city's ground until a hero level is shown and the level's from the frame it is, nav.js lift). Its height in the data
    // is the level's ground, surveyed: kept where the floor is within 3 cm of it (the city's tiles are drawn simplified to
    // 5 cm). Before the level came, the Ginza line's stand stood 6 cm over Meiji-dori and Dogenzaka's covers over the street
    // (tools/tier_ground.js HERO=off, tools/finds_play.js HERO=off, December 2026)
    function settle(M, f, on) {
      if (!on || !o.ground) return;
      const z = o.ground(f.at[0], f.at[1], f.at[2]), e = z == null ? 0 : z - f.at[2];
      const dz = Math.abs(e) <= 0.03 || Math.abs(e) > 0.15 ? 0 : e, was = M.dz || 0;
      if (dz === was) return;
      M.group.position.y += dz - was; M.at.y += dz - was; M.dz = dz;
      M.group.updateMatrixWorld(true);
    }
    function letGo(id) { const L = live.get(id); if (!L) return; o.scene.remove(L.m.group); L.m.dispose(); live.delete(id); }

    const P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), probe = m => P.copy(m.at).addScaledVector(m.n || UP, m.n && m.n.y < 0.5 ? 0.35 : 0.15); // (a wall's solid in the walking grid may stand a little proud of its drawn face)
    const headTo = v => { const h = o.head ? o.head() : null; return h ? Math.hypot(v.x - h[0], -v.z - h[1], v.y - h[2]) : o.camera.position.distanceTo(v); };
    // is the thing seen: near enough, facing the eye, near the frame's middle, big enough, and nothing between?
    function seen(L, photo, loose = false) {
      const cam = o.camera, f = L.f, m = L.m;
      const d = cam.position.distanceTo(m.at), reach = (f.see || 5) * (photo ? 2.5 : 1);
      // (near enough: the walker's own head, in the third person, for the eye's resting; the photograph's lens for a shot)
      if ((photo ? d : headTo(m.at)) > reach || d < 0.15) return false;
      if (m.n) { V3.copy(cam.position).sub(m.at).normalize(); if (V3.dot(m.n) < (f.place === 'ground' ? 0.25 : 0.2)) return false; }
      V4.copy(m.at).project(cam);
      if (V4.z > 1 || V4.z < -1) return false;
      const mid = photo ? PHOTO_MID : loose ? 0.8 : MIDDLE;
      if (Math.abs(V4.x) > mid || Math.abs(V4.y) > mid) return false;
      const share = m.size / (d * 2 * Math.tan(cam.fov * Math.PI / 360));
      if (share < (photo ? PHOTO_LEGIBLE : LEGIBLE)) return false;
      if (o.marks) { // (the walls, and your own body between: marks.js, the rules every mark of the page keeps)
        const q = probe(m); // (a point just off the face: on it, the ray would end inside the solid it is on)
        const r = o.marks.see(q.x, -q.z, q.y, { key: photo ? null : `find:${f.id}`, people: false, pad: 4 });
        if (r && (r.why === 'solid' || r.why === 'body' || r.why === 'behind')) return false;
      }
      return true;
    }

    // (why a thing is not seen now, for a harness: the first test it fails)
    function why(L) {
      const cam = o.camera, f = L.f, m = L.m, d = cam.position.distanceTo(m.at);
      if (headTo(m.at) > (f.see || 5)) return `far ${headTo(m.at).toFixed(1)}`;
      if (m.n) { V3.copy(cam.position).sub(m.at).normalize(); const c = V3.dot(m.n); if (c < (f.place === 'ground' ? 0.25 : 0.2)) return `edge-on ${c.toFixed(2)}`; }
      V4.copy(m.at).project(cam);
      if (Math.abs(V4.x) > MIDDLE || Math.abs(V4.y) > MIDDLE || V4.z > 1) return `off the middle ${V4.x.toFixed(2)},${V4.y.toFixed(2)}`;
      const share = m.size / (d * 2 * Math.tan(cam.fov * Math.PI / 360));
      if (share < LEGIBLE) return `small ${share.toFixed(3)}`;
      if (o.marks) { const q = probe(m), r = o.marks.see(q.x, -q.z, q.y, { people: false, pad: 4 }); if (r && r.why) return `marks ${r.why}`; }
      return '';
    }

    // ------------------------------------------------------------------ noticed: the chime, the slip, the page
    function noticed(f, img) {
      const had = book.found[f.id];
      if (had && (!img || had.img)) return false;
      const c = o.clock(), w = f.where || o.where(); // (the place's own name, a key of the words: dyn.finds.place)
      book.found[f.id] = had ? Object.assign(had, { img }) : { t: Date.now(), min: Math.round(c.min), d: c.d, m: c.m, sky: o.sky(), where: w, img: img || '' };
      save();
      const L = live.get(f.id); if (L) L.held = 0;
      if (!had) { if (o.A && o.A.noted) o.A.noted(); tell(f); }
      if (open) draw();
      return true;
    }
    // the slip at the corner: the notebook's paper, what it was in your hand, and the count
    function tell(f) {
      const n = Object.keys(book.found).length;
      say(OEI18n.t('finds.slip', { n, of: list.length }), t(`dyn.finds.${f.id}.name`));
    }
    // (the slip with any words: a find's, or a part keeping its page in the notebook, commissions.js)
    function say(small, big) {
      if (!slip) { slip = document.createElement('div'); slip.id = 'g-find-slip'; slip.setAttribute('role', 'status'); o.stage.append(slip); }
      slip.innerHTML = `<small>${esc(small)}</small><b>${esc(big)}</b>${o.touch ? '' : `<span>${OEI18n.t('finds.slip_key', { key: '<kbd>J</kbd>' })}</span>`}`;
      slip.classList.remove('on'); void slip.offsetWidth; slip.classList.add('on');
      slipT = 5;
    }

    // ------------------------------------------------------------------ the stations' stamps
    // (a stand within reach, in front of you and facing it: E, or a tap on the prompt, presses its stamp in the notebook)
    function action(p) {
      if (!o.isWalk() || !p || p.mode !== 'foot') return null;
      let best = null, bd = 1.6;
      for (const S of stands.values()) {
        if (!S.ready) continue; // (not shown yet: nothing to press)
        const f = S.f, dx = f.at[0] - p.x, dy = f.at[1] - p.y, d = Math.hypot(dx, dy);
        if (d > bd || Math.abs((p.z ?? f.at[2]) - f.at[2]) > 1) continue;
        if (d > 0.3 && (Math.sin(p.h) * dx + Math.cos(p.h) * dy) / d < 0.2) continue; // (in front of you)
        best = f; bd = d;
      }
      if (!best) return null;
      const had = book.stamps[best.stamp];
      return { key: 'E', walk: true, text: OEI18n.t(had ? 'finds.stamp.again' : 'finds.stamp.act', { line: t(`dyn.finds.stamp.${best.stamp}`) }), act: () => press(best.stamp) };
    }
    function press(id) {
      const c = o.clock();
      if (!book.stamps[id]) { book.stamps[id] = { t: Date.now(), min: Math.round(c.min), d: c.d, m: c.m, rot: +((Math.random() - 0.5) * 0.12).toFixed(3) }; save(); }
      if (o.A && o.A.noted) o.A.noted();
      fresh = id; page = '@stamps'; toggle(true); page = '@stamps'; make().classList.add('reading'); draw(); // (on a phone, one page at a time: the stamp page itself, its print coming up)
      return true;
    }
    let fresh = null; // (the stamp just pressed: its print comes up as ink does)
    // a print of a stamp as rubber leaves it: the design in its ink, the ink thinner where the rubber met the paper
    // less (a fine grain of the paper's tooth, and one edge a little lighter, as a stamp pressed by hand is rarely level)
    const prints = new Map();
    function printOf(id) {
      if (prints.has(id)) return prints.get(id);
      const n = 360, art = OEFindKit.stampArt(id, n), c = document.createElement('canvas'); c.width = c.height = n;
      const g = c.getContext('2d'); g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = OEFindKit.STAMPS[id].ink; g.fillRect(0, 0, n, n);
      const im = g.getImageData(0, 0, n, n), d = im.data; let h = OEFindKit.hash(id);
      const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
      const tilt = rnd() * Math.PI * 2, tx = Math.cos(tilt), ty = Math.sin(tilt);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; if (!d[i + 3]) continue; const side = 0.82 + 0.18 * (0.5 + 0.5 * ((x / n - 0.5) * tx + (y / n - 0.5) * ty) * 2); d[i + 3] = Math.round(d[i + 3] * Math.min(1, side) * (rnd() < 0.08 ? 0.45 : 0.92)); }
      g.putImageData(im, 0, 0);
      const url = c.toDataURL('image/png'); prints.set(id, url); return url;
    }
    function stampsPage() {
      const ids = Object.keys(OEFindKit.STAMPS), n = ids.filter(i => book.stamps[i]).length;
      const cells = ids.map(id => {
        const e = book.stamps[id], name = esc(t(`dyn.finds.stamp.${id}`));
        if (!e) return `<li class="gb-stamp empty"><i aria-hidden="true"></i><span>${name}</span></li>`;
        const when = `${esc(OEI18n.t('finds.book.date', { d: e.d, month: t(`dyn.walk.month.${e.m}`) }))}`;
        return `<li class="gb-stamp${fresh === id ? ' fresh' : ''}"><img src="${printOf(id)}" alt="" style="transform: rotate(${e.rot}rad)"><span>${name}</span><small>${when}</small></li>`;
      }).join('');
      fresh = null;
      return `<header><small>${esc(OEI18n.t('finds.book.stamps'))}</small><h3>${esc(OEI18n.t('finds.book.stamps_count', { n, of: ids.length }))}</h3></header><ol class="gb-stamps">${cells}</ol><p class="gb-note">${esc(OEI18n.t(n >= ids.length ? 'finds.book.stamps_all' : 'finds.book.stamps_note'))}</p>`;
    }
    // the capsule toys, as the machines at Center Gai's mouth keep them in this browser (pastimes.js, bh.gacha.v1): a
    // capsule drawn for each kind of its series, the ones you have in their colours with how many, the rest in pencil
    function gachaPage() {
      let g = null; try { g = JSON.parse(localStorage.getItem('bh.gacha.v1') || 'null'); } catch (e) { /* storage blocked */ }
      const have = (g && g.have) || {}, first = (g && g.first) || {};
      const S = window.OEGacha ? OEGacha.SERIES : [];
      const total = S.reduce((q, s) => q + s.kinds.length, 0), owned = S.reduce((q, s) => q + s.kinds.filter(k => have[k]).length, 0);
      const cap = (col, on) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 20a14 14 0 0 1 28 0z" fill="${on ? col : 'none'}" stroke="currentColor" stroke-width="1.4"/><path d="M6 20a14 14 0 0 0 28 0z" fill="${on ? 'rgba(255,255,255,0.55)' : 'none'}" stroke="currentColor" stroke-width="1.4"/><path d="M5 20h30" stroke="currentColor" stroke-width="1.4"/></svg>`;
      const rows = S.map(s => `<section class="gb-series"><b>${esc(t(`dyn.gacha.series.${s.id}`))}</b><span lang="ja">${esc(t(`dyn.gacha.series.${s.id}.jp`))}</span><ol>${s.kinds.map((k, i) => {
        const n = have[k] || 0, col = '#' + s.caps[i % s.caps.length].toString(16).padStart(6, '0');
        return `<li class="${n ? '' : 'empty'}${s.rare === k ? ' rare' : ''}">${cap(col, !!n)}<span>${n ? esc(t(`dyn.gacha.kind.${k}`)) : '?'}</span>${n > 1 ? `<small>× ${n}</small>` : n && first[k] ? `<small>${esc(first[k].slice(5).replace('-', '/'))}</small>` : ''}</li>`;
      }).join('')}</ol></section>`).join('');
      return `<header><small>${esc(OEI18n.t('finds.book.gacha'))}</small><h3>${esc(OEI18n.t('finds.book.stamps_count', { n: owned, of: total }))}</h3></header>${rows}<p class="gb-note">${esc(OEI18n.t(owned ? 'finds.book.gacha_note' : 'finds.book.gacha_none'))}</p>`;
    }

    // ------------------------------------------------------------------ photo mode's shot
    // (every thing in the frame, big enough in it: its page takes the photograph, a copy 480 wide)
    function photo(canvas) {
      if (!o.isWalk()) return [];
      const got = [];
      let img = null;
      for (const L of live.values()) {
        if (!L.ready || !seen(L, true)) continue;
        if (book.found[L.f.id] && book.found[L.f.id].img) continue;
        if (img === null) { try { const c = document.createElement('canvas'), w = 480; c.width = w; c.height = Math.round(w * canvas.height / Math.max(1, canvas.width)); c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height); img = c.toDataURL('image/jpeg', 0.7); } catch (e) { img = ''; } }
        if (noticed(L.f, img)) got.push(L.f.id);
      }
      return got;
    }

    // ------------------------------------------------------------------ the notebook
    const KINDS = ['cover', 'print', 'cat', 'shrine', 'past', 'koban', 'sign', 'street'];
    const groupOf = f => f.group || (f.kind === 'cover' ? 'cover' : f.kind === 'cat' ? 'cat' : 'street');
    function make() {
      if (ui) return ui;
      const el = document.createElement('div');
      el.id = 'g-book'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gb-title');
      el.innerHTML = `<div class="gb-in"><section class="gb-index"><header><small id="gb-title"></small><b class="gb-count"></b></header><ol class="gb-list"></ol><p class="gb-more"></p></section>
<section class="gb-page" aria-live="polite"></section>
<button type="button" class="gb-close"><span></span>${o.touch ? '' : '<kbd>J</kbd>'}</button><button type="button" class="gb-back" hidden></button></div>`;
      o.stage.append(el);
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) { if (e.target === el) toggle(false); return; }
        if (b.classList.contains('gb-close')) toggle(false);
        else if (b.classList.contains('gb-back')) { el.classList.remove('reading'); }
        else if (b.dataset.id) { page = b.dataset.id; el.classList.add('reading'); draw(); }
        else if (b.dataset.go) { const ids = order(); const i = ids.indexOf(page); page = ids[(i + +b.dataset.go + ids.length) % ids.length]; draw(); }
      });
      el.addEventListener('pointerdown', e => e.stopPropagation());
      ui = el;
      return el;
    }
    // (tabs another part keeps in the notebook: o.tabs() -> [{ id: '@...', icon, label, count, page() -> HTML }])
    const tabs = () => { try { return (o.tabs && o.tabs()) || []; } catch (e) { return []; } };
    const order = () => list.filter(f => book.found[f.id]).sort((a, b) => book.found[a.id].t - book.found[b.id].t).map(f => f.id);
    function draw() {
      const el = make(), ids = order(), n = ids.length;
      el.querySelector('#gb-title').textContent = OEI18n.t('finds.book.title');
      el.querySelector('.gb-count').textContent = OEI18n.t('finds.book.count', { n, of: list.length });
      el.querySelector('.gb-close span').textContent = OEI18n.t('finds.book.close');
      el.querySelector('.gb-back').textContent = OEI18n.t('finds.book.back');
      el.querySelector('.gb-back').hidden = !o.touch;
      const L = el.querySelector('.gb-list');
      const sn = Object.keys(book.stamps).length, gq = (() => { try { const g = JSON.parse(localStorage.getItem('bh.gacha.v1') || 'null'); return g && g.have ? Object.keys(g.have).filter(k => g.have[k]).length : 0; } catch (e) { return 0; } })();
      const extra = `<li class="gb-tab"><button type="button" data-id="@stamps" aria-current="${page === '@stamps'}"><i>◎</i><span>${esc(OEI18n.t('finds.book.stamps'))}</span><em>${sn} / ${stamps.length}</em></button></li>`
        + (window.OEGacha ? `<li class="gb-tab"><button type="button" data-id="@gacha" aria-current="${page === '@gacha'}"><i>◒</i><span>${esc(OEI18n.t('finds.book.gacha'))}</span><em>${gq} / ${OEGacha.KINDS.length}</em></button></li>` : '')
        + tabs().map(b => `<li class="gb-tab"><button type="button" data-id="${b.id}" aria-current="${page === b.id}"><i>${esc(b.icon)}</i><span>${esc(b.label)}</span><em>${esc(b.count)}</em></button></li>`).join(''); // (another part's tab: the commissions' notes, commissions.js)
      L.innerHTML = extra + ids.map((id, i) => `<li><button type="button" data-id="${id}" aria-current="${id === page}"><i>${String(i + 1).padStart(2, '0')}</i><span>${esc(t(`dyn.finds.${id}.name`))}</span></button></li>`).join('');
      el.querySelector('.gb-more').textContent = n >= list.length ? OEI18n.t('finds.book.all') : n ? OEI18n.t('finds.book.more') : OEI18n.t('finds.book.empty');
      if (!page || (page[0] !== '@' && !book.found[page]) || (page[0] === '@' && page !== '@stamps' && page !== '@gacha' && !tabs().some(b => b.id === page))) page = ids[ids.length - 1] || null;
      const P = el.querySelector('.gb-page');
      for (const b of L.querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.id === page));
      if (page === '@stamps') { P.innerHTML = stampsPage(); return; }
      if (page === '@gacha') { P.innerHTML = gachaPage(); return; }
      { const b = tabs().find(q => q.id === page); if (b) { P.innerHTML = b.page(); return; } }
      if (!page) { P.innerHTML = `<p class="gb-blank">${esc(OEI18n.t('finds.book.first'))}</p>`; return; }
      const f = list.find(q => q.id === page), e = book.found[page], i = ids.indexOf(page);
      const when = `${String(Math.floor(e.min / 60) % 24).padStart(2, '0')}:${String(e.min % 60).padStart(2, '0')}`, wh = typeof e.where === 'string' ? t(`dyn.finds.place.${e.where}`) : e.where ? `${e.where.name}${e.where.native ? ` ${e.where.native}` : ''}` : '';
      const pic = e.img ? `<figure class="gb-photo"><img src="${e.img}" alt=""><i class="tape" aria-hidden="true"></i></figure>` : `<figure class="gb-sketch">${sketch(f)}<figcaption>${esc(OEI18n.t('finds.book.no_photo'))}</figcaption></figure>`;
      P.innerHTML = `<header><small>${esc(t(`dyn.finds.group.${groupOf(f)}`))} · ${String(i + 1).padStart(2, '0')}</small><h3>${esc(t(`dyn.finds.${page}.name`))}</h3></header>${pic}<p class="gb-note">${esc(t(`dyn.finds.${page}.note`))}</p>
<p class="gb-when">${esc(wh)} · ${esc(OEI18n.t('finds.book.date', { d: e.d, month: t(`dyn.walk.month.${e.m}`) }))} · ${when}${e.sky && e.sky !== 'clear' ? ` · ${esc(t(`dyn.walk.anysky.${e.sky}`))}` : ''}</p>
<nav>${n > 1 ? `<button type="button" data-go="-1" aria-label="${esc(OEI18n.t('finds.book.prev'))}">‹</button><button type="button" data-go="1" aria-label="${esc(OEI18n.t('finds.book.next'))}">›</button>` : ''}</nav>`;
      for (const b of L.querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.id === page));
    }
    // a pencil sketch of the kind, for a page without a photograph: a few lines in the notebook's graphite
    function sketch(f) {
      const s = '<svg viewBox="0 0 200 140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" filter="url(#gb-pencil)">';
      const k = f.kind, a = f.art || '';
      let d = '';
      if (k === 'cover') d = f.round === false || a === 'hachiko' || a === 'ntt' ? '<rect x="62" y="32" width="76" height="76" rx="2"/><rect x="70" y="40" width="60" height="60"/><path d="M84 80q8-14 22-8q10 4 14-6"/>' : '<circle cx="100" cy="70" r="46"/><circle cx="100" cy="70" r="40"/><circle cx="100" cy="70" r="10"/><path d="M78 48l6 6M118 46l-4 7M70 82l8-2M128 84l-8-3M98 104l2-8"/>';
      else if (k === 'cat') d = '<path d="M52 108q0-34 40-40q28-2 48 10q14 10 14 30z"/><path d="M60 74q-6-18 4-26l6 12q8-4 16 0l4-14q8 10 2 26"/><path d="M154 106q22-4 22-22"/><path d="M72 66h4M84 66h4"/>';
      else if (k === 'beast') d = '<rect x="72" y="96" width="56" height="26"/><path d="M84 96q-2-30 12-44q-2-14 6-18q4 8 2 16q10 10 6 46"/><path d="M110 70q16-6 16-28"/>';
      else if (k === 'torii') d = '<path d="M50 40q50-8 100 0M56 50h88M66 50v74M134 50v74M60 64h80M100 40v24"/>';
      else if (k === 'mitten') d = '<path d="M80 110v-50q0-16 16-16q18 0 18 18v48zM114 74q14-4 14 8t-14 8"/><path d="M78 110h38"/>';
      else if (k === 'place' && a === 'lane') d = '<path d="M40 128L84 40M160 128L116 40M84 40h32"/><path d="M58 92h-10v-22h10M142 92h10v-22h-10"/><ellipse cx="66" cy="62" rx="6" ry="9"/><ellipse cx="134" cy="62" rx="6" ry="9"/><path d="M92 60v14M108 60v14"/>';
      else if (k === 'place') d = '<path d="M30 120h140M30 120V40M170 120V40"/><path d="M66 120V82q0-12 12-12h44q12 0 12 12v38"/><path d="M40 104q20-6 40 0t40 0t40 0"/><path d="M152 48v66M158 48v66"/>';
      else if (k === 'rail') d = '<path d="M40 120l40-90M100 120l40-90M48 104h60M58 82h58M68 60h56"/>';
      else d = '<rect x="58" y="36" width="84" height="68" rx="3"/><path d="M70 54h60M70 66h48M70 78h56M70 90h36"/>';
      return `${s}${d}</g><defs><filter id="gb-pencil"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${OEFindKit.hash(f.id) % 97}"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter></defs></svg>`;
    }
    function toggle(on = !open) {
      if (on === open) return open;
      const el = make();
      open = on; el.hidden = !on; el.classList.remove('reading');
      o.stage.classList.toggle('book-on', on);
      if (on) { if (!(page && page[0] === '@' && fresh)) page = null; draw(); const c = el.querySelector('.gb-close'); if (c) c.focus({ preventScroll: true }); }
      return open;
    }
    function key(code) { // (while it is open: the arrows turn its pages, J or Esc close it)
      if (!open) return false;
      if (code === 'Escape' || code === 'KeyJ') { toggle(false); return true; }
      if (code === 'ArrowRight' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowUp') { const ids = order(); if (ids.length) { const i = ids.indexOf(page), s = /Right|Down/.test(code) ? 1 : -1; page = ids[(i + s + ids.length) % ids.length]; draw(); } return true; }
      return true;
    }
    OEI18n.on(() => { if (open) draw(); });

    return {
      update, photo, key, open: toggle, letGo, action, press, slip: say,
      stamps: () => Object.assign({}, book.stamps), stands: () => [...stands.values()].map(S => ({ id: S.f.id, stamp: S.f.stamp, ready: !!S.ready, group: S.m.group })), standList: () => stamps.slice(),
      show: p => { page = p; if (!open) { fresh = p === '@stamps' ? fresh : null; toggle(true); } page = p; make().classList.add('reading'); draw(); }, // (a page by its id, or @stamps, @gacha)
      // (a thing found other than by looking: a hidden place stood in, secrets.js. Its page, with the chime and the slip)
      note(id) { const f = list.find(q => q.id === id); return f ? noticed(f) : false; },
      get isOpen() { return open; },
      get count() { return Object.keys(book.found).length; }, total: list.length,
      found: () => Object.assign({}, book.found),
      // (for a harness: what is made, how long the eye has rested on each, and whether it would be seen now)
      live: () => [...live.values()].map(L => ({ id: L.f.id, ready: !!L.ready, held: +L.held.toFixed(2), at: [+L.m.at.x.toFixed(3), +(-L.m.at.z).toFixed(3), +L.m.at.y.toFixed(3)], seen: seen(L, false), why: why(L), group: L.m.group })),
      lookWhy: () => o.canLook(),
      list: () => list.slice(), ofHour: id => { const f = list.find(q => q.id === id); return !!f && ofHour(f); }, // (a thing of the day or the night: whether it is made at this hour)
      forget() { book = { v: V, found: {}, stamps: {} }; save(); },
    };
  }
  return { create, KEY, V, DWELL };
})();
