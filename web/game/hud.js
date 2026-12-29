// HUD pieces: the minimap (heading-up, with the GPS route), the full map, the ride app's map, the
// dialogue box (typewriter lines with a voice beep per character),
// toasts and HTML labels. The map is drawn once from the same data as the 3D scene:
// water mask, building footprints, parks and roads.
'use strict';
window.OEHud = (function () {
  const $ = s => document.querySelector(s);
  // a style variable's value, read once a frame: the minimap asked the page for its colours at every icon and line, each ask
  // a style recalculation where the frame had written to the page, 4 s of the minute after Play on a phone's profile
  // (tools/play_minute.js); a change of the page's colours is seen the frame after
  const cssMemo = new Map();
  let cssClear = false;
  const css = name => {
    let v = cssMemo.get(name);
    if (v === undefined) {
      v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); cssMemo.set(name, v);
      if (!cssClear) { cssClear = true; requestAnimationFrame(() => { cssMemo.clear(); cssClear = false; }); }
    }
    return v;
  };

  // ------------------------------------------------------------ base map, 1 px = 2 m
  // edge: the drive area's corners (game.bounds.ground, bounds.js), or none: the map past it shaded, as an open world greys
  // what is not open yet, so its edge is seen on the map before it is met on the street
  function baseMap(D, edge) {
    const G = D.G, f = D.scene.frame, PX = 2, w = Math.round((f.x[1] - f.x[0]) / PX), h = Math.round((f.y[1] - f.y[0]) / PX);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    // (a canvas kept in memory, drawn by the CPU: one the GPU draws waits for its queue at each fill, and on a busy
    // or software GPU this map took seconds of the loader, issue 299; it is only ever a source for the minimaps)
    const g = cv.getContext('2d', { willReadFrequently: true });
    const X = x => (x - f.x[0]) / PX, Y = y => (f.y[1] - y) / PX;
    g.fillStyle = css('--gm-land'); g.fillRect(0, 0, w, h);
    // water from the 5 m mask: drawn a pixel a cell on a canvas of the mask's size, then scaled up without
    // smoothing (each cell its 2.5 px square), not written pixel by pixel into the whole map's image, whose
    // read and write back were 70 MB and two seconds of the loader in a big city (issue 299)
    const wm = G.water, bytes = typeof wm.bits === 'string' ? Uint8Array.from(atob(wm.bits), c => c.charCodeAt(0)) : wm.bits;
    const wc = new THREE.Color(css('--gm-water')), mc = document.createElement('canvas');
    mc.width = wm.nx; mc.height = wm.ny;
    const mg = mc.getContext('2d', { willReadFrequently: true }), img = mg.createImageData(wm.nx, wm.ny), px = new Uint32Array(img.data.buffer);
    const rgba = new Uint8ClampedArray([wc.r * 255, wc.g * 255, wc.b * 255, 255]), one = new Uint32Array(rgba.buffer)[0];
    for (let k = 0, n = wm.nx * wm.ny; k < n; k++) if ((bytes[k >> 3] >> (7 - (k & 7))) & 1) px[k] = one;
    mg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(mc, 0, 0, wm.nx * wm.cell / PX, wm.ny * wm.cell / PX);
    g.imageSmoothingEnabled = true;
    g.fillStyle = css('--gm-park');
    for (const p of D.P.places) for (const poly of p.polygons) {
      g.beginPath();
      for (const ring of poly) { for (let k = 0; k < ring.length; k += 2) { const x = X(ring[k] / 10), y = Y(ring[k + 1] / 10); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
      g.fill('evenodd');
    }
    g.strokeStyle = css('--gm-road'); g.lineCap = 'round';
    for (const r of G.paths.road) {
      g.lineWidth = { motorway: 7, trunk: 6, primary: 5, secondary: 4.5, tertiary: 4 }[r.c] || 3;
      g.beginPath();
      for (let k = 0; k < r.p.length; k += 3) { const x = X(r.p[k] / 10), y = Y(r.p[k + 1] / 10); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.fillStyle = css('--gm-pier');
    for (const r of D.P.piers || []) { g.beginPath(); for (let k = 0; k < r.length; k += 2) { const x = X(r[k] / 10), y = Y(r[k + 1] / 10); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.fill(); }
    g.fillStyle = css('--gm-bldg');
    for (const sd of D.B.s) {
      const r = sd[4];
      g.beginPath();
      for (let k = 0; k < r.length; k += 2) { const x = X(r[k] / 10), y = Y(r[k + 1] / 10); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.fill();
    }
    if (edge && edge.length > 2) {
      g.beginPath(); g.rect(0, 0, w, h);
      edge.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))));
      g.closePath();
      g.fillStyle = 'rgba(4, 6, 11, 0.58)'; g.fill('evenodd');
      g.beginPath(); edge.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])))); g.closePath();
      g.strokeStyle = css('--line') || 'rgba(255,255,255,0.35)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
    }
    return { canvas: cv, X, Y, PX };
  }

  // ------------------------------------------------------------ minimap
  function minimap(canvas, base) {
    const g = canvas.getContext('2d'), S = canvas.width;
    // Redrawn 30 times a second at most (issue 352): the whole map, its route and its icons were painted on every
    // frame of the game, and at 60 a second or more nobody sees every second painting of a 2D map.
    let drawnAt = -1e9;
    return function draw({ x, y, yaw, heading, radius, route, icons, ride }) {
      const now = performance.now();
      if (now - drawnAt < 30 && !navigator.webdriver) return;
      if (window.__draw && window.__draw.on === false) return; // (a check's frame not drawn: the next one drawn paints it, game.js unseenFrame)
      drawnAt = now;
      const k = (S / 2) / radius * base.PX; // canvas px per base px
      g.save();
      g.clearRect(0, 0, S, S);
      g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); g.clip();
      g.fillStyle = css('--gm-water'); g.fillRect(0, 0, S, S);
      g.translate(S / 2, S / 2);
      g.rotate(-yaw);
      g.scale(k, k);
      g.translate(-base.X(x), -base.Y(y));
      g.imageSmoothingEnabled = true;
      // only the square of the map the turned minimap can show, not the whole city each frame
      const cv = base.canvas, h = Math.ceil(radius / base.PX * Math.SQRT2) + 4;
      const sx = Math.max(0, Math.floor(base.X(x) - h)), sy = Math.max(0, Math.floor(base.Y(y) - h));
      const sw = Math.min(cv.width, Math.ceil(base.X(x) + h)) - sx, sh = Math.min(cv.height, Math.ceil(base.Y(y) + h)) - sy;
      if (sw > 0 && sh > 0) g.drawImage(cv, sx, sy, sw, sh, sx, sy, sw, sh);
      if (route && route.length > 1) {
        g.strokeStyle = css('--sun'); g.lineWidth = 3.5 / k; g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        let pen = false; // (a route through a lift breaks where the lift goes up or down: a null, and the line goes on from the other floor)
        for (const p of route) { if (!p) { pen = false; continue; } if (pen) g.lineTo(base.X(p[0]), base.Y(p[1])); else g.moveTo(base.X(p[0]), base.Y(p[1])); pen = true; }
        g.stroke();
      }
      if (ride && ride.length > 1) rideLine(g, ride, base.X, base.Y, 1 / k);
      g.restore();
      // icons stay upright; clamp off-map ones to the rim
      g.save();
      g.translate(S / 2, S / 2);
      const cs = Math.cos(-yaw), sn = Math.sin(-yaw);
      for (const ic of icons) {
        let dx = (ic.x - x) / radius * (S / 2), dy = -(ic.y - y) / radius * (S / 2);
        let px = dx * cs - dy * sn, py = dx * sn + dy * cs;
        const r = Math.hypot(px, py), lim = S / 2 - 10;
        if (r > lim) { if (!ic.pin) continue; px *= lim / r; py *= lim / r; }
        drawIcon(g, ic.h == null ? ic : Object.assign({}, ic, { rot: ic.h - yaw }), px, py);
      }
      // the player, at the centre
      g.rotate(heading - yaw);
      g.fillStyle = '#ffffff'; g.strokeStyle = css('--bg'); g.lineWidth = 2; // white on the gold route
      g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
      g.restore();
      g.strokeStyle = css('--line'); g.lineWidth = 2;
      g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); g.stroke();
      // north mark
      const nx = S / 2 + Math.sin(-yaw) * (S / 2 - 12) * -1, ny = S / 2 - Math.cos(-yaw) * (S / 2 - 12);
      g.fillStyle = css('--ink'); g.font = '700 11px "Public Sans", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('N', nx, ny);
    };
  }
  // a ride's route still to drive: a light line on a dark casing, as the ride apps draw it on a dark map
  // (X, Y: map metres to the canvas; px: one screen pixel in the canvas's units)
  function rideLine(g, pts, X, Y, px) {
    g.save();
    g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
    g.strokeStyle = 'rgba(4,6,11,0.85)'; g.lineWidth = 6.5 * px; g.stroke();
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 3.4 * px; g.stroke();
    g.restore();
  }
  function drawIcon(g, ic, x, y) {
    g.save();
    g.translate(x, y);
    const col = ic.color || css('--ink');
    if (ic.kind === 'ridecar') { // the car coming for you, from above, facing the way it drives
      g.rotate(ic.rot || 0);
      g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 5; g.shadowOffsetY = 1.5;
      g.fillStyle = ic.color || '#f4f1ea'; g.strokeStyle = '#04060b'; g.lineWidth = 1.2;
      g.beginPath(); g.roundRect ? g.roundRect(-4.6, -8.5, 9.2, 17, 3.2) : g.rect(-4.6, -8.5, 9.2, 17); g.fill();
      g.shadowColor = 'transparent'; g.stroke();
      g.fillStyle = 'rgba(4,6,11,0.78)'; // the windscreen and the back window
      g.beginPath(); g.moveTo(-3.4, -3.6); g.lineTo(3.4, -3.6); g.lineTo(2.8, -6.2); g.lineTo(-2.8, -6.2); g.closePath(); g.fill();
      g.fillRect(-3, 4, 6, 2);
    } else if (ic.kind === 'pickup') { // where the ride pulls in: a pin with a hole
      g.fillStyle = css('--accent'); g.strokeStyle = '#04060b'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-2.5, -5, -7, -8, -7, -13); g.arc(0, -13, 7, Math.PI, 0); g.bezierCurveTo(7, -8, 2.5, -5, 0, 0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#04060b'; g.beginPath(); g.arc(0, -13, 2.6, 0, Math.PI * 2); g.fill();
    } else if (ic.kind === 'you') { // you, as the apps show you: a blue dot in a white ring, a soft halo, the way you face
      g.fillStyle = 'rgba(78,161,255,0.2)'; g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill();
      if (ic.rot != null) { g.save(); g.rotate(ic.rot); g.fillStyle = 'rgba(78,161,255,0.45)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 15, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill(); g.restore(); }
      g.fillStyle = '#4ea1ff'; g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
      g.beginPath(); g.arc(0, 0, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (ic.kind === 'dest') { // where you're going: a square on a stalk
      g.strokeStyle = '#f4f1ea'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -12); g.stroke();
      g.fillStyle = '#f4f1ea'; g.strokeStyle = '#04060b'; g.lineWidth = 1.2; g.fillRect(-5.5, -19, 11, 9); g.strokeRect(-5.5, -19, 11, 9);
      g.fillStyle = '#04060b'; g.fillRect(-2, -16.5, 4, 4);
    } else if (ic.kind === 'quest') {
      g.fillStyle = css('--sun'); g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 3.5 : 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    } else if (ic.kind === 'npc') {
      g.fillStyle = col; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = '800 10px "Public Sans", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ic.label || '!', 0, 0.5);
    } else if (ic.kind === 'bike') { // a share cycles' port (bike.js): a teal disc with a bicycle in white, two wheels and a frame
      g.fillStyle = '#1f6f73'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.1;
      g.beginPath(); g.arc(-2.8, 1.4, 2.2, 0, Math.PI * 2); g.moveTo(5, 1.4); g.arc(2.8, 1.4, 2.2, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-2.8, 1.4); g.lineTo(-0.6, -1.6); g.lineTo(1.9, -1.6); g.lineTo(2.8, 1.4); g.moveTo(-0.6, -1.6); g.lineTo(0.2, 1.4); g.lineTo(1.9, -1.6); g.stroke();
    } else if (ic.kind === 'quest2') { // where a line you are not tracking leads
      g.fillStyle = '#ffffff'; g.strokeStyle = css('--sun'); g.lineWidth = 1.8;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 3 : 6.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
    } else if (ic.kind === 'trig') { // a trig station: hollow until surveyed
      g.fillStyle = ic.done ? css('--sun') : '#ffffff'; g.strokeStyle = ic.done ? '#ffffff' : '#8a6d1d'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(0, -7.5); g.lineTo(7, 5); g.lineTo(-7, 5); g.closePath(); g.fill(); g.stroke();
    } else if (ic.kind === 'fish') { // a fishing spot: a blue disc with a fish
      g.fillStyle = '#1d6f8f'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(-0.8, 0, 3.4, 2.1, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(2, 0); g.lineTo(4.2, -2); g.lineTo(4.2, 2); g.closePath(); g.fill();
    } else if (ic.kind === 'gull') { // a flock of gulls: a gull in flight on a pale disc
      g.fillStyle = '#ffffff'; g.strokeStyle = '#6d8796'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#33424c'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-4.4, 0.4); g.quadraticCurveTo(-2.2, -2.6, 0, 0.8); g.quadraticCurveTo(2.2, -2.6, 4.4, 0.4); g.stroke();
    } else if (ic.kind === 'landmark' || ic.kind === 'place') { // somewhere to travel to: a ringed pin, a gold heart for a landmark, a gold ring for a place
      g.fillStyle = 'rgba(6, 10, 18, 0.78)'; g.beginPath(); g.arc(0, 0, 6.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = ic.kind === 'landmark' ? '#f4efe6' : css('--sun'); g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 5.2, 0, Math.PI * 2); g.stroke();
      g.fillStyle = ic.kind === 'landmark' ? css('--sun') : '#ffffff'; g.beginPath(); g.arc(0, 0, 2.6, 0, Math.PI * 2); g.fill();
    } else if (ic.kind === 'district') { // another district of the city, a map of its own: a diamond, in the accent
      g.rotate(Math.PI / 4);
      g.fillStyle = 'rgba(6, 10, 18, 0.82)'; g.fillRect(-6, -6, 12, 12);
      g.strokeStyle = css('--accent'); g.lineWidth = 1.6; g.strokeRect(-4.6, -4.6, 9.2, 9.2);
      g.fillStyle = css('--accent'); g.fillRect(-2, -2, 4, 4);
    } else if (ic.kind === 'ferry' || ic.kind === 'heli' || ic.kind === 'wharf' || ic.kind === 'pad' || ic.kind === 'waypoint' || ic.kind === 'car' || ic.kind === 'ride') {
      const bg = { ferry: '#1e5b3a', heli: '#c62d2a', wharf: '#24577a', pad: '#c62d2a', waypoint: css('--accent'), car: '#2f5d8c', ride: '#d08a00' }[ic.kind];
      g.fillStyle = bg; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(0, 0, ic.kind === 'ferry' || ic.kind === 'heli' ? 5 : 6.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = '800 8.5px "Public Sans", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText({ wharf: 'F', pad: 'H', waypoint: '◆', ferry: '', heli: '', car: 'C', ride: ic.label || 'T' }[ic.kind], 0, 0.5);
    }
    g.restore();
  }

  // ------------------------------------------------------------ the ride app's map
  // North up and framed on what matters, as a ride app frames it: the car and the pick-up while
  // it comes (and you, if you're a walk from the pick-up), the car and where you're going on the
  // way. The frame glides to follow rather than jumping. The route still to drive is a light line
  // on a dark casing; you are the blue dot, with a dotted walk to the pick-up when it is a walk.
  function rideMap(canvas, base) {
    const g = canvas.getContext('2d');
    let view = null;
    return function draw({ route, car, pickup, you, dest, reset }) {
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      // the frame: everything in it, with a margin, and never closer than 160 m across
      const pts = [car, pickup, you, dest].filter(Boolean);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
      const pad = 34, span = Math.max(160, (x1 - x0) * h / w, y1 - y0);
      const want = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: Math.min((w - 2 * pad) / Math.max(160, x1 - x0), (h - 2 * pad - 14) / span) };
      if (!view || reset) view = Object.assign({}, want);
      else { const e = 0.08; view.cx += (want.cx - view.cx) * e; view.cy += (want.cy - view.cy) * e; view.k *= Math.pow(want.k / view.k, e); }
      const { cx, cy, k } = view, ox = w / 2, oy = h / 2 + 7; // a little low, under the pins' heads
      const sx = x => ox + (x - cx) * k, sy = y => oy - (y - cy) * k;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = css('--gm-water'); g.fillRect(0, 0, w, h);
      // the base map (1 px = base.PX m), only the part in view
      const a = k * base.PX, bx = base.X(cx), by = base.Y(cy);
      g.save();
      g.setTransform(a * dpr, 0, 0, a * dpr, (ox - bx * a) * dpr, (oy - by * a) * dpr);
      g.imageSmoothingEnabled = true;
      const hw = w / 2 / a + 2, hh = h / 2 / a + 2, cv = base.canvas;
      const u0 = Math.max(0, Math.floor(bx - hw)), v0 = Math.max(0, Math.floor(by - hh)), u1 = Math.min(cv.width, Math.ceil(bx + hw)), v1 = Math.min(cv.height, Math.ceil(by + hh));
      if (u1 > u0 && v1 > v0) g.drawImage(cv, u0, v0, u1 - u0, v1 - v0, u0, v0, u1 - u0, v1 - v0);
      g.restore();
      g.fillStyle = 'rgba(4,6,11,0.18)'; g.fillRect(0, 0, w, h); // a touch darker, so the route reads
      if (route && route.length > 1) rideLine(g, route, sx, sy, 1);
      if (you && pickup && Math.hypot(you.x - pickup.x, you.y - pickup.y) > 15) { // the walk to the pick-up
        g.save(); g.setLineDash([2, 5]); g.lineCap = 'round'; g.strokeStyle = '#7fb8ff'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(sx(you.x), sy(you.y)); g.lineTo(sx(pickup.x), sy(pickup.y)); g.stroke(); g.restore();
      }
      if (dest) drawIcon(g, { kind: 'dest' }, sx(dest.x), sy(dest.y));
      if (pickup) drawIcon(g, { kind: 'pickup' }, sx(pickup.x), sy(pickup.y));
      if (you) drawIcon(g, { kind: 'you', rot: you.h }, sx(you.x), sy(you.y));
      if (car) drawIcon(g, { kind: 'ridecar', rot: car.h, color: car.color }, sx(car.x), sy(car.y));
      // a scale bar, as a map has
      const m = [20, 50, 100, 200, 500, 1000, 2000].find(v => v * k > 44) || 2000, L = m * k;
      g.fillStyle = 'rgba(236,232,225,0.75)'; g.fillRect(10, h - 12, L, 1.5); g.fillRect(10, h - 16, 1.5, 5.5); g.fillRect(10 + L - 1.5, h - 16, 1.5, 5.5);
      g.font = '400 9px "JetBrains Mono", ui-monospace, monospace'; g.textBaseline = 'bottom'; g.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, 16 + L, h - 9);
    };
  }

  // ------------------------------------------------------------ dialogue: typewriter with voice beeps
  // A story's speakers (npc.log) are written in its log as each line begins, and the answer given as it is chosen
  // (api.log: log.js). A line typed a letter at a time is shown whole on the first press and passed on the second.
  // One step back (back()) shows the line said before, whole, with its speaker; on again comes back to the line that
  // was being said, and the question with it.
  // A call is said hands-free (opts.free): its lines run along the foot of the frame and pass by themselves at the pace
  // they are read (a press passes one sooner), and the player walks and looks while it is said, as a phone call in an
  // open-world game is taken (a radio on the walk, calls in the ear while you swing or drive: never a stop to listen).
  // cut(): a line cut off where it stands (the world stopped under it), the call gone without its ending.
  function dialogue(audio) {
    const box = $('#gd'), nameEl = $('#gd-name'), roleEl = $('#gd-role'), textEl = $('#gd-text'), choicesEl = $('#gd-choices'), hint = $('#gd-hint');
    let cur = null, view = 0, shutAt = -1e9;
    // (the step back's word over the speaker's name, story.css .g-dialog.back .gd-head::before: in the player's language)
    { const head0 = box.querySelector('.gd-head'), word = () => { if (head0) head0.dataset.before = OEI18n.t('hud.talk.said_before'); }; word(); OEI18n.on(word); }
    const said = []; // (the lines said, latest last: for the step back, across one speaker's talk and the next)
    const touchy = () => matchMedia('(pointer: coarse)').matches;
    const head = npc => { box.style.setProperty('--npc', npc.color || 'var(--accent)'); box.dataset.era = npc.alive === false ? 'past' : ''; nameEl.textContent = npc.name; roleEl.textContent = npc.role || ''; }; // (someone of another year: a story sets their words in another face)
    // A line is shown two lines of words at a time (the Xbox Accessibility Guidelines, XAG 104, and the Game Accessibility
    // Guidelines: no more than two lines of subtitles at once, about 40 characters a line; docs/LOOK.md "The words of a
    // talk"): a longer one is cut into pages where the box as it is laid out now would break onto a third line, at the
    // last sentence's or clause's end before it where there is one, else at a word. The log and the step back keep the
    // line whole.
    function pages(text) {
      const lh = parseFloat(getComputedStyle(textEl).lineHeight) || 26, fits = t => { textEl.textContent = t; return textEl.scrollHeight <= lh * 2.35; };
      const out = [];
      let rest = text.trim();
      for (let guard = 0; rest && guard < 12; guard++) {
        if (fits(rest)) { out.push(rest); break; }
        // (Chinese and Japanese have no spaces to break at: a Latin word, a number or a single character is a unit, joined with
        // nothing; sentences end at 。！？…」 and clauses at 、，；：, as English ends at . ! ? and , ; :)
        const cjk = OEI18n.isCJK(rest), words = cjk ? rest.match(/[A-Za-z0-9][A-Za-z0-9'’.:%\-]*|\s+|[\s\S]/g) : rest.split(' '), glue = cjk ? '' : ' ';
        let lo = 1, hi = words.length - 1;
        while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (fits(words.slice(0, m).join(glue))) lo = m; else hi = m - 1; }
        let cut = lo;
        for (let k = lo; k > Math.max(1, Math.floor(lo * 0.55)); k--) if (/[.!?…。！？」』]["'”’)）」』]?$/.test(words[k - 1]) && !(cjk && /[A-Za-z0-9]$/.test(words[k - 1]) && /^[A-Za-z0-9]/.test(words[k] || ''))) { cut = k; break; }
        if (cut === lo) for (let k = lo; k > Math.max(1, Math.floor(lo * 0.6)); k--) if (/[,;:—–、，；：]$/.test(words[k - 1])) { cut = k; break; }
        if (cjk) while (cut > 1 && /^[、。，．！？）」』…ーぁぃぅぇぉっゃゅょゎ,.!?;:)]/.test(words[cut] || '')) cut--; // (no line, no page, begins with a closing mark or a small kana: kinsoku)
        out.push(words.slice(0, cut).join(glue).trim()); rest = words.slice(cut).join(glue).trim();
      }
      textEl.textContent = '';
      return out.length ? out : [text];
    }
    function show(npc, lines, choices, done, opts = {}) {
      // (a call said hands-free that another line takes the place of has ended: its end is told, as when its last line
      // passes. Replaced without it, the office's call back on the line after the first print never told the story it had
      // passed, and the story's name waited for its fallback, 24 s after the line had gone: launch on train-5)
      const was = cur && cur.free && cur.done ? cur.done : null;
      cur = { npc, lines, choices: choices || [], done, i: 0, typed: 0, full: '', t: 0, free: !!opts.free && !(choices || []).length };
      view = 0; box.hidden = false; box.classList.remove('back', 'cut'); box.classList.toggle('free', cur.free);
      head(npc);
      // (each line in its pages: whole[i] the line a page begins, null for the pages after its first)
      const pg = [], whole = [];
      for (const l of lines) { const ps = pages(l); ps.forEach((t, k) => { pg.push(t); whole.push(k ? null : l); }); }
      cur.lines = pg; cur.whole = whole;
      next(true);
      if (was) was(undefined, false);
    }
    const hintFor = () => (cur.free ? '' : cur.i < cur.lines.length - 1 || !cur.choices.length ? OEI18n.t(touchy() ? 'hud.talk.next_touch' : 'hud.talk.next_key') : ''); // (a call's lines pass by themselves)
    const readS = t => Math.max(2.4, Math.min(7.5, 1.6 + 0.045 * OEI18n.weight(t))); // (a line held for as long as it takes to read, after it is typed)
    function next(first, hand) { // (hand: passed by a key or a tap, not by the story or a check)
      if (!cur) return;
      if (!first && view > 0) { view--; return view ? recall() : present(); } // (stepping back: on is forward through what was said, to the line being said)
      if (!first && cur.typed < cur.full.length) { cur.typed = cur.full.length; textEl.textContent = cur.full; hint.innerHTML = hintFor(); showChoices(); return; } // finish the line at once
      if (!first) cur.i++;
      if (cur.i >= cur.lines.length) { if (cur.choices.length) return; close(undefined, hand); return; }
      cur.full = cur.lines[cur.i]; cur.typed = 0; cur.t = 0;
      textEl.textContent = '';
      choicesEl.innerHTML = '';
      hint.innerHTML = ''; // (to go on is offered once the line is whole: tick)
      const line = cur.whole ? cur.whole[cur.i] : cur.full;
      if (line != null) { said.push({ npc: cur.npc, text: line }); if (said.length > 60) said.shift(); }
      let last = cur.i; while (cur.whole && last + 1 < cur.lines.length && cur.whole[last + 1] == null) last++; // (the line's last page)
      if (line != null && cur.npc.log && api.log) api.log.line(cur.npc, line, last === cur.lines.length - 1 && cur.choices.length > 0);
    }
    // the line being said, as it stands (whole, once it has been stepped away from)
    function present() {
      box.classList.remove('back'); head(cur.npc);
      cur.typed = cur.full.length; textEl.textContent = cur.full; hint.innerHTML = hintFor(); showChoices();
    }
    function recall() {
      const e = said[said.length - 1 - view];
      box.classList.add('back'); head(e.npc);
      textEl.textContent = e.text; choicesEl.innerHTML = '';
      hint.innerHTML = OEI18n.t(touchy() ? 'hud.talk.before_touch' : 'hud.talk.before_key');
    }
    function back() {
      if (!cur || view + 1 >= said.length) return false;
      view++; recall(); return true;
    }
    function showChoices() {
      if (!cur || view || cur.i < cur.lines.length - 1 || !cur.choices.length) return;
      hint.textContent = '';
      choicesEl.innerHTML = cur.choices.map((c, k) => `<button data-k="${k}"><kbd>${k + 1}</kbd>${c.text}</button>`).join('');
      if (!cur.choicesAt) cur.choicesAt = performance.now(); // (when the answers came up: the click below)
    }
    function choose(k) {
      if (!cur || view || !cur.choices[k] || cur.typed < cur.full.length) return;
      const c = cur.choices[k], done = cur.done;
      if (cur.npc.log && api.log) api.log.answer(cur.npc, c);
      close(c, true);
      if (done) done(c);
    }
    function close(choice, hand) {
      const d = cur && !choice ? cur.done : null;
      cur = null; view = 0; if (hand) shutAt = performance.now(); // (quiet after a talk a hand ended: its next press is still the talk's)
      box.hidden = true; box.classList.remove('back', 'free', 'cut');
      { const st = $('#game-stage'); if (st) st.classList.remove('talk-on'); } // (the HUD back as the talk closes, whatever the camera's loop does next: game.js sets it while a talk's shot is up)
      choicesEl.innerHTML = '';
      if (d) d(null);
    }
    let cutT = 0;
    function cut() {
      if (!cur) return false;
      const n = Math.max(1, Math.floor(cur.typed)), c = cur;
      c.full = n < c.full.length ? `${c.full.slice(0, n).replace(/[\s,.;:]+$/, '')}—` : c.full; // (said to its end: only gone)
      c.typed = c.full.length; c.done = null; c.cut = true; textEl.textContent = c.full; hint.innerHTML = ''; // (it goes, and is not read on)
      box.classList.add('cut'); clearTimeout(cutT); cutT = setTimeout(() => { if (cur === c) close(); }, 900);
      return { i: c.i }; // (which line it was cut in: what was still to be said can be said later, story.js stop)
    }
    // A line heard, not answered (a call said hands-free, opts.free; or npc.auto, a phone call or a message that holds the
    // player): once it is whole it goes on by itself after the time it takes to read, so that the box never waits on a key
    // nobody knew to press; a press still goes on at once. The office's first call sat on its first line for twenty-five
    // minutes on a player's page (November 2026)
    function tick(dt) {
      if (cur && !view && !cur.cut && (cur.free || cur.npc.auto) && cur.typed >= cur.full.length && !(cur.choices.length && cur.i >= cur.lines.length - 1)) { cur.t += dt; if (cur.t >= readS(cur.full)) next(false); return; } // (read: on to the next)
      if (!cur || view || cur.typed >= cur.full.length) return;
      const before = Math.floor(cur.typed);
      cur.typed = Math.min(cur.full.length, cur.typed + dt * OEI18n.typeCps); // (letters a second in English, characters in Chinese and Japanese: web/i18n.js)
      const n = Math.floor(cur.typed);
      if (n > before) {
        textEl.textContent = cur.full.slice(0, n);
        if (Math.floor(n / 3) > Math.floor(before / 3) && /[\w\u3040-\u30ff\u3400-\u9fff]/.test(cur.full[n - 1] || '')) (cur.npc.voice && audio.voice ? audio.voice(cur.npc.voice) : audio.beep(cur.npc.pitch || 220)); // (a story's people speak in a voice of their own: audio.js voice)
        if (n >= cur.full.length) { hint.innerHTML = hintFor(); showChoices(); }
      }
    }
    // (an answer takes no tap in its first 0.35 s on the screen: a finger tapping the words to hurry them on is over the
    // answers as they come up under it, and the tap was taken as one of them. Played by touch, issue 120, it opened the
    // roll from the summation's question; it could as well have been a wrong answer, which is written in the file)
    choicesEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); if (cur && performance.now() - (cur.choicesAt || 0) < 350) return; choose(+b.dataset.k); } });
    // (the dialogue's own buttons, a story's: a step back, and the log)
    box.addEventListener('click', e => { const t = e.target.closest('[data-gd]'); if (t) { e.stopPropagation(); if (t.dataset.gd === 'back') back(); else if (api.log) api.log.show(true); return; } next(false, true); });
    // (line: the line being said, how far it is typed, and who says it: face.js moves their face while it is typed)
    // (quiet: just closed. The press that passed the last line, or the one after it from a hand still passing lines, is not
    // also the next thing: E passes a line and gets you into a helicopter beside you, F passes one and is the shutter)
    // drop(): the box closed and what was waiting on it forgotten, not called (the mode it belonged to put away: game.js putAway)
    // (how long lines said hands-free take, typed and then read at the box's pace, tick: for a caller that waits on a call to
    // have passed, story.js's title drop. A line cut into pages is read page by page, each held its own time, so it is longer)
    const lasts = lines => lines.reduce((a, l) => { const t = String(l || ''); return a + t.length / OEI18n.typeCps + readS(t) * Math.max(1, Math.ceil(t.length / 80)); }, 0);
    return { show, next, back, choose, tick, cut, lasts, quit: () => { if (cur) close(); }, drop: () => { if (cur) { cur.done = null; close(); } }, get open() { return !!cur; }, get free() { return !!(cur && cur.free); }, get holds() { return !!cur && !cur.free; }, get quiet() { return !cur && performance.now() - shutAt < 450; }, get stepped() { return view; }, get line() { return cur && !view && cur.full ? { text: cur.full, at: cur.typed, npc: cur.npc } : null; }, get hasChoices() { return !!(cur && !view && cur.choices.length && cur.i >= cur.lines.length - 1 && cur.typed >= cur.full.length); } };
  }

  // ------------------------------------------------------------ toasts
  // In the story one line is said over the picture at a time (issue 114: what a frame leaves you with and where the car
  // will pull in came up together, one over the other across the player on a phone). A line waits for the one before it
  // to go, stays for as long as it takes to read, and is not said twice while it is up or waiting. The walk and the
  // map keep their stack of three: theirs are short notes on what a key did.
  const said = []; let saying = null;
  const waits = () => { $('#g-toasts').dataset.next = said.map(q => q.text).join(' | '); }; // (what is still to be said: a check reads it, tools/mem_check.js)
  const oneAtATime = () => { const s = $('#game-stage'); return !!s && s.classList.contains('story') && !s.classList.contains('walk'); };
  // (a talk is up: a notice waits until it closes, never over the face of whoever speaks: the walk's notice of the lift
  // up to SHIBUYA SKY lay over Taro's face as he spoke, tools/talk_face.js)
  const talkUp = () => { const st = $('#game-stage'); return !!st && st.classList.contains('talk-on'); };
  // (and while the camera is up on a short screen, a phone held sideways: the frame has the screen's height and its words
  // the edges, so a notice waits until the camera is lowered, unless it says how to do what is asked now (kind 'now': the
  // story's how-to lines). Held: the audio guard's, the story's lines said in passing, a stir, the after lines. Issue 270)
  const shortScreen = typeof matchMedia === 'function' ? matchMedia('(max-height: 520px) and (orientation: landscape) and (pointer: coarse)') : null;
  const shootHold = kind => kind !== 'now' && !!shortScreen && shortScreen.matches && !!document.querySelector('#g-story-finder.on');
  const held = new Set();
  function toast(text, kind = '') {
    const waits = () => talkUp() || shootHold(kind) || !!document.querySelector('#g-menu:not([hidden]), #g-story-end.on'); // (and while the walk's menu is up: the game is paused under it, and a notice lay over its heading)
    if (waits()) {
      if (!held.has(text)) { held.add(text); const t = setInterval(() => { if (waits()) return; clearInterval(t); held.delete(text); toast(text, kind); }, 400); }
      return;
    }
    if (!oneAtATime()) return put(text, kind);
    if (saying === text || said.some(q => q.text === text)) return;
    said.push({ text, kind });
    if (saying === null) sayNext(); else waits();
  }
  // (a frame's words still up, before they fold to their line: the notice waits behind them, story.js goal; one block of
  // words over the play at a time)
  // words; for 4 s at most, then the words fold to their line and the notice is said: what it says may be what to do
  const wordsUp = () => document.querySelector('#g-story-goal.on:not(.folded):has(em:not(:empty))');
  let heldAt = 0;
  function sayNext() {
    const up = said.length && wordsUp();
    if (up) {
      if (!heldAt) heldAt = performance.now();
      if (performance.now() - heldAt < 4000) { saying = ''; waits(); setTimeout(sayNext, 500); return; }
      up.classList.add('folded');
    }
    heldAt = 0;
    const q = said.shift(); waits();
    if (!q) { saying = null; return; }
    saying = q.text;
    const words = q.text.replace(/<[^>]*>/g, '').length;
    put(q.text, q.kind, Math.max(2800, Math.min(7000, 1200 + 55 * words)), sayNext);
  }
  // (where the corner's words end, the goal's or the walk's: what is said sits under them, story.css, issues 154 and 269.
  // Kept while a notice shows: the goal grows after a notice is laid (a second line, a phone's wrap, its instruction
  // coming in), and a notice placed once at the goal's foot as it was then ran under the goal's words)
  // The slip too, while it is up (story.js, "entered in the file"): it stands at the top over the goal's side, and a notice
  // laid at the goal's foot ran its first line against the slip's (the coordinator's review of issue 318, December 2026).
  // What stands there is observed as it comes, the slip made after the first notice
  const TOP = ['#g-story-goal', '#g-walk-where', '#g-story-slip'];
  // And the sheets that hide the corner while they are up (story.css: visibility, by the sheet's own class): one closing
  // brings the goal back with nothing of the goal's own changed, and a notice said under the log stood over the goal
  // once the log was closed (main's run 51871138051, story)
  const SHEETS = ['#g-story-log', '#g-story-album', '#g-story-fail', '#g-story-spend', '#g-story-mov', '#g-story-end', '#g-menu', '#g-book', '#g-fit', '#g-credits', '#g-title'];
  let underObs = null; const underSeen = new Set();
  function under() {
    const box = $('#g-toasts'), st = $('#game-stage');
    if (!box || !st) return;
    // (the corner as drawn, whatever its class: at a Stop the goal comes back as .again, not .on, and a notice placed at
    // the default height ran over it on a phone at frame 6's print, budget2)
    const drawn = e => { if (!e) return false; const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && (+cs.opacity > 0.05 || e.matches('.on')) && r.height > 0; }; // (and one fading in, .on with its opacity still rising: a notice put as the goal came back at a Stop (on again) measured it at nothing, and stood at the default over it, budget2's board. A goal faded out keeps .again without .on: not drawn)
    const top = st.getBoundingClientRect().top; let h = 0;
    for (const c of TOP.map(q => st.querySelector(q)).filter(drawn)) { h = Math.max(h, c.getBoundingClientRect().bottom - top); for (const k of c.children) { const r = k.getBoundingClientRect(); if (r.height > 0) h = Math.max(h, r.bottom - top); } }
    if (h > 0) box.style.setProperty('--under', `${Math.round(h)}px`); else box.style.removeProperty('--under');
    if (h > 0) st.style.setProperty('--goal-foot', `${Math.round(h)}px`); else st.style.removeProperty('--goal-foot'); // (the same foot, for what stands under the corner's words: the lesson on a short screen, story.css)
    if (typeof ResizeObserver === 'undefined') return;
    if (!underObs) underObs = new ResizeObserver(() => under());
    for (const q of SHEETS) { const e = st.querySelector(q); if (e && !underSeen.has(e)) { underSeen.add(e); new MutationObserver(() => under()).observe(e, { attributes: true, attributeFilter: ['class', 'hidden'] }); } }
    for (const q of TOP) { const e = st.querySelector(q); if (e && !underSeen.has(e)) { underSeen.add(e); underObs.observe(e); new MutationObserver(() => under()).observe(e, { attributes: true, attributeFilter: ['class'] }); for (const ev of ['transitionend', 'animationend']) e.addEventListener(ev, () => under()); } } // (and as a fade ends: neither its size nor its class changes then)
  }
  { const t = setInterval(() => { under(); if (TOP.some(q => { const e = document.querySelector(q); return e && underSeen.has(e); })) clearInterval(t); }, 1000); } // (the foot measured before any notice too, once the corner's words exist: the lesson stands under it; then the observers keep it)
  // One lane for a notice on a phone, found on the screen as it stands (walk2 at 360x740, December 2026): a lane kept by
  // rules alone, under the corner's foot or over the prompt by a fixed room, met the corner at the wheel, where the
  // corner, the radio's card, the prompt and the thumbs leave a notice little room, and a notice put over the prompt
  // stood across the corner's last line ("Officer at the koban" on "35 m"). So the notice is placed in the first gap,
  // from the top, between what stands above it (the corner's lines, the goal, the slip, the radio's card, what was
  // told) and what stands below it (the prompt, the keys' line), 14 px clear of both; where no gap holds it, it stands
  // over the prompt and what it lies on gives way while it stands (data-yield, as a world label does): the corner's lines,
  // the radio's card (at 360x740 at the wheel the radio's card and Get out leave 102 px for a notice of 93).
  // Placed as it is put and again whenever what stands there changes (an observer, before the frame is drawn): never a
  // frame across the corner's words. The story's own lanes (the finder, a talk's box, the camera's column) keep theirs.
  // Held by tools/lane_unit.js
  const LANE_GAP = 14;
  let laneObs = null;
  function lane() {
    const box = $('#g-toasts'), st = $('#game-stage');
    if (!box || !st) return;
    for (const e of st.querySelectorAll('[data-lane-yield]')) { e.removeAttribute('data-lane-yield'); e.removeAttribute('data-yield'); }
    const live = [...box.children].filter(t => !t.classList.contains('out'));
    const own = typeof matchMedia !== 'function' || !matchMedia('(pointer: coarse), (max-width: 640px)').matches || !!st.querySelector('#g-story-finder.on, .g-dialog:not([hidden]):not(.free):not(.cut), #g-story-cam.on:not(.up), #g-story-shutter.on');
    if (!live.length || own) { if (st.classList.contains('toast-lane')) st.classList.remove('toast-lane'); if (laneObs && !live.length) { laneObs.disconnect(); laneObs = null; } return; }
    if (!laneObs && typeof MutationObserver !== 'undefined') { laneObs = new MutationObserver(() => lane()); laneObs.observe(st, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] }); }
    const S = st.getBoundingClientRect(), B = box.getBoundingClientRect();
    const need = live[live.length - 1].getBoundingClientRect().bottom - live[0].getBoundingClientRect().top;
    // (what the screen shows now, every element of it across the notice's width, edges.js screen(): above and below it)
    const things = (window.OEEdges && OEEdges.screen ? OEEdges.screen(st, box) : []).map(o => ({ top: o.r.top - S.top, bottom: o.r.bottom - S.top, el: o.el, btn: o.btn, r: o.r }))
      .filter(o => o.r.left < B.right && o.r.right > B.left).sort((a, b) => a.top - b.top);
    const H = S.height, fits = (y) => things.filter(o => o.top < y + need + LANE_GAP && o.bottom > y - LANE_GAP);
    // (the first gap from the top, under the first thing there, that holds the notice with its room both sides)
    let at = null, cursor = 0;
    for (const o of things.concat([{ top: H, bottom: H }])) {
      if (cursor > 0 && o.top - cursor >= need + 2 * LANE_GAP) { at = cursor + LANE_GAP; break; }
      cursor = Math.max(cursor, o.bottom);
    }
    if (at == null) {
      // (no gap holds it: where it lies on no button and on fewest things, the words it lies on giving way while it stands)
      let best = null;
      for (const y of [...new Set(things.map(o => o.bottom + LANE_GAP).concat(things.map(o => o.top - LANE_GAP - need)))].filter(y => y >= LANE_GAP && y + need <= H - LANE_GAP)) {
        const on = fits(y), score = on.filter(o => o.btn).length * 100 + on.length;
        if (!best || score < best.score) best = { y, on, score };
      }
      at = best ? best.y : Math.max(LANE_GAP, H * 0.5 - need / 2);
      for (const o of (best ? best.on : [])) if (!o.btn) { o.el.setAttribute('data-yield', ''); o.el.setAttribute('data-lane-yield', ''); }
    }
    box.style.setProperty('--lane-top', `${Math.round(at)}px`);
    if (!st.classList.contains('toast-lane')) st.classList.add('toast-lane'); // (only when it changes: a class written again is a mutation, and the observer would call this again)
  }
  function put(text, kind, stay = kind === 'stamp' ? 4200 : 2800, gone = null) {
    const el = document.createElement('div');
    el.className = `g-toast ${kind}`;
    el.innerHTML = api.keys ? api.keys(text) : text; // (a phone names its buttons, not keys: game.js)
    const box = $('#g-toasts');
    under();
    box.appendChild(el);
    while (box.children.length > (gone ? 1 : 3)) box.firstChild.remove(); // keep the stack short
    lane();
    // (and the story's chip out from under it now: it was moved by the story's own step alone, and a notice comes on a clock of
    // its own, so between two steps, or with the story held, it lay across "IN THE FRAME" on a phone: main's budget2, run 51551475353)
    chip();
    // (a story's line stays by the story's own clock, as it is given by it: story.js afterQ. By the wall's, a line on a page
    // slower than real time was gone while the story had seconds to run to the next one, and where a single slow frame outlasted
    // it, two such gaps were one: 5.1 to 5.7 s with nothing on the street, on the runners. L103. Never past eight times the wall's)
    const c0 = gone && api.clock ? api.clock() : null, w0 = performance.now();
    const out = () => { el.classList.add('out'); lane(); setTimeout(() => { el.remove(); lane(); chip(); if (gone) gone(); }, 600); };
    if (c0 == null) { setTimeout(out, stay); return; }
    const t = setInterval(() => { const c = api.clock(); if (c != null && c >= c0 && (c - c0) * 1000 < stay && performance.now() - w0 < stay * 8) return; clearInterval(t); out(); }, 100);
  }

  // ------------------------------------------------------------ a passport stamp comes down, then flies to the Passport button
  function stamp(text, sub) {
    const el = document.createElement('div');
    el.className = 'g-stampfx';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="stamp">${text}</span><span class="sub">${sub}</span>`;
    $('#game-stage').appendChild(el);
    const pb = $('#g-pass-btn').getBoundingClientRect(), to = pb.width ? pb : $('#g-more-btn').getBoundingClientRect(), me = // (to "more" while the passport is folded behind it)
       el.querySelector('.stamp').getBoundingClientRect();
    el.style.setProperty('--fx', `${to.left + to.width / 2 - (me.left + me.width / 2)}px`);
    el.style.setProperty('--fy', `${to.top + to.height / 2 - (me.top + me.height / 2)}px`);
    setTimeout(() => el.classList.add('fly'), 2300);
    setTimeout(() => el.remove(), 3200);
  }

  // The story's chip yields to the words that stand in its band when it is said: a notice (in the finder's band, under the lines),
  // the card dropped at a frame's end, a print developing, and the goal on a short screen. It stands under them where there is
  // room over the floor (the shutter, the camera, the roll's tally), over them where there is not, and steps aside where
  // neither fits. Judged from its own place, kept while nothing moves it: judged from where it was moved to, it went back and
  // forth a frame at a time. (fresh: the screen has another size, so its own place is measured again)
  let chipAt = null;
  function chip(fresh) {
    const el = $('#g-story-chip'), stage = $('#game-stage'); if (!el || !stage || !el.textContent) return;
    if (fresh) { el.style.top = el.style.bottom = el.style.visibility = ''; }
    if (!el.style.top && !el.style.visibility) chipAt = el.getBoundingClientRect();
    const rect = e => (e ? e.getBoundingClientRect() : null), up = id => { const e = $(id); return e && e.classList.contains('on') ? e : null; };
    const g = stage.getBoundingClientRect(), box = $('#g-toasts'), cd = up('#g-story-card'), pr = up('#g-story-print'), cq = chipAt;
    const by = [box && box.childElementCount ? rect(box) : null, rect(cd && cd.firstElementChild), rect(pr && pr.firstElementChild), rect(up('#g-story-goal'))].filter(q => q && q.height > 4 && cq.height > 4 && cq.bottom > q.top - 8 && cq.top < q.bottom + 8);
    let at = '', away = '';
    if (by.length) {
      const lo = Math.max(...by.map(q => q.bottom)), hi = Math.min(...by.map(q => q.top)), floor = Math.min(g.bottom - 24, ...['#g-story-shutter', '#g-story-cam', '#g-story-frames'].map(id => rect($(id))).filter(q => q && q.height > 4 && q.top > lo).map(q => q.top));
      if (lo + 8 + cq.height <= floor) at = `${Math.ceil(lo - g.top + 8)}px`; else if (hi - 8 - cq.height >= g.top + 60) at = `${Math.floor(hi - g.top - 8 - cq.height)}px`; // (rounded away from the words: to the nearest pixel it stood 7.7 px off)
      else away = 'hidden';
    }
    if (el.style.top !== at) { el.style.top = at; el.style.bottom = at ? 'auto' : ''; }
    if (el.style.visibility !== away) el.style.visibility = away;
  }

  const api = { baseMap, minimap, rideMap, rideLine, dialogue, toast, drawIcon, stamp, keys: null, clock: null, log: null, chip, relayout: resized => { under(); lane(); if (resized) chip(true); } }; // (log: a story's log, log.js)
  return api;
})();
