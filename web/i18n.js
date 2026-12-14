// i18n.js: the words of the page in the player's language (docs/I18N.md).
// English is the source and the fallback: web/i18n/en.json holds every key with its English, zh.json and ja.json the same
// keys in Simplified Chinese and Japanese. A key a language does not have shows its English, never the key.
// The story's and the walk's own text is not here: it stays in city.json, and each language carries it as an overlay on the
// map's data (cities/shibuya/i18n/<lang>.json, packed to web/data/shibuya/i18n/; `OEI18n.overlay` applies it by path).
//
//   OEI18n.t('menu.frame', { n: 2, of: 7 })   the words, with {n} filled in; a value may be { one, other } for a count
//   data-i18n="key"                           an element's text; data-i18n-attr="aria-label:key,title:key2" its attributes
//   data-i18n-html="key"                      the same where the words carry markup the page wrote (never a player's text)
//   OEI18n.lang / OEI18n.set('ja')            the language in use, and a player's choice (kept in this browser)
//   OEI18n.on(fn)                             fn(lang) after every switch: whatever drew words draws them again
//
// The pick: ?lang= (for a harness or a link), else the player's own choice, else the first of navigator.languages that is
// Chinese (zh-*), Japanese (ja-*) or English (en-*), else English.
'use strict';
(function () {
  const LANGS = ['en', 'zh', 'ja'];
  const KEY = 'bh-lang';
  // each language's name in its own script (never translated: a player who cannot read the page can find theirs)
  const NAMES = { en: 'English', zh: '简体中文', ja: '日本語' };
  const HTML_LANG = { en: 'en', zh: 'zh-Hans', ja: 'ja' };
  // the typewriter's pace, in characters a second, for a line of the story's talk (hud.js): a Chinese or Japanese character
  // carries what a word of English does, so the same pace in characters would be read at three times the speed
  const TYPE_CPS = { en: 55, zh: 17, ja: 18 };

  const dict = { en: {}, zh: {}, ja: {} };
  const loaded = {};
  const listeners = [];
  const missing = new Set();
  let lang = 'en', choice = null;

  // navigator.languages in order, the first that is one of the three; none, English
  function pick(list) {
    for (const raw of list || []) {
      const l = String(raw || '').toLowerCase().replace(/_/g, '-');
      if (l === 'zh' || l.startsWith('zh-')) return 'zh';
      if (l === 'ja' || l.startsWith('ja-')) return 'ja';
      if (l === 'en' || l.startsWith('en-')) return 'en';
    }
    return 'en';
  }
  function systemLanguages() {
    try { const a = navigator.languages; if (a && a.length) return Array.from(a); } catch (e) { /* none */ }
    try { return navigator.language ? [navigator.language] : []; } catch (e) { return []; }
  }
  function stored() { try { const v = localStorage.getItem(KEY); return LANGS.includes(v) ? v : null; } catch (e) { return null; } }
  function asked() { try { const v = new URLSearchParams(location.search).get('lang'); return LANGS.includes(v) ? v : null; } catch (e) { return null; } }
  function initial() { return asked() || stored() || pick(systemLanguages()); }

  function plural(v, n) {
    if (v == null || typeof v !== 'object') return v;
    let c = 'other';
    try { c = new Intl.PluralRules(lang === 'zh' ? 'zh' : lang).select(n); } catch (e) { /* other */ }
    return v[c] != null ? v[c] : v.other;
  }
  function fill(s, vars) {
    if (typeof s !== 'string') return s;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m)) : s;
  }
  function raw(key, l) { const v = dict[l][key]; return v == null || v === '' ? undefined : v; }
  function has(key) { return raw(key, 'en') !== undefined; }
  function t(key, vars) {
    let v = raw(key, lang);
    if (v === undefined && lang !== 'en' && has(key)) missing.add(key); // (for the smoke play: a word shown in English in another language)
    if (v === undefined) v = raw(key, 'en');
    if (v === undefined) return key; // (a key the English file lacks: caught by tools/i18n_check.py, never shown)
    if (typeof v === 'object') v = plural(v, vars && vars.n != null ? +vars.n : 1) ;
    return fill(v, vars);
  }
  // a name that carries both forms ("Hayase Sumiko 早瀬澄子", "Mr Tanaka 田中さん", "Aoi 葵"): English shows the Latin form,
  // Chinese and Japanese the native one, so that a line already in that script is never doubled
  function name(s) {
    s = String(s == null ? '' : s);
    const m = /^([\x00-\x7F]*?)\s*([^\x00-\x7F].*)$/.exec(s);
    if (!m || !m[1].trim()) return s;
    return lang === 'en' ? m[1].trim() : m[2].trim();
  }

  const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff]/g;
  // a text with Chinese or Japanese characters in it (no spaces to break at); and its weight in letters of English, for the time a
  // line takes to read: a character carries what about two and a half letters do
  const isCJK = t => /[\u3040-\u30ff\u3400-\u9fff]/.test(t || '');
  const weight = t => { t = String(t || ''); const n = (t.match(CJK_RE) || []).length; return t.length + n * 1.6; };

  function apply(root) {
    root = root || document;
    const q = (sel, fn) => root.querySelectorAll(sel).forEach(fn);
    if (root.matches && root.matches('[data-i18n]')) root.textContent = t(root.getAttribute('data-i18n'));
    q('[data-i18n]', el => { el.textContent = t(el.getAttribute('data-i18n')); });
    q('[data-i18n-html]', el => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    q('[data-i18n-attr]', el => {
      for (const pair of el.getAttribute('data-i18n-attr').split(',')) {
        const i = pair.indexOf(':');
        if (i > 0) el.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      }
    });
  }

  const base = (document.currentScript && document.currentScript.src) || (location.origin + location.pathname);
  function load(l) {
    if (loaded[l]) return loaded[l];
    loaded[l] = Promise.resolve().then(() => fetch(new URL('i18n/' + l + '.json', base))).then(r => { if (!r.ok) throw new Error(l + ' ' + r.status); return r.json(); })
      .then(j => { Object.assign(dict[l], j); return l; })
      .catch(() => { /* a locale that cannot be had: its keys show English */ return l; });
    return loaded[l];
  }

  // ---- the story's, the walk's and the NPCs' words: an overlay of "path": "words" on the map's game data (pipeline/i18n_text.py)
  // The data's own objects are changed in place, so whoever holds one (the story's frames, the walk's people) reads the new
  // words at once; English is kept as it was first found and is what a path with no overlay goes back to.
  const over = { root: null, city: '', maps: {}, orig: new Map(), asked: {} };
  function at(root, path) {
    const seg = path.split('.');
    let o = root;
    for (let i = 0; i < seg.length - 1 && o != null; i++) o = Array.isArray(o) && !/^\d+$/.test(seg[i]) ? o.find(x => x && x.id === seg[i]) : o[seg[i]];
    return o == null ? null : { o, k: seg[seg.length - 1] };
  }
  function loadOverlay(l) {
    if (l === 'en' || !over.city) return Promise.resolve({});
    if (over.asked[l]) return over.asked[l];
    over.asked[l] = Promise.resolve().then(() => fetch(new URL(`data/${over.city}/i18n/${l}.json`, base))).then(r => (r.ok ? r.json() : {})).catch(() => ({}))
      .then(j => { over.maps[l] = j; return j; });
    return over.asked[l];
  }
  function applyOverlay() {
    if (!over.root) return 0;
    const m = over.maps[lang] || {};
    for (const p of Object.keys(m)) if (!over.orig.has(p)) { const h = at(over.root, p); if (h && typeof h.o[h.k] === 'string') over.orig.set(p, h.o[h.k]); }
    let n = 0;
    for (const [p, en] of over.orig) {
      const h = at(over.root, p);
      if (!h) continue;
      const v = lang !== 'en' && m[p] != null && m[p] !== '' ? m[p] : en;
      if (h.o[h.k] !== v) { h.o[h.k] = v; n++; }
    }
    return n;
  }

  function document_(l) {
    document.documentElement.lang = HTML_LANG[l];
    document.documentElement.dataset.lang = l;
  }
  const O = {
    LANGS, NAMES, TYPE_CPS, isCJK, weight, pick, systemLanguages, t, has, name, apply, plural, fill,
    get lang() { return lang; },
    get choice() { return choice; },
    // the pace of the typewriter in the player's language (letters of English a second, characters of Chinese or Japanese)
    get typeCps() { return TYPE_CPS[lang]; },
    // the dictionaries as loaded, for the checks
    dict, missing,
    on(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    // a player's choice: kept, and every word on the page drawn again at once, with no page load
    async set(l, keep) {
      if (!LANGS.includes(l)) return lang;
      if (keep !== false) { choice = l; try { localStorage.setItem(KEY, l); } catch (e) { /* storage blocked: this visit only */ } }
      await Promise.all([load('en'), load(l), loadOverlay(l)]);
      lang = l; document_(l); apply(document); applyOverlay();
      for (const fn of listeners.slice()) { try { fn(l); } catch (e) { console.error(e); } }
      return l;
    },
    ready: null,
    // the map's data G, once it is loaded: the words of the player's language laid over it, and again at every switch
    async overlay(root, city) { over.root = root; over.city = city; await loadOverlay(lang); return applyOverlay(); },
    overlayDict: over.maps,
    // one string of the map's overlay in the player's language, before the map's data is loaded (the loader's episode
    // name, index.html); the overlay is fetched once, and the map's own overlay() then finds it loaded. null in English
    async overlayText(city, path) {
      if (lang === 'en') return null;
      if (!over.city) over.city = city;
      if (over.city !== city) return null;
      const m = await loadOverlay(lang);
      return m && m[path] != null && m[path] !== '' ? m[path] : null;
    },
  };
  choice = asked() ? null : stored();
  lang = initial();
  document_(lang);
  O.ready = Promise.all([load('en'), load(lang)]).then(() => { if (typeof document !== 'undefined') apply(document); return lang; });
  // the page's static words, once its markup is there
  if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => O.ready.then(() => apply(document)));
  window.OEI18n = O;
  if (typeof module !== 'undefined' && module.exports) module.exports = O;
})();
