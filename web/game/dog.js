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
  const EYE = 0.42, MID = 0.22, AHEAD = 0.45, LEAST = 1.4; // (what the lens looks at, his middle, how far before him; half the picture's height where he stands, m, at the most with the lens back for somebody)
  const CHASE = { near: 1, far: 16, lost: 30, top: 5.7, jog: 2.6, spent: 3.6, wind: 10, start: 0.55 };
  const OWNER = 'R_Business_Female_04_f003';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k;
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);

  const WORDS = {
    en: { hachi: 'Hachi', goals: { wait: 'Take her red glove', turn: 'When somebody goes for you, turn sharp', stop: 'She is reaching for it. Run, or let it go', down: 'Wait. Let her pick it up', hers: 'She has it back. Take it again' }, bark: 'Bark', sniff: 'Sniff', coming: 'Hachi is on his way', take: 'Take it', drop: 'Let go', mouth: 'Mouth', keys: 'WASD run · Space bark · E mouth · hold Q sniff', go: ['Gotcha!', 'Come here!', 'Mine!'], hey: ['Hey! My glove!', 'Oh! Give it back!'], chase: ['Wait! Please!', 'Come back here!', 'That’s mine!'], tease: ['Got you… no!', 'You’re laughing at me.', 'Good boy… good boy…', 'One… two… three!', 'Just the glove. Please.', 'My grandmother knitted that.', 'I have a train to catch.', 'Are you even listening?'], puff: ['Hah… hah…', 'So fast…'], back: ['Oh, you… thank you.', 'You just wanted to play.'], pet: ['Good boy.', 'Oh, you’re so soft.', 'Are you waiting for somebody?'], bye: ['Off you go, then.', 'See you, boy.'], join: ['After that dog!', 'I’ll help you!', 'He went this way!', 'Wait for me!'], cheer: ['Ha ha ha!', 'He’s talking to us!', 'Good one, Hachi!'], got: ['Got it! Ha!', 'Mine again!'], dare: ['Come on, then. Come and get it!', 'Want it? Over here!', 'Too slow, are we?'], street: ['Whoa!', 'A dog!', 'Isn’t that Hachi?', 'Ha ha! Go on!', 'Oops, after you.'] },
    zh: { hachi: '八公', goals: { wait: '叼走地上的红手套', turn: '有人扑过来时，急转弯躲开', stop: '她伸手来拿了：跑，或者松口', down: '等一等，让她捡起来', hers: '手套被她拿回去了，再去叼来' }, bark: '叫', sniff: '闻', coming: '八公正往这边来', take: '叼走', drop: '松口', mouth: '嘴', keys: 'WASD 跑 · 空格 叫 · E 嘴 · 按住 Q 闻', go: ['抓到你了！', '别跑！', '过来！'], hey: ['喂！我的手套！', '啊！还给我！'], chase: ['等一下！拜托！', '回来呀！', '那是我的！'], tease: ['抓到……没有！', '你在笑我吧。', '乖……乖……', '一……二……三！', '手套给我就好，拜托。', '那是我奶奶织的。', '我还要赶电车呢。', '你有在听吗？'], puff: ['呼……呼……', '好快……'], back: ['真是的……谢谢你。', '你只是想玩呀。'], pet: ['乖。', '好软呀。', '你在等谁吗？'], bye: ['去吧。', '再见啦。'], join: ['追那只狗！', '我来帮你！', '往这边跑了！', '等等我！'], cheer: ['哈哈哈！', '它在跟我们说话呢！', '好样的，八公！'], got: ['拿到了！哈！', '又是我的了！'], dare: ['来呀，来拿呀！', '想要吗？在这儿呢！', '追不上了吧？'], street: ['哇！', '有只狗！', '那不是八公吗？', '哈哈！快跑！', '哎呀，您先请。'] },
    ja: { hachi: 'ハチ公', goals: { wait: '落ちている赤い手袋をくわえる', turn: '飛びかかってきたら、さっと曲がる', stop: '手が伸びてくる。走るか、はなすか', down: '待って。拾わせてあげよう', hers: '取り返された。もう一度くわえよう' }, bark: '吠える', sniff: 'かぐ', coming: 'ハチ公が、こちらへ向かっています', take: 'くわえる', drop: 'はなす', mouth: '口', keys: 'WASD 走る · スペース 吠える · E 口 · Q 長押し かぐ', go: ['つかまえた！', '待て！', 'おいで！'], hey: ['ちょっと！私の手袋！', 'あっ！返して！'], chase: ['待って！お願い！', '戻っておいで！', 'それ、私の！'], tease: ['つかまえ…た、くない！', '笑ってるでしょ。', 'いい子…いい子…', 'いち…に…さん！', '手袋だけでいいの、お願い。', 'おばあちゃんが編んでくれたの。', '電車に遅れちゃう。', 'ちゃんと聞いてる？'], puff: ['はぁ…はぁ…', '速い…'], back: ['もう…ありがとう。', '遊びたかっただけね。'], pet: ['いい子だね。', 'ふわふわ。', '誰か待ってるの？'], bye: ['いってらっしゃい。', 'またね。'], join: ['あの犬を追え！', '手伝うよ！', 'こっちに行った！', '待ってー！'], cheer: ['あははは！', '返事してる！', 'いいぞ、ハチ公！'], got: ['取った！', 'また私のもの！'], dare: ['ほら、取りにおいで！', '欲しい？こっちだよ！', 'もう追いつけない？'], street: ['わっ！', '犬だ！', 'ハチ公じゃない？', 'あはは、行け！', 'おっと、お先にどうぞ。'] },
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
.game-stage.dog-wait #g-touch, .game-stage.dog-end #g-touch, .dog-end .dog-ui > :not(.shot):not(.g-walk-bark):not(.white) { visibility: hidden; }
.dog-ui { position: absolute; inset: 0; z-index: 9; pointer-events: none; }
.dog-ui .keys { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); font: 400 13px/1 var(--f-mono); letter-spacing: 0.12em; color: var(--paper); text-shadow: 0 1px 10px #000, 0 0 3px #000; white-space: nowrap; }
.dog-ui .bt { position: absolute; right: max(18px, env(safe-area-inset-right)); display: grid; gap: 10px; bottom: max(18px, env(safe-area-inset-bottom)); pointer-events: auto; }
.dog-ui .bt button { width: 64px; height: 64px; border-radius: 50%; border: 1.5px solid rgba(244, 239, 230, 0.75); background: rgba(4, 8, 18, 0.5); color: var(--paper); font: 400 13px/1.2 var(--f-body); touch-action: none; user-select: none; -webkit-user-select: none; }
.dog-ui .bt button.can { border-color: var(--amber); color: var(--amber); }
.dog-ui .bt button:active { transform: scale(0.94); }
.dog-ui .hint { position: absolute; left: 0; top: 0; padding: 6px 10px; border-radius: 3px; background: rgba(4, 8, 18, 0.66); color: var(--amber); font: 400 13px/1 var(--f-body); opacity: 0; white-space: nowrap; }
.dog-ui { --amber: #ffcf8a; } .dog-ui .g-walk-bark.go { background: var(--amber); color: #14161c; font-weight: 600; font-size: ${g.touch ? 19 : 22}px; padding: 8px 13px; border-color: var(--amber); } .dog-ui:has(> .shot) > :not(.shot):not(.white) { visibility: hidden; }
.dog-ui .shot { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 18px; pointer-events: auto; background: rgba(4, 8, 18, calc(0.55 * var(--k, 0))); padding: 16px; }
.dog-ui .white { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 2; }
.dog-ui, .dog-ui * { transition: none !important; animation: none !important; } .dog-ui #g-story-goal small::after { width: calc(28px * var(--k, 1)); }
.dog-ui .shot canvas { display: block; max-width: min(86vw, 900px); max-height: 72vh; width: auto; height: auto; box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6); transform: rotate(-1.2deg); }
.dog-ui .shot .go { display: flex; gap: 12px; } .dog-ui .shot button { font: 500 16px/1 var(--f-body); padding: 14px 22px; border-radius: 3px; border: 1px solid rgba(244, 239, 230, 0.7); background: rgba(4, 8, 18, 0.6); color: var(--paper); cursor: pointer; } .dog-ui .shot button:last-child { background: var(--amber); border-color: var(--amber); color: #14161c; }
.dog-ui .hint kbd { font: inherit; border: 1px solid currentColor; border-radius: 2px; padding: 1px 5px; margin-right: 6px; }`;
      document.head.appendChild(css);
      ui = document.createElement('div'); ui.className = 'dog-ui'; ui.style.visibility = 'hidden'; // (it showed through the loader)
      ui.innerHTML = `${g.touch ? '<div class="bt"><button type="button" data-k="sniff"></button><button type="button" data-k="bark"></button><button type="button" data-k="mouth"></button></div>' : '<div class="keys"></div>'}<div class="hint"></div><div class="g-walk-bark"></div><i class="white"></i>`;
      g.stage.appendChild(ui); g.stage.classList.add('dog-on', 'dog-wait');
      bubble = ui.querySelector('.g-walk-bark');
      if (g.touch) { ui.querySelector('[data-k=bark]').textContent = words().bark; ui.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (g.A && g.A.start) g.A.start(); b.dataset.k === 'bark' ? bark() : b.dataset.k === 'sniff' ? sniff(true) : mouth(); })); const q = ui.querySelector('[data-k=sniff]'); q.textContent = words().sniff; for (const e of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(e, () => sniff(false)); }
      else ui.querySelector('.keys').textContent = words().keys;
    }
    const proj = new THREE.Vector3(), sizes = new Map(), stageIs = { width: 0, height: 0, n: 0 };
    // (the page is asked how big a thing is when its words or the window change: asked each frame, after its styles were set, it was laid out again each frame)
    function room() { if (!stageIs.n || stageIs.w !== innerWidth || stageIs.h !== innerHeight || stageIs.n++ > 60) { const r = g.stage.getBoundingClientRect(); stageIs.width = r.width; stageIs.height = r.height; stageIs.w = innerWidth; stageIs.h = innerHeight; stageIs.n = 1; } return stageIs; }
    function sized(el) { const k = el.textContent + el.className + innerWidth; let q = sizes.get(el); if (!q || q.k !== k || !q.w) sizes.set(el, q = { k, w: el.offsetWidth, h: el.offsetHeight }); return q; }
    function onScreen(el, x, y, z, lift = 0) { // (an element's foot over a point of the street; false behind the lens or off the frame)
      proj.copy(W(x, y, z)); const front = proj.clone().sub(camera.position).dot(camera.getWorldDirection(new THREE.Vector3())) > 0.2; proj.project(camera);
      const r = room(), px = (proj.x + 1) / 2 * r.width, py = (1 - proj.y) / 2 * r.height;
      if (!front || px < 0 || px > r.width || py < -40 || py > r.height) return false;
      const b = sized(el), w = b.w / 2 + 8;
      el.style.transform = `translate(${clamp(px, w, r.width - w) - w + 8}px, ${Math.max(10, py - b.h - lift)}px)`;
      return true;
    }
    // (one of a list nobody has said this last minute; none left: nothing said)
    const said = new Map(), fresh = list => { const q = list.filter(t => !(said.get(t) > st.t - 60)); return q.length ? pick(q) : ''; };
    let sayBig = false; // (whoever goes for him: their shout is large and light, and stands over them)
    const say = (text, at, secs = 2.4) => { if (!text) return; said.set(text, st.t); sayBig = false; bubble.textContent = text; sayAt = at; sayT = secs; st.said = text; };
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
      // (her glove has fallen in his way, and she stands over it looking about for whose it is)
      const lies = place(4.6, 0.3), stands = lies && place(5.9, 1.5);
      const kerb = q => q && !(nav.carriageway && nav.carriageway(q[0], q[1])) ? q : null, at = kerb(place(0.6, 2.6)) || kerb(place(0.2, -2.6)) || kerb(place(-0.8, 2.8)) || kerb(place(-1.5, -2.6)) || place(-2.6, 0) || [player.x, player.y], her = stands || at;
      owner = g.figure({ character: OWNER, name: 'glove' }, her);
      owner.home = [owner.x, owner.y]; if (lies) owner.face(lies[0], lies[1]); else owner.face(owner.x + Math.sin(st.h + 0.5) * 5, owner.y + Math.cos(st.h + 0.5) * 5);
      glove = makeGlove(); g.world.add(glove);
      first = { me: { x: player.x, y: player.y, z: player.z, h: player.h }, her, lies }; st.t = 0; st.owner = 'wait'; tell();
      laid();
      item = bus.offer({ id: 'glove', kind: 'glove', at: [owner.x, owner.y, player.z], reach: 0.6 + REACH, whose: 'glove', obj: glove });
    }
    // ---- behind the loader: he and she and everyone of the crowd's cast on the GPU, the late parts in, and the street drawn once all the way
    // round, so that nothing the first minute shows is used for the first time in it. Then he stands alone in the open, facing you
    let spin = null, intro = -1, still0 = true; // (still0: he stands as he is until the loader goes)
    const wait = ms => new Promise(q => setTimeout(q, ms)) /* (wall: behind the loader, the street not begun) */, until = async (f, ms) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(50); return f(); };
    // (a dog shown before the street is there, window.OEDogFirst, says when it has handed over: its `gone`. Without one he
    // begins at once, and so he does when something here has failed, or he would stand for good)
    const LIT = 0.45; let lit = 0; // (the first dog stands in a warmer, brighter light: this one begins nearer to it and comes down to the street's in a second)
    function starts() {
      const go = () => { still0 = false; if (F && F.first) lit = LIT; setTimeout(() => { ui.style.visibility = ''; g.stage.classList.remove('dog-wait'); }, g.reduced ? 0 : 750); } /* (wall: once the loader has faded, 0.7 s of a style's: game.js loaderOut) */, F = window.OEDogFirst;
      if (F && F.gone) F.gone.then(go, go); else go();
    }
    async function ready(msg) { try { await behind(msg); } finally { starts(); } }
    // (the glove on the ground where she let it fall, till he has it)
    let lying = false; function laid() { const q = first.lies; lying = !!q; if (!q) return; const w = nav.walk(q[0], q[1], player.z, true); glove.userData = { x: q[0], y: q[1] }; glove.position.copy(W(q[0], q[1], w.ok ? w.z : player.z)); glove.rotation.set(0, Math.PI - st.h + 0.6, 0); }
    async function behind(msg) {
      const t0 = performance.now(); msg(words().coming); g.rush(true);
      const say = w => { st.behind = (st.behind || '') + ` ${w} ${Math.round(performance.now() - t0)}/${g.waiting()}`; };
      const sent = ms => { let n = 0; return until(() => (n = g.waiting() ? 0 : n + 1) > 6, ms); };
      await until(() => st.on && dog && dog.ready, 60000);
      clipsFor('f'); clipsFor('m');
      await Promise.all([Promise.race([Promise.all([g.late().then(() => say('late')), g.cast().then(() => say('people'))]).catch(() => 0), wait(60000)]), until(() => g.have(OWNER) && files.f.clips && files.m.clips, 20000)]);
      say('cast'); await Promise.race([Promise.all([dog.root, glove, owner.rig.root].map(o => g.warm(o))).catch(() => 0), wait(15000)]);
      say('warm'); await bodies().catch(e => console.warn('dog: the bodies did not come', e)); await g.measure(); say('bodies'); await sent(40000); say('sent'); st.trimmed = g.trim(140); st.rows = g.rows(ROWS); /* (before he is turned round: what is seen from here is drawn once) */
      for (let i = 0; i < 10; i++) { spin = i * Math.PI / 5; let f = g.frames(), h = -1; if (i && i % 3 === 0) say(`turn ${i} gate ${g.gate()}`); await until(() => { const n = g.frames(); if (n < f + 2) return false; const q = g.gate(), same = q === h; h = q; f = n; return same; }, 4000); }
      await until(g.ways, 10000); say('round'); await sent(20000); say('sent'); g.rush(false);
      spin = null; g.clearRound(player.x, player.y, 4.5); st.t = 0; intro = 0;
      const f = g.frames(); await until(() => g.frames() > f + 2, 4000); // (the opening's first picture is drawn behind the loader too)
      st.upMs = Math.round(performance.now() - t0);
    }
    let offT = 0; const INTRO = 4.6, SWING = 2.5, front = () => ang(st.h + Math.PI - 0.45);
    function opening(dt) {
      if (intro < 0 || intro >= INTRO) return;
      if (still0) return; const was = intro; intro += intro >= SWING && st.v > 1 ? dt * 2 : dt; if (intro >= SWING && st.v > 0.3) offT += dt; else if (intro < SWING) offT = 0;  const at = q => was < q && intro >= q;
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
    let sent0 = null;
    function step(dt, fwd, side) {
      white = Math.max(0, white - dt); if (end && end.due && !end.placed) placed(); // (before he is posed: at the end of a step he was drawn a frame more where he had been)
      if (body) body.unlay(); if (slowT > 0) slowT -= dt / me.scale; nearK = Math.max(0, nearK - dt / me.scale * 3);
      if (!st.on || !dog || dt <= 0) return;
      if (intro < 0 || end) { fwd = side = 0; if (intro < 0) stillT = 0; } else { opening(dt); if (intro < SWING && intro > 0.3 && Math.hypot(fwd, side) > 0.3) intro = SWING; } // (a hand on the stick: the lens comes round at once)
      st.t += dt;
      const m = Math.min(1, Math.hypot(fwd, side)), sa = Math.atan2(side, fwd);
      // (chased, and the stick pulled back towards the lens: the way he was sent then is kept for as long as the stick is, and the lens comes round behind him. Left where it was,
      // he ran at it down an empty road, with everybody before him behind it; turned with the stick as it stood, he went round in a ring)
      if (m < 0.08 || st.owner !== 'chase' || end || intro < INTRO) sent0 = null; else { if (sent0 && Math.abs(ang(sa - sent0.a)) > 0.25) sent0 = null; if (!sent0 && Math.abs(sa) > 2.2) sent0 = { a: sa, dir: camYaw + sa }; }
      const dir = sent0 ? sent0.dir : (intro < INTRO ? st.h0 ?? (st.h0 = st.h) : camYaw) + sa, sp = Math.hypot(st.vx, st.vy);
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
        const P = []; around(3, (x, y, p) => { if (prey(p)) return; const dx = x - player.x, dy = y - player.y; if (dx * st.vx + dy * st.vy > 0) P.push([dx, dy]); });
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
      around(0.8, (x, y, who) => { if (prey(who)) return; const dx = player.x - x, dy = player.y - y, d = Math.hypot(dx, dy) || 1e-3; if (d >= LEG) return; touched++; const p = (LEG - d) * 0.7; go(dx / d * p, dy / d * p); });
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
      ask = dog0.sniff ? [player.x + Math.sin(st.h) * 1.1, player.y + Math.cos(st.h) * 1.1, player.z] : petter && petter.ph !== 'out' ? [petter.x(), petter.y(), player.z + (petter.ph === 'come' ? 1.5 : 0.95)] : end || frontK > 0.4 && st.t % 5 < 3.2 ? [camera.position.x, -camera.position.z, camera.position.y] : owner && st.owner !== 'wait' && !st.v ? [owner.x, owner.y, owner.z + 1.5] : null;
      if (dog.lift) { if (!still0 && lit > 0) lit = Math.max(0, lit - dt * LIT / 1.1); dog.lift(still0 && window.OEDogFirst && OEDogFirst.first ? LIT : lit); }
      dog.drive(pose()); dog.tick(dt);
      dog.root.rotation.x = roll + (shakeT > 0 && st.v >= 0.3 ? Math.sin(shakeT * 44) * 0.24 * Math.sin(Math.min(1, shakeT / SHAKE) * Math.PI) : 0); dog.root.rotation.z = pitch;
      const last = trail[trail.length - 1]; if (!last || Math.hypot(last[0] - player.x, last[1] - player.y) > 0.6) { trail.push([player.x, player.y]); if (trail.length > 220) trail.shift(); }
      tell(); if (st.v > 5 && !dashed) { dashed = true; bus.did('dash'); } else if (st.v < TROT) dashed = false;
      if (item && !st.mouth) item.at = st.owner === 'down' || lying ? [glove.userData.x, glove.userData.y, player.z] : [owner.x, owner.y, player.z];
      if (item && !st.mouth && !end && intro >= SWING && st.v > 0.8 && Math.hypot(item.at[0] - player.x, item.at[1] - player.y) < 0.95 && st.owner !== 'pick') mouth(); // (run into, it is his)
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
    const HOLD = 25, ROWS = 0.45; /* (of everybody out, stood round the crossing as he sees it first) */ let let0 = false, heldT = 0;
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
    // (the bodies near the lens go from one of the crowd to another: the one q had may be somebody else's by now, on their haunches in it, and is let
    // alone. Cleared all the same, it stood them up in the front of the photograph with q.clip still saying they were down)
    function wear(q, c) { const r = q.rig(); if (!r || !r.setLook) return; if (q.on !== r || r.wornBy !== q) { if (q.on && q.on !== r && q.on.wornBy === q) { q.on.setLook({ clip: null }); q.on.wornBy = null; } q.on = r; r.wornBy = q; q.clip = null; r.borrow(files[q.sex].clips); } if (q.clip !== c) { q.clip = c; r.setLook({ clip: c }); } }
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
    let tookAt = -9;
    function mouth() {
      if (!st.on || end || !can()) return; // (caught, he has had his turn: taken again there, there was no picture)
      if (st.mouth) { // let go: it lies where his mouth was
        if (st.t - tookAt < 0.5) return; // (run into, it is his by itself, and the press meant to take it came a moment after: it dropped it again)
        const t = bus.drop(); st.mouth = '';
        if (t !== item) return; // (somebody else's: whoever offered it lays it down)
        st.owner = 'down'; const n = nose(); glove.userData = { x: n[0], y: n[1] };
        const w = nav.walk(n[0], n[1], player.z, true); if (!w.ok) glove.userData = { x: player.x, y: player.y };
        glove.position.copy(W(glove.userData.x, glove.userData.y, w.ok ? w.z : player.z)); glove.rotation.set(0, Math.PI - st.h + 0.6, 0);
        return;
      }
      const first = st.owner === 'wait' || st.owner === 'pick';
      const t = bus.take(); if (!t) return; st.mouth = t.kind || t.id; tookAt = st.t;
      if (g.A && g.A.latch) g.A.latch();
      if (t !== item) return;
      st.owner = 'start'; st.ownT = 0; lying = false; if (first) { st.thefts++; bow(0); say(pick(words().hey), headOf(owner), 2.2); chaseSay = 3; }
      trail.length = 0; trail.push([player.x, player.y]);
    }

    // ---- whoever it is taken from: a breath of not believing it, then after him along the way he went. At his heels they
    // slow to a grab that finds air; left behind they jog, and further still they stop with their hands on their knees
    // The second time he runs off with it the street joins in: one more after him every couple of seconds, each on the way he went, strung out
    // behind her. He stops and they come up round him, on the far side of the lens; he barks and they answer; the glove gone, they go their ways
    // It grows: every theft brings more, and so does every GROW seconds he keeps it, up to the last of WAVES (she is the first of them). MOST of them
    // are after him in earnest; the rest are the crowd turned the same way (pack)
    const WAVES = g.touch ? [1, 3, 5] : [1, 3, 5, 7], GROW = 5; let kept = 0, herd = [], herdT = 0;
    const level = () => Math.min(WAVES.length, Math.max(1, st.thefts) + Math.floor(kept / GROW)), want = () => WAVES[level() - 1];
    const many = () => Math.min(WAVES[WAVES.length - 1], (st.owner === 'chase' || st.owner === 'start' || end ? 1 : 0) + band.length + herd.length);
    const MOST = g.touch ? 3 : 4, EVERY = 1.4; let band = [], joinT = 0;
    // (m along his way and out to a side: at his shoulder and behind him, in at the frame's edges. Ahead of him they had their backs to the lens,
    // and he seemed to be after them)
    const AFTER = camera.aspect < 1 ? [[0.3, 0.6], [0.1, 0.62], [-1, 0.8]] : [[0.3, 1.45], [0.1, 1.5], [-0.5, 1.2], [-0.95, 1.4], [-1.6, 1.1]];
    const bodyOf = r => ((/^.*?_\d\d/.exec((r && r.character) || '') || [''])[0]);
    // (nobody after him, or round him, in a body another of them has)
    const twin = r => { const b = bodyOf(r); return !b || b === bodyOf(owner.rig) || band.some(q => q.body === b); };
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
    function pack(dt, on) {
      if (on && !end && herd.length > WAVES[WAVES.length - 1] - 1 - MOST) { let b = -1, bd = -2; herd.forEach((h, i) => { const a = wayTo(h.p.x, h.p.y)[0]; if (a < bd) { bd = a; b = i; } }); if (b >= 0) { const h = herd.splice(b, 1)[0]; h.reg.goal.face = null; g.crowd.resume(h.p); } }
      const need = on || end ? Math.max(0, want() - 1 - MOST) : 0;
      if (herd.length < need && (herdT -= dt) < 0) {
        const reg = newReg(), p = g.crowd.enlist(q => { const d = Math.hypot(q.x - player.x, q.y - player.y); return d > 1 && d < 18 && Math.abs(q.z - player.z) < 0.5 && wayTo(q.x, q.y)[0] < 5; }, player.x, player.y, player.z, 0, reg, true);
        herdT = p ? 0.16 : 0.4; if (p) { reg.goal.x = p.x; reg.goal.y = p.y; herd.push({ p, reg, off: 0 }); }
      }
      herd = herd.filter((h, k) => {
        const p = h.p, G = h.reg.goal, d = Math.hypot(p.x - player.x, p.y - player.y); if (p.state !== 'reg') return false; if (end) return true;
        if (!(on || end) || d > 40) { h.off += dt; G.x = p.x; G.y = p.y; if (h.off > 0.4 + (k % 9) * 0.5 || d > 40) { G.face = null; g.crowd.resume(p); return false; } return true; }
        if (st.v > 0.8 && !end) { const q = back0(1.8 + k * 0.3), side = ((k * 2) % 5 - 2) * 0.66, sn = Math.sin(st.h), cs = Math.cos(st.h); G.x = q[0] + cs * side + sn * 0.7; G.y = q[1] - sn * side + cs * 0.7; G.face = null; }
        else { const a = view() + ((k * 0.618) % 1 - 0.5) * 2.7, r = 3 + (k % 4) * 0.6; G.x = player.x + Math.sin(a) * r; G.y = player.y + Math.cos(a) * r; G.face = Math.atan2(player.x - p.x, player.y - p.y); }
        const e = Math.hypot(G.x - p.x, G.y - p.y); G.pace = clamp(e * 1.6, 0.8, 6) / Math.max(0.6, p.speed); return true;
      });
    }
    // ---- the danger. One person in the picture, ahead of him, goes for him: for wind() seconds they get down with their arms out and step across into his way, as a
    // keeper does; then they run, low, at DASH m/s, for where he will be if he holds his way, and LEAP seconds before they are there it is settled which leap it is.
    // He is where they thought: they go down on him, both hands on him, and he is caught when they are (catches). He has turned: they go down full length past him (missed).
    // He gets out of it with the stick alone. Who goes is chosen by where they will be in the picture and not by where they are: he runs at them, and
    // whoever is at the side of it as they get down is out of it when they leap
    const HUNT = { wind: 0.8, least: 0.55, set: 0.12, creep: 1.7, down: [0.2, 0.14, 0.42], /* (m their hips sink as they get ready and as they run; and how high they are when they have him) */ bend: 3, chase: 0.9, fair: 1.5, /* (m between them as they go, if he has run on: from further his turn left them lunging at nothing, five metres off) */ dash: 6, leap: 0.3, reach: 0.5, hold: 0.8, turn: 16, first: 0.9, slow: 3, fast: 1.5, past: 0.75, near: 7.5, far: 7.8, learn: 7, wide: 0.95 }; let hunts = [], huntT = 0, tries = 0, wide = false;
    // (learn: until he has had it that many seconds they judge him badly, and go down wide m beside where he will be: nobody is caught before they have seen how it is done)
    const wind = () => Math.max(HUNT.least, HUNT.wind - 0.045 * Math.max(0, tries - 2)), going = h => /wind|dash|leap/.test(h.ph);
    const halfW = () => Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    const seen1 = (x, y, m = 0.94) => { inV.copy(W(x, y, player.z + 1)).applyMatrix4(camera.matrixWorldInverse); if (inV.z > -0.6) return false; inV.applyMatrix4(camera.projectionMatrix); return Math.abs(inV.x) < m && Math.abs(inV.y) < 1; };
    const prey = p => hunts.some(h => h.p === p);
    function letGo(h) { h.reg.goal.face = null; const p = h.p; p.wanted = false; if (h.from) h.from.push({ p, reg: h.reg, off: 0, n: h.n, body: h.body }); else g.crowd.resume(p); }
    // who: of those ahead or beside him, at a distance from which half a second and a dash meet him
    let onV = 0; // (his pace of the last third of a second: along a wall he starts and stops several times a second, and whoever was on the way to one who runs was sent off for one who stands, and the other way)
    const inReach = (x, y, z) => { const run = onV > 1.5, w = wayTo(x, y), D = Math.hypot(w[0], w[1]), a = w[0] - st.v * wind(), side = Math.max(0, Math.abs(w[1]) - HUNT.creep * wind() * 0.7); if (Math.abs(z - player.z) > 1 || !(run ? D > 5 && D < HUNT.far && a > HUNT.fair && side < (a + 2.2) * halfW() * (camera.aspect < 1 ? 1 : 0.6) : D > 1.8 && D < 7) || run && !seen1(x, y, camera.aspect < 1 ? 1.7 : 0.72)) return false; /* (a phone's picture is a third as wide: whoever is just beside it is in it a sixth of a second later, reframe) */ // (stood still, with a wall before him it may be, he is come at from wherever they are, and the lens comes round to them: reframe)

      const ax = player.x + Math.sin(st.h) * (run ? 2.5 : 0) - x, ay = player.y + Math.cos(st.h) * (run ? 2.5 : 0) - y, L = Math.hypot(ax, ay) || 1, k = Math.max(0, L - 1) / L; return clearWay(x, y, x + ax * k, y + ay * k, player.z); }; // (to a pace short of him: beside a post he was out of everybody's reach)
    // (nobody there: somebody further off comes running to where one would be)
    const taken = (want, near) => { const reg = newReg(), p = g.crowd.enlist(want, player.x + Math.sin(st.h) * near, player.y + Math.cos(st.h) * near, player.z, 0, reg, true); if (!p) return null; p.wanted = true; /* (a whole person from here on, however far off: people.js. As their far copy they could not go for him, and on a phone nobody did for ten seconds) */ reg.goal.x = p.x; reg.goal.y = p.y; return { p, reg, t: 0, vx: 0, vy: 0, least: 9 }; };
    function hunter() {
      return taken(q => inReach(q.rx ?? q.x, q.ry ?? q.y, q.z) && !!rigOf(q), HUNT.near);
    }
    // (and two more on their way to where one would be, before they are wanted: asked for when they were, they took a second and a half to come, and he ran down an empty road)
    function comer() {
      const h = taken(q => { const w = wayTo(q.x, q.y), D = Math.hypot(w[0], w[1]); return D > 5 && D < 28 && (onV < 1.5 || w[0] > 7.5 && Math.abs(w[1]) < w[0] * (wide ? 2 : 0.8)) && Math.abs(q.z - player.z) < 0.4 + D * 0.1; }, 12); /* (a street here climbs one in ten) */ wide = !h; if (h) h.ph = 'come'; return h; // (from before him, so that they come at him and are not seen to run off; from the side if there is nobody)
    }
    // (he has run where nobody is: one of the crowd nobody sees comes from out of the picture, round behind him, or far up the street he runs along)
    let aloneT = 0; function brought() {
      const out1 = Math.atan(halfW()) + 0.12; // (just out of the picture)
      for (const [a, m] of [[2.2, 9], [-2.2, 9], [Math.PI, 9], [2.7, 13], [-2.7, 13], [1.7, 7], [-1.7, 7], [out1 + 0.15, 9], [-out1 - 0.15, 9], [out1, 20], [-out1, 20], [0.25, 26], [-0.25, 26]]) { const x = player.x + Math.sin(camYaw + a) * m, y = player.y + Math.cos(camYaw + a) * m, w = nav.walk(x, y, player.z, true); if (!w.ok || Math.abs(w.z - player.z) > 0.4 + m * 0.1 || m < 25 && seen1(x, y, 1.1) || onV > 1.5 && Math.abs(a) > 1.5) continue;
        const reg = newReg(), p = g.crowd.enlist(q => Math.hypot(q.x - player.x, q.y - player.y) > 30, x, y, w.z, 0, reg); if (!p) return null; p.wanted = true; p.rx = null; reg.goal.x = p.x; reg.goal.y = p.y; st.brought = (st.brought || 0) + 1; return { p, reg, t: 0, vx: 0, vy: 0, least: 9, ph: 'come' }; }
      return null;
    }
    const headBone = p => { const r = rigOf(p), b = r && r.stance && r.stance.bones.Head; if (!b) return [p.x, p.y, (p.z ?? player.z) + 1.9]; b.getWorldPosition(hv); return [hv.x, -hv.z, hv.y + 0.28]; };
    const winds = h => { h.ph = 'wind'; h.t = 0; h.W = wind(); h.h0 = st.h; st.lunges = (st.lunges || 0) + 1; tries++; huntT = mix(HUNT.slow, HUNT.fast, clamp(tries / 10, 0, 1)); h.sex = sexOf((rigOf(h.p) || {}).character); h.rig = () => rigOf(h.p); say(pick(words().go), () => headBone(h.p), 1); sayBig = true; };
    const put = (p, x, y) => { p.x = p.rx = x; p.y = p.ry = y; };
    function hunt(dt, on) {
      if (!on && !end && lying && intro >= SWING) { if ((comeT -= dt) < 0 && hunts.length < 2) { comeT = 0.3; const h = comer(); if (h) hunts.push(h); } const q = glove.userData, a = Math.atan2(q.x - player.x, q.y - player.y); hunts = hunts.filter((h, i) => { const s = i ? 1.4 : -1.4, G = h.reg.goal; if (h.p.state !== 'reg') return false; G.x = q.x + Math.sin(a) * 11 + Math.cos(a) * s; G.y = q.y + Math.cos(a) * 11 - Math.sin(a) * s; G.pace = 2.2 / Math.max(0.6, h.p.speed); return true; }); huntT = HUNT.first; tries = 0; return; } // (somebody is crossing there as he takes it: nobody goes for him from an empty road)
      if (!on || end) { if (!end) ground.on = false; if (end) hunts = hunts.filter(h => { if (h === end.by) return true; if (h.ph !== 'fall') { letGo(h); return false; } if (body.of(h.who)) { h.reg.goal.x = h.p.x; h.reg.goal.y = h.p.y; return true; } letGo(h); return false; }); else { for (const h of hunts) letGo(h); hunts = []; huntT = HUNT.first; tries = 0; } if (end) holding(dt); return; }
      onV += (st.v - onV) * ease(3, dt);
      huntT -= dt; comeT -= dt; fell += ((huntT < 0.5 || eyed() ? 1 : 0) - fell) * ease(5, dt); // (those after him drop back before somebody goes for him: at his shoulder they filled a quarter of the picture, with the one to look at behind them)
      if (huntT < 0 && hunts.filter(going).length < (tries >= 6 ? 2 : 1)) { const h = hunter(); if (h) { hunts.push(h); winds(h); } }
      if (comeT < 0 && hunts.filter(h => h.ph === 'come').length < 4) { const h = comer(); comeT = 0.12; if (h) hunts.push(h); aloneT = h || hunts.some(o => going(o) || o.ph === 'come' && Math.hypot(o.p.x - player.x, o.p.y - player.y) < 14) ? 0 : aloneT + 0.12; if (aloneT > 0.4) { aloneT = 0; const q = brought(); if (q) hunts.push(q); } }
      hunts = hunts.filter(h => {
        const p = h.p, G = h.reg.goal; h.t += dt; if (p.state !== 'reg') return false; const dx = player.x - p.x, dy = player.y - p.y, d = Math.hypot(dx, dy) || 1e-3;
        // (when he will be nearest to them as both are going, and how near)
        const run1 = h.ph === 'dash', rx = st.vx - (run1 ? h.ux * HUNT.dash : h.vx), ry = st.vy - (run1 ? h.uy * HUNT.dash : h.vy), tc = -(dx * rx + dy * ry) / (rx * rx + ry * ry || 1), by = Math.hypot(dx + rx * Math.max(0, tc), dy + ry * Math.max(0, tc));
        if (h.ph === 'fall') { h.least = Math.min(h.least, d); if (!h.gone && (d > h.least + 0.05 || h.t > 0.6)) { h.gone = true; h.t = 0; passed(h); } G.x = p.x; G.y = p.y; G.face = null; if (body.of(h.who)) return true; letGo(h); return false; }
        if (h.ph === 'come') { // (to a place before him, in the picture; not wanted yet, further off, and there they wait for him)
          if (huntT < 0 && !hunts.some(going) && inReach(p.x, p.y, p.z) && !!rigOf(p)) { winds(h); return true; } if (h.t > 12 || wayTo(p.x, p.y)[0] < (onV > 1.5 ? 4.5 : -40)) { letGo(h); return false; }
          let busy = hunts.some(going), a = onV > 1.5 ? 6.4 + 5 * clamp(huntT, busy ? 1.4 : 0, 3) : 3.5, s = (busy ? 2.6 : 1) * (h.lane = h.lane ?? (hunts.some(o => o !== h && o.ph === 'come' && o.lane > 0) ? -1 : 1)) * (camera.aspect < 1 ? 0.7 : 1.3), lim = Math.atan(halfW()) * 0.6, way = camYaw + clamp(ang(st.h - camYaw), -lim, lim), x = player.x + Math.sin(way) * a + Math.cos(way) * s, y = player.y + Math.cos(way) * a - Math.sin(way) * s, e = Math.hypot(x - p.x, y - p.y); if (onV <= 1.5) { const m = h.barred > 0.5 ? st.h + Math.PI + (h.lane > 0 ? 0.35 : -0.35) * (Math.floor(h.barred) % 3) : Math.atan2(-dx, -dy); x = player.x + Math.sin(m) * 3.2; y = player.y + Math.cos(m) * 3.2; e = Math.hypot(x - p.x, y - p.y); h.barred = e < 0.6 ? (h.barred || 0) + dt : h.barred || 0; } /* (stood still: straight to him; and with a wall or a post between, round to the way he came in by, which is open) */ /* (ahead of him, and in the picture: in a turn the two part, and a phone's is narrow) */ G.x = x; G.y = y; G.face = Math.atan2(dx, dy); G.pace = Math.min((x - p.x) * dx + (y - p.y) * dy > 0 ? 5.2 : 1.2, e * 2.5) / Math.max(0.6, p.speed); if (e < 1) p.h += ang(G.face - p.h) * ease(9, dt); look(p, 1); return true; // (never run off from him: he comes to where they are)
        }
        if (h.ph === 'wind') {
          G.face = Math.atan2(dx, dy); p.h += ang(G.face - p.h) * ease(22, dt); look(p, 1);
          // (across, into his way: he runs along st.h, and they stand w[1] to the right of it)
          { const w = wayTo(p.x, p.y), run = onV > 1.5, k = run ? clamp(-w[1] * 2.5, -HUNT.creep, HUNT.creep) : 0, f = run || d < 2.4 ? 0 : 1; G.x = p.x + (Math.cos(st.h) * k + dx / d * f) * 0.5; G.y = p.y + (-Math.sin(st.h) * k + dy / d * f) * 0.5; G.pace = Math.max(0.01, Math.hypot(k, f)) / Math.max(0.6, p.speed); }
          if (h.t < 0.3 && h.t > 0.22 && onV > 1.5 && !seen1(p.x, p.y, 1)) { st.shied = (st.shied || 0) + 1; huntT = Math.min(huntT, 0.3); letGo(h); return false; }
          if (seen1(p.x, p.y, 1)) h.seenT = (h.seenT || 0) + dt; h.from0 = d; if (!h.quick && h.t > 0.2 && Math.abs(ang(st.h - h.h0)) > 0.7) { h.quick = true; h.W = Math.min(h.W, Math.max(HUNT.least, h.t + 0.1)); } /* (he has turned out of it already: they go now or not at all, and it is close) */ if (h.t < h.W - HUNT.set) { h.ax = st.vx; h.ay = st.vy; } if (h.t < h.W) return true; // (his way as it was a blink before they go: a body going down for a leap has chosen already)
          // (where he will be: the first moment at which a dash from here meets his way as it is now)
          let T = 0; for (; T < 1.1; T += 0.02) if (Math.hypot(dx + h.ax * T, dy + h.ay * T) <= HUNT.dash * Math.max(0, T - 0.07) + 0.4) break;
          let ax = dx + h.ax * T, ay = dy + h.ay * T, L = Math.hypot(ax, ay) || 1; if (kept < HUNT.learn) { const s = (ax * dy - ay * dx > 0 ? 1 : -1) * HUNT.wide / L, x = ax; ax += ay * s; ay -= x * s; L = Math.hypot(ax, ay) || 1; } h.ux = ax / L; h.uy = ay / L; h.ph = 'dash'; h.t = 0; h.T = T;
        }
        h.least = Math.min(h.least, d);
        if (h.ph === 'dash') {
          const L = Math.max(0, h.T - h.t), to = Math.atan2(dx + st.vx * L * 0.6, dy + st.vy * L * 0.6), a = Math.atan2(h.ux, h.uy), m = HUNT.bend * clamp(0.35 + (tries - 1) * 0.11, 0, 1) * dt, b = a + clamp(ang(to - a), -m, m), v = HUNT.dash * Math.min(1, 0.35 + h.t / 0.2); h.ux = Math.sin(b); h.uy = Math.cos(b); h.vx = h.ux * v; h.vy = h.uy * v; // (a running body can bend its way so much and no more: a real turn is out of its reach. The first few hardly do)
          if (h.t > 0.05 && (tc < HUNT.leap || h.t > HUNT.chase)) { /* (not there yet, they run on after him, and go down at his heels) */ if (kept < HUNT.learn) { const m = Math.hypot(rx, ry) || 1, side = (dx * ry - dy * rx) / m, o = (side < 0 ? 1 : -1) * Math.max(0, HUNT.wide - Math.abs(side)) / Math.max(0.12, tc), q = Math.min(1, 5 / (Math.abs(o) || 1)) * o / HUNT.dash, x = h.ux; h.ux += -h.uy * q; h.uy += x * q; const n = Math.hypot(h.ux, h.uy); h.ux /= n; h.uy /= n; h.vx = h.ux * v; h.vy = h.uy * v; dives(h); } else if (tc > 0 && tc < HUNT.leap + 0.1 && by < HUNT.reach) { h.ph = 'leap'; h.t = 0; } else dives(h); }
          if (h.ph === 'fall') return true;
        }
        if (h.ph === 'leap') { survey(160); // (down on him: to a hand's reach of his middle, on the side they come from, with what a leaping body can still give; he is out of it if that is not enough)
          const left = Math.max(0.05, HUNT.leap - h.t), wx = st.vx + (dx - dx / d * (HUNT.hold - (h.short || 0))) / left, wy = st.vy + (dy - dy / d * (HUNT.hold - (h.short || 0))) / left, ex = wx - h.vx, ey = wy - h.vy, e = Math.hypot(ex, ey) || 1, m = Math.min(e, HUNT.turn * dt); h.vx += ex / e * m; h.vy += ey / e * m;
          if (d < HUNT.hold + 0.08 && h.t > HUNT.leap * 0.8 && (h.far ?? 9) < 0.03 && Math.abs(ang(Math.atan2(dx, dy) - p.h)) < 0.35) { catches(h); return true; }
          if (h.t > 0.1 && tc <= 0 && d > HUNT.hold + 0.3 || h.t > 0.75) { dives(h); if (h.ph === 'fall') return true; }
        }
        const k = h.ph === 'past' ? Math.max(0, 1 - h.t / HUNT.past) : 1, v = Math.hypot(h.vx, h.vy) * k; G.face = null; G.x = p.x + h.vx * k * 0.5; G.y = p.y + h.vy * k * 0.5; if (h.ph === 'leap') p.h += ang(Math.atan2(dx, dy) - p.h) * ease(16, dt); else p.h = Math.atan2(h.vx, h.vy); /* (they come round to him as they go down: with him across their way they knelt with their back to him) */ G.pace = Math.max(0.01, v) / Math.max(0.6, p.speed);
        if (h.ph === 'past' && k <= 0) { letGo(h); return false; }
        return true;
      });
    }
    // (it goes past him: down full length, at the speed they had, h.vx, h.vy, m/s; with nobody free to fall for them, some steps on)
    const NEAR = { by: 2.3, slow: 0.2, rate: 0.3 }; let lensIn = false, slowT = 0, nearK = 0, fell = 0, taught = false, comeT = 0;
    function dives(h) {
      h.t = 0; ground.on = false; const who = whoOf(h.p); if (body && who.rig && body.fall(who, { v: [h.vx, h.vy], dive: true, look: () => [player.x, player.y, player.z + 0.3], mass: 65 })) { h.ph = 'fall'; h.who = who; h.first = true; } else { h.ph = 'past'; h.gone = true; passed(h); }
    }
    function passed(h) {
      st.missed = (st.missed || 0) + 1; st.close = h.least; (st.passes = st.passes || []).push(+h.least.toFixed(2)); taught = true;
      if (h.least < NEAR.by) { slowT = NEAR.slow; nearK = 1; st.near = (st.near || 0) + 1; if (g.A) { if (g.A.sfx) g.A.sfx('dog-by'); if (g.A.woof) g.A.woof(0.5, true); } } // (close: the world holds its breath, the hands go by, and he lets out a sound)
    }
    // (their body, when it is past their feet: body.js. One record a person, for as long as they are down)
    let body = null; const whoOf = p => ({ rig: rigOf(p), at: () => ({ x: p.rx ?? p.x, y: p.ry ?? p.y, z: p.rz ?? p.z, h: p.h }), put: (x, y, h) => { p.x = p.rx = x; p.y = p.ry = y; p.h = h; } });
    const down = p => hunts.some(h => h.p === p && h.ph === 'fall');
    async function bodies() { // (behind the loader: whoever of the cast is here is measured, and one fall gone through)
      if (!window.OEBody) return; const b = OEBody.create({ THREE, max: g.touch ? 1 : 2, floor: (x, y, z) => { const f = nav.floorAt(x, y, z + 0.5); return f ? f.z : null; },
        near: (x, y, r, put) => { // (what a faller comes up against: him, those about, the posts and the cars)
          put.round(player, player.x, player.y, player.z, 0.13, 0.4, st.vx, st.vy, 8); const one = (q, z) => { const a = q.rx ?? q.x, b = q.ry ?? q.y; if (Math.abs(a - x) < r + 0.2 && Math.abs(b - y) < r + 0.2 && !down(q)) put.round(q, a, b, z, 0.2, 1.65, q.vx || 0, q.vy || 0, 65); };
          for (const q of g.crowd.P.slice(0, g.crowd.active)) one(q, q.z); if (owner) one(owner, owner.z);
          if (posts.near) posts.near(x, y, r, q => { if (!q.soft) put.round(q, q.x, q.y, q.z, q.r, 4); }); for (const c of g.boxes(x, y)) if (c.hl) put.box(c.ref, c.x, c.y, c.z, c.h, c.hl, c.hw, c.top || 1.5);
        },
        hit: (who, vx, vy) => { if (who !== player) return; const v = Math.hypot(vx, vy), k = v > 1.5 ? 1.5 / v : 1; st.vx += vx * k; st.vy += vy * k; st.shoved = (st.shoved || 0) + 1; } }); /* (m/s: a slider brushes him, and does not send him off) */ await b.load(); const had = new Set(); let one = null;
      for (const p of g.crowd.P.slice(0, g.crowd.active)) { const u = rigOf(p); if (!u || had.has(u.character)) continue; had.add(u.character); b.build(u); one = one || p; } if (one) b.warm(whoOf(one)); body = b;
      // (and whoever may yet come near: 5 to 18 ms each, in the picture's own second otherwise)
      for (const u of g.figures()) if (!had.has(u.character)) { had.add(u.character); b.build(u); await wait(0); } st.bodies = had.size;
    }
    // ---- where the picture is taken. The lens and the rows were fitted to wherever he was caught, and in a corner nothing fits: the lens went up over him, a post stood
    // in the print, and somebody was given a place in a wall. So the ground about him is gone over, from where he is outwards as a body goes (survey, some of it a frame
    // from the leap on), and of the places near him the one is taken with room for a low lens, for them and for the rows (roomFor). If that is not where he
    // stands, they are there when the flash is over
    const CELL = 0.5, HALF = 25, SIDE = HALF * 2 + 1, ground = { on: false, x: 0, y: 0, z: new Float32Array(SIDE * SIDE), is: new Uint8Array(SIDE * SIDE), q: [], posts: [], cars: [] }; // (is: 0 not come to, 1 free, 2 not)
    const carAt = (x, y, m) => ground.cars.some(q => { if (!q.hl) return false; const a = x - q.x, b = y - q.y, hs = Math.sin(q.h), hc = Math.cos(q.h); return Math.abs(a * hs + b * hc) < q.hl + m && Math.abs(a * hc - b * hs) < q.hw + m; });
    function survey(steps) {
      const G = ground; if (!G.on) { G.on = true; G.x = player.x; G.y = player.y; G.is.fill(0); G.q.length = G.posts.length = 0; const c = HALF * SIDE + HALF; G.is[c] = 1; G.z[c] = player.z; G.q.push(c); G.at = 0; G.cars = g.boxes(player.x, player.y, 16).slice(); if (posts.near) posts.near(player.x, player.y, 16, q => { if (!q.soft && q.kind !== 'npc' && q.kind !== 'story') G.posts.push([q.x, q.y, q.r]); }, player.z); }
      for (; steps > 0 && G.at < G.q.length; steps--) {
        const c = G.q[G.at++], i = c % SIDE, j = (c - i) / SIDE, x = G.x + (i - HALF) * CELL, y = G.y + (j - HALF) * CELL, z = G.z[c];
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const i1 = i + a, j1 = j + b, n = j1 * SIDE + i1; if (i1 < 0 || j1 < 0 || i1 >= SIDE || j1 >= SIDE || G.is[n]) continue;
          const X = G.x + (i1 - HALF) * CELL, Y = G.y + (j1 - HALF) * CELL, w = nav.walk(X, Y, z, true); if (!w.ok || Math.abs(w.z - z) > 0.22) { if (!w.ok) G.is[n] = 2; continue; }
          const m = nav.slide(x, y, z, a * CELL, b * CELL); if (Math.hypot(m.x - X, m.y - Y) > 0.12) { if (G.posts.every(q => Math.hypot(q[0] - X, q[1] - Y) > q[2] + 0.35) && !carAt(X, Y, 0.3)) continue; G.is[n] = 2; continue; }
          G.is[n] = 1; G.z[n] = w.z; G.q.push(n);
        }
      }
      return G.at >= G.q.length;
    }
    const cellAt = (x, y) => { const i = Math.round((x - ground.x) / CELL) + HALF, j = Math.round((y - ground.y) / CELL) + HALF; return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? -1 : j * SIDE + i; };
    const free = (x, y) => { const c = cellAt(x, y); return c >= 0 && ground.is[c] === 1; };
    const stand = (x, y) => { const c = cellAt(x, y); if (c < 0 || ground.is[c] !== 1) return false; const i = c % SIDE, X = ground.x + (i - HALF) * CELL, Y = ground.y + ((c - i) / SIDE - HALF) * CELL, m = nav.slide(X, Y, ground.z[c], x - X, y - Y); return Math.hypot(m.x - x, m.y - y) < 0.04 && nav.walk(x, y, ground.z[c], true).ok; }; // (free to the body's width, and not only the half metre it is in)
    // (a place of the picture: free, and no post between it and the lens)
    const spot = (x, y) => { if (!stand(x, y)) return false; const cx = player.x - Math.sin(end.yaw) * SHOT.back, cy = player.y - Math.cos(end.yaw) * SHOT.back, a = x - cx, b = y - cy, L = Math.hypot(a, b) || 1; return ground.posts.every(q => { const u = ((q[0] - cx) * a + (q[1] - cy) * b) / L; return u < 0.05 || u > L || Math.abs((q[0] - cx) * b - (q[1] - cy) * a) / L > q[2] + 0.2 * u / L; }); };
    // (a lens over there, looking along yaw at somebody at x, y: what of its way back, its rows and its view is not free. fit: 0 all of it is)
    function unfit(x, y, yaw) {
      const s = Math.sin(yaw), c = Math.cos(yaw), slim = camera.aspect < 1, half = Math.tan((slim ? SHOT.tall : SHOT.fov) * Math.PI / 360) * camera.aspect; let m = 0;
      for (const b of [0.6, 1.1, SHOT.back + 0.35]) if (!free(x - s * b, y - c * b)) m += 12;
      if (!free(x + s * 0.8, y + c * 0.8)) m += 12;
      for (const z of [0.6, 1.3, 2, 2.8, 3.6]) for (let u = -0.85; u < 0.9; u += 0.425) { const l = u * half * (SHOT.back + z); if (!free(x + s * z + c * l, y + c * z - s * l)) m += z < 2.5 ? 0.7 : 0.35; }
      for (const q of ground.posts) { const a = q[0] - x + s * SHOT.back, b = q[1] - y + c * SHOT.back, d = a * s + b * c, l = Math.abs(a * c - b * s) - q[2]; if (d > -0.1 && d < SHOT.back + 4.4 && l < half * d + 0.12) m += 8; }
      return m;
    }
    function roomFor(a) {
      let best = 1e9, x = player.x, y = player.y, yaw = a; const x0 = x, y0 = y, side = 0.38;
      for (const o of [side, -side, side - 0.25, 0.25 - side, side + 0.3, -side - 0.3]) { const c = unfit(x0, y0, ang(a + o)) + Math.abs(Math.abs(o) - side) * 2 + Math.abs(ang(a + o - camYaw)) * 0.4; if (c < best) { best = c; yaw = ang(a + o); } }
      if (best > 3) for (let j = -16; j <= 16; j += 2) for (let i = -16; i <= 16; i += 2) {
        const X = x0 + i * CELL, Y = y0 + j * CELL, d = Math.hypot(i, j) * CELL; if (d < 0.6 || d > 8 || !free(X, Y)) continue;
        for (let k = 0; k < 16; k++) { const w = ang(camYaw + k * Math.PI / 8), c = 1.5 + d * 0.35 + unfit(X, Y, w); if (c < best) { best = c; x = X; y = Y; yaw = w; } }
      }
      return { x, y, z: ground.z[cellAt(x, y)] || player.z, yaw, fit: best, moved: Math.hypot(x - x0, y - y0) };
    }
    // (settled once, half a second after the catch: that much is seen where it happened, and less of it when the lens is boxed in there)
    function placed() {
      const h = end.by, q = roomFor(h.a); end.placed = q; end.yaw = q.yaw; st.placed = { fit: +q.fit.toFixed(1), moved: +q.moved.toFixed(1), cells: ground.q.length };
      if (q.moved < 0.3 && Math.abs(ang(q.yaw - camYaw - turned)) < 1.4) { camYaw = g.cam.yaw = handYaw = ang(camYaw + turned); turned = 0; return; } // (further round than that the lens went behind whoever has him, and they hid him on the way: it is cut to there)
      player.x = q.x; player.y = q.y; player.z = q.z; st.vx = st.vy = 0; st.h = ang(q.yaw + Math.PI - 0.3); h.a = ang(q.yaw + 0.38 * (Math.random() < 0.5 ? 1 : -1)); h.face = ang(h.a + Math.PI); h.p.z = q.z; put(h.p, q.x + Math.sin(h.a) * h.d, q.y + Math.cos(h.a) * h.d);
      camYaw = g.cam.yaw = handYaw = q.yaw; facing = { yaw: q.yaw, s: 1 }; shotK = 1; frontK = 1; camAt = null; turned = off = aimK = fell = nearK = 0; fov = camera.aspect < 1 ? SHOT.tall : SHOT.fov; trail.length = 0; trail.push([q.x, q.y]);
      flash(0.75, 0.4); if (g.A && g.A.shutter) g.A.shutter();
    }
    function catches(h) {
      st.how = { dash: +h.t.toFixed(2), of: +h.T.toFixed(2), v: +st.v.toFixed(1), turned: +ang(Math.atan2(h.ax, h.ay) - st.h).toFixed(2), others: hunts.filter(o => o !== h && (o.ph === 'wind' || o.ph === 'dash')).length, seen: +(h.seenT || 0).toFixed(2), tries, from: +(h.from0 ?? 0).toFixed(1) }; // (for the check: how it came to it)
      // (one body from here on: 65 kg and 8, at the speed the two of them come to)
      const p = h.p, a = Math.atan2(p.x - player.x, p.y - player.y), M = 65 / 73; st.vx = st.vx * (1 - M) + h.vx * M * 0.6; st.vy = st.vy * (1 - M) + h.vy * M * 0.6; h.ph = 'hold'; h.t = 0; h.a = a; mayTouch.push({ p, bones: ['L_Hand', 'L_Forearm', 'R_Hand', 'R_Forearm'] }); h.d = Math.hypot(p.x - player.x, p.y - player.y);
      st.by = h; g.stage.classList.add('dog-end'); end = { t: 0, T: 0, n: st.missed || 0, by: h, yaw: camYaw }; st.ended = (st.ended || 0) + 1; st.caughtAt = kept; slowT = 0.3; say(pick(words().got), () => headBone(p), 1.6);
    }
    // (whoever has him goes where he goes, at arm's length, and does not let go before the picture)
    function holding(dt) {
      const h = end.by, p = h && h.p; if (!p) return;
      if (!end.at) for (const q of [...band, ...herd]) { q.reg.goal.x = q.p.x; q.reg.goal.y = q.p.y; }
      if (!p || h.ph !== 'hold' || p.state !== 'reg') return; h.t += dt; end.T += dt; if (!end.placed) { const done = survey(240); if (done && end.T > (lensIn ? 0.15 : 0.5) || end.T > 0.9) end.due = true; } h.d += (HUNT.hold - (h.short || 0) - h.d) * ease(16, dt); put(p, player.x + Math.sin(h.a) * h.d, player.y + Math.cos(h.a) * h.d); const G = h.reg.goal; G.x = p.x; G.y = p.y; G.face = null; p.h += ang(h.a + Math.PI - p.h) * ease(14, dt); h.face = p.h = h.face != null ? h.face + ang(h.a + Math.PI - h.face) * ease(14, dt) : p.h; }
    // (nobody of them in anybody: two nearer than a body's width are put apart, a little each frame; the crowd's own keeping apart leaves whoever is lent alone)
    const crew = []; function apart(dt) {
      crew.length = 0; for (const b of band) crew.push(b.p); for (const h of herd) crew.push(h.p);
      const R = 0.7, k = Math.min(1, dt * 14), n = crew.length; for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) { const a = crew[i], b = j < n ? crew[j] : owner; if (!b) continue; let dx = b.x - a.x, dy = b.y - a.y; const d2 = dx * dx + dy * dy; if (d2 >= R * R) continue; let d = Math.sqrt(d2); if (d < 1e-3) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } const f = (R - Math.min(d, R)) * 0.5 * k / d; a.x -= dx * f; a.y -= dy * f; if (j < n) { b.x += dx * f; b.y += dy * f; } }
    }
    // ---- the end: they have all caught him. He stands, they close round him with their hands out, she has her glove, somebody has a camera
    // up, and the picture stands on the screen with how many ran
    // The picture is staged: from the moment he is caught each of them runs to a place in it and strikes a pose there; it is taken when they stand
    // and the last one is still on the way. A pose: [the back bent to him, the arms up from hanging, the forearms bent, the head up] (rad; the head is held up to him by the look, people.js)
    const POSES = { knees: [1.2, 1.2, 0.1, 0.95], reach: [0.85, 1.75, 0.1, 0.55], laugh: [0.6, 0.95, 1.5, -0.1], wow: [-0.05, 2.25, 1.7, 0], up: [-0.08, 2.75, 0.15, 0.1], wind: [0.7, 2.35, 0.1, 0.6], grab: [1.2, 2.5, -0.2, 0.9] };
    const CASTING = [['down'], ['down', 'knees', 'reach', 'down', 'laugh', 'knees'], ['wow', 'Photo', 'laugh', 'wow', 'up', 'laugh'], ['up', 'wow', 'up', 'Photo']];
    const posed = [], unseen = [];
    // (whoever has no place in it and strays before the lens is not drawn: it does not fade there, or those posing would too; nor, in the picture itself, whoever walks through the front of it)
    // (and nobody on their way to it, nor she, runs through between the lens and the two of them: a pair of legs filled a phone's picture at the very moment)
    function clearLens(who) {
      const cx = camera.position.x, cy = -camera.position.z, dx = player.x - cx, dy = player.y - cy, L = Math.hypot(dx, dy) || 1, hide = (x, y, u) => { const a = x - cx, b = y - cy, f = (a * dx + b * dy) / L; if (f > -0.4 && f < L - 0.3 && Math.abs(a * dy - b * dx) / L < 0.55 + 0.5 * Math.max(0, f) && u && u.root.visible) { u.root.visible = false; unseen.push(u); } };
      for (const p of g.crowd.P.slice(0, g.crowd.active)) { const x = p.rx ?? p.x, y = p.ry ?? p.y; if (p !== who && Math.abs(x - cx) < 5 && Math.abs(y - cy) < 5) hide(x, y, rigOf(p)); } if (owner) hide(owner.x, owner.y, owner.rig);
    }
    function clearFront() {
      const mine = new Set([...end.at.keys()].map(q => q.p)), sx = Math.sin(end.yaw), sy = Math.cos(end.yaw);
      for (const p of g.crowd.P.slice(0, g.crowd.active)) { const x = p.rx ?? p.x, y = p.ry ?? p.y; if (Math.abs(x - player.x) > 4 || Math.abs(y - player.y) > 4 || mine.has(p)) continue; const z = (x - player.x) * sx + (y - player.y) * sy, u = rigOf(p); // (lent or not)
        if (z < (end.take ? 2.2 : 0.75) && u && u.root.visible) { u.root.visible = false; unseen.push(u); } }
    }
    function stage() {
      const slim = camera.aspect < 1, half = Math.tan((slim ? SHOT.tall : SHOT.fov) * Math.PI / 360) * camera.aspect, sx = Math.sin(end.yaw), sy = Math.cos(end.yaw), S = [];
      // (and whoever was standing about there is in it as well, though not of those who ran: left out they stood in it with their arms hanging)
      end.more = end.by && end.by.p.state === 'reg' ? [end.by] : []; for (let i = band.length + herd.length; i < (slim ? 15 : 33); i++) { const reg = newReg(), p = g.crowd.enlist(q => Math.hypot(q.x - player.x, q.y - player.y) < 11 && Math.abs(q.z - player.z) < 0.5, player.x, player.y, player.z, 0, reg, true); if (!p) break; reg.goal.x = p.x; reg.goal.y = p.y; end.more.push({ p, reg, off: 0 }); }
      const all = [...band, ...herd, ...end.more];
      const her = [slim ? 0.56 : 0.86, 1.5]; for (const q of [her, [-her[0], her[1]], [her[0] * 0.8, 1.1], [-her[0] * 0.8, 1.1], [her[0], 2.3], [-her[0], 2.3]]) if (spot(player.x + sy * q[0] + sx * q[1], player.y - sx * q[0] + sy * q[1])) { her[0] = q[0]; her[1] = q[1]; break; } end.her = [player.x + sy * her[0] + sx * her[1], player.y - sx * her[0] + sy * her[1]];
      // (outrun, she is still down the street, and there is no picture without her: unseen, she comes in from beside it)
      if (Math.hypot(owner.x - end.her[0], owner.y - end.her[1]) > 6) { inV.copy(W(owner.x, owner.y, owner.z + 1)).project(camera); const out = Math.abs(inV.x) > 1.1 || inV.z > 1 || Math.hypot(owner.x - player.x, owner.y - player.y) > 25;
        if (out) for (const [a, b] of [[4.5, 1.2], [-4.5, 1.2], [3.2, 0.4], [-3.2, 0.4]]) { const x = player.x + sy * a + sx * b, y = player.y - sx * a + sy * b, w = nav.walk(x, y, player.z, true); if (w.ok && free(x, y)) { owner.x = x; owner.y = y; owner.z = w.z; owner.to = null; break; } } }
      // (places by where a head comes in the picture, x a metre from the lens: the first two rows low, the rest on their feet and each row in the gaps
      // of the one before it, so that what is hidden of them is their coats)
      const HX = her[0] / (SHOT.back + her[1]);
      for (let r = 0; S.length < all.length && r < 8; r++) { const z = [0.5, 1.15, 1.9][r] ?? 1.9 + (r - 2) * 0.75, D = SHOT.back + z, first = r === 0 ? (slim ? 0.28 : 0.36) : r === 1 ? (slim ? 0.1 : 0.17) : (r % 2 ? 0 : 0.115) + (r > 3 ? 0.06 : 0), step = r === 0 ? 0.38 : r === 1 ? (slim ? 1 : 0.35) : 0.23;
        for (let i = 0; first + i * step < half * 0.95; i++) for (const s of first + i * step ? [-1, 1] : [1]) { const u = s * (first + i * step); if (r > (slim ? 1 : 0) && Math.abs(u - HX) < 0.1) continue; if (S.length < all.length && (r === 0 && !S.length || spot(player.x + sy * u * D + sx * z, player.y - sx * u * D + sy * z))) S.push([u * D, z, r]); } } // (nobody has a place whose body is not on free ground)
      end.at = new Map(); const left = all.slice(), worn = new Map(), faceOf = q => { const u = rigOf(q.p); return u ? u.character : ''; }; // (nobody twice at the front)
      if (end.by && S.length) { const x = end.by.p.x - player.x, y = end.by.p.y - player.y; if (S[1] && (x * sy - y * sx) * S[1][0] > 0 && S[1][2] === 0) S[1] = S[0]; S[0] = [x * sy - y * sx, x * sx + y * sy, 0]; if (slim && S[1]) { const u = -Math.sign(S[0][0] || 1) * 0.6; if (spot(player.x + sy * u + sx * 1.05, player.y - sx * u + sy * 1.05)) S[1] = [u, 1.05, 1]; else S.splice(1, 1); } } /* (a phone's front row has room for one: whoever was sent there as well never got down) */ // (whoever has him: where they are. Sent to a place of the picture's own they ran through him to it)
      S.forEach(([x, z, r], k) => { const X = player.x + sy * x + sx * z, Y = player.y - sx * x + sy * z; let b = 0, bd = 1e9; if (!k && end.by && left.includes(end.by)) b = left.indexOf(end.by); else left.forEach((q, i) => { const d = Math.hypot(q.p.x - X, q.p.y - Y) + (r > 2 ? 0 : (faceOf(q) ? 0 : 6) + (worn.get(faceOf(q)) || 0) * 5); if (d < bd) { bd = d; b = i; } }); const q = left.splice(b, 1)[0], C = CASTING[slim && r === 1 ? 0 : Math.min(r, 3)]; if (q) worn.set(faceOf(q), (worn.get(faceOf(q)) || 0) + 1); if (q) end.at.set(q, { x: X, y: Y, z0: z, r, does: C[k % C.length], k, there: 0 }); });
      const last = [...end.at.values()].filter(s => s.r === 1).pop(); if (last && last !== end.at.get(end.by) && !slim) { last.late = true; const o = Math.sign((last.x - player.x) * sy - (last.y - player.y) * sx) || 1; last.from = [last.x + sy * o * 2.4, last.y - sx * o * 2.4]; if (!stand(...last.from)) last.late = false; }
      end.whole = Math.min(all.length + 4, g.touch ? 20 : 27); end.wholeN = 6; /* (one more each frame: all at once was the round's longest frame) */ // (the rows behind these are heads and hands between them)
    }
    // (to a place in the picture: not through him, nor whoever has him, but round behind them. Between them and the lens a pair of legs was all there was to see)
    const way2 = [0, 0]; function round(x, y, tx, ty) {
      way2[0] = tx; way2[1] = ty; const dx = tx - x, dy = ty - y, L = dx * dx + dy * dy, sx = Math.sin(end.yaw), sy = Math.cos(end.yaw); if (L < 0.36) return way2;
      const u = ((player.x - x) * dx + (player.y - y) * dy) / L; if (u <= 0 || u >= 0.97 || Math.hypot(x + dx * u - player.x, y + dy * u - player.y) > 1.1) return way2;
      const right = (x - player.x) * sy - (y - player.y) * sx, deep = (x - player.x) * sx + (y - player.y) * sy, o = deep > 1.2 ? (tx - player.x) * sy - (ty - player.y) * sx : Math.sign(right || 1) * 1.5; way2[0] = player.x + sx * 1.9 + sy * o; way2[1] = player.y + sy * 1.9 - sx * o; return way2;
    }
    // (nobody in anybody. A place is a point for a head, and a body down on its haunches or with its arms out takes more than a point: so each is
    // measured as they are posed, frame by frame, body.js room, and two that are in each other step apart, whoever is further back the more, and
    // keep the place they come to. He and she stay where they are. end.deep: how far the worst two are in each other, m, past GIVE; no picture is
    // taken over CLEAR, and if it must be, whoever is still in somebody is not in it)
    const GIVE = 0, CLEAR = 0.008, he = { b: new Float32Array(8), n: 1, x: 0, z: 0, r: 0.45 }, way = { d: 0, x: 0, z: 0 }, held = { R: { b: new Float32Array(400), n: 0, x: 0, z: 0, r: 0 }, w: 0, s: null }, packed = [], pairs = []; let turn = 0, owed = 0;
    // (who may touch him and with what: { p: one of the crowd, bones: ['L_Hand', 'L_Forearm', ..] }, body.js room's names. Empty: nobody)
    const mayTouch = [], mayOf = q => { if (q.p) for (const m of mayTouch) if (m.p === q.p) return m.bones; return null; };
    const shift = (R, x, z) => { const b = R.b; for (let k = 0; k < R.n * 8; k += 4) { b[k] += x; b[k + 2] += z; } R.x += x; R.z += z; R.ax += x; R.az += z; };
    function settle(dt) {
      if (!end || !end.at || !body || end.card) return; owed += dt; if (++turn % 2 && !end.take) return; dt = owed; owed = 0; /* (every other frame: where they are drawn is eased, people.js drawn) */ packed.length = pairs.length = 0; let deep = 0, made = 0; /* (one new face is measured a frame: 20 ms) */
      const put = (r, p, s, w) => { if (!r || !r.root.visible || !body.built(r) && made++) return; // (a third of them read from their bones each frame, all of them for the picture: the others are where they were, moved as they have moved)
        let R = r.takes; const X = r.root.position; if (end.take || !R || R.p !== p || (packed.length + (turn >> 1)) % 3 === 0) { R = r.takes = body.room(r, R); if (R) R.p = p; } else shift(R, X.x - R.ax, X.z - R.az); if (R) { R.ax = X.x; R.az = X.z; } if (R) packed.push({ R, r, p, s, w, x: 0, z: 0 }); };
      { const c = Math.cos(st.h), n = Math.sin(st.h), a = W(player.x - n * 0.2, player.y - c * 0.2, player.z + 0.18), b = W(player.x + n * 0.26, player.y + c * 0.26, player.z + 0.3); he.b.set([a.x, a.y, a.z, 0.15, b.x, b.y, b.z, 0.15]); he.x = (a.x + b.x) / 2; he.z = (a.z + b.z) / 2; packed.push({ R: he, w: 0, x: 0, z: 0 }); }
      put(owner.rig, null, null, 0); for (const [q, s] of end.at) put(rigOf(q.p), q.p, s, q === end.by ? 0 : 1 + s.r); /* (whoever has him stays as well, at arm's length: holding) */
      { const l = packed.find(q => q.s && q.s.late && !q.s.there); if (l) { const G = held.R; G.b.set(l.R.b); const x = l.s.x - (l.p.rx ?? l.p.x), z = (l.p.ry ?? l.p.y) - l.s.y; for (let k = 0; k < l.R.n * 8; k += 4) { G.b[k] += x; G.b[k + 2] += z; } G.n = l.R.n; G.x = l.R.x + x; G.z = l.R.z + z; G.r = l.R.r; held.s = l.s; held.x = held.z = 0; packed.push(held); } } // (the last one's place is kept for them)
      if (end.take) for (const q of packed) if (q.s && q.w && (!q.s.there && !q.s.late || !stand(q.p.x, q.p.y)) && q.r.root.visible) { q.r.root.visible = false; unseen.push(q.r); } // (nor whoever never got to their place, on their feet before the rest, or half way through a wall to it)
      if (end.take) { const mine = new Set(packed.map(q => q.r)); for (const p of g.crowd.P.slice(0, g.crowd.active)) { const u = Math.hypot((p.rx ?? p.x) - player.x, (p.ry ?? p.y) - player.y) < 7 && rigOf(p); if (u && !mine.has(u)) put(u, p, null, 9); } } // (a passer in somebody is not in the picture either)
      // (solved for all of them together, several times over in a frame: in a crowd one step aside is a step into the next. x, z: how far each is to go)
      const sx = Math.sin(end.yaw), sy = Math.cos(end.yaw), move = (q, x, z) => { shift(q.R, x, z); q.x += x; q.z += z; };
      for (let i = 0; i < packed.length; i++) for (let j = i + 1; j < packed.length; j++) { const a = packed[i], b = packed[j]; if (!(a.w + b.w) || a.s && a.s === b.s) continue; const x = a.R.x - b.R.x, z = a.R.z - b.R.z, l = a.R.r + b.R.r + 0.06; if (x * x + z * z < l * l) pairs.push(a.R === he ? b : a, a.R === he ? a : b); }
      for (let t = 0, any = true; t < (g.touch ? 3 : 4) && any; t++) {
        any = false; for (const q of packed) { q.u = q.v = q.d = q.n = 0; }
        let kept = 0; for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1], d = body.into(a.R, b.R, way, b.R === he && mayTouch.length ? mayOf(a) : null); if (way.d > -0.06) { pairs[kept++] = a; pairs[kept++] = b; } if (!(d > GIVE)) continue; way.d -= GIVE; const u = way.d / (a.w + b.w); a.u -= way.x * u * a.w; a.v -= way.z * u * a.w; b.u += way.x * u * b.w; b.v += way.z * u * b.w; a.d += way.d; b.d += way.d; a.n += 0.7; b.n += 0.7; any = true;
          if (!t) { deep = Math.max(deep, way.d); if (end.take && way.d > CLEAR && !(a.r && !a.r.root.visible || b.r && !b.r.root.visible)) { const o = b.w > a.w ? b : a; o.r.root.visible = false; unseen.push(o.r); } } }
        pairs.length = kept; // (only those near each other are asked again)
        for (const q of packed) { if (!q.w || !q.d || !q.s) continue; const n = Math.max(1, q.n); let x = q.u / n, z = q.v / n;
          // (behind the first two rows as much of it as can be is straight back from the lens: a head stays in the gap it looks out of)
          if (q.s.there && q.s.r > 1) { const rx = q.R.x - camera.position.x, rz = q.R.z - camera.position.z, l = Math.hypot(rx, rz) || 1, c = (x * rx + z * rz) / l, v = Math.hypot(x, z); if (c > 0.4 * v) { x = rx / l * v * v / c; z = rz / l * v * v / c; } }
          // (still on the way: put aside from it, not back along it, or whoever is down in front of them holds them there for good)
          if (!q.s.there) { const G = q.s.late && !end.go ? q.s.from : [q.s.x, q.s.y], ux = G[0] - q.p.x, uz = q.p.y - G[1], u = Math.hypot(ux, uz) || 1, b = Math.min(0, (x * ux + z * uz) / u); x -= ux / u * b; z -= uz / u * b; }
          // (and never nearer the lens than their row: big there, they hid the rest)
          else { const near = Math.max(0, q.s.z0 - ((q.p.x + q.x + x - player.x) * sx + (q.p.y - q.z - z - player.y) * sy)); x += near * sx; z -= near * sy; }
          move(q, x, z); }
      }
      const k = ease(18, dt); for (const q of packed) { if (!q.s || !q.w || !(q.x || q.z)) continue; const l = Math.hypot(q.x, q.z) * k, m = l > 2 * dt ? 2 * dt / l * k : k, x = q.x * m, y = -q.z * m; if (q.s.there && !stand(q.p.x + x, q.p.y + y) && stand(q.p.x, q.p.y)) continue; /* (nor made room for in a wall) */ q.p.x += x; q.p.y += y; if (q.s.there && q.p.gx != null) { q.p.gx += x; q.p.gy += y; } /* (and that is no step of theirs: actors.js gait took a hand's breadth for walking, and whoever was down stood up) */ if (q.s.there > 0.5) { q.s.x = q.p.x; q.s.y = q.p.y; } else if (q.s.there) { q.s.x += x; q.s.y += y; } } // (moved aside there, that is their place: walking back to it they were in each other again for as long as anybody looked)
      end.deep = deep; end.calm = deep < CLEAR ? (end.calm || 0) + 1 : 0;
    }
    function gather(dt) {
      let n = 0, there = 0; for (const [q, s] of end.at) {
        if (q === end.by) { s.there += dt; n++; there++; const u = rigOf(q.p); if (u) u.mixer.timeScale = end.go && !end.card ? Math.max(0.05, 1 - (end.t - end.go) / 0.4) : 1; continue; } const p = q.p, G = q.reg.goal, to = s.late && !end.go ? s.from : [s.x, s.y], e = Math.hypot(to[0] - p.x, to[1] - p.y); if (p.state !== 'reg') continue;
        const by = round(p.x, p.y, to[0], to[1]); G.x = by[0]; G.y = by[1];
        G.face = Math.atan2(player.x - p.x, player.y - p.y); G.pace = clamp(e * 2.2, 0.7, 4.8) / Math.max(0.6, p.speed); look(p, 1);
        if (q.held) grasp(q, 0); s.there = e < (s.k ? 0.35 : 0.18) ? s.there + dt : 0; if (!s.late) { n++; if (s.there > 0.35) there++; }
        const r = rigOf(p); if (s.there && r && files && files.f.clips && files.m.clips && (s.does === 'down' || s.does === 'Photo')) { q.sex = sexOf(r.character); q.rig = q.rig || (() => rigOf(p)); wear(q, s.does === 'Photo' ? 'Photo' : s.there < 0.7 ? 'CrouchIn' : 'CrouchPet'); } else if (q.clip) wear(q, null);
        if (r) r.mixer.timeScale = end.go && s.there > 1.2 && !end.card ? Math.max(0.05, 1 - (end.t - end.go) / 0.4) : 1; // (they hold it for the picture: a hand waved about goes into whoever has just made room for it)
      }
      end.share = n ? there / n : 1; end.front = ![...end.at.values()].some(s => s.r < 3 && !s.late && !s.there);
    }
    // Both hands on him: over the crouch their back goes down until their shoulders are an arm from him, and each arm is bent so that its hand lies on his flank,
    // one by his shoulder and one by his hip. As they leap it comes on, and at the catch it is there
    const grip = [new THREE.Vector3(), new THREE.Vector3()], hipV = new THREE.Vector3(), neckV = new THREE.Vector3(), shV = new THREE.Vector3(), wrV = new THREE.Vector3(), ahead3 = new THREE.Vector3(), DEEP = 1.05, FLANK = 0.135 /* (m from the line of his back to the side of him: nearer to it their fingers were in him) */, NIGH = 0.11 /* (m, the least of it with him aslant) */, handsOff = [], from3 = new THREE.Vector3(), elV = new THREE.Vector3(), lookV = new THREE.Vector3(), dirV = new THREE.Vector3(), outV = new THREE.Vector3();
    // (how long a hand is, wrist to fingertip as it is held: taken for one length, the longest hands of the cast had a finger 3 cm in him. A last joint and 2.5 cm)
    function handOf(b) { let L = b.userData.dogHandL; if (!L) { b.getWorldPosition(from3); L = 0; const q = new THREE.Vector3(); b.traverse(o => { if (o.isBone && o !== b) L = Math.max(L, from3.distanceTo(o.getWorldPosition(q))); }); b.userData.dogHandL = L = clamp(L + 0.025, 0.15, 0.24); (st.handL = st.handL || []).push(+L.toFixed(3)); } return L; }
    function holds(h) {
      const r = rigOf(h.p), A = r && r.stance; if (!A || !dog) return; const B = bonesOf(r), e0 = h.ph === 'hold' ? 1 : clamp(h.t / (HUNT.leap * 0.8), 0, 1), w = e0 * e0 * (3 - 2 * e0), a = h.ph === 'hold' ? (h.face ?? h.p.h) : h.p.h || 0; posed.push(r); A.off();
      if (h.ph === 'hold') { r.root.position.set(player.x + Math.sin(h.a) * h.d, player.z, -(player.y + Math.cos(h.a) * h.d)); r.root.rotation.y = Math.PI - a; } // (last of all: the crowd keeps its people apart and eases where they are drawn after holding has put them, and they knelt 20 cm from where their arms were reckoned from)
      dog.root.updateMatrixWorld(true); dog.bone('hips').getWorldPosition(hipV); dog.bone('neck').getWorldPosition(neckV); r.root.updateMatrixWorld(true); fx.set(-Math.cos(a), 0, -Math.sin(a)); ax.set(Math.cos(a), 0, Math.sin(a)); ahead3.set(Math.sin(a), 0, -Math.cos(a));
      const right = (neckV.x - hipV.x) * Math.cos(a) + (neckV.z - hipV.z) * Math.sin(a) > 0; // (his shoulder is at their right hand)
      shV.subVectors(neckV, hipV); shV.y = 0; shV.normalize(); const ends = Math.abs(shV.x * Math.sin(a) - shV.z * Math.cos(a)); // (he is across them: one hand by his shoulder, one by his hip. He is towards them or from them: one on each side of him)
      // (one or the other, and quickly from one to the other: he is turned to the lens while they hold him, and half way between the two an arm went over his back with its fingers in him)
      h.ends = ends > (h.ends ? 0.88 : 0.94); h.along = h.along == null ? +h.ends : h.along + (h.ends - h.along) * ease(9, clamp(st.t - h.alongT, 0, 0.1)); h.alongT = st.t; const along = h.along, near = Math.cos(a) * shV.x + Math.sin(a) * shV.z < 0 ? -1 : 1;
      B.side.forEach((s, i) => { const o = (i ? 1 : -1) * (FLANK + 0.03) * along, k = mix((i === 1) === right ? 0.72 : 0.3, 0.55, along); grip[i].lerpVectors(hipV, neckV, k); grip[i].x += Math.cos(a) * o - Math.sin(a) * FLANK * (1 - along); grip[i].z += Math.sin(a) * o + Math.cos(a) * FLANK * (1 - along);
        const p = (grip[i].z - hipV.z) * shV.x - (grip[i].x - hipV.x) * shV.z, out = Math.max(0, NIGH - near * p) * near * (1 - along); grip[i].x -= shV.z * out; grip[i].z += shV.x * out; (h.flank = h.flank || [])[i] = p + out; });
      B.side.forEach(s => { { /* (each frame: a figure is dressed as somebody else, of another height, when it is wanted) */ s[0].getWorldPosition(shV); s[1].getWorldPosition(wrV); const L = shV.distanceTo(wrV); s[2].getWorldPosition(shV); s.len = L + shV.distanceTo(wrV) + 0.1; } });
      // (down until both shoulders are an arm from him; as deep as the last frame's, and a step or two from there. It begins as the run was: from the clip's own they stood up straight for a frame)
      B.hips.getWorldPosition(wrV); const d = Math.max(HUNT.down[1] * (1 - w), Math.max(0, wrV.y - player.z - HUNT.down[2]) * w); h.deep = h.deep ?? 1.15; h.short = h.short || 0;
      lookV.copy(camera.position); lookV.y = player.z + 0.5; lookV.lerpVectors(eyeV, lookV, h.ph === 'hold' ? clamp((end && end.T || 0) - 0.8, 0, 1) : 0); // (at him, and up towards the lens for the picture: at the lens itself it was over the crown of somebody bent this far, and a head is not turned to that. Before the arms: in these skeletons the collarbones hang from the neck, and a head turned after them took both hands 20 cm off him)
      const kneel = clamp(d / 0.25, 0, 1) * w; for (let i = 0; i < 3; i++) {
        A.off(); A.bend(fx, mix(POSES.grab[0], h.deep, w), d); A.look(lookV, 1, false); let far = -9; B.side.forEach((s, j) => { s[0].getWorldPosition(shV); far = Math.max(far, shV.distanceTo(grip[j]) - s.len); });
        if (!i && w === 1) h.far = far; if (w === 1 && !i) h.short = clamp(h.short + (far > 0.005 && h.deep >= DEEP ? Math.max(0.004, far * 0.5) : far < -0.02 ? -0.004 : 0), 0, 0.2 + 0.12 * clamp(((end && end.T || 0) - 0.8) / 0.4, 0, 1)); /* (the rest of the way is theirs to come nearer: bent further, their shoulders go down and away from him and their face behind him) */
        if (w < 1 || far > -0.03 && far < 0.005 || far > 0 && h.deep >= DEEP || far < 0 && h.deep <= -0.4) break; h.deep = clamp(h.deep + clamp(far, -0.03, 0.12), -0.4, DEEP);
      }
      // (onto their knees: one foot behind the other, on the ground)
      if (kneel > 0) B.leg.forEach((l, i) => { const f = i ? -0.5 : -0.34, o = i ? 0.13 : -0.13; l[2].getWorldPosition(wrV); shV.set(r.root.position.x + Math.sin(a) * f + Math.cos(a) * o, r.root.position.y + 0.1, r.root.position.z - Math.cos(a) * f + Math.sin(a) * o); OEPeople.legTo(l[0], l[1], l[2], wrV.lerp(shV, kneel).clone(), ahead3); });
      A.arms(ax, POSES.grab[1] * (1 - w) + 1e-5, 1e-5);
      // (the hand lies as the forearm goes, and the forearm goes to where he is held: laid as the clip had it, it stood off him by its own length whenever the elbow bent)
      B.side.forEach((s, i) => {
        const q = s[2].userData.dogHand = (s[2].userData.dogHand || new THREE.Quaternion()).copy(s[2].quaternion); handsOff.push(s[2], q); s[2].getWorldPosition(from3); s[0].getWorldPosition(shV);
        // (the forearm and the hand on the end of it are one length: where the elbow of such an arm is, and the wrist on the way from there to him)
        s[1].getWorldPosition(elV); const a1 = shV.distanceTo(elV), b1 = elV.distanceTo(from3), b2 = b1 + handOf(s[2]); dirV.subVectors(grip[i], shV); const D = clamp(dirV.length() - 0.015, Math.abs(a1 - b2) + 0.01, (a1 + b2) * 0.995); dirV.normalize();
        elV.sub(shV).addScaledVector(dirV, -elV.dot(dirV)); elV.addScaledVector(outV.set(Math.cos(a) * (i ? 1 : -1), 0.15, Math.sin(a) * (i ? 1 : -1)), 0.15); elV.addScaledVector(dirV, -elV.dot(dirV)).normalize(); // (out to its own side)
        const along1 = (a1 * a1 - b2 * b2 + D * D) / (2 * D), up1 = Math.sqrt(Math.max(0, a1 * a1 - along1 * along1)); outV.copy(elV); elV.multiplyScalar(up1).addScaledVector(dirV, along1).add(shV);
        wrV.copy(dirV).multiplyScalar(D).add(shV).sub(elV).multiplyScalar(b1 / b2).add(elV); wrV.lerpVectors(from3, wrV, w); OEPeople.legTo(s[0], s[1], s[2], wrV, outV);
        s[2].quaternion.slerp(q, w); s[2].getWorldPosition(from3); (h.reach = h.reach || [])[i] = from3.distanceTo(wrV); // (m short of where the wrist was to be; for the check)
      });
    }
    function strike() {
      const S = end && end.at ? [...end.at].filter(([q]) => q !== end.by) : []; for (const h of hunts) { if (h.ph === 'leap' || h.ph === 'hold') holds(h); else if (h.ph !== 'come' && (h.ph !== 'fall' || h.first)) S.push([h, { does: h.ph === 'wind' ? 'wind' : 'grab', sink: h.ph === 'wind' ? HUNT.down[0] * ease(9, h.t) : HUNT.down[1], there: h.ph === 'wind' ? h.t * 1.6 : 1, k: 0 }]); }
      for (const [q, s] of S) { const P = POSES[s.does], r = s.there && P && rigOf(q.p); if (!r) continue; const p = q.p, hush = end && end.go ? Math.max(0, 1 - (end.t - end.go) / 0.4) : 1, e0 = clamp(s.there / 0.35, 0, 1), e = e0 * e0 * (3 - 2 * e0), h = p.h || 0, w = Math.sin(st.t * (s.does === 'laugh' ? 15 : 4 + s.k % 3) + s.k * 2) * (s.does === 'laugh' ? 0.05 : 0.08) * hush;
        if (q.first) q.first = false; fx.set(-Math.cos(h), 0, -Math.sin(h)); ax.set(Math.cos(h), 0, Math.sin(h)); posed.push(r);
        // (bent from the hips with their feet where they are, and then the look, on the chest as it is now: people.js posture)
        const A = r.stance; if (!A) continue; A.off(); A.bend(fx, (P[0] + w * 0.5) * e, s.does === 'knees' ? 0.15 * e : (s.sink || 0) * e); A.arms(ax, (P[1] + w) * e, P[2] * e); if (s.does === 'knees') A.onKnees(e); A.look(eyeV, Math.max(r.lookW || 0, e)); }
    }
    const SHOT = { back: 1.12, up: 1, eye: 0.84, fov: 75, tall: 80, tallUp: 1, tallEye: 0.84 };
    let end = null, stood = 0; const FLASH = 10; // (cd; its light falls off as 1/m here)
    function caught(dt) {
      if (!end) {
        return;
      }
      end.t += dt;
      const byHer = end.her ? Math.hypot(end.her[0] - owner.x, end.her[1] - owner.y) : 9;
      if (end.her && st.mouth && (end.t > 1.3 && byHer < 0.5 || end.t > 5)) { end.has = end.t; bus.drop(); st.mouth = ''; st.owner = 'wait'; reach = 0; puffT = 0; say(pick(words().got), headOf(owner), 2); nag = 99; petCool = 99; }
      if (!end.at) { if (end.placed && (!(st.v > 0.02) || end.t > 2.5)) { stage(); end.t = 0; } return; } // (where he has come to a stand)
      if (end.wholeN < end.whole) g.whole(++end.wholeN);
      gather(dt); if (st.owner === 'wait') { hot = 9; const s = Math.sin(owner.yaw || 0), c = Math.cos(owner.yaw || 0), z = clamp((end.t - end.has - 0.2) / 0.5, 0, 1); owner.rig.hold = (end.up = end.up || new THREE.Vector3()).copy(W(owner.x + c * 0.34 + s * 0.12, owner.y - s * 0.34 + c * 0.12, owner.z + 1.95)); owner.rig.holdW = z * z * (3 - 2 * z); } // (she has it, and holds it up)
      if (end.placed) st.h = ang(st.h + ang(end.yaw + Math.PI - 0.3 - st.h) * ease(3, dt));
      if (!end.go && end.t > 2.4 && (end.share > 0.85 || end.t > 5) && end.has && end.t > end.has + 0.6) end.go = end.t; // (the last one sets off for it, and is in it half way there)
      if (!end.shot && end.go && (end.t > end.go + 0.55 && (!body || end.calm > 1) && end.front || end.t > end.go + 3)) { end.shot = true; end.take = true; st.group = { n: end.n, share: end.share, room: +(end.deep || 0).toFixed(3), t: +end.t.toFixed(1), her: +byHer.toFixed(2), who: [...end.at].map(([q, s]) => { const u = rigOf(q.p), v = W(q.p.x, q.p.y, q.p.z + 1.4).project(camera); return [s.r, s.does, +s.there.toFixed(1), u ? u.character : '-', u ? u.headOf : '-', +v.x.toFixed(2), +v.y.toFixed(2)].join(' '); }) }; }
    }
    function card(canvas) {
      const c = document.createElement('div'), n = end.n; c.className = 'shot';
      const sheet = document.createElement('canvas'), w = sheet.width = canvas.width, m = Math.round(w * 0.045), f = Math.round(w * (camera.aspect < 1 ? 0.062 : 0.036)); sheet.height = canvas.height + m * 2 + Math.round(f * 3.4); const x = sheet.getContext('2d');
      x.fillStyle = '#f4efe6'; x.fillRect(0, 0, w, sheet.height); x.drawImage(canvas, m, m, w - m * 2, Math.round((w - m * 2) * canvas.height / w)); const y = m + Math.round((w - m * 2) * canvas.height / w);
      x.fillStyle = '#1a1c22'; x.textBaseline = 'top'; const face = getComputedStyle(ui).fontFamily || 'sans-serif'; x.font = `500 ${f}px ${face}`; x.fillText(n > 1 ? OEI18n.t('dog.missed', { n }) : n ? OEI18n.t('dog.missed_one') : OEI18n.t('dog.missed_none'), m, y + f * 0.7, w - m * 2); x.fillStyle = '#6b6a66'; x.font = `400 ${Math.round(f * 0.6)}px ${face}`; x.fillText(OEI18n.t('dog.where'), m, y + f * 2.1, w - m * 2);
      c.innerHTML = '<div class="pic"></div><div class="go"><button data-k="save"></button><button data-k="again"></button></div>'; c.querySelector('.pic').appendChild(sheet);
      c.querySelector('[data-k=save]').textContent = OEI18n.t('dog.save'); c.querySelector('[data-k=again]').textContent = OEI18n.t('dog.again');
      c.querySelector('[data-k=save]').onclick = () => { try { const a = document.createElement('a'); a.href = sheet.toDataURL('image/png'); a.download = `hachi-${n}.png`; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { console.warn('the picture was not saved', e); } };
      c.querySelector('[data-k=again]').onclick = again; c.addEventListener('pointerdown', e => e.stopPropagation()); ui.appendChild(c); end.card = c; g.whole(0); /* (what goes on behind the photograph is as it ever is) */ flash(1, 0.7);
    }
    function again() {
      if (!end) return; ground.on = false; g.stage.classList.remove('dog-end'); if (end.card) end.card.remove(); for (const q of end.at ? end.at.keys() : []) { const r = rigOf(q.p); if (r) r.mixer.timeScale = 1; } for (const h of end.more || []) { if (h.clip) wear(h, null); h.reg.goal.face = null; g.crowd.resume(h.p); } end = null; stood = 0; kept = 0; owner.rig.hold = null; owner.rig.holdW = 1; g.whole(0); hot = 0; for (const h of herd) if (h.clip) wear(h, null); for (const b of band) { grasp(b, 0); idleOf(b); g.crowd.resume(b.p); } for (const h of herd) g.crowd.resume(h.p); band = []; herd = []; for (const h of hunts) { h.reg.goal.face = null; h.p.wanted = false; g.crowd.resume(h.p); } hunts = []; huntT = HUNT.first; tries = 0; st.missed = 0; slowT = 0; mayTouch.length = 0;
      for (const c of shots) { wear(c, null); c.reg.goal.face = null; g.crowd.resume(c.p); } shots.length = 0;
      Object.assign(player, first.me); Object.assign(st, { thefts: 0, many: 0, most: 0, owner: 'wait', ownT: 0, mouth: '', v: 0, vx: 0, vy: 0, h: first.me.h, sit: false }); trail.length = 0; owner.x = first.her[0]; owner.y = first.her[1]; owner.has = false; dare = null; nag = 99; petCool = 6; dareT = 0; tired = 0; reach = 0; let0 = false; heldT = 0; facing = null; frontK = 0; intro = SWING; camAt = null; st.h0 = null; laid(); owner.face(glove.userData.x, glove.userData.y);
      const j = g.scramble(); if (j) { g.walkIn(j, 4); g.clearBox(j); g.muster(); } g.rows(ROWS); g.clearRound(player.x, player.y, 4);
    }
    function follow(dt) {
      const on = !!end || st.owner === 'chase' && !!st.mouth, at = p => [p.rx ?? p.x, p.ry ?? p.y];
      if (on) kept += dt; hunt(dt, on); pack(dt, on); if (on && !end) apart(dt); st.many = many(); st.most = Math.max(st.most || 0, st.many);
      if (on && st.v > 2.5 && band.length < Math.min(MOST, want() - 1) && (joinT -= dt) < 0) {
        // (one he has just gone by)
        const C = g.crowd, p = C.enlist(q => { const d = Math.hypot(q.x - player.x, q.y - player.y), r = d < 7 && g.rigOf(C.P.indexOf(q)); return d > 0.8 && !!r && Math.abs(q.z - player.z) < 0.5 && wayTo(q.x, q.y)[0] < 0.2 && !twin(r); }, player.x, player.y, player.z, 0, joinReg, true);
        joinT = p ? (want() > 6 ? 0.5 : EVERY) : 0.3; if (p) { join(p, joinReg); joinReg = newReg(); }
      }
      if (on && !end && st.v > 2) { // (how the chase reads, for the check: of those after him how many are further along his way, their backs to him)
        const say1 = (x, y, h) => { const [a, r] = wayTo(x, y), f = Math.atan2(player.x - x, player.y - y); if (Math.hypot(a, r) > 9) return; st.after = (st.after || 0) + 1; if (a > 0.35 && Math.abs(ang(h - f)) > 1.3) st.ahead = (st.ahead || 0) + 1; };
        say1(owner.x, owner.y, owner.yaw || 0); for (const b of band) say1(...at(b.p), b.p.h);
      }
      band = band.filter((b, k) => {
        const p = b.p, G = b.reg.goal, d = Math.hypot(p.x - player.x, p.y - player.y); if (p.state !== 'reg') return false; if (end) return true;
        if (!on || d > 26) { grasp(b, 0); idleOf(b); b.off += dt; G.x = p.x; G.y = p.y; G.face = Math.atan2(player.x - p.x, player.y - p.y); if (b.off > 1.4 + k * 0.6 || d > 26) { G.face = null; g.crowd.resume(p); return false; } return true; }
        if (st.v > 0.8 && trail.length > 1) { b.at = null; idleOf(b); 
const [a0, out] = AFTER[b.n % AFTER.length], a = a0 - 2.4 * fell, w = wayTo(p.x, p.y), sd = sideOf(b, w[1]), r = sd * (out + 0.75 * ((own.side === sd ? 1 : 0) + band.filter(q => q !== b && q.side === sd && q.n < b.n).length)), // (each a body's width outside the last on that side)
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
        const L = lane(), run = st.v > 2, s = sideOf(own, wayTo(f.x, f.y)[1]) * (camera.aspect < 1 ? 0.64 : 1.05), bx = player.x + (run ? Math.cos(st.h) * s - Math.sin(st.h) * (0.35 + 2.4 * fell) : Math.sin(view()) * (facing ? 1.35 : 0.6) + Math.cos(view()) * (facing ? 1.05 : L)), by = player.y + (run ? -Math.sin(st.h) * s - Math.cos(st.h) * (0.35 + 2.4 * fell) : Math.cos(view()) * (facing ? 1.35 : 0.6) - Math.sin(view()) * (facing ? 1.05 : L));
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
        // (nothing here takes it from him: whoever does goes for him, hunt)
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
      if (end && end.her) { const e = Math.hypot(end.her[0] - f.x, end.her[1] - f.y); reach = 0; puffT = 0; bow(0); to = e > 0.12 ? round(f.x, f.y, end.her[0], end.her[1]) : null; v = to ? clamp(e * 2.2, 0.7, 4.5) : 0; }
      ownV += clamp((to ? v : 0) - ownV, -9 * dt, 7 * dt);
      if (to && ownV > 0.15) f.walkTo(to[0], to[1], ownV); else if (!(petter && petter.by === 'glove' && petter.ph === 'come')) f.to = null;
      if (petter && petter.by === 'glove') { v = 0; ownV = 0; if (petter.ph !== 'come') { f.to = null; turnTo(player.x, player.y, dt, 5); } f.keep = true; } else f.keep = false;
      if (!f.keep && st.owner === 'wait' && d < 6) turnTo(player.x, player.y, dt, 2.5);
      if (!f.to && st.owner === 'chase') turnTo(player.x, player.y, dt, 8);
      follow(dt); caught(dt); f.animate(dt); bowNow(); carry();
    }
    function clearWay(x0, y0, x1, y1, z) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 0.5);
      for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, w = nav.walk(x, y, z, true); if (!w.ok || posts.pushOut(x, y, 0.3, w.z).hit && posts.pushOut(x, y, 0.3, w.z).hit.kind !== 'story') return false; z = w.z; }
      const s = nav.slide(x0, y0, z, x1 - x0, y1 - y0); return Math.hypot(s.x - x1, s.y - y1) < 0.3;
    }
    const turnTo = (x, y, dt, r) => { const w = Math.atan2(x - owner.x, y - owner.y), h = (owner.yaw || 0) + clamp(ang(w - (owner.yaw || 0)), -r * dt, r * dt); owner.face(owner.x + Math.sin(h), owner.y + Math.cos(h)); };
    // (a bend to the ground laid over the clip, from the hips)
    // her arms with it: carried round by the back they went out behind her, so they are swung forward by as much, and past it (arms: the reach, rad)
    let bend = 0, arms = 0, clipNow = null; const bow = (k, r = 0.3) => { bend = k; arms = r; }, breath = (t, end) => Math.min(1, t / 0.45, (end - t) / 0.45) * (0.62 + 0.07 * Math.sin(t * 7));
    const clip = c => { if (c !== clipNow && owner.rig.setLook) { clipNow = c; owner.rig.setLook({ clip: c }); } };
    const ax = new THREE.Vector3(), aq = new THREE.Quaternion(), pq = new THREE.Quaternion(); // (ax also: her left, the level axis she bends about)
    const bowNow = () => { const S = owner.rig.stance, y = owner.yaw || 0; if (!(bend > 0.001) || !S) return; S.pose(() => { S.bend(fx.set(-Math.cos(y), 0, -Math.sin(y)), 1.26 * bend, 0.4 * Math.max(0, bend - 0.35)); S.arms(ax.copy(fx).negate(), bend * (1.2 + arms), 0); }); }; // (people.js animate takes it off)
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
      if (st.owner === 'wait' && !lying || st.owner === 'pick' && owner.has) {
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
    const bonesOf = r => r.dogBones || (r.dogBones = (() => { const arm = [], fore = [], hand = [], th = [], calf = [], foot = []; let hips = null; r.root.traverse(o => { if (!o.isBone) return; const n = o.name; if (/_UpperArm$/.test(n)) arm.push(o); else if (/_Forearm$/.test(n)) fore.push(o); else if (/[LR]_Hand$/.test(n)) hand.push(o); else if (/_Thigh$/.test(n)) th.push(o); else if (/_Calf$/.test(n)) calf.push(o); else if (/_Foot$/.test(n)) foot.push(o); else if (/_Pelvis$/.test(n)) hips = o; }); const of = L => ['L', 'R'].map(s => L.find(o => new RegExp(`(^|[ _])${s}_`).test(o.name))), [a, f, h, t, c, o] = [arm, fore, hand, th, calf, foot].map(of); return { hips, leg: t.map((b, i) => [b, c[i], o[i]]), arm, fore, side: a.map((b, i) => [b, f[i], h[i]]) }; })());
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
    const layBack = r => { if (r.stance) r.stance.off(); const B = bonesOf(r); for (const b of [...B.arm, ...B.fore]) if (b.userData.dogBent && b.quaternion.equals(b.userData.dogBent)) b.quaternion.copy(b.userData.dogRaw); };
    function fling(dt) {
      for (const [p, f] of flung) {
        const now = rigOf(p); f.t += dt; if (!now || now !== f.r || f.t > 1.15) { flung.delete(p); continue; }
        const k = clamp(f.t / 0.13, 0, 1) * clamp((1.15 - f.t) / 0.45, 0, 1), e = k * k * (3 - 2 * k), x = p.rx ?? p.x, y = p.ry ?? p.y, B = bonesOf(now), h = p.h || 0;
        const dx = x - player.x, dy = y - player.y, d = Math.hypot(dx, dy) || 1; now.root.updateMatrixWorld(true);
        fx.set(-dy / d, 0, -dx / d).negate(); fx.normalize(); // (the level axis a lean straight away from him turns about)
        if (now.stance) now.stance.pose(() => now.stance.bend(fx, -0.5 * e)); now.root.updateMatrixWorld(true);
        ax.set(Math.cos(h), 0, Math.sin(h)); for (const b of B.arm) { turnBone(b, ax, 1.75 * e); b.updateMatrixWorld(true); } for (const b of B.fore) turnBone(b, ax, 0.55 * e);
      }
      // (round him nobody stands straight: bent to him from the back, a hand out)
      for (const b of band) if (b.lean && !end) { const now = rigOf(b.p); if (!now) continue; b.bent = now; const dx = player.x - (b.p.rx ?? b.p.x), dy = player.y - (b.p.ry ?? b.p.y), d = Math.hypot(dx, dy) || 1; fx.set(-dy / d, 0, -dx / d); if (now.stance) now.stance.pose(() => now.stance.bend(fx, 0.6)); }
      strike();
      for (let i = shots.length - 1; i >= 0; i--) { const c = shots[i]; c.t += dt; if (c.p.state !== 'reg') { shots.splice(i, 1); continue; } c.reg.goal.face = Math.atan2(player.x - c.p.x, player.y - c.p.y); wear(c, c.t < 3.6 ? 'Photo' : null); if (c.t > 3.9) { c.reg.goal.face = null; g.crowd.resume(c.p); shots.splice(i, 1); } }
    }
    function street(dt) {
      for (let i = 0; i < handsOff.length; i += 2) handsOff[i].quaternion.copy(handsOff[i + 1]); handsOff.length = 0; for (const q of posed) layBack(q); posed.length = 0; for (const q of unseen) q.root.visible = true; unseen.length = 0;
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
      const G = words().goals, t = intro < SWING || end ? '' : lying ? G.wait : (st.owner === 'chase' || st.owner === 'start') && st.mouth ? (taught ? '' : G.turn) : st.owner === 'down' || st.owner === 'pick' ? G.down : st.thefts ? G.hers : G.wait;
      if (t === goalNow) return; goalNow = t; goalT = 0; if (!t) { goalEl.querySelector('span').textContent = goalEl.querySelector('small').textContent = ''; return; }
      goalEl.querySelector('small').textContent = words().hachi; goalEl.querySelector('span').textContent = t;
    }
    // What this toy gives and takes away on its own clock comes up and goes on it too, set here in the frame: no style's transition or
    // animation, which run on the wall's. On a slow phone the white was gone before the frame of the cut it was there to cover (L103)
    let white = 0, whiteOf = 1, whiteK = 0, goalT = 0; const shown = new Map();
    function flash(k, secs) { whiteK = g.reduced ? 0 : k; white = whiteOf = secs; }
    function fade(el, to, secs, dt) {
      const was = shown.get(el), v = was == null ? to : was + clamp(to - was, -dt / secs, dt / secs); if (v === was) return; shown.set(el, v); el.style.opacity = v.toFixed(3);
    }
    function marks(dt) {
      goal(); { goalT = goalNow ? Math.min(1, goalT + dt / 0.9) : 0; const e = 1 - (1 - goalT) ** 3, k = e.toFixed(3); if (goalEl.dataset.k !== k) { goalEl.dataset.k = k; goalEl.style.opacity = k; goalEl.style.transform = `translateX(${((e - 1) * 14).toFixed(1)}px)`; goalEl.style.setProperty('--k', k); } }
      bubble.classList.toggle('go', sayBig && sayT > 0);
      let heard = 0; if (sayT > 0) { sayT -= dt; const a = sayAt(); let ok = sayT > 0 && onScreen(bubble, a[0], a[1], a[2], 6);
        // (said from out of the picture, behind him: at the edge of it on the side they are on)
        if (!ok && sayT > 0) { const w = ang(Math.atan2(a[0] - player.x, a[1] - player.y) - camYaw), W0 = room().width, H0 = room().height, b = sized(bubble).w || 90; bubble.style.transform = `translate(${w > 0 ? W0 - b - 10 : 10}px, ${Math.round(H0 * 0.3)}px)`; ok = true; }
        heard = ok ? 1 : 0; }
      fade(bubble, heard, 0.25, dt);
      const c = can(), w = words(), text = st.mouth ? w.drop : w.take;
      if (g.touch) { const b = ui.querySelector('[data-k=mouth]'), t = c ? text : w.mouth; if (b.textContent !== t) b.textContent = t; b.classList.toggle('can', c); }
      else {
        const h = ui.querySelector('.hint'), at = c && !st.mouth ? (st.owner === 'down' ? [glove.userData.x, glove.userData.y, player.z + 0.35] : [owner.x, owner.y, owner.z + 1.05]) : null;
        if (at) { const html = `<kbd>E</kbd>${text}`; if (h.innerHTML !== html) h.innerHTML = html; }
        fade(h, at && onScreen(h, at[0], at[1], at[2]) ? 1 : 0, 0.2, dt);
        fade(ui.querySelector('.keys'), st.ran > 4 ? 0 : 1, 0.8, dt);
      }
    }

    // ---- the lens: low behind him, wide, a little late into his turns, wider and further back as he runs. It comes round
    // behind him by itself while he runs on, not when he is asked to come towards it; a drag of the hand turns it
    // His face: stood still for a moment the lens comes round before him, low, him on the near side and whoever is behind him behind him; and at a run,
    // on a clear straight stretch with somebody after him, it goes round to the front for a second or two and back. That look is laid over the
    // lens's own way, so the stick means what it meant, and it is dropped as soon as the stick turns
    let facing = null, frontK = 0, stopT = 0, shotK = 0; const view = () => (facing ? facing.yaw : camYaw), TURNED = Math.PI - 0.62;
    function faces(dt, idle) {
      const still = end || st.v < 0.2 && intro >= INTRO && !petter && !dog0.sniff && idle && !(/down|pick|start/.test(st.owner) || st.owner === 'wait' && dareT > 0 && st.gap > 1.8 || st.owner === 'chase' && puffT && st.gap > 4);
      stopT = still ? stopT + dt : 0;
      if (end && !end.placed) return [0, frontK, frontK]; if (stopT > 0.6 && !facing) { const s = ang(camYaw - st.h) >= 0 ? 1 : -1; facing = { yaw: end ? end.yaw : ang(st.h + s * TURNED), s }; }
      if (!still) facing = null; if (end && facing) facing.yaw = end.yaw; // (one way for the lens at the end: caught at a run it had two, and stood between them, the picture to one side)
      if (facing) camYaw = ang(camYaw + ang(facing.yaw - camYaw) * ease(2.6, dt));
      frontK += ((facing ? 1 : 0) - frontK) * ease(facing ? 2.6 : 5, dt);
      return [0, frontK, frontK];
    }
    // While somebody goes for him, and AFTER s past him, the lens has the two of them: laid over its own way (the stick means what it meant) it turns and drops back as
    // little as brings whoever it is inside the picture, beside him and not behind him, clear of anybody between; and it narrows as it drops back, so that they are large at eight metres
    // (how much of the way back from him, B m along yaw o, is a wall, a post or a car, 0 to 1)
    function shut(x, y, z, o, B, cars) {
      const s = -Math.sin(o), c = -Math.cos(o); let m = 1 - nav.clearFraction(W(x, y, z + 0.6), W(x + s * B, y + c * B, z + 0.6));
      if (posts.near) posts.near(x + s * B / 2, y + c * B / 2, B / 2 + 0.6, q => { if (q.soft || q.kind === 'npc') return; const a = q.x - x, b = q.y - y, u = a * s + b * c; if (u > 0.2 && u < B + 0.3 && Math.abs(a * c - b * s) < q.r + 0.22) m = Math.max(m, 0.6); }, z);
      for (const q of cars) if (q.hl) { const hs = Math.sin(q.h), hc = Math.cos(q.h); for (let k = 5; k > 0; k--) { const a = x + s * B * k / 5 - q.x, b = y + c * B * k / 5 - q.y; if (Math.abs(a * hs + b * hc) < q.hl + 0.3 && Math.abs(a * hc - b * hs) < q.hw + 0.3) { m = Math.max(m, 1 - (k - 1) / 5); } } }
      return m;
    }
    const eyed = () => { if (end) return !end.placed ? end.by : null; let b = null; for (const h of hunts) if (going(h) || /past|fall/.test(h.ph) && (!h.gone || h.t < 0.6)) if (!b || !going(b) || h.ph !== 'wind') b = h; return b; };
    let turned = 0, off = 0, aimK = 0, wantO = 0, wantB = 0, wallT = 0, seek = false; const block = [], walls = new Float32Array(55);
    function reframe(dt, back, half, sh, ahead) {
      const h = eyed(); aimK += ((h && !end && (going(h) || !h.gone) ? 1 : 0) - aimK) * ease(h ? 5 : 2.5, dt);
      if (h && (seek = !seek)) { /* (looked for every other frame: it is eased to, and those it looks past walk) */
        const p = h.p, X = camAt || player, f = 0.14, tx = (p.rx ?? p.x) + (h.vx - st.vx) * f - X.x, ty = (p.ry ?? p.y) + (h.vy - st.vy) * f - X.y; /* (where they will be from him by the time the lens has come round) */ let best = 1e9; const late = h.ph === 'hold' ? 7 : /leap|past|fall/.test(h.ph) ? 2.5 : 0; /* (held, he stands, and all round was looked at: it went behind whoever has him for a fifth of a second and back) */ /* (by then there is no time to go round: on the way to the better side both were out of the picture) */
        block.length = 0; const add = (x, y) => { const a = x - X.x, b = y - X.y; if (a * a + b * b < 90 && a * a + b * b > 0.1) block.push(a, b); }; for (const q of g.crowd.P.slice(0, g.crowd.active)) if (q !== p) add(q.rx ?? q.x, q.ry ?? q.y); if (owner) add(owner.x, owner.y);
        const far = st.v > 1.5 ? (camera.aspect < 1 && /leap|past|fall/.test(h.ph) ? 19 : 12) : 27; if ((wallT -= dt * 2) < 0) { wallT = 0.12; const cars = g.boxes(X.x, X.y); for (let i = -27; i <= 27; i++) { const o = camYaw + i * 0.11; walls[i + 27] = Math.abs(i) > far ? 0 : shut(X.x, X.y, X.z, o, back + 0.8, cars); } } // (how much of the way back from him is a wall, each way round)
        for (let i = -far; i <= far; i++) for (let j = 0; j <= 3; j++) { // (1.2 m at the most: further off he was a tenth of the picture's height, and it is him one plays)
          const o = i * 0.11, B = back + j * 0.4, s = Math.sin(camYaw + o), c = Math.cos(camYaw + o), cx = -s * B + c * sh, cy = -c * B - s * sh, lx = tx - cx, ly = ty - cy, w = camYaw + o + Math.atan2(after * 0.25 - sh, ahead + B), ws = Math.sin(w), wc = Math.cos(w), deep = lx * ws + ly * wc, side = lx * wc - ly * ws, his = (-cx * wc + cy * ws) / Math.max(0.3, -cx * ws - cy * wc) / half, apart = Math.max(0, 0.3 - Math.abs(side / Math.max(0.3, deep) / half - his)), out = Math.max(0, (Math.abs(side) + 0.7) / Math.max(0.3, deep) / half - 0.68);
          let hid = 0; const L = Math.hypot(lx, ly) || 1; for (let k = 0; k < block.length; k += 2) { const a = block[k] - cx, b = block[k + 1] - cy, u = (a * lx + b * ly) / L; if (u > 0.3 && u < L - 0.2 && Math.abs(a * ly - b * lx) / L < 0.55) hid++; }
          const back1 = Math.hypot(cx, cy) || 1, near1 = -(lx * cx + ly * cy) / back1, behind = h.ph === 'hold' && near1 < back1 - 0.1 && Math.abs(lx * cy - ly * cx) / back1 < 0.42 ? 9 : 0; // (at the back of whoever has him: he is not seen)
          const cost = behind + walls[i + 27] * 9 + out * 12 + apart * 4 + Math.min(2, hid) * 2.2 + Math.max(0, 1.5 - deep) * 2 + Math.abs(o) * 0.7 + j * 0.13 + Math.abs(o - wantO) * 0.9 + Math.abs(o - turned) * late + Math.abs(B - back - wantB) * 0.15; if (cost < best) { best = cost; wantO = o; wantB = B - back; }
        }
      } else if (!h) wantO = wantB = 0;
      st.lens = [camYaw, turned, off, wantO, wantB];
      turned += (wantO - turned) * ease(h ? 12 : 2.6, dt); off += (wantB - off) * ease(h ? 9 : 2.2, dt);
    }
    const inV = new THREE.Vector3(), rtV = new THREE.Vector3(); let paws4 = null, handYaw = 0, after = 0, both = 0, tall = 0;
    function lens(dt) {
      if (!dog) return; const slow = Math.min(dt, 0.1) * me.scale; fling(slow); if (body) { body.step(slow); body.lay(); }
      dt = Math.min(dt, 0.1);
      const k = clamp(st.v / RUN, 0, 1), d = ang(st.h - camYaw), hand = ang(g.cam.yaw - handYaw);
      camYaw = ang(camYaw + hand);
      const idle = g.clockT - (g.cam.lastInput || -9) > 1.2;
      const at = eyed() ? 0 : 1; // (it hangs back while somebody goes for him: he turns out of it, and they are seen to go by)
      { const on = st.owner === 'chase'; if (idle && st.v > 0.6 && (sent0 || Math.abs(d) < 2.3)) camYaw = ang(camYaw + (on ? clamp(d, -1, 1) : Math.sin(d)) * dt * mix(1.1, 2.7, k) * at); } // (after a turn out of somebody's way he is off to the side of the lens or towards it, and it comes round behind him all the same: left there, those before him were out of the picture, and nobody went for him for ten seconds)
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
        const room = Math.max(e, clamp(offT / 0.3, 0, 1)); back = mix(1.25, back, room); up = mix(0.5, up, e); ahead *= e; eye = mix(0.24, eye, e); want = mix(camera.aspect < 1 ? 48 : 34, want, room); // (off at a run, he has the room of a run at once, whichever way round the lens still is: side on he was longer than a phone's picture is wide)
      }
      // (the two of them; and whoever he took it from, near and tall, has a head as well: a step back, and the lens raised to it)
      tall += ((owner && !petter && st.v < 1.5 && intro >= INTRO && Math.hypot(owner.x - player.x, owner.y - player.y) < 2.6 ? 1 : 0) - tall) * ease(2, dt);
      back += 0.75 * both + 0.4 * tall; up += 0.12 * both; eye += 0.24 * tall;
      const slim = camera.aspect < 1, third = slim ? 0 : (stood * 0.8 + before * 0.2) * 0.34 * (1 - 0.6 * shotK); // (him on the near side of the picture; a phone's is no wider than he is long)
      back = mix(back, slim ? 1.15 : 1.3, before); up = mix(up, 0.52, before); eye = mix(eye, 0.46 + 0.16 * stood, before); ahead *= 1 - before; want = mix(want, slim ? 66 : 54, before) - 7 * nearK;
      shotK = end && end.placed ? shotK + (1 - shotK) * ease(2.4, dt) : 0; if (end && end.placed) camYaw = ang(camYaw + ang(end.yaw - camYaw) * ease(3, dt));
      for (const [q, w] of [[SHOT, shotK]]) { back = mix(back, q.back, w); up = mix(up, slim && q.tallUp || q.up, w); eye = mix(eye, slim && q.tallEye || q.eye, w); want = mix(want, slim ? q.tall : q.fov, w); }
      want = mix(want, want * 0.68, aimK); back = mix(back, back * 1.25, aimK); reframe(dt, back, Math.tan(fov * Math.PI / 360) * camera.aspect, sh, ahead); back += off; up += off * 0.12;
      // (it drops back faster than its angle narrows and comes in slower than it widens: between the two it goes no further than keeps him his size, nor ever nearer than it stands without)
      if (off > 0.01) back = Math.min(back, Math.max(back - off, Math.sqrt(Math.max(0, (LEAST / Math.tan(fov * Math.PI / 360)) ** 2 - (up - MID) ** 2 - sh * sh))));
      if (!camAt) camAt = new THREE.Vector3(player.x, player.y, player.z);
      const e = ease(13, dt); camAt.x += (player.x - camAt.x) * e; camAt.y += (player.y - camAt.y) * e; camAt.z += (player.z - camAt.z) * ease(7, dt);
      if (Math.hypot(camAt.x - player.x, camAt.y - player.y) > 3) camAt.set(player.x, player.y, player.z);
      bob += dt * st.v * 2.1;
      const sx = Math.sin(camYaw + over + turned), sy = Math.cos(camYaw + over + turned), look3 = W(camAt.x + sx * ahead + sy * after * 0.25, camAt.y + sy * ahead - sx * after * 0.25, camAt.z + eye + 0.012 * k * Math.sin(bob * 2)), from = W(camAt.x, camAt.y, camAt.z + 0.6), to = W(camAt.x - sx * back + sy * sh, camAt.y - sy * back - sx * sh, camAt.z + up);
      both += ((petter && petter.ph !== 'come' ? 1 : 0) - both) * ease(1.8, dt);
      if (both > 0.01) { const px = petter ? petter.x() : player.x, py = petter ? petter.y() : player.y, k = 0.42 * both; for (const v of [look3, to]) { v.x += (px - player.x) * k; v.z -= (py - player.y) * k; } } // (the two of them in the middle of it, not him)
      for (const v of [look3, to]) { v.x += sy * third; v.z += sx * third; }
      // (a wall behind him: up over him rather than into it, and nearer; a post is seen past, peek)
      const f = nav.clearFraction(from, to); if (f < 0.98) { const q = Math.max(0.3, f - 0.08); to.lerpVectors(from, to, q); to.y = Math.max(to.y, player.z + up + (1 - q) * 0.7); look3.lerp(W(player.x, player.y, player.z + MID), Math.min(1, (1 - q) * 1.5)); } if (end) to.y = Math.min(to.y, player.z + MID + 0.68 * Math.hypot(to.x - player.x, -to.z - player.y)); lensIn = f < 0.9; // (caught, never from over 35 degrees: his back and the top of a head)
      // (and down at him: over him and near, it looked past him)
      camera.up.set(Math.cos(camYaw) * roll * 0.12, 1, Math.sin(camYaw) * roll * 0.12); camera.position.copy(to); camera.lookAt(look3);
      // (his feet are in it: whatever the lens was at, it looks down as far as that takes)
      if (intro >= INTRO) { camera.updateMatrixWorld(); const t = Math.tan(camera.fov * Math.PI / 360); let y = 1; for (const b of paws4 || (paws4 = ['paw_f.L', 'paw_f.R', 'foot.L', 'foot.R'].map(n => dog.bone(n) || dog.bone(n.replace('.', ''))).filter(Boolean))) { b.getWorldPosition(inV); inV.y -= 0.03; inV.applyMatrix4(camera.matrixWorldInverse); y = Math.min(y, inV.y / Math.max(0.2, -inV.z) / t); } if (y < -0.95) camera.rotateX(Math.atan(0.95 * t) + Math.atan(y * t)); }
      // (whole in the picture, however the lens is swung: past the limit it goes along with him. A phone's is 0.8 m wide where he stands, and he was half out of it)
      { camera.updateMatrixWorld(); inV.copy(W(player.x, player.y, player.z + MID)).applyMatrix4(camera.matrixWorldInverse); const half = -inV.z * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, lim = half * (slim ? 0.16 : 0.62), off = Math.abs(inV.x) > lim ? inV.x - Math.sign(inV.x) * lim : 0;
        if (off && inV.z < -0.3) { rtV.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(off); camera.position.add(rtV); } }
      fov += (want - fov) * ease(4 + 8 * nearK, dt);
      if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      { const q = end ? !end.card && end.by : hunts.find(h => h.ph === 'leap'); if (q) clearLens(q.p); }
      if (end && end.at) { clearFront(); settle(slow); }
      if (end && end.take) { end.take = false; g.stage.dispatchEvent(new CustomEvent('dogphoto', { detail: [...end.at.keys(), { p: null }].map(q => [q.p ? rigOf(q.p) : owner.rig, q.p]) })); if (dog.dim) dog.dim(0.72); const c = g.snap(FLASH); if (dog.dim) dog.dim(1); if (c) card(c); }
      { const u = 1 - white / whiteOf; fade(ui.querySelector('.white'), whiteK * (1 - u) * (1 - u), 0.001, 1); if (end && end.card) end.card.style.setProperty('--k', clamp((end.cardT = (end.cardT ?? -dt) + dt) / 0.8, 0, 1).toFixed(3)); }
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
    // (from the lens to whoever goes for him, short of them by a step: walkers get out of a runner's way, and are not between the two and the one who has to see it)
    const line = [0, 0, 0, 0]; function aisle() {
      const h = !end && hunts.find(o => /wind|dash|leap/.test(o.ph) || /past|fall/.test(o.ph) && (!o.gone || o.t < 0.5)); if (!h) return null; const p = h.p, x = camera.position.x, y = -camera.position.z, dx = (p.rx ?? p.x) - x, dy = (p.ry ?? p.y) - y, L = Math.hypot(dx, dy); if (L < 1.5) return null;
      const k = (L - 0.8) / L; line[0] = x; line[1] = y; line[2] = x + dx * k; line[3] = y + dy * k; return line;
    }
    return me = { after: after_, aisle, get scale() { return slowT > 0 && !(end && end.card) ? NEAR.rate : 1; }, get glow() { const k = end ? clamp(end.T / 0.3, 0, 1) : 0; return k * k * (3 - 2 * k); }, shade: (rig, add) => !!body && body.shade(rig, add), get body() { return body; }, get ran() { return [...band, ...herd].map(q => q.p); }, get hunts() { return hunts; }, rigOf, why: p => `${huntT < 0 ? '' : 'not yet '}${rigOf(p) ? '' : 'far copy '}${seen1(p.x, p.y, camera.aspect < 1 ? 1 : 0.72) ? '' : 'not in the picture '}${inReach(p.x, p.y, p.z) ? 'could' : 'cannot'}`, /* (for a check: why whoever waits does not go) */ mayTouch, HUNT, NEAR, get end() { return end; }, free, get player() { return player; }, get caught() { return !!end; }, get photo() { return end && end.card ? end.card.querySelector('canvas') : null; }, bus, ready, peek, get room() { return intro < INTRO ? 1.6 : petter ? 0.15 : st.v < 2 ? 0.75 : 0.4; } /* (whoever comes to pet him has to reach him) */, get intro() { return intro; }, begin, home(h) { Object.assign(player, h); begin(); intro = INTRO; st.upMs = 1; still0 = false; ui.style.visibility = ''; g.stage.classList.remove('dog-wait', 'dog-end'); }, swap, step, lens, key, get on() { return st.on; }, state: st, bark, mouth, get owner() { return owner; }, get petter() { return petter; }, get dog() { return dog; }, get glove() { return glove; } };
  }
  return { create };
})();
