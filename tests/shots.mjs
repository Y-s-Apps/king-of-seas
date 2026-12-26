// 主な場面の画面写真を書き出す（目で見て確かめる用）。乱数と時計を固定するので、同じ版なら毎回同じ絵になる
//   node tests/shots.mjs [出力先=shots] [開くURL=検証用のゲーム]
import { mkdirSync } from 'node:fs';
import { launch, open, OUT, server } from './browser.mjs';

const out = process.argv[2] || OUT('shots'),
  url = process.argv[3];
mkdirSync(out, { recursive: true });
const b = await launch(),
  // 乱数を固定
  init = () => {
    let s = 7;
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    Date.now = () => 1.7e12;
  };
const SAVE = {
  'mouittou.save': {
    mebaru: { n: 12, len: 27.4, kg: 0.38, st: 7 },
    kurodai: { n: 3, len: 44.1, kg: 1.5, st: 7 },
    madai: { n: 2, len: 58.3, kg: 3.4, st: 3 },
    mejina: { n: 4, len: 39.2, kg: 1.1, st: 7 },
    isaki: { n: 6, len: 33.5, kg: 0.6, st: 7 },
    aji: { n: 9, len: 24.6, kg: 0.18, st: 3 },
    fugu: { n: 3, len: 14.2, kg: 0.07 },
    suzume: { n: 5, len: 15.1, kg: 0.08 },
    rival: { sp: 'hiramasa', len: 96, zone: 2, met: 2 },
  },
};
const scenes = [
  ['01_title', () => __G.adv(1.5)],
  [
    '02_ready',
    () => {
      document.getElementById('go').click();
      __G.sim.tod = 6.2;
      __G.casts = 5;
      __G.adv(1.5);
    },
  ],
  [
    '03_pull',
    () => {
      __G.touch = { id: 1, x: 190, y: 500, h: [] };
      __G.pull = 0.75;
      __G.aim = 0.1;
      __G.adv(0.5);
    },
  ],
  [
    '04_casting',
    () => {
      __G.touch = null;
      const s = __G.sim;
      s.rival = null;
      s.forceSpecies = 'suzuki';
      s.forceSize = 0.75;
      __G.cast();
      __G.adv(0.7);
    },
  ],
  [
    '05_drift',
    () => {
      __G.until((s) => s.state === 'drift');
      __G.adv(1.5);
    },
  ],
  [
    '06_bite',
    () => {
      __G.until((s) => s.bite.phase === 'bite');
      __G.adv(0.2);
    },
  ],
  [
    '07_hook',
    () => {
      __G.strike();
      __G.adv(0.3);
    },
  ],
  [
    '08_fight',
    () => {
      const s = __G.sim;
      __G.until((s) => {
        s.input.hold = s.ratio < 0.75;
        s.input.rodY = 0.8;
        return s.fightT > 4 && s.ratio > 0.6;
      }, 20);
    },
  ],
  [
    '09_jump',
    () => {
      const s = __G.sim;
      __G.until((s) => {
        const p = s.pullDir(s.fish);
        s.input.hold = s.ratio < 0.7;
        s.input.rodX = -p[0];
        s.input.rodY = -p[1];
        return s.state !== 'fight' || (s.fish.air && s.fish.y > 0.4);
      }, 60);
    },
  ],
  [
    '10_net',
    () => {
      const s = __G.sim;
      __G.until((s) => {
        const p = s.pullDir(s.fish);
        s.input.hold = s.ratio < 0.75;
        s.input.rodX = -p[0];
        s.input.rodY = -p[1];
        return s.state !== 'fight' || s.inNet;
      }, 200);
      __G.adv(0.1);
    },
  ],
  [
    '11_win',
    () => {
      const s = __G.sim;
      if (s.state === 'fight') s.net();
      __G.until((s) => s.state === 'caught', 5) || s.finish('caught', '');
      __G.adv(4);
    },
  ],
  [
    '14_pause',
    () => {
      __G.go('hiramasa', true, 0.8);
      __G.until((s) => {
        const p = s.pullDir(s.fish);
        s.input.hold = s.ratio < 0.8;
        s.input.rodX = -p[0];
        s.input.rodY = -p[1];
        return s.fightT > 5 && s.ratio > 0.6;
      }, 20);
      __G.openMenu();
    },
  ],
  ['15_pause_ask', () => document.getElementById('quit').click()],
  [
    '16_title_again',
    () => {
      document.getElementById('leave').click();
      __G.adv(4);
    },
  ],
  [
    '12_lose',
    () => {
      document.getElementById('go').click();
      __G.go('hiramasa', true, 0.9);
      __G.sim.input.hold = true;
      __G.until((s) => {
        s.input.hold = true;
        return s.state === 'broken';
      }, 60);
      __G.adv(3.5);
    },
  ],
  [
    '13_book',
    () => {
      __G.again();
      __G.adv(0.2);
      (__G.openBook || ((r) => document.getElementById('bookB').click())).call(__G);
    },
  ],
  [
    '17_book_gedo',
    () => {
      const l = document.getElementById('bookL');
      l.scrollTop = l.scrollHeight;
    },
  ],
  [
    '18_gedo_nibble',
    () => {
      __G.closeBook?.();
      const s = __G.sim;
      s.bait = 3;
      s.tana = 0;
      s.forceSpecies = 'fugu';
      s.forceSize = 0.6;
      __G.pull = 0.6;
      __G.cast();
      __G.until((s) => s.state === 'drift' && s.bite.phase === 'nibble', 60);
      __G.adv(0.5);
    },
  ],
  [
    '19_gedo_win',
    () => {
      const s = __G.sim;
      __G.until((s) => s.bite.phase === 'bite', 30);
      __G.adv(0.1);
      __G.strike();
      __G.adv(0.4);
      s.finish('caught', '');
      __G.adv(4);
    },
  ],
  [
    '20_trip',
    () => {
      const g = __G;
      Object.assign(g.trip, { n: 5, kg: 6.42, bad: 7, was: 4.1 });
      g.trip.fish = { mejina: { n: 2, len: 38.4 }, madai: { n: 1, len: 61.2 }, isaki: { n: 1, len: 33 }, aji: { n: 1, len: 22.8 } };
      g.trip.gedo = { fugu: { n: 2, len: 14.6 }, bora: { n: 1, len: 48 } };
      g.sim.bait = 0;
      g.next();
      g.adv(1);
    },
  ],
  [
    '21_gedo_bite',
    () => {
      __G.toTitle();
      document.getElementById('go').click();
      __G.adv(1.5);
      const s = __G.sim;
      s.forceSpecies = 'aigo';
      s.tana = 1;
      __G.rec.dodge = 0;
      __G.pull = 0.5;
      __G.cast();
      __G.until((s) => s.state === 'drift' && s.bite.phase === 'bite', 60);
      __G.adv(0.5);
    },
  ],
  [
    '22_gedo_bite_after',
    () => {
      __G.sim.pullAway();
      __G.sim.retrieve();
      __G.until((s) => s.state === 'ready', 8);
      const s = __G.sim;
      s.forceSpecies = 'bora';
      s.tana = 1;
      __G.rec.dodge = 3;
      __G.pull = 0.5;
      __G.cast();
      __G.until((s) => s.state === 'drift' && s.bite.phase === 'bite', 60);
      __G.adv(0.5);
    },
  ],
  [
    '23_gedo_first',
    () => {
      const s = __G.sim;
      s.pullAway();
      s.retrieve();
      __G.until((s) => s.state === 'ready', 8);
      for (const id of ['fugu', 'suzume', 'kyusen', 'aigo', 'bora', 'gedo']) delete __G.rec[id];
      __G.rec.dodge = 0;
      s.forceSpecies = 'kyusen';
      __G.pull = 0.5;
      __G.cast();
      __G.until((s) => s.state === 'drift' && s.bite.phase === 'approach', 60);
      __G.adv(0.5);
    },
  ],
];
const base = url || (await server()).url + '/';
const v = await open(b, { url: base, dpr: 2, q: 1, init, save: SAVE, inset: { top: 47, bottom: 34 } });
for (const [name, f] of scenes) {
  await v.p.evaluate(f);
  await v.wait(700);
  await v.p.evaluate(() => {
    __G.draw();
    return new Promise((r) =>
      requestAnimationFrame(() => {
        __G.draw();
        r();
      }),
    );
  });
  await v.p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 90 });
  console.log(
    name,
    await v.p.evaluate(() => {
      const s = __G.sim;
      return `${s.state} ${s.fish?.act?.type || ''} 張力${(s.ratio || 0).toFixed(2)}`;
    }),
  );
}
console.log(v.errs.length ? `エラー ${v.errs}` : 'エラー0件');
await b.close();
if (!url) (await server()).close();
