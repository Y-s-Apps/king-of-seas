// 起動の検査: 前の版の記録の引き継ぎ、通信を切った状態、制限つきの枠の中での1ファイル版
//   node tests/boot.mjs
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { finish, launch, open, pool, say, server } from './browser.mjs';
const b = await launch(),
  J = JSON.stringify,
  V1 = { mebaru: { n: 2, len: 24.1, kg: 0.25 }, madai: { n: 1, len: 55.5, kg: 2.9 } },
  V2 = { suzuki: { n: 3, len: 80.2, kg: 4.4 }, left: true },
  REL = {
    madai: { n: 4, len: 66.2, kg: 4.9 },
    ishidai: { n: 1, len: 41.3, kg: 1.4 },
    mebaru: { n: 9, len: 29.5, kg: 0.47 },
    left: true,
  },
  V3 = { kurodai: { n: 1, len: 32, kg: 0.6, st: 1 }, rival: { sp: 'madai', len: 70, zone: 2, met: 1 } };
// 名前、入れておく記録、出る魚の数、左手か、判の数
const cases = [
  ['まっさら', {}, 0, false, 0],
  ['リリース版の記録だけ', { 'shiomachi.save': J(REL) }, 3, true, 3],
  ['v1の記録だけ', { 'shiomachi.v1': J(V1) }, 2, false, 2],
  ['v2の記録だけ', { 'shiomachi.v2': J(V2) }, 1, true, 1],
  [
    'リリース版とv2とv1が全部ある',
    { 'shiomachi.v1': J(V1), 'shiomachi.v2': J(V2), 'shiomachi.save': J(REL) },
    3,
    true,
    3,
  ],
  ['v3の記録とリリース版の記録', { 'mouittou.save': J(V3), 'shiomachi.save': J(REL) }, 1, false, 1],
  ['v3が壊れている（文字化け）', { 'mouittou.save': '{oops', 'shiomachi.save': J(REL) }, 3, true, 3],
  [
    'v3が壊れている（中身が変）',
    { 'mouittou.save': '{"madai":{"n":1},"suzuki":5,"x":{},"rival":7}', 'shiomachi.v2': J(V2) },
    1,
    true,
    1,
  ],
  ['全部壊れている', { 'mouittou.save': 'null', 'shiomachi.save': '[1,2]', 'shiomachi.v2': '"a"' }, 0, false, 0],
  ['先に左手だけ選んである', { 'mouittou.save': '{"left":true}', 'shiomachi.v1': J(V1) }, 2, true, 2],
];
const jobs = cases.map(([name, save, n, left, stamps]) => async () => {
  const v = await open(b, { save }),
    r = await v.p.evaluate(() => {
      __G.adv(0.2);
      const t = document.getElementById('bookT').textContent;
      __G.openBook();
      const row = [...document.querySelectorAll('#bookL li:not(.rvl)')];
      return {
        n: row.filter((l) => !l.classList.contains('un')).length,
        rows: row.length,
        t,
        left: __G.side > 0,
        old: ['shiomachi.v1', 'shiomachi.v2', 'shiomachi.save'].map((k) => localStorage.getItem(k)),
      };
    }),
    kept = ['shiomachi.v1', 'shiomachi.v2', 'shiomachi.save'].every((k, i) => r.old[i] === (save[k] ?? null));
  say(
    r.n === n && r.rows === 10 && r.left === left && kept && r.t.endsWith(` ${stamps}/40`) && !v.errs.length,
    `${name}: 魚${r.n}種、${r.t}、${r.left ? '左手' : '右手'}、前の版の記録はそのまま ${v.errs[0] || ''}`,
  );
  await v.c.close();
});
jobs.push(async () => {
  const v = await open(b);
  await v.c.setOffline(true); // 読み込んだ後に電波が切れても遊べるか
  const r = await v.p.evaluate(() => {
    __G.go('kurodai');
    __G.sim.finish('caught', '');
    __G.adv(3);
    return document.getElementById('result').classList.contains('win');
  });
  say(r && !v.errs.length, '読み込んだ後は、電波が切れても1勝負を終えて記録できる');
  await v.c.close();
});
// 1ファイル版（非公開ページや手元の確認用）を、通信も保存も禁じた枠の中で開く
jobs.push(async () => {
  const html = readFileSync(new URL('../single.html', import.meta.url)),
    CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:",
    srv = createServer((q, r) => {
      if (q.url === '/frame')
        r.setHeader('content-type', 'text/html').end(
          '<!doctype html><style>*{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe sandbox="allow-scripts" src="/game"></iframe>',
        );
      else if (q.url === '/game')
        r.setHeader('content-type', 'text/html; charset=utf-8').setHeader('content-security-policy', CSP).end(html);
      else r.writeHead(404).end();
    });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
    p = await c.newPage(),
    errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.location().url) && errs.push(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/frame`);
  const f = p.frames()[1];
  await f.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await f.tap('#go');
  await p.waitForTimeout(700);
  say(
    (await f.locator('#tana.on').count()) === 1 && !errs.length,
    `1ファイル版が、通信も保存も禁じた枠の中でも動く（エラー ${errs.length}件 ${errs[0] || ''}）`,
  );
  await c.close();
  srv.close();
});
await pool(jobs, 4);
await b.close();
(await server()).close();
finish();
