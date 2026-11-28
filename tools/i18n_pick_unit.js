// The language pick (web/i18n.js), without a browser: navigator.languages in order, the first that is Chinese, Japanese
// or English; none of them, English. Also the name splitter and the filling of a line. Fails with FAIL.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
function make(langs, stored, search) {
  const win = {}, ls = { v: stored };
  const ctx = { window: win, console, Promise, Intl, URL, URLSearchParams, setTimeout,
    document: { readyState: 'complete', documentElement: { dataset: {} }, querySelectorAll() { return []; } },
    location: { search: search || '', origin: 'http://x', pathname: '/', href: 'http://x/' },
    navigator: { languages: langs, language: (langs || [])[0] },
    localStorage: { getItem() { return ls.v == null ? null : ls.v; }, setItem(k, v) { ls.v = v; } },
    fetch: () => Promise.reject(new Error('offline')) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'web', 'i18n.js'), 'utf8'), ctx);
  return win.OEI18n;
}
let bad = 0;
const eq = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`FAIL ${what}: ${JSON.stringify(got)} (wanted ${JSON.stringify(want)})`); } };
const cases = [
  [['zh-CN'], 'zh'], [['zh-TW'], 'zh'], [['zh-Hant-HK'], 'zh'], [['zh'], 'zh'], [['ja-JP'], 'ja'], [['ja'], 'ja'], [['en-GB'], 'en'], [['en-US', 'ja'], 'en'],
  [['fr-FR', 'ja'], 'ja'], [['de-DE', 'fr-FR', 'zh-CN', 'en'], 'zh'], [['fr-FR'], 'en'], [['de-DE', 'es'], 'en'], [[], 'en'], [undefined, 'en'], [['ZH_cn'], 'zh'], [['JA-jp'], 'ja'],
  [['english'], 'en'], [['zhx'], 'en'],
];
for (const [l, want] of cases) { const O = make(l); eq(`pick(${JSON.stringify(l)})`, O.pick(l), want); eq(`initial ${JSON.stringify(l)}`, O.lang, want); }
eq('a stored choice beats the system', make(['en-US'], 'ja').lang, 'ja');
eq('a stale stored value is ignored', make(['zh-CN'], 'xx').lang, 'zh');
eq('?lang= beats the choice', make(['en-US'], 'ja', '?lang=zh').lang, 'zh');
const O = make(['en']);
eq('fill', O.fill('{n} of {of}', { n: 2, of: 7 }), '2 of 7');
eq('fill leaves an unknown slot', O.fill('{a} {b}', { a: 1 }), '1 {b}');
eq('an unknown key is its own key (the check catches it)', O.t('no.such'), 'no.such');
O.dict.en['x.n'] = { one: '{n} frame', other: '{n} frames' }; O.dict.en['x.s'] = 'Hi {who}'; O.dict.ja['x.s'] = 'やあ {who}';
eq('plural one', O.t('x.n', { n: 1 }), '1 frame'); eq('plural other', O.t('x.n', { n: 3 }), '3 frames');
eq('english key', O.t('x.s', { who: 'A' }), 'Hi A');
O.set('ja', false).then(() => {
  eq('ja key', O.t('x.s', { who: 'A' }), 'やあ A');
  eq('ja falls back to English', O.t('x.n', { n: 2 }), '2 frames');
  eq('name in ja', O.name('Mr Tanaka 田中さん'), '田中さん'); eq('name with a short native', O.name('Aoi 葵'), '葵');
  eq('role in ja', O.name('Shibuya guide 渋谷の案内人'), '渋谷の案内人');
  eq('a name with no native form is whole', O.name('Kagami'), 'Kagami'); eq('already native is whole', O.name('芽衣'), '芽衣');
  return O.set('en', false);
}).then(() => {
  eq('name in en', O.name('Hayase Sumiko 早瀬澄子'), 'Hayase Sumiko'); eq('role in en', O.name('Vintage clothes shop 古着屋'), 'Vintage clothes shop');
  if (bad) { console.log(`FAIL i18n pick: ${bad}`); process.exit(1); }
  console.log(`i18n pick: ${cases.length + 3} picks and the line helpers hold`);
});
