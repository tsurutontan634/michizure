// 0-2 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { hop, leap, liftOff, liftUp, opened, to } from './kit.ts';

function* stones(b: Bot): BotGen {
  yield* leap(b, 11.3, 16);
  yield* leap(b, 18.3, 23);
}
function* crumbling(b: Bot): BotGen {
  yield* leap(b, 13.3, 16);
  yield* leap(b, 20.4, 24);
}
function* flee(b: Bot): BotGen {
  yield* leap(b, 22.4, 26);
  yield* leap(b, 32.4, 37);
}
export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 16);
      yield* stones(b);
      yield* to(b, 27.5);
      yield* opened(b, 0);
      yield* to(b, 38.1);
    },
    *z(b) {
      yield* stones(b);
      yield* to(b, 28.7);
      yield* opened(b, 0);
      yield* to(b, 39.2);
    },
  },
  {
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 8.4);
      yield* to(b, 7.4);
      yield* liftOff(b, 10.6);
      yield* hop(b, 13.2);
      yield* b.waitMate((q) => q.mateCol < 7);
      yield* b.until(() => b.entCol(b.ent('sai')) < 9.6, 'L', 400, '賽銭箱');
      yield* to(b, 28);
    },
    *z(b) {
      yield* to(b, 9);
      yield* liftUp(b);
      yield* to(b, 6);
      yield* b.until(() => b.entCol(b.ent('sai')) < 9.7 && b.ent('sai').on === 1, '', 900, '箱が落ちる');
      yield* to(b, 7.6);
      yield* b.jumpTo(b.entCol(b.ent('sai')));
      yield* hop(b, 11.6);
      yield* to(b, 29);
    },
  },
  {
    // ミチが頭から棚へ。供え物を抱えて堀を跳ぶ
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 6.6);
      yield* to(b, 5.4);
      yield* hop(b, 7);
      yield* hop(b, 5.6);
      yield* to(b, 4.8);
      yield* b.tap('B');
      yield* b.until(() => b.me.hold >= 0, '', 60, '供え物');
      yield* to(b, 9.4);
      yield* b.waitMate((q) => q.mateCol > 16);
      yield* leap(b, 10.3, 15.8);
      yield* to(b, 20);
      yield* opened(b, 1);
      yield* to(b, 32);
    },
    *z(b) {
      yield* to(b, 7);
      yield* b.until(() => b.mate.hold >= 0, '', 900, '棚に上がる');
      yield* leap(b, 10.3, 16);
      yield* to(b, 22);
      yield* opened(b, 1);
      yield* to(b, 33);
    },
  },
  {
    *m(b) {
      yield* to(b, 5);
      yield* b.waitMate((q) => q.mateCol > 3);
      yield* b.react('R');
      yield* crumbling(b);
      yield* to(b, 49.3);
    },
    *z(b) {
      yield* to(b, 3.6);
      yield* b.waitMate((q) => q.mateCol > 6);
      yield* b.react('R');
      yield* crumbling(b);
      yield* to(b, 48);
    },
  },
  {
    *m(b) {
      yield* to(b, 10.5);
      yield* b.waitMate((q) => q.mateCol > 9);
      yield* flee(b);
      yield* to(b, 58.6);
      yield* b.waitMate((q) => q.mateCol > 67.4);
      yield* b.jumpTo(61);
      yield* b.until(() => b.row > 26, '', 900, '落ちる');
      yield* to(b, 65.8);
    },
    *z(b) {
      yield* to(b, 9.3);
      yield* b.waitMate((q) => q.mateCol > 11);
      yield* flee(b);
      yield* leap(b, 58.4, 64);
      yield* to(b, 68);
      yield* b.waitMate((q) => q.mateCol > 60 && q.mateRow < 15.7);
      yield* b.jumpTo(70);
      yield* b.until(() => b.row > 26, '', 900, '落ちる');
      yield* to(b, 67.2);
    },
  },
];
