// 監査で見つけた不具合が直っているか。どれもv3で再現を確かめたもの、または同じ仕組みで起こりうるもの
//   node tests/bugs.mjs [番号の一部]
import { finish, launch, open as openPage, pool, say } from './browser.mjs';

const b = await launch(),
  open = (o) => openPage(b, o),
  SEED = {
    'mouittou.save': { mebaru: { n: 3, len: 25.7, kg: 0.3, st: 2 }, kurodai: { n: 1, len: 40, kg: 1.1, st: 2 } },
  },
  WON = { res: 'caught', sp: 'mebaru', len: 20, kg: 0.2, fightT: 9, maxT: 1, maxRun: 1, jumps: 0, tod: 6, zone: 0, bait: { from: 12, to: 11 } },
  saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('mouittou.save'))),
  clean = (v, name) => say(!v.errs.length, `${name}: 画面のエラー ${v.errs.length}件 ${v.errs[0] || ''}`);

const jobs = [
  async function 魚拓帳とやりとり() {
    const v = await open({ save: SEED }),
      { p } = v;
    await p.evaluate(() => {
      __G.go('madai');
      __G.adv(0.5);
      __G.manual = 0;
      __G.loop(performance.now());
    });
    await v.wait(200);
    await p.tap('#bookB');
    const t = () => p.evaluate(() => __G.sim.fightT);
    await v.wait(150);
    const t0 = await t();
    await v.touch('touchStart', 190, 500);
    await v.touch('touchMove', 190, 470);
    await v.touch('touchEnd');
    await v.wait(500);
    say(
      (await t()) === t0 && (await p.locator('#book.on').count()) === 1,
      'やりとり中に魚拓帳を開いて触っても、裏の魚は動かない',
    );
    await p.tap('#bookX');
    await v.wait(400);
    say(
      (await t()) === t0 && (await p.locator('#pause.on').count()) === 1,
      '閉じると「押して再開」が出て、押すまで待っている',
    );
    await v.touch('touchStart', 190, 600);
    await v.wait(500);
    say((await t()) > t0 && (await p.locator('#pause.on').count()) === 0, '押すと続きから始まる');
    await v.touch('touchEnd');
    clean(v, '魚拓帳');
    await v.c.close();
  },
  async function 空アワセ() {
    const v = await open({ save: SEED }),
      { p } = v;
    const count = async (steps, px, dt, bite) => {
      await p.evaluate((bite) => {
        __G.go('madai', false);
        const s = __G.sim;
        if (!bite) {
          s.bite.phase = 'wait';
          s.bite.wait = 99;
        }
        window.__n = 0;
        window.__o ||= __G.strike;
        __G.strike = function () {
          window.__n++;
          return window.__o.call(this);
        };
      }, bite);
      await v.touch('touchStart', 190, 640);
      for (let i = 1; i <= steps; i++) {
        await v.touch('touchMove', 190, 640 - (px * i) / steps);
        await p.evaluate((dt) => __G.adv(dt), dt);
      }
      await v.touch('touchEnd');
      return p.evaluate(() => window.__n);
    };
    say((await count(50, 50, 0.05, false)) === 0, '誘いの長押しで親指が2.5秒かけて50pxずれても、空アワセにならない');
    say((await count(4, 60, 0.034, false)) === 1, '待っている間でも、すばやく上へはじけばアワセになる');
    say((await count(4, 60, 0.034, true)) === 1, 'アタリで、すばやくはじくとアワセになる');
    say((await count(12, 48, 0.05, true)) === 1, 'アタリで、0.6秒かけてゆっくり上げてもアワセになる');
    clean(v, 'アワセ');
    await v.c.close();
  },
  async function PCのスペース() {
    const v = await open({ save: SEED, mob: false, w: 1280, h: 800 }),
      { p } = v;
    await p.evaluate((r) => {
      const G = __G;
      G.mode = 'play';
      G.sim.result = r;
      G.settle();
      G.finish();
      G.adv(1);
    }, WON);
    await v.wait(900);
    await p.click('#again');
    await p.evaluate(() => {
      __G.manual = 0;
      __G.loop(performance.now());
    });
    await v.wait(100);
    for (let i = 0; i < 12; i++) {
      await p.keyboard.down('Space');
      await v.wait(60);
    } // 押しっぱなしの連打も本物どおり
    await p.keyboard.up('Space');
    await v.wait(80);
    say(
      await p.evaluate(() => __G.casts === 1 && __G.sim.state !== 'ready'),
      'PCで「もう一投」をマウスで押した後も、スペースの長押しで投げられる',
    );
    clean(v, 'PC');
    await v.c.close();
  },
  async function 閉じる直前の魚() {
    const v = await open({ save: SEED }),
      { p } = v;
    await p.evaluate(() => {
      __G.go('madai');
      __G.sim.finish('caught', '');
      __G.tick(1 / 60);
      dispatchEvent(new Event('pagehide'));
    });
    const r = await saved(p);
    say(r.madai?.n === 1 && r.mebaru.n === 3, `すくった直後に閉じても、マダイが記録に残る（${r.madai?.len}cm）`);
    await p.evaluate(() => {
      dispatchEvent(new Event('pageshow'));
      __G.adv(2);
    });
    say(
      (await saved(p)).madai.n === 1 && (await p.locator('#result.on.win').count()) === 1,
      '戻ると結果の画面が出て、二重には数えない',
    );
    clean(v, '閉じる直前');
    await v.c.close();
  },
  async function 二つのタブ() {
    const v = await open({ save: SEED }),
      w = await open({ context: v.c }),
      put = (q, sp, len) =>
        q.p.evaluate(
          (r) => {
            __G.mode = 'play';
            __G.sim.result = r;
            __G.settle();
          },
          { ...WON, sp, len, kg: 2 },
        );
    await put(w, 'madai', 60);
    await v.wait(200);
    await put(v, 'suzuki', 70);
    await v.wait(200);
    await put(w, 'ishidai', 45);
    const r = await saved(v.p);
    say(
      ['madai', 'suzuki', 'ishidai', 'mebaru', 'kurodai'].every((k) => r[k]),
      `2つのタブで釣っても互いの魚を消さない（${Object.keys(r).join('、')}）`,
    );
    clean(v, 'タブ');
    await v.c.close();
  },
  async function 題名の画面の時刻() {
    const v = await open(),
      r = await v.p.evaluate(() => {
        const o = [];
        for (const q of document.querySelectorAll('#tods button')) {
          q.click();
          __G.adv(60);
          o.push(__G.sim.tod === +q.dataset.h);
        }
        const t = __G.sim.tod;
        document.getElementById('go').click();
        __G.adv(34);
        return { o, d: __G.sim.tod - t };
      });
    say(r.o.every(Boolean), '題名の画面で何分待っても、選んだ時間帯から始まる');
    say(Math.abs(r.d - 1) < 0.02, `竿を出すと時間が流れ始める（34秒で${r.d.toFixed(2)}時間）`);
    clean(v, '時刻');
    await v.c.close();
  },
  async function 省電力モード() {
    const v = await open(),
      run = (fps, sec, cost) =>
        v.p.evaluate(
          ([fps, sec, cost]) => {
            const G = __G;
            G.view.quality = 0.8;
            G.fa = G.heavy = undefined;
            G.cap = 0.0225;
            G.fn = 0;
            const q = [];
            for (let i = 0; i < fps * sec; i++) {
              G.adapt(cost ? Math.max(1 / 60, cost * G.view.quality ** 2) : 1 / fps);
              if (i % fps === 0) q.push(+G.view.quality.toFixed(2));
            }
            return q;
          },
          [fps, sec, cost],
        );
    const a = await run(30, 90),
      z = await run(40, 60, 0.06),
      f = await run(60, 20);
    say(
      a.at(-1) === 0.8 && a.slice(-40).every((x) => x === 0.8),
      `30コマに制限された端末では、粗くしても速くならないと分かったら元の細かさへ戻す（最低${Math.min(...a)}→最後${a.at(-1)}）`,
    );
    say(z.at(-1) < 0.65, `本当に重い端末では、粗くして速さを保つ（0.8→${z.at(-1)}）`);
    say(
      f.every((x) => x === 0.8),
      '60コマ出ている端末では下げない',
    );
    clean(v, '細かさ');
    await v.c.close();
  },
  async function 例外が起きた時() {
    const v = await open({ save: SEED, manual: false }),
      hurt = (n) =>
        v.p.evaluate((n) => {
          const o = Object.getPrototypeOf(__G).draw;
          let k = 0;
          __G.draw = function () {
            if (k++ < n) throw new Error('わざと');
            return o.call(this);
          };
        }, n);
    await hurt(1);
    await v.wait(1200);
    const t = await v.p.evaluate(() => __G.sim.time);
    await v.wait(1200);
    say(
      (await v.p.evaluate(() => __G.sim.time)) > t && !(await v.p.locator('#err').isVisible()),
      '1コマだけの失敗なら、そのまま続く',
    );
    await hurt(99);
    await v.wait(1500);
    say(
      await v.p.locator('#err').isVisible(),
      `続けて失敗した時は、黙って固まらず理由を出す（${(await v.p.locator('#err').innerText()).replace(/\n+/g, ' / ')}）`,
    );
    await v.p.tap('#errB');
    await v.p.waitForFunction(() => window.__G && document.getElementById('err').hidden);
    say(true, '「読み込み直す」で元に戻る');
    await v.c.close();
  },
  async function 描画の仕組みが落ちた時() {
    const v = await open({ save: SEED, manual: false });
    await v.p.evaluate(() =>
      document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
    );
    await v.wait(800);
    say(
      await v.p.locator('#err').isVisible(),
      `端末が描画を打ち切った時も案内を出す（${await v.p.locator('#errT').innerText()}）`,
    );
    say(!v.errs.some((e) => e.startsWith('PAGEERR')), '打ち切られても例外を出さない');
    await v.c.close();
    const w = await b.newContext(),
      q = await w.newPage(),
      errs = [];
    q.on('pageerror', (e) => errs.push(e.message));
    await q.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    const { server } = await import('./browser.mjs');
    await q.goto((await server()).url + '/');
    await q.waitForTimeout(1500);
    say(
      await q.locator('#err').isVisible(),
      `WebGL2が無い端末では、その旨を出す（${await q.locator('#errT').innerText()}）`,
    );
    await w.close();
  },
  async function 見えない部品() {
    const v = await open({ save: SEED, mob: false, w: 1280, h: 800 }),
      hidden = () =>
        v.p.evaluate(() => {
          const o = [];
          for (const e of document.querySelectorAll('button,[role=slider]')) {
            let hid = false;
            for (let q = e; q; q = q.parentElement) if (getComputedStyle(q).opacity === '0') hid = true;
            if (!hid) continue;
            e.focus();
            if (document.activeElement === e) o.push(e.id || e.textContent.trim().slice(0, 5));
          }
          document.activeElement?.blur();
          return o;
        }),
      out = [];
    const at = async (name, f) => {
      await v.p.evaluate(f);
      await v.wait(700);
      // 混んでいる機械では、出てくる動きが700msで終わらないことがある。終わってから調べる
      await v.p.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => 0)),
        ),
      );
      for (const h of await hidden()) out.push(`${name}:${h}`);
    };
    await at('題名', () => __G.adv(0.2));
    await at('魚拓帳', () => __G.openBook());
    await at('待機', () => {
      __G.closeBook();
      __G.mode = 'play';
      __G.adv(0.5);
    });
    await at('やりとり', () => {
      __G.go('madai');
      __G.adv(0.5);
    });
    await at('ポーズ', () => __G.openMenu());
    await at('逃がすか聞く', () => document.getElementById('quit').click());
    await at('結果', () => {
      __G.closeMenu();
      __G.unpause();
      __G.sim.finish('caught', '');
      __G.adv(2);
    });
    say(!out.length, `見えていないボタンには、キーボードでも読み上げでも届かない（${out.length}個 ${out.join('、')}）`);
    say(
      await v.p.evaluate(() =>
        [...document.querySelectorAll('button')].every((e) => (e.getAttribute('aria-label') || e.textContent).trim()),
      ),
      'すべてのボタンに読み上げ用の名前がある',
    );
    clean(v, '部品');
    await v.c.close();
  },
  async function 保存できない端末() {
    const v = await open({
      init: () => {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('x', 'SecurityError');
          },
        });
      },
    });
    await v.p.evaluate((r) => {
      const G = __G;
      G.mode = 'play';
      G.adv(0.2);
      G.sim.result = r;
      G.settle();
      G.finish();
      G.again();
      G.adv(0.5);
      G.openBook();
    }, WON);
    say(
      (await v.p.locator('#bookL li:not(.un)').count()) === 1,
      '保存を禁じられた環境でも起動して遊べ、開いている間は記録を覚えている',
    );
    clean(v, '保存なし');
    await v.c.close();
    const w = await open({
      init: () => {
        Storage.prototype.setItem = () => {
          throw new DOMException('x', 'QuotaExceededError');
        };
      },
    });
    await w.p.evaluate((r) => {
      const G = __G;
      G.mode = 'play';
      G.sim.result = r;
      G.settle();
      G.finish();
    }, WON);
    say(await w.p.evaluate(() => __G.rec.mebaru.n === 1), '保存先が満杯でも止まらない');
    clean(w, '満杯');
    await w.c.close();
  },
  async function 書き換えられた記録() {
    const X = '<img src=x onerror="window.__x=1">';
    const v = await open({
      save: {
        'mouittou.save': `{"__proto__":{"polluted":1},"madai":{"n":"${X.replace(/"/g, '\\"')}","len":60,"kg":3,"st":"<b>"},"suzuki":{"n":1e99,"len":1e9,"kg":-4},"rival":{"sp":"<b>","len":70,"zone":"<i>"},"left":"<u>"}`,
      },
    });
    await v.p.evaluate(() => {
      __G.adv(0.2);
      __G.openBook();
    });
    await v.wait(300);
    const r = await v.p.evaluate(() => ({
      tags: document.querySelectorAll('img,script:not([src]),iframe').length,
      x: window.__x,
      pol: {}.polluted,
      t: document.getElementById('book').innerText,
    }));
    say(
      !r.tags && !r.x && !r.pol && !/undefined|NaN|<|e\+/.test(r.t),
      'タグや異常な数を書き込まれた記録を開いても、実行も表示もされない',
    );
    clean(v, '書き換え');
    await v.c.close();
  },
  async function 指のしぐさ() {
    const v = await open({
        w: 320,
        h: 568,
        save: {
          'mouittou.save': Object.fromEntries(
            ['mebaru', 'kurodai', 'madai', 'suzuki', 'ishidai', 'hiramasa'].map((k) => [
              k,
              { n: 1, len: 30, kg: 1, st: 1 },
            ]),
          ),
        },
      }),
      { p } = v;
    const r = await p.evaluate(() => {
      const hit = (type, el = document.getElementById('stage'), C = Event, o = {}) => {
        const e = new C(type, { bubbles: true, cancelable: true, ...o });
        el.dispatchEvent(e);
        return e.defaultPrevented;
      };
      const cs = (s, k) => getComputedStyle(document.querySelector(s))[k];
      return {
        拡大: ['gesturestart', 'gesturechange', 'dblclick'].every((t) => hit(t)),
        長押し: ['contextmenu', 'selectstart', 'dragstart'].every((t) => hit(t)),
        選択: cs('body', 'userSelect') === 'none',
        引っぱって更新: cs('html', 'overscrollBehaviorY') === 'none' || cs('body', 'overscrollBehaviorY') === 'none',
        指の既定の動き: cs('html', 'touchAction') === 'none' || cs('body', 'touchAction') === 'none',
      };
    });
    for (const [k, ok] of Object.entries(r)) say(ok, `${k}の既定の動きを止めている`);
    await v.cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        { x: 100, y: 300, id: 1 },
        { x: 200, y: 300, id: 2 },
      ],
    });
    for (let i = 1; i < 6; i++)
      await v.cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [
          { x: 100 - i * 10, y: 300, id: 1 },
          { x: 200 + i * 10, y: 300, id: 2 },
        ],
      });
    await v.touch('touchEnd');
    for (let k = 0; k < 2; k++) {
      await v.touch('touchStart', 160, 200);
      await v.touch('touchEnd');
      await v.wait(60);
    }
    await v.touch('touchStart', 160, 80);
    for (let i = 1; i < 12; i++) await v.touch('touchMove', 160, 80 + i * 35);
    await v.touch('touchEnd');
    await v.wait(300);
    say(
      await p.evaluate(
        () => visualViewport.scale === 1 && scrollY === 0 && document.scrollingElement.scrollHeight <= innerHeight + 1,
      ),
      '2本指で広げる、2回たたく、大きく引き下げるをしても、拡大もスクロールもしない',
    );
    await p.evaluate(() => __G.openBook());
    await v.wait(400);
    await v.touch('touchStart', 160, 420);
    for (let i = 1; i < 10; i++) {
      await v.touch('touchMove', 160, 420 - i * 30);
      await v.wait(16);
    }
    await v.touch('touchEnd');
    await v.wait(300);
    const L = await p.evaluate(() => {
      const e = document.getElementById('bookL');
      return [e.scrollTop, e.scrollHeight - e.clientHeight];
    });
    say(L[1] < 1 || L[0] > 50, `小さい画面でも、魚拓帳は指で縦に送れる（${L[0].toFixed(0)}/${L[1]}px）`);
    clean(v, 'しぐさ');
    await v.c.close();
  },
  async function 糸の先() {
    // 糸の行き先と、描かれたウキの頭の場所が、沈んでも傾いても1.5px以内に収まるか
    const v = await open({ q: 0.35 });
    let worst = 0,
      n = 0;
    for (const sp of ['suzuki', 'mebaru', 'hiramasa'])
      for (const pull of [0.12, 0.6])
        for (const dir of [-1, 1]) {
          const r = await v.p.evaluate(
            ([sp, pull, dir]) => {
              const G = __G,
                s = G.sim,
                V = G.view;
              G.mode = 'play';
              G.again();
              s.forceSpecies = sp;
              s.forceSize = 0.5;
              G.pull = pull;
              G.aim = 0;
              G.adv(0.3);
              G.cast();
              G.until((s) => s.state === 'drift' && s.bite.phase === 'nibble');
              s.bite.dir = dir;
              G.until((s) => s.bite.phase === 'bite');
              const px = (q) => [(q[0] * 0.5 + 0.5) * V.css[0], (0.5 - q[1] * 0.5) * V.css[1]],
                o = [];
              for (let k = 0; k < 8; k++) {
                G.adv(0.1);
                if (s.state !== 'drift') break;
                const f = V.floatPose(s),
                  a = px(V.proj(f.tie)),
                  t = px(V.proj(V.lineTgt));
                o.push(Math.hypot(a[0] - t[0], a[1] - t[1]));
              }
              return o;
            },
            [sp, pull, dir],
          );
          n += r.length;
          worst = Math.max(worst, ...r);
        }
    say(worst < 1.5, `糸の先とウキの頭のずれ: 12通り${n}コマで最大${worst.toFixed(2)}px`);
    clean(v, '糸');
    await v.c.close();
  },
];
const only = process.argv[2];
await pool(
  jobs.filter((f) => !only || f.name.includes(only)),
  3,
);
await b.close();
(await (await import('./browser.mjs')).server()).close();
finish();
