// 7章 爆弾パス。爆弾の動き・持つ・投げる・受ける・転ぶ・爆発。
//
// 爆弾は部品 'ni_bomb'(24x24)。ni_dai(爆弾の台)が作る。値:
//   st: 0=台の上 1=持たれている 2=飛んでいる・落ちている 3=転がっている   held: 持ち主+1(0=なし)
//   next: 次に触れる人(-1=だれでも)   by: 最後に触った人   fuse: 導火線の残り   lit: 火がついたか   gu: くっついて運ばれている具の id
// 燃えるのは、持たれている間と、止まっている間だけ。
import { BTN } from '../../core/types.ts';
import type { Pad } from '../../core/types.ts';
import { approach } from '../../core/dmath.ts';
import { EPS, T } from '../consts.ts';
import { TL, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { heroX, hit, overlap, sweepX, sweepY, touchTile } from '../phys.ts';
import { groundTile } from '../hero.ts';
import type { Ctx, Mul } from '../reg.ts';
import type { Ent, Hero, PlatState } from '../state.ts';
import { takeGu } from '../ents/base.ts';
import type { Ni } from './ni.ts';

export const BOMB = {
  FUSE: 240, WARN: 90, G: 0.35, VMAX: 10, R: 12,
  FLAT: [4.6, -7.6], HIGH: [2.2, -12.4], ROLL: 3.0,
  CATCH: 44, CHEST: 24, STANCE: 120, STANCE_CD: 30, TUMBLE: 20, SUCK: 80, HEAD: 46,
} as const;
/** 投げ方。0=横投げ 1=高投げ 2=ころがし */
export type Throw = 0 | 1 | 2;
export const throwOf = (y: number): Throw => (y < 0 ? 1 : y > 0 ? 2 : 0);

export const bombs = (s: PlatState): Ent[] => s.e.filter((e) => e.t === 'ni_bomb' && !e.gone);
export function heldBomb(s: PlatState, i: 0 | 1): Ent | null {
  for (const e of s.e) if (e.t === 'ni_bomb' && !e.gone && e.held === i + 1) return e;
  return null;
}
/** 地図の (cx, cy)(中心 px)に爆弾を作る */
export function makeBomb(k: Ctx, cx: number, cy: number, st: number): Ent {
  return k.spawn('ni_bomb', {
    x: cx - 12, y: cy - 12, w: 24, h: 24, solid: 0, body: 1, g: 1, vx: 0, vy: 0, on: 0, onId: -1,
    st, held: 0, next: -1, by: 2, fuse: BOMB.FUSE, lit: 0, bn: 0, hitT: 0, gu: -1, roll: 0,
  });
}
/** かけ声が決まった: 火のついた爆弾の導火線が満タンに戻る */
export function refuel(s: PlatState): void {
  for (const b of bombs(s)) if (b.lit) b.fuse = BOMB.FUSE;
}

/** 持たない爆弾を1フレーム動かす。軌道の点線も、この関数で先読みする */
export function moveBomb(s: PlatState, lv: Level, b: Ent): void {
  b.vy = Math.min(b.vy + BOMB.G, BOMB.VMAX);
  if (b.vx) {
    const mx = sweepX(s, lv, b as any, b.vx);
    b.x += mx;
    if (Math.abs(mx) < Math.abs(b.vx) - EPS) b.vx *= -0.35;
  }
  const vy = b.vy;
  const my = sweepY(s, lv, b as any, vy, false);
  const kind = hit.kind;
  const id = hit.ent ? hit.ent.id : -1;
  b.y += my;
  if (kind && vy > 0) {
    if (vy > 2 && !b.bn) {
      b.bn = 1;
      b.vy = -vy * 0.35;
      b.vx *= 0.6;
      b.on = 0;
    } else {
      b.vy = 0;
      b.on = kind;
      b.onId = id;
      b.vx = approach(b.vx, 0, b.st === 3 ? 0.005 : 0.15);
    }
  } else {
    b.on = 0;
    b.onId = -1;
    if (kind && vy < 0) b.vy = 0;
  }
}

/** i が、いまの場所と向きから how で投げたときの、爆弾の最初の状態 */
export function launch(s: PlatState, lv: Level, h: Hero, how: Throw): Ent {
  const cx = h.x + h.w / 2;
  const foot = h.y + h.h;
  // 頭の真上から始めて、天井があればその下
  const b: any = { x: cx - 12, y: foot - 28, w: 24, h: 24, vx: 0, vy: 0, g: 1, on: 0, onId: -1, bn: 0, st: how === 2 ? 3 : 2 };
  if (how === 2) {
    b.y = foot - 24;
    b.x += sweepX(s, lv, b, h.face * 20);
    b.vx = h.face * BOMB.ROLL;
    b.bn = 0;
  } else {
    b.y += sweepY(s, lv, b, -(BOMB.HEAD - 16), true);
    const v = how ? BOMB.HIGH : BOMB.FLAT;
    b.vx = h.face * v[0];
    b.vy = v[1];
  }
  return b;
}
/** 投げた先の点の列と、落ちる(受けやすい)場所。絵だけで使う */
export function aim(s: PlatState, lv: Level, h: Hero, how: Throw, max = 150): { pts: [number, number][]; end: [number, number]; ok: boolean } {
  const b = launch(s, lv, h, how);
  const pts: [number, number][] = [[b.x + 12, b.y + 12]];
  const mouths = s.e.filter((e) => e.t === 'ni_daruma' && e.ph === 0);
  for (let f = 0; f < max; f++) {
    moveBomb(s, lv, b);
    const p: [number, number] = [b.x + 12, b.y + 12];
    pts.push(p);
    if (b.bn || (how === 2 && f > 90)) return { pts, end: p, ok: true };
    if (b.y > lv.H * T) return { pts, end: p, ok: false };
    for (const e of mouths) if (near(p[0], p[1], e.mx, e.my, BOMB.SUCK)) return { pts, end: p, ok: true };
  }
  return { pts, end: pts[pts.length - 1], ok: true };
}
const near = (x: number, y: number, a: number, b: number, r: number): boolean => (x - a) * (x - a) + (y - b) * (y - b) <= r * r;

export function bombPad(i: 0 | 1, pad: Pad, k: Ctx): Pad {
  // 持っている間の↓は、ころがしの構え。しゃがんで止まらせない(すり抜け床を降りる A だけは通す)
  if (pad.y !== 1 || !heldBomb(k.s, i)) return pad;
  const h = k.s.h[i];
  const thin = (h.on === 1 && groundTile(k.lv, h) === TL.ONEWAY) || (h.on === 2 && k.s.e.find((e) => e.id === h.onId)?.solid === 2);
  if (thin && pad.pressed & BTN.A) return pad;
  return { ...pad, y: 0 };
}
export function bombMul(i: 0 | 1, k: Ctx, n: Ni): Mul {
  if (heldBomb(k.s, i)) return { run: 2.2 / 3.3, jump: 0.82 };
  return n.st[i] > 0 ? { run: 0.5 } : {};
}

export function bombControl(i: 0 | 1, h: Hero, p: Pad, k: Ctx, n: Ni): void {
  if (n.stC[i] > 0) n.stC[i]--;
  const b = heldBomb(k.s, i);
  if (b) {
    n.st[i] = 0;
    if (p.x) h.face = p.x;
    if (p.pressed & BTN.B && n.gd[i] === 0) throwBomb(k, i, h, b, throwOf(n.raw[i].y));
    return;
  }
  if (p.held & BTN.B && n.stC[i] === 0) {
    if (++n.st[i] === 1) k.fx('ni_kamae', h.x + h.w / 2, h.y, i);
    if (n.st[i] > BOMB.STANCE) {
      n.st[i] = 0;
      n.stC[i] = BOMB.STANCE_CD;
      k.fx('ni_tsukare', h.x + h.w / 2, h.y, i);
    }
  } else n.st[i] = 0;
}
function throwBomb(k: Ctx, i: 0 | 1, h: Hero, b: Ent, how: Throw): void {
  const q = launch(k.s, k.lv, h, how);
  b.x = q.x;
  b.y = q.y;
  b.vx = q.vx;
  b.vy = q.vy;
  b.st = q.st;
  b.bn = 0;
  b.on = 0;
  b.held = 0;
  b.next = 1 - i;
  b.by = i;
  b.hitT = 0;
  h.act = 'ni_nage';
  h.actT = 12;
  k.s.st.power[i]++;
  k.fx(how === 2 ? 'ni_korogasu' : how ? 'ni_taka' : 'ni_nage', b.x + 12, b.y + 12, i, h.face);
}
function take(k: Ctx, n: Ni, b: Ent, i: 0 | 1): void {
  const { s, lv } = k;
  const h = s.h[i];
  const late = b.lit && b.fuse <= BOMB.WARN;
  const from = b.x + 12;
  // のれんの中で受けたら、来た側へ押し戻す(火の気は通さない)
  for (const e of s.e) {
    if (e.t !== 'ni_noren' || !overlap(h, e, EPS)) continue;
    const left = from < e.x + e.w / 2;
    heroX(s, lv, i, left ? e.x - h.w - h.x : e.x + e.w - h.x, 1);
    e.only = i;
  }
  const first = !b.lit;
  b.st = 1;
  b.held = i + 1;
  b.next = -1;
  b.by = i;
  b.fuse = BOMB.FUSE;
  b.lit = 1;
  b.vx = b.vy = 0;
  n.st[i] = 0;
  n.gd[i] = 10;
  h.act = 'ni_uke';
  h.actT = 10;
  k.fx(first ? 'ni_hi' : 'ni_uke', from, b.y + 12, i, late ? 1 : 0);
  if (!first) k.stop(3);
  const g = b.gu >= 0 ? s.e.find((e) => e.id === b.gu) : null;
  if (g) takeGu(g, i, k);
  b.gu = -1;
}
/** 爆弾を失った。2人ともやられる */
export function dokan(k: Ctx, b: Ent, why = 'boom'): void {
  if (b.gone) return;
  const by = b.by as 0 | 1 | 2;
  b.gone = 1;
  if (by < 2) k.s.st.bakuha[by as 0 | 1]++;
  k.fx('ni_dokan', b.x + 12, Math.min(b.y + 12, k.lv.H * T - 8), by);
  k.kill(by === 1 ? 1 : 0, why, by);
}

export function stepBombs(k: Ctx, n: Ni): void {
  const { s, lv } = k;
  for (const b of bombs(s)) {
    if (b.hitT > 0) b.hitT--;
    const x0 = b.x;
    const y0 = b.y;
    if (b.held) {
      const h = s.h[b.held - 1];
      b.x = h.x + h.w / 2 - 12;
      b.y = h.y - 24;
      b.fuse--;
    } else if (b.st >= 2) {
      moveBomb(s, lv, b);
      for (const e of s.e) if (e.t === 'ni_belt' && b.on && overlap({ x: b.x + 11, y: b.y + 20, w: 2, h: 8 }, e)) b.vx = k.def(e).spd ?? 1.2;
      b.roll += b.vx / 12;
      const moved = Math.abs(b.x - x0) + Math.abs(b.y - y0);
      if (b.lit && moved < 0.5) b.fuse--;
      if (b.st === 2 && b.bn && !b.dn) {
        b.dn = 1;
        k.fx('ni_koton', b.x + 12, b.y + 24);
      }
    }
    if (b.st !== 2 || !b.bn) b.dn = 0;
    // 受ける・拾う・当たる
    if (!b.held)
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.gone || b.held || (b.next >= 0 && b.next !== i) || heldBomb(s, i)) continue;
        const cx = h.x + h.w / 2;
        const cy = h.y + h.h - BOMB.CHEST;
        if (n.st[i] > 0 && near(b.x + 12, b.y + 12, cx, cy, b.st === 0 ? 34 : BOMB.CATCH)) {
          take(k, n, b, i);
          b.x = h.x + h.w / 2 - 12;
          b.y = h.y - 24;
        } else if (b.st >= 2 && b.next === i && b.hitT === 0 && Math.abs(b.vx) + Math.abs(b.vy) > 1.4 && overlap(h, b, 3)) gotsun(k, n, b, i);
      }
    if (b.gone) continue;
    // 具をくっつけて運ぶ
    if (b.st >= 1 && b.gu < 0) {
      const g = s.e.find((e) => e.t === 'gu' && !e.gone && !e.lock && overlap(e, b));
      if (g) {
        if (b.held) takeGu(g, (b.held - 1) as 0 | 1, k);
        else {
          b.gu = g.id;
          k.fx('ni_petari', b.x + 12, b.y + 12);
        }
      }
    }
    if (b.gu >= 0) {
      const g = s.e.find((e) => e.id === b.gu);
      if (g) {
        g.x = b.x;
        g.y = b.y - 18;
      }
    }
    // だるまの口
    if (!b.held && b.st >= 2)
      for (const e of s.e)
        if (e.t === 'ni_daruma' && e.ph === 0 && near(b.x + 12, b.y + 12, e.mx, e.my, BOMB.SUCK)) {
          e.ph = 1;
          e.tm = 0;
          e.fx = b.x + 12;
          e.fy = b.y + 12;
          e.by = b.by;
          b.gone = 1;
          const g = b.gu >= 0 ? s.e.find((q) => q.id === b.gu) : null;
          if (g) takeGu(g, (b.by & 1) as 0 | 1, k);
          k.fx('ni_paku', e.mx, e.my, e.w);
          break;
        }
    if (b.gone) continue;
    if (b.lit) {
      if (b.fuse <= BOMB.WARN && b.fuse > 0 && b.fuse % (b.fuse > 45 ? 15 : 8) === 0) k.fx('ni_chichi', b.x + 12, b.y + 12, b.fuse);
      if (b.fuse <= 0) {
        dokan(k, b);
        continue;
      }
    }
    if (b.y > lv.H * T + 20) dokan(k, b);
    else if (!b.held && b.st >= 2) {
      const c = tileAt(lv, Math.floor((b.x + 12) / T), Math.floor((b.y + 18) / T));
      if (c === TL.LIQUID) dokan(k, b);
      else if (touchTile(lv, b, (q) => q >= TL.SPIKE_U && q <= TL.SPIKE_R, 7)) dokan(k, b);
    }
  }
}
/** 構えていない人に当たった。ごつん */
function gotsun(k: Ctx, n: Ni, b: Ent, i: 0 | 1): void {
  const h = k.s.h[i];
  const dir = b.vx ? (b.vx > 0 ? 1 : -1) : h.face;
  b.hitT = 40;
  if (b.st === 3) b.vx *= -0.2;
  else {
    b.vx *= -0.35;
    b.vy = -3.6;
    h.vx = dir * 2.6;
  }
  h.lock = Math.max(h.lock, BOMB.TUMBLE);
  h.noAir = BOMB.TUMBLE;
  h.pushT = 40;
  n.tum[i] = BOMB.TUMBLE;
  n.st[i] = 0;
  k.s.st.gan[i]++;
  k.fx('ni_gotsun', b.x + 12, b.y + 12, i, dir);
  k.stop(3);
}
