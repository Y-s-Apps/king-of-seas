// ポーズと、題名の画面へ戻る操作。時計は止めずに動かし、指とキーで触る
//   node tests/menu.mjs [名前の一部]
import { finish, launch, open as openPage, pool, say, server } from './browser.mjs';
const b = await launch(),
  SEED = {
    'mouittou.save': {
      mebaru: { n: 3, len: 25.7, kg: 0.3, st: 2 },
      rival: { sp: 'madai', len: 71, zone: 1, met: 2 },
    },
  };
// 海の描画は重いので省き、進行と部品だけを見る（絵は shots.mjs と layout.mjs で見る）
async function visit(o = {}) {
  const v = await openPage(b, { save: SEED, manual: false, ...o }),
    { p } = v;
  await p.evaluate(() => {
    __G.view.render = () => {};
  });
  return Object.assign(v, {
    look: () =>
      p.evaluate(() => {
        const on = (id) => document.getElementById(id).classList.contains('on'),
          s = __G.sim;
        return {
          time: s.time,
          tod: s.tod,
          st: s.state,
          ft: s.fightT,
          rx: s.fish?.x,
          len: s.fish?.len,
          mode: __G.mode,
          menu: on('menu'),
          pause: on('pause'),
          title: on('title'),
          result: on('result'),
          ask: !document.getElementById('menuQ').hidden,
          hold: s.input.hold,
          rec: localStorage.getItem('mouittou.save'),
        };
      }),
    set: (f, a) => p.evaluate(f, a),
    // 時間ではなく、画面が進んだコマ数で待つ（ほかの検査と重なって遅い時に、「止まっている」と見間違えないため）
    wait: (ms) =>
      p.evaluate(
        (n) =>
          new Promise((ok) => {
            const f = () => (n-- > 0 ? requestAnimationFrame(f) : ok());
            f();
          }),
        Math.ceil(ms / 16),
      ),
    tap: (s) => p.tap(s),
  });
}
const end = async (v, name) => {
    say(!v.errs.length, `${name}: 画面のエラー ${v.errs.length}件 ${v.errs[0] || ''}`);
    await v.c.close();
  },
  same = (a, b) => a.time === b.time && a.ft === b.ft && a.rx === b.rx && a.tod === b.tod;

const jobs = [
  // 投げる前、飛んでいる間、待っている間、アタリ、決着の直後: 開くと止まり、つづけると同じ所から動く
  async function どの場面でも止まる() {
    const v = await visit();
    await v.tap('#go');
    await v.wait(300);
    const scenes = {
      投げる前: () => __G.again(),
      仕掛けが飛んでいる: () => {
        __G.pull = 1;
        __G.cast();
      },
      ウキを見ている: () => {
        __G.until((s) => s.state === 'drift');
        __G.sim.bite.wait = 60;
      },
      アタリ: () => {
        __G.go('madai', false);
      },
      糸が切れた直後: () => {
        __G.go('madai');
        __G.sim.finish('broken', '張りつめた糸が切れた');
      },
    };
    for (const [name, f] of Object.entries(scenes)) {
      await v.set(f);
      await v.wait(60);
      await v.tap('#menuB');
      const a = await v.look();
      await v.touch('touchStart', 195, 180); // ボタンの外を触っても、閉じも動きもしない
      await v.touch('touchMove', 195, 260);
      await v.touch('touchEnd');
      await v.wait(400);
      const z = await v.look();
      await v.tap('#resume');
      await v.wait(300);
      const c = await v.look();
      say(
        a.menu && same(a, z) && z.menu && !c.menu && !c.pause && c.time > z.time,
        `${name}（${a.st}）: 開くと海も魚も止まり、つづけると動く`,
      );
    }
    await v.wait(1800);
    say((await v.look()).result, '決着の直後に止めても、つづければ結果の画面が出る');
    await v.tap('#menuB');
    await v.tap('#resume');
    await v.wait(300);
    say((await v.look()).result, '負けた画面でポーズを開いて閉じても、結果は残っている');
    await end(v, '場面');
  },
  async function やりとり中のポーズ() {
    const v = await visit();
    await v.tap('#go');
    await v.set(() => {
      __G.go('madai');
      __G.adv(1.5);
    });
    await v.touch('touchStart', 199, 720); // 親指で巻いている最中に
    await v.wait(200);
    await v.touch('touchEnd');
    await v.tap('#menuB');
    const a = await v.look();
    await v.wait(400);
    const z = await v.look();
    await v.tap('#resume');
    await v.wait(400);
    const c = await v.look();
    say(a.menu && same(a, z) && a.st === 'fight', 'やりとり中に開くと、魚も張力も止まる');
    say(!c.menu && c.pause && same(z, c), '閉じても「押して再開」で待ち、指を戻す間に魚は動かない');
    await v.touch('touchStart', 199, 720);
    await v.wait(300);
    const d = await v.look();
    say(!d.pause && d.hold && (d.ft > c.ft || d.st !== 'fight'), '指を置くと、そのまま巻く操作で続きから始まる');
    await v.touch('touchEnd');
    // 「押して再開」が出ている所からも、ポーズを開ける
    await v.set(() => {
      __G.go('madai');
      __G.interrupt();
    });
    await v.tap('#menuB');
    say((await v.look()).menu, '「押して再開」の画面からもポーズを開ける');
    await end(v, 'やりとり中');
  },
  async function 魚を逃がして戻る() {
    const v = await visit();
    await v.tap('#go');
    await v.set(() => {
      __G.go('madai');
      __G.adv(1.5);
    });
    const r0 = (await v.look()).rec;
    await v.tap('#menuB');
    const [qx, qy] = await v.p.locator('#quit').evaluate((e) => {
      const q = e.getBoundingClientRect();
      return [q.x + q.width / 2, q.y + q.height / 2];
    });
    await v.p.touchscreen.tap(qx, qy);
    const a = await v.look();
    say(a.menu && a.ask && a.mode === 'play' && a.st === 'fight', 'やりとり中は、魚が逃げることを先に聞く');
    const hit = await v.set(([x, y]) => document.elementFromPoint(x, y).id, [qx, qy]);
    say(hit !== 'leave', `戻るボタンを2度押ししても、逃がすボタンには当たらない（同じ場所にあるのは ${hit}）`);
    await v.tap('#stay');
    await v.wait(200);
    const c = await v.look();
    say(!c.menu && c.pause && c.st === 'fight', '「やりとりを続ける」で、同じ魚とのやりとりに戻れる');
    await v.tap('#menuB');
    say(!(await v.look()).ask, '開き直すと、最初の並びから始まる');
    await v.tap('#quit');
    await v.tap('#leave');
    await v.wait(900);
    const d = await v.look();
    say(d.title && d.mode === 'title' && d.st === 'ready' && !d.menu && !d.pause && !d.result, '題名の画面へ戻る');
    say(d.rec === r0, '途中でやめた魚は、釣果にも「逃した大物」にも数えない');
    await v.wait(2200);
    say(!(await v.look()).result, '後から結果の画面が割り込まない');
    await v.tap('#go');
    await v.wait(500);
    await v.touch('touchStart', 195, 540);
    for (let i = 1; i <= 8; i++) {
      await v.touch('touchMove', 195, 540 + i * 13);
      await v.wait(20);
    }
    await v.touch('touchEnd');
    await v.wait(200);
    const e = await v.look();
    say(e.mode === 'play' && e.st === 'casting', 'もう一度竿を出して、すぐ投げられる');
    await end(v, '逃がす');
  },
  async function 時間帯の選び直し() {
    const v = await visit();
    await v.tap('#go');
    await v.set(() => {
      __G.sim.tod = 16.9;
      __G.cast();
    });
    await v.wait(200);
    await v.tap('#menuB');
    await v.tap('#quit');
    await v.wait(900);
    const a = await v.look();
    say(a.title && a.mode === 'title', 'やりとり中でなければ、1回押すだけで題名の画面へ戻る');
    const sel = () => v.set(() => document.querySelector('#tods .sel').textContent);
    say((await sel()) === '夕まずめ', `時間帯のボタンは、今の時刻に合っている（${a.tod.toFixed(1)}時→${await sel()}）`);
    await v.wait(1500);
    say((await v.look()).tod === a.tod, '題名の画面では時刻が止まる');
    await v.tap('#tods button:nth-child(4)');
    await v.tap('#go');
    await v.wait(500);
    const c = await v.look();
    say(
      c.mode === 'play' && c.tod > 21 && c.tod < 21.1,
      `読み込み直さずに、別の時間帯で始められる（${c.tod.toFixed(2)}時）`,
    );
    await end(v, '時間帯');
  },
  async function 結果から戻る() {
    for (const res of ['caught', 'hookout']) {
      const v = await visit();
      await v.tap('#go');
      await v.set((res) => {
        __G.go('kurodai');
        __G.sim.finish(res, res === 'caught' ? '' : '糸がゆるんで針が外れた');
      }, res);
      await v.p.waitForSelector('#result.on');
      await v.wait(1100);
      await v.tap('#home');
      await v.wait(900);
      const a = await v.look();
      say(
        a.title && !a.result && a.st === 'ready' && !!JSON.parse(a.rec).kurodai === (res === 'caught'),
        `${res === 'caught' ? '釣った' : '逃した'}結果の画面から題名の画面へ戻れて、記録は${res === 'caught' ? '残る' : '変わらない'}`,
      );
      say(
        /1?\d\/40/.test(await v.p.locator('#bookT').innerText()),
        `題名の画面の魚拓帳の数も新しい（${await v.p.locator('#bookT').innerText()}）`,
      );
      await end(v, `結果 ${res}`);
    }
  },
  async function 隠れた時とポーズ() {
    const v = await visit({
      init: () => {
        window.__hide = (on) => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
          document.dispatchEvent(new Event('visibilitychange'));
        };
      },
    });
    await v.tap('#go');
    await v.set(() => {
      __G.go('madai');
      __G.adv(1);
    });
    await v.tap('#menuB');
    const a = await v.look();
    await v.set(() => __hide(true));
    await v.wait(200);
    await v.set(() => __hide(false));
    await v.wait(500);
    const c = await v.look();
    say(c.menu && same(a, c), 'ポーズ中にアプリを切り替えて戻っても、ポーズのまま');
    await end(v, '切り替え');
  },
  async function キーボード() {
    const v = await visit({ mob: false, w: 1280, h: 800 }),
      { p } = v,
      key = (k) => p.keyboard.press(k);
    await p.click('#go');
    await v.wait(200);
    await key('Escape');
    const a = await v.look();
    await key('Enter');
    await v.wait(200);
    say(a.menu && !(await v.look()).menu, 'Escで開き、そのままEnterで「つづける」');
    await key('Escape');
    await p.keyboard.down('Space');
    await v.wait(200);
    await p.keyboard.up('Space');
    await v.wait(200);
    say((await v.look()).st === 'ready', 'ポーズ中のスペースで、裏の竿は振られない');
    if (!(await v.look()).menu) await key('Escape');
    await key('Tab');
    await key('Tab');
    say((await v.set(() => document.activeElement.id)) === 'quit', 'Tabで部品を順に選べる');
    await key('Enter');
    await v.wait(800);
    say((await v.look()).title, 'Enterで題名の画面へ戻る');
    await key('Escape');
    say(!(await v.look()).menu, '題名の画面ではポーズは開かない');
    await end(v, 'キーボード');
  },
  async function 何度も行き来する() {
    const v = await visit();
    for (let i = 0; i < 12; i++) {
      await v.set((i) => {
        document.getElementById('go').click();
        __G.adv(0.2);
        if (i % 3 === 1) __G.go('kurodai', false);
        if (i % 3 === 2) __G.go('hiramasa');
        __G.adv(0.3);
        document.getElementById('menuB').click();
        document.getElementById('quit').click();
        if (i % 3 === 2) document.getElementById('leave').click();
        __G.adv(0.3);
      }, i);
    }
    const a = await v.look();
    say(a.title && a.st === 'ready' && !a.menu && !a.pause, '12回行き来しても、題名の画面にきちんと戻る');
    say(
      await v.set(() => {
        const G = __G;
        return G.slowT <= 0 && G.endT === 0 && !G.touch && !G.sim.input.hold && G.sim.todRate === 0;
      }),
      '前の勝負の状態が残らない',
    );
    await end(v, '行き来');
  },
];
const only = process.argv[2];
await pool(
  jobs.filter((f) => !only || f.name.includes(only)),
  3,
);
await b.close();
(await server()).close();
finish();
