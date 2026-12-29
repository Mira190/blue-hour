// One press for every harness: the thing pressed is found on top at the point pressed, as a hand finds it, then tapped
// (a touch screen) or clicked (a mouse) there. A harness that pressed at an element's box the moment it was laid out
// pressed under whatever the page put over it in between: the way in's veil (game.js holdForLevel) took ux_flow's tap on
// the pause button, and the pause was counted as not opened (docs/LESSONS.md L40, 13 December 2026). Held by static
// `press` (tools/press_check.py): a harness presses at an element through here.
//
//   const { press, onTop } = require('./press');
//   await press(p, '#gt-press-go', { touch: phone });                 // at its middle, once it is on top there
//   await press(p, '#g-bigmap-c', { touch, offset: [pin.x, pin.y] }); // at a point of it, from its top left corner
//   const at = await onTop(p, '#gd-text');                            // the point, waited for, without pressing
//   await pressAt(p, x, y, 'canvas', { touch });                      // a point of the 3D scene, the canvas on top there
//
// It waits up to `timeout` ms (15 s) for the element to be laid out, shown and on top at the point; then it throws, naming
// what is on top there instead (a veil, a dialogue, a film's plate), so that the harness's failure says why.
// A press is aimed at a thing and not at a place. A hand sees where its finger lands; a harness asks for a point, and the
// page may have moved by the time it presses there: a tap on the words of a talk came down on *The roll and the file*,
// which had come up in their place, and the story stood under the roll for good (storyp, L40). So the page keeps
// what was aimed at (`__aimAt`), and a press that comes down more than STALE ms later on something else is taken from it
// and made again. One sooner is let through: that near a change a hand misses too, and the game has to stand it (hud.js).
const STALE = 300, AGAIN = 5; // (ms of the page's clock; presses made again at most)
const aiming = STALE => {
  if (window.__aimAt) return;
  let aim = null, eat = false;
  window.__aimAt = e => { aim = { e, t: performance.now(), missed: '' }; eat = false; };
  window.__aimed = () => { const m = aim ? aim.missed : ''; aim = null; return m; };
  const at = ev => {
    if (!ev.isTrusted) return;
    if (aim && !aim.judged && /down|start/.test(ev.type)) {
      aim.judged = true;
      const t = ev.target, b = t.closest && t.closest('button, [id]');
      if (t !== aim.e && !aim.e.contains(t) && performance.now() - aim.t > STALE) { eat = true; aim.missed = `${(b || t).tagName.toLowerCase()}${(b || t).id ? '#' + (b || t).id : ''} "${((b || t).textContent || '').trim().slice(0, 30)}"`; }
    } else if (!aim && /down|start/.test(ev.type)) eat = false; // (a press nobody aimed)
    if (eat) { ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.type === 'click') eat = false; }
  };
  for (const k of ['pointerdown', 'touchstart', 'mousedown', 'pointerup', 'touchend', 'mouseup', 'click']) addEventListener(k, at, { capture: true, passive: false });
};
const watch = p => p.addInitScript(aiming, STALE); // (before the page's own listeners, for a harness that presses all the way through)
// the press itself, at a point an element was just seen on top at: '' when it came down there, else what it met
const strike = async (p, x, y, touch) => {
  if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); // press: the point asked for just before, by the callers
  return p.evaluate(() => (window.__aimed ? window.__aimed() : '')).catch(() => ''); // (a press that leaves the page)
};
// (what is asked of the element in the page: shown, laid out, on the screen and on top at the point; one function, run
// through a locator whether the harness named a selector or handed one)
const probe = (e, offset) => {
  if (e.closest('[hidden]') || !e.getClientRects().length) return { why: 'not shown' };
  const b = e.getBoundingClientRect();
  if (b.width < 1 || b.height < 1) return { why: 'not laid out' };
  const x = offset ? b.left + offset[0] : b.left + b.width / 2, y = offset ? b.top + offset[1] : b.top + b.height / 2;
  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return { why: `off the screen at ${Math.round(x)},${Math.round(y)}` };
  const t = document.elementFromPoint(x, y);
  if (t && (t === e || e.contains(t))) { if (window.__aimAt) window.__aimAt(e); return { ok: true, x, y }; }
  const name = t ? `${t.tagName.toLowerCase()}${t.id ? '#' + t.id : ''}${t.className && typeof t.className === 'string' && t.className.trim() ? '.' + t.className.trim().split(/\s+/).join('.') : ''}` : 'nothing';
  return { why: `under ${name} at ${Math.round(x)},${Math.round(y)}` };
};

const LOOKS = 5; // (the page's answers a press waits for at least, however slow it answers)
// a press gives up only once its time is out and the page has answered LOOKS looks (or three times its time is out: a page
// that has stopped). One rule for onTop and pressAt: given up on the wall's clock alone, a press on a page a busy runner
// slowed was given up before the page had answered once, and a harness that swallowed the error went on with no press
// made (walk1's pause, issue 333; tools/press_check.py plays both against a slow page)
const late = (t0, timeout, answered) => Date.now() - t0 > timeout && (answered >= LOOKS || Date.now() - t0 > 3 * timeout);
// target: a CSS selector (its nth match) or a Playwright locator
async function onTop(p, target, { timeout = 15000, offset = null, nth = 0 } = {}) {
  const t0 = Date.now(), loc = typeof target === 'string' ? p.locator(target).nth(nth) : target, name = typeof target === 'string' ? target : String(target);
  // (each look waits as long as the press has left, and the press gives up only once its time is out and the page has
  // answered LOOKS of them (or three times its time is out, a page that has stopped): a phone's page on a runner answers in a second and more, and a look cut at 1000 ms never had
  // an answer, which was said as "not in the page" of a button that was there: walk2's Radio, the prompt's #gp-main and
  // #gp-alt, train-5, December 2026. A look not answered says so, and whether the element is in the page at all)
  let last = null, answered = 0;
  for (;;) {
    const left = Math.max(1000, timeout - (Date.now() - t0)), ta = Date.now();
    last = await loc.evaluate(probe, offset, { timeout: left }).catch(e => ({ why: String(e).slice(0, 120), late: /Timeout|waiting for/.test(String(e)) }));
    if (last.ok) return { x: last.x, y: last.y };
    if (last.late) { const n = await loc.count().catch(() => null); last.why = n === 0 ? 'not in the page' : `the page did not answer in ${Date.now() - ta} ms (${n} in the page)`;
      if (process.env.PRESS_DEBUG) { const t1 = Date.now(); const d = await p.evaluate(() => { const t = performance.now(); document.body.getBoundingClientRect(); const lay = performance.now() - t; const t2 = performance.now(); document.elementFromPoint(10, 10); return { lay: +lay.toFixed(1), hit: +(performance.now() - t2).toFixed(1), nodes: document.getElementsByTagName('*').length }; }).catch(e => String(e).slice(0, 60)); console.log('press-debug', name, 'plain evaluate', Date.now() - t1, 'ms', JSON.stringify(d)); }
    } else answered++;
    if (late(t0, timeout, answered)) throw new Error(`press ${name}: ${last.why} after ${Math.round((Date.now() - t0) / 1000)} s (${answered} looks answered)`);
    await p.waitForTimeout(150);
  }
}

async function press(p, target, { touch = false, timeout = 15000, offset = null, nth = 0 } = {}) {
  // (a thing down a sheet that scrolls is brought into view first, as a thumb scrolls to it: on a phone held sideways the
  // walk menu's Bring your car stood under the screen's foot, issue 270)
  { const loc = typeof target === 'string' ? p.locator(target).nth(nth) : target; await loc.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {}); }
  await p.evaluate(aiming, STALE);
  for (let k = 0, met = ''; ; k++) {
    if (k >= AGAIN) throw new Error(`press ${target}: the page moved under it ${AGAIN} times, the last onto ${met}`);
    const { x, y } = await onTop(p, target, { timeout, offset, nth });
    met = await strike(p, x, y, touch);
    if (!met) return { x, y };
  }
}

// A press at a point of the viewport that is not an element's own box (a thing drawn on the 3D canvas, a place on the
// map), once what is on top there is `sel` or inside it (t.closest(sel)): a dialogue or a veil over the canvas waits.
async function pressAt(p, x, y, sel, { touch = false, timeout = 15000 } = {}) {
  const t0 = Date.now();
  let answered = 0;
  for (;;) {
    let said = true;
    const why = await p.evaluate(([x, y, sel]) => {
      const t = document.elementFromPoint(x, y);
      if (t && t.closest(sel)) return '';
      return t ? `under ${t.tagName.toLowerCase()}${t.id ? '#' + t.id : ''}` : 'nothing there';
    }, [x, y, sel]).catch(e => { said = false; return String(e).slice(0, 120); });
    if (!why) break;
    if (said) answered++;
    if (late(t0, timeout, answered)) throw new Error(`press at ${Math.round(x)},${Math.round(y)} on ${sel}: ${why} after ${Math.round((Date.now() - t0) / 1000)} s (${answered} looks answered)`);
    await p.waitForTimeout(150);
  }
  if (touch) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
}

module.exports = { press, onTop, pressAt, watch, strike, AGAIN };
