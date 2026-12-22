// The chain of causes behind a meeting: read back from it, every event it hangs on that the evening as it is does not have.
// The solver tells solutions apart by it; the page draws the ways of whoever is in it brighter than the rest.
import { together } from './sim.js';

export const key = e => e.kind + ':' + e.who + ':' + e.whom + ':' + e.thing;
export function chain(world, base, out, a, b, move) {
  const had = new Set(base.events.map(key)), m = together(out, a, b), need = new Set([a, b]), got = [], nm = i => world.cast[i].name;
  let end = false;
  for (let k = out.events.length - 1; k >= 0; k--) {
    const e = out.events[k];
    if (e.s > m[0]) continue;
    if (!end && !((e.kind === 'met' || e.kind === 'give') && need.has(e.who) && need.has(e.whom))) continue;
    if (!end) { end = true; got.unshift(e); continue; }
    if (had.has(key(e)) && !(e.kind === 'sound' || e.kind === 'trod')) continue;
    const heard = (e.kind === 'sound' || e.kind === 'trod') && got.some(g => g.kind === 'look' && g.thing === e.thing);
    if (heard || need.has(e.who) || need.has(e.whom)) { if (e.kind === 'trod' && !heard) continue; if (e.kind === 'sound' && !heard) continue; got.unshift(e); if (e.who >= 0) need.add(e.who); if (e.whom >= 0) need.add(e.whom); }
  }
  const say = { look: e => `${nm(e.who)} looks up at the ${world.things[e.thing].id}`, see: e => `${nm(e.who)} sees ${nm(e.whom)}`, notice: e => `${nm(e.who)} turns to the ${world.things[e.thing].id}`, pick: e => `${nm(e.who)} picks up the ${world.things[e.thing].id}`,
    call: e => `${nm(e.who)} calls ${nm(e.whom)}`, give: () => 'it is handed back', met: () => 'they meet', round: e => `${nm(e.who)} goes round the ${world.things[e.thing].id}`, trod: e => `${nm(e.who)} puts up the ${world.things[e.thing].id}`, sound: e => `the ${world.things[e.thing].id} is heard` };
  const words = []; for (const e of got) { const t = say[e.kind](e); if (!words.includes(t) && !(e.kind === 'notice' && got.some(g => g.kind === 'pick' && g.who === e.who && g.thing === e.thing))) words.push(t); }
  if (!got.some(e => e.kind === 'round' || e.kind === 'pick' || e.kind === 'notice' || e.kind === 'look' || e.kind === 'trod')) words.unshift('nothing stands between them now');
  const people = new Set(got.flatMap(e => [e.who, e.whom]).filter(i => i >= 0 && i !== a && i !== b));
  return { sig: move.thing + ': ' + words.join(', '), kind: move.thing + ': ' + words.join(', ').replace(new RegExp('\\b(' + [...people].map(nm).join('|') + ')\\b', 'g'), m => m ? 'somebody' : m), people: people.size, who: need, events: got };
}
