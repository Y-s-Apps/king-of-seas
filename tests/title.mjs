// 題字と副題が読めるか: 4つの時間帯 × 画面サイズで、文字の画素ごとに背景との明暗比（WCAG）を測る
//   node tests/title.mjs   写真は shots/title/ に残す
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { finish, launch, open, OUT, pool, say, server } from './browser.mjs';
const SIZES = [
    [320, 568],
    [360, 640],
    [360, 800],
    [375, 667],
    [390, 844, 47, 34],
    [393, 852, 59, 34],
    [412, 915, 24, 16],
    [430, 932, 59, 34],
    [768, 1024],
    [1280, 800],
    [1920, 1080],
  ],
  out = OUT('shots') + 'title/',
  title = JSON.parse(readFileSync(new URL('../src/meta.json', import.meta.url))).title,
  b = await launch();
mkdirSync(out, { recursive: true });
const run =
  ([w, h, top = 0, bottom = 0]) =>
  async () => {
    const v = await open(b, { w, h, q: 0.8, mob: w < 1000, inset: top ? { top, bottom } : null }),
      { p } = v,
      calc = await v.c.newPage(), // 画像の読み取りは、CSPのかかっていない空のページで行う
      row = [];
    let low = 99;
    await p.evaluate(() => {
      const s = document.styleSheets[0]; // CSPで止まらない方法で、測る間だけ文字の色を変える
      window.__paint = (css) => {
        if (window.__rule != null) s.deleteRule(window.__rule);
        window.__rule = css ? s.insertRule(css, s.cssRules.length) : null;
        window.__G.draw();
      };
      document.getAnimations().forEach((a) => a.effect.getTiming().iterations !== Infinity && a.finish());
    });
    const shot = async (css) => {
      await p.evaluate((c) => window.__paint(c), css);
      await v.wait(60);
      await p.evaluate(() => window.__G.draw());
      return (await p.screenshot()).toString('base64');
    };
    for (const [name, i] of [
      ['朝まずめ', 0],
      ['日中', 1],
      ['夕まずめ', 2],
      ['夜', 3],
    ]) {
      await p.evaluate((i) => {
        document.querySelectorAll('#tods button')[i].click();
        window.__G.adv(2);
      }, i);
      const T = '#title h1,#title h1 *,#title .s',
        spots = await p.evaluate(() =>
          ['#title h1', '#title .s'].map((q) => {
            const e = document.querySelector(q),
              { left, top, right, bottom } = e.getBoundingClientRect();
            return {
              box: [left, top, right, bottom],
              col: getComputedStyle(e)
                .color.match(/[\d.]+/g)
                .slice(0, 3)
                .map(Number),
            };
          }),
        ),
        on = await shot(`${T}{color:#f0f!important;text-shadow:none!important}`),
        off = await shot(`${T}{color:transparent!important}`), // 影は残し、文字だけを消した、本当の背景
        res = await calc.evaluate(
          async ([on, off, spots]) => {
            const px = async (s) => {
              const im = new Image();
              im.src = `data:image/png;base64,${s}`;
              await im.decode();
              const c = document.createElement('canvas');
              c.width = im.width;
              c.height = im.height;
              const g = c.getContext('2d');
              g.drawImage(im, 0, 0);
              return g.getImageData(0, 0, c.width, c.height);
            };
            const { data: A, width: W } = await px(off),
              { data: B } = await px(on),
              li = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
              L = (r, g, b) => 0.2126 * li(r) + 0.7152 * li(g) + 0.0722 * li(b);
            return spots.map(({ box: [l, t, r, b], col }) => {
              const ink = L(...col),
                cr = [];
              for (let y = Math.floor(t); y < b; y++)
                for (let x = Math.floor(l); x < r; x++) {
                  const i = (y * W + x) * 4;
                  if (B[i] < 236 || B[i + 1] > 39 || B[i + 2] < 236) continue;
                  const a = L(A[i], A[i + 1], A[i + 2]);
                  cr.push((Math.max(a, ink) + 0.05) / (Math.min(a, ink) + 0.05));
                }
              cr.sort((x, y) => x - y);
              return { low: cr[Math.floor(cr.length * 0.02)] || 0, mid: cr[cr.length >> 1] || 0 };
            });
          },
          [on, off, spots],
        ),
        say2 = ['題字', '副題'].map((k, i) => `${k}${res[i].mid.toFixed(1)}(低い所${res[i].low.toFixed(1)})`);
      low = Math.min(low, res[0].low / 3, res[1].low / 4.5); // 大きな文字は3対1、小さな文字は4.5対1がめやす
      row.push(`${name} ${say2.join(' ')}`);
      writeFileSync(`${out}${w}x${h}_${name}.png`, Buffer.from(await shot(''), 'base64'));
    }
    say(low >= 1 && !v.errs.length, `${w}x${h}: ${row.join(' / ')} ${v.errs[0] || ''}`);
    await v.c.close();
  };
console.log(`題名「${title}」。題字は3対1以上、副題は4.5対1以上を、文字の画素の98%が満たすこと`);
await pool(SIZES.map(run), 4);
await b.close();
(await server()).close();
finish();
