// 7-3 の自動操作。2人とも同じ道を、4タイル離れて歩く
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { march, miko } from './util.ts';
import type { March } from './util.ts';

/** 2人とも列 c(次の灯籠の先)まで */
const both = (c: number, o: March): SecSolve => ({
  *m(b) { yield* march(b, c, o); },
  *z(b) { yield* march(b, c, o); },
});
function* side(b: Bot, c: number): BotGen {
  yield* b.go(c);
  yield* b.until(() => !!miko(b).on, '', 300, '担げない');
}

export const SOLVE: SecSolve[] = [
  { // ① ならんで歩く
    *m(b) {
      yield* b.waitMate(() => b.mateCol > 6);
      yield* side(b, 4.6);
      yield* march(b, 54, { jump: [12, 24, 32] });
    },
    *z(b) {
      yield* side(b, 9.6);
      yield* march(b, 54, { jump: [12, 24, 32] });
    },
  },
  both(80, { jump: [10, 16, 22, 28] }), // ② 石段
  both(66, { jump: [10, 20, 25, 30], sync: [38, 42, 46] }), // ③ とびとび
  both(64, { jump: [22], duck: [[14, 17], [27, 33], [42, 45]] }), // ④ 鴨居くぐり
  { // ⑤ 下り百段
    *m(b) {
      yield* march(b, 75, { jump: [30, 56] });
      yield* b.until(() => !miko(b).on, '', 200, '下ろせない');
      yield* b.run(82);
    },
    *z(b) {
      yield* march(b, 79, { jump: [30, 56] });
      yield* b.until(() => !miko(b).on, '', 200, '下ろせない');
      yield* b.go(83.5);
    },
  },
];
