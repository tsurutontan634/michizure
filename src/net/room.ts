// 画面から使う入口。合言葉で部屋に入り、相方とつながり、切れたら自動でつなぎ直す。使い方は README.md。
//
// つながるまで
//   1. 2人とも待ち合わせの場(signal.ts)に入り、「hi」の手紙で相手を見つける。
//   2. 札(inst)の小さい方が申し出(offer)を出し、もう片方が返事(answer)を返す。
//   3. WebRTC の線が開いたら、まず名札(Card)を見せ合って役を決める。2人が同じ2枚の名札を同じ規則で見比べるので、
//      手紙が行き違っても、2人とも同じ役になることがない。
//   4. 最初の挨拶(版・名前・見た目・進行データ・盤面番号)を交わして「つながった」になる。
// 切れたら 1 からやり直す。手紙はどれも失われうるので、つながっていない間は「hi」を出し続け、
// それを受けた側が、返事の来ない申し出を出し直す。
import type { Look, Who } from '../core/types.ts';
import { randomId } from './link.ts';
import type { LinkState, NetLink, Route } from './link.ts';
import { ICE_SERVERS, RtcLink, Wire } from './rtc.ts';
import type { Cause } from './rtc.ts';
import { Meet } from './signal.ts';
import type { Letter, MeetOptions, Slot } from './signal.ts';
import { CodeError, markOf, packCode, readCode } from './manual.ts';

export type RoomState =
  | 'idle' // まだ入っていない
  | 'joining' // 待ち合わせの場につないでいる
  | 'waiting' // 相方を待っている
  | 'connecting' // 相方が見つかって、つないでいる
  | 'connected' // つながった
  | 'lost' // 切れた。戻れば自動で connected になる
  | 'full' // 満員
  | 'failed'; // 失敗。reason を見る

export type RoomReason =
  | ''
  | 'build' // 2人のページの版が違う(両方の読み込み直しが必要)
  | 'signal' // 待ち合わせの場につながらない(裏で試し続け、つながれば waiting に戻る)
  | 'ice' // 相方は見つかったが、直接も中継もつながらない(裏で試し続け、つながれば connected になる)
  | 'webrtc' // このブラウザでは使えない
  | 'left' // 相方がページを閉じた、または読み込み直している
  | 'net'; // 回線が切れた

/** そのまま画面に出せる説明。1行に収まる長さにしておく */
const TEXT: Record<RoomReason, string> = {
  '': '',
  build: '版が違います。両方ともページを再読み込みしてください',
  signal: '待ち合わせの場所につながりません。接続を確かめてください',
  ice: '相方との回線がつながりません。別の回線(テザリングなど)で試してください',
  webrtc: 'このブラウザでは通信できません。Chrome か Edge で開いてください',
  left: '相方がいなくなりました。戻るのを待っています',
  net: '通信が途切れました。つなぎ直しています',
};

/** 合言葉: おむすびの具の番号(0〜15)を4つ */
export type Code = readonly number[];

export interface Profile {
  name: string;
  look: Look;
  /** 進行データ。JSON にできるものなら何でもよい */
  save: unknown;
}
/** 相方のページから届いた値そのまま。使う前に形を確かめること */
export interface Partner extends Profile {
  build: string;
  /** 相方が持っている、生きている盤面の番号。無ければ -1 */
  live: number;
}

export interface RoomOptions extends Profile {
  build: string;
  /** 自分が持っている、生きている盤面の番号を返す。無ければ -1 */
  live?: () => number;
  /** 待ち合わせの接続先。省くと、URL の ?signal= と ?mqtt= か、公開サーバー */
  server?: string;
  brokers?: string[];
  ice?: RTCIceServer[];
  /** 試験用: 記憶の置き場と、通信部品の差し替え */
  memory?: Memory;
  makeMeet?: (o: MeetOptions) => Meet;
  makeWire?: (ice: RTCIceServer[], patient: boolean) => Wire;
}

// ---- 合言葉と URL ----

const HEX = '0123456789abcdef';
export const validCode = (c: unknown): c is Code => Array.isArray(c) && c.length === 4 && c.every((n) => Number.isInteger(n) && n >= 0 && n < 16);
export function randomCode(): number[] {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => n & 15);
}
const codeText = (c: Code): string => c.map((n) => HEX[n]).join('');
/** [3, 10, 0, 15] → '#r=3a0f' */
export const codeToHash = (c: Code): string => '#r=' + codeText(c);
/** location.hash → 合言葉。入っていなければ null */
export function hashToCode(hash: string): number[] | null {
  const m = /(?:^#?|&)r=([0-9a-f]{4})(?:&|$)/i.exec(hash);
  return m ? Array.from(m[1].toLowerCase(), (c) => HEX.indexOf(c)) : null;
}

// ---- 読み込み直しても覚えておくこと ----

export interface Memory {
  /** 待ち合わせサーバーで、前と同じ ID を取り戻すための鍵 */
  token: string;
  /** 最後につながった部屋と、そこでの役・ID の側 */
  code?: string;
  who?: Who;
  slot?: Slot;
}
const KEY = 'michizure-room';
type Shelf = 'sessionStorage' | 'localStorage';

function read(shelf: Shelf): Memory | null {
  try {
    const m = JSON.parse(globalThis[shelf].getItem(KEY) ?? 'null');
    return typeof m?.token === 'string' ? m : null;
  } catch {
    return null; // 壊れているか、保存が使えない設定
  }
}
function write(m: Memory): void {
  for (const shelf of ['sessionStorage', 'localStorage'] as const) {
    try {
      globalThis[shelf].setItem(KEY, JSON.stringify(m));
    } catch {
      // 保存が使えない設定。読み込み直すと別人として入り直すだけ
    }
  }
}

let recalled: Promise<Memory> | undefined;
/**
 * タブの記憶を読む。ブラウザが落ちてタブが新しくなったときのために、端末の記憶も見る。
 * ただし、タブの複製や2つ目のタブで同じ鍵を使うと ID を奪い合うので、ほかのタブが使っている鍵は避ける。
 */
function recall(): Promise<Memory> {
  recalled ??= (async () => {
    const locks = globalThis.navigator?.locks as LockManager | undefined;
    const own = read('sessionStorage');
    if (own && (!locks || (await claim(locks, own.token, 700)))) return own;
    const last = locks && read('localStorage');
    if (last && last.token !== own?.token && (await claim(locks, last.token, 50))) return last;
    const m = { token: randomId(16) };
    if (locks) void claim(locks, m.token, 50);
    write(m);
    return m;
  })();
  return recalled;
}
/** この鍵を使う権利を、ページが閉じるまで持つ。読み込み直しの直後は、前のページが手放すまで少し待つ */
function claim(locks: LockManager, token: string, wait: number): Promise<boolean> {
  return new Promise((ok) => {
    locks
      .request(`${KEY}-${token}`, { signal: AbortSignal.timeout(wait) }, () => {
        ok(true);
        return new Promise(() => {});
      })
      .catch((e) => ok(e?.name !== 'TimeoutError' && e?.name !== 'AbortError')); // 鍵の仕組み自体が使えないなら、気にせず使う
  });
}

// ---- 部屋 ----

/** 相方を呼ぶ間隔 */
const CALL_EVERY = 3000;
/** 申し出に返事がないとき、出し直すまで */
const RESEND = 2500;
/** 1回のつなぎかけを諦めるまで */
const DIAL_LIMIT = 12000;
/** つなぎかけを何回失敗したら、画面に知らせるか */
const TRIES = 3;
/** これだけ1人で待ったら、予備の待ち合わせ路も使う */
const ALONE = 12000;
/** 待ち合わせの場につながらないまま、これだけたったら画面に知らせる */
const NO_SIGNAL = 20000;
/** 「先客がいる」と言われ続けて、満員と判断するまで */
const BUSY_LIMIT = 9000;
/** 相方の線がこれだけ静かなら、別のページからの手紙を「読み込み直した相方」とみなす */
const QUIET = 2000;
/** つながる前に出された手紙が、遅れて届くことがある時間 */
const STALE = 5000;

/** 線が開いたとき、最初に見せ合うもの */
interface Card {
  inst: string;
  who: Who;
  /** 役の確かさ。0=未定 1=前に覚えていた 2=この部屋で一度つながった */
  sure: number;
  /** 部屋に入ってからのミリ秒 */
  age: number;
}
/** 2枚の名札のうち、役を決めるのはどちらか。確かな方、同じなら先に来ていた方 */
function leads(a: Card, b: Card): boolean {
  return a.sure !== b.sure ? a.sure > b.sure : a.age !== b.age ? a.age > b.age : a.inst < b.inst;
}

/** つなぎかけ1回分 */
interface Dial {
  id: string;
  to: string;
  wire: Wire;
  at: number;
  /** 出した手紙(申し出か返事)。届いていないようなら出し直す */
  said: { k: 'offer' | 'answer'; at: number } | null;
  /** 相手から返事が来たか。来ていてつながらないなら、回線の問題 */
  answered: boolean;
  manual: boolean;
}

/** 同期(RollbackSession)に渡す線。部屋がつなぎ直しても、同じものを使い続けられる */
class Port implements NetLink {
  onFast: ((d: Uint8Array) => void) | null = null;
  onState: ((s: LinkState) => void) | null = null;
  state: LinkState = 'lost';
  /** 受け取り手がまだいない間に届いたもの */
  private box: string[] = [];
  private take: ((s: string) => void) | null = null;
  private readonly room: Room;
  constructor(room: Room) {
    this.room = room;
  }
  get onSafe(): ((s: string) => void) | null {
    return this.take;
  }
  set onSafe(fn: ((s: string) => void) | null) {
    this.take = fn;
    if (fn && this.box.length > 0) queueMicrotask(() => this.flush());
  }
  private flush(): void {
    while (this.take && this.box.length > 0) this.take(this.box.shift()!);
  }
  deliver(s: string): void {
    this.box.push(s);
    this.flush();
  }
  clear(): void {
    this.box = [];
  }
  set(s: LinkState): void {
    if (this.state === s) return;
    this.state = s;
    this.onState?.(s);
  }
  sendFast(d: Uint8Array): void {
    if (this.state === 'open') this.room.rtc?.sendFast(d);
  }
  sendSafe(s: string): void {
    this.room.rtc?.sendSafe('S' + s);
  }
  get rtt(): number {
    return this.room.rtc?.rtt ?? 0;
  }
  get route(): Route {
    return this.room.rtc?.route ?? '?';
  }
  close(): void {
    this.room.leave();
  }
}

export class Room {
  state: RoomState = 'idle';
  reason: RoomReason = '';
  /** 自分の役。つながるまでは仮の値 */
  me: Who = 0;
  /** 相方の情報。最初の挨拶が済むまで null。切れている間も残る */
  partner: Partner | null = null;
  code: Code | null = null;
  /** RollbackSession に渡す線。部屋を出るまで同じものを使える */
  readonly link: NetLink;
  /** 相方が room.send() で送ったもの */
  onMessage: ((m: any) => void) | null = null;
  /** 内部用: 今の WebRTC の線 */
  rtc: RtcLink | null = null;

  private readonly o: RoomOptions;
  private readonly port = new Port(this);
  /** このページの札。読み込み直すと変わる */
  private readonly inst = randomId(12);
  private readonly profile: Profile;
  private readonly fans = new Set<(r: Room) => void>();
  private memory: Memory | null = null;
  private meet: Meet | null = null;
  /** 入り直すたびに増える。前の入室の後始末が、今の入室を壊さないように */
  private visit = 0;
  private sure = 0;
  /** つながっている(いた)相方の札 */
  private peer = '';
  /** 今の線で見せた名札と、相方の挨拶が済んだか */
  private card: Card | null = null;
  private greeted = false;
  /** 自動のつなぎかけと、手動のつなぎかけ。並行して進め、先に開いた方を使う */
  private dial: Dial | null = null;
  private hand: Dial | null = null;
  private dials = 0;
  /** 最後に読んだ申し出。別の路から遅れて届いた古い申し出を捨てるため */
  private heard = { from: '', n: 0 };
  /** 続けてつなげなかった回数と、その相手 */
  private tries = 0;
  private tried = '';
  /** 申し出より先に届いた候補 */
  private stray: Letter[] = [];
  private since = 0;
  private calledAt = 0;
  private downAt = 0;
  private openAt = 0;
  private busyAt = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(o: RoomOptions) {
    this.o = o;
    this.link = this.port;
    this.profile = { name: o.name, look: o.look, save: o.save };
    globalThis.addEventListener?.('pagehide', () => this.rtc?.hangUp());
  }

  /** 状態が変わるたびに呼ばれる関数を足す。戻り値を呼ぶと外れる */
  subscribe(fn: (r: Room) => void): () => void {
    this.fans.add(fn);
    return () => this.fans.delete(fn);
  }
  /** 今の状態の、画面に出せる説明。なければ空 */
  get message(): string {
    return this.state === 'full' ? '満員です。切れた直後なら、1〜2分待つと入れます' : TEXT[this.reason];
  }

  /** 合言葉の部屋に入る。もう入っていれば入り直す */
  join(code: Code): void {
    if (!validCode(code)) throw new Error('合言葉は 0〜15 の数を4つ');
    this.reset();
    if (!this.usable()) return;
    this.code = [...code];
    this.set('joining');
    const visit = this.visit;
    const enter = (m: Memory): void => {
      if (visit === this.visit) this.enter(m);
    };
    if (this.o.memory) enter(this.o.memory);
    else void recall().then(enter);
  }
  /** 部屋を出る */
  leave(): void {
    const rtc = this.rtc;
    if (rtc) {
      this.rtc = null;
      rtc.sendSafe('B');
      rtc.onState = rtc.onReady = rtc.onSafe = rtc.onFast = null;
      setTimeout(() => rtc.close(), 200); // 「出ます」が届くのを待ってから閉じる
    }
    this.reset();
    this.set('idle');
  }

  private usable(): boolean {
    if (this.o.makeWire || typeof RTCPeerConnection !== 'undefined') return true;
    this.set('failed', 'webrtc');
    return false;
  }
  private enter(m: Memory): void {
    const code = codeText(this.code!);
    const back = m.code === code; // 同じ部屋に戻ってきた
    this.memory = m;
    if (back && m.who !== undefined) {
      this.me = m.who;
      this.sure = 1;
    }
    const url = new URLSearchParams(globalThis.location?.search ?? '');
    const server = this.o.server ?? url.get('signal') ?? undefined;
    const spare = url.get('mqtt');
    const options: MeetOptions = {
      code,
      me: this.inst,
      token: m.token,
      slot: back ? m.slot : undefined,
      server,
      // 接続先を差し替えた試験のときに、公開のブローカーへ出ていかないように
      brokers: this.o.brokers ?? (spare ? [spare] : server ? [] : undefined),
    };
    const meet = (this.meet = this.o.makeMeet ? this.o.makeMeet(options) : new Meet(options));
    this.since = this.downAt = Date.now();
    meet.onLetter = (l) => this.read(l);
    meet.onChange = () => this.onMeet();
    meet.onFull = () => {
      if (this.state === 'joining' || this.state === 'waiting') this.stop('full');
    };
    meet.onAbsent = () => {
      // 手紙の受け取り手が、しばらく待ち合わせの場にいない
      if (this.state === 'lost') this.set('lost', 'left');
      // 申し出の途中で相手が消えていたら、早めに待ちに戻る
      const d = this.dial;
      if (d && !d.answered && Date.now() - d.at > STALE - 500) this.missed(d);
    };
    this.timer = setInterval(() => this.pulse(), 500);
  }

  private reset(): void {
    this.visit++;
    this.shut();
    this.partner = this.code = null;
    this.me = this.sure = 0;
    this.peer = this.tried = '';
    this.tries = this.busyAt = 0;
    this.port.clear();
    this.port.set('lost');
  }
  private shut(): void {
    clearInterval(this.timer);
    this.forget(this.dial);
    this.forget(this.hand);
    const { rtc, meet } = this;
    this.rtc = this.meet = null;
    if (rtc) rtc.onState = null;
    rtc?.close();
    meet?.close();
  }
  /** もう続けられない。全部閉じて、画面に知らせる */
  private stop(state: 'full' | 'failed', reason: RoomReason = ''): void {
    this.shut();
    this.port.set('lost');
    this.set(state, reason);
  }

  private set(state: RoomState, reason: RoomReason = ''): void {
    if (this.state === state && this.reason === reason) return;
    this.state = state;
    this.reason = reason;
    this.tell();
  }
  private tell(): void {
    for (const f of [...this.fans]) f(this);
  }

  // ---- 相方を見つける ----

  private get open(): boolean {
    return this.rtc?.state === 'open';
  }

  private onMeet(): void {
    if (!this.meet?.up) {
      this.downAt = Date.now();
      return;
    }
    if (this.state === 'joining' || this.reason === 'signal') this.set('waiting');
    if (!this.open) this.call();
  }

  private call(to = '', re = false): void {
    if (!to) this.calledAt = Date.now();
    this.meet?.send('hi', { to, re });
  }

  private pulse(): void {
    const t = Date.now();
    const d = this.dial;
    if (d && t - d.at > DIAL_LIMIT) this.missed(d);
    if (this.open || !this.meet) return;
    if (t - this.since > ALONE) this.meet.widen();
    if (this.meet.up) {
      if (t - this.calledAt >= CALL_EVERY) this.call();
    } else if (this.state === 'joining' && t - this.downAt > NO_SIGNAL) this.set('failed', 'signal');
  }

  private read(l: Letter): void {
    if (l.to && l.to !== this.inst) return;
    if (l.k === 'busy') this.onBusy();
    else if (l.k === 'answer') this.onAnswer(l);
    else if (l.k === 'ice') this.onIce(l);
    else if (this.open && l.from !== this.peer && Date.now() - this.rtc!.heard < QUIET) this.meet?.send('busy', { to: l.from });
    else if (l.k === 'hi') this.onHi(l);
    else if (l.k === 'offer') void this.onOffer(l);
  }

  private onHi(l: Letter): void {
    // つながる前に出された手紙が、遅れて届いただけ
    if (this.open && l.from === this.peer && Date.now() - this.openAt < STALE) return;
    this.found(l.from);
    if (this.inst > l.from) {
      if (!l.re) this.call(l.from, true); // 申し出るのは札の小さい方。こちらがいることを知らせて待つ
    } else if (this.dial?.to !== l.from) void this.offer(l.from);
    else if (!this.dial.answered) this.resend(this.dial);
  }
  /** 相方が見つかった */
  private found(who: string): void {
    this.busyAt = 0;
    if (this.tried !== who) {
      this.tried = who;
      this.tries = 0;
    }
    if (this.partner) return; // 切れている間は、つなぎ直せるまで「切れた」のまま
    if (this.tries < TRIES) this.set('connecting');
  }
  private onBusy(): void {
    if (this.open || this.dial) return;
    const t = Date.now();
    this.busyAt ||= t;
    if (t - this.busyAt > BUSY_LIMIT) this.stop('full');
  }

  // ---- つなぐ ----

  private newDial(id: string, to: string, manual: boolean): Dial {
    const ice = this.o.ice ?? ICE_SERVERS;
    const wire = this.o.makeWire ? this.o.makeWire(ice, manual) : new Wire(ice, manual);
    const d: Dial = { id, to, wire, at: Date.now(), said: null, answered: false, manual };
    wire.onDead = () => this.missed(d);
    wire.onOpen = () => this.arrive(d);
    if (!manual) wire.onIce = (list) => this.meet?.send('ice', { to, dial: id, list });
    return d;
  }
  /** つなぎかけをやめる。すでにやめたものなら false */
  private forget(d: Dial | null): boolean {
    if (!d || (d !== this.dial && d !== this.hand)) return false;
    if (d.manual) this.hand = null;
    else this.dial = null;
    d.wire.close();
    return true;
  }

  /** つなぎかけが、うまくいかなかった */
  private missed(d: Dial): void {
    if (!this.forget(d)) return;
    if (!this.partner) {
      if (d.manual || (d.answered && ++this.tries >= TRIES)) this.set('failed', 'ice');
      else if (!d.answered && this.state === 'connecting') this.set('waiting'); // 返事がないのは、相手がいなくなったから
    }
    this.call(); // 相手がいれば返事が来て、もう一度つなぎに行く
  }

  private async offer(to: string): Promise<void> {
    this.forget(this.dial);
    const d = (this.dial = this.newDial(randomId(8), to, false));
    this.dials++;
    try {
      await d.wire.offer();
      this.say(d, 'offer');
    } catch {
      this.missed(d);
    }
  }
  private async onOffer(l: Letter): Promise<void> {
    if (l.to !== this.inst) return;
    if (this.dial?.id === l.dial) {
      this.resend(this.dial!); // こちらの返事が届いていない
      return;
    }
    if (l.from === this.heard.from && l.n <= this.heard.n) return;
    this.heard = { from: l.from, n: l.n };
    this.found(l.from);
    this.forget(this.dial);
    const d = (this.dial = this.newDial(l.dial, l.from, false));
    d.answered = true;
    for (const s of this.stray) if (s.dial === d.id) d.wire.addIce(s.list);
    this.stray = [];
    try {
      await d.wire.answer(l.sdp);
      this.say(d, 'answer');
    } catch {
      this.missed(d);
    }
  }
  private say(d: Dial, k: 'offer' | 'answer'): void {
    if (this.dial !== d) return;
    d.said = { k, at: Date.now() };
    this.meet?.send(k, { to: d.to, dial: d.id, n: this.dials, sdp: d.wire.sdp });
  }
  private resend(d: Dial): void {
    if (d.said && Date.now() - d.said.at > RESEND) this.say(d, d.said.k);
  }
  private onAnswer(l: Letter): void {
    const d = this.dial;
    if (!d || d.id !== l.dial || d.answered) return;
    d.answered = true;
    d.wire.accept(l.sdp).catch(() => this.missed(d));
  }
  private onIce(l: Letter): void {
    if (!Array.isArray(l.list)) return;
    if (this.dial?.id === l.dial) this.dial!.wire.addIce(l.list);
    else if (this.stray.push(l) > 20) this.stray.shift();
  }

  /** WebRTC の線が開いた。前の線が残っていれば乗り換える */
  private arrive(d: Dial): void {
    const other = d.manual ? this.dial : this.hand;
    this.dial = this.hand = null;
    other?.wire.close();
    this.openAt = Date.now();
    this.greeted = false;
    this.card = { inst: this.inst, who: this.me, sure: this.sure, age: Date.now() - this.since };
    this.rtc ??= this.makeLink();
    this.rtc.attach(d.wire, JSON.stringify(this.card));
  }
  private makeLink(): RtcLink {
    const rtc = new RtcLink();
    rtc.onFast = (d) => this.port.state === 'open' && this.port.onFast?.(d);
    rtc.onSafe = (s) => this.onSafe(s);
    rtc.onReady = (fresh, note) => {
      if (fresh) this.port.clear();
      this.meetCard(JSON.parse(note));
      this.greet();
    };
    rtc.onState = (s) => {
      if (s === 'lost') this.onLost(rtc.cause);
      else if (s === 'open' && this.greeted) this.settle(); // 作り直す前に、自然に戻った
    };
    return rtc;
  }

  // ---- つながった後 ----

  private meetCard(theirs: Card): void {
    const mine = this.card!;
    this.peer = theirs.inst;
    if (leads(mine, theirs)) this.me = mine.sure ? mine.who : 0;
    else this.me = theirs.sure && theirs.who === 1 ? 0 : 1;
    this.sure = 2;
  }
  private greet(): void {
    this.rtc?.sendSafe('G' + JSON.stringify({ ...this.profile, build: this.o.build, live: this.o.live?.() ?? -1 }));
  }

  private onSafe(s: string): void {
    const kind = s[0];
    const body = s.slice(1);
    if (kind === 'S') this.port.deliver(body);
    else if (kind === 'M') this.onMessage?.(JSON.parse(body));
    else if (kind === 'G') this.onGreet(JSON.parse(body));
    else if (kind === 'B') this.rtc?.drop('left');
  }

  private onGreet(g: Partner): void {
    this.partner = g;
    if (g.build !== this.o.build) {
      // こちらの挨拶が届いてから閉じる。先に閉じると、相手には「切れた」としか見えない
      const rtc = this.rtc!;
      this.rtc = null;
      rtc.onState = rtc.onReady = rtc.onSafe = rtc.onFast = null;
      setTimeout(() => rtc.close(), 1500);
      this.stop('failed', 'build');
      return;
    }
    if (this.memory && this.code) {
      Object.assign(this.memory, { code: codeText(this.code), who: this.me, slot: this.meet?.slot ?? this.memory.slot });
      if (!this.o.memory) write(this.memory);
    }
    const again = this.greeted && this.state === 'connected';
    this.greeted = true;
    this.settle();
    if (again) this.tell(); // 名前や見た目だけが変わった
  }
  private settle(): void {
    this.set('connected');
    this.port.set('open');
  }
  private onLost(why: Cause): void {
    this.port.set('lost');
    if (this.partner) this.set('lost', why);
    else if (this.state === 'connecting') this.set('waiting');
    this.meet?.nudge(); // 回線が変わったのなら、待ち合わせの路も切れているかもしれない
    this.call();
  }

  /** 相方に好きなデータ(JSON)を送る。順番どおり届く。つながっていなければ、つながったときに届く */
  send(m: unknown): void {
    this.rtc?.sendSafe('M' + JSON.stringify(m));
  }
  /** 名前・見た目・進行データを変える。つながっていれば相方にも伝わる(相方の subscribe が呼ばれる) */
  setProfile(p: Partial<Profile>): void {
    Object.assign(this.profile, p);
    if (this.state === 'connected') this.greet();
  }

  // ---- 手動の手順(サーバーなし) ----
  // 部屋に入ったまま使ってもよい。自動の待ち合わせも続け、先につながった方を使う。
  // 投げるエラーの message は、そのまま画面に出せる。

  /** 招待コードを作る。相方に送って、返ってきたコードを finish() に渡す */
  async invite(): Promise<string> {
    const d = this.startManual();
    await d.wire.offer();
    await d.wire.gathered();
    return packCode('invite', d.wire.sdp);
  }
  /** 招待コードを受け取った側。返事のコードを作る。相方に送ったら、つながるのを待つだけ */
  async reply(pasted: string): Promise<string> {
    const c = readCode(pasted, 'invite');
    const d = this.startManual();
    await d.wire.answer(c.sdp);
    await d.wire.gathered();
    this.found(c.sdp);
    // 相方がコードを貼るまで何分もかかると、こちらの呼びかけは止まってしまう。候補を入れ直して続けさせる
    const again = setInterval(() => (this.hand === d ? d.wire.addIce(c.candidates) : clearInterval(again)), 4000);
    return packCode('reply', d.wire.sdp, markOf(c.sdp));
  }
  /** 招待した側。返事のコードを渡すとつながる */
  async finish(pasted: string): Promise<void> {
    const c = readCode(pasted, 'reply');
    const d = this.hand;
    if (this.open || d?.answered) return; // 待っている間に自動でつながった、または2度貼った
    if (!d) throw new CodeError('late');
    if (c.re !== markOf(d.wire.sdp)) throw new CodeError('other');
    d.answered = true;
    this.found(c.sdp);
    await d.wire.accept(c.sdp);
    setTimeout(() => this.missed(d), DIAL_LIMIT * 2);
  }
  private startManual(): Dial {
    if (!this.usable()) throw new Error(this.message);
    if (!this.meet && !this.partner) this.since = Date.now(); // 部屋に入らずに始めた
    this.forget(this.hand);
    if (!this.partner) this.set('waiting');
    return (this.hand = this.newDial('', '', true));
  }
}
