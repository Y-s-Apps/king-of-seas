# 海の王者

縦画面で親指1本で遊ぶ、磯のウキ釣りゲーム。スマホのブラウザで動く。

**遊ぶ:** <https://king-of-seas.y-s-apps.workers.dev/>

外部のライブラリや素材は使っていない。描画は WebGL2、音は WebAudio で合成し、魚の絵もすべてプログラムで描いている。

## 遊び方

1. 画面を下へ引いて離すと投げる。
2. ウキが沈んだら、上へはじいて掛ける。細かく何度もつつくのは外道なので、下へはじいてかわす。
3. 魚が走ったら、押したまま逆へ竿を倒す。止まったら押して巻く。糸が切れそうになったら指を離す。
4. 「すくう」が出たら押す。

エサは1回の釣行に12個。釣った魚は魚拓帳に残る（記録は遊んだ端末のブラウザの中だけに保存される）。

## 中身

| 場所 | 中身 |
|---|---|
| `public/` | 公開するフォルダ。`src/` から組み立てたもので、直接は書き換えない |
| `src/` | ソース。`meta.json` が題名と説明文、`core.js` が魚、エサ、糸の計算 |
| `build.mjs` | 組み立て（Node 18以上。`npm install` は不要） |
| `wrangler.jsonc` | Cloudflare へ公開する設定 |
| `tests/` | 検査。ブラウザを使うものは Playwright が要る |

## 動かす

```
node build.mjs           # src/ から public/ を作り直す
node tests/serve.mjs     # 公開先と同じヘッダーを付けて http://localhost:8788/ で開く
node build.mjs test      # 検査用の tests/build/ を作る
node tests/play.mjs      # 投げてから釣れるまでの通しの検査
node tests/all.mjs       # 全部の検査（9分ほど）。記録は logs/
```

`src/` を直したら `node build.mjs` を動かして、`public/` も一緒にコミットする。`tests/build/` は外から動かす入口（`__G`）が付いた検査用なので、公開しない。

## 公開（Cloudflare Workers）

Cloudflare の Worker `king-of-seas` をこのリポジトリにつなぐと、`main` が変わるたびに `public/` が自動で公開される。設定は `wrangler.jsonc` にある。

| Cloudflareの画面の設定（Settings → Builds） | 値 |
|---|---|
| Git branch | `main` |
| Build command | 空欄 |
| Deploy command | `npx wrangler deploy` |
| Root directory | 空欄 |

安全のためのヘッダーは `public/_headers` に入っている。Web Analytics や Rocket Loader のように、ページへ自動でスクリプトを足す機能はオンにしない（このゲームは自分のファイル以外のスクリプトを止めるので、動かずエラーだけが増える）。

## 直す時の決まり

- 画面へHTMLを入れる時は `src/dom.js` の `html` と `setHtml` だけを使う。`style="..."` や `onclick="..."` もHTMLに書かない。どちらもCSPで止まる。
- 記録の保存名 `mouittou.save` は変えない。変えると、遊んだ人の釣果が読めなくなる。
- 勝負の中身を変えていないつもりなら、`node tests/sim.mjs 60` の「勝負の指紋」は `ffdc666e7225b88b` のままになる。
