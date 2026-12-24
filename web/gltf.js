// The one GLTFLoader every page makes (the city viewer and the game through index.html's
// THREE.GLTFLoader, the reef sites by importing it), so a model reaches every device that can
// draw it rather than the simple stand-ins:
//   - The shared models are meshopt-compressed (EXT_meshopt_compression, pipeline/meshopt_glb.mjs;
//     issue 148). meshoptimizer's decoder runs in WebAssembly; where there is none (iOS Lockdown
//     Mode, some locked-down browsers) its pure-JavaScript reference decoder (MIT,
//     vendor/meshoptimizer/) decodes them instead: slower, but a person stays a person.
//   - It decodes in two workers (MeshoptDecoder.useWorkers), off the main thread.
//   - A download that fails (a phone dropping a request between cells, a server hiccup) is tried
//     again twice, after 0.8 s and 2.4 s, before the loader gives up on it.
import { Texture } from 'three';
import { GLTFLoader as GLTFLoaderBase } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder as WasmDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const wasm = WasmDecoder.supported && await WasmDecoder.ready.then(() => true, () => false);
export const MeshoptDecoder = wasm ? WasmDecoder
  : (await import(new URL('./vendor/meshoptimizer/meshopt_decoder_reference.js', import.meta.url).href)).MeshoptDecoder;
if (!wasm) console.warn('No WebAssembly: the models are decoded in JavaScript');
// the decoding in workers, off the main thread (issue 201): a streamed model (an NPC's character, the
// helicopter) is decoded without holding up a frame, and the loader's models in parallel. Two at most,
// one on a two-core device; where workers can't be made, decodeGltfBufferAsync decodes here as before.
if (wasm && WasmDecoder.useWorkers && typeof Worker === 'function') {
  try { WasmDecoder.useWorkers(Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 1))); } catch (e) { /* decoded on the main thread */ }
}

const RETRY_MS = [800, 2400];

// A model's pictures for a set that draws them smaller or not at all (loader.oeSmall: hero.js on the low tier). GLTFLoader
// decodes every picture of a model at its full size, all at once, and its owner made them smaller after: the Scramble's
// 30 pictures were 89 MB decoded at once (and their halves beside them), the renderer's memory 841 -> 944 MB in a phone's
// first seconds of the title, where an iPhone's tab died 0.3 s after its title (29 November 2026; tools/mem_timeline.js).
// Here a picture the set will not draw (oeSmall.drop: one a material uses only as its normal or metal-roughness map, which
// the low tier lets go) is not decoded at all; the rest are decoded one at a time, every model's in one queue, and one the
// set draws smaller (as a colour, emissive or occlusion map) is made smaller at once and its full size let go, so that
// at most one full-size picture is held. A texture made so says it (userData.oeSmall), and its owner does not halve it again.
let picQueue = Promise.resolve();
const picStats = globalThis.OESmallStats = { dropped: 0, small: 0, full: 0 }; // (tools/mem_check.js holds a phone's level to it)
function smallPictures(parser, loader) {
  const o = loader.oeSmall;
  if (!o || /[?&]small=off\b/.test(location.search)) return { name: 'OE_small' }; // (?small=off: as before, to measure against)
  const J = parser.json, uses = new Map();
  const src = t => (t ? (t.source != null ? t.source : ['EXT_texture_webp', 'EXT_texture_avif', 'KHR_texture_basisu'].map(k => t.extensions && t.extensions[k] && t.extensions[k].source).find(v => v != null)) : null);
  const mark = (info, slot) => { if (!info) return; const i = src((J.textures || [])[info.index]); if (i == null) return; if (!uses.has(i)) uses.set(i, new Set()); uses.get(i).add(slot); };
  const walk = (v, key) => { // every texture a material names, by the slot it fills (an extension's: drawn as it is)
    if (!v || typeof v !== 'object') return;
    if (v.index != null && key) { mark(v, key === 'baseColorTexture' || key === 'emissiveTexture' || key === 'occlusionTexture' ? 'small' : key === 'normalTexture' || key === 'metallicRoughnessTexture' ? 'drop' : 'full'); return; }
    for (const [k, x] of Object.entries(v)) walk(x, /Texture$/.test(k) ? k : null);
  };
  for (const m of J.materials || []) walk(m, null);
  const kind = i => { const u = uses.get(i); return !u ? 'full' : u.has('full') ? 'full' : u.has('small') ? 'small' : o.drop ? 'drop' : 'full'; };
  const base = parser.loadImageSource.bind(parser), mine = new Map();
  parser.loadImageSource = (i, ld) => {
    if (!mine.has(i)) {
      const k = kind(i);
      picStats[k === 'drop' ? 'dropped' : k]++;
      mine.set(i, k === 'drop' ? Promise.resolve(Object.assign(new Texture(), { userData: { oeSmall: 'dropped' } }))
        : (picQueue = picQueue.catch(() => {}).then(() => base(i, ld).then(async tex => {
          const img = tex.image, to = k === 'small' && img && img.width && o.size ? o.size(img.width, img.height) : null;
          if (to && window.createImageBitmap && (to[0] < img.width || to[1] < img.height)) {
            let out = null;
            try { out = await createImageBitmap(img, { resizeWidth: to[0], resizeHeight: to[1], resizeQuality: 'medium', imageOrientation: 'from-image' }); } catch (e) { out = null; }
            if (out) { if (img.close) img.close(); tex.image = out; tex.userData.oeSmall = true; tex.needsUpdate = true; }
          }
          return tex;
        }))));
    }
    return mine.get(i).then(t => t.clone());
  };
  return { name: 'OE_small' };
}
export class GLTFLoader extends GLTFLoaderBase {
  constructor(manager) {
    super(manager);
    this.setMeshoptDecoder(MeshoptDecoder);
    // a phone's pictures as ASTC blocks (tex.js, issue 443): a model's colour textures packed before it is handed over
    // (a loader whose owner makes its pictures smaller first sets oeTex = false and packs them after: people.js, hero.js)
    if (globalThis.OETex) this.register(() => globalThis.OETex.gltf(this));
    this.register(parser => smallPictures(parser, this));
  }
  load(url, onLoad, onProgress, onError) {
    let tries = 0;
    const came = e => { if (globalThis.OEBoot && OEBoot.moved) OEBoot.moved(); if (onProgress) onProgress(e); }; // (a big model on a slow line is a load that moves: index.html's still minute)
    const attempt = () => super.load(url, onLoad, came, err => {
      if (tries < RETRY_MS.length) setTimeout(attempt, RETRY_MS[tries++]);
      else if (onError) onError(err);
      else console.error(err);
    });
    attempt();
  }
}
