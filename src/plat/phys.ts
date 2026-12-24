// 当たり判定と移動。横と縦を別々に動かし、ぶつかる手前で止める。
// 主役どうしは「固い」: 横からは押し合い、上からは乗れる。
import { EPS, PUSH, T } from './consts.ts';
import { TL, isSolidCode, tileAt } from './level.ts';
import type { Level } from './level.ts';
import type { Body, Ent, Hero, PlatState } from './state.ts';

/** 直前の移動で何にぶつかったか(毎回上書きされる) */
export const hit = { kind: 0 as 0 | 1 | 2 | 3, tile: 0, ent: null as Ent | null };

/** 今のフレームで固い部品の一覧。step の最初に作り直す */
let solids: Ent[] = [];
export function setSolids(s: PlatState): void {
  solids = [];
  for (const e of s.e) if (e.solid && !e.gone && !e.off) solids.push(e);
}
export const getSolids = (): Ent[] => solids;

export function flipActive(s: PlatState, code: number): boolean {
  return (code === TL.FLIP_R && s.flip === 0) || (code === TL.FLIP_B && s.flip === 1);
}

/** 体が、いま実体になっている跳ね床に埋まっているか(埋まっている間は素通りさせる) */
function insideFlip(s: PlatState, lv: Level, b: Body): boolean {
  if (!s.rules.flip) return false;
  const x0 = Math.floor((b.x + EPS) / T);
  const x1 = Math.floor((b.x + b.w - EPS) / T);
  const y0 = Math.floor((b.y + EPS) / T);
  const y1 = Math.floor((b.y + b.h - EPS) / T);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (flipActive(s, tileAt(lv, x, y))) return true;
  return false;
}

/** 部品どうしの当たりを個別に外したいときの印(例: 自分が持っている物) */
function skipEnt(b: Body, e: Ent): boolean {
  if ((b as any) === e) return true;
  const h = b as any as Hero;
  if (h.hold !== undefined && h.hold === e.id) return true;
  // 片方にだけ固い部品
  if (e.only !== undefined && h.who !== undefined && e.only !== h.who) return true;
  // 相手がこの体に乗っている・持っている部品
  if ((b as any).id !== undefined && e.ownerId === (b as any).id) return true;
  return false;
}

/** 地形と固い部品だけを見て、横に d 動ける量 */
export function sweepX(s: PlatState, lv: Level, b: Body, d: number): number {
  hit.kind = 0;
  hit.ent = null;
  if (d === 0) return 0;
  const inF = insideFlip(s, lv, b);
  const y0 = Math.floor((b.y + EPS) / T);
  const y1 = Math.floor((b.y + b.h - EPS) / T);
  let lim = d;
  if (d > 0) {
    const edge = b.x + b.w;
    const c0 = Math.ceil((edge - EPS) / T);
    const c1 = Math.floor((edge + d - EPS) / T);
    outer: for (let c = c0; c <= c1; c++)
      for (let r = y0; r <= y1; r++) {
        const k = tileAt(lv, c, r);
        if (isSolidCode(k) || (!inF && flipActive(s, k))) {
          lim = Math.max(0, c * T - edge);
          hit.kind = 1;
          hit.tile = k;
          break outer;
        }
      }
    for (const e of solids) {
      if (e.solid !== 1 || e.y >= b.y + b.h - EPS || e.y + e.h <= b.y + EPS || skipEnt(b, e)) continue;
      const gap = e.x - edge;
      if (gap >= -EPS && gap < lim) {
        lim = gap < 0 ? 0 : gap;
        hit.kind = 2;
        hit.ent = e;
      }
    }
  } else {
    const edge = b.x;
    const c0 = Math.floor((edge + EPS) / T) - 1;
    const c1 = Math.floor((edge + d + EPS) / T);
    outer2: for (let c = c0; c >= c1; c--)
      for (let r = y0; r <= y1; r++) {
        const k = tileAt(lv, c, r);
        if (isSolidCode(k) || (!inF && flipActive(s, k))) {
          lim = Math.min(0, (c + 1) * T - edge);
          hit.kind = 1;
          hit.tile = k;
          break outer2;
        }
      }
    for (const e of solids) {
      if (e.solid !== 1 || e.y >= b.y + b.h - EPS || e.y + e.h <= b.y + EPS || skipEnt(b, e)) continue;
      const gap = edge - (e.x + e.w);
      if (gap >= -EPS && -gap > lim) {
        lim = gap < 0 ? 0 : -gap;
        hit.kind = 2;
        hit.ent = e;
      }
    }
  }
  return lim;
}

/** 地形と固い部品だけを見て、縦に d 動ける量。g はその体の重力の向き、drop はすり抜け降り中か */
export function sweepY(s: PlatState, lv: Level, b: Body, d: number, drop: boolean): number {
  hit.kind = 0;
  hit.ent = null;
  if (d === 0) return 0;
  const inF = insideFlip(s, lv, b);
  const x0 = Math.floor((b.x + EPS) / T);
  const x1 = Math.floor((b.x + b.w - EPS) / T);
  const oneway = !drop && d * b.g > 0; // すり抜け床は、落ちる向きのときだけ効く
  let lim = d;
  if (d > 0) {
    const edge = b.y + b.h;
    const r0 = Math.ceil((edge - EPS) / T);
    const r1 = Math.floor((edge + d - EPS) / T);
    outer: for (let r = r0; r <= r1; r++)
      for (let c = x0; c <= x1; c++) {
        const k = tileAt(lv, c, r);
        if (isSolidCode(k) || (!inF && flipActive(s, k)) || (oneway && k === TL.ONEWAY)) {
          lim = Math.max(0, r * T - edge);
          hit.kind = 1;
          hit.tile = k;
          break outer;
        }
      }
    for (const e of solids) {
      if (e.x >= b.x + b.w - EPS || e.x + e.w <= b.x + EPS || skipEnt(b, e)) continue;
      if (e.solid === 2 && (!oneway || b.g !== 1)) continue;
      const gap = e.y - edge;
      // 上からだけ乗れる床は、少しめり込んでいても拾う(動く床が上がってきたとき)
      if (gap >= (e.solid === 2 ? -6 : -EPS) && gap < lim) {
        lim = gap < 0 ? (e.solid === 2 ? gap : 0) : gap;
        hit.kind = 2;
        hit.ent = e;
      }
    }
  } else {
    const edge = b.y;
    const r0 = Math.floor((edge + EPS) / T) - 1;
    const r1 = Math.floor((edge + d + EPS) / T);
    outer2: for (let r = r0; r >= r1; r--)
      for (let c = x0; c <= x1; c++) {
        const k = tileAt(lv, c, r);
        if (isSolidCode(k) || (!inF && flipActive(s, k)) || (oneway && k === TL.ONEWAY)) {
          lim = Math.min(0, (r + 1) * T - edge);
          hit.kind = 1;
          hit.tile = k;
          break outer2;
        }
      }
    for (const e of solids) {
      if (e.x >= b.x + b.w - EPS || e.x + e.w <= b.x + EPS || skipEnt(b, e)) continue;
      if (e.solid === 2 && (!oneway || b.g !== -1)) continue;
      const gap = edge - (e.y + e.h);
      if (gap >= (e.solid === 2 ? -6 : -EPS) && -gap > lim) {
        lim = gap < 0 ? (e.solid === 2 ? -gap : 0) : -gap;
        hit.kind = 2;
        hit.ent = e;
      }
    }
  }
  return lim;
}

export const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, m = 0): boolean =>
  a.x + m < b.x + b.w && a.x + a.w - m > b.x && a.y + m < b.y + b.h && a.y + a.h - m > b.y;

export const anchored = (h: Hero): boolean => h.grab !== 0;
/** 主役どうしが固いか。章によっては重ならせる */
export const heroesSolid = (s: PlatState): boolean => !s.rules.ghost && !s.rules.mag && !s.h[0].gone && !s.h[1].gone && !(s.x.sky?.thru > 0) && !(s.x.portal?.thru > 0); // 穴の縁では、勢いよく飛んでいる間はすり抜ける。天地の縁では、すれ違う間と足裏がくっついている間はすり抜ける
/** 縄の章では、どちらかが空中にいる間は横と下からすり抜ける(釣り上げた相方が自分の体に引っかからないように)。頭には乗れる */
const passing = (s: PlatState): boolean => !!(s.rules.rope || s.rules.soft || s.rules.portal) && (!s.h[0].on || !s.h[1].on);

/** 主役 i を横に動かす。相方に当たれば押す。実際に動いた量を返す */
export function heroX(s: PlatState, lv: Level, i: 0 | 1, d: number, flags = 0): number {
  if (d === 0) return 0;
  const a = s.h[i];
  const b = s.h[(1 - i) as 0 | 1];
  let lim = sweepX(s, lv, a, d);
  let kind = hit.kind;
  const tile = hit.tile;
  const ent = hit.ent;
  // 押せる箱
  if (kind === 2 && ent && ent.push && !(flags & 2)) {
    const want = (d - lim) * ent.push;
    const moved = bodyX(s, lv, ent as any, want);
    if (moved !== 0) {
      ent.pushedBy = i + 1;
      ent.pushedF = s.f;
      if (!a.act || a.act === 'push') {
        a.act = 'push';
        a.actT = 4;
      }
      lim += moved;
    }
  }
  if (heroesSolid(s) && !(flags & 1) && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS && !passing(s)) {
    const dir = d > 0 ? 1 : -1;
    const gap = d > 0 ? b.x - (a.x + a.w) : a.x - (b.x + b.w);
    const reach = Math.abs(lim);
    if (gap >= -EPS && gap < reach) {
      let can = Math.max(0, gap);
      if (!anchored(b)) {
        const want = (reach - can) * (flags & 4 ? 1 : PUSH * massRatio(a, b));
        const was = b.on;
        const mv = Math.abs(heroX(s, lv, (1 - i) as 0 | 1, dir * want, flags | 1));
        can += mv;
        if (mv > 0.05 && !(flags & 4)) {
          s.st.pushes[i]++;
          if (a.on && !a.act) {
            a.act = 'push';
            a.actT = 4;
          } else if (a.act === 'push') a.actT = 4;
          if (was) b.pushT = 40; // 直後に落ちたら「押し出した」と数える
        }
      }
      if (can < reach) {
        lim = dir * can;
        kind = 3;
      }
    }
  }
  a.x += lim;
  hit.kind = kind;
  hit.tile = tile;
  hit.ent = ent;
  // 頭に乗っている相方も一緒に運ぶ
  if (lim !== 0 && b.on === 3 && !(flags & 8) && riding(s, (1 - i) as 0 | 1) && !anchored(b)) heroX(s, lv, (1 - i) as 0 | 1, lim, 1 | 8);
  return lim;
}

/** 重さの差による押しやすさ */
function massRatio(a: Hero, b: Hero): number {
  const m = (h: Hero) => [0.35, 1, 2.8][h.size + 1];
  const r = m(a) / m(b);
  return r > 1.5 ? 1.5 : r < 0.25 ? 0.25 : r;
}

/** 主役 i が相方の頭(重力が逆なら足の裏側)に乗っているか */
export function riding(s: PlatState, i: 0 | 1): boolean {
  const a = s.h[i];
  const b = s.h[1 - i];
  if (a.x >= b.x + b.w - EPS || a.x + a.w <= b.x + EPS) return false;
  const gap = a.g === 1 ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
  return gap > -2 && gap < 2;
}

/** 主役 i を縦に動かす。相方が上にいれば押し上げ、下にいれば乗る */
export function heroY(s: PlatState, lv: Level, i: 0 | 1, d: number, flags = 0): number {
  if (d === 0) {
    hit.kind = 0;
    return 0;
  }
  const a = s.h[i];
  const o = (1 - i) as 0 | 1;
  const b = s.h[o];
  const wasRiding = b.on === 3 && riding(s, o);
  let lim = sweepY(s, lv, a, d, a.drop > 0);
  let kind = hit.kind;
  const tile = hit.tile;
  const ent = hit.ent;
  if (heroesSolid(s) && !(flags & 1) && a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS) {
    const gap = d > 0 ? b.y - (a.y + a.h) : a.y - (b.y + b.h);
    const reach = Math.abs(lim);
    if (gap >= -EPS && gap < reach && (d * a.g > 0 || !passing(s))) {
      const g0 = Math.max(0, gap);
      if (d * a.g > 0) {
        // 相方の上に着地
        lim = d > 0 ? g0 : -g0;
        kind = 3;
      } else {
        // 下から突き上げる
        let can = g0;
        if (!anchored(b)) can += Math.abs(heroY(s, lv, o, (d > 0 ? 1 : -1) * (reach - g0), flags | 1));
        if (can < reach) {
          lim = (d > 0 ? 1 : -1) * can;
          kind = 3;
        }
      }
    }
  }
  a.y += lim;
  // 乗っている相方を連れて下りる
  if (wasRiding && lim * a.g > 0 && !(flags & 1) && !anchored(b)) heroY(s, lv, o, lim, 1);
  hit.kind = kind;
  hit.tile = tile;
  hit.ent = ent;
  return lim;
}

/** 部品(箱など)の移動。主役は押さない */
export function bodyX(s: PlatState, lv: Level, b: Body, d: number): number {
  if (d === 0) return 0;
  let lim = sweepX(s, lv, b, d);
  if ((b as any).solid === 1)
    for (let i = 0; i < 2; i++) {
      const h = s.h[i];
      if (h.gone || h.y >= b.y + b.h - EPS || h.y + h.h <= b.y + EPS || h.hold === (b as any).id) continue;
      const gap = d > 0 ? h.x - (b.x + b.w) : b.x - (h.x + h.w);
      if (gap >= -EPS && gap < Math.abs(lim)) {
        // 箱で相方を押す
        const want = Math.abs(lim) - Math.max(0, gap);
        const mv = Math.abs(heroX(s, lv, i as 0 | 1, d > 0 ? want : -want, 1 | 2));
        lim = (d > 0 ? 1 : -1) * (Math.max(0, gap) + mv);
      }
    }
  b.x += lim;
  if (lim !== 0 && (b as any).solid) carryRiders(s, lv, b as any, lim, 0);
  return lim;
}
export function bodyY(s: PlatState, lv: Level, b: Body, d: number): number {
  if (d === 0) return 0;
  let lim = sweepY(s, lv, b, d, false);
  const kind = hit.kind;
  const ent = hit.ent;
  const tile = hit.tile;
  if ((b as any).solid === 1)
    for (let i = 0; i < 2; i++) {
      const h = s.h[i];
      if (h.gone || h.x >= b.x + b.w - EPS || h.x + h.w <= b.x + EPS || h.hold === (b as any).id) continue;
      const gap = d > 0 ? h.y - (b.y + b.h) : b.y - (h.y + h.h);
      if (gap >= -EPS && gap < Math.abs(lim)) {
        lim = (d > 0 ? 1 : -1) * Math.max(0, gap); // 主役の頭の上で止まる
      }
    }
  b.y += lim;
  hit.kind = kind;
  hit.ent = ent;
  hit.tile = tile;
  return lim;
}

/** 部品 e が動いたとき、上に乗っている主役と箱を運ぶ */
export function carryRiders(s: PlatState, lv: Level, e: Ent, dx: number, dy: number): void {
  for (let i = 0; i < 2; i++) {
    const h = s.h[i as 0 | 1];
    if (h.gone) continue;
    if ((h.on === 2 && h.onId === e.id) || (h.grab === 1 && h.grabId === e.id) || (h.grab === 3 && h.grabId === e.id)) {
      if (dx) heroX(s, lv, i as 0 | 1, dx, 4);
      if (dy) heroY(s, lv, i as 0 | 1, dy);
    }
  }
  for (const b of s.e) {
    if (b === e || !b.body || b.gone || b.on !== 2 || b.onId !== e.id) continue;
    if (dx) bodyX(s, lv, b as any, dx);
    if (dy) bodyY(s, lv, b as any, dy);
  }
}

/**
 * 固い部品 e を動かす。乗っている人は運び、ぶつかった人は押す。
 * 押す先がなくて潰れた主役の番号をビットで返す(1=ミチ 2=ヅレ)
 */
export function moveSolid(s: PlatState, lv: Level, e: Ent, dx: number, dy: number): number {
  let crushed = 0;
  if (dx !== 0) {
    e.x += dx;
    const riders: boolean[] = [isRider(s.h[0], e), isRider(s.h[1], e)];
    for (let i = 0; i < 2; i++) {
      const h = s.h[i as 0 | 1];
      if (h.gone) continue;
      if (e.solid === 1 && overlap(h, e, EPS)) {
        const need = dx > 0 ? e.x + e.w - h.x : e.x - (h.x + h.w);
        const g0 = h.grab;
        h.grab = 0;
        const save = e.solid;
        e.solid = 0; // 自分にはぶつけない
        const mv = heroX(s, lv, i as 0 | 1, need, 4);
        e.solid = save;
        h.grab = g0;
        if (Math.abs(mv - need) > 1) crushed |= 1 << i;
      } else if (riders[i]) heroX(s, lv, i as 0 | 1, dx, 4);
    }
    for (const b of s.e) {
      if (b === e || !b.body || b.gone) continue;
      if (e.solid === 1 && b.solid === 1 && overlap(b, e, EPS)) {
        const save = e.solid;
        e.solid = 0;
        bodyX(s, lv, b as any, dx > 0 ? e.x + e.w - b.x : e.x - (b.x + b.w));
        e.solid = save;
      } else if (b.on === 2 && b.onId === e.id) bodyX(s, lv, b as any, dx);
    }
  }
  if (dy !== 0) {
    const riders: boolean[] = [isRider(s.h[0], e), isRider(s.h[1], e)];
    e.y += dy;
    for (let i = 0; i < 2; i++) {
      const h = s.h[i as 0 | 1];
      if (h.gone) continue;
      if (e.solid === 1 && overlap(h, e, EPS)) {
        const need = dy > 0 ? e.y + e.h - h.y : e.y - (h.y + h.h);
        const g0 = h.grab;
        h.grab = 0;
        e.solid = 0;
        const mv = heroY(s, lv, i as 0 | 1, need);
        e.solid = 1;
        h.grab = g0;
        if (Math.abs(mv - need) > 1) crushed |= 1 << i;
      } else if (riders[i]) {
        const save = e.solid;
        e.solid = 0;
        heroY(s, lv, i as 0 | 1, dy);
        e.solid = save;
      }
    }
    for (const b of s.e) {
      if (b === e || !b.body || b.gone) continue;
      if (b.on === 2 && b.onId === e.id) {
        const save = e.solid;
        e.solid = 0;
        bodyY(s, lv, b as any, dy);
        e.solid = save;
      }
    }
  }
  return crushed;
}
function isRider(h: Hero, e: Ent): boolean {
  if (h.gone) return false;
  return (h.on === 2 && h.onId === e.id) || (h.grab !== 0 && h.grabId === e.id);
}

/** 体の範囲に、条件に合うタイルがあるか */
export function touchTile(lv: Level, b: { x: number; y: number; w: number; h: number }, test: (code: number, tx: number, ty: number) => boolean, m = 0): boolean {
  const x0 = Math.floor((b.x + m) / T);
  const x1 = Math.floor((b.x + b.w - m) / T);
  const y0 = Math.floor((b.y + m) / T);
  const y1 = Math.floor((b.y + b.h - m) / T);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= lv.W || y >= lv.H) continue;
      if (test(lv.t[y * lv.W + x], x, y)) return true;
    }
  return false;
}

/** 体のすぐ隣(side: 1=右 -1=左)に固いものがあるか。あれば hit に入る */
export function wallAt(s: PlatState, lv: Level, b: Body, side: 1 | -1): boolean {
  const r = sweepX(s, lv, b, side * 1.5);
  return hit.kind !== 0 && Math.abs(r) < 1.5;
}
