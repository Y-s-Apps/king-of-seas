// audio.js — 全て WebAudio で合成（音声ファイルなし）。画面が隠れたら全部止め、戻ったら自然に鳴らし直す
import { clamp } from './core.js';
const VOL = 0.9;
export class Audio_ {
  constructor() {
    this.on = true;
    this.ctx = null;
    this.live = new Set();
    this.asleep = false;
    this.tm = 0;
  }
  // 指で触れた時に呼ぶ。最初の1回で音を作り、止まっていれば起こす（自動再生の制限があるので、鳴らし始めは必ずここから）
  start() {
    if (this.asleep) return;
    if (this.ctx && !this.stuck) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    if (this.ctx) {
      this.drop();
      try {
        this.ctx.close().catch(() => {});
      } catch {
        /* 閉じられなくても作り直す */
      }
    }
    this.build();
  }
  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.stuck = false;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch {
      /* 対応していない端末 */
    } // ほかのアプリの音楽を止めない（対応しているSafariだけ）
    const c = (this.ctx = new AC());
    this.out = c.createGain();
    this.out.gain.value = this.on ? VOL : 0;
    const cp = c.createDynamicsCompressor();
    this.out.connect(cp);
    cp.connect(c.destination);
    c.onstatechange = () => {
      if (
        c === this.ctx &&
        !this.busy &&
        !this.asleep &&
        !document.hidden &&
        c.state !== 'running' &&
        c.state !== 'closed'
      )
        this.revive(300);
    }; // 電話などの割り込みで止められた時も戻す
    const n = c.sampleRate * 3,
      b = (this.nb = c.createBuffer(1, n, c.sampleRate)),
      d = b.getChannelData(0);
    let p = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      p = 0.97 * p + 0.03 * w;
      d[i] = w * 0.5 + p * 3;
    }
    this.sea = this.loop(420, 0.6, 'lowpass', 0.1);
    this.hiss = this.loop(2600, 0.5, 'bandpass', 0.012);
    this.wind = this.loop(500, 1.4, 'bandpass', 0.02);
    this.whine = this.loop(3100, 14, 'bandpass', 0);
  }
  loop(f, q, type, g) {
    const c = this.ctx,
      s = c.createBufferSource();
    s.buffer = this.nb;
    s.loop = true;
    s.loopStart = Math.random();
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const a = c.createGain();
    a.gain.value = g;
    s.connect(fl);
    fl.connect(a);
    a.connect(this.out);
    s.start();
    return { fl, a };
  }
  toggle() {
    this.on = !this.on;
    if (this.out && !this.asleep) this.fade(0.05);
    return this.on;
  }
  fade(k) {
    const g = this.out.gain,
      t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(this.on ? VOL : 0, t, k);
  }
  // ---- 中断と復帰 ----
  drop() {
    for (const s of this.live) {
      try {
        s.onended = null;
        s.stop();
        s.disconnect();
      } catch {
        /* 鳴り終わった音 */
      }
    }
    this.live.clear();
  } // 鳴りかけの効果音を捨てる。残すと、戻った瞬間にまとめて鳴る
  hush() {
    if (this.ctx) {
      this.whine.a.gain.cancelScheduledValues(0);
      this.whine.a.gain.value = 0;
    }
  }
  sleep() {
    this.asleep = true;
    this.busy = false;
    clearTimeout(this.tm);
    if (!this.ctx) return;
    const g = this.out.gain;
    g.cancelScheduledValues(0);
    g.value = 0;
    g.setValueAtTime(0, this.ctx.currentTime);
    this.drop();
    this.hush();
    this.ctx.suspend().catch(() => {});
  }
  wake() {
    this.asleep = false;
    if (this.ctx) this.revive(300);
  }
  // iOSは、戻った直後だと起きないことや、「再生中」なのに時計が止まっていることがある。少し待って起こし、進まなければ止めてから起こし直す
  revive(wait, n = 0) {
    clearTimeout(this.tm);
    this.busy = true;
    const c = this.ctx;
    this.tm = setTimeout(() => {
      if (this.asleep || c !== this.ctx) return;
      const t0 = c.currentTime;
      if (n) c.suspend().catch(() => {});
      c.resume().catch(() => {});
      this.tm = setTimeout(() => {
        if (this.asleep || c !== this.ctx) return;
        if (c.state === 'running' && c.currentTime > t0) {
          this.busy = this.stuck = false;
          this.fade(0.25);
        } else if (n < 3) this.revive(150, n + 1);
        else {
          this.busy = false;
          this.stuck = true;
        }
      }, 260); // だめなら、次に触れた時に作り直す
    }, wait);
  }
  ready() {
    return !!this.ctx && !this.asleep && this.ctx.state === 'running';
  } // 止まっている間は、新しい音を予約しない
  keep(s) {
    this.live.add(s);
    s.onended = () => {
      this.live.delete(s);
      s.disconnect();
    };
    return s;
  }
  noise(f0, f1, dur, g, q = 0.8, type = 'bandpass', delay = 0) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime + delay,
      s = this.keep(c.createBufferSource());
    s.buffer = this.nb;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = c.createGain();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(g, t + 0.008);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl);
    fl.connect(a);
    a.connect(this.out);
    s.start(t, Math.random() * 2, dur + 0.05);
  }
  tone(f0, f1, dur, g, type = 'sine', delay = 0) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime + delay,
      o = this.keep(c.createOscillator());
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = c.createGain();
    a.gain.setValueAtTime(0.0001, t);
    a.gain.exponentialRampToValueAtTime(g, t + 0.006);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a);
    a.connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  splash(k) {
    this.noise(1600, 380, 0.35 + 0.25 * k, clamp(0.22 * k, 0.05, 0.5));
    this.noise(5200, 2400, 0.5 + 0.2 * k, clamp(0.09 * k, 0.02, 0.2), 0.5, 'bandpass', 0.05);
    this.tone(180, 60, 0.18, clamp(0.25 * k, 0.05, 0.4));
  }
  cast() {
    this.noise(700, 3600, 0.28, 0.28, 2.2);
    this.clk = 0;
  }
  nib(hz = 520) {
    this.tone(hz, hz * 0.58, 0.05, 0.1);
  }
  fury(k) {
    this.tone(1500, 2500, 0.34, 0.05 * k, 'triangle');
    this.tone(1515, 2560, 0.36, 0.05 * k, 'triangle', 0.01);
    this.tone(110, 62, 0.3, 0.3 * k);
  } // 糸が鳴る
  stamp(delay) {
    this.tone(190, 70, 0.1, 0.34, 'sine', delay);
    this.noise(900, 260, 0.07, 0.2, 0.8, 'bandpass', delay);
  }
  bite() {
    this.tone(300, 90, 0.16, 0.34);
    this.noise(900, 300, 0.12, 0.12);
  }
  hook(k) {
    this.noise(500, 3200, 0.16, 0.3, 1.6);
    this.tone(120, 42, 0.32, 0.3 + 0.25 * k, 'sine', 0.04);
  }
  snap() {
    this.noise(6500, 900, 0.1, 0.6, 0.7);
    this.tone(900, 140, 0.22, 0.3, 'triangle');
  }
  tick(g = 0.05, f = 2600) {
    this.tone(f, f * 0.6, 0.014, g, 'square');
  }
  net() {
    this.noise(900, 260, 0.4, 0.3);
  }
  win(big) {
    [0, 4, 7, 12, big ? 16 : 12].forEach((n, i) => {
      this.tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.9, 0.09, 'triangle', i * 0.09);
      this.tone(784 * 2 ** (n / 12), 784 * 2 ** (n / 12), 0.5, 0.025, 'sine', i * 0.09);
    });
  }
  lose() {
    this.tone(330, 311, 0.5, 0.08, 'triangle');
    this.tone(247, 220, 0.9, 0.08, 'triangle', 0.22);
  }
  update(s, dt) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime,
      w = s.wind.s;
    this.sea.a.gain.setTargetAtTime(0.06 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.55)) + w * 0.004, t, 0.2);
    this.hiss.a.gain.setTargetAtTime(0.006 + 0.016 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.55 - 1), 3), t, 0.2);
    this.wind.a.gain.setTargetAtTime(0.004 * w, t, 0.5);
    this.wind.fl.frequency.setTargetAtTime(380 + 60 * w + 90 * Math.sin(t * 0.8), t, 0.4);
    const r = s.state === 'fight' ? s.ratio || 0 : 0;
    this.whine.a.gain.setTargetAtTime(r > 0.6 ? clamp((r - 0.6) * 0.5, 0, 0.25) : 0, t, 0.04);
    this.whine.fl.frequency.setTargetAtTime(1900 + 2600 * r, t, 0.05);
    // リールのクリック／ドラグ音は回転に同期
    this.clk = (this.clk || 0) + dt * (s.slip > 0.05 ? 16 + s.slip * 16 : s.reelV * 13);
    if (this.clk > 1) {
      this.clk %= 1;
      if (s.slip > 0.05) this.tick(0.075, 3400);
      else this.tick(0.022, 1900);
    }
  }
}
