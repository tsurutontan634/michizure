// 1-5 の自動操作。列は地図のまま(設計の x + 4)
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { aite, color, fix, hop, liftOff, liftUp, seno2, shaku, to, warn } from './kit.ts';

type P2 = [number, number];
const still = (b: Bot): boolean => b.ground && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3 && !warn(b);
function* calm(b: Bot): BotGen {
  yield* b.until(() => still(b), '', 400, '落ち着く');
}
/** すり抜け床を下から抜けて、列 c・行 r まで上がる。相方の頭にぶつかったら、もう一度 */
function* climb(b: Bot, c: number, r: number): BotGen {
  for (let n = 0; n < 6 && (b.row > r + 0.3 || !b.ground); n++) {
    yield* b.until(() => b.ground, '', 200);
    if (b.row < r + 0.3) return;
    yield* to(b, c);
    yield* hop(b, c);
    yield* b.wait(8);
  }
}
function* dan(b: Bot): BotGen {
  const P: P2[] = [[4, 10], [12, 15], [18, 21], [23, 25], [18, 21], [12, 15], [5, 10]];
  yield* calm(b);
  for (let i = 0; i + 1 < P.length; i++) yield* seno2(b, P[i], P[i + 1], i === 2 ? [0.7, 2] : undefined);
}
/** ②の半分。3回跳ぶ */
function* three(b: Bot, P: P2[], last: number): BotGen {
  const d = P[1][0] > P[0][0] ? 1 : -1;
  for (let i = 0; i < 3; i++) {
    yield* to(b, d > 0 ? P[i][1] + 0.6 : P[i][0] + 0.4);
    if (i === 0) yield* fix(b, 1);
    yield* hop(b, i === 2 ? last : (P[i + 1][0] + P[i + 1][1] + 1) / 2);
  }
}
const UP1: P2[] = [[5, 10], [12, 14], [16, 18], [20, 24]];
const UP2: P2[] = [[20, 24], [16, 18], [12, 14], [5, 10]];
const P154: [number, number, number][] = [[4, 7, 0], [9, 11, 2], [13, 15, 4], [17, 19, 6], [21, 24, 8], [17, 19, 11], [13, 15, 13], [6, 11, 15]].map(([a, b, h]) => [a, b, 17 - h]);
function* paint(b: Bot, side: number): BotGen {
  yield* climb(b, b.i ? 9.4 : 7.4, 20);
  yield* calm(b);
  if (b.i === 0) yield* fix(b, 0);
  yield* to(b, side < 0 ? 8.4 : 21.6);
  yield* b.waitMate((q) => Math.abs(q.mateCol - (side < 0 ? 21.6 : 8.4)) < 0.3 && Math.abs(q.mate.vx) < 0.3);
  yield* b.wait(20);
  yield* b.jumpTo(side < 0 ? 10 : 20);
  yield* b.waitMate((q) => q.mateRow < 17.2 && !!q.mate.on && !warn(q));
  yield* b.go(side < 0 ? 10.5 : 19.5);
  yield* b.waitMate((q) => Math.abs(q.mateCol - (side < 0 ? 19.5 : 10.5)) < 0.3 && Math.abs(q.mate.vx) < 0.3);
  yield* b.wait(20);
  yield* b.react();
  yield* b.hold('A', 20);
  yield* b.until(() => b.row < 7.2 && b.ground, '', 900, '巻き上がる');
  yield* to(b, 15.5);
}

export const SOLVE: SecSolve[] = [
  { *m(b) { yield* dan(b); yield* b.wait(20); yield* climb(b, 7, 0); }, *z(b) { yield* dan(b); yield* b.waitMate((q) => q.mateRow < 0.2 && !!q.mate.on); yield* b.wait(10); yield* climb(b, 9, 0); yield* to(b, 7.9); } },
  {
    *m(b) {
      yield* climb(b, 7, 12);
      yield* calm(b);
      yield* color(b, 1);
      yield* three(b, UP1, 23.4);
      yield* b.waitMate((q) => q.mateRow < 6.2 && q.mateCol > 19.6 && !!q.mate.on);
      yield* calm(b);
      if (b.s.flip === 0) yield* b.tap('C');
      // 先に着いた人から、残りの半分も1人ずつ
      yield* b.waitMate((q) => q.mateRow < -0.8 && !!q.mate.on && !warn(q));
      yield* b.wait(10);
      if (b.s.flip === 0) yield* b.tap('C');
      yield* color(b, 1);
      yield* three(b, UP2, 9.6);
      yield* to(b, 7.8);
    },
    *z(b) {
      yield* climb(b, 9, 12);
      yield* b.waitMate((q) => q.mateRow < 6.2 && q.mateCol > 19.6 && !!q.mate.on);
      yield* calm(b);
      if (b.s.flip === 0) yield* b.tap('C');
      yield* color(b, 1);
      yield* three(b, UP1, 21);
      yield* color(b, 1);
      yield* three(b, UP2, 7);
      yield* to(b, 6.8);
    },
  },
  {
    // ミチが下、ヅレが上
    *m(b) {
      yield* to(b, 17.5);
      yield* calm(b);
      yield* liftUp(b);
      yield* b.until(() => b.mateCol > 18 && b.mateRow < 5.2 && b.mate.on > 0 && b.ground, '', 400, '上に着く');
      yield* to(b, 14);
      yield* b.wait(20);
      if (b.s.flip === 1) yield* b.tap('C');
      yield* aite(b, () => b.mateRow < -0.8 && b.mateCol < 9 && b.mate.on > 0 && !warn(b));
      yield* to(b, 9.2);
      yield* hop(b, 6.6);
      yield* b.until(() => b.row < -0.8 && b.ground, '', 400, '昇降台');
      yield* to(b, 7.2);
    },
    *z(b) {
      yield* b.waitMate((q) => Math.abs(q.mateCol - 17.5) < 0.2 && Math.abs(q.mate.vx) < 0.3);
      yield* to(b, 16.3);
      yield* liftOff(b, 19.4);
      yield* b.waitMate((q) => Math.abs(q.mateCol - 14) < 0.3 && Math.abs(q.mate.vx) < 0.3);
      yield* b.wait(40);
      yield* color(b, 0);
      for (const [ex, tx] of [[18.3, 15.4], [14.3, 10.6], [9.3, 6.4]]) {
        yield* to(b, ex);
        yield* b.until(() => !warn(b) && !b.mate.lock && !b.mate.cd, '', 200);
        yield* b.wait(6);
        yield* hop(b, tx);
      }
      yield* to(b, 4.6);
    },
  },
  { *m(b) { yield* calm(b); if (b.s.flip === 1) yield* b.tap('C'); yield* shaku(b, P154, 'v'); yield* climb(b, 7.4, 0); yield* to(b, 7.9); }, *z(b) { yield* shaku(b, P154, 'v'); yield* climb(b, 9.4, 0); yield* to(b, 9); } },
  { *m(b) { yield* paint(b, -1); }, *z(b) { yield* paint(b, 1); } },
];
