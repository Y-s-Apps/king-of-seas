// ui.js — HUD・タイトル・釣果・記録帳（DOM/SVG）
import { TARGETS, GEDO, SP, CFG, ZONES, TANA, TOD_LABEL, BITES, todBand, clamp, zoneOf, gedoShare } from './core.js';
import {
  SIZE_NAMES,
  stampsOf,
  sizeRate,
  sizeTier,
  stampCount,
  STAMPS,
  hasCatch,
  howTo,
  fishName,
  about,
  biteNote,
  nextGoal,
} from './record.js';
import { gyotaku, silhouette } from './gyotaku.js';
import { $, html, fixed, setHtml } from './dom.js';
const pol = (r, a) => [110 + r * Math.cos(a), 110 + r * Math.sin(a)];
const A0 = Math.PI * 0.86,
  A1 = Math.PI * 2.14,
  SC = 1.12; // ゲージ角度と上限
const arc = (r, a, b) => {
  const [x0, y0] = pol(r, a),
    [x1, y1] = pol(r, b);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const ang = (v) => A0 + (A1 - A0) * clamp(v / SC, 0, 1);
// 大きさの判。got=押した判のビット、hit=いま押した判、rev=取り返した回数
const seals = (got, hit = [], rev = 0) =>
  html`<div
    class="seals"
    role="img"
    aria-label="大きさの判: ${SIZE_NAMES.filter((n, i) => got & (1 << i)).join('、') || 'まだない'}"
  >
    ${SIZE_NAMES.map((n, i) => html`<i class="${got & (1 << i) ? 'got' : ''}${hit.includes(i) ? ' hit' : ''}">${n[0]}</i>`)}${rev ? html`<i class="got rev">返</i>` : ''}
  </div>`;
// 負けた時の助言。理由の文に含まれる言葉で選ぶ（上から順に見て、最後は必ず当たる）
const CUT_TIPS = [
  ['根', '魚が走る向きと逆へ竿を倒し、根に着く前に頭を向け直す。'],
  ['ヨレ', '糸が出ている間は巻かない。止まってから巻く。'],
  ['全部', '走られ続けないよう、少しドラグを締める。'],
  ['', '赤くなったら指を離し、糸を送ってしのぐ。'],
];
const OFF_TIPS = [
  ['エラ', '浮いてきたら下へ倒して竿を寝かせ、首を振る間は巻かない。'],
  ['口', '小さい魚はドラグを緩め、竿の曲がりで受ける。'],
  ['針穴', '魚と同じ向きへ竿を倒すと、針穴が広がる。'],
  ['足元', '横になった一瞬にすくう。暴れたら逆へ倒す。'],
  ['', '魚が止まったらすぐ巻き、糸を張り続ける。'],
];
const PANELS = ['title', 'top', 'tana', 'back', 'fight', 'netB', 'result']; // 出ていない間は、指でもキーボードでも読み上げでも触れないようにする部品
export class UI {
  constructor(app) {
    this.app = app;
    this.el = {};
    [
      'title',
      'top',
      'clock',
      'tana',
      'pad',
      'gauge',
      'drag',
      'dragK',
      'dragV',
      'netB',
      'msg',
      'sub',
      'hint',
      'dist',
      'distN',
      'distS',
      'result',
      'book',
      'bookL',
      'finger',
      'reel',
      'scrim',
      'back',
      'castM',
      'goalS',
      'snd',
      'sndT',
      'menu',
      'menuA',
      'menuQ',
      'fight',
      'lineB',
      'envT',
      'stage',
      'kn',
      'fm',
      'tg',
      'padT',
      'netC',
      'handT',
      'bait',
      'baitN',
      'bookT',
      'pause',
    ].forEach((k) => (this.el[k] = $(k)));
    const g = this.el.gauge;
    const R = 98;
    setHtml(
      g,
      html`<circle class="bg" cx="110" cy="110" r="106" /><path class="tr" d="${arc(R, A0, A1)}" /><path
          class="z slack"
          d="${arc(R, ang(0), ang(0.085))}"
        /><path class="z good" d="${arc(R, ang(0.12), ang(0.62))}" /><path
          class="z warn"
          d="${arc(R, ang(0.65), ang(0.88))}"
        /><path class="z bad" d="${arc(R, ang(0.91), ang(1.12))}" /><path
          class="fill"
          id="gf"
          d="${arc(R, A0, A1)}"
          pathLength="1000"
        /><g id="gd"><path d="M110 ${110 - R - 13}l-6 -10h12z" /></g
        ><g id="gn"><line x1="110" y1="${110 - R + 9}" x2="110" y2="${110 - R - 9}" /></g>`,
    );
    this.gf = $('gf');
    this.gd = $('gd');
    this.gn = $('gn');
    this.tgB = this.el.tg.querySelector('.b');
    this.netL = $('netB').querySelector('small');
    this.cache = {};
    this.msgT = 0;
  }
  txt(k, v) {
    if (this.cache[k] !== v) {
      this.cache[k] = v;
      this.el[k].textContent = v;
    }
  }
  cls(k, c, on) {
    const q = k + '.' + c;
    on = !!on;
    if (this.cache[q] !== on) {
      this.cache[q] = on;
      this.el[k].classList.toggle(c, on);
      if (c === 'on' && PANELS.includes(k)) this.live();
    }
  }
  live() {
    const on = (k) => this.el[k].classList.contains('on'),
      cover = on('book') || on('menu'); // 魚拓帳とポーズは全面をおおう。開いている間は、下の部品に触れない
    for (const k of PANELS) this.el[k].inert = cover || !on(k);
    for (const k of ['book', 'menu']) this.el[k].inert = !on(k);
  }
  say(t, sub = '', cls = '', dur = 1.3) {
    const e = this.el.msg;
    e.className = 'show ' + cls;
    const v = this.cache['stage.fightOn'] || ['fight', 'broken', 'hookout', 'caught'].includes(this.app.sim?.state),
      put = (x) => html`${v ? [...x].map((c) => html`<i>${c}</i>`) : x}`; // ファイト中は縦書き（1文字ずつ積む）
    setHtml(e.firstElementChild, put(t));
    setHtml(this.el.sub, put(sub));
    void e.offsetWidth;
    e.classList.add('pop');
    this.msgT = dur;
  }
  frame(g, dt) {
    const s = g.sim,
      st = s.state,
      m = g.mode,
      E = this.el;
    if (this.msgT > 0) {
      this.msgT -= dt;
      if (this.msgT <= 0) E.msg.className = '';
    }
    this.cls('title', 'on', m === 'title');
    const play = m === 'play';
    this.cls('top', 'on', play && !g.showing);
    this.cls('scrim', 'on', play && !g.showing);
    this.cls('fight', 'on', play && st === 'fight');
    this.cls('castM', 'on', play && st === 'ready' && g.pull > 0.02);
    this.goalStrip(g, play && st === 'ready' && g.pull < 0.02 && !g.showing);
    this.cls('back', 'on', play && st === 'drift');
    this.cls('dist', 'on', play && st === 'fight');
    const h = Math.floor(s.tod),
      mi = Math.floor(((s.tod % 1) * 60) / 5) * 5;
    this.txt('clock', `${TOD_LABEL[todBand(s.tod)]} ${h}:${String(mi).padStart(2, '0')}`);
    this.txt('baitN', String(s.bait));
    this.cls('bait', 'low', s.bait <= 3);
    // 投げる前はタナの選択が下に出ているので、風を出す。投げた後はタナ
    this.txt('envT', st === 'ready' ? `風 ${s.wind.s.toFixed(0)}m` : `タナ ${TANA[s.tana].m}m`);
    this.cls('tana', 'on', play && st === 'ready' && g.pull < 0.02 && !g.showing);
    if (this.cache.tn !== s.tana) {
      this.cache.tn = s.tana;
      E.tana.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', +b.dataset.i === s.tana));
    }
    this.cls('stage', 'fightOn', st === 'fight' || st === 'broken' || st === 'hookout' || st === 'caught');
    this.cls('stage', 'left', g.side > 0);
    if (st === 'ready' && g.pull > 0.02) {
      const l = s.landing(g.pull, g.aim),
        d = Math.round(Math.hypot(l.x, l.z)),
        z = zoneOf(d),
        tide = s.inTide(l.x, l.z),
        rv = !!s.rival && ZONES[s.rival.zone] === z,
        out = gedoShare(todBand(s.tod), s.tana, d, tide), // この距離、タナ、時間に外道が来る割合
        gd = !hasCatch(g.rec) ? '' : out >= 0.33 ? '外道が多い' : out <= 0.17 ? '外道は少ない' : '',
        key = [d, tide, rv, gd].join();
      this.cls('castM', 'tide', tide);
      if (this.cache.cm !== key) {
        this.cache.cm = key;
        setHtml(
          E.castM,
          html`${d} m<small
              >${tide ? '潮目に届く' : z.name}${rv ? html`<i class="rv">あの魚がひそむ</i>` : html`<i>${z.sub}</i>`}${gd ? html`<i class="${out > 0.25 ? 'gd' : 'ok'}">${gd}</i>` : ''}</small
            >`,
        );
      }
    }
    if (st === 'fight') {
      const r = clamp(s.ratio || 0, 0, 1.12),
        f = s.fish;
      this.gf.style.strokeDasharray = `${(clamp(r / SC, 0, 1) * 1000).toFixed(0)} 2000`;
      const lvl = r > 0.9 ? 'bad' : r > 0.64 ? 'warn' : r < 0.085 ? 'slack' : 'good';
      if (this.lvl !== lvl) {
        this.lvl = lvl;
        E.gauge.setAttribute('class', lvl);
      }
      const rot = (v) => `rotate(${((ang(v) * 180) / Math.PI - 270).toFixed(1)} 110 110)`;
      this.gd.setAttribute('transform', rot(s.dragLimit() / (CFG.lineStrength * s.lineLeft())));
      this.gn.setAttribute('transform', rot(r));
      this.txt('distN', s.dist ? s.dist.toFixed(1) : '--');
      // 「寄せている」は実際に近づいている時だけ出す
      this.dv =
        (this.dv ?? 0) + ((s.dist - (this.d0 ?? s.dist)) / Math.max(dt, 1e-3) - (this.dv ?? 0)) * Math.min(1, dt * 5);
      this.d0 = s.dist;
      this.stT = (this.stT || 0) - dt;
      const lb = s.spin
        ? '空回り。糸がヨレる'
        : s.slip > 0.4
          ? '糸が出ている'
          : this.dv < -0.25
            ? '寄せている'
            : this.dv > 0.25
              ? '離れていく'
              : '';
      if (
        lb !== this.cache.distS &&
        (this.stT <= 0 || !this.cache.distS || (this.cache.distS === '寄せている' && this.dv > 0))
      ) {
        this.txt('distS', lb);
        this.stT = 0.5;
      }
      this.cls('dist', 'run', s.slip > 0.4 || s.spin);
      // 竿の皿: 魚の引く向き（魚の印）と、倒すべき反対側（帯）
      const p = s.pullDir(f),
        run = Math.hypot(p[0], p[1]) > 0.1,
        md = s.mode(),
        a = (Math.atan2(-p[1], p[0]) * 180) / Math.PI;
      this.cls('pad', 'run', run);
      this.cls('pad', 'ok', s.cq > 0.45);
      this.cls('pad', 'near', s.cov > 0.6);
      this.cls('pad', 'mad', f.act.mad);
      this.cls('pad', 'reel', md === 'reel');
      this.cls('pad', 'hold', s.input.hold);
      if (run) {
        E.fm.setAttribute('transform', `rotate(${a.toFixed(0)}) translate(54 0) rotate(180)`);
        E.tg.setAttribute('transform', `rotate(${(a + 180).toFixed(0)})`);
        this.tgB.style.strokeDasharray = `${(s.land.ph === 'bolt' ? clamp((s.land.fight || 0) / 1.1, 0, 1) : s.turnP) * 100} 200`;
      }
      E.kn.setAttribute('transform', `translate(${(s.input.rodX * 50).toFixed(1)} ${(-s.input.rodY * 50).toFixed(1)})`);
      E.reel.setAttribute('transform', `rotate(${(g.view.reelA * 57.3).toFixed(0)})`);
      this.txt('padT', md === 'give' ? '押して巻く' : md === 'reel' ? '巻いている' : '竿でためる');
      const nw = s.inNet && s.netT < 0;
      this.cls('netB', 'on', nw);
      if (nw) E.netC.style.strokeDashoffset = (540 * clamp(s.land.t / s.land.dur, 0, 1)).toFixed(0);
      if (nw && this.netH !== s.input.hold) {
        this.netH = s.input.hold;
        this.netL.textContent = s.input.hold ? '指を上げて押し直す' : '今だけ';
      }
      const ab = Math.round(s.lineLeft() * 100);
      this.cls('lineB', 'on', ab < 96);
      if (ab < 96) this.txt('lineB', `${s.abrasion >= s.twist ? '根ズレ' : '糸ヨレ'} 強度${ab}%`);
      this.cls('drag', 'act', g.dragP);
    }
    const dk = s.input.drag;
    if (this.cache.dk !== dk) {
      this.cache.dk = dk;
      E.dragK.style.bottom = `${dk * 100}%`;
      E.dragV.textContent = `${s.dragLimit().toFixed(1)}kg`;
      E.drag.setAttribute('aria-valuenow', Math.round(dk * 100));
      E.drag.setAttribute('aria-valuetext', E.dragV.textContent);
    }
    const hint = this.hint(g);
    if (this.cache.hint !== hint) {
      this.cache.hint = hint;
      setHtml(E.hint, hint ? html`<i>${fixed(hint)}</i>` : html``);
      E.hint.classList.toggle('on', !!hint);
    }
    this.cls('finger', 'on', play && st === 'ready' && !g.touch && g.casts < 2 && !g.showing);
    this.txt('handT', g.side > 0 ? '左手で遊ぶ ⇄' : '右手で遊ぶ ⇄');
    if (m === 'title') this.txt('bookT', `魚拓帳 ${stampCount(g.rec)}/${STAMPS}`);
  }
  // 題名の画面へ戻った時: 出しかけの文字を消し、時間帯のボタンを今の時刻に合わせる。戻るボタンを2度押しした指が、題名の画面のボタンに触れないよう少し待つ
  home(tod) {
    this.msgT = 0;
    this.el.msg.className = '';
    for (const b of document.querySelectorAll('#tods button'))
      b.classList.toggle('sel', todBand(+b.dataset.h) === todBand(tod));
    const T = this.el.title;
    T.classList.add('wait');
    setTimeout(() => T.classList.remove('wait'), 400);
  }
  // 投げる前に、次の目標の場所とタナ、逃した魚の居場所を出しておく。引き始めたら距離の板に場所をゆずる
  goalStrip(g, on) {
    const s = g.sim,
      any = on && hasCatch(g.rec),
      rv = any && s.rival;
    this.cls('goalS', 'on', any);
    this.cls('stage', 'goalOn', any);
    if (!any) return;
    const key = [todBand(s.tod), g.casts, g.lastSp, rv ? rv.sp + rv.met + s.meetIn() : ''].join();
    if (this.cache.goal === key) return;
    this.cache.goal = key;
    const n = nextGoal(g.rec, g.lastSp, s.tod),
      E = this.el.goalS;
    E.classList.toggle('rv', !!rv);
    E.firstElementChild.textContent = rv ? `逃した${fishName(g.rec, rv.sp)} ${about(rv.len)}cmを取り返す` : n.t;
    E.lastElementChild.textContent = rv ? `${ZONES[rv.zone].name}。${this.meet(s.meetIn())}` : n.how;
  }
  meet(n) {
    return n > 1 ? `アタリ${n}回のうちに必ず来る` : '次のアタリは必ずあの魚';
  }
  hint(g) {
    const s = g.sim,
      st = s.state;
    if (g.mode !== 'play' || g.showing) return '';
    if (st === 'ready')
      return g.pull > 0.02
        ? g.pull < 0.12
          ? 'もっと下へ引く'
          : '離して投げる'
        : g.casts < 3
          ? '画面を下へ引いて、離すと投げる'
          : '';
    if (st === 'drift') {
      const b = s.bite.phase;
      // 外道のかわし方は、3回かわすまで教える。そのあとは、ウキの動きから自分で見分ける。
      // どちらの時も、外道に「上へはじく」とは出さない（文のとおりにした人が、エサを失わないように）
      const id = s.fish?.sp.id,
        gedo = SP[id]?.gedo,
        teach = !((g.rec.dodge || 0) >= 3);
      if (b === 'bite') {
        if (!gedo) return '<b>上へはじく！</b>';
        const see = BITES[id].tell || (teach ? '沈みきらない' : '沈みきっていない');
        return teach ? `${see}。外道だ。<b>下へはじく</b>` : see;
      }
      if (b === 'nibble') return !teach ? '本命なら待つ。外道なら下へはじく' : gedo ? '外道かも。<b>下へはじいてかわす</b>' : 'まだ待つ。ウキが沈みきるまで';
      if (b === 'empty') return '';
      return g.casts < 5 && b === 'wait' ? 'ウキが沈んだら上へはじく。長押しで誘い' : '';
    }
    if (st === 'fight') return s.coach ? s.coach.html : '';
    return '';
  }
  pause(on) {
    this.cls('pause', 'on', on);
  }
  showMenu() {
    this.askQuit(false);
    this.openMenu(true);
  }
  hideMenu() {
    this.openMenu(false);
  }
  openMenu(on) {
    this.cls('menu', 'on', on);
    this.cls('stage', 'menuOn', on);
    this.live();
  }
  askQuit(on) {
    this.el.menuA.hidden = on;
    this.el.menuQ.hidden = !on;
  }
  // エサが減った時に、残りの数の下へ、減った分を一瞬だけ出す
  bait({ n }) {
    const e = this.el.bait;
    e.dataset.n = `−${n}`;
    e.classList.remove('hit');
    void e.offsetWidth;
    e.classList.add('hit');
  }
  sound(on) {
    this.cls('snd', 'mute', !on);
    this.el.snd.setAttribute('aria-pressed', on);
    this.txt('sndT', on ? 'オン' : 'オフ');
  }
  // 逃した大物が海に残った時の一言。まだ釣ったことのない魚は名前を伏せる
  rivalLine(r, info) {
    if (info.gedo) return html`<p class="old">相手は外道の${SP[r.sp].name}</p>`;
    if (!info.rival) return html`<p class="old">相手は推定 ${about(r.len)}cm 前後</p>`;
    const fresh = info.rival === 'new',
      tired = this.app.rec.rival?.met > 2 ? 'だいぶ' : '前より';
    return html`<p class="rv">
      ${fishName(this.app.rec, r.sp)}
      推定${about(r.len)}cm。<b>${ZONES[r.zone].name}に${fresh ? '残った' : 'まだいる'}</b>${fresh ? '' : html`<br />${tired}疲れていて、竿さばきが効きやすい`}
    </p>`;
  }
  // 決着の画面。r=勝負の結果、info=記録に起きたこと（settle の戻り値）、goal=次の目標
  showResult(r, info, goal) {
    const E = this.el.result,
      won = r.res === 'caught',
      next =
        won && info.gedo
          ? html`<p class="next">
              <b>見分け方</b
              ><span>${biteNote(r.sp)}<small>つつかれたら、下へはじけばかわせる</small></span>
            </p>`
          : this.goalCard(goal, info.rival ? goal.how.split('。')[0] : goal.how);
    E.className = won ? 'on win' : 'on lose';
    setHtml(
      E,
      html`${won ? this.wonView(r, info) : this.lostView(r, info)}${next}${won ? this.statsView(r) : ''}
        <div class="act">
          <button id="home" class="ln">タイトルへ</button><button id="again" class="cta">${r.bait.to ? html`もう一投<small>エサ ${r.bait.to}</small>` : '釣行のまとめ'}</button>
        </div>`,
    );
    $('again').onclick = () => this.app.next();
    $('home').onclick = () => this.app.toTitle();
    this.live();
  }
  goalCard(goal, how) {
    return html`<p class="next">
      <b>次の目標</b><span>${goal.t}<small>${how}</small></span>
    </p>`;
  }
  baitView({ from, to }) {
    return html`<div class="bt${to <= 3 ? ' low' : ''}"><u>エサ</u>${from}<i>→</i><b>${to}</b></div>`;
  }
  // 納竿: エサを使いきった時の、その釣行のまとめ
  showTrip(t, rec, goal) {
    const E = this.el.result,
      by = (a) => Object.entries(a).sort((x, y) => y[1].n - x[1].n),
      fish = by(t.fish),
      bad = by(t.gedo),
      up = t.kg > t.was;
    E.className = 'on trip';
    setHtml(
      E,
      html`<h2>納竿</h2>
        <p class="why">エサを使いきった。この釣行の釣果</p>
        <div class="sz">
          <div><b>${t.n}</b><u>匹</u></div>
          <div><b>${t.kg.toFixed(2)}</b><u>kg</u></div>
        </div>
        <p class="${up ? 'new' : 'old'}">
          ${up ? (t.was ? `いちばん重い釣行。前の記録 ${t.was.toFixed(2)}kg` : 'いちばん重い釣行として記録した') : t.was ? `いちばん重い釣行 ${t.was.toFixed(2)}kg` : '狙う魚は釣れなかった'}
        </p>
        ${fish.length ? html`<ul class="tl">${fish.map(([id, q]) => html`<li>${SP[id].name}<b>${q.n}</b><i>${q.len.toFixed(1)}cm</i></li>`)}</ul>` : ''}
        ${t.bad ? html`<p class="gd">外道に取られたエサ ${t.bad}つ${bad.length ? html`<small>${bad.map(([id, q]) => `${SP[id].name}${q.n}`).join('、')}</small>` : ''}</p>` : ''}
        ${this.goalCard(goal, goal.how)}
        <div class="act">
          <button id="home" class="ln">タイトルへ</button><button id="again" class="cta">もう一度出る</button>
        </div>`,
    );
    $('again').onclick = () => this.app.restart();
    $('home').onclick = () => this.app.toTitle();
    this.live();
  }
  wonView(r, info) {
    if (info.gedo)
      return html`<div class="nm${SP[r.sp].name.length > 4 ? ' long' : ''}">
          <span class="rk bad">外道</span>
          <h2>${SP[r.sp].name}</h2>
          <i>${SP[r.sp].kana}</i>
        </div>
        ${this.sizeView(r)}
        <div class="hd">
          <p class="why gd">${SP[r.sp].why}</p>
          ${this.baitView(r.bait)}
        </div>`;
    const sp = SP[r.sp],
      news = info.revenge
        ? `${info.revenge}度目で取り返した${info.isNew && !info.first ? '。自己記録更新' : ''}`
        : info.first
          ? '初めて釣った魚'
          : info.isNew
            ? `自己記録更新 ＋${(r.len - info.prev).toFixed(1)}cm`
            : info.stamps.length
              ? `${SIZE_NAMES[info.stamps[0]]}の判を押した`
              : '';
    return html`<div class="nm">
        <span class="rk">${SIZE_NAMES[sizeTier(sp, r.len)]}</span>
        <h2>${sp.name}</h2>
        <i>${sp.kana}</i>
      </div>
      ${this.sizeView(r)}
      <div class="rw">
        ${news ? html`<p class="new">${news}</p>` : html`<p class="old">自己記録 ${info.best.toFixed(1)}cm</p>`}${seals(stampsOf(sp, this.app.rec[r.sp]), info.stamps)}
      </div>`;
  }
  sizeView(r) {
    return html`<div class="sz">
      <div><b>${r.len.toFixed(1)}</b><u>cm</u></div>
      <div><b>${r.kg.toFixed(2)}</b><u>kg</u></div>
    </div>`;
  }
  statsView(r) {
    const last = r.jumps ? html`${r.sp === 'suzuki' ? 'エラ洗い' : '跳ねた数'} <b>${r.jumps}回</b>` : html`走り <b>${Math.max(0, r.maxRun).toFixed(0)}m</b>`;
    return html`<p class="st">
      <span>やりとり <b>${Math.round(r.fightT)}秒</b></span
      ><span>最大張力 <b>${r.maxT.toFixed(1)}kg</b></span
      ><span>${last}</span>
    </p>`;
  }
  lostView(r, info) {
    const cut = r.res === 'broken',
      tip = (cut ? CUT_TIPS : OFF_TIPS).find(([word]) => r.why.includes(word))[1];
    return html`<h2>${cut ? 'ラインブレイク' : 'バラシ'}</h2>
      <div class="hd">
        <div>
          <p class="why">${r.why}</p>
          <p class="note">${tip}</p>
        </div>
        ${this.baitView(r.bait)}
      </div>
      ${this.rivalLine(r, info)}`;
  }
  hideResult() {
    this.el.result.className = '';
    this.live();
  }
  // 魚拓帳: 釣った魚は墨の写しと大きさの判、まだの魚は狙い方
  showBook(rec) {
    const B = this.el.book,
      rv = rec.rival,
      met = GEDO.filter((s) => rec[s.id]); // 外道は、釣ってしまったものだけを載せる
    setHtml(B.querySelector('h2'), html`魚拓帳<small>${stampCount(rec)}<u>/${STAMPS}</u></small>`);
    setHtml(
      this.el.bookL,
      html`${
        rv && !rec[rv.sp]
          ? html`<li class="rvl">
              ${ZONES[rv.zone].name}に、逃した${fishName(rec, rv.sp)}
              推定${about(rv.len)}cmが${rv.met > 1 ? 'まだ' : ''}ひそむ
            </li>`
          : ''
      }${TARGETS.map((s) => this.bookRow(s, rec[s.id], rv))}${
        met.length ? html`<li class="gdh">外道<small>釣ってしまうと、エサが2〜3つ減る</small></li>` : ''
      }${met.map((s) => this.gedoRow(s, rec[s.id]))}`,
    );
    const V = this.app.view;
    for (const s of [...TARGETS, ...met])
      this.el.bookL
        .querySelector(`[data-id="${s.id}"]`)
        .append(rec[s.id] ? gyotaku(s.id, sizeRate(s, rec[s.id].len), V) : silhouette(s.id, V));
    this.el.bookL.scrollTop = 0;
    B.classList.add('on');
    this.live();
  }
  bookRow(s, r, rv) {
    if (!r)
      return html`<li class="un">
        <div class="gy" data-id="${s.id}"></div>
        <div>
          <h3>？？？</h3>
          ${seals(0)}
          <p><u>狙い</u>${howTo(s.id)}</p>
        </div>
      </li>`;
    const hides =
      rv?.sp === s.id && html`<p class="rvh">${ZONES[rv.zone].name}に、逃した${about(rv.len)}cmがひそむ</p>`;
    return html`<li class="">
      <div class="gy" data-id="${s.id}"></div>
      <div>
        <h3>
          ${s.name}<span><b>${r.len.toFixed(1)}</b>cm</span>
        </h3>
        ${hides}${seals(stampsOf(s, r), [], r.rev)}<em>${r.n}尾</em>
        <p><u>アタリ</u>${biteNote(s.id)}</p>
      </div>
    </li>`;
  }
  gedoRow(s, r) {
    return html`<li class="gd">
      <div class="gy" data-id="${s.id}"></div>
      <div>
        <h3>
          ${s.name}<span><b>${r.len.toFixed(1)}</b>cm</span>
        </h3>
        <p><u>アタリ</u>${biteNote(s.id)}</p>
        <p><u>エサ</u>−${s.gedo}<em>${r.n}尾</em></p>
      </div>
    </li>`;
  }
  hideBook() {
    this.el.book.classList.remove('on');
    this.live();
  }
}
