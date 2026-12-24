// 7-1 の自動操作
import type { SecSolve } from '../../../plat/bot.ts';
import { ahead, catchIt, has, mateHas, opened, pass, takeAt, toss } from './util.ts';

export const SOLVE: SecSolve[] = [
  { // ① 最初の一投
    *m(b) {
      yield* takeAt(b, 6.5);
      yield* b.go(8.4);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.run(9.9);
      yield* b.jumpTo(15.5);
      yield* b.run(32);
    },
    *z(b) {
      yield* b.run(9.9);
      yield* b.jumpTo(15);
      yield* b.go(16.2);
      yield* catchIt(b);
      yield* b.go(20.8);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(32);
    },
  },
  { // ② 追いこし階段
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 4.5);
      yield* b.go(6.4);
      yield* pass(b, 'R');
      yield* b.go(8.2);
      yield* b.jumpTo(9.9);
      yield* b.waitMate(() => mateHas(b));
      yield* b.go(9.8);
      yield* b.jumpTo(14.2);
      yield* b.go(15.3);
      yield* b.jumpTo(17);
      yield* b.go(16.9);
      yield* catchIt(b);
      yield* b.go(22);
      yield* b.waitMate(() => true);
      yield* toss(b, 'R', 'D');
      yield* b.until(() => b.col > 0 && !has(b), '', 60);
      yield* opened(b);
      yield* b.run(36);
    },
    *z(b) {
      yield* ahead(b, 6);
      yield* b.go(8.2);
      yield* b.jumpTo(10);
      yield* b.go(11.7);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateRow < 9.5 && b.mateCol > 16.4);
      yield* b.go(12.9);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.go(15.2);
      yield* b.jumpTo(17);
      yield* b.run(36);
    },
  },
  { // ③ 足もとの穴
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 4.5);
      yield* b.waitMate(() => b.mateCol > 9);
      yield* b.go(8);
      yield* b.waitMate(() => b.mateCol > 18.2);
      yield* pass(b, 'R', 'D');
      yield* b.go(9.4);
      yield* b.jumpTo(11);
      yield* b.go(17.2);
      yield* b.run(23.9);
      yield* b.jumpTo(29.2);
      yield* b.go(30.2);
      yield* catchIt(b);
      yield* b.go(31.2);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(42);
    },
    *z(b) {
      yield* ahead(b, 6);
      yield* b.go(9.4);
      yield* b.jumpTo(11);
      yield* b.run(19);
      yield* b.go(20.5);
      yield* catchIt(b);
      yield* b.go(22.2);
      yield* b.waitMate(() => b.mateCol > 28);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.run(23.9);
      yield* b.jumpTo(29.2);
      yield* b.run(42);
    },
  },
  { // ④ せまい柱
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 4.5);
      yield* b.go(8.6);
      yield* pass(b, 'R');
      yield* b.waitMate(() => mateHas(b));
      yield* b.run(9.9);
      yield* b.jumpTo(14.6);
      yield* b.go(14.5);
      yield* b.jumpTo(17.8);
      yield* b.run(18);
      yield* b.jumpTo(23.4);
      yield* b.go(23.4);
      yield* catchIt(b);
      yield* b.go(26.4);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(37);
    },
    *z(b) {
      yield* ahead(b, 6);
      yield* b.run(9.9);
      yield* b.jumpTo(16);
      yield* b.go(16.4);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 22);
      yield* b.go(15.8);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.run(17.9);
      yield* b.jumpTo(23);
      yield* b.run(37);
    },
  },
  { // ⑤ 大だるま、あーん
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 4.5);
      yield* b.go(9);
      yield* pass(b, 'R');
      yield* b.until(() => b.col > 44 && b.ground, '', 900, '飛ばない');
      yield* b.go(48.6);
    },
    *z(b) {
      yield* ahead(b, 6);
      yield* b.go(11.2);
      yield* b.jumpTo(13);
      yield* b.go(14.4);
      yield* catchIt(b);
      yield* b.go(20.1);
      yield* toss(b, 'R', 'U');
      yield* b.until(() => b.col > 44 && b.ground, '', 900, '飛ばない');
      yield* b.go(49.4);
    },
  },
];
