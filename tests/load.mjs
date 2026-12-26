// 重さの検査: 起動までの時間、1コマの計算と描画、30分ぶん遊んだ時の増え方。GPUの無い機械で測るので、時間は版どうしの比較にだけ使う
//   node tests/load.mjs [比べる版のURL]
import { readFileSync } from 'node:fs';
import { DIST, finish, launch, open, say, server } from './browser.mjs';
import { serve } from './serve.mjs';
const b = await launch(),
  other = process.argv[2],
  bots = readFileSync(new URL('./bots.mjs', import.meta.url), 'utf8').replace(/^export /gm, ''),
  mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
async function weigh(name, url) {
  const v = await open(b, { url, dpr: 2, q: 0.8 }),
    out = [];
  for (const [k, f] of [
    [
      '待機',
      () => {
        document.getElementById('go').click();
        __G.adv(1);
      },
    ],
    [
      'やりとり',
      () => {
        __G.go('madai');
        __G.adv(3);
      },
    ],
    [
      '釣果',
      () => {
        __G.sim.finish('caught', '');
        __G.adv(3);
      },
    ],
  ]) {
    await v.p.evaluate(f);
    const r = await v.p.evaluate(() => {
      const G = __G,
        gl = G.view.gl,
        px = new Uint8Array(4),
        d = [],
        c = [];
      const full = () => {
        G.draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      };
      full();
      for (let i = 0; i < 9; i++) {
        const t = performance.now();
        full();
        d.push(performance.now() - t);
      }
      for (let i = 0; i < 120; i++) {
        const t = performance.now();
        G.tick(1 / 60);
        c.push(performance.now() - t);
      }
      return { d, c };
    });
    out.push(`${k} 計算${mid(r.c).toFixed(2)}ms 描画${mid(r.d).toFixed(0)}ms`);
  }
  console.log(`     ${name}: ${out.join(' ／ ')}`);
  await v.c.close();
}
async function boot(name, url) {
  const t = [];
  for (let i = 0; i < 3; i++) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }),
      p = await c.newPage();
    await p.goto(url);
    await p.waitForFunction(() => document.body.classList.contains('ready'));
    t.push(await p.evaluate(() => performance.now()));
    await c.close();
  }
  console.log(`     ${name}: 遊べるまで${(mid(t) / 1000).toFixed(1)}秒（3回の中央値）`);
}
await weigh('この版', null);
if (other) await weigh('比べる版', other);
const pub = await serve(DIST('public'));
await boot('この版', `${pub.url}/`);
if (other) await boot('比べる版', other);
pub.close();

const v = await open(b, { q: 0.4 });
await v.p.evaluate(`${bots};window.__Bot=BotRunner`);
// performance.memory は大まかな値しか返さないので、開発者用の口から正確な量を読む
const snap = async () => {
  await v.cdp.send('HeapProfiler.collectGarbage');
  const { usedSize } = await v.cdp.send('Runtime.getHeapUsage');
  return {
    メモリMB: +(usedSize / 1048576).toFixed(2),
    ...(await v.p.evaluate(() => ({
      部品: document.querySelectorAll('*').length,
      粒: __G.view.pts.length,
      波紋: __G.view.rip.length,
    }))),
  };
};
await v.p.evaluate(() => {
  document.getElementById('go').click();
  __G.adv(2);
});
const s = [],
  res = {};
for (let k = 0; k < 7; k++) {
  if (k) {
    const r = await v.p.evaluate(() => {
      const G = __G,
        o = {},
        end = G.sim.time + 300; // 5分ぶん
      while (G.sim.time < end) {
        if (G.sim.bait) G.again();
        else G.restart(); // エサ切れ。納竿して出直す
        G.adv(1);
        G.pull = 0.3 + Math.random() * 0.6;
        G.tick(1 / 60);
        G.cast();
        if (!G.until((s) => s.state === 'drift' && s.bite.phase === 'bite' && s.bite.t > 0.3, 90)) continue;
        G.strike();
        const bot = new __Bot(G.sim, Math.random() < 0.8 ? 'hint' : 'brute');
        for (
          let i = 0;
          i < 12000 && !document.getElementById('result').classList.contains('on') && G.sim.state !== 'ready';
          i++
        ) {
          bot.step();
          G.tick(1 / 60);
          if (i % 30 === 0) G.draw();
        }
        o[G.sim.state] = (o[G.sim.state] || 0) + 1;
        G.adv(2);
      }
      return o;
    });
    for (const q in r) res[q] = (res[q] || 0) + r[q];
  }
  s.push(await snap());
  if (k % 2 === 0) console.log(`     ${k * 5}分`, JSON.stringify(s.at(-1)));
}
say(
  s.at(-1).メモリMB - s[1].メモリMB < 1.5 && s.at(-1).部品 <= s[1].部品 + 30,
  `30分ぶん遊んでもメモリが増え続けない（5分後${s[1].メモリMB}MB → 30分後${s.at(-1).メモリMB}MB） 勝負 ${JSON.stringify(res)}`,
);
say(!v.errs.length, `例外 ${v.errs.length}件 ${v.errs[0] || ''}`);
await b.close();
(await server()).close();
finish();
