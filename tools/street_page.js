// The page a kerb's sound is judged from (docs/score/street.html): one red light and one green at Hachiko's kerb, as the
// street was and as it is, beside each other: the same seconds of the same street (tools/street_listen.js).
//   node tools/street_page.js <out-dir of street_listen.js>      (needs ffmpeg; writes street.html and its clips in docs/score/)
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const DIR = process.argv[2], OUT = path.join(__dirname, '..', 'docs/score'), LIFT = 24;
if (!DIR) { console.log('node tools/street_page.js <out-dir of tools/street_listen.js>'); process.exit(2); }
const notes = JSON.parse(fs.readFileSync(path.join(DIR, 'notes.json'), 'utf8'));
function clip(name) {
  const wav = path.join(DIR, `${name}.wav`), len = notes[name].seconds, file = `street-${name}.mp3`;
  const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', `volume=${LIFT}dB,ebur128`, '-f', 'null', '-']).stderr.toString(), s = e.slice(e.lastIndexOf('Summary:')); // (measured lifted: the gate shuts at -70)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', `volume=${LIFT}dB,alimiter=limit=0.9:level=disabled,afade=t=out:st=${len - 1}:d=1`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', path.join(OUT, file)]);
  return { file, len, lufs: (+/I:\s+(-?[\d.]+)/.exec(s)[1] - LIFT).toFixed(1) };
}
const card = (label, c) => `<figure><figcaption><b>${label}</b><span>${c.len.toFixed(0)} s, ${c.lufs} LUFS</span></figcaption><audio controls preload="none" src="${c.file}"></audio></figure>`;
const css = /<style>[\s\S]*?<\/style>/.exec(fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'))[0];
const red = [clip('red-before'), clip('red-after')], green = [clip('green-before'), clip('green-after')];
fs.writeFileSync(path.join(OUT, 'street.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blue Hour: a red light and a green</title>
${css}<main><h1>A red light and a green</h1>
<p>Hachiko's kerb at 17:30. Before, only a moving car had a sound: the queue in front of you stood silent. Now the cars you see waiting have their engines running, one that pulls away is heard to, and a bus that stops lets the air out of its brakes (none does in these seconds). There is no bed under it.</p>
<p>Both sides are the same seconds of the same street, with the same cars. They are ${LIFT} dB louder than in the game; the figures are the levels in the game. Use headphones: an engine at rest is low, and a phone's own speaker plays little of it.</p>
<section><h2>The walk is red</h2><p class="hear">The cars' turn. Listen for the queue, and for it leaving.</p><div class="two">${card('Before', red[0])}${card('After', red[1])}</div></section>
<section><h2>The walk is green</h2><p class="hear">The birds call across the road, and stop with the light.</p><div class="two">${card('Before', green[0])}${card('After', green[1])}</div></section>
</main><script>document.addEventListener('play', e => { for (const a of document.querySelectorAll('audio')) if (a !== e.target) a.pause(); }, true);</script></html>
`);
console.log(`docs/score/street.html: red ${red.map(c => c.lufs).join(' -> ')} LUFS, green ${green.map(c => c.lufs).join(' -> ')}`);
