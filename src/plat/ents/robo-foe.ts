// 9章 敵: からくり足軽・弓足軽・鬼・大凧・転がる俵と、波の係
import { registerEnt } from '../reg.ts';
import { approach, sign } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import type { Body, Ent } from '../state.ts';
import { sweepX, sweepY } from '../phys.ts';
import { PUNCH, RB, STOMP, THROWN, cxOf, footOf, near, robo, strike, warn } from '../rules/robo-core.ts';
import type { Punch, Side } from '../rules/robo-core.ts';
import { shoot } from './robo.ts';
import { lob } from './robo-throw.ts';

type D = EntDef & { x: number; y: number };
/** ばねのように飛んでいく。敵を倒したときの共通の終わり方 */
function fly(e: Ent, k: { fx: any }, d: number): void {
  e.st = 9;
  e.tm = 0;
  e.vx = d * 6.5;
  e.vy = -9;
  k.fx('robo_taosu', e.x + e.w / 2, e.y + e.h / 2, d);
}
function flying(e: Ent): void {
  e.vy += 0.4;
  e.x += e.vx;
  e.y += e.vy;
  if (++e.tm > 70) e.gone = 1;
}
const body = (d: D, w: number, h: number) => ({ x: d.x + T / 2 - w / 2, y: d.y + T - h, w, h, vx: 0, vy: 0, g: 1, on: 0, onId: -1, solid: 0, st: 0, tm: 0, cd: 0 });

// ── からくり足軽。近づいて足に取りつく ──
registerEnt('rashi', {
  make: (d: D) => ({ ...body(d, 30, 40), slot: 0, dir: -1 }),
  step(e, k) {
    const r = robo(k.s);
    if (!r) return;
    if (e.st === 9) return flying(e);
    if (e.cd > 0) e.cd--;
    if (e.st === 2) {
      if (++e.tm > RB.STUN) e.st = 0;
    } else if (e.st === 1) {
      // 取りついている
      e.x = cxOf(r) + (e.slot - 1) * 27 - 15;
      e.y = footOf(r) - 40;
      e.tm++;
      return;
    } else {
      const dx = cxOf(r) - (e.x + 15);
      const see = Math.abs(dx) < T * (k.def(e).see ?? 9) && Math.abs(footOf(r) - e.y - e.h) < T * 3;
      if (see && !e.tm) k.fx('robo_ashigaru', e.x + 15, e.y);
      if (see) e.tm++;
      e.dir = sign(dx) || -1;
      e.vx = see && r.quiet === 0 ? approach(e.vx, e.dir * 1, 0.1) : 0;
      if (see && e.cd === 0 && near({ x: r.x + 8, y: footOf(r) - 40, w: r.w - 16, h: 40 }, e as any) && r.on && r.swT === 0) {
        const used = k.s.e.filter((q) => q.t === 'rashi' && q.st === 1 && !q.gone).map((q) => q.slot);
        if (used.length < 3) {
          e.st = 1;
          e.tm = 0;
          e.slot = [1, 0, 2].find((n) => !used.includes(n)) ?? 1;
          k.fx('robo_toritsuku', e.x + 15, e.y + 10, used.length + 1);
        }
      }
    }
    e.vy = Math.min(9, e.vy + 0.5);
    if (e.st === 0) {
      // 崖の手前で止まる
      const foot = { ...(e as any), x: e.x + e.vx * 6 } as Body;
      if (sweepY(k.s, k.lv, foot, 40, false) >= 40) e.vx = 0;
      e.x += sweepX(k.s, k.lv, e as any, e.vx);
    }
    const m = sweepY(k.s, k.lv, e as any, e.vy, false);
    e.y += m;
    if (m < e.vy - 0.01) e.vy = 0;
  },
});
STOMP.rashi = (e, k, _d, r) => {
  if (e.st !== 9) fly(e, k, e.st === 1 ? (e.slot === 0 ? -1 : e.slot === 2 ? 1 : -r.face) : sign(e.x + 15 - cxOf(r)) || 1);
};
PUNCH.rashi = (e, k, p) => {
  if (e.st === 1 || e.st === 9) return 0;
  fly(e, k, p.d === 2 ? 1 : p.d);
  return 1;
};
THROWN.rashi = (e, k, m) => {
  if (e.st !== 9) fly(e, k, sign(m.vx) || 1);
  return false;
};
/** 俵がロボへ転がってくる途中か。弓と爆弾は、その間は待つ(前と後ろが重ならないように) */
const rolling = (k: { s: any }, r: { x: number; w: number }): boolean => k.s.e.some((q: Ent) => q.t === 'rtawara' && !q.gone && q.st !== 9 && (q.vx > 0 ? q.x < r.x + r.w : q.x + q.w > r.x));
/** 腕が守っている最中か。俵は、その間は出てこない */
const busy = (k: { s: any }): boolean => k.s.e.some((q: Ent) => !q.gone && ((q.t === 'rarrow' && q.st !== 1) || (q.t === 'rmono' && q.st === 1) || (q.t === 'ryumi' && q.st === 0 && q.tm > (q.every ?? 120) - 60)));
// ── 弓足軽 ──
registerEnt('ryumi', {
  make: (d: D) => ({ ...body(d, 30, 40), dir: d.dir === 'R' ? 1 : -1, tm: d.phase ?? 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r) return;
    if (e.st === 9) return flying(e);
    if (e.st === 2) {
      if (++e.cd > RB.STUN) {
        e.st = 0;
        e.tm = 0;
      }
      return;
    }
    e.dir = cxOf(r) > e.x ? 1 : -1;
    const every = d.every ?? e.every ?? 120;
    if (e.tm < every - 50 && (r.quiet > 0 || Math.abs(cxOf(r) - e.x) > T * 24)) return;
    if (e.tm === every - 51 && rolling(k, r)) return;
    e.tm++;
    if (e.tm === every - 50) {
      warn(k, -e.dir as Side, 50);
      k.fx('robo_kiri', e.x + 15, e.y + 14);
    }
    if (e.tm >= every) {
      e.tm = 0;
      shoot(k, e.x + 15 + e.dir * 20, e.y + 8, e.dir * (d.spd ?? 4));
    }
  },
});
STOMP.ryumi = (e) => {
  if (e.st === 0) {
    e.st = 2;
    e.cd = 0;
  }
};
PUNCH.ryumi = PUNCH.rashi;
THROWN.ryumi = THROWN.rashi;

// ── 鬼。c の人が腕のときだけ拳が効く ──
export const ONI = { WARN: 60, REACH: T * 2.5, HP: 3 } as const;
registerEnt('roni', {
  make: (d: D) => ({ ...body(d, 64, 80), c: d.c ?? 0, hp: d.hp ?? ONI.HP, dir: -1, shk: 0 }),
  step(e, k) {
    const r = robo(k.s);
    if (!r) return;
    if (e.st === 9) return flying(e);
    if (e.shk > 0) e.shk--;
    const dx = cxOf(r) - (e.x + 32);
    if (e.st === 0) {
      e.dir = sign(dx) || 1;
      const gap = Math.abs(dx) - 72;
      if (gap > T * 1.2) e.x += sweepX(k.s, k.lv, e as any, r.quiet > 0 ? 0 : e.dir * 1);
      if (e.cd > 0) e.cd--;
      else if (gap < T * 2 && r.quiet === 0) {
        e.st = 1;
        e.tm = 0;
        warn(k, -e.dir as Side, ONI.WARN);
        k.fx('robo_oni', e.x + 32, e.y, e.c);
      }
    } else if (e.st === 1) {
      if (++e.tm >= ONI.WARN) {
        e.st = 3;
        e.tm = 0;
        k.fx('robo_kanabo', e.x + 32 + e.dir * 70, e.y + 70, e.dir);
        strike(k, { x: e.dir > 0 ? e.x + 40 : e.x + 24 - ONI.REACH, y: e.y - 10, w: ONI.REACH, h: 86 }, { from: -e.dir as Side, by: 'arm', why: 'oni', kb: 2.6 });
      }
    } else if (e.st === 3) {
      if (++e.tm > 50) {
        e.st = 0;
        e.cd = 50;
      }
    } else if (++e.tm > RB.STUN) e.st = 0;
  },
});
STOMP.roni = (e) => {
  if (e.st < 9) {
    e.st = 2;
    e.tm = 0;
  }
};
PUNCH.roni = (e, k, p) => {
  if (e.st === 9) return 0;
  e.shk = 12;
  if (e.c !== p.by) return 2;
  e.hp -= p.pow;
  if (e.hp <= 0) fly(e, k, p.d === 2 ? 1 : p.d);
  else e.x += sweepX(k.s, k.lv, e as any, (p.d === 2 ? 0 : p.d) * 18);
  return 1;
};

// ── 大凧。上パンチ2発 ──
registerEnt('rtako', {
  // 文字の位置が高さ。ロボの上をふらふら追い、爆弾を落とす。every=爆弾の間隔
  make: (d: D) => ({ x: d.x, y: d.y, w: 96, h: 32, solid: 0, st: 0, tm: 0, hp: d.hp ?? 2, vx: 0, vy: 0, shk: 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r) return;
    if (e.st === 9) return flying(e);
    if (e.shk > 0) e.shk--;
    const want = cxOf(r) + (e.tm < 60 ? 70 : 0);
    e.vx = approach(e.vx, sign(want - e.x - 48) * 1.5, 0.05);
    e.x += e.vx;
    if (r.quiet > 0 || (e.tm === 150 && rolling(k, r))) return;
    if (++e.tm >= (d.every ?? e.every ?? 190)) {
      e.tm = 0;
      lob(k, 'hanabi', e.x + 48, e.y + 30, e.x + 48, r.on ? footOf(r) : r.y + r.h, 60, 0);
      warn(k, 2, 50);
      k.fx('robo_kiri', e.x + 48, e.y + 30);
    }
  },
});
PUNCH.rtako = (e, k, p) => {
  if (e.st === 9) return 0;
  e.hp -= p.pow;
  e.shk = 12;
  if (e.hp <= 0) fly(e, k, 1);
  return 1;
};

// ── 転がる俵。盾か拳で砕く、四股で飛ばす、俵へ向かって跳ぶ ──
registerEnt('rkoro', {
  // 俵の出口。文字は床のすぐ上の行。dir=R/L every spd phase
  make: (d: D) => ({ w: T, h: T, solid: 0, dir: d.dir === 'L' ? -1 : 1, tm: d.phase ?? 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r || k.s.sec !== e.sec || r.quiet > 0) return;
    if (d.ch !== undefined && !k.sig(d.ch)) return;
    if (++e.tm >= (d.every ?? e.every ?? 150)) {
      e.tm = 0;
      rollTawara(k, e.x + 16, e.y + T, e.dir, d.spd ?? 4);
    }
  },
});
export function rollTawara(k: { spawn: any; fx: any } & any, x: number, floor: number, dir: number, spd = 4): void {
  k.spawn('rtawara', { x: x - 20, y: floor - 40, w: 40, h: 40, vx: dir * spd, vy: 0, g: 1, on: 0, onId: -1, st: 0, tm: 0, rot: 0 });
  warn(k, -dir as Side, 44);
  k.fx('robo_gorogoro', x, floor - 24);
}
registerEnt('rtawara', {
  step(e, k) {
    if (e.st === 9) return flying(e);
    e.tm++;
    e.x += e.vx;
    e.rot += e.vx / 20;
    e.vy = Math.min(9, e.vy + 0.5);
    const m = sweepY(k.s, k.lv, e as any, e.vy, false);
    e.y += m;
    if (m < e.vy - 0.01) e.vy = 0;
    // 当たりは甘め。その場で跳んでも約15フレーム、俵へ向かって跳べば20フレーム以上の余裕がある
    const from: Side = e.vx > 0 ? -1 : 1;
    const box = { x: e.x + 13, y: e.y + 16, w: 14, h: 24 };
    const r = robo(k.s);
    const res = r && (near(box, { x: r.x + 18, y: r.y, w: r.w - 36, h: r.h }) || (r.sh > 0 && r.shD === from)) ? strike(k, box, { from, by: 'leg', why: 'tawara' }) : 0;
    if (res || e.tm > 700) {
      e.gone = 1;
      k.fx('robo_kudake', e.x + 20, e.y + 20, 3, 48);
    }
  },
});
STOMP.rtawara = (e, k, _d, r) => {
  if (e.st !== 9) fly(e, k, sign(e.x + 20 - cxOf(r)) || 1);
};
PUNCH.rtawara = (e, k, p) => {
  if (e.st === 9) return 0;
  fly(e, k, p.d === 2 ? 1 : p.d);
  return 1;
};

// ── 波の係。list を順に出し、全部倒すと次へ。終わると信号 ch ──
registerEnt('rwave', {
  // list: [[{t:'ryumi', x:38, …}, …], …]。x は区画の列、床は文字のすぐ下。y(高さ、タイル)を付けると宙。t は ryumi roni rtako rashi。
  // koro: ['R','LR',''] のように、波ごとに俵が転がってくる向き(R=左から右へ)を付けられる
  make: () => ({ w: T, h: T, solid: 0, tall: 1, n: -1, tm: 0, fin: 0 }),
  on: (e) => e.fin === 1,
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r || k.s.sec !== e.sec || e.fin) return;
    const sx = k.lv.secs[e.sec].x;
    if (e.n < 0) {
      if (cxOf(r) < sx + T * (d.near ?? 8)) return;
      // やられてやり直すときは、前に着いた波から
      const st = k.s.st as any;
      if (k.s.fails && st.nami?.[0] === e.sec) {
        e.n = st.nami[1] - 1;
        e.tm = -30;
      }
    } else if (k.s.e.some((q) => q.wave === e.id && !q.gone && q.st !== 9)) {
      const koro: string = d.koro?.[e.n] ?? '';
      if (koro && r.quiet === 0 && ++e.tm >= (d.every ?? 150) && !busy(k)) {
        e.tm = 0;
        e.side = (e.side ?? 0) + 1;
        const c = koro[e.side % koro.length];
        rollTawara(k, c === 'R' ? sx + T : sx + k.lv.secs[e.sec].w - T, e.y + T, c === 'R' ? 1 : -1);
      }
      return;
    }
    if (e.n >= 0 && e.tm >= 0) {
      // 波の終わり。残った俵も一緒に吹き飛ぶ
      for (const q of k.s.e) if (q.t === 'rtawara' && q.st !== 9) fly(q, k, sign(q.x + 20 - cxOf(r)) || 1);
      e.tm = -60;
    }
    if (e.n >= 0 && ++e.tm < 0) return;
    e.tm = 0;
    if (++e.n >= d.list.length) {
      e.fin = 1;
      k.fx('robo_wave1', cxOf(r), r.y);
      return;
    }
    (k.s.st as any).nami = [e.sec, e.n];
    k.fx('robo_wave', cxOf(r), r.y, e.n);
    for (const q of d.list[e.n]) {
      const at = { ...q, x: sx + q.x * T, y: e.y - (q.y ?? 0) * T } as D;
      const base = q.t === 'rtako' ? { x: at.x, y: at.y, w: 96, h: 32, solid: 0, st: 0, tm: 0, hp: q.hp ?? 2, vx: 0, vy: 0, shk: 0 }
        : q.t === 'roni' ? { ...body(at, 64, 80), c: q.c ?? 0, hp: q.hp ?? ONI.HP, dir: -1, shk: 0 }
        : { ...body(at, 30, 40), slot: 0, dir: -1, tm: q.phase ?? 0 };
      const { t, x: _x, y: _y, ...more } = q;
      k.spawn(t, { ...more, ...base, wave: e.id, sec: e.sec });
      k.fx('robo_deru', at.x + 16, at.y);
    }
  },
});
