// What a restored WebGL context sends again, watched (issue 328 item 16): start(p) before the context is lost, with
// frames still to come before the loss; finish(p) a few frames after it is back. Used by tools/game_check.js (a desktop)
// and tools/glcare_phone.js (a phone, LEAN: what it let go of once sent, made again, world.js rebuildGPU).
//   - refused: every call of the context from the loss to the end asked for its error (glcare.js trace): a picture sent
//     with none (a canvas of 0 x 0) is refused, INVALID_VALUE, with its arguments and the lines that made it;
//   - less: every texture a draw uses (its material's maps, its program's uniforms: a patched shader's own, from
//     three.js's properties), its picture before the loss against the one sent again: a canvas or bitmap gone to 0 or 1
//     a side, or a mask's bytes gone, is sent as a blank and refused by nothing, named by what was being drawn;
//   - the pictures let go once sent (glcare.js letGo): each made again before the frames go on, at the size it had when
//     it was let go and with its bytes (glcare.js counts them: letGone), none failed.
// The page's renderer is window[api].renderer, its canvas #canvas.
module.exports = {
  start: (p, { api = '__game', canvas = 'game-gl' } = {}) => p.evaluate(({ api, canvas }) => {
    const R = window[api].renderer, gl = document.getElementById(canvas).getContext('webgl2');
    const pic = t => { const im = t.image; if (!im) return null; return { w: im.width | 0, h: im.height | 0, data: 'data' in im ? !!im.data : null }; };
    const W = { R, was: R.renderBufferDirect, before: new Map(), less: new Set(), seen: new WeakSet(), lost: false };
    const textures = (material, out) => {
      const add = v => { if (!v) return; if (Array.isArray(v)) { for (const x of v) add(x); return; } if (v.isTexture) out.add(v); };
      for (const m of [].concat(material || [])) {
        if (!m) continue;
        for (const v of Object.values(m)) add(v);
        for (const u of Object.values(m.uniforms || {})) add(u && u.value);
        const pr = R.properties.get(m); for (const u of Object.values((pr && pr.uniforms) || {})) add(u && u.value);
      }
      return out;
    };
    const named = (o, m) => `${o.name || o.type}/${[].concat(m || []).map(x => x && (x.name || x.type)).join('+')}`;
    R.renderBufferDirect = function (camera, sc, geometry, material, object, group) {
      for (const t of textures(material, new Set())) {
        if (t.isRenderTargetTexture || t.isCubeTexture || t.isCompressedTexture || t.isVideoTexture) continue;
        const now = pic(t);
        if (!W.lost) { if (now) W.before.set(t, now); continue; }
        if (W.seen.has(t)) continue; W.seen.add(t);
        const was = W.before.get(t);
        if (!was || !now) continue;
        if ((was.w > 1 && now.w <= 1) || (was.h > 1 && now.h <= 1) || (was.data && now.data === false))
          W.less.add(`${named(object, material)}: ${t.name || t.constructor.name} ${was.w}x${was.h}${was.data ? ' with its bytes' : ''} before, ${now.w}x${now.h}${now.data === false ? ' with none' : ''} sent again`);
      }
      return W.was.apply(this, arguments);
    };
    W.trace = window.OEGLCare.trace(gl);
    W.remade0 = window.OEGLCare.letGone ? window.OEGLCare.letGone().remade : 0;
    gl.canvas.addEventListener('webglcontextlost', () => { W.lost = true; }, { once: true });
    window.__restoreWatch = W;
  }, { api, canvas }),
  finish: p => p.evaluate(() => {
    const W = window.__restoreWatch; window.__restoreWatch = null;
    W.R.renderBufferDirect = W.was;
    const refused = W.trace.stop().map(o => `${o.call}(${o.args}) ${o.err} x${o.n} at ${o.at}`);
    const g = window.OEGLCare.letGone ? window.OEGLCare.letGone() : { n: 0, freed: 0, remade: 0, failed: 0, short: [] };
    return { refused, less: [...W.less, ...g.short.map(s => `let go of once sent: ${s}`)], lost: W.lost, letGo: g.n, remade: g.remade - W.remade0, failed: g.failed };
  }),
  // the lines a harness prints for it
  checks: (r, check, where) => {
    check(r.lost && r.refused.length === 0, `a restored context ${where} refuses no call as it sends everything again (${r.refused.length ? r.refused.slice(0, 6).join(' | ') : r.lost ? 'none refused' : 'the context was never lost'})`);
    check(r.less.length === 0 && r.failed === 0, `and ${where} it sends every picture again as it was (${r.less.length ? r.less.slice(0, 6).join('; ') : `none less; of ${r.letGo} let go of once sent, ${r.remade} made again`}${r.failed ? `, ${r.failed} failed` : ''})`);
  },
};
