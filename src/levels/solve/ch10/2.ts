// 10-2 の自動操作。床0の行は 20
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { Nawa } from '../ch02/lib.ts';
import { fling, pick } from '../ch04/grab.ts';
import { Omo } from '../ch04/lib.ts';
import { opened, takeAt } from '../ch07/util.ts';

const R0 = 20;
const same = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
/** 前(右)にいるのは自分か。同じ列なら ヅレ が前 */
const mae = (b: Bot): boolean => (Math.abs(b.col - b.mateCol) > 0.1 ? b.col > b.mateCol : b.i === 1);
/** 2人とも止まって n フレームたつまで */
function* still(b: Bot, n: number, ok: () => boolean = () => true): BotGen {
  let c = 0;
  yield* b.until(() => (c = b.ground && b.mate.on > 0 && Math.abs(b.me.vx) + Math.abs(b.mate.vx) < 0.4 && ok() ? c + 1 : 0) >= n, '', 900, 'そろう');
}

// ① 足場 [左, 右, 高さ, 乗る色(0朱 1青緑 -1ふつう)]
const PADS: [number, number, number, number][] = [
  [0, 7, 0, -1], [10, 12, 1, 1], [15, 17, 2, 0], [20, 22, 3, 1], [25, 29, 4, -1], [30, 34, 8, -1], [37, 39, 9, 0], [42, 44, 10, 1], [47, 59, 11, -1],
];
/** つるつるの壁(高さ4)。担ぐ人の頭から登って、引き上げる */
function* kabe(b: Bot, up: boolean, base: number, edge: number): BotGen {
  const a = new Nawa(b, base);
  if (!up) {
    yield* a.until(() => a.qx < a.x - 0.7 && a.mate.on === 1, '', 400);
    yield* a.go(edge - 0.5);
    yield* a.until(() => a.qh > 3.9 && a.mate.on > 0);
    yield* a.wait(16);
    yield* a.until(() => a.h > 3.9 && a.me.on > 0, 'R', 1500);
    return;
  }
  for (let n = 0; n < 5 && a.x > a.qx - 0.7; n++) {
    yield* a.hop(a.qx - 1.8);
    yield* a.wait(4);
  }
  yield* a.until(() => Math.abs(a.qx - (edge - 0.5)) < 0.3 && a.mate.on > 0);
  yield* a.go(edge - 2.2);
  for (let n = 0; n < 8 && a.h < 3.9; n++) {
    yield* a.hop(a.qx);
    yield* a.wait(6);
    if (a.me.on === 3) yield* a.hop(edge + 1);
    else yield* a.go(edge - 2.2);
  }
  yield* a.hoist(() => a.mate.on > 0 && a.qh > 3.9);
}
const s1 = same(function* (b) {
  const a = new Nawa(b, R0);
  const on = (h: { on: number }, x: number, y: number, k: number): boolean => h.on > 0 && h.on !== 3 && x > PADS[k][0] - 0.4 && x < PADS[k][1] + 1.4 && Math.abs(y - PADS[k][2]) < 0.2;
  for (let k = 0; k + 1 < PADS.length; k++) {
    const [, x1, h1, c1] = PADS[k + 1];
    if (k === 4) {
      yield* kabe(b, !mae(b), R0 - 4, 30);
      continue;
    }
    yield* a.until(() => on(a.me, a.x, a.h, k) && on(a.mate, a.qx, a.qh, k), '', 900);
    const E = PADS[k][1] + 1;
    if (mae(b)) {
      // 乗る色が合わなければ、その場で1回跳ぶ
      if (c1 >= 0 && b.s.flip !== 1 - c1) {
        yield* a.hop(a.x);
        yield* a.wait(6);
      }
      yield* a.go(E - 0.35);
      yield* a.until(() => on(a.mate, a.qx, a.qh, k) && a.qx > E - 2.6, '', 300);
      yield* a.wait(4);
      yield* a.hop(PADS[k + 1][0] + 1.5);
      yield* a.until(() => a.dangling || on(a.mate, a.qx, a.qh, k + 1), 'B', 500);
      yield* a.hoist(() => on(a.mate, a.qx, a.qh, k + 1));
      yield* a.go(x1 + 0.6);
    } else {
      yield* a.until(() => a.qx > E - 1 || a.qx > E, '', 200);
      yield* a.go(E - 1.5, '', 60);
      yield* a.until(() => a.qx > E + 1.4 && a.mate.on > 0, '', 300);
      yield* a.wait(16);
      yield* a.until(() => on(a.me, a.x, a.h, k + 1), () => (a.h > h1 - 1 || a.me.on ? 'R' : ''), 900);
    }
  }
  yield* new Nawa(b, R0).meet(62.5);
});

// ② 見えない人から渡る(自動操作は板の場所を知っている)
function* wataru(b: Bot, names: number[], to: number): BotGen {
  for (const n of names) {
    const e = b.s.e.filter((q) => q.t === 'iroita' && q.sec === b.sec)[n];
    yield* b.react();
    yield* b.jumpTo((e.x + e.w / 2) / 32 - b.ox);
    yield* b.go((e.x + e.w / 2) / 32 - b.ox + 0.4, { timeout: 60 });
  }
  yield* b.react();
  yield* b.jumpTo(to);
}
function* turnTo(b: Bot, names: number[], from: number, to: number, first: boolean): BotGen {
  if (!first) {
    yield* b.until(() => b.mateCol > to - 0.6 && b.mate.on > 0, '', 1500, '相方が渡る');
    yield* b.wait(8);
  }
  yield* b.go(from);
  yield* wataru(b, names, to);
}
const s2: SecSolve = {
  *m(b) {
    yield* turnTo(b, [0, 1, 2], 7.6, 24.4, true);
    yield* b.go(27);
    yield* b.until(() => b.mateCol > 23.3 && b.mate.on > 0, '', 1500);
    yield* b.wait(10);
    // 色をそろえる
    yield* b.jumpTo(b.col);
    yield* turnTo(b, [3, 4, 5], 29.6, 47, false);
    yield* new Nawa(b, R0).meet(53.5);
  },
  *z(b) {
    yield* turnTo(b, [0, 1, 2], 7.6, 24, false);
    yield* b.until(() => b.s.flip === 0 && b.mate.on > 0, '', 300);
    yield* b.wait(10);
    if (b.col < b.mateCol) yield* b.jumpTo(b.mateCol + 1.6);
    if (b.s.flip !== 0) {
      yield* b.wait(4);
      yield* b.jumpTo(b.col);
    }
    yield* turnTo(b, [3, 4, 5], 29.6, 46, true);
    yield* new Nawa(b, R0).meet(53.5);
  },
};

// ③ でか が上へ投げ、ちび が頂点で もう1回投げる
function* roketto(b: Bot, big: boolean, x0: number, n: number): BotGen {
  const a = new Omo(b, R0);
  if (big) {
    yield* a.go(x0 + 8.4);
    yield* a.be(1);
    yield* a.go(x0 + 9.4);
    yield* a.until(() => a.mate.on > 0 && a.qx > x0 + 6.6 && Math.abs(a.mate.vx) < 0.5, '', 900);
    yield* pick(a);
    yield* a.go(x0 + 10.5);
    yield* fling(a, 'U');
  } else {
    yield* a.until(() => a.tiny && a.qx > x0 + 9.1, '', 600);
    yield* takeAt(b, x0 + 4.5);
    yield* a.go(x0 + 7.8);
    yield* a.until(() => a.z.car === 1 - b.i, '', 900);
    yield* a.until(() => a.z.car < 0, '', 900);
    yield* a.until(() => a.me.vy > -2.5, 'R', 90);
    yield word('B', 'U');
    yield word('U');
  }
  yield* opened(b, n);
  yield* b.wait(20);
}
const s3 = same(function* (b) {
  // 台に近い(後ろの)人が爆弾を持つ
  yield* roketto(b, mae(b), 0, 0);
  yield* still(b, 6);
  yield* roketto(b, mae(b), 18, 1);
  yield* new Nawa(b, R0).meet(42.5);
});

// ④ 穴は [左端, 右端]。床と天井
const F: [number, number][] = [[8, 10], [19, 26], [35, 42], [51, 53]];
const C: [number, number][] = [[12, 14], [30, 32], [56, 58]];
const s4 = same(function* (b) {
  const next = (g: number, x: number): [number, number] | undefined => (g > 0 ? F : C).find((q) => q[1] + 1 > x);
  const wide = (q?: [number, number]): boolean => !!q && q[1] - q[0] > 4;
  const cnt = (): number => b.s.x.sky.n;
  for (let t = 0; t < 60 && b.col < 64; t++) {
    yield* b.until(() => b.ground, '', 200);
    const mine = next(b.me.g, b.col);
    const his = next(b.mate.g, b.mateCol);
    if (wide(his) && b.col > his![1] + 1.6 && !(mine && mine[0] < b.col)) {
      yield* b.until(() => b.mate.on > 0 && b.mateCol > his![0] - 3.4 && Math.abs(b.mate.vx) < 0.6 && b.s.x.sky.cd === 0, '', 900, '相方を待つ');
      const at = cnt();
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => cnt() > at && b.ground, '', 300, '反転');
      continue;
    }
    const goal = wide(his) ? his![1] + 2.4 : 65;
    if (mine && mine[0] < goal) {
      if (wide(mine)) {
        yield* b.go(mine[0] - 1.6, { timeout: 600 });
        const at = cnt();
        yield* b.until(() => cnt() > at && b.ground, '', 1500, '押してもらう');
      } else {
        yield* b.go(mine[0] - 0.6, { timeout: 600 });
        yield* b.react();
        yield* b.jumpTo(mine[1] + 2);
      }
      continue;
    }
    yield* b.go(goal, { timeout: 900 });
  }
  yield* b.go(b.me.g < 0 ? 69.3 : 72.9, { timeout: 900 });
  if (b.me.g < 0) yield* b.jumpTo(72.2);
  yield* b.until(() => false, '', 400);
});

// ⑤⑥ 廊下のまん中で並んで、せーので走る。up=踏み切りで跳ぶ人
function* tako(b: Bot, x: number, gap: number, up: 0 | 1 | -1, to: number): BotGen {
  yield* b.go(x + 2.5, { timeout: 900 });
  yield* still(b, 20, () => Math.abs(b.mateCol - x - 2.5) < 0.4);
  yield* b.react('R');
  if (up === b.i) {
    yield* b.until(() => b.col > x + 9.6, 'R', 200);
    yield* b.until(() => b.ground && b.col > x + 10 + gap - 0.5, 'RA', 400, '着地');
  } else yield* b.until(() => b.ground && b.col > x + 10 + gap - 0.5, 'R', 500, '着地');
  yield* b.go(to, { timeout: 900 });
}
const s5 = same(function* (b) {
  yield* tako(b, 0, 10, -1, 31.5);
  yield* tako(b, 29, 12, 0, 64.5);
  yield* tako(b, 62, 12, 1, 97);
  yield* b.go(b.i ? 103.8 : 103.2, { timeout: 900 });
  yield* b.until(() => false, '', 400);
});
const s6 = same(function* (b) {
  yield* tako(b, 0, 34, -1, 55);
  yield* b.go(61.5, { timeout: 900 });
  yield* b.until(() => false, '', 400);
});

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6];
