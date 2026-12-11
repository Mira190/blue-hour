// A phone's arrays kept, for a harness that reads what is drawn (AGENTS.md "The walking grid is not the picture").
// On a phone's lean tier the page lets go of a mesh's vertices once the GPU has them (world.js shed, a building cell's
// onCell, buildings.js): a ray cast down through the drawn meshes passes through those, and met what lies under them
// instead. So the calico was read 4 cm over the hero level's setts at Hachiko on a phone, through the landmark's own
// paving which the phone draws and had let go of, and every seated person's check on a phone said "cannot be read here"
// and passed (tools/drawn_seat.js). With this, three.js keeps every array it sends: what is drawn is the same, and can be
// read. Only for harnesses that measure no memory.
//   const { keepArrays } = require('./keep_arrays');
//   await keepArrays(ctx);   // before the page is opened
'use strict';
function keepArrays(ctx) {
  return ctx.addInitScript(() => {
    let T;
    Object.defineProperty(window, 'THREE', {
      configurable: true,
      get: () => T,
      set: v => { T = v; try { if (v && v.BufferAttribute) v.BufferAttribute.prototype.onUpload = function () { return this; }; } catch (e) { /* not three.js */ } },
    });
  });
}
module.exports = { keepArrays };
