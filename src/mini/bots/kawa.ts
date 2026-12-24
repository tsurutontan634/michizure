// 縁日「川下り」の自動操作。別々の頭の2人。自分の画面に見えている物だけで決め、声は遅れて届き、ときどき左右を言い間違える
import { aim, see } from '../kawa/eyes.ts';
import { K, heldBy } from '../kawa/sim.ts';
import type { MiniBot, MiniBots } from './types.ts';

interface Skill {
  /** 考え直す間隔(フレーム) */
  think: number;
  /** 渡される盤面の遅れに足す、手の遅れ */
  slow: number;
  /** 行きたい所の読みちがい(タイル) */
  off: number;
  /** 岩から離しておきたい間 */
  safe: number;
  greed: number;
  /** 相方の声が届いて分かるまで */
  hear: number;
  /** 左右を言い間違える・聞き間違える割合 */
  slip: number;
  /** ぼんやりして、しばらく手が止まる割合(考え直すごと) */
  daze: number;
  /** せーの! のずれ(フレーム) */
  beat: number;
  /** 連打の間隔 */
  mash: number;
}
/** 2人の間の声。前に言ったことだけが、遅れて届く */
let said: { f: number; who: number; dir: number; fork: number; sign: number }[] = [];

const crew = (o: Skill): MiniBot => (s, who, f, m, rnd) => {
  if (f === 0 && who === 0) said = [];
  const mine = who ? 1 : -1;
  const noise = (r: number): number => (rnd() + rnd() + rnd() - 1.5) * r;
  const mash = (key: number): number => {
    if (f < (m.tap ?? 0)) return f < m.tap - o.mash * 0.55 ? key : 0;
    m.tap = f + Math.max(4, Math.round(o.mash + noise(3)));
    return key;
  };
  if (s.bail > 0) return mash(16);
  const me = heldBy(s, who) >= 0;
  const mate = heldBy(s, 1 - who) >= 0;
  if (me) m.mad = (m.mad ?? 0) + 1;
  else m.mad = 0;
  if (mate) m.see = (m.see ?? 0) + 1;
  else m.see = 0;
  if (me && !mate) return m.mad > o.hear ? mash(16) : 0;
  let out = 0;
  if (mate && m.see > o.slow + 6) {
    if (f >= (m.water ?? 0)) {
      m.water = f + K.water + 4 + Math.floor(rnd() * o.think);
      out |= 64;
    }
    if (me) return out || mash(16);
  }
  // 考え直す
  if (f >= (m.next ?? 0)) {
    m.next = f + Math.round(o.think * (0.75 + rnd() * 0.5));
    const e = see(s, who);
    m.fork ??= [{}, {}];
    // 立て札を読んで、相方に伝える
    if (e.sign >= 0) {
      const g = m.fork[e.fork];
      if (g.my === undefined) {
        g.my = e.sign;
        g.at = f;
        said.push({ f: f + 12, who, dir: 0, fork: e.fork, sign: rnd() < o.slip ? 2 - e.sign : e.sign });
      }
    }
    for (const w of said) if (w.who !== who && w.fork >= 0 && f > w.f + o.hear) m.fork[w.fork].his = w.sign;
    let pref = 0;
    if (e.fork >= 0) {
      const g = m.fork[e.fork];
      // 相方の札をまだ聞いていなければ、自分の札だけで決めつける
      const his = g.his ?? 1;
      if (g.my !== undefined) pref = g.my === his ? 0 : g.my > his ? mine : -mine;
    }
    // 相方の「右!」「左!」
    let hint = 0;
    for (const w of said) if (w.who !== who && w.fork < 0 && f > w.f + o.hear && f < w.f + o.hear + 45) hint = w.dir;
    if (f >= (m.moody ?? 0)) {
      m.moody = f + 70;
      m.off = noise(o.off);
    }
    const x = aim(s, e, o.greed, o.safe, pref, hint * 0.6) + (m.off ?? 0);
    // いまの速さのまま少し流れることを見こす
    m.want = x - (s.x + s.vx * 0.2);
    m.gate = e.gate;
    if (rnd() < o.daze) m.idle = f + 20 + Math.floor(rnd() * 30);
    // 相方の側へ寄りたいときは、声を出す
    if (m.want * mine < -0.7 && f > (m.spoke ?? -99) + 24) {
      m.spoke = f;
      const d = m.want > 0 ? 1 : -1;
      said.push({ f, who, dir: rnd() < o.slip ? -d : d, fork: -1, sign: 0 });
      if (said.length > 60) said.splice(0, 20);
    }
    m.go = m.want * mine > 0.45;
  }
  if (f < (m.idle ?? 0)) return out;
  if (s.y > K.dash - 1) {
    // 滝の手前。「せーの!」に合わせてこぐ
    const n = Math.floor(f / 34);
    if (m.n !== n) {
      m.n = n;
      m.d = 8 + noise(o.beat * 1.7);
    }
    const k = f - n * 34;
    return k >= m.d && k < m.d + 9 ? 16 : 0;
  }
  if (m.gate >= 0 && m.gate < 5 && Math.abs(m.want ?? 0) < 1.6) return out | 16;
  // 手の遅れ
  m.q ??= [];
  m.q.push(m.go ? 1 : 0);
  if (m.q.length > o.slow && m.q.shift()) out |= 16;
  return out;
};
const idle: MiniBot = () => 0;
const pro = crew({ think: 7, slow: 1, off: 0.35, safe: 0.8, greed: 5, hear: 16, slip: 0.02, daze: 0.004, beat: 3, mash: 8 });
const mid = crew({ think: 14, slow: 5, off: 1.1, safe: 0.6, greed: 5, hear: 26, slip: 0.08, daze: 0.03, beat: 8, mash: 11 });
const low = crew({ think: 24, slow: 10, off: 2, safe: 0.35, greed: 5, hear: 40, slip: 0.2, daze: 0.08, beat: 14, mash: 16 });
export const bots: MiniBots = { 上手: [pro, pro], 普通: [mid, mid], 下手: [low, low], 片方棒立ち: [pro, idle] };
