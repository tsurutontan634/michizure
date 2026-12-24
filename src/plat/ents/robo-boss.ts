// 9章 ボス「カミダノミ」。地図では1文字(床のすぐ上の行、左端)。戦いの種類は round で選ぶ。
//   { t: 'kami', round: 1, ch: 1 }  倒すと ch の信号が入る(門などに使う)
//   round 1 足と腕     hp 18。上段(しゃがむ)・下段(跳ぶ)・正面(盾)。はじめの3回は必ず 上→下→正面
//         2 色よろい   hp 12。2減るごとに よろいが 朱→緑→朱→緑。その色の人が腕の時だけ効く。二連撃
//         1・2 とも、体力が半分になると1度だけ、双子の「せーの」がずれて勝手に転ぶ(長い隙。2戦目は、その間に代わってもう2発)
//         3 がっぷり   区画の rules を { robo: { mode: 'step' } } に。win(既定 8)歩押すと勝ち、lose(6)歩押されると ねじ−1
//         4 町を投げるな hp 5(最後の五重塔が とどめになる)。list の順に物を投げてくる。投げ返して当てる。半分になると鐘を1回投げる
//         5 二人パンチ  よろけている。line(区画の列、既定 20)の赤い線を越えて、2人とも B(溜めている腕は、離すだけでもよい)。480f で起きて2回投げる
// やられてやり直すと、前に減らした分のほとんどが残っている(s.st.kami = [戦, 残り体力])
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import { rndInt } from '../../core/state.ts';
import { clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import type { Ent } from '../state.ts';
import { sweepX } from '../phys.ts';
import { PUNCH, RB, THROWN, cxOf, footOf, hurt, robo, strike, warn } from '../rules/robo-core.ts';
import type { Robo, Side } from '../rules/robo-core.ts';
import { startStep, shove } from '../rules/robo-step.ts';
import { lob } from './robo-throw.ts';

type D = EntDef & { x: number; y: number };
export const KAMI = {
  W: 112, H: 150, SPD: 1.2, HP: [18, 12, 1, 5, 1],
  /** 攻撃 [予告, 当たるフレーム, 隙, 下端の高さ, 上端の高さ, 届くタイル] 0=上段 1=下段 2=正面 */
  ATK: [[60, 10, 100, 80, 200, 4], [60, 8, 100, 0, 32, 5], [70, 8, 100, 32, 110, 4]],
  ZUKO: [46, 170, 210], // ずっこけ: よろめく長さと、転んでいる隙(1戦目・2戦目)
  STUCK: 120, // 正面を盾で受けたときの隙
  WARN2: 50, GAP2: 45, REST2: 90, // 2戦目の二連撃
  PUSH: 100, CALL: 20, BACK: 40, // 3戦目の周期
  EVERY: 100, FALL: 90, // 4戦目の投げる間隔と、落ちるまで
  DIZZY: 480, TOP: 5, BOTH: 45, CHG: 20, // 5戦目
} as const;
/** 二人パンチの拳が届くまで */
export const ROCKET = 40;
export const NAGE = ['oke', 'ie', 'oke', 'neko', 'hanabi', 'ie', 'yatai', 'tou'];
const DMG: Record<string, number> = { oke: 0, ie: 1, neko: 1, yatai: 1, tou: 2, iwa: 1 };
/** よろいの色(2戦目)。-1=よろいなし */
export const yoroi = (e: Ent): -1 | 0 | 1 => (e.rd === 2 ? ((Math.floor((KAMI.HP[1] - e.hp) / 2) % 2) as 0 | 1) : -1);

// st: 0登場前 1間合い 2予告 3攻撃 4隙 5投げ(4戦目) 6よろけ(5戦目) 7土俵 8拳が飛んでくる 9星になる 10ずっこける途中
registerEnt('kami', {
  make: (d: D) => ({
    x: d.x, y: d.y + T - KAMI.H, w: KAMI.W, h: KAMI.H, solid: 0, wide: 1, tall: 1, rd: d.round ?? 1, hp: d.hp ?? KAMI.HP[(d.round ?? 1) - 1],
    st: 0, tm: 0, dir: -1, ak: 0, n: 0, same: 0, two: 0, shk: 0, bx: d.x, by: d.y, f0: 0, lost: 0, bell: 0, wk: 0, hot: 0, rec: 0, wake: 0, zk: 0,
  }),
  on: (e) => e.st === 9,
  step(e, k) {
    const r = robo(k.s);
    const d = k.def(e);
    if (e.shk > 0) e.shk--;
    if (!r || k.s.sec !== e.sec) return;
    e.tm++;
    // 屋台の具は、屋台が飛んでいる間だけ見える
    if (e.rd === 4 && !k.s.e.some((q) => q.t === 'rmono' && q.k === 'yatai' && !q.gone)) for (const q of k.s.e) if (q.t === 'gu' && k.def(q).eat && q.sec === e.sec) q.off = 1;
    if (e.st === 9) {
      e.x += 9;
      e.y -= 7;
      if (e.tm === 70) k.fx('robo_hoshi', e.x, e.y);
      if (e.tm > 90) e.off = 1;
      k.s.x.roboSumo = 0;
      return;
    }
    if (e.st === 0) {
      if (e.rd === 3) k.s.x.roboSumo = 1;
      if (e.tm === 1) kizu(e, k, d);
      if (e.tm < 50 || r.quiet > 0) return;
      k.fx('robo_kamiyo', e.x + 56, e.y, e.rd);
      e.st = e.rd === 3 ? 7 : e.rd === 4 ? 5 : e.rd === 5 ? 6 : 1;
      e.tm = e.rd === 4 ? 50 : 0;
      return;
    }
    if (e.st === 8) {
      // 二人パンチが飛んでいく
      r.vx = 0;
      r.inv = 200;
      if (e.tm >= ROCKET) beaten(e, k);
      return;
    }
    if (e.st === 7) return sumo(e, k, r, d);
    if (e.st === 5) return nage(e, k, r, d);
    if (e.st === 6) return futari(e, k, r, d);
    // 1・2戦目
    const F = e.by + T;
    hat(e, k, r, F);
    keepOut(e, k, r);
    const gap = e.dir < 0 ? e.x - r.x - r.w : r.x - e.x - e.w;
    if (e.st === 1) {
      e.dir = cxOf(r) < e.x + e.w / 2 ? -1 : 1;
      if (gap > T * 2.2) {
        const v = e.dir * KAMI.SPD;
        e.x += v;
        e.wk += KAMI.SPD;
        if (Math.floor(e.wk / 40) !== Math.floor((e.wk - KAMI.SPD) / 40)) k.fx('robo_oiashi', e.x + 56, F);
      }
      if (gap < T * 3 && e.tm > 24 && r.quiet === 0) begin(e, k, r);
      return;
    }
    if (e.st === 10) {
      // 「せーの」がずれて、自分で転ぶ
      if (e.tm < KAMI.ZUKO[0]) return;
      e.st = 4;
      e.tm = 0;
      e.zk = 2;
      e.ak = 2;
      e.hot = 0;
      e.rec = KAMI.ZUKO[e.rd];
      k.fx('robo_zukko', e.x + 56 - e.dir * 40, F);
      k.stop(8);
      return;
    }
    const [w0, act, rest, lo, hi, far] = KAMI.ATK[e.ak];
    const warnT = e.rd === 2 ? (e.two === 2 ? KAMI.GAP2 : KAMI.WARN2) : w0;
    if (e.st === 2) {
      if (e.tm >= warnT) {
        e.st = 3;
        e.tm = 0;
        e.hot = 0;
        k.fx('robo_kamifuri', e.x + 56 + e.dir * 80, F - (lo + hi) / 2, e.ak);
      }
      return;
    }
    if (e.st === 3) {
      if (!e.hot) {
        const box = { x: e.dir > 0 ? e.x + e.w - 20 : e.x - far * T + 20, y: F - hi, w: far * T, h: hi - lo - 0.5 };
        const res = strike(k, box, { from: -e.dir as Side, by: e.ak === 2 ? 'arm' : 'leg', guard: e.ak === 2, why: 'kami' });
        if (res) e.hot = res;
      }
      if (e.tm < act) return;
      if (e.rd === 2 && e.two === 1) {
        // 二連撃の2つめ
        e.two = 2;
        e.ak = e.ak === 2 ? 1 : 2;
        e.st = 2;
        e.tm = 0;
        warn(k, -e.dir as Side, KAMI.GAP2);
        k.fx('robo_kamiseno', e.x + 56, e.y, e.ak);
        return;
      }
      e.rec = e.rd === 2 ? KAMI.REST2 : e.hot === 2 ? KAMI.STUCK : rest;
      e.st = 4;
      e.tm = 0;
      return;
    }
    if (e.st === 4 && e.tm >= e.rec) {
      if (e.zk === 2) e.zk = 3;
      e.st = 1;
      e.tm = 0;
    }
  },
});
/** かぶとに載った具(わさび)。上段をからぶりした後だけ、頭ごと手の届く高さまで下りてくる */
export const hatLow = (e: Ent): boolean => e.st === 4 && e.ak === 0 && e.tm < 70;
function hat(e: Ent, k: Ctx, r: Robo, F: number): void {
  const g = k.s.e.find((q) => q.t === 'gu' && k.def(q).hat && q.sec === e.sec && !q.off);
  if (!g) return;
  const low = hatLow(e);
  const tx = e.x + 56 + (low ? clamp(cxOf(r) - e.x - 56, -110, 110) : 0) - 12;
  const ty = low ? F - 5.2 * T : F - 7.9 * T;
  g.x += (tx - g.x) * (low ? 0.25 : 0.4);
  g.y += (ty - g.y) * 0.25;
}
/** 前にやられたときの傷が残っている。まるごと最初からにはしない */
function kizu(e: Ent, k: Ctx, d: any): void {
  const st = (k.s.st as any).kami as [number, number] | undefined;
  if (!k.s.fails || !st || st[0] !== e.rd || e.rd > 4 || e.rd === 3) return;
  const max = d.hp ?? KAMI.HP[e.rd - 1];
  e.hp = Math.min(max, st[1] + [0, 4, 2, 0, 1][e.rd] + (e.rd === 2 ? st[1] % 2 : 0));
}
/** 次の攻撃を決めて、予告に入る */
function begin(e: Ent, k: Ctx, r: Robo): void {
  if (e.zk === 0 && e.n >= 3 && e.hp <= KAMI.HP[e.rd - 1] / 2) {
    e.zk = 1;
    e.st = 10;
    e.tm = 0;
    k.fx('robo_kamiseno', e.x + 56, e.y, 4);
    return;
  }
  let a = e.n;
  if (e.rd === 2) a = e.n % 2 === 0 ? 2 : 0;
  else if (e.n > 2) {
    a = rndInt(k.s, 3);
    if (a === e.ak && e.same >= 1) a = (a + 1) % 3;
  }
  e.same = a === e.ak ? e.same + 1 : 0;
  e.ak = a;
  e.n++;
  e.two = 1;
  e.st = 2;
  e.tm = 0;
  e.hot = 0;
  warn(k, (cxOf(r) < e.x + 56 ? 1 : -1) as Side, 50);
  k.fx('robo_kamiseno', e.x + 56, e.y, a);
}
/** ロボと重ならないように、弱い方を押す */
function keepOut(e: Ent, k: Ctx, r: Robo): void {
  if (footOf(r) < e.y + 8) return;
  const left = cxOf(r) < e.x + e.w / 2;
  const over = left ? r.x + r.w - e.x : e.x + e.w - r.x;
  if (over <= 0) return;
  const dx = left ? -Math.min(over, 6) : Math.min(over, 6);
  r.x += sweepX(k.s, k.lv, r as any, dx);
}
function beaten(e: Ent, k: Ctx): void {
  e.hp = 0;
  e.st = 9;
  e.tm = 0;
  k.s.x.roboSumo = 0;
  for (const q of k.s.e) {
    if (q.t === 'gu' && k.def(q).hat && q.sec === e.sec) q.off = 1; // わさびごと飛んでいった
    if ((q.t === 'rmono' && q.st === 1) || q.t === 'rtawara') q.gone = 1;
  }
  const r = robo(k.s);
  if (r && e.rd < 5) {
    // 追いかける。土俵のあとは、立って走る
    if (r.mode === 'step') {
      r.mode = 'walk';
      r.vx = r.vy = r.stun = 0;
      r.on = 1;
      r.h = RB.H;
      r.y = r.st.row * T - RB.H;
      k.fx('robo_henkei', cxOf(r), r.y + 50);
    }
    r.top = 5;
    r.inv = Math.max(r.inv, 60);
  }
  k.fx('robo_kamitobu', e.x + 56, e.y + 75, e.rd);
  k.stop(14);
}
function ouch(e: Ent, k: Ctx, n: number): void {
  e.hp -= n;
  (k.s.st as any).kami = [e.rd, Math.max(0, e.hp)];
  e.shk = 14;
  k.fx('robo_kamiita', e.x + 56, e.y + 60, n, e.hp);
  if (e.hp <= 0) beaten(e, k);
}
PUNCH.kami = (e, k, p) => {
  if (e.st >= 8 || e.st === 0 || e.rd === 5) return 0;
  if (e.rd === 4) return 2;
  if (e.st !== 4) return 2; // 隙のほかは、腕で受けられる
  if (e.rd === 2) {
    if (p.by !== yoroi(e)) return 2;
    const c = yoroi(e);
    ouch(e, k, Math.min(p.pow, e.hp % 2 || 2));
    if (e.st !== 9 && yoroi(e) !== c) k.fx('robo_yoroi', e.x + 56, e.y + 60, yoroi(e));
    return 1;
  }
  ouch(e, k, p.pow);
  return 1;
};
THROWN.kami = (e, k, m) => {
  if (e.st >= 8 || e.st === 0 || m.by === 2) return false;
  if (e.rd !== 4) return true;
  const n = DMG[m.k] ?? 1;
  if (n) ouch(e, k, n);
  else {
    e.shk = 20;
    e.tm = Math.min(e.tm, 10); // 桶は、ひるむだけ
  }
  return true;
};

// ── 3戦目 ──
function sumo(e: Ent, k: Ctx, r: Robo, d: any): void {
  k.s.x.roboSumo = 1;
  const q = r.st;
  if (e.tm === 1 && !e.f0) e.f0 = Math.max(q.f[0], q.f[1]);
  const front = Math.max(q.f[0], q.f[1]);
  const pos = front - e.f0;
  e.hot = pos;
  const to = (front + 2.7) * T;
  e.x += clamp(to - e.x, -7, 7);
  if (r.stun > 0 && r.stunK === 'osi') return;
  if (pos >= (d.win ?? 8) && q.mv < 0) return beaten(e, k);
  if (pos <= -(d.lose ?? 6) && q.mv < 0) {
    k.fx('robo_kamiwarau', e.x + 56, e.y);
    hurt(k, 'both', 1, 'kami');
    if (k.s.dead) return;
    startStep(r, (e.f0 - 1) * T, q.row * T);
    e.tm = 1;
    return;
  }
  const c = e.tm % (KAMI.PUSH + KAMI.CALL + KAMI.BACK);
  if (c === KAMI.PUSH) {
    k.fx('robo_kamiseno', e.x + 56, e.y, 3);
    warn(k, 1, 50);
  }
  const air = q.mv >= 0 && q.kd < 6;
  if (c > KAMI.PUSH + KAMI.CALL && air) return osu(e, k, r, 3);
  if (e.tm > 1 && c === 0) {
    const n = 2 - (q.br[0] > 0 ? 1 : 0) - (q.br[1] > 0 ? 1 : 0);
    if (n) return osu(e, k, r, n);
    k.fx('robo_funbari', cxOf(r), footOf(r));
    k.stop(4);
  }
}
function osu(e: Ent, k: Ctx, r: Robo, n: number): void {
  shove(k, r, n, 20 + n * 6, 'osi');
  k.fx('robo_osareru', cxOf(r) + 30, r.y + 40, n);
  k.stop(4);
  e.tm = 0;
  r.st.br = [0, 0];
}

// ── 4戦目 ──
function nageru(e: Ent, k: Ctx, r: Robo, kind: string): void {
  const sx = k.lv.secs[e.sec].x;
  const tx = clamp(cxOf(r) + (rndInt(k.s, 7) - 3) * T, Math.max(sx + T * 3, e.x - T * 12), e.x - T * 4);
  const m = lob(k, kind, e.x + 30, e.y - 20, tx, e.by + T, KAMI.FALL, 260);
  m.sec = e.sec;
  e.ak = 1;
  k.fx('robo_tou', e.x + 30, e.y - 20);
  warn(k, 2, 40);
}
function nage(e: Ent, k: Ctx, r: Robo, d: any): void {
  keepOut(e, k, r);
  // 近づきすぎると、張り手で押し戻される
  if (e.x - r.x - r.w < T * 1.6 && r.on && !r.kb) {
    r.kb = -6;
    k.fx('robo_osareru', r.x + r.w, r.y + 40, 1);
  }
  if (e.tm >= 24) e.ak = 0;
  // つかんでいる間は、投げ返すのを少しだけ待ってくれる
  if (r.held >= 0 && e.tm > KAMI.EVERY - 30 && e.lost < 150) {
    e.lost++;
    e.tm--;
  }
  if (e.tm < KAMI.EVERY || r.quiet > 0) return;
  e.tm = e.lost = 0;
  const list: string[] = d.list ?? NAGE;
  if (!e.bell && e.hp <= 2) {
    e.bell = 1;
    return nageru(e, k, r, 'kane');
  }
  nageru(e, k, r, list[e.n++ % list.length]);
}

// ── 5戦目 ──
function futari(e: Ent, k: Ctx, r: Robo, d: any): void {
  const sx = k.lv.secs[e.sec].x;
  if (e.wake > 0) {
    // 起きて、2回投げてから、またよろける
    r.fin = 0;
    r.bh = 0;
    r.top = 0;
    if (e.tm % KAMI.EVERY === 0) {
      if (--e.wake === 0) {
        e.tm = 0;
        k.fx('robo_kamiyo', e.x + 56, e.y, 5);
      } else nageru(e, k, r, e.wake === 2 ? 'ie' : 'oke');
    }
    if (e.tm % KAMI.EVERY === 24) e.ak = 0;
    return;
  }
  r.fin = 1;
  for (const i of [0, 1] as const) if (r.fb[i] > 0) r.fb[i]--;
  // 右へ走り続けるほど速くなる
  r.top = r.vx > 1.6 ? Math.min(KAMI.TOP, Math.max(r.top, 2.4) + 0.022) : Math.max(2.4, r.top - 0.12);
  const over = cxOf(r) >= sx + (d.line ?? 20) * T;
  if (!over) {
    r.fb = [0, 0];
    e.lost = 0;
    if (e.tm > KAMI.DIZZY) {
      e.wake = 3;
      e.tm = 0;
      r.fin = 0;
      r.chg = r.top = 0;
      k.fx('robo_kamiwarau', e.x + 56, e.y);
    }
    return;
  }
  if (r.fb[0] > 0 && r.fb[1] > 0) {
    r.fin = 0;
    r.top = 0;
    r.vx = 0;
    r.inv = 200;
    k.s.x.roboFin = 1;
    k.fx('robo_rocket', cxOf(r) + 60, r.y + 40);
    k.stop(16);
    e.st = 8;
    e.tm = 0;
    e.f0 = cxOf(r) + 40;
    e.by0 = r.y + 44;
    return;
  }
  const one = r.fb[0] > 0 || r.fb[1] > 0;
  if (one) e.lost = 1;
  if ((e.lost && !one) || e.x - r.x - r.w < T) {
    // 片方だけだと「ぽすっ」。助走の頭から
    k.fx('robo_posu2', cxOf(r) + 50, r.y + 40);
    k.fx('robo_kamiwarau', e.x + 56, e.y);
    r.x = sx + T * 2;
    r.vx = r.top = r.chg = 0;
    r.fb = [0, 0];
    e.lost = 0;
    k.fx('robo_deru', cxOf(r), r.y + 60);
  }
}

// ── 最後: 落ちてきた双子(コメ太とコメ助)の仲直り。終わると鳥居が開く ──
export const FUTA = { FALL: 140, SAY: [184, 249, 306, 362], END: 416, ROOM: 6.5 } as const;
registerEnt('rfutago', {
  // 文字の列に落ちてくる。5戦目の区画に1つ。鳥居 G は、話が終わるまで隠しておく
  make: (d: D) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, wide: 1, tall: 1, st: 0, tm: 0 }),
  step(e, k) {
    if (k.s.sec !== e.sec) return;
    const goal = k.s.e.find((q) => q.t === 'goal' && q.sec === e.sec);
    if (e.st === 0) {
      if (goal) goal.off = 1;
      if (!k.s.x.roboFin) return;
      e.st = 1;
      e.tm = 0;
    }
    e.tm++;
    // 話が終わるまで、2人の前へは出られない(ふきだしに重ならない)
    const r = robo(k.s);
    const over = r ? r.x + r.w - (e.x - FUTA.ROOM * T) : 0;
    if (r && over > 0 && e.tm < FUTA.END) {
      r.x -= Math.min(over, 5);
      r.vx = Math.min(0, r.vx);
    }
    if (e.tm === FUTA.FALL) k.fx('robo_futago', e.x + 16, e.y + T);
    if (e.tm === FUTA.SAY[3]) k.fx('robo_nakanaori', e.x + 16, e.y);
    if (e.tm === FUTA.END && goal) {
      goal.off = 0;
      k.fx('robo_deru', goal.x + 48, goal.y + 50);
    }
  },
});
// 戦う場所の飾り(絵だけ)。n=1 城の中庭 2 瓦の通り 3 土俵 4 商店街 5 大橋。文字は区画の左端、床のすぐ上
registerEnt('rbutai', { make: (d: D) => ({ x: d.x, y: d.y, w: T, h: T, solid: 0, wide: 1, tall: 1, n: d.n ?? 1 }) });
