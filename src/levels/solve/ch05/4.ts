// 5-4 の自動操作
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { both, climb, stickTo, stuck, top } from './1.ts';

const swapOf = (b: Bot): any => b.s.e.find((e) => e.t === 'magswap' && e.sec === b.sec);
/** 床がいま、張りつく色か(走る人は2人とも朱) */
const sticky = (b: Bot): boolean => !swapOf(b).minv;
const PIT = [[5, 11], [13, 19], [21, 27]];
/** レバーの人。相方が溝の右端で止まったら引き、足場に立ったら戻す */
function* lever(b: Bot): BotGen {
  while (b.mateCol < 27.2 || !b.mate.on) {
    const end = PIT.some(([, q]) => b.mateCol > q - 1.35 && b.mateCol < q);
    const st = stuck(b, 1 - b.i);
    if (sticky(b) ? st && end && Math.abs(b.mate.vx) < 0.1 : b.mate.on > 0 && !st) {
      yield* b.tap('B');
      yield* b.wait(24);
    } else yield 0;
  }
}
/** 走る人 */
function* runner(b: Bot): BotGen {
  for (const [p, q] of PIT) {
    yield* b.until(() => sticky(b) && !swapOf(b).warn, '', 600, '床が戻る');
    yield* b.until(() => b.col > q - 0.95 && !!stuck(b, b.i), 'R', 300, `溝${p}の右端`);
    yield* b.until(() => !stuck(b, b.i), '', 300, '跳ばして');
    yield* b.wait(12);
    yield* b.until(() => b.ground, 'R', 120, '足場');
    if (q < 27) yield* b.go(q + 0.9);
  }
}

/** 床の上を走る人。相方が下がっている間は跳ばない */
function* omote(b: Bot, bumps: number[], end: number): BotGen {
  while (b.col < end) {
    const near = bumps.some((x) => x - b.col > 0.3 && x - b.col < 1.7);
    const low = b.mateRow > 8.5;
    if (b.col - b.mateCol > 2.2 || (low && b.col - b.mateCol > -0.6) || (near && low)) yield 0;
    else yield word('R', near && b.ground ? 'A' : '');
  }
}
/** 床の裏を走る人。釘の手前で C、すぐもう一度 C */
function* ura(b: Bot, spikes: number[], end: number): BotGen {
  while (b.col < end) {
    const x = spikes.find((q) => q - b.col > 1.35 && q - b.col < 2.2);
    if (x !== undefined) {
      yield* b.until(() => b.mate.on > 0 && b.mateCol > b.col - 0.2, '', 300, '上で待つ');
      yield* b.react();
      yield* b.hold('RC', 3);
      yield* b.hold('R', 13);
      yield* b.hold('RC', 3);
      yield* b.hold('R', 22);
    } else yield b.col - b.mateCol > 2 ? 0 : word('R');
  }
}

/** 朱い人。虫から逃げ、壁ぎわでは跳び越える。[lo, hi] の中にいる */
function* nige(b: Bot, lo: number, hi: number, done: () => boolean): BotGen {
  const q = b.s.e.find((e) => e.t === 'magmushi')!;
  let dir = 0;
  let keep = 0;
  while (!done()) {
    const x = b.col;
    const d = (q.x + q.w / 2) / 32 - b.ox - x;
    const away = d > 0 ? -1 : 1;
    const wall = away < 0 ? x - lo : hi - x;
    let jump = false;
    if (b.ground && keep <= 0) {
      if (Math.abs(d) < 5 && wall < 5 && Math.abs(b.mateCol - x) > 6.5) {
        dir = -away;
        keep = 44;
      } else dir = wall < 0.6 || Math.abs(d) > 9 ? 0 : away;
    }
    if (b.ground && keep > 0 && Math.sign(d) === dir && Math.abs(d) < 3.7) jump = true;
    keep--;
    yield* b.hold((dir > 0 ? 'R' : dir < 0 ? 'L' : '') + (jump || (!b.ground && b.me.vy < 0) ? 'A' : ''), 1);
  }
}
/** 弁の台へ上がって、n が回るまで B */
function* ben(b: Bot, from: number, to: number, n: number, x = to): BotGen {
  const q = b.s.e.find((e) => e.t === 'magmushi')!;
  while (Math.abs(b.col - from) > 0.3) {
    // 途中に虫がいたら、跳び越える
    const d = (q.x + q.w / 2) / 32 - b.ox - b.col;
    const w = from - b.col;
    yield* b.hold((w > 0 ? 'R' : 'L') + ((b.ground ? !q.gone && d * w > 0 && Math.abs(d) < 3.6 : b.me.vy < 0) ? 'A' : ''), 1);
  }
  yield* b.go(from);
  yield* b.until(() => Math.abs(b.mateCol - to) > 8, 'B', 900, '相方が離れる');
  yield* b.jumpTo(to);
  yield* b.go(x);
  yield* b.until(() => b.sig(n) > 0, 'B', 900, `弁${n}`);
}
/** 色を pol にする */
function* iro(b: Bot, pol: number): BotGen {
  while (b.me.pol !== pol) {
    yield* b.tap('C');
    yield* b.wait(12);
  }
}
/** 虫までの、横の距離 */
const mushi = (b: Bot): number => {
  const q = b.s.e.find((e) => e.t === 'magmushi')!;
  return Math.abs((q.x + q.w / 2) / 32 - b.ox - b.col);
};
/** 朱い方が鬼。左にいる人が弁1、右にいる人が弁2と弁3。色を入れ替えて、鬼も交代 */
function* oni(b: Bot): BotGen {
  yield* stickTo(b);
  yield* b.until(() => Math.max(b.col, b.mateCol) > 10, 'R', 400);
  if (b.i === 0) yield* b.tap('C');
  yield* b.until(() => !both(b), '', 100);
  yield* b.until(() => b.ground, '', 200);
  if (b.col < b.mateCol) {
    yield* b.go(3.4);
    yield* iro(b, -1);
    yield* ben(b, 3.4, 5.5, 1);
    yield* b.react();
    yield* iro(b, 1);
    yield* nige(b, 0.8, 17, () => b.sig(2) > 0);
    yield* nige(b, 0.8, 16, () => b.mateCol < 15.6);
    yield* nige(b, 0.8, 29.2, () => b.sig(3) > 0);
  } else {
    yield* b.until(() => b.col > 17, 'R', 300);
    yield* iro(b, 1);
    yield* nige(b, 13, 29.2, () => b.sig(1) > 0 && b.ground && mushi(b) > 5);
    yield* b.react();
    yield* iro(b, -1);
    yield* b.until(() => b.ground, '', 100);
    yield* ben(b, 26.6, 24.5, 2);
    yield* ben(b, 22.4, 17.8, 3, 14.5);
  }
  yield* b.until(() => b.s.sec === 3, 'R', 600);
}
/** 煙突。張りついている人が運転手。ノコの手前で向かいへ跳び、灰色の間に2人で C */
function* entotsu(b: Bot): BotGen {
  const q = swapOf(b);
  const saws = b.s.e.filter((e) => e.t === 'saw' && e.sec === b.sec);
  // 肩車になって、右の壁へ。張りつくのは、壁と違う色の人
  if (b.i === 1) yield* stickTo(b), yield* climb(b);
  yield* b.until(() => both(b) && top(b, 1), '', 300);
  let swapped = false;
  let hold = 0;
  while (b.col < 7.6) {
    if (q.neu && !swapped && q.tm > 262) {
      swapped = true;
      yield* b.tap('C');
      continue;
    }
    if (!q.neu) swapped = false;
    const st = stuck(b, b.i);
    if (!st) {
      hold = 0;
      yield* b.hold(b.ground && b.row > 34.5 ? 'R' : '', 1);
      continue;
    }
    const wall = st.f === 'r' ? 0 : 1; // 0=左の壁 1=右の壁
    const topY = Math.min(b.me.y, b.mate.y);
    const saw = saws.find((e) => (e.x + e.w / 2 < b.lv.secs[b.sec].x + 128 ? 0 : 1) === wall && e.y + e.h < topY + 8 && e.y + e.h > topY - 70);
    if (saw) {
      hold++;
      const t = q.tm;
      yield* b.hold(hold > 10 && !(t > 225) ? 'A' : '', 1);
    } else {
      hold = 0;
      yield* b.hold('U', 1);
    }
  }
  yield* b.until(() => b.s.sec !== b.sec, 'R', 400);
}

/** 床の表と裏。前半は表、後半は裏 */
function* sakiOmote(b: Bot): BotGen {
  yield* b.until(() => b.mateRow > 8.5 && b.mate.on > 0, '', 300);
  yield* b.go(2.2);
  yield* b.jumpTo(8);
  yield* b.until(() => b.mateRow < 8.3 && !b.mate.on && b.mateCol > 5.3, '', 400, '裏につく');
  yield* omote(b, [9, 14], 20.4);
  yield* b.until(() => b.mate.on > 0 && b.mateRow > 9 && b.mateCol > 20, '', 300);
  yield* b.until(() => b.mateCol > 27.5 && b.mateRow < 6.2 && b.mate.on > 0, '', 500, '交代');
  yield* b.until(() => b.ground && b.row > 7, 'R', 200);
  yield* b.until(() => b.ground && b.col > 26.2 && b.row > 9, 'R', 100);
  yield* b.go(26.6);
  yield* b.tap('C');
  yield* b.wait(10);
  while (b.row > 8.2) yield* b.hold(b.col < 27.6 ? 'RA' : 'A', 8), yield* b.wait(10);
  yield* ura(b, [33, 38], 42.4);
  yield* b.until(() => both(b), 'R', 300, '引き上げ');
  yield* b.until(() => b.s.sec === 2, 'R', 600);
}
/** 前半は裏、後半は表 */
function* sakiUra(b: Bot): BotGen {
  yield* b.until(() => b.row > 8.5 && b.ground, 'R', 200, '下へ');
  yield* b.go(4.6);
  yield* b.until(() => b.mateCol > 6 && b.mate.on > 0, '', 300);
  yield* b.tap('C');
  yield* b.wait(10);
  while (b.row > 8.2) yield* b.hold(b.col < 5.6 ? 'RA' : 'A', 8), yield* b.wait(10);
  yield* ura(b, [12, 17], 20.8);
  yield* b.tap('C');
  yield* b.until(() => b.ground && b.row > 9, 'R', 200, '島へ');
  yield* b.go(22.4);
  yield* b.until(() => b.ground && b.col > 24 && b.row < 8.2, 'RA', 100, '踏み台');
  yield* b.wait(4);
  yield* b.until(() => b.ground && b.col > 27.4 && b.row < 6.2, 'RA', 100, '床の上へ');
  yield* b.go(28.4);
  yield* b.until(() => b.mateRow < 8.3 && !b.mate.on && b.mateCol > 27.2, '', 600, '裏につく');
  yield* omote(b, [31, 36, 42], 45.6);
  yield* b.until(() => both(b), 'B', 400, '引き上げ');
  yield* b.until(() => b.s.sec === 2, 'R', 600);
}
const omoteUra = (b: Bot): BotGen => (b.col > b.mateCol ? sakiUra(b) : sakiOmote(b));

export const SOLVE: SecSolve[] = [
  {
    // 先に走るのはミチ
    *m(b) {
      yield* runner(b);
      yield* b.go(31.5);
      yield* lever(b);
      yield* b.go(36.4);
    },
    *z(b) {
      yield* b.go(1.5);
      yield* lever(b);
      yield* b.until(() => b.mateCol > 30.5 && b.mate.on > 0, '', 400, '交代');
      yield* runner(b);
      yield* b.go(35);
    },
  },
  { m: omoteUra, z: omoteUra },
  { m: oni, z: oni },
  { m: entotsu, z: entotsu },
  {
    *m(b) {
      yield* b.until(() => both(b) && top(b, 1), '', 500);
      yield* b.go(7, { tol: 0.4 });
      yield* b.until(() => !both(b), '', 600, '分かれる');
      yield* b.until(() => b.mateCol > 10.5 && b.mate.on > 0 && b.mate.grab === 2, '', 600, '出口の人');
      yield* b.until(() => b.mate.grab === 2 && b.mateCol > 10, '', 300);
      yield* b.until(() => b.col > 10.6 && b.ground, 'R', 400, '吸われる');
      yield* b.go(20);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => b.mateCol > 6.3, '', 300);
      let n = 0;
      for (let was = 0; n < 2; ) {
        const v = b.me.vy;
        if (v < -12 && was >= -12) n++;
        was = v;
        yield 0;
      }
      yield* b.tap('C');
      yield* b.until(() => !both(b), '', 100);
      yield* b.until(() => b.ground, 'R', 300, '出口');
      yield* b.go(11.2);
      yield* b.tap('C');
      yield* b.until(() => b.mateCol > 10.4 && b.mate.on > 0, 'B', 600, '吸う');
      yield* b.go(20);
    },
  },
];
