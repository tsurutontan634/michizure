// 一歩モード: 左足と右足を1人ずつ。進めるのは後ろの足の人だけ、下がれるのは前の足の人だけ。
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { breakRobo, cxOf, feet, footOwner, fumiAt, hurt, near, say } from './robo-core.ts';
import type { Robo, StepS } from './robo-core.ts';

export const STEP = { SMALL: 16, BIG: 24, KICK: 20, LEAP: 40, EARLY: 10, SIRI: 60, MATA: 45, ACHI: 45, MUD: 20, PLATE: 45, BRACE: 60 } as const;
/** 足を出す種類 → 前の足から何タイル先か */
export const REACH: Record<number, number> = { 1: 1, 2: 2, 3: -1, 4: 1, 5: 1 };

export function startStep(r: Robo, cx: number, fy: number): void {
  const c = Math.floor(cx / T);
  r.st = { f: [c, c + 1], row: Math.round(fy / T), mv: -1, kd: 0, fr: 0, to: 0, t: 0, dur: 0, slow: [0, 0], q: -1, qk: 0, pen: 0, fall: 0, pl: [0, 0], br: [0, 0], n: 0 };
  r.on = 1;
  r.face = 1;
  r.vx = r.vy = 0;
  place(r);
}
/** 胴は2つの足の平均の上 */
function place(r: Robo): void {
  const [a, b] = feet(r);
  const x = (a.x + b.x) / 2 - r.w / 2;
  r.vx = x - r.x;
  r.x = x;
  const lift = r.st.kd === 6 && r.st.t < r.st.dur ? r.st.row * T - Math.min(a.y, b.y) : 0;
  r.y = r.st.row * T - r.h - lift;
}
export const backFoot = (q: StepS): 0 | 1 => (q.f[0] < q.f[1] ? 0 : 1);
/** 次に踏み出せる人 */
export const turnOf = (r: Robo): 0 | 1 => footOwner(r, r.st.mv >= 0 ? (r.st.mv ? 0 : 1) : backFoot(r.st));

/** その列の床。'' 床 / hole 穴 / wall ふさがっている / r b mud plate 石 */
export function footing(k: Ctx, r: Robo, c: number): string {
  const { row } = r.st;
  for (let y = row - 3; y < row; y++) if (isSolidCode(tileAt(k.lv, c, y))) return 'wall';
  const box = { x: c * T + 4, y: (row - 3) * T, w: T - 8, h: T * 3 - 4 };
  for (const e of k.s.e) if (e.solid === 1 && !e.gone && !e.off && e.t !== 'fumi' && near(box, e as any)) return 'wall';
  const e = fumiAt(k.s, c, row);
  if (e) return e.k;
  return isSolidCode(tileAt(k.lv, c, row)) ? '' : 'hole';
}

function stun(k: Ctx, r: Robo, kind: string, n: number, who: 0 | 1): void {
  r.stun = n;
  r.stunK = kind;
  r.st.q = -1;
  r.st.n = 0;
  if (kind === 'mata') k.s.st.matasaki[who]++;
  k.fx('robo_' + kind, cxOf(r), r.y + r.h, who);
  say(r, who, kind, Math.min(n, 50));
}

function begin(k: Ctx, r: Robo, foot: 0 | 1, kd: number): void {
  const q = r.st;
  const to = kd === 3 ? q.f[1 - foot] - 1 : q.f[1 - foot] + REACH[kd];
  if (footing(k, r, to) === 'wall') {
    r.stun = 24;
    r.stunK = 'gochin';
    k.fx('robo_gochin', to * T + (kd === 3 ? T : 0), r.y + 34, 1);
    return;
  }
  q.mv = foot;
  q.kd = kd;
  q.fr = q.f[foot];
  q.to = to;
  q.t = 0;
  q.dur = (kd === 2 ? STEP.BIG : kd >= 4 ? STEP.KICK : STEP.SMALL) + (q.slow[foot] ? STEP.MUD : 0);
  if (q.slow[foot]) k.fx('robo_nuku', q.fr * T + 16, q.row * T, foot);
  q.slow[foot] = 0;
  k.fx(kd >= 4 ? 'robo_keri0' : 'robo_fumidasu', q.fr * T + 16, q.row * T, footOwner(r, foot), kd);
}

/** 押された1手を試す */
function tryMove(k: Ctx, r: Robo, who: 0 | 1, kd: number): void {
  const q = r.st;
  if (q.mv < 0) {
    const b = backFoot(q);
    if (kd === 3) {
      if (footOwner(r, (1 - b) as 0 | 1) === who) begin(k, r, (1 - b) as 0 | 1, 3);
    } else if (footOwner(r, b) === who) begin(k, r, b, kd);
    else stun(k, r, 'mata', STEP.MATA, who);
    return;
  }
  if (q.kd >= 6) return;
  if (footOwner(r, q.mv as 0 | 1) === who) {
    if (q.t >= 7 && kd !== 3) q.pen = 1; // 自分の足が宙にあるのに、もう1歩
  } else if (q.dur - q.t <= STEP.EARLY) {
    q.q = who;
    q.qk = kd;
  } else if (kd !== 3) {
    // 相方の足がまだ宙にある
    q.f[q.mv as 0 | 1] = q.fr;
    q.mv = -1;
    q.dur = 0;
    stun(k, r, 'siri', STEP.SIRI, who);
  }
}

function landed(k: Ctx, r: Robo): void {
  const q = r.st;
  const i = q.mv as 0 | 1;
  const who = footOwner(r, i);
  const g = footing(k, r, q.to);
  const x = q.to * T + T / 2;
  const y = q.row * T;
  if (g === 'hole') {
    q.fall = 1;
    k.fx('robo_fumihazusi', x, y, who);
    return;
  }
  q.f[i] = q.to;
  q.mv = -1;
  q.dur = 0;
  if ((g === 'r' && who !== 0) || (g === 'b' && who !== 1)) {
    q.f[i] = q.fr;
    k.fx('robo_yakedo', x, y, who);
    stun(k, r, 'achi', STEP.ACHI, who);
    return;
  }
  if (g === 'mud') {
    q.slow[i] = 1;
    k.fx('robo_nuta', x, y, who);
  }
  q.n++;
  k.fx('robo_ichini', x, y, who, q.kd);
  if (q.pen) {
    q.pen = 0;
    stun(k, r, 'mata', STEP.MATA, who);
  }
}

/** 外から押し戻す(鞠・木槌・押し合い)。n タイル下がり、硬直する */
export function shove(k: Ctx, r: Robo, n: number, n2: number, kind: string): void {
  const q = r.st;
  if (q.mv >= 0 && q.kd < 6) q.f[q.mv as 0 | 1] = q.fr;
  let m = 0;
  for (let c = 1; c <= n; c++) {
    if (footing(k, r, q.f[0] - c) || footing(k, r, q.f[1] - c)) break;
    m = c;
  }
  q.mv = -1;
  q.pen = 0;
  q.q = -1;
  q.kd = 7;
  q.fr = 0;
  q.to = -m;
  q.t = 0;
  q.dur = 14;
  r.stun = n2;
  r.stunK = kind;
}

/** 蹴りの当たり。前の足から 1.8 タイル先まで。出ていなければ null */
export function kickBox(r: Robo): { x: number; y: number; w: number; h: number; up: boolean } | null {
  const q = r.st;
  if (q.mv < 0 || (q.kd !== 4 && q.kd !== 5) || q.t < 4 || q.t > 15) return null;
  const x = (q.f[q.mv ? 0 : 1] + 0.5) * T;
  return { x, y: q.row * T - 70, w: T * 2.1, h: 70, up: q.kd === 5 };
}

export function stepStep(k: Ctx, r: Robo): void {
  const q = r.st;
  if (q.fall > 0) {
    q.fall++;
    r.y = q.row * T - r.h + q.fall * q.fall * 0.22;
    if (q.fall >= 26) breakRobo(k, footOwner(r, q.mv as 0 | 1), 'fall');
    return;
  }
  if (r.kb) r.kb = 0;
  for (const i of [0, 1] as const) {
    if (q.pl[i] > 0 && --q.pl[i] === 0) k.fx('robo_posu', cxOf(r), r.y + 60, i);
    if (q.br[i] > 0) q.br[i]--;
  }
  if (q.dur > 0) {
    q.t++;
    if (q.t >= q.dur) {
      if (q.kd === 6 || q.kd === 7) {
        q.f[0] += q.to;
        q.f[1] += q.to;
        const leap = q.kd === 6;
        q.dur = q.t = 0;
        q.kd = 0;
        q.fr = q.to = 0;
        if (leap) k.fx('robo_kaikyaku1', cxOf(r), q.row * T);
        for (const i of [0, 1] as const)
          if (footing(k, r, q.f[i]) === 'hole') {
            q.mv = i;
            q.fall = 1;
          }
      } else landed(k, r);
    }
  }
  if (r.stun > 0) {
    if (--r.stun === 0) r.stunK = '';
    if (r.stunK !== '') {
      place(r);
      return;
    }
  }
  if (!q.fall && q.dur === 0 && q.q >= 0) {
    const w = q.q as 0 | 1;
    q.q = -1;
    tryMove(k, r, w, q.qk);
  }
  const plate = plateOf(k, r);
  // 同時に押したら、番の人が先(どちらが番でも同じ結果になるように)
  const one = footOwner(r, backFoot(q));
  for (const i of [one, (1 - one) as 0 | 1]) {
    const p = k.pads[i];
    if (q.fall || r.stun > 0) break;
    if (p.pressed & BTN.A && plate && q.mv < 0 && q.dur === 0) {
      q.pl[i] = STEP.PLATE;
      k.fx('robo_seno', cxOf(r), r.y, i);
      if (q.pl[1 - i] > 0) {
        q.kd = 6;
        q.fr = 0;
        q.to = plate.to;
        q.t = 0;
        q.dur = STEP.LEAP;
        q.pl = [0, 0];
        k.fx('robo_kaikyaku', cxOf(r), q.row * T);
        break;
      }
      continue;
    }
    if (p.pressed & BTN.A) tryMove(k, r, i, k.s.x.roboSumo ? 1 : 2); // 土俵では、すり足だけ
    else if (p.pressed & BTN.RIGHT) tryMove(k, r, i, 1);
    else if (p.pressed & BTN.LEFT) tryMove(k, r, i, 3);
    else if (p.pressed & BTN.B) {
      if (k.s.x.roboSumo) q.br[i] = STEP.BRACE;
      else if (q.mv >= 0 || footOwner(r, backFoot(q)) === i) tryMove(k, r, i, p.y < 0 ? 5 : 4);
      else k.fx('robo_karaburi', cxOf(r), r.y, i);
    }
  }
  place(r);
  presses(k, r);
}
/** 両足が踏切板に乗っていれば、その板 */
export function plateOf(k: Ctx, r: Robo): Ent | null {
  const q = r.st;
  if (q.mv >= 0) return null;
  const a = fumiAt(k.s, q.f[0], q.row);
  const b = fumiAt(k.s, q.f[1], q.row);
  return a && b && a.k === 'plate' && b.k === 'plate' ? (a.c > b.c ? a : b) : null;
}

/** 大木槌(基本のプレス機)に潰される */
function presses(k: Ctx, r: Robo): void {
  for (const e of k.s.e) {
    if (e.t !== 'press' || e.gone || r.inv > 0) continue;
    if ((e.st === 2 || e.st === 3) && near({ x: r.x + 14, y: r.y + 4, w: r.w - 28, h: r.h }, e as any)) {
      const by = r.st.mv >= 0 ? footOwner(r, r.st.mv as 0 | 1) : turnOf(r);
      const n = Math.max(2, Math.ceil((r.x + r.w - 14 - e.x) / T));
      hurt(k, by, 2, 'crush');
      if (!k.s.dead) {
        shove(k, r, n, STEP.SIRI, 'pecha');
        k.fx('robo_pecha', cxOf(r), r.st.row * T, by);
      }
      return;
    }
  }
}
