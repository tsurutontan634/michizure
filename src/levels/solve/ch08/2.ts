// 8-2 をクリアする自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { dive, holeCol, mine, passed, shot, steer, yours } from './util.ts';

const other = (b: Bot): 0 | 1 => (1 - b.i) as 0 | 1;

// ── 区画1 ──
/** 左の板が白くなった直後に跳ぶ */
function* tobu(b: Bot): BotGen {
  yield* b.go(6);
  yield* shot(b, 'R', 'l');
  yield* b.go(6.6);
  yield* b.until(() => b.ent('po_donden').u < 6, '', 400, '白くなる');
  yield* b.react();
  yield* b.run(7.3);
  yield* dive(b, 11.5, { jump: 'R', sode: 34 });
  yield* b.until(() => b.ground, 'L', 300, '着地');
}
function* hirou(b: Bot): BotGen {
  const n = passed(b, other(b));
  yield* b.until(() => b.mate.on === 0 && b.mateCol > 8.4 && b.mate.vy > 3, '', 1500, '相方が跳ぶ');
  yield* b.tap('C');
  // 板が裏返って消えたら、また白くなった時に撃ち直す
  for (let t = 0; t < 900 && passed(b, other(b)) === n; t++) {
    if (t % 40 === 39 && b.mate.on !== 0 && mine(b)?.k !== 'f') yield* b.tap('C');
    else yield 0;
  }
  yield* b.until(() => b.mate.on !== 0, '', 300, '相方が着く');
}
// ── 区画2 ──
/** 動く床の穴が窓の下へ来る少し前に、板をすり抜けて落ちる */
function* otiru(b: Bot): BotGen {
  const n = passed(b);
  yield* b.go(6.5, { tol: 0.2 });
  const out = (): boolean => {
    const h = [mine(b), yours(b)].find((q) => q && q.ent >= 0);
    if (!h) return false;
    const m = b.ent('mover');
    const c = holeCol(b, h) + (m.dx > 0 ? 2.4 : -2.4);
    return c > 20.9 && c < 21.7;
  };
  yield* b.until(out, '', 900, '床が来る');
  yield* b.tap('A', 'D');
  yield* b.until(() => passed(b) > n, '', 200, '落ちる');
  yield* b.until(() => b.row < 9, '', 200, '窓');
  yield* b.until(() => b.ground && b.row < 9.5, 'R', 200, '板に乗る');
}
// ── 区画4 ──
const bell = (b: Bot, k: number) => b.s.e.filter((e) => e.t === 'po_suzu' && e.sec === b.sec)[k];
function* narasu(b: Bot, k: number): BotGen {
  const n = passed(b);
  const c = b.entCol(bell(b, k));
  yield* b.until(() => (b.mateCol > 5.8 && b.mateCol > b.col) || b.mateCol < 3 || k === 0, '', 600, '場所を代わる');
  if (b.col > 5.5) yield* b.go(5.4);
  if (mine(b)?.k !== 'r') yield* shot(b, 'L', 'r');
  yield* b.until(() => b.mate.on !== 0 && b.mateRow < 11, '', 900, '相方が上にいる');
  yield* b.until(() => b.col > c - 1.6 && b.ground && b.row > 11, 'R', 500, '走る');
  yield* b.until(() => bell(b, k).tm > 0, 'RA', 60, '鈴');
  for (let t = 0; t < 200 && passed(b) === n; t++) yield* b.hold(yours(b)?.k === 'f' ? steer(b, holeCol(b, yours(b)!)) : steer(b, b.col, 5), 1);
  yield* b.until(() => b.ground, '', 200, '上の段');
}
function* tasuke(b: Bot, k: number): BotGen {
  const n = passed(b, other(b));
  yield* b.until(() => b.mateCol > 8, '', 1500, '相方が走り出す');
  yield* b.go(6.4);
  yield* b.until(() => bell(b, k).tm > 0, '', 1500, '鈴が鳴る');
  yield* b.wait(4);
  yield* b.tap('C');
  yield* b.until(() => passed(b, other(b)) > n && b.mate.on !== 0, '', 400, '帰ってくる');
}
// ── 区画5 ──
function* ireka(b: Bot, col: number, mid: number, tana: number): BotGen {
  const n = passed(b);
  const dir = b.i ? 'L' : 'R';
  yield* b.go(col);
  yield* b.until(() => b.sig('st') > 0, '', 900, '橋が引っこむ');
  yield* b.until(() => b.mate.on !== 0 && Math.abs(b.mate.vx) < 0.1, '', 300);
  yield* b.wait(30);
  yield* b.react();
  yield* b.until(() => !b.ground, dir, 100);
  let shotAt = -1;
  for (let t = 0; t < 400 && passed(b) === n; t++) {
    const both = !!mine(b) && !!yours(b);
    const h = yours(b);
    const key = b.row < 7.4 ? dir : steer(b, h ? holeCol(b, h) : mid);
    if (t === 26) shotAt = t;
    const c = shotAt >= 0 && t < shotAt + 3 ? 'C' : '';
    yield* b.hold((c ? '' : key) + (both ? '' : 'B') + c, 1);
  }
  for (let t = 0; t < 200 && !(b.ground && b.row < 14); t++) yield* b.hold(b.row < 15.5 ? steer(b, tana, 3) : '', 1);
  yield* b.until(() => b.sig('go') > 0, '', 300, '2人が棚に乗る');
  yield* b.go(21.5);
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* tobu(b);
      yield* b.go(24.5);
      yield* hirou(b);
      yield* b.go(33);
    },
    *z(b) {
      yield* b.go(3);
      yield* hirou(b);
      yield* tobu(b);
      yield* b.go(33);
    },
  },
  {
    *m(b) {
      yield* b.go(5.3, { tol: 0.15 });
      yield* b.until(() => !!yours(b), '', 900);
      yield* b.until(() => Math.abs(b.entCol(b.ent('mover')) - 17.6) < 0.6, '', 900, '床が来る');
      yield* shot(b, 'DR', 'f');
      yield* b.until(() => b.mateCol > 22 && b.mate.on !== 0, '', 900, '相方が上がる');
      yield* otiru(b);
      yield* b.go(34);
    },
    *z(b) {
      yield* b.go(6.5);
      yield* shot(b, 'D', 'f');
      yield* b.until(() => !!yours(b) && yours(b)!.ent >= 0, '', 900, '動く床の穴');
      yield* otiru(b);
      yield* b.go(34);
    },
  },
  {
    *m(b) {
      yield* b.until(() => yours(b)?.k === 'c' && b.mateCol > 9 && b.mateRow > 9, '', 1500, '天井の穴');
      yield* b.go(7.6);
      yield* b.until(() => b.ground && b.row > 9, '', 200, '板');
      yield* b.until(() => b.ground && b.row > 18, 'L', 300, '床へ');
      yield* b.go(5);
      const n = passed(b);
      yield* b.until(() => b.mateCol > 11, '', 900);
      yield* b.tap('C', 'D');
      for (let t = 0; t < 3000 && b.col < 22; t++) yield* b.hold(mine(b)?.k === 'f' ? steer(b, holeCol(b, mine(b)!), 3) : '', 1);
      yield* b.until(() => passed(b) > n && b.col > 22, '', 1, '回る');
      yield* b.until(() => b.ground, 'R', 300, '崖');
      yield* b.go(27.8);
      yield* shot(b, 'U', 'c');
      yield* b.go(33);
    },
    *z(b) {
      if (b.mateCol > b.col) yield* b.hold('RA', 16);
      yield* b.until(() => b.row > 5, 'R', 300, '穴へ');
      yield* b.until(() => b.ground && b.row > 9, '', 200, '板');
      yield* b.go(7.9, { tol: 0.15 });
      yield* b.wait(6);
      yield* shot(b, 'UL', 'c');
      yield* b.go(10.5);
      yield* b.until(() => b.ground, '', 200);
      yield* b.go(12.4);
      yield* b.run(20.6, { timeout: 2400 });
      yield* b.go(21.9, { timeout: 2400 });
      yield* shot(b, 'DR', 'f');
      const n = passed(b);
      yield* b.until(() => yours(b)?.k === 'c' && holeCol(b, yours(b)!) > 26, '', 2400, '崖の上の穴');
      for (let t = 0; t < 400 && passed(b) === n; t++) yield* b.hold(steer(b, holeCol(b, mine(b)!), 3), 1);
      yield* b.go(33);
    },
  },
  {
    *m(b) {
      yield* b.until(() => b.mateRow > 9, '', 400, '相方が先に降りる');
      yield* b.wait(20);
      yield* b.until(() => b.row > 8, 'R', 200);
      yield* b.until(() => b.ground, '', 200);
      yield* tasuke(b, 0);
      yield* narasu(b, 1);
      yield* tasuke(b, 2);
      yield* narasu(b, 3);
      yield* b.go(34.2);
    },
    *z(b) {
      if (b.mateCol > b.col) yield* b.hold('RA', 16);
      yield* b.until(() => b.row > 8, 'R', 200);
      yield* b.until(() => b.ground, '', 200);
      yield* narasu(b, 0);
      yield* tasuke(b, 1);
      yield* narasu(b, 2);
      yield* tasuke(b, 3);
      yield* b.go(34.2);
    },
  },
  {
    *m(b) { yield* ireka(b, 2.4, 4.5, 14.9); },
    *z(b) { yield* ireka(b, 14.6, 12.5, 2); },
  },
];
