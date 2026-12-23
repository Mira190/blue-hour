// The street without its pictures, and with its clocks and dice in the harness's hand (docs/CHECKS.md, "The street on its own").
//
// The traffic, the crowd, the junctions and the camera are arithmetic, but a check of them waited on a renderer drawing in
// software and on the wall's clock: a minute and a half before the first step, three of a machine's four cores, and another
// street every run, so a rare fault was seen on a runner an hour later and could not be made again. Here the page is the
// page, its own scripts and data, with two things changed under it before its first line:
//   - every WebGL call answers as a sound context would and does nothing;
//   - performance.now() moves by its askings and by no wall, a frame's stamp stands still (only g.advance and g.frame move
//     the world), the game's frames come by the world's time, and Math.random is dealt from STILL_SEED, the world's steps
//     from a deal of their own.
// The same STILL_SEED is the same street to the last bit (tools/still_check.js). A harness that steps the world runs on it
// as it is; one that waits for the page's own frames to move the world would wait for ever:
//   STILL_SEED=7 node -r ./tools/still_page.js tools/box_lanes.js 4 25
// Not for what looks at a picture, reads the GPU, listens, or measures time.
const SEED = +(process.env.STILL_SEED || 1);

const noGL = function noGL() {
  if (window.__noGL) return; window.__noGL = { calls: 0 };
  const real = HTMLCanvasElement.prototype.getContext;
  const P = WebGL2RenderingContext.prototype, K = {}, nop = () => {};
  {
    for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (typeof d.value === 'number') K[k] = d.value; else if (typeof d.value === 'function' && k !== 'constructor') Object.defineProperty(P, k, { value: /^create/.test(k) ? () => ({}) : nop, writable: true, configurable: true }); }
    const LIM = { MAX_TEXTURE_SIZE: 16384, MAX_CUBE_MAP_TEXTURE_SIZE: 16384, MAX_3D_TEXTURE_SIZE: 2048, MAX_ARRAY_TEXTURE_LAYERS: 2048, MAX_RENDERBUFFER_SIZE: 16384, MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16,
      MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32, MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 1024, MAX_FRAGMENT_UNIFORM_VECTORS: 1024, MAX_VARYING_VECTORS: 30, MAX_SAMPLES: 4, MAX_DRAW_BUFFERS: 8, MAX_COLOR_ATTACHMENTS: 8,
      MAX_UNIFORM_BUFFER_BINDINGS: 72, MAX_UNIFORM_BLOCK_SIZE: 65536, MAX_VERTEX_UNIFORM_BLOCKS: 14, MAX_FRAGMENT_UNIFORM_BLOCKS: 14 };
    const par = {}; for (const k in LIM) if (K[k] != null) par[K[k]] = LIM[k];
    par[K.VERSION] = 'WebGL 2.0'; par[K.SHADING_LANGUAGE_VERSION] = 'WebGL GLSL ES 3.00'; par[K.VENDOR] = par[37445] = 'none'; par[K.RENDERER] = par[37446] = 'llvmpipe (no picture)'; par[34047] = 16;
    const box = c => new Int32Array([0, 0, c.width, c.height]);
    const own = {
      getParameter(k) { return (k === K.VIEWPORT || k === K.SCISSOR_BOX ? box(this.canvas) : k === K.MAX_VIEWPORT_DIMS ? new Int32Array([16384, 16384]) : par[k] !== undefined ? par[k] : null); },
      getExtension: n => (/^EXT_color_buffer|^OES_texture|^OES_element|^EXT_float_blend/.test(n) ? {} : /anisotropic/i.test(n) ? { MAX_TEXTURE_MAX_ANISOTROPY_EXT: 34047, TEXTURE_MAX_ANISOTROPY_EXT: 34046 } : /debug_renderer/i.test(n) ? { UNMASKED_VENDOR_WEBGL: 37445, UNMASKED_RENDERER_WEBGL: 37446 } : null),
      getSupportedExtensions: () => ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic'],
      getContextAttributes() { return Object.assign({ alpha: true, antialias: false, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false }, this.attrs0); }, isContextLost: () => false, getError: () => 0,
      getShaderPrecisionFormat: () => ({ rangeMin: 127, rangeMax: 127, precision: 23 }), checkFramebufferStatus: () => K.FRAMEBUFFER_COMPLETE,
      getShaderParameter: () => true, getProgramParameter: (p, k) => (k === K.ACTIVE_UNIFORMS || k === K.ACTIVE_ATTRIBUTES || k === K.ACTIVE_UNIFORM_BLOCKS ? 0 : true), getShaderInfoLog: () => '', getProgramInfoLog: () => '', getShaderSource: () => '',
      getUniformLocation: () => null, getAttribLocation: () => -1, getUniformBlockIndex: () => 4294967295, fenceSync: () => ({}), clientWaitSync: () => K.ALREADY_SIGNALED, getSyncParameter: () => K.SIGNALED, getQueryParameter: () => 1, getInternalformatParameter: () => new Int32Array([4]),
    };
    for (const k in own) Object.defineProperty(P, k, { value: own[k], writable: true, configurable: true });
  }
  const make = (canvas, attrs) => {
    const gl = Object.create(P); gl.attrs0 = attrs;
    Object.defineProperty(gl, 'canvas', { value: canvas }); Object.defineProperty(gl, 'drawingBufferWidth', { get: () => canvas.width }); Object.defineProperty(gl, 'drawingBufferHeight', { get: () => canvas.height });
    for (const k of ['drawingBufferColorSpace', 'unpackColorSpace']) Object.defineProperty(gl, k, { value: 'srgb', writable: true });
    return gl;
  };
  HTMLCanvasElement.prototype.getContext = function (t, a) { if (t === 'webgl2') return this.__gl0 || (this.__gl0 = make(this, a)); if (/webgl/.test(t)) return null; return real.call(this, t, a); };
};

function stillTime(SEED) {
  let v = 1000;
  performance.now = () => (v += 0.002);
  // The game's own loop is drawn by the world's time and not by the machine's: the camera it moves decides who may come out
  // and where, so three frames between two steps or none was two streets by the second second. Once the world is stepped,
  // a frame of it comes at the head of a step, one for each half second of the world; and after five seconds of the wall
  // with no step (a harness waiting on what a frame shows) as the browser gives them.
  const raf = window.requestAnimationFrame.bind(window), wall = Date.now.bind(Date); let loop = [], last = 0, owed = 0;
  const draw = () => { const q = loop; loop = []; v += 0.05; for (const f of q) f(5000); };
  window.requestAnimationFrame = f => (last && f.name === 'frame' ? loop.push(f) : raf(() => { v += 0.05; f(5000); }));
  setInterval(() => { if (last && loop.length && wall() - last > 5000) draw(); }, 100);
  const deal = s0 => { let s = s0 >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const page = deal(SEED), world = deal(SEED * 7919 + 1); let step = 0;
  Math.random = () => (step ? world() : page());
  // (the traffic and the crowd do not draw from Math.random but from a deal of their own, actors.js reseed: without this
  // no car and nobody of seed 2 stood a metre from where seed 1 had them for the first half minute, and a case staged then
  // was one case whatever the seed. Seed 1 is that deal as the page has it)
  let actors; Object.defineProperty(window, 'OEActors', { configurable: true, get: () => actors, set: a => { actors = a; if (SEED !== 1) a.reseed(SEED * 104729 + 1); } });
  // (the game's own steps, once it has them: a step inside a step is one)
  let game; Object.defineProperty(window, '__game', { configurable: true, get: () => game, set: g => {
    game = g;
    for (const k of ['advance', 'frame']) { const f = g[k]; if (typeof f === 'function') g[k] = function (...a) {
      if (!step) { last = wall(); owed += +a[0] || 0; if (owed >= 0.5) { owed = 0; draw(); } }
      step++; try { return f.apply(this, a); } finally { step--; if (!step) last = wall(); }
    }; }
  } });
}

// a page of any browser this process launches is a still one
const { chromium } = require('playwright'), launch = chromium.launch.bind(chromium);
chromium.launch = async (o = {}) => {
  const b = await launch(Object.assign({}, o, { headless: true, args: ['--disable-gpu'] })), ctx = b.newContext.bind(b);
  const still = async c => { await c.addInitScript(noGL); await c.addInitScript(stillTime, module.exports.SEED); return c; };
  b.newContext = async (...a) => still(await ctx(...a));
  b.newPage = async (...a) => { const c = await b.newContext(...a), p = await c.newPage(), close = p.close.bind(p);
    p.screenshot = async () => { throw new Error('tools/still_page.js draws nothing: a check that looks at a picture is played without it'); };
    p.close = async (...q) => { await close(...q); await c.close(); }; return p; };
  return b;
};
module.exports = { SEED };
