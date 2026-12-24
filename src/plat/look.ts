// 章ごとの見た目を足す入口。部品の絵は registerEntLook、縁の力の絵は registerRuleLook で足す。
import type { View } from '../core/types.ts';
import type { Theme } from '../art/theme.ts';
import type { HeroPose } from '../art/hero.ts';
import type { Cam, CamAim } from './cam.ts';
import type { EntDef, Level } from './level.ts';
import type { Ent, PlatState } from './state.ts';

export interface LookCtx {
  v: View;
  s: PlatState;
  prev: PlatState;
  lv: Level;
  theme: Theme;
  time: number;
  me: -1 | 0 | 1;
  px: number;
  cam: Cam;
  /** 補間とすべらかし済みの、2人の体の左上(px)。絵はこちらを使う */
  at: [{ x: number; y: number }, { x: number; y: number }];
  /** だれの目で見るか。-1 は全部見える(1台で2人、やられた直後の種明かし)。see の判定はこちらを使う */
  eye: -1 | 0 | 1;
  /** 世界座標 → 画面座標(960x540)。鏡写しも含む */
  sx(x: number): number;
  sy(y: number): number;
  /** 画面座標 → 世界座標 */
  wx(x: number): number;
  wy(y: number): number;
  /** この画面が左右反対か */
  mir: boolean;
}
type C2D = CanvasRenderingContext2D;
/** layer: back=地形の奥 mid=地形と主役の間 front=主役の手前(ここまで世界座標) hud=画面座標(e.hud が 1 の部品だけ) */
export type EntLook = (c: C2D, e: Ent, d: EntDef, k: LookCtx, layer: 'back' | 'mid' | 'front' | 'hud') => void;
export const ENT_LOOK: Record<string, EntLook> = {};
export const registerEntLook = (t: string, f: EntLook): void => {
  ENT_LOOK[t] = f;
};
/** see で自分には見えない部品の、代わりの絵(例: 穴やとげを、ふつうの床に見せる)。登録がなければ何も描かない */
export const HIDDEN_LOOK: Record<string, EntLook> = {};
export const registerHiddenLook = (t: string, f: EntLook): void => {
  HIDDEN_LOOK[t] = f;
};
export interface RuleLook {
  /** 世界座標。キャラの奥 */
  back?(c: C2D, k: LookCtx): void;
  /** 世界座標。キャラの手前 */
  front?(c: C2D, k: LookCtx): void;
  /** 画面座標(960x540)。世界を描き終えた後、文字や数字より前。暗闇や霧など */
  screen?(c: C2D, k: LookCtx): void;
  /** 画面座標(960x540)。いちばん手前 */
  hud?(c: C2D, k: LookCtx): void;
  /** カメラの狙いを変える(毎フレーム、なめらかに追う前) */
  cam?(t: CamAim, k: LookCtx): void;
  /** true を返す間、この画面を左右反対に映す(文字は反対にしない) */
  mirror?(k: LookCtx): boolean;
  /** だれの目で見るか(LookCtx.eye)を差し替える。undefined ならそのまま */
  eye?(k: LookCtx): -1 | 0 | 1 | undefined;
  /** 主役の絵に渡す値を変える */
  pose?(p: HeroPose, i: 0 | 1, k: LookCtx): void;
}
export const RULE_LOOK: Record<string, RuleLook> = {};
export const registerRuleLook = (key: string, r: RuleLook): void => {
  RULE_LOOK[key] = r;
};

/** 章の仕組みが出した出来事(fx)を、音・粒・揺れに変えるときの道具 */
export interface FxKit {
  v: View;
  s: PlatState;
  /** 音を鳴らす。位置に合わせて左右と大きさがつく */
  play(name: string, vol?: number, rate?: number): void;
  /** 粒を出す */
  emit(name: string, x: number, y: number, a?: number, b?: number): void;
  /** 主役 i の体をつぶす(負)・のばす(正)。10 で強め */
  squash(i: number, amount: number): void;
  /** 画面を揺らす(px)。遠い出来事は自動で弱まる */
  shake(power: number): void;
}
export type FxLook = (k: FxKit, x: number, y: number, a: number, b: number) => void;
export const FX_LOOK: Record<string, FxLook> = {};
/** fx の名前ごとに、音と粒を決める。基本の名前(src/game/fx.ts)を上書きすることもできる */
export const registerFxLook = (name: string, f: FxLook): void => {
  FX_LOOK[name] = f;
};
