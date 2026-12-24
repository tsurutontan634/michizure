// 縁日「屋台戦車」の自動操作。運転と砲手を、役に合わせて行う
import { D, H, K, UNCLES, W, clearShot, driver, len, marks, turnTo } from '../sensha/sim.ts';
import type { MiniBot, MiniBots } from './types.ts';

const to = (v: number, t: number, d: number): number => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
/** aim=ねらいのずれ(度) tol=撃つと決める幅 wait=撃つ前の迷い(f) lead=先読み lazy=手が止まる割合 */
const crew = (o: { aim: number; tol: number; wait: number; lead: number; lazy: number; dodge: number }): MiniBot => (s, who, f, m, rnd) => {
  const w = think(o, s, who, f, m, rnd);
  m.q.push(w);
  if (m.q.length > 40) m.q.shift();
  return w;
};
function think(o: { aim: number; tol: number; wait: number; lead: number; lazy: number; dodge: number }, s: any, who: 0 | 1, f: number, m: any, rnd: () => number): number {
  m.q ??= [];
  if (s.ph === 1 || s.ph === 3 || s.moat || s.stun) return 0;
  if (f % 30 === 0 && f >= (m.nap ?? 0) && rnd() < o.lazy) m.nap = f + 40 + rnd() * 50;
  if (f < (m.nap ?? 0)) return 0;
  // 自分の手の動きは、画面が遅れても自分で分かっている。見えている盤面から、いまの向きを見こす
  const late = Math.max(0, Math.min(m.q.length, f - s.f));
  const mine = late ? m.q.slice(-late) : [];
  const dir = (q: number): number => (q & 2 ? 1 : 0) - (q & 1 ? 1 : 0);
  const list = marks(s, o.lead);
  const edge = Math.min(s.x, s.y, W - s.x, H - s.y);
  if (driver(s) === who) {
    // 運転: 弾が減ったらこめる。大だるまからは下がって逃げる。ねらわれたら動く
    let vw = s.w;
    let th = s.th;
    for (const q of mine) {
      vw = to(vw, q & 32 ? 0 : dir(q) * K.turn, K.turn / K.tUp);
      th += vw / 60;
    }
    const rest = th + (vw * Math.abs(vw)) / 500; // 手を離したら止まる所
    const steer = (a: number, gap: number): number => {
      const c = turnTo(rest, a);
      return Math.abs(c) > gap ? (c > 0 ? 2 : 1) : 0;
    };
    const home = Math.atan2(5.5 - s.y, 11 - s.x) / D;
    const b = s.boss;
    if (b.st === 1 && len(b.x - s.x, b.y - s.y) < 6) {
      const at = Math.atan2(b.y - s.y, b.x - s.x) / D;
      const away = Math.cos((at - th) * D);
      // 前にいれば下がり、後ろにいれば進む。端では回り込む
      const go = edge > 2 ? (away > 0 ? 8 : 4) : Math.cos((home - th) * D) > 0 ? 4 : 8;
      return go | (s.ammo < 2 && m.id !== 0 && f % 90 < 60 ? 32 : steer(edge > 2 ? at : home + 60, 25));
    }
    const shot = s.uncles.findIndex((u: any, i: number) => u.st === 1 && u.t > K.uncle - K.warn + 2 && clearShot(s.x, s.y, UNCLES[i][0], UNCLES[i][1]));
    if (shot >= 0 && edge > 2) {
      if (m.see !== s.uncles[shot].a) {
        m.see = s.uncles[shot].a;
        m.run = rnd() < o.dodge;
      }
      if (m.run) return Math.cos((home - th) * D) > 0 ? 4 : 8;
    }
    if (edge < 2.6) return steer(home, 20) | (Math.abs(turnTo(th, home)) < 60 ? 4 : 0);
    if (s.ammo < (list.some((q) => q.ok) ? 1 : K.ammo) || (s.load > 0 && s.ammo < K.ammo)) return 32;
    const near = list.filter((q) => q.ok).sort((p, q) => p.d - q.d)[0];
    if (near && near.d < 8) return s.ammo < K.ammo && Math.abs(vw) < 5 && f % 200 < 100 ? 32 : 0;
    const t = near ?? list[0];
    if (!t) return 0;
    return steer(t.a + (near ? 0 : 40), 14) | (Math.abs(turnTo(th, t.a + (near ? 0 : 40))) < 50 ? 4 : 0);
  }
  // 砲手: 向きの近い、撃てる的へ砲を向け、合ったら撃つ
  let tw = s.tw;
  let g = s.th + s.tur + (s.w * late) / 60;
  for (const q of mine) {
    tw = to(tw, dir(q) * K.tur, K.tur / K.uUp);
    g += tw / 60;
  }
  const worth = (q: { k: number; a: number }): number => Math.abs(turnTo(g, q.a)) - [0, 20, 30, 0, 60, 70, 60][q.k];
  const cand = list.filter((q) => q.ok).sort((p, q) => worth(p) - worth(q));
  const t = cand.find((q) => q.id === m.id) ?? cand[0];
  if (!t || f < (m.next ?? 0)) return 0;
  if (m.id !== t.id) {
    m.id = t.id;
    m.e = (rnd() + rnd() - 1) * o.aim * 2;
    m.at = f + o.wait * (0.6 + rnd() * 0.8);
  }
  const e = turnTo(g, t.a + m.e);
  const c = turnTo(g + (tw * Math.abs(tw)) / 1950, t.a + m.e);
  const width = (Math.atan2(t.k === 6 ? 1.7 : 0.95, t.d) / D) * o.tol;
  if (Math.abs(e) < width && Math.abs(tw) < 70 && f >= m.at && s.ammo > 0) {
    m.next = f + 20;
    m.id = null;
    return 16;
  }
  return Math.abs(c) > 2 ? (c > 0 ? 2 : 1) : 0;
}
const idle: MiniBot = () => 0;
const pro = crew({ aim: 2, tol: 0.6, wait: 6, lead: 1, lazy: 0, dodge: 0.95 });
const mid = crew({ aim: 6.5, tol: 0.9, wait: 24, lead: 0.7, lazy: 0.1, dodge: 0.7 });
const low = crew({ aim: 13, tol: 1.2, wait: 48, lead: 0.2, lazy: 0.3, dodge: 0.3 });
export const bots: MiniBots = { 上手: [pro, pro], 普通: [mid, mid], 下手: [low, low], 片方棒立ち: [pro, idle] };
