// 9章 一歩モードの石・でか鞠と、トロッコの壁・よじ登りの桶
import { registerEnt } from '../reg.ts';
import { rndInt } from '../../core/state.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import type { Ent } from '../state.ts';
import { takeGu } from './base.ts';
import { PUNCH, armOf, cxOf, footOf, hurt, near, robo, turnOwner, warn, yen } from '../rules/robo-core.ts';
import { kickBox, shove } from '../rules/robo-step.ts';
import { hitHand, holdX, holdY, handY } from '../rules/robo-ride.ts';
import { hitWall } from './robo.ts';

type D = EntDef & { x: number; y: number };

registerEnt('fumi', {
  // k: r 朱の石 / b 青緑の石 / mud ぬかるみ / plate 踏切板。床の行に置くと足場になる(mud は床の1つ上の行でもよい)
  make: (d: D) => ({ w: T, h: T, solid: 0, k: d.k ?? 'mud', c: Math.round(d.x / T), r: Math.round(d.y / T), to: d.to ?? 6 }),
});

registerEnt('rotoshi', {
  // 前の足が at の列(区画の中)に着くと、同じ区画の具を宙から床へ落とす
  make: (d: D) => ({ w: T, h: T, solid: 0, tall: 1, st: 0, tm: 0, at: d.at ?? 0 }),
  step(e, k) {
    const r = robo(k.s);
    if (!r || r.mode !== 'step' || k.s.sec !== e.sec || e.st === 2) return;
    const g = k.s.e.find((q) => q.t === 'gu' && q.sec === e.sec && !q.gone);
    if (!g) return;
    if (e.st === 0) {
      if (Math.max(r.st.f[0], r.st.f[1]) < k.lv.secs[e.sec].x / T + e.at) return;
      e.st = 1;
      k.fx('robo_otoshi', g.x + 12, g.y);
    }
    e.tm += 0.4;
    g.y += e.tm;
    if (g.y >= (r.st.row - 1) * T + 4) {
      g.y = (r.st.row - 1) * T + 4;
      e.st = 2;
      k.fx('robo_land', g.x + 12, g.y + 24, 4);
    }
  },
});

// ── でか鞠 ──
registerEnt('rmariba', {
  // 鞠の出口。文字は床のすぐ上の行。every=1個さばいてから次まで spd。扉(rwall tobira)が残り2になると2個続けて来る
  make: () => ({ w: T, h: T, solid: 0, tm: 40, n: 0 }),
  step(e, k) {
    const d = k.def(e);
    const r = robo(k.s);
    if (!r || k.s.sec !== e.sec || cxOf(r) < k.lv.secs[e.sec].x + T * (d.near ?? 4)) return;
    const door = k.s.e.find((q) => q.t === 'rwall' && q.k === 'tobira' && q.sec === e.sec && !q.gone);
    if (!door) return;
    const live = k.s.e.filter((q) => q.t === 'rmari' && !q.gone && q.st === 0).length;
    if (live && !e.n) return;
    if (++e.tm < (d.every ?? 90)) return;
    e.tm = 0;
    if (e.n > 0) e.n--;
    else if (door.hp <= 2) e.n = 1;
    k.spawn('rmari', { x: e.x - 24, y: e.y + T - 80, w: 80, h: 80, vx: -(d.spd ?? 2.4), vy: 0, st: 0, rot: 0, tm: 0, by: 0 });
    k.fx('robo_marikuru', e.x, e.y - 20);
    warn(k, 1, 40);
  },
});
registerEnt('rmari', {
  step(e, k) {
    const r = robo(k.s);
    if (!r) return;
    e.tm++;
    e.x += e.vx;
    e.rot += e.vx / 40;
    if (e.st === 0) {
      const kb = kickBox(r);
      const box = { x: e.x + 8, y: e.y + 8, w: 64, h: 72 };
      if (kb && near(box, kb)) {
        const who = r.st.mv >= 0 ? turnOwner(r) : 0;
        e.by = who;
        e.st = kb.up ? 2 : 1;
        e.vx = kb.up ? 1.6 : 7;
        e.vy = kb.up ? -9.6 : -2;
        k.fx('robo_keru', e.x + 10, e.y + 44, who, kb.up ? 1 : 0);
        k.stop(6);
      } else if (e.x + 12 < (Math.max(r.st.f[0], r.st.f[1]) + 0.5) * T && !k.s.dead) {
        const who = turnOwner(r);
        e.gone = 1;
        k.fx('robo_hazumu', e.x + 40, e.y + 40);
        hurt(k, who, 1, 'mari');
        if (!k.s.dead) shove(k, r, 1, 50, 'siri');
      }
      return;
    }
    const y0 = k.def(e);
    void y0;
    e.vy += 0.35;
    e.y += e.vy;
    for (const q of k.s.e) {
      if (q.gone || q === e || !near(e as any, q as any)) continue;
      if (q.t === 'gu') takeGu(q, e.by, k);
      else if (q.t === 'rwall' && e.st === 1) {
        hitWall(q, k, 1, e.by);
        k.stop(5);
        return pop(e, k);
      }
    }
    const floor = r.st.row * T - 80;
    if (e.y >= floor) {
      e.y = floor;
      if (e.st === 2 || e.tm > 400) return pop(e, k);
      e.vy = -Math.abs(e.vy) * 0.4;
    }
    if (e.tm > 500) e.gone = 1;
  },
});
function pop(e: Ent, k: { fx: (n: string, x?: number, y?: number, a?: number, b?: number) => void }): void {
  e.gone = 1;
  k.fx('robo_hazumu', e.x + 40, e.y + 40);
}

// ── トロッコの壁 ──
registerEnt('cwall', {
  // 文字は線路のすぐ上の行。at: up 上の腕 / low 下の腕 / both 両方 / gate 大門(120f止まって合計6発)
  make: (d: D) => ({ x: d.x, y: d.y + T - T * 4, w: T, h: T * 4, solid: 0, at: d.at ?? 'up', u: d.at === 'low' ? 1 : 0, l: d.at === 'up' ? 1 : 0, hp: d.at === 'gate' ? 6 : 1, tm: 0, shk: 0 }),
  step(e, k) {
    const r = robo(k.s);
    if (!r || r.mode !== 'cart') return;
    if (e.shk > 0) e.shk--;
    const d = e.x - (r.x + r.w);
    if (e.at === 'gate') {
      if (d < 44 && d > -40) {
        r.ca.hold = 2;
        if (++e.tm >= 120) {
          e.tm = 0;
          e.hp = 6;
          hurt(k, 'both', 1, 'gate');
          k.fx('robo_kaan', e.x, e.y + 60, 1);
        }
      }
      return;
    }
    if (d < -6) {
      // 割り残しに、車ごと突っ込んだ
      if (d > -T * 8 && (!e.u || !e.l)) hurt(k, !e.u && !e.l ? 'both' : !e.u ? armOf(r) : r.leg, 1, 'kabe');
      e.gone = 1;
      k.fx('robo_kowasu', e.x + 16, e.y + 64, 4, 128);
    }
  },
});
PUNCH.cwall = (e, k, p) => {
  if (e.at === 'gate') {
    e.shk = 12;
    if (--e.hp > 0) return 1;
    e.gone = 1;
    k.fx('robo_kowasu', e.x + 16, e.y + 64, 7, 200);
    yen(k, p.by, 5000000, e.x, e.y);
    return 1;
  }
  if (p.arm === 0 ? e.u : e.l) return 0;
  if (p.arm === 0) e.u = 1;
  else e.l = 1;
  e.shk = 12;
  if (e.u && e.l) {
    e.gone = 1;
    k.fx('robo_kowasu', e.x + 16, e.y + 64, 0, 128);
    yen(k, p.by, 12000, e.x, e.y);
  }
  return 1;
};

// ── よじ登りの桶 ──
registerEnt('roke', {
  // 天守の桶。at=この段に手が来たら落ちてくる side=0 左 1 右 2 どちらか(乱数) 3 左→右と続けて。文字の位置は関係ない
  make: (d: D) => ({ w: T, h: T, solid: 0, tall: 1, at: d.at ?? 6, side: d.side ?? 2, st: 0, tm: 0, n: 0, i: 0, x: d.x, y: d.y }),
  step(e, k) {
    const r = robo(k.s);
    if (!r || r.mode !== 'climb' || k.s.sec !== e.sec) return;
    if (e.st === 0) {
      if (Math.max(r.cl.n[0], r.cl.n[1]) < e.at) return;
      e.st = 1;
      e.tm = 0;
      e.i = e.side === 1 ? 1 : e.side === 2 ? rndInt(k.s, 2) : 0;
      e.x = holdX(r, e.i) - 16;
      e.y = holdY(r, e.at + 9);
      k.fx('robo_okekuru', e.x + 16, e.y + 60, e.i);
      warn(k, 2, 50);
    } else if (e.st === 1) {
      // 予告。落ちてくる列に影が伸びる
      if (++e.tm >= 60 - 24) {
        e.st = 2;
        e.tm = 0;
      }
    } else {
      e.y += 3 + e.tm * 0.4;
      e.tm++;
      const i = e.i as 0 | 1;
      if (near({ x: e.x, y: e.y, w: 32, h: 32 }, { x: holdX(r, i) - 14, y: handY(r, i) - 10, w: 28, h: 40 }) && hitHand(k, r, i)) {
        k.fx('robo_kudake', e.x + 16, e.y + 16, 1, 40);
        e.y = 1e6;
      }
      if (e.tm > 50) {
        if (e.side === 3 && e.n === 0) {
          e.n = 1;
          e.st = 1;
          e.tm = 0;
          e.i = 1;
          e.x = holdX(r, 1) - 16;
          e.y = holdY(r, e.at + 9);
          warn(k, 2, 50);
        } else e.gone = 1;
      }
    }
  },
});
void footOf;
