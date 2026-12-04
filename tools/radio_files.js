// The car radio's files against what makes them (docs/SOUND.md "The radio"), without a browser. Fails if:
//   - web/assets/radio/stations.json does not list the stations and songs tools/radio_synth.js writes, in its order and
//     by its names, or was rendered from another version of the synthesiser (its hash): a change to the music that was
//     not rendered again, the page playing what the code no longer makes;
//   - a song's file is missing or empty, or the files together are over BUDGET_MB (a phone streams one at a time, but the
//     site carries them all);
//   - a station or a song has no words in English, Chinese or Japanese (dyn.radio.* in web/i18n/*.json);
//   - two songs of a station are alike: one feel, one lead or under 10 bpm apart in their plans, or in their sound onsets,
//     brightness and low end all within 15 % of each other.
//   node tools/radio_files.js          (tools/check.sh's static checks)
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'web', 'assets', 'radio'), BUDGET_MB = +(process.env.BUDGET_MB || 16);
const S = require('./radio_synth');
let bad = 0;
const fail = m => { bad++; console.log(`FAIL ${m}`); };
const list = JSON.parse(fs.readFileSync(path.join(DIR, 'stations.json'), 'utf8'));
const hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'radio_synth.js'))).digest('hex').slice(0, 12);
if (list.synth !== hash) fail(`stations.json was rendered from radio_synth.js ${list.synth || '(no hash)'}, which is now ${hash}: node tools/radio_render.js`);
const words = Object.fromEntries(['en', 'zh', 'ja'].map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'i18n', `${l}.json`), 'utf8'))]));
let bytes = 0, n = 0;
S.STATIONS.forEach((st, i) => {
  const got = list.stations[i];
  if (!got || got.id !== st.id) { fail(`station ${i + 1}: stations.json has ${got ? got.id : 'none'}, the synthesiser ${st.id}`); return; }
  if (got.freq !== st.freq || got.colour !== st.colour) fail(`${st.id}: its frequency or colour differs from the synthesiser's`);
  for (const k of ['name', 'tag']) for (const l in words) if (!words[l][`dyn.radio.${st.id}.${k}`]) fail(`${l}: no dyn.radio.${st.id}.${k}`);
  st.songs.forEach((s, j) => {
    const g = got.songs[j];
    if (!g || g.title !== s.title || g.by !== s.by) { fail(`${st.id} ${j + 1}: stations.json has ${g ? `"${g.title}"` : 'nothing'}, the synthesiser "${s.title}"`); return; }
    const f = path.join(DIR, g.file);
    if (!fs.existsSync(f) || fs.statSync(f).size < 10000) fail(`${g.file}: missing or empty`); else { bytes += fs.statSync(f).size; n++; }
    if (!(g.seconds > g.ident && g.ident > 1)) fail(`${g.file}: its length (${g.seconds} s) and its ident's (${g.ident} s) are not a song's`);
    for (const k of ['title', 'by']) for (const l in words) if (!words[l][`dyn.radio.${st.id}.${j + 1}.${k}`]) fail(`${l}: no dyn.radio.${st.id}.${j + 1}.${k}`);
  });
  if (got.songs.length !== st.songs.length) fail(`${st.id}: stations.json has ${got.songs.length} songs, the synthesiser ${st.songs.length}`);
});
// two songs of a station alike (the owner, 4 December 2026: "the first station's three songs are too alike"): by their
// plans, a station's songs differ in feel, in their lead and by 10 bpm or more; by their sound, two whose onsets a second,
// brightness and low end all lie within 15 % of each other are one song twice
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);
S.STATIONS.forEach((st, i) => {
  const got = list.stations[i];
  for (let a = 0; a < st.songs.length; a++) for (let b = a + 1; b < st.songs.length; b++) {
    const x = st.songs[a], y = st.songs[b], name = `${st.id}: "${x.title}" and "${y.title}"`;
    if (!x.feel || !y.feel || x.feel === y.feel) fail(`${name} have one feel (${x.feel || '-'})`);
    if (!x.lead || !y.lead || x.lead === y.lead) fail(`${name} have one lead (${x.lead || '-'})`);
    if (Math.abs(x.bpm - y.bpm) < 10) fail(`${name} are ${x.bpm} and ${y.bpm} bpm: under 10 apart`);
    const p = got && got.songs[a] && got.songs[a].sound, q = got && got.songs[b] && got.songs[b].sound;
    if (!p || !q) { fail(`${name}: no measure of their sound in stations.json (node tools/radio_render.js)`); continue; }
    if (['onsets', 'bright', 'low'].every(k => rel(p[k], q[k]) < 0.15)) fail(`${name} sound alike: onsets ${p.onsets} and ${q.onsets} a second, brightness ${p.bright} and ${q.bright}, low ${p.low} and ${q.low} (all within 15 %)`);
  }
});
if (list.stations.length !== S.STATIONS.length) fail(`stations.json has ${list.stations.length} stations, the synthesiser ${S.STATIONS.length}`);
if (bytes > BUDGET_MB * 1048576) fail(`the radio's files are ${(bytes / 1048576).toFixed(1)} MB, over ${BUDGET_MB} MB`);
console.log(bad ? `FAIL radio files: ${bad}` : `ok   radio    ${list.stations.length} stations, ${n} songs each its own, ${(bytes / 1048576).toFixed(1)} MB, rendered from the synthesiser as it is, words in three languages`);
process.exit(bad ? 1 : 0);
