// 4-3 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { catch_, fling, fly, held, o_, pick, tower } from './grab.ts';
import type { Shelf } from './grab.ts';
import { Omo } from './lib.ts';

const s1: SecSolve = {
  *m(b) {
    const a = new Omo(b, 42, 1);
    yield* a.be(1);
    yield* pick(a);
    yield* a.go(6.6);
    yield* fling(a);
    yield* a.until(() => a.ent('sz_hashi').n > 7 || a.sig('k3a'));
    yield* a.wait(20);
    yield* a.go(22.5);
    yield* pick(a);
    yield* a.go(26.2);
    yield* fling(a, 'U');
    yield* a.until(() => a.sig('k3b'));
    yield* a.meet(38.5);
  },
  *z(b) {
    const a = new Omo(b, 42, 1);
    yield* fly(a, 18);
    yield* a.go(21.5);
    yield* a.go(24.2);
    yield* fly(a, 29.6, 7);
    yield* a.go(30.5);
    yield* a.meet(38.5);
  },
};
/** とげの梁の列 */
const BEAM = [13, 20, 26];
const s2: SecSolve = {
  *m(b) {
    const a = new Omo(b, 42);
    yield* a.be(1);
    yield* pick(a);
    for (const x of BEAM) {
      if (x === 20 && !(b.s.gu & 1)) {
        yield* a.go(16.9);
        yield* fling(a, 'U');
        yield* catch_(a);
      }
      yield* a.go(x - 1.35);
      yield* fling(a, 'U');
      // 歩いて下をくぐり、抜けた所で両腕を広げる
      const to = x + 3.6;
      yield* a.until(() => a.x > x + 1.8, 'R');
      yield* a.until(() => a.mate.vy > 1 && a.qh < 5.5, () => a.key(to));
      yield* a.tap('B');
      yield* a.until(() => held(a), '', 60);
    }
    yield* a.go(34.5);
    yield* fling(a, 'D');
    yield* a.meet(40.5);
  },
  *z(b) {
    const a = new Omo(b, 42);
    for (const x of BEAM) {
      while (a.x < x + 0.6) yield* fly(a, () => (x === 20 && !(b.s.gu & 1) ? 16.6 : a.qx < x - 2.2 ? a.qx + 0.6 : a.x < x + 1.8 ? 99 : a.qx + 0.7));
    }
    yield* a.until(() => a.z.car === o_(a));
    yield* a.until(() => a.z.car < 0);
    yield* a.meet(40.5);
  },
};
const ISL = [6, 18, 30, 42];
const relay = (first: boolean) => function* (b: Bot): BotGen {
  const a = new Omo(b, 42);
  let mine = first;
  if (mine) {
    yield* a.be(1);
    yield* pick(a);
  }
  for (const L of ISL) {
    const R = L + 8;
    if (mine) {
      yield* a.go(L - (L === 18 && !(b.s.gu & 2) ? 0.35 : 0.9));
      yield* fling(a);
      // 着いた相方が太って構えるまで待ち、腕の中へ跳ぶ
      yield* a.go(L - 1.5);
      yield* a.until(() => a.mate.size > 0 && a.mate.on > 0 && a.mate.face < 0 && Math.abs(a.mate.vx) < 0.1 && a.qx < R + 2.4 && a.qx > R);
      yield* a.wait(8);
      yield* a.leap(L, R + 0.4);
    } else {
      yield* fly(a, R + 1.6);
      yield* a.be(1);
      yield* a.go(R + 2.4);
      yield* a.go(R + 1.5);
      yield* a.until(() => !a.mate.on && a.qx > L + 2);
      yield* a.tap('B');
      yield* a.until(() => held(a));
    }
    mine = !mine;
  }
  if (mine) {
    yield* a.go(54);
    yield* fling(a, 'D');
  } else yield* a.until(() => a.z.car < 0);
  yield* a.meet(59.5);
};
const s3: SecSolve = { m: relay(true), z: relay(false) };

/** 杵 e が、t0〜t1 フレーム後のあいだ開いているか */
const open = (e: { [k: string]: any }, t0: number, t1: number) => (e.tm + t0) % 150 < 78 && (e.tm + t0) % 150 < (e.tm + t1) % 150 && (e.tm + t1) % 150 < 78;
const thrower = (gate: number[], up: number, next: number, step: number) => function* (b: Bot): BotGen {
  const a = new Omo(b, 42);
  yield* a.be(1);
  yield* pick(a);
  for (let n = 0; n < 5; n++) {
    yield* a.go(5);
    const K = a.ents('sz_kine');
    const dt = (x: number) => ((x - 6.4) * 32) / 7;
    yield* a.until(() => gate.every((x, j) => open(K[j], dt(x) - 6 + (b.jit ? -3 : 0), dt(x + 1) + 9 + b.jit)));
    yield* a.k('DB');
    yield* a.k('DB');
    yield* a.k('D');
    yield* a.until(() => !a.z.ball, '', 400);
    if (a.ent('sz_yama').st) break;
    yield* a.until(() => a.qx < 7.5);
    yield* pick(a);
  }
  yield* a.until(() => a.me.size === 0);
  for (let j = 0; j < gate.length; j++) {
    yield* a.go(gate[j] - 1);
    yield* a.until(() => open(a.ents('sz_kine')[j], 0, 40));
    yield* a.go(gate[j] + 2);
  }
  if (step) yield* a.climb(22, 23.5, 2);
  else yield* a.leap(16, 19.5);
  yield* a.meet(next);
  void up;
};
const ball = (jump: number, next: number) => function* (b: Bot): BotGen {
  const a = new Omo(b, 42);
  for (let n = 0; n < 5; n++) {
    yield* a.until(() => !!a.z.ball);
    yield* a.until(() => a.x > jump);
    yield* a.tap('A');
    yield* a.until(() => !a.z.ball);
    yield* a.until(() => a.me.on > 0);
    yield* a.wait(20);
    if (a.ent('sz_yama').st) break;
    yield* a.leap(18, 15);
    yield* a.go(6);
  }
  yield* a.be(0);
  yield* a.meet(next);
};
const b_gu = 16.2; // 早めに跳ぶと、具に届く
const s4: SecSolve = { m: thrower([11], 0, 35.5, 0), z: ball(14.6, 35.5) };
const s5: SecSolve = { m: ball(b_gu, 39.5), z: thrower([9, 14], 0, 39.5, 1) };

const T6: Shelf[] = [[0, 9, 1], [7, 9, -1]];
const T7: Shelf[] = [[0, 6, 1], [7, 8, -1], [14, 6, 1], [21, 8, -1]];
const s6: SecSolve = { m: tower(40, true, T6, (a) => a.meet(21.5)), z: tower(40, false, T6, (a) => a.meet(21.5)) };
const s7: SecSolve = { m: tower(33, true, T7, (a) => a.meet(16.5), 1), z: tower(33, false, T7, (a) => a.meet(16.5), 1) };

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5, s6, s7];
