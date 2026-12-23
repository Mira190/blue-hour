// Choosing an answer in the dialogue box (hud.js) as a player does, for every harness.
//
// hud.js takes no tap or click on an answer in the first 350 ms after the answers came up, so that a tap meant for
// the line before is not read as an answer. A harness that tapped the moment the answers were up had the tap dropped,
// the talk left open, and every step after it failed. That happened twice on main's walk2: Nagi's step (04d6cc4) and
// then Saki's (run 1059). So no harness taps an answer by itself: it calls this, which waits until the answers are up
// and still, lets the guard pass, presses, and checks that the press was taken. tools/answer_check.py fails on a tap or
// click on '#gd-choices' anywhere else.
//
//   const { answer } = require('./answer');
//   await answer(p, 0, { phone });          // -> true when taken; false after three tries
//
// k is the answer's place (0 first). A phone taps the button; a desktop presses its number key, which has no guard.

const GUARD = 350; // ms: hud.js, the choices' click listener

async function answer(p, k = 0, { phone = false, tries = 3, timeout = 30000 } = {}) {
  const sel = `#gd-choices button[data-k="${k}"]`;
  const up = await p.waitForFunction(s => !!document.querySelector(s), sel, { timeout, polling: 100 }).then(() => true, () => false);
  if (!up) return false;
  const sig = () => p.evaluate(() => [...document.querySelectorAll('#gd-choices button')].map(b => b.textContent).join('|') + '#' + (document.getElementById('gd-text') || {}).textContent);
  const before = await sig();
  for (let n = 0; n < tries; n++) {
    // (still: the box slides in, and a tap at where the button was is a tap on nothing)
    await p.evaluate(async s => { let a = null; for (let i = 0; i < 20; i++) { const e = document.querySelector(s); if (!e) return; const r = e.getBoundingClientRect(), q = `${r.x.toFixed(0)},${r.y.toFixed(0)}`; if (q === a) return; a = q; await new Promise(o => setTimeout(o, 120)); } }, sel);
    await p.waitForTimeout(GUARD + 150);
    if (phone) {
      if (!(await p.locator(sel).count())) return (await sig()) !== before;
      if (!(await require('./press').press(p, sel, { touch: true, timeout: 4000 }).catch(() => null))) return (await sig()) !== before;
    } else await p.keyboard.press(`Digit${k + 1}`);
    // (wall-clock: pressed again where it was not taken, so no verdict)
    const took = await p.waitForFunction(([s, b]) => { const now = [...document.querySelectorAll('#gd-choices button')].map(e => e.textContent).join('|') + '#' + (document.getElementById('gd-text') || {}).textContent; return now !== b || !document.querySelector(s); }, [sel, before], { timeout: 4000, polling: 100 }).then(() => true, () => false);
    if (took) return true;
    console.log(`(the answer ${k + 1} was not taken at try ${n + 1}: pressed again)`);
  }
  return false;
}

module.exports = { answer, GUARD };
