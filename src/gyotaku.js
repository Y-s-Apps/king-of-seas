// gyotaku.js — 釣った魚を、和紙に墨で写した魚拓として描く。形と模様は、ゲームで描く魚そのものから写し取る（画像素材なし）
import { makeRng, clamp, lerp, sstep } from './core.js';
const GW = 264,
  GH = 136,
  prints = new Map();
// view が横向きに描いた魚の下絵（2倍の大きさ）から、1点ずつ paint(明るさ, でこぼこ, 種類, 上下) を呼ぶ
function trace(id, view, scale, paint, gain = 1) {
  const cv = document.createElement('canvas');
  cv.width = GW;
  cv.height = GH;
  const c = cv.getContext('2d'),
    im = c.createImageData(GW, GH),
    s = view.stencil(id, GW * 2, GH * 2);
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const sx = ((x + 0.5 - GW / 2) / scale + GW / 2) * 2,
        sy = ((GH - y - 0.5 - GH / 2) / scale + GH / 2) * 2, // 下絵は下から上へ並ぶ
        i0 = Math.round(sx) - 1,
        j0 = Math.round(sy) - 1;
      let a = 0,
        l = 0,
        r = 0,
        k = 0;
      for (const [i, j] of [
        [i0, j0],
        [i0 + 1, j0],
        [i0, j0 + 1],
        [i0 + 1, j0 + 1],
      ]) {
        if (i < 0 || j < 0 || i >= GW * 2 || j >= GH * 2) continue;
        const q = (j * GW * 2 + i) * 4,
          w = s[q + 3];
        a += w;
        l += s[q] * w;
        r += s[q + 1] * w;
        k += s[q + 2] * w;
      }
      if (a < 40) continue;
      const o = (y * GW + x) * 4,
        ink = paint(l / a / 255, r / a / 255, k / a / 255, x, y);
      im.data.set([18, 22, 26, clamp(ink, 0, 1) * Math.min((a / 4) * gain, 255)], o);
    }
  c.putImageData(im, 0, 0);
  return cv;
}
export function gyotaku(id, rate, view) {
  // rate=その魚種の中での大きさ 0..1。大きい魚ほど大きく写る
  const key = `${id}:${Math.round(rate * 50)}`;
  if (prints.has(key)) return prints.get(key);
  const R = makeRng(id.charCodeAt(0) * 91 + id.length * 7 + Math.round(rate * 50)),
    lat = Array.from({ length: 1024 }, R),
    at = (x, y) => lat[((y & 31) << 5) | (x & 31)],
    vn = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = sstep(0, 1, x - i),
        v = sstep(0, 1, y - j);
      return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
    };
  const cv = trace(id, view, lerp(0.8, 1, clamp(rate, 0, 1)), (l, r, kind, x, y) => {
    // 濃い模様ほど墨が乗る。うろこの縁やくぼみには乗りにくい。目は白く残して、ひとみを描き入れる
    const dark = 1 - sstep(0.12, 0.92, l),
      eye = kind > 0.45 && kind < 0.75,
      dent = clamp(Math.abs(r - 0.5) * 3.4, 0, 1);
    // 墨のかすれ: 格子の乱数をならした濃淡で、ところどころ紙の地を残す
    const n = vn(x / 26, y / 15) * 0.5 + vn(x / 7 + 9, y / 5) * 0.3 + vn(x / 1.6, y / 1.6 + 5) * 0.2,
      dry = lerp(0.34, 1, sstep(0.26, 0.52, n));
    if (eye) return l < 0.35 ? 0.96 : 0.05;
    if (kind > 0.75) return (0.34 + 0.4 * dark + 0.3 * dent) * dry;
    return (0.36 + 0.62 * dark) * (1 - 0.62 * dent) * dry;
  });
  const c = cv.getContext('2d');
  for (let i = 0; i < 9; i++) {
    c.fillStyle = `rgba(18,22,26,${0.25 + 0.4 * R()})`;
    c.beginPath();
    c.arc(R() * GW, GH * (0.1 + 0.8 * R()), 0.5 + R() * 1.3, 0, 7);
    c.fill();
  } // 飛んだ墨
  prints.set(key, cv);
  return cv;
}
// まだ釣っていない魚の影
export function silhouette(id, view) {
  const key = `${id}?`;
  if (!prints.has(key)) prints.set(key, trace(id, view, 0.86, () => 1, 3));
  const cv = prints.get(key);
  cv.className = 'sil';
  return cv;
}
