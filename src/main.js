// main.js — 入力・進行・演出の結線
import { Sim, CFG, TOD_RATE, BITES, GEDO, SP, clamp } from './core.js';
import { cleanRec, settle, nextGoal, hasCatch, newTrip, addTrip } from './record.js';
import { View } from './view.js';
import { $ } from './dom.js';
import { UI } from './ui.js';
import { Audio_ } from './audio.js';
// 今の記録が無ければ、前の版の記録を新しい順に引き継ぐ（前の版の記録は書き換えない）
const KEY = 'mouittou.save',
  OLD = ['shiomachi.save', 'shiomachi.v2', 'shiomachi.v1'];
const FRAME_OK = 0.0225, // 1コマがこの秒数を超え続けたら、描く細かさを下げる
  Q_MAX = 0.8,
  Q_MIN = 0.4;

export class Game {
  constructor() {
    this.stage = $('stage');
    this.sim = new Sim({ seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, tod: 5.45, todRate: 0 }); // 題名の画面では時刻を止め、選んだ時間帯から始める
    this.view = new View($('gl'), () => this.fail('画面の描画が止まりました。'));
    this.audio = new Audio_();
    this.mode = 'title';
    this.pull = 0;
    this.aim = 0;
    this.touch = null;
    this.casts = 0;
    this.slow = 1;
    this.slowT = 0;
    this.acc = 0;
    this.stored = true; // この端末に記録を保存できているか
    this.rec = this.load();
    this.ui = new UI(this);
    this.endT = 0;
    this.emptyT = 0; // エサが尽きてから、納竿の画面までの間
    this.trip = newTrip(this.rec);
    this.tripEnd = false; // 納竿の画面を出しているか
    this.turn = matchMedia('(orientation:landscape) and (max-height:500px)');
    this.keys = {};
    this.cap = FRAME_OK;
    this.fails = 0;
    this.setSide(this.rec.left ? 1 : -1);
    this.sim.rival = this.rec.rival || null;
    this.bindTouch();
    this.bindButtons();
    this.bindPage();
    this.bindKeys();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.view.update(this, 1 / 60, 1 / 60);
  }
  // ---- 記録 ----
  load() {
    let any = null;
    for (const k of [KEY, ...OLD]) {
      try {
        const o = cleanRec(JSON.parse(localStorage.getItem(k)));
        if (o && hasCatch(o)) return any?.left ? { ...o, left: true } : o;
        any ||= o; // 魚が1匹もいない記録しか無ければ、前の版の記録も見る
      } catch {
        /* 読めない記録は飛ばして次を見る */
      }
    }
    return any || {};
  }
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.rec));
      this.stored = true;
    } catch {
      this.stored = false; // 保存できない環境（プライベートブラウズなど）では、開いている間だけ覚えておく
    }
  }
  // 別のタブで釣った分を読み直す。古い記録で上書きして消してしまわないため
  sync() {
    try {
      if (!this.stored) return;
      const o = cleanRec(JSON.parse(localStorage.getItem(KEY)));
      if (!o) return;
      this.rec = o;
      this.sim.rival = o.rival || null;
    } catch {
      /* 読めない時は、手元の記録のまま続ける */
    }
  }
  get showing() {
    return !!this.view.result || this.tripEnd;
  }
  // 新しいエサを持って、釣行を始める
  startTrip() {
    this.trip = newTrip(this.rec);
    this.tripEnd = false;
    this.emptyT = 0;
    this.sim.bait = CFG.bait;
  }
  endTrip() {
    this.again();
    this.tripEnd = true;
    this.ui.showTrip(this.trip, this.rec, nextGoal(this.rec, this.lastSp, this.sim.tod));
  }
  // 決着の画面の「もう一投」。エサが尽きていたら、釣行のまとめへ
  next() {
    if (this.sim.bait) this.again();
    else this.endTrip();
  }
  // 納竿の画面の「もう一度出る」
  restart() {
    this.again();
    this.startTrip();
    this.ui.say('磯に立つ', '', '', 1.4);
  }
  setSide(s) {
    this.side = s;
    this.view.setSide(s);
  }
  resize() {
    const r = this.stage.getBoundingClientRect();
    this.W = r.width;
    this.H = r.height;
    this.view.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 2));
  }
  buzz(p) {
    try {
      navigator.vibrate && navigator.vibrate(p);
    } catch {
      /* 非対応 */
    }
  }
  // ---- 入力 ----
  bindTouch() {
    const S = this.stage;
    const pos = (e) => {
      const r = S.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const capture = (e) => {
      try {
        S.setPointerCapture(e.pointerId);
      } catch {
        /* もう離れている指 */
      }
    };
    S.addEventListener('pointerdown', (e) => {
      this.audio.start();
      if (e.target.closest('button,#book,#result,#menu')) return; // 部品や帳面を触っても、止めてある勝負は動き出さない
      if (this.paused) this.unpause();
      if (this.mode !== 'play' || this.showing) return;
      const [x, y] = pos(e),
        s = this.sim;
      if (e.target.closest('#drag') && s.state === 'fight') {
        this.dragP = { id: e.pointerId, y, v: s.input.drag };
        capture(e);
        return;
      }
      if (this.touch) return;
      this.touch = { id: e.pointerId, x, y, h: [[s.time, x, y]], done: false };
      capture(e);
      if (s.state === 'fight') s.input.hold = true;
    });
    S.addEventListener('pointermove', (e) => {
      const [x, y] = pos(e),
        t = this.touch,
        st = this.sim.state;
      if (e.pointerId === this.dragP?.id) this.setDrag(this.dragP.v + (this.dragP.y - y) / 170);
      else if (!t || e.pointerId !== t.id) return;
      else if (st === 'ready' && !t.done) {
        this.pull = clamp((y - t.y - 8) / 150, 0, 1);
        this.aim = clamp((x - t.x) / 110, -1, 1);
      } else if (st === 'drift') this.moveDrift(t, x, y);
      else if (st === 'fight') this.moveFight(t, x, y);
    });
    const up = (e) => {
      if (e.pointerId === this.dragP?.id) {
        this.dragP = null;
        return;
      }
      const t = this.touch;
      if (!t || e.pointerId !== t.id) return;
      this.touch = this.slide = null;
      if (this.sim.state === 'ready' && !t.done) {
        if (this.pull > 0.1 && e.type !== 'pointercancel') this.cast();
        else this.pull = 0;
      }
      this.letGo();
    };
    S.addEventListener('pointerup', up);
    S.addEventListener('pointercancel', up);
  }
  // アワセ: 上へはじいた量を、直近0.24秒の動きで見る。誘いの長押しで親指がゆっくりずれた分は数えない
  // アタリが出てからは、出た時の指の位置から数える（ゆっくり上げる人も間に合うように）
  moveDrift(t, x, y) {
    const s = this.sim,
      now = s.time,
      b = s.bite,
      bite = b.phase === 'bite',
      span = bite ? Math.max(0.24, b.t) : 0.24;
    t.h.push([now, x, y]);
    while (t.h.length > 1 && now - t.h[1][0] > span) t.h.shift();
    const up = Math.max(...t.h.map((q) => q[2])) - y;
    if (t.done) return;
    if (up > (bite ? 24 : 44)) {
      t.done = true;
      this.strike();
    } else if (y - Math.min(...t.h.filter((q) => now - q[0] <= 0.24).map((q) => q[2])) > 40) t.done = s.pullAway(); // 下へはじく＝かわす。親指を置いて待つだけでは起きない
  }
  moveFight(t, x, y) {
    const inp = this.sim.input,
      D = $('drag').getBoundingClientRect(),
      G = this.stage.getBoundingClientRect(),
      dl = D.left - G.left,
      dt = D.top - G.top;
    // 押したままつまみまで滑らせると、指を離さずドラグを動かせる。その間、竿は今の構えのまま
    if (this.slide) {
      if (this.side < 0 ? x < dl - 16 : x > dl + D.width + 16) {
        this.slide = null;
        t.x = x;
        t.y = y;
      } else {
        this.setDrag(this.slide.v + (this.slide.y - y) / 150);
        return;
      }
    } else if (x > dl + 4 && x < dl + D.width + 20 && y > dt - 10) {
      this.slide = { y, v: inp.drag };
      inp.rodX = 0;
      inp.rodY = 0.4;
      this.buzz(8);
      return;
    }
    // 支点は指についてくる（遠くまで滑らせても、少し戻せば真ん中に戻る）
    const dx = x - t.x,
      dy = y - t.y,
      R = 66,
      m = Math.hypot(dx, dy);
    if (m > R) {
      t.x += dx * (1 - R / m);
      t.y += dy * (1 - R / m);
    }
    const k = m > 12 ? Math.min(1, (m - 12) / 44) / m : 0;
    inp.rodX = dx * k;
    inp.rodY = -dy * k;
  }
  bindButtons() {
    const tods = document.querySelectorAll('#tods button');
    $('go').onclick = () => {
      this.audio.start();
      this.mode = 'play';
      this.sim.todRate = TOD_RATE;
      this.startTrip();
      this.ui.say('磯に立つ', hasCatch(this.rec) ? '' : 'まずは一投', '', 1.6); // 記録があれば、次の目標は上の札に出る
    };
    for (const b of tods)
      b.onclick = () => {
        this.audio.start();
        this.sim.tod = +b.dataset.h;
        tods.forEach((q) => q.classList.toggle('sel', q === b));
      };
    $('bookB').onclick = $('bookT').onclick = () => this.openBook();
    $('bookX').onclick = () => this.closeBook();
    $('menuB').onclick = () => this.openMenu();
    $('resume').onclick = $('stay').onclick = () => this.closeMenu();
    $('quit').onclick = () => (this.sim.state === 'fight' ? this.ui.askQuit(true) : this.toTitle());
    $('leave').onclick = () => this.toTitle();
    $('snd').onclick = () => {
      this.audio.start();
      this.ui.sound(this.audio.toggle());
    };
    for (const b of $('tana').querySelectorAll('button'))
      b.onclick = () => {
        if (this.sim.state !== 'ready') return;
        this.sim.tana = +b.dataset.i;
        this.audio.tick(0.05, 1500);
      };
    $('handT').onclick = () => {
      this.setSide(-this.side);
      this.rec.left = this.side > 0;
      this.save();
    };
    $('back').onclick = () => this.sim.retrieve();
    $('netB').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.audio.start();
      if (this.paused) this.unpause();
      if (this.sim.net()) this.audio.net();
    });
    $('errB').onclick = () => location.reload();
  }
  bindPage() {
    // iPhoneは、指を離した時でないと音を起こせない
    for (const t of ['pointerup', 'touchend', 'click'])
      addEventListener(t, () => this.audio.start(), { capture: true, passive: true });
    // 指でのスクロール、引っぱって更新、拡大、長押しメニューを止める。魚拓帳だけは、はみ出している時に縦へ送れる
    const stop = (e) => e.cancelable && e.preventDefault();
    document.addEventListener(
      'touchmove',
      (e) => {
        const L = e.touches.length === 1 && e.target.closest?.('#bookL');
        if (!L || L.scrollHeight <= L.clientHeight) stop(e);
      },
      { passive: false },
    );
    for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart', 'dragstart'])
      document.addEventListener(t, stop, { passive: false });
    // アプリ切り替え、画面ロック、別タブ: 隠れたら音もゲームも止める。スマホでいちばん確実に届くのは visibilitychange、念のため pagehide と freeze も見る
    document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
    addEventListener('pagehide', () => this.sleep());
    document.addEventListener('freeze', () => this.sleep());
    addEventListener('pageshow', () => {
      if (!document.hidden) this.wake();
    });
    this.turn.addEventListener('change', (e) => e.matches && this.interrupt()); // 横向きにした時も、やりとりは「押して再開」から
    addEventListener('storage', (e) => e.key === KEY && this.sync());
  }
  // PC: スペース=投げる/アワセ/巻く, 矢印=竿（待っている間の↓は誘い、つつかれたら↓でかわす）, W/S=ドラグ, N=タモ, Esc=ポーズ／閉じる
  bindKeys() {
    // マウスで押したボタンに選択が残ると、次のスペースやEnterでもう一度押されてしまう
    addEventListener('click', (e) => e.detail && document.activeElement?.blur());
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) {
        if (this.booking) this.closeBook();
        else if (this.menu) this.closeMenu();
        else if (this.openMenu()) $('resume').focus(); // キーで開いた人は、そのままEnterで選べる
      }
      if (this.booking || this.menu) return;
      const space = e.code === 'Space';
      if (document.activeElement?.closest('button') && (space || e.code === 'Enter')) return; // キーで選んだボタンは、ふつうに押せる
      if (space && this.mode === 'play') e.preventDefault();
      if (this.paused && space) {
        this.audio.start();
        this.unpause();
      }
      if (e.repeat || this.mode !== 'play' || this.showing) return;
      this.keys[e.code] = 1;
      if (space && this.sim.state === 'drift') this.strike();
      if (e.code === 'ArrowDown' && this.sim.pullAway()) this.keys.ArrowDown = 0;
      if (e.code === 'KeyN' && this.sim.net()) this.audio.net();
    });
    addEventListener('keyup', (e) => {
      const had = this.keys[e.code];
      this.keys[e.code] = 0;
      if (e.code === 'Space' && had && this.sim.state === 'ready' && this.pull > 0.1) this.cast();
      if (this.sim.state === 'fight' && !this.touch) this.sim.input.hold = false;
    });
    addEventListener('blur', () => {
      this.keys = {}; // 押したまま別の窓へ移ると、離した合図が届かない
      if (!this.touch) this.pull = 0;
    });
  }
  keyInput(dt) {
    const k = this.keys,
      s = this.sim;
    if (this.touch) return;
    if (s.state === 'ready') {
      if (k.Space) this.pull = clamp(this.pull + dt * 0.7, 0, 1);
      if (k.ArrowLeft) this.aim = clamp(this.aim - dt, -1, 1);
      if (k.ArrowRight) this.aim = clamp(this.aim + dt, -1, 1);
    }
    if (s.state === 'fight' && Object.values(k).some(Boolean)) {
      s.input.hold = !!k.Space;
      s.input.rodX = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
      s.input.rodY = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0);
      if (s.input.rodX || s.input.rodY) s.input.hold = true;
      if (k.KeyW) this.setDrag(s.input.drag + dt * 0.5);
      if (k.KeyS) this.setDrag(s.input.drag - dt * 0.5);
      this.kb = true;
    } else if (this.kb) {
      this.kb = false;
      s.input.hold = false;
      s.input.rodX = s.input.rodY = 0;
    }
  }
  // ウキを見ている間の長押しは「誘い」。1回の長押しで少しだけ巻いて止まるので、親指を置いたまま待っても仕掛けは寄ってこない。
  // 魚が来てからは巻かない（つつきを見て親指を構えた人の本命を逃がさないように）
  windIn(dt) {
    const s = this.sim,
      t = this.touch;
    if (s.state === 'drift') {
      this.wind = true;
      const wait = s.bite.phase === 'wait';
      this.keyL = this.keys.ArrowDown ? this.keyL || {} : null;
      const q = t || this.keyL;
      if (q && wait) q.held = (q.held || 0) + dt;
      s.input.hold = wait && !!q && !q.done && q.held > 0.15 && q.held < 0.8;
    } else if (this.wind) {
      this.wind = false;
      if (s.state === 'fight') return;
      s.input.hold = false; // 巻ききって回収になった。押したままの指で、次を投げてしまわないようにする
      if (t) t.done = true;
    }
  }
  // ---- 中断と復帰 ----
  letGo() {
    const i = this.sim.input;
    i.hold = false;
    i.rodX = i.rodY = 0;
  }
  // 遊んでいる途中で手が離れる時。戻った瞬間に魚を失わないよう、やりとりは「押して再開」、アタリは少し置いて最初からやり直す
  interrupt() {
    const s = this.sim;
    this.touch = this.dragP = this.slide = null;
    this.keys = {};
    this.pull = 0;
    this.letGo();
    if (s.state === 'fight') this.pause();
    else if (s.state === 'drift' && s.bite.phase === 'bite') s.rebite();
    this.audio.hush();
  }
  sleep() {
    if (this.asleep) return;
    this.asleep = true;
    this.interrupt();
    this.audio.sleep();
  }
  wake() {
    if (!this.asleep || this.dead) return;
    this.asleep = false;
    this.sync();
    this.audio.wake();
  }
  pause() {
    this.paused = true;
    this.ui.pause(true);
  }
  unpause() {
    this.paused = false;
    this.ui.pause(false);
  }
  openBook() {
    this.booking = true; // 帳面を開いている間は、海も魚も待っている
    this.interrupt();
    this.ui.showBook(this.rec);
  }
  closeBook() {
    this.booking = false;
    this.ui.hideBook();
  }
  // ポーズ。開いている間は、魚拓帳と同じく海も魚も待っている。波の音は残し、音の入切をその場で確かめられるようにする
  openMenu() {
    if (this.mode !== 'play' || this.booking || this.menu || this.showing) return false;
    this.menu = true;
    this.interrupt();
    this.ui.showMenu();
    return true;
  }
  // やりとり中だったら、閉じても「押して再開」で待つ。ボタンから指を戻す間に、糸がゆるんで魚を失わないため
  closeMenu() {
    this.menu = false;
    this.ui.hideMenu();
  }
  // 題名の画面へ戻る。やりとり中の魚は、負けにも記録にも数えない。時刻は今のまま止め、時間帯を選び直せるようにする
  toTitle() {
    this.closeMenu();
    this.unpause();
    this.again();
    this.tripEnd = false;
    this.emptyT = 0;
    this.letGo();
    this.slowT = 0;
    this.mode = 'title';
    this.sim.todRate = 0;
    this.ui.home(this.sim.tod);
  }
  // 続けられない不具合。黙って固まらず、理由と読み込み直すボタンを出す
  fail(msg) {
    if (this.dead) return;
    this.dead = true;
    this.audio.sleep();
    showError(msg + (this.stored ? 'これまでの釣果は残っています。' : ''));
  }
  setDrag(v) {
    const o = this.sim.input.drag;
    this.sim.input.drag = clamp(v, 0, 1);
    if (Math.floor(o * 24) !== Math.floor(this.sim.input.drag * 24)) {
      this.audio.tick(0.05, 2100);
      this.buzz(6);
    }
  }
  cast() {
    this.sim.gentle = !hasCatch(this.rec); // 最初の1匹は、小ぶりで素直な魚
    if (this.sim.cast(this.pull, this.aim)) {
      this.casts++;
      this.audio.cast();
      this.buzz(12);
    }
    this.pull = 0;
  }
  strike() {
    this.view.strikeA = 1;
    const q = this.sim.strike();
    if (q === 'empty' || q === 'early') this.audio.noise(600, 2600, 0.14, 0.16, 1.6);
  }
  again() {
    this.endT = 0;
    this.ui.hideResult();
    this.view.result = null;
    this.view.drip = [];
    this.sim.toReady();
    this.pull = 0;
    this.aim = 0;
    this.sim.input.hold = false;
    this.view.cam.focus = [0, 0, 20];
  }
  stop(k, t) {
    this.slow = k;
    this.slowT = t;
  }
  // ---- イベント → 演出 ----
  on(e) {
    const v = this.view,
      a = this.audio,
      u = this.ui,
      s = this.sim;
    switch (e.type) {
      case 'splash':
        v.splash(e.x, e.z, e.k);
        a.splash(e.k);
        if (e.kind === 'fish') {
          v.cam.trauma = Math.min(1, v.cam.trauma + 0.25 * e.k);
          this.buzz(20);
        }
        break;
      case 'shake':
        v.shake(e, s.fish);
        a.noise(3200, 900, 0.1, 0.13, 0.7);
        this.buzz(18);
        break;
      case 'turned':
        if (e.mad) u.say('向いた', '怒ったぶん大きく弱った', 'small why', 1.3);
        else u.say('向いた', '', 'small', 0.8);
        a.tick(0.06, 900);
        this.buzz([14, 24, 14]);
        v.cam.kick = Math.max(v.cam.kick, 0.35);
        if (s.fish.y > -3) v.ring(s.fish.x, s.fish.z, 0.5);
        break;
      case 'fury':
        if (!this.furyN++) u.say('本気になった', '先に読まれて怒った', 'bad why', 1.6);
        a.fury(e.k);
        v.fury = 1;
        v.cam.trauma = Math.min(1, v.cam.trauma + 0.22 * e.k);
        this.buzz([30, 20, 60]);
        break; // 先に読んだから暴れた、と分かるように
      case 'flip':
        u.say('切り返し', '', 'small', 0.8);
        this.buzz(35);
        break;
      case 'landing':
        u.say('浮いた', '', 'small', 1);
        break;
      case 'window':
        a.tone(660, 880, 0.12, 0.12, 'triangle');
        this.buzz([20, 20, 40]);
        break;
      case 'bolt':
        u.say('暴れた', '', 'bad', 0.9);
        v.splash(e.x, e.z, 0.55);
        a.splash(0.7);
        v.cam.trauma = Math.min(1, v.cam.trauma + 0.3);
        this.buzz(40);
        break;
      case 'net':
        v.splash(CFG.net.x, CFG.net.z, 0.22);
        break;
      case 'lure':
        u.say('誘い', '', 'small', 0.6);
        break;
      case 'nibble':
        v.ring(e.x, e.z, e.amp || 0.32);
        a.nib(e.hz);
        this.buzz(10);
        break;
      case 'bite':
        if (BITES[e.sp].half) {
          // 沈みきらない外道のアタリは、手ごたえも軽い
          v.ring(e.x, e.z, 0.4);
          a.nib(BITES[e.sp].hz);
          this.buzz([12, 40, 12]);
          break;
        }
        v.ring(e.x, e.z, 0.8);
        v.ring(e.x, e.z, 0.5, 0.2);
        a.bite();
        this.buzz([30, 30, 50]);
        v.cam.kick = 0.5;
        break;
      case 'stolen':
        u.say('エサを取られた', e.gedo ? '外道のしわざ。下へはじけばかわせた' : 'アワセが遅い', 'small', 1.7);
        break;
      case 'early':
        u.say('早アワセ', 'エサが外れた。ウキが沈みきるまで待つ', 'small', 1.6);
        break;
      case 'approach':
        // 初めて外道が寄ってきた時に、言葉の意味と、釣るとどうなるかを先に伝える
        if (SP[e.sp].gedo && !this.told && !this.rec.dodge && !GEDO.some((q) => this.rec[q.id])) {
          this.told = true;
          u.say('外道が来た', 'げどう。狙っていない魚で、エサを多く取る', 'small', 3.4);
        }
        break;
      case 'dodge':
        u.say('かわした', '外道にエサを取られずに済んだ', 'small', 1.4);
        this.rec.dodge = (this.rec.dodge || 0) + 1;
        this.save();
        a.tone(520, 780, 0.1, 0.08, 'triangle');
        this.buzz([10, 20, 24]);
        break;
      case 'spook':
        u.say('魚が離れた', e.free ? '本命だった' : '本命だった。エサも取られた', 'small', 1.7);
        break;
      case 'bait':
        u.bait(e);
        break;
      case 'nobait':
        u.say('エサ切れ', '', 'bad', 2);
        this.emptyT = 2;
        break;
      case 'hook': {
        const k = clamp(e.kg / 5, 0.15, 1);
        u.say(
          e.rematch ? 'あの時の魚だ' : e.q === 'perfect' ? '会心のアワセ' : '乗った！',
          '',
          'hit',
          e.rematch ? 1.8 : 1.1,
        );
        a.hook(k);
        this.buzz([60, 20, 40]);
        this.stop(0.04, 0.09 + 0.15 * k);
        v.cam.trauma = 0.45 + 0.45 * k;
        v.cam.kick = 1;
        v.white = 0.1 + 0.12 * k;
        v.splash(s.rig.x + s.rig.ox, s.rig.z + s.rig.oz, 0.35 + 0.4 * k);
        this.furyN = 0;
        if (this.touch) {
          this.touch.x = this.touch.h?.at(-1)?.[1] ?? this.touch.x;
          this.touch.y = this.touch.h?.at(-1)?.[2] ?? this.touch.y;
          s.input.hold = true;
        }
        break;
      }
      case 'act':
        if (e.act === 'dash' || e.act === 'dive') this.buzz(25);
        break;
      case 'jump':
        u.say(s.fish.sp.id === 'suzuki' ? 'エラ洗い' : '跳んだ', '', 'hit', 0.9);
        this.stop(0.42, 0.55);
        break;
      case 'suppress':
        u.say('抑え込んだ', '', 'small', 0.9);
        break;
      case 'lastrun':
        u.say('最後の突っ込み', '', 'hit', 1.1);
        v.cam.trauma = 0.5;
        this.buzz(50);
        break;
      case 'reef':
        u.say('根ズレ', '', 'bad', 0.9);
        this.buzz([15, 15, 15]);
        break;
      case 'broken':
        a.snap();
        this.stop(0.12, 0.35);
        v.cam.trauma = 1;
        v.white = 0.25;
        this.buzz([90]);
        this.endT = 1.7;
        this.settle();
        break;
      case 'hookout':
        a.lose();
        v.cam.trauma = 0.5;
        this.stop(0.35, 0.4);
        this.endT = 1.7;
        this.settle();
        break;
      case 'caught':
        v.splash(CFG.net.x, CFG.net.z, 0.4);
        a.splash(0.9);
        this.endT = 1.25;
        this.settle();
        this.buzz([40, 40, 80]);
        break;
    }
  }
  // 決着した瞬間に記録する。結果の画面が出る前に閉じても、釣った魚は消えない
  settle() {
    const r = this.sim.result,
      info = settle(this.rec, r);
    addTrip(this.trip, this.rec, r);
    this.save();
    this.sim.rival = this.rec.rival || null;
    if (info.rival || info.revenge) this.sim.missed = 0;
    this.lastSp = r.sp;
    this.done = { r, info };
  }
  finish() {
    const { r, info } = this.done;
    if (r.res === 'caught') {
      this.view.result = r;
      this.view.resT = 0;
      this.view.white = 0.5;
      if (info.gedo) this.audio.lose();
      else this.audio.win(r.kg > 3);
      if (info.stamps.length) this.audio.stamp(0.95);
    }
    this.ui.showResult(r, info, nextGoal(this.rec, r.sp, r.tod));
  }
  // ---- 1フレーム ----
  tick(rdt) {
    rdt = Math.min(rdt, 0.05);
    this.sim.aiming = this.pull > 0.02;
    let k = 1;
    if (this.slowT > 0) {
      this.slowT -= rdt;
      k = this.slow;
    }
    const dt = rdt * k;
    this.keyInput(rdt);
    this.windIn(rdt);
    this.acc += dt;
    const H = 1 / 120;
    while (this.acc >= H) {
      this.acc -= H;
      this.sim.step(H);
    }
    for (const e of this.sim.drain()) this.on(e);
    if (this.endT > 0) {
      this.endT -= rdt;
      if (this.endT <= 0) this.finish();
    }
    if (this.emptyT > 0) {
      this.emptyT -= rdt;
      if (this.emptyT <= 0) this.endTrip();
    }
    this.view.rdt = rdt;
    this.view.update(this, dt, rdt);
    this.ui.frame(this, rdt);
    this.audio.update(this.sim, dt);
  }
  draw() {
    this.view.render(this);
  }
  loop(t) {
    if (this.dead) return;
    requestAnimationFrame((q) => this.loop(q));
    // 横向きの案内を出している間と、中断している間は止める
    if (this.turn.matches || this.paused || this.asleep || this.booking || this.menu) {
      this.last = 0;
      return;
    }
    const d = this.last ? (t - this.last) / 1000 : 1 / 60;
    this.last = t;
    try {
      this.tick(d);
      this.draw();
      this.adapt(d);
      this.fails = 0;
    } catch (e) {
      if (++this.fails < 3) return; // 1コマだけの失敗なら、次のコマで立て直す
      this.fail('ゲームが途中で止まりました。');
      throw e;
    }
  }
  // 重い端末では描く細かさを下げる
  adapt(d) {
    if (d > 0.2) {
      // 1回だけの引っかかりは無視し、続くなら本当に重いとみなす
      this.jam = (this.jam || 0) + 1;
      if (this.jam < 4) return;
      d = 0.2;
    } else this.jam = 0;
    this.fa = (this.fa ?? 0.016) * 0.95 + d * 0.05;
    this.fn = (this.fn || 0) + (d > 0.06 ? 6 : 1);
    if (this.fn < 45) return;
    const q = this.view.quality;
    let to = q;
    if (this.fa > this.cap && q > Q_MIN) {
      if (!this.heavy) this.heavy = { q, fa: this.fa };
      to = Math.max(Q_MIN, q * 0.86);
    } else if (this.fa > this.cap && this.heavy && this.fa > this.heavy.fa * 0.9) {
      // いちばん粗くしても速くならないなら、原因は描く重さではない（省電力モードの30コマ制限など）。元の細かさへ戻し、その速さをふつうとみなす
      to = this.heavy.q;
      this.cap = this.fa * 1.25;
      this.heavy = null;
    } else if (this.fa < 0.0172 && q < Q_MAX && !this.heavy) to = Math.min(Q_MAX, q * 1.06);
    if (to === q) {
      this.fn = 20;
      return;
    }
    this.view.quality = to;
    this.fn = 0;
    this.resize();
  }
}

function showError(msg) {
  $('errT').textContent = msg;
  $('err').hidden = false;
}
// 起動。海と魚の形を作る間（機種によって1秒ほど）は、先に描かれた「準備しています」が見えている
export function boot(start = (g) => requestAnimationFrame((t) => g.loop(t))) {
  try {
    const g = new Game();
    document.body.classList.add('ready');
    start(g);
    return g;
  } catch (e) {
    showError('この端末では表示できませんでした。WebGL2に対応した、新しいブラウザで開いてください。');
    throw e;
  }
}
