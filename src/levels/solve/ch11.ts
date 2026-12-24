// 無限塔の自動操作。部屋の型ごとに1組書き、左右反転・縄・目はそのまま同じ手順で通す。
// 高さ h は「その階の床の上面を0」とするタイル数。列は反転していない地図の数え方
import { word } from '../../core/pad.ts';
import { T } from '../../plat/consts.ts';
import { Bot, BotStuck } from '../../plat/bot.ts';
import type { BotGen, SecSolve } from '../../plat/bot.ts';
import type { PlatState } from '../../plat/state.ts';
import { chOf, floorsOf } from '../ch11.ts';
import type { Floor } from '../ch11.ts';

export const SOLVE: Record<string, SecSolve[]> = {};

/** 2人の自動操作が「声をかけ合う」ための札 */
type Say = Record<string, any>;
const SAY = new WeakMap<PlatState, Say[]>();
const sayOf = (s: PlatState, sec: number): Say => {
  let a = SAY.get(s);
  if (!a) SAY.set(s, (a = []));
  return (a[sec] ??= {});
};

class TB extends Bot {
  mir = false;
  /** 部屋での役。0=左にいた人(手順の m) 1=右にいた人(z) */
  ro: 0 | 1 = 0;
  R = 0;
  rseed = 1;
  init(mir: boolean, seed: number): this {
    this.mir = mir;
    this.R = this.lv.secs[this.sec].h / T;
    this.rseed = (seed * 7793 + this.sec * 131 + this.i * 17 + 5) >>> 0;
    this.ro = this.col < this.mateCol ? 0 : 1;
    return this;
  }
  private mx(c: number): number { return this.mir ? 30 - c : c; }
  get col(): number { return this.mx((this.me.x + this.me.w / 2) / T - this.ox); }
  get mateCol(): number { return this.mx((this.mate.x + this.mate.w / 2) / T - this.ox); }
  get h(): number { return this.R - 1 - this.row; }
  get mh(): number { return this.R - 1 - this.mateRow; }
  get H(): number { return this.R; }
  /** 部屋の向きに合わせたキー */
  w(...k: string[]): number { return word(...(this.mir ? k.map((c) => (c === 'L' ? 'R' : c === 'R' ? 'L' : c)) : k)); }
  j(a: number, b: number): number {
    this.rseed = (Math.imul(this.rseed, 1664525) + 1013904223) >>> 0;
    return Math.round(a + (this.rseed / 4294967296) * (b - a));
  }
  *go(c: number, o: any = {}): BotGen { yield* super.go(this.mx(c), o); }
  *jumpTo(c: number, o: any = {}): BotGen { yield* super.jumpTo(this.mx(c), o); }
  /** 高さ y・列 c へ跳ぶ(すり抜け床を下から抜けて乗るのも可)。失敗したら数回やり直す */
  *up(c: number, y: number): BotGen {
    for (let n = 0; n < 6; n++) {
      if (this.ground && this.h > y - 0.3 && this.h < y + 1.2) return; // 上の階の昇降台やシーソーの上に出ることもある
      yield* this.jumpTo(c);
      yield 0;
      yield 0;
    }
    throw new BotStuck(`up(${c},${y}) 届かない 今(${this.col.toFixed(1)},${this.h.toFixed(1)})`);
  }
  *lag(a = 5, b = 25): BotGen { yield* this.wait(this.j(a, b)); }
  /** いちばん上の足場で相方を待ち、次の階の灯籠まで。先に着いた方は奥へ詰めて、相方の場所を空ける */
  *exit(from = -1): BotGen {
    const H = this.H;
    if (from >= 0) {
      // 同じ棚で、出口に近い方が先に行く
      for (let k = 0; k < 400 && Math.abs(this.mh - this.h) < 1 && Math.abs(this.mateCol - from) < Math.abs(this.col - from); k++) yield 0;
      yield* this.go(from);
    }
    if (!this.ground || Math.abs(this.h - (H - 3)) > 0.3) yield* this.up(from > 18 ? 17.6 : from >= 0 && from < 11 ? 11.6 : 14.5 + (this.ro ? 1.4 : -1.4), H - 3);
    const side = (c: number) => (c > 14.5 ? 1 : -1);
    const mine = side(this.col);
    // 相方が同じ側から来るなら奥へ。もう上にいるなら、相方のいない側へ
    const at = this.mh < H - 3.2 ? (side(this.mateCol) === mine ? -mine : mine) : -side(this.mateCol);
    const c = 14.5 + at * 1.4;
    yield* this.go(c);
    for (let k = 0; k < 900 && this.mh < H - 3.2; k++) yield 0;
    yield* this.lag();
    yield* this.up(c, H);
    const nx = this.lv.secs[this.sec + 1].spawn;
    const lan = (nx[0].x + nx[1].x) / 2;
    // 先にいる方が奥へ詰める(せまい灯籠の前で、通せんぼしないように)
    while (true) {
      const at = this.me.x + this.me.w / 2;
      const left = at < this.mate.x + this.mate.w / 2;
      const dx = lan + (left ? -14 : 14) - at;
      yield Math.abs(dx) < 4 ? 0 : word(dx > 0 ? 'R' : 'L');
    }
  }
  /** 往復する昇降台に乗って高さ y まで */
  *lift(c: number, y: number): BotGen {
    yield* this.go(c);
    for (let k = 0; k < 900 && this.h < y - 0.06; k++) yield 0;
    if (this.h < y - 0.1) throw new BotStuck(`昇降台に乗れない ${this.h.toFixed(1)}`);
  }
}
type RG = (b: TB, S: Say) => BotGen;
const fail = (s: string): never => { throw new BotStuck(s); };
const liftY = (b: TB): number => b.s.e.find((e) => e.t === 'mover' && e.sec === b.sec)!.y;

function* fly(b: TB): BotGen {
  for (let k = 0; k < 500 && b.h < 8.6; k++) yield b.w(b.col < 25.5 ? 'R' : b.col > 26.4 ? 'L' : '');
  for (let k = 0; k < 200 && !(b.ground && b.h > 6.8); k++) yield b.w(b.col > 21.6 ? 'L' : '');
  if (b.h < 6.8) fail('風で上がれない');
}
function* stair(b: TB, d: number): BotGen {
  yield* b.up(20.9 + d, 3);
  yield* b.up(23.9 + d * 0.3, 6);
  yield* b.up(20.9 - d, 9);
  yield* b.up(17.4 - d, 10);
  yield* b.exit();
}
function* run3(b: TB, d: number): BotGen {
  yield* b.go(15.5 - d);
  yield* b.up(17.8 + d, 3);
  yield* b.go(20.3);
  yield* b.up(23.8 + d, 6);
  yield* b.go(23.6);
  yield* b.up(21.2 - d, 9);
  yield* b.exit(18.6);
}
function* spr(b: TB, S: Say, c: number, from: number, me: string, mate: string, lx: number): BotGen {
  yield* b.go(from);
  S[me] = 1;
  while (!S[mate]) yield 0;
  yield* b.wait(b.j(0, 14));
  for (let k = 0; k < 24; k++) yield b.w(c > b.col ? 'R' : 'L', k < 12 ? 'A' : '');
  for (let k = 0; k < 400 && !(b.sig(chOf(b.sec, 3)) > 0); k++) yield b.w(b.col < c - 0.15 ? 'R' : b.col > c + 0.15 ? 'L' : '');
  for (let k = 0; k < 60 && !b.ground; k++) yield b.w(c < 15 ? 'R' : 'L');
  yield* b.lift(lx, 8);
  yield* b.exit();
}
/** 昇降台の上で、近づくノコをよける: このまま上がるとぶつかるなら、手前で跳ねて台を止める */
function* ride(b: TB): BotGen {
  const SPD = 1.3;
  for (let k = 0; k < 3000; k++) {
    if (b.h > b.H - 4.2 && b.ground) return;
    let hop = false;
    if (b.ro === 0 && b.ground && b.mate.on)
      for (const e of b.s.e) {
        if (e.t !== 'saw' || e.sec !== b.sec) continue;
        const d = b.lv.ents[e.d];
        const saw = b.R - 1 - ((e.y + e.h / 2) / T - b.oy);
        const t0 = Math.max(0, ((saw - 1.75 - b.h) * T) / SPD - 6);
        const t1 = ((saw + 0.7 - b.h) * T) / SPD + 6;
        if (t1 < 0 || t0 > 22) continue;
        // t フレーム後のノコの位置(片道 L を往復)
        const L = Math.abs(d.path[1][0]) * T;
        const u0 = e.dir > 0 ? e.u : 2 * L - e.u;
        for (let t = Math.floor(t0); t <= t1 && !hop; t += 2) {
          const q = (u0 + d.spd * t) % (2 * L);
          const u = q < L ? q : 2 * L - q;
          const x = (e.bx + Math.sign(d.path[1][0]) * u) / T - b.ox;
          if (x > 12.4 && x < 16.6) hop = true;
          if (b.mir && x > 13.4 && x < 17.6) hop = true;
        }
        if (t0 === 0 && hop) hop = false; // もう中にいるなら、上がりきる方が早い
      }
    if (hop) {
      yield b.w('A');
      yield 0;
    } else yield 0;
  }
  fail(`昇降台で時間切れ h${b.h.toFixed(1)}`);
}
/** そろって跳ぶ梯子 */
function* ladder(b: TB, S: Say): BotGen {
  const i = b.ro;
  const X = (c: number) => (i ? 30 - c : c);
  const me = i ? 'z' : 'm';
  const mate = i ? 'm' : 'z';
  const st: [number, number, number][] = [[5.8, 8.6, 3], [7.6, 5.0, 6], [5.4, 8.2, 9]];
  for (let n = 0; n < 3; n++) {
    const [from, to, y] = st[n];
    yield* b.go(X(from));
    S[me + n] = 1;
    while (!S[mate + n]) yield 0;
    yield* b.wait(20 + b.j(0, 6));
    yield* b.jumpTo(X(to));
    if (Math.abs(b.h - y) > 0.2) fail(`段${n + 1} h${b.h.toFixed(1)}`);
  }
  yield* b.go(X(10.5));
  S[me + 'e'] = 1;
  while (!S[mate + 'e']) yield 0;
  yield* b.wait(20 + b.j(0, 6));
  yield* b.exit(X(10.5));
}

export const PLAY: Record<string, { m: RG; z: RG }> = {
  kata: {
    *m(b, S) {
      while (!S.base) yield 0;
      yield* b.lag();
      yield* b.jumpTo(b.mateCol);
      yield* b.lag(8, 18);
      yield* b.up(5, 4);
      yield* b.lag();
      yield* b.go(5.5);
      S.up = 1;
      yield* b.lag();
      while (!S.two) yield 0;
      yield* b.lag(20, 40);
      yield* b.go(6.4);
      for (let k = 0; k < 400 && !(liftY(b) <= (b.R - 1 - 3.9 + b.oy) * T); k++) yield 0;
      yield* b.go(8.3);
      yield* b.up(b.s.rules.rope ? 9.3 : 9.7, 6);
      yield* b.exit(b.s.rules.rope ? -1 : 10.3);
    },
    *z(b, S) {
      yield* b.go(7.6);
      S.base = 1;
      while (!S.up) yield 0;
      yield* b.lift(8, 4);
      yield* b.up(10.3, 6);
      S.two = 1;
      // 縄でつながっているときは、相方が上がってくるまで先へ行かない(行くと引きずり落とす)
      if (b.s.rules.rope) yield* b.until(() => b.mh > 5.8 && !!b.mate.on, '', 900, '縄');
      yield* b.exit(10.3);
    },
  },
  omoi: {
    *m(b, S) {
      yield* b.go(3.6);
      while (!S.on) yield 0;
      yield* b.lag(0, 12);
      yield* run3(b, 0);
    },
    *z(b, S) {
      yield* b.go(4.5);
      const e = b.s.e.find((q) => q.t === 'btn' && q.sec === b.sec)!;
      yield* b.until(() => e.id >= 0 && !!b.s.e.find((q) => q.id === e.id)?.down, '', 900, '踏み板');
      yield* b.wait(6);
      S.on = 1;
      yield* run3(b, 1);
    },
  },
  yukado: {
    *m(b, S) {
      yield* b.go(7.5);
      while (!S.a) yield 0;
      yield* b.lag();
      yield* b.go(4.5);
      yield* b.up(4.5, 2);
      while (!S.b1) yield 0;
      yield* b.wait(20);
      yield* b.go(5.3);
      yield* b.jumpTo(6.5);
      yield* b.go(6.5);
      if (b.h < 4.8) fail(`左1 ${b.h.toFixed(1)}`);
      S.d1 = 1;
      while (!S.c) yield 0;
      yield* b.lag();
      yield* b.go(10.5);
      yield* b.up(10.5, 7);
      while (!S.e1) yield 0;
      yield* b.wait(20);
      yield* b.go(11.3);
      yield* b.jumpTo(12.7);
      if (b.h < 9.8) fail(`左2 ${b.h.toFixed(1)}`);
      S.top = 1;
      yield* b.exit();
    },
    *z(b, S) {
      yield* b.go(25.5);
      yield* b.up(25.5, 2);
      yield* b.wait(15);
      yield* b.go(24.6);
      yield* b.jumpTo(23.2);
      if (b.h < 4.8) fail(`右1 ${b.h.toFixed(1)}`);
      S.a = 1;
      yield* b.go(21.5);
      S.b1 = 1;
      while (!S.d1) yield 0;
      yield* b.wait(20);
      yield* b.go(19.5);
      yield* b.up(19.5, 7);
      yield* b.go(20.4);
      yield* b.jumpTo(21.8);
      if (b.h < 9.8) fail(`右2 ${b.h.toFixed(1)}`);
      S.c = 1;
      yield* b.go(22.5);
      S.e1 = 1;
      while (!S.top) yield 0;
      yield* b.exit();
    },
  },
  bane: {
    *m(b, S) { yield* spr(b, S, 4.5, 6.3, 'mr', 'zr', 13.7); },
    *z(b, S) { yield* spr(b, S, 25.5, 23.7, 'zr', 'mr', 16.3); },
  },
  taiho: {
    *m(b, S) {
      yield* b.go(6.5, { tol: 0.4 });
      while (!S.shot) yield 0;
      for (let k = 0; k < 160 && !(b.ground && b.h > 5); k++) yield b.w(k > 24 && b.col < 10 ? 'R' : '');
      if (b.h < 5.8) fail(`大砲で届かない ${b.h.toFixed(1)}`);
      yield* b.go(12.5);
      S.lift = 1;
      yield* b.lag();
      yield* b.exit();
    },
    *z(b, S) {
      while (b.mate.lock === 0) yield 0;
      yield* b.go(7.8, { tol: 0.3 });
      yield* b.lag(20, 50);
      S.shot = 1;
      yield* b.tap('B');
      while (!S.lift) yield 0;
      yield* b.lift(25.5, 6);
      yield* b.lag();
      yield* b.go(23);
      yield* b.exit(19.6);
    },
  },
  uchiage: {
    *m(b, S) {
      yield* b.up(3.5, 2);
      yield* b.lag();
      yield* b.go(4.4);
      yield* b.up(7.2, 5);
      yield* b.go(9.4);
      while (!S.ready) yield 0;
      yield* b.lag(10, 30);
      yield* b.jumpTo(12.9);
      while (!S.lift) yield 0;
      yield* b.lift(27.5, 7);
      yield* b.lag();
      yield* b.go(25.3);
      yield* b.exit(20.6);
    },
    *z(b, S) {
      yield* b.go(19);
      yield* b.jumpTo(17.2);
      yield* b.go(17.2);
      S.ready = 1;
      while (b.ground) yield 0;
      for (let k = 0; k < 200 && !b.ground; k++) yield b.w(b.col < 21.2 ? 'R' : b.col > 22.2 ? 'L' : '');
      if (b.h < 6.8) fail(`打ち上げ失敗 h${b.h.toFixed(1)}`);
      yield* b.go(24.5);
      S.lift = 1;
      yield* b.exit(20.6);
    },
  },
  kaze: {
    *m(b, S) {
      yield* b.go(4.5);
      S.on = 1;
      while (!S.sw) yield 0;
      yield* b.lag(20, 40);
      yield* fly(b);
      S.two = 1;
      yield* b.exit(19.6);
    },
    *z(b, S) {
      while (!S.on) yield 0;
      yield* b.lag();
      yield* fly(b);
      yield* b.go(20.5);
      S.sw = 1;
      while (!S.two) yield 0;
      yield* b.lag(20, 40);
      yield* b.exit(19.6);
    },
  },
  futari: {
    *m(b) {
      yield* b.go(12);
      yield* b.jumpTo(13.6, { hold: 7 });
      yield* b.go(13.6);
      yield* ride(b);
      yield* b.exit();
    },
    *z(b) {
      yield* b.go(17);
      yield* b.jumpTo(15.2, { hold: 7 });
      yield* b.go(15.2);
      yield* ride(b);
      yield* b.exit();
    },
  },
  kuzure: {
    *m(b, S) {
      yield* b.go(19.2);
      while (!S.r) yield 0;
      yield* b.wait(b.j(0, 12));
      yield* stair(b, 0);
    },
    *z(b, S) {
      yield* b.go(18.3);
      S.r = 1;
      yield* b.wait(b.j(0, 12));
      yield* stair(b, 0.9);
    },
  },
  hashigo: { m: ladder, z: ladder },
};

/** 踊り場: 2人で鳥居へ */
function* landing(b: TB): BotGen {
  yield* b.lag();
  yield* b.go(23.5 + (b.ro ? 0.45 : -0.45));
}

/** 塔の1本(id = tw-種-何本目)の自動操作。kinds を渡すと、その並びで作った検証用の塔に使う */
export function towerSolve(id: string, floors?: Floor[], seed = 1): SecSolve[] {
  let list = floors;
  if (!list) {
    const [, sd, part] = id.split('-').map(Number);
    list = floorsOf(sd, part);
  }
  const wrap = (p: { m: RG; z: RG }, mir: boolean) => {
    // 部屋に入ったとき左にいた人が m、右の人が z
    const f = function* (b: Bot): BotGen {
      const t = new TB(b.s, b.i, b.sec, 0).init(mir, seed);
      yield* (t.ro ? p.z : p.m)(t, sayOf(b.s, b.sec));
    };
    return { m: f, z: f };
  };
  return [...list.map((f) => wrap(PLAY[f.key], !!f.mir)), wrap({ m: landing, z: landing }, false)];
}
