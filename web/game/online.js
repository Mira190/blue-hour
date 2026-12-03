// Others on the walk (docs/ONLINE.md): notes left in the city, and the faint walkers of other evenings. This is the
// interface alone, and what stands behind it now: no server, no account, no key. The drawing of it is traces.js.
//
// Blue Hour is about being alone in a crowd at the hour the lights come on; the layer is built to that. Nobody is seen
// live and nobody is named: a note carries what was said, where, at what hour of the walk's own clock and on which day,
// and nothing of who; a walker is a path across the Scramble replayed on another evening, its ends cut off, its time
// of day thrown away and its look drawn from the crowd's. What may be said starts as phrases the game wrote (in the
// player's language, read in the reader's); a line of one's own is behind a flag, and filtered.
//
// The API, version 1. Every call returns a Promise and never throws: a failure resolves { ok: false, error } (below).
//   const on = OEOnline.create({ place: 'shibuya', seed, backend: 'local' | 'remote', endpoint, flags, storage, now })
//   on.version                      -> 1
//   on.status()                     -> { backend, connected, queued, error }
//   on.phrases()                    -> ['waited', ...] (the phrase ids; their words: dyn.online.phrase.<id>)
//   on.postNote(draft)              -> { ok, note } | { ok: false, error: 'rate' | 'here' | 'invalid' | 'text_off' | 'text' }
//        draft: { at: [x, y, z], kind: 'paper' | 'sticker' | 'chalk', anchor: id | null, phrase, text?, lang, hour, sky }
//   on.notesNear(x, y, r, { limit }) -> { ok, notes: [note] } (nearest first, hidden and reported left out)
//   on.react(id, kind)              -> { ok, counts } | { ok: false, error: 'rate' | 'again' | 'none' }
//   on.report(id, reason)           -> { ok } (the note is hidden from this browser at once)
//   on.ghostsNear(x, y, r, { limit }) -> { ok, walks: [walk] }
//   on.uploadWalk(points, { hour, sky }) -> { ok, walk } | { ok: false, error: 'short' | 'off' | 'rate' }
//        points: [[t s, x m, y m], ...] as walked; what is kept is anonymised here, before any backend sees it (anonWalk)
//   on.flush()                      -> { ok, sent } (what waited in the outbox while the remote was away)
//
//   note: { v: 1, id, at: [x, y, z], kind, anchor, phrase, text, lang, hour (minute of the walk's clock), sky, day
//           (days since 1 Jan 2026: no time of day), counts: { thanks, same, light }, mine, reacted }
//   walk: { v: 1, id, pts: [[t, x, y], ...] (1 s, 0.5 m), look (0..LOOKS-1), hour, sky, mine }
// The HTTP contract a remote backend keeps is in docs/ONLINE.md and contracts/online.json; RemoteBackend below is its
// client, written and not connected (no endpoint is configured anywhere: create() with backend 'remote' and no endpoint
// answers { ok: false, error: 'not_connected' } and keeps writes in the outbox).
'use strict';
(function (root) {
  const VERSION = 1;
  const KINDS = ['paper', 'sticker', 'chalk'];
  const REACTIONS = ['thanks', 'same', 'light'];
  const REASONS = ['unkind', 'personal', 'spam', 'other'];
  const PHRASES = ['waited', 'late', 'lights', 'rain', 'somewhere', 'quiet', 'look_up', 'whoever', 'all_right', 'last_train', 'first_time', 'longer'];
  const LOOKS = 6;
  // the limits, the same here as a server keeps (docs/ONLINE.md "Rate limits")
  const LIMITS = { notes: [3, 600], notesDay: [8, 86400], reacts: [30, 600], walks: [4, 3600], textMax: 48, placeM: 4, keepOwn: 24, keepWalks: 6, ttlDays: 30 };
  const DAY0 = Date.UTC(2026, 0, 1);
  const dayOf = ms => Math.floor((ms - DAY0) / 86400000);

  // ---- a line of one's own (behind flags.freeText): what it may not hold. A server runs its own check after this one
  // (and a person reads what is reported); this one says no before anything is sent, so nothing that names or reaches
  // a person leaves the browser by mistake.
  const BLOCK = []; // (words refused outright: kept on the server, docs/ONLINE.md "Moderation"; none shipped in the page)
  function textProblem(s) {
    if (typeof s !== 'string') return 'text';
    const t = s.normalize('NFKC').trim();
    if (!t) return null;
    if ([...t].length > LIMITS.textMax) return 'text';
    if (/[\u0000-\u001f\u007f<>]/.test(t)) return 'text';
    if (/(https?:|www\.|\.(com|net|org|jp|cn|io|me|app|ly)\b|\/\/)/i.test(t)) return 'text'; // a link
    if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t) || /(^|\s)@\w/.test(t)) return 'text'; // an address, a handle
    if ((t.match(/\d/g) || []).length >= 6) return 'text'; // a number to ring, a code, a plate
    if (/(line|wechat|weixin|vx|insta|ig|tiktok|discord|telegram|kakao|qq)\s*[:：]/i.test(t)) return 'text';
    const low = t.toLowerCase();
    if (BLOCK.some(w => low.includes(w))) return 'text';
    return null;
  }
  const cleanText = s => (typeof s === 'string' ? s.normalize('NFKC').replace(/\s+/g, ' ').trim() : '');

  function validDraft(d, flags) {
    if (!d || typeof d !== 'object') return 'invalid';
    if (!Array.isArray(d.at) || d.at.length !== 3 || !d.at.every(Number.isFinite)) return 'invalid';
    if (!KINDS.includes(d.kind)) return 'invalid';
    if (!PHRASES.includes(d.phrase)) return 'invalid';
    if (d.kind !== 'chalk' && !d.anchor) return 'invalid'; // (paper and a sticker are on something: an anchor of the map's)
    if (d.text) { if (!flags.freeText) return 'text_off'; if (textProblem(d.text)) return 'text'; }
    return null;
  }

  // ---- a walk, anonymised before any backend sees it: only what lies inside the place's public area (the hero level
  // round the Scramble); its first and last CUT metres cut away, so neither where it began nor where it ended is kept;
  // resampled to a second and rounded to half a metre; its clock time thrown away (t from 0), its hour kept to the
  // quarter. Too short to be a walk (a few steps, or what is left after the cuts): nothing.
  const CUT = 25, MIN_M = 40, MIN_S = 20, MAX_S = 240;
  function anonWalk(points, area) {
    if (!Array.isArray(points)) return null;
    let p = points.filter(q => Array.isArray(q) && q.length >= 3 && q.every(Number.isFinite));
    if (area) p = p.filter(q => Math.hypot(q[1] - area.at[0], q[2] - area.at[1]) <= area.r);
    if (p.length < 2) return null;
    // (the longest run without a gap: a walk out of the area and back is two, the longer kept)
    let best = [], run = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const gap = p[i][0] - p[i - 1][0] > 5 || Math.hypot(p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]) > 12;
      if (gap) { if (run.length > best.length) best = run; run = []; }
      run.push(p[i]);
    }
    if (run.length > best.length) best = run;
    p = best;
    const cum = [0];
    for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
    const len = cum[cum.length - 1];
    if (len - 2 * CUT < MIN_M) return null;
    let a = 0, b = p.length - 1;
    while (a < b && cum[a] < CUT) a++;
    while (b > a && len - cum[b] < CUT) b--;
    p = p.slice(a, b + 1);
    const t0 = p[0][0], T = Math.min(p[p.length - 1][0] - t0, MAX_S);
    if (T < MIN_S) return null;
    const out = [];
    for (let t = 0, j = 0; t <= T; t += 1) {
      while (j < p.length - 2 && p[j + 1][0] - t0 < t) j++;
      const A = p[j], B = p[j + 1] || A, s = B[0] > A[0] ? Math.min(1, Math.max(0, (t + t0 - A[0]) / (B[0] - A[0]))) : 0;
      const q = [t, Math.round((A[1] + (B[1] - A[1]) * s) * 2) / 2, Math.round((A[2] + (B[2] - A[2]) * s) * 2) / 2];
      const l = out[out.length - 1];
      if (!l || l[1] !== q[1] || l[2] !== q[2] || t === T) out.push(q);
    }
    return out.length >= 3 ? out : null;
  }

  // ---- limits: a sliding window of times per kind, kept with what the backend keeps
  function allowed(log, kind, now, [n, s]) {
    const t = (log[kind] || []).filter(x => now - x < s * 1000);
    log[kind] = t;
    return t.length < n;
  }
  const near = (a, b, m) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= m;
  const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const copy = o => JSON.parse(JSON.stringify(o));

  // ---- the local backend: what this browser left, reacted to and reported, in localStorage under one key, beside the
  // place's seeded notes and walks (web/data/<place>/online.json). Nothing leaves the browser.
  function LocalBackend({ seed, storage, now, key, area }) {
    const KEY = key || 'bh-online-v1';
    let st = null;
    const load = () => {
      if (st) return st;
      try { st = JSON.parse(storage && storage.getItem(KEY)) || null; } catch (e) { st = null; }
      if (!st || st.v !== VERSION) st = { v: VERSION, notes: [], walks: [], reacts: {}, reports: {}, counts: {}, log: {} };
      return st;
    };
    const save = () => { try { if (storage) storage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage full or blocked: kept for this page */ } };
    const seedNotes = ((seed && seed.notes) || []).map(n => Object.assign({ v: VERSION, counts: {}, day: dayOf(now()) - (n.ago || 0) }, n, { seed: true }));
    const seedWalks = ((seed && seed.walks) || []).map((w, i) => Object.assign({ v: VERSION, look: i % LOOKS }, w, { seed: true }));
    const shape = n => {
      const s = load(), c = Object.assign({ thanks: 0, same: 0, light: 0 }, n.counts || {});
      for (const k of REACTIONS) c[k] += (s.counts[n.id] || {})[k] || 0;
      return { v: VERSION, id: n.id, at: n.at, kind: n.kind, anchor: n.anchor || null, phrase: n.phrase, text: n.text || '', lang: n.lang || 'en', hour: n.hour != null ? n.hour : null, sky: n.sky || null, day: n.day, counts: c, mine: !!n.mine, reacted: s.reacts[n.id] || null, seed: !!n.seed };
    };
    return {
      name: 'local', connected: () => true,
      async notes(x, y, r, limit) {
        const s = load(), today = dayOf(now());
        const all = seedNotes.concat(s.notes).filter(n => !s.reports[n.id] && (n.seed || today - n.day <= LIMITS.ttlDays) && near(n.at, [x, y], r));
        all.sort((a, b) => Math.hypot(a.at[0] - x, a.at[1] - y) - Math.hypot(b.at[0] - x, b.at[1] - y));
        return { ok: true, notes: all.slice(0, limit).map(shape) };
      },
      async post(d) {
        const s = load(), t = now();
        if (!allowed(s.log, 'notes', t, LIMITS.notes) || !allowed(s.log, 'notesDay', t, LIMITS.notesDay)) return { ok: false, error: 'rate' };
        if (s.notes.some(n => n.mine && n.day === dayOf(t) && near(n.at, d.at, LIMITS.placeM))) return { ok: false, error: 'here' }; // (one of yours to a spot a day)
        const n = { id: 'l-' + id(), at: d.at.map(v => Math.round(v * 100) / 100), kind: d.kind, anchor: d.anchor || null, phrase: d.phrase, text: cleanText(d.text), lang: d.lang, hour: d.hour, sky: d.sky, day: dayOf(t), counts: {}, mine: true };
        s.notes.push(n); s.log.notes.push(t); s.log.notesDay.push(t);
        if (s.notes.length > LIMITS.keepOwn) s.notes.splice(0, s.notes.length - LIMITS.keepOwn);
        save();
        return { ok: true, note: shape(n) };
      },
      async react(nid, kind) {
        const s = load(), t = now();
        const n = seedNotes.concat(s.notes).find(q => q.id === nid);
        if (!n) return { ok: false, error: 'none' };
        if (s.reacts[nid]) return { ok: false, error: 'again' };
        if (!allowed(s.log, 'reacts', t, LIMITS.reacts)) return { ok: false, error: 'rate' };
        s.reacts[nid] = kind; (s.counts[nid] = s.counts[nid] || {})[kind] = ((s.counts[nid] || {})[kind] || 0) + 1; s.log.reacts.push(t);
        save();
        return { ok: true, counts: shape(n).counts };
      },
      async report(nid, reason) { const s = load(); s.reports[nid] = reason; save(); return { ok: true }; },
      async walks(x, y, r, limit) {
        const s = load();
        const all = seedWalks.concat(s.walks).filter(w => w.pts.some(q => Math.hypot(q[1] - x, q[2] - y) <= r));
        return { ok: true, walks: all.slice(0, limit).map(w => ({ v: VERSION, id: w.id, pts: w.pts, look: w.look, hour: w.hour != null ? w.hour : null, sky: w.sky || null, mine: !!w.mine })) };
      },
      async upload(w) {
        const s = load(), t = now();
        if (!allowed(s.log, 'walks', t, LIMITS.walks)) return { ok: false, error: 'rate' };
        const k = Object.assign({ id: 'w-' + id(), look: Math.floor(Math.random() * LOOKS), mine: true }, w);
        s.walks.push(k); s.log.walks.push(t);
        if (s.walks.length > LIMITS.keepWalks) s.walks.splice(0, s.walks.length - LIMITS.keepWalks);
        save();
        return { ok: true, walk: k };
      },
      clear() { st = null; try { if (storage) storage.removeItem(KEY); } catch (e) { /* storage blocked */ } }
    };
  }

  // ---- the remote backend: the client of the HTTP contract (docs/ONLINE.md), not connected. With no endpoint every
  // call answers not_connected at once; with one (only when the owner has stood a server up and said so) each request
  // carries the contract's version and an anonymous token (a random number this browser made, rotated monthly, never
  // tied to an account), times out after 6 s, and is tried again twice on a network error or a 5xx, backing off.
  function RemoteBackend({ endpoint, place, storage, fetchImpl, now }) {
    const F = fetchImpl || (typeof fetch === 'function' ? fetch.bind(root) : null);
    const token = () => {
      const k = 'bh-online-token', month = new Date(now()).toISOString().slice(0, 7);
      try { const t = JSON.parse(storage.getItem(k)); if (t && t.m === month) return t.t; } catch (e) { /* none yet */ }
      const t = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');
      try { storage.setItem(k, JSON.stringify({ m: month, t })); } catch (e) { /* storage blocked: a token for this page */ }
      return t;
    };
    async function call(method, path, body) {
      if (!endpoint || !F) return { ok: false, error: 'not_connected' };
      let wait = 600;
      for (let tries = 0; ; tries++) {
        let res = null;
        try {
          const ac = typeof AbortController === 'function' ? new AbortController() : null, to = ac && setTimeout(() => ac.abort(), 6000);
          res = await F(endpoint.replace(/\/$/, '') + path, { method, headers: { 'content-type': 'application/json', 'x-bh-api': String(VERSION), authorization: `Bearer ${token()}` }, body: body ? JSON.stringify(body) : undefined, signal: ac && ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (to) clearTimeout(to);
        } catch (e) { res = null; }
        if (res && res.status < 500) {
          let j = {};
          try { j = await res.json(); } catch (e) { /* no body */ }
          if (res.ok) return Object.assign({ ok: true }, j);
          return { ok: false, error: j.error || (res.status === 429 ? 'rate' : res.status === 410 ? 'gone' : 'invalid'), retry: j.retry_s || null };
        }
        if (tries >= 2) return { ok: false, error: 'offline' };
        await new Promise(r => setTimeout(r, wait)); wait *= 3;
      }
    }
    const q = o => '?' + Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const P = encodeURIComponent(place);
    return {
      name: 'remote', connected: () => !!endpoint,
      notes: (x, y, r, limit) => call('GET', `/v1/places/${P}/notes${q({ x: x.toFixed(1), y: y.toFixed(1), r: Math.round(r), limit })}`),
      post: d => call('POST', `/v1/places/${P}/notes`, d),
      react: (nid, kind) => call('POST', `/v1/notes/${encodeURIComponent(nid)}/reactions`, { kind }),
      report: (nid, reason) => call('POST', `/v1/notes/${encodeURIComponent(nid)}/reports`, { reason }),
      walks: (x, y, r, limit) => call('GET', `/v1/places/${P}/walks${q({ x: x.toFixed(1), y: y.toFixed(1), r: Math.round(r), limit })}`),
      upload: w => call('POST', `/v1/places/${P}/walks`, w)
    };
  }

  // ---- the facade: checks what is asked before any backend sees it, keeps the remote's writes in an outbox while it is
  // away and its reads in a cache, and answers from the cache (marked stale) when it cannot reach it
  function create(o = {}) {
    const now = o.now || (() => Date.now());
    const storage = o.storage !== undefined ? o.storage : (() => { try { return root.localStorage; } catch (e) { return null; } })();
    const flags = Object.assign({ freeText: false, uploadWalks: true }, o.flags || {});
    const place = o.place || 'shibuya', area = o.area || (o.seed && o.seed.area) || null;
    const B = o.backend === 'remote' ? RemoteBackend({ endpoint: o.endpoint || null, place, storage, fetchImpl: o.fetch, now }) : LocalBackend({ seed: o.seed, storage, now, key: o.key, area });
    const OUT = 'bh-online-outbox';
    let error = null;
    const outbox = () => { try { return JSON.parse(storage.getItem(OUT)) || []; } catch (e) { return []; } };
    const keepOut = l => { try { storage.setItem(OUT, JSON.stringify(l.slice(-20))); } catch (e) { /* storage blocked */ } };
    const cache = new Map();
    const safe = async (f, fallback) => {
      try { const r = await f(); if (r && r.ok === false && r.error !== 'rate' && r.error !== 'again') error = r.error; else if (r && r.ok) error = null; return r || fallback; }
      catch (e) { error = 'failed'; return Object.assign({ ok: false, error: 'failed' }, fallback && { fallback }); }
    };
    const offline = e => e === 'offline' || e === 'not_connected' || e === 'failed';
    async function write(kind, args, f) {
      const r = await safe(f);
      if (B.name === 'remote' && !r.ok && offline(r.error)) { keepOut(outbox().concat([{ kind, args, at: now() }])); return Object.assign({}, r, { queued: true }); }
      return r;
    }
    const api = {
      version: VERSION, flags, kinds: KINDS.slice(), reactions: REACTIONS.slice(), reasons: REASONS.slice(), looks: LOOKS, limits: Object.assign({}, LIMITS),
      status: () => ({ backend: B.name, connected: B.connected(), queued: outbox().length, error }),
      phrases: () => PHRASES.slice(),
      textProblem,
      async postNote(draft) {
        const bad = validDraft(draft, flags);
        if (bad) return { ok: false, error: bad };
        const d = { v: VERSION, at: draft.at.slice(), kind: draft.kind, anchor: draft.anchor || null, phrase: draft.phrase, text: draft.text ? cleanText(draft.text) : '', lang: ['en', 'zh', 'ja'].includes(draft.lang) ? draft.lang : 'en', hour: Number.isFinite(draft.hour) ? Math.round(draft.hour) % 1440 : null, sky: typeof draft.sky === 'string' ? draft.sky.slice(0, 12) : null };
        return write('note', [d], () => B.post(d));
      },
      async notesNear(x, y, r = 40, { limit = 24 } = {}) {
        if (![x, y, r].every(Number.isFinite)) return { ok: false, error: 'invalid', notes: [] };
        const k = `n:${Math.round(x / 20)}:${Math.round(y / 20)}:${Math.round(r)}`;
        const res = await safe(() => B.notes(x, y, Math.min(r, 200), Math.min(limit, 60)));
        if (res.ok) { cache.set(k, res.notes); return res; }
        return { ok: false, error: res.error, notes: cache.get(k) || [], stale: cache.has(k) };
      },
      async react(nid, kind) {
        if (!REACTIONS.includes(kind) || typeof nid !== 'string') return { ok: false, error: 'invalid' };
        return write('react', [nid, kind], () => B.react(nid, kind));
      },
      async report(nid, reason = 'other') {
        if (typeof nid !== 'string') return { ok: false, error: 'invalid' };
        return write('report', [nid, REASONS.includes(reason) ? reason : 'other'], () => B.report(nid, REASONS.includes(reason) ? reason : 'other'));
      },
      async ghostsNear(x, y, r = 80, { limit = 6 } = {}) {
        if (![x, y, r].every(Number.isFinite)) return { ok: false, error: 'invalid', walks: [] };
        const k = `w:${Math.round(x / 40)}:${Math.round(y / 40)}`;
        const res = await safe(() => B.walks(x, y, Math.min(r, 300), Math.min(limit, 12)));
        if (res.ok) { cache.set(k, res.walks); return res; }
        return { ok: false, error: res.error, walks: cache.get(k) || [], stale: cache.has(k) };
      },
      async uploadWalk(points, { hour = null, sky = null } = {}) {
        if (!flags.uploadWalks) return { ok: false, error: 'off' };
        const pts = anonWalk(points, area);
        if (!pts) return { ok: false, error: 'short' };
        const w = { v: VERSION, pts, hour: Number.isFinite(hour) ? Math.round(hour / 15) * 15 % 1440 : null, sky: typeof sky === 'string' ? sky.slice(0, 12) : null };
        return write('walk', [w], () => B.upload(w));
      },
      async flush() {
        const l = outbox();
        if (!l.length || !B.connected()) return { ok: !l.length, sent: 0 };
        const left = []; let sent = 0;
        for (const e of l) {
          const f = { note: d => B.post(d), react: (a, b) => B.react(a, b), report: (a, b) => B.report(a, b), walk: w => B.upload(w) }[e.kind];
          const r = f ? await safe(() => f(...e.args)) : { ok: true };
          if (r.ok || !offline(r.error)) sent++; else left.push(e);
        }
        keepOut(left);
        return { ok: !left.length, sent };
      },
      clearLocal() { if (B.clear) B.clear(); cache.clear(); try { storage.removeItem(OUT); } catch (e) { /* storage blocked */ } }
    };
    return api;
  }

  const OEOnline = { create, VERSION, KINDS, REACTIONS, REASONS, PHRASES, LOOKS, LIMITS, anonWalk, textProblem, validDraft, dayOf };
  root.OEOnline = OEOnline;
  if (typeof module === 'object' && module.exports) module.exports = OEOnline;
})(typeof window !== 'undefined' ? window : globalThis);
