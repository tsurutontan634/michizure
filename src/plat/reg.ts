// 部品(ent)と縁の力(rule)の登録簿。章ごとのファイルから足していく。
import type { Fx, Pad, Pads } from '../core/types.ts';
import type { EntDef, Level } from './level.ts';
import type { Ent, Hero, PlatState } from './state.ts';

/** 部品や縁の処理に渡す道具 */
export interface Ctx {
  s: PlatState;
  lv: Level;
  pads: Pads;
  fx: Fx;
  /** 主役 i がやられる(相方も道連れ)。why は 'fall' 'spike' 'crush' など */
  kill(i: 0 | 1, why: string): void;
  /** 信号 ch を出している部品の数 */
  sig(ch: string | number | undefined): number;
  /** 部品を新しく作る。x,y,w,h などを渡す */
  spawn(t: string, props: Record<string, any>): Ent;
  /** 部品の元の定義(地図に書かれた設定)。その場で作った部品なら空 */
  def(e: Ent): EntDef;
}

export interface EntType {
  /** 地図の定義から、盤面に持つ値を作る。x,y は左上(px)で入っている */
  make?(d: EntDef & { x: number; y: number }, lv: Level): Record<string, any>;
  /** 毎フレーム。固い部品の移動もここ(moveSolid を使う) */
  step?(e: Ent, k: Ctx): void;
  /** 主役 i の体と重なっている間、毎フレーム */
  touch?(e: Ent, h: Hero, i: 0 | 1, k: Ctx): void;
  /** 信号(def.ch)を出している間 true */
  on?(e: Ent, k: Ctx): boolean;
  /** 壊す力(爆発・パンチなど)を受けた */
  smash?(e: Ent, k: Ctx, power: number, by: number): void;
}
export const ENTS: Record<string, EntType> = {};
export function registerEnt(name: string, t: EntType): void {
  ENTS[name] = t;
}

export interface RuleMod {
  /** 縁が有効になったとき(開始時と、灯籠で切り替わったとき、復活時) */
  start?(k: Ctx): void;
  /** 主役の基本操作より前。C や B の処理。true を返すと、その人の B の基本動作を行わない */
  control?(i: 0 | 1, h: Hero, pad: Pad, k: Ctx): boolean | void;
  /** 主役がジャンプした */
  onJump?(i: 0 | 1, h: Hero, k: Ctx): void;
  /** 速度を決めた後、動かす前。力を加える */
  force?(k: Ctx): void;
  /** 動かした後 */
  post?(k: Ctx): void;
  /** 走る速さとジャンプの倍率 */
  mul?(i: 0 | 1, h: Hero, k: Ctx): { run: number; jump: number };
}
export const RULES: Record<string, RuleMod> = {};
export function registerRule(key: string, r: RuleMod): void {
  RULES[key] = r;
}
