// 見本と自動操作の「目」。画面に見えている物だけから、寄りたい所を決める。盤面の先は覗かない
import { clamp } from '../../core/dmath.ts';
import { GATES, ISLES, SIGN, course, logX, span } from './course.ts';
import type { Kawa } from './sim.ts';

/** 舟から画面の上の端まで(タイル) */
export const AHEAD = 12;
export interface Seen {
  /** よける物 [何タイル先か, x, 半分の幅] */
  bad: [number, number, number][];
  peach: [number, number][];
  /** 次の島まで(タイル)。なければ -1 */
  isle: number;
  /** 自分の側の立て札。0〜2、見えなければ -1 */
  sign: number;
  /** 何番目の分かれ道か */
  fork: number;
  gate: number;
}
/** who の画面に、いま見えている物。洞窟では自分の側だけ */
export function see(s: Kawa, who: 0 | 1): Seen {
  const o = course(s.id);
  const dark = s.y > 194 && s.y < 247;
  const seen = (y: number, x: number, m: number): boolean => y > s.y - 2 && y < s.y + AHEAD && (!dark || (who ? x - s.x > -m : x - s.x < m));
  const out: Seen = { bad: [], peach: [], isle: -1, sign: -1, fork: -1, gate: -1 };
  for (const [y, x, r] of o.rocks) if (seen(y, x, 0.6)) out.bad.push([y - s.y, x, r]);
  for (const l of o.logs) if (seen(l[0], l[1], 9)) out.bad.push([l[0] - s.y, logX(l, s.f), l[2] + 0.4]);
  o.peach.forEach(([y, x], n) => {
    if (!s.got[n] && seen(y, x, 0.4)) out.peach.push([y - s.y, x]);
  });
  for (const l of s.loose) if (l[2] > 30 && seen(l[1], l[0], 0.4)) out.peach.push([l[1] - s.y, l[0]]);
  ISLES.forEach((i, n) => {
    if (s.y > i.y0 - SIGN - AHEAD && s.y < i.y0 - SIGN + 1) {
      out.sign = o.fork[n][who];
      out.fork = n;
    }
    if (i.y0 < s.y + AHEAD && s.y < i.y1) {
      out.isle = Math.max(0, i.y0 - s.y);
      out.fork = n;
    }
  });
  for (const g of GATES) if (g > s.y && g < s.y + 9) out.gate = g - s.y;
  return out;
}
/** 見えている物から、寄りたい x を選ぶ。greed=桃への欲 safe=岩から離したい間 pref=分かれ道の向き */
export function aim(s: Kawa, e: Seen, greed: number, safe: number, pref: number, hint = 0): number {
  const o = course(s.id);
  const [lo, hi] = span(o, s.x, s.y, 0.95);
  let best = s.x;
  let min = 1e9;
  for (let k = -12; k <= 12; k++) {
    const x = clamp(s.x + k * 0.45, lo, hi);
    let c = Math.abs(x - s.x) * 0.35 + (x - s.x) * -hint;
    for (const [dy, hx, w] of e.bad) {
      if (dy < -1.4 || dy > 8) continue;
      const d = Math.abs(x - hx) - w - 0.6;
      if (d < safe) c += (d < 0 ? 26 : (26 * (safe - d)) / safe) / (1 + Math.max(0, dy - 2) * 0.35);
      // すぐ横の岩ごしには動けない
      if (dy < 1.7 && (s.x - hx) * (x - hx) < 0) c += 60;
    }
    for (const [dy, px] of e.peach) if (dy > 0 && dy < 7.5 && Math.abs(px - x) < 1 && Math.abs(px - s.x) < dy * 1.2 + 1) c -= greed / (1 + dy * 0.18);
    if (e.isle >= 0 && e.isle < 8.5) {
      if (Math.abs(x) < 2.1) c += 20;
      if (pref && x * pref < 0) c += 24;
    }
    if (c < min - 1e-6) {
      min = c;
      best = x;
    }
  }
  return best;
}
