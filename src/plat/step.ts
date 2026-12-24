// アクションの1フレーム
import type { Fx, Pads } from '../core/types.ts';
import { CLEAR_HOLD, T } from './consts.ts';
import { TL, getLevel } from './level.ts';
import type { EntDef } from './level.ts';
import { controlHero, findEnt, moveHero } from './hero.ts';
import { killHero, makeEnt, placeHeroes, rollPattern, saveCp, startRules, stepDead } from './flow.ts';
import { heroX, heroesSolid, overlap, riding, setSolids, touchTile } from './phys.ts';
import { ENTS, RULES } from './reg.ts';
import type { Ctx } from './reg.ts';
import type { Ent, PlatState, PlatStats } from './state.ts';
import './ents/all.ts';
import './rules/all.ts';

const NO_DEF: EntDef = { t: '' };
const NO_FX: Fx = () => {};

export function newStats(): PlatStats {
  const z = (): [number, number] => [0, 0];
  return { blame: z(), jumps: z(), heads: z(), pushes: z(), shove: z(), dist: z(), power: z(), gu: z(), air: z(), first: z(), idle: z(), wait: z(), onjin: z(), fastDie: z(), callMiss: z(), sorry: z(), emo: z() };
}

function makeCtx(s: PlatState, pads: Pads, fx: Fx): Ctx {
  const lv = getLevel(s.id);
  const k: Ctx = {
    s,
    lv,
    pads,
    fx,
    kill: (i, why, by) => killHero(k, i, why, by),
    stop: (n) => {
      if (n > s.stop) s.stop = n;
    },
    sig: (ch) => (ch === undefined ? 0 : s.sig[ch] ?? 0),
    spawn: (t, props) => {
      const e: Ent = { t, id: s.nid++, x: 0, y: 0, w: T, h: T, solid: 0, d: -1, sec: s.sec, ...props };
      s.e.push(e);
      return e;
    },
    def: (e) => (e.d >= 0 ? lv.ents[e.d] : NO_DEF),
  };
  return k;
}

/** ステージを最初の状態で作る */
export function initPlat(id: string, seed: number): PlatState {
  const lv = getLevel(id);
  const s: PlatState = {
    id, f: 0, rng: seed >>> 0, t: 0, h: [null as any, null as any], e: [], nid: 1, sig: {},
    rules: { ...lv.secs[0].rules }, flip: 0, pat: lv.secs.map((q) => (q.pats > 1 ? -1 : 0)), swap: 0, rope: null, sec: 0, $cp: null, dead: null, clearT: 0, over: 0,
    deaths: 0, fails: 0, rt: 0, skips: 0, gu: 0, guCp: 0, shakeT: 0, stop: 0, stopP: [0, 0], st: newStats(), x: {},
  };
  const k = makeCtx(s, [] as any, NO_FX);
  lv.ents.forEach((d, di) => {
    if (!ENTS[d.t]) throw new Error(`${id}: 部品 '${d.t}' は登録されていない`);
    s.e.push(makeEnt(k, di, s.nid++));
  });
  lv.secs.forEach((q) => rollPattern(k, q.i));
  placeHeroes(s);
  startRules(k);
  saveCp(s);
  return s;
}

/** 途中の区画から始める(作るとき・検証用) */
export function jumpToSection(s: PlatState, si: number): void {
  const lv = getLevel(s.id);
  s.sec = si;
  s.rules = { ...lv.secs[si].rules };
  s.rope = null;
  for (const e of s.e) if (e.t === 'lantern' && e.si <= si) e.lit = 3;
  placeHeroes(s);
  startRules(makeCtx(s, [] as any, NO_FX));
  saveCp(s);
}

/** どうしても越えられない2人のために、次の灯籠まで進める。最後の区画ならステージを終える */
export function skipSection(s: PlatState, fx: Fx): void {
  if (s.over) return;
  s.skips++;
  s.fails = 0;
  s.dead = null;
  s.clearT = 0;
  s.stop = 0;
  s.stopP = [0, 0];
  if (s.sec >= getLevel(s.id).secs.length - 1) {
    s.over = 1;
    return;
  }
  jumpToSection(s, s.sec + 1);
  s.h.forEach((h, i) => fx('respawn', h.x + h.w / 2, h.y + h.h / 2, i));
}

/** すり抜けた末に体が重なったまま着地したら、少しずつ離す */
function separate(k: Ctx): void {
  const [a, b] = k.s.h;
  if (!heroesSolid(k.s) || !a.on || !b.on || !overlap(a, b, 1)) return;
  const dir = a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1;
  if (!a.grab) heroX(k.s, k.lv, 0, -dir * 1.2, 1);
  if (!b.grab) heroX(k.s, k.lv, 1, dir * 1.2, 1);
}

export function stepPlat(s: PlatState, pads: Pads, fx: Fx): void {
  const k = makeCtx(s, pads, fx);
  const { lv } = k;
  s.f++;
  if (s.over) return;
  s.t++;
  s.rt++;
  if (s.stop > 0 && !s.dead) {
    s.stop--;
    for (let i = 0; i < 2; i++) s.stopP[i] |= pads[i].pressed;
    return;
  }
  if (s.stopP[0] || s.stopP[1]) {
    const late = (i: 0 | 1) => ({ ...pads[i], pressed: pads[i].pressed | s.stopP[i] });
    k.pads = [late(0), late(1)];
    s.stopP = [0, 0];
  }
  setSolids(s);
  if (s.dead) {
    stepDead(k);
    return;
  }

  // 信号
  const sig: Record<string, number> = {};
  for (const e of s.e) {
    const ty = ENTS[e.t];
    if (ty.on && !e.off && ty.on(e, k)) {
      const ch = k.def(e).ch ?? e.ch;
      if (ch !== undefined) sig[ch] = (sig[ch] ?? 0) + 1;
    }
  }
  s.sig = sig;

  // 部品
  const n = s.e.length;
  for (let j = 0; j < n; j++) {
    const e = s.e[j];
    if (!e.gone && !e.off) ENTS[e.t].step?.(e, k);
  }
  setSolids(s);

  // 主役
  for (const key in s.rules) if (s.rules[key]) RULES[key]?.pre?.(k);
  for (const key in s.rules) if (s.rules[key] && RULES[key]?.pad) k.pads = [RULES[key].pad!(0, k.pads[0], k), RULES[key].pad!(1, k.pads[1], k)];
  controlHero(0, k.pads[0], k);
  controlHero(1, k.pads[1], k);
  for (const key in s.rules) if (s.rules[key]) RULES[key]?.force?.(k);
  // 乗られている方を先に動かす
  if (s.h[0].on === 3 && riding(s, 0)) {
    moveHero(1, k);
    moveHero(0, k);
  } else {
    moveHero(0, k);
    moveHero(1, k);
  }
  for (const key in s.rules) if (s.rules[key]) RULES[key]?.post?.(k);
  separate(k);

  // 持っている物は頭の上に
  for (let i = 0; i < 2; i++) {
    const h = s.h[i];
    const e = findEnt(s, h.hold);
    if (!e) continue;
    e.x = h.x + h.w / 2 - e.w / 2;
    e.y = h.g === 1 ? h.y - e.h + 2 : h.y + h.h - 2;
    e.vx = h.vx;
    e.vy = 0;
  }

  // 触れたもの
  for (let j = 0; j < s.e.length; j++) {
    const e = s.e[j];
    const f = ENTS[e.t].touch;
    if (!f || e.gone || e.off) continue;
    for (let i = 0; i < 2; i++) {
      const h = s.h[i];
      if (!h.gone && !e.gone && overlap(h, e)) f(e, h, i as 0 | 1, k);
    }
  }

  // 危ない地形と、世界の外
  for (let i = 0; i < 2; i++) {
    const h = s.h[i];
    if (h.gone) continue;
    if (h.y > lv.H * T + 30 || h.y + h.h < -T * 14 || (h.g === -1 && h.y + h.h < -30)) {
      k.kill(i as 0 | 1, 'fall');
      continue;
    }
    let why = '';
    touchTile(lv, h, (c, tx, ty) => {
      if (c < TL.SPIKE_U || c > TL.LIQUID) return false;
      const x = tx * T;
      const y = ty * T;
      const r =
        c === TL.SPIKE_U ? { x: x + 5, y: y + 14, w: 22, h: 18 }
        : c === TL.SPIKE_D ? { x: x + 5, y, w: 22, h: 18 }
        : c === TL.SPIKE_L ? { x: x + 14, y: y + 5, w: 18, h: 22 }
        : c === TL.SPIKE_R ? { x, y: y + 5, w: 18, h: 22 }
        : { x, y: y + 10, w: T, h: T - 10 };
      if (!overlap(h, r)) return false;
      why = c === TL.LIQUID ? 'lava' : 'spike';
      return true;
    });
    if (why) k.kill(i as 0 | 1, why);
  }

  // ゴール: 2人とも鳥居の中
  if (!s.dead) {
    let m = 0;
    for (const e of s.e) if (e.t === 'goal' && !e.off) m |= e.in;
    if (m === 3) {
      if (++s.clearT >= CLEAR_HOLD) {
        s.over = 1;
        fx('goal', s.h[0].x, s.h[0].y);
      }
    } else s.clearT = 0;
  }

  if (s.e.some((e) => e.gone)) s.e = s.e.filter((e) => !e.gone);
}
