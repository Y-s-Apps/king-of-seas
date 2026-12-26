// dom.js — 画面へHTMLを入れる唯一の入口。差し込んだ値は必ず文字として無害化する
// html`...` で作った部品だけがそのまま入り、それ以外の値に含まれる < > & " ' は文字に置きかわる
export const $ = (id) => document.getElementById(id);

class Html {
  constructor(s) {
    this.s = s;
  }
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const str = (v) =>
  v instanceof Html
    ? v.s
    : Array.isArray(v)
      ? v.map(str).join('')
      : v == null || v === false
        ? ''
        : String(v).replace(/[&<>"']/g, (c) => ESC[c]);
export const html = (parts, ...vals) => new Html(parts.reduce((a, s, i) => a + str(vals[i - 1]) + s));
export const fixed = (s) => new Html(s); // ソースに書いてある決まった文（助言の <b> など）だけに使う。記録や入力から作った文字には使わない

// CSPの require-trusted-types-for に対応したブラウザでは、ここで作ったもの以外は innerHTML に入らない
let policy = null;
try {
  policy = window.trustedTypes?.createPolicy('game', { createHTML: (s) => s });
} catch {
  /* 名前の登録を許さない場所では、ふつうの文字列で渡す */
}
export function setHtml(el, h) {
  if (!(h instanceof Html)) throw new TypeError('setHtml には html`` で作ったものだけを渡す');
  el.innerHTML = policy ? policy.createHTML(h.s) : h.s;
}
