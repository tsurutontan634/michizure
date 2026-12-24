// 入力だけを送り合い、2台で同じ盤面を計算する(ロールバック方式)。
//
// 番号の決まり
//   盤面 f … 入力を f 個適用した後の状態
//   入力 i … 盤面 i を i+1 に進めるときに使う入力
//   だから、相手の入力が i まで届いていれば、盤面 i+1 までは「確定」で、もう変わらない。
//
// 世代
//   盤面をまるごと送るたびに世代が1つ進む。速い線の包みには世代の印がついていて、違う世代の包みは捨てる。
//   開始・再接続・途中参加・ズレの修復は、どれも同じ「挨拶 → 片方が盤面を送る」の手順で行う。
import { BTN, EMOTE_SHIFT } from '../core/types.ts';
import type { Fx, Sim, Who } from '../core/types.ts';
import { clone, hashState } from '../core/state.ts';
import { randomId } from './link.ts';
import type { NetLink } from './link.ts';
import { decodePacket, encodePacket, MAX_WORDS } from './packet.ts';
import { FxLog } from './fxlog.ts';
import { diffState, Recorder } from './record.ts';
import type { Recording } from './record.ts';

export interface SessionStatus {
  /** 往復ミリ秒 */
  rtt: number;
  /** 自分の入力が反映されるまでのフレーム数 */
  delay: number;
  /** この1秒ほどで、いちばん深かった巻き戻し(フレーム) */
  rollback: number;
  /** 相手の入力が届かず、進めなかった回数(累計) */
  stalled: number;
  /** 相方の応答がない(切断、タブが裏、読み込み直し中など) */
  away: boolean;
  /** 盤面のズレを直した回数(累計) */
  desyncs: number;
  route: string;
}

export interface Session<W> {
  /** 今の盤面。書き換えない。次の tick までに読む */
  readonly world: W;
  /** 1つ前の盤面。描画の補間に使う。待っている間は world と同じもの */
  readonly prev: W;
  readonly frame: number;
  /** 今の盤面のうち、相手の入力が届く前に先読みで進めた分(フレーム)。この間に起きたことは、まだ変わるかもしれない */
  readonly ahead: number;
  /** 盤面があるか。false の間は world と prev が null */
  readonly ready: boolean;
  /** 60Hz で呼ぶ。通信のときは自分の入力だけ、1台で2人なら (ミチ, ヅレ) */
  tick(...words: number[]): void;
  readonly status: SessionStatus;
  destroy(): void;
}

export interface DesyncInfo {
  /** 照合値が食い違った盤面番号 */
  frame: number;
  /** 食い違った場所(自分 / 相手)。調べられなかったときは空 */
  diff: string[];
  /** 自分の側の記録。replay() で計算し直せる */
  record: Recording<any> | null;
}

export interface RollbackOptions<W> {
  sim: Sim<W>;
  link: NetLink;
  me: Who;
  /** すでに持っている盤面と、その番号。無ければ相手から受け取るか、init で作る */
  world?: W | null;
  frame?: number;
  /** 2人とも盤面を持っていないとき、どちらか片方(ふつうはミチ側)で1回だけ呼ばれる */
  init?: () => W;
  /** 音と粒。1つの出来事につき1回だけ、tick の終わりに呼ばれる */
  fx?: Fx;
  /** 先読みの中で起きても、確かになるまで fx に知らせない出来事(やられた、など、間違いだと困るもの) */
  wait?: (name: string) => boolean;
  onDesync?: (d: DesyncInfo) => void;
  /** 盤面の計算が例外を出した。省くと console.error に1種類1回だけ出す */
  onError?: (e: unknown) => void;

  // ここから下は試験と調査用
  now?: () => number;
  /** 入力の遅延を固定する */
  delay?: number;
  /** 何フレームごとに照合するか */
  hashEvery?: number;
  onHash?: (frame: number, hash: number) => void;
}

/** 相手の入力が届かないまま、予測で先へ進んでよいフレーム数 */
export const MAX_AHEAD = 14;
const FRAME_MS = 1000 / 60;
/** 入力の輪の大きさ(2のべき)。受領待ちの最大(約40)より十分に大きい */
const RING = 128;
const MASK = RING - 1;
/** 盤面の輪の大きさ */
const SAVES = 64;
const EMOTE = 7 << EMOTE_SHIFT;
/** 一瞬だけ立つビット。相手が押し続けているとは予測しない */
const ONCE = BTN.CALL | EMOTE;
const BUTTONS = 0x1ff;
/** 反映できなかった「押した瞬間」を覚えておくティック数。長い停止の後に暴発させない */
const CARRY_TICKS = 9;
const NEVER = 0x7fffffff;

interface Epoch {
  g: number; // 何回目か
  f: number; // 起点の盤面番号
  o: Who; // 送った側
  x: number; // 乱数。別のページが偶然同じ番号になっても混ざらないように
}
/** 同時に送り合っても必ずどちらか1つに決まる順序。進んでいる方、同じならミチ側が勝つ */
function newer(a: Epoch, b: Epoch): boolean {
  return a.g !== b.g ? a.g > b.g : a.f !== b.f ? a.f > b.f : a.o < b.o;
}
const tagOf = (e: Epoch): number => (Math.imul(e.g * 2 + e.o + 1, 0x9e37) ^ e.x) & 0xffff;
const same = (a: Epoch, b: Epoch): boolean => a.g === b.g && a.f === b.f && a.o === b.o && a.x === b.x;

interface Hello {
  k: 'hello';
  /** 同期の相手が作り直されたかを見分ける札 */
  s: string;
  e: Epoch;
  /** 確定した盤面番号。盤面がなければ -1 */
  f: number;
  /** 盤面を作れるか */
  can: boolean;
  /** 返事か(返事には返事をしない) */
  re: boolean;
  /** 照合が食い違った盤面番号。なければ -1 */
  bad: number;
}

interface Saved<W> {
  f: number;
  w: W;
}

export class RollbackSession<W> implements Session<W> {
  world: W;
  prev: W;
  frame = 0;
  ready = false;
  readonly me: Who;
  readonly status: SessionStatus;
  /** 調査用の累計: 計算し直したフレーム数、休んだ回数、余分に進めた回数 */
  readonly totals = { redone: 0, rests: 0, extra: 0 };

  private readonly o: RollbackOptions<W>;
  private readonly now: () => number;
  private readonly every: number;
  /** idle = 盤面なし / sent = 盤面を送って相手の返事待ち / run = 進行中 */
  private phase: 'idle' | 'sent' | 'run' | 'dead' = 'idle';
  private up: boolean;

  // 世代
  private readonly sid = randomId(8);
  private peerSid = '';
  private gen = 0;
  private ep: Epoch;
  private tag = 0;
  private sentAt = 0;
  private helloAt = -1e9;

  // 入力
  private readonly local = new Int32Array(RING);
  private readonly remote = new Int32Array(RING);
  /** 最後の計算で使った相手の入力(予測を含む)。届いた本物と比べる */
  private readonly used = new Int32Array(RING);
  private localTop = -1;
  private remoteTop = -1;
  /** 相手が次に欲しがっている、自分の入力番号 */
  private acked = 0;
  private lastWord = 0;
  private carry = 0;
  private carryAt = 0;
  private ticks = 0;

  // 盤面
  private readonly saved: (Saved<W> | undefined)[] = new Array(SAVES).fill(undefined);
  private oldest = 0;
  /** 照合に使った盤面の、最近の3つ。ズレたときに中身を見比べるので、書き換えない */
  private pins: Saved<W>[] = [];
  /** 予測が外れていた、いちばん古い入力番号 */
  private wrong = NEVER;
  private peak = 0;

  // 時計合わせ
  private rtt = -1;
  private lastTick = 0;
  private heardAt = 0;
  private echoTime = 0;
  private echoAt = -1;
  /** 自分から見て相手より進んでいるフレーム数(片道の遅れを含む)と、相手から見た同じ数 */
  private adv = 0;
  private advKnown = false;
  private peerAdv = 0;
  private restAt = 0;
  private delayVote = 0;
  private stallAvg = 0;

  // 照合
  private nextHash = 0;
  private hashFrame = -1;
  private hashValue = 0;
  private readonly hashF = new Int32Array(SAVES).fill(-1);
  private readonly hashV = new Uint32Array(SAVES);
  private theirFrame = -1;
  private theirHash = 0;
  private badTag = -1;
  private badFrame = -1;
  private fixAt = 0;
  private fixedAt = -1e9;
  private fixRun = 0;

  private readonly fxlog = new FxLog();
  private readonly rec = new Recorder<W>();
  private readonly errors = new Set<string>();

  constructor(o: RollbackOptions<W>) {
    this.o = o;
    this.me = o.me;
    this.now = o.now ?? (() => performance.now());
    this.every = o.hashEvery ?? 30;
    this.ep = { g: 0, f: o.frame ?? 0, o: o.me, x: Math.floor(Math.random() * 65536) };
    this.world = this.prev = (o.world ?? null) as W;
    this.up = o.link.state === 'open';
    this.status = { rtt: 0, delay: o.delay ?? delayFor(o.link.rtt), rollback: 0, stalled: 0, away: true, desyncs: 0, route: o.link.route };
    if (o.world) {
      this.adopt(this.ep, clone(o.world));
      this.phase = 'sent';
      this.sentAt = -1e9; // まだ送ってはいない。相手の挨拶にはすぐ応える
    }
    o.link.onFast = (d) => this.onFast(d);
    o.link.onState = (s) => this.onState(s);
    o.link.onSafe = (s) => this.onSafe(s);
    if (this.up) this.hello(false);
  }

  destroy(): void {
    if (this.phase === 'dead') return;
    this.phase = 'dead';
    const l = this.o.link;
    l.onFast = l.onSafe = l.onState = null;
  }

  /** 入力の記録(長くて直近2分)。ズレの調査や、再現の試験に使う */
  record(): Recording<W> | null {
    return this.rec.get();
  }

  // ---- 毎フレーム ----

  tick(...words: number[]): void {
    if (this.phase === 'dead') return;
    const t = this.now();
    this.ticks++;
    if (this.phase === 'run') this.play(words[0] | 0, t);
    else {
      this.prev = this.world;
      if (this.phase === 'sent') this.post(t, this.frame);
    }
    this.lastTick = t;
    this.keepUp(t);
    this.report(t);
    this.fxlog.flush(this.frame, this.o.fx, this.remoteTop + 1, this.o.wait);
  }
  get ahead(): number {
    return this.phase === 'run' ? Math.max(0, this.frame - (this.remoteTop + 1)) : 0;
  }

  private play(word: number, t: number): void {
    if (this.ticks % 30 === 0) this.pickDelay();
    // これから使う相手の入力が、いくつ手元に届いているか。負なら、その数だけ予測で先へ進んでいる
    const known = this.remoteTop + 1 - this.frame;
    let k = 1;
    let stalled = false;
    if (known <= -MAX_AHEAD) {
      k = 0;
      stalled = true;
      this.status.stalled++;
    } else if (known >= 5) {
      // 入力の遅延は最大3なので、5以上たまっているのは自分が遅れているとき。ただし1回で進む数には上限を置く
      k = known >= 10 ? 3 : 2;
      this.adv += k - 1;
      this.totals.extra += k - 1;
    } else if (this.shouldRest()) k = 0;
    // 続けて止まると上がり、動き出すと早めに下がる(「応答なし」の表示を引きずらない)
    this.stallAvg += stalled ? (1 - this.stallAvg) * 0.03 : -this.stallAvg * 0.08;

    this.commit(word, this.frame + k - 1 + this.status.delay);
    this.post(t, this.frame + k); // 重い計算の前に送る
    this.simulate(this.frame + k);
    this.verify();
  }

  /** 進んでいる側が、ときどき1フレーム休んで歩調を合わせる */
  private shouldRest(): boolean {
    if (!this.advKnown) return false;
    // 片道の遅れは両方の数に同じだけ入っているので、差をとると消える
    const lead = (this.adv - this.peerAdv) / 2;
    const gap = lead > 6 ? 2 : lead > 3 ? 4 : lead > 1.5 ? 10 : 24;
    if (lead < 0.75 || this.ticks - this.restAt < gap) return false;
    this.restAt = this.ticks;
    this.adv -= 1;
    this.totals.rests++;
    return true;
  }

  /** 自分の入力を upto 番まで決める。遅延が変わった、休んだ、などで数が合わないときもここで帳尻を合わせる */
  private commit(word: number, upto: number): void {
    const n = upto - this.localTop;
    if (this.ticks - this.carryAt > CARRY_TICKS) this.carry = 0;
    if (n <= 0) {
      // 入れる枠がない。押した瞬間だけは覚えておき、次に回す
      const down = word & ~this.lastWord & BUTTONS;
      const emote = word & EMOTE;
      if (down | emote) {
        this.carry = ((this.carry | down) & BUTTONS) | (emote || this.carry & EMOTE);
        this.carryAt = this.ticks;
      }
      return;
    }
    let w = word | (this.carry & BUTTONS);
    if (!(w & EMOTE)) w |= this.carry & EMOTE;
    this.carry = 0;
    for (let i = 0; i < n; i++) {
      this.local[++this.localTop & MASK] = w;
      w = word & ~EMOTE; // 枠が余ったら同じ入力で埋める。エモートは2回出さない
    }
    this.lastWord = word;
  }

  private post(t: number, frame: number): void {
    const words: number[] = [];
    for (let i = this.acked; i <= this.localTop && words.length < MAX_WORDS; i++) words.push(this.local[i & MASK]);
    const held = t - this.echoAt;
    this.o.link.sendFast(
      encodePacket({
        tag: this.tag,
        time: Math.round(t) & 0xffff,
        echo: this.echoAt >= 0 && held < 5000 ? (this.echoTime + Math.round(held)) & 0xffff : -1,
        adv: Math.max(-99, Math.min(99, this.adv)),
        frame,
        ack: this.remoteTop + 1,
        hashFrame: this.hashFrame,
        hash: this.hashValue,
        first: this.acked,
        words,
      }),
    );
  }

  /** 盤面を target まで進める。予測が外れていれば、そこまで戻って計算し直す */
  private simulate(target: number): void {
    const from = this.frame;
    let f = from;
    let w = this.world;
    if (this.wrong < f) {
      // 外れた所より前の、残してある盤面まで戻る(確定した盤面を必ず1つは残している)
      f = this.wrong;
      while (this.saved[f % SAVES]?.f !== f) f--;
      w = this.saved[f % SAVES]!.w;
      // ここまでは確定したので、もう戻ってこない。複製せずにそのまま進めてよい
      if (this.pins.some((p) => p.w === w)) w = clone(w);
      this.saved[f % SAVES] = undefined;
      this.fxlog.rewind(f);
    }
    this.wrong = NEVER;
    const depth = from - f;
    this.totals.redone += depth;
    this.peak = Math.max(depth, this.peak - 0.1);
    if (f === target) {
      this.prev = w;
      return;
    }

    const sure = this.remoteTop + 1;
    const guess = this.remoteTop >= this.ep.f ? this.remote[this.remoteTop & MASK] & ~ONCE : 0;
    const mine = this.local;
    for (; f < target; f++) {
      // 複製は重いので、計算し直しの途中は「次に戻る先」と「照合する所」だけ残す
      if (f >= from || f === sure || (f % this.every === 0 && f >= this.nextHash)) {
        this.saved[f % SAVES] = { f, w };
        w = clone(w);
      } else this.saved[f % SAVES] = undefined;
      const r = f < sure ? this.remote[f & MASK] : guess;
      this.used[f & MASK] = r;
      this.fxlog.at(f);
      this.step(w, mine[f & MASK], r, this.fxlog.fx);
    }
    this.prev = target > from ? this.saved[from % SAVES]!.w : w;
    this.world = w;
    this.frame = target;
  }

  private step(w: W, mine: number, theirs: number, fx: Fx): void {
    try {
      if (this.me === 0) this.o.sim.step(w, mine, theirs, fx);
      else this.o.sim.step(w, theirs, mine, fx);
    } catch (e) {
      // 外れた予測の中だけで起きる例外もある。止めると片方だけ固まるので、知らせて続ける(2台とも同じ所で起きるのでズレない)
      const key = String(e);
      if (this.errors.has(key)) return;
      this.errors.add(key);
      if (this.o.onError) this.o.onError(e);
      else console.error('[net] 盤面の計算で例外', e);
    }
  }

  private get sure(): number {
    return Math.min(this.remoteTop + 1, this.frame);
  }

  /** 確定した盤面の照合値をとり、記録し、いらなくなった盤面を捨てる */
  private verify(): void {
    const sure = this.sure;
    for (; this.nextHash <= sure; this.nextHash += this.every) {
      const h = this.nextHash;
      const s = this.saved[h % SAVES];
      const w = h === this.frame ? this.world : s?.f === h ? s.w : null;
      this.recordTo(h);
      if (w === null) continue;
      const v = hashState(w);
      const i = (h / this.every) % SAVES;
      this.hashF[i] = h;
      this.hashV[i] = v;
      this.hashFrame = h;
      this.hashValue = v;
      this.rec.mark(h, w);
      this.pins.push({ f: h, w });
      if (this.pins.length > 3) this.pins.shift();
      this.o.onHash?.(h, v);
    }
    this.recordTo(sure);
    this.compare();
    // 確定した盤面は、いちばん新しい1つだけ残す
    let keep = sure;
    while (keep > this.oldest && this.saved[keep % SAVES]?.f !== keep) keep--;
    for (; this.oldest < keep; this.oldest++) if (this.saved[this.oldest % SAVES]?.f === this.oldest) this.saved[this.oldest % SAVES] = undefined;
  }

  private recordTo(f: number): void {
    for (let i = this.rec.next; i < f; i++) {
      const a = this.local[i & MASK];
      const b = this.remote[i & MASK];
      if (this.me === 0) this.rec.push(a, b);
      else this.rec.push(b, a);
    }
  }

  private compare(): void {
    if (this.theirFrame < 0) return;
    const i = (this.theirFrame / this.every) % SAVES;
    if (this.hashF[i] !== this.theirFrame) return; // まだそこまで確定していない
    if (this.hashV[i] !== this.theirHash) this.mismatch(this.theirFrame);
    this.theirFrame = -1;
  }

  // ---- 遅延と歩調 ----

  private pickDelay(): void {
    if (this.o.delay !== undefined || this.rtt < 0) return;
    const d = this.status.delay;
    // 境目で行ったり来たりしないよう、上げる線と下げる線をずらし、2回続いたときだけ変える
    const want = this.rtt > [0, 55, 110, 1e9][d] ? d + 1 : this.rtt < [0, 0, 38, 88][d] ? d - 1 : d;
    this.delayVote = want === d ? 0 : this.delayVote + 1;
    if (this.delayVote < 2) return;
    this.delayVote = 0;
    this.status.delay = want;
  }

  private report(t: number): void {
    const s = this.status;
    s.rtt = Math.round(this.rtt >= 0 ? this.rtt : this.o.link.rtt);
    s.rollback = Math.ceil(this.peak);
    s.route = this.o.link.route;
    s.away = this.phase !== 'run' || !this.up || t - this.heardAt > 700 || this.stallAvg > (s.away ? 0.1 : 0.5);
  }

  // ---- 届いた包み ----

  private onFast(d: Uint8Array): void {
    if (this.phase !== 'run' && this.phase !== 'sent') return;
    const p = decodePacket(d);
    if (!p || p.tag !== this.tag) return;
    const t = this.now();
    this.heardAt = t;
    if (this.phase === 'sent') this.start();

    if (p.echo >= 0) {
      const r = (Math.round(t) - p.echo) & 0xffff;
      if (r < 4000) this.rtt = this.rtt < 0 ? r : this.rtt + (r - this.rtt) * 0.1;
    }
    // 追い越されて遅れて届いた包みの時刻は使わない
    if (this.echoAt < 0 || ((p.time - this.echoTime) & 0xffff) < 0x8000) {
      this.echoTime = p.time;
      this.echoAt = t;
      const part = Math.max(0, Math.min(1, (t - this.lastTick) / FRAME_MS));
      const v = this.frame + part - p.frame;
      if (!this.advKnown) this.adv = v;
      else this.adv += (v - this.adv) * (Math.abs(v - this.adv) > 4 ? 0.5 : 0.08);
      this.advKnown = true;
      this.peerAdv = p.adv;
    }

    if (p.ack > this.acked && p.ack <= this.localTop + 1) this.acked = p.ack;
    for (let i = Math.max(0, this.remoteTop + 1 - p.first); i < p.words.length; i++) {
      const n = p.first + i;
      if (n !== this.remoteTop + 1 || n - this.frame > RING / 2) break;
      const w = p.words[i];
      this.remote[n & MASK] = w;
      this.remoteTop = n;
      if (n < this.frame && n < this.wrong && this.used[n & MASK] !== w) this.wrong = n;
    }
    if (p.hashFrame >= 0) {
      this.theirFrame = p.hashFrame;
      this.theirHash = p.hash;
      this.compare();
    }
  }

  // ---- 世代と、盤面の受け渡し ----

  private onState(s: string): void {
    this.up = s === 'open';
    if (this.up) this.hello(false);
  }

  private onSafe(s: string): void {
    if (this.phase === 'dead') return;
    if (s[0] === 'W') {
      this.onWorld(s);
      return;
    }
    const m = JSON.parse(s);
    if (m.k === 'hello') this.onHello(m);
    else if (m.k === 'ok' && m.t === this.tag) {
      if (this.phase === 'sent') this.start();
      if (m.diff) this.tellDesync(m.at, m.diff);
    }
  }

  private hello(re: boolean, bad = -1): void {
    this.helloAt = this.now();
    const m: Hello = { k: 'hello', s: this.sid, e: this.ep, f: this.phase === 'idle' ? -1 : this.sure, can: !!this.o.init, re, bad };
    this.o.link.sendSafe(JSON.stringify(m));
  }

  /** 話が通じていない間、挨拶をやり直す。ズレの修復もここから始める */
  private keepUp(t: number): void {
    if (!this.up) return;
    if (this.fixAt > 0 && t >= this.fixAt) {
      // 修復はミチ側の盤面に合わせると決めておく
      if (this.me === 0) {
        this.fixAt = 0;
        this.sendWorld(true);
      } else {
        this.fixAt = t + 3000; // 直らなければもう一度頼む
        this.hello(true, this.badFrame);
      }
      return;
    }
    const wait = this.phase === 'idle' ? 1000 : this.phase === 'sent' ? 2500 : t - this.heardAt > 2000 ? 2000 : 1e9;
    if (t - this.helloAt >= wait) this.hello(false);
  }

  private onHello(h: Hello): void {
    this.gen = Math.max(this.gen, h.e.g);
    if (this.phase !== 'idle' && h.f >= 0 && same(h.e, this.ep)) {
      // 同じ世代の盤面を2人とも持っている。途切れた所からそのまま続ければよい
      if (this.phase === 'sent') this.start();
      if (h.bad >= 0) this.mismatch(h.bad);
      if (!h.re) this.hello(true);
      return;
    }
    // 盤面を送った直後に届く挨拶は、行き違いの古いもの
    if (this.phase === 'sent' && h.s === this.peerSid && this.now() - this.sentAt < 1500) return;
    this.peerSid = h.s;
    const mine = this.phase === 'idle' ? -1 : this.sure;
    let send = mine !== h.f ? mine > h.f : this.me === 0;
    if (mine < 0 && h.f < 0) {
      send = !!this.o.init && (this.me === 0 || !h.can);
      if (send) this.adopt(this.ep, this.o.init!());
    }
    if (send) this.sendWorld(false);
    else if (!h.re) this.hello(true);
  }

  private sendWorld(bad: boolean): void {
    const f = this.sure;
    const w = this.stateAt(f);
    const text = JSON.stringify(w);
    const copy = JSON.parse(text) as W;
    if (hashState(copy) !== hashState(w)) console.warn('[net] 盤面に、送ると変わってしまう値(undefined, NaN など)がある', diffState(w, copy));
    const proof = bad ? this.pins.find((s) => s.f === this.badFrame) : undefined;
    const head = { e: { g: this.gen + 1, f, o: this.me, x: Math.floor(Math.random() * 65536) }, bad, at: this.badFrame };
    const msg = `W${JSON.stringify(head)}\n${text}\n${proof ? JSON.stringify(proof.w) : ''}`;
    // 自分も、送った文字列から作り直した盤面で再出発する(2台を1ビットも違わない状態にそろえる)
    this.adopt(head.e, copy);
    this.phase = 'sent';
    this.sentAt = this.helloAt = this.now();
    if (bad) this.fixedAt = this.sentAt;
    this.o.link.sendSafe(msg);
  }

  private onWorld(s: string): void {
    const [head, text, proof] = s.slice(1).split('\n');
    const { e, bad, at } = JSON.parse(head) as { e: Epoch; bad: boolean; at: number };
    this.gen = Math.max(this.gen, e.g);
    // 同時に送り合った。自分の世代の方が新しければ、相手がこちらに合わせる
    if (this.phase !== 'idle' && !newer(e, this.ep)) return;
    let diff: string[] | undefined;
    if (bad) {
      if (this.badTag !== this.tag) this.status.desyncs++;
      const mine = this.pins.find((p) => p.f === at);
      diff = mine && proof ? diffState(mine.w, JSON.parse(proof)) : [];
      this.tellDesync(at, diff);
      this.fixedAt = this.now();
    }
    this.adopt(e, JSON.parse(text) as W);
    this.o.link.sendSafe(JSON.stringify({ k: 'ok', t: this.tag, at, diff }));
    this.start();
    this.post(this.now(), this.frame);
  }

  /** 新しい世代に乗り換える */
  private adopt(e: Epoch, w: W): void {
    // 少し戻るだけなら、鳴らした音の控えを引き継ぐ(同じ音をもう一度鳴らさない)
    if (e.f <= this.frame && e.f > this.frame - 32) this.fxlog.rewind(e.f);
    else this.fxlog.clear();
    this.ep = e;
    this.tag = tagOf(e);
    this.gen = Math.max(this.gen, e.g);
    this.world = this.prev = w;
    this.frame = this.oldest = e.f;
    this.ready = true;
    this.saved.fill(undefined);
    this.pins = [];
    this.localTop = this.remoteTop = e.f - 1;
    this.acked = e.f;
    this.wrong = NEVER;
    this.carry = 0;
    this.nextHash = (Math.floor(e.f / this.every) + 1) * this.every;
    this.hashFrame = this.theirFrame = -1;
    this.hashF.fill(-1);
    this.fixAt = 0;
    this.adv = this.peerAdv = 0;
    this.advKnown = false;
    this.echoAt = -1;
    this.stallAvg = 0;
    this.rec.start(e.f, w);
  }

  private start(): void {
    this.phase = 'run';
    this.heardAt = this.now();
  }

  /** 確定した盤面 f を取り出す(読むだけ) */
  private stateAt(f: number): W {
    if (f === this.frame) return this.world;
    let s = f;
    while (this.saved[s % SAVES]?.f !== s) s--;
    const keep = this.saved[s % SAVES]!.w;
    if (s === f) return keep;
    const w = clone(keep);
    for (; s < f; s++) this.step(w, this.local[s & MASK], this.remote[s & MASK], () => {});
    return w;
  }

  private mismatch(f: number): void {
    if (this.badTag === this.tag) return; // この世代ではもう手を打っている
    this.badTag = this.tag;
    this.badFrame = f;
    this.status.desyncs++;
    // 直してもすぐまたズレる(計算が決定論になっていない)ときは、止まってばかりにならないよう間をあける
    const t = this.now();
    this.fixRun = t - this.fixedAt < 10000 ? Math.min(this.fixRun + 1, 4) : 0;
    this.fixAt = t + [1, 500, 1000, 2000, 4000][this.fixRun];
  }

  private tellDesync(frame: number, diff: string[]): void {
    const d: DesyncInfo = { frame, diff, record: this.record() };
    if (this.o.onDesync) this.o.onDesync(d);
    else console.warn(`[net] ${frame} フレーム目の盤面がズレていたので直した(自分 / 相手)`, diff);
  }
}

/** 往復時間から、最初の遅延を決める */
function delayFor(rtt: number): number {
  return rtt < 45 ? 1 : rtt < 100 ? 2 : 3;
}

export interface LocalOptions<W> {
  sim: Sim<W>;
  world: W;
  fx?: Fx;
}

/** 1台で2人。通信のときと同じ形で使える */
export class LocalSession<W> implements Session<W> {
  world: W;
  prev: W;
  frame = 0;
  readonly ahead = 0;
  readonly ready = true;
  readonly status: SessionStatus = { rtt: 0, delay: 0, rollback: 0, stalled: 0, away: false, desyncs: 0, route: 'local' };
  private readonly o: LocalOptions<W>;
  private readonly fxlog = new FxLog();
  private readonly rec = new Recorder<W>();
  private dead = false;

  constructor(o: LocalOptions<W>) {
    this.o = o;
    this.world = this.prev = clone(o.world);
    this.rec.start(0, this.world);
  }
  tick(...words: number[]): void {
    if (this.dead) return;
    const a = words[0] | 0;
    const b = words[1] | 0;
    this.prev = this.world;
    const w = clone(this.world);
    this.fxlog.at(this.frame);
    this.o.sim.step(w, a, b, this.fxlog.fx);
    this.world = w;
    this.frame++;
    this.rec.push(a, b);
    this.rec.mark(this.frame, w);
    this.fxlog.flush(this.frame, this.o.fx);
  }
  record(): Recording<W> | null {
    return this.rec.get();
  }
  destroy(): void {
    this.dead = true;
  }
}
