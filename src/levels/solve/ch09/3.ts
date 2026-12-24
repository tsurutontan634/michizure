// 9-3 の自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import type { Ent } from '../../../plat/state.ts';
import type { Robo } from '../../../plat/rules/robo-core.ts';
import { cxOf, duo, punchAhead, walk } from './pilot.ts';
import { cartBot, climbBot, swapIf } from './pilot2.ts';

/** 次の封印の色と、いまの腕が違うか */
const wrong = (b: Bot, r: Robo): boolean => {
  const e = b.s.e.filter((q) => q.t === 'rwall' && q.k === 'fuin' && !q.gone && q.x > r.x).sort((x, y) => x.x - y.x)[0];
  return !!e && b.lv.ents[e.d].c === r.leg;
};
const tate = (b: Bot, r: Robo): string => {
  // 矢は、来る側へ盾。俵が近いときは足が跳ぶので、おろす
  if (!r.on || r.jp) return '';
  if (b.s.e.some((e) => e.t === 'rtawara' && e.st !== 9 && gapOf(e, r) > -30 && gapOf(e, r) < T * 3.5)) return '';
  const aim = b.s.e.find((e) => e.t === 'ryumi' && e.st === 0 && e.tm > (b.lv.ents[e.d]?.every ?? 120) - 40);
  if (aim) return aim.x > cxOf(r) ? 'RA' : 'LA';
  for (const e of b.s.e) {
    if (e.t !== 'rarrow' || e.gone || e.st === 1) continue;
    const d = e.vx < 0 ? e.x - r.x - r.w : r.x - e.x - e.w;
    if (d > -20 && d < 7 * T) return e.vx < 0 ? 'RA' : 'LA';
  }
  return '';
};
const gapOf = (e: Ent, r: Robo): number => (e.vx > 0 ? r.x - e.x - 40 : e.x - r.x - r.w);
const oni = (b: Bot, r: Robo) => b.s.e.filter((e) => e.t === 'roni' && e.st !== 9 && !e.gone).sort((x, y) => (x.c === r.leg ? 1 : 0) - (y.c === r.leg ? 1 : 0))[0];

export const SOLVE: SecSolve[] = [
  // 1 次の壁の色を見て、先に代わっておく
  duo(
    (b, r) => swapIf(b, r, wrong(b, r)) ?? walk(b, r),
    (b, r) => swapIf(b, r, wrong(b, r)) ?? (wrong(b, r) || b.s.f % 10 > 5 ? '' : punchAhead(b, r, ['rwall'])),
  ),
  cartBot(),
  cartBot(),
  // 4 樽を持って、着地で「ひざ」。門の前に置いて逃げる
  duo(
    (b, r) => {
      const t = b.s.e.find((e) => e.t === 'rmono' && e.k === 'taru' && !e.gone);
      const m = b.s.e.find((e) => e.t === 'rwall' && e.k === 'mon' && !e.gone);
      if (!m || !t) return m ? '' : walk(b, r);
      if (t.mv === 2 && r.held < 0) return cxOf(r) > m.x - T * 8 ? 'L' : '';
      if (r.held < 0) return t.x - r.x - r.w > 20 ? walk(b, r) : t.x + t.w < r.x - 20 ? 'L' : '';
      if (r.x + r.w > m.x - T * 1.9) return '';
      return walk(b, r);
    },
    (b, r) => {
      const t = b.s.e.find((e) => e.t === 'rmono' && e.k === 'taru' && !e.gone);
      const m = b.s.e.find((e) => e.t === 'rwall' && e.k === 'mon' && !e.gone);
      if (!t || !m) return '';
      if (r.held < 0) return t.st === 0 && t.mv !== 2 && Math.abs(t.x + t.w / 2 - cxOf(r)) < T * 2.6 && b.s.f % 6 < 3 ? 'B' : '';
      if (r.x + r.w > m.x - T * 2.2 && Math.abs(r.vx) < 0.1 && r.on) return 'B';
      return !r.on && r.vy > 4.5 ? 'D' : '';
    },
  ),
  // 5 俵は足が跳ぶ、矢と金棒は腕が盾。鬼は色の人が殴る
  duo(
    (b, r) => {
      if (b.s.e.some((e) => e.t === 'rwave' && e.sec === b.s.sec && e.fin)) return walk(b, r);
      const o = oni(b, r);
      const sw = swapIf(b, r, !!o && o.c === r.leg);
      if (sw !== null) return sw;
      if (r.sk) return '';
      const near = b.s.e.find((e) => e.t === 'rtawara' && e.st !== 9 && gapOf(e, r) > -20 && gapOf(e, r) < T * 5.5);
      if (near) {
        // その場で跳び越える
        const to = '';
        const rel = Math.max(1, Math.abs(near.vx - r.vx));
        return !r.on || r.jp || (gapOf(near, r) + 31) / rel > 14 + (29 - 58 / rel) / 2 || r.sh > 0 ? to : to + 'A';
      }
      const bomb = b.s.e.find((e) => e.t === 'rmono' && e.st === 1);
      if (bomb && Math.abs(bomb.tx - cxOf(r)) < 74) return bomb.tx > cxOf(r) ? 'L' : 'R';
      if (o) {
        const d = o.x + 32 - cxOf(r);
        return Math.abs(d) > T * 3.4 && o.st === 0 ? (d > 0 ? 'R' : 'L') : (d > 0) !== (r.face > 0) ? (d > 0 ? 'R' : 'L') : '';
      }
      const k = b.s.e.find((e) => e.t === 'rtako' && e.st !== 9);
      if (k) return Math.abs(k.x + 48 - cxOf(r)) > 40 ? (k.x + 48 > cxOf(r) ? 'R' : 'L') : '';
      const y = b.s.e.find((e) => e.t === 'ryumi' && e.st !== 9);
      if (y && y.x - r.x - r.w > T * 1.6) return 'R';
      return cxOf(r) < (b.ox + 9) * T ? 'R' : '';
    },
    (b, r) => {
      const o = oni(b, r);
      const sw = swapIf(b, r, !!o && o.c === r.leg);
      if (sw !== null) return sw;
      const s = tate(b, r);
      if (s) return s;
      const club = b.s.e.find((e) => e.t === 'roni' && e.st === 1 && e.tm > 30);
      if (club) return club.x + 32 > cxOf(r) ? 'RA' : 'LA';
      if (r.arms[0].ph) return '';
      if (o && o.c !== r.leg && Math.abs(o.x + 32 - cxOf(r)) < T * 4.6) return b.s.f % 4 < 2 ? (o.x + 32 > cxOf(r) ? 'RB' : 'LB') : '';
      const bomb = b.s.e.find((e) => e.t === 'rmono' && e.st === 1);
      const k = b.s.e.find((e) => e.t === 'rtako' && e.st !== 9);
      if (k && !bomb && Math.abs(k.x + 48 - cxOf(r)) < 70) return b.s.f % 4 < 2 ? 'UB' : '';
      return punchAhead(b, r, ['ryumi']);
    },
  ),
  climbBot(),
];
