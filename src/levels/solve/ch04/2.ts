// 4-2 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { Omo } from './lib.ts';

/** ① でか は歩くだけ。ちび は背中の後ろで、小さく跳んで穴を越える */
const s1: SecSolve = {
  *m(b) {
    const a = new Omo(b, 52, 1);
    yield* a.until(() => a.x > 26.9, () => (a.x > 18 && a.x < 18.6 && !(b.s.gu & 1) && b.s.f < 700 ? '' : a.x - a.qx < 3.4 || a.qx > 23 ? 'R' : ''), 4000);
    yield* a.idle(27.4, () => a.ent('door').o > 0.95);
    yield* a.wait(4);
    yield* a.idle(29, () => a.qx > 26);
    yield* a.meet(38.5);
  },
  *z(b) {
    const a = new Omo(b, 52, 1);
    yield* a.behind();
    for (const e of [10, 14, 18, 21, 25]) {
      const last = e === 25;
      // 穴の手前まで付いていき、でか が十分先へ行ったら、小さく跳ぶ
      const go = () => (last ? a.ent('door').o > 0.95 && a.qx > 27.8 : a.qx > e + 2.7);
      yield* a.until(() => go() && a.edge(1) > e - 0.35, () => a.key(Math.min(a.qx - 1.5, e - 0.45)));
      yield* a.hop(Math.min(e + 1.65, last ? 99 : 24.5), 8);
      if (e === 14) {
        // 背中のすぐ後ろで跳んで、具を取る
        yield* a.go(16.3);
        yield* a.hop(16.3, 11);
      }
    }
    yield* a.meet(38.5);
  },
};
/** ② 吹く間は でか の後ろ。やんだら、取って1つ越える */
const nagi = (big: boolean) => function* (b: Bot): BotGen {
  const a = new Omo(b, 52);
  const lit = () => a.ent('sz_kaze').lit > 0 || a.ent('sz_kaze').warn > 0;
  for (const [edge, x, top] of [[12, 15.5, 2], [18, 24.5, 2], [28, 31.5, 4]]) {
    if (big) {
      yield* a.until(() => a.mate.on > 0 && a.qh > a.h - 0.3);
      yield* a.be(1);
      yield* a.idle(edge - 1.6, () => a.ent('sz_kaze').lit > 0);
      yield* a.idle(edge - 1.6, () => !lit());
      yield* a.until(() => a.me.size === 0);
      yield* a.wait(3);
      yield* a.leap(edge, x + 0.9);
      if (a.h < top - 0.1) yield* a.climb(edge, x + 0.9, top);
    } else {
      yield* a.until(() => a.tiny && Math.abs(a.qx - edge + 1.6) < 0.4 && Math.abs(a.mate.vx) < 0.2);
      yield* a.behind();
      yield* a.idle(edge - 3.4, () => a.ent('sz_kaze').lit > 0);
      yield* a.idle(edge - 3.4, () => !lit());
      yield* a.be(0);
      yield* a.wait(4);
      yield* a.leap(edge, x - 1.2);
      if (a.h < top - 0.1) yield* a.climb(edge, x - 1.2, top);
    }
  }
  yield* a.meet(43.5);
};
const s2: SecSolve = { m: nagi(true), z: nagi(false) };
/** ③ ふいごで送る。渡った人が、残った人を送り返す */
const s3: SecSolve = {
  *m(b) {
    const a = new Omo(b, 48);
    yield* a.be(1);
    yield* a.go(3.5);
    yield* a.until(() => a.qx > 9 && a.mate.on > 0);
    yield* a.wait(15);
    yield* a.tap('A');
    yield* a.until(() => a.tiny && a.qx > 21);
    yield* a.go(9.6);
    yield* a.until(() => a.sig('fu'));
    yield* a.wait(2);
    yield* a.leap(10, 23);
    yield* a.meet(41.5);
  },
  *z(b) {
    const a = new Omo(b, 48);
    yield* a.until(() => a.tiny);
    yield* a.ahead();
    yield* a.go(9.5);
    yield* a.until(() => a.sig('fu'));
    yield* a.leap(10, 23);
    yield* a.go(29.5);
    yield* a.be(1);
    yield* a.go(29.5);
    yield* a.until(() => a.qx > 9 && a.mate.on > 0);
    const n = a.ent('saw');
    yield* a.wait(20);
    const y0 = { v: n.y };
    yield* a.until(() => {
      const d = n.y - y0.v;
      y0.v = n.y;
      return SAW(a.ey(n) + 0.9, d);
    });
    yield* a.tap('A');
    yield* a.until(() => a.qx > 21);
    yield* a.meet(41.5);
  },
};
/** ノコが、相方の通る高さから離れていく所か(d<0 なら昇っている) */
const SAW = (y: number, d: number) => d > 0 && y > 4 && y < 5;
/** ④⑤ 尺取り虫。石に乗る → 相方が追い越す → 相方が でか になる。path=[昇る先の高さ, 降りる列] をたどり、着くたびに石(列 st)に乗る */
const ido = (base: number, st0: number, path: [number, number, number][], gu: number) => function* (b: Bot): BotGen {
  const a = new Omo(b, base);
  /** 昇るのは、いつも自分の棚の側の壁ぎわ。出る前に、ノコが反対側にいる時を選ぶ */
  const clear = (x: number, top: number): boolean => {
    let ok = true;
    for (const e of a.ents('saw')) {
      const dx = a.ex(e);
      const v = (e.dir * 1.11) / 32;
      const up = a.ey(e) + 0.7 - (a.h + 0.35);
      if (up < 0 || up > top - a.h + 1.5) continue;
      // 昇り始めてから、ノコの高さを通り過ぎるまでの間じゅう、離れているか
      for (let f = 4 + ((up - 1.4) * 32) / 3.6; f < 20 + ((up + 1.3) * 32) / 3.3; f += 3) {
        let q = dx + v * f;
        if (q > 7.5) q = 15 - q;
        if (q < 4.9) q = 9.8 - q;
        if (Math.abs(q - x) < 1.1) ok = false;
      }
    }
    return ok;
  };
  if (st0 < 0) yield* a.until(() => a.tiny);
  let st = st0;
  for (const [to, land, next] of path) {
    if (st >= 0) {
      // いまの棚で石に乗り、相方が追い越すのを待つ
      yield* a.go(st);
      yield* a.be(1);
      yield* a.idle(st, () => a.me.size < 0 && a.mate.size > 0);
    }
    // 中央へ出るのは、その棚の風が吹いてから
    const left = a.x < 6;
    const edge = left ? 3.4 : 8.6;
    yield* a.go(edge);
    yield* a.until(() => b.s.e.some((e) => e.t === 'sz_kaze' && e.sec === b.sec && e.pow > 0.9 && a.h > a.ey(e) - 0.1 && a.h < a.ey(e) + 9));
    const by = left ? 4.4 : 7.6;
    yield* a.until(() => clear(by, to));
    yield* b.react();
    yield* a.until(() => !a.me.on && Math.abs(a.x - edge) > 0.6, () => a.key(by) + (a.me.air < 6 ? 'A' : ''), 60);
    // 最後のひと昇りは、棚を通り越して具まで
    if (gu && next < 0) yield* a.until(() => (b.s.gu & gu) > 0 || (a.me.vy > 0 && a.h > to + 1), () => a.key(a.h > to - 1 ? 6.4 : by), 400);
    yield* a.until(() => a.h > to - 0.05 && a.me.on > 0, () => a.key(a.h > to + 0.05 ? land : by));
    st = next;
  }
  if (st < 0) return;
  // 着いた先で石に乗り、相方を上げる
  yield* a.go(st);
  yield* a.be(1);
  yield* a.idle(st, () => a.qh > a.h - 0.1 && a.mate.on > 0);
};
const s4: SecSolve = {
  *m(b) {
    yield* ido(48, 1, [[12, 2.4, 1], [18, 9.6, -1]], 0)(b);
    yield* new Omo(b, 48).meet(15.5);
  },
  *z(b) {
    yield* ido(48, -1, [[6, 9.6, 11], [18, 9.6, 11]], 0)(b);
    yield* new Omo(b, 48).meet(15.5);
  },
};
const s4b: SecSolve = {
  *m(b) {
    const a = new Omo(b, 30);
    yield* ido(30, 1, [[12, 2.4, 1]], 0)(b);
    yield* a.until(() => a.me.size === 0);
    yield* a.leap(4, 9.6);
    yield* a.meet(14.5);
  },
  *z(b) {
    yield* ido(30, -1, [[6, 9.6, 11], [12, 9.6, -1]], 2)(b);
    yield* new Omo(b, 30).be(0);
    yield* new Omo(b, 30).meet(14.5);
  },
};
/** ⑤ でか が歩き、ちび が糸の角度で鈴と障害に合わせる */
const th = (a: Omo, t: number): string => {
  const k = a.z.kite;
  return !k ? '' : k.th < t - 1 ? 'U' : k.th > t + 1 ? 'D' : '';
};
const bells = (a: Omo) => a.ents('sz_suzu').sort((p, q) => p.x - q.x);
const s5: SecSolve = {
  *m(b) {
    const a = new Omo(b, 18);
    yield* a.be(1);
    yield* a.go(4);
    yield* a.until(() => Math.abs(a.qx - 5.4) < 0.3 && Math.abs(a.mate.vx) < 0.2);
    yield* a.wait(4, 'R');
    yield* a.until(() => !!a.z.kite, () => (a.z.car < 0 && b.s.f % 30 < 4 ? 'B' : ''));
    yield* a.go(9.5);
    yield* a.until(() => a.sig('s1'));
    // 具を取ってから、少し下がって糸を寝かせる
    yield* a.go(26.7);
    yield* a.idle(26.7, () => (b.s.gu & 4) > 0, '', 240);
    yield* a.go(23.6);
    yield* a.until(() => (a.z.kite?.th ?? 0) < 16);
    yield* a.go(37.6);
    yield* a.until(() => a.sig('s2'));
    yield* a.go(47.6);
    yield* a.idle(47.6, () => bells(a)[3].tm > 0);
    yield* a.go(49.9);
    yield* a.until(() => a.sig('s3') && bells(a).slice(2).every((e) => e.tm > 0));
    yield* a.go(58.9);
    yield* a.meet(59.5);
  },
  *z(b) {
    const a = new Omo(b, 18);
    yield* a.until(() => a.tiny);
    yield* a.ahead();
    yield* a.until(() => a.z.car >= 0, () => a.key(5.4));
    const bell = (n: number) => bells(a)[n].tm > 0;
    yield* a.until(() => a.qx > 58.4, () => {
      const m = a.qx;
      if (m < 14) return th(a, bell(0) ? 60 : 30);
      if (m < 21.6) return th(a, 60);
      if (m < 29) return th(a, b.s.gu & 4 ? 14 : 75);
      if (m < 43) return th(a, 59);
      if (m > 50.5 || (bell(2) && bell(3))) return th(a, 75);
      return th(a, m < 49 && !bell(3) ? 12 : bell(3) ? 68 : 12);
    });
    yield* a.tap('C');
    yield* a.meet(59.5);
  },
};
/** ⑥ 崖の先で糸を放す。鐘が鳴れば橋がかかる */
const s6: SecSolve = {
  *m(b) {
    const a = new Omo(b, 18);
    yield* a.go(1.4);
    yield* a.be(1);
    yield* a.until(() => a.qx - a.x > 1 && a.qx < 3.6 && Math.abs(a.mate.vx) < 0.2);
    yield* a.wait(4, 'R');
    yield* a.until(() => a.z.car >= 0, () => (b.s.f % 30 < 4 ? 'B' : ''));
    yield* a.until(() => !!a.z.kite, 'R');
    yield* a.go(5.1);
    const f = a.ent('sz_fusha');
    yield* a.until(() => (a.z.kite?.th ?? 0) > 47 && (a.z.kite?.len ?? 0) > 200 && f.tm % 90 === 70);
    yield* a.tap('B');
    yield* a.until(() => a.sig('kane') && a.ent('sz_hashi').o >= 1);
    yield* a.until(() => a.x > 25, 'R');
    yield* a.meet(28.5);
  },
  *z(b) {
    const a = new Omo(b, 18);
    yield* a.until(() => a.tiny);
    yield* a.ahead();
    yield* a.until(() => a.z.car >= 0, () => a.key(2.9));
    yield* a.until(() => a.sig('kane'), () => th(a, 50));
    yield* a.meet(28.5);
  },
};
export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s4b, s5, s6];
