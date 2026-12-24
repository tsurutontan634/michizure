// 9章の自動操作の道具。足役と腕役の「うまい人の動き」を、今の盤面だけを見て決める。
// 役が途中で入れ替わっても、そのとき持っている役の動きをする。反応の遅れは、押し替えごとに乱数で足す。
import { word } from '../../../core/pad.ts';
import { T } from '../../../plat/consts.ts';
import { isSolidCode, tileAt } from '../../../plat/level.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { BotStuck } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { armOf, cxOf, footOf } from '../../../plat/rules/robo-core.ts';
import type { Robo } from '../../../plat/rules/robo-core.ts';

export type Think = (b: Bot, r: Robo) => string;
/** think が返すキーを、人らしい遅れをつけて押す */
export function* fly(b: Bot, think: Think, max = 7200): BotGen {
  const q: { at: number; k: string }[] = [];
  let want = '';
  let cur = '';
  for (let f = 0; f < max; f++) {
    const w = think(b, b.s.x.robo as Robo);
    if (w !== want) {
      want = w;
      const d = b.jit ? Math.floor((b as any).rnd() * (b.jit + 1)) : 0;
      q.push({ at: Math.max(f + d, q.length ? q[q.length - 1].at + 1 : 0), k: w });
    }
    while (q.length && q[0].at <= f) {
      cur = q.shift()!.k;
      if (q.length && q[0].at <= f) break;
    }
    yield word(...cur);
  }
  throw new BotStuck(`${max} フレームたっても終わらない 列 ${b.col.toFixed(1)}`);
}
export const duo = (legs: Think, arms: Think): SecSolve => {
  const go = (b: Bot): BotGen => fly(b, (q, r) => (r.leg === q.i ? legs(q, r) : arms(q, r)));
  return { m: go, z: go };
};

const solidAt = (b: Bot, c: number, row: number): boolean => {
  if (isSolidCode(tileAt(b.lv, c, row))) return true;
  return b.s.e.some((e) => e.t === 'rhibi' && !e.gone && Math.round(e.x / T) === c && Math.round(e.y / T) === row);
};
/** 前にある、まだ壊れていない壁や門 */
export function wallAhead(b: Bot, r: Robo, tiles: number): Ent | null {
  const f = r.x + r.w;
  let best: Ent | null = null;
  for (const e of b.s.e) if (e.solid === 1 && !e.gone && e.t !== 'rhibi' && e.x + e.w > f && e.x - f < tiles * T && e.y < footOf(r) - 8 && e.y + e.h > r.y && (!best || e.x < best.x)) best = e;
  return best;
}
/** 前の穴の始まり(px)。なければ null */
export function holeAhead(b: Bot, r: Robo, tiles = 4): number | null {
  const row = Math.round(footOf(r) / T);
  const c0 = Math.floor(cxOf(r) / T);
  for (let c = c0; c < Math.floor((r.x + r.w) / T) + tiles; c++) {
    let open = true;
    for (let y = row; y < row + 4; y++) if (solidAt(b, c, y)) open = false;
    if (open) return c * T;
  }
  return null;
}
export function stepAhead(b: Bot, r: Robo): boolean {
  const row = Math.round(footOf(r) / T);
  const c = Math.floor((r.x + r.w + 30) / T);
  return solidAt(b, c, row - 1);
}
/** 足: 右へ進む。壁の前で止まり、穴と段は跳ぶ。盾が出ていたら跳ばずに待つ */
export function walk(b: Bot, r: Robo, gap = 1.7): string {
  if (!r.on) return 'R';
  const h = holeAhead(b, r);
  const f = r.x + r.w;
  if (h !== null && f >= h + 26 && f < h + 90) {
    if (r.sh > 0) return '';
    if (f >= h + 44) return r.jp ? 'R' : 'RA';
    return 'R';
  }
  if (r.cling > 0 && r.skCd === 0 && !r.sk) return 'B';
  if (stepAhead(b, r)) return r.sh > 0 ? '' : r.jp || b.s.f % 40 > 33 ? 'R' : 'RA'; // 交代の停止中に押した A は効かないので、押し直す
  if (wallAhead(b, r, gap)) return '';
  return 'R';
}
/** 腕: 前に殴れる物があれば殴る */
export function punchAhead(b: Bot, r: Robo, ts: string[], tiles = 2.7): string {
  const f = r.x + r.w;
  if (r.arms[0].ph !== 0) return '';
  for (const e of b.s.e) if (ts.includes(e.t) && !e.gone && e.st !== 9 && e.st !== 1 && !(e.t === 'rkane' && (e.on || e.y < r.y - 20)) && e.x + e.w > f - 10 && e.x - f < tiles * T && e.y < footOf(r) - 24 && e.y + e.h > r.y + 10) return 'B';
  return '';
}
/** 腕: 矢が近ければ、その側へ盾 */
export function shieldArrows(b: Bot, r: Robo, tiles = 7): string {
  if (!r.on || r.jp) return ''; // 宙で出すと、着地まで足が効かない
  for (const e of b.s.e) {
    if (e.t !== 'rarrow' || e.gone || e.st === 1) continue;
    const d = e.vx < 0 ? e.x - (r.x + r.w) : r.x - e.x - e.w;
    if (d > -20 && d < tiles * T) return e.vx < 0 ? 'RA' : 'LA';
  }
  return '';
}
export { armOf, cxOf, footOf };
