// You are the dog (docs/DOG.md): a toy in the real crossing, opened with ?dog=1 and loaded by nothing else. Hachi under
// your hand, at a dog's height among the legs: he runs, barks, and takes one thing in his mouth. Whoever he takes it from
// comes after him, and never quite catches him; let go of it, and they pick it up.
//
// It draws no city and steps no crowd. game.js gives the walls (nav), the posts, the cars, the crowd's list to read, the
// story's way of standing a person in the street (figure) and the guide's model (companion.js drive); the crowd steps aside
// for him by the rule it has for the guide (game.js crowdKeep: where he is, and where he will be in half a second).
//
// What he does he says on the day's one signal (dogbus.js): where he is each frame, and bark, take, drop, dash as he does them. Anything
// offered there can be taken; the glove is one of them.
//
//   create(g) -> { bus, begin(), step(dt, fwd, side), lens(dt), key(code, repeat), on, state }
//   state is what the harness reads (tools/dog_play.js): the run, the theft, the chase, and how often he was held up.
'use strict';
window.OEDog = (function () {
  // His pace (m/s): a trot with the stick half over, a run with it all the way. A dog of his size gallops at 8 to 12;
  // among people he is held to a run that can still be steered between them
  // He is a puppy, 0.33 m at the withers (docs/PUP.md): his clips stretch to 2.3 m/s at a trot and 5.4 at a run before a paw slides
  const TROT = 2, RUN = 5, NOSE = 0.9;
  const PUSH = 15, STOP = 11, SKID = 17;        // m/s^2: off the mark; let go; turned back on himself at speed
  const TURN = [11, 4.6];                       // rad/s he can come round at: standing, and at a run
  const GRIP = [16, 5.5];                       // 1/s: how fast his feet kill a slide sideways, standing and at a run
  const LEG = 0.28;                             // m from his middle to someone's: a hand's room between a flank and a leg
  const REACH = 1.5;                            // m from his nose a hand's glove can be taken
  // The lens: how far back, how high, and its angle, at rest, at a run, and with somebody after him; upright, a phone's. He is a third of the
  // picture's height at rest, never under a fifth, with the ground behind him: from 0.9 m up he stood against a crowd's legs, a sixth of it,
  // and the owner could not see him (22 December 2026; held by tools/dog_seen.js)
  // (his is near, low and wide: the grown dog's drawn in to half kept him his size and lost the street, a road and people cut off at the waist)
  const CAM = { wide: { back: [1.25, 1.25, 1.35], up: [0.8, 0.68, 0.6], fov: [58, 61, 60] }, tall: { back: [1.0, 1.0, 1.18], up: [0.76, 0.66, 0.58], fov: [72, 75, 74] } };
  const EYE = 0.42, MID = 0.22, AHEAD = 0.45; // (what the lens looks at, his middle, how far before him)
  const CHASE = { near: 1, far: 16, lost: 30, top: 5.7, jog: 2.6, spent: 3.6, wind: 10, start: 0.55 };
  const OWNER = 'R_Business_Female_04_f003';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k;
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);

  const WORDS = {
    en: { hachi: 'Hachi', goals: { wait: 'Take the glove from the woman in black', run: 'Run. Don’t let them have it', stop: 'She is reaching for it. Run, or let it go', down: 'Wait. Let her pick it up', hers: 'She has it back. Take it again' }, bark: 'Bark', sniff: 'Sniff', coming: 'Hachi is on his way', take: 'Take it', drop: 'Let go', mouth: 'Mouth', keys: 'WASD run · Space bark · E mouth · hold Q sniff', hey: ['Hey! My glove!', 'Oh! Give it back!'], chase: ['Wait! Please!', 'Come back here!', 'That’s mine!'], tease: ['Got you… no!', 'You’re laughing at me.', 'Good boy… good boy…', 'One… two… three!', 'Just the glove. Please.', 'My grandmother knitted that.', 'I have a train to catch.', 'Are you even listening?'], puff: ['Hah… hah…', 'So fast…'], back: ['Oh, you… thank you.', 'You just wanted to play.'], pet: ['Good boy.', 'Oh, you’re so soft.', 'Are you waiting for somebody?'], bye: ['Off you go, then.', 'See you, boy.'], join: ['After that dog!', 'I’ll help you!', 'He went this way!', 'Wait for me!'], cheer: ['Ha ha ha!', 'He’s talking to us!', 'Good one, Hachi!'], got: ['Got it! Ha!', 'Mine again!'], dare: ['Come on, then. Come and get it!', 'Want it? Over here!', 'Too slow, are we?'], street: ['Whoa!', 'A dog!', 'Isn’t that Hachi?', 'Ha ha! Go on!', 'Oops, after you.'] },
    zh: { hachi: '八公', goals: { wait: '叼走黑衣女士手里的手套', run: '快跑，别让他们抢回去', stop: '她伸手来拿了：跑，或者松口', down: '等一等，让她捡起来', hers: '手套被她拿回去了，再去叼来' }, bark: '叫', sniff: '闻', coming: '八公正往这边来', take: '叼走', drop: '松口', mouth: '嘴', keys: 'WASD 跑 · 空格 叫 · E 嘴 · 按住 Q 闻', hey: ['喂！我的手套！', '啊！还给我！'], chase: ['等一下！拜托！', '回来呀！', '那是我的！'], tease: ['抓到……没有！', '你在笑我吧。', '乖……乖……', '一……二……三！', '手套给我就好，拜托。', '那是我奶奶织的。', '我还要赶电车呢。', '你有在听吗？'], puff: ['呼……呼……', '好快……'], back: ['真是的……谢谢你。', '你只是想玩呀。'], pet: ['乖。', '好软呀。', '你在等谁吗？'], bye: ['去吧。', '再见啦。'], join: ['追那只狗！', '我来帮你！', '往这边跑了！', '等等我！'], cheer: ['哈哈哈！', '它在跟我们说话呢！', '好样的，八公！'], got: ['拿到了！哈！', '又是我的了！'], dare: ['来呀，来拿呀！', '想要吗？在这儿呢！', '追不上了吧？'], street: ['哇！', '有只狗！', '那不是八公吗？', '哈哈！快跑！', '哎呀，您先请。'] },
    ja: { hachi: 'ハチ公', goals: { wait: '黒い服の女の人の手袋をくわえる', run: '走れ。取り返されるな', stop: '手が伸びてくる。走るか、はなすか', down: '待って。拾わせてあげよう', hers: '取り返された。もう一度くわえよう' }, bark: '吠える', sniff: 'かぐ', coming: 'ハチ公が、こちらへ向かっています', take: 'くわえる', drop: 'はなす', mouth: '口', keys: 'WASD 走る · スペース 吠える · E 口 · Q 長押し かぐ', hey: ['ちょっと！私の手袋！', 'あっ！返して！'], chase: ['待って！お願い！', '戻っておいで！', 'それ、私の！'], tease: ['つかまえ…た、くない！', '笑ってるでしょ。', 'いい子…いい子…', 'いち…に…さん！', '手袋だけでいいの、お願い。', 'おばあちゃんが編んでくれたの。', '電車に遅れちゃう。', 'ちゃんと聞いてる？'], puff: ['はぁ…はぁ…', '速い…'], back: ['もう…ありがとう。', '遊びたかっただけね。'], pet: ['いい子だね。', 'ふわふわ。', '誰か待ってるの？'], bye: ['いってらっしゃい。', 'またね。'], join: ['あの犬を追え！', '手伝うよ！', 'こっちに行った！', '待ってー！'], cheer: ['あははは！', '返事してる！', 'いいぞ、ハチ公！'], got: ['取った！', 'また私のもの！'], dare: ['ほら、取りにおいで！', '欲しい？こっちだよ！', 'もう追いつけない？'], street: ['わっ！', '犬だ！', 'ハチ公じゃない？', 'あはは、行け！', 'おっと、お先にどうぞ。'] },
  };

  function create(g) {
    const { THREE, W, player, camera, nav, posts } = g;
    const words = () => WORDS[g.lang.lang] || WORDS.en, pick = a => a[Math.floor(Math.random() * a.length)];
    const st = { upMs: 0, on: false, t: 0, v: 0, vx: 0, vy: 0, h: 0, skid: 0, stuck: 0, stuckT: 0, brushed: 0, ran: 0, barks: 0, thefts: 0, returns: 0, chaseT: 0, gap: 0, nearest: 99, turnMs: null, mouth: '', owner: 'wait' };
    const bus = g.bus || (window.OEDogBus ? OEDogBus.create() : null), dog0 = bus.dog;
    let dog = null, owner = null, glove = null, box = null, ui = null, bubble = null, sayT = 0, sayAt = null, streetT = 4, chaseSay = 0;
    let roll = 0, pitch = 0, camYaw = 0, camAt = null, fov = 52, bob = 0, ask = null, gaspT = 0;
    const trail = []; // (where he has run, a point each 0.6 m: his owner comes along it, and so never into a wall)
    const eyes = new Map(), eyeV = new THREE.Vector3();

    // ---- the glove: a knitted one, a right hand's, palm down, its fingers forward. Metres, y up, -z the way they point
    // a knitted glove at a hand's own size, in two halves about a fold across the palm: flat in her hand and on the ground, over his lower jaw with an
    // end down each cheek (fold: how far each half hangs, rad)
    function makeGlove() {
      const grp = new THREE.Group(), cuff = new THREE.Group(), tips = new THREE.Group(), wool = new THREE.MeshStandardMaterial({ color: '#e2231f', roughness: 0.95, emissive: '#54100c' }), rib = new THREE.MeshStandardMaterial({ color: '#b81b1a', roughness: 1, emissive: '#3c0a09' });
      const add = (to, geo, m, x, y, z, rx = 0, ry = 0, s = null) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); if (s) o.scale.set(...s); o.castShadow = true; to.add(o); };
      const palm = new THREE.SphereGeometry(0.05, 14, 10), f = new THREE.CapsuleGeometry(0.0115, 0.055, 4, 8);
      add(cuff, palm, wool, 0, 0.016, 0.018, 0, 0, [0.93, 0.32, 0.85]); add(tips, palm, wool, 0, 0.016, -0.018, 0, 0, [0.95, 0.32, 0.85]);
      [[-0.034, 0.05, 0.2], [-0.012, 0.062, 0.06], [0.011, 0.06, -0.05], [0.033, 0.048, -0.18]].forEach(([x, l, a]) => add(tips, f, wool, x * 1.1, 0.014, -0.05 - l * 0.55, Math.PI / 2, a));
      add(cuff, f, wool, 0.054, 0.013, 0.004, Math.PI / 2, -0.75);
      add(cuff, new THREE.CylinderGeometry(0.036, 0.04, 0.05, 14), rib, 0, 0.016, 0.075, Math.PI / 2, 0, [1, 1, 0.42]);
      grp.add(cuff, tips); grp.fold = (a, b = a) => { cuff.rotation.x = a; tips.rotation.x = -b; };
      return grp;
    }

    // ---- what is on the screen: two buttons on a phone, a line of keys on a desktop that goes once he has run
    function build() {
      const css = document.createElement('style');
      css.textContent = `.game-stage.dog-on > :not(canvas):not(.dog-ui):not(#g-touch):not(#g-loader):not(#g-menu), .game-stage.dog-on #g-touch > .gt-btns { display: none !important; }
.game-stage.dog-on #g-touch { display: ${g.touch ? 'block' : 'none'} !important; }
.game-stage.dog-wait #g-touch, .game-stage.dog-end #g-touch, .dog-end .dog-ui > :not(.shot):not(.g-walk-bark) { visibility: hidden; }
.dog-ui { position: absolute; inset: 0; z-index: 9; pointer-events: none; }
.dog-ui .keys { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); font: 400 13px/1 var(--f-mono); letter-spacing: 0.12em; color: var(--paper); text-shadow: 0 1px 10px #000, 0 0 3px #000; transition: opacity 0.8s; white-space: nowrap; }
.dog-ui .bt { position: absolute; right: max(18px, env(safe-area-inset-right)); display: grid; gap: 10px; bottom: max(18px, env(safe-area-inset-bottom)); pointer-events: auto; }
.dog-ui .bt button { width: 64px; height: 64px; border-radius: 50%; border: 1.5px solid rgba(244, 239, 230, 0.75); background: rgba(4, 8, 18, 0.5); color: var(--paper); font: 400 13px/1.2 var(--f-body); touch-action: none; user-select: none; -webkit-user-select: none; }
.dog-ui .bt button.can { border-color: var(--amber); color: var(--amber); }
.dog-ui .bt button:active { transform: scale(0.94); }
.dog-ui .hint { position: absolute; left: 0; top: 0; padding: 6px 10px; border-radius: 3px; background: rgba(4, 8, 18, 0.66); color: var(--amber); font: 400 13px/1 var(--f-body); opacity: 0; transition: opacity 0.2s; white-space: nowrap; }
.dog-ui { --amber: #ffcf8a; } .dog-ui:has(> .shot) > :not(.shot) { visibility: hidden; }
.dog-ui .shot { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 18px; pointer-events: auto; background: rgba(4, 8, 18, 0); transition: background 0.8s; padding: 16px; }
.dog-ui .shot.on { background: rgba(4, 8, 18, 0.55); }
.dog-ui .shot i { position: absolute; inset: 0; background: #fff; opacity: 1; transition: opacity 0.7s ease-out; pointer-events: none; z-index: 2; } .dog-ui .shot.on i { opacity: 0; }
.dog-ui .shot canvas { display: block; max-width: min(86vw, 900px); max-height: 72vh; width: auto; height: auto; box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6); transform: rotate(-1.2deg); }
.dog-ui .shot .go { display: flex; gap: 12px; } .dog-ui .shot button { font: 500 16px/1 var(--f-body); padding: 14px 22px; border-radius: 3px; border: 1px solid rgba(244, 239, 230, 0.7); background: rgba(4, 8, 18, 0.6); color: var(--paper); cursor: pointer; } .dog-ui .shot button:last-child { background: var(--amber); border-color: var(--amber); color: #14161c; }
.dog-ui #g-story-goal.n span { font-size: ${g.touch ? 21 : 28}px; line-height: 1.2; text-shadow: 0 1px 10px rgba(4, 8, 18, 0.7); }
.dog-ui .hint kbd { font: inherit; border: 1px solid currentColor; border-radius: 2px; padding: 1px 5px; margin-right: 6px; }`;
      document.head.appendChild(css);
      ui = document.createElement('div'); ui.className = 'dog-ui'; ui.style.visibility = 'hidden'; // (it showed through the loader)
      ui.innerHTML = `${g.touch ? '<div class="bt"><button type="button" data-k="sniff"></button><button type="button" data-k="bark"></button><button type="button" data-k="mouth"></button></div>' : '<div class="keys"></div>'}<div class="hint"></div><div class="g-walk-bark" style="opacity:0"></div>`;
      g.stage.appendChild(ui); g.stage.classList.add('dog-on', 'dog-wait');
      bubble = ui.querySelector('.g-walk-bark');
      if (g.touch) { ui.querySelector('[data-k=bark]').textContent = words().bark; ui.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (g.A && g.A.start) g.A.start(); b.dataset.k === 'bark' ? bark() : b.dataset.k === 'sniff' ? sniff(true) : mouth(); })); const q = ui.querySelector('[data-k=sniff]'); q.textContent = words().sniff; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(e, () => sniff(false)); }
      else ui.querySelector('.keys').textContent = words().keys;
    }
    const proj = new THREE.Vector3();
    function onScreen(el, x, y, z, lift = 0) { // (an element's foot over a point of the street; false behind the lens or off the frame)
      proj.copy(W(x, y, z)); const front = proj.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) > 0.2; proj.project(camera);
      const r = g.stage.getBoundingClientRect(), px = (proj.x + 1) / 2 * r.width, py = (1 - proj.y) / 2 * r.height;
      if (!front || px < 0 || px > r.width || py < -40 || py > r.height) return false;
      const w = el.offsetWidth / 2 + 8;
      el.style.transform = `translate(${clamp(px, w, r.width - w) - w + 8}px, ${Math.max(10, py - el.offsetHeight - lift)}px)`;
      return true;
    }
    // (one of a list nobody has said this last minute; none left: nothing said)
    const said = new Map(), fresh = list => { const q = list.filter(t => !(said.get(t) > st.t - 60)); return q.length ? pick(q) : ''; };
    const say = (text, at, secs = 2.4) => { if (!text) return; said.set(text, st.t); bubble.textContent = text; sayAt = at; sayT = secs; st.said = text; };
    const headOf = f => () => [f.x, f.y, f.z + 1.9];

    // ---- begun: the hour of the story, him where you stand at the kerb, the walk green, and one person ahead with a glove
    function begin() {
      if (st.on) return;
      if (!home) home = { x: player.x, y: player.y, z: player.z, h: player.h };
      if (g.hurry) g.hurry(OWNER); // (hers before the crowd's: she is the first person he meets)
      g.dress(); build();
      Object.assign(player, { mode: 'dog', speed: 0, auto: null }); player.rig.root.visible = false;
      st.on = true; st.h = player.h; camYaw = g.cam.yaw = player.h;
      dog = g.guide(); dog.drive(pose());
      const j = g.scramble(); if (j) { g.walkIn(j, 4); g.clearBox(j); g.muster(); }
      // (a few steps on and to the side, off the line he starts to run along, looking the other way)
      // (at the kerb beside him, waiting with everybody for the walk)
      const kerb = q => q && !(nav.carriageway && nav.carriageway(q[0], q[1])) ? q : null, at = kerb(place(0.6, 2.6)) || kerb(place(0.2, -2.6)) || kerb(place(-0.8, 2.8)) || kerb(place(-1.5, -2.6)) || place(-2.6, 0) || [player.x, player.y];
      owner = g.figure({ character: OWNER, name: 'glove' }, at);
      owner.home = [owner.x, owner.y]; owner.face(owner.x + Math.sin(st.h + 0.5) * 5, owner.y + Math.cos(st.h + 0.5) * 5);
      glove = makeGlove(); g.world.add(glove);
      first = { me: { x: player.x, y: player.y, z: player.z, h: player.h }, her: at }; st.t = 0; st.owner = 'wait'; tell();
      item = bus.offer({ id: 'glove', kind: 'glove', at: [owner.x, owner.y, player.z], reach: 0.6 + REACH, whose: 'glove', obj: glove });
    }
    // ---- behind the loader: he and she and everyone of the crowd's cast on the GPU, the late parts in, and the street drawn once all the way
    // round, so that nothing the first minute shows is used for the first time in it. Then he stands alone in the open, facing you
    let spin = null, intro = -1, still0 = true; // (still0: he stands as he is until the loader goes)
    const wait = ms => new Promise(q => setTimeout(q, ms)), until = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(50); return f(); };
    // (a dog shown before the street is there, window.OEDogFirst, says when it has handed over: its `gone`. Without one he
    // begins at once, and so he does when something here has failed, or he would stand for good)
    const LIT = 0.45; let lit = 0; // (the first dog stands in a warmer, brighter light: this one begins nearer to it and comes down to the street's in a second)
    function starts() {
      const go = () => { still0 = false; if (F && F.first) lit = LIT; setTimeout(() => { ui.style.visibility = ''; g.stage.classList.remove('dog-wait'); }, g.reduced ? 0 : 750); } /* (once the loader has faded, 0.7 s: game.js loaderOut) */, F = window.OEDogFirst;
      if (F && F.gone) F.gone.then(go, go); else go();
    }
    async function ready(msg) { try { await behind(msg); } finally { starts(); } }
    async function behind(msg) {
      const t0 = performance.now(); msg(words().coming); g.rush(true);
      const say = w => { st.behind = (st.behind || '') + ` ${w} ${Math.round(performance.now() - t0)}/${g.waiting()}`; };
      const sent = ms => { let n = 0; return until(() => (n = g.waiting() ? 0 : n + 1) > 6, ms); };
      await until(() => st.on && dog && dog.ready, 60000);
      clipsFor('f'); clipsFor('m');
      await Promise.all([Promise.race([Promise.all([g.late().then(() => say('late')), g.cast().then(() => say('people'))]).catch(() => 0), wait(60000)]), until(() => g.have(OWNER) && files.f.clips && files.m.clips, 20000)]);
      say('cast'); await Promise.race([Promise.all([dog.root, glove, owner.rig.root].map(o => g.warm(o))).catch(() => 0), wait(15000)]);
      say('warm'); await sent(40000); say('sent');
      for (let i = 0; i < 10; i++) { spin = i * Math.PI / 5; let f = g.frames(), h = -1; if (i && i % 3 === 0) say(`turn ${i} gate ${g.gate()}`); await until(() => { const n = g.frames(); if (n < f + 2) return false; const q = g.gate(), same = q === h; h = q; f = n; return same; }, 4000); }
      await until(g.ways, 10000); say('round'); await sent(20000); say('sent'); g.rush(false);
      spin = null; g.clearRound(player.x, player.y, 4.5); st.t = 0; intro = 0;
      const f = g.frames(); await until(() => g.frames() > f + 2, 4000); // (the opening's first picture is drawn behind the loader too)
      st.upMs = Math.round(performance.now() - t0);
    }
    const INTRO = 4.6, SWING = 2.5, front = () => ang(st.h + Math.PI - 0.45);
    function opening(dt) {
      if (intro < 0 || intro >= INTRO) return;
      if (still0) return; const was = intro; intro += dt; const at = q => was < q && intro >= q;
      if (at(0.7)) bark(); if (at(1.5)) shakeT = SHAKE;
    }
    function place(fwd, side) {
      const x = player.x + Math.sin(st.h) * fwd + Math.cos(st.h) * side, y = player.y + Math.cos(st.h) * fwd - Math.sin(st.h) * side;
      const w = nav.walk(x, y, player.z, true);
      return w.ok && !posts.pushOut(x, y, 0.6, w.z).hit ? [x, y] : null;
    }
    // where he is, for whoever listens (each frame, and before anything is said of him)
    let item = null, dashed = false, swerve = 0;
    function tell() { Object.assign(dog0, { x: player.x, y: player.y, z: player.z, h: st.h, speed: st.v }); }
    const pose = () => ({ x: player.x, y: player.y, z: player.z, h: Math.PI / 2 - st.h, v: st.v, look: ask, clip: st.v < 0.3 && shakeT > 0 ? 'shake' : st.sit ? 'sit' : null });

    // ---- him: a body with weight. The stick says a way and a pace; he turns as fast as his pace lets him, his feet slide out
    // as he does, and turned back on himself at a run he sits into a skid and comes round
    function step(dt, fwd, side) {
      if (!st.on || !dog || dt <= 0) return;
      if (intro < 0 || end) { fwd = side = 0; if (intro < 0) stillT = 0; } else { opening(dt); if (intro < SWING && intro > 0.3 && Math.hypot(fwd, side) > 0.3) intro = SWING; } // (a hand on the stick: the lens comes round at once)
      st.t += dt;
      const m = Math.min(1, Math.hypot(fwd, side)), dir = (intro < INTRO ? st.h0 ?? (st.h0 = st.h) : camYaw) + Math.atan2(side, fwd), sp = Math.hypot(st.vx, st.vy);
      const off = m > 0.08 ? ang(dir - st.h) : 0, k = clamp(sp / RUN, 0, 1);
      if (m > 0.08) { if (st.askT == null) { st.askT = st.t; st.askH = st.h; } if (st.turnMs == null && Math.abs(off) < 0.2 && Math.abs(ang(st.h - st.askH)) > 0.5) st.turnMs = Math.round((st.t - st.askT) * 1000); } else { st.askT = null; }
      const want = m < 0.08 ? 0 : dog0.sniff ? NOSE * m : m < 0.6 ? TROT * m / 0.6 : mix(TROT, RUN, (m - 0.6) / 0.4);
      const back = Math.abs(off) > 1.9 && sp > 2.5;
      st.skid = back ? 1 : Math.max(0, st.skid - dt * 4);
      { const r = mix(TURN[0], TURN[1], back ? 0.2 : k) * dt; st.h = ang(st.h + clamp(off, -r, r)); }
      const fx = Math.sin(st.h), fy = Math.cos(st.h);
      let a = st.vx * fx + st.vy * fy, l = st.vx * fy - st.vy * fx;       // (along him, and out to his right)
      const goal = back ? 0 : want * Math.max(0.35, Math.cos(Math.min(1.2, Math.abs(off)))), rate = back ? SKID : goal > a ? PUSH * (1 - 0.55 * k) : m < 0.08 ? STOP : STOP * 0.8;
      const a0 = a; a += clamp(goal - a, -rate * dt, rate * dt);
      l *= 1 - ease(mix(GRIP[0], GRIP[1], k), dt);
      st.vx = fx * a + fy * l; st.vy = fy * a - fx * l;
      // the people: he goes between them. Whoever's legs are in the way ahead turn him a hand's breadth early, to the side he is
      // already on; and against a leg he slides round it, and keeps his pace
      // (of the ways a little to either side the one with the most room, the last one kept unless another is clearly better: pushed
      // off each leg by itself he went straight at two people, one push against the other)
      let sx = 0, sy = 0; const v1 = Math.hypot(st.vx, st.vy);
      if (v1 > 1.2) {
        const P = []; around(3, (x, y) => { const dx = x - player.x, dy = y - player.y; if (dx * st.vx + dy * st.vy > 0) P.push([dx, dy]); });
        let best = 0, bc = 1e9; if (P.length) for (let i = -4; i <= 4; i++) {
          const th = i * 0.19, c = Math.cos(th), s = Math.sin(th), ux = (st.vx * c + st.vy * s) / v1, uy = (st.vy * c - st.vx * s) / v1; let cost = Math.abs(th) * 0.5 + Math.abs(th - swerve) * 0.35;
          for (const [dx, dy] of P) { const u = dx * ux + dy * uy, w = Math.abs(dx * uy - dy * ux); if (u > 0.05 && u < 3 && w < 0.62) cost += (0.62 - w) / 0.62 * (1.15 - u / 3) * 2.2; }
          if (cost < bc) { bc = cost; best = th; }
        }
        swerve += (best - swerve) * ease(18, dt); const c = Math.cos(swerve), s = Math.sin(swerve); sx = st.vx * c + st.vy * s - st.vx; sy = st.vy * c - st.vx * s - st.vy;
      } else swerve = 0;
      let mx = (st.vx + sx) * dt, my = (st.vy + sy) * dt; const x0 = player.x, y0 = player.y;
      const go = (dx, dy) => { const q = nav.slide(player.x, player.y, player.z, dx, dy), w = nav.walk(q.x, q.y, player.z, true); if (!w.ok) return false; player.x = q.x; player.y = q.y; player.z = w.z < player.z - 0.02 ? Math.max(w.z, player.z - 5 * dt) : w.z; return true; };
      if (mx || my) { if (!go(mx, my) && !go(mx, 0)) go(0, my); }
      let touched = 0;
      around(0.8, (x, y) => { const dx = player.x - x, dy = player.y - y, d = Math.hypot(dx, dy) || 1e-3; if (d >= LEG) return; touched++; const p = (LEG - d) * 0.7; go(dx / d * p, dy / d * p); });
      if (touched) st.brushed += dt;
      const boxes = g.boxes(player.x, player.y);
      let o = boxes.length ? g.pushCars(player.x, player.y, player.z, 0.35, boxes) : null; if (o && o.hit) { player.x = o.x; player.y = o.y; }
      o = posts.pushOut(player.x, player.y, 0.3, player.z); if (o.hit && nav.walk(o.x, o.y, player.z, true).ok && !(o.hit.kind === 'story')) { player.x = o.x; player.y = o.y; }
      const gone = Math.hypot(player.x - x0, player.y - y0) / dt;
      if (gone < v1 * 0.7) { const q = Math.max(0.2, gone / Math.max(0.1, v1)); st.vx *= mix(1, q, 0.5); st.vy *= mix(1, q, 0.5); } // (a wall takes his pace; a shoulder does not)
      st.held = m > 0.5 && gone < 0.5 ? (st.held || 0) + dt : 0;
      if (st.held > 0.3) { if (st.held - dt <= 0.3) st.stuck++; st.stuckT += dt; }
      if (gone > 4) st.ran += dt;
      st.v = m < 0.08 && Math.hypot(st.vx, st.vy) < 0.25 ? 0 : gone; /* (his own pace: stood in a crowd its legs push him a hand's breadth a frame, over 1 m/s at sixty frames a second, and he was never caught) */ player.speed = st.v; player.h = st.h;
      // his weight: into a turn, up as he drives off, down on his hands as he stops
      const acc = (a - a0) / dt;
      roll += (clamp(off * k * 0.42 + l * 0.05, -0.34, 0.34) - roll) * ease(9, dt);
      pitch += (clamp(acc * 0.0085, -0.2, 0.13) - pitch) * ease(10, dt);
      rest(dt, m);
      ask = dog0.sniff ? [player.x + Math.sin(st.h) * 1.1, player.y + Math.cos(st.h) * 1.1, player.z] : petter && petter.ph !== 'out' ? [petter.x(), petter.y(), player.z + (petter.ph === 'come' ? 1.5 : 0.95)] : end || bigK > 0.3 || frontK > 0.4 && st.t % 5 < 3.2 ? [camera.position.x, -camera.position.z, camera.position.y] : owner && st.owner !== 'wait' && !st.v ? [owner.x, owner.y, owner.z + 1.5] : null;
      if (dog.lift) { if (!still0 && lit > 0) lit = Math.max(0, lit - dt * LIT / 1.1); dog.lift(still0 && window.OEDogFirst && OEDogFirst.first ? LIT : lit); }
      dog.drive(pose()); dog.tick(dt);
      dog.root.rotation.x = roll + (shakeT > 0 && st.v >= 0.3 ? Math.sin(shakeT * 44) * 0.24 * Math.sin(Math.min(1, shakeT / SHAKE) * Math.PI) : 0); dog.root.rotation.z = pitch;
      const last = trail[trail.length - 1]; if (!last || Math.hypot(last[0] - player.x, last[1] - player.y) > 0.6) { trail.push([player.x, player.y]); if (trail.length > 220) trail.shift(); }
      tell(); if (st.v > 5 && !dashed) { dashed = true; bus.did('dash'); } else if (st.v < TROT) dashed = false;
      if (item && !st.mouth) item.at = st.owner === 'down' ? [glove.userData.x, glove.userData.y, player.z] : [owner.x, owner.y, player.z];
      green(dt); chase(dt); street(dt); marks(dt);
    }
    // everyone within r of him, where they are drawn: the crowd, and the owner
    function around(r, fn) {
      const C = g.crowd;
      if (C && C.P) for (let i = 0, n = Math.min(C.active, C.P.length); i < n; i++) { const p = C.P[i]; if (p.line < 0 && !p.pz) continue; const x = p.rx ?? p.x, y = p.ry ?? p.y; if (Math.abs(x - player.x) < r && Math.abs(y - player.y) < r && Math.abs((p.z ?? player.z) - player.z) < 2) fn(x, y, p, i); }
      if (owner && Math.abs(owner.x - player.x) < r && Math.abs(owner.y - player.y) < r) fn(owner.x, owner.y, owner, -1);
    }
    // the walk stays green while he, or whoever is after him, is on the road: no car is let go at them
    // (and it is his play's: everybody stands at the kerbs till he has the glove, HOLD seconds at the most, and the walk goes green as he takes it:
    // he is off into the whole crossing on its feet at once. Played on a red man it was bare asphalt)
    const HOLD = 25; let let0 = false, heldT = 0;
    function green(dt) {
      const j = g.scramble(); if (!j) return;
      if (!let0) { heldT += dt; if (st.mouth || heldT > HOLD) { let0 = true; g.walkIn(j, 0.35); g.muster(); } else if (heldT > 1) g.walkIn(j, 4); return; }
      if (st.owner === 'start' && !(j.ph === 3 && j.st === 'g') && !(j.nxt === 3 && j.st === 'r')) { g.walkIn(j, 1.2); g.clearBox(j); g.muster(); return; } // (taken again on a red man: the walk's turn next)
      if (!(j.ph === 3 && j.st === 'g')) return;
      const on = p => p && nav.carriageway && nav.carriageway(p.x, p.y);
      if (j.t > (st.owner === 'chase' ? 6 : 18) && (on(player) || st.owner === 'chase')) g.walkIn(j, st.owner === 'chase' ? -1 : -10); // (put back early: nobody sets off with less of the walk left than it takes to cross, actors.js plazaStep, and held at its middle the crossing emptied in half a minute)
    }

    // ---- still a while, he sits; and sat, somebody comes over, goes down on their heels and pets him. It is worth nothing: it is
    // there because everybody will try it. Whoever is nearest: her, if she has her glove, else one of the crowd walking by
    let petter = null, stillT = 0, petCool = 0, shakeT = 0, files = null;
    const SHAKE = 1.6, SIT = 1.8, IN = 2.35, OUT = 2.4, PET = 7;
    // (the clips, a file a sex, asked for as he first stands still. The men's way down and up takes twice as long as the women's: played at theirs)
    const clipsFor = sex => { files = files || {}; if (!files[sex]) { files[sex] = { clips: null }; new THREE.GLTFLoader().load(`assets/people/R_clips_dog_${sex}.glb`, q => {
      for (const c of q.animations) if (/(In|Out)$/.test(c.name) && c.duration > 3) { const k = 2.6 / c.duration; for (const t of c.tracks) for (let i = 0; i < t.times.length; i++) t.times[i] *= k; c.resetDuration(); }
      files[sex].clips = q.animations; if (g.gestures) g.gestures(sex).then(cl => { files[sex].clips = q.animations.concat(cl); }).catch(() => 0); }, null, e => console.warn('The clips of people with the dog did not load:', e)); } return files[sex].clips; };
    const sexOf = c => (/Female/.test(c || '') ? 'f' : 'm');
    let hot = 0, blinkT = 2;
    function rest(dt, m) {
      // (out of breath once he has run, his tongue over his lip till it is gone; and he blinks: standing and sitting have blinks of their own)
      hot = clamp(hot + (st.v > 3.5 ? dt : -dt * 0.7), 0, 9); dog.over('pant', hot > 3 && st.v < 3 && !st.mouth && shakeT <= 0); if ((blinkT -= dt) < 0) { blinkT = 3 + Math.random() * 3; if (st.v > 0.3) dog.over('blink', 'once'); }
      petCool -= dt; shakeT = Math.max(0, shakeT - dt);
      const busy = st.owner !== 'wait' || st.mouth || dog0.sniff;
      stillT = m < 0.08 && !st.v && !busy && intro >= INTRO ? stillT + dt : 0;
      if (stillT > 0.5) { clipsFor('f'); clipsFor('m'); }
      if (!st.sit && stillT > SIT) { st.sit = true; bus.did('sit'); }
      if (st.sit && !stillT) { st.sit = false; bus.did('up'); if (petter) leave(true); }
      if (st.sit && !bus.busy && !petter && petCool <= 0 && stillT > SIT + 0.7 && files.f.clips && files.m.clips) petter = come();
      if (petter) pet(dt);
    }
    // someone to come: { x(), y(), rig(), go(x, y), face(), there(), done() }
    function come() {
      const spot = (x, y) => { const a = Math.atan2(x - player.x, y - player.y); return [player.x + Math.sin(a) * 0.62, player.y + Math.cos(a) * 0.62]; };
      if (owner && Math.hypot(owner.x - player.x, owner.y - player.y) < 6) { const at = spot(owner.x, owner.y); return { by: 'glove', ph: 'come', t: 0, sex: 'f', x: () => owner.x, y: () => owner.y, rig: () => owner.rig, step: () => { const e = Math.hypot(at[0] - owner.x, at[1] - owner.y); if (e > 0.25) owner.walkTo(at[0], at[1], 1.2); else owner.to = null; return e <= 0.3; }, done: () => {} }; }
      const C = g.crowd, reg = { goal: { x: 0, y: 0, face: null, pace: 1.5 }, there: false };
      const p = C.enlist(q => { const d = Math.hypot(q.x - player.x, q.y - player.y); return d > 1.6 && d < 14 && Math.abs(q.z - player.z) < 0.5 && !!g.rigOf(C.P.indexOf(q)); }, player.x, player.y, player.z, 0, reg, true);
      st.calls = (st.calls || '') + (p ? ` ${Math.hypot(p.x - player.x, p.y - player.y).toFixed(1)}m` : ' none'); // (for the check: whom he waited for)
      if (!p) { petCool = 1; return null; }
      const at = spot(p.x, p.y), i = C.P.indexOf(p); reg.goal.x = at[0]; reg.goal.y = at[1];
      return { by: p.id != null ? `crowd:${p.id}` : 'crowd', ph: 'come', t: 0, sex: sexOf(p.look && p.look.character), x: () => p.rx ?? p.x, y: () => p.ry ?? p.y, rig: () => g.rigOf(i), step: () => { const e = Math.hypot(at[0] - p.x, at[1] - p.y); if (e < 0.3) { reg.goal.x = p.x; reg.goal.y = p.y; reg.goal.face = Math.atan2(player.x - p.x, player.y - p.y); } return reg.there && e < 0.45; }, done: () => { reg.goal.face = null; C.resume(p); } };
    }
    // (their hands' clip: laid on whichever figure they are drawn with now)
    function wear(q, c) { const r = q.rig(); if (!r || !r.setLook) return; if (q.on !== r) { if (q.on && q.on.setLook) q.on.setLook({ clip: null }); q.on = r; q.clip = null; r.borrow(files[q.sex].clips); } if (q.clip !== c) { q.clip = c; r.setLook({ clip: c }); } }
    function pet(dt) {
      const q = petter; q.t += dt; const next = ph => { q.ph = ph; q.t = 0; };
      if (q.ph === 'come') { if (q.step()) next('in'); else if (q.t > 11) { st.calls = (st.calls || '') + ` gave up at ${Math.hypot(q.x() - player.x, q.y() - player.y).toFixed(1)}m`; q.done(); petter = null; petCool = 2; } return; }
      if (q.ph === 'in') { wear(q, 'CrouchIn'); if (q.t > IN) { next('pet'); st.petted = (st.petted || 0) + 1; bus.did('petted', { by: q.by }); say(pick(words().pet), () => [q.x(), q.y(), player.z + 1.35], 3); } }
      else if (q.ph === 'pet') { wear(q, 'CrouchPet'); hand(q, Math.min(1, q.t / 0.7)); if (q.t > PET) leave(false); }
      else { hand(q, Math.max(0, 1 - q.t / 0.4)); wear(q, 'CrouchOut'); if (q.t > OUT) { wear(q, null); q.done(); petter = null; petCool = 6; } }
    }
    // (the clip's own hand is out in front of them, at nothing: laid on him, from behind his ear down his neck and back, two seconds a stroke)
    const palm = new THREE.Vector3();
    function hand(q, w) {
      const r = q.on, b = dog.headBone; if (!r || !b) return;
      if (w <= 0) { r.hold = null; r.holdW = 1; return; }
      b.getWorldPosition(palm); const k = 0.5 - 0.5 * Math.cos(q.t * 3.1), sx = q.x() - player.x, sy = q.y() - player.y, d = Math.hypot(sx, sy) || 1;
      palm.x += sx / d * 0.04 - Math.sin(st.h) * 0.13 * k; palm.z -= sy / d * 0.04 - Math.cos(st.h) * 0.13 * k; palm.y += 0.14 - 0.08 * k; // (over the crown of his head, 0.12 m above its joint)
      r.hold = palm; r.holdW = w * w * (3 - 2 * w);
    }
    function leave(ran) {
      const q = petter; if (!q || q.ph === 'out') return;
      if (q.ph === 'come' || q.ph === 'in' && q.t < 0.6) { wear(q, null); q.done(); petter = null; petCool = 3; return; }
      if (ran && q.ph === 'pet') { shakeT = SHAKE; bus.did('shake'); say(pick(words().bye), () => [q.x(), q.y(), player.z + 1.5], 2); }
      q.ph = 'out'; q.t = 0;
    }

    // ---- his nose, down for as long as it is held (what there is to smell is the day's, and drawn by it: bus.smells). He goes at a walk with it
    const sniff = on => { if (!st.on || !!on === dog0.sniff) return; bus.did(on ? 'sniff' : 'unsniff'); };
    addEventListener('keyup', e => { if (e.code === 'KeyQ') sniff(false); }); addEventListener('blur', () => sniff(false));

    // ---- his voice, and his mouth
    function bark() {
      if (!st.on) return;
      st.barks++; const soft = !!st.mouth; bus.did('bark');
      if (g.A && g.A.woof) g.A.woof(1, soft);
      pitch -= 0.13; gaspT = 0; dog.over('bark', 'once');
      around(soft ? 2.5 : 5, (x, y, p, i) => { if (i >= 0) look(p, 1.8); });
      if (band.length && st.v < 1) say(pick(words().cheer), () => { const p = band[band.length >> 1].p; return [p.rx ?? p.x, p.ry ?? p.y, player.z + 1.9]; }, 2);
    }
    const nose = () => [player.x + Math.sin(st.h) * 0.6, player.y + Math.cos(st.h) * 0.6];
    const can = () => !!st.mouth || bus.things.some(t => Math.hypot(t.at[0] - player.x, t.at[1] - player.y) <= (t.reach || OEDogBus.REACH) && Math.abs((t.at[2] ?? player.z) - player.z) < 1);
    function mouth() {
      if (!st.on || end || !can()) return; // (caught, he has had his turn: taken again there, there was no picture)
      if (st.mouth) { // let go: it lies where his mouth was
        const t = bus.drop(); st.mouth = '';
        if (t !== item) return; // (somebody else's: whoever offered it lays it down)
        st.owner = 'down'; const n = nose(); glove.userData = { x: n[0], y: n[1] };
        const w = nav.walk(n[0], n[1], player.z, true); if (!w.ok) glove.userData = { x: player.x, y: player.y };
        glove.position.copy(W(glove.userData.x, glove.userData.y, w.ok ? w.z : player.z)); glove.rotation.set(0, Math.PI - st.h + 0.6, 0);
        return;
      }
      const first = st.owner === 'wait' || st.owner === 'pick';
      const t = bus.take(); if (!t) return; st.mouth = t.kind || t.id;
      if (g.A && g.A.latch) g.A.latch();
      if (t !== item) return;
      st.owner = 'start'; st.ownT = 0; if (first) { st.thefts++; bow(0); say(pick(words().hey), headOf(owner), 2.2); chaseSay = 3; }
      trail.length = 0; trail.push([player.x, player.y]);
    }

    // ---- whoever it is taken from: a breath of not believing it, then after him along the way he went. At his heels they
    // slow to a grab that finds air; left behind they jog, and further still they stop with their hands on their knees
    // The second time he runs off with it the street joins in: one more after him every couple of seconds, each on the way he went, strung out
    // behind her. He stops and they come up round him, on the far side of the lens; he barks and they answer; the glove gone, they go their ways
    // It grows: every theft brings more, and so does every GROW seconds he keeps it, up to the last of WAVES (she is the first of them). MOST of them
    // are after him in earnest; the rest are the crowd turned the same way (pack)
    const WAVES = g.touch ? [1, 3, 6, 10, 14] : [1, 3, 8, 15, 30], GROW = 10; let kept = 0, herd = [], herdT = 0;
    const level = () => Math.min(WAVES.length, Math.max(1, st.thefts) + Math.floor(kept / GROW)), want = () => WAVES[level() - 1];
    const many = () => Math.min(WAVES[WAVES.length - 1], (st.owner === 'chase' || st.owner === 'start' || end ? 1 : 0) + band.length + herd.length + rowsOf.reduce((n, w) => n + w.m.filter(q => q.met).length, 0)); // (met: of them already)
    let rowsOf = []; const MOST = g.touch ? 3 : 5, EVERY = 1.4; let band = [], joinT = 0;
    // (m along his way and out to a side: at his shoulder and behind him, in at the frame's edges. Ahead of him they had their backs to the lens,
    // and he seemed to be after them)
    const AFTER = camera.aspect < 1 ? [[0.3, 0.6], [0.1, 0.62], [-1, 0.8]] : [[0.3, 1.45], [0.1, 1.5], [-0.5, 1.2], [-0.95, 1.4], [-1.6, 1.1]];
    const bodyOf = r => ((/^.*?_\d\d/.exec((r && r.character) || '') || [''])[0]);
    // (nobody after him, or round him, in a body another of them has)
    const twin = r => { const b = bodyOf(r); return !b || b === bodyOf(owner.rig) || cut && b === cut.body || band.some(q => q.body === b); };
    const wayTo = (x, y) => { const dx = x - player.x, dy = y - player.y, sn = Math.sin(st.h), cs = Math.cos(st.h); return [dx * sn + dy * cs, dx * cs - dy * sn]; }; // (how far along his way, and to his right)
    const sideOf = (o, right) => (o.side = o.side && right * o.side > -0.35 ? o.side : right >= 0 ? 1 : -1);
    // (round him where he stands: his way ahead left open, and her place at his right; each keeps the place he came to: [rad from the lens's way, m])
    const ROUND = [[-0.5, 2.2], [0.42, 2.4], [-1, 2.2], [-0.08, 3.4], [-1.5, 2.3]];
    const back0 = need => { let n = trail.length - 1, L = 0; for (; n > 0 && L < need; n--) L += Math.hypot(trail[n][0] - trail[n - 1][0], trail[n][1] - trail[n - 1][1]); return trail[Math.max(0, n)]; };
    // (each does a thing of their own round him: goes down with a hand out, takes his picture, cheers, tells the next one, waves)
    const DOES = ['down', 'Photo', 'reach', 'down', 'reach'];
    function act(b) {
      const r = rigOf(b.p); if (!r || !files.f.clips || !files.m.clips) return; b.sex = sexOf(r.character); b.rig = b.rig || (() => rigOf(b.p));
      const d = DOES[b.n % DOES.length]; if (d === 'down') { wear(b, b.there < 0.3 + b.n * 0.25 + IN ? 'CrouchIn' : 'CrouchPet'); return; } if (d === 'reach') { b.lean = 1; grasp(b, 0.55 + 0.3 * Math.sin(st.t * 2 + b.n)); return; } wear(b, d);
    }
    function idleOf(b) { b.there = 0; b.lean = 0; if (b.clip) wear(b, null); }
    const newReg = () => ({ goal: { x: 0, y: 0, face: null, pace: 1 }, there: false, push: true }); let joinReg = newReg();
    const rigOf = p => g.rigOf(g.crowd.P.indexOf(p));
    function join(p, reg) {
      reg.goal.x = p.x; reg.goal.y = p.y; reg.goal.face = null; let n = 0; while (band.some(b => b.n === n)) n++;
      band.push({ p, reg, off: 0, n, body: bodyOf(rigOf(p)) }); st.joined = (st.joined || 0) + 1; say(pick(words().join), () => [p.rx ?? p.x, p.ry ?? p.y, player.z + 1.9], 1.8);
    }
    // (a hand put out for him; w: how far)
    function grasp(q, w) { const r = q.p ? rigOf(q.p) : null; if (q.held && q.held !== r) { q.held.hold = null; q.held.holdW = 1; q.held = null; } if (!r) return; if (w <= 0.02) { if (q.held) { r.hold = null; r.holdW = 1; q.held = null; } return; } q.held = r; r.hold = (q.at3 = q.at3 || new THREE.Vector3()).copy(W(player.x, player.y, player.z + 0.35)); r.holdW = w; }
    // Now and then somebody ahead sees him coming, steps into his way, goes down with a hand out, and he slips by; then they are after him as well
    let cut = null, cutT = 1;
    function cutOff(dt, on) {
      if (!cut) {
        if (!on || want() < 2 || many() >= ROW.from || st.v < 2.5 || (cutT -= dt) > 0) return;
        const C = g.crowd, reg = newReg(), p = C.enlist(q => { const w = wayTo(q.x, q.y); if (w[0] < 8 || w[0] > 16 || Math.abs(w[1]) > w[0] * 0.25 || Math.abs(q.z - player.z) > 0.5) return false; const r = g.rigOf(C.P.indexOf(q)); return !!r && !twin(r); }, player.x, player.y, player.z, 0, reg, true);
        cutT = p ? 2 : 0.3; if (!p) return;
        const r = rigOf(p); cut = { p, reg, t: 0, ph: 'to', body: bodyOf(r), sex: sexOf(r.character), rig: () => rigOf(p) }; reg.goal.x = p.x; reg.goal.y = p.y; st.cuts = (st.cuts || 0) + 1;
      }
      const c = cut, p = c.p, G = c.reg.goal, w = wayTo(p.x, p.y); c.t += dt;
      if (p.state !== 'reg') { cut = null; return; }
      if (c.ph === 'to') { // (to a stride beside his line, facing him)
        const s = sideOf(c, w[1]), k = (w[1] - s * 0.3); G.x = p.x - Math.cos(st.h) * k; G.y = p.y + Math.sin(st.h) * k; G.pace = 2.2; G.face = Math.atan2(player.x - p.x, player.y - p.y);
        if (w[0] < 9.5 || c.t > 3) { c.ph = 'down'; c.t = 0; }
      } else { G.x = p.x; G.y = p.y; G.face = Math.atan2(player.x - p.x, player.y - p.y); }
      if (c.ph === 'down') { if (files.f.clips && files.m.clips) wear(c, 'CrouchIn'); grasp(c, clamp((4 - Math.hypot(w[0], w[1])) / 2, 0, 1)); if (w[0] < -0.8 || c.t > 2.6 || !on) { c.ph = 'up'; c.t = 0; } }
      else if (c.ph === 'up') { grasp(c, 0); wear(c, null); if (c.t > 0.35) { cut = null; cutT = 1.6; if (on && band.length < MOST && Math.hypot(w[0], w[1]) < 9) join(p, c.reg); else { G.face = null; g.crowd.resume(p); } } }
    }
    function pack(dt, on) {
      if (on && !end && !wedge && herd.length > WAVES[WAVES.length - 1] - 1 - MOST) { let b = -1, bd = -2; herd.forEach((h, i) => { const a = wayTo(h.p.x, h.p.y)[0]; if (a < bd) { bd = a; b = i; } }); if (b >= 0) { const h = herd.splice(b, 1)[0]; h.reg.goal.face = null; g.crowd.resume(h.p); } }
      const need = on || end ? Math.max(0, want() - 1 - MOST) : 0;
      if (herd.length < need - (many() >= ROW.from ? 6 : 0) && (herdT -= dt) < 0) { // (from ROW.from on they are the rows he has met, and these only what is far short)
        const reg = newReg(), p = g.crowd.enlist(q => { const d = Math.hypot(q.x - player.x, q.y - player.y); return d > 1 && d < 18 && Math.abs(q.z - player.z) < 0.5 && wayTo(q.x, q.y)[0] < 5; }, player.x, player.y, player.z, 0, reg, true);
        herdT = p ? 0.16 : 0.4; if (p) { reg.goal.x = p.x; reg.goal.y = p.y; herd.push({ p, reg, off: 0 }); }
      }
      herd = herd.filter((h, k) => {
        const p = h.p, G = h.reg.goal, d = Math.hypot(p.x - player.x, p.y - player.y); if (p.state !== 'reg') return false; if (end || wedged(h)) return true;
        if (!(on || end) || d > 40) { h.off += dt; G.x = p.x; G.y = p.y; if (h.off > 0.4 + (k % 9) * 0.5 || d > 40) { G.face = null; g.crowd.resume(p); return false; } return true; }
        if (st.v > 0.8 && !end) { const q = back0(1.8 + k * 0.3), side = ((k * 2) % 5 - 2) * 0.66, sn = Math.sin(st.h), cs = Math.cos(st.h); G.x = q[0] + cs * side + sn * 0.7; G.y = q[1] - sn * side + cs * 0.7; G.face = null; }
        else { const a = view() + ((k * 0.618) % 1 - 0.5) * 2.7, r = 3 + (k % 4) * 0.6; G.x = player.x + Math.sin(a) * r; G.y = player.y + Math.cos(a) * r; G.face = Math.atan2(player.x - p.x, player.y - p.y); }
        const e = Math.hypot(G.x - p.x, G.y - p.y); G.pace = clamp(e * 1.6, 0.8, 6) / Math.max(0.6, p.speed); return true;
      });
    }
    // ---- they come at him: some of those across the crossing see him, turn and run towards him in a row, with a way left open in it, to one side of
    // where he is going. They put themselves down and reach for him as he goes by, turn round, and are of those after him: so the number is of people he
    // has met. A row goes by its own middle, which makes for him till it is LOCK metres off; past that it is for him to find the way through
    const ROW = { from: g.touch ? 6 : 8, gap: g.touch ? 1.5 : 1.7, step: g.touch ? 0.5 : 0.85, pace: 3.4, lock: 4.5, ahead: g.touch ? 19 : 16 }, SIZE = 6, PAUSE = g.touch ? 0.8 : 1.1; let rowT = 0, side0 = 1, wide = false; // (wide: nobody was free where a phone looks, so from beside it)
    function meet(dt, on) {
      if (!on || end || bigK > 0.02 || wedge) { for (const w of rowsOf) for (const m of w.m) { m.lunge = 0; if (m.met && on) { herd.push(m); continue; } m.reg.goal.face = null; g.crowd.resume(m.p); } rowsOf = []; rowT = Math.max(rowT, 0.6); return; }
      if ((rowT -= dt) < 0 && many() >= ROW.from && st.v > 3 && rowsOf.length < (g.touch ? 5 : 4)) {
        const sn = Math.sin(st.h), cs = Math.cos(st.h), m = [], fx = player.x + sn * ROW.ahead, fy = player.y + cs * ROW.ahead;
        for (let i = 0; i < SIZE; i++) { const reg = newReg(), p = g.crowd.enlist(q => { const w = wayTo(q.x, q.y); const D = Math.hypot(w[0], w[1]); return w[0] > 5 && D > 10 && D < 32 && Math.abs(w[1]) < w[0] * (wide ? 2.2 : g.touch ? 0.36 : m.length ? 2.2 : 1.1) && (!m.length || Math.hypot(q.x - m[0].p.x, q.y - m[0].p.y) < 9) && Math.abs(q.z - player.z) < 0.5; }, m.length ? m[0].p.x : fx, m.length ? m[0].p.y : fy, player.z, 0, reg, true); if (!p) break; reg.goal.x = p.x; reg.goal.y = p.y; m.push({ p, reg, off: 0 }); }
        // (a phone's street has too few to spare, and its picture is narrow: some of those behind the lens have cut the corner, and come in from beside it)
        if (g.touch && m.length < SIZE) { const s = m.length ? Math.sign(wayTo(m[0].p.x, m[0].p.y)[1]) || side0 : -side0, back = herd.filter(h => wayTo(h.p.x, h.p.y)[0] < -2);
          for (const h of back) { if (m.length >= SIZE || herd.length < 4) break; const k = m.length, a = 7.5 + (k % 3) * 1.1, r = s * (spread() * (a + 1.2) * 1.15 + 0.8 + (k % 2) * 0.8), x = player.x + sn * a + cs * r, y = player.y + cs * a - sn * r; inV.copy(W(x, y, player.z + 1)).project(camera);
            if (Math.abs(inV.x) < 1.12 && inV.z < 1 || !nav.walk(x, y, player.z, true).ok || posts.pushOut(x, y, 0.3, player.z).hit) continue; herd.splice(herd.indexOf(h), 1); h.p.x = x; h.p.y = y; h.p.rx = null; h.p.h = Math.atan2(player.x - x, player.y - y); h.lunge = 0; h.met = true; m.push(h); } }
        rowT = m.length > 1 ? PAUSE : 0.15; wide = m.length < 2 && !wide;
        if (m.length < 2) for (const q of m) g.crowd.resume(q.p);
        else {
          // (the places: in steps out from the way through, whose middle is off to one side, the next time to the other)
          side0 = -side0; const c = side0 * 0.75, L = []; for (let i = 0; L.length < m.length; i++) for (const e of [side0 > 0 ? -1 : 1, side0 > 0 ? 1 : -1]) if (L.length < m.length) L.push(c + e * (ROW.gap / 2 + i * ROW.step));
          const X = m.reduce((a, q) => a + q.p.x, 0) / m.length, Y = m.reduce((a, q) => a + q.p.y, 0) / m.length, a = Math.atan2(player.x - X, player.y - Y);
          const across = q => (q.p.x - X) * Math.cos(a) - (q.p.y - Y) * Math.sin(a); m.sort((q, k) => across(q) - across(k)); L.sort((q, k) => q - k); m.forEach((q, i) => { q.r = L[i]; q.k = i; q.z = g.touch ? -1.3 * (i % 2) : 0; }); // (two deep on a phone: its picture is a pace and a half wide where they pass) // (each to the place on their own side: nobody crosses)
          rowsOf.push({ m, x: X, y: Y, a, t: 0, c, locked: false }); st.rows = (st.rows || 0) + 1; say(pick(words().join), () => [m[0].p.rx ?? m[0].p.x, m[0].p.ry ?? m[0].p.y, player.z + 1.9], 1.6);
        }
      }
      rowsOf = rowsOf.filter(w => {
        w.t += dt; const d = Math.hypot(player.x - w.x, player.y - w.y); if (!w.locked && (d < ROW.lock || w.t > 7)) w.locked = true;
        if (!w.locked) w.a = ang(w.a + clamp(ang(Math.atan2(player.x - w.x, player.y - w.y) - w.a), -1.6 * dt, 1.6 * dt));
        const sn = Math.sin(w.a), cs = Math.cos(w.a), v = w.locked ? 1.2 : ROW.pace; w.x += sn * v * dt; w.y += cs * v * dt; w.m = w.m.filter(q => q.p.state === 'reg');
        for (const q of w.m) {
          const p = q.p, G = q.reg.goal, x = w.x + cs * q.r + sn * q.z, y = w.y - sn * q.r + cs * q.z, e = Math.hypot(x - p.x, y - p.y), near = Math.hypot(player.x - p.x, player.y - p.y);
          if (w.locked && near < 3.2 && !q.lunge) q.lunge = 1e-3;
          if (q.lunge) { q.lunge += dt; G.x = p.x; G.y = p.y; G.face = Math.atan2(player.x - p.x, player.y - p.y); p.h += ang(G.face - p.h) * ease(8, dt); }
          else { G.x = x + sn * 0.9; G.y = y + cs * 0.9; G.face = null; const along = (x - p.x) * sn + (y - p.y) * cs; G.pace = clamp(v + along * 1.5 + Math.max(0, e - 1) * 0.6, 0.8, 4.6) / Math.max(0.6, p.speed); }
          look(p, 1);
        }
        const by = wayTo(w.x, w.y)[0]; if (w.m.length && !(w.locked && (by < -0.5 || w.t > 11)) && d < 40) return true;
        if (w.locked && d < 8) { st.met = (st.met || 0) + 1; for (const q of w.m) { q.lunge = 0; herd.push(q); if (!q.met) st.joined = (st.joined || 0) + 1; q.met = false; } while (herd.length > Math.max(1, want() - 1 - MOST)) { let b = -1, bd = 0; herd.forEach((h, i) => { const a = wayTo(h.p.x, h.p.y)[0]; if (a < bd) { bd = a; b = i; } }); if (b < 0) break; const h = herd.splice(b, 1)[0]; h.reg.goal.face = null; g.crowd.resume(h.p); } } // (as many as there are to be: the last behind him give up)
        else for (const q of w.m) { q.lunge = 0; if (q.met) { herd.push(q); continue; } q.reg.goal.face = null; g.crowd.resume(q.p); }
        return false;
      });
    }
    // (nobody of them in anybody: two nearer than a body's width are put apart, a little each frame; the crowd's own keeping apart leaves whoever is lent alone)
    const crew = []; function apart(dt) {
      crew.length = 0; for (const b of band) crew.push(b.p); for (const h of herd) crew.push(h.p); for (const w of rowsOf) for (const m of w.m) crew.push(m.p); if (cut) crew.push(cut.p);
      const R = 0.7, k = Math.min(1, dt * 14), n = crew.length; for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) { const a = crew[i], b = j < n ? crew[j] : owner; if (!b) continue; let dx = b.x - a.x, dy = b.y - a.y; const d2 = dx * dx + dy * dy; if (d2 >= R * R) continue; let d = Math.sqrt(d2); if (d < 1e-3) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } const f = (R - Math.min(d, R)) * 0.5 * k / d; a.x -= dx * f; a.y -= dy * f; if (j < n) { b.x += dx * f; b.y += dy * f; } }
    }
    // ---- the end: they have all caught him. He stands, they close round him with their hands out, she has her glove, somebody has a camera
    // up, and the picture stands on the screen with how many ran
    // Before that, twice, they are looked back at: when the last of WAVES is there, and shortly before he is caught. The lens is in front of him, low,
    // and all of them fill the width behind him: rows across the picture, each a slot [m behind him, m to his right], taken up behind the lens's back
    let wedge = null, looks = 0;
    const spread = () => Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    function rows(n, back, half, gap, z0, dz) { // n places in rows across a lens `back` before him, half: its half width a metre
      const S = []; for (let r = 0; S.length < n; r++) { const z = z0 + r * dz, w = half * (back + z) * 0.9, c = Math.max(2, Math.floor(2 * w / gap)); for (let i = 0; i < c && S.length < n; i++) S.push([z + (i % 2) * dz * 0.3, (c > 1 ? (i + (r % 2 ? 0.5 : 0.1)) / (c - 0.4) * 2 - 1 : 0) * w]); } return S;
    }
    function muster() {
      const all = [...band, ...herd], S = rows(all.length, LOOK.back, Math.tan((camera.aspect < 1 ? LOOK.tall : LOOK.fov) * Math.PI / 360) * camera.aspect, 0.66, 1.35, 0.95), at = new Map(), sn = Math.sin(st.h), cs = Math.cos(st.h);
      const left = all.map(q => ({ q, w: wayTo(q.p.x, q.p.y) }));
      for (const s of S) { let b = -1, bd = 1e9; left.forEach((o, i) => { const d = Math.hypot(o.w[0] + s[0], o.w[1] - s[1]); if (d < bd) { bd = d; b = i; } }); const o = left.splice(b, 1)[0]; at.set(o.q, s);
        const p = o.q.p, x = player.x - sn * s[0] + cs * s[1], y = player.y - cs * s[0] - sn * s[1], hid = (X, Y) => { inV.copy(W(X, Y, player.z + 1)).applyMatrix4(camera.matrixWorldInverse); return inV.z > 0.4; };
        if (hid(p.x, p.y) && hid(x, y) && nav.walk(x, y, player.z, true).ok) { p.x = x; p.y = y; p.rx = null; p.h = st.h; } } // (nobody sees behind the lens: whoever is there is put in his place)
      wedge = { at, t: 0, h: camYaw };
    }
    function wedged(q) {
      const s = wedge && wedge.at.get(q); if (!s) return false; const p = q.p, G = q.reg.goal, sn = Math.sin(wedge.h), cs = Math.cos(wedge.h);
      if (q.clip) idleOf(q); if (q.held) grasp(q, 0);
      const x = player.x - sn * s[0] + cs * s[1], y = player.y - cs * s[0] - sn * s[1], along = (x - p.x) * sn + (y - p.y) * cs;
      G.x = x + sn * 1.2; G.y = y + cs * 1.2; G.face = null; G.pace = clamp(st.v + along * 1.8, 0.8, 6.8) / Math.max(0.6, p.speed); return true;
    }
    // The picture is staged: from the moment he is caught each of them runs to a place in it and strikes a pose there; it is taken when they stand
    // and the last one is still on the way. A pose: [the back bent to him, the arms up from hanging, the forearms bent, the head up] (rad; a bone of the back takes a third)
    const POSES = { knees: [1.45, 1.45, 0.1, 0.95], reach: [0.85, 1.75, 0.1, 0.55], laugh: [0.6, 0.95, 1.5, -0.1], wow: [-0.05, 2.25, 1.7, 0], up: [-0.08, 2.75, 0.15, 0.1] };
    const CASTING = [['down'], ['down', 'knees', 'reach', 'down', 'laugh', 'knees'], ['wow', 'Photo', 'laugh', 'wow', 'up', 'laugh'], ['up', 'wow', 'up', 'Photo']];
    const posed = [], unseen = [];
    // (whoever has no place in it and strays before the lens is not drawn: it does not fade there, or those posing would too)
    function clearFront() {
      const mine = new Set([...end.at.keys()].map(q => q.p)), sx = Math.sin(end.yaw), sy = Math.cos(end.yaw);
      around(4, (x, y, p, i) => { if (i < 0 || mine.has(p)) return; const z = (x - player.x) * sx + (y - player.y) * sy, u = rigOf(p); if (z < 0.75 && u && u.root.visible) { u.root.visible = false; unseen.push(u); } });
    }
    function stage() {
      const slim = camera.aspect < 1, half = Math.tan((slim ? SHOT.tall : SHOT.fov) * Math.PI / 360) * camera.aspect, sx = Math.sin(end.yaw), sy = Math.cos(end.yaw), S = [];
      // (and whoever was standing about there is in it as well, though not of those who ran: left out they stood in it with their arms hanging)
      end.more = []; for (let i = 0; i < (slim ? 4 : 10); i++) { const reg = newReg(), p = g.crowd.enlist(q => Math.hypot(q.x - player.x, q.y - player.y) < 6 && Math.abs(q.z - player.z) < 0.5, player.x, player.y, player.z, 0, reg, true); if (!p) break; reg.goal.x = p.x; reg.goal.y = p.y; end.more.push({ p, reg, off: 0 }); }
      const all = [...band, ...herd, ...end.more];
      const her = [slim ? 0.56 : 0.86, 1.5]; end.her = [player.x + sy * her[0] + sx * her[1], player.y - sx * her[0] + sy * her[1]];
      // (outrun, she is still down the street, and there is no picture without her: unseen, she comes in from beside it)
      if (Math.hypot(owner.x - end.her[0], owner.y - end.her[1]) > 6) { inV.copy(W(owner.x, owner.y, owner.z + 1)).project(camera); const out = Math.abs(inV.x) > 1.1 || inV.z > 1 || Math.hypot(owner.x - player.x, owner.y - player.y) > 25;
        if (out) for (const [a, b] of [[4.5, 1.2], [-4.5, 1.2], [3.2, 0.4], [-3.2, 0.4]]) { const x = player.x + sy * a + sx * b, y = player.y - sx * a + sy * b, w = nav.walk(x, y, player.z, true); if (w.ok) { owner.x = x; owner.y = y; owner.z = w.z; owner.to = null; break; } } }
      // (places by where a head comes in the picture, x a metre from the lens: the first two rows low, the rest on their feet and each row in the gaps
      // of the one before it, so that what is hidden of them is their coats)
      const HX = her[0] / (SHOT.back + her[1]);
      for (let r = 0; S.length < all.length && r < 8; r++) { const z = [0.5, 1.15, 1.9][r] ?? 1.9 + (r - 2) * 0.75, D = SHOT.back + z, first = r === 0 ? (slim ? 0.28 : 0.36) : r === 1 ? (slim ? 0.1 : 0.17) : (r % 2 ? 0 : 0.115) + (r > 3 ? 0.06 : 0), step = r === 0 ? 0.38 : r === 1 ? (slim ? 1 : 0.35) : 0.23;
        for (let i = 0; first + i * step < half * 0.95; i++) for (const s of first + i * step ? [-1, 1] : [1]) { const u = s * (first + i * step); if (r > (slim ? 1 : 0) && Math.abs(u - HX) < 0.1) continue; if (S.length < all.length) S.push([u * D, z, r]); } }
      end.at = new Map(); const left = all.slice(), worn = new Map(), faceOf = q => { const u = rigOf(q.p); return u ? u.character : ''; }; // (nobody twice at the front)
      S.forEach(([x, z, r], k) => { const X = player.x + sy * x + sx * z, Y = player.y - sx * x + sy * z; let b = 0, bd = 1e9; left.forEach((q, i) => { const d = Math.hypot(q.p.x - X, q.p.y - Y) + (r > 2 ? 0 : (faceOf(q) ? 0 : 6) + (worn.get(faceOf(q)) || 0) * 5); if (d < bd) { bd = d; b = i; } }); const q = left.splice(b, 1)[0], C = CASTING[slim && r === 1 ? 0 : Math.min(r, 3)]; if (q) worn.set(faceOf(q), (worn.get(faceOf(q)) || 0) + 1); if (q) end.at.set(q, { x: X, y: Y, r, does: C[k % C.length], k, there: 0 }); });
      const last = [...end.at.values()].filter(s => s.r === 1).pop(); if (last && !slim) { last.late = true; const o = Math.sign((last.x - player.x) * sy - (last.y - player.y) * sx) || 1; last.from = [last.x + sy * o * 2.4, last.y - sx * o * 2.4]; }
      g.whole(Math.min(all.length + 4, g.touch ? 20 : 27)); // (the rows behind these are heads and hands between them)
    }
    function gather(dt) {
      let n = 0, there = 0; for (const [q, s] of end.at) {
        const p = q.p, G = q.reg.goal, to = s.late && !end.go ? s.from : [s.x, s.y], e = Math.hypot(to[0] - p.x, to[1] - p.y); if (p.state !== 'reg') continue;
        // (round him, not over him)
        const w = Math.hypot(p.x - player.x, p.y - player.y), dx = to[0] - p.x, dy = to[1] - p.y, u = clamp(((player.x - p.x) * dx + (player.y - p.y) * dy) / (e * e || 1), 0, 1), nx = p.x + dx * u - player.x, ny = p.y + dy * u - player.y, m = Math.hypot(nx, ny);
        if (e > 0.6 && m < 0.6 && w > 0.2) { const k = m > 0.05 ? 0.9 / m : 0; G.x = player.x + (k ? nx * k : dy / e * 0.9); G.y = player.y + (k ? ny * k : -dx / e * 0.9); } else { G.x = to[0]; G.y = to[1]; }
        G.face = Math.atan2(player.x - p.x, player.y - p.y); G.pace = clamp(e * 2.2, 0.7, 4.8) / Math.max(0.6, p.speed); look(p, 1);
        if (q.held) grasp(q, 0); s.there = e < 0.35 ? s.there + dt : 0; if (!s.late) { n++; if (s.there > 0.35) there++; }
        const r = rigOf(p); if (s.there && r && files && files.f.clips && files.m.clips && (s.does === 'down' || s.does === 'Photo')) { q.sex = sexOf(r.character); q.rig = q.rig || (() => rigOf(p)); wear(q, s.does === 'Photo' ? 'Photo' : s.there < 0.7 ? 'CrouchIn' : 'CrouchPet'); } else if (q.clip) wear(q, null);
      }
      end.share = n ? there / n : 1;
    }
    function strike() {
      const S = end && end.at ? [...end.at] : []; for (const w of rowsOf) for (const q of w.m) if (q.lunge) S.push([q, { does: q.k % 2 ? 'reach' : 'knees', there: q.lunge, k: q.k }]);
      for (const [q, s] of S) { const P = POSES[s.does], r = s.there && P && rigOf(q.p); if (!r) continue; const p = q.p, B = bonesOf(r), e0 = clamp(s.there / 0.35, 0, 1), e = e0 * e0 * (3 - 2 * e0), h = p.h || 0, w = Math.sin(st.t * (s.does === 'laugh' ? 15 : 4 + s.k % 3) + s.k * 2) * (s.does === 'laugh' ? 0.05 : 0.08);
        fx.set(-Math.cos(h), 0, -Math.sin(h)); ax.set(Math.cos(h), 0, Math.sin(h)); r.root.updateMatrixWorld(true); posed.push(r);
        for (const b of B.back) { turnBone(b, fx, (P[0] + w * 0.5) / Math.max(1, B.back.length) * e); b.updateMatrixWorld(true); }
        for (const b of B.arm) { turnBone(b, ax, (P[1] + w) * e); b.updateMatrixWorld(true); } for (const b of B.fore) turnBone(b, ax, P[2] * e); for (const b of B.head) turnBone(b, fx, -P[3] * e); }
    }
    const LOOK = { back: 1.05, up: 0.4, eye: 0.5, fov: 62, tall: 80, secs: 2.7 }, SHOT = { back: 0.9, up: 1, eye: 0.76, fov: 75, tall: 80, tallUp: 1.12, tallEye: 0.84 };
    let end = null, stood = 0; const FLASH = 10; // (cd; its light falls off as 1/m here)
    function caught(dt) {
      if (!end) {
        stood = st.owner === 'chase' && st.mouth && st.v < 0.3 ? stood + dt : 0;
        if (stood > 2 && want() >= WAVES[2] && many() >= WAVES[2] * 0.6 || kept > GROW * WAVES.length + 12) { g.stage.classList.add('dog-end'); wedge = null; end = { t: 0, n: st.most, yaw: facing ? facing.yaw : ang(st.h + TURNED) }; st.ended = (st.ended || 0) + 1; }
        return;
      }
      end.t += dt; end.n = Math.max(end.n, many());
      const byHer = end.her ? Math.hypot(end.her[0] - owner.x, end.her[1] - owner.y) : 9;
      if (end.her && st.mouth && (end.t > 1.3 && byHer < 0.5 || end.t > 5)) { end.has = end.t; bus.drop(); st.mouth = ''; st.owner = 'wait'; reach = 0; puffT = 0; say(pick(words().got), headOf(owner), 2); nag = 99; petCool = 99; }
      if (!end.at) { if (!(st.v > 0.02) || end.t > 2.5) { stage(); end.t = 0; } return; } // (where he has come to a stand)
      gather(dt); if (st.owner === 'wait') { hot = 9; const s = Math.sin(owner.yaw || 0), c = Math.cos(owner.yaw || 0), z = clamp((end.t - end.has - 0.2) / 0.5, 0, 1); owner.rig.hold = (end.up = end.up || new THREE.Vector3()).copy(W(owner.x + c * 0.34 + s * 0.12, owner.y - s * 0.34 + c * 0.12, owner.z + 1.95)); owner.rig.holdW = z * z * (3 - 2 * z); } // (she has it, and holds it up)
      st.h = ang(st.h + ang(end.yaw + Math.PI - 0.4 - st.h) * ease(3, dt));
      if (!end.go && end.t > 2.4 && (end.share > 0.85 || end.t > 5) && end.has && end.t > end.has + 0.6) end.go = end.t; // (the last one sets off for it, and is in it half way there)
      if (end.go && end.t > end.go + 0.55 && !end.shot) { end.shot = true; end.take = true; st.group = { n: end.n, share: end.share, t: +end.t.toFixed(1), her: +byHer.toFixed(2), who: [...end.at].map(([q, s]) => { const u = rigOf(q.p), v = W(q.p.x, q.p.y, q.p.z + 1.4).project(camera); return [s.r, s.does, +s.there.toFixed(1), u ? u.character : '-', u ? u.headOf : '-', +v.x.toFixed(2), +v.y.toFixed(2)].join(' '); }) }; }
    }
    function card(canvas) {
      const c = document.createElement('div'), n = end.n; c.className = 'shot';
      const sheet = document.createElement('canvas'), w = sheet.width = canvas.width, m = Math.round(w * 0.045), f = Math.round(w * (camera.aspect < 1 ? 0.062 : 0.036)); sheet.height = canvas.height + m * 2 + Math.round(f * 3.4); const x = sheet.getContext('2d');
      x.fillStyle = '#f4efe6'; x.fillRect(0, 0, w, sheet.height); x.drawImage(canvas, m, m, w - m * 2, Math.round((w - m * 2) * canvas.height / w)); const y = m + Math.round((w - m * 2) * canvas.height / w);
      x.fillStyle = '#1a1c22'; x.textBaseline = 'top'; const face = getComputedStyle(ui).fontFamily || 'sans-serif'; x.font = `500 ${f}px ${face}`; x.fillText(OEI18n.t('dog.ran', { n }), m, y + f * 0.7, w - m * 2); x.fillStyle = '#6b6a66'; x.font = `400 ${Math.round(f * 0.6)}px ${face}`; x.fillText(OEI18n.t('dog.where'), m, y + f * 2.1, w - m * 2);
      c.innerHTML = '<i></i><div class="pic"></div><div class="go"><button data-k="save"></button><button data-k="again"></button></div>'; c.querySelector('.pic').appendChild(sheet);
      c.querySelector('[data-k=save]').textContent = OEI18n.t('dog.save'); c.querySelector('[data-k=again]').textContent = OEI18n.t('dog.again');
      c.querySelector('[data-k=save]').onclick = () => { try { const a = document.createElement('a'); a.href = sheet.toDataURL('image/png'); a.download = `hachi-${n}.png`; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { console.warn('the picture was not saved', e); } };
      c.querySelector('[data-k=again]').onclick = again; c.addEventListener('pointerdown', e => e.stopPropagation()); ui.appendChild(c); end.card = c; g.whole(0); /* (what goes on behind the photograph is as it ever is) */ requestAnimationFrame(() => c.classList.add('on'));
    }
    function again() {
      if (!end) return; g.stage.classList.remove('dog-end'); if (end.card) end.card.remove(); for (const h of end.more || []) { if (h.clip) wear(h, null); h.reg.goal.face = null; g.crowd.resume(h.p); } end = null; stood = 0; kept = 0; looks = 0; wedge = null; glance = null; seenN = 0; owner.rig.hold = null; owner.rig.holdW = 1; g.whole(0); hot = 0; for (const h of herd) if (h.clip) wear(h, null); for (const b of band) { grasp(b, 0); idleOf(b); g.crowd.resume(b.p); } for (const h of herd) g.crowd.resume(h.p); band = []; herd = []; for (const w of rowsOf) for (const m of w.m) { m.reg.goal.face = null; g.crowd.resume(m.p); } rowsOf = []; rowT = 0;
      if (cut) { grasp(cut, 0); wear(cut, null); cut.reg.goal.face = null; g.crowd.resume(cut.p); cut = null; } for (const c of shots) { wear(c, null); c.reg.goal.face = null; g.crowd.resume(c.p); } shots.length = 0;
      Object.assign(player, first.me); Object.assign(st, { thefts: 0, many: 0, most: 0, owner: 'wait', ownT: 0, mouth: '', v: 0, vx: 0, vy: 0, h: first.me.h, sit: false }); trail.length = 0; owner.x = first.her[0]; owner.y = first.her[1]; owner.has = false; dare = null; nag = 99; petCool = 6; dareT = 0; tired = 0; reach = 0; let0 = false; heldT = 0; facing = null; frontK = 0; intro = 1.9; camAt = null; st.h0 = null;
      const j = g.scramble(); if (j) { g.walkIn(j, 4); g.clearBox(j); g.muster(); } g.clearRound(player.x, player.y, 4);
    }
    function follow(dt) {
      if (wedge) { wedge.t += dt; wedge.h = camYaw; /* (across the picture, not across his way: he turned, and they were all to one side of it) */ if (st.owner !== 'chase' || st.v < 1 || wedge.t > LOOK.secs + 0.5) wedge = null; }
      const on = !!end || st.owner === 'chase' && !!st.mouth, at = p => [p.rx ?? p.x, p.ry ?? p.y];
      if (on) kept += dt; meet(dt, on); pack(dt, on); if (on && !end) apart(dt); st.many = many(); st.most = Math.max(st.most || 0, st.many);
      if (on && st.v > 2.5 && band.length < Math.min(MOST, want() - 1) && (joinT -= dt) < 0) {
        // (one he has just gone by)
        const C = g.crowd, p = C.enlist(q => { const d = Math.hypot(q.x - player.x, q.y - player.y), r = d < 7 && g.rigOf(C.P.indexOf(q)); return d > 0.8 && !!r && Math.abs(q.z - player.z) < 0.5 && wayTo(q.x, q.y)[0] < 0.2 && !twin(r); }, player.x, player.y, player.z, 0, joinReg, true);
        joinT = p ? (want() > 6 ? 0.5 : EVERY) : 0.3; if (p) { join(p, joinReg); joinReg = newReg(); }
      }
      cutOff(dt, on);
      if (on && !end && st.v > 2) { // (how the chase reads, for the check: of those after him how many are further along his way, their backs to him)
        const say1 = (x, y, h) => { const [a, r] = wayTo(x, y), f = Math.atan2(player.x - x, player.y - y); if (Math.hypot(a, r) > 9) return; st.after = (st.after || 0) + 1; if (a > 0.35 && Math.abs(ang(h - f)) > 1.3) st.ahead = (st.ahead || 0) + 1; };
        say1(owner.x, owner.y, owner.yaw || 0); for (const b of band) say1(...at(b.p), b.p.h); if (cut) say1(...at(cut.p), cut.p.h);
      }
      band = band.filter((b, k) => {
        const p = b.p, G = b.reg.goal, d = Math.hypot(p.x - player.x, p.y - player.y); if (p.state !== 'reg') return false; if (end || wedged(b)) return true;
        if (!on || d > 26) { grasp(b, 0); idleOf(b); b.off += dt; G.x = p.x; G.y = p.y; G.face = Math.atan2(player.x - p.x, player.y - p.y); if (b.off > 1.4 + k * 0.6 || d > 26) { G.face = null; g.crowd.resume(p); return false; } return true; }
        if (st.v > 0.8 && trail.length > 1) { b.at = null; idleOf(b); 
const [a, out] = AFTER[b.n % AFTER.length], w = wayTo(p.x, p.y), sd = sideOf(b, w[1]), r = sd * (out + 0.75 * ((own.side === sd ? 1 : 0) + band.filter(q => q !== b && q.side === sd && q.n < b.n).length)), // (each a body's width outside the last on that side)
            sn = Math.sin(st.h), cs = Math.cos(st.h), x = player.x + sn * a + cs * r, y = player.y + cs * a - sn * r;
          if ((b.ck = (b.ck || 0) - dt) < 0) { b.ck = 0.3; b.clear = clearWay(player.x, player.y, x, y, player.z); }
          const q = b.clear ? [x, y] : back0(1.2 + k * 0.9), along = (q[0] - p.x) * sn + (q[1] - p.y) * cs;
          if (along < -0.4) { G.x = p.x + sn * 0.5 + cs * 0.3 * b.side; G.y = p.y + cs * 0.5 - sn * 0.3 * b.side; G.face = Math.atan2(player.x - p.x, player.y - p.y); G.pace = 0.5; p.h += ang(G.face - p.h) * ease(9, dt); grasp(b, 0.8); return true; } // (he has turned, and they are before him: they check, and let him by)
          G.x = q[0] + sn * 0.8; G.y = q[1] + cs * 0.8; G.face = null; G.pace = clamp(st.v + along * 1.8, 0.8, 6.2) / Math.max(0.6, p.speed);
          grasp(b, d < 2.2 ? Math.max(0, Math.sin(st.t * 2.3 + b.n * 2.1)) : 0); return true;
        }
        else { if (!b.lean) grasp(b, 0); const [o, r0] = ROUND[b.n % ROUND.length], r = end ? Math.min(1.25, r0 * 0.5) : r0; if (b.at == null || facing && b.at !== facing.yaw) b.at = facing ? facing.yaw : camYaw; const a = b.at + o; G.x = player.x + Math.sin(a) * r; G.y = player.y + Math.cos(a) * r; G.face = Math.atan2(player.x - p.x, player.y - p.y); }
        const e = Math.hypot(G.x - p.x, G.y - p.y); G.pace = clamp(e * 1.7, 0.7, 4.6) / Math.max(0.6, p.speed);
        if (e < 0.5 || (b.near = e < 1.6 ? (b.near || 0) + dt : 0) > 0.8) { b.there = (b.there || 0) + dt; if (e >= 0.5) { G.x = p.x; G.y = p.y; } if (b.there > 0.2 + b.n * 0.2) act(b); } return true; // (held up a stride from their place: there will do)
      });
    }
    let first = null;
    // Stood still with it he is not safe: her third reach has it. Then it is she who has something, and goes off with it a few steps, turns
    // and holds it out: the next thing to do is hers to give, and left alone she asks again (NAG seconds)
    const GRAB = 0.4 + (2 * 2 * Math.PI + Math.PI / 2) / 2.1, NAG = 7; let dare = null, nag = 0, dareT = 0; // (dareT: the lens goes with her, while she has it and only then: she runs to a place at the lens's right, and followed there it went round and round)
    function grab() {
      bus.drop(); st.mouth = ''; st.grabs = (st.grabs || 0) + 1; st.owner = 'wait'; st.ownT = 0; reach = 0; puffT = 0; tired = 0;
      dareT = 6; say(pick(words().got), headOf(owner), 1.8); nag = 1.9; petCool = 14; // (she is playing now: nobody comes to stroke him yet)
     
      const a0 = Math.atan2(owner.x - player.x, owner.y - player.y); dare = null;
      for (const L of [4.5, 3.5]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const x = owner.x + Math.sin(a0 + a) * L, y = owner.y + Math.cos(a0 + a) * L; if (!dare && clearWay(owner.x, owner.y, x, y, owner.z)) dare = [x, y]; }
    }
    const own = {}; let ownV = 0, reach = 0, puffT = 0, farT = 0, waitT = 0, tired = 0; const lane = () => (camera.aspect < 1 ? 0.8 : 1.35);
    function chase(dt) {
      const f = owner; if (!f) return;
      const d = Math.hypot(player.x - f.x, player.y - f.y); st.gap = d; st.ownT = (st.ownT || 0) + dt;
      let to = null, v = 0;
      if (st.owner === 'start') { turnTo(player.x, player.y, dt, 9); if (st.ownT > CHASE.start) st.owner = 'chase'; }
      else if (st.owner === 'chase') {
        st.chaseT += dt; st.nearest = Math.min(st.nearest, d);
        // (the furthest point of his trail with nothing solid between, so that corners are cut as a runner cuts them)
        while (trail.length > 1 && Math.hypot(trail[0][0] - f.x, trail[0][1] - f.y) < 0.9) trail.shift();
        let i = 0; for (let n = Math.min(trail.length - 1, 14); n > 0; n--) if (clearWay(f.x, f.y, trail[n][0], trail[n][1], f.z)) { i = n; break; }
        // (close behind they run to one side of him, and where he stands they come up beside him: between him and the lens they would hide him)
        const L = lane(), run = st.v > 2, s = sideOf(own, wayTo(f.x, f.y)[1]) * (camera.aspect < 1 ? 0.64 : 1.05), bx = player.x + (run ? Math.cos(st.h) * s - Math.sin(st.h) * 0.35 : Math.sin(view()) * (facing ? 1.35 : 0.6) + Math.cos(view()) * (facing ? 1.05 : L)), by = player.y + (run ? -Math.sin(st.h) * s - Math.cos(st.h) * 0.35 : Math.cos(view()) * (facing ? 1.35 : 0.6) - Math.sin(view()) * (facing ? 1.05 : L));
        to = d < 5 && clearWay(f.x, f.y, bx, by, f.z) ? [bx, by] : d < 5 && clearWay(f.x, f.y, player.x, player.y, f.z) ? [player.x, player.y] : trail[i];
        const tease = st.v < 1.5 && d < 6;
        v = d > CHASE.lost && st.v > 1 ? 0 : d > CHASE.far ? CHASE.jog : clamp(st.v + (d - 2.4) * 1.3 + (tease ? 1.6 : 0), 1.4, mix(CHASE.top, CHASE.spent, clamp((tired - 5) / 6, 0, 1)));
        // (the lens is close behind him: whoever ran at his heels ran behind it, and he fled from nobody. So at a run they are beside him, and never ahead)
        if (st.v > 2 && d < 7) v = clamp(st.v + ((bx - f.x) * Math.sin(st.h) + (by - f.y) * Math.cos(st.h)) * 1.8, 1, mix(CHASE.top, CHASE.spent, clamp((tired - 5) / 6, 0, 1)));
        if (run && d < 5 && wayTo(f.x, f.y)[0] > 0.45) { to = null; v = 0; turnTo(player.x, player.y, dt, 9); } // (he has turned towards them: they check and let him by, never back through him)
        if (d < CHASE.near) v = Math.min(v, Math.max(0, st.v - 0.3)); // (never quite: an arm's length, and he is not there)
        if (d < 1.35 && (st.v > 1 || Math.hypot(bx - f.x, by - f.y) < 0.3)) v = 0; else if (st.v < 1) { const e = Math.hypot(bx - f.x, by - f.y); v = e < 0.4 ? 0 : clamp(e * 1.8, 0.8, 3.5); }
        // (left behind: she stops, hands to her knees, gets her breath, then straightens and looks round for him; come near, and she is off again)
        // (she is no runner: after some ten seconds of it her pace goes, the gap opens, and she has to stop. Fresh, she kept up with him for good)
        tired = ownV > 3.5 ? tired + dt * (band.length > 1 ? 0.3 : 1.4) : // (by herself she tires; with half the street beside her she does not)
           Math.max(0, tired - dt * 0.7); farT = d > 11 && st.v > 1 /* (stood waiting for her, however far off, she comes) */ ? farT + dt : Math.min(0, farT + dt);
        if (!puffT && (farT > 0.8 || tired > CHASE.wind && d > 5 && farT >= 0)) { tired = 0; puffT = 1e-3; chaseSay = 5; say(pick(words().puff), headOf(f), 2.2); st.puffs = (st.puffs || 0) + 1; }
        if (puffT) { puffT += dt; if (d < 6 || puffT > 5.4) { puffT = 0; farT = -3; clip(null); } else { to = null; v = 0; clip(puffT > 2.6 ? 'LookAround' : null); } }
        // (at his side while he stands there with it: a bend and a reach for it, and up again)
        reach = d < 1.9 && st.v < 0.5 ? reach + dt : 0;
        if (reach > GRAB) grab();
        if (!puffT && st.v > 2 && d < 1.9) bow(Math.max(0, Math.sin(st.t * 2.6)) * 0.7, 0.9); // (a snatch at him, and another)
        else if (puffT) bow(puffT < 2.6 ? breath(puffT, 2.6) : 0, 0.1); else bow(reach > 0.4 ? Math.max(0.38 * clamp((reach - 0.4) * 2, 0, 1), Math.sin((reach - 0.4) * 2.1)) : 0, 0.75);
        if ((chaseSay -= dt) < 0) { chaseSay = 3.2 + Math.random() * 2.5; say(fresh(d < 2.4 ? words().tease : d > CHASE.far ? words().puff : words().chase), headOf(f)); }
      } else if (st.owner === 'down') { puffT = 0; clip(null); // to the glove where it lies
        const q = glove.userData, e = Math.hypot(q.x - f.x, q.y - f.y);
        to = clearWay(f.x, f.y, q.x, q.y, f.z) || trail.length < 2 ? [q.x, q.y] : trail[0];
        while (trail.length > 1 && Math.hypot(trail[0][0] - f.x, trail[0][1] - f.y) < 0.9) trail.shift();
        v = clamp(e * 1.6, 1.1, 4.2);
        if (e < 0.75) { // (over it, she gets her breath first: until the lens has come round and he has looked back at her, or he is off, or she has waited enough)
          v = 0; to = null; waitT += dt; bow(breath(Math.min(waitT, 1.2), 9), 0.1); turnTo(player.x, player.y, dt, 6);
          const seen = Math.abs(ang(Math.atan2(f.x - player.x, f.y - player.y) - camYaw)) < 0.45 && st.v < 0.3;
          st.seenT = seen ? (st.seenT || 0) + dt : 0;
          if (waitT > 0.7 && st.seenT > 0.5 || d > 9 || waitT > 4) { st.pickSeen = st.seenT > 0.5; st.owner = 'pick'; st.ownT = 0; }
        } else { waitT = 0; st.seenT = 0; bow(0); }
      } else if (st.owner === 'pick') {
        const t = st.ownT, q = glove.userData;
        turnTo(q.x, q.y, dt, 6); bow(t < 1.7 ? Math.max(0.62 * (1 - t / 0.5), Math.sin(Math.min(1, t / 1.7) * Math.PI)) : 0, 0.35);
        if (t > 0.85 && !f.has) { f.has = true; st.returns++; say(pick(words().back), headOf(f), 3); }
        if (t > 2) { st.owner = 'wait'; f.has = false; nag = NAG; }
      } else if (st.owner === 'wait') {
        dareT -= dt; bow(0); clip(null); const free = !petter && !dog0.sniff;
        if (dare && Math.hypot(dare[0] - f.x, dare[1] - f.y) > 0.4 && !petter) { to = dare; v = 3.4; } else dare = null;
        if (st.thefts && free && intro >= INTRO && d < 14 && (nag -= dt) < 0) { nag = NAG + Math.random() * 3; say(pick(words().dare), headOf(f), 2.4); st.dares = (st.dares || 0) + 1; }
      }
      if (end && end.her) { const e = Math.hypot(end.her[0] - f.x, end.her[1] - f.y); reach = 0; puffT = 0; bow(0); to = e > 0.12 ? end.her : null; v = to ? clamp(e * 2.2, 0.7, 4.5) : 0; }
      ownV += clamp((to ? v : 0) - ownV, -9 * dt, 7 * dt);
      if (to && ownV > 0.15) f.walkTo(to[0], to[1], ownV); else if (!(petter && petter.by === 'glove' && petter.ph === 'come')) f.to = null;
      if (petter && petter.by === 'glove') { v = 0; ownV = 0; if (petter.ph !== 'come') { f.to = null; turnTo(player.x, player.y, dt, 5); } f.keep = true; } else f.keep = false;
      if (!f.keep && st.owner === 'wait' && d < 6) turnTo(player.x, player.y, dt, 2.5);
      if (!f.to && st.owner === 'chase') turnTo(player.x, player.y, dt, 8);
      follow(dt); caught(dt); unbow(); f.animate(dt); bowNow(); carry();
    }
    function clearWay(x0, y0, x1, y1, z) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 0.5);
      for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, w = nav.walk(x, y, z, true); if (!w.ok || posts.pushOut(x, y, 0.3, w.z).hit && posts.pushOut(x, y, 0.3, w.z).hit.kind !== 'story') return false; z = w.z; }
      const s = nav.slide(x0, y0, z, x1 - x0, y1 - y0); return Math.hypot(s.x - x1, s.y - y1) < 0.3;
    }
    const turnTo = (x, y, dt, r) => { const w = Math.atan2(x - owner.x, y - owner.y), h = (owner.yaw || 0) + clamp(ang(w - (owner.yaw || 0)), -r * dt, r * dt); owner.face(owner.x + Math.sin(h), owner.y + Math.cos(h)); };
    // (a bend to the ground laid over the clip on the back's bones, and taken off before the clip is asked for the next pose)
    // her arms with it: carried round by the back they went out behind her, so they are swung forward by as much, and past it (arms: the reach, rad)
    let bend = 0, arms = 0, clipNow = null; const bow = (k, r = 0.3) => { bend = k; arms = r; }, breath = (t, end) => Math.min(1, t / 0.45, (end - t) / 0.45) * (0.62 + 0.07 * Math.sin(t * 7));
    const clip = c => { if (c !== clipNow && owner.rig.setLook) { clipNow = c; owner.rig.setLook({ clip: c }); } };
    const armsOf = () => { if (owner.armsOf !== owner.rig) { owner.armsOf = owner.rig; owner.arms = []; owner.rig.root.traverse(o => { if (o.isBone && /_UpperArm$/.test(o.name)) owner.arms.push(o); }); } return owner.arms; };
    const ax = new THREE.Vector3(), aq = new THREE.Quaternion(), pq = new THREE.Quaternion();
    const swing = () => { const y = owner.yaw || 0; ax.set(0, -1, 0).cross(hv.set(Math.sin(y), 0, -Math.cos(y))).normalize(); owner.rig.root.updateMatrixWorld(true);
      for (const b of armsOf()) { b.userData.dogRaw = (b.userData.dogRaw || new THREE.Quaternion()).copy(b.quaternion); b.parent.getWorldQuaternion(pq); aq.setFromAxisAngle(ax, bend * (1.2 + arms)); b.quaternion.premultiply(pq).premultiply(aq).premultiply(pq.invert()); b.userData.dogBent = (b.userData.dogBent || new THREE.Quaternion()).copy(b.quaternion); } };
    const spine = () => { if (owner.spineOf !== owner.rig) { owner.spineOf = owner.rig; owner.spine = []; owner.rig.root.traverse(o => { if (o.isBone && /Spine$|Spine1$|Spine2$/.test(o.name)) owner.spine.push(o); }); } return owner.spine; };
    const unbow = () => { for (const b of [...spine(), ...armsOf()]) if (b.userData.dogBent && b.quaternion.equals(b.userData.dogBent)) b.quaternion.copy(b.userData.dogRaw); };
    const bowNow = () => { if (bend > 0.001) for (const b of spine()) { b.userData.dogRaw = (b.userData.dogRaw || new THREE.Quaternion()).copy(b.quaternion); b.rotation.z += 0.42 * bend; b.userData.dogBent = (b.userData.dogBent || new THREE.Quaternion()).copy(b.quaternion); } if (bend > 0.001) swing(); };
    // where the glove is: in her hand, in his mouth, or on the ground where it was let go
    const hv = new THREE.Vector3(), hq = new THREE.Quaternion(), jaw = [null, null, new THREE.Vector3()];
    function carry() {
      dog.over('carry', !!st.mouth);
      if (glove.fold && !st.mouth) glove.fold(0);
      if (st.mouth) {
        const o = dog0.mouth && dog0.mouth.obj; if (!dog.headBone || !o) return;
        if (!jaw[0]) { jaw[0] = dog.bone('tongue') || dog.headBone; jaw[1] = dog.bone('tongue_tip') || dog.bone('tongue') || dog.headBone; }
        // (by his tongue: from its root to its tip is the way his mouth points, whichever way he is looking)
        dog.root.updateMatrixWorld(true); jaw[0].getWorldPosition(jaw[2]); jaw[1].getWorldPosition(hv); jaw[2].subVectors(hv, jaw[2]); jaw[2].y = 0;
        if (jaw[2].lengthSq() < 1e-6) jaw[2].set(Math.sin(st.h), 0, -Math.cos(st.h)); jaw[2].normalize();
        const k = clamp(st.v / RUN, 0, 1), e = Math.sin(st.t * 21) * 0.3 * k;
        o.position.copy(hv).addScaledVector(jaw[2], 0.012); o.rotation.set(0, Math.atan2(-jaw[2].z, jaw[2].x), 0, 'YXZ'); // (its length across his mouth)
        if (o.fold) o.fold(1.2 - 0.25 * k + e, 1.2 - 0.25 * k - e);
      }
      if (st.owner === 'wait' || st.owner === 'pick' && owner.has) {
        if (owner.handOf !== owner.rig) { owner.handOf = owner.rig; owner.hand = null; owner.rig.root.traverse(o => { if (o.isBone && /R_Hand$|R Hand$/.test(o.name)) owner.hand = o; }); }
        if (!owner.hand) return;
        owner.rig.root.updateMatrixWorld(true); owner.hand.getWorldPosition(hv); owner.hand.getWorldQuaternion(hq);
        const y = owner.yaw || 0; glove.position.set(hv.x + Math.sin(y) * 0.03, hv.y - (end && end.up ? mix(0.21, 0.06, owner.rig.holdW || 0) : 0.21), hv.z - Math.cos(y) * 0.03); glove.rotation.set(-Math.PI / 2, Math.PI - (owner.yaw || 0), 0, 'YXZ'); // (by its cuff, from her fingers)
      }
    }

    // ---- the street: heads come round to him as he goes by, and now and then somebody says so
    // (the day's own word is up, dogstage.js: the street holds its tongue)
    const dayTalks = () => { const e = g.stage.querySelector('.g-dogday .g-walk-bark'); return !!e && +e.style.opacity > 0; };
    function look(p, secs) { eyes.set(p, st.t + secs); p.eye = eyeV; }
    // Whoever he runs by within a metre and a half throws their weight back from him and both hands up, stops, and looks after him; one in ten
    // turns and takes his picture as he goes. Laid over the clip after the crowd is stepped (lens) and taken off before it is stepped again (street)
    const flung = new Map(), shots = []; let nth = 0;
    const bonesOf = r => r.dogBones || (r.dogBones = (() => { const back = [], arm = [], fore = [], head = []; r.root.traverse(o => { if (!o.isBone) return; if (/Spine$|Spine1$|Spine2$/.test(o.name)) back.push(o); else if (/_UpperArm$/.test(o.name)) arm.push(o); else if (/_Forearm$/.test(o.name)) fore.push(o); else if (/_Head$/.test(o.name)) head.push(o); }); return { back, arm, fore, head }; })());
    function startle(p) {
      const last = p.dogT ?? -9; if (st.t - last < 5 || p.state === 'reg') return; const r = rigOf(p); if (!r) return; p.dogT = st.t; st.startled = (st.startled || 0) + 1; look(p, 2.6);
      if (++nth % 10 === 0 && files && files.f.clips && files.m.clips && shots.length < 2) {
        const reg = { goal: { x: p.x, y: p.y, face: Math.atan2(player.x - p.x, player.y - p.y), pace: 1 }, there: false }; if (g.crowd.enlist(q => q === p, p.x, p.y, p.z, 0, reg, true)) { shots.push({ p, reg, t: 0, sex: sexOf(r.character), rig: () => rigOf(p) }); st.filmed = (st.filmed || 0) + 1; }
        return;
      }
      p.pause = Math.max(p.pause || 0, 0.8); flung.set(p, { t: 0, r });
    }
    const fx = new THREE.Vector3();
    const turnBone = (b, axis, a) => { b.userData.dogRaw = (b.userData.dogRaw || new THREE.Quaternion()).copy(b.quaternion); b.parent.getWorldQuaternion(pq); aq.setFromAxisAngle(axis, a); b.quaternion.premultiply(pq).premultiply(aq).premultiply(pq.invert()); b.userData.dogBent = (b.userData.dogBent || new THREE.Quaternion()).copy(b.quaternion); };
    const layBack = r => { const B = bonesOf(r); for (const b of [...B.back, ...B.arm, ...B.fore, ...B.head]) if (b.userData.dogBent && b.quaternion.equals(b.userData.dogBent)) b.quaternion.copy(b.userData.dogRaw); };
    function fling(dt) {
      for (const [p, f] of flung) {
        const now = rigOf(p); f.t += dt; if (!now || now !== f.r || f.t > 1.15) { flung.delete(p); continue; }
        const k = clamp(f.t / 0.13, 0, 1) * clamp((1.15 - f.t) / 0.45, 0, 1), e = k * k * (3 - 2 * k), x = p.rx ?? p.x, y = p.ry ?? p.y, B = bonesOf(now), h = p.h || 0;
        const dx = x - player.x, dy = y - player.y, d = Math.hypot(dx, dy) || 1; now.root.updateMatrixWorld(true);
        fx.set(-dy / d, 0, -dx / d).negate(); fx.normalize(); // (the level axis a lean straight away from him turns about)
        for (const b of B.back) { turnBone(b, fx, -0.17 * e); b.updateMatrixWorld(true); }
        ax.set(Math.cos(h), 0, Math.sin(h)); for (const b of B.arm) { turnBone(b, ax, 1.75 * e); b.updateMatrixWorld(true); } for (const b of B.fore) turnBone(b, ax, 0.55 * e);
      }
      // (round him nobody stands straight: bent to him from the back, a hand out)
      for (const b of band) if (b.lean && !end) { const now = rigOf(b.p); if (!now) continue; b.bent = now; const B = bonesOf(now), dx = player.x - (b.p.rx ?? b.p.x), dy = player.y - (b.p.ry ?? b.p.y), d = Math.hypot(dx, dy) || 1; now.root.updateMatrixWorld(true); fx.set(-dy / d, 0, -dx / d); for (const q of B.back) { turnBone(q, fx, 0.2); q.updateMatrixWorld(true); } }
      strike();
      for (let i = shots.length - 1; i >= 0; i--) { const c = shots[i]; c.t += dt; if (c.p.state !== 'reg') { shots.splice(i, 1); continue; } c.reg.goal.face = Math.atan2(player.x - c.p.x, player.y - c.p.y); wear(c, c.t < 3.6 ? 'Photo' : null); if (c.t > 3.9) { c.reg.goal.face = null; g.crowd.resume(c.p); shots.splice(i, 1); } }
    }
    function street(dt) {
      for (const q of posed) layBack(q); posed.length = 0; for (const q of unseen) q.root.visible = true; unseen.length = 0;
      for (const f of flung.values()) layBack(f.r); for (const b of band) if (b.bent) { layBack(b.bent); b.bent = null; }
      // (he stops with it, and whoever is round him stops)
      if (facing && st.owner === 'chase') around(5, (x, y, p, i) => { if (i >= 0 && p.state !== 'reg') { p.pause = Math.max(p.pause || 0, 0.4); look(p, 1); } });
      if (st.v > 2) around(1.5, (x, y, p, i) => { if (i >= 0 && Math.hypot(x - player.x, y - player.y) < 1.5) startle(p); });
      eyeV.copy(W(player.x, player.y, player.z + EYE));
      gaspT -= dt;
      if (st.v > 2) around(3.2, (x, y, p, i) => { if (i < 0) return; if (!eyes.has(p)) { look(p, 1.4 + Math.random()); if (gaspT <= 0 && sayT <= 0 && st.t > 2 && !dayTalks()) { gaspT = 5 + Math.random() * 5; say(pick(words().street), () => [p.rx ?? p.x, p.ry ?? p.y, player.z + 1.95], 1.6); } } });
      for (const [p, t] of eyes) if (st.t > t) { if (p.eye === eyeV) p.eye = null; eyes.delete(p); }
    }
    // what there is to do, in the story's own line at the top of the picture (story.css): there from the end of the opening, and always
    let goalEl = null, goalNow = '', counted = false;
    function goal() {
      if (!goalEl) { goalEl = document.createElement('div'); goalEl.id = 'g-story-goal'; goalEl.innerHTML = '<small></small><span></span>'; ui.appendChild(goalEl); }
      goalEl.classList.toggle('n', st.owner === 'chase' && !!st.mouth);
      const G = words().goals, n = st.many || 0, t = intro < INTRO || end ? '' : (st.owner === 'chase' || st.owner === 'start') && st.mouth ? OEI18n.t(n > 1 ? 'dog.after' : 'dog.after_one', { n }) : st.owner === 'down' || st.owner === 'pick' ? G.down : st.mouth ? (st.v < 0.5 && st.gap < 2.2 ? G.stop : G.run) : st.thefts ? G.hers : G.wait;
      if (t === goalNow) return; goalNow = t; goalEl.classList.toggle('on', !!t); if (!t) { goalEl.querySelector('span').textContent = goalEl.querySelector('small').textContent = ''; return; }
      goalEl.querySelector('small').textContent = words().hachi; goalEl.querySelector('span').textContent = t; if (!/\d/.test(t) || !counted) { goalEl.classList.remove('new'); void goalEl.offsetWidth; goalEl.classList.add('new'); } counted = /\d/.test(t); // (the number changes where it stands)
    }
    function marks(dt) {
      goal();
      if (sayT > 0) { sayT -= dt; const a = sayAt(); let ok = sayT > 0 && onScreen(bubble, a[0], a[1], a[2], 6);
        // (said from out of the picture, behind him: at the edge of it on the side they are on)
        if (!ok && sayT > 0) { const w = ang(Math.atan2(a[0] - player.x, a[1] - player.y) - camYaw), W0 = ui.clientWidth, H0 = ui.clientHeight; bubble.style.transform = 'none'; const b = bubble.offsetWidth || 90; bubble.style.transform = `translate(${w > 0 ? W0 - b - 10 : 10}px, ${Math.round(H0 * 0.3)}px)`; ok = true; }
        bubble.style.opacity = ok ? '1' : '0'; }
      const c = can(), w = words(), text = st.mouth ? w.drop : w.take;
      if (g.touch) { const b = ui.querySelector('[data-k=mouth]'), t = c ? text : w.mouth; if (b.textContent !== t) b.textContent = t; b.classList.toggle('can', c); }
      else {
        const h = ui.querySelector('.hint'), at = c && !st.mouth ? (st.owner === 'down' ? [glove.userData.x, glove.userData.y, player.z + 0.35] : [owner.x, owner.y, owner.z + 1.05]) : null;
        if (at) { const html = `<kbd>E</kbd>${text}`; if (h.innerHTML !== html) h.innerHTML = html; }
        h.style.opacity = at && onScreen(h, at[0], at[1], at[2]) ? '1' : '0';
        if (st.ran > 4) ui.querySelector('.keys').style.opacity = '0';
      }
    }

    // ---- the lens: low behind him, wide, a little late into his turns, wider and further back as he runs. It comes round
    // behind him by itself while he runs on, not when he is asked to come towards it; a drag of the hand turns it
    // His face: stood still for a moment the lens comes round before him, low, him on the near side and whoever is behind him behind him; and at a run,
    // on a clear straight stretch with somebody after him, it goes round to the front for a second or two and back. That look is laid over the
    // lens's own way, so the stick means what it meant, and it is dropped as soon as the stick turns
    let facing = null, frontK = 0, stopT = 0, glance = null, glT = 4, steady = 0, seenN = 0, bigK = 0, dueT = 0, shotK = 0; const view = () => (facing ? facing.yaw : camYaw), TURNED = Math.PI - 0.62;
    function faces(dt, idle) {
      const still = end || st.v < 0.2 && intro >= INTRO && !petter && !dog0.sniff && idle && !(/down|pick|start/.test(st.owner) || st.owner === 'wait' && dareT > 0 && st.gap > 1.8 || st.owner === 'chase' && puffT && st.gap > 4);
      stopT = still ? stopT + dt : 0;
      if (stopT > 0.6 && !facing) { const s = ang(camYaw - st.h) >= 0 ? 1 : -1; facing = { yaw: ang(st.h + s * TURNED), s }; }
      if (!still) facing = null; if (end && facing) facing.yaw = end.yaw; // (one way for the lens at the end: caught at a run it had two, and stood between them, the picture to one side)
      if (facing) camYaw = ang(camYaw + ang(facing.yaw - camYaw) * ease(2.6, dt));
      frontK += ((facing ? 1 : 0) - frontK) * ease(facing ? 2.6 : 5, dt);
      steady = st.v > 3.6 && Math.abs(ang(st.h - camYaw)) < (glance || many() >= 3 && many() >= seenN * 1.6 ? 0.9 : 0.35) ? steady + dt : 0; glT -= dt;
      // (when more have come after him it is shown: a longer look back at them, taken in a narrower gap)
      if (st.owner !== 'chase') seenN = 0; const more = many() >= 3 && many() >= seenN * 1.6; if (more && !glance) glT = Math.min(glT, 0);
      const due = st.owner === 'chase' && st.v > 3 && (looks < 1 && many() >= WAVES[WAVES.length - 1] * 0.95 || looks === 1 && kept > GROW * WAVES.length + 8.5);
      if (due && !(glance && glance.big)) { dueT += dt; if (dueT > 2.5 || clearWay(player.x, player.y, player.x + Math.sin(st.h) * 11, player.y + Math.cos(st.h) * 11, player.z)) { looks++; dueT = 0; seenN = many(); muster(); glance = { t: 0, k: glance ? glance.k : 0, big: true, long: LOOK.secs - 0.5, s: 1 }; } }
      if (!glance && steady > (more ? 0.35 : 0.8) && glT <= 0 && st.owner === 'chase' && (band.length > 1 || st.gap < 6)) {
        let free = clearWay(player.x, player.y, player.x + Math.sin(st.h) * 13, player.y + Math.cos(st.h) * 13, player.z); if (free) around(14, (x, y, p, i) => { const w = wayTo(x, y); if (w[0] > 0.6 && Math.abs(w[1]) < (more ? 0.7 : 1.4) && w[0] < (more ? 9 : 14)) free = false; });
        glT = free ? 8 : more ? 0.15 : 0.4; if (free) seenN = many(); if (free) glance = { t: 0, k: 0, long: more ? 2.6 : 1.7, s: st.gap < 6 && wayTo(owner.x, owner.y)[1] > 0 ? -1 : 1 };
      }
      if (glance) { glance.t += dt; const out = glance.t > glance.long || (glance.big ? st.v < 1 : steady <= 0); glance.k = clamp(glance.k + (out ? -dt / 0.5 : dt / 0.6), 0, 1); if (out) glance.t = 9; if (out && glance.k <= 0) glance = null; }
      const k = glance ? glance.k * glance.k * (3 - 2 * glance.k) : 0; bigK = glance && glance.big ? k : 0; return [k ? glance.s * (glance.big ? Math.PI - 0.22 : TURNED) * k : 0, Math.max(frontK, k), frontK];
    }
    const inV = new THREE.Vector3(), rtV = new THREE.Vector3(); let handYaw = 0, after = 0, both = 0, tall = 0;
    function lens(dt) {
      if (!dog) return; fling(Math.min(dt, 0.1));
      dt = Math.min(dt, 0.1);
      const k = clamp(st.v / RUN, 0, 1), d = ang(st.h - camYaw), hand = ang(g.cam.yaw - handYaw);
      camYaw = ang(camYaw + hand);
      const idle = g.clockT - (g.cam.lastInput || -9) > 1.2;
      if (idle && st.v > 0.6 && Math.abs(d) < 2.3) camYaw = ang(camYaw + Math.sin(d) * dt * mix(1.1, 2.7, k));
      // (let go of, and standing there: the lens comes round to whoever is coming for it, so that he sees it picked up; and to her when she has stopped for breath and he for her)
      if (g.clockT - (g.cam.lastInput || -9) > 0.3 && st.v < 0.3 && owner && (/down|pick/.test(st.owner) || st.owner === 'chase' && puffT && st.gap > 4 || st.owner === 'wait' && dareT > 0 && st.gap > 1.8)) camYaw = ang(camYaw + ang(Math.atan2(owner.x - player.x, owner.y - player.y) - camYaw) * ease(4, dt));
      // (petted: from the side, so that both are seen, he and whoever is down with him)
      if (petter && idle && !st.v) { const a = Math.atan2(petter.x() - player.x, petter.y() - player.y), o = ang(camYaw - a) >= 0 ? 1.15 : -1.15; camYaw = ang(camYaw + ang(a + o - camYaw) * ease(1.6, dt)); }
      const [over, before, stood] = faces(dt, idle);
      g.cam.yaw = handYaw = camYaw;
      after += ((st.owner === 'chase' || st.owner === 'start' ? 1 : 0) - after) * ease(2.2, dt); // (somebody after him: the lens drops back, and has them both)
      const C = camera.aspect < 1 ? CAM.tall : CAM.wide, of = q => mix(mix(q[0], q[1], k), q[2], after), sh = -after * (camera.aspect < 1 ? 0.3 : 0.55);
      let back = of(C.back), up = Math.max(0.5, of(C.up) + clamp(g.cam.pitch - 0.17, -0.5, 1.2) * 1.6), want = of(C.fov), ahead = AHEAD, eye = mix(EYE, 0.74, Math.max(k, after)); // (at a run it looks up, into legs and lights and not at the road)
      // (the opening: before him, close and low, and then round behind him. Behind the loader: the whole way round)
      if (spin != null || intro >= 0 && intro < INTRO) {
        const u = spin != null ? 0 : clamp((intro - SWING) / (INTRO - SWING), 0, 1), e = u * u * (3 - 2 * u);
        camYaw = ang(spin != null ? spin : front() + ang(st.h - front()) * e); g.cam.yaw = handYaw = camYaw;
        back = mix(1.25, back, e); up = mix(0.5, up, e); ahead *= e; eye = mix(0.24, eye, e); want = mix(camera.aspect < 1 ? 48 : 34, want, e);
      }
      // (the two of them; and whoever he took it from, near and tall, has a head as well: a step back, and the lens raised to it)
      tall += ((owner && !petter && st.v < 1.5 && intro >= INTRO && Math.hypot(owner.x - player.x, owner.y - player.y) < 2.6 ? 1 : 0) - tall) * ease(2, dt);
      back += 0.75 * both + 0.4 * tall; up += 0.12 * both; eye += 0.24 * tall;
      const slim = camera.aspect < 1, third = slim ? 0 : (stood * 0.8 + before * 0.2) * 0.34 * (1 - 0.6 * shotK); // (him on the near side of the picture; a phone's is no wider than he is long)
      back = mix(back, slim ? 1.15 : 1.3, before); up = mix(up, 0.52, before); eye = mix(eye, 0.46 + 0.16 * stood, before); ahead *= 1 - before; want = mix(want, slim ? 66 : 54, before);
      shotK = end ? shotK + (1 - shotK) * ease(2.4, dt) : 0; if (end) camYaw = ang(camYaw + ang(end.yaw - camYaw) * ease(3, dt));
      for (const [q, w] of [[LOOK, bigK], [SHOT, shotK]]) { back = mix(back, q.back, w); up = mix(up, slim && q.tallUp || q.up, w); eye = mix(eye, slim && q.tallEye || q.eye, w); want = mix(want, slim ? q.tall : q.fov, w); }
      if (!camAt) camAt = new THREE.Vector3(player.x, player.y, player.z);
      const e = ease(13, dt); camAt.x += (player.x - camAt.x) * e; camAt.y += (player.y - camAt.y) * e; camAt.z += (player.z - camAt.z) * ease(7, dt);
      if (Math.hypot(camAt.x - player.x, camAt.y - player.y) > 3) camAt.set(player.x, player.y, player.z);
      bob += dt * st.v * 2.1;
      const sx = Math.sin(camYaw + over), sy = Math.cos(camYaw + over), look3 = W(camAt.x + sx * ahead + sy * after * 0.25, camAt.y + sy * ahead - sx * after * 0.25, camAt.z + eye + 0.012 * k * Math.sin(bob * 2)), from = W(camAt.x, camAt.y, camAt.z + 0.6), to = W(camAt.x - sx * back + sy * sh, camAt.y - sy * back - sx * sh, camAt.z + up);
      both += ((petter && petter.ph !== 'come' ? 1 : 0) - both) * ease(1.8, dt);
      if (both > 0.01) { const px = petter ? petter.x() : player.x, py = petter ? petter.y() : player.y, k = 0.42 * both; for (const v of [look3, to]) { v.x += (px - player.x) * k; v.z -= (py - player.y) * k; } } // (the two of them in the middle of it, not him)
      for (const v of [look3, to]) { v.x += sy * third; v.z += sx * third; }
      // (a wall behind him: up over him rather than into it, and nearer; a post is seen past, peek)
      const f = nav.clearFraction(from, to); if (f < 0.98) { const q = Math.max(0.3, f - 0.08); to.lerpVectors(from, to, q); to.y = Math.max(to.y, player.z + up + (1 - q) * 0.7); }
      camera.up.set(Math.cos(camYaw) * roll * 0.12, 1, Math.sin(camYaw) * roll * 0.12); camera.position.copy(to); camera.lookAt(look3);
      // (whole in the picture, however the lens is swung: past the limit it goes along with him. A phone's is 0.8 m wide where he stands, and he was half out of it)
      { camera.updateMatrixWorld(); inV.copy(W(player.x, player.y, player.z + MID)).applyMatrix4(camera.matrixWorldInverse); const half = -inV.z * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, lim = half * (slim ? 0.16 : 0.62), off = Math.abs(inV.x) > lim ? inV.x - Math.sign(inV.x) * lim : 0;
        if (off && inV.z < -0.3) { rtV.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(off); camera.position.add(rtV); } }
      fov += (want - fov) * ease(4 + 5 * bigK, dt);
      if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (end && end.at) clearFront();
      if (end && end.take) { end.take = false; g.stage.dispatchEvent(new CustomEvent('dogphoto', { detail: [...end.at.keys(), { p: null }].map(q => [q.p ? rigOf(q.p) : owner.rig, q.p]) })); if (dog.dim) dog.dim(0.72); const c = g.snap(FLASH); if (dog.dim) dog.dim(1); if (c) card(c); }
      if ((keepT -= dt) < 0) { keepT = 0.5; g.keep([to.x, -to.z], [player.x, player.y], 1.6); } // (nobody comes to a stop between the lens and him)
    }
    // whoever stands between the lens and him, or within a metre and a half of it, seen past: lens.js peek, [how far, to what depth, the line to him]
    let keepT = 0; const pv = new THREE.Vector3();
    function peek() {
      if (end && end.at) return [0, 3, 0, 0]; // (the lens stands where it was put, and nobody has a place before him)
      camera.updateMatrixWorld(); pv.copy(W(player.x, player.y, player.z + MID)).applyMatrix4(camera.matrixWorldInverse); const d = -pv.z;
      return d > 0.8 ? [petter ? 1.6 : 1.8 - 0.1 * after, d - MID, pv.x / d, pv.y / d] : [0, 3, 0, 0];
    }
    function key(c, again) {
      if (!st.on || /^(Escape|Key[WASD]|Arrow\w+)$/.test(c)) return false;
      if (g.A && g.A.start) g.A.start();
      if (!again) { if (c === 'Space') bark(); else if (c === 'KeyQ') sniff(true); else if (c === 'KeyE' || c === 'KeyF') mouth(); }
      return true;
    }
    // (a harness: the script as it is now in the place of this one, from the kerb again: tools/dog_play.js ATTACH)
    let me = null;
    function swap(next) { if (owner) owner.remove(); if (glove) g.world.remove(glove); if (ui) ui.remove(); st.on = false; const n = next.create(Object.assign(Object.create(Object.getPrototypeOf(g), Object.getOwnPropertyDescriptors(g)), { guide: () => dog, bus: (bus.withdraw('glove'), bus) })); for (const k of ['begin', 'step', 'lens', 'key', 'on', 'state', 'bark', 'mouth', 'owner', 'petter', 'dog', 'glove', 'swap']) Object.defineProperty(me, k, { get: () => n[k], configurable: true }); n.home(home); }
    let home = null;
    const chasers = []; function after_() { chasers.length = 0; if (st.owner !== 'chase' || !st.mouth || !owner) return chasers; const s = Math.sin(st.h), c = Math.cos(st.h); chasers.push([owner.x, owner.y, s, c]); for (const b of band) chasers.push([b.p.x, b.p.y, s, c]); return chasers; }
    return me = { after: after_, get ran() { return [...band, ...herd].map(q => q.p); }, get look() { return bigK; }, get rows() { return rowsOf; }, get caught() { return !!end; }, get photo() { return end && end.card ? end.card.querySelector('canvas') : null; }, bus, ready, peek, get room() { return intro < INTRO ? 1.6 : petter ? 0.15 : st.v < 2 ? 0.75 : 0.4; } /* (whoever comes to pet him has to reach him) */, get intro() { return intro; }, begin, home(h) { Object.assign(player, h); begin(); intro = INTRO; st.upMs = 1; still0 = false; ui.style.visibility = ''; g.stage.classList.remove('dog-wait', 'dog-end'); }, swap, step, lens, key, get on() { return st.on; }, state: st, bark, mouth, get owner() { return owner; }, get petter() { return petter; }, get dog() { return dog; }, get glove() { return glove; } };
  }
  return { create };
})();
