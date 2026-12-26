// 記録の検査: 壊れた記録、書き換えられた記録、大きさの判、次の目標、逃した大物
//   node tests/record.mjs
import { CFG, GEDO, Sim, SPECIES, TARGETS, SP, ZONES } from '../src/core.js';
import {
  addTrip,
  bestSpot,
  cleanRec,
  newTrip,
  nextGoal,
  settle,
  sizeTier,
  SIZE_NAMES,
  stampCount,
  STAMPS,
} from '../src/record.js';
let bad = 0;
const ok = (c, m) => {
    if (!c) bad++;
    console.log(c ? 'OK ' : 'NG ', m);
  },
  same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1) 壊れた記録、書き換えられた記録
const evil = JSON.parse(
    '{"__proto__":{"x":1},"constructor":{"n":1,"len":30,"kg":1},"madai":{"n":"<img>","len":9999,"kg":1e9,"st":255,"rev":-3},"mebaru":{"len":"30","kg":1},"suzuki":[1],"ishidai":{"n":1.7,"len":50,"kg":2,"st":"<b>"},"kurodai":{"n":1,"len":-5,"kg":1},"left":"yes","rival":{"sp":"__proto__","len":90,"zone":2}}',
  ),
  e = cleanRec(evil);
ok(
  same(Object.keys(e), ['madai', 'ishidai']) &&
    e.madai.len === 78 &&
    e.madai.n === 1 &&
    e.madai.st === 15 &&
    e.ishidai.st === 0 &&
    {}.x === undefined,
  `書き換えられた記録は、知っている項目の、ありえる値だけ残す ${JSON.stringify(e)}`,
);
ok(
  [null, [], 5, 'a', true].every((x) => cleanRec(x) === null),
  '記録でないものは受け取らない',
);
ok(
  [
    { sp: 'tuna', len: 90, zone: 2 },
    { sp: 'hiramasa', len: 90, zone: 7 },
    { sp: 'hiramasa', len: 64, zone: 2 },
    { sp: 'hiramasa', len: 'a', zone: 2 },
    { sp: 'bora', len: 58, zone: 2 },
  ].every((rival) => !cleanRec({ rival }).rival),
  '知らない魚、知らない場所、小さすぎる魚の「逃した大物」は無かったことにする',
);
const good = {
  left: true,
  mebaru: { n: 2, len: 24.1, kg: 0.25, st: 3 },
  hiramasa: { n: 1, len: 100, kg: 9, st: 4, rev: 2 },
  fugu: { n: 3, len: 14.2, kg: 0.08, st: 0 },
  dodge: 4,
  best: { kg: 8.52, n: 6 },
  rival: { sp: 'madai', len: 70, zone: 2, met: 3 },
};
{
  // v3.1で24枚そろえた人の記録。判も自己記録も1つも欠けず、40枚のうちの24枚として続く
  const V31 = {
      left: true,
      ...Object.fromEntries(
        ['mebaru', 'kurodai', 'madai', 'suzuki', 'ishidai', 'hiramasa'].map((k, i) => [
          k,
          { n: 5 + i, len: SP[k].len[1] - 1, kg: +((SP[k].k * (SP[k].len[1] - 1) ** 3) / 1000).toFixed(2), st: 15, ...(i === 5 ? { rev: 1 } : {}) },
        ]),
      ),
      rival: { sp: 'hiramasa', len: 101, zone: 2, met: 2 },
    },
    r = cleanRec(JSON.parse(JSON.stringify(V31)));
  ok(same(r, V31) && stampCount(r) === 24 && STAMPS === 40, `v3.1の満了記録（24/24）は、そのまま${stampCount(r)}/${STAMPS}として続く`);
}
ok(same(cleanRec(JSON.parse(JSON.stringify(good))), good), '正しい記録は1つも欠けずに戻る');
{
  const pick = [null, 0, -1, 1e99, NaN, '', 'x', [], {}, true, 50, { len: 40, kg: 1 }],
    g = () => pick[Math.floor(Math.random() * pick.length)];
  let fails = 0;
  for (let i = 0; i < 20000; i++) {
    const o = { rival: Math.random() < 0.5 ? g() : { sp: SPECIES[i % SPECIES.length].id, len: g(), zone: g(), met: g() } };
    for (const s of SPECIES) o[s.id] = Math.random() < 0.5 ? g() : { n: g(), len: g(), kg: g(), st: g(), rev: g() };
    try {
      const r = cleanRec(o);
      stampCount(r);
      for (const s of SPECIES) nextGoal(r, s.id, i % 24);
      if (/null|NaN/.test(JSON.stringify(r)) || !same(cleanRec(r), r)) fails++;
    } catch {
      fails++;
    }
  }
  ok(!fails, `でたらめな記録2万通りで止まらず、2回通しても同じ（失敗${fails}）`);
}
// 2) 目標は必ず1つ出て、書いてある「自己記録＋○cm」はちょうどその大きさの始まり
{
  let none = 0,
    off = 0,
    sizes = 0,
    long = '';
  for (let m = 0; m < 4096; m++) {
    const r = {},
      mix = (Math.imul(m, 2654435761) >>> 0) / 2 ** 12; // 100万通りから、まんべんなく4096通り
    TARGETS.forEach((s, i) => {
      const b = Math.floor(mix / 4 ** i) % 4;
      if (b)
        r[s.id] = {
          n: 1,
          len: +(s.len[0] + [0, 0.213, 0.517, 0.95][b] * (s.len[1] - s.len[0])).toFixed(1),
          kg: 1,
          st: 0,
        };
    });
    for (const id of [null, 'madai', 'fugu'])
      for (const h of [6, 12, 18, 23]) {
        const g = nextGoal(r, id, h);
        if (!g?.t || !g.how || /undefined|NaN/.test(g.t + g.how)) none++;
        if (g.t.length > long.length) long = g.t;
        const q = g.t.match(/^(.+)の(.+)。自己記録＋([\d.]+)cm$/);
        if (!q) continue;
        sizes++;
        const s = SPECIES.find((x) => x.name === q[1]),
          at = +(r[s.id].len + +q[3]).toFixed(1),
          tier = SIZE_NAMES.indexOf(q[2]);
        if (sizeTier(s, at) !== tier || sizeTier(s, +(at - 0.1).toFixed(1)) >= tier) off++;
      }
  }
  const full = Object.fromEntries(SPECIES.map((s) => [s.id, { n: 9, len: s.len[1] - 1, kg: 1, st: 15 }]));
  ok(!none, `記録の組み合わせ4096通り×時間帯4つ×直前の魚3通りで、目標が必ず1つ出る（いちばん長い文「${long}」）`);
  ok(
    !off && sizes > 1000,
    `「自己記録＋○cm」を${sizes}件逆算。その長さで判に届き、0.1cm短いと届かない（食い違い${off}）`,
  );
  ok(
    nextGoal(full, 'madai', 6).kind === 'record' &&
      nextGoal(full, 'fugu', 6).kind === 'record' &&
      stampCount(full) === STAMPS,
    `${STAMPS}枚そろった後も目標が続く「${nextGoal(full, 'madai', 6).t}」`,
  );
}
// 3) まだ見ぬ魚の手がかりどおりに投げると、その魚が増えるか（実際に抽選して数える）
{
  const H = { dawn: 5.9, day: 12, dusk: 17.6, night: 22 };
  for (const s of TARGETS) {
    const b = bestSpot(s.id),
      rate = (f) => {
        let n = 0;
        for (let i = 0; i < 6000; i++) {
          const g = f(i),
            m = new Sim({ seed: i * 13 + 5, tod: g.h, todRate: 0 });
          m.hot.x = 99;
          m.tana = g.t;
          m.rig = { x: 0, z: g.d };
          if (m.pickFish().sp.id === s.id) n++;
        }
        return n / 6000;
      },
      hit = rate(() => ({ h: H[b.band], t: b.tana, d: ZONES[b.zone].d })),
      rnd = rate((i) => ({ h: Object.values(H)[i % 4], t: (i >> 2) % 3, d: 9 + ((i * 0.618) % 1) * 25 }));
    ok(
      hit > rnd * 1.7,
      `${s.name}: 手がかりどおり${(hit * 100).toFixed(0)}% / でたらめ${(rnd * 100).toFixed(0)}%（${(hit / rnd).toFixed(1)}倍）`,
    );
  }
}
// 4) 逃した大物: 逃した距離でだけ会う、大きい方が残る、取り返すと消える
{
  const meet = (zone, d) => {
      let n = 0;
      for (let i = 0; i < 4000; i++) {
        const m = new Sim({ seed: i * 11 + 3, tod: 6 });
        m.rival = { sp: 'hiramasa', len: 95.3, zone, met: 1 };
        m.rig = { x: 0, z: d };
        m.pickFish();
        if (m.rematch) n++;
      }
      return n / 4000;
    },
    near = meet(2, 30);
  ok(
    Math.abs(near - CFG.rivalP) < 0.03 && meet(2, 12) === 0,
    `逃した距離でだけ会える（割合${(near * 100).toFixed(0)}%、違う距離0%）`,
  );
  const r = { mebaru: { n: 1, len: 20, kg: 0.2, st: 1 } },
    L = (sp, len, res = 'broken', x = {}) => settle(r, { res, sp, len, kg: 1, zone: 2, ...x });
  L('madai', 50);
  const none = !r.rival;
  L('madai', 65);
  L('hiramasa', 90);
  const keep = r.rival.sp;
  L('hiramasa', 108);
  L('hiramasa', 108, 'hookout', { rematch: true });
  const back = L('hiramasa', 108, 'caught', { rematch: true });
  ok(
    none && keep === 'madai' && back.revenge === 3 && !r.rival && r.hiramasa.rev === 1,
    '小さめは残らない、残るのは1匹だけ、取り返すと印が付いて海から消える',
  );
  const z = {};
  settle(z, { res: 'broken', sp: 'kurodai', len: 55, kg: 3, zone: 0 });
  ok(!z.rival && !!SP.kurodai, '1匹も釣っていないうちは発生しない');
}
// 5) 外道: 判も「逃した大物」も付かず、目標にもならない。釣行の合計にも入らない
{
  const r = { mebaru: { n: 1, len: 20, kg: 0.2, st: 1 } },
    trip = newTrip(r),
    put = (sp, res, len, kg, from, to) => {
      const q = { sp, res, len, kg, zone: 1, bait: { from, to } };
      settle(r, q);
      addTrip(trip, r, q);
    };
  for (const s of GEDO) put(s.id, 'caught', s.len[1], 1, 12, 12 - s.gedo);
  put('bora', 'broken', 60, 3, 5, 4);
  const clean = !r.rival && stampCount(r) === 1 && GEDO.every((s) => r[s.id].n === 1 && !r[s.id].st) && !trip.n && !trip.kg;
  put('isaki', 'caught', 35, 0.7, 4, 3);
  put('mejina', 'caught', 41, 1.4, 3, 2);
  ok(
    clean && trip.n === 2 && trip.kg === 2.1 && r.best.kg === 2.1 && trip.bad === GEDO.reduce((a, s) => a + s.gedo, 0) + 1,
    `外道5種を釣っても判は増えず、釣行の合計は狙う魚だけ（${trip.n}匹 ${trip.kg}kg、外道に取られたエサ${trip.bad}つ）`,
  );
  const names = new Set(GEDO.map((s) => s.name));
  let n = 0;
  for (let i = 0; i < 3000; i++) {
    const o = {};
    for (const s of SPECIES) if (Math.random() < 0.6) o[s.id] = { n: 1, len: s.len[0] + Math.random() * (s.len[1] - s.len[0]), kg: 1, st: 1 };
    const g = nextGoal(cleanRec(o) || {}, SPECIES[i % SPECIES.length].id, i % 24);
    if ([...names].some((x) => g.t.includes(x))) n++;
  }
  ok(!n, `外道は「次の目標」にならない（3000通りで${n}回）`);
}
process.exitCode = bad ? 1 : 0;
