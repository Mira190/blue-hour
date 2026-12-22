// What can act on people here, as data: each row is one of the city's things and what it sends out. The rules that answer to
// it are sim.js's and the same for everybody, so another cause is another row (and, where it lies, a line in world.js).
//
//   body    m: it stands in the way, and people go round it        tall    it cuts a line of sight (r wide)
//   lost    it lies there to be picked up: by its owner from 5 m, by a stranger who all but treads on it
//   worn    held, it hides its holder's face (known only from 2.5 m) and cuts the sight of those behind it
//   sound   { at: [seconds], far, hold }: who hears it (far, m) turns and stands for hold seconds; once: the first time only
//   trod    { within, far, hold }: a sound it makes when somebody walks into it, and it is gone
//   roll    { metres, v }: let go, it rolls downhill, to the crossing's middle (Shibuya is a valley and this is its floor)
//   wave    { at, v, r, slow, people }: at that second a crowd comes along `way`: nobody sees through it, and it slows whoever is in it
//   leaves  the second it drives off
//   hand    false: no hand can shift it; it is there to be used
export const CAUSES = {
  glove: { from: 'the walk’s lost things', r: 0.25, lost: true },
  phone: { from: 'the walk’s lost things', r: 0.2, lost: true, sound: { at: [41, 45, 49], far: 9, hold: 2.6 } },
  umbrella: { from: 'the rain and its umbrellas', r: 0.6, tall: true, lost: true, worn: true },
  board: { from: 'the bars’ and cafés’ boards', r: 0.85, body: 0.85, tall: true },
  sign: { from: 'the road works', r: 0.85, body: 0.85, tall: true },
  speaker: { from: 'the buskers', r: 0.35, body: 0.35, sound: { at: [16, 28, 40, 52], far: 7, hold: 8, once: true } },
  capsule: { from: 'the capsule machines', r: 0.15, lost: true, roll: { metres: 7, v: 1.6 } },
  pigeons: { from: 'the square', r: 1.2, trod: { within: 1.3, far: 9, hold: 2.6 }, hand: false },
  train: { from: 'the trains', r: 3, tall: true, wave: { at: 22, v: 1.35, slow: 0.55, people: 36 }, hand: false },
  taxi: { from: 'the taxis', r: 1.7, body: 1.7, tall: true, leaves: 66, hand: false },
};
