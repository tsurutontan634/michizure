// 7章の自動操作の共通の動き(爆弾パスと神輿)
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { bombs } from '../../../plat/rules/ni-bomb.ts';
import { niOf } from '../../../plat/rules/ni.ts';
import type { Ent } from '../../../plat/state.ts';

export const has = (b: Bot, i: 0 | 1 = b.i): boolean => bombs(b.s).some((e) => e.held === i + 1);
export const mateHas = (b: Bot): boolean => has(b, (1 - b.i) as 0 | 1);
/** 相方が受け構えをしているか */
export const mateReady = (b: Bot): boolean => niOf(b.s)!.st[1 - b.i] > 4;
export const bomb = (b: Bot): Ent | undefined => bombs(b.s).find((e) => e.lit || e.held) ?? bombs(b.s)[0];
/** 導火線の残り */
export const fuse = (b: Bot): number => bomb(b)?.fuse ?? 999;
/** 爆弾を受けるまで、構え続ける(切れたら構え直す) */
export function* catchIt(b: Bot, timeout = 600): BotGen {
  for (let k = 0; k < timeout; k++) {
    if (has(b)) {
      yield 0;
      yield 0;
      return;
    }
    yield niOf(b.s)!.stC[b.i] > 0 ? 0 : word('B');
  }
  throw new Error(`受けられない 列${b.col.toFixed(1)}`);
}
/** 台の爆弾を取る */
export function* takeAt(b: Bot, c: number): BotGen {
  yield* b.go(c);
  yield* b.react();
  yield* catchIt(b, 60);
}
/** dir へ投げる。how: '' 横 'U' 高 'D' ころがし */
export function* toss(b: Bot, dir: 'L' | 'R', how: '' | 'U' | 'D' = ''): BotGen {
  while (niOf(b.s)!.gd[b.i] > 0) yield 0;
  yield* b.react();
  if (b.me.face !== (dir === 'R' ? 1 : -1)) yield word(dir);
  yield word('B', ...how);
  yield 0;
}
/** だるま岩が開くまで待つ */
export function* opened(b: Bot, n = 0): BotGen {
  yield* b.until(() => b.s.e.filter((e) => e.t === 'ni_daruma' && e.sec === b.sec)[n]?.ph === 3 && b.me.on !== 0, '', 600, '岩が開かない');
}
/** 相方が構えるのを待って投げる */
export function* pass(b: Bot, dir: 'L' | 'R', how: '' | 'U' | 'D' = ''): BotGen {
  yield* b.until(() => mateReady(b), '', 700, `相方が構えない(${b.col.toFixed(1)})`);
  yield* toss(b, dir, how);
}
/** 列 c(右)へ走る。相方が前をふさいでいたら跳び越える */
export function* ahead(b: Bot, c: number): BotGen {
  for (let k = 0; k < 600; k++) {
    if (b.col > c - 0.15) {
      // 空中で着いたら、降りるまで待つ
      if (b.ground) return;
      yield 0;
      continue;
    }
    const d = b.mateCol - b.col;
    const block = d > 0 && d < 1.7 && Math.abs(b.mateRow - b.row) < 1.2;
    yield word('R', ...(block && b.ground ? 'A' : !b.ground ? 'A' : ''));
  }
  throw new Error('追い越せない');
}

// ── 神輿 ──
export const miko = (b: Bot) => niOf(b.s)!.m!;
const FOOT = (h: { y: number; h: number }): number => h.y + h.h;
export interface March {
  /** 進む向き。1=右(標準) -1=左 */
  dir?: 1 | -1;
  /** 跳ぶ場所(床の端の列)。段の上りも、穴もここで跳ぶ */
  jump?: number[];
  /** 2人いっしょに跳ぶ場所。両方が縁に立ってから跳ぶ */
  sync?: number[];
  /** この列の間(像か自分が通る間)はしゃがむ [左,右] */
  duck?: [number, number][];
  /** 止まれる条件。真の間は進まない */
  stop?: () => boolean;
  /** その場で、2人いっしょに跳ぶ条件(カラス) */
  hop?: () => boolean;
  /** かけ声を自分から始める条件。省くと、腕が切れそうな時 */
  shout?: () => boolean;
  /** 真になったら終わり */
  end?: () => boolean;
}
/** 担いだまま列 c へ進む。低い側なら差し上げ、かけ声にも返事をする */
export function* march(b: Bot, c: number, o: March = {}): BotGen {
  const dir = o.dir ?? 1;
  let air = 0;
  let lag = 0;
  let low = 0;
  let done = 999;
  let late = 0;
  let hop = 0;
  // 反応の遅れ(0〜jit フレーム)を1回引く
  const slack = (): number => [...b.react()].length;
  let my = slack();
  for (let k = 0; k < 2400; k++) {
    const n = niOf(b.s)!;
    const m = n.m!;
    const me = b.me;
    const front = (m.l !== b.i) === dir > 0;
    const col = b.col * dir;
    const mate = b.mateCol * dir;
    const keys: string[] = [];
    if (!m.on) return;
    if ((o.end ? o.end() : col >= c * dir - 0.1) && b.ground) return;
    // 返事
    if (n.call.who === 1 - b.i) {
      if (++late > 6 + my) keys.push('C');
    } else {
      late = 0;
      const want = o.shout ? o.shout() : m.st[b.i] < 50 && m.st[b.i] > 0;
      if (n.call.who < 0 && n.call.cd === 0 && n.call.rest === 0 && want && me.on && k % 2) keys.push('C');
    }
    const lo = Math.min(b.col, b.mateCol);
    const hi = Math.max(b.col, b.mateCol);
    const duck = (o.duck ?? []).some(([x0, x1]) => hi > x0 - 0.9 && lo < x1 + 0.9);
    const gap = Math.abs(mate - col);
    let go = !o.stop?.();
    // 相方が遅れていたら待つ
    if (front && gap > 4.3 && b.mate.on) go = false;
    if (!front && gap < 3.7 && b.mate.on) go = false;
    const at = (o.jump ?? []).find((x) => col > x * dir - 0.45 && col < x * dir + 0.2);
    const sy = (o.sync ?? []).find((x) => col > x * dir - 0.5 && col < x * dir + 0.2);
    if (o.hop?.()) {
      go = false;
      hop = b.mate.on || hop > 14 ? hop + 1 : hop + 3;
      if (hop > 22 + my && b.ground && !air) {
        air = 16;
        hop = -30;
        my = slack();
      }
    } else if (sy !== undefined && done !== sy && b.ground) {
      const mine = front ? sy - 4 * dir : sy + 4 * dir;
      const ready = b.mate.on && Math.abs(b.mateCol - mine) < 0.55;
      go = col < sy * dir - 0.25;
      // 数え始めたら止めない。相方が先に跳んだら、すぐ追いかけて跳ぶ
      if ((ready || lag > 0) && !go) lag += !b.mate.on && lag < 14 ? 3 : 1;
      else lag = 0;
      if (lag > 20 + my) {
        done = sy;
        air = 30;
        lag = 0;
        my = slack();
        go = true;
      }
    } else if (at !== undefined && done !== at && b.ground && !o.stop?.()) {
      done = at;
      air = 26;
      go = true;
    }
    if (air > 0) {
      air--;
      keys.push('A');
      if (!o.hop?.() && hop >= 0) go = true;
    }
    if (hop < 0) hop++;
    if (duck && b.ground && !air) keys.push('D');
    // 自分が低ければ差し上げる
    if (me.on && b.mate.on && !duck && FOOT(me) - FOOT(b.mate) > 12) {
      if (++low > my * 1.5) keys.push('B');
    } else low = 0;
    if (go) keys.push(dir > 0 ? 'R' : 'L');
    yield word(...keys);
  }
  throw new Error(`進めない 列${b.col.toFixed(1)}`);
}
