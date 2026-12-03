#!/usr/bin/env python3
"""The fares' words (web/game/fares.js) into web/i18n/{en,zh,ja}.json and keep.json: the passengers' lines (Japanese
said, the player's language under it), the places' names, the meter's and the menu's words. Run again after an edit
here: it replaces the keys it owns (fare.*, dyn.fare.*) and leaves every other key as it was."""
import json, os
W = os.path.join(os.path.dirname(__file__), '..', 'web', 'i18n')
# (id, line): [(ja, en, zh), ...]
LINES = {
 ('any', 'hello'): [
  ('{dest}までお願いします。', 'To {dest}, please.', '麻烦到{dest}。'),
  ('すみません、{dest}まで。急いでないので。', 'Sorry, {dest}. No rush.', '不好意思，去{dest}。不着急。'),
  ('{dest}の近くまで行ってもらえますか？', 'Could you take me near {dest}?', '能送我到{dest}附近吗？'),
  ('あ、よかった、空車！{dest}までお願いします。', "Oh good, you're free! {dest}, please.", '太好了，是空车！请到{dest}。'),
  ('{dest}まで。歩くにはちょっと疲れちゃって。', "{dest}. I'm too tired to walk it.", '去{dest}。走过去有点累了。'),
  ('こんばんは。{dest}まで、お願いできますか。', 'Good evening. {dest}, if you would.', '晚上好。能去{dest}吗？')],
 ('any', 'talk'): [
  ('今夜、人多いですね。', "Busy tonight, isn't it.", '今晚人真多啊。'),
  ('渋谷って、夜の方が好きなんです。', 'I like Shibuya better at night.', '我更喜欢晚上的涩谷。'),
  ('スクランブル、上から見るとすごいですよね。', "The Scramble's something from up high, isn't it.", '从上面看全向十字路口，真壮观。'),
  ('今日、ずっと立ちっぱなしで。座れてほっとします。', "On my feet all day. It's good to sit.", '今天站了一整天，能坐下真好。'),
  ('運転手さん、この辺は長いんですか？', 'Have you driven round here long?', '师傅，您在这一带开很久了吗？'),
  ('このあたり、また工事してますね。', "They're building round here again.", '这一带又在施工了。')],
 ('any', 'rain'): [
  ('雨、急に降ってきましたね。乗れてよかった。', 'The rain came on all at once. Glad I caught you.', '雨说下就下了。幸好打到车了。'),
  ('傘、持ってこなかったんですよ。', "I didn't bring an umbrella.", '我没带伞。')],
 ('any', 'bump'): [
  ('わっ！', 'Whoa!', '哇！'),
  ('ちょっと…大丈夫ですか？', 'Hey… is everything all right?', '喂……没事吧？'),
  ('いたっ…もう少し丁寧に、お願いします。', 'Ow… a little gentler, please.', '哎哟……请开稳一点。')],
 ('any', 'red'): [
  ('今の、赤でしたよね…？', "Wasn't that red…?", '刚才那是红灯吧……？'),
  ('えっ、信号…！', 'Wait, the light…!', '诶，红绿灯……！')],
 ('any', 'koban'): [
  ('交番の前で信号無視は…さすがにまずいですよ。', "Through a red right by the koban… that's bad.", '在派出所门口闯红灯……这可不太好。')],
 ('any', 'good'): [
  ('ありがとうございました。お釣りはいいです。', 'Thank you. Keep the change.', '谢谢。零钱不用找了。'),
  ('快適でした。お釣り、とっておいてください。', 'That was comfortable. Keep the change.', '坐得很舒服。零钱您留着吧。'),
  ('助かりました。お釣りはいいですよ。', "You've saved me. Keep the change.", '帮大忙了。零钱不用了。')],
 ('any', 'fair'): [
  ('ありがとうございます。細かいのはいいです。', 'Thanks. Never mind the coins.', '谢谢。零头不用找了。'),
  ('どうも。小銭はとっておいてください。', 'Thanks. Keep the coins.', '谢谢。零钱您留着。')],
 ('any', 'thanks'): [
  ('ありがとうございました。', 'Thank you.', '谢谢。')],
 ('any', 'rough'): [
  ('…ここで結構です。', '…This will do.', '……就到这儿吧。'),
  ('ちょうどで。…次はもう少し、安全にね。', 'The exact fare. …Drive safer next time.', '正好。……下次开稳点吧。')],
 ('any', 'out'): [
  ('えっ、ここで降りるんですか？…じゃあ、私も。', "Wait, you're getting out here? …Then so am I.", '诶，您要在这儿下车？……那我也下。'),
  ('あの…？もういいです、歩きます。', "Um…? Forget it, I'll walk.", '那个……？算了，我走着去。')],
 ('ishida', 'hello'): [
  ('終電、行っちゃいました…。とりあえず{dest}まで。始発まで、どこかで待ちます。', "Missed the last train… {dest} for now. I'll wait somewhere for the first one.", '末班车走了……先去{dest}吧。我找个地方等首班车。'),
  ('あれ、この前の運転手さん？…はい、また終電です。{dest}まで。', 'Oh, you again? …Yes, the last train again. {dest}.', '咦，是上次那位师傅？……是的，又错过末班车了。去{dest}。'),
  ('もう、この時間の常連ですね、僕たち。いつもの、{dest}まで。', "We're regulars at this hour now, you and me. {dest}, as usual.", '我们俩都快成这个钟点的常客了。老样子，去{dest}。')],
 ('ishida', 'talk'): [
  ('明日も朝礼なんですよ。八時半。…考えたくないな。', "Morning assembly again tomorrow. Eight thirty. …I'd rather not think about it.", '明天又有早会。八点半。……不想去想。'),
  ('課長の送別会で。断れなくて。いい人なんですけどね。', "My section chief's farewell party. Couldn't say no. He's a good man, really.", '科长的欢送会，推不掉。他人其实挺好的。')],
 ('ishida', 'bump'): [
  ('うっ…すみません、ちょっと飲みすぎてて。ゆっくりで。', "Urgh… sorry, I've had a bit much. Slowly, please.", '呃……不好意思，我喝得有点多。慢点开。')],
 ('ishida', 'bye'): [
  ('助かりました。…次は終電、間に合わせます。たぶん。', "You've saved me. …Next time I'll make the last train. Probably.", '帮大忙了。……下次我一定赶上末班车。大概吧。'),
  ('またお世話になりました。おやすみなさい。', "You've looked after me again. Good night.", '又麻烦您了。晚安。'),
  ('じゃあ、また。…いや、本当は、もう会わないほうがいいんですけどね。', "See you. …Well, it'd be better if we didn't, really.", '那，下次见。……不过说真的，最好还是别再见了。')],
 ('sora', 'hello'): [
  ('リハに遅れそう！{dest}まで…急いで、でも安全運転で！', "I'm late for soundcheck! {dest}… quick, but safely!", '彩排要迟到了！去{dest}……快一点，但要安全驾驶！'),
  ('あ、この前の運転手さん！今日もリハです、{dest}まで！', "Oh, it's you again! Soundcheck again, {dest}!", '啊，是上次的师傅！今天又要彩排，去{dest}！'),
  ('今日はワンマンなんです。{dest}まで、お願いします。…緊張する。', "Tonight's my own show. {dest}, please. …I'm nervous.", '今晚是我的专场。麻烦去{dest}。……好紧张。')],
 ('sora', 'talk'): [
  ('（小さく鼻歌）…あ、新曲です。まだ歌詞がなくて。', '(humming softly) …Oh, a new song. No words yet.', '（小声哼歌）……啊，是新歌。还没有歌词。'),
  ('渋谷の小さいライブハウス、どこも階段が狭いんですよね。ギター担いで。', 'Every little live house in Shibuya has narrow stairs. With a guitar on your back.', '涩谷的小型现场演出场地，楼梯都好窄。还得背着吉他。')],
 ('sora', 'bump'): [
  ('ギター！…あ、大丈夫そう。よかった。', "My guitar! …Oh, it's fine. Phew.", '我的吉他！……啊，好像没事。还好。')],
 ('sora', 'bye'): [
  ('間に合った！ありがとう！今夜、来てくださいね。', 'Made it! Thank you! Come tonight, okay?', '赶上了！谢谢！今晚来看哦。'),
  ('おかげで最近、遅刻してないんです。じゃあ！', "Thanks to you I haven't been late lately. Bye!", '多亏了您，最近都没迟到。拜拜！'),
  ('終わったら、また乗せてくださいね。行ってきます！', 'Pick me up again after, okay? Here I go!', '结束后再载我一程哦。我上了！')],
 ('kaneko', 'hello'): [
  ('{dest}まで。…昔はこの辺、私も流してたんですよ。四十年。', '{dest}. …I used to cruise these streets myself. Forty years.', '到{dest}。……以前我也在这一带跑车。四十年。'),
  ('おや、また君か。{dest}まで頼むよ。', 'Well, you again. {dest}, then.', '哟，又是你啊。到{dest}。'),
  ('{dest}まで。今日はどんな運転を見せてくれるのかな。', "{dest}. Let's see how you drive tonight.", '到{dest}。看看你今晚开得怎么样。')],
 ('kaneko', 'talk'): [
  ('宮益坂の上りは、早めにアクセルを踏むんだ。覚えておきなさい。', "On Miyamasu-zaka's climb, get on the throttle early. Remember that.", '上宫益坂的时候，要早点踩油门。记住了。'),
  ('昔はここに東急文化会館があってね。プラネタリウムに、よく子どもを乗せたもんだ。', 'The Tokyu Bunka Kaikan stood here once. I took many a child to its planetarium.', '这里以前有东急文化会馆。我常载孩子们去那里的天文馆。')],
 ('kaneko', 'red'): [
  ('今の、赤だったぞ。客を乗せてる時は、特にな。', 'That was red. Least of all with a fare aboard.', '刚才是红灯。载着客人的时候更不行。')],
 ('kaneko', 'bump'): [
  ('おっと。…ハンドルは、両手でな。', 'Whoa. …Both hands on the wheel.', '哎哟。……方向盘要双手握。')],
 ('kaneko', 'good'): [
  ('いい運転だ。二種免許、持ってるだろう？お釣りはとっておきなさい。', "Fine driving. You've a professional licence, haven't you? Keep the change.", '开得好。你有营运驾照吧？零钱留着吧。')],
 ('kaneko', 'rough'): [
  ('まあ、若いうちはな。…次はもっと丁寧に。', "Well, you're young. …Gentler next time.", '唉，年轻嘛。……下次开稳点。')],
}
WHO = {
 'ishida': (('終電のあとの石田さん', 'Ishida, after the last train', '末班车之后的石田先生'),
            ({'one': 'Misses the last train and goes as far as the meter takes him. One ride.', 'other': 'Misses the last train and goes as far as the meter takes him. {n} rides.'}, '错过末班车，能坐多远坐多远。载过 {n} 次。', '終電を逃して、行けるところまで。{n}回乗車。')),
 'sora': (('ギターを背負ったソラ', 'Sora, with her guitar', '背着吉他的空'),
          ({'one': 'Always late for soundcheck at a live house. One ride.', 'other': 'Always late for soundcheck at a live house. {n} rides.'}, '总是赶不上 Live House 的彩排。载过 {n} 次。', 'いつもライブハウスのリハに遅れそう。{n}回乗車。')),
 'kaneko': (('元運転手の金子さん', 'Mr Kaneko, who drove these streets', '退休司机金子先生'),
            ({'one': 'Forty years a Shibuya cabbie. He watches how you drive. One ride.', 'other': 'Forty years a Shibuya cabbie. He watches how you drive. {n} rides.'}, '在涩谷开了四十年出租车，会看你怎么开。载过 {n} 次。', '渋谷で四十年タクシーを流した人。運転をよく見ている。{n}回乗車。')),
}
# the places the map names (scene.labels inside the drive area), by the slug game.js farePlaces makes: (en, zh, ja)
PLACES = {
 'shibuya_crossing': ('Shibuya Crossing', '涩谷全向十字路口', 'スクランブル交差点'),
 'hachiko': ('Hachiko', '忠犬八公像', 'ハチ公前'),
 'center_gai': ('Center Gai', '中心街', 'センター街'),
 'shibuya_sky_229_m': ('SHIBUYA SKY', '涩谷天空观景台', '渋谷スカイ'),
 'cerulean_tower': ('Cerulean Tower', '蔚蓝塔', 'セルリアンタワー'),
 'seibu_shibuya': ('Seibu Shibuya', '西武涩谷店', '西武渋谷店'),
 'qfront': ('QFRONT', 'QFRONT 大楼', 'キューフロント'),
 'shibuya109': ('SHIBUYA109', '涩谷109', '渋谷109'),
 'shibuya_stream': ('Shibuya Stream', '涩谷 Stream', '渋谷ストリーム'),
 'shibuya_scramble_square': ('Shibuya Scramble Square', '涩谷 Scramble Square 大厦', '渋谷スクランブルスクエア'),
 'magnet_by_shibuya109': ('MAGNET by SHIBUYA109', 'MAGNET 大楼', 'マグネット'),
 'shibuya_hikarie': ('Shibuya Hikarie', '涩谷 Hikarie', '渋谷ヒカリエ'),
}
UI = {
 'fare.meter.vacant': ('For hire', '空车', '空車：流し中'),
 'fare.meter.hired': ('Hired', '载客中', '賃走：お客様乗車中'),
 'fare.meter.paid': ('Paid', '已付款', 'お支払い済み'),
 'fare.meter.here': ('Pull in here', '在此靠边', 'このあたりで停車'),
 'fare.meter.smooth': ('Smooth', '平稳', '快適'),
 'fare.meter.bumpy': ('Bumpy', '有点颠', '少し揺れる'),
 'fare.meter.rough': ('Rough', '很颠簸', '荒い'),
 'fare.meter.kept': ('Change kept · {tip}', '零钱归你 · {tip}', 'お釣り {tip} をいただく'),
 'fare.meter.tonight': ({'one': 'Tonight · one fare · {yen}', 'other': 'Tonight · {n} fares · {yen}'}, '今晚 · {n} 单 · {yen}', '今夜 · {n}組 · {yen}'),
 'fare.meter.none': ('Look for a raised hand at the kerb', '留意路边招手的人', '歩道で手を挙げる人を探して'),
 'fare.toast.to': ('<b>To {dest}</b> · {km} km by road', '<b>前往{dest}</b> · 车程 {km} 公里', '<b>{dest}まで</b> · 道のり {km} km'),
 'fare.toast.paid_tip': ('<b>Paid {paid}</b> · the change, {tip}, is yours', '<b>收到 {paid}</b> · 零钱 {tip} 归你', '<b>{paid} お支払い</b> · お釣り {tip} はあなたに'),
 'fare.toast.paid': ('<b>Paid {paid}</b>', '<b>收到 {paid}</b>', '<b>{paid} お支払い</b>'),
 'fare.menu.title': ("Tonight's fares", '今晚的载客', '今夜の営業'),
 'fare.menu.n': ('Fares', '单数', '組数'),
 'fare.menu.yen': ('Takings', '营收', '売上'),
 'fare.menu.tips': ('Change kept', '零钱小费', 'お釣り'),
 'fare.menu.how': ('A taxi taken from the traffic is lit for hire. Pull in beside someone with a hand up, and stop.',
                   '从车流里开走一辆出租车，顶灯就会亮起“空车”。在招手的人旁边停稳，即可载客。',
                   '車の流れから乗り込んだタクシーは空車ランプが灯ります。手を挙げた人の横に寄せて、停まりましょう。'),
}

def build():
    out = {'en': {}, 'zh': {}, 'ja': {}}
    keep = []
    for (who, line), rows in LINES.items():
        for i, (ja, en, zh) in enumerate(rows, 1):
            k = f'dyn.fare.{who}.{line}.ja.{i}'
            for l in out: out[l][k] = ja
            keep.append(k)
            k = f'dyn.fare.{who}.{line}.sub.{i}'
            out['en'][k] = en; out['zh'][k] = zh; out['ja'][k] = ja
    for who, ((ja, en, zh), (nen, nzh, nja)) in WHO.items():
        out['en'][f'dyn.fare.{who}.name'] = en; out['zh'][f'dyn.fare.{who}.name'] = zh; out['ja'][f'dyn.fare.{who}.name'] = ja
        out['en'][f'dyn.fare.{who}.note'] = nen; out['zh'][f'dyn.fare.{who}.note'] = {'other': nzh}; out['ja'][f'dyn.fare.{who}.note'] = {'other': nja}
    for slug, (en, zh, ja) in PLACES.items():
        out['en'][f'dyn.fare.place.{slug}'] = en; out['zh'][f'dyn.fare.place.{slug}'] = zh; out['ja'][f'dyn.fare.place.{slug}'] = ja
        k = f'dyn.fare.place_ja.{slug}'
        for l in out: out[l][k] = ja
        keep.append(k)
    for k, (en, zh, ja) in UI.items():
        out['en'][k] = en; out['zh'][k] = zh if not isinstance(en, dict) else {'other': zh}; out['ja'][k] = ja if not isinstance(en, dict) else {'other': ja}
    return out, keep

def main():
    out, keep = build()
    own = lambda k: k.startswith('fare.') or k.startswith('dyn.fare.')
    for l, add in out.items():
        p = os.path.join(W, f'{l}.json')
        d = json.load(open(p, encoding='utf8'))
        d = {k: v for k, v in d.items() if not own(k)}
        d.update(add)
        open(p, 'w', encoding='utf8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
    p = os.path.join(W, 'keep.json')
    k = json.load(open(p, encoding='utf8'))
    k['keep'] = [x for x in k['keep'] if not own(x)] + keep
    open(p, 'w', encoding='utf8').write(json.dumps(k, ensure_ascii=False, indent=1) + '\n')
    print(f'fare words: {sum(len(v) for v in out.values())} values, {len(keep)} kept the same in every language')

if __name__ == '__main__':
    main()
