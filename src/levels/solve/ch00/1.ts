// 0-1 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { leap, to } from './kit.ts';

function* road(b: Bot): BotGen {
  yield* leap(b, 9.2, 11.2);
  yield* leap(b, 12.2, 14.3);
  yield* leap(b, 20.7, 24);
  yield* leap(b, 26.7, 30.8);
}
export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 13);
      yield* road(b);
      yield* to(b, 32.5);
      yield* b.until(() => b.ent('door', 0).solid === 0, '', 900, '門');
      yield* to(b, 42.1);
    },
    *z(b) {
      yield* road(b);
      yield* to(b, 36.5);
      yield* b.until(() => b.ent('door', 0).solid === 0, '', 900, '門');
      yield* to(b, 43.2);
    },
  },
  {
    // ミチが相方の頭から上がり、板に乗って昇降台を呼ぶ
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 15 && q.mateRow < 18.5);
      yield* to(b, 5.4);
      yield* b.jumpTo(7.5);
      yield* b.wait(8);
      yield* b.jumpTo(9);
      yield* to(b, 14.3);
      yield* b.jumpTo(16.4);
      yield* b.wait(6);
      yield* b.jumpTo(18.4);
      yield* to(b, 20.5);
      yield* b.until(() => b.mateRow < b.oy + 0 || b.mateCol > 17.4, '', 900, '相方が上がる');
      yield* to(b, 31.1);
    },
    *z(b) {
      yield* to(b, 5.4);
      yield* b.until(() => b.entCol(b.ent('jizo')) > 7.4, 'R', 600, '地蔵');
      yield* to(b, 5.6);
      yield* b.jumpTo(7.5);
      yield* b.wait(8);
      yield* b.jumpTo(9);
      yield* to(b, 16.4);
      yield* b.until(() => b.sig(1) > 0, '', 900, '上の板');
      yield* b.until(() => b.row < 13.2, '', 400, '昇降台');
      yield* to(b, 18.5);
      yield* to(b, 29.9);
    },
  },
  {
    // ヅレが落ち役
    *m(b) {
      yield* to(b, 9);
      yield* b.waitMate((q) => q.mateRow > 17);
      yield* b.jumpTo(14);
      yield* to(b, 22.5);
      yield* b.wait(20);
      yield* to(b, 30);
    },
    *z(b) {
      yield* b.wait(20);
      yield* to(b, 11.5);
      yield* b.until(() => b.row < 13.1 && b.ground, '', 900, '底が上がる');
      yield* to(b, 31.2);
    },
  },
  {
    *m(b) {
      yield* to(b, 5.3);
      yield* b.waitMate((q) => q.mateCol > 20.8 && q.mateCol < 21.6);
      yield* b.jumpTo(7);
      yield* b.until(() => b.ent('door', 2).solid === 0, '', 300, '門');
      yield* to(b, 32);
    },
    *z(b) {
      yield* to(b, 20.2);
      yield* b.jumpTo(23);
      yield* to(b, 21.2);
      yield* b.waitMate((q) => q.mateCol > 6.2);
      yield* b.jumpTo(23);
      yield* b.until(() => b.ent('door', 2).solid === 0, '', 300, '門');
      yield* to(b, 33.2);
    },
  },
  {
    *m(b) {
      yield* b.waitMate((q) => q.mateCol > 12);
      yield* to(b, 9.7);
      yield* b.react();
      yield* b.until(() => b.sig('cut') > 0, 'BL', 900, '縄');
      yield* b.until(() => b.ent('door', 3).solid === 0, '', 400, '門');
      yield* to(b, 30.5);
    },
    *z(b) {
      yield* to(b, 15.3);
      yield* b.react();
      yield* b.until(() => b.sig('cut') > 0, 'BR', 900, '縄');
      yield* b.until(() => b.ent('door', 3).solid === 0, '', 400, '門');
      yield* to(b, 32);
    },
  },
];
