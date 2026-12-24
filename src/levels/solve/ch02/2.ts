// 2-2 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { Nawa } from './lib.ts';

const both = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });

/** 谷を1つ渡る。hang=true の人が輪、もう1人が振れて渡り、向こうから引く。E=手前の縁 F=向こうの縁 */
function* valley(a: Nawa, hang: boolean, E: number, F: number): BotGen {
  const b = a.b;
  if (hang) {
    // 助走の分だけ下がってから跳ぶ(縁に立ったままでは、輪に届かない)
    yield* a.wait(8);
    yield* a.go(E - 3, '', 80);
    yield* a.leap(1, E, 14, 'B');
    yield* a.until(() => a.mate.on > 0 && a.qx > F, 'B');
    yield* a.until(() => a.me.grab !== 3, 'B', 500);
    yield* a.until(() => a.me.on > 0, 'R');
    yield* a.go(Math.max(a.x, F + 1), '', 40);
  } else {
    yield* a.go(E - 4.2, '', 60);
    yield* a.until(() => (a.qx > E - 1 && !a.mate.on) || a.mate.grab === 3, '', 200);
    yield* a.go(E - 1.4, '', 60);
    yield* a.guard(() => a.mate.grab === 3);
    yield* a.wait(8);
    yield* a.pump(() => a.me.on > 0 && a.x > F);
    yield* a.go(F + 1.3, '', 30);
    yield* a.wait(6, 'B');
    yield* a.hoist(() => a.mate.on > 0 && a.qx > F, 5);
    yield* a.wait(10);
  }
  void b;
}
const s1 = both(function* (b) {
  const a = new Nawa(b, 9);
  yield* a.wait(15);
  yield* valley(a, a.x > a.qx, 10, 17);
  yield* valley(a, a.x > a.qx, 23, 30);
  yield* a.meet(42.5);
});

/** ② 投げ上げ。前の人が輪1、後ろの人が輪2へ */
const s2 = both(function* (b) {
  const a = new Nawa(b, 11);
  const E = 18;
  if (a.x > a.qx) {
    yield* a.wait(12);
    yield* a.leap(1, 8, 14, 'B');
    while (a.mate.grab !== 3) {
      const dx = a.qx - a.x;
      if (a.tight && !a.mate.on && a.mate.vx > 2 && dx > -0.4 && dx < 1.2 && a.me.cd === 0) {
        yield* b.react('B');
        yield* a.k('BC');
        yield* a.k('BC');
        yield* a.wait(40, 'B');
      } else yield* a.k('B');
    }
    yield* a.until(() => a.me.grab !== 3, 'B', 600);
    yield* a.until(() => a.me.on > 0, 'R', 400);
    yield* a.go(Math.max(a.x, E + 0.8));
    yield* a.hoist(() => a.mate.on > 0 && a.qx > E, 6);
  } else {
    yield* a.until(() => a.x > 6.6, 'R', 120);
    yield* a.guard(() => a.mate.grab === 3);
    yield* a.wait(8);
    while (a.me.grab !== 3) yield* a.k(a.me.on ? 'R' : a.rope.lift[b.i] > 0 ? 'RB' : a.me.vx >= 0 ? 'R' : 'L');
    yield* a.hoist(() => a.mate.on > 0 && a.qx > E, 8);
    yield* a.until(() => a.me.grab !== 3, 'B', 900);
    yield* a.until(() => a.me.on > 0, 'R', 500);
  }
  yield* a.meet(30.5);
});

/** ③ かえるとび。先にいる人がふんばって引き、後ろの人が次の柱へ飛ぶ */
const HOPS = [9.5, 14.5, 19.5, 24.9];
const s3 = both(function* (b) {
  const a = new Nawa(b, 7);
  const at = (on: number, x: number): number => (on ? HOPS.findIndex((h, k) => (k === 3 ? x > 23.6 : Math.abs(x - h) < 0.95)) : -1);
  if (a.x > a.qx) {
    yield* a.wait(10);
    yield* a.leap(1, 7, 10);
    yield* a.go(HOPS[0], '', 40);
  } else {
    yield* a.go(5.2, '', 60);
    yield* a.until(() => at(a.mate.on, a.qx) === 0);
  }
  for (let n = 0; n < 40; n++) {
    const me = at(a.me.on, a.x);
    const q = at(a.mate.on, a.qx);
    if (me === 3 && q === 3) break;
    if (me > q || (me === 3 && q < 3)) {
      yield* a.wait(5, 'B');
      yield* a.hoist(() => at(a.mate.on, a.qx) > Math.min(q, me - 1) && at(a.mate.on, a.qx) !== q, 8);
      yield* a.until(() => at(a.mate.on, a.qx) >= 3 || at(a.mate.on, a.qx) > me, 'B', 30);
    } else {
      const to = HOPS[Math.min(3, q + 1)];
      yield* a.until(() => at(a.me.on, a.x) === Math.min(3, q + 1), () => (a.me.on ? '' : a.x < to - 0.2 ? 'R' : a.x > to + 0.2 ? 'L' : ''), 500);
      yield* a.go(to, '', 30);
    }
  }
  yield* a.meet(39.5);
});

/** ④⑤ 凧。後ろの人が風に乗り、前の人が走って跳ぶ。E=谷の手前の縁 F=向こうの縁 */
function* kite(a: Nawa, runner: boolean, E: number, F: number, climb: () => BotGen, ready: () => boolean, hoverX: number): BotGen {
  const far = (h: { on: number }, x: number): boolean => h.on > 0 && x > F - 0.3;
  const me = () => far(a.me, a.x);
  const mate = () => far(a.mate, a.qx);
  if (runner) {
    yield* a.until(ready, 'B', 900);
    yield* a.wait(10, 'B');
    yield* a.until(() => a.edge(1) >= E - 0.5, 'R', 500);
    yield* a.b.react('R');
    for (let k = 0; k < 160 && !(k > 4 && (a.me.on || a.h < -1.5)); k++) yield* a.k('R' + (k < 40 ? 'A' : ''));
    if (me()) {
      yield* a.wait(6);
      yield* a.hoist(mate, 6, 500);
    } else yield* a.until(me, () => (a.h < -0.1 && a.x > F - 1.5 ? 'R' : a.qx > a.x ? 'R' : 'L'), 500);
    yield* a.guard(mate);
    return;
  }
  yield* climb();
  let first = false;
  for (let k = 0; k < 1500 && !(me() && mate()); k++) {
    if (mate()) first = true;
    if (me()) {
      if (!mate() && a.qh < -0.8) yield* a.hoist(mate, 8, 500);
      yield* a.k('B');
    } else if (a.h < -1.5) yield* a.k(a.qx > a.x ? 'R' : 'L');
    else if (first || !a.mate.on) yield* a.k('R');
    else if (a.mate.grab === 2) yield* a.k(hoverX ? (a.h > 4.4 ? (a.x < hoverX ? 'R' : a.x > hoverX + 0.4 ? 'L' : '') : '') : '');
    else {
      const d = a.x - a.qx;
      yield* a.k(d < 0.5 ? 'R' : d > 1.3 ? 'L' : '');
    }
  }
}
const s4 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const run = a.x > a.qx;
  if (run) yield* a.go(5.5);
  yield* kite(a, run, 14, 20, () => a.until(() => a.h > 3.8, () => (a.x > 2.4 ? 'L' : a.x < 1.6 ? 'R' : ''), 260), () => a.qh > 4.4, 0);
  yield* a.meet(36.5);
});
const s5 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const run = a.x > a.qx;
  if (run) yield* a.go(5.2);
  const up = function* (): BotGen {
    for (let t = 0; t < 8 && !(a.h > 3.9); t++) {
      yield* a.go(a.qx - 1.6);
      yield* a.wait(6);
      yield* a.hop(a.qx);
      yield* a.wait(8);
      if (a.me.on === 3) {
        yield* a.k('A');
        for (let k = 0; k < 50 && !(k > 6 && (a.me.on || a.h > 4.6)); k++) yield* a.k((a.x < 4.6 ? 'R' : a.x > 6.2 ? 'L' : '') + 'A');
      }
    }
  };
  yield* kite(a, run, 17, 23, up, () => a.qh > 4.4 && a.qx > 6.6 && a.mate.on !== 3, 7);
  yield* a.meet(39.5);
});

/** ⑥⑦ 鐘。前の人が輪、後ろの人が体当たり。reel なら、相方が下る間だけ巻く */
const gong = (reel: boolean, end: number): SecSolve =>
  both(function* (b) {
    const a = new Nawa(b, 12);
    const broke = () => !b.s.e.some((e) => e.t === 'kane' && e.sec === b.sec && !e.dead);
    if (a.x > a.qx) {
      yield* a.wait(8);
      yield* a.leap(1, 7, 14, 'B');
      let t = 0;
      yield* a.until(() => a.mate.on > 0 && a.qx > 13.8, () => {
        if (!a.mate.on) t++;
        return reel && !broke() && !a.mate.on && t > 90 && 176 - a.slack > 144 && a.qx < 12 && a.mate.vy > 0.5 ? 'BC' : 'B';
      }, 2400);
      yield* a.until(() => a.me.grab !== 3, 'B', 600);
      yield* a.until(() => a.me.on > 0, 'R', 400);
    } else {
      yield* a.go(5.6, '', 90);
      yield* a.guard(() => a.mate.grab === 3);
      yield* a.wait(12);
      yield* a.pump(() => a.me.on > 0 && a.x > 13.8, 2400);
      yield* a.go(15.3, '', 30);
      yield* a.wait(8, 'B');
      yield* a.hoist(() => a.mate.on > 0 && a.qx > 14, 6);
    }
    yield* a.meet(end);
  });

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, gong(false, 26.5), gong(true, 24.5)];
