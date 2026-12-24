// 3-3 の自動操作。役で書く。相方にしか見えない物は、相方が声で教えてくれるものとして読む
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { safeMats, zureAt } from '../../../plat/ents/see2.ts';
import { dash, leap, past, roles } from './1.ts';

// ① 本物どっち。先頭が跳び、後ろは1枚あけてついて行く
function* s1(b: Bot, first: boolean): BotGen {
  if (!first) yield* past(b, 5);
  yield* b.go(3.2);
  for (let j = 0; j <= 5; j++) {
    // 前の人が次の板へ行くまで待つ
    if (!first) yield* b.until(() => b.mateCol > 6.2 + 4 * j + (j < 5 ? 2.5 : 0) && b.mate.on !== 0, '', 600, `①${j}`);
    yield* leap(b, 3.1 + 4 * j, j < 5 ? 7 + 4 * j : 27.4);
    yield* b.wait(6);
  }
  yield* b.go(first ? 32.3 : 31.2);
}

/** 列 c へ。相方が道をふさいでいたら、jumper の方が頭の上を跳び越す */
export function* cross(b: Bot, c: number, jumper: boolean, tol = 0.2): BotGen {
  let stuck = 0;
  for (let k = 0; k < 500; k++) {
    const d = c - b.col;
    if (Math.abs(d) < tol && Math.abs(b.me.vx) < 0.6 && b.me.on) return;
    const m = b.mateCol - b.col;
    if (jumper && b.me.on && m * d > 0 && Math.abs(m) < 1.3 && Math.abs(d) > Math.abs(m) - 0.3) {
      yield* b.wait(2);
      yield* b.jumpTo(Math.abs(d) > Math.abs(m) + 1 ? c : b.mateCol + Math.sign(d) * 1.1);
      continue;
    }
    stuck = m * d > 0 && Math.abs(m) < 0.95 ? stuck + 1 : 0;
    if (jumper && stuck > 12 && b.me.on) {
      stuck = 0;
      yield* b.wait(2);
      yield* b.jumpTo(b.mateCol + Math.sign(d) * 1.3);
      continue;
    }
    const v = b.me.vx / 32;
    yield* b.hold(Math.abs(d) > v * Math.sign(d) * 5 + tol * 0.5 ? (d > 0 ? 'R' : 'L') : '', 1);
  }
}

// ② 色畳。乗ってよい畳のうち、いちばん近い所へ。2人が同じ畳なら左右に寄る
const mat = (b: Bot): Ent => b.ent('tatami');
function* s2(b: Bot, role: 0 | 1): BotGen {
  yield* b.go(role ? 10 : 12);
  yield* b.until(() => mat(b).st === 1 || mat(b).st === 4, '', 600, '畳');
  while (mat(b).st !== 3) {
    yield* b.until(() => mat(b).st === 1, '', 200, 'お題');
    yield* b.wait(60); // 見て、言って、聞く
    yield* b.react();
    const q = safeMats(mat(b), role).map((i) => 4 + 3 * i + 1.5).sort((x, y) => Math.abs(x - b.col) - Math.abs(y - b.col))[0];
    // 着いた後も、相方に押し出されたら戻る
    const side = (): number => q + (b.col > b.mateCol ? 0.55 : -0.55);
    while (mat(b).st === 1) {
      if (Math.abs(side() - b.col) > 0.25) yield* cross(b, side(), role === 1);
      else yield* b.wait(1);
    }
    yield* b.until(() => mat(b).st !== 2, '', 200, '戻る');
  }
  yield* b.go(b.col > b.mateCol ? 28.2 : 27.2);
}

// ③ ズレてる床。a 秒後に、床の左端がどこにあるか(相方が「まだ……今!」と言う)
const zu = (b: Bot, n: number): Ent => b.s.e.filter((e) => e.t === 'zure').sort((p, q) => p.bx - q.bx)[n];
const left = (b: Bot, n: number, dt: number): number => (zu(b, n).bx + zureAt(b.lv.ents[zu(b, n).d] as any, zu(b, n).t0 + dt)[0]) / 32 - b.ox;
/** 今乗っている床の上で、床に対して列 c へ寄る */
function* stay(b: Bot, n: number, c: number, cond: () => boolean): BotGen {
  for (let k = 0; k < 900; k++) {
    if (cond()) return;
    const d = left(b, n, 0) + c - b.col;
    yield* b.hold(d > 0.18 ? 'R' : d < -0.18 ? 'L' : '', 1);
  }
  throw new Error(`床${n}で待ちすぎ`);
}
/** 床 n へ跳ぶ。動く床を目で追いながら空中で合わせる */
function* onto(b: Bot, n: number, c: number): BotGen {
  let air = false;
  for (let k = 0; k < 200; k++) {
    if (b.me.on) {
      if (air) return;
    } else air = true;
    const d = left(b, n, 8) + c - b.col - b.me.vx * 0.12;
    yield* b.hold((k < 24 ? 'A' : '') + (d > 0.15 ? 'R' : d < -0.15 ? 'L' : ''), 1);
  }
}
function* s3(b: Bot, first: boolean): BotGen {
  const o = first ? 0.6 : -0.6;
  yield* b.go(first ? 5.4 : 4);
  yield* b.until(() => left(b, 0, 20) < 9.8 && left(b, 0, 40) < 9.8, '', 900, '床1');
  if (!first) yield* b.until(() => b.col > 5, 'R', 60);
  yield* onto(b, 0, 1.5 + o);
  yield* stay(b, 0, 1.5 + o, () => left(b, 0, 0) > 13.2 && left(b, 0, 12) >= 13.2);
  if (!first) yield* b.until(() => b.col > left(b, 0, 0) + 2.3, 'R', 60);
  yield* b.jumpTo(20 + o * 0.93);
  yield* b.go(20 + o * 0.93);
  const on = (dt: number): boolean => zureAt(b.lv.ents[zu(b, 1).d] as any, zu(b, 1).t0 + dt)[1] === 1;
  yield* b.until(() => !on(0) && on(24), '', 400, '床2');
  yield* leap(b, 20.3, 25.5 + o);
  if (!first) yield* b.until(() => b.mateCol > 27, '', 60);
  yield* leap(b, 26.2, 30 + o * 0.93);
  yield* b.go(30 + o * 0.93);
  yield* b.until(() => left(b, 2, 14) < 33.6 && left(b, 2, 40) < 33.6, '', 900, '床3');
  yield* onto(b, 2, 1.5 + o);
  yield* stay(b, 2, 1.5 + o, () => left(b, 2, 0) > 36.3 && left(b, 2, 10) > 36.3);
  if (!first) yield* b.until(() => b.col > left(b, 2, 0) + 2.4, 'R', 60);
  yield* onto(b, 3, 1.5 + o);
  yield* stay(b, 3, 1.5 + o, () => left(b, 3, 0) > 45.2 && left(b, 3, 10) > 45.2);
  if (!first) yield* b.until(() => b.col > left(b, 3, 0) + 2.2, 'R', 60);
  yield* b.jumpTo(52.6 + o);
  yield* b.go(first ? 58.2 : 57.2);
}

// ④ だるまさんが見てる。自分を見張る目が開く前に止まり、閉じてから動く
function* s4(b: Bot, first: boolean): BotGen {
  const eye = () => b.s.e.find((e) => e.t === 'miharu' && (b.lv.ents[e.d].who ^ b.s.swap) === b.i)!;
  /** 全開まで n フレーム以上あるか */
  const free = (n: number): boolean => eye().st === 0 || (eye().st === 1 && eye().tm > n);
  /** 半開きのうちは進み、開く前に足を止める。閉じたら、声を聞いてまた歩く */
  const walk = function* (c: number, slow = 14): BotGen {
    for (let k = 0; k < 1500 && Math.abs(c - b.col) > 0.3; k++) {
      if (free(slow)) yield* b.hold(b.col < c ? 'R' : 'L', 1);
      else {
        yield* b.until(() => eye().st === 0, '', 300, '目');
        yield* b.react();
      }
    }
  };
  /** n フレームかかる所へ出る前に、閉じた直後を待つ */
  const calm = function* (n: number): BotGen {
    yield* b.until(() => eye().st === 0 && eye().tm + 90 > n, '', 900, '閉じるのを待つ');
    yield* b.react();
  };
  yield* walk(first ? 9 : 7.6);
  if (!first) yield* b.until(() => b.mateCol > 12.5, '', 900);
  if (!free(75)) yield* calm(90);
  yield* dash(b, 9.2, 14);
  yield* walk(first ? 15.2 : 13.8);
  if (!first) yield* b.until(() => b.mateCol > 24, '', 900);
  yield* calm(165);
  yield* dash(b, 20.2, 24.8);
  yield* walk(first ? 27.2 : 26);
  if (!first) yield* b.until(() => b.mateCol > 33.5, '', 900);
  yield* calm(110);
  yield* walk(first ? 42.2 : 41.2, 30);
}

// ⑤ ダメ出し三択
function* s5(b: Bot, first: boolean): BotGen {
  const e = () => b.ent('dame');
  yield* b.wait(10);
  yield* b.go(first ? 8 : 7);
  for (let r = 0; r < 5; r++) {
    yield* b.until(() => e().st === 1 && e().r === r, '', 600, `段${r}`);
    yield* b.wait(60);
    yield* b.react();
    yield* b.go(6 + e().ok * 6 + (first ? 3.8 : 2.2), { tol: 0.3 });
    yield* b.until(() => e().r > r, '', 400, '落ちる');
  }
  yield* b.wait(10);
  yield* b.until(() => b.ground, '', 200);
  yield* b.go(first ? 26.9 : 25.9);
}

/** 役でなく、並びで分ける。右にいる人が先頭 */
const line = (f: (b: Bot, first: boolean) => BotGen): SecSolve => {
  const g = function* (b: Bot): BotGen {
    yield* b.wait(1);
    yield* f(b, b.col > b.mateCol);
  };
  return { m: g, z: g };
};
export const SOLVE: SecSolve[] = [line(s1), roles((b) => s2(b, 0), (b) => s2(b, 1)), line(s3), line(s4), line(s5)];
