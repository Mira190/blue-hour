# UX: the rules the interface is held to

Blue Hour's interface is judged as a player meets it: the presses it takes, what it asks, what it makes them read, and
what it covers. This file holds the rules (short and testable, each with its source), the case that made them necessary,
and the audit of every screen against them. `tools/ux_probe.js` measures a screen against the rules, and
`tools/ux_flow.js` plays the title's ways in, counting presses. The story's and the walk's harnesses call the probe at
every still when `UX=file` is set. The look stays the game's own: its tokens and grade (`web/index.html`, `web/lens.js`,
`web/game/story.css`). The games named below are studied for their design, never copied for their look.

## Why a confirmation survived three fixes: the case study

On 27 November the walk got Continue and "Start the walk again", with two presses to restart. On 28 November the owner
found Continue twice in a row (the title's row, then Continue again on the step it opened). The brief for that fix
(walk-continue) removed the second Continue but kept a dialog after "Start the walk again". So the player chose "Start
the walk again", then the hour and the sky, then pressed Set out, and only then was asked "Start the walk again? Your walk
so far will be lost". The session built exactly what the brief asked, its checks passed, and the owner found the double
ask on the live site.

The coordinator named four root causes. All four are confirmed, and the audit adds a fifth:

1. **Fixes were specified per symptom, with no written rules to test them against.** Each brief named a screen and what
   to change on it. No brief could say "this breaks C1", because there was no C1. So a pattern (a yes/no question
   after a choice) lived on through each local fix. Fixed by: this file, and every UX brief citing the rule it serves.
2. **Nobody walked the flows end to end as a player.** Stills were judged one screen at a time, and each screen of the
   double ask looked right alone. Fixed by: `tools/ux_flow.js`, which plays each way in from the first press and judges
   the whole path.
3. **The checks tested function, not friction.** They tested that the question appeared and that Keep kept the walk. They
   never counted the presses, or asked whether the question had been answered already. Fixed by: the flow check's press
   budget, and its failure on a blocking question on a path that destroys nothing (F1, C1, C2).
4. **UI decisions were spread over many sessions with no owner.** Three sessions built the same "start over" question three
   ways, with three wordings and three press counts:
   - the case's pause menu: "Start the case again", then "Yes, from the first card", then "Close the menu to keep the case";
   - the story's screen: "Start the evening again?", then "Keep the case" or "Start again";
   - the walk: "Start the walk again?", then "Keep my walk" or "Start again".

   Fixed by: one owner of the interface (from 28 November), and the lexicon below.
5. **The checks wrote the pattern down as a requirement.** `tools/title_menu.js` fails unless "the evening again asks
   first". A session that removed the question would have turned a check red. A check that pins down what the
   interface asks has to be written from a rule here, or it protects the fault. Fixed by: rule C1 below, and checks that
   cite a rule when they assert a dialog.

## The rules

Each rule has an id that checks and briefs cite. "Probe" means `tools/ux_probe.js` measures it on every screen it is
called on. "Flow" means `tools/ux_flow.js` judges it across a way in. "Eye" means a still, judged by a person.

### Choices and confirmations

| id | rule | source | held by |
|---|---|---|---|
| C1 | An explicit choice is never asked again. A press on "New walk" or "Start the evening again" is the decision; no "are you sure?" follows it. | Apple HIG, Alerts: "avoid displaying alerts for common, undoable actions, even when they're destructive"; NN/g, *Confirmation dialogs can prevent user errors, if not overused* ("cry wolf") | flow: a blocking question asked twice, or on a way in that destroys nothing, fails |
| C2 | A destructive choice is disclosed once, where it is pressed: one line on the button or under it says what goes ("From the first frame · tonight's frames go"). | XAG 115 (review destructive actions); NN/g (state the consequence in specific terms) | eye; flow |
| C3 | A blocking question is kept for what is rare, destructive and cannot be undone, and then names both outcomes as verbs ("Delete the save" / "Keep the save"). It never defaults to the destructive answer. | Apple HIG, Alerts; NN/g ("don't make Yes the default") | probe lists every alertdialog |
| C4 | Where undo is possible, offer undo rather than a question. | Material, *Confirmation & acknowledgement*; NN/g | eye |
| C5 | Never a hold to confirm. | XAG 115 | eye |

### Words: one verb per meaning

| id | rule | source | held by |
|---|---|---|---|
| V1 | One word, one meaning, everywhere. See the lexicon below. | XAG 114 (the same function uses the same label everywhere) | probe: a "Continue" or "Resume" button outside its meaning fails |
| V2 | A button names what it does, never a bare Yes, No, OK or Confirm. | Apple HIG, Alerts (buttons are verbs); NN/g | probe |
| V3 | No label is shown twice in a row: a row that says Continue goes in. It doesn't open a page that says Continue again. | the case study, 28 November | flow |

**The lexicon.** The meanings are fixed. A new screen uses these words or adds a line here first.

| word | means | where |
|---|---|---|
| Continue | back into your save, where you left it | the title's first row while a case or a walk is kept |
| Resume | back to play from a pause; nothing is loaded | the pause menu's first button |
| Begin | the story from its first card, nothing kept | the story's screen, no case kept |
| New walk / Start the evening again | over a save, from the beginning (C2: its one line says what goes) | under Continue |
| Back | one screen up, nothing changed | every screen's corner; Esc, B, a phone's back |
| Title screen | out of play to the title, the save kept | the pause menu |

### Friction: presses and flow

| id | rule | source | held by |
|---|---|---|---|
| F1 | A way in has a press budget, from the page's first press to play. Story, first visit: 5 (the press, The story, Begin, who you play, its button). Case kept: 2 (the press, Continue). Walk, first visit: 5. Pause to play: 1. A change may lower a budget, never raise it. | GAG, *Allow the game to be started without navigating multiple levels of menus*; AAA title menus (Continue first, one press in) | flow |
| F2 | The first press (the title's press) is the browser's audio gesture and the only screen with nothing to choose. | Web Audio's user-gesture rule | eye |
| F3 | The pause opens on Resume, and the same input that opened it closes it (Esc, Start, the menu button). | Apple HIG, Game controls ("the Menu button opens settings or pauses"); XAG 108 (pause any time) | eye |
| F4 | Text advances at the player's pace. No UI time limit unless it is the story's own (a question someone waits on). | XAG 116; GAG, *Allow players to progress through text prompts at their own pace* | eye |
| F5 | What was chosen is remembered: who you play, the word size, sound, the hour and the sky. Nothing chosen once is asked again the next visit. | GAG, *Ensure that all settings are saved/remembered* | flow (a second visit asks nothing) |
| F6 | Exposition runs over play, never in front of it. Once the street is the player's, the moment's action (the camera, a step) is theirs within 12 s (on a phone, the stick from the first second), and whatever is still being said goes on while they act. | the first players, 29 November: seven of twelve sessions left during the office's 40-second call, which kept the camera down; story-driven open worlds and action games talk while you ride or walk | `tools/story_play.js` (the job's camera within 12 s; on a phone, the stick while the call is said) |
| F7 | The player's first photograph is taken within a minute of the last press on the title, by their own release, and nothing that follows a print is waited for with no goal on the screen longer than 16 s. | *The first photograph* (docs/STORY.md): the first picture came 119 s in, and the street stood 44 s with nothing to do after it | `MAX_PHOTO=60 tools/first_photo.js`; `tools/opening_play.js` |

### Input: prompts and controls

| id | rule | source | held by |
|---|---|---|---|
| I1 | Prompts name the input the player is using: keys on a desktop, the pad's buttons once a pad is pressed, taps on a phone. No Esc, Enter or key cap on a phone. | Apple HIG, Game controls ("match the controller the player is actively using"; no A/X/R1 artwork on touch); XAG 107 | probe (input-word on touch); `tools/pad_check.js`; `tools/touch_check.js` |
| I2 | Everything can be done with the keys alone, with a pad alone, and with touch alone, and focus is always visible on something on screen. | XAG 112, XAG 113 | `tools/title_menu.js`, `tools/pad_check.js` |
| I3 | On a phone every control is at least 44 x 44 CSS px, with space round it. | Apple HIG, Buttons/Accessibility (44 x 44 pt); GAG, *Ensure interactive elements are large and well spaced*; XAG 107 (15 mm on phones) | probe (target) |
| I4 | On a phone, what is pressed often sits in the thumb's reach (the lower third, at the sides), clear of the stick on the left and the look area. | Apple HIG, Game controls | eye |

### Words on the screen

| id | rule | source | held by |
|---|---|---|---|
| T1 | No words under 12 CSS px; what is read (dialogue, cards, the goal, toasts) at least 15 CSS px. | XAG 101 (18 px at 1080p on PC, which is 15 CSS px on a 900 px tall page, and scaled to 200%); GAG, subtitles 46 px at 1080p | probe (text-floor) |
| T2 | A button's name is never drawn smaller than the line under it that explains it. | hierarchy: the verb is what is pressed | probe (label-under) |
| T3 | What is read is in sentence case. Spaced capitals are for eyebrows and names of three words or fewer, never for an instruction. | XAG 101 (sentence case; spaced caps slow reading) | eye |
| T4 | Words over the picture have contrast of 4.5:1 against the lightest part behind them, through a backing or a shade. The backing is the player's choice (Words: Backing). | XAG 102, XAG 104 | eye; `tools/story_play.js` words check |
| T5 | Subtitles: at most 2 lines of about 40 characters, the speaker named when the speaker changes. | XAG 104; GAG, subtitles | `tools/story_play.js` |
| T6 | No words run past the screen's side or out of their panel. A button whose words grow with the floor wraps them. | the phone's pause, 29 November: "Start the evening again" kept on one line pushed the close button off the screen | probe (off-screen) |

### The HUD

| id | rule | source | held by |
|---|---|---|---|
| H1 | No HUD over a face. In a talk, nothing over the speaker's face. In play, no prompt, caption or toast over the player's head or body. | Third-person story-driven action games: the frame is kept for faces, with prompts at the screen's edges; the owner's iPhone, 28 November | `tools/talk_face.js` (talks); probe (over-player: on foot, no HUD over 3% of the player's box on the screen, a call said hands-free included) |
| H2 | The HUD shows only what the moment needs: the goal, then what can be done now. Controls hints fade after they are used. | Open-world games with HUD density down to off, or a wind that guides in place of a minimap and markers; XAG 109 (the objective can be reviewed at any time) | eye |
| H3 | The goal can always be read again: a press brings back the current goal and the way. | XAG 109; GAG, reminder of objectives | eye |
| H4 | Phone safe areas: nothing pressable or read lies under the notch, the Dynamic Island or the home bar. | Apple HIG, Layout ("Guides and safe areas") | `tools/ui_fit.js` |

### Loading, errors and empty states

| id | rule | source | held by |
|---|---|---|---|
| E1 | Loading shows progress that moves and a line that says what is coming. A screen never opens on empty boxes waiting for their pictures. | XAG 112; open-world action games (loading hidden behind play, a line while waiting) | eye; probe (future) |
| E2 | An error says what happened and what the player can do, in the game's own words, never a browser's. A lost WebGL context is taken up where it was. | XAG 115 | `tools/lost_check.js`, `tools/ctx_beats.js` |

## The audit, 28 November 2026 (main ca236af)

These flows were played on a desktop (1440 x 900, keys and mouse) and a phone (390 x 844, touch):
- the title's ways in, measured by `tools/ux_flow.js` and `tools/title_menu.js`;
- the story's frames 1 and 2 (`tools/story_play.js`, `UX=` on);
- the walk's way in (`tools/walk_play.js`).

The press counts as found:

| way | desktop presses | phone presses | blocking questions |
|---|---|---|---|
| the story, first visit | 5 | 5 | none |
| the case taken up | 2 | 2 | none |
| the walk, first visit | 5 | 5 | none |
| the walk started again over a kept walk | 4 | 4 | 1, after the choice (C1) |
| the evening started again | 4 | 4 | 1, after the choice (C1) |
| the case started again, pause menu | 2 presses on one button | 2 | the second press (C1) |

On the phone, the probe measured these across 54 stills of frames 1 and 2:
- 310 pieces of words under the floor (T1);
- 137 controls under 44 px (I3);
- 4 buttons whose names are drawn under their own lines (T2);
- 1 bare "Confirm" (V2).

The findings, ranked by when a first-time player meets them. Severity: **high** blocks reading, a press or a decision;
**medium** costs effort or covers something that matters; **low** polish.

| # | finding | flow | rule | still | severity | fix |
|---|---|---|---|---|---|---|
| 1 | Every way in on the title names itself at 11 px in spaced mono capitals, under a 13 px line that explains it. The name of the action is the smallest words on the button. | title, both | T1, T2 | [desk](images/ux/title-menu-desk.jpg), [phone](images/ux/title-menu-phone.jpg) | high | branch `ux-type`: the name at least as large as its line, the 9 to 11 px mono label scale raised to 12 px |
| 2 | About 150 CSS rules set words at 8.5 to 11 px: eyebrows, key caps, the corner's "Back", the speaker's name, the pause menu's buttons and "Frame 1 of 7". | everywhere | T1 | [pause](images/ux/pause-phone.jpg), [talk](images/ux/talk-desk.jpg) | high | `ux-type` (one floor in the type tokens) |
| 3 | Starting over asks again after the choice, three ways with three wordings: the walk ("Start the walk again", then Set out, then "Start the walk again?"), the evening ("Start the evening again?"), and the case in the pause ("Yes, from the first card"). | title, pause | C1, C2, V1 | [phone](images/ux/evening-again-ask-phone.jpg) | high | branch `once-asked`: one line of disclosure on the button, no dialog. `tools/title_menu.js` must stop asserting the ask |
| 4 | Story HUD on the phone, controls under a thumb: the menu button 44 x 36, the roll strip 26 px tall, Raise the camera 39, Hint 34. In the pause: the close button 17 x 22, the Sound box 13 x 13, the frame rate's buttons 40 tall. | story, phone | I3 | [seek](images/ux/seek-phone.jpg), [pause](images/ux/pause-phone.jpg) | high | branch `ux-touch`: 44 px hit areas |
| 5 | The goal's second line, the instruction, is set in spaced mono capitals at 10 px ("THE CIRCLE AT THE BOTTOM LEFT WALKS. FOLLOW HACHI…"). The goal is the words read most. | story, both | T1, T3 | [phone](images/ux/seek-phone.jpg), [desk](images/ux/seek-desk.jpg) | high | `ux-type`: the instruction in sentence case at 12 px and above |
| 6 | On the phone, the controls caption ("LEFT THUMB · WALK, PUSHED FURTHER · RUN") and the Hint and Raise the camera buttons sit in the middle of the screen, over Kagami's body. In the call, the dialogue lies over her chest. | story, phone | H1, I4 | [call](images/ux/call-phone.jpg), [hint](images/ux/hint-over-body-phone.jpg) | medium | move them to the lower edge and the sides, clear of the player's box; follow-up issue |
| 7 | On the desktop, the toast "Your turn. Hold W to walk to her; the mouse turns you." sits over Kagami's legs, at 12 px. | story, desktop | H1, T1 | [desk](images/ux/seek-desk.jpg) | medium | `ux-type` (the size); the place is a follow-up with 6 |
| 8 | Who you play: a portrait, then "Confirm". The button is a bare verb, and on a first desktop visit the two portraits open as empty dark boxes while their pictures load. | title, both | V2, E1 | [desk](images/ux/who-empty-desk.jpg) | medium | the button names the choice ("Play as Kagami"); the portraits fetched with the title |
| 9 | The roll on the phone: "Save this print" is a 16 px tall link, "Chosen" 32 px. | roll, phone | I3 | [roll](images/ux/roll-phone.jpg) | medium | `ux-touch` |
| 10 | The dialogue's tools ("Back", "The log") are 8.5 px; the speaker's name and role 10 px. | talks, both | T1 | [talk](images/ux/talk-desk.jpg) | medium | `ux-type` |
| 11 | The title's press, "Tap to begin", is 32 px tall. The whole screen takes the tap, so nothing is lost. | title, phone | I3 | [phone](images/ux/title-menu-phone.jpg) | low | waived: the screen is the target |
| 12 | The story's screen offers Continue a second time after the title's Continue row (a case kept). It is reached only through The story, so it is not asked twice on one path. | title | V3 | — | low | keep; the flow check holds V3 on each path |
| 13 | Found from the first players (PostHog, 29 November): frame 1's camera waited for the office's whole call, about 40 s with nothing to do after the opening film and the job sheet. Seven of the twelve real sessions that began the story ended there, 20 to 45 s in, active and not idle. | story | F6 | — | high | branch `first-aim`: the camera is offered once the office names the kerb (13 to 21 s in), the call goes on over the play, and what the Stop cuts off is said after. On a phone the camera's button sits beside the player's legs at the right edge, clear of the call's subtitle. Then `first-nudge`: the goal names no compass point ("the kerb across the road", its mark on it), and a camera offered and not taken (the player walks 4 m or 10 s go by) is said in words for the input in use, while the button beats |
| 14 | Found from the players' funnel (PostHog, 30 days to 10 December): of 31 who began the story, 8 reached frame 2. Those who stopped left 20 to 100 s after begin; on a desktop after walking (the story's "walked" is 3 m walked inside the story, not a leave for the walk), on a phone with nothing after begin. Played as a first-time player on a phone (`tools/first_minute.js`): the stick was hidden for the whole of the office's call (index.html hid `.g-touch` under every dialog, the hands-free call too, though the goal says walk while it is said and story.css had placed the call's subtitle to let the thumb through to the stick), and the camera came 20 game seconds into the street. | story, phone | F6 | [before and after](images/first-minute/frame1-phone-before-after.jpg) | high | branch `first-agency`: the stick stays under a hands-free call; the camera is offered after the office's first line (`ready_after` 1: 7 game seconds into the street, was 20); the job sheet goes by itself 5 s after its ink (was 14). `tools/story_play.js` fails on a phone with no stick while the call is said and on a camera later than 12 s into the job |

| 15 | The first picture a player took came 119 s after the last press, the world having stopped by itself before it; the camera was taught twice, by a card of four steps and by the goals; and after the first print the street ran 44 s with no goal. On a phone the walk's caption stood five lines deep in a third of the width. | story, both | F6, F7, H2 | — | high | branch `first-minute`: the job's picture taken by the release, which stops the world; the card gone; the name at 1.4 s, the goal at 12, the office over the walk; the caption two words a thumb; the shutter over the call's words |

**Status after branch `ux-type`.** The same harnesses, run again on the phone (frames 1 and 2) and the title's ways in:
- words under the floor went from 310 to 1, a print's caption drawn at 11.9 px while the print grows into view;
- controls under 44 px went from 137 to 1, the pause menu's Sound box;
- the title's ways in went from 25 known faults to none, and `tools/ux_baseline.json` is empty;
- no button is named smaller than its line.

The fixes:

| findings | fix | how it is held |
|---|---|---|
| 1, 2 and 10 | The type scale itself: every size under 12 px raised onto the floor, keeping the order of the sizes. The spaced capitals on a phone's story card set closer so that they stay on one line. | `tools/type_floor.py` fails on any size set under the floor again, with the static checks |
| 5 | The goal's instruction and the print's caption in sentence case at 13 px. | — |
| 7 | The toast's words at 15 px. Its place is still over the player's legs: follow-up. | — |
| 4 and 9 | Every control a thumb presses at least 44 px where the pointer is a finger. That covers the dialogue's Back and The log, and the film's skip. The roll strip has a hit area round it, as it is drawn. | — |
| 8 | "Confirm" now names the choice: "Play as Kagami", and "Choose one to play". | — |

Finding 3 was fixed by `once-asked` (main f90c1a6d). New walk and Start the evening again each say what they replace, in one line, and nothing asks again. `tools/title_menu.js` now holds that.

Findings 6 and 7 were fixed in branch `ux-hud` (issue 269). The cause: the HUD's lower-centre slots, where the third-person camera keeps the player, were set screen by screen, each one moved over the last (the controls caption at 92, 170 or 232 px, the camera at 150, the hint at 222, a toast at 150 to 300). Now one block at the end of `story.css` sets the zones and wins:
- what a thumb presses goes to the right edge (Raise the camera under the player's feet, where the shutter then stands; the hint above it);
- the controls caption splits to the two thumbs' sides;
- a notice sits over the picture's top, under the goal, measured to the goal panel's own foot (`hud.js`);
- a call said hands-free goes under the player's feet.

On the phone and the desktop, the story's frames 1 and 2 measure no HUD over the player.

These are left open, in GitHub issue #270:
- ~~the roll's "Chosen" at 35 px, and the pause's Sound box~~: fixed in `targets270`. The album was not scaled. The
  touch floor (`min-height: 44px` under `pointer: coarse`) lost to rules more particular than it: the prints' buttons
  are reset with `all: unset` (`#g-story-album li button`, which took the floor off "Chosen", 30 px), and the pause's
  settings row set its own `min-height: 28px` (`.game-stage.story:not(.walk) #g-menu .g-settings > label.note`). A
  floor that a later rule can lower is not a floor, so the floor's sizes are `!important` (I3). The pause is now one
  of `tools/ux_flow.js`'s screens: opened from the street in one press and measured on both screens, against the
  ratchet;
- ~~the card's line on a phone held on its side, 13 px~~: fixed in `targets270`. The cause was the same in four
  places: each screen's small-screen block fitted its read line by setting it smaller (the title's line 14 px, the who
  file's 14.5 and 13.5, an episode's 13). All are at the reading floor, 15 px, and `tools/type_floor.py` now fails on a
  read line (its `READ`: the same as the probe's) set under 15 px in any block;
- ~~the who screen's portraits black on a first desktop visit (E1)~~: fixed in `who-portraits`. The two portraits are decoded while the title stands and painted at once when the screen opens.

The probe skips three kinds of control:
- a control marked `data-ux-small`, where a whole screen takes the press (the title's press);
- a control covered at its middle by another screen;
- words drawn inside an SVG picture.

Not yet audited at the time of writing:
- the walk's HUD, menu and car and helicopter prompts (stills taken; the start-over flow is in `once-asked`);
- the minimap;
- the last card and the return to the title;
- a lost connection.

`tools/lost_check.js` and `tools/ctx_beats.js` hold the lost context's function. A second pass adds the rest here.

## Holding the rules

- `tools/ux_probe.js`: an init script; `window.__ux()` returns a screen's faults by rule. `UX=file` makes
  `tools/story_play.js` and `tools/walk_play.js` record every still's faults as JSON lines.
- `tools/ux_flow.js`: the title's ways in on a desktop and a phone. It fails on:
  - a press budget broken (F1);
  - a blocking question on a way that destroys nothing, or a question asked twice (C1, C2);
  - a verb out of its meaning (V1, V2);
  - a key named on a phone (I1);
  - anything the probe finds that `tools/ux_baseline.json` does not list;
  - the file's slip coming over the goal on its way in or out. Its way from above ran down through the goal's words
    when it stood under the goal. Three runs of the story caught it half way (835, 869, 1042), only at a runner's pace.
    So the way itself is held: the slip's transitions are stepped through, and a slip under the goal comes in and goes
    from the side.

  It also opens the pause after the case taken up. `SCREENS=side` plays the ways in on a phone held on its side.

  The baseline is a ratchet: it holds what main had when the rule was written. Faults may only come off it, and the tool
  says which have gone (`WRITE=1` writes it again, and a change that adds a line to it explains why in its commit).
  `tools/check.sh` runs it with the walk's checks: the desktop with walk1, the phone with walk2.
- A brief or a commit that changes the interface names the rules it serves. A check that asserts a question is asked
  cites the rule that wants it (C3), or it is wrong.

## Sources

- Xbox Accessibility Guidelines 3.2: XAG 101 (text), 102 (contrast), 104 (subtitles), 107 (input), 108 (difficulty, save and
  pause), 109 (objectives), 112 (UI navigation), 113 (focus), 114 (context), 115 (errors and destructive actions), 116
  (time limits), 117 (motion). learn.microsoft.com/gaming/accessibility/xbox-accessibility-guidelines/101 and on.
- Game Accessibility Guidelines, gameaccessibilityguidelines.com: subtitles presented clearly; interactive elements large
  and well spaced; started without multiple levels of menus; text prompts at the player's own pace; all settings saved;
  reminder of controls and of objectives.
- Apple Human Interface Guidelines: Buttons and Accessibility (44 x 44 pt), Layout (safe areas), Alerts (best practices),
  Game controls (touch controls, thumb reach, the glyphs of the controller in use).
- Material Design, Confirmation & acknowledgement (m1.material.io/patterns/confirmation-acknowledgement.html).
- Nielsen Norman Group, *Confirmation dialogs can prevent user errors, if not overused* (nngroup.com/articles/confirmation-dialog/).
- A story-driven action game's accessibility features (blog.playstation.com, 9 June 2020): presets, holds as toggles,
  subtitles with speaker names and backgrounds, navigation assistance.
- A mythological action game (2018): one unbroken camera, a minimal HUD (press coverage, 2017).
- A frontier-western open world: HUD density cycled down to off, a cinematic camera, contextual prompts.
- A samurai open world: a guiding wind in place of a waypoint and a minimap (GDC 2021, Rockenbeck; GDC Vault 1027399).
- A superhero open world: skip for puzzles and QTEs, backgrounds for subtitles and the HUD (its studio's support pages).
- A courier open world: studied for its loading and save cues; no primary source found, so nothing here rests on it.
