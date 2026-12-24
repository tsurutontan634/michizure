// 8-1 をクリアする自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { dive, holeCol, mine, passed, shot, steer, yours } from './util.ts';

/** 右の壁から出たあと、板を2段のぼって出口へ */
function* noboru(b: Bot): BotGen {
  const n = passed(b);
  yield* b.until(() => passed(b) > n, 'L', 900, '左の穴');
  yield* b.until(() => b.ground, '', 200);
  yield* b.go(22.2);
  yield* b.jumpTo(19.8);
  yield* b.go(20.2);
  yield* b.jumpTo(23.6);
  yield* b.go(24.4);
  yield* b.jumpTo(28);
  yield* b.go(33);
}
/** 谷を渡る */
function* tobu(b: Bot): BotGen {
  yield* b.go(6);
  yield* shot(b, 'R', 'l');
  yield* b.go(6);
  yield* b.wait(20);
  yield* b.run(6.7);
  yield* dive(b, 13, { jump: 'R', sode: 20 });
  yield* b.until(() => b.ground, '', 300, '着地');
}
/** 相方が跳んで落ちはじめたら、足元に開ける */
function* hirou(b: Bot): BotGen {
  const n = passed(b, (1 - b.i) as 0 | 1);
  yield* b.until(() => b.mate.on === 0 && b.mateCol > 8.4 && b.mate.vy > 3, '', 1500, '相方が跳ぶ');
  yield* b.tap('C');
  yield* b.until(() => passed(b, (1 - b.i) as 0 | 1) > n && b.mate.on !== 0, '', 500, '相方が着く');
}
/** 棚 k(下から 0)で、奥の天井を撃つ番 */
function* oku(b: Bot, k: number): BotGen {
  const left = k % 2 === 0;
  yield* b.go(left ? 6.6 : 15.4);
  yield* shot(b, left ? 'UR' : 'UL', 'c');
  yield* b.until(() => yours(b)?.k === 'f' && Math.abs(yours(b)!.p / 32 - b.oy - b.row) < 0.2, '', 900, '足元の穴');
  yield* ochiru(b, k);
}
function* ashi(b: Bot, k: number): BotGen {
  const left = k % 2 === 0;
  yield* b.go(left ? 4.5 : 17.5);
  yield* b.until(() => yours(b)?.k === 'c' && (left ? holeCol(b, yours(b)!) > 12 : holeCol(b, yours(b)!) < 10) && b.mate.on !== 0, '', 900, '奥の穴');
  yield* b.react();
  const n = passed(b);
  yield* b.tap('C', 'D');
  yield* b.until(() => passed(b) > n || !!(mine(b)?.k === 'f' && mine(b)!.t < 40), '', 90, '足元');
  if (passed(b) === n) yield* ochiru(b, k);
  else yield* b.until(() => b.ground, '', 200, '着地');
}
function* ochiru(b: Bot, k: number): BotGen {
  const n = passed(b);
  for (let t = 0; t < 400 && passed(b) === n; t++) {
    const h = [mine(b), yours(b)].find((q) => q?.k === 'f');
    yield* b.until(() => true, steer(b, h ? holeCol(b, h) : b.col, 3), 1);
    yield* b.hold(steer(b, h ? holeCol(b, h) : b.col, 3), 1);
  }
  yield* b.until(() => b.ground, '', 200, `棚${k + 2}に着く`);
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* b.go(4.5);
      yield* shot(b, 'L', 'r');
      yield* b.until(() => yours(b)?.k === 'l', '', 900, '相方の穴');
      yield* noboru(b);
    },
    *z(b) {
      yield* b.go(6.5);
      yield* shot(b, 'R', 'l');
      yield* b.until(() => yours(b)?.k === 'r', '', 900, '相方の穴');
      yield* noboru(b);
    },
  },
  {
    *m(b) {
      yield* b.go(3.5);
      yield* shot(b, 'UR', 'c');
      yield* b.until(() => yours(b)?.k === 'f', '', 900, '足元の穴');
      for (let t = 0; t < 300 && b.col < 13; t++) yield* b.hold(yours(b) ? steer(b, holeCol(b, yours(b)!), 3) : '', 1);
      yield* b.until(() => b.ground, '', 300, '高台');
      yield* b.go(32);
    },
    *z(b) {
      yield* b.go(7.5);
      yield* b.until(() => yours(b)?.k === 'c', '', 900, '奥の穴');
      yield* shot(b, 'D', 'f');
      yield* b.until(() => b.ground && b.col > 14, '', 300, '高台');
      yield* b.go(32);
    },
  },
  {
    *z(b) {
      yield* tobu(b);
      yield* b.go(25);
      yield* hirou(b);
      yield* b.go(33);
    },
    *m(b) {
      yield* b.go(3);
      yield* hirou(b);
      yield* tobu(b);
      yield* b.go(33);
    },
  },
  {
    *m(b) {
      yield* oku(b, 0);
      yield* ashi(b, 1);
      yield* oku(b, 2);
      yield* b.go(24.5);
    },
    *z(b) {
      yield* ashi(b, 0);
      yield* oku(b, 1);
      yield* ashi(b, 2);
      yield* b.go(24.5);
    },
  },
];
