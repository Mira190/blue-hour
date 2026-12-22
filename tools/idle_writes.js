// What the page writes to itself that changes nothing: an attribute given the value it had, an element's text replaced by
// the same text. Each has the browser work the stage's style out again (web/quiet.js, docs/PERFORMANCE.md, "What a frame
// writes to the page"). Counted a frame of the game over a whole play, by who was written to.
//   const w = require('./idle_writes'); await w.watch(page) (before it is opened); await w.report(page)
//   node tools/idle_writes.js      the counter and web/quiet.js seen on a small page of their own, a second or two
const MAX = +(process.env.IDLE_WRITES || 0.5); // (a frame: what is written now and then, a class put on that is on, is no frame's cost)
async function watch(p) {
  await p.addInitScript(() => {
    const W = window.__idle = { frames: 0, n: 0, by: {} };
    const count = L => { let last = new Map();
      for (const m of L) {
        const e = m.target.nodeType === 1 ? m.target : m.target.parentElement; if (!e) continue;
        let same = false;
        // (several writes to one attribute before the page is looked at come together: a value that went and came back is a
        // change, so one is judged by the value the next of its own found, the last by the value there now)
        if (m.type === 'attributes') { const k = m.attributeName; let q = last.get(e); if (!q) last.set(e, q = {}); if (q[k]) q[k].to = m.oldValue; q[k] = m; m.to = undefined; }
        else if (m.type === 'childList') { const a = m.removedNodes, b = m.addedNodes; same = a.length === 1 && b.length === 1 && a[0].nodeType === 3 && b[0].nodeType === 3 && a[0].data === b[0].data; }
        if (same) add('text', e);
      }
      for (const m of L) if (m.type === 'attributes') { const to = m.to !== undefined ? m.to : m.target.getAttribute(m.attributeName); if (to === m.oldValue) add(m.attributeName, m.target); } };
    const add = (k, e) => { W.n++; const id = `${k} of ${e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.getAttribute('class') ? '.' + e.getAttribute('class').split(' ')[0] : '')}`; W.by[id] = (W.by[id] || 0) + 1; };
    new MutationObserver(count).observe(document, { subtree: true, attributes: true, attributeOldValue: true, childList: true });
    const f = () => { W.frames++; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
}
async function report(p) {
  const r = await p.evaluate(() => ({ ...window.__idle })), rate = r.n / Math.max(1, r.frames);
  const most = Object.entries(r.by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${(n / Math.max(1, r.frames)).toFixed(2)}`).join(', ');
  return { rate, frames: r.frames, bad: rate > MAX, said: `${rate.toFixed(2)} writes a frame that changed nothing over ${r.frames} frames, held to ${MAX}${most ? ` (${most})` : ''}` };
}
module.exports = { watch, report };
if (require.main === module) (async () => {
  const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), quiet = fs.readFileSync(path.join(__dirname, '..', 'web', 'quiet.js'), 'utf8');
  const b = await chromium.launch(); let bad = 0;
  const say = (ok, s) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${s}`); if (!ok) bad++; };
  const play = async guard => { const p = await b.newPage(); await watch(p); await p.route('http://page.test/', r => r.fulfill({ contentType: 'text/html', body: `<!doctype html><div id="a" hidden></div><b id="t">x</b><i id="n"><u></u></i><script>${guard ? quiet : ''}</script>` })); await p.goto('http://page.test/');
    const seen = await p.evaluate(async () => { const a = document.getElementById('a'), t = document.getElementById('t'), n = document.getElementById('n'), next = () => new Promise(r => requestAnimationFrame(r)), seen = [];
      a.setAttribute('aria-pressed', 'false'); t.className = 'on'; await next(); __idle.n = 0; __idle.frames = 0;
      for (let i = 0; i < 20; i++) { a.hidden = true; a.setAttribute('aria-pressed', false); t.textContent = 'x'; t.classList.add('on'); t.classList.remove('off'); await next(); }
      a.hidden = false; seen.push(a.hidden === false); a.hidden = true; seen.push(a.hidden === true); a.hidden = 'until-found'; seen.push(a.getAttribute('hidden') === 'until-found'); a.hidden = true; // (each change still made)
      a.setAttribute('aria-pressed', 'true'); seen.push(a.getAttribute('aria-pressed') === 'true'); t.textContent = 'y'; seen.push(t.textContent === 'y'); t.textContent = null; seen.push(!t.firstChild); t.textContent = 0; seen.push(t.textContent === '0');
      t.classList.add('on', 'two'); seen.push(t.className === 'on two'); t.classList.remove('on', 'off'); seen.push(t.className === 'two');
      n.textContent = ''; seen.push(!n.firstChild); await next(); return seen; });
    const r = await report(p); await p.close(); return { seen, r }; };
  const [off, on] = [await play(false), await play(true)];
  say(off.r.rate > 2, `without web/quiet.js the counter sees them: ${off.r.said}`);
  say(!on.r.bad, `with it none is made: ${on.r.said}`);
  say(on.seen.every(Boolean) && off.seen.every(Boolean), `and what does change is written: ${on.seen.map(Number).join('')}, as without it ${off.seen.map(Number).join('')}`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
