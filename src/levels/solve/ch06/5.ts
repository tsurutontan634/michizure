// 6-5 をクリアする自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { word } from '../../../core/pad.ts';
import { T, both, down, flips, fly, fy, meet, part, sky } from './air.ts';
import type { Gen } from './air.ts';

const same = (f: (b: Bot) => Gen): SecSolve => ({ m: f, z: f });
/** 門。[列, 床側の口を通れる人] */
const GATES: [number, 0 | 1][] = [[12, 0], [22, 1], [31, 0], [39, 0], [47, 1], [55, 0]];

/** 走りながら次の門の色を読み、門を抜けたら1回だけ押す。押すのは、前にいる人の合図でミチ */
function* gates(b: Bot): Gen {
  yield* b.go(b.i ? 4.6 : 3);
  yield* b.waitMate((q) => q.mate.on !== 0);
  for (let g = 0; g < GATES.length; g++) {
    const [x, lo] = GATES[g];
    const want = lo === 0 ? 1 : -1; // ミチの重力の向き
    const from = g ? GATES[g - 1][0] : 0;
    let wait = 0;
    for (let k = 0; b.col < x + 1; k++) {
      if (k > 700) throw new Error(`門 ${x} 列 ${b.col.toFixed(2)}`);
      const st = sky(b);
      // 押すのはミチ。くっついてしまったら、もう一度押して離れる
      const go = b.i === 0 && st.cd === 0 && st.pre === 0 && (st.link ? !st.sep : st.d !== want && b.col > from + 1.6 && b.mateCol > from + 1.6 && down(b));
      if (go) {
        if (!wait) wait = 1 + Math.round(((k * 7 + g * 5) % 10) * (b.jit / 10));
        if (--wait <= 0) {
          wait = 0;
          yield word('R', 'C');
          yield word('R', 'C');
          continue;
        }
      }
      // くっつきそうな列に2人とも止まっていたら、ミチが下がる
      if (b.i === 0 && !st.link && st.d !== want && Math.abs(b.mateCol - b.col) < 1.2 && b.mateCol > x - 2) {
        yield word('L');
        continue;
      }
      // 相方と近づきすぎたら、少し待つ(同じ列で反転すると、足の裏がくっつく)
      const near = !st.link && (b.i === 0 ? b.mateCol - b.col < 1.25 && b.mateCol - b.col > -0.5 : b.mateCol > b.col + 0.5 && b.mateCol - b.col < 1.25);
      yield near ? 0 : word('R');
    }
  }
  yield* b.go(b.i ? 68.6 : 67.4);
  yield* b.jumpTo(70.8);
  yield* b.go(72.4);
}

/** 落ち続けながら同じ列へ寄り、くっついて、鐘のある横穴へ */
function* ring(b: Bot, side: 1 | -1, row: number, n: number): Gen {
  for (let k = 0; !sky(b).link; k++) {
    if (k > 1500) throw new Error('すれ違えない');
    const dx = 10 - b.col - b.me.vx * 0.12;
    yield word(...(Math.abs(dx) < 0.25 ? '' : dx > 0 ? 'R' : 'L'));
  }
  yield* b.react();
  let hold = 0;
  let rest = 0;
  for (let k = 0; b.sig('k') < n; k++) {
    if (k > 1500) throw new Error('鐘に着かない');
    if (!sky(b).link) { yield 0; continue; }
    // 上下がつながっているので、近いほうの回り方で
    let err = fy(b) - row;
    if (err > 8.5) err -= 17;
    if (err < -8.5) err += 17;
    const fit = Math.abs(err) <= 0.75;
    const x = both(b);
    const wall = side > 0 ? 13.6 : 6.4;
    const go = (fit || (side > 0 ? x > 15 : x < 5)) ? side : wall - x - b.me.vx * 0.12;
    let key = go > 0.25 ? 'R' : go < -0.25 ? 'L' : '';
    const mine = err > 0 ? b.me.g === 1 : b.me.g === -1;
    if (rest > 0) rest--;
    if (hold > 0) {
      key += 'A';
      if (!--hold) rest = 5 + Math.round(b.jit / 2);
    } else if (!fit && mine && !sky(b).sep && !rest) {
      const a = Math.abs(err);
      hold = a < 1.3 ? 2 : a < 2 ? 6 : a < 2.8 ? 10 : 18;
      key += 'A';
    }
    yield word(...key);
  }
  yield* b.until(() => down(b), '', 200, '横穴');
  yield* b.react();
}

/** つっかえ棒 */
function* prop(b: Bot): Gen {
  const marks = [6, 18, 12];
  const e = b.ent('tsukkae');
  for (let n = 0; n < 3; n++) {
    yield* b.react();
    yield* b.go(4 + marks[n]);
    yield* b.until(() => e.st === 2, 'B', 600, 'つっかえ');
    yield* b.react('B');
    yield word('B', 'A');
    yield word('B', 'A');
    yield* b.until(() => e.n > n, 'B', 100, '押し返す');
    yield* b.until(() => down(b) && b.me.grab !== 2, '', 100);
  }
  yield* b.until(() => b.sig('o') > 0, '', 300);
  yield* b.go(36.5);
}

export const SOLVE: SecSolve[] = [
  same(gates),
  same(function* (b) {
    yield* b.run(6);
    yield* ring(b, 1, 14, 1);
    yield* ring(b, -1, 3, 2);
    yield* ring(b, 1, 3, 3);
    for (let k = 0; !sky(b).link; k++) {
      if (k > 1500) throw new Error('すれ違えない');
      const dx = 10 - b.col - b.me.vx * 0.12;
      yield word(...(Math.abs(dx) < 0.25 ? '' : dx > 0 ? 'R' : 'L'));
    }
    yield* fly(b, [{ x: 19, y: 8.5, tol: 1, gate: 15 }]);
    yield* part(b);
    yield* b.go(22.4);
  }),
  same(function* (b) {
    yield* meet(b, 4.5);
    yield* fly(b, [
      { gate: 16, x: 18.7, y: 8, tol: 1.5 },
      { gate: 26, x: 28.7, y: 15, tol: 1.5 },
      { gate: 36, x: 38.7, y: 8.5, tol: 1.5 },
      { gate: 45, x: 47.7, y: 14.5, tol: 1.3 },
      { gate: 54, x: 56.7, y: 10.5, tol: 1 },
      { gate: 63, x: 66, y: 13, tol: 1 },
      { x: 77, y: 11, tol: 9 },
    ]);
    yield* part(b);
    yield* b.go(84.4);
  }),
  same(prop),
];
