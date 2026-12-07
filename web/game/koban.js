// The koban's eye, on the walk (docs/STORY.md "The walk", *The koban*). The police box at the corner of the square
// (cities/shibuya/city.json game.walk.koban: the middle of the hero level's scramble_x_koban, Shibuya Ekimae Koban) has an officer on its step who watches the crossing, as the real one does
// at every change of the lights. Nobody is chased and nothing is lost: step out against the light, or across the
// traffic where there is no crossing, and you are noticed. A whistle from the box, a word from the officer in the
// corner of the screen, and a mark under the hour that says you are being watched; keep at it and the word gets firmer;
// wait at the kerb a while and the mark fades. On a bicycle (bike.js) an umbrella held as you ride, which Tokyo's rules forbid,
// and a footway taken at a road's pace are noticed the same way. Your car through a red within sight of the box is noticed the same way,
// and so is a car taken from the traffic (game.js takeNow, taken.js): noticed at once, and forgotten as anything is, a
// little sooner on foot again, and not while that car is driven hard (over CALM) within its sight.
//
// Nothing here draws the world: game.js gives where you are and how (mode, x, y, z), the box's place, the junctions
// and the ground, and asks tick() each frame and note() when your car goes through a red (game.js redLight).
//
//   create({ spot: { at: [x, y], z, watch (m) }, junctions, carriageway(x, y) -> true | false | null, facing() -> the
//            view's heading, whistle(level, pan, long), say(html), corner: the walk's corner element })
'use strict';
window.OEKoban = (function () {
  const RISE = 0.25;       // a second against the light, on the meter (0..1): a step off the kerb is not a whistle
  const FALL = 0.045;      // and a second back on the pavement, after QUIET s: about twenty to forget you
  const QUIET = 4;
  const NOTICED = 0.35, WATCHED = 0.85; // the whistle, and the firmer word
  const AGAIN = 7;         // s held at the top before the officer says it a third time
  const NODE = 20;         // m round a signalled junction's node where the road is a crossing's, not a stretch to cross
  const READ = 0.2;        // s between looks (five a second is enough)
  const CALM = 12.5;       // m/s (45 km/h): a car taken and driven faster than this in sight of the box is not forgotten

  function create({ spot, junctions, carriageway, facing, whistle, say, corner }) {
    if (!spot || !spot.at) return null;
    const [kx, ky] = spot.at, watch = spot.watch || 90;
    let lvl = 0, stage = 0, quiet = 99, read = 0, why = '', top = 0, told = 0, cars = 0, took = false;
    const st = { lvl: 0, stage: 0, why: '', told: 0 }; // (read by a harness: tools/koban_play.js)

    // the mark under the hour: an eye, its word, and a line that empties as you are forgotten
    const mark = document.createElement('p');
    mark.className = 'k'; mark.hidden = true; mark.setAttribute('aria-live', 'polite');
    mark.innerHTML = '<i class="eye" aria-hidden="true"></i><span></span><b><s></s></b>';
    if (corner) corner.append(mark);
    const word = mark.querySelector('span'), bar = mark.querySelector('s');
    let shownStage = -1;
    function draw() {
      const on = stage > 0;
      if (mark.hidden === on) mark.hidden = !on;
      if (!on) { shownStage = 0; return; }
      if (shownStage !== stage) {
        shownStage = stage;
        word.textContent = OEI18n.t(stage > 1 ? 'koban.watched' : 'koban.noticed');
        mark.classList.toggle('hard', stage > 1);
        mark.classList.remove('new'); void mark.offsetWidth; mark.classList.add('new');
      }
      bar.style.transform = `scaleX(${Math.max(0.04, Math.min(1, lvl)).toFixed(3)})`;
    }

    // what you are doing wrong where you stand, if anything: '' (nothing), 'box' (in a scramble's box while its walk is
    // not on and the traffic has its green) or 'road' (on the carriageway clear of any signalled junction)
    function offence(x, y) {
      const road = carriageway(x, y);
      if (road !== true) return '';
      for (const j of junctions.J) {
        if (!j.sig) continue;
        const d = Math.hypot(j.x - x, j.y - y);
        if (j.scramble && d < j.reach) {
          const S = j.co || j;
          return S.ph !== 3 && S.st === 'g' && S.t > 1.5 ? 'box' : ''; // (the walk's own phase, its change, and the first of the traffic's green: a walker still crossing is let be)
        }
        if (d < NODE) return '';
      }
      return 'road';
    }

    function speak(key) {
      const pan = (() => { const b = Math.atan2(kx - st.x, ky - st.y), a = b - facing(); return Math.max(-1, Math.min(1, Math.sin(a))); })();
      const d = Math.hypot(kx - st.x, ky - st.y), level = Math.min(1, 28 / Math.max(8, d));
      whistle(level, pan, stage > 1);
      const n = (told++ % 3) + 1;
      say(`<b>${OEI18n.t('koban.who')}</b><span>${OEI18n.t(`dyn.koban.say.${key}.${n}`)}</span>`);
      st.told = told;
    }

    function tick(dt, p) {
      st.x = p.x; st.y = p.y;
      const near = Math.hypot(kx - p.x, ky - p.y) < watch && Math.abs((spot.z ?? p.z) - p.z) < 8;
      // (on a bicycle: an umbrella held riding, a footway at a road's pace, or the scramble's box against the light, as on
      // foot; a bicycle on the carriageway is where it should be: bike.js offence)
      if ((read -= dt) <= 0) { read = READ; why = !near ? '' : p.mode === 'foot' ? offence(p.x, p.y) : p.mode === 'bike' ? p.bike || (offence(p.x, p.y) === 'box' ? 'box' : '') : ''; }
      // (a car taken: held in mind while it is driven hard in sight; out of it on foot, let go of twice as fast)
      const hard = took && p.mode === 'car' && p.taken && near && (p.speed || 0) > CALM, left = took && p.mode === 'foot';
      if (why) { lvl = Math.min(1, lvl + RISE * dt); quiet = 0; } else if (hard) quiet = 0; else if ((quiet += dt) > (left ? 0 : QUIET)) lvl = Math.max(0, lvl - FALL * (left ? 2 : 1) * dt);
      st.took = took; st.hard = hard;
      if (stage === 0 && lvl >= NOTICED) { stage = 1; speak(why || 'red'); }
      else if (stage === 1 && lvl >= WATCHED) { stage = 2; top = 0; speak('firm'); }
      else if (stage === 2 && lvl >= 0.99 && why && (top += dt) > AGAIN) { top = 0; lvl = WATCHED; speak('last'); }
      if (stage > 0 && lvl <= 0.02) { stage = 0; lvl = 0; took = false; }
      st.lvl = lvl; st.stage = stage; st.why = why;
      draw();
    }

    // your car through a red within sight of the box (game.js redLight), or a car of the traffic taken there (game.js
    // takeNow): noticed at once
    function note(kind, p) {
      // (strew: a habit of knocking the street's things over within its sight, loose.js)
      if ((kind !== 'red' && kind !== 'take' && kind !== 'strew' && kind !== 'reckless') || Math.hypot(kx - p.x, ky - p.y) > watch * (kind === 'take' ? 1.2 : 1.5)) return false; // (reckless: a chase driven hard within its sight, pursuit.js)
      st.x = p.x; st.y = p.y; cars++;
      lvl = Math.max(lvl, stage ? WATCHED : NOTICED) + 1e-3; quiet = 0;
      stage = stage ? 2 : 1;
      if (kind === 'take') { took = true; st.took = true; }
      speak(stage > 1 && kind !== 'strew' && kind !== 'reckless' ? 'firm' : kind); // (things knocked over: its own words, not a walker's at the kerb)
      st.lvl = lvl; st.stage = stage; st.cars = cars;
      draw();
      return true;
    }
    // a new walk, or the page leaving it: forgotten
    function clear() { lvl = 0; stage = 0; quiet = 99; why = ''; top = 0; took = false; st.lvl = 0; st.stage = 0; st.took = false; draw(); }

    return { tick, note, clear, state: st, offence, get at() { return spot.at; } };
  }
  return { create };
})();
