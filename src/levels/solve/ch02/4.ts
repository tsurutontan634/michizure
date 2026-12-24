// 2-4 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { Nawa } from './lib.ts';

const both = (f: (b: Bot) => BotGen): SecSolve => ({ m: f, z: f });
const foes = (b: Bot): Ent[] => b.s.e.filter((e) => e.sec === b.sec && (e.t === 'inoshishi' || e.t === 'karasu') && e.ph !== 4);
const uri = (e: Ent): boolean => e.t === 'inoshishi' && e.w < 40;

/** 穴に分かれて入り、縄が張るまで外へ寄る。L=左の穴の左端の列。右の人は、左の穴を跳び越す */
function* dive(a: Nawa, L: number, right: boolean): BotGen {
  const to = right ? L + 6.8 : L + 1.2;
  const out = right ? 'R' : 'L';
  const hop = (p: number): boolean => p - a.edge(1) > -0.3 && p - a.edge(1) < 0.7;
  if (right && a.x < L + 2.4) yield* a.until(() => a.x > L + 3 && a.me.on > 0, () => 'R' + (hop(L) || !a.me.on || a.h < -0.4 ? 'A' : ''), 300);
  yield* a.until(() => a.h < -0.9 && a.me.on > 0, () => (a.x > to + 0.15 ? 'L' : a.x < to - 0.15 ? 'R' : ''), 200);
  // 相方がまだなら、ふんばって待つ。そろったら、2人で外へ寄って張る
  yield* a.until(() => a.qh < -0.9 && a.mate.on > 0, 'B', 200);
  yield* a.b.react('B');
  yield* a.until(() => a.tight, out, 60);
}
/** 穴から出て、列 x へ */
function* out(a: Nawa, x: number): BotGen {
  for (let n = 0; n < 200 && Math.abs(a.x - x) > 0.4; n++) {
    const low = a.h < -0.5;
    yield* a.k((a.x < x ? 'R' : 'L') + (low && (a.me.on || a.me.vy < 0) ? 'A' : ''));
  }
}

const s1 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(10);
  const R = a.x > a.qx;
  yield* dive(a, 12, R);
  // 猪が6タイルまで来たら張る。うり坊が通る間はゆるめる
  let hold = false;
  yield* a.until(() => b.sig(103) >= 2, () => {
    const near = foes(b).filter((e) => e.ph === 2 && b.entCol(e) < 25 && b.entCol(e) > 11);
    hold = near.some((e) => !uri(e)) && !near.some(uri);
    return hold ? 'B' : '';
  }, 2500);
  yield* a.wait(8);
  yield* a.until(() => a.x > 21, () => 'R' + (a.h < -0.5 && (a.me.on || a.me.vy < 0) ? 'A' : ''), 400);
  // うり坊の穴(開いている)を跳び越す
  yield* a.leap(1, 25, 12);
  yield* a.until(() => a.x > 28, () => 'R' + (a.h < -0.5 && (a.me.on || a.me.vy < 0) ? 'A' : ''), 300);
  yield* a.meet(43.5);
});

const s2 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const R = a.x > a.qx;
  if (R) yield* a.go(15.7);
  else yield* a.go(11.3);
  yield* a.until(() => Math.abs(a.qx - (R ? 11.3 : 15.7)) < 0.6, '', 300);
  for (let t = 0; t < 6 && a.h < 1.9; t++) { yield* a.hop(R ? 15.7 : 11.3); yield* a.wait(4); }
  for (let t = 0; t < 6 && a.h < 3.9; t++) { yield* a.hop(R ? 14.5 : 12.5); yield* a.wait(4); }
  const e = b.s.e.find((q) => q.t === 'daikon')!;
  yield* a.until(() => a.qh > 3.9 && a.mate.on > 0, 'B', 500);
  for (let t = 0; t < 12 && !e.ph; t++) {
    // うんとこ……しょ、で引く
    // (声のかけ合いの代わりに、同じ拍で引く)
    yield* a.until(() => b.s.f % 90 === 0, 'B', 90);
    yield* b.react('B');
    if (e.ph) break;
    yield* b.hold('BC', 3);
    yield* b.hold('B', 40);
  }
  yield* a.until(() => b.sig(201) > 0, '', 300);
  yield* a.go(R ? 19.5 : 18, '', 300);
  yield* a.until(() => false, () => (a.x < 27.6 + (R ? 1.2 : 0) ? 'R' : ''), 200);
  yield* a.meet(28.5);
});

const s3 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const up = a.x > a.qx;
  const G = [15, 27, 39, 51];
  if (up) {
    yield* a.go(4.6);
    yield* a.hop(5, 40);
    yield* a.wait(4);
    yield* a.hop(7.2, 40);
  } else {
    yield* a.go(3.6);
    yield* a.until(() => a.qh > 3.9 && a.mate.on > 0, 'B', 400);
    yield* a.go(6.5);
  }
  // 縦に張ったまま走る。穴ととげは跳び、先へ行きすぎたら待つ
  const gaps = up ? [[20, 22], [31, 34], [44, 46]] : [[24, 25], [35, 37], [42, 44]];
  let air = 0;
  yield* a.until(() => a.x > 53, () => {
    const lead = a.x - a.qx;
    const g = gaps.find(([p]) => p - a.edge(1) > -0.05 && p - a.edge(1) < 0.55);
    if (a.me.on && g && lead < 2.4) { air = 26; }
    if (air > 0) { air--; return 'RA'; }
    if (!a.me.on) return 'R';
    const door = G.findIndex((x) => x > a.x);
    const shut = door >= 0 && G[door] - a.x < 1.3 && b.sig(up ? 301 + door : 312 + door * 10) === 0;
    if (lead > (up ? 2.7 : 0.9) || shut || (g && lead >= 2.4)) return a.dangling ? 'B' : '';
    return 'R';
  }, 2400);
  yield* a.meet(57.5);
});

const s4 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const R = a.x > a.qx;
  const crow = () => foes(b).find((e) => e.t === 'karasu' && (e.ph === 1 || e.ph === 2));
  const boar = () => foes(b).find((e) => e.t === 'inoshishi' && (e.ph === 1 || e.ph === 2));
  for (let n = 0; n < 4000 && !b.sig(413); n++) {
    const c = crow();
    if (c) {
      if (R) {
        // 輪へ跳んでつかむ
        for (let t = 0; t < 5 && a.me.grab !== 3 && crow(); t++) {
          yield* out(a, 14.5);
          yield* a.go(14.5, '', 40);
          yield* a.hop(14.5, 40, 'B');
          yield* a.until(() => a.me.on > 0 || a.me.grab === 3, 'B', 60);
        }
        yield* a.until(() => !crow() || a.me.grab !== 3, 'B', 500);
      } else {
        yield* out(a, 9.2);
        yield* a.until(() => a.mate.grab === 3 || !crow(), '', 300);
        yield* a.until(() => !crow(), () => (a.slack > 5 && a.x > 7 ? 'L' : a.slack > 5 ? 'BC' : 'B'), 500);
      }
      yield* a.wait(6);
    } else if (boar()) {
      yield* a.until(() => a.me.on > 0, '', 60);
      yield* dive(a, 10, R);
      yield* a.until(() => !boar(), () => { const e = boar(); return e && e.ph === 2 && b.entCol(e) < 23 ? 'B' : ''; }, 600);
      yield* a.wait(6);
    } else yield* a.k();
  }
  yield* a.until(() => a.me.on > 0, '', 60);
  yield* a.until(() => a.x > 19.5, () => 'R' + (a.h < -0.5 && (a.me.on || a.me.vy < 0) ? 'A' : ''), 400);
  yield* a.meet(45.5);
});

const s5 = both(function* (b) {
  const a = new Nawa(b, 11);
  yield* a.wait(8);
  const R = a.x > a.qx;
  const big = () => b.s.e.find((e) => e.t === 'inoshishi' && e.sec === b.sec)!;
  const cliffs = [[24, 26], [30, 32], [42, 45], [50, 52], [56, 58], [69, 72], [76, 78], [82, 84]];
  for (let k = 0; k < 3; k++) {
    const L0 = [24, 50, 76][k];
    const to = R ? L0 + 7.5 : L0 + 0.5;
    // 走る。右へ行く人は手前の穴を跳び越す
    yield* a.until(() => a.x > to - 2.2, () => {
      const g = cliffs.find(([p]) => p - a.edge(1) > -0.3 && p - a.edge(1) < 0.7);
      return 'R' + (g || !a.me.on || a.h < -0.4 ? 'A' : '');
    }, 700);
    yield* a.until(() => a.me.on > 0, 'R', 60);
    yield* dive(a, L0, R);
    yield* a.until(() => big().hits > k, () => (big().ph === 2 && b.entCol(big()) > L0 - 6 ? 'B' : ''), 900);
    yield* a.wait(6);
    if (k === 2) break;
    yield* a.until(() => a.x > L0 + 8.4, () => 'R' + (a.h < -0.4 && (a.me.on || a.me.vy < 0) ? 'A' : a.x > L0 + 4.5 && a.x < L0 + 9 && a.h > -0.2 && a.edge(1) > L0 + 5.4 ? 'A' : ''), 300);
  }
  yield* a.until(() => b.sig(520) > 0, '', 900);
  yield* a.until(() => a.x > 85, () => 'R' + (a.edge(1) > 81.4 || a.h < -0.4 ? 'A' : ''), 300);
  yield* a.go(R ? 114.9 : 114.1, '', 700);
  yield* a.until(() => false, '', 200);
});

export const SOLVE: SecSolve[] = [s1, s2, s3, s4, s5];
