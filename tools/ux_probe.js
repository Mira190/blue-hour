// The interface as a player meets it, measured against docs/UX.md's rules: one screen at a time, wherever a harness
// stands (the title's screens, a beat of the story, the walk). An init script for a page (hook) puts window.__ux() in it,
// which returns what is on the screen and every rule the screen breaks:
//   text-floor     words drawn smaller than the floor (UX.md T1: 12 CSS px for any words, 15 for what is read: lines,
//                  cards, the goal), measured on the glyphs as drawn (font size times the scale of every transform over it)
//   off-screen     words that run past the screen's side (a line kept whole that the screen cannot hold: UX.md T6)
//   over-player    on foot in play, an element of the HUD over 3% or more of the player's body on the screen (UX.md H1)
//   label-under    a button whose name is drawn smaller than the words under it that explain it (T2)
//   target         on a touch screen, a control smaller than 44 x 44 CSS px (UX.md I3, Apple's HIG)
//   input-word     on a touch screen, a key named in words or a key cap shown (UX.md I1: Esc, Enter, Space, Shift, Tab, a
//                  lone letter in a <kbd>)
//   verb           a button's name that uses a word UX.md V1 keeps for another meaning, or a bare Yes, No, OK or Confirm (V2)
//   dialog         a question that blocks (role alertdialog, or a dialog with two answers) on the screen: reported, and a flow
//                  check (tools/ux_flow.js) fails it where it follows a choice the player already made (C1)
// Usage:
//   const ux = require('./ux_probe'); await page.addInitScript(ux.hook); ... const r = await page.evaluate(() => window.__ux());
//   r: { touch, screen, buttons: [{ id, label, w, h }], dialogs: [text], faults: [{ rule, what, detail }] }
//   ux.report(r, where) -> lines; ux.faults(r) -> faults not waived (UX_WAIVE in the page's window, or the list below)
'use strict';
const hook = () => {
  const TEXT_MIN = 12, READ_MIN = 15, TARGET = 44;
  // (what is read, not glanced at: the dialogue's line, the story's cards and their prose, the goal, the title's lines)
  const READ = '#gd-text, .sc-card p, .st-card p, #gq-step, .gt-line, #gt-eps .line, #gt-blurb, .gt-who-file .line, .g-toast'; // (tools/type_floor.py READ holds the same in the style sheets)
  // (the meanings V1 gives a word: a button that uses the word for anything else breaks it)
  const VERBS = [
    { re: /^continue\b/i, ok: '#gt-cont-go, #gt-play, #gt-walk-go, #gt-walk-cont, [data-ux="continue"]', meaning: 'back to your save' },
    { re: /^resume\b/i, ok: '#gm-resume, #gw-continue, [data-ux="resume"]', meaning: 'back to play, from a pause' },
  ];
  const BARE = /^(yes|no|ok|okay|confirm|cancel|are you sure\??)$/i;
  const KEYS = /\b(esc|escape|enter|return|space(bar)?|shift|tab|ctrl|alt)\b/i;
  const seen = el => {
    if (!el || !el.isConnected) return false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (e.hidden) return false;
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };
  // (the scale an element's glyphs are drawn at: its transforms and every ancestor's, as the screen has them)
  const scaleOf = el => {
    let k = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const t = getComputedStyle(e).transform;
      if (t && t !== 'none') { const m = new DOMMatrix(t); k *= Math.hypot(m.a, m.b); }
    }
    return k;
  };
  const name = e => (e.id ? `#${e.id}` : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? `.${e.className.trim().split(/\s+/)[0]}` : ''));
  const ownText = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const labelOf = b => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
  // (a button's name: its first line, the <span> or <b> that names it, else its own text)
  const headOf = b => b.querySelector(':scope > span, :scope > b') || b;
  window.__ux = () => {
    const touch = matchMedia('(pointer: coarse)').matches;
    const waive = new Set(window.UX_WAIVE || []);
    const faults = [], buttons = [], dialogs = [];
    const add = (rule, el, detail) => { const what = typeof el === 'string' ? el : name(el); if (!waive.has(`${rule} ${what}`)) faults.push({ rule, what, detail }); };
    const screen = (document.getElementById('g-title') && !document.getElementById('g-title').hidden && document.getElementById('g-title').dataset.screen) || 'play';
    // words: every element with text of its own, as drawn
    for (const e of document.body.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|CANVAS|SVG|PATH|TEMPLATE|OPTION)$/i.test(e.tagName) || e.closest('svg')) continue; // (words drawn in a picture, a stamp or the job sheet's map, are the picture's)
      const t = ownText(e);
      if (!t || t.length < 2 || !/[A-Za-z0-9぀-鿿]/.test(t)) continue;
      if (!seen(e)) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize) * scaleOf(e);
      const min = e.closest(READ) ? READ_MIN : TEXT_MIN;
      if (fs >= 1 && fs + 0.05 < min) add('text-floor', e, `${fs.toFixed(1)} px < ${min}: "${t.slice(0, 40)}"`);
      // (words that run off the screen's side: a line kept whole that the screen cannot hold)
      { const r = e.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) { add('off-screen', e, `${Math.round(r.left)} to ${Math.round(r.right)} px of ${innerWidth}: "${t.slice(0, 40)}"`); } }
      if (touch && (e.tagName === 'KBD' || (KEYS.test(t) && !e.closest('[data-ux-keys]')))) add('input-word', e, `"${t.slice(0, 40)}"`);
    }
    // controls
    for (const b of document.body.querySelectorAll('button, [role="button"], a[href], input[type="checkbox"], input[type="range"], label.chk')) {
      if (!seen(b) || b.disabled) continue;
      const r = b.getBoundingClientRect(), label = labelOf(b);
      buttons.push({ id: b.id || name(b), label: label.slice(0, 60), w: Math.round(r.width), h: Math.round(r.height) });
      // (the area a finger hits, not the box drawn: a press 21 px from the middle, up, down, left and right, lands on the
      // control itself, so that a hit area widened past the drawing (a ::after) counts, and a neighbour lying over it does not)
      if (touch && (r.width < TARGET - 0.5 || r.height < TARGET - 0.5) && !b.closest('[data-ux-small]')) {
        const own0 = b.matches('input') && b.closest('label') ? b.closest('label') : b, r0 = own0.getBoundingClientRect();
        // (a control cut by the screen's edge in a panel that scrolls is measured when it is scrolled to, not here: its
        // presses off the screen are not misses; a still on a phone on its side found the pause's Sound so, issue 270)
        let clip = { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
        for (let e = own0.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) { const q = e.getBoundingClientRect(); clip = { top: Math.max(clip.top, q.top), bottom: Math.min(clip.bottom, q.bottom), left: Math.max(clip.left, q.left), right: Math.min(clip.right, q.right) }; } }
        const cut = r0.top < clip.top - 0.5 || r0.bottom > clip.bottom + 0.5 || r0.left < clip.left - 0.5 || r0.right > clip.right + 0.5;
        const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2, d = TARGET / 2 - 1;
        const c0 = document.elementFromPoint(cx, cy);
        const hits = [[cx - d, cy], [cx + d, cy], [cx, cy - d], [cx, cy + d]].every(([x, y]) => { const t = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, x)), Math.min(innerHeight - 1, Math.max(0, y))); const own = b.matches('input') && b.closest('label') ? b.closest('label') : b; return !!t && (t === own || own.contains(t)); }); // (a box inside its label: the label takes the press)
        if (!cut && !hits && c0 && (c0 === own0 || own0.contains(c0))) add('target', b, `${Math.round(r.width)} x ${Math.round(r.height)} px: "${label.slice(0, 30)}"`);
      }
      const head = headOf(b), headText = (head === b ? ownText(b) : head.textContent).trim();
      for (const v of VERBS) if (v.re.test(headText) && !b.matches(v.ok)) add('verb', b, `"${headText}": the word means ${v.meaning} (UX.md V1)`);
      if (BARE.test(headText)) add('verb', b, `"${headText}": a button names what it does (UX.md V2)`);
      // (the name of what a button does is not drawn smaller than the line under it that explains it)
      if (head !== b) {
        const sub = b.querySelector(':scope > small');
        if (sub && seen(sub) && sub.textContent.trim()) {
          const a = parseFloat(getComputedStyle(head).fontSize) * scaleOf(head), s = parseFloat(getComputedStyle(sub).fontSize) * scaleOf(sub);
          if (a + 0.05 < s) add('label-under', b, `the name "${headText.slice(0, 24)}" at ${a.toFixed(1)} px under its line at ${s.toFixed(1)} px`);
        }
      }
    }
    // the player's body (UX.md H1): on foot in play, the box the player's model fills on the screen, projected through the
    // camera as it stands; any element of the HUD that shows something and covers more than 3% of that box (a line of words across the legs) breaks
    // the rule (a talk's frame is tools/talk_face.js's, but a call said hands-free is a subtitle over play and counts; a mark set on the world over someone else is the world's)
    const g = window.__game, T = window.THREE;
    const pl = g && g.player, titled = document.getElementById('g-title') && !document.getElementById('g-title').hidden;
    if (pl && T && g.camera && pl.rig && pl.rig.root && pl.mode === 'foot' && !titled && !(g.talkCam && g.talkCam.on)) {
      const cv = document.querySelector('#game-stage canvas');
      const box = new T.Box3().setFromObject(pl.rig.root);
      if (cv && !box.isEmpty()) {
        g.camera.updateMatrixWorld();
        const R = cv.getBoundingClientRect(), xs = [], ys = []; let behind = false;
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
          const v = new T.Vector3(x, y, z).project(g.camera); if (v.z > 1) behind = true;
          xs.push(R.left + (v.x + 1) / 2 * R.width); ys.push(R.top + (1 - v.y) / 2 * R.height);
        }
        const bx = [Array.from(xs).reduce((m, v) => Math.min(m, v), Infinity), Array.from(ys).reduce((m, v) => Math.min(m, v), Infinity), Array.from(xs).reduce((m, v) => Math.max(m, v), -Infinity), Array.from(ys).reduce((m, v) => Math.max(m, v), -Infinity)], ba = (bx[2] - bx[0]) * (bx[3] - bx[1]);
        if (!behind && ba > 400 && ba < innerWidth * innerHeight * 0.6) {
          const stage = document.getElementById('game-stage') || document.body, took = new Set();
          for (const e of stage.querySelectorAll('button, kbd, img, b, span, p, small, em, strong, h1, h2, h3, div')) {
            if (e === cv || e.closest('#gd:not(.free):not(.cut), #g-story-mark, .g-tag, [data-ux-world], #g-story-print, #g-story-album, #g-story-end, #g-story-card, #g-story-mov, .g-overlay') || !seen(e)) continue; // (the story's own full-frame moments, a print, a card, a film, a menu, hold the play)
            const own = /^(BUTTON|IMG|KBD)$/i.test(e.tagName) || !!ownText(e);
            if (!own) continue;
            const top = e.closest('button') || e; if (took.has(top)) continue;
            const r = top.getBoundingClientRect(), w = Math.max(0, Math.min(r.right, bx[2]) - Math.max(r.left, bx[0])), h = Math.max(0, Math.min(r.bottom, bx[3]) - Math.max(r.top, bx[1]));
            const share = w * h / ba;
            if (share > 0.03) { took.add(top); add('over-player', top, `${Math.round(share * 100)}% of the player's box (${bx.map(Math.round).join(', ')}): "${(top.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)}"`); }
          }
        }
      }
    }
    // questions that block
    for (const d of document.body.querySelectorAll('[role="alertdialog"], [role="dialog"]')) {
      if (!seen(d)) continue;
      const answers = [...d.querySelectorAll('button')].filter(seen);
      if (d.getAttribute('role') === 'alertdialog' || d.hasAttribute('data-ux-ask')) dialogs.push(d.textContent.replace(/\s+/g, ' ').trim().slice(0, 120));
    }
    return { touch, screen, buttons, dialogs, faults };
  };
};
const report = (r, where) => (r ? r.faults.map(f => `${where}: ${f.rule} ${f.what} ${f.detail}`) : []);
// (summed by rule: how many of each, and the first few, for a harness's line)
const summary = r => { const by = {}; for (const f of (r && r.faults) || []) (by[f.rule] = by[f.rule] || []).push(f); return by; };
module.exports = { hook, report, summary };
