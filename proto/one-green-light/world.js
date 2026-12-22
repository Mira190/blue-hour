// The evening itself: the crossing's plan, the ways over it, the thirty who have somewhere to be, the three hundred of the
// stream, the things a hand could shift, and the three pairs.
import PLAN from './plan.js';
import { rng, S } from './sim.js';
import { CAUSES } from './causes.js';

export { PLAN };
export const REACH = 10; // m: how far a thing may be carried from where it lay

// ---- the ground
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const inPoly = (p, x, y) => inRing(p[0], x, y) && !p.slice(1).some(h => inRing(h, x, y));
export const onRoad = (x, y) => PLAN.roads.some(p => inPoly(p, x, y));
export const inHouse = (x, y) => PLAN.houses.some(h => h.rings.some(p => inPoly(p, x, y)));
export const canLie = (x, y) => x * x + y * y < 58 * 58 && !inHouse(x, y);

// ---- the ways: places on the pavements, and the five crossings kerb to kerb
const NODES = {
  cg: [-33, 37], nwW: [-54, 19.5], nwM: [-24, 20], nwA: [-17, 20], nwN: [3.6, 50], nwE: [0.6, 30], dN: [-8, 14.9], nW: [-0.6, 20.9], wN: [-26.9, 13.9],
  neN: [24, 48], neA: [19, 23], neB: [16.4, 13.4], nE: [16.4, 17.3], eN: [21.7, 5.6], neE: [30, 9.4], neX: [45.4, 8.6],
  dS: [10.9, -14.1], eS: [19, -12.4], sE: [6.9, -19.8], plaza: [18, -24], st: [54, -21], ss: [7, -52], sb: [45, -36],
  sW: [-24.2, -13.2], wS: [-30.8, -5.9], swA: [-31, -11.5], swW: [-54, -4.6], swS: [-31.8, -21], swX: [-35.2, -35],
};
const EDGES = [
  ['cg', 'nwM'], ['nwW', 'nwM'], ['nwM', 'nwA'], ['nwM', 'wN'], ['nwA', 'wN'], ['nwA', 'dN'], ['dN', 'nW'], ['nW', 'nwE'], ['nwE', 'nwN'],
  ['neN', 'neA'], ['neA', 'nE'], ['nE', 'neB'], ['neB', 'eN'], ['eN', 'neE'], ['neE', 'neX'],
  ['dS', 'eS'], ['dS', 'sE'], ['dS', 'plaza'], ['eS', 'plaza'], ['sE', 'plaza'], ['sE', 'ss'], ['plaza', 'st'], ['plaza', 'sb'], ['plaza', 'ss'], ['eS', 'st'],
  ['wS', 'swA'], ['sW', 'swA'], ['wS', 'swW'], ['swA', 'swS'], ['swS', 'swX'],
];
const CROSS = [['dN', 'dS', 9.4], ['nW', 'nE', 9.2], ['eS', 'eN', 9], ['sW', 'sE', 7.8], ['wN', 'wS', 7.2]];
const LINK = {}, WIDE = {};
const link = (a, b) => { const p = NODES[a], q = NODES[b], d = Math.sqrt((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); (LINK[a] = LINK[a] || []).push([b, d]); (LINK[b] = LINK[b] || []).push([a, d]); };
for (const [a, b] of EDGES) link(a, b);
for (const [a, b, w] of CROSS) { link(a, b); WIDE[a + b] = WIDE[b + a] = w; }
function route(a, b) {
  const D = { [a]: 0 }, from = {}, open = new Set([a]);
  while (open.size) {
    let n = null; for (const k of open) if (n == null || D[k] < D[n]) n = k;
    if (n === b) break; open.delete(n);
    for (const [m, d] of LINK[n]) if (D[m] == null || D[n] + d < D[m]) { D[m] = D[n] + d; from[m] = n; open.add(m); }
  }
  const r = [b]; while (r[0] !== a) r.unshift(from[r[0]]); return r;
}
// a way through named places. `side`: metres off a crossing's middle line, to the walker's right; `back`: how far from
// the kerb they wait; `wob`: how far off the places on the pavement
function wayOf(names, side, back, wob) {
  const w = [];
  names.forEach((n, i) => {
    if (typeof n !== 'string') { w.push({ ...n }); return; }
    const p = NODES[n], next = typeof names[i + 1] === 'string' ? names[i + 1] : null, prev = typeof names[i - 1] === 'string' ? names[i - 1] : null;
    const out = next && WIDE[n + next], inn = prev && WIDE[prev + n];
    if (!out && !inn) { w.push({ x: p[0] + wob[0], y: p[1] + wob[1] }); return; }
    const q = NODES[out ? next : prev], dx = (q[0] - p[0]) * (out ? 1 : -1), dy = (q[1] - p[1]) * (out ? 1 : -1), d = Math.sqrt(dx * dx + dy * dy);
    const s = side * (out || inn) / 2, k = out ? back : 0;
    w.push({ x: p[0] + dy / d * s - dx / d * k, y: p[1] - dx / d * s - dy / d * k, cross: out ? d : 0 });
  });
  return w;
}

// ---- the things
const PLACED = [ // (where each cause of causes.js lies; owner: whose it is, an index in the cast)
  { id: 'glove', cause: 'glove', owner: 0, x: 3.4, y: 10.6 },
  { id: 'board', cause: 'board', x: 14.6, y: -20.6 },
  { id: 'phone', cause: 'phone', owner: 6, x: -16.5, y: 27.2 },
  { id: 'umbrella', cause: 'umbrella', owner: 5, x: -5.6, y: 28.4 },
  { id: 'sign', cause: 'sign', x: -29.5, y: 24.5 },
  { id: 'speaker', cause: 'speaker', x: 31, y: -26 },
  { id: 'capsule', cause: 'capsule', x: 20.2, y: 17.6 },
  { id: 'birds', cause: 'pigeons', x: 10.05, y: -27.2 },
  { id: 'birds2', cause: 'pigeons', x: -13.2, y: 16.2 },
  { id: 'train', cause: 'train', x: 54, y: -21, way: [[54, -21], [18, -20], [10.9, -14.1], [-8, 14.9], [-17, 20], [-33, 37]] },
  { id: 'taxi', cause: 'taxi', x: 4.6, y: 27 },
];
const THINGS = PLACED.map(p => ({ ...CAUSES[p.cause], ...p, still: CAUSES[p.cause].hand === false }));

// ---- the thirty
const E = 0.548, F = -0.837; // (the diagonal's way, QFRONT to Hachiko)
const LEADS = [
  { name: 'Haru', v: 1.3, from: 0, names: ['cg', 'nwM', 'nwA', 'dN', 'dS', 'plaza', 'st'], side: 0.88, back: 0.3, knows: [1] },
  { name: 'Nao', v: 1.3, from: 0, names: [{ x: 30, y: -22 }, 'dS', 'dN', 'nwA', 'nwW'], side: 0.88, back: 0.3, knows: [0] },
  { name: 'Mio', v: 1.25, from: 0, names: [{ x: 24, y: -30 }, { x: 17, y: -23.5, until: 60, down: true, fx: -E, fy: -F }, 'plaza', 'st'], side: 0, back: 0, knows: [3] },
  { name: 'Sota', v: 1.3, from: 6, names: ['nwA', 'dN', 'dS', { x: 5.6, y: -27 }, 'ss'], side: 0.6, back: 2.5, knows: [2] },
  { name: 'Daichi', v: 1.35, from: 5, names: ['neX', 'neE', 'eN', 'eS', { x: 16.6, y: -16.4 }, { x: 8.4, y: -35 }, 'ss'], side: 0.3, back: 0.5, knows: [] },
  { name: 'Aki', v: 1.2, from: 14, names: ['neN', 'neA', 'nE', 'nW', { x: -10, y: 27.6 }, { x: -27, y: 28.6 }, { x: -47, y: 21.8 }, 'nwW'], side: -0.2, back: 0.6, knows: [6] },
  { name: 'Ren', v: 1.3, from: 6, names: ['swW', 'wS', 'wN', { x: -20, y: 17.4 }, 'nwA', 'dN', { x: -1.6, y: 19 }, 'nwE', 'nwN'], side: 0.2, back: 0.4, knows: [5] },
];
const NAMES = ['Yui', 'Kaito', 'Emi', 'Goro', 'Rin', 'Tomo', 'Saki', 'Jun', 'Hana', 'Shin', 'Miki', 'Taro', 'Kei', 'Nana', 'Ryo', 'Aoi', 'Dan', 'Fumi', 'Leo', 'Maki', 'Ken', 'Sora', 'Eri'];
const ENDS = ['cg', 'nwW', 'nwN', 'neN', 'neX', 'st', 'ss', 'sb', 'swW', 'swX'];
const CORNER = { cg: 0, nwW: 0, nwN: 0, neN: 1, neX: 1, st: 2, ss: 2, sb: 2, swW: 3, swX: 3 };

function wallsOf() { const w = []; for (const h of PLAN.houses) for (const p of h.rings) for (const r of p) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; w.push(r[i], r[i + 1], r[j], r[j + 1]); } return new Float64Array(w); }

export function makeWorld(seed = 20261010) {
  const R = rng(seed);
  const cast = LEADS.map(l => ({ name: l.name, v: l.v, from: l.from, knows: l.knows, way: wayOf(l.names, l.side, l.back, [0, 0]) }));
  const walker = () => {
    let a, b; do { a = ENDS[Math.floor(R() * ENDS.length)]; b = ENDS[Math.floor(R() * ENDS.length)]; } while (CORNER[a] === CORNER[b]);
    return { v: 1.1 + R() * 0.45, from: 0, way: wayOf(route(a, b), (R() - 0.5) * 1.7, R() * 4, [(R() - 0.5) * 3, (R() - 0.5) * 3]) };
  };
  for (const n of NAMES) cast.push({ name: n, knows: [], ...walker(), from: Math.floor(R() * 400) / 10 });
  // among the rest, four pairs who know each other and are not anybody's puzzle: whatever happens to them, nobody wrote
  for (let k = 0; k < 4; k++) { const a = 7 + k * 2, b = a + 1; cast[a].knows.push(b); cast[b].knows.push(a); }
  cast[10].knows.push(14); cast[14].knows.push(10); // Goro and Jun: a pair the search found (find.mjs), not one laid out
  const stream = [];
  for (let i = 0; i < 300; i++) stream.push({ ...walker(), from: i < 170 ? -1 : Math.floor(R() * 620) / 10 });
  for (let i = 0; i < 170; i++) { // most are already on their way to the kerb when the lights are red: begin them near it
    const w = stream[i].way, k = w.findIndex(q => q.cross), a = w[k - 1] || w[k], b = w[k], u = R();
    if (k > 0) { stream[i].way = [{ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, ...w.slice(k)]; }
  }
  const T = THINGS.find(q => q.wave); // (the wave's people, drawn as the stream is: they walk where its head goes)
  for (let i = 0; i < T.wave.people; i++) { const ox = (R() - 0.5) * 4, oy = (R() - 0.5) * 4; stream.push({ v: T.wave.v, from: T.wave.at + (R() - 0.5) * 3, way: T.way.map(p => ({ x: p[0] + ox, y: p[1] + oy })) }); }
  return { seed, cast, stream, things: THINGS.map(q => ({ ...q })), walls: wallsOf(), onRoad, inHouse };
}

// ---- the pairs
export const PUZZLES = [
  { id: 'one', pair: [0, 1], things: ['glove'], who: 'Haru and Nao' },
  { id: 'two', pair: [2, 3], things: ['glove', 'board', 'phone', 'umbrella', 'sign'], who: 'Mio and Sota' },
  { id: 'three', pair: [5, 6], things: ['glove', 'board', 'phone', 'umbrella', 'sign'], who: 'Aki and Ren' },
  { id: 'four', pair: [10, 14], things: ['glove', 'board', 'phone', 'umbrella', 'sign', 'speaker', 'capsule'], who: 'Goro and Jun' },
];
export { S };
