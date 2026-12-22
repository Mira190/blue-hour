// What a frame of the dog's toy costs the page (?dog=1, docs/DOG.md "Smooth before pretty"), on a machine with no GPU: the
// draw calls are dropped and everything else runs, so the figures are the page's own work, to be set beside each other
// (before and after a change, on one machine), never read as a player's milliseconds. He is run about for SECS of the
// game's time from the moment the dark lifts, a frame each 1/60 s. Said: a frame's ms (median, mean, 95th, the longest and
// how many over 50), the share of simulate() and of the renderer, the parts of simulate, the calls that say something was
// used for the first time after the loader (programs linked, asked after, pictures and buffers sent) and what one frame draws.
//   xvfb-run -a node tools/dog_cost.js [WxH=1440x900]        TIER=high|medium|low (as the page picks without it, a software
//   renderer's low: name one); SECS=3; CHASE=1 the theft and the second chase played in it, from the opening on (SECS=14); CHASE=round all of them after him from the theft on, 14 s of it, then he stands: the ring, the photograph (SECS=28); PX=1 the pixels shaded; WAIT=n seconds stood still first, for a page as it is once all is in; Q='&district=off' more of the address; TOP=16 functions
'use strict';
const { chromium } = require('playwright');
const [,, size = '1440x900'] = process.argv, [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, SECS = +process.env.SECS || 3;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: [...(process.env.CDP ? [`--remote-debugging-port=${process.env.CDP}`] : []), '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
  p.on('pageerror', e => { console.log('FAIL pageerror', String(e.stack || e).slice(0, 400)); process.exitCode = 1; });
  p.on('console', m => { if (/^dog:/.test(m.text())) console.log('FAIL', m.text().slice(0, 400)); });
  await p.addInitScript(t => {
    if (t) try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.on && d.dog && d.dog.ready && ('upMs' in d.state ? d.state.upMs : 1))) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; };
    const P = WebGL2RenderingContext.prototype, C = window.__cost = { on: false, drop: true, n: {}, ms: {}, tris: 0, draws: 0 };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'blitFramebuffer']) { const f = P[k]; P[k] = function (...a) { if (/^draw/.test(k)) { C.draws++; C.tris += (/Elements/.test(k) ? a[1] : a[2]) / 3 * (/Instanced/.test(k) ? a[a.length - 1] : 1); } if (!C.drop) return f.apply(this, a); }; }
    for (const k of ['linkProgram', 'compileShader', 'getProgramParameter', 'getActiveUniform', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'compressedTexSubImage2D', 'compressedTexImage2D', 'generateMipmap', 'bufferData', 'readPixels', 'getError']) { const f = P[k]; P[k] = function (...a) { if (!C.on) return f.apply(this, a); const t = performance.now(), r = f.apply(this, a); C.n[k] = (C.n[k] || 0) + 1; C.ms[k] = (C.ms[k] || 0) + performance.now() - t; return r; }; }
    const ext = P.getExtension; P.getExtension = function (n) { const e = ext.call(this, n); if (n === 'WEBGL_multi_draw' && e && !e.__c) { e.__c = 1; for (const k of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL']) { const f = e[k].bind(e); e[k] = (...a) => { const cnt = /Elements/.test(k) ? a[1] : a[3], o = /Elements/.test(k) ? a[2] : a[4], N = a[a.length - 1]; C.draws++; for (let i = 0; i < N; i++) C.tris += cnt[o + i] / 3; if (!C.drop) f(...a); }; } } return e; };
    // (inside a measured frame the driver's work is left out as the drawing is: this machine's GL is software in another process,
    // and a uniform's call stood waiting on it for half of every frame. What it is asked to take is counted instead)
    for (const k of Object.getOwnPropertyNames(P)) { if (!/^(uniform|bind(?!AttribLocation)|activeTexture|useProgram|bufferSubData|texSubImage2D|vertexAttrib|enable|disable|blend|depth|stencil|color|cull|frontFace|viewport|scissor|polygon|drawBuffers|invalidate)/.test(k)) continue; const f = Object.getOwnPropertyDescriptor(P, k).value; if (typeof f !== 'function') continue; P[k] = function (...a) { if (!C.on) return f.apply(this, a); C.gl = (C.gl || 0) + 1; if (!C.wet) return; return f.apply(this, a); }; }
    // (and no error of what was left out: the game asks after every call for three frames once it finds one, glCheck, 1.8 s a frame of the measure's own making)
    P.getError = function () { return 0; };
  }, process.env.TIER || '');
  if (process.env.PX) await p.addInitScript(require('./beat_count').hook);
  const t0 = Date.now();
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en${process.env.Q || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay && window.__game.dogPlay.on && window.__game.dogPlay.dog.ready && (window.__game.dogPlay.state.upMs !== undefined ? window.__game.dogPlay.state.upMs : true)', null, { timeout: 600000, polling: 200 });
  const at = ((Date.now() - t0) / 1000).toFixed(0);
  console.log(`on the street after ${at} s`);
  const c = await p.context().newCDPSession(p);
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  if (process.env.WAIT) { await p.evaluate(() => { const F = window.__fr; window.__idle = setInterval(() => { F.t += 16.7; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); }, 4); }); await p.waitForTimeout(process.env.WAIT * 1000); await p.evaluate(() => clearInterval(window.__idle)); }
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start');
  const L = [];
  for (let s = 0; s < SECS; s++) { L.push(...await p.evaluate(([s, chase]) => { // (a second of it, then the page's own tasks let in, as they are between frames)
    const g = window.__game, F = window.__fr, C = window.__cost, out = []; C.on = true;
    for (let i = 0; i < 60; i++) { const a = s * 0.7 + i / 60 * 0.7; if (chase) { const D = g.dogPlay, o = D.owner, X = g.player; if (D.intro >= 4.6 && !D.state.mouth) { const w = Math.atan2(o.x - X.x, o.y - X.y) - g.cam.yaw; D.state.thefts = Math.max(chase === 'round' ? 5 : 1, D.state.thefts); g.stick(Math.sin(w), Math.cos(w)); D.mouth(); window.__took = F.t; } else if (chase === 'round' && (D.caught || window.__took && F.t - window.__took > 14000)) g.stick(0, 0); else { const J = g.dogPlay.on && window.__j || (window.__j = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - X.x, j.y - X.y) < 80)), b = F.t / 1000 * 0.45, w = Math.atan2(J.x + Math.sin(b) * 11 - X.x, J.y + Math.cos(b) * 11 - X.y) - g.cam.yaw; g.stick(Math.sin(w), Math.cos(w)); } } else g.stick(Math.sin(a) * 0.9, Math.cos(a * 0.7)); F.t += 1000 / 60; const q = F.cbs; F.cbs = []; const t = performance.now(), T = C.tris; for (const f of q) f(F.t); { const ms = performance.now() - t; out.push(ms); if (ms > 50) (C.slow = C.slow || []).push(`${ms.toFixed(0)} (${g.dogPlay.photo ? 'after the photograph' : g.dogPlay.caught ? 'the end' : g.dogPlay.look > 0 ? 'the look back' : g.dogPlay.state.owner}, ${g.dogPlay.state.many || 0} after him; ${['linkProgram', 'texSubImage2D', 'compressedTexSubImage2D', 'bufferData'].map(k => [k, (C.n[k] || 0) - (C.last && C.last[k] || 0)]).filter(q => q[1]).map(q => q.join(' ')).join(', ')})`); C.last = Object.assign({}, C.n); } (C.per = C.per || []).push(C.tris - T); }
    C.on = false; return out;
  }, [s, process.env.CHASE || ''])); if (s % 3 === 0) console.log(`  ${s + 1} s: ${L.slice(-60).reduce((x, y) => x + y, 0) / 60 | 0} ms a frame`); }
  if (process.env.PX) { // (the pixels a frame shades, in canvases, and the targets they are in: tools/beat_count.js)
    const got = await p.evaluate(() => { const F = window.__fr, B = window.__beat, out = []; for (let i = 0; i < 12; i++) { B.begin(); F.t += 1000 / 30; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); out.push(B.end()); } const c = window.__game.renderer.domElement; return { out, px: c.width * c.height }; });
    const x = c => (c.pass_px + c.scene_px) / got.px, D = got.out.filter(c => c.draws).sort((a, b) => x(a) - x(b));
    console.log(`pixels shaded, canvases: ${D.map(c => x(c).toFixed(2)).join(' ')}`); for (const c of [D[0], D[D.length - 1]]) console.log(`  ${x(c).toFixed(2)}: ${c.by.map(b => `${b.target} ${b.draws} draws, ${b.passes} passes`).join('; ')}`);
  }
  const { profile } = await c.send('Profiler.stop');
  const by = new Map(profile.nodes.map(n => [n.id, n])), up = new Map(); for (const n of profile.nodes) for (const k of n.children || []) up.set(k, n.id);
  const self = {}, incl = {}; let all = 0;
  profile.samples.forEach((s, i) => { const ms = profile.timeDeltas[i] / 1000, seen = new Set(); let top = true, inF = false; const names = []; for (let id = s; id; id = up.get(id)) { const f = by.get(id).callFrame, k = `${f.functionName || '(anonymous)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; names.push([k, f.functionName]); if (f.functionName === 'frame' || f.functionName === 'simulate' || f.functionName === 'updateCamera') inF = true; } if (!inF && !names.some(q => /render/i.test(q[1]))) return; all += ms; for (const [k] of names) { if (top) { self[k] = (self[k] || 0) + ms; top = false; } if (!seen.has(k)) { seen.add(k); incl[k] = (incl[k] || 0) + ms; } } });
  const n = L.length, S = L.slice().sort((x, y) => x - y), q = k => S[Math.floor((n - 1) * k)].toFixed(1), mean = L.reduce((x, y) => x + y, 0) / n;
  const info = await p.evaluate(() => { const C = window.__cost, g = window.__game; C.tris = C.draws = 0; const F = window.__fr, q = F.cbs; F.cbs = []; F.t += 16; const R = g.renderer, rb = R.renderBufferDirect, by = {}; R.renderBufferDirect = function (cam, s, geo, m, o, gr) { const t = C.tris, d = C.draws; rb.apply(this, arguments); let k = o; const names = []; while (k && names.length < 3) { if (k.name) names.push(k.name); k = k.parent; } const key = ((names.join(' < ') || o.type) + (o.name ? '' : ' m:' + (m.name || m.type) + ' ' + Object.keys(o.userData).slice(0, 5))) + (cam.isOrthographicCamera ? ' (shadow)' : ''); const e = by[key] = by[key] || [0, 0]; e[0] += C.tris - t; e[1] += C.draws - d; }; for (const f of q) f(F.t); R.renderBufferDirect = rb; return { per: C.per, slow: C.slow, behind: g.dogPlay.state.behind, round: g.dogPlay.state.most ? `${g.dogPlay.state.most} after him at the most, ${g.dogPlay.photo ? 'the photograph taken' : 'no photograph'}` : '', wait: window.OEWorld.uploadWaiting ? OEWorld.uploadWaiting() : [], by: Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 26), left: window.OEWorld.uploadStats ? OEWorld.uploadStats().waitingBy : null, gl: C.gl, n: C.n, ms: C.ms, tris: C.tris, draws: C.draws, tier: window.OEQuality.city().name, lean: window.OEQuality.city().lean, px: [g.renderer.domElement.width, g.renderer.domElement.height], cars: g.cars ? g.cars.live.length : null, crowd: g.crowd.active }; });
  console.log(`dog_cost ${size}: ${info.tier}${info.lean ? ' (lean)' : ''}, ${info.px.join('x')} px, on the street after ${at} s; ${info.crowd} people, ${info.cars} cars`);
  console.log(`a frame's work: ${q(0.5)} ms at the median, ${mean.toFixed(1)} mean, ${q(0.95)} at the 95th, ${q(1)} the longest; ${L.filter(x => x > 50).length} of ${n} over 50 ms`);
  const T = (info.slow && console.log(`the slow ones: ${info.slow.join('; ')}`), info.per).slice().sort((x, y) => x - y); console.log(`one frame draws ${info.draws} calls; triangles ${(T.reduce((x, y) => x + y, 0) / T.length / 1e6).toFixed(2)} M at the mean, ${(T[T.length >> 1] / 1e6).toFixed(2)} at the median, ${(T[T.length - 1] / 1e6).toFixed(2)} the most (a frame that draws the shadows again)`);
  if (info.round) console.log(`the round: ${info.round}`);
  console.log(`over 50 ms: ${L.map((x, i) => [i, x]).filter(q => q[1] > 50).map(q => `${q[1].toFixed(0)} at ${(q[0] / 60).toFixed(2)} s`).join(', ') || 'none'}; pictures still waiting ${JSON.stringify(info.left)}`);
  if (info.behind) console.log(`behind the loader (ms/pictures waiting):${info.behind}; what waits now: ${info.wait.slice(0, 12).join(', ')}`);
  if (process.env.BY) for (const [k, [t, d]] of info.by) console.log(`  ${(t / 1000).toFixed(0)} k in ${d}: ${k}`);
  console.log(`the driver is asked ${Math.round(info.gl / n)} things a frame`);
  console.log(`first uses after the loader: ${Object.entries(info.n).map(([k, v]) => `${k} ${v} (${info.ms[k].toFixed(0)} ms)`).join(', ') || 'none'}`);
  const show = (o, k) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, k).map(([f, ms]) => `  ${(ms / n).toFixed(2)} ms ${(100 * ms / all).toFixed(0)}% ${f}`).join('\n');
  console.log(`with what it calls:\n${show(incl, (+process.env.TOP || 16) * 2)}\nitself:\n${show(self, +process.env.TOP || 16)}`);
  await b.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
