// 6-3 をクリアする自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { down, fly, meet, part } from './air.ts';
import type { Gen } from './air.ts';

const same = (f: (b: Bot) => Gen): SecSolve => ({ m: f, z: f });
/** 花火がいまから n フレーム、開かないか */
const calm = (b: Bot, n: number, i: number): boolean => {
  const e = b.ent('hanabi', i);
  const [warn, on, every] = e.pil ? [60, 45, 240] : [90, 20, 240];
  const p = e.tm % every;
  return e.tm >= 0 && (p >= warn + on ? every - p + warn > n : p + n < warn);
};

export const SOLVE: SecSolve[] = [
  same(function* (b) {
    yield* meet(b, 7.5);
    yield* fly(b, [{ x: 29, y: 12, tol: 9 }]);
    yield* part(b);
    yield* b.go(38.6);
  }),
  same(function* (b) {
    // 行 = 18 - 設計の高さ
    yield* meet(b, 7.5);
    yield* fly(b, [
      { gate: 18, x: 21, y: 14.5, tol: 0.8 },
      { gate: 28, x: 31, y: 9.5, tol: 0.8 },
      { gate: 38, x: 41, y: 12.5, tol: 0.8 },
      { gate: 46, x: 54, y: 9, tol: 0.5 },
    ]);
    yield* part(b);
    yield* b.go(57);
    yield* b.jumpTo(59.4);
    yield* b.go(60.6);
  }),
  same(function* (b) {
    yield* meet(b, 7.5);
    yield* fly(b, [{ x: 17.4, y: 12, tol: 9 }]);
    yield* part(b);
    yield* b.go(18.5);
    yield* b.until(() => b.ent('door', 0).st > 0, '', 900, '門1');
    yield* meet(b, 18.5);
    yield* fly(b, [{ x: 25, y: 12, tol: 1.5, gate: 24 }, { x: 32, y: 12, tol: 9 }]);
    yield* part(b);
    yield* b.go(b.me.g === 1 ? 30.5 : 35.5);
    yield* b.until(() => b.ent('door', 1).st > 0, '', 900, '門2');
    yield* meet(b, 32.5);
    yield* fly(b, [{ x: 45, y: 12, tol: 1.5, gate: 39 }]);
    yield* part(b);
    yield* b.go(52.6);
  }),
  same(function* (b) {
    yield* meet(b, 7.5);
    yield* fly(b, [{ x: 16, y: 12, tol: 9 }]);
    yield* part(b);
    yield* meet(b, 22.6);
    yield* fly(b, [{ x: 34, y: 12, tol: 9 }]);
    yield* part(b);
    if (b.me.g === 1) {
      yield* b.go(39.4);
      yield* b.jumpTo(41.9);
    }
    yield* meet(b, 42.4);
    yield* fly(b, [{ x: 49, y: 12, tol: 9 }]);
    yield* part(b);
    if (b.me.g === 1) {
      yield* b.go(55.5);
      yield* b.waitMate((q) => q.mateCol > 54.2);
    } else {
      yield* b.go(49.5);
      yield* b.waitMate((q) => q.mateCol > 54);
    }
    yield* meet(b, 55.8);
    yield* fly(b, [{ x: 60.5, y: 12, tol: 9 }]);
    yield* part(b);
    yield* b.go(66.6);
  }),
  same(function* (b) {
    yield* meet(b, 3.5);
    // 行 = 19 - 設計の高さ
    const pil = (i: number, x: number) => ({ gate: x, x: x + 3, y: 12, tol: 9, ok: (q: Bot) => calm(q, 50, i) });
    yield* fly(b, [
      { gate: 8.6, x: 13.5, y: 14.9, tol: 0.7 },
      { gate: 17.4, x: 22.5, y: 8.8, tol: 0.7, pre: (q) => calm(q, 80, 4) },
      { gate: 26.4, x: 35, y: 14.9, tol: 0.7, pre: (q) => calm(q, 80, 6) },
      pil(0, 38), pil(1, 44), pil(2, 50), pil(3, 56),
    ]);
    yield* fly(b, [{ x: 65, y: 12, tol: 9 }]);
    yield* part(b);
  }),
  same(function* (b) {
    if (!b.s.x.sky.link) yield* meet(b, 4.5);
    yield* fly(b, [{ x: 29, y: 9, tol: 1.2, gate: 26 }, { x: 39, y: 14, tol: 1.2, gate: 36 }, { x: 49, y: 12, tol: 9 }]);
    yield* part(b);
    yield* b.go(51.5);
  }),
];
