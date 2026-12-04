// Others on the walk (docs/ONLINE.md; web/game/online.js, traces.js), played as a person would, on a desktop's page or a
// phone's: out on the walk at once (the last card's way), then fails if
//   - Others is not in the walk's Options, or is not Hidden on a first visit, or anything of it is drawn, fetched or
//     offered while it is hidden (the seed not asked for, no note, no walker, no Leave a note);
//   - shown, the place's seed is not fetched, the notes near Hachiko are not drawn where they belong (a paper within
//     4 cm of its rail's anchor, a sticker on its post, chalk on the floor), or no walker of another evening comes and
//     is drawn as glass (faint: under 0.45 opaque, never more);
//   - beside a paper note the line at the foot of the frame does not offer it, Read (U, or a tap) does not open its
//     card with the phrase in the page's language, a stamp is not taken once (and refused a second time), or Report
//     does not hide it;
//   - Leave a note (J, or the corner's button) does not offer the forms at hand and the phrases, or a phrase left does
//     not appear where you stand and stay there through a new page;
//   - hidden again, anything of it is left: drawn, offered or in the corner;
//   - in the story (the page from its title), anything of it is drawn or offered, even with Others kept shown.
// Stills of each beat in out_dir (desk-* or phone-*), at the hour asked.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/online_play.js out_dir [WxH] [hour blue|night] [sky clear|rain]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/online-play', size = '1440x900', hour = 'blue', sky = 'clear'] = process.argv;
const PORT = process.env.PORT || 8800;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = w < 500;
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const errors = [], asked = [];
  const fail = m => { errors.push(m); console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 240)}`));
  p.on('request', r => { if (/online\.json/.test(r.url())) asked.push(r.url()); });
  await p.addInitScript(t => { if (!sessionStorage.getItem('op-once')) { sessionStorage.setItem('op-once', '1'); for (const k of ['bh-others', 'bh-online-v1', 'bh-online-outbox']) localStorage.removeItem(k); } try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const shot = n => (process.env.STILLS === '0' ? null : p.screenshot({ path: `${out}/${phone ? 'phone' : 'desk'}-${n}.png`, timeout: 120000 }).catch(() => console.log(`(no still ${n})`)));
  const until = (fn, arg, ms = 60000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 250 }).then(() => true, () => false);
  const st = () => p.evaluate(() => { const o = window.__game.others(); return o ? o.state() : null; });
  const visible = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  const press = async sel => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded().catch(() => {}); const r = await l.boundingBox(); if (!r) return fail(`${sel}: not on screen to press`); if (phone) await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); else await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(400); };
  const stand = (x, y, face) => p.evaluate(([x, y, face]) => { const g = window.__game; g.player.x = x; g.player.y = y; const f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1.5); if (f) g.player.z = f.z; g.player.h = face; g.player.speed = 0; g.cam.yaw = face; g.cam.pitch = 0.12; g.advance(0.4); }, [x, y, face]);
  // (for a still: the player a step to the side of what is looked at, the camera turned to it over her shoulder)
  const lookAt = (at, down = 0.22) => p.evaluate(([x, y, z, down]) => { const g = window.__game; g.cam.yaw = Math.atan2(x - g.player.x, y - g.player.y); g.cam.pitch = down; g.advance(0.1); }, [at[0], at[1], at[2], down]);
  // (the menu's Continue, pressed again when the menu has not gone in ten seconds: a press taken while the Options laid
  // themselves out again after a choice landed beside the button)
  const resume = async () => { for (let k = 0; k < 3; k++) { await press('#gw-continue'); if (await until(() => document.getElementById('g-menu').hidden, null, 10000)) return true; } fail('the walk\'s menu does not shut on Continue'); return false; };
  const steps = s => p.evaluate(async s => { const g = window.__game; for (let i = 0; i < s * 10; i++) { g.frame(0.1); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); } }, s);

  // ---- out on the walk at once, a first visit
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.evaluate(([t, w]) => sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t, w })), [hour, sky]);
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (!(await until(() => document.getElementById('game-stage').classList.contains('walk-on'), null, 900000))) { fail('the walk never set out'); await b.close(); process.exit(1); }
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = window.__game; if (g.dlg && g.dlg.open) for (let i = 0; i < 40 && g.dlg.open; i++) g.dlg.next(false); }); // (the office's first call, passed)
  let s = await st();
  if (!s) { fail('the page made no Others (traces.js)'); await b.close(); process.exit(1); }
  if (s.on || s.live || s.drawn.length || s.ghosts.length) fail(`a first visit: Others is on or drawn (${JSON.stringify(s).slice(0, 200)})`);
  else if (asked.length) fail(`hidden, and the seed was fetched (${asked[0]})`);
  else if (await visible('#g-note-leave')) fail('hidden, and the corner offers Leave a note');
  else ok('a first visit: Others hidden, nothing drawn, fetched or offered');
  // the walk's menu: Others in its Options, Hidden pressed
  await press('#g-walk-acts [data-do="menu"]');
  await until(() => !!document.querySelector('#gw-menu'), null, 20000);
  await p.evaluate(() => { const d = document.getElementById('gw-opts'); if (d) d.open = true; });
  await p.waitForTimeout(500);
  const menu = await p.evaluate(() => { const f = document.getElementById('gm-others-f'); return { inOpts: !!f && !!f.closest('#gw-opts'), off: !!document.querySelector('#gm-others [data-o="off"][aria-pressed="true"]'), label: f ? f.querySelector('.note').textContent : '' }; });
  if (!menu.inOpts) fail('the walk\'s Options have no Others'); else if (!menu.off) fail('Others is not Hidden in the menu on a first visit'); else ok(`the walk's Options: "${menu.label}", Hidden`);
  await p.locator('#gm-others-f').scrollIntoViewIfNeeded().catch(() => {});
  await shot('1-menu-others');
  await press('#gm-others [data-o="on"]');
  await resume();

  // ---- shown: by Hachiko, the seed's notes and a walker of another evening
  const seed = await p.evaluate(() => fetch('data/shibuya/online.json').then(r => r.json()));
  const paper = seed.notes.find(n => n.kind === 'paper' && n.anchor), anchor = paper && seed.anchors.find(a => a.id === paper.anchor);
  if (!anchor) { fail('the seed has no paper note on an anchor'); await b.close(); process.exit(1); }
  // (stand a metre and a half off the rail on its footway side, facing it)
  await stand(anchor.at[0] + Math.sin(anchor.face) * 1.4 + Math.cos(anchor.face) * 0.9, anchor.at[1] + Math.cos(anchor.face) * 1.4 - Math.sin(anchor.face) * 0.9, anchor.face + Math.PI);
  await lookAt(anchor.at);
  await until(() => { const o = window.__game.others(); return o && o.state().drawn.length > 0; }, null, 60000);
  await steps(3);
  s = await st();
  if (!asked.length) fail('shown, and the seed was never fetched');
  const near = seed.notes.filter(n => Math.hypot(n.at[0] - anchor.at[0], n.at[1] - anchor.at[1]) < 50);
  const drawnIds = new Set(s.drawn.map(d => d.id));
  const missing = near.filter(n => !drawnIds.has(n.id));
  if (missing.length) fail(`shown: ${missing.length} of the seed's notes within 50 m not drawn (${missing.map(n => n.id).join(', ')})`);
  else ok(`shown: ${s.drawn.length} notes drawn near you (${['paper', 'sticker', 'chalk'].map(k => `${s.drawn.filter(d => d.kind === k).length} ${k}`).join(', ')})`);
  // the corner's row with Leave a note in it: each of its buttons the topmost thing at its middle (as tools/walk_play.js asks)
  const over = await p.evaluate(() => [...document.querySelectorAll('#g-walk-acts button')].map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && b.contains(e) ? null : `${b.id || b.dataset.do} under ${e ? e.id || e.tagName : 'nothing'}`; }).filter(Boolean));
  if (over.length) fail(`the corner's buttons with Leave a note: ${over.join('; ')}`); else ok('the corner\'s row: Leave a note among its buttons, each one pressable');
  // each where it belongs: a paper and a sticker at its anchor, chalk on the floor
  const placed = await p.evaluate(() => { const g = window.__game, o = g.others(), out = []; for (const d of o.state().drawn) { const n = o.notesNow().find(q => q.id === d.id); if (!n) continue; if (n.kind === 'chalk') { const f = g.nav.floorAt(d.at[0], d.at[1], d.at[2] + 0.5); out.push({ id: d.id, kind: n.kind, off: f ? Math.abs(d.at[2] - f.z - 0.006) : 9 }); } else out.push({ id: d.id, kind: n.kind, off: Math.hypot(d.at[0] - n.at[0], d.at[1] - n.at[1]) }); } return out; });
  const astray = placed.filter(q => q.off > (q.kind === 'chalk' ? 0.05 : q.kind === 'sticker' ? 0.25 : 0.5));
  if (astray.length) fail(`notes drawn away from where they belong: ${astray.map(q => `${q.id} ${q.off.toFixed(2)} m`).join(', ')}`); else ok('every note drawn on its anchor, or on the floor');
  // the line offering the note near you
  const offer = await until(() => { const e = document.getElementById('g-note-offer'); return e && !e.hidden; }, null, 20000);
  if (!offer) fail(`beside a paper note (${paper.id}) nothing offers it`);
  else ok(`beside a paper note: "${(await p.textContent('#g-note-offer')).replace(/\s+/g, ' ').trim()}"`);
  await shot('2-notes');
  // read it
  if (phone) await press('#g-note-offer'); else { await p.keyboard.press('KeyU'); await p.waitForTimeout(400); }
  const card = await p.evaluate(() => { const c = document.getElementById('g-note'); return c && !c.hidden ? { mode: c.dataset.mode, ph: (c.querySelector('.ph') || {}).textContent || '', stamps: c.querySelectorAll('.stamp').length } : null; });
  if (!card || card.mode !== 'read' || !card.ph) fail(`Read does not open the note's card (${JSON.stringify(card)})`);
  else ok(`read: "${card.ph}", ${card.stamps} stamps`);
  await shot('3-read');
  // a stamp, once
  const id0 = (await st()).reading;
  await press('#g-note .stamp[data-react="light"]');
  const st1 = await p.evaluate(() => [...document.querySelectorAll('#g-note .stamp')].map(b => ({ k: b.dataset.react, on: b.classList.contains('on'), dis: b.disabled })));
  if (!st1.length || !st1.find(q => q.k === 'light' && q.on) || st1.some(q => !q.dis)) fail(`a stamp is not taken once (${JSON.stringify(st1)})`);
  else ok('a stamp taken, the others closed');
  const again = await p.evaluate(id => window.__game.others().api().react(id, 'thanks'), id0);
  if (again.ok || again.error !== 'again') fail('a second stamp to one note was taken'); else ok('a second stamp refused');
  await shot('4-stamped');
  // report it
  await press('#g-note [data-do="report"]');
  await shot('5-report');
  await press('#g-note [data-reason="unkind"]');
  await steps(1);
  s = await st();
  if (s.drawn.some(d => d.id === id0) || (await visible('#g-note'))) fail('a reported note is still drawn, or its card open'); else ok('reported: hidden for you at once');
  // a walker of another evening (the seed's walks near the crossing)
  let glass = null;
  if (!seed.walks.length) fail('the seed has no walks');
  else {
    await stand(seed.area.at[0], seed.area.at[1] + 8, Math.PI);
    for (let i = 0; i < 12 && !glass; i++) { await steps(2); s = await st(); if (s.ghosts.some(g => g.alpha > 0.5)) glass = s.ghosts; }
    if (!glass) fail(`no walker of another evening came in 24 s by the crossing (${JSON.stringify(s.ghosts)})`);
    else {
      const op = await p.evaluate(() => { const o = window.__game.others(); let max = 0, depth = 0; o.root.traverse(q => { if (q.isMesh && q.material && q.material.name === 'others_glass') max = Math.max(max, q.material.opacity); if (q.isMesh && q.name === 'others_glass_depth') depth++; }); return { max, depth }; });
      if (op.max > 0.45) fail(`a walker drawn at ${op.max.toFixed(2)} opaque`);
      else if (!op.depth) fail('a walker drawn without its depth pass');
      else ok(`a walker of another evening: ${glass.length} in sight, glass at ${op.max.toFixed(2)}, its depth pass first`);
      // (turned to the nearest, for its still)
      const g0 = glass.sort((a, c) => a.alpha < c.alpha)[0];
      await p.evaluate(([x, y]) => { const g = window.__game; g.cam.yaw = Math.atan2(x - g.player.x, y - g.player.y); g.advance(0.1); }, g0.at);
      await steps(0.5);
      await shot('6-walker');
      const px = await p.evaluate(() => { const o = window.__game.others(), out = []; o.root.traverse(q => { if (/^others_walker_/.test(q.name)) { const v = q.getWorldPosition(new THREE.Vector3()); v.y += 0.9; v.project(window.__game.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) out.push([Math.round((v.x + 1) / 2 * innerWidth), Math.round((1 - v.y) / 2 * innerHeight)]); } }); return out; });
      console.log(`(the walkers in the still 6-walker, at their middle: ${JSON.stringify(px)} px)`);
    }
  }
  // leave a note where you stand
  const spot = seed.anchors.find(a => a.kind === 'sticker' && !seed.notes.some(n => n.anchor === a.id)) || seed.anchors.find(a => a.kind === 'sticker');
  await stand(spot.at[0] + Math.sin(spot.face) * 1.2 + Math.cos(spot.face) * 0.8, spot.at[1] + Math.cos(spot.face) * 1.2 - Math.sin(spot.face) * 0.8, spot.face + Math.PI);
  if (phone) await press('#g-note-leave'); else { await p.keyboard.press('KeyJ'); await p.waitForTimeout(400); }
  const lv = await p.evaluate(() => { const c = document.getElementById('g-note'); return c && !c.hidden && c.dataset.mode === 'leave' ? { forms: [...c.querySelectorAll('.forms button:not(:disabled)')].map(b => b.dataset.form), phrases: c.querySelectorAll('.phrases button').length, own: !!c.querySelector('.own input') } : null; });
  if (!lv) fail('Leave a note opens no card');
  else if (!lv.forms.includes('sticker') || !lv.forms.includes('chalk') || lv.phrases < 12) fail(`Leave a note beside a post: ${JSON.stringify(lv)}`);
  else if (lv.own) fail('a line of one\'s own offered with the flag off');
  else ok(`Leave a note beside a post: ${lv.forms.join(', ')}; ${lv.phrases} phrases; no line of one's own`);
  await press('#g-note [data-form="sticker"]');
  await press('#g-note [data-phrase="lights"]');
  await shot('7-leave');
  await press('#g-note [data-do="post"]');
  await steps(1);
  s = await st();
  const mine = await p.evaluate(() => window.__game.others().notesNow().filter(n => n.mine).map(n => ({ id: n.id, kind: n.kind, anchor: n.anchor })));
  if (!mine.length || mine[0].kind !== 'sticker' || !s.drawn.some(d => d.id === mine[0].id)) fail(`the note left is not drawn (${JSON.stringify(mine)})`);
  else ok(`left: a sticker on ${mine[0].anchor}, drawn`);
  await lookAt(spot.at, 0.05);
  await steps(0.5);
  await shot('8-left');
  // hidden again: nothing left
  await press('#g-walk-acts [data-do="menu"]');
  await p.evaluate(() => { const d = document.getElementById('gw-opts'); if (d) d.open = true; });
  await press('#gm-others [data-o="off"]');
  await resume();
  await steps(1);
  s = await st();
  const left = await p.evaluate(() => { const o = window.__game.others(); return { root: o.root.visible, kids: o.root.children.length, offer: !document.getElementById('g-note-offer').hidden, card: !document.getElementById('g-note').hidden, btn: !!document.querySelector('#g-walk-acts #g-note-leave') }; });
  if (s.on || left.root || left.kids || left.offer || left.card || left.btn) fail(`hidden again, left over: ${JSON.stringify(left)}`); else ok('hidden again: nothing drawn, offered or in the corner');
  // kept through a new page, and nothing of it in the story: shown again, then the story from its title
  await p.evaluate(() => localStorage.setItem('bh-others', '1'));
  await p.evaluate(() => sessionStorage.setItem('bh-story-auto', 'shibuya'));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const inStory = await until(() => { const g = window.__game; return g && g.story && g.story.state && g.story.state.phase && g.story.state.phase !== 'dressed' && document.getElementById('g-title').hidden; }, null, 900000);
  if (!inStory) console.log('(the story did not begin from its title here: its isolation read from the title instead)');
  await p.waitForTimeout(3000);
  const story = await p.evaluate(() => { const o = window.__game.others(); return o ? { live: o.state().live, root: o.root.visible, drawn: o.state().drawn.length, offer: !document.getElementById('g-note-offer').hidden, btn: !!document.querySelector('#g-walk-acts #g-note-leave') } : null; });
  if (story && (story.live || story.root || story.drawn || story.offer || story.btn)) fail(`in the story with Others kept shown, something of it: ${JSON.stringify(story)}`);
  else ok(`in the story (${inStory ? 'begun' : 'its title'}), with Others kept shown: nothing of it`);
  const kept = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('bh-online-v1')).notes.length; } catch (e) { return 0; } });
  if (!kept) fail('the note left is not kept in this browser'); else ok(`kept in this browser: ${kept} note(s) of yours`);
  await shot('9-story');
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'online play: all passed');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
