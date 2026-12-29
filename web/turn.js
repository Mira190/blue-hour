// The clock the load gives way on (docs/PERFORMANCE.md "A load in a tab put away"). The build and the warm-up are cut into
// slices with a pause after each, and a browser wakes the timers of a page nobody sees once a second: a player who opened the
// game in a tab behind, or went to read something while it loaded, had a second's wait after every slice, and came back after
// 90 s to a load not done. A worker's timers are not held back, so while the page is hidden and still loading the pauses are
// counted there. A page in view uses its own, as ever; and from the title on (end) a page put away rests, as it should.
(function () {
  'use strict';
  let w = null, over = false, id = 0;
  const due = new Map();
  const giveUp = () => { over = true; const all = [...due.values()]; due.clear(); if (w) { w.terminate(); w = null; } for (const f of all) setTimeout(f, 0); };
  function start() {
    const url = URL.createObjectURL(new Blob(['onmessage = e => setTimeout(() => postMessage(e.data[0]), e.data[1]);'], { type: 'application/javascript' }));
    w = new Worker(url); URL.revokeObjectURL(url);
    w.onmessage = e => { const f = due.get(e.data); due.delete(e.data); if (f) f(); };
    w.onerror = giveUp;
  }
  // f after ms, as setTimeout; the number is only for "is one on its way" (nothing here is cancelled)
  function after(f, ms = 0) {
    if (over || !document.hidden) return setTimeout(f, ms);
    try { if (!w) start(); due.set(++id, f); w.postMessage([id, ms]); return id; } catch (e) { due.delete(id); giveUp(); return setTimeout(f, ms); }
  }
  window.OETurn = { after, end: giveUp };
})();
