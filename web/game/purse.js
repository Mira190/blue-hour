// The walk's purse (docs/PURSE.md): what you carry on an evening in Shibuya, a transit card and a little cash. The card
// is the city's own kind (an IC card tapped on a reader, its balance on a chip, topped up at the station's machines in
// thousands of yen, never over 20,000), drawn as a card of this game's (the YŪ card, 夕, the evening), not any real one.
// The cash is a few notes and coins: the capsule machines and the game centre's crane take only coins, as the street's do.
//
//   - One purse for the walk, kept in this browser (localStorage, a versioned key: a purse of another shape is read
//     into this one by migrate(), never thrown away). The story never shows it: its episodes keep their own world.
//   - Money earned (a fare paid in the back of your taxi) and money spent (a can from a machine, a capsule, a go on the
//     crane, a rice ball at the konbini's counter) go through earn() and spend(); each is kept in the history, the last
//     sixty, with what it was for and what was left.
//   - Its balance is shown only when it matters: at a machine, at a counter, when a fare is paid (show()). A plate in the
//     story's own tokens (pastimes.css .g-purse), there for the moment and gone; never a counter on the screen all evening.
//
//   OEPurse.create({ stage, A, touch }) -> { balance(), earn(yen, why, by), spend(yen, what, { by }), topUp(yen), history(n),
//     show(opts), hide(), on(fn), card, MAX }
//   spend() returns { ok: true, by, card, cash } or { ok: false, reason: 'short' | 'cash' | 'card' | 'bad' }.
'use strict';
window.OEPurse = (function () {
  const KEY = 'bh.purse.v1';
  const MAX = 20000;            // what a card's chip holds, as the city's cards
  const STEP = 1000;            // a station machine's top-up: notes, a thousand at a time
  const START = { card: 1240, cash: 2300 }; // (an evening's start: a card used on the way here, two notes and some coins)
  const KEEP = 60;
  const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;
  let one = null;

  function migrate(s) {
    // (v1 is the first shape; a later version reads an older purse into its own here, so nobody's yen are lost)
    if (!s || typeof s !== 'object') return null;
    const n = v => (Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : 0);
    return { v: 1, card: Math.min(MAX, n(s.card)), cash: n(s.cash), no: typeof s.no === 'string' ? s.no : null, log: Array.isArray(s.log) ? s.log.slice(-KEEP) : [], since: s.since || null };
  }

  function create(o = {}) {
    if (one) { if (o.stage && !one.stageOk(o.stage)) one.attach(o); return one; }
    let st = null;
    try { st = migrate(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { /* storage blocked: a purse for this page */ }
    if (!st) st = { v: 1, card: START.card, cash: START.cash, no: null, log: [], since: new Date().toISOString().slice(0, 10) };
    // the card's number, its own and the same each evening (the four groups printed on its back)
    if (!st.no) { const r = () => String(Math.floor(1000 + Math.random() * 9000)); st.no = `YU ${r()} ${r()} ${r()}`; }
    const fns = new Set();
    let ctx = o, el = null, hideT = 0, shown = null;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: kept for this page */ } };
    save();
    function note(d, by, why) {
      st.log.push({ t: new Date().toISOString(), d, by, why, card: st.card, cash: st.cash });
      if (st.log.length > KEEP) st.log.splice(0, st.log.length - KEEP);
      save();
      for (const f of fns) { try { f({ d, by, why, card: st.card, cash: st.cash }); } catch (e) { console.warn('purse listener:', e); } }
      if (el && !el.hidden) paint(d, by);
    }
    const balance = () => ({ card: st.card, cash: st.cash, total: st.card + st.cash });
    function earn(y, why = 'earn', by = 'cash') {
      y = Math.floor(+y);
      if (!(y > 0)) return { ok: false, reason: 'bad' };
      if (by === 'card') { const room = MAX - st.card, put = Math.min(room, y); st.card += put; if (y > put) st.cash += y - put; }
      else st.cash += y;
      note(y, by, why);
      return Object.assign({ ok: true, by }, balance());
    }
    // by: 'cash' (coins only: a capsule machine, the crane), 'card' (a reader only), 'any' (the card first, as a person
    // taps where a reader is, the cash when the card has too little)
    function spend(y, what = 'spend', opt = {}) {
      y = Math.floor(+y);
      const by = opt.by || 'any';
      if (!(y >= 0)) return { ok: false, reason: 'bad' };
      let use = null;
      if (by === 'card') use = st.card >= y ? 'card' : null;
      else if (by === 'cash') use = st.cash >= y ? 'cash' : null;
      else use = st.card >= y ? 'card' : st.cash >= y ? 'cash' : null;
      if (!use) return Object.assign({ ok: false, reason: by === 'any' ? 'short' : by }, balance());
      st[use] -= y;
      note(-y, use, what);
      return Object.assign({ ok: true, by: use }, balance());
    }
    // the station's machine: notes into the card, a thousand at a time, the chip's limit kept
    function topUp(y = STEP) {
      y = Math.floor(y / STEP) * STEP;
      if (y <= 0) return { ok: false, reason: 'bad' };
      if (st.card + y > MAX) return Object.assign({ ok: false, reason: 'max' }, balance());
      if (st.cash < y) return Object.assign({ ok: false, reason: 'cash' }, balance());
      st.cash -= y; st.card += y;
      note(y, 'topup', 'topup');
      return Object.assign({ ok: true, by: 'topup' }, balance());
    }
    const history = (n = KEEP) => st.log.slice(-n).reverse();

    // ---------------------------------------------------------------- the plate: the balance, while it matters
    function make() {
      if (el || !ctx.stage) return el;
      el = document.createElement('div');
      el.className = 'g-purse'; el.id = 'g-purse'; el.hidden = true; el.setAttribute('aria-live', 'polite');
      el.innerHTML = `<i class="gpu-card" aria-hidden="true"><b>YŪ</b><s></s></i>
        <span class="gpu-rows"><span class="gpu-row gpu-ic"><span class="eyebrow gpu-k"></span><b class="num gpu-v"></b></span>
        <span class="gpu-row gpu-cash"><span class="eyebrow gpu-k"></span><b class="num gpu-v"></b></span></span>
        <em class="num gpu-d" hidden></em>`;
      ctx.stage.appendChild(el);
      return el;
    }
    function paint(d, by) {
      if (!make()) return;
      el.querySelector('.gpu-ic .gpu-k').textContent = OEI18n.t('purse.card');
      el.querySelector('.gpu-cash .gpu-k').textContent = OEI18n.t('purse.cash');
      el.querySelector('.gpu-ic .gpu-v').textContent = yen(st.card);
      el.querySelector('.gpu-cash .gpu-v').textContent = yen(st.cash);
      el.classList.toggle('only-cash', shown === 'cash'); el.classList.toggle('only-card', shown === 'card');
      const dd = el.querySelector('.gpu-d');
      if (d) {
        dd.hidden = false; dd.textContent = by === 'topup' ? `+${yen(d)}` : `${d > 0 ? '+' : '−'}${yen(Math.abs(d))}`;
        dd.className = `num gpu-d ${d > 0 ? 'up' : 'down'} by-${by}`; void dd.offsetWidth; dd.classList.add('go');
        el.querySelector(by === 'cash' ? '.gpu-cash' : '.gpu-ic').classList.add('lit');
        setTimeout(() => el && el.querySelectorAll('.lit').forEach(q => q.classList.remove('lit')), 900);
      }
    }
    // show({ for: secs (0: until hide()), which: 'card' | 'cash' | null (both) })
    function show(opt = {}) {
      if (!make()) return;
      shown = opt.which || null;
      paint(0);
      el.querySelector('.gpu-d').hidden = true;
      el.hidden = false; el.classList.remove('out'); void el.offsetWidth; el.classList.add('in');
      clearTimeout(hideT);
      if (opt.for) hideT = setTimeout(hide, opt.for * 1000);
    }
    function hide() {
      clearTimeout(hideT);
      if (!el || el.hidden) return;
      el.classList.remove('in'); el.classList.add('out');
      hideT = setTimeout(() => { if (el) { el.hidden = true; el.classList.remove('out'); } }, 380);
    }
    one = {
      balance, earn, spend, topUp, history, show, hide, MAX, STEP, yen,
      on: f => { fns.add(f); return () => fns.delete(f); },
      get card() { return { no: st.no, balance: st.card, since: st.since }; },
      get shown() { return !!(el && !el.hidden); },
      stageOk: s => !!(el ? el.parentNode === s : true),
      attach: c => { ctx = c; if (el) { el.remove(); el = null; } },
      reset: () => { Object.assign(st, { card: START.card, cash: START.cash, log: [] }); save(); }, // (the harnesses' clean start)
    };
    return one;
  }
  return { create, KEY, MAX };
})();
