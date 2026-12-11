// Photographs asked for, on the walk (docs/COMMISSIONS.md). People of the evening leave a note in the field notebook
// asking for a picture of something real round the Scramble: a Yamanote train on its viaduct, the Ginza line's car
// under the M arches, 109's name lit, the crossing at the green from above, rain on Hachiko, the koban's red lamp after
// dark, a lane of Nonbei Yokocho at night, the calico who keeps to the station's corners. The player frames it in photo
// mode (photo.js), from where they have gone to stand (near it, or high over it), and takes it. The shot is judged as the story judges a frame (story.js framed): the subject in the
// print, big enough to be read and not so big it is cut, nothing between, and its light (the hour, the rain, the
// green). There is no score screen. A shot that meets the note is kept as a print on its page, taped in, and the client
// pays into the walk's purse (purse.js earn, cash). A shot with the subject in it that misses says, once, in the note's
// own words, what it still wants.
//
//   - Eight notes, three open at the walk's start; each kept print brings the next note (LIST's order).
//   - Each subject is a thing the map draws: a point and its size (m) on the drawn world, or a thing that moves, found
//     where it is at the moment of the shot (a train's car from trains.js's timetable, the cat where she is).
//   - Kept in this browser, versioned: localStorage KEY = { v, open: [id], done: { id: { t, d, m, min, img, pay } } }.
//
//   create({ stage, touch, A, toast(text), purse() -> OEPurse, camera (getter), marks (getter), pick(ax, ay, az, bx, by, bz)
//            -> { t } | null (the first solid on a ray: collision.js pick), me() -> { x, y, z } where you are, isWalk(), ground(x, y),
//            sunAlt(), rain() (0..1), crossing() -> { x, y, walk() } | null, trains (getter: OETrains api), cat() ->
//            [x, y, z] | null, clock() -> { d, m, min }, slip(small, big) })
//   .photo(canvas)   from photo mode's shot: the notes met, their prints kept and paid; returns the ids met
//   .tab()           the notebook's tab: { id, icon, label, count }; .page() its page's HTML
//   .judge(id)       for a harness: why the frame now would not meet that note ('' when it would), and the numbers
'use strict';
window.OECommissions = (function () {
  const KEY = 'bh.commissions.v1', V = 1, FIRST = 3;
  const t = (k, o) => OEI18n.t(k, o);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // The notes. at: [x, y] map metres and up: metres over the drawn ground there (or z: a height above sea level); h: the
  // subject's own size (m), for its share of the frame's height; share: [least, most] of it; near: the most metres from
  // where you stand; above: the least metres you stand over the subject; light: 'dark' (the lamps on: the sun 2 degrees
  // under), 'night' (6 under), 'blue' (between 1 and 10 under); rain: it is raining; walk: the scramble's walk is lit.
  // move: what is found where it is at the shot ('yamanote', 'ginza', 'cat'). self: how near the subject a solid in the
  // way is its own (0.6). pay: yen, cash.
  const LIST = [
    // a Yamanote car on the viaduct past the station: rail at 21 to 24 m, a car 3.6 m tall, 20 m long
    { id: 'yamanote', move: 'yamanote', h: 3.6, self: 3, share: [0.07, 1.6], near: 220, pay: 3000 },
    // the Ginza line's yellow car standing or running under the station's M arches over Meiji-dori (ginza tracks, the
    // station's stretch: the stop at 202 m, a six-car train 96 m)
    { id: 'ginza', move: 'ginza', h: 3.5, self: 8, share: [0.05, 1.6], near: 160, pay: 3000 },
    // 109's name on its cylinder's crown, 38.5 to 48.4 m up, on the face toward the crossing (cities/shibuya/scramble.py S109)
    { id: 's109', at: [236.09, -993.33], up: 43.45, h: 9.9, self: 9, share: [0.07, 0.95], near: 260, light: 'dark', pay: 2500 },
    // the crossing from above while its walk is lit: the scramble's box about 40 m across, the lens 25 m over it at least
    { id: 'green', move: 'crossing', h: 40, share: [0.25, 4], near: 420, above: 25, walk: true, pay: 3500 },
    // Hachiko on his pedestal in the rain: the bronze and the stone together about 2.2 m
    { id: 'hachiko', at: [374.79, -1046.45], up: 1.2, h: 2.2, self: 1.5, share: [0.12, 1.1], near: 16, rain: true, pay: 2500 },
    // the koban at the station's square after dark, its red lamp lit: 6.6 m to its roof (scramble.py KOBAN)
    { id: 'koban', at: [411.6, -1018.9], up: 3.6, h: 6.6, self: 5, share: [0.18, 1.2], near: 40, light: 'night', pay: 2000 },
    // a lane of Nonbei Yokocho after dark, taken from in it: its eaves about 4 m
    { id: 'nonbei', at: [448.6, -964.6], up: 2.2, h: 4, share: [0.2, 1.6], near: 14, light: 'night', pay: 2000 },
    // the calico, wherever she is when you find her: a cat about 0.35 m
    { id: 'cat', move: 'cat', h: 0.35, self: 0.5, share: [0.06, 0.9], near: 8, pay: 1500 },
  ];
  const MID = 0.72; // (the subject's point within this share of the frame's half-width and half-height: inside the print, off its edge)

  function create(o) {
    let book = load(), V3 = null, said = ''; // (said: the last word a missed note gave, for a harness)
    function load() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      if (!s || s.v !== V || !Array.isArray(s.open) || typeof s.done !== 'object') return { v: V, open: LIST.slice(0, FIRST).map(q => q.id), done: {} };
      const ids = new Set(LIST.map(q => q.id));
      return { v: V, open: s.open.filter(i => ids.has(i)), done: Object.fromEntries(Object.entries(s.done).filter(([i, e]) => ids.has(i) && e && typeof e.t === 'number')) };
    }
    function save() {
      for (;;) {
        try { localStorage.setItem(KEY, JSON.stringify(book)); return true; } catch (e) {
          const withImg = Object.values(book.done).filter(q => q.img).sort((a, b) => a.t - b.t);
          if (!withImg.length) return false;
          withImg[0].img = ''; // (the oldest print lets go first; its page keeps that it was paid)
        }
      }
    }

    // ---- where the subject is now: [{ x, y, z, h }] (a moving thing may be in several places: each car of a train)
    function dark(tr, d) { const D = tr.dark; if (!D) return false; for (const q of D) if (d > q[0] && d < q[1]) return true; return false; }
    function where(c) {
      if (c.move === 'yamanote' || c.move === 'ginza') {
        const T = o.trains, out = [];
        if (!T || !T.live) return out;
        for (const tr of T.live) {
          const s = tr.s; if (!s || !s.tr || !s.tr.c || s.tr.line !== c.move) continue;
          const [h0, h1] = s.tr.hide_m || [-Infinity, Infinity];
          for (let i = 0; i < s.cars; i++) {
            const d = tr.x + (s.len / 2 - (i + 0.5) * s.S.len);
            if (d < h0 || d > h1 || dark(s.tr, d)) continue;
            if (c.move === 'ginza' && (d < 140 || d > 256)) continue; // (under the station's arches, not on the viaduct to it)
            const p = s.tr.c.at(d, {});
            out.push({ x: p.x, y: p.y, z: p.z + 1.9, h: c.h });
          }
        }
        return out;
      }
      if (c.move === 'cat') { const p = o.cat && o.cat(); return p ? [{ x: p[0], y: p[1], z: p[2] + 0.18, h: c.h }] : []; }
      if (c.move === 'crossing') { const X = o.crossing && o.crossing(); return X ? [{ x: X.x, y: X.y, z: o.ground(X.x, X.y) + 1.5, h: c.h }] : []; }
      return [{ x: c.at[0], y: c.at[1], z: c.z != null ? c.z : o.ground(c.at[0], c.at[1]) + (c.up || 0), h: c.h }];
    }

    // ---- the frame judged, as the story judges its frames: '' when it meets the note, else the first thing it misses.
    // Each place the subject is is tried; the one nearest to meeting it says why.
    const RANK = ['out', 'far', 'edge', 'small', 'tight', 'solid', 'body', 'above', 'light', 'rain', 'walk'];
    function judge(c) {
      const cam = o.camera, P = where(c);
      if (!V3) V3 = new THREE.Vector3();
      if (!P.length) return { why: c.move === 'cat' ? 'nocat' : c.move ? 'none' : 'out' };
      if (o.marks && o.marks.frame) try { o.marks.frame(); } catch (e) { /* the marks keep last frame's matrices */ }
      const tanH = 2 * Math.tan(cam.fov * Math.PI / 360);
      let best = null;
      for (const p of P) {
        const r = one(c, p, cam, tanH);
        if (!best || RANK.indexOf(r.why || 'zz') > RANK.indexOf(best.why || 'zz') || !r.why) best = r;
        if (!r.why) break;
      }
      return best;
    }
    function one(c, p, cam, tanH) {
      V3.set(p.x, p.z, -p.y);
      const d = cam.position.distanceTo(V3);
      V3.project(cam);
      const q = { x: +V3.x.toFixed(3), y: +V3.y.toFixed(3), d: +d.toFixed(1), share: +(p.h / Math.max(0.01, d * tanH)).toFixed(3) };
      if (V3.z > 1 || V3.z < -1 || Math.abs(V3.x) > 1 || Math.abs(V3.y) > 1) return Object.assign(q, { why: 'out' });
      // (near enough and high enough: where you stand, on foot, at the wheel or in the air, not where photo mode's lens has
      // been swung to. The lens may go 300 m from you to compose; the note asks that you went there)
      const me = o.me ? o.me() : { x: cam.position.x, y: -cam.position.z, z: cam.position.y };
      q.me = +Math.hypot(me.x - p.x, me.y - p.y, me.z - p.z).toFixed(1);
      if (q.me > c.near) return Object.assign(q, { why: 'far' });
      if (Math.abs(V3.x) > MID || Math.abs(V3.y) > MID) return Object.assign(q, { why: 'edge' });
      if (q.share < c.share[0]) return Object.assign(q, { why: 'small' });
      if (q.share > c.share[1]) return Object.assign(q, { why: 'tight' });
      // (nothing between: the city's solids, a ray from the lens to the subject through the walking grid's solids, a hit
      // within `self` metres of the subject being its own (a building's walls, a station's box round its platforms); and
      // your own body, as a mark of the page is hidden by it: marks.js)
      if (o.pick) { const h = o.pick(cam.position.x, -cam.position.z, cam.position.y, p.x, p.y, p.z); if (h && (1 - h.t) * d > (c.self || 0.6)) return Object.assign(q, { why: 'solid' }); }
      if (o.marks) { const r = o.marks.see(p.x, p.y, p.z, { people: false, solid: false, words: false, pad: 4 }); if (r && r.why === 'body') return Object.assign(q, { why: 'body' }); }
      if (c.above != null && me.z - p.z < c.above) return Object.assign(q, { why: 'above' });
      const alt = o.sunAlt();
      if (c.light === 'dark' && alt > -2) return Object.assign(q, { why: 'light' });
      if (c.light === 'night' && alt > -6) return Object.assign(q, { why: 'light' });
      if (c.light === 'blue' && (alt > -1 || alt < -10)) return Object.assign(q, { why: 'light' });
      if (c.rain && o.rain() < 0.1) return Object.assign(q, { why: 'rain' });
      if (c.walk) { const X = o.crossing && o.crossing(); if (!X || !X.walk()) return Object.assign(q, { why: 'walk' }); }
      return Object.assign(q, { why: '' });
    }

    // ---- photo mode's shot: every open note it meets kept and paid; else a word from the nearest miss
    function photo(canvas) {
      if (!o.isWalk()) return [];
      const met = [];
      let img = null, miss = null;
      for (const id of book.open.slice()) {
        const c = LIST.find(q => q.id === id); if (!c) continue;
        const r = judge(c);
        if (!r.why) {
          if (img === null) { try { const k = document.createElement('canvas'), w = 480; k.width = w; k.height = Math.round(w * canvas.height / Math.max(1, canvas.width)); k.getContext('2d').drawImage(canvas, 0, 0, k.width, k.height); img = k.toDataURL('image/jpeg', 0.72); } catch (e) { img = ''; } }
          kept(c, img); met.push(id);
        // (the word is for the note whose subject is nearest the frame's middle: the one the shot was of, not the first open)
        } else if (r.why !== 'out' && r.why !== 'none' && r.why !== 'nocat' && r.why !== 'far') { const k = Math.hypot(r.x || 0, r.y || 0); if (!miss || k < miss.k) miss = { c, why: r.why, k }; }
      }
      if (met.length) {
        const P = o.purse && o.purse(), pay = met.reduce((s, id) => s + LIST.find(q => q.id === id).pay, 0);
        if (P) { P.earn(pay, `commission:${met.join(',')}`, 'cash'); P.show({ for: 5, which: 'cash' }); }
        if (o.A && o.A.noted) o.A.noted();
        const c = LIST.find(q => q.id === met[met.length - 1]);
        if (o.slip) o.slip(OEI18n.t('comm.slip.kept', { client: t(`dyn.comm.${c.id}.client`), pay: pay.toLocaleString('en') }), t(`dyn.comm.${c.id}.title`));
      } else if (miss) { said = OEI18n.t('comm.miss', { client: t(`dyn.comm.${miss.c.id}.client`), why: t(`dyn.comm.why.${miss.why}`) }); if (o.toast) { const w = said; setTimeout(() => o.toast(w), 1200); } } // (after the shot's own notices: the saved file, a view of Shibuya, a find; the HUD keeps three, and the word, said first, was pushed off them unread)
      return met;
    }
    function kept(c, img) {
      const k = o.clock();
      book.done[c.id] = { t: Date.now(), d: k.d, m: k.m, min: Math.round(k.min), img: img || '', pay: c.pay };
      book.open = book.open.filter(i => i !== c.id);
      // (the next note: the first in LIST's order neither open nor kept)
      const next = LIST.find(q => !book.done[q.id] && !book.open.includes(q.id));
      if (next) book.open.push(next.id);
      save();
    }

    // ---- the notebook's tab and page (finds.js draws them among its own)
    const tab = () => ({ id: '@comm', icon: '✉', label: OEI18n.t('comm.tab'), count: `${Object.keys(book.done).length} / ${LIST.length}` });
    function page() {
      const notes = LIST.filter(c => book.open.includes(c.id) || book.done[c.id]);
      const cell = c => {
        const e = book.done[c.id];
        const head = `<small>${esc(t(`dyn.comm.${c.id}.client`))}</small><b>${esc(t(`dyn.comm.${c.id}.title`))}</b>`;
        if (!e) return `<li class="gc-note"><div>${head}<p>${esc(t(`dyn.comm.${c.id}.ask`))}</p><em>${esc(OEI18n.t('comm.pay', { pay: c.pay.toLocaleString('en') }))}</em></div></li>`;
        const when = `${t('finds.book.date', { d: e.d, month: t(`dyn.walk.month.${e.m}`) })} · ${String(Math.floor(e.min / 60) % 24).padStart(2, '0')}:${String(e.min % 60).padStart(2, '0')}`;
        const pic = e.img ? `<figure class="gb-photo"><img src="${e.img}" alt=""><i class="tape" aria-hidden="true"></i></figure>` : '';
        return `<li class="gc-note done">${pic}<div>${head}<p>${esc(t(`dyn.comm.${c.id}.thanks`))}</p><em>${esc(OEI18n.t('comm.paid', { pay: e.pay.toLocaleString('en'), when }))}</em></div></li>`;
      };
      const n = Object.keys(book.done).length;
      return `<header><small>${esc(OEI18n.t('comm.tab'))}</small><h3>${esc(t('finds.book.stamps_count', { n, of: LIST.length }))}</h3></header><ol class="gc-notes">${notes.map(cell).join('')}</ol><p class="gb-note">${esc((n >= LIST.length ? OEI18n.t('comm.all') : OEI18n.t('comm.how')))}</p>`;
    }

    return {
      photo, tab, page, LIST, get said() { return said; },
      open: () => book.open.slice(), done: () => Object.assign({}, book.done),
      judge: id => { const c = LIST.find(q => q.id === id); return c ? judge(c) : { why: 'unknown' }; },
      where: id => { const c = LIST.find(q => q.id === id); return c ? where(c) : []; },
      // (for a harness: a note opened, or the notebook as new)
      offer(id) { if (!book.open.includes(id) && !book.done[id]) { book.open.push(id); save(); } },
      forget() { book = { v: V, open: LIST.slice(0, FIRST).map(q => q.id), done: {} }; save(); },
    };
  }
  return { create, KEY };
})();
