// tools/beat_count.js's count of the questions put to GL that wait (docs/LESSONS.md L46), played against a context
// made up here: what it lets pass must be only what waits for nothing. A read of a pixel-pack buffer (made once its fence
// has passed: world.js pollReads, game.js) and a fence polled with a timeout of 0 pass; a read of any other buffer, a
// state read and a fence waited on are counted, so that the exception made for frame 7's read of the light (budget3,
// December 2026) cannot hide a stall.
//   node tools/beat_count_unit.js
'use strict';
const PACK = 0x88EB, ARRAY = 0x8892;
class Ctx { // (the calls the hook wraps, doing nothing)
  getBufferSubData() {} getParameter() { return null; } isEnabled() { return false; } clientWaitSync() { return 0x911A; }
  readPixels() {} bindBuffer() {} bindFramebuffer() {} viewport() {} linkProgram() {} compileShader() {} getExtension() { return null; }
  drawArrays() {} drawElements() {} clear() {} getError() { return 0; } finish() {} checkFramebufferStatus() { return 0; }
}
global.WebGL2RenderingContext = Ctx;
global.window = global; global.addEventListener = () => {};
require('./beat_count').hook();
const B = window.__beat, gl = new Ctx();
const count = (what, f) => { B.begin(); f(); const c = B.end(); return { what, sync: c.sync, load: c.load, top: c.sync_top }; };
const cases = [
  [count('a pixel-pack buffer read', () => gl.getBufferSubData(PACK, 0, new Float32Array(4))), 0],
  [count('a fence polled with a timeout of 0', () => gl.clientWaitSync({}, 0, 0)), 0],
  [count('another buffer read', () => gl.getBufferSubData(ARRAY, 0, new Float32Array(4))), 1],
  [count('a fence waited on', () => gl.clientWaitSync({}, 0, 1000)), 1],
  [count('a state read', () => gl.getParameter(0x0C10)), 1],
  [count('pixels read into the page', () => { gl.bindBuffer(PACK, null); gl.readPixels(0, 0, 1, 1, 0, 0, new Uint8Array(4)); }), 1],
  [count('pixels read into a pack buffer', () => { gl.bindBuffer(PACK, {}); gl.readPixels(0, 0, 1, 1, 0, 0, 0); gl.bindBuffer(PACK, null); }), 0],
  [count('a state read in a load', () => { gl.linkProgram({}); gl.getParameter(0x0C10); }), 0],
];
let bad = 0;
for (const [r, want] of cases) if (r.sync !== want) { bad++; console.log(`FAIL beatsync ${r.what}: counted ${r.sync}, not ${want} (${r.top || 'nothing named'})`); }
if (!bad) console.log(`ok   beatsync ${cases.length} cases: what waits is counted in a drawn frame, a read behind its fence and a load are not`);
process.exit(bad ? 1 : 0);
