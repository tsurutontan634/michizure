// 8章の墨玉まわり: 墨玉・大砲・的・だるま・凧。項目の一覧は portal.ts の先頭
import { approach, clamp, dsin, len, TAU } from '../../core/dmath.ts';
import { GRAV_DN, GRAV_UP, T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { bodyX, bodyY, hit, overlap } from '../phys.ts';
import { ENTS, registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { PO, inkAt, passBall, passBody, portalOf } from '../rules/portal.ts';

const R = T * 0.4;
const DIRS: Record<string, [number, number]> = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
const near = (h: { x: number; y: number; w: number; h: number }, x: number, y: number, r: number): boolean =>
  len(x - clamp(x, h.x, h.x + h.w), y - clamp(y, h.y, h.y + h.h)) < r;

/** 墨玉を撃つ。own=撃った大砲の id */
export function shootTama(k: Ctx, x: number, y: number, vx: number, vy: number, own = -1): Ent {
  k.fx('po_don', x, y, vx, vy);
  return k.spawn('po_tama', { cx: x, cy: y, x: x - R, y: y - R, w: R * 2, h: R * 2, vx, vy, own, back: 0, age: 0 });
}
function burst(e: Ent, k: Ctx): void {
  e.gone = 1;
  k.fx('po_bisha', e.cx, e.cy, e.back);
  inkAt(k, e.cx, e.cy, T * 1.5, e.ink ?? 180);
  for (const i of [0, 1] as const) if (!k.s.h[i].gone && near(k.s.h[i], e.cx, e.cy, T * 1.5)) k.kill(i, 'ink', 2);
}
registerEnt('po_tama', {
  // back=穴を通った回数。gone になる前に、的・大砲・だるまに当たったかを調べる
  step(e, k) {
    const { s, lv } = k;
    e.age++;
    const p = { x: e.cx, y: e.cy, vx: e.vx, vy: e.vy };
    const x0 = p.x;
    const y0 = p.y;
    const r = passBall(k, p, R);
    if (r) {
      e.cx = p.x;
      e.cy = p.y;
      e.vx = p.vx;
      e.vy = p.vy;
      e.back++;
      k.fx('po_go', x0, y0, 2, r.v);
      k.fx('po_out', p.x, p.y, 2, 1);
    } else {
      e.cx += e.vx;
      e.cy += e.vy;
    }
    e.x = e.cx - R;
    e.y = e.cy - R;
    if (e.age > 900 || e.cx < -90 || e.cy < -400 || e.cy > lv.H * T + 60) {
      e.gone = 1;
      return;
    }
    for (const q of s.e) {
      if (q === e || q.gone || q.off) continue;
      const f = ENTS[q.t] as { tama?: (q: Ent, e: Ent, k: Ctx) => boolean };
      if (f.tama && overlap(e, q) && f.tama(q, e, k)) {
        e.gone = 1;
        return;
      }
    }
    const fx = Math.floor((e.cx + (e.vx > 0 ? R : e.vx < 0 ? -R : 0)) / T);
    const fy = Math.floor((e.cy + (e.vy > 0 ? R : e.vy < 0 ? -R : 0)) / T);
    let wall = isSolidCode(tileAt(lv, fx, fy));
    for (const q of s.e) if (!wall && q.solid === 1 && !q.thin && !q.gone && !q.off && q.t !== 'po_taiho' && overlap(e, q)) wall = true;
    if (wall) {
      burst(e, k);
      return;
    }
    for (const i of [0, 1] as const)
      if (!s.h[i].gone && near(s.h[i], e.cx, e.cy, R * 0.85)) {
        e.gone = 1;
        k.fx('po_bisha', e.cx, e.cy, e.back);
        k.kill(i, 'ink', 2);
        return;
      }
  },
});

/** 大砲 e の的のうち、段 row の物だけを光らせる */
function lightMato(e: Ent, k: Ctx, row: number): void {
  const g = k.def(e).grp ?? 0;
  for (const q of k.s.e) if (q.t === 'po_mato' && q.sec === e.sec && (k.def(q).grp ?? 0) === g) q.lit = k.def(q).row === row ? 1 : 0;
}
const alive = (e: Ent, k: Ctx): boolean => k.s.e.some((q) => q.t === 'po_tama' && q.own === e.id && !q.gone);
registerEnt('po_taiho', {
  // st: 0=待ち 1=予告 2=玉が飛んでいる 3=打ち返す構え 9=破裂した  row out=今の口と的の段 n=返した回数 lv=速さの段 aim=狙っている人
  make: (d) => ({ w: T * (d.mode === 'fix' ? 1 : 2), h: T, solid: 0, st: 0, tm: d.at ?? 0, k: 0, n: 0, lv: 0, row: -1, out: -1, aim: 0, bx: d.x, by: d.y, vx: 0, fail: 0, hurt: 0 }),
  step(e, k) {
    const d = k.def(e);
    const { s } = k;
    const mode = d.mode ?? 'fix';
    if (e.hurt > 0) e.hurt--;
    // 大筒ドンの最期。花火が続けて上がる
    if (e.st === 9 && d.mode === 'rally' && e.tm++ < 100 && e.tm % 14 === 0) k.fx('po_hanabi', e.x + T + dsin(e.tm * 0.9) * T * 4, e.by + T * (1 + (e.tm % 5)), e.tm);
    if (s.sec !== e.sec || e.st === 9 || (d.stop !== undefined && k.sig(d.stop) > 0) || (d.go !== undefined && k.sig(d.go) < (d.need ?? 1))) {
      if (e.st !== 9) e.tm = d.at ?? 0;
      return;
    }
    const warn = Math.round((d.warn ?? 60) * (s.fails >= 6 ? 1.3 : 1));
    e.tm++;
    if (mode === 'fix') {
      const every = d.every ?? 150;
      e.st = e.tm > every - warn ? 1 : 0;
      if (e.tm >= every) {
        const [dx, dy] = DIRS[d.dir ?? 'L'];
        const q = shootTama(k, e.x + T / 2 + dx * T * 0.6, e.y + T / 2 + dy * T * 0.6, dx * (d.spd ?? 5), dy * (d.spd ?? 5), e.id);
        if (d.ink) q.ink = d.ink;
        e.tm = 0;
      }
      return;
    }
    if (mode === 'track') {
      const h = s.h[e.aim];
      const chase = d.chase ?? 120;
      const hold = d.hold ?? 30;
      if (e.st !== 2) {
        if (e.tm === 1) {
          const tg: number[] = d.seq ?? [0, 1];
          e.out = tg[e.k % tg.length];
          lightMato(e, k, e.out);
          k.fx('po_nerau', e.x + T, e.y + T, e.aim);
        }
        if (e.st === 0) {
          const to = clamp(h.x + h.w / 2 - T, e.bx, e.bx + (d.w ?? 10) * T - 2 * T);
          e.vx = approach(e.vx, clamp((to - e.x) * 0.12, -2.9, 2.9), 0.3);
          e.x += e.vx;
          // 真上に追いつくまでは追う(逃げ続けても、しばらくすると止まる)
          if ((e.tm >= chase && Math.abs(to - e.x) < 10 && Math.abs(h.vx) < 1) || e.tm >= chase * 5) {
            k.fx('po_tomaru', e.x + T, e.y + T, e.aim);
            e.st = 1;
            e.tm = 1000;
            e.vx = 0;
          }
        } else if (e.tm < 1000 + hold) e.x += e.tm % 2 ? 1 : -1;
        else {
          e.st = 2;
          shootTama(k, e.x + T, e.y + T * 1.5, 0, d.spd ?? 6, e.id);
        }
      } else if (!alive(e, k)) {
        e.st = 0;
        e.tm = 0;
        e.k++;
        e.aim = 1 - e.aim;
        lightMato(e, k, -1);
      }
      return;
    }
    // rows と rally: 口と的の段を、組の順に光らせる
    const rows: number[] = d.rows ?? [0];
    const pairs: [number, number][] = d.pairs ?? [[0, 0]];
    const pick = (): void => {
      [e.row, e.out] = pairs[e.k % pairs.length];
      lightMato(e, k, e.out);
      k.fx('po_hikaru', e.x, e.by + rows[e.row] * T + T / 2, e.row);
    };
    const shot = (v: number): void => {
      shootTama(k, e.x - T * 0.3, e.by + rows[e.row] * T + T / 2, -v, 0, e.id);
      e.st = 2;
    };
    const v = mode === 'rally' ? (d.spds ?? [5, 5.8, 6.6, 7.4, 8.2, 9])[e.lv] : d.spd ?? 5;
    if (mode === 'rally') e.y = approach(e.y, e.by + rows[Math.max(0, e.row)] * T, 6);
    if (e.st === 0) {
      // 3回やられたら、ラリーは途中の速さから(やり直しを長くしない)
      if (e.tm === 1 && mode === 'rally' && s.fails >= 3 && e.n === 0 && e.fail === 0) e.lv = 2;
      if (e.tm === 1) pick();
      if (e.tm > 0) e.st = 1;
    } else if (e.st === 1) {
      if (e.tm >= warn) shot(v);
    } else if (e.st === 3) {
      // しゃもじを振って打ち返す
      if (e.tm >= 57) shot(v);
    } else if (!alive(e, k)) {
      // 返せなかった
      e.st = 0;
      e.tm = -40;
      if (mode === 'rally') {
        e.fail++;
        e.lv = e.fail >= 3 ? Math.max(0, e.lv - 2) : 0;
      }
      lightMato(e, k, -1);
    }
  },
  on: (e) => e.done === 1,
});
/** 光っている的に返した玉が当たった。大砲に知らせる */
function scored(q: Ent, k: Ctx): void {
  const g = k.def(q).grp ?? 0;
  const e = k.s.e.find((o) => o.t === 'po_taiho' && o.sec === q.sec && (k.def(o).grp ?? 0) === g && k.def(o).mode !== 'fix');
  if (!e) return;
  const d = k.def(e);
  e.k++;
  e.n++;
  e.hurt = 24;
  lightMato(e, k, -1);
  if (d.mode === 'rally') {
    const spds: number[] = d.spds ?? [5, 5.8, 6.6, 7.4, 8.2, 9];
    if (++e.lv >= spds.length) {
      e.st = 9;
      e.tm = 0;
      e.done = 1;
      e.out = -1;
      k.fx('po_hanabi', e.x + T, e.y);
      k.stop(12);
      return;
    }
    const pairs: [number, number][] = d.pairs ?? [[0, 0]];
    [e.row, e.out] = pairs[e.k % pairs.length];
    lightMato(e, k, e.out);
    e.st = 3;
    e.tm = 0;
    k.fx('po_kaesu', e.x, e.y, e.lv);
    k.stop(4);
    return;
  }
  if (e.n >= (d.need_n ?? 4)) {
    e.st = 9;
    e.done = 1;
    k.fx('po_hanabi', e.x + T, e.y);
    k.stop(6);
  } else {
    e.st = 0;
    e.tm = -30;
    if (d.mode === 'track') e.aim = 1 - e.aim;
  }
}
const mato = {
  make: (d: any) => ({ x: d.x + (d.side === 'R' ? 0 : T / 2), w: T / 2, h: T * 2, solid: 0, lit: 0, n: 0, hit: 99 }),
  step(e: Ent) {
    if (e.hit < 99) e.hit++;
  },
  /** 墨玉が当たった。true で玉が消える */
  tama(q: Ent, e: Ent, k: Ctx): boolean {
    if (!e.back) return false;
    if (!q.lit && k.def(q).ch === undefined) return false;
    q.n++;
    q.hit = 0;
    k.fx('po_gong', q.x + q.w / 2, q.y + q.h / 2, q.lit ? 1 : 0);
    if (q.lit) scored(q, k);
    return true;
  },
  on: (e: Ent, k: Ctx) => k.def(e).ch !== undefined && e.n > 0,
};
registerEnt('po_mato', mato);

const daruma = {
  // 押せる(push)。2人で押すと1.6、1人だと0.5。st=1 で割れている
  make: (d: any) => ({ x: d.x - T * 0.375, y: d.y + T - T * 1.75, w: T * 1.75, h: T * 1.75, solid: 1, body: 1, mass: 2, push: 0.16, vx: 0, vy: 0, g: 1, on: 0, onId: -1, st: 0, tm: 0, np: 0, rot: 0, fin: 0, bx: d.x - T * 0.375, by: d.y + T - T * 1.75, pushedBy: 0, pushedF: -9 }),
  step(e: Ent, k: Ctx) {
    const { s, lv } = k;
    // 役目(信号 bye)が終わったら、けむりになって消える
    const bye = k.def(e).bye;
    if (bye !== undefined && !e.st && k.sig(bye) > 0 && ++e.fin > 45) {
      smashDaruma(e, k);
      k.fx('po_hanabi', e.x + e.w / 2, e.y);
    }
    if (e.st) {
      if (e.fin > 45) return;
      if (++e.tm >= 60) {
        const r = { x: e.bx, y: e.by, w: e.w, h: e.h };
        if (s.h.some((h) => !h.gone && overlap(h, r))) return;
        Object.assign(e, { x: e.bx, y: e.by, st: 0, tm: 0, vx: 0, vy: 0, solid: 1, rot: 0 });
        k.fx('smoke', e.x + e.w / 2, e.y + e.h / 2);
      }
      return;
    }
    // 2人が同じ側から触れていれば、押す力がそろう
    let n = 0;
    for (const h of s.h) if (!h.gone && h.on && h.y + h.h > e.y + 8 && (Math.abs(h.x + h.w - e.x) < 40 || Math.abs(e.x + e.w - h.x) < 40)) n++;
    e.push = n > 1 ? 0.5 : 0.16;
    if (e.np > 0) e.np--;
    e.vy = Math.min(e.vy + (e.vy < 0 ? GRAV_UP : GRAV_DN), PO.CAP);
    const x = e.x + e.w / 2;
    const y = e.y + e.h / 2;
    const solid = e.solid;
    e.solid = 0;
    const r = e.np ? null : passBody(k, e as any, 0, 18);
    e.solid = solid;
    if (r) {
      e.np = PO.NP;
      e.on = 0;
      k.fx('po_go', x, y, 2, r.v);
      k.fx('po_out', e.x + e.w / 2, e.y + e.h / 2, 2, 1);
      return;
    }
    if (e.on) e.vx = approach(e.vx, 0, 0.4);
    else {
      // 床の穴の上なら、中心へ寄せる
      const a = portalOf(s).h.find((q) => q && q.k === 'f' && q.p > y && Math.abs(q.c - x) < T * 1.5);
      if (a && e.vy > 0) {
        e.vx = 0;
        bodyX(s, lv, e as any, clamp(a.c - x, -2.5, 2.5));
      }
    }
    const mv = bodyX(s, lv, e as any, e.vx);
    e.rot += mv / (e.w / 2);
    const v = e.vy;
    bodyY(s, lv, e as any, v);
    if (hit.kind) {
      if (v > 5) k.fx('po_dosun', e.x + e.w / 2, e.y + e.h);
      e.on = v > 0 ? hit.kind : 0;
      e.onId = hit.kind === 2 && hit.ent ? hit.ent.id : -1;
      e.vy = 0;
    } else e.on = 0;
    if (e.y > lv.H * T + 40) smashDaruma(e, k);
  },
  tama(q: Ent, _e: Ent, k: Ctx): boolean {
    if (q.st) return false;
    k.fx('po_bisha', q.x, q.y + q.h / 2, 0);
    q.hurt = (q.hurt ?? 0) + 1;
    // 押されている間は盾になる。だれも支えていないと割れる
    if (k.s.f - q.pushedF > 20 && !k.s.h.some((h) => !h.gone && h.y + h.h > q.y && h.y < q.y + q.h && Math.abs(h.x + h.w / 2 - q.x - q.w / 2) < T * 2.4)) smashDaruma(q, k);
    return true;
  },
};
function smashDaruma(e: Ent, k: Ctx): void {
  e.st = 1;
  e.tm = 0;
  e.solid = 0;
  k.fx('break', e.x + e.w / 2, e.y + e.h / 2, 1, e.w);
}
registerEnt('po_daruma', daruma);

registerEnt('po_tako', {
  // u=位相 hit[i]=当たってからの残り st=1 で落ちた。st=2 はまだ下に隠れている(from 枚落ちたら揚がる)
  make: (d) => ({ w: T * (d.w ?? 3), h: T * (d.h ?? 2), solid: 0, by: d.y, u: d.at ?? 0, hit: [0, 0], st: d.from ? 2 : 0, tm: 0, vy: 0, up: 0 }),
  step(e, k) {
    const d = k.def(e);
    if (e.st === 2) {
      if (k.sig(d.ch) < d.from) return;
      e.st = 0;
      e.up = 16 * T;
      k.fx('po_ageru', e.x + e.w / 2, e.y);
    }
    if (e.st) {
      e.tm++;
      e.vy += 0.3;
      e.y += e.vy;
      return;
    }
    e.u++;
    e.up = approach(e.up, 0, 7);
    e.y = e.by + e.up + dsin((e.u / (d.per ?? 180)) * TAU) * (d.amp ?? 1) * T;
    for (const i of [0, 1]) if (e.hit[i] > 0) e.hit[i]--;
  },
  touch(e, h, i, k) {
    if (e.st || e.up > 0) return;
    const d = k.def(e);
    if (e.hit[i] > 280 || Math.abs(h.vx) < 6) return;
    const o = portalOf(k.s);
    k.fx('po_tako', e.x + e.w / 2, e.y + e.h / 2, i, d.who === undefined || d.who === i ? 1 : 0);
    h.vx *= 0.25;
    o.bul[i] = 0;
    if (d.who !== undefined && d.who !== i) {
      e.hit[i] = 300;
      return;
    }
    e.hit[i] = 300;
    if (d.who === i || (e.hit[0] > 0 && e.hit[1] > 0)) {
      e.st = 1;
      e.vy = -4;
      k.stop(6);
      k.fx('po_ochiru', e.x + e.w / 2, e.y + e.h / 2);
    }
  },
  on: (e) => e.st === 1,
});

registerEnt('po_kago', {
  // 具の入ったかご。信号 ch で縄が切れ、床まで落ちて開く。同じ区画の具(gu)を中に入れて運ぶ
  make: (d) => ({ w: T, h: T, solid: 0, st: 0, vy: 0 }),
  step(e, k) {
    const g = k.s.e.find((q) => q.t === 'gu' && q.sec === e.sec);
    if (g && !g.gone) {
      g.x = e.x + (T - g.w) / 2;
      g.y = e.y + (T - g.h) / 2;
    }
    if (e.st === 0 && k.sig(k.def(e).ch) > 0) {
      e.st = 1;
      k.fx('po_ochiru', e.x + T / 2, e.y);
    } else if (e.st === 1) {
      e.vy = Math.min(e.vy + 0.5, 12);
      e.y += e.vy;
      const y = Math.floor((e.y + T) / T);
      if (isSolidCode(tileAt(k.lv, Math.floor((e.x + T / 2) / T), y))) {
        e.y = y * T - T;
        e.st = 2;
        k.fx('break', e.x + T / 2, e.y + T / 2, 1, T);
      }
    }
  },
});
