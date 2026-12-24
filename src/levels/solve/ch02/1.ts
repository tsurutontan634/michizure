// 2-1 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { Nawa } from './lib.ts';

/** ① 引き上げる → 頭を借りて登る → 引き上げる */
const s1: SecSolve = {
  *m(b) {
    const a = new Nawa(b, 15);
    yield* a.wait(25);
    yield* a.hoist(() => a.mate.on > 0 && a.qh > 3.9);
    yield* a.go(12.8);
    yield* a.until(() => a.h > 7.9 && a.me.on > 0);
    yield* a.meet(26.5);
  },
  *z(b) {
    const a = new Nawa(b, 15);
    yield* a.wait(10);
    yield* a.until(() => a.h > 3.9 && a.me.on > 0, () => (a.me.on ? '' : 'R'));
    yield* a.until(() => Math.abs(a.qx - 12.8) < 0.3 && a.mate.on > 0);
    yield* a.wait(8);
    yield* a.go(11.1);
    for (let n = 0; n < 8 && a.h < 7.9; n++) {
      yield* a.hop(a.qx);
      yield* a.wait(8);
      if (a.me.on === 3) {
        yield* a.hop(15.2);
        yield* a.wait(4);
      } else yield* a.go(11.1);
    }
    yield* a.go(15.2);
    yield* a.hoist(() => a.mate.on > 0 && a.qh > 7.9);
    yield* a.meet(26.5);
  },
};

/** ② 先に行く人が跳び、待つ人は縁まで寄る。落ちたら引き上げる */
const PADS: [number, number, number][] = [[0, 5, 0], [9, 11, 0], [16, 18, 0], [22, 29, 1]];
function* stones(b: Bot): BotGen {
  const a = new Nawa(b, 9);
  const on = (h: { on: number }, x: number, k: number) => h.on > 0 && x > PADS[k][0] - 0.4 && x < PADS[k][1] + 1.4;
  for (let k = 0; k < 3; k++) {
    const E = PADS[k][1] + 1;
    const next = () => on(a.me, a.x, k + 1);
    yield* a.until(() => next() || (on(a.me, a.x, k) && (on(a.mate, a.qx, k) || on(a.mate, a.qx, k + 1))));
    const first = !on(a.mate, a.qx, k + 1) && (Math.abs(a.x - a.qx) > 0.1 ? a.x > a.qx : b.i === 0);
    if (first) {
      yield* a.go(E - 1.4, '', 40);
      yield* a.until(() => a.qx > E - 3.2, '', 80);
      yield* b.react();
      yield* a.leap(1, E, 10);
      yield* a.until(next, () => (a.h < PADS[k + 1][2] - 0.8 ? '' : 'R'), 500);
      yield* a.go(Math.min(PADS[k + 1][0] + 1.6, PADS[k + 1][1] + 0.3), '', 60);
    } else {
      yield* a.until(() => a.qx > E - 0.9 || !on(a.mate, a.qx, k));
      yield* a.go(E - 0.6, '', 60);
      yield* a.guard(() => on(a.mate, a.qx, k + 1));
      yield* a.wait(8);
      yield* a.leap(1, E, 10);
      yield* a.until(next, 'R', 500);
    }
  }
  yield* a.meet(32.5);
}

/** ③ 前にいる人が飛び込んで札をつかむ。後ろの人が縁でふんばって引き上げる */
function* lifeline(b: Bot): BotGen {
  const a = new Nawa(b, 9);
  yield* a.wait(6);
  if (a.x < a.qx) {
    yield* a.go(7.5, '', 160);
    yield* a.until(() => b.sig(1) > 0, 'B', 1200);
    yield* a.hoist(() => a.mate.on > 0 && a.qh > -0.2);
    yield* a.until(() => a.qx > 11.8 && a.mate.on > 0);
    yield* a.wait(8);
  } else {
    yield* a.go(8.45, '', 160);
    yield* a.until(() => a.mate.grab === 2);
    yield* a.wait(8);
    for (let n = 0; n < 500 && !(b.sig(1) > 0 && a.me.on); n++)
      yield* a.k(b.sig(1) ? '' : a.h > -0.3 ? 'R' : 'LB');
    yield* a.wait(14);
  }
  yield* a.leap(1, 9, 10);
  yield* a.until(() => a.me.on > 0 && a.x > 12, 'R');
  yield* a.meet(22.5);
}

/** ④ 無風のうちに次の岩へ走り、風の間はふんばる */
const STOPS = [9.3, 15.2, 26.2, 32.2, 34];
const rock = (x: number): boolean => [[0, 3], [8, 10], [14, 16], [25, 27], [31, 38]].some(([l, r]) => x >= l + 0.1 && x <= r + 0.9);
function* inch(b: Bot): BotGen {
  const a = new Nawa(b, 9);
  const fan = b.s.e.find((e) => e.t === 'fan' && e.sec === b.sec)!.id;
  const calm = () => {
    const p = b.s.e.find((e) => e.id === fan)!.tm % 200;
    return p < 110 ? 110 - p : 0;
  };
  const front = a.x > a.qx;
  for (let k = 0; k < STOPS.length; k++) {
    const to = STOPS[k] + (front ? 0.55 : -0.35);
    const there = () => a.me.on > 0 && Math.abs(a.x - to) < 0.5;
    for (let n = 0; n < 3000 && !there(); n++) {
      if (!a.me.on) {
        yield* a.k('R');
        continue;
      }
      if (rock(a.x) && a.dangling) {
        yield* a.guard(() => a.mate.on > 0, 300);
        continue;
      }
      if (calm() < 58) {
        yield* a.k(rock(a.x) ? 'B' : 'RB');
        continue;
      }
      if (calm() > 85) yield* a.wait(8, 'B');
      for (let g = 0; g < 160 && !there(); g++) {
        const e = a.edge(1);
        const jump = a.me.on > 0 && ((e > 10.7 && e < 11.4 && to > 11) || (e > 27.7 && e < 28.4 && to > 28));
        if (!calm() && rock(a.x) && a.me.on) break;
        yield* a.k((a.x < to - 0.25 ? 'R' : a.x > to + 0.25 ? 'L' : '') + (jump || (!a.me.on && a.me.vy < 0) ? 'A' : ''));
      }
    }
    yield* a.guard(() => a.qx > STOPS[k] - 1.6 && a.mate.on > 0);
  }
  yield* a.meet(41.5);
}

/** ⑤⑥ 犬に引かれて走る。穴と丸太の手前で跳び、掛け声の「ハイ」で B */
// jumps は、跳び始める所(体の右端の列)
const walk = (jumps: number[], end: number): SecSolve['m'] =>
  function* (b) {
    const a = new Nawa(b, 9);
    const dog = b.s.e.find((e) => e.t === 'koma' && e.sec === b.sec)!.id;
    const d = () => b.s.e.find((e) => e.id === dog)!;
    yield* a.idle(b.i ? 3 : 4.4, () => d().ph >= 2);
    for (const j of jumps) {
      yield* a.until(() => a.edge(1) >= j);
      yield* b.react();
      yield* a.until(() => a.me.on > 0 || a.me.coy > 1);
      yield* a.k('A');
      yield* a.until(() => a.me.on > 0, 'A', 80);
    }
    yield* a.until(() => d().cnt === 0);
    yield* b.react();
    yield* a.k('B');
    yield* a.k('B');
    yield* a.wait(60);
    yield* a.until(() => a.me.on > 0 && a.me.act !== 'stuck', '', 400);
    yield* a.wait(20);
    yield* a.meet(end);
  };
const w5 = walk([11.9, 21, 30.9, 41], 76.5);
const w6 = walk([12.8, 22.6, 34.9, 48.6], 88.5);

export const SOLVE: SecSolve[] = [s1, { m: stones, z: stones }, { m: lifeline, z: lifeline }, { m: inch, z: inch }, { m: w5, z: w5 }, { m: w6, z: w6 }];
