// 公開するフォルダ(public)そのものの検査。Cloudflareと同じヘッダーを付けて配り、外側から、遊ぶ人と同じように触って調べる
//   node tests/site.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { DIST, finish, launch, pool, say } from './browser.mjs';
import { headersFor, parseHeaders, serve } from './serve.mjs';

const dir = process.argv[2] || DIST('public'),
  walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)])),
  files = walk(dir).map((f) => ({ name: relative(dir, f), body: readFileSync(f) })),
  text = files.filter((f) => /\.(html|js|css)$|_headers/.test(f.name)).map((f) => ({ ...f, s: f.body.toString() })),
  code = text.filter((f) => f.name !== '_headers');

// ---- 1. ファイルの中身 ----
console.log(files.map((f) => `     ${f.name} ${(f.body.length / 1024).toFixed(1)}KB`).join('\n'));
const none = (label, re, set = code) => {
  const hit = set.flatMap((f) =>
    [...f.s.matchAll(re)].map((m) => `${f.name}: ${f.s.slice(m.index - 20, m.index + 40).replace(/\n/g, ' ')}`),
  );
  say(!hit.length, `${label} 0件${hit.length ? ` ではなく${hit.length}件 ${hit.slice(0, 3).join(' | ')}` : ''}`);
};
none(
  '文字列をプログラムとして実行する書き方（eval、new Function、文字列のタイマー、document.write）',
  /\beval\s*\(|new\s+Function\b|\bFunction\s*\(|set(?:Timeout|Interval)\s*\(\s*['"`]|document\.write|javascript:/g,
);
none(
  '通信する命令（fetch、XHR、WebSocket、sendBeacon、import()）',
  /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\s*\(|serviceWorker/g,
);
none('外のアドレス', /(?:https?:)?\/\/[a-z0-9-]+\.[a-z]{2,}/gi);
none('検証用の入口とデバッグ出力', /__G|#manual|\bmanual\b|console\.|debugger|\balert\s*\(/g);
none('ソースマップ', /sourceMappingURL/g);
none(
  '鍵や合言葉らしい文字、メールアドレス、手元のパス',
  /api[_-]?key|secret|passw|token|bearer|AKIA[0-9A-Z]{16}|-----BEGIN|[\w.]+@[\w-]+\.\w+|\/home\/|\/mnt\/|claude/gi,
);
none('開発中のコメント', /\/\*|<!--|(^|\n)\s*\/\/ /g);
none(
  'HTMLの中に直接書いたスクリプト、スタイル、onclick など',
  /<script(?![^>]*\bsrc=)[^>]*>|<style|\son\w+=|\sstyle=/g,
  text.filter((f) => f.name.endsWith('.html')),
);
{
  const bad = files.filter(
    (f) => /\.(ico|png)$/.test(f.name) && /Exif|GPS|tEXt|iTXt|eXIf|Photoshop/.test(f.body.toString('latin1')),
  );
  say(!bad.length, `アイコンに撮影情報が残っていない（${bad.length}個）`);
}
{
  const js = code.find((f) => f.name.endsWith('.js')).s,
    n = (js.match(/\.innerHTML\s*=/g) || []).length;
  say(
    n === 1 && !/outerHTML|insertAdjacentHTML|createContextualFragment|DOMParser|srcdoc/.test(js),
    `HTMLを差し込む場所は、無害化を通す入口の1か所だけ（${n}か所）`,
  );
}
{
  const ok = new Set(['index.html', '404.html', '_headers', 'favicon.ico', 'apple-touch-icon.png']),
    odd = files.filter((f) => !ok.has(f.name) && !/^assets\/(game|style)\.[0-9a-f]{10}\.(js|css)$/.test(f.name));
  say(files.length === 7 && !odd.length, `公開に要るファイルだけ（${files.length}個）`);
  const raw = files.reduce((a, f) => a + (f.name === '404.html' || f.name === '_headers' ? 0 : f.body.length), 0),
    br = files
      .filter((f) => f.name === 'index.html' || f.name.startsWith('assets/'))
      .reduce((a, f) => a + brotliCompressSync(f.body).length, 0);
  say(
    br < 100 * 1024,
    `最初の読み込み: 圧縮前${(raw / 1024).toFixed(0)}KB、圧縮後の通信量 約${(br / 1024).toFixed(0)}KB`,
  );
}

// ---- 2. ヘッダー ----
const rules = parseHeaders(files.find((f) => f.name === '_headers').body.toString()),
  H = headersFor(rules, '/'),
  A = headersFor(rules, '/assets/x.js');
say(
  !/unsafe|\*|https?:|data:|blob:/.test(H['content-security-policy']) &&
    /default-src 'none'/.test(H['content-security-policy']),
  'CSPは全部禁止から始め、unsafe-inline / unsafe-eval / 外のアドレス / data: を1つも許していない',
);
say(
  H['x-content-type-options'] === 'nosniff' &&
    H['x-frame-options'] === 'DENY' &&
    H['referrer-policy'] === 'no-referrer' &&
    !!H['permissions-policy'],
  'nosniff、X-Frame-Options、Referrer-Policy、Permissions-Policy がある（値がカンマで重なっていない）',
);
say(
  A['cache-control'].includes('immutable') &&
    H['cache-control'].includes('max-age=0') &&
    A['content-security-policy'] === H['content-security-policy'],
  '指紋つきの部品だけ長く使い回し、index.html は毎回確かめ直す',
);

// ---- 3. 本番と同じ配り方で動かす ----
const s = await serve(dir, 0, (path, res) => {
    if (path !== '/__frame') return false;
    res.writeHead(200, { 'content-type': 'text/html' }).end('<iframe src="/" width="390" height="700"></iframe>');
    return true;
  }),
  b = await launch();
async function visit(url = s.url + '/', o = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...o.ctx }),
    p = await c.newPage(),
    log = [],
    reqs = [],
    bad = [];
  p.on('console', (m) => !/GPU stall|no longer be used/.test(m.text()) && log.push(`${m.type()}: ${m.text()}`));
  p.on('pageerror', (e) => log.push(`例外: ${e.message}`));
  p.on('request', (r) => reqs.push(r.url()));
  p.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  p.on('requestfailed', (r) => bad.push(`失敗 ${r.url()}`));
  await p.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI} ${e.sample}`),
    );
    window.__made = [];
    const AC = window.AudioContext; // 音の時計と大きさを、ゲームの外から測る
    window.AudioContext = class extends AC {
      constructor(...a) {
        super(...a);
        window.__made.push(this);
        this.__an = this.createAnalyser();
        const connect = AudioNode.prototype.connect,
          ctx = this;
        AudioNode.prototype.connect = function (to, ...r) {
          if (to === ctx.destination && this !== ctx.__an) connect.call(this, ctx.__an);
          return connect.call(this, to, ...r);
        };
      }
    };
  });
  const cdp = await c.newCDPSession(p),
    touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await p.goto(url);
  return { c, p, log, reqs, bad, touch };
}
const ready = (p) => p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });

await pool(
  [
    async function 遊ぶ() {
      const v = await visit(),
        { p } = v;
      await ready(p);
      await p.waitForTimeout(1200);
      say(
        await p.evaluate(() => window.__made.length === 0),
        '触れるまで音の仕組みを作らない（自動再生の制限に触れない）',
      );
      await p.tap('#bookT');
      await p.waitForTimeout(400);
      say((await p.locator('#bookL li').count()) === 10, '魚拓帳が開く');
      await p.tap('#bookX');
      await p.tap('#tods button:nth-child(3)');
      await p.tap('#go');
      await p.waitForTimeout(700);
      const l = await p.evaluate(async () => {
        const c = window.__made[0],
          d = new Float32Array(2048),
          t = c.currentTime;
        let rms = 0;
        for (let i = 0; i < 8; i++) {
          await new Promise((r) => setTimeout(r, 120));
          c.__an.getFloatTimeDomainData(d);
          rms = Math.max(rms, Math.sqrt(d.reduce((a, x) => a + x * x, 0) / 2048));
        }
        return { n: window.__made.length, st: c.state, run: c.currentTime > t, rms };
      });
      say(
        l.n === 1 && l.st === 'running' && l.run && l.rms > 0.001,
        `触れたあと音が出る（${l.st}、大きさ${l.rms.toFixed(4)}）`,
      );
      await v.touch('touchStart', 195, 540);
      for (let i = 1; i <= 8; i++) {
        await v.touch('touchMove', 195, 540 + i * 13);
        await p.waitForTimeout(60);
      }
      say(
        /m/.test(await p.locator('#castM').innerText()),
        `引いている間、距離が出る（${(await p.locator('#castM').innerText()).replace(/\n/g, ' ')}）`,
      );
      await v.touch('touchEnd');
      await p.waitForFunction(() => document.querySelector('#back').classList.contains('on'), null, { timeout: 60000 });
      say(true, '投げて、ウキが着水する');
      // 画面に出る合図だけを見て、アワセて、皿の印の反対へ倒し続ける
      const t0 = Date.now();
      let hooked = false,
        done = false,
        mode = '';
      while (Date.now() - t0 < 170000) {
        const q = await p.evaluate(() => {
          const on = (s) => document.querySelector(s).classList.contains('on'),
            m = document.querySelector('#tg').getAttribute('transform');
          return {
            hint: document.querySelector('#hint').innerText,
            fight: on('#fight'),
            res: on('#result'),
            net: on('#netB'),
            run: document.querySelector('#pad').classList.contains('run'),
            a: +(m?.match(/rotate\((-?\d+)/)?.[1] ?? 0),
            g: document.querySelector('#gauge').getAttribute('class'),
            ready: on('#tana'),
          };
        });
        if (q.res) {
          done = true;
          break;
        }
        if (!q.fight && q.hint.includes('上へはじく！')) {
          await v.touch('touchStart', 195, 700);
          for (let i = 1; i <= 4; i++) await v.touch('touchMove', 195, 700 - i * 22);
          await v.touch('touchEnd');
          mode = '';
        } else if (q.fight) {
          hooked = true;
          if (q.net) {
            if (mode) {
              await v.touch('touchEnd');
              mode = '';
            }
            await p.tap('#netB', { timeout: 1500 }).catch(() => {});
            continue;
          }
          if (q.g === 'bad') {
            if (mode) {
              await v.touch('touchEnd');
              mode = '';
            }
            await p.waitForTimeout(60);
            continue;
          }
          if (!mode) await v.touch('touchStart', 195, 690);
          mode = 'on';
          const r = (q.a * Math.PI) / 180;
          await v.touch('touchMove', 195 + (q.run ? Math.cos(r) * 62 : 0), 690 + (q.run ? Math.sin(r) * 62 : 0));
        } else if (q.ready) {
          await v.touch('touchStart', 195, 540);
          await p.waitForTimeout(50);
          for (let i = 1; i <= 8; i++) {
            await v.touch('touchMove', 195, 540 + i * 13);
            await p.waitForTimeout(40);
          }
          await v.touch('touchEnd');
        }
        await p.waitForTimeout(70);
      }
      say(
        hooked && done,
        `実時間で、画面の合図だけを頼りに1勝負を終える: ${(await p.locator('#result').innerText()).replace(/\s*\n\s*/g, ' / ').slice(0, 110)}`,
      );
      await p.waitForTimeout(700);
      await p.tap('#again');
      await p.waitForTimeout(500);
      const save = await p.evaluate(() => localStorage.getItem('mouittou.save'));
      await p.reload();
      await ready(p);
      say(
        (await p.evaluate(() => localStorage.getItem('mouittou.save'))) === save && !!save,
        '読み込み直しても記録が残る',
      );
      const csp = await p.evaluate(() => window.__csp),
        ext = v.reqs.filter((u) => !u.startsWith(s.url + '/') && !u.startsWith('data:image/png'));
      say(!csp.length, `CSP違反 ${csp.length}件 ${csp[0] || ''}`);
      say(!v.log.length, `コンソールの出力と例外 ${v.log.length}件 ${v.log.slice(0, 2).join(' | ')}`);
      say(!v.bad.length, `404などの失敗 ${v.bad.length}件 ${v.bad[0] || ''}`);
      say(
        !ext.length,
        `外への通信 ${ext.length}件（読んだもの: ${[...new Set(v.reqs.map((u) => u.replace(s.url, '')))].join('、')}）`,
      );
      say(!(await p.evaluate(() => '__G' in window)), '検証用の入口は公開版に無い');
      await v.c.close();
    },
    async function 描画() {
      const v = await visit();
      await ready(v.p);
      await v.p.waitForTimeout(1500);
      const n = await v.p.evaluate(() => {
        const g = document.getElementById('gl').getContext('webgl2');
        return !!g && !g.isContextLost() && g.getError() === 0;
      });
      const png = await v.p.screenshot();
      say(
        n && png.length > 100000,
        `同じヘッダーのもとでCanvas(WebGL2)に海が描かれる（画面写真 ${(png.length / 1024).toFixed(0)}KB、単色なら数KB）`,
      );
      await v.c.close();
    },
    async function 見つからない() {
      const v = await visit(s.url + '/nai/basho'),
        code = s.hits.find((h) => h.path === '/nai/basho')?.code,
        t = await v.p.locator('body').innerText();
      say(code === 404 && /戻|見つか/.test(t), `無いURLは404として専用の画面を出す（${t.replace(/\n+/g, ' / ')}）`);
      const own = v.log.filter((l) => !/404/.test(l));
      await v.p.click('a');
      await ready(v.p);
      say(
        !own.length && (await v.p.evaluate(() => window.__csp.length)) === 0,
        '404の画面でもCSP違反0件、リンクからゲームへ戻れる',
      );
      const r = await v.c.request.get(s.url + '/_headers');
      say(r.status() === 404, '_headers 自体は外から読めない');
      const icons = await v.p.evaluate(async () => {
        const size = async (src) => {
          const im = new Image();
          im.src = src;
          await im.decode();
          return im.naturalWidth;
        };
        const q = (s) => document.querySelector(s).getAttribute('href');
        return [await size(q('link[rel=icon]')), await size(q('link[rel=apple-touch-icon]'))];
      });
      say(
        icons[0] >= 16 && icons[1] === 180,
        `タブ用とホーム画面用のアイコンが、同じヘッダーのもとで読める（${icons.join('px、')}px）`,
      );
      await v.c.close();
    },
    async function 枠と差し込み() {
      const v = await visit(s.url + '/__frame');
      await v.p.waitForTimeout(1500);
      const inside = await v.p
        .frames()[1]
        ?.evaluate(() => !!document.getElementById('stage'))
        .catch(() => false);
      say(!inside, 'よそのページの枠(iframe)の中には表示されない');
      await v.p.goto(s.url + '/');
      await ready(v.p);
      const r = await v.p.evaluate(async () => {
        const o = {};
        const n = () => window.__csp.length;
        window.__hit = 0;
        let k = n();
        try {
          document.getElementById('msg').innerHTML = '<img src=x onerror="__hit=1">';
        } catch {
          /* 止まる */
        }
        o['innerHTMLへの生の文字列'] = !document.querySelector('#msg img');
        const sc = document.createElement('script');
        try {
          sc.textContent = '__hit=2';
        } catch {
          /* 止まる */
        }
        document.body.append(sc);
        const im = new Image();
        im.src = 'https://example.com/a.png';
        await new Promise((ok) => {
          im.onerror = ok;
          setTimeout(ok, 800);
        });
        o['外の画像'] = !im.naturalWidth && n() > k;
        try {
          await fetch('/');
          o['通信'] = false;
        } catch {
          o['通信'] = true;
        }
        try {
          window.eval('__hit=3');
        } catch {
          /* 止まる */
        }
        await new Promise((ok) => setTimeout(ok, 100));
        o['差し込まれたスクリプト'] = window.__hit === 0;
        return o;
      });
      for (const [k, ok] of Object.entries(r)) say(ok, `わざと攻撃: ${k}は止まる`);
      await v.c.close();
    },
    async function JavaScriptなし() {
      const v = await visit(undefined, { ctx: { javaScriptEnabled: false } }),
        t = await v.p.locator('body').innerText();
      say(/JavaScript/.test(t), `JavaScriptが切ってある時は案内を出す（${t.replace(/\s+/g, ' ').slice(0, 60)}）`);
      await v.c.close();
    },
  ],
  2,
);
await b.close();
s.close();
finish();
