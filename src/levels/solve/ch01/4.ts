// 1-4 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { color, fix, hop, leap, opened, park, seno, shaku, to, warn } from './kit.ts';

const still = (b: Bot): boolean => b.ground && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3 && !warn(b);

/** 風が近ければ、2人ともふんばってやり過ごす */
function* gust(b: Bot): BotGen {
  const e = b.ent('kaze');
  const u = () => e_tm(b) % 240;
  void e;
  if (u() < 95) return;
  yield* b.react();
  yield* b.until(() => u() < 95, 'B', 400, '風がやむ');
  yield* b.wait(6);
}
const e_tm = (b: Bot): number => b.ent('kaze').tm;
function* windy(b: Bot): BotGen {
  yield* seno(b, 6, 9, [1, 2.9]);
  for (const x of [12, 18, 24, 30]) {
    do yield* gust(b);
    while (!(yield* seno(b, x, x + 3, [1, 2.9], () => e_tm(b) % 240 > 150)));
  }
}
/** 区画4の入口。足場を登って、持ち場の上の渡り廊下を通り、真ん中の灯籠へ */
function* up4(b: Bot, w: number): BotGen {
  yield* to(b, 51);
  yield* b.wait(w);
  yield* leap(b, 53.8, 56.2);
  yield* hop(b, 59.2);
  yield* hop(b, 63);
  yield* to(b, w ? 77.2 : 78);
}
/** 持ち場。矢が来たら跳ぶ。相方が跳んだら柏手で受ける */
function* post(b: Bot, c: number): BotGen {
  yield* to(b, c);
  for (let n = 0; n < 4000 && (!b.sig('g') || b.s.e.some((e) => e.t === 'arrow')); n++) {
    const a = b.s.e.find((e) => e.t === 'arrow' && !e.gone && Math.abs(e.x - b.me.x) < 114 && (e.x - b.me.x) * e.vx < 0);
    if (a && b.ground && !b.me.lock) {
      yield* b.react();
      yield* b.jumpTo(c);
      yield* b.go(c);
    } else if (warn(b) > 0 && b.s.x.flip.by !== b.i && b.ground && !b.me.lock && !b.me.cd) {
      yield* b.tap('C');
    } else yield 0;
  }
}
/** だるまの橋1本。柵の前でそろって、2人いっしょに跳び越え、先の石で待つ */
function* bridge(b: Bot, fence: number[], front: number, rear: number): BotGen {
  for (const x of fence) yield* seno(b, x - 1.3, x, [1.5, 2.7]);
  yield* park(b, front, rear, 200);
}
const daruma = (b: Bot) => b.ent('daruma');
function* fight(b: Bot): BotGen {
  const P: [number[], number, number, number][] = [[[15], 24.1, 22.9, 13], [[31, 35], 40.1, 38.9, 29], [[47, 51], 56.6, 55.3, 45]];
  for (let g = 0; g < 3; g++) {
    const [fence, a, c, at] = P[g];
    yield* bridge(b, fence, a, c);
    if (b.i === 1) {
      yield* b.until(() => daruma(b).st === 1 && b.entCol(daruma(b)) > at && b.ground && !warn(b), '', 900, 'だるまが橋に乗る');
      yield* b.tap('C');
      yield* b.until(() => (daruma(b)?.n ?? 9) > g, '', 400, 'だるまが沈む');
      yield* b.wait(10);
      // 橋を戻す
      for (let n = 0; g < 2 && n < 6 && b.s.flip === 1; n++) {
        if (!warn(b)) yield* b.tap('C');
        yield* b.wait(32);
      }
    }
    if (g < 2) {
      if (b.i === 0) yield* b.until(() => b.s.flip === 1, '', 900, '橋が消える');
      yield* color(b, 0);
    }
    yield* opened(b, g + 3);
  }
}

function* go5(b: Bot): BotGen {
  yield* b.wait(20);
  if (b.i === 0) yield* fix(b, 0);
  yield* park(b, 7.7, 6.5, 200);
  yield* fight(b);
}
export const SOLVE: SecSolve[] = [
  {
    // ヅレが立つ人、ミチが走る人
    *z(b) {
      yield* b.until(() => still(b), '', 300);
      yield* seno(b, 5, 8, [1.2, 2.6]);
      yield* b.go(10.6);
      yield* b.until(() => b.sig('hashi') > 0 && b.s.flip === 0 && !warn(b), 'B', 1500, '石橋');
      yield* b.until(() => Math.abs(b.ent('mover').dy) < 0.1 && b.entRow(b.ent('mover')) < 22, '', 300, '橋が上がる');
      yield* to(b, 32.6);
      yield* hop(b, 35);
      yield* hop(b, 37.5);
      yield* to(b, 49.2);
    },
    *m(b) {
      yield* b.until(() => still(b), '', 300);
      yield* seno(b, 5, 8, [1.2, 2.6]);
      yield* b.waitMate((q) => q.mateCol > 10.4 && Math.abs(q.mate.vx) < 0.3 && q.mate.grab === 2);
      if (b.col < b.mateCol) yield* b.go(9.4);
      yield* hop(b, 11.9);
      yield* b.wait(8);
      yield* hop(b, 13.9);
      yield* to(b, 16.4);
      yield* leap(b, 17.7, 21.5);
      yield* leap(b, 22.7, 26);
      yield* to(b, 27);
      yield* leap(b, 28.7, 32.5);
      yield* leap(b, 33.7, 37);
      yield* to(b, 39.5);
      yield* to(b, 49.8);
    },
  },
  { *m(b) { yield* b.wait(30); yield* fix(b, 0); yield* windy(b); yield* to(b, 45.9); }, *z(b) { yield* b.wait(90); yield* windy(b); yield* to(b, 45.2); } },
  { *m(b) { yield* shaku(b, B143, 'h'); yield* up4(b, 0); }, *z(b) { yield* shaku(b, B143, 'h'); yield* up4(b, 60); } },
  {
    *m(b) {
      yield* b.until(() => still(b), '', 300);
      yield* fix(b, 0);
      yield* b.waitMate((q) => q.mateCol > 45.9 && Math.abs(q.mate.vx) < 0.3 && q.mate.on > 0 && !warn(q));
            yield* post(b, 15.5);
      // 帰りも順番。残った人がこらえる間に、ヅレが先に出る
      yield* b.until(() => b.mateCol < 43.6 && b.s.flip === 0 && !warn(b) && b.ground, 'B', 600, '先に出る');
      yield* leap(b, 16.8, 19.5);
      yield* to(b, 29);
      yield* b.until(() => b.row > 20 && b.ground, 'R', 300, '下へ');
      yield* to(b, 67);
    },
    *z(b) {
      yield* to(b, 26);
      yield* b.until(() => still(b), '', 300);
      yield* b.wait(20);
      yield* b.until(() => b.s.flip === 0 && !warn(b), '', 900, '朱');
            yield* post(b, 46.5);
      yield* b.until(() => b.s.flip === 0 && !warn(b) && b.ground, '', 300);
      yield* leap(b, 45.2, 42);
      yield* b.until(() => !warn(b) && b.ground, '', 100);
      if (b.s.flip === 1) yield* b.tap('C'); // 残っている人の床を戻す
      yield* to(b, 30.5);
      yield* b.until(() => b.row > 20 && b.ground, 'R', 300, '下へ');
      yield* to(b, 68);
    },
  },
  {
    *m(b) { yield* go5(b); yield* to(b, 69.5); },
    *z(b) { yield* go5(b); yield* to(b, 68.5); },
  },
];
/** 1-4③ の足場。[左端, 右端, 床の行] */
const B143: [number, number, number][] = [[0, 5, 21], ...[0, 1, 1, 2, 1, 1, 0].map((h, k): [number, number, number] => [8 + k * 5, 10 + k * 5, 21 - h]), [43, 52, 21]];
