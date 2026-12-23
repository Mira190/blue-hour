// A check that reads the game's state, not its pictures, need not draw what nothing looks at (docs/CHECKS.md, "The
// checks faster"). On a software renderer a frame of the street drawn whole takes a second or more of every core, and
// the game moves a twentieth of a second a frame at most, so a play that draws every frame runs its clock many times
// slow. With this, one frame in n is drawn and the others run the game without their draw calls and their clears
// (the world's matrices, every onBeforeRender and the page's own script run as ever); a still is of a frame drawn whole.
// tools/story_play.js has its own, older and finer (frames as tasks, the page held across a still); this is the short
// one, first written in tools/guide_way.js, for the harnesses that only need the draws gone.
//   const { skip, whole } = require('./draw_skip');
//   await skip(page, n);                         // before the page is opened; n < 2: every frame drawn, as without it
//   await eye(page, file);                       // a still for the eye: one that does not come is said, and fails nothing
//   await whole(page, () => page.screenshot())   // two frames drawn whole, then what is asked, then as before
// page.screenshot() is whole by itself on such a page: asked for plainly, it was of the last frame drawn, up to n old, and
// the walk judged SKY GATE's hall from a picture taken before the hall had come (walk2 now and then, December 2026).
async function skip(p, n) {
  if (!(n > 1)) return;
  const shot = p.screenshot.bind(p);
  p.screenshot = (...a) => whole(p, () => shot(...a));
  await p.addInitScript(n => {
    const P = WebGL2RenderingContext.prototype, raf = window.requestAnimationFrame.bind(window), D = window.__draw = window.__draw || { all: false, on: true, frames: 0 };
    window.requestAnimationFrame = fn => raf(t => { D.on = D.all || D.frames++ % n === 0; try { fn(t); } finally { D.on = true; } });
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'blitFramebuffer', 'clear', 'clearBufferfv', 'clearBufferiv', 'clearBufferuiv', 'clearBufferfi']) {
      const f = P[k]; P[k] = function (...a) { if (D.on) return f.apply(this, a); };
    }
    // (a frame not drawn asks WebGL for no error: the asking waits for the GPU to finish all it was given, and an error
    // stays in the context until asked, so the game's glCheck finds it in the next frame drawn; tools/story_play.js, #70)
    { const f = P.getError; P.getError = function () { return D.on ? f.call(this) : 0; }; }
    // (and on a frame not drawn renderer.render itself is not run, as tools/story_play.js has done since #51: without its
    // draw calls it still culled, sorted and set the state of every pass, which on 9 December 2026 was most of a frame
    // of tools/guide_way.js, 0.4 s of 0.5. What the game reads of a render goes on: the world's matrices brought up to
    // date, and every onBeforeRender of a thing the camera's layers see called as the render would. A render called from
    // one of those (a mirror's) is skipped whole. A cube taken of the scene (hero.js probe) is drawn whatever the frame
    // it falls in: it is kept for the beat, and a cube left empty in a frame not drawn hid issue 203 from every check)
    addEventListener('three-ready', () => {
      const T = window.THREE, W = T.WebGLRenderer, plain = T.Object3D.prototype.onBeforeRender, C = T.CubeCamera;
      let inside = false;
      const replay = (r, scene, camera) => {
        inside = true;
        try {
          scene.traverseVisible(o => {
            if (o.onBeforeRender === plain || !o.onBeforeRender || !camera.layers.test(o.layers)) return;
            o.onBeforeRender(r, scene, camera, o.geometry, Array.isArray(o.material) ? o.material[0] : o.material, null);
          });
        } finally { inside = false; }
      };
      T.WebGLRenderer = class extends W {
        constructor(...a) {
          super(...a);
          const render = this.render;
          this.render = (scene, camera) => {
            if (D.on || !scene || !camera) return render.call(this, scene, camera);
            if (scene.matrixWorldAutoUpdate !== false) scene.updateMatrixWorld();
            if (camera.parent === null && camera.matrixWorldAutoUpdate !== false) camera.updateMatrixWorld();
            if (!inside) replay(this, scene, camera);
          };
        }
      };
      if (C && C.prototype.update) { const up = C.prototype.update; C.prototype.update = function (...a) { const was = D.on; D.on = true; try { return up.apply(this, a); } finally { D.on = was; } }; }
    }, { once: true });
  }, n);
}
async function whole(p, fn) {   // (one inside another is one)
  const on = await p.evaluate(() => { const D = window.__draw; return !!D && (D.asked = (D.asked || 0) + 1); }).catch(() => 0);
  try {
    if (on) await p.evaluate(() => new Promise(r => { window.__draw.all = true; const t = setTimeout(r, 60000); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); }));
    return await fn();
  } finally { if (on) await p.evaluate(() => { const D = window.__draw; if (--D.asked <= 0) D.all = false; }).catch(() => {}); }
}
// A still for the eye, whose check reads the page's state and not the picture: one that does not come is said, and is no
// verdict. (On a software renderer a street drawn whole can keep a picture waiting past any limit: LESSONS L178)
const eye = (p, file, ms = 60000) => p.screenshot({ path: file, timeout: ms }).catch(e => console.log(`(no still ${require('path').basename(file)}: ${String(e.message || e).split('\n')[0].slice(0, 120)})`));
module.exports = { skip, whole, eye };
