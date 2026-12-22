// The page with none of its game: index.html as it is now, its styles and its stage's markup, without its scripts but the ones
// that lay the interface out and read nothing of the game (edges.js, hud.js). A screen written down in a play (tools/ui_dump.js)
// is laid in it in milliseconds, where the page itself takes a minute to come to its title (docs/LESSONS.md L73).
//   const { blank } = require('./blank_stage');  const url = await blank(page, PORT);  await page.goto(url)
'use strict';
const LAYS = ['i18n.js', 'game/edges.js', 'game/hud.js'];
async function blank(p, port, scripts = LAYS) {
  const base = `http://localhost:${port}`;
  const html = (await (await fetch(`${base}/index.html`)).text()).replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<\/body>/i, `${scripts.map(s => `<script src="${s}"></script>`).join('\n')}\n</body>`);
  await p.route('**/__blank.html', r => r.fulfill({ contentType: 'text/html', body: html }));
  return `${base}/__blank.html`;
}
module.exports = { blank };
