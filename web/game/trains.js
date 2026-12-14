// The railway: the trains of the lines through Shibuya running past and stopping at its stations, on the tracks
// game.json "trains" carries (cities/shibuya/rail.py lays them from OpenStreetMap's tracks; docs/RAIL.md).
//
//   tracks    each a course at rail level in the direction of travel ([x, y, z, ...] in decimetres), the
//             distance along it where a stopping train's middle rests (stop_m) and its platform's number,
//             and the stretch its cars are drawn on (hide_m: between the train sheds' mouths at the ends; dark:
//             stretches inside a building, where they are not)
//   services  what runs on a track: the stock, the number of cars, a headway and an offset in seconds,
//             whether it stops, and the hours when it runs through instead (rapid_h)
//   station   its name, where it is, and how far its announcements carry (hear_m)
//
// A train's place is a function of the time alone (cruise, brake at 0.9 m/s2, stand, pull away), so the
// timetable needs no state and a harness can ask where any train is at any second. The cars are drawn
// instanced, one draw call per material of each kind of car, whatever the number of trains.
//
// Sound (audio.js): each of the nearest trains has its rumble, its wheels over the rail joints and its
// motors' whine, placed left or right of the camera; the platform's chime and announcements, the
// departure melody and the doors' chime play while you are within the station's hearing. The
// announcements are spoken by the browser's own voices (speechSynthesis, Japanese then English) where
// it has them, and always shown as a caption. Nothing sounds when no train is near and nothing is said.
'use strict';
window.OETrains = (function () {
  const W = (x, y, z) => new THREE.Vector3(x, z, -y);
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  const ACC = 0.9, DWELL = 26;
  const HEAR = 240; // a train is heard from this far (m): from the station and the streets beside the line, not across the city

  // a track's "dark" stretches, [[m0, m1], ...] along its course: inside a building (a station the city model draws as
  // a box round its platforms), where its cars are not drawn, as past its hide_m
  const inDark = (tr, d) => { const D = tr.dark; if (!D) return false; for (let i = 0; i < D.length; i++) if (d > D[i][0] && d < D[i][1]) return true; return false; };
  // a course in decimetres [x, y, z, ...] -> { L, at(d) }: the position and bearing d metres along it
  function course(p) {
    const n = p.length / 3, xs = new Float32Array(n), ys = new Float32Array(n), zs = new Float32Array(n), s = new Float32Array(n);
    for (let k = 0; k < n; k++) { xs[k] = p[k * 3] / 10; ys[k] = p[k * 3 + 1] / 10; zs[k] = p[k * 3 + 2] / 10; if (k) s[k] = s[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]); }
    const L = s[n - 1];
    function at(d, out) {
      const dd = Math.max(0, Math.min(L, d));
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= dd) lo = m; else hi = m; }
      const t = (dd - s[lo]) / Math.max(1e-6, s[hi] - s[lo]), dx = xs[hi] - xs[lo], dy = ys[hi] - ys[lo], l = Math.hypot(dx, dy) || 1;
      // past either end the course runs straight on, so a train comes in from and goes out to beyond it
      out.x = xs[lo] + dx * t + (d - dd) * dx / l; out.y = ys[lo] + dy * t + (d - dd) * dy / l; out.z = zs[lo] + (zs[hi] - zs[lo]) * t;
      return out;
    }
    return { L, at };
  }

  // a course's curvature at d (1 / radius, m^-1): its heading 10 m either side, for the wheels' squeal on a tight curve
  const cA = {}, cB = {}, cC = {};
  function curveAt(c, d) {
    c.at(d - 10, cA); c.at(d, cB); c.at(d + 10, cC);
    const h1 = Math.atan2(cB.x - cA.x, cB.y - cA.y), h2 = Math.atan2(cC.x - cB.x, cC.y - cB.y);
    let dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    return Math.abs(dh) / 10;
  }

  // ------------------------------------------------------------ the rolling stock
  // Model frame: +z forward, +y up from the top of the rail, +x to the left. Each kind of car is a list of
  // [material, geometry]; the materials are shared by every kind.
  // Dimensions: JR East's 20 m commuter stock (E233, E235: 19.5 m body, 2.95 m wide, 3.62 m to the roof,
  // floor 1.13 m over the rail, four pairs of doors a side 1.3 m wide); the Ginza line's 1000 series below.
  const STOCK = {
    // model: the Blender car railstock.glb draws it with (blender/build_railstock.py), its line's colours painted on
    // the materials Door, Band, Band2, Top and Face (null leaves the steel bare); lamp: the head and tail lamps'
    // place (ahead of the car's middle, out to each side, up from the rail)
    // vvvf: the motors' inverter as it is heard (audio.js train): the E235's SiC, the E233's IGBT, the Ginza 1000's PMSM
    // led: the stock's row in the destination displays' picture (pipeline/rail_led.py STOCKS, displayMat)
    e235: { vvvf: 'sic', led: 0, len: 20, band: null, door: '#8fc31f', face: '#8fc31f', top: '#8fc31f', pan: [1, 4, 7, 9], model: 'Commuter' },            // Yamanote: yellow-green doors and face
    e233s: { vvvf: 'igbt', led: 1, len: 20, band: ['#00ac9a'], door: null, face: '#00ac9a', top: '#00ac9a', pan: [1, 4, 7], model: 'Commuter', saloon: 'litS' },            // Saikyo: a green band
    e233t: { vvvf: 'igbt', led: 2, len: 20, band: ['#f68b1e', '#0d6b38'], door: null, face: '#f68b1e', top: '#f68b1e', pan: [2, 5, 8, 11, 13], model: 'Commuter', saloon: 'litS' }, // Shonan-Shinjuku: orange over green
    // the Ginza line's 1000 series (docs/RAIL.md): six cars of 16 m, 2.55 m wide, lemon yellow all over with a red-lead roof,
    // an orange line over a dark blue one; 600 V from the third rail, so no pantograph. geom: its shape for the stand-in
    // (the box model drawn until the Blender cars have loaded), its doors (DOOR.ginza) and its lamps
    // (leanNear: false: a phone's lean tier draws its far copy alone, near or not: its cars run on a viaduct and in a
    // station a phone's player seldom stands within 15 m of, and the near copy held 1.8 MB of frame 5's budget, December 2026)
    ginza1000: { vvvf: 'pmsm', led: 3, leanNear: false, len: 16, body: '#f6c800', roofc: '#a5452c', band: ['#f08300', '#1c2f6b'], door: null, face: null, top: null, pan: [], model: 'Ginza',
      geom: { L: 15.6, w: 2.55, top: 3.465, floor: 1.0, bogies: 5.25, doors: [-5.1, 0, 5.1], wins: [[-7.3, -6.05], [-3.95, -1.0], [1.0, 3.95], [6.05, 7.3]] },
      doors: 'ginza', lamp: [7.8, 0.82, 2.95], saloon: 'litG' },
  };
  let MATS = null;
  // A saloon seen through its windows, by interior mapping: each pixel of the glass follows the ray from the eye on into
  // the car's inside, in the car's own frame (so it holds for every instance), and shades what it meets first. The shell:
  // the far side (its doors, each pair of leaves with their windows and the two screens over them; between the doors the
  // bench's back, the windows, the luggage rack's shadow and the adverts over it), the floor, the ceiling with its two
  // lines of lamps and the air duct's louvres between them, and the car's ends with the gangway door. In it, as solids the
  // ray is tested against: the benches (the cushion's top and its front, a seam between each place), the tall partitions at
  // the benches' ends by the doors, the stainless poles at the partitions and between the third and fourth places of a
  // seven-place bench, the strap rails over the benches' front edge with a strap every 0.27 m, and the racks over the
  // benches. The layout is the cars' own (blender/build_railstock.py): the doors' centres and the body's length. Edges are
  // softened by the pixel's footprint at its depth, so a far pole or strap fades rather than crawls. By day it is dim behind
  // the reflections, as a carriage is; after dark it is the carriage's own light. The decks: [floor, ceiling, window
  // bottom, window top] for each (a double-decker has two, chosen by the height on the glass). People are seated on the
  // benches as solids the ray meets (a body, a head, the far side's legs), not shapes painted on its walls, which read as cut-outs.
  // What stands in the saloon (S_FULL), by tier: the benches, the people on them, the partitions, poles, straps and racks on
  // a desktop's tiers; on a phone's lean tier the benches and the people alone (S_LEAN): with the glass filling a phone's
  // screen the whole saloon took 3.8 times the shell's time a pixel (tools/saloon_cost.sh), and the poles, partitions and
  // straps, the most of it, are a few pixels wide on a phone's screen. The shell alone with neither
  let SALOON_MODE = null;
  // (written into the shader's text and its cache key, not the material's defines: the cars' glass are copies of these
  // materials, and a MeshStandardMaterial's copy sets its defines back to three.js's own, so a define never reached a car)
  const saloonMode = () => (SALOON_MODE != null ? SALOON_MODE : window.OEQuality && OEQuality.city().lean ? 'lean' : 'full');
  const saloonDefs = mode => (mode === 'shell' ? '' : mode === 'lean' ? '#define S_FULL\n#define S_LEAN\n' : '#define S_FULL\n');
  // the people seated in the saloons: one atlas for every car (tools/bake_saloon_people.js), its mipmaps the footprint's
  let PEOPLE = null;
  const saloonPeople = () => {
    if (PEOPLE) return PEOPLE;
    const t = new THREE.TextureLoader().load('assets/vehicles/saloon_people.webp');
    if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return (PEOPLE = { value: t });
  };
  function saloon(decks, o = {}) {
    const iw = o.iw || 1.36, seat = o.seat || '#2f5d7c', cush = o.cush || seat, floor = o.floor || '#8c877c', strap = o.strap || '#dcdcd4', ring = !!o.ring, tactile = !!o.tactile, hl = o.hl || 9.75, doors = o.doors || [-7.23, -2.41, 2.41, 7.23], key = decks.map(d => d.join(',')).join('|');
    // (a pole between the third and fourth places of a bench between two doors: the bench from 0.72 m past one door's centre)
    const mids = []; for (let i = 0; i + 1 < doors.length; i++) mids.push(doors[i] + 0.72 + 3 * 0.465);
    const m = new THREE.MeshStandardMaterial({ color: lin('#0b1115'), roughness: 0.04, metalness: 0.25, emissive: lin('#ffffff'), emissiveIntensity: 0.42 });
    const glsl = v => v.toFixed(3), arr = a => `float[${a.length}](${a.map(glsl).join(', ')})`, col = hex => `vec3( ${lin(hex).toArray().map(glsl).join(', ')} )`;
    m.onBeforeCompile = sh => {
      sh.uniforms.uNight = OEKit.shared.night; sh.uniforms.uPeople = saloonPeople();
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLit; varying vec3 vEyeL; varying float vCar;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  vLit = position;
#ifdef USE_INSTANCING
  vCar = float( gl_InstanceID );
  vEyeL = ( inverse( modelMatrix * instanceMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
#elif defined( USE_BATCHING )
  // (a car in a batch: its own place is the batch's matrix. Without it the eye was taken in the batch's frame, not
  // the car's, its rays went astray in the saloon and found its walls far off: a standing train's windows black at
  // night from its platform, December 2026)
  vCar = batchingMatrix[ 3 ].x * 0.37 + batchingMatrix[ 3 ].z * 0.71;
  vEyeL = ( inverse( modelMatrix * batchingMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
#else
  vCar = 0.0;
  vEyeL = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
#endif`);
      const deck = decks.length > 1 ? `vLit.y > ${glsl((decks[0][3] + decks[1][2]) / 2)}` : 'false';
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${saloonDefs(saloonMode())}uniform float uNight;
varying vec3 vLit; varying vec3 vEyeL; varying float vCar;
float litHash( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
uniform sampler2D uPeople;
// the pixel's footprint at a depth s past the glass: the glass's own on the screen (its derivatives), carried on along the ray
float sPA, sDG;
float sPx( float s ) { return max( sPA * ( sDG + s ), 1e-4 ); }
#define S_ND ${doors.length}
#define S_NM ${mids.length}
#define S_IW ${glsl(iw)}
#define S_HL ${glsl(hl)}
#define S_SEAT ${col(seat)}
#define S_CUSH ${col(cush)}
#define S_FLOOR ${col(floor)}
#define S_STRAP ${col(strap)}
${ring ? '#define S_RING\n' : ''}${tactile ? '#define S_TACTILE\n' : ''}#define S_WALL vec3( 0.72, 0.73, 0.70 )
#define S_EXPO 1.35
#define S_STEEL vec3( 0.72, 0.74, 0.76 )
#define S_XS ( S_IW - 0.5 )
// (inside [a, b] at x, its edges softened over w)
float sBand( float x, float a, float b, float w ) { return clamp( min( x - a, b - x ) / w + 0.5, 0.0, 1.0 ); }
// the signed distance along the car from the nearest door's centre
float sDoor( float z ) { const float DZ[S_ND] = ${arr(doors)}; float d = 1e3; for ( int i = 0; i < S_ND; i++ ) { float e = z - DZ[i]; if ( abs( e ) < abs( d ) ) d = e; } return d; }
// on a bench's length (between the partitions and short of the car's ends)
float sBench( float z ) { return step( 0.72, abs( sDoor( z ) ) ) * step( abs( z ), S_HL - 0.12 ); }
// a thing met nearer than the shell: kept if nearer than the nearest so far, its colour laid over by its cover
void sTake( float s, float cov, vec3 c, inout float sN, inout float cN, inout vec3 colN ) { if ( cov > 0.01 && s > 0.0 && s < sN ) { sN = s; cN = cov; colN = c; } }
vec3 saloonAt( vec3 ro, vec3 rd, vec4 D ) {
  // D: floor, ceiling, window bottom, window top
  float F = D.x, C = D.y, WB = D.z, WT = D.w;
  float sx = ro.x > 0.0 ? 1.0 : -1.0;
  float tx = rd.x * sx < -1e-4 ? ( -sx * S_IW - ro.x ) / rd.x : 1e4;
  float ty = rd.y < 0.0 ? ( F - ro.y ) / rd.y : ( C - ro.y ) / max( rd.y, 1e-4 );
  float tz = abs( rd.z ) > 1e-4 ? ( sign( rd.z ) * S_HL - ro.z ) / rd.z : 1e4;
  float t = min( tx, min( ty, tz ) );
  vec3 h = ro + rd * t;
  float px = sPx( t ); // (the pixel's footprint at that depth)
  vec3 outside = mix( vec3( 0.75, 0.82, 0.88 ), vec3( 0.05, 0.06, 0.08 ) + 0.16 * S_WALL, uNight );
  vec3 c;
  if ( t == tz ) { // the car's end: the gangway door, its window on the next car's light
    float gd = sBand( h.x, -0.42, 0.42, px ) * sBand( h.y, F, F + 1.86, px );
    float gw = sBand( h.x, -0.28, 0.28, px ) * sBand( h.y, F + 0.95, F + 1.72, px );
    c = mix( S_WALL * 0.92, S_STEEL * 0.85, gd );
    c = mix( c, S_WALL * 0.45, gw );
  } else if ( t == tx ) { // the far side
    float u = ( h.y - F ) / ( C - F ), dz = sDoor( h.z ), ad = abs( dz );
    if ( ad < 0.66 ) { // a pair of door leaves, their windows, the black line where they meet, the two screens over them
      float leaf = sBand( h.y, F, F + 1.85, px );
      float win = sBand( ad, 0.07, 0.58, px ) * sBand( h.y, F + 0.92, F + 1.78, px );
      c = mix( S_WALL * 0.95, S_STEEL, leaf );
      c = mix( c, outside, win );
      c = mix( c, vec3( 0.03 ), ( 1.0 - sBand( ad, 0.012, 1.0, px ) ) * leaf );
      float scr = sBand( ad, 0.03, 0.40, px ) * sBand( h.y, F + 1.90, C - 0.03, px );
      float rows = mix( step( 0.5, fract( ( h.y - F ) * 38.0 ) ), 0.5, smoothstep( 0.006, 0.013, px ) ) * step( ad, 0.36 ) * step( 0.06, ad ); // (rows of 2.6 cm: their average under two pixels)
      vec3 sc = dz < 0.0 ? mix( vec3( 0.02, 0.05, 0.12 ), vec3( 1.1 ), 0.45 * rows ) : vec3( 0.5 + 0.5 * litHash( floor( h.z * 3.0 ) + vCar ), 0.55, 0.45 + 0.4 * litHash( vCar + 3.0 ) ) * 1.3;
      c = mix( c, vec3( 0.02 ), sBand( ad, 0.01, 0.42, px ) * sBand( h.y, F + 1.88, C - 0.01, px ) );
      c = mix( c, sc, scr );
    } else { // the bench's back, the windows, the rack's shadow, the adverts
      float back = sBand( h.y, F + 0.43, WB - 0.03, px ) * sBench( h.z );
      float kick = sBand( h.y, F - 1.0, F + 0.12, px ) * sBench( h.z );
      float win = sBand( h.y, WB, WT, px ) * sBand( ad, 0.80, 1e3, px );
      float pane = mix( sBand( fract( h.z / 1.45 ), 0.03, 0.97, px / 1.45 ), 0.94, smoothstep( 1.45 / 8.0, 1.45 / 4.0, px ) );
      float adv = sBand( h.y, WT + 0.14, C - 0.08, px ) * mix( sBand( fract( h.z / 1.2 ), 0.06, 0.94, px / 1.2 ), 0.88, smoothstep( 1.2 / 8.0, 1.2 / 4.0, px ) );
      vec3 adc = mix( vec3( 0.9, 0.86, 0.75 ), vec3( 0.55 + 0.4 * litHash( floor( h.z / 1.2 ) ), 0.5, 0.4 + 0.5 * litHash( floor( h.z / 1.2 ) + 7.0 ) ), 0.6 );
      c = S_WALL;
      c = mix( c, S_SEAT * 0.85, back );
      c = mix( c, vec3( 0.06 ), kick );
      c = mix( c, outside * pane + S_WALL * 0.4 * ( 1.0 - pane ), win );
      c = mix( c, c * 0.55, sBand( h.y, WT, WT + 0.13, px ) * sBench( h.z ) ); // (under the rack)
      c = mix( c, adc, adv );
    }
    c *= 0.85 + 0.15 * u;
  } else if ( rd.y < 0.0 ) { // the floor: a paler aisle, the shade under the benches, the doors' sills
    c = S_FLOOR * ( 1.0 + 0.12 * ( 1.0 - smoothstep( 0.4, 0.6, abs( h.x ) ) ) );
#ifdef S_TACTILE
    c = mix( c, vec3( 0.62, 0.46, 0.04 ), sBand( abs( h.x ), S_IW - 0.62, S_IW - 0.32, px ) * step( abs( sDoor( h.z ) ), 0.7 ) ); // (the yellow line inside the doors)
#endif
    c *= 1.0 - 0.6 * sBand( abs( h.x ), S_IW - 0.5, 1e3, px ) * sBench( h.z );
    c = mix( c, vec3( 0.7, 0.7, 0.68 ), sBand( abs( h.x ), S_IW - 0.12, 1e3, px ) * step( abs( sDoor( h.z ) ), 0.66 ) );
  } else { // the ceiling: two lines of lamps, the duct's louvres between them
    float lamp = sBand( abs( h.x ), 0.46, 0.58, px );
    float duct = sBand( abs( h.x ), -1.0, 0.2, px );
    float louvre = mix( step( 0.5, fract( h.z * 12.0 ) ), 0.5, smoothstep( 0.02, 0.06, px ) );
    c = vec3( 0.86, 0.87, 0.86 ) * ( 1.0 - 0.35 * duct * louvre ) + lamp * vec3( 2.2 );
  }
  // what stands in the saloon, nearer than the shell
  float sN = t, cN = 0.0; vec3 colN = vec3( 0.0 );
#ifdef S_FULL
  // the benches: the cushion's top (both sides) and the far one's front
  if ( rd.y < 0.0 ) { float s = ( F + 0.43 - ro.y ) / rd.y; vec3 p = ro + rd * s;
    float pw = sPx( s ), seam = 1.0 - 0.25 * ( 1.0 - sBand( fract( ( abs( sDoor( p.z ) ) - 0.72 ) / 0.465 ), 0.02, 0.98, pw / 0.465 ) );
    seam = mix( seam, 0.99, smoothstep( 0.465 / 8.0, 0.465 / 4.0, pw ) );
    sTake( s, sBand( abs( p.x ), S_IW - 0.55, S_IW + 0.1, px ) * sBench( p.z ), S_CUSH * 1.15 * seam, sN, cN, colN ); }
  if ( rd.x * sx < -1e-4 ) { float s = ( -sx * ( S_IW - 0.55 ) - ro.x ) / rd.x; vec3 p = ro + rd * s;
    vec3 fc = mix( vec3( 0.06 ), S_CUSH * 0.7, step( F + 0.12, p.y ) );
    sTake( s, sBand( p.y, F, F + 0.43, px ) * sBench( p.z ), fc, sN, cN, colN ); }
#ifndef S_LEAN
  // the racks over the benches, seen from under
  if ( rd.y > 0.0 ) { float s = ( WT + 0.06 - ro.y ) / rd.y; vec3 p = ro + rd * s;
    float slat = mix( step( 0.5, fract( p.x * 25.0 ) ), 0.5, smoothstep( 0.02, 0.05, px ) );
    sTake( s, 0.85 * sBand( abs( p.x ), S_IW - 0.32, S_IW + 0.1, px ) * sBench( p.z ), mix( vec3( 0.3 ), S_STEEL, slat ), sN, cN, colN ); }
  // the partitions at the benches' ends, and the poles at them and in a bench's middle
  { const float DZ[S_ND] = ${arr(doors)}; const float MZ[S_NM] = ${arr(mids)};
    if ( abs( rd.z ) > 1e-4 ) for ( int i = 0; i < S_ND; i++ ) for ( int k = -1; k <= 1; k += 2 ) {
      float s = ( DZ[i] + float( k ) * 0.70 - ro.z ) / rd.z; vec3 p = ro + rd * s;
      // (a frosted panel in a stainless frame: the panel lets the far side through a little)
      float frame = 1.0 - sBand( abs( p.x ), S_IW - 0.56, S_IW - 0.04, px ) * sBand( p.y, F + 0.06, F + 1.66, px );
      sTake( s, mix( 0.8, 1.0, frame ) * sBand( abs( p.x ), S_IW - 0.6, S_IW + 0.1, px ) * sBand( p.y, F, F + 1.72, px ), mix( S_WALL * 0.68, S_STEEL * 1.1, frame ), sN, cN, colN ); }
    vec2 d2 = rd.xz; float dd = max( dot( d2, d2 ), 1e-6 );
    for ( int i = 0; i < S_ND + S_NM; i++ ) for ( int k = 0; k < 4; k++ ) {
      float zc = i < S_ND ? DZ[i] + ( k < 2 ? -0.72 : 0.72 ) : MZ[i - S_ND];
      if ( i >= S_ND && k >= 2 ) continue;
      vec2 cxz = vec2( ( k == 0 || k == 2 ? 1.0 : -1.0 ) * ( S_IW - 0.6 ), zc );
      float s = dot( cxz - ro.xz, d2 ) / dd; vec3 p = ro + rd * s;
      float dist = length( p.xz - cxz ), pw = sPx( s );
      float cov = ( 1.0 - smoothstep( 0.018, 0.018 + pw, dist ) ) * min( 1.0, 0.036 / pw ) * sBand( p.y, F, C, pw );
      sTake( s, cov, S_STEEL * 1.25, sN, cN, colN ); } }
  // the strap rails over the benches' front edge, and the straps
  if ( abs( rd.x ) > 1e-4 ) for ( int k = -1; k <= 1; k += 2 ) {
    float s = ( float( k ) * S_XS - ro.x ) / rd.x; vec3 p = ro + rd * s;
    float pw = sPx( s );
    float rail = sBand( p.y, C - 0.17, C - 0.13, pw );
    float q = ( fract( p.z / 0.27 ) - 0.5 ) * 0.27;
    float belt = sBand( q, -0.011, 0.011, pw ) * sBand( p.y, F + 1.62, C - 0.15, pw );
    float hy = ( p.y - F - 1.47 ) / 0.15; // (the handle: a triangle of white resin, 0.15 m high)
#ifdef S_RING
    float ring = sBand( abs( length( vec2( q, p.y - F - 1.545 ) ) - 0.065 ), -1.0, 0.011, pw ); // (a ring)
#else
    float ring = sBand( hy, 0.0, 1.0, pw / 0.15 ) * sBand( abs( q ), 0.06 * ( 1.0 - hy ) - 0.012, 0.06 * ( 1.0 - hy ) + 0.006, pw ) + sBand( hy, -0.08, 0.1, pw / 0.15 ) * sBand( q, -0.06, 0.06, pw );
#endif
    float strap = max( belt, min( 1.0, ring ) );
    // (straps 0.27 m apart under four pixels: their average across the row, not the row of them, which crawled)
    float avg = 0.08 * sBand( p.y, F + 1.62, C - 0.15, pw ) + 0.22 * sBand( p.y, F + 1.47, F + 1.62, pw );
    strap = mix( strap, avg, smoothstep( 0.27 / 4.0, 0.27 / 2.0, pw ) ) * step( abs( p.z ), S_HL - 0.3 );
    sTake( s, max( rail * min( 1.0, 0.04 / pw ), strap ), mix( S_STRAP, S_STEEL, rail ), sN, cN, colN ); }
#endif
  // people seated on the benches, about two places in five taken (by the car, the bench and the place): the crowd's own
  // walkers, seated and baked from three sides (tools/bake_saloon_people.js: saloon_people.webp, a row a view, a column a
  // person), met by the ray in the plane over the cushion. The far side's turn their front to the glass, or three-quarters
  // when the ray comes along the car; the near side's their back. Sampled at the pixel's own footprint, so a far one is
  // the average of its picture, not a crawl of its texels
  if ( abs( rd.x ) > 1e-4 ) for ( int k = -1; k <= 1; k += 2 ) {
    float sd = float( k ), far = step( sd * sx, 0.0 ), s = ( sd * ( S_IW - 0.32 ) - ro.x ) / rd.x; vec3 p = ro + rd * s;
    float dz = sDoor( p.z ), loc = abs( dz ) - 0.72, i = floor( loc / 0.465 ), u = ( fract( loc / 0.465 ) - 0.5 ) * 0.465;
    float who = litHash( i * 7.13 + ( p.z - dz ) * 0.37 + sd * 3.1 + vCar * 1.7 ), ty = ( p.y - F ) / 1.4;
    if ( s <= 0.0 || who > 0.42 || loc < 0.0 || sBench( p.z ) < 0.5 || ty < 0.0 || ty > 1.0 ) continue;
    float row = far < 0.5 ? 2.0 : abs( rd.z ) > 0.5 * abs( rd.x ) ? 1.0 : 0.0;
    float su = clamp( u / 0.5, -0.49, 0.49 );
    if ( row > 0.5 && row < 1.5 && rd.z * sd > 0.0 ) su = -su; // (three-quarters, turned the way the ray comes)
    float col = floor( fract( who * 53.0 ) * 6.0 ), pw = sPx( s );
    vec2 uv = vec2( ( col + su + 0.5 ) / 6.0, 1.0 - ( row + 1.0 - ty ) / 3.0 );
    vec4 tp = textureGrad( uPeople, uv, vec2( pw / 3.0, 0.0 ), vec2( 0.0, pw / 4.2 ) );
    sTake( s, tp.a, tp.rgb * 0.85, sN, cN, colN ); }
#endif
  c = mix( c, colN, cN );
  // the light falling off with depth, and the exposure. After dark the lit saloon is the brightest thing on a car's side,
  // brighter than its steel under the platform's lights (litBody), as a photograph from the platform has it. At 0.62 the
  // windows had come down to the steel's grey once the platform's light was on the steel, and a standing train read as
  // unlit. At 1.35 they are 4.7 times the steel on a desktop and 2.75 times on a phone's lean tier, seen along the cars of
  // a train standing at Shibuya; tools/saloon_window.sh fails under 3.0 and 2.0 (at 0.62: 2.19 and 1.27)
  return c * exp( -sN * 0.06 ) * S_EXPO;
}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec4 D = ${deck} ? vec4( ${decks[decks.length - 1].map(glsl).join(', ')} ) : vec4( ${decks[0].map(glsl).join(', ')} );
    vec3 rd = normalize( vLit - vEyeL );
    sDG = length( vLit - vEyeL ); sPA = length( fwidth( vLit ) ) / max( sDG, 1e-3 ) * 0.7;
    float pane = 0.9 + 0.2 * litHash( floor( vLit.z / 1.6 ) + vCar * 3.7 );
    totalEmissiveRadiance *= saloonAt( vLit, rd, D ) * pane; }`);
    };
    m.customProgramCacheKey = () => `train-saloon10|${saloonMode()}|${key}|${iw}|${seat}|${hl}|${doors.join(',')}`;
    return m;
  }
  // Stainless steel as it is on a carriage's side: a fine grain along the car that breaks the reflections up,
  // the gloss varying a little from sheet to sheet, and the grime of the line gathering towards the sill and the
  // underframe, streaked down from the doors and windows. All in the car's own frame, so every instance has it.
  function stainless(m) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSteel;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSteel = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSteel;
float steelHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  { float low = 1.0 - smoothstep( 0.95, 1.9, vSteel.y );
    float streak = steelHash( vec2( floor( vSteel.z * 9.0 ), 3.0 ) ) * ( 1.0 - smoothstep( 1.2, 2.9, vSteel.y ) );
    float sheet = steelHash( vec2( floor( vSteel.z / 2.4 ), floor( vSteel.y / 1.1 ) ) );
    diffuseColor.rgb *= ( 1.0 - 0.32 * low - 0.1 * streak ) * ( 0.96 + 0.06 * sheet ); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  { float grain = steelHash( vec2( floor( vSteel.y * 260.0 ), floor( vSteel.z * 3.0 ) ) );
    float low = 1.0 - smoothstep( 0.95, 1.9, vSteel.y );
    roughnessFactor = clamp( roughnessFactor + 0.12 * ( grain - 0.5 ) + 0.25 * low + 0.06 * steelHash( vec2( floor( vSteel.z / 2.4 ), 1.0 ) ), 0.08, 1.0 ); }`);
    };
    m.customProgramCacheKey = () => 'train-stainless1';
    return m;
  }
  // The platforms' light after dark on the cars' bodies. A platform is lit by its two rows of LED line lights under its
  // roof, neutral white (docs/RAIL.md, the islands' materials), and a car standing at it takes that light on its sides as
  // the platform's floor and columns do. The cars took none: their stainless sides, 0.88 metal, lit by what they mirror of
  // a dark sky, stood nearly black under a platform's lights at night, where a photograph has them a bright silver-grey,
  // lighter than the platform's ceiling. (Not the street lamps' warm light, world.js streetLit, which turned them orange.)
  // Each platform of the trains' data (G.trains.platforms: its ring) as a box along its length, widened by its tracks.
  let PF = [];
  function platformsFrom(R) {
    PF = [];
    for (const P of (R && R.platforms) || []) {
      const q = []; for (let k = 0; k + 1 < P.ring.length; k += 2) q.push([P.ring[k] / 10, P.ring[k + 1] / 10]);
      if (q.length < 3) continue;
      let cx = 0, cy = 0; for (const [x, y] of q) { cx += x; cy += y; } cx /= q.length; cy /= q.length;
      let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of q) { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); }
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const [x, y] of q) { const a = (x - cx) * ux + (y - cy) * uy, b = -(x - cx) * uy + (y - cy) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
      const mx = cx + ux * (a0 + a1) / 2 - uy * (b0 + b1) / 2, my = cy + uy * (a0 + a1) / 2 + ux * (b0 + b1) / 2;
      // (in the scene's frame: x east, z south; widened 3.5 m a side for the tracks beside it)
      PF.push([mx, -my, ux, -uy, (a1 - a0) / 2, (b1 - b0) / 2 + 3.5]);
    }
  }
  const PF_LIGHT = 0.65; // (the line lights' share on a car's side, against the platform floor's pool under them)
  function litBody(m) {
    const prev = m.onBeforeCompile, k0 = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      prev.call(this, sh, r);
      if (!PF.length) return;
      const f = v => v.toFixed(3), A = PF.map(p => `vec4(${f(p[0])}, ${f(p[1])}, ${f(p[2])}, ${f(p[3])})`).join(', '), B = PF.map(p => `vec2(${f(p[4])}, ${f(p[5])})`).join(', ');
      sh.uniforms.uPfNight = OEKit.shared.night;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uPfNight;
const vec4 PF_C[${PF.length}] = vec4[${PF.length}](${A});
const vec2 PF_S[${PF.length}] = vec2[${PF.length}](${B});`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 pw = transpose( mat3( viewMatrix ) ) * ( -vViewPosition - viewMatrix[ 3 ].xyz ); float pf = 0.0;
    for ( int i = 0; i < ${PF.length}; i++ ) { vec2 d = pw.xz - PF_C[ i ].xy; float a = abs( dot( d, PF_C[ i ].zw ) ), b = abs( dot( d, vec2( -PF_C[ i ].w, PF_C[ i ].z ) ) );
      pf = max( pf, ( 1.0 - smoothstep( PF_S[ i ].x - 6.0, PF_S[ i ].x, a ) ) * ( 1.0 - smoothstep( PF_S[ i ].y - 1.0, PF_S[ i ].y, b ) ) ); }
    totalEmissiveRadiance += diffuseColor.rgb * ${f(PF_LIGHT)} * pf * uPfNight; }`);
    };
    m.customProgramCacheKey = () => `${k0}|pf${PF.length}`;
    return m;
  }
  function mats() {
    if (MATS) return MATS;
    const std = o => new THREE.MeshStandardMaterial(o);
    const glass = OEKit.materials().glass; // dark by day, lit from inside after dark (OEKit.setNight)
    MATS = {
      steel: litBody(stainless(std({ color: lin('#b4b9bc'), roughness: 0.3, metalness: 0.88, envMapIntensity: 1.25 }))),
      roof: litBody(std({ color: lin('#8d9194'), roughness: 0.7, metalness: 0.2 })),
      under: litBody(std({ color: lin('#26292c'), roughness: 0.8, metalness: 0.2 })),
      black: litBody(std({ color: lin('#101214'), roughness: 0.35, metalness: 0.3 })),
      // (a commuter car's windows from 1.93 m over the rail)
      // (each from a photograph of its saloon, docs/RAIL.md "The saloons as photographed": the E235's bright green backs, dark
      // grey cushions and floor, the yellow line inside the doors and green rings; the E233s' teal moquette on a beige floor
      // with dark grey triangles; the 1000 series' orange benches on a cream floor and white rings)
      lit: saloon([[1.13, 3.2, 1.93, 2.85]], { seat: '#6fae3c', cush: '#4b4e55', floor: '#4a4e54', strap: '#9ccc3c', ring: true, tactile: true }),
      litS: saloon([[1.13, 3.2, 1.93, 2.85]], { seat: '#2e7486', floor: '#b39c8a', strap: '#3a3c40' }),
      // (the Ginza line's 1000 series: a narrower saloon, its floor 1.0 m over the rail, brown brick-pattern seats)
      litG: saloon([[1.0, 3.05, 1.72, 2.62]], { iw: 1.16, seat: '#d0782c', floor: '#cfc3a6', strap: '#e4e4de', ring: true, hl: 7.8, doors: [-5.1, 0.0, 5.1] }),
      glass,
      paint: {},
      // the Blender cars' own surfaces (railstock.glb), by their material's name
      extra: {
        RoofKit: litBody(std({ color: lin('#b4b8ba'), roughness: 0.5, metalness: 0.45 })),
        Bogie: litBody(std({ color: lin('#2e3134'), roughness: 0.72, metalness: 0.3 })),
        Wheel: litBody(std({ color: lin('#6b6660'), roughness: 0.4, metalness: 0.85 })),
        Rubber: litBody(std({ color: lin('#121314'), roughness: 0.92, metalness: 0.0 })),
        Mask: std({ color: lin('#050608'), roughness: 0.1, metalness: 0.2, envMapIntensity: 1.4 }),
        Screen: std({ color: lin('#0a1216'), roughness: 0.04, metalness: 0.6, envMapIntensity: 1.6 }),
        Display: std({ color: lin('#1a1006'), roughness: 0.5, metalness: 0.0, emissive: lin('#ffa040'), emissiveIntensity: 0.8 }),
        Lamp: std({ color: lin('#f4f1ea'), roughness: 0.15, metalness: 0.2, emissive: lin('#fff2d8'), emissiveIntensity: 0.6 }),
        LampTail: std({ color: lin('#5a0a06'), roughness: 0.2, metalness: 0.1, emissive: lin('#ff2a1c'), emissiveIntensity: 0.5 }),
        Insulator: litBody(std({ color: lin('#d6d1c4'), roughness: 0.25, metalness: 0.0 })),
        Panto: litBody(std({ color: lin('#8a8f93'), roughness: 0.4, metalness: 0.7 })),
        FaceLow: litBody(std({ color: lin('#d4d8da'), roughness: 0.32, metalness: 0.35 })),
      },
    };
    return MATS;
  }
  const paint = hex => (mats().paint[hex] || (mats().paint[hex] = litBody(new THREE.MeshStandardMaterial({ color: lin(hex), roughness: 0.4, metalness: 0.15 }))));

  function commuter(S, role) { // role: 'head' (cab at +z), 'tail' (cab at -z), 'mid', 'pan' (mid with a pantograph)
    const K = OEKit, M = mats(), out = [], add = (m, g) => out.push([m, g]);
    const g = S.geom || {}, L = g.L || 19.5, Wd = g.w || 2.95, f = g.floor || 1.0, top = g.top || 3.62, hw = Wd / 2, lit = M[S.saloon] || M.lit;
    add(M.under, K.box(Wd * 0.86, 0.62, L * 0.9, 0, 0.62, 0)); // the underframe's equipment
    for (const z of [-(g.bogies || 6.9), g.bogies || 6.9]) { // bogies: frames and four wheels
      add(M.under, K.box(2.3, 0.42, 3.1, 0, 0.45, z));
      for (const dz of [-1.05, 1.05]) for (const sx of [-1, 1]) add(M.under, K.cyl(0.43, 0.43, 0.14, 14).rotateZ(Math.PI / 2).translate(sx * 0.6, 0.43, z + dz));
    }
    // the body: a core at the glass's plane, and the steel skin 3 cm proud of it below and above the windows and
    // between them, so the windows sit back in the side as they do
    const skin = 0.03, w0 = f + (g.L ? 0.72 : 0.93), w1 = f + (g.L ? 1.62 : 1.85), yt = top - 0.16, body = S.body ? paint(S.body) : M.steel;
    add(body, K.box(Wd - 2 * skin, yt - f, L, 0, (yt + f) / 2, 0));
    add(S.roofc ? paint(S.roofc) : M.roof, K.box(Wd * 0.88, 0.16, L * 0.99, 0, top - 0.08, 0)); // the roof
    for (const z of [-4.2, 4.2]) add(M.roof, K.box(1.9, 0.3, 3.4, 0, top + 0.13, z)); // the air conditioners
    const doors = g.doors || [-7.23, -2.41, 2.41, 7.23], wins = g.wins || [[-9.3, -8.2], [-6.26, -3.38], [-1.44, 1.44], [3.38, 6.26], [8.2, 9.3]];
    for (const sx of [-1, 1]) {
      const xs = sx * (hw - skin / 2), xg = sx * (hw - skin + 0.004);
      add(body, K.box(skin, w0 - f, L, xs, (w0 + f) / 2, 0)); // below the windows
      add(body, K.box(skin, yt - w1, L, xs, (yt + w1) / 2, 0)); // above them
      let z = -L / 2;
      for (const [z0, z1] of wins) { // the pillars between the windows (the doors stand in them), and the glass
        add(body, K.box(skin, w1 - w0, z0 - z, xs, (w0 + w1) / 2, (z + z0) / 2));
        add(lit, K.box(0.008, w1 - w0, z1 - z0, xg, (w0 + w1) / 2, (z0 + z1) / 2));
        z = z1;
      }
      add(body, K.box(skin, w1 - w0, L / 2 - z, xs, (w0 + w1) / 2, (z + L / 2) / 2));
      const x = sx * (hw + 0.006);
      for (const dz of doors) {
        add(S.door ? paint(S.door) : body, K.box(0.014, 1.86, 1.3, x, f + 0.98, dz)); // a pair of leaves
        for (const e of [-0.33, 0.33]) add(lit, K.box(0.02, 0.74, 0.4, x, f + 1.42, dz + e)); // their windows
        add(M.black, K.box(0.022, 1.86, 0.025, x, f + 0.98, dz));
        for (const e of [-0.66, 0.66]) add(M.black, K.box(0.018, 1.9, 0.02, x, f + 0.98, dz + e)); // the door's frame
      }
      if (S.band) {
        const n = S.band.length;
        S.band.forEach((c, i) => add(paint(c), K.box(0.012, 0.2 / n + 0.02, L - 0.1, x, f + 0.78 - i * 0.2 / n, 0)));
        add(paint(S.band[0]), K.box(0.012, 0.07, L - 0.1, x, f + 2.02, 0));
      }
    }
    if (role === 'pan') pantograph(out, top + 0.28, 4.6);
    for (const [r, s] of [['head', 1], ['tail', -1]]) {
      if (role !== r) continue;
      const z = s * (L / 2 + 0.012);
      add(M.black, K.box(Wd * 0.98, 2.15, 0.05, 0, f + 1.42, z)); // the cab's black face
      add(M.glass, K.box(Wd * 0.86, 0.95, 0.06, 0, f + 1.62, z));
      add(S.face ? paint(S.face) : body, K.box(Wd * 0.98, 0.62, 0.06, 0, f + 0.36, z)); // and the line's colour under it
      add(lit, K.box(1.1, 0.2, 0.07, 0, f + 2.3, z)); // the destination display
      add(M.under, K.box(Wd * 0.8, 0.5, 0.5, 0, 0.5, s * (L / 2 - 0.1))); // the skirt
    }
    return out;
  }

  function pantograph(out, y, z, wire = 5.0) { // a single-arm pantograph, raised to the wire at 5.0 m
    const K = OEKit, M = mats(), up = Math.max(0.3, wire - y - 0.06);
    out.push([M.under, K.box(1.3, 0.1, 1.8, 0, y, z)]);
    out.push([M.under, K.rod([0, y, z - 0.7], [0, y + up * 0.5, z + 0.5], 0.035)]);
    out.push([M.under, K.rod([0, y + up * 0.5, z + 0.5], [0, y + up, z - 0.2], 0.03)]);
    out.push([M.under, K.box(1.7, 0.05, 0.3, 0, y + up, z - 0.2)]);
  }

  // ------------------------------------------------------------ the Blender cars (assets/vehicles/railstock.glb)
  // One geometry per body and material, with the occlusion baked into its vertex colours. Until the file has come
  // (or where it cannot), the cars are the box models above.
  let LIB = null, libP = null;
  function flat(g0, M, uv = false) { // a geometry with float position, normal and colour (the occlusion), indexed, in the node's frame; with uv, its texture coordinates too (the displays' faces alone: their LED picture)
    const n = g0.attributes.position.count, g = new THREE.BufferGeometry();
    if (uv && g0.attributes.uv) { const A = g0.attributes.uv, arr = new Float32Array(n * 2); for (let i = 0; i < n; i++) { arr[i * 2] = A.getX(i); arr[i * 2 + 1] = A.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(arr, 2)); }
    // (the normal in 16 bits a component and the occlusion in 8, normalised: 9 bytes a vertex where 24 had been, the same to
    // the eye. The car pools and the near cars had held 2.2 MB of a phone's frame 5 as floats, December 2026)
    for (const [a, k, T, scale] of [['position', 3, Float32Array, 1], ['normal', 3, Int16Array, 32767], ['color', 3, Uint8Array, 255]]) {
      const A = g0.attributes[a], arr = new T(n * k), q = v => (scale === 1 ? v : Math.round(Math.max(-1, Math.min(1, v)) * scale));
      if (!A) arr.fill(scale);
      else for (let i = 0; i < n; i++) { arr[i * k] = q(A.getX(i)); arr[i * k + 1] = q(A.getY(i)); arr[i * k + 2] = q(A.getZ(i)); }
      g.setAttribute(a, new THREE.BufferAttribute(arr, k, scale !== 1));
    }
    const idx = new Uint32Array(g0.index ? g0.index.count : n);
    if (g0.index) for (let i = 0; i < idx.length; i++) idx[i] = g0.index.getX(i); else for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g.applyMatrix4(M);
  }
  function loadLib(base = 'assets/vehicles/') {
    if (libP) return libP;
    if (!THREE.GLTFLoader || !THREE.BufferGeometryUtils) return (libP = Promise.resolve(null));
    const info = fetch(base + 'railstock.json').then(r => r.json());
    const glb = new Promise((res, rej) => new THREE.GLTFLoader().load(base + 'railstock.glb', res, null, rej));
    // (a stock a frame, each in a turn of the main thread of its own, world.js turn: the stocks' geometries, made all at once as
    // the model came, were a frame of 0.9 s on a phone's profile in the minute after Play, tools/play_minute.js)
    const turn = () => (window.OEWorld && OEWorld.turn ? OEWorld.turn() : null);
    libP = Promise.all([info, glb]).then(async ([info, gltf]) => {
      gltf.scene.updateMatrixWorld(true);
      const nodes = {};
      for (const node of gltf.scene.children) {
        await turn();
        const by = new Map();
        node.traverse(o => {
          if (!o.isMesh) return;
          const name = o.material.name.replace(/\.\d+$/, '');
          if (!by.has(name)) by.set(name, []);
          by.get(name).push(flat(o.geometry, o.matrixWorld, name === 'Display'));
        });
        nodes[node.name] = by;
      }
      return (LIB = { info, nodes });
    }).catch(e => { console.warn('Train models unavailable:', e); return null; });
    return libP;
  }
  // a material with the baked occlusion (vertex colours), kept beside the one it copies
  const AO = new Map();
  function ao(m) {
    if (AO.has(m)) return AO.get(m);
    if (m.vertexColors) { AO.set(m, m); return m; } // (its vertex colours already: it is its own copy)
    const c = m.clone();
    c.vertexColors = true;
    if (m.onBeforeCompile && m.customProgramCacheKey) { c.onBeforeCompile = m.onBeforeCompile; const key = m.customProgramCacheKey(); c.customProgramCacheKey = () => key; } // (no '|ao' of its own: its vertex colours are in three.js's key already, and a suffix made it a program apart from the box cars' of the same text)
    AO.set(m, c);
    return c;
  }
  // the destination displays: one material for every stock, each stock's display faces mapped onto its own row of the
  // LED picture (pipeline/rail_led.py: a row of 64 pixels a stock and a language, 8 dark ones above and below, the front
  // display then the side one; blender/build_railstock.py maps a display's face onto a row's height). The row is put in
  // the stock's own geometry (ledGeos: each stock has its own in the pools), so the stocks share one material, one pool
  // and one program; the texture's offset turns every display between Japanese and English every LED_S seconds, as the
  // lines' displays do (ledTurn). (A material a stock had held four pools more: 0.7 MB over a phone's budget at frame 7)
  const LED_ROWS = 8, LED_PITCH = 20, LED_ROW = 16, LED_GUTTER = 2, LED_S = 4, LED_W = 256; // (rail_led.py: a pixel a lamp)
  let ledMat = null, ledTex = null;
  function displayMat(S) {
    // (on a phone's lean tier too, since December 2026: its plain lit panel was a flat orange bar on a standing train's face,
    // seen close from a platform; the picture is 0.2 MB)
    if (S.led == null) return mats().extra.Display;
    if (ledMat) return ledMat;
    ledTex = new THREE.TextureLoader().load('assets/vehicles/railstock_led.webp');
    ledTex.flipY = false; // (the glTF's coordinates: the picture's first row at the display's top)
    if ('colorSpace' in ledTex) ledTex.colorSpace = THREE.SRGBColorSpace; else ledTex.encoding = THREE.sRGBEncoding;
    ledTex.anisotropy = 4;
    // (the lamps' light is the picture; what is not lit is the dark panel behind them)
    ledMat = new THREE.MeshStandardMaterial({ color: lin('#0b0806'), roughness: 0.35, metalness: 0, map: ledTex, emissive: new THREE.Color(1, 1, 1), emissiveMap: ledTex, emissiveIntensity: 0.8 });
    // each pixel of the picture is a lamp: its colour read at its middle (with the slope of the face's own coordinates,
    // so a far display takes its mipmaps), and lit as a round dot with dark between the dots; where the dots are smaller
    // than a pixel, their average
    const W = LED_W.toFixed(1), H = (LED_ROWS * LED_PITCH).toFixed(1);
    ledMat.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec2 ledD = vMapUv * vec2( ${W}, ${H} );
  vec4 ledTexel = textureGrad( map, ( floor( ledD ) + 0.5 ) / vec2( ${W}, ${H} ), dFdx( vMapUv ), dFdy( vMapUv ) );
  float ledLamp = mix( 1.0 - smoothstep( 0.3, 0.42, length( fract( ledD ) - 0.5 ) ), 0.55, smoothstep( 0.35, 0.9, fwidth( ledD.x ) ) );
  diffuseColor *= ledTexel;
#endif`).replace('#include <emissivemap_fragment>', `
#ifdef USE_EMISSIVEMAP
  totalEmissiveRadiance *= ledTexel.rgb * ledLamp;
#endif`);
    };
    ledMat.customProgramCacheKey = () => 'train-led1';
    return ledMat;
  }
  // a stock's display faces on its own row: v (0 at the display's top, as the picture is read) into the row's 64 pixels
  const ledGeoCache = new Map();
  function ledGeos(list, S) {
    if (S.led == null) return list;
    return list.map(g => {
      const key = g.uuid + '|' + S.led;
      if (ledGeoCache.has(key)) return ledGeoCache.get(key);
      const c = g.clone(), uv = c.attributes.uv, H = LED_ROWS * LED_PITCH, y0 = S.led * 2 * LED_PITCH + LED_GUTTER;
      if (uv) { for (let i = 0; i < uv.count; i++) uv.setY(i, (y0 + uv.getY(i) * LED_ROW) / H); uv.needsUpdate = true; }
      ledGeoCache.set(key, c);
      return c;
    });
  }
  function ledTurn(time) {
    if (ledTex) ledTex.offset.y = (Math.floor(time / LED_S) % 2) * LED_PITCH / (LED_ROWS * LED_PITCH);
  }
  // which of the game's materials a Blender material takes, for this stock (its line's colours)
  function glbMat(name, S) {
    const M = mats(), P = hex => (hex ? paint(hex) : M.steel), band = S.band || [];
    switch (name) {
      case 'Steel': return M.steel;
      case 'Roof': return M.roof;
      case 'Under': return M.under;
      case 'Black': case 'Grille': return M.black;
      case 'Window': return M[S.saloon] || M.lit;
      case 'WindowG': return M.litG;
      case 'Body': return P(S.body);
      case 'RoofPaint': return S.roofc ? paint(S.roofc) : M.roof;
      case 'Door': return P(S.door);
      case 'Band': return P(band[0]);
      case 'Band2': return P(band[1] || band[0]);
      case 'Top': return P(S.top);
      case 'Face': return P(S.face);
      case 'Display': return displayMat(S);
      default: return M.extra[name] || M.steel;
    }
  }

  // ------------------------------------------------------------ the caption and the voice
  let capEl = null, capT = 0;
  // (shown: the English in the player's language, web/i18n.js; a Japanese player reads the Japanese line alone, which is
  // the announcement itself. What is spoken and kept in api.said stays the English)
  function caption(ja, en, shown = en) {
    if (ja && OEI18n.lang === 'ja') shown = '';
    if (!capEl) {
      capEl = document.createElement('div');
      capEl.id = 'g-announce';
      capEl.setAttribute('aria-live', 'polite');
      const small = window.innerWidth < 560;
      Object.assign(capEl.style, { position: 'fixed', left: 0, right: 0, margin: '0 auto', width: 'fit-content', bottom: `calc(env(safe-area-inset-bottom, 0px) + ${small ? 150 : 118}px)`, maxWidth: 'min(88vw, 720px)',
        padding: small ? '7px 12px 8px' : '9px 16px 10px', borderRadius: '10px', background: 'rgba(8, 12, 18, 0.62)', backdropFilter: 'blur(10px)', webkitBackdropFilter: 'blur(10px)', color: '#f4efe6',
        font: '500 14px/1.4 "Inter Tight", "Public Sans", system-ui, sans-serif', letterSpacing: '0.01em', textAlign: 'center', pointerEvents: 'none', zIndex: 30,
        borderLeft: '3px solid #8fc31f', opacity: 0, transition: 'opacity 0.35s ease' });
      (document.getElementById('game') || document.body).appendChild(capEl);
    }
    const small = window.innerWidth < 560;
    capEl.innerHTML = ja ? `<div lang="ja" style="font-size:${small ? 14 : 16}px">${ja}</div>${shown ? `<div style="opacity:0.78;font-size:${small ? 12 : 13}px">${shown}</div>` : ''}` : `<div style="font-size:${small ? 12 : 15}px">${shown}</div>`;
    capEl.style.opacity = 1;
    capT = 4 + (ja.length || en.length * 0.4) * 0.16;
  }
  let voices = null;
  function voice(lang, deep) {
    const ss = window.speechSynthesis;
    if (!ss) return null;
    if (!voices || !voices.length) voices = ss.getVoices();
    const mine = voices.filter(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith(lang));
    return mine.find(v => /female|kyoko|haruka|nanami|sayaka|samantha|aria|jenny/i.test(v.name) !== deep) || mine[0] || null;
  }
  // says it in Japanese and then in English, at the level the distance gives; false where the browser has no voice
  function say(ja, en, level, deep) {
    const ss = window.speechSynthesis, A = window.OEAudio;
    // (a spoken announcement is not in the sound's graph: the mix of the place is taken off its level here, so that none
    // is spoken into a lift, a cabin or the roof 229 m up: audio.js mix, heard)
    if (A && A.heard) level *= A.heard('rail');
    if (!ss || !window.SpeechSynthesisUtterance || (A && (A.muted || !A.on)) || level <= 0.03) return false;
    if (ss.speaking || ss.pending) return false; // one announcement at a time: a second is only shown
    let any = false;
    for (const [text, lang, rate] of [[ja, 'ja', 1.05], [en, 'en', 1.0]]) {
      const v = text && voice(lang, deep);
      if (!v) continue;
      const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, ''));
      u.voice = v; u.lang = v.lang; u.rate = rate; u.pitch = deep ? 0.85 : 1.1; u.volume = Math.min(1, level);
      ss.speak(u); any = true;
    }
    return any;
  }

  // ------------------------------------------------------------ the railway
  function create(world, G, o = {}) {
    platformsFrom(G.trains); // (the platforms' light after dark on the cars' bodies, litBody)
    const R = G.trains, tracks = {}, tmp = { x: 0, y: 0, z: 0 }, tmp2 = { x: 0, y: 0, z: 0 };
    for (const t of R.tracks) tracks[t.id] = Object.assign({}, t, { c: course(t.p) });
    const hour = o.hour || (() => 12);
    // the stations: "stations" (each with an id), or the first pass's one "station"
    const stations = (R.stations || (R.station ? [Object.assign({ id: 'station' }, R.station)] : [])).map(st => Object.assign({}, st, { x: st.at[0], y: st.at[1], z: st.at[2] }));
    const stationById = id => stations.find(q => q.id === id) || null;
    // each track's halts, in the order its trains reach them: "stops", or the first pass's one stop_m at the station;
    // a halt's side (+1: the platform on the left of the way the train runs) from the station's place if not given
    for (const tr of Object.values(tracks)) {
      tr.halts = (tr.stops || (tr.stop_m != null ? [{ station: stations[0] ? stations[0].id : null, m: tr.stop_m, platform: tr.platform }] : [])).map(h => Object.assign({}, h));
      for (const h of tr.halts) {
        h.st = stationById(h.station);
        if (h.side == null && h.st) { const a = tr.c.at(h.m - 1, {}), b = tr.c.at(h.m + 1, {}); h.side = ((h.st.x - a.x) * -(b.y - a.y) + (h.st.y - a.y) * (b.x - a.x)) > 0 ? 1 : -1; }
      }
      tr.halts.sort((a, b) => a.m - b.m);
    }
    // each service's run: how long a train takes from its head at the course's start until its tail has left
    const services = R.services.filter(s => tracks[s.track]).map((s, i) => {
      const tr = tracks[s.track], S = STOCK[s.stock] || STOCK.e235, len = s.cars * S.len;
      const halts = tr.halts.filter(h => !s.stop_at || s.stop_at.includes(h.station));
      // (in its rapid hours a service stops only where "rapid_at" names: the Keihin-Tohoku Line's at Tokyo, not at Yurakucho)
      const fast = halts.filter(h => (s.rapid_at || []).includes(h.station));
      return Object.assign({ i, tr, S, len, halts, fast, x0: -len / 2 - 4, x1: tr.c.L + len / 2 + 4, plans: {} }, s);
    });
    const rapidNow = s => !!s.rapid_h && hour() >= s.rapid_h[0] && hour() < s.rapid_h[1];
    const haltsNow = s => (rapidNow(s) ? s.fast : s.halts);
    // a run as phases (cruise, brake, stand, pull away) from setting out to having left: with its halts or through
    function plan(s, stops, all) {
      const key = stops ? (!all && rapidNow(s) ? 2 : 1) : 0;
      if (s.plans[key]) return s.plans[key];
      const v = s.v_ms, db = v * v / (2 * ACC), tb = v / ACC, ph = [], legs = [], hs = key === 2 ? s.fast : key ? s.halts : [];
      let t = 0, x = Math.min(s.x0, hs.length ? hs[0].m - db - 1 : s.x0);
      const x0 = x;
      // (a terminal, s.turn: at its last halt the train stands its layover, s.dwell_s, and goes back out the way it came,
      // its tail now leading: the Ginza line at Shibuya)
      const turn = !!s.turn && hs.length > 0;
      hs.forEach((h, j) => {
        const last = turn && j === hs.length - 1;
        const tc = Math.max(0, (h.m - db - x) / v);
        ph.push({ k: j ? 'run' : 'in', t0: t, x0: x, v0: v, a: 0 }); t += tc;
        const t1 = t; ph.push({ k: 'brake', t0: t, x0: h.m - db, v0: v, a: -ACC }); t += tb;
        const t2 = t; ph.push({ k: 'stand', t0: t, x0: h.m, v0: 0, a: 0, leg: j }); t += last ? (s.dwell_s || DWELL) : DWELL;
        const t3 = t; ph.push({ k: 'pull', t0: t, x0: h.m, v0: 0, a: last ? -ACC : ACC, back: last }); t += tb;
        legs.push({ h, t1, t2, t3, t4: t });
        x = last ? h.m - db : h.m + db;
      });
      ph.push({ k: hs.length ? 'out' : 'run', t0: t, x0: x, v0: turn ? -v : v, a: 0, back: turn });
      const T = t + Math.max(0, turn ? (x - s.x0) / v : (s.x1 - x) / v);
      return (s.plans[key] = { ph, legs, T, x0, v });
    }
    // where a train's middle is `tau` seconds after it sets out, its speed, and what it is doing; t1, t2, t3 (when it
    // brakes, stands and pulls away) are those of its halt at the first station, or its first halt
    function run(s, tau, stops, out) {
      const P = plan(s, stops), ph = P.ph;
      let k = ph.length - 1;
      while (k > 0 && tau < ph[k].t0) k--;
      const q = ph[k], u = Math.max(0, tau - q.t0);
      out.x = q.x0 + q.v0 * u + q.a * u * u / 2; out.v = q.v0 + q.a * u; out.a = Math.sign(q.a); out.ph = q.k; out.T = P.T; out.back = !!q.back;
      if (k === 0 && tau < 0) { out.x = q.x0 + P.v * tau; out.v = P.v; }
      const L0 = P.legs.find(l => l.h.st === stations[0]) || P.legs[0];
      if (L0) { out.t1 = L0.t1; out.t2 = L0.t2; out.t3 = L0.t3; }
      out.leg = q.leg != null ? q.leg : -1; out.legs = P.legs;
      return out;
    }
    const stopsNow = s => !!s.stops && haltsNow(s).length > 0;
    // when a train running through reaches m along its course (its middle), from setting out
    const passAt = (s, m) => (m - plan(s, false).x0) / s.v_ms;

    // the cars, instanced: per stock and role, one mesh per material
    const kinds = {}, dummy = new THREE.Object3D();
    const capOf = stockId => services.filter(s => s.stock === stockId).reduce((n, s) => n + s.cars * (Math.ceil(Math.max(plan(s, true, true).T, plan(s, false).T) / s.every_s) + 1), 0);
    const tier = window.OEQuality ? window.OEQuality.tier().name : 'high';
    // (FAR_T: a phone's cars past 350 m are not drawn, where a 20 m car is some thirty pixels long on its screen; the trains
    // round Shibuya's station were 104,000 triangles of a phone's frame on foot at Hachiko)
    const FAR_T = window.OEQuality && OEQuality.city().lean ? 350 : 0;
    const LEAN = !!(window.OEQuality && OEQuality.city().lean);
    const LOD_M = LEAN ? 15 : tier === 'low' || tier === 'still' ? 40 : tier === 'medium' ? 60 : 85; // the Blender cars' far copy beyond this (a phone's: past 15 m, so in all but a platform's view)
    // a Blender car: per level of detail, one instanced mesh per material; a tail car is the driving car turned about
    // The cars of one material in one draw (batch.js pool, issue 192): a stock's three bodies, each near and far, were an
    // instanced mesh a material each, 40 draws round Shibuya's station for 30,000 triangles. A material's shapes of every
    // body and level share one buffer and one draw now, and a car out of the camera's view is left out of it
    let pools = null;
    function poolsOf() {
      if (pools) return pools;
      pools = new Map();
      if (!window.OEBatch || !OEBatch.pool) return pools;
      const want = new Map(); // material -> { geos, slot: Map(key -> index), cap }
      for (const stockId of new Set(services.map(s => s.stock))) {
        const S = STOCK[stockId]; if (!S.model || !LIB.nodes[`${S.model}_Mid`]) continue;
        const cap = capOf(stockId);
        for (const body of ['Head', 'Mid', 'Pan']) for (const [k, node] of [LIB.nodes[`${S.model}_${body}`], LIB.nodes[`${S.model}_${body}_LOD1`]].entries()) {
          if (!node) continue;
          // (a phone's lean tier draws the near cars within LOD_M, 15 m, a platform's view alone: their shapes, five times the
          // far copy's vertices, are left out of the pool, which is held whole once made, and drawn as glbKind's own meshes,
          // sent to the GPU only when a car comes that near. In the pool they held 10 MB of a phone's memory through every
          // frame after the station, frame 5's roof among them: main at 261.7 MB of 262)
          if (k === 0 && LEAN) continue;
          const by = new Map();
          for (const [name, list] of node) { const m = ao(glbMat(name, S)); if (!by.has(m)) by.set(m, []); by.get(m).push(...(name === 'Display' ? ledGeos(list, S) : list)); }
          for (const [m, list] of by) {
            let w = want.get(m); if (!w) want.set(m, w = { geos: [], slot: new Map(), caps: new Map() });
            w.slot.set(`${stockId}|${body}|${k}`, w.geos.length); w.geos.push(list.length === 1 ? list[0] : THREE.BufferGeometryUtils.mergeGeometries(list, false));
            w.caps.set(stockId, cap);
          }
        }
      }
      for (const [m, w] of want) {
        const p = OEBatch.pool(m, w.geos, [...w.caps.values()].reduce((a, b) => a + b, 0));
        if (!p) continue;
        p.mesh.castShadow = p.mesh.receiveShadow = true; p.mesh.name = `train-${m.name || 'cars'}`;
        world.add(p.mesh); pools.set(m, Object.assign(p, { slot: w.slot }));
      }
      return pools;
    }
    function glbKind(stockId, role) {
      const S = STOCK[stockId], body = role === 'head' || role === 'tail' ? 'Head' : role === 'pan' ? 'Pan' : 'Mid', key = `${stockId}|${body}`;
      if (kinds[key]) return kinds[key];
      const cap = capOf(stockId), lods = [], P = poolsOf();
      for (const [k, node] of [LIB.nodes[`${S.model}_${body}`], LIB.nodes[`${S.model}_${body}_LOD1`]].entries()) {
        if (!node) continue;
        if (k === 0 && LEAN && S.leanNear === false && LIB.nodes[`${S.model}_${body}_LOD1`]) continue;
        const by = new Map();
        for (const [name, list] of node) { const m = ao(glbMat(name, S)); if (!by.has(m)) by.set(m, []); by.get(m).push(...(name === 'Display' ? ledGeos(list, S) : list)); }
        const meshes = [], parts = [];
        for (const [m, list] of by) {
          const p = P.get(m);
          if (p && p.slot.has(`${key}|${k}`)) { parts.push([p, p.slot.get(`${key}|${k}`)]); continue; }
          const geo = list.length === 1 ? list[0] : THREE.BufferGeometryUtils.mergeGeometries(list, false);
          const im = new THREE.InstancedMesh(geo, m, cap);
          im.castShadow = true; im.receiveShadow = k === 0; im.frustumCulled = false; im.count = 0; im.visible = false; im.name = `train-${key}-${k}`; im.userData.near = k === 0;
          world.add(im); meshes.push(im);
        }
        lods.push({ meshes, parts, n: 0 });
      }
      return (kinds[key] = { lods, cap, glb: true });
    }
    function kind(stockId, role) {
      if (LIB && STOCK[stockId].model && LIB.nodes[`${STOCK[stockId].model}_Mid`]) return glbKind(stockId, role);
      const key = `${stockId}|${role}`;
      if (kinds[key]) return kinds[key];
      const S = STOCK[stockId], parts = commuter(S, role), by = new Map();
      for (const [m, g] of parts) { const q = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(q.attributes)) if (a !== 'position' && a !== 'normal') q.deleteAttribute(a); if (!by.has(m)) by.set(m, []); by.get(m).push(q); }
      const cap = capOf(stockId);
      const meshes = [];
      for (const [m, list] of by) {
        const geo = list.length === 1 ? list[0] : THREE.BufferGeometryUtils.mergeGeometries(list, false);
        const im = new THREE.InstancedMesh(geo, m, cap);
        im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.name = `train-${key}`;
        world.add(im); meshes.push(im);
      }
      return (kinds[key] = { lods: [{ meshes, n: 0 }], cap });
    }
    const roleOf = (s, k) => (k === 0 ? 'head' : k === s.cars - 1 ? 'tail' : s.S.pan.includes(k) ? 'pan' : 'mid');
    for (const s of services) for (let k = 0; k < s.cars; k++) kind(s.stock, roleOf(s, k));
    // when the Blender cars have come, they take the box models' place
    // (o.lazy: a phone's, fetched when the game asks, wantModels, once it can be played: the box models stand in till then.
    // 2.6 MB of the 24 a phone moved before its title, beside the people the title waits for: docs/PERFORMANCE.md "The
    // trains after the title")
    const modelsIn = () => (!services.some(s => s.S.model) ? Promise.resolve(null) : loadLib(o.base).then(lib => {
      if (!lib) return;
      for (const [key, K] of Object.entries(kinds)) {
        const S = STOCK[key.split('|')[0]];
        if (K.glb || !S.model || !lib.nodes[`${S.model}_Mid`]) continue;
        for (const L of K.lods) for (const m of L.meshes) { world.remove(m); m.geometry.dispose(); m.dispose && m.dispose(); }
        delete kinds[key];
      }
      api.models = true;
      // every stock's cars made now and their shaders compiled and pictures sent (o.warm: game.js warmFor), not in the
      // frame that first draws one: the first E235 on the viaduct was compiled in the frame after the tap on Play
      // (tools/entry_cost.js)
      if (o.warm) {
        for (const sv of services) for (let k = 0; k < sv.cars; k++) kind(sv.stock, roleOf(sv, k));
        for (const K of Object.values(kinds)) if (K.glb) for (const L of K.lods) for (const m of L.meshes) if (!(LEAN && m.userData.near)) o.warm(m); // (a phone's near cars sent when one first comes within LOD_M, not held from the start: poolsOf. Their program is already made, with the far cars': tools/train_near.js, no program made as they come)
        // (the pools are hidden till a car is placed in one, and three.js compiles only what is visible: a batch with a
        // texture, the displays', shares a program with nothing else and was compiled in the frame a pool first showed,
        // 3 s on the runners' mem check, December 2026. Each pool is shown, empty, till its warm-up is done)
        if (pools) for (const p of pools.values()) { p.warming = true; p.mesh.visible = true; Promise.resolve(o.warm(p.mesh)).finally(() => { p.warming = false; }); }
        // and what a train shows only at a halt or after dark: the open doorways, the platform doors' leaves, the lamps. They
        // are made when first shown and hidden till then, and were compiled in the frame a 1000 series first opened its
        // doors at the Ginza line's platform in view: 2 to 3 s (the stations session's mem check, December 2026). They are
        // made here, and stand-ins outside the world warmed in their place: three.js compiles only what is visible
        // (renderer.compile walks traverseVisible), and doors() hides the doorways again each frame. A stand-in has the
        // mesh's own geometry and material, its instancing and its shadows, so its program is the one the mesh draws with;
        // the lamps share one program (tools/train_warm.js fails a material of a train's with none)
        doorMeshes();
        if (!lampPool[0]) { lampAt(0, 0, 0, -1000, '#ffffff', 0.01); lampPool[0].visible = false; }
        const stand = new THREE.Group();
        for (const m of [doorway, leafW, leafG]) if (m) { const q = new THREE.InstancedMesh(m.geometry, m.material, 1); q.castShadow = m.castShadow; q.receiveShadow = m.receiveShadow; q.frustumCulled = false; stand.add(q); }
        const ls = new THREE.Sprite(lampPool[0].material); ls.renderOrder = lampPool[0].renderOrder; stand.add(ls);
        o.warm(stand);
      }
    }));
    let modelsP = null;
    const wantModels = () => modelsP || (modelsP = modelsIn());
    if (!o.lazy) wantModels();
    // head and tail lamps, a pair of sprites per end of each train drawn
    let gt = null;
    const glowTex = () => {
      if (gt) return gt;
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return (gt = new THREE.CanvasTexture(c));
    };
    const lampPool = [];
    function lampAt(i, x, y, z, colour, size) {
      let L = lampPool[i];
      if (!L) { L = lampPool[i] = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); L.renderOrder = 20; L.name = 'train-lamp'; world.add(L); }
      L.visible = true; L.material.color.set(colour); L.material.opacity = 0.55 + 0.45 * OEKit.shared.night.value; L.position.set(x, z, -y); L.scale.set(size * 1.6, size * 1.6, 1);
    }

    // (a harness's: the saloons drawn 'full', 'lean' or as the 'shell' alone (1 and 0: full and shell), to time them:
    // tools/saloon_cost.sh)
    const saloonDetail = (on, root) => { SALOON_MODE = on === 1 || on === true ? 'full' : on === 0 || on === false ? 'shell' : on || null; const seen = new Set(); const M = mats(); for (const m of [M.lit, M.litS, M.litG]) seen.add(m); if (root) root.traverse(o => { for (const m of [].concat(o.material || [])) if (m && m.customProgramCacheKey && /^train-saloon/.test(m.customProgramCacheKey())) seen.add(m); }); for (const m of seen) m.needsUpdate = true; return saloonMode(); };
    const api = { saloonDetail, tracks, services, kinds, models: false, wantModels, live: [], t: o.t0 || 0, station: stations[0] || null, stations, said: [], voices: [0, 0, 0], run, plan, stopsNow, haltsNow, passAt };
    // the night the line stops: a service with `night` ([last, first] departures, minutes after midnight on the clock the
    // game runs, set by setNight) sends no train out between its last and its first. Departure k leaves the course's
    // start at the clock's time now less the time since it left (its place is still a function of the time alone).
    const depMin = (s, k) => ((((o.hour ? o.hour() * 60 : 720) + (s.offset_s + k * s.every_s - api.t) / 60) % 1440) + 1440) % 1440;
    const inNight = (n, m) => (n[0] < n[1] ? m > n[0] && m < n[1] : m > n[0] || m < n[1]);
    const runs = (s, k) => !s.night || !inNight(s.night, depMin(s, k));
    const lastOf = (s, k) => !!s.night && runs(s, k) && !runs(s, k + 1); // (the night's last train: the one after it does not run)
    api.runs = runs; api.isLast = lastOf; api.depMin = depMin;
    // night: { track id: [last, first] } in minutes, or null for trains all night (a harness, a map with no timetable)
    api.setNight = night => { for (const s of services) s.night = night && night[s.track] ? night[s.track] : null; };
    const state = { t: 0, x: 0, v: 0, a: 0, ph: '', T: 0, t1: 0, t2: 0, t3: 0 };
    const fwd = { x: 0, y: 0, z: 0 }, aft = { x: 0, y: 0, z: 0 };

    // the trains on the line at time t: [{ s, k (which departure), tau, x, v, a, ph }]
    function at(t) {
      const out = [];
      for (const s of services) {
        const stops = stopsNow(s), T = run(s, 0, stops, state).T;
        const k1 = Math.floor((t - s.offset_s) / s.every_s), k0 = Math.ceil((t - s.offset_s - T) / s.every_s);
        for (let k = k0; k <= k1; k++) {
          if (!runs(s, k)) continue; // (the line's night: no train out between the last and the first)
          const tau = t - s.offset_s - k * s.every_s, r = run(s, tau, stops, state);
          out.push({ s, k, tau, x: r.x, v: r.v, a: r.a, ph: r.ph, back: r.back, t1: r.t1, t2: r.t2, t3: r.t3, leg: r.leg, legs: r.legs, stops });
        }
      }
      return out;
    }
    api.at = at;

    function place(live) {
      { const n = OEKit.shared.night.value, M = mats(), E = M.extra; M.lit.emissiveIntensity = M.litS.emissiveIntensity = M.litG.emissiveIntensity = 0.42 + 0.75 * n * Math.sqrt(n); // the saloons' light shows through the reflections as the day goes
        E.Display.emissiveIntensity = 0.7 + 1.3 * n; if (ledMat) ledMat.emissiveIntensity = 0.7 + 1.3 * n; ledTurn(api.t); E.Lamp.emissiveIntensity = 0.5 + 2.5 * n; E.LampTail.emissiveIntensity = 0.4 + 2.0 * n;
        for (const [src, c] of AO) if (src.emissive) c.emissiveIntensity = src.emissiveIntensity; }
      for (const k of Object.values(kinds)) for (const L of k.lods) L.n = 0;
      if (pools) for (const p of pools.values()) p.begin();
      // (drawn: for a check, the middles of the cars drawn this frame, x, y, z on the map, wherever they are drawn (a kind's
      // own meshes or a material's pool, which since the cars were drawn a draw a material hold most of them): set by the
      // check that asks. tools/trains_step.js read a kind's own meshes, empty since then, and counted no train for weeks)
      if (api.drawn) api.drawn.length = 0;
      const eye = o.listener ? o.listener() : null;
      let lamps = 0;
      for (const tr of live) {
        const s = tr.s, c = s.tr.c, [h0, h1] = s.tr.hide_m || [0, c.L];
        tr.near = Infinity; tr.pn = 0;
        for (let i = 0; i < s.cars; i++) {
          const d = tr.x + (s.len / 2 - (i + 0.5) * s.S.len); // car 0 leads
          if (d < h0 || d > h1 || inDark(s.tr, d)) continue;
          // a car rides on its two bogies: its place is the middle of the chord between them
          const half = s.S.len * 0.345;
          c.at(d + half, fwd); c.at(d - half, aft);
          const role = roleOf(s, i), K = kind(s.stock, role), cx = (fwd.x + aft.x) / 2, cy = (fwd.y + aft.y) / 2;
          const de = eye ? Math.hypot(cx - eye.x, cy - eye.y, fwd.z - eye.z) : 0, L = K.lods.length > 1 && eye && de > LOD_M ? K.lods[1] : K.lods[0];
          if (L.n >= K.cap) continue;
          if (!(FAR_T && de > FAR_T)) { // (a phone: a car past FAR_T is not drawn; it is still heard, and still lit)
            dummy.position.set(cx, (fwd.z + aft.z) / 2, -cy);
            dummy.rotation.set(0, Math.PI - Math.atan2(fwd.x - aft.x, fwd.y - aft.y) + (K.glb && role === 'tail' ? Math.PI : 0), 0);
            dummy.updateMatrix();
            for (const m of L.meshes) m.setMatrixAt(L.n, dummy.matrix);
            if (L.parts) for (const [p, k] of L.parts) p.put(k, dummy.matrix);
            L.n++;
            if (api.drawn) api.drawn.push(cx, cy, (fwd.z + aft.z) / 2);
          }
          if (o.listener) { const l = o.listener(), dd = Math.hypot((fwd.x + aft.x) / 2 - l.x, (fwd.y + aft.y) / 2 - l.y, fwd.z + 1.5 - l.z); if (dd < tr.near) { tr.near = dd; tr.nd = d; tr.nx = (fwd.x + aft.x) / 2; tr.ny = (fwd.y + aft.y) / 2; tr.nz = (fwd.z + aft.z) / 2; } }
          // (and every third car and the last, their bodies' middles: a train is heard from the length of it that is in the
          // open, not only its nearest car, which may be behind the station, audio.js trainAt)
          if (o.listener && (i % 3 === 0 || i === s.cars - 1)) { const q = (tr.pts = tr.pts || [])[tr.pn] || (tr.pts[tr.pn] = { x: 0, y: 0, z: 0 }); q.x = cx; q.y = cy; q.z = (fwd.z + aft.z) / 2 + 1.5; tr.pn++; }
          if (i === 0 || i === s.cars - 1) { // white at the head, red at the tail (a train backing out of a terminal: the other way round)
            const [ahead, side, up] = s.S.lamp || [9.85, 0.95, 1.25];
            const e = i === 0 ? 1 : -1, hx = (fwd.x - aft.x) / (2 * half), hy = (fwd.y - aft.y) / (2 * half), ex = cx + hx * e * ahead, ey = cy + hy * e * ahead;
            const front = (i === 0) !== !!tr.back;
            // (the glow as wide on the screen at any distance: a fixed 0.9 m was a disc a metre and a half across, the face
            // under it, seen from a platform; now a small bright core near, and still a light to be seen far off)
            const d = eye ? Math.hypot(ex - eye.x, ey - eye.y, fwd.z + up - eye.z) : 300, glow = Math.min(front ? 0.9 : 0.55, Math.max(0.12, d * (front ? 0.012 : 0.008)));
            for (const sd of [-1, 1]) lampAt(lamps++, ex - hy * sd * side, ey + hx * sd * side, fwd.z + up, front ? '#fff6dc' : '#ff2a1c', glow);
          }
        }
      }
      for (let i = lamps; i < lampPool.length; i++) lampPool[i].visible = false;
      for (const k of Object.values(kinds)) for (const L of k.lods) for (const m of L.meshes) { m.count = L.n; m.visible = L.n > 0; if (L.n) m.instanceMatrix.needsUpdate = true; }
      // (a phone's near copies given back to the GPU's memory 20 s after the last car near: sent when one first came near,
      // they had been held for good, a head car's 0.9 MB through every beat after a train had passed; sent again when one
      // comes near again)
      if (LEAN) for (const k of Object.values(kinds)) for (const L of k.lods) {
        if (!L.meshes.length || !L.meshes[0].userData.near) continue;
        if (L.n) { L.seen = api.t; L.freed = false; } else if (!L.freed && L.seen != null && api.t - L.seen > 20) { for (const m of L.meshes) m.geometry.dispose(); L.freed = true; }
      }
      if (pools) for (const p of pools.values()) { p.end(); if (p.warming) p.mesh.visible = true; } // (shown, empty, while it is warmed)
    }

    // ---------------------------------------------------------- the doors
    // A standing train's doors on the platform's side open a second after it stops and close before it pulls away;
    // the platform doors in front of them (game.json "psd": each door's middle along the course and the doors' line
    // off the track) slide open with them. A car's open doorway is the lit inside of the car, drawn over its closed
    // door; the platform doors' two leaves slide apart behind the cabinets.
    const DOOR = { // each kind's doors from its middle, their width and height, the floor over the rail and the side's half-width
      commuter: { z: [-7.23, -2.41, 2.41, 7.23], w: 1.3, h: 1.85, sill: 1.13, hw: 1.46 },
      ginza: { z: [-5.1, 0, 5.1], w: 1.3, h: 1.8, sill: 1.0, hw: 1.26 },
    };
    const doorOf = S => DOOR[S.doors] || DOOR.commuter;
    const openAt = (tau, L) => Math.max(0, Math.min(1, (tau - L.t2 - 1.2) / 1.6, (L.t3 - 2.6 - tau) / 1.6));
    let doorway = null, leafW = null, leafG = null, nLeaf = 0;
    const psdStops = [];
    for (const tr of Object.values(tracks)) for (const h of tr.halts) if (h.psd && h.psd.u && h.psd.u.length) psdStops.push({ tr, h, f: -1 });
    for (const P of psdStops) nLeaf += P.h.psd.u.length * 2;
    function doorMeshes() {
      if (doorway) return;
      // (the open doorway is the saloon seen end on: its light follows the saloon's, doors()). It was a flat warm white at its
      // own 1.2 after dark, twice the saloon's light through its windows: a standing train showed tall white slabs at its
      // doors (the stations session's night still at the Yamanote's platform, December 2026)
      const lit = new THREE.MeshStandardMaterial({ color: lin('#3b3631'), roughness: 0.8, emissive: lin('#d8cdb8'), emissiveIntensity: 0.3 });
      const cap = services.reduce((n, s) => n + s.cars * doorOf(s.S).z.length * (Math.ceil(plan(s, true).T / s.every_s) + 1), 0);
      doorway = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lit, Math.max(1, cap));
      doorway.count = 0; doorway.frustumCulled = false; doorway.receiveShadow = true; doorway.name = 'train-doorways'; world.add(doorway);
      doorway.userData.lit = lit;
      if (nLeaf) { // a leaf: a white panel to 0.72 m with a rail at 1.25 m and a stile, glass between
        const parts = [new THREE.BoxGeometry(0.98, 0.72, 0.05).translate(0, 0.36, 0), new THREE.BoxGeometry(0.98, 0.05, 0.06).translate(0, 1.255, 0), new THREE.BoxGeometry(0.06, 0.55, 0.05).translate(0.46, 0.99, 0)];
        leafW = new THREE.InstancedMesh(THREE.BufferGeometryUtils.mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ color: lin('#eceeed'), roughness: 0.45, metalness: 0.2 }), nLeaf);
        leafG = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.52, 0.03).translate(-0.03, 0.98, 0), new THREE.MeshStandardMaterial({ color: lin('#bcd3d6'), roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }), nLeaf);
        for (const m of [leafW, leafG]) { m.frustumCulled = false; m.castShadow = m === leafW; m.receiveShadow = true; world.add(m); }
        leafW.name = 'psd-leaves'; leafG.name = 'psd-glass';
      }
    }
    api.doorsOpen = []; // [{ track, station, f }] for a harness: the open share of each halt's doors that is open now
    function doors(live) {
      doorMeshes();
      doorway.userData.lit.emissiveIntensity = 0.45 * mats().lit.emissiveIntensity; // (the saloon's light, as its floor, seats and walls give it back on average)
      let n = 0;
      const want = new Map();
      for (const tr of live) {
        if (!tr.stops || tr.leg < 0) continue;
        const L = tr.legs[tr.leg], f = openAt(tr.tau, L), s = tr.s, D = doorOf(s.S), c = s.tr.c, side = L.h.side || 1;
        want.set(L.h, Math.max(want.get(L.h) || 0, f));
        if (f <= 0.001) continue;
        for (let i = 0; i < s.cars; i++) {
          const d = tr.x + (s.len / 2 - (i + 0.5) * s.S.len), [h0, h1] = s.tr.hide_m || [-Infinity, Infinity];
          if (d < h0 || d > h1 || inDark(s.tr, d)) continue; // (no doorway where its car is not drawn)
          c.at(d + 1, fwd); c.at(d - 1, aft);
          const hx = (fwd.x - aft.x) / 2, hy = (fwd.y - aft.y) / 2, lx = -hy * side, ly = hx * side, rot = Math.PI - Math.atan2(hx, hy);
          for (const z of D.z) {
            const x = (fwd.x + aft.x) / 2 + hx * z + lx * D.hw, y = (fwd.y + aft.y) / 2 + hy * z + ly * D.hw;
            dummy.position.set(x, (fwd.z + aft.z) / 2 + D.sill, -y);
            dummy.rotation.set(0, rot, 0);
            dummy.scale.set(0.06, D.h, D.w * f);
            dummy.updateMatrix();
            if (n < doorway.instanceMatrix.count) doorway.setMatrixAt(n++, dummy.matrix);
          }
        }
      }
      dummy.scale.set(1, 1, 1);
      doorway.count = api.doorways = n; doorway.visible = n > 0; if (n) doorway.instanceMatrix.needsUpdate = true;
      // the platform doors
      api.doorsOpen.length = 0;
      let k = 0, moved = false;
      for (const P of psdStops) {
        const f = want.get(P.h) || 0;
        api.doorsOpen.push({ track: P.tr.id, station: P.h.station, f });
        if (f === P.f) { k += P.h.psd.u.length * 2; continue; }
        P.f = f; moved = true;
        const c = P.tr.c, off = P.h.psd.off, q = (P.h.psd.w || 2) / 2, slide = q * (0.5 + 0.95 * f); // (each leaf half the opening wide)
        for (const u of P.h.psd.u) {
          c.at(u + 0.5, fwd); c.at(u - 0.5, aft);
          const hx = fwd.x - aft.x, hy = fwd.y - aft.y, rot = Math.atan2(hy, hx), nx = -hy * off, ny = hx * off;
          for (const e of [-1, 1]) {
            const x = (fwd.x + aft.x) / 2 + hx * e * slide + nx, y = (fwd.y + aft.y) / 2 + hy * e * slide + ny;
            dummy.position.set(x, (fwd.z + aft.z) / 2 + (P.tr.platform_m || 1.1), -y);
            dummy.rotation.set(0, rot + (e > 0 ? Math.PI : 0), 0);
            dummy.scale.set(q, 1, 1);
            dummy.updateMatrix();
            leafW.setMatrixAt(k, dummy.matrix); leafG.setMatrixAt(k, dummy.matrix); k++;
          }
        }
      }
      dummy.scale.set(1, 1, 1);
      if (moved && leafW) { leafW.instanceMatrix.needsUpdate = leafG.instanceMatrix.needsUpdate = true; }
    }

    // ---------------------------------------------------------- riding
    // The game's railway interface (which game.js boards and rides by): the trains standing at a station
    // with a halt still ahead of them on this map are cars you can board; a car is a whole train, placed by the
    // timetable; you stand in its third car by the doors, and get off at the next station onto its platform.
    const ride = api.ride = { cars: [], stations: [], events: [], mainline: true };
    // (a station under the ground, off the drawn line: "under": its street entrance, where it is boarded and left, at its "at")
    for (const st of stations) ride.stations.push(Object.assign(st, { train: true, deck: true, r: st.r || (st.under ? 14 : 120) }));
    const byKey = new Map(), where = { x: 0, y: 0, z: 0 };
    ride.sync = function (live) {
      const seen = new Set();
      ride.cars.length = 0;
      for (const tr of live) {
        if (!tr.stops || !tr.legs.length) continue;
        const s = tr.s, key = `${s.i}:${tr.k}`;
        let car = byKey.get(key);
        if (!car && !tr.legs.some(L => L.t2 > tr.tau + 0.1)) continue; // (boardable while a station is still ahead of it on this map)
        if (!car) { car = { id: key, train: true, mainline: true, s, k: tr.k, name: `${s.cars} cars`, line: s.line.en, rider: false, x: 0, y: 0, z: 0, h: 0, pitch: 0, speed: 0, leg: -1 }; byKey.set(key, car); }
        seen.add(key);
        const c = s.tr.c, was = car.leg;
        c.at(tr.x + 1, fwd); c.at(tr.x - 1, aft);
        car.x = (fwd.x + aft.x) / 2; car.y = (fwd.y + aft.y) / 2; car.z = (fwd.z + aft.z) / 2; car.h = Math.atan2(fwd.x - aft.x, fwd.y - aft.y);
        car.speed = tr.v; car.tau = tr.tau; car.legs = tr.legs; car.leg = tr.leg; car.ph = tr.ph; car.tr = tr;
        if (car.rider && was !== car.leg) {
          if (was >= 0 && car.leg < 0) ride.events.push({ type: 'depart', car });
          if (was < 0 && car.leg >= 0) ride.events.push({ type: 'arrive', car });
        }
        ride.cars.push(car);
      }
      for (const [key, car] of byKey) if (!seen.has(key)) byKey.delete(key);
    };
    ride.update = (dt, clk, people, skip) => { if (skip) api.t += dt * 7; }; // (the timetable run fast while you wait or skip ahead)
    const legAt = car => (car.leg >= 0 ? car.legs[car.leg] : null);
    ride.stationOf = id => { const car = byKey.get(id); const L = car && legAt(car); return L ? L.h.st : null; };
    ride.towards = car => (car.s.for ? car.s.for.en : car.s.line.en);
    ride.nextStop = car => { const L = car.legs.find(q => q.t2 > car.tau + 0.1); return L ? L.h.st : null; };
    ride.departsIn = car => { const L = legAt(car); return L ? Math.max(0, L.t3 - car.tau) : 0; };
    ride.eta = st => {
      let best = Infinity;
      for (const s of services) {
        const legs = stopsNow(s) ? plan(s, true).legs : [], j = legs.findIndex(q => q.h.st === st), L = legs[j];
        if (!L || j === legs.length - 1) continue; // (a train that ends its run on this map here is not one to wait for)
        let k = Math.ceil((api.t - s.offset_s - L.t2) / s.every_s);
        for (let i = 0; i < 200 && !runs(s, k); i++) k++; // (through the night, to the first train)
        best = Math.min(best, s.offset_s + k * s.every_s + L.t2 - api.t);
      }
      return best;
    };
    // a point in the train: m metres behind its middle, `across` to the platform's side, `up` over the rail
    function inTrain(car, m, across, up) {
      const s = car.s, c = s.tr.c, d = car.tr ? car.tr.x : 0, L = legAt(car) || car.legs.find(q => q.t2 > car.tau) || car.legs[car.legs.length - 1], side = L ? L.h.side || 1 : 1;
      c.at(d - m + 1, fwd); c.at(d - m - 1, aft);
      const hx = (fwd.x - aft.x) / 2, hy = (fwd.y - aft.y) / 2;
      where.x = (fwd.x + aft.x) / 2 - hy * side * across; where.y = (fwd.y + aft.y) / 2 + hx * side * across; where.z = (fwd.z + aft.z) / 2 + up;
      return { x: where.x, y: where.y, z: where.z, h: Math.atan2(hx, hy), side };
    }
    const riderM = car => car.s.len / 2 - 2.5 * car.s.S.len + doorOf(car.s.S).z[0]; // the third car, by its rear door
    ride.riderPos = car => { const q = inTrain(car, riderM(car), 0.55, doorOf(car.s.S).sill + 0.02); return { x: q.x, y: q.y, z: q.z, h: q.h - q.side * Math.PI / 2 - Math.PI }; };
    // in the tunnel: the rider's car beyond the stretch the cars are drawn on (the course's hide_m), on its way to or
    // from a station under the ground; the game veils the view and runs on to the next station
    ride.hidden = car => { if (!car || !car.tr) return false; const d = car.tr.x - riderM(car), [h0, h1] = car.s.tr.hide_m || [-Infinity, Infinity]; return d < h0 || d > h1 || inDark(car.s.tr, d); };
    ride.alightAt = car => { const L = legAt(car); if (!L) return null; if (L.h.st && L.h.st.under) return [L.h.st.x, L.h.st.y, L.h.st.z]; const q = inTrain(car, riderM(car), doorOf(car.s.S).hw + 1.4, (L.h.st ? L.h.st.z - car.z : 1.1)); return [q.x, q.y, q.z]; };
    ride.boardAt = car => { const q = inTrain(car, riderM(car), doorOf(car.s.S).hw + 1.4, 1.1); return [q.x, q.y, q.z]; };

    // ---------------------------------------------------------- the platform's announcements
    const num = n => ['', '1', '2', '3', '4', '5', '6'][n] || String(n);
    function announce(tr, what, level, pan, st, h) {
      const s = tr.s, n = h.platform, A = window.OEAudio, deep = n % 2 === 1;
      let ja = '', en = '', shown = '';
      // (the names in the slots of the shown line: the native ones in Chinese and Japanese)
      const nat = o => (OEI18n.lang === 'en' || !o.ja || (OEI18n.lang === 'zh' && /[぀-ヿ]/.test(o.ja)) ? o.en : o.ja), stName = OEI18n.lang === 'en' ? st.name : st.native || st.name;
      if (st.style === 'sydney') { // Sydney Trains' platforms: English, a chime, no melody
        if (what === 'approach') {
          en = `The next train to arrive on platform ${n} goes to ${s.for.en}. First stop, ${s.first}.`;
          shown = OEI18n.t('ride.train.syd_approach', { n, to: nat(s.for), first: s.first });
          if (A && A.on) A.platformChime(level, pan);
        } else if (what === 'pass') {
          en = `The next train on platform ${n} does not stop here. Please stand behind the yellow line.`;
          shown = OEI18n.t('ride.train.syd_pass', { n });
          if (A && A.on) A.platformChime(level, pan);
        } else if (what === 'arrive') {
          en = `This is ${st.name}. The train on platform ${n} goes to ${s.for.en}.`;
          shown = OEI18n.t('ride.train.syd_arrive', { station: stName, n, to: nat(s.for) });
        } else if (what === 'melody') return;
        else if (what === 'close') {
          en = 'Doors closing. Please stand clear.';
          shown = OEI18n.t('ride.train.syd_close');
          if (A && A.on) A.doorChime(level, pan);
        }
        caption('', en, shown || en);
        const spoken = say('', en, level, deep);
        api.said.push({ t: api.t, track: s.track, station: st.id, platform: n, what, ja, en, spoken });
        if (api.said.length > 40) api.said.shift();
        return;
      }
      // (JR West's and JR Central's platforms are のりば, "platform"; a Shinkansen 到着します, "arrives")
      const jrw = st.style === 'jrw', ban = jrw ? '番のりば' : '番線', where = jrw ? 'platform' : 'track', shk = s.kind === 'shinkansen';
      const last = lastOf(s, tr.k); // (the night's last train: said so as it comes in, 最終電車, as a Tokyo platform does)
      if (what === 'approach' && last && !shk) {
        ja = `まもなく、${num(n)}${ban}に、${s.line.ja}、${s.for.ja}行き、最終電車が、まいります。お乗り遅れのないよう、ご注意ください。`;
        en = `The last ${s.line.en} train for ${s.for.en} is arriving on ${where} ${n}. This is the last train tonight.`;
        shown = jrw ? OEI18n.t('ride.train.last_platform', { line: nat(s.line), to: nat(s.for), n }) : OEI18n.t('ride.train.last_track', { line: nat(s.line), to: nat(s.for), n });
        if (A && A.on) A.platformChime(level, pan);
      } else if (what === 'approach') {
        ja = shk ? `まもなく、${num(n)}${ban}に、${s.line.ja}号、${s.for.ja}行きが、到着します。黄色い線の内側まで、お下がりください。`
          : `まもなく、${num(n)}${ban}に、${s.line.ja}、${s.for.ja}行きが、まいります。危ないですから、黄色い点字ブロックまで、お下がりください。`;
        en = shk ? `The ${s.line.en} for ${s.for.en} is arriving at ${where} ${n}.` : `The ${s.line.en} train for ${s.for.en} is arriving on ${where} ${n}. Please stand behind the yellow blocks.`;
        const v = { line: nat(s.line), to: nat(s.for), n };
        shown = shk ? (jrw ? OEI18n.t('ride.train.shk_platform', v) : OEI18n.t('ride.train.shk_track', v)) : (jrw ? OEI18n.t('ride.train.approach_platform', v) : OEI18n.t('ride.train.approach_track', v));
        if (A && A.on) A.platformChime(level, pan);
      } else if (what === 'pass') {
        ja = `まもなく、${num(n)}${ban}を、電車が通過します。危ないですから、黄色い点字ブロックまで、お下がりください。`;
        en = `A train will pass on ${where} ${n}. Please stand behind the yellow blocks.`;
        shown = jrw ? OEI18n.t('ride.train.pass_platform', { n }) : OEI18n.t('ride.train.pass_track', { n });
        if (A && A.on) A.platformChime(level, pan);
      } else if (what === 'arrive') {
        ja = `${st.native}、${st.native}。ご乗車、ありがとうございます。`;
        en = `${st.name}. ${st.name}.`;
        shown = OEI18n.t('ride.train.arrive', { station: stName });
        if (A && A.on) A.doorChime(level, pan);
      } else if (what === 'melody') {
        if (A && A.on) A.melody(level, pan, n % 2);
        return;
      } else if (what === 'close') {
        ja = `${num(n)}${ban}、ドアが閉まります。ご注意ください。`;
        en = `${jrw ? 'Platform' : 'Track'} ${n}: the doors are closing.`;
        shown = jrw ? OEI18n.t('ride.train.close_platform', { n }) : OEI18n.t('ride.train.close_track', { n });
        if (A && A.on) setTimeout(() => A.doorChime(level, pan), 2600);
      }
      caption(`${what === 'arrive' ? '' : '♪ '}${ja}`, en, shown || en);
      const spoken = say(ja, en, level, deep);
      api.said.push({ t: api.t, track: s.track, station: st.id, platform: n, what, ja, en, spoken });
      if (api.said.length > 40) api.said.shift();
    }

    api.update = function (dt, cam) {
      const t0 = api.t, t1 = (api.t += dt);
      const live = api.live = at(t1);
      place(live);
      if (capEl && capT > 0 && (capT -= dt) <= 0) capEl.style.opacity = 0;
      const l = o.listener ? o.listener() : null, A = window.OEAudio;
      if (!l) return;
      // the pan: how far to the camera's right the thing is
      const right = cam ? new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion) : null;
      const panOf = (x, y) => { if (!right) return 0; const dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy) || 1; return Math.max(-1, Math.min(1, (dx * right.x - dy * right.z) / d)) * 0.85; };
      // the three nearest trains have a voice each (their rumble, joints and motors)
      const near = live.filter(tr => tr.near < HEAR && Math.abs(tr.v) > 0.05).sort((a, b) => a.near - b.near).slice(0, 3);
      api.voices = [0, 0, 0];
      if (A && A.train) for (let i = 0; i < 3; i++) {
        const tr = near[i];
        if (!tr) { if (A.trainAt) A.trainAt(i, null, dt); else A.train(i, 0); continue; }
        const level = Math.pow(Math.max(0, 1 - tr.near / HEAR), 2.2) * (1 + 0.6 * Math.max(0, 1 - tr.near / 30)), pan = panOf(tr.nx, tr.ny);
        api.voices[i] = level;
        // (its rumble, its wheels a bogie at a time, and over a deck the deck: audio.js trainAt, from where it is)
        // (and where its nearest car is, its body's middle over the rail, and your ear: what the air and what stands between
        // take off it, audio.js reach)
        if (A.trainAt) A.trainAt(i, { near: tr.near, above: (tr.nz ?? l.z) - l.z, v: Math.abs(tr.v), a: tr.back ? -tr.a : tr.a, len: tr.s.S.len, pan, fast: false, kind: tr.s.S.vvvf, curve: curveAt(tr.s.tr.c, tr.nd ?? tr.x),
          under: !!l.under, at: { x: tr.nx, y: tr.ny, z: (tr.nz ?? l.z) + 1.5 }, pts: (tr.pts || []).slice(0, tr.pn), ear: l }, dt);
        else A.train(i, level, pan, Math.abs(tr.v), tr.back ? -tr.a : tr.a, false);
      }
      // the announcements, while you are in hearing of a station
      for (const st of stations) {
        const ds = Math.hypot(st.at[0] - l.x, st.at[1] - l.y, (st.at[2] - l.z) * 2), hear = st.hear_m || 150;
        if (ds >= hear) continue;
        for (const tr of live) {
          const s = tr.s, h = s.tr.halts.find(q => q.st === st);
          if (!h || h.platform == null) continue;
          const tau1 = tr.tau, tau0 = tau1 - (t1 - t0), cross = at => tau0 < at && tau1 >= at;
          const level = Math.pow(1 - ds / hear, 0.8), pan = panOf(st.at[0], st.at[1]) * 0.4;
          const L = tr.stops && tr.legs.find(q => q.h === h);
          if (L) {
            if (cross(L.t1 - 7)) announce(tr, 'approach', level, pan, st, h);
            if (cross(L.t2 + 0.6)) announce(tr, 'arrive', level, pan, st, h);
            if (cross(L.t3 - 13)) announce(tr, 'melody', level, pan, st, h);
            if (cross(L.t3 - 5.5)) announce(tr, 'close', level, pan, st, h);
          } else if (!tr.stops) {
            const tp = passAt(s, h.m - s.len / 2); // its head at the platform's middle
            if (cross(tp - 16)) announce(tr, 'pass', level, pan, st, h);
          }
        }
      }
      doors(live);
      ride.sync(live);
    };
    // the veil over a ride in the tunnel: the dark of the tunnel with the line's name and where it is going, faded in and
    // out (game.js shows it while ride.hidden says the rider's car is out of sight)
    let veilEl = null;
    api.veil = (on, text = '') => {
      if (!veilEl) {
        if (!on) return;
        veilEl = document.createElement('div');
        veilEl.id = 'g-tunnel';
        Object.assign(veilEl.style, { position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', zIndex: 25, opacity: 0, transition: 'opacity 0.6s ease',
          background: 'radial-gradient(ellipse at 50% 55%, rgba(24, 20, 16, 0.96), rgba(4, 5, 7, 0.995) 70%)', color: '#f4efe6', font: '500 15px/1.5 "Inter Tight", "Public Sans", system-ui, sans-serif', letterSpacing: '0.04em', textAlign: 'center' });
        (document.getElementById('game') || document.body).appendChild(veilEl);
      }
      if (on && veilEl.dataset.text !== text) { veilEl.dataset.text = text; veilEl.innerHTML = text; }
      veilEl.style.opacity = on ? 1 : 0;
      api.veiled = !!on;
    };
    api.hush = () => { const A = window.OEAudio; if (A && A.train) for (let i = 0; i < 3; i++) A.train(i, 0); if (window.speechSynthesis) window.speechSynthesis.cancel(); if (capEl) capEl.style.opacity = 0; };
    // the next train to call or pass at a platform: { s, in_s, stops }, for a sign or a harness
    api.next = (platform, stationId) => {
      let best = null;
      const st = stationId ? stationById(stationId) : stations[0];
      for (const s of services) {
        const h = s.tr.halts.find(q => q.st === st && q.platform === platform);
        if (!h) continue;
        const stops = stopsNow(s), P = plan(s, stops), L = P.legs.find(q => q.h === h), tArr = L ? L.t2 : passAt(s, h.m);
        let k = Math.ceil((api.t - s.offset_s - tArr) / s.every_s);
        for (let i = 0; i < 200 && !runs(s, k); i++) k++; // (through the night, to the first train)
        const due = s.offset_s + k * s.every_s + tArr - api.t;
        if (!best || due < best.in_s) best = { s, in_s: due, stops };
      }
      return best;
    };
    return api; // (the first update places the trains: the game's clock, which says whether a rapid runs, is not set yet)
  }
  return { create, STOCK };
})();
