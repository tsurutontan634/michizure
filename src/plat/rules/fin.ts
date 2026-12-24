// 終章 10-4「決戦 ムスビさま」の縁。段階ごとに mode が変わる。
//   rules: { fin: { mode: 'nori' } }                    海苔の端と端を持つ。離れすぎると引き合う
//   rules: { sky: { c: 1, free: 1 }, fin: { mode: 'hasami' } }  天地返しで、上下からはさむ
//   rules: { sky: false, fin: { mode: 'te' } }          2人が大きな手になる
// 神様(ents/fin.ts の kami1〜3)が段階の進み方を決め、ここは2人の体の側だけを受け持つ。
// 状態 s.x.fin
//   side その人は神様の軸のどちら側か(-1 左 1 右) / p 半周の進み(1=すんだ 0 -1=逆に回った) / pf 最後に軸を越えたフレーム
//   pull 海苔の張り(0〜1。絵のため) / go 次の場へ引っぱり上げられている間 / te 大きな手
import { BTN } from '../../core/types.ts';
import { clamp, len, smooth } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { anchored } from '../phys.ts';
import { registerRule } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, PlatState } from '../state.ts';

export const FIN = {
  soft: T * 14, // 海苔がこの長さから張り始め
  hard: T * 16, // ここで止まる
  go: 118, // 次の場へ飛ぶフレーム
  te: 5.3, // 手の速さ
  teR: 48, // 手の半径
};
export interface Te {
  x: number; // 中心
  y: number;
  vx: number;
  vy: number;
  /** 最後ににぎったフレーム */
  at: number;
  /** しびれている残り */
  numb: number;
  /** 手になってからのフレーム(大きくなる演出) */
  t: number;
}
export interface FinState {
  mode: string;
  side: [number, number];
  p: [number, number];
  pf: [number, number];
  pull: number;
  go: { t: number; to: number; x: [number, number]; y: [number, number] } | null;
  te: [Te, Te];
  /** 手を神様の左右へ自動で運ぶ(とどめ)。目標の中心と、その離れ */
  hold: { x: number; y: number; d: number } | null;
}
const newTe = (): Te => ({ x: 0, y: 0, vx: 0, vy: 0, at: -999, numb: 0, t: 0 });
const fresh = (mode: string): FinState => ({ mode, side: [-1, -1], p: [0, 0], pf: [-99, -99], pull: 0, go: null, te: [newTe(), newTe()], hold: null });
const modeOf = (s: PlatState): string => (s.rules.fin && typeof s.rules.fin === 'object' ? s.rules.fin.mode ?? '' : '');
export const finOf = (s: PlatState): FinState => (s.x.fin ??= fresh(modeOf(s)));

/** やり直しのとき、2回やられていたら切った糸を残す */
export function keepHits(e: Ent, s: PlatState): void {
  const [sec, n] = s.st.kami ?? [0, 0];
  if (s.fails >= 2 && sec === s.sec + 1) e.n = Math.min(2, n);
}
export function noteHit(e: Ent, s: PlatState): void {
  s.st.kami = [s.sec + 1, e.n];
}

/** 2人を、次の区画の灯籠まで引っぱり上げる */
export function flyTo(k: Ctx, to: number): void {
  const st = finOf(k.s);
  if (st.go) return;
  const [a, b] = k.s.h;
  st.go = { t: 0, to, x: [a.x, b.x], y: [a.y, b.y] };
  k.fx('fin_go', (a.x + b.x) / 2, (a.y + b.y) / 2);
}

/** 大きな手。盤面の体(h)は手の中心に置いておく */
function stepHands(k: Ctx, st: FinState): void {
  const { s, lv } = k;
  const q = lv.secs[s.sec];
  for (const i of [0, 1] as const) {
    const e = st.te[i];
    const h = s.h[i];
    const p = k.pads[i];
    if (e.t === 0) {
      e.x = h.x + h.w / 2;
      e.y = h.y + h.h / 2;
    }
    e.t++;
    if (st.hold) {
      // とどめの間は、左右に分かれて構える
      const tx = st.hold.x + (i ? 1 : -1) * st.hold.d;
      e.vx = (tx - e.x) * 0.1;
      e.vy = (st.hold.y - e.y) * 0.1;
    } else if (e.t < 40) {
      // 手になったら、まず左右へ分かれる(重なっていると、どちらが自分か分からない)
      e.vx = (q.x + q.w * (i ? 0.76 : 0.24) - e.x) * 0.12;
      e.vy = (q.y + q.h * 0.6 - e.y) * 0.12;
    } else if (e.numb > 0) {
      e.numb--;
      e.vx *= 0.86;
      e.vy *= 0.86;
    } else {
      const x = (p.held & BTN.RIGHT ? 1 : 0) - (p.held & BTN.LEFT ? 1 : 0);
      const y = (p.held & BTN.DOWN ? 1 : 0) - (p.held & BTN.UP ? 1 : 0);
      const n = x && y ? 0.7071 : 1;
      e.vx += clamp(x * n * FIN.te - e.vx, -0.8, 0.8);
      e.vy += clamp(y * n * FIN.te - e.vy, -0.8, 0.8);
    }
    e.x = clamp(e.x + e.vx, q.x + T * 1.8, q.x + q.w - T * 1.8);
    e.y = clamp(e.y + e.vy, q.y + T * 1.8, q.y + q.h - T * 1.8);
    if (e.t > 30 && !e.numb && p.pressed & (BTN.A | BTN.B | BTN.C) && s.f - e.at > 14) {
      e.at = s.f;
      s.st.power[i]++;
      k.fx('fin_nigi', e.x, e.y, i);
    }
    h.x = e.x - h.w / 2;
    h.y = e.y - h.h / 2;
    h.vx = e.vx;
    h.vy = e.vy;
    h.on = 0;
    h.coy = h.buf = 0;
    if (x0(e.vx)) h.face = e.vx > 0 ? 1 : -1;
  }
}
const x0 = (v: number): boolean => Math.abs(v) > 0.5;

registerRule('fin', {
  start(k) {
    k.s.x.fin = fresh(modeOf(k.s));
    k.s.st.hodoke ??= [0, 0]; // 逆に回って、海苔をほどいた
    k.s.st.tsurun ??= [0, 0]; // 1人だけ先ににぎって、つるんと逃がした
    k.s.st.kata ??= [0, 0]; // 相方がそろっていないのに天地を返した
    k.s.st.kami ??= [0, 0]; // 段階と、切った糸(やり直しのため)
  },
  pre(k) {
    const { s, lv } = k;
    let st = finOf(s);
    const mode = modeOf(s);
    const g = st.go;
    if (st.mode !== mode && !g) s.x.fin = st = fresh(mode);
    if (g) {
      g.t++;
      const u = smooth(g.t / FIN.go);
      const lan = s.e.find((o) => o.t === 'lantern' && o.si === g.to);
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        const to = lan ? { x: lan.x + 12 + (i ? 18 : -18), y: lan.y + lan.h } : lv.secs[g.to].spawn[i];
        h.gone = 1;
        h.on = 0;
        h.hold = -1;
        h.act = 'fly';
        h.actT = 2;
        const x = to.x - h.w / 2;
        const y = to.y - h.h;
        const nx = g.x[i] + (x - g.x[i]) * u;
        const ny = g.y[i] + (y - g.y[i]) * u;
        h.vx = nx - h.x;
        h.vy = ny - h.y;
        h.x = nx;
        h.y = ny;
        if (g.t >= FIN.go) {
          h.gone = 0;
          h.act = '';
          h.vx = h.vy = 0;
        }
      }
      if (g.t >= FIN.go) st.go = null;
      return;
    }
    if (mode === 'te') stepHands(k, st);
  },
  pad(_i, pad, k) {
    // 手になっている間は、ふだんの体の操作をしない(手は pre で動かし終えている)
    return finOf(k.s).mode === 'te' ? { ...pad, x: 0, y: 0, held: 0, pressed: pad.pressed & BTN.CALL, released: 0 } : pad;
  },
  force(k) {
    const { s } = k;
    const st = finOf(s);
    if (st.mode !== 'nori' || st.go) return;
    // 海苔。遠すぎると引き合い、ぴんと張ったら、それより離れられない
    const [a, b] = s.h;
    if (a.gone || b.gone) return;
    const dx = b.x + b.w / 2 - a.x - a.w / 2;
    const dy = b.y + b.h / 2 - a.y - a.h / 2;
    const d = len(dx, dy);
    st.pull = clamp((d - FIN.soft) / (FIN.hard - FIN.soft), 0, 1);
    if (!st.pull) return;
    const nx = dx / d;
    const ny = dy / d;
    const fa = anchored(a) ? 0 : 1;
    const fb = anchored(b) ? 0 : 1;
    if (!fa && !fb) return;
    const f = 0.3 * st.pull;
    a.vx += nx * f * fa;
    b.vx -= nx * f * fb;
    if (d < FIN.hard) return;
    const out = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (out <= 0) return;
    const tot = fa + fb;
    a.vx += (nx * out * fa) / tot;
    a.vy += (ny * out * fa) / tot;
    b.vx -= (nx * out * fb) / tot;
    b.vy -= (ny * out * fb) / tot;
  },
  move(_i, h, k) {
    const st = finOf(k.s);
    return st.go !== null || st.mode === 'te' || !!h.gone;
  },
});
