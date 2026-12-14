// The words a harness waits for, in the language its page plays in (issue 337). A harness that matched the page's words
// against English stopped a Chinese or Japanese play in the walk's first minutes ("the office does not ring", "no stick on
// the phone's walk"), so its street, car and helicopter screens were never laid out in those languages.
//
// Every word a harness looks for is read here by the key the page reads it by: a page word by its key in
// web/i18n/<lang>.json (what OEI18n.t gives), a word of the story, the walk or a person by its path in the map's data
// (cities/shibuya/i18n/<lang>.json over cities/shibuya/city.json, what OEI18n's overlay gives), English where the
// language has none, as the page falls back. Held by static `harness_words` (tools/harness_words_check.py).
//
//   const HW = require('./harness_words'); HW.use('ja');       (or HW.use(await p.evaluate(() => OEI18n.lang)))
//   HW.t('walk.continue', { when: '…' })                        the words, slots filled
//   HW.re('dyn.story.seek.touch_her')                           a RegExp of the words, a slot matching anything
//   HW.re(['story.how.walks_touch', 'story.how.walks_key'])     any of them
//   HW.re('game.act.talk', { vars: { name: HW.name('npcs.nagi.name') } })   Talk to Nagi, 与凪交谈, 凪と話す
//   HW.name('walk.people.nagi.name')                            a name as the page shows it (OEI18n.name)
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CITY = 'shibuya';
const cache = {};
const json = f => {
  if (!(f in cache)) { try { cache[f] = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { cache[f] = null; } }
  return cache[f];
};
let lang = 'en';

// the play's language from a tag, a query or an env (zh-Hans, ja-JP, ?lang=zh); English when none is named
function use(l) {
  const s = String(l || '');
  const m = /(?:^|[?&]lang=)(zh|ja|en)/i.exec(s) || /^(zh|ja|en)/i.exec(s);
  lang = m ? m[1].toLowerCase() : 'en';
  return lang;
}
// from the harness's own switches: LANG_UI (walk_play, ui_fit) or Q=?lang= (story_play)
function fromEnv(env) {
  env = env || process.env;
  return use(env.LANG_UI || (/[?&]lang=(zh|ja|en)/i.exec(env.Q || '') || [])[1] || 'en');
}

// a path into the map's data, lists stepped by index or by an item's id (web/i18n.js at)
function at(root, p) {
  let o = root;
  for (const s of p.split('.')) {
    if (o == null) return undefined;
    o = Array.isArray(o) && !/^\d+$/.test(s) ? o.find(x => x && x.id === s) : o[s];
  }
  return o;
}
const empty = v => v == null || v === '';
function raw(key, l) {
  l = l || lang;
  const page = json(`web/i18n/${l}.json`);
  if (page && !empty(page[key])) return page[key];
  if (l !== 'en') {
    const over = json(`cities/${CITY}/i18n/${l}.json`);
    if (over && !empty(over[key])) return over[key];
    return raw(key, 'en');
  }
  const city = json(`cities/${CITY}/city.json`);
  const v = city ? at(city.game || city, key) : undefined;
  const w = v === undefined && city ? at(city, key) : v;
  if (w === undefined) throw new Error(`harness_words: no words for "${key}" (not a key of web/i18n/en.json, nor a path of the map's data)`);
  return w;
}
function plural(v, n) {
  if (v == null || typeof v !== 'object') return v;
  let c = 'other';
  try { c = new Intl.PluralRules(lang).select(n); } catch (e) { /* other */ }
  return v[c] != null ? v[c] : v.other;
}
const strip = s => String(s).replace(/<[^>]*>/g, '');
function t(key, vars) {
  let v = raw(key);
  if (typeof v === 'object') v = plural(v, vars && vars.n != null ? +vars.n : 1);
  v = strip(v);
  return vars ? v.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m)) : v;
}
// a name with both forms ("Nagi 凪"): the Latin in English, the native form in Chinese and Japanese (OEI18n.name)
function name(keyOrText) {
  let s;
  try { s = String(raw(keyOrText)); } catch (e) { if (/^[\w.-]+\.[\w-]+$/.test(keyOrText)) throw e; s = String(keyOrText); }
  const m = /^([\x00-\x7F]*?)\s*([^\x00-\x7F].*)$/.exec(s);
  if (!m || !m[1].trim()) return s;
  return lang === 'en' ? m[1].trim() : m[2].trim();
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// the words as a pattern: a {slot} matches anything, the rest as written; opts.head: only the words before the first slot
// or the first stop, for a line that goes on; opts.vars: slots filled first (a name); opts.flags ('i' by default)
function re(keys, opts) {
  opts = opts || {};
  const alts = [];
  for (const k of [].concat(keys)) {
    let v = raw(k);
    const forms = typeof v === 'object' && v ? Object.values(v) : [v];
    for (let f of forms) {
      f = strip(f).trim();
      if (opts.vars) f = f.replace(/\{(\w+)\}/g, (m, k) => (opts.vars[k] != null ? String(opts.vars[k]) : m));
      if (opts.head) f = f.split(/\{\w+\}|[.:;!?。：；！？]/)[0].trim();
      f = f.replace(/[.,;:!?。、，；：！？…]+$/, '');
      if (!f) continue;
      alts.push(f.split(/\{\w+\}/).map(esc).join('[\\s\\S]*?').replace(/\s+/g, '\\s+'));
    }
  }
  if (!alts.length) throw new Error(`harness_words: no words to match for ${JSON.stringify(keys)}`);
  return new RegExp(`(?:${alts.join('|')})`, opts.flags == null ? 'i' : opts.flags);
}
// the same pattern as its source and flags, to hand into the page (p.evaluate cannot take a RegExp)
const src = (keys, opts) => { const r = re(keys, opts); return [r.source, r.flags]; };

// the page's keys that pass a test (the same in every language: web/i18n/en.json is their source)
const keys = test => Object.keys(json('web/i18n/en.json') || {}).filter(test);

module.exports = { use, fromEnv, t, re, src, name, raw, keys, get lang() { return lang; } };
