// 人の手つきのまね。遊び方の見本と、検証用の自動操作の両方で使う。
// 見えている物だけを使う。自分の軸だけを見て合わせ、相方の合い具合は、遅れた画面で見て撃つ。
import { BTN } from '../../core/types.ts';
import { AIM, BOX, EDGE, FUSEN, KASHI, KIND, KINGYO, KITSUNE, MOVE, SAIFU, live } from './core.ts';
import type { State, Thing } from './core.ts';

export interface Skill {
  /** 押す長さの見積もりのずれ(割合) */
  err: number;
  /** ずれを見てから直しはじめるまでの、余分な間(フレーム) */
  think: number;
  /** 「次はあれ!」と声で決めるのにかかる間(フレーム) */
  talk: number;
  /** ひじ打ちをする割合(1フレームごと) */
  elbow?: number;
  /** 的を言い間違える・聞き間違える割合 */
  mis: number;
  /** 相方がまだ合っていないのに撃ってしまう割合(1回のねらいごと) */
  rash: number;
  /** 合ったと見てから撃つまでの間と、そのばらつき */
  wait: number;
  sd: number;
  /** 財布やおやじを見落とす割合 */
  blind: number;
  /** どれくらい真ん中へ寄せるか。小さいほどきちんと合わせる */
  care: number;
}
const gauss = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.41;

/** d だけ動かすのに押し続ける長さ */
function holdFor(d: number, i: number): number {
  const m = MOVE[i];
  let v = 0;
  let x = 0;
  let n = 0;
  while (n < 200) {
    // 放したあとに滑る分も数に入れる
    if (x + v * 1.2 >= d) break;
    v = v < m.v0 ? m.v0 : Math.min(m.max, v + m.up);
    x += v;
    n++;
  }
  return n;
}
/** 2人で声に出して決める「次はあれ!」。近くて、点の高い物 */
function choose(s: State, skip: number): Thing[] {
  const cost = (q: Thing): number => {
    const far = Math.max(Math.abs(q.x - s.x) / MOVE[0].max, Math.abs(q.y - s.y) / MOVE[1].max);
    return far + (q.vx || q.k === FUSEN ? 40 : 0) + (q.k === BOX ? 12 : q.k === KASHI ? 4 : 0) - KIND[q.k].pt * 0.9 + (q.id === skip ? 90 : 0);
  };
  return s.things
    .filter((q) => q.k !== SAIFU && (live(q) || (q.k === KITSUNE && q.st === 0)) && q.x > EDGE[0] + 20 && q.x < EDGE[1] - 20)
    .sort((a, b) => cost(a) - cost(b));
}
export const hand = (k: Skill) => (s: State, who: 0 | 1, f: number, mem: any, rnd: () => number): number => {
  if (s.ph !== 'play') {
    mem.id = 0;
    return 0;
  }
  const lag = f - s.f;
  const i = who === s.xr ? 0 : 1;
  let q = s.things.find((e) => e.id === mem.id && e.st === 0);
  const fox = s.things.find((e) => e.k === KITSUNE && e.st === 0);
  if (fox && q && q.k !== KITSUNE && mem.fox !== fox.id) {
    mem.fox = fox.id;
    if (rnd() > k.mis) q = undefined;
  }
  if (!q || f > mem.quit) {
    const list = choose(s, q?.id ?? 0);
    if (!list.length) return 0;
    q = list[rnd() < k.mis && list.length > 1 ? 1 : 0];
    mem.id = q.id;
    mem.quit = f + 200 + Math.floor(rnd() * 60);
    mem.fire = 0;
    mem.look = f + Math.floor(k.talk * (0.6 + rnd() * 0.8));
    mem.rash = rnd() < k.rash ? 1 : 0;
    mem.blind = rnd() < k.blind;
  }
  const kd = KIND[q.k];
  const size = i ? kd.h : kd.w;
  let out = k.elbow && rnd() < k.elbow ? BTN.C : 0;
  // 動く的は、少し先を見こす
  const ahead = lag * 0.9;
  const lead = q.k === FUSEN && i ? (mem.py !== undefined && f !== mem.pf ? (q.y - mem.py) / Math.max(1, f - mem.pf) : 0) : i ? 0 : q.vx;
  if (q.k === FUSEN) {
    mem.py = q.y;
    mem.pf = f;
  }
  const v = i ? s.vy : s.vx;
  const at = i ? s.y : s.x;
  const to = (i ? q.y : q.x) + (Math.abs(lead) < 4 ? lead * ahead : 0);
  // 向きのキー: まとめて押し、結果が見えてから直す
  if (f < mem.until) out |= mem.key;
  else if (f >= mem.look) {
    const d = to - at - v * 1.2;
    const ok = size * k.care * (q.k === KINGYO ? 1.2 : 1);
    if (Math.abs(d) > ok) {
      const n = Math.max(1, Math.round(holdFor(Math.abs(d), i) * (1 + gauss(rnd) * k.err) + gauss(rnd) * k.err * 6));
      mem.key = d > 0 ? (i ? BTN.DOWN : BTN.RIGHT) : i ? BTN.UP : BTN.LEFT;
      mem.until = f + n;
      mem.look = mem.until + lag + 4 + Math.floor(rnd() * k.think);
      out |= mem.key;
    }
  }
  // 引き金: 画面で両方が合って見えたら、ひと呼吸おいて
  const near = (m: number): boolean => Math.abs(s.x - q!.x) < kd.w / 2 - m && Math.abs(s.y - q!.y) < kd.h / 2 - m;
  const mine = Math.abs(at - (i ? q.y : q.x)) < size / 2 - 6;
  const danger = !mem.blind && s.oy.on && !s.oy.hit && Math.abs(s.oy.x - s.x) < 60;
  if (mem.a > 0) {
    mem.a--;
    if (mem.a === 0) return out | BTN.A;
    return out;
  }
  if (s.load > lag + 4 || s.shot) return out;
  if (!mem.shotAt || f > mem.shotAt + 62 + lag) {
    if ((near(5) && live(q) && !danger) || (mem.rash && mine && live(q))) {
      mem.a = Math.max(1, Math.round(k.wait + gauss(rnd) * k.sd));
      mem.shotAt = f + mem.a;
      mem.rash = 0;
    }
  }
  return out;
};
export const GOOD: Skill = { err: 0.05, think: 5, talk: 12, mis: 0.04, rash: 0.02, wait: 5, sd: 2.4, blind: 0.03, care: 0.2 };
