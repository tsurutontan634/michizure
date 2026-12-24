// 2-3 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Hero } from '../../../plat/state.ts';
import { Nawa } from './lib.ts';

const both = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
const on = (h: Hero): boolean => h.on > 0;

/** 高さ4の柱を2人で越える。P=柱の列 F=手前の床 G=向こうの床(縦穴なら、その底)。drop=飛び降りる人の操作 */
function* pillar(a: Nawa, P: number, F: number, lead: boolean, over: (x: number) => boolean, drop: () => BotGen, tall = false): BotGen {
  const top = (h: Hero, x: number, y: number): boolean => on(h) && Math.abs(x - P - 0.5) < 0.95 && y > F + (tall ? 4.8 : 3.8);
  const me = () => top(a.me, a.x, a.h);
  if (tall && !lead) {
    // つかみ木にぶら下がって踏み台になる。相方が向こうへ飛び降りたら、手を離す
    yield* a.go(P - 0.5, '', 90);
    for (let n = 0; n < 60 && a.me.grab !== 1; n++) yield* a.k(n < 2 ? 'R' : 'RAB');
    yield* a.until(() => a.qx > P + 1.3 && !on(a.mate), 'B', 900);
    yield* a.b.react('B');
    yield* a.until(() => on(a.me) && over(a.x), 'R', 700);
    return;
  }
  if (!lead) {
    // 踏み台になってから、柱に張りついて待つ。相方が落ちれば上がる
    yield* a.go(P - 1.1);
    yield* a.until(() => over(a.qx) || top(a.mate, a.qx, a.qh), 'B', 900);
    yield* a.b.react();
    yield* a.until(() => on(a.me) && over(a.x), 'R', 700);
    return;
  }
  if (!tall) yield* a.until(() => a.mate.grab === 2 && Math.abs(a.qx - P + 1.1) < 0.3, () => (a.x > P - 2 ? 'L' : ''), 400);
  if (tall) yield* a.until(() => a.mate.grab === 1, () => (a.x > P - 2 ? 'L' : ''), 400);
  for (let t = 0; t < 8 && !me(); t++) {
    if (tall) {
      yield* a.go(P - 2.4, '', 60);
      yield* a.wait(4);
      yield* a.hop(P - 0.7);
      yield* a.wait(5);
      if (a.me.on === 3) yield* a.hop(P + 0.5);
      continue;
    }
    yield* a.go(P - 2.6, '', 60);
    yield* a.wait(5);
    yield* a.hop(P - 1.1, 22);
    yield* a.wait(5);
    if (a.me.on === 3) yield* a.hop(P + 0.5);
  }
  yield* a.wait(6);
  yield* drop();
}

/** 2人が落ち着いてから、柱に近い方が踏み台になる。自分が乗る側なら true */
function* roles(a: Nawa): BotGen {
  const calm = (h: Hero) => h.on === 1 && Math.abs(h.vx) < 0.4;
  let n = 0;
  yield* a.until(() => (calm(a.me) && calm(a.mate) && Math.abs(a.x - a.qx) > 0.3 ? ++n : (n = 0)) > 6, '', 200);
}

const s1 = both(function* (b) {
  const a = new Nawa(b, 10);
  yield* a.wait(10);
  const P = [10, 15, 20];
  const fl = [0, -1, -2, -2];
  const zone = (x: number, y: number) => { const k = P.findIndex((p, n) => x < p || (x < p + 1.4 && y > fl[n] + (n === 2 ? 4.7 : 3.7))); return k < 0 ? 3 : k; };
  const top = (h: Hero, x: number, y: number, k: number) => k < 3 && on(h) && Math.abs(x - P[k] - 0.5) < 0.95 && y > fl[k] + (k === 2 ? 4.8 : 3.8);
  for (let n = 0; n < 300; n++) {
    const k = zone(a.x, a.h);
    const q = zone(a.qx, a.qh);
    if (k === 3 && q === 3 && on(a.me) && on(a.mate)) break;
    if (k === 3) {
      // 越えた。相方が上がりきるまで、足りない分は巻く
      yield* a.go(Math.max(a.x, 22.5), '', 30);
      yield* a.until(() => zone(a.qx, a.qh) === 3 && on(a.mate), () => (a.slack < 30 ? 'BC' : ''), 60);
    } else if (top(a.me, a.x, a.h, k)) {
      yield* a.wait(6);
      yield* a.until(() => zone(a.x, a.h) > k && on(a.me) && a.h < fl[k + 1] + 0.2, () => (a.x < P[k] + 1.7 ? 'R' : '') + (!on(a.me) && a.x > P[k] + 1 ? 'D' : ''), 160);
    } else if (k === 2 && a.me.grab === 1) {
      // つかみ木で踏み台になる。相方が向こうへ飛び降りたら、手を離す
      yield* a.until(() => a.qx > P[2] + 1.3 && !on(a.mate), 'B', 900);
      yield* a.b.react('B');
      yield* a.until(() => zone(a.x, a.h) > 2 && on(a.me), 'R', 200);
    } else if (q > k || top(a.mate, a.qx, a.qh, k)) yield* a.k('R');
    else if (a.me.on === 3) {
      yield* a.wait(5);
      yield* a.hop(P[k] + 0.5);
    } else {
      if (a.mate.grab !== 1) yield* roles(a);
      if (zone(a.x, a.h) !== zone(a.qx, a.qh)) continue;
      if (k === 2 && a.x > a.qx) {
        yield* a.go(P[k] - 0.5, '', 90);
        for (let n = 0; n < 40 && a.me.grab !== 1; n++) yield* a.k(n < 2 ? 'R' : 'RAB');
      } else if (k === 2) {
        yield* a.until(() => a.mate.grab === 1, '', 160);
        yield* a.go(P[k] - 2.4, '', 60);
        yield* a.wait(4);
        yield* a.hop(P[k] - 0.7);
      } else if (a.x > a.qx) {
        yield* a.go(P[k] - 1.1, '', 90);
        yield* a.until(() => top(a.mate, a.qx, a.qh, k) || zone(a.qx, a.qh) > k, 'B', 300);
        yield* a.b.react();
      } else {
        yield* a.until(() => a.mate.grab === 2, '', 120);
        yield* a.go(P[k] - 2.6, '', 60);
        yield* a.wait(4);
        yield* a.hop(P[k] - 1.1, 22);
      }
    }
  }
  yield* a.meet(32.5);
});

const s2 = both(function* (b) {
  const a = new Nawa(b, 12);
  yield* a.wait(8);
  const W = [10, 24];
  for (let k = 0; k < 2; k++) {
    const F = -k;
    const over = (x: number) => x > W[k] + 1;
    const broke = () => !b.s.e.some((e) => e.t === 'hibi' && !e.dead && Math.abs(b.entCol(e) - W[k] - 2.5) < 1);
    yield* roles(a);
    const lead = a.x < a.qx;
    yield* pillar(a, W[k], F, lead, over, function* () {
      yield* a.until(() => broke() || (on(a.me) && a.h < F + 3), () => (a.x < W[k] + 1.8 ? 'R' : '') + (!on(a.me) ? 'D' : ''), 200);
      for (let t = 0; t < 6 && !broke(); t++) {
        yield* a.wait(10);
        for (let n = 0; n < 90 && !broke() && !(n > 20 && on(a.me)); n++) yield* a.k((n < 20 ? 'A' : '') + (n > 14 ? 'D' : ''));
      }
      yield* a.until(() => on(a.mate) && over(a.qx), () => (on(a.me) ? '' : 'D'), 400);
    }, k === 1);
    yield* a.until(() => a.h < F - 0.8, 'R', 200);
    if (k < 1) yield* a.go(W[k] + (a.x < a.qx ? 7 : 8.5), '', 120);
    yield* a.until(() => a.qx > W[k] + 6, '', 300);
    yield* a.wait(5);
  }
  yield* a.meet(40.5);
});

const s3 = both(function* (b) {
  const a = new Nawa(b, 8);
  const e = b.s.e.find((q) => q.t === 'nkago')!;
  const right = a.x > a.qx;
  yield* a.wait(8);
  yield* a.go(right ? 9 : 6, '', 90);
  for (let t = 0; t < 9 && !e.ok[b.i]; t++) for (let n = 0; n < 40 && !e.ok[b.i]; n++) yield* a.k((n < 14 ? 'A' : '') + (n > 4 ? 'B' : ''));
  // 次の板を見て、自分が下がる番なら↓
  const plate = 'U.LUL.LU';
  yield* a.until(() => e.ph === 2, () => {
    let want = 0;
    for (let k = 0; k < 8; k++) {
      const c = 13.5 + 3 * k;
      if (plate[k] === '.') continue;
      const s = plate[k] === 'U' ? 1 : -1;
      // 自分の番の板と、相方の番の板。近い方に合わせる
      if (c - a.x > -0.95 && c - a.x < 2.05) want = s;
      else if (c - a.qx > -0.95 && c - a.qx < 2.05 && !want) want = -s;
    }
    return want > 0 ? 'BD' : 'B';
  }, 1500);
  yield* a.until(() => on(a.me), 'R', 100);
  yield* a.meet(49.5);
});

/** 交代で登る。top=上の床の高さ */
function* climb(a: Nawa, top: number): BotGen {
  const b = a.b;
  const second = a.x < a.qx; // 右の人が先に壁へ
  const wall = (h: Hero) => h.grab === 1;
  const up = () => on(a.me) && a.h > top - 0.2;
  const down = () => a.qh < a.h - 0.3;
  if (second) {
    yield* a.go(6.2, '', 200);
    yield* a.until(() => wall(a.mate), 'B', 600);
    yield* a.wait(6);
    yield* a.go(7.5, '', 60);
  } else {
    yield* a.go(7.2, '', 200);
    yield* a.k('RA');
    for (let k = 0; k < 60 && !wall(a.me); k++) yield* a.k('RB' + (k < 30 ? 'A' : ''));
  }
  /** 巻けるだけ巻いてから、ぐいっ */
  const pull = function* (still: () => boolean): BotGen {
    for (let n = 0; a.slack > 34 && n < 90 && still(); n++) yield* a.k('BC');
    yield* a.wait(4, 'B');
    yield* a.until(() => a.me.cd === 0, 'B', 40);
    yield* b.hold('BC', 2);
  };
  for (let n = 0; n < 4000; n++) {
    const q = a.mate;
    const ready = a.me.cd === 0 && (q.grab > 0 || q.on > 0 || a.slack <= 8);
    if (up()) {
      if (on(q) && a.qh > top - 0.2) return;
      if (a.x < 8.9) { yield* a.k('R'); continue; }
      yield* a.k('B');
      if (a.qh < top - 0.3 && ready && a.me.grab === 2) {
        yield* a.wait(8, 'B');
        yield* pull(() => a.qh < top - 0.3);
        yield* b.hold('B', 36);
      }
    } else if (wall(a.me) && a.h > top - 1.1) {
      yield* a.wait(6, 'B');
      yield* b.hold('RA', 17);
    } else if (wall(a.me)) {
      if (down() && ready) {
        yield* a.wait(8, 'B');
        if (down() && a.me.grab) yield* pull(() => a.me.grab > 0);
        yield* b.hold('B', 24);
      } else yield* a.k('B');
    } else if (a.me.on === 3) {
      yield* a.wait(5);
      yield* b.hold('RA', 2);
      yield* b.hold('RAB', 14);
    } else yield* a.k(on(a.me) ? (a.x > 7.7 || a.x < 6.8 ? (a.x < 6.8 ? 'R' : 'L') : '') : 'RB');
  }
}
const s4 = both(function* (b) {
  const a = new Nawa(b, 24);
  yield* a.wait(8);
  yield* climb(a, 17);
  yield* a.meet(18.5);
});
const s5 = both(function* (b) {
  const a = new Nawa(b, 38);
  const e = b.s.e.find((q) => q.t === 'kushami')!;
  yield* a.wait(8);
  yield* climb(a, 17);
  yield* a.go(a.x > a.qx ? 11 : 9.6, '', 60);
  yield* a.until(() => e.out[b.i] === 3, '', 900);
  yield* a.until(() => false, () => (a.x < 22.6 ? 'R' : a.x > 23.6 ? 'L' : ''), 400);
});

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5];
