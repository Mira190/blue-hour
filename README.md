# Stills: the title drop and the walk's Continue (28 November 2026)

Software WebGL (Mesa llvmpipe), desktop 1440x900 at the high tier, phone 390x844 at the low tier. Not a real GPU.

## title-drop (main efe6927f, 61e04c87)

- `desk-title-drop.png`, `phone-title-drop.png`: the story's name falling once, low over the live crossing, after
  frame 1's print and the office's "You dropped off the line" (played through by `tools/opening_play.js`; the card
  held on the screen while the still was taken).
- `desk-film-card.png`: the opening film's card, now the place and the hour (渋谷 · Shibuya · 10 October · 17:14),
  shown over the film's opening fade. The phone's low tier does not play the film.
- `desk-first-stop-turn.png`, `phone-first-stop-turn.png`: the first Stop's turn round you, with nothing written over it.

No recording: on a software renderer the page draws a frame every few seconds, so a video would be a slide show.

## walk-continue (main 561636bc)

- `*-1-title-fresh.png`: the title with no walk kept (Walk Shibuya).
- `*-2-title-kept.png`: the title with a walk kept: Continue the walk, where you were on its line (one press goes in),
  and Start the walk again under it.
- `*-3-step-new.png`: Start the walk again's step, the hour and the sky.
- `*-4-sure.png`: its Set out over a kept walk asks once.

## fixes (main 3731e1c3, 5adeb307)

- `desk-title-drop-clear.png`, `phone-title-drop-clear.png`: the drop stands at the lowest height in the lower half where
  its words cover no head in view (story.js dropClear); on the phone it keeps clear of the dog's head. The words may
  cross a body, never a face.
- `phone-title-kept-shaded.png`, `phone-title-fresh-shaded.png`: the title's words with a soft shade behind them on a
  phone, readable over the billboard (desktop unchanged: `desk-title-kept.png`).
- `phone-step-spacing.png`: the walk step's eyebrow on its own line over THE HOUR, and its line no longer tells a phone
  to press Esc (desktop: `desk-step.png`, unchanged).

## once-asked (main, merge of once-asked)

A start-over is chosen once: what it replaces is said on the row that is pressed, and nothing asks again.

- `*-1-title-fresh.png`: no walk kept, Walk Shibuya.
- `*-2-title-kept.png`: Continue the walk (one press, straight in), and under it New walk, "Replaces your walk so far ·
  photographs kept".
- `*-3-new-walk.png`: New walk's page, "A new walk": the hour, the sky, Set out (begins it at once) and Back. No question.
- `*-6-menu-new-walk.png`: the walk's menu, Resume, and New walk as one row with the same line.
