import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';

export const bond = (b: Bot): any => b.s.x.mag.bond;
export const stuck = (b: Bot, i: number): any => b.s.x.mag.st[i];
export const both = (b: Bot): boolean => !!bond(b);
/** 肩車で、i が上 */
export const top = (b: Bot, i: number): boolean => !!bond(b)?.v && bond(b).up === i;
/** 自分が肩車の上になる(↑を、なるまで) */
export function* climb(b: Bot): BotGen {
  while (!top(b, b.i)) {
    yield* b.tap('U');
    yield* b.wait(8);
  }
}
/** くっつくまで待つ */
export function* stickTo(b: Bot): BotGen { yield* b.until(() => both(b), '', 600, 'くっつく'); }
/** 色を変えて、相方と違う色にする */
export function* turn(b: Bot): BotGen {
  while (b.me.pol === b.mate.pol) {
    yield* b.tap('C');
    yield* b.wait(14);
  }
}

export const SOLVE: SecSolve[] = [
  {
    // でこ同士
    *m(b) {
      yield* stickTo(b);
      yield* b.until(() => Math.max(b.col, b.mateCol) > 11.2, 'R', 300, '段の前');
      yield* b.react('R');
      yield* b.hold('RA', 30);
      yield* b.until(() => b.col > 17 && b.row > 12.9, 'R', 300, '段を越える');
      yield* b.wait(20);
      yield* b.tap('C');
      yield* b.until(() => !both(b) && b.ground && b.mate.on > 0, '', 200, '離れる');
      const left = b.col < b.mateCol;
      yield* b.go(left ? 20.5 : 24.5);
      yield* b.until(() => b.ent('door').op === 1, '', 600, '扉');
      yield* b.run(b.lv.secs[0].w / 32 + 1.6);
      yield* b.go(b.lv.secs[0].w / 32 + 2.5);
    },
    *z(b) {
      yield* stickTo(b);
      yield* b.until(() => Math.max(b.col, b.mateCol) > 11.2, 'R', 300, '段の前');
      yield* b.react('R');
      yield* b.hold('RA', 30);
      yield* b.until(() => b.col > 17 && b.row > 12.9, 'R', 300, '段を越える');
      yield* b.until(() => !both(b) && b.ground && b.mate.on > 0, '', 200, '離れる');
      const left = b.col < b.mateCol;
      yield* b.go(left ? 20.5 : 24.5);
      yield* b.until(() => b.ent('door').op === 1, '', 600, '扉');
      yield* b.go(b.lv.secs[0].w / 32 + 2.5);
    },
  },
  {
    // はじめての打ち上げ。ミチが上
    *m(b) {
      yield* turn(b);
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => !both(b), '', 600, '打ち上げ');
      yield* b.until(() => b.row < 6.6, '', 100, '上がる');
      yield* b.until(() => b.ground && b.col > 12, 'R', 200, '崖の上');
      yield* b.go(12.7);
      yield* b.until(() => b.mate.on > 0 && b.mateCol > 9.5, '', 300);
      yield* b.react();
      yield* turn(b);
      yield* b.until(() => both(b), 'B', 600, '吸い上げ');
      yield* b.wait(20);
      yield* b.until(() => b.s.sec === 2, 'R', 400, '次へ');
    },
    *z(b) {
      yield* b.until(() => both(b) && top(b, 0), '', 600, '肩車');
      yield* b.go(10.6);
      yield* b.wait(6);
      yield* b.tap('C');
      yield* b.until(() => b.mate.on > 0 && b.mateRow < 8, '', 300, '相方が上へ');
      yield* b.go(11.2);
      yield* b.until(() => b.me.pol !== b.mate.pol, '', 300, '色が変わる');
      while (!both(b)) {
        yield* b.react();
        yield* b.hold('A', 24);
        yield* b.until(() => both(b) || b.ground, 'R', 200, '上がる');
      }
      yield* b.until(() => b.s.sec === 2, 'R', 400, '次へ');
    },
  },
  {
    // ふんばれ! ヅレが前
    *m(b) {
      yield* turn(b);
      yield* stickTo(b);
      yield* b.until(() => b.mateCol > 7.6, 'R', 200, '端へ');
      if (b.mateCol < b.col) yield* climb(b), yield* b.tap('D', 'L');
      yield* b.react('B');
      yield* b.hold('B', 12);
      yield* b.tap('C', 'B');
      yield* b.until(() => !both(b), 'B', 60);
      yield* b.until(() => b.mate.on > 0 && b.mateCol > 15, '', 300, '相方が渡る');
      yield* b.until(() => b.me.pol !== b.mate.pol && b.mate.grab === 2, '', 300);
      yield* b.go(4.5);
      yield* b.react();
      yield* b.until(() => b.col > 8.3, 'R', 200);
      yield* b.until(() => both(b), 'RA', 200, '吸われて渡る');
      yield* b.until(() => b.s.sec === 3, 'R', 500, '次へ');
    },
    *z(b) {
      yield* stickTo(b);
      yield* b.until(() => b.col > 7.6 || !both(b), 'R', 200, '端へ');
      yield* b.until(() => !both(b), '', 200, '撃たれる');
      yield* b.until(() => b.ground, 'R', 200, '渡る');
      yield* b.go(15.7);
      yield* b.react();
      yield* turn(b);
      yield* b.until(() => both(b), 'B', 700, '吸い寄せる');
      yield* b.until(() => b.s.sec === 3, 'R', 500, '次へ');
    },
  },
  {
    // ボタン番と発射係
    *m(b) {
      yield* turn(b);
      yield* b.until(() => both(b) && top(b, 1), '', 600);
      yield* b.go(8.2);
      yield* b.wait(6);
      yield* b.tap('C');
      yield* b.until(() => b.mate.on > 0 && b.mateRow < 17 && b.me.pol !== b.mate.pol, '', 400, '相方が上へ');
      while (!both(b)) {
        yield* b.go(8.6);
        yield* b.react();
        yield* b.hold('A', 24);
        yield* b.until(() => both(b) || b.ground, '', 200, '上がる');
      }
      yield* climb(b);
      yield* b.until(() => !both(b), '', 400, '打ち上げ');
      yield* b.until(() => b.ground, 'L', 300, '板へ');
      yield* b.go(1.5);
      yield* turn(b);
      yield* b.go(8.5);
      yield* b.until(() => both(b), 'B', 600, '吸い上げ');
      yield* b.until(() => b.s.sec === 4, 'R', 500, '次へ');
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => !both(b), '', 400, '打ち上げ');
      yield* b.until(() => b.row < 15, '', 100);
      yield* b.until(() => b.ground, 'R', 200, '棚へ');
      yield* b.go(11.5);
      yield* b.react();
      yield* turn(b);
      yield* b.until(() => both(b), 'B', 600, '吸い上げ');
      yield* b.until(() => top(b, 0), '', 300, '肩車');
      yield* b.go(11.5, { tol: 0.08 });
      yield* b.until(() => b.s.e.some((e) => e.t === 'magita' && e.w > 120), '', 200, '板が出る');
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => b.s.e.some((e) => e.t === 'magita' && e.w > 150) && b.mate.pol !== b.me.pol && b.mate.grab === 2, '', 900, '橋');
      yield* b.go(9.6);
      while (!both(b)) {
        yield* b.react();
        yield* b.hold('A', 24);
        yield* b.until(() => both(b) || b.ground, '', 200, '上がる');
      }
      yield* b.until(() => b.s.sec === 4, 'R', 500, '次へ');
    },
  },
  {
    // 除夜の鐘。ミチが下、ヅレが上
    *m(b) {
      yield* turn(b);
      yield* b.until(() => both(b) && top(b, 1), '', 600);
      yield* b.go(9.5);
      yield* b.react();
      yield* b.tap('C');
      while (!b.sig('g')) {
        const d = b.mateCol + (b.mate.vx * 4) / 32 - b.col;
        yield* b.hold(Math.abs(d) < 0.16 ? '' : d > 0 ? 'R' : 'L', 1);
      }
      yield* b.until(() => b.col > 22.6, 'R', 400);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => !both(b), '', 600, '打ち上げ');
      while (!b.sig('g')) {
        const g = b.ent('maggong');
        const d = [9.5, 12.5, 6.5][Math.min(2, g.n)] - b.col - (b.me.vx * 5) / 32;
        yield* b.hold(Math.abs(d) < 0.16 ? '' : d > 0 ? 'R' : 'L', 1);
      }
      yield* b.until(() => b.col > 22.6, 'R', 400);
    },
  },
];
