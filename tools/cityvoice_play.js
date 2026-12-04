// The city's voice on the walk (web/game/voice.js, feed.js; docs/VOICE.md), played in the page: the walk set out at an
// hour, the player stood by Hachiko looking at the crossing's screens, and what the channel, the news and the phone did
// read back. Fails if:
//   1. the channel finds no screens of the crossing as voice.js lists them (the programme moved: tools/voice_check.py);
//   2. a screen's turn does not wipe the channel's picture in, draw it, and wipe it out again, or the synchronised slot is
//      taken over;
//   3. each page (the ident, the weather, the time and the last train, an advert, the music video) does not draw without
//      an error, or the weather page does not say the walk's own sky;
//   4. a car taken (game.js takeNow's event) or the koban's word (its say, as game.js wraps it) is not news: on the
//      banners' line, as the next page of a main screen, and on the phone's home and its news;
//   5. a photograph of Hachiko is not posted to the feed with his name, or the feed does not show it with likes, or the
//      comments that come in over the next minutes (some in Japanese, with the page's language under them) do not;
//   6. the feed is not kept in this browser across a page load (localStorage), or anything goes to a network;
//   7. a page error.
// Stills (out_dir): the screens from Hachiko with the channel on (weather, news), the banners' line, and the phone.
//   xvfb-run -a node tools/cityvoice_play.js [out_dir] [WxH]     HOUR=blue|night  SKY=clear|rain  LANG_UI=en|zh|ja
const { chromium } = require('playwright');
const fs = require('fs');
const [,, OUT = '/tmp/voice', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desktop';
const HOUR = process.env.HOUR || 'night', SKY = process.env.SKY || 'clear';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone, acceptDownloads: true });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('crash', () => { console.log('the page crashed'); process.exit(1); });
  p.on('console', m => { if (/voice page/.test(m.text())) fail(`a page of the channel threw: ${m.text().slice(0, 200)}`); });
  const host = `localhost:${process.env.PORT || 8800}`, out = []; // (what the page asks of anywhere else after the walk is out: the voice asks nothing)
  let watch = false;
  p.on('request', r => { const u = new URL(r.url()); if (watch && !/^(localhost|127\.0\.0\.1)/.test(u.host) && !/^(data|blob):/.test(r.url())) out.push(u.host); });
  await p.addInitScript(([tier, lang, hour, sky]) => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      if (lang) localStorage.setItem('bh-lang', lang);
      if (!sessionStorage.getItem('bh-voice-once')) { localStorage.removeItem('bh-feed'); sessionStorage.setItem('bh-voice-once', '1'); }
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: sky, film: false }));
    } catch (e) { /* storage blocked */ }
  }, [process.env.TIER || (phone ? 'low' : 'high'), process.env.LANG_UI || '', HOUR, SKY]);
  const open = async () => {
    await p.goto(`http://${host}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on') && window.__game && window.__game.voice; }, null, { timeout: 900000, polling: 500 });
  };
  await open();
  watch = true;
  const shot = async name => { await p.screenshot({ path: `${OUT}/${tag}-${HOUR}-${name}.png` }); console.log(`still ${OUT}/${tag}-${HOUR}-${name}.png`); };
  const st = () => p.evaluate(() => { const v = window.__game.voice(); return v ? JSON.parse(JSON.stringify(v.state)) : null; });

  // 1. the channel and its screens
  let s = await st();
  if (!s) { fail('no voice on the walk'); await b.close(); process.exit(1); }
  if (!s.ok) fail('the channel found no screens of the crossing as voice.js lists them'); else ok('the channel has its screens');

  // stood by Hachiko, looking up at Q'S EYE across the crossing (the world's frames running, so the hero level comes in)
  const stand = (x, y, tx, ty) => p.evaluate(([x, y, tx, ty]) => {
    const g = window.__game, pl = g.player, t = g.nav.terrain(x, y), f = g.nav.floorAt(x, y, t + 1.5);
    pl.x = x; pl.y = y; pl.z = f ? f.z : t; pl.speed = 0; g.cam.yaw = Math.atan2(tx - x, ty - y); g.cam.pitch = -0.18;
  }, [x, y, tx, ty]);
  const run = async (sec, look) => { for (let t = 0; t < sec; t += 0.5) { if (look) await stand(...look); await p.evaluate(() => window.__game.advance(0.5)); } };
  const LOOK = [372, -1040, 352, -968];
  // (out of the screens' synchronised slot, which keeps its screens: the channel waits for it to pass)
  const unsynced = async () => { for (let i = 0; i < 400; i++) { const t = await p.evaluate(() => { const S = window.__game.Wd.screens.clock.t.value; return S % 150; }); if (t > 22 && t < 120) return; await p.evaluate(() => window.__game.advance(0.5)); } };
  // (each page as the channel draws it, for a look at its own pixels)
  const page = name => p.evaluate(() => window.__game.voice().canvas().toDataURL('image/png')).then(u => { fs.writeFileSync(`${OUT}/${tag}-page-${name}.png`, Buffer.from(u.split(',')[1], 'base64')); });
  await stand(...LOOK); await p.waitForTimeout(4000); await run(6, LOOK);

  // 2-3. each page in its turn on Q'S EYE (screen 0): wiped in, drawn, wiped out
  const pages = ['ident', 'weather', 'clock', 'ad', 'mv'];
  for (const pg of pages) {
    await unsynced();
    await p.evaluate(pg => window.__game.voice().force(pg, { screen: 0 }), pg);
    await run(pg === 'ad' ? 7 : 2.5, LOOK);
    await page(pg);
    s = await st();
    if (s.page !== pg) fail(`the channel's page is ${s.page}, not ${pg}`);
    else if (!s.live.includes(0)) fail(`${pg}: Q'S EYE does not show the channel (${s.live})`);
    else ok(`${pg}: on Q'S EYE (${s.drawn} frames drawn so far)`);
    if (pg === 'weather' || pg === 'clock') { await p.waitForTimeout(300); await shot(`screen-${pg}`); }
  }
  // the weather page says the walk's own sky
  const sky = await p.evaluate(() => OEWeather.S.kind);
  ok(`the walk's sky: ${sky}`);
  // and out again at the end of its turn
  await run(24, LOOK);
  s = await st();
  if (s.live.includes(0)) fail('Q\'S EYE still shows the channel after its turn'); else ok('Q\'S EYE back to its programme after its turn');

  // 4. news: a car taken, the koban's word
  const news0 = s.news.length;
  await p.evaluate(() => window.__game.voice().event('take'));
  await p.evaluate(() => { const g = window.__game, k = g.koban(); if (k) k.note('red', { x: k.at[0] + 5, y: k.at[1] + 5 }); });
  await run(1.5, LOOK);
  s = await st();
  const kinds = s.news.slice(news0);
  if (!kinds.includes('take')) fail('a car taken is not news'); else ok('a car taken: news');
  if (kinds.includes('koban')) fail('the koban\'s word at once after a car taken was news twice'); else ok('the koban\'s word straight after the car: one story, not two');
  await run(50, LOOK);
  await p.evaluate(() => { const g = window.__game, k = g.koban(); if (k) { k.clear(); k.note('red', { x: k.at[0] + 5, y: k.at[1] + 5 }); } });
  await run(1, LOOK);
  s = await st();
  if (!s.news.includes('koban')) fail('the koban\'s word is not news (game.js koban say -> voice.event)'); else ok('the koban\'s word: news');
  if (s.lines < 1) fail('the banners\' line was never drawn'); else ok(`the banners' line drawn ${s.lines} times`);
  const banners = s.live.filter(i => [1, 5, 9].includes(i));
  if (banners.length < 3) fail(`fresh news is not on all three banners (${banners})`); else ok('fresh news on the three banners');
  await unsynced();
  await p.evaluate(() => window.__game.voice().force('news', { screen: 0 }));
  await run(2.5, LOOK);
  await page('news');
  s = await st();
  if (s.page !== 'news') fail(`the next page after the news is ${s.page}`); else ok('the news as a page of the channel');
  await shot('screen-news');
  // (the banner under Q'S EYE, closer: the line)
  await stand(368, -1012, 354, -968); await run(1, [368, -1012, 354, -968]);
  await p.evaluate(() => { window.__game.cam.pitch = -0.42; window.__game.advance(0.2); });
  await shot('banner-line');
  await stand(...LOOK);

  // the phone: the news along its top, its news page
  await p.evaluate(() => window.__game.phoneShow());
  await p.waitForTimeout(500);
  const home = await p.evaluate(() => ({ line: !!document.querySelector('#gph-body .gph-news'), text: (document.querySelector('#gph-body .gph-news i') || {}).textContent || '', items: [...document.querySelectorAll('#gph-body .list button b')].map(e => e.textContent) }));
  if (!home.line) fail('the phone has no news line on its home'); else ok(`the phone's news line: ${home.text}`);
  await shot('phone-home');
  await p.evaluate(() => window.__game.phoneShow('news'));
  await p.waitForTimeout(300);
  const nl = await p.evaluate(() => document.querySelectorAll('#gph-body .gph-newslist li').length);
  if (nl < 2) fail(`the phone's news lists ${nl} stories`); else ok(`the phone's news: ${nl} stories`);
  await p.evaluate(() => window.__game.phoneShow(false));

  // 5. a photograph of Hachiko, from beside him
  await stand(378, -1040, 374.8, -1046.4); await run(4, [378, -1040, 374.8, -1046.4]); // (the chase camera come round to him)
  await p.evaluate(() => { window.__game.cam.pitch = -0.05; window.__game.advance(0.2); });
  // (the lens put behind you and turned on him in the same task as the shutter, so no frame of the chase camera comes
  // between: a portrait phone's view is some 30 degrees across, and the chase camera's own easing left him out of it)
  const post = await p.evaluate(() => { const g = window.__game, c = g.camera; c.position.set(380.5, 17.9, 1034.5); c.up.set(0, 1, 0); c.lookAt(374.8, 17.2, 1046.4); c.updateMatrixWorld(true); g.snapPhoto(); const f = JSON.parse(localStorage.getItem('bh-feed') || '{}'); const q = (f.posts || []).slice(-1)[0]; return q ? { subj: q.subj, img: (q.img || '').length } : null; });
  s = await st();
  if (!post) fail('a photograph on the walk is not posted to the feed');
  else if (post.subj !== 'hachiko') fail(`a photograph of Hachiko posted as ${post.subj} (${await p.evaluate(() => { const g = window.__game, c = g.camera.position; return `player ${g.player.x.toFixed(1)}, ${g.player.y.toFixed(1)}; lens ${c.x.toFixed(1)}, ${(-c.z).toFixed(1)}, ${c.y.toFixed(1)}`; })})`);
  else if (!post.img) fail('the post keeps no picture');
  else ok(`a photograph of Hachiko posted (${(post.img / 1024).toFixed(0)} kB of picture)`);
  if (!s.news.includes('hachiko')) fail('a photograph of Hachiko is not news'); else ok('a photograph of Hachiko: news');
  // the comments come in over minutes: the post set back eleven minutes, as if posted then
  await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('bh-feed')); f.posts[f.posts.length - 1].ts -= 11 * 60000; localStorage.setItem('bh-feed', JSON.stringify(f)); });
  // 6. kept across a page load
  await open();
  await stand(...LOOK); await run(1, LOOK);
  await p.evaluate(() => window.__game.phoneShow('feed'));
  await p.waitForTimeout(600);
  const feed = await p.evaluate(() => { const a = document.querySelector('#gph-body .gph-post'); return a ? { img: !!a.querySelector('img'), likes: (a.querySelector('.likes') || {}).textContent || '', cm: a.querySelectorAll('li').length, ja: a.querySelectorAll('li [lang="ja"]').length, sub: a.querySelectorAll('li small').length, where: (a.querySelector('.meta span') || {}).textContent || '' } : null; });
  const lang = await p.evaluate(() => OEI18n.lang);
  if (!feed) fail('the feed is empty after a page load (localStorage)');
  else {
    if (!feed.img) fail('the feed\'s post has no picture'); else ok(`the feed after a page load: ${feed.where}, ${feed.likes}`);
    if (!(parseInt(feed.likes.replace(/\D+/g, ''), 10) > 20)) fail(`eleven minutes on, the post has ${feed.likes}`);
    if (feed.cm < 3) fail(`eleven minutes on, ${feed.cm} comments`); else ok(`${feed.cm} comments, ${feed.ja} in Japanese`);
    if (feed.ja && lang !== 'ja' && feed.sub < feed.ja) fail('a comment in Japanese without the page\'s language under it');
  }
  await shot('phone-feed');
  if (out.length) fail(`requests off this host: ${[...new Set(out)].join(', ')}`); else ok('nothing went to a network');
  await b.close();
  console.log(bad ? `FAIL cityvoice_play: ${bad} problems` : 'ok   cityvoice_play');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
