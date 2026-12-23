// Does every cycle close? (web/game/people.js close) A walk or a run goes round and round, and one whose last pose is a frame short of its first jumps
// once a cycle, the planted foot 8 to 19 cm with it. Every clip of every person's and animal's file, by its keys: the jump from the last pose to
// the first against how far a frame of it moves. Held: as the page has them no clip has a jump one can see (2 degrees) that is one frame's motion; each that
// was mended is longer by one of its own frames, its keys as they were; and nothing else is touched. Then the page's own loader is asked for its clips, both sexes.
//   node tools/clip_close.js            no picture, ten seconds
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'web'), PORT = process.env.PORT || 8800;
const PAGE = `<!doctype html><script type="importmap">{"imports":{"three":"./vendor/three/three.module.min.js","three/addons/":"./vendor/three/addons/"}}</script><script>window.OEV = u => u;</script><script type="module">
import * as T from 'three'; import { GLTFLoader } from './gltf.js'; import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'; import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js'; window.THREE = Object.assign({}, T, { GLTFLoader, SkeletonUtils, BufferGeometryUtils });
const s = document.createElement('script'); s.src = 'game/people.js'; s.onload = () => { window.ready = 1; }; document.head.appendChild(s);</script>`;
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), p = await b.newPage(), fails = [], fail = m => { fails.push(m); console.log('FAIL clip_close: ' + m); };
  p.on('pageerror', e => fail('pageerror ' + String(e.stack || e).slice(0, 300)));
  await p.route('**/__clips.html', r => r.fulfill({ contentType: 'text/html', body: PAGE })); await p.goto(`http://localhost:${PORT}/__clips.html`); await p.waitForFunction('window.ready', null, { timeout: 20000 });
  await p.evaluate(() => { const deg = (v, a, c) => { let d = 0; for (let i = 0; i < 4; i++) d += v[a + i] * v[c + i]; return 2 * Math.acos(Math.min(1, Math.abs(d))) * 57.2958; };
    window.seam = c => { let jump = 0, all = 0, frame = 0, step = 0, sum = 0; for (const t of c.tracks) { const v = t.values, n = t.getValueSize(), k = t.times.length; for (let i = 0; i < Math.min(v.length, 400); i++) sum += v[i]; if (n !== 4 || k < 3 || c.duration - t.times[k - 1] > 1e-3) continue; const e = (k - 1) * 4, j = deg(v, 0, e); jump = Math.max(jump, j); all += j; frame += (deg(v, 0, 4) + deg(v, e - 4, e)) / 2; step = t.times[k - 1] - t.times[k - 2]; } const ratio = all / Math.max(1e-6, frame); return { name: c.name, secs: c.duration, jump, ratio, step, sum, open: jump > 2 && ratio > 0.3 && ratio < 2.5 }; }; });
  const files = []; for (const d of ['people', 'animals']) for (const f of fs.readdirSync(path.join(ROOT, 'assets', d))) if (/\.glb$/.test(f)) { const B = fs.readFileSync(path.join(ROOT, 'assets', d, f)); if ((JSON.parse(B.subarray(20, 20 + B.readUInt32LE(12)).toString()).animations || []).length) files.push(`assets/${d}/${f}`); }
  let n = 0, mended = 0, alone = 0; const said = new Set();
  const all = await p.evaluate(async files => Promise.all(files.map(async f => { const g = await new THREE.GLTFLoader().loadAsync(f), was = g.animations.map(seam); OEPeople.close(g.animations); const now = g.animations.map(seam); OEPeople.close(g.animations); return { f, was, now, twice: g.animations.map(c => c.duration) }; })), files);
  for (const { f, was, now, twice } of all) was.forEach((w, i) => { const q = now[i], person = /people/.test(f), at = `${path.basename(f, '.glb')} ${w.name}`; n++;
    if (q.open) fail(`${at} does not close: ${q.jump.toFixed(1)} degrees from its last pose to its first, ${q.ratio.toFixed(1)} of a frame's motion`);
    if (w.open) { if (Math.abs(q.secs - w.secs - w.step) > 1e-4) fail(`${at} is longer by ${(q.secs - w.secs).toFixed(4)} s and a frame of it is ${w.step.toFixed(4)}`); else { mended++; said.add(`${w.name} ${w.jump.toFixed(1)}`); } } else { alone++; if (q.secs !== w.secs || q.sum !== w.sum) fail(`${at} is no open cycle, and was changed`); }
    if (Math.abs(twice[i] - q.secs) > 1e-6) fail(`${at} was given its frame twice`); });
  const page = await p.evaluate(async () => { const lib = await OEPeople.load('assets/people/', { warmLater: true }), out = []; for (const s of ['f', 'm']) out.push(...(await lib.gestures(s)).map(seam)); out.push(...lib.clips.M.map(seam), ...lib.clips.W.map(seam)); return out; });
  for (const q of page) if (q.open) fail(`${q.name}, as the page loads it, does not close: ${q.jump.toFixed(1)} degrees`); if (!page.some(q => q.name === 'Walk') || !page.some(q => q.name === 'Run')) fail('the page loaded no Walk or no Run');
  if (!mended && !fails.length) console.log('(every file closes by itself now: people.js close has nothing to do)');
  await b.close(); console.log(fails.length ? `FAIL clip_close: ${fails.length} of ${n}` : `ok   clip_close: ${n} clips of ${files.length} files, ${mended} cycles given their last frame (degrees they jumped: ${[...said].sort().join(', ')}), ${alone} left alone; the page's own ${page.length} close`); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL clip_close: ' + String(e.stack || e).slice(0, 400)); process.exit(1); });
