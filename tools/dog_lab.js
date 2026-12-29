// The end of a round of ?dog=1 again and again, with the scripts as they are on disk now: 20 s a round where a page opened anew takes
// 4 minutes. One browser is kept open and web/game/{body,dog}.js are put in it afresh each time (dog.js swap). For trying; the answer that
// counts is a round played from the start, tools/dog_seen.js. A change to any other script asks for `start` again.
//   node tools/dog_lab.js start dir [WxH]     opens it (a minute or two), the page's server running
//   node tools/dog_lab.js go dir name [n]     n rounds (1): dir/name-k.png, and what dog_seen measures of each photograph, printed
//   OLD=path/to/dog.js node tools/dog_lab.js go ...     the same of another version, to lay beside it
//   node tools/dog_lab.js stop dir
'use strict';
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), GAME = path.join(__dirname, '..', 'web', 'game'), nap = ms => new Promise(r => setTimeout(r, ms));
// (in the page: fifty of the street put about him as he is caught, or a round has three people in its picture and the next thirty; and only
// the frame of the picture drawn, which is most of the time saved)
function stage() {
  const D = window.__draw; let on = true, done = null, seed = 1; const step = window.__step, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  Object.defineProperty(D, 'all', { get: () => false, set() {} }); Object.defineProperty(D, 'on', { get: () => { const d = window.__game.dogPlay; return on || !!(d.state.group && !d.photo); }, set(x) { on = x; } });
  window.__step = (...a) => {
    const g = window.__game, d = g.dogPlay; if (d.caught && done !== window.__lab) { done = window.__lab; seed = 7919 * (window.__round = (window.__round || 0) + 1); const X = g.player, far = q => Math.hypot(q.x - X.x, q.y - X.y);
      for (const q of g.crowd.P.slice(0, g.crowd.active).filter(q => q.state !== 'reg').sort((p, q) => far(p) - far(q)).slice(0, 50)) { const t = rnd() * 6.283, r = 2.5 + 7 * Math.sqrt(rnd()); q.x = X.x + Math.sin(t) * r; q.y = X.y + Math.cos(t) * r; q.z = X.z; if (q.rx != null) { q.rx = q.x; q.ry = q.y; } } }
    return step(...a);
  };
}
async function serve(p, dir) {
  fs.mkdirSync(dir, { recursive: true }); await p.evaluate(() => { window.__scene = 'short'; }); await p.evaluate(stage); fs.writeFileSync(path.join(dir, 'ready'), String(process.pid));
  for (;;) {
    if (p.isClosed()) process.exit(0); // (stopped: left at it, this one took the next one's requests with no page to play them)
    const ask = path.join(dir, 'go'); if (!fs.existsSync(ask)) { await nap(150); continue; }
    const { name, old } = JSON.parse(fs.readFileSync(ask, 'utf8')); fs.unlinkSync(ask); let say = '';
    try {
      const src = `${fs.readFileSync(path.join(GAME, 'body.js'), 'utf8')}\n;${fs.readFileSync(old || path.join(GAME, 'dog.js'), 'utf8')}`.replace('i < 10; i++) { spin', 'i < 0; i++) { spin'); // (it need not look all the way round again)
      await p.evaluate(src => {
        window.__heads = window.__into = window.__up = window.__necks = null; const D = window.__game.dogPlay, first = window.__first = window.__first || D; if (D.photo) document.querySelector('.dog-ui .shot [data-k=again]').click();
        (0, eval)(src); const O = window.OEDog, make = O.create; let n; O.create = q => (n = window.__lab = make(q)); first.swap(O); for (const k of Object.keys(Object.getOwnPropertyDescriptors(n))) if (k !== 'swap') Object.defineProperty(first, k, { get: () => n[k], configurable: true });
        window.__rdy = 0; n.ready(() => {}).then(() => { window.__rdy = 1; }); }, src);
      for (let i = 0; i < 900 && !await p.evaluate(() => { window.__step(null, false); return window.__rdy; }); i++) await nap(30);
      for (let i = 0; i < 200 && !await p.evaluate(() => { for (let k = 0; k < 6 && !window.__game.dogPlay.photo; k++) window.__step(null, false); return !!window.__game.dogPlay.photo; }); i++);
      const q = await p.evaluate(() => { const c = window.__game.dogPlay.photo, G = window.__game.dogPlay.state.group; return { url: c && c.toDataURL('image/png'), t: G && G.t, round: window.__round, flank: (window.__game.dogPlay.hunts.find(h => h.flank && h.ph === 'hold') || {}).flank, heads: (window.__heads || []).filter(x => x >= 0.5).length, into: window.__into, up: window.__up, necks: window.__necks }; });
      if (!q.url || !q.into) throw new Error(`${q.url ? 'nothing measured the photograph' : 'no photograph came'}: ${await p.evaluate(() => { const g = window.__game, d = g.dogPlay, s = d.state; return JSON.stringify({ intro: +d.intro.toFixed(1), t: +s.t.toFixed(1), v: +s.v.toFixed(1), mouth: s.mouth, owner: s.owner, caught: d.caught, lunges: s.lunges, missed: s.missed, hunts: d.hunts.map(h => h.ph), body: !!d.body, at: [g.player.x, g.player.y].map(Math.round), glove: d.glove.position.toArray().map(Math.round) }); })}`);
      fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.from(q.url.split(',')[1], 'base64')); const bad = q.into.L.filter(x => x.cm > 2), top = k => q.necks.reduce((m, n) => Math.max(m, Math.abs(n.o[k])), 0);
      say = `${name}: round ${q.round}, taken after ${q.t} s, ${q.heads} heads to be seen; ${bad.length} pairs of ${q.into.n} people over 2 cm in each other${bad.length ? `, the deepest ${bad[0].cm} (${bad[0].a} / ${bad[0].b})` : ''}; hands ${(q.flank || []).map(x => (x * 100).toFixed(0)).join(' and ')} cm off the line of his back, in him ${q.into.L.filter(x => x.b === 'he').map(x => `${x.cm} cm by ${x.by.split(' ').pop()}`).join(', ') || 'nothing'}; ${q.up.length} standing who should be down; heads turned ${top(0)}, nodded ${top(1)}, tilted ${top(2)} deg at most of ${q.necks.length}`;
    } catch (e) { say = `FAIL ${name}: ${String(e.stack || e).slice(0, 900)}`; }
    fs.writeFileSync(path.join(dir, `${name}.txt`), say + '\n');
  }
}
async function main() {
  const [cmd, dir0, a, n = '1'] = process.argv.slice(2), dir = dir0 && path.resolve(dir0); if (!dir || !['start', 'go', 'stop'].includes(cmd)) { console.log('node tools/dog_lab.js start|go|stop dir ...'); return 1; }
  const up = () => { try { process.kill(+fs.readFileSync(path.join(dir, 'ready'), 'utf8'), 0); return true; } catch (e) { return false; } };
  if (cmd === 'stop') { if (up()) process.kill(+fs.readFileSync(path.join(dir, 'ready'), 'utf8')); fs.rmSync(path.join(dir, 'ready'), { force: true }); return 0; }
  if (cmd === 'start') {
    if (up()) { console.log('it is open already'); return 0; } if (!await fetch(`http://localhost:${process.env.PORT || 8800}/version.js`).then(r => r.ok, () => false)) { console.log('FAIL no page\'s server: JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web'); return 1; } fs.mkdirSync(dir, { recursive: true }); for (const f of ['ready', 'go']) fs.rmSync(path.join(dir, f), { force: true }); const log = fs.openSync(path.join(dir, 'log'), 'w');
    const c = spawn('xvfb-run', ['-a', process.execPath, path.join(__dirname, 'dog_seen.js'), dir, a || '1440x900'], { detached: true, stdio: ['ignore', log, log], env: Object.assign({}, process.env, { SCENE: 'short', LAB: dir }) }); let gone = false; c.on('exit', () => { gone = true; }); c.unref();
    for (let i = 0; i < 1200 && !up() && !gone; i++) await nap(500); console.log(up() ? 'ready' : `FAIL it did not open: ${fs.readFileSync(path.join(dir, 'log'), 'utf8').slice(-400)}`); return up() ? 0 : 1;
  }
  if (!up()) { console.log('FAIL not open: node tools/dog_lab.js start ' + dir0); return 1; } let bad = 0;
  for (let k = 1; k <= +n; k++) { const name = `${a}-${k}`, out = path.join(dir, `${name}.txt`); fs.rmSync(out, { force: true }); fs.writeFileSync(path.join(dir, 'go.tmp'), JSON.stringify({ name, old: process.env.OLD ? path.resolve(process.env.OLD) : '' })); fs.renameSync(path.join(dir, 'go.tmp'), path.join(dir, 'go'));
    for (let i = 0; i < 1200 && !fs.existsSync(out) && up(); i++) await nap(150); await nap(30); const s = fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim() : `FAIL ${name}: the browser went away`; console.log(s); if (/^FAIL/.test(s)) bad = 1; }
  return bad;
}
module.exports = { serve }; if (require.main === module) main().then(c => process.exit(c));
