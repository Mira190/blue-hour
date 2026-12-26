// A photograph late is kept: game.js readLater, taken out of the file and played against a GPU that is past the frame only
// after so many seconds, on a clock run forward. The page idle and only the GPU slow, 3000 looks at the fence were 48 s,
// and the office's picture was thrown away while a frame took 17 (budgetm1 of run 52017690684). A fence that never comes is
// given up all the same, inside half an hour.      node tools/late_print_unit.js [game.js]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const s = fs.readFileSync(process.argv[2] || path.join(__dirname, '../web/game/game.js'), 'utf8');
const i = s.indexOf('  function readLater('), j = s.indexOf('\n  }\n', i);
if (i < 0 || j < 0) { console.log('FAIL late print: readLater is not in game.js'); process.exit(1); }
const play = async slow => {
  let now = 0;
  const q = [], none = () => {}, gl = { TIMEOUT_EXPIRED: 1, WAIT_FAILED: 2, createBuffer: () => ({}), bindBuffer: none, bufferData: none, readPixels: none, fenceSync: () => ({}), flush: none, deleteBuffer: none,
    deleteSync: none, getBufferSubData: none, isContextLost: () => false, clientWaitSync: () => (now >= slow * 1000 ? 0 : 1) };
  const c = vm.createContext({ gl, renderer: { setRenderTarget: none }, setTimeout: (f, ms) => q.push([now + ms, f]), performance: { now: () => now }, Uint8Array, Promise });
  const p = vm.runInContext(`${s.slice(i, j + 4)};readLater(gl, 0, 0, 2, 2)`, c);
  while (q.length && now < 1e7) { const [t, f] = q.shift(); now = t; f(); }
  return { got: q.length ? 'waiting' : (await p) ? 'kept' : 'given up', at: Math.round(now / 1000) };
};
(async () => {
  let bad = 0;
  for (const [slow, want] of [[5, 'kept'], [60, 'kept'], [340, 'kept'], [1e9, 'given up']]) {
    const r = await play(slow), ok = r.got === want && r.at < 1800;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} late print: a GPU ${slow > 1e6 ? 'that never answers' : `${slow} s behind`}: the picture ${r.got} at ${r.at} s`);
  }
  process.exit(bad ? 1 : 0);
})();
