// The prototype's few words, in the three languages of the story. The first pair is played with one word: stop.
const W = {
  en: { stop: 'Stop', one: 'Best friends at nine. Each was told the other had moved away.', two: 'She is reading his old messages. He is walking past.', three: 'They shared one umbrella all June. Neither asked the other’s name.', four: 'He gives back whatever he finds. One question he never answered: Jun’s.', Goro: 'Goro', Jun: 'Jun', and: ' and ', alone: ', alone.', none: 'Only the crossing.', far: 'Both, but not together.', nobody: 'Nobody planned this one.', end: 'One green light.', Haru: 'Haru', Nao: 'Nao', Mio: 'Mio', Sota: 'Sota', Aki: 'Aki', Ren: 'Ren' },
  zh: { stop: '停', one: '九岁时最好的朋友。都听说对方搬走了。', two: '她在看他从前发来的短信。他正从旁边走过。', three: '整个六月两人共撑一把伞，谁也没问过对方的名字。', four: '捡到什么他都会还回去。只有小纯的那个问题，他一直没有回答。', Goro: '五郎', Jun: '小纯', and: '与', alone: '，一个人。', none: '只有路口。', far: '两个人都在，却没有在一起。', nobody: '这一次，没有人安排。', end: '一次绿灯。', Haru: '阿晴', Nao: '奈绪', Mio: '美绪', Sota: '飒太', Aki: '亚希', Ren: '莲' },
  ja: { stop: '止', one: '九つのころの親友。どちらも、相手は引っ越したと聞かされていた。', two: '彼女は、彼の昔のメッセージを読んでいる。彼は、その横を通りすぎる。', three: '六月のあいだ、一本の傘に二人で入った。名前はどちらも聞かなかった。', four: '拾ったものは必ず返す人。ジュンの問いにだけは、まだ答えていない。', Goro: '五郎', Jun: 'ジュン', and: 'と', alone: '、ひとり。', none: '交差点だけ。', far: '二人ともいる。でも、一緒ではない。', nobody: 'これは、誰のしわざでもない。', end: '青信号、一回。', Haru: 'ハル', Nao: '奈緒', Mio: '澪', Sota: '颯太', Aki: '亜希', Ren: '蓮' },
};
const q = new URLSearchParams(location.search).get('lang') || navigator.language || 'en';
export const lang = q.startsWith('zh') ? 'zh' : q.startsWith('ja') ? 'ja' : 'en';
export const say = k => W[lang][k] || W.en[k] || k;
