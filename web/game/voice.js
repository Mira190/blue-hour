// The city's voice, on the walk (docs/VOICE.md). A city feels alive when it talks back: its screens comment on the
// night and on what you did in it, so what you do echoes and the place has a voice and a humour of its own. Round the
// Scramble the big screens keep their programmes (pipeline/screens.py, world.js "led_screen"), and a few times a minute
// one of them gives way to the crossing's own channel, Tsuji TV (辻テレビ: tsuji, a crossroads): its ident, adverts for
// local firms of its own invention, tonight's weather as the walk has it, the time and the last train's countdown, a
// music video for the radio, the night's news, and the last photograph you took. The banners under the screens run its
// news line. The news reacts to the walk: a car taken, the koban's whistle, a photograph of Hachiko. It is light and
// on your side: the city noticed, it is not cross.
//
// The picture is one canvas (CANVAS: the channel's 16:9 frame over a news line laid out in rows), drawn a few times a
// second while a screen shows it and uploaded as one texture. The screens' shader takes it in as it takes the next
// keyframe, with the programme's own slanted wipe, its LED grid, its hours and its dimming after dark; the light the
// screens throw (neon.js) takes its mean colour. Nothing is drawn outside the walk: inside a story episode the screens
// play their programmes alone.
//
//   create({ THREE, screens: Wd.screens, tier: 'high' | 'medium' | 'low', views: game.walk.views, clock() -> { y, m, d, min },
//            weather() -> OEWeather.S, train() -> { first, at, in } (game.js trainNext), on() -> walking, eye() -> the
//            camera's { x, y }, feed: OEFeed's feed or null, radio() -> { station, title, artist } | null })
//   tick(dt)              each frame
//   event(kind, info)     something done on the walk: 'take', 'koban', 'heli'
//   photo({ sees(x, y, z), x, y, z, thumb() -> data URL })  a photograph taken on the walk
//   news(), unread(), read()   the night's news for the phone (handset.js)
'use strict';
window.OEVoice = (function () {
  // The screens that carry the channel, by their place in the crossing's programme (cities/shibuya/city.py
  // CROSSING_SCREENS; landmarks.json "screens"), each with its aspect as a check that the list has not moved
  // (tools/voice_check.py): the channel's picture on Q'S EYE, the station-front vision and Scramble Square's vision;
  // the news line on the banners under Q'S EYE, the station-front vision and 109 Forum Vision
  const MAIN = [[0, 1.778], [4, 1.7787], [10, 1.5868]];
  const TICK = [[1, 2.4315], [5, 5.1724], [9, 5.76]];
  const SLOT = 32, LIVE = 24, WIPE = 0.7;  // s: a main screen's turn comes every SLOT * 3 s, and holds the channel LIVE s
  const BANNER = 80, BANNER_ON = 34;      // s: each banner's news line, in turn; all three at once for fresh news
  const FRESH = 150;                      // s a piece of news is fresh
  const SPEED = 0.055;
  const CROSSING = [368, -1004];          // the Scramble's middle (map metres): what is near enough to see its screens
  const COOL = { heli: 600, rain: 900, last: 1e9 }; // s before the same news again (45 for the rest)                    // the news line's scroll, canvas widths a second
  const SIZE = { high: [1024, 64], medium: [1024, 64], low: [512, 32] }; // the canvas's width and a news row's height
  const FPS = { high: 12, medium: 8, low: 5 };
  const JP = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';
  const SANS = '"Inter Tight", "Public Sans", Arial, sans-serif', WIDE = '"Zalando Sans Expanded", "Inter Tight", Arial, sans-serif';
  const MONO = '"JetBrains Mono", ui-monospace, monospace';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const pad2 = n => String(n).padStart(2, '0');
  const hm = min => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${Math.floor(m / 60)}:${pad2(m % 60)}`; };

  // ---- the world's words: what the screens say is part of the city, in Japanese and English, as its signs are; the
  // news is said again in the player's own language on the phone and on the line (web/i18n, dyn.voice.news.*)
  const SKY = { clear: ['晴れ', 'CLEAR'], overcast: ['くもり', 'CLOUDY'], fog: ['霧', 'FOG'], drizzle: ['小雨', 'DRIZZLE'], rain: ['雨', 'RAIN'],
    storm: ['雷雨', 'THUNDER'], snow: ['雪', 'SNOW'] };
  const POP = { clear: 0, overcast: 20, fog: 10, drizzle: 60, rain: 80, storm: 90, snow: 70 };
  const NEWS = {
    take: ['駅前で一台、持ち主より先に出発。', '「ちょっと借りただけ」と信じたい、渋谷の夜。', '車が一台、思いがけない運転手と夜の街へ。'],
    koban: ['交番より：青信号は、待つ価値あり。', '交差点、今夜もしっかり見守られています。', 'おまわりさんの笛、今夜も絶好調。'],
    hachiko: ['ハチ公、今夜も撮影に快く応じる。', 'ハチ公前でまた一枚。待ち合わせは続く。'],
    view: ['渋谷の夜景、また一枚増える。', '今夜の一枚、交差点のそばから。'],
    heli: ['スクランブル上空にヘリ一機。下では誰もが見上げる。'],
    rain: ['雨。交差点に傘の花が咲く。'],
    last: ['山手線、終電まであと30分。'],
    busk: ['ハチ公前に新しい歌声。立ち止まる人、続々。', 'スクランブルの角でギター一本、小さな人だかり。'],
    live: ['センター街の地下で、今夜ひとつのステージ。'],
  };
  const DOW = ['日', '月', '火', '水', '木', '金', '土'], DOW_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const MON_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  // the radio's music videos, when no radio says what it plays (the stations and songs are the channel's own invention)
  const TRACKS = [
    { station: 'SCRAMBLE 84.7', title: '夜行バス', en: 'NIGHT BUS', artist: 'MIO HOSHINO', hue: 318 },
    { station: 'KAWA FM 79.4', title: '青になったら', en: 'WHEN IT TURNS GREEN', artist: 'THE CROSSERS', hue: 168 },
    { station: 'NIGHT TRAM 88.2', title: '銀杏の雨', en: 'GINKGO RAIN', artist: 'KEI & LUMI', hue: 42 },
  ];

  function create({ THREE, screens, tier = 'high', views = [], clock, weather, train, on, eye, me = null, feed = null, radio = () => null }) {
    const entry = screens && (screens.meshes || []).find(e => e.mat && e.mat.userData && e.mat.userData.scrC && (e.m.screens || []).length > 10);
    const C = entry ? entry.mat.userData.scrC : null, S = entry ? entry.m.screens : [];
    // (a programme that is not the crossing's as this was written: the channel stays off rather than take the wrong faces)
    const fits = !!C && MAIN.concat(TICK).every(([i, a]) => S[i] && Math.abs(S[i][0] - a) < 0.01);
    const st = { ok: fits, page: '', slot: -1, drawn: 0, news: [], live: [], lines: 0, photo: false, T: 0 }; // (read by the harnesses: tools/voice_play.js)
    const [W, RH] = SIZE[tier] || SIZE.high, MH = Math.round(W * 9 / 16), ROWS = 7, H = MH + RH * ROWS;
    let cv = null, g = null, tex = null, mean = null, stripMean = null;
    const weights = new Map(); // screen -> { k: the wipe 0..1, layout 0 main | 1 line }
    for (const [i] of MAIN) weights.set(i, { k: 0, layout: 0 });
    for (const [i] of TICK) weights.set(i, { k: 0, layout: 1 });
    let T = -6, drawT = 0, meanT = 0, strip = '', stripLen = 1, rot = 0, adN = 0, mvN = 0, lastNews = null, wasRain = false, lastSaid = false;
    const news = [], lastOf = {}; let unreadN = 0;
    let shot = null; // the last photograph, for the screen: { img, at, subj }
    // your live's clip (livehouse.js, docs/STAGE.md): { img, night, shown, at, crowd } as perform.js keeps it; shown on a
    // main screen in the evenings (from half past five) until it has been shown three times
    let stageClip = null, stageImg = null;
    const STAGE_SHOWS = 3;
    function stageSet(c) { stageClip = c || null; stageImg = null; if (c && c.img) { stageImg = new Image(); stageImg.src = c.img; } }
    if (window.OEPerform) { const b = OEPerform.book(); if (b.screen && (b.screen.shown || 0) < STAGE_SHOWS) stageSet(b.screen); }

    function canvas() {
      if (cv) return true;
      if (!fits) return false;
      cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      g = cv.getContext('2d');
      g.fillStyle = '#06080f'; g.fillRect(0, 0, W, H);
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4;
      screens.clock.live.tex.value = tex;
      mean = new THREE.Color(0.02, 0.02, 0.05); stripMean = new THREE.Color(0.01, 0.015, 0.04);
      // (the light the screens throw follows the channel where it shows: neon.js colourOf)
      screens.clock.live.of = (m, id) => { if (m !== entry.m) return null; const w = weights.get(id); return w && w.k > 0 ? { k: w.k, col: w.layout ? stripMean : mean } : null; };
      return true;
    }

    // ------------------------------------------------------------ drawing helpers (the frame in 1024 x 576 units)
    function grad(x0, y0, x1, y1, stops) { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => q.addColorStop(o, c)); return q; }
    function txt(s, x, y, size, font, colour, { align = 'center', weight = 700, glow = null, max = 0, track = 0 } = {}) {
      let sz = size;
      g.font = `${weight} ${sz}px ${font}`;
      if (track) try { g.letterSpacing = `${track * sz}px`; } catch (e) { /* no letterSpacing */ }
      if (max) while (g.measureText(s).width > max && sz > 8) { sz *= 0.93; g.font = `${weight} ${sz}px ${font}`; if (track) try { g.letterSpacing = `${track * sz}px`; } catch (e) { /* */ } }
      g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = colour;
      if (glow) { g.shadowColor = glow; g.shadowBlur = sz * 0.35; }
      g.fillText(s, x, y);
      g.shadowBlur = 0; g.shadowColor = 'transparent';
      try { g.letterSpacing = '0px'; } catch (e) { /* */ }
      return sz;
    }
    function rr(x, y, w, h, r, fill) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fillStyle = fill; g.fill(); }
    // the channel's mark in a corner: 辻 in a crossing's four quarters
    function bug(x, y, s, a = 0.9) {
      g.globalAlpha = a;
      rr(x, y, s, s, s * 0.18, 'rgba(10, 14, 30, 0.75)');
      g.strokeStyle = 'rgba(255, 255, 255, 0.85)'; g.lineWidth = s * 0.05;
      g.beginPath(); g.moveTo(x + s * 0.5, y + s * 0.14); g.lineTo(x + s * 0.5, y + s * 0.86); g.moveTo(x + s * 0.14, y + s * 0.5); g.lineTo(x + s * 0.86, y + s * 0.5); g.stroke();
      txt('辻', x + s * 0.5, y + s * 0.52, s * 0.62, JP, '#ffd479', { weight: 900 });
      g.globalAlpha = 1;
    }
    function zebra(cx, cy, len, wid, ang, colour, n = 7) { // a crossing's stripes, turned
      g.save(); g.translate(cx, cy); g.rotate(ang); g.fillStyle = colour;
      for (let i = 0; i < n; i++) g.fillRect(-len / 2, (i - (n - 1) / 2) * wid * 2, len, wid);
      g.restore();
    }
    function hdr(title, en, colour) { // the channel's strap over a page
      rr(36, 30, 952, 64, 10, 'rgba(6, 10, 24, 0.62)');
      rr(36, 30, 10, 64, 4, colour);
      txt(title, 66, 63, 34, JP, '#ffffff', { align: 'left', weight: 800 });
      txt(en, 970, 63, 22, WIDE, 'rgba(225, 235, 255, 0.82)', { align: 'right', weight: 600, track: 0.12 });
    }
    function sky(kind, x, y, s, t, night) { // the weather's sign: a moon or a sun, a cloud, rain, snow
      const wet = /rain|drizzle|storm/.test(kind), cloudy = kind !== 'clear';
      if (kind === 'clear' || kind === 'fog') {
        if (night) { g.save(); g.beginPath(); g.rect(x - s, y - s, 2 * s, 2 * s); g.arc(x + s * 0.16, y - s * 0.1, s * 0.3, 0, Math.PI * 2, true); g.clip('evenodd'); g.fillStyle = '#ffe7a8'; g.beginPath(); g.arc(x, y, s * 0.36, 0, Math.PI * 2); g.fill(); g.restore(); }
        else { g.fillStyle = '#ffc94a'; g.beginPath(); g.arc(x, y, s * 0.3, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffc94a'; g.lineWidth = s * 0.06; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.2; g.beginPath(); g.moveTo(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42); g.lineTo(x + Math.cos(a) * s * 0.56, y + Math.sin(a) * s * 0.56); g.stroke(); } }
      }
      if (cloudy && kind !== 'fog') {
        g.fillStyle = wet ? '#9fb0cc' : '#dfe7f5';
        for (const [dx, dy, r] of [[-0.24, 0.06, 0.24], [0.02, -0.08, 0.32], [0.28, 0.06, 0.22]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill(); }
        g.fillRect(x - s * 0.46, y + s * 0.06, s * 0.94, s * 0.22);
      }
      if (kind === 'fog') { g.fillStyle = 'rgba(220, 228, 240, 0.8)'; for (let i = 0; i < 3; i++) g.fillRect(x - s * 0.5 + (i % 2) * s * 0.1, y + s * (0.12 + i * 0.14), s * 0.9, s * 0.06); }
      if (wet || kind === 'snow') {
        g.strokeStyle = kind === 'snow' ? '#ffffff' : '#7cc4ff'; g.fillStyle = '#ffffff'; g.lineWidth = s * 0.045; g.lineCap = 'round';
        for (let i = 0; i < 5; i++) { const px = x + (i - 2) * s * 0.18, py = y + s * 0.42 + ((t * 1.4 + i * 0.37) % 1) * s * 0.3;
          if (kind === 'snow') { g.beginPath(); g.arc(px, py, s * 0.035, 0, Math.PI * 2); g.fill(); } else { g.beginPath(); g.moveTo(px, py); g.lineTo(px - s * 0.05, py + s * 0.12); g.stroke(); } }
        g.lineCap = 'butt';
      }
      if (kind === 'storm' && (t * 0.7) % 1 < 0.08) { g.fillStyle = '#fff3a0'; g.beginPath(); g.moveTo(x, y + s * 0.2); g.lineTo(x - s * 0.1, y + s * 0.5); g.lineTo(x + s * 0.02, y + s * 0.48); g.lineTo(x - s * 0.06, y + s * 0.75); g.lineTo(x + s * 0.14, y + s * 0.38); g.lineTo(x + s * 0.02, y + s * 0.4); g.fill(); }
    }

    // ------------------------------------------------------------ the channel's pages (t: s into the page)
    const PAGES = {
      // your live, a night or so later: the clip's still, slowly closing in, under the channel's strap; the room's count
      stage(t) {
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#0b0a14'], [1, '#1f1230']]); g.fillRect(0, 0, 1024, 576);
        hdr('#地下からのステージ', 'LIVE FROM UNDER CENTER GAI', '#d9ff7a');
        const c = stageClip, im = stageImg;
        if (im && im.complete && im.naturalWidth) {
          const bw = 640, bh = 360, x = 40, y = 128, zoom = 1 + 0.06 * clamp(t / LIVE);
          g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip();
          g.drawImage(im, x + bw / 2 - bw * zoom / 2, y + bh / 2 - bh * zoom / 2, bw * zoom, bh * zoom); g.restore();
          rr(x + 14, y + 14, 92, 30, 6, '#e8384f'); txt('● LIVE', x + 60, y + 30, 18, WIDE, '#ffffff', { weight: 800, track: 0.08 });
        }
        lines('ホタルB1、今夜の新しい声。', 860, 250, 300, 34, JP, '#ffffff', 900);
        if (c && c.crowd) txt(`${c.crowd}`, 860, 360, 64, WIDE, '#d9ff7a', { weight: 800 });
        txt('人が見に来た', 860, 410, 24, JP, 'rgba(230, 240, 210, 0.9)', { weight: 700 });
        txt('@you', 860, 470, 24, MONO, 'rgba(255, 220, 240, 0.85)', { weight: 600 });
        bug(946, 506, 48);
      },
      ident(t) {
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#0d1240'], [0.55, '#1b1f6b'], [1, '#3a1660']]); g.fillRect(0, 0, 1024, 576);
        const a = 0.65 + 0.08 * Math.sin(t * 0.5);
        zebra(512, 288, 1300, 26, a, 'rgba(255, 255, 255, 0.07)', 9);
        zebra(512, 288, 1300, 26, -a, 'rgba(255, 210, 120, 0.06)', 9);
        const s = clamp(t / 1.2), pop = 1 + 0.06 * Math.sin(clamp(t / 0.8) * Math.PI);
        g.save(); g.translate(512, 250); g.scale(pop * s, pop * s);
        txt('辻', 0, 0, 230, JP, '#ffd479', { weight: 900, glow: 'rgba(255, 190, 90, 0.55)' });
        g.restore();
        txt('TSUJI TV', 512, 420, 64, WIDE, '#ffffff', { weight: 800, track: 0.18 });
        txt('交差点の、チャンネル。  THE CROSSING’S OWN CHANNEL', 512, 486, 24, JP, 'rgba(220, 228, 255, 0.85)', { weight: 600, max: 900 });
      },
      weather(t, d) {
        const wx = weather() || {}, kind = SKY[wx.kind] ? wx.kind : 'clear', night = d.min < 6 * 60 + 30 || d.min > 17 * 60 + 10;
        const top = { clear: night ? ['#0b1a45', '#22407e'] : ['#1f6fd0', '#64b6ff'], overcast: ['#2b3550', '#56627f'], fog: ['#3d4658', '#6d7688'],
          drizzle: ['#1f2f52', '#3e5a85'], rain: ['#132042', '#2e4a7a'], storm: ['#160f2e', '#3a2c5c'], snow: ['#33476e', '#7b93bd'] }[kind];
        g.fillStyle = grad(0, 0, 0, 576, [[0, top[0]], [1, top[1]]]); g.fillRect(0, 0, 1024, 576);
        hdr('辻テレビ 天気予報', 'TSUJI WEATHER · SHIBUYA', '#4fc3ff');
        const temp = Math.round(wx.temp ?? 15);
        sky(kind, 200, 270, 210, t, night);
        txt(`${temp}°`, 200, 440, 92, WIDE, '#ffffff', { weight: 800 });
        txt(`${SKY[kind][0]}  ${SKY[kind][1]}`, 600, 160, 46, JP, '#ffffff', { weight: 800, max: 700 });
        const pop = Math.max(0, Math.min(100, Math.round((POP[kind] + 10 * Math.max(0, Math.sin(d.d))) / 10) * 10)); // (in tens, as a forecast gives it)
        const dirs = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'], dir = dirs[Math.round(((wx.windFrom || 0) % 360) / 45) % 8];
        txt(`降水確率 ${pop}%   ${dir}の風 ${Math.max(1, Math.round(wx.windMean || 2))}m`, 600, 222, 26, JP, 'rgba(230, 240, 255, 0.9)', { weight: 600, max: 700 });
        // the next three hours, as the walk's weather has them
        for (let i = 0; i < 3; i++) {
          const x = 450 + i * 180, h = Math.floor(d.min / 60 + i + 1) % 24, rise = clamp(i * 0.2 + t * 0.4 - 0.3);
          g.globalAlpha = rise;
          rr(x - 78, 268, 156, 230, 14, 'rgba(6, 12, 30, 0.42)');
          txt(`${h}時`, x, 302, 28, JP, '#cfe2ff', { weight: 700 });
          sky(kind, x, 375, 86, t + i, h < 6 || h >= 17);
          txt(`${Math.round(temp - (i + 1) * (night ? 0.6 : 0.3))}°`, x, 460, 40, WIDE, '#ffffff', { weight: 700 });
          g.globalAlpha = 1;
        }
        bug(946, 506, 48);
      },
      clock(t, d) {
        const tr = train ? train() : null, close = tr && !tr.first && tr.in <= 45;
        g.fillStyle = grad(0, 0, 1024, 576, close ? [[0, '#2a1206'], [1, '#4a1d0c']] : [[0, '#07122c'], [1, '#13234d']]); g.fillRect(0, 0, 1024, 576);
        zebra(780, 300, 900, 18, 0.62, 'rgba(255, 255, 255, 0.04)', 11);
        const dt = new Date(Date.UTC(d.y, d.m - 1, d.d)), w = dt.getUTCDay();
        txt(`${d.m}月${d.d}日(${DOW[w]})   ${MON_EN[d.m - 1]} ${d.d} ${DOW_EN[w]}`, 512, 92, 30, JP, 'rgba(220, 230, 255, 0.86)', { weight: 600 });
        const m = Math.floor(d.min) % 1440, blink = (t % 1) < 0.5 ? 1 : 0.35;
        txt(String(Math.floor(m / 60)), 512 - 26, 255, 210, WIDE, '#ffffff', { align: 'right', weight: 800 });
        g.globalAlpha = blink; txt(':', 512, 245, 190, WIDE, '#ffd479', { weight: 800 }); g.globalAlpha = 1;
        txt(pad2(m % 60), 512 + 26, 255, 210, WIDE, '#ffffff', { align: 'left', weight: 800 });
        if (tr) {
          const band = close ? '#ff9a3c' : '#3fa9f5';
          rr(70, 398, 884, 132, 16, 'rgba(4, 8, 20, 0.6)');
          rr(70, 398, 16, 132, 6, band);
          const h = Math.floor(tr.in / 60), mm = Math.round(tr.in % 60);
          if (tr.first) {
            txt(`山手線 始発 ${hm(tr.at)}`, 110, 440, 40, JP, '#ffffff', { align: 'left', weight: 800 });
            txt(`FIRST YAMANOTE TRAIN ${hm(tr.at)}`, 110, 494, 24, WIDE, 'rgba(220, 230, 255, 0.8)', { align: 'left', weight: 600, track: 0.06 });
          } else {
            txt(`山手線 終電 ${hm(tr.at)}`, 110, 440, 40, JP, '#ffffff', { align: 'left', weight: 800 });
            txt(`LAST YAMANOTE TRAIN ${hm(tr.at)}`, 110, 494, 24, WIDE, 'rgba(220, 230, 255, 0.8)', { align: 'left', weight: 600, track: 0.06 });
            txt(h ? `あと ${h}時間${mm}分` : `あと ${mm}分`, 920, 440, 44, JP, close ? '#ffcf8a' : '#9fd8ff', { align: 'right', weight: 900 });
            txt(h ? `${h} H ${mm} MIN TO GO` : `${mm} MIN TO GO`, 920, 494, 24, WIDE, 'rgba(230, 236, 255, 0.85)', { align: 'right', weight: 700, track: 0.06 });
          }
        }
        bug(946, 26, 48);
      },
      ad(t, d) { ADS[d.ad % ADS.length](t, t >= LIVE / 2, d); },
      mv(t, d) {
        const r = radio ? radio() : null, tk = r && r.station ? { station: r.station, title: r.title || '', en: '', artist: r.artist || '', hue: 300 } : TRACKS[d.mv % TRACKS.length];
        const hue = tk.hue, beat = t * 2.1, pulse = Math.pow(1 - (beat % 1), 3);
        g.fillStyle = grad(0, 0, 1024, 576, [[0, `hsl(${hue}, 70%, 12%)`], [1, `hsl(${(hue + 40) % 360}, 75%, 22%)`]]); g.fillRect(0, 0, 1024, 576);
        // the light of a stage behind a dancer: beams, a ring that beats, a floor of bars
        for (let i = 0; i < 5; i++) {
          const a = -0.5 + i * 0.25 + 0.18 * Math.sin(t * 0.7 + i);
          g.fillStyle = `hsla(${(hue + i * 30) % 360}, 90%, 65%, 0.10)`;
          g.beginPath(); g.moveTo(512, -20); g.lineTo(512 + Math.sin(a - 0.07) * 900, 600); g.lineTo(512 + Math.sin(a + 0.07) * 900, 600); g.fill();
        }
        g.strokeStyle = `hsla(${(hue + 180) % 360}, 90%, 70%, ${0.35 + 0.4 * pulse})`; g.lineWidth = 8;
        g.beginPath(); g.arc(512, 250, 150 + 18 * pulse, 0, Math.PI * 2); g.stroke();
        for (let i = 0; i < 32; i++) {
          const v = 0.25 + 0.75 * Math.abs(Math.sin(t * (2.3 + (i % 5) * 0.4) + i * 1.7)) * (0.6 + 0.4 * pulse);
          g.fillStyle = `hsla(${(hue + i * 4) % 360}, 85%, ${55 + 15 * v}%, 0.85)`;
          g.fillRect(40 + i * 30, 470 - v * 80, 20, v * 80);
        }
        // the dancer, a silhouette with the beat in her shoulders
        g.save(); g.translate(512, 250 + 6 * pulse); g.rotate(0.05 * Math.sin(beat * Math.PI)); g.fillStyle = '#05030a';
        g.beginPath(); g.arc(0, -86, 30, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(-46, -50); g.lineTo(46, -50); g.lineTo(34, 70); g.lineTo(-34, 70); g.fill();
        const arm = 0.9 + 0.5 * Math.sin(beat * Math.PI);
        g.lineWidth = 18; g.lineCap = 'round'; g.strokeStyle = '#05030a';
        g.beginPath(); g.moveTo(-40, -44); g.lineTo(-40 - 60 * Math.cos(arm), -44 - 70 * Math.sin(arm)); g.stroke();
        g.beginPath(); g.moveTo(40, -44); g.lineTo(40 + 60 * Math.cos(arm * 0.8), -44 - 70 * Math.sin(arm * 0.8)); g.stroke();
        g.beginPath(); g.moveTo(-20, 70); g.lineTo(-30, 160); g.moveTo(20, 70); g.lineTo(34, 160); g.stroke();
        g.lineCap = 'butt'; g.restore();
        rr(36, 500, 952, 52, 10, 'rgba(0, 0, 0, 0.45)');
        txt(`♪ ${tk.title}${tk.en ? `  ${tk.en}` : ''} / ${tk.artist}`, 60, 527, 26, JP, '#ffffff', { align: 'left', weight: 700, max: 620 });
        txt(`NOW ON ${tk.station}`, 968, 527, 22, WIDE, `hsl(${(hue + 180) % 360}, 90%, 75%)`, { align: 'right', weight: 800, track: 0.08, max: 300 });
        bug(946, 26, 48);
      },
      news(t, d) {
        const n = d.news;
        g.fillStyle = grad(0, 0, 0, 576, [[0, '#101834'], [1, '#1c2a52']]); g.fillRect(0, 0, 1024, 576);
        zebra(512, 300, 1400, 22, 0.62, 'rgba(255, 255, 255, 0.035)', 13);
        rr(36, 30, 952, 64, 10, 'rgba(6, 10, 24, 0.7)');
        rr(54, 44, 118, 36, 6, '#e8384f');
        txt('NEWS', 113, 63, 22, WIDE, '#ffffff', { weight: 800, track: 0.1 });
        txt('辻テレビ ニュース', 192, 63, 32, JP, '#ffffff', { align: 'left', weight: 800 });
        txt(hm(n.at), 968, 63, 26, MONO, '#ffd479', { align: 'right', weight: 700 });
        icon(n.kind, 180, 300, 190, t);
        const ja = n.ja, k = clamp(t / 0.6);
        g.globalAlpha = k;
        lines(ja, 640, 240, 640, 56, JP, '#ffffff', 900);
        if (OEI18n.lang !== 'ja') lines(OEI18n.t(n.key), 640, 420, 640, 30, SANS, 'rgba(220, 230, 255, 0.88)', 600);
        g.globalAlpha = 1;
        bug(946, 506, 48);
      },
      photo(t) {
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#141026'], [1, '#2b1b3e']]); g.fillRect(0, 0, 1024, 576);
        const s = shot;
        hdr('#今夜の渋谷', 'TONIGHT’S SHIBUYA · YOUR SHOT', '#ff7ab8');
        if (s && s.img && s.img.complete && s.img.naturalWidth) {
          const iw = s.img.naturalWidth, ih = s.img.naturalHeight, bh = 370, bw = Math.min(600, bh * iw / ih), x = 60, y = 128, zoom = 1 + 0.04 * clamp(t / LIVE);
          rr(x - 10, y - 10, bw + 20, bh + 20, 6, '#f4efe6');
          g.save(); g.beginPath(); g.rect(x, y, bw, bh); g.clip();
          g.drawImage(s.img, x + bw / 2 - bw * zoom / 2, y + bh / 2 - bh * zoom / 2, bw * zoom, bh * zoom); g.restore();
          const likes = feed && s.id ? feed.likes(s.id) : 0;
          txt('♥', 710, 236, 54, SANS, '#ff5c93', { weight: 900 });
          txt(String(likes), 760, 236, 58, WIDE, '#ffffff', { align: 'left', weight: 800 });
          lines(s.subj === 'hachiko' ? 'ハチ公前より、今夜の一枚。' : '交差点のそばから、今夜の一枚。', 820, 340, 330, 30, JP, '#ffffff', 800);
          txt(`${hm(s.at)}  @you`, 820, 440, 24, MONO, 'rgba(255, 220, 240, 0.85)', { weight: 600 });
        }
        bug(946, 506, 48);
      },
    };
    // a line of words broken to a width (Japanese at any character, others at spaces)
    function lines(s, x, y, w, size, font, colour, weight) {
      g.font = `${weight} ${size}px ${font}`;
      const cjk = /[　-鿿]/.test(s), parts = cjk ? [...s] : s.split(' '), out = [];
      // (Japanese too long for a line breaks at its own pause, the 、 or ： nearest the middle, before any character)
      if (cjk && g.measureText(s).width > w) {
        const at = [...s].map((c, i) => (/[、：。」]/.test(c) && i < s.length - 1 ? i : -1)).filter(i => i > 0).sort((a, b) => Math.abs(a - s.length / 2) - Math.abs(b - s.length / 2))[0];
        if (at != null) { const a = s.slice(0, at + 1), b = s.slice(at + 1); if (g.measureText(a).width <= w && g.measureText(b).width <= w) { const lh = size * 1.32; txt(a, x, y - lh / 2, size, font, colour, { weight }); txt(b, x, y + lh / 2, size, font, colour, { weight }); return; } }
      }
      let cur = '';
      for (const p of parts) { const nx = cur ? (cjk ? cur + p : `${cur} ${p}`) : p; if (g.measureText(nx).width > w && cur) { out.push(cur); cur = p; } else cur = nx; }
      if (cur) out.push(cur);
      // (no line begins with a closing mark: it goes back to the line before)
      for (let i = 1; i < out.length; i++) while (out[i] && /^[、。」』！？）]/.test(out[i])) { out[i - 1] += out[i][0]; out[i] = out[i].slice(1); }
      const lh = size * 1.32, y0 = y - (out.length - 1) * lh / 2;
      out.forEach((l, i) => txt(l, x, y0 + i * lh, size, font, colour, { weight, max: w + 4 }));
    }
    function icon(kind, x, y, s, t) { // the news's picture: a car, the koban's eye, a camera, a helicopter
      g.save(); g.translate(x, y);
      rr(-s * 0.6, -s * 0.6, s * 1.2, s * 1.2, s * 0.2, 'rgba(255, 255, 255, 0.08)');
      g.fillStyle = '#ffd479'; g.strokeStyle = '#ffd479'; g.lineWidth = s * 0.05;
      if (kind === 'take') {
        const dx = ((t * 0.5) % 1) * s * 0.3 - s * 0.15;
        rr(-s * 0.42 + dx, -s * 0.08, s * 0.84, s * 0.26, s * 0.06, '#ffd479');
        rr(-s * 0.24 + dx, -s * 0.26, s * 0.46, s * 0.22, s * 0.08, '#ffd479');
        g.fillStyle = '#101834'; for (const wx of [-0.24, 0.24]) { g.beginPath(); g.arc(wx * s + dx, s * 0.2, s * 0.09, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(255, 212, 121, 0.5)'; for (let i = 0; i < 3; i++) g.fillRect(-s * 0.58 + dx - i * s * 0.08, -s * 0.02 + i * s * 0.07, s * 0.1, s * 0.025);
      } else if (kind === 'koban') {
        g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.24, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(0, 0, s * 0.13, 0, Math.PI * 2); g.fill();
        const blink = (t % 3) < 0.15 ? 0.2 : 1; g.globalAlpha = 1 - blink; g.fillRect(-s * 0.45, -s * 0.02, s * 0.9, s * 0.04); g.globalAlpha = 1;
      } else if (kind === 'heli') {
        g.beginPath(); g.ellipse(0, 0, s * 0.3, s * 0.16, 0, 0, Math.PI * 2); g.fill(); g.fillRect(s * 0.2, -s * 0.03, s * 0.32, s * 0.06);
        const r = s * 0.48 * Math.cos(t * 30); g.fillRect(-Math.abs(r), -s * 0.24, Math.abs(r) * 2, s * 0.03);
      } else if (kind === 'rain') {
        sky('rain', 0, -s * 0.05, s * 0.9, t, true);
      } else if (kind === 'last') {
        rr(-s * 0.4, -s * 0.3, s * 0.8, s * 0.5, s * 0.08, '#9be37a'); g.fillStyle = '#101834'; g.fillRect(-s * 0.32, -s * 0.22, s * 0.64, s * 0.18);
        for (const wx of [-0.2, 0.2]) { g.beginPath(); g.arc(wx * s, s * 0.28, s * 0.06, 0, Math.PI * 2); g.fill(); }
      } else { // a camera
        rr(-s * 0.42, -s * 0.24, s * 0.84, s * 0.52, s * 0.08, '#ffd479'); rr(-s * 0.16, -s * 0.34, s * 0.32, s * 0.12, s * 0.04, '#ffd479');
        g.fillStyle = '#101834'; g.beginPath(); g.arc(0, s * 0.03, s * 0.17, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffd479'; g.beginPath(); g.arc(0, s * 0.03, s * 0.09, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // ---- the adverts: firms of the channel's own invention, a little Tokyo wit each, two frames to a turn
    const ADS = [
      function wanko(t, b) { // a pet insurer: patience as a selling point
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#f0a14a'], [1, '#d4622a']]); g.fillRect(0, 0, 1024, 576);
        g.fillStyle = 'rgba(255, 240, 210, 0.16)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(80 + i * 90, 520 - (i % 3) * 30, 22, 0, Math.PI * 2); g.fill(); }
        // a dog sitting, patient, from the side
        g.save(); g.translate(250, 330); g.fillStyle = '#3b1d0e';
        g.beginPath(); g.ellipse(-10, 50, 74, 100, 0, 0, Math.PI * 2); g.fill();            // the body, sitting
        g.beginPath(); g.ellipse(36, -78, 54, 48, 0, 0, Math.PI * 2); g.fill();             // the head
        g.beginPath(); g.moveTo(4, -110); g.lineTo(12, -168); g.lineTo(40, -122); g.fill();  // two upright ears
        g.beginPath(); g.moveTo(42, -122); g.lineTo(66, -164); g.lineTo(78, -106); g.fill();
        g.beginPath(); g.moveTo(70, -92); g.quadraticCurveTo(128, -82, 124, -58); g.quadraticCurveTo(112, -42, 74, -46); g.fill(); // the muzzle
        g.beginPath(); g.ellipse(40, 146, 30, 14, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(-60, 146, 44, 16, 0, 0, Math.PI * 2); g.fill(); // the paws
        g.fillStyle = '#f0a14a'; g.beginPath(); g.arc(44, -86, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3b1d0e'; // an eye
        const wag = Math.sin(t * 5) * 0.25; g.save(); g.translate(-72, 0); g.rotate(wag); g.lineWidth = 22; g.lineCap = 'round'; g.strokeStyle = '#3b1d0e';
        g.beginPath(); g.arc(-26, -10, 28, 0.2, Math.PI * 1.6); g.stroke(); g.lineCap = 'butt'; g.restore(); // the curled tail
        g.restore();
        if (!b) {
          txt('待つのは、', 690, 220, 72, JP, '#ffffff', { weight: 900 });
          txt('得意です。', 690, 310, 72, JP, '#ffffff', { weight: 900 });
          txt('WE’RE GOOD AT WAITING.', 690, 400, 30, WIDE, '#fff1dc', { weight: 700, track: 0.06, max: 560 });
        } else {
          txt('ワンコ共済', 690, 230, 80, JP, '#ffffff', { weight: 900 });
          txt('WANKO MUTUAL', 690, 320, 40, WIDE, '#fff1dc', { weight: 800, track: 0.14 });
          rr(530, 372, 320, 64, 32, '#3b1d0e');
          txt('月々480円から', 690, 405, 30, JP, '#ffd479', { weight: 800 });
        }
      },
      function amayadori(t, b) { // an umbrella share: says one thing in the rain and another in the dry
        const wx = weather() || {}, wet = (wx.rain || 0) > 0.1;
        g.fillStyle = grad(0, 0, 0, 576, wet ? [[0, '#0c3b5e'], [1, '#1a6f8f']] : [[0, '#2f9bd6'], [1, '#79d0f0']]); g.fillRect(0, 0, 1024, 576);
        for (let i = 0; i < 9; i++) { // umbrellas from above, as on the crossing in the rain
          const x = 80 + i * 112 + 10 * Math.sin(t + i), y = 470 + (i % 2) * 40, r = 48, hue = [200, 340, 48, 160, 14][i % 5];
          g.fillStyle = `hsl(${hue}, 70%, ${wet ? 52 : 60}%)`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(255, 255, 255, 0.35)'; g.lineWidth = 3; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
        }
        if (!b) {
          txt(wet ? '降ってきた？' : '晴れてる今のうちに。', 512, 150, 70, JP, '#ffffff', { weight: 900, max: 900 });
          txt(wet ? '傘、あります。' : 'アプリだけでも。', 512, 245, 70, JP, '#ffffff', { weight: 900, max: 900 });
          txt(wet ? 'RAINING? WE’VE GOT UMBRELLAS.' : 'SUNNY NOW. FOR LATER, DOWNLOAD US.', 512, 330, 28, WIDE, '#e4f6ff', { weight: 700, track: 0.05, max: 880 });
        } else {
          txt('雨やどり', 512, 160, 92, JP, '#ffffff', { weight: 900 });
          txt('AMAYADORI · UMBRELLA SHARE', 512, 250, 32, WIDE, '#e4f6ff', { weight: 800, track: 0.1, max: 880 });
          rr(312, 296, 400, 60, 30, '#ffffff');
          txt('30分 70円 · 駅前ほか12か所', 512, 327, 26, JP, '#0c3b5e', { weight: 800, max: 380 });
        }
      },
      function nemuri(t, b, d) { // a coffee shop that knows the last train
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#1b0f0a'], [1, '#3b2418']]); g.fillRect(0, 0, 1024, 576);
        g.save(); g.translate(260, 330); // a cup, and its steam
        rr(-110, -70, 220, 170, 28, '#efe2cf'); g.strokeStyle = '#efe2cf'; g.lineWidth = 22; g.beginPath(); g.arc(120, 10, 42, -1.2, 1.2); g.stroke();
        g.fillStyle = '#5a3420'; g.beginPath(); g.ellipse(0, -70, 104, 18, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255, 240, 225, 0.4)'; g.lineWidth = 8; g.lineCap = 'round';
        for (let i = 0; i < 3; i++) { g.beginPath(); const x0 = -50 + i * 50, ph = t * 1.4 + i; g.moveTo(x0, -100); g.bezierCurveTo(x0 + 26 * Math.sin(ph), -150, x0 - 26 * Math.sin(ph), -190, x0 + 12 * Math.sin(ph), -240); g.stroke(); }
        g.lineCap = 'butt'; g.restore();
        if (!b) {
          txt('終電の前に、', 690, 220, 64, JP, '#ffe9cf', { weight: 900 });
          txt('もう一杯。', 690, 305, 64, JP, '#ffe9cf', { weight: 900 });
          txt('ONE MORE CUP BEFORE THE LAST TRAIN.', 690, 392, 24, WIDE, '#d9b48c', { weight: 700, track: 0.05, max: 560 });
        } else {
          txt('ねむり珈琲', 690, 230, 76, JP, '#ffe9cf', { weight: 900 });
          txt('NEMURI COFFEE', 690, 316, 36, WIDE, '#d9b48c', { weight: 800, track: 0.16 });
          txt('道玄坂 · 24時まで  DOGENZAKA · OPEN TILL MIDNIGHT', 690, 392, 22, JP, '#f3dcc0', { weight: 600, max: 560 });
        }
      },
      function omusubi(t, b) { // a rice-ball shop that knows what you will order
        g.fillStyle = grad(0, 0, 1024, 576, [[0, '#f6f1e4'], [1, '#e5d9bd']]); g.fillRect(0, 0, 1024, 576);
        g.save(); g.translate(260, 310); g.rotate(0.06 * Math.sin(t * 1.3)); // a rice ball and its nori
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -150); g.quadraticCurveTo(30, -150, 150, 90); g.quadraticCurveTo(160, 130, 120, 130); g.lineTo(-120, 130); g.quadraticCurveTo(-160, 130, -150, 90); g.quadraticCurveTo(-30, -150, 0, -150); g.fill();
        g.strokeStyle = 'rgba(160, 150, 130, 0.4)'; g.lineWidth = 3; g.stroke();
        g.fillStyle = '#1d2a1f'; g.fillRect(-62, 40, 124, 92);
        g.restore();
        if (!b) {
          txt('ツナマヨ。また？', 690, 220, 62, JP, '#2b2a25', { weight: 900, max: 600 });
          txt('はい、また。', 690, 305, 62, JP, '#c8372d', { weight: 900 });
          txt('TUNA MAYO. AGAIN? YES, AGAIN.', 690, 392, 26, WIDE, '#5d564a', { weight: 700, track: 0.05, max: 560 });
        } else {
          txt('結屋', 690, 220, 110, JP, '#2b2a25', { weight: 900 });
          txt('OMUSUBI-YA', 690, 318, 38, WIDE, '#c8372d', { weight: 800, track: 0.16 });
          txt('にぎりたて、センター街で。  FRESH ON CENTER GAI', 690, 392, 22, JP, '#5d564a', { weight: 600, max: 560 });
        }
      },
      function kumonoyu(t, b) { // a bath house for the tired crosser
        g.fillStyle = grad(0, 0, 0, 576, [[0, '#123a3a'], [1, '#1f6763']]); g.fillRect(0, 0, 1024, 576);
        g.strokeStyle = 'rgba(230, 255, 250, 0.22)'; g.lineWidth = 10; g.lineCap = 'round';
        for (let i = 0; i < 6; i++) { const x0 = 120 + i * 160, ph = t * 0.9 + i * 0.8; g.beginPath(); g.moveTo(x0, 560); g.bezierCurveTo(x0 + 40 * Math.sin(ph), 440, x0 - 40 * Math.sin(ph), 330, x0 + 20 * Math.sin(ph), 220); g.stroke(); }
        g.lineCap = 'butt';
        if (!b) {
          txt('信号、何回待った？', 512, 200, 66, JP, '#ffffff', { weight: 900, max: 900 });
          txt('おつかれさま。', 512, 290, 66, JP, '#bff5ea', { weight: 900 });
          txt('HOW MANY LIGHTS DID YOU WAIT FOR? SOAK IT OFF.', 512, 376, 24, WIDE, '#e0fff8', { weight: 700, track: 0.04, max: 900 });
        } else {
          txt('雲の湯', 512, 210, 110, JP, '#ffffff', { weight: 900 });
          txt('KUMO NO YU · BATH HOUSE', 512, 306, 34, WIDE, '#bff5ea', { weight: 800, track: 0.14, max: 880 });
          rr(332, 346, 360, 58, 29, 'rgba(255, 255, 255, 0.9)');
          txt('深夜1時まで · 520円', 512, 375, 26, JP, '#123a3a', { weight: 800 });
        }
      },
    ];

    // ------------------------------------------------------------ the news line: the night's news, the time, the weather, the train
    function stripItems(d) {
      const wx = weather() || {}, kind = SKY[wx.kind] ? wx.kind : 'clear', tr = train ? train() : null, out = [];
      out.push({ badge: '辻テレビ', c: '#ffd479' });
      const fresh = news.slice(-3).reverse();
      for (const n of fresh) {
        out.push({ badge: 'NEWS', c: '#e8384f' }, { text: n.ja });
        if (OEI18n.lang !== 'ja') out.push({ text: OEI18n.t(n.key), soft: true });
      }
      out.push({ badge: hm(d.min), c: '#3fa9f5' }, { text: `渋谷 ${Math.round(wx.temp ?? 15)}° ${SKY[kind][0]}  SHIBUYA ${Math.round(wx.temp ?? 15)}°C ${SKY[kind][1]}` });
      if (tr && !tr.first) out.push({ badge: '終電', c: '#ff9a3c' }, { text: `山手線 ${hm(tr.at)}  LAST YAMANOTE ${hm(tr.at)}` });
      if (!fresh.length) out.push({ badge: '♪', c: '#ff7ab8' }, { text: `${TRACKS[mvN % TRACKS.length].title}  ${TRACKS[mvN % TRACKS.length].en} / ${TRACKS[mvN % TRACKS.length].artist}` });
      return out;
    }
    // drawn once along a line of ROWS canvas widths (each row the next width of it), looping at its own length
    function drawStrip(d) {
      const items = stripItems(d), key = JSON.stringify(items) + OEI18n.lang;
      if (key === strip) return;
      strip = key;
      const u = RH / 64, fs = 34 * u, gap = 28 * u;
      g.save();
      g.fillStyle = '#060a1c'; g.fillRect(0, MH, W, RH * ROWS);
      // lay the items out along one line first, then draw each into every row it touches
      const laid = []; let x = gap;
      for (const it of items) {
        if (it.badge) { g.font = `800 ${fs * 0.8}px ${/[　-鿿]/.test(it.badge) ? JP : WIDE}`; const w = g.measureText(it.badge).width + fs * 0.9; laid.push({ it, x, w }); x += w + gap * 0.7; }
        else { g.font = `${it.soft ? 600 : 800} ${fs}px ${/[　-鿿]/.test(it.text) ? JP : SANS}`; const w = g.measureText(it.text).width; laid.push({ it, x, w }); x += w + gap * 1.6; }
        if (x > W * ROWS - W * 0.2) break;
      }
      stripLen = Math.min(ROWS, Math.max(1, x / W));
      for (const { it, x: x0, w } of laid) for (let r = Math.floor(x0 / W); r <= Math.floor((x0 + w) / W) && r < ROWS; r++) {
        const y = MH + r * RH, ox = x0 - r * W;
        g.save(); g.beginPath(); g.rect(0, y, W, RH); g.clip();
        if (it.badge) { rr(ox, y + RH * 0.16, w, RH * 0.68, RH * 0.12, it.c); txt(it.badge, ox + w / 2, y + RH * 0.52, fs * 0.8, /[　-鿿]/.test(it.badge) ? JP : WIDE, '#0a0d1c', { weight: 800 }); }
        else txt(it.text, ox, y + RH * 0.52, fs, /[　-鿿]/.test(it.text) ? JP : SANS, it.soft ? 'rgba(205, 218, 245, 0.9)' : '#ffffff', { align: 'left', weight: it.soft ? 600 : 800 });
        g.restore();
      }
      // (what lies past the line's own length in its last row is never shown: the shader loops at stripLen)
      g.restore();
      const geo = screens.clock.live.geo.value;
      if (geo) geo.set(MH / H, RH / H, RH / W, stripLen);
      st.lines++;
      meanOf(MH, RH * Math.min(ROWS, Math.ceil(stripLen)), stripMean);
      tex.needsUpdate = true;
    }
    const tiny = document.createElement('canvas'); tiny.width = tiny.height = 1;
    const tg = tiny.getContext('2d', { willReadFrequently: true });
    function meanOf(y, h, out) { // a region's mean colour, linear (as neon.js reads a programme's keyframes)
      try { tg.drawImage(cv, 0, y, W, h, 0, 0, 1, 1); const p = tg.getImageData(0, 0, 1, 1).data; out.setRGB(...[0, 1, 2].map(i => Math.pow(p[i] / 255, 2.2))); } catch (e) { /* tainted or lost */ }
    }

    // ------------------------------------------------------------ the programme
    const ROT = ['ident', 'clock', 'ad', 'weather', 'mv', 'ad', 'clock', 'ad', 'mv', 'weather'];
    let slotPage = null, forced = null;
    function pick(min) {
      if (forced) { const f = forced; forced = null; if (f.page === 'news' && news.length) f.news = news[news.length - 1]; return f; }
      const now = st.T, fresh = news.filter(n => now - n.t < FRESH && !n.onMain);
      if (fresh.length) { const n = fresh[fresh.length - 1]; n.onMain = true; return { page: 'news', news: n }; }
      if (shot && !shot.onMain) { shot.onMain = true; return { page: 'photo' }; }
      if (stageClip && stageImg && min >= 17 * 60 + 30 && (stageClip.shown || 0) < STAGE_SHOWS && rot % 3 === 0) { // (your live's clip, in the evening, every third turn)
        stageClip.shown = (stageClip.shown || 0) + 1; rot++; if (window.OEPerform) OEPerform.save();
        return { page: 'stage' };
      }
      let p = ROT[rot++ % ROT.length];
      if (p === 'ident' && min > 23 * 60) p = 'clock'; // (the last hour before the screens go dark: the time and the last train)
      const wx = weather() || {};
      if (p === 'ad') return { page: 'ad', ad: (wx.rain || 0) > 0.1 && adN % 3 === 0 ? (adN++, 1) : adN++ };
      if (p === 'mv') return { page: 'mv', mv: mvN++ };
      return { page: p };
    }
    function tick(dt) {
      const live = !!(fits && on());
      if (!live && ![...weights.values()].some(w => w.k > 0)) return;
      if (!canvas()) return;
      st.T += dt; T += dt;
      const d = clock(), slot = Math.floor(T / SLOT), inSlot = T - slot * SLOT;
      // world news: the rain coming on, the last train's half hour
      if (live) {
        const wx = weather() || {}, rain = (wx.rain || 0) > 0.25;
        if (rain && !wasRain && T > 20) event('rain');
        wasRain = rain;
        const tr = train ? train() : null;
        if (tr && !tr.first && tr.in <= 30 && tr.in > 25 && !lastSaid) { lastSaid = true; event('last'); }
        const p = me ? me() : null; // (your helicopter over the crossing: the street looks up)
        if (p && p.mode === 'heli' && p.up > 35 && Math.hypot(p.x - CROSSING[0], p.y - CROSSING[1]) < 170) event('heli');
      }
      if (slot !== st.slot && T >= 0) { st.slot = slot; slotPage = live ? pick(d.min) : null; drawT = 0; }
      st.page = slotPage ? slotPage.page : '';
      // each screen's wipe: a main screen in its turn, a banner in its turn or for fresh news
      const freshNews = news.some(n => st.T - n.t < FRESH);
      MAIN.forEach(([i], j) => {
        const w = weights.get(i), mine = live && T >= 0 && slot % MAIN.length === j && inSlot < LIVE && slotPage;
        const k = mine ? clamp(inSlot / WIPE) * clamp((LIVE - inSlot) / WIPE) : 0;
        w.k = mine ? k : Math.max(0, w.k - dt / WIPE);
      });
      TICK.forEach(([i], j) => {
        const w = weights.get(i), ph = ((T - j * BANNER / TICK.length) % BANNER + BANNER) % BANNER;
        const want = live && (freshNews || ph < BANNER_ON);
        w.k = clamp(w.k + (want ? 1 : -1) * dt / WIPE);
      });
      for (const [i, w] of weights) { const v = C[i]; v.z = w.k; v.w = w.layout; }
      st.live = [...weights].filter(([, w]) => w.k > 0.5).map(([i]) => i);
      const sc = screens.clock.live.scroll; sc.value = (sc.value + dt * SPEED) % Math.max(1, stripLen);
      // draw what shows, no more often than the tier's rate, and only near enough to see it
      const e = eye ? eye() : null, near = !e || Math.hypot(e.x - CROSSING[0], e.y - CROSSING[1]) < 900;
      if (!near) return;
      if (TICK.some(([i]) => weights.get(i).k > 0)) drawStrip(d);
      if (slotPage && MAIN.some(([i]) => weights.get(i).k > 0) && (drawT -= dt) <= 0) {
        drawT = 1 / (FPS[tier] || 8);
        const pt = inSlot, P = PAGES[slotPage.page];
        g.save(); g.beginPath(); g.rect(0, 0, W, MH); g.clip(); g.scale(W / 1024, MH / 576);
        try { P(pt, Object.assign({}, d, slotPage)); } catch (er) { console.warn('voice page:', er); }
        g.restore();
        tex.needsUpdate = true; st.drawn++;
        if ((meanT -= 1) <= 0) { meanT = 4; meanOf(0, MH, mean); }
      }
    }

    // ------------------------------------------------------------ what happens on the walk
    function event(kind, info = {}) {
      if (!on() || !NEWS[kind]) return null;
      const now = st.T;
      // (the koban's whistle at a car taken is the same story as the car: one piece of news, not two)
      if (kind === 'koban' && lastNews && lastNews.kind === 'take' && now - lastNews.t < 20) return null;
      if (lastOf[kind] != null && now - lastOf[kind] < (COOL[kind] || 45)) return null;
      lastOf[kind] = now;
      const n = news.filter(q => q.kind === kind).length % NEWS[kind].length;
      const it = { kind, t: now, at: clock().min, ja: NEWS[kind][n], key: `dyn.voice.news.${kind}.${n + 1}`, onMain: false };
      news.push(it); if (news.length > 12) news.shift();
      lastNews = it; unreadN++;
      st.news = news.map(q => q.kind);
      strip = ''; // (the line drawn again with it)
      return it;
    }
    // a photograph on the walk: news if it holds Hachiko or one of Shibuya's views, and a post on the phone's feed. Near
    // enough is reckoned from where you stand, as the walk's views are (walktalk.js photo), not from the lens: a phone's
    // chase camera stands further back than a desktop's
    function photo(cam) {
      if (!on()) return null;
      let subj = 'street';
      for (const v of views) {
        const [x, y, z] = v.at, dd = Math.hypot(x - cam.x, y - cam.y);
        if (dd < (v.r || 30) * 1.6 + 10 && cam.sees(x, y, z)) { subj = v.id; break; }
      }
      const pic = (() => { try { return cam.thumb ? cam.thumb() : null; } catch (e) { return null; } })();
      const wx = weather() || {}, d = clock();
      const post = feed && pic ? feed.add({ img: pic, subj, at: d.min, sky: wx.kind || 'clear', night: d.min > 17 * 60 || d.min < 5 * 60 }) : null;
      if (pic) { const img = new Image(); img.src = pic; shot = { img, at: d.min, subj, id: post ? post.id : null, onMain: false }; st.photo = true; }
      event(subj === 'hachiko' ? 'hachiko' : subj === 'street' ? null : 'view');
      return { subj, post };
    }
    // ---- on the phone (handset.js): the news line over its home, the night's news, and the feed (feed.js)
    const tr = (k, v) => OEI18n.t(k, v), esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const say = n => (OEI18n.lang === 'ja' ? n.ja : tr(n.key));
    const phone = {
      line() { // the latest news, as a line that runs along the top of the phone's home
        if (!on() || !news.length) return '';
        const n = news[news.length - 1];
        return `<button class="gph-news" data-news><b>${tr('voice.news.badge')}</b><span><i>${esc(say(n))}</i></span></button>`;
      },
      home(item, show) {
        if (!on()) return '';
        const f = feed ? feed.fresh() : 0;
        return item(tr('voice.feed.title'), f ? tr('voice.feed.new', { n: f }) : tr('voice.feed.note'), () => show('feed'))
          + (news.length ? item(tr('voice.news.title'), tr('voice.news.note', { n: news.length }), () => show('news')) : '');
      },
      view: v => v === 'feed' || v === 'news',
      title: v => tr(v === 'feed' ? 'voice.feed.title' : 'voice.news.title'),
      render(v) {
        let h = '';
        if (v === 'news') { unreadN = 0; h = `<ul class="gph-newslist">${news.slice().reverse().map(n => `<li><span class="num">${hm(n.at)}</span><span><b lang="ja">${esc(n.ja)}</b>${OEI18n.lang !== 'ja' ? `<small>${esc(tr(n.key))}</small>` : ''}</span></li>`).join('')}</ul>`; }
        else { h = feed ? feed.html(tr) : ''; if (feed) feed.read(); }
        return `${h}<div class="row"><button class="btn" data-back>${tr('phone.back')}</button></div>`;
      },
    };
    let dotT = 0;
    function dot(dt, el) { // the phone's button keeps a dot while something is new on it
      if (!el || (dotT -= dt) > 0) return;
      dotT = 1;
      const want = on() && (unreadN > 0 || (feed ? feed.fresh() > 0 : false));
      if (el.classList.contains('g-new') !== want) el.classList.toggle('g-new', want);
    }
    return {
      tick: (dt, el) => { tick(dt); dot(dt, el); }, event, photo, state: st, phone, feed, stage: stageSet, get stageClip() { return stageClip; },
      news: () => news.slice().reverse(),
      // a new walk: the night's news forgotten (the feed is the viewer's own, and stays)
      clear: () => { news.length = 0; unreadN = 0; lastNews = null; lastSaid = false; wasRain = false; for (const k in lastOf) delete lastOf[k]; st.news = []; strip = ''; },
      unread: () => unreadN,
      read: () => { unreadN = 0; },
      // (a harness's look at the channel: tools/voice_play.js)
      canvas: () => cv,
      force: (page, o = {}) => { forced = Object.assign({ page, ad: 0, mv: 0 }, o); T = (Math.floor(T / (SLOT * MAIN.length)) + 1) * SLOT * MAIN.length + (o.at ?? 0) + (o.screen || 0) * SLOT; },
    };
  }
  return { create, MAIN, TICK, NEWS };
})();
