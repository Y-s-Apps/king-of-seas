(() => {
'use strict';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => {
const t = clamp((x - a) / (b - a), 0, 1);
return t * t * (3 - 2 * t);
};
const damp = (cur, tgt, rate, dt) => tgt + (cur - tgt) * Math.exp(-rate * dt);
function makeRng(seed) {
let a = seed >>> 0;
return () => {
a = (a + 0x6d2b79f5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}
const CFG = {
lineStrength: 3.6,
spool: 120,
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
hotUp: 0.15,
madE: 0.05,
rivalP: 0.4,
rivalQ: 0.3,
rivalT: 0.3,
rivalG: 0.9,
bait: 12,
gedoHot: 0.55,
};
const TOD_RATE = 1 / 34;
const SHAKE = 17;
const TANA = [
{ m: 2, label: '浅い' },
{ m: 4, label: '中層' },
{ m: 7, label: '深い' },
];
const SPECIES = [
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
weight: 1.1,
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
const TARGETS = SPECIES.filter((s) => !s.gedo);
const GEDO = SPECIES.filter((s) => s.gedo);
const SP = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
function todBand(h) {
return h >= 4.3 && h < 7.5 ? 'dawn' : h >= 7.5 && h < 16.2 ? 'day' : h >= 16.2 && h < 19.2 ? 'dusk' : 'night';
}
const ZONES = [
{ to: 15, d: 12, name: '磯際', sub: '根魚と石鯛' },
{ to: 24, d: 19, name: 'かけ上がり', sub: '何でも来る' },
{ to: 99, d: 30, name: '沖の深み', sub: '大物が回る' },
];
const zoneOf = (d) => ZONES.find((z) => d < z.to);
const farK = (d) => clamp((d - 11) / 20, 0, 1);
const TOD_LABEL = { dawn: '朝まずめ', day: '日中', dusk: '夕まずめ', night: '夜' };
const fishWeights = (band, tana, fk, gedo = 1) =>
SPECIES.map((s) => s.weight * s.tana[tana] * s.hours[band] * lerp(s.far[0], s.far[1], fk) * (s.gedo ? gedo : 1));
const gedoShare = (band, tana, d, hot = false) => {
const w = fishWeights(band, tana, farK(d), hot ? CFG.gedoHot : 1),
sum = (f) => w.reduce((a, x, i) => a + (f(SPECIES[i]) ? x : 0), 0);
return sum((s) => s.gedo) / sum(() => true);
};
const spotOdds = (id, band, tana, d, q0 = 0, q1 = 1, hot = false) => {
const fk = farK(d),
w = fishWeights(band, tana, fk, hot ? CFG.gedoHot : 1),
lo = 0.3 * fk + (hot ? CFG.hotUp : 0),
u = (q) => clamp((Math.pow(q, 1 / 1.55) - lo) / (1 - lo), 0, 1);
return (w[SPECIES.findIndex((s) => s.id === id)] / w.reduce((a, b) => a + b, 0)) * (u(q1) - u(q0));
};
const BITES = {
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
half: 1,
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
tell: '3度つついて沈んだ',
},
bora: { say: 'モゾモゾと長く迷い、横へ走る', nib: () => [[0.7, 0.24, 0]], soft: 1, gap: [0.95, 1.2], hz: 280, lag: 0.2, tell: '迷って横へ走った' },
};
function seabedDepth(z) {
return 2.6 + 6.6 * sstep(3, 24, z) + 1.2 * sstep(24, 60, z);
}
function makeFish(sp, u, rng) {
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
const REELS = new Set(['reel', 'chance', 'slack', 'lead']);
class Sim {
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
if (Math.hypot(h.x - x0, h.z - z0) > 6) break;
}
Object.assign(h, { t: this.R(70, 110), vx: this.R(-0.05, 0.05), vz: this.R(-0.05, 0.05), k: 0 });
}
inTide(x, z) {
return Math.hypot(x - this.hot.x, z - this.hot.z) < this.hot.r + 1.2;
}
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
useBait(n) {
const had = this.bait;
this.bait = Math.max(0, had - n);
this.emit('bait', { n: had - this.bait, left: this.bait });
return { from: had, to: this.bait };
}
lostBait() {
const b = this.bite;
this.fish = null;
this.slip = 0;
b.seq = null;
b.dir = 0;
if (!this.gentle) this.useBait(1);
Object.assign(b, { phase: this.bait ? 'wait' : 'empty', t: 0, wait: this.R(4, 8) });
if (!this.bait) this.emit('nobait');
}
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
landing(power, aim) {
const d = 9 + 25 * power,
ang = clamp(aim, -1, 1) * 0.42,
tof = 0.95 + d * 0.032;
return { ang, tof, x: Math.sin(ang) * d + this.wind.x * tof * 0.3, z: Math.cos(ang) * d + this.wind.z * tof * 0.3 };
}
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
this.pullAway();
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
if (near) this.missed = (this.missed || 0) + (this.rematch ? 0 : 1);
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
: (this.forceSize ?? clamp(lo + this.rng() * (1 - lo), 0, 1) * (this.gentle ? 0.55 : 1));
const f = makeFish(sp, u, this.rng);
if (this.rematch) f.worn = Math.min(3, rv.met);
const a = this.R(0, 6.28);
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
stepDrift(dt) {
const r = this.rig,
b = this.bite,
inp = this.input;
b.t += dt;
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
}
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
}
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
type = 'rest';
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
}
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
const running = Math.hypot(pd[0], pd[1]) > 0.1;
this.cq = running ? clamp(-(this.rx * pd[0] + this.ry * pd[1]) * 1.15, -1, 1) : 0;
const good = Math.max(0, (this.cq - 0.25) / 0.75),
bad = Math.max(0, (-this.cq - 0.25) / 0.75);
const cush = (this.cushion = clamp((give ? 0.8 : 0.5) + 0.5 * good - 0.46 * bad, 0.04, 1)),
K = 1 / (this.L / 62 + 0.03 + 0.42 * cush);
const vrel = -(f.vx * dx + f.vy * dy + f.vz * dz);
let T = K * Math.max(0, D - this.L);
if (T > 0) T = Math.max(0, T + 0.09 * clamp(vrel, -4, 6));
const a = f.act;
let pulse = 0;
if (a.type === 'knock')
pulse =
Math.pow(Math.max(0, Math.sin(this.time * (f.sp.id === 'ishidai' ? 17 : 24))), 3) *
0.34 *
Math.min(f.F, 4) *
(0.3 + 0.7 * f.E) *
(reel ? 1.3 : 1 - 0.55 * good);
if (f.air) pulse = Math.min(Math.max(0, Math.sin(f.airT * SHAKE)) * (0.15 + 0.5 * T), Math.max(0, Ts * 1.08 - T));
if (T > 0.02) T = Math.max(0, T + pulse);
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
const base = this.dragLimit(),
lim = Math.max(0.12, base * (reel ? 1.15 : give ? 0.5 : 1.02) * (1 + 0.45 * bad));
if (!this.slipping && T > lim * 1.12) this.slipping = true;
else if (this.slipping && T < lim * 0.97) this.slipping = false;
this.slip = this.slipping ? clamp((T - lim) * CFG.slipK, 0, 9) : 0;
this.L += this.slip * dt;
const loose = clamp(1 - T / 0.35, 0, 1);
const rv = reel
? (CFG.reelSpeed * clamp(1 - T / CFG.reelStall, 0, 1) * (this.chance > 0 ? 1.45 : 1) + 2.4 * loose) *
(this.slipping ? 0 : 1)
: md === 'brace'
? 3.0 * loose
: 0;
this.reelV = damp(this.reelV, rv, 12, dt);
this.L = Math.max(2.2, this.L - this.reelV * dt);
this.handle = reel ? 1 : 0;
this.spin = reel && this.slipping;
if (this.spin) this.twist = Math.min(0.8, this.twist + dt * CFG.twK);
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
this.nextAct(f);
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
if (f.sp.fury && A.run && !A.read && this.cq > 0.45) {
A.read = 1;
const q = A.t < 0.2 ? 0 : clamp((CFG.furyT - A.t) / 0.3, 0, 1);
this.fury = Math.min(1, this.fury * 0.4 + q);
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
0.18 * sstep(A.tele + 0.9, A.dur, A.t);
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
this.nextAct(f, this.R(1.5, 2.1));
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
if (press < 0.3 && !A.run) f.E = Math.min(0.9, f.E + dt * 0.03);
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
if (f.E < 0.22 && f.y < -0.35) fy += 0.05 * f.kg + 0.05;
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
const leap = A.type === 'rise' && A.t > CFG.leapT;
if (!f.air && f.y > -0.12 && !leap) {
f.y = -0.12;
f.vy = Math.min(0, f.vy);
}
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
f.shk = n;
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
this.T = T;
this.D = D;
this.dist = hd;
this.Ts_ = damp(this.fightT < 0.05 ? T : (this.Ts_ ?? T), T, 9, dt);
this.maxT = Math.max(this.maxT, this.Ts_);
this.maxRun = Math.max(this.maxRun, hd - this.startDist);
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
this.slackTotal += dt;
} else this.slack = Math.max(0, this.slack - dt * 3);
if (this.slack > 1.4 && this.land.ph !== 'window') this.hookHold -= dt * (0.12 + 0.22 * (this.slack - 1.4));
if (r > 0.9) this.hookHold -= dt * 0.03;
if (bad > 0.2) this.hookHold -= dt * 0.1 * bad;
if (A.type === 'knock' && reel) this.hookHold -= dt * 0.03;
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
if (c && REELS.has(c.id) && REELS.has(n[0]) && c.t < 2.5) return;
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
const SIZE_NAMES = ['小型', '良型', '大型', '特大'];
const SIZE_FROM = [0, 0.3, 0.6, 0.86];
const sizeRate = (sp, len) => (len - sp.len[0]) / (sp.len[1] - sp.len[0]);
const sizeTier = (sp, len) =>
len ? SIZE_FROM.filter((t, i) => i === 0 || sizeRate(sp, len) > t).length - 1 : -1;
const stampsOf = (s, r) => (r ? r.st | (1 << sizeTier(s, r.len)) : 0);
const STAMPS = TARGETS.length * 4;
const stampCount = (rec) =>
TARGETS.reduce((a, s) => {
let b = stampsOf(s, rec[s.id]),
n = 0;
for (; b; b >>= 1) n += b & 1;
return a + n;
}, 0);
const RIVAL_FROM = 0.45;
const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) && v >= lo ? Math.min(v, hi) : 0);
const hasCatch = (rec) => TARGETS.some((s) => rec[s.id]);
function cleanRec(o) {
if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
const out = {};
if (o.left === true) out.left = true;
for (const s of SPECIES) {
const r = Object.hasOwn(o, s.id) ? o[s.id] : null;
if (!r || typeof r !== 'object') continue;
const len = num(r.len, s.len[0] - 0.1, s.len[1]),
kg = num(r.kg, 0.01, Math.ceil(s.k * s.len[1] ** 3 * 0.107) / 100);
if (!len || !kg) continue;
out[s.id] = { n: Math.floor(num(r.n, 1, 99999)) || 1, len, kg, st: s.gedo ? 0 : Math.floor(num(r.st, 0, 15)) };
const rev = Math.floor(num(r.rev, 1, 9999));
if (rev) out[s.id].rev = rev;
}
const dodge = Math.floor(num(o.dodge, 1, 9999));
if (dodge) out.dodge = dodge;
const b = o.best && typeof o.best === 'object' ? num(o.best.kg, 0.01, 999) : 0;
if (b) out.best = { kg: b, n: Math.floor(num(o.best.n, 1, 99)) || 1 };
const v = o.rival;
if (v && !SP[v.sp]?.gedo && typeof v === 'object' && typeof v.sp === 'string' && Object.hasOwn(SP, v.sp) && [0, 1, 2].includes(v.zone)) {
const s = SP[v.sp],
len = num(v.len, s.len[0], s.len[1]);
if (len && sizeRate(s, len) >= RIVAL_FROM - 0.01)
out.rival = { sp: v.sp, len, zone: v.zone, met: Math.floor(num(v.met, 1, 999)) || 1 };
}
return out;
}
function settle(rec, r) {
const sp = SP[r.sp],
o = rec[r.sp],
out = { known: !!o, stamps: [] },
rv = rec.rival;
if (sp.gedo) {
out.gedo = true;
if (r.res === 'caught') rec[r.sp] = { n: (o?.n || 0) + 1, len: Math.max(o?.len || 0, r.len), kg: Math.max(o?.kg || 0, r.kg), st: 0 };
} else if (r.res === 'caught') {
const best = Math.max(o?.len || 0, r.len),
tier = sizeTier(sp, r.len),
had = stampsOf(sp, o);
Object.assign(out, { isNew: !o || r.len > o.len, first: !o, prev: o?.len, best });
if (!(had & (1 << tier))) out.stamps.push(tier);
rec[r.sp] = { n: (o?.n || 0) + 1, len: best, kg: Math.max(o?.kg || 0, r.kg), st: had | (1 << tier) };
if (o?.rev) rec[r.sp].rev = o.rev;
if (r.rematch && rv) {
rec[r.sp].rev = (o?.rev || 0) + 1;
out.revenge = rv.met + 1;
delete rec.rival;
}
} else {
const any = hasCatch(rec);
if (r.rematch && rv) {
rv.met++;
out.rival = 'again';
} else if (any && sizeRate(sp, r.len) >= RIVAL_FROM && (!rv || sizeRate(sp, r.len) > sizeRate(SP[rv.sp], rv.len))) {
rec.rival = { sp: r.sp, len: r.len, zone: r.zone, met: 1 };
out.rival = 'new';
}
}
return out;
}
function bestSpot(id, q0 = 0, q1 = 1, band = null) {
let b = { p: -1 };
for (const h of band ? [band] : Object.keys(TOD_LABEL))
for (let z = 0; z < 3; z++)
for (let t = 0; t < 3; t++) {
const p = spotOdds(id, h, t, ZONES[z].d, q0, q1);
if (p > b.p) b = { p, band: h, zone: z, tana: t };
}
return b;
}
const place = (b, time) =>
`${time ? TOD_LABEL[b.band] + 'の' : ''}${ZONES[b.zone].name}、${TANA[b.tana].label === '中層' ? '中層の' : TANA[b.tana].label}タナ`;
function howTo(id, q0 = 0, q1 = 1, tod = null) {
const all = bestSpot(id, q0, q1);
if (tod === null) return place(all, true);
const now = bestSpot(id, q0, q1, todBand(tod));
return now.p > all.p * 0.45 ? place(now, false) : place(all, true);
}
const fishName = (rec, id) => (rec[id] ? SP[id].name : '正体不明の魚');
const about = (len) => Math.round(len / 5) * 5;
function nextGoal(rec, lastId, tod) {
const rv = rec.rival;
if (rv)
return {
kind: 'rival',
t: `逃した${about(rv.len)}cmを取り返す`,
how: `${ZONES[rv.zone].name}へ投げる。${fishName(rec, rv.sp)}`,
};
const band = todBand(tod),
left = (s) => {
const b = stampsOf(s, rec[s.id]);
return [0, 1, 2, 3]
.filter((i) => !(b & (1 << i)))
.map((i) => ({ s, i, q0: SIZE_FROM[i], q1: SIZE_FROM[i + 1] ?? 1 }))
.map((g) => ({ ...g, p: bestSpot(s.id, g.q0, g.q1, band).p }));
};
const say = ({ s, i, q0, q1 }) => {
const cm = (q) => s.len[0] + q * (s.len[1] - s.len[0]);
let need = Math.floor(cm(q0) * 10);
while (sizeTier(s, need / 10) < i) need++;
const gap = need / 10 - rec[s.id].len;
return {
kind: 'size',
t:
gap > 0
? `${s.name}の${SIZE_NAMES[i]}。自己記録＋${gap.toFixed(1)}cm`
: `${s.name}の${SIZE_NAMES[i]}。${Math.floor(cm(q1))}cmまでの1匹`,
how: howTo(s.id, q0, q1, tod),
id: s.id,
q0,
q1,
};
};
const top = (a) => a.sort((x, y) => y.p - x.p)[0],
unseen = TARGETS.filter((s) => !rec[s.id]),
up = (s) => (rec[s.id] ? left(s).filter((g) => g.p > 0.02 && g.i > sizeTier(s, rec[s.id].len)) : []);
const aim = SP[lastId]?.gedo ? null : SP[lastId],
last = aim && top(up(aim));
if (last) return say(last);
if (unseen.length) {
const u = top(unseen.map((s) => ({ s, p: bestSpot(s.id, 0, 1, band).p }))).s;
return { kind: 'unseen', t: 'まだ見ぬ魚に会う', how: howTo(u.id, 0, 1, tod), id: u.id, q0: 0, q1: 1 };
}
const big = TARGETS.flatMap(up);
if (big.length) return say(top(big));
const rest = TARGETS.flatMap(left);
if (rest.length) return say(top(rest));
const s = aim || TARGETS[0];
return {
kind: 'record',
t: `${s.name}の自己記録 ${rec[s.id].len.toFixed(1)}cmを超える`,
how: howTo(s.id, 0.86, 1, tod),
};
}
const biteNote = (id) => BITES[id].say;
const newTrip = (rec) => ({ n: 0, kg: 0, fish: {}, gedo: {}, bad: 0, was: rec.best?.kg || 0 });
function addTrip(trip, rec, r) {
const g = !!SP[r.sp].gedo;
if (g) trip.bad += r.bait.from - r.bait.to;
if (r.res !== 'caught') return;
const a = g ? trip.gedo : trip.fish,
q = (a[r.sp] ||= { n: 0, len: 0 });
q.n++;
q.len = Math.max(q.len, r.len);
if (g) return;
trip.n++;
trip.kg = Math.round((trip.kg + r.kg) * 100) / 100;
if (trip.kg > (rec.best?.kg || 0)) rec.best = { kg: trip.kg, n: trip.n };
}
const S = (() => {
const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uZen,uHor,uGlow,uSunC,uDeep,uCloudL,uCloudD,uL; uniform float uTime,uStar,uSunVis,uNight,uLamp;
uniform sampler2D uNoise;
#define PI 3.14159265
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 skyBase(vec3 d){
float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-y*3.4));
float sd=max(dot(d,uL),0.); vec2 dh=normalize(d.xz+1e-5), lh=normalize(uL.xz+1e-5);
float side=pow(max(dot(dh,lh)*.5+.5,0.),10.);
c+=uGlow*exp(-y*7.)*side*.62;
c+=uSunC*(pow(sd,7.)*.035+pow(sd,48.)*.07+pow(sd,420.)*.22);
return c;
}
vec4 clouds(vec3 d){
if(d.y<.004) return vec4(0.);
vec2 p=d.xz/(d.y+.11); vec2 q=p*.052+vec2(uTime*.0009,uTime*.0004);
float n=texture(uNoise,q).r*.62+texture(uNoise,q*3.1+.37).g*.26+texture(uNoise,q*9.3+.11).b*.12;
vec2 lo=normalize(uL.xz+1e-4)*.012;
float n2=texture(uNoise,q+lo).r*.62+texture(uNoise,(q+lo)*3.1+.37).g*.26+.06;
float a=smoothstep(.50,.72,n); float lit=clamp((n-n2)*5.+.42,0.,1.);
float sd=max(dot(d,uL),0.); vec3 c=mix(uCloudD,uCloudL,lit); c+=uSunC*pow(sd,10.)*.16*(1.-a*.6);
a*=smoothstep(.0,.10,d.y)*.86; return vec4(c,a);
}
vec3 mountains(vec3 d,vec3 c,float aa){
float x=atan(d.x,d.z), e=d.y/max(length(d.xz),1e-4); if(e>.16) return c;
vec3 haze=mix(uHor,uGlow,.18)*.92; vec3 amb=uZen*.5+uHor*.16;
for(int i=0;i<3;i++){ float f=float(i);
float n=texture(uNoise,vec2(x*(.42+.22*f)+.13+f*.31,.21+f*.27)).r, m=texture(uNoise,vec2(x*(2.6+f*1.3)+f*.17,.63+f*.11)).g, t=texture(uNoise,vec2(x*(17.+f*9.),.35+f*.2)).b;
float env=i==0?1.:i==1?smoothstep(-.10,.16,x)+smoothstep(-.18,-.42,x)*.7:smoothstep(-.085,-.24,x);
float h=(.012+(n-.32)*(.15-.02*f)*env+(m-.5)*.018*env+(t-.5)*(.0012+.0014*f)*env)*(i==0?.9:1.)-(1.-env)*.03;
float cov=smoothstep(-aa,aa,h-e);
float m2=texture(uNoise,vec2(x*3.1+f*.4,e*5.2+f*.3)).g,m3=texture(uNoise,vec2(x*13.,e*17.+f*.3)).b; float shade=.75+1.3*(m2-.45)+.7*(m3-.5); vec3 rock=(amb*vec3(.62,.74,.66)+uSunC*.012*shade)*(.55+.45*shade);
float fog=(i==0?.80:i==1?.52:.26); fog=mix(fog,1.,exp(-max(e,0.)*75.)*.55);
c=mix(c,mix(rock,haze,fog),cov);
}
float lx=-.145, ln=texture(uNoise,vec2(lx*.42+.13,.21)).r, lm=texture(uNoise,vec2(lx*2.6,.63)).g; vec2 q=vec2(x-lx,e-(.012+(ln-.32)*.15+(lm-.5)*.018)*.9+.0012); float w=.0021-.03*q.y*.9; float tw=smoothstep(aa*.8,-aa*.8,max(abs(q.x)-max(w,.0012),max(-q.y,q.y-.0165)));
c=mix(c,mix(vec3(.85)*(uHor*.55+uSunC*.05),haze,.18),tw);
float ld=length((q-vec2(0.,.0175))*vec2(1.,1.)); c+=vec3(1.,.86,.55)*uLamp*(smoothstep(.0022,.0,ld)*6.+exp(-ld*170.)*.7+exp(-ld*36.)*.05);
return c;
}
`;
const FULL_VS = `#version 300 es
in vec2 a; out vec2 vN; void main(){vN=a;gl_Position=vec4(a,0.,1.);}`;
const WAVE_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o;
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){ vec2 p=vN*.5+.5; vec2 s=vec2(0.); float h=0.;
for(int i=0;i<56;i++){ float f=float(i); float m=1.5+pow(f/56.,1.5)*30.; float ang=(h1(f+1.)-.5)*2.7+(f<8.?0.:(h1(f+7.)-.5)*1.4);
vec2 k=floor(vec2(cos(ang),sin(ang))*m+.5); if(dot(k,k)<.5) k=vec2(1.,0.); float kl=length(k);
float a=.9/pow(kl,1.28); float ph=6.2831853*(dot(k,p)+h1(f+31.)); float e=exp(sin(ph)-1.); h+=a*(e-.42); s+=a*e*cos(ph)*k; }
o=vec4(s*.42,h*.5,1.); }`;
const RIP_VS = `#version 300 es
in vec2 a; in vec4 i0; in vec4 i1; uniform mat4 uVP; out vec2 q; flat out vec4 d; out vec2 wp;
void main(){ q=a*i0.z; d=vec4(i0.w,i1.xyz); wp=i0.xy+q; gl_Position=uVP*vec4(wp.x,0.,wp.y,1.); }`;
const RIP_FS = `#version 300 es
precision highp float; in vec2 q; flat in vec4 d; in vec2 wp; out vec4 o; uniform sampler2D uNoise;
void main(){ float r=length(q)+1e-4, age=d.x, amp=d.y;
if(d.z<.5){ float fr=.92*age+.05, lam=.42+age*.10; float env=smoothstep(fr+.16,fr-.06,r)*smoothstep(fr*.1-.12,fr*.55+.05,r);
float fade=1.-smoothstep(.22,.55,fwidth(r)/lam); float a=amp*env*exp(-age*.62)/(1.+r*.75)*fade; float s=a*cos(6.28318/lam*(r-fr)); o=vec4(s*q/r,0.,0.); }
else { float R=d.w; float n=texture(uNoise,wp*.33+age*.01).g*.6+texture(uNoise,wp*1.1).b*.4; float n2=texture(uNoise,wp*2.3-age*.02).b, g=R*(.62+.38*(1.-exp(-age*2.2))); float m=smoothstep(g,g*.45,r+(n-.5)*g*1.7)*smoothstep(.30+.10*age,.56+.10*age,n2*.55+n*.5)*mix(1.,smoothstep(.05,.55,r/g),clamp(age*.8,0.,.85));
float a=amp*m*exp(-age*.55); o=vec4((n-.5)*q/r*a*.3,a,0.); } }`;
const SEA_FS =
COMMON +
`
in vec2 vN; out vec4 o; uniform vec3 uCam,uRt,uUp,uFw; uniform vec2 uTan; uniform float uPx,uChop,uSwell; uniform sampler2D uWave,uUnder,uRip; uniform vec4 uScr0,uScr1,uHot; uniform vec3 uFlt; uniform float uFlash;
float bedZ(float z){return 2.6+6.6*smoothstep(3.,24.,z)+1.2*smoothstep(24.,60.,z);}
vec3 starf(vec3 d){ if(uStar<.01||d.z<.05) return vec3(0.); vec2 g=d.xy/d.z*46.; vec2 c=floor(g), f=fract(g)-.5; float h=h21(c); vec2 of=vec2(h21(c+3.1),h21(c+7.7))-.5; float r=length(f-of*.7);
float tw=.7+.3*sin(uTime*(1.+h*3.)+h*40.); float b=pow(h,9.)*tw; return mix(vec3(1.,.86,.7),vec3(.7,.84,1.),h21(c+1.7))*b*smoothstep(.10,.0,r)*1.5*uStar*smoothstep(.02,.2,d.y); }
vec3 skyFull(vec3 d){ vec3 c=skyBase(d); c+=starf(d); float sd=dot(d,uL);
if(uNight>.5){ float m=smoothstep(.99984,.99987,sd); float cr=texture(uNoise,d.xy*4.).g; c=mix(c,vec3(1.25,1.2,1.05)*(.72+.5*cr),m*uSunVis); c+=vec3(.28,.34,.45)*pow(max(sd,0.),900.)*.8*uSunVis; }
else c+=uSunC*smoothstep(.99986,.99993,sd)*9.*uSunVis;
vec4 k=clouds(d); c=mix(c,k.rgb,k.a); return mountains(d,c,uPx*.75); }
vec3 skyRefl(vec3 d,float rough){ vec3 c=skyBase(d); vec4 k=clouds(d); c=mix(c,k.rgb,k.a*.9); return mountains(d,c,.02+rough*.14); }
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){
vec3 rd=normalize(uFw+uRt*vN.x*uTan.x+uUp*vN.y*uTan.y); vec3 col;
float hy=rd.y;
if(hy>-.0012){ col=skyFull(normalize(vec3(rd.x,max(rd.y,.0),rd.z))); }
else {
float t=uCam.y/-hy; t=min(t,2600.); vec2 p=uCam.xz+rd.xz*t;
float sw=0.; vec2 ss=vec2(0.);
for(int i=0;i<3;i++){ float f=float(i); vec2 dr=normalize(vec2(.35+f*.5,-1.+f*.28)); float k=.34+f*.27, a=(.085-.02*f)*uSwell; float ph=dot(p,dr)*k-uTime*sqrt(9.8*k)*.62+f*2.; sw+=a*sin(ph); ss+=a*k*cos(ph)*dr; }
float near=exp(-t*.02); p+=rd.xz/max(-hy,.05)*(-sw)*near; ss*=mix(.35,1.,near);
vec4 w0=texture(uWave,rot(p,.35)/19.+uScr0.xy), w1=texture(uWave,rot(p,-.62)/6.1+uScr0.zw), w2=texture(uWave,rot(p,1.12)/1.9+uScr1.xy);
vec2 s0=rot(w0.xy,-.35),s1=rot(w1.xy,.62),s2=rot(w2.xy,-1.12);
float gust=texture(uNoise,p*.0052+uScr1.zw).r; float gs=mix(.55,1.35,smoothstep(.35,.65,gust));
vec2 sl=ss*1.25+(s0*.40+s1*.54*gs+s2*.40*gs*exp(-t*.03))*uChop;
float tide=0.,rim=0.,streak=0.; vec2 hp=p-uHot.xy;
if(uHot.w>.01&&dot(hp,hp)<uHot.z*uHot.z*2.6){ vec2 fl=uScr1.zw*.6; float wb=(texture(uNoise,p*.045+fl).r-.5)*.62+(texture(uNoise,p*.15-fl).g-.5)*.34+(texture(uNoise,p*.47+fl).b-.5)*.10; float hd=length(hp)/uHot.z+wb;
tide=uHot.w*smoothstep(1.16,.70,hd); rim=uHot.w*smoothstep(.34,.0,abs(hd-.95));
vec2 hq=rot(hp,.16)+vec2(0.,(texture(uNoise,p*.06+.3).g-.5)*5.); float sg=texture(uNoise,vec2(hq.x*.055-uTime*.003,hq.y*.36)).g*.6+texture(uNoise,vec2(hq.x*.16,hq.y*.95+uTime*.004)).b*.4;
float gr=texture(uNoise,p*.9+uScr0.zw).b*.5+texture(uNoise,p*vec2(2.1,2.9)-uScr0.xy).b*.5;
float fr=smoothstep(14.,30.,t), ln=smoothstep(.53-.07*fr,.66-.07*fr,sg); vec2 fd=p-uFlt.xy, fv=normalize(uFlt.xy+1e-4); float fa0=dot(fd,fv), calm=1.-uFlt.z*.92*smoothstep(1.,.45,length(vec2(dot(fd,vec2(-fv.y,fv.x))/(1.3+.035*t),(fa0-.10*t)/(1.2+.17*t)))+wb*.35); rim*=calm;  streak=calm*clamp(ln*tide*.75+rim*smoothstep(.40,.62,sg)*1.05,0.,1.)*mix(smoothstep(.40,.62,gr+.12*ln),1.,fr*.6); sl*=1.-.62*tide; }
vec2 suv=vN*.5+.5; vec4 rp=texture(uRip,suv); sl+=rp.xy; float foam=rp.z;
float var=uChop*(.05+.17*(1.-exp(-t*.028)));
vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); vec3 V=-rd;
N=normalize(N+vec3(V.x,0.,V.z)*var*.55);
float dv=dot(N,V), nv=max(.5*(dv+sqrt(dv*dv+.016)),.012); float F=.02+.98*pow(1.-nv,5.); F=F/(1.+F*mix(1.9,0.,smoothstep(8.,70.,t))); F*=mix(1.,.62,clamp(var*3.2,0.,1.))*mix(.72,1.,smoothstep(6.,26.,t));
vec3 R=reflect(-V,N); R.y=abs(R.y)+.008; R=normalize(R); vec3 refl=skyRefl(R,var);
vec3 rf=refract(-V,N,.752); float depth=bedZ(p.y)-.7*texture(uNoise,p*.05).g*smoothstep(9.,2.,p.y); float ph=depth/max(-rf.y,.3);
vec2 bp=p+rf.xz*ph; float bn=texture(uNoise,bp*.11).r, bm=texture(uNoise,bp*.43).g, bd=texture(uNoise,bp*1.7).b;
float rk=smoothstep(.44,.6,bn*.65+bm*.35); vec3 bed=mix(vec3(.30,.28,.21)*(.8+.4*bd),vec3(.10,.105,.075)*(.4+1.4*bm*bd*1.6),rk);
vec2 cu=bp*.33; float c1=texture(uWave,cu/2.7+uScr0.zw*1.3).b,c2=texture(uWave,cu/2.1-uScr0.xy*1.7+.4).b; float ca=pow(clamp(1.-abs(c1+c2)*1.9,0.,1.),5.);
vec3 ext=vec3(.40,.105,.095); float lum=dot(uSunC,vec3(.3,.5,.2))*uSunVis*max(uL.y,.12);
vec3 il=(uZen*.7+uHor*.5+uSunC*uSunVis*(.18+.4*max(uL.y,0.))*(1.+ca*2.2*(1.-uNight*.8)))*exp(-ext*depth*.75);
vec3 scat=uDeep*(1.+.34*lum); float hz=max(0.,w0.b*.5+w1.b*.3+sw*2.); scat+=uDeep*vec3(.7,1.25,1.)*hz*uChop*1.5*(.4+lum*.8);
vec3 wc=bed*il*exp(-ext*ph)+scat*(1.-exp(-ph*vec3(.42,.26,.25)));
vec2 ns=clamp(sl-rp.xy*.72,-.30,.30); vec4 un=texture(uUnder,clamp(suv-vec2(dot(ns,uRt.xz),dot(ns,vec2(uFw.x,uFw.z)))*vec2(.42,.26)/(4.+t*.55),.001,.999));
wc=mix(wc,wc*vec3(.62,.86,.74)+uDeep*vec3(.35,.75,.45),tide*.75); wc=wc*(1.-un.a)+un.rgb;
col=mix(wc,refl,F); col*=1.-tide*mix(.10,.42,smoothstep(12.,30.,t));
if(tide+rim>.01&&uStar>.05){ vec2 g=p*mix(vec2(4.6,2.6),vec2(2.4,1.0),smoothstep(12.,30.,t))+uScr0.xy*3.; vec2 c=floor(g); float h=h21(c+17.); vec2 of=vec2(h21(c+2.3),h21(c+5.9))*.6-.3; float tw=pow(max(0.,sin(uTime*(.5+h)+h*50.)),4.);
col+=vec3(.07,.52,.56)*(step(.62,h)*tw*smoothstep(.30,.0,length(fract(g)-.5-of))*max(tide,rim)*.85+streak*mix(.13,.34,smoothstep(14.,30.,t))+tide*mix(.012,.065,smoothstep(14.,30.,t)))*uStar; }
vec3 H=normalize(V+uL); float nh=max(dot(N,H),0.); float al=.0016+var*var*.42; float D=al/(PI*pow(nh*nh*(al-1.)+1.,2.));
float gf=.02+.98*pow(1.-max(dot(H,V),0.),5.); float spk=mix(1.,smoothstep(.45,.85,texture(uNoise,p*2.3+uScr0.xy*7.).b)*2.6,clamp(t*.02,0.,.65));
col+=uSunC*uSunVis*mix(.42,1.,smoothstep(.20,.55,uTan.y))*min(D*gf*.17*spk/max(nv,.08),6.5)*(1.-foam*.6)*(1.-.86*tide);
float fn=texture(uNoise,p*1.25+uScr0.xy).b*.5+texture(uNoise,p*.42).g*.5; float shore=smoothstep(4.0+fn*1.3+sw*4.,2.7,p.y+abs(p.x)*.12);
float wcap=smoothstep(.62,.8,gust)*smoothstep(1.15,1.8,uChop+w1.b*.9+w0.b)*.7; foam=clamp(min(foam,.74)+shore*.75+wcap,0.,1.1); float lace=abs(texture(uNoise,p*1.9-uScr0.xy).b-.5)*2.+abs(texture(uNoise,p*.83+uScr0.zw).g-.5)*1.4; float fa=smoothstep(1.-foam*.92,1.30-foam*.72,fn+.26*foam)*clamp(foam*1.6,0.,1.)*mix(1.,smoothstep(.62,.12,lace),clamp(1.25-foam*.8,0.,1.));
vec3 fc=(uHor*.55+uZen*.4+uSunC*uSunVis*(.10+.22*max(uL.y,0.)))*.95; col=mix(col,fc,clamp(fa,0.,.92)); col=mix(col,fc*.96,streak*mix(.58,.68,smoothstep(14.,30.,t))*(1.-.72*uStar)*(1.-shore));
float fogA=1.-exp(-max(t-60.,0.)*.0016); vec3 hzc=skyBase(normalize(vec3(rd.x,.004,rd.z))); col=mix(col,mix(col,hzc,.72),fogA);
}
o=vec4(col+uFlash,1.);
}`;
const FISH_VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aT; in vec2 aE; in float aK; in float aJ; uniform mat4 uVP; uniform vec3 uPos,uAx,uAy,uAz,uCam; uniform vec3 uHinge; uniform float uScale,uPhase,uAmp,uBend,uGape,uGill; uniform int uUnderPass;
out vec3 wP,wN,wT,wU; out vec2 vT,vE; out float vK; out float vPath;
void main(){ vec3 p=aP; vec3 n=aN; float u=.5-p.x;
if(aJ>0.){ float th=-uGape*uHinge.z*aJ, c=cos(th), s=sin(th); vec2 h=vec2(.5-uHinge.x,uHinge.y), d=p.xy-h; p.xy=h+vec2(c*d.x-s*d.y,s*d.x+c*d.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); }
if(aK<.5){ float gc=smoothstep(uGill-.10,uGill-.02,u)*smoothstep(uGill+.008,uGill-.008,u); p.z+=sign(p.z)*gc*uGape*.018; }
float A=(.010+.115*u*u)*uAmp; float a=uPhase-u*5.6; float z=A*sin(a)+uBend*(u-.32)*(u-.32)*.62; float dz=.23*u*uAmp*sin(a)-A*5.6*cos(a)+uBend*(u-.32)*1.24;
if(aK>.5&&aK<1.5) z+=.012*sin(uPhase*1.1+aE.x*.6)*aE.y;
p.z+=z; n=normalize(vec3(n.x+dz*n.z,n.y,n.z));
vec3 w=uPos+(uAx*p.x+uAy*p.y+uAz*p.z)*uScale; wN=uAx*n.x+uAy*n.y+uAz*n.z; wT=-uAx; wU=uAy; wP=w; vT=aT; vE=aE; vK=aK; vPath=0.;
if(uUnderPass==1&&w.y<0.){
float H=uCam.y, h=-w.y; vec2 d2=w.xz-uCam.xz; float d=length(d2)+1e-4; float lo=0.,hi=d; for(int i=0;i<9;i++){ float x=(lo+hi)*.5; float s1=x/sqrt(x*x+H*H), s2=(d-x)/sqrt((d-x)*(d-x)+h*h); if(s1>1.333*s2) hi=x; else lo=x; }
float x=(lo+hi)*.5; vec2 sp=uCam.xz+d2/d*x; vPath=sqrt((d-x)*(d-x)+h*h); vec4 c=uVP*vec4(sp.x,0.,sp.y,1.); float dist=length(w-uCam); c.z=(dist/80.*2.-1.)*c.w; gl_Position=c; }
else gl_Position=uVP*vec4(w,1.); }`;
const FISH_FS =
COMMON +
`
in vec3 wP,wN,wT,wU; in vec2 vT,vE; in float vK; in float vPath; out vec4 o; uniform vec3 uCam; uniform int uUnderPass; uniform float uWet,uResult,uGape,uSeed,uFill;
uniform sampler2D uSkin,uSkinN; uniform vec3 uIris,cBack;
vec3 env(vec3 d){ vec3 c=skyBase(normalize(vec3(d.x,max(d.y,.02),d.z))); vec3 lo=uDeep*1.6+uHor*.10; c=mix(lo,c,smoothstep(-.18,.12,d.y));
if(uResult>.5){ c=c*.42+vec3(.07); vec3 k=normalize(vec3(-.42,.70,-.58)); float b=smoothstep(.72,.97,dot(d,k)); c+=vec3(1.35,1.30,1.22)*b; c+=(uGlow*.22+uSunC*.14+.10)*smoothstep(.34,.0,abs(d.x*.8-d.y*.35-.62)); c+=vec3(.22,.28,.34)*smoothstep(.55,.95,dot(d,normalize(vec3(.6,-.3,-.7)))); }
return c; }
void main(){
if(uUnderPass==0&&uResult<.5&&wP.y<-.02) discard; if(uUnderPass==1&&wP.y>0.03) discard;
bool eye=vK>1.5&&vK<2.5, fin=vK>.5&&vK<1.5, bod=vK<.5;
vec4 t0=vec4(0.,0.,0.,1.), t1=vec4(.5,.5,0.,.5); if(vK<1.5){ t0=texture(uSkin,vT); t1=texture(uSkinN,vT); }
if(uResult>1.5){ if(t0.a<.05&&vK<1.5) discard; float l=eye?(length(vE)<.5?0.:.8):vK>2.5?0.:dot(t0.rgb,vec3(.3,.55,.15)); o=vec4(l,eye?.5:t1.r,fin?1.:eye?.6:0.,vK<1.5?t0.a:1.); return; }
vec3 V=normalize(uCam-wP), N=normalize(wN); if(uResult>.5) V=vec3(0.,0.,-1.); if(dot(N,V)<0.&&fin) N=-N;
vec3 L=uResult>.5?normalize(vec3(-.42,.74,-.52)):uL; vec3 T=normalize(wT-N*dot(wT,N)), B=normalize(wU-N*dot(wU,N));
vec3 alb=t0.rgb*t0.rgb; float metal=t1.b, gloss=t1.a, alpha=t0.a; vec2 nn=(t1.rg-.5)*2.; vec3 bn=normalize(N+T*nn.x*.55+B*nn.y*.55), wn=normalize(N+T*nn.x*.30+B*nn.y*.30); float u=vE.x;
if(fin&&alpha<.03) discard;
if(eye){
vec2 e=vE-vec2(dot(V,-T),dot(V,B))*.10*(1.-dot(vE,vE)); float r=length(e), an=atan(e.y,e.x), ro=length(vE); float st=texture(uNoise,vec2(an*.9,r*.35+.2)).b, s2=texture(uNoise,vec2(an*.35,.7)).g;
float pr=.58+.025*cos(an-.2); alb=uIris*(.55+.75*st)*mix(1.15,.42,smoothstep(.55,.95,r))*(.75+.5*s2); alb=mix(alb,uIris*1.5+.06,smoothstep(.05,.0,abs(r-pr-.045))*.6); alb*=mix(1.,.55,smoothstep(.1,.9,e.y)); alb=mix(vec3(.004,.006,.010),alb,smoothstep(pr-.025,pr+.02,r)); alb=mix(alb,cBack*.35,smoothstep(.86,.97,ro)); metal=.35*smoothstep(pr,pr+.06,r)*(1.-smoothstep(.8,.95,ro)); gloss=1.; bn=wn=N; }
else if(vK>2.5){ alb=mix(vec3(.20,.085,.075),vec3(.016,.007,.006),vE.x); metal=0.; gloss=.5; alpha=1.; bn=wn=N; }
float nl=dot(bn,L), nv=max(dot(bn,V),.02); vec3 H=normalize(L+V); float nh=max(dot(bn,H),0.);
vec3 amb=mix(uDeep*1.2+uHor*.10,uZen*.5+uHor*.45,bn.y*.5+.5); vec3 lc=uSunC*uSunVis*.34; if(uResult>.5){ amb=mix(vec3(.07,.085,.10),vec3(.25,.27,.30),bn.y*.5+.5)+uHor*.10; lc=vec3(1.16,1.09,.97); }
float wrap=max(nl*.86+.14,0.); vec3 dif=alb*(amb+lc*wrap*.92); if(!eye) dif+=alb*alb*lc*.22*smoothstep(-.35,.25,nl)*(1.-smoothstep(.25,.8,nl));
vec3 R=reflect(-V,bn); vec3 ir=.5+.5*cos(6.283*(nv*1.2+u*.5+vec3(0.,.33,.67))); vec3 f0=mix(vec3(.70,.73,.75),alb*1.5,.55)*(.90+.18*ir);
vec3 er=env(R); vec3 met=er*f0*.78+lc*f0*pow(nh,14.)*.75; vec3 c=mix(dif,dif*.55+met*.85,metal);
float fr=.03+.60*pow(1.-max(dot(wn,V),0.),5.); vec3 cr=env(reflect(-V,wn)); float wh=max(dot(wn,H),0.); float cs=pow(wh,320.)*2.0+pow(wh,60.)*.17+pow(nh,26.)*.07; c+=uWet*gloss*1.25*(cr*fr*(eye?1.5:fin?.6:.95)+lc*cs*(fin?.12:1.));
if(uFill>0.){ float rim=pow(1.-max(dot(N,V),0.),2.6); c+=uFill*(alb*(uHor*.55+uZen*.35+uSunC*uSunVis*.10)+(uHor*.45+uSunC*uSunVis*.16)*rim*uWet); }
if(fin){ c+=alb*lc*.42*pow(max(dot(-V,L),0.),2.); if(uResult>.5) c+=alb*(uHor*.30+.10)*(1.-alpha*.6); }
if(eye) c+=vec3(1.)*(smoothstep(.13,.06,length((vE-vec2(-.22,.32))*vec2(1.,1.35)))*(uResult>.5?1.25:.5*dot(uHor,vec3(.33)))+smoothstep(.10,.03,length(vE-vec2(.26,-.30)))*(uResult>.5?.25:.0));
if(uUnderPass==1){ float dep=max(-wP.y,0.); float ca=pow(clamp(1.-abs(texture(uNoise,wP.xz*.5+uTime*.03).g-.5)*5.,0.,1.),3.); vec3 ext=vec3(.40,.105,.095);
vec3 il=exp(-ext*vec3(.75,1.,1.)*(dep*.5+vPath*.55)); c=(dif*.95+met*metal*.55+alb*lc*ca*.5*max(N.y,0.))*il; float vis=exp(-vPath*.15); c=mix(uDeep*.22,c*1.25,.25+.75*vis); alpha*=clamp(vis*1.45,0.,1.); o=vec4(c*alpha,alpha); return; }
o=vec4(c*alpha,alpha); }`;
const OBJ_VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec4 aC; uniform mat4 uVP; uniform mat4 uM; out vec3 wP,wN; out vec4 vC;
void main(){ vec4 w=uM*vec4(aP,1.); wP=w.xyz; wN=mat3(uM)*aN; vC=aC; gl_Position=uVP*w; }`;
const OBJ_FS =
COMMON +
`
in vec3 wP,wN; in vec4 vC; out vec4 o; uniform vec3 uCam; uniform mat3 uV2W; uniform int uKind; uniform float uGlowK,uClip,uAlpha;
vec3 env(vec3 d){ vec3 c=skyBase(normalize(vec3(d.x,max(d.y,.02),d.z))); return mix(uDeep*1.4+uHor*.07,c,smoothstep(-.25,.18,d.y)); }
void main(){ vec3 N=normalize(wN), V=normalize(uCam-wP); if(dot(N,V)<0.) N=-N; vec3 c;
if(uKind==1){
if(wP.y<.03*sin(uTime*1.3+wP.x*2.)-.02) discard;
vec3 g=normalize(cross(dFdx(wP),dFdy(wP))); if(g.y<0.) g=-g; vec2 q=abs(g.y)>.62?wP.xz:abs(g.x)>abs(g.z)?wP.zy*vec2(1.,.8):wP.xy*vec2(1.,.8); float n=texture(uNoise,q*.30).r,m=texture(uNoise,q*1.15).g,d=texture(uNoise,q*3.2).b; float n2=texture(uNoise,q*1.15+vec2(.008,0.)).g,n3=texture(uNoise,q*1.15+vec2(0.,.008)).g;
N=normalize(mix(N,g,.35)+vec3(m-n2,0.,m-n3)*5.); vec3 a=mix(vec3(.075,.070,.066),vec3(.21,.19,.165),smoothstep(.35,.7,n*.6+m*.4))*(.55+.9*d); float wet=smoothstep(.85,.1,wP.y+(n-.5)*.8); a=mix(a,vec3(.07,.085,.035),smoothstep(.55,.05,wP.y+(m-.5)*.5)*.7); a*=mix(1.,.55,wet);
vec3 am=mix(uDeep*.8,uZen*.55+uHor*.42,N.y*.5+.5); c=a*(am+uSunC*uSunVis*.34*max(dot(N,uL),0.)); vec3 H=normalize(V+uL); vec3 r=reflect(-V,N); c+=wet*(env(r)*(.03+.5*pow(1.-max(dot(N,V),0.),5.))+uSunC*uSunVis*pow(max(dot(N,H),0.),90.)*.35);
o=vec4(c,1.); return; }
if(uClip>.5&&wP.y<-.01) discard; if(uClip<-.5&&wP.y>.02) discard;
vec3 wn=N,wv=V,al=vC.rgb; float gl=vC.a;
if(uKind==2){ wn=normalize(uV2W*N); wv=normalize(uV2W*V); }
vec3 am=mix(uDeep*1.0+uHor*.08,uZen*.55+uHor*.5,wn.y*.5+.5)+.012; vec3 lc=uSunC*uSunVis*.34; vec3 H=normalize(wv+uL); float nl=max(dot(wn,uL),0.), nh=max(dot(wn,H),0.), fr=.04+.96*pow(1.-max(dot(wn,wv),0.),5.);
vec3 r=env(reflect(-wv,wn)); float me=smoothstep(.7,1.,gl); vec3 d=al*(am+lc*nl); float gg=smoothstep(.1,.5,gl); c=mix(d,al*(r*1.05+am*.25)+lc*al*pow(nh,30.)*1.6,me); c+=gg*(r*fr*.8+lc*pow(nh,180.)*1.7)*(1.-me*.5); c+=al*uGlowK;
o=vec4(c*uAlpha,uAlpha); }`;
const PT_VS = `#version 300 es
in vec2 a; in vec4 i0; in vec4 i1; uniform mat4 uVP; uniform vec2 uAsp; out vec2 q; flat out vec3 k; flat out float el;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){ vec4 c=uVP*vec4(i0.xyz,1.); float w=i1.w; float blur=w>=2.?.050:.030; vec4 c2=uVP*vec4(i0.xyz+i1.xyz*blur,1.); vec2 d=(c2.xy/c2.w-c.xy/c.w)*vec2(uAsp.x,1.); float dl=length(d); vec2 ax=dl>1e-5?d/dl:vec2(0.,1.); float s=i0.w/c.w;
float st=min(dl*.5,s*(w>=2.?3.2:7.)); if(w>=1.&&w<2.){st=0.;ax=vec2(0.,1.);} float fade=clamp(s/uAsp.y,.30,1.); s=max(s,uAsp.y); fade*=mix(1.,s/(s+st*.35),step(w,1.));
vec2 off=ax*a.y*(s+st)+vec2(ax.y,-ax.x)*a.x*s; q=a; el=(s+st)/s; k=vec3(w,fade,h(float(gl_InstanceID)+floor(i0.w*9e4))); gl_Position=vec4(c.xy/c.w+off/vec2(uAsp.x,1.),c.z/c.w,1.); }`;
const PT_FS =
COMMON +
`
in vec2 q; flat in vec3 k; flat in float el; out vec4 o;
void main(){ float r=length(q); if(r>1.) discard; vec3 sky=uHor*.72+uZen*.38, lit=uSunC*uSunVis;
if(k.x>=2.){ float a=k.x-2.; vec2 p=vec2(q.x*(.42+.10*q.y),q.y*.085*min(el,4.))+k.z*7.; float n=texture(uNoise,p*.9).g*.5+texture(uNoise,p*vec2(2.3,1.6)).b*.5; float th=mix(.70,.42,a); float body=smoothstep(th,th+.12,n+.20*(1.-r)-.05); float m=body*smoothstep(1.,.45,length(q*vec2(1.,.92)))*min(1.,a*2.)*(.55+.45*a); vec3 c=sky*(.95+.35*n)+lit*(.10+.30*smoothstep(.55,.75,n)); o=vec4(c*m,m)*.88; return; }
if(k.x>=1.){ float a=k.x-1.; float n=texture(uNoise,q*.23+a*.7+k.z).g; float m=smoothstep(1.,.05,r+(n-.5)*1.1)*a; vec3 c=sky*.95+lit*.12; o=vec4(c*m,m); return; }
float m=exp(-r*r*2.6)*smoothstep(1.,.7,r); float core=exp(-dot(q-vec2(-.12,.18),q-vec2(-.12,.18))*9.); vec3 c=sky*1.05+lit*(.12+.55*core*step(.45,k.z)); float al=clamp(m*1.15,0.,1.)*k.x*k.y; o=vec4(c*al,al); }`;
const LINE_VS = `#version 300 es
in vec4 aP; in vec2 aS; out vec2 s; void main(){ s=aS; gl_Position=aP; }`;
const LINE_FS = `#version 300 es
precision highp float; in vec2 s; uniform vec4 uCol; out vec4 o; void main(){ float a=(1.-smoothstep(.35,1.,abs(s.x)))*s.y*uCol.a; o=vec4(uCol.rgb*a,a); }`;
const DOWN_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; uniform float uTh;
void main(){ vec2 u=vN*.5+.5; vec3 c=min(texture(uT,u+uTx*vec2(-1,-1)).rgb,vec3(12.))+min(texture(uT,u+uTx*vec2(1,-1)).rgb,vec3(12.))+min(texture(uT,u+uTx*vec2(-1,1)).rgb,vec3(12.))+min(texture(uT,u+uTx).rgb,vec3(12.)); c*=.25; float l=max(c.r,max(c.g,c.b)); c*=uTh>0.?smoothstep(uTh,uTh*2.4,l):1.; o=vec4(c,1.); }`;
const BLUR_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform vec2 uD;
void main(){ vec2 u=vN*.5+.5; vec3 c=texture(uT,u).rgb*.227; c+=(texture(uT,u+uD*1.385).rgb+texture(uT,u-uD*1.385).rgb)*.3162; c+=(texture(uT,u+uD*3.231).rgb+texture(uT,u-uD*3.231).rgb)*.0703; o=vec4(c,1.); }`;
const COPY_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT; uniform float uK; void main(){ vec2 u=vN*.5+.5; vec3 c=texture(uT,u).rgb; o=vec4(c*uK*(1.-.45*dot(vN*vec2(.8,.7),vN*vec2(.8,.7))),1.); }`;
const POST_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform sampler2D uT,uB1,uB2; uniform float uExp,uBloom,uDanger,uSeedT,uWhite,uSat; uniform vec2 uShake;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vN*.5+.5+uShake; vec3 c=texture(uT,u).rgb; c+=(texture(uB1,u).rgb*.55+texture(uB2,u).rgb*.75)*uBloom; c*=uExp;
float vg=dot(vN*vec2(.62,.80),vN*vec2(.62,.80)); c*=1.-.42*vg*vg-.10*vg; c=aces(c*.82); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),.22);
c=mix(c,vec3(.55,.04,.02),uDanger*smoothstep(.45,1.5,vg*1.4)*.8); c=mix(c,vec3(1.),uWhite); c+=(fract(sin(dot(gl_FragCoord.xy+uSeedT,vec2(12.9898,78.233)))*43758.5453)-.5)/160.; o=vec4(c,1.); }`;
return { COMMON, FULL_VS, WAVE_FS, RIP_VS, RIP_FS, SEA_FS, FISH_VS, FISH_FS, OBJ_VS, OBJ_FS, PT_VS, PT_FS, LINE_VS, LINE_FS, DOWN_FS, BLUR_FS, COPY_FS, POST_FS };
})();
const SKIN_VS = `#version 300 es
in vec2 aT; in vec2 aP; in vec4 aU; in float aK; out vec2 vP; out vec4 vU; flat out int vK;
void main(){ vP=aP; vU=aU; vK=int(aK+.5); gl_Position=vec4(aT*2.-1.,0.,1.); }`;
const SKIN_FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; in vec4 vU; flat in int vK; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform int uSp; uniform float uW; uniform vec3 cBack,cSide,cBelly,cFin,cAcc; uniform vec4 uTone,uSc,uMouth; uniform vec3 uEye; uniform vec2 uMet; uniform vec4 uHd;
#define PI 3.14159265
#define SS smoothstep
float H(vec2 p){ uvec2 q=uvec2(ivec2(floor(p))+32768); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13))*1274126177u; h^=h>>16; return float(h&0xffffffu)/16777215.; }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.3; a*=.5; } return s/.97; }
vec3 vor(vec2 p){ vec2 i=floor(p); vec3 r=vec3(9.,9.,0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=i+vec2(x,y); vec2 o=c+.15+.7*vec2(H(c+3.),H(c+71.)); float d=length(p-o); if(d<r.x){ r.y=r.x; r.x=d; r.z=H(c+137.);} else if(d<r.y) r.y=d; } return r; }
vec4 scales(vec2 g){ vec4 r=vec4(1.,0.,0.,.5); float bx=1e9; vec2 b=floor(g);
for(int j=-1;j<2;j++)for(int i=-2;i<2;i++){ float ro=b.y+float(j); vec2 id=vec2(b.x+float(i),ro); vec2 c=vec2(id.x+.5*mod(ro,2.)+.06*(H(id+9.)-.5),ro+.5); vec2 d=(g-c)/vec2(1.02,.98); float l=length(d); if(l<1.&&c.x<bx){ bx=c.x; r=vec4(l,d,H(id)); } } return r; }
vec3 C(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
float line(float d,float w){ return SS(w,w*.25,abs(d)); }
void body(){
float u=vU.x,a=vU.y,v=sin(a),y=vP.y,tp=vU.z,bt=vU.w; vec2 q=vec2(u,a*uHd.y*.72), p=vec2(u,y);
float n1=fbm(q*8.+3.), n2=fbm(q*27.+9.), n3=vn(q*230.), n4=fbm(q*85.+5.);
float w=v+(n1-.5)*.22+(n2-.5)*.08; vec3 c=mix(cBelly,cSide,SS(uTone.x,uTone.y,w)); c=mix(c,cBack,SS(uTone.z,uTone.w,w));
vec2 nn=vec2(0.); float gloss=.6, metal=uMet.x*SS(uTone.w+.1,uTone.z-.1,w)*SS(-1.25,-.75,v);
bool puf=uSp==10; vec2 E=uEye.xy; float er=uEye.z; vec2 ep=(p-E)/er; float re=length(ep);
float k1=max(0.,(.08-v)/1.08), k2=max(0.,(v-.08)/.92); float uo=uHd.x-.55*uHd.x*pow(k1,2.3)-.46*uHd.x*pow(k2,1.8)-.010*SS(.16,.30,abs(v-.12))+.004*(vn(vec2(v*9.,3.))-.5);
float dO=u-uo, head=SS(.0025,-.0025,dO); float ope=SS(-1.,-.72,v)*SS(.72,.5,v); bool isa=uSp==7; if(isa) ope*=mix(.10,.80,SS(.30,-.45,v));
float hx=E.x+(uHd.x-E.x)*.40, ycor=mix(E.y,bt,.52); float up=hx-.02*pow(max(0.,(y-ycor)/.06),2.)*.6-.9*max(0.,ycor-y)-.5*pow(max(0.,ycor-y)*6.,2.); float dP=u-up, pre=SS(bt*.98,bt*.8,y)*SS(E.y+er*.9,E.y,y);
float cheek=head*uSc.w*SS(1.5,2.1,re)*SS(uMouth.y+.004,uMouth.y+.03,u); vec2 g=vec2(uSc.x*(u+.16*u*u),(a/PI+.5)*uSc.y+.35*sin(u*9.)); if(head>.5) g*=1.35;
vec4 s=vec4(0.,0.,0.,.5); float sk=0., rim=0.;
if(uSc.x>0.){ s=scales(g); float px=uW/(uSc.x*.95); float lod=SS(1.8,5.,px); sk=uSc.z*lod*mix(1.,cheek*.55,head)*SS(.803,.775,u); rim=SS(.70,1.,s.x);
sk*=.45+.85*SS(.25,.70,fbm(q*vec2(9.,13.)+77.)); float shade=1.+sk*(.16*SS(.75,.1,s.x)-.30*rim+.34*(s.w-.5)); c*=shade; nn+=sk*vec2(-.42+1.05*rim*step(0.,s.y)+.35*(s.w-.5),.42*s.z+.35*(fract(s.w*7.)-.5)); metal*=1.+sk*(.5*(s.w-.5)-.35*rim); }
float body=1.-head;
if(uSp==0){ float b=.5+.5*cos((u*4.7+.10*sin(v*3.+u*9.)+.30*(n1-.5)+.05)*2.*PI); float m=SS(.42,.82,b*.62+n1*.55)*SS(-.65,.05,v); c=mix(c,cBack*.62,m*.72); c=mix(c,cBack*.6,SS(.58,.72,fbm(q*19.+40.))*SS(-.4,.4,v)*.5); c+=C(120.,96.,50.)*.18*SS(.62,.75,fbm(q*46.+2.)); }
else if(uSp==1){ float b=pow(.5+.5*cos((u*8.4+.03*sin(v*3.)+.42)*2.*PI),2.2); c*=1.-.40*b*SS(-.75,.1,v)*SS(.22,.30,u)*SS(.8,.7,u); c*=1.-.35*sk*rim*SS(-.4,.5,v); c=mix(c,cAcc,.55*exp(-pow(dO/.008,2.))*ope); c=mix(c,cBack*.62,head*SS(.1,.9,v)*.7); }
else if(uSp==2){ c=mix(c,C(205.,96.,78.),.35*(1.-rim)*sk*SS(-.5,.3,v)); float sp=SS(.86,.93,H(floor(vec2(g.x+.5*mod(floor(g.y),2.),g.y))+11.))*SS(.62,.30,s.x)*SS(-.25,.1,v)*body*SS(.79,.72,u); c=mix(c,C(60.,150.,240.),sp*.92); float bl=SS(.72,.80,fbm(q*60.+8.))*head*SS(-.1,.5,v); c=mix(c,C(90.,140.,220.),bl*.6); c=mix(c,C(80.,120.,205.),.65*SS(.32,.1,abs(re-1.42))*SS(.1,.8,ep.y)); c=mix(c,C(150.,40.,36.),.5*exp(-pow((dO+.002)/.006,2.))*ope); }
else if(uSp==3){ c=mix(c,cAcc,.8*SS(.80,.90,vor(q*vec2(34.,30.)).z)*SS(.34,.2,vor(q*vec2(34.,30.)).x)*SS(.05,.35,v)*body*.55); }
else if(uSp==4){ float b=0.; float wob=.012*sin(v*3.+1.)+.010*(n1-.5); float uu=u+wob; b+=SS(.021,.014,abs(uu-(E.x+.010+.018*v))); b+=SS(.022,.015,abs(uu-(.232+.012*v))); b+=SS(.026,.018,abs(uu-.345)); b+=SS(.028,.020,abs(uu-.462)); b+=SS(.027,.019,abs(uu-.575)); b+=SS(.024,.017,abs(uu-.675)); b+=SS(.018,.012,abs(uu-.758)); b=min(b,1.)*SS(-1.02,-.7,v+.1*sin(u*30.)); c=mix(c,cAcc*(.8+.5*n2),b*.9); metal*=1.-.8*b; c=mix(c,cAcc,.7*SS(.05,.02,u)); }
else if(uSp==5){ float by=.14-.16*u; float bd=SS(.13,.05,abs(v-by-.06+(n2-.5)*.05)); c=mix(c,cAcc,bd*SS(.0,.07,u)*.85); metal*=1.-.45*bd; c=mix(c,C(60.,110.,132.),SS(.3,.7,v)*.35*n1); }
else if(uSp==6){ float dot_=SS(.78,.20,length(vec2(s.y-.12,s.z)*vec2(.95,1.)))*min(sk*1.1,1.); c=mix(c,C(20.,36.,54.),dot_*.80*SS(-.95,-.25,v)*body); c=mix(c,C(112.,144.,168.),rim*sk*.42*SS(-.7,.3,v)); c=mix(c,C(112.,146.,176.),SS(.60,.74,fbm(q*vec2(14.,10.)+31.))*SS(.2,.7,v)*body*.35); c=mix(c,C(122.,142.,160.),head*SS(.85,-.4,v)*.55); c=mix(c,cAcc,.55*exp(-pow((dO+.003)/.005,2.))*ope*SS(-.8,.1,v)); }
else if(uSp==7){ float ry=(a/PI+.5)*uSc.y*1.5+.22*sin(u*95.+7.*n1)+.7*n2; float ln=SS(.30,.06,abs(fract(ry)-.5)); c=mix(c,C(48.,46.,38.),ln*(.45+.5*n1)*SS(-.85,-.35,v)*SS(.98,.6,v)*body*.85); float hd=SS(.035,-.085,dO); c=mix(c,C(138.,130.,82.),hd*.42*SS(-.75,-.1,v)*SS(1.05,.5,v)); c=mix(c,C(84.,82.,62.),hd*.45*SS(.35,.95,v)); c=mix(c,C(206.,206.,200.),.75*exp(-pow((dO+.007)/.0055,2.))*ope*SS(.1,-.4,v)); metal*=1.-.45*hd; c=mix(c,C(58.,60.,50.),.45*SS(.10,.0,abs(v-.62+.1*u))*body); c=mix(c,C(168.,160.,120.),.26*SS(.09,.0,abs(v-.42))*body); c=mix(c,C(60.,60.,50.),.34*SS(.09,.0,abs(v-.22+.1*u))*body); }
else if(uSp==8){ c=mix(c,C(196.,186.,120.),.45*SS(.16,.0,abs(v-.16))); c=mix(c,C(16.,18.,20.),SS(1.,.55,length((p-vec2(uHd.x-.004,E.y+.004))/vec2(.012,.011)))*.95); c=mix(c,C(210.,170.,170.),.25*SS(-.1,-.5,v)*n1); }
else if(uSp==9){ float m=fbm(q*vec2(9.,11.)+21.); float b=.5+.5*cos((u*4.4+.35*(n1-.5)+.12)*2.*PI); c=mix(c,C(92.,34.,24.),SS(.44,.62,m*.6+b*.34+n2*.12)*SS(-.7,.0,v)*.85); vec3 V=vor(q*vec2(26.,24.)+n2*1.4); c=mix(c,cAcc,SS(.44,.10,V.x+(n2-.5)*.35)*step(.52,V.z)*SS(-.9,-.3,v)*(.25+.45*n1)); c=mix(c,C(196.,120.,86.),SS(.6,.75,fbm(q*52.+3.))*.5); c=mix(c,C(236.,214.,196.),SS(-.55,-.95,v)*.6); }
else if(uSp==10){
vec3 yel=C(186.,164.,96.), pink=C(184.,166.,172.), brn=C(74.,50.,34.), blu=C(66.,84.,200.);
c=mix(c,yel,SS(.42,.62,u+(n1-.5)*.12)*SS(-.5,.3,v)*.85); c=mix(c,pink,SS(.42,.05,abs(v+.12+(n1-.5)*.4))*SS(.68,.35,u)*.75);
c=mix(c,cBack*(.75+.6*n2),SS(.38,.72,v+(n1-.5)*.25)*SS(.80,.45,u)); float by=mix(E.y-.006,.052,SS(E.x,.66,u)); float bd=SS(.040,.014,abs(y-by-.004+(n1-.5)*.05))*SS(E.x+er*.9,E.x+er*1.6,u)*SS(.72,.50,u); c=mix(c,brn*(.6+.8*n2),bd*.85); c=mix(c,C(92.,82.,50.),SS(.44,.62,fbm(q*vec2(13.,17.)+33.))*SS(-.2,.3,v)*.7);
c=mix(c,C(150.,120.,72.),SS(.26,.12,vor(q*vec2(74.,70.)).x)*SS(.0,.5,v)*SS(.35,.6,n1)*.6);
float sn=SS(E.x+er*1.5,.03,u+.04*(n1-.5)); c=mix(c,C(88.,70.,58.),sn*.85*SS(-.62,.05,v)); c=mix(c,C(64.,48.,36.),line(sin(u*120.-v*9.+n1*8.),.35)*sn*.4*SS(-.2,.2,v));
float th=atan(ep.y,ep.x); float ri=SS(4.2,1.5,re+1.6*(n1-.5))*SS(1.,1.2,re); float st=.5+.5*sin(th*13.+re*1.6+n1*7.); c=mix(c,mix(C(176.,150.,78.),C(70.,84.,120.),SS(.35,.65,st)),ri*.62*SS(.6,-.7,ep.x*.55+ep.y*.45)); c=mix(c,C(186.,160.,80.),.6*SS(.16,.0,abs(re-1.32+.1*(n2-.5))));
vec3 V=vor(q*vec2(40.,66.)+vec2(n2*2.2,n1*2.)); float lo=SS(.02,-.40,v+(n1-.5)*.45)*SS(.74,.54,u); c=mix(c,C(176.,154.,98.),lo*.7*SS(.12,.4,u)); float vr=V.x*(.75+.5*V.z); float blob=max(SS(.15,.05,abs(vr-.24)),.8*SS(.24,.10,vr)*step(.45,V.z)); float net=SS(.17,.03,V.y-V.x); c=mix(c,blu*(.6+.6*V.z),lo*max(blob*step(.18,V.z)*(1.-.4*SS(.30,.12,u)),net*max(SS(.36,.14,u),SS(-.62,-.9,v)*.8)*.85)*(.62+.38*n1)*.96); c=mix(c,C(120.,128.,206.),SS(-.35,-.8,v)*SS(.42,.05,u)*.45);
float rp=.5+.5*sin(u*235.+5.*sin(v*3.)+n1*9.); c=mix(c,C(168.,118.,140.),rp*.42*SS(.58,.70,u)*SS(.7,.1,abs(v+.1))); float fl=bt*.52+.012*sin(u*7.); c=mix(c,C(66.,70.,140.),line(y-fl,.0028)*SS(.24,.32,u)*SS(.60,.50,u)*.8); nn.y+=.8*line(y-fl-.002,.004)*SS(.24,.32,u)*SS(.60,.50,u);
vec2 gp=(p-vec2(.262,.010))/vec2(.016,.046); float gl=length(gp); c=mix(c,C(150.,144.,130.),SS(1.8,.7,gl+(n2-.5)*1.4)*.42); nn+=.4*gp/max(gl,.4)*SS(.6,.0,abs(gl-1.2)); c=mix(c,C(150.,150.,84.),SS(1.5,.8,length((p-vec2(.262,-.028))/vec2(.02,.02))+n2*.6)*.6); c=mix(c,C(84.,100.,140.),SS(.30,.06,abs(gl-1.4+(n1-.5)*1.4))*.25); c=mix(c,vec3(.012,.012,.02),SS(1.,.6,length((p-vec2(.262+.004*sin(y*60.),.010))/vec2(.0050,.026)))); gloss=.20+.36*n2; nn+=.7*(vec2(n4,fbm(q*85.+45.))-.5)+.35*(vec2(n2,fbm(q*27.+60.))-.5); }
else if(uSp==11){ c=mix(c,cBack*.55,rim*sk*.45); c=mix(c,C(196.,186.,164.),SS(.6,.1,s.x)*sk*.22); c=mix(c,cAcc,SS(1.,.5,length((p-vec2(.715,tp-.010))/vec2(.016,.015)))*.95); c=mix(c,C(22.,20.,26.),SS(1.,.6,length((p-vec2(.246,uHd.w+.022))/vec2(.010,.014)))*.85); }
else if(uSp==12){ float ro=abs(fract((a/PI+.5)*uSc.y*.5)-.5)*2.; float ds=SS(.62,.25,length(vec2(fract(g.x)-.5,(ro-.5)*1.2))*1.6); c=mix(c,C(196.,64.,50.),ds*.72*body*SS(-.75,-.4,v)); float bd=SS(.17,.09,abs(v-.10+(n2-.5)*.14)); c=mix(c,C(44.,40.,52.),bd*(.62+.3*n1)*SS(.03,.09,u)); float b2=SS(.12,.05,abs(v-.80)); c=mix(c,C(60.,64.,54.),b2*.5); c=mix(c,C(60.,150.,160.),line(sin(u*46.+v*7.+2.*sin(v*4.)),.42)*head*.42*SS(.2,-.3,v)); c=mix(c,C(206.,110.,74.),line(sin(u*46.+v*7.+1.7),.40)*head*.45); }
else if(uSp==13){ vec3 V=vor(q*vec2(52.,46.)); c=mix(c,cAcc,SS(.30,.17,V.x)*(.45+.4*V.z)*SS(-1.05,-.6,v)*mix(1.,.45,head)); c=mix(c,cBack*.6,SS(.5,.68,fbm(q*vec2(8.,12.)+50.))*.55); nn+=.16*vec2(n3-.5,n4-.5); gloss=.75; }
else if(uSp==14){ float ln=SS(.62,.2,abs(s.z)); c=mix(c,C(60.,68.,72.),ln*sk*.55*SS(-.45,.2,v)*body); c=mix(c,C(92.,98.,98.),head*SS(-.1,.7,v)*.5); c=mix(c,C(176.,160.,110.),head*SS(-.2,-.5,v)*SS(.13,.19,u)*.35); }
if(!puf){ float al=mix(.60,.02,SS(uHd.x,.74,u)); if(uSp==8) al=mix(.66,-.02,SS(.36,.47,u)); if(uSp==12) al=mix(.62,.0,SS(.60,.68,u)); if(uSp!=14){ float d=(a-al)*uHd.y*.95; float da=.5+.5*sin(g.x*2.*PI); float l=line(d,.0042)*body*SS(.80,.78,u); c*=1.-.38*l*da; nn.y+=.5*l*sign(d)*(-1.)*da; }
if(uSp==8){ float d=(a-al)*uHd.y*max(.25,(tp-bt)/(2.*uHd.y)); float hw=mix(.0016,.0100,SS(.40,.62,u))*SS(.80,.76,u); float z=SS(hw,hw*.6,abs(d))*body; float sc=fract(u*92.); c=mix(c,mix(C(224.,216.,180.),C(116.,110.,84.),SS(.62,.95,sc)),z*.8); nn+=z*vec2(-.6+1.6*SS(.7,.95,sc),1.1*sign(d)*SS(.1,.9,abs(d)/hw)); } }
if(!puf){ float gap=SS(.0042,.0,abs(dO-.0012))*ope; c*=1.-.72*gap; c*=1.-.30*exp(-max(dO,0.)/.010)*step(0.,dO)*ope; nn.x+=.75*exp(-pow((dO+.005)/.005,2.))*ope; c=mix(c,c*1.18+.01,exp(-pow((dO+.009)/.006,2.))*ope*.6);
float pl=exp(-pow(dP/.0032,2.))*pre; c*=1.-.34*pl; nn.x+=.55*exp(-pow((dP+.004)/.004,2.))*pre-.3*exp(-pow((dP-.004)/.004,2.))*pre; float dT=u-up-.026; float pt=exp(-pow(dT/.003,2.))*pre*SS(.0,-.2,v+.2); c*=1.-.14*pt;
metal=mix(metal,metal*(.75+.5*n1)*.9,head); c=mix(c,c*(.62+.80*n4),head*(isa?.35:.75)); c*=1.-(isa?.08:.22)*head*SS(.62,.78,fbm(q*vec2(48.,60.)+15.)); nn+=head*(isa?.16:.35)*(vec2(n4,fbm(q*85.+45.))-.5); c=mix(c,mix(cSide,vec3(.30,.12,.09),.35),head*.10*SS(-.1,-.7,v)); }
float orb=SS(.34,.0,abs(re-1.16)); c=mix(c,c*.52,orb*.8); nn-=normalize(ep+1e-4)*.28*SS(.3,.0,abs(re-1.28))*step(1.,re);
vec2 no=E+er*vec2(puf?-1.7:-1.55,.42); float nz=min(length((p-no)*vec2(1.,1.35)),length((p-no-er*vec2(.42,.10))*vec2(1.2,1.))); float nr=puf?.0050:.0040; c*=1.-.85*SS(nr,nr*.45,nz); c=mix(c,c*1.3+.01,SS(nr*.5,.0,abs(nz-nr*1.35))*.5);
float uc=uMouth.y, my=mix(uMouth.x,uMouth.z,pow(clamp(u/uc,0.,1.),1.25)), dm=y-my, lw=uHd.z; float inl=SS(uc+.006,uc-.004,u); float lip=SS(lw*1.05,lw*.7,abs(dm))*inl; vec3 lc=mix(cSide,cBelly,.6); if(uSp==9) lc=C(176.,96.,72.); if(uSp==4) lc=C(40.,40.,44.); if(uSp==2) lc=C(226.,150.,136.); if(puf) lc=C(150.,128.,112.); if(uSp==12) lc=C(214.,150.,120.);
c=mix(c,lc*(.78+.4*n4),lip*.75); metal*=1.-.7*lip; c*=1.-.5*SS(.0026,.0,abs(abs(dm)-lw*1.02))*inl; c=mix(c,vec3(.03,.012,.010),SS(.0024,.0008,abs(dm))*inl);
if(!puf){ vec2 m0=vec2(uc*.45,mix(uMouth.x,uMouth.z,.4)+lw*1.3), m1=vec2(uc+.010,uMouth.z-lw*.9); vec2 pa=p-m0,ba=m1-m0; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float dx=length(pa-ba*h); c*=1.-.32*SS(.0030,.0006,abs(dx-.0062))*SS(.0,.1,h); }
else { float te=SS(.0085,.0060,abs(dm))*SS(.012,.006,u); c=mix(c,C(226.,216.,188.),te); }
float n5=fbm(vec2(q.x*5.,q.y*34.)+90.); c*=.74+.52*n1; c*=.82+.36*n2; c*=.88+.24*n3; c*=.84+.32*n5; c=mix(c,c*vec3(1.10,1.02,.86),SS(.45,.75,fbm(q*11.+130.))*.8); c=mix(c,c*vec3(1.22,.80,.76),.45*SS(.03,.0,length((p-vec2(uHd.x+.012,uHd.w))/vec2(1.,1.6))-.012)*(puf?0.:1.));
nn+=(vec2(vn(q*vec2(120.,150.)),vn(q*vec2(120.,150.)+40.))-.5)*.10+(vec2(n2,fbm(q*27.+60.))-.5)*.22; c*=1.-.25*SS(.012,.0,abs(y-tp))*SS(.24,.28,u)*SS(.76,.72,u);
metal=clamp(metal*(.62+.75*n2),0.,1.); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.84); float al=1.-SS(.772,.800,u+.014*(vn(vec2(a*16.,1.))-.5)-.006*cos(a)); o0=vec4(sqrt(clamp(c,0.,1.)),al); o1=vec4(clamp(nn*.5+.5,0.,1.),metal,clamp(gloss*(.75+.5*n4),0.,1.));
}
void fin(){
float r=vU.x,t=clamp(vU.y,0.,1.),ns=vU.z,nt=vU.w,f=fract(r),id=floor(r),x=vP.x; vec3 c=cFin; vec2 nn=vec2(0.); float al=1.,ray,edge;
float n1=fbm(vec2(x*7.+float(vK)*9.,t*3.)), n2=fbm(vec2(r*2.2+float(vK)*5.,t*13.)), n3=vn(vec2(r*9.,t*90.)); bool puf=uSp==10;
if(r<ns){
float d=min(f,1.-f), w=.085*(1.-.8*t)+.008; ray=SS(w,w*.45,d); float sag=.26*sin(PI*pow(f,.62)); edge=1.-sag-.02; nn.x=(f<.5?1.:-1.)*ray*SS(0.,w,d)*.9; nn.x+=.18*sin(f*2.*PI)*(1.-ray); if(ray>.5) edge=1.; }
else {
float k=.21*SS(.28,1.,t), k2=.095*SS(.62,1.,t); float d=abs(abs(f-.5)-k); d=abs(d-k2); float w=mix(.17,.050,SS(.0,.75,t)); ray=SS(w,w*.4,d); float seg=.5+.5*sin(t*150.+id*2.); ray*=1.-.30*SS(.55,.95,seg)*SS(.25,.5,t); edge=1.-.045*SS(.25,.5,abs(f-.5))-.05*H(vec2(id,7.))-.05*vn(vec2(r*5.,3.)); nn.x=(f-.5>0.?1.:-1.)*ray*.35+.25*sin(f*2.*PI)*(1.-ray); if(puf) edge-=(vK==3?.17:.10)*pow(abs(f-.5)*2.,2.5); }
float memb=mix(.86,.58,SS(.05,.7,t)); vec3 rc=c*1.25+.012, mc=c*.72;
if(vK==4){ memb=.46; }
c=mix(mc,rc,ray); c*=.75+.5*n1; c*=.85+.3*n2;
if(uSp==0||uSp==9){ float m=SS(.46,.60,fbm(vec2(x*(vK==1?26.:9.),t*4.)+float(vK)*3.)); c=mix(c,(uSp==9?C(96.,34.,24.):C(52.,40.,28.)),m*.7); if(uSp==9) c=mix(c,cAcc,SS(.60,.80,fbm(vec2(x*(vK==1?40.:14.),t*7.)+9.))*.4); memb=max(memb,.8); }
if(uSp==1){ c=mix(c,C(30.,31.,34.),SS(.55,1.,t)*.55); if(vK==3) c=mix(c,C(20.,21.,24.),SS(.86,.98,t)*.8); if(vK==4) c=mix(c,C(176.,170.,150.),.5); }
if(uSp==2){ if(vK==3){ c=mix(c,C(40.,20.,24.),SS(.88,.97,t)*.75); c=mix(c,C(240.,226.,220.),SS(.08,.03,x)*.7); } if(vK==4) c=mix(c,C(238.,160.,140.),.5); if(vK==1) c=mix(c,C(90.,130.,220.),SS(.66,.74,vn(vec2(x*60.,t*9.)))*.45); }
if(uSp==3&&vK==1) c=mix(c,C(60.,64.,58.),SS(.74,.86,vn(vec2(r*2.6,t*9.)))*.4);
if(uSp==4) { c=mix(c,C(28.,30.,34.),(vK==5?.85:SS(.3,1.,t)*.6)); if(vK==4) c=mix(c,C(150.,150.,140.),.55); }
if(uSp==5){ if(vK==3) c=mix(c,C(126.,116.,66.),SS(.3,.9,t)*.6); if(vK==1) c=mix(c,C(96.,104.,84.),.5); c=mix(c,C(236.,230.,206.),(vK==2?SS(.7,1.,t)*.4:0.)); }
if(uSp==6){ c=mix(c,C(34.,46.,60.),SS(.45,1.,t)*.55); if(vK==3) c=mix(c,C(104.,132.,158.),SS(.9,.2,t)*.35); if(vK==4) c=mix(C(48.,62.,76.),C(96.,112.,122.),ray*.7); if(vK==5) c=mix(c,C(120.,140.,160.),ray*.5); memb=max(memb,.80); }
if(uSp==7){ if(vK==3){ c=mix(C(62.,68.,68.),C(104.,106.,98.),ray*.6)*(.7+.6*n1); c=mix(c,C(176.,96.,76.),SS(.84,.98,t)*.42+SS(.08,.0,min(x,1.-x))*.5); memb=.9; } if(vK==1){ c=mix(c,C(98.,86.,48.),SS(.55,.0,t)*.7); c=mix(c,C(150.,134.,96.),(1.-ray)*.45); memb=.84; } if(vK==5) c=mix(c,C(188.,170.,62.),ray*.6); if(vK==4){ c=mix(C(116.,108.,54.),C(150.,138.,62.),ray)*(.75+.5*n1); memb=.86; } }
if(uSp==8){ if(vK==3) c=mix(c,C(112.,104.,64.),SS(.4,1.,t)*.5); }
if(uSp==10){ if(vK==3){ c=mix(C(64.,52.,38.),C(176.,154.,78.),SS(.30,.66,.5+.5*cos((r-.5)*2.*PI)+(n2-.5)*1.5)); c=mix(c,C(70.,58.,40.),SS(.38,.62,n1)*.75); c=mix(c,C(150.,164.,170.),SS(.14,.0,t)*.5); memb=.97; } else { float b=.5+.5*sin(t*30.+3.*n1); c=mix(C(194.,172.,82.),C(112.,94.,56.),SS(.5,.9,b+(n2-.5)*.6)*.65); c=mix(c,C(52.,40.,30.),SS(.26,.02,t+(n2-.5)*.2)*.9); memb=.92; if(vK==4){ c=mix(C(112.,94.,68.),C(160.,142.,112.),ray); memb=.62; } } }
if(uSp==11){ c=mix(c,C(30.,27.,26.),SS(.2,.9,t)*.4); if(vK==3){ c=mix(c,C(176.,164.,146.),SS(.30,.0,abs(x-.5))*.55); c=mix(c,C(26.,24.,24.),SS(.24,.10,min(x,1.-x))*.85); } if(vK==4) c=mix(c,C(170.,158.,136.),.6); }
if(uSp==12){ float w=.5+.5*sin(r*4.4+t*7.+2.*n1); c=mix(c,C(188.,58.,48.),SS(.45,.8,w)*.75); c=mix(c,C(92.,170.,176.),SS(.86,.98,t)*.55); if(vK==1&&r<2.6) c=mix(c,C(40.,42.,60.),SS(.3,.1,abs(t-.5))*.6); if(vK==4) c=C(214.,190.,150.)*(.7+.5*ray); }
if(uSp==13){ c=mix(c,C(72.,64.,40.),SS(.5,.66,fbm(vec2(x*14.,t*5.)+2.))*.6); c=mix(c,cAcc,SS(.76,.95,vn(vec2(r*1.9,t*9.)))*.28); memb=max(memb,.8); }
if(uSp==14&&vK==3) c=mix(c,C(84.,90.,88.),SS(.6,1.,t)*.6);
vec3 bc=(vK==1?mix(cBack,cSide,.35):vK==3?mix(cBelly,mix(cSide,cBack,SS(.45,.95,x)),SS(.05,.45,x)):mix(cSide,cBelly,vK==4?.25:.5)); c=mix(bc*(.7+.5*n2),c,SS(.0,vK==3?.26:.16,t+.10*(n2-.5)+.04*ray)*(puf?.6:1.)+(puf?.4:0.)); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.80);
c*=.92+.16*n3; al=mix(memb,.985,ray); al=mix(al,1.,SS(.16,.02,t)); if(vK==4) al*=SS(-.01,.05,t+.03*(n2-.5)); float aw=.018; al*=SS(edge+aw*.2,edge-aw,vU.y); nn.y+=(n2-.5)*.25;
o0=vec4(sqrt(clamp(c,0.,1.)),al); o1=vec4(clamp(nn*.5+.5,0.,1.),0.,.75);
}
void main(){ if(vK==0) body(); else fin(); }`;
const catmull = (xs, ys, x) => {
let i = 0;
while (i < xs.length - 2 && x > xs[i + 1]) i++;
const h = xs[i + 1] - xs[i],
t = clamp((x - xs[i]) / h, 0, 1),
a = t * t * t,
b = t * t;
const m = (k) =>
k <= 0
? (ys[1] - ys[0]) / (xs[1] - xs[0])
: k >= xs.length - 1
? (ys[k] - ys[k - 1]) / (xs[k] - xs[k - 1])
: (ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1]);
return (
(2 * a - 3 * b + 1) * ys[i] + (a - 2 * b + t) * h * m(i) + (-2 * a + 3 * b) * ys[i + 1] + (a - b) * h * m(i + 1)
);
};
const C = (r, g, b) => [r, g, b].map((v) => Math.pow(v / 255, 2.2));
const U = [0, 0.012, 0.04, 0.1, 0.18, 0.28, 0.4, 0.55, 0.68, 0.8];
const UE = 0.805;
const LOOKS = {
mebaru: {
top: [-0.004, 0.016, 0.046, 0.092, 0.13, 0.15, 0.144, 0.104, 0.064, 0.044],
bot: [-0.014, -0.036, -0.06, -0.09, -0.116, -0.134, -0.13, -0.094, -0.054, -0.042],
w: [0, 0.022, 0.04, 0.058, 0.07, 0.071, 0.062, 0.042, 0.024, 0.013],
back: C(62, 52, 38),
side: C(142, 116, 74),
belly: C(206, 192, 164),
fin: C(112, 88, 58),
acc: C(48, 38, 28),
tone: [-0.95, -0.3, 0.1, 0.85],
met: [0.3, 0.5],
sc: [80, 31, 0.8, 1],
hd: 0.262,
mouth: [-0.008, 0.092, -0.044, 0.5, 0.011],
eye: [0.108, 0.036, 0.036],
iris: C(190, 150, 70),
dorsal: [{ u0: 0.25, u1: 0.71, h: [0.03, 0.07, 0.088, 0.086, 0.078, 0.062, 0.05, 0.08, 0.092, 0.07, 0.03], lean: 0.5, ns: 13, nr: 14 }],
anal: { u0: 0.55, u1: 0.69, h: [0.045, 0.085, 0.092, 0.07, 0.035], lean: 0.7, ns: 3, nr: 8 },
tail: [0.18, 0.098, 0.04, 17],
pec: [0.262, -0.036, 0.19, 0.06, 0.12, -0.75],
pel: [0.29, 0.13],
},
kurodai: {
top: [-0.018, 0.004, 0.038, 0.09, 0.14, 0.17, 0.165, 0.12, 0.068, 0.04],
bot: [-0.026, -0.042, -0.062, -0.086, -0.11, -0.136, -0.138, -0.104, -0.056, -0.038],
w: [0, 0.018, 0.034, 0.05, 0.062, 0.067, 0.062, 0.043, 0.024, 0.013],
back: C(66, 70, 74),
side: C(150, 154, 156),
belly: C(214, 214, 210),
fin: C(72, 74, 78),
acc: C(34, 36, 40),
tone: [-0.9, -0.35, 0.05, 0.9],
met: [0.62, 0.42],
sc: [86, 31, 1, 1],
hd: 0.245,
mouth: [-0.022, 0.066, -0.044, 0.42, 0.011],
eye: [0.104, 0.036, 0.026],
iris: C(168, 146, 92),
dorsal: [{ u0: 0.25, u1: 0.725, h: [0.03, 0.074, 0.088, 0.082, 0.07, 0.058, 0.052, 0.056, 0.056, 0.046, 0.024], lean: 0.55, ns: 11, nr: 11 }],
anal: { u0: 0.575, u1: 0.7, h: [0.05, 0.078, 0.062, 0.048, 0.026], lean: 0.7, ns: 3, nr: 8 },
tail: [0.2, 0.13, 0.36, 17],
pec: [0.25, -0.05, 0.25, 0.045, 0.06, -0.42],
pel: [0.27, 0.13],
},
madai: {
top: [-0.03, -0.004, 0.044, 0.114, 0.166, 0.19, 0.178, 0.126, 0.068, 0.038],
bot: [-0.038, -0.054, -0.072, -0.094, -0.12, -0.146, -0.148, -0.108, -0.056, -0.036],
w: [0, 0.019, 0.036, 0.052, 0.065, 0.071, 0.064, 0.044, 0.024, 0.012],
back: C(164, 78, 68),
side: C(206, 146, 134),
belly: C(230, 212, 204),
fin: C(196, 112, 98),
acc: C(70, 150, 235),
tone: [-0.85, -0.2, 0.05, 0.9],
met: [0.62, 0.4],
sc: [92, 33, 0.85, 1],
hd: 0.25,
mouth: [-0.034, 0.072, -0.056, 0.42, 0.012],
eye: [0.112, 0.038, 0.027],
iris: C(196, 150, 96),
dorsal: [{ u0: 0.25, u1: 0.725, h: [0.03, 0.072, 0.092, 0.086, 0.074, 0.062, 0.054, 0.056, 0.054, 0.044, 0.022], lean: 0.55, ns: 12, nr: 10 }],
anal: { u0: 0.585, u1: 0.7, h: [0.04, 0.066, 0.06, 0.046, 0.024], lean: 0.7, ns: 3, nr: 8 },
tail: [0.215, 0.145, 0.44, 17],
pec: [0.252, -0.054, 0.27, 0.046, 0.06, -0.4],
pel: [0.275, 0.135],
},
suzuki: {
top: [-0.006, 0.008, 0.028, 0.052, 0.074, 0.096, 0.104, 0.085, 0.052, 0.036],
bot: [-0.014, -0.028, -0.044, -0.064, -0.084, -0.102, -0.105, -0.082, -0.049, -0.035],
w: [0, 0.014, 0.026, 0.04, 0.051, 0.057, 0.055, 0.04, 0.022, 0.012],
back: C(82, 92, 84),
side: C(178, 186, 184),
belly: C(232, 234, 230),
fin: C(120, 124, 116),
acc: C(52, 58, 54),
tone: [-0.7, -0.1, 0.12, 0.72],
met: [0.85, 0.3],
sc: [132, 42, 0.75, 0.7],
hd: 0.25,
mouth: [-0.01, 0.1, -0.04, 0.6, 0.01],
eye: [0.082, 0.024, 0.02],
iris: C(206, 188, 120),
dorsal: [
{ u0: 0.3, u1: 0.5, h: [0.03, 0.074, 0.088, 0.076, 0.052, 0.024], lean: 0.5, ns: 12, nr: 0 },
{ u0: 0.515, u1: 0.68, h: [0.052, 0.078, 0.07, 0.056, 0.03], lean: 0.6, ns: 1, nr: 13 },
],
anal: { u0: 0.57, u1: 0.68, h: [0.04, 0.076, 0.062, 0.044, 0.024], lean: 0.7, ns: 3, nr: 8 },
tail: [0.19, 0.115, 0.36, 17],
pec: [0.254, -0.03, 0.12, 0.042, 0.06, -0.6],
pel: [0.275, 0.105],
},
ishidai: {
top: [-0.018, 0.0, 0.036, 0.108, 0.172, 0.212, 0.212, 0.16, 0.082, 0.042],
bot: [-0.028, -0.042, -0.06, -0.088, -0.124, -0.162, -0.175, -0.14, -0.068, -0.04],
w: [0, 0.018, 0.032, 0.046, 0.057, 0.061, 0.057, 0.041, 0.023, 0.012],
back: C(104, 108, 112),
side: C(166, 172, 172),
belly: C(206, 208, 204),
fin: C(58, 62, 66),
acc: C(26, 28, 32),
tone: [-0.9, -0.3, 0.1, 0.9],
met: [0.55, 0.42],
sc: [140, 58, 0.7, 1],
hd: 0.24,
mouth: [-0.022, 0.05, -0.036, 0.4, 0.013],
eye: [0.112, 0.052, 0.022],
iris: C(120, 96, 60),
dorsal: [{ u0: 0.25, u1: 0.735, h: [0.02, 0.044, 0.054, 0.052, 0.048, 0.044, 0.06, 0.1, 0.092, 0.062, 0.03], lean: 0.6, ns: 12, nr: 16 }],
anal: { u0: 0.565, u1: 0.72, h: [0.045, 0.1, 0.086, 0.058, 0.026], lean: 0.75, ns: 3, nr: 12 },
tail: [0.19, 0.125, 0.22, 17],
pec: [0.246, -0.05, 0.14, 0.046, 0.12, -0.7],
pel: [0.27, 0.12],
},
hiramasa: {
top: [-0.004, 0.01, 0.03, 0.056, 0.082, 0.104, 0.11, 0.084, 0.041, 0.018],
bot: [-0.012, -0.025, -0.041, -0.062, -0.084, -0.105, -0.108, -0.08, -0.037, -0.018],
w: [0, 0.016, 0.03, 0.048, 0.063, 0.073, 0.07, 0.049, 0.022, 0.012],
back: C(54, 84, 98),
side: C(178, 190, 190),
belly: C(236, 238, 232),
fin: C(168, 154, 76),
acc: C(214, 184, 74),
tone: [-0.55, 0.0, 0.16, 0.4],
met: [0.82, 0.28],
sc: [240, 74, 0.4, 0.4],
hd: 0.225,
mouth: [-0.008, 0.078, -0.026, 0.5, 0.009],
eye: [0.086, 0.014, 0.0175],
iris: C(200, 186, 128),
dorsal: [
{ u0: 0.33, u1: 0.42, h: [0.016, 0.03, 0.03, 0.024, 0.012], lean: 0.6, ns: 6, nr: 0 },
{ u0: 0.425, u1: 0.765, h: [0.05, 0.068, 0.046, 0.034, 0.028, 0.025, 0.023, 0.022, 0.018], lean: 0.8, ns: 1, nr: 34 },
],
anal: { u0: 0.555, u1: 0.765, h: [0.036, 0.05, 0.034, 0.026, 0.022, 0.02, 0.016], lean: 0.8, ns: 1, nr: 21 },
tail: [0.212, 0.16, 0.74, 17],
pec: [0.232, -0.03, 0.115, 0.034, 0.05, -0.55],
pel: [0.255, 0.115],
},
mejina: {
top: [-0.008, 0.016, 0.05, 0.1, 0.138, 0.162, 0.168, 0.136, 0.083, 0.05],
bot: [-0.018, -0.042, -0.072, -0.112, -0.143, -0.162, -0.164, -0.13, -0.078, -0.048],
w: [0, 0.024, 0.043, 0.06, 0.071, 0.074, 0.068, 0.048, 0.028, 0.015],
back: C(56, 80, 98),
side: C(88, 110, 126),
belly: C(186, 184, 190),
fin: C(58, 70, 84),
acc: C(30, 44, 62),
tone: [-0.98, -0.35, 0.0, 0.8],
met: [0.3, 0.5],
sc: [96, 35, 0.8, 0.4],
hd: 0.198,
mouth: [-0.018, 0.046, -0.04, 0.34, 0.012],
eye: [0.076, 0.024, 0.021],
iris: C(48, 66, 88),
dorsal: [{ u0: 0.24, u1: 0.72, h: [0.018, 0.04, 0.052, 0.055, 0.055, 0.054, 0.058, 0.08, 0.086, 0.066, 0.03], lean: 0.6, ns: 14, nr: 13 }],
anal: { u0: 0.555, u1: 0.7, h: [0.04, 0.082, 0.096, 0.074, 0.034], lean: 0.72, ns: 3, nr: 12 },
tail: [0.2, 0.142, 0.32, 17],
pec: [0.205, -0.058, 0.19, 0.056, 0.2, -0.42],
pel: [0.262, 0.14],
},
isaki: {
top: [-0.014, 0.004, 0.028, 0.068, 0.108, 0.136, 0.138, 0.112, 0.064, 0.037],
bot: [-0.024, -0.04, -0.058, -0.081, -0.1, -0.114, -0.12, -0.111, -0.076, -0.043],
w: [0, 0.018, 0.033, 0.049, 0.06, 0.066, 0.063, 0.046, 0.026, 0.013],
back: C(62, 64, 52),
side: C(116, 112, 98),
belly: C(176, 174, 168),
fin: C(158, 146, 84),
acc: C(196, 176, 70),
tone: [-0.95, -0.3, 0.1, 0.75],
met: [0.5, 0.38],
sc: [118, 44, 0.45, 0.9],
hd: 0.222,
mouth: [-0.02, 0.056, -0.044, 0.5, 0.013],
eye: [0.096, 0.026, 0.0235],
iris: C(150, 152, 140),
dorsal: [{ u0: 0.255, u1: 0.745, h: [0.022, 0.054, 0.068, 0.068, 0.062, 0.054, 0.046, 0.044, 0.042, 0.034, 0.012], lean: 0.6, ns: 14, nr: 17 }],
anal: { u0: 0.57, u1: 0.69, h: [0.042, 0.082, 0.072, 0.052, 0.024], lean: 0.75, ns: 3, nr: 8 },
tail: [0.192, 0.11, 0.3, 17],
pec: [0.226, -0.03, 0.225, 0.04, 0.1, -0.2],
pel: [0.29, 0.13],
},
aji: {
top: [-0.006, 0.01, 0.032, 0.064, 0.092, 0.112, 0.112, 0.078, 0.036, 0.014],
bot: [-0.016, -0.032, -0.05, -0.076, -0.1, -0.118, -0.117, -0.08, -0.036, -0.014],
w: [0, 0.016, 0.03, 0.044, 0.053, 0.058, 0.055, 0.04, 0.021, 0.012],
back: C(84, 98, 92),
side: C(186, 188, 176),
belly: C(238, 236, 230),
fin: C(170, 160, 104),
acc: C(214, 196, 128),
tone: [-0.6, -0.05, 0.12, 0.62],
met: [0.8, 0.3],
sc: [170, 58, 0.45, 0.3],
hd: 0.232,
mouth: [-0.012, 0.07, -0.032, 0.5, 0.009],
eye: [0.09, 0.02, 0.0285],
iris: C(196, 190, 160),
dorsal: [
{ u0: 0.29, u1: 0.425, h: [0.04, 0.085, 0.078, 0.052, 0.02], lean: 0.5, ns: 8, nr: 0 },
{ u0: 0.44, u1: 0.755, h: [0.055, 0.066, 0.046, 0.036, 0.03, 0.026, 0.024, 0.022, 0.014], lean: 0.8, ns: 1, nr: 32 },
],
anal: { u0: 0.5, u1: 0.755, h: [0.045, 0.054, 0.04, 0.032, 0.026, 0.024, 0.014], lean: 0.8, ns: 1, nr: 27 },
tail: [0.205, 0.14, 0.66, 17],
pec: [0.24, -0.03, 0.225, 0.034, 0.05, -0.32],
pel: [0.262, 0.09],
},
kasago: {
top: [-0.002, 0.02, 0.052, 0.104, 0.142, 0.156, 0.14, 0.1, 0.066, 0.046],
bot: [-0.016, -0.046, -0.072, -0.104, -0.126, -0.134, -0.124, -0.09, -0.058, -0.044],
w: [0, 0.03, 0.05, 0.07, 0.08, 0.079, 0.066, 0.045, 0.026, 0.015],
back: C(108, 58, 42),
side: C(160, 98, 74),
belly: C(226, 192, 172),
fin: C(168, 92, 62),
acc: C(222, 188, 160),
tone: [-0.98, -0.5, 0.2, 0.95],
met: [0.06, 0.6],
sc: [92, 35, 0.8, 0.6],
hd: 0.3,
mouth: [-0.008, 0.118, -0.05, 0.55, 0.012],
eye: [0.13, 0.076, 0.03],
iris: C(176, 118, 60),
dorsal: [{ u0: 0.25, u1: 0.715, h: [0.03, 0.068, 0.086, 0.082, 0.072, 0.058, 0.05, 0.08, 0.09, 0.072, 0.034], lean: 0.45, ns: 12, nr: 12 }],
anal: { u0: 0.57, u1: 0.68, h: [0.05, 0.094, 0.09, 0.07, 0.034], lean: 0.7, ns: 3, nr: 6 },
tail: [0.18, 0.1, -0.16, 15],
pec: [0.295, -0.046, 0.2, 0.085, 0.35, -0.95],
pel: [0.31, 0.14],
},
fugu: {
top: [0.004, 0.022, 0.05, 0.106, 0.162, 0.196, 0.198, 0.17, 0.1, 0.055],
bot: [-0.022, -0.044, -0.07, -0.1, -0.134, -0.19, -0.212, -0.164, -0.1, -0.055],
w: [0, 0.03, 0.052, 0.082, 0.112, 0.136, 0.134, 0.094, 0.052, 0.024],
sec: 0.86,
back: C(80, 64, 46),
side: C(150, 134, 104),
belly: C(176, 160, 130),
fin: C(208, 184, 84),
acc: C(72, 92, 214),
tone: [-0.7, -0.15, 0.12, 0.6],
met: [0.04, 0.3],
sc: [0, 0, 0, 0],
hd: 0.268,
mouth: [-0.006, 0.026, -0.014, 0.35, 0.011],
eye: [0.17, 0.108, 0.023],
iris: C(120, 150, 170),
dorsal: [{ u0: 0.565, u1: 0.615, h: [0.066, 0.094, 0.106, 0.1, 0.07], lean: 0.75, ns: 0, nr: 9 }],
anal: { u0: 0.585, u1: 0.63, h: [0.058, 0.084, 0.096, 0.09, 0.062], lean: 0.6, ns: 0, nr: 8 },
tail: [0.21, 0.15, -0.05, 8],
pec: [0.288, 0.012, 0.105, 0.08, 0.5, -0.62],
pel: null,
},
suzume: {
top: [-0.008, 0.014, 0.05, 0.112, 0.16, 0.196, 0.2, 0.152, 0.086, 0.048],
bot: [-0.018, -0.042, -0.074, -0.122, -0.16, -0.188, -0.19, -0.146, -0.082, -0.048],
w: [0, 0.02, 0.036, 0.052, 0.062, 0.066, 0.06, 0.042, 0.024, 0.013],
back: C(62, 54, 48),
side: C(118, 104, 90),
belly: C(176, 160, 142),
fin: C(66, 56, 50),
acc: C(240, 240, 236),
tone: [-0.98, -0.4, 0.0, 0.9],
met: [0.35, 0.45],
sc: [50, 20, 1.15, 1],
hd: 0.225,
mouth: [-0.012, 0.042, -0.024, 0.4, 0.009],
eye: [0.084, 0.038, 0.032],
iris: C(150, 130, 104),
dorsal: [{ u0: 0.24, u1: 0.7, h: [0.03, 0.062, 0.074, 0.074, 0.07, 0.066, 0.07, 0.1, 0.092, 0.056, 0.02], lean: 0.6, ns: 14, nr: 13 }],
anal: { u0: 0.55, u1: 0.69, h: [0.04, 0.09, 0.1, 0.066, 0.024], lean: 0.75, ns: 2, nr: 11 },
tail: [0.215, 0.14, 0.56, 15],
pec: [0.236, -0.03, 0.2, 0.046, 0.18, -0.55],
pel: [0.265, 0.16],
},
kyusen: {
top: [-0.002, 0.012, 0.032, 0.06, 0.082, 0.098, 0.102, 0.093, 0.074, 0.054],
bot: [-0.012, -0.027, -0.044, -0.066, -0.085, -0.1, -0.106, -0.096, -0.074, -0.054],
w: [0, 0.018, 0.032, 0.046, 0.055, 0.058, 0.056, 0.044, 0.028, 0.016],
back: C(96, 128, 84),
side: C(176, 184, 134),
belly: C(228, 222, 190),
fin: C(196, 150, 116),
acc: C(196, 72, 58),
tone: [-0.8, -0.2, 0.25, 0.9],
met: [0.12, 0.45],
sc: [50, 19, 0.6, 0],
hd: 0.225,
mouth: [-0.006, 0.05, -0.018, 0.4, 0.012],
eye: [0.112, 0.028, 0.0155],
iris: C(206, 120, 70),
dorsal: [{ u0: 0.23, u1: 0.755, h: [0.022, 0.036, 0.042, 0.044, 0.045, 0.046, 0.048, 0.05, 0.05, 0.046, 0.03], lean: 0.5, ns: 9, nr: 14 }],
anal: { u0: 0.48, u1: 0.75, h: [0.028, 0.042, 0.046, 0.046, 0.044, 0.028], lean: 0.6, ns: 3, nr: 14 },
tail: [0.175, 0.084, -0.2, 14],
pec: [0.232, -0.022, 0.12, 0.048, 0.25, -0.65],
pel: [0.25, 0.085],
},
aigo: {
top: [-0.012, 0.006, 0.036, 0.09, 0.134, 0.163, 0.166, 0.124, 0.062, 0.03],
bot: [-0.022, -0.04, -0.066, -0.11, -0.145, -0.166, -0.168, -0.126, -0.06, -0.03],
w: [0, 0.018, 0.032, 0.046, 0.055, 0.058, 0.054, 0.037, 0.02, 0.012],
back: C(88, 82, 52),
side: C(142, 132, 92),
belly: C(196, 188, 158),
fin: C(122, 110, 68),
acc: C(214, 212, 190),
tone: [-0.95, -0.4, 0.05, 0.9],
met: [0.12, 0.45],
sc: [0, 0, 0, 0],
hd: 0.205,
mouth: [-0.016, 0.032, -0.028, 0.35, 0.011],
eye: [0.094, 0.032, 0.027],
iris: C(150, 120, 70),
dorsal: [{ u0: 0.225, u1: 0.725, h: [0.034, 0.066, 0.074, 0.074, 0.072, 0.068, 0.062, 0.066, 0.07, 0.054, 0.022], lean: 0.55, ns: 13, nr: 10 }],
anal: { u0: 0.46, u1: 0.72, h: [0.04, 0.066, 0.066, 0.064, 0.068, 0.052, 0.022], lean: 0.6, ns: 7, nr: 9 },
tail: [0.2, 0.12, 0.14, 17],
pec: [0.212, -0.04, 0.15, 0.05, 0.2, -0.6],
pel: [0.25, 0.11],
},
bora: {
top: [-0.004, 0.012, 0.027, 0.046, 0.064, 0.082, 0.092, 0.085, 0.062, 0.042],
bot: [-0.014, -0.029, -0.045, -0.067, -0.086, -0.1, -0.104, -0.09, -0.062, -0.042],
w: [0, 0.028, 0.044, 0.06, 0.068, 0.07, 0.066, 0.05, 0.03, 0.015],
sec: 0.8,
back: C(76, 88, 92),
side: C(166, 172, 172),
belly: C(230, 230, 224),
fin: C(134, 134, 122),
acc: C(70, 78, 80),
tone: [-0.75, -0.2, 0.1, 0.75],
met: [0.7, 0.34],
sc: [66, 19, 0.95, 1],
hd: 0.215,
mouth: [-0.01, 0.034, -0.026, 0.35, 0.009],
eye: [0.076, 0.006, 0.0175],
iris: C(206, 180, 104),
dorsal: [
{ u0: 0.4, u1: 0.475, h: [0.05, 0.084, 0.07, 0.036], lean: 0.7, ns: 4, nr: 0 },
{ u0: 0.595, u1: 0.68, h: [0.052, 0.082, 0.06, 0.03], lean: 0.75, ns: 1, nr: 8 },
],
anal: { u0: 0.575, u1: 0.675, h: [0.05, 0.078, 0.056, 0.028], lean: 0.75, ns: 3, nr: 8 },
tail: [0.205, 0.125, 0.5, 15],
pec: [0.222, 0.012, 0.135, 0.036, 0.1, -0.5],
pel: [0.3, 0.11],
},
};
Object.values(LOOKS).forEach((L, i) => (L.no = i));
function profile(id, u) {
const L = LOOKS[id];
return { t: catmull(U, L.top, u), b: catmull(U, L.bot, u), w: catmull(U, L.w, u) };
}
function skinAt(L, id, u, a) {
const p = profile(id, u),
s = Math.sin(a),
c = Math.max(0, Math.cos(a)),
cy = (p.t + p.b) * 0.5 + (p.t - p.b) * 0.03;
return [0.5 - u, cy + (s > 0 ? p.t - cy : cy - p.b) * s, Math.max(p.w, 0.0005) * Math.pow(c, L.sec || 0.86) * (1 - 0.1 * Math.max(0, s))];
}
const angOf = (id, u, y) => {
const p = profile(id, u),
cy = (p.t + p.b) * 0.5 + (p.t - p.b) * 0.03,
s = y > cy ? (y - cy) / Math.max(1e-4, p.t - cy) : (y - cy) / Math.max(1e-4, cy - p.b);
return Math.asin(clamp(s, -0.97, 0.97));
};
const mouthY = (L, u) => lerp(L.mouth[0], L.mouth[2], Math.pow(clamp(u / L.mouth[1], 0, 1), 1.25));
const finH = (h, a) => {
const x = clamp(a, 0, 1) * (h.length - 1),
i = Math.min(h.length - 2, Math.floor(x)),
t = x - i,
p = (k) => h[clamp(k, 0, h.length - 1)];
return (
0.5 *
(2 * p(i) +
(p(i + 1) - p(i - 1)) * t +
(2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2)) * t * t +
(3 * p(i) - p(i - 1) - 3 * p(i + 1) + p(i + 2)) * t * t * t)
);
};
const ATLAS = {
body: [0, 0, 1, 0.62],
dorsal: [0, 0.645, 0.5, 1],
tail: [0.508, 0.645, 0.735, 1],
anal: [0.743, 0.645, 0.862, 1],
pec: [0.87, 0.645, 1, 0.815],
pel: [0.87, 0.83, 1, 1],
};
const FIN_NO = { dorsal: 1, anal: 2, tail: 3, pec: 4, pel: 5 };
function buildFish(id) {
const L = LOOKS[id],
P = [],
N = [],
T = [],
E = [],
K = [],
J = [],
I = [],
bake = { T: [], P: [], U: [], K: [], I: [] };
const push = (p, n, uv, e, k, j) => {
P.push(...p);
N.push(...n);
T.push(...uv);
E.push(...e);
K.push(k);
J.push(j);
return P.length / 3 - 1;
};
const quads = (o, na, nb) => {
for (let i = 0; i < na; i++)
for (let j = 0; j < nb; j++) {
const q = o + i * (nb + 1) + j;
I.push(q, q + 1, q + nb + 1, q + 1, q + nb + 2, q + nb + 1);
}
};
const normal = (a, b, c, d, side) => {
const e = b.map((x, k) => x - a[k]),
f = d.map((x, k) => x - c[k]),
n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
m = Math.hypot(...n);
return m < 1e-12 ? null : n.map((x) => (x / m) * side);
};
const NU = 88,
NA = 17,
NB = 13,
uc = L.mouth[1],
ac = angOf(id, uc, L.mouth[2]),
uAt = (i) => {
const q = i / NU;
return UE * (q * 0.5 + 0.5 * q * q);
},
lineA = (u) => (u < uc ? angOf(id, Math.max(u, 0.004), mouthY(L, Math.max(u, 0.004))) : lerp(ac, -0.25, sstep(uc, uc + 0.16, u)));
const at = (u, a, side, am) => {
const p = skinAt(L, id, u, a);
if (u < uc + 0.012) {
const y0 = u < uc ? mouthY(L, u) : L.mouth[2],
d = (p[1] - y0) / L.mouth[4],
k = Math.exp(-((Math.abs(d) - 0.55) ** 2) * 3.2) * (1 - sstep(uc - 0.006, uc + 0.012, u)) * L.mouth[4];
p[2] += k * 0.3 * Math.min(1, 0.4 + u * 40);
p[0] += k * 0.42 * (1 - sstep(0, 0.02, u)) * (a > am ? 1 : 0.8);
}
p[2] *= side;
return p;
};
for (const side of [1, -1]) {
for (const low of [0, 1]) {
const nb = low ? NB : NA,
o = P.length / 3,
ang = (u, j) => {
const t = clamp(j / nb, 0, 1),
am = lineA(u);
return low ? lerp(am, -Math.PI / 2, Math.pow(t, 1.25)) : lerp(am, Math.PI / 2, Math.pow(1 - t, 1.25));
};
for (let i = 0; i <= NU; i++) {
const u = uAt(i),
am = lineA(u),
e = 0.0016;
for (let j = 0; j <= nb; j++) {
const a = ang(u, j),
p = at(u, a, side, am),
u0 = Math.max(0.0006, u - e),
u1 = Math.min(UE, u + e),
da = 0.03,
n = normal(at(u0, a, 1, am), at(u1, a, 1, am), at(Math.max(u, 0.0006), Math.max(-1.5707, a - da), 1, am), at(Math.max(u, 0.0006), Math.min(1.5707, a + da), 1, am), -1) || [1, 0, 0];
n[2] = Math.max(n[2], 0) * side;
if (i === 0) n[0] = Math.max(n[0], 0.9);
const m = Math.hypot(...n) || 1,
depth = low ? Math.pow(j / nb, 1) : 0,
jaw = low ? 1 - sstep(uc - 0.012, uc + 0.001 + 0.06 * depth, u) : 0,
pr = profile(id, u),
uv = [clamp(u / UE, 0, 1), ATLAS.body[3] * (0.5 - a / Math.PI)];
push(p, n.map((x) => x / m), uv, [u, a], 0, jaw);
if (side > 0) {
bake.T.push(...uv);
bake.P.push(u, p[1]);
bake.U.push(u, a, pr.t, pr.b);
bake.K.push(0);
}
}
}
const i0 = I.length;
quads(o, NU, nb);
if (side > 0) bake.I.push(...I.slice(i0));
}
}
for (const side of [1, -1]) {
const o = P.length / 3,
n = 14;
for (let i = 0; i <= n; i++) {
const u = 0.001 + (uc + 0.002) * (i / n),
am = lineA(u),
p = at(u, am, side, am),
up = [0, 0, side];
push([p[0] - 0.0015, p[1] + 0.0006, p[2] * 0.985], up, [0, 0], [0, 0], 3, 0);
push([p[0] - 0.004, p[1], p[2] * 0.3], up, [0, 0], [1, 0], 3, 0.5);
push([p[0] - 0.0015, p[1] - 0.0006, p[2] * 0.985], up, [0, 0], [0, 0], 3, 1 - sstep(uc - 0.012, uc + 0.001, u));
}
quads(o, n, 2);
}
const sheet = (kind, x0, x1, na, nb, fn, ns, nr) => {
const A = ATLAS[kind],
o = P.length / 3,
pad = 0.0035,
X = (a) => lerp(A[0] + pad, A[2] - pad, lerp(x0, x1, a)),
Y = (b) => lerp(A[1] + pad, A[3] - pad, b);
for (let i = 0; i <= na; i++)
for (let j = 0; j <= nb; j++) {
const a = i / na,
b = j / nb,
d = 0.02,
n = normal(fn(Math.max(0, a - d), b), fn(Math.min(1, a + d), b), fn(a, Math.max(0, b - d)), fn(a, Math.min(1, b + d)), 1) || [0, 0, 1];
push(fn(a, b), n, [X(a), Y(b)], [a * (ns + nr), b], 1, 0);
}
quads(o, na, nb);
const q = bake.T.length / 2;
for (const [a, b] of [
[0, 0],
[1, 0],
[0, 1],
[1, 1],
]) {
const v = b ? 1 : -0.02;
bake.T.push(X(a), Y(v));
bake.P.push(lerp(x0, x1, a), v);
bake.U.push(a * (ns + nr), v, ns, ns + nr);
bake.K.push(FIN_NO[kind]);
}
bake.I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
};
const span = L.dorsal.reduce((s, d) => s + d.u1 - d.u0, 0);
let x = 0;
for (const d of L.dorsal) {
const x1 = x + (d.u1 - d.u0) / span;
sheet(
'dorsal',
x,
x1,
Math.round(20 + 90 * (d.u1 - d.u0)),
5,
(a, b) => {
const u = lerp(d.u0, d.u1, a),
h = finH(d.h, a),
y = profile(id, u).t - 0.012;
return [0.5 - u - b * h * d.lean * (0.8 + 0.5 * b * a), y + b * (h + 0.012), 0.003 * b * Math.sin(a * 23 + 1)];
},
d.ns,
d.nr,
);
x = x1;
}
const an = L.anal;
sheet(
'anal',
0,
1,
18,
5,
(a, b) => {
const u = lerp(an.u0, an.u1, a),
h = finH(an.h, a),
y = profile(id, u).b + 0.012;
return [0.5 - u - b * h * an.lean * (0.8 + 0.4 * b * a), y - b * (h + 0.012), 0.002 * b * Math.sin(a * 11)];
},
an.ns,
an.nr,
);
const tail0 = I.length,
[tl, ts, tf, tn] = L.tail,
ped = profile(id, 0.797);
sheet(
'tail',
0,
1,
40,
8,
(a, b) => {
const t = a * 2 - 1,
q = Math.abs(t),
len = tf >= 0 ? tl * (1 - tf * Math.pow(1 - q, 1.35)) * (1 - 0.04 * q * q) : tl * (1 + tf * Math.pow(q, 2.6) * 1.3),
y0 = t > 0 ? lerp(0, ped.t * 0.94, q) : lerp(0, ped.b * 0.94, q),
y1 = t * ts * (0.9 + 0.1 * q);
return [0.5 - 0.768 - b * (len + 0.027), y0 + (y1 - y0) * Math.pow(b, tf > 0.5 ? 0.86 : 0.95), 0.004 * b * Math.sin(a * 13 + 2)];
},
0,
tn,
);
I.unshift(...I.splice(tail0));
const [pu, py, pl, pw, a1, a2] = L.pec;
for (const s of [1, -1])
sheet(
'pec',
0,
1,
16,
6,
(a, b) => {
const th = lerp(a1, a2, a),
long = pl > 0.16 ? 1 - 0.62 * Math.pow(a, 0.9) : 1 - 0.34 * Math.pow(Math.abs(a - 0.35) / 0.65, 2),
len = pl * long * Math.min(1, 0.82 + a),
u = pu + 0.01 * a + b * len * Math.cos(th),
y = py - pw * 0.7 * a + b * len * Math.sin(th) + 0.6 * pw * b * (0.5 - a),
q = profile(id, u),
z = Math.abs(skinAt(L, id, u, angOf(id, u, clamp(y, q.b, q.t)))[2]);
return [0.5 - u, y, s * (z - 0.002 + 0.006 * Math.min(1, b * 5) + b * b * pl * 0.24 + 0.003 * b * Math.sin(a * 19))];
},
0,
13,
);
if (L.pel)
for (const s of [1, -1])
sheet(
'pel',
0,
1,
10,
5,
(a, b) => {
const [u0, ln] = L.pel,
u = u0 + a * 0.034,
q = profile(id, u),
len = ln * (1 - 0.42 * a) * Math.min(1, 0.85 + a),
th = -0.62 + 0.36 * a;
return [0.5 - u - b * len * Math.cos(th), q.b + 0.012 + b * len * Math.sin(th), s * (q.w * 0.3 + b * 0.03)];
},
1,
5,
);
const [eu, ey, er] = L.eye,
ea = angOf(id, eu, ey),
e0 = skinAt(L, id, eu, ea),
en = normal(skinAt(L, id, eu - 0.012, ea), skinAt(L, id, eu + 0.012, ea), skinAt(L, id, eu, ea - 0.12), skinAt(L, id, eu, ea + 0.12), -1);
for (const s of [1, -1]) {
const o = P.length / 3,
NR = 7,
NG = 26,
n = norm3([en[0] * 0.7, en[1] * 0.75, Math.abs(en[2])]),
tx = norm3([n[2], 0, -n[0]]),
ty = norm3([n[1] * tx[2] - n[2] * tx[1], n[2] * tx[0] - n[0] * tx[2], n[0] * tx[1] - n[1] * tx[0]]);
if (ty[1] < 0) for (let k = 0; k < 3; k++) ty[k] *= -1;
for (let i = 0; i <= NR; i++)
for (let j = 0; j <= NG; j++) {
const r = i / NR,
g = (j / NG) * 6.28319,
x = r * Math.cos(g),
y = r * Math.sin(g),
h = Math.sqrt(Math.max(0, 1 - r * r * 0.96)),
p = [0, 1, 2].map((k) => e0[k] + er * (tx[k] * x + ty[k] * y + n[k] * (h * 0.46 - 0.2))),
m = norm3([0, 1, 2].map((k) => tx[k] * x * 0.62 + ty[k] * y * 0.62 + n[k] * (h + 0.12)));
push([p[0], p[1], p[2] * s], [m[0], m[1], m[2] * s], [0, 0], [x, y], 2, 0);
}
quads(o, NR, NG);
}
return {
P: new Float32Array(P),
N: new Float32Array(N),
T: new Float32Array(T),
E: new Float32Array(E),
K: new Float32Array(K),
J: new Float32Array(J),
I: new Uint16Array(I),
bake: {
T: new Float32Array(bake.T),
P: new Float32Array(bake.P),
U: new Float32Array(bake.U),
K: new Float32Array(bake.K),
I: new Uint16Array(bake.I),
},
};
}
const norm3 = (a) => {
const m = Math.hypot(...a) || 1;
return a.map((x) => x / m);
};
class MeshB {
constructor() {
this.P = [];
this.N = [];
this.C = [];
this.I = [];
}
v(p, n, c) {
this.P.push(...p);
this.N.push(...n);
this.C.push(...c);
return this.P.length / 3 - 1;
}
lathe(prof, o, ax, col, seg = 24, colFn = null) {
const n = norm(ax),
t = norm(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0])),
b = cross(n, t);
const base = this.P.length / 3;
prof.forEach(([r, h], i) => {
const p0 = prof[Math.max(0, i - 1)],
p1 = prof[Math.min(prof.length - 1, i + 1)],
dr = p1[0] - p0[0],
dh = p1[1] - p0[1],
m = Math.hypot(dr, dh) || 1;
const nr = dh / m,
nh = -dr / m;
for (let j = 0; j <= seg; j++) {
const a = (j / seg) * 6.28319,
c = Math.cos(a),
s = Math.sin(a);
const d = [0, 1, 2].map((k) => t[k] * c + b[k] * s);
this.v(
[0, 1, 2].map((k) => o[k] + d[k] * r + n[k] * h),
[0, 1, 2].map((k) => d[k] * nr + n[k] * nh),
colFn ? colFn(i, a) : col,
);
}
});
for (let i = 0; i < prof.length - 1; i++)
for (let j = 0; j < seg; j++) {
const q = base + i * (seg + 1) + j;
this.I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
}
return this;
}
tube(pts, rad, col, seg = 8) {
const base = this.P.length / 3;
let up = [0.13, 0.99, 0.05];
pts.forEach((p, i) => {
const a = pts[Math.max(0, i - 1)],
c = pts[Math.min(pts.length - 1, i + 1)],
t = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
let s = cross(t, up);
if (Math.hypot(...s) < 1e-3) s = cross(t, [1, 0, 0]);
s = norm(s);
const u = cross(s, t);
up = u;
const r = typeof rad === 'function' ? rad(i / (pts.length - 1)) : rad;
for (let j = 0; j <= seg; j++) {
const g = (j / seg) * 6.28319,
d = [0, 1, 2].map((k) => s[k] * Math.cos(g) + u[k] * Math.sin(g));
this.v(
[0, 1, 2].map((k) => p[k] + d[k] * r),
d,
typeof col === 'function' ? col(i / (pts.length - 1)) : col,
);
}
});
for (let i = 0; i < pts.length - 1; i++)
for (let j = 0; j < seg; j++) {
const q = base + i * (seg + 1) + j;
this.I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
}
return this;
}
done() {
return {
P: new Float32Array(this.P),
N: new Float32Array(this.N),
C: new Float32Array(this.C),
I: new Uint16Array(this.I),
};
}
}
const norm = (a) => {
const m = Math.hypot(a[0], a[1], a[2]) || 1;
return [a[0] / m, a[1] / m, a[2] / m];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function buildReel() {
const dark = [0.035, 0.037, 0.042, 0.55],
sil = [0.62, 0.64, 0.67, 1],
gold = [0.8, 0.52, 0.2, 1],
blk = [0.018, 0.018, 0.02, 0.4],
line = [0.62, 0.75, 0.22, 0.12];
const body = new MeshB();
body.tube(
[
[0, 0.004, -0.055],
[0, 0.01, -0.02],
[0, 0.01, 0.02],
[0, 0.004, 0.055],
],
0.0065,
dark,
10,
);
body.tube(
[
[0, 0.008, -0.004],
[0, 0.035, -0.008],
[0, 0.062, -0.004],
],
(t) => 0.0085 + 0.004 * t,
dark,
10,
);
body.lathe(
[
[0, -0.034],
[0.017, -0.031],
[0.026, -0.018],
[0.029, 0],
[0.027, 0.014],
[0.022, 0.022],
],
[0, 0.078, -0.012],
[0, 0, 1],
dark,
26,
);
body.lathe(
[
[0.0, -0.024],
[0.014, -0.024],
[0.021, -0.016],
[0.023, 0],
[0.021, 0.016],
[0.014, 0.024],
[0, 0.024],
],
[0, 0.08, -0.012],
[1, 0, 0],
dark,
24,
);
body.lathe(
[
[0.0135, 0.0],
[0.015, 0.002],
[0.015, 0.004],
[0.0, 0.004],
],
[0.022, 0.08, -0.012],
[1, 0, 0],
gold,
24,
);
const rotor = new MeshB();
rotor.lathe(
[
[0.022, -0.004],
[0.031, 0.0],
[0.033, 0.01],
[0.033, 0.02],
[0.03, 0.026],
[0.018, 0.027],
],
[0, 0, 0],
[0, 0, 1],
dark,
30,
);
for (const s of [-1, 1])
rotor.tube(
[
[s * 0.031, 0, 0.01],
[s * 0.042, 0, 0.022],
[s * 0.045, 0, 0.04],
[s * 0.043, 0, 0.056],
],
(t) => 0.0085 - 0.003 * t,
dark,
8,
);
const ba = [];
for (let i = 0; i <= 14; i++) {
const a = (i / 14) * Math.PI;
ba.push([Math.cos(a) * 0.043, -Math.sin(a) * 0.036, 0.056 + Math.sin(a) * 0.018]);
}
rotor.tube(ba, 0.0016, sil, 7);
rotor.lathe(
[
[0.004, -0.003],
[0.0062, 0],
[0.004, 0.003],
],
[0.043, 0, 0.056],
[1, 0, 0.4],
gold,
12,
);
const spool = new MeshB();
spool.lathe(
[
[0.022, 0.022],
[0.03, 0.024],
[0.0305, 0.028],
[0.0285, 0.03],
],
[0, 0, 0],
[0, 0, 1],
sil,
32,
);
spool.lathe(
[
[0.0265, 0.03],
[0.0272, 0.034],
[0.0272, 0.052],
[0.0265, 0.056],
],
[0, 0, 0],
[0, 0, 1],
line,
32,
);
spool.lathe(
[
[0.0285, 0.056],
[0.0312, 0.058],
[0.0312, 0.061],
[0.029, 0.064],
[0.02, 0.065],
],
[0, 0, 0],
[0, 0, 1],
sil,
32,
);
spool.lathe(
[
[0.02, 0.064],
[0.0195, 0.073],
[0.0165, 0.077],
[0, 0.077],
],
[0, 0, 0],
[0, 0, 1],
gold,
20,
(i, a) => (i === 1 && Math.sin(a * 10) > 0.2 ? [0.25, 0.15, 0.05, 1] : gold),
);
const handle = new MeshB();
handle.lathe(
[
[0.0065, 0.024],
[0.0065, 0.046],
[0.009, 0.048],
[0.009, 0.052],
[0, 0.052],
],
[0, 0, 0],
[1, 0, 0],
sil,
16,
);
handle.tube(
[
[0.05, 0, 0],
[0.056, 0.02, 0.002],
[0.058, 0.044, 0.003],
[0.056, 0.062, 0.003],
],
(t) => 0.0058 - 0.0016 * t,
sil,
10,
);
handle.lathe(
[
[0.003, 0],
[0.0085, 0.004],
[0.0145, 0.012],
[0.0165, 0.022],
[0.0135, 0.033],
[0.006, 0.037],
[0, 0.037],
],
[0.055, 0.062, 0.003],
[1, 0, 0],
blk,
20,
);
return { body: body.done(), rotor: rotor.done(), spool: spool.done(), handle: handle.done() };
}
function buildFloat() {
const m = new MeshB(),
red = [0.95, 0.1, 0.02, 0.5],
yel = [0.95, 0.7, 0.05, 0.5],
wht = [0.9, 0.9, 0.88, 0.5],
blk = [0.02, 0.02, 0.022, 0.5];
m.lathe(
[
[0, -0.42],
[0.007, -0.41],
[0.007, -0.26],
],
[0, 0, 0],
[0, 1, 0],
blk,
10,
);
m.lathe(
[
[0.007, -0.26],
[0.0315, -0.22],
[0.049, -0.13],
[0.0473, -0.05],
[0.0298, 0.015],
[0.014, 0.045],
],
[0, 0, 0],
[0, 1, 0],
blk,
18,
(i) => (i > 3 ? wht : blk),
);
m.lathe(
[
[0.0149, 0.045],
[0.0149, 0.115],
],
[0, 0, 0],
[0, 1, 0],
yel,
12,
);
m.lathe(
[
[0.0149, 0.115],
[0.0149, 0.175],
],
[0, 0, 0],
[0, 1, 0],
blk,
12,
);
m.lathe(
[
[0.0149, 0.175],
[0.0149, 0.245],
],
[0, 0, 0],
[0, 1, 0],
yel,
12,
);
m.lathe(
[
[0.0149, 0.245],
[0.0166, 0.25],
[0.0219, 0.29],
[0.0236, 0.33],
[0.0184, 0.365],
[0, 0.378],
],
[0, 0, 0],
[0, 1, 0],
red,
14,
);
return m.done();
}
function buildNet(side = 1) {
const m = new MeshB(),
rim = [0.95, 0.52, 0.1, 0.5],
cord = [0.62, 0.74, 0.66, 0.15],
shaft = [0.05, 0.052, 0.06, 0.55],
ring = [];
for (let i = 0; i <= 32; i++) {
const a = (i / 32) * 6.28319;
ring.push([Math.cos(a) * 0.6, 0, Math.sin(a) * 0.54]);
}
m.tube(ring, 0.022, rim, 8);
m.tube(
[
[side * 0.06, 0.0, -0.53],
[side * 0.09, 0.06, -0.66],
],
0.034,
[0.75, 0.5, 0.18, 0.9],
10,
);
m.tube(
[
[side * 0.09, 0.06, -0.66],
[side * 0.2, 0.8, -1.75],
[side * 0.32, 1.75, -2.95],
[side * 0.42, 2.5, -3.75],
],
(t) => 0.021 + 0.012 * t,
shaft,
10,
);
const D = 0.62,
bag = (f) => -D * Math.pow(1 - f * f, 0.62);
for (const s of [-1, 1])
for (let k = 0; k < 22; k++) {
const q = [];
for (let i = 0; i <= 9; i++) {
const f = 1 - (i / 9) * 0.93,
a = (k / 22) * 6.28319 + s * (1 - f) * 1.15;
q.push([Math.cos(a) * 0.59 * f, bag(f), Math.sin(a) * 0.53 * f]);
}
m.tube(q, 0.0052, cord, 4);
}
return m.done();
}
function buildReef() {
const m = new MeshB(),
N = 26,
H = 12,
rr = (a, t) =>
0.78 + 0.22 * Math.sin(a * 3 + 1.3) + 0.13 * Math.sin(a * 7 + t * 5) + 0.07 * Math.sin(a * 13 - t * 9);
for (let j = 0; j <= H; j++)
for (let i = 0; i <= N; i++) {
const t = j / H,
a = (i / N) * 6.28319,
r = Math.sin(t * 1.5708) * rr(a, t),
y = Math.cos(t * 1.5708) * (0.3 + 0.1 * Math.sin(a * 2) * t),
c = 0.55 + 0.45 * Math.sin(a * 5 + t * 11) * Math.sin(t * 9 + a * 2);
m.v([Math.cos(a) * r, y, Math.sin(a) * r * 0.72], norm([Math.cos(a) * t, 1 - t * 0.6, Math.sin(a) * t]), [
0.05 * c + 0.012,
0.058 * c + 0.016,
0.03 * c + 0.01,
0,
]);
if (i < N && j < H) {
const q = j * (N + 1) + i;
m.I.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1);
}
}
return m.done();
}
function buildRock() {
const m = new MeshB(),
NX = 110,
NZ = 90;
const hh = (x, z) => {
const n = (a, b) =>
Math.sin(a * 1.7 + b * 2.3) * 0.5 +
Math.sin(a * 3.9 - b * 1.9 + 1.3) * 0.3 +
Math.sin(a * 8.3 + b * 7.1 + 0.4) * 0.14 +
Math.sin(a * 15.1 - b * 13.7) * 0.07;
const sd = (t) => {
t = Math.min(1, Math.max(0, t));
return t * t * (3 - 2 * t);
};
const edge =
2.75 +
3.5 * sd((x - 1.75) / 1.3) +
2.6 * sd((-x - 1.9) / 1.2) +
0.42 * Math.sin(x * 1.15 + 0.8) +
0.22 * Math.sin(x * 2.9) +
0.08 * Math.sin(x * 7.7);
let h = (edge - z) * (1.75 - 0.9 * sd((Math.abs(x) - 1.6) / 1.4));
h = (Math.floor(h * 1.9 + n(x, z) * 0.7) / 1.9) * 0.34 + h * 0.66 + n(x, z) * 0.2;
return Math.min(1.9 - 0.85 * sd((z - 2.6) / 1.6) + n(x * 2, z * 2) * 0.16, Math.max(-1.6, h));
};
for (let i = 0; i <= NX; i++)
for (let j = 0; j <= NZ; j++) {
const x = (i / NX - 0.5) * 11,
z = -0.6 + (j / NZ) * 9,
e = 0.03,
y = hh(x, z);
m.v([x, y, z], norm([hh(x - e, z) - hh(x + e, z), 2 * e, hh(x, z - e) - hh(x, z + e)]), [1, 1, 1, 0]);
if (i < NX && j < NZ) {
const q = i * (NZ + 1) + j;
m.I.push(q, q + 1, q + NZ + 1, q + 1, q + NZ + 2, q + NZ + 1);
}
}
return m.done();
}
function buildBird() {
const m = new MeshB(),
c = [0.55, 0.57, 0.6, 0];
m.tube(
[
[0, 0, -0.16],
[0, 0.01, 0],
[0, 0, 0.2],
],
(t) => 0.035 * Math.sin(Math.PI * (0.12 + t * 0.8)),
c,
6,
);
return m.done();
}
const GW = 264,
GH = 136,
prints = new Map();
function trace(id, view, scale, paint, gain = 1) {
const cv = document.createElement('canvas');
cv.width = GW;
cv.height = GH;
const c = cv.getContext('2d'),
im = c.createImageData(GW, GH),
s = view.stencil(id, GW * 2, GH * 2);
for (let y = 0; y < GH; y++)
for (let x = 0; x < GW; x++) {
const sx = ((x + 0.5 - GW / 2) / scale + GW / 2) * 2,
sy = ((GH - y - 0.5 - GH / 2) / scale + GH / 2) * 2,
i0 = Math.round(sx) - 1,
j0 = Math.round(sy) - 1;
let a = 0,
l = 0,
r = 0,
k = 0;
for (const [i, j] of [
[i0, j0],
[i0 + 1, j0],
[i0, j0 + 1],
[i0 + 1, j0 + 1],
]) {
if (i < 0 || j < 0 || i >= GW * 2 || j >= GH * 2) continue;
const q = (j * GW * 2 + i) * 4,
w = s[q + 3];
a += w;
l += s[q] * w;
r += s[q + 1] * w;
k += s[q + 2] * w;
}
if (a < 40) continue;
const o = (y * GW + x) * 4,
ink = paint(l / a / 255, r / a / 255, k / a / 255, x, y);
im.data.set([18, 22, 26, clamp(ink, 0, 1) * Math.min((a / 4) * gain, 255)], o);
}
c.putImageData(im, 0, 0);
return cv;
}
function gyotaku(id, rate, view) {
const key = `${id}:${Math.round(rate * 50)}`;
if (prints.has(key)) return prints.get(key);
const R = makeRng(id.charCodeAt(0) * 91 + id.length * 7 + Math.round(rate * 50)),
lat = Array.from({ length: 1024 }, R),
at = (x, y) => lat[((y & 31) << 5) | (x & 31)],
vn = (x, y) => {
const i = Math.floor(x),
j = Math.floor(y),
u = sstep(0, 1, x - i),
v = sstep(0, 1, y - j);
return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
};
const cv = trace(id, view, lerp(0.8, 1, clamp(rate, 0, 1)), (l, r, kind, x, y) => {
const dark = 1 - sstep(0.12, 0.92, l),
eye = kind > 0.45 && kind < 0.75,
dent = clamp(Math.abs(r - 0.5) * 3.4, 0, 1);
const n = vn(x / 26, y / 15) * 0.5 + vn(x / 7 + 9, y / 5) * 0.3 + vn(x / 1.6, y / 1.6 + 5) * 0.2,
dry = lerp(0.34, 1, sstep(0.26, 0.52, n));
if (eye) return l < 0.35 ? 0.96 : 0.05;
if (kind > 0.75) return (0.34 + 0.4 * dark + 0.3 * dent) * dry;
return (0.36 + 0.62 * dark) * (1 - 0.62 * dent) * dry;
});
const c = cv.getContext('2d');
for (let i = 0; i < 9; i++) {
c.fillStyle = `rgba(18,22,26,${0.25 + 0.4 * R()})`;
c.beginPath();
c.arc(R() * GW, GH * (0.1 + 0.8 * R()), 0.5 + R() * 1.3, 0, 7);
c.fill();
}
prints.set(key, cv);
return cv;
}
function silhouette(id, view) {
const key = `${id}?`;
if (!prints.has(key)) prints.set(key, trace(id, view, 0.86, () => 1, 3));
const cv = prints.get(key);
cv.className = 'sil';
return cv;
}
class Rod {
constructor(side = -1) {
this.n = 30;
this.len = 3.35;
this.side = side;
this.pitch = 0.62;
this.pv = 0;
this.yaw = 0;
this.f = [0, 0, 0];
this.fv = [0, 0, 0];
this.EI = Array.from({ length: this.n + 1 }, (_, i) => 4.4 * Math.pow(1 - 0.9 * (i / this.n), 2.5) + 0.016);
this.pts = [];
this.solve();
}
dirTo(tv, dt) {
const t = this.tip,
s = this.tipS || (this.tipS = t.slice()),
k = 1 - Math.exp(-16 * dt);
for (let i = 0; i < 3; i++) s[i] += (t[i] - s[i]) * k;
return norm([tv[0] - s[0], tv[1] - s[1], tv[2] - s[2]]);
}
butt() {
return [0.315 * this.side, -0.8, 0.86];
}
update(tgt, dir, load, dt, stiff = 90) {
dt = Math.min(dt, 1 / 30);
const n = Math.max(1, Math.ceil(dt / (1 / 240))),
h = dt / n;
for (let i = 0; i < n; i++) {
const pa = (tgt.pitch - this.pitch) * stiff - this.pv * (tgt.d ?? 15);
this.pv += pa * h;
this.pitch += this.pv * h;
this.yaw += (tgt.yaw - this.yaw) * (1 - Math.exp(-9 * h));
const cp = Math.cos(this.pitch),
sp = Math.sin(this.pitch),
up = [0, cp, -sp],
in1 = Math.max(-0.5, Math.min(0.5, -pa * 0.012));
const want = [dir[0] * load + up[0] * in1, dir[1] * load + up[1] * in1 - 0.018, dir[2] * load + up[2] * in1];
const w = 21,
z = 0.24;
for (let k = 0; k < 3; k++) {
this.fv[k] += (w * w * (want[k] - this.f[k]) - 2 * z * w * this.fv[k]) * h;
this.f[k] += this.fv[k] * h;
}
}
this.solve();
}
solve() {
const n = this.n,
ds = this.len / n,
cp = Math.cos(this.pitch),
sp = Math.sin(this.pitch),
y0 = this.yaw - this.side * (0.085 + 0.17 * Math.max(0, Math.min(0.42, this.pitch - 0.62)));
const d0 = [cp * Math.sin(y0), sp, cp * Math.cos(y0)],
F = this.f,
Fm = Math.hypot(...F) + 1e-9;
const c0 = Math.max(-1, Math.min(1, dot(d0, F) / Fm)),
phi = Math.acos(c0);
let e = [F[0] / Fm - d0[0] * c0, F[1] / Fm - d0[1] * c0, F[2] / Fm - d0[2] * c0];
e = norm(e);
const th = this.th || (this.th = new Float32Array(n + 1));
const run = (M0) => {
let M = M0,
t = 0;
th[0] = 0;
for (let i = 1; i <= n; i++) {
t += (M / this.EI[i]) * ds;
if (t > phi) {
th[i] = phi;
for (let k = i; k <= n; k++) th[k] = phi;
return M - 0 > 0 ? 1 : 0;
}
if (t < -1) return -1;
th[i] = t;
M -= Fm * Math.sin(phi - t) * ds;
}
return M;
};
let lo = 0,
hi = Fm * this.len * 1.05;
for (let q = 0; q < 20; q++) {
const m = (lo + hi) / 2;
if (run(m) > 0) hi = m;
else lo = m;
}
run((lo + hi) / 2);
const p = [this.butt()],
dirs = [d0];
for (let i = 1; i <= n; i++) {
const c = Math.cos(th[i]),
q = Math.sin(th[i]),
d = [d0[0] * c + e[0] * q, d0[1] * c + e[1] * q, d0[2] * c + e[2] * q],
l = p[i - 1];
p.push([l[0] + d[0] * ds, l[1] + d[1] * ds, l[2] + d[2] * ds]);
dirs.push(d);
}
this.pts = p;
this.dirs = dirs;
this.tip = p[n];
this.bendA = th[n];
}
at(s) {
const x = s * this.n,
i = Math.min(this.n - 1, Math.floor(x)),
t = x - i,
a = this.pts[i],
b = this.pts[i + 1];
return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
dirAt(s) {
return this.dirs[Math.min(this.n, Math.round(s * this.n))];
}
}
const GUIDES = [0.3, 0.44, 0.56, 0.66, 0.745, 0.815, 0.875, 0.925, 0.965, 1.0];
const V3 = {
sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
const vrng = makeRng(777),
rr = (a, b) => a + (b - a) * vrng();
const CAM_H = 4.1;
const FLOAT_TIE = 0.045,
FLOAT_TOP = 0.378;
const KEYS = [
[
0,
[0.01, 0.02, 0.05],
[0.036, 0.058, 0.1],
[0.05, 0.07, 0.11],
[0.42, 0.52, 0.72],
[0.004, 0.015, 0.022],
[0.1, 0.12, 0.17],
[0.02, 0.028, 0.048],
1,
1.75,
],
[
4.0,
[0.012, 0.024, 0.062],
[0.06, 0.072, 0.118],
[0.1, 0.08, 0.11],
[0.36, 0.44, 0.62],
[0.0045, 0.017, 0.025],
[0.12, 0.12, 0.17],
[0.024, 0.03, 0.052],
0.9,
1.65,
],
[
4.9,
[0.045, 0.08, 0.2],
[0.34, 0.25, 0.31],
[0.85, 0.34, 0.2],
[0.7, 0.28, 0.16],
[0.009, 0.032, 0.042],
[0.62, 0.32, 0.3],
[0.09, 0.09, 0.15],
0.25,
1.35,
],
[
5.7,
[0.095, 0.19, 0.41],
[0.7, 0.5, 0.44],
[1.35, 0.66, 0.28],
[2.4, 1.24, 0.6],
[0.0085, 0.04, 0.05],
[1.15, 0.72, 0.52],
[0.22, 0.21, 0.29],
0,
1.08,
],
[
7.4,
[0.07, 0.205, 0.5],
[0.52, 0.6, 0.66],
[0.8, 0.58, 0.36],
[2.8, 2.2, 1.55],
[0.0062, 0.037, 0.053],
[1.1, 0.98, 0.86],
[0.32, 0.36, 0.44],
0,
0.96,
],
[
12,
[0.045, 0.185, 0.52],
[0.44, 0.63, 0.78],
[0.38, 0.48, 0.56],
[3.2, 3.05, 2.75],
[0.0052, 0.04, 0.064],
[1.22, 1.22, 1.2],
[0.42, 0.48, 0.56],
0,
0.95,
],
[
15.6,
[0.08, 0.22, 0.52],
[0.62, 0.64, 0.66],
[0.9, 0.66, 0.4],
[2.9, 2.2, 1.45],
[0.006, 0.036, 0.053],
[1.2, 1.02, 0.82],
[0.36, 0.37, 0.42],
0,
0.97,
],
[
17.6,
[0.09, 0.125, 0.31],
[0.78, 0.41, 0.28],
[1.75, 0.66, 0.2],
[2.6, 1.08, 0.36],
[0.0085, 0.032, 0.044],
[1.35, 0.6, 0.34],
[0.24, 0.17, 0.23],
0,
1.1,
],
[
18.5,
[0.04, 0.062, 0.175],
[0.36, 0.19, 0.25],
[0.9, 0.28, 0.15],
[0.8, 0.26, 0.13],
[0.009, 0.028, 0.04],
[0.66, 0.28, 0.26],
[0.08, 0.07, 0.13],
0.25,
1.35,
],
[
19.6,
[0.012, 0.024, 0.06],
[0.05, 0.066, 0.112],
[0.09, 0.08, 0.12],
[0.4, 0.5, 0.7],
[0.0045, 0.016, 0.024],
[0.11, 0.13, 0.18],
[0.022, 0.03, 0.05],
0.9,
1.68,
],
[
24,
[0.01, 0.02, 0.05],
[0.036, 0.058, 0.1],
[0.05, 0.07, 0.11],
[0.42, 0.52, 0.72],
[0.004, 0.015, 0.022],
[0.1, 0.12, 0.17],
[0.02, 0.028, 0.048],
1,
1.75,
],
];
function palette(h) {
let i = 0;
while (i < KEYS.length - 2 && h > KEYS[i + 1][0]) i++;
const a = KEYS[i],
b = KEYS[i + 1],
t = sstep(0, 1, (h - a[0]) / (b[0] - a[0])),
m = (k) => V3.mix(a[k], b[k], t);
const day = h > 4.75 && h < 18.75;
let el, az, vis;
if (day) {
const q = (h - 5.15) / (18.1 - 5.15);
el = Math.sin(clamp(q, -0.05, 1.05) * Math.PI) * 1.02;
az = lerp(-0.2, 0.24, q) + Math.sin(clamp(q, 0, 1) * Math.PI) * 0.45;
vis = sstep(5.0, 5.7, h) * (1 - sstep(17.8, 18.35, h));
} else {
const q = h > 12 ? h - 24 : h;
el = 0.3 + 0.05 * Math.cos(q * 0.5);
az = 0.16 + q * 0.018;
vis = h > 12 ? sstep(18.9, 19.8, h) : 1 - sstep(3.9, 4.6, h);
}
return {
zen: m(1),
hor: m(2),
glow: m(3),
sun: m(4),
deep: m(5),
cl: m(6),
cd: m(7),
star: lerp(a[8], b[8], t),
expo: lerp(a[9], b[9], t),
L: norm([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]),
vis,
night: day ? 0 : 1,
};
}
const mat = (rt, up, fw, cam, tx, ty, n = 0.05, f = 80) => {
const A = (f + n) / (f - n),
B = (-2 * f * n) / (f - n),
d = (v) => -dot(v, cam),
ix = 1 / tx,
iy = 1 / ty,
z = d(fw);
return new Float32Array([
rt[0] * ix,
up[0] * iy,
fw[0] * A,
fw[0],
rt[1] * ix,
up[1] * iy,
fw[1] * A,
fw[1],
rt[2] * ix,
up[2] * iy,
fw[2] * A,
fw[2],
d(rt) * ix,
d(up) * iy,
z * A + B,
z,
]);
};
const model = (x, y, z, o, s = 1) =>
new Float32Array([
x[0] * s,
x[1] * s,
x[2] * s,
0,
y[0] * s,
y[1] * s,
y[2] * s,
0,
z[0] * s,
z[1] * s,
z[2] * s,
0,
o[0],
o[1],
o[2],
1,
]);
class View {
constructor(cv, onLost) {
this.cv = cv;
cv.addEventListener('webglcontextlost', (e) => {
e.preventDefault();
onLost();
});
cv.addEventListener('webglcontextrestored', () => location.reload());
const gl = (this.gl = cv.getContext('webgl2', {
alpha: false,
antialias: false,
depth: false,
powerPreference: 'high-performance',
preserveDrawingBuffer: false,
}));
if (!gl) throw new Error('webgl2');
this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
gl.getExtension('OES_texture_float_linear');
this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
this.P = {};
const mk = (n, v, f) => (this.P[n] = this.prog(v, f));
mk('wave', S.FULL_VS, S.WAVE_FS);
mk('sea', S.FULL_VS, S.SEA_FS);
mk('rip', S.RIP_VS, S.RIP_FS);
mk('fish', S.FISH_VS, S.FISH_FS);
mk('skin', SKIN_VS, SKIN_FS);
mk('obj', S.OBJ_VS, S.OBJ_FS);
mk('pt', S.PT_VS, S.PT_FS);
mk('line', S.LINE_VS, S.LINE_FS);
mk('down', S.FULL_VS, S.DOWN_FS);
mk('blur', S.FULL_VS, S.BLUR_FS);
mk('copy', S.FULL_VS, S.COPY_FS);
mk('post', S.FULL_VS, S.POST_FS);
this.quad = this.vao([[this.buf(new Float32Array([-1, -1, 3, -1, -1, 3])), 0, 2]]);
this.qb = this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
this.noise = this.makeNoise();
this.makeWave();
this.fishM = {};
this.skins = {};
const R = buildReel();
this.reel = {};
for (const k in R) this.reel[k] = this.meshObj(R[k]);
this.float = this.meshObj(buildFloat());
this.netMs = { 1: this.meshObj(buildNet(1)), '-1': this.meshObj(buildNet(-1)) };
this.reefM = this.meshObj(buildReef());
this.rock = this.meshObj(buildRock());
this.birdM = this.meshObj(buildBird());
this.wing = this.dynMesh(200, 600);
this.birds = Array.from({ length: 5 }, (_, i) => ({
ph: i * 1.31 + 0.4,
r: 1.3 + 0.75 * i,
y: 1.5 + 0.62 * ((i * 2) % 5),
v: (i % 2 ? -1 : 1) * (0.42 + 0.05 * i),
dive: 3 + i * 5.2,
}));
this.tideK = 0;
this.fury = 0;
this.dyn = this.dynMesh(6000, 24000);
this.lineB = { b: gl.createBuffer(), d: new Float32Array(6 * 4000), n: 0 };
this.lineB.vao = this.vao([]);
gl.bindVertexArray(this.lineB.vao);
gl.bindBuffer(gl.ARRAY_BUFFER, this.lineB.b);
gl.bufferData(gl.ARRAY_BUFFER, this.lineB.d.byteLength, gl.DYNAMIC_DRAW);
this.attr(this.P.line, 'aP', 4, 24, 0);
this.attr(this.P.line, 'aS', 2, 24, 16);
this.ripI = this.inst(this.P.rip, 64);
this.ptI = this.inst(this.P.pt, 900);
this.rod = new Rod(-1);
this.rip = [];
this.pts = [];
this.time = 0;
this.cam = { yaw: 0, pitch: 0.15, tan: 0.55, focus: [0, 0, 18], trauma: 0, kick: 0 };
this.reelA = 0;
this.scr = [0, 0, 0, 0, 0, 0, 0, 0];
this.quality = 0.8;
this.schools = [];
this.result = null;
this.danger = 0;
this.white = 0;
this.flash = 0;
this.netA = 0;
this.resT = 0;
this.vib = 0;
this.side = -1;
for (let i = 0; i < 5; i++)
this.schools.push({
id: ['mejina', 'isaki', 'suzuki', 'madai', 'mejina'][i],
a: rr(0, 6.28),
r: rr(1.2, 3),
y: rr(-1.5, -0.6),
s: rr(0.5, 0.85),
v: rr(0.35, 0.6) * (i % 2 ? 1 : -1),
ph: 0,
});
}
prog(v, f) {
const gl = this.gl,
p = gl.createProgram();
for (const [t, s] of [
[gl.VERTEX_SHADER, v],
[gl.FRAGMENT_SHADER, f],
]) {
const h = gl.createShader(t);
gl.shaderSource(h, s);
gl.compileShader(h);
if (!gl.getShaderParameter(h, gl.COMPILE_STATUS))
throw new Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 3).join('|'));
gl.attachShader(p, h);
}
['a', 'aP'].forEach((n) => gl.bindAttribLocation(p, 0, n));
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
const u = {},
n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
for (let i = 0; i < n; i++) {
const a = gl.getActiveUniform(p, i);
u[a.name] = { l: gl.getUniformLocation(p, a.name), t: a.type };
}
return { p, u };
}
set(P, o) {
const gl = this.gl;
for (const k in o) {
const u = P.u[k];
if (!u) continue;
const v = o[k];
switch (u.t) {
case gl.FLOAT:
gl.uniform1f(u.l, v);
break;
case gl.FLOAT_VEC2:
gl.uniform2fv(u.l, v);
break;
case gl.FLOAT_VEC3:
gl.uniform3fv(u.l, v);
break;
case gl.FLOAT_VEC4:
gl.uniform4fv(u.l, v);
break;
case gl.FLOAT_MAT4:
gl.uniformMatrix4fv(u.l, false, v);
break;
case gl.FLOAT_MAT3:
gl.uniformMatrix3fv(u.l, false, v);
break;
case gl.INT:
gl.uniform1i(u.l, v);
break;
case gl.SAMPLER_2D:
gl.activeTexture(gl.TEXTURE0 + v[1]);
gl.bindTexture(gl.TEXTURE_2D, v[0]);
gl.uniform1i(u.l, v[1]);
}
}
}
buf(d, t) {
const gl = this.gl,
b = gl.createBuffer();
t = t || gl.ARRAY_BUFFER;
gl.bindBuffer(t, b);
gl.bufferData(t, d, gl.STATIC_DRAW);
return b;
}
vao(l) {
const gl = this.gl,
v = gl.createVertexArray();
gl.bindVertexArray(v);
for (const [b, i, n] of l) {
gl.bindBuffer(gl.ARRAY_BUFFER, b);
gl.enableVertexAttribArray(i);
gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
}
return v;
}
attr(P, name, n, stride, off, div = 0) {
const gl = this.gl,
l = gl.getAttribLocation(P.p, name);
if (l < 0) return;
gl.enableVertexAttribArray(l);
gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off);
if (div) gl.vertexAttribDivisor(l, div);
}
meshFish(m) {
const gl = this.gl,
v = gl.createVertexArray(),
P = this.P.fish;
gl.bindVertexArray(v);
for (const [k, n, d] of [
['aP', 3, m.P],
['aN', 3, m.N],
['aT', 2, m.T],
['aE', 2, m.E],
['aK', 1, m.K],
['aJ', 1, m.J],
]) {
this.buf(d);
this.attr(P, k, n, 0, 0);
}
this.buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
const w = gl.createVertexArray(),
S = this.P.skin;
gl.bindVertexArray(w);
for (const [k, n, d] of [
['aT', 2, m.bake.T],
['aP', 2, m.bake.P],
['aU', 4, m.bake.U],
['aK', 1, m.bake.K],
]) {
this.buf(d);
this.attr(S, k, n, 0, 0);
}
this.buf(m.bake.I, gl.ELEMENT_ARRAY_BUFFER);
return { v, n: m.I.length, w, wn: m.bake.I.length };
}
skinTarget(w) {
const gl = this.gl,
h = w >> 1,
f = gl.createFramebuffer(),
t = [0, 1].map(() => {
const x = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, x);
gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(w)) - 2, gl.RGBA8, w, h);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
return x;
});
gl.bindFramebuffer(gl.FRAMEBUFFER, f);
t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
return { f, t, w, h };
}
bake(id, k, y0 = 0, y1 = 1) {
const gl = this.gl,
P = this.P.skin,
L = LOOKS[id],
m = this.mesh(id),
a = Math.floor(k.h * y0),
b = Math.ceil(k.h * y1),
belly = L.belly.map(Math.sqrt);
gl.bindFramebuffer(gl.FRAMEBUFFER, k.f);
gl.viewport(0, 0, k.w, k.h);
gl.enable(gl.SCISSOR_TEST);
gl.scissor(0, a, k.w, b - a);
gl.disable(gl.BLEND);
gl.disable(gl.DEPTH_TEST);
gl.clearBufferfv(gl.COLOR, 0, [...belly, 0]);
gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0, 0.5]);
gl.useProgram(P.p);
this.set(P, {
uSp: L.no,
uW: k.w,
cBack: L.back,
cSide: L.side,
cBelly: L.belly,
cFin: L.fin,
cAcc: L.acc,
uTone: L.tone,
uSc: L.sc,
uMouth: L.mouth.slice(0, 4),
uEye: L.eye,
uMet: L.met,
uHd: [L.hd, (Math.max(...L.top) - Math.min(...L.bot)) / 2, L.mouth[4], L.pec[1]],
});
gl.bindVertexArray(m.w);
gl.drawElements(gl.TRIANGLES, m.wn, gl.UNSIGNED_SHORT, 0);
gl.disable(gl.SCISSOR_TEST);
if (y1 < 1) return;
for (const t of k.t) {
gl.bindTexture(gl.TEXTURE_2D, t);
gl.generateMipmap(gl.TEXTURE_2D);
}
}
mesh(id) {
return (this.fishM[id] ||= this.meshFish(buildFish(id)));
}
ready(id) {
if (this.skins[id]) return;
this.bake(id, (this.skins[id] = this.skinTarget(512)));
}
fine(id) {
this.hi ||= this.skinTarget(1536);
if (this.hi.id !== id) Object.assign(this.hi, { id, y: 0 });
}
fineStep(all = false) {
const h = this.hi,
N = 12;
while (h && h.y < N) {
this.bake(h.id, h, h.y / N, (h.y + 1) / N);
h.y++;
if (!all) break;
}
}
skinOf(id) {
const t = this.hi?.id === id && this.hi.y >= 12 ? this.hi.t : this.skins[id].t;
return { uSkin: [t[0], 1], uSkinN: [t[1], 2] };
}
meshObj(m) {
const gl = this.gl,
v = gl.createVertexArray(),
P = this.P.obj;
gl.bindVertexArray(v);
for (const [k, n, d] of [
['aP', 3, m.P],
['aN', 3, m.N],
['aC', 4, m.C],
]) {
this.buf(d);
this.attr(P, k, n, 0, 0);
}
this.buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
return { v, n: m.I.length };
}
dynMesh(nv, ni) {
const gl = this.gl,
v = gl.createVertexArray(),
P = this.P.obj;
gl.bindVertexArray(v);
const b = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, b);
gl.bufferData(gl.ARRAY_BUFFER, nv * 40, gl.DYNAMIC_DRAW);
this.attr(P, 'aP', 3, 40, 0);
this.attr(P, 'aN', 3, 40, 12);
this.attr(P, 'aC', 4, 40, 24);
const e = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ni * 2, gl.DYNAMIC_DRAW);
return { v, b, e, d: new Float32Array(nv * 10), i: new Uint16Array(ni), nv: 0, ni: 0 };
}
inst(P, max) {
const gl = this.gl,
v = gl.createVertexArray();
gl.bindVertexArray(v);
gl.bindBuffer(gl.ARRAY_BUFFER, this.qb);
this.attr(P, 'a', 2, 0, 0);
const b = gl.createBuffer(),
d = new Float32Array(max * 8);
gl.bindBuffer(gl.ARRAY_BUFFER, b);
gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW);
this.attr(P, 'i0', 4, 32, 0, 1);
this.attr(P, 'i1', 4, 32, 16, 1);
return { v, b, d, max, n: 0 };
}
makeNoise() {
const gl = this.gl,
N = 256,
d = new Uint8Array(N * N * 4),
R = makeRng(4242),
lat = Array.from({ length: 4096 }, R);
const vn = (x, y, p, s) => {
const xi = Math.floor(x),
yi = Math.floor(y),
fx = x - xi,
fy = y - yi,
u = fx * fx * (3 - 2 * fx),
v = fy * fy * (3 - 2 * fy),
g = (a, b) => lat[((((a % p) + p) % p) * 57 + (((b % p) + p) % p) * 131 + s * 977) & 4095];
return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
};
const fb = (x, y, f, o, s) => {
let a = 0.5,
r = 0,
w = 0;
for (let i = 0; i < o; i++) {
r += a * vn(x * f, y * f, f, s + i);
w += a;
a *= 0.52;
f *= 2;
}
return r / w;
};
for (let j = 0; j < N; j++)
for (let i = 0; i < N; i++) {
const x = i / N,
y = j / N,
k = (j * N + i) * 4;
d[k] = 255 * clamp((fb(x, y, 4, 5, 0) - 0.5) * 1.35 + 0.5, 0, 1);
d[k + 1] = 255 * clamp((fb(x, y, 8, 4, 20) - 0.5) * 1.35 + 0.5, 0, 1);
d[k + 2] = 255 * clamp((fb(x, y, 24, 3, 40) - 0.5) * 1.4 + 0.5, 0, 1);
d[k + 3] = 255;
}
const t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
return t;
}
rt(w, h, o = {}) {
const gl = this.gl,
t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t);
const f16 = this.hdr && !o.ldr;
gl.texImage2D(
gl.TEXTURE_2D,
0,
f16 ? gl.RGBA16F : gl.RGBA8,
w,
h,
0,
gl.RGBA,
f16 ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
null,
);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
if (!o.repeat) {
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
const f = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, f);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
let d = null;
if (o.depth) {
d = gl.createRenderbuffer();
gl.bindRenderbuffer(gl.RENDERBUFFER, d);
gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
}
return { t, f, w, h, d };
}
makeWave() {
const gl = this.gl,
r = this.rt(512, 512, { repeat: true });
gl.viewport(0, 0, 512, 512);
gl.useProgram(this.P.wave.p);
gl.disable(gl.BLEND);
gl.disable(gl.DEPTH_TEST);
gl.bindVertexArray(this.quad);
gl.drawArrays(gl.TRIANGLES, 0, 3);
gl.bindTexture(gl.TEXTURE_2D, r.t);
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
this.wave = r.t;
}
resize(w, h, dpr) {
const gl = this.gl;
this.css = [w, h];
this.dpr = dpr;
const cw = Math.round(w * dpr),
ch = Math.round(h * dpr);
if (this.cv.width !== cw || this.cv.height !== ch) {
this.cv.width = cw;
this.cv.height = ch;
}
const q = this.quality,
sw = Math.max(64, Math.round(cw * q)),
sh = Math.max(64, Math.round(ch * q));
if (this.sw === sw && this.sh === sh) return;
this.sw = sw;
this.sh = sh;
for (const k of ['scene', 'under', 'ripT', 'b1', 'b1b', 'b2', 'b2b'])
if (this[k]) {
gl.deleteTexture(this[k].t);
gl.deleteFramebuffer(this[k].f);
if (this[k].d) gl.deleteRenderbuffer(this[k].d);
}
if (this.ms) {
gl.deleteFramebuffer(this.ms.f);
gl.deleteRenderbuffer(this.ms.c);
gl.deleteRenderbuffer(this.ms.d);
this.ms = null;
}
this.scene = this.rt(sw, sh, { depth: true });
this.under = this.rt(sw >> 1, sh >> 1, { depth: true });
this.ripT = this.rt(sw, sh);
const a = [Math.max(8, sw >> 2), Math.max(8, sh >> 2)],
b = [Math.max(4, sw >> 3), Math.max(4, sh >> 3)];
this.b1 = this.rt(...a);
this.b1b = this.rt(...a);
this.b2 = this.rt(...b);
this.b2b = this.rt(...b);
const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
if (n > 1) {
const f = gl.createFramebuffer(),
c = gl.createRenderbuffer(),
d = gl.createRenderbuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, f);
gl.bindRenderbuffer(gl.RENDERBUFFER, c);
gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, this.hdr ? gl.RGBA16F : gl.RGBA8, sw, sh);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
gl.bindRenderbuffer(gl.RENDERBUFFER, d);
gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, sw, sh);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError())
this.ms = { f, c, d };
else {
gl.deleteFramebuffer(f);
gl.deleteRenderbuffer(c);
gl.deleteRenderbuffer(d);
while (gl.getError());
}
}
}
ring(x, z, amp, delay = 0) {
if (this.rip.length > 58) this.rip.shift();
this.rip.push({ x, z, amp, age: -delay, k: 0, R: 0 });
}
foam(x, z, R, amp, life = 4) {
if (this.rip.length > 58) this.rip.shift();
this.rip.push({ x, z, amp, age: 0, k: 1, R, life });
}
setSide(s) {
this.side = s;
this.rod.side = s;
CFG.net.x = Math.abs(CFG.net.x) * -s;
}
drop(x, y, z, vx, vy, vz, s, a = 1, life = 2) {
if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a, life, t: 0, m: 0 });
}
mist(x, y, z, vx, vy, vz, s, a, life) {
if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a, life, t: 0, m: 1 });
}
sheet(x, y, z, vx, vy, vz, s, life) {
if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a: 1, life, t: 0, m: 2 });
}
dsize(q) {
return Math.min(0.026, 0.0042 * Math.pow(vrng() + 0.02, -0.62)) * q;
}
splash(x, z, k, dir = null) {
const n0 = this.pts.length,
far = 1 + Math.hypot(x, z) * 0.018,
q = Math.sqrt(k),
n = Math.round(95 * Math.min(k, 1.9) + 16),
ds = dir || [0, 0];
const cr = Math.round(11 * Math.min(1.6, k) + 4),
a0 = rr(0, 6.283);
for (let i = 0; i < cr; i++) {
const a = a0 + (i / cr) * 6.283 + rr(-0.2, 0.2),
o = rr(0.5, 1.15) * q,
up = rr(1.5, 3.3) * q;
this.sheet(
x + Math.cos(a) * 0.1 * q,
0.04,
z + Math.sin(a) * 0.1 * q,
Math.cos(a) * o + ds[0],
up,
Math.sin(a) * o + ds[1],
rr(0.05, 0.115) * q * far,
rr(0.38, 0.72),
);
}
for (let i = 0; i < 3 + 2 * k; i++)
this.sheet(
x + rr(-0.05, 0.05),
0.05,
z,
rr(-0.15, 0.15),
rr(2.8, 4.5) * q,
rr(-0.15, 0.15),
rr(0.045, 0.085) * q * far,
rr(0.45, 0.8),
);
for (let i = 0; i < n; i++) {
const a = rr(0, 6.283),
inr = rr(0.02, 0.18) * q,
up = Math.pow(vrng(), 0.8) * 4.6 * q + 0.3,
out = rr(0.2, 1.5) * q * (1.25 - up / (6 * q));
this.drop(
x + Math.cos(a) * inr,
0.02,
z + Math.sin(a) * inr,
Math.cos(a) * out + ds[0] * rr(0, 1.4),
up,
Math.sin(a) * out + ds[1] * rr(0, 1.4),
this.dsize(0.8 + 0.35 * q) * far,
rr(0.55, 1),
);
}
for (let i = 0; i < 6 * k + 2; i++) {
const a = rr(0, 6.283);
this.mist(
x,
0.12,
z,
Math.cos(a) * 0.8 * q,
rr(0.6, 2.0) * q,
Math.sin(a) * 0.8 * q,
rr(0.12, 0.3) * q,
0.26,
rr(0.5, 1.05),
);
}
for (let i = n0; i < this.pts.length; i++) {
const p = this.pts[i],
h = 0.085;
p.x += p.vx * h;
p.y += p.vy * h;
p.z += p.vz * h;
p.vy -= 9.8 * h;
p.t += h;
}
this.ring(x, z, 1.7 * q);
this.ring(x, z, 1.15 * q, 0.24);
this.ring(x, z, 0.75 * q, 0.55);
this.ring(x, z, 0.45 * q, 0.95);
if (k > 0.5) this.foam(x, z, 0.75 * q, Math.min(1.1, 0.75 * q), 4.5);
}
shake(e, f) {
const k = 0.6 + 0.5 * Math.min(1.4, f.kg / 3),
rt = this.rt_,
m = [f.x + f.hx * 0.42 * this.fScale(f), f.y + f.hy * 0.42 * this.fScale(f), f.z + f.hz * 0.42 * this.fScale(f)],
d = e.dir;
for (let i = 0; i < 30 * k; i++) {
const v = rr(1.2, 4.6),
u = rr(-0.5, 1);
this.drop(
m[0] - f.hx * rr(0, 0.35),
m[1] + rr(-0.05, 0.08),
m[2],
rt[0] * d * v + f.vx * 0.6,
rr(-0.4, 2.6) * u + f.vy * 0.4,
rt[2] * d * v + f.vz * 0.6,
this.dsize(1.0),
rr(0.6, 1),
);
}
for (let i = 0; i < 5 * k + 1; i++) {
const v = rr(2.4, 5.0);
this.sheet(
m[0],
m[1],
m[2],
rt[0] * d * v + f.vx * 0.5,
rr(0.2, 1.9),
rt[2] * d * v + f.vz * 0.5,
rr(0.028, 0.055),
rr(0.18, 0.34),
);
}
}
swell(x, z) {
let s = 0;
for (let i = 0; i < 3; i++) {
const dx = 0.35 + i * 0.5,
dz = -1 + i * 0.28,
m = Math.hypot(dx, dz),
k = 0.34 + i * 0.27;
s +=
(0.085 - 0.02 * i) *
this.sw_ *
Math.sin(((x * dx + z * dz) / m) * k - this.time * Math.sqrt(9.8 * k) * 0.62 + i * 2);
}
return s;
}
refr(p) {
const c = this.camP,
H = c[1],
h = -p[1];
if (h <= 0) return p;
const dx = p[0] - c[0],
dz = p[2] - c[2],
d = Math.hypot(dx, dz) || 1e-4;
let lo = 0,
hi = d;
for (let i = 0; i < 14; i++) {
const x = (lo + hi) / 2;
if (x / Math.hypot(x, H) > (1.333 * (d - x)) / Math.hypot(d - x, h)) hi = x;
else lo = x;
}
return [c[0] + (dx / d) * lo, 0, c[2] + (dz / d) * lo];
}
proj(p) {
const r = V3.sub(p, this.camP),
z = dot(r, this.fw);
return [dot(r, this.rt_) / (z * this.tx), dot(r, this.up) / (z * this.ty), z];
}
update(g, dt, rdt) {
const s = g.sim,
c = this.cam,
asp = this.css[0] / this.css[1];
this.time += dt;
this.pal = palette(s.tod);
this.sw_ = 0.55 + s.wind.s * 0.09;
this.chop = 0.3 + s.wind.s * 0.085;
const wd = Math.atan2(s.wind.x, -s.wind.z) * 0.15;
const sp = 0.6 + s.wind.s * 0.06,
q = this.scr;
q[0] += dt * 0.02 * sp;
q[1] -= dt * (0.034 + 0.01 * wd) * sp;
q[2] -= dt * 0.04 * sp;
q[3] -= dt * 0.085 * sp;
q[4] += dt * 0.13 * sp;
q[5] -= dt * 0.17 * sp;
q[6] += dt * 0.0028 * sp;
q[7] -= dt * 0.0055 * sp;
for (let i = 0; i < 8; i++) q[i] -= Math.floor(q[i]);
const st = s.state,
f = s.fish,
rig = s.rig;
let fo = [0, 0, 26],
ny = -0.02,
tan = Math.tan(0.52),
rate = 2.2;
if (g.mode === 'title') {
const a = Math.atan2(this.pal.L[0], this.pal.L[2]) - 0.13;
fo = [Math.sin(a) * 40, 0, Math.cos(a) * 40];
ny = 0.1;
tan = Math.tan(0.5);
rate = 1.2;
} else if (st === 'ready') {
const d = 9 + 25 * (g.pull || 0),
a = (g.aim || 0) * 0.42;
fo = [Math.sin(a) * d * 0.55, 0, 22 + d * 0.1];
ny = -0.06;
tan = Math.tan(lerp(0.5, 0.47, g.pull || 0));
rate = 3;
} else if (st === 'casting') {
fo = [rig.x, Math.max(0, rig.y * 0.45), Math.max(9, rig.z)];
ny = 0.02;
const pr = clamp(Math.hypot(rig.x, rig.z) / (s.castDist || 20), 0, 1);
tan = lerp(Math.tan(0.44), 0.4, sstep(0.35, 1, pr));
rate = 3.6;
} else if (st === 'drift') {
const b = s.bite.phase;
fo = [rig.x, 0, rig.z];
ny = 0.0;
const near = clamp(Math.hypot(rig.x, rig.z), 6, 34);
tan = b === 'nibble' || b === 'bite' ? clamp(4.6 / near, 0.15, 0.4) : lerp(0.4, 0.27, sstep(13, 32, near));
rate = b === 'bite' ? 3 : 1.8;
} else if ((st === 'fight' || st === 'broken' || st === 'hookout') && f) {
const rp = f.air
? [f.x, f.y * 0.55, f.z]
: this.camP
? this.refr([f.x, Math.max(f.y, -3.5), f.z])
: [f.x, 0, f.z];
fo = rp;
ny = s.landable ? 0.0 : -0.1;
const d = Math.hypot(f.x, f.z);
tan = clamp(6.0 / Math.max(d, 5), 0.24, 0.56);
if (f.air) {
tan = clamp(3.7 / Math.max(d, 5), 0.17, 0.42);
ny = -0.02;
} else if (s.landable) {
const N = CFG.net;
fo = [lerp(rp[0], N.x, 0.72), 0, lerp(rp[2], N.z, 0.5)];
tan = 0.58;
ny = 0.1;
} else if (f.act?.type === 'rise' && f.y > -1.6) tan *= 0.88;
rate = f.air ? 6 : 3;
} else if (st === 'caught') {
const N = CFG.net;
fo = [N.x * 0.8, 0.5, N.z];
ny = 0.06;
tan = 0.5;
rate = 3;
}
if (this.result) {
const a = Math.atan2(this.pal.L[0], this.pal.L[2]) * 0.8;
fo = [Math.sin(a) * 40, 0, Math.cos(a) * 40];
ny = -0.1;
tan = Math.tan(0.5);
if (this.resT === 0) {
c.focus = fo.slice();
c.ny = ny;
c.tan = tan;
c.nx = 0;
}
}
for (let i = 0; i < 3; i++) c.focus[i] = damp(c.focus[i], fo[i], rate * (i === 1 ? 1.4 : 1), dt);
c.tan = damp(c.tan, tan, f?.air ? 5 : 2.4, dt);
c.ny = damp(c.ny ?? ny, ny, 2.5, dt);
const load = (this.loadS = damp(this.loadS || 0, clamp(s.T / CFG.lineStrength, 0, 1.3), 14, dt));
c.trauma = Math.max(0, c.trauma - rdt * 1.7);
c.kick = damp(c.kick, 0, 5, rdt);
const sh = c.trauma * c.trauma,
T = this.time,
br = Math.sin(T * 0.9) * 0.0022 + Math.sin(T * 0.47) * 0.002;
const jx = (Math.sin(T * 47) + Math.sin(T * 31.3)) * 0.5 * (sh * 0.022 + Math.max(0, load - 0.72) * 0.01),
jy = (Math.sin(T * 53.7) + Math.cos(T * 38.1)) * 0.5 * (sh * 0.026 + Math.max(0, load - 0.72) * 0.012);
const F = c.focus,
d = Math.hypot(F[0], F[2]);
c.nx = damp(c.nx ?? 0, (st === 'fight' ? (f?.air ? 0.3 : 0.2) : st === 'drift' ? 0.1 : 0) * -this.side, 2, dt);
const yaw = Math.atan2(F[0], F[2]) - Math.atan(c.nx * c.tan * asp) + jx;
const tanv = c.tan * (1 - c.kick * 0.13);
const pitch = -Math.atan2(CAM_H - F[1], d) - Math.atan(c.ny * tanv) + jy + br;
this.camP = [0, CAM_H, 0];
this.ty = tanv;
this.tx = tanv * asp;
const cp = Math.cos(pitch),
spn = Math.sin(pitch),
cy = Math.cos(yaw),
sy = Math.sin(yaw);
this.fw = [cp * sy, spn, cp * cy];
this.rt_ = [cy, 0, -sy];
this.up = [-spn * sy, cp, -spn * cy];
this.VP = mat(this.rt_, this.up, this.fw, this.camP, this.tx, this.ty);
this.vmT = Math.tan(0.5236);
this.vmVP = mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], this.vmT * asp, this.vmT, 0.05, 30);
let tgt = null;
const tipW = s.tipPos ? s.tipPos() : { x: 0, y: 6, z: 3 };
if (st === 'casting' || st === 'drift') {
tgt = this.floatPose(s).tie;
} else if (st === 'fight' && f) {
const m = this.mouth(f);
this.mouthP = m;
if (m[1] > 0) tgt = m;
else {
const k = tipW.y / (tipW.y - m[1]);
const e = [lerp(tipW.x, m[0], k), 0, lerp(tipW.z, m[2], k)];
const rf = this.refr([m[0], Math.max(m[1], -9), m[2]]);
tgt = [lerp(rf[0], e[0], 0.5), 0, lerp(rf[2], e[2], 0.5)];
if (s.fightT < 0.4) {
const q = sstep(0.02, 0.4, s.fightT);
tgt = [lerp(rig.x + rig.ox, tgt[0], q), 0, lerp(rig.z + rig.oz, tgt[2], q)];
}
}
}
this.lineTgt = tgt;
let dir = [0, 0, 1],
TV = null;
if (tgt) {
const p = this.proj(tgt),
Z = Math.max(3.4, (this.rod.tipS || this.rod.tip)[2] + 1.5);
TV = [p[0] * this.vmT * asp * Z, p[1] * this.vmT * Z, Z];
dir = this.rod.dirTo(TV, dt);
TV = [clamp(p[0], -3, 3), clamp(p[1], -3, 3)];
}
this.TV = TV;
const rt = { pitch: 0.7, yaw: 0, d: 15 };
let stiff = 90;
if (g.mode === 'title') {
rt.pitch = 0.66;
} else if (st === 'ready') {
{
const p = sstep(0, 1, g.pull || 0);
rt.pitch = lerp(0.72, 1.16, p);
rt.yaw = (g.aim || 0) * 0.16 + p * 0.1 * -this.side;
stiff = 60;
this.back = p;
}
} else if (st === 'casting') {
rt.pitch = 0.46;
stiff = 260;
rt.d = 20;
rt.yaw = (g.aim || 0) * 0.05;
} else if (st === 'drift') {
rt.pitch = 0.6 + (this.strikeA || 0) * 0.62;
stiff = this.strikeA > 0.3 ? 380 : 90;
} else if (st === 'fight') {
rt.pitch = 0.98 + (s.ry > 0 ? s.ry * 0.2 : s.ry * 0.42) - Math.abs(s.rx) * 0.1;
rt.yaw = s.rx * (s.rx * this.side > 0 ? 0.1 : 0.25);
stiff = 130;
if (s.fightT < 0.9) rt.d = 26;
} else rt.pitch = 0.8;
if (st !== 'ready') this.back = damp(this.back || 0, 0, 14, dt);
this.strikeA = Math.max(0, (this.strikeA || 0) - rdt * 2.2);
let ld = st === 'fight' ? Math.pow(load, 0.8) * 0.62 : st === 'drift' ? 0.02 + s.T * 0.05 : 0;
if (this.back > 0.02) {
dir = norm([0.25 * -this.side, 0.55, -0.55]);
ld = 0.1 * this.back;
}
this.rod.update(rt, dir, ld, dt, stiff);
this.reelA += dt * (s.reelV * 5.2 + (st === 'fight' && s.handle ? (s.slipping ? 5 : 1.0) : 0));
this.slipA = (this.slipA || 0) + dt * s.slip * 9;
this.netA = damp(this.netA, (st === 'fight' && s.landable) || st === 'caught' ? 1 : 0, 5, dt);
if (st === 'caught' && !this.result) {
const n = this.netPos(s);
for (let i = 0; i < 3; i++)
this.drop(
n[0] + rr(-0.4, 0.4),
n[1] - rr(0.2, 0.7),
n[2] + rr(-0.35, 0.35),
rr(-0.2, 0.2),
rr(-0.5, 0.2),
rr(-0.2, 0.2),
this.dsize(1.2),
0.9,
);
}
for (const r of this.rip) r.age += dt;
this.rip = this.rip.filter((r) => r.age < (r.k ? r.life : 5.5));
for (const p of this.pts) {
p.t += dt;
if (p.m === 1) {
p.x += p.vx * dt;
p.y += p.vy * dt;
p.z += p.vz * dt;
p.vx *= Math.exp(-1.5 * dt);
p.vy -= 1.6 * dt;
p.vz *= Math.exp(-1.5 * dt);
p.s += dt * 0.35;
if (p.t > p.life) p.dead = 1;
} else if (p.m === 2) {
p.vy -= 9.0 * dt;
const q2 = Math.exp(-0.8 * dt);
p.vx *= q2;
p.vz *= q2;
p.x += p.vx * dt;
p.y += p.vy * dt;
p.z += p.vz * dt;
p.s += dt * 0.1;
if (p.t > p.life || p.y < -0.03) p.dead = 1;
} else {
p.vy -= 9.8 * dt;
const q2 = Math.exp(-0.35 * dt);
p.vx *= q2;
p.vz *= q2;
p.x += p.vx * dt;
p.y += p.vy * dt;
p.z += p.vz * dt;
if (p.y < 0 && p.vy < 0) {
p.dead = 1;
if (p.s > 0.024 && vrng() < 0.22) this.ring(p.x, p.z, 0.16);
}
}
}
if (this.pts.some((p) => p.dead)) this.pts = this.pts.filter((p) => !p.dead);
this.ambT = (this.ambT || 0) - dt;
if (this.ambT < 0) {
this.ambT = rr(0.5, 1.5);
const h = s.hot,
a = rr(0, 6.28),
r = rr(0, h.r * 0.8),
by = st === 'drift' && Math.hypot(h.x + Math.cos(a) * r - rig.x, h.z + Math.sin(a) * r - rig.z) < 2.2;
if (!by)
this.ring(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, rr(0.25, 0.5));
if (vrng() < 0.35 && !by)
for (let i = 0; i < 4; i++)
this.drop(
h.x + Math.cos(a) * r,
0.02,
h.z + Math.sin(a) * r,
rr(-0.4, 0.4),
rr(1, 2),
rr(-0.4, 0.4),
this.dsize(1.2),
0.9,
);
}
this.tideK = damp(
this.tideK,
g.mode === 'play' && !this.result && s.state !== 'fight' ? s.hot.k || 0 : 0,
s.state === 'fight' ? 1 : 3,
rdt,
);
this.fltK = damp(
this.fltK || 0,
st === 'casting' || st === 'drift' ? 1 : 0,
2.5,
rdt,
);
if (this.tideK > 0.02) this.flyBirds(s.hot, dt, st === 'drift' || st === 'casting' ? rig : null);
if (st === 'drift') {
this.wkT = (this.wkT || 0) - dt;
if (this.wkT < 0) {
this.wkT = Math.hypot(rig.ox, rig.oz) > 0.2 ? 0.16 : 1.3;
this.ring(rig.x + rig.ox, rig.z + rig.oz, s.input.hold ? 0.32 : 0.13);
if (s.input.hold) this.wkT = 0.22;
}
}
if (st === 'fight' && f) {
this.wkT = (this.wkT || 0) - dt;
const v = Math.hypot(f.vx, f.vz);
if (this.wkT < 0) {
this.wkT = 0.11;
if (tgt && tgt[1] <= 0 && load > 0.05) this.ring(tgt[0], tgt[2], 0.1 + 0.14 * Math.min(1, v / 3) + load * 0.08);
if (!f.air && f.y > -0.7 && v > 0.5) {
this.ring(f.x + rr(-0.2, 0.2), f.z, (s.landable ? 0.1 : 0.3) * Math.min(1.4, v / 2));
if (f.y > -0.35) {
if (!s.landable) this.foam(f.x, f.z, 0.3 + 0.08 * f.kg, 0.2, 1.8);
for (let i = 0; i < (s.land?.ph === 'bolt' ? 16 : 5); i++)
this.drop(
f.x + rr(-0.2, 0.2),
0.03,
f.z + rr(-0.2, 0.2),
rr(-0.8, 0.8),
rr(0.6, 2.2) * Math.min(1.3, v / 2),
rr(-0.8, 0.8),
this.dsize(1.1),
0.9,
);
}
}
}
if (f.air)
for (let i = 0; i < 3; i++) {
const u = rr(-0.4, 0.4) * this.fScale(f);
this.drop(
f.x + f.hx * u,
f.y + f.hy * u,
f.z + f.hz * u,
f.vx * 0.7 + rr(-1.4, 1.4),
f.vy * 0.6 + rr(-0.6, 0.8),
f.vz * 0.7 + rr(-1.4, 1.4),
this.dsize(1),
0.9,
);
}
if (s.reef > 0 && tgt) {
this.reT = (this.reT || 0) - dt;
if (this.reT < 0) {
this.reT = 0.16;
this.foam(tgt[0] + rr(-0.3, 0.3), tgt[2], 0.45, 0.5, 1.3);
}
}
}
for (const q2 of this.schools) {
q2.a += (dt * q2.v) / q2.r;
q2.ph += dt * 6;
}
{
const R = st === 'fight' ? s.rock : null;
if (R) {
const p = this.refr([R.x, -2.2, R.z]);
this.reefP = [p[0], p[2]];
}
this.reefA = damp(this.reefA || 0, R ? R.a * (0.45 + 0.55 * Math.min(1, s.cov)) : 0, 4, dt);
}
this.danger = damp(
this.danger,
st === 'fight' ? clamp((s.ratio - 0.82) * 2.2, 0, 0.5) + s.strain * 0.6 + this.fury * 0.8 : 0,
10,
rdt,
);
this.fury = Math.max(0, this.fury - rdt * 1.5);
this.white = Math.max(0, this.white - rdt * 3.2);
if (this.result) this.resT += rdt;
}
flyBirds(h, dt, rig) {
if (rig) {
const d = Math.hypot(rig.x, rig.z) || 1,
q = (this.rod.tip[0] > this.proj([rig.x, 0, rig.z])[0] * 2 ? -1 : 1) * (3.5 + 0.16 * d);
this.bTo = [rig.x + (rig.z / d) * q - h.x + (rig.x / d) * 9, rig.z - (rig.x / d) * q - h.z + (rig.z / d) * 9];
}
this.bOff = damp(this.bOff || 0, rig ? 1 : 0, 1.6, dt);
const o = this.bOff,
bx = o * (this.bTo?.[0] || 0),
bz = o * (this.bTo?.[1] || 0);
for (const b of this.birds) {
b.ph += b.v * dt;
if (!rig || b.dive < 0) b.dive -= dt;
if (b.dive < -1.5) b.dive = rr(9, 26);
const q = b.dive < 0 ? Math.sin((-b.dive / 1.5) * Math.PI) : 0,
x = h.x + bx + Math.cos(b.ph) * b.r * (1 - 0.45 * o),
z = h.z + bz + Math.sin(b.ph) * b.r * 0.7,
y = lerp(b.y + 0.35 * Math.sin(b.ph * 1.7), 0.12, q * q);
if (q > 0.97 && !b.hit && this.pal.star < 0.3) {
b.hit = 1;
this.splash(x, z, 0.16);
}
if (!q) b.hit = 0;
b.q = q;
b.fl = (b.fl || b.ph * 5) + dt * (b.dive < 0 ? 15 : 5.5 + 3.5 * Math.sin(b.ph * 2.3));
b.p = [x, y, z];
}
}
drawBirds() {
const gl = this.gl,
k = this.tideK * (1 - sstep(0.05, 0.3, this.pal.star));
if (k < 0.05) return;
const D = this.wing,
V = D.d;
D.nv = D.ni = 0;
const put = (p, n, c) => {
const i = D.nv++ * 10;
V[i] = p[0];
V[i + 1] = p[1];
V[i + 2] = p[2];
V[i + 3] = n[0];
V[i + 4] = n[1];
V[i + 5] = n[2];
V[i + 6] = c[0];
V[i + 7] = c[1];
V[i + 8] = c[2];
V[i + 9] = 0;
};
const W = [0.8, 0.82, 0.84],
G = [0.42, 0.46, 0.5],
K = [0.03, 0.03, 0.035],
bodies = [];
for (const b of this.birds) {
if (!b.p) continue;
const s = Math.sign(b.v),
f = norm([-Math.sin(b.ph) * s, b.dive < 0 ? (b.dive > -0.75 ? -0.9 : 0.5) : 0.04, Math.cos(b.ph) * s * 0.7]),
bank = -0.45 * s,
r0 = norm(cross(f, [0, 1, 0])),
u0 = cross(r0, f),
r = V3.add(V3.mul(r0, Math.cos(bank)), V3.mul(u0, Math.sin(bank))),
u = V3.add(V3.mul(u0, Math.cos(bank)), V3.mul(r0, -Math.sin(bank))),
sc = 0.98 * (0.55 + 0.45 * k),
at = (x, y, z) => V3.add(b.p, V3.mul(V3.add(V3.add(V3.mul(r, x), V3.mul(u, y)), V3.mul(f, z)), sc));
bodies.push(model(r, u, f, b.p, sc * 1.35));
const fl = Math.sin(b.fl),
fold = b.dive < 0 ? 0.55 : 1;
for (const d of [-1, 1]) {
const e = [0.3 * d * fold, 0.1 + 0.13 * fl],
t = [0.66 * d * fold, e[1] - 0.05 + 0.2 * Math.sin(b.fl - 0.7)],
q = D.nv,
n1 = norm(cross(V3.sub(at(e[0], e[1], 0), b.p), f)),
P = [
[0.03 * d, 0.02, 0.1, W],
[0.03 * d, 0.02, -0.09, G],
[e[0], e[1], 0.13, W],
[e[0], e[1], -0.05, G],
[t[0] * 0.8, lerp(e[1], t[1], 0.65), 0.05, G],
[t[0] * 0.76, lerp(e[1], t[1], 0.6), -0.07, K],
[t[0], t[1], -0.09, K],
];
for (const [x, y, z, c] of P) put(at(x, y, z), n1, c);
for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]) D.i[D.ni++] = q + i;
}
}
gl.bindVertexArray(D.v);
gl.bindBuffer(gl.ARRAY_BUFFER, D.b);
gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, D.nv * 10);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, D.e);
gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, D.i, 0, D.ni);
D.n = D.ni;
const ex = { uKind: 0, uGlowK: 0.1, uAlpha: Math.min(1, k * 1.2) };
this.drawObj(D, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), ex);
for (const m of bodies) this.drawObj(this.birdM, m, ex);
}
fScale(f) {
const d = Math.hypot(f.x, f.z);
return (f.len / 100) * lerp(1.6, 1.85, sstep(5, 14, d));
}
floatPose(s) {
const r = s.rig,
drift = s.state === 'drift',
sc = this.floatScale(r),
tl = drift ? 0.1 * Math.sin(this.time * 1.4) + r.dipV * 0.05 : 0.8,
up = norm([tl * 0.5 + s.wind.x * 0.012 - r.tl, 1, -tl * 0.3]),
pos = [r.x + r.ox, (drift ? this.swell(r.x, r.z) + r.dip * 0.85 : r.y) + r.oy, r.z + r.oz],
h = drift ? clamp(-pos[1] / up[1], FLOAT_TIE * sc, FLOAT_TOP * sc) : 0,
tie = V3.add(pos, V3.mul(up, h));
if (drift) tie[1] = Math.max(tie[1], 0);
return { pos, up, sc, tie };
}
floatScale(r) {
return 1.38 * lerp(1, 1.35, sstep(13, 32, Math.hypot(r.x, r.z)));
}
airPose(f) {
const w = Math.sin(f.airT * SHAKE),
y = w * 0.72 * sstep(0, 0.1, f.airT),
c = Math.cos(y),
q = Math.sin(y);
return { w, bend: -w * 2.0, hd: [f.hx * c + f.hz * q, f.hy, f.hz * c - f.hx * q] };
}
mouth(f) {
const sc = this.fScale(f),
k = 0.49 * sc;
let h = [f.hx, f.hy, f.hz],
o = [0, 0, 0];
if (f.air) {
const a = this.airPose(f);
h = a.hd;
o = V3.mul(norm(cross(norm(h), [0, 1, 0])), a.bend * 0.0635 * sc);
}
return [f.x + h[0] * k + o[0], f.y + h[1] * k + o[1], f.z + h[2] * k + o[2]];
}
caughtPose(s) {
const f = s.fish,
n = this.netPos(s),
t = s.endT || 0,
m = sstep(0, 0.22, t),
k = Math.exp(-t * 1.5);
return {
id: f.sp.id,
p: [lerp(f.x, n[0], m), lerp(f.y, n[1] - 0.24, m), lerp(f.z, n[2], m)],
h: norm([lerp(f.hx, 0.96 * this.side, m), lerp(f.hy, -0.1, m), lerp(f.hz, 0.25, m)]),
roll: lerp(f.roll, -0.9, m) + 0.25 * k * Math.sin(this.time * 15),
sc: lerp(this.fScale(f), Math.min(this.fScale(f), 1.02), m),
amp: 0.25 + 0.7 * k,
bend: 1.1 * m + 0.7 * k * Math.sin(this.time * 13),
};
}
light() {
const p = this.pal;
const lamp = p.night || p.star > 0.1 ? Math.pow(Math.max(0, Math.sin(this.time * 1.05)), 14) * 1.2 + 0.05 : 0;
return {
uZen: p.zen,
uHor: p.hor,
uGlow: p.glow,
uSunC: p.sun,
uDeep: p.deep,
uCloudL: p.cl,
uCloudD: p.cd,
uL: p.L,
uTime: this.time,
uStar: p.star,
uSunVis: p.vis,
uNight: p.night,
uLamp: lamp,
uNoise: [this.noise, 0],
uCam: this.camP,
};
}
lookOf(id) {
const L = LOOKS[id];
return {
cBack: L.back,
uIris: L.iris,
uHinge: [L.mouth[1], L.mouth[2], L.mouth[3]],
uGill: L.hd,
...this.skinOf(id),
};
}
drawFish(id, pos, hd, roll, scale, phase, amp, bend, gape, under, ex = {}) {
const gl = this.gl,
P = this.P.fish;
const ax = norm(hd);
let az = norm(cross(ax, [0, 1, 0]));
let ay = cross(az, ax);
const c = Math.cos(roll),
s = Math.sin(roll);
const ay2 = V3.add(V3.mul(ay, c), V3.mul(az, s));
az = V3.add(V3.mul(az, c), V3.mul(ay, -s));
ay = ay2;
gl.useProgram(P.p);
this.set(P, {
...this.light(),
uVP: this.VP,
uPos: pos,
uAx: ax,
uAy: ay,
uAz: az,
uScale: scale,
uPhase: phase,
uAmp: amp,
uBend: bend,
uGape: gape,
uUnderPass: under ? 1 : 0,
uWet: 1,
uResult: 0,
uFill: 0.12,
...this.lookOf(id),
...ex,
});
const m = this.mesh(id);
gl.bindVertexArray(m.v);
gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
}
stencil(id, w, h) {
const gl = this.gl,
t = this.rt(w, h, { depth: true, ldr: true }),
L = LOOKS[id],
px = new Uint8Array(w * h * 4),
keep = this.VP,
half = 0.52,
up = L.dorsal.reduce((m, d) => Math.max(m, Math.max(...L.top) + Math.max(...d.h) * 0.8), 0),
dn = Math.min(...L.bot) - Math.max(...L.anal.h) * 0.6;
this.ready(id);
gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
gl.viewport(0, 0, w, h);
gl.clearColor(0, 0, 0, 0);
gl.depthMask(true);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.enable(gl.DEPTH_TEST);
gl.disable(gl.BLEND);
this.VP = new Float32Array([1 / half, 0, 0, 0, 0, w / h / half, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 1]);
this.drawFish(id, [0, -(up + dn) / 2, 0], [-1, 0, 0], 0, 1, 0, 0, 0, 0.1, false, { uResult: 2, uCam: [0, 0, -6] });
this.VP = keep;
gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
gl.deleteTexture(t.t);
gl.deleteRenderbuffer(t.d);
gl.deleteFramebuffer(t.f);
return px;
}
drawObj(m, M, ex = {}) {
const gl = this.gl,
P = this.P.obj;
gl.useProgram(P.p);
this.set(P, {
...this.light(),
uVP: this.VP,
uM: M,
uV2W: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
uKind: 0,
uGlowK: 0,
uClip: 0,
uAlpha: 1,
...ex,
});
gl.bindVertexArray(m.v);
gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
}
inst_(I, P, ex) {
const gl = this.gl;
gl.useProgram(P.p);
this.set(P, ex);
gl.bindVertexArray(I.v);
gl.bindBuffer(gl.ARRAY_BUFFER, I.b);
gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.d, 0, I.n * 8);
gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, I.n);
}
tubeD(pts, dirs, rad, col, seg) {
const D = this.dyn,
b = D.nv,
n = pts.length;
let up = [0.1, 0.9, -0.4];
for (let i = 0; i < n; i++) {
const t = dirs[i],
s = norm(cross(t, up)),
u = cross(s, t);
up = u;
const r = rad(i),
c = col(i),
p = pts[i];
for (let j = 0; j <= seg; j++) {
const a = (j / seg) * 6.28319,
ca = Math.cos(a),
sa = Math.sin(a),
k = D.nv * 10,
d = D.d;
const x = s[0] * ca + u[0] * sa,
y = s[1] * ca + u[1] * sa,
z = s[2] * ca + u[2] * sa;
d[k] = p[0] + x * r;
d[k + 1] = p[1] + y * r;
d[k + 2] = p[2] + z * r;
d[k + 3] = x;
d[k + 4] = y;
d[k + 5] = z;
d[k + 6] = c[0];
d[k + 7] = c[1];
d[k + 8] = c[2];
d[k + 9] = c[3];
D.nv++;
}
}
for (let i = 0; i < n - 1; i++)
for (let j = 0; j < seg; j++) {
const q = b + i * (seg + 1) + j,
I = D.i;
I[D.ni++] = q;
I[D.ni++] = q + 1;
I[D.ni++] = q + seg + 1;
I[D.ni++] = q + 1;
I[D.ni++] = q + seg + 2;
I[D.ni++] = q + seg + 1;
}
}
polyline(pts, wpx, alpha, projFn) {
const B = this.lineB,
W = this.css[0],
H = this.css[1],
q = pts.map(projFn),
n = q.length;
const st = B.n;
const put = (x, y, s, a) => {
const k = B.n * 6;
if (k + 6 > B.d.length) return;
B.d[k] = x;
B.d[k + 1] = y;
B.d[k + 2] = 0;
B.d[k + 3] = 1;
B.d[k + 4] = s;
B.d[k + 5] = a;
B.n++;
};
for (let i = 0; i < n; i++) {
const a = q[Math.max(0, i - 1)],
b = q[Math.min(n - 1, i + 1)];
let dx = (b[0] - a[0]) * W,
dy = (b[1] - a[1]) * H;
const m = Math.hypot(dx, dy) || 1;
dx /= m;
dy /= m;
const w = Math.max(typeof wpx === 'function' ? wpx(i / (n - 1)) : wpx, (0.72 * W) / this.sw),
al = typeof alpha === 'function' ? alpha(i / (n - 1)) : alpha,
ox = (-dy * w * 2) / W,
oy = (dx * w * 2) / H;
if (i === 0 && st > 0) (put(q[i][0] + ox, q[i][1] + oy, 1, 0), 0);
put(q[i][0] + ox, q[i][1] + oy, 1, al);
put(q[i][0] - ox, q[i][1] - oy, -1, al);
}
return [st, B.n - st];
}
flushLines(list) {
const gl = this.gl,
B = this.lineB,
P = this.P.line;
if (!list.length) return;
gl.useProgram(P.p);
gl.bindVertexArray(B.vao);
gl.bindBuffer(gl.ARRAY_BUFFER, B.b);
gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.d, 0, B.n * 6);
for (const [r, c] of list) {
this.set(P, { uCol: c });
gl.drawArrays(gl.TRIANGLE_STRIP, r[0], r[1]);
}
B.n = 0;
}
render(g) {
const gl = this.gl,
s = g.sim,
L = this.light(),
st = s.state,
f = s.fish,
asp = this.css[0] / this.css[1],
[sw, sh] = [this.sw, this.sh],
res = this.result;
gl.disable(gl.CULL_FACE);
gl.depthFunc(gl.LEQUAL);
if (!res) for (const q of this.schools) this.ready(q.id);
const main = res?.sp || f?.sp.id;
if (main) {
this.ready(main);
this.fine(main);
this.fineStep(!!res);
}
const target = this.ms ? this.ms.f : this.scene.f;
const lo = res && this.resT > 0.5 ? 0.42 : 1;
gl.bindFramebuffer(gl.FRAMEBUFFER, this.under.f);
gl.viewport(0, 0, this.under.w, this.under.h);
gl.clearColor(0, 0, 0, 0);
gl.depthMask(true);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
if (!res) {
if (this.reefA > 0.02 && this.reefP) {
const P = this.reefP,
a = this.reefA;
gl.disable(gl.DEPTH_TEST);
this.drawObj(this.reefM, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [P[0], -0.45, P[1]], 1.25 + 0.035 * P[1]), {
uAlpha: 0.8 * a,
uGlowK: 0,
});
gl.enable(gl.DEPTH_TEST);
}
const h = s.hot;
for (const q of this.schools) {
const x = h.x + Math.cos(q.a) * q.r,
z = h.z + Math.sin(q.a) * q.r,
sg = Math.sign(q.v);
this.drawFish(
q.id,
[x, q.y, z],
[-Math.sin(q.a) * sg, 0, Math.cos(q.a) * sg],
0,
q.s,
q.ph,
0.7,
-sg * 0.25,
0,
true,
);
}
if (f && st === 'caught') {
const q = this.caughtPose(s);
if (q.p[1] < 0.3)
this.drawFish(q.id, q.p, q.h, q.roll, q.sc, this.time * 24, q.amp, q.bend, 0.5, true, { uFill: 0.55 });
}
if (f && f.y < 0.4 && st !== 'caught')
this.drawFish(
f.sp.id,
[f.x, f.y, f.z],
[f.hx, f.hy, f.hz],
f.roll,
this.fScale(f),
f.phase,
0.35 + 0.9 * (f.eff || 0),
f.bend,
f.gape,
true,
);
if (st === 'fight' && this.mouthP && this.mouthP[1] < 0 && this.lineTgt) {
gl.disable(gl.DEPTH_TEST);
const m = this.mouthP,
e = this.lineTgt,
pp = [];
for (let i = 0; i <= 8; i++) pp.push(V3.mix(e, m, i / 8));
const r = this.polyline(
pp,
0.9,
(t) => 0.55 * (1 - t * 0.6),
(p) => this.proj(this.refr(p)),
);
this.flushLines([[r, [0.55, 0.75, 0.55, 0.7]]]);
gl.enable(gl.DEPTH_TEST);
}
if ((s.landable && st === 'fight') || this.netA > 0.05) this.drawNet(s, true);
}
gl.bindFramebuffer(gl.FRAMEBUFFER, this.ripT.f);
gl.viewport(0, 0, sw, sh);
gl.clearColor(0, 0, 0, 0);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.disable(gl.DEPTH_TEST);
gl.blendFunc(gl.ONE, gl.ONE);
const I = this.ripI;
I.n = 0;
for (const r of this.rip) {
if (r.age < 0 || I.n >= I.max) continue;
const k = I.n * 8;
I.d[k] = r.x;
I.d[k + 1] = r.z;
I.d[k + 2] = r.k ? r.R * 1.5 : 0.92 * r.age + 0.4;
I.d[k + 3] = r.age;
I.d[k + 4] = r.amp * (r.k ? 1 - r.age / r.life : 1);
I.d[k + 5] = r.k;
I.d[k + 6] = r.R;
I.d[k + 7] = 0;
I.n++;
}
if (I.n) this.inst_(I, this.P.rip, { uVP: this.VP, uNoise: [this.noise, 0] });
const vw = Math.round(sw * lo),
vh = Math.round(sh * lo);
gl.bindFramebuffer(gl.FRAMEBUFFER, target);
gl.viewport(0, 0, vw, vh);
gl.disable(gl.BLEND);
gl.clear(gl.DEPTH_BUFFER_BIT);
gl.useProgram(this.P.sea.p);
this.set(this.P.sea, {
...L,
uRt: this.rt_,
uUp: this.up,
uFw: this.fw,
uTan: [this.tx, this.ty],
uPx: (2 * this.ty) / vh,
uChop: this.chop,
uSwell: this.sw_,
uWave: [this.wave, 1],
uUnder: [this.under.t, 2],
uRip: [this.ripT.t, 3],
uScr0: this.scr.slice(0, 4),
uScr1: this.scr.slice(4, 8),
uFlash: 0,
uHot: [s.hot.x, s.hot.z, s.hot.r + 1.2, this.tideK],
uFlt: [s.rig.x + s.rig.ox, s.rig.z + s.rig.oz, this.fltK || 0],
});
gl.bindVertexArray(this.quad);
gl.drawArrays(gl.TRIANGLES, 0, 3);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
this.drawObj(this.rock, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), { uKind: 1 });
if (!res) this.renderAction(g, asp);
if (this.ms) {
gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f);
gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
gl.blitFramebuffer(0, 0, sw, sh, 0, 0, sw, sh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
}
if (res) this.renderResult(asp, lo);
this.post();
}
netPos(s) {
const N = CFG.net,
t = s.state === 'caught' ? 0.42 + (s.endT || 0) : s.netT >= 0 ? s.netT : -1;
const dip = t >= 0 ? -0.42 * Math.sin(clamp(t / 0.3, 0, 1) * 3.1416) : 0,
up = t >= 0 ? sstep(0.26, 1.15, t) : 0;
return [N.x * (1 - 0.18 * up), lerp(-1.7, -0.1, this.netA) + dip + up * 1.45, N.z - 0.55 * up, up];
}
drawNet(s, under) {
const n = this.netPos(s),
M = model([1, 0, 0], [0, 1, 0], [0, 0, 1], n, 1.12),
m = this.netMs[-this.side];
if (under) this.drawObj(m, M, { uClip: -1, uAlpha: 0.9, uGlowK: 0.3 });
else this.drawObj(m, M, { uClip: 1, uGlowK: 0.1 });
}
renderAction(g, asp) {
const gl = this.gl,
s = g.sim,
st = s.state,
f = s.fish,
night = this.pal.star;
if (st === 'drift' || st === 'casting') {
const { pos, up, sc } = this.floatPose(s),
ux = norm(cross(up, [0, 0, 1])),
uz = cross(ux, up);
this.drawObj(this.float, model(ux, up, uz, pos, sc), {
uClip: st === 'drift' ? 1 : 0,
uGlowK: 0.42 + night * 2.1,
});
}
if (f && st !== 'caught' && f.y > -0.6) {
let hd = [f.hx, f.hy, f.hz],
bend = f.bend,
amp = 0.35 + 0.9 * (f.eff || 0),
ph = f.phase,
roll = f.roll;
if (f.air) {
const a = this.airPose(f);
hd = a.hd;
bend = a.bend;
amp = 0.4;
ph = this.time * 22;
roll += 0.35 * a.w;
}
this.drawFish(f.sp.id, [f.x, f.y, f.z], hd, roll, this.fScale(f), ph, amp, bend, f.gape, false, {
uFill: f.air ? lerp(0.85, 0.45, clamp(this.pal.L[1] * 1.6, 0, 1) * this.pal.vis) : 0.3,
});
}
if (f && st === 'caught') {
const q = this.caughtPose(s);
this.drawFish(q.id, q.p, q.h, q.roll, q.sc, this.time * 24, q.amp, q.bend, 0.5, false, { uFill: 0.55 });
}
if (this.netA > 0.05) this.drawNet(s, false);
this.drawBirds();
const Q = this.ptI;
Q.n = 0;
for (const p of this.pts) {
const k = Q.n * 8,
d = Q.d;
d[k] = p.x;
d[k + 1] = p.y;
d[k + 2] = p.z;
d[k + 3] = p.s / this.ty;
d[k + 4] = p.vx;
d[k + 5] = p.vy;
d[k + 6] = p.vz;
d[k + 7] = p.m === 2 ? 2 + 0.98 * (1 - p.t / p.life) : p.m ? 1 + p.a * (1 - p.t / p.life) * 0.98 : p.a * 0.98;
if (++Q.n >= Q.max) break;
}
gl.depthMask(false);
if (Q.n) this.inst_(Q, this.P.pt, { ...this.light(), uVP: this.VP, uAsp: [asp, 1.1 / this.css[1]] });
if (st === 'ready' && g.pull > 0.02) this.drawAim(g);
gl.depthMask(true);
gl.clear(gl.DEPTH_BUFFER_BIT);
this.drawTackle(g, asp);
}
drawAim(g) {
const p = clamp(g.pull, 0, 1),
d = 9 + 25 * p,
{ x, z } = g.sim.landing(p, g.aim),
L = [];
const R = 0.9 + d * 0.035;
for (const [r, w, al] of [
[R, 1.6, 0.95],
[R * 0.45, 1.1, 0.6],
]) {
const q = [];
for (let i = 0; i <= 40; i++) {
const t = (i / 40) * 6.2832;
q.push([x + Math.cos(t) * r, 0, z + Math.sin(t) * r]);
}
L.push([
this.polyline(q, w, al, (v) => this.proj(v)),
g.sim.inTide(x, z) ? [1, 0.8, 0.32, 1] : [1, 0.93, 0.8, 1],
]);
}
const arc = [];
for (let i = 0; i <= 26; i++) {
const t = i / 26;
arc.push([x * t, 5.0 * (1 - t) + 4 * t * (1 - t) * (1.6 + d * 0.1), 2.8 + (z - 2.8) * t]);
}
L.push([
this.polyline(
arc.slice(3),
1.2,
(t) => 0.05 + 0.5 * t,
(v) => this.proj(v),
),
[1, 0.93, 0.8, 1],
]);
this.gl.disable(this.gl.DEPTH_TEST);
this.flushLines(L);
this.gl.enable(this.gl.DEPTH_TEST);
}
drawTackle(g, asp) {
const gl = this.gl,
s = g.sim,
st = s.state,
R = this.rod,
D = this.dyn;
D.nv = 0;
D.ni = 0;
const V2W = new Float32Array([...this.rt_, ...this.up, ...this.fw]),
pxz = (2 * this.vmT) / this.css[1];
const carbon = [0.022, 0.024, 0.03, 0.55],
wrap = [0.42, 0.045, 0.03, 0.5],
gold = [0.75, 0.5, 0.18, 0.9],
cork = [0.33, 0.2, 0.1, 0.05],
n = R.n;
const rad = (x) => {
const s2 = x / n;
const r = s2 < 0.1 ? 0.015 : s2 < 0.105 ? 0.0135 : 0.0088 * Math.pow(1 - s2, 1.05) + 0.0011;
return Math.max(r, 0.62 * pxz * R.pts[Math.round(x)][2]);
};
const P = [],
T = [],
C = [],
Rr = [];
for (let i = 0; i <= n; i++) {
P.push(R.pts[i]);
T.push(R.dirs[i]);
C.push(i <= 3 ? cork : i === 4 ? gold : carbon);
Rr.push(rad(i));
}
this.tubeD(
P,
T,
(i) => Rr[i],
(i) => C[i],
9,
);
const und = (d) => {
const sx = norm(cross([0, 1, 0], d));
const u = V3.mul(cross(d, sx), -1);
const a = -this.side * 0.95,
c = Math.cos(a),
q = Math.sin(a);
return norm(V3.add(V3.mul(u, c), V3.mul(sx, -q * -1)));
};
const gp = [];
GUIDES.forEach((t, i) => {
const p = R.at(t),
d = R.dirAt(t),
u = und(d),
rg = lerp(0.019, 0.0045, Math.pow(i / (GUIDES.length - 1), 0.6)),
r0 = rad(t * n);
const c = V3.add(p, V3.mul(u, rg + r0 + 0.003));
gp.push(c);
const ax = u,
bx = norm(cross(d, u));
const ring = [],
rd = [];
for (let k = 0; k <= 12; k++) {
const a = (k / 12) * 6.2832;
ring.push(V3.add(c, V3.add(V3.mul(ax, Math.cos(a) * rg), V3.mul(bx, Math.sin(a) * rg))));
rd.push(norm(V3.add(V3.mul(ax, -Math.sin(a)), V3.mul(bx, Math.cos(a)))));
}
const th = Math.max(0.0013, 0.42 * pxz * p[2]);
this.tubeD(
ring,
rd,
() => th,
() => [0.5, 0.52, 0.55, 1],
5,
);
const w0 = R.at(Math.max(0, t - 0.01)),
w1 = R.at(Math.min(1, t + 0.01));
this.tubeD(
[w0, w1],
[d, d],
() => r0 * 1.22,
() => wrap,
8,
);
});
gl.bindVertexArray(D.v);
gl.bindBuffer(gl.ARRAY_BUFFER, D.b);
gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.d, 0, D.nv * 10);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, D.e);
gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, D.i, 0, D.ni);
D.n = D.ni;
const ex = { uVP: this.vmVP, uKind: 2, uV2W: V2W, uCam: [0, 0, 0] };
this.drawObj(D, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), ex);
const rs = 0.165,
d = R.dirAt(rs),
y = und(d),
x = cross(y, d),
o = V3.add(R.at(rs), V3.mul(y, 0.01)),
k = 1.42,
loc = (v) => V3.add(o, V3.add(V3.add(V3.mul(x, v[0] * k), V3.mul(y, v[1] * k)), V3.mul(d, v[2] * k)));
this.drawObj(this.reel.body, model(x, y, d, o, k), ex);
const ra = this.reelA * 5.1,
c = Math.cos(ra),
q = Math.sin(ra);
this.drawObj(
this.reel.rotor,
model(V3.add(V3.mul(x, c), V3.mul(y, q)), V3.add(V3.mul(y, c), V3.mul(x, -q)), d, loc([0, 0.078, 0.01]), k),
ex,
);
const sc = Math.cos(this.slipA || 0),
sq = Math.sin(this.slipA || 0),
osc = 0.006 * Math.sin(this.reelA * 0.9);
this.drawObj(
this.reel.spool,
model(
V3.add(V3.mul(x, sc), V3.mul(y, sq)),
V3.add(V3.mul(y, sc), V3.mul(x, -sq)),
d,
loc([0, 0.078, 0.01 + osc]),
k,
),
ex,
);
const ha = this.reelA,
hc = Math.cos(ha),
hs = Math.sin(ha),
hx = V3.mul(x, -this.side);
this.drawObj(
this.reel.handle,
model(hx, V3.add(V3.mul(y, hc), V3.mul(d, hs)), V3.add(V3.mul(d, hc), V3.mul(y, -hs)), loc([0, 0.08, -0.012]), k),
ex,
);
gl.disable(gl.DEPTH_TEST);
const pv = (p) => [p[0] / (p[2] * this.vmT * asp), p[1] / (p[2] * this.vmT)];
const col = [0.8, 0.9, 0.42],
lum = 0.45 + 0.75 * dot(this.pal.hor, [0.3, 0.5, 0.2]) + 0.1 * this.pal.vis * dot(this.pal.sun, [0.3, 0.5, 0.2]),
hot = this.danger,
cc = V3.mul(V3.mix(col, [1, 0.3, 0.16], clamp(hot * 1.5, 0, 0.9)), lum),
Ls = [];
const bright = clamp(
dot(this.pal.hor, [0.3, 0.5, 0.2]) * 0.9 + 0.12 * this.pal.vis * dot(this.pal.sun, [0.3, 0.5, 0.2]) - 0.1,
0,
0.85,
),
shade = [0.01, 0.022, 0.03, bright];
const sp0 = loc([0, 0.046, 0.06]);
{
const rp = [];
for (let i = Math.floor(n * 0.45); i <= n; i++) rp.push(R.pts[i]);
Ls.push([this.polyline(rp, (t) => 2.4 - 0.9 * t, 0.9, pv), [0.012, 0.016, 0.022, 0.35 + 0.65 * bright]]);
}
Ls.push([this.polyline([sp0, ...gp], 2.0, 0.45, pv), shade]);
Ls.push([this.polyline([sp0, ...gp], 0.75, 0.75, pv), [...cc, 1]]);
const tip = gp[gp.length - 1];
const T0 = s.T,
load = this.loadS;
this.vib = damp(this.vib, st === 'fight' ? clamp((load - 0.55) * 2.4, 0, 1) : 0, 8, 1 / 60);
if (this.TV) {
const W = this.css[0] / 2,
H2 = this.css[1] / 2,
a = pv(tip),
E = this.TV,
N = 34,
base = [];
const dx = (E[0] - a[0]) * W,
dy = (E[1] - a[1]) * H2,
m = Math.hypot(dx, dy) || 1,
cx = dx / m,
cy = dy / m,
sk = (st === 'casting' ? 0.1 : st === 'drift' ? 0.1 : 0.3 * Math.exp(-T0 * 3.2)) * m;
const gx = cy * cx,
gy = -1 + cy * cy,
wb = sk * 0.35 * Math.sin(this.time * 0.9) + sk * 0.3;
for (let i = 0; i <= N; i++) {
const t = i / N,
k2 = 4 * t * (1 - t);
base.push([
lerp(a[0], E[0], t) + ((gx * sk + wb * -cy) * k2) / W,
lerp(a[1], E[1], t) + ((gy * sk + wb * cx) * k2) / H2,
]);
}
const id = (p) => p;
const fk = st === 'drift' ? sstep(12, 30, Math.hypot(s.rig.x, s.rig.z)) : 0,
fd = (t) => 1 - 0.75 * fk * sstep(0.72, 0.97, t);
const far = (t) => (1.05 - 0.3 * t) * (1 - 0.35 * fk * t),
vb = this.vib;
let pp = base;
if (vb > 0.02) {
const am = vb * Math.min(3.0, m * 0.018),
T9 = this.time;
pp = base.map((p, i) => {
const t = i / N,
w =
(Math.sin(Math.PI * 5 * t) * Math.sin(T9 * 91) +
0.7 * Math.sin(Math.PI * 8 * t) * Math.sin(T9 * 127 + 1)) *
am *
Math.sin(Math.PI * t);
return [p[0] - (cy * w) / W, p[1] + (cx * w) / H2];
});
}
Ls.unshift([
this.polyline(
pp,
(t) => (2.5 - 0.5 * t) * (1 - 0.5 * fk * t),
(t) => 0.62 * fd(t),
id,
),
shade,
]);
Ls.push([this.polyline(pp, far, (t) => 0.95 * fd(t), id), [...cc, 1]]);
}
this.flushLines(Ls);
gl.enable(gl.DEPTH_TEST);
}
blurChain(src, th) {
const gl = this.gl;
gl.disable(gl.BLEND);
gl.disable(gl.DEPTH_TEST);
gl.bindVertexArray(this.quad);
const pass = (P, dst, u) => {
gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
gl.viewport(0, 0, dst.w, dst.h);
gl.useProgram(P.p);
this.set(P, u);
gl.drawArrays(gl.TRIANGLES, 0, 3);
};
const { b1, b1b, b2, b2b } = this;
pass(this.P.down, b1, { uT: [src, 0], uTx: [1 / this.sw, 1 / this.sh], uTh: th });
pass(this.P.blur, b1b, { uT: [b1.t, 0], uD: [1 / b1.w, 0] });
pass(this.P.blur, b1, { uT: [b1b.t, 0], uD: [0, 1 / b1.h] });
pass(this.P.down, b2, { uT: [b1.t, 0], uTx: [0.5 / b1.w, 0.5 / b1.h], uTh: 0 });
for (let i = 0; i < (th ? 2 : 3); i++) {
const r = 1 + i * 1.6;
pass(this.P.blur, b2b, { uT: [b2.t, 0], uD: [r / b2.w, 0] });
pass(this.P.blur, b2, { uT: [b2b.t, 0], uD: [0, r / b2.h] });
}
}
renderResult(asp, lo) {
const gl = this.gl,
r = this.result,
t = this.resT;
if (lo === 1) {
this.blurChain(this.scene.t, 0);
} else {
gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene.f);
gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.b1.f);
gl.disable(gl.BLEND);
gl.useProgram(this.P.down.p);
gl.bindFramebuffer(gl.FRAMEBUFFER, this.b1.f);
this.blurSub(lo);
}
const tg = this.ms ? this.ms.f : this.scene.f;
gl.bindFramebuffer(gl.FRAMEBUFFER, tg);
gl.viewport(0, 0, this.sw, this.sh);
gl.disable(gl.BLEND);
gl.disable(gl.DEPTH_TEST);
gl.clear(gl.DEPTH_BUFFER_BIT);
gl.useProgram(this.P.copy.p);
this.set(this.P.copy, { uT: [this.b2.t, 0], uK: 0.62 });
gl.bindVertexArray(this.quad);
gl.drawArrays(gl.TRIANGLES, 0, 3);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
const tf = 0.24,
VP = mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], tf * asp, tf, 0.1, 30);
const L = LOOKS[r.sp],
hgt = Math.max(...L.top) - Math.min(...L.bot);
const inT = 1 - Math.pow(1 - clamp(t / 0.75, 0, 1), 3),
Z = 6,
half = tf * Z;
const ang = 1.02 + 0.03 * Math.sin(t * 0.9),
wide = Math.cos(ang) + hgt * 1.25 * Math.sin(ang);
const size = Math.min((2 * half * asp * 0.94) / wide, half * 1.08) * lerp(0.8, 1, clamp((r.len - 15) / 45, 0, 1));
const y = 0.4 * half + (1 - inT) * -2.6 * half,
wob = Math.exp(-t * 1.3) * Math.sin(t * 11) * 0.16,
yr = 0.34 * Math.sin(t * 0.55 + 0.4) + wob * 1.4;
const h = norm([Math.cos(ang) * Math.cos(yr), Math.sin(ang), Math.cos(ang) * Math.sin(yr)]);
const flap = Math.exp(-(((t % 4.6) - 2.6) ** 2) * 14) * (t < 14 ? 1 : 0.35) + Math.exp(-t * 1.1);
const pos = [0.02 * half, y, Z];
const ax = h;
let az = norm([Math.sin(yr) * 0.9, 0.05, -1]);
az = norm(V3.add(az, V3.mul(ax, -dot(az, ax))));
const ay = cross(ax, az);
const sg = ay[0] < 0 ? 1 : 1;
const P = this.P.fish;
gl.useProgram(P.p);
const up2 = V3.mul(ay, sg);
this.resPos = { pos, h, size, up: up2 };
const ph = t * 20,
amp = 0.1 + flap * 0.75,
bend = 0.35 * Math.sin(t * 0.8) + flap * 0.8 * Math.sin(t * 13),
gape = 0.3 + 0.3 * Math.sin(t * 1.9);
this.set(P, {
...this.light(),
uVP: VP,
uCam: [0, 0, 0],
uPos: pos,
uAx: ax,
uAy: up2,
uAz: V3.mul(az, 1),
uScale: size,
uPhase: ph,
uAmp: amp,
uBend: bend,
uGape: gape,
uUnderPass: 0,
uWet: 1.15,
uResult: 1,
...this.lookOf(r.sp),
});
const m = this.mesh(r.sp);
gl.bindVertexArray(m.v);
gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
this.drip = this.drip || [];
if (t < 9 && vrng() < (t < 1.2 ? 1.6 : 0.35)) {
const u = rr(-0.42, 0.4),
q = V3.add(
pos,
V3.add(V3.mul(ax, u * size), V3.mul(up2, -hgt * 0.42 * size * (0.4 + 0.6 * Math.cos(u * 2.4)))),
);
this.drip.push({ p: q, v: [rr(-0.15, 0.15), rr(-0.2, 0.3), 0], s: rr(0.008, 0.02) });
}
const Q = this.ptI;
Q.n = 0;
for (const p of this.drip) {
p.v[1] -= 5 * this.rdt;
p.p = V3.add(p.p, V3.mul(p.v, this.rdt));
const k = Q.n * 8,
e = Q.d;
e[k] = p.p[0];
e[k + 1] = p.p[1];
e[k + 2] = p.p[2] - 0.3;
e[k + 3] = p.s / tf;
e[k + 4] = p.v[0];
e[k + 5] = p.v[1];
e[k + 6] = 0;
e[k + 7] = 0.95;
if (++Q.n >= 200) break;
}
this.drip = this.drip.filter((p) => p.p[1] > -half * 1.2);
gl.depthMask(false);
if (Q.n) this.inst_(Q, this.P.pt, { ...this.light(), uVP: VP, uAsp: [asp, 1 / this.css[1]] });
gl.depthMask(true);
gl.disable(gl.DEPTH_TEST);
const mu = 0.016,
mz = (0.01 + 0.115 * mu * mu) * amp * Math.sin(ph - mu * 5.6) + bend * (mu - 0.32) ** 2 * 0.62,
mp = profile(r.sp, mu),
my = lerp(mp.b, mp.t, 0.42);
const mo = V3.add(
pos,
V3.add(V3.add(V3.mul(ax, (0.5 - mu) * size), V3.mul(up2, my * size)), V3.mul(az, mz * size)),
);
this.resMouth = mo;
const tp = [mo[0] + 0.1, half * 1.2, Z];
const r1 = this.polyline([mo, V3.mix(mo, tp, 0.5), tp], 0.9, 0.8, (p) => [
p[0] / (p[2] * tf * asp),
p[1] / (p[2] * tf),
]);
this.flushLines([[r1, [0.85, 0.92, 0.7, 0.8]]]);
if (this.ms) {
gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f);
gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
gl.blitFramebuffer(0, 0, this.sw, this.sh, 0, 0, this.sw, this.sh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
}
}
blurSub(lo) {
const gl = this.gl,
{ b1, b1b, b2, b2b } = this;
gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene.f);
gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b1.f);
gl.blitFramebuffer(
0,
0,
Math.round(this.sw * lo),
Math.round(this.sh * lo),
0,
0,
b1.w,
b1.h,
gl.COLOR_BUFFER_BIT,
gl.LINEAR,
);
gl.disable(gl.DEPTH_TEST);
gl.bindVertexArray(this.quad);
const pass = (P, dst, u) => {
gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
gl.viewport(0, 0, dst.w, dst.h);
gl.useProgram(P.p);
this.set(P, u);
gl.drawArrays(gl.TRIANGLES, 0, 3);
};
pass(this.P.blur, b1b, { uT: [b1.t, 0], uD: [1.4 / b1.w, 0] });
pass(this.P.blur, b1, { uT: [b1b.t, 0], uD: [0, 1.4 / b1.h] });
pass(this.P.down, b2, { uT: [b1.t, 0], uTx: [0.5 / b1.w, 0.5 / b1.h], uTh: 0 });
for (let i = 0; i < 1; i++) {
pass(this.P.blur, b2b, { uT: [b2.t, 0], uD: [1 / b2.w, 0] });
pass(this.P.blur, b2, { uT: [b2b.t, 0], uD: [0, 1 / b2.h] });
}
}
post() {
const gl = this.gl;
this.blurChain(this.scene.t, this.pal.night ? 0.55 : 1.25);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.viewport(0, 0, this.cv.width, this.cv.height);
gl.useProgram(this.P.post.p);
this.set(this.P.post, {
uT: [this.scene.t, 0],
uB1: [this.b1.t, 1],
uB2: [this.b2.t, 2],
uExp: this.result ? lerp(this.pal.expo, 1.05, 0.7) : this.pal.expo,
uBloom: 0.34,
uDanger: this.danger,
uSeedT: (this.time * 60) % 97,
uWhite: this.white,
uSat: 1.1,
uShake: [0, 0],
});
gl.bindVertexArray(this.quad);
gl.drawArrays(gl.TRIANGLES, 0, 3);
}
}
const $ = (id) => document.getElementById(id);
class Html {
constructor(s) {
this.s = s;
}
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const str = (v) =>
v instanceof Html
? v.s
: Array.isArray(v)
? v.map(str).join('')
: v == null || v === false
? ''
: String(v).replace(/[&<>"']/g, (c) => ESC[c]);
const html = (parts, ...vals) => new Html(parts.reduce((a, s, i) => a + str(vals[i - 1]) + s));
const fixed = (s) => new Html(s);
let policy = null;
try {
policy = window.trustedTypes?.createPolicy('game', { createHTML: (s) => s });
} catch {
}
function setHtml(el, h) {
if (!(h instanceof Html)) throw new TypeError('setHtml には html`` で作ったものだけを渡す');
el.innerHTML = policy ? policy.createHTML(h.s) : h.s;
}
const VOL = 0.9;
class Audio_ {
constructor() {
this.on = true;
this.ctx = null;
this.live = new Set();
this.asleep = false;
this.tm = 0;
}
start() {
if (this.asleep) return;
if (this.ctx && !this.stuck) {
if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
return;
}
if (this.ctx) {
this.drop();
try {
this.ctx.close().catch(() => {});
} catch {
}
}
this.build();
}
build() {
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return;
this.stuck = false;
try {
if (navigator.audioSession) navigator.audioSession.type = 'ambient';
} catch {
}
const c = (this.ctx = new AC());
this.out = c.createGain();
this.out.gain.value = this.on ? VOL : 0;
const cp = c.createDynamicsCompressor();
this.out.connect(cp);
cp.connect(c.destination);
c.onstatechange = () => {
if (
c === this.ctx &&
!this.busy &&
!this.asleep &&
!document.hidden &&
c.state !== 'running' &&
c.state !== 'closed'
)
this.revive(300);
};
const n = c.sampleRate * 3,
b = (this.nb = c.createBuffer(1, n, c.sampleRate)),
d = b.getChannelData(0);
let p = 0;
for (let i = 0; i < n; i++) {
const w = Math.random() * 2 - 1;
p = 0.97 * p + 0.03 * w;
d[i] = w * 0.5 + p * 3;
}
this.sea = this.loop(420, 0.6, 'lowpass', 0.1);
this.hiss = this.loop(2600, 0.5, 'bandpass', 0.012);
this.wind = this.loop(500, 1.4, 'bandpass', 0.02);
this.whine = this.loop(3100, 14, 'bandpass', 0);
}
loop(f, q, type, g) {
const c = this.ctx,
s = c.createBufferSource();
s.buffer = this.nb;
s.loop = true;
s.loopStart = Math.random();
const fl = c.createBiquadFilter();
fl.type = type;
fl.frequency.value = f;
fl.Q.value = q;
const a = c.createGain();
a.gain.value = g;
s.connect(fl);
fl.connect(a);
a.connect(this.out);
s.start();
return { fl, a };
}
toggle() {
this.on = !this.on;
if (this.out && !this.asleep) this.fade(0.05);
return this.on;
}
fade(k) {
const g = this.out.gain,
t = this.ctx.currentTime;
g.cancelScheduledValues(t);
g.setTargetAtTime(this.on ? VOL : 0, t, k);
}
drop() {
for (const s of this.live) {
try {
s.onended = null;
s.stop();
s.disconnect();
} catch {
}
}
this.live.clear();
}
hush() {
if (this.ctx) {
this.whine.a.gain.cancelScheduledValues(0);
this.whine.a.gain.value = 0;
}
}
sleep() {
this.asleep = true;
this.busy = false;
clearTimeout(this.tm);
if (!this.ctx) return;
const g = this.out.gain;
g.cancelScheduledValues(0);
g.value = 0;
g.setValueAtTime(0, this.ctx.currentTime);
this.drop();
this.hush();
this.ctx.suspend().catch(() => {});
}
wake() {
this.asleep = false;
if (this.ctx) this.revive(300);
}
revive(wait, n = 0) {
clearTimeout(this.tm);
this.busy = true;
const c = this.ctx;
this.tm = setTimeout(() => {
if (this.asleep || c !== this.ctx) return;
const t0 = c.currentTime;
if (n) c.suspend().catch(() => {});
c.resume().catch(() => {});
this.tm = setTimeout(() => {
if (this.asleep || c !== this.ctx) return;
if (c.state === 'running' && c.currentTime > t0) {
this.busy = this.stuck = false;
this.fade(0.25);
} else if (n < 3) this.revive(150, n + 1);
else {
this.busy = false;
this.stuck = true;
}
}, 260);
}, wait);
}
ready() {
return !!this.ctx && !this.asleep && this.ctx.state === 'running';
}
keep(s) {
this.live.add(s);
s.onended = () => {
this.live.delete(s);
s.disconnect();
};
return s;
}
noise(f0, f1, dur, g, q = 0.8, type = 'bandpass', delay = 0) {
if (!this.ready()) return;
const c = this.ctx,
t = c.currentTime + delay,
s = this.keep(c.createBufferSource());
s.buffer = this.nb;
const fl = c.createBiquadFilter();
fl.type = type;
fl.Q.value = q;
fl.frequency.setValueAtTime(f0, t);
fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
const a = c.createGain();
a.gain.setValueAtTime(0.0001, t);
a.gain.exponentialRampToValueAtTime(g, t + 0.008);
a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
s.connect(fl);
fl.connect(a);
a.connect(this.out);
s.start(t, Math.random() * 2, dur + 0.05);
}
tone(f0, f1, dur, g, type = 'sine', delay = 0) {
if (!this.ready()) return;
const c = this.ctx,
t = c.currentTime + delay,
o = this.keep(c.createOscillator());
o.type = type;
o.frequency.setValueAtTime(f0, t);
o.frequency.exponentialRampToValueAtTime(f1, t + dur);
const a = c.createGain();
a.gain.setValueAtTime(0.0001, t);
a.gain.exponentialRampToValueAtTime(g, t + 0.006);
a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
o.connect(a);
a.connect(this.out);
o.start(t);
o.stop(t + dur + 0.05);
}
splash(k) {
this.noise(1600, 380, 0.35 + 0.25 * k, clamp(0.22 * k, 0.05, 0.5));
this.noise(5200, 2400, 0.5 + 0.2 * k, clamp(0.09 * k, 0.02, 0.2), 0.5, 'bandpass', 0.05);
this.tone(180, 60, 0.18, clamp(0.25 * k, 0.05, 0.4));
}
cast() {
this.noise(700, 3600, 0.28, 0.28, 2.2);
this.clk = 0;
}
nib(hz = 520) {
this.tone(hz, hz * 0.58, 0.05, 0.1);
}
fury(k) {
this.tone(1500, 2500, 0.34, 0.05 * k, 'triangle');
this.tone(1515, 2560, 0.36, 0.05 * k, 'triangle', 0.01);
this.tone(110, 62, 0.3, 0.3 * k);
}
stamp(delay) {
this.tone(190, 70, 0.1, 0.34, 'sine', delay);
this.noise(900, 260, 0.07, 0.2, 0.8, 'bandpass', delay);
}
bite() {
this.tone(300, 90, 0.16, 0.34);
this.noise(900, 300, 0.12, 0.12);
}
hook(k) {
this.noise(500, 3200, 0.16, 0.3, 1.6);
this.tone(120, 42, 0.32, 0.3 + 0.25 * k, 'sine', 0.04);
}
snap() {
this.noise(6500, 900, 0.1, 0.6, 0.7);
this.tone(900, 140, 0.22, 0.3, 'triangle');
}
tick(g = 0.05, f = 2600) {
this.tone(f, f * 0.6, 0.014, g, 'square');
}
net() {
this.noise(900, 260, 0.4, 0.3);
}
win(big) {
[0, 4, 7, 12, big ? 16 : 12].forEach((n, i) => {
this.tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.9, 0.09, 'triangle', i * 0.09);
this.tone(784 * 2 ** (n / 12), 784 * 2 ** (n / 12), 0.5, 0.025, 'sine', i * 0.09);
});
}
lose() {
this.tone(330, 311, 0.5, 0.08, 'triangle');
this.tone(247, 220, 0.9, 0.08, 'triangle', 0.22);
}
update(s, dt) {
if (!this.ready()) return;
const t = this.ctx.currentTime,
w = s.wind.s;
this.sea.a.gain.setTargetAtTime(0.06 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.55)) + w * 0.004, t, 0.2);
this.hiss.a.gain.setTargetAtTime(0.006 + 0.016 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.55 - 1), 3), t, 0.2);
this.wind.a.gain.setTargetAtTime(0.004 * w, t, 0.5);
this.wind.fl.frequency.setTargetAtTime(380 + 60 * w + 90 * Math.sin(t * 0.8), t, 0.4);
const r = s.state === 'fight' ? s.ratio || 0 : 0;
this.whine.a.gain.setTargetAtTime(r > 0.6 ? clamp((r - 0.6) * 0.5, 0, 0.25) : 0, t, 0.04);
this.whine.fl.frequency.setTargetAtTime(1900 + 2600 * r, t, 0.05);
this.clk = (this.clk || 0) + dt * (s.slip > 0.05 ? 16 + s.slip * 16 : s.reelV * 13);
if (this.clk > 1) {
this.clk %= 1;
if (s.slip > 0.05) this.tick(0.075, 3400);
else this.tick(0.022, 1900);
}
}
}
const pol = (r, a) => [110 + r * Math.cos(a), 110 + r * Math.sin(a)];
const A0 = Math.PI * 0.86,
A1 = Math.PI * 2.14,
SC = 1.12;
const arc = (r, a, b) => {
const [x0, y0] = pol(r, a),
[x1, y1] = pol(r, b);
return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const ang = (v) => A0 + (A1 - A0) * clamp(v / SC, 0, 1);
const seals = (got, hit = [], rev = 0) =>
html`<div
class="seals"
role="img"
aria-label="大きさの判: ${SIZE_NAMES.filter((n, i) => got & (1 << i)).join('、') || 'まだない'}"
>
${SIZE_NAMES.map((n, i) => html`<i class="${got & (1 << i) ? 'got' : ''}${hit.includes(i) ? ' hit' : ''}">${n[0]}</i>`)}${rev ? html`<i class="got rev">返</i>` : ''}
</div>`;
const CUT_TIPS = [
['根', '魚が走る向きと逆へ竿を倒し、根に着く前に頭を向け直す。'],
['ヨレ', '糸が出ている間は巻かない。止まってから巻く。'],
['全部', '走られ続けないよう、少しドラグを締める。'],
['', '赤くなったら指を離し、糸を送ってしのぐ。'],
];
const OFF_TIPS = [
['エラ', '浮いてきたら下へ倒して竿を寝かせ、首を振る間は巻かない。'],
['口', '小さい魚はドラグを緩め、竿の曲がりで受ける。'],
['針穴', '魚と同じ向きへ竿を倒すと、針穴が広がる。'],
['足元', '横になった一瞬にすくう。暴れたら逆へ倒す。'],
['', '魚が止まったらすぐ巻き、糸を張り続ける。'],
];
const PANELS = ['title', 'top', 'tana', 'back', 'fight', 'netB', 'result'];
class UI {
constructor(app) {
this.app = app;
this.el = {};
[
'title',
'top',
'clock',
'tana',
'pad',
'gauge',
'drag',
'dragK',
'dragV',
'netB',
'msg',
'sub',
'hint',
'dist',
'distN',
'distS',
'result',
'book',
'bookL',
'finger',
'reel',
'scrim',
'back',
'castM',
'goalS',
'snd',
'sndT',
'menu',
'menuA',
'menuQ',
'fight',
'lineB',
'envT',
'stage',
'kn',
'fm',
'tg',
'padT',
'netC',
'handT',
'bait',
'baitN',
'bookT',
'pause',
].forEach((k) => (this.el[k] = $(k)));
const g = this.el.gauge;
const R = 98;
setHtml(
g,
html`<circle class="bg" cx="110" cy="110" r="106" /><path class="tr" d="${arc(R, A0, A1)}" /><path
class="z slack"
d="${arc(R, ang(0), ang(0.085))}"
/><path class="z good" d="${arc(R, ang(0.12), ang(0.62))}" /><path
class="z warn"
d="${arc(R, ang(0.65), ang(0.88))}"
/><path class="z bad" d="${arc(R, ang(0.91), ang(1.12))}" /><path
class="fill"
id="gf"
d="${arc(R, A0, A1)}"
pathLength="1000"
/><g id="gd"><path d="M110 ${110 - R - 13}l-6 -10h12z" /></g
><g id="gn"><line x1="110" y1="${110 - R + 9}" x2="110" y2="${110 - R - 9}" /></g>`,
);
this.gf = $('gf');
this.gd = $('gd');
this.gn = $('gn');
this.tgB = this.el.tg.querySelector('.b');
this.netL = $('netB').querySelector('small');
this.cache = {};
this.msgT = 0;
}
txt(k, v) {
if (this.cache[k] !== v) {
this.cache[k] = v;
this.el[k].textContent = v;
}
}
cls(k, c, on) {
const q = k + '.' + c;
on = !!on;
if (this.cache[q] !== on) {
this.cache[q] = on;
this.el[k].classList.toggle(c, on);
if (c === 'on' && PANELS.includes(k)) this.live();
}
}
live() {
const on = (k) => this.el[k].classList.contains('on'),
cover = on('book') || on('menu');
for (const k of PANELS) this.el[k].inert = cover || !on(k);
for (const k of ['book', 'menu']) this.el[k].inert = !on(k);
}
say(t, sub = '', cls = '', dur = 1.3) {
const e = this.el.msg;
e.className = 'show ' + cls;
const v = this.cache['stage.fightOn'] || ['fight', 'broken', 'hookout', 'caught'].includes(this.app.sim?.state),
put = (x) => html`${v ? [...x].map((c) => html`<i>${c}</i>`) : x}`;
setHtml(e.firstElementChild, put(t));
setHtml(this.el.sub, put(sub));
void e.offsetWidth;
e.classList.add('pop');
this.msgT = dur;
}
frame(g, dt) {
const s = g.sim,
st = s.state,
m = g.mode,
E = this.el;
if (this.msgT > 0) {
this.msgT -= dt;
if (this.msgT <= 0) E.msg.className = '';
}
this.cls('title', 'on', m === 'title');
const play = m === 'play';
this.cls('top', 'on', play && !g.showing);
this.cls('scrim', 'on', play && !g.showing);
this.cls('fight', 'on', play && st === 'fight');
this.cls('castM', 'on', play && st === 'ready' && g.pull > 0.02);
this.goalStrip(g, play && st === 'ready' && g.pull < 0.02 && !g.showing);
this.cls('back', 'on', play && st === 'drift');
this.cls('dist', 'on', play && st === 'fight');
const h = Math.floor(s.tod),
mi = Math.floor(((s.tod % 1) * 60) / 5) * 5;
this.txt('clock', `${TOD_LABEL[todBand(s.tod)]} ${h}:${String(mi).padStart(2, '0')}`);
this.txt('baitN', String(s.bait));
this.cls('bait', 'low', s.bait <= 3);
this.txt('envT', st === 'ready' ? `風 ${s.wind.s.toFixed(0)}m` : `タナ ${TANA[s.tana].m}m`);
this.cls('tana', 'on', play && st === 'ready' && g.pull < 0.02 && !g.showing);
if (this.cache.tn !== s.tana) {
this.cache.tn = s.tana;
E.tana.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', +b.dataset.i === s.tana));
}
this.cls('stage', 'fightOn', st === 'fight' || st === 'broken' || st === 'hookout' || st === 'caught');
this.cls('stage', 'left', g.side > 0);
if (st === 'ready' && g.pull > 0.02) {
const l = s.landing(g.pull, g.aim),
d = Math.round(Math.hypot(l.x, l.z)),
z = zoneOf(d),
tide = s.inTide(l.x, l.z),
rv = !!s.rival && ZONES[s.rival.zone] === z,
out = gedoShare(todBand(s.tod), s.tana, d, tide),
gd = !hasCatch(g.rec) ? '' : out >= 0.33 ? '外道が多い' : out <= 0.17 ? '外道は少ない' : '',
key = [d, tide, rv, gd].join();
this.cls('castM', 'tide', tide);
if (this.cache.cm !== key) {
this.cache.cm = key;
setHtml(
E.castM,
html`${d} m<small
>${tide ? '潮目に届く' : z.name}${rv ? html`<i class="rv">あの魚がひそむ</i>` : html`<i>${z.sub}</i>`}${gd ? html`<i class="${out > 0.25 ? 'gd' : 'ok'}">${gd}</i>` : ''}</small
>`,
);
}
}
if (st === 'fight') {
const r = clamp(s.ratio || 0, 0, 1.12),
f = s.fish;
this.gf.style.strokeDasharray = `${(clamp(r / SC, 0, 1) * 1000).toFixed(0)} 2000`;
const lvl = r > 0.9 ? 'bad' : r > 0.64 ? 'warn' : r < 0.085 ? 'slack' : 'good';
if (this.lvl !== lvl) {
this.lvl = lvl;
E.gauge.setAttribute('class', lvl);
}
const rot = (v) => `rotate(${((ang(v) * 180) / Math.PI - 270).toFixed(1)} 110 110)`;
this.gd.setAttribute('transform', rot(s.dragLimit() / (CFG.lineStrength * s.lineLeft())));
this.gn.setAttribute('transform', rot(r));
this.txt('distN', s.dist ? s.dist.toFixed(1) : '--');
this.dv =
(this.dv ?? 0) + ((s.dist - (this.d0 ?? s.dist)) / Math.max(dt, 1e-3) - (this.dv ?? 0)) * Math.min(1, dt * 5);
this.d0 = s.dist;
this.stT = (this.stT || 0) - dt;
const lb = s.spin
? '空回り。糸がヨレる'
: s.slip > 0.4
? '糸が出ている'
: this.dv < -0.25
? '寄せている'
: this.dv > 0.25
? '離れていく'
: '';
if (
lb !== this.cache.distS &&
(this.stT <= 0 || !this.cache.distS || (this.cache.distS === '寄せている' && this.dv > 0))
) {
this.txt('distS', lb);
this.stT = 0.5;
}
this.cls('dist', 'run', s.slip > 0.4 || s.spin);
const p = s.pullDir(f),
run = Math.hypot(p[0], p[1]) > 0.1,
md = s.mode(),
a = (Math.atan2(-p[1], p[0]) * 180) / Math.PI;
this.cls('pad', 'run', run);
this.cls('pad', 'ok', s.cq > 0.45);
this.cls('pad', 'near', s.cov > 0.6);
this.cls('pad', 'mad', f.act.mad);
this.cls('pad', 'reel', md === 'reel');
this.cls('pad', 'hold', s.input.hold);
if (run) {
E.fm.setAttribute('transform', `rotate(${a.toFixed(0)}) translate(54 0) rotate(180)`);
E.tg.setAttribute('transform', `rotate(${(a + 180).toFixed(0)})`);
this.tgB.style.strokeDasharray = `${(s.land.ph === 'bolt' ? clamp((s.land.fight || 0) / 1.1, 0, 1) : s.turnP) * 100} 200`;
}
E.kn.setAttribute('transform', `translate(${(s.input.rodX * 50).toFixed(1)} ${(-s.input.rodY * 50).toFixed(1)})`);
E.reel.setAttribute('transform', `rotate(${(g.view.reelA * 57.3).toFixed(0)})`);
this.txt('padT', md === 'give' ? '押して巻く' : md === 'reel' ? '巻いている' : '竿でためる');
const nw = s.inNet && s.netT < 0;
this.cls('netB', 'on', nw);
if (nw) E.netC.style.strokeDashoffset = (540 * clamp(s.land.t / s.land.dur, 0, 1)).toFixed(0);
if (nw && this.netH !== s.input.hold) {
this.netH = s.input.hold;
this.netL.textContent = s.input.hold ? '指を上げて押し直す' : '今だけ';
}
const ab = Math.round(s.lineLeft() * 100);
this.cls('lineB', 'on', ab < 96);
if (ab < 96) this.txt('lineB', `${s.abrasion >= s.twist ? '根ズレ' : '糸ヨレ'} 強度${ab}%`);
this.cls('drag', 'act', g.dragP);
}
const dk = s.input.drag;
if (this.cache.dk !== dk) {
this.cache.dk = dk;
E.dragK.style.bottom = `${dk * 100}%`;
E.dragV.textContent = `${s.dragLimit().toFixed(1)}kg`;
E.drag.setAttribute('aria-valuenow', Math.round(dk * 100));
E.drag.setAttribute('aria-valuetext', E.dragV.textContent);
}
const hint = this.hint(g);
if (this.cache.hint !== hint) {
this.cache.hint = hint;
setHtml(E.hint, hint ? html`<i>${fixed(hint)}</i>` : html``);
E.hint.classList.toggle('on', !!hint);
}
this.cls('finger', 'on', play && st === 'ready' && !g.touch && g.casts < 2 && !g.showing);
this.txt('handT', g.side > 0 ? '左手で遊ぶ ⇄' : '右手で遊ぶ ⇄');
if (m === 'title') this.txt('bookT', `魚拓帳 ${stampCount(g.rec)}/${STAMPS}`);
}
home(tod) {
this.msgT = 0;
this.el.msg.className = '';
for (const b of document.querySelectorAll('#tods button'))
b.classList.toggle('sel', todBand(+b.dataset.h) === todBand(tod));
const T = this.el.title;
T.classList.add('wait');
setTimeout(() => T.classList.remove('wait'), 400);
}
goalStrip(g, on) {
const s = g.sim,
any = on && hasCatch(g.rec),
rv = any && s.rival;
this.cls('goalS', 'on', any);
this.cls('stage', 'goalOn', any);
if (!any) return;
const key = [todBand(s.tod), g.casts, g.lastSp, rv ? rv.sp + rv.met + s.meetIn() : ''].join();
if (this.cache.goal === key) return;
this.cache.goal = key;
const n = nextGoal(g.rec, g.lastSp, s.tod),
E = this.el.goalS;
E.classList.toggle('rv', !!rv);
E.firstElementChild.textContent = rv ? `逃した${fishName(g.rec, rv.sp)} ${about(rv.len)}cmを取り返す` : n.t;
E.lastElementChild.textContent = rv ? `${ZONES[rv.zone].name}。${this.meet(s.meetIn())}` : n.how;
}
meet(n) {
return n > 1 ? `アタリ${n}回のうちに必ず来る` : '次のアタリは必ずあの魚';
}
hint(g) {
const s = g.sim,
st = s.state;
if (g.mode !== 'play' || g.showing) return '';
if (st === 'ready')
return g.pull > 0.02
? g.pull < 0.12
? 'もっと下へ引く'
: '離して投げる'
: g.casts < 3
? '画面を下へ引いて、離すと投げる'
: '';
if (st === 'drift') {
const b = s.bite.phase;
const id = s.fish?.sp.id,
gedo = SP[id]?.gedo,
teach = !((g.rec.dodge || 0) >= 3);
if (b === 'bite') {
if (!gedo) return '<b>上へはじく！</b>';
const see = BITES[id].tell || (teach ? '沈みきらない' : '沈みきっていない');
return teach ? `${see}。外道だ。<b>下へはじく</b>` : see;
}
if (b === 'nibble') return !teach ? '本命なら待つ。外道なら下へはじく' : gedo ? '外道かも。<b>下へはじいてかわす</b>' : 'まだ待つ。ウキが沈みきるまで';
if (b === 'empty') return '';
return g.casts < 5 && b === 'wait' ? 'ウキが沈んだら上へはじく。長押しで誘い' : '';
}
if (st === 'fight') return s.coach ? s.coach.html : '';
return '';
}
pause(on) {
this.cls('pause', 'on', on);
}
showMenu() {
this.askQuit(false);
this.openMenu(true);
}
hideMenu() {
this.openMenu(false);
}
openMenu(on) {
this.cls('menu', 'on', on);
this.cls('stage', 'menuOn', on);
this.live();
}
askQuit(on) {
this.el.menuA.hidden = on;
this.el.menuQ.hidden = !on;
}
bait({ n }) {
const e = this.el.bait;
e.dataset.n = `−${n}`;
e.classList.remove('hit');
void e.offsetWidth;
e.classList.add('hit');
}
sound(on) {
this.cls('snd', 'mute', !on);
this.el.snd.setAttribute('aria-pressed', on);
this.txt('sndT', on ? 'オン' : 'オフ');
}
rivalLine(r, info) {
if (info.gedo) return html`<p class="old">相手は外道の${SP[r.sp].name}</p>`;
if (!info.rival) return html`<p class="old">相手は推定 ${about(r.len)}cm 前後</p>`;
const fresh = info.rival === 'new',
tired = this.app.rec.rival?.met > 2 ? 'だいぶ' : '前より';
return html`<p class="rv">
${fishName(this.app.rec, r.sp)}
推定${about(r.len)}cm。<b>${ZONES[r.zone].name}に${fresh ? '残った' : 'まだいる'}</b>${fresh ? '' : html`<br />${tired}疲れていて、竿さばきが効きやすい`}
</p>`;
}
showResult(r, info, goal) {
const E = this.el.result,
won = r.res === 'caught',
next =
won && info.gedo
? html`<p class="next">
<b>見分け方</b
><span>${biteNote(r.sp)}<small>つつかれたら、下へはじけばかわせる</small></span>
</p>`
: this.goalCard(goal, info.rival ? goal.how.split('。')[0] : goal.how);
E.className = won ? 'on win' : 'on lose';
setHtml(
E,
html`${won ? this.wonView(r, info) : this.lostView(r, info)}${next}${won ? this.statsView(r) : ''}
<div class="act">
<button id="home" class="ln">タイトルへ</button><button id="again" class="cta">${r.bait.to ? html`もう一投<small>エサ ${r.bait.to}</small>` : '釣行のまとめ'}</button>
</div>`,
);
$('again').onclick = () => this.app.next();
$('home').onclick = () => this.app.toTitle();
this.live();
}
goalCard(goal, how) {
return html`<p class="next">
<b>次の目標</b><span>${goal.t}<small>${how}</small></span>
</p>`;
}
baitView({ from, to }) {
return html`<div class="bt${to <= 3 ? ' low' : ''}"><u>エサ</u>${from}<i>→</i><b>${to}</b></div>`;
}
showTrip(t, rec, goal) {
const E = this.el.result,
by = (a) => Object.entries(a).sort((x, y) => y[1].n - x[1].n),
fish = by(t.fish),
bad = by(t.gedo),
up = t.kg > t.was;
E.className = 'on trip';
setHtml(
E,
html`<h2>納竿</h2>
<p class="why">エサを使いきった。この釣行の釣果</p>
<div class="sz">
<div><b>${t.n}</b><u>匹</u></div>
<div><b>${t.kg.toFixed(2)}</b><u>kg</u></div>
</div>
<p class="${up ? 'new' : 'old'}">
${up ? (t.was ? `いちばん重い釣行。前の記録 ${t.was.toFixed(2)}kg` : 'いちばん重い釣行として記録した') : t.was ? `いちばん重い釣行 ${t.was.toFixed(2)}kg` : '狙う魚は釣れなかった'}
</p>
${fish.length ? html`<ul class="tl">${fish.map(([id, q]) => html`<li>${SP[id].name}<b>${q.n}</b><i>${q.len.toFixed(1)}cm</i></li>`)}</ul>` : ''}
${t.bad ? html`<p class="gd">外道に取られたエサ ${t.bad}つ${bad.length ? html`<small>${bad.map(([id, q]) => `${SP[id].name}${q.n}`).join('、')}</small>` : ''}</p>` : ''}
${this.goalCard(goal, goal.how)}
<div class="act">
<button id="home" class="ln">タイトルへ</button><button id="again" class="cta">もう一度出る</button>
</div>`,
);
$('again').onclick = () => this.app.restart();
$('home').onclick = () => this.app.toTitle();
this.live();
}
wonView(r, info) {
if (info.gedo)
return html`<div class="nm${SP[r.sp].name.length > 4 ? ' long' : ''}">
<span class="rk bad">外道</span>
<h2>${SP[r.sp].name}</h2>
<i>${SP[r.sp].kana}</i>
</div>
${this.sizeView(r)}
<div class="hd">
<p class="why gd">${SP[r.sp].why}</p>
${this.baitView(r.bait)}
</div>`;
const sp = SP[r.sp],
news = info.revenge
? `${info.revenge}度目で取り返した${info.isNew && !info.first ? '。自己記録更新' : ''}`
: info.first
? '初めて釣った魚'
: info.isNew
? `自己記録更新 ＋${(r.len - info.prev).toFixed(1)}cm`
: info.stamps.length
? `${SIZE_NAMES[info.stamps[0]]}の判を押した`
: '';
return html`<div class="nm">
<span class="rk">${SIZE_NAMES[sizeTier(sp, r.len)]}</span>
<h2>${sp.name}</h2>
<i>${sp.kana}</i>
</div>
${this.sizeView(r)}
<div class="rw">
${news ? html`<p class="new">${news}</p>` : html`<p class="old">自己記録 ${info.best.toFixed(1)}cm</p>`}${seals(stampsOf(sp, this.app.rec[r.sp]), info.stamps)}
</div>`;
}
sizeView(r) {
return html`<div class="sz">
<div><b>${r.len.toFixed(1)}</b><u>cm</u></div>
<div><b>${r.kg.toFixed(2)}</b><u>kg</u></div>
</div>`;
}
statsView(r) {
const last = r.jumps ? html`${r.sp === 'suzuki' ? 'エラ洗い' : '跳ねた数'} <b>${r.jumps}回</b>` : html`走り <b>${Math.max(0, r.maxRun).toFixed(0)}m</b>`;
return html`<p class="st">
<span>やりとり <b>${Math.round(r.fightT)}秒</b></span
><span>最大張力 <b>${r.maxT.toFixed(1)}kg</b></span
><span>${last}</span>
</p>`;
}
lostView(r, info) {
const cut = r.res === 'broken',
tip = (cut ? CUT_TIPS : OFF_TIPS).find(([word]) => r.why.includes(word))[1];
return html`<h2>${cut ? 'ラインブレイク' : 'バラシ'}</h2>
<div class="hd">
<div>
<p class="why">${r.why}</p>
<p class="note">${tip}</p>
</div>
${this.baitView(r.bait)}
</div>
${this.rivalLine(r, info)}`;
}
hideResult() {
this.el.result.className = '';
this.live();
}
showBook(rec) {
const B = this.el.book,
rv = rec.rival,
met = GEDO.filter((s) => rec[s.id]);
setHtml(B.querySelector('h2'), html`魚拓帳<small>${stampCount(rec)}<u>/${STAMPS}</u></small>`);
setHtml(
this.el.bookL,
html`${
rv && !rec[rv.sp]
? html`<li class="rvl">
${ZONES[rv.zone].name}に、逃した${fishName(rec, rv.sp)}
推定${about(rv.len)}cmが${rv.met > 1 ? 'まだ' : ''}ひそむ
</li>`
: ''
}${TARGETS.map((s) => this.bookRow(s, rec[s.id], rv))}${
met.length ? html`<li class="gdh">外道<small>釣ってしまうと、エサが2〜3つ減る</small></li>` : ''
}${met.map((s) => this.gedoRow(s, rec[s.id]))}`,
);
const V = this.app.view;
for (const s of [...TARGETS, ...met])
this.el.bookL
.querySelector(`[data-id="${s.id}"]`)
.append(rec[s.id] ? gyotaku(s.id, sizeRate(s, rec[s.id].len), V) : silhouette(s.id, V));
this.el.bookL.scrollTop = 0;
B.classList.add('on');
this.live();
}
bookRow(s, r, rv) {
if (!r)
return html`<li class="un">
<div class="gy" data-id="${s.id}"></div>
<div>
<h3>？？？</h3>
${seals(0)}
<p><u>狙い</u>${howTo(s.id)}</p>
</div>
</li>`;
const hides =
rv?.sp === s.id && html`<p class="rvh">${ZONES[rv.zone].name}に、逃した${about(rv.len)}cmがひそむ</p>`;
return html`<li class="">
<div class="gy" data-id="${s.id}"></div>
<div>
<h3>
${s.name}<span><b>${r.len.toFixed(1)}</b>cm</span>
</h3>
${hides}${seals(stampsOf(s, r), [], r.rev)}<em>${r.n}尾</em>
<p><u>アタリ</u>${biteNote(s.id)}</p>
</div>
</li>`;
}
gedoRow(s, r) {
return html`<li class="gd">
<div class="gy" data-id="${s.id}"></div>
<div>
<h3>
${s.name}<span><b>${r.len.toFixed(1)}</b>cm</span>
</h3>
<p><u>アタリ</u>${biteNote(s.id)}</p>
<p><u>エサ</u>−${s.gedo}<em>${r.n}尾</em></p>
</div>
</li>`;
}
hideBook() {
this.el.book.classList.remove('on');
this.live();
}
}
const KEY = 'mouittou.save',
OLD = ['shiomachi.save', 'shiomachi.v2', 'shiomachi.v1'];
const FRAME_OK = 0.0225,
Q_MAX = 0.8,
Q_MIN = 0.4;
class Game {
constructor() {
this.stage = $('stage');
this.sim = new Sim({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, tod: 5.45, todRate: 0 });
this.view = new View($('gl'), () => this.fail('画面の描画が止まりました。'));
this.audio = new Audio_();
this.mode = 'title';
this.pull = 0;
this.aim = 0;
this.touch = null;
this.casts = 0;
this.slow = 1;
this.slowT = 0;
this.acc = 0;
this.stored = true;
this.rec = this.load();
this.ui = new UI(this);
this.endT = 0;
this.emptyT = 0;
this.trip = newTrip(this.rec);
this.tripEnd = false;
this.turn = matchMedia('(orientation:landscape) and (max-height:500px)');
this.keys = {};
this.cap = FRAME_OK;
this.fails = 0;
this.setSide(this.rec.left ? 1 : -1);
this.sim.rival = this.rec.rival || null;
this.bindTouch();
this.bindButtons();
this.bindPage();
this.bindKeys();
this.resize();
addEventListener('resize', () => this.resize());
this.view.update(this, 1 / 60, 1 / 60);
}
load() {
let any = null;
for (const k of [KEY, ...OLD]) {
try {
const o = cleanRec(JSON.parse(localStorage.getItem(k)));
if (o && hasCatch(o)) return any?.left ? { ...o, left: true } : o;
any ||= o;
} catch {
}
}
return any || {};
}
save() {
try {
localStorage.setItem(KEY, JSON.stringify(this.rec));
this.stored = true;
} catch {
this.stored = false;
}
}
sync() {
try {
if (!this.stored) return;
const o = cleanRec(JSON.parse(localStorage.getItem(KEY)));
if (!o) return;
this.rec = o;
this.sim.rival = o.rival || null;
} catch {
}
}
get showing() {
return !!this.view.result || this.tripEnd;
}
startTrip() {
this.trip = newTrip(this.rec);
this.tripEnd = false;
this.emptyT = 0;
this.sim.bait = CFG.bait;
}
endTrip() {
this.again();
this.tripEnd = true;
this.ui.showTrip(this.trip, this.rec, nextGoal(this.rec, this.lastSp, this.sim.tod));
}
next() {
if (this.sim.bait) this.again();
else this.endTrip();
}
restart() {
this.again();
this.startTrip();
this.ui.say('磯に立つ', '', '', 1.4);
}
setSide(s) {
this.side = s;
this.view.setSide(s);
}
resize() {
const r = this.stage.getBoundingClientRect();
this.W = r.width;
this.H = r.height;
this.view.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 2));
}
buzz(p) {
try {
navigator.vibrate && navigator.vibrate(p);
} catch {
}
}
bindTouch() {
const S = this.stage;
const pos = (e) => {
const r = S.getBoundingClientRect();
return [e.clientX - r.left, e.clientY - r.top];
};
const capture = (e) => {
try {
S.setPointerCapture(e.pointerId);
} catch {
}
};
S.addEventListener('pointerdown', (e) => {
this.audio.start();
if (e.target.closest('button,#book,#result,#menu')) return;
if (this.paused) this.unpause();
if (this.mode !== 'play' || this.showing) return;
const [x, y] = pos(e),
s = this.sim;
if (e.target.closest('#drag') && s.state === 'fight') {
this.dragP = { id: e.pointerId, y, v: s.input.drag };
capture(e);
return;
}
if (this.touch) return;
this.touch = { id: e.pointerId, x, y, h: [[s.time, x, y]], done: false };
capture(e);
if (s.state === 'fight') s.input.hold = true;
});
S.addEventListener('pointermove', (e) => {
const [x, y] = pos(e),
t = this.touch,
st = this.sim.state;
if (e.pointerId === this.dragP?.id) this.setDrag(this.dragP.v + (this.dragP.y - y) / 170);
else if (!t || e.pointerId !== t.id) return;
else if (st === 'ready' && !t.done) {
this.pull = clamp((y - t.y - 8) / 150, 0, 1);
this.aim = clamp((x - t.x) / 110, -1, 1);
} else if (st === 'drift') this.moveDrift(t, x, y);
else if (st === 'fight') this.moveFight(t, x, y);
});
const up = (e) => {
if (e.pointerId === this.dragP?.id) {
this.dragP = null;
return;
}
const t = this.touch;
if (!t || e.pointerId !== t.id) return;
this.touch = this.slide = null;
if (this.sim.state === 'ready' && !t.done) {
if (this.pull > 0.1 && e.type !== 'pointercancel') this.cast();
else this.pull = 0;
}
this.letGo();
};
S.addEventListener('pointerup', up);
S.addEventListener('pointercancel', up);
}
moveDrift(t, x, y) {
const s = this.sim,
now = s.time,
b = s.bite,
bite = b.phase === 'bite',
span = bite ? Math.max(0.24, b.t) : 0.24;
t.h.push([now, x, y]);
while (t.h.length > 1 && now - t.h[1][0] > span) t.h.shift();
const up = Math.max(...t.h.map((q) => q[2])) - y;
if (t.done) return;
if (up > (bite ? 24 : 44)) {
t.done = true;
this.strike();
} else if (y - Math.min(...t.h.filter((q) => now - q[0] <= 0.24).map((q) => q[2])) > 40) t.done = s.pullAway();
}
moveFight(t, x, y) {
const inp = this.sim.input,
D = $('drag').getBoundingClientRect(),
G = this.stage.getBoundingClientRect(),
dl = D.left - G.left,
dt = D.top - G.top;
if (this.slide) {
if (this.side < 0 ? x < dl - 16 : x > dl + D.width + 16) {
this.slide = null;
t.x = x;
t.y = y;
} else {
this.setDrag(this.slide.v + (this.slide.y - y) / 150);
return;
}
} else if (x > dl + 4 && x < dl + D.width + 20 && y > dt - 10) {
this.slide = { y, v: inp.drag };
inp.rodX = 0;
inp.rodY = 0.4;
this.buzz(8);
return;
}
const dx = x - t.x,
dy = y - t.y,
R = 66,
m = Math.hypot(dx, dy);
if (m > R) {
t.x += dx * (1 - R / m);
t.y += dy * (1 - R / m);
}
const k = m > 12 ? Math.min(1, (m - 12) / 44) / m : 0;
inp.rodX = dx * k;
inp.rodY = -dy * k;
}
bindButtons() {
const tods = document.querySelectorAll('#tods button');
$('go').onclick = () => {
this.audio.start();
this.mode = 'play';
this.sim.todRate = TOD_RATE;
this.startTrip();
this.ui.say('磯に立つ', hasCatch(this.rec) ? '' : 'まずは一投', '', 1.6);
};
for (const b of tods)
b.onclick = () => {
this.audio.start();
this.sim.tod = +b.dataset.h;
tods.forEach((q) => q.classList.toggle('sel', q === b));
};
$('bookB').onclick = $('bookT').onclick = () => this.openBook();
$('bookX').onclick = () => this.closeBook();
$('menuB').onclick = () => this.openMenu();
$('resume').onclick = $('stay').onclick = () => this.closeMenu();
$('quit').onclick = () => (this.sim.state === 'fight' ? this.ui.askQuit(true) : this.toTitle());
$('leave').onclick = () => this.toTitle();
$('snd').onclick = () => {
this.audio.start();
this.ui.sound(this.audio.toggle());
};
for (const b of $('tana').querySelectorAll('button'))
b.onclick = () => {
if (this.sim.state !== 'ready') return;
this.sim.tana = +b.dataset.i;
this.audio.tick(0.05, 1500);
};
$('handT').onclick = () => {
this.setSide(-this.side);
this.rec.left = this.side > 0;
this.save();
};
$('back').onclick = () => this.sim.retrieve();
$('netB').addEventListener('pointerdown', (e) => {
e.stopPropagation();
this.audio.start();
if (this.paused) this.unpause();
if (this.sim.net()) this.audio.net();
});
$('errB').onclick = () => location.reload();
}
bindPage() {
for (const t of ['pointerup', 'touchend', 'click'])
addEventListener(t, () => this.audio.start(), { capture: true, passive: true });
const stop = (e) => e.cancelable && e.preventDefault();
document.addEventListener(
'touchmove',
(e) => {
const L = e.touches.length === 1 && e.target.closest?.('#bookL');
if (!L || L.scrollHeight <= L.clientHeight) stop(e);
},
{ passive: false },
);
for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart', 'dragstart'])
document.addEventListener(t, stop, { passive: false });
document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
addEventListener('pagehide', () => this.sleep());
document.addEventListener('freeze', () => this.sleep());
addEventListener('pageshow', () => {
if (!document.hidden) this.wake();
});
this.turn.addEventListener('change', (e) => e.matches && this.interrupt());
addEventListener('storage', (e) => e.key === KEY && this.sync());
}
bindKeys() {
addEventListener('click', (e) => e.detail && document.activeElement?.blur());
addEventListener('keydown', (e) => {
if (e.code === 'Escape' && !e.repeat) {
if (this.booking) this.closeBook();
else if (this.menu) this.closeMenu();
else if (this.openMenu()) $('resume').focus();
}
if (this.booking || this.menu) return;
const space = e.code === 'Space';
if (document.activeElement?.closest('button') && (space || e.code === 'Enter')) return;
if (space && this.mode === 'play') e.preventDefault();
if (this.paused && space) {
this.audio.start();
this.unpause();
}
if (e.repeat || this.mode !== 'play' || this.showing) return;
this.keys[e.code] = 1;
if (space && this.sim.state === 'drift') this.strike();
if (e.code === 'ArrowDown' && this.sim.pullAway()) this.keys.ArrowDown = 0;
if (e.code === 'KeyN' && this.sim.net()) this.audio.net();
});
addEventListener('keyup', (e) => {
const had = this.keys[e.code];
this.keys[e.code] = 0;
if (e.code === 'Space' && had && this.sim.state === 'ready' && this.pull > 0.1) this.cast();
if (this.sim.state === 'fight' && !this.touch) this.sim.input.hold = false;
});
addEventListener('blur', () => {
this.keys = {};
if (!this.touch) this.pull = 0;
});
}
keyInput(dt) {
const k = this.keys,
s = this.sim;
if (this.touch) return;
if (s.state === 'ready') {
if (k.Space) this.pull = clamp(this.pull + dt * 0.7, 0, 1);
if (k.ArrowLeft) this.aim = clamp(this.aim - dt, -1, 1);
if (k.ArrowRight) this.aim = clamp(this.aim + dt, -1, 1);
}
if (s.state === 'fight' && Object.values(k).some(Boolean)) {
s.input.hold = !!k.Space;
s.input.rodX = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
s.input.rodY = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
if (s.input.rodX || s.input.rodY) s.input.hold = true;
if (k.KeyW) this.setDrag(s.input.drag + dt * 0.5);
if (k.KeyS) this.setDrag(s.input.drag - dt * 0.5);
this.kb = true;
} else if (this.kb) {
this.kb = false;
s.input.hold = false;
s.input.rodX = s.input.rodY = 0;
}
}
windIn(dt) {
const s = this.sim,
t = this.touch;
if (s.state === 'drift') {
this.wind = true;
const wait = s.bite.phase === 'wait';
this.keyL = this.keys.ArrowDown ? this.keyL || {} : null;
const q = t || this.keyL;
if (q && wait) q.held = (q.held || 0) + dt;
s.input.hold = wait && !!q && !q.done && q.held > 0.15 && q.held < 0.8;
} else if (this.wind) {
this.wind = false;
if (s.state === 'fight') return;
s.input.hold = false;
if (t) t.done = true;
}
}
letGo() {
const i = this.sim.input;
i.hold = false;
i.rodX = i.rodY = 0;
}
interrupt() {
const s = this.sim;
this.touch = this.dragP = this.slide = null;
this.keys = {};
this.pull = 0;
this.letGo();
if (s.state === 'fight') this.pause();
else if (s.state === 'drift' && s.bite.phase === 'bite') s.rebite();
this.audio.hush();
}
sleep() {
if (this.asleep) return;
this.asleep = true;
this.interrupt();
this.audio.sleep();
}
wake() {
if (!this.asleep || this.dead) return;
this.asleep = false;
this.sync();
this.audio.wake();
}
pause() {
this.paused = true;
this.ui.pause(true);
}
unpause() {
this.paused = false;
this.ui.pause(false);
}
openBook() {
this.booking = true;
this.interrupt();
this.ui.showBook(this.rec);
}
closeBook() {
this.booking = false;
this.ui.hideBook();
}
openMenu() {
if (this.mode !== 'play' || this.booking || this.menu || this.showing) return false;
this.menu = true;
this.interrupt();
this.ui.showMenu();
return true;
}
closeMenu() {
this.menu = false;
this.ui.hideMenu();
}
toTitle() {
this.closeMenu();
this.unpause();
this.again();
this.tripEnd = false;
this.emptyT = 0;
this.letGo();
this.slowT = 0;
this.mode = 'title';
this.sim.todRate = 0;
this.ui.home(this.sim.tod);
}
fail(msg) {
if (this.dead) return;
this.dead = true;
this.audio.sleep();
showError(msg + (this.stored ? 'これまでの釣果は残っています。' : ''));
}
setDrag(v) {
const o = this.sim.input.drag;
this.sim.input.drag = clamp(v, 0, 1);
if (Math.floor(o * 24) !== Math.floor(this.sim.input.drag * 24)) {
this.audio.tick(0.05, 2100);
this.buzz(6);
}
}
cast() {
this.sim.gentle = !hasCatch(this.rec);
if (this.sim.cast(this.pull, this.aim)) {
this.casts++;
this.audio.cast();
this.buzz(12);
}
this.pull = 0;
}
strike() {
this.view.strikeA = 1;
const q = this.sim.strike();
if (q === 'empty' || q === 'early') this.audio.noise(600, 2600, 0.14, 0.16, 1.6);
}
again() {
this.endT = 0;
this.ui.hideResult();
this.view.result = null;
this.view.drip = [];
this.sim.toReady();
this.pull = 0;
this.aim = 0;
this.sim.input.hold = false;
this.view.cam.focus = [0, 0, 20];
}
stop(k, t) {
this.slow = k;
this.slowT = t;
}
on(e) {
const v = this.view,
a = this.audio,
u = this.ui,
s = this.sim;
switch (e.type) {
case 'splash':
v.splash(e.x, e.z, e.k);
a.splash(e.k);
if (e.kind === 'fish') {
v.cam.trauma = Math.min(1, v.cam.trauma + 0.25 * e.k);
this.buzz(20);
}
break;
case 'shake':
v.shake(e, s.fish);
a.noise(3200, 900, 0.1, 0.13, 0.7);
this.buzz(18);
break;
case 'turned':
if (e.mad) u.say('向いた', '怒ったぶん大きく弱った', 'small why', 1.3);
else u.say('向いた', '', 'small', 0.8);
a.tick(0.06, 900);
this.buzz([14, 24, 14]);
v.cam.kick = Math.max(v.cam.kick, 0.35);
if (s.fish.y > -3) v.ring(s.fish.x, s.fish.z, 0.5);
break;
case 'fury':
if (!this.furyN++) u.say('本気になった', '先に読まれて怒った', 'bad why', 1.6);
a.fury(e.k);
v.fury = 1;
v.cam.trauma = Math.min(1, v.cam.trauma + 0.22 * e.k);
this.buzz([30, 20, 60]);
break;
case 'flip':
u.say('切り返し', '', 'small', 0.8);
this.buzz(35);
break;
case 'landing':
u.say('浮いた', '', 'small', 1);
break;
case 'window':
a.tone(660, 880, 0.12, 0.12, 'triangle');
this.buzz([20, 20, 40]);
break;
case 'bolt':
u.say('暴れた', '', 'bad', 0.9);
v.splash(e.x, e.z, 0.55);
a.splash(0.7);
v.cam.trauma = Math.min(1, v.cam.trauma + 0.3);
this.buzz(40);
break;
case 'net':
v.splash(CFG.net.x, CFG.net.z, 0.22);
break;
case 'lure':
u.say('誘い', '', 'small', 0.6);
break;
case 'nibble':
v.ring(e.x, e.z, e.amp || 0.32);
a.nib(e.hz);
this.buzz(10);
break;
case 'bite':
if (BITES[e.sp].half) {
v.ring(e.x, e.z, 0.4);
a.nib(BITES[e.sp].hz);
this.buzz([12, 40, 12]);
break;
}
v.ring(e.x, e.z, 0.8);
v.ring(e.x, e.z, 0.5, 0.2);
a.bite();
this.buzz([30, 30, 50]);
v.cam.kick = 0.5;
break;
case 'stolen':
u.say('エサを取られた', e.gedo ? '外道のしわざ。下へはじけばかわせた' : 'アワセが遅い', 'small', 1.7);
break;
case 'early':
u.say('早アワセ', 'エサが外れた。ウキが沈みきるまで待つ', 'small', 1.6);
break;
case 'approach':
if (SP[e.sp].gedo && !this.told && !this.rec.dodge && !GEDO.some((q) => this.rec[q.id])) {
this.told = true;
u.say('外道が来た', 'げどう。狙っていない魚で、エサを多く取る', 'small', 3.4);
}
break;
case 'dodge':
u.say('かわした', '外道にエサを取られずに済んだ', 'small', 1.4);
this.rec.dodge = (this.rec.dodge || 0) + 1;
this.save();
a.tone(520, 780, 0.1, 0.08, 'triangle');
this.buzz([10, 20, 24]);
break;
case 'spook':
u.say('魚が離れた', e.free ? '本命だった' : '本命だった。エサも取られた', 'small', 1.7);
break;
case 'bait':
u.bait(e);
break;
case 'nobait':
u.say('エサ切れ', '', 'bad', 2);
this.emptyT = 2;
break;
case 'hook': {
const k = clamp(e.kg / 5, 0.15, 1);
u.say(
e.rematch ? 'あの時の魚だ' : e.q === 'perfect' ? '会心のアワセ' : '乗った！',
'',
'hit',
e.rematch ? 1.8 : 1.1,
);
a.hook(k);
this.buzz([60, 20, 40]);
this.stop(0.04, 0.09 + 0.15 * k);
v.cam.trauma = 0.45 + 0.45 * k;
v.cam.kick = 1;
v.white = 0.1 + 0.12 * k;
v.splash(s.rig.x + s.rig.ox, s.rig.z + s.rig.oz, 0.35 + 0.4 * k);
this.furyN = 0;
if (this.touch) {
this.touch.x = this.touch.h?.at(-1)?.[1] ?? this.touch.x;
this.touch.y = this.touch.h?.at(-1)?.[2] ?? this.touch.y;
s.input.hold = true;
}
break;
}
case 'act':
if (e.act === 'dash' || e.act === 'dive') this.buzz(25);
break;
case 'jump':
u.say(s.fish.sp.id === 'suzuki' ? 'エラ洗い' : '跳んだ', '', 'hit', 0.9);
this.stop(0.42, 0.55);
break;
case 'suppress':
u.say('抑え込んだ', '', 'small', 0.9);
break;
case 'lastrun':
u.say('最後の突っ込み', '', 'hit', 1.1);
v.cam.trauma = 0.5;
this.buzz(50);
break;
case 'reef':
u.say('根ズレ', '', 'bad', 0.9);
this.buzz([15, 15, 15]);
break;
case 'broken':
a.snap();
this.stop(0.12, 0.35);
v.cam.trauma = 1;
v.white = 0.25;
this.buzz([90]);
this.endT = 1.7;
this.settle();
break;
case 'hookout':
a.lose();
v.cam.trauma = 0.5;
this.stop(0.35, 0.4);
this.endT = 1.7;
this.settle();
break;
case 'caught':
v.splash(CFG.net.x, CFG.net.z, 0.4);
a.splash(0.9);
this.endT = 1.25;
this.settle();
this.buzz([40, 40, 80]);
break;
}
}
settle() {
const r = this.sim.result,
info = settle(this.rec, r);
addTrip(this.trip, this.rec, r);
this.save();
this.sim.rival = this.rec.rival || null;
if (info.rival || info.revenge) this.sim.missed = 0;
this.lastSp = r.sp;
this.done = { r, info };
}
finish() {
const { r, info } = this.done;
if (r.res === 'caught') {
this.view.result = r;
this.view.resT = 0;
this.view.white = 0.5;
if (info.gedo) this.audio.lose();
else this.audio.win(r.kg > 3);
if (info.stamps.length) this.audio.stamp(0.95);
}
this.ui.showResult(r, info, nextGoal(this.rec, r.sp, r.tod));
}
tick(rdt) {
rdt = Math.min(rdt, 0.05);
this.sim.aiming = this.pull > 0.02;
let k = 1;
if (this.slowT > 0) {
this.slowT -= rdt;
k = this.slow;
}
const dt = rdt * k;
this.keyInput(rdt);
this.windIn(rdt);
this.acc += dt;
const H = 1 / 120;
while (this.acc >= H) {
this.acc -= H;
this.sim.step(H);
}
for (const e of this.sim.drain()) this.on(e);
if (this.endT > 0) {
this.endT -= rdt;
if (this.endT <= 0) this.finish();
}
if (this.emptyT > 0) {
this.emptyT -= rdt;
if (this.emptyT <= 0) this.endTrip();
}
this.view.rdt = rdt;
this.view.update(this, dt, rdt);
this.ui.frame(this, rdt);
this.audio.update(this.sim, dt);
}
draw() {
this.view.render(this);
}
loop(t) {
if (this.dead) return;
requestAnimationFrame((q) => this.loop(q));
if (this.turn.matches || this.paused || this.asleep || this.booking || this.menu) {
this.last = 0;
return;
}
const d = this.last ? (t - this.last) / 1000 : 1 / 60;
this.last = t;
try {
this.tick(d);
this.draw();
this.adapt(d);
this.fails = 0;
} catch (e) {
if (++this.fails < 3) return;
this.fail('ゲームが途中で止まりました。');
throw e;
}
}
adapt(d) {
if (d > 0.2) {
this.jam = (this.jam || 0) + 1;
if (this.jam < 4) return;
d = 0.2;
} else this.jam = 0;
this.fa = (this.fa ?? 0.016) * 0.95 + d * 0.05;
this.fn = (this.fn || 0) + (d > 0.06 ? 6 : 1);
if (this.fn < 45) return;
const q = this.view.quality;
let to = q;
if (this.fa > this.cap && q > Q_MIN) {
if (!this.heavy) this.heavy = { q, fa: this.fa };
to = Math.max(Q_MIN, q * 0.86);
} else if (this.fa > this.cap && this.heavy && this.fa > this.heavy.fa * 0.9) {
to = this.heavy.q;
this.cap = this.fa * 1.25;
this.heavy = null;
} else if (this.fa < 0.0172 && q < Q_MAX && !this.heavy) to = Math.min(Q_MAX, q * 1.06);
if (to === q) {
this.fn = 20;
return;
}
this.view.quality = to;
this.fn = 0;
this.resize();
}
}
function showError(msg) {
$('errT').textContent = msg;
$('err').hidden = false;
}
function boot(start = (g) => requestAnimationFrame((t) => g.loop(t))) {
try {
const g = new Game();
document.body.classList.add('ready');
start(g);
return g;
} catch (e) {
showError('この端末では表示できませんでした。WebGL2に対応した、新しいブラウザで開いてください。');
throw e;
}
}
requestAnimationFrame(() => setTimeout(boot));
})();
