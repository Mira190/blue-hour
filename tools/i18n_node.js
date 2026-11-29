// The words layer (web/i18n.js) for a harness that runs the page's scripts in Node: English, with web/i18n/en.json already in.
//   global.OEI18n = require('./i18n_node')();
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = (lang = 'en') => {
  const win = {}, ctx = { window: win, console, Promise, Intl, URL, URLSearchParams, setTimeout,
    document: { readyState: 'complete', documentElement: { dataset: {} }, querySelectorAll() { return []; } },
    location: { search: `?lang=${lang}`, origin: 'http://x', pathname: '/', href: 'http://x/' }, navigator: { languages: [lang] },
    localStorage: { getItem() { return null; }, setItem() {} }, fetch: () => Promise.reject(new Error('offline')) };
  vm.createContext(ctx);
  const R = path.join(__dirname, '..', 'web');
  vm.runInContext(fs.readFileSync(path.join(R, 'i18n.js'), 'utf8'), ctx);
  Object.assign(win.OEI18n.dict.en, JSON.parse(fs.readFileSync(path.join(R, 'i18n', 'en.json'), 'utf8')));
  return win.OEI18n;
};
