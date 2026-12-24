// 縁日「二人三脚」の自動操作。声で「いち、に」と合わせている2人のまね(合図の拍は共有し、指の誤差だけが別々)
import { BTN } from '../../core/types.ts';
import { K } from '../sankyaku/sim.ts';
import type { S3 } from '../sankyaku/sim.ts';
import type { MiniBot, MiniBots } from './types.ts';

const gauss = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.414;
/** sd=指の誤差(f)、miss=足を間違える割合、gap=1歩の間 */
function runner(sd: number, miss: number, gap: number): MiniBot {
  return (s: S3, who, f, m, r) => {
    m.t ??= 24;
    if (m.down === undefined) Object.assign(m, { down: 0, a: -1, b: -1, foot: 0, last: -99, lag: -1 });
    // 押している最中
    if (f >= m.a && f < m.b) {
      m.last = f;
      return m.down;
    }
    if (f < m.t) return 0;
    const quiet = f - m.last > 29;
    const plan = (w: number, press: number, every: number): number => {
      m.down = w;
      m.a = Math.max(f, Math.round(m.t + 6 + gauss(r) * sd * 0.7));
      m.b = Math.max(m.a + 2, Math.round(m.t + 6 + press + gauss(r) * sd));
      m.t += every;
      return f >= m.a ? w : 0;
    };
    const wait = (n: number): number => ((m.t = Math.floor(f / n) * n + n), 0);
    if (s.st === 'down') return quiet || m.down !== BTN.A || m.rose !== s.falls ? ((m.rose = s.falls), (m.foot = 0), plan(BTN.A, 5, 70)) : wait(30);
    if (s.st !== 'go') {
      m.sync = 1;
      return wait(15);
    }
    if (s.boar === 1) {
      m.sync = 1;
      return wait(10);
    }
    if (m.sync) {
      if (!quiet) return wait(10);
      m.foot = s.p[who].n & 1;
      m.sync = 0;
    }
    const jump = [...K.hur.filter((_, i) => !(s.hur & (1 << i))), ...(s.bread ? [] : [K.bread + 0.6]), K.goal + 0.4].find((h) => s.x < h);
    if (jump !== undefined && s.x > jump - 4) {
      if (!quiet) return wait(10);
      m.foot = s.p[who].n & 1;
      if (s.x > jump - 1.75) {
        m.sync = 1;
        plan(BTN.C, 4, 60);
        return 0;
      }
      const d = jump - 0.7 - s.x;
      const w = m.foot ? BTN.B : BTN.A;
      m.foot ^= 1;
      return plan(w, Math.max(3, Math.min(16, (d - 0.4) / 0.05 - 2)), 40);
    }
    const near = K.pud.some((p, i) => !(s.pud & (1 << i)) && s.x > p - 3.2 && s.x < p + 0.2);
    const hill = s.x > K.slope[0] - 1 && s.x < K.slope[1];
    const w = (r() < miss ? !m.foot : m.foot) ? BTN.B : BTN.A;
    m.foot ^= 1;
    return near ? plan(w, 22, gap + 7) : hill ? plan(w, 10, gap - 5) : plan(w, 15, gap);
  };
}
const still: MiniBot = () => 0;
const good = runner(2.6, 0.002, 24);
const mid = runner(3.6, 0.008, 26);
const bad = runner(5.4, 0.03, 30);
export const bots: MiniBots = { 上手: [good, good], 普通: [mid, mid], 下手: [bad, bad], 片方棒立ち: [mid, still] };
