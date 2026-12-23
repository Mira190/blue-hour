// The car radio on the walk (docs/SOUND.md "The radio"). Four stations, each its own sound and its own ident, made by
// tools/radio_synth.js and rendered to web/assets/radio/ (tools/radio_render.js). Never inside a story episode: the
// game asks for it only on the walk, and only for the car you are in or stand beside.
//
// A station is live: it plays whether anyone listens or not. Each has its own clock through its songs (an offset of its
// own on the wall's clock), so a turn of the dial joins a song where the station has got to, and a station left and found
// again has moved on. A car keeps its station: yours what you last chose, a car taken from the traffic what its driver
// had on (a taxi's driver a station of the night, now and then nothing), and it is still on when you step out, heard
// through the glass and fading as you walk away.
//
// How it is heard: with a mouse the song is a buffer on the game's context through audio.js radioBus (a gain for how
// far the ear is, a low-pass for the glass between), one song decoded at a time; on a touch screen it is a media element
// (audio.js tune), which the system plays outside the page's audio thread (docs/SOUND.md "A phone's music"), and only its
// volume is the radio's to set; where the page cannot set it either (an iPhone), the radio stops when you step out.
//
//   const radio = OERadio.create({ A: OEAudio, stage, touch });
//   radio.tick(dt, { car, inside, view, camDist, away, hush });   // each frame on the walk; car null: no radio near
//   radio.next(+1 | -1);                                            // the dial, round to off and on again
'use strict';
window.OERadio = (function () {
  const BASE = 'assets/radio/', KEY = 'bh-radio';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const t = (k, fb) => { const v = OEI18n.t(k); return v === k && fb != null ? fb : v; }; // (a built key: dyn.radio.*, with the list's own words if it has none)

  function create(ctx) {
    const A = ctx.A, EL = !!A.radioEl;
    let list = null, loading = null; // (the stations' list, fetched the first time a car is near)
    const load = () => loading || (loading = fetch(BASE + 'stations.json').then(r => r.json()).then(j => { list = j.stations; return list; }).catch(() => { loading = null; return null; }));
    let mine = -2; try { const v = localStorage.getItem(KEY); if (v != null) mine = +v; } catch (e) { /* no storage */ }
    const S = { car: null, si: -1, level: 0, cut: 18000, playing: false, shown: 0, stopAt: 0, retry: 0, inside: false, announce: false, ears: false, earsOut: false };

    // ---- the station's clock: where it is now, its song and how far into it
    function liveAt(si) {
      const st = list[si], total = st.songs.reduce((a, s) => a + s.seconds, 0), off = (hash(st.id) % 10007) / 10007 * total;
      let x = ((Date.now() / 1000 + off) % total + total) % total, j = 0;
      while (j < st.songs.length - 1 && x >= st.songs[j].seconds) { x -= st.songs[j].seconds; j++; }
      return { j, at: x };
    }
    // ---- which station a car has: yours what you chose; a taken car's what its driver had on
    // Earphones (on foot on the walk): the same stations, heard close and dry, the street stepped back but there; your
    // own station, as your car's; taken out when someone talks to you or the story takes the screen
    const EAR = { ears: true, radio: null };
    function stationOf(car) {
      if (car === EAR) return (EAR.radio = EAR.radio != null && EAR.radio >= 0 ? EAR.radio : mine >= 0 ? mine : 0);
      if (car.radio != null) return car.radio;
      if (!car.taken) return (car.radio = mine === -2 ? 0 : clamp(mine, -1, list.length - 1));
      const r = (hash(String(car.key || '') + (car.taxi ? 'taxi' : '')) % 1000) / 1000;
      // (a taxi at night: its driver's jazz or city pop, sometimes nothing; any other car whatever its driver liked)
      const order = car.taxi ? ['kissa', 'kissa', 'avenue', 'drizzle', null] : ['avenue', 'scramble', 'drizzle', 'kissa', 'scramble', 'avenue', null];
      const id = order[Math.floor(r * order.length)], i = list.findIndex(s => s.id === id);
      return (car.radio = i);
    }

    // ---- playing: a media element's (a touch screen) or a buffer on the context (a mouse)
    const P = { t: null, src: null, g: null, tok: 0, cache: new Map(), si: -1, j: -1 };
    function fetchBuf(url) { // (the file as it came, the last two kept: the next song's is fetched before it is wanted)
      if (P.cache.has(url)) return P.cache.get(url);
      const p = fetch(url).then(r => r.arrayBuffer()); P.cache.set(url, p);
      while (P.cache.size > 2) P.cache.delete(P.cache.keys().next().value);
      return p;
    }
    // live: joined where the station's clock is (a turn of the dial); else from at (the next song, from its ident)
    function play(si, j, at, live = false) {
      const st = list[si], song = st.songs[j], url = BASE + song.file, tok = ++P.tok;
      P.si = si; P.j = j; P.synced = false; S.playing = true;
      if (EL) { if (P.t) P.t.stop(0.25); P.t = A.tune(url, { at, radio: true }); if (P.t && P.t.el) P.t.el.volume = clamp(S.level, 0, 1); return; }
      const c = A.ctx, bus = A.radioBus(); if (!c || !bus) { S.playing = false; return; }
      fetchBuf(url).then(ab => c.decodeAudioData(ab.slice(0))).then(buf => {
        if (tok !== P.tok || A.ctx !== c) return;
        fade(); // (the song before out as this one comes in)
        // (joined where the clock is once the song is ready: a slow decode, and the station may be into its next song)
        let from = at;
        if (live) { const L = liveAt(si); if (L.j !== j) { play(si, L.j, L.at, true); return; } from = L.at; }
        from = Math.min(buf.duration - 0.05, from);
        const s = c.createBufferSource(), g = c.createGain(), now = c.currentTime + 0.03;
        s.buffer = buf; g.gain.value = 0; s.connect(g); g.connect(bus);
        g.gain.setTargetAtTime(1, now, 0.06); s.start(now, Math.max(0, from));
        P.join = { song: j, at: Math.max(0, from), live: liveAt(si) }; // (where it was joined, and where the station's clock was then: tools/radio_check.js)
        adopt(c, si, j, s, g, buf, now, Math.max(0, from));
        if (S.announce) { S.announce = false; if (S.inside) card(false); }
      }).catch(() => { if (tok === P.tok) S.playing = false; });
      dial();
    }
    // A song playing on the context: when it ends the next is already decoded and begins on the same sample (queueNext,
    // fifteen seconds before), so the station runs on without a gap as a station does, the next song's ident and all.
    // Two songs' samples are held only for those fifteen seconds
    function adopt(c, si, j, s, g, buf, t0, from) {
      P.src = s; P.g = g; P.j = j; P.t0 = t0 - from;
      s.onended = () => {
        try { s.disconnect(); g.disconnect(); } catch (e) { /* gone */ }
        if (P.src !== s) return;
        const n = P.next; P.next = null;
        if (n && n.si === si) { adopt(c, si, n.j, n.s, n.g, n.buf, n.at, 0); if (S.inside) card(false); } else { P.src = null; P.g = null; ended(); }
      };
      const left = buf.duration - from, endAt = t0 + left;
      setTimeout(() => { if (P.src === s) queueNext(c, si, j, endAt); }, Math.max(0, (left - 15) * 1000));
    }
    function queueNext(c, si, j, endAt) {
      const st = list[si], k = (j + 1) % st.songs.length, tok = P.tok;
      fetchBuf(BASE + st.songs[k].file).then(ab => c.decodeAudioData(ab.slice(0))).then(buf => {
        if (tok !== P.tok || A.ctx !== c || !P.src || P.next) return;
        const s = c.createBufferSource(), g = c.createGain(), at = Math.max(endAt, c.currentTime + 0.02);
        s.buffer = buf; g.gain.value = 1; s.connect(g); g.connect(A.radioBus()); s.start(at);
        P.next = { si, j: k, s, g, buf, at };
      }).catch(() => { /* the next is begun when this one ends, as before */ });
    }
    function fade() { // (whatever plays now, out in a quarter of a second, and its buffer let go)
      if (P.next) { const n = P.next; P.next = null; try { n.s.stop(); n.s.disconnect(); n.g.disconnect(); } catch (e) { /* not begun */ } }
      if (P.src && A.ctx) { const s = P.src, g = P.g, c = A.ctx; P.src = null; P.g = null; s.onended = null; try { g.gain.setTargetAtTime(0, c.currentTime, 0.06); s.stop(c.currentTime + 0.35); } catch (e) { /* closed */ } setTimeout(() => { try { s.disconnect(); g.disconnect(); } catch (e) { /* gone */ } }, 600); }
    }
    function silence() { S.announce = false; P.join = null; P.tok++; if (P.t) { P.t.stop(0.3); P.t = null; } fade(); S.playing = false; P.si = P.j = -1; }
    // the dial's hiss between two stations: a breath of band-passed noise (a mouse's context only)
    function dial() {
      const c = A.ctx, bus = A.radioBus && A.radioBus(); if (!c || !bus || EL) return;
      const n = Math.floor(c.sampleRate * 0.22), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) * 0.09;
      const s = c.createBufferSource(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.9;
      s.buffer = b; s.connect(f); f.connect(bus); s.start(c.currentTime + 0.01); s.onended = () => { try { s.disconnect(); f.disconnect(); } catch (e) { /* gone */ } };
    }
    function ended() { // a song over: the next, its ident first, and its name on the card
      if (S.si < 0 || !list) return;
      const st = list[S.si], j = (P.j + 1) % st.songs.length;
      S.announce = true; play(S.si, j, 0); // (its name on the card once it sounds: below, and in tick)
    }

    // ---- the card: the station's ident in the HUD's own style, a few seconds at a change and at a new song
    const el = document.createElement('div');
    el.id = 'g-radio'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="g-radio-band"><i></i></div><div class="g-radio-fq"><b></b><small>FM</small></div><div class="g-radio-name"><span></span><em></em></div><div class="g-radio-np"><small></small><b class="g-radio-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></b><span></span><em></em></div><ol class="g-radio-dial"></ol>';
    ctx.stage.append(el);
    const btn = document.getElementById('gt-radio'); // (the touch screen's dial, at the wheel: game.js)
    let cardT = 0;
    // (on a phone the card stands under the walk's corner, whose lines come and go: placed under the last of them shown)
    const narrow = window.matchMedia ? window.matchMedia('(pointer: coarse), (max-width: 640px)') : null;
    function place() {
      const w = document.getElementById('g-walk-where');
      if (!narrow || !narrow.matches || !w) { el.style.top = ''; return; }
      let b = 0; for (const c of w.querySelectorAll('*')) { if (c.hidden || !c.offsetParent) continue; const r = c.getBoundingClientRect(); if (r.height > 0 && r.bottom > b) b = r.bottom; }
      el.style.top = b > 0 ? `${Math.round(b + 14)}px` : '';
    }
    function card(dialTurned = true) {
      if (!list) return;
      const st = S.si >= 0 ? list[S.si] : null, j = st ? (P.si === S.si ? P.j : liveAt(S.si).j) : -1, song = st && st.songs[j];
      el.dataset.st = st ? st.id : 'off';
      el.style.setProperty('--radio', st ? st.colour : 'rgba(236, 232, 225, 0.5)');
      el.querySelector('.g-radio-fq b').textContent = st ? st.freq : '—';
      el.querySelector('.g-radio-fq small').textContent = S.car === EAR || S.earsOut ? OEI18n.t('radio.ears') : 'FM';
      el.classList.toggle('ears', S.car === EAR || !!S.earsOut);
      el.querySelector('.g-radio-name span').textContent = st ? t(`dyn.radio.${st.id}.name`, st.id.toUpperCase()) : S.earsOut ? OEI18n.t('radio.ears_out') : OEI18n.t('radio.off');
      el.querySelector('.g-radio-name em').textContent = st ? t(`dyn.radio.${st.id}.tag`, '') : S.earsOut ? OEI18n.t('radio.ears_out_line') : OEI18n.t('radio.off_line');
      el.querySelector('.g-radio-np small').textContent = song ? OEI18n.t('radio.now') : '';
      el.querySelector('.g-radio-np span').textContent = song ? t(`dyn.radio.${st.id}.${j + 1}.title`, song.title) : '';
      el.querySelector('.g-radio-np em').textContent = song ? t(`dyn.radio.${st.id}.${j + 1}.by`, song.by) : '';
      el.querySelector('.g-radio-dial').innerHTML = list.map((s, i) => `<li${i === S.si ? ' class="on"' : ''} style="--c:${esc(s.colour)}"><b>${esc(s.freq)}</b></li>`).join('') + `<li class="off${S.si < 0 ? ' on' : ''}"><b>${esc(OEI18n.t('radio.off_short'))}</b></li>`;
      el.classList.toggle('turned', dialTurned);
      if (btn) { btn.style.setProperty('--radio', st ? st.colour : ''); btn.setAttribute('aria-pressed', String(!!st)); }
      place();
      // (the fade in only as it comes up: a card already up has its words and its time renewed. Taken down and put up again,
      // a song announced while it was up blinked it out and faded it in afresh, and the car radio's check read it at 0, issue 270's train)
      if (!el.classList.contains('on')) { void el.offsetWidth; el.classList.add('on'); }
      cardT = dialTurned ? 3.2 : 4.2; S.shown++;
    }
    OEI18n.on(() => { if (el.classList.contains('on')) card(el.classList.contains('turned')); });

    // ---- the dial: round the stations and off, and the car remembers it; yours is kept for the next walk
    function next(dir = 1) {
      if (!list || !S.car) return false;
      const n = list.length + 1, cur = S.si < 0 ? list.length : S.si, to = ((cur + dir) % n + n) % n, si = to === list.length ? -1 : to;
      S.car.radio = si; tuneTo(si);
      if (S.car === EAR && si < 0) { S.ears = false; S.earsOut = true; EAR.radio = null; card(true); S.earsOut = false; return true; } // (round to Off: the earphones out)
      if (!S.car.taken && !(S.car === EAR && si < 0)) { mine = si; try { localStorage.setItem(KEY, String(si)); } catch (e) { /* no storage */ } }
      card(true);
      return true;
    }
    function tuneTo(si) {
      S.si = si;
      if (si < 0) { silence(); return; }
      if (S.level <= 0.001 && !S.inside && S.car !== EAR) return; // (not heard: begun when it is)
      const L = liveAt(si); play(si, L.j, L.at, true);
    }

    // ---- each frame: which car, how near, through what
    // car: the car whose radio is heard (the one you drive, or yours parked near), with { radio, taken, taxi, key };
    // inside: at the wheel; view: 'cabin' | 'chase'; camDist: the camera's metres from the car; away: the ear's metres
    // from it on foot; hush: a menu, a photograph or a card over the street
    function tick(dt, o) {
      o = o || {};
      if (S.ears && (o.inside || !o.foot)) S.ears = false; // (into a car, its radio; off the street, nothing)
      if (S.ears && o.talk) { S.ears = false; S.earsOut = true; S.si = -1; silence(); card(true); S.earsOut = false; } // (someone talks to you, or the story: out)
      const car = S.ears ? EAR : o.car;
      if (car && !list) { load(); return; }
      if (!list) return;
      if (car !== S.car) {
        S.car = car;
        const si = car ? stationOf(car) : -1;
        if (si !== S.si) { silence(); S.si = si; } // (another car, another station: begun below once it is heard)
        if (car && (o.inside || car === EAR)) card(true);
      }
      S.inside = !!(car && o.inside && car !== EAR);
      // the level: at the wheel in the cabin all of it; from the chase camera a little less and a little duller; out of
      // the car through the glass, dull, and gone some thirty metres off
      let L = 0, cut = 18000;
      if (car === EAR && S.si >= 0) { L = o.hush ? 0.25 : 0.85; cut = 18000; }
      else if (car && S.si >= 0) {
        if (o.inside) { const k = o.view === 'cabin' ? 0 : clamp((o.camDist - 1.5) / 8, 0, 1); L = 1 - 0.22 * k; cut = 18000 * Math.pow(7500 / 18000, k); }
        else { const d = o.away || 0; L = 0.5 * Math.pow(clamp(1 - d / 30, 0, 1), 2); cut = 650 + 900 * clamp(1 - d / 12, 0, 1); }
        if (o.hush) L *= 0.25;
      }
      // (an iPhone's element plays at the file's level: out of the car it stops rather than play at full through the glass)
      if (EL && !A.canVolume && !S.inside && car !== EAR) L = 0;
      S.level += (L - S.level) * Math.min(1, dt * 6);
      if (Math.abs(S.level - L) < 0.002) S.level = L;
      S.cut = cut;
      if (S.si >= 0 && L > 0.001 && !S.playing && performance.now() > S.retry) tuneTo(S.si);
      if (S.playing && S.level <= 0.001 && L <= 0.001) { if (!S.stopAt) S.stopAt = performance.now(); if (performance.now() - S.stopAt > 1500) silence(); } else S.stopAt = 0;
      if (EL) {
        const tn = P.t;
        // (an element begins where the station was when it was asked; one slow to load is put where the station is now)
        if (tn && tn.playing && !P.synced) {
          P.synced = true; const L = liveAt(S.si);
          if (L.j !== P.j && !S.announce) play(S.si, L.j, L.at, true);
          else { if (L.j === P.j && Math.abs(tn.el.currentTime - L.at) > 1.5 && L.at < tn.el.duration - 1) tn.el.currentTime = L.at; P.join = { song: P.j, at: L.j === P.j ? L.at : tn.el.currentTime, live: L }; }
        }
        if (S.announce && tn && tn.playing) { S.announce = false; if (S.inside) card(false); }
        if (tn && tn.el && A.canVolume) { const v = clamp(S.level, 0, 1); if (Math.abs(tn.el.volume - v) > 0.004) tn.el.volume = v; }
        if (tn && tn.el && !tn.dead && (tn.el.ended || (tn.el.duration > 0 && tn.el.currentTime >= tn.el.duration - 0.06))) { P.t = null; tn.stop(0); ended(); }
        else if (tn && tn.dead && S.playing) { P.t = null; S.playing = false; S.retry = performance.now() + 3000; } // (let go by another tune: begun again where the station is, in a while)
      }
      if (A.radioLevel) A.radioLevel(EL ? 0 : S.level, S.cut, 1 - 0.85 * clamp(S.level, 0, 1), car === EAR ? 1 - 0.55 * clamp(S.level, 0, 1) : 1); // (with earphones the street steps back, about 7 dB)
      if (cardT > 0 && (cardT -= dt) <= 0) el.classList.remove('on');
    }

    return {
      tick, next, card,
      // (for the harnesses: the station a car would have, without keeping it; the song now playing taken to its end)
      stationFor: car => (list ? stationOf(Object.assign({}, car, { radio: null })) : null),
      // (returns the song it took to its end, read in the same moment, or null where it could not: no element yet, its
      // length not yet known, no buffer begun. Read apart from the cut, the song on a slow page had moved on by itself)
      toEnd() {
        if (EL) { const e = P.t && P.t.el; if (!e || !(e.duration > 1) || P.t.dead) return null; e.currentTime = e.duration - 0.4; return P.j; }
        if (!P.src) return null;
        try { P.src.stop(); } catch (e) { return null; }
        return P.j;
      },
      // the dial on foot: the earphones in at your station, then round the stations to Off, which takes them out
      foot(dir = 1) { if (!list) { load().then(() => list && this.foot(dir)); return; } if (!S.ears) { S.ears = true; S.car = null; return; } next(dir); },
      get ears() { return S.ears; },
      get on() { return S.si >= 0 && S.playing && S.level > 0.01; },
      get station() { return list && S.si >= 0 ? list[S.si].id : null; },
      // (for the harnesses: what is heard and from where; tools/radio_check.js)
      get state() { return { ears: S.ears, si: S.si, id: list && S.si >= 0 ? list[S.si].id : null, song: P.j, playing: S.playing, level: +S.level.toFixed(3), cut: Math.round(S.cut), inside: !!S.inside, el: EL, cardOn: el.classList.contains('on'), shown: S.shown, el_playing: !!(P.t && P.t.playing), src: !!P.src, stations: list ? list.length : 0,
        join: P.join ? { song: P.join.song, at: +P.join.at.toFixed(2), liveSong: P.join.live.j, live: +P.join.live.at.toFixed(2) } : null,
        pos: EL ? (P.t && P.t.el ? +P.t.el.currentTime.toFixed(2) : null) : (P.src && A.ctx ? +(A.ctx.currentTime - P.t0).toFixed(2) : null), live: list && S.si >= 0 ? +liveAt(S.si).at.toFixed(2) : null, liveSong: list && S.si >= 0 ? liveAt(S.si).j : null }; },
    };
  }
  return { create };
})();
