// The first thing on the dog's page (?dog=1): the puppy, to be stroked and barked with while the street is built behind
// him. The wait was the whole of a visitor's first half minute; the order of the downloads is not what holds it
// (docs/briefs/dog-gap.md), so he does not wait for the street at all. He is drawn by a worker on a canvas of his own
// (dogfirst_worker.js); a browser that cannot do that keeps the loader as it was. out(view) carries him to where the game's
// lens sees him, and the loader fades over the same picture.
window.OEDogFirst = (function () {
  const L = document.getElementById('g-loader');
  if (!L || !('OffscreenCanvas' in window) || !HTMLCanvasElement.prototype.transferControlToOffscreen || !window.Worker) return null;
  const css = document.createElement('style');
  css.textContent = `#g-loader.dog-first{background:linear-gradient(transparent 52%,#2c2340 66%,#4a3050),#141733 url(assets/dog/first.webp) center top/cover no-repeat}
#g-loader.dog-first>canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;opacity:0;transition:opacity .35s}
#g-loader.dog-first>canvas.in{opacity:1}
#g-loader.dog-first>:not(canvas):not(div){display:none}
#g-loader.dog-first::before,#g-loader.dog-first::after{display:none}
#g-loader.dog-first>div{position:absolute;left:0;right:0;width:auto;margin:0;bottom:calc(28px + env(safe-area-inset-bottom));pointer-events:none}
#g-loader.dog-first:not(.err)>div:not(.roll){visibility:visible}
#g-loader.dog-first>div>:not(.track):not(#g-load-msg):not(.ld-err){display:none}
#g-loader.dog-first .ld-err{pointer-events:auto}`;
  document.head.appendChild(css); L.classList.add('dog-first');
  const c = document.createElement('canvas'), api = { first: 0, err: null, gaps: null }; c.setAttribute('aria-hidden', 'true'); L.insertBefore(c, L.firstChild);
  let gone = null; api.gone = new Promise(ok => { gone = ok; }); // (kept as the loader begins to fade: the dog's own opening starts its clock then, dog.js)
  const dim = () => ({ w: innerWidth, h: innerHeight, dpr: Math.min(2, devicePixelRatio || 1) });
  let w = null, done = null, x = 0, y = 0, moved = 0, down = false;
  const stop = () => { if (w) w.terminate(); w = null; removeEventListener('resize', fit); };
  const fit = () => w && w.postMessage(dim());
  const fail = why => { api.err = why; console.warn('dogfirst:', why); stop(); c.remove(); if (done) done(); };
  try {
    w = new Worker('game/dogfirst_worker.js', { type: 'module' });
    w.onerror = e => fail(e.message || 'the worker did not start');
    w.onmessage = e => { const m = e.data; if (m.err) fail(m.err); else if (m.first) { api.first = Math.round(performance.now()); c.classList.add('in'); } else if (m.over && done) done(); else if (m.gaps) api.gaps = m.gaps; };
    const o = c.transferControlToOffscreen();
    w.postMessage(Object.assign({ canvas: o, base: new URL('./', location.href).href }, dim()), [o]);
  } catch (e) { fail(String(e)); }
  addEventListener('resize', fit);
  c.addEventListener('pointerdown', e => { down = true; moved = 0; x = e.clientX; y = e.clientY; });
  c.addEventListener('pointermove', e => { const d = Math.hypot(e.clientX - x, e.clientY - y) / innerWidth; moved += d; x = e.clientX; y = e.clientY; if (w) w.postMessage({ x: x / innerWidth * 2 - 1, down, d }); });
  addEventListener('pointerup', () => { if (down && moved < 0.03 && w) w.postMessage({ tap: 1 }); down = false; });
  api.ask = () => w && w.postMessage({ gaps: 1 });
  // (view: { at: the lens from his feet, q: its quaternion, fov, turn: his own turn about y }; done within a second, whatever happens)
  api.out = view => !w || !api.first ? Promise.resolve(gone()) : new Promise(ok => { done = ok; w.postMessage(view); setTimeout(ok, 1000); }).then(gone);
  api.stop = () => { stop(); gone(); };
  return api;
})();
