// What a ray from the street may take for a door's front as drawn: the things that stand, never what moves past.
//
// The pastimes' harnesses (tools/sitdown_play.js, bar_play.js, stage_play.js, secrets_play.js) cast rays from a few
// metres out in the street back to a door, and read the nearest mesh as its building's front. They read every seen,
// opaque, unskinned mesh of the world, and so a car or a crowd's body that went by between the ray's start and the
// front was read as the front: the ramen rush's door "not on its building's front as drawn" on a runner, the front
// 5.39 m out of the door, an unnamed Mesh, where the run before at the same page passed (train-3, December 2026).
//
// What stands is what the page itself keeps as standing: what world.js marks for the shadows' cache
// (userData.shadowStatic) and what never moves (userData.oeStill), on the thing or a parent of it, as weather.js's
// cover map sorts them (sortCover), the city's buildings drawn by their shader among them; and the hero levels (the
// group 'hero', hero.js), the pastimes' own sites (pastime_*) and the hidden places' lanes (secret_*, secrets.js), which
// stand without that mark. Cars, trains, people, the street's furniture that is moved and the trees are not fronts.
//
// A hit is named by its chain of names up to the world (a nameless thing by its type and its userData's keys), so that
// a failing line says what the ray met.
//
//   const front = require('./drawn_front'); await front.install(page);   // before the page's first navigation
//   in the page: const F = window.__front; F.stands(o), F.chain(o), F.collect(g, mine) -> { meshes, gone, cells }

function kit() {
  const STAND = /^(hero$|secret_|pastime_)/;
  const stands = o => {
    for (let x = o; x; x = x.parent) {
      const u = x.userData || {};
      if (u.shadowStatic || u.oeStill || STAND.test(x.name || '')) return true;
    }
    return false;
  };
  const label = x => x.name || (x.type + (x.userData && Object.keys(x.userData).length ? `{${Object.keys(x.userData).join(',')}}` : ''));
  const chain = o => { const s = []; for (let x = o; x && x.parent; x = x.parent) s.push(label(x)); return s.join(' < ') || (o ? label(o) : '?'); };
  // the meshes a ray may read for a front: what stands, shown, opaque, not skinned, not the door's own (`mine`); a
  // mesh whose positions live on the GPU only (the city's buildings once sent) kept as its box (`gone`), and the
  // city's buildings drawn by a shader from their footprints, bounded by nothing (`cells`: tools/drawn_seat.js)
  const collect = (g, mine) => {
    const T = window.THREE, meshes = [], gone = []; let cells = false;
    g.world.traverse(m => {
      if (!m.isMesh || (mine && mine.has(m)) || m.isSkinnedMesh || (m.material && m.material.transparent) || !m.geometry || !m.geometry.attributes.position) return;
      for (let o = m; o; o = o.parent) if (!o.visible) return;
      if (!stands(m)) return;
      if (m.geometry.attributes.position.array) meshes.push(m);
      else if (m.geometry.boundingSphere && !isFinite(m.geometry.boundingSphere.radius)) cells = true;
      else if (m.geometry.boundingBox) gone.push(new T.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
      else if (m.geometry.boundingSphere) { const sp = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld); gone.push(new T.Box3().setFromCenterAndSize(sp.center, new T.Vector3(1, 1, 1).multiplyScalar(sp.radius * 2))); }
      else { try { gone.push(new T.Box3().setFromObject(m)); } catch (e) { /* nothing to bound it by */ } }
    });
    return { meshes, gone, cells };
  };
  window.__front = { stands, chain, collect };
}

async function install(page) {
  await page.addInitScript(kit);
}

module.exports = { install, kit };
