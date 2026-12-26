// models.js — 手続き生成の3Dモデル（リール・岩場・ウキ・タモ）。魚は fish.js
// ---- 汎用メッシュ ----
export class MeshB {
  constructor() {
    this.P = [];
    this.N = [];
    this.C = [];
    this.I = [];
  }
  v(p, n, c) {
    this.P.push(...p);
    this.N.push(...n);
    this.C.push(...c);
    return this.P.length / 3 - 1;
  }
  // 回転体: prof=[[r,h],...] を軸 ax に沿って
  lathe(prof, o, ax, col, seg = 24, colFn = null) {
    const n = norm(ax),
      t = norm(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0])),
      b = cross(n, t);
    const base = this.P.length / 3;
    prof.forEach(([r, h], i) => {
      const p0 = prof[Math.max(0, i - 1)],
        p1 = prof[Math.min(prof.length - 1, i + 1)],
        dr = p1[0] - p0[0],
        dh = p1[1] - p0[1],
        m = Math.hypot(dr, dh) || 1;
      const nr = dh / m,
        nh = -dr / m;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * 6.28319,
          c = Math.cos(a),
          s = Math.sin(a);
        const d = [0, 1, 2].map((k) => t[k] * c + b[k] * s);
        this.v(
          [0, 1, 2].map((k) => o[k] + d[k] * r + n[k] * h),
          [0, 1, 2].map((k) => d[k] * nr + n[k] * nh),
          colFn ? colFn(i, a) : col,
        );
      }
    });
    for (let i = 0; i < prof.length - 1; i++)
      for (let j = 0; j < seg; j++) {
        const q = base + i * (seg + 1) + j;
        this.I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
    return this;
  }
  tube(pts, rad, col, seg = 8) {
    const base = this.P.length / 3;
    let up = [0.13, 0.99, 0.05];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)],
        c = pts[Math.min(pts.length - 1, i + 1)],
        t = norm([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      let s = cross(t, up);
      if (Math.hypot(...s) < 1e-3) s = cross(t, [1, 0, 0]);
      s = norm(s);
      const u = cross(s, t);
      up = u;
      const r = typeof rad === 'function' ? rad(i / (pts.length - 1)) : rad;
      for (let j = 0; j <= seg; j++) {
        const g = (j / seg) * 6.28319,
          d = [0, 1, 2].map((k) => s[k] * Math.cos(g) + u[k] * Math.sin(g));
        this.v(
          [0, 1, 2].map((k) => p[k] + d[k] * r),
          d,
          typeof col === 'function' ? col(i / (pts.length - 1)) : col,
        );
      }
    });
    for (let i = 0; i < pts.length - 1; i++)
      for (let j = 0; j < seg; j++) {
        const q = base + i * (seg + 1) + j;
        this.I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
    return this;
  }
  done() {
    return {
      P: new Float32Array(this.P),
      N: new Float32Array(this.N),
      C: new Float32Array(this.C),
      I: new Uint16Array(this.I),
    };
  }
}
export const norm = (a) => {
  const m = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// スピニングリール。ローカル: z=竿先方向, y=竿から離れる方向(下), x=ハンドル軸。原点=リールフット
export function buildReel() {
  const dark = [0.035, 0.037, 0.042, 0.55],
    sil = [0.62, 0.64, 0.67, 1],
    gold = [0.8, 0.52, 0.2, 1],
    blk = [0.018, 0.018, 0.02, 0.4],
    line = [0.62, 0.75, 0.22, 0.12];
  const body = new MeshB();
  body.tube(
    [
      [0, 0.004, -0.055],
      [0, 0.01, -0.02],
      [0, 0.01, 0.02],
      [0, 0.004, 0.055],
    ],
    0.0065,
    dark,
    10,
  );
  body.tube(
    [
      [0, 0.008, -0.004],
      [0, 0.035, -0.008],
      [0, 0.062, -0.004],
    ],
    (t) => 0.0085 + 0.004 * t,
    dark,
    10,
  );
  body.lathe(
    [
      [0, -0.034],
      [0.017, -0.031],
      [0.026, -0.018],
      [0.029, 0],
      [0.027, 0.014],
      [0.022, 0.022],
    ],
    [0, 0.078, -0.012],
    [0, 0, 1],
    dark,
    26,
  );
  body.lathe(
    [
      [0.0, -0.024],
      [0.014, -0.024],
      [0.021, -0.016],
      [0.023, 0],
      [0.021, 0.016],
      [0.014, 0.024],
      [0, 0.024],
    ],
    [0, 0.08, -0.012],
    [1, 0, 0],
    dark,
    24,
  );
  body.lathe(
    [
      [0.0135, 0.0],
      [0.015, 0.002],
      [0.015, 0.004],
      [0.0, 0.004],
    ],
    [0.022, 0.08, -0.012],
    [1, 0, 0],
    gold,
    24,
  );
  const rotor = new MeshB();
  rotor.lathe(
    [
      [0.022, -0.004],
      [0.031, 0.0],
      [0.033, 0.01],
      [0.033, 0.02],
      [0.03, 0.026],
      [0.018, 0.027],
    ],
    [0, 0, 0],
    [0, 0, 1],
    dark,
    30,
  );
  for (const s of [-1, 1])
    rotor.tube(
      [
        [s * 0.031, 0, 0.01],
        [s * 0.042, 0, 0.022],
        [s * 0.045, 0, 0.04],
        [s * 0.043, 0, 0.056],
      ],
      (t) => 0.0085 - 0.003 * t,
      dark,
      8,
    );
  const ba = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    ba.push([Math.cos(a) * 0.043, -Math.sin(a) * 0.036, 0.056 + Math.sin(a) * 0.018]);
  }
  rotor.tube(ba, 0.0016, sil, 7);
  rotor.lathe(
    [
      [0.004, -0.003],
      [0.0062, 0],
      [0.004, 0.003],
    ],
    [0.043, 0, 0.056],
    [1, 0, 0.4],
    gold,
    12,
  );
  const spool = new MeshB();
  spool.lathe(
    [
      [0.022, 0.022],
      [0.03, 0.024],
      [0.0305, 0.028],
      [0.0285, 0.03],
    ],
    [0, 0, 0],
    [0, 0, 1],
    sil,
    32,
  );
  spool.lathe(
    [
      [0.0265, 0.03],
      [0.0272, 0.034],
      [0.0272, 0.052],
      [0.0265, 0.056],
    ],
    [0, 0, 0],
    [0, 0, 1],
    line,
    32,
  );
  spool.lathe(
    [
      [0.0285, 0.056],
      [0.0312, 0.058],
      [0.0312, 0.061],
      [0.029, 0.064],
      [0.02, 0.065],
    ],
    [0, 0, 0],
    [0, 0, 1],
    sil,
    32,
  );
  spool.lathe(
    [
      [0.02, 0.064],
      [0.0195, 0.073],
      [0.0165, 0.077],
      [0, 0.077],
    ],
    [0, 0, 0],
    [0, 0, 1],
    gold,
    20,
    (i, a) => (i === 1 && Math.sin(a * 10) > 0.2 ? [0.25, 0.15, 0.05, 1] : gold),
  );
  const handle = new MeshB(); // 軸=x, 原点=ギア中心
  handle.lathe(
    [
      [0.0065, 0.024],
      [0.0065, 0.046],
      [0.009, 0.048],
      [0.009, 0.052],
      [0, 0.052],
    ],
    [0, 0, 0],
    [1, 0, 0],
    sil,
    16,
  );
  handle.tube(
    [
      [0.05, 0, 0],
      [0.056, 0.02, 0.002],
      [0.058, 0.044, 0.003],
      [0.056, 0.062, 0.003],
    ],
    (t) => 0.0058 - 0.0016 * t,
    sil,
    10,
  );
  handle.lathe(
    [
      [0.003, 0],
      [0.0085, 0.004],
      [0.0145, 0.012],
      [0.0165, 0.022],
      [0.0135, 0.033],
      [0.006, 0.037],
      [0, 0.037],
    ],
    [0.055, 0.062, 0.003],
    [1, 0, 0],
    blk,
    20,
  );
  return { body: body.done(), rotor: rotor.done(), spool: spool.done(), handle: handle.done() };
}
export function buildFloat() {
  // 棒ウキ。y=0 が喫水線
  const m = new MeshB(),
    red = [0.95, 0.1, 0.02, 0.5],
    yel = [0.95, 0.7, 0.05, 0.5],
    wht = [0.9, 0.9, 0.88, 0.5],
    blk = [0.02, 0.02, 0.022, 0.5];
  m.lathe(
    [
      [0, -0.42],
      [0.007, -0.41],
      [0.007, -0.26],
    ],
    [0, 0, 0],
    [0, 1, 0],
    blk,
    10,
  );
  m.lathe(
    [
      [0.007, -0.26],
      [0.0315, -0.22],
      [0.049, -0.13],
      [0.0473, -0.05],
      [0.0298, 0.015],
      [0.014, 0.045],
    ],
    [0, 0, 0],
    [0, 1, 0],
    blk,
    18,
    (i) => (i > 3 ? wht : blk),
  );
  m.lathe(
    [
      [0.0149, 0.045],
      [0.0149, 0.115],
    ],
    [0, 0, 0],
    [0, 1, 0],
    yel,
    12,
  );
  m.lathe(
    [
      [0.0149, 0.115],
      [0.0149, 0.175],
    ],
    [0, 0, 0],
    [0, 1, 0],
    blk,
    12,
  );
  m.lathe(
    [
      [0.0149, 0.175],
      [0.0149, 0.245],
    ],
    [0, 0, 0],
    [0, 1, 0],
    yel,
    12,
  );
  m.lathe(
    [
      [0.0149, 0.245],
      [0.0166, 0.25],
      [0.0219, 0.29],
      [0.0236, 0.33],
      [0.0184, 0.365],
      [0, 0.378],
    ],
    [0, 0, 0],
    [0, 1, 0],
    red,
    14,
  );
  return m.done();
}
export function buildNet(side = 1) {
  // タモ: 明るい枠、深い網袋、手元まで伸びる柄
  const m = new MeshB(),
    rim = [0.95, 0.52, 0.1, 0.5],
    cord = [0.62, 0.74, 0.66, 0.15],
    shaft = [0.05, 0.052, 0.06, 0.55],
    ring = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * 6.28319;
    ring.push([Math.cos(a) * 0.6, 0, Math.sin(a) * 0.54]);
  }
  m.tube(ring, 0.022, rim, 8);
  m.tube(
    [
      [side * 0.06, 0.0, -0.53],
      [side * 0.09, 0.06, -0.66],
    ],
    0.034,
    [0.75, 0.5, 0.18, 0.9],
    10,
  );
  m.tube(
    [
      [side * 0.09, 0.06, -0.66],
      [side * 0.2, 0.8, -1.75],
      [side * 0.32, 1.75, -2.95],
      [side * 0.42, 2.5, -3.75],
    ],
    (t) => 0.021 + 0.012 * t,
    shaft,
    10,
  );
  const D = 0.62,
    bag = (f) => -D * Math.pow(1 - f * f, 0.62); // 網目は斜めに組む
  for (const s of [-1, 1])
    for (let k = 0; k < 22; k++) {
      const q = [];
      for (let i = 0; i <= 9; i++) {
        const f = 1 - (i / 9) * 0.93,
          a = (k / 22) * 6.28319 + s * (1 - f) * 1.15;
        q.push([Math.cos(a) * 0.59 * f, bag(f), Math.sin(a) * 0.53 * f]);
      }
      m.tube(q, 0.0052, cord, 4);
    }
  return m.done();
}
export function buildReef() {
  // 沈み根: 水面下に見える岩の塊
  const m = new MeshB(),
    N = 26,
    H = 12,
    rr = (a, t) =>
      0.78 + 0.22 * Math.sin(a * 3 + 1.3) + 0.13 * Math.sin(a * 7 + t * 5) + 0.07 * Math.sin(a * 13 - t * 9);
  for (let j = 0; j <= H; j++)
    for (let i = 0; i <= N; i++) {
      const t = j / H,
        a = (i / N) * 6.28319,
        r = Math.sin(t * 1.5708) * rr(a, t),
        y = Math.cos(t * 1.5708) * (0.3 + 0.1 * Math.sin(a * 2) * t),
        c = 0.55 + 0.45 * Math.sin(a * 5 + t * 11) * Math.sin(t * 9 + a * 2);
      m.v([Math.cos(a) * r, y, Math.sin(a) * r * 0.72], norm([Math.cos(a) * t, 1 - t * 0.6, Math.sin(a) * t]), [
        0.05 * c + 0.012,
        0.058 * c + 0.016,
        0.03 * c + 0.01,
        0,
      ]);
      if (i < N && j < H) {
        const q = j * (N + 1) + i;
        m.I.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1);
      }
    }
  return m.done();
}
export function buildRock() {
  // 足元の岩場
  const m = new MeshB(),
    NX = 110,
    NZ = 90;
  const hh = (x, z) => {
    const n = (a, b) =>
      Math.sin(a * 1.7 + b * 2.3) * 0.5 +
      Math.sin(a * 3.9 - b * 1.9 + 1.3) * 0.3 +
      Math.sin(a * 8.3 + b * 7.1 + 0.4) * 0.14 +
      Math.sin(a * 15.1 - b * 13.7) * 0.07;
    const sd = (t) => {
      t = Math.min(1, Math.max(0, t));
      return t * t * (3 - 2 * t);
    };
    const edge =
      2.75 +
      3.5 * sd((x - 1.75) / 1.3) +
      2.6 * sd((-x - 1.9) / 1.2) +
      0.42 * Math.sin(x * 1.15 + 0.8) +
      0.22 * Math.sin(x * 2.9) +
      0.08 * Math.sin(x * 7.7);
    let h = (edge - z) * (1.75 - 0.9 * sd((Math.abs(x) - 1.6) / 1.4));
    h = (Math.floor(h * 1.9 + n(x, z) * 0.7) / 1.9) * 0.34 + h * 0.66 + n(x, z) * 0.2;
    return Math.min(1.9 - 0.85 * sd((z - 2.6) / 1.6) + n(x * 2, z * 2) * 0.16, Math.max(-1.6, h));
  };
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NZ; j++) {
      const x = (i / NX - 0.5) * 11,
        z = -0.6 + (j / NZ) * 9,
        e = 0.03,
        y = hh(x, z);
      m.v([x, y, z], norm([hh(x - e, z) - hh(x + e, z), 2 * e, hh(x, z - e) - hh(x, z + e)]), [1, 1, 1, 0]);
      if (i < NX && j < NZ) {
        const q = i * (NZ + 1) + j;
        m.I.push(q, q + 1, q + NZ + 1, q + 1, q + NZ + 2, q + NZ + 1);
      }
    }
  return m.done();
}
export function buildBird() {
  const m = new MeshB(),
    c = [0.55, 0.57, 0.6, 0];
  m.tube(
    [
      [0, 0, -0.16],
      [0, 0.01, 0],
      [0, 0, 0.2],
    ],
    (t) => 0.035 * Math.sin(Math.PI * (0.12 + t * 0.8)),
    c,
    6,
  );
  return m.done();
}
