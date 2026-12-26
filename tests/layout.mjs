// 画面崩れの検査: 12の画面サイズ × 場面。はみ出し、重なり、文字切れを実寸で判定する
//   node tests/layout.mjs [サイズ名,...]   写真は shots/layout/ に残す
import { mkdirSync, readFileSync } from 'node:fs';
import { finish, launch, open, OUT, pool, say, server } from './browser.mjs';
const SIZES = {
  '320x568': [320, 568],
  '360x640': [360, 640],
  '360x800': [360, 800],
  '375x667': [375, 667],
  '390x844': [390, 844, 47, 34],
  '393x852': [393, 852, 59, 34],
  '412x915': [412, 915, 24, 16],
  '430x932': [430, 932, 59, 34],
  '768x1024': [768, 1024],
  '844x390横': [844, 390],
  '1280x800PC': [1280, 800],
  '1920x1080PC': [1920, 1080],
};
// 場面ごとに、同時に見えていて重なってはいけない部品
const BAR = ['.tp', '#bookB', '#menuB'],
  PARTS = {
    題名: ['#title h1', '#title .s', '#tods', '#go', '#bookT', '#handT'],
    待機: [...BAR, '#hint i', '#tana'],
    目標: [...BAR, '#goalS', '#msg b', '#hint i', '#tana'],
    引く: [...BAR, '#castM', '#hint i'],
    着水: [...BAR, '#back', '#hint i'],
    やりとり: [...BAR, '#dist', '#msg b', '#msg span', '#hint i', '#ring', '#drag'],
    すくう: [...BAR, '#dist', '#hint i', '#netB', '#drag'],
    中断: ['.tp', '#pause b', '#pause span'],
    ポーズ: ['#menuA h2', '#resume', '#snd', '#quit'],
    逃がすか聞く: ['#menuQ h2', '#menuQ p', '#leave', '#stay'],
    釣果: [
      '#result .nm',
      '#result .sz',
      '#result .sz div:last-child',
      '#result .new',
      '#result .seals',
      '#result .next',
      '#result .st',
      '#home',
      '#again',
    ],
    外道: ['#result .nm', '#result .sz', '#result .why', '#result .bt', '#result .next', '#result .st', '#home', '#again'],
    納竿: ['#result h2', '#result .why', '#result .sz', '#result .new', '#result .tl', '#result .gd', '#result .next', '#home', '#again'],
    負け: ['#result h2', '#result .why', '#result .note', '#result .bt', '#result .rv', '#result .next', '#home', '#again'],
    魚拓帳: ['#book h2', '#bookL', '#bookX'],
    不具合の案内: ['#errT', '#errB'],
  };
const out = OUT('shots') + 'layout/',
  only = process.argv[2]?.split(','),
  b = await launch(),
  title = JSON.parse(readFileSync(new URL('../src/meta.json', import.meta.url))).title;
mkdirSync(out, { recursive: true });

const run =
  ([name, [w, h, top = 0, bottom = 0]]) =>
  async () => {
    const v = await open(b, { w, h, mob: !name.includes('PC'), inset: top ? { top, bottom } : null }),
      { p } = v,
      iss = [];
    let scenes = 0;
    if (name.includes('横')) {
      const r = await p.evaluate(() => {
        const e = document.getElementById('turn'),
          q = e.getBoundingClientRect();
        return (
          getComputedStyle(e).display !== 'none' && q.width >= innerWidth && q.height >= innerHeight && __G.turn.matches
        );
      });
      say(r, `${name}: 縦に持つ案内を全面に出し、ゲームは止まる`);
      await v.c.close();
      return;
    }
    const check = async (scene, tag = scene, shot = false) => {
      scenes++;
      // 出てくる動きが終わってから測る
      await p.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => 0)),
        ),
      );
      await v.wait(80);
      if (shot) {
        await p.evaluate(() => {
          __G.draw();
          return new Promise((r) =>
            requestAnimationFrame(() => {
              __G.draw();
              r();
            }),
          );
        });
        await p.screenshot({ path: `${out}${name}_${tag}.jpg`, type: 'jpeg', quality: 80 });
      }
      const r = await p.evaluate((sel) => {
        const S = document.getElementById('stage').getBoundingClientRect(),
          o = [];
        for (const s of sel) {
          const e = document.querySelector(s);
          if (!e) {
            o.push({ s, miss: 1 });
            continue;
          }
          const q = e.getBoundingClientRect();
          if (getComputedStyle(e).display === 'none' || !q.width) continue;
          let clip = '';
          for (const t of [e, ...e.querySelectorAll('*')])
            if (
              t.scrollWidth > t.clientWidth + 1 &&
              t.clientWidth &&
              getComputedStyle(t).overflowX !== 'visible' &&
              t.id !== 'dragK'
            )
              clip = t.id || t.className || t.tagName;
          o.push({ s, x: q.left - S.left, y: q.top - S.top, r: q.right - S.left, b: q.bottom - S.top, clip });
        }
        const nm = document.querySelector('#result.on .nm');
        return { W: S.width, H: S.height, o, wrap: nm && (nm.offsetHeight > 64 || nm.scrollWidth > nm.clientWidth), wide: document.documentElement.scrollWidth > innerWidth };
      }, PARTS[scene]);
      const L = r.o.filter((a) => !a.miss),
        add = (t) => iss.push(`${tag} ${t}`);
      if (r.wide) add('横にはみ出す');
      if (r.wrap) add('魚の名前が折り返す');
      for (const a of r.o) if (a.miss) add(`${a.s}が無い`);
      for (const a of L) {
        if (a.x < -0.5 || a.r > r.W + 0.5 || a.y < top - 0.5 || a.b > r.H + 0.5)
          add(`${a.s}が画面外か切り欠きに掛かる(${[a.x, a.y, a.r, a.b].map(Math.round)}/${r.W}x${r.H})`);
        if (a.clip) add(`${a.s}の文字切れ(${a.clip})`);
      }
      for (let i = 0; i < L.length; i++)
        for (let j = i + 1; j < L.length; j++) {
          const a = L[i],
            d = L[j],
            ox = Math.min(a.r, d.r) - Math.max(a.x, d.x),
            oy = Math.min(a.b, d.b) - Math.max(a.y, d.y);
          if (ox > 2 && oy > 2 && !d.s.startsWith(a.s)) add(`${a.s}と${d.s}が重なる(${Math.round(ox)}x${Math.round(oy)})`);
        }
    };
    await p.evaluate(() => __G.adv(1));
    await check('題名', '題名', true);
    // 題名が変わっても崩れないか、3〜6文字で確かめる
    for (const t of ['潮待ち', '磯の一竿', 'あわせの刻', '磯釣り日和だ']) {
      await p.evaluate((t) => {
        const h = document.querySelector('#title h1');
        h.replaceChildren(
          ...[...t].map((c) => {
            const s = document.createElement('span');
            s.textContent = c;
            return s;
          }),
        );
        for (const sh of document.styleSheets)
          for (const r of sh.cssRules) if (r.style?.getPropertyValue('--n')) r.style.setProperty('--n', [...t].length);
      }, t);
      await check('題名', `題名${[...t].length}文字`, name === '320x568' || name === '390x844');
    }
    await p.evaluate(() => {
      __G.booking = true;
      __G.ui.showBook({
        mebaru: { n: 128, len: 30.9, kg: 0.55, st: 15, rev: 2 },
        hiramasa: { n: 1234, len: 111.8, kg: 14.21, st: 15, rev: 1 },
        suzuki: { n: 3, len: 95.1, kg: 7.41, st: 8 },
        fugu: { n: 128, len: 17.9, kg: 0.15 },
        suzume: { n: 5, len: 15.2, kg: 0.09 },
        bora: { n: 12, len: 59.3, kg: 2.1 },
        rival: { sp: 'ishidai', len: 63, zone: 1, met: 2 },
      });
    });
    await check('魚拓帳', '魚拓帳', true);
    await p.evaluate(() => {
      __G.closeBook();
      __G.mode = 'play';
      __G.adv(0.5);
    });
    await check('待機', '待機', true);
    const goals = {
      逃した魚: [
        { mebaru: { n: 1, len: 25, kg: 0.3, st: 2 }, rival: { sp: 'hiramasa', len: 111, zone: 1, met: 1 } },
        null,
      ],
      長い目標: [
        { hiramasa: { n: 1, len: 66.3, kg: 3, st: 7 }, mebaru: { n: 1, len: 32, kg: 0.6, st: 15 } },
        'hiramasa',
      ],
    };
    for (const [k, [rec, last]] of Object.entries(goals)) {
      await p.evaluate(
        ([rec, last]) => {
          __G.rec = rec;
          __G.lastSp = last;
          __G.sim.rival = rec.rival || null;
          __G.casts++;
          __G.ui.say('磯に立つ', '', '', 9);
          __G.adv(0.3);
        },
        [rec, last],
      );
      await check('目標', k, true);
    }
    await p.evaluate(() => {
      const s = __G.sim;
      __G.rec = {};
      document.querySelector('#msg').className = '';
      __G.pull = 1;
      __G.touch = { id: 1, x: 0, y: 0, h: [] };
      s.rival = { sp: 'madai', len: 70, zone: 2, met: 1 };
      const l = s.landing(1, __G.aim);
      Object.assign(s.hot, { x: l.x, z: l.z, vx: 0, vz: 0 });
      __G.adv(0.3);
    });
    await check('引く');
    await p.evaluate(() => {
      __G.touch = null;
      __G.sim.rival = null;
      __G.go('hiramasa', false, 1);
      __G.adv(0.1);
    });
    await check('着水');
    for (const side of [-1, 1]) {
      const L = side < 0 ? '' : '左手';
      await p.evaluate((side) => {
        const G = __G,
          s = G.sim;
        G.setSide(side);
        if (s.state !== 'fight') {
          G.strike();
          G.adv(1.2);
        }
        s.abrasion = 0.3;
        s.dist = 34.8;
        G.ui.frame(G, 0.016);
        document.querySelector('#distS').textContent = '空回り。糸がヨレる';
      }, side);
      await p.evaluate(() => {
        const H = document.querySelector('#hint'),
          i = document.createElement('i');
        i.append('最後の抵抗。', Object.assign(document.createElement('b'), { textContent: '右へ倒す' }));
        H.replaceChildren(i);
        H.classList.add('on');
        __G.ui.say('最後の突っ込み', '怒ったぶん大きく弱った', 'hit why', 9);
      });
      await check('やりとり', `やりとり${L}`, true);
      await p.evaluate(() => {
        document.querySelector('#msg').className = '';
        document.querySelector('#hint i').textContent = '今だ、すくう';
        document.querySelector('#netB').classList.add('on');
      });
      await check('すくう', `すくう${L}`, !L);
      await p.evaluate(() => document.querySelector('#netB').classList.remove('on'));
    }
    await p.evaluate(() => {
      __G.setSide(-1);
      document.querySelector('#msg').className = '';
      __G.pause();
    });
    await check('中断', '中断', true);
    await p.evaluate(() => {
      __G.unpause();
      __G.openMenu();
    });
    await check('ポーズ', 'ポーズ', true);
    await p.evaluate(() => document.getElementById('quit').click());
    await check('逃がすか聞く', '逃がすか聞く', true);
    await p.evaluate(() => {
      __G.closeMenu();
      __G.unpause();
    });
    for (const id of ['mebaru', 'kurodai', 'suzuki', 'hiramasa', 'mejina', 'kasago']) {
      await p.evaluate((id) => {
        const G = __G,
          r = { res: 'caught', sp: id, len: 111.8, kg: 14.21, fightT: 128, maxT: 3.6, jumps: 0, maxRun: 24, bait: { from: 12, to: 11 } };
        G.view.result = r;
        G.ui.frame(G, 0.016);
        G.rec = { [id]: { n: 3, len: 111.8, kg: 14.21, st: 11 } };
        G.ui.showResult(
          r,
          { isNew: true, prev: 104.4, best: 111.8, revenge: 12, stamps: [3] },
          { t: 'ヒラマサの特大。自己記録＋12.3cm', how: '朝まずめの沖の深み、中層のタナ' },
        );
      }, id);
      await check('釣果', `釣果_${id}`, id === 'hiramasa');
    }
    for (const id of ['fugu', 'suzume', 'kyusen', 'aigo', 'bora']) {
      await p.evaluate((id) => {
        const G = __G,
          r = { res: 'caught', sp: id, len: 59.8, kg: 2.21, fightT: 28, maxT: 1.6, jumps: 2, maxRun: 4, bait: { from: 12, to: 10 } };
        G.view.result = r;
        G.ui.frame(G, 0.016);
        G.ui.showResult(r, { gedo: true, stamps: [] }, { t: '', how: '' });
      }, id);
      await check('外道', `外道_${id}`, id === 'fugu');
    }
    await p.evaluate(() => {
      const G = __G;
      G.view.result = null;
      G.ui.showTrip(
        {
          n: 12,
          kg: 48.21,
          was: 31.05,
          bad: 11,
          fish: Object.fromEntries(
            ['mebaru', 'kurodai', 'madai', 'suzuki', 'ishidai', 'hiramasa', 'mejina', 'isaki'].map((k) => [k, { n: 2, len: 108.4 }]),
          ),
          gedo: Object.fromEntries(['fugu', 'suzume', 'kyusen', 'aigo', 'bora'].map((k) => [k, { n: 2, len: 20 }])),
        },
        {},
        { t: 'ヒラマサの特大。自己記録＋12.3cm', how: '朝まずめの沖の深み、中層のタナ' },
      );
    });
    await check('納竿', '納竿', true);
    for (const why of [
      'エラ洗いで針を外された',
      '根に擦れて弱った糸が切れた',
      '強く引きすぎて口が切れた',
      '空回しでヨレた糸が切れた',
    ]) {
      await p.evaluate((why) => {
        const G = __G;
        G.view.result = null;
        G.rec = { rival: { met: 3 } };
        G.ui.showResult(
          { res: why.endsWith('糸が切れた') ? 'broken' : 'hookout', why, sp: 'suzuki', len: 88, zone: 1, bait: { from: 12, to: 11 } },
          { rival: 'again' },
          { t: '逃した110cmを取り返す', how: 'かけ上がりへ投げる。正体不明の魚' },
        );
      }, why);
      await check('負け', `負け_${why.slice(0, 2)}`, why.startsWith('エラ'));
    }
    await p.evaluate(() => {
      __G.ui.hideResult();
      __G.fail('ゲームが途中で止まりました。');
    });
    await check('不具合の案内', '不具合の案内', true);
    if (v.errs.length) iss.push(`エラー ${v.errs[0]}`);
    say(!iss.length, `${name}: ${scenes}場面${iss.length ? `\n     ${iss.join('\n     ')}` : ''}`);
    await v.c.close();
  };
console.log(`題名「${title}」と、3〜6文字の仮の題名で調べる`);
await pool(
  Object.entries(SIZES)
    .filter(([k]) => !only || only.includes(k))
    .map(run),
  4,
);
await b.close();
(await server()).close();
finish();
