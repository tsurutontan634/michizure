// 4章の、重さで動く大きな仕掛け(溜めバネ・重さシーソー・天秤ゴンドラ・鍋のふた・投球線・秤と行司)
import { approach, clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { isFree } from '../hero.ts';
import { moveSolid, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { sizeOf_ } from '../rules/size.ts';

/** 体の重さ。1・3・5 */
export const kg = (h: Hero): number => 3 + h.size * 2;
/** 高さ h タイルまで上がる初速 */
const vFor = (size: number, h: number): number => Math.sqrt(2 * [0.3, 0.46, 0.55][size + 1] * h * T) + 0.2;
export function launch(k: Ctx, i: 0 | 1, tiles: number): void {
  const h = k.s.h[i];
  h.grab = 0;
  h.vy = -vFor(h.size, tiles);
  h.on = 0;
  h.coy = h.buf = 0;
  h.jumped = 0;
  h.air = 0;
  k.fx('sz_launch', h.x + h.w / 2, h.y + h.h, i, tiles);
}
/** 部品 e の上にいる人(頭の上の人も含める)のビット */
function onTop(e: Ent, k: Ctx): number {
  let m = 0;
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    const o = k.s.h[1 - i];
    if (h.gone) continue;
    if (h.on === 2 && h.onId === e.id) m |= 1 << i;
    else if (h.on === 3 && o.on === 2 && o.onId === e.id) m |= 1 << i;
  }
  return m;
}
const load = (m: number, k: Ctx): number => (m & 1 ? kg(k.s.h[0]) : 0) + (m & 2 ? kg(k.s.h[1]) : 0);
const child = (k: Ctx, id: number): Ent => k.s.e.find((q) => q.id === id)!;

registerEnt('sz_ita', {
  // シーソーやゴンドラの板。親が動かす。落ちてきた勢いを覚える
  step(e, k) {
    e.slam = 0;
    e.who = -1;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const was = e['v' + i] ?? 0;
      if (h.on === 2 && h.onId === e.id) {
        if (was > 5) {
          e.slam = was;
          e.who = i;
        }
        e['v' + i] = 0;
      } else e['v' + i] = overlap({ x: h.x, y: h.y, w: h.w, h: h.h + 18 }, e) ? Math.max(h.vy, 0) : 0;
    }
  },
});
registerEnt('sz_bane', {
  // 溜めバネ。でか が30f乗ると縮みきる。乗っている人の重さが減った瞬間に跳ね上げる
  make: (d) => ({ x: d.x, y: d.y + T - 22, w: T * 2, h: 12, solid: 2, by: d.y + T - 22, c: 0, t0: 0, dx: 0, dy: 0 }),
  step(e, k) {
    const d = k.def(e);
    const z = sizeOf_(k.s);
    const m = onTop(e, k);
    if (e.t0 > 0) e.t0--;
    let shot = -1;
    if (z) for (const i of [0, 1] as const) if (m & (1 << i) && z.ch[i] === 0 && z.dr[i] < 0) shot = i;
    if (shot >= 0 && e.c > 5) {
      const full = e.c >= 30;
      const up = d.big ? (full ? 12 : 5) : full ? 9.5 : 5;
      for (const i of [0, 1] as const) if (m & (1 << i)) launch(k, i, up);
      if (full) k.stop(4);
      e.t0 = 24;
      e.c = 0;
      moveSolid(k.s, k.lv, e, 0, e.by - e.y);
      e.y = e.by;
      return;
    }
    let big = false;
    for (const i of [0, 1] as const) if (m & (1 << i) && k.s.h[i].size === 1) big = true;
    if (big && e.c === 0) k.fx('sz_bane_nobi', e.x + T, e.y);
    const c0 = e.c;
    e.c = big ? Math.min(30, e.c + 1) : Math.max(0, e.c - 3);
    if (e.c === 30 && c0 < 30) k.fx('sz_bane_ok', e.x + T, e.y);
    const y = e.by + (e.c / 30) * 14;
    e.dy = y - e.y;
    if (e.dy) moveSolid(k.s, k.lv, e, 0, e.dy);
  },
});
registerEnt('sz_shiso', {
  // 重さシーソー。文字が左端の支点の高さ。端の差は2タイル。でか か漬物石が落ちてくると、反対側を打ち上げる
  make: (d) => ({ w: T * 6, h: 12, solid: 0, py: d.y, tilt: d.left ? 1 : -1, l: -1, r: -1 }),
  step(e, k) {
    const { s } = k;
    if (e.l < 0) {
      e.l = k.spawn('sz_ita', { x: e.x, y: e.py + e.tilt * T, w: T * 3, h: 12, solid: 2, kind: 'sis' }).id;
      e.r = k.spawn('sz_ita', { x: e.x + T * 3, y: e.py - e.tilt * T, w: T * 3, h: 12, solid: 2, kind: 'sis' }).id;
      return;
    }
    const P = [child(k, e.l), child(k, e.r)];
    const w = P.map((p) => {
      let n = load(onTop(p, k), k);
      for (const b of s.e) if (b.t === 'sz_tsuke' && b.on === 2 && b.onId === p.id) n += 5;
      return n;
    });
    let hit = -1;
    let v = 0;
    let heavy = false;
    for (const j of [0, 1]) {
      if (P[j].slam > 5) {
        hit = j;
        v = P[j].slam;
        heavy = s.h[P[j].who as 0 | 1].size === 1;
      }
      for (const b of s.e) if (b.t === 'sz_tsuke' && b.slam > 0 && b.on === 2 && b.onId === P[j].id) {
        hit = j;
        v = b.slam;
        heavy = true;
      }
    }
    let want = w[0] === w[1] ? e.tilt : w[0] > w[1] ? 1 : -1;
    // 支点の近くを歩く間は、板が水平に近づく(反対側へ歩いて渡れるように)。残った段差は、足をのせ替える
    const px = e.x + T * 3;
    let ends = 0;
    let near = 0;
    for (const h of s.h) for (const j of [0, 1]) {
      if (h.gone || h.on !== 2 || h.onId !== P[j].id) continue;
      const dx = h.x + h.w / 2 - px;
      if (Math.abs(dx) < T) near++;
      else ends++;
      const q = P[1 - j];
      if ((j ? dx < 0 : dx > 0) && q.y < P[j].y && h.vy >= 0 && isFree(s, k.lv, { x: h.x, y: q.y - h.h, w: h.w, h: h.h }, h)) {
        h.y = q.y - h.h;
        h.onId = q.id;
      }
    }
    if (near && !ends && !s.e.some((b) => b.t === 'sz_tsuke' && b.on === 2 && (b.onId === e.l || b.onId === e.r))) want = 0;
    const t0 = e.tilt;
    // 打ち上げは、板が動く前に決める
    if (hit >= 0 && v > 5) {
      const far = P[1 - hit];
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.on === 2 && h.onId === far.id) launch(k, i, heavy && h.size < 0 ? 12.5 : 4);
      }
      k.fx('sz_batan', e.x + e.w / 2, e.py, heavy ? 1 : 0);
      if (heavy) k.stop(4);
    }
    e.tilt = approach(e.tilt, hit >= 0 ? (hit ? -1 : 1) : want, hit >= 0 ? 0.6 : want ? 0.05 : 0.1);
    const dy = (e.tilt - t0) * T;
    if (dy) {
      moveSolid(s, k.lv, P[0], 0, dy);
      moveSolid(s, k.lv, P[1], 0, -dy);
    }
  },
});
registerEnt('sz_gon', {
  // 天秤ゴンドラ。文字が後ろの皿の左端・つり合いの高さ。sep=皿の間 to=進む距離 spd amp=上下の幅(すべてタイル、spd は px/f)
  make: (d) => ({ w: T * ((d.sep ?? 10) + 3), h: 14, solid: 0, bx: d.x, by: d.y, u: 0, go: 0, a: -1, b: -1, ya: 0 }),
  step(e, k) {
    const d = k.def(e);
    const sep = (d.sep ?? 10) * T;
    if (e.a < 0) {
      e.a = k.spawn('sz_ita', { x: e.bx, y: e.by, w: T * 3, h: 14, solid: 2, kind: 'gon' }).id;
      e.b = k.spawn('sz_ita', { x: e.bx + sep, y: e.by, w: T * 3, h: 14, solid: 2, kind: 'gon' }).id;
      return;
    }
    const A = child(k, e.a);
    const B = child(k, e.b);
    const ma = onTop(A, k);
    const mb = onTop(B, k);
    if (!e.go) {
      if (ma && mb) {
        e.go = 1;
        k.fx('platform', e.bx + sep / 2, e.by);
      } else return;
    }
    const to = (d.to ?? 58) * T;
    const u = Math.min(to, e.u + (d.spd ?? 1.2));
    const dx = u - e.u;
    e.u = u;
    e.x += dx;
    // 片方だけに2人が乗っても、軽い側の皿は空のまま上がりきる
    const diff = clamp((load(ma, k) - load(mb, k)) / 4, -1, 1);
    const y = approach(e.ya, diff * (d.amp ?? 4) * T, 3);
    const dy = y - e.ya;
    e.ya = y;
    for (const [p, q] of [[A, dy], [B, -dy]] as const) {
      p.dx = dx;
      p.dy = q;
      if (dx) moveSolid(k.s, k.lv, p, dx, 0);
      if (q) moveSolid(k.s, k.lv, p, 0, q);
    }
  },
  on: (e) => !!e.go,
});
registerEnt('sz_futa', {
  // 鍋のふた。下から勢いよく(速さ8以上で)ぶつかると、突き破れる。破ると信号
  make: (d) => ({ w: T * (d.w ?? 26), h: T * (d.h ?? 1), solid: 1, st: 0, hx: 0, tb: 0 }),
  step(e, k) {
    if (e.st) {
      if (e.tb < 200) e.tb++;
      return;
    }
    for (const h of k.s.h) {
      if (h.gone || h.vy > -8 || h.x + h.w < e.x || h.x > e.x + e.w) continue;
      const gap = h.y - (e.y + e.h);
      if (gap > -8 && gap < -h.vy + 4) {
        e.st = 1;
        e.solid = 0;
        e.hx = h.x + h.w / 2;
        k.fx('sz_futa', e.hx, e.y + e.h / 2, e.w);
        k.stop(8);
        return;
      }
    }
  },
  on: (e) => !!e.st,
});
registerEnt('sz_sen', { make: (d) => ({ x: d.x, y: d.y, w: T * (d.w ?? 3), h: T, solid: 0 }) }); // 投球線。計算は rules/size-grab.ts

registerEnt('sz_gyoji', {
  // 行司の札。lx rx=左右の秤の左端(行司からのタイル) cards=[[左,右],…](-1 0 1) times=[f,…]
  // 秤は自分で作る(sz_hakari)。間違えると足元が抜ける。全部合うと信号
  make: (d) => ({ x: d.x - T / 2, y: d.y - T, w: T * 2, h: T * 2, solid: 0, n: -1, tm: 0, ph: 0, L: -1, R: -1, lh: -1, st: 0, gy: d.y + T }),
  step(e, k) {
    const d = k.def(e);
    const cards = d.cards as [number, number][];
    if (e.L < 0) {
      for (const [key, off] of [['L', d.lx ?? -5], ['R', d.rx ?? 4]] as const)
        e[key] = k.spawn('sz_hakari', { x: e.x + T / 2 + off * T, y: e.gy, w: T * 3, h: 14, solid: 1, open: 0, kg: 0, ok: 0 }).id;
      return;
    }
    const H = [child(k, e.L), child(k, e.R)];
    const m = H.map((q) => onTop(q, k));
    H.forEach((q, j) => {
      q.kg = load(m[j], k);
      if (q.open > 0 && --q.open === 0) q.solid = 1;
    });
    if (e.st) return;
    if (e.tm > 0) e.tm--;
    if (e.ph === 0) {
      // 1人ずつ乗るまで始まらない
      if ((m[0] === 1 && m[1] === 2) || (m[0] === 2 && m[1] === 1)) {
        e.ph = 1;
        e.n = -1;
        e.tm = 40;
        k.fx('sz_gyoji', e.x + T, e.y, 0);
      }
      return;
    }
    if (e.ph === 1) {
      // 札を上げる前の間
      if (e.tm > 0) return;
      e.n++;
      if (e.n >= cards.length) {
        e.st = 1;
        k.fx('sz_gyoji', e.x + T, e.y, 3);
        return;
      }
      e.ph = 2;
      e.tm = (d.times as number[])[e.n] ?? 100;
      k.fx('sz_gyoji', e.x + T, e.y, 1);
      return;
    }
    if (e.ph === 2) {
      const want = cards[e.n];
      const hs = [0, 1].map((j) => (m[j] === 1 ? k.s.h[0] : m[j] === 2 ? k.s.h[1] : null));
      const ok = [0, 1].map((j) => hs[j]?.size === want[j]);
      H.forEach((q, j) => (q.ok = ok[j] ? 1 : 0));
      if (e.tm > 0) {
        if (e.tm % 20 === 0) k.fx('tick', e.x + T, e.y);
        return;
      }
      if (ok[0] && ok[1]) {
        e.ph = 1;
        e.tm = 26;
        k.fx('sz_gyoji', e.x + T, e.y, 2);
      } else {
        e.ph = 0;
        H.forEach((q, j) => {
          if (ok[j]) return;
          q.open = 90;
          q.solid = 0;
          k.fx('sz_ochi', q.x + q.w / 2, q.y);
        });
      }
    }
  },
  on: (e) => !!e.st,
});
registerEnt('sz_hakari', {});
