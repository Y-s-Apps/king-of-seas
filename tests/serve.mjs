// Cloudflare Pages と同じ配り方をする確認用サーバー（Nodeだけで動く）。_headers を読んで本物と同じヘッダーを付ける
//   node tests/serve.mjs [public] [8788]   → http://localhost:8788/ を開く
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
// Pages が何も書かなくても付けるヘッダー（公式ドキュメント Serving Pages）
const DEFAULTS = {
  'access-control-allow-origin': '*',
  'cache-control': 'public, max-age=0, must-revalidate',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-content-type-options': 'nosniff',
};

// 公式の書式: 行頭がURLの型、字下げした行が「名前: 値」、# は注釈、! 名前 は取り消し。100規則、1行2000文字まで
export function parseHeaders(text) {
  const rules = [];
  for (const [i, line] of text.split('\n').entries()) {
    if (line.length > 2000) throw new Error(`_headers ${i + 1}行目が2000文字を超えている`);
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      rules.push({ path: line.trim(), set: [], drop: [] });
      continue;
    }
    const rule = rules.at(-1),
      m = line.trim().match(/^([\w-]+):\s*(.+)$/),
      off = line.trim().match(/^! ([\w-]+)$/);
    if (!rule || (!m && !off)) throw new Error(`_headers ${i + 1}行目が読めない: ${line}`);
    if (m) rule.set.push([m[1].toLowerCase(), m[2]]);
    else rule.drop.push(off[1].toLowerCase());
  }
  if (rules.length > 100) throw new Error('_headers の規則が100を超えている');
  return rules;
}
const matches = (pattern, path) =>
  new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`).test(path);
export function headersFor(rules, path) {
  const out = { ...DEFAULTS },
    mine = new Set();
  for (const r of rules) {
    if (!matches(r.path, path)) continue;
    for (const n of r.drop) delete out[n];
    for (const [n, v] of r.set) {
      out[n] = mine.has(n) ? `${out[n]}, ${v}` : v; // 同じ名前を2回書くとカンマでつながる
      mine.add(n);
    }
  }
  return out;
}

export async function serve(dir, port = 0, extra = null) {
  const root = resolve(dir),
    rules = parseHeaders(readFileSync(join(root, '_headers'), 'utf8')),
    hits = [];
  const srv = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (extra?.(path, res)) return;
    const file = (p) => {
      const f = join(root, normalize(p));
      return f.startsWith(root) && p !== '/_headers' && existsSync(f) && statSync(f).isFile() ? f : null; // _headers 自体は配られない
    };
    const send = (code, f, head) => {
      const body = readFileSync(f),
        etag = `"${createHash('md5').update(body).digest('hex')}"`,
        type = TYPES[extname(f)] || 'application/octet-stream',
        accept = req.headers['accept-encoding'] || '';
      Object.assign(head, { etag, 'content-type': type });
      hits.push({ path, code });
      if (code === 200 && req.headers['if-none-match'] === etag) {
        res.writeHead(304, head).end();
        return;
      }
      let out = body;
      if (/text|javascript/.test(type) && /\bbr\b/.test(accept)) {
        out = brotliCompressSync(body);
        head['content-encoding'] = 'br';
      } else if (/text|javascript/.test(type) && /gzip/.test(accept)) {
        out = gzipSync(body);
        head['content-encoding'] = 'gzip';
      }
      res.writeHead(code, { ...head, 'content-length': out.length }).end(out);
    };
    const head = headersFor(rules, path);
    if (/\.html$/.test(path) && file(path)) {
      const to = path.replace(/index\.html$|\.html$/, '') || '/';
      hits.push({ path, code: 308 });
      res.writeHead(308, { ...head, location: to }).end();
      return;
    }
    const f = path.endsWith('/') ? file(`${path}index.html`) : file(path) || file(`${path}.html`);
    if (f) return send(200, f, head);
    const nf = file('/404.html');
    if (nf) return send(404, nf, head);
    return send(200, file('/index.html'), head); // 404.html が無いと、どのURLでも index.html が200で返る
  });
  await new Promise((ok) => srv.listen(port, '127.0.0.1', ok));
  return { url: `http://localhost:${srv.address().port}`, hits, close: () => srv.close() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || fileURLToPath(new URL('../public/', import.meta.url)),
    s = await serve(dir, +(process.argv[3] || 8788));
  console.log(`${s.url}/ で ${dir} を配っています。止めるときは Ctrl+C`);
}
