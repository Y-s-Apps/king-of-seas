// 画面を通した通しプレイ。操作はすべて本物のタッチで行い、時計だけコマ送りにする（描画の速さに左右されない）
//   node tests/play.mjs
import { finish, launch, open, pool, say, server } from './browser.mjs';
const b = await launch(),
  SAVE = { 'mouittou.save': { mebaru: { n: 1, len: 20, kg: 0.2, st: 1 } } };
const look = (p, t) =>
  p.evaluate((t) => {
    __G.adv(t);
    const s = __G.sim;
    return {
      st: s.state,
      ph: s.bite?.phase,
      r: s.ratio || 0,
      pd: s.state === 'fight' ? s.pullDir(s.fish) : [0, 0],
      net: s.inNet,
      hold: s.input.hold,
      rx: s.input.rodX,
      ry: s.input.rodY,
      drag: s.input.drag,
      md: s.mode(),
    };
  }, t);
const mid = async (p, sel) => {
  const q = await p.locator(sel).boundingBox();
  return [q.x + q.width / 2, q.y + q.height / 2];
};
const must = (c, m) => {
  if (!c) throw new Error(`不成立: ${m}`);
};
// 題名の画面から、投げて、アワセて、掛けるところまで
async function hook(v, sp, k) {
  const { p, touch } = v;
  await p.evaluate(
    ([sp, k]) => {
      __G.sim.forceSpecies = sp;
      __G.sim.forceSize = 0.35 + 0.1 * (k % 4);
    },
    [sp, k],
  );
  await look(p, 0.6);
  await p.tap(`#tana button[data-i="${k % 3}"]`);
  await look(p, 0.05);
  must((await p.evaluate(() => __G.sim.tana)) === k % 3, 'タナの切り替え');
  await touch('touchStart', 195, 560);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', 195 + i * 3, 560 + i * 15);
    await look(p, 0.05);
  }
  await touch('touchEnd');
  let q = await look(p, 0.05);
  must(q.st === 'casting', `投げる ${q.st}`);
  for (let i = 0; i < 900 && !(q.st === 'drift' && q.ph === 'bite'); i++) {
    q = await look(p, 0.08);
    must(q.st !== 'ready', '勝手に回収された');
  }
  await look(p, 0.25);
  await touch('touchStart', 199, 720);
  await look(p, 0.03);
  for (let i = 1; i <= 3; i++) {
    await touch('touchMove', 199, 720 - i * 22);
    q = await look(p, 0.03);
  }
  must(q.st === 'fight', `アワセ ${q.st}`);
  await touch('touchEnd');
  return q;
}
const start = async () => {
  const v = await open(b, { save: SAVE });
  await v.p.touchscreen.tap(...(await mid(v.p, '#go')));
  await look(v.p, 1.2);
  return v;
};
const game = (how, sp, want, n = 1) =>
  Object.defineProperty(
    async () => {
      const v = await start(),
        { p, touch } = v;
      for (let k = 0; k < n; k++) {
        let q = await hook(v, sp, k),
          down = false,
          i = 0;
        const press = async (x, y) => {
            if (!down) await touch('touchStart', 199, 724);
            down = true;
            await touch('touchMove', 199 + x * 60, 724 - y * 60);
          },
          release = async () => {
            if (down) await touch('touchEnd');
            down = false;
          };
        if (how === '緩める') {
          const [x, y] = await mid(p, '#dragK');
          await touch('touchStart', x, y);
          for (let i = 1; i <= 8; i++) await touch('touchMove', x, y + i * 12);
          await touch('touchEnd');
          must((await look(p, 0.02)).drag < 0.05, 'つまみでドラグを緩める');
        }
        while (q.st === 'fight' && i++ < 1800) {
          if (how === '巻き続ける') await press(0, 0);
          else if (how === '緩める') await release();
          else if (q.net) {
            await release();
            await p.touchscreen.tap(...(await mid(p, '#netB')));
          } else if (q.hold ? q.r < 0.88 : q.r < 0.6) await press(-q.pd[0], -q.pd[1]);
          else await release();
          q = await look(p, 0.1);
        }
        await release();
        await look(p, 3);
        await v.wait(450);
        const r = await p.evaluate(
          (sp) => ({
            ...__G.sim.result,
            text: document.getElementById('result').innerText.replace(/\s*\n\s*/g, ' / '),
            rec: JSON.parse(localStorage.getItem('mouittou.save'))[sp],
          }),
          sp,
        );
        say(
          r.res === want && (want !== 'caught' || r.rec?.n >= 1),
          `${how} ${r.fightT.toFixed(0)}秒: ${r.text.slice(0, 95)}`,
        );
        await p.tap('#again');
        must((await look(p, 0.8)).st === 'ready', 'もう一投で構えに戻る');
      }
      if (v.errs.length) say(false, `エラー ${v.errs[0]}`);
      await v.c.close();
    },
    'name',
    { value: `${how} ${sp}` },
  );
async function 操作部品() {
  const v = await start(),
    { p, touch } = v;
  await hook(v, 'madai', 0);
  await touch('touchStart', 199, 724);
  let q = await look(p, 0.1);
  must(q.md === 'reel', '真ん中を押すと巻く');
  for (const [x, y, a] of [
    [-1, 0, 'rx'],
    [1, 0, 'rx'],
    [0, 1, 'ry'],
    [0, -1, 'ry'],
  ]) {
    await touch('touchMove', 199 + x * 60, 724 - y * 60);
    q = await look(p, 0.1);
    must(q.md === 'brace' && Math.sign(q[a]) === (x || y), `倒す ${x},${y}`);
    await touch('touchMove', 199, 724);
    q = await look(p, 0.05);
    must(q.md === 'reel', '真ん中へ戻すと巻く');
  }
  const [dx] = await mid(p, '#drag'),
    d0 = q.drag;
  for (let i = 1; i <= 6; i++) await touch('touchMove', 199 + ((dx - 199) * i) / 6, 724);
  await touch('touchMove', dx, 664);
  q = await look(p, 0.05);
  must(q.hold && q.drag > d0 + 0.2, `指を離さずドラグ ${d0}→${q.drag}`);
  await touch('touchEnd');
  await p.evaluate(() => __G.setSide(1));
  await look(p, 0.3);
  must((await p.locator('#drag').boundingBox()).x < 60, '左手用の配置');
  say(!v.errs.length, '親指1本の部品: 押す=巻く、4方向へ倒す、離さずにドラグを動かす、左右の入れ替え');
  await v.c.close();
}
await pool(
  [
    操作部品,
    game('さばく', 'kurodai', 'caught', 2),
    game('さばく', 'hiramasa', 'caught'),
    game('さばく', 'suzuki', 'caught'),
    game('巻き続ける', 'hiramasa', 'broken'),
    game('巻き続ける', 'ishidai', 'broken'),
    game('緩める', 'kurodai', 'hookout'),
  ],
  4,
);
await b.close();
(await server()).close();
finish();
