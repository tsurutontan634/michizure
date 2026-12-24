// 10-1 の自動操作。どの谷も 左岸 x0-9、谷 x10-18、右岸 x19-29。次の灯籠は x32.5
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { portalOf } from '../../../plat/rules/portal.ts';
import { aite, fix, hop, leap } from '../ch01/kit.ts';
import { Nawa } from '../ch02/lib.ts';
import { fling, fly, held, pick } from '../ch04/grab.ts';
import { Omo } from '../ch04/lib.ts';
import { climb, both as joined, stickTo, top, turn } from '../ch05/1.ts';
import { passed, shot, yours } from '../ch08/util.ts';

const NEXT = 32.5;
const over = (b: Bot): boolean => b.mateCol > 19.2 && b.mate.on > 0;
/** 次の谷の灯籠へ。いまの並びのまま、両側から触れる */
function* on(b: Bot): BotGen { yield* new Nawa(b, 11).meet(NEXT); }

// ① 一の谷
function* step(b: Bot): BotGen {
  yield* fix(b, 0);
  yield* leap(b, 9, 12);
  yield* hop(b, 17);
  yield* hop(b, 20.8);
  yield* b.go(20.8);
}
const s1: SecSolve = {
  *m(b) {
    yield* step(b);
    yield* aite(b, () => over(b), 'A');
    yield* on(b);
  },
  *z(b) {
    yield* aite(b, () => over(b), 'A');
    yield* step(b);
    yield* on(b);
  },
};

// ② 例の谷。ヅレが先に柱へ
/** 柱の右の縁に2人で並んで止まったら、せーので右へ跳ぶ。相方が先に跳んだら、すぐ追う */
function* seno(b: Bot): BotGen {
  const a = new Nawa(b, 11);
  let first = b.i === 1;
  for (let n = 0, t = 0; n < 24 && t < 900; t++) {
    // どちらが前かは、いまの並びで決める。押されてずれたら戻る
    if (Math.abs(a.x - a.qx) > 0.1) first = a.x > a.qx;
    if (n > 4 && !b.mate.on && b.mateCol > 13) break;
    if (Math.abs(a.x - (first ? 15 : 14.1)) > 0.2) {
      n = 0;
      yield* a.go(first ? 15 : 14.1, '', 4);
    } else {
      n = b.ground && b.mate.on > 0 && Math.abs(b.mate.vx) < 0.3 && a.qh > 3.9 ? n + 1 : 0;
      yield 0;
    }
  }
  yield* b.react();
  yield* a.hop(first ? 21.8 : 20.6);
}
const s2: SecSolve = {
  *m(b) {
    const a = new Nawa(b, 11);
    // 相方が左へ回ってから、縁に立つ
    yield* a.until(() => a.qx < a.x - 0.7 && a.mate.on === 1);
    yield* a.go(9.3);
    yield* a.until(() => a.qh > 3.9 && a.mate.on > 0);
    yield* a.wait(20);
    yield* a.until(() => a.h > 3.9 && a.me.on > 0, 'R', 1500);
    yield* seno(b);
    yield* on(b);
  },
  *z(b) {
    const a = new Nawa(b, 11);
    for (let n = 0; n < 4 && a.x > a.qx - 0.7; n++) {
      yield* a.hop(a.qx - 1.7);
      yield* a.wait(4);
    }
    yield* a.until(() => Math.abs(a.qx - 9.3) < 0.3 && a.mate.on > 0);
    yield* a.go(7.6);
    for (let n = 0; n < 8 && a.h < 3.9; n++) {
      yield* a.hop(a.qx);
      yield* a.wait(6);
      if (a.me.on === 3) yield* a.hop(12.8);
      else yield* a.go(7.6);
    }
    yield* a.hoist(() => a.mate.on > 0 && a.qh > 3.9);
    yield* seno(b);
    yield* on(b);
  },
};

// ③ おなじみの谷。ミチが投げる → ヅレが太って受け止める
const s3: SecSolve = {
  *m(b) {
    const a = new Omo(b, 11);
    yield* a.be(1);
    yield* pick(a);
    yield* a.go(9.1);
    yield* fling(a);
    yield* a.go(7.6);
    yield* a.until(() => a.mate.size > 0 && a.mate.on > 0 && a.mate.face < 0 && Math.abs(a.mate.vx) < 0.1 && a.qx < 21.4 && a.qx > 19);
    yield* a.wait(8);
    yield* leapTiny(a, 10, 19.4);
    yield* a.until(() => !held2(a), '', 200);
    yield* on(b);
  },
  *z(b) {
    const a = new Omo(b, 11);
    yield* a.until(() => a.z.car >= 0, () => a.key(7));
    yield* fly(a, 20.6);
    yield* a.be(1);
    yield* a.go(21.2);
    yield* a.go(20);
    yield* a.until(() => !a.mate.on && a.mate.vy > 1 && a.qx > 12.5);
    yield* a.tap('B');
    yield* a.until(() => held(a), '', 200);
    yield* a.go(23);
    yield* fling(a, 'D');
    yield* on(b);
  },
};
const held2 = (a: Omo): boolean => a.z.car === 1 - a.b.i;
function* leapTiny(a: Omo, edge: number, to: number): BotGen {
  yield* a.until(() => a.edge(1) >= edge + 0.15, 'R');
  for (let n = 0; n < 200 && !(n > 3 && (a.me.on || held2(a))); n++) yield word(...(a.x < to ? 'R' : ''), ...(n < 40 ? 'A' : ''));
}

// ④ また谷。ヅレが上に乗って飛ぶ → 向こうから吸い寄せる
const s4: SecSolve = {
  *m(b) {
    yield* stickTo(b);
    yield* b.until(() => joined(b) && top(b, 1), '', 600, '肩車');
    yield* b.go(8.9);
    yield* b.react('B');
    yield* b.hold('B', 14);
    yield* b.tap('C', 'B');
    yield* b.until(() => over(b), 'B', 400, '相方が渡る');
    yield* b.until(() => b.me.pol !== b.mate.pol, '', 400, '色が変わる');
    yield* b.go(7);
    yield* b.react();
    yield* b.until(() => b.col > 9.6, 'R', 200);
    yield* b.until(() => joined(b) || (b.ground && b.col > 19), 'RA', 300, '吸われて渡る');
    yield* b.wait(20);
    yield* on(b);
  },
  *z(b) {
    yield* stickTo(b);
    yield* climb(b);
    yield* b.until(() => b.mateCol > 8.4 && Math.abs(b.mate.vx) < 0.2, '', 900, '縁へ');
    yield* b.until(() => !joined(b), 'R', 900, '撃たれる');
    yield* b.until(() => b.ground && b.col > 19, 'R', 300, '右岸へ');
    yield* b.go(19.7);
    yield* b.react();
    yield* turn(b);
    yield* b.until(() => joined(b), 'B', 900, '吸い寄せる');
    yield* b.wait(20);
    yield* on(b);
  },
};

// ⑤ 谷(略)。ミチが衝立、ヅレが谷底
function* drop(b: Bot): BotGen {
  const n0 = passed(b);
  yield* b.until(() => !!yours(b) && !!portalOf(b.s).h[b.i], '', 900, '穴が2つ');
  yield* b.until(() => passed(b) > n0, 'R', 400, '歩いて落ちる');
  yield* b.until(() => b.ground && b.col > 19, 'B', 300, '右岸');
  yield* b.go(22.4);
  yield* b.jumpTo(b.i ? 25.8 : 27.4);
  yield* on(b);
}
const s5: SecSolve = {
  *m(b) {
    yield* b.go(6);
    yield* shot(b, 'R', 'l');
    yield* drop(b);
  },
  *z(b) {
    yield* b.go(10);
    yield* shot(b, 'DR', 'f');
    yield* b.until(() => b.mateCol > 25, '', 900, '相方が先');
    yield* drop(b);
  },
};

// ⑥ たに。谷の無い側が先に渡って、相方のために C
const n = (b: Bot): number => b.s.x.sky.n;
/** x まで走り、着いたら相方を待つ */
function* run(b: Bot, x: number): BotGen { yield* b.go(x, { timeout: 900 }); }
const s6: SecSolve = {
  *m(b) {
    for (const c of [20.5, 34.5, 48.5, 62.5]) yield* valley(b, c);
    yield* run(b, b.i ? 70 : 71);
    yield* b.until(() => false, '', 600);
  },
  *z(b) {
    for (const c of [20.5, 34.5, 48.5, 62.5]) yield* valley(b, c);
    yield* run(b, b.i ? 70 : 71);
    yield* b.until(() => false, '', 600);
  },
};
const GAP: [number, number, boolean][] = [[10, 18, false], [24, 32, true], [38, 46, true], [52, 60, false]];
/** 谷 k を渡る。自分の側に谷が無ければ先に渡って、相方が縁に来たら C。谷があれば縁で待ち、面が替わったら渡る */
function* valley(b: Bot, to: number): BotGen {
  const g = GAP.find((q) => q[1] < to && q[1] > to - 4)!;
  const mineUp = (): boolean => b.me.g < 0;
  yield* b.until(() => b.ground, '', 300);
  if (mineUp() !== g[2]) {
    // 谷の無い側
    yield* run(b, to);
    yield* b.until(() => b.mate.on > 0 && b.mateCol > g[0] - 3.2 && Math.abs(b.mate.vx) < 1 && b.s.x.sky.cd === 0, '', 900, '相方を待つ');
    const at = n(b);
    yield* b.tap('C');
    yield* b.until(() => n(b) > at && b.ground, '', 300, '反転');
  } else {
    yield* run(b, g[0] - 1.6);
    const at = n(b);
    yield* b.until(() => n(b) > at && b.ground, '', 1200, '押してもらう');
    yield* run(b, to - 1.2);
  }
}

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6];
