// 音の検査: 触れるまで鳴らない、隠れたら止まる、隠れている間に予約しない、戻ったら鳴る、くり返しても重ならない
// iPhoneの「再生中と言うのに時計が進まない」不具合は、同じ状態を作って確かめる（実機では未確認）
//   node tests/sound.mjs
import { finish, launch, open as openPage, pool, say, server } from './browser.mjs';
const b = await launch();
async function visit() {
  const v = await openPage(b, {
    w: 320,
    h: 568,
    manual: false,
    init: () => {
      window.__n = { made: 0, hidden: 0 }; // 予約された音の数
      const isHid = () => window.__hid ?? document.hidden;
      for (const k of ['createOscillator', 'createBufferSource']) {
        const o = AudioContext.prototype[k];
        AudioContext.prototype[k] = function () {
          window.__n.made++;
          if (isHid()) window.__n.hidden++;
          return o.call(this);
        };
      }
      const real = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hid ?? real.call(document) });
      window.__hide = (v) => {
        window.__hid = v;
        document.dispatchEvent(new Event('visibilitychange'));
      };
      window.__level = async () => {
        const a = window.__G.audio,
          c = a.ctx;
        if (a.__c !== c) {
          a.__an = c.createAnalyser();
          a.__an.fftSize = 2048;
          a.out.connect(a.__an);
          a.__c = c;
          await new Promise((r) => setTimeout(r, 120));
        }
        const d = new Float32Array(2048);
        a.__an.getFloatTimeDomainData(d);
        return {
          st: c.state,
          t: c.currentTime,
          gain: a.out.gain.value,
          rms: Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length),
          live: a.live.size,
          stuck: !!a.stuck,
        };
      };
    },
  });
  await v.p.evaluate(() => {
    __G.view.render = () => {};
  }); // 絵は描かず、音だけを見る
  return v;
}
const L = (v) => v.p.evaluate(() => __level()),
  hide = (v, on) => v.p.evaluate((on) => __hide(on), on),
  end = async (v, name) => {
    say(!v.errs.length, `${name}: 画面のエラー ${v.errs.length}件 ${v.errs[0] || ''}`);
    await v.c.close();
  };
const loud = (q) => q.st === 'running' && q.rms > 0.002 && q.gain > 0.7;

await pool(
  [
    async function 止まると戻る() {
      const v = await visit(),
        { p, wait } = v;
      say(await p.evaluate(() => !__G.audio.ctx), '触れるまでは音を作らない');
      await p.tap('#go');
      await wait(900);
      let q = await L(v);
      say(loud(q), `触れたあと波の音が鳴る（大きさ${q.rms.toFixed(4)}）`);
      await p.evaluate(() => {
        __G.audio.win(true);
        __G.audio.lose();
      });
      await hide(v, true);
      await wait(260);
      q = await L(v);
      say(
        q.st === 'suspended' && q.gain === 0 && q.live === 0,
        `隠れて0.3秒以内に止まる（${q.st}、音量${q.gain}、鳴りかけの音${q.live}）`,
      );
      await p.evaluate(() => {
        __n.hidden = 0;
        const g = __G;
        g.audio.splash(1);
        g.audio.bite();
        g.audio.win(true);
        g.audio.tick();
        g.audio.update(g.sim, 0.1);
        g.audio.start();
      });
      await wait(700);
      const z = await L(v);
      say(
        (await p.evaluate(() => __n.hidden)) === 0 && z.t === q.t && z.st === 'suspended',
        '隠れている間は、鳴らす命令が来ても予約0件で、起きない',
      );
      await hide(v, false);
      await wait(1000);
      q = await L(v);
      say(loud(q), `戻って1秒で波の音が戻る（大きさ${q.rms.toFixed(4)}）`);
      const made = await p.evaluate(() => __n.made);
      for (let i = 0; i < 10; i++) {
        await hide(v, true);
        await wait(40 + i * 30);
        await hide(v, false);
        await wait(i % 2 ? 60 : 420);
      }
      await wait(1000);
      let mx = 0;
      for (let i = 0; i < 5; i++) {
        mx = Math.max(mx, (await L(v)).rms);
        await wait(60);
      }
      say(
        loud(await L(v)) && mx < 0.2 && (await p.evaluate(() => __n.made)) - made < 40,
        `10回くり返しても重ならない（大きさの最大${mx.toFixed(4)}）`,
      );
      await p.tap('#menuB'); // 音の入切はポーズの中にある
      await p.tap('#snd');
      await wait(400);
      await hide(v, true);
      await wait(200);
      await hide(v, false);
      await wait(1000);
      q = await L(v);
      say(q.gain < 0.01 && q.rms < 0.002, '消音にした人は、戻っても消音のまま');
      await p.tap('#snd');
      await wait(500);
      say((await L(v)).gain > 0.7, '消音を解くと鳴る（ポーズを開いたまま確かめられる）');
      await p.tap('#resume');
      for (const [n, f] of [
        ['pagehide', () => dispatchEvent(new Event('pagehide'))],
        ['freeze', () => document.dispatchEvent(new Event('freeze'))],
      ]) {
        await p.evaluate(f);
        await wait(200);
        const a = await L(v);
        await p.evaluate(() => dispatchEvent(new Event('pageshow')));
        await wait(1000);
        say(a.st === 'suspended' && loud(await L(v)), `${n} の合図だけでも止まり、pageshow で戻る`);
      }
      await end(v, '音');
    },
    async function iPhoneの不具合の再現() {
      const v = await visit(),
        { p, wait } = v;
      await p.tap('#go');
      await wait(600);
      await p.evaluate(() => {
        const x = __G.audio.ctx,
          get = (k) => Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, k).get,
          ct = get('currentTime'),
          st = get('state'),
          rs = x.resume.bind(x),
          su = x.suspend.bind(x);
        let froze = null,
          need = 1;
        window.__heal = 0;
        x.suspend = () => {
          if (froze !== null) window.__heal++;
          return su();
        };
        x.resume = () => {
          if (window.__heal >= need) froze = null;
          return rs();
        };
        window.__freeze = (n) => {
          froze = ct.call(x);
          window.__heal = 0;
          need = n;
        };
        Object.defineProperty(x, 'currentTime', { get: () => froze ?? ct.call(x) });
        Object.defineProperty(x, 'state', { get: () => (froze !== null ? 'running' : st.call(x)) });
      });
      await p.evaluate(() => {
        __hide(true);
        __freeze(1);
      });
      await wait(200);
      await p.evaluate(() => {
        window.__heal = 0;
        __hide(false);
      });
      await wait(1500);
      let q = await L(v);
      say(
        q.gain > 0.7 && !q.stuck,
        `「再生中」のまま時計が止まっても、止めて起こし直して1.5秒以内に戻る（${await p.evaluate(() => __heal)}回）`,
      );
      await p.evaluate(() => {
        __hide(true);
        __freeze(99);
      });
      await wait(200);
      await hide(v, false);
      await wait(2600);
      const stuck = await p.evaluate(() => __G.audio.stuck);
      await p.touchscreen.tap(160, 300);
      await wait(900);
      q = await L(v);
      say(
        stuck && loud(q) && !q.stuck,
        `何度起こしても戻らない時は、次に画面へ触れた時に作り直して鳴る（大きさ${q.rms.toFixed(4)}）`,
      );
      await p.evaluate(() => __G.audio.ctx.suspend());
      await wait(1300);
      say(loud(await L(v)), '画面が見えているのに外から止められた時（電話など）も、自分で戻る');
      await end(v, 'iPhoneの不具合');
    },
    async function 遊んでいる途中の中断() {
      const v = await visit(),
        { p, wait } = v;
      await p.tap('#go');
      await wait(300);
      await p.evaluate(() => {
        __G.go('madai');
        __G.touch = { id: 1, x: 0, y: 0, h: [] };
        __G.sim.input.hold = true;
        __G.adv(1.5);
      });
      const t = () => p.evaluate(() => __G.sim.fightT),
        on = () => p.evaluate(() => document.getElementById('pause').classList.contains('on'));
      await hide(v, true);
      const t0 = await t();
      await wait(300);
      await hide(v, false);
      await wait(1200);
      say(
        (await t()) === t0 && (await on()) && loud(await L(v)),
        'やりとり中に隠れると止まり、戻っても「押して再開」のまま魚は動かない（波の音は戻る）',
      );
      await v.touch('touchStart', 150, 470);
      await wait(500);
      say(
        (await t()) > t0 && !(await on()) && (await p.evaluate(() => __G.sim.input.hold || __G.sim.state !== 'fight')),
        '押すと、そのまま巻く操作になって続きから始まる',
      );
      await v.touch('touchEnd');
      await p.evaluate(() => __G.go('madai', false));
      await hide(v, true);
      await wait(300);
      const r = await p.evaluate(() => {
        __hide(false);
        const s = __G.sim,
          t0 = s.time;
        __G.until((s) => s.bite.phase === 'bite', 6);
        return { after: s.time - t0, bt: s.bite.t };
      });
      say(
        r.after > 0.9 && r.after < 1.7 && r.bt < 0.05,
        `アタリの最中に隠れた時は、戻って${r.after.toFixed(1)}秒後にアタリを出し直す`,
      );
      await p.evaluate(() => {
        const G = __G;
        G.again();
        G.pull = 0.6;
        G.touch = { id: 1, x: 0, y: 0, h: [] };
        __hide(true);
        __hide(false);
      });
      say(
        await p.evaluate(() => __G.pull === 0 && !__G.touch && __G.sim.state === 'ready'),
        '構えている途中で隠れた時は、投げずに構えを解く',
      );
      await end(v, '中断');
    },
  ],
  3,
);
await b.close();
(await server()).close();
finish();
