// 一歩モードの自動操作。今の足の位置から、ゴールまでのいちばん楽な手順を探し、自分の番の1手だけを押す
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { isSolidCode, tileAt } from '../../../plat/level.ts';
import type { Robo } from '../../../plat/rules/robo-core.ts';
import { footOwner, fumiAt } from '../../../plat/rules/robo-core.ts';
import { fly } from './pilot.ts';

const ground = (b: Bot, c: number, row: number): string => {
  const e = fumiAt(b.s, c, row);
  if (e) return e.k;
  return isSolidCode(tileAt(b.lv, c, row)) ? '' : 'hole';
};
export interface Move { foot: 0 | 1; key: string; to: number }
/** done(a,b) になるまでの、最初の1手。key: R 小股 A 大股 L 引き足 C 交代 */
export function plan(b: Bot, r: Robo, f0: [number, number], done: (a: number, z: number) => boolean): Move | null {
  const row = r.st.row;
  const lo = Math.min(...f0) - 6;
  const hi = Math.max(...f0) + 70;
  type N = { f: [number, number]; leg: 0 | 1; g: number; first: Move | null };
  const open: N[] = [{ f: f0, leg: r.leg, g: 0, first: null }];
  const best = new Map<string, number>();
  while (open.length) {
    let j = 0;
    for (let i = 1; i < open.length; i++) if (open[i].g < open[j].g) j = i;
    const n = open.splice(j, 1)[0];
    const key = `${n.f}|${n.leg}`;
    if ((best.get(key) ?? 1e9) <= n.g) continue;
    best.set(key, n.g);
    if (done(n.f[0], n.f[1])) return n.first;
    const back = (n.f[0] < n.f[1] ? 0 : 1) as 0 | 1;
    const front = (1 - back) as 0 | 1;
    const go = (foot: 0 | 1, to: number, key2: string, cost: number) => {
      const own = foot === 0 ? n.leg : 1 - n.leg;
      const g = ground(b, to, row);
      if (to < lo || to > hi || to === n.f[1 - foot] || g === 'hole' || (g === 'r' && own !== 0) || (g === 'b' && own !== 1)) return;
      const f: [number, number] = [n.f[0], n.f[1]];
      f[foot] = to;
      open.push({ f, leg: n.leg, g: n.g + cost + (g === 'mud' ? 1.5 : 0), first: n.first ?? { foot, key: key2, to } });
    };
    go(back, n.f[front] + 1, 'R', 1);
    go(back, n.f[front] + 2, 'A', 1.3);
    go(front, n.f[back] - 1, 'L', 2);
    if (r.swCd === 0) open.push({ f: n.f, leg: (1 - n.leg) as 0 | 1, g: n.g + 6, first: n.first ?? { foot: 0, key: 'C', to: 0 } });
  }
  return null;
}
/**
 * 一歩ずつ進む。target=前の足が着きたい列(区画の中)。ok が false の間は、次の一歩を出さずに待つ。
 * extra がキーを返したら、それを優先する(蹴りや踏切)
 */
export function steps(target: number, ok: (b: Bot, r: Robo, m: Move) => boolean = () => true, extra: (b: Bot, r: Robo) => string | null = () => null, both = 0): SecSolve {
  const go = (b: Bot): BotGen => {
    let memo = '';
    let mv: Move | null = null;
    return fly(b, (q, r) => {
      const s = r.st;
      if (r.stun > 0 || s.fall || r.swT > 0) return '';
      const x = extra(q, r);
      if (x !== null) return x;
      // 相方の足が着く少し前から、次の一手を押せる
      const f: [number, number] = [s.f[0], s.f[1]];
      if (s.mv >= 0) {
        if (footOwner(r, s.mv as 0 | 1) === q.i || s.dur - s.t > 7) return '';
        f[s.mv as 0 | 1] = s.to;
      } else if (s.dur > 0) return '';
      const key = `${f}|${r.leg}|${r.swCd === 0}`;
      if (key !== memo) {
        memo = key;
        mv = plan(q, r, f, (a, z) => (both && Math.min(...f) - q.ox < both + 3 ? Math.min(a, z) >= both + q.ox : Math.max(a, z) >= target + q.ox));
      }
      if (!mv) return '';
      if (mv.key === 'C') return s.mv < 0 && q.s.f % 24 < 3 && (r.call.t === 0 ? q.i === 0 : r.call.who !== q.i) ? 'C' : '';
      if (footOwner(r, mv.foot) !== q.i || s.q >= 0 || !ok(q, r, mv)) return '';
      return mv.key;
    });
  };
  return { m: go, z: go };
}
export { T };
