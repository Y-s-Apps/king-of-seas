// ブラウザで調べる検査の共通部分。Playwright が手元に無ければ、この環境に最初から入っているものを使う（ゲーム本体は何も使わない）
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const find = (from) => {
  try {
    return createRequire(from)('playwright');
  } catch {
    return null;
  }
};
export const { chromium } = find(import.meta.url) || find('/opt/node22/lib/node_modules/');
export const DIST = (name) => fileURLToPath(new URL(name === 'test' ? './build/' : '../public/', import.meta.url));
export const OUT = (name) => fileURLToPath(new URL(`../${name}/`, import.meta.url));
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']; // GPUのない機械でもWebGL2を動かす
export const launch = () => chromium.launch({ args: ARGS });

let bad = 0;
export const say = (ok, text) => {
  if (!ok) bad++;
  console.log(ok ? 'OK ' : 'NG ', text);
  return ok;
};
export const finish = () => {
  console.log(bad ? `NG ${bad}件` : 'すべてOK');
  process.exitCode = bad ? 1 : 0;
};
// 互いに独立な検査を、少しずつ重ねて流す
export async function pool(jobs, n = 3) {
  const q = jobs.slice();
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (q.length) {
        const f = q.shift();
        try {
          await f();
        } catch (e) {
          say(false, `途中で止まった ${f.name}: ${e.message.slice(0, 300)}`);
        }
      }
    }),
  );
}

// 検証用のゲーム(tests/build)を、公開時と同じヘッダーで配って開く。manual なら時計はこちらでコマ送りする
let shared = null;
export const server = () => (shared ||= serve(DIST('test')));
export async function open(b, o = {}) {
  const {
      w = 390,
      h = 844,
      dpr = 1,
      q = 0.35,
      mob = true,
      save = null,
      init = null,
      manual = true,
      inset = null,
      url = null,
    } = o,
    base = url || `${(await server()).url}/`,
    c =
      o.context ||
      (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: mob, isMobile: mob })),
    p = await c.newPage(),
    errs = [];
  // GPUの無い機械だけで出る、描画の速さについての注意は数えない
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|no longer be used/.test(m.text())) errs.push(m.text());
  });
  p.on('pageerror', (e) => errs.push(`PAGEERR ${e.message}`));
  if (init) await p.addInitScript(init, o.arg);
  if (save)
    await p.addInitScript((s) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = 1;
      for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k]));
    }, save);
  const cdp = await c.newCDPSession(p);
  if (inset) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 0, right: 0, ...inset } });
  await p.goto(`${base}${manual ? '#manual' : ''}`);
  await p.waitForFunction(() => window.__G || !document.getElementById('err').hidden, null, { timeout: 60000 });
  await p.evaluate((q) => {
    const G = window.__G;
    if (!G) return;
    G.view.quality = q;
    G.resize();
    G.adv = (t) => {
      for (let i = 0; i < Math.round(t * 60); i++) G.tick(1 / 60);
    };
    G.until = (f, max = 90) => {
      for (let i = 0; i < max * 60; i++) {
        G.tick(1 / 60);
        if (f(G.sim)) return true;
      }
      return false;
    };
    // 投げてアタリまで進める。hook なら掛けるところまで
    G.go = (sp, hook = true, size = 0.5) => {
      const s = G.sim;
      G.mode = 'play';
      G.again();
      s.forceSpecies = sp;
      s.forceSize = size;
      s.wind.s = 1;
      G.pull = 0.4;
      G.tick(1 / 60);
      G.cast();
      G.until((s) => s.state === 'drift' && s.bite.phase === 'bite');
      if (hook) {
        G.adv(0.25);
        G.strike();
        G.tick(1 / 60);
      }
    };
  }, q);
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return { c, p, errs, cdp, touch, wait: (t) => p.waitForTimeout(t) };
}
