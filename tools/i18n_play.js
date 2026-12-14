// A short play of the page in Chinese and in Japanese, on a desktop (1440x900) and a phone (390x844 by touch): the title, its
// Options, the story's first talk (the office's call), the job sheet, a goal on screen, the pause menu, and, on the walk, its
// first talk. It fails on a word the language lacks (shown in English), a line of text past the screen or clipped by its frame,
// a pageerror, and the face of the speaker covered (tools/talk_face.js). Stills go to out_dir.
//   node tools/i18n_play.js out_dir [langs=zh,ja] [sizes=1440x900,390x844]
// (docs/I18N.md; run under xvfb-run -a with software WebGL, one page at a time)
const { chromium } = require('playwright'); const fs = require('fs');
const face = require('./talk_face');
const [,, out = '/tmp/i18n-play', langs = 'zh,ja', sizes = '1440x900,390x844'] = process.argv;
const PORT = process.env.PORT || 8800;
const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'];
// the text of the page that is cut off or past the screen, as the page has it now
const audit = rootSel => {
  const bad = [], W = innerWidth, H = innerHeight, root = (rootSel && document.querySelector(rootSel)) || document.body;
  const seen = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const t = n.nodeValue.trim(); if (!t || /^[\s ·•–—×↵]*$/.test(t)) continue;
    const el = n.parentElement; if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE'].includes(el.tagName) || !seen(el)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) {
      if (b.width < 1 || b.height < 1) continue;
      const name = (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '')) + ' "' + t.slice(0, 28) + '"';
      const settling = e0 => { for (let e = e0; e; e = e.parentElement) if (e.getAnimations && e.getAnimations().some(x => x.playState === 'running' && x.effect && x.effect.getComputedTiming().iterations !== Infinity)) return true; return false; };
      const moving = (() => { for (let e = el; e; e = e.parentElement) if (e.getAnimations && e.getAnimations().some(x => x.playState === 'running')) return true; return false; })(); // (sliding in or out: judged where it comes to rest)
      if ((moving || el.closest('[class*="ov-"], .ov, #g-overture')) && (b.left < -1.5 || b.right > W + 1.5)) break; // (the opening's own captions drive their slide in by script)
      if (b.left < -1.5 || b.right > W + 1.5) { bad.push(`past the screen: ${name} (${Math.round(b.left)}..${Math.round(b.right)} of ${W})`); break; }
      let clipped = false;
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const q = a.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue;
        if (a.scrollHeight > a.clientHeight + 2 && (s.overflowY === 'auto' || s.overflowY === 'scroll')) break; // (scrolls: what is below is reached by scrolling, not cut)
        const ox = Math.min(b.right, q.right) - Math.max(b.left, q.left), oy = Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top);
        if (ox <= 0 || oy <= 0) continue; // (wholly outside its frame: put away, not cut)
        // (a box still folding or opening, a finite transition on it or under it, is judged where it comes to rest: the goal's
        // words fold under its line after their reading time, max-height to nothing over 0.6 s, story.js foldArm, and a
        // still taken in that half second was a goal 'clipped by span', ja-desk on main at 68518019)
        if (settling(el)) break;
        if (b.right > q.right + 1.5 || b.left < q.left - 1.5 || b.bottom > q.bottom + 1.5 || b.top < q.top - 1.5) { bad.push(`clipped by ${a.id ? '#' + a.id : a.tagName.toLowerCase() + '.' + String(a.className).split(' ')[0]}: ${name}`); clipped = true; break; }
      }
      if (clipped) break;
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).textOverflow === 'ellipsis') { bad.push(`truncated: ${name}`); break; }
    }
    // (a word broken across two lines: each line's start found character by character, and a line that starts inside a
    // word of the page's language (Intl.Segmenter, by words) is a fault, unless the word is wider than its line could be.
    // The camera's 举起相 / 机 and the menu's ブルーア / ワー on a phone; ui_fit, measuring boxes, could not see it. Issue 270)
    // (Japanese in every line, broken at its phrases; Chinese in a button's label and in the short lines story.css keeps
    // whole (a hint, a goal, a notice, a toast, a bark): running Chinese in a page or a card breaks between any two
    // characters, as its type is set, and its words are not marked)
    const label = el.closest('button, .btn, [role="button"], .seg, .chip-btn, #g-story-goal, #g-story-teach, #g-story-slip, #g-toasts, .g-bubble');
    if (/[\u3040-\u30ff\u3400-\u9fff]/.test(t) && typeof Intl.Segmenter === 'function' && (/^ja/.test(document.documentElement.lang) || label)) {
      const v = n.nodeValue, q = document.createRange(), tops = [];
      for (let i = 0; i < v.length; i++) { q.setStart(n, i); q.setEnd(n, i + 1); const c = q.getClientRects()[0]; tops.push(c ? c.top : null); }
      const starts = new Set(); let last = null;
      for (let i = 0; i < v.length; i++) { if (tops[i] == null || /\s/.test(v[i])) continue; if (last != null && tops[i] > last + 4) starts.add(i); last = tops[i]; }
      if (starts.size) {
        const wide = el.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(el).fontSize) || 14;
        for (const w of new Intl.Segmenter(document.documentElement.lang || 'ja', { granularity: 'word' }).segment(v)) {
          if (!w.isWordLike || w.segment.length < 2 || w.segment.length * fs > wide) continue;
          for (let i = w.index + 1; i < w.index + w.segment.length; i++) if (starts.has(i)) { bad.push(`a word broken across lines: ${name} "${w.segment.slice(0, i - w.index)} / ${w.segment.slice(i - w.index)}"`); break; }
        }
      }
    }
  }
  return [...new Set(bad)];
};
// an English sentence left on a Chinese or Japanese page: a text node with two plain lower-case words side by side
const english = rootSel => {
  const bad = [], root = (rootSel && document.querySelector(rootSel)) || document.body, W = innerWidth;
  const seen = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const t = n.nodeValue.trim(), el = n.parentElement; if (!t || !el || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'KBD'].includes(el.tagName) || el.closest('#gm-lang, kbd') || !seen(el)) continue; if (/\b[a-z]{3,}\s+[a-z]{3,}\b/i.test(t.replace(/[A-Z]{2,}[A-Za-z0-9 ]*/g, '')) && /\b[a-z]{3,}\s+[a-z]{2,}\b/.test(t)) { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width > 1 && b.right > 0 && b.left < W) bad.push(`English left: "${t.slice(0, 50)}"`); } }
  return [...new Set(bad)];
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const fails = [];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  for (const lang of langs.split(',')) for (const size of sizes.split(',')) {
    const [w, h] = size.split('x').map(Number), touch = Math.min(w, h) < 500, tag = `${lang}-${touch ? 'phone' : 'desk'}`;
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await p.addInitScript(face.hook);
    const fail = m => { fails.push(`${tag}: ${m}`); console.log(`FAIL ${tag}: ${m}`); fs.appendFileSync(`${out}/fails.txt`, `${tag}: ${m}\n`); };
    p.on('pageerror', e => fail('pageerror ' + String(e).slice(0, 200)));
    const snap = async k => { await p.screenshot({ path: `${out}/${tag}-${k}.png` }).catch(() => {}); };
    const check = async (k, root) => { const bad = (await p.evaluate(audit, root)).concat(await p.evaluate(english, root)); for (const x of bad) fail(`${k}: ${x}`); await snap(k); };
    const tap = sel => (touch ? p.tap(sel, { timeout: 20000 }).catch(() => p.evaluate(s => document.querySelector(s).click(), sel)) : p.evaluate(s => document.querySelector(s).click(), sel));
    const vis = q => p.evaluate(q => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); return !!e && !e.hidden && r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; }, q);
    await p.goto(`http://localhost:${PORT}/?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    // (the loader's plate, the first thing a player reads: it was English for every player, the episode's name, the
    // survey order, the roll's count and its quote, issue 337)
    if (await p.waitForSelector('#g-loader .roll-title span', { state: 'attached', timeout: 120000 }).then(() => true, () => false)) {
      await p.waitForTimeout(1200);
      const plate = await p.evaluate(() => [...document.querySelectorAll('#g-loader .roll-title span, #g-loader .roll-bar, #g-load-native')].map(e => e.textContent).join(' | '));
      const en = (plate.replace(/Shibuya|SHIBUYA|Blue Hour|BLUE HOUR|LIVE HOUSE/g, '').match(/[A-Za-z]{3,}(?:\s+[A-Za-z]{2,})*/g) || []);
      if (en.length) fail(`the loader's plate says in English: ${en.slice(0, 6).join(', ')} ("${plate.slice(0, 160)}")`);
      await snap('loader');
    } else fail('no loader plate');
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
    await p.waitForTimeout(2500);
    const got = await p.evaluate(() => [OEI18n.lang, document.documentElement.lang]);
    if (got[0] !== lang) fail(`the page holds ${got[0]}`);
    if (touch && await vis('#gt-press-go')) { await check('title-press'); await tap('#gt-press-go'); await p.waitForTimeout(1200); }
    await check('title');
    if (await vis('#gt-opts-go')) { await tap('#gt-opts-go'); await p.waitForTimeout(1200); await check('options'); await tap('#gt-opts-back'); await p.waitForTimeout(800); }
    // the story: Begin (a phone's title by its screens), then the office's call
    for (let k = 0; k < 16; k++) {
      const at = await p.evaluate(() => { const t = document.getElementById('g-title'), g = window.__game, ph = g && g.story && g.story.state.phase; return ph && ph !== 'idle' && ph !== 'dressed' ? 'in' : t && !t.hidden ? t.dataset.screen || 'menu' : 'held'; });
      console.log(`${tag}: title at ${at}`);
      if (at === 'in') break;
      if (at === 'who') { await tap('#gt-who [data-c="W"]'); await p.waitForTimeout(400); await check('who'); await tap('#gt-who-go'); }
      else if (at === 'story' || (!touch && await vis('#gt-play'))) await tap(await vis('#gt-play') ? '#gt-play' : '#gt-continue');
      else if (await vis('#gt-story-go')) await tap('#gt-story-go');
      else await tap('#gt-play'); // ('held': the title put away, the story not yet begun: Begin again)
      await p.waitForTimeout(touch ? 1500 : 3000);
    }
    // the job sheet and the first talk: wait for the dialogue box to open on the call
    let talked = false;
    let sheet = false;
    // (on the world's clock, four minutes of it, not 240 polls of the wall: a runner three times slower had not reached the
    // call by then, and zh-desk and ja-desk failed on nothing, December 2026; the wall's half hour only for a world stopped)
    const worldS = () => p.evaluate(() => (window.__game.t ? window.__game.t() : 0)).catch(() => 0);
    const t0 = await worldS(), w0 = Date.now();
    for (let k = 0; !talked && (await worldS()) - t0 < 240 && Date.now() - w0 < 1800000; k++) {
      if (!sheet && await p.evaluate(() => { const st = window.__game.story.state; return st.beat === 'order'; }).catch(() => false)) { sheet = true; await p.waitForTimeout(9000); await check('jobsheet'); } talked = (await p.evaluate(() => !document.getElementById('gd').hidden && document.getElementById('gd-text').textContent.length > 4)); if (!talked) { if (k % 30 === 29) console.log(`${tag}: waiting ` + await p.evaluate(() => { const s = window.__game.story.state; return JSON.stringify({ fi: s.fi, phase: s.phase, beat: s.beat, gd: !document.getElementById('gd').hidden, t: document.getElementById('gd-text').textContent.length }); })); await p.waitForTimeout(1000); } }
    console.log(`${tag}: talk ${talked}`);
    if (!talked) fail(`no first talk in ${((await worldS()) - t0).toFixed(0)} s of the world's time (${Math.round((Date.now() - w0) / 1000)} s of the wall)`); else {
      await p.waitForTimeout(6000); await check('talk');
      const f = await p.evaluate(() => window.__talkFace && window.__talkFace()); if (f && f.over && f.over.some(o => o.share > 0.25)) fail('the talk covers the speaker: ' + JSON.stringify(f.over.slice(0, 2)));
    }
    // the goal line: the story's own, once the call is done and the job is the player's
    const g0 = await worldS(), gw0 = Date.now(); // (the goal line on the world's clock too: two minutes of it)
    for (let k = 0; (await worldS()) - g0 < 120 && Date.now() - gw0 < 900000; k++) { const t = await p.evaluate(() => { const e = document.getElementById('g-story-goal'), r = e && e.getBoundingClientRect(); return e && r.width > 4 && getComputedStyle(e).opacity > 0.5 ? e.textContent.trim() : ''; }).catch(() => ''); if (t) { await p.waitForTimeout(1500); await check('goal'); break; } await p.waitForTimeout(1000); }
    await p.evaluate(() => document.getElementById('g-menu').hidden = false).catch(() => {}); await p.waitForTimeout(600); await check('pause', '#g-menu .g-panel');
    const miss = await p.evaluate(() => [...OEI18n.missing]); if (miss.length) fail(`${miss.length} words shown in English: ${miss.slice(0, 8).join(', ')}`);
    // the walk: from the title's second way in (Walk Shibuya), through who you play and the opening flight, to the office's call
    await p.goto(`http://localhost:${PORT}/?lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
    await p.evaluate(() => { try { localStorage.removeItem('bh-walk-intro'); } catch (e) { /* storage blocked */ } });
    let wtalk = false;
    for (let k = 0; k < 300 && !wtalk; k++) {
      const at = await p.evaluate(() => { const t = document.getElementById('g-title'); return t && !t.hidden ? t.dataset.screen || 'menu' : 'in'; }).catch(() => 'in');
      if (at === 'press') await tap('#gt-press-go');
      else if (at === 'who') { await tap('#gt-who [data-c="W"]'); await p.waitForTimeout(400); await tap('#gt-who-go'); }
      else if (at !== 'in') { if (await vis('#gt-walk-set')) await tap('#gt-walk-set'); else if (await vis('#gt-walk-go')) await tap('#gt-walk-go'); else if (await vis('#gt-story-go')) await tap('#gt-story-go'); else if (!touch) await tap('#gt-walk-go'); }
      wtalk = await p.evaluate(() => !document.getElementById('gd').hidden && document.getElementById('gd-text').textContent.length > 4).catch(() => false);
      if (!wtalk && at === 'in') await p.keyboard.press('Space').catch(() => {}); // (the opening flight: any key skips it)
      if (!wtalk) await p.waitForTimeout(1500);
    }
    console.log(`${tag}: walk talk ${wtalk}`);
    if (!wtalk) { await snap('walk-none'); console.log(`${tag}: walk state ` + await p.evaluate(() => { const g = window.__game, t = document.getElementById('g-title'); return JSON.stringify({ walk: !!g.walk, title: t && !t.hidden, screen: t && t.dataset.screen, intro: localStorage.getItem('bh-walk-intro'), actions: (g.currentAction && g.currentAction() || {}).text }); })); fail('the walk has no first talk in 450 s'); }
    if (wtalk) { await p.waitForTimeout(5000); await check('walk-talk'); }
    const miss2 = await p.evaluate(() => [...OEI18n.missing]); if (miss2.length) fail(`walk: ${miss2.length} words shown in English: ${miss2.slice(0, 8).join(', ')}`);
    await p.close();
  }
  await b.close();
  console.log(fails.length ? `FAIL i18n play: ${fails.length} problems` : 'i18n play: title, options, talk, goal and pause in zh and ja, on both screens: no missing word, nothing past its frame');
  process.exit(fails.length ? 1 : 0);
})();
