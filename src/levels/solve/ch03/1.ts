// 3-1 の自動操作。受け持ちが乱数で替わるので、人ではなく「役」で書く(役0=see:0 が見える人)
import type { Bot, BotFn, BotGen, SecSolve } from '../../../plat/bot.ts';
import { DOWN, UP, plankAt } from '../../ch03/1.ts';

/** 役ごとの動きを、その区画に入ったときの人へ割り当てる */
export const roles = (r0: BotFn, r1: BotFn): SecSolve => {
  const f: BotFn = function* (b) {
    yield* b.wait(2);
    yield* b.until(() => !b.s.x.see.pend, '', 300, '提灯の受け渡し');
    yield* (b.i ^ b.s.swap ? r1 : r0)(b);
  };
  return { m: f, z: f };
};
/** 足場の端まで走って、列 c へ跳ぶ */
export function* leap(b: Bot, edge: number, c: number): BotGen {
  if (edge > c) yield* b.until(() => b.col < edge, 'L', 400, `leap ${edge}`);
  else yield* b.until(() => b.col > edge, 'R', 400, `leap ${edge}`);
  yield* b.jumpTo(c);
}
/** 走りながら列 c へ跳ぶ。反応が遅れても、走り続けている */
export function* dash(b: Bot, edge: number, c: number): BotGen {
  yield* b.until(() => b.col > edge && b.ground, 'R', 500, `dash ${edge}`);
  yield* b.react('R');
  const j = b.jit;
  b.jit = 0;
  yield* b.jumpTo(c);
  b.jit = j;
}
/** 相方が列 c を越えるまで待つ */
export const past = (b: Bot, c: number) => b.until(() => b.mateCol > c, '', 1500, `相方 ${c}`);

function* sec1lead(b: Bot): BotGen {
  // 見える方。板の右の端で跳び、次の人の場所をあけながら進む
  yield* leap(b, 6.5, 10);
  yield* leap(b, 10.3, 14);
  yield* past(b, 8);
  yield* leap(b, 14.3, 18);
  yield* past(b, 12);
  yield* leap(b, 18.3, 22);
  yield* b.go(25.4);
}
function* sec1back(b: Bot): BotGen {
  yield* past(b, 12);
  yield* leap(b, 6.5, 10);
  yield* past(b, 17);
  yield* leap(b, 10.3, 14);
  yield* past(b, 21);
  yield* leap(b, 14.3, 18);
  yield* leap(b, 18.3, 22);
  yield* b.go(23.9);
}
function* lead2(b: Bot): BotGen {
  yield* past(b, 23);
  yield* leap(b, 25.5, 29);
  yield* leap(b, 29.3, 33);
  yield* past(b, 27);
  yield* leap(b, 33.3, 37);
  yield* past(b, 31);
  yield* leap(b, 37.3, 41);
  yield* b.go(49.4);
}
function* back2(b: Bot): BotGen {
  yield* past(b, 32);
  yield* leap(b, 25.5, 29);
  yield* past(b, 36);
  yield* leap(b, 29.3, 33);
  yield* past(b, 40);
  yield* leap(b, 33.3, 37);
  yield* leap(b, 37.3, 41);
  yield* b.go(48.4);
}
/** とげの列(型から)。見えている方も、聞いた方も、同じ所で跳ぶ */
const thorns = (b: Bot): number[] => [7, 14, 27, 34].map((x, j) => x + ((b.pat >> j) & 1) * 2);
const sec2: BotFn = function* (b) {
  const lag = b.col < b.mateCol;
  if (lag) yield* past(b, 7);
  for (const x of thorns(b)) {
    yield* dash(b, x - 1.8, x + 3.1);
  }
  yield* leap(b, 43.4, 45.1);
  yield* b.go(lag ? 48.3 : 49.3);
};

function* cross(b: Bot, g: number): BotGen {
  // 穴の左端は列6。板は3枚
  let edge = 5.7;
  for (let j = 0; j < 3; j++) {
    const x = 6 + plankAt(g, j);
    yield* leap(b, edge, x + 1);
    edge = x + 1.6;
  }
  yield* leap(b, edge, 21);
}
export const SOLVE: SecSolve[] = [
  roles(
    function* (b) { yield* sec1lead(b); yield* back2(b); },
    function* (b) { yield* sec1back(b); yield* lead2(b); },
  ),
  { m: sec2, z: sec2 },
  {
    // 上の道
    *m(b) {
      yield* b.until(() => b.mateRow > 13, '', 900);
      yield* cross(b, UP(b.pat));
      yield* b.go(24.5);
      yield* b.until(() => b.ent('door').op === 1, '', 900);
      yield* b.go(33.4);
    },
    // 下の道
    *z(b) {
      yield* b.go(1);
      yield* b.until(() => b.ground && b.row < 6.5, '', 200);
      while (b.row < 11.5) {
        yield* b.hold('D', 6);
        yield* b.hold('DA', 3);
        yield* b.until(() => b.ground, '', 120);
        if (b.row > 9.5 && b.row < 10.5) yield* b.go(1);
        yield* b.wait(4);
      }
      yield* b.go(5.4);
      yield* cross(b, DOWN(b.pat));
      yield* b.go(24.5);
      yield* b.until(() => b.ent('door').op === 1, '', 900);
      yield* b.go(28.4);
      yield* b.jumpTo(28.8);
      yield* b.wait(3);
      yield* b.jumpTo(31.6);
      yield* b.go(34.4);
    },
  },
  roles(
    ride(0),
    ride(1),
  ),
  {
    m: jumpOff(0),
    z: jumpOff(1),
  },
];
function ride(w: number): BotFn {
  return function* (b) {
    // 舟が左端に着いて、まだ十分に止まっているとき、2人で続けて乗る
    const boat = b.ent('fune');
    yield* b.go(w ? 7.4 : 6.2);
    yield* b.until(() => boat.dir === 1 && boat.wt > 20 && boat.x < boat.bx + 4, '', 900, '舟を待つ');
    yield* b.react();
    yield* leap(b, 7.4, w ? 12 : 10.6);
    const list = b.s.e.filter((e) => (e.t === 'hari' || e.t === 'kui') && !e.off).sort((p, q) => p.x - q.x);
    for (const e of list) {
      const c = b.entCol(e);
      if (e.t === 'hari') {
        yield* b.until(() => b.col > c - 2, '', 900, '梁');
        yield* b.react();
        yield* b.until(() => b.col > c + 1.1 || boat.u >= 351, 'D', 900, '梁の下');
      } else {
        yield* b.until(() => b.col > c - 1.5, '', 900, '杭');
        yield* b.jumpTo(c + 1.6);
      }
    }
    yield* b.until(() => boat.u >= 351, '', 900, '右端');
    yield* leap(b, 22.4, w ? 27 : 26);
    yield* b.go(w ? 35 : 34);
  };
}
function jumpOff(w: number): BotFn {
  return function* (b) {
    yield* b.go(w ? 6 : 4.6);
    yield* b.waitMate((q) => q.mateCol > 4);
    yield* b.react();
    yield* b.until(() => b.col > (w ? 12.5 : 11), 'R', 400);
    // 着いた勢いで跳ね上がっても、ずれて着いても、桟敷の下(列18〜21)へ寄り、そろってから「せーの」で踏み込む
    const c = w ? 21 : 18.6;
    for (let n = 0; n < 12; n++) {
      yield* b.go(c, { tol: 0.4 });
      yield* b.until(() => b.ground, '', 400);
      if (b.row < 15) break;
      if (Math.abs(b.col - c) > 0.6) continue;
      yield* b.until(() => b.mate.on !== 0 && b.mate.vy === 0 && Math.abs(b.mateCol - (w ? 18.6 : 21)) < 0.6, '', 500, 'そろう');
      yield* b.tap('A');
      yield* b.until(() => !b.ground, '', 60);
    }
    yield* b.go(w ? 27.6 : 26.5);
  };
}
