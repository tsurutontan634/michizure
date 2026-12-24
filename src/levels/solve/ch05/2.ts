// 5-2 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { both, climb, stickTo, stuck, top } from './1.ts';

/** この先の噴き口の、いまの時計(0で噴き始め)。d は、自分の右の端から噴き口までのタイル */
const ahead = (b: Bot, per: number): { d: number; t: number }[] => {
  const x = b.me.x + b.me.w;
  return b.s.e.filter((e) => e.t === 'magjet').map((e) => ({ d: (e.x - x) / 32, t: e.tm % per }));
};
/** 蒸気の手前で止まるか。周期140で、最初の50が噴く */
const jet = (b: Bot): boolean => ahead(b, 140).some((j) => j.d > -0.2 && j.d < 0.65 && !(j.t >= 52 && j.t < 106));
/** 天井を歩いて x まで。先頭でない人は、2.4タイル空ける */
function* roof(b: Bot, x: number, lead: boolean): BotGen {
  while (b.col < x) {
    const go = !jet(b) && (lead || b.mateCol - b.col > 2.4);
    yield* b.hold(go ? 'R' : '', 1);
  }
}
/** せーので跳んで、ミチが金具につかまるまで */
function* hopTo(b: Bot): BotGen {
  while (!stuck(b, 0)) {
    yield* b.react();
    yield* b.wait(8);
    yield* b.hold('A', 30);
    yield* b.until(() => !!stuck(b, 0) || b.ground, '', 100);
  }
}
/** 下の人が C→↑→C で、次の板へ飛ぶ */
function* rocket(b: Bot): BotGen {
  yield* b.react();
  yield* b.tap('C');
  yield* b.wait(12);
  if (!both(b) && b.ground) yield* b.hold('A', 8);
  yield* b.until(() => both(b), '', 200, '吸われる');
  yield* climb(b);
  yield* b.react();
  yield* b.tap('C');
  yield* b.until(() => !both(b), '', 100, '発射');
}

/** 間合いをくれ。右にいる方が先頭 */
function* kanran(b: Bot): BotGen {
  yield* b.until(() => b.me.pol === b.mate.pol && b.ground && b.mate.on > 0, '', 200);
  yield* b.wait(40);
  const lead = b.col > b.mateCol;
  const o = 1 - b.i;
  if (!lead) yield* b.until(() => !!stuck(b, o) && b.mateCol > 6.4, '', 500, '相方が天井へ');
  yield* b.go(3.4);
  yield* b.hold('RA', 6);
  yield* b.until(() => !!stuck(b, b.i), 'RA', 100, '天井へ');
  if (lead) {
    yield* roof(b, 6.8, true);
    yield* b.until(() => !!stuck(b, o), '', 400, '相方も');
    yield* roof(b, 21.4, true);
  } else yield* roof(b, 17.4, false);
  yield* b.until(() => !!b.sig(4), '', 900, '柵');
  if (!lead) yield* b.until(() => b.mateCol > 25, '', 400);
  yield* roof(b, 22.7, lead);
  yield* b.tap('A');
  yield* b.until(() => b.ground && b.col > 24, 'R', 200, '床へ');
  yield* b.until(() => b.col > 31.9 || b.s.sec === 2, 'R', 300);
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* stickTo(b);
      yield* b.until(() => !!stuck(b, 1), 'R', 300, '谷へ');
      yield* b.wait(20);
      yield* b.until(() => b.mateCol > 16 && both(b), 'R', 600, '右端へ');
      yield* climb(b);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => !both(b), '', 60);
      yield* b.until(() => b.row < 9.4, '', 100);
      yield* b.until(() => b.ground && b.col > 18.2, 'R', 200, '崖へ');
      yield* b.go(18.7);
      yield* b.until(() => both(b), 'B', 400, '吸う');
      yield* b.until(() => b.s.sec === 1, 'R', 400);
    },
    *z(b) {
      yield* stickTo(b);
      yield* b.until(() => !!stuck(b, 1), 'R', 300, '谷へ');
      yield* b.wait(20);
      yield* b.until(() => b.col > 16.4 && both(b), 'R', 600, '右端へ');
      yield* b.until(() => !both(b) && b.mate.on > 0 && b.mateRow < 9.2, '', 300, '相方が崖へ');
      yield* b.until(() => b.mate.grab === 2, '', 300);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => both(b), '', 200, '吸われる');
      yield* b.until(() => b.s.sec === 1, 'R', 400);
    },
  },
  { m: kanran, z: kanran },
  {
    *m(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => !!stuck(b, 0), '', 200, '天井へ');
      yield* b.until(() => both(b), '', 300, '相方がぶら下がる');
      // 火柱が止むまで、手前で待つ。真下のまま進むと、相方が燃える
      for (const [stop, end] of [[11.2, 14], [17.8, 20.4]] as const) {
        yield* b.until(() => b.col > stop, 'R', 300, '火柱の手前');
        yield* b.until(() => ahead(b, 150).some((j) => j.d > 0 && j.d < 1.5 && j.t > 62 && j.t < 95), '', 300, '火が止む');
        yield* b.until(() => b.col > end, 'R', 300, '火柱を越える');
      }
      yield* b.until(() => b.col > 26.6, 'R', 300, '出口の上');
      yield* b.tap('A');
      yield* b.until(() => b.s.sec === 3, 'R', 400);
    },
    *z(b) {
      yield* b.until(() => !!stuck(b, 0) && b.me.pol === b.mate.pol, '', 700, '相方が天井へ');
      yield* b.react();
      yield* b.tap('C');
      yield* b.wait(8);
      while (!both(b)) {
        yield* b.go(b.mateCol);
        yield* b.hold('A', 20);
        yield* b.until(() => both(b) || b.ground, '', 100);
      }
      while (b.s.sec < 3) {
        if (stuck(b, 0) && both(b) && !top(b, 0)) yield* b.tap('D'), yield* b.wait(10);
        else yield* b.hold(stuck(b, 0) ? '' : 'R', 1);
      }
    },
  },
  {
    *m(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => Math.abs(b.col - 2.5) < 0.15, '', 200);
      yield* hopTo(b);
      for (const x of [10, 20, 29]) {
        yield* b.until(() => b.col > x + 0.35, '', 500, '灰色');
        yield* b.react();
        yield* b.tap('C');
        yield* b.wait(30);
      }
      yield* b.until(() => b.col > 35.5, '', 400, '出口');
      yield* b.tap('A');
      yield* b.until(() => b.s.sec === 4, 'R', 400);
    },
    *z(b) {
      yield* b.until(() => both(b) && top(b, 0), '', 400);
      yield* b.go(2.5, { tol: 0.1 });
      yield* hopTo(b);
      for (const x of [10, 20, 29]) {
        yield* b.until(() => b.col > x + 0.35, '', 500, '灰色');
        yield* b.react();
        yield* b.tap('C');
        yield* b.wait(30);
      }
      yield* b.until(() => b.s.sec === 4, 'R', 600);
    },
  },
  {
    // ヅレが最初の弾
    *m(b) {
      yield* b.until(() => both(b) && top(b, 1), '', 500);
      yield* b.go(2);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => !both(b), '', 60);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板1');
      yield* rocket(b);
      yield* b.until(() => !!stuck(b, 0), '', 200, '板2');
      yield* b.until(() => !stuck(b, 1), '', 400);
      yield* b.until(() => !!stuck(b, 1) && b.mateRow < b.row - 2, '', 400, '相方が板3');
      yield* rocket(b);
      yield* b.until(() => b.row < 8, '', 200);
      yield* b.until(() => b.ground, 'R', 200, '出口');
      yield* b.go(6.6);
      yield* b.until(() => both(b), 'B', 600, '吸う');
      yield* b.go(12);
      yield* b.go(13.5);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => !both(b), '', 200);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板1');
      yield* b.until(() => !!stuck(b, 0), '', 400, '相方が板2');
      yield* rocket(b);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板3');
      yield* b.until(() => b.mate.on > 0 && b.mate.grab === 2, '', 500, '相方が出口');
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => both(b), '', 200, '吸われる');
      yield* b.go(13);
    },
  },
];
