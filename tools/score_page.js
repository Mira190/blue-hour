// The page the score is judged from (docs/score/index.html): each frame's music as it was and as it is, beside each
// other, with a line on what the cue is for, then the stings and the coda. Made of two runs of tools/score_sheet.js:
//   REF=<commit> MP3=1 node tools/score_sheet.js out/before && MP3=1 node tools/score_sheet.js out/after
//   node tools/score_page.js out/before out/after      (needs ffmpeg; writes docs/score/)
// Everything is brought up by the same gain, LIFT: in the game the score lies under the street and the voices.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const [, , BEFORE, AFTER] = process.argv, OUT = path.join(__dirname, '..', 'docs/score'), LIFT = 12, KBPS = 48;
if (!BEFORE || !AFTER) { console.log('node tools/score_page.js <before> <after>   (two out-dirs of tools/score_sheet.js with MP3=1)'); process.exit(2); }
const sheet = d => Object.fromEntries(JSON.parse(fs.readFileSync(path.join(d, 'sheet.json'), 'utf8')).map(r => [r.name, r]));
const was = sheet(BEFORE), now = sheet(AFTER);
// [the render, its title, how many of her five notes it knows, what it is for, what to listen for]
const CUES = [
  ['1-job', 'Frame 1. The job', 2, 'You are waiting on a kerb and do not know for whom.', 'Two notes, and then a bar line on which the tune does not go on. The loading screen plays the same eight bars.'],
  ['2-pitch', "Frame 2. The boy's pitch", 3, 'A boy ran from here.', 'The piano walks, and misses a step every second bar. The third note lands on the one bright chord.'],
  ['3-police-box', 'Frame 3. The police box', 4, 'You are about to say the wrong name.', 'One note ticks like a clock, over a bass that will not move out from under the chords.'],
  ['4-roof', 'Frame 4. The roof', 5, 'The highest and emptiest place in the evening.', 'No piano and no bass. Her whole tune for the first time, with air round it.'],
  ['5-brother', 'Frame 5. Her brother', 5, 'A man who has kept something for sixty-two years.', 'The bass goes down a step at a time. The tune is sung low first, where a man would say it.'],
  ['6-his-kerb', 'Frame 6. His kerb', 5, 'The other side of the same road.', "Frame 1's chords again, and over them his line, which is hers upside down. Hers answers."],
  ['7-rain', 'Frame 7. The rain', 5, 'Carry it across to her.', "Both lines at once, then the tune's second half, which nothing before has played. It stops on a chord that wants to resolve and does not."],
];
const STINGS = [['sting-meet', 'They meet', 'The two lines in the rhythm of the tune now (they were five equal notes), to one note, and the major chord on it.'], ['sting-turn', 'The case turns', 'As it was.'], ['sting-doubt', 'The wrong answer', 'As it was.'], ['sting-title', "The story's name", 'As it was.']];
fs.mkdirSync(OUT, { recursive: true }); // (street.html beside it is tools/street_page.js's)
const clip = (dir, name, to, secs) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, `${name}.mp3`), '-t', String(secs), '-af', `volume=${LIFT}dB,afade=t=out:st=${secs - 1.5}:d=1.5`, '-map_metadata', '-1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', `${KBPS}k`, path.join(OUT, to)]); return to; };
const roll = n => { const y = [7, 4, 2, 0, 4], x = [0, 1, 2, 5, 6], w = [1, 1, 3, 1, 4]; return `<svg viewBox="0 0 104 34" role="img" aria-label="${n} of the tune's five notes">${y.map((v, i) => `<rect x="${2 + x[i] * 10}" y="${26 - v * 3}" width="${w[i] * 10 - 2}" height="5" rx="2.5" class="${i < n ? 'on' : ''}"/>`).join('')}</svg>`; };
const player = (label, src, r) => `<figure><figcaption><b>${label}</b><span>${r.lufs} LUFS</span></figcaption><audio controls preload="none" src="${src}"></audio></figure>`;
const row = ([k, title, n, why, hear]) => `<section><header>${roll(n)}<div><h2>${title}</h2><p>${why}</p></div></header><p class="hear">${hear}</p><div class="two">${player('Before', clip(BEFORE, k, `${k}-before.mp3`, 45), was[k])}${player('After', clip(AFTER, k, `${k}-after.mp3`, 74), now[k])}</div></section>`;
const small = ([k, title, hear]) => `<section><h2>${title}</h2><p class="hear">${hear}</p><div class="two">${k === 'sting-meet' ? player('Before', clip(BEFORE, k, `${k}-before.mp3`, 12), was[k]) : ''}${player(k === 'sting-meet' ? 'After' : 'Plays', clip(AFTER, k, `${k}-after.mp3`, 12), now[k])}</div></section>`;
fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blue Hour: the score, before and after</title>
<style>
:root{--bg:#0e1626;--ink:#e9e6dd;--dim:#9aa6bd;--line:#26324a;--amber:#ffcf8a;--off:#33415e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
main{max-width:860px;margin:0 auto;padding:40px 16px 80px}h1{font-size:30px;line-height:1.2;margin:0 0 12px}h2{font-size:19px;margin:0}
main>p{color:var(--dim);max-width:62ch}section{border-top:1px solid var(--line);padding:24px 0}
header{display:flex;gap:18px;align-items:center}header svg{width:104px;flex:none}rect{fill:var(--off)}rect.on{fill:var(--amber)}
header p{margin:2px 0 0;color:var(--dim)}.hear{margin:12px 0;max-width:66ch}
.two{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0;min-width:0}audio{width:100%;display:block}
figcaption{display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px}figcaption span{color:var(--dim);font-variant-numeric:tabular-nums}
@media(max-width:560px){.two{grid-template-columns:1fr}header{align-items:flex-start}}
</style><main><h1>The score, before and after</h1>
<p>One tune of five notes runs through the evening. The bars beside each title show how much of it that frame knows. Before, the frames shared a handful of chords and one piano that never stopped, and the five notes were all the same length.</p>
<p>Now each frame has music of its own. A cue is said once, rests while the city is heard, and comes back. Everything here is ${LIFT} dB louder than in the game, by the same amount on both sides; the figures are the levels in the game.</p>
${CUES.map(row).join('\n')}
<section><h2>The coda, over the last card</h2><p class="hear">New. Before, the last card had two notes, and then nothing. The tune is said whole here: hers alone, his under it, and then the same five notes with E major under them, which the evening has kept back. It ends, and leaves the rain.</p>${player('After', '../../web/assets/story/late/coda.mp3', now['coda.mp3'])}</section>
${STINGS.map(small).join('\n')}
</main><script>document.addEventListener('play', e => { for (const a of document.querySelectorAll('audio')) if (a !== e.target) a.pause(); }, true);</script></html>
`);
const kb = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0) / 1024;
console.log(`docs/score/index.html: ${CUES.length} cues and ${STINGS.length} stings, ${Math.round(kb)} kB with its clips`);
