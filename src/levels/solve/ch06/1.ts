// 6-1 をクリアする自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';

const n = (b: Bot): number => b.s.x.sky.n;
/** 信号 ch の扉が開き切ったか */
const open = (b: Bot, ch: number | string): boolean => b.s.e.some((e) => e.t === 'door' && b.lv.ents[e.d].sec === b.sec && b.lv.ents[e.d].ch === ch && !e.solid);
/** 着いているか */
const down = (b: Bot): boolean => b.me.on !== 0;
/** C を押して、着くまで待つ */
function* flip(b: Bot) {
  const at = n(b);
  yield* b.tap('C');
  yield* b.until(() => n(b) > at && down(b), '', 200, 'flip');
}
/** 相方が C を押して、着くまで待つ */
function* flipped(b: Bot, at: number, keys = '') {
  yield* b.until(() => n(b) > at, keys, 900, 'flipped');
  yield* b.until(() => down(b), keys, 200, 'flipped2');
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      yield* b.go(8.2);
      yield* b.until(() => open(b, 1), '', 900);
      yield* b.go(12.5);
      yield* b.waitMate((q) => q.mateCol > 16.6);
      yield* b.go(20.2);
      yield* b.until(() => open(b, 3), '', 900);
      yield* b.go(24.5);
      yield* b.waitMate((q) => q.mateCol > 28.6);
      yield* b.go(29.2);
      yield* b.jumpTo(34);
      yield* b.go(36.4);
    },
    *z(b) {
      yield* b.go(6.5);
      yield* b.waitMate((q) => q.mateCol > 10.6);
      yield* b.go(14.2);
      yield* b.until(() => open(b, 2), '', 900);
      yield* b.go(18.5);
      yield* b.waitMate((q) => q.mateCol > 22.6);
      yield* b.go(26.2);
      yield* b.until(() => open(b, 4), '', 900);
      yield* b.go(36.4);
    },
  },
  {
    *m(b) {
      yield* b.go(8.6);
      const at = n(b);
      yield* b.until(() => b.mateCol > 19, '', 900);
      yield* flip(b);
      yield* b.go(20);
      yield* flipped(b, at + 1);
      yield* b.go(31.5);
      yield* b.until(() => open(b, 'e'), '', 900);
      yield* b.go(38.4);
    },
    *z(b) {
      const at = n(b);
      yield* b.go(20);
      yield* flipped(b, at);
      yield* b.go(31.5);
      yield* b.waitMate((q) => q.mateCol > 19.4 && Math.abs(q.mate.vx) < 0.5);
      yield* flip(b);
      yield* b.until(() => open(b, 'e'), '', 900);
      yield* b.go(38.4);
    },
  },
  {
    // 1匹ずつ。同じ面の人は止まっておとり、反対の面の人が真上で押す
    *m(b) { yield* crab(b, 0); },
    *z(b) { yield* crab(b, 1); },
  },
  {
    *m(b) { yield* retsu(b, 33.5); },
    *z(b) { yield* retsu(b, 20.5); },
  },
];

function* crab(b: Bot, i: 0 | 1): Generator<number, void, void> {
  yield* b.go(i ? 13 : 9);
  for (let g = 0; g < 2; g++) {
    const c = b.ent('yoroi', g ? 1 : 2);
    // 1匹目は床、2匹目は天井。蟹と同じ面の人がおとり
    yield* b.until(() => c.st === 2 || c.st === 4, '', 900, 'crab' + g);
    const bait = b.me.g === c.gs;
    if (bait) {
      const at = n(b);
      yield* b.go(g ? 13 : 9);
      yield* flipped(b, at);
    } else {
      yield* b.go(g ? 17 : 13);
      // 落ちるまでに蟹は1.4タイル進む。そのぶん手前で押す
      yield* b.until(() => Math.abs(b.entCol(c) + c.dir * 1.4 - b.col) < 0.8, '', 900, 'over' + g);
      yield* flip(b);
    }
    yield* b.until(() => c.st >= 3, '', 60, 'wari' + g);
  }
  // 2匹同時。床の蟹は右から、天井の蟹は左から来る
  const f = b.ent('yoroi', 3);
  const u = b.ent('yoroi', 0);
  const foot = b.me.g === 1;
  yield* b.go(foot ? 14 : 24);
  if (foot) {
    const at = n(b);
    yield* flipped(b, at);
  } else {
    yield* b.until(() => f.st === 2 && u.st === 2 && Math.abs(b.entCol(f) - 1.4 - b.col) < 1 && Math.abs(b.entCol(u) + 1.4 - b.mateCol) < 1, '', 1200, 'both');
    yield* flip(b);
  }
  yield* b.until(() => b.sig('k3') === 2, '', 60, '2匹');
  yield* b.wait(40);
  yield* b.go(40.4);
}

/** 行列。近い人(行列の来る側)は、触れる前に反転。尾が通り過ぎたら、遠い人のために戻す */
function* retsu(b: Bot, c: number): Generator<number, void, void> {
  yield* b.go(c);
  const right = c > 27;
  if (!right) {
    // 押すのは右の人にまかせる
    yield* b.until(() => b.sig('g1') === 4, '', 2400, 'retsu');
  } else {
    // 部品は地図の上の行から数える: 0=天井の左 1=2本目 2=3本目 3=1本目
    for (const j of [3, 1, 2]) {
      const q = b.ent('gyoretsu', j);
      const floor = q.gs;
      yield* b.until(() => q.st >= 1 && b.entCol(q) - b.col < 11, '', 1200, '来た');
      if (b.me.g === floor) yield* flip(b);
      // 尾が頭上を過ぎるのを待つ
      yield* b.until(() => q.x + q.w < b.me.x - 10 && q.hd < b.me.x - 10, '', 600, '過ぎた');
      yield* flip(b);
    }
    yield* b.until(() => b.sig('g1') === 4, '', 2400, 'retsu');
  }
  yield* b.wait(20);
  yield* b.go(50.5);
}
