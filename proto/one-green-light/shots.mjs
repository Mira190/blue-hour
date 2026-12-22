// Plays the page with a pointer, as a hand would, on a desktop and a phone, and keeps stills.
//   python3 -m http.server 8822   (from the repository's root), then
//   node proto/one-green-light/shots.mjs <folder> [desktop|phone] [puzzle = 1]
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [dir = '.', screen = 'desktop', p = '1'] = process.argv.slice(2), phone = screen === 'phone';
const PLAY = { 1: ['glove', 22, -5.0, 9.4], 2: ['board', 40, 12.6, -27.4], 3: ['umbrella', 38, -2.8, 21.6], 4: ['capsule', 24, 12.2, 21.6] }[p]; // (a solution the solver lists)
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }), g = await c.newPage(), bad = [];
g.on('pageerror', e => bad.push(String(e))); g.on('console', m => m.type() === 'error' && bad.push(m.text()));
const still = n => g.screenshot({ path: `${dir}/${screen}-${p}-${n}.png` }), wait = ms => g.waitForTimeout(ms);
await g.goto(`http://localhost:8822/proto/one-green-light/?p=${p}`); await g.waitForFunction(() => window.OGL && OGL.G.t > 0.2);
await wait(1500); await still('0-running');
await g.click('#hold'); await g.evaluate(t => OGL.seek(t), PLAY[1]); await wait(1200); await still('1-before');
if (p !== '1') { await g.click('#high'); await wait(1500); await still('6-roof'); await g.click('#high'); await wait(1500); await still('7-kerb'); await g.click('#high'); await wait(1800); }
const [id, , tx, ty] = PLAY, A = await g.evaluate(id => { const q = OGL.thingAt(id, Math.round(OGL.G.t * 10)); return OGL.px(q.x, q.y, 0); }, id), Z = await g.evaluate(([x, y]) => OGL.px(x, y, 0), [tx, ty]);
const cdp = phone && await c.newCDPSession(g), hand = (type, x, y) => phone ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] }) : type === 'move' ? g.mouse.move(x, y) : g.mouse[type](); // (a finger on the phone)
if (!phone) await g.mouse.move(A[0], A[1]); await hand('down', A[0], A[1]); for (let i = 1; i <= 12; i++) { await hand('move', A[0] + (Z[0] - A[0]) * i / 12, A[1] + (Z[1] - A[1]) * i / 12); await wait(30); } await wait(300); await still('2-dragging'); await hand('up'); await wait(600); await still('3-after');
const r = await g.evaluate(() => ({ move: OGL.G.move, met: OGL.G.met })); console.log(screen, p, JSON.stringify(r));
if (r.met) { await g.evaluate(t => OGL.seek(t), r.met[0] / 10 + 1); await wait(300); await g.click('#shot'); await wait(500); await still('4-finder'); await g.click('#hold'); await wait(400); await still('5-print'); console.log('print:', await g.textContent('#print h2'), '/', await g.textContent('#print p'), 'won', await g.getAttribute('#print', 'data-won')); await g.click('#print button'); await wait(600); console.log('next puzzle', await g.evaluate(() => OGL.G.k + 1)); }
const s = await g.evaluate(() => OGL.ms.slice().sort((a, b) => a - b)); console.log('recompute ms: median', s[s.length >> 1].toFixed(1), 'worst', s[s.length - 1].toFixed(1), 'of', s.length);
console.log(bad.length ? 'ERRORS ' + bad.join('\n') : 'no errors'); await b.close(); process.exit(bad.length || !r.met ? 1 : 0);
