// 6-2 をクリアする自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';

type Gen = Generator<number, void, void>;
const n = (b: Bot): number => b.s.x.sky.n;
const down = (b: Bot): boolean => b.me.on !== 0;

/** 谷を跳ぶ。相方が押してくれるのを信じて、次の島の中ほどへ舵を切り続ける */
function* leap(b: Bot, edge: number, to: number): Gen {
  yield* b.go(edge - 2.6);
  yield* b.waitMate((q) => q.mate.on !== 0 && q.s.x.sky.cd === 0);
  yield* b.react();
  yield* b.run(edge - 0.35, { keys: '' });
  const at = n(b);
  for (let k = 0; k < 200; k++) {
    if (n(b) > at && down(b)) break;
    const dx = to - b.col;
    const key = Math.abs(dx - b.me.vx * 0.12) < 0.3 ? '' : dx - b.me.vx * 0.12 > 0 ? 'R' : 'L';
    yield (key === 'R' ? 2 : key === 'L' ? 1 : 0) | (k < 30 ? 16 : 0);
  }
  yield* b.go(to);
}
/** 相方が跳んで、谷のまん中を過ぎたら押す。押した自分も向かいの面へ */
function* save(b: Bot, over: number): Gen {
  yield* b.until(() => !b.mate.on && b.mateCol > over, '', 1500, 'save');
  const at = n(b);
  yield* b.tap('C');
  yield* b.until(() => n(b) > at && down(b), '', 300, 'save2');
}
/** 区画のつなぎ目の段を上がる */
function* stair(b: Bot): Gen {
  yield* b.go(49.3);
  yield* b.jumpTo(51.2);
  yield* b.go(52.4);
}
/** 向かって来たノコを跳び越える */
function* sawJump(b: Bot): Gen {
  const saw = b.ent('saw');
  yield* b.until(() => saw.dir < 0 && b.entCol(saw) < 16.8 && b.entCol(saw) > 15.6, '', 1200, 'ノコ');
  yield* b.jumpTo(17.9);
}
const GAPS: [number, number, number][] = [[10, 15, 18.5], [22, 28, 31], [34, 41, 45]];

/** 区画4。天井にいる人がしがみつき、床の人が押して天井を渡る */
function* roof(b: Bot): Gen {
  if (b.me.g === -1) {
    yield* b.go(13.6);
    yield* b.waitMate((q) => Math.abs(q.mateCol - 5.5) < 0.5 && q.mate.on !== 0);
    yield* sawJump(b);
    yield* b.go(21.5);
    const at = n(b);
    yield* b.until(() => n(b) >= at + 2, 'B', 900, 'しがみつき2');
    yield* b.react('B');
    yield* b.go(29.5);
    yield* b.tap('C');
    yield* b.go(35.4);
  } else {
    yield* b.go(5.5);
    yield* b.waitMate((q) => q.mate.grab === 2 && q.mateCol > 20);
    const at = n(b);
    yield* b.tap('C');
    yield* b.until(() => n(b) > at && down(b) && b.s.x.sky.cd === 0, '', 200);
    yield* b.tap('C');
    yield* b.until(() => n(b) >= at + 3 && down(b), '', 900);
    yield* b.go(13.6);
    yield* sawJump(b);
    yield* b.go(35.4);
  }
}
/** 赤いボタンとトゲを跳び越えながら進む。相方が同じ列にいるときは待つ */
function* hop(b: Bot, list: [number, number][]): Gen {
  for (const [from, to] of list) {
    yield* b.go(from);
    if (b.i === 1) yield* b.waitMate((q) => q.mateCol > Math.min(to + 1.2, 33.2));
    yield* b.jumpTo(to);
  }
}

/** 太鼓の並び(左から)。偶数番は床、奇数番は天井 */
const DRUM = [7.5, 10.5, 12.5, 15.5, 17.5, 20.5, 22.5, 25.5, 27.5];
function* drums(b: Bot): Gen {
  const lit = (j: number): number => {
    const up = j & 1;
    return b.s.e.filter((e) => e.t === 'sky_taiko' && (e.y < b.lv.secs[4].y + 9 * 32 ? 1 : 0) === up)[j >> 1].lit;
  };
  const mine = b.i === 0 ? [0, 3, 4, 7, 8] : [1, 2, 5, 6];
  yield* b.go(b.i ? 2.5 : 4.6);
  if (b.i) yield* b.waitMate((q) => q.mateCol > 9 || !q.mate.on);
  let lead = '';
  for (let k = 0; k < 3000; k++) {
    if (b.col > 30) break;
    const surf = b.me.g === 1 ? 0 : 1; // 次に着く面
    let want: number;
    if (b.me.on) want = b.col < 6 ? 7.5 : 31.5;
    else {
      // いまの列から見て、次に踏みたい太鼓へ1つずつ
      const goal = mine.find((j) => !lit(j)) ?? 9;
      const open = b.sig('d') >= 9;
      // 着く面にある太鼓のうち、進みたい向きの、いちばん近い物
      const cand = DRUM.map((c, j) => ({ c, j })).filter((q) => (q.j & 1) === surf);
      if (open && b.col > 24.5) want = 31.5;
      else {
        const g = goal > 8 ? DRUM[8] : DRUM[goal];
        const reach = cand.filter((q) => Math.abs(q.c - at0(b)) < 3.4);
        want = (reach.length ? reach : cand).reduce((m, q) => (Math.abs(q.c - g) < Math.abs(m.c - g) ? q : m)).c;
      }
    }
    const dx = want - b.col - b.me.vx * 0.14;
    lead = Math.abs(dx) < 0.25 ? '' : dx > 0 ? 'R' : 'L';
    yield lead === 'R' ? 2 : lead === 'L' ? 1 : 0;
    if (b.me.on) took.set(b, b.col);
  }
  yield* b.until(() => down(b), '', 300);
  yield* b.go(37.5);
}
const took = new Map<Bot, number>();
const at0 = (b: Bot): number => took.get(b) ?? b.col;

export const SOLVE: SecSolve[] = [
  {
    *m(b) {
      for (const [a, c, to] of GAPS) {
        yield* leap(b, a, to);
        yield* save(b, (a + c) / 2 + 0.2);
      }
      yield* stair(b);
    },
    *z(b) {
      for (const [a, c, to] of GAPS) {
        yield* save(b, (a + c) / 2 + 0.2);
        yield* leap(b, a, to - 0.6);
      }
      yield* stair(b);
    },
  },
  {
    *m(b) {
      yield* hop(b, [[5.2, 8], [8, 11.9], [11.9, 14.6], [17.8, 20.8], [22, 25.8], [25.8, 28.6]]);
      yield* b.go(33.6);
      yield* oseM(b);
    },
    *z(b) {
      yield* hop(b, [[5.2, 8], [10.8, 13.7], [15, 18.9], [18.9, 21.6], [22.3, 25.4], [26.2, 29], [29, 33]]);
      const at = n(b);
      yield* b.until(() => n(b) > at && down(b) && b.s.x.sky.cd === 0, '', 900, 'osu');
      yield* b.waitMate((q) => q.mate.on !== 0 && Math.abs(q.mateCol - 35.5) > 1.2);
      yield* step(b);
      yield* b.until(() => down(b), 'L', 100);
      yield* b.until(() => b.sig('o') > 0, '', 300);
      yield* cross(b);
    },
  },
  {
    *m(b) {
      // しがみつく係
      yield* b.go(20.5);
      const at = n(b);
      yield* b.until(() => n(b) >= at + 2, 'B', 900, 'しがみつき');
      yield* b.react('B');
      yield* b.go(26.5);
      yield* b.go(28.5);
      yield* b.tap('C');
      yield* b.until(() => n(b) >= at + 3 && down(b), '', 200);
      yield* b.go(33);
    },
    *z(b) {
      yield* b.go(4.5);
      const at = n(b);
      yield* b.waitMate((q) => q.mate.grab === 2);
      yield* b.tap('C');
      yield* b.until(() => n(b) > at && down(b) && b.s.x.sky.cd === 0, '', 200);
      yield* b.tap('C');
      yield* b.until(() => n(b) >= at + 3 && down(b), '', 900);
      yield* b.go(33);
    },
  },
  {
    // 天井で、ノコが通り過ぎた所につかまる係。ひっくり返った回数の偶奇で、天井にいるほうがその係
    m: (b) => roof(b), z: (b) => roof(b),
  },
  { m: drums, z: drums },
];

/** 「押せ」のボタンへ歩いて乗る。乗った瞬間にひっくり返る */
function* step(b: Bot): Gen {
  const at = n(b);
  yield* b.until(() => n(b) > at, 'R', 200, '押せ');
  yield* b.until(() => !b.me.on, 'L', 60);
}
/** 「押せ」。ミチが先に踏み、2人とも入れ替わる。すぐ左へ逃げる */
function* oseM(b: Bot): Gen {
  yield* b.waitMate((q) => q.mateCol > 31 && q.mate.on !== 0);
  yield* step(b);
  yield* b.until(() => down(b), 'L', 100);
  yield* b.go(33.4);
  yield* b.until(() => b.sig('o') > 0, '', 900);
  yield* cross(b);
}
/** 開いた戸へ。ボタンを跳び越えて出る */
function* cross(b: Bot): Gen {
  yield* b.until(() => down(b), '', 200);
  yield* b.wait(b.i ? 45 : 5);
  if (b.col < 35) {
    yield* b.go(34);
    yield* b.jumpTo(37.2);
  }
  yield* b.go(43.4);
}
