// 仮想プレイヤー。人と同じ入力（押す・離す、竿の傾き、ドラグ、タモ）だけで動かす。react は反応の遅れ（秒）
const tilt = (s, m, k) => {
  const p = s.pullDir(s.fish);
  m.x = p[0] * k;
  m.y = p[1] * k;
};
export const BOTS = {
  // 上手い人: 魚と逆へ倒し、止まったら巻き、張りすぎたら離す
  skilled: {
    react: 0.22,
    act(s, m) {
      const r = s.ratio || 0;
      s.input.drag = 0.42;
      m.hold = m.hold ? r < 0.88 : r < 0.6;
      tilt(s, m, -1);
      m.net = s.inNet;
    },
  },
  // 力まかせ: 何があっても巻き続ける
  brute: {
    react: 0.22,
    act(s, m) {
      s.input.drag = 0.4;
      Object.assign(m, { hold: true, x: 0, y: 0, net: s.inNet });
    },
  },
  // ゆるゆる: ドラグを緩めて放っておく
  slack: {
    react: 0.22,
    act(s, m) {
      s.input.drag = 0;
      Object.assign(m, { hold: false, x: 0, y: 0, net: false });
    },
  },
  // 画面の助言どおりに動く人
  hint: {
    react: 0.3,
    act(s, m) {
      const h = (s.coach?.html || '').replace(/<[^>]+>/g, '');
      m.hold = !/指を離/.test(h);
      m.x = h.includes('右へ倒す') ? 1 : h.includes('左へ倒す') ? -1 : 0;
      m.y = /寝か/.test(h) ? -1 : /竿を立て/.test(h) ? 1 : 0;
      m.net = s.inNet;
    },
  },
};
export class BotRunner {
  constructor(sim, name) {
    this.s = sim;
    this.b = BOTS[name];
    this.q = [];
    this.m = { hold: false, x: 0, y: 0, net: false };
  }
  step() {
    const { s, m, q } = this;
    if (s.state !== 'fight') {
      s.input.hold = false;
      return;
    }
    this.b.act(s, m);
    q.push({ t: s.time + this.b.react, ...m });
    while (q.length && q[0].t <= s.time) {
      const c = q.shift();
      s.input.hold = c.hold;
      s.input.rodX = c.hold ? c.x : 0;
      s.input.rodY = c.hold ? c.y : 0;
      if (c.net) s.net();
    }
  }
}
