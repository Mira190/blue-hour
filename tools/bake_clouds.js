// The clouds' noise (web/clouds.js build: four tileable channels, 256 x 256, each spread over 0..255 by rank) baked to
// web/assets/sky/clouds.bin, its bytes as build() makes them, which the page fetches as clouds.js loads and uses in place of
// making them: 0.77 s of a phone's main thread on its way to the title (tools/title_path.js, December 2026), for 256 KB on
// the wire beside the build. `--check` (static clouds_bake) makes them again and fails where the file is not what
// build() makes now: a change to the noise is baked again (node tools/bake_clouds.js), or the page would draw the old one.
//   node tools/bake_clouds.js [--check]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'web/assets/sky/clouds.bin');
const ctx = { window: {}, console, Math, Float32Array, Uint8Array, Uint32Array, Array };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'web/clouds.js'), 'utf8'), ctx, { filename: 'clouds.js' });
const data = Buffer.from(ctx.window.OEClouds.build());
if (process.argv.includes('--check')) {
  const had = fs.existsSync(OUT) ? fs.readFileSync(OUT) : null;
  if (!had || !had.equals(data)) { console.log(`FAIL clouds_bake: web/assets/sky/clouds.bin is not what clouds.js build() makes (${had ? had.length : 'no'} bytes against ${data.length}): node tools/bake_clouds.js`); process.exit(1); }
  console.log(`ok   clouds_bake: the clouds' noise baked as clouds.js makes it (${data.length} bytes)`);
} else { fs.writeFileSync(OUT, data); console.log(`baked ${path.relative(ROOT, OUT)}: ${data.length} bytes`); }
