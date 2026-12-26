// view.js — WebGL2 描画・カメラ・飛沫/波紋などの演出
import { clamp, lerp, sstep, damp, CFG, makeRng, SHAKE } from './core.js';
import * as S from './shaders.js';
import { SKIN_VS, SKIN_FS } from './skin.js';
import { buildFish, LOOKS, profile } from './fish.js';
import {
  buildReel,
  buildFloat,
  buildNet,
  buildRock,
  buildReef,
  buildBird,
  norm,
  cross,
  dot,
} from './models.js';
import { Rod, GUIDES } from './rod.js';
const V3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
const vrng = makeRng(777),
  rr = (a, b) => a + (b - a) * vrng();
export const CAM_H = 4.1;
const FLOAT_TIE = 0.045, // ウキの喫水線の少し上（buildFloat の座標）
  FLOAT_TOP = 0.378; // ウキの先端

// ---- 時刻ごとの光 ----  h, zen, hor, glow, sun, deep, cloudLit, cloudDark, star, expo
const KEYS = [
  [
    0,
    [0.01, 0.02, 0.05],
    [0.036, 0.058, 0.1],
    [0.05, 0.07, 0.11],
    [0.42, 0.52, 0.72],
    [0.004, 0.015, 0.022],
    [0.1, 0.12, 0.17],
    [0.02, 0.028, 0.048],
    1,
    1.75,
  ],
  [
    4.0,
    [0.012, 0.024, 0.062],
    [0.06, 0.072, 0.118],
    [0.1, 0.08, 0.11],
    [0.36, 0.44, 0.62],
    [0.0045, 0.017, 0.025],
    [0.12, 0.12, 0.17],
    [0.024, 0.03, 0.052],
    0.9,
    1.65,
  ],
  [
    4.9,
    [0.045, 0.08, 0.2],
    [0.34, 0.25, 0.31],
    [0.85, 0.34, 0.2],
    [0.7, 0.28, 0.16],
    [0.009, 0.032, 0.042],
    [0.62, 0.32, 0.3],
    [0.09, 0.09, 0.15],
    0.25,
    1.35,
  ],
  [
    5.7,
    [0.095, 0.19, 0.41],
    [0.7, 0.5, 0.44],
    [1.35, 0.66, 0.28],
    [2.4, 1.24, 0.6],
    [0.0085, 0.04, 0.05],
    [1.15, 0.72, 0.52],
    [0.22, 0.21, 0.29],
    0,
    1.08,
  ],
  [
    7.4,
    [0.07, 0.205, 0.5],
    [0.52, 0.6, 0.66],
    [0.8, 0.58, 0.36],
    [2.8, 2.2, 1.55],
    [0.0062, 0.037, 0.053],
    [1.1, 0.98, 0.86],
    [0.32, 0.36, 0.44],
    0,
    0.96,
  ],
  [
    12,
    [0.045, 0.185, 0.52],
    [0.44, 0.63, 0.78],
    [0.38, 0.48, 0.56],
    [3.2, 3.05, 2.75],
    [0.0052, 0.04, 0.064],
    [1.22, 1.22, 1.2],
    [0.42, 0.48, 0.56],
    0,
    0.95,
  ],
  [
    15.6,
    [0.08, 0.22, 0.52],
    [0.62, 0.64, 0.66],
    [0.9, 0.66, 0.4],
    [2.9, 2.2, 1.45],
    [0.006, 0.036, 0.053],
    [1.2, 1.02, 0.82],
    [0.36, 0.37, 0.42],
    0,
    0.97,
  ],
  [
    17.6,
    [0.09, 0.125, 0.31],
    [0.78, 0.41, 0.28],
    [1.75, 0.66, 0.2],
    [2.6, 1.08, 0.36],
    [0.0085, 0.032, 0.044],
    [1.35, 0.6, 0.34],
    [0.24, 0.17, 0.23],
    0,
    1.1,
  ],
  [
    18.5,
    [0.04, 0.062, 0.175],
    [0.36, 0.19, 0.25],
    [0.9, 0.28, 0.15],
    [0.8, 0.26, 0.13],
    [0.009, 0.028, 0.04],
    [0.66, 0.28, 0.26],
    [0.08, 0.07, 0.13],
    0.25,
    1.35,
  ],
  [
    19.6,
    [0.012, 0.024, 0.06],
    [0.05, 0.066, 0.112],
    [0.09, 0.08, 0.12],
    [0.4, 0.5, 0.7],
    [0.0045, 0.016, 0.024],
    [0.11, 0.13, 0.18],
    [0.022, 0.03, 0.05],
    0.9,
    1.68,
  ],
  [
    24,
    [0.01, 0.02, 0.05],
    [0.036, 0.058, 0.1],
    [0.05, 0.07, 0.11],
    [0.42, 0.52, 0.72],
    [0.004, 0.015, 0.022],
    [0.1, 0.12, 0.17],
    [0.02, 0.028, 0.048],
    1,
    1.75,
  ],
];
export function palette(h) {
  let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1][0]) i++;
  const a = KEYS[i],
    b = KEYS[i + 1],
    t = sstep(0, 1, (h - a[0]) / (b[0] - a[0])),
    m = (k) => V3.mix(a[k], b[k], t);
  const day = h > 4.75 && h < 18.75;
  let el, az, vis;
  if (day) {
    const q = (h - 5.15) / (18.1 - 5.15);
    el = Math.sin(clamp(q, -0.05, 1.05) * Math.PI) * 1.02;
    az = lerp(-0.2, 0.24, q) + Math.sin(clamp(q, 0, 1) * Math.PI) * 0.45;
    vis = sstep(5.0, 5.7, h) * (1 - sstep(17.8, 18.35, h));
  } else {
    const q = h > 12 ? h - 24 : h;
    el = 0.3 + 0.05 * Math.cos(q * 0.5);
    az = 0.16 + q * 0.018;
    vis = h > 12 ? sstep(18.9, 19.8, h) : 1 - sstep(3.9, 4.6, h);
  }
  return {
    zen: m(1),
    hor: m(2),
    glow: m(3),
    sun: m(4),
    deep: m(5),
    cl: m(6),
    cd: m(7),
    star: lerp(a[8], b[8], t),
    expo: lerp(a[9], b[9], t),
    L: norm([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]),
    vis,
    night: day ? 0 : 1,
  };
}
const mat = (rt, up, fw, cam, tx, ty, n = 0.05, f = 80) => {
  const A = (f + n) / (f - n),
    B = (-2 * f * n) / (f - n),
    d = (v) => -dot(v, cam),
    ix = 1 / tx,
    iy = 1 / ty,
    z = d(fw);
  return new Float32Array([
    rt[0] * ix,
    up[0] * iy,
    fw[0] * A,
    fw[0],
    rt[1] * ix,
    up[1] * iy,
    fw[1] * A,
    fw[1],
    rt[2] * ix,
    up[2] * iy,
    fw[2] * A,
    fw[2],
    d(rt) * ix,
    d(up) * iy,
    z * A + B,
    z,
  ]);
};
const model = (x, y, z, o, s = 1) =>
  new Float32Array([
    x[0] * s,
    x[1] * s,
    x[2] * s,
    0,
    y[0] * s,
    y[1] * s,
    y[2] * s,
    0,
    z[0] * s,
    z[1] * s,
    z[2] * s,
    0,
    o[0],
    o[1],
    o[2],
    1,
  ]);

export class View {
  constructor(cv, onLost) {
    this.cv = cv;
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      onLost();
    });
    cv.addEventListener('webglcontextrestored', () => location.reload());
    const gl = (this.gl = cv.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    }));
    if (!gl) throw new Error('webgl2');
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.P = {};
    const mk = (n, v, f) => (this.P[n] = this.prog(v, f));
    mk('wave', S.FULL_VS, S.WAVE_FS);
    mk('sea', S.FULL_VS, S.SEA_FS);
    mk('rip', S.RIP_VS, S.RIP_FS);
    mk('fish', S.FISH_VS, S.FISH_FS);
    mk('skin', SKIN_VS, SKIN_FS);
    mk('obj', S.OBJ_VS, S.OBJ_FS);
    mk('pt', S.PT_VS, S.PT_FS);
    mk('line', S.LINE_VS, S.LINE_FS);
    mk('down', S.FULL_VS, S.DOWN_FS);
    mk('blur', S.FULL_VS, S.BLUR_FS);
    mk('copy', S.FULL_VS, S.COPY_FS);
    mk('post', S.FULL_VS, S.POST_FS);
    this.quad = this.vao([[this.buf(new Float32Array([-1, -1, 3, -1, -1, 3])), 0, 2]]);
    this.qb = this.buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.noise = this.makeNoise();
    this.makeWave();
    this.fishM = {};
    this.skins = {};
    const R = buildReel();
    this.reel = {};
    for (const k in R) this.reel[k] = this.meshObj(R[k]);
    this.float = this.meshObj(buildFloat());
    this.netMs = { 1: this.meshObj(buildNet(1)), '-1': this.meshObj(buildNet(-1)) };
    this.reefM = this.meshObj(buildReef());
    this.rock = this.meshObj(buildRock());
    this.birdM = this.meshObj(buildBird());
    this.wing = this.dynMesh(200, 600);
    this.birds = Array.from({ length: 5 }, (_, i) => ({
      ph: i * 1.31 + 0.4,
      r: 1.3 + 0.75 * i,
      y: 1.5 + 0.62 * ((i * 2) % 5),
      v: (i % 2 ? -1 : 1) * (0.42 + 0.05 * i),
      dive: 3 + i * 5.2,
    }));
    this.tideK = 0;
    this.fury = 0;
    this.dyn = this.dynMesh(6000, 24000);
    this.lineB = { b: gl.createBuffer(), d: new Float32Array(6 * 4000), n: 0 };
    this.lineB.vao = this.vao([]);
    gl.bindVertexArray(this.lineB.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineB.b);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineB.d.byteLength, gl.DYNAMIC_DRAW);
    this.attr(this.P.line, 'aP', 4, 24, 0);
    this.attr(this.P.line, 'aS', 2, 24, 16);
    this.ripI = this.inst(this.P.rip, 64);
    this.ptI = this.inst(this.P.pt, 900);
    this.rod = new Rod(-1);
    this.rip = [];
    this.pts = [];
    this.time = 0;
    this.cam = { yaw: 0, pitch: 0.15, tan: 0.55, focus: [0, 0, 18], trauma: 0, kick: 0 };
    this.reelA = 0;
    this.scr = [0, 0, 0, 0, 0, 0, 0, 0];
    this.quality = 0.8;
    this.schools = [];
    this.result = null;
    this.danger = 0;
    this.white = 0;
    this.flash = 0;
    this.netA = 0;
    this.resT = 0;
    this.vib = 0;
    this.side = -1;
    for (let i = 0; i < 5; i++)
      this.schools.push({
        id: ['mejina', 'isaki', 'suzuki', 'madai', 'mejina'][i],
        a: rr(0, 6.28),
        r: rr(1.2, 3),
        y: rr(-1.5, -0.6),
        s: rr(0.5, 0.85),
        v: rr(0.35, 0.6) * (i % 2 ? 1 : -1),
        ph: 0,
      });
  }
  // ---- GLユーティリティ ----
  prog(v, f) {
    const gl = this.gl,
      p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(h) + s.split('\n').slice(0, 3).join('|'));
      gl.attachShader(p, h);
    }
    ['a', 'aP'].forEach((n) => gl.bindAttribLocation(p, 0, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {},
      n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i);
      u[a.name] = { l: gl.getUniformLocation(p, a.name), t: a.type };
    }
    return { p, u };
  }
  set(P, o) {
    const gl = this.gl;
    for (const k in o) {
      const u = P.u[k];
      if (!u) continue;
      const v = o[k];
      switch (u.t) {
        case gl.FLOAT:
          gl.uniform1f(u.l, v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.l, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.l, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.l, v);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(u.l, false, v);
          break;
        case gl.FLOAT_MAT3:
          gl.uniformMatrix3fv(u.l, false, v);
          break;
        case gl.INT:
          gl.uniform1i(u.l, v);
          break;
        case gl.SAMPLER_2D:
          gl.activeTexture(gl.TEXTURE0 + v[1]);
          gl.bindTexture(gl.TEXTURE_2D, v[0]);
          gl.uniform1i(u.l, v[1]);
      }
    }
  }
  buf(d, t) {
    const gl = this.gl,
      b = gl.createBuffer();
    t = t || gl.ARRAY_BUFFER;
    gl.bindBuffer(t, b);
    gl.bufferData(t, d, gl.STATIC_DRAW);
    return b;
  }
  vao(l) {
    const gl = this.gl,
      v = gl.createVertexArray();
    gl.bindVertexArray(v);
    for (const [b, i, n] of l) {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
    }
    return v;
  }
  attr(P, name, n, stride, off, div = 0) {
    const gl = this.gl,
      l = gl.getAttribLocation(P.p, name);
    if (l < 0) return;
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, off);
    if (div) gl.vertexAttribDivisor(l, div);
  }
  meshFish(m) {
    const gl = this.gl,
      v = gl.createVertexArray(),
      P = this.P.fish;
    gl.bindVertexArray(v);
    for (const [k, n, d] of [
      ['aP', 3, m.P],
      ['aN', 3, m.N],
      ['aT', 2, m.T],
      ['aE', 2, m.E],
      ['aK', 1, m.K],
      ['aJ', 1, m.J],
    ]) {
      this.buf(d);
      this.attr(P, k, n, 0, 0);
    }
    this.buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    // 肌を焼くための、体とひれを平らに開いた形
    const w = gl.createVertexArray(),
      S = this.P.skin;
    gl.bindVertexArray(w);
    for (const [k, n, d] of [
      ['aT', 2, m.bake.T],
      ['aP', 2, m.bake.P],
      ['aU', 4, m.bake.U],
      ['aK', 1, m.bake.K],
    ]) {
      this.buf(d);
      this.attr(S, k, n, 0, 0);
    }
    this.buf(m.bake.I, gl.ELEMENT_ARRAY_BUFFER);
    return { v, n: m.I.length, w, wn: m.bake.I.length };
  }
  // ---- 魚の肌 ---- 魚種ごとに、小さい絵を1枚ずつ。いま相手にしている魚だけ、細かい絵を何コマかに分けて焼く
  skinTarget(w) {
    const gl = this.gl,
      h = w >> 1,
      f = gl.createFramebuffer(),
      t = [0, 1].map(() => {
        const x = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, x);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(w)) - 2, gl.RGBA8, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        return x;
      });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { f, t, w, h };
  }
  // 絵 k の、縦の y0〜y1（0〜1）を焼く
  bake(id, k, y0 = 0, y1 = 1) {
    const gl = this.gl,
      P = this.P.skin,
      L = LOOKS[id],
      m = this.mesh(id),
      a = Math.floor(k.h * y0),
      b = Math.ceil(k.h * y1),
      belly = L.belly.map(Math.sqrt);
    gl.bindFramebuffer(gl.FRAMEBUFFER, k.f);
    gl.viewport(0, 0, k.w, k.h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, a, k.w, b - a);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [...belly, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0, 0.5]);
    gl.useProgram(P.p);
    this.set(P, {
      uSp: L.no,
      uW: k.w,
      cBack: L.back,
      cSide: L.side,
      cBelly: L.belly,
      cFin: L.fin,
      cAcc: L.acc,
      uTone: L.tone,
      uSc: L.sc,
      uMouth: L.mouth.slice(0, 4),
      uEye: L.eye,
      uMet: L.met,
      uHd: [L.hd, (Math.max(...L.top) - Math.min(...L.bot)) / 2, L.mouth[4], L.pec[1]],
    });
    gl.bindVertexArray(m.w);
    gl.drawElements(gl.TRIANGLES, m.wn, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.SCISSOR_TEST);
    if (y1 < 1) return;
    for (const t of k.t) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }
  mesh(id) {
    return (this.fishM[id] ||= this.meshFish(buildFish(id)));
  }
  // この魚を描く前に呼ぶ。小さい絵がまだ無ければ焼く
  ready(id) {
    if (this.skins[id]) return;
    this.bake(id, (this.skins[id] = this.skinTarget(512)));
  }
  // 細かい絵を用意し始める
  fine(id) {
    this.hi ||= this.skinTarget(1536);
    if (this.hi.id !== id) Object.assign(this.hi, { id, y: 0 });
  }
  fineStep(all = false) {
    const h = this.hi,
      N = 12;
    while (h && h.y < N) {
      this.bake(h.id, h, h.y / N, (h.y + 1) / N);
      h.y++;
      if (!all) break;
    }
  }
  skinOf(id) {
    const t = this.hi?.id === id && this.hi.y >= 12 ? this.hi.t : this.skins[id].t;
    return { uSkin: [t[0], 1], uSkinN: [t[1], 2] };
  }
  meshObj(m) {
    const gl = this.gl,
      v = gl.createVertexArray(),
      P = this.P.obj;
    gl.bindVertexArray(v);
    for (const [k, n, d] of [
      ['aP', 3, m.P],
      ['aN', 3, m.N],
      ['aC', 4, m.C],
    ]) {
      this.buf(d);
      this.attr(P, k, n, 0, 0);
    }
    this.buf(m.I, gl.ELEMENT_ARRAY_BUFFER);
    return { v, n: m.I.length };
  }
  dynMesh(nv, ni) {
    const gl = this.gl,
      v = gl.createVertexArray(),
      P = this.P.obj;
    gl.bindVertexArray(v);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, nv * 40, gl.DYNAMIC_DRAW);
    this.attr(P, 'aP', 3, 40, 0);
    this.attr(P, 'aN', 3, 40, 12);
    this.attr(P, 'aC', 4, 40, 24);
    const e = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ni * 2, gl.DYNAMIC_DRAW);
    return { v, b, e, d: new Float32Array(nv * 10), i: new Uint16Array(ni), nv: 0, ni: 0 };
  }
  inst(P, max) {
    const gl = this.gl,
      v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.qb);
    this.attr(P, 'a', 2, 0, 0);
    const b = gl.createBuffer(),
      d = new Float32Array(max * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d.byteLength, gl.DYNAMIC_DRAW);
    this.attr(P, 'i0', 4, 32, 0, 1);
    this.attr(P, 'i1', 4, 32, 16, 1);
    return { v, b, d, max, n: 0 };
  }
  makeNoise() {
    // タイル状fBm: r=低周波, g=中, b=高
    const gl = this.gl,
      N = 256,
      d = new Uint8Array(N * N * 4),
      R = makeRng(4242),
      lat = Array.from({ length: 4096 }, R);
    const vn = (x, y, p, s) => {
      const xi = Math.floor(x),
        yi = Math.floor(y),
        fx = x - xi,
        fy = y - yi,
        u = fx * fx * (3 - 2 * fx),
        v = fy * fy * (3 - 2 * fy),
        g = (a, b) => lat[((((a % p) + p) % p) * 57 + (((b % p) + p) % p) * 131 + s * 977) & 4095];
      return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
    };
    const fb = (x, y, f, o, s) => {
      let a = 0.5,
        r = 0,
        w = 0;
      for (let i = 0; i < o; i++) {
        r += a * vn(x * f, y * f, f, s + i);
        w += a;
        a *= 0.52;
        f *= 2;
      }
      return r / w;
    };
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = i / N,
          y = j / N,
          k = (j * N + i) * 4;
        d[k] = 255 * clamp((fb(x, y, 4, 5, 0) - 0.5) * 1.35 + 0.5, 0, 1);
        d[k + 1] = 255 * clamp((fb(x, y, 8, 4, 20) - 0.5) * 1.35 + 0.5, 0, 1);
        d[k + 2] = 255 * clamp((fb(x, y, 24, 3, 40) - 0.5) * 1.4 + 0.5, 0, 1);
        d[k + 3] = 255;
      }
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  }
  rt(w, h, o = {}) {
    const gl = this.gl,
      t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const f16 = this.hdr && !o.ldr;
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      f16 ? gl.RGBA16F : gl.RGBA8,
      w,
      h,
      0,
      gl.RGBA,
      f16 ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (!o.repeat) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let d = null;
    if (o.depth) {
      d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    }
    return { t, f, w, h, d };
  }
  makeWave() {
    const gl = this.gl,
      r = this.rt(512, 512, { repeat: true });
    gl.viewport(0, 0, 512, 512);
    gl.useProgram(this.P.wave.p);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, r.t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.wave = r.t;
  }
  resize(w, h, dpr) {
    const gl = this.gl;
    this.css = [w, h];
    this.dpr = dpr;
    const cw = Math.round(w * dpr),
      ch = Math.round(h * dpr);
    if (this.cv.width !== cw || this.cv.height !== ch) {
      this.cv.width = cw;
      this.cv.height = ch;
    }
    const q = this.quality,
      sw = Math.max(64, Math.round(cw * q)),
      sh = Math.max(64, Math.round(ch * q));
    if (this.sw === sw && this.sh === sh) return;
    this.sw = sw;
    this.sh = sh;
    for (const k of ['scene', 'under', 'ripT', 'b1', 'b1b', 'b2', 'b2b'])
      if (this[k]) {
        gl.deleteTexture(this[k].t);
        gl.deleteFramebuffer(this[k].f);
        if (this[k].d) gl.deleteRenderbuffer(this[k].d);
      }
    if (this.ms) {
      gl.deleteFramebuffer(this.ms.f);
      gl.deleteRenderbuffer(this.ms.c);
      gl.deleteRenderbuffer(this.ms.d);
      this.ms = null;
    }
    this.scene = this.rt(sw, sh, { depth: true });
    this.under = this.rt(sw >> 1, sh >> 1, { depth: true });
    this.ripT = this.rt(sw, sh);
    const a = [Math.max(8, sw >> 2), Math.max(8, sh >> 2)],
      b = [Math.max(4, sw >> 3), Math.max(4, sh >> 3)];
    this.b1 = this.rt(...a);
    this.b1b = this.rt(...a);
    this.b2 = this.rt(...b);
    this.b2b = this.rt(...b);
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    if (n > 1) {
      const f = gl.createFramebuffer(),
        c = gl.createRenderbuffer(),
        d = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, this.hdr ? gl.RGBA16F : gl.RGBA8, sw, sh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, sw, sh);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError())
        this.ms = { f, c, d };
      else {
        gl.deleteFramebuffer(f);
        gl.deleteRenderbuffer(c);
        gl.deleteRenderbuffer(d);
        while (gl.getError());
      }
    }
  }
  // ---- 演出の発生 ----
  ring(x, z, amp, delay = 0) {
    if (this.rip.length > 58) this.rip.shift();
    this.rip.push({ x, z, amp, age: -delay, k: 0, R: 0 });
  }
  foam(x, z, R, amp, life = 4) {
    if (this.rip.length > 58) this.rip.shift();
    this.rip.push({ x, z, amp, age: 0, k: 1, R, life });
  }
  setSide(s) {
    this.side = s;
    this.rod.side = s;
    CFG.net.x = Math.abs(CFG.net.x) * -s;
  }
  drop(x, y, z, vx, vy, vz, s, a = 1, life = 2) {
    if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a, life, t: 0, m: 0 });
  }
  mist(x, y, z, vx, vy, vz, s, a, life) {
    if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a, life, t: 0, m: 1 });
  }
  sheet(x, y, z, vx, vy, vz, s, life) {
    if (this.pts.length < 860) this.pts.push({ x, y, z, vx, vy, vz, s, a: 1, life, t: 0, m: 2 });
  }
  dsize(q) {
    return Math.min(0.026, 0.0042 * Math.pow(vrng() + 0.02, -0.62)) * q;
  } // 細かい粒ほど多く、大粒はまれ
  splash(x, z, k, dir = null) {
    const n0 = this.pts.length,
      far = 1 + Math.hypot(x, z) * 0.018,
      q = Math.sqrt(k),
      n = Math.round(95 * Math.min(k, 1.9) + 16),
      ds = dir || [0, 0];
    // 冠状に立つ水の膜 → ちぎれて筋になる
    const cr = Math.round(11 * Math.min(1.6, k) + 4),
      a0 = rr(0, 6.283);
    for (let i = 0; i < cr; i++) {
      const a = a0 + (i / cr) * 6.283 + rr(-0.2, 0.2),
        o = rr(0.5, 1.15) * q,
        up = rr(1.5, 3.3) * q;
      this.sheet(
        x + Math.cos(a) * 0.1 * q,
        0.04,
        z + Math.sin(a) * 0.1 * q,
        Math.cos(a) * o + ds[0],
        up,
        Math.sin(a) * o + ds[1],
        rr(0.05, 0.115) * q * far,
        rr(0.38, 0.72),
      );
    }
    for (let i = 0; i < 3 + 2 * k; i++)
      this.sheet(
        x + rr(-0.05, 0.05),
        0.05,
        z,
        rr(-0.15, 0.15),
        rr(2.8, 4.5) * q,
        rr(-0.15, 0.15),
        rr(0.045, 0.085) * q * far,
        rr(0.45, 0.8),
      );
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.283),
        inr = rr(0.02, 0.18) * q,
        up = Math.pow(vrng(), 0.8) * 4.6 * q + 0.3,
        out = rr(0.2, 1.5) * q * (1.25 - up / (6 * q));
      this.drop(
        x + Math.cos(a) * inr,
        0.02,
        z + Math.sin(a) * inr,
        Math.cos(a) * out + ds[0] * rr(0, 1.4),
        up,
        Math.sin(a) * out + ds[1] * rr(0, 1.4),
        this.dsize(0.8 + 0.35 * q) * far,
        rr(0.55, 1),
      );
    }
    for (let i = 0; i < 6 * k + 2; i++) {
      const a = rr(0, 6.283);
      this.mist(
        x,
        0.12,
        z,
        Math.cos(a) * 0.8 * q,
        rr(0.6, 2.0) * q,
        Math.sin(a) * 0.8 * q,
        rr(0.12, 0.3) * q,
        0.26,
        rr(0.5, 1.05),
      );
    }
    for (let i = n0; i < this.pts.length; i++) {
      const p = this.pts[i],
        h = 0.085;
      p.x += p.vx * h;
      p.y += p.vy * h;
      p.z += p.vz * h;
      p.vy -= 9.8 * h;
      p.t += h;
    } // 止め絵になっても玉に見えないよう、少し開いた形から始める
    this.ring(x, z, 1.7 * q);
    this.ring(x, z, 1.15 * q, 0.24);
    this.ring(x, z, 0.75 * q, 0.55);
    this.ring(x, z, 0.45 * q, 0.95);
    if (k > 0.5) this.foam(x, z, 0.75 * q, Math.min(1.1, 0.75 * q), 4.5);
  }
  shake(e, f) {
    const k = 0.6 + 0.5 * Math.min(1.4, f.kg / 3),
      rt = this.rt_,
      m = [f.x + f.hx * 0.42 * this.fScale(f), f.y + f.hy * 0.42 * this.fScale(f), f.z + f.hz * 0.42 * this.fScale(f)],
      d = e.dir;
    for (let i = 0; i < 30 * k; i++) {
      const v = rr(1.2, 4.6),
        u = rr(-0.5, 1);
      this.drop(
        m[0] - f.hx * rr(0, 0.35),
        m[1] + rr(-0.05, 0.08),
        m[2],
        rt[0] * d * v + f.vx * 0.6,
        rr(-0.4, 2.6) * u + f.vy * 0.4,
        rt[2] * d * v + f.vz * 0.6,
        this.dsize(1.0),
        rr(0.6, 1),
      );
    }
    for (let i = 0; i < 5 * k + 1; i++) {
      const v = rr(2.4, 5.0);
      this.sheet(
        m[0],
        m[1],
        m[2],
        rt[0] * d * v + f.vx * 0.5,
        rr(0.2, 1.9),
        rt[2] * d * v + f.vz * 0.5,
        rr(0.028, 0.055),
        rr(0.18, 0.34),
      );
    }
  }
  swell(x, z) {
    let s = 0;
    for (let i = 0; i < 3; i++) {
      const dx = 0.35 + i * 0.5,
        dz = -1 + i * 0.28,
        m = Math.hypot(dx, dz),
        k = 0.34 + i * 0.27;
      s +=
        (0.085 - 0.02 * i) *
        this.sw_ *
        Math.sin(((x * dx + z * dz) / m) * k - this.time * Math.sqrt(9.8 * k) * 0.62 + i * 2);
    }
    return s;
  }
  // 屈折: 水中の点が水面のどこに見えるか
  refr(p) {
    const c = this.camP,
      H = c[1],
      h = -p[1];
    if (h <= 0) return p;
    const dx = p[0] - c[0],
      dz = p[2] - c[2],
      d = Math.hypot(dx, dz) || 1e-4;
    let lo = 0,
      hi = d;
    for (let i = 0; i < 14; i++) {
      const x = (lo + hi) / 2;
      if (x / Math.hypot(x, H) > (1.333 * (d - x)) / Math.hypot(d - x, h)) hi = x;
      else lo = x;
    }
    return [c[0] + (dx / d) * lo, 0, c[2] + (dz / d) * lo];
  }
  proj(p) {
    const r = V3.sub(p, this.camP),
      z = dot(r, this.fw);
    return [dot(r, this.rt_) / (z * this.tx), dot(r, this.up) / (z * this.ty), z];
  }
  // ---- 更新 ----
  update(g, dt, rdt) {
    const s = g.sim,
      c = this.cam,
      asp = this.css[0] / this.css[1];
    this.time += dt;
    this.pal = palette(s.tod);
    this.sw_ = 0.55 + s.wind.s * 0.09;
    this.chop = 0.3 + s.wind.s * 0.085;
    const wd = Math.atan2(s.wind.x, -s.wind.z) * 0.15;
    const sp = 0.6 + s.wind.s * 0.06,
      q = this.scr;
    q[0] += dt * 0.02 * sp;
    q[1] -= dt * (0.034 + 0.01 * wd) * sp;
    q[2] -= dt * 0.04 * sp;
    q[3] -= dt * 0.085 * sp;
    q[4] += dt * 0.13 * sp;
    q[5] -= dt * 0.17 * sp;
    q[6] += dt * 0.0028 * sp;
    q[7] -= dt * 0.0055 * sp;
    for (let i = 0; i < 8; i++) q[i] -= Math.floor(q[i]);
    // カメラ
    const st = s.state,
      f = s.fish,
      rig = s.rig;
    let fo = [0, 0, 26],
      ny = -0.02,
      tan = Math.tan(0.52),
      rate = 2.2;
    if (g.mode === 'title') {
      const a = Math.atan2(this.pal.L[0], this.pal.L[2]) - 0.13;
      fo = [Math.sin(a) * 40, 0, Math.cos(a) * 40];
      ny = 0.1;
      tan = Math.tan(0.5);
      rate = 1.2;
    } else if (st === 'ready') {
      const d = 9 + 25 * (g.pull || 0),
        a = (g.aim || 0) * 0.42;
      fo = [Math.sin(a) * d * 0.55, 0, 22 + d * 0.1];
      ny = -0.06;
      tan = Math.tan(lerp(0.5, 0.47, g.pull || 0));
      rate = 3;
    } else if (st === 'casting') {
      fo = [rig.x, Math.max(0, rig.y * 0.45), Math.max(9, rig.z)];
      ny = 0.02;
      const pr = clamp(Math.hypot(rig.x, rig.z) / (s.castDist || 20), 0, 1);
      tan = lerp(Math.tan(0.44), 0.4, sstep(0.35, 1, pr));
      rate = 3.6;
    } else if (st === 'drift') {
      const b = s.bite.phase;
      fo = [rig.x, 0, rig.z];
      ny = 0.0;
      const near = clamp(Math.hypot(rig.x, rig.z), 6, 34);
      tan = b === 'nibble' || b === 'bite' ? clamp(4.6 / near, 0.15, 0.4) : lerp(0.4, 0.27, sstep(13, 32, near));
      rate = b === 'bite' ? 3 : 1.8;
    } else if ((st === 'fight' || st === 'broken' || st === 'hookout') && f) {
      const rp = f.air
        ? [f.x, f.y * 0.55, f.z]
        : this.camP
          ? this.refr([f.x, Math.max(f.y, -3.5), f.z])
          : [f.x, 0, f.z];
      fo = rp;
      ny = s.landable ? 0.0 : -0.1;
      const d = Math.hypot(f.x, f.z);
      tan = clamp(6.0 / Math.max(d, 5), 0.24, 0.56);
      if (f.air) {
        tan = clamp(3.7 / Math.max(d, 5), 0.17, 0.42);
        ny = -0.02;
      } else if (s.landable) {
        const N = CFG.net;
        fo = [lerp(rp[0], N.x, 0.72), 0, lerp(rp[2], N.z, 0.5)];
        tan = 0.58;
        ny = 0.1;
      } else if (f.act?.type === 'rise' && f.y > -1.6) tan *= 0.88;
      rate = f.air ? 6 : 3;
    } else if (st === 'caught') {
      const N = CFG.net;
      fo = [N.x * 0.8, 0.5, N.z];
      ny = 0.06;
      tan = 0.5;
      rate = 3;
    }
    if (this.result) {
      const a = Math.atan2(this.pal.L[0], this.pal.L[2]) * 0.8;
      fo = [Math.sin(a) * 40, 0, Math.cos(a) * 40];
      ny = -0.1;
      tan = Math.tan(0.5);
      if (this.resT === 0) {
        c.focus = fo.slice();
        c.ny = ny;
        c.tan = tan;
        c.nx = 0;
      }
    } // 釣果画面では、光の射す水平線を背にして魚を見せる
    for (let i = 0; i < 3; i++) c.focus[i] = damp(c.focus[i], fo[i], rate * (i === 1 ? 1.4 : 1), dt);
    c.tan = damp(c.tan, tan, f?.air ? 5 : 2.4, dt);
    c.ny = damp(c.ny ?? ny, ny, 2.5, dt);
    const load = (this.loadS = damp(this.loadS || 0, clamp(s.T / CFG.lineStrength, 0, 1.3), 14, dt));
    c.trauma = Math.max(0, c.trauma - rdt * 1.7);
    c.kick = damp(c.kick, 0, 5, rdt);
    const sh = c.trauma * c.trauma,
      T = this.time,
      br = Math.sin(T * 0.9) * 0.0022 + Math.sin(T * 0.47) * 0.002;
    const jx = (Math.sin(T * 47) + Math.sin(T * 31.3)) * 0.5 * (sh * 0.022 + Math.max(0, load - 0.72) * 0.01),
      jy = (Math.sin(T * 53.7) + Math.cos(T * 38.1)) * 0.5 * (sh * 0.026 + Math.max(0, load - 0.72) * 0.012);
    const F = c.focus,
      d = Math.hypot(F[0], F[2]);
    c.nx = damp(c.nx ?? 0, (st === 'fight' ? (f?.air ? 0.3 : 0.2) : st === 'drift' ? 0.1 : 0) * -this.side, 2, dt);
    const yaw = Math.atan2(F[0], F[2]) - Math.atan(c.nx * c.tan * asp) + jx;
    const tanv = c.tan * (1 - c.kick * 0.13);
    const pitch = -Math.atan2(CAM_H - F[1], d) - Math.atan(c.ny * tanv) + jy + br;
    this.camP = [0, CAM_H, 0];
    this.ty = tanv;
    this.tx = tanv * asp;
    const cp = Math.cos(pitch),
      spn = Math.sin(pitch),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw);
    this.fw = [cp * sy, spn, cp * cy];
    this.rt_ = [cy, 0, -sy];
    this.up = [-spn * sy, cp, -spn * cy];
    this.VP = mat(this.rt_, this.up, this.fw, this.camP, this.tx, this.ty);
    this.vmT = Math.tan(0.5236);
    this.vmVP = mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], this.vmT * asp, this.vmT, 0.05, 30);
    // 糸の行き先（画面上の点）
    let tgt = null;
    const tipW = s.tipPos ? s.tipPos() : { x: 0, y: 6, z: 3 };
    if (st === 'casting' || st === 'drift') {
      tgt = this.floatPose(s).tie;
    } else if (st === 'fight' && f) {
      const m = this.mouth(f);
      this.mouthP = m;
      if (m[1] > 0) tgt = m;
      else {
        const k = tipW.y / (tipW.y - m[1]);
        const e = [lerp(tipW.x, m[0], k), 0, lerp(tipW.z, m[2], k)];
        const rf = this.refr([m[0], Math.max(m[1], -9), m[2]]);
        tgt = [lerp(rf[0], e[0], 0.5), 0, lerp(rf[2], e[2], 0.5)];
        if (s.fightT < 0.4) {
          const q = sstep(0.02, 0.4, s.fightT);
          tgt = [lerp(rig.x + rig.ox, tgt[0], q), 0, lerp(rig.z + rig.oz, tgt[2], q)];
        }
      }
    }
    this.lineTgt = tgt;
    let dir = [0, 0, 1],
      TV = null;
    if (tgt) {
      const p = this.proj(tgt),
        Z = Math.max(3.4, (this.rod.tipS || this.rod.tip)[2] + 1.5);
      TV = [p[0] * this.vmT * asp * Z, p[1] * this.vmT * Z, Z];
      dir = this.rod.dirTo(TV, dt);
      TV = [clamp(p[0], -3, 3), clamp(p[1], -3, 3)];
    }
    this.TV = TV;
    // 竿
    const rt = { pitch: 0.7, yaw: 0, d: 15 };
    let stiff = 90;
    if (g.mode === 'title') {
      rt.pitch = 0.66;
    } else if (st === 'ready') {
      {
        const p = sstep(0, 1, g.pull || 0);
        rt.pitch = lerp(0.72, 1.16, p);
        rt.yaw = (g.aim || 0) * 0.16 + p * 0.1 * -this.side;
        stiff = 60;
        this.back = p;
      }
    } else if (st === 'casting') {
      rt.pitch = 0.46;
      stiff = 260;
      rt.d = 20;
      rt.yaw = (g.aim || 0) * 0.05;
    } else if (st === 'drift') {
      rt.pitch = 0.6 + (this.strikeA || 0) * 0.62;
      stiff = this.strikeA > 0.3 ? 380 : 90;
    } else if (st === 'fight') {
      rt.pitch = 0.98 + (s.ry > 0 ? s.ry * 0.2 : s.ry * 0.42) - Math.abs(s.rx) * 0.1;
      rt.yaw = s.rx * (s.rx * this.side > 0 ? 0.1 : 0.25);
      stiff = 130;
      if (s.fightT < 0.9) rt.d = 26;
    } else rt.pitch = 0.8;
    if (st !== 'ready') this.back = damp(this.back || 0, 0, 14, dt);
    this.strikeA = Math.max(0, (this.strikeA || 0) - rdt * 2.2);
    let ld = st === 'fight' ? Math.pow(load, 0.8) * 0.62 : st === 'drift' ? 0.02 + s.T * 0.05 : 0;
    if (this.back > 0.02) {
      dir = norm([0.25 * -this.side, 0.55, -0.55]);
      ld = 0.1 * this.back;
    }
    this.rod.update(rt, dir, ld, dt, stiff);
    this.reelA += dt * (s.reelV * 5.2 + (st === 'fight' && s.handle ? (s.slipping ? 5 : 1.0) : 0));
    this.slipA = (this.slipA || 0) + dt * s.slip * 9;
    this.netA = damp(this.netA, (st === 'fight' && s.landable) || st === 'caught' ? 1 : 0, 5, dt);
    if (st === 'caught' && !this.result) {
      const n = this.netPos(s);
      for (let i = 0; i < 3; i++)
        this.drop(
          n[0] + rr(-0.4, 0.4),
          n[1] - rr(0.2, 0.7),
          n[2] + rr(-0.35, 0.35),
          rr(-0.2, 0.2),
          rr(-0.5, 0.2),
          rr(-0.2, 0.2),
          this.dsize(1.2),
          0.9,
        );
    }
    // 波紋・飛沫
    for (const r of this.rip) r.age += dt;
    this.rip = this.rip.filter((r) => r.age < (r.k ? r.life : 5.5));
    for (const p of this.pts) {
      p.t += dt;
      if (p.m === 1) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= Math.exp(-1.5 * dt);
        p.vy -= 1.6 * dt;
        p.vz *= Math.exp(-1.5 * dt);
        p.s += dt * 0.35;
        if (p.t > p.life) p.dead = 1;
      } else if (p.m === 2) {
        p.vy -= 9.0 * dt;
        const q2 = Math.exp(-0.8 * dt);
        p.vx *= q2;
        p.vz *= q2;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.s += dt * 0.1;
        if (p.t > p.life || p.y < -0.03) p.dead = 1;
      } else {
        p.vy -= 9.8 * dt;
        const q2 = Math.exp(-0.35 * dt);
        p.vx *= q2;
        p.vz *= q2;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0 && p.vy < 0) {
          p.dead = 1;
          if (p.s > 0.024 && vrng() < 0.22) this.ring(p.x, p.z, 0.16);
        }
      }
    }
    if (this.pts.some((p) => p.dead)) this.pts = this.pts.filter((p) => !p.dead);
    this.ambT = (this.ambT || 0) - dt;
    if (this.ambT < 0) {
      this.ambT = rr(0.5, 1.5);
      const h = s.hot,
        a = rr(0, 6.28),
        r = rr(0, h.r * 0.8),
        by = st === 'drift' && Math.hypot(h.x + Math.cos(a) * r - rig.x, h.z + Math.sin(a) * r - rig.z) < 2.2;
      /* ウキのすぐそばでは小魚を跳ねさせない */ if (!by)
        this.ring(h.x + Math.cos(a) * r, h.z + Math.sin(a) * r, rr(0.25, 0.5));
      if (vrng() < 0.35 && !by)
        for (let i = 0; i < 4; i++)
          this.drop(
            h.x + Math.cos(a) * r,
            0.02,
            h.z + Math.sin(a) * r,
            rr(-0.4, 0.4),
            rr(1, 2),
            rr(-0.4, 0.4),
            this.dsize(1.2),
            0.9,
          );
    }
    this.tideK = damp(
      this.tideK,
      g.mode === 'play' && !this.result && s.state !== 'fight' ? s.hot.k || 0 : 0,
      s.state === 'fight' ? 1 : 3,
      rdt,
    );
    /* やりとり中は潮目を消して、魚だけに集中させる */ this.fltK = damp(
      this.fltK || 0,
      st === 'casting' || st === 'drift' ? 1 : 0,
      2.5,
      rdt,
    );
    if (this.tideK > 0.02) this.flyBirds(s.hot, dt, st === 'drift' || st === 'casting' ? rig : null);
    if (st === 'drift') {
      this.wkT = (this.wkT || 0) - dt;
      if (this.wkT < 0) {
        this.wkT = Math.hypot(rig.ox, rig.oz) > 0.2 ? 0.16 : 1.3;
        this.ring(rig.x + rig.ox, rig.z + rig.oz, s.input.hold ? 0.32 : 0.13);
        if (s.input.hold) this.wkT = 0.22;
      }
    }
    if (st === 'fight' && f) {
      this.wkT = (this.wkT || 0) - dt;
      const v = Math.hypot(f.vx, f.vz);
      if (this.wkT < 0) {
        this.wkT = 0.11;
        if (tgt && tgt[1] <= 0 && load > 0.05) this.ring(tgt[0], tgt[2], 0.1 + 0.14 * Math.min(1, v / 3) + load * 0.08);
        if (!f.air && f.y > -0.7 && v > 0.5) {
          this.ring(f.x + rr(-0.2, 0.2), f.z, (s.landable ? 0.1 : 0.3) * Math.min(1.4, v / 2));
          if (f.y > -0.35) {
            if (!s.landable) this.foam(f.x, f.z, 0.3 + 0.08 * f.kg, 0.2, 1.8);
            for (let i = 0; i < (s.land?.ph === 'bolt' ? 16 : 5); i++)
              this.drop(
                f.x + rr(-0.2, 0.2),
                0.03,
                f.z + rr(-0.2, 0.2),
                rr(-0.8, 0.8),
                rr(0.6, 2.2) * Math.min(1.3, v / 2),
                rr(-0.8, 0.8),
                this.dsize(1.1),
                0.9,
              );
          }
        }
      }
      if (f.air)
        for (let i = 0; i < 3; i++) {
          const u = rr(-0.4, 0.4) * this.fScale(f);
          this.drop(
            f.x + f.hx * u,
            f.y + f.hy * u,
            f.z + f.hz * u,
            f.vx * 0.7 + rr(-1.4, 1.4),
            f.vy * 0.6 + rr(-0.6, 0.8),
            f.vz * 0.7 + rr(-1.4, 1.4),
            this.dsize(1),
            0.9,
          );
        }
      if (s.reef > 0 && tgt) {
        this.reT = (this.reT || 0) - dt;
        if (this.reT < 0) {
          this.reT = 0.16;
          this.foam(tgt[0] + rr(-0.3, 0.3), tgt[2], 0.45, 0.5, 1.3);
        }
      }
    }
    for (const q2 of this.schools) {
      q2.a += (dt * q2.v) / q2.r;
      q2.ph += dt * 6;
    }
    {
      const R = st === 'fight' ? s.rock : null;
      if (R) {
        const p = this.refr([R.x, -2.2, R.z]);
        this.reefP = [p[0], p[2]];
      }
      this.reefA = damp(this.reefA || 0, R ? R.a * (0.45 + 0.55 * Math.min(1, s.cov)) : 0, 4, dt);
    }
    this.danger = damp(
      this.danger,
      st === 'fight' ? clamp((s.ratio - 0.82) * 2.2, 0, 0.5) + s.strain * 0.6 + this.fury * 0.8 : 0,
      10,
      rdt,
    );
    this.fury = Math.max(0, this.fury - rdt * 1.5);
    this.white = Math.max(0, this.white - rdt * 3.2);
    if (this.result) this.resT += rdt;
  }
  // 潮目の上を舞う海鳥（夜はいない）。ときどき水面へ飛び込む。仕掛けが海にある間は、竿と糸の反対側の沖へ離れ、飛び込まない
  flyBirds(h, dt, rig) {
    if (rig) {
      const d = Math.hypot(rig.x, rig.z) || 1,
        q = (this.rod.tip[0] > this.proj([rig.x, 0, rig.z])[0] * 2 ? -1 : 1) * (3.5 + 0.16 * d);
      this.bTo = [rig.x + (rig.z / d) * q - h.x + (rig.x / d) * 9, rig.z - (rig.x / d) * q - h.z + (rig.z / d) * 9];
    }
    this.bOff = damp(this.bOff || 0, rig ? 1 : 0, 1.6, dt);
    const o = this.bOff,
      bx = o * (this.bTo?.[0] || 0),
      bz = o * (this.bTo?.[1] || 0);
    for (const b of this.birds) {
      b.ph += b.v * dt;
      if (!rig || b.dive < 0) b.dive -= dt;
      if (b.dive < -1.5) b.dive = rr(9, 26);
      const q = b.dive < 0 ? Math.sin((-b.dive / 1.5) * Math.PI) : 0,
        x = h.x + bx + Math.cos(b.ph) * b.r * (1 - 0.45 * o),
        z = h.z + bz + Math.sin(b.ph) * b.r * 0.7,
        y = lerp(b.y + 0.35 * Math.sin(b.ph * 1.7), 0.12, q * q);
      if (q > 0.97 && !b.hit && this.pal.star < 0.3) {
        b.hit = 1;
        this.splash(x, z, 0.16);
      }
      if (!q) b.hit = 0;
      b.q = q;
      b.fl = (b.fl || b.ph * 5) + dt * (b.dive < 0 ? 15 : 5.5 + 3.5 * Math.sin(b.ph * 2.3));
      b.p = [x, y, z];
    }
  }
  drawBirds() {
    const gl = this.gl,
      k = this.tideK * (1 - sstep(0.05, 0.3, this.pal.star));
    if (k < 0.05) return;
    const D = this.wing,
      V = D.d;
    D.nv = D.ni = 0;
    const put = (p, n, c) => {
      const i = D.nv++ * 10;
      V[i] = p[0];
      V[i + 1] = p[1];
      V[i + 2] = p[2];
      V[i + 3] = n[0];
      V[i + 4] = n[1];
      V[i + 5] = n[2];
      V[i + 6] = c[0];
      V[i + 7] = c[1];
      V[i + 8] = c[2];
      V[i + 9] = 0;
    };
    const W = [0.8, 0.82, 0.84],
      G = [0.42, 0.46, 0.5],
      K = [0.03, 0.03, 0.035],
      bodies = [];
    for (const b of this.birds) {
      if (!b.p) continue;
      const s = Math.sign(b.v),
        f = norm([-Math.sin(b.ph) * s, b.dive < 0 ? (b.dive > -0.75 ? -0.9 : 0.5) : 0.04, Math.cos(b.ph) * s * 0.7]),
        bank = -0.45 * s,
        r0 = norm(cross(f, [0, 1, 0])),
        u0 = cross(r0, f),
        r = V3.add(V3.mul(r0, Math.cos(bank)), V3.mul(u0, Math.sin(bank))),
        u = V3.add(V3.mul(u0, Math.cos(bank)), V3.mul(r0, -Math.sin(bank))),
        sc = 0.98 * (0.55 + 0.45 * k),
        at = (x, y, z) => V3.add(b.p, V3.mul(V3.add(V3.add(V3.mul(r, x), V3.mul(u, y)), V3.mul(f, z)), sc));
      bodies.push(model(r, u, f, b.p, sc * 1.35));
      const fl = Math.sin(b.fl),
        fold = b.dive < 0 ? 0.55 : 1;
      for (const d of [-1, 1]) {
        const e = [0.3 * d * fold, 0.1 + 0.13 * fl],
          t = [0.66 * d * fold, e[1] - 0.05 + 0.2 * Math.sin(b.fl - 0.7)],
          q = D.nv,
          n1 = norm(cross(V3.sub(at(e[0], e[1], 0), b.p), f)),
          P = [
            [0.03 * d, 0.02, 0.1, W],
            [0.03 * d, 0.02, -0.09, G],
            [e[0], e[1], 0.13, W],
            [e[0], e[1], -0.05, G],
            [t[0] * 0.8, lerp(e[1], t[1], 0.65), 0.05, G],
            [t[0] * 0.76, lerp(e[1], t[1], 0.6), -0.07, K],
            [t[0], t[1], -0.09, K],
          ];
        for (const [x, y, z, c] of P) put(at(x, y, z), n1, c);
        for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]) D.i[D.ni++] = q + i;
      }
    }
    gl.bindVertexArray(D.v);
    gl.bindBuffer(gl.ARRAY_BUFFER, D.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, D.nv * 10);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, D.e);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, D.i, 0, D.ni);
    D.n = D.ni;
    const ex = { uKind: 0, uGlowK: 0.1, uAlpha: Math.min(1, k * 1.2) };
    this.drawObj(D, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), ex);
    for (const m of bodies) this.drawObj(this.birdM, m, ex);
  }
  fScale(f) {
    const d = Math.hypot(f.x, f.z);
    return (f.len / 100) * lerp(1.6, 1.85, sstep(5, 14, d));
  }
  // ウキの位置と傾き、糸を結ぶ点。絵と糸で同じ姿勢を使うので、ウキが滑っても傾いても糸の先が離れない
  floatPose(s) {
    const r = s.rig,
      drift = s.state === 'drift',
      sc = this.floatScale(r),
      tl = drift ? 0.1 * Math.sin(this.time * 1.4) + r.dipV * 0.05 : 0.8,
      up = norm([tl * 0.5 + s.wind.x * 0.012 - r.tl, 1, -tl * 0.3]),
      pos = [r.x + r.ox, (drift ? this.swell(r.x, r.z) + r.dip * 0.85 : r.y) + r.oy, r.z + r.oz],
      h = drift ? clamp(-pos[1] / up[1], FLOAT_TIE * sc, FLOAT_TOP * sc) : 0, // 沈んだら、水面に出ている所まで結び目を上げる
      tie = V3.add(pos, V3.mul(up, h));
    if (drift) tie[1] = Math.max(tie[1], 0); // 全部沈んだら、真上の水面から糸が入る
    return { pos, up, sc, tie };
  }
  floatScale(r) {
    return 1.38 * lerp(1, 1.35, sstep(13, 32, Math.hypot(r.x, r.z)));
  }
  // エラ洗い中の頭の振り。絵と糸の付け根で同じ姿勢を使う
  airPose(f) {
    const w = Math.sin(f.airT * SHAKE),
      y = w * 0.72 * sstep(0, 0.1, f.airT),
      c = Math.cos(y),
      q = Math.sin(y);
    return { w, bend: -w * 2.0, hd: [f.hx * c + f.hz * q, f.hy, f.hz * c - f.hx * q] };
  }
  mouth(f) {
    const sc = this.fScale(f),
      k = 0.49 * sc;
    let h = [f.hx, f.hy, f.hz],
      o = [0, 0, 0];
    if (f.air) {
      const a = this.airPose(f);
      h = a.hd;
      o = V3.mul(norm(cross(norm(h), [0, 1, 0])), a.bend * 0.0635 * sc);
    }
    return [f.x + h[0] * k + o[0], f.y + h[1] * k + o[1], f.z + h[2] * k + o[2]];
  }
  // 網に入った魚: すくった位置から網の底へ滑り込む
  caughtPose(s) {
    const f = s.fish,
      n = this.netPos(s),
      t = s.endT || 0,
      m = sstep(0, 0.22, t),
      k = Math.exp(-t * 1.5);
    return {
      id: f.sp.id,
      p: [lerp(f.x, n[0], m), lerp(f.y, n[1] - 0.24, m), lerp(f.z, n[2], m)],
      h: norm([lerp(f.hx, 0.96 * this.side, m), lerp(f.hy, -0.1, m), lerp(f.hz, 0.25, m)]),
      roll: lerp(f.roll, -0.9, m) + 0.25 * k * Math.sin(this.time * 15),
      sc: lerp(this.fScale(f), Math.min(this.fScale(f), 1.02), m),
      amp: 0.25 + 0.7 * k,
      bend: 1.1 * m + 0.7 * k * Math.sin(this.time * 13),
    };
  }
  // ---- 描画 ----
  light() {
    const p = this.pal;
    const lamp = p.night || p.star > 0.1 ? Math.pow(Math.max(0, Math.sin(this.time * 1.05)), 14) * 1.2 + 0.05 : 0;
    return {
      uZen: p.zen,
      uHor: p.hor,
      uGlow: p.glow,
      uSunC: p.sun,
      uDeep: p.deep,
      uCloudL: p.cl,
      uCloudD: p.cd,
      uL: p.L,
      uTime: this.time,
      uStar: p.star,
      uSunVis: p.vis,
      uNight: p.night,
      uLamp: lamp,
      uNoise: [this.noise, 0],
      uCam: this.camP,
    };
  }
  lookOf(id) {
    const L = LOOKS[id];
    return {
      cBack: L.back,
      uIris: L.iris,
      uHinge: [L.mouth[1], L.mouth[2], L.mouth[3]],
      uGill: L.hd,
      ...this.skinOf(id),
    };
  }
  drawFish(id, pos, hd, roll, scale, phase, amp, bend, gape, under, ex = {}) {
    const gl = this.gl,
      P = this.P.fish;
    const ax = norm(hd);
    let az = norm(cross(ax, [0, 1, 0]));
    let ay = cross(az, ax);
    const c = Math.cos(roll),
      s = Math.sin(roll);
    const ay2 = V3.add(V3.mul(ay, c), V3.mul(az, s));
    az = V3.add(V3.mul(az, c), V3.mul(ay, -s));
    ay = ay2;
    gl.useProgram(P.p);
    this.set(P, {
      ...this.light(),
      uVP: this.VP,
      uPos: pos,
      uAx: ax,
      uAy: ay,
      uAz: az,
      uScale: scale,
      uPhase: phase,
      uAmp: amp,
      uBend: bend,
      uGape: gape,
      uUnderPass: under ? 1 : 0,
      uWet: 1,
      uResult: 0,
      uFill: 0.12,
      ...this.lookOf(id),
      ...ex,
    });
    const m = this.mesh(id);
    gl.bindVertexArray(m.v);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }
  // 魚拓の下絵: 真横から見た魚を描いて、画素を読み出す（明るさ、でこぼこ、種類、不透明度）
  stencil(id, w, h) {
    const gl = this.gl,
      t = this.rt(w, h, { depth: true, ldr: true }),
      L = LOOKS[id],
      px = new Uint8Array(w * h * 4),
      keep = this.VP,
      half = 0.52,
      up = L.dorsal.reduce((m, d) => Math.max(m, Math.max(...L.top) + Math.max(...d.h) * 0.8), 0),
      dn = Math.min(...L.bot) - Math.max(...L.anal.h) * 0.6;
    this.ready(id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.VP = new Float32Array([1 / half, 0, 0, 0, 0, w / h / half, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 1]);
    this.drawFish(id, [0, -(up + dn) / 2, 0], [-1, 0, 0], 0, 1, 0, 0, 0, 0.1, false, { uResult: 2, uCam: [0, 0, -6] });
    this.VP = keep;
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.deleteTexture(t.t);
    gl.deleteRenderbuffer(t.d);
    gl.deleteFramebuffer(t.f);
    return px;
  }
  drawObj(m, M, ex = {}) {
    const gl = this.gl,
      P = this.P.obj;
    gl.useProgram(P.p);
    this.set(P, {
      ...this.light(),
      uVP: this.VP,
      uM: M,
      uV2W: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
      uKind: 0,
      uGlowK: 0,
      uClip: 0,
      uAlpha: 1,
      ...ex,
    });
    gl.bindVertexArray(m.v);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }
  inst_(I, P, ex) {
    const gl = this.gl;
    gl.useProgram(P.p);
    this.set(P, ex);
    gl.bindVertexArray(I.v);
    gl.bindBuffer(gl.ARRAY_BUFFER, I.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.d, 0, I.n * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, I.n);
  }
  tubeD(pts, dirs, rad, col, seg) {
    // 動的チューブ
    const D = this.dyn,
      b = D.nv,
      n = pts.length;
    let up = [0.1, 0.9, -0.4];
    for (let i = 0; i < n; i++) {
      const t = dirs[i],
        s = norm(cross(t, up)),
        u = cross(s, t);
      up = u;
      const r = rad(i),
        c = col(i),
        p = pts[i];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * 6.28319,
          ca = Math.cos(a),
          sa = Math.sin(a),
          k = D.nv * 10,
          d = D.d;
        const x = s[0] * ca + u[0] * sa,
          y = s[1] * ca + u[1] * sa,
          z = s[2] * ca + u[2] * sa;
        d[k] = p[0] + x * r;
        d[k + 1] = p[1] + y * r;
        d[k + 2] = p[2] + z * r;
        d[k + 3] = x;
        d[k + 4] = y;
        d[k + 5] = z;
        d[k + 6] = c[0];
        d[k + 7] = c[1];
        d[k + 8] = c[2];
        d[k + 9] = c[3];
        D.nv++;
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        const q = b + i * (seg + 1) + j,
          I = D.i;
        I[D.ni++] = q;
        I[D.ni++] = q + 1;
        I[D.ni++] = q + seg + 1;
        I[D.ni++] = q + 1;
        I[D.ni++] = q + seg + 2;
        I[D.ni++] = q + seg + 1;
      }
  }
  polyline(pts, wpx, alpha, projFn) {
    // 画面幅一定のリボン（z除算後座標）
    const B = this.lineB,
      W = this.css[0],
      H = this.css[1],
      q = pts.map(projFn),
      n = q.length;
    const st = B.n;
    const put = (x, y, s, a) => {
      const k = B.n * 6;
      if (k + 6 > B.d.length) return;
      B.d[k] = x;
      B.d[k + 1] = y;
      B.d[k + 2] = 0;
      B.d[k + 3] = 1;
      B.d[k + 4] = s;
      B.d[k + 5] = a;
      B.n++;
    };
    for (let i = 0; i < n; i++) {
      const a = q[Math.max(0, i - 1)],
        b = q[Math.min(n - 1, i + 1)];
      let dx = (b[0] - a[0]) * W,
        dy = (b[1] - a[1]) * H;
      const m = Math.hypot(dx, dy) || 1;
      dx /= m;
      dy /= m;
      const w = Math.max(typeof wpx === 'function' ? wpx(i / (n - 1)) : wpx, (0.72 * W) / this.sw),
        al = typeof alpha === 'function' ? alpha(i / (n - 1)) : alpha,
        ox = (-dy * w * 2) / W,
        oy = (dx * w * 2) / H;
      if (i === 0 && st > 0) (put(q[i][0] + ox, q[i][1] + oy, 1, 0), 0);
      put(q[i][0] + ox, q[i][1] + oy, 1, al);
      put(q[i][0] - ox, q[i][1] - oy, -1, al);
    }
    return [st, B.n - st];
  }
  flushLines(list) {
    const gl = this.gl,
      B = this.lineB,
      P = this.P.line;
    if (!list.length) return;
    gl.useProgram(P.p);
    gl.bindVertexArray(B.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, B.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, B.d, 0, B.n * 6);
    for (const [r, c] of list) {
      this.set(P, { uCol: c });
      gl.drawArrays(gl.TRIANGLE_STRIP, r[0], r[1]);
    }
    B.n = 0;
  }
  render(g) {
    const gl = this.gl,
      s = g.sim,
      L = this.light(),
      st = s.state,
      f = s.fish,
      asp = this.css[0] / this.css[1],
      [sw, sh] = [this.sw, this.sh],
      res = this.result;
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    if (!res) for (const q of this.schools) this.ready(q.id);
    const main = res?.sp || f?.sp.id;
    if (main) {
      this.ready(main);
      this.fine(main);
      this.fineStep(!!res);
    }
    const target = this.ms ? this.ms.f : this.scene.f;
    const lo = res && this.resT > 0.5 ? 0.42 : 1; // 釣果画面では背景をぼかすので低解像度で足りる
    // 1) 水中バッファ
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.under.f);
    gl.viewport(0, 0, this.under.w, this.under.h);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (!res) {
      if (this.reefA > 0.02 && this.reefP) {
        const P = this.reefP,
          a = this.reefA;
        gl.disable(gl.DEPTH_TEST);
        this.drawObj(this.reefM, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [P[0], -0.45, P[1]], 1.25 + 0.035 * P[1]), {
          uAlpha: 0.8 * a,
          uGlowK: 0,
        });
        gl.enable(gl.DEPTH_TEST);
      }
      const h = s.hot;
      for (const q of this.schools) {
        const x = h.x + Math.cos(q.a) * q.r,
          z = h.z + Math.sin(q.a) * q.r,
          sg = Math.sign(q.v);
        this.drawFish(
          q.id,
          [x, q.y, z],
          [-Math.sin(q.a) * sg, 0, Math.cos(q.a) * sg],
          0,
          q.s,
          q.ph,
          0.7,
          -sg * 0.25,
          0,
          true,
        );
      }
      if (f && st === 'caught') {
        const q = this.caughtPose(s);
        if (q.p[1] < 0.3)
          this.drawFish(q.id, q.p, q.h, q.roll, q.sc, this.time * 24, q.amp, q.bend, 0.5, true, { uFill: 0.55 });
      }
      if (f && f.y < 0.4 && st !== 'caught')
        this.drawFish(
          f.sp.id,
          [f.x, f.y, f.z],
          [f.hx, f.hy, f.hz],
          f.roll,
          this.fScale(f),
          f.phase,
          0.35 + 0.9 * (f.eff || 0),
          f.bend,
          f.gape,
          true,
        );
      if (st === 'fight' && this.mouthP && this.mouthP[1] < 0 && this.lineTgt) {
        gl.disable(gl.DEPTH_TEST);
        const m = this.mouthP,
          e = this.lineTgt,
          pp = [];
        for (let i = 0; i <= 8; i++) pp.push(V3.mix(e, m, i / 8));
        const r = this.polyline(
          pp,
          0.9,
          (t) => 0.55 * (1 - t * 0.6),
          (p) => this.proj(this.refr(p)),
        );
        this.flushLines([[r, [0.55, 0.75, 0.55, 0.7]]]);
        gl.enable(gl.DEPTH_TEST);
      }
      if ((s.landable && st === 'fight') || this.netA > 0.05) this.drawNet(s, true);
    }
    // 2) 波紋バッファ
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ripT.f);
    gl.viewport(0, 0, sw, sh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE);
    const I = this.ripI;
    I.n = 0;
    for (const r of this.rip) {
      if (r.age < 0 || I.n >= I.max) continue;
      const k = I.n * 8;
      I.d[k] = r.x;
      I.d[k + 1] = r.z;
      I.d[k + 2] = r.k ? r.R * 1.5 : 0.92 * r.age + 0.4;
      I.d[k + 3] = r.age;
      I.d[k + 4] = r.amp * (r.k ? 1 - r.age / r.life : 1);
      I.d[k + 5] = r.k;
      I.d[k + 6] = r.R;
      I.d[k + 7] = 0;
      I.n++;
    }
    if (I.n) this.inst_(I, this.P.rip, { uVP: this.VP, uNoise: [this.noise, 0] });
    // 3) 空と海
    const vw = Math.round(sw * lo),
      vh = Math.round(sh * lo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, vw, vh);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.P.sea.p);
    this.set(this.P.sea, {
      ...L,
      uRt: this.rt_,
      uUp: this.up,
      uFw: this.fw,
      uTan: [this.tx, this.ty],
      uPx: (2 * this.ty) / vh,
      uChop: this.chop,
      uSwell: this.sw_,
      uWave: [this.wave, 1],
      uUnder: [this.under.t, 2],
      uRip: [this.ripT.t, 3],
      uScr0: this.scr.slice(0, 4),
      uScr1: this.scr.slice(4, 8),
      uFlash: 0,
      uHot: [s.hot.x, s.hot.z, s.hot.r + 1.2, this.tideK],
      uFlt: [s.rig.x + s.rig.ox, s.rig.z + s.rig.oz, this.fltK || 0],
    });
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.drawObj(this.rock, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), { uKind: 1 });
    if (!res) this.renderAction(g, asp);
    if (this.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
      gl.blitFramebuffer(0, 0, sw, sh, 0, 0, sw, sh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    if (res) this.renderResult(asp, lo);
    this.post();
  }
  netPos(s) {
    const N = CFG.net,
      t = s.state === 'caught' ? 0.42 + (s.endT || 0) : s.netT >= 0 ? s.netT : -1;
    const dip = t >= 0 ? -0.42 * Math.sin(clamp(t / 0.3, 0, 1) * 3.1416) : 0,
      up = t >= 0 ? sstep(0.26, 1.15, t) : 0;
    return [N.x * (1 - 0.18 * up), lerp(-1.7, -0.1, this.netA) + dip + up * 1.45, N.z - 0.55 * up, up];
  }
  drawNet(s, under) {
    const n = this.netPos(s),
      M = model([1, 0, 0], [0, 1, 0], [0, 0, 1], n, 1.12),
      m = this.netMs[-this.side];
    if (under) this.drawObj(m, M, { uClip: -1, uAlpha: 0.9, uGlowK: 0.3 });
    else this.drawObj(m, M, { uClip: 1, uGlowK: 0.1 });
  }
  renderAction(g, asp) {
    const gl = this.gl,
      s = g.sim,
      st = s.state,
      f = s.fish,
      night = this.pal.star;
    // ウキ
    if (st === 'drift' || st === 'casting') {
      const { pos, up, sc } = this.floatPose(s),
        ux = norm(cross(up, [0, 0, 1])),
        uz = cross(ux, up);
      this.drawObj(this.float, model(ux, up, uz, pos, sc), {
        uClip: st === 'drift' ? 1 : 0,
        uGlowK: 0.42 + night * 2.1,
      });
    }
    if (f && st !== 'caught' && f.y > -0.6) {
      let hd = [f.hx, f.hy, f.hz],
        bend = f.bend,
        amp = 0.35 + 0.9 * (f.eff || 0),
        ph = f.phase,
        roll = f.roll;
      if (f.air) {
        const a = this.airPose(f);
        hd = a.hd;
        bend = a.bend;
        amp = 0.4;
        ph = this.time * 22;
        roll += 0.35 * a.w;
      } // 頭を左右へ激しく振り、尾は逆へ残る
      this.drawFish(f.sp.id, [f.x, f.y, f.z], hd, roll, this.fScale(f), ph, amp, bend, f.gape, false, {
        uFill: f.air ? lerp(0.85, 0.45, clamp(this.pal.L[1] * 1.6, 0, 1) * this.pal.vis) : 0.3,
      });
    }
    if (f && st === 'caught') {
      const q = this.caughtPose(s);
      this.drawFish(q.id, q.p, q.h, q.roll, q.sc, this.time * 24, q.amp, q.bend, 0.5, false, { uFill: 0.55 });
    }
    if (this.netA > 0.05) this.drawNet(s, false);
    this.drawBirds();
    // 粒子
    const Q = this.ptI;
    Q.n = 0;
    for (const p of this.pts) {
      const k = Q.n * 8,
        d = Q.d;
      d[k] = p.x;
      d[k + 1] = p.y;
      d[k + 2] = p.z;
      d[k + 3] = p.s / this.ty;
      d[k + 4] = p.vx;
      d[k + 5] = p.vy;
      d[k + 6] = p.vz;
      d[k + 7] = p.m === 2 ? 2 + 0.98 * (1 - p.t / p.life) : p.m ? 1 + p.a * (1 - p.t / p.life) * 0.98 : p.a * 0.98;
      if (++Q.n >= Q.max) break;
    }
    gl.depthMask(false);
    if (Q.n) this.inst_(Q, this.P.pt, { ...this.light(), uVP: this.VP, uAsp: [asp, 1.1 / this.css[1]] });
    // 狙い
    if (st === 'ready' && g.pull > 0.02) this.drawAim(g);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    this.drawTackle(g, asp);
  }
  drawAim(g) {
    const p = clamp(g.pull, 0, 1),
      d = 9 + 25 * p,
      { x, z } = g.sim.landing(p, g.aim), // 風に流された先に輪を出す
      L = [];
    const R = 0.9 + d * 0.035;
    for (const [r, w, al] of [
      [R, 1.6, 0.95],
      [R * 0.45, 1.1, 0.6],
    ]) {
      const q = [];
      for (let i = 0; i <= 40; i++) {
        const t = (i / 40) * 6.2832;
        q.push([x + Math.cos(t) * r, 0, z + Math.sin(t) * r]);
      }
      L.push([
        this.polyline(q, w, al, (v) => this.proj(v)),
        g.sim.inTide(x, z) ? [1, 0.8, 0.32, 1] : [1, 0.93, 0.8, 1],
      ]);
    }
    const arc = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      arc.push([x * t, 5.0 * (1 - t) + 4 * t * (1 - t) * (1.6 + d * 0.1), 2.8 + (z - 2.8) * t]);
    }
    L.push([
      this.polyline(
        arc.slice(3),
        1.2,
        (t) => 0.05 + 0.5 * t,
        (v) => this.proj(v),
      ),
      [1, 0.93, 0.8, 1],
    ]);
    this.gl.disable(this.gl.DEPTH_TEST);
    this.flushLines(L);
    this.gl.enable(this.gl.DEPTH_TEST);
  }
  drawTackle(g, asp) {
    const gl = this.gl,
      s = g.sim,
      st = s.state,
      R = this.rod,
      D = this.dyn;
    D.nv = 0;
    D.ni = 0;
    const V2W = new Float32Array([...this.rt_, ...this.up, ...this.fw]),
      pxz = (2 * this.vmT) / this.css[1];
    const carbon = [0.022, 0.024, 0.03, 0.55],
      wrap = [0.42, 0.045, 0.03, 0.5],
      gold = [0.75, 0.5, 0.18, 0.9],
      cork = [0.33, 0.2, 0.1, 0.05],
      n = R.n;
    const rad = (x) => {
      const s2 = x / n;
      const r = s2 < 0.1 ? 0.015 : s2 < 0.105 ? 0.0135 : 0.0088 * Math.pow(1 - s2, 1.05) + 0.0011;
      return Math.max(r, 0.62 * pxz * R.pts[Math.round(x)][2]);
    };
    const P = [],
      T = [],
      C = [],
      Rr = [];
    for (let i = 0; i <= n; i++) {
      P.push(R.pts[i]);
      T.push(R.dirs[i]);
      C.push(i <= 3 ? cork : i === 4 ? gold : carbon);
      Rr.push(rad(i));
    }
    this.tubeD(
      P,
      T,
      (i) => Rr[i],
      (i) => C[i],
      9,
    );
    // ガイドとスレッド
    const und = (d) => {
      const sx = norm(cross([0, 1, 0], d));
      const u = V3.mul(cross(d, sx), -1);
      const a = -this.side * 0.95,
        c = Math.cos(a),
        q = Math.sin(a);
      return norm(V3.add(V3.mul(u, c), V3.mul(sx, -q * -1)));
    };
    const gp = [];
    GUIDES.forEach((t, i) => {
      const p = R.at(t),
        d = R.dirAt(t),
        u = und(d),
        rg = lerp(0.019, 0.0045, Math.pow(i / (GUIDES.length - 1), 0.6)),
        r0 = rad(t * n);
      const c = V3.add(p, V3.mul(u, rg + r0 + 0.003));
      gp.push(c);
      const ax = u,
        bx = norm(cross(d, u));
      const ring = [],
        rd = [];
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * 6.2832;
        ring.push(V3.add(c, V3.add(V3.mul(ax, Math.cos(a) * rg), V3.mul(bx, Math.sin(a) * rg))));
        rd.push(norm(V3.add(V3.mul(ax, -Math.sin(a)), V3.mul(bx, Math.cos(a)))));
      }
      const th = Math.max(0.0013, 0.42 * pxz * p[2]);
      this.tubeD(
        ring,
        rd,
        () => th,
        () => [0.5, 0.52, 0.55, 1],
        5,
      );
      const w0 = R.at(Math.max(0, t - 0.01)),
        w1 = R.at(Math.min(1, t + 0.01));
      this.tubeD(
        [w0, w1],
        [d, d],
        () => r0 * 1.22,
        () => wrap,
        8,
      );
    });
    gl.bindVertexArray(D.v);
    gl.bindBuffer(gl.ARRAY_BUFFER, D.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.d, 0, D.nv * 10);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, D.e);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, D.i, 0, D.ni);
    D.n = D.ni;
    const ex = { uVP: this.vmVP, uKind: 2, uV2W: V2W, uCam: [0, 0, 0] };
    this.drawObj(D, model([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), ex);
    // リール
    const rs = 0.165,
      d = R.dirAt(rs),
      y = und(d),
      x = cross(y, d),
      o = V3.add(R.at(rs), V3.mul(y, 0.01)),
      k = 1.42,
      loc = (v) => V3.add(o, V3.add(V3.add(V3.mul(x, v[0] * k), V3.mul(y, v[1] * k)), V3.mul(d, v[2] * k)));
    this.drawObj(this.reel.body, model(x, y, d, o, k), ex);
    const ra = this.reelA * 5.1,
      c = Math.cos(ra),
      q = Math.sin(ra);
    this.drawObj(
      this.reel.rotor,
      model(V3.add(V3.mul(x, c), V3.mul(y, q)), V3.add(V3.mul(y, c), V3.mul(x, -q)), d, loc([0, 0.078, 0.01]), k),
      ex,
    );
    const sc = Math.cos(this.slipA || 0),
      sq = Math.sin(this.slipA || 0),
      osc = 0.006 * Math.sin(this.reelA * 0.9);
    this.drawObj(
      this.reel.spool,
      model(
        V3.add(V3.mul(x, sc), V3.mul(y, sq)),
        V3.add(V3.mul(y, sc), V3.mul(x, -sq)),
        d,
        loc([0, 0.078, 0.01 + osc]),
        k,
      ),
      ex,
    );
    const ha = this.reelA,
      hc = Math.cos(ha),
      hs = Math.sin(ha),
      hx = V3.mul(x, -this.side);
    this.drawObj(
      this.reel.handle,
      model(hx, V3.add(V3.mul(y, hc), V3.mul(d, hs)), V3.add(V3.mul(d, hc), V3.mul(y, -hs)), loc([0, 0.08, -0.012]), k),
      ex,
    );
    // ライン: スプール→ガイド→竿先→水面
    gl.disable(gl.DEPTH_TEST);
    const pv = (p) => [p[0] / (p[2] * this.vmT * asp), p[1] / (p[2] * this.vmT)];
    const col = [0.8, 0.9, 0.42],
      lum = 0.45 + 0.75 * dot(this.pal.hor, [0.3, 0.5, 0.2]) + 0.1 * this.pal.vis * dot(this.pal.sun, [0.3, 0.5, 0.2]),
      hot = this.danger,
      cc = V3.mul(V3.mix(col, [1, 0.3, 0.16], clamp(hot * 1.5, 0, 0.9)), lum),
      Ls = [];
    const bright = clamp(
        dot(this.pal.hor, [0.3, 0.5, 0.2]) * 0.9 + 0.12 * this.pal.vis * dot(this.pal.sun, [0.3, 0.5, 0.2]) - 0.1,
        0,
        0.85,
      ),
      shade = [0.01, 0.022, 0.03, bright];
    const sp0 = loc([0, 0.046, 0.06]);
    {
      const rp = [];
      for (let i = Math.floor(n * 0.45); i <= n; i++) rp.push(R.pts[i]);
      Ls.push([this.polyline(rp, (t) => 2.4 - 0.9 * t, 0.9, pv), [0.012, 0.016, 0.022, 0.35 + 0.65 * bright]]);
    }
    Ls.push([this.polyline([sp0, ...gp], 2.0, 0.45, pv), shade]);
    Ls.push([this.polyline([sp0, ...gp], 0.75, 0.75, pv), [...cc, 1]]);
    const tip = gp[gp.length - 1];
    const T0 = s.T,
      load = this.loadS;
    this.vib = damp(this.vib, st === 'fight' ? clamp((load - 0.55) * 2.4, 0, 1) : 0, 8, 1 / 60);
    if (this.TV) {
      const W = this.css[0] / 2,
        H2 = this.css[1] / 2,
        a = pv(tip),
        E = this.TV,
        N = 34,
        base = [];
      const dx = (E[0] - a[0]) * W,
        dy = (E[1] - a[1]) * H2,
        m = Math.hypot(dx, dy) || 1,
        cx = dx / m,
        cy = dy / m,
        sk = (st === 'casting' ? 0.1 : st === 'drift' ? 0.1 : 0.3 * Math.exp(-T0 * 3.2)) * m;
      const gx = cy * cx,
        gy = -1 + cy * cy,
        wb = sk * 0.35 * Math.sin(this.time * 0.9) + sk * 0.3;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          k2 = 4 * t * (1 - t);
        base.push([
          lerp(a[0], E[0], t) + ((gx * sk + wb * -cy) * k2) / W,
          lerp(a[1], E[1], t) + ((gy * sk + wb * cx) * k2) / H2,
        ]);
      }
      const id = (p) => p;
      const fk = st === 'drift' ? sstep(12, 30, Math.hypot(s.rig.x, s.rig.z)) : 0,
        fd = (t) => 1 - 0.75 * fk * sstep(0.72, 0.97, t); // 遠いウキに糸が重なって隠さないよう、先を細く淡くする
      const far = (t) => (1.05 - 0.3 * t) * (1 - 0.35 * fk * t),
        vb = this.vib;
      let pp = base;
      if (vb > 0.02) {
        const am = vb * Math.min(3.0, m * 0.018),
          T9 = this.time;
        pp = base.map((p, i) => {
          const t = i / N,
            w =
              (Math.sin(Math.PI * 5 * t) * Math.sin(T9 * 91) +
                0.7 * Math.sin(Math.PI * 8 * t) * Math.sin(T9 * 127 + 1)) *
              am *
              Math.sin(Math.PI * t);
          return [p[0] - (cy * w) / W, p[1] + (cx * w) / H2];
        });
      }
      Ls.unshift([
        this.polyline(
          pp,
          (t) => (2.5 - 0.5 * t) * (1 - 0.5 * fk * t),
          (t) => 0.62 * fd(t),
          id,
        ),
        shade,
      ]);
      Ls.push([this.polyline(pp, far, (t) => 0.95 * fd(t), id), [...cc, 1]]);
    }
    this.flushLines(Ls);
    gl.enable(gl.DEPTH_TEST);
  }
  blurChain(src, th) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.quad);
    const pass = (P, dst, u) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(P.p);
      this.set(P, u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const { b1, b1b, b2, b2b } = this;
    pass(this.P.down, b1, { uT: [src, 0], uTx: [1 / this.sw, 1 / this.sh], uTh: th });
    pass(this.P.blur, b1b, { uT: [b1.t, 0], uD: [1 / b1.w, 0] });
    pass(this.P.blur, b1, { uT: [b1b.t, 0], uD: [0, 1 / b1.h] });
    pass(this.P.down, b2, { uT: [b1.t, 0], uTx: [0.5 / b1.w, 0.5 / b1.h], uTh: 0 });
    for (let i = 0; i < (th ? 2 : 3); i++) {
      const r = 1 + i * 1.6;
      pass(this.P.blur, b2b, { uT: [b2.t, 0], uD: [r / b2.w, 0] });
      pass(this.P.blur, b2, { uT: [b2b.t, 0], uD: [0, r / b2.h] });
    }
  }
  renderResult(asp, lo) {
    const gl = this.gl,
      r = this.result,
      t = this.resT;
    if (lo === 1) {
      this.blurChain(this.scene.t, 0);
    } else {
      // 低解像度で描いた領域を全面へ伸ばす
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.b1.f);
      gl.disable(gl.BLEND);
      gl.useProgram(this.P.down.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.b1.f);
      this.blurSub(lo);
    }
    const tg = this.ms ? this.ms.f : this.scene.f;
    gl.bindFramebuffer(gl.FRAMEBUFFER, tg);
    gl.viewport(0, 0, this.sw, this.sh);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.P.copy.p);
    this.set(this.P.copy, { uT: [this.b2.t, 0], uK: 0.62 });
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const tf = 0.24,
      VP = mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], tf * asp, tf, 0.1, 30);
    const L = LOOKS[r.sp],
      hgt = Math.max(...L.top) - Math.min(...L.bot);
    const inT = 1 - Math.pow(1 - clamp(t / 0.75, 0, 1), 3),
      Z = 6,
      half = tf * Z;
    const ang = 1.02 + 0.03 * Math.sin(t * 0.9),
      wide = Math.cos(ang) + hgt * 1.25 * Math.sin(ang);
    const size = Math.min((2 * half * asp * 0.94) / wide, half * 1.08) * lerp(0.8, 1, clamp((r.len - 15) / 45, 0, 1));
    const y = 0.4 * half + (1 - inT) * -2.6 * half,
      wob = Math.exp(-t * 1.3) * Math.sin(t * 11) * 0.16,
      yr = 0.34 * Math.sin(t * 0.55 + 0.4) + wob * 1.4;
    const h = norm([Math.cos(ang) * Math.cos(yr), Math.sin(ang), Math.cos(ang) * Math.sin(yr)]);
    const flap = Math.exp(-(((t % 4.6) - 2.6) ** 2) * 14) * (t < 14 ? 1 : 0.35) + Math.exp(-t * 1.1);
    const pos = [0.02 * half, y, Z];
    const ax = h;
    let az = norm([Math.sin(yr) * 0.9, 0.05, -1]);
    az = norm(V3.add(az, V3.mul(ax, -dot(az, ax))));
    const ay = cross(ax, az);
    const sg = ay[0] < 0 ? 1 : 1;
    const P = this.P.fish;
    gl.useProgram(P.p);
    const up2 = V3.mul(ay, sg);
    this.resPos = { pos, h, size, up: up2 };
    const ph = t * 20,
      amp = 0.1 + flap * 0.75,
      bend = 0.35 * Math.sin(t * 0.8) + flap * 0.8 * Math.sin(t * 13),
      gape = 0.3 + 0.3 * Math.sin(t * 1.9);
    this.set(P, {
      ...this.light(),
      uVP: VP,
      uCam: [0, 0, 0],
      uPos: pos,
      uAx: ax,
      uAy: up2,
      uAz: V3.mul(az, 1),
      uScale: size,
      uPhase: ph,
      uAmp: amp,
      uBend: bend,
      uGape: gape,
      uUnderPass: 0,
      uWet: 1.15,
      uResult: 1,
      ...this.lookOf(r.sp),
    });
    const m = this.mesh(r.sp);
    gl.bindVertexArray(m.v);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    // 滴る水
    this.drip = this.drip || [];
    if (t < 9 && vrng() < (t < 1.2 ? 1.6 : 0.35)) {
      const u = rr(-0.42, 0.4),
        q = V3.add(
          pos,
          V3.add(V3.mul(ax, u * size), V3.mul(up2, -hgt * 0.42 * size * (0.4 + 0.6 * Math.cos(u * 2.4)))),
        );
      this.drip.push({ p: q, v: [rr(-0.15, 0.15), rr(-0.2, 0.3), 0], s: rr(0.008, 0.02) });
    }
    const Q = this.ptI;
    Q.n = 0;
    for (const p of this.drip) {
      p.v[1] -= 5 * this.rdt;
      p.p = V3.add(p.p, V3.mul(p.v, this.rdt));
      const k = Q.n * 8,
        e = Q.d;
      e[k] = p.p[0];
      e[k + 1] = p.p[1];
      e[k + 2] = p.p[2] - 0.3;
      e[k + 3] = p.s / tf;
      e[k + 4] = p.v[0];
      e[k + 5] = p.v[1];
      e[k + 6] = 0;
      e[k + 7] = 0.95;
      if (++Q.n >= 200) break;
    }
    this.drip = this.drip.filter((p) => p.p[1] > -half * 1.2);
    gl.depthMask(false);
    if (Q.n) this.inst_(Q, this.P.pt, { ...this.light(), uVP: VP, uAsp: [asp, 1 / this.css[1]] });
    gl.depthMask(true);
    // 口元の糸
    gl.disable(gl.DEPTH_TEST);
    const mu = 0.016,
      mz = (0.01 + 0.115 * mu * mu) * amp * Math.sin(ph - mu * 5.6) + bend * (mu - 0.32) ** 2 * 0.62,
      mp = profile(r.sp, mu),
      my = lerp(mp.b, mp.t, 0.42); // 上あごの先。体をくねらせた分だけ横へずれる
    const mo = V3.add(
      pos,
      V3.add(V3.add(V3.mul(ax, (0.5 - mu) * size), V3.mul(up2, my * size)), V3.mul(az, mz * size)),
    );
    this.resMouth = mo;
    const tp = [mo[0] + 0.1, half * 1.2, Z];
    const r1 = this.polyline([mo, V3.mix(mo, tp, 0.5), tp], 0.9, 0.8, (p) => [
      p[0] / (p[2] * tf * asp),
      p[1] / (p[2] * tf),
    ]);
    this.flushLines([[r1, [0.85, 0.92, 0.7, 0.8]]]);
    if (this.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f);
      gl.blitFramebuffer(0, 0, this.sw, this.sh, 0, 0, this.sw, this.sh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
  }
  blurSub(lo) {
    const gl = this.gl,
      { b1, b1b, b2, b2b } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.scene.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b1.f);
    gl.blitFramebuffer(
      0,
      0,
      Math.round(this.sw * lo),
      Math.round(this.sh * lo),
      0,
      0,
      b1.w,
      b1.h,
      gl.COLOR_BUFFER_BIT,
      gl.LINEAR,
    );
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.quad);
    const pass = (P, dst, u) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(P.p);
      this.set(P, u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(this.P.blur, b1b, { uT: [b1.t, 0], uD: [1.4 / b1.w, 0] });
    pass(this.P.blur, b1, { uT: [b1b.t, 0], uD: [0, 1.4 / b1.h] });
    pass(this.P.down, b2, { uT: [b1.t, 0], uTx: [0.5 / b1.w, 0.5 / b1.h], uTh: 0 });
    for (let i = 0; i < 1; i++) {
      pass(this.P.blur, b2b, { uT: [b2.t, 0], uD: [1 / b2.w, 0] });
      pass(this.P.blur, b2, { uT: [b2b.t, 0], uD: [0, 1 / b2.h] });
    }
  }
  post() {
    const gl = this.gl;
    this.blurChain(this.scene.t, this.pal.night ? 0.55 : 1.25);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.useProgram(this.P.post.p);
    this.set(this.P.post, {
      uT: [this.scene.t, 0],
      uB1: [this.b1.t, 1],
      uB2: [this.b2.t, 2],
      uExp: this.result ? lerp(this.pal.expo, 1.05, 0.7) : this.pal.expo,
      uBloom: 0.34,
      uDanger: this.danger,
      uSeedT: (this.time * 60) % 97,
      uWhite: this.white,
      uSat: 1.1,
      uShake: [0, 0],
    });
    gl.bindVertexArray(this.quad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
