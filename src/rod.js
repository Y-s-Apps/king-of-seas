// rod.js — 見た目の竿。先細りの弾性梁として毎フレーム曲げを解く（ビュー空間）
import { norm, dot } from './models.js';
export class Rod {
  constructor(side = -1) {
    this.n = 30;
    this.len = 3.35;
    this.side = side;
    this.pitch = 0.62;
    this.pv = 0;
    this.yaw = 0;
    this.f = [0, 0, 0];
    this.fv = [0, 0, 0];
    this.EI = Array.from({ length: this.n + 1 }, (_, i) => 4.4 * Math.pow(1 - 0.9 * (i / this.n), 2.5) + 0.016);
    this.pts = [];
    this.solve();
  }
  // 荷重の向きは、実際の竿先から糸の行き先へ。竿先をならした位置で測るので振動しない
  dirTo(tv, dt) {
    const t = this.tip,
      s = this.tipS || (this.tipS = t.slice()),
      k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < 3; i++) s[i] += (t[i] - s[i]) * k;
    return norm([tv[0] - s[0], tv[1] - s[1], tv[2] - s[2]]);
  }
  butt() {
    return [0.315 * this.side, -0.8, 0.86];
  }
  // tgt: 目標{pitch,yaw}, dir: 糸の方向(単位, ビュー空間), load: 0..1.4
  update(tgt, dir, load, dt, stiff = 90) {
    dt = Math.min(dt, 1 / 30);
    const n = Math.max(1, Math.ceil(dt / (1 / 240))),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      const pa = (tgt.pitch - this.pitch) * stiff - this.pv * (tgt.d ?? 15);
      this.pv += pa * h;
      this.pitch += this.pv * h;
      this.yaw += (tgt.yaw - this.yaw) * (1 - Math.exp(-9 * h));
      // 穂先の慣性: 竿を振ると反対向きにしなる
      const cp = Math.cos(this.pitch),
        sp = Math.sin(this.pitch),
        up = [0, cp, -sp],
        in1 = Math.max(-0.5, Math.min(0.5, -pa * 0.012));
      const want = [dir[0] * load + up[0] * in1, dir[1] * load + up[1] * in1 - 0.018, dir[2] * load + up[2] * in1];
      const w = 21,
        z = 0.24;
      for (let k = 0; k < 3; k++) {
        this.fv[k] += (w * w * (want[k] - this.f[k]) - 2 * z * w * this.fv[k]) * h;
        this.f[k] += this.fv[k] * h;
      }
    }
    this.solve();
  }
  // 根元固定・先端荷重の弾性梁（エラスティカ）。変形は荷重を含む平面内に収まるので、
  // 根元モーメントを二分法で当てて先端モーメント=0 を満たす形を求める
  solve() {
    const n = this.n,
      ds = this.len / n,
      cp = Math.cos(this.pitch),
      sp = Math.sin(this.pitch),
      y0 = this.yaw - this.side * (0.085 + 0.17 * Math.max(0, Math.min(0.42, this.pitch - 0.62)));
    const d0 = [cp * Math.sin(y0), sp, cp * Math.cos(y0)],
      F = this.f,
      Fm = Math.hypot(...F) + 1e-9;
    const c0 = Math.max(-1, Math.min(1, dot(d0, F) / Fm)),
      phi = Math.acos(c0);
    let e = [F[0] / Fm - d0[0] * c0, F[1] / Fm - d0[1] * c0, F[2] / Fm - d0[2] * c0];
    e = norm(e);
    const th = this.th || (this.th = new Float32Array(n + 1));
    const run = (M0) => {
      let M = M0,
        t = 0;
      th[0] = 0;
      for (let i = 1; i <= n; i++) {
        t += (M / this.EI[i]) * ds;
        if (t > phi) {
          th[i] = phi;
          for (let k = i; k <= n; k++) th[k] = phi;
          return M - 0 > 0 ? 1 : 0;
        }
        if (t < -1) return -1;
        th[i] = t;
        M -= Fm * Math.sin(phi - t) * ds;
      }
      return M;
    };
    let lo = 0,
      hi = Fm * this.len * 1.05;
    for (let q = 0; q < 20; q++) {
      const m = (lo + hi) / 2;
      if (run(m) > 0) hi = m;
      else lo = m;
    }
    run((lo + hi) / 2);
    const p = [this.butt()],
      dirs = [d0];
    for (let i = 1; i <= n; i++) {
      const c = Math.cos(th[i]),
        q = Math.sin(th[i]),
        d = [d0[0] * c + e[0] * q, d0[1] * c + e[1] * q, d0[2] * c + e[2] * q],
        l = p[i - 1];
      p.push([l[0] + d[0] * ds, l[1] + d[1] * ds, l[2] + d[2] * ds]);
      dirs.push(d);
    }
    this.pts = p;
    this.dirs = dirs;
    this.tip = p[n];
    this.bendA = th[n];
  }
  at(s) {
    const x = s * this.n,
      i = Math.min(this.n - 1, Math.floor(x)),
      t = x - i,
      a = this.pts[i],
      b = this.pts[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  dirAt(s) {
    return this.dirs[Math.min(this.n, Math.round(s * this.n))];
  }
}
export const GUIDES = [0.3, 0.44, 0.56, 0.66, 0.745, 0.815, 0.875, 0.925, 0.965, 1.0];
