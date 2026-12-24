// 終章 ふたり凧。縄(rope)と天地(sky)を同時に結んだときの、つり合い。
//   rules: { sky: { c: 0 }, rope: true, main: '', tako: true }   ← rope と sky より後に書く
// 2人とも宙にいて縄が張っている間、落ちる力をどちらも 0.5 にそろえ、2人いっしょの上下の速さを毎フレーム 12% ずつ減らす。
// 床へ落ちる人と天井へ落ちる人が引き合って、浮く。その間は、縄の振り子と ↓ の重さは働かない(rope.ts が kiteOn を見る)。
//   tako: { kaze: 1 }   浮いている間、向かい風が吹く。2人とも → を押していれば進み、1人だけでは押し戻される
import { registerRule } from '../reg.ts';
import type { PlatState } from '../state.ts';
import { ropeOf } from './rope.ts';

export interface TakoState {
  on: 0 | 1;
  /** 浮いているフレーム */
  t: number;
  /** 向かい風 0なし 1そよ風(2人で押している) 2押し戻される */
  k: 0 | 1 | 2;
  vy: [number, number];
}
const G = 0.5;
const EASE = 0.12;
/** 向かい風が1フレームに削る速さ [2人で押しているとき, そうでないとき]。空中の加速は 0.36 */
const KAZE = [0.06, 0.3] as const;
export const takoOf = (s: PlatState): TakoState | null => (s.rules.tako ? (s.x.tako as TakoState) : null);
export const kiteOn = (s: PlatState): boolean => !!s.rules.tako && !!s.x.tako?.on;

registerRule('tako', {
  start(k) {
    k.s.x.tako = { on: 0, t: 0, k: 0, vy: [0, 0] } satisfies TakoState;
  },
  pre(k) {
    const t = k.s.x.tako as TakoState;
    const [a, b] = k.s.h;
    const r = ropeOf(k.s);
    const on = !!r && !a.on && !b.on && !a.grab && !b.grab && !a.gone && !b.gone && a.g !== b.g && r.tight > 0.98;
    if (on && !t.on) k.fx('tako_haru', (a.x + b.x + a.w) / 2, (a.y + b.y + a.h) / 2);
    t.on = on ? 1 : 0;
    t.t = on ? t.t + 1 : 0;
    t.vy = [a.vy, b.vy];
    t.k = !on || !k.s.rules.tako.kaze ? 0 : k.pads[0].x > 0 && k.pads[1].x > 0 ? 1 : 2;
  },
  force(k) {
    const t = k.s.x.tako as TakoState;
    if (!t.on) return;
    const [a, b] = k.s.h;
    const v0 = t.vy[0] + G * a.g;
    const v1 = t.vy[1] + G * b.g;
    const m = ((v0 + v1) / 2) * EASE;
    a.vy = v0 - m;
    b.vy = v1 - m;
    if (t.k) for (const h of k.s.h) h.vx -= KAZE[t.k - 1];
  },
});
