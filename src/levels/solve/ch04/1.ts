// 4-1 の自動操作
import type { SecSolve } from '../../../plat/bot.ts';
import { Omo } from './lib.ts';

/** ① でか が石に乗り、ちび がくぐる。途中で、頭の上から具を取る */
const s1: SecSolve = {
  *m(b) {
    const a = new Omo(b, 12, 1);
    yield* a.wait(30);
    yield* a.be(1);
    yield* a.go(6);
    yield* a.idle(6, () => a.sig('ake') && a.b.s.e.some((e) => e.t === 'door' && e.o > 0.99 && e.bh !== 0));
    yield* a.wait(10);
    yield* a.meet(26.5);
  },
  *z(b) {
    const a = new Omo(b, 12, 1);
    yield* a.until(() => a.tiny && a.mate.on > 0 && Math.abs(a.qx - 6) < 0.4 && Math.abs(a.mate.vx) < 0.1);
    yield* a.wait(8);
    yield* a.behind();
    yield* a.go(4.3);
    for (let n = 0; n < 6 && a.b.s.gu === 0; n++) {
      yield* a.hop(6);
      yield* a.wait(4);
      if (a.me.on === 3) yield* a.hop(6.4);
      else yield* a.go(4.3);
    }
    yield* a.go(8.5);
    yield* a.go(18.4);
    yield* a.wait(8);
    yield* a.meet(26.5);
  },
};
/** ② 頭を借りて上へ。石に乗って、かわるがわる格子を開ける */
const s2: SecSolve = {
  *m(b) {
    const a = new Omo(b, 12);
    yield* a.be(1);
    yield* a.go(4.4);
    yield* a.idle(4.4, () => a.qh > 4.9);
    yield* a.go(11);
    yield* a.idle(11, () => a.tiny && a.sig('ue'));
    yield* a.wait(5);
    yield* a.go(28.6);
    yield* a.meet(34.5);
  },
  *z(b) {
    const a = new Omo(b, 12);
    yield* a.until(() => a.tiny && Math.abs(a.qx - 4.4) < 0.3 && Math.abs(a.mate.vx) < 0.1);
    yield* a.behind();
    yield* a.go(3);
    for (let n = 0; n < 20 && a.h < 4.9; n++) {
      yield* a.hop(4.4);
      yield* a.wait(4);
      if (a.me.on === 3) yield* a.hop(7);
      else yield* a.go(3);
    }
    yield* a.until(() => a.sig('shita'));
    yield* a.go(19);
    yield* a.be(1);
    yield* a.idle(19, () => a.qx > 23.6);
    yield* a.wait(5);
    yield* a.go(27.4);
    yield* a.until(() => a.h < 1 && a.me.on > 0);
    yield* a.meet(34.5);
  },
};
/** ③ 隊が来る間は でか が前。途切れたら、なみ・なみ で段を1つずつ */
const steps = (big: boolean) => function* (b: any) {
  const a = new Omo(b, 13);
  /** 次の隊が x へ着くまでのf */
  const gap = (x: number): number => {
    const q = a.ent('sz_tai');
    let g = 520 - q.tm + (34 - x) * 32;
    if (q.left > 0) g = Math.min(g, (34 - x) * 32);
    for (const e of b.s.e) if (e.t === 'sz_kabu' && !e.hurt && a.ex(e) > x - 1.6) g = Math.min(g, (a.ex(e) - x) * 32);
    return g;
  };
  for (const [x, top] of [[10.6, 2], [22.6, 4]]) {
    if (big) {
      yield* a.be(1);
      yield* a.idle(x, () => a.me.on > 0 && Math.abs(a.x - x) < 0.4 && gap(x) > 290);
      yield* a.until(() => a.me.size === 0);
    } else {
      yield* a.until(() => a.tiny);
      yield* a.behind();
      yield* a.idle(x - 2.2, () => Math.abs(a.x - x + 2.2) < 0.5 && gap(x) > 290 && Math.abs(a.qx - x) < 0.5);
      yield* a.be(0);
    }
    if (!big) yield* a.wait(12);
    yield* a.climb(x + 1.4, x + (big ? 5 : 3), top);
    yield* a.until(() => a.qh > top - 0.1 && a.mate.on > 0);
  }
  if (big) {
    yield* a.be(1);
    yield* a.go(33);
  } else {
    yield* a.until(() => a.tiny);
    yield* a.idle(29, () => a.qx > 31 && a.ents('sz_kabu').length === 0 && gap(20) > 0);
  }
  yield* a.meet(40.5);
};
const s3: SecSolve = { m: steps(true) as any, z: steps(false) as any };
/** ④ でか が割って落ち、底の兜を片づける。ちび は同じ穴を、矢をよけながら降りる */
const s4: SecSolve = {
  *m(b) {
    const a = new Omo(b, 39, 1);
    yield* a.be(1);
    for (const x of [10.5, 4.5, 8.5]) {
      const h = a.h;
      yield* a.go(x);
      yield* a.idle(x, () => a.h < h - 3 && a.me.on > 0);
    }
    for (let n = 0; n < 6 && b.s.e.some((e) => e.t === 'sz_kabu' && !e.hurt && e.sec === 3); n++) {
      yield* a.go(1.4);
      yield* a.go(11.6);
    }
    yield* a.idle(11.8, () => a.me.size === 0);
    yield* a.climb(13, 15, 2);
    yield* a.meet(24.5);
  },
  *z(b) {
    const a = new Omo(b, 39, 1);
    yield* a.idle(6, () => a.qh < 29);
    yield* a.wait(10);
    for (const [x, h] of [[10.5, 25], [4.5, 20]]) {
      yield* a.go(x);
      yield* a.idle(x, () => a.h < h + 0.1 && a.me.on > 0 && a.qh < h - 1);
    }
    yield* a.idle(8.5, () => a.h < 19);
    yield* a.idle(11.6, () => a.me.on > 0);
    // 矢が穴の下を通り過ぎた直後に降りて、右の横穴の具を取る
    yield* a.until(() => b.s.e.some((e) => e.t === 'arrow' && Math.abs(a.ey(e) - 13.5) < 1 && a.ex(e) > 8 && a.ex(e) < 11));
    yield* a.idle(9.2, () => a.h < 15.3);
    yield* a.idle(12.5, () => a.me.on > 0);
    yield* a.go(17.4);
    yield* a.go(11.4);
    // 底の兜がいなくなるまで、いちばん下の床で待つ
    // 矢が穴の前を通り過ぎた直後に降りる
    yield* a.idle(8.5, () => a.h < 11.2);
    yield* a.idle(11.6, () => a.me.on > 0);
    yield* a.until(() => b.s.e.some((e) => e.t === 'arrow' && Math.abs(a.ey(e) - 5.5) < 1 && a.ex(e) > 8 && a.ex(e) < 11));
    yield* a.idle(8.5, () => a.h < 7);
    yield* a.idle(11, () => a.me.on > 0 && !b.s.e.some((e) => e.t === 'sz_kabu' && !e.hurt && e.sec === 3));
    yield* a.wait(6);
    yield* a.idle(8.5, () => a.h < 0.1 && a.me.on > 0);
    yield* a.go(6);
    yield* a.be(0);
    yield* a.until(() => a.qh > 1.9 && a.qx > 14);
    yield* a.climb(13, 14.6, 2);
    yield* a.meet(24.5);
  },
};
/** ⑤ でか が岩を止め、ちび が天井裏から戸を開ける */
const s5: SecSolve = {
  *m(b) {
    const a = new Omo(b, 21);
    yield* a.be(1);
    yield* a.until(() => a.x > 20.8 || (a.ent('sz_oiwa').go > 0 && a.edge(-1) - a.ent('sz_oiwa').x / 32 + b.ox < 5), 'R');
    // 岩が目の前に来てから、ふんばる。力尽きる前に、いちど離してふんばり直す(離しても岩はしばらく動かない)
    yield* a.until(() => a.me.size === 0, () => (a.edge(-1) - a.ex(a.ent('sz_oiwa')) - 3 < 1.6 && a.z.br[b.i] < 250 ? 'B' : ''));
    yield* a.until(() => a.x > 26, 'R');
    yield* a.meet(40.5);
  },
  *z(b) {
    const a = new Omo(b, 21);
    yield* a.until(() => a.tiny);
    yield* a.wait(10);
    yield* a.ahead();
    yield* a.go(22);
    yield* a.leap(24, 25.4);
    yield* a.go(29.5);
    yield* a.hop(29.5);
    yield* a.wait(4);
    yield* a.until(() => a.h < 0.1 && a.me.on > 0, () => a.key(35.5));
    yield* a.go(35.5);
    yield* a.until(() => a.sig('ake5') && a.ent('door').o > 0.95);
    yield* a.wait(6);
    yield* a.be(0);
    yield* a.meet(40.5);
  },
};
export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5];
