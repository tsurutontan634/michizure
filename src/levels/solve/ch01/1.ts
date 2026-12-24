// 1-1 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { color, fix, hop, leap, opened, seno, to, warn } from './kit.ts';

function* cross1(b: Bot): BotGen {
  yield* leap(b, 8, 12.4);
  yield* to(b, 13.4);
  yield* hop(b, 17.4);
  yield* to(b, 18.4);
  yield* hop(b, 22.4);
  yield* to(b, 23.4);
  yield* hop(b, 27);
}
function* cross2(b: Bot): BotGen {
  yield* color(b, 1);
  yield* leap(b, 7, 11.4);
  yield* to(b, 12.4);
  yield* hop(b, 16.4);
  yield* to(b, 17.4);
  yield* hop(b, 21.4);
  yield* to(b, 22.4);
  yield* hop(b, 26.4);
  yield* to(b, 27.4);
  yield* hop(b, 31.4);
}
/** 待つ人。相方が青から青へ跳ぶときだけ、その場で跳んで打ち消す */
function* help2(b: Bot): BotGen {
  yield* b.until(() => warn(b) > 0 && b.s.x.flip.by !== b.i && b.mateCol > 15.5 && b.mateCol < 21, '', 2400, '青から青へ');
  yield* b.react();
  yield* b.hold('A', 8);
}
/** 上の人。境目まで進み、色が替わったら次の境目へ */
function* upper(b: Bot): BotGen {
  yield* color(b, 0);
  yield* to(b, 17.5);
  yield* color(b, 1);
  yield* to(b, 21.9);
  yield* color(b, 0);
  yield* to(b, 25.9);
  yield* color(b, 1);
  yield* to(b, 31.5);
}
function* bridge(b: Bot): BotGen {
  yield* seno(b, 6, 9);
  yield* seno(b, 12, 15);
  yield* seno(b, 18, 21);
}
function* feather(b: Bot): BotGen {
  yield* bridge(b);
  yield* seno(b, 24, 27, [1.6, 3.4]);
  // 打ち上がった後、右へ寄せて雲の上へ
  yield* b.until(() => b.row < 6 && b.ground, 'R', 400, '雲の上');
}
const near = (b: Bot, c: number): boolean => Math.abs(b.mateCol - c) < 0.35 && Math.abs(b.mate.vx) < 0.5;

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* cross1(b);
      yield* to(b, 33.5);
      yield* opened(b, 0);
      yield* to(b, 41.8);
    },
    *z(b) {
      yield* b.waitMate((q) => q.mateCol > 27);
      yield* b.wait(20);
      yield* color(b, 1);
      yield* cross1(b);
      yield* to(b, 29.5);
      yield* opened(b, 0);
      yield* to(b, 43);
    },
  },
  {
    *m(b) {
      yield* cross2(b);
      yield* to(b, 32);
      yield* help2(b);
      yield* b.waitMate((q) => q.mateCol > 30 && !!q.mate.on);
      yield* to(b, 43);
    },
    *z(b) {
      yield* to(b, 5);
      yield* help2(b);
      yield* b.waitMate((q) => q.mateCol > 31 && Math.abs(q.mate.vx) < 0.3);
      yield* cross2(b);
      yield* to(b, 42);
    },
  },
  {
    *m(b) {
      yield* b.until(() => b.ground && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3, '', 300);
      yield* fix(b, 0);
      yield* bridge(b);
      yield* to(b, 35);
    },
    *z(b) {
      yield* b.wait(60);
      yield* bridge(b);
      yield* to(b, 34);
    },
  },
  {
    // ヅレが上、ミチが下
    *z(b) {
      yield* leap(b, 3.4, 7);
      yield* to(b, 12);
      yield* b.waitMate((q) => q.mateRow > 24 && q.mateCol > 13);
      yield* fix(b, 0);
      yield* upper(b);
      yield* opened(b, 1);
      yield* to(b, 43.2);
    },
    *m(b) {
      yield* to(b, 5.5);
      yield* to(b, 4.5);
      yield* to(b, 5.4);
      yield* b.until(() => b.row > 24 && b.ground, 'R', 300, '下へ');
      yield* to(b, 15);
      for (const [fence, wait] of [[16.5, 17.5], [21.5, 21.9], [26.5, 25.9]]) {
        yield* to(b, fence - 1);
        yield* b.until(() => near(b, wait), '', 1500, '境目');
        yield* b.wait(10);
        yield* b.jumpTo(fence + 1.2);
      }
      yield* to(b, 30);
      yield* opened(b, 2);
      yield* to(b, 34.5);
      yield* opened(b, 1);
      yield* leap(b, 34.6, 36);
      yield* hop(b, 37.6);
      yield* hop(b, 38.4);
      yield* to(b, 42);
    },
  },
  {
    *m(b) {
      yield* b.until(() => b.ground && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3, '', 300);
      yield* fix(b, 0);
      yield* feather(b);
      yield* to(b, 38.6);
    },
    *z(b) {
      yield* b.wait(60);
      yield* feather(b);
      yield* to(b, 39.6);
    },
  },
];
