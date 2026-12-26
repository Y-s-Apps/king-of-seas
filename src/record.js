// record.js — 記録の読み込みと検査、大きさの判、次の目標、逃した大物。画面にも通信にも依存しない
import { SPECIES, TARGETS, SP, ZONES, TANA, TOD_LABEL, BITES, spotOdds, todBand } from './core.js';
export const SIZE_NAMES = ['小型', '良型', '大型', '特大'];
const SIZE_FROM = [0, 0.3, 0.6, 0.86]; // 小型・良型・大型・特大の始まり（その魚種の中での割合）
export const sizeRate = (sp, len) => (len - sp.len[0]) / (sp.len[1] - sp.len[0]);
export const sizeTier = (sp, len) =>
  len ? SIZE_FROM.filter((t, i) => i === 0 || sizeRate(sp, len) > t).length - 1 : -1; // -1=まだ釣っていない
// 大きさの判は、その大きさの魚を実際に釣って1つずつ押す（st=押した判のビット）。小さい魚にも釣る理由が残る。判を持たない前の版の記録には、いちばん大きい1匹の判だけを押す
export const stampsOf = (s, r) => (r ? r.st | (1 << sizeTier(s, r.len)) : 0);
export const STAMPS = TARGETS.length * 4; // 判の総数
export const stampCount = (rec) =>
  TARGETS.reduce((a, s) => {
    let b = stampsOf(s, rec[s.id]),
      n = 0;
    for (; b; b >>= 1) n += b & 1;
    return a + n;
  }, 0);
const RIVAL_FROM = 0.45; // その魚種の上から半分ほどの大きさから、逃すと海に残る
const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) && v >= lo ? Math.min(v, hi) : 0);

export const hasCatch = (rec) => TARGETS.some((s) => rec[s.id]); // 狙う魚を1匹でも釣っているか

// 壊れた記録や書き換えられた記録で画面が止まらないよう、知っている項目の、ありえる範囲の数字だけを受け取る
export function cleanRec(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  if (o.left === true) out.left = true;
  for (const s of SPECIES) {
    const r = Object.hasOwn(o, s.id) ? o[s.id] : null;
    if (!r || typeof r !== 'object') continue;
    const len = num(r.len, s.len[0] - 0.1, s.len[1]),
      kg = num(r.kg, 0.01, Math.ceil(s.k * s.len[1] ** 3 * 0.107) / 100);
    if (!len || !kg) continue;
    out[s.id] = { n: Math.floor(num(r.n, 1, 99999)) || 1, len, kg, st: s.gedo ? 0 : Math.floor(num(r.st, 0, 15)) };
    const rev = Math.floor(num(r.rev, 1, 9999));
    if (rev) out[s.id].rev = rev;
  }
  const dodge = Math.floor(num(o.dodge, 1, 9999)); // 外道をかわした回数
  if (dodge) out.dodge = dodge;
  const b = o.best && typeof o.best === 'object' ? num(o.best.kg, 0.01, 999) : 0; // いちばん重い釣行
  if (b) out.best = { kg: b, n: Math.floor(num(o.best.n, 1, 99)) || 1 };
  const v = o.rival;
  if (v && !SP[v.sp]?.gedo && typeof v === 'object' && typeof v.sp === 'string' && Object.hasOwn(SP, v.sp) && [0, 1, 2].includes(v.zone)) {
    const s = SP[v.sp],
      len = num(v.len, s.len[0], s.len[1]);
    if (len && sizeRate(s, len) >= RIVAL_FROM - 0.01)
      out.rival = { sp: v.sp, len, zone: v.zone, met: Math.floor(num(v.met, 1, 999)) || 1 };
  }
  return out;
}

// 1勝負の結果を記録へ書き込み、画面に出す内容を返す
export function settle(rec, r) {
  const sp = SP[r.sp],
    o = rec[r.sp],
    out = { known: !!o, stamps: [] },
    rv = rec.rival;
  if (sp.gedo) {
    // 外道: 数と大きさだけを残す。判も、逃した大物の扱いもしない
    out.gedo = true;
    if (r.res === 'caught') rec[r.sp] = { n: (o?.n || 0) + 1, len: Math.max(o?.len || 0, r.len), kg: Math.max(o?.kg || 0, r.kg), st: 0 };
  } else if (r.res === 'caught') {
    const best = Math.max(o?.len || 0, r.len),
      tier = sizeTier(sp, r.len),
      had = stampsOf(sp, o);
    Object.assign(out, { isNew: !o || r.len > o.len, first: !o, prev: o?.len, best });
    if (!(had & (1 << tier))) out.stamps.push(tier);
    rec[r.sp] = { n: (o?.n || 0) + 1, len: best, kg: Math.max(o?.kg || 0, r.kg), st: had | (1 << tier) };
    if (o?.rev) rec[r.sp].rev = o.rev;
    if (r.rematch && rv) {
      rec[r.sp].rev = (o?.rev || 0) + 1;
      out.revenge = rv.met + 1;
      delete rec.rival;
    }
  } else {
    const any = hasCatch(rec);
    if (r.rematch && rv) {
      rv.met++;
      out.rival = 'again';
    } else if (any && sizeRate(sp, r.len) >= RIVAL_FROM && (!rv || sizeRate(sp, r.len) > sizeRate(SP[rv.sp], rv.len))) {
      rec.rival = { sp: r.sp, len: r.len, zone: r.zone, met: 1 };
      out.rival = 'new';
    }
  }
  return out;
}

// ---- 狙い方 ---- 出現の計算式から、その魚（その大きさ以上）にいちばん会いやすい時間・距離・タナを引く
export function bestSpot(id, q0 = 0, q1 = 1, band = null) {
  let b = { p: -1 };
  for (const h of band ? [band] : Object.keys(TOD_LABEL))
    for (let z = 0; z < 3; z++)
      for (let t = 0; t < 3; t++) {
        const p = spotOdds(id, h, t, ZONES[z].d, q0, q1);
        if (p > b.p) b = { p, band: h, zone: z, tana: t };
      }
  return b;
}
const place = (b, time) =>
  `${time ? TOD_LABEL[b.band] + 'の' : ''}${ZONES[b.zone].name}、${TANA[b.tana].label === '中層' ? '中層の' : TANA[b.tana].label}タナ`;
export function howTo(id, q0 = 0, q1 = 1, tod = null) {
  const all = bestSpot(id, q0, q1);
  if (tod === null) return place(all, true);
  const now = bestSpot(id, q0, q1, todBand(tod));
  return now.p > all.p * 0.45 ? place(now, false) : place(all, true);
} // 今の時間でも十分に会えるなら、時間は言わない
export const fishName = (rec, id) => (rec[id] ? SP[id].name : '正体不明の魚');
export const about = (len) => Math.round(len / 5) * 5;

// 次の目標は常に1つ。逃した大物 → いま釣った魚の、まだ無い判（会いやすい大きさから）→ まだ見ぬ魚 → 残りの判 → 自己記録
export function nextGoal(rec, lastId, tod) {
  const rv = rec.rival;
  if (rv)
    return {
      kind: 'rival',
      t: `逃した${about(rv.len)}cmを取り返す`,
      how: `${ZONES[rv.zone].name}へ投げる。${fishName(rec, rv.sp)}`,
    };
  const band = todBand(tod),
    left = (s) => {
      const b = stampsOf(s, rec[s.id]);
      return [0, 1, 2, 3]
        .filter((i) => !(b & (1 << i)))
        .map((i) => ({ s, i, q0: SIZE_FROM[i], q1: SIZE_FROM[i + 1] ?? 1 }))
        .map((g) => ({ ...g, p: bestSpot(s.id, g.q0, g.q1, band).p }));
    };
  const say = ({ s, i, q0, q1 }) => {
    const cm = (q) => s.len[0] + q * (s.len[1] - s.len[0]);
    let need = Math.floor(cm(q0) * 10); // その大きさの判になる、いちばん小さい長さ（0.1cm単位）
    while (sizeTier(s, need / 10) < i) need++;
    const gap = need / 10 - rec[s.id].len;
    return {
      kind: 'size',
      t:
        gap > 0
          ? `${s.name}の${SIZE_NAMES[i]}。自己記録＋${gap.toFixed(1)}cm` // いま釣った魚からの差と読み違えないよう、何からの差かを書く
          : `${s.name}の${SIZE_NAMES[i]}。${Math.floor(cm(q1))}cmまでの1匹`,
      how: howTo(s.id, q0, q1, tod),
      id: s.id,
      q0,
      q1,
    };
  };
  const top = (a) => a.sort((x, y) => y.p - x.p)[0],
    unseen = TARGETS.filter((s) => !rec[s.id]),
    up = (s) => (rec[s.id] ? left(s).filter((g) => g.p > 0.02 && g.i > sizeTier(s, rec[s.id].len)) : []); // 上の大きさを先に出す。もう釣った大きさより小さい判は最後に回す
  const aim = SP[lastId]?.gedo ? null : SP[lastId],
    last = aim && top(up(aim));
  if (last) return say(last);
  if (unseen.length) {
    const u = top(unseen.map((s) => ({ s, p: bestSpot(s.id, 0, 1, band).p }))).s;
    return { kind: 'unseen', t: 'まだ見ぬ魚に会う', how: howTo(u.id, 0, 1, tod), id: u.id, q0: 0, q1: 1 };
  }
  const big = TARGETS.flatMap(up);
  if (big.length) return say(top(big));
  const rest = TARGETS.flatMap(left);
  if (rest.length) return say(top(rest));
  const s = aim || TARGETS[0];
  return {
    kind: 'record',
    t: `${s.name}の自己記録 ${rec[s.id].len.toFixed(1)}cmを超える`,
    how: howTo(s.id, 0.86, 1, tod),
  };
}
export const biteNote = (id) => BITES[id].say;

// ---- 釣行 ---- エサを持って磯に立ってから、使いきるまで
export const newTrip = (rec) => ({ n: 0, kg: 0, fish: {}, gedo: {}, bad: 0, was: rec.best?.kg || 0 });
// 決着を釣行に足す。いちばん重い釣行なら記録も書き換える（途中でやめても、それまでの分は残る）
export function addTrip(trip, rec, r) {
  const g = !!SP[r.sp].gedo;
  if (g) trip.bad += r.bait.from - r.bait.to;
  if (r.res !== 'caught') return;
  const a = g ? trip.gedo : trip.fish,
    q = (a[r.sp] ||= { n: 0, len: 0 });
  q.n++;
  q.len = Math.max(q.len, r.len);
  if (g) return;
  trip.n++;
  trip.kg = Math.round((trip.kg + r.kg) * 100) / 100;
  if (trip.kg > (rec.best?.kg || 0)) rec.best = { kg: trip.kg, n: trip.n };
}
