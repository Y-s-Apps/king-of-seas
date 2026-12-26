// 依存なしのビルド（npm install 不要、Node 18以上）
//   node build.mjs        public/（Cloudflareに上げるフォルダ）と single.html（1ファイル版）を作る
//   node build.mjs test   検証用の tests/build/ を作る。中身は public と同じで、外から動かす取っ手 __G だけが付く。公開しない
// 題名、ジャンル、副題、説明文を変える時は src/meta.json だけを直す
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';

const ROOT = new URL('./', import.meta.url),
  read = (f) => readFileSync(new URL(`src/${f}`, ROOT), 'utf8'),
  meta = JSON.parse(read('meta.json')),
  test = process.argv[2] === 'test',
  MODULES = ['core', 'record', 'shaders', 'skin', 'fish', 'models', 'gyotaku', 'rod', 'view', 'dom', 'audio', 'ui', 'main'];

const CSP = {
  'default-src': "'none'", // 書いていない種類の読み込み（通信、フォント、動画、枠など）は全部止める
  'script-src': "'self'",
  'style-src': "'self'",
  'img-src': "'self'",
  'base-uri': "'none'",
  'form-action': "'none'",
  'frame-ancestors': "'none'",
  'require-trusted-types-for': "'script'",
  'trusted-types': 'game',
};
const DENY = [
  'accelerometer',
  'camera',
  'display-capture',
  'geolocation',
  'gyroscope',
  'magnetometer',
  'microphone',
  'midi',
  'payment',
  'usb',
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (text, vals) =>
  text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vals)) throw new Error(`{{${k}}} に入れる値が無い`);
    return vals[k];
  });
// 公開するファイルから、コメントと字下げを落とす
function slim(code, name) {
  return (
    code
      .replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, '')
      .split('\n')
      .map((line) => {
        const at = line.search(/(^|\s)\/\/( |$)/);
        if (at < 0) return line.trim();
        const quotes = line.slice(0, at).replace(/\\./g, '').match(/['"`]/g) || [];
        if (quotes.length % 2) throw new Error(`${name}: 文字列の中に「 // 」があると切れてしまう: ${line}`);
        return line.slice(0, at).trim();
      })
      .filter(Boolean)
      .join('\n') + '\n'
  );
}
// src/*.js を1つにまとめる。shaders だけは S.名前 で使うので包む
function bundle() {
  let js = '';
  for (const n of MODULES) {
    const src = slim(read(`${n}.js`), n).replace(/^import [\s\S]*? from '[^']+';\n/gm, '');
    const names = [...src.matchAll(/^export const (\w+)/gm)].map((m) => m[1]),
      code = src.replace(/^export /gm, '');
    js += n === 'shaders' ? `const S = (() => {\n${code}return { ${names.join(', ')} };\n})();\n` : code;
  }
  // 画面に「準備しています」を1回描かせてから、重い準備を始める
  const start = test
    ? "requestAnimationFrame(() => setTimeout(() => { window.__G = location.hash === '#manual' ? boot((g) => { g.tick(1 / 60); g.draw(); }) : boot(); }));"
    : 'requestAnimationFrame(() => setTimeout(boot));';
  return `(() => {\n'use strict';\n${js}${start}\n})();\n`;
}

const js = bundle(),
  css = slim(fill(read('style.css'), { titleLen: [...meta.title].length }), 'style.css'),
  hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10),
  text = { title: esc(meta.title), genre: esc(meta.genre), lead: esc(meta.lead), description: esc(meta.description) },
  page = (file, head) =>
    fill(read(file), { ...text, titleChars: [...meta.title].map((c) => `<span>${esc(c)}</span>`).join(''), head })
      .replace(/<!--[\s\S]*?-->\n?/g, '')
      .replace(/^[ \t]+/gm, '')
      .replace(/\n{2,}/g, '\n');
new Script(js); // 構文エラーがあればここで止まる

const out = new URL(test ? 'tests/build/' : 'public/', ROOT);
rmSync(out, { recursive: true, force: true });
mkdirSync(new URL('assets/', out), { recursive: true });
const jsName = `assets/game.${hash(js)}.js`,
  cssName = `assets/style.${hash(css)}.css`,
  icons =
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  sheet = `<link rel="stylesheet" href="/${cssName}">`;
writeFileSync(new URL(jsName, out), js);
writeFileSync(new URL(cssName, out), css);
writeFileSync(
  new URL('index.html', out),
  page('template.html', `${icons}\n${sheet}\n<script src="/${jsName}" defer></script>`),
);
writeFileSync(new URL('404.html', out), page('404.html', `${icons}\n${sheet}`));
const headers = fill(read('_headers'), {
  csp: Object.entries(CSP)
    .map((p) => p.join(' '))
    .join('; '),
  permissions: DENY.map((n) => `${n}=()`).join(', '),
});
if (headers.split('\n').some((l) => l.length > 2000)) throw new Error('_headers は1行2000文字まで');
writeFileSync(new URL('_headers', out), headers);
for (const f of ['favicon.ico', 'apple-touch-icon.png']) cpSync(new URL(`src/${f}`, ROOT), new URL(f, out));

if (!test) {
  // 1ファイル版。非公開アーティファクトや、手元で開いて確かめる時に使う
  const icon = readFileSync(new URL('src/favicon.ico', ROOT)).toString('base64');
  const single = page(
    'template.html',
    `<link rel="icon" href="data:image/x-icon;base64,${icon}">\n<style>\n${css}</style>`,
  )
    .replace('</title>', () => `</title>\n<meta name="claude:search" content="${text.description}" />`) // 非公開ページの一覧で探す時の説明
    .replace('</body>', () => `<script>\n${js.replace(/<\/script/g, '<\\/script')}</script>\n</body>`);
  writeFileSync(new URL('single.html', ROOT), single);
}
console.log(
  `${meta.title}: ${out.pathname.replace(ROOT.pathname, '')} html ${(page('template.html', '').length / 1024).toFixed(1)}KB, js ${(js.length / 1024).toFixed(0)}KB, css ${(css.length / 1024).toFixed(0)}KB`,
);
