// 5-3 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { both, climb, stickTo, stuck, top } from './1.ts';

const hooks = (b: Bot): Ent[] => b.s.e.filter((e) => e.t === 'maghook' && e.sec === b.sec);
/** いま自分がぶら下がっている高さ(足もとの行)を r に近づけるキー */
const updown = (b: Bot, y: number): string => {
  const d = y - (b.me.y + b.me.h / 2) / 32 + b.oy;
  return d > 0.12 ? 'D' : d < -0.12 ? 'U' : '';
};
/** 荷物検査。lamps=[列, 行]。提灯へ高さを合わせ、ノコは避ける */
function* kensa(b: Bot, lead: boolean): BotGen {
  const lamps = lead ? [[21, 5.2], [33, 5.2]] : [[7, 9], [19, 9]];
  const o = 1 - b.i;
  if (!lead) yield* b.until(() => !!stuck(b, o), '', 900, '前の人');
  yield* b.go(lead ? 5.2 : 3.4);
  while (!stuck(b, b.i)) {
    yield* b.until(() => hooks(b).some((e) => e.mf && e.who < 0 && b.entCol(e) > b.col - 1.8 && b.entCol(e) < b.col - 0.6), '', 400, '金具');
    yield* b.hold('A', 24);
    yield* b.until(() => !!stuck(b, b.i) || b.ground, '', 100);
  }
  yield* b.react();
  while (stuck(b, b.i)) {
    // 前の人は上、後ろの人は下を通る
    const next = lamps.find((l) => l[0] + 1.3 > b.col);
    yield* b.hold(updown(b, !lead && b.col < 26 ? 9 : next ? next[1] : 7), 1);
    if (b.col > 37.5 && b.ground) yield* b.tap('A');
  }
  yield* b.until(() => b.ground, '', 100);
  yield* b.go(b.lv.secs[0].w / 32 + (lead ? 4.1 : 2.9));
}

/** 列 c へ1フレーム分だけ歩くキー */
const walk = (b: Bot, c: number): string => {
  const d = (c - b.col) * 32;
  const v = b.me.vx;
  if (Math.abs(d) < 5) return Math.abs(v) > 0.6 ? (v > 0 ? 'L' : 'R') : '';
  return Math.abs(d) > (v * v) / 1.0 + Math.abs(v) || v * d < 0 ? (d > 0 ? 'R' : 'L') : '';
};
/** 運転席のボタンで、金具を列 x へ。止まり切る前にボタンから降りる */
function* drive(b: Bot, x: number): BotGen {
  const h = hooks(b)[0];
  let still = 0;
  for (let n = 0; n < 1500 && still < 12; n++) {
    const d = (x - b.entCol(h)) * 32;
    const v = h.v as number;
    const need = Math.abs(d) > 18 && !(v * d > 0 && Math.abs(d) < (v * v) / 0.16 + Math.abs(v) * 9 + 6);
    still = !need && Math.abs(v) < 0.1 ? still + 1 : 0;
    yield* b.hold(walk(b, need ? (d > 0 ? 5.3 : 2.7) : 4), 1);
  }
}
/** 景品が、高さ y(体の中心の行)に来た */
const mateAt = (b: Bot, y: number): boolean => Math.abs((b.mate.y + b.mate.h / 2) / 32 - b.oy - y) < 0.2;
/** 体の中心を行 y に合わせる */
function* wire(b: Bot, y: number): BotGen {
  yield* b.react();
  for (let n = 0; n < 400 && updown(b, y); n++) yield* b.hold(updown(b, y), 1);
}
// 区画2の、止まる列と、そのとき景品の体の中心の行(床 y0 が行17)
const F2 = 17;
const WP: [number, number][] = [[16.5, F2 - 7.6], [16.5, F2 - 3.0], [22.0, F2 - 3.0], [22.0, F2 - 8.6]];

/** ブランコの、いまの時計。0=左の端 per/2=右の端 */
const swing = (b: Bot, n: number): { t: number; per: number } => {
  const per = n ? 160 : 200;
  return { t: hooks(b)[n].tm % per, per };
};
/** 台の端 x から、左へ振れてきた金具に2人で跳びつく */
function* onto(b: Bot, n: number, x: number): BotGen {
  const w = 1 - n; // つかまる人
  yield* b.wait(12);
  while (!stuck(b, w)) {
    yield* b.until(() => b.ground, '', 200);
    if (!top(b, b.i)) yield* b.go(x);
    yield* b.until(() => swing(b, n).t > swing(b, n).per - 24 && Math.abs(Math.max(b.col, b.mateCol) - x) < 0.6, '', 500, '左の端');
    yield* b.hold('A', 20);
    yield* b.until(() => !!stuck(b, w) || b.ground, '', 100);
  }
}
/** ぶら下がった人。右の横へ回って、振れ切る前に C で飛ぶ */
function* tobu(b: Bot, n: number): BotGen {
  while (s1(b).v || s1(b).rt !== b.i) {
    yield* b.hold('UR', 3);
    yield* b.wait(9);
  }
  yield* b.until(() => swing(b, n).t > swing(b, n).per / 2 - 34 && swing(b, n).t < swing(b, n).per / 2 - 20, '', 500, '右へ振れる');
  yield* b.tap('C');
  yield* b.until(() => !both(b), '', 60);
  const x = n ? 47.5 : 24;
  while (!b.ground) yield* b.hold(b.col + b.me.vx * 0.55 > x ? 'L' : 'R', 1);
}
/** 金具の人。相方がふんばったら、右の端で手を離す */
function* hanasu(b: Bot, n: number): BotGen {
  yield* b.until(() => !both(b) && b.mate.grab === 2 && b.me.pol !== b.mate.pol, '', 1200, '相方がふんばる');
  yield* b.react();
  yield* b.until(() => Math.abs(swing(b, n).t - swing(b, n).per / 2) < 8, '', 500, '右の端');
  yield* b.tap('A');
}
const s1 = (b: Bot): any => b.s.x.mag.bond ?? { v: 1 };
/** 操縦とりかえっこ。my=自分の[列, 金具の下の面の高さ]、ya=相方の */
function* torikae(b: Bot, my: number[][], ya: number[][]): BotGen {
  yield* b.until(() => !!stuck(b, 0) && !!stuck(b, 1), '', 200);
  const next = (w: number[][], col: number): number[] => w.find((q) => q[0] > col + 0.5) ?? w[2];
  const H = 19 + 0.53;
  let still = 0;
  while (still < 30) {
    const h = hooks(b)[1 - b.i];
    const [, y] = next(my, b.col);
    const [tx, ty] = next(ya, b.mateCol);
    const d = (tx - b.mateCol) * 32;
    const v = h.v as number;
    const go = mateAt(b, H - ty) && d > 12 && d > (v * v) / 0.16 + v * 4;
    const last = b.col > 33.2 && b.mateCol > 33.2;
    still = last && Math.abs(v) < 0.1 && Math.abs(hooks(b)[b.i].v) < 0.1 ? still + 1 : 0;
    yield* b.hold((go ? 'R' : '') + updown(b, H - y), 1);
  }
  yield* b.react();
  yield* b.tap('A');
  yield* b.until(() => b.ground, '', 300);
}

export const SOLVE: SecSolve[] = [
  { m: (b) => kensa(b, false), z: (b) => kensa(b, true) },
  {
    *m(b) {
      yield* b.until(() => both(b) && top(b, 1), '', 600);
      yield* b.go(6);
      yield* b.until(() => !both(b), '', 200, '打ち上げ');
      yield* b.until(() => b.sig('seat') > 0 && b.mate.on > 0, '', 300, '運転席');
      const h = hooks(b)[0];
      yield* b.until(() => b.mateCol < 4.3 && Math.abs(h.v) < 0.1, '', 300);
      yield* b.go(b.entCol(h), { tol: 0.2 });
      yield* b.until(() => h.mpol !== b.me.pol, '', 300);
      yield* b.hold('A', 24);
      yield* b.until(() => !!stuck(b, 0), '', 100, 'つかむ');
      yield* wire(b, WP[0][1]);
      yield* b.until(() => b.entCol(h) > 16 && Math.abs(h.v) < 0.3, '', 900, '壁1を越える');
      yield* wire(b, WP[1][1]);
      yield* b.until(() => b.entCol(h) > 21.4 && Math.abs(h.v) < 0.3, '', 900, '壁2をくぐる');
      yield* wire(b, WP[3][1]);
      yield* b.until(() => !stuck(b, 0) && b.ground && b.col > 30, '', 900, '景品台');
      yield* b.go(33.5);
      yield* b.tap('B');
      yield* b.go(34.5);
      yield* b.until(() => b.mateCol > 30.4 && b.mate.on > 0, '', 900);
      yield* b.go(b.lv.secs[1].w / 32 + 4.1);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => Math.abs(b.col - 6) < 0.3, '', 300);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => b.ground && b.row < 8.2, '', 200, '運転席');
      const h = hooks(b)[0];
      yield* b.go(4);
      if (h.mpol === b.mate.pol) yield* b.tap('C');
      yield* b.until(() => !!stuck(b, 0), '', 600);
      for (const [x, y] of WP) {
        yield* b.until(() => mateAt(b, y), '', 600, '高さ');
        yield* b.react();
        yield* drive(b, x);
      }
      yield* b.until(() => mateAt(b, WP[3][1]), '', 600);
      const saw = b.s.e.find((e) => e.t === 'saw' && e.sec === 1)!;
      yield* b.until(() => b.entRow(saw) > F2 - 6 && saw.dir < 0, '', 400, 'ノコ');
      yield* drive(b, 31.8);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => b.sig('hashi') > 0, '', 600, '橋');
      yield* b.wait(50);
      yield* b.go(21.2);
      yield* b.until(() => b.entRow(saw) > F2 - 7, '', 400, 'ノコ');
      yield* b.until(() => b.col > 31 && b.ground, 'R', 300);
      yield* b.go(b.lv.secs[1].w / 32 + 2.9);
    },
  },
  {
    // 離せ!つかめ! ミチが運転席
    *m(b) {
      const h = hooks(b)[0];
      yield* b.go(Math.min(5.5, Math.max(1.5, b.col)));
      yield* b.hold('A', 30);
      yield* b.until(() => b.ground && b.row < 10.2, '', 100, '1枚目');
      yield* b.wait(3);
      yield* b.hold('A', 30);
      yield* b.until(() => b.ground && b.row < 7.2, '', 100, '2枚目');
      yield* b.wait(3);
      yield* b.go(5.6);
      yield* b.jumpTo(8.2);
      yield* b.until(() => !!stuck(b, 1), '', 600);
      for (const [off, on] of [[17.9, 22.4], [34.9, 39.4]]) {
        yield* b.until(() => b.entCol(h) > off, '', 900, '島の上');
        yield* b.tap('C');
        yield* b.until(() => b.mateCol > on, '', 300, '梁をくぐる');
        yield* b.tap('C');
        yield* b.until(() => !!stuck(b, 1), '', 200, 'つかむ');
      }
      yield* b.until(() => b.entCol(h) > 51, '', 900, '終点');
      yield* b.tap('C');
      yield* b.until(() => b.sig('done') > 0 && h.run === 0 && b.mateCol > 60, '', 400);
      yield* b.until(() => b.ground && b.row > 12, 'R', 300, 'おりる');
      yield* b.go(b.lv.secs[2].w / 32 + 1.9);
    },
    *z(b) {
      const h = hooks(b)[0];
      yield* b.until(() => b.mateRow < 10.2 && b.mate.on > 0, '', 300, '相方が上へ');
      yield* b.go(8.5);
      yield* b.until(() => b.sig('seat3') > 0 && b.mate.on > 0, '', 600, '運転席');
      yield* b.react();
      yield* b.hold('A', 24);
      yield* b.until(() => !!stuck(b, 1), '', 100, 'つかむ');
      for (const on of [22.6, 39.6]) {
        yield* b.until(() => !stuck(b, 1), '', 900, '離して');
        yield* b.until(() => b.ground, 'R', 100);
        while (!stuck(b, 1)) {
          const d = b.entCol(h) + 0.5 - b.col;
          yield* b.hold((d > 0 ? 'R' : '') + (b.col > on && Math.abs(d) < 1.4 && (b.ground || b.me.vy < 0) ? 'A' : ''), 1);
        }
      }
      yield* b.until(() => !stuck(b, 1) && b.ground, '', 1200, '終点');
      yield* b.go(b.lv.secs[2].w / 32 + 3.1);
    },
  },
  {
    // 空中ブランコ。1本目はヅレが、2本目はミチが金具につかまる
    *m(b) {
      yield* b.until(() => both(b) && top(b, 1), '', 600);
      yield* onto(b, 0, 3.9);
      yield* tobu(b, 0);
      yield* b.go(21.5);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => both(b), 'B', 600, '受ける');
      yield* b.wait(20);
      yield* climb(b);
      yield* onto(b, 1, 27.9);
      yield* hanasu(b, 1);
      yield* b.until(() => both(b), '', 200, '吸われる');
      yield* b.until(() => b.s.sec === 4, 'R', 600);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* onto(b, 0, 3.9);
      yield* hanasu(b, 0);
      yield* b.until(() => both(b), '', 200, '吸われる');
      yield* b.until(() => top(b, 0), '', 300);
      yield* onto(b, 1, 27.9);
      yield* tobu(b, 1);
      yield* b.go(45.5);
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => both(b), 'B', 600, '受ける');
      yield* b.wait(20);
      yield* b.until(() => b.s.sec === 4, 'R', 600);
    },
  },
  {
    m: (b) => torikae(b, [[18.5, 15.5], [25.5, 12.4], [33.9, 15.9]], [[20.5, 3.4], [27.5, 6.4], [33.9, 3.9]]),
    z: (b) => torikae(b, [[20.5, 3.4], [27.5, 6.4], [33.9, 3.9]], [[18.5, 15.5], [25.5, 12.4], [33.9, 15.9]]),
  },
];
