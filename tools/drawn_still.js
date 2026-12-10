// The game's canvas as it is once the renderer has drawn it twice more: what a harness set (a camera, a view, an hour)
// is in the still. Two animation frames had been waited, or none: a page that drew nothing in them (a phone's game holds
// its draws while a level comes in) gave the frame it drew before, and a phone run's first still from
// tools/scramble_shot.js showed the street the walk began on, not its view (December 2026). Waits up to 120 animation
// frames for the two draws, and says so if they did not come.
//   const { drawnStill } = require('./drawn_still'); const png = await drawnStill(page);   (or drawnStill(page, 'image/jpeg', 0.9))
'use strict';
async function drawnStill(p, type = 'image/png', quality) {
  const r = await p.evaluate(async ([type, quality]) => {
    const g = window.__game, gl = g && g.renderer, f = () => new Promise(res => requestAnimationFrame(res));
    let drawn = 0;
    if (gl && gl.info && gl.info.render) {
      let last = gl.info.render.frame;
      for (let i = 0; i < 120 && drawn < 2; i++) { await f(); if (gl.info.render.frame !== last) { last = gl.info.render.frame; drawn++; } }
    } else { await f(); await f(); drawn = 2; }
    return { url: document.getElementById('game-gl').toDataURL(type, quality), drawn };
  }, [type, quality]);
  if (r.drawn < 2) console.log(`note: drawnStill: the page drew ${r.drawn} frames in 120; the still may be of an earlier frame`);
  return r.url;
}
module.exports = { drawnStill };
