// 4章の風と、風で動く物(風車・大鐘)
import { approach } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { carriedBy, dropCarry, isBig, isTiny, kiteStart, sheltered, sizeOf_, windOn } from '../rules/size.ts';

/** 風の強さ [ちび, なみ] px/f。なみ は、踏ん張って歩いても 強風で0.5、突風で2 ずつ下がる */
export const KAZE = { kyo: [5, 3.8], toppu: [5, 5.3], fue: [4, 1.6], tako: [5, 3.8] } as Record<string, [number, number]>;
/** 突風の周期 */
export const GUST = { on: 120, off: 150, warn: 40 };

function isOn(e: Ent, k: Ctx): boolean {
  const d = k.def(e);
  if (d.ch !== undefined && k.sig(d.ch) < (d.need ?? 1)) return false;
  if ((d.mode ?? 'kyo') !== 'toppu') return true;
  const t = e.tm % (GUST.on + GUST.off);
  return t >= GUST.off;
}
registerEnt('sz_kaze', {
  make: (d) => ({ w: T * (d.w ?? 6), h: T * (d.h ?? 6), solid: 0, tm: d.phase ?? 0, lit: 0, warn: 0, pow: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    const z = sizeOf_(s);
    const mode = d.mode ?? 'kyo';
    const dir = d.dir ?? 1;
    // 突風の周期は、その区画に着くまで進まない(着いたときは必ず凪から)
    if (mode !== 'toppu' || s.sec >= e.sec) e.tm++;
    const was = e.lit;
    e.lit = isOn(e, k) ? 1 : 0;
    e.warn = mode === 'toppu' && !e.lit && e.tm % (GUST.on + GUST.off) >= GUST.off - GUST.warn ? 1 : 0;
    e.pow = approach(e.pow, e.lit, 0.08);
    if (e.lit && !was && mode === 'toppu') k.fx('sz_toppu', e.x + e.w / 2, e.y + e.h / 2, dir);
    if (e.lit && !was && mode === 'up') k.fx('sz_updraft', e.x + e.w / 2, e.y + e.h);
    if (!e.lit || !z) return;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || h.size === 1 || !overlap(h, e) || z.ball?.who === i) continue;
      const held = carriedBy(s, i) >= 0;
      if (mode === 'up') {
        if (held) continue;
        // このあと重力が足されるので、その分だけ強めに
        if (isTiny(h)) h.vy = approach(h.vy, -3.8, 1);
        else if (h.vy > 0.92) h.vy = Math.max(0.92, h.vy - 1);
        z.vis[i] = 3;
        continue;
      }
      if (held) {
        if (mode === 'tako') kiteStart(k);
        else if (mode !== 'fue' && ++z.wh >= 20) {
          dropCarry(k, dir * 4, -2.5);
          k.fx('sz_tobasare', h.x + h.w / 2, h.y, i);
        }
        continue;
      }
      if (z.glide[i]) continue;
      const v = KAZE[mode][isTiny(h) ? 0 : 1];
      if (mode === 'fue') windOn(s, i, dir * v, isTiny(h) ? 0.3 : 0.1, 0.12);
      else if (sheltered(s, i, dir)) z.shel[i] = 1;
      else windOn(s, i, dir * v, 0.35);
    }
  },
});
registerEnt('sz_fusha', {
  // 風車。90f のうち45f は羽根が通り道をふさぐ。当たると跳ね返されて落ちる
  make: (d) => ({ x: d.x, y: d.y, w: T, h: T * (d.h ?? 6), solid: 0, tm: d.phase ?? 0, shut: 0 }),
  step(e, k) {
    const cyc = k.def(e).every ?? 90;
    e.tm++;
    e.shut = e.tm % cyc < cyc / 2 ? 0 : 1;
  },
  touch(e, h, i, k) {
    const z = sizeOf_(k.s);
    if (!e.shut || !z || isBig(h)) return;
    if (z.glide[i] || h.vx > 0.5) {
      z.glide[i] = 0;
      z.fly[i] = null;
      h.vx = -3.5;
      h.vy = -3;
      h.noAir = 30;
      k.fx('sz_fusha_hit', h.x + h.w / 2, h.y + h.h / 2, i);
    }
  },
});
registerEnt('sz_kane', {
  // 大鐘。飛んできた ちび が当たると鳴り、信号を出しっぱなしにする。文字の位置が中心
  make: (d) => {
    const r = (d.r ?? 1.5) * T;
    return { x: d.x + T / 2 - r, y: d.y + T / 2 - r, w: r * 2, h: r * 2, solid: 0, r, st: 0, sw: 0 };
  },
  step(e) {
    if (e.sw > 0) e.sw--;
  },
  touch(e, h, i, k) {
    const z = sizeOf_(k.s);
    if (!isTiny(h) || !z || e.sw > 60) return;
    e.sw = 120;
    e.st = 1;
    z.glide[i] = 0;
    z.fly[i] = null;
    h.vx = -1.5;
    h.vy = -3;
    k.stop(8);
    k.fx('sz_kane', e.x + e.r, e.y + e.r, i);
  },
  on: (e) => !!e.st,
});
