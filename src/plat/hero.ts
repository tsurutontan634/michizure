// 主役の操作。走る・跳ぶ・しゃがむ・持つ・投げる・ふんばる。
import { BTN } from '../core/types.ts';
import type { Pad } from '../core/types.ts';
import { approach, clamp, sign } from '../core/dmath.ts';
import {
  ACC_A, ACC_G, BUFFER, COYOTE, DEC_A, DEC_G, EPS, GRAV_DN, GRAV_UP, HERO_H, HERO_W, ICE_ACC, ICE_DEC, JUMP, JUMP_CUT, MAX_FALL, RIDER_JUMP, RUN, T,
} from './consts.ts';
import { TL, isSolidCode, tileAt } from './level.ts';
import type { Level } from './level.ts';
import { flipActive, getSolids, heroX, heroY, heroesSolid, hit, overlap, riding, sweepY, wallAt } from './phys.ts';
import { RULES } from './reg.ts';
import type { Ctx } from './reg.ts';
import type { Ent, Hero, PlatState } from './state.ts';

export function newHero(x: number, footY: number, g: 1 | -1, who: 0 | 1): Hero {
  return {
    who,
    x: x - HERO_W / 2, y: g === 1 ? footY - HERO_H : footY - T, w: HERO_W, h: HERO_H,
    vx: 0, vy: 0, g, on: 0, onId: -1,
    face: 1, coy: 0, buf: 0, air: 0, jumped: 0, drop: 0, wall: 0, grab: 0, grabId: -1, hold: -1,
    lock: 0, noAir: 0, cd: 0, size: 0, pol: 1, emo: 0, emoT: 0, act: '', actT: 0, gone: 0, pushT: 0, slip: 0, clS: 0, clY: 0,
  };
}

/** 体格ごとの当たりの大きさ [幅, 高さ]。h.size は -1=ちび 0=なみ 1=でか(重さの縁で変わる) */
export const SIZE_BOX: [number, number][] = [[18, 22], [HERO_W, HERO_H], [56, 72]];
export const fullW = (h: Hero): number => SIZE_BOX[h.size + 1][0];
export const fullH = (h: Hero): number => SIZE_BOX[h.size + 1][1];

/** 体が固いものに埋まっていないか */
export function isFree(s: PlatState, lv: Level, b: { x: number; y: number; w: number; h: number }, self?: Hero): boolean {
  const x0 = Math.floor((b.x + EPS) / T);
  const x1 = Math.floor((b.x + b.w - EPS) / T);
  const y0 = Math.floor((b.y + EPS) / T);
  const y1 = Math.floor((b.y + b.h - EPS) / T);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const c = tileAt(lv, x, y);
      if (isSolidCode(c) || flipActive(s, c)) return false;
    }
  for (const e of getSolids()) if (e.solid === 1 && !e.gone && overlap(b, e, EPS) && !(self && self.hold === e.id)) return false;
  return true;
}

/** 足の位置を変えずに背の高さを変える。伸びる場所がなければ false */
export function setHeight(s: PlatState, lv: Level, i: 0 | 1, nh: number): boolean {
  const h = s.h[i];
  const d = nh - h.h;
  if (d === 0) return true;
  if (d < 0) {
    if (h.g === 1) h.y -= d;
    h.h = nh;
    return true;
  }
  const room = Math.abs(sweepY(s, lv, h, -h.g * d, true));
  if (room < d - EPS) return false;
  const o = (1 - i) as 0 | 1;
  if (s.h[o].on === 3 && riding(s, o)) {
    const mv = heroY(s, lv, o, -h.g * d, 1);
    if (Math.abs(mv) < d - EPS) return false;
  }
  if (h.g === 1) h.y -= d;
  h.h = nh;
  return true;
}

/**
 * 体の幅と高さを変える。足の位置と体の中心は保ち、壁に当たるなら横へずらす。
 * 入る場所がなければ何もせず false。
 */
export function setBody(s: PlatState, lv: Level, i: 0 | 1, nw: number, nh: number): boolean {
  const h = s.h[i];
  if (nw === h.w && nh === h.h) return true;
  const keep = { x: h.x, y: h.y, w: h.w, h: h.h };
  const cx = h.x + h.w / 2;
  const foot = h.g === 1 ? h.y + h.h : h.y;
  const put = (x: number, f: number): boolean => {
    h.w = nw;
    h.h = nh;
    h.x = x;
    h.y = h.g === 1 ? f - nh : f;
    return isFree(s, lv, h, h);
  };
  if (put(cx - nw / 2, foot)) return true;
  // 横にずらす → 足を少し浮かせる、の順に場所を探す
  const reach = Math.abs(nw - keep.w) / 2 + 2;
  for (let up = 0; up <= Math.max(0, nh - keep.h) + 2; up += 4)
    for (let d = 0; d <= reach; d += 2)
      for (const sg of [1, -1]) if (put(cx - nw / 2 + sg * d, foot - h.g * up)) return true;
  h.x = keep.x;
  h.y = keep.y;
  h.w = keep.w;
  h.h = keep.h;
  return false;
}

const DUCK_K = 0.62;
export const isDuck = (h: Hero): boolean => h.h < fullH(h) - 1;

/** 足元のタイル */
export function groundTile(lv: Level, h: Hero): number {
  const y = h.g === 1 ? Math.floor((h.y + h.h + 1) / T) : Math.floor((h.y - 1) / T);
  const mid = tileAt(lv, Math.floor((h.x + h.w / 2) / T), y);
  if (mid) return mid;
  const l = tileAt(lv, Math.floor((h.x + 2) / T), y);
  return l || tileAt(lv, Math.floor((h.x + h.w - 2) / T), y);
}

export function findEnt(s: PlatState, id: number): Ent | null {
  if (id < 0) return null;
  for (const e of s.e) if (e.id === id) return e;
  return null;
}

/** 入力から速度を決める(まだ動かさない) */
export function controlHero(i: 0 | 1, pad: Pad, k: Ctx): void {
  const { s, lv, fx } = k;
  const h = s.h[i];
  const o = s.h[1 - i];
  if (h.gone) return;
  const p: Pad = h.lock > 0 ? { ...pad, held: 0, pressed: 0, released: 0, x: 0, y: 0 } : pad;
  if (h.lock > 0) h.lock--;
  if (h.noAir > 0) h.noAir--;
  if (h.cd > 0) h.cd--;
  if (h.drop > 0) h.drop--;
  if (h.actT > 0 && --h.actT === 0) h.act = '';
  if (p.pressed & BTN.A) h.buf = BUFFER;
  else if (h.buf > 0) h.buf--;
  if (h.on) {
    h.coy = COYOTE;
    h.air = 0;
  } else {
    if (h.coy > 0) h.coy--;
    h.air++;
    s.st.air[i]++;
  }
  if (!p.held && h.on) s.st.idle[i]++;

  // エモート
  if (p.emote && (h.emo !== p.emote || h.emoT < 70)) {
    h.emo = p.emote;
    h.emoT = 90;
    s.st.emo[i]++;
    if (p.emote === 2) s.st.sorry[i]++;
    fx('emote', h.x + h.w / 2, h.y, i, p.emote);
  } else if (h.emoT > 0 && --h.emoT === 0) h.emo = 0;

  // 章の縁の力(C と、章によっては B)
  let ownB = false;
  // rules.main があれば、C はその縁だけに届く(縁が2つ重なる終章のため。'' ならどれにも届かない)
  const main = s.rules.main as string | undefined;
  const noC = main === undefined ? p : { ...p, held: p.held & ~BTN.C, pressed: p.pressed & ~BTN.C, released: p.released & ~BTN.C };
  for (const key in s.rules) if (s.rules[key] && RULES[key]?.control) ownB = !!RULES[key].control!(i, h, main === undefined || main === key ? p : noC, k) || ownB;
  let mr = 1;
  let mj = 1;
  let mgu = 1;
  let mgd = 1;
  let mac = 1;
  let mdc = 1;
  let cap = MAX_FALL;
  for (const key in s.rules)
    if (s.rules[key] && RULES[key]?.mul) {
      const m = RULES[key].mul!(i, h, k);
      mr *= m.run ?? 1;
      mj *= m.jump ?? 1;
      mgu *= m.gu ?? 1;
      mgd *= m.gd ?? 1;
      mac *= m.acc ?? 1;
      mdc *= m.dec ?? 1;
      if (m.cap !== undefined) cap = m.cap;
    }

  if (!ownB) baseB(i, h, p, k);

  // しゃがむ
  const wantDuck = h.on !== 0 && h.grab === 0 && p.y === h.g && (h.hold < 0 || !!findEnt(s, h.hold)?.duck); // duck=持ったまましゃがめる物
  if (wantDuck && !isDuck(h)) setHeight(s, lv, i, fullH(h) * DUCK_K);
  else if (!wantDuck && isDuck(h)) setHeight(s, lv, i, fullH(h));
  const duck = isDuck(h);

  // 横の速度
  if (p.x && h.grab === 0) h.face = p.x;
  const gt = h.on === 1 ? groundTile(lv, h) : 0;
  const ice = gt === TL.ICE;
  if (h.grab === 0) {
    const want = duck ? (wantDuck ? 0 : p.x * RUN * mr * 0.4) : p.x * RUN * mr; // 頭がつかえて立てない間も、はって出られる
    if (h.on) {
      const acc = ice ? ICE_ACC : h.slip ? 0.25 : ACC_G;
      const dec = ice ? ICE_DEC : h.slip ? 0.16 : DEC_G;
      if (want !== 0 && sign(h.vx) === sign(want) && Math.abs(h.vx) > Math.abs(want)) h.vx = approach(h.vx, want, dec * 0.5);
      else h.vx = approach(h.vx, want, want === 0 ? dec : acc);
      s.st.dist[i] += Math.abs(h.vx);
    } else {
      const ctl = h.noAir > 0 ? 0.25 : 1;
      if (want === 0) h.vx = approach(h.vx, 0, DEC_A * ctl * mdc);
      else if (sign(h.vx) === sign(want) && Math.abs(h.vx) > Math.abs(want)) h.vx = approach(h.vx, want, DEC_A * 0.4 * ctl * mdc);
      else h.vx = approach(h.vx, want, ACC_A * ctl * mac);
    }
  } else h.vx = 0;
  h.slip = 0;

  // ジャンプ
  if (h.buf > 0) {
    if (h.grab === 1) {
      // 壁つかまりからのジャンプ
      const away = p.x !== h.wall;
      h.grab = 0;
      h.clS = h.wall;
      h.clY = h.y;
      h.vy = -h.g * JUMP * 0.9 * mj;
      h.vx = away ? -h.wall * RUN * 1.05 : 0;
      if (away) h.face = (-h.wall || h.face) as 1 | -1;
      startJump(i, h, k, 'jump');
    } else if (h.grab === 3) {
      h.grab = 0;
      h.buf = 0;
      h.coy = 0;
      h.drop = 6;
    } else if (h.on || h.coy > 0) {
      const standOneway = (h.on === 1 && groundTile(lv, h) === TL.ONEWAY && !solidBelow(s, lv, h)) || (h.on === 2 && findEnt(s, h.onId)?.solid === 2);
      if (p.y === h.g && standOneway) {
        // すり抜けて降りる
        h.drop = 9;
        h.buf = 0;
        h.coy = 0;
        h.on = 0;
        h.vy = h.g * 1.5;
        if (isDuck(h)) setHeight(s, lv, i, fullH(h));
      } else if (!duck || setHeight(s, lv, i, fullH(h))) {
        const carrying = o.on === 3 && riding(s, (1 - i) as 0 | 1);
        const held = findEnt(s, h.hold);
        h.grab = 0;
        h.vy = -h.g * JUMP * mj * (carrying ? RIDER_JUMP : 1) * (held ? held.jumpMul ?? 0.92 : 1);
        // 動く床の勢いをもらう
        const base = h.on === 2 ? findEnt(s, h.onId) : null;
        if (base) {
          h.vx += (base.dx ?? 0) * 0.8;
          if ((base.dy ?? 0) * h.g < 0) h.vy += base.dy * 0.6;
        }
        if (h.on === 3) {
          s.st.heads[i]++;
          fx('headstep', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
          if (!o.on && !o.grab) o.vy += o.g * 1.6; // 踏み台にされた方は、少し蹴り落とされる
          o.act = 'stomped';
          o.actT = 10;
        }
        startJump(i, h, k, h.on === 3 ? 'jump_boost' : 'jump');
      }
    }
  }
  // 早く離すと低くなる
  if (h.jumped && !(p.held & BTN.A)) {
    if (h.vy * h.g < -3) h.vy *= JUMP_CUT;
    h.jumped = 0;
  }
  if (h.vy * h.g >= 0) h.jumped = 0;

  // 重力
  if (h.grab === 0) {
    const up = h.vy * h.g < 0;
    let gr = up ? GRAV_UP * mgu : GRAV_DN * mgd;
    if (!h.on && Math.abs(h.vy) < 1 && p.held & BTN.A) gr *= 0.6; // 頂点で少しだけ浮く
    h.vy += gr * h.g;
    if (h.vy * h.g > cap) h.vy = cap * h.g;
  } else h.vy = 0;
}

function solidBelow(s: PlatState, lv: Level, h: Hero): boolean {
  const y = h.g === 1 ? Math.floor((h.y + h.h + 1) / T) : Math.floor((h.y - 1) / T);
  for (let x = Math.floor((h.x + EPS) / T); x <= Math.floor((h.x + h.w - EPS) / T); x++) {
    const c = tileAt(lv, x, y);
    if (isSolidCode(c) || flipActive(s, c)) return true;
  }
  return false;
}

function startJump(i: 0 | 1, h: Hero, k: Ctx, name: string): void {
  h.on = 0;
  h.coy = 0;
  h.buf = 0;
  h.jumped = 1;
  k.s.st.jumps[i]++;
  k.fx(name, h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
  for (const key in k.s.rules) if (k.s.rules[key] && RULES[key]?.onJump) RULES[key].onJump!(i, h, k);
}

/** B の基本動作: 持つ・投げる。何も無ければ地面でふんばる */
function baseB(i: 0 | 1, h: Hero, p: Pad, k: Ctx): void {
  const { s, fx } = k;
  const cur = findEnt(s, h.hold);
  if (h.hold >= 0 && !cur) h.hold = -1;
  if (cur) {
    if (p.pressed & BTN.B) throwHeld(i, h, cur, p, k);
    return;
  }
  if (p.pressed & BTN.B) {
    const e = nearCarry(s, h);
    if (e) {
      if (e.held) {
        // 相方の手から奪う
        const q = s.h[e.held - 1];
        q.hold = -1;
      }
      e.held = i + 1;
      h.hold = e.id;
      e.vx = 0;
      e.vy = 0;
      e.on = 0;
      e.takenF = s.f;
      fx(e.flying ? 'catch' : 'grab', h.x + h.w / 2, h.y, i);
      e.flying = 0;
      h.act = 'take';
      h.actT = 8;
      return;
    }
  }
  if (h.grab === 2) {
    if (!(p.held & BTN.B) || !h.on || (h.on === 3 && !riding(s, i))) h.grab = 0; // 頭の上でふんばっていても、相方がどいたら落ちる
  } else if (h.grab === 0 && h.on && p.held & BTN.B && !isDuck(h)) {
    h.grab = 2;
    h.grabId = h.on === 2 ? h.onId : -1;
    h.vx = 0;
    fx('brace', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
  }
}

function nearCarry(s: PlatState, h: Hero): Ent | null {
  let best: Ent | null = null;
  let bd = 1e9;
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h / 2;
  for (const e of s.e) {
    if (!e.carry || e.gone) continue;
    const r = e.reach ?? 16;
    if (e.x > h.x + h.w + r || e.x + e.w < h.x - r || e.y > h.y + h.h + r * 0.7 || e.y + e.h < h.y - r * 1.4) continue;
    const dx = e.x + e.w / 2 - cx;
    const dy = e.y + e.h / 2 - cy;
    const d = dx * dx + dy * dy - (dx * h.face > 0 ? 200 : 0);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

export function throwHeld(i: 0 | 1, h: Hero, e: Ent, p: Pad, k: Ctx): void {
  h.hold = -1;
  e.held = 0;
  e.flying = 1;
  e.thrownBy = i + 1;
  const pow = e.throwPow ?? 1;
  if (p.y === h.g) {
    // 足元に置く
    e.vx = h.vx * 0.3 + h.face * 0.8;
    e.vy = 0;
    e.flying = 0;
  } else if (p.y === -h.g) {
    e.vx = h.vx * 0.5 + h.face * 1.2 * pow;
    e.vy = -h.g * 11 * pow;
  } else {
    e.vx = h.face * 6.6 * pow + h.vx * 0.5;
    e.vy = -h.g * 5.6 * pow;
  }
  h.act = 'throw';
  h.actT = 14;
  k.fx('throw', h.x + h.w / 2, h.y, i);
}

/** 速度に従って動かし、着地や壁を調べる */
export function moveHero(i: 0 | 1, k: Ctx): void {
  const { s, lv, fx } = k;
  const h = s.h[i];
  if (h.gone) return;
  if (h.pushT > 0) h.pushT--;
  for (const key in s.rules) if (s.rules[key] && RULES[key]?.move?.(i, h, k)) return;
  if (h.grab === 0) {
    // 横
    const want = h.vx;
    let mv = heroX(s, lv, i, want);
    if (Math.abs(mv) < Math.abs(want) - EPS) {
      const kind = hit.kind;
      const soft = kind === 3;
      // 足先が角にかすっただけなら、少し持ち上げて越えさせる
      if (kind === 1 && !h.on && h.vy * h.g > -2 && stepUp(s, lv, h, i, want - mv)) mv = want;
      else if (kind === 2 && hit.ent?.push && Math.abs(mv) > 0.02) h.vx = want; // 箱を押している間は、勢いを殺さない
      else if (!soft) h.vx = 0;
      else h.vx *= 0.7;
    }
    // ベルトコンベア
    if (h.on === 1) {
      const gt = groundTile(lv, h);
      if (gt === TL.CONV_L) heroX(s, lv, i, -1.7 * h.g);
      else if (gt === TL.CONV_R) heroX(s, lv, i, 1.7 * h.g);
    }
    // 縦
    const vy = h.vy;
    let my = heroY(s, lv, i, vy);
    let kind = hit.kind;
    const ent = hit.ent;
    if (kind && vy * h.g < 0 && kind === 1 && Math.abs(vy) > 1.5) {
      // 天井の角にぶつかったら、横へ少しずらして抜けさせる
      if (cornerSlip(s, lv, h, i)) {
        my += heroY(s, lv, i, vy - my);
        kind = hit.kind;
      }
    }
    if (kind && vy * h.g > 0) {
      if (!h.on && h.air > 6) fx(Math.abs(vy) > 8.6 ? 'land_hard' : 'land', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
      if (kind === 3 && h.on !== 3) {
        s.st.heads[i]++;
        if (h.air > 6) fx('headstep', h.x + h.w / 2, h.g === 1 ? h.y + h.h : h.y, i);
        s.h[1 - i].act = 'stomped';
        s.h[1 - i].actT = 10;
      }
      h.on = kind as 1 | 2 | 3;
      h.onId = kind === 2 && ent ? ent.id : -1;
      h.vy = 0;
    } else {
      h.on = 0;
      h.onId = -1;
      if (kind && vy * h.g < 0) {
        if (kind === 3) h.vy *= 0.5;
        else {
          if (Math.abs(vy) > 3) fx('bonk', h.x + h.w / 2, h.g === 1 ? h.y : h.y + h.h, i);
          h.vy = 0;
        }
      }
    }
  }
  // 触れている壁
  h.wall = 0;
  if (!h.on || h.grab === 1) {
    if (wallAt(s, lv, h, 1)) h.wall = 1;
    else if (wallAt(s, lv, h, -1)) h.wall = -1;
  }
}

function stepUp(s: PlatState, lv: Level, h: Hero, i: 0 | 1, rest: number): boolean {
  const y0 = h.y;
  const x0 = h.x;
  for (let k = 1; k <= 7; k++) {
    h.y = y0 - h.g * k;
    h.x = x0 + clamp(rest, -3, 3);
    if (isFree(s, lv, h, h) && !(heroesSolid(s) && overlap(h, s.h[1 - i], EPS))) {
      if (h.vy * h.g < 0) h.vy = 0;
      return true;
    }
  }
  h.x = x0;
  h.y = y0;
  return false;
}
function cornerSlip(s: PlatState, lv: Level, h: Hero, i: 0 | 1): boolean {
  const x0 = h.x;
  const first = h.vx >= 0 ? 1 : -1;
  for (let k = 1; k <= 8; k++)
    for (const sg of [first, -first]) {
      h.x = x0 + sg * k;
      const up = { x: h.x, y: h.y + (h.g === 1 ? -4 : 4), w: h.w, h: h.h };
      if (isFree(s, lv, up, h) && isFree(s, lv, h, h) && !(heroesSolid(s) && overlap(h, s.h[1 - i], EPS))) return true;
    }
  h.x = x0;
  return false;
}
