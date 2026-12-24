// 全章で使う基本の部品。位置は地図の文字の左上(px)が d.x, d.y に入ってくる。
import { approach, clamp, dcos, dsin, len, TAU } from '../../core/dmath.ts';
import { EPS, GRAV_DN, MAX_FALL, T } from '../consts.ts';
import { TL, isSolidCode, tileAt } from '../level.ts';
import type { EntDef } from '../level.ts';
import { bodyX, bodyY, hit, moveSolid, overlap } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, Hero } from '../state.ts';
import { reachLantern } from '../flow.ts';

type D = EntDef & { x: number; y: number };
/** 体の重さ。なみ=1。ちび・でかは重さの縁の 1:3:5 */
export const heroWeight = (h: Hero): number => (h.size < 0 ? 1 / 3 : h.size > 0 ? 5 / 3 : 1);

/** 折れ線の道(タイル単位)を、px の点の列と長さにする。定義ごとに1回だけ計算する */
interface PathInfo { pts: [number, number][]; seg: number[]; total: number }
export function pathOf(d: EntDef): PathInfo {
  if (d.$path) return d.$path;
  const pts: [number, number][] = [[0, 0], ...((d.path ?? []) as [number, number][]).map((p) => [p[0] * T, p[1] * T] as [number, number])];
  if (d.mode === 'cycle') pts.push([0, 0]);
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = len(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    total += l;
  }
  return (d.$path = { pts, seg, total });
}
export function pathAt(p: PathInfo, u: number): [number, number] {
  let r = u;
  for (let i = 0; i < p.seg.length; i++) {
    if (r <= p.seg[i] || i === p.seg.length - 1) {
      const t = p.seg[i] > 0 ? clamp(r / p.seg[i], 0, 1) : 0;
      return [p.pts[i][0] + (p.pts[i + 1][0] - p.pts[i][0]) * t, p.pts[i][1] + (p.pts[i + 1][1] - p.pts[i][1]) * t];
    }
    r -= p.seg[i];
  }
  return [0, 0];
}

/** 道の上の位置 e.u を1フレーム進める。mode ごとの動き方はここだけ */
export function advancePath(e: Ent, d: EntDef, k: Ctx, riders: number): void {
  const p = pathOf(d);
  const spd = d.spd ?? 1.5;
  const wait = d.wait ?? 30;
  if (p.total === 0) return;
  switch (d.mode ?? 'pingpong') {
    case 'cycle':
      e.u += spd;
      if (e.u >= p.total) e.u -= p.total;
      break;
    case 'sig': {
      const on = k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv;
      e.u = approach(e.u, on ? p.total : 0, on ? spd : d.back ?? spd);
      break;
    }
    case 'once':
      if (!e.go && (d.ch !== undefined ? k.sig(d.ch) >= (d.need ?? 1) : riders >= (d.need ?? 1))) {
        e.go = 1;
        k.fx('platform', e.x, e.y);
      }
      if (e.go) e.u = approach(e.u, p.total, spd);
      break;
    case 'ride': {
      // 乗っている人数が足りている間だけ進む
      const on = riders >= (d.need ?? 1);
      if (on) e.wt = wait;
      else if (e.wt > 0) e.wt--;
      if (on) e.u = approach(e.u, p.total, spd);
      else if (e.wt === 0) e.u = approach(e.u, 0, d.back ?? spd);
      break;
    }
    default:
      // 往復。ch があれば、その信号が出ている間だけ動く
      if (d.ch !== undefined && k.sig(d.ch) >= (d.need ?? 1) === !!d.inv) break;
      if (e.wt > 0) {
        e.wt--;
        break;
      }
      e.u += spd * e.dir;
      if (e.u >= p.total) {
        e.u = p.total;
        e.dir = -1;
        e.wt = wait;
      } else if (e.u <= 0) {
        e.u = 0;
        e.dir = 1;
        e.wt = wait;
      }
  }
}
const pathInit = (d: D) => {
  const p = pathOf(d);
  const ph = d.phase ?? 0; // 0〜1。往復のときは 0〜0.5 が行き、0.5〜1 が帰り
  if ((d.mode ?? 'pingpong') === 'pingpong') return { u: (ph <= 0.5 ? ph * 2 : 2 - ph * 2) * p.total, dir: ph < 0.5 ? 1 : -1, wt: 0, go: 0 };
  if (d.mode === 'cycle') return { u: ph * p.total, dir: 1, wt: 0, go: 0 };
  return { u: 0, dir: 1, wt: 0, go: 0 };
};

export function ridersOf(e: Ent, k: Ctx): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const h = k.s.h[i];
    if (h.gone) continue;
    if (h.on === 2 && h.onId === e.id) n++;
    else if (h.on === 3) {
      const o = k.s.h[1 - i];
      if (o.on === 2 && o.onId === e.id) n++;
    }
  }
  return n;
}
export function weightOn(e: Ent, k: Ctx): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const h = k.s.h[i];
    if (h.gone) continue;
    if (h.on === 2 && h.onId === e.id) n += heroWeight(h);
    else if (h.on === 3) {
      const o = k.s.h[1 - i];
      if (o.on === 2 && o.onId === e.id) n += heroWeight(h);
    }
  }
  for (const b of k.s.e) if (b.body && b.on === 2 && b.onId === e.id && !b.held) n += b.mass ?? 1;
  return n;
}
function crushKill(c: number, k: Ctx, why = 'crush'): void {
  if (c & 1) k.kill(0, why);
  if (c & 2) k.kill(1, why);
}

// ── 灯籠・ゴール・具 ──
registerEnt('lantern', {
  make: (d) => ({ x: d.x + T / 2 - 12, y: d.y - 16, w: 24, h: 48, solid: 0, si: d.si, lit: d.si === 0 ? 3 : 0 }),
  step(e, k) {
    if (e.lit === 3) return;
    const q = k.lv.secs[e.si];
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      const cx = h.x + h.w / 2;
      if (e.lit & (1 << i) || cx < e.x - 14 || cx > e.x + e.w + 14) continue;
      // 天地の縁では、天井の人も同じ列でともせる(同じ区画の中にいれば)
      if (k.s.rules.sky ? h.y + h.h < q.y - T || h.y > q.y + q.h + T : h.y + h.h < e.y - T * 5 || h.y > e.y + e.h + T * 0.5) continue;
      if (!e.lit) k.s.st.first[i]++;
      e.lit |= 1 << i;
      if (e.lit !== 3) k.fx('lantern1', e.x + 12, e.y, i);
    }
    if (e.lit === 1 || e.lit === 2) k.s.st.wait[2 - e.lit]++;
    if (e.lit === 3) {
      k.fx('lantern2', e.x + 12, e.y);
      reachLantern(k, e.si);
    }
  },
});
registerEnt('goal', {
  // 鳥居。文字の位置が足元の中央。幅3タイル、高さ3タイル
  make: (d) => ({ x: d.x - T, y: d.y - T * 2, w: T * 3, h: T * 3, solid: 0, in: 0, sky: d.sky ? 1 : 0 }),
  step(e, k) {
    let m = 0;
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      if (overlap(h, e, 6)) m |= 1 << i;
    }
    if (m === 1 || m === 2) k.s.st.wait[2 - m]++;
    e.in = m;
  },
});
registerEnt('gu', {
  make: (d) => ({ x: d.x + 4, y: d.y + 4, w: 24, h: 24, solid: 0, n: d.n }),
  touch: (e, _h, i, k) => takeGu(e, i, k),
});
/** 具を i が拾う。体で触れる以外の拾い方(投げた爆弾、ロボの拳など)でも使う */
export function takeGu(e: Ent, i: 0 | 1, k: Ctx): void {
  if (e.gone || e.off) return;
  e.gone = 1;
  k.s.gu |= 1 << e.n;
  k.s.st.gu[i]++;
  k.fx('gu', e.x + 12, e.y + 12, i, e.n);
}

// ── 足場 ──
registerEnt('spring', {
  // dir: 跳ね返す向き。pow: 12=約5タイル 14.5=約7タイル 17=約10タイル
  make: (d) => {
    const dir = d.dir ?? 'U';
    const g = dir === 'U' ? { x: d.x + 2, y: d.y + 18, w: T - 4, h: 14 } : dir === 'D' ? { x: d.x + 2, y: d.y, w: T - 4, h: 14 } : dir === 'L' ? { x: d.x + 18, y: d.y + 2, w: 14, h: T - 4 } : { x: d.x, y: d.y + 2, w: 14, h: T - 4 };
    return { ...g, solid: 0, t0: 0 };
  },
  step(e, k) {
    if (e.t0 > 0) e.t0--;
    const d = k.def(e);
    for (const b of k.s.e) {
      if (!b.body || b.held || b.gone || !overlap(b as any, e)) continue;
      springKick(b as any, d, 0.95);
      e.t0 = 14;
      k.fx('spring', e.x + e.w / 2, e.y);
    }
  },
  touch(e, h, i, k) {
    const d = k.def(e);
    const dir = d.dir ?? 'U';
    if ((dir === 'U' && h.vy < -1) || (dir === 'D' && h.vy > 1) || h.grab === 1) return;
    h.grab = 0;
    springKick(h, d, 1);
    h.on = 0;
    h.coy = 0;
    h.jumped = 0;
    if (dir === 'L' || dir === 'R') h.noAir = 14;
    e.t0 = 14;
    k.fx('spring', e.x + e.w / 2, e.y, i);
  },
});
function springKick(b: Hero, d: EntDef, m: number): void {
  const pow = (d.pow ?? 14.5) * m;
  switch (d.dir ?? 'U') {
    case 'U': b.vy = -pow; break;
    case 'D': b.vy = pow; break;
    case 'L': b.vx = -pow * 0.8; b.vy = -b.g * 5.5; break;
    case 'R': b.vx = pow * 0.8; b.vy = -b.g * 5.5; break;
  }
}
registerEnt('crumble', {
  // 乗ると崩れる1タイルの床。delay 後に崩れ、back 後に戻る(0なら戻らない)
  make: (d) => ({ w: T * (d.w ?? 1), h: d.full ? T : 14, solid: d.full ? 1 : 2, st: 0, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.st === 0) {
      if (ridersOf(e, k) > 0) {
        e.st = 1;
        e.tm = d.delay ?? 26;
        k.fx('crumble', e.x + e.w / 2, e.y);
      }
    } else if (e.st === 1) {
      if (--e.tm <= 0) {
        e.st = 2;
        e.tm = d.back ?? 150;
        e.solid = 0;
        k.fx('break', e.x + e.w / 2, e.y + 8, 0, e.w);
      }
    } else if (d.back !== 0 && --e.tm <= 0) {
      const box = { x: e.x, y: e.y, w: e.w, h: e.h };
      if (!overlap(k.s.h[0], box) && !overlap(k.s.h[1], box)) {
        e.st = 0;
        e.solid = d.full ? 1 : 2;
      }
    }
  },
});
registerEnt('brk', {
  // 壊れるブロック。爆発・パンチ・大岩・大きな体の落下で壊れる。hp で耐久
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 1, hp: d.hp ?? 1 }),
  smash(e, k, power) {
    e.hp -= power;
    if (e.hp <= 0) {
      e.gone = 1;
      e.solid = 0;
      k.fx('break', e.x + e.w / 2, e.y + e.h / 2, 1, e.w);
    } else k.fx('crumble', e.x + e.w / 2, e.y + e.h / 2);
  },
});
registerEnt('mover', {
  // 動く床。w=幅(タイル) path=[[dx,dy],…](最初の位置からのタイル数) spd(px/フレーム) wait(端で止まる) mode: pingpong cycle sig once ride
  // full:true で上下左右とも固い箱(h タイル)。それ以外は上からだけ乗れる薄い床
  make: (d) => {
    const u = pathInit(d);
    const [dx, dy] = pathAt(pathOf(d), u.u);
    return { ...u, bx: d.x, by: d.y, x: d.x + dx, y: d.y + dy, w: T * (d.w ?? 3), h: d.full ? T * (d.h ?? 1) : 14, solid: d.full ? 1 : 2, dx: 0, dy: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    const u0 = e.u;
    advancePath(e, d, k, ridersOf(e, k));
    const [px, py] = pathAt(pathOf(d), e.u);
    const nx = e.bx + px;
    const ny = e.by + py;
    e.dx = nx - e.x;
    e.dy = ny - e.y;
    if (u0 === e.u && e.dx === 0 && e.dy === 0) return;
    crushKill(moveSolid(k.s, k.lv, e, e.dx, e.dy), k);
  },
});
registerEnt('fall', {
  // 乗ると少し揺れて落ちる床。back 後に戻る
  make: (d) => ({ w: T * (d.w ?? 2), h: 14, solid: 2, st: 0, tm: 0, bx: d.x, by: d.y, vv: 0, dx: 0, dy: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.dy = 0;
    if (e.st === 0) {
      if (ridersOf(e, k) >= (d.need ?? 1)) {
        e.st = 1;
        e.tm = d.delay ?? 22;
        k.fx('crumble', e.x + e.w / 2, e.y);
      }
    } else if (e.st === 1) {
      if (--e.tm <= 0) {
        e.st = 2;
        e.tm = 100;
        e.vv = 0;
      }
    } else if (e.st === 2) {
      e.vv = Math.min(e.vv + 0.35, 8);
      e.dy = e.vv;
      moveSolid(k.s, k.lv, e, 0, e.vv);
      if (--e.tm <= 0) {
        e.st = 3;
        e.tm = d.back ?? 90;
        e.solid = 0;
      }
    } else if (d.back !== 0 && --e.tm <= 0) {
      e.x = e.bx;
      e.y = e.by;
      e.solid = 2;
      e.st = 0;
      k.fx('smoke', e.x + e.w / 2, e.y);
    }
  },
});
registerEnt('pan', {
  // 天秤リフト。同じ pair の2枚が組。重い方が下がり、軽い方が上がる。range=上下に動く幅(タイル)
  make: (d) => ({ w: T * (d.w ?? 3), h: 14, solid: 2, by: d.y, pos: 0, wgt: 0, dx: 0, dy: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.wgt = weightOn(e, k);
    let o: Ent | null = null;
    for (const q of k.s.e) if (q.t === 'pan' && q !== e && k.def(q).pair === d.pair) o = q;
    if (!o) return;
    // 組の先頭だけが計算して、2枚とも動かす
    if (o.id < e.id) return;
    const diff = clamp(e.wgt - weightOn(o, k), -2, 2);
    const range = (d.range ?? 3) * T;
    const v = diff === 0 && !d.stay ? approach(e.pos, 0, 0.8) - e.pos : clamp(diff * (d.spd ?? 1.8), -4, 4);
    const np = clamp(e.pos + v, -range, range);
    const dv = np - e.pos;
    e.pos = np;
    e.dy = dv;
    o.dy = -dv;
    if (dv !== 0) {
      crushKill(moveSolid(k.s, k.lv, e, 0, dv), k);
      crushKill(moveSolid(k.s, k.lv, o, 0, -dv), k);
    }
  },
});
registerEnt('seesaw', {
  // シーソー。w=全体の幅(偶数タイル)。片側に落ちてくると、反対側の人が跳ね上がる。文字の位置が左端・支点の高さ
  make: (d) => ({ w: T * (d.w ?? 6), h: 12, solid: 0, tilt: 0, vt: 0, l: -1, r: -1 }),
  step(e, k) {
    const { s } = k;
    const half = e.w / 2;
    const amp = k.def(e).amp ?? 26; // 端の上下の幅(px)
    if (e.l < 0) {
      e.l = k.spawn('plank', { x: e.x, y: e.y, w: half, h: 12, solid: 2, own: e.id }).id;
      e.r = k.spawn('plank', { x: e.x + half, y: e.y, w: half, h: 12, solid: 2, own: e.id }).id;
      return;
    }
    const L = s.e.find((q) => q.id === e.l)!;
    const R = s.e.find((q) => q.id === e.r)!;
    const wl = weightOn(L, k);
    const wr = weightOn(R, k);
    const slamL = L.slam ?? 0;
    const slamR = R.slam ?? 0;
    const by = (L.by ?? 0) | (R.by ?? 0); // 落ちてきた本人。真ん中に落ちて反対側に立っていても、打ち上げない
    L.slam = L.by = 0;
    R.slam = R.by = 0;
    const want = wl === wr ? e.tilt * 0.98 : wl > wr ? 1 : -1; // 1=左が下
    const before = e.tilt;
    const spd = slamL || slamR ? 0.4 : 0.045;
    e.tilt = approach(e.tilt, want, spd);
    const dyL = (e.tilt - before) * amp;
    if (dyL !== 0) {
      moveSolid(s, k.lv, L, 0, dyL);
      moveSolid(s, k.lv, R, 0, -dyL);
    }
    // 勢いよく落ちてきたら、反対側を打ち上げる
    const kick = (side: Ent, v: number) => {
      for (let i = 0; i < 2; i++) {
        const h = s.h[i];
        if (h.on === 2 && h.onId === side.id && !(by & (1 << i))) {
          h.vy = -clamp(v * 1.55 + 2, 9, 17);
          h.on = 0;
          h.coy = 0;
          h.jumped = 0;
          k.fx('spring', h.x + h.w / 2, h.y + h.h, i);
        }
      }
    };
    if (slamL > 4) kick(R, slamL);
    if (slamR > 4) kick(L, slamR);
  },
});
registerEnt('plank', {
  step(e, k) {
    // 着地の勢いを覚えて、シーソー本体に伝える
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      const was = e['v' + i] ?? 0;
      if (h.on === 2 && h.onId === e.id) {
        if (was > 4) {
          e.slam = Math.max(e.slam ?? 0, was);
          e.by = (e.by ?? 0) | (1 << i);
        }
        e['v' + i] = 0;
      } else e['v' + i] = overlap({ x: h.x, y: h.y, w: h.w, h: h.h + 14 }, e) ? Math.max(h.vy, 0) : 0;
    }
  },
});

// ── 信号 ──
registerEnt('btn', {
  // 押しボタン。ch=信号 mode: hold(乗っている間) toggle(踏むたび) once(1回きり) timed(time フレーム)
  // side: D=床 U=天井 L=左の壁 R=右の壁  who: 0/1 その人だけ  heavy: 重さ2以上(2人分)が要る  w: 幅
  make: (d) => {
    const W = T * (d.w ?? 1);
    const g = { D: { x: d.x + 3, y: d.y + T - 8, w: W - 6, h: 8 }, U: { x: d.x + 3, y: d.y, w: W - 6, h: 8 }, L: { x: d.x, y: d.y + 3, w: 8, h: W - 6 }, R: { x: d.x + T - 8, y: d.y + 3, w: 8, h: W - 6 } }[(d.side ?? 'D') as 'D'];
    return { ...g, solid: 0, down: 0, st: 0, tm: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    let w = 0;
    const r = { x: e.x - 1, y: e.y - 2, w: e.w + 2, h: e.h + 4 };
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      if (h.gone || (d.who !== undefined && d.who !== i)) continue;
      if (overlap(h, r)) {
        w += heroWeight(h);
        const o = k.s.h[1 - i];
        if (o.on === 3 && d.who === undefined) w += heroWeight(o);
      }
    }
    if (d.who === undefined) for (const b of k.s.e) if (b.body && b.solid && !b.held && !b.gone && overlap(b, r)) w += b.mass ?? 1;
    const down = w >= (d.heavy ? (typeof d.heavy === 'number' ? d.heavy : 2) : 0.1) ? 1 : 0;
    if (down && !e.down) {
      k.fx('switch_on', e.x + e.w / 2, e.y);
      if (d.mode === 'toggle') e.st ^= 1;
      if (d.mode === 'once') e.st = 1;
    } else if (!down && e.down && (d.mode ?? 'hold') === 'hold') k.fx('switch_off', e.x + e.w / 2, e.y);
    e.down = down;
    if (d.mode === 'timed') {
      if (down) e.tm = d.time ?? 180;
      else if (e.tm > 0) {
        e.tm--;
        if (e.tm % 30 === 0) k.fx('tick', e.x + e.w / 2, e.y);
        if (e.tm === 0) k.fx('switch_off', e.x + e.w / 2, e.y);
      }
    }
  },
  on: (e, k) => {
    const m = k.def(e).mode ?? 'hold';
    return m === 'hold' ? !!e.down : m === 'timed' ? e.tm > 0 : !!e.st;
  },
});
registerEnt('zone', {
  // 見えない区域。中にいる人数が need 以上で信号を出す。latch:true で出しっぱなし
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 0, n: 0, st: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.n = 0;
    for (let i = 0; i < 2; i++) if ((d.who === undefined || d.who === i) && !k.s.h[i].gone && overlap(k.s.h[i], e)) e.n++;
    if (e.n >= (d.need ?? 1)) e.st = 1;
    else if (!d.latch) e.st = 0;
  },
  on: (e) => !!e.st,
});
registerEnt('logic', {
  // 信号の組み合わせ。op: and or not latch delay  in: [信号…]  time: delay のフレーム数
  make: () => ({ w: T, h: T, solid: 0, st: 0, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    const v = (d.in as any[]).map((c) => k.sig(c) > 0);
    const all = v.every(Boolean);
    const any = v.some(Boolean);
    switch (d.op) {
      case 'and': e.st = all ? 1 : 0; break;
      case 'not': e.st = any ? 0 : 1; break;
      case 'latch': if (all) e.st = 1; break;
      case 'delay':
        e.tm = any ? e.tm + 1 : 0;
        e.st = e.tm >= (d.time ?? 60) ? 1 : 0;
        break;
      default: e.st = any ? 1 : 0;
    }
  },
  on: (e) => !!e.st,
});
registerEnt('door', {
  // 扉。信号 ch が need 以上で開く。inv:true で逆。latch:true で一度開いたら開いたまま
  // dir: 開く向き up down left right   閉まるとき人がいたら止まる(挟まない)
  make: (d) => {
    const w = T * (d.w ?? 1);
    const h = T * (d.h ?? 3);
    if (!d.inv) return { w, h, solid: 1, bx: d.x, by: d.y, o: 0, st: 0, op: 0 };
    const hor = d.dir === 'left' || d.dir === 'right';
    return { x: d.dir === 'right' ? d.x + w : d.x, y: d.dir === 'down' ? d.y + h : d.y, w: hor ? 0 : w, h: hor ? h : 0, solid: 0, bx: d.x, by: d.y, o: 1, st: 0, op: 1 };
  },
  step(e, k) {
    const d = k.def(e);
    let open = k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv;
    if (d.latch) {
      if (open) e.st = 1;
      open = !!e.st;
    }
    if (open !== !!e.op) {
      e.op = open ? 1 : 0;
      k.fx(open ? 'door_open' : 'door_close', e.bx + (T * (d.w ?? 1)) / 2, e.by + (T * (d.h ?? 3)) / 2);
    }
    const W = T * (d.w ?? 1);
    const H = T * (d.h ?? 3);
    const hor = d.dir === 'left' || d.dir === 'right';
    const L = hor ? W : H;
    const o1 = approach(e.o, open ? 1 : 0, (d.spd ?? 5) / L);
    if (o1 === e.o) return;
    const s = L * (1 - o1);
    const r = hor ? { x: d.dir === 'right' ? e.bx + L - s : e.bx, y: e.by, w: s, h: H } : { x: e.bx, y: d.dir === 'down' ? e.by + L - s : e.by, w: W, h: s };
    if (o1 < e.o) {
      for (let i = 0; i < 2; i++) if (!k.s.h[i].gone && overlap(k.s.h[i], r, EPS) && !overlap(k.s.h[i], e, EPS)) return;
      for (const b of k.s.e) if (b.body && b.solid && overlap(b, r, EPS)) return;
    }
    e.o = o1;
    e.x = r.x;
    e.y = r.y;
    e.w = r.w;
    e.h = r.h;
    e.solid = o1 >= 0.999 ? 0 : 1;
  },
});

// ── 危ないもの ──
const inCircle = (h: { x: number; y: number; w: number; h: number }, cx: number, cy: number, r: number): boolean => {
  const nx = clamp(cx, h.x, h.x + h.w);
  const ny = clamp(cy, h.y, h.y + h.h);
  return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
};
registerEnt('saw', {
  // 回転ノコ。r=半径(タイル) path / spd / mode は mover と同じ
  make: (d) => {
    const u = pathInit(d);
    const [dx, dy] = pathAt(pathOf(d), u.u);
    const r = (d.r ?? 0.9) * T;
    return { ...u, bx: d.x + T / 2, by: d.y + T / 2, x: d.x + T / 2 + dx - r, y: d.y + T / 2 + dy - r, w: r * 2, h: r * 2, solid: 0, r };
  },
  step(e, k) {
    const d = k.def(e);
    advancePath(e, { wait: 0, ...d, $path: pathOf(d) }, k, 0);
    const [px, py] = pathAt(pathOf(d), e.u);
    e.x = e.bx + px - e.r;
    e.y = e.by + py - e.r;
    for (let i = 0; i < 2; i++) if (!k.s.h[i].gone && inCircle(k.s.h[i], e.x + e.r, e.y + e.r, e.r - 5)) k.kill(i as 0 | 1, 'saw');
  },
});
const DIRV: Record<string, [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
registerEnt('dart', {
  // 矢の発射台。dir every(間隔) phase(最初のずれ) spd  ch があれば信号が出ている間だけ
  make: (d) => ({ w: T, h: T, solid: 1, tm: d.phase ?? 0 }),
  step(e, k) {
    const d = k.def(e);
    if (d.ch !== undefined && k.sig(d.ch) >= (d.need ?? 1) === !!d.inv) return;
    e.tm++;
    if (e.tm >= (d.every ?? 90)) {
      e.tm = 0;
      const [vx, vy] = DIRV[d.dir ?? 'L'];
      const sp = d.spd ?? 5;
      const long = vx !== 0;
      k.spawn('arrow', { x: e.x + T / 2 - (long ? 13 : 4) + vx * 20, y: e.y + T / 2 - (long ? 4 : 13) + vy * 20, w: long ? 26 : 8, h: long ? 8 : 26, vx: vx * sp, vy: vy * sp, solid: 0, life: d.life ?? 240 });
      k.fx('arrow', e.x + T / 2, e.y + T / 2);
    }
  },
});
registerEnt('arrow', {
  step(e, k) {
    e.x += e.vx;
    e.y += e.vy;
    if (--e.life <= 0) e.gone = 1;
    const tx = Math.floor((e.x + e.w / 2 + Math.sign(e.vx) * e.w * 0.5) / T);
    const ty = Math.floor((e.y + e.h / 2 + Math.sign(e.vy) * e.h * 0.5) / T);
    let stop = isSolidCode(tileAt(k.lv, tx, ty));
    if (!stop) for (const q of k.s.e) if (q.solid === 1 && q.t !== 'dart' && overlap(q, e)) stop = true;
    if (stop) {
      e.gone = 1;
      k.fx('arrow_hit', e.x + e.w / 2, e.y + e.h / 2);
    }
  },
  touch(e, _h, i, k) {
    if (!e.gone) k.kill(i, 'arrow');
  },
});
registerEnt('laser', {
  // 光線。dir onT/offT(点滅。省略で出っぱなし) phase ch。固い物で止まる
  make: (d) => ({ w: T, h: T, solid: 1, tm: d.phase ?? 0, lit: 0, L: 0 }),
  step(e, k) {
    const d = k.def(e);
    e.tm++;
    let on = true;
    if (d.offT) on = e.tm % ((d.onT ?? 60) + d.offT) >= d.offT;
    if (d.ch !== undefined) on = on && k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv;
    if (on && !e.lit) k.fx('laser', e.x + T / 2, e.y + T / 2);
    e.lit = on ? 1 : 0;
    const [dx, dy] = DIRV[d.dir ?? 'D'];
    // 当たるまで伸ばす
    let L = 0;
    const max = (d.max ?? 30) * T;
    const cx = e.x + T / 2;
    const cy = e.y + T / 2;
    while (L < max) {
      const q = L + 16 + 8;
      if (isSolidCode(tileAt(k.lv, Math.floor((cx + dx * q) / T), Math.floor((cy + dy * q) / T)))) break;
      const pt = { x: cx + dx * q - 3, y: cy + dy * q - 3, w: 6, h: 6 };
      if (k.s.e.some((b) => b !== e && b.solid === 1 && overlap(b, pt))) break;
      L += 8;
    }
    e.L = L;
    if (!on) return;
    const beam = dx ? { x: dx > 0 ? cx + 16 : cx - 16 - L, y: cy - 4, w: L, h: 8 } : { x: cx - 4, y: dy > 0 ? cy + 16 : cy - 16 - L, w: 8, h: L };
    for (let i = 0; i < 2; i++) if (!k.s.h[i].gone && overlap(k.s.h[i], beam, 3)) k.kill(i as 0 | 1, 'laser');
  },
});
registerEnt('press', {
  // プレス機。w,h(タイル) drop=落ちる距離(タイル) every=周期 phase warn=震える時間 hold=下で止まる時間。ch があれば信号で落ちる
  make: (d) => ({ w: T * (d.w ?? 2), h: T * (d.h ?? 2), solid: 1, by: d.y, st: 0, tm: d.phase ?? 0, v: 0, dx: 0, dy: 0 }),
  step(e, k) {
    const d = k.def(e);
    const bottom = e.by + (d.drop ?? 4) * T;
    e.dy = 0;
    if (e.st === 0) {
      e.tm++;
      const go = d.ch !== undefined ? k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv : e.tm >= (d.every ?? 130);
      if (go) {
        e.st = 1;
        e.tm = d.warn ?? 24;
      }
    } else if (e.st === 1) {
      if (--e.tm <= 0) {
        e.st = 2;
        e.v = 2;
      }
    } else if (e.st === 2) {
      e.v = Math.min(e.v + 1.1, d.spd ?? 12);
      e.dy = Math.min(e.v, bottom - e.y);
      crushKill(moveSolid(k.s, k.lv, e, 0, e.dy), k);
      if (e.y >= bottom - EPS) {
        e.st = 3;
        e.tm = d.hold ?? 26;
        k.fx('press_down', e.x + e.w / 2, e.y + e.h);
        for (const q of k.s.e) if (q !== e && ENTS[q.t]?.smash && overlap(q, { x: e.x, y: e.y + 2, w: e.w, h: e.h + 4 })) ENTS[q.t].smash!(q, k, 1, -1);
      }
    } else if (e.st === 3) {
      if (--e.tm <= 0) {
        e.st = 4;
        k.fx('press_up', e.x + e.w / 2, e.y);
      }
    } else {
      e.dy = -Math.min(d.up ?? 1.6, e.y - e.by);
      moveSolid(k.s, k.lv, e, 0, e.dy);
      if (e.y <= e.by + EPS) {
        e.st = 0;
        e.tm = 0;
      }
    }
  },
});
registerEnt('fan', {
  // 風。w,h=風の届く範囲(タイル) fx,fy=加速(px/フレーム²) max=風での最高速 onT/offT phase ch
  make: (d) => ({ w: T * (d.w ?? 3), h: T * (d.h ?? 6), solid: 0, tm: d.phase ?? 0, lit: 1 }),
  step(e, k) {
    const d = k.def(e);
    e.tm++;
    let on = true;
    if (d.offT) on = e.tm % ((d.onT ?? 90) + d.offT) >= d.offT;
    if (d.ch !== undefined) on = on && k.sig(d.ch) >= (d.need ?? 1) !== !!d.inv;
    e.lit = on ? 1 : 0;
    if (!on) return;
    const push = (b: Hero, m: number) => {
      const ax = (d.fx ?? 0) / m;
      const ay = (d.fy ?? 0) / m;
      const mx = d.max ?? 6;
      if (ax && b.vx * Math.sign(ax) < mx) b.vx += ax;
      if (ay && b.vy * Math.sign(ay) < mx) b.vy += ay;
    };
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      if (!h.gone && h.grab === 0 && overlap(h, e)) push(h, Math.max(0.5, heroWeight(h)));
    }
    for (const b of k.s.e) if (b.body && !b.held && overlap(b, e)) push(b as any, b.mass ?? 1);
  },
});
registerEnt('boulder', {
  // 転がる大岩。r=半径(タイル) dir=1/-1 spd ch(信号が出たら転がり始める)。触れるとやられる。壊れるブロックを壊す
  make: (d) => {
    const r = (d.r ?? 1.4) * T;
    return { x: d.x + T / 2 - r, y: d.y + T - r * 2, w: r * 2, h: r * 2, solid: 0, r, go: d.ch === undefined ? 1 : 0, vx: 0, vy: 0, g: 1, on: 0, onId: -1, ang: 0, life: d.life ?? 1500 };
  },
  step(e, k) {
    const d = k.def(e);
    if (!e.go) {
      if (k.sig(d.ch) >= (d.need ?? 1)) {
        e.go = 1;
        k.fx('boulder', e.x + e.r, e.y + e.r);
      }
      return;
    }
    if (--e.life <= 0) e.gone = 1;
    const dir = d.dir ?? 1;
    e.vx = approach(e.vx, dir * (d.spd ?? 3), 0.12);
    e.vy = Math.min(e.vy + 0.5, 10);
    const box = { x: e.x + 6, y: e.y + 6, w: e.w - 12, h: e.h - 12 };
    for (const q of k.s.e) if (q !== e && q.solid && ENTS[q.t]?.smash && overlap(q, { x: e.x + e.vx * 2, y: e.y, w: e.w, h: e.h })) ENTS[q.t].smash!(q, k, 9, -1);
    const mx = bodyX(k.s, k.lv, e as any, e.vx);
    if (Math.abs(mx) < Math.abs(e.vx) - 0.5 && hit.kind) {
      e.gone = 1;
      k.fx('break', e.x + e.r, e.y + e.r, 2, e.w);
    }
    bodyY(k.s, k.lv, e as any, e.vy);
    if (hit.kind) {
      if (e.vy > 4) k.fx('land_hard', e.x + e.r, e.y + e.w, 2);
      e.vy = 0;
    }
    e.ang += e.vx / e.r;
    if (e.y > k.lv.H * T + 200) e.gone = 1;
    for (let i = 0; i < 2; i++) if (!k.s.h[i].gone && inCircle(k.s.h[i], e.x + e.r, e.y + e.r, e.r - 6)) k.kill(i as 0 | 1, 'boulder');
    void box;
  },
});
registerEnt('rise', {
  // せり上がるもの(溶岩・川)。文字の行が最初の高さ。to=止まる高さ(上へ何タイル) spd  ch か、その区画の灯籠がともると動き出す
  // 2人が離れすぎると少し速くなる(back タイル以上離れたら catchup 倍)
  // keep: 灯籠がともるたび(やり直しでも)、その灯籠の keep タイル下から始め直す  spds: 今の区画ごとの速さ
  make: (d) => ({ x: 0, y: d.y, w: 1, h: 1, solid: 0, by: d.y, go: 0, wide: 1, tm: 0, at: -1 }),
  step(e, k) {
    const d = k.def(e);
    if (!e.go) {
      if (d.ch !== undefined ? k.sig(d.ch) >= (d.need ?? 1) : k.s.sec >= e.sec) {
        e.go = 1;
        k.fx('boss_roar', k.s.h[0].x, k.s.h[0].y, 1);
      }
      return;
    }
    e.tm++;
    if (d.keep && e.at !== k.s.sec) {
      // 下がるのは見えるように、上がるのは画面の外なので一度に
      const y = k.lv.secs[k.s.sec].spawn[0].y + d.keep * T;
      if (e.y < y) e.y = Math.min(y, e.y + 9);
      else e.y = y;
      if (e.y === y) e.at = k.s.sec;
      return;
    }
    if (e.tm < (d.delay ?? 40)) return;
    const low = Math.max(k.s.h[0].y + k.s.h[0].h, k.s.h[1].y + k.s.h[1].h);
    const far = e.y - low > (d.back ?? 10) * T;
    e.y = Math.max(e.by - (d.to ?? 60) * T, e.y - (d.spds ? d.spds[k.s.sec] ?? 0 : d.spd ?? 0.9) * (far ? d.catchup ?? 2.2 : 1));
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      if (h.y + h.h > e.y + 8) k.kill(i as 0 | 1, d.kind ?? 'lava');
    }
  },
});
registerEnt('chase', {
  // 後ろから迫る壁。文字の列が最初の位置。to=止まる位置(右へ何タイル) spd dir=1(右へ進む)
  make: (d) => ({ x: d.x, y: 0, w: 1, h: 1, solid: 0, bx: d.x, go: 0, tall: 1, tm: 0 }),
  step(e, k) {
    const d = k.def(e);
    const dir = d.dir ?? 1;
    if (!e.go) {
      if (d.ch !== undefined ? k.sig(d.ch) >= (d.need ?? 1) : k.s.sec >= e.sec) {
        e.go = 1;
        k.fx('boss_roar', k.s.h[0].x, k.s.h[0].y, 1);
      }
      return;
    }
    e.tm++;
    if (e.tm < (d.delay ?? 40)) return;
    const back = dir > 0 ? Math.min(k.s.h[0].x, k.s.h[1].x) : Math.max(k.s.h[0].x + k.s.h[0].w, k.s.h[1].x + k.s.h[1].w);
    const far = Math.abs(back - e.x) > (d.back ?? 14) * T;
    const lim = e.bx + dir * (d.to ?? 100) * T;
    // 同じ区画で何度もやられた2人には、少しずつ遅くする
    e.x = approach(e.x, lim, (d.spd ?? 2) * (far ? d.catchup ?? 1.8 : 1) * (1 - Math.min(0.35, k.s.fails * 0.07)));
    for (let i = 0; i < 2; i++) {
      const h = k.s.h[i];
      if (dir > 0 ? h.x < e.x - 6 : h.x + h.w > e.x + 6) k.kill(i as 0 | 1, 'chase');
    }
  },
});

// ── 物 ──
registerEnt('box', {
  // 押せる箱。w,h(タイル) mass push(押したときに進む割合)
  make: (d) => ({ w: T * (d.w ?? 1) - 2, h: T * (d.h ?? 1) - 1, x: d.x + 1, y: d.y + 1, solid: 1, body: 1, push: d.push ?? 0.46, mass: d.mass ?? 1, vx: 0, vy: 0, g: 1, on: 0, onId: -1, bx: d.x + 1, by: d.y + 1 }),
  step(e, k) {
    stepBody(e, k);
    // 奈落に落ちたら元の場所へ戻る(詰まないように)
    if (e.y > k.lv.H * T + 60) {
      e.x = e.bx;
      e.y = e.by;
      e.vx = e.vy = 0;
      k.fx('smoke', e.x + e.w / 2, e.y + e.h / 2);
    }
  },
});
/** 箱や投げた物の落下 */
export function stepBody(e: Ent, k: Ctx, fr = 0.4, bounce = 0): void {
  if (e.held) return;
  e.vy = clamp(e.vy + GRAV_DN * 0.9 * (e.g ?? 1), -16, MAX_FALL);
  if (e.on) e.vx = approach(e.vx, 0, fr);
  if (e.vx) {
    const m = bodyX(k.s, k.lv, e as any, e.vx);
    if (Math.abs(m) < Math.abs(e.vx) - 0.1) e.vx = -e.vx * bounce;
  }
  const v = e.vy;
  bodyY(k.s, k.lv, e as any, v);
  if (hit.kind) {
    if (v * (e.g ?? 1) > 0) {
      e.on = hit.kind;
      e.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
    }
    e.vy = Math.abs(v) > 3 ? -v * bounce : 0;
  } else e.on = 0;
}
registerEnt('key', {
  make: (d) => ({ x: d.x + 5, y: d.y + 8, w: 22, h: 22, solid: 0, body: 1, carry: 1, held: 0, mass: 0.2, vx: 0, vy: 0, g: 1, on: 0, onId: -1, bx: d.x + 5, by: d.y + 8, jumpMul: 1 }),
  step(e, k) {
    stepBody(e, k, 0.3, 0.3);
    if (e.y > k.lv.H * T + 60) {
      e.x = e.bx;
      e.y = e.by;
      e.vx = e.vy = 0;
      e.held = 0;
      k.fx('smoke', e.x + 11, e.y + 11);
    }
  },
});
registerEnt('lock', {
  // 鍵で開く扉。w,h(タイル)
  make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 3), solid: 1 }),
  step(e, k) {
    for (const q of k.s.e)
      if (q.t === 'key' && !q.gone && overlap(q, { x: e.x - 14, y: e.y - 8, w: e.w + 28, h: e.h + 16 })) {
        q.gone = 1;
        e.gone = 1;
        e.solid = 0;
        k.fx('door_open', e.x + e.w / 2, e.y + e.h / 2);
        k.fx('break', e.x + e.w / 2, e.y + e.h / 2, 1, e.w);
      }
  },
});
registerEnt('cannon', {
  // 人間大砲。入った人は撃ち出されるまで動けない。ang=角度(度。0=右 -90=真上) pow  fuse: auto(time後) / partner(相方が横で B)
  make: (d) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, who: -1, tm: 0, cool: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.cool > 0) e.cool--;
    if (e.who < 0) return;
    const h = k.s.h[e.who as 0 | 1];
    const o = k.s.h[1 - e.who];
    h.x = e.x + T / 2 - h.w / 2;
    h.y = e.y + T - h.h; // 足元をそろえる(床に1pxでもめり込むと、横へ撃ち出せない)
    h.vx = h.vy = 0;
    h.lock = 2;
    e.tm++;
    let fire = false;
    if ((d.fuse ?? 'auto') === 'auto') fire = e.tm >= (d.time ?? 50);
    else fire = !!(k.pads[1 - e.who].pressed & 32) && overlap(o, { x: e.x - 30, y: e.y - 20, w: T + 60, h: T + 50 });
    if (e.tm % 20 === 0) k.fx('tick', e.x + 16, e.y);
    if (fire) {
      const a = ((d.ang ?? -60) / 360) * TAU;
      const pow = d.pow ?? 14;
      h.vx = dcos(a) * pow;
      h.vy = dsin(a) * pow;
      h.noAir = d.noAir ?? 24;
      h.lock = 0;
      h.on = 0;
      h.coy = 0;
      h.jumped = 0;
      h.act = 'fly';
      h.actT = 40;
      e.who = -1;
      e.cool = 40;
      k.fx('cannon', e.x + 16, e.y + 16);
    }
  },
  touch(e, h, i, k) {
    if (e.who >= 0 || e.cool > 0 || h.grab) return;
    e.who = i;
    e.tm = 0;
    k.fx('grab', e.x + 16, e.y + 16, i);
  },
});
registerEnt('gate', {
  // 境内の入口。key=戻るときの目印 to=chapter/fair/tower/closet/board ch=章。文字の位置が足元の中央。幅 w 高さ h(タイル)
  make: (d) => {
    const w = T * (d.w ?? 3);
    const h = T * (d.h ?? 3);
    return { x: d.x + T / 2 - w / 2, y: d.y + T - h, w, h, solid: 0, key: d.key ?? (d.to === 'chapter' ? 'ch' + d.ch : d.to), in: 0 };
  },
  step(e, k) {
    e.in = (overlap(k.s.h[0], e) ? 1 : 0) | (overlap(k.s.h[1], e) ? 2 : 0);
  },
});
registerEnt('sign', { make: () => ({ w: T, h: T, solid: 0 }) }); // 立て札。text は描画側が定義から読む
registerEnt('deco', { make: (d) => ({ w: T * (d.w ?? 1), h: T * (d.h ?? 1), solid: 0 }) }); // 飾り。kind は描画側が読む

// ── 敵 ──
registerEnt('walker', {
  // 歩く敵。端と壁で折り返す。上から踏むと倒せて、横から触れるとやられる
  make: (d) => ({ x: d.x + 3, y: d.y + 6, w: 26, h: 26, solid: 0, body: 1, vx: (d.dir ?? -1) * (d.spd ?? 0.9), vy: 0, g: 1, on: 0, onId: -1, dir: d.dir ?? -1, hurt: 0 }),
  step(e, k) {
    const d = k.def(e);
    const sp = d.spd ?? 0.9;
    if (e.hurt > 0) {
      if (--e.hurt === 0) e.gone = 1;
      return;
    }
    e.vy = Math.min(e.vy + 0.5, 8);
    bodyY(k.s, k.lv, e as any, e.vy);
    if (hit.kind) e.vy = 0;
    const mv = bodyX(k.s, k.lv, e as any, e.dir * sp);
    const ax = e.dir > 0 ? e.x + e.w + 2 : e.x - 2;
    const below = tileAt(k.lv, Math.floor(ax / T), Math.floor((e.y + e.h + 4) / T));
    if (Math.abs(mv) < sp - 0.01 || (!e.vy && !(isSolidCode(below) || below === TL.ONEWAY || below === TL.FLIP_R || below === TL.FLIP_B))) e.dir = -e.dir;
    if (e.y > k.lv.H * T + 60) e.gone = 1;
  },
  touch(e, h, i, k) {
    if (e.hurt > 0) return;
    if (h.vy * h.g > 0.5 && (h.g === 1 ? h.y + h.h < e.y + 16 : h.y > e.y + e.h - 16)) {
      e.hurt = 18;
      h.vy = -h.g * (k.pads[i].held & 16 ? 9.5 : 6.5);
      h.on = 0;
      k.fx('enemy_hit', e.x + e.w / 2, e.y + e.h / 2, i);
    } else k.kill(i, 'enemy');
  },
  smash(e, k) {
    if (!e.hurt) {
      e.hurt = 18;
      k.fx('enemy_hit', e.x + e.w / 2, e.y + e.h / 2, 2);
    }
  },
});
registerEnt('flyer', {
  // 飛ぶ敵。path に沿うか、その場で上下に揺れる。踏むと跳ね返る(倒れない)
  make: (d) => {
    const u = pathInit(d);
    return { ...u, bx: d.x + 3, by: d.y + 3, x: d.x + 3, y: d.y + 3, w: 26, h: 26, solid: 0, tm: (d.phase ?? 0) * 120, hurt: 0 };
  },
  step(e, k) {
    const d = k.def(e);
    e.tm++;
    if (e.hurt > 0 && --e.hurt === 0) e.gone = 1;
    if (d.path) advancePath(e, { wait: 0, ...d, $path: pathOf(d) }, k, 0);
    const [px, py] = d.path ? pathAt(pathOf(d), e.u) : [0, 0];
    e.x = e.bx + px;
    e.y = e.by + py + dsin((e.tm / 80) * TAU) * (d.sway ?? 8);
  },
  touch(e, h, i, k) {
    if (e.hurt > 0) return;
    if (h.vy * h.g > 0.5 && (h.g === 1 ? h.y + h.h < e.y + 16 : h.y > e.y + e.h - 16)) {
      h.vy = -h.g * (k.pads[i].held & 16 ? 11.5 : 8);
      h.on = 0;
      k.fx('spring', e.x + e.w / 2, e.y, i);
      if (k.def(e).weak) {
        e.hurt = 18;
        k.fx('enemy_hit', e.x + e.w / 2, e.y + e.h / 2, i);
      }
    } else k.kill(i, 'enemy');
  },
  smash(e, k) {
    if (!e.hurt) {
      e.hurt = 18;
      k.fx('enemy_hit', e.x + e.w / 2, e.y + e.h / 2, 2);
    }
  },
});
