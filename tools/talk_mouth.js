// A talk's face as a player sees it, measured (web/game/face.js; docs/VOICES.md "The talks as a whole"): with a talk open
// and its line being typed, the world is stepped a twentieth of a second at a time and the speaker's face read from the
// game (game.js faceChoose: the face chosen as speaking, its face.state). Fails, as a list of reasons, if:
//   - no face is chosen as speaking while a line of the talk is typed (a speaker without the face's shapes: the builder's
//     list of faces missed them, pipeline/fetch_rocketbox.py face_cast)
//   - the mouth does not open while the line is typed, or is not shut half a second after it is all on the screen
//     (the mouth moves only while words come)
//   - the lids do not close once in eight seconds of the talk (people blink every two to six)
//   - with time held (frames of no time, a paused game) the head's or the eyes' bones move at all: a pose laid over the
//     clip that builds on the frame before (AGENTS.md, "A pose laid over an animation")
// Used by tools/walk_play.js at Taro's talk on the roof: probe(page) -> { err: [..], note }.
'use strict';

async function probe(p) {
  return p.evaluate(async () => {
    const g = window.__game, err = [];
    const speaking = () => { for (const [rig, o] of g.faces ? g.faces() : []) if (o.talk && o.line && rig.face) return rig; return null; };
    const typing = () => !!(g.dlg.line && g.dlg.line.at < g.dlg.line.text.length);
    // (a step of the world and one of the page's own frames: the dialogue types its line on the page's frames, hud.js)
    const tick = async n => { for (let i = 0; i < n; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); } };
    if (!g.dlg.open) return { err: ['no talk open'] };
    // (a line already all on the screen: on to the next, to see one typed)
    if (!typing() && !g.dlg.hasChoices) { g.dlg.next(false); await tick(1); }
    let rig = speaking(), openMax = 0, typedSteps = 0, blinked = 0, t = 0;
    // the line being typed: the mouth's widest
    for (let i = 0; i < 240 && typing(); i++, t += 0.05) {
      await tick(1);
      const r = speaking(); if (r) rig = r;
      if (r && typing()) { typedSteps++; openMax = Math.max(openMax, r.face.state.open); blinked = Math.max(blinked, r.face.state.blink); }
    }
    if (!rig) return { err: ['no face is chosen as speaking while the line is typed (a speaker without the face\'s shapes?)'] };
    if (typedSteps < 6) err.push(`no line of the talk seen typed (${typedSteps} steps)`);
    else if (openMax < 0.05) err.push(`the mouth does not open while the line is typed (widest ${openMax.toFixed(3)} over ${typedSteps} steps)`);
    // the line on the screen whole: shut within half a second, and staying shut
    if (typing()) err.push('the line is still being typed after 240 frames');
    await tick(10);
    let afterMax = 0;
    for (let i = 0; i < 30 && g.dlg.open && !typing(); i++) { await tick(1); afterMax = Math.max(afterMax, rig.face.state.open); blinked = Math.max(blinked, rig.face.state.blink); t += 0.05; }
    if (afterMax > 0.02) err.push(`the mouth still moves with the line all on the screen (open ${afterMax.toFixed(3)})`);
    // the lids: once in eight seconds
    for (; t < 8 && g.dlg.open && blinked < 0.5; t += 0.05) { await tick(1); blinked = Math.max(blinked, rig.face.state.blink); }
    if (blinked < 0.5) err.push(`no blink in ${t.toFixed(1)} s of the talk (the lids at most ${blinked.toFixed(2)})`);
    // time held: nothing of the head moves
    const bones = []; rig.root.traverse(b => { if (b.isBone && /(Head|LEye|REye)$/.test(b.name)) bones.push(b); });
    const pose = () => bones.map(b => b.quaternion.toArray().map(v => v.toFixed(6)).join(',')).join(';');
    g.frame(0); const p0 = pose();
    for (let i = 0; i < 40; i++) g.frame(0);
    if (pose() !== p0) err.push('with time held the head or the eyes move (a turn laid over the clip that builds on the frame before)');
    return { err, note: `the mouth to ${openMax.toFixed(2)} while typed, ${afterMax.toFixed(3)} after; a blink at ${blinked.toFixed(2)}; held still` };
  });
}

module.exports = { probe };
