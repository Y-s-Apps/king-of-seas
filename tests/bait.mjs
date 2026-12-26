// エサと外道の検査: 何をするとエサが減り、何をしても減らないか。外道をかわす人ほど、1回の釣行で多く釣れるか
//   node tests/bait.mjs [釣行の回数=60]
import { CFG, GEDO, Sim, SP, SPECIES, TARGETS, gedoShare, spotOdds } from '../src/core.js';
import { BotRunner } from './bots.mjs';
import { finish, launch, open, pool, say, server } from './browser.mjs';
const N = +(process.argv[2] || 60),
  DT = 1 / 120,
  J = JSON.stringify;

// ---- 1) 決まり（描画なし）
function cast(sp, seed = 5) {
  const s = new Sim({ seed, forceSpecies: sp, tod: 6 });
  for (let i = 0; i < 100; i++) s.step(DT);
  s.cast(0.4, 0);
  return s;
}
const until = (s, f, max = 120) => {
  for (let i = 0; i < max / DT; i++) {
    s.step(DT);
    if (f(s)) return true;
  }
  return false;
};
{
  const off = [];
  for (const sp of SPECIES) {
    const s = cast(sp.id);
    until(s, () => s.bite?.phase === 'bite');
    until(s, () => s.bite.t > 0.3);
    s.strike();
    s.finish('caught', '');
    const want = sp.gedo || 1;
    if (s.bait !== CFG.bait - want || J(s.result.bait) !== J({ from: CFG.bait, to: CFG.bait - want })) off.push(sp.name);
  }
  say(
    !off.length,
    `釣ると、狙う魚${TARGETS.length}種はエサ1つ、外道は${GEDO.map((s) => `${s.name}${s.gedo}`).join('・')}つ減る ${off}`,
  );
}
{
  // 下へはじく。外道ならいつでもエサは減らない。本命だと1つ取られる
  const go = (sp, phase, seed) => {
      const s = cast(sp.id, seed);
      until(s, () => s.bite?.phase === phase && s.bite.t > 0.25); // 人が気づいてから動くまでの遅れ
      s.drain();
      s.pullAway();
      return [CFG.bait - s.bait, s.bite.phase, s.drain().map((x) => x.type)];
    },
    off = [];
  for (const sp of SPECIES)
    for (const phase of sp.nib[0] ? ['nibble', 'bite'] : ['bite'])
      for (let k = 0; k < 10; k++) {
        const [n, ph, e] = go(sp, phase, 40 + k);
        if (n !== (sp.gedo ? 0 : 1) || ph !== 'wait' || !e.includes(sp.gedo ? 'dodge' : 'spook')) off.push(`${sp.name}${phase}`);
      }
  say(!off.length, `下へはじくと、外道5種はつつき中でも沈んだ後でもエサが減らず、狙う魚は1つ取られて離れる ${off}`);
}
{
  // 親指を置いて待つだけでは、本命は逃げない（v4の長押しかわしの直し）
  const off = [];
  for (const sp of TARGETS)
    for (let k = 0; k < 10; k++) {
      const s = cast(sp.id, 60 + k);
      until(s, () => s.bite?.phase === (sp.nib[0] ? 'nibble' : 'bite'));
      s.input.hold = true;
      if (!until(s, () => s.bite.phase === 'bite', 20)) off.push(sp.name);
    }
  say(!off.length, `つつきの間ずっと押していても、本命は逃げずに食い込む（10種×10回） ${off}`);
}
{
  // 取られる、早アワセ、回収、逃げられる、で減る数
  const a = cast('mejina');
  until(a, () => a.events.some((e) => e.type === 'stolen'));
  const stolen = CFG.bait - a.bait;
  const b = cast('mejina');
  until(b, () => b.bite?.phase === 'nibble');
  b.strike();
  const early = CFG.bait - b.bait;
  const c = cast('mejina');
  until(c, () => c.bite?.phase === 'wait');
  c.retrieve();
  until(c, () => c.state === 'ready');
  const back = CFG.bait - c.bait;
  const mid = ['mejina', 'fugu'].map((sp) => {
    const d = cast(sp);
    until(d, () => d.bite?.phase === 'nibble');
    d.retrieve(); // 魚を見てから回収して選り好みすると、かわすのと同じ
    return CFG.bait - d.bait;
  });
  const lost = ['broken', 'hookout'].map((res) => {
    const d = cast('mejina');
    until(d, () => d.bite?.phase === 'bite');
    d.strike();
    d.finish(res, 'x');
    return CFG.bait - d.bait;
  });
  say(
    stolen === 1 && early === 1 && back === 0 && `${mid}` === '1,0' && lost.every((x) => x === 1),
    `エサ取られ${stolen}、早アワセ${early}、逃げられる${lost}、投げ直し${back}、つつかれている間の投げ直し（本命,外道）${mid}`,
  );
}
{
  const s = cast('mebaru');
  s.gentle = true;
  until(s, () => s.events.filter((e) => e.type === 'stolen').length > 2, 300);
  say(s.bait === CFG.bait, '最初の1匹を釣るまでは、アワセに失敗してもエサは減らない');
}
{
  const s = cast('mejina');
  s.bait = 1;
  until(s, () => s.events.some((e) => e.type === 'nobait'));
  s.retrieve();
  until(s, () => s.state === 'ready');
  say(s.bait === 0 && s.cast(0.5, 0) === false, 'エサが0になると、もう投げられない');
}
// ---- 2) 外道の多い少ないの出方
{
  const at = (band, tana, d, hot) => (gedoShare(band, tana, d, hot) * 100).toFixed(0);
  say(
    +at('day', 0, 11, false) > +at('dawn', 1, 24, false) && +at('day', 1, 24, true) < +at('day', 1, 24, false),
    `外道の割合: 日中の磯際の浅いタナ${at('day', 0, 11, false)}%、朝まずめの沖の中層${at('dawn', 1, 24, false)}%、日中の沖${at('day', 1, 24, false)}%→潮目の中${at('day', 1, 24, true)}%`,
  );
}
{
  // 時間帯4つ×タナ3つ×距離5つの、すべての場所で
  const BIG = ['madai', 'suzuki', 'ishidai', 'hiramasa'],
    out = [],
    big = [];
  for (const band of ['dawn', 'day', 'dusk', 'night'])
    for (const tana of [0, 1, 2])
      for (const d of [11, 16, 21, 26, 32]) {
        out.push(gedoShare(band, tana, d));
        big.push(BIG.reduce((a, id) => a + spotOdds(id, band, tana, d), 0));
      }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length) * 100;
  say(
    Math.max(...out) < 0.43 && avg(out) > 18 && avg(out) < 25 && avg(big) > 29 && avg(big) < 36,
    `60か所の平均で、外道${avg(out).toFixed(0)}%（最大${(Math.max(...out) * 100).toFixed(0)}%）、大物4種${avg(big).toFixed(0)}%`,
  );
}
// ---- 3) 1回の釣行を最後まで。どの遊び方が得になるか。spot を渡すと、ずっと同じ場所で釣る
function trip(style, seed, spot) {
  const s = new Sim({ seed, tod: spot ? spot.h : 5.8 + (seed % 4) * 5.5, ...(spot ? { todRate: 0 } : {}) }),
    run = new BotRunner(s, 'skilled'),
    o = { n: 0, kg: 0, g: 0, bad: 0, dodge: 0, t: 0 };
  let at = null,
    seen = 0;
  if (spot) s.tana = spot.tana;
  for (let i = 0; i < 480000; i++) {
    if (!s.bait && (s.state === 'ready' || s.bite.phase === 'empty')) break; // ゲームでも、ここで納竿になる
    if (s.state === 'ready') {
      if (s.time > 0.5) s.cast(spot ? spot.pull : 0.25 + 0.6 * ((i * 0.618) % 1), 0.1);
    }
    run.step();
    if (s.state === 'drift') {
      const on = s.bite.phase === 'nibble' || s.bite.phase === 'bite',
        no = on && (style === '全部かわす' ? s.bite.phase === 'nibble' : style === 'かわす' && s.fish?.sp.gedo);
      seen = no ? seen + DT : 0;
      if (seen > 0.5) s.pullAway();
    }
    s.step(DT);
    for (const e of s.drain()) {
      if (e.type === 'bite' && (style === '見分けない' || !SP[e.sp].gedo)) at = s.time + 0.3;
      if (e.type === 'dodge') o.dodge++;
    }
    if (at && s.time >= at) {
      s.strike();
      at = null;
    }
    const r = s.result;
    if (r) {
      const g = SP[r.sp].gedo;
      if (g) {
        o.g++;
        o.bad += r.bait.from - r.bait.to;
      } else if (r.res === 'caught') {
        o.n++;
        o.kg += r.kg;
      }
      s.result = null;
      s.toReady();
    }
  }
  o.t = s.time;
  o.left = s.bait;
  return o;
}
{
  const R = {};
  for (const style of ['見分けない', '見送る', 'かわす', '全部かわす']) {
    const a = Array.from({ length: N }, (_, i) => trip(style, 100 + i * 7)),
      m = (k) => a.reduce((t, o) => t + o[k], 0) / N;
    R[style] = { n: m('n'), kg: m('kg'), end: a.every((o) => o.left === 0), t: m('t') };
    console.log(
      `  ${style.padEnd(5, '　')} 狙う魚${m('n').toFixed(1)}匹 ${m('kg').toFixed(1)}kg 外道${m('g').toFixed(1)}匹（エサ${m('bad').toFixed(1)}つ） かわした${m('dodge').toFixed(1)}回 ${(m('t') / 60).toFixed(1)}分`,
    );
  }
  say(
    Object.values(R).every((r) => r.end),
    `どの遊び方でも、釣行は必ずエサ切れで終わる（各${N}回）`,
  );
  say(
    R.見送る.n > R.見分けない.n * 1.15 && R.かわす.n > R.見送る.n * 1.1,
    `外道を見分けるほど釣れる（匹数 ${R.見分けない.n.toFixed(1)} → ${R.見送る.n.toFixed(1)} → ${R.かわす.n.toFixed(1)}）`,
  );
  say(
    R.全部かわす.kg < R.かわす.kg * 0.7,
    `つつく魚を全部かわして大物だけ待つのは、得にならない（${R.全部かわす.kg.toFixed(1)}kg、見分ける人は${R.かわす.kg.toFixed(1)}kg）`,
  );
  // 外道がいちばん多い場所（日中、磯際、浅いタナ）で、何でもアワセる人
  const w = Array.from({ length: N }, (_, i) => trip('見分けない', 500 + i * 7, { h: 12, tana: 0, pull: 0.12 })),
    mean = w.reduce((t, o) => t + o.n, 0) / N,
    few = w.filter((o) => o.n <= 2).length / N;
  say(mean >= 4 && few < 0.25, `外道がいちばん多い場所で何でもアワセても、平均${mean.toFixed(1)}匹。2匹以下で終わる釣行は${(few * 100).toFixed(0)}%`);
}

// ---- 4) 画面を通して（操作は本物のタッチ）
const b = await launch(),
  OLD = {
    'mouittou.save': {
      mebaru: { n: 12, len: 27.4, kg: 0.38, st: 7 },
      hiramasa: { n: 1, len: 100, kg: 9, st: 4, rev: 2 },
      rival: { sp: 'madai', len: 70, zone: 2, met: 3 },
    },
  },
  look = (v) =>
    v.p.evaluate(() => ({
      st: __G.sim.state,
      bait: __G.sim.bait,
      hud: document.getElementById('baitN').textContent,
      hint: document.getElementById('hint').innerText.trim(),
      msg: document.getElementById('msg').innerText.replace(/\s*\n\s*/g, '／'),
      trip: __G.tripEnd,
      res: (document.querySelector('#result.on')?.innerText || '').replace(/\s*\n\s*/g, ' '),
      rec: JSON.parse(localStorage.getItem('mouittou.save')),
    })),
  // 竿を出して、つつかれるところまで
  nibble = (v, sp) =>
    v.p.evaluate((sp) => {
      const s = __G.sim;
      s.forceSpecies = sp;
      s.forceSize = 0.5;
      s.wind.s = 1;
      __G.adv(0.6);
      __G.pull = 0.5;
      __G.cast();
      __G.until((s) => s.state === 'drift' && s.bite.phase === 'nibble');
      __G.adv(0.2);
    }, sp);
await pool(
  [
    async () => {
      // 画面の文のとおりに指を動かす人が、外道でエサを失わないか。文が「上へ」なら上へ、「下へ」なら下へはじき、どちらも無ければ何もしない
      const v = await open(b, { save: OLD }),
        flick = async (dir) => {
          await v.touch('touchStart', 199, 640);
          for (let i = 1; i <= 4; i++) {
            await v.touch('touchMove', 199, 640 + dir * 18 * i);
            await v.p.evaluate(() => __G.adv(0.033));
          }
          await v.touch('touchEnd');
          await v.p.evaluate(() => __G.adv(0.1));
        },
        o = [],
        told = [];
      let bad = 0,
        n = 0;
      await v.p.tap('#go');
      // [魚, かわした回数, どちらの文で動くか]
      for (const [sp, dodge, at] of ['fugu', 'suzume', 'kyusen', 'aigo', 'bora'].flatMap((sp) => [
        [sp, 0, 'nibble'],
        [sp, 0, 'bite'],
        [sp, 3, 'bite'],
      ])) {
        await v.p.evaluate((d) => {
          __G.rec.dodge = d;
          __G.sim.bait = 12;
          for (const e of document.querySelectorAll('#msg b, #msg span')) e.textContent = '';
        }, dodge);
        await nibble(v, sp);
        if (at === 'bite') await v.p.evaluate(() => (__G.until((s) => s.bite.phase === 'bite'), __G.adv(0.5)));
        const a = await look(v),
          dir = /上へはじ/.test(a.hint) ? -1 : /下へはじ/.test(a.hint) ? 1 : 0;
        if (dir) await flick(dir);
        const c = await look(v);
        n++;
        if (dir < 0 || c.st !== 'drift' || c.bait !== 12 || (dir > 0 && !/かわした/.test(c.msg))) bad++;
        if (dodge && !dir) told.push(a.hint);
        o.push(`${sp}「${a.hint}」`);
        await v.p.evaluate(() => {
          __G.sim.fish = null;
          __G.sim.retrieve();
          __G.until((s) => s.state === 'ready', 8);
        });
      }
      console.log(`     ${o.join(' ')}`);
      say(!bad && told.length === 5, `画面の文のとおりに指を動かしても、外道にはエサを取られない（外道5種×3場面、失敗${bad}/${n}）`);
      say(
        J((await look(v)).rec.hiramasa) === J(OLD['mouittou.save'].hiramasa) && !v.errs.length,
        `前の版の記録は、遊んだ後もそのまま ${v.errs[0] || ''}`,
      );
      await v.c.close();
    },
    async () => {
      // つつきが見えてから親指を置き、沈んだら上へはじく人が、本命を掛けられるか（v4では0.5秒で逃げた）
      const v = await open(b, { save: OLD }),
        o = [];
      await v.p.tap('#go');
      for (const sp of ['kurodai', 'mejina', 'madai']) {
        await nibble(v, sp);
        await v.touch('touchStart', 199, 700);
        await v.p.evaluate(() => (__G.until((s) => s.bite.phase === 'bite', 20), __G.adv(0.3)));
        for (let i = 1; i <= 3; i++) {
          await v.touch('touchMove', 199, 700 - i * 22);
          await v.p.evaluate(() => __G.adv(0.03));
        }
        const c = await look(v);
        await v.touch('touchEnd');
        o.push(`${sp} ${c.st} エサ${c.bait}`);
        await v.p.evaluate(() => {
          __G.toTitle();
          document.getElementById('go').click();
          __G.adv(0.3);
        });
      }
      say(o.every((x) => /fight エサ12/.test(x)), `つつきを見て親指を置いても、そのまま掛けられる（${o.join('、')}）`);
      // 初めて外道に会う人には、言葉の意味を先に伝える
      await v.p.evaluate(() => {
        const s = __G.sim;
        s.forceSpecies = 'fugu';
        __G.adv(0.6);
        __G.pull = 0.5;
        __G.cast();
        __G.until((s) => s.state === 'drift' && s.bite.phase === 'approach');
        __G.adv(0.3);
      });
      const t = await look(v);
      say(/外道/.test(t.msg) && /げどう.*狙っていない魚.*エサ/.test(t.msg), `初めての外道の前に、読みと意味が出る「${t.msg}」`);
      say(!v.errs.length, `エラーなし ${v.errs[0] || ''}`);
      await v.c.close();
    },
    async () => {
      // 待っている間の長押しは「誘い」。置いたままにしても1回ぶんで止まり、仕掛けは寄ってこない
      const v = await open(b, { save: OLD });
      await v.p.tap('#go');
      const at = (s) =>
        v.p.evaluate((s) => {
          __G.adv(s);
          const q = __G.sim;
          return { w: q.bite?.wait, d: Math.hypot(q.rig.x, q.rig.z), st: q.state, reel: q.reelV, m: document.getElementById('msg').innerText };
        }, s);
      await v.p.evaluate(() => {
        __G.sim.forceSpecies = 'mejina';
        __G.adv(0.6);
        __G.pull = 0.3;
        __G.cast();
        __G.until((s) => s.state === 'drift' && s.bite.phase === 'wait');
        __G.sim.bite.wait = 60;
      });
      const a = await at(0);
      await v.touch('touchStart', 199, 640);
      const c = await at(1.2),
        d = await at(15);
      await v.touch('touchEnd');
      say(
        a.w - c.w > 2.5 && /誘い/.test(c.m) && a.d - c.d > 0.4 && d.st === 'drift' && d.reel === 0,
        `長押しで誘いが効く（アタリまでの待ちが1.6秒縮む）。置いたままにしても1回ぶん（${(a.d - c.d).toFixed(1)}m）で止まり、15秒後も回収にならない`,
      );
      say(!v.errs.length, `エラーなし ${v.errs[0] || ''}`);
      await v.c.close();
    },
    async () => {
      // エサ4つから: 外道を釣る → まとめ → もう一度出る
      const v = await open(b, { save: OLD });
      await v.p.tap('#go');
      await v.p.evaluate(() => (__G.sim.bait = 4));
      const win = async (sp) => {
        await v.p.evaluate((sp) => {
          __G.go(sp);
          __G.sim.finish('caught', '');
          __G.adv(3);
        }, sp);
        await v.wait(450);
        return look(v);
      };
      const a = await win('isaki');
      await v.p.tap('#again');
      await v.p.evaluate(() => __G.adv(0.5));
      const c = await win('fugu');
      say(
        /イサキ/.test(a.res) && a.bait === 3 && /外道 フグ/.test(c.res) && /見分け方/.test(c.res) && c.bait === 0 && /釣行のまとめ/.test(c.res),
        `外道の画面「${c.res}」`,
      );
      await v.p.tap('#again');
      await v.p.evaluate(() => __G.adv(0.5));
      await v.wait(450);
      const t = await look(v);
      say(
        t.trip && /納竿.*1匹.*イサキ 1/.test(t.res) && /外道に取られたエサ 3つ/.test(t.res) && t.rec.best?.n === 1,
        `釣行のまとめ「${t.res}」`,
      );
      const st = await v.p.evaluate(() => {
        const s = __G.sim,
          tod = s.tod;
        __G.pull = 0.6;
        __G.cast();
        __G.pull = 0;
        return [s.state, __G.openMenu() || false, tod];
      });
      await v.p.tap('#again');
      await v.p.evaluate(() => __G.adv(0.8));
      const r = await look(v);
      say(
        st[0] === 'ready' && !st[1] && r.st === 'ready' && r.bait === CFG.bait && r.hud === String(CFG.bait) && !r.trip,
        `まとめの間は投げられず、ポーズも開かない。「もう一度出る」でエサ${r.hud}に戻る`,
      );
      say(!v.errs.length, `エラーなし ${v.errs[0] || ''}`);
      await v.c.close();
    },
    async () => {
      // 最後のエサを取られたら、自動で納竿へ。題名へ戻って出直すと、エサは満タン
      const v = await open(b, { save: OLD });
      await v.p.tap('#go');
      await v.p.evaluate(() => (__G.sim.bait = 1));
      await nibble(v, 'suzume');
      const a = await v.p.evaluate(() => {
        __G.until((s) => s.bite.phase === 'empty', 30);
        __G.adv(0.2);
        const m = document.getElementById('msg').innerText;
        __G.adv(3);
        return m;
      });
      await v.wait(450);
      const t = await look(v);
      say(/エサ切れ/.test(a) && t.trip && /狙う魚は釣れなかった|いちばん重い/.test(t.res), `最後のエサを取られる「${a.replace(/\s+/g, ' ')}」→「${t.res}」`);
      await v.p.tap('#home');
      await v.p.evaluate(() => __G.adv(1));
      await v.wait(500);
      await v.p.tap('#go');
      await v.p.evaluate(() => __G.adv(1));
      const r = await look(v);
      say(r.st === 'ready' && r.bait === CFG.bait && !r.trip && !r.res.includes('納竿'), `題名の画面から出直すと、エサ${r.hud}で始まる`);
      say(!v.errs.length, `エラーなし ${v.errs[0] || ''}`);
      await v.c.close();
    },
  ],
  4,
);
await b.close();
(await server()).close();
finish();
