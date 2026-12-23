// The car radio (web/game/radio.js; docs/SOUND.md "The radio"), played on the walk as a driver would, on a desktop's
// page (the context's: a buffer through the radio's bus) or a phone's (a media element's). Fails if:
//   - the list of stations or any song's file is missing, or a song's file is not the length the list says;
//   - at the wheel of your car the radio is not on, or its card does not come up;
//   - the dial (Z, on a phone the Radio button) does not go round every station and Off in order, each station playing
//     with its card (its frequency, its name, the song on now), Off silent;
//   - a station turned to does not play where its clock has got to (a station is live), or a song at its end is not
//     followed by the next with its name on the card;
//   - with a mouse, the chase camera does not hear it a little less and duller than the cabin; out of the car beside it,
//     it is not heard through the glass (less, and with a mouse dull); thirty-odd metres off it is not let go;
//   - on foot the dial does not put the earphones in with a station playing, or a talk does not take them out;
//   - a car of the traffic has no station of its own: over many cars, a taxi's driver had KISSA or AVENUE on most often,
//     and some had nothing; every station is some car's;
//   - the radio playing holds more than RADIO_MB (40 on a phone, 90 on a desktop) over the browser with it off;
//   - the page threw.
// Stills of the card at each station (radio-<station>.png) go to the out directory.
//   xvfb-run -a node tools/radio_check.js [out_dir] [WxH]        (1440x900 a desktop, 390x844 a phone; HOUR=night|blue|live)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { skip, eye } = require('./draw_skip');
const [,, OUT = '/tmp/radio-check', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600;
const HOUR = process.env.HOUR || 'night'; // (the walk's hour: night, blue, live)
const WEB = path.join(__dirname, '..', 'web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.wasm': 'application/wasm', '.ktx2': 'image/ktx2', '.woff2': 'font/woff2' };
function serve(root) { // a static server that answers byte ranges (206), on a free port
  const http = require('http');
  const srv = http.createServer((q, res) => {
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; }
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { res.writeHead(404); res.end(); return; }
    let st; try { st = fs.statSync(f); } catch (e) { res.writeHead(404); res.end(); return; }
    const type = TYPES[path.extname(f)] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || '');
    if (m) {
      const a = m[1] ? +m[1] : st.size - +m[2], z = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${z}/${st.size}`, 'Content-Length': z - a + 1 });
      fs.createReadStream(f, { start: a, end: z }).pipe(res);
    } else { res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size }); fs.createReadStream(f).pipe(res); }
  });
  return new Promise(ok => srv.listen(0, () => ok(srv.address().port)));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  // the files, before a browser: the list and each song's length as its file has it (ffprobe)
  const list = JSON.parse(fs.readFileSync(path.join(WEB, 'assets', 'radio', 'stations.json'), 'utf8')).stations;
  try {
    const { execFileSync } = require('child_process');
    for (const st of list) for (const s of st.songs) {
      const f = path.join(WEB, 'assets', 'radio', s.file);
      if (!fs.existsSync(f)) { fail(`${st.id}: ${s.file} is missing`); continue; }
      const d = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString();
      if (Math.abs(d - s.seconds) > 0.25) fail(`${s.file} is ${d.toFixed(2)} s, the list says ${s.seconds}`);
    }
    ok(`${list.length} stations, ${list.reduce((a, s) => a + s.songs.length, 0)} songs, each file the length the list says`);
  } catch (e) { console.log(`(no ffprobe: the files' lengths not checked: ${String(e).slice(0, 80)})`); }

  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const port = await serve(WEB);
  // What the radio holds, by itself: a bare page with the sound and the radio alone (the game's own page moves by hundreds
  // of megabytes as the street streams in round a car, and would drown it), the browser's processes measured with the
  // radio off and then with a station playing for ten seconds: on a phone a media element streaming, with a mouse one song
  // decoded on the context
  {
    const pss = () => { let t = 0; if (!fs.existsSync('/proc/self/smaps_rollup')) return 0; for (const d of fs.readdirSync('/proc')) { if (!/^\d+$/.test(d)) continue; try { if (!/chrom/i.test(fs.readFileSync(`/proc/${d}/cmdline`, 'utf8').split('\0')[0])) continue; t += +(/^Pss:\s+(\d+)/m.exec(fs.readFileSync(`/proc/${d}/smaps_rollup`, 'utf8')) || [])[1] * 1024 || 0; } catch (e) { /* gone */ } } return t; };
    const q = await ctx.newPage(), MB = v => (v / 1048576).toFixed(0), RADIO_MB = +(process.env.RADIO_MB || (phone ? 40 : 90));
    await q.goto(`http://localhost:${port}/version.js`);
    await q.evaluate(() => { window.OEI18n = { t: k => k, on: () => {} }; document.body.innerHTML = '<div id="stage"></div><button id="gt-radio">Radio</button>'; });
    for (const f of ['game/audio.js', 'game/radio.js']) await q.addScriptTag({ url: `/${f}` });
    if (phone) await q.touchscreen.tap(20, 20); else await q.mouse.click(20, 20);
    await q.evaluate(() => { OEAudio.start(); window.__r = OERadio.create({ A: OEAudio, stage: document.getElementById('stage'), touch: false }); window.__car = { radio: 0 }; window.__tick = setInterval(() => window.__r.tick(0.05, window.__on ? { car: window.__car, inside: true, view: 'cabin', camDist: 0 } : { car: null }), 50); });
    await q.waitForTimeout(3000); const off = pss();
    await q.evaluate(() => { window.__on = true; });
    const t0 = Date.now(); while (Date.now() - t0 < 30000 && !(await q.evaluate(() => { const s = window.__r.state; return s.playing && (s.src || s.el_playing); }))) await q.waitForTimeout(250);
    await q.waitForTimeout(10000); const on = pss(), st = await q.evaluate(() => window.__r.state);
    if (!(st.src || st.el_playing)) fail(`the radio alone on a bare page did not play (${JSON.stringify(st)})`);
    else if (off && on - off > RADIO_MB * 1048576) fail(`the radio playing holds ${MB(on - off)} MB more than off (${MB(off)} to ${MB(on)} MB), over ${RADIO_MB} MB`);
    else if (off) ok(`the radio by itself: the browser ${MB(off)} MB with it off, ${MB(on)} MB with ${st.id} playing: ${MB(on - off)} MB (${st.el ? 'a media element streaming' : 'one song decoded'}; ${RADIO_MB} allowed)`);
    await q.evaluate(() => { clearInterval(window.__tick); window.__r.tick(0.05, { car: null }); OEAudio.stop(); });
    await q.close();
  }
  const p = await ctx.newPage();
  // (one frame in six drawn: what is asked is the radio's state and its card's own box, never the street's picture)
  await skip(p, 6);
  const errors = [];
  p.on('pageerror', e => { errors.push(String(e).slice(0, 300)); console.log('pageerror', errors[errors.length - 1]); });
  await p.addInitScript(hour => {
    try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: 'clear', film: false })); } catch (e) { /* storage blocked */ }
  }, HOUR);
  // (served here with byte ranges, as GitHub Pages and Vercel serve it: a media element joins a station part way through a
  // song by a seek, and python's http.server answers no range, so there every seek went back to the song's start)
  await p.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => window.__game.myCar && window.__game.myCar() && window.__game.radio && window.__game.radio(), null, { timeout: 300000, polling: 500 });
  // (a touch, as a player's first: the page's sound is made in one, and a phone's elements are begun in one)
  if (phone) await p.touchscreen.tap(W / 2, H / 2); else await p.mouse.click(W / 2, H / 2);
  const rs = () => p.evaluate(() => window.__game.radio().state);
  // (the game's own frames, as a player's, while waited: a twentieth of a second each, the page's real time between)
  const until = async (want, ms = 30000) => { const t0 = Date.now(); let q = null; for (let n = 0; n < ms / 50 && Date.now() - t0 < Math.max(900000, 3 * ms); n++) { await p.evaluate(() => window.__game.frame(0.05)); q = await rs(); if (want(q)) return { ok: true, q }; await p.waitForTimeout(150); } return { ok: false, q }; };
  const dial = async () => { if (phone) { if (!(await require('./press').press(p, '#gt-radio', { touch: true }).catch(() => null))) return fail('at the wheel on a phone there is no Radio button, on top where it is pressed'); } else await p.keyboard.press('KeyZ'); };
  const sounding = q => q.playing && (q.src || q.el_playing) && q.level > 0.5;

  // at the wheel of your own car, by the kerb
  await p.evaluate(() => { const g = window.__game; g.bringCar(); for (let t = 0; t < 12 && g.carComing && g.carComing(); t += 0.5) g.advance(0.5); g.advance(0.3); g.enterCar(); });
  let r = await until(q => sounding(q) && q.cardOn, 90000); // (the first song decoded while the street streams in: on a software renderer, many seconds)
  if (!r.ok) fail(`at the wheel the radio is not on with its card (${JSON.stringify(r.q)})`); else ok(`at the wheel: ${r.q.id} on, its card up (${r.q.el ? 'a media element' : 'the context'})`);
  // round the dial: from wherever it is to the first station, then each in turn, then Off; a still of the card at each
  for (let i = 0; i < 6 && r.q && r.q.id !== list[0].id; i++) { await dial(); r = await until(q => q.cardOn, 3000); }
  // the card up: no film, photograph, overlay or title over it, and faded in; put up again once what hid it has gone
  const cardUp = async want => {
    const t0 = Date.now(), hid = new Set(); let was = false, q = null;
    while (Date.now() - t0 < 40000) {
      q = await p.evaluate(() => { const st = document.getElementById('game-stage'), e = document.getElementById('g-radio'), h = [];
        for (const c of ['photo', 'cine']) if (st.classList.contains(c)) h.push(c);
        for (const o of document.querySelectorAll('.g-overlay:not([hidden])')) h.push(o.id || 'overlay');
        const t = document.getElementById('g-title'); if (t && !t.hidden) h.push('title');
        return { op: +getComputedStyle(e).opacity, on: e.classList.contains('on'), h }; });
      for (const h of q.h) hid.add(h);
      if (q.h.length) was = true;
      else if (was || !q.on) { was = false; await p.evaluate(() => window.__game.radio().card(true)); }
      else if (q.op >= 0.9) return { ok: true, hid: [...hid], ms: Date.now() - t0 };
      await p.waitForTimeout(200);
    }
    return { ok: false, why: `after ${Math.round((Date.now() - t0) / 1000)} s: opacity ${q && q.op}, on ${q && q.on}, over it ${q && q.h.length ? q.h.join(', ') : 'nothing now'}${hid.size ? `; over it during the wait: ${[...hid].join(', ')}` : ''}` };
  };
  const seen = [];
  for (let i = 0; i <= list.length; i++) {
    const want = i < list.length ? list[i].id : null;
    r = await until(q => q.id === want && q.cardOn && (want ? sounding(q) : !q.playing), 30000);
    if (!r.ok) { fail(`the dial at ${want || 'Off'}: ${JSON.stringify(r.q)}`); }
    else {
      // (shown again for its still: on a software renderer its seconds can have run out by now; and looked at once it is up,
      // not after a fixed 700 ms of the wall's clock, which on a slow page caught the first card still fading in, at 0)
      // (the dial's word and this one, said as it comes up: taken down and put up again at every word, the card stayed at 0
      // past the 5 s wait at avenue, every play; counterexample audio.radio_blink)
      await p.evaluate(() => window.__game.radio().card(true));
      // (and waited for until it is up with nothing over it, by a rule of the page: the card is hidden, opacity 0 !important,
      // under a film, a photograph, an overlay or the title (story.css). The wait was 5 s of the wall's clock and swallowed:
      // something over the card through those 5 s, gone the moment before the card was read, left it at the start of its
      // fade, opacity 0 though nothing hid it then, at avenue, 844x390, run 49341909232. Now: up to 40 s, the card put up
      // again once what hid it has gone (its seconds may have run out under it), and what hid it said)
      // (RADIO_HIDE=ms: an overlay held over the stage that long from here, as a film's or a card's, the counterexample's switch)
      if (+process.env.RADIO_HIDE && want === list[0].id) await p.evaluate(ms => { const o = document.createElement('div'); o.className = 'g-overlay'; o.id = 'radio-hide'; document.getElementById('game-stage').append(o); setTimeout(() => o.remove(), ms); }, +process.env.RADIO_HIDE);
      const up = await cardUp(want);
      if (!up.ok) fail(`the card at ${want || 'Off'} never came up (${up.why})`);
      const card = await p.evaluate(() => { const e = document.getElementById('g-radio'), b = e.getBoundingClientRect(); return { why: [document.getElementById('game-stage').className, ...[...document.querySelectorAll('.g-overlay:not([hidden])')].map(o => o.id), e.className].join(' | '), fq: e.querySelector('.g-radio-fq b').textContent, name: e.querySelector('.g-radio-name span').textContent, song: e.querySelector('.g-radio-np span').textContent, op: +getComputedStyle(e).opacity, box: [b.left, b.top, b.right, b.bottom].map(Math.round) }; });
      if (card.op < 0.9 || card.box[2] > W || card.box[3] > H || card.box[0] < 0) fail(`the card at ${want || 'Off'} is not wholly on the screen (${JSON.stringify(card)})`);
      if (want && (!card.fq || !card.song)) fail(`the card at ${want} has no frequency or no song (${JSON.stringify(card)})`);
      seen.push(`${card.fq} ${card.name}${card.song ? ` "${card.song}"` : ''}`);
      await eye(p, path.join(OUT, `radio-${want || 'off'}.png`));
    }
    if (i < list.length) await dial();
  }
  ok(`round the dial: ${seen.join(' · ')}`);
  // a station is live: joined where its clock has got to, not at its song's start
  await dial(); r = await until(q => sounding(q) && q.join, 45000);
  const J = r.q && r.q.join;
  if (!r.ok || !J || J.song !== J.liveSong || Math.abs(J.at - J.live) > 1.5) fail(`a station joined is not where its clock was (${JSON.stringify(r.q)})`);
  else ok(`${r.q.id} joined live: at ${J.at} s into its song ${J.song + 1}, its clock then at ${J.live} s`);
  // a song taken to its end: the next, with its name on the card
  // (the song is the one toEnd() took to its end, read by it in the same moment: read from the join's state, on a slow
  // phone page joined near a song's end, it was a song already over, and toEnd() then found the next one's element with
  // its length not yet known and did nothing, so that next one, just begun, was called the same again: train-5 run
  // 49332407587. A cut that could not be made yet (null) is tried again until one is)
  let s0 = null;
  // (taken to its end again if it has not got there: an element's seek can wait on the file's bytes)
  // (and waited for until a song has begun after it, pos under 5 s, whichever: the same one again fails at once, where
  // waiting for a song other than s0 ran out the check's fifteen minutes on a radio that played its song over)
  for (let k = 0; k < 4; k++) {
    let cut = null;
    for (let w = 0; w < 40 && cut == null; w++) { cut = await p.evaluate(() => window.__game.radio().toEnd()); if (cut == null) await p.waitForTimeout(500); }
    if (cut == null) { r = { ok: false, q: Object.assign({ toEnd: 'never cut' }, r.q) }; break; }
    if (s0 == null) s0 = cut;
    r = await until(q => q.cardOn && sounding(q) && q.pos != null && q.pos < 5, 10000); if (r.ok) break;
  }
  if (!r.ok) fail(`a song at its end is not followed by another with its card (${JSON.stringify(r.q)})`);
  else if (r.q.song === s0) fail(`a song at its end is followed by itself, not the next (song ${s0 + 1} again)`);
  else ok(`a song at its end: the next (${s0 + 1} to ${r.q.song + 1}) with its name on the card`);
  // the level by the camera: the cabin, the chase camera (with a mouse a little less and duller)
  await p.evaluate(() => { const g = window.__game; g.cam.mode = 'cabin'; });
  const cabin = (await until(q => q.level > 0.97, 20000)).q;
  await p.evaluate(() => { const g = window.__game; g.cam.mode = 'chase'; g.cam.dist = 7.5; });
  const chase = (await until(q => q.level < 0.95, 20000)).q;
  if (!(cabin.level > 0.97 && chase.level < cabin.level && (chase.el || chase.cut < cabin.cut))) fail(`the cabin and the chase camera hear it alike (cabin ${JSON.stringify(cabin)}, chase ${JSON.stringify(chase)})`);
  else ok(`in the cabin ${cabin.level} up to ${cabin.cut} Hz; from the chase camera ${chase.level} up to ${chase.cut} Hz`);
  // out of the car: through the glass beside it, and let go some thirty metres off
  await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; s.v = 0; s.speed = 0; g.exitCar(); g.advance(0.3); });
  const beside = (await until(q => q.level < 0.55, 20000)).q;
  const iphone = await p.evaluate(() => !!window.OEAudio.radioEl && !window.OEAudio.canVolume);
  if (!(beside.level < 0.55 && (beside.el || beside.cut < 2000))) fail(`out of the car beside it, its radio is heard as inside (${JSON.stringify(beside)})`);
  else ok(`out of the car beside it: ${beside.level}${beside.el ? '' : ` up to ${beside.cut} Hz`}${iphone ? ' (an iPhone: stopped)' : ''}`);
  await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; g.player.x = s.x + 40; g.player.y = s.y; g.advance(0.2); });
  const gone = (await until(q => !q.playing, 20000)).q;
  if (gone.playing) fail(`forty metres from the car its radio is still played (${JSON.stringify(gone)})`); else ok('forty metres off: let go');
  // on foot, the earphones: Z (on a phone the Radio button) puts them in at your station, heard close and dry, the street
  // stepped back; someone talking to you takes them out
  await dial();
  const ears = await until(q => q.ears && sounding(q) && q.cardOn, 60000);
  if (!ears.ok) fail(`on foot, ${phone ? 'Radio' : 'Z'} does not put the earphones in with a station playing (${JSON.stringify(ears.q)}; ${JSON.stringify(await p.evaluate(() => { const g = window.__game, e = document.getElementById('gt-radio'), b = e && e.getBoundingClientRect(), t = b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { mode: g.player.mode, auto: !!g.player.auto, dlg: g.dlg.open, cine: g.cine.active, stage: document.getElementById('game-stage').className, top: t ? `${t.tagName}#${t.id}` : null, fares: g.fares && g.fares() ? g.fares().state.phase : null }; }))})`);
  else {
    ok(`on foot: the earphones in, ${ears.q.id} at ${ears.q.level}${ears.q.el ? '' : ` up to ${ears.q.cut} Hz`}`);
    await p.waitForTimeout(500); await eye(p, path.join(OUT, 'radio-earphones.png'));
    await p.evaluate(() => window.__game.radio().tick(0.05, { foot: true, talk: true })); // (as the game's tick says when a talk opens: dlg.open)
    const outE = await until(q => !q.ears && !q.playing, 20000);
    if (!outE.ok) fail(`a talk opened, the earphones are not taken out (${JSON.stringify(outE.q)})`); else ok('a talk opened: the earphones out, the street again');
  }
  // a car of the traffic: its driver's station
  const pick = await p.evaluate(() => {
    const rd = window.__game.radio(), ids = ['avenue', 'kissa', 'drizzle', 'scramble'], n = { taxi: {}, car: {} };
    for (let i = 0; i < 400; i++) for (const taxi of [true, false]) { const si = rd.stationFor({ taken: true, taxi, key: `m${i % 23}|#${(i * 7919).toString(16)}|${taxi ? 1 : 0}` }), id = si < 0 ? 'off' : ids[si] || si; const k = taxi ? 'taxi' : 'car'; n[k][id] = (n[k][id] || 0) + 1; }
    return n;
  });
  const top = Object.entries(pick.taxi).sort((a, b) => b[1] - a[1])[0][0];
  if (!['kissa', 'avenue'].includes(top) || !pick.taxi.off || !pick.car.off || list.some(st => !pick.car[st.id] && !pick.taxi[st.id])) fail(`a taken car's station: ${JSON.stringify(pick)}`);
  else ok(`a taken car's station: taxis ${JSON.stringify(pick.taxi)}, other cars ${JSON.stringify(pick.car)}`);
  if (errors.length) fail(`${errors.length} page errors`);
  await b.close();
  console.log(bad ? `FAIL radio: ${bad}` : `ok   radio: every station, Off, the level by the camera and the distance, a taken car's own (${phone ? 'phone' : 'desktop'})`);
  process.exit(bad ? 1 : 0); // (and the server with it)
})().catch(e => { console.error(e); process.exit(1); });
