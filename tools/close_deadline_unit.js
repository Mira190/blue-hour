// tools/close_deadline.js holds: a browser that stops answering is closed by its deadline, its processes gone, and the
// harness goes on to its own exit; a browser that answers closes as before. Headless, a few seconds.
//   node tools/close_deadline_unit.js
'use strict';
process.env.CLOSE_WAIT = process.env.CLOSE_WAIT || '3';
require('./close_deadline');
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const alive = pid => { try { process.kill(pid, 0); return !/^Z/.test(execFileSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).trim()); } catch (e) { return false; } };
const kids = () => { try { return execFileSync('pgrep', ['-P', String(process.pid)], { encoding: 'utf8' }).split('\n').filter(Boolean).map(Number); } catch (e) { return []; } };
(async () => {
  const fails = [];
  // a browser that answers: closed at once, as before
  { const b = await chromium.launch(); const t0 = Date.now(); await b.close(); if (Date.now() - t0 > 2500) fails.push(`a browser that answers took ${Date.now() - t0} ms to close`); }
  // a browser stopped (SIGSTOP: it holds its pipe and answers nothing, as one whose GPU process has hung)
  const b = await chromium.launch(), p = await b.newPage(); await p.goto('about:blank');
  const pids = kids();
  if (!pids.length) fails.push('blind: no browser process found under this node');
  for (const pid of pids) try { process.kill(pid, 'SIGSTOP'); } catch (e) { /* gone */ }
  // (blind check: the close alone, raced against twice the deadline, would not have come back)
  const t0 = Date.now(); await b.close(); const took = Date.now() - t0;
  if (took > 1000 * (+process.env.CLOSE_WAIT + 5)) fails.push(`a stopped browser held its close ${took} ms`);
  if (took < 1000 * +process.env.CLOSE_WAIT - 200) fails.push(`blind: a stopped browser closed in ${took} ms, before the deadline: the test did not stop it`);
  await new Promise(r => setTimeout(r, 500));
  const left = pids.filter(alive);
  if (left.length) { fails.push(`the stopped browser's processes left running: ${left.join(' ')}`); for (const pid of left) try { process.kill(pid, 'SIGKILL'); } catch (e) { /* gone */ } }
  for (const f of fails) console.log('FAIL', f);
  console.log(fails.length ? `${fails.length} failed` : `ok: a browser that stops answering is closed by its deadline (${(took / 1000).toFixed(1)} s) and killed; one that answers closes at once`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
