// 1-2 の自動操作
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { aite, color, hop, leap, opened, to, warn } from './kit.ts';

const still = (b: Bot): boolean => Math.abs(b.mate.vx) < 0.4 && b.mate.on > 0;
/** 柏手1回 */
function* clap(b: Bot): BotGen {
  yield* b.until(() => b.ground && !b.me.lock && !b.me.cd, '', 200);
  yield* b.tap('C');
  yield* b.wait(20);
}

/** 列 c の餅を取りに行く */
function* take(b: Bot, c: number): BotGen {
  for (let n = 0; n < 5 && b.me.hold < 0; n++) {
    const g = to(b, c);
    for (let r = g.next(); !r.done && b.me.hold < 0; r = g.next()) yield r.value as number;
    yield* b.wait(6);
  }
}

// ① 障子 [列, 色]
const SHOJI: [number, 0 | 1][] = [[10, 0], [14, 1], [18, 0], [22, 1], [24, 0]];
function* carry1(b: Bot): BotGen {
  yield* b.go(6.8);
  yield* b.until(() => b.me.hold >= 0, 'R', 200, '餅');
  for (const [c, q] of SHOJI) {
    yield* b.go(c - 0.5);
    yield* color(b, (1 - q) as 0 | 1);
    yield* b.react();
    yield* b.run(c + 1.5);
  }
  yield* b.until(() => b.me.hold < 0, 'R', 300, '台');
  yield* to(b, 41.3);
}
function* open1(b: Bot): BotGen {
  for (const [c, q] of SHOJI) {
    yield* b.waitMate((x) => Math.abs(x.mateCol - (c - 0.5)) < 0.3 && still(x));
    if (b.s.flip === q) yield* clap(b);
    yield* b.waitMate((x) => x.mateCol > c + 1.3);
  }
}

// ② 渡る人の5回の跳躍
function* hop5(b: Bot): BotGen {
  yield* b.until(() => !warn(b) && b.s.flip === 0 && still(b), '', 400, '朱');
  yield* leap(b, 7.8, 11.4);
  for (const [e, t] of [[12.4, 16.2], [17.4, 21.2], [22.4, 26.2], [27.4, 31.6]]) {
    yield* b.until(() => !warn(b) && b.s.flip === 0 && b.mate.on > 0 && !b.mate.cd, '', 400, '合い');
    yield* to(b, e);
    yield* b.jumpTo(t);
  }
}

// ③ 矢が x に届くまでのフレーム
function nextHit(b: Bot): number {
  let m = 999;
  const x = b.me.x + b.me.w / 2;
  for (const a of b.s.e) {
    if (a.t !== 'arrow' || a.gone) continue;
    const d = ((x - (a.x + a.w / 2)) * Math.sign(a.vx) - 26) / Math.abs(a.vx);
    if (d > -14 && d < m) m = Math.max(0, d);
  }
  return m;
}
const hitMate = (b: Bot): number => {
  let m = 999;
  const x = b.mate.x + b.mate.w / 2;
  for (const a of b.s.e) if (a.t === 'arrow' && !a.gone) {
    const d = ((x - (a.x + a.w / 2)) * Math.sign(a.vx) - 26) / Math.abs(a.vx);
    if (d > -14 && d < m) m = Math.max(0, d);
  }
  return m;
};

// ④ 段の右端と、次の床の色(-1=ふつうの床)
const STEPS: [number, number][] = [[5, 1], [10, 0], [15, 1], [20, -1]];
function* walkDown(b: Bot): BotGen {
  for (const [e] of STEPS) {
    yield* b.go(e - 1.2);
    yield* b.waitMate((x) => still(x) && !x.mate.cd);
    yield* b.wait(8);
    yield* b.until(() => !b.ground, 'R', 200, '落ちる');
    yield* b.hold('R', 10);
    yield* b.until(() => b.ground, '', 200, '着地');
  }
}
function* clapDown(b: Bot): BotGen {
  for (const [e, q] of STEPS) {
    if (q < 0) return;
    // 端へ歩き出したら打つ
    yield* b.until(() => b.mateCol > e - 0.75 && b.mate.vx > 1 && b.mateRow < 21, '', 900, '歩き出し');
    if (b.s.flip !== q) yield* clap(b);
    yield* b.waitMate((x) => x.mateCol > e + 0.4 && x.mate.on > 0);
  }
}

// ⑤ 大餅つき
/** 端 edge から飛び込んで、餅の inCol を踏み、はね返って home に着地 */
function* dive(b: Bot, edge: number, inCol: number, home: number): BotGen {
  const e = b.ent('omochi');
  const lf = e.lf;
  const j = b.jit;
  const d = edge > b.col ? 'R' : 'L';
  if (Math.abs(edge - b.col) < 1.2) yield* b.go(edge - (inCol > edge ? 1.6 : -1.6));
  yield* b.run(edge);
  yield* b.react(d);
  b.jit = 0;
  for (let k = 0; k < 300; k++) {
    const hit = e.lf !== lf;
    if (k > 6 && b.ground) break;
    const dx = ((hit ? home : inCol) - b.col) * 32;
    const v = b.me.vx;
    const a = dx - v * Math.abs(v) * 0.9;
    const key = Math.abs(a) < 3 && Math.abs(v) < 1 ? '' : a > 0 ? 'R' : 'L';
    yield word(...key, ...(k < 30 && !hit ? 'A' : ''));
  }
  b.jit = j;
  yield* b.go(home);
}
/** 餅つき。side=-1 左の台 1 右の台 */
function* petta(b: Bot, side: -1 | 1): BotGen {
  const e = b.ent('omochi');
  const home = side < 0 ? 7.6 : 20.4;
  for (let t = 0; e.st === 0; t++) {
    if (t > 6000) return;
    const mine = e.last === 1 - b.i && b.s.f - e.lf > 60;
    if (warn(b) > 0 && b.s.x.flip.by !== b.i && b.ground && !b.me.lock && !b.me.cd) yield* clap(b);
    else if (mine && still(b) && !b.mate.lock && b.s.flip === 0 && !warn(b) && Math.abs(b.mateCol - (28 - home)) < 0.7) yield* dive(b, side < 0 ? 9.7 : 18.3, side < 0 ? 12.4 : 15.6, home);
    else yield 0;
  }
}

/** 先に着いた人(右にいる人)が餅を踏み越えて右の台へ。もう1人は左の台へ */
function* tsuki(b: Bot): BotGen {
  yield* b.until(() => b.ground && b.mate.on > 0, '', 200);
  if (b.col > b.mateCol) {
    yield* b.go(4.2);
    yield* b.until(() => still(b) && Math.abs(b.mateCol - 2.4) < 0.3 && b.s.flip === 0 && !warn(b), '', 900, '朱');
    yield* b.wait(10);
    yield* to(b, 7);
    yield* dive(b, 10, 14.7, 20);
    yield* petta(b, 1);
    yield* b.wait(40);
    yield* b.until(() => still(b) && b.s.flip === 0 && !warn(b) && !b.mate.cd, '', 900, '朱');
    yield* leap(b, 18.3, 15);
    yield* b.until(() => b.ent('omochi').st === 3, '', 900, 'せり上がり');
    yield* to(b, 33.2);
  } else {
    yield* b.go(2.4);
    yield* b.wait(20);
    if (b.s.flip === 1) yield* clap(b);
    yield* aite(b, () => b.mateCol > 17.8 && b.mate.on > 0);
    yield* to(b, 7.6);
    yield* petta(b, -1);
    yield* aite(b, () => b.mate.on === 2);
    yield* leap(b, 9.7, 13);
    yield* b.until(() => b.ent('omochi').st === 3, '', 900, 'せり上がり');
    yield* to(b, 32.2);
  }
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) { yield* carry1(b); },
    *z(b) {
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* open1(b);
      yield* b.waitMate((x) => x.mate.hold < 0);
      for (const [c, q] of SHOJI) {
        yield* to(b, c - 0.5);
        if (b.s.flip === q) yield* clap(b);
        yield* b.until(() => b.s.flip !== q && !warn(b), '', 200);
        yield* b.run(c + 1.5);
      }
      yield* to(b, 40.1);
    },
  },
  {
    *m(b) {
      yield* b.waitMate((x) => still(x) && Math.abs(x.mateCol - 2.5) < 0.4);
      yield* hop5(b);
      yield* to(b, 34);
      yield* aite(b, () => b.mateCol > 31 && b.mate.on > 0);
      yield* to(b, 45);
    },
    *z(b) {
      yield* to(b, 2.5);
      if (b.s.flip === 1) yield* clap(b);
      yield* aite(b, () => b.mateCol > 31.5 && b.mate.on > 0);
      yield* b.wait(10);
      yield* hop5(b);
      yield* to(b, 43.8);
    },
  },
  {
    // ヅレが餅で上、ミチが下
    *z(b) {
      yield* take(b, 7.5);
      for (let n = 0; n <= 5; n++) {
        yield* b.go(8 + n * 5);
        if (n === 5) break;
        yield* b.until(() => b.s.flip === n % 2 && !warn(b) && hitMate(b) > 64, '', 1500, '声');
        yield* b.react();
      }
      yield* b.until(() => b.me.hold < 0, 'R', 400, '台');
      yield* to(b, 50);
    },
    *m(b) {
      yield* b.go(6.8);
      yield* b.until(() => b.row > 12 && b.ground, 'DA', 200, '下へ');
      yield* b.go(20.5);
      for (let t = 0; b.sig('dai3') === 0; t++) {
        if (t > 4000) return;
        const n = nextHit(b);
        const c = (b.mateCol - 8) / 5;
        const wait = Math.abs(c - Math.round(c)) < 0.08 && still(b);
        if (n < 6 + b.jit && b.ground) yield* b.jumpTo(20.5, { hold: 14 });
        else if (n > 90 && wait && c < 4.5 && !warn(b) && !b.me.cd && b.s.flip !== Math.round(c) % 2) yield* clap(b);
        else yield 0;
      }
      while (nextHit(b) < 150) {
        if (nextHit(b) < 6 + b.jit && b.ground) yield* b.jumpTo(20.5, { hold: 14 });
        else yield 0;
      }
      yield* leap(b, 30.8, 34.6);
      yield* to(b, 38.5);
      yield* hop(b, 40.8);
      yield* hop(b, 37.2);
      yield* hop(b, 37.2);
      yield* to(b, 51.2);
    },
  },
  {
    *m(b) {
      yield* take(b, 4.2);
      yield* walkDown(b);
      yield* b.until(() => b.me.hold < 0, 'R', 400, '台');
      yield* b.go(28);
      yield* clapDown(b);
      yield* to(b, 43);
    },
    *z(b) {
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* to(b, 1.4);
      yield* clapDown(b);
      yield* b.waitMate((x) => x.mate.hold < 0 && Math.abs(x.mateCol - 28) < 0.4);
      if (b.s.flip === 1) yield* clap(b);
      yield* walkDown(b);
      yield* to(b, 42);
    },
  },
  {
    *m(b) { yield* tsuki(b); },
    *z(b) { yield* tsuki(b); },
  },
];
