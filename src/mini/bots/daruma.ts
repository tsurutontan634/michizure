// 縁日「だるまさんがころんだ」の自動操作
import { BTN } from '../../core/types.ts';
import { D, oniOf } from '../daruma/sim.ts';
import type { SD } from '../daruma/sim.ts';
import type { MiniBot, MiniBots } from './types.ts';

/** nerve=何文字目まで走るか、slip=うっかり、late=気づいてからの遅れ、wild=度胸のむら、mean=相方を押す割合 */
function man(nerve: number, slip: number, late: number, wild: number, mean = 0): MiniBot {
  return (s: SD, who, f, m, r) => {
    if (s.ph !== 'run') return 0;
    const o = s.o;
    if (oniOf(s) === who) {
      if (o.ph === 'chant') {
        if (!o.n && f - (m.la ?? -99) > 40) {
          m.gap = o.fast || r() < 0.45 ? 10 + Math.floor(r() * 9) : 5;
          m.c = o.sur && r() < 0.3 ? 4 + Math.floor(r() * 5) : 99;
          m.hold = 40 + Math.floor(r() * 80);
          m.fea = r() < 0.3 ? 15 : 999;
          m.la = f;
        }
        if (o.n >= m.c) return BTN.C;
        const gap = Math.max(5, (m.gap ?? 10) + Math.floor(r() * 3));
        if (f - (m.la2 ?? -99) >= gap) {
          m.la2 = f;
          return BTN.A;
        }
        return 0;
      }
      if (o.ph === 'glare') return (o.k < (m.hold ?? 40) ? BTN.B : 0) | (o.fea && o.k > (m.fea ?? 999) ? BTN.C : 0);
      return 0;
    }
    const me = s.r[who];
    if (me.ph === 'caught' && me.why === 0 && f - (m.oops ?? -99) > 90) {
      // 捕まると、次は少し早めに止まる
      m.oops = f;
      m.fear = (m.fear ?? 0) + 0.9;
    }
    if (me.ph !== 'ok') return 0;
    if (me.wob) {
      if (m.w !== s.f - me.wobK) {
        m.w = s.f - me.wobK;
        m.ans = r() < slip ? 0 : me.wob;
        m.wf = f + late;
      }
      return f >= m.wf && f < m.wf + 5 ? (m.ans < 0 ? BTN.LEFT : m.ans > 0 ? BTN.RIGHT : 0) : 0;
    }
    if (o.fly >= 0) {
      if (!m.fy) {
        m.fy = 1;
        m.ok = r() > slip * 1.5;
        m.ff = f + late;
      }
      return m.ok && f >= m.ff && f < m.ff + 4 ? BTN.B : 0;
    }
    m.fy = 0;
    if (o.ph === 'glare' || o.ph === 'turn') {
      if (o.ph === 'glare' && mean && s.bout === 2 && Math.abs(s.r[1 - who].x - me.x) < D.reach && r() < mean) return BTN.B;
      if (o.ph === 'turn' && o.k <= 1) m.tf = f + late;
      return f < (m.tf ?? 0) ? m.go ?? 0 : 0;
    }
    // 文字の速さから、いま何文字目かを読む
    if (o.n <= 1) {
      m.n1 = f;
      m.lim = nerve - Math.min(4, m.fear ?? 0) + (r() - 0.5) * wild;
      if (o.n === 0) m.dare = r() < slip * 0.5;
    }
    const pace = o.n > 1 ? (f - m.n1) / (o.n - 1) : 12;
    const guess = o.ph === 'chant' ? o.n + 12 / Math.max(5, pace) : 0;
    m.go = m.dare || guess < m.lim ? BTN.RIGHT : guess < 10.2 + slip * 4 - (m.fear ?? 0) * 0.8 ? BTN.RIGHT | BTN.B : 0;
    return m.go;
  };
}
const still: MiniBot = () => 0;
const good = man(7.6, 0.02, 2, 3);
const mid = man(10, 0.26, 9, 5.5);
const bad = man(12, 0.55, 11, 6, 0.02);
export const bots: MiniBots = { 上手: [good, good], 普通: [mid, mid], 下手: [bad, bad], 片方棒立ち: [mid, still], 裏切り: [good, man(7.6, 0.02, 2, 3, 0.2)] };
