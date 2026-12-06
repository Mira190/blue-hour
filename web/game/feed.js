// The phone's feed, on the walk (docs/VOICE.md, "The feed"). The photographs you take in photo mode are posted there,
// and the city answers: likes that come in over the next half hour and a few comments from people of Shibuya (invented,
// as the channel's firms are), some in Japanese with the player's own language under them. It is kind: they like the
// photograph, the place, the hour, the rain; nobody mocks it. Kept in this browser (localStorage), for this viewer only;
// nothing goes out to a network.
//
//   const feed = OEFeed.create({ now() -> ms (Date.now) })
//   feed.add({ img: data URL, subj: a view's id | 'street', at: the walk's minute, sky, night })  -> the post
//   feed.likes(id), feed.posts(), feed.fresh() -> comments and likes come in since last read, feed.read()
//   feed.html(tr)   the feed as the phone draws it (handset.js, by voice.js phone)
'use strict';
window.OEFeed = (function () {
  const KEY = 'bh-feed', MAX = 12;
  // the locals who comment, by their handles (the same in every language)
  const WHO = { mai: 'hachimae_mai', ken: 'ramen_ken_dogenzaka', loop: 'yamanote_loop', kasa: 'kasa_no_hana', mitsuko: 'obaachan_mitsuko',
    taro: 'taro_skates', yuki: 'yuki_film35', aoi: 'aoi_walks_shibuya', sora: 'sora_rooftops', nao: 'nao_nightshift', hotaru: 'livehouse_hotaru_b1' };
  // what they say, by what the photograph holds: { who, ja (said in Japanese, the player's language under it), k: the key
  // under dyn.voice.c. }; a comment with no ja is in the player's own language
  const POOL = {
    hachiko: [{ who: 'mitsuko', ja: 'ハチ公、今日もえらいねえ。', k: 'hachiko.1' }, { who: 'aoi', k: 'hachiko.2' }, { who: 'mai', ja: 'ここで待ち合わせして、もう十年。', k: 'hachiko.3' }, { who: 'yuki', k: 'hachiko.4' }],
    high: [{ who: 'sora', ja: 'この高さの渋谷、好き。', k: 'high.1' }, { who: 'loop', k: 'high.2' }, { who: 'yuki', ja: '光の川みたい。', k: 'high.3' }],
    crossing: [{ who: 'taro', ja: '人の波、最高。', k: 'crossing.1' }, { who: 'aoi', k: 'crossing.2' }, { who: 'ken', ja: 'うちの店、写ってる？', k: 'crossing.3' }, { who: 'nao', k: 'crossing.4' }],
    night: [{ who: 'nao', ja: '夜勤前に見られてよかった。', k: 'night.1' }, { who: 'yuki', k: 'night.2' }, { who: 'loop', ja: '終電、間に合った？', k: 'night.3' }],
    rain: [{ who: 'kasa', ja: '雨の渋谷がいちばん好き。', k: 'rain.1' }, { who: 'mitsuko', k: 'rain.2' }, { who: 'kasa', ja: '傘の色、きれい。', k: 'rain.3' }],
    // a clip of your set (busk.js, livehouse.js; docs/STAGE.md): the street that stopped, the room that came
    busk: [{ who: 'aoi', ja: '帰り道、足が止まった。', k: 'busk.1' }, { who: 'mitsuko', k: 'busk.2' }, { who: 'taro', ja: 'また聴きたい！', k: 'busk.3' }, { who: 'nao', k: 'busk.4' }, { who: 'yuki', ja: 'この声、好き。', k: 'busk.5' }],
    live: [{ who: 'hotaru', ja: '今夜はありがとうございました！またぜひ。', k: 'live.1' }, { who: 'mai', k: 'live.2' }, { who: 'kasa', ja: 'ペンライト、振りすぎて腕が痛い笑', k: 'live.3' }, { who: 'sora', k: 'live.4' }],
    any: [{ who: 'ken', k: 'any.1' }, { who: 'mai', ja: 'いい写真！', k: 'any.2' }, { who: 'taro', k: 'any.3' }, { who: 'sora', ja: '保存した。', k: 'any.4' }],
  };
  const GROUP = { busk: 'busk', live: 'live', hachiko: 'hachiko', tower: 'high', compass: 'high', fork: 'high', arch: 'crossing', edge: 'crossing', street: 'crossing' };
  const TAGS = { busk: '#路上ライブ #渋谷', live: '#ホタルB1 #ライブ', hachiko: '#ハチ公 #渋谷', tower: '#渋谷の夜景', compass: '#渋谷スカイ', fork: '#道玄坂', arch: '#スクランブル交差点', edge: '#スクランブル交差点', street: '#渋谷' };
  const REACH = { hachiko: 180, high: 130, crossing: 80, busk: 160, live: 320 };   // the likes a photograph comes to, by what it holds
  const AT = [0.3, 1.2, 3, 6, 11];                         // minutes after posting that each comment comes in
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function create({ now = () => Date.now() } = {}) {
    let data = { posts: [], read: 0 };
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && Array.isArray(v.posts)) data = v; } catch (e) { /* storage blocked or spoilt: a fresh feed */ }
    function save() {
      for (;;) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) {
          // (a full store: the oldest photograph goes first, its post kept without its picture, then the post)
          const p = data.posts.find(q => q.img);
          if (p && data.posts.indexOf(p) < data.posts.length - 1) p.img = ''; else if (data.posts.length > 1) data.posts.shift(); else return false;
        }
      }
    }
    const mins = p => Math.max(0, (now() - p.ts) / 60000);
    function likes(id) {
      const p = typeof id === 'object' ? id : data.posts.find(q => q.id === id);
      if (!p) return 0;
      const h = hash(p.id), K = (REACH[GROUP[p.subj] || 'crossing'] || 80) * (p.night ? 1.3 : 1) * (/rain|drizzle|storm/.test(p.sky) ? 1.2 : 1) * (0.8 + (h % 40) / 100);
      return Math.round(3 + (h % 7) + K * (1 - Math.exp(-mins(p) / 22)));
    }
    // the comments a post has by now, picked for it once (by its id) from what it holds, the hour and the sky
    function comments(p) {
      const h = hash(p.id), pools = [POOL[GROUP[p.subj] || 'crossing']];
      if (/rain|drizzle|storm/.test(p.sky)) pools.push(POOL.rain);
      if (p.night) pools.push(POOL.night);
      pools.push(POOL.any);
      const out = [], used = new Set();
      for (let i = 0; i < AT.length; i++) {
        const P = pools[i % pools.length], c = P[(h >>> (i * 3)) % P.length];
        if (used.has(c.k)) continue;
        used.add(c.k);
        if (mins(p) >= AT[i]) out.push(c);
      }
      return out;
    }
    function add({ img, subj = 'street', at = 0, sky = 'clear', night = true, kind = 'photo' }) {
      const t = now(), p = { id: `p${t.toString(36)}`, ts: t, img, subj, at, sky, night: !!night, kind };
      data.posts.push(p);
      while (data.posts.length > MAX) data.posts.shift();
      save();
      return p;
    }
    // what has come in since the feed was last read: comments and a tenth of the likes (for the phone's dot)
    function fresh() {
      let n = 0;
      for (const p of data.posts) { const since = (data.read - p.ts) / 60000; n += comments(p).filter((c, i) => AT[i] > since).length; }
      return n;
    }
    const hhmm = m => `${Math.floor(((m % 1440) + 1440) % 1440 / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`;
    function html(tr) {
      const L = OEI18n.lang;
      if (!data.posts.length) return `<p class="note">${tr('voice.feed.empty')}</p>`;
      const fans = window.OEPerform ? OEPerform.book().fans : 0; // (the followers your sets have brought: perform.js)
      return `${fans ? `<p class="gph-fans"><b>${fans.toLocaleString('en')}</b> ${tr('voice.feed.fans')}</p>` : ''}<div class="gph-feed">${data.posts.slice().reverse().map(p => {
        const cm = comments(p).map(c => `<li><b>@${WHO[c.who]}</b>${c.ja ? `<span lang="ja">${esc(c.ja)}</span>${L !== 'ja' ? `<small>${esc(tr(`dyn.voice.c.${c.k}`))}</small>` : ''}` : `<span>${esc(tr(`dyn.voice.c.${c.k}`))}</span>`}</li>`).join('');
        return `<article class="gph-post${p.kind === 'clip' ? ' clip' : ''}">${p.img ? `<div class="gph-pic"><img src="${p.img}" alt="">${p.kind === 'clip' ? '<i class="gph-play" aria-hidden="true">▶</i>' : ''}</div>` : ''}<div class="meta"><b>@you</b><span>${hhmm(p.at)} · ${esc(tr(`dyn.voice.subj.${p.subj}`))}</span></div>`
          + `<p class="tags" lang="ja">${TAGS[p.subj] || '#渋谷'}</p><p class="likes"><i aria-hidden="true">♥</i> ${tr('voice.feed.likes', { n: likes(p) })}</p>${cm ? `<ul>${cm}</ul>` : ''}</article>`;
      }).join('')}</div>`;
    }
    return { add, likes, comments, posts: () => data.posts.slice(), fresh, read: () => { data.read = now(); save(); }, html, clear: () => { data = { posts: [], read: 0 }; save(); } };
  }
  return { create, WHO, POOL };
})();
