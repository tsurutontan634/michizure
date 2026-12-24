// トロッコ(上の腕・下の腕を1人ずつ)と、よじ登り(左手・右手を1人ずつ)
import { NO_PAD } from '../../core/pad.ts';
import { approach, smooth } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import type { Ctx } from '../reg.ts';
import { RB, armOf, cxOf, footOf, hurt, say } from './robo-core.ts';
import type { Robo } from './robo-core.ts';
import { armStep, moveRobo } from './robo.ts';

export function startCart(r: Robo, v: number): void {
  r.ca = { v, hold: 0 };
  r.face = 1;
}
/** 車は勝手に進む。止まるのは大門(cwall gate)の前と、硬直の間だけ */
export function cartStep(k: Ctx, r: Robo): void {
  if (r.stun > 0 && --r.stun === 0) r.stunK = '';
  const up = armOf(r);
  const pu = k.pads[up];
  const shield = !!(pu.held & BTN.A) && r.arms[0].ph === 0;
  if (shield) {
    if (r.sh === 0) k.fx('robo_tate0', cxOf(r), r.y + 40, up);
    r.shD = pu.x < 0 ? -1 : 1;
    if (r.sh < RB.SHIELD) r.sh++;
    else if (++r.shT === 1) say(r, up, 'tate', 36);
    k.s.st.tate[up]++;
  } else r.sh = r.shT = 0;
  armStep(k, r, r.arms[0], !shield && !!(pu.pressed & BTN.B), 1, up, 0);
  armStep(k, r, r.arms[1], !!(k.pads[r.leg].pressed & BTN.B), 1, r.leg, 1);
  r.vx = approach(r.vx, r.ca.hold > 0 ? 0 : r.ca.v, r.ca.hold > 0 ? 0.6 : 0.12);
  if (r.ca.hold > 0) r.ca.hold--;
  r.kb = 0;
  moveRobo(k, r, r.vx, 0);
  moveRobo(k, r, 0, 6);
  r.on = 1;
  const w0 = Math.floor(r.walk / 40);
  r.walk += r.vx;
  if (Math.floor(r.walk / 40) !== w0) k.fx('robo_gatan', cxOf(r), footOf(r), Math.floor(r.walk / 40) & 1);
}

// ── よじ登り ──
export const CLIMB = { MOVE: 18, SLIP: 4, SWING: 1.5, HOLD_Y: 4.2 } as const;
interface ClimbDef { L?: number[]; R?: number[]; x?: number }
export const climbDef = (k: Ctx): ClimbDef => k.lv.secs[k.s.sec].opt.climb ?? {};
const list = (d: ClimbDef, i: 0 | 1): number[] => (i === 0 ? d.L : d.R) ?? [];
/** 手がかり n 段の高さ(px) */
export const holdY = (r: Robo, n: number): number => r.cl.y0 - n * T;
/** 手 i の列の x(px)。左の列と右の列は 2.6 タイル離れている */
export const holdX = (r: Robo, i: 0 | 1): number => r.cl.x0 + (i ? 1 : -1) * T * 1.3;

export function startClimb(k: Ctx, r: Robo, d: ClimbDef, cx: number, fy: number): void {
  r.cl = { n: [list(d, 0)[0] ?? 0, list(d, 1)[0] ?? 1], off: [0, 0], t: [0, 0], fr: [0, 1], sway: 0, slip: 0, y0: fy - T * CLIMB.HOLD_Y, x0: d.x !== undefined ? k.lv.secs[k.s.sec].x + (d.x + 0.5) * T : cx };
  r.cl.fr = [r.cl.n[0], r.cl.n[1]];
  r.face = 1;
  placeClimb(r);
}
/** 手の今の高さ(px、補間済み) */
export function handY(r: Robo, i: 0 | 1): number {
  const c = r.cl;
  const p = c.t[i] > 0 ? smooth(1 - c.t[i] / CLIMB.MOVE) : 1;
  return holdY(r, c.fr[i] + (c.n[i] - c.fr[i]) * p) - (c.t[i] > 0 ? 10 * 4 * p * (1 - p) : 0);
}
function placeClimb(r: Robo): void {
  const c = r.cl;
  const a = handY(r, 0);
  const b = handY(r, 1);
  const y = c.off[0] ? b + 14 : c.off[1] ? a + 14 : (a + b) / 2;
  const ty = y + 34;
  if (c.end) {
    r.y = ty - (c.up ?? 0);
    r.x = c.x0 + c.sway * T - r.w / 2;
    return;
  }
  r.y = Math.abs(r.y - ty) > T * 8 ? ty : r.y + (ty - r.y) * 0.25;
  r.x = c.x0 + c.sway * T - r.w / 2;
  r.on = 1;
}
/** i の手が n 段目の物に当たった(落ちてくる桶など)。離していれば何も起きない */
export function hitHand(k: Ctx, r: Robo, i: 0 | 1): boolean {
  if (r.cl.off[i]) return false;
  hurt(k, i === 0 ? r.leg : armOf(r), 2, 'oke');
  r.cl.off[i] = 1;
  return true;
}
export function climbStep(k: Ctx, r: Robo): void {
  const c = r.cl;
  const d = climbDef(k);
  if (r.stun > 0 && --r.stun === 0) r.stunK = '';
  if (c.end) return placeClimb(r);
  for (const i of [0, 1] as const) {
    const who = i === 0 ? r.leg : armOf(r);
    const p = c.slip > 0 ? NO_PAD : k.pads[who];
    if (c.t[i] > 0) {
      if (--c.t[i] === 0) k.fx('robo_gashi', holdX(r, i), handY(r, i), who);
      continue;
    }
    const off = p.held & BTN.DOWN ? 1 : 0;
    if (off !== c.off[i] && !c.slip) {
      c.off[i] = off;
      k.fx(off ? 'robo_hanasu' : 'robo_gashi', holdX(r, i), handY(r, i), who);
      if (off) say(r, who, 'hanasu', 34);
    }
    if (p.pressed & BTN.B && !c.off[i]) {
      const next = list(d, i).find((n) => n > c.n[i]);
      if (next !== undefined && next <= c.n[1 - i] + 2 && !c.off[1 - i]) {
        c.fr[i] = c.n[i];
        c.n[i] = next;
        c.t[i] = CLIMB.MOVE;
        k.s.st.power[who]++;
        k.fx('robo_nobasu', holdX(r, i), handY(r, i), who);
      } else {
        // 届かない。相方の番
        k.fx('robo_todokanai', holdX(r, i), handY(r, i), who);
        say(r, who, 'todokanai', 36);
      }
    }
  }
  if (c.off[0] && c.off[1] && !c.slip) {
    c.slip = 26;
    for (const i of [0, 1] as const) {
      const a = list(d, i);
      let n = a[0] ?? 0;
      for (const v of a) if (v <= c.n[i] - CLIMB.SLIP) n = v;
      c.fr[i] = c.n[i];
      c.n[i] = n;
      c.t[i] = CLIMB.MOVE;
      c.off[i] = 0;
    }
    k.fx('robo_zuru', cxOf(r), r.y);
    hurt(k, 'both', 2, 'zuru');
  }
  if (c.slip > 0) c.slip--;
  const want = c.off[0] ? CLIMB.SWING : c.off[1] ? -CLIMB.SWING : 0;
  c.sway += (want - c.sway) * 0.16;
  const y0 = r.y;
  placeClimb(r);
  r.vx = 0;
  r.vy = r.y - y0;
}
