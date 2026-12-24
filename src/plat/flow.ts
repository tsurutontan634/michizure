// 灯籠(チェックポイント)、道連れ、復活、クリア
import { clone, rndInt } from '../core/state.ts';
import type { Fx } from '../core/types.ts';
import { DEAD_LINK, DEAD_TIME, HERO_H, HERO_W, T } from './consts.ts';
import { getLevel } from './level.ts';
import type { Rules } from './level.ts';
import { newHero, setBody } from './hero.ts';
import { ENTS, RULES } from './reg.ts';
import type { Ctx } from './reg.ts';
import type { Ent, PlatState } from './state.ts';

/** 地図の定義から部品の値を作る。区画に型があれば、その番号の位置に置く */
export function makeEnt(k: Ctx, di: number, id: number): Ent {
  const d = k.lv.ents[di];
  const n = k.s.pat[d.sec] ?? 0;
  const q = d.pos ? d.pos[n % d.pos.length] : null;
  const at = q ? { ...d, x: d.x + q[0] * T, y: d.y + q[1] * T } : d;
  const e: Ent = { t: d.t, id, x: at.x, y: at.y, w: T, h: T, solid: 0, d: di, sec: d.sec, ...(ENTS[d.t].make?.(at as any, k.lv) ?? {}) };
  if (d.only !== undefined) e.only = d.only;
  if (d.pats) {
    e.off = d.pats.includes(n) ? 0 : 1;
    if (e.off) e.solid = 0;
  }
  return e;
}
/** 区画 si の型を選び直し、その区画の部品を置き直す。直前と同じ型は選ばない */
export function rollPattern(k: Ctx, si: number): void {
  const { s, lv } = k;
  const n = lv.secs[si].pats;
  if (n <= 1) return;
  const old = s.pat[si];
  let p = rndInt(s, old < 0 ? n : n - 1);
  if (old >= 0 && p >= old) p++;
  s.pat[si] = p;
  for (let j = 0; j < s.e.length; j++) {
    const e = s.e[j];
    if (e.d < 0 || e.sec !== si) continue;
    const d = lv.ents[e.d];
    if (d.pats || d.pos) s.e[j] = makeEnt(k, e.d, e.id);
    ENTS[e.t].pattern?.(s.e[j], p, k);
  }
}

/** 今の部品の状態を、復活用に取っておく */
export function saveCp(s: PlatState): void {
  s.$cp = clone({ e: s.e, nid: s.nid, flip: s.flip, rules: s.rules, x: s.x, swap: s.swap });
  s.guCp = s.gu;
}

/** 2人とも灯籠に触れた */
export function reachLantern(k: Ctx, si: number): void {
  const { s, lv } = k;
  if (si <= s.sec && si !== 0) return;
  s.sec = si;
  s.fails = 0;
  for (const e of s.e) if (e.t === 'lantern' && e.si <= si) e.lit = 3;
  applyRules(k, lv.secs[si].rules);
  saveCp(s);
}

/** 縁を切り替える。新しく有効になったものだけ start を呼ぶ */
export function applyRules(k: Ctx, next: Rules): void {
  const { s } = k;
  const prev = s.rules;
  const same = JSON.stringify(prev) === JSON.stringify(next);
  if (same) return;
  s.rules = { ...next };
  if (!next.rope) s.rope = null;
  for (let i = 0; i < 2; i++) {
    const g = next.sky && i === 1 ? -1 : 1;
    if (!next.sky && prev.sky) s.h[i].g = g as 1 | -1;
    if (!next.size && s.h[i].size !== 0) {
      s.h[i].size = 0;
      setBody(s, k.lv, i as 0 | 1, HERO_W, HERO_H);
    }
  }
  for (const key in next) if (next[key] && !prev[key]) RULES[key]?.start?.(k);
  k.fx('swap', s.h[0].x, s.h[0].y);
}

export function placeHeroes(s: PlatState): void {
  const lv = getLevel(s.id);
  const sp = lv.secs[s.sec].spawn;
  for (let i = 0; i < 2; i++) {
    const g = s.rules.sky && i === 1 ? -1 : 1;
    const h = newHero(sp[i].x, sp[i].y, g as 1 | -1, i as 0 | 1);
    h.pol = i === 0 ? 1 : -1;
    // 区画の右側にいるなら左を向く
    if (sp[i].x > sp[1 - i].x && sp[i].x - sp[1 - i].x < T * 4 && s.sec === 0) h.face = -1;
    s.h[i as 0 | 1] = h;
  }
}

export function startRules(k: Ctx): void {
  for (const key in k.s.rules) if (k.s.rules[key]) RULES[key]?.start?.(k);
}

/** 主役がやられた。相方も道連れになる */
export function killHero(k: Ctx, i: 0 | 1, why: string, by?: 0 | 1 | 2): void {
  const { s, fx } = k;
  if (s.over || s.clearT > 0) return;
  const h = s.h[i];
  const cx = h.x + h.w / 2;
  const cy = h.y + h.h / 2;
  if (s.dead) {
    if (s.dead.t === 0 && s.dead.who !== i) s.dead.who = 2; // 同じ瞬間に2人とも
    return;
  }
  for (const key in s.rules) if (s.rules[key] && RULES[key]?.save?.(i, why, k)) return;
  s.dead = { t: 0, who: i, why, x: cx, y: cy };
  // 押し出された直後の落下は、押した側のせい
  const shoved = by === undefined && h.pushT > 0;
  const fault = by ?? (shoved ? 1 - i : i);
  if (shoved) s.st.shove[1 - i]++;
  if (fault !== 2) {
    s.st.blame[fault]++;
    if (s.deaths > 0 && s.rt < 180) s.st.fastDie[fault]++;
  }
  fx('die', cx, cy, i, why === 'lava' ? 1 : 0);
}

/** やられ演出を進める。終わったら復活させる */
export function stepDead(k: Ctx): void {
  const { s, fx } = k;
  const d = s.dead!;
  d.t++;
  if (d.t === DEAD_LINK && d.who !== 2) {
    const o = s.h[1 - d.who];
    fx('michizure', o.x + o.w / 2, o.y + o.h / 2, d.x, d.y);
    fx('pop', o.x + o.w / 2, o.y + o.h / 2, 1 - d.who);
  } else if (d.t === DEAD_LINK) {
    const o = s.h[1];
    fx('pop', o.x + o.w / 2, o.y + o.h / 2, 1);
  }
  if (d.t >= DEAD_TIME) {
    s.fails++;
    respawn(k);
  }
}

export function respawn(k: Ctx): void {
  const { s, fx } = k;
  const c = clone(s.$cp);
  s.e = c.e;
  s.nid = c.nid;
  s.flip = c.flip;
  s.rules = c.rules;
  s.x = c.x;
  s.swap = c.swap;
  s.sig = {};
  s.rope = null;
  s.gu = s.guCp;
  s.dead = null;
  s.clearT = 0;
  s.stop = 0;
  s.stopP = [0, 0];
  s.deaths++;
  s.rt = 0;
  rollPattern(k, s.sec);
  placeHeroes(s);
  startRules(k);
  fx('respawn', s.h[0].x + 13, s.h[0].y + 17, 0);
  fx('respawn', s.h[1].x + 13, s.h[1].y + 17, 1);
}

/** 一時停止の「灯籠からやり直す」。だれのせいにもしない */
export function respawnNow(s: PlatState, fx: Fx): void {
  if (s.over) return;
  const lv = getLevel(s.id);
  const k = { s, lv, pads: [], fx, kill: () => {}, stop: () => {}, sig: () => 0, spawn: () => ({}), def: () => ({ t: '' }) } as unknown as Ctx;
  respawn(k);
}
