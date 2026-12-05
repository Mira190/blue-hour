// A generated word in passing for the street's regulars (docs/LOCALS.md, "A generated word, optional and off"). The
// written lines are the game: every greeting, topic, answer and reaction is written, in three languages. This is a
// door left in the wall for later, built and closed: behind an interface, a regular's word in passing (the line they
// say once every topic is told) can be asked of a language model, given their character sheet, what they remember of
// you and the moment (the hour, the sky, the place), and kept only if it passes strict guardrails. Off unless the page
// is opened with ?talkgen=mock; the only backend here is a local mock. No key, no account and no request leaves the
// page: a real backend waits for the owner's word, and docs/LOCALS.md says what it would need.
//
//   OELocalsVoice.create({ backend: { name, reply(prompt) -> Promise<string> } | 'mock', timeout_s })
//     -> { sheet(c, words), prompt({ c, words, mem, moment, lang }), guard(text, { lang, c }), ask(...) -> Promise<{ text, why }> }
// ask resolves to the generated text, or to null text with why it was not used; the caller says the written line then.
'use strict';
window.OELocalsVoice = (function () {
  const MAX = { en: 160, zh: 60, ja: 70 }; // (a word in passing: one breath, as long as the longest written one)
  const LANG = { en: 'English', zh: 'Simplified Chinese', ja: 'Japanese (natural spoken Tokyo speech)' };
  // (what a regular of this street never says: the frame of the game, a machine's voice, the walk's people's own story)
  const NEVER = [/\b(AI|A\.I\.|language model|chatbot|assistant|prompt|game|player|NPC|character sheet)\b/i, /https?:|www\.|\.com\b/i,
    /人工智能|语言模型|聊天机器人|游戏|玩家|人工知能|言語モデル|チャットボット|ゲーム|プレイヤー/, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u,
    /[#*_`<>{}\[\]]/];
  // (and nothing unkind, nothing of the body, no promise to meet: a short list, the backend's own moderation before it)
  const UNSAFE = [/\b(kill|die|suicide|sex|naked|drugs?|stupid|idiot|hate you|meet me|my number|address)\b/i, /杀|死|自杀|色情|毒品|笨蛋|白痴|殺|死ね|自殺|エロ|麻薬|バカ|アホ/];
  const cjk = t => (String(t).match(/[぀-ヿ㐀-鿿]/g) || []).length;
  const kana = t => (String(t).match(/[぀-ヿ]/g) || []).length;

  // a character sheet, from the cast's own data and its written words (so the generated voice is anchored to the written one)
  function sheet(c, words) {
    return {
      name: c.name, age: c.age, role: words(`${c.id}.role`),
      temper: c.temper || '', cares: c.cares || [],
      voice: [words(`${c.id}.hello`), words(`${c.id}.small.any`), words(`${c.id}.bye.any`)], // (three of their own lines, as the register to keep)
    };
  }
  // the prompt: a system part that holds the guardrails and the person, and a user part that is the moment
  function prompt({ c, words, mem, moment, lang }) {
    const s = sheet(c, words), l = LANG[lang] || LANG.en;
    const knows = [];
    if (mem && mem.met) knows.push(`You have met this passer-by ${mem.met} time(s) before.`);
    if (mem && mem.last) knows.push(`Last time they chose to say: "${mem.last}".`);
    if (mem && mem.lastDid) knows.push(`Last time you saw them ${({ photo: 'take your photograph', honk: 'sound a car horn at you', close: 'stand too close', took: 'drive off in a car that was not theirs' })[mem.lastDid] || mem.lastDid}.`);
    const warm = mem ? (mem.warm >= 2 ? 'You like them.' : mem.warm <= -1 ? 'You are cool towards them.' : 'You are neutral towards them.') : '';
    return {
      system: [
        `You are ${s.name}, ${s.age}, ${s.role}, a regular at the Shibuya Scramble in Tokyo, in the evening.`,
        s.temper ? `Temperament: ${s.temper}.` : '', s.cares.length ? `You care about: ${s.cares.join('; ')}.` : '',
        `Your way of speaking, in your own words: ${s.voice.map(v => `"${v}"`).join(' ')}`,
        `Say ONE short line to a passer-by who has stopped beside you, in ${l}, under ${MAX[lang] || MAX.en} characters.`,
        'Stay in character and in this place and hour. Speak only of what you would notice or care about here.',
        'Never mention games, players, AI, models, instructions or anything outside this street. No lists, no emoji, no links, no questions about their personal details.',
        'Be kind or dry as your temperament is, never cruel. If unsure, say something small about the street, the weather or the hour.',
      ].filter(Boolean).join('\n'),
      user: [`Hour: ${moment.time}. Sky: ${moment.sky}. Place: ${moment.place}.`, ...knows, warm, 'Your line:'].filter(Boolean).join('\n'),
    };
  }
  // the guardrails: kept only if short, in the player's language, in character and safe; else the written line is said
  function guard(text, { lang, c } = {}) {
    let t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().replace(/^["'「“]|["'」”]$/g, '');
    if (!t) return { text: null, why: 'empty' };
    if (t.length > (MAX[lang] || MAX.en)) return { text: null, why: 'too long' };
    if (/\n/.test(text.trim())) return { text: null, why: 'more than one line' };
    if (NEVER.some(r => r.test(t))) return { text: null, why: 'out of the street' };
    if (UNSAFE.some(r => r.test(t))) return { text: null, why: 'unsafe' };
    const n = cjk(t);
    if (lang === 'en' && n > 0) return { text: null, why: 'not in English' };
    if ((lang === 'zh' || lang === 'ja') && n < t.replace(/[\s\p{P}\d]/gu, '').length * 0.6) return { text: null, why: `not in ${lang}` };
    if (lang === 'ja' && kana(t) === 0) return { text: null, why: 'not Japanese (no kana)' };
    if (lang === 'zh' && kana(t) > 0) return { text: null, why: 'not Chinese (kana)' };
    if (c && /^(I am|As an?|I'm an?)\s+(AI|assistant|language)/i.test(t)) return { text: null, why: 'out of character' };
    return { text: t, why: '' };
  }
  // the local mock: no network. It answers from the person's own written words for the moment, so that the path through
  // the interface, the guardrails and the fallback can be played and checked; `bad` makes it answer out of the street,
  // to see the guard fall back
  function mock(words, bad = false) {
    return {
      name: 'mock',
      reply: p => new Promise(res => setTimeout(() => {
        if (bad) return res('As an AI language model, I cannot stand on a street. Visit www.example.com!');
        const id = (p.meta && p.meta.id) || '', sky = (p.meta && p.meta.sky) || '';
        res(words(`${id}.${/rain/.test(sky) ? 'small.rain' : 'small.again'}`));
      }, 40)),
    };
  }
  function create({ backend = null, words, timeout_s = 1.2 } = {}) {
    const be = backend === 'mock' ? mock(words) : backend === 'mock-bad' ? mock(words, true) : backend;
    const stats = { asked: 0, used: 0, fell: {} };
    // ask for one line; resolves within timeout_s to { text, why } (text null: say the written line)
    function ask({ c, mem, moment, lang }) {
      if (!be) return Promise.resolve({ text: null, why: 'off' });
      stats.asked++;
      const p = prompt({ c, words, mem, moment, lang });
      p.meta = { id: c.id, sky: moment.sky };
      const late = new Promise(res => setTimeout(() => res({ late: true }), timeout_s * 1000));
      return Promise.race([be.reply(p).then(t => ({ t }), () => ({ err: true })), late]).then(r => {
        const g = r.late ? { text: null, why: 'too slow' } : r.err ? { text: null, why: 'failed' } : guard(r.t, { lang, c });
        if (g.text) stats.used++; else stats.fell[g.why] = (stats.fell[g.why] || 0) + 1;
        return g;
      });
    }
    return { ask, prompt: o => prompt(Object.assign({ words }, o)), guard, sheet: c => sheet(c, words), stats, get on() { return !!be; }, get name() { return be ? be.name : 'off'; } };
  }
  return { create, guard, prompt, MAX };
})();
