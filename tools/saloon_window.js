// The lit saloons against the cars' steel (trains.js saloon, litBody; docs/RAIL.md "The cars at a platform after dark"):
// after dark a train's windows are the brightest thing on its side, as a photograph from the platform has them. An EVAL
// for tools/scramble_shot.js (g: the game), after tools/saloon_halt.js: the frame drawn once with every saloon's glass in
// one flat colour and every car's body in another (a mask), and once as it is, into targets without the screen's tone
// mapping; the mean light of the windows' pixels, of the bodies', and their ratio.
const R = g.renderer, sc = g.world, cam = g.camera;
const W = R.domElement.width, H = R.domElement.height;
const key = m => (m && m.customProgramCacheKey ? m.customProgramCacheKey() : '');
const isSal = m => /^train-saloon/.test(key(m));
// (the body: the stainless side, not the underframe, the bogies or the roof; and no comment after code on a line here,
// as the harness joins the lines into one)
const isBody = m => /^train-stainless\d+\|pf\d/.test(key(m));
const A = new THREE.MeshBasicMaterial({ color: 0xff00ff }), B = new THREE.MeshBasicMaterial({ color: 0x00ff00 }), K = new THREE.MeshBasicMaterial({ color: 0x000000 });
const rtM = new THREE.WebGLRenderTarget(W, H), rtC = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const saved = [];
sc.traverse(o => { if (!o.material || o.isSprite || o.isPoints || o.isLine) return; saved.push([o, o.material, o.visible]); const pick = [].concat(o.material).map(m => (isSal(m) ? A : isBody(m) ? B : K)); o.material = Array.isArray(o.material) ? pick : pick[0]; });
const hidden = []; sc.traverse(o => { if ((o.isSprite || o.isPoints || o.isLine) && o.visible) { hidden.push(o); o.visible = false; } });
const bg = sc.background; sc.background = null;
const was = R.getClearColor(new THREE.Color()), wasA = R.getClearAlpha();
R.setClearColor(0x000000, 1); R.setRenderTarget(rtM); R.clear(); R.render(sc, cam);
const mask = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rtM, 0, 0, W, H, mask);
for (const [o, m, v] of saved) { o.material = m; o.visible = v; }
for (const o of hidden) o.visible = true;
sc.background = bg; R.setClearColor(was, wasA);
R.setRenderTarget(rtC); R.clear(); R.render(sc, cam); R.setRenderTarget(null);
const col = new Uint16Array(W * H * 4); R.readRenderTargetPixels(rtC, 0, 0, W, H, col);
const h2f = h => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * 6.103515625e-5 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + f / 1024); };
let sw = 0, nw = 0, sb = 0, nb = 0;
for (let i = 0; i < W * H; i++) {
  const r = mask[i * 4], gg = mask[i * 4 + 1], b = mask[i * 4 + 2];
  const win = r > 200 && b > 200 && gg < 60, body = gg > 200 && r < 60 && b < 60;
  if (!win && !body) continue;
  const L = 0.2126 * h2f(col[i * 4]) + 0.7152 * h2f(col[i * 4 + 1]) + 0.0722 * h2f(col[i * 4 + 2]);
  if (win) { sw += L; nw++; } else { sb += L; nb++; }
}
rtM.dispose(); rtC.dispose(); A.dispose(); B.dispose(); K.dispose();
return { windows: nw ? +(sw / nw).toFixed(3) : null, body: nb ? +(sb / nb).toFixed(3) : null, ratio: nw && nb ? +((sw / nw) / (sb / nb)).toFixed(2) : null, px: [nw, nb] };
