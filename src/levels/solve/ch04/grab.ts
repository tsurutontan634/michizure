// 4章の自動操作の、つかむ動作(4-3 から)。持つ・投げる・飛ぶ・受け止める・引き上げる
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { Omo } from './lib.ts';

export const o_ = (a: Omo) => (1 - a.b.i) as 0 | 1;
export const held = (a: Omo) => a.z.car === a.b.i && a.z.lift >= 12;
/** 近くの ちび を持ち上げる */
export function* pick(a: Omo): BotGen {
  yield* a.until(() => a.big && a.tiny === false && a.mate.size < 0);
  for (let n = 0; n < 20 && !held(a); n++) {
    yield* a.until(() => a.mate.on > 0 && Math.abs(a.qx - a.x) < 1.7, () => a.key(a.qx - 1.2 * Math.sign(a.qx - a.x || 1)), 200);
    const d = a.qx > a.x ? 'R' : 'L';
    if (a.me.face !== (d === 'R' ? 1 : -1)) yield* a.k(d);
    yield* a.tap('B');
    yield* a.until(() => held(a), '', 16);
  }
}
/** 投げる。way: ''=前 'U'=真上 'D'=置く */
export function* fling(a: Omo, way = '', face = 1): BotGen {
  yield* a.b.react();
  if (!way) for (let q = 0; q < 6 && a.me.face !== face; q++) yield* a.k(face > 0 ? 'R' : 'L');
  for (let n = 0; n < 8 && a.z.car === a.b.i; n++) {
    for (let q = 0; q < 3; q++) yield* a.k('B' + way);
    for (let q = 0; q < 10 && a.z.car === a.b.i; q++) yield* a.k(way);
  }
}
/** 投げられた人: 放されるまで待ち、高さ to の x をねらって降りる */
export function* fly(a: Omo, x: number | (() => number), to = -99): BotGen {
  yield* a.until(() => a.z.car === o_(a), '', 3000);
  yield* a.until(() => a.z.car < 0, '', 3000);
  yield* a.b.react();
  yield* a.until(() => a.me.on > 0 || a.z.car >= 0, () => steer(a, typeof x === 'number' ? x : x(), to), 300);
}
/** このまま行くと、高さ to に来たときどこにいるか を見て、左右を決める */
const steer = (a: Omo, x: number, to = -99): string => {
  let h = a.h;
  let v = a.me.vy;
  let n = 0;
  const end = to > -90 ? to : Math.min(0, h);
  while (n < 160 && (v < 0 || h > end)) {
    v = Math.min(v + 0.3, 6);
    h -= v / 32;
    n++;
  }
  const at = a.x + (a.me.vx * n) / 32;
  return Math.abs(x - at) < 0.25 ? '' : x > at ? 'R' : 'L';
};
/** 落ちてくる相方を受け止める */
export function* catch_(a: Omo): BotGen {
  yield* a.until(() => a.mate.vy > 1 && a.qh - a.h < 6.5);
  yield* a.tap('B');
  yield* a.until(() => held(a), '', 60);
}

/** 棚 [高さ, 縁の x, 縁の外の向き] */
export type Shelf = [number, number, number];
/** 上へ投げて、上から引き上げる。floors=[高さ, 棚の縁, 棚の向き] */
export const tower = (base: number, first: boolean, F: Shelf[], end: (a: Omo) => BotGen, l = 0, skip = false) => function* (b: Bot): BotGen {
  const a = new Omo(b, base, l);
  let mine = first;
  /** 丸太が、これから t0〜t1 フレームの間に、高さ lo〜hi を通らないか */
  const safe = (t0: number, t1: number, lo: number, hi: number): boolean => {
    const y: number[] = a.ents('sz_log').map((e) => a.ey(e));
    for (const e of a.ents('sz_maruta')) y.push(a.ey(e) + ((150 - (e.tm % 150)) * 5) / 32);
    return y.every((h) => h - (t1 * 5) / 32 > hi || h + 1 - (t0 * 5) / 32 < lo);
  };
  if (mine && !skip) {
    yield* a.be(1);
    yield* pick(a);
  }
  for (let n = 0; n + 1 < F.length; n++) {
    const [y0, e0, d0] = F[n];
    const [y1, e1, d1] = F[n + 1];
    if (mine) {
      yield* a.go(e0 - d0 * (a.ents('sz_maruta').length ? 0.5 : 1.4));
      yield* a.until(() => a.me.on > 0 && Math.abs(a.h - y0) < 0.2);
      if (a.ents('sz_maruta').length) {
        yield* a.until(() => safe(24, 80, y1 - 0.4, y1 + 3));
      }
      yield* fling(a, 'U');
      yield* a.go(e0 - d0 * 0.6);
      yield* a.until(() => a.mate.size > 0 && a.mate.on > 0);
      while (a.z.car < 0) {
        yield* a.until(() => a.z.pull[o_(a)] > 8 && safe(0, 30, y0, y0 + 5), '', 400);
        yield* a.hop(e1 - d0 * 0.55, 60);
        if (a.z.car < 0) yield* a.go(e0 - d0 * 0.6);
      }
    } else {
      yield* fly(a, e1 + d0 * 1.6, y1);
      yield* a.be(1);
      yield* a.go(e1 + d0 * 1.6);
      yield* a.go(e1 + d0 * 0.8);
      while (a.z.car !== b.i) {
        yield* a.until(() => a.mate.size < 0 && a.mate.on > 0 && Math.abs(a.mate.vx) < 0.3 && safe(0, 50, y0, y0 + 5));
        yield* a.k('DB');
        yield* a.k('DB');
        yield* a.until(() => a.z.car === b.i || (!a.z.pull[b.i] && a.mate.on > 0), 'D', 200);
        yield* a.wait(2);
      }
      yield* a.until(() => held(a));
    }
    mine = !mine;
  }
  if (mine) {
    yield* a.go(F[F.length - 1][1] + F[F.length - 2][2] * 3);
    yield* fling(a, 'D');
  } else yield* a.until(() => a.z.car < 0);
  yield* end(a);
};
