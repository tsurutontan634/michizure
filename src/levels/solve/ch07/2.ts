// 7-2 の自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { niOf } from '../../../plat/rules/ni.ts';
import { ahead, bomb, catchIt, fuse, mateHas, opened, pass, takeAt, toss } from './util.ts';

const call = (b: Bot) => niOf(b.s)!.call;

export const SOLVE: SecSolve[] = [
  { // ① 二階と一階。m=一階 z=二階
    *m(b) {
      yield* b.waitMate(() => b.mateRow < 11);
      yield* takeAt(b, 2.5);
      yield* b.go(6.2);
      yield* b.jumpTo(8.2);
      yield* b.go(12.2);
      yield* pass(b, 'R', 'U');
      yield* b.go(29);
      yield* catchIt(b);
      yield* b.go(26.5);
      yield* b.waitMate(() => b.mateCol > 29 && b.mateRow < 11);
      yield* pass(b, 'R', 'U');
      yield* b.go(39);
      yield* opened(b);
      yield* b.run(50);
    },
    *z(b) {
      yield* b.go(4.2);
      yield* b.jumpTo(4.2);
      yield* b.go(5.4);
      yield* b.jumpTo(8);
      yield* b.run(10.7);
      yield* b.jumpTo(16);
      yield* b.go(16.6);
      yield* catchIt(b);
      yield* b.go(20);
      yield* b.waitMate(() => b.mateCol > 28);
      yield* pass(b, 'R', 'D');
      yield* b.run(24.8);
      yield* b.jumpTo(30);
      yield* b.go(30.6);
      yield* catchIt(b);
      yield* b.go(37.2);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(50);
    },
  },
  { // ② 先回り
    *m(b) {
      yield* b.go(5.8);
      yield* b.waitMate(() => b.mateCol > 8.6);
      yield* b.go(7.2);
      yield* b.jumpTo(9);
      yield* b.go(12.5);
      yield* b.waitMate(() => b.mateCol > 17.5);
      yield* b.go(20.5);
      yield* b.waitMate(() => b.mateCol > 21.6);
      yield* b.waitMate(() => b.sig('b') > 0);
      yield* b.go(28.5);
      yield* b.waitMate(() => b.mateCol > 30);
      yield* ahead(b, 33);
      yield* b.run(37.9);
      yield* b.jumpTo(43.4);
      yield* b.go(43.8);
      yield* catchIt(b, 900);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(54);
    },
    *z(b) {
      yield* ahead(b, 6.4);
      yield* b.go(7.3);
      yield* b.jumpTo(9.6);
      yield* b.waitMate(() => b.sig('a') > 0);
      for (let k = 0; k < 300 && b.col < 18.4; k++) yield 0x2 | (b.ground && b.mateCol > b.col && b.mateCol - b.col < 1.6 ? 0x10 : 0) | (!b.ground ? 0x10 : 0);
      yield* b.go(18.5);
      yield* b.waitMate(() => b.mateCol > 19.4);
      yield* ahead(b, 22.4);
      yield* b.go(22.5);
      yield* b.waitMate(() => b.mateCol > 27.8);
      yield* b.waitMate(() => b.sig('b') > 0);
      yield* ahead(b, 30.5);
      yield* b.go(31);
      yield* b.waitMate(() => b.mateCol > 42);
      yield* b.run(34.6);
      yield* b.go(36);
      yield* catchIt(b, 900);
      yield* b.go(37);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.run(37.9);
      yield* b.jumpTo(43.4);
      yield* b.run(54);
    },
  },
  { // ③ はなれて、わっしょい。m=下 z=上
    *m(b) {
      yield* b.waitMate(() => b.mateRow < 12.2 && b.mateCol > 11);
      yield* takeAt(b, 6.5);
      yield* b.go(10);
      yield* b.waitMate(() => b.sig('a3') > 0);
      yield* b.go(16.8);
      while (fuse(b) > 100) yield 0;
      yield* b.tap('C');
      yield* b.until(() => call(b).cd > 0, '', 60, '返事がない');
      yield* b.waitMate(() => b.sig('b3') > 0);
      yield* b.go(25.4);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(36);
    },
    *z(b) {
      yield* ahead(b, 3.4);
      yield* b.go(3.6);
      yield* b.jumpTo(3.8);
      yield* b.go(4.6);
      yield* b.jumpTo(8);
      yield* b.go(13);
      yield* b.waitMate(() => b.mateCol > 12.2);
      yield* b.go(14.3);
      yield* b.jumpTo(18);
      yield* b.go(20);
      yield* b.until(() => call(b).who === 0, '', 400, 'わっが来ない');
      yield* b.tap('C');
      yield* b.waitMate(() => b.mateCol > 19.6);
      yield* b.go(23.2);
      yield* opened(b);
      yield* b.run(36);
    },
  },
  { // ④ 沈む小舟
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 4.5);
      yield* b.go(7.2);
      yield* pass(b, 'R');
      yield* b.run(7.9);
      yield* b.jumpTo(12.6);
      yield* b.jumpTo(14.6);
      yield* b.run(14.9);
      yield* b.jumpTo(20);
      yield* b.go(20.4);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 26);
      yield* pass(b, 'R');
      yield* b.go(19.9);
      yield* b.run(21.9);
      yield* b.jumpTo(26.5);
      yield* b.jumpTo(28.6);
      yield* b.run(28.9);
      yield* b.jumpTo(34);
      yield* b.go(34.4);
      yield* catchIt(b);
      yield* b.go(35);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.run(46);
    },
    *z(b) {
      yield* ahead(b, 6);
      yield* b.run(7.9);
      yield* b.jumpTo(13.4);
      yield* b.go(13.6);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 19);
      yield* b.go(14.2);
      yield* pass(b, 'R');
      yield* b.go(13);
      yield* b.run(14.9);
      yield* b.jumpTo(19.4);
      yield* b.jumpTo(21.6);
      yield* b.run(21.9);
      yield* b.jumpTo(27);
      yield* b.go(27.4);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 33);
      yield* b.go(28.2);
      yield* pass(b, 'R');
      yield* b.waitMate(() => mateHas(b) || b.mateCol > 34.8);
      yield* b.go(27);
      yield* b.run(28.9);
      yield* b.jumpTo(33.8);
      yield* opened(b);
      yield* b.run(46);
    },
  },
  { // ⑤ だるま行列
    *m(b) {
      yield* b.waitMate(() => b.mateCol > b.col + 1);
      yield* takeAt(b, 5.5);
      yield* b.go(11);
      yield* pass(b, 'R');
      yield* b.go(13.2);
      yield* b.jumpTo(14.6);
      yield* ahead(b, 18.4);
      yield* b.until(() => b.ground);
      yield* b.run(19.9);
      yield* b.jumpTo(25.4);
      yield* b.go(25.8);
      yield* catchIt(b);
      yield* b.go(31.2);
      yield* b.waitMate(() => b.mateCol > 37.4);
      yield* toss(b, 'R', 'D');
      yield* b.go(33.8);
      yield* b.until(() => (bomb(b)?.x ?? 0) > b.me.x + 80 || mateHas(b), '', 200, '');
      yield* b.run(36.4);
      yield* b.jumpTo(39);
      yield* ahead(b, 48.4);
      yield* b.until(() => b.ground);
      yield* b.run(49.9);
      yield* b.jumpTo(55.4);
      yield* b.go(56);
      yield* catchIt(b);
      yield* b.go(57.6);
      yield* toss(b, 'R');
      yield* opened(b);
      yield* b.go(70.6);
    },
    *z(b) {
      yield* ahead(b, 8);
      yield* b.go(13.2);
      yield* b.jumpTo(15);
      yield* b.go(16.4);
      yield* catchIt(b);
      yield* b.waitMate(() => b.mateCol > 24);
      yield* b.go(19.2);
      yield* pass(b, 'R');
      yield* b.run(19.9);
      yield* b.jumpTo(25.4);
      yield* ahead(b, 30.8);
      yield* b.run(36.4);
      yield* b.jumpTo(39);
      yield* b.go(43.6);
      yield* catchIt(b);
      yield* b.go(45.5);
      yield* b.waitMate(() => b.mateCol > 48.5);
      yield* b.go(48.6);
      yield* b.waitMate(() => b.mateCol > 55);
      yield* pass(b, 'R');
      yield* opened(b);
      yield* b.run(49.9);
      yield* b.jumpTo(55.4);
      yield* b.go(71.6);
    },
  },
];
