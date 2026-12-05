// A browser that will not close does not hold its check past its verdict.
//
// Every harness ends on `await b.close()` and then exits. A browser whose GPU process or renderer has stopped answering
// never answers the close either, and the harness waits on it until the check's own timeout kills it: ride2's car_rail
// printed its "ok" and was killed at 1200 s, and the check read the kill as a failure with nothing to say (4 December
// 2026). Its verdict was in; only the close hung.
//
// tools/check.sh preloads this into every node it starts (NODE_OPTIONS --require), so that it holds for every harness,
// the 400 that close a browser and any written after them, without a line in any of them. It wraps playwright's
// chromium.launch: the browser it gives has a close that waits CLOSE_WAIT seconds (30) and then says so on stderr, kills
// the browser's processes (this node's children that are chromium, and theirs), and returns, so that the harness goes on
// to its exit with its own verdict. A close that answers in time is untouched.
//   node -r ./tools/close_deadline.js tools/<harness>.js      CLOSE_WAIT=seconds
'use strict';
const { execFileSync } = require('child_process');
const wait = () => 1000 * +(process.env.CLOSE_WAIT || 30); // (read at each close: the preload is loaded before a harness sets it)
function treeOf(pid) {
  let kids = [];
  try { kids = execFileSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }).split('\n').filter(Boolean).map(Number); } catch (e) { /* none */ }
  return kids.concat(...kids.map(treeOf));
}
function killBrowsers() {
  const out = [];
  for (const pid of treeOf(process.pid)) {
    let cmd = '';
    try { cmd = execFileSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8' }); } catch (e) { continue; }
    if (!/chrom|headless_shell/i.test(cmd)) continue;
    try { process.kill(pid, 'SIGKILL'); out.push(pid); } catch (e) { /* gone */ }
  }
  return out;
}
function guard(b) {
  if (!b || b.__closeDeadline) return b;
  const close = b.close.bind(b);
  b.__closeDeadline = true;
  b.close = (...a) => new Promise(resolve => {
    let done = false;
    const WAIT = wait();
    const t = setTimeout(() => {
      if (done) return; done = true;
      const killed = killBrowsers();
      process.stderr.write(`close_deadline: the browser did not close in ${WAIT / 1000} s; killed ${killed.length} of its processes (${killed.join(' ')})\n`);
      resolve();
    }, WAIT);
    close(...a).then(() => { if (!done) { done = true; clearTimeout(t); resolve(); } }, e => { if (!done) { done = true; clearTimeout(t); resolve(); } process.stderr.write(`close_deadline: close: ${String(e).slice(0, 200)}\n`); });
  });
  return b;
}
function wrap(pw) {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    const bt = pw && pw[name];
    if (!bt || bt.__closeDeadline) continue;
    bt.__closeDeadline = true;
    const launch = bt.launch.bind(bt);
    bt.launch = async (...a) => guard(await launch(...a));
  }
}
for (const mod of ['playwright', 'playwright-core', '@playwright/test']) {
  try { wrap(require(mod)); } catch (e) { /* not installed where this node runs */ }
}
module.exports = { guard, killBrowsers };
