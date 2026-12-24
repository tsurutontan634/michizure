// 9章「体の縁」の土台: からくりロボ「ニコイチ号」の状態と、部品・敵から呼ぶ共通の道具。
// 動かす計算は robo.ts(足と腕) robo-step.ts(一歩) robo-ride.ts(トロッコ・よじ登り)。
import { clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import type { Ctx } from '../reg.ts';
import type { Ent, PlatState } from '../state.ts';

export type Side = 1 | -1 | 2; // 右 左 上
export interface Box { x: number; y: number; w: number; h: number }
export interface Arm {
  ph: 0 | 1 | 2 | 3; // 休み 振りかぶり 当たり 戻り
  t: number;
  d: Side;
  big: 0 | 1;
  n: number; // 続けて何発目か(3発目が大振り)
  nT: number; // 続きとみなす残り
  buf: number; // 先行入力
  hits: number[]; // この1発で、もう当てた部品
  got: 0 | 1; // この1発は何かに当たった
}
export type RoboMode = 'walk' | 'step' | 'climb' | 'cart';
export interface Robo {
  // 体(phys.ts の Body と同じ形)
  x: number; y: number; w: number; h: number; vx: number; vy: number; g: 1; on: 0 | 1 | 2; onId: number;
  px: number; py: number; // 乗っている部品の、前のフレームの位置
  mode: RoboMode;
  sec: number;
  /** 足役(トロッコでは下の腕、一歩では左足、よじ登りでは左手)はだれか。腕役は 1-leg */
  leg: 0 | 1;
  face: 1 | -1;
  hp: number;
  inv: number;
  stun: number; // 足が止まっている残り
  stunK: string; // gochin gaku kaan hit siri mata achi pecha
  astun: number; // 腕がしびれている残り
  // 足
  duck: 0 | 1;
  jp: number; // 踏み切る前の溜め
  jb: number; // 先行入力
  coy: number;
  sk: number; // 四股の経過(0=していない)
  skCd: number;
  rush: number; // 壁を割った勢いの残り
  chain: number; // 続けて割った枚数
  walk: number; // 歩いた距離(足音)
  air: number;
  cling: number; // 取りついた足軽の数
  top: number; // 0 でなければ歩きの最高速を差し替える(助走)
  kb: number; // 押し戻されている速さ
  // 腕
  arms: [Arm, Arm]; // 0=ふつうの腕・上の腕 1=下の腕(トロッコだけ)
  sh: number; // 盾の構え具合 0〜8。8で防げる
  shD: Side;
  shT: number; // 構え続けたフレーム
  held: number; // つかんでいる部品の id(-1=なし)
  heldT: number;
  knee: number; // ひざでいなす受付の残り
  land: number; // 着地してからのフレーム
  // 交代
  call: { who: -1 | 0 | 1; t: number; n: number };
  swT: number; // 入れ替わる最中の停止
  swCd: number;
  quiet: number; // この間、敵は新しい攻撃を始めない
  /** 自動の吹き出し [ミチ, ヅレ]。k は look の SAY の鍵 */
  say: [{ k: string; t: number }, { k: string; t: number }];
  warn: { d: Side; t: number }; // 「来る!」
  // 二人パンチ(ボスの最後)
  fin: 0 | 1;
  chg: number; // 溜め
  fb: [number, number]; // B を押してからの残り(ミチ, ヅレ)
  bh?: 0 | 1; // 溜めの B を、前のフレームも押していた
  // モードごと
  st: StepS;
  cl: ClimbS;
  ca: { v: number; hold: number };
}
/** 一歩モード。列は盤面全体のタイル番号 */
export interface StepS {
  f: [number, number]; // 左足 右足 の列
  row: number; // 床の行
  mv: -1 | 0 | 1; // 動いている足
  kd: number; // 1小股 2大股 3引き足 4蹴り 5すくい蹴り 6開脚とび 7押し返された
  fr: number;
  to: number;
  t: number;
  dur: number;
  slow: [number, number]; // ぬかるみ
  q: number; // 先行入力した人(-1=なし)と種類
  qk: number;
  pen: number; // 着いた後の股裂き
  fall: number; // 踏み外して落ちている経過
  pl: [number, number]; // 踏切板で A を押してからの残り
  br: [number, number]; // ふんばりの残り
  n: number; // 続いた歩数(いち、に)
}
export interface ClimbS {
  n: [number, number]; // 手の段
  off: [number, number]; // 離している 1
  t: [number, number]; // 伸ばしている残り
  fr: [number, number];
  sway: number; // 体の振れ(タイル)
  slip: number; // ずり落ちている残り
  y0: number; // 0段の高さ(px)
  x0: number; // 真ん中の線(px)
  up?: number; // 頂上の場面で持ち上がる分(px)
  end?: 0 | 1; // 頂上の場面。操作は効かず、rteppen が動かす
}

export const RB = {
  W: 80, H: 116, HD: 76,
  WALK: 2.4, RUSH: 3.2, SLOW: 1.2, CARRY: 1.8, ACC: 0.1, DEC: 0.16,
  JUMP: 9.2, JUMPC: 8.2, PRE: 6,
  SHIKO: 24, SHIKO_CD: 60, SHIKO_R: T * 3, STUN: 90,
  HP: 3, INV: 60, SHIELD: 8,
  ASK: 45, SWAP: 30, SWAP_CD: 120,
} as const;

export const robo = (s: PlatState): Robo | null => s.x.robo ?? null;
export const armOf = (r: Robo): 0 | 1 => (1 - r.leg) as 0 | 1;
export const cxOf = (r: Robo): number => r.x + r.w / 2;
export const footOf = (r: Robo): number => r.y + r.h;
export const near = (a: Box, b: Box): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const newArm = (): Arm => ({ ph: 0, t: 0, d: 1, big: 0, n: 0, nT: 0, buf: 0, hits: [], got: 0 });

export function say(r: Robo, who: 0 | 1, k: string, t = 50): void {
  r.say[who] = { k, t };
}
/** 「来る!」を出す。d=攻撃が来る側 */
export function warn(k: Ctx, d: Side, t = 40): void {
  const r = robo(k.s);
  if (!r) return;
  if (r.warn.t <= 0) k.fx('robo_kuru', cxOf(r), r.y, d);
  r.warn = { d, t };
}

/** 弁償額を足す。壊した腕の人の分 */
export function yen(k: Ctx, by: 0 | 1, n: number, x: number, y: number): void {
  const st = k.s.st;
  if (!st.bensho) st.bensho = [0, 0];
  st.bensho[by] += n;
  k.fx('robo_yen', x, y, n);
}

/** 盾が今ふさいでいる範囲。構えていなければ null */
export function shieldBox(r: Robo): Box | null {
  if (r.sh < RB.SHIELD) return null;
  const f = footOf(r);
  if (r.shD === 2) return { x: r.x - 10, y: r.y - 26, w: r.w + 20, h: 30 };
  const top = Math.min(112, r.h - 4);
  return { x: r.shD > 0 ? r.x + r.w - 14 : r.x - 22, y: f - top, w: 36, h: top - 16 };
}

export interface Blow {
  /** 攻撃が来る側。1=右から -1=左から 2=上から */
  from: Side;
  /** だれのせいか。省くと正面の攻撃=腕役 */
  by?: 'leg' | 'arm' | 'both';
  /** false なら盾で防げない */
  guard?: boolean;
  why?: string;
  /** 押し戻す強さ */
  kb?: number;
}
/** 敵の攻撃。box が体か盾に触れたら効く。0=外れ(無敵も) 1=当たった 2=盾で防いだ */
export function strike(k: Ctx, box: Box, o: Blow): 0 | 1 | 2 {
  const r = robo(k.s);
  if (!r || k.s.dead) return 0;
  const sb = shieldBox(r);
  if (o.guard !== false && sb && r.shD === o.from && near(box, sb)) {
    if (o.from !== 2) r.kb = -o.from * (o.kb ?? 2.6);
    k.fx('robo_guard', o.from === 2 ? cxOf(r) : o.from > 0 ? r.x + r.w + 12 : r.x - 12, o.from === 2 ? r.y - 12 : footOf(r) - 66, o.from);
    return 2;
  }
  if (r.inv > 0 || r.swT > 0 || !near(box, r)) return 0;
  hurt(k, o.by ?? 'arm', o.from, o.why);
  return 1;
}
/** ねじを1つ減らす */
export function hurt(k: Ctx, by: 'leg' | 'arm' | 'both' | 0 | 1, from: Side = 1, why = 'robo'): void {
  const r = robo(k.s);
  if (!r || r.inv > 0 || r.swT > 0 || k.s.dead) return;
  const who = by === 'both' ? 2 : by === 'leg' ? r.leg : by === 'arm' ? armOf(r) : by;
  r.hp--;
  r.inv = RB.INV;
  r.sk = 0;
  r.jp = 0;
  if (r.mode === 'walk') {
    r.stun = 18;
    r.stunK = 'hit';
    if (from !== 2) r.kb = -from * 3.4;
  }
  k.fx('robo_hurt', cxOf(r), r.y + r.h * 0.45, from, r.hp);
  k.stop(5);
  if (r.hp <= 0) breakRobo(k, who, why);
}
/** ロボが壊れる・落ちる。who=だれのせいか(2=どちらでもない) */
export function breakRobo(k: Ctx, who: 0 | 1 | 2, why: string): void {
  const r = robo(k.s);
  if (!r || k.s.dead) return;
  const i = who === 1 ? 1 : 0;
  for (const h of k.s.h) h.y = r.y + r.h * 0.4 - 17;
  k.kill(i, why, who);
  if (k.s.dead) k.fx('robo_boom', cxOf(r), r.y + r.h * 0.5, why === 'lava' || why === 'fall' ? 1 : 0);
}

/** 足と腕を入れ替える(合意・鐘・灯籠) */
export function swapRoles(k: Ctx, why: 0 | 1 | 2): void {
  const r = robo(k.s)!;
  r.leg = (1 - r.leg) as 0 | 1;
  r.swT = RB.SWAP;
  r.swCd = RB.SWAP_CD;
  r.quiet = RB.SWAP + 60;
  r.inv = Math.max(r.inv, RB.SWAP + 4);
  r.call = { who: -1, t: 0, n: 0 };
  r.jp = r.jb = r.sk = 0;
  r.sh = r.shT = 0;
  for (const a of r.arms) {
    a.ph = 0;
    a.t = a.n = a.nT = a.buf = 0;
  }
  if (r.mode === 'walk' && r.on) r.vx = 0;
  k.fx('robo_swap', cxOf(r), r.y + r.h * 0.45, r.leg, why);
}

/** 拳が当たったとき。0=すり抜けた 1=当たった(止めと揺れが出る) 2=はじかれた */
export interface Punch { d: Side; pow: number; by: 0 | 1; big: 0 | 1; arm: 0 | 1 }
export type PunchFn = (e: Ent, k: Ctx, p: Punch, r: Robo) => 0 | 1 | 2;
export const PUNCH: Record<string, PunchFn> = {};
/** 四股の衝撃が届いたとき。dist=ロボの中心からの横の距離 */
export const STOMP: Record<string, (e: Ent, k: Ctx, dist: number, r: Robo) => void> = {};
/** つかめる物。つかめる今なら true。reach=つかもうとした向き */
export const GRAB: Record<string, (e: Ent, k: Ctx, r: Robo, d: Side) => boolean> = {};
/** つかんでいる物を放す。kind: 0=横へ投げる 1=高く投げる 2=下へ置く(食べる) */
export const THROW: Record<string, (e: Ent, k: Ctx, r: Robo, dir: 1 | -1, kind: 0 | 1 | 2) => void> = {};
/** 投げた物が当たったとき。true なら投げた物は砕ける */
export const THROWN: Record<string, (e: Ent, k: Ctx, m: Ent) => boolean> = {};
/** 足が着く列にある部品の種類(一歩モード)。なければ null */
export function fumiAt(s: PlatState, c: number, row: number): Ent | null {
  for (const e of s.e) if (e.t === 'fumi' && !e.gone && !e.off && e.c === c && (e.r === row || e.r === row - 1)) return e;
  return null;
}
/** ロボの近くか(横のタイル数) */
export const within = (k: Ctx, x: number, tiles: number): boolean => {
  const r = robo(k.s);
  return !!r && Math.abs(cxOf(r) - x) < tiles * T;
};
/** 左右どちらの足がどちらの人の物か */
export const footOwner = (r: Robo, f: 0 | 1): 0 | 1 => (f === 0 ? r.leg : ((1 - r.leg) as 0 | 1));
/** 一歩モードで、いま動かす番の人 */
export const turnOwner = (r: Robo): 0 | 1 => footOwner(r, r.st.mv >= 0 ? (r.st.mv as 0 | 1) : r.st.f[0] < r.st.f[1] ? 0 : 1);
/** 一歩モードの足の位置(px、足の裏の中央)。絵と当たりの両方で使う */
export function feet(r: Robo): [{ x: number; y: number }, { x: number; y: number }] {
  const q = r.st;
  const y = q.row * T;
  return [0, 1].map((i) => {
    let c = q.f[i];
    let up = 0;
    const p = q.dur > 0 ? clamp(q.t / q.dur, 0, 1) : 0;
    if (q.kd === 6 || q.kd === 7) {
      c += (q.to - q.fr) * p;
      up = q.kd === 6 ? 4 * p * (1 - p) * 92 : 0;
    } else if (q.mv === i) {
      const m = p * p * (3 - 2 * p);
      c = q.fr + (q.to - q.fr) * m;
      up = 4 * p * (1 - p) * (q.kd === 2 ? 40 : q.kd >= 4 ? 46 : 24);
    }
    return { x: c * T + T / 2, y: y - up + (q.fall > 0 && q.mv === i ? q.fall * q.fall * 0.3 : 0) };
  }) as any;
}
