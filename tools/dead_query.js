// A restored context asked about what died with the lost one (web/glcare.js spareTheDead): a program, a shader and a fence
// made before the loss, every question a page asks of them asked after the restore, each call's error read. three.js and
// the page keep such objects in their queues across a loss (world.js's draws waiting for their programs, its reads of a
// program's uniforms, the game's late-frame fence), and a dead one asked about was refused (INVALID_VALUE,
// INVALID_OPERATION), which the game's watch takes for a fault: asked whether it had finished compiling on a phone here,
// whether it had linked on a runner's GPU (hud-writes' mem, December 2026). None may be refused.
//   xvfb-run -a node tools/dead_query.js        (the page served on PORT, 8800: glcare.js alone)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/glcare.js`);
  await p.setContent('<canvas id="c" width="64" height="64"></canvas>');
  await p.addScriptTag({ url: `http://localhost:${process.env.PORT || 8800}/glcare.js` });
  const r = await p.evaluate(async () => {
    const cv = document.getElementById('c'), gl = cv.getContext('webgl2');
    // (what glcare.js watch does to the context: the guard from the start, and the restored flag on restore)
    const renderer = { getContext: () => gl, domElement: cv, setAnimationLoop() {}, info: {}, forceContextLoss() {}, onDeviceLost: null };
    try { OEGLCare.watch({ renderer, host: document.body, onRestored: () => {} }); } catch (e) { /* its note needs the page's own strings */ }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const vs = sh(gl.VERTEX_SHADER, '#version 300 es\nin vec4 a; uniform mat4 m; void main(){ gl_Position = m * a; }');
    const fs = sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; out vec4 o; void main(){ o = vec4(1); }');
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    const ext = gl.getExtension('WEBGL_lose_context');
    const back = new Promise(res => cv.addEventListener('webglcontextrestored', res, { once: true }));
    ext.loseContext(); await new Promise(res => setTimeout(res, 200)); ext.restoreContext(); await back;
    gl.__restored = true; // (glcare.js sets it in its own handler; set here too in case its note could not be made)
    while (gl.getError()) { /* what the restore left is not the questions' */ }
    const asks = [
      ['getProgramParameter COMPLETION_STATUS', () => gl.getProgramParameter(pr, 0x91B1)], ['getProgramParameter LINK_STATUS', () => gl.getProgramParameter(pr, gl.LINK_STATUS)],
      ['getProgramParameter ACTIVE_UNIFORMS', () => gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS)], ['getProgramParameter ACTIVE_ATTRIBUTES', () => gl.getProgramParameter(pr, gl.ACTIVE_ATTRIBUTES)],
      ['getProgramInfoLog', () => gl.getProgramInfoLog(pr)], ['getUniformLocation', () => gl.getUniformLocation(pr, 'm')], ['getAttribLocation', () => gl.getAttribLocation(pr, 'a')],
      ['getActiveUniform', () => gl.getActiveUniform(pr, 0)], ['getActiveAttrib', () => gl.getActiveAttrib(pr, 0)],
      ['getShaderParameter COMPILE_STATUS', () => gl.getShaderParameter(vs, gl.COMPILE_STATUS)], ['getShaderParameter COMPLETION_STATUS', () => gl.getShaderParameter(vs, 0x91B1)], ['getShaderInfoLog', () => gl.getShaderInfoLog(vs)],
      ['getSyncParameter', () => gl.getSyncParameter(fence, gl.SYNC_STATUS)], ['clientWaitSync', () => gl.clientWaitSync(fence, 0, 0)],
      ['deleteProgram', () => gl.deleteProgram(pr)], ['deleteShader', () => gl.deleteShader(vs)], ['deleteSync', () => gl.deleteSync(fence)],
    ];
    return asks.map(([name, f]) => { let thrown = null; try { f(); } catch (e) { thrown = String(e).slice(0, 80); } const e = gl.getError(); return { name, err: e ? `0x${e.toString(16)}` : null, thrown }; });
  });
  const bad = r.filter(q => q.err || q.thrown);
  for (const q of bad) console.log(`  ${q.name}: ${q.err || ''} ${q.thrown || ''}`);
  console.log(`${bad.length ? 'FAIL' : 'ok  '} dead_query: a restored context asked about a program, a shader and a fence made before the loss: ${bad.length ? `${bad.length} of ${r.length} questions refused` : `none of ${r.length} questions refused`}`);
  await b.close();
  process.exitCode = bad.length ? 1 : 0;
})().catch(e => { console.log('FAIL dead_query:', String(e).slice(0, 300)); process.exit(1); });
