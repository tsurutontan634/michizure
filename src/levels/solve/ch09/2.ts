// 9-2 の自動操作
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { footOwner } from '../../../plat/rules/robo-core.ts';
import type { Robo } from '../../../plat/rules/robo-core.ts';
import { backFoot, plateOf } from '../../../plat/rules/robo-step.ts';
import { steps } from './walk2.ts';

/** 木槌の下へ入ってよいか。抜けきるまで落ちてこないと分かるときだけ */
const hammer = (b: Bot, r: Robo): boolean => {
  for (const e of b.s.e) {
    if (e.t !== 'press') continue;
    const x = (e.x - r.x - r.w) / T; // 木槌の手前の端まで
    if (x > 1.2 || e.x + e.w < r.x + 14) continue;
    if (x > 0.2) return e.st === 0 && e.tm < 60; // 上がってすぐに入る
  }
  return true;
};
/** 鞠が前の足に寄ってきたら、後ろの足の人が蹴る */
const kick = (b: Bot, r: Robo): string | null => {
  const m = b.s.e.find((e) => e.t === 'rmari' && !e.gone && e.st === 0);
  const door = b.s.e.find((e) => e.t === 'rwall' && e.k === 'tobira' && !e.gone);
  if (!door) return null;
  if (!m) return Math.max(...r.st.f) - b.ox < 14 ? null : '';
  const front = (Math.max(r.st.f[0], r.st.f[1]) + 0.5) * T;
  const d = m.x + 8 - front;
  if (d > T * 7) return Math.max(...r.st.f) - b.ox < 14 ? null : '';
  if (r.st.mv >= 0 || footOwner(r, backFoot(r.st)) !== b.i) return '';
  return d < T * 2.1 + 2.4 * 6 ? 'B' : '';
};
/** 踏切板に両足がそろったら、2人とも A */
const leap = (b: Bot, r: Robo): string | null => {
  const s = b.s;
  if (r.st.kd === 6) return '';
  const p = plateOf({ s } as any, r);
  return p ? (r.st.pl[b.i] > 0 ? '' : 'A') : null;
};
const plates = steps(63, undefined, leap, 51);

export const SOLVE: SecSolve[] = [steps(42), steps(44), steps(48, hammer), steps(42, undefined, kick), plates];
