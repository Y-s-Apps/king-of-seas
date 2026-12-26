// core.js — 釣りの物理と魚AI。描画・DOMに依存しない純粋なシミュレーション。
// 座標系: x=右, y=上（水面=0）, z=沖方向。力の単位は kgf、長さは m。
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (cur, tgt, rate, dt) => tgt + (cur - tgt) * Math.exp(-rate * dt);
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CFG = {
  lineStrength: 3.6, // ハリス2号の直線強度 kgf
  spool: 120, // 糸巻量 m
  butt: { x: 0, y: 3.5, z: 0.4 },
  rodLen: 4.4,
  reelSpeed: 1.9,
  reelStall: 4.6,
  dragMin: 0.22,
  dragMax: 4.6,
  net: { x: 0.95, z: 4.6, r: 1.2 },
  gravity: 9.8,
  rockK: 0.55,
  slipK: 2.3,
  turnK: 1.55,
  toughK: 1.8,
  abrK: 0.7,
  twK: 0.07,
  eB: 0.42,
  eG: 0.75,
  mouthK: 0.26,
  leapT: 1.05,
  furyT: 0.7,
  hotUp: 0.15, // 潮目で大きい魚が出やすくなる度合い
  madE: 0.05,
  rivalP: 0.4,
  rivalQ: 0.3,
  rivalT: 0.3,
  rivalG: 0.9,
  bait: 12, // 1回の釣行に持っていくエサの数
  gedoHot: 0.55, // 潮目の中での、外道の寄りにくさ
};
export const TOD_RATE = 1 / 34; // 1時間 = 34秒
export const SHAKE = 17; // エラ洗いで首を振る速さ（rad/s）。跳んでいる約1秒に2往復以上
export const TANA = [
  { m: 2, label: '浅い' },
  { m: 4, label: '中層' },
  { m: 7, label: '深い' },
];

// 魚種。plan は「引きの個性」: 行動の出やすさ・長さ・強さ。tough=まともに圧をかけて弱るまでの秒数の目安
// rock=根までの遠さ(m)。surge=走り出しの一瞬の強さ。far=[磯際, 沖] での出やすさ。flip=横走り中に切り返す確率
export const SPECIES = [
  {
    id: 'mebaru',
    name: 'メバル',
    kana: '目張',
    len: [17, 31],
    k: 0.018,
    pw: 1.75,
    tough: 5,
    vmax: 2.4,
    rock: 2.6,
    surge: 0.5,
    flip: 0,
    bite: [0.95, 2],
    nib: [1, 2],
    tana: [1.0, 1.2, 0.5],
    hours: { dawn: 1.1, day: 0.35, dusk: 1.2, night: 2.0 },
    weight: 1.0,
    far: [1.9, 0.15],
    note: '小気味よく何度も底へ突っ込む',
    plan: {
      open: ['dive'],
      w: { dive: 4, side: 2, cruise: 1.5 },
      dive: [1.0, 1.5, 1.0],
      side: [1.0, 1.5, 0.85],
      rest: [0.7, 1.2],
    },
  },
  {
    id: 'kurodai',
    name: 'クロダイ',
    kana: '黒鯛',
    len: [32, 56],
    k: 0.0172,
    pw: 2.75,
    tough: 9,
    vmax: 3.2,
    rock: 2.9,
    surge: 0.5,
    flip: 0.1,
    bite: [0.85, 1.5],
    nib: [2, 4],
    tana: [0.6, 1.2, 1.2],
    hours: { dawn: 1.2, day: 0.9, dusk: 1.2, night: 0.8 },
    weight: 1.0,
    far: [1.6, 0.45],
    note: 'コンコンと首を振り、しつこく底へ潜る',
    plan: {
      open: ['knock', 'dive'],
      w: { knock: 3, dive: 3.4, side: 3, cruise: 0.8 },
      dive: [1.5, 2.3, 0.9],
      knock: [1.1, 1.7, 0.5],
      side: [1.5, 2.3, 0.8],
      rest: [0.9, 1.6],
    },
  },
  {
    id: 'madai',
    name: 'マダイ',
    kana: '真鯛',
    len: [38, 78],
    k: 0.017,
    pw: 2.0,
    tough: 13,
    vmax: 3.8,
    rock: 4.4,
    surge: 1.0,
    fury: 1.0,
    flip: 0.15,
    bite: [0.9, 1.6],
    nib: [1, 3],
    tana: [0.4, 1.0, 1.5],
    hours: { dawn: 1.4, day: 1.0, dusk: 1.1, night: 0.4 },
    weight: 1.45,
    far: [0.4, 1.7],
    note: '一気に走り、休み、また走る「三段引き」',
    plan: {
      open: ['run3'],
      w: { run3: 4, knock: 2, side: 1.5, cruise: 1, dive: 1 },
      dash: [1.6, 2.2, 1.1],
      dive: [1.2, 1.8, 0.85],
      knock: [0.9, 1.4, 0.45],
      side: [1.4, 2.0, 0.85],
      rest: [1.0, 1.7],
    },
  },
  {
    id: 'suzuki',
    name: 'スズキ',
    kana: '鱸',
    len: [48, 96],
    k: 0.0084,
    pw: 1.68,
    tough: 12,
    vmax: 4.4,
    rock: 5.0,
    surge: 0.5,
    flip: 0.45,
    bite: [0.75, 1.2],
    nib: [0, 1],
    tana: [1.7, 0.9, 0.3],
    hours: { dawn: 1.2, day: 0.45, dusk: 1.4, night: 1.5 },
    weight: 1.5,
    far: [1.1, 0.9],
    note: '水面を割ってエラ洗い。糸を張りすぎても緩めても外れる',
    plan: {
      open: ['side', 'rise'],
      w: { rise: 3.4, side: 4.2, charge: 1.2, dash: 1.2 },
      dash: [1.4, 2.0, 1.1],
      side: [1.6, 2.5, 0.95],
      charge: [0.8, 1.3, 0.7],
      rest: [0.9, 1.5],
    },
  },
  {
    id: 'ishidai',
    name: 'イシダイ',
    kana: '石鯛',
    len: [36, 66],
    k: 0.0205,
    pw: 2.55,
    tough: 13,
    vmax: 3.0,
    rock: 3.4,
    surge: 1.0,
    fury: 1.5,
    flip: 0,
    bite: [0.7, 1.15],
    nib: [2, 5],
    tana: [0.15, 0.6, 1.4],
    hours: { dawn: 0.7, day: 1.5, dusk: 0.6, night: 0.1 },
    weight: 1.75,
    far: [1.5, 0.35],
    note: '根に向かって重く締め込む。止められるか',
    plan: {
      open: ['dive', 'side'],
      w: { dive: 4.6, side: 3, knock: 1.6 },
      dive: [1.9, 2.8, 1.0],
      knock: [0.8, 1.2, 0.7],
      side: [1.6, 2.4, 0.95],
      rest: [0.8, 1.3],
    },
  },
  {
    id: 'hiramasa',
    name: 'ヒラマサ',
    kana: '平政',
    len: [62, 112],
    k: 0.0096,
    pw: 1.8,
    tough: 16,
    vmax: 6.2,
    rock: 8.0,
    surge: 0.7,
    flip: 0.35,
    bite: [0.6, 1.0],
    nib: [0, 0],
    tana: [1.0, 1.1, 0.5],
    hours: { dawn: 1.7, day: 0.7, dusk: 0.9, night: 0.05 },
    weight: 1.1, // 大物4種は、種類が増えても3割ほどは回ってくるように重くしてある
    far: [0.05, 2.3],
    note: '止まらない。沖の根へ一気に突っ走る',
    plan: {
      open: ['dash'],
      w: { dash: 4.6, side: 3.6, dive: 1.4, charge: 0.8 },
      dash: [2.6, 3.8, 1.05],
      side: [2.0, 3.0, 0.95],
      dive: [1.4, 2.0, 0.9],
      charge: [0.8, 1.4, 0.9],
      rest: [0.8, 1.3],
    },
  },
  {
    id: 'mejina',
    name: 'メジナ',
    kana: '眼仁奈',
    len: [22, 52],
    k: 0.0182,
    pw: 2.7,
    tough: 9,
    vmax: 3.7,
    rock: 3.0,
    surge: 0.8,
    flip: 0.1,
    bite: [0.75, 1.25],
    nib: [1, 3],
    tana: [1.5, 1.3, 0.5],
    hours: { dawn: 1.4, day: 1.3, dusk: 1.2, night: 0.15 },
    weight: 1.15,
    far: [1.6, 0.7],
    note: '足元の根へ、鋭く何度も締め込む',
    plan: {
      open: ['dive', 'side'],
      w: { dive: 4.2, side: 3, dash: 0.8 },
      dive: [1.2, 1.9, 1.05],
      side: [1.2, 1.9, 0.95],
      dash: [1.0, 1.5, 1.0],
      rest: [0.7, 1.1],
    },
  },
  {
    id: 'isaki',
    name: 'イサキ',
    kana: '伊佐木',
    len: [22, 46],
    k: 0.0138,
    pw: 2.2,
    tough: 7,
    vmax: 3.6,
    rock: 4.6,
    surge: 0.6,
    flip: 0.3,
    bite: [0.8, 1.35],
    nib: [1, 2],
    tana: [0.5, 1.3, 1.5],
    hours: { dawn: 1.0, day: 0.35, dusk: 1.5, night: 1.7 },
    weight: 1.0,
    far: [0.6, 1.5],
    note: '小気味よく横へ走り、向きを変える',
    plan: {
      open: ['side'],
      w: { side: 4, dash: 2, dive: 1.6, cruise: 0.8 },
      side: [1.1, 1.8, 0.95],
      dash: [1.1, 1.6, 1.0],
      dive: [1.0, 1.5, 0.9],
      rest: [0.7, 1.2],
    },
  },
  {
    id: 'aji',
    name: 'マアジ',
    kana: '真鯵',
    len: [16, 38],
    k: 0.0126,
    pw: 2.0,
    tough: 4.5,
    vmax: 3.6,
    rock: 5.0,
    surge: 0.5,
    flip: 0.5,
    bite: [0.75, 1.3],
    nib: [1, 3],
    tana: [1.0, 1.4, 0.8],
    hours: { dawn: 1.6, day: 0.45, dusk: 1.6, night: 1.2 },
    weight: 1.05,
    far: [0.9, 1.2],
    note: '右へ左へ走り回る。口が弱いので竿でいなす',
    plan: {
      open: ['side'],
      w: { side: 5, dive: 1, cruise: 1.2 },
      side: [0.9, 1.5, 1.0],
      dive: [0.8, 1.2, 0.8],
      rest: [0.6, 1.0],
    },
  },
  {
    id: 'kasago',
    name: 'カサゴ',
    kana: '笠子',
    len: [15, 31],
    k: 0.0192,
    pw: 2.3,
    tough: 4.5,
    vmax: 2.2,
    rock: 1.9,
    surge: 1.0,
    flip: 0,
    bite: [1.0, 1.9],
    nib: [0, 1],
    tana: [0.08, 0.45, 1.9],
    hours: { dawn: 0.9, day: 0.8, dusk: 1.1, night: 1.6 },
    weight: 0.9,
    far: [1.9, 0.2],
    note: '掛かった瞬間に根へもぐる。最初の一瞬が勝負',
    plan: {
      open: ['dive'],
      w: { dive: 5, side: 1, cruise: 1.5 },
      dive: [1.0, 1.6, 1.05],
      side: [0.8, 1.2, 0.8],
      rest: [0.8, 1.3],
    },
  },
  // ---- 外道 ---- 釣りたくない魚。gedo=釣ってしまった時に減るエサの数、why=その理由
  {
    id: 'fugu',
    name: 'フグ',
    kana: '河豚',
    gedo: 3,
    why: '丈夫な歯で、まわりのエサまでかじられた',
    len: [9, 18],
    k: 0.031,
    pw: 1.5,
    tough: 2.6,
    vmax: 1.6,
    rock: 6.0,
    surge: 0.2,
    flip: 0,
    bite: [0.95, 1.5],
    nib: [2, 4],
    tana: [1.2, 1.3, 1.0],
    hours: { dawn: 1.0, day: 1.08, dusk: 1.0, night: 0.8 },
    weight: 1.35,
    far: [1.2, 0.75],
    note: '小さく首を振るだけ',
    plan: {
      open: ['knock'],
      w: { knock: 3, side: 1.5, cruise: 2 },
      knock: [0.7, 1.1, 0.6],
      side: [0.7, 1.1, 0.7],
      rest: [0.7, 1.1],
    },
  },
  {
    id: 'suzume',
    name: 'スズメダイ',
    kana: '雀鯛',
    gedo: 2,
    why: '群れが寄ってきて、エサを荒らされた',
    len: [9, 17],
    k: 0.024,
    pw: 1.7,
    tough: 2.4,
    vmax: 1.9,
    rock: 5.0,
    surge: 0.3,
    flip: 0.3,
    bite: [0.9, 1.4],
    nib: [2, 4],
    tana: [1.4, 1.0, 0.3],
    hours: { dawn: 0.9, day: 1.2, dusk: 0.8, night: 0.05 },
    weight: 0.72,
    far: [1.4, 0.4],
    note: '軽くふるえるだけ',
    plan: {
      open: ['side'],
      w: { side: 3, dive: 1.5, cruise: 2 },
      side: [0.7, 1.1, 0.8],
      dive: [0.7, 1.0, 0.8],
      rest: [0.6, 1.0],
    },
  },
  {
    id: 'kyusen',
    name: 'キュウセン',
    kana: '求仙',
    gedo: 2,
    why: '針をのみこまれ、外すのに手間取った',
    len: [13, 27],
    k: 0.0118,
    pw: 1.8,
    tough: 3.2,
    vmax: 2.2,
    rock: 3.0,
    surge: 0.4,
    flip: 0.1,
    bite: [0.95, 1.5],
    nib: [2, 3],
    tana: [0.3, 0.9, 1.6],
    hours: { dawn: 0.6, day: 1.2, dusk: 0.5, night: 0.02 },
    weight: 0.8,
    far: [1.4, 0.5],
    note: '底へ小さく突っ込む',
    plan: {
      open: ['dive'],
      w: { dive: 3, side: 2, cruise: 1.6 },
      dive: [0.8, 1.2, 0.9],
      side: [0.7, 1.1, 0.8],
      rest: [0.7, 1.1],
    },
  },
  {
    id: 'aigo',
    name: 'アイゴ',
    kana: '藍子',
    gedo: 2,
    why: '毒のとげに気をつけて外す間に、エサを荒らされた',
    len: [22, 40],
    k: 0.0168,
    pw: 2.6,
    tough: 7,
    vmax: 3.2,
    rock: 3.4,
    surge: 0.7,
    flip: 0.2,
    bite: [0.75, 1.2],
    nib: [2, 3],
    tana: [0.9, 1.3, 0.8],
    hours: { dawn: 0.9, day: 1.1, dusk: 1.1, night: 0.6 },
    weight: 0.56,
    far: [1.2, 0.7],
    note: '本命と間違えるほど、力強く突っ込む',
    plan: {
      open: ['dive'],
      w: { dive: 3, side: 3, knock: 1 },
      dive: [1.1, 1.7, 1.0],
      side: [1.1, 1.7, 0.95],
      knock: [0.8, 1.2, 0.6],
      rest: [0.8, 1.2],
    },
  },
  {
    id: 'bora',
    name: 'ボラ',
    kana: '鯔',
    gedo: 2,
    why: '大きな体で暴れて、足元のエサを散らされた',
    len: [36, 62],
    k: 0.0104,
    pw: 1.9,
    tough: 9,
    vmax: 4.0,
    rock: 6.0,
    surge: 0.5,
    flip: 0.4,
    bite: [0.85, 1.3],
    nib: [2, 3],
    tana: [1.4, 0.7, 0.2],
    hours: { dawn: 1.0, day: 0.9, dusk: 1.0, night: 1.0 },
    weight: 0.66,
    far: [1.1, 0.8],
    note: '重くて速く、高く跳ぶ。大物かと思ったら',
    plan: {
      open: ['side'],
      w: { side: 4, dash: 2.2, rise: 1.6, cruise: 0.8 },
      side: [1.4, 2.1, 0.95],
      dash: [1.3, 1.9, 1.05],
      rest: [0.9, 1.4],
    },
  },
];
export const TARGETS = SPECIES.filter((s) => !s.gedo); // 狙う魚（魚拓帳の判を集める相手）
export const GEDO = SPECIES.filter((s) => s.gedo);
export const SP = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export function todBand(h) {
  return h >= 4.3 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 16.2 ? 'day' : h >= 16.2 && h < 19.2 ? 'dusk' : 'night';
}
// 投げた距離の区分。遠いほど大物が回るが、糸が長いぶん勝負も長い。「潮目」は海に見えている筋だけに使い、区分の名前には使わない
export const ZONES = [
  { to: 15, d: 12, name: '磯際', sub: '根魚と石鯛' },
  { to: 24, d: 19, name: 'かけ上がり', sub: '何でも来る' },
  { to: 99, d: 30, name: '沖の深み', sub: '大物が回る' },
];
export const zoneOf = (d) => ZONES.find((z) => d < z.to);
export const farK = (d) => clamp((d - 11) / 20, 0, 1);
export const TOD_LABEL = { dawn: '朝まずめ', day: '日中', dusk: '夕まずめ', night: '夜' };
// どの魚が来るかの重み。記録帳の手がかりも同じ式から作るので、書いてあることと実際の確率がずれない
export const fishWeights = (band, tana, fk, gedo = 1) =>
  SPECIES.map((s) => s.weight * s.tana[tana] * s.hours[band] * lerp(s.far[0], s.far[1], fk) * (s.gedo ? gedo : 1));
// 外道が食ってくる割合。投げる前の「外道が多い」の表示も、実際の抽選と同じ式から出す
export const gedoShare = (band, tana, d, hot = false) => {
  const w = fishWeights(band, tana, farK(d), hot ? CFG.gedoHot : 1),
    sum = (f) => w.reduce((a, x, i) => a + (f(SPECIES[i]) ? x : 0), 0);
  return sum((s) => s.gedo) / sum(() => true);
};
export const spotOdds = (id, band, tana, d, q0 = 0, q1 = 1, hot = false) => {
  // q0〜q1=大きさの範囲（0=その魚種の最小、1=最大）
  const fk = farK(d),
    w = fishWeights(band, tana, fk, hot ? CFG.gedoHot : 1),
    lo = 0.3 * fk + (hot ? CFG.hotUp : 0),
    u = (q) => clamp((Math.pow(q, 1 / 1.55) - lo) / (1 - lo), 0, 1);
  return (w[SPECIES.findIndex((s) => s.id === id)] / w.reduce((a, b) => a + b, 0)) * (u(q1) - u(q0));
};
// ---- アタリの型 ---- nib=前アタリの列 [押さえる秒, 強さ, 次までの秒]、gap=次の前アタリまで、lag=沈んだと分かるまでの遅れ（その分だけアワセの時間を足す）
export const BITES = {
  mebaru: {
    say: 'ブルブル震え、斜めに沈む',
    nib: () => [[0.5, 0.1, 0]],
    tremble: 1,
    gap: [0.8, 1.4],
    hz: 760,
    lag: 0.02,
  },
  kurodai: {
    say: 'モゾッと押さえ、じわり沈む',
    nib: (s) => [[s.R(0.4, 0.58), s.R(0.24, 0.34), 0]],
    soft: 1,
    gap: [0.95, 1.5],
    hz: 330,
    lag: 0.16,
  },
  madai: {
    say: 'ツンツンと2度、深く沈む',
    nib: () => [
      [0.07, 0.85, 0.17],
      [0.07, 0.95, 0],
    ],
    gap: [0.75, 1.4],
    hz: 520,
    lag: 0,
  },
  suzuki: { say: '横へ滑り、そのまま沈む', nib: () => [[0.6, 0.1, 0]], slide: 1, gap: [0.8, 1.2], hz: 420, lag: 0.1 },
  ishidai: { say: 'コツコツと硬く、段々に沈む', nib: () => [[0.05, 1.15, 0]], gap: [0.46, 0.46], hz: 980, lag: 0.14 },
  hiramasa: { say: '前ぶれなし。一瞬で消える', nib: () => [[0.07, 0.6, 0]], gap: [0.8, 1.2], hz: 520, lag: 0 },
  mejina: { say: 'じわっと押さえ、一気に消し込む', nib: () => [[0.42, 0.42, 0]], soft: 1, gap: [0.8, 1.2], hz: 430, lag: 0.16 },
  isaki: { say: 'トンと叩き、斜めに引き込む', nib: () => [[0.09, 0.7, 0]], gap: [0.7, 1.1], hz: 600, lag: 0.02 },
  aji: { say: 'プルッと短く震え、すっと沈む', nib: () => [[0.26, 0.2, 0]], tremble: 1, gap: [0.8, 1.2], hz: 820, lag: 0.02 },
  kasago: { say: 'ゴンと押さえ、重く沈む', nib: () => [[0.16, 1.0, 0]], gap: [0.6, 0.9], hz: 300, lag: 0.06 },
  // 外道は、つつく回数が多い。フグ、スズメダイ、キュウセンは、ウキが沈みきらない
  fugu: {
    say: 'チョンチョンと何度もつつき、半分だけ沈む',
    nib: () => [
      [0.05, 0.5, 0.1],
      [0.05, 0.4, 0.08],
      [0.05, 0.5, 0.13],
      [0.05, 0.4, 0],
    ],
    gap: [0.62, 0.85],
    hz: 1100,
    lag: 0,
    half: 1, // 沈みきらない
  },
  suzume: { say: 'ピクピクと細かく揺れ続け、沈みきらない', nib: () => [[0.5, 0.14, 0]], tremble: 1, gap: [0.58, 0.64], hz: 1200, lag: 0, half: 1 },
  kyusen: { say: 'ツツッと横へ引き、沈みきらない', nib: () => [[0.4, 0.14, 0]], slide: 1, gap: [0.62, 0.9], hz: 900, lag: 0, half: 1 },
  aigo: {
    say: 'ツンツンツンと3度、鋭く沈む',
    nib: () => [
      [0.06, 0.8, 0.14],
      [0.06, 0.8, 0.14],
      [0.06, 0.9, 0],
    ],
    gap: [0.85, 1.2],
    hz: 560,
    lag: 0,
    tell: '3度つついて沈んだ', // 沈みきる外道。沈む前の動きで見分ける
  },
  bora: { say: 'モゾモゾと長く迷い、横へ走る', nib: () => [[0.7, 0.24, 0]], soft: 1, gap: [0.95, 1.2], hz: 280, lag: 0.2, tell: '迷って横へ走った' },
};
export function seabedDepth(z) {
  return 2.6 + 6.6 * sstep(3, 24, z) + 1.2 * sstep(24, 60, z);
}

export function makeFish(sp, u, rng) {
  // u: 0..1 のサイズ抽選値（大物ほど希少）
  const len = sp.len[0] + (sp.len[1] - sp.len[0]) * Math.pow(u, 1.55);
  const kg = (sp.k * len * len * len * (0.94 + 0.12 * rng())) / 1000;
  const big = (len - sp.len[0]) / (sp.len[1] - sp.len[0]);
  return {
    sp,
    len,
    kg,
    big,
    F: sp.pw * Math.pow(kg, 0.75),
    tough: sp.tough * (0.8 + 0.6 * big),
    x: 0,
    y: -3,
    z: 20,
    vx: 0,
    vy: 0,
    vz: 0,
    dx: 0,
    dy: 0,
    dz: 1,
    hx: 0,
    hy: 0,
    hz: 1,
    E: 1,
    act: null,
    queue: [],
    thrust: 0,
    bend: 0,
    phase: 0,
    roll: 0,
    air: false,
    gape: 0,
  };
}

const REELS = new Set(['reel', 'chance', 'slack', 'lead']); // 助言のうち「真ん中で巻く」もの
export class Sim {
  constructor(opt = {}) {
    this.rng = makeRng(opt.seed ?? 12345);
    this.events = [];
    this.tod = opt.tod ?? 5.7;
    this.todRate = opt.todRate ?? TOD_RATE;
    this.time = 0;
    this.wind = { x: 0.8, z: -0.4, s: 1, tgt: 2 + this.rng() * 3, ang: this.rng() * 6.28 };
    this.tana = 1;
    this.bait = CFG.bait;
    this.input = { hold: false, rodX: 0, rodY: 0, drag: 0.4 };
    this.forceSpecies = opt.forceSpecies || null;
    this.forceSize = opt.forceSize ?? null;
    this.hot = { x: 0, z: 18, r: 3.6, t: 0, vx: 0.1, vz: 0 };
    this.moveHot();
    this.toReady();
  }
  R(a, b) {
    return a + (b - a) * this.rng();
  }
  emit(type, data = {}) {
    this.events.push({ type, t: this.time, ...data });
  }
  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }

  moveHot() {
    const h = this.hot,
      x0 = h.x,
      z0 = h.z;
    for (let i = 0; i < 6; i++) {
      const a = this.R(-0.2, 0.2),
        d = this.R(13, 30);
      h.x = Math.sin(a) * d;
      h.z = Math.cos(a) * d;
      if (Math.hypot(h.x - x0, h.z - z0) > 6) break; // 前と同じ場所には出さない
    }
    Object.assign(h, { t: this.R(70, 110), vx: this.R(-0.05, 0.05), vz: this.R(-0.05, 0.05), k: 0 });
  }
  inTide(x, z) {
    return Math.hypot(x - this.hot.x, z - this.hot.z) < this.hot.r + 1.2;
  }
  // 潮目は、ねらい始めてから決着まで動かさない。見えている範囲（左右12度、12〜31m）から出さず、消える時は薄れてから次へ移る
  stepTide(dt) {
    const h = this.hot,
      lock = this.state !== 'ready' || this.aiming;
    h.t -= dt;
    h.k = clamp((h.k || 0) + (h.t < 0 && !lock ? -dt / 1.6 : dt / 2.2), 0, 1);
    if (lock) return;
    h.x += h.vx * dt;
    h.z += h.vz * dt;
    const d = Math.hypot(h.x, h.z);
    if (Math.abs(Math.atan2(h.x, h.z)) > 0.21) h.vx = -Math.sign(h.x) * Math.abs(h.vx);
    if (d < 12.5) h.vz = Math.abs(h.vz);
    else if (d > 30.5) h.vz = -Math.abs(h.vz);
    if (h.t < 0 && h.k <= 0) this.moveHot();
  }
  // エサは、魚に取られた時だけ減る。魚が来ていない時の投げ直しと、外道をかわした時には減らない
  useBait(n) {
    const had = this.bait;
    this.bait = Math.max(0, had - n);
    this.emit('bait', { n: had - this.bait, left: this.bait });
    return { from: had, to: this.bait };
  }
  // 仕掛けを入れたまま、エサだけ取られた時。残りがあれば付け直して続け、無ければその場で終わり
  lostBait() {
    const b = this.bite;
    this.fish = null;
    this.slip = 0;
    b.seq = null;
    b.dir = 0;
    if (!this.gentle) this.useBait(1); // 最初の1匹を釣るまでは減らさない
    Object.assign(b, { phase: this.bait ? 'wait' : 'empty', t: 0, wait: this.R(4, 8) });
    if (!this.bait) this.emit('nobait');
  }
  // 下へはじいて、エサを魚の口から引き離す。外道なら、つついている間でも沈んだ後でも、エサは減らない。
  // 本命だと、エサを1つ取られて魚は離れる（見分けずに全部かわして待つのが得にならないように）
  pullAway() {
    const b = this.bite,
      f = this.fish;
    if (this.state !== 'drift' || !f || (b.phase !== 'nibble' && b.phase !== 'bite')) return false;
    if (!f.sp.gedo) {
      this.emit('spook', { sp: f.sp.id, free: this.gentle });
      this.lostBait();
      return true;
    }
    this.emit('dodge', { sp: f.sp.id });
    this.fish = null;
    this.slip = 0;
    // clear: かわした後は、しばらく外道が寄りにくい
    Object.assign(b, { phase: 'wait', t: 0, wait: this.R(3, 6), seq: null, dir: 0, clear: 0.35 });
    return true;
  }
  toReady() {
    this.state = 'ready';
    this.fish = null;
    this.rig = { x: 0, y: 5.2, z: 3, vx: 0, vy: 0, vz: 0, dip: 0, dipV: 0, under: 0, ox: 0, oz: 0, oy: 0, tl: 0 };
    this.T = 0;
    this.L = 0;
    this.D = 0;
    this.slip = 0;
    this.reelV = 0;
    this.rodPitch = 0.9;
    this.rodYaw = 0;
    this.faceYaw = 0;
    this.rx = 0;
    this.ry = 0;
  }
  // ---- キャスト ----
  landing(power, aim) {
    const d = 9 + 25 * power,
      ang = clamp(aim, -1, 1) * 0.42,
      tof = 0.95 + d * 0.032;
    return { ang, tof, x: Math.sin(ang) * d + this.wind.x * tof * 0.3, z: Math.cos(ang) * d + this.wind.z * tof * 0.3 };
  } // 風に流された先の着水点
  cast(power, aim) {
    if (this.state !== 'ready' || !this.bait) return false;
    const p = clamp(power, 0, 1),
      g = 7.6,
      { x: tx, z: tz, ang, tof } = this.landing(p, aim);
    const sx = 0,
      sy = 6.6,
      sz = 2.6;
    Object.assign(this.rig, {
      x: sx,
      y: sy,
      z: sz,
      vx: (tx - sx) / tof,
      vz: (tz - sz) / tof,
      vy: (0 - sy + 0.5 * g * tof * tof) / tof,
      g,
    });
    this.faceYaw = ang;
    this.state = 'casting';
    this.castDist = Math.hypot(tx, tz);
    this.emit('cast', { power: p });
    return true;
  }
  retrieve() {
    if (this.state === 'drift') {
      this.pullAway(); // 魚がつついている間の回収は、かわすのと同じ扱い
      this.emit('retrieve');
      this.toReady();
    }
  }

  pickFish() {
    const band = todBand(this.tod),
      dist = Math.hypot(this.rig.x, this.rig.z),
      fk = farK(dist),
      rv = !this.gentle && !this.forceSpecies && this.rival;
    const near = !!rv && ZONES[rv.zone] === zoneOf(dist);
    this.rematch = near && this.rng() < CFG.rivalP + CFG.rivalQ * (this.missed || 0);
    if (near) this.missed = (this.missed || 0) + (this.rematch ? 0 : 1); // 逃した大物は、逃した距離へ投げた時だけ会える。その距離で3度目のアタリまでには必ず食ってくる（掛けるまでは数え直さない）
    let sp = this.rematch ? SP[rv.sp] : this.forceSpecies ? SP[this.forceSpecies] : null;
    const inHot = this.inTide(this.rig.x, this.rig.z);
    if (!sp) {
      const w = fishWeights(band, this.tana, fk, (inHot ? CFG.gedoHot : 1) * (this.bite?.clear || 1)).map((v, i) =>
        this.gentle && !['mebaru', 'kurodai'].includes(SPECIES[i].id) ? 0 : v,
      );
      let r = this.rng() * w.reduce((a, b) => a + b, 0);
      sp = SPECIES[0];
      for (let i = 0; i < w.length; i++) {
        r -= w[i];
        if (r <= 0) {
          sp = SPECIES[i];
          break;
        }
      }
    }
    const lo = 0.3 * fk + (inHot ? CFG.hotUp : 0),
      u = this.rematch
        ? Math.pow((rv.len - sp.len[0]) / (sp.len[1] - sp.len[0]), 1 / 1.55)
        : (this.forceSize ?? clamp(lo + this.rng() * (1 - lo), 0, 1) * (this.gentle ? 0.55 : 1)); // gentle: 最初の1匹だけは小ぶりで素直な魚
    const f = makeFish(sp, u, this.rng);
    if (this.rematch) f.worn = Math.min(3, rv.met); // 前のやりとりの疲れ。逃すたびに（3度目まで）、竿さばきで弱りやすく、向け直しやすくなる。力は落ちないので、押しっぱなしでは釣れないまま
    const a = this.R(0, 6.28); // 沖側から寄ってくる
    f.x = this.rig.x + Math.cos(a) * 5.5;
    f.z = this.rig.z + Math.abs(Math.sin(a)) * 5 + 1.5;
    f.y = -TANA[this.tana].m - this.R(0, 0.8);
    return f;
  }
  startDrift() {
    this.state = 'drift';
    const r = this.rig;
    r.y = 0;
    r.dip = 0;
    r.dipV = -3.2;
    r.sink = 0;
    const inHot = this.inTide(r.x, r.z);
    this.L = Math.hypot(r.x, r.z, 5) + 0.6;
    this.bite = { phase: 'sink', t: 0, wait: this.R(4.5, 10.5) * (inHot ? 0.42 : 1), attract: 0, nib: 0, inHot };
    this.emit('splash', { x: r.x, z: r.z, k: 0.95, kind: 'rig' });
  }
  // ---- 誘い・アタリ ----
  stepDrift(dt) {
    const r = this.rig,
      b = this.bite,
      inp = this.input;
    b.t += dt;
    // 風と潮で流れる / 巻くと手前へ寄る（誘い）
    r.x += (this.wind.x * 0.035 + 0.02) * dt;
    r.z += this.wind.z * 0.03 * dt;
    if (inp.hold) {
      const d = Math.hypot(r.x, r.z) || 1,
        v = 0.95;
      r.x -= (r.x / d) * v * dt;
      r.z -= (r.z / d) * v * dt;
      this.reelV = v;
      b.attract += dt;
      r.dipV += Math.sin(this.time * 21) * 0.6 * dt;
      b.hold = (b.hold || 0) + dt;
      if (d < 5.2) {
        this.retrieve();
        return;
      }
    } else {
      this.reelV = 0;
      if (b.hold > 0.12 && b.hold < 0.9 && b.phase === 'wait') {
        b.wait -= 1.6;
        this.emit('lure');
      }
      b.hold = 0;
    }
    this.L = Math.hypot(r.x, r.z, 5) + 0.6;
    // ウキの上下動
    const buoy = -r.dip * 95 - r.dipV * 7.5,
      pull = this.floatPlay(b, r, dt);
    r.dipV += (buoy - pull) * dt;
    r.dip = clamp(r.dip + r.dipV * dt, -1.1, 0.16);
    r.under = sstep(-0.3, -0.62, r.dip);
    this.T = b.phase === 'bite' ? 0.5 : b.phase === 'nibble' && b.pull > 0 ? 0.22 : 0.06 + (inp.hold ? 0.12 : 0);
    const f = this.fish;
    if (f && b.phase !== 'wait') this.guideFish(f, dt);
    if (b.phase === 'sink') {
      if (b.t > 1.4 + TANA[this.tana].m * 0.28) {
        b.phase = 'wait';
        b.t = 0;
        this.emit('settle');
      }
    } else if (b.phase === 'wait') {
      b.wait -= dt;
      if (b.wait <= 0) {
        this.fish = this.pickFish();
        b.phase = 'approach';
        b.t = 0;
        b.nibs = Math.round(this.R(this.fish.sp.nib[0], this.fish.sp.nib[1]));
        this.emit('approach', { sp: this.fish.sp.id });
      }
    } else if (b.phase === 'approach') {
      if (b.t > 2.3) {
        b.phase = 'nibble';
        b.t = 0;
        b.next = 0.2;
      }
    } else if (b.phase === 'nibble') {
      b.next -= dt;
      if (b.next <= 0) {
        if (b.nibs > 0) {
          const B = BITES[f.sp.id];
          b.nibs--;
          b.seq = B.nib(this);
          b.dir ||= this.rng() < 0.5 ? -1 : 1;
          b.next = this.R(B.gap[0], B.gap[1]);
          b.pull = 0.1;
        } else {
          b.phase = 'bite';
          b.t = 0;
          b.lag = BITES[f.sp.id].lag;
          b.dir ||= this.rng() < 0.5 ? -1 : 1;
          b.win = this.R(f.sp.bite[0], f.sp.bite[1]) + 0.25 + b.lag;
          this.emit('bite', { x: r.x, z: r.z, sp: f.sp.id });
        }
      }
    } else if (b.phase === 'bite') {
      if (b.t > b.win) {
        this.emit('stolen', { gedo: !!f.sp.gedo });
        this.lostBait();
      }
    }
  }
  // ウキの動き: 前アタリと本アタリに魚の個性を出す。ox/oz/oy/tl は見た目だけのずれで、釣りの計算には使わない
  floatPlay(b, r, dt) {
    const id = this.fish?.sp.id,
      B = BITES[id];
    let pull = 0,
      ox = 0,
      oz = 0,
      tl = 0,
      k = 5;
    r.oy = 0;
    if (b.phase === 'nibble' && b.seq?.length) {
      const q = b.seq[0];
      q.t = (q.t || 0) + dt;
      if (!q.on) {
        q.on = 1;
        this.emit('nibble', { x: r.x, z: r.z, hz: B.hz, amp: B.soft || B.slide ? 0.2 : 0.32 });
      }
      if (q.t < q[0]) {
        const e = Math.sin((Math.PI * q.t) / q[0]);
        pull = q[1] * 60 * (B.soft ? 0.35 + 0.65 * e : 1);
        b.pull = 0.1;
        if (B.tremble) {
          r.oy = 0.045 * e * Math.sin(q.t * 75);
          tl = 0.22 * e * Math.sin(q.t * 58);
          k = 60;
        }
        if (B.slide) {
          ox = 0.45 * b.dir;
          tl = 0.25 * b.dir;
          k = 3;
        }
      } else if (q.t > q[0] + q[2]) b.seq.shift();
      else b.pull = 0;
    } else if (b.phase === 'nibble') b.pull = 0;
    if (b.phase === 'bite') {
      const t = b.t;
      switch (id) {
        case 'kurodai':
          pull = lerp(20, 64, sstep(0.05, 0.6, t));
          break;
        case 'madai':
          pull = 86;
          break;
        case 'mebaru':
          pull = 66;
          ox = 0.75 * b.dir;
          tl = 0.75 * b.dir;
          k = 4;
          break;
        case 'ishidai':
          pull = t < 0.17 ? 26 : t < 0.36 ? 46 : 76;
          r.oy = -0.02 * Math.exp(-((t % 0.18) * 30));
          break;
        case 'suzuki':
          pull = lerp(16, 64, sstep(0.08, 0.62, t));
          ox = 2.0 * b.dir;
          tl = 0.6 * b.dir;
          k = 2.4;
          break;
        case 'mejina':
          pull = lerp(12, 96, sstep(0.14, 0.46, t));
          break;
        case 'isaki':
          pull = 70;
          ox = 1.3 * b.dir;
          tl = 0.45 * b.dir;
          k = 3.2;
          break;
        case 'aji':
          pull = 66 + 6 * Math.sin(t * 24);
          break;
        case 'kasago':
          pull = 63;
          r.oy = -0.03 * Math.exp(-t * 9);
          break;
        case 'fugu':
          pull = 32 + 13 * Math.sin(t * 16);
          break;
        case 'suzume':
          pull = 24 + 9 * Math.sin(t * 27);
          tl = 0.16 * Math.sin(t * 40);
          k = 40;
          break;
        case 'kyusen':
          pull = 31;
          ox = 1.1 * b.dir;
          tl = 0.4 * b.dir;
          k = 2.6;
          break;
        case 'aigo':
          pull = 76;
          break;
        case 'bora':
          pull = lerp(10, 62, sstep(0.2, 0.75, t));
          ox = 1.7 * b.dir;
          tl = 0.5 * b.dir;
          k = 2;
          break;
        default:
          pull = 150;
          ox = r.x * 0.1;
          oz = r.z * 0.1;
          k = 2.2;
          this.slip = 1.6;
      }
    }
    r.ox = damp(r.ox, ox, k, dt);
    r.oz = damp(r.oz, oz, k, dt);
    r.tl = damp(r.tl, tl, k * 1.5, dt);
    return pull;
  }
  guideFish(f, dt) {
    const b = this.bite,
      r = this.rig,
      tx = r.x,
      ty = -TANA[this.tana].m + r.dip,
      tz = r.z;
    let gx,
      gy,
      gz,
      sp = 1;
    if (b.phase === 'approach') {
      gx = tx + Math.sin(this.time * 0.9) * 0.8;
      gy = ty - 0.1;
      gz = tz + 0.5;
      sp = 2.6;
    } else if (b.phase === 'nibble') {
      const a = this.time * 1.7;
      gx = tx + Math.cos(a) * 0.35;
      gy = ty;
      gz = tz + Math.sin(a) * 0.35;
      sp = 1.5;
    } else {
      gx = tx + 0.5;
      gy = ty - 1.0;
      gz = tz + 2.0;
      sp = 1.8;
    }
    const dx = gx - f.x,
      dy = gy - f.y,
      dz = gz - f.z,
      d = Math.hypot(dx, dy, dz) + 1e-4,
      v = Math.min(sp, d * 1.6);
    f.vx = damp(f.vx, (dx / d) * v, 4, dt);
    f.vy = damp(f.vy, (dy / d) * v, 4, dt);
    f.vz = damp(f.vz, (dz / d) * v, 4, dt);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    this.poseFish(f, dt, 0.35);
  }
  rebite() {
    const b = this.bite;
    b.phase = 'nibble';
    b.nibs = 0;
    b.seq = null;
    b.next = 1.2;
    this.slip = 0;
  } // 中断から戻った時: アタリを出し直す
  strike() {
    if (this.state !== 'drift') return null;
    const b = this.bite,
      f = this.fish;
    this.strikeT = this.time;
    if (b.phase !== 'bite') {
      this.emit('strike', { q: 'empty' });
      this.rig.dipV += 2.5;
      if (f && b.phase === 'nibble') {
        this.emit('early');
        this.lostBait();
        return 'early';
      }
      const d = Math.hypot(this.rig.x, this.rig.z);
      if (d > 7) {
        this.rig.x *= 1 - 0.8 / d;
        this.rig.z *= 1 - 0.8 / d;
      }
      return 'empty';
    }
    const q = b.t < 0.62 + (b.lag || 0) ? 'perfect' : 'good';
    this.state = 'fight';
    this.hookHold = q === 'perfect' ? 1 : 0.76;
    this.strain = 0;
    this.fury = 0;
    this.abrasion = 0;
    this.slack = 0;
    this.fightT = 0;
    this.grip = 1;
    this.slipping = false;
    this.maxT = 0;
    this.maxRun = 0;
    this.netT = -1;
    this.lastRun = false;
    this.slackTotal = 0;
    this.landable = false;
    this.inNet = false;
    this.jumps = 0;
    this.twist = 0;
    this.cov = 0;
    this.turnP = 0;
    this.cq = 0;
    this.chance = 0;
    this.turns = 0;
    this.runs = 0;
    this.land = { ph: 'none', t: 0, bring: 0, miss: 0 };
    this.coach = null;
    this.torn = 0;
    this.rock = null;
    this.landT = undefined;
    this.ry = 0.7;
    this.rodPitch = 1.1;
    const tip = this.tipPos();
    this.D = Math.hypot(f.x - tip.x, f.y - tip.y, f.z - tip.z);
    this.L = this.D - 0.7;
    this.startDist = Math.hypot(f.x, f.z);
    f.queue = f.sp.plan.open.slice();
    f.act = { type: 'stun', t: 0, dur: 0.32, str: 0.1, side: 1 };
    f.E = 1;
    if (this.rematch) this.missed = 0;
    this.emit('hook', { q, sp: f.sp.id, len: f.len, kg: f.kg, rematch: this.rematch });
    return q;
  }
  // ---- ファイト ----
  // 操作は3つだけ: 真ん中で押す=巻く / 押したまま倒す=竿でためる（巻かない）/ 離す=糸を送る
  rodDir() {
    const cp = Math.cos(this.rodPitch),
      sp = Math.sin(this.rodPitch);
    return { x: cp * Math.sin(this.rodYaw), y: sp, z: cp * Math.cos(this.rodYaw) };
  }
  tipPos() {
    const d = this.rodDir(),
      b = CFG.butt;
    return { x: b.x + d.x * CFG.rodLen, y: b.y + d.y * CFG.rodLen, z: b.z + d.z * CFG.rodLen };
  }
  dragLimit() {
    return lerp(CFG.dragMin, CFG.dragMax, this.input.drag);
  }
  lineLeft() {
    return (1 - this.abrasion) * (1 - this.twist);
  } // 根ズレと糸ヨレで落ちた残り強度
  mode() {
    const i = this.input;
    return !i.hold ? 'give' : Math.hypot(i.rodX, i.rodY) > 0.34 ? 'brace' : 'reel';
  }

  nextAct(f, calm = 0) {
    const pl = f.sp.plan;
    let type;
    if (calm) type = 'rest';
    else if (f.queue.length) type = f.queue.shift();
    else if (f.act && !['rest', 'cruise', 'stun'].includes(f.act.type))
      type = 'rest'; // 走ったら必ず一度止まる。ここが巻きどき
    else {
      const w = { ...pl.w };
      if (f.E < 0.3) {
        w.rise = (w.rise || 0) * 0.3;
        w.dash = (w.dash || 0) * 0.5;
        w.cruise = (w.cruise || 0) + 3;
      }
      const ks = Object.keys(w);
      let r = this.rng() * ks.reduce((a, k) => a + w[k], 0);
      type = ks[0];
      for (const k of ks) {
        r -= w[k];
        if (r <= 0) {
          type = k;
          break;
        }
      }
    }
    if (type === 'run3') {
      f.queue.unshift('dash', 'rest_s', 'dash', 'rest_s', 'dash');
      type = f.queue.shift();
    }
    let side = this.rng() < 0.5 ? -1 : 1;
    const xm = this.xMax(f.z);
    if (f.x > xm * 0.45) side = -1;
    if (f.x < -xm * 0.45) side = 1;
    const mk = (d) => ({ dur: this.R(d[0], d[1]) * lerp(0.75, 1, f.E), str: d[2] ?? 0.2 });
    let a;
    if (type === 'rest_s') a = { type: 'rest', dur: this.R(0.7, 1.0), str: 0.15 };
    else if (type === 'rest') a = { type, dur: calm || this.R(pl.rest[0], pl.rest[1]) * (1.6 - 0.6 * f.E), str: 0.14 };
    else if (type === 'cruise') a = { type, dur: this.R(1.2, 2.0), str: 0.34 };
    else if (type === 'rise') a = { type, dur: 2.6, str: 0.8 };
    else a = { type, ...mk(pl[type] || pl.side) };
    a.t = 0;
    a.side = side;
    a.run = ['dash', 'dive', 'side', 'rise'].includes(type);
    a.tele = a.run ? 0.42 : 0;
    if (type === 'side' && this.rng() < f.sp.flip * f.E) a.flipAt = a.tele + (a.dur - a.tele) * this.R(0.4, 0.6);
    if (a.run) a.dur += a.tele;
    f.act = a;
    this.cov = 0;
    this.turnP = 0;
    this.setRock(f, a);
    if (a.run) this.runs++;
    this.emit('act', { act: a.type, side, str: a.str });
  }
  xMax(z) {
    return clamp(0.42 * z + 0.4, 2.0, 8.5);
  }
  meetIn() {
    return Math.max(1, Math.ceil((1 - CFG.rivalP) / CFG.rivalQ) + 1 - (this.missed || 0));
  } // 逃した魚に必ず会えるまでの、残りのアタリの数
  // 走る先にある沈み根。世界座標に固定し、そこへ着くまでに魚の頭を向け直せるかが勝負になる
  setRock(f, a) {
    if (!['side', 'dash', 'dive'].includes(a.type)) {
      this.rock = null;
      return;
    }
    const hd = Math.hypot(f.x, f.z) || 1,
      ax = f.x / hd,
      az = f.z / hd,
      lx = az,
      lz = -ax,
      d = f.sp.rock * CFG.rockK * (0.85 + 0.3 * this.rng()) * (0.8 + 0.4 * f.big);
    const k = a.type === 'dive' ? [0.35, 0.3] : a.type === 'dash' ? [0.85, 0.5] : [0.12, 1],
      n = Math.hypot(k[0], k[1]),
      q = a.type === 'dive' ? d * 0.55 : d;
    this.rock = {
      x: f.x + ((ax * k[0] + lx * k[1] * a.side) / n) * q,
      z: Math.max(5, f.z + ((az * k[0] + lz * k[1] * a.side) / n) * q),
      d,
      side: a.side,
      a: 0,
    };
  }
  // 魚が引く向き（画面の左右・上下）。竿はこの反対へ倒す
  pullDir(f) {
    const a = f.act,
      L = this.land;
    if (L.ph === 'bolt') return [L.side, 0];
    if (f.air) return [0, 1];
    if (!a || a.t < a.tele * 0.3) return [0, 0];
    switch (a.type) {
      case 'side':
      case 'dash':
        return [a.side, 0];
      case 'dive':
        return [0, -1];
      case 'knock':
        return [0, -0.7];
      case 'rise':
        return [0, 1];
      default:
        return [0, 0];
    }
  }
  poseFish(f, dt, eff) {
    const v = Math.hypot(f.vx, f.vy, f.vz),
      calm = this.state === 'fight' && this.landable && this.land.ph !== 'bolt' && this.netT < 0;
    let tx = f.vx,
      ty = f.vy,
      tz = f.vz;
    if (calm) {
      const a = Math.sin(this.time * 0.7) * 0.5;
      tx = -Math.cos(a);
      ty = 0.05;
      tz = Math.sin(a) * 0.6;
    } else if (v < 0.25) {
      tx = f.hx;
      ty = f.hy * 0.5;
      tz = f.hz;
    }
    // 走る前の予兆: 泳ぎ出すより先に、頭が行き先を向く
    const A = f.act;
    if (this.state === 'fight' && !f.air && A?.run && A.t < A.tele * 1.6) {
      tx = f.dx * 2;
      ty = f.dy * 2;
      tz = f.dz * 2;
    }
    const n = Math.hypot(tx, ty, tz) || 1;
    const ox = f.hx,
      oz = f.hz,
      r = f.air ? 5 : 6;
    f.hx = damp(f.hx, tx / n, r, dt);
    f.hy = damp(f.hy, clamp(ty / n, -0.85, 0.95), r, dt);
    f.hz = damp(f.hz, tz / n, r, dt);
    const m = Math.hypot(f.hx, f.hy, f.hz) || 1;
    f.hx /= m;
    f.hy /= m;
    f.hz /= m;
    const turn = (ox * f.hz - oz * f.hx) / Math.max(dt, 1e-4),
      flat = calm && this.land.ph === 'window';
    f.bend = damp(f.bend, clamp(turn * 0.35, -1, 1), 9, dt);
    f.roll = damp(
      f.roll,
      flat
        ? -1.15 - 0.15 * Math.sin(this.time * 1.7)
        : calm
          ? -0.45 - 0.35 * Math.sin(this.time * 1.3)
          : clamp(turn * 0.28, -1.1, 1.1),
      calm ? 3 : 6,
      dt,
    );
    f.phase += dt * (3 + 13 * Math.min(1.2, eff));
    f.eff = damp(f.eff ?? 0, eff, 8, dt);
  }
  stepFight(dt) {
    const f = this.fish,
      inp = this.input,
      Ts = CFG.lineStrength,
      md = this.mode(),
      reel = md === 'reel',
      give = md === 'give';
    this.fightT += dt;
    // 竿操作（重い竿なので遅れて追従）。離すと竿先が魚の方へ送られる
    const wx0 = reel || give ? 0 : inp.rodX,
      wy0 = give ? -0.25 : reel ? 0.12 : inp.rodY;
    this.rx = damp(this.rx, wx0, 9, dt);
    this.ry = damp(this.ry, wy0, 9, dt);
    this.faceYaw = damp(this.faceYaw, Math.atan2(f.x, f.z), 3, dt);
    this.rodPitch = 0.87 + (this.ry > 0 ? this.ry * 0.46 : this.ry * 0.56);
    this.rodYaw = this.faceYaw + this.rx * 0.96;
    const tip = this.tipPos(),
      pd = this.pullDir(f);
    let dx = tip.x - f.x,
      dy = tip.y - f.y,
      dz = tip.z - f.z;
    const D = Math.hypot(dx, dy, dz);
    dx /= D;
    dy /= D;
    dz /= D;
    // 読みの当たり外れ: 魚の引く向きと逆へ倒せていれば +1、同じ向きなら -1
    const running = Math.hypot(pd[0], pd[1]) > 0.1;
    this.cq = running ? clamp(-(this.rx * pd[0] + this.ry * pd[1]) * 1.15, -1, 1) : 0;
    const good = Math.max(0, (this.cq - 0.25) / 0.75),
      bad = Math.max(0, (-this.cq - 0.25) / 0.75);
    // 糸と竿の直列ばね。竿を魚と同じ向きへ倒すと竿と糸が一直線になり、曲がりしろが消える（のされる）
    const cush = (this.cushion = clamp((give ? 0.8 : 0.5) + 0.5 * good - 0.46 * bad, 0.04, 1)),
      K = 1 / (this.L / 62 + 0.03 + 0.42 * cush);
    const vrel = -(f.vx * dx + f.vy * dy + f.vz * dz); // 魚が遠ざかる速さ
    let T = K * Math.max(0, D - this.L);
    if (T > 0) T = Math.max(0, T + 0.09 * clamp(vrel, -4, 6));
    const a = f.act;
    let pulse = 0; // 首振りとエラ洗いは張力の脈動として竿先に出る
    if (a.type === 'knock')
      pulse =
        Math.pow(Math.max(0, Math.sin(this.time * (f.sp.id === 'ishidai' ? 17 : 24))), 3) *
        0.34 *
        Math.min(f.F, 4) *
        (0.3 + 0.7 * f.E) *
        (reel ? 1.3 : 1 - 0.55 * good);
    if (f.air) pulse = Math.min(Math.max(0, Math.sin(f.airT * SHAKE)) * (0.15 + 0.5 * T), Math.max(0, Ts * 1.08 - T));
    if (T > 0.02) T = Math.max(0, T + pulse);
    // 足元では魚の位置をさばきで決めるので、張力は魚の暴れ方と操作から直接出す
    const LP = this.land.ph;
    if (LP !== 'none') {
      const w =
        LP === 'bolt'
          ? f.F * 0.62 * (1 - 0.4 * good + 0.5 * bad) * (reel ? 1.35 : give ? 0.45 : 1)
          : Math.min(0.24 * f.kg + 0.25, 0.42 * Ts * this.lineLeft()) * (reel ? 1.25 : give ? 0.6 : 1);
      this.landT = damp(this.landT ?? T, Math.min(w, this.dragLimit() * 1.3), 7, dt);
      T = this.landT;
      this.L = Math.max(2.2, D - T / K);
    }
    // ドラグ: 静止摩擦 > 動摩擦。離すとレバーを開いて糸を送る。のされると滑り出しが重い
    const base = this.dragLimit(),
      lim = Math.max(0.12, base * (reel ? 1.15 : give ? 0.5 : 1.02) * (1 + 0.45 * bad));
    if (!this.slipping && T > lim * 1.12) this.slipping = true;
    else if (this.slipping && T < lim * 0.97) this.slipping = false;
    this.slip = this.slipping ? clamp((T - lim) * CFG.slipK, 0, 9) : 0;
    this.L += this.slip * dt;
    const loose = clamp(1 - T / 0.35, 0, 1); // 張りのない糸は軽く速く巻き取れる。倒している間も糸ふけだけは取る
    const rv = reel
      ? (CFG.reelSpeed * clamp(1 - T / CFG.reelStall, 0, 1) * (this.chance > 0 ? 1.45 : 1) + 2.4 * loose) *
        (this.slipping ? 0 : 1)
      : md === 'brace'
        ? 3.0 * loose
        : 0;
    this.reelV = damp(this.reelV, rv, 12, dt);
    this.L = Math.max(2.2, this.L - this.reelV * dt);
    this.handle = reel ? 1 : 0;
    // 空回し: 滑っているドラグに逆らって巻くと糸がヨレて弱る
    this.spin = reel && this.slipping;
    if (this.spin) this.twist = Math.min(0.8, this.twist + dt * CFG.twK);
    // ---- 魚 ----
    a.t += dt;
    this.chance = Math.max(0, this.chance - dt);
    const hd = Math.hypot(f.x, f.z) || 1,
      ax = f.x / hd,
      az = f.z / hd,
      lx = az,
      lz = -ax,
      bed = -seabedDepth(f.z) + 0.25;
    if (!this.lastRun && this.land.ph === 'none' && !f.air && f.kg > 0.6 && hd < 7.4 && f.E < 0.34) {
      this.lastRun = true;
      const sd = f.x > 0.6 ? -1 : f.x < -0.6 ? 1 : this.rng() < 0.5 ? -1 : 1;
      f.act = { type: 'dash', t: 0, dur: 2.0, str: 0.95, side: sd, tele: 0.42, run: true, last: true };
      this.cov = 0;
      this.turnP = 0;
      this.setRock(f, f.act);
      this.runs++;
      f.E = Math.min(0.42, f.E + 0.1);
      this.emit('lastrun', { side: sd });
    } else if (a.t > a.dur && !f.air && !(!a.run && this.coach && this.coach.t < 0.78 && a.t < a.dur + 0.6))
      this.nextAct(f); // 出したばかりの指示を読み終えるまでは、次の走りを始めない（最大0.6秒）
    const A = f.act;
    let wx = 0,
      wy = 0,
      wz = 0,
      str = A.str;
    if (A.flipAt && A.t > A.flipAt) {
      A.flipAt = 0;
      A.read = 0;
      A.side *= -1;
      A.t = 0.1;
      A.dur = this.R(1.3, 1.9);
      this.cov = 0;
      this.turnP = 0;
      this.setRock(f, A);
      this.emit('flip', { side: A.side });
    }
    // 頭の向きを見て先に倒せた時だけ、魚が本気で走る。指示を読んでから倒した人には間に合わないので、強さは変わらない
    if (f.sp.fury && A.run && !A.read && this.cq > 0.45) {
      A.read = 1;
      const q = A.t < 0.2 ? 0 : clamp((CFG.furyT - A.t) / 0.3, 0, 1);
      /* 前の構えのままでたまたま合った分は数えない */ this.fury = Math.min(1, this.fury * 0.4 + q);
      if (q > 0.35) {
        A.mad = 1;
        this.emit('fury', { k: this.fury });
      }
    }
    if (A.run)
      str *=
        1 +
        (f.sp.surge + (f.sp.fury || 0) * this.fury) *
          (A.type === 'dive' ? 0.6 : 1) *
          Math.exp(-Math.pow((A.t - A.tele - 0.45) / 0.5, 2)) -
        0.18 * sstep(A.tele + 0.9, A.dur, A.t); // 走り出しがいちばん強い
    if (A.tele && A.t < A.tele) str = 0.05;
    const set = (aw, la, up) => {
      wx = ax * aw + lx * la * A.side;
      wz = az * aw + lz * la * A.side;
      wy = up;
    };
    switch (A.type) {
      case 'dash':
        set(0.85, 0.5, -0.18);
        break;
      case 'dive':
        set(0.35, 0.3, -1);
        break;
      case 'side':
        set(0.12, 1, -0.05);
        break;
      case 'charge':
        set(-1, 0.35, 0.05);
        break;
      case 'rise':
        set(0.55, 0.35, 1);
        break;
      case 'knock':
        set(0.6, 0.15, -0.5);
        break;
      case 'cruise':
        set(0.55, 0.7 * Math.sin(this.time * 0.8 + f.len), -0.15);
        break;
      default:
        set(0.4, 0.3, -0.05);
    }
    const wn = Math.hypot(wx, wy, wz) || 1;
    f.dx = damp(f.dx, wx / wn, 7, dt);
    f.dy = damp(f.dy, wy / wn, 7, dt);
    f.dz = damp(f.dz, wz / wn, 7, dt);
    const vig = 0.2 + 0.8 * Math.pow(f.E, 0.8),
      press = clamp(T / Math.max(0.35, 0.42 * Math.min(f.F, Ts)), 0, 1.3);
    let thr = f.F * str * vig * (1 - 0.5 * good + 0.5 * bad);
    if (f.air) thr = 0;
    f.thrust = thr;
    // 頭を向け直す: 逆へ倒した竿と十分な張りの両方がいる。ドラグが緩いと曲げた竿も効かない
    if (A.run && !f.air && A.t > A.tele * 0.6) {
      this.turnP = clamp(
        this.turnP +
          dt *
            ((good * (1 + CFG.rivalT * (f.worn || 0)) * Math.min(1.15, press)) /
              (CFG.turnK * lerp(0.62, 1.15, clamp(f.F / 7, 0, 1))) -
              bad * 0.8 -
              (good ? 0 : 0.15)),
        0,
        1,
      );
      if (this.turnP >= 1) {
        const rise = A.type === 'rise';
        this.turns++;
        const mad = !!A.mad;
        f.E = Math.max(0, f.E - 0.045 - (mad ? CFG.madE : 0));
        /* 本気で走った魚は、向け直せた時にそのぶん大きく弱る */ this.nextAct(f, this.R(1.5, 2.1));
        this.chance = f.act.dur;
        this.rock = null;
        this.emit(rise ? 'suppress' : 'turned', { mad });
      }
    }
    const eff = thr / f.F;
    f.E = clamp(
      f.E -
        (dt / f.sp.tough / CFG.toughK / (0.8 + 0.5 * f.big)) *
          press *
          (CFG.eB +
            0.55 * Math.pow(eff, 1.2) +
            CFG.eG * good * (1 + CFG.rivalG * (f.worn || 0)) -
            0.35 * bad +
            (this.chance > 0 && reel ? 0.35 : 0)),
      0,
      1,
    );
    if (press < 0.3 && !A.run) f.E = Math.min(0.9, f.E + dt * 0.03); // 休ませると回復する
    const m = f.kg * 1.25 + 0.05,
      g = CFG.gravity,
      cd = (f.F * 1.02) / (f.sp.vmax * f.sp.vmax),
      v = Math.hypot(f.vx, f.vy, f.vz);
    if (f.air) {
      const Ta = Math.min(T, f.kg * 1.1);
      f.vx += ((Ta * dx * g) / m) * dt;
      f.vy += (-g + (Ta * dy * 0.4 * g) / m) * dt;
      f.vz += ((Ta * dz * g) / m) * dt;
    } else {
      const hp = this.landable ? 0.2 : 1,
        st = T * 0.55 * good,
        fx = f.dx * thr + T * dx * hp - pd[0] * lx * st - cd * v * f.vx,
        fz = f.dz * thr + T * dz * hp - pd[0] * lz * st - cd * v * f.vz;
      let fy = f.dy * thr + T * dy * (A.type === 'dive' ? 0.5 + 0.7 * good : 0.62) - cd * v * f.vy * 1.5;
      if (f.E < 0.22 && f.y < -0.35) fy += 0.05 * f.kg + 0.05; // 弱ると浮く
      if (f.y > -0.45 && A.type !== 'rise') fy -= (f.y + 0.45) * f.kg * 3.2 + (f.vy > 0 ? f.vy * f.kg * 1.6 : 0);
      f.vx += ((fx * g) / m) * dt;
      f.vy += ((fy * g) / m) * dt;
      f.vz += ((fz * g) / m) * dt;
    }
    const x0 = f.x,
      y0 = f.y,
      z0 = f.z;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    if (f.z < 3.6) {
      f.z = 3.6;
      f.vz = Math.max(0, f.vz);
    }
    const xm = this.xMax(f.z);
    if (Math.abs(f.x) > xm) {
      f.x = damp(f.x, Math.sign(f.x) * xm, 6, dt);
      if (f.vx * f.x > 0) f.vx *= Math.exp(-8 * dt);
    }
    let onBed = false;
    if (f.y < bed) {
      f.y = bed;
      f.vy = Math.max(0, f.vy);
      onBed = true;
    }
    const leap = A.type === 'rise' && A.t > CFG.leapT; // 浮き始めてから跳ぶまで、竿を寝かせる間を必ず残す
    if (!f.air && f.y > -0.12 && !leap) {
      f.y = -0.12;
      f.vy = Math.min(0, f.vy);
    }
    // エラ洗い
    if (leap && !f.air && f.y > -0.13) {
      f.air = true;
      this.jumps++;
      f.vy = 3.7 + 1.2 * f.E + this.R(0, 0.5);
      f.vx = f.vx * 0.4 + lx * A.side * 1.0;
      f.vz = f.vz * 0.4 + lz * A.side * 1.0;
      f.airT = 0;
      f.shk = 0;
      this.emit('jump', { x: f.x, z: f.z, k: f.kg });
      this.emit('splash', { x: f.x, z: f.z, k: 0.6 + 0.12 * f.kg, kind: 'fish' });
    }
    if (f.air) {
      f.airT += dt;
      f.gape = 1;
      const r = T / Ts,
        n = Math.floor((f.airT * SHAKE) / Math.PI);
      if (n > f.shk) {
        f.shk = n; // 首を一振りするたびに針が動く。竿を寝かせて軽く張っておけば外れない
        const w =
          this.ry < -0.3
            ? r > 0.5
              ? 0.05
              : 0.008
            : 0.045 + 0.13 * clamp((r - 0.2) / 0.5, 0, 1) + (r < 0.03 ? 0.05 : 0);
        this.hookHold -= w;
        this.emit('shake', { x: f.x, y: f.y, z: f.z, w, dir: n % 2 ? 1 : -1 });
      }
      if (f.y < -0.05 && f.vy < 0) {
        f.air = false;
        f.act = { type: 'rest', t: 0, dur: 1.2, str: 0.1, side: 1 };
        this.chance = 1.0;
        this.emit('splash', { x: f.x, z: f.z, k: 0.9 + 0.15 * f.kg, kind: 'fish' });
        f.vy *= 0.35;
      }
    } else f.gape = damp(f.gape, A.type === 'knock' ? 0.5 : 0.12, 6, dt);
    this.poseFish(f, dt, f.air ? 1.1 : eff);
    // ---- 根 ---- 走る先の沈み根までの進み具合 0..1。着いたら糸が擦れる
    this.T = T;
    this.D = D;
    this.dist = hd;
    this.Ts_ = damp(this.fightT < 0.05 ? T : (this.Ts_ ?? T), T, 9, dt);
    this.maxT = Math.max(this.maxT, this.Ts_);
    /* 一瞬の跳ねはならして記録 */ this.maxRun = Math.max(this.maxRun, hd - this.startDist);
    if (this.rock) {
      const R = this.rock;
      R.a = Math.min(1, R.a + dt * 1.6);
      if (A.run) {
        const s =
          A.type === 'dive'
            ? Math.max(0, y0 - f.y) + (onBed ? dt * 1.6 : 0)
            : Math.max(0, (f.x - x0) * f.dx + (f.z - z0) * f.dz) * (this.xMax(f.z) - Math.abs(f.x) < 0.1 ? 2 : 1);
        this.cov = clamp(this.cov + s / R.d - dt * 0.35 * good, 0, 1.2);
      } else this.cov = Math.max(0, this.cov - dt * 0.9);
    } else this.cov = Math.max(0, this.cov - dt * 0.9);
    const chafe = this.cov >= 1 && T > 0.12 && !this.landable;
    if (chafe) {
      this.abrasion = Math.min(0.92, this.abrasion + dt * CFG.abrK * (0.13 + 0.03 * Math.min(T, 3)));
      this.reef = 0.35;
      if (!this.reefE) {
        this.reefE = true;
        this.emit('reef');
      }
    } else {
      this.reef = Math.max(0, (this.reef || 0) - dt);
      if (!this.reef) this.reefE = false;
    }
    // ---- 判定 ---- 赤に入ってから切れるまで、必ず1.3秒以上ある（助言の警告からは1秒以上）
    const TsE = Ts * this.lineLeft(),
      r = T / TsE;
    this.ratio = r;
    if (r > 0.9) this.strain += dt * clamp(0.3 + (r - 0.9) * 1.1, 0, 0.75);
    else this.strain = Math.max(0, this.strain - dt * 0.6);
    if (this.strain >= 1)
      return this.finish(
        'broken',
        this.abrasion > 0.3 && this.abrasion >= this.twist
          ? '根に擦れて弱った糸が切れた'
          : this.twist > 0.3
            ? '空回しでヨレた糸が切れた'
            : '張りつめた糸が切れた',
      );
    if (this.L > CFG.spool) return this.finish('broken', '糸を全部出された');
    const slackLim = Math.min(0.32, 0.14 * f.F + 0.03);
    if (T < slackLim) {
      if (!(A.type === 'rise' && this.ry < -0.3)) this.slack += dt;
      /* 浮く魚に合わせて竿を寝かせた分のゆるみは責めない */ this.slackTotal += dt;
    } else this.slack = Math.max(0, this.slack - dt * 3);
    if (this.slack > 1.4 && this.land.ph !== 'window') this.hookHold -= dt * (0.12 + 0.22 * (this.slack - 1.4));
    if (r > 0.9) this.hookHold -= dt * 0.03;
    if (bad > 0.2) this.hookHold -= dt * 0.1 * bad;
    if (A.type === 'knock' && reel) this.hookHold -= dt * 0.03;
    // 小さい魚は口が弱い。竿の曲がりで受けずに強く引くと口が切れる
    const mouth = 0.62 + 1.2 * Math.pow(f.kg, 0.75),
      tear = Math.max(0, T / mouth - 1) * (1 - 0.8 * good);
    this.hookHold -= dt * CFG.mouthK * tear;
    this.torn = (this.torn || 0) + dt * tear;
    if (this.hookHold <= 0)
      return this.finish(
        'hookout',
        tear > 0.05 && f.kg < 0.9
          ? '強く引きすぎて口が切れた'
          : f.air
            ? 'エラ洗いで針を外された'
            : this.land.miss > 2
              ? '足元で暴れられて針が外れた'
              : this.slack < 0.3
                ? '広がった針穴から外れた'
                : '糸がゆるんで針が外れた',
      );
    this.stepLanding(dt, f, hd, reel, good, bad);
    if (this.state !== 'fight') return;
    this.stepCoach(dt, f, md);
  }
  // ---- 取り込み ---- 寄せる → 横になる一瞬（1〜2秒）にすくう → 逃すと暴れて離れる
  stepLanding(dt, f, hd, reel, good, bad) {
    const N = CFG.net,
      L = this.land;
    if (L.ph === 'none') {
      this.landable = hd < 6.8 && f.y > -1.6 && f.E < 0.3 && (this.lastRun || f.kg <= 0.6) && !f.act.last && !f.air;
      if (this.landable) {
        L.ph = 'lead';
        L.t = 0;
        L.bring = 0.15;
        L.side = f.x > N.x ? 1 : -1;
        this.rock = null;
        this.cov = 0;
        f.act = { type: 'rest', t: 0, dur: 99, str: 0.05, side: L.side };
        this.emit('landing');
      }
    }
    this.inNet = L.ph === 'window';
    if (L.ph === 'none') return;
    this.landable = true;
    L.t += dt;
    f.act.t = 0;
    let tx,
      tz,
      k = 1.5;
    if (L.ph === 'lead') {
      L.bring = clamp(L.bring + dt * (reel && this.ratio < 0.85 ? 0.62 : -0.1), 0, 1);
      const q = sstep(0, 1, L.bring),
        w = Math.sin(this.time * 1.1 + f.len) * 0.35;
      tx = N.x + (L.side * 1.7 + w) * (1 - q);
      tz = N.z + (1.9 + w) * (1 - q);
      if (L.bring >= 1 && Math.hypot(f.x - N.x, f.z - N.z) < 0.75) {
        L.ph = 'window';
        L.t = 0;
        L.dur = this.R(1.5, 2.0) - 0.12 * Math.min(3, L.miss);
        this.emit('window', { dur: L.dur });
      }
    } else if (L.ph === 'window') {
      tx = N.x;
      tz = N.z;
      k = 2.6;
      if (this.netT < 0 && L.t > L.dur) this.bolt(f);
    } else {
      tx = N.x + L.side * 2.6;
      tz = N.z + 2.4;
      k = 3.4 * (1 - 0.55 * good + 0.3 * bad);
      L.fight = (L.fight || 0) + dt * (good * 1.6 + 0.55 - bad * 0.5);
      this.hookHold -= dt * 0.05 * (1 - good) * (1 + bad);
      if (L.fight > 1.1) {
        L.ph = 'lead';
        L.t = 0;
        L.bring = 0.35 * good;
        f.act.str = 0.05;
      }
    }
    this.inNet = L.ph === 'window';
    f.vx += clamp(tx - f.x, -1, 1) * k * dt * 3;
    f.vz += clamp(tz - f.z, -1, 1) * k * dt * 2.6;
    const q = Math.exp(-2.4 * dt);
    f.vx *= q;
    f.vz *= q;
    f.vy += (-0.12 - f.y) * 5 * dt;
    f.vy *= q;
    this.netDist = Math.hypot(f.x - N.x, f.z - N.z);
    if (this.netT >= 0) {
      this.netT += dt;
      if (this.netT > 0.42) this.finish('caught', '');
    }
  }
  bolt(f) {
    const L = this.land;
    L.ph = 'bolt';
    L.t = 0;
    L.fight = 0;
    L.miss++;
    L.side = this.rng() < 0.5 ? -1 : 1;
    f.act.str = 0.55;
    f.act.side = L.side;
    this.hookHold -= 0.09;
    f.E = Math.min(0.4, f.E + 0.04);
    this.emit('bolt', { x: f.x, z: f.z, side: L.side });
  }
  net() {
    if (this.state !== 'fight' || !this.inNet || this.netT >= 0) return false;
    this.netT = 0;
    this.emit('net');
    return true;
  }
  // ---- 助言 ---- いま一番大事なことを1つだけ。最低0.9秒は変えない（切れる警告だけは割り込む）
  advise(f, md) {
    const r = this.ratio,
      p = this.pullDir(f),
      L = this.land,
      A = f.act,
      J = (x) => (x > 0 ? '右' : '左');
    if (L.ph === 'window') return ['net', '<b>今だ、すくう</b>'];
    if (this.strain > (md === 'give' ? 0.1 : 0.22))
      return md === 'give'
        ? ['hold', '<b class="r">指を離したまま、こらえる</b>', 1]
        : ['danger', '<b class="r">切れる。指を離す</b>', 1];
    if (this.coach?.id === 'hold' && r > 0.7) return ['hold', '<b class="r">指を離したまま、こらえる</b>', 1];
    if (L.ph === 'bolt') return ['b' + L.side, `<b>暴れた。${J(-L.side)}へ倒す</b>`];
    if (f.air) return ['air', this.ry < -0.3 ? '<b>跳んだ。竿を寝かせたまま</b>' : '<b>跳んだ。竿を寝かす</b>'];
    if (this.spin && !A.run) return ['spin', 'ドラグが空回り。少し締める'];
    if (A.run && p[0])
      return [
        A.type + A.side,
        `${A.last ? '最後の抵抗' : A.type === 'dash' ? '沖へ走る' : `${J(A.side)}の根へ走る`}。<b>${J(-A.side)}へ倒す</b>`,
      ];
    if (A.type === 'dive') return ['dive', '底の根へ潜る。<b>竿を立てる</b>'];
    if (A.type === 'rise') return ['rise', '浮いてくる。<b>竿を寝かす</b>'];
    if (A.type === 'knock') return ['knock', '首を振る。<b>竿を立てて</b>いなす'];
    if (L.ph === 'lead') return ['lead', '弱った。真ん中で<b>巻いて寄せる</b>'];
    if (this.chance > 0) return ['chance', '<b>こっちを向いた。巻く！</b>'];
    if (this.slack > 0.35) return ['slack', '<b class="b">糸がゆるんだ。巻く</b>'];
    return ['reel', '止まった。真ん中で<b>巻く</b>'];
  }
  stepCoach(dt, f, md) {
    const c = this.coach;
    if (c) c.t += dt;
    const n = this.advise(f, md);
    if (c && c.id === n[0]) return;
    if (c && REELS.has(c.id) && REELS.has(n[0]) && c.t < 2.5) return; // どちらも「巻く」。文だけ替えると、次に走った時の指示が0.9秒の表示に塞がれて遅れる
    if (c && c.t < 0.9 && !(n[2] && !c.hot)) return;
    this.coach = { id: n[0], html: n[1], hot: !!n[2], t: 0 };
    this.coachN = (this.coachN || 0) + 1;
  }
  finish(res, why) {
    const f = this.fish;
    this.state = res;
    this.endT = 0;
    this.why = why;
    this.result = {
      res,
      why,
      sp: f.sp.id,
      len: Math.round(f.len * 10) / 10,
      kg: Math.round(f.kg * 100) / 100,
      fightT: this.fightT,
      maxT: this.maxT,
      maxRun: this.maxRun,
      jumps: this.jumps,
      tod: this.tod,
      zone: ZONES.indexOf(zoneOf(Math.hypot(this.rig.x, this.rig.z))),
      rematch: !!this.rematch,
      bait: this.gentle && res !== 'caught' ? { from: this.bait, to: this.bait } : this.useBait(res === 'caught' ? f.sp.gedo || 1 : 1),
    };
    this.T = 0;
    this.slip = 0;
    this.reelV = 0;
    this.emit(res, this.result);
  }
  step(dt) {
    this.time += dt;
    const w = this.wind;
    this.tod = (this.tod + (this.state === 'fight' ? 0.25 : 1) * this.todRate * dt) % 24;
    if (this.rng() < dt * 0.04) w.tgt = this.R(0.6, 7.2);
    w.s = damp(w.s, w.tgt, 0.12, dt);
    w.ang += (this.rng() - 0.5) * dt * 0.25;
    w.x = Math.cos(w.ang) * w.s;
    w.z = Math.sin(w.ang) * w.s;
    this.stepTide(dt);
    if (this.state === 'casting') {
      const r = this.rig;
      r.x += r.vx * dt;
      r.z += r.vz * dt;
      r.vy -= r.g * dt;
      r.y += r.vy * dt;
      this.L = Math.hypot(r.x, r.y - 6, r.z);
      if (r.y <= 0) this.startDrift();
    } else if (this.state === 'drift') this.stepDrift(dt);
    else if (this.state === 'fight') this.stepFight(dt);
    else if (this.fish && this.state !== 'ready') {
      this.endT += dt;
      const f = this.fish;
      if (this.state !== 'caught') {
        f.vx = damp(f.vx, f.x > 0 ? 2 : -2, 2, dt);
        f.vy = damp(f.vy, f.y < -4 ? 0 : -1.6, 2, dt);
        f.vz = damp(f.vz, 3.2, 2, dt);
        f.x += f.vx * dt;
        f.y = Math.min(f.y + f.vy * dt, 2);
        f.z += f.vz * dt;
        f.air = f.y > 0;
        this.poseFish(f, dt, 0.9);
      }
    }
  }
}
