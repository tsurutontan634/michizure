// 縁日「川下り」の自動操作。2人とも同じ道をねらい、自分の櫂をこぐかどうかを決める
import { KAPPA } from '../kawa/course.ts';
import { heldBy, wish } from '../kawa/sim.ts';
import type { MiniBot, MiniBots } from './types.ts';

/** wrong=左右を取り違える割合 rate=こぐ間隔 slow=さらに遅れるフレーム aim=ねらいのずれ(度) */
const crew = (o: { wrong: number; rate: number; slow: number; aim: number }): MiniBot => (s, who, f, m, rnd) => {
  m.q ??= [];
  m.at ??= Math.floor(rnd() * 14);
  if (f % 60 === 0) m.off = (rnd() - 0.5) * 2 * o.aim;
  m.q.push(wish(s) + (m.off ?? 0));
  const w = m.q.length > o.slow ? m.q.shift() : 0;
  // 相方の櫂に河童がついたら、水をかける
  const near = s.kappa.some((k: any, n: number) => k.st === 2 && KAPPA[n][1] !== who);
  if (near && heldBy(s, who) < 0 && f >= (m.water ?? 0)) {
    m.water = f + o.rate + 6 + Math.floor(rnd() * o.rate);
    return 64;
  }
  if (f < m.at) return 0;
  m.at = f + Math.floor(o.rate * (0.9 + rnd() * 0.2));
  let go = Math.abs(w) < 8 || (who === 0 ? w > 0 : w < 0);
  if (rnd() < o.wrong) go = !go;
  return go ? 16 : 0;
};
const idle: MiniBot = () => 0;
const pro = crew({ wrong: 0.03, rate: 31, slow: 0, aim: 2 });
const mid = crew({ wrong: 0.09, rate: 36, slow: 5, aim: 9 });
const low = crew({ wrong: 0.2, rate: 46, slow: 13, aim: 16 });
export const bots: MiniBots = { 上手: [pro, pro], 普通: [mid, mid], 下手: [low, low], 片方棒立ち: [pro, idle] };
