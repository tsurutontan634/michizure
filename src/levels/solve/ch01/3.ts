// 1-3 の自動操作
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { aite, fix, hop, leap, liftOff, liftUp, opened, to, warn } from './kit.ts';

const still = (b: Bot): boolean => Math.abs(b.mate.vx) < 0.4 && b.mate.on > 0;
function* clap(b: Bot): BotGen {
  yield* b.until(() => b.ground && !b.me.lock && !b.me.cd, '', 200);
  yield* b.tap('C');
  yield* b.wait(20);
}
/** 手ぶらの人が、柏手で色を c にそろえる */
function* set(b: Bot, c: 0 | 1): BotGen {
  for (let n = 0; n < 5; n++) {
    yield* b.until(() => !warn(b) && b.ground, '', 300, '予告');
    if (b.s.flip === c) return;
    yield* clap(b);
  }
}
/** この区画のカエル(左から) */
const frogs = (b: Bot): Ent[] => b.s.e.filter((e) => e.t === 'frog' && e.sec === b.sec);
function* take(b: Bot, n: number): BotGen {
  const f = frogs(b)[n];
  yield* to(b, b.entCol(f) + (b.entCol(f) > b.col ? -0.7 : 0.7));
  for (let q = 0; q < 8 && b.me.hold < 0; q++) {
    yield* b.tap('B');
    yield* b.wait(4);
  }
}
function* put(b: Bot): BotGen {
  yield* b.hold('D', 2);
  yield* b.hold('DB', 2);
  yield* b.wait(4);
}

// ① 前半(青から3回)と後半(青から4回)
function* half1(b: Bot): BotGen {
  yield* leap(b, 6.7, 10.4);
  yield* to(b, 11.4);
  yield* hop(b, 15.8);
  yield* to(b, 17.4);
  yield* hop(b, 21.4);
}
function* half2(b: Bot): BotGen {
  yield* leap(b, 24.7, 27.2);
  yield* to(b, 28.5);
  yield* hop(b, 32);
  yield* to(b, 33.4);
  yield* hop(b, 37.8);
  yield* to(b, 39.4);
  yield* hop(b, 43);
}

/** 朱を守る。入れ替わりそうなら打ち消し、入れ替わってしまったら打って戻す */
function* mamoru(b: Bot, done: () => boolean): BotGen {
  let n = 0;
  for (let t = 0; t < 3000 && !done(); t++) {
    const w = warn(b) > 0;
    n = !w && b.s.flip === 1 ? n + 1 : 0;
    if (((w && b.s.x.flip.by !== b.i) || n > 12) && b.ground && !b.me.lock && !b.me.cd) {
      yield* b.tap('C');
      yield* b.wait(20);
    } else yield 0;
  }
}
/** ② 相方と鏡うつしに、離れたまま同時に跳ぶ */
function* mirror(b: Bot, from: number, land: number, mateFrom: number): BotGen {
  yield* b.go(from);
  let n = 0;
  for (let t = 0; n < 14; t++) {
    if (n > 3 && warn(b) > 0) break;
    n = still(b) && Math.abs(b.mateCol - mateFrom) < 0.3 && b.ground && !warn(b) && b.s.flip === 0 && b.mate.hold >= 0 ? n + 1 : 0;
    if (t > 900) break;
    yield 0;
  }
  yield* b.jumpTo(land);
}

const KEY = [word('L'), word('R')];
// ④ 段 [左端, 右端]
const DAN: [number, number][] = [[5, 8], [7, 10], [10, 13], [8, 11], [5, 8], [3, 6], [6, 9], [9, 12]];
function* taki(b: Bot, side: number): BotGen {
  yield* to(b, 6.5 + side);
  let last = -1;
  for (let t = 0; t < 1500; t++) {
    if (b.ground && b.row > 33.5) break;
    const l = Math.round((b.row - 8) / 3);
    if (!b.ground || l < 0) {
      yield 0;
      continue;
    }
    if (l !== last) {
      last = l;
      yield* b.wait(6);
      yield* b.react();
      continue;
    }
    const a = DAN[l];
    const n = DAN[l + 1] ?? [9, 12];
    const mid = (Math.max(a[0], n[0]) + Math.min(a[1], n[1]) + 1) / 2;
    const d = mid + (b.col <= b.mateCol ? -0.46 : 0.46) - b.col;
    const v = b.me.vx;
    yield Math.abs(d) < 0.08 || (Math.abs(d) <= (v * v) / 39.7 && v * d > 0) ? 0 : KEY[d > 0 ? 1 : 0];
  }
}

/** 底からの跳び出し。右の人から */
function* off(b: Bot): BotGen {
  yield* b.waitMate((x) => x.mateRow > 33.5 && x.mate.on > 0);
  if (b.col < b.mateCol) yield* b.waitMate((x) => x.mateCol > 15.6);
  yield* b.go(11.9);
  yield* hop(b, 14.8);
}

// ⑤ 大ガマ
function* gama(b: Bot, seat: number, home: number): BotGen {
  const e = b.ent('gama');
  if (seat < 12) yield* b.waitMate((x) => x.mateRow < 16.5 && x.mate.on > 0);
  yield* to(b, 5.4);
  yield* hop(b, 7.9);
  yield* b.wait(10);
  yield* b.jumpTo(seat);
  yield* b.go(seat);
  while (e.leg < 3) {
    yield* b.until(() => e.st === 0 && b.ground && b.mate.on > 0 && still(b) && !warn(b) && b.mateRow < b.row + 0.3, '', 900, '背中');
    if (e.leg === 0) {
      if (seat > 12) yield* set(b, 1);
      yield* b.until(() => b.s.flip === 1 && !warn(b) && !b.me.lock && !b.mate.lock, '', 400, '青緑');
    }
    yield* b.wait(24);
    yield* b.react();
    yield* b.hold('A', 30);
    for (let n = 0; n < 60 && e.st === 0; n++) yield 0; // そろわなければ、もう一度
    yield* b.until(() => e.st === 0, '', 300);
  }
  yield* to(b, home);
}

export const SOLVE: SecSolve[] = [
  {
    // ミチが抱く、ヅレが渡る
    *m(b) {
      const f = frogs(b)[0];
      yield* b.waitMate((x) => x.mateCol < 1.7 || x.mateCol < x.col - 1);
      yield* b.until(() => b.s.flip === 1 && !warn(b) && f.tm > 14 && f.tm < 30, '', 800, '鳴いたすぐ後');
      yield* half1(b);
      yield* take(b, 0);
      yield* b.waitMate((x) => x.mateCol > 21 && still(x));
      yield* put(b);
      yield* b.wait(70);
      yield* take(b, 0);
      yield* b.until(() => b.sig('futa') > 0, '', 900, 'ふた');
      yield* to(b, 20.5);
      yield* b.until(() => b.me.hold < 0, '', 100, '壺');
      yield* set(b, 1);
      yield* half2(b);
      yield* to(b, 53);
    },
    *z(b) {
      yield* to(b, 1);
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* set(b, 1);
      yield* half1(b);
      yield* b.go(23);
      yield* b.waitMate((x) => x.mate.hold < 0);
      yield* b.wait(30);
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* set(b, 1);
      yield* half2(b);
      yield* b.go(44.5);
      yield* b.waitMate((x) => x.mateCol > 41 && still(x));
      yield* to(b, 51.8);
    },
  },
  {
    // ヅレが向こう岸へ
    *m(b) {
      yield* b.go(2.4);
      yield* set(b, 0);
      yield* aite(b, () => b.mateCol > 35 && b.mate.on > 0);
      yield* take(b, 0);
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* fix(b, 0);
      yield* mirror(b, 5.6, 8.3, 35.4);
      yield* mirror(b, 9.6, 13, 31.4);
      yield* mirror(b, 14.6, 18, 26.4);
      yield* to(b, 19.5);
      yield* b.until(() => b.sig('tsubo2') > 1, '', 300, '橋');
      yield* b.wait(90);
      yield* to(b, 46);
    },
    *z(b) {
      yield* b.waitMate((x) => still(x) && Math.abs(x.mateCol - 2.4) < 0.3);
      yield* b.wait(50);
      for (const [e, t] of [[5.7, 8.2], [9.6, 12.8], [14.6, 18], [23.6, 27], [28.6, 32], [33.6, 36.4]]) {
        yield* b.until(() => !warn(b) && b.s.flip === 0 && b.mate.on > 0 && !b.mate.cd, '', 600, '合い');
        yield* to(b, e);
        yield* b.jumpTo(t);
      }
      yield* take(b, 1);
      yield* b.waitMate((x) => x.mate.hold >= 0);
      yield* mirror(b, 35.4, 32.7, 5.6);
      yield* mirror(b, 31.4, 28, 9.6);
      yield* mirror(b, 26.4, 23, 14.6);
      yield* b.until(() => b.sig('tsubo2') > 1, '', 300, '橋');
      yield* b.wait(90);
      yield* to(b, 47.3);
    },
  },
  {
    // ミチが下、ヅレが上
    *m(b) {
      yield* to(b, 8.7);
      yield* liftUp(b);
      yield* b.until(() => b.sig('shita') > 0, '', 900, '板');
      yield* b.go(17.8);
      for (let n = 0; n < 12 && b.row > 9.1; n++) {
        yield* b.until(() => !warn(b) && b.s.flip === 0 && !b.mate.cd && b.mate.on > 0, '', 900, '合い');
        const t = b.row > 13 ? 20 : b.row > 11 ? 22 : 23.9;
        if (t === 20) yield* b.go(17.8);
        yield* hop(b, t);
      }
      yield* to(b, 34);
    },
    *z(b) {
      yield* b.waitMate((x) => still(x) && Math.abs(x.mateCol - 8.7) < 0.3);
      yield* to(b, 7.3);
      yield* liftOff(b, 11.4);
      yield* b.go(11.5);
      yield* mamoru(b, () => b.sig('hashi') > 0);
      yield* b.wait(80);
      yield* to(b, 33);
    },
  },
  {
    *m(b) {
      yield* taki(b, -0.5);
      yield* off(b);
      yield* to(b, 21);
    },
    *z(b) {
      yield* taki(b, 1.2);
      yield* off(b);
      yield* to(b, 20);
    },
  },
  {
    *m(b) { yield* gama(b, 11, 71.6); },
    *z(b) { yield* gama(b, 14, 72.6); },
  },
];
