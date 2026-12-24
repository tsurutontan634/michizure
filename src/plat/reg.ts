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
  /**
   * 主役 i がやられる(相方も道連れ)。why は 'fall' 'spike' 'crush' など。
   * by は、だれのせいか。省くと本人(直前に相方に押されていたら相方)。2 ならどちらのせいにも数えない
   */
  kill(i: 0 | 1, why: string, by?: 0 | 1 | 2): void;
  /** 命中した手ごたえのために、盤面を n フレーム止める(4〜8 くらい)。止まっている間に押したボタンは、動き出した瞬間に効く */
  stop(n: number): void;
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
  /** やり直しのたびに配置を選び直した直後(型のある区画)。n=型の番号 */
  pattern?(e: Ent, n: number, k: Ctx): void;
}
export const ENTS: Record<string, EntType> = {};
export function registerEnt(name: string, t: EntType): void {
  ENTS[name] = t;
}

/** 走り・ジャンプ・重力の倍率と上限。省いた項目は変えない */
export interface Mul {
  run?: number; // 走る速さの倍率
  jump?: number; // ジャンプの初速の倍率
  gu?: number; // 上りの重力の倍率
  gd?: number; // 下りの重力の倍率
  cap?: number; // 落下の最高速(px/フレーム)。基本は MAX_FALL
  acc?: number; // 空中の加速の倍率
  dec?: number; // 空中の減速の倍率
}
export interface RuleMod {
  /** 縁が有効になったとき(開始時と、灯籠で切り替わったとき、復活時) */
  start?(k: Ctx): void;
  /** 主役の操作の前に1回。信号と部品の処理が済んだ後 */
  pre?(k: Ctx): void;
  /** 入力を差し替える(鏡写しなど)。元の pad は書き換えず、新しい物を返す */
  pad?(i: 0 | 1, pad: Pad, k: Ctx): Pad;
  /** 主役の基本操作より前。C や B の処理。true を返すと、その人の B の基本動作を行わない */
  control?(i: 0 | 1, h: Hero, pad: Pad, k: Ctx): boolean | void;
  /** 主役がジャンプした */
  onJump?(i: 0 | 1, h: Hero, k: Ctx): void;
  /** 速度を決めた後、動かす前。力を加える */
  force?(k: Ctx): void;
  /**
   * 主役の移動を引き受ける(張りつき、乗り物、2人で1つの体など)。true を返した人は、基本の移動をしない。
   * h.gone のとき以外は、x y vx vy on を自分で正しく更新すること。
   */
  move?(i: 0 | 1, h: Hero, k: Ctx): boolean | void;
  /** 動かした後 */
  post?(k: Ctx): void;
  /** 走る速さやジャンプ、重力の倍率 */
  mul?(i: 0 | 1, h: Hero, k: Ctx): Mul;
  /** やられる直前。true を返すと、やられずに済む(身代わり、無敵時間など) */
  save?(i: 0 | 1, why: string, k: Ctx): boolean | void;
}
export const RULES: Record<string, RuleMod> = {};
export function registerRule(key: string, r: RuleMod): void {
  RULES[key] = r;
}
