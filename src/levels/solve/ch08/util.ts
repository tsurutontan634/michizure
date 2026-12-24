// 8章の自動操作で何度も使う動き
import { T } from '../../../plat/consts.ts';
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { portalOf } from '../../../plat/rules/portal.ts';
import type { Face, Hole } from '../../../plat/rules/portal.ts';
import { word } from '../../../core/pad.ts';

/** 自分の穴、相方の穴 */
export const mine = (b: Bot): Hole | null => here(b, portalOf(b.s).h[b.i]);
export const yours = (b: Bot): Hole | null => here(b, portalOf(b.s).h[1 - b.i]);
/** 前の区画に残っている穴は、無い物として扱う */
function here(b: Bot, h: Hole | null): Hole | null {
  return h && (h.k === 'l' || h.k === 'r' ? h.p : h.c) / T - b.ox > -0.5 ? h : null;
}
/** 穴の中心の列(床と天井の穴) */
export const holeCol = (b: Bot, h: Hole): number => h.c / T - b.ox;
/** 通った回数 */
export const passed = (b: Bot, i: 0 | 1 = b.i): number => b.s.st.kuguri[i];

/** 向き dirs(例 'UR')へ撃って、口の向き k に自分の穴が開くまで待つ。開かなければ撃ち直す */
export function* shot(b: Bot, dirs: string, k: Face): BotGen {
  for (let n = 0; n < 6; n++) {
    const was = mine(b);
    yield* b.until(() => portalOf(b.s).cd[b.i] === 0 && !portalOf(b.s).b[b.i], '', 60, 'cd');
    yield* b.tap('C', dirs);
    yield* b.until(() => !portalOf(b.s).b[b.i], '', 60, 'shot');
    const h = mine(b);
    if (h && h !== was && h.k === k && h.t < 40) return;
  }
  yield* b.until(() => false, '', 1, `${dirs} へ撃っても ${k} に開かない`);
}
/** 列 c へ落ちていくための左右のキー */
export function steer(b: Bot, c: number, ahead = 4): string {
  const d = (c - b.col) * T - b.me.vx * ahead;
  return Math.abs(d) < 5 ? '' : d > 0 ? 'R' : 'L';
}
/** 相方の穴が床に開くまで列 c へ流れながら落ちる。開いたらその上へ。袖は sode フレーム後から(負なら使わない)。通り抜けたら終わり */
export function* dive(b: Bot, c: number, o: { sode?: number; close?: boolean; jump?: string; hold?: number; timeout?: number } = {}): BotGen {
  const n0 = passed(b);
  const sode = o.sode ?? 20;
  for (let t = 0; t < (o.timeout ?? 400); t++) {
    if (passed(b) > n0) return;
    const h = yours(b);
    const on = !!h && h.k === 'f';
    const key = t < 10 && o.jump ? o.jump : steer(b, on ? holeCol(b, h!) : c);
    const B = sode >= 0 && t >= sode && !(o.close && on && mine(b));
    yield word(...key, ...(o.jump && t < (o.hold ?? 14) ? 'A' : ''), ...(B ? 'B' : ''));
  }
  yield* b.until(() => false, '', 1, '穴を通れない');
}
/** 相方を跳びこえて列 c へ */
export function* koeru(b: Bot, c: number): BotGen {
  for (let n = 0; n < 6 && Math.abs(b.col - c) > 0.35; n++) {
    const d = c > b.col;
    if (d !== b.mateCol > b.col || Math.abs(b.mateCol - b.col) > 2.4 || b.mate.on === 0) yield* b.hold(d ? 'R' : 'L', 6);
    else yield* b.jumpTo(c);
  }
  yield* b.go(c, { tol: 0.2 });
}
/** 列 c へ走る。前にいる相方と、床に開いた穴は跳びこえる */
export function* iku(b: Bot, c: number, tol = 0.25): BotGen {
  for (let t = 0; t < 900; t++) {
    const d = c - b.col;
    if (Math.abs(d) < 1.2 && b.ground) {
      const near = Math.abs(b.mateCol - c) < 1 && Math.abs(b.mateRow - b.row) < 0.5 && (b.mateCol - b.col) * d > 0;
      if (!near) break;
    }
    const s = d > 0 ? 1 : -1;
    const ahead = (x: number): boolean => (x - b.col) * s > 0 && (x - b.col) * s < 1.7;
    const hs = portalOf(b.s).h.some((h) => h && h.k === 'f' && Math.abs(h.p / T - b.oy - b.row) < 0.3 && ahead(holeCol(b, h)));
    const dr = b.s.e.some((e) => e.t === 'po_daruma' && !e.st && Math.abs(b.entRow(e) - b.row) < 2 && (b.entCol(e) - b.col) * s > 0 && (b.entCol(e) - b.col) * s < 2.4);
    if (b.ground && (hs || dr || (ahead(b.mateCol) && b.mate.on !== 0 && Math.abs(b.mateRow - b.row) < 0.5))) yield* b.hold(s > 0 ? 'RA' : 'LA', 26);
    else yield* b.hold(s > 0 ? 'R' : 'L', 1);
  }
  yield* b.go(c, { tol, timeout: 300 });
}
