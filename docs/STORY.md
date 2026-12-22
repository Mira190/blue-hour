# Blue Hour: the story

One evening at the Shibuya Scramble, Saturday 10 October 2026, from the blue hour into the night. One camera with
seven frames left in it. One question that turns over with every frame: **why did he not cross the street?**

This is the story bible. It is one episode, one case played in one go, in seven frames. It holds the premise and its
rules; what was learned from the works it stands on; the real Shibuya it is made of; the people, each with their life
before, during and after; the truth of what happened, minute by minute; why each of them kept silent; the case frame
by frame; every clue and where it is planted; and how the game tells it. `cities/shibuya/city.json` `game.story` holds
the episode as data (`web/game/story.js` plays it; `tools/story_play.js` plays it through).

The people and the crime are invented. The place, the dates, the hours and the city's history are real, and the story
is built so that the real things are the clues.

## 1. The premise in one breath

On 10 October 2026, at 17:14, as the blue hour begins, the crossing fills and the world stops. Only you still move, and
a young woman at the kerb dressed for 1964. She has waited on that corner at that hour for sixty-two years for a man who
never came. She gives you his camera. There are seven frames left on a roll he began in 1964, and the twenty-nine frames
before them were never developed.

Each photograph you take in the stopped world, from the right place, brings up in the finder a thing of that day that
stood there (a board, a boy's empty stool, a police box's lamp, a dome), laid over tonight like a second exposure. Seven
frames, seven things out of the past, one evening.

He came. He stood across the road from her, between two policemen, and did not cross. The story is finding out why, and
then doing something about it with the last frame.

## 2. The rules

A mystery is only fair if its impossible thing has rules, said early and never broken. These are all of them; the
right-hand column is where the player meets each one.

| # | Rule | Where it is shown |
|---|---|---|
| 1 | **An afterimage** is what a person leaves at a place, at the hour they came nearest to doing a thing they meant to do there, and did not. Everyone leaves them, the living too. Most are gone by morning, because tomorrow the thing can still be done. One stays when it never can: the train has gone, or the person is dead. It is not a ghost | Shun, frame 2 (his grandfather's saying); the old woman, frame 7 (the girl is hers, and she is alive) |
| 2 | **An afterimage keeps to its place**, as it was at that hour. It knows what its person knew then, and what has passed within a few steps of it since; so it can count the years. It cannot see past its place, and it cannot see a photograph: it can be told what a print shows, never shown. Where its place has been pulled down, it stands where the place can still be seen | The girl, frame 1 (*I cannot see past this kerb, and I cannot see a photograph*); Kanbara over the roof that is gone, frame 4 (*Is it there? The dome?*); Tatsuo is told what the roof saw, frame 5; Akira, frame 6 (*I can never see past the road*) |
| 3 | **The Stop.** In it the world has no time: people, traffic, trains, rain and screens hold. Whoever carries the camera moves, and so does every afterimage that the tenth of October 1964 left behind, at whatever hour and in whatever year (Akira's of 2025 is that day's too). Nobody else's: the camera holds that one day open Of the living, only one is not wholly held: the woman whose own afterimage stands at the crossing | Frame 1, played; the old woman speaks in the first Stop and turns in the sixth |
| 4 | **The first Stop** comes at 17:14 on 10 October 2026 because, for the first time, both halves of one promise stand at the crossing (her afterimage of 1964; his of 2025, which stayed when he died in March), and a camera is raised to her corner at the hour, as his was. His will paid for that camera without knowing what it would do | Mr Tanaka, frame 6 (*Last year he said he would cross at last… He went in March*; *His will paid for one thing*) |
| 5 | **The camera** the girl gives you is an afterimage too: his camera as she held it at 17:16 on 10 October 1964, its roll as it was then, twenty-nine frames taken, seven left. It is as real as anything in the hand while there is film in it; it keeps the tenth of October open, and near a place that day touched, it stops the world. A frame taken there, facing as the day was seen, shows the thing of that day that stood there. A frame taken anywhere else is only tonight, and it is gone all the same. When the last frame is taken the day closes, and the camera goes back to her. The real one has been in an old woman's bag all evening | The girl, frame 1 (*A boy pushed this into my hands*); Shun reads it, frame 2; the old woman, frame 7 (*It is in my bag… And it is round your neck*); the last card |
| 6 | Seven frames. There is no eighth. A frame wasted is a clue lost, and the case goes on without it | The counter; the roll |

Hachi, the dog who leads you, is the one figure in the Stop that these rules do not account for, and nobody explains
him: the dog of the bronze, who came to the station every evening for nearly ten years for a man who did not come back.
He moves in the Stop, comes to you the first time it comes, and goes home when the case is closed. A story about waiting
has the most famous waiter in Japan at its door; that is enough. He is the guide, never a witness: he says nothing and
knows nothing the player needs.

The rule for waiting, in the owner's words (issue 207). **The player ahead of the dog** (they have walked on past him,
or are further along the way than he is, on his line or another): the dog does not wait. He runs, faster than his walk,
catches up, gets back in front and leads again; held up for good, he is found at the player's heels. **The player
behind the dog** (lagging): he waits for them, turned to look back, and goes on when they come close. The player is
never held, slowed or told to wait for him, and no beat waits for him to arrive or sit. Who is ahead is measured along
the way on foot to where he leads, each from where they stand (`companion.js` `lead`), not across it: a player 15 m off
his line and further on is ahead of him. `tools/guide_way.js` holds both ways (`tools/guide_own.js`).

## 3. What the best of them do, and what is taken from each

The brief was a plot that pulls like a short serial drama and satisfies like a detective novel. These are the works
studied, what makes each one work, and what Blue Hour adopts. Nothing of their look, characters or text is used.

| Work | What makes it work | What Blue Hour takes |
|---|---|---|
| A deduction game set on a ghost ship (2018) | Deduction from frozen moments; the game never tells you that you are right until several answers agree | The Stop is a frozen moment you read for evidence. A photograph is how you commit to an answer, and the double exposure is the confirmation |
| Found-footage mystery games (2015, 2022) | The player assembles the truth out of order; testimony that is sincere and still wrong | Each afterimage tells only what they knew at their hour. Nobody lies outright except one; the truth is in where the accounts do not fit |
| A time-loop exploration game (2019) | A short fixed span; the only thing you carry forward is what you know | One evening, forty minutes. Nothing is levelled up; what you keep is the roll and the file |
| A courtroom adventure series (2001–) | One contradiction per testimony, broken by presenting one piece of evidence; a reversal every case | Tatsuo is cross-examined: the player picks, from his own statements, the one the roll will not let stand and the print that breaks it, and neither is named for them; Mr Tanaka trusts you only when shown his pitch. Every frame ends turned over |
| A puzzle mystery played by a ghost (2010) | A last reveal about who someone is that makes every earlier scene mean something else, with every clue shown in plain sight | Sumiko is alive: revealed in frame 7, planted in the first Stop (*You came late*, in an old woman's voice) |
| A literary detective role-playing game (2019) | The detective's own reason for being there is part of the case | Who hired you, why at 17:14, and why you, of all people, take jobs on the tenth of October |
| A first-person wilderness mystery (2016) | A voice on the radio carries a life the player has walked away from | Kagami's sister: the office's word in the first minute, a message in the middle, a call on the last card |
| A Shibuya mystery visual novel (2008) | Shibuya itself as the board; hour stamps; "to be continued" as a weapon | Real hours on every print, the district as the map of the case, every frame ending on a question |
| An episodic time-rewind adventure (2015) | A photograph as the hinge of time; an ending that is one act, not a boss | The last frame is one photograph, and taking it is the ending |
| Japanese mystery adventure games (2019, 2023) | Local history turned into the engine of the mystery | 1964 Shibuya is not set dressing: each real fact is a clue (section 4) |
| K. Higashino, *The Devotion of Suspect X* (2005) | A howdunit whose last turn is not who did it but what someone gave up, and for whom | Two people each took the other's guilt on themselves and kept silent for sixty-two years, each for the same reason |
| A. Christie; the Knox and Van Dine rules | Fair play: every clue before the reader, the answer the least expected of the people already met | Section 9: every answer is shown at least a frame before it is needed |
| Short serial dramas (vertical dramas, 2022–) | A hook in the first thirty seconds, one reversal per episode, an ending on the worst possible second, a secret identity paid off late, feeling stated plainly | The shape of every frame: a hook, one task, one reversal, a question. No frame over six minutes |
| M. Shinkai, *Your Name* (2016) | The hour of twilight as the only time two worlds touch | The blue hour as the door, and rain kept for the last frame |

Three rules come out of this and govern every frame:

- **One question per frame, answered, and a worse one asked in the same breath.**
- **The player proves it; nobody explains it.** A witness says what they saw and did, never what it means. A reveal
  arrives as a print in the player's hand before any character says it aloud.
- **The city is the witness.** The sun's hour, a sight line, a building that was not there yet or is not there now: the
  evidence is geometry the map really has, so a player who looks can get ahead of the story.

## 4. The real Shibuya the story is made of

Every fact a line stands on was checked against a source in November 2026 (issue 43). A fact that does not hold is cut
from the plot, not bent; one that could not be confirmed is marked, and no line leans on it alone.

| Real fact | Source | How the story uses it |
|---|---|---|
| 10 October 1964: the opening ceremony of the Tokyo Olympics, from 14:00. The country watched it on television; the streets emptied | General record | Why nobody saw what happened on a roof at ten past three |
| Blue Impulse drew the five rings over the National Stadium: smoke due at 15:10:20, over the stadium at 15:13:20 (the Defence Agency's record) | [jiji.com, *Remember 1964*](https://www.jiji.com/jc/v4?id=202101rem64-impulse0002); [JASDF](https://www.mod.go.jp/asdf/event/blueimpulse/history/) | A clock in the sky: Kanbara fell *while they drew the rings*, about ten past three; Akira ran up the stair to photograph them |
| Sunset in Tokyo on 10 October is at 17:13, in 1964 and in 2026 (the sun's upper limb on the horizon; 17:14 is the ninth's) | NAOJ 暦計算室: [こよみの計算, 長期版](https://eco.mtk.nao.ac.jp/cgi-bin/koyomi/koyomiy.cgi) for Tokyo, 1964 and 2026; [the table for October 2026](https://eco.mtk.nao.ac.jp/koyomi/dni/2026/s1310.html) | The hour of the promise and of the Stop is 17:14, the first minute after sunset: the job sheet gives sunset as 17:13 and the client's hour as 17:14, and no line says the sun sets at 17:14 |
| A ticket from Tokyo to Osaka in October 1964 read 東京都区内から大阪市内ゆき: the two cities' zones date from 1 April 1944 and applied from 201 km from 6 April 1961 (Yokohama, Nagoya, Kyoto and Kobe were added on 10 May 1969); second class cost 1,180 yen from 1960 to 1966 | [ja.wikipedia 特定都区市内](https://ja.wikipedia.org/wiki/%E7%89%B9%E5%AE%9A%E9%83%BD%E5%8C%BA%E5%B8%82%E5%86%85); a collector's list of tickets, one of 19 September 1963 with that face, [shonan1953](http://shonan1953.sakura.ne.jp/newpage8848.html) | The face of the ticket under the base plate (the last card): 東京都区内から / 大阪市内ゆき / 2等 |
| The Scramble at its busiest is *said* to carry as many as three thousand people at one change of the lights; nobody's count was found (the national tourist office says 1,000 to 2,500 every two minutes) | [LIVE JAPAN](https://livejapan.com/ja/in-tokyo/in-pref-tokyo/in-shibuya/spot-lj0001986/) (多い時で3千人にもなるといわれ); the Asahi Shimbun of 22 April 2016, *渋谷交差点、1回で3千人横断?* (cited by [en.wikipedia](https://en.wikipedia.org/wiki/Shibuya_Crossing), not read); [JNTO](https://www.japan.travel/en/spot/2177/) | The opening's first caption, as hearsay: *At its busiest, it is said, three thousand people cross here at one change of the lights* |
| SHIBUYA SKY's lift runs from the 14th floor to the 45th, and an escalator goes on to the 46th and the roof; the ride of thirty-one floors takes about thirty seconds (the press's figure, not the operator's) | [SHIBUYA SKY](https://www.shibuya-scramble-square.com/sky/about/); [nippon.com](https://www.nippon.com/ja/guide-to-japan/gu900265/) | Yuna: *From the fourteenth floor to the forty-fifth in about half a minute*. The game's lift is boarded from the street (SKY GATE's hall), a liberty of the map's |
| The Gotoh Planetarium, under a dome on the roof of the Tokyu Bunka Kaikan east of the station, 1957 to 2001; the Bunka Kaikan closed in 2003, and Shibuya Hikarie (2012) stands on its site | [Tokyu](https://www.tokyu.co.jp/area/shibuya/article/arti-01KGZVF7MVYMMBNTSKYQ9XV6VT/) | Where Akira lectured; where the fall happened; a place that can now only be seen from above (rule 2) |
| The Osaka Municipal Electric Science Museum had Japan's first planetarium (Zeiss II, 1937 to 1989) | [Osaka Science Museum](https://www.sci-museum.jp/wp-content/uploads/2021/12/press_170602.pdf) | Where Akira had a post waiting: why Osaka |
| The night express *Ginga* (銀河, the Milky Way) left Tokyo for Osaka and Kobe at 20:40 in the timetable of 1 October 1964, a sleeper train since 1961; the Shinkansen had opened nine days before | [trafficnews](https://trafficnews.jp/post/84586); timetable reprints | The night train after a seven o'clock lecture; an astronomer chose it for its name |
| The Tokyu Toyoko department store stood over the station until 2020; its lift girls wore white gloves | General record | Where Sumiko ran a lift; today's lift up Shibuya Scramble Square answers it |
| The crossing became a scramble in 1973 (the year is the press's; the day is not recorded) | [trafficnews](https://trafficnews.jp/post/122022/2) | In 1964 you could not cross it corner to corner; the last frame's words say so |
| The Hachiko statue (the second, 1948) faced the crossing until 1989, when the square was rebuilt and it was moved and turned towards the station | [Shibuya Bunka](https://www.shibuyabunka.com/blog.php?id=939); NDL reference record | Why the places of 1964 are found by what stands there, not by the statue |
| The Tamagawa line (玉電) left Shibuya from the second floor of the Tamaden building, behind today's Hachiko square, from 1939 until it closed on 10 May 1969, and ran on to Sangenjaya; the city trams' Shibuya stop had been at the east exit since 1957 | [ja.wikipedia 東急玉川線](https://ja.wikipedia.org/wiki/%E6%9D%B1%E6%80%A5%E7%8E%89%E5%B7%9D%E7%B7%9A); [tetsudo.com](https://www.tetsudo.com/report/277/) | *Fifteen minutes down the old tram line*; Akira watched her darn a glove on the tram. **No tram stood at a stop by Hachiko in 1964**: frame 2's thing was a tram at such a stop, and is now the boy's box alone |
| The Shibuya River above the station was covered in the years before the Games; it comes out again south of the station at Shibuya Stream | [ja.wikipedia 渋谷川](https://ja.wikipedia.org/wiki/%E6%B8%8B%E8%B0%B7%E5%B7%9D); docs/PAST.md | The works where a boy died in the rush and was left out of the book: the root of the case |
| Many of the men who built the Games' Tokyo were seasonal hands from the north-east (出稼ぎ), and men died on the works | General record | Kudo Masao, nineteen, from Aomori |
| Exposed film holds a latent image until it is developed, and it fades over decades | Photographic record | The whole device; and why nobody promises what sixty-two years have left on the roll |
| A police box stood in Hachiko's square in 1964: built in 1962 across from the stair down to the underground, its door towards the crossing, and moved later to today's place beside the Yamanote line's bridge when the square was widened | [Shibuya Bunka, *1964年の渋谷駅ハチ公前広場*](https://www.shibuyabunka.com/blog.php?id=939), with a photograph of about July 1964 (渋谷区郷土写真保存会); one source, and the box's exact spot in the square was not found | The police box by Hachiko, where he gave himself up, thirty steps from the boy's pitch. **A liberty:** frame 3's lamp stands where today's box is, not where that of 1964 was, and the lines say only that it stood in his square |
| **Cut:** that the Shuto Expressway's Route 3 over Shibuya opened that same month (its first section, Shibuya 4-chome to Shibuya, opened in 1964; the day was not confirmed) | [trafficnews](https://trafficnews.jp/post/113559) | No longer in the plot |

## 5. The people

Who each of them is, what they want and fear, what they hide, what they do on the day and in the sixty-two years after,
where the player meets them, and how they speak. Ages are as of 10 October 1964 and of tonight.

### Hayase Sumiko 早瀬澄子 (22; 84 tonight)

- **Then.** Born 1942. Her father died in the war when she was three; her mother is often ill; her brother Tatsuo, nine
  years older, keeps the house. A lift girl at the Toyoko store over the station since she was sixteen: white gloves, a
  little hat, the floors called in a bright voice, and the lift girls' rule, *you take people up, and you do not ask
  them why*. Quick, proud, practical, a little sharp; she decides things and does not explain them.
- **Want.** To leave on the night train with Akira and be nobody's arrangement. **Fear.** Being given to Kanbara, to
  whom her brother owes more than money.
- **Secret.** She was on the planetarium's roof at three. She tore free of Kanbara and shoved him, and ran. She left
  him on his feet, and her glove in his hand.
- **Belief, 1964 to 1989.** That Akira killed Kanbara, for her. **Silence.** If she had said she was on that roof, it
  would have been murder for a woman; without her, it was a quarrel over a roll of film. So she said nothing, and never
  went to him: they would have asked her why. The same reason, word for word, that kept him on his kerb.
- **After.** The lift until the store's lifts went automatic, then its information desk until she retired. Asked to
  marry, she said she was waiting for someone, and they stopped asking. In 1989 her brother told her the truth on his
  deathbed. She looked for a Mizuno; there was none to find. She never opened the camera (his rule: *light kills what is
  inside*) and never had it developed: first for fear of what Kanbara had wanted on it, then for fear there would be
  nothing left, and always because as long as it was shut, there was one picture of his she had not seen. Every tenth of
  October at sunset she stands at her kerb for an hour with the camera in her bag, looking east, the way he would come
  from the dome. Never once across the road.
- **In the case.** The girl at the kerb (frames 1 and 7); the old woman in the held crowd, whose voice says *You came
  late* in the first Stop and who turns in the sixth; the one who asks the three questions (frame 7); the one who
  crosses. **Voice.** At 22, quick and bright, with an edge (*I was not waiting for you*). At 84, dry and exact, a
  supervisor's: *let me see what you know*. She says what she feels once, at the end, plainly.

### Mizuno Akira 水野晶 (26; died in March 2026, aged 87)

- **Then.** Born 1938. A lecturer at the Gotoh Planetarium since 1960. Every clear night he photographs the sky from the
  dome's roof, month by month, to record the stars the city's lights are putting out; it is the subject of his lectures.
  Careful (his name is scratched on the base plate where his hand would cover it), patient, a man of small rules (*never
  open a camera*), and quietly romantic: he chose the night train for its name. A planetarium in Osaka has a post for
  him from November.
- **Want.** To leave with her on the 10th. **Fear.** Harming her. He would rather be the worst thing that happened to
  her than the cause of anything worse.
- **On the day.** In the darkroom under the dome all afternoon, printing slides for the seven o'clock lecture: a
  darkroom has no window, and nobody opens its door. When the jets come over he runs up the iron stair to photograph the
  rings (the twenty-eighth frame of his roll), passing a man in work clothes coming down whom he does not look at. Below
  the parapet he finds Kanbara dead, a white glove in his fist with a darn in the thumb in blue thread: he had watched
  her sew it on the tram. He does not stop to ask her: if he asked, he would have to hear it. In the dark he pencils one
  word on the back of her ticket, *wait*, and puts it under the base plate. He walks into the police box nearest her
  corner, so that he can ask for one minute there at sunset, says he pushed Kanbara, and says the glove is his. In his
  minute he photographs her corner from the station kerb (the twenty-ninth frame), and sends the camera across with a
  boy and one sentence: *tell her to open it*.
- **After.** Twelve years for murder, on his confession. Out in 1976 under his mother's name, Hoshino 星野. He finds the
  boy and asks whether she heard it; told yes, he believes she opened the camera, read *wait*, and chose not to. He
  will not ask her twice. A room in Sangenjaya, fifteen minutes down the old tram line; thirty years as the darkroom
  printer of a small office that photographs streets for the ward, where among the old plans he finds the one of her
  corner and pencils the same word on it. Every tenth of October at sunset, one minute at the station kerb, looking at
  her corner, not at the people on it; then home. In October 2025, ill, he means to cross at last; the lights go green,
  and he steps back. He dies in March. His will pays his old office for one photograph of her corner at 17:14 on the
  tenth, before the kerb laid in 1964 is taken up on Monday: a man who spent his life photographing what the city was
  losing, recording one more thing before it went. He never knew who came down the stair.
- **In the case.** The man not in any photograph, because he took them all; the client (*the estate of A. Hoshino*); the
  afterimage of 2025 on his kerb (frame 6) and in the last frame. **Voice.** Quiet and exact; he says what he did, never
  what he felt, except once: *I did not mean for the rest of hers*.

### Hayase Tatsuo 早瀬辰雄 (31; died in 1989, aged 56)

- **Then.** Born 1933. Foreman on the Shibuya River works, half his life on the works. The family's wage since the war;
  proud of his men, hot-tempered, a drinker, and in Kanbara's pocket.
- **Secret.** On the night of 17 September he ran a pour at night to make the Games' date, and the river came down on a
  boy of his gang, Kudo Masao, who drowned in the culvert. He took Kanbara's money to say the boy fell in drunk on his
  night off. On the 10th, having watched the building's door from the street since half past two (he had heard the plan
  at his own table the night before), he went up the stair after Kanbara, found him at the parapet with his back turned, watching the
  rings, a lift girl's white glove in his fist, and pushed him without a word. Coming down, he passed the lecturer going
  up.
- **On the day, after.** At half past five he set out from the works to the police box to tell them. At the foot of the
  store by Miyamasu Bridge he heard that the lecturer had given himself up, and turned round. That is his afterimage's
  hour, and from it he lies.
- **Why silent.** It would have hanged him; it kept his sister's name out of it; and Kanbara's death freed them both. He
  told Sumiko on his deathbed in 1989, about the roof. He never knew she had the camera.
- **In the case.** The story's one liar (frame 5): an alibi the roof can see through. Broken, he says only what he did
  and saw, and he says the drowned boy's name for the first time. **Voice.** Short, blunt, a working man's pride: *nobody
  will thank us for it*.

### Kanbara Soichi 神原宗一 (38; died at about 15:11 on 10 October 1964)

- **Then.** Section chief for the contractor on the river works. Ambitious and frightened in equal parts; a bully who
  calls it management; the Games' date above everything. He wrote the drowned boy down as off duty and paid the foreman.
  The Hayase family owes him, and he means to marry Sumiko, who will not look at him.
- **Why the roll.** He had watched the lecturer climb the dome's roof at night with his camera, and his works are at the
  bottom of every picture. A sky photograph keeps its hour: the stars say when. On a night the book says the works were
  dark, his lamps were lit. The lecturer would not sell the roll. On the 9th, drunk at the Hayase table, he told Tatsuo
  he would take it while the city watched the ceremony, and that if September came out, the book would say the foreman
  ran the pour. Sumiko heard.
- **On the day.** Up at a quarter to three; the roof empty, the cut below empty (he had sent the men home). The girl came
  instead; he took her wrist and asked where the lecturer kept his film; she tore loose and ran. He stood at the parapet
  with her glove, watching the jets draw the rings, and never turned round.
- **In the case.** The victim who never saw his killer, and so the one afterimage who wants the truth as much as the
  player does (frame 4). He stands on SHIBUYA SKY's roof, over the place his roof was pulled down (rule 2). **Voice.**
  Orders: *Write that down.*

### Mr Tanaka 田中さん (14; 76 tonight)

- **Then.** A shoeshine man's son who minded his father's pitch at the station kerb on Saturday afternoons, the box his
  father made in front of him. Called over by a man standing between a detective and a constable, given a hundred yen,
  the man's camera and one sentence for the girl by the pillar box: *tell her to open it*. Half way across, a policeman
  on her side turned to look at him: a shoeshine boy running with a camera like that. He pushed it into her hands and
  ran. He never said it, and never saw her face.
- **After.** A shoe repairer in Sangenjaya's lanes. In 1977 a man with a new name came looking for the boy and asked
  whether she had heard it. He said yes. The lie became the ground of the man's peace, and Tanaka could not take it away
  and give nothing back: he did not know where she was, nor which of the old women at that corner she might be. Forty
  years at the same bathhouse. Every tenth of October he stood on the stone blossom in the square, where the man had
  stood with the police in 1964, behind his friend at the kerb; his friend never once turned round. He witnessed the
  will.
- **In the case.** The old man on the blossom all evening, the one Shun speaks of (frame 2), who has been watching the
  camera (frame 5), who asks to be shown his pitch and then tells the rest (frame 6). **Voice.** Gentle, ashamed, a
  craftsman's exactness: *the box my father made*. *Sixty-two years I have had it in my mouth.*

### The detective (about 45 in 1964)

Twenty years on the force. Knows a lie when it stands in front of him, and knows when a confession is too fast. On the
day of the Games, with a confession, a store that says every girl was at her post and a superior who wants it closed,
he closed it within the hour, let a man give his own camera to a boy, and lost the boy in the crowd. His afterimage is
of that minute: the thing he meant to do and did not was follow the glove. **In the case:** frame 3, the hub of
testimony; the false solution (*it was her*) is offered to him. **Voice:** dry, fair, ironic: *In twenty years nobody has
confessed to me that politely.*

### Kagami 鏡 (about 30), the player

- **Who.** A photographer who photographs streets for a living and takes a small office's jobs: a kerb as it stands
  before works. Played as a woman or a man; camel over black, a working camera on the chest (section 10, *Who you are, to
  look at*). The name is a mirror, and the office uses no other.
- **Secret.** Three years ago today their mother died while Kagami was out on a job, and Kagami came too late. At the
  funeral their sister said *don't bother coming any more*. Kagami took it at its word. Every tenth of October since,
  Kagami has taken a job, and has the office tell the sister what it always tells her: *out on a job*. The man who would
  not cross, sixty-two years on, in someone else.
- **Arc.** Late (17:15), as at the funeral, and greeted with it: *You came late*. The first person in sixty-two years to
  turn and look at the girl. Carries his camera across the road, which he never could. Hears the sister's message in the
  middle of the evening (*I didn't mean for the rest of our lives*), and then Akira's own (*I did not mean for the rest
  of hers*). On the last card, standing at a kerb, rings the number.

### Kagami's sister

Rings the office three times this year and once today; leaves a message as Kagami comes down from the roof (frame 5):
she is at their mother's, three years today, has lit the incense for both of them, and did not mean it for the rest of
their lives. *Ring me, or don't. I'm here.* The last card answers her.

### Kudo Masao 工藤正男 (19; drowned on the night of 17 September 1964)

A seasonal hand from Aomori who came down for the Games' works. Written in the book as a drunk who fell in the river on
his night off. Never seen; named once, by Tatsuo, for the first time since. The crime at the root of the case, and the
reason for every other: on Akira's roll, if sixty-two years have left anything, is a night in September with the works'
lamps lit under the stars.

### The living who help

- **Shun 駿**, at the vintage shop in Center Gai (古着屋), where old cameras sit among the clothes (frame 2). Reads the
  camera; his grandfather had the shop in '64
  and said the things that are the story's rules (*people leave themselves behind…*; *a roll wakes one frame at a time,
  if you stand where the man stood*). Thought he was drunk.
- **Yuna 優奈**, at SHIBUYA SKY's lift (frame 4). Her grandmother ran the lift beside Sumiko's: saw the Hayase girl come
  back from the planetarium with one glove, heard the floor manager tell the police every girl was at her post, said
  nothing, and was sorry for it all her life. *You take people up, and you do not ask them why.*
- **The office 事務所**, a voice on the phone (the first minute; the helicopter). Sends Kagami, gives the job and its odd
  word, and keeps telling the sister *out on a job*. The client is *an estate: a Mr Hoshino, who printed for us before my
  time*.

### How they are cast

A face is evidence in a mystery: two people who share one are taken for one, and the person a player must recognise
should be recognisable. Rocketbox has four East Asian women's heads and four men's (`docs/GAME.md`, *Heads*), one of
each worn by Kagami, and two professions' bodies with Japanese faces of their own; the story's people are cast from those
(`game.story`, each `character`; built by `blender/build_people.py --npcs`, which builds the story's people as it builds
the cities' NPCs):

| Who | Look | Why |
|---|---|---|
| Sumiko at 22 (the girl) | `R_Business_Female_03_f011_glove_liftcap`: Female_Adult_11's head, black hair up, on a jacket and knee-length skirt; one white cotton glove, on her right hand, and the lift girls' little pillbox hat of the jacket's cloth, pinned on her crown (`blender/build_people.py` `glove`, `lift_cap`) | The same head as Sumiko at 84, so the girl is visibly the old woman: the last reveal is in plain sight. The jacket and skirt are the nearest Rocketbox has to a lift girl's uniform of 1964, and the hat makes it one. The one glove is the case's first clue, in the frame before anyone speaks of it (the other is in a dead man's fist; issue 46). Until November 2026 she was a fair-haired woman in a leather jacket and combat trousers |
| Sumiko at 84 | `R_Female_Adult_09_f011_grey_handbag`: the same head, her hair grey, her brows a soft ash grey and her lashes her own; a black leather handbag with a brass frame in her left hand (`handbag`) | The bag has held his camera every tenth of October for sixty-two years, and on the last card she takes it out of it: it is in her hand from the first shot of the evening. Until November 2026 the grey tag whitened her brows and lashes as it did her hair, and round dark eyes they read as a mask, not as an old Japanese woman's face (issue 34). She is not in the street's crowd: a woman of the crowd in her clothes and with her face would be taken for her |
| Tatsuo | `R_Construction_Male_05_m017_bare`: work clothes, bare-headed | Not the face of the man he passed on the stair. Until November 2026 he and Akira both wore m008 |
| Akira at 87 | `R_Male_Adult_03_m008_grey` | As before |
| Kanbara | `R_Business_Male_06_m024`: in his shirtsleeves | A Japanese section chief; until November 2026 a European face |
| The detective | `R_Business_Male_02`: a dark suit and tie, a Japanese face of its own | A detective works in plain clothes; and a uniform on 10 October would have been the dark winter one (the change of dress is on 1 October), not the white naval-style uniform he wore until November 2026 |
| Mr Tanaka | `R_Male_Adult_14_m017_grey` | As before. He shares m017 with Tatsuo (31 and dark; 76 and grey; never in one frame): with four heads to a sex, no cast of six men is without one shared face, and this pair is the one no deduction turns on |

## 6. The truth: what happened, minute by minute

**Before.** 17 September 1964, night: the works pour at night to be done for the Games; the river comes down; Kudo
Masao drowns in the culvert. From the dome's roof Akira's long exposure of the sky that night has the works' lamps lit
at the bottom of it, and its star trails give the hour. Kanbara writes the boy down as off duty and pays Tatsuo. Early
October: Kanbara asks the lecturer to sell him his roll and is refused. 1 October: the Shinkansen opens; Akira buys two
tickets for the *Ginga* on the 10th. 9 October, evening: Kanbara at the Hayase table, then in the yard with Tatsuo: the
roll, tomorrow, at the ceremony; and the foreman. Sumiko hears.

**10 October 1964.**

| Time | What happens | Who knows it |
|---|---|---|
| 14:00 | The opening ceremony. The city goes indoors | Everyone |
| about 14:45 | Kanbara climbs the iron stair to the dome's roof; nobody there; the cut below empty | Kanbara |
| all afternoon | Akira in the darkroom under the dome, printing slides | Akira |
| about 14:55 | Sumiko, on her break, comes up to warn Akira; finds Kanbara. Wrist; *where does he keep his film?* She tears free, leaves her glove, shoves him, runs | Sumiko, Kanbara |
| about 15:05 | Back at her lift, one glove on | Yuna's grandmother |
| 15:10 to 15:13 | The jets draw the rings. Kanbara at the parapet, watching, the glove in his fist. Tatsuo comes up in nailed boots and pushes him without a word. Kanbara falls to the lower roof below the parapet | Tatsuo (Kanbara never turned round) |
| about 15:12 | On the iron stair, Tatsuo coming down passes Akira running up to photograph the rings. Neither looks | Tatsuo |
| about 15:15 | Akira finds Kanbara dead, the darned glove in his fist | Akira |
| 15:20 to 15:50 | In the darkroom: her ticket, a pencil, *待つ*, under the base plate. He tears up his own | Akira |
| 16:00 | The police box by Hachiko. He says he pushed Kanbara, and that the glove is his, picked up in the store's lift | The detective |
| 16:15 to 16:45 | A constable at the store: every girl at her post, says the floor manager | The detective; Yuna's grandmother |
| about 17:00 | Closed, on the confession | |
| 17:10 to 17:14 | The minute. On the square between the detective and a constable; a step to the kerb at the boy's pitch; one photograph of her corner as she arrives (the twenty-ninth frame) | The detective |
| 17:15 | The boy, a hundred yen, the camera, *tell her to open it* | Tanaka |
| 17:16 | Half way across a policeman looks at him; he pushes it into her hands and runs. She is looking east, the way Akira would come from the dome; the detective loses the boy in the crowd and takes Akira away. **The girl's afterimage; the detective's** | Sumiko, Tanaka |
| 17:39 | Tatsuo, on his way to the police box, hears at Miyamasu Bridge that the lecturer has confessed, and turns round. **Tatsuo's afterimage** | Tatsuo |
| 19:00 | The lecture is cancelled | |
| 20:40 | The *Ginga* leaves | |
| next day | The papers. Sumiko believes Akira did it, for her | |

**The sixty-two years.**

| Year | |
|---|---|
| 1965 | Akira convicted of murder on his confession; twelve years. The glove is in the file as his |
| 1965 to 1976 | Sumiko silent. She never goes to him |
| 1976 | Akira out, as Hoshino |
| 1977 | He finds the boy. *Did she hear it?* *Yes.* A room in Sangenjaya; the office's darkroom from that year to 2007; the word pencilled on the old plan of her corner |
| 1977 to 2025 | Every tenth of October at sunset: Sumiko an hour at her corner, looking east; Akira one minute at the station kerb, looking at the corner, not the people; Tanaka on the stone blossom behind him. Thousands of people between. Not one of them turns round |
| 1989 | Tatsuo, dying, tells Sumiko. She looks for a Mizuno; there is none. The square is rebuilt; the statue moved and turned |
| 2001, 2003 | The planetarium closes, then the Bunka Kaikan. Hikarie (2012) stands on its site |
| 2019 | SHIBUYA SKY opens over the station |
| 10 October 2025 | Akira, ill, means to cross. Green; he steps back. His afterimage of that minute stays when he dies |
| March 2026 | He dies. Tanaka witnesses the will |
| 10 October 2026, 17:14 | Kagami, a minute late, raises a camera to her corner. It stops |
| 12 October 2026 | The kerb of 1964 is to be taken up |

## 7. Why each of them kept silent

The holes a careful reader finds in a story like this are all silences. Each has a reason in the person, and each
reason is shown to the player before it is needed.

| The question | The answer | Where the player learns it |
|---|---|---|
| Why did Akira confess, and so fast? | Her glove, with the darn he knew, in a dead man's fist; asked, she would have had to answer, and the police would reach the glove within a day | Frames 6 and 3 (*you confess that fast to keep someone else out of the room*) |
| Why did the police not follow the glove? | He said it was his; the store said every girl was at her post; it was the day of the Games, and a confession closed it | Frames 3 and 4 |
| Where was Akira when Kanbara fell? | In the darkroom, then running up the stair to photograph the rings | Frame 6; Tatsuo passed him going up (5) |
| Why did he not cross in 1964? | With two policemen beside him, crossing to her would make her his reason | Frame 6, and the summation |
| Why did the boy not deliver the sentence? | A policeman looked at a shoeshine boy running with a camera like that | Frame 6 |
| Why did Sumiko say nothing, and never go to him? | With her on the roof it was murder for a woman; without her, a quarrel over a roll of film. They would have asked her why | Frame 7 |
| Why did she never open or develop the camera? | His rule; fear of what Kanbara wanted on it; later, fear of nothing left; one picture of his unseen | Frames 6 and 7 |
| Why did Akira never look for her after 1976? | Tanaka told him she had heard it, so she had read *wait* and chosen | Frame 6 |
| Why did Tanaka not take the lie back, or tell her? | It had become his friend's peace, and he could give nothing in its place: he never saw her face | Frame 6 |
| Why, in fifty years, did they never see each other? | He stood one minute and looked at the corner; she stood an hour and looked east, the way he would come; a crowd of thousands; nobody turned round | Frames 6 and 7; the pair of frames 1 and 6 |
| Why did Tatsuo say nothing? | It would hang him, and it kept his sister's name out; Kanbara's death freed them both | Frame 5 |
| Why did Sumiko not find him after 1989? | His mother's name | Frame 6 (*Hoshino*), frame 7 |
| Why did Kanbara want the roll? | A sky photograph keeps its hour; his lamps were lit on a night the book says dark | Frame 4 |
| Why did Kanbara never know who pushed him? | He was watching the rings | Frame 4 |
| Why a photograph in the will, not a meeting? | He believed she had chosen; he recorded what the city was about to lose; the kerb goes on Monday | Prologue, frame 6 |
| Why that office? | He printed for it for thirty years, and pencilled the word on its plan | Prologue, frame 6 |
| Why does it stop tonight, and never before? | Rule 4: his afterimage stayed only when he died | Frame 6 |
| How can the girl and the old woman both have the camera? | Rule 5: the one in your hand is the afterimage of the one in her bag | Frames 1 and 7; the last card |

## 8. The case, frame by frame

**The shape.** A detective story is cut by its questions, not by a quota: the reader stays for as long as each answer
opens a worse question, and is let go once, at the end. So the case is **one episode, played in one go**: one evening
that runs in real time from 17:14 into the night, seven frames, about thirty-five to forty-five minutes, and one card at
the end with the whole roll on it. The seven frames are the clock of the case: the counter goes down, and there is no
eighth.

It has the movements a classical mystery has:

- **A false solution at the midpoint** (frame 3): the glove points at Sumiko herself.
- **A liar broken by evidence** (frame 5): Tatsuo cross-examined, his own statements against the roll.
- **A witness who trusts only what he is shown** (frame 6): Mr Tanaka and his pitch.
- **The challenge to the reader** (frame 7): the living Sumiko asks three questions, each answered with a name (one of
  the case's people, from all of them) and then the print (or the pair of prints) that proves it, with the roll and the
  file open to the player from inside the question. A right name on the wrong print is not an answer. It is never lost:
  a wrong answer is answered and written against the player in the file, and the third on one question she answers
  herself (section 12, "The first play, from what players did"). The second is the title's own question, and its answer is the one inference nobody
  says aloud: whom Akira was keeping out of it. The player says it to her face.
- **The last reveal** (frame 7, and the card): she is alive; the camera was hers all along; the word.

| # | Hour | Where, and the picture | The living | Who moves in the Stop | What is learned | What the player does | It ends on |
|---|---|---|---|---|---|---|---|
| 1 | 17:14 | Her corner, north-west of the Scramble: the board for the planetarium's lecture | The old woman at the kerb (her voice: *You came late*) | Sumiko, 22 | The promise, the night train, the family's match, a boy who brought the camera | Takes the office's picture, and the world stops on it; takes the board; says what they will tell the office | *Something stopped him. Find out what* |
| 2 | 17:19 | The station kerb, from the old man's stone cherry blossom: the boy's empty pitch, a hundred yen under his tin | Shun reads the camera; the rule of afterimages; the old man on the blossom | Nobody | The roll (thirty gone, six left); it loads from below | Finds the blossom from Shun's words | *A boy ran from his pitch, thirty steps from a police box* |
| 3 | 17:24 | Hachiko, and the police box's red lamp | (the old man watches) | The detective | The confession, the suit, the glove claimed, the store's word, the minute, the camera given away | Tells the truth to a detective; then says *it was her*, or will not | *The roof can only be seen from above* |
| 4 | 17:31 | SHIBUYA SKY: down on to the dome inside Hikarie | Yuna: one glove; the police at the store | Kanbara | The roll's danger; the match; she left him alive; the cut empty at three; boots on the stair while he watched the rings | Finds the place at the glass; names the boots, or will not | *Kanbara's works: the river* |
| 5 | 17:39 | The tower's foot: the river open, and the works' board | (a message from the sister) | Tatsuo | The alibi, broken by the roof; Kudo Masao; the threat; the glove; the lecturer on the stair; the turn back | Shows Tatsuo what the roof saw; finds where the water ran | *What did the lecturer find at the top?* |
| 6 | 17:46 | His kerb, through a long lens: her corner as he saw it | Mr Tanaka: the sentence, the lie, Hoshino, the bathhouse, the minute a year, the will | Akira, of 2025 | The darkroom, the darn, the minute, the word *wait* | Shows Tanaka his pitch; finds his kerb from the roll | *Carry it over to her* |
| 7 | 17:53, rain | The corner that sees both kerbs | Sumiko, 84: *it is in my bag*; the three questions; *looking east* | The girl and Akira | Everything, from the player | Names each answer and proves it; finds the corner that sees both kerbs; holds them in the frame while every light turns green and they walk to the middle; takes the last frame as they meet | She crosses |

**How each place is reasoned to.** No place is given by a line saying where to walk; each follows from the frame before.
The board at her corner names the planetarium and Mizuno (1). A name on a camera goes to the shop where old cameras sit among the clothes, and Shun's
grandfather's saying and the old man on the blossom send you back out to stand where the man stood (2). A boy who ran
from a pitch thirty steps from a police box was seen from it (3). The planetarium's roof is gone; it can be seen only
from above (4). Kanbara's works were the river at the tower's foot (5). The old man on the blossom has been watching the
camera all evening (6). The camera goes across the road to her (7).

**The hints.** Every place but the first is found, not shown, and a hint is the player's to ask for: three to a place,
each saying more (a word that narrows it; the dog going there and sitting; the light). The words of each first hint
narrow by the story's own logic, never by a compass: frame 2's is the four blossoms and the old man standing on his;
frame 4's is the glass beside Kanbara, where he looks; frame 5's is where the street opens the way the water ran;
frame 6's is the kerb the roll shows; frame 7's is *not the middle, and not either of their kerbs*. A wrong answer to a
question is itself a hint, pointing at the print to look at again (*Think of the roof. The man there told you what came
up the stair behind him*).

**The player's word decides what comes after.** What the player commits to is kept and answered:

| Where | What the player does | What answers it |
|---|---|---|
| 1, after the print | says what they will tell the office was on the kerb: *a woman, waiting*, or *nothing* | Sumiko, at once; the office, over the walk to frame 2, with the picture; the office again on the roof (5's flight); the file, and the last card |
| 3, the police box | says who they are to a detective of 1964, from three answers laid out in a new order each time the frame is taken up. The truth opens him; either lie is seen through, and is not on the table the next time | **failure**: a card that says what it cost (a line in the file against the player, a minute of the Stop), and he asks again where he stood: nothing is played twice (issue 93, below) |
| 3, after the print | says the false solution aloud (*it was her*), or will not on a glove alone | Kanbara on the roof answers the one who accused her (*You have the girl's name in your mouth*); the file strikes the line through; the last card remembers it |
| 4, after the print | names whose boots: the lecturer's, a man's from the works, or not yet | Tatsuo answers the one who named the lecturer (*All Tokyo will, by morning*), and the file strikes it |
| 5, Tatsuo | picks the one of his four statements the roll will not let stand, and the print that breaks it (`press`, `lie`, `frame`); a true statement pressed is answered as true and is struck off for the next try, as is a print that was not it. After the first wrong one the roll says where to look (`help`). Two wrong and he knows a guess | failure, as above: the card has the roll at hand, and he is pressed again |
| 6, Mr Tanaka | shows him his pitch; a print that was not it is struck off, and after the first wrong one the roll says where to look (`help`). Two wrong and he turns to go | failure, as above: he looks again |
| 3, after the print | the detective waits for her name; thirty seconds of silence is an answer too (`wait_s`, `silent`) | as *not yet*, and the file says the player said nothing |
| 7, Sumiko's three questions | names one of the case's seven people for each (`who`, the episode's `people`), then shows the print or the pair that proves it (`proof`); the roll and the file open from inside the question (`atHand`). Where every print that proves one was spent, she asks it by name alone (`lost_q`). Then the player says the sentence the boy never said | never a failure: a wrong answer is answered for what was named or shown and written in the file, struck through; the second also says more and marks the print on the roll (`wrong2`); the third, she says it herself (`told`). The last card counts both |
| 2 to 6, the camera | the release pressed twice from the wrong place asks, once, whether to **spend the frame** (a card over the finder, the hand on *Keep the frame*; the release is not an answer to it, so a double tap on a phone spends nothing); spent, it is a print of tonight and nothing under it | whoever would have answered to that print says something else: without the roof's frame Tatsuo confesses nothing, and the drowned boy is never named. The last card lists what the evening did not show |

## 9. Fair play: every clue, and where it is first shown

| What the player must be able to work out | Shown first | Needed |
|---|---|---|
| Sumiko is alive: the old woman at the kerb | The office's picture (1): she stands in it, and the office says so (*an old lady… with a handbag*); the opening; *You came late* in an old woman's voice under no name in the first Stop; the overture's *one woman has waited at this corner*; she turns in the sixth Stop; *She has held that camera for sixty-two years* (6) | 7 |
| An afterimage need not be dead | Shun's grandfather (2) | 7 |
| An afterimage cannot see past its place, or a print | The girl (1); Kanbara asks whether the dome is there (4); Tatsuo is told (5); Akira (6) | 5, 7 |
| Sumiko ran a lift, and had one glove at 17:14 | The girl (1): *straight from the lift at the store, one glove on*; Yuna (4) | 3 |
| Kanbara was the man her family meant her to marry | The girl (1): *a man on my brother's works*; Kanbara (4): *my intended*; Tatsuo (5): *my sister's intended* | 7 (*for me*) |
| The lecture was his, and he meant to be back for it | The board (1), again from his kerb (6) | 6 |
| They were leaving that night, and he had her ticket | The girl (1): the *Ginga*, both tickets | The last card |
| The camera came across with a boy | The girl (1); the empty pitch (2); the detective (3) | 6, 7 |
| Kanbara wanted the roll, and why | Kanbara (4): a sky photograph keeps its hour; a night in September | 5 |
| The time of the fall | Kanbara: the rings being drawn (4) | 5 |
| The lecturer did not wear his boots that afternoon | The detective (3): *in his lecture suit*; Kanbara (4): the lecturer wore them *at night* | 4 (whose boots) |
| The cut was empty at three | Kanbara (4), from the parapet; the pair of frames 4 and 5 | 5 (Tatsuo's alibi) |
| Who came up the stair, and in what order | Kanbara: nailed boots, after she ran (4); Tatsuo: *I passed the lecturer going up* (5) | 7, question 1 |
| The glove was lost before the fall | Kanbara: *I was still on my feet* (4); Yuna's grandmother saw her come back with one glove (4) | 7, question 2 |
| Why Akira believed it was her | The darn in blue thread (6), the glove (3) | 7, question 2 |
| The camera opens from below | The base plate (1); Shun: *the whole plate comes off* (2) | 6, the last card |
| Why she never opened it | Akira: *light kills what is inside* (6) | 7, the last card |
| Akira lived, and where, and under what name | *Hoshino* on the job sheet and in the office's call (the prologue); Tanaka (6) | 6 |
| Who hired you, and the word on the plan | The office (prologue): *a Mr Hoshino, who printed for us*; *待つ* on the plan | 6, the last card |
| He came, and did not cross | The detective (3) | 6, 7 |
| Why tonight | Tanaka (6): *Last year he said he would cross at last… He went in March* | 7 |
| The crossing was not a scramble in 1964 | Said as the world runs on after the last frame (7) | 7 |

## 10. How it is told

### Who you are, to look at

Kagami photographs streets for a living and takes an office's jobs (a kerb as it stands
before works); about thirty; late, and out on a job whenever the sister rings (section 5): the man who would not cross, sixty
years on, in someone else. Played as a woman or a man (`blender/build_people.py` `CHARACTERS`), chosen on the title before the story begins (below).
For most of the evening the player sees Kagami's back, at the chase camera's distance, in a crowd of thousands at
dusk; the face comes only in a conversation's reverse shot. So the figure is made to be read by its outline, its
colours and what it carries before its face, and to look like Tokyo in October:

- **Camel over black.** The colours of a trench coat and a black turtleneck, the detective's and the artist's, in
  what a Japanese photographer of thirty wears to work: a relaxed cut, clean lines, nothing printed on it, no more
  than four colours, shoes to walk an evening in, and the clean look (清潔感) a Tokyo eye reads first. She wears a
  camel double-breasted jacket, which reads as a short trench, over a plain black turtleneck, black wide trousers and
  flats; he a camel chore jacket over a black shirt open on a black T-shirt, black denim and dark brown shoes. Camel
  stands out of a crowd in black and grey suits and against the blue of the hour without competing with the amber of
  the marks; none of it is a colour the 1964 afterimages wear. (The first pass, a beige jacket over a striped knit and
  an ecru shirt, read as an office on a Friday, not as someone who looks into things.)
- **The trade, at a glance.** A black digital SLR round the neck on a black strap, resting on the chest, its lens
  tipped down by its weight: the commonest picture there is of someone who photographs for a living. It is Kagami's
  own working camera (the job sheet's photograph is taken with it), not the one of 1964, which is only ever seen
  through. It hangs where the arms do not swing; a camera bag on the hip, tried first, was in the hand's way at every
  step. Modelled with the body (`neck_camera`): the strap round the back of the neck on the collar and over the
  collarbones, kept off the cloth, and the camera riding on the chest. Long hair lies over the strap, as it does on
  anyone: the strap is laid on the collar under the hair (the hair cards, and the hair that is part of the head's own
  mesh and falls down the back), and comes out beside it on each shoulder. It was once laid on the outermost surface
  there, which is the hair, and read from behind as a black band across it; `tools/strap_shot.js` looks at it from
  behind, standing, walking and running, and fails when the hair does not cover it.
- **His camera round the neck.** From the first frame's photograph, once Sumiko has given it, Akira's camera of 1964
  hangs round Kagami's neck in place of their own, which they put away with its strap (the frame's goal says so): flat
  on the chest, nearly level, as a light camera hangs, on a thin brown leather strap of its own. A 35 mm rangefinder
  of that time in no maker's shape, black leatherette under a chrome top plate with the finder's three windows, a lens
  of chrome and black rings, the speed dial, the release, the advance lever and the rewind knob (`web/game/people.js`
  `camera1964`, made in the page and rested where `blender/build_people.py` `neck_camera` found the coat, its strap
  built there with the body's). The object of the
  case is in every picture of the one who carries it; when the case is closed it is hers again, and Kagami's own is
  back round the neck. Not in the free game. Carried in the hand first, it went into the thigh at the side, or leaned
  into the coat held out in front; hung at the ends of the other camera's strap, it stood in the air off the chest. `tools/story_play.js` fails a
  frame whose photograph is taken without it, and a last card with it still round the neck.
- **A Japanese face nobody else in the story wears.** Rocketbox's faces (Female_Adult_03's, with her own black
  hair, long, which the camera's strap goes under; Male_Adult_10's) on bodies that are in neither the crowd's cast
  nor the story's. Yuna, who had the woman's face, now has her own (Sports_Female_02's), so the two are not twins at the
  lift.

**Who you play is chosen before the story begins.** The choice was only in the pause menu, which a player opens
after the story has begun, if at all: nearly everyone played the woman without knowing there was a choice. What the
games that have one lead played as either sex do: a historical open world (2018) asks right after New Game, the two
leads side by side at full length, and the choice is final; its sequel (2020) asks there too, and lets it be changed at
any time after; role-playing games from 2007 to 2023 open a full character
creator at that moment, which a fixed person like Kagami does not need; a monster-collecting game (1996) asks inside the fiction, in its
first scene. Adopted: the first one's moment and its sequel's freedom, in the story's own interface. On the title, over its one
button, two portraits of Kagami filmed in the game at the same kerb, light and lens (`tools/views/kagami.json`,
`tools/key_shot.js` `who`), so that the choice is between the two people and nothing else. The first time nothing is
chosen for the player, not even a cursor resting on one (as that historical open world's does, with a press to confirm): the title says
*Choose one to begin*, the button is dimmed, and every way on from the title (the button, Enter, a tap, a pad's A,
Continue, the evening again, a frame of a closed case gone back into) asks instead (*Choose who you play, then
begin*), until one is chosen. The arrows or the d-pad move between the two; after that the choice stands, marked on
the title and in the menu, and either can change it, so no warning that it is final is needed. The story's words never needed it: Kagami is a surname and *you*. `tools/title_who.js` plays the
first visit by mouse or touch and fails a first press that begins without asking. Nothing of those games' look is used.
(Since *The title, as a game opens*, below, the two portraits stand on a screen of their own, which comes up the first
time a way in is taken.)

### The title, as a game opens (November 2026)

The owner asked for the opening to be rebuilt as a AAA game's is, to stun at a glance, with who you play on a screen of
its own and a short life of the character. The old title put everything on one card at the foot of the frame: the
evening, the name, its line, two thumbnail portraits, two or three ways in and a closed case's seven frames, all at
once, all the size of a card. Worked from first principles rather than from any one game's look:

- **What a title is for, in order.** To make the promise before a word is read: this place, this hour, this mood (a
  crossing at dusk and the people in it). To get the one press a browser waits for before it plays a sound, so the
  score can come in. And to ask what has to be asked, each thing at the moment it has to be, not before.
- **Attention is one thing at a time.** Everything on a screen competes with everything else on it, so a screen asks
  one question: the press, *are you here?*; the menu, *which way in?*; who you play, *who are you?*; the walk's step,
  *when?* The old card asked three of them at once.
- **The image makes the promise, not the type.** The press is the living street at the blue hour with only the name
  over it: the frame letterboxed, which is how a film says *a story begins*; the name arriving rather than being there
  (its letters close in out of a blur); the line under it; the prompt last, breathing, so the eye has time for the
  picture before it is asked for anything.
- **Continuity says it is one world.** Pressed, the bars draw back and the name flies to the menu's corner instead of
  cutting to another screen (`game.js` `lockupFlip`): the film becomes the game.
- **Ask at the moment of commitment, and big enough to see.** Who you play comes up the first time a way in is taken,
  as a game with one lead played as either asks after New Game, and that way in goes on once Kagami is chosen and
  confirmed. The choice is between two people, so they are shown as people: the two portraits at the screen's height,
  side by side, the hand on one bringing it forward and the other stepping back into the dusk, filmed in the game from
  mid-thigh up with the lens a little below the eyes, as a film's portrait of its lead is taken (`tools/views/kagami.json`).
- **A life that sells the character without spending the story.** Beside them the file on Kagami (`city.json`
  `story.card.who`): the name in its two scripts, about thirty, the trade (streets for a living, a small office's jobs),
  tonight (Shibuya, 10 October, 17:14, a kerb at the Scramble, a minute late), what each of the two wears and what both
  carry, and the name's meaning (*鏡: a mirror; the office uses no other name*). Only what anyone who met Kagami tonight
  could know: the mother, the sister and the camera of 1964 are the story's to tell. One line withholds instead (*out on
  a job, whenever anyone rings*), a question the evening answers.
- **Every hand, the same paths.** Keys, mouse, touch and a pad move through the same screens: any key, a tap or a pad's
  button passes the press; up and down, the d-pad or the pointer move along the menu; left and right choose on who you
  play; Enter or A presses; Esc or B goes back one screen (the step to the menu, who you play to the menu, the menu to
  the press). A pad's press asks who you play as a click does (`pad.js` `pressing`).
- **A player who has been here before is not asked again.** The choice stands, named under the menu's list (*Playing as
  Kagami, a man · Change*), and the press is one key.

What the games that do this well do, and what was taken. Open-world action games of 2019 and 2020 open on
their world alive behind the name and one prompt to press, nothing else; a story-driven action game (2020) keeps its menu a
short list of type over a live scene. A historical open world (2018) shows its two leads side by side at full length
right after New Game. A space role-playing game (2010) introduces each of its people by a dossier: a picture beside a short file.
Adopted: the live world with only the name and a prompt; the menu as a list over the scene; the two leads side by
side at the moment of New Game; a dossier beside the picture; and the film's letterbox at the start, drawn back as play
begins. Nothing of those games' look, words or assets is used; the screens are the story's own (its viewfinder's type,
the sodium amber of a street lamp against the blue hour, `story.css` "the title in three screens").

**A mark for each screen (November 2026).** The owner asked why the street behind the menu was the same as behind the
press, and how a AAA game would do it. It was the same shot: the press's camera went on under the menu, and only the type
changed, so the press got no answer from the world, and the menu's name and list stood over the brightest thing in the
frame, the screens the press had centred. The owner remembered other games with the options on the left, details on the
right and a dark background, and asked for that to be weighed critically against a better design if there was one.

- *What was found.* A GDC 2023 talk on a mythological action game's interface: while the menus are
  navigated "the camera zooms in or pulls back" with the menu or item, so the player knows where to look; the hero was moved
  to the side of the frame because the earlier game's menus covered him, and buttons not being chosen were hidden to give
  him room. A story-driven action game's menu scene follows the story's progress (the fog-bound boat, the beach after the
  end; a later patch fixed a scene that "may not correctly match" progress). A fantasy role-playing game's menu is a scene
  that its New Game sets off. Microsoft's Xbox Accessibility Guideline 114: every screen under the menu keeps a way back.
- *The press is a promise, the menu a place to read.* Two jobs, so two frames. The press stays centred and low, looking
  up past the screens. Pressed, as the score comes in, the camera stands up, steps back and steps aside (`game.js`
  `MARK`: 1.4 m up, 6 m back, 4 m to the left) and turns so that the screens go to the frame's upper right third, and
  the crossing and its crowd come into the frame: the subject moved aside for the list, as that talk's hero was. Upright on a phone
  the frame is a third as wide and the tower fills it, so the camera goes 2.2 m up and 10 m back and the tower's crown
  and screens stand at the top, over the list. (Further back on a desktop, 10 m, a street lamp came into the left of
  the frame and through the name; 3 m back, the tower's crown was cut by the frame's top.)
  The screens behind the menu (who you play, the story, options) take it 2 m further in, and Back brings it out again,
  the talk's zoom by depth. Each move is two critically damped springs in a row, so it sets off and settles gently and a
  press made mid-move turns it round without a jolt; reduced motion cuts. The crane down to your shoulder starts from
  wherever the mark has left the camera (`craneIn` reads `titleLook`), so setting out is one move.
- *Left list, right details, dark: where each belongs.* A details panel earns its place where there is something to
  compare before choosing: saves, chapters, modes, difficulty. The menu has three ways in, each row already carries its
  word on itself (*No story · any hour, any sky*), and a panel on the right would cover the screens the camera has just
  put there, which is what the street is for. So the list stays on the left, alone; where a choice does need a picture and
  a file, the screen behind it has them in the same two halves (the story: the episode's key art beside its roll; who you
  play: the two portraits beside the file). Dark goes where reading is: a scrim from the left behind the list (upright,
  from the foot), fading in with the move (`story.css` "the menu's scrim"), the right of the frame left as the living
  street; the screens behind the menu, where reading is the whole task, darker still. A dark menu over the whole frame
  would spend the one thing the title has that type does not.
- *Considered, not done.* The camera turning to what the hand is on (the crossing for the walk, the kerb for the story):
  a move for every press of a key is motion that says nothing; the camera answers decisions, not the cursor. The menu's
  street following the story's progress, as that story-driven action game's does: once there is more than one episode.

Design only: nothing of those games' look, words or code is used. Checked by `tools/title_marks.js` (each screen's
frame, the move settling without overshoot, Back undoing it, and no jump where the crane takes over).

**The menu, by what this browser has done (November 2026).** The owner asked for the choices after the press (the walk
or the story, continuing a case, the evening again) to be thought through as a AAA game's menu is. From first principles:
a player arrives at the menu in one of a few states, and the menu's first row is the thing that player most likely came
back to do; everything else is one row each, in the same order every time, so the hand learns it.

- **Nothing played yet:** *Walk Shibuya* (first, while the episodes are being finished: the owner's word), *The story*,
  *Options*.
- **A case going:** *Continue* first, with the last photograph taken in that case at the end of its row and the frame it
  takes up at (*You came late · frame 3 of 7 · 17:19*), as a game's menu puts its last save first with a
  picture of where it was left; then the walk, the story, the options. (A case going is a story the player has already
  chosen, so the walk's place at the top, which keeps a newcomer out of an unfinished episode, does not apply to it.)
- **A case closed:** the story's row says so, and its screen offers every frame again.

*The story* opens a screen of its own, as a game's chapter select does, rather than starting at once: the episode as a
card (its picture, `key-1`, its number, name and evening laid on it, its line from `city.json` `episodes[].line`); how far
this browser has got, said in words (*In progress · 2 of 7 frames taken · the last at 17:19*) and shown on the roll, a cell
a frame with the player's own photograph in each one taken and the next one outlined; and the ways in: *Begin*,
*Continue* or *Play it again*, and *Start the evening again* while a case is going. This page is the choice: Continue, or
the evening again with what it replaces said on its own row (*From 17:14 · replaces the case so far, its 2 frames*), and
pressing it begins the evening; nothing asks again (the owner, 28 November 2026: a choice the player has just made
explicitly is not asked a second time; it asked *Keep the case* after it before). Back, Esc or B leaves it untouched. A
closed case's cells are each a way back into that frame.

*Options* is the few settings that matter before play, on a screen of their own: the sound, the crowd and the traffic, the
frame rate. They are the pause menu's own controls, lent to the screen while it is up and given back as it goes
(`game.js` `optsLend`), so each has one home, one handler and one state; the rest (the hour, the sky) belong to play and
stay in the pause menu. Every screen has its Back at the top left and on Esc or B, and the hand comes back to the row that
opened it. Who you play, asked from the story's screen, returns to it.

*Credits* is the last row under the title's Options, and is also in the pause menu and on the story's last card (the
owner's decision, 22 November 2026, issue 186: the title's menu holds the ways in and nothing a player does not go to
there; the credits stay reachable in two presses, as the data's licences and the measurements' switch ask): one screen in the title's
look (`web/credits.js`, `web/credits.css`) that lies over whatever was up and gives it back on Back, Esc or B. It leads
with the credit lines the map's data asks for (OpenStreetMap, Overture, PLATEAU, Tokyo's ortho photographs, GSI), then
the map's sources as the pipeline wrote them (`scene.json` `sources`), the third-party works the page ships with their
licences (`web/credits.json`), what was made for the story, what the page measures and why with its switch, and the
build's version. A game's credits scroll past; these are read, so they are a page that scrolls under the reader's hand.

Taken from story games of that kind (the story-driven third-person action games among them): Continue first when there is
something to continue, a chapter select opened from the menu with each chapter named and its progress shown, and a
question before a new game overwrites a save. Nothing of their look or words is used.

It was, until November 2026, a surveyor of the old map: a construction worker's hard hat, hi-vis vest, gloves and
radio, a fair-haired woman or a dark-skinned man. That is a figure from a building site, not a person in this story.
What Rocketbox's faces cannot do in a close shot (no blendshapes, no mouth) waits on issue 12, with everyone's.

**Every frame is a place worth photographing.** The camera raised is the lens's own view, from the
eye, with the wheel as the lens's ring (a long lens to a wide one). Each frame asks for a picture
a visitor to Shibuya would want anyway, and the clue is in it.

**Raising the camera** (game.js, the finder's view; story.js `raise`, `subject`). For a while the lens's view was read
every frame off the view behind you, so everything that moves that view moved the lens: its turn round you in the Stop,
its swing round behind a walk, its ease towards the goal, its lift over a wall. It came up drifting, and wherever that
view had been pitched (a player saw a wall's upper floors, and no lamp). Now, as the photography games and the aim of
third-person games do it:
- the lens has an aim of its own, from your eye (taken at your feet, 1.56 m up, eased over steps, never the animated
  head), and moves only with your hand: no sway, no breathing, no drift (Xbox accessibility guideline 117; a story-driven
  action game's camera sway is an option to turn off; mouse smoothing and camera moves the player did not make are listed
  causes of motion sickness, Game Accessibility Guidelines);
- it comes up in 0.28 s (a shooter's aim is 0.25 to 0.38 s), the view swinging from where it was to the eye and you no
  longer drawn once it is at your face; onto the thing the frame is of, at its height, when that is within 100 degrees of
  where you were looking, a turn onto it taking a quarter second more for each quarter turn so that it is never a
  whip; behind you, the view is not spun round, and the arrow on the frame lines points to it (a camera-ghost horror game's filament
  points the way to a ghost; aim assists snap only to what is near the aim);
- it comes up at an eye's own angle, 40 degrees (a 35 mm lens), and the ring then turns to the frame's own lens
  (`task.lens`) in about a second, as a hand would (a camera-ghost horror game's camera comes up at a neutral lens; zoom is the
  player's, by the wheel);
- the hand turns a long lens less, by the ratio of its angle to the eye's (Rainbow Six Siege scales its aim so); the
  walk with the camera up is a walk;
- lowered, the view behind you comes back from the eye in 0.22 s looking where the lens looked.
`tools/story_play.js` raises it in every frame from 63 degrees off the thing with the view pitched down: the thing must
be in the picture and the lens still to within 0.15 degrees a frame with no hand on it.

**How a frame plays** (four to six minutes): a line on screen says where to go and a light stands
there; one of the living, if the frame has one, says their piece when you reach them; near the
place the world stops; whoever still moves is found and heard; the standpoint is found, the camera
comes up, the subject is framed, and the picture is taken; a few lines on what the print shows; the
world runs on, and the next line is already on screen. A Stop that runs out costs only the minute:
the world runs, and stops again when you come back. A page closed mid-case opens at the same frame.

**The opening** (twenty seconds): Shibuya from the air after sunset with every window and screen
lit, the city that never sleeps; down to the kerb; the crossing from above under the place and the hour (渋谷 ·
Shibuya · 10 October · 17:14); the lights change. The story's name falls later, once (*The title, once*, below).

**The Stop has to be seen to be believed.** A street that merely stands still looks like a
photograph of a street. What the best held moments on screen have in common (the camera moving
through hanging debris in *The Matrix*, the kitchen in *X-Men: Days of Future Past*, time stopped in
a stealth game, the frozen storm in a time-rewind adventure, the stutters of a time-bending shooter) is evidence
of motion interrupted, at every depth, that the viewer then moves through. So (`web/game/stopfx.js`):

- time is braked, not cut: the world slows to nothing over most of a second, and a tone falls away
  with it; it runs up again faster than it stopped;
- a ring runs out along the ground from where you stand: the moment has an edge. It runs over the floor a walker
  stands on, up a kerb and off a footway, and ends where that floor ends (`stopfx.js` laid, issue 136);
- what was falling or flying hangs where it was (modelled, `blender/build_stop.py`, since a player
  walks up to them): ginkgo and zelkova leaves and handbills at the height of a
  face, a flock of pigeons half way off the pavement with their wings wherever the beat left them,
  a splash of water caught as a crown of beads, dust in the air lit by the screens;
- in the rain of the last frame, the rain itself: thousands of beads hanging, which stand aside
  as you walk through them;
- the first time, the view turns once round you through all of it, with nothing written over it;
- when time is let go, everything that hung falls.

**Between places, the city is shown.** A frame can be reached by air (`flight` on the frame: an overture's
spec played by `web/game/overture.js`, with the helicopter as its guide). The helicopter is seen before it is
flown: it stands parked on the roof's pad through frame 4, starts up (its rotor turning over, heard) as that
frame's picture is taken, and once what is said on the roof has been said the office rings, in the voice of its
first call, and says why: the kerb was the job and the light is going, the queue for the lifts down is half an hour
at sunset (the hour the roof is busiest), and its own helicopter is up there on the pad for tonight's pictures from
the air; the pilot will set you down by the station first (`flight.board.call`). A helicopter nobody explained was a
convenience; the hour running out is the story's own clock. Then the goal is to get in; the dog leads to it, and E
beside it puts you in at once (`flight.board`; story ctx `board`). Space, Enter or Esc ends the flight at once, on the
ground; you are in it until it is down, and get out by its door; it lifts off again and goes. If its model has not come
yet (a case taken up again at this frame), the film waits a few seconds for it rather than fly the plain stand-in.

**The flight, as an aerial unit would shoot it.** For a while it was three shots, the middle one a chase camera locked
behind the helicopter along its path through a loop of 270 degrees: the city whipped round the frame at every turn, the
cuts reversed the way it crossed the screen, and its nose was set from the step since the last frame, so on an uneven
frame rate it shook and in a hover it turned this way and that. Now it is one flight and seven shots that cover it:

- *One flight.* The helicopter's way is the film's own path (`flight.path`: points with their times, a cubic in time
  through them), the same through every cut; the shots only choose where to watch it from. It lifts off the pad, hangs,
  dips its nose and goes off the roof's edge to the west-north-west, over the crossing heading north, and round the
  station in one turn to the right of 72 m radius at 21 m/s (a bank of 32 degrees, which the turn needs), and comes
  down from the north into a hover over its spot, turns its door to you and settles. Every way it sits is read off the
  path in the film's time (game.js story ctx `film`): nose along the way it goes, a few degrees down at a cruise, up
  about ten as it flares into the hover, banked by what the turn needs, a pedal turn at 29 degrees a second at most.
- *One side of the line.* Every camera is on its right, the inside of the turn, so it crosses every frame left to right
  and banks towards the lens (the 180-degree rule; a cut that changes the angle by less than 30 degrees is a jump).
- *The seven shots* (`tools/flight_frames.py` draws them as a storyboard without a browser, on a desktop and a phone,
  and checks every camera against the map's buildings: never in one, and none between it and the helicopter):
  1. `lift` — locked off low on the roof behind it; the lens pans with it once it moves, as it goes over the edge.
  2. `depart` — air to air: the camera ship off its right rear quarter, swinging out to its side, a 50 mm lens. The
     ship flies the way the helicopter has been going over the last second (an average, `escort` in overture.js), so a
     turn never whips it round, and it looks where the helicopter will be a third of a second on, at its height: room
     ahead of it in the frame.
  3. `scramble` — the reveal, high to the east of the crossing looking down on it as it passes over heading north,
     small in the frame, the crossing filling it: "one thing, breathing in and out".
  4. `orbit` — inside its turn, from over the crossing: it goes round the station banked towards us, the lit tracks
     wheeling behind it, the lens drawn in as it goes away; under ten degrees a second of pan.
  5. `home` — from a roof to the west, on its right: it comes down out of the lit towers to the north towards its spot,
     the lens panning down with it. (A camera ship flying with it here was down among the towers by the station, a
     sign or a wall filling the frame behind it.)
  6. `land` — locked off on the ground as it comes down into the frame, turns its door to your spot and settles.
  7. `foot` — a step nearer as you get out, the dog at your heels.
- *A phone held upright* keeps most of each frame's width: an overture's lens is opened until the picture is 0.8 as
  wide as a 3:2 one (at most 90 degrees). At the vertical angle alone a phone saw a third of the width a desktop saw.

What was taken, and from where (design guidance only; no code or pictures copied): camera ships hold one side and fly
the turn with the subject or inside it, rear quarter for an approach (Plane & Pilot and AOPA on air-to-air shoots; the
Blue Angels' aerial DPs, Motion Picture Association, 2024; Fujinon on Top Gun: Maverick's 20-120 and 85-300 mm zooms);
a pan no faster than a frame's width in about seven seconds (RED, panning speed); screen direction and cutting on the
action (Videomaker; the 180-degree rule); shots of three to five seconds and more for a calm sequence (Bordwell,
Intensified Continuity); a camera that turns at a bounded rate, looks ahead of what moves and is never rolled
(Haigh-Hutchinson, GDC 2005; Nesky, 50 Game Camera Mistakes, GDC 2014); a fixed camera locked on the aircraft for
what turns further than a follow can (a flight simulator's drone camera); and the helicopter's own way of flying,
its takeoff, flare and pedal turn (FAA Helicopter Flying Handbook; copters.com; Transport Canada TP 4818). Its way is
checked against the map's own buildings (`tools/flight_clear.py`, which reads the path), how it sits frame by frame and
where it sets you and the dog down by `tools/heli_flight.js` (its tail once shook on an uneven frame rate, and you and
the dog were set down inside its cabin), and its hull is solid to you, the dog, a car and the camera.
A case taken up again at frame 5, on the street, has the flight alone.

For a day the way down was the air's own view with no helicopter in it, begun two seconds after the roof's
picture: the line on the roof still promised the helicopter, what was said there was lost under the film (a film
shows none of the street's words), and the player was on the street with no way down seen. Out, for that reason.

And a frame can be reached by car (`ride` on the frame): one is sent for you, the goal is the car until you are in
it, E beside it is the seat at once (no walk round to the kerb's door), it drives the real streets with the traffic
and the lights at 1.6 times the limit (`STORY_PACE` in `web/game/game.js`: at the limit the way back to Hachiko
was minutes of dark street between two frames), F skips the rest (the line under the goal says so while you ride),
and held still six seconds at a red or in the queue to one (`STORY_HELD`) it goes on to where it sets you down as F
takes it: the queue to the Scramble's arm under the viaduct waits out the walk and the other roads' turns, and one
way back stood still 75 s of 127. A skip (F, or that cut) holds the car where it is while the view goes up, sets it
down short of its stop where nobody stands in it, and lets it drive in under the view coming down: set down on the
stop itself by Hachiko, it landed on the people crossing there. Where nobody stands is judged where the car's body will
stand (`clearAt`: pulled in to the kerb, metres off its way's line), against the crowd, the NPCs, you and the dog; judged
on the line, it was set down on five people waiting by Hachiko (#50). A ride coming for you that hops on out of sight
is put down by the same test. The frame goes on where it sets you down, or where you walk to
(`tools/story_ride.js` takes it; `tools/ride_people.js` times it).

**The car always comes, or the frame goes on on foot (issue 97).** In three runs of the checks the car sent for you
stood in view and never came: 6.2 m inside the car ahead, giving way to a car across its nose at 0.6 m, waiting at a
line for a junction to clear. One cause was under all three. Out of the player's sight a ride drives through the
traffic, and a car coming for you, on the move, is driven into by it (it is `soft` to the traffic, so that it comes in
good time), so it could come into sight inside a car, or be stopped in one. From then on neither moved: the ride never
steps further into a car, the traffic never into a ride, the car in its box kept the junction from clearing, and the
three reasons took turns, each setting the others' clocks back (`held` at a line, the 8 s and 12 s creeps on a car
across), so nothing that counted seconds ran out. The hop that moves a late car on is for out of view only. Now
(`rides.js` `driverStep`):

- seen again, a ride goes on as it went unseen until it is clear of every car (`thru`), and only then reads the traffic;
- coming for you and 20 s without 3 m gained (`COME_STILL`, counted by `stillT`, which no change of reason sets back),
  it goes on so too, lights and all, for 10 m and until it is clear: late through a knot, never not at all. A red
  light, a walk and people on its way are waited out for 75 s first (`COME_WAIT`); people are never driven into, nor a
  scramble's walk;
- and whatever the traffic does, the story has its own bound: a car that has not pulled in within a minute and a half
  (`ride.wait_s`, 90) is sent on its way, the frame says *The car is held up · on foot, then*, and the goal is the
  frame's own, as for whoever chose to walk (`story.js`, the ride beat).

`tools/ride_come.js` sends for the car again and again and prints what each stood for; `FORCE=overlap` puts it inside a
car of the traffic on its way, in sight, and `FORCE=hold` holds it for good, which the story's bound must end.

**What is in the air is there before it stops.** Leaves come off the street's trees all evening, a page of an old
newspaper goes by, a flock of pigeons passes over every quarter minute; the Stop holds them where they are and
adds only the ring, the tone and, in rain, the rain. Nothing appears at the moment of the Stop.

**The camera sees 1964.** With the camera raised, inside the finder's bright lines a thing of that year stands where
it stood, drawn over tonight like a second exposure on the frame (`web/game/past.js`; models by
`blender/build_past.py`; what each is drawn from, and the look: docs/PAST.md); outside the lines there is only tonight. The photograph is of that thing: the goal is to
find it in the finder, and it is what the frame's lines turn on. Each frame has a stand point (`task.stand`, a light on
the ground) from which its thing fills about a third of the finder with nothing of tonight's crowd or the afterimage in
the way (the crowd standing in that sightline is sent on when the frame begins: `clearSight` in `game.js`); the last
of them is taken from his kerb through a long lens (`task.lens`, degrees). A thing forms in the finder the first time
it is inside the lines, **and only from its stand point** (rule 5: *a frame taken there, facing as the day was seen*).
Raised anywhere else, the finder holds tonight alone, the year over its lines says *1964 · not from here* and the
word in the frame *Camera up · not from here*; stepped
off the place with it formed, it goes back into the grain in under half a second, and forms again on the place
(`past.js` `open`). For a day the board of frame 1 stood in the finder from wherever the camera was raised, while the
goal said to step back into the light: the thing was already there, so the light meant nothing, and the release refused
a picture the player could see (the owner, November 2026). A frame spent from the wrong place is tonight's alone too:
its print had the thing in it under a caption saying nothing of 1964 had come up.

**The lines are the print.** The print is cut from the middle of the picture, three by two (`game.js` `printRect`,
`snap`), and the finder's bright lines are kept inside it (`story.js` `fitFinder`; `story.css`, `--print-x` and
`--print-y`): what stands in the lines is in the print. A frame is ready when the thing's point is inside the lines and
nine tenths of the box round its model lie in the print (`story.js` `framed`; `game.js`, the relic's `frame`), and only
once it has come up there: in the place, the camera raised, the lens turned onto it, it forms out of the grain, the lines
go amber with *In the frame*, and then it is taken; a release pressed while it forms is held (*Hold it there*). On a
phone held upright the lines were drawn for the screen, twice as tall as the print, and frame 2's box and stool, framed
in their lower half, made the release ready while the print had the crossing and none of them (the owner's iPhone,
November 2026). The last frame's two are judged in the print as well, not on the screen. The raised camera comes up
onto the middle of the thing and what stands with it, at its point's height, tilted where it must be so that its foot
and its top are both in the print (`story.js` `subject` and `span`; `game.js`, the raise): raised on the pillar box
alone, frame 6's board was off a phone's print, and raised on the red lamp of frame 3 from seven metres, its post's
foot. On a screen narrower than three by two a frame's lens (`task.lens`) is seen through its own angle across the
screen's width, the thing a little larger in a phone's finder than in a desktop's; it was 0.7 of the angle while the
lines were drawn for the whole screen, and frame 1's board stood taller than the print's band. `tools/story_play.js`
tilts and turns the raised lens over each thing a step at a time and fails a step where the release is ready with less
than nine tenths of the thing in the print, and a frame not ready when raised onto its thing in its place.

| Frame | Where | What the camera sees | Why it is there |
|---|---|---|---|
| 1 | her corner | the board for the planetarium's evening lecture | she waited under it, for a man who "counted stars for a living" |
| 2 | the station kerb, from the stone cherry blossom by Hachiko | a shoeshine boy's box and stool at the kerb, a hundred yen under his tin, her corner across the road behind it | the boy's pitch, where the man called him over and gave him the camera and a sentence |
| 3 | Hachiko | the red lamp of the police box | where the man gave himself up |
| 4 | east, from the roof | the planetarium's dome, inside Hikarie | where he lectured; the tickets were for its last show |
| 5 | the tower's foot | the river open between its walls, and Miyamasu Bridge | Kanbara's works put it under the street |
| 6 | her corner, from his kerb | the pillar box, her umbrella against it, the board | the same corner as frame 1, as he saw it |
| 7 | the crossing, from a corner that sees both kerbs | the two of them meeting in the middle of it, every light green | nothing else is needed |

**The camera taught.** The first frame is where the camera is learnt, and what it does is the story's rule, so the
rule is taught as a rule: the player is told what will happen, does it, and sees it happen at once. The raise and the
release are learnt before it, on the job's own picture (*The first photograph*, section 12); what is new here is the light, and
the goal line says each step at the moment it is the one to do (`task.goals`). A card of four steps on the picture's left said
the same a second time and went on 22 December 2026:

| Step | What it says it does | How the world answers, the moment it is done |
|---|---|---|
| Stand in the light | the camera sees 1964 only from where it was seen; anywhere else, tonight | the column goes, the edge of the place is lit on the ground, a fine line 8 cm wide laid on the ground as it is, kerbs and all (`game.js` `storyDrape`), and a ring goes out to it from your feet (`game.js` `here`); *In the light*; the rangefinder's line joins |
| Raise the camera (R, the button, LT) | from the light, what stood there comes up in the finder out of the grain | the board forms inside the lines in 0.8 s, with its glass |
| Turn it into the frame lines | an arrow on their edge points to it while it is outside them | the lines go amber; *In the frame · the planetarium's board* |
| Take the picture (F, the shutter, RT) | the print comes up as tonight, and 1964 through it; seven frames, no eighth | the print develops in the hand |

The steps are done in their order. **The talk ends, the place is found, then the camera comes up** (the owner,
November 2026: "finish the talk, find the place, then raise it"). In a frame whose light stands from the start (frames 1
and 6) the camera comes up only in the light: off it, R, the button, the left trigger and the release do nothing, the chip says *Not from here · the light first* and the goal line says where the light is; the button to raise it
is offered only once you stand in it (`story.js` `camCan`). And nothing raises it in the first 0.7 s after the talk:
the camera had come up on the talk's last press, before the place was looked for, because on a phone the button comes
up where the words were (the tap after the last line was a tap on it) and F passes a line and is the release, which
raises a camera that is down (`camWait`; `tools/talk_end_probe.js` plays it by taps and by keys). Where the place is
found by the rangefinder (frames 2, 4 and 5) the camera is how it is found, so it comes up anywhere, and off the place
the finder says *not from here*, which is the rule seen from its wrong side. A release pressed too early shakes the
step not yet done; the goal line says the same in the story's words. The keys are named on the card the
first time they are needed (a pad's signs while a pad is in the hand, nothing on a touch screen, where the buttons are
on the picture). The card goes a moment after the print, and never comes again: frames 2 to 7 have only the goal, the
line through the patch, and hints asked for. The walking keys (W A S D, Shift, the mouse; the thumbs) are shown as the
first Stop gives the street to the player; for a while they never were, because a second function took the name of
the one that showed them (`keysHint`).

**On a phone, what is on the picture** (November 2026; the owner, of the buttons: "too many, it looks cluttered; analyse
each from first principles"). Something stays on the picture only if it is a verb the player uses often that no gesture
already does, or something read at a glance; what is needed only sometimes comes when it is needed and goes after.

| On the picture | For | Kept because |
|---|---|---|
| The stick, left thumb | walking | the one verb always in use; how far it is pushed is how fast, a walk to three quarters of the way and on to a run at the edge (`game.js` `walkStep`). A faint ring until the thumb is on it |
| A drag on the picture | looking | a gesture, nothing drawn |
| What can be done here, as words where it is (talk to her, get in, get out, skip) | acting | only when there is something to do; tapped |
| The camera, and its shutter | the episode's own verb | the camera only at a standpoint, the shutter only with it raised |
| The hint | being stuck | only after a while stuck |
| The goal line, and the roll's count | knowing what to do, and how far | read at a glance; the roll opens the prints |
| The menu | the hour, the sound, who you play | one small icon |

Taken off: **Run**, a button alone over the right thumb doing what the stick does (a sprint the episode never asks
for). The walk adds where and when you are, which is what the walk is for, and at the top right your car, the camera
and the menu, three small icons. The map without the story (`?walk=1`, a tool for building and checking) still has
the old free game's six buttons (Lens, View, Run, Guess, Jump, E); they are not the game's, and stills meant to show
the game are taken on the game's own page (`tools/foot_cam.js` and `tools/story_play.js`).

What it is taken from (design only; nothing of their look, words or code): a post-apocalyptic open world's vantages, where the
old world's picture stands over the land only from one marked spot; the camera-ghost horror games, whose
camera alone sees what is gone and whose first capture is taught one step at a time, with the finder answering each;
the landmark photographs of a superhero open world (2018), whose finder says when the thing is framed; the paintings of
a dark-fantasy open world, whose reward stands only where the picture was painted; and the contextual prompts of the
story-driven action games of 2018 and 2020, shown when the action is possible and withdrawn once it is learnt. From first
principles: a rule the world breaks once (the thing seen off the place) cannot be learnt from the world again, so the
world keeps the rule before any card explains it.

**It is heard.** Nobody is recorded: every sound is made in the page (`web/game/audio.js`). Each speaker has a
voice of their own for the sound of their lines (a pitch, breath in it for the old, a second fainter syllable
after each for someone speaking from another year), and what the story does has its cue: the floor of the
sound dropping out at the Stop and a still chord for as long as time is held, the air coming back, the
camera's catch, glass when the thing of 1964 comes into the frame, the shutter, the film wound on, the
postmark, the rotor over the flight, a chord laid note by note at the end.

**The opening, from the page's first second, shows each thing once and never goes back.** The loader (the roll being
loaded, the key art); the title screen over the live street at dusk (a menu's logo, not the drop); the film, which goes from far to near and does not leave
again (the district from the air, down to the kerb, the crossing from above under the place and the hour, the kerb behind you); then the street is
the player's, and **the order is in their hand**: the job sheet they were sent out with comes up into the frame on the
file's own paper, in its hand, its words coming up as ink does. Who, which kerb, what for, and why at this hour: a
survey photograph is taken at blue hour, *the few minutes after sunset when the sky and the street lamps are equally
bright*. Under it, the old plan's corner with its one pencilled word, 待つ. So the hour the story turns on is explained by
the job, on a thing the player holds, with the street still running behind it; and the word the office will speak of is
seen before it is said. E or a tap puts it away, it becomes the first line of the file, and the phone rings (below,
*The opening rebuilt*). The story's name falls once in play, as the first frame resolves (*The title, once*, below);
the order is only the job (`order` on the episode; `web/game/story.js` `order`).

**The title, once** (the owner, 28 November 2026: the name coming up in the first Stop was abrupt, the story begun by
then with the call and the job, and the name fallen already once in the film). The big narrative openings play their
hook through and name the game at the act break, once, over a held or wide picture, with music: the story-driven action
games after their prologues or first chapters, a frontier western as the gang rides out of the snow,
a samurai open world as you ride on after the beach, a courier open world after its cold open (their design only). The
first frame is ours: the film, the order, the call, the job, the Stop, Sumiko, the print. So the name falls where it
resolves. Time runs again, and 1.4 s later BLUE HOUR with ブルーアワー under it comes up low and small over the live crossing
at the hour, in the title card's type with no veil over the street (`story.css` `#g-story-card.drop`), for 2.5 s, with a phrase of
the score (`music.js` sting `title`: the low tonic and the theme's first two notes, on the story's own bus; a phone,
whose music is a media element, hears none). The player walks on under it, and the first frame's after-lines and the
second frame's goal wait until it has gone (`story.js` `resume`); the office is back on the line after them, over the walk
(`officeBack`). Until 22 December 2026 the name waited for the office's line to have passed: 31 s with nothing to do. The film keeps the place and the hour as its
establishing card; the first Stop's turn round you is picture and the held chord only; the title screen and the
loading plate keep the logo, which is a menu's, not a drop. A case taken up at a later frame does not see it; one taken
up at the first frame sees it at that frame's end; the walk has none. `tools/story_play.js` fails a play in which the
name comes up anywhere else, or other than once through the first frame; `tools/opening_play.js` takes its still and
fails it over a line said, with the next goal up, or later than 4 s after time runs.

It was, for a day, a black card with typing on it between the title and the film: the street had been shown, was taken
away for the card, and was then come down to again from the air. Out, for that reason.

**Every place but the first is found, not shown, and a hint is the player's to ask for.** A light on the ground for
every standpoint made the player the camera's operator: seven frames and never a choice of where to stand. The first frame
has its light, because it teaches what a light is (where a picture is taken from) before it is taken away; the third
has no standpoint, only a thing to find in the finder (the red lamp by Hachiko); in every other frame the place is the
deduction, and nothing stands on it until the player asks:

| Frame | Where the picture was taken from | What the player has to find it by |
|---|---|---|
| 2 | a stone cherry blossom set in the paving of the square by Hachiko (one of four round its planters; `cities/shibuya/city.py` `HK_BLOSSOMS`) | Shun, just before: every year on this night an old man stands on one of them and looks at the crossing, because *somebody stood there once*. Stand where the man stood. The old man is the boy (frame 6), standing where the man who gave him the camera stood; the print is of his pitch at the kerb, a hundred yen under his tin, and her corner across the road |
| 4 | the glass of the roof beside Kanbara, where he looks down at where the dome stood | the dead man himself: he stands at the place, and looks where the picture looks |
| 5 | the street a few steps from Tatsuo on Hikarie's side, where it opens straight ahead the way the water ran | the foreman himself, looking at where his river ran |
| 6 | his kerb, across the crossing from her corner (`find` on the frame: the world stops there) | Mr Tanaka has just been shown the second print, which is of that kerb: the roll is the map |
| 7 | no standpoint: any place that has both kerbs in one frame (`task.both`; the hints lead to the south-west corner's plaza, `hint_at`); framed there, they walk to the middle and the picture is taken as they meet (`task.meet`) | the goal: from the middle you can face only one of them |

Tonight the old man stands on his blossom all evening, looking at the crossing, so what Shun says of him is seen.

Frame 4's camera is held out over the glass (`task.hold`), as a photographer presses the lens to it and points it down:
the lens goes to the roof's edge along its heading and a hand's breadth past it (`web/game/game.js`, the finder's
`reach`), never nearer than the hold's own 0.9 m. With the 0.9 m alone, a player who stood a pace back from the glass had
the parapet's ledge and the light along its foot under the lens, and the frame (and its print) came out with a white veil
over its lower half (November 2026).

A place to be found is a thing in the street a player can walk up to and know (a stone flower in the paving, a man at
the glass, a kerb in a print), and it is in the story for a reason of the story's: the old man's blossom is where the
man stood who gave a boy a camera; the roof's glass is where the dead man looks; the kerb is where Akira stood for one
minute between two policemen. The words say what to look for, never which way to walk.

With the camera up, the line through the rangefinder's patch is cut in two, its halves as far apart as the place is far
off, and they close as it comes near (a split-image finder's), at every distance, with what it measures under it (*the
place · far, nearer, here*). Of four blossoms, the line closes on one. Every frame with a stand point has the line, lit or found: the first frame's light teaches what the line
says, so that the frames without one are found by an instrument already known.

**A hint is asked for, never given.** A second line on a timer and a light after a minute and a half decided for the
player when they were stuck, and gave the place away to one who was about to find it. Now nothing more is shown until
they ask: H (a pad's d-pad up, or the button on the right, its three dots the three hints) gives the next of three, each
saying more (`hints` on the frame or its task):

1. a word that narrows it (the four blossoms, and that the line closes on his);
2. the dog: he goes to the place and sits there, looking at what the picture is of (he is the one sign inside the story,
   so he is the hint too; where the world stops, he leads there and nothing else shows the way);
3. the light on it, as the other frames have.

After 30 s of looking without one the button is offered (*Stuck? Press H for a hint*), again at 75 s, and it keeps an amber edge until a hint is asked for (a player on frame 4's glass saw neither the line nor the button, and thought there was no way on); it is pressed for nobody. The last card
says which places were found alone and which with a hint, and which. `tools/story_play.js` asks for all three on each
found frame and fails if they do not come in turn; it fails a found frame that has a mark on it before they are asked for.

**A place to find is told by what can be found there, and answered at every distance.** The first wording of frame 2
sent the player under the Center Gai arch, where the world stops; the standpoint had been moved 44 m off for the tram's
framing, to the crossing's edge behind the boy's box, and nothing said so. The player stood where the words said, every
release said *not from here*, and the patch warmed only within nine metres of a place nobody had named. From first
principles, a place to be found has to be:

- a thing in the street that can be walked up to and known, said in the story's words, never a name of the map that the
  place does not have;
- answered all the way there, so that a step nearer can be told from a step away: the split line;
- one fact with its words: `tools/find_probe.js` plays the frame to its camera and takes stills from where the world
  stops, from the standpoint and from points given, with what the finder says at each, and after a hint asked for.

Learnt from games that hide a place in a picture or a word: the paintings of a dark-fantasy open world, found by standing where they
were painted; the memories of an open-world fantasy adventure, photographs matched to the land; the treasure maps of a
frontier western, drawings of a view. And from games that trust the player to look before they are helped: an island
puzzle game and a ghost-ship deduction game give no hints at all, and a series of puzzle adventures gives its hints only when asked, three
to a puzzle, each saying more than the last. In each the clue is the place's own and the answer is given on the spot. Nothing of theirs is copied; the split-image line is a camera's own (the focusing screens of the 1950s
and the rangefinders' coincident images).

Failure is seen and costs something, and nothing is played twice for it: the one who saw through the player is still
there and asks again (*Seen through, and asked again*, below). `tools/story_play.js` plays these too (`SLIP=n` or a
list, `SPEND=n`, `CHOOSE=frame:option` for what the player commits to, `ACCUSE=1` the false solution), and main's
full checks play them down the losing branches and by touch on a phone's page (`storyl`, `storyp`: docs/CHECKS.md).

**How the case was worked, and going back in.** The last card says, in the file's hand, what the player said and what
they took back (struck through), which frames were spent and what stood there, which of the five pairs were never set
side by side (by their frame numbers: what they would have said is for going back in to find), and how often the
player was seen through. Under it, and on the title once the case is closed, every frame can be gone back into: the
save keeps one snapshot a frame, taken on arriving at it (how many prints, the flags, the pairs found, the file), and
the closed case keeps its prints, so a frame is entered again with the roll and the flags as they were then and
another answer can be tried (`BACKTO=n` in `tools/story_play.js`).

**Everything said can be read again.** The log of the evening (`web/game/log.js`; `L`, a button on the dialogue, and
the roll) has every line said, by whom and at which frame's hour, every question and the answer given, and what was
said over the picture, in order. It is kept with the case, as far as the case is: a case taken up at frame n has what
was said before it. In a dialogue one step back (`Q`, or the button) shows the line before; a line being typed is shown
whole on the first press. The words come in three sizes, with an opaque backing for the dialogue and the goal, kept in
this browser; the default is the size the story was set in.

**A controller plays it start to last card** (`web/game/pad.js`: the Gamepad API's standard mapping, no library). The
left stick walks and the right one looks; the left trigger raises the camera while held (or each pull raises or lowers
it, a setting in the log), the right trigger is the release, and the bumpers turn the lens's ring. A talks, passes a
line and puts the order away, B steps back in a dialogue and closes what is open, Y opens the roll and View the log;
the d-pad (or the left stick, flicked) moves through the answers, the prints, the roll's two-print compare and a
card's buttons, and A presses the one it is on. Its buttons are sent to the page as the keys they stand for, so that
everything that reads keys reads the pad. While the pad is the last thing touched every prompt shows its signs (A, LT,
RT, Y; a PlayStation's shapes for one), and a key or the mouse brings the keys back. The Stop and the shutter rumble
lightly where the pad can. `tools/pad_check.js` plays it with a virtual pad.

**The roll is the case board, and the file is under it.** In the roll (Tab) any two prints can be set side by side;
five pairs say together what neither says alone (`pairs` on the episode), and the last card counts how many the player
found. Under the prints lies **the file**, a sheet of kraft paper on which the case is written down by hand: each
frame's note as it is taken, each thing the player committed to, each pair that argued. It holds what is established
and what the player said, never what it means; a line the player takes back is struck through and stays.

**The print develops.** After the shutter the print is white paper; tonight comes up in it, and then the other year
comes up through tonight (the frame is drawn twice at the shutter, once without what the camera remembers:
`ctx.snap`, `ctx.snapBase`). The double exposure is the reward of every frame, so it is seen to happen. A frame spent
stops at tonight: the paper waits, and nothing more comes.

**What the player says is seen to be written down.** A slip of the file's own paper comes in at the top of the frame
and the line is written on it in the file's hand and pen as it is said; a line that strikes an earlier one says so.

**The second frame's Stop is empty.** Seven frames had one shape (walk, the living, the Stop, the one who still moves,
the camera). In the second nobody moves: a stool at a kerb, and the place to find alone. The boy who sat on it is
met alive, at seventy-six, in the sixth, and is not heard twice.

**The opening rebuilt: the call first, then the player's own camera stops the world** (the owner, 21 November 2026:
"after the first photograph the office's call was waited for a long while, which is strange; let the call come first, as a
buffer, and not the Stop at once; analyse and design it again to the standard of the big studios").

For a while it opened in the Stop and the voice came after. Measured on the page, the first minutes went: the film (half
a minute), the job sheet, *one second* of the street, the Stop; the dog, the walk to her, her talk, the camera taught, the
print; then her two lines, time running again, **ten seconds with nothing on the screen to do** (`resume`'s wait, 1.6 s
and 4.2 s a line), and a five-line call that **held the player still** (every dialogue held the walk), and only then
the second frame's goal. Read against what the openings of the big narrative games do, it failed five ways:

| What they do | The work it is taken from (design only) | What Blue Hour did | What it does now |
|---|---|---|---|
| Show the ordinary world under the player's own feet before it breaks: a strangeness is measured against a normal the player has walked | A story-driven survival game (2013), the evening at home before the outbreak; a time-rewind adventure (2015), the classroom before the rewind; a supernatural office thriller (2019), the lobby before the building turns | One second of the street, then the Stop. A held crowd means little to a player who never walked a running one, and the doc's own rule (*a street that merely stands still looks like a photograph of a street*) asks for that contrast | Half a minute to a minute of the live Scramble under the player's control while the office talks: the lights, the crowd crossing round them, the sound |
| Give the player a goal before the inciting incident, so that it interrupts *their* plan | Most mission openings; the office thriller again, a job that is not the job; the interest curve (Schell, *The Art of Game Design*): a hook, then rising interest, never a valley without a pull out of it | The job was read on a card and then explained after the first frame was over | The goal and the mark come with the call's first word: *The north-west kerb, across the road. One photograph of it, at 17:14* |
| Let the player's own act cause the incident | The time-rewind adventure, the hand raised in the washroom; rule 4 of this story, *a camera is raised to her corner at the hour, as his was* | The world stopped by itself, a second after a card | The player raises their own camera to her corner; held on it a moment, the world stops **in the finder**: the brake, the ring and the hanging leaves are seen through the lens, then the camera comes down for the Stop's turn round you and the title |
| Carry exposition while the player moves; never a silence with nothing to do after a peak | A first-person wilderness mystery (2016), the radio while you walk; a superhero open world (2018) and a city sandbox game (2013), calls taken hands-free while you travel; a story-driven first-person shooter (2004), walk-and-talk | Ten seconds of nothing after the first print, then a call that held the walk | The call is before the Stop, hands-free (`hud.js` dialogue `free`: subtitles at the foot of the frame, passing by themselves at reading pace, E passing one sooner, the street's keys and the stick still the player's). After the first print the second frame's goal comes as time runs (2.2 s, as every other frame), with the after-lines over it |
| Let the strange cut into the ordinary | The dropped call, the radio gone dead | The Stop came between nothing and nothing | The Stop cuts the office off mid-word (`dlg.cut`); as time runs again the office is back on the line, one line hands-free: *Kagami? …Kagami. You dropped off the line. Ring me when you have it.* Nobody else saw the crossing stop |

So the first frame plays:

1. **The film** (half a minute): the district from the air, down to the kerb, the crossing from above under the place
   and the hour, the kerb behind you as the lights change.
2. **The order in the hand**: the job sheet, its ink coming up; E or a tap puts it away.
3. **The call** (about forty seconds): the phone buzzes in a pocket (`audio.js` `phone`: a motor's hum and the case's
   rattle, no ringtone) and the office speaks hands-free while the player walks and looks and the crowd crosses round
   them. What it says does not repeat the sheet: you are late but there; the kerb across the road has not been touched
   since the week before the Olympics; who Mr Hoshino was; and that your sister rang again today, of all days (four lines;
   the hour, the works on Monday and the word on the plan are the sheet's alone since 22 December 2026).
   Its last line asks for the picture (`prologue.push`). The camera's button is offered once the office has found you,
   after its first line (`prologue.ready_after`), and the rest of the call goes on over the play: on 29 November seven of
   the first twelve players left during the forty seconds the button used to wait for (docs/UX.md F6). What the Stop cuts
   off of the call is said after the office's line back, over the walk to the second frame.
4. **The job** (`fr.job`; `story.js` `jobBegin`, `jobTick`): R, the button, the left trigger or the release raises
   Kagami's own camera, the lens's view as in every frame. Turned away from her corner nothing happens but the goal
   saying where it is; with her corner inside the frame lines, within 80 m (`within_m`), the shutter is ready, and the
   release takes the picture and stops the world (*The first photograph*, section 12; it had stopped by itself after 0.8 s).
5. **The Stop**, from across the road: the lens held 1.1 s of the story's time while the street brakes in it, then down;
   the turn round you, the dog's film, and the walk across the held crossing to her (it was a walk of a few
   steps from a Stop begun at her kerb by the card; now the whole crossing, through three thousand people standing still).
6. Her talk (six lines before the camera is in the hand; the lift, the night train, the tickets and the match after the print, since issue 164), the camera of 1964, the print, what the player will tell the office, and time running: the
   story's name, once (*The title, once*), the after-line, the second frame's goal, and the office back over the walk to it.

A case taken up again at the first frame hears the call again; a Stop that runs out comes again where it stopped,
without the job. `tools/opening_play.js` plays it on a desktop and a phone and fails where any of this does not hold;
`tools/story_play.js` raises the camera away from her corner and onto it, with a still of the Stop in the finder.

A case left unfinished says so on the title, with a second button to start the evening again.

**The mark says what it is of.** One mark in the frame and one light in the street, and their shape says what is
asked, the way a quest marker and an interaction prompt are told apart in the open-world role-playing,
samurai and courier games (shape and colour first, words second; nothing copied from them):

| Kind | In the frame | Reads | The light |
|---|---|---|---|
| `go`: a place to walk to (where the world will stop, the car, a lift's door) | a ring | `86 m` | pale column |
| `meet`, `ghost`: someone to talk to | a speech mark; paper for the living, blue for an afterimage | `Talk · 12 m` | pale column |
| `stand`: where the picture is taken from | a camera, amber | `Stand here · 8 m` | amber column and ring |
| `frame`: the thing the picture is of | a finder's corners, amber | `Frame this` (no metres) | none |

**One light standing in the street at a time.** Whatever the step, the street has at most one column of light in it,
the story's own, on the one thing to do now. The free game's quests went on under the story and their objective column
stood beside it (over the Center Gai arch, then over SHIBUYA SKY's door, and in the finder over the picture being
taken); while the story is on it is not drawn, and `tools/story_play.js` fails a beat's still that has it. A light is a
promise that the next thing is there; two are a choice nobody asked for, and the picture is the poorer for each.

A thing to photograph is turned to, never walked to, so it carries no distance: on the roof the dome's mark read
"143 m" under an arrow and sent the player looking for a way off the edge. With the camera up the finder's own
lines are the guide and the mark shows only when the thing is off the frame, as the way to turn.
`tools/story_play.js` fails a frame whose mark at the standpoint is not `frame` or has a number on it.

A mark is watched moving, not in a still. The first pass of the kinds trembled at the frame's edge: a class was
toggled with `undefined`, which flips it every frame, so the ring came and went and the arrow stepped in and out,
and every still of it looked right. `tools/mark_steady.js` holds the player still, turns the lens each way round
the compass, and reads the mark every frame for three seconds a view: its words, classes and kind must not
change, its place must not go back and forth, and neither its words nor its arrow may be cut by the edge.

**The dog is the way, and nothing else is while he leads.** A guide who walks ahead is the most legible sign a
game has and the only one inside the fiction: the eye stays in the street, and following him is a relationship,
not an instruction. Every other sign that points the same way is a second voice saying it, and the eye goes to the
louder one: with the column of light, the gold line on the paving and the ring at the frame's edge all pointing
where he went, Hachi was something walking beside the instructions. So while he leads to the goal
(`story.js` `ledBy`, `st.guided`) there is no light standing in the street, no gold line, and no mark while he is
in the frame; out of it, the arrow at the frame's edge points to him, not to the goal. The signs come back
where he cannot show it: before he is met in the first Stop, when the goal is a thing to frame (turned to, not
walked to: its mark, never a gold line, which ran from Kagami's feet across the zebra to the thing to photograph
until `game.js` `updateRoute` left the kind `frame` out; `tools/story_play.js` holds it at every standpoint), and when the player has gone thirty seconds without getting any nearer, whatever the reason (the
net under him: he is a dog, and the player may not be following). Someone to talk to is marked *Talk* only when
near (12 m) and in sight (`ctx.seen`, a ray against the collision world): a speech mark across a wall 116 m off
said only that someone stood behind it. He rides a lift at the player's side, and is not lost at the bottom and
found at the top. Learnt from the companion adventures of the 2000s and 2010s and a wilderness mystery, where a companion or the place itself
carries the way; nothing of theirs is copied. `tools/story_play.js` fails a frame in which he leads and the
way is shown twice.

**He keeps the player's pace.** A player runs at 6 m/s unless they choose to walk, and he led at a walk or a trot (1.2
to 3 m/s): he was overtaken at every step, stood waiting for someone already ahead of him, and the arrow to him sat at
the foot of the frame pointing at the floor ("Hachi", on SHIBUYA SKY's floor), or at a wall he was behind. He now keeps
a gap in front of them that grows with their speed, at their speed, at a gallop when they run (a rotary gallop,
`blender/build_dog.py` `run`); stops and looks back when they stop; and runs past them when they are further along the
way than he is (`companion.js` `onAhead`). The arrow to him is shown only where he is in sight and in front of them: out
of sight he is called back (`call`), and behind them on the way he is already running to be in front again. In a
stopped world the crowd is a field of posts, and his way through it is planned once on a grid (A*, each person a disc
he may not enter and a margin he would rather not, the way pulled straight where nothing stands in it): between them
where there is room, round the edge of the crowd where there is not, never through a coat. Pushed off each person in
turn he got nowhere in a crowd shoulder to shoulder, and after a second went through them. `tools/guide_meet.js`
checks every frame of his way against every held person, and runs after him to see that he stays in front.

**His body and yours never share ground.** The owner saw him in the player's legs. He was steered round the player
only while he led or kept at heel, as a pull on his way, and never held off them otherwise; and the player's own
collision (walls, posts, cars, the crowd) did not count him at all, so they walked through him where he sat beside the
camera's light. Now, in every state, each frame, if the player's circle (0.35 m, their arms' swing in it) reaches his
body he is moved off it along the way out from them, as a walker steps, never into a wall (`companion.js` `keepOff`);
sitting, he gets up, walks a pace aside out of the way they are going and sits again looking where he looked. The player
has the right of way: only where a wall holds him and he cannot move do they stop at his flank (`game.js`, `jammed`).
His body is a capsule along his length, and it is measured from the model as it loads (its bounds in its own frame at
its scale), as is his reach for posts and belts (`reach`, which game.js's `GUIDE_BODY` stood for): another dog, or
another animal, is held off the player by its own size, and nothing in the code names the Akita's. `tools/guide_body.js`
(the `guide` target of `tools/check.sh`, which runs when `companion.js` or a model in `web/assets/animals/` changes)
walks, runs and sprints the player into him from four sides while he sits, circles and turns with him at heel, runs past
him while he leads and pushes him against a wall, and judges every step twice: his capsule against the player's circle,
and his model as the frame's clip poses it (every third vertex) against their torso, so that a new model or a clip that
throws a leg out is judged by its geometry.

**He leads down the middle, on what is drawn.** The owner found him standing on his ring in the air over the stair
well of the Shibuchika entrance by Hachiko, beside the station works' hoarding, and leading along walls and edges
rather than down the walkway. Two causes, both under every place he and the player stand. The walking grid carried
the street's level across the mouth of every subway stair, where the paving is not drawn and the station below is not
built: the crowd was already kept out of the wells (game.js `WELLS`), the player and the guide were not. A well and a
margin round its mouth are now ground nobody stands on (`nav.js` `inWell`, `why: 'well'`): the walker stops at the
head of the stair, and the routes go round. A smaller one under the same rule: the hero level's paving is drawn 5 cm
over the game's own ground, and the walking grid lifted every walker by those 5 cm anywhere within its circle, so that
over the gaps in it (by the station's east side, on the way to the lift) he and the player stood 5 cm in the air. The
grid now lifts only where the level's paving is drawn over the ground (game.js `heroCover`, from the model as it
comes: its ground's height every half metre), and only while the level is shown (frame 5's level, fetched as you near
the lift, lifted its whole circle before it was drawn). Inside a level the routes also read the carriageway from its
drawn asphalt, not from a street's nominal width, which took in the footway along a narrow street's kerb. Along every frame's way the floor walked is now within 5 cm of what is
drawn, nearly all of it within 2. And the way he follows was laid along the mapped footway lines, pulled
straight from corner to corner, so it ran along a building's front and grazed the inside of every turn. Route.js now
lays every walking route again a metre at a time (`centre`): it measures the room either side across the way
(`ways.room`: a wall, a drop, a well, the carriageway beyond a kerb, a post, a rail), puts the way down the middle where
it is narrower than 4.4 m and at least 2.2 m from either side where it is wider (a square is crossed, not walked round
its middle), eases the shift along the way, leaves crossings, lifts and escalators as they are, and keeps it only
where the new line can be walked. The dog, the gold line and the mark all follow that one route.
`tools/guide_way.js` leads him along each frame's way with a player behind him and casts a ray down onto the drawn
scene under his feet every quarter second: more than 6 cm above it or 8 cm into it is a fault, and so is running
within 0.8 m of an edge for more than 1.5 m where the way is wider than 3.2 m (for him, and for the way he plans).

**The mark points the way, not the crow's line.** The owner, on the paving east of Hachiko in frame 4: the arrow said
"127 m" at the top right of the frame, where the lift is as the crow flies, over the station's works; the way goes
round to the left, and whoever followed the arrow walked into a dead end. What the games that do this well do, from
play and their makers' accounts (what is adopted is in the last column; nothing of their look is copied):

| Work | How the way is shown | Taken |
|---|---|---|
| A science-fiction horror game (2008, 2023) | The locator: a line along the floor down the navigation mesh's path to the goal, on a button | The way is the walkable route, never the straight line |
| A fantasy role-playing game (2008) | A golden trail of breadcrumbs along the path, always on | The gold line on the paving, and that it is the same route as everything else |
| A frontier western, a superhero open world | A waypoint, and a GPS route along the roads on the minimap; the distance shown is the route's | Metres along the way, not as the crow flies |
| A story-driven action game (2020) | No marker; companions lead, light and paint lead; *navigation assistance* turns the camera along the critical path, not at the goal | The companion leads; any pointer points down the path |
| A treasure-hunting action game (2016) | Environmental leading (light, colour, a climbable edge); a hint turns the camera to the next step | The next step, not the end |
| A samurai open world | The guiding wind toward the goal; foxes and birds that lead to a place | A creature that leads (Hachi); a straight pointer only where the land is open |
| A courier open world | The scanner reads the ground; the route is planned on the map and shown as a line | A way that knows the ground |
| A post-apocalyptic open world | A compass marker and its distance, straight-line | Its fault in a city: a straight pointer is wrong wherever a block stands between |

From first principles: a sign answers the question the player is asking at that moment, which is *which way do I go
now?*, and the true answer is the direction of the next turn of the walkable way, not the bearing of the goal. In open
country the two agree; in a city they part at every block, and a straight pointer becomes a lie that is believed. So
the mark (`story.js` `markTick`, `ctx.way`, game.js `wayOnFoot`) takes the route the gold line draws and the dog
follows (`ways.walk`), finds where the player is on it, and points at the furthest point along it that can be walked to
in a straight line (the way never more than a metre off that line, within 60 m): the next corner, a breadcrumb that
moves on as it is reached. Where the way runs straight to the goal, the mark is the goal's own. Its metres are the
way's, and so is the test of whether the player is getting nearer (the net under him that brings the signs back after
thirty seconds): a way that first turns away from the goal round a block is being followed, not strayed from. The way
is worked out once for a goal and again only when the player is 4 m off it. While Hachi leads he alone shows the way, as before, and the arrow at the frame's edge points to him, who is on
the same route; the mark, the gold line and the dog cannot disagree, because there is only one way. `tools/guide_way.js`
puts the signs out as for a lost player at the start of each frame's lead, turns the view four ways, and fails a mark
whose point is off the way or cannot be walked to straight, or whose metres are not the way's.

**He is met, not found.** The first time the world stops the view turns once round you under the title, and then cuts
to him: low among the held legs a dozen metres off, on his feet and looking at you; it backs away before him as he
comes, swings round behind him as he nears you, and holds on the two of you as he sits at your feet and looks up,
before it is eased round to behind you (`story.js` `meetGuide`, `guide.meet` on the episode; game.js draws its pose).
Two lines go with him, at the foot of the frame between the bars: *A dog is walking through the stopped crowd. He is
coming to you.*, and as he looks up, *He looks up at you, as if you were the one he had been waiting for.* The bronze by
the station is of a dog who came to that station every evening for nearly ten years for a man who did not come back,
and the story is about waiting. Space, Enter, Esc or the button end it with him beside you; with reduced motion asked
for, he comes to you as before. Its grammar is film's: a subject walking into a lens that backs away at his own eye
height, and a half turn round two figures that puts them in one frame. The owner asked for it: the crowd stopped, the
camera given to the dog coming slowly, the words with him, and the camera with him all the way to your side.

A flight between frames (frame 5's way down from the roof) is part of the telling: it is skipped only by Space,
Enter or Esc, and not in its first second and a half. Any key used to skip it, so the E that closed the last line,
or the first step taken, set the player on the street with no way down seen.

**A print is a thing you are given.** After the shutter the print is in your hand for a moment, its postmark struck
on it (the hour, the frame), and goes to the roll, where Tab opens every print taken so far.

**In the world, not in menus.** The map's old instruments are gone from the story. People are
solid: in the Stop nobody can make way, so the crowd on the crossing is something to thread, and
the afterimage is the one figure in it that turns its head.

### Weather, light and sound, by what the frame is for

Weather is cast like a character: it is there because the story needs it, never as a default. Six
frames are dry. Rain comes once.

| Frames | Sky | Why |
|---|---|---|
| 1 to 3 | Clear, the blue hour at its cleanest | The first sight of the stopped world must be legible and quiet: a held breath, not weather. The hush when the street's sound drops out is the effect |
| 4 | Clear, the first stars | From the roof the whole case is laid out below, where he used to count the stars the city was putting out |
| 5, 6 | Clear, full night, the screens at their brightest | The case closes in as the sky does |
| 7 | Cloud lowering as the frame begins; rain from the moment she says *you came late* | Every umbrella goes up, so the one clear umbrella can be followed across the whole crossing; and rain held still in the air is the picture of the Stop the story has saved for last |

**How the rain comes on (November 2026).** The owner found it abrupt: frame 7 began with the rain at once, the street
wet and nine in ten of the crowd's umbrellas up in one frame, each with no motion, and *It has begun to rain* said a
second and a half later over a street already soaked (the frame's `wet` snapped the weather on, and the crowd put its
umbrellas up by the rain's amount alone); and it came as the frame began, under the last frame's closing words, not on
her line, where this table had always put it. They asked whether a cut or a card should cover it: dark cloud gathering, and the
camera coming down on a crossing whose umbrellas are already up. Worked from first principles, a change of weather reads
as a switch when it has no warning, when everyone changes in the same instant, when each change has no motion, and when
it lands on no beat of the story; a cut hides all four instead of mending them, and this story pays for a cut more than
most: the frames run on in one evening with no cut between them, the only thing that bends time in it is the Stop (a
sky hurried past in a few seconds would be a second one), and the crossing blooming into umbrellas is the picture of the
place, not a seam to hide. Games that do this well in their engines (a frontier western's storms, a courier
game's time-ageing rain, a samurai game's wind as a cue, the walk-and-talks of a story-driven action game) give the
weather a warning, a first touch and a spread through the people, and let a big change happen while the player is
listening to someone, so that it is seen when they look up; games that set their weather by the chapter (a Tokyo crime
saga, a Tokyo role-playing game's calendar) cut between days, which this evening has not. Adopted, in the design only: the cloud lowers over
half a minute as the frame begins, while the player crosses to her (`rain_on: "meet"` on the frame, `story.js` `rain`;
the birds go and the leaves lift with it); her first word brings the first drops, and the rain builds over half a minute
while the street darkens as it wets; each of the crowd puts an umbrella up in their own moment, a few at the first drops
and most once the street is wet, the arm coming up and the canopy opening from furled about its tip in about a second
(`people.js` `umbOpening`, near and far alike), so that they go up behind her as she speaks, and when the talk is done
the crossing is umbrellas. The words come once the drops can be seen. No card and no cut: a card would tell what the
street can show. `tools/story_play.js` takes stills 0, 5, 10 and 20 seconds after her first word and fails rain before
it, or most umbrellas up within five seconds.

Sound follows the same rule. The street is the score: the crossing's signal, footsteps, a train on
the viaduct. Rain, when it comes, is mixed under the voices as a soft, low wash, never a hiss, and
the Stop cuts it to silence. The evening opens quietly enough to hear one person say one line. The score keeps to it: each
frame's cue is said once and rests, is not begun under a voice, and stays out from a Stop to the next frame. The one piece
that plays with nothing to make room for is the last card's (SOUND.md, "The coda").

**Built, and not yet.** Built and played through end to end: the seven frames, the living and the
afterimages and all their lines, the questions, the lens view, the roll kept between visits, the
last card with the contact sheet, the finale, a print as an answer, the ticket on the last card, and the
sister's message as frame 5 begins (`call` on the frame: a message on the phone, heard once, `web/game/story.js`).
The 1964 plates were given up for the things the camera sees (above), and with them every line that
described a picture nobody could see: **a line may speak only of what is in the finder**, so the
things are the evidence and the rest is testimony. Not yet: the old woman's clear umbrella, and voices.

### The words on the picture, one line at a time, and the story's own pause (issue 114, November 2026)

The launch review played the episode at 1440x900 and 390x844 and found the story's words lost wherever the picture
behind them was bright: the goal across the lit SHIBUYA CENTER-GAI sign, its hint on pale paving, the finder's caption
through the station's sign. Measured (`tools/legible.js`, docs/CHECKS.md) the goal stood at 2.9:1 on the palest paving
of the dusk and its hint at 2.3:1; the words had one thin shadow each and a faint corner of shade.

- *What was looked at.* The Xbox Accessibility Guidelines, 102 (contrast): text on a picture is checked against what
  is behind it, borders or outlines round letters are recommended, and a player may be given a solid ground behind
  the words. Unity's accessibility basics and WCAG 1.4.3: 4.5:1 for words of ordinary size, 3:1 for large ones. The
  Game Accessibility Guidelines ("present subtitles in a clear, easy to read way"): a ground or an outline and
  shadow, about 40 characters a line and two lines. A developer's note in the same search: one drop shadow
  alone leaves much of each letter against the picture. Nothing was copied; these are guidance, not code.
- *What was adopted.* Each line on the picture carries its own ground, in the story's night colour (`--halo`,
  `--halo-small` in `web/game/story.css`): shadows laid one on another, close ones that give every stroke a dark edge
  and wide ones that join into a shade the shape of the lines. No box: the owner's rule for the story's screens, and
  the shade stops where the words stop, so the picture keeps its sky and its street. The numbers are the guidance's:
  4.5:1 on the palest paving and on the play's own pictures, 3:1 on white. The solid ground is there for who wants
  it: the log's Backing, now in the pause too, and it holds for what is said over the picture as well as the dialogue
  and the goal.
- *One line at a time.* What a frame leaves you with and where the car will pull in came up together on a phone, one
  over the other across the player. In the story `web/game/hud.js` now says one line, lets it stay for as long as it
  takes to read (2.8 to 7 s by its length), then the next; a line is not said twice while it is up or waiting. The
  walk keeps its stack of three short notes.
- *The log is read by itself.* While it came up, the line being said showed under its last entry, the same words
  twice; a slip entered in the file slid over its first entries; its last line was read through the Back button.
  The dialogue, the goal and the slip are not drawn while the log is open, and the foot of the sheet is solid.
- *The story's own pause.* The pause offered the hour, the date, the weather, the clock's speed (30x, 120x), who is
  played, the crowd and the route line: the builder's tools, in a story set at 17:14 on 10 October. They stay on the
  walk's menu (`?walk=1`). The story's pause holds the frame the case is at, Resume, the sound, the frame rate, the
  words' size and Backing, the keys (with the camera's, the hint's, the roll's and the log's) or on a phone the thumbs'
  controls, *Start the evening again* (which takes you to the story's page on the title, where it is chosen beside
  Continue: a whole case is not lost to one stray tap, and nothing is asked twice), and the Credits
  (issue 115's button, `#gm-credits`, under it).

### The walk: the map with no story in it (November 2026)

The owner asked for a way to be in Shibuya without the case: after who you play, the story or a walk of your own. Worked
from what a player wants of it, not from the old free game this map once had:

- **What it is for.** To be at the crossing at an hour you choose and move at your own pace; to look round before the
  case, and to stay out in the night after it. The place is the whole of it: the hundred metres the hero level is, the
  crowd, the screens, the rain. Nothing in it is owed: no goal, no light standing in the street, no clock running out.
- **Where it ends.** The walk and the story keep to the planned area round the Scramble, on foot, by car and in the air:
  road works close the streets at its edge, a walker is turned back in, a car stops short of the barriers, the tower
  turns the helicopter round, and nothing offers a place past it ([BOUNDS.md](BOUNDS.md)).
- **What it must not cost the story.** Nothing of the case is in it: no Stop, no afterimage, no 1964 in the finder, no
  dog. Walked first, it spoils nothing; walked after, it undoes nothing.
- **One world, not two games.** The same Kagami, the same evening's screens, the story's own card, type and amber. The
  map's old free game (`?walk=1`, *Tokyo Pilgrimage*, its quests, survey lens, height guess, passport, map that sends you
  anywhere, phone and taxi) stays a tool for building and checking; none of it is reachable from the story's page, in
  the story or on the walk (`game.js` `STORY_OFF`, the menu's old tour and passport put away), and the story's last card
  no longer opens it. Your car and the helicopter came back to the walk at the owner's word, in the walk's own interface
  (below, *Your car and the helicopter*).
- **One decision before you go.** The hour and the sky: the blue hour of the story's evening (10 October), the night
  after it, or the hour it is now in Tokyo; clear or rain. Whatever is chosen is the street behind the card at once, so
  the choice is made by looking, not by reading. The rest (any hour, any weather, the clock's speed) is in the menu.
- **What is not seen costs nothing.** It sets out where the story does, in the hero level, on foot, and offers nothing
  that sends you to the map's unfinished far corners; the map round you loads as you walk, as in the story.
- **Never stuck, never lost.** Where and when you are sits in the goal's corner (the area's name, the minute, the date
  and the sky, and under them what someone on the walk asked of you, with the metres to it); the keys once at the foot of
  the frame; at the top right your car, the camera (photo mode) and the menu, which has the hour, the sky and the
  story.
- **No page loaded again where one can be helped.** From the title the street on the card is the street walked. From
  the last card the walk is taken up where the case ended: the card fades off the street, the score lets go into the
  street's own sound over a few bars, the evening's people leave once the lens no longer has them (never in view), the
  dog is already on his way home, and the same night goes on round you, at its hour and under its sky. Only the way from
  the walk into the story opens the page again, straight into the first episode, as *Play it again* does.

What the games that have one do, and what was taken. A historical open world's educational tour mode (2018) is a way in of
its own beside the campaign: the whole world to wander, with its quests, combat and time limits taken out. A gangster
remake's free-roam mode (2020) is chosen from the main menu, and in it the hour and the weather are the
player's, where the story's missions fix both. A Tokyo crime saga's free-roam mode after the story (2015, among others) is
the city after the story, free to roam with the story's world left as it was. Flight simulators ask the hour and the
weather before a free flight. And the long unnarrated walks through Tokyo filmed for the web, at night, in the rain, are
what a walk here is for. Adopted: the tour mode's separate way in, with the story's goals and its clock taken out;
the free-roam mode's hour and sky chosen before setting out and changed in the menu after; the crime saga's walk after the
story, from the place the story ends, without a lock (that series opens it only after the end; this walk has nothing of the
case in it to keep back); the flight simulator's choice made over the live view. Nothing of those games' look or words is
used.

**The walk's opening (November 2026).** The owner asked for the walk, too, to open on the whole of the city from the air
and come down to the ground, as the story's opening does, but not the story's, and as a AAA game's would. Worked from
first principles:

- *What it is for.* The walk's promise is the place itself, at the hour you chose. So the opening goes from the whole to
  one kerb in it, the grammar of an establishing shot (the extreme wide, the wide, then the person), in one movement:
  the district to the horizon, the towers of the station, the crossing, your shoulder. Then the walk is yours.
- *Not the story's.* The story's opening circles the crossing from the south-west and cuts to the street, under its own
  title and the woman's words, at its own evening under a clear sky. The walk's comes in from the north-east, from 600 m
  over Omotesando with the evening's last light beyond the towers, in one flight with no cut, at the hour and under the
  sky the player chose (the rain falls in it; after dark it is a fifth brighter, as the walk's trailer's night aerials
  are). No guide, nothing of the case. Its title is the walk's own card in the title screen's type: WALK SHIBUYA, 渋谷,
  the date, hour and sky chosen over it in amber, the crossing's coordinates under it.
- *One flight.* The camera's way is one curve (`fly`: the points it passes, what it looks at from each, the lens at
  each) and the shots are only windows on it for the type and the score, so nothing jumps at a cut. It is flown at a
  pace set by its height over the ground: each metre counts as one over the height to the power 0.45, so 600 m up it
  drifts as a held reveal does, lower down the city streams past at a steady rate, and it slows into the hand-over. This
  is the fly-to of web maps and globes (J. J. van Wijk and W. A. A. Nuij, *Smooth and efficient zooming and panning*,
  2003, which Mapbox GL JS's and CesiumJS's flights follow: speed over the ground in proportion to what is seen),
  softened, since at the full rate the high part was a rush. Softened again on 25 November, at the owner's word (issue
  229: "far too fast; there's no time to enjoy the night view"): the same way flown in 40 s where it was 30, at 0.45
  where it was 0.6, so the city high up passes at under half the speed it did (some 40 m/s at 400 m, not 90), each
  shot at least 6.5 s, 40 s from the air before the land shot. Timed by the game's clock, in seconds, never by frames: a
  120 Hz display sees the length a 60 Hz one does. A first visit and a later one see the same film; a key, a tap or
  the skip button is the way to pass it (`tools/walk_play.js` measures both: `WALK_ONLY=film`).
- *The beats.* `over` (12.4 s): from 600 m over Omotesando, the whole district to the horizon and the title. `glide`
  (11.5 s): down towards the station's towers. `edge` (6.5 s): at the deck's height to the north edge of SHIBUYA SKY's roof,
  its lit parapet ahead, and over it. `dive` (9.6 s): down the tower's face and out over the crossing to
  above where you stand, the crowd gathered at every kerb, and the walk turns green under you. `land` (6.5 s): straight
  down into the surge onto your shoulder, still looking across the crossing until the last second (`lookHold`), never
  tipped onto the tops of heads: its look at most 20 degrees under the horizon all the way down (overture.js
  `LAND_DOWN`), or the chase camera's own where that is steeper. Without the bound the look mixed toward the chase
  camera passed 61 degrees down from 21 m at k 0.68 (issue 239); `tools/walk_open.js` and `tools/walk_play.js` read the
  whole shot at every hundredth of it and fail past it (`tools/land_pitch.js`). Its way keeps clear of the roofs and of the trees' crowns: a first way down from the
  station's side passed through the twenty-metre zelkova on that corner.
- *A map without a map.* A few of the places the walk can take you are named as the camera passes over them
  (SHIBUYA SKY at 229 m, Hikarie, Cerulean Tower, Dogenzaka's 109, Center Gai, Hachiko): a point on
  the place, an amber stem, its name in its own script and in the title's type, faded in and out over its seconds and
  gone when it leaves the frame. Six, never more than three at once: what the walk offers, not a tour.
- *Its own sound.* A score of its own (film-score.js): E major on a glass bell over a piano's arpeggio, where the
  story's is a minor piano alone; rising, never striking; the crossing's birds as it turns green; let go into the
  street's own sound as you land. The loading cue goes as the walk sets out.
- *Never in the way.* Any key or a tap eases down to your shoulder in under a second. With reduced motion or
  `?overture=0` the crane comes down from the title's view as before; taken up from the story's last card, on a fresh
  page too, the walk goes on at the kerb without it, as it does in place. The walk's own people are out in it already. The
  camera does not come down to the kerb before the level you stand in is drawn: the film holds at the top of its last
  shot while it is not, six seconds at most. Its score is rendered and its parts compiled while the hour and the sky are
  chosen, so Set out plays it at once.

What was taken, and from where (design only; nothing of their look, words or code): the opening that comes down from a
whole city to a few people in it (*West Side Story*, 1961, which opens looking straight down on Manhattan and comes
down into one playground; a city sandbox game, 2013, whose change of character drops from the map's height to one
person in the street); the unbroken flight of the FPV drone one-takes (*Right Up Our Alley*, 2021, one flight through a
whole building); the fly-to of web maps and globes for its pace (above; the idea, from the paper, not code); and the
viewpoints of the historical open-world games, from which the city round you is shown and its places put on your map, for
the names. On the page: `cities/shibuya/city.json` `game.walk.overture`, `web/game/overture.js` (`fly`, `marks`, guide
`none`, the title's `style: card`, `{tokens}` the game fills, the hold for the level), `web/game/game.js` (`startWalk`,
`walkFilmMake`). `tools/walk_open.js` takes a still of each shot and checks the camera's clearance over the roofs and
from the trees' crowns (`FILM=1`: the whole film with its score); `tools/walk_play.js` sees it play and a key or a tap end it.

**The title's ways in, one list (November 2026).** On a phone the walk's button stood taller than the episode's (its
second line wrapped under it), and on a desktop the title's ways in were three widths and three looks: an amber one, a
paper one, a grey one. The owner asked how a AAA game sets this, and for the walk first while the episodes are being
finished. A main menu in a game of that kind (the story-driven action and open-world games of 2020, among others) is one list
over the live scene: every entry in one type and size, one under another, one entry selected from the start and the
selection the only thing lit, moved by the arrows or the d-pad and pressed by Enter or A. Adopted (`story.css` "the
title's ways in", `walk.js`, `game.js` `titleLead`): the ways in are one list, every row the same width and height and
each in two lines, its name and a word on it (*Walk Shibuya · No story, any hour, any sky*; *You came late ·
The story, 7 frames, one evening*). The story is the first row and the one Enter and a pad's A take, with the amber
hairline and the Enter key on it; the walk, the options and the credits are under it, and while a case is going *Continue* stands over
both (since: *The menu, by what this browser has done*, under *The title, as a game opens*). For a while, as the episodes
were being finished, the walk led the list; for the launch the owner put the story first again (November 2026): the
story is the game and its hook, the walk the evening round it, open from the start since it spoils nothing, and taken
up in the same night from the story's last card, as an open world's free roam goes on after the end. The
hand put on another row (the mouse, Tab, up and down, the d-pad, which moves on from the first row rather than from the
portraits) fills that row with the amber and takes the key with it. On a phone the rows run the card's width, 64 px
high, over the 44 points and 48 dp a touch target asks (Apple's and Google's guidelines); on a phone on its side they
stand side by side, still one size, so that every way in is on the screen. What the list opens is set the same way:
the walk's step (its hours and skies even tiles, the name over the hour, Set out and Back two halves of one row) and a
closed case's frames (two even columns), each as wide as the list. `tools/walk_play.js` and `tools/title_menu.js` fail
a list not led by the story with the walk under it, or rows not all one size (`walk.js` puts its row after the story's;
`story.js` gives the story's row the lead unless a case is going).

**Your car and the helicopter (November 2026).** The owner asked for the walk to drive and fly as well. Worked from first
principles rather than from the old free game's panels:

- *Each way of getting about is a scale of looking.* On foot the hundred metres of the hero level take minutes and every
  kerb is seen; a car crosses them in seconds and shows the streets as a sequence; the helicopter shows the district as
  a map. A free roam is richer for all three, as long as the map round you can be built as fast as you cross it: a car's
  50 km/h is well within what the map loads round a walker, and from the air the far streets are the simplified middle
  distance they are built as (docs/PERFORMANCE.md). On a phone both keep to its district, as walking does.
- *The way in is a thing in the street, not a menu.* Your car waits at a kerb by the crossing (`game.start.car`); the
  helicopter stands on the pad on SHIBUYA SKY's roof, up the SKY GATE lift, which makes the lift a way somewhere as well as
  a view. E (or a tap on the prompt) gets in beside either, and out once it has stopped or landed. The car can be called to
  the kerb nearest you from the menu (*Bring your car*), as a free ride's own car or a whistled horse comes; the
  helicopter is not called (it has a place to stand, and finding it is part of having it), but left anywhere and walked
  far from, it is back on the nearest pad when you come by one again (`heliToPad`).
- *Nothing to fail.* No police, no damage, no fuel, no timer: a bump is said and forgotten, R puts the car back on the
  road, and a person in the road stops the car rather than the car stopping them.
- *One interface.* The keys for each are shown once at the foot of the frame, the first time you are in it on a walk, in
  the walk's own line (not the old game's coach and dashboard); the corner under the hour gives the one number each
  needs, the speed, and in the air the height over the ground to set it down by (and the rotor while it spools up). On a
  phone the stick drives or flies, and beside it are the hand brake, the horn and the view in the car, up, down and the
  view in the air.
- *The story keeps none of it.* In an episode nothing but the story's own rides are offered (`currentAction`: an action
  marked `walk` passes on the walk only).

What the games that do this do, and what was taken (design only; nothing of their look, words or code): a city sandbox
game's one key to get into whatever stands beside you and out again anywhere, and its aircraft that wait on pads and
roofs (the pad on the roof, adopted; taking anyone else's car, not: this is a calm walk, and a camera's owner does not
steal); a gangster remake's free-roam mode and a futuristic role-playing game's own car called to you (adopted as Bring your car);
a frontier western's horse that comes when whistled but is otherwise where you left it (the car stays where it is
parked); an open-world racer's and the flight simulators' instruments reduced to what the moment needs (one line under the
hour); the contextual prompts already used by the story (shown when the action is possible).

**The walk's menu and its camera (issue 147, November 2026).** The launch review of the walk (issue 134) found its
menu to be the old free game's settings panel under a good head: headed "Paused", a paragraph before the first button,
eight hours, a slider and the browser's own date field, ten weathers, the clock's speed, who is played, the crowd and a
table of every key, two and a half screens long on a phone with the hour and the sky under the fold. It is now the
story's own screen (`web/game/walk.js` `menuMake`, `web/game/story.css` "the walk's menu"), in the title's Options'
tokens: headed Walk Shibuya over the hour in the display face, the place, the date and the sky; then the hour and the
sky as the step before setting out offers them (Blue hour, Night, Now; Clear, Rain), with **Any hour, any sky** one
level down (a slider for the minute of the same evening, seven skies); Continue, your car to the kerb and the way into
the story; **Options** (the sound, the words' size and backing, the frame rate), **Keys** or **Controls** (the walk's
own: on foot, the car, the helicopter, the seat) and Credits folded under them; beside these, the walk's stories and
tonight's timetable. The page's one sound switch, frame rate and words' sizes are moved into it, each with its one
handler. The date, the clock's speed, who is played, the crowd, live weather and the old table of keys stay in the
map's panel, which is `?walk=1`'s.

The camera's panel lay over the lower two fifths of a phone held upright and three fifths of one on its side. By touch
the frame is now the photograph's: the shutter is the story's own round button under the right thumb, Done and Adjust
stand at the head of the frame, the lens's settings (the hour, the lens, the aperture, the distance; Turntable, Grid,
Show me) are a strip under them that is put away until Adjust is pressed, and the stick stays to move the camera.
`tools/ui_fit.js` and `tools/walk_play.js` fail photo mode when its controls paint over more than a fifth of a
desktop's frame, a sixteenth of a phone's with the settings away or a quarter with them out, or when any of them lies
over the centre cell of the thirds. Stills: `docs/images/issue-147-phone.jpg`, `issue-147-side.jpg`,
`issue-147-desk.jpg`. Not checked: a real phone's safe areas, Safari, iOS.

**Your car in plain sight (November 2026).** The owner found the car's call too well hidden: it was a line in the menu,
and a player who did not open the menu never learnt the car would come. Now it is the first of the walk's buttons at the
top right (*Your car*, with C on a keyboard; on a phone its icon over the camera's), shown whenever you are on foot, and
C is in the keys' line as you set out. Called, it does not appear at the kerb: it comes up the kerb's lane over the last
twenty metres, in at 30 km/h and slowing evenly, and stops beside you with a toot (`game.js` `bringCar`, `carComing`),
as the cars that come when called in the open-world role-playing and gangster games arrive rather than appear. Where there is no room to
come from (traffic there, a wall), it stands at the kerb at once, as before. Mr Oda's story (below) sends you to it.

**People with something to say (November 2026).** The owner asked for the walk to have people to talk to, with stories,
and a speech mark over those who can talk, as the big open-world games do. Worked from first principles:

- *A street with nobody to talk to is a set.* What makes a crossing a place is its people, and the walk had only the
  crowd going by. So a few people of this evening stand where they would: Mei, waiting at Hachiko for a friend who is
  late; Riko, the friend, waiting at the station's Hachiko exit across the crossing; Mr Oda, a retired taxi driver who
  still comes down at night with a can of hot coffee; Shun at his shop in Center Gai; Yuna at SKY GATE's lift; Taro, a
  photographer on the roof by SKY EDGE; and Aoi at the arch, with a word in passing.
- *Small stories in parts, each asking one thing the walk can do.* Mei's (*Which Hachiko*) crosses the scramble on the
  green, twice; Mr Oda's (*Once round by car*) drives your car to 109; Shun's (*The shot everyone takes*) is a photograph
  of the crossing from in it or from high up; Yuna's (*From the fourteenth floor to the forty-fifth*) is the lift to the roof; and Taro's (*Above
  the crossing*, added at the owner's asking) is the helicopter on the roof's pad, flown out over the crossing and the
  crossing photographed from the air (the camera holds the world still while you frame it), then set down on the roof
  again to show him: it takes only a photograph taken from the helicopter, over the crossing and sixty metres up or
  more, never one from the roof on foot. So the side stories are how the walk's ways about are found, as an open
  world's first side quests teach its systems.
- *One night's line, one story at a time (the owner's word, November 2026).* At first every one of them could be begun
  at once, and the owner, having talked to everyone, could not keep what each had asked: five errands to remember is a
  list, not a story. Now they are one line in a fixed order, on foot, by car, through the lens, up the tower, into the
  air: *Which Hachiko*, *Once round by car*, *The shot everyone takes*, *Forty-five floors*, *Above the crossing*. Only
  the story under way (else the first not yet told) has a part for you; the amber mark is over that one person, and
  everyone whose story is still to come has a word for you if you stop (`wait`) but no mark and nothing to do. Each
  story ends on the person the next is with: Mei sends you to the old man with the coffee who watched the two of you,
  Mr Oda to Shun because you carry a camera, Shun to Yuna for somewhere higher than the café, Yuna up to Taro on the
  roof (her last part is his to say, and his own story follows it), and Taro closes the night: *on foot, from a car,
  off a roof, from the air*. Before a story is begun the corner says who has it (*Mr Oda has something to say · 40
  m*), so there is always one thing to do and the metres to it. A browser that began several before this keeps them
  and goes on with the first of them in the order.
- *Nothing of the case in any of them.* Walked before the story they spoil nothing; walked after, they undo nothing.
  Their theme is the evening's own, lightly: two friends waiting on two sides of one name, which is what the story is
  about, without a word of it.
- *Found, never owed.* A speech mark over the head of whoever has something to say: amber, its dots breathing, while they
  have a part of a story for you (seen from 18 metres), pale for a word in passing (from ten); their name and what
  they are under it once you are within eight metres (24, 18 and 11 until the owner asked for the talk's marks only when
  close, 22 November 2026). Every mark keeps the picture's perspective (docs/MARKS.md, `marks.js`): never over the
  player's body or anyone nearer the eye than its point. A mark is only ever over someone the player can see: their head
  in sight of the lens (a ray against the city's solids, `ctx.seen`, asked every eighth frame), and it fades in and out
  over a quarter of a second as they step behind something. It was seen from 42 m and through anything: on SHIBUYA
  SKY's roof Taro's mark stood over the glass with him out of sight behind the heliport's deck, a few pixels of a man on a
  phone if he was seen at all (the owner's report, November 2026). E (or a tap on the prompt) beside them opens the talk in
  the story's own box, with the story's conversation camera cutting between you. What they asked sits under the hour in
  the corner, with the metres to it and the key that does it; the line turns amber when it is done, and the corner then
  sends you back to them. Where they are on another level, as Yuna is at the lift's foot when you have done what she asked
  on the roof 226 m over her, the corner names the way (*Down the lift to Yuna*) and its metres are to the lift's stop on
  your level (`ctx.via`, from `game.json` `lifts`); it read *Back to Yuna · 15 m*, the metres in plan to a point under
  your feet. Someone sent on ahead (Riko) is there when you come back, never seen going. The last part said,
  the story's name comes up over the street with how many of the walk's stories you have heard (*A story of the walk ·
  1 of 5*; the last, *Every story of the walk told*). Where each has got to is kept in this browser; no story has a
  clock, a fail or a reward. The walk's menu lists them in their order as a game's journal lists its side stories: each
  by its name, ticked when told, the one under way with what was asked, the next with a word on where to look (*By
  Hachiko, someone is looking for a friend who is late*), the rest *later tonight*; never a pin on a map.
- *The street talks too.* The overheard lines of the crossing (`game.json` `chatter`: *Meet at Hachiko? Everyone says
  that.*) are drawn on the walk, in the walk's glass and type rather than the old game's white bubbles. Each line is
  said by someone standing there: of the crowd drawn within five metres of where it is said, in the lens's frame and in
  sight, the nearest (the next nearest for the other side of a conversation), and the bubble follows them as they walk
  (`game.js` `speakers`, `places.js`). With nobody there in sight, nobody says it, and a line said off the side of the
  screen is not shown: on the roof's empty deck at night a visitor's line hung over the glass, held at the screen's edge,
  a bubble over nobody. (The roof has no visitors yet, so its two lines wait for some: a follow-up.)
- *Which way, not only how far (November 2026).* The corner's line said the metres to what was asked and nothing of the
  direction, so a player with 190 m to go turned round to find it. Beside the metres there is now a small amber needle
  that turns as you turn, up being straight ahead (`walk.js`, the bearing from `walktalk.js` `errand`), the job a
  compass bar does in an open world, without the bar: one thing to point at, and it is the one thing asked. Someone on another level is not a bearing
  on the map: with a lift between you, the line says *Up the lift to Yuna* and the needle and the metres are to the
  lift's stop on your level; with none, the needle stands up or down and the metres count the height (`walktalk.js`
  `toward`). On the roof the errand counts the deck (238 m), not 46F, where the lift lets you out under it.
- *The places have their own words.* Hachiko's statue, the Center Gai arch, the GEO COMPASS, the CLOUD HAMMOCK and the
  escalator to SKY EDGE each had a few lines of their own (`game.json` `spots`), kept off the walk with the old game's
  passport; E beside them now reads them on the walk too, without the passport's stamp.
- *A photographer's list: the views of Shibuya.* Photography is the trade of the one you play and the walk's own verb, so
  besides the stories the walk keeps a list of six views to find with the camera, as an open world keeps its landmarks
  to photograph (a superhero open world's landmarks, a samurai open world's vistas): Hachiko, the Center Gai arch, 109 at the fork,
  SHIBUYA SKY from the street, the scramble from SKY EDGE and the GEO COMPASS (`game.json` `walk.views`). Each is found
  the first time a photograph has it in frame from where it is seen (from beside the statue, from the street for the
  tower, from the roof's edge for the crossing), with its name over the street (*A view of Shibuya · 2 of 6*) and a
  chime, and a small copy of the picture kept in this browser. The walk's menu shows them as an album under the stories:
  each found view as its own picture with when it was taken, each still to find as a dark frame with where to look.
  Nothing is owed: no view gates a story, and none is on a map.
- *The street's own moments (November 2026, the owner's asking).* Every two or three minutes on foot, someone of the
  street has a small favour to ask, as an open world's random encounters come to you on the road (a frontier
  western's strangers, a city sandbox's random events, a Tokyo crime saga's street events): Chloe and Sam from Melbourne want their
  picture taken with the crossing behind them, Mrs Endo one of herself for a grandson who says she never sends him any,
  Ren asks whether SHIBUYA SKY is this way, and Chloe and Sam where the famous dog is (`game.json` `walk.events`). Each
  walks in to where they would stand at one of three corners of the crossing (`event_spots`), from a dozen metres off
  along a clear way on foot (off the road, nothing in the way), out of your sight and 30 to 110 m from you; their mark
  is paper with amber dots, between the story's amber and a word's pale one, and when you first come within eighteen
  metres they call out (*Excuse me, dear?*). Done, or given up on, they walk off together along the first clear way, 26
  m off or else 14, in your sight (only a walk in has to start where you cannot see: a walk off that waited for a way
  out of sight kept the thanked standing in front of you), and are put away once nobody sees them. A photograph's favour takes the corner's line while it lasts (*Photograph Mrs
  Endo*, then *Show Mrs Endo the picture*) and gives it back to the story after; the way is asked with two answers to
  choose, and the right one is thanked, the other shrugged at. One at a time, never during a talk, and nothing kept:
  left for two and a half minutes or walked away from, they go, unseen.

**The walk's way in (November 2026).** The owner proposed opening the walk with a friend running up, *sorry I'm late*,
showing what there is to do, then called away by someone else, leaving you free. Reviewed against what the best open
worlds do and against this story:

- *What is right in it:* a welcome inside the world rather than a card of instructions (the diegetic opening of a
  frontier western, a city sandbox's first calls, a superhero open world's voice in the ear), a person's warmth before the
  freedom, and an exit that hands you to the street.
- *What would cost the story:* *you came late* is the story's own first line, Sumiko's, the hook the whole case turns
  on, and a friend saying it first on the walk wears it out; Kagami has no friend in the story (the arc is a person who
  answers no one but the office), so a friend on the walk is lore the story then contradicts, whichever is played first;
  a tour of everything at the start is the info-dump the best games have dropped for teaching each thing when it is
  needed (the walk's storyline already teaches crossing, the car, the camera, the lift and the helicopter, in that
  order); a scene on every walk is a toll on the second; and a companion who runs up and walks beside you through the
  crowd is a person to animate, path and keep out of the crowd for a scene of thirty seconds.
- *Adopted:* the office rings, the one voice Kagami answers, in the voice it rings in in the story, as you come down to
  your shoulder (`game.js` `walkIntro`, `game.json` `walk.intro`): *Kagami? The office. Thursday's kerb is off; they've
  moved the works. So there's nothing on tonight. / You're at the crossing already, aren't you. Of course you are. /
  Your car's at the kerb by Hachiko if you want it. Call it and it'll come.* (the corner's *Your car* lit and breathing
  while it is said) */ Take the evening. Photograph something nobody's paying you for.* Four lines, each passed with E
  or a tap. A first version ended on *People round the crossing will talk to you, if you let them*, and the owner found
  it abrupt: a line that explains the game to the player, in a voice that would not say it. The call now ends on the
  street instead (`introEnd`): the view eases round to whoever has the first story, Mei by the dog, and she calls out
  (*Excuse me! Sorry, have you got a minute?*), her amber mark over her and the corner saying *Mei has something to
  say*. Any turn of the mouse or the stick takes the view back at once. What the line said, the street now shows: every
  story's giver calls you over the first time you come near while it is their turn (`bark`), as the people of an open
  world bark. The first time from the title
  only: not from the story's last card, not on a page opened straight onto the walk, never a second time in a browser.
  The warmth is the office giving the one who is always *out on a job* an evening, which is Kagami's arc touched once,
  lightly, without a word of the case.

What the games that do this do, and what was taken (design only; nothing of their look, words or code): a Tokyo crime
saga's substories, short comic or touching stories in two or three beats met in the street, which
teach the city's pastimes; a frontier western's strangers, met where they live, whose stories go on when you come
back; the open-world role-playing and samurai games' marks over whoever has something for you, which appear as you near
them rather than on a map; the Tokyo and Shibuya role-playing games' Shibuya, where the crowd's own words float over
it as you pass. Adopted: a story in parts met in the street, each part one thing to do with what the walk already has;
a mark that shows only near and fades by distance; the corner's one line for what was asked; the menu's list of the
stories with a word on where to look (the crime saga's substory list, the samurai game's tales); the overheard words over
the crowd. Not adopted: a map of marks, rewards, or a mark over every passer-by (the crossing has hundreds,
and a mark on each says nothing).

On the page: `web/game/walktalk.js` (the stories, the marks, what was asked and its checks), `cities/shibuya/city.json`
**The walk's words over any picture, a phone's captions, and the notch (issue 154, November 2026).** Three things of
one kind, left from issues 114 and 134. *The walk's corner* (the place, the hour, the date, tonight's line, what was
asked and its metres), its keys, a name over the street, the marks' names and a call now carry the story's own shade
(`--halo`, `--halo-small`): the owner's still had what was asked across a lit red sign. `tools/legible.js` measures
them with the story's words: the faintest is the keys' line, 6.3:1 on pale paving and 4.3:1 on white (4.5 and 3 are
asked). *On a phone a line said over the picture* lay across the legs of the one you play, 262 px up from the foot of
the screen; it now sits under the corner's words, the goal's or the walk's, wherever they end (`hud.js` `put` measures
them, `--under`), over the sky and the buildings, and stays over the thumbs only while the camera is up, when the head
of the frame is the finder's. The other place it could go, lower, has no room: under the player's feet are the stick
and the buttons. *The notch*: `tools/ui_fit.js SAFE=1` tells Chromium the safe area of a notched phone (47 px at the
head and 34 at the foot upright; 47 at each end on its side) and fails any word or button under it. It found the
title's card under the notch of a phone on its side, cut off at the screen's left edge, its five ways in running out
of their boxes once moved clear, tonight's line in the corner and a giver's call wider than their boxes; all fixed.
The walk's corner itself was already clear of it. Stills: `docs/images/issue-154-phone.jpg`. Not checked: a real
phone, Safari, iOS.

**The walk's first ten minutes (issue 146, November 2026).** The launch review (issue 134) found that the walk's first
minute taught the keys and said nothing of what there is to do: a player who did not press Esc could leave after two
minutes having seen a crossing and nothing else. The rule since, from first principles: one thing offered at a time, by
the world before the interface, and always one line in the corner that says what it is and how far. The sheet the walk
is held to, and `tools/walk_play.js` plays:

| By | What the player has met | How it is offered |
| --- | --- | --- |
| the first minute | where and when they are; that the night has a timetable; that someone here has something to say, who, how far and which way; their car | the corner: the place, the hour, the date and the sky; under the date tonight's next moment from an hour before it (*CROSSING LIGHT · 21:30*; on a phone its name and time on one line); under that the one line of the storyline with its metres and its needle (*Mei has something to say · 30 m*). The first time from the title the office rings (four lines, *Your car* lit while it is spoken of) and the view eases round to Mei, who calls out. The keys once at the foot of the frame; on a phone one line for the thumbs, not two |
| minute three | a talk in the story's box; the crossing on the green; the seat | *Which Hachiko*: Mei by the dog, Riko across the scramble, back. Mei stands nine metres from the free place on Hachiko's wall: a pale mark over it from twenty metres, named from eleven (*Sit · Hachiko's wall*), until it has been sat on once in this browser; the prompt from 2.4 m. A street moment may come up to them |
| minute ten | their car driven; the camera; a view or two of Shibuya found; a moment of tonight seen or named; the menu | *Once round by car*, then *The shot everyone takes*; each view found is named over the street and kept in the menu's album; the timetable's moment is named over the street as it begins; Esc holds the hour, the sky, the stories, the album and tonight |
| after | the lift, the roof, the helicopter | *Forty-five floors* and *Above the crossing*, the storyline's last two |

Nothing in the sheet is a card of instructions, and nothing is said twice: the office rings once in a browser, a
giver calls out the first time you come near while it is their turn, the seat's mark goes once you have sat. What the
sheet still lacks, kept as an issue: someone already sitting on the wall beside the free place (a seat for the crowd on
the stone, or one more person inside a phone's memory), so that the seat is offered by a person and not by a mark.

`game.walk` (the stories in their order, the people's parts, their lines and what each asks: `talk`, `go`, `drive`,
`up`, `photo`, `meet`, `next`; `wait`, a giver's word before their turn; `views`, the photographer's list; `events` and
`event_spots`, the street's moments; `intro`, the office's call), the
walk's own people in `game.npcs` (`walk: true`: not in the story at all, neither drawn nor loaded nor in the crowd's
way), `web/game/walk.js` (the corner's line, the told card, your car's button). `tools/walk_play.js` plays Mei's story to
its end, takes Taro's photograph from the helicopter over the crossing, and calls the car from the corner.

**Somewhere to sit (November 2026).** There was no bench within 150 m of the crossing, and sitting existed only for a
theatre's seats the map does not have. The best open worlds give the player places to stop and look: a frontier
western's benches and camp seats, where the camera stands back and the world goes on round you; a samurai
open world's haiku spots and vistas, a seat with a framed view and the head free to look round it; a Tokyo crime saga's
places to stop in its red-light district, where watching the street is the thing to do. Worked from first principles: the crossing
is a show that repeats every two minutes (the crowd gathers at the kerbs, the lights turn, everyone goes at once), and
the place to watch it from is where the people of Shibuya watch it, at ground level from Hachiko Square.

- *Where the real people sit.* People sit on the low granite wall round Hachiko's bed (the hero level's own, `city.py`
  `HK_BED`: 0.48 m over his setts, built from photographs of the square, 2020-25). The bed is behind him as he looks
  north-east to the station's Hachiko exit, so most of its wall faces the bus street or the station; the one stretch
  that looks at the crossing is the outer corner of its end on his left, sat across with the legs over the corner,
  facing north to the scramble 40 m off. That is the seat (`game.json` `hero[].perches`, from
  `cities/shibuya/city.json` `game.hero`). Nothing is added to the ground and nothing stands in the crowd's way: the stone
  was there, and you sit on its edge with your feet on the setts. Tried and left out: the end blocks' long sides (they
  face north-east and east, away from the crossing) and the round planters (a stainless rail stands round each).
- *Found, never owed.* E beside the end of the wall (or a tap on the prompt): *Sit and watch the crossing*. Only on the
  walk (`walk: true`; `currentAction` keeps it out of the story's episodes).
- *A calm camera that frames the show.* Seated, the camera stands on a tripod a few metres behind you and to your left, at
  eye height and tilted a few degrees down: you sit at the side of the frame, the crowd fills the middle and the screens
  stand over it, and the aim swings just enough to keep you in the frame on a narrow screen. (Tried first: straight
  behind your shoulder, where the bed's stone lantern, 0.9 m behind you, filled the view.) It breathes a few centimetres, eases in a little
  when the lights turn and everyone goes, and back out while the crowd waits. A drag (the mouse, or a finger on a
  phone) turns your head and the view with it; let go, and after five seconds it drifts back round to the crossing.
- *Time passes if you want it to.* Held, Space (on a phone the *Time-lapse* button where Jump stands) runs the evening's
  clock at two and a half minutes a second: the blue hour goes to night in about twenty-five seconds, the screens and
  the shopfronts coming up, while the crowd keeps its own pace so that the crossing still reads.
- *Out again at once.* E or a tap on *Stand up*, and you are on the square where you stood.

What was taken (design only; nothing of those games' look, words or code): the bench's sit action with the camera
pulled back to frame the world (a frontier western); the seat with a composed view and free look, recentring when
left alone (a samurai open world); watching the street as a pastime in itself (a Tokyo crime saga). Not taken: a rest that heals or
saves, or a cut to black. On the page: `web/game/perch.js` (the seats, the shot, the time-lapse), `web/game/game.js`
(`sitDown`, `standUp` with a perch, its action, its camera branch); `tools/walk_play.js` sits on the wall, checks
the shot, the drag, the time-lapse and the crossing's all-walk from the seat, and stands (`WALK_ONLY=sit` for that
alone).

On the page: `web/game/walk.js` (its step on the title and its corner of the street), `web/game/game.js` (`startWalk`,
`walkOnFromStory`, `walkDress`, the old game's keys kept out), `web/game/story.js` (`release`), the styles at the end of
`web/game/story.css`. `tools/walk_play.js` plays it by mouse and keys on a desktop's page and by touch on a phone's;
`tools/story_play.js` takes the last card's walk up in the same night.

#### Tonight: the night's timetable (November 2026)

The walk's night keeps a few things to a time, by the walk's own clock (`game.js` `clock`): whatever hour the player set
out at (the blue hour, the night, now in Tokyo) or set the menu's clock to, and at whatever speed. Nothing is kept of an
evening: what is shown is worked out from the minute, so a moment comes round again when the clock is set back.

| Time | Tonight | What the player sees and hears | Real Shibuya, and the source |
|---|---|---|---|
| 19:00 to 22:00, on the hour and the half hour | CROSSING LIGHT | SHIBUYA SKY's eighteen searchlights over the roof (`web/lights.js`, `light_show`) | 18 searchlights from 19:00 on the hour and the half hour, the last at 22:00: nippon.com gu900265 (2023-12-08), Time Out Tokyo "Shibuya Sky" (2025-03-21). Each show's length (about five minutes in one old guide) is uncertain; the map keeps ten |
| 21:00 | The shutters come down | Two fifths of the streets' shopfronts go dark a shop at a time over four minutes (a sixth already at 20:00, a fifth at 22:00, an eighth at 23:00; the rest, the convenience stores, bars and discount stores, all night: `web/buildings.js` `shopOpen`) | SHIBUYA109, Scramble Square, MAGNET, Hikarie ShinQs and the Tokyu Food Show: shops 10:00 to 21:00 (shibuya109.jp; walkerplus ar0313s370436; tokyu-dept.co.jp; gltjp.com 10489, 19617). Restaurant floors to 23:00; MEGA Don Quijote 24 hours (gotokyo.org 1879). Center Gai's own hours are not published: the shares are an assumption |
| 00:00 | The screens go dark | The six screens round the crossing go out, and their sound with them (the screens' `hours`, `pipeline/screens.py`) | The crossing's screens are sold 9:00 to 24:00: yunikavision.jp (2024-12-24), ooh-portal.jp's pages for Rakuten Vision, Starts Vision, 109 Forum Vision |
| 00:33 and 00:48 | The last Yamanote trains | The last train of each loop comes in to its platform said to be the last (最終電車, in the platform's voice and caption), and none runs after it until the first, about 4:30 (`web/game/trains.js` `setNight`) | JR East's timetable (December 2026, timetables.jreast.co.jp tt0808): the outer loop for Shinjuku and Ikebukuro 0:33, the inner loop for Shinagawa 0:48, weekday and weekend. The first trains' times are approximate |

Researched and not taken as moments: the Ginza line's last train (0:02, to Ueno) and the Den-en-toshi line's (0:25, to
Saginuma; transit.yahoo.co.jp timetables 3270 and 3161), which the map does not run; SHIBUYA SKY's last admission
(21:20) and close (22:30, gotokyo.org 1749), not seen from the street; the screens' synchronised slots, which are
bought by advertisers rather than kept to a clock (shunkosha.co.jp, 2026-04-08; the map's own joint slot every two and a
half minutes stays); a meeting crowd at Hachiko on the hour and a rush before the last trains, for which no count was
found. Seibu Shibuya's A and B wings closed for good on 30 September 2026, and Tokyu's department stores before it.

How it is told, from the open worlds whose towns keep hours (design only, nothing of their look or words): a frontier
western's and a samurai game's worlds that change by the hour without saying so, and a Tokyo crime saga's
red-light district, whose night has its own places and people; the life-simulation and time-loop adventure games' shops that close and
events kept to a clock the player learns. Adopted: the world does it by itself, from its own systems; a quiet word a few
minutes before, in the walk's corner, under the date in its mono, never over the storyline's line and never more than
one (*CROSSING LIGHT · 20:00 · SHIBUYA SKY's roof*, then *Now · ...*); its name over the street as it begins, as a story
put away has; tonight's timetable in the walk's menu under its stories, the next in amber. Two at one minute (21:00's
show and the shutters): the one that comes once a night has the line. Not adopted: a countdown, a marker on the map,
a reward for being there.

On the page: `web/game/tonight.js`, `cities/shibuya/city.json` `game.tonight` (the moments, their words, the
Yamanote's last and first trains), the styles after the walk's stories in `web/game/story.css`.
`tools/tonight_play.js` sets the clock to just before each moment, checks it happens, and takes its stills on a desktop
and a phone.

**The koban (December 2026).** The police box at the corner of the square (Shibuya Ekimae Koban, the hero level's
`scramble_x_koban`) has an officer who watches the crossing, as the real one does at every change of the lights. On the
walk the city now notices you a little: step into the Scramble's box while the cars have their green, or cross the
traffic away from any signalled junction, and within 90 m of the box a pea whistle is heard from its direction, the
officer's word comes up in the toast, and a mark under the hour says *Noticed*; keep at it and the word gets firmer and
the mark says *Watched*, in signal red. Your car through a red within sight of the box is noticed at once, the officer's
word in place of the car's own. Nobody is chased and nothing is lost: wait at the kerb and in about twenty seconds you
are forgotten, the mark's hairline emptying as it goes. The walk's quiet is kept: a walker caught in the box as the walk
ends is given the first seconds of the traffic's green, and a step off the kerb is not a whistle (`web/game/koban.js`;
`game.json` `walk.koban`; `tools/koban_play.js` plays every case on a desktop and a phone).

**A car of the traffic (December 2026).** On the walk a car standing in the traffic, at a red or in a queue, can be
taken: E (or a tap) at its side. Within six metres of it the whole car is made out of sight with its driver at the wheel,
one of the street's own cast, and its shaders compiled and its pictures sent at the head of the page's queue, so E swaps
it in that frame (`game.js` `prepCar`). The driver gets out of the seat on their side onto the road by the door, turns
round on the spot to the car, an arm up after it, and calls after you in Japanese: a bubble over their head with the
words in the player's language under it, and the browser's Japanese voice where it has one. Then they step back to the
kerb and watch the car go. The street notices: the people within sixteen metres turn their heads to it and those nearest
stop a moment; the cars queued behind it in its lane give a short double toot. Within sight of the koban its officer
notices too (a whistle, the officer's word, the mark under the hour), and the mark fades as any does, sooner once you
are out of the car, and not while the car is driven over 45 km/h in sight of the box. Nobody is hurt and nothing is
chased (`web/game/taken.js`, `koban.js` `note('take')`; `tools/take_car.js`, and its beat in `tools/walk_play.js`). The
cars have no door of their own to open (blender/build_vehicles.py makes the body one surface, the side glass one pane
across both doors); until a door is cut, the driver passes through where it is.

**Fares (December 2026).** A taxi taken from the traffic is a taxi you can work. At its wheel its roof light is lit for
hire and the walk's corner shows its meter under the speed: 空車 in a vacancy light's soft red with tonight's count. Now
and then (the first a few seconds in, then every ten to twenty) someone of the crowd walking ahead on your side, 35 to
130 metres on, comes to the kerb where a taxi can pull in (`game.js` `kerbNear`: clear of the scramble's mouths and the
junctions) and raises a hand for it as you come, a small amber hand and the metres over their head while they are far.
The walker is swapped for a whole person of the same body and clothes, made and warmed out of sight first, where the
walker was. Pull in beside them and stop: they come to the rear door on the kerb's side and get in, and say where to in
Japanese with the words under it in the player's language. Where to is one of the places the map names inside the drive
area (`scene.labels`: Hachiko, Center Gai, SHIBUYA109, QFRONT, Seibu, Shibuya Stream, Hikarie, Scramble Square, Cerulean
Tower...), at least 260 m by road, each named in the player's language and said by its Japanese name. The way there is
the walk's gold line by road (`routeline.js`, the goal `fares.goal()`), the meter turns to 賃走 in amber with the fare,
the place, the metres and a needle, and five dots for how the ride feels in the back. The meter is the Tokyo tariff of
November 2022: 500 yen for the first 1.096 km, 100 yen a 255 m after it, a crawl under 10 km/h counted as distance at
100 yen a minute and 35 seconds, and from 22:00 to 05:00 a fifth more (割増). Nobody tips in Japan, so a ride's worth is
what is done with the change: a smooth ride is paid with the next note up and the change left to you (お釣りはいいです), a
fair one to the next 500, a rough one to the yen with a word. A bump (`game.car.bump.*`) costs a third of the comfort,
someone hit a half; a red light run (`game.car.red_light`) costs three tenths, and within sight of the koban the
passenger says so too, as the officer does. Hard braking, a corner taken fast and speed over 70 km/h wear it down. Stop
within 26 m of the kerb there and they pay, get out on the pavement side and walk on along it, gone once out of sight.
Get out with a fare in the back and they get out too, unpaid. Tonight's fares (count, takings, change kept) and who you
have driven are kept in this browser (`localStorage` `bh-fares`, a night counted from 05:00) and listed in the walk's menu
under tonight's timetable. Three passengers are always the same people, at their hours: Ishida, a salaryman after the
last train (00:15 to 03:30), who goes as far as the map lets him; Sora, a musician late for soundcheck with her guitar in
its soft case on her back (made in `fares.js`, laid on the seat beside her while she rides), bound for the live houses'
side of the station; and Mr Kaneko (19:00 to midnight), forty years a Shibuya cabbie, who watches how you drive. Each
remembers you the next time. Their words are `dyn.fare.*` (`tools/fare_words.py` writes them into the three languages);
`tools/fare_play.js` plays a fare through, and a beat of `tools/walk_play.js` does it on the walk. The design is ours:
the side job of driving fares is a loved staple of open-world city games, and nothing of any one was taken; the tariff
is the Tokyo taxi association's published fare (a fact, no licence).

**The story's air is not the walk's.** The leaves coming down and the flock going over (`stopfx.js` `air`) are made by
the story for its episode's opening, so that a Stop catches them. The walk has no Stop, and they were left round the
walker after the title: a flock and leaves with no tree to come from, on any street, and, in a harness's held world
(`advance()` moves the world, not the air), hanging still in the middle of it. They are hidden while the walk is on
(`stopFx.hide`), and the story has them back as they were; `tools/walk_play.js` and `tools/take_car.js` fail if they show.

### The street's own people (issue 168, November 2026)

The crowd is a flow: it has no one in it. A place is remembered for the two or three people you came to recognise, so
ten of the crowd on the walk have a routine that the clock carries and that says who they are without a word
(`cities/shibuya/city.json` `game.regulars`, `web/game/regulars.js`). They are on the walk only; the case keeps its
own people.

**Who they are, and from what.** Drawn from what the Scramble holds on an ordinary evening, kept to what could be
checked in photographs and accounts (sources below) and put where the ground was checked to stand on:

| | Where | When | What says who they are |
|---|---|---|---|
| The man who waits | by Hachiko, facing the station's square | 17:30 until she comes | stands, looks to the station; turns when she is there |
| The one he waits for | out of the station | 17:51 to 18:16, a different minute each night | straight to him, and away with him |
| The station attendant | at the station's wall on the square | 16:30 to 00:50 | stands at the wall all evening; at 19:38 walks over to the busker |
| The busker | on Hachiko's square | 18:30 until moved on at 19:40; in the rain under the deck east of the crossing until 21:00 | faces the crossing; leaves after the attendant has come |
| The tissue hander | the kerb at the crossing's north-west corner | 16:30 to 20:00, not in the rain | faces the people coming off the crossing |
| The shop girl | her door on Center Gai | 20:30 to the shutters at 21:00 | at the door, then off to the crossing at 21:04 |
| The patrol, two of them | a round of Center Gai's mouth | every 12 minutes, 18:00 to midnight | walk slowly side by side (Shibuya's street-drinking patrol, since October 2024) |
| The tourist | at Hachiko | 19:45 to 21:30, once the busker has gone | photographs the dog; turns to look at whoever has stood by her nine seconds, once a night |
| The salaryman who misses the last train | on the square from 23:10 | 00:28 he makes for the station; back slowly at 00:38 | runs, stands at the station, walks back slower and stands facing it |

The walk's own people (`walk.people`, `walk.events`) and the opening of #164 are one cast with these: the walk's
story speaks with its people where they stand, and these are the people round them. Where #164's opening has a
stranger who asks for a photograph, or the one knocked down, they are a speaking part; these never speak.

**Things to find, never announced.** The time the woman comes is drawn from the date, so it is a different minute
every night and there is no telling when (`vary`, the two routines sharing one draw, `seed`, so that they meet). The
busker is elsewhere in the rain, and the tissue hander is not there at all. The attendant crosses the square at 19:38
only when it is dry, and the busker has gone two minutes later. The tourist looks round at you once a night, if you
have stood by her long enough.

**What it costs, from first principles.** A routine is data: a few rows of a clock time and a place. Where someone is
at any minute is a function of the clock alone (standing at a row's place, or on the straight way to the next row's,
timed to be there at its minute), so nobody is stepped while away: four times a second each routine's place is worked
out (a few subtractions) and nothing more. When you come within 110 m of where the clock puts someone, a walker the
crowd already has, of the body and the clothes that person wears (`wear`: one of the cast a phone has too, and one of
its changes of clothes), is lent to the routine where the camera cannot see, and given back beyond 150 m. Nobody
comes into being within 30 m of the camera, so a routine is lent as you approach. No model, texture, material or draw
is added: the lent walker is drawn in the slot it always had, and while lent it is walked straight to its goal (one
comparison a frame, `actors.js` `regStep`). At most six are lent at once; that two or three are in sight is the
routines' own doing, by where and when they are written. The beat budgets and a phone's memory are unchanged
(`tools/check.sh budget`, `mem`). A phone keeps the routines whose every place is in its district (`district.py`).

**How games do it, and what was taken.** Learned from their design, nothing copied:
- A three-day time-loop adventure (2000): each scheduled person's script takes the day and the time and returns where
  they are and what they do; a schedule is a pure function of the clock. Taken: `plan(clock, sky)`.
  (A fan wiki's page on its schedules; the decompilation project's notes on its schedule scripts.)
- A farming life-simulation game: one schedule per person in a data file, each entry a time, a place, a facing and an animation,
  with variants chosen by the day and the rain. Taken: the row (time, place, facing), and the rain variant (`if`).
  (Its wiki's modding page on its people's data.)
- The open-world fantasy role-playing games of 2006 and 2011: AI process levels by distance; an actor out of the player's cell moves by elapsed time along
  its way, not by its navigation mesh. Taken: out of reach, place from time alone. (Their construction set's wiki, "GetProcessLevel".)
- A historical open world set in revolutionary Paris: "AI recycling", a pool of full people swapped onto cheap crowd members near the player.
  Taken: a routine borrows a crowd walker, it does not bring a body of its own. (GDC 2015, on its massive crowd.)
- *Unreal's Mass*: levels of detail with a hard count per level. Taken: a cap on those lent at once.
- An open-town adventure (1999): shops and people run by the in-game clock. A place made of a few recurring people is the lesson of
  the time-loop adventure's town and that adventure's neighbourhood alike.

**What Shibuya's evening holds, and from where.** Station attendants and the Hachiko exit's koban (gotokyo.org); the
statue as the meeting place, and the queue to photograph it (gotokyo.org, japantravel.com); buskers moved on by the
police as an obstruction (Japan Times, 2002); pocket tissues handed out at exits, declining (Japan Times, 2007);
SHIBUYA109 and MAGNET shutting at 21:00 (their own listings); the ward's patrol against street drinking from 18:00,
since October 2024, in blue caps (nippon.com); the Yamanote's last trains from Shibuya (`tonight.trains`). Left out
for want of a source: a woman who feeds the cats behind Center Gai (no record of street cats or feeders there; the
documented animal of Center Gai's night is the rat), and a delivery rider between two doors (no source for where they
wait). The butsukari, men who shoulder into people at stations, are #164's to treat, not a routine's.

**Checked by** `tools/regulars_play.js`: every place a routine stands is ground a body can stand on, off the
carriageway, and every leg is walked straight on it every half metre; at each row's minute and on each leg, clear and
in the rain, you stand ten metres off and the person is there, within 1.5 m of where the clock puts them (12 m on a
leg); nobody stays lent two kilometres away; never more than the cap at once. With an out_dir it takes a still of each
at each of their hours.

## 11. The voice

- Short lines. Nobody explains the rules; they say what they saw and did, never what it means. The rules come as
  sayings (Shun's grandfather) and as things that happen.
- Sumiko's first words, at 22 and at 84, are in Japanese, then English: the same words.
- Every frame's last line is a question or a fact that reopens the case. Never a summary.
- Each speaks as they are: the girl quick and bright, the old woman dry and exact, Akira quiet and precise, Tatsuo
  short and proud, Kanbara in orders, Mr Tanaka gently and ashamed, the detective dry and fair, Shun cheerfully
  unbelieving, the office brisk. Nobody but the old woman says what they feel, and she says it once.
- Two faces for two years: someone of 1964 speaks in a serif (Newsreader, SIL Open Font Licence),
  as does what the last card finds; tonight speaks in the interface's sans. The word on the ticket's
  back is in Klee One (SIL OFL), a pencil's hand. The file under the prints is written in Caveat (SIL OFL, Pablo Impallari), a quick
  adult hand: what is established in pencil, what the player said in a fountain pen's blue-black, so a line is told
  apart by its ink, not a slant. The ticket is drawn for the story in the manner of
  a card ticket of the national railway; its wording is ours, and it carries no fare.
- The opening's first caption gives the place's own number (three thousand people at one change
  of the lights at its busiest, given as what is said: section 4 has who says it) and the
  story's hook in the same breath.
- No character speaks of data, surveys of buildings or how the map was made
  (`tools/voice_check.py`). The player's trade is photographing streets; that is all that is said
  of it.

## 12. Reviews

### The people of the places (issues 112, 171, 177; November 2026)

A place is read by who is in it. SHIBUYA SKY's roof was empty at the blue hour but for the story's people, so its two
overheard lines had nobody to say them (since an overheard line is said only by someone standing there in sight), and
Hachiko's wall offered its free place by a pale mark, not by a person (#146 asked for the world before the interface).
`web/game/visitors.js` keeps a few anonymous people where a place puts them (`cities/shibuya/city.json`
`game.visitors`), standing or seated, each with one of the cast's clips:

| Where | Who | On a phone |
|---|---|---|
| SKY STAGE, the west glass | a couple: she photographs the scramble 230 m down, he looks where she points; they say "You can see the scramble breathing." | yes |
| SKY EDGE, the west stair's landing | a photographer framing her friend against the corner's handrail; they say "Stop there, one step down." | yes |
| SKY STAGE, a west and an east bench | someone resting, facing out through the glass | no |
| SKY STAGE, the north glass | someone photographing Shinjuku's towers | no |
| SKY STAGE, the south glass | two friends, a message home, looking for Tokyo Tower | no |
| Hachiko's wall, on the walk | someone already sitting on the stone along its face from the free place, past where Nagi sits to wait | yes |

**What it costs.** No model and no texture: each is drawn as one of the crowd's own cast (`game.crowd.cast`, which the
near crowd loads anyway), a copy of a skeleton over the same geometry and pictures; never the body of one of the map's
named people. A group is made only when the camera comes within its `r`, counted in height too as a hero level is (from
the street 230 m under the roof they do not exist), one person a frame, and drawn only while within it; a phone makes
only those marked `phone` (four on the roof, the four who speak). In the story they are on the roof in frames 4 to 6, and
the Stop holds them as it holds everyone. The seat on Hachiko's wall is marked only where nobody of a place sits beside it
(`game.js` seatMarks).

**Seated on what is drawn.** The first sitter on the wall sat in the air: he was placed by the walking grid
(`nav.floorAt`), which round Hachiko's bed is one raised block a metre wider than the stone drawn, and his feet stood on
that block's air too; the check that asked the same grid passed. A seated person now keeps the floor the data gives, a
`seat` height says how high the drawn seat's top is, and the thighs slope down from the hips (`people.js`
`rig.thighDown`) until the hip joint stands 9 cm over it with the feet on the floor (a chair's pose put the hip joint
level with a 0.44 m bench, the body sunk into it). `tools/drawn_seat.js` casts a ray down through the drawn meshes from
the hips, the thighs and the ankles; `tools/visitors_check.js` and the walk's beat (`tools/walk_play.js`, for the wall's
sitter, for you on the wall and for Nagi waiting beside you) fail on anyone seated on nothing drawn.

**Mr Oda's can of coffee** (#177). He was cast with `Drink`, which the men's shared clips did not have, so he stood in
Idle with nothing in his hand. The men's file now has Rocketbox's `m_drink_idle` (`blender/build_people.py`; a rebuild
keeps every clip the file already had, since the regulars and the walk's events ask for clips no city's cast names), and
he holds a vending machine's hot can (`look.drink: "can"`, `people.js` `can`: 53 mm by 104 mm, dark lacquer, no maker's
name) rather than a paper cup.

Checked on a software renderer only (stills at 17:38 and 21:00, 1440x900 and 390x844): not on a real GPU, in Safari or
on an iPhone.

### The words checked against the street (November 2026)

Every line of the episode was read against where things stand and against the truth above, once every place but the
first was to be found from the words. What was wrong, and is mended:

- Frame 2 sent the player under the Center Gai arch for a standpoint 44 m off (the words and the place were written by
  two hands); its old man stood by the statue, on none of the blossoms Shun says he stands on. Both now agree.
- Frame 1's *You came late* was the girl's line in her own voice, so frame 7's *That was me, the first time, too* had
  nothing under it. It is the old woman's, as this bible always had it.
- Frame 4's lift girl at the store over the station could not have seen the Hayase girl go up the planetarium's roof; she
  saw her go over to the planetarium and come back with one glove.
- Frame 5 said to look north-east; the river is north of its standpoint.
- The clear umbrella is not built (see *Built, and not yet*), and two lines described it in the held crowd and on the
  crossing; they say an old woman until it is.
- The pairs counted steps between places that have moved: forty steps from her corner to the tram stop's kerb,
  twenty-five from the police box to the stool.
- The fair-play row on the scramble's stripes could no longer hold (above).

### The case checked as a detective story (November 2026)

The owner asked for the plot, the words, the hints and the places to be checked from first principles against the
best detective games. What a detective story owes its player, in one line each, and what failed it:

1. **The player draws the conclusion; the story confirms it.** The ghost-ship deduction game never says *you are right* until the player
   has said it; a courtroom adventure's witness says the contradiction only after it is presented. Here the answer to two of
   Sumiko's three questions was recited before she asked: Tatsuo said *he thought she had done it* and *she said nothing
   for sixty, because she thought he had done it for her*; the words over frame 5's picture and its note in the file
   said *each of them believed the other had done it, and kept silent*; Akira said *I thought: she has done it*. The
   challenge to the reader was a memory test, and Sumiko's own reveal (*and I believed he had done it, for me*) had been
   spent by her brother two frames before. Now each witness says only what they saw and did: Tatsuo that he let the
   lecturer confess and never asked why; Akira that he found the glove, gave himself up, and would not cross *with those
   two beside me: they would have asked her why*. Frame 5 ends on a question (*what did he find at the top?*), its note
   says what the print shows, and why he did not cross is the player's to put together (the glove, frame 3; the
   detective's *you confess that fast to keep someone else out of the room*; Akira's minute). Her half of it is hers to
   say, last.
2. **Fair play: the ending is planted.** The last card finds *her ticket for the night train* under the base plate, and no
   line before it spoke of a train or of leaving. Sumiko now says it in frame 1 (*after his lecture we were taking the night
   train to Osaka; he had both our tickets*), so what Akira *could not carry across* in frame 6 can be guessed before it is
   found, and the ticket on the card (Tokyo to Osaka, 39.10.10) is recognised. That a camera opens from below, which the
   card depends on, is said by the one who knows cameras (Shun: *it loads from below, this one: the whole plate comes off*).
3. **One place, one name.** Mr Tanaka, standing on the blossom frame 2 was taken from, said *stand where he stood*, and the
   goal said *your second print shows the place*: a player on the blossom was already where a print was taken. He now says
   Akira stood *at my old pitch, on the kerb*, the print he has just been shown, and the goal names the boy's pitch.
4. **Nobody contradicts the story's own facts.** Tatsuo is 31 and was *thirty years a foreman*: now *half his life on the
   works*. Akira's afterimage is of 2025 and spoke as if two policemen of 1964 stood beside him: he now remembers them.
   Kanbara (above). The office's *you were due there at five* against the sheet's *sunset is at 17:14*: now *late, but there*.
   Sumiko's *never to open the back of a camera* for a camera that opens from below: *never to open a camera*. Shun's
   *nobody has made one in fifty years* (rangefinders are still made): *one like it*. Frame 7's goal asked the player to
   *tell her what was in the camera* before anyone had opened it: now *carry his camera across the road to her kerb*,
   what Akira could not do. Frame 2's last line claimed a police box *since before the war*, which no source checked: cut.
   The goal and the line under it both said *no light marks this one*: said once now. Frame 5 looked for *a man in a
   site helmet*, and Tatsuo is bare-headed: *a man in work clothes*.
6. **Her kerb is a kerb.** The place the story is named for stood in the road: the girl, the old woman, the board, the
   pillar box and the umbrella were 3 to 10 m out on the diagonal crosswalk, and frame 7's hints led to a light on the
   paint. They stand on the pavement now, a metre or two behind the kerb line (the hero level's own plan of road and
   pavement, `scramble.py` `Plan`), the board 6.5 m from frame 1's light as before, frame 6 through the longest lens (12
   degrees) for the further corner, and the old woman faces the place where the girl stands, so that *the only stopped
   person looking at the girl* (section 9) is so.
7. **The last picture shows them.** Frame 7 was judged by whether both afterimages fell inside the screen, not whether
   they could be seen: from 30 m off the middle a kiosk filled half the print and was taken as *both of them*, and from
   the corner the hints lead to, two pale figures forty metres off stood among a held crowd of umbrellas. Now each must be
   in sight of the lens (`ctx.seen`) and within 60 m, and when the frame begins the held crowd steps out of the two ways
   from that corner to them (`ctx.clear`, the clearing a relic's sightline already had) and out of a ring round each
   (`ctx.clearRound`), so that each stands alone on a kerb. From the kerb at that corner the two are 50 degrees apart,
   and a phone held upright saw no more than 53 across (its view capped at 95 degrees from top to bottom): no way to
   finish the story on a phone. The hints' light is now ten metres back in the corner's plaza (44 degrees between them,
   47 m to the further), the frame has a wide lens of its own (`task.lens` 50), and on a phone held upright a frame's own
   lens narrows the view only where it is long (to read a thing of 1964) and a wide one may open to 105 degrees from top
   to bottom, about 62 across.
   `tools/story_play.js` takes the last frame from the corner its hints lead to.
8. **Nothing of ours in the print.** Where a frame has no standpoint (frame 3), the guide went to sit 2.2 m before the
   thing on the line from the player to it, and his head filled the foot of the print. He sits beside it now, off that
   line.
5. **What held.** One question per frame, answered by a print and turned over (the false solution at frame 3, the boots
   at 4, the brother at 5); a liar broken by evidence presented (Tatsuo, the roof's print); failure that costs the minute
   and is seen; hints asked for, three, each saying more, the second inside the fiction (the dog), as the puzzle adventures
   do; places found from things in the street and from the roll itself (frame 6), and one by geometry (frame 7); the
   player's own words kept and answered (the accusation struck through); the opening shot planting the last reveal (the
   living voice of *you came late*).

What is the owner's to decide, with the default taken until then:

- **The year** (decided by the owner, November 2026). The story was written sixty years on (Sumiko 82, Mr Tanaka 74,
  Akira dead at 86, his afterimage of 2023: 2024), and the street is the newest real one, which says 2026 (*AW 2026* and
  *SHIBUYA 2026* on the screens, an arena tour of 2026, the Nishiguchi Sky Vision of May 2026, 令和八年 on the ema). The
  street cannot go back, so the story came forward: tonight is Saturday 10 October 2026, sixty-two years on. Sumiko is
  84, Mr Tanaka 76, Akira died in March aged 87 and his afterimage is of 2025 (his last tenth of October alive), and the
  two of them stood on opposite kerbs for fifty years (1976 to 2025). *Sixty years* stayed in what people said, as people
  round a long time, until the launch review (issue 117) read five *sixty* and five *sixty-two*, some from one speaker, as
  a case that disagrees with itself: since then every count from 1964 to tonight is *sixty-two* in every mouth, and the
  only round number left is the fifty years the two stood on opposite kerbs.
- **Kanbara's afterimage is on SHIBUYA SKY's roof**, 200 m from where he was left (the planetarium's roof, on Hikarie's
  site), and rule 4 says an afterimage stays within a few steps of where it was left. Default: keep him there, and let
  the words say what the frame shows: the roof he fell from is gone (frame 3's last lines: *the dome is gone;
  Hikarie stands where it stood* and *the highest roof east of the station* looks down on it), so he is met over it, *looking down at where his roof was*, and speaks of the dome's roof as
  *that roof*, down there. Until November 2026 his lines had him on his own roof (*from this roof*) while the player
  looked down 200 m at where it stood. Rule 2 now says it for every afterimage: where its place has been pulled down,
  it stands where the place can still be seen.

### The case rebuilt from first principles (18 November 2026)

Issues 36 to 43 read the bible against the data and found the holes a careful player finds: silences without reasons,
rules the lines broke, a print that did not contradict what it was shown against, an engagement nobody mentioned, and
facts nobody had checked. Each issue proposed a fix. They were not taken as written; each was tested against four
questions: does it close the hole, does it fit the person, does it open another hole, and is the answer shown before it
is needed? What came of it is sections 2 and 4 to 9. Where the issues' fix was not taken:

- **The rules (41, 38).** The issue would have had an afterimage *keep growing with the years its person kept the
  promise*, and the living leave *only a mark*. But the girl is the living Sumiko's, and the story rests on her. One rule
  covers everyone instead (rule 1): an afterimage is left at the hour its person came nearest to a thing and did not do
  it; most fade by morning; one stays when the thing can never be done. That one rule says why Akira's is of 2025 (the first
  year he meant to cross rather than look, and he died in March), and so why tonight is the first Stop; why Tatsuo's is at 17:39 (he
  turned back from the police box). Every line that knew more than its hour was rewritten to its hour:
  Tatsuo no longer speaks of 1989 or an inquest (his sister says 1989 for him, in frame 7), Kanbara no longer knows what
  was said at the police box.
- **The camera (38).** Taken: the camera in the hand is the afterimage of the camera, and the real one is in the old
  woman's bag. But the issue had the real one at home; it is in her bag, every year, so the ending can happen at his kerb,
  and she says so when she sees it round your neck. The girl now says how she came by it (*a boy pushed this into my
  hands*), which is the thread to frame 2.
- **What breaks Tatsuo (40).** The issue proposed a lamp on the roof and a list on the works' board, played as a pair:
  new art, and still a guess about which lamp is whose. From first principles, an alibi is broken by a witness who could
  see where the liar says he was. The roof looks straight down into the cut; Kanbara, at the parapet at three, saw it
  empty. So Tatsuo says he was at the pumps all afternoon, alone, and the print of the roof (with what Kanbara said there)
  breaks it. The pair of frames 4 and 5 says the same. The geometry is the map's own.
- **Whose boots (40).** The issue's line for Kanbara (*the lecturer's step… later*) would have named the order outright.
  Instead two small facts let a careful player decide at frame 4: the detective says Akira walked in *in his lecture
  suit*, and Kanbara says the lecturer wore nailed boots *at night*. The order is Tatsuo's to give at frame 5 (*I passed
  the lecturer going up*).
- **Why Kanbara never knew (40).** Not in the issue: if Tatsuo had gone up *to talk* and talked, Kanbara would know who
  pushed him. He did not talk: Kanbara stood with his back to the stair, watching the rings, and was pushed without a word.
  The threat was spoken the night before, at the Hayase table, where Sumiko heard about the roll.
- **Sumiko in the twelve years (37, 42).** The issue had her write every year and the letters come back unopened. That
  would have told Akira she was waiting, and his belief that she had chosen not to would not stand. She never wrote, for
  the reason he never crossed: with her in it, it was murder for a woman; without her, a quarrel over a roll of film.
  Each of them kept silent for the other for the same reason, and neither knew it.
- **Mr Tanaka (36).** Taken: he never saw her face, and he lied to Akira (*she heard it*). Added: why he did not take it
  back (it had become his friend's peace, and he had nothing to give in its place), and where he stood every year
  (behind Akira, on the blossom; Akira never turned round). Why fifty years passed without the two seeing each other is
  not *the crossing's old layout* (the corners see each other): he stood one minute and looked at the corner, she stood
  an hour and looked east, the way he would come from the dome.
- **The roll (39).** The issue's *works' board with the shift numbers* was replaced by what the roll really holds: long
  exposures of the sky, whose star trails give the hour, with the works' lamps lit at the bottom on a night the book says
  dark. The ending no longer fogs it: Kagami winds the film back into its tin before she takes the base plate off.
  Nobody promises what sixty-two years have left on it. The drowned boy, Kudo Masao, is named by Tatsuo once he is broken,
  and the last card gives him his night.
- **Kagami (42).** The issue's *voice message saying what Kagami did not do* became the sister's message in frame 5, made
  to rhyme with Akira's line in frame 6: *I didn't mean for the rest of our lives* and *I did not mean for the rest of
  hers*. Today is the third year since their mother died; Kagami came late to that too, and takes a job every tenth.
- **Who hired you.** Not in the issues: why that office, how the word got on its plan, and why a photograph and not a
  meeting. Akira printed for the office for thirty years as Hoshino, pencilled the word on its old plan, and left it the
  job; the client's name is on the sheet in the first minute.
- **Facts (43).** Checked (section 4). One did not hold: no tram stood at a stop by Hachiko in 1964 (the Tamagawa line
  left from the station building's second floor). Frame 2's thing is now the boy's box and stool at the kerb, a hundred
  yen under his tin, with her corner across the road behind it; the tram's model is kept in `past.glb` and not drawn. The
  ticket is issued at Shibuya, where he bought it. The overture's *one woman has not crossed since 1964* was false; it
  says she has waited at this corner every tenth of October since.

### The last photograph is of them meeting (issue 35, the owner's decision, 18 November 2026)

Frame 7 was taken of the two kerbs: the girl on hers, Akira on his, 35 m apart, from a corner that sees both. It was
right and it was not a picture. In the print (720 by 480) each was a small figure near an edge of a 50 degree frame, a
held walker pushed out of the sightline stood large in front, and the card under it said *the first photograph they
were ever in together*. The two of them meeting happened after the shutter, in the finale, where no frame was taken.
The owner chose the issue's first way: the last frame is taken as they meet.

- **The way to stand stays.** From the middle you can face only one of them; the corner that sees both kerbs is still the
  deduction, with its three hints (`task.both`, `hint_at`).
- **Then the wait.** Both kerbs held in the frame for half a second, or the release pressed on them, begins it
  (`task.meet`, `story.js` `meetBegin`). In one moment, under a flash: every light at the crossing turns to walk in the
  held world (the signals only, `ctx.walkIn(0, true)`; the cars and the crowd follow when time runs on), the held crowd
  steps out of the two lanes they walk, a ring round the middle, the way from the lens to it, and a lane 6 m wide on behind
  them (through a long lens a crowd crossing behind stood at their shoulders; cleared wider, the crossing in the
  picture was empty, so the crowd stands either side of them), the dog sits at your side out of the frame and watches, and the two of them step off their kerbs and walk to each other. The goal says *Hold them both in the frame, and wait*, the word on the back of
  the ticket before the card shows it; the release while they walk takes nothing (*Not yet*).
- **The lens closes on them.** As they come, the lens goes from the frame's 50 degrees to one that is 9 m from top to
  bottom where they meet (12 degrees, the lens's longest, from the corner the hints lead to), eased with how far they
  have come, and the lens is eased onto the middle while they walk (`meet.frame_m`; `story.steer`, the hand still turns it): two people about a fifth of the
  frame's height near its middle, the crossing round them and the held crowd parted either side. A narrow screen keeps the film frame's width at every length
  of that lens (`ctx.lens(fov, true)`), so a phone's print is the desktop's picture.
- **The music meets them.** The score's phrase for it (`music.js` `meet`: her line and his in contrary motion to one note,
  and the only major chord in the score before the last card's piece) is set going 5.9 s before they arrive, so that its chord falls as they meet; then
  the goal is *Now. The last frame.* and the shutter is ready. They face each other, not the lens.
- **They come up in the print.** As a thing of 1964 does in every other frame: the print develops tonight's crossing
  first, its middle empty, and then the two of them in it (`ctx.snap(true)`: the afterimages are left out of the first
  image). Pale against a lit street and small on the last card, they were missed in it; seen to arrive, they are not.
- **Then time runs on.** The print in the hand, and the street crosses on the green it was given. The words after it no
  longer say *every light is green*, which has been seen; the old woman crosses to his kerb.

`tools/story_play.js` takes the frame from the corner the hints lead to and fails it if the release while they walk takes
a picture, if they do not meet a step apart near the middle of the print, or if anyone of the held crowd stands within
8 m in front of the lens; it takes five stills while they walk and one as they meet.

### The play rebuilt from first principles (18 November 2026)

The owner asked whether the play could be raised without adding a system: the story has one verb, the camera, so the
way up is for each act of it, and each answer, to carry more of the player's own judgement. The proposal put was to
answer by presenting evidence against testimony, as the courtroom adventures do, instead of choosing one of three sentences.
It was tested against what a deduction owes its player. (The other, the last frame taken as the two meet, is the
section above.)

What a deduction owes the player, in four lines: the answer is made by the player, not picked out of a short list the
author wrote; the space of answers is too large to guess in, or guessing costs something; the game confirms reasoning
and a wrong answer points at what to look at again; and nothing on the screen gives the answer away. Read against them:

| Where | What it asked | What failed |
|---|---|---|
| 5, Tatsuo | *He says he was in the cut all afternoon, minding the pumps. Tell him what the roof saw*, then a print | The question named both the lie and the evidence. The story's one liar, and the one place a courtroom adventure's cross-examination was promised, asked nothing |
| 7, Sumiko | a print, then one of three sentences, for each of three questions | The question named the print (*show me where it changed hands*), the print gave the sentence (the foreman's own frame, then *the foreman, her brother*), and the right sentence was the long, specific one. Two of the three were things a witness had said outright: a test of memory dressed as a deduction |

**Evidence against testimony fits a liar, and the story has one.** Contradiction is the strongest deduction a game
has: two things the player holds that cannot both be true, an answer space that is the product of statements and
prints, and no answer text to give it away. But it needs a claim to break. Tatsuo makes four, in his own words (the
river was put under the street in time; the gang was off for the ceremony; he was in the cut all afternoon minding the
pumps; nobody from his gang went up on any roof). Three are true or are a dodge the roll cannot touch; one is broken by
what Kanbara saw from the parapet at three, an empty cut. So frame 5 lays out his four statements; the player picks the
one the roll will not let stand, then the print that breaks it, and both are judged together (`press`, `lie`, `frame`;
`story.js` `cross`). A true statement pressed is answered as a true one (*Every man of them. The section chief sent
them home himself*), which is itself a clue; the lie with the wrong print is shrugged off. Two wrong and he knows a
guess, as before. Sixteen pairs and two tries: a guesser fails nearly always, and a player who heard Kanbara does not.

**Sumiko is not lying, so she is not cross-examined.** Her questions are the challenge to the reader: who, why and
who. Pressing her lines would have made the climax a trial of a woman who has waited sixty-two years. What the
challenge needs is that the player name the answer. So each is answered by naming one of the case's seven people (the
episode's `people`: what the player knows each of them as, and the drowned boy only if Tatsuo was made to say his name),
and then showing the print or the pair that proves it (`who`, `answer`, `proof`; `story.js` `summation`). Name first, so
the print cannot give the name away; and the question no longer says which print. A wrong name is answered for that
name (`wrong_by`): *I tore free and ran, and left him on his feet*, said to a player who named her for the push. The
second question is the title's: *Why did Akira not cross the street? Tell me whom he was keeping out of it.* Its answer
is the one inference in the case that nobody says aloud, and the player says it to her face: Hayase Sumiko. The third
asks who the boy was (Mr Tanaka, proved by his pitch), and then she asks whether there was nothing to say: the player
gives her the sentence the boy never said, sixty-two years late. That is the evening's verb in one line: carrying across
what he could not. Names are short enough to need no new interface on a phone (seven in two columns), and a pad moves
through them as it moves through any answers.

Not taken, and why: answering Sumiko with a line chosen from the log (*present a testimony*). It turns the challenge
into finding a sentence in a hundred, and it loses the one inference: nobody says that Akira believed she had done it,
so no line can be presented for it.

Learnt from (design only; nothing of their look, characters or text is used): a courtroom adventure series (2001–), the
cross-examination, a statement pressed and evidence presented, judged as a pair; a ghost-ship deduction game (2018) and
a fill-in-the-blanks deduction game (2022), a conclusion made by naming people from a list of everyone rather than choosing
an author's sentence. `tools/story_play.js` presses Tatsuo's statements and names Sumiko's answers as a player who knows
them would (state `want`), with a still of each list; `SLIP=5` and `SLIP=7` answer them wrongly until the one asked sees
through the player.

### The first play, from what players did (21 November 2026)

The story became the title's first way in for the launch, so its first play may have no dead end and no stall. Three
weeks of the page's own telemetry (`story` and `dwell` events: the beat a player is in, and how long) were a small
sample, seven players begun and two at the last card, but they said where it hurt, and four places were worked on.
The engaged time overstated it: an open dialogue or any moment of a Stop counted as engaged with nobody at the keys, so a
box left open for half an hour read as half an hour of play. Now only what is watched with no hand on anything counts
without input (the Stop falling, the dog's film, a flight, a call; `web/telemetry.js`), and the rest as everywhere else.
Learnt from (design only; nothing of their look, characters, words or code is used): the detective, courtroom and
deduction games of 2001 to 2022, the episodic choice adventures of the 2010s, and the wordless and companion-led
adventures and open worlds of 2012 to 2020.

**The summation is never lost (frame 7).** The two players who reached it were seen through eight times between them:
two wrong answers and the frame was taken up again from her kerb, the crossing, her five lines and every question before
the one that was missed. What the best detective games do with a wrong answer:

| Work | A wrong answer | The evidence while answering |
|---|---|---|
| A courtroom adventure | costs a share of a penalty bar, and the judge says why it is wrong; only an empty bar ends the trial | the Court Record is open on the desk while evidence is presented |
| A fill-in-the-blanks deduction game | costs nothing but time; the game says how many of a scene's blanks are wrong when few are | the notes and every scene's clues are on the same screen as the blanks |
| A ghost-ship deduction game | is never confirmed alone: the book says *correct* only when three fates hold together, so a guess cannot be checked one at a time | the logbook, the crew list and every memory are at hand |
| A 1940s detective game | an accusation of a lie needs the evidence from the notebook; a wrong one loses the line of questioning, not the case | the notebook, always |

Adopted: the case is the player's to argue, so nothing of it is played twice for one answer. A wrong answer is answered
for what was said, as before (*I tore free and ran, and left him on his feet*), and costs something the player can see:
it is written into the file in the fountain pen's ink and struck through as it is written (the slip at the top of the
frame says *Entered, and struck through*), and the last card counts it (`story.js` `judged`, the question's `file`).
The second wrong answer on one question says more (`wrong2`: where to look, in her words) and marks the print that
answers it when the roll is laid out (*look again*), as a judge would point at the record. The third, and she says it
herself (`told`): the case goes on, and the file and the last card keep that she had to (*She answered one question
herself*). A right answer is written down too, and when all three are settled the file says in one line that they hold
together, and how many were the player's own (the ghost-ship game's confirmation, given once the whole case stands). The roll and
the file are at hand from inside every question: one more answer, *The roll and the file*, opens them over it, and
closing them asks the same question again, the name already given kept if it was the print being asked for
(`atHand`). Kept: the name first and then the print, judged as a pair, so that a guesser of seven names and as many
prints is wrong, and seen to be wrong, nearly every time. Not taken: a penalty bar. Sumiko is not a court; she is a woman
who has waited sixty-two years, and her patience is the story's subject, not a meter.

**The first Stop shows her (frame 1, the walk to Sumiko).** The players spent about four minutes each between the world
stopping and reaching her. In the stills of a first play the reason is plain: the view after the dog's entrance looks
north across the crossing, and she is thirty metres off at the far kerb behind a hundred people standing exactly as
still as she does; the one thing that told her from them was that she turns her head. The goal said *Walk to her*, and
the dog led, but a player has to see where before they follow. A wordless desert pilgrimage puts a light on the mountain and never says a
word about it; level designers lead the eye with a clear line through a crowded frame; a companion adventure and a samurai
open world show the way with something of the world (the creature's gaze, the wind) instead of a marker. Adopted, with no
word added: under the flash of the Stop, where nobody is seen to move, the held crowd stands out of a lane from you to
her a little wider than two people walking abreast (`story.js` `stop`, `ctx.clear`), so that she stands at the end of an
open line through the crossing and the dog runs down it; and she has the halation an old exposure has round its
brightest part, a soft pale column about her that is found across the street and fades as you come near, so that close
to she is only a person (`game.js` `storyFigure` `glow`, on while she is looked for). Every afterimage that is walked to
has the same.

**The question the detective waits on (frame 3, after its print).** One player sat half an hour in this beat; the page
recorded the roll being opened in it. After the print the detective asks the player to say it was her, or not: a choice
with no right answer and no time, the first time the story asks the player to commit, and it sends them to the roll to
weigh it, with the question waiting under the roll and nothing on the screen to say so. The episodic choice adventures treat
silence as an answer: the choice has a visible time, and saying nothing is remembered like anything said. Adopted: he
waits thirty seconds (`wait_s`), shown as a hairline under the answers running down, held while the roll, the log or the
menu is open; when it has run out the player has said nothing, which he answers as *not yet* (`silent`: *You say
nothing. Good.*), and the file writes *You said nothing at the police box when he waited for her name*. The roll opened
over a waiting question closes on *Back to the question*.

**The office's call (frame 1, after the first Stop).** Five long lines, about seven minutes a player, one of them for
twenty-five minutes before reloading the page: a call is a thing heard, and it waited on a key at every line.
A wilderness mystery's radio talk runs on by itself at the pace it is spoken, and is still the game's whole story. Adopted: three
lines with the same facts (who Kagami is to the office, the kerb, the client and his hour, the word on the plan, the
sister), and every call (the prologue, a frame's message, the call before the helicopter) goes on by itself once a line
is whole, after the time it takes to read it (`hud.js` `dialogue`, `auto`); a key or a tap still goes on at once, and
it waits while the menu, the log or the roll is up. A box that waits on an answer (a question) waits; a box that only
speaks never does. (The same day the office's call moved before the first Stop and became hands-free, so that the
player walks the live crossing while it is said and nothing waits after the first print: *The opening rebuilt*, above.
It kept these three lines' facts and words, with the kerb said where it is and a last line that asks for the picture.)

`tools/story_play.js` plays it: `SLIP=7` answers the first question wrongly three times and must see her say it herself
and the last card count it, never the card that takes the frame up again; the first question of every play opens the
roll and the file from inside it and must be asked again; `SILENT=3` leaves the detective's question to run out; and
`AFTER=1` with `UPTO=n` plays on past frame n's print, through what is said after it, so that a frame's call is played
with it.

### Seen through, and asked again (issue 93, 21 November 2026)

Frame 7's summation stopped sending anyone back (above), and frames 3, 5 and 6 still did: one lie to the detective, or
two guesses at the foreman or at Mr Tanaka's pitch, and the card *Seen through* took the frame up from its beginning:
the walk to them, the call, the Stop falling and every line they had said, for one answer. Telemetry had one such
failure at frame 5, and the owner was sent back there twice in one evening. Their failure is part of the scene, a liar
who sees a guess and an old man who turns to go, so it keeps its card; what changed is where the player is when the
card is put down (`story.js` `failed`, `retry`; the question's `fail`):

- **Asked again where they stand.** The one who saw through the player has not left, and neither has the player. He
  says one line of his own (`fail.again`: *Still standing there. A liar who stays is rarer than one who lies*) and the
  question is put again. Nothing said before it is said twice, the Stop does not fall twice, and nobody walks anywhere.
- **Each time round is narrower.** What a wrong answer took off the table stays off it: a lie told to the detective
  is not offered again, a statement of Tatsuo's that stood and a print that was not it stay struck. The question ends
  by elimination for whoever cannot work it out, and each elimination costs a card.
- **What it costs is on the card**, under its line: *Entered in the file, against you* (`fail.file`, written into the
  file in the pen's ink and struck through, as frame 7's wrong answers are, and read back on the last card), and in a
  Stop *a minute of the Stop gone* (`fail.cost_s`, 60; the Stop's own clock on the goal line, never its last minute and
  a half, so a card cannot run a Stop out by itself). The last card counts the cards: *Seen through twice, and asked
  again*.
- **The roll first.** The card's second button opens the roll and the file, and shutting them asks the question:
  frame 5's card had always said *look at it before you go back to him*, with no way to do so but to go back. Tab is
  that button; the arrows go between the two.

| Frame | Before | Now |
|---|---|---|
| 3, the police box | one lie: the Stop let go, and the walk to the box, the Stop and his six lines again | one lie: the card, a line in the file, a minute of the Stop; he asks again, and that lie is gone |
| 5, Tatsuo | two guesses: the roof again from the Stop's fall, his statement again | two guesses: the card (the roll at hand from it), the file, a minute; he is pressed again with what was struck off still off |
| 6, Mr Tanaka | two wrong prints: back to the kerb where the car set you down, the walk to him, his lines again | two wrong prints: the card, the file; he looks again, those prints off the roll |

A frame's data can still ask for the old way (`fail.from: "start"`), and nothing does. `tools/story_play.js` plays all
three (`SLIP=3,5,6`): at each card it reads what the card says it cost, that it fits the screen and that the file has
the line; after it, that the talk was taken up at the question (no line of the talk's beginning heard again, nobody
moved); at frame 5 it goes by the roll; and the last card must count them.

### The case read for agreement (issue 117, 21 November 2026)

The launch review read every line of `game.story` as a reader of detective stories does, for whether its facts agree.
What was settled, each by sections 5 and 6 above:

- **The police box** is the one by Hachiko, in every mouth; Akira says why that one (*the nearest to her corner*).
- **A hundred-yen note**, the series B note the boy's pitch has on its lid (docs/PAST.md), never a coin.
- **Where he stood, and where he took it.** He *stood* on the stone in the square between the detective and the
  constable, and was let one step to the kerb at the boy's pitch for his picture. So *where the man stood* is the stone
  blossom (frame 2), and frame 6's place is *where he took it*: the detective, Mr Tanaka, Akira and both goals now say
  the same two places.
- **The river** is still an open cut on the tenth of October 1964, with its pumps and the works' board over it (the
  liberty docs/PAST.md records): Tatsuo says *We are putting it under the street. It was to be done for the Games*, and
  the true statement he can be pressed on is that one.
- **Sixty-two years**, wherever anyone counts from 1964 to tonight.
- **One spelling:** Shibuya Scramble Square, bathhouse, straight apostrophes.
- **The ending.** There is one story, and no second roll: the last card's small line is its last image (`end.last`:
  *It rings. Across the road the lights change, and the crossing fills again*), under no *Next*; and the only episode
  carries no number (its `no` is gone from the data, so the title, the loader, the roll and the last card say *You came
  late* and no *Episode 1*). A second episode, if one is ever written, brings the number back with its `no`.
- **Lines for a phone.** No line of dialogue, goal or hint is longer than 180 characters: sixteen lines were cut in two
  or three at a full stop, with their words kept, and two goals and a hint were shortened.
- **Goals that ask.** Frame 2's and frame 5's first goals say where to go and what to find there.
- **The facts** the review asked sources for are in section 4: sunset is at 17:13 and the client's hour is 17:14; the
  ticket's face stands; the three thousand is given as what is said; the lift runs from the 14th floor; the police box
  of 1964 was in the square.

A wrong answer at the police box still takes frame 3 up again from its beginning; that is issue 93's.

### The two stories from first principles: the case's first ten minutes, and the walk's line (issue 164, 21 November 2026)

The owner asked for both lines summarised and analysed against the best, for the walk to be given a story that
happens to the player (the stranger who asks for a photograph brought forward; an opening with the people who walk
into others on purpose), and for research first. `docs/images/walk-line/` has the stills.

**What was studied, and what was taken** (design only; nothing of any work's story, look, words or code). Where a
claim was not confirmed against a source in this session it is marked *from memory*.

| Work or source | What it does | What is taken |
|---|---|---|
| A ghost-ship deduction game (2018) (PC Gamer's review) | The tool's first use is the first story beat: the watch comes up at the first body, shows a death, and points to the next | The first print is the hook. Everything said before it is in its way |
| A fill-in-the-blanks deduction game (2022) (its developer on testing, Game Developer, Road to the IGF 2023) | A first case that is one frozen moment, solved in minutes; the complex ones frustrated testers until it was tested often | Frame 1 asks one small thing and answers it; issue 14's five players are the measure |
| A first-person wilderness mystery (2016) (its writer, in Game Developer) | Who you are is given as a few choices, not as lines listened to | What Sumiko tells before the camera is in the hand is cut to what puts it there |
| A story-driven first-person shooter (2004) (The Escapist) | "Pick up that can": a character's demand teaches the control | The walk's camera is taught by someone who needs a photograph taken |
| A Tokyo crime saga's prequel and the series' substories (its director, in PC Gamer); a frontier western's ambient events (an interview in GameSpot) | An incident already under way in the street, seen before any prompt; walking on is an answer too | The walk's opening is seen, not found; a walker who does nothing is not held |
| Photography adventure games of 2020 to 2023 (one maker's interview, Gaming Trend) | The camera's use is a favour for a person; a photograph is the story's verb, never an extra | The first thing the walk's camera is for is her photograph, in the first two minutes |
| *Before Sunrise* (1995); *After Hours* (1985) ([Ebert](https://www.rogerebert.com/reviews/after-hours-1985-1)); *Collateral*, *Victoria*, *Tokyo Godfathers* (from memory) | An encounter nobody chose, a small favour, a clock everyone can read (a train), and a last image that answers the first | The line is carried by the night's own timetable and ends at the 0:33; its last photograph answers its first |
| G. Loewenstein, *The Psychology of Curiosity* (1994) | Curiosity is a gap in what one already knows: it needs some knowledge to form | Show the thing that cannot be so, then speak. A print first, then her story as its answer |
| Hitchcock to Truffaut (suspense and surprise); Parker and Stone (*therefore* and *but*, never *and then*); J. Schell's interest curve; a cooperative shooter's director's build, peak, relax; kishōtenketsu | Tell the audience what to wait for; join beats by cause; rest between peaks | Each of the line's beats is caused by the one before (*therefore* she asks; *but* she is leaving) and names the hour of the next |
| R. McKee (the inciting incident happens on screen, early, to the protagonist); B. Snyder (an early kind act puts us on someone's side); Darley and Latané on bystanders (all from memory) | One person addressed directly helps; a crowd does not | The crowd goes round her; the prompt is the player's alone |
| Numbers: a talk listed at GDC, *The Sticky Science of New*, says most free-to-play players are lost in the first minutes; a narrative game's public figures show about 79% reaching its first chapter's end | | Three of eight past frame 1 is far under what a first chapter should keep |

Not found: per-minute figures for a narrative game's first ten minutes.

**From first principles.** A story holds someone for as long as six things are true, and lets go the moment one fails.

1. *Something has happened to them.* Before it, they are a visitor; after it, they are in it. It has to be seen, early,
   and not chosen.
2. *They know one thing and are missing the next.* A gap, not a fog: curiosity needs a fact to hang from.
3. *Someone wants something from them*, small and concrete, that only they can give now.
4. *Their hand did the last thing that mattered.* What is told between two acts is on credit.
5. *Each beat is caused by the one before* and costs something of a clock they can read.
6. *The end answers the beginning*, so that the first image means more than it did.

**The case, beat by beat.** What the player knows, wants and fears at each beat, and where the pull slackens.

| Beat | Knows | Wants | Fears | The pull |
|---|---|---|---|---|
| The press, the menu, who you play (two screens) | The place, the hour, a line that promises *somebody turns to look at you* | To begin | Nothing | Three screens ask before anything is given. Each is one question, and they are well made; the promise is still unpaid |
| The film, the job sheet | A job: one kerb at 17:14, late | To get there | Nothing | Half a minute watched and a card read: no act yet |
| The call, the walk to the kerb | The kerb is to be dug up; a client who will not say why; a sister who rang | To raise the camera | Nothing yet | The first input, about a minute and a half in. It holds: the street is live and the call does not stop the feet |
| The camera raised: the Stop | The world has stopped in the finder | To know why | That it is the player's doing | **The hook, and it is good.** The player's own act causes it |
| The title again, the dog's film, the walk across | A dog moves; somebody at the far kerb moves | To reach her | Nothing | Three things stand between the hook and the person it promised. Telemetry: about four minutes here before the lane and the halation |
| Her nine lines | The promise, the night train, the match, the boy, the camera, the rule | To use the camera | Nothing | **The pull slackens here.** Nine lines answer questions the player has not yet asked: the names and the train mean nothing until a print has shown that 1964 is there to be seen. Principle 2 and 4 fail together |
| The card of four steps, then the goals that teach the same four | How the camera sees 1964 | To take it | Wasting a frame | The camera is taught twice, once on a card and once by its goals |
| The first print | 1964 is in the glass: a board, his name | To find out what stopped him | Seven frames, no eighth | **The first act that pays**, six to eight minutes after the press. This is where a player is won, and five of eight had gone before it |
| Frames 2 to 7 | | | | They escalate as a classical case does: a false solution at the midpoint (the glove), a liar broken by the roll, a witness won by a print, the challenge, the reveal. Each is reasoned to from the one before. Nothing to change in their order |

*Why the telemetry says the title and frame 1.* The best openings of the kind put the tool's first use within about two
minutes and let it raise the question. Here the question (*why did he not cross?*) is told before the tool is used,
by someone the player met forty seconds ago, in nine lines. The Stop is a strong hook and it is then explained
before it is played.

*Are the people people?* Sumiko wants, hides and changes (she hides that she is alive and that she ran; she crosses).
Tatsuo wants to be believed and is broken; Mr Tanaka trusts only what he is shown; the detective waits. Akira is kept
off stage and that is right. The weak one is **Kagami**: the reason this photographer takes jobs on the tenth of
October is given by a call and a message, never by an act of the player's, so the player has no stake of their own
until frame 5.

*Does the last frame pay for the first?* Yes, twice: *You came late*, in an old woman's voice, is answered when she
crosses, and the word pencilled on the plan in the first minute is the word on the ticket in the last. The title's
own promise (*somebody turns to look at you*) is paid at about minute four.

**What to change in the case, most valuable first.**

| # | Change | Why | State |
|---|---|---|---|
| 1 | Before the camera is in the hand she says only what puts it there (six lines: *You came late*; whom she was not waiting for; what he said of the hour; the boy; *take it*; *raise it to my corner*). The lift and the glove, the night train, the tickets and the family's match are said **after** the first print, as the answer to the board with his name on it | The print opens the gap her story fills (Loewenstein; the ghost-ship deduction game). Every fact stays in frame 1, so section 9's fair play is unchanged | **Built** (`cities/shibuya/city.json` frame 1 `afterimage.lines` and `task.lines`) |
| 2 | The camera is taught by its goals alone; the card of four steps goes | It is taught twice, and the goals already say each step at the moment it is done | **Built** 22 December 2026, once the job's own picture taught the raise and the release |
| 3 | Nothing between the Stop and the walk to her but the dog | The hook is the Stop; each thing after it and before her spends it | Built: the name is out of the Stop altogether and falls once as the first frame resolves (*The title, once*, 28 November 2026) |
| 4 | Kagami's own stake as an act in frame 1 or 2 (the phone taken out and the sister's call let ring, by the player's hand), not only a call heard | Principle 1 for the one person the player is | Proposed; a choice of taste |
| 5 | Who you play asked after the first print, or kept to one press | Three screens before the street | Proposed; the owner asked for the screen as it is, so the default is to keep it |
| 6 | Measure it: the seconds from the press to the first print as a `story` beat of its own, and issue 14's five players | Three of eight is eight plays, all the owner's | Proposed |

**The walk's line.** The walk had people to find, a call from the office as a way in, and street moments in which a
stranger asks a favour after a minute or two (a photograph of them, the way somewhere); nothing in it happened to the
player, and the first photograph anyone asked for came by chance. It now opens on one story that is not found but
seen, the first of the night's line told one at a time, and the door to the rest: *The last train*. The office's call
ends by turning the view to whoever has the first story: that is now her, a few steps behind you, a moment before
it happens. No street moment begins while the line has the street. Before it, the corner's one line (issue 146) leads to her
with the metres and the way (*A woman is photographing the screens*): where to look, never what is about to happen.

*The incident, and how it is treated.* Deliberate shouldering in Tokyo's crowds is real and reported: a video of a man
ramming women in Shinjuku station in May 2018; arrests for injury at Nijubashimae in 2019 (a 34-year-old woman, three
weeks of bruising) and at Kamata in 2020; fractures reported at Tamachi in 2024; and at this crossing in February 2026
a child knocked down from behind while being photographed (sources:
[the summary of the Japanese press](https://en.wikipedia.org/wiki/Butsukari_otoko);
[Shujo PRIME, 2019](https://www.jprime.jp/articles/-/16250);
[Tokyo Weekender, 2025](https://www.tokyoweekender.com/japan-life/news-and-opinion/butsukari-otoko-japans-bumping-men/);
[The Star, 2026](https://www.thestar.com.my/aseanplus/aseanplus-news/2026/02/26/clip-of-girl-shoved-at-tokyos-shibuya-crossing-goes-viral-sparks-outrage-online);
[Toyo Keizai, 2025](https://toyokeizai.net/articles/-/901187?display=b)). It is assault under article 208 of the Penal
Code and injury under 204 ([Bengo4](https://www.bengo4.com/c_1009/n_17265/)); those hit are mostly women; it is over
before it is understood, the one who did it walks on, most people go round, and many never report it because intent
is hard to prove. So, in the walk: it is fast and nobody explains it; he does not turn, speak or come back, and is not
a caricature (a man in a suit, like a third of the crossing); she is on the ground before anyone understands; the
crowd goes round; nobody is chased or caught and nothing is promised; no line makes light of it, and the word for
it in the corner is what he did (*He walked into her and did not stop*). The harm is hers and the story stays with her.

*The line, decided (22 November 2026): an opening that is whole, and an ending that is offered.* A first draft hung
four more beats on the timetable's hours (19:00, 21:00, 0:00, 0:33). Read from first principles it owed too much:
the walk's clock runs at the wall's pace, so the 0:33 named in the second minute was seven hours of real time away and
almost nobody would be there to see it paid, and on a walk set out at the hour it is in Tokyo after midnight the line
was simply false. A promise made and never kept costs more than none. So:

| # | When | Where | What happens | State |
|---|---|---|---|---|
| 1 | As you come down, at any hour | The kerb you set out from | She is walked into and left on the ground; *Help her up*, or she gets up alone after 24 seconds. On her feet she has her first words for you whatever story you had begun, and hers comes first after them (a story begun before, Mei's, waits) | Built |
| 2 | The first two minutes | The same kerb | Her photograph, the camera's first use. Shown it: *I look as if nothing happened. That's the one my mother gets.* That is the opening's own end: an incident, and a photograph that hides it. She is *on the last train tonight* (after it has gone, *the first train this morning*), and her mother does not know | Built |
| 3 | Whenever you like | Hachiko's wall | Beside her by the wall: *Wait with her for the last train*. The two of you sit on the stone, framed from in front with the bed's lantern behind (from behind, the lantern stood in front of one of you from every side), and the night passes by itself to a few minutes before the train, slowed round the timetable's moments so that they are seen: the searchlights (*Three years, and I never once looked up*), the shutters (*That's the fourth time, you know*), the screens going dark (*I've never seen it dark*). Standing up ends the wait where it is | Built |
| 4 | A few minutes before the train | The station's front, where the walkway along the works' hoarding begins (the entrance is behind the hoarding in the hero level) | *That's mine.* She walks there and asks for one more photograph, *not with the lights behind me this time. Just me, going home*; shown it, *that's the one she gets*; she takes yours (*nobody ever takes the photographer's*), goes in along the walkway with the people going in, turns round once, and is gone for good in this browser | Built |

The three middle beats of the first draft are not separate scenes: they happen in the wait, as the city does them by
itself. Waiting is the whole work's subject (a woman at a kerb for sixty-two years, a dog at a station for ten), and
one act, sitting down beside her, turns seven hours nobody controls into a minute the player chose.

*The end answers the beginning.* It opens on a woman standing still who is walked into by a man who does not turn
round, and on a photograph made to look as if nothing had happened. It ends on a true photograph, hers to send, one of
the photographer for once, and someone who turns round.

*What it owes the case* (issue 149), only in a browser where the case is closed, so that walked first it spoils
nothing: at beat 5 she has seen an old woman cross on the diagonal in the rain, slowly, and everyone went round her;
the walk's photographs are kept as its roll (issue 47), hers among them; the north-west kerb is named once as you
pass it.

*A walker who wants no story* is not held: the incident asks nothing, she gets up by herself, and from then on she is
one more person with an amber mark. It happens in every visit until her first words have been said, and after that
never again in this browser.

*The walk's line, beat by beat: what sets each off, and what a returning visit does* (27 November 2026). The owner,
on the live site: *I waited a long time and saw no one knocked down. I just talked to her and she said "all right".*
Their still had Oda's goal in the corner and her amber mark at the kerb. The cause: the fall was kept in this browser
the moment it happened, and the incident is armed only while nothing is kept; a page closed before she was talked to
gave every later visit her *Thank you. I'm all right.* about a fall that visit never saw, with no lead to her and
another story's goal in the corner. Now the fall is kept only once her first part has been said: until then each visit
plays it again. Read as a player meets it, the numbers from `walktalk.js` and `game.json` `walk`:

| Beat | Set off by | What the player sees and is asked | Kept in this browser | A returning visit |
|---|---|---|---|---|
| The opening and the office's call | The walk chosen from the title; the call only the first time (`bh-walk-intro`) | The flight down to the kerb; the office rings (four lines, the car's button lit on the third); the view eased round to the first story's person, her | The call, once | No call; control at the kerb |
| The incident to come | Armed at the walk's start (`begin`, `lineArm`) when her first part is unsaid; the man stands at [371, -1020.7], his pictures first in the upload queue (`ctx.hurry`, people.js `lib.hurry`) | The corner: *A woman is photographing the screens*, with the metres and the arrow to her. No mark over her, nothing to say yet; no other story begun meanwhile (no amber mark, no call-out), and no street moment | Nothing | The same, whatever was kept of the fall: played again |
| He runs | On foot, 25 s of control counted (`calm_s`, not while a talk, a menu or a film is up), within 16 m of her (`near`), she drawn and in view (out of sight, the view eased round to her once, and after 30 s more, `look_s`, he comes all the same), his model come (or, everything else ready, after 20 s as whoever stands in for him: `model_s`), then 3 s (`after_s`) | A man in a suit runs (4.5 m/s) into her shoulder and on, via [385, -1012.3] to [401.5, -1029]; she is thrown and sits on the ground, her phone lit a step on; a thud | Nothing that outlives the visit | Played again |
| She is down | The hit | The corner: *He walked into her and did not stop*. Beside her: *Help her up* (E) | Nothing that outlives the visit | Played again |
| Helped up, or alone | E beside her; or 24 s down with you more than 6 m off, or 48 s whatever (`down_s`) | Helped: her first part at once (*Thank you. I'm all right...*). Left: on her feet, an amber mark and the corner's *Nagi has something to say*, her `alone` part (*I'm all right. Everyone went round...*). Either way, hers is the story under way whatever had been begun (a story begun before waits behind it) | Nothing until her part is said | Played again |
| Her photograph | Her first part said | *Photograph Nagi, with the crossing behind her* (O): a photograph with her in it, from 1 to 14 m | `inc` (helped or alone) and part 1: from here the fall is kept | Her story where it was: the corner asks for the photograph |
| Shown it | The photograph; *Back to Nagi* | Her last part: her mother's Saturday photograph, *{train} {train_when}*, *I'll be by Hachiko's wall*. *The last train* is put away, its name over the street. The story before hers (Oda's, in the owner's case) is the one under way again | Done | Told; she goes to the wall unseen (`rest`, when you are 28 m from her and 22 m from the wall, and she is out of sight) |
| By the wall | Beside her there, told | Pale mark, her `after` words; *Wait with her for {train}* | `rested` | She is at the wall |
| The wait | *Wait with her* | Sat on the stone; the night passes by itself to 3 min before the train (`before`), a line at 19:00, 21:00, 0:00; standing ends it where it is | Nothing | By the wall again |
| The gate | The wait's end | *That's mine*; she walks to the hoarding's walkway; *Walk Nagi to the station*, then *one more photograph*; shown it, she takes yours, says one thing, goes in, turns round once | `w: gone` once she has gone | Gone: not on the walk again. Left half done: by the wall again |
| Her train, the night's clock | Her story told, she by the wall, 15 walk-minutes before her train (`call_min`, `trainIn`) | The corner, whatever is under way: *Nagi's train is at 0:33. She's by Hachiko's wall*; the wall and the gate as above | Nothing | The same, by the clock |
| Her train missed | The train's time passes with her still by the wall | Over the street, plainly: *The last train* · *She went home on the last train, on her own*; she is gone once nobody sees her. No failure screen: the walk goes on | `w: missed` | Gone |
| Mei, *Which Hachiko* | Open once Nagi's first words are said, in any order (as are the four below); an amber mark over her within 18 m, a call within 14 m (once in 90 s) | Find Riko across the crossing (talk); back to Mei, Riko there already (sent on unseen). Her last line tips you towards Mr Oda, if you have a minute | Part, met, the one sent on | Where it was; Riko beside Mei |
| Oda, *Once round by car* | Open (above). Cold: *Evening. You've the look of someone with nowhere to be.* Warm once Mei's is told: *I watched you go back and forth across that crossing.* | *Drive to 109, at the foot of Dogenzaka* (C, your car; within 35 m of [268, -998.6] in it); back to him; his tip: Shun, *if you want something to point that camera at* | Part, met | Where it was. While the incident is to come or she is down, the corner is hers; Oda's goal stays in the menu's list |
| Shun, *The shot everyone takes* | Open. Cold: *That's a working camera on your chest.* Warm once Oda's is told: *Mr Oda sent you?* | A photograph of the crossing from in it (24 m) or from 40 m above it; his tip: Yuna's lift, *if you want higher than the café* | Part, met | Where it was |
| Yuna, *Forty-five floors* | Open. Cold: *Going up? The roof's open late tonight.* Warm once Shun's is told: *Shun sent you?* | Up past 238 m (the lift behind her); then Taro on the roof (the corner says the lift on another level) | Part, met | Where it was |
| Taro, *Above the crossing* | Open; his first words stand alone. From the street the corner sends you up the lift to him | Fly the helicopter over the crossing, 60 m over it and within 80 m, and photograph it; back to him on the roof | Part, met | Where it was |
| Street moments | 75 to 120 s on foot after the walk's start, then 120 to 200 s after each; not while the walk's line has the street (the incident to come, her down, her story under way, the wait, the gate) | Someone 30 to 110 m off and out of sight asks a photograph or the way; unanswered for 150 s, or left 160 m (asked, 70 m) behind, they go unseen | Nothing | Begun afresh |

*The walk's structure and the corner's rule* (the owner's decision, 28 November 2026), as open worlds keep a main thread
among side tales (a frontier western's strangers, a Tokyo crime saga's substories, a samurai open world's tales; their design only).
The walk's line is the spine: it happens to you as you set out, and its clock is her train. The other five are free
stories, open in any order once her first words are said: until then the incident and she hold the street, one thing at
a time, and the givers have only their word in waiting. Each free story opens with words that stand alone; a story that
named the one before it (*Mr Oda sent you?*) says that only once the story it names is told, and a story's last words
tip you towards another (*if you want higher than the café*), never send you. The corner keeps the story you are in (the
last you moved on) whoever is near; the people near you show on their marks, an amber one over every giver of an open
story. With no story under way the corner leads to the nearest giver by the walking way (on another level, by the lift's
stop and its height), held until another is a fifth and five metres nearer, so that two about as far do not take it in
turns. The incident takes the corner while it is to come and while she is down, and her train takes it in its last
quarter of an hour; missed, her line ends in one plain card. `tools/walktalk_unit.js` plays each free story first,
cold, and each warm story after the one it names, the nearest giver and its hold, a begun story keeping the corner
beside another's giver, the train's call and its end; `tools/walk_play.js` stands nearest Shun with her story told and
hears him open cold.

*The walk kept, and the walk begun again* (the owner, 27 and 28 November 2026: a first load told from a saved one, a way
to play the walk from its start, Continue asked once, and a start-over never asked twice). As a game's main menu offers its
last save, one press takes you back in with what and where beside it; a new game's options are asked only for a new game;
and a choice the player has just made explicitly is not asked again: what a start-over replaces is said once, on the row
that is pressed, and the next step is the choice of what they want, with Back as the way out. With no story of the walk
begun, the title's walk row is *Walk Shibuya*, which opens the step (the hour, the sky, Set out), then the opening flight
and the office's call. With one begun (`walktalk.js` `saved`), it is *Continue the walk* with where you were in one line
(*Mr Oda · Drive to 109, at the foot of Dogenzaka · 2 of 6 told*): one press (Enter or a pad's A on the row) sets out at
once at the hour and the sky it was left at (`walk.js` `goOn`), without the flight or the call, and a card over the street
(*Where you left it · 2 of 6 told*, the story's name, what it asks). Under it, *New walk*, its own line saying what it
does: *Replaces your walk so far · photographs kept*. It opens the same page titled *A new walk*; Set out begins it at
once, forgetting the walk's stories, the incident's fall and the office's call (`clear`) and keeping the views found and
their photographs (`bh-walk-roll`); Back leaves the walk kept as it was. The walk's menu changes the hour and the sky as
you walk and has *New walk* too, one row with the same line; pressed, the page opens again on the new walk's page
(`bh-walk-anew`). The menu's button back to the street is *Resume*, so that Continue means only going back to what is
kept. `tools/ask_once_check.py`, in the static checks, fails a question after a start-over anywhere on the title or in the
menus; `tools/walk_play.js` presses Continue the walk once and fails if the step page opens; `tools/walk_save.js` plays
all of it on a desktop and a phone, and fails if New walk's Set out asks again or keeps the old walk.

The holes found and closed in this pass: her first words about a fall the visit never saw (the fall kept too early);
the incident waiting for ever with her out of the picture (a phone's narrow frame on a walk taken up again, with no call to turn the view to her: never in 15 minutes), and on the man's model (his pictures now go first, and he comes as his stand-in after 20 s);
two things at once while the incident waited (Mei's amber mark and her call-out beside the corner's lead to Nagi);
the menu's line for a story under way that read the corner's lead to her instead of what it asked; and the corner
over her once she was up and waiting to speak, which gave the story begun before (*Drive to 109*) instead of *Nagi has
something to say*. Seen once more in the runners' play and not again: at the line's end the wait once never reached the
station's front (walk3, 27 November 2026; it passed on the next run and here).
`tools/walktalk_unit.js` plays the returning visits (the fall kept helped, left or still down; his model come or never
coming; Oda's story under way) and `tools/walk_play.js` plays the incident as one.

**The first minute and the first ten of the walk** (issue 146's beat sheet; the corner's line and the marks are that
issue's): by minute one the incident has been seen and *Help her up* offered; by minute three the camera has been
used once, for her, and her train has been named; by minute ten she is by Hachiko's wall beside the seat, where Mei is
looking for Riko and Mr Oda has his coffee, and the corner has the night's next moment.

**On the page.** `cities/shibuya/city.json` `game.walk.people[0]` (`incident`, `alone`, `then.shot`, `rest`) and
`game.npcs` (Nagi); `web/game/walktalk.js` (the incident, the photograph with someone in it, where she waits);
`web/game/game.js` (the walker, her phone on the ground, *Help her up*). `tools/walk_play.js` plays the opening;
`tools/walk_line.js` takes its stills and the storyboard's.

**Not done, and not checked.** She and the man are cast from the people that exist (a face of her own is a build of
the people's models). She sits on the ground with her legs out, a pose made from the seat's; there is no fall or
kneel in the clips. The sound of the shoulder is the page's low knock. The station has no gate to walk through in the hero level (its front is the works' hoarding): she goes in along the walkway beside it. Not checked: a
real GPU (the two characters load a few seconds after the street there, minutes on a software renderer, and the
incident waits for them), Safari, iOS, and whether it holds anyone: issue 14.

### Who left, and who guessed (#186 C and #185, 23 November 2026)

The launch checklist's retention numbers (PostHog, Blue Hour's pages, 7 days to 22 November): nine began the case, five
reached frame 2 and two the last card; the two who finished were seen through ten times at frame 7 and five at frame 5.
Every page load was read beat by beat (`tools/slo_report.py --posthog` and the raw `story`, `dwell` and `exit` events)
before anything was changed, and two things in the numbers had to be read differently from how they first looked:

- **Frame 1: they pressed nothing.** Each desktop page load that ended in the first Stop's search (`frame 1: stop seek`)
  had pressed no key and touched nothing for the whole of it: `exit.idle_s` was 206 of 215 seconds on one desktop and
  206 of 241 on a phone, 47 of 58 on another desktop. They were not lost in the crowd; they did not know it was their
  turn, or how to take it. Everything before the search plays by itself (the opening, the call, the Stop falling, the
  dog's film), so a first-time player had learnt that the evening plays itself. In the build that is live now the call
  asks for the camera before the Stop (*The opening rebuilt*), but the walking keys were shown with the call and put
  away when the world stopped, and the search did not show them again (`st.hinted` was already set): a player who stood
  still through the call met the first thing they must walk to with no word of how. Every one of these page loads was on
  a build before the opening was rebuilt (v0.1.200), so the live build's first Stop has no telemetry yet.
- **Frame 7: the guesses were the old summation's.** Every `seen_through` at frame 7 was on a build before the summation
  was made never lost (*The first play, from what players did*): two wrong answers there took the frame up again and
  counted as a card. The live summation is never a card, so its wrong answers were not counted at all.

What changed:

| Where | What the player did not see or could only guess | Now |
|---|---|---|
| 1, the search | The walking keys, once the Stop had fallen; that it was now their turn | The keys stay up until the player has walked (`st.walked`), and the goal's second line says which (*W walks.*, *The circle at the bottom left walks.*, *The left stick walks.*). Standing still eight seconds, it is said as their turn (*Your turn. Hold W to walk to her; the mouse turns you.*), the keys beat, and by touch the stick at the bottom left, drawn faint until used, comes up full and beats where the thumb goes; once more at sixteen, then nothing (`seekIdleTick`). The puzzle is not touched: she is still to be walked to, down the lane, after the dog |
| 5 and 7, a print shown with the right words | Told only *That is nothing to me* or *not because of that picture*: which print, among six and the pairs, was left to trying | Each print a player might fairly reason to is answered for what it does say and what it does not (`wrong_print_by`, keyed by the print or the pair, `story.js` `printWrong`): the roof's print for who was behind Kanbara (*It does not say whose cut it was, or whose boots. Which picture has his name on it?*), the glove for who came up the stair, and so on. A print with no line of its own has the question's `wrong_print` |
| 7, a name with no answer of its own | Nine of the eighteen wrong names had only the question's general line (the detective on the stair was told *Not a girl's shoes*) | Every name of the seven on each question is answered for itself, from what the player was told (`wrong_by`) |
| 7, whom Akira kept out of it | The proof was the glove's print or the pair 3-4; Akira himself says how he knew the glove (*a darn in the thumb, in blue thread*) from his kerb, frame 6, and showing that print was turned away | Frame 6's print proves it too (`proof: [3, "3-4", 6]`), and the second wrong answer marks it with the others. *He knew it the moment the detective showed it him* became *the moment he saw it in the dead man's fist*: Akira found the body himself (frame 6), which is where he knew it |

No fact of the case moved: each new line says only what a frame has already shown or said (sections 6 and 9). The
telemetry now counts what it could not (`web/telemetry.js` version 7): every wrong answer, with its question and whether
the words or the print were wrong (`story` `wrong`, `q`, `what`); every hint asked for (`hint`, `n`); and the first
time the player walks (`walked`), so that a Stop left by one who never moved is told from one left by one who was lost.

**#185, the words with no ground.** The keys' hint lay on the yellow tactile strip, the goal's small capitals on the lit
screens across the crossing, and on a phone *Frame this* was grey on the white stripes. Each now has the story's night
under it, soft-edged as the dialogue's is, never a box: a radial shade behind the keys (their key caps darker), the
goal's corner shade deepened and carried under its second line (and under the one-line goal with the camera up), and a
small shade of its own under each mark's words, which are a size larger and heavier by touch (`story.css`, *the three
lines that had no ground of their own*).

`tools/story_play.js` plays both: in the first Stop, before anyone is walked, it reads that the keys are up and the goal
says how to walk, stands still until it is asked again (*Your turn*, the keys beating, by touch the stick) and takes a
still of it (`1-seek-ask`); and at the summation's first question it gives the right name with the roof's print, which
must be answered with that print's own line (`7-print-speaks`), then answers rightly.

### The first photograph (22 December 2026)

The game has one verb, the camera, and one marvel, the Stop. The first minute gave neither to the player's hand: the
camera was raised, the world stopped by itself after 0.8 s, and no picture came of it. The first photograph a player
took was the print of 1964, two minutes in, under a card of four steps that taught the raise and the release for the
first time. `tools/first_photo.js` plays a prompt player on the game's own clock (reading at 17 letters a second) and
says where the seconds go; the same player on both builds:

| Beat (seconds from the last press on the title, a phone) | Wants | Does | Learns | Feels | Before | Now |
|---|---|---|---|---|---:|---:|
| The film | to be there | watches | the place, the hour, that one woman waits here every year | the scale of it | 0.2 | 0.3 |
| The job sheet | the job | reads, puts it away | one kerb, 17:14, a pencilled *wait* | a small oddness | 27.7 | 27.8 |
| The street, the call | the picture | walks, looks | the client, the sister | a job like any other | 40.8 | 39.6 |
| The camera offered | the picture | raises it, frames | the lens, the lines | in hand | 49.6 | 47.0 |
| **The first photograph: the world stops** | to know why | **before: nothing (it stopped by itself); now: the release** | that their picture did it | the shock is theirs | none; it stopped at 52.1 | **49.9** |
| The turn, the dog's film | to know why | watches (may skip) | someone is coming for them | wonder, then company | 52.1 | 49.9 |
| Someone still moves | to reach her | crosses the held crowd | she is of 1964 | unease | 71.3 | 68.5 |
| Her talk | what she is | listens | the promise, the boy, the camera | pity | 80.9 | 78.1 |
| His camera | to see what she cannot | steps into the light, raises, takes | 1964 is there from one place only | the hook | 112.1 | 107.0 |
| The first print of 1964 | him | watches it come up | his name | the reward | 119.1 | 114.0 |
| What it says | what stopped him | listens | the glove, the train, the match | | 123.7 | 118.6 |
| What will you tell them? | to keep it or say it | **answers** | what keeping quiet is | the case is theirs | none | 145.2 |
| Time runs | the next step | **before: nothing for 44.5 s, a call, the name, two lines; now the name and one line, 11.7 s** | | | 162.7 | 160.2 |
| The second frame's goal | who made the camera | walks | | pulled on | 207.2 | 171.9 |

On a desktop the same player takes the first photograph at 50.3 s (none before; the first print at 118.5), the first print of
1964 at 114.2 and has the second frame's goal at 169.1 (203.5). Read again on a phone after the last changes: 49.9, 115.1, 173.2.
What is left that is only watched: the film (27 s, held so by issue 229) and the turn with the dog's film (19 s, the owner's; it
can be skipped). A reader at that pace does not finish the job sheet before it goes by itself; it is the first line of the file.

Judged by what the best narrative games do in their first minutes (their design only, in our own words): the tool's first
use is the first event of the story; the player's hand causes it; what is explained is explained after it, as the answer
to a question it raised; a choice early on has no right answer, is small, and comes back; and nobody waits for a voice.

**What changed.**

1. **The first picture is the player's, and it stops the world.** The kerb framed, the shutter is ready and the street
   runs on until it is pressed (`story.js` `jobTick`, `shoot`, `stop`). A shutter not pressed in five seconds is said once.
   The release strikes the bar line the score has been stopping before (`release`, SOUND.md "The score").
   The raise, the frame and the release are learnt here, on a job with nothing at stake, so the card of four steps is gone.
2. **The picture holds the answer.** The old woman of the cast has always stood at that kerb, named only *A voice*. The
   office's picture is a real one, read back as the street is held (`jobPrint`; the held crowd steps out from between), and
   she is in it, alone in a gap of the crowd against the station's lit front. For the last card it is taken a second time as the
   street is held, through the lens closed on her, so that the push in ends on her at 45% of its height and not on an
   enlargement (`tools/office_picture.js`; L105). Nobody points at her: the office mentions *an old lady… with a handbag* and sends the player home. It is in
   the album, and the last card looks at it again, whole and then in to her: *You had her from the first minute* (`end.first`).
   The last
   card's piece begins with that look, and the lens rests on her on the end of a phrase. The first image is the last one's proof. If she is not in the picture (a player who stood behind something), neither
   the office nor the last card says she is.
3. **A choice that is the player's own.** After the first print: *The office sent you for an empty kerb. What will you
   tell them was on it?* A woman, or nothing. The case is about people who kept quiet (section 7), and the player begins it
   by joining them or not. Sumiko answers at once (*Then it is yours to keep. That is how it begins*), the office answers it
   over the walk, and again on the roof; the file and the last card keep it (`told_woman`, `kept_woman`).
4. **The job ends, and the player goes on.** *That is the job, Kagami. Go home*, said over the walk to Center Gai. The case
   was the office's errand; from here it is the player's.
5. **Nothing is waited for after the print.** The name falls 1.4 s after time runs, then one line, then the goal; the
   office is back on the line over the walk (`officeBack`), where it had held the name, and the name the goal.
6. **Fewer words before the second frame.** The sheet is three lines (four), the call four (five), Sumiko's five before
   the camera (six) and five after (six), Shun's six (eight). Every clue of section 9 is still said where it was.

![On a phone: the first photograph, the question, the office's picture over the walk, the last card](images/first-minute/first-photograph-phone.jpg)

![The office's picture on a phone, and the second taken close, where the last card's push in ends](images/first-minute/office-picture-phone.jpg)

**Taste, and the other way.** The office says there is an old lady in the picture. The other way is for nobody to say it and
the last card to be the first word of it: a stronger turn for the few who opened the album, and an unfair one for the rest.

**Held by** `tools/opening_play.js` (the street runs until the release; the name within 4 s of time running, the goal
within 16; the office answers what was said, with the picture held up), `tools/story_play.js` (the office's picture kept, and
she is in it), and three counterexamples (`launch.first_photo`, `launch.office_deaf`, `launch.drop_late`).

### The finder answers by degrees: tried on frame 2 (22 December 2026)

Through the case the camera is raised from a place, and the place was a point on the ground: stood on it, the thing of 1964
was there; a pace off it, nothing. The one verb asked for no judgement and did not deepen. The rule now tried on frame 2, in a
player's words: **you see it twice until you stand where he stood.** A rangefinder of the time is focused that way, by bringing
two images into one, and this camera is one.

- **What is drawn** (`task.line`; `story.js` `lineUp`, `past.js` `trace`). Off the place the thing is in the finder twice, faint and in
  grain. One image is where it stood, among tonight's street. The other is the old picture itself, moved by how far the lens
  is from where it was seen: so walking slides one against the other by the true parallax, and nearer or farther makes
  one the larger. They close as the place comes near, come up a little out of the grain, and in line are one and settle into the solid.
- **No words over it** while the player moves: the two images say it. *Seen twice, far apart* comes to one who has stood ten seconds.
- **Shown inside the lines.** Through this frame's 20 degree lens the true second image leaves the finder at ten degrees of turn: tried
  so, one image was seen and the rule was not. So its side and its size are true, and how far it stands off is held in the lines.
- **What counts** is the picture and not the point: within 8 degrees of turn and a fifth of size, taken together, and a third
  more by touch. That is 13 square metres round the blossom on a phone and 8 on a desktop, where a circle of 1.2 m was 4.5. Rule 5 stands: elsewhere
  it is only tonight, and the two images are never solid, never in a print, and take no clue away from whoever cannot find it.
- **Nobody is left without a way.** The goal still says whose stone it is, and the three hints are as they were: a word, the dog, the light.

![The boy's pitch on a phone: far off, nearer, in line](images/first-minute/finder-twice-phone.jpg)

`tools/finder_line.js` plays someone who reads the two images alone, their sides and their sizes, from behind, from the left and
from too near, and fails if they do not arrive (4 to 11 m walked), if the images do not close, or if anything is solid while they
are apart. That a script can read the picture says the picture is enough. It does not say it feels good in the hand: the other
frames keep their light on the ground until the owner has played this one.

**The light on the ground is low.** The story's column of light stood 26 m over the street, and was the strongest thing in a
photoreal picture. By itself it is now a glow under a person's waist at the place's foot; it stands over the crowd's heads, 6 m
above them, only for a player who is lost or has asked for the third hint (`game.js` `beacon`). The line on the paving is a hand
wide and gives the next twenty metres. The amber column over the Scramble in the still tools' pictures was the map tool's own
(`?walk=1`), which neither the story nor the walk draws; on foot it is gone there too.

## 13. What is left, and the marks without colour

What issue 10 asked that a container cannot finish is planned and split off: recorded Japanese voices and faces that
hold a close shot ([VOICES.md](VOICES.md); issues 11 and 12), the hundred metres on a real GPU against photographs
(issue 13), and playtests with people who have not seen the story ([PLAYTEST.md](PLAYTEST.md); issue 14).

The marks do not depend on colour: their kinds are told apart by shape and named in words, and an afterimage's speech
mark is filled with a pale wash as well as drawn in blue (the living's is hollow), so it is told from the living's
without its colour. (It was a broken line until issue 206: on an iPhone's screen the dashes, and its ping's, were a ring of
dots round the afterimage's head.) An answer the
hand is on (the arrows on a keyboard, the d-pad on a pad) has an outline as well as its amber.

What is left of the story's own, each with its issue: the living Sumiko's face in the summation's close shot does not read as a Japanese woman of 84 (issue 34); the old
woman's clear umbrella is not built. Frame 5's place, plain boxes and haze round its print until November 2026 (issue
33), is a hero level of its own: the Ginza line station's underside, piers and the east exit's ground (docs/HERO.md,
"Miyamasu").

## Stuck, and wrong: what the best deduction games do (November 2026)

The owner was stuck twice in one evening: on frame 4's glass, not seeing that a hint could be asked for, and at frame
5's cross-examination, where two wrong answers send the frame back to its beginning. Surveyed before changing either
(design only; nothing of their look, characters or text is used):

| Kind of game | Wrong, and stuck | Taken, or not |
|---|---|---|
| A courtroom adventure series (2001–) | Pressing a statement is free and is how the player learns; only evidence presented wrongly costs, one of five marks. A later collection in the series adds a Story Mode that presents the right evidence itself | Taken: a statement that stands is answered in his own words and struck off for the next try. Not taken: five marks (the question has four statements) and a mode that plays itself |
| A ghost-ship deduction game (2018) | Nothing is ever failed; fates are confirmed three at a time, so a guess is not told right or wrong alone | Its principle is kept: guessing must cost. Here the cost was the frame taken up again, after two; since issue 93 it is a card, a line in the file against the player and a minute of the Stop, and the question asked again |
| A fill-in-the-blanks deduction game (2022) | Hints exist, are limited, and are behind a warning and a small task, so that they are asked for on purpose | Already the rule here (a hint is asked for, never given). What was wrong was that the offer was not seen |
| A 1940s detective game (2011) | A case goes on whatever is answered; reviewers faulted that it was rarely clear why a mistake was a mistake | Taken as a warning: `near`, below |
| A puzzle adventure series (2007–) | Three hints to a puzzle, each saying more, bought by the player | Already here |

What was changed:

- **The offer of a hint is seen.** At 30 s and again at 75 s, and the button keeps an amber edge until a hint is asked
  for. It is still pressed for nobody.
- **A wrong answer narrows the next try.** In frame 5's cross-examination and frame 6's question, a statement that
  stands and a print that is not it are struck off (`story.js` `struck`). After the first wrong answer the roll says
  where to look, without naming the print (`help` on the question).
- **Reasoning the evidence fairly led to is not called a guess.** *Nobody from my gang went up on any roof* looks
  broken by the roof's print (nailed boots on the stair, and every man on the works wore them). It is not: boots are
  not a face, and the foreman is careful to say *my gang*. Pressed, it is answered so, struck off, and not counted
  (`near` on the statement).
- Failing after two counted wrong answers is unchanged: a guesser still fails. (What failing costs changed with issue
  93: *Seen through, and asked again*, above.)

Sources read: the ghost-ship deduction game's article on Wikipedia and Film Stories' essay on its rule of three; PC
Gamer's guide to the courtroom series' later collection (Story Mode) and StrategyWiki's gameplay pages on the series
(the five marks); reviews of the fill-in-the-blanks deduction game at waytoomany.games and Softpedia (the gated
hints); Screen Rant and TechCrunch on the 1940s detective game's interrogations.
