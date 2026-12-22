// What the dog did, and what the day has for him (docs/DOG_DAY.md, "The one signal"). The dog's side and the day's side
// are two scripts that never ask each other for anything: both ask this. The dog writes where he is and says what he did
// ("bark at (x, y), a glove in his mouth"); whoever cares listens, a line each (the loose things, the calico, the
// pigeons, the people of the day). The day says what there is to smell and to take; the dog's side draws the one and
// picks up the other. Nothing here draws, sounds or keeps time, and nothing is kept once the day is over.
//
//   const bus = OEDogBus.create()
//   the dog's side
//     bus.dog                      { x, y, z, h, speed, sit, sniff, mouth }: written by the dog every frame (h in radians from
//                                  north, clockwise; speed in m/s; mouth: the thing he carries, as offered, or null)
//     bus.did(act, extra)          he did it, here and now: one of ACTS
//     bus.take() -> thing | null   his mouth closes on the nearest thing in reach (or null); says 'take'
//     bus.drop() -> thing | null   and opens; the thing lies where he is; says 'drop'
//     bus.smells(r) -> [{ s, d }]  what there is to smell within r metres of him, the nearest first
//   the day's side, and any system that answers him
//     bus.on(act | '*', fn) -> off fn({ act, x, y, z, mouth, ... }) at once, in the order they asked
//     bus.offer(thing) -> thing    { id, kind, at: [x, y, z], reach, whose, obj }: something a mouth can take
//     bus.withdraw(id)             gone from the street (put away, given back)
//     bus.scent(s) -> s            { id, who | dish, hue, at: [x, y, z] | () => [x, y, z] | null, trail: [[x, y, z], ...], k }
//     bus.unscent(id)
//     bus.busy                     true while something of the day's is on with him: nobody else comes up to him (read by dog.js)
//     bus.clear()                  the day over: everyone let go
'use strict';
window.OEDogBus = (function () {
  // bark; sniff and unsniff (the nose down, and up); take and drop; sit and up; dash (he breaks into a run); shake (the wet
  // coat); petted (a hand on him: `by`); knock (he ran into a thing: `id`)
  const ACTS = ['bark', 'sniff', 'unsniff', 'take', 'drop', 'sit', 'up', 'dash', 'shake', 'petted', 'knock'];
  const REACH = 0.9; // (m from his middle: his nose is half a metre before it)

  function create() {
    const dog = { x: 0, y: 0, z: 0, h: 0, speed: 0, sit: false, sniff: false, mouth: null };
    let ears = [];
    const things = new Map(), scents = new Map();
    function did(act, extra) {
      if (!ACTS.includes(act)) throw new Error(`the dog cannot "${act}"`);
      if (act === 'sit') dog.sit = true; else if (act === 'up' || act === 'dash') dog.sit = false;
      if (act === 'sniff') dog.sniff = true; else if (act === 'unsniff') dog.sniff = false;
      const e = Object.assign({ act, x: dog.x, y: dog.y, z: dog.z, mouth: dog.mouth }, extra);
      // (one that fails is one that did not hear: the others still do)
      for (const l of ears.slice()) if (l.act === act || l.act === '*') try { l.fn(e); } catch (err) { console.warn(`dogbus: ${act}`, err); }
      return e;
    }
    function on(act, fn) {
      if (act !== '*' && !ACTS.includes(act)) throw new Error(`the dog cannot "${act}"`);
      const l = { act, fn }; ears.push(l);
      return () => { ears = ears.filter(q => q !== l); };
    }
    function take() {
      if (dog.mouth) return null;
      let best = null, bd = 1e9;
      for (const t of things.values()) {
        const d = Math.hypot(t.at[0] - dog.x, t.at[1] - dog.y);
        if (d <= (t.reach || REACH) && d < bd && Math.abs((t.at[2] ?? dog.z) - dog.z) < 1) { best = t; bd = d; }
      }
      if (!best) return null;
      dog.mouth = best; did('take', { thing: best });
      return best;
    }
    function drop() {
      const t = dog.mouth; if (!t) return null;
      t.at = [dog.x + Math.sin(dog.h) * 0.45, dog.y + Math.cos(dog.h) * 0.45, dog.z];
      dog.mouth = null; did('drop', { thing: t });
      return t;
    }
    const placeOf = s => (typeof s.at === 'function' ? s.at() : s.at);
    function smells(r = 40) {
      const out = [];
      for (const s of scents.values()) {
        const p = placeOf(s); if (!p) continue;
        const d = Math.hypot(p[0] - dog.x, p[1] - dog.y);
        if (d <= r) out.push({ s, d });
      }
      return out.sort((a, b) => a.d - b.d);
    }
    return {
      busy: false, dog, did, on, take, drop, smells, placeOf,
      offer(t) { if (!t || !t.id || !t.at) throw new Error('a thing has an id and a place'); things.set(t.id, t); return t; },
      withdraw(id) { if (dog.mouth && dog.mouth.id === id) dog.mouth = null; things.delete(id); },
      scent(s) { if (!s || !s.id) throw new Error('a scent has an id'); scents.set(s.id, s); return s; },
      unscent: id => scents.delete(id),
      clear() { ears = []; things.clear(); scents.clear(); dog.mouth = null; dog.sit = dog.sniff = false; this.busy = false; },
      get things() { return [...things.values()]; }, get scents() { return [...scents.values()]; },
    };
  }
  return { create, ACTS, REACH };
})();
