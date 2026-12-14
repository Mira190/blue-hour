# Pursuits on the walk

Two challenges of following and catching, on the walk only (never in the story's episodes): **tail a taxi** and
**catch a phone snatcher**. `web/game/pursuit.js` (`OEPursuit`), wired in `web/game/game.js`; played by
`tools/pursuit_play.js` (in `tools/check.sh`'s `ride` target) and a beat in `tools/walk_play.js`.

## Why these two, for this game

Blue Hour is a detective story at the Scramble, quiet in tone, with no violence. A chase in most games is a contest of
speed and damage; here neither fits. What a detective does in a city at night is *follow* (keep someone in sight
without being seen) and, rarely, *stop* someone (by judgement and position, never by force). So:

- **Tailing** is a test of distance kept: not too close, not too far, through the same traffic and lights the target
  keeps. The tension is the band between being seen and losing it.
- **The snatch** is a test of position: draw level, get ahead, take the moment when the cyclist has to stop (a red, a
  person in the road, your car across their line). Contact is failure. Hurting anyone ends it at once.

Both end in a small story payoff rather than a number alone: in the tail, whoever gets out of the taxi and what the
caller makes of it (three callers, written in English, Chinese and Japanese); in the snatch, the owner's thanks and a
note into the purse.

## What was surveyed, and what was taken

Design references (ideas only; no code or assets taken, so no licence applies):

- **Tailing missions in open-world games**, as catalogued under the "stalking mission" trope (TV Tropes, *Stalking
  Mission*; *Visibility Meter*). The common faults are an instant failure for being a little too close, and an
  unreadable meter. Adopted: a suspicion meter that rises with closeness and falls when you hang back (never an
  instant fail for distance alone), a separate out-of-sight timer with the seconds shown, and one readable panel. Within 16 m it is in sight whatever the frame holds (beside you, out of a phone's
  narrow frame, one queue's gap ahead).
- **Stealth readability** (Game Developer, *Examining the essential building blocks of stealth play*; a sniping devlog
  on suspicion meters that players misread). Adopted: the meter as five dots in the corner, the same token as the
  fare's ride-comfort dots, and the lost timer as a plain count of seconds.
- **Catch-up and "rubber banding"** in racing AI (Black Rock's GDC Europe talk on *Pure*; Game Developer, *Rubber
  banding as a design requirement*; *Game AI Pro*, ch. 38, racing AI architecture). Rubber banding makes a chase feel
  fake. Rejected: the cyclist and the taxi are never sped up or slowed to suit you. Difficulty comes only from honest
  conditions (the hour, the rain, the traffic), set when a pursuit starts.
- **Steering behaviours** (Craig Reynolds, *Steering Behaviors for Autonomous Characters*, GDC 1999: pursue and
  evade). Considered and not used for the fleeing rider: a free-steering evader leaves the lanes and ignores the
  lights. Instead the fleeing rider uses the game's own road driver (`cars.js` `chauffeur`, driven by `rides.js`
  `driverStep`) on a way chosen *away from you* among the places the map names, chained when it runs out. It keeps the
  lanes and the lights and stops for anyone in its way, which is what makes the chase fair: on foot you win at a red, or
  by standing in its road.
- **Browser work.** No open-source three.js chase with pursue/evade AI under a usable licence was found (searches of
  three.js forums, itch.io and GitHub, December 2026); the nearest (racing AIs on a fixed line) solve a different
  problem. Everything here is the project's own.

## How it plays

**Tail a taxi.** Driving on the walk, every few minutes, when a taxi of the traffic is 16 to 75 m ahead of your car,
going your way and in view, your phone rings (E: *Answer the phone*). The caller (who rings depends on the hour) names
the car by its colour and asks you to follow it. Choose *I'll follow it* and the traffic's taxi is taken out of the
traffic (`actors.js` `take`) and driven on, a passenger in its back, to a place the map names 380 to 1400 m away by road.

- Suspicion rises only while you are behind it and going its way (one turned back and passing you is not being followed),
  when you are under 1.5 seconds behind it as it moves over 15 km/h (fast under 0.7 s or within 1.5 m of
  its bumper, from end to end: a time gap, as drivers judge a car on their tail), a little while it stands at a light or crawls in a
  queue with you pulled up within 1.5 m of its bumper (anywhere further back in a queue it holds: everyone is behind someone), and by 0.35 for each red you run behind it (`game.js` `redLight` passes it on). A bump into it
  fills it. It falls at 0.06 a second when you hang back. Full: the driver has seen you, and it is over.
- Out of sight (in the camera's view and not behind a solid, within 95 to 130 m) for 9 to 15 seconds: lost. The view is
  counted as wide as a landscape screen of its height shows it, whatever the screen's shape: a phone held upright shows the
  street through a slot, and a taxi turning a corner 20 m ahead left it sideways for seconds.
- When it pulls in, the passenger gets out on the kerb's side and walks off. See them (in view, within 75 m) and the
  caller hears what you saw: the reveal and two lines of payoff.

**Catch a phone snatcher.** Now and then, near you, someone of the crowd at a kerb in view has their phone snatched by a
cyclist pulling out from the kerb beside them: a cry (ひったくり！ with the player's language under it) and E: *Give
chase* for ten seconds. The cyclist rides the street's own mamachari (`bike.js` `rider`: the bicycle model and the
player's IK, posed over their own clip and taken off before their next animate), at 6 to 8 m/s by tier.

- Caught by car: within 5.5 m, level with or ahead of them, at no more than 4.5 m/s difference. On a bicycle: within
  2.6 m, level or ahead. On foot: within 1.9 m while they crawl (under 3.5 m/s), at a red or stopped for you in the road.
- Lost: your car's body touches the bicycle at a speed difference over 1.5 m/s (*rammed*); any bump with a person
  (*hurt*); out of sight 8 to 13 s, beyond 115 to 150 m, or 200 s gone (*gone*). Driven over 60 km/h for two seconds
  within the koban's watch, the officer notices (`koban.js` note `reckless`).
- Caught: they put a foot down and hand it over; the owner thanks you and presses ¥1,000 on you (`purse.js` earn,
  'thanks').

**Tiers.** One tier per condition true when it starts (after 20:00, rain over 0.15, 22 or more cars within 150 m), from
1 to 3. A tier shortens the out-of-sight time and the losing distance, quickens suspicion and the cyclist, and
multiplies the score (1, 1.5, 2.2). Scores and best times are kept in `localStorage` `bh.pursuit.v1`.

**The one cue.** A panel in the walk's corner, under the fare's meter where there is one (`story.css` `.chase`): 尾行
or 追跡 in the panel's flag, what you are after, the arrow and metres to it, the five dots of suspicion, the seconds out
of sight, then the result and the best score. Nothing floats over the target.

## Safety

The pursued are driven by the same driver the rides use: they stop for anyone of the crowd, the walk's people and you
on foot (and on a bicycle, for a pursuit), and the traffic reads them as it reads a ride (`game.js` `cars.extra`, id
`chase`). `tools/pursuit_play.js` records any of the crowd inside a pursued body while it moves and fails on it, and on
a pursued vehicle that stood 45 s, at no red light, and had to be moved on (a dead end).

## The checks' taxi, and a tail that never ends (December 2026)

- **Your car behind a taxi** (`tools/taxi_behind.js`, both harnesses). The tail's phone rings only with a taxi 16 to 75 m
  ahead of your car, going your way, in sight. Set down 30 m straight behind a taxi on the move with no car within 6 m, the
  walk's pursuits beat found none in 75 s on a runner ("no taxi on the move to set your car behind"): where the traffic
  queues, cars stand 7 m apart and nearly every place 30 m behind a taxi has a car beside it; on a bend the place straight
  behind is off the carriageway. Each taxi is now tried at every distance behind it along its own lane, 20 to 70 m, on the
  move first, then any. From twelve places at dusk (`tools/taxi_behind_probe.js`): 2 to 13 places at once by the old rule,
  18 to 31 by the new.
- **A red's wait** (`cars.js` `lineGap`, `pursuit.js`). A driver's reason at a line (`st.junction`) was set at a red and kept
  until it entered the junction: stood behind a car at the green that followed, it still said 'red', and the pursued's dead
  end ("stood 45 s at no red") never began. It is this step's now, and a red's wait is its own line or the next one ahead
  showing red or amber.
- **What holds the pursued** is printed with the tail's progress (`held`), so a tail that never ends names where its car
  stood and why. On a runner a tail stood 200 s with your car 7 m behind, in sight, where the dead end does not move it on;
  what held it is to be read from the next such log.
- **Main red again (11 December)**, three lines on three runs, three causes. (1) A phone's taxi turning a corner 20 to 28 m
  ahead left the upright frame sideways (the new `blind` reason in the harness's lines: `frame -1.74,…`), its seconds
  counted out of sight: a tail with reds run behind it, and the counterexample's held taxi, ended *gone* in 9 to 12 s.
  Sight is no longer narrower on a phone (above). (2) With no way of the tail's length a taxi took any up to 2.5 km: a
  desktop tail went 2.1 km in the rain and never ended in the check's ten minutes. A tailed taxi's way is of the trip's
  length or it is not rung for, and answered it goes to the place it rang for. (3) The harness set your car behind the
  same taxi, the fastest, four times over, and with no way of the trip's length it never rang: a taxi with no way is
  passed over for the next. And a taxi's way is sought among the places ahead of it first: ten tried by their straight
  line alone were mostly behind it, reached round a block at twice the line, and six taxis running had no way of a short
  trip's length.
- **Main's run 1696** added two lines. The desktop's snatch cut off by car ended *rammed*: the harness set your car beside
  the cyclist by its way's line, and on a bend or its new way after the snatch that put your car on the bicycle; drawn
  level it is now set beside the cyclist's own body, a car's width clear. A phone's tail recorded the taxi inside walkers
  six frames running as it crossed the Scramble: the crowd off its crossings in the traffic's turns at that junction, the
  line main's `roads` check fails on too (junction 801, "its own walkers off the walk"), not the pursued car's driver,
  which stops for people on its way as every ride's does. Each such event now names where the walker stood against the
  car's body, what the walker was doing and why the car moved, for that cause to be read where it is fixed.
- **A ram is a car closing on the cyclist (13 December).** The desktop's cut-off by car ended *rammed* one run in five,
  made to fail every time by `REPEAT=8` and read from each touch's record (where the cyclist and your car stood, and how
  fast your car closed). Two causes: the case set your car 3.2 m off the cyclist where there was no room, in a narrow
  street's far wall or among the people crossing at the Scramble's line, and its own step pushed it out of them onto
  the bicycle (now set only where it has room, or held 6 m behind); and stood beside a stood cyclist, your car pushed onto
  it by the people crossing, at no speed, was read as your ram. A touch is now a ram where your car was closing on the
  bicycle at 1 m/s or more, read before the bump takes the speed away. The case `nudge` presses your car against a held
  cyclist at no speed and fails if it ends the chase; its counterexample `pursuit.nudge` counts every touch.
- **The counterexample** (`ONLY=never`, played in every run): a tail whose taxi is held where it stands, in your sight, is
  caught as never ended in 40 s, so the check keeps failing a chase that truly never ends.

## Sources

- TV Tropes, *Stalking Mission*: https://tvtropes.org/pmwiki/pmwiki.php/Main/StalkingMission
- TV Tropes, *Visibility Meter*: https://tvtropes.org/pmwiki/pmwiki.php/Main/VisibilityMeter
- Game Developer, *Examining the essential building blocks of stealth play*: https://gamedeveloper.com/design/examining-the-essential-building-blocks-of-stealth-play
- Riker, *Through the Scope: refining risk and reward* (devlog): https://riker.itch.io/ikeelya/devlog/703204/through-the-scope-refining-risk-and-reward-in-our-sniping-scenarios
- MCV, Black Rock Studio on rubber banding: https://www.mcvuk.com/development-news/black-rock-studio-blasts-arubber-bandinga/
- Game Developer, *Rubber banding as a design requirement*: https://gamedeveloper.com/design/rubber-banding-as-a-design-requirement
- Game AI Pro, ch. 38, *An Architecture Overview for AI in Racing Games*: https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter38_An_Architecture_Overview_for_AI_in_Racing_Games.pdf
- C. Reynolds, *Steering Behaviors for Autonomous Characters* (GDC 1999)
