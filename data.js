// 全部背負って下山（bokka-downhill）の文言とデータ。仕様の正本: ~/Desktop/claudecode/ideas/bokka-downhill.md
const BK_DATA = {
  MISSES: 2,
  TOP_M: 2450, BOT_M: 1200,   // 山小屋と登山口の標高
  // 荷物。w,h は世界の大きさ、m は重さ（揺れやすさ）、snd は落ちた時の音
  ITEMS: {
    kotatsu: { w: 70, h: 34, m: 1.4, snd: 'thud', ja: 'こたつ', en: 'kotatsu', who: { ja: '常連のおじいさん', en: 'Old regular' }, ok: { ja: 'なんで持って登ったんやろな', en: 'Why did I even bring it up here' }, ng: { ja: 'こたつは山の神にあげたんか', en: 'So the mountain god has my kotatsu now' } },
    nabe: { w: 56, h: 30, m: 1.1, snd: 'clang', ja: '大鍋', en: 'big pot', who: { ja: '小屋のおやじ', en: 'Hut owner' }, ok: { ja: '鍋、助かったわ', en: 'Pot made it. Thanks' }, ng: { ja: '鍋の音、小屋まで聞こえたで', en: 'We heard the pot from the hut' } },
    futon: { w: 64, h: 26, m: 0.8, snd: 'cloth', ja: '布団', en: 'futon', who: { ja: '山田さん', en: 'Mr. Yamada' }, ok: { ja: 'ふかふかのままや', en: 'Still fluffy' }, ng: { ja: '布団、谷で寝てるん？', en: 'Is my futon sleeping in the valley?' } },
    guitar: { w: 78, h: 22, m: 0.7, snd: 'thud', ja: 'ギター', en: 'guitar', who: { ja: '大学生', en: 'College kid' }, ok: { ja: '山で一回も弾いてないけど', en: 'Never played it once up there' }, ng: { ja: 'ギターは…？', en: 'My guitar...?' } },
    sleeping: { w: 50, h: 24, m: 0.6, snd: 'cloth', ja: '寝袋', en: 'sleeping bag', who: { ja: 'ソロの人', en: 'Solo hiker' }, ok: { ja: 'どうも', en: 'Thanks' }, ng: { ja: 'まあ、また買います', en: 'I will just buy another' } },
    sake: { w: 52, h: 22, m: 0.9, snd: 'glass', ja: '一升瓶', en: 'sake bottle', who: { ja: '宴会の幹事', en: 'Party host' }, ok: { ja: '割れてへん！今夜も飲める', en: 'Not broken! We drink tonight' }, ng: { ja: '山に飲ませたんか', en: 'You gave it to the mountain' } },
    suika: { w: 40, h: 34, m: 1.2, snd: 'thud', ja: 'スイカ', en: 'watermelon', who: { ja: '子ども', en: 'A kid' }, ok: { ja: 'まだ冷たい！', en: 'Still cold!' }, ng: { ja: 'スイカ割り、先にしたん？', en: 'You did the melon smash without me?' } },
    bonsai: { w: 40, h: 40, m: 0.8, snd: 'crash', ja: '盆栽', en: 'bonsai', who: { ja: '盆栽の先生', en: 'Bonsai master' }, ok: { ja: '枝ひとつ折れてない', en: 'Not a single twig broken' }, ng: { ja: '自然に還したんやね', en: 'Returned to nature, I see' } },
    maneki: { w: 34, h: 40, m: 0.7, snd: 'crash', ja: '招き猫', en: 'lucky cat', who: { ja: '売店のおばちゃん', en: 'Shop lady' }, ok: { ja: 'これで客が来る', en: 'Now customers will come' }, ng: { ja: '招いたのは不運やったか', en: 'Guess it beckoned bad luck' } },
    box: { w: 48, h: 34, m: 0.9, snd: 'thud', ja: '通販の箱', en: 'parcel', who: { ja: '小屋のバイト仲間', en: 'Hut coworker' }, ok: { ja: '中身はプロテインです', en: 'It is protein powder' }, ng: { ja: '天地無用って書いてたのに', en: 'It said THIS SIDE UP' } },
    pack: { w: 46, h: 44, m: 1.5, snd: 'thud', ja: 'おっちゃんのザック', en: 'angry guy\'s pack', who: { ja: 'ぶつけたおっちゃん', en: 'The guy you hit' }, ok: { ja: 'まあ、許したるわ', en: 'Fine. You are forgiven' }, ng: { ja: '二回目やぞ', en: 'That is twice now' } },
  },
  START: ['kotatsu'],
  // 小屋のおやじが追いかけて積む（出発からの秒）。最初は1個で安定、だんだん重くなる
  HAND: [{ k: 'futon', t: 9 }, { k: 'nabe', t: 18 }, { k: 'guitar', t: 28 }, { k: 'sleeping', t: 39 }],
  ADDS: ['sake', 'suika', 'bonsai', 'maneki', 'box'],
  // 称号。崩れた時は下りた標高差、着いた時は届けた数
  RANKS_FAIL: [
    { min: 0, ja: '小屋の前で崩れた', en: 'Collapsed at the hut door' },
    { min: 150, ja: 'まだ山の上', en: 'Still way up the mountain' },
    { min: 450, ja: '中腹で全部ばらまいた', en: 'Scattered it all mid-slope' },
    { min: 850, ja: '登山口が見えていた', en: 'Could see the trailhead' },
  ],
  RANKS_OK: [
    { min: 0, ja: '一人前の歩荷', en: 'A real porter' },
    { min: 9, ja: '山の運び屋', en: 'Mountain mover' },
    { min: 11, ja: '伝説の歩荷', en: 'Legendary porter' },
  ],
  TXT: {
    ja: {
      title: ['山小屋バイト', '全部背負って下山'], sub: '客の荷物を、一つも落とさず麓まで。', start: '背負って出発', how: '遊び方', lang: 'English',
      loading: '荷物を積んでいます', best: (n, m) => n ? `自己ベスト ${n}個 お届け` : `自己ベスト ${m}m 下山`,
      tutT: '左右になぞって体を傾ける', tutM: 'ドラッグか左右キーで体を傾ける',
      howH: '遊び方',
      howList: [
        '<b>左右になぞると、体が前後に傾く。</b>歩くのは勝手に進む。',
        '<b>荷物が前に傾いたら、体を後ろへ。</b>後ろに傾いたら前へ。揺れに合わせて、少し先に戻す。',
        '<b>傾きすぎると一番上が落ちる。落とした荷物は戻らない。</b>2個落としたら全部崩れる。',
        '最初の荷物は1個。小屋のおやじと休憩所の人が「ついでにこれも」と積んでくるので、だんだん揺れやすくなる。',
        '急な下り・木の段・風の吹く尾根は、手前で備える。',
      ],
      close: 'とじる', again: 'もう一回', save: '画像を保存', post: 'Xでポスト',
      alt: '標高', items: n => `${n}個`,
      pDrop: n => `${n}を落とした`, pAdd: n => `${n}が増えた`, pMonkey: 'サルが乗った', pMonkeyOff: 'サルが降りた', pStep: '段差', pWind: '尾根の風', pCollapse: '全部崩れた', pGoal: '登山口に着いた', pHit: 'いてっ',
      add: ['ついでにこれも', 'これもお願い', '下まで頼むわ'], hand: ['おーい、これも忘れとる', 'すまん、これもや', 'ついでやし、これも'], hitSay: ['いてっ', 'おい！', '何すんねん'], revenge: 'じゃあこれも持ってって', cheer: ['がんばれー', 'すご…', '写真いい？'],
      slip: { title: 'お届け明細', ok: 'お届け', ng: '落とした', done: '完了', fail: '崩落', from: '山小屋', to: '登山口' },
      resM: m => `${m}m 下山`, resN: n => `${n}個 お届け`,
      postText: (r) => r.goal ? `山小屋の荷物を背負って下山。麓まで${r.ok}個届けた。「${r.rank}」 #全部背負って下山 #ひまつぶし横丁` : `山小屋の荷物を背負って下山。標高${r.alt}mで全部崩れた。「${r.rank}」 #全部背負って下山 #ひまつぶし横丁`,
      cardTitle: '全部背負って下山',
    },
    en: {
      title: ['Mountain hut job', 'Carry It All Down'], sub: 'Bring every guest\'s stuff to the trailhead. Drop nothing.', start: 'Load up', how: 'How to play', lang: '日本語',
      loading: 'Loading the pack', best: (n, m) => n ? `Best: delivered ${n}` : `Best: ${m}m down`,
      tutT: 'Swipe left and right to lean', tutM: 'Drag or use arrow keys to lean',
      howH: 'How to play',
      howList: [
        '<b>Swipe left and right to lean your body.</b> Walking is automatic.',
        '<b>If the load tips forward, lean back.</b> If it tips back, lean forward. Bring it back a little early.',
        '<b>Tip too far and the top item falls. It never comes back.</b> Drop two and the whole pile collapses.',
        'You start with one item. The hut owner and rest stops keep adding "just one more", so the pile gets wobblier.',
        'Get ready before steep drops, log steps and windy ridges.',
      ],
      close: 'Close', again: 'Again', save: 'Save image', post: 'Post on X',
      alt: 'ALT', items: n => `${n}`,
      pDrop: n => `Dropped the ${n}`, pAdd: n => `+ ${n}`, pMonkey: 'A monkey hopped on', pMonkeyOff: 'Monkey left', pStep: 'Step', pWind: 'Ridge wind', pCollapse: 'Total collapse', pGoal: 'Trailhead!', pHit: 'Ouch',
      add: ['Take this too?', 'This one too, please', 'All the way down, thanks'], hand: ['Hey! You forgot this one', 'Sorry, this too', 'While you are at it...'], hitSay: ['Ouch', 'Hey!', 'What the'], revenge: 'Then carry mine too', cheer: ['Go go!', 'Whoa...', 'Can I get a photo?'],
      slip: { title: 'Delivery slip', ok: 'Delivered', ng: 'Dropped', done: 'DONE', fail: 'LOST', from: 'Hut', to: 'Trailhead' },
      resM: m => `${m}m down`, resN: n => `${n} delivered`,
      postText: (r) => r.goal ? `Carried the hut's stuff down the mountain. Delivered ${r.ok}. "${r.rank}" #CarryItAllDown` : `Carried the hut's stuff down the mountain. It all collapsed at ${r.alt}m. "${r.rank}" #CarryItAllDown`,
      cardTitle: 'Carry It All Down',
    },
  },
}
