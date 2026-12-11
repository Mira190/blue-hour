// wardrobe.js: what you wear and what you drive, on the walk (docs/WARDROBE.md). Shibuya is Tokyo's fashion district,
// 109 stands at the Scramble, and the walk lets the one you play dress for it: an outfit, each of its garments in a
// colour from a palette a Tokyo street wears, a layer for the season (a long coat, a down jacket) and an umbrella for
// the rain; and your own car in a Japanese factory colour, on its wheels, behind its glass, with the number you asked
// the transport office for. Kept per viewer (localStorage). The story keeps its own looks: none of this is worn or
// driven in an episode (game.js dressPlayer, carStyle).
//
//   - The clothes: Kagami's outfits are Rocketbox bodies with Kagami's face (blender/build_people.py OUTFITS); each
//     comes with a map of its garments (garment_map: a channel a garment), and a garment is coloured again here on the
//     body's own material by the ratio of each texel's lightness to the colour it was dyed, so the folds, the weave and
//     the seams stay as they are. The story's two outfits were dyed their own colours; their dark garments are offered
//     only colours a dark texture can carry (lift), the others' were dyed a middle grey and take any.
//   - The fitting: the world holds, as in photo mode; the camera turns round you at the height of your chest, the street
//     behind you soft (the tier's depth of field), and the wardrobe's card stands beside you as the title's who-you-play
//     screen does. The garage is the same at your car's kerbside.
//   - A home's mirror (home.js, on its own branch) opens it through OEWardrobe.open({ from: 'mirror' }), or the event
//     'bh-wardrobe'; until then the walk's pause menu does.
//
//   create(ctx): ctx { lib, stage, sex(), walk(), canFit(), canGarage(), player, camera, W, nav, dressPlayer(), myCar(),
//                      restyleCar(), held(on), crane(from), toast(text), compile(obj) }
'use strict';
window.OEWardrobe = (function () {
  const KEY = 'bh.wardrobe.v1', CAR_KEY = 'bh.garage.v1';
  const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const luma = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  // ------------------------------------------------------------ the cloth's palette
  // What a Tokyo street wears in the autumn evening (docs/LOOK.md "A Tokyo street's colours"): black, charcoal, navy and
  // grey, with white, ecru, oatmeal, camel and brown, some olive and a dark wine. No brights and no pastels: one colour
  // a garment, in the tones the street has them in (sRGB).
  const CLOTH = {
    camel: '#947a57', oatmeal: '#a89a82', ecru: '#d6cfbf', stone: '#8b8880', dove: '#9ea1a4', charcoal: '#3a3b3e', black: '#141416',
    navy: '#1c2436', indigo: '#26344f', olive: '#4b4d35', khaki: '#7a7356', wine: '#4e1f26', rust: '#7a3b24', forest: '#23362c',
    chocolate: '#3b2a20', tan: '#6b4a30',
  };
  const SLOT_COLOURS = {
    outer: ['camel', 'oatmeal', 'ecru', 'stone', 'charcoal', 'black', 'navy', 'olive', 'khaki', 'wine', 'rust', 'forest', 'chocolate'],
    inner: ['black', 'ecru', 'dove', 'charcoal', 'navy', 'wine', 'forest'],
    legs: ['black', 'charcoal', 'indigo', 'navy', 'stone', 'khaki', 'olive', 'chocolate'],
    shoes: ['black', 'chocolate', 'tan', 'ecru'],
  };
  // each outfit, in the order the card shows them, and the colours it is first worn in
  const OUTFITS = {
    W: [['jacket', { outer: 'camel', inner: 'black' }], ['coat', { outer: 'oatmeal', legs: 'indigo', shoes: 'black' }],
      ['down', { outer: 'black', legs: 'charcoal', shoes: 'black' }], ['leather', { outer: 'chocolate', legs: 'black', shoes: 'black' }]],
    M: [['jacket', { outer: 'camel', inner: 'black', legs: 'black', shoes: 'chocolate' }], ['down', { outer: 'navy', legs: 'indigo', shoes: 'chocolate' }],
      ['tweed', { outer: 'charcoal', legs: 'black', shoes: 'chocolate' }], ['track', { outer: 'navy', legs: 'black', shoes: 'ecru' }]],
  };
  const heroOf = (sex, outfit) => (outfit === 'jacket' ? `H_Kagami_${sex}` : `H_Kagami_${sex}_${outfit}`);
  // the umbrella: none, the clear vinyl every konbini sells, or a dark one (people.js accessories 'umbrella_open')
  const UMBRELLAS = { none: null, clear: 'clear', black: '#1d1f26', navy: '#22304a', wine: '#4a1e26' };
  // ------------------------------------------------------------ the car's
  // Japanese factory colours, by their makers' codes, on the supercar you are lent (game.vehicles.car): its body is
  // carbon under clear lacquer as it came; painted, the carbon's aero (the lip, the sills, the wing) stays bare.
  // metal: the flake's share; flip: the colour a pearl or a deep metallic turns to at a glancing angle
  const PAINT = {
    carbon: { hex: '#0b0d11', weave: 5, rough: 0.22, code: '' },
    soul_red: { hex: '#8e0f19', metal: 0.45, rough: 0.26, flip: '#3d0207', code: 'Mazda 46V' },
    machine_grey: { hex: '#5d6064', metal: 0.6, rough: 0.3, code: 'Mazda 46G' },
    snowflake: { hex: '#e6e6e1', metal: 0.08, rough: 0.24, flip: '#d6dbe6', code: 'Mazda 25D' },
    white_pearl: { hex: '#ecebe5', metal: 0.08, rough: 0.24, flip: '#dfe3ea', code: 'Toyota 070' },
    attitude_black: { hex: '#121315', metal: 0.3, rough: 0.24, code: 'Toyota 218' },
    silver: { hex: '#a9adb1', metal: 0.75, rough: 0.3, code: 'Toyota 1F7' },
    wr_blue: { hex: '#1b3a87', metal: 0.4, rough: 0.26, flip: '#0b1a45', code: 'Subaru K7X' },
    bayside_blue: { hex: '#1d4f9c', metal: 0.4, rough: 0.26, flip: '#0f2a5a', code: 'Nissan TV2' },
    milano_red: { hex: '#b3121c', metal: 0, rough: 0.3, code: 'Honda R-81' },
    championship_white: { hex: '#f0efe8', metal: 0, rough: 0.3, code: 'Honda NH-0' },
    super_black: { hex: '#0c0d0f', metal: 0.2, rough: 0.24, code: 'Nissan KH3' },
  };
  const RIMS = { bronze: { hex: '#8a6a45' }, silver: { hex: '#b9bec3', rough: 0.28 }, gunmetal: { hex: '#3c3f44' }, black: { hex: '#151617', rough: 0.22, metal: 0.6 }, gold: { hex: '#b39a63' } };
  // the glass's darkness (its opacity over the cabin): as it came, smoked, dark
  const TINTS = { factory: 0.42, smoke: 0.6, dark: 0.76 };
  const CAR0 = { paint: 'carbon', rim: 'bronze', tint: 'factory', plate: 2600 };

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }

  // ------------------------------------------------------------ the colour again, on a body's own material
  // (sRGB-ish, as the build dyed it: build_people.py dress multiplies the colour by each texel's shade in the picture's
  // own space, so the shade is the texel's lightness over the dye's, and the new colour times it is the garment again)
  const GLSL = `{
  vec4 gW = texture2D(uGarm, vMapUv); gW.a = 1.0 - gW.a;
  vec3 cs = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
  float y = dot(cs, vec3(0.299, 0.587, 0.114));
  vec3 o = cs;
  for (int i = 0; i < 4; i++) {
    float w = gW[i] * uOn[i];
    if (w > 0.002) o = mix(o, min(uTo[i] * clamp(y / max(dot(uFrom[i], vec3(0.299, 0.587, 0.114)), 0.01), 0.3, 1.8), vec3(1.0)), w);
  }
  diffuseColor.rgb = pow(o, vec3(2.2));
}`;
  const texCache = {};
  function garmTex(url) {
    if (texCache[url]) return texCache[url];
    const t = new THREE.TextureLoader().load(url);
    t.flipY = false; // (in the body's UVs, as glTF lays its pictures)
    if ('colorSpace' in t) t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = true;
    return (texCache[url] = t);
  }
  // rig: a person made of a main character (people.js person); info: lib.heroes[character]; cols { slot: palette id }.
  // Its body's materials become its own copies the first time, sharing their pictures; after, a uniform each change
  function dressRig(lib, rig, info, cols, base) {
    const G = info && info.garments;
    if (!G || !rig || !rig.root) return false;
    let mats = rig.wardrobe;
    if (!mats) {
      mats = rig.wardrobe = [];
      const tex = garmTex(base + G.file);
      rig.root.traverse(o => {
        if (!o.isSkinnedMesh || Array.isArray(o.material) || !o.material.map || !/_body$/.test(o.material.name || '')) return;
        const m0 = o.material, m = m0.clone(), own = m0.onBeforeCompile, key = m0.customProgramCacheKey;
        m.userData = Object.assign({}, m0.userData, { garm: { uGarm: { value: tex }, uFrom: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uTo: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uOn: { value: new THREE.Vector4() } } });
        m.onBeforeCompile = (sh, r) => {
          if (own) own.call(m, sh, r);
          Object.assign(sh.uniforms, m.userData.garm);
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGarm;\nuniform vec3 uFrom[4];\nuniform vec3 uTo[4];\nuniform vec4 uOn;')
            .replace('#include <map_fragment>', `#include <map_fragment>\n${GLSL}`);
        };
        m.customProgramCacheKey = () => `wardrobe1|${key ? key.call(m0) : ''}`;
        o.material = m;
        mats.push(m);
      });
      if (lib && lib.dressNew) lib.dressNew(rig.root); // (the weather's wet patch on the copies before their first draw, as people.js rig.dress)
    }
    for (const m of mats) {
      const u = m.userData.garm;
      G.slots.forEach((s, i) => {
        if (i > 3) return;
        const to = cols[s.slot] && CLOTH[cols[s.slot]] ? hex(CLOTH[cols[s.slot]]) : s.colour, same = to.every((v, k) => Math.abs(v - s.colour[k]) < 0.004);
        u.uFrom.value[i].set(...s.colour); u.uTo.value[i].set(...to); u.uOn.value.setComponent(i, same ? 0 : 1);
      });
    }
    return true;
  }
  // the colours a garment dyed dark can take (the story's outfits: a texture of a black garment lifted to a light colour
  // shows its compression as blotches): up to a lightness 4 times its dye's, and never less than a mid grey's
  const lift = (dye, id) => luma(hex(CLOTH[id])) <= Math.max(0.3, 4 * luma(dye));

  // ------------------------------------------------------------ the plate
  // A private car's plate (自家用 普通): green characters on white. The office's name over the class number, the kana
  // and the number you asked for (希望番号): four places, a dot where a digit is missing, a hyphen in the middle once
  // there are four ("12-34", "・1 23"). Shibuya's cars are registered at Shinagawa.
  function plateCanvas(n, c) {
    c = c || document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d'), ink = '#1d5a36';
    g.fillStyle = '#f3f3ec'; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); if (g.roundRect) g.roundRect(9, 9, 494, 238, 18); else g.rect(9, 9, 494, 238); g.stroke();
    g.fillStyle = ink; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    const jp = '"Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", sans-serif';
    g.font = `700 62px ${jp}`; g.fillText('品川 300', 256, 82);
    g.font = `700 58px ${jp}`; g.fillText('さ', 62, 212);
    const d = String(Math.max(1, Math.min(9999, n | 0))).padStart(4, '・'), num = n >= 1000 ? `${d.slice(0, 2)}-${d.slice(2)}` : `${d.slice(0, 2)} ${d.slice(2)}`;
    g.font = `700 132px "DIN Condensed", "Arial Narrow", ${jp}`;
    g.save(); g.translate(292, 226); g.scale(0.92, 1); g.fillText(num, 0, 0); g.restore();
    return c;
  }
  const plateText = n => { const d = String(Math.max(1, Math.min(9999, n | 0))).padStart(4, '・'); return `品川 300 さ ${n >= 1000 ? `${d.slice(0, 2)}-${d.slice(2)}` : `${d.slice(0, 2)} ${d.slice(2)}`}`; };

  let live = null; // the game's wardrobe, for a home's mirror (open, available)

  function create(ctx) {
    const lib = ctx.lib, BASE = 'assets/people/';
    // ---- the state, kept per viewer
    const st = Object.assign({ v: 1 }, load(KEY));
    for (const s of ['W', 'M']) {
      const o = st[s] = Object.assign({ outfit: 'jacket', umb: 'clear', col: {} }, st[s]);
      for (const [id, c] of OUTFITS[s]) o.col[id] = Object.assign({}, c, o.col[id]);
      if (!OUTFITS[s].some(([id]) => id === o.outfit) || !(lib && lib.heroes[heroOf(s, o.outfit)])) o.outfit = 'jacket';
      if (!(o.umb in UMBRELLAS)) o.umb = 'clear';
    }
    const car = Object.assign({}, CAR0, load(CAR_KEY));
    if (!PAINT[car.paint]) car.paint = CAR0.paint;
    if (!RIMS[car.rim]) car.rim = CAR0.rim;
    if (!(car.tint in TINTS)) car.tint = CAR0.tint;
    car.plate = Math.max(1, Math.min(9999, +car.plate || CAR0.plate));
    const save = () => { keep(KEY, st); keep(CAR_KEY, car); };
    const infoOf = name => lib && lib.heroes ? lib.heroes[name] : null;
    const outfits = sex => OUTFITS[sex].filter(([id]) => infoOf(heroOf(sex, id)));

    const api = {
      on: false, which: null,
      // the walk's character for sex W or M (people.json heroes), and its colours on a rig made of it
      hero: sex => heroOf(sex, st[sex].outfit),
      dress(rig, sex) {
        if (!rig || !rig.character) return false;
        const info = infoOf(rig.character);
        if (!info || !info.garments) return false;
        const o = (info.outfit && st[sex]) ? st[sex].col[info.outfit] || {} : {};
        return dressRig(lib, rig, info, o, BASE);
      },
      umbrella: sex => UMBRELLAS[st[sex].umb] ?? null,
      // your car as kept: restyle's argument (cars.js); null as it came, which the story drives
      carStyle() {
        const p = PAINT[car.paint];
        return { paint: Object.assign({}, p), rim: RIMS[car.rim], tint: TINTS[car.tint], plate: plateCanvas(car.plate, plateCv) };
      },
      state: () => JSON.parse(JSON.stringify({ W: st.W, M: st.M, car })),
      set(sex, k, v) { // (for the harnesses, and the card's buttons)
        const o = st[sex];
        if (k === 'outfit' && outfits(sex).some(([id]) => id === v)) o.outfit = v;
        else if (k === 'umb' && v in UMBRELLAS) o.umb = v;
        else if (SLOT_COLOURS[k] && CLOTH[v]) o.col[o.outfit][k] = v;
        else return false;
        save(); if (api.on) draw(); return true;
      },
      setCar(k, v) {
        if (k === 'paint' && PAINT[v]) car.paint = v; else if (k === 'rim' && RIMS[v]) car.rim = v; else if (k === 'tint' && v in TINTS) car.tint = v;
        else if (k === 'plate' && +v >= 1 && +v <= 9999) car.plate = Math.round(+v); else return false;
        save(); return true;
      },
      canOpen: () => !!ctx.canFit(), open, close, camera, fx, key, clear, redraw: () => { if (api.on) draw(); }, PAINT, RIMS, TINTS, CLOTH, plateText: () => plateText(car.plate),
    };
    const plateCv = document.createElement('canvas');

    // ------------------------------------------------------------ the card
    const el = document.createElement('section');
    el.className = 'g-fit'; el.id = 'g-fit'; el.hidden = true;
    el.setAttribute('aria-labelledby', 'gf-title'); el.tabIndex = -1;
    ctx.stage.appendChild(el);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const T = (k, v) => esc(OEI18n.t(k, v));
    const chip = (attr, id, label, sw, on, extra = '') => `<button type="button" class="gf-chip" ${attr}="${id}" aria-pressed="${on}" title="${esc(label)}"${extra}><i style="--sw:${sw}"></i><span>${esc(label)}</span></button>`;
    function draw() {
      const sex = ctx.sex(), o = st[sex];
      let h = '';
      if (api.which === 'car') {
        h = `<header class="gf-head"><span class="eyebrow" id="gf-l">${esc(OEI18n.t('wardrobe.garage.eyebrow'))}</span>
          <h2 id="gf-title"><span class="jp" lang="ja">車庫</span><span class="nm">${esc(OEI18n.t('wardrobe.garage.title'))}</span></h2>
          <p class="sub">${esc(OEI18n.t('wardrobe.garage.sub'))}</p></header>
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.garage.paint'))}</h3><div class="gf-chips" data-k="paint">${Object.entries(PAINT).map(([id, p]) => chip('data-v', id, OEI18n.t(`dyn.wardrobe.paint.${id}`) + (p.code ? ` · ${p.code}` : ''), id === 'carbon' ? 'repeating-linear-gradient(45deg,#15171b 0 3px,#0b0d11 3px 6px)' : p.hex, car.paint === id)).join('')}</div>
          <p class="gf-name" id="gf-paint-name">${esc(OEI18n.t(`dyn.wardrobe.paint.${car.paint}`))}${PAINT[car.paint].code ? ` <small>${esc(PAINT[car.paint].code)}</small>` : ''}</p></div>
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.garage.wheels'))}</h3><div class="gf-chips" data-k="rim">${Object.entries(RIMS).map(([id, r]) => chip('data-v', id, OEI18n.t(`dyn.wardrobe.rim.${id}`), r.hex, car.rim === id)).join('')}</div></div>
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.garage.glass'))}</h3><div class="gf-seg" data-k="tint">${Object.keys(TINTS).map(id => `<button type="button" data-v="${id}" aria-pressed="${car.tint === id}">${T(`dyn.wardrobe.tint.${id}`)}</button>`).join('')}</div></div>
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.garage.plate'))}</h3><label class="gf-plate"><span class="pl" lang="ja">${esc(plateText(car.plate))}</span><input type="number" id="gf-plate" min="1" max="9999" step="1" value="${car.plate}" inputmode="numeric" aria-label="${esc(OEI18n.t('wardrobe.garage.plate_number'))}"></label><p class="gf-note">${esc(OEI18n.t('wardrobe.garage.plate_note'))}</p></div>`;
      } else {
        const id = o.outfit, info = infoOf(heroOf(sex, id)), slots = (info && info.garments ? info.garments.slots : []).slice(0, 4);
        h = `<header class="gf-head"><span class="eyebrow" id="gf-l">${esc(OEI18n.t('wardrobe.eyebrow'))}</span>
          <h2 id="gf-title"><span class="jp" lang="ja">衣装</span><span class="nm">${esc(OEI18n.t('wardrobe.title'))}</span></h2>
          <p class="sub">${esc(OEI18n.t('wardrobe.sub'))}</p></header>
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.outfit'))}</h3><div class="gf-outfits" data-k="outfit">${outfits(sex).map(([oid], i) => `<button type="button" data-v="${oid}" aria-pressed="${oid === id}"><b>${String(i + 1).padStart(2, '0')}</b><span>${T(`dyn.wardrobe.outfit.${sex}.${oid}`)}</span><small>${T(`dyn.wardrobe.outfit_note.${sex}.${oid}`)}</small></button>`).join('')}</div></div>
          ${slots.map(s => `<div class="gf-group"><h3>${T(`dyn.wardrobe.slot.${s.slot}`)}<em>${T(`dyn.wardrobe.col.${o.col[id][s.slot] || 'camel'}`)}</em></h3><div class="gf-chips" data-k="${s.slot}">${SLOT_COLOURS[s.slot].filter(c => !(id === 'jacket') || lift(s.colour, c)).map(c => chip('data-v', c, OEI18n.t(`dyn.wardrobe.col.${c}`), CLOTH[c], o.col[id][s.slot] === c)).join('')}</div></div>`).join('')}
          <div class="gf-group"><h3>${esc(OEI18n.t('wardrobe.umbrella'))}</h3><div class="gf-chips" data-k="umb">${Object.entries(UMBRELLAS).map(([u, c]) => chip('data-v', u, OEI18n.t(`dyn.wardrobe.umb.${u}`), u === 'none' ? 'transparent' : u === 'clear' ? 'linear-gradient(135deg,rgba(240,246,248,0.7),rgba(240,246,248,0.25))' : c, o.umb === u, u === 'none' ? ' data-none' : '')).join('')}</div>
          <button type="button" class="gf-try" id="gf-try" aria-pressed="${tryUmb}">${esc(OEI18n.t('wardrobe.try_umbrella'))}</button></div>`;
      }
      h += `<div class="gf-acts"><button type="button" class="btn primary" id="gf-done"><span>${esc(OEI18n.t('wardrobe.done'))}</span><kbd>Esc</kbd></button><button type="button" class="btn" id="gf-reset"><span>${esc(OEI18n.t('wardrobe.reset'))}</span></button></div>
        <p class="gf-hint">${esc(ctx.touch && ctx.touch() ? OEI18n.t('wardrobe.hint_touch') : OEI18n.t('wardrobe.hint'))}</p>`;
      el.innerHTML = h;
      el.dataset.which = api.which;
    }
    let tryUmb = false;
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'gf-done') { close(); return; }
      if (b.id === 'gf-try') { tryUmb = !tryUmb; b.setAttribute('aria-pressed', String(tryUmb)); ctx.umbrella(tryUmb); return; }
      const sex = ctx.sex();
      if (b.id === 'gf-reset') {
        if (api.which === 'car') { Object.assign(car, CAR0); save(); ctx.restyleCar(); }
        else { st[sex] = { outfit: 'jacket', umb: 'clear', col: Object.fromEntries(OUTFITS[sex].map(([id, c]) => [id, Object.assign({}, c)])) }; save(); ctx.dressPlayer(); }
        draw(); return;
      }
      const g = b.closest('[data-k]');
      if (!g || !b.dataset.v) return;
      const k = g.dataset.k, v = b.dataset.v;
      if (api.which === 'car') { if (api.setCar(k, v)) ctx.restyleCar(); }
      else if (api.set(sex, k, v)) { if (k === 'outfit') ctx.dressPlayer(); else if (k === 'umb') { if (tryUmb) ctx.umbrella(true); } else ctx.recolour(); }
      const keepFocus = `[data-k="${k}"] [data-v="${v}"]`;
      draw();
      const f = el.querySelector(keepFocus); if (f) f.focus({ preventScroll: true });
    });
    el.addEventListener('change', e => { if (e.target.id === 'gf-plate' && api.setCar('plate', e.target.value)) { ctx.restyleCar(); draw(); } });
    el.addEventListener('input', e => { if (e.target.id === 'gf-plate') { const n = +e.target.value; const pl = el.querySelector('.gf-plate .pl'); if (pl && n >= 1 && n <= 9999) pl.textContent = plateText(n); } });
    if (window.OEI18n && OEI18n.on) OEI18n.on(() => { if (api.on) draw(); });

    // ------------------------------------------------------------ the fitting's camera
    // round the one you are fitting (or the car): az the angle round from in front, the camera at the chest's height
    // (a little over the roof for the car), the card's side of the frame left to it: the subject stands in the other
    // two thirds on a desktop, in the top half over the card on a phone held upright
    const V = (x, y, z) => new THREE.Vector3(x, z, -y);
    const cam = { az: 0, pitch: 0.06, dist: 3, spin: 0, focus: null, h: 0, look: null, drag: null };
    let from = null;
    function frame() {
      const p = ctx.player, c = api.which === 'car' ? ctx.myCar() : null;
      if (c) {
        const s = c.D.st;
        Object.assign(cam, { focus: V(s.x, s.y, s.z + 0.6), h: s.h, dist: 8.4, pitch: 0.17, az: 0.75 });
      } else if (cam.mirror) Object.assign(cam, { focus: V(p.x, p.y, p.z + 1.0), h: p.h, dist: 1.05, pitch: 0.02, az: 0 });
      // (at a mirror, in a room: the camera where the glass is, looking back at you, as you see yourself in it, and as
      // near as the glass; drawn back as far as the fitting's on the street, it stood in the wall behind the mirror)
      else Object.assign(cam, { focus: V(p.x, p.y, p.z + 1.02), h: p.h, dist: 2.75, pitch: 0.05, az: 0.35 });
    }
    function camera(dt) {
      if (!api.on || !cam.focus) return;
      const C = ctx.camera, portrait = innerHeight > innerWidth;
      cam.az += cam.spin * dt;
      const k = ctx.keys ? ctx.keys() : 0;
      if (k) cam.az += k * dt * 1.4;
      // (an umbrella tried open: drawn back and up a little, so that its canopy is in the frame)
      const umbUp = tryUmb && api.which !== 'car', a = cam.h + cam.az, d = cam.dist * (portrait ? (api.which === 'car' ? 1.55 : 1.32) : 1) * (umbUp ? 1.3 : 1), fx = Math.sin(a), fy = Math.cos(a);
      const focus = umbUp ? cam.focus.clone().add(new THREE.Vector3(0, 0.32, 0)) : cam.focus;
      const pos = focus.clone().add(new THREE.Vector3(fx * d * Math.cos(cam.pitch), d * Math.sin(cam.pitch), -fy * d * Math.cos(cam.pitch)));
      // (not under the ground or into a wall behind: drawn in along the line to the subject until clear)
      if (ctx.nav) { const gz = (ctx.nav.eyeGround || ctx.nav.groundBelow)(pos.x, -pos.z, pos.y + 1); if (pos.y < gz + 0.35) pos.y = gz + 0.35; } // (an eye's ground, nav.js eyeGround: not the deck over it)
      C.position.copy(pos);
      C.up.set(0, 1, 0);
      // (the point looked at moved toward the card's side, so the subject stands clear of it)
      const right = new THREE.Vector3(-fy, 0, -fx).normalize(); // (the camera's right, looking back at the subject)
      const look = focus.clone();
      if (portrait) look.y -= d * (cam.mirror ? 0.35 : 0.15); else look.addScaledVector(right, d * (api.which === 'car' ? 0.2 : cam.mirror ? 0.42 : 0.22));
      C.lookAt(look);
      const fov = cam.mirror ? (portrait ? 74 : 60) : portrait ? 46 : 34;
      if (C.fov !== fov) { C.fov = fov; C.updateProjectionMatrix(); }
      cam.look = look;
    }
    // the depth of field: the subject sharp, the street behind it soft (where the tier draws it: atmos.camFx)
    function fx(lensBlur) { return api.on && cam.focus ? { focus: ctx.camera.position.distanceTo(cam.focus), aperture: lensBlur(ctx.camera.fov, ctx.camera.position.distanceTo(cam.focus), api.which === 'car' ? 4 : 2) } : null; }
    // drag to turn round
    const canvas = ctx.canvas;
    if (canvas) {
      canvas.addEventListener('pointerdown', e => { if (api.on) { cam.drag = { x: e.clientX, az: cam.az, pitch: cam.pitch, y: e.clientY }; } });
      addEventListener('pointermove', e => { if (api.on && cam.drag) { cam.az = cam.drag.az - (e.clientX - cam.drag.x) * 0.008; cam.pitch = Math.max(-0.1, Math.min(0.6, cam.drag.pitch + (e.clientY - cam.drag.y) * 0.004)); } });
      addEventListener('pointerup', () => { cam.drag = null; });
      canvas.addEventListener('wheel', e => { if (api.on && !cam.mirror) { cam.dist = Math.max(api.which === 'car' ? 4.2 : 1.6, Math.min(api.which === 'car' ? 10 : 4.6, cam.dist * (e.deltaY > 0 ? 1.08 : 0.93))); e.preventDefault(); } }, { passive: false });
    }
    // (the line from the camera to the one fitted, kept clear of the crowd: people.js still)
    function clear() { return api.on && cam.focus ? { a: ctx.camera.position, b: cam.focus, r: api.which === 'car' ? 1.6 : 0.75 } : null; }
    function key(e) {
      if (!api.on) return false;
      if (e.code === 'Escape' || (e.code === 'Enter' && document.activeElement && document.activeElement.id === 'gf-done')) { close(); return true; }
      return e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'ArrowRight';
    }
    let closing = null;
    function open(opts = {}) {
      const which = opts.which === 'car' ? 'car' : 'clothes';
      if (api.on) { if (api.which !== which) { api.which = which; frame(); } draw(); return closing; }
      if (which === 'car' ? !ctx.canGarage() : !ctx.canFit()) { if (opts.from !== 'harness') ctx.toast(OEI18n.t(which === 'car' ? 'wardrobe.garage.not_here' : 'wardrobe.not_here')); return Promise.resolve(false); }
      api.on = true; api.which = which; tryUmb = false; cam.mirror = which === 'clothes' && opts.from === 'mirror';
      from = { pos: ctx.camera.position.clone(), fov: ctx.camera.fov };
      if (opts.at && which === 'clothes') Object.assign(ctx.player, { h: opts.at.h ?? ctx.player.h });
      frame();
      draw();
      el.hidden = false;
      ctx.stage.classList.add('fitting');
      ctx.held(true);
      requestAnimationFrame(() => { const f = el.querySelector('[aria-pressed="true"]') || el; f.focus({ preventScroll: true }); });
      return (closing = new Promise(res => { api.done = res; }));
    }
    function close() {
      if (!api.on) return;
      api.on = false;
      el.hidden = true;
      ctx.stage.classList.remove('fitting');
      if (tryUmb) { tryUmb = false; ctx.umbrella(false); }
      ctx.held(false);
      if (from) { ctx.camera.fov = from.fov; ctx.camera.updateProjectionMatrix(); }
      ctx.crane(cam.look);
      const d = api.done; api.done = null; closing = null;
      if (d) d(true);
    }
    live = api;
    return api;
  }
  // a home's mirror (home.js, on its own branch) and anything else that would dress you: the walk's wardrobe, if it can
  // open where you stand
  document.addEventListener('bh-wardrobe', e => { if (live) live.open(Object.assign({}, e.detail || {})); });
  return { create, available: () => !!live && !live.on && live.canOpen(), open: opts => (live ? live.open(opts || {}) : Promise.resolve(false)),
    garage: opts => (live ? live.open(Object.assign({}, opts, { which: 'car' })) : Promise.resolve(false)), plateText, heroOf, OUTFITS, CLOTH, SLOT_COLOURS, PAINT, RIMS, TINTS };
})();
