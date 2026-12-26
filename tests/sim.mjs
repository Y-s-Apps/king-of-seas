// 描画なしの自動プレイ。3つの遊び方 × 全魚種で、投げる→アタリ→アワセ→やりとり→取り込み を最後まで回す
//   node tests/sim.mjs [1魚種あたりの回数=60]
import { createHash } from 'node:crypto';
import { CFG, GEDO, Sim, SPECIES } from '../src/core.js';
import { BotRunner } from './bots.mjs';

const N = +(process.argv[2] || 60),
  DT = 1 / 120;
let bad = 0;
const say = (ok, m) => {
  if (!ok) bad++;
  console.log(ok ? 'OK ' : 'NG ', m);
};
function play(bot, sp, seed) {
  const s = new Sim({ seed, forceSpecies: sp, tod: 5.8 }),
    run = new BotRunner(s, bot),
    ev = {};
  let at = null,
    n = 0,
    sum = 0,
    deep = 0;
  for (let i = 0; i < 48000; i++) {
    if (s.state === 'ready' && s.time > 0.5) s.cast(0.3 + (0.5 * ((seed * 7) % 10)) / 10, 0.1);
    run.step();
    s.step(DT);
    for (const e of s.drain()) {
      const k = e.type === 'act' ? e.act : e.type;
      ev[k] = (ev[k] || 0) + 1;
      if (e.type === 'bite') at = s.time + 0.3;
    }
    if (at && s.time >= at) {
      s.strike();
      at = null;
    }
    if (s.state === 'fight') {
      n++;
      sum += s.T;
      deep = Math.max(deep, -s.fish.y);
    }
    if (s.result) return { ...s.result, ev, deep, meanT: sum / n };
  }
  return { res: 'timeout', ev, deep, meanT: sum / n, fightT: s.fightT, maxT: 0, maxRun: 0 };
}
const print = createHash('sha256'),
  OLD = new Set(['mebaru', 'kurodai', 'madai', 'suzuki', 'ishidai', 'hiramasa']); // 指紋は、前の版からいる6種だけで取る
for (const [bot, name, want] of [
  ['skilled', '竿さばきと張りを守る', 'caught'],
  ['brute', '巻き続ける', 'broken'],
  ['slack', '緩めて放っておく', 'hookout'],
]) {
  console.log(`\n${name}（${N}回ずつ）`);
  const rate = {},
    got = {};
  for (const sp of SPECIES) {
    const rs = Array.from({ length: N }, (_, i) => play(bot, sp.id, 1000 + i * 17)),
      c = (k) => rs.filter((r) => r.res === k).length,
      avg = (f) => rs.reduce((a, r) => a + (f(r) || 0), 0) / N,
      ev = (k) => avg((r) => r.ev[k]).toFixed(1);
    rate[sp.id] = c(want) / N;
    got[sp.id] = c('caught');
    if (c('timeout')) say(false, `${sp.name}で決着しない勝負 ${c('timeout')}`);
    if (OLD.has(sp.id)) for (const r of rs) print.update(`${r.res}${r.len}${r.fightT?.toFixed(4)}${r.maxT?.toFixed(4)}`);
    console.log(
      `  ${sp.name.padEnd(5, '　')} 釣れた${c('caught')} 糸切れ${c('broken')} バラシ${c('hookout')} | ${avg((r) => r.fightT).toFixed(0)}秒 平均張力${avg((r) => r.meanT).toFixed(2)}kg 最大${avg((r) => r.maxT).toFixed(2)}kg 走り${avg((r) => r.maxRun).toFixed(1)}m 深さ${avg((r) => r.deep).toFixed(1)}m | 横走り${ev('dash')} 突っ込み${ev('dive')} 首振り${ev('knock')} 跳ね${ev('jump')}`,
    );
  }
  const least = (Math.min(...SPECIES.map((s) => rate[s.id])) * 100).toFixed(0),
    big = ['madai', 'suzuki', 'ishidai', 'hiramasa'];
  if (bot === 'skilled') say(least >= 90, `守れば、どの魚も9割以上釣れる（最低${least}%）`);
  if (bot === 'brute')
    say(
      big.every((k) => got[k] === 0) && got.mebaru > N * 0.9,
      `巻き続けると、大物は糸切れかバラシで1匹も釣れない（小さいメバルだけは寄る）`,
    );
  if (bot === 'slack')
    say(
      !Object.values(got).some(Boolean) && rate.mebaru > 0.9 && rate.suzuki > 0.9,
      '緩めたままだと針が外れる。よく走るマダイとヒラマサには糸を全部出されて切られることが多い',
    );
}
const mark = print.digest('hex').slice(0, 16);
if (N === 60) say(mark === 'ffdc666e7225b88b', `前からいる6種の勝負は、v3.1と1つも変わっていない（指紋 ${mark}）`);
console.log(`\n狙う魚${SPECIES.length - GEDO.length}種、外道${GEDO.length}種 勝負の指紋 ${mark} 糸の強さ${CFG.lineStrength}kg`);
process.exitCode = bad ? 1 : 0;
