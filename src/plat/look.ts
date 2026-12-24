// 章ごとの見た目を足す入口。部品の絵は registerEntLook、縁の力の絵は registerRuleLook で足す。
import type { View } from '../core/types.ts';
import type { Theme } from '../art/theme.ts';
import type { HeroPose } from '../art/hero.ts';
import type { Cam } from './cam.ts';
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
}
type C2D = CanvasRenderingContext2D;
export type EntLook = (c: C2D, e: Ent, d: EntDef, k: LookCtx, layer: 'back' | 'mid' | 'front') => void;
export const ENT_LOOK: Record<string, EntLook> = {};
export const registerEntLook = (t: string, f: EntLook): void => {
  ENT_LOOK[t] = f;
};
export interface RuleLook {
  /** 世界座標。キャラの奥 */
  back?(c: C2D, k: LookCtx): void;
  /** 世界座標。キャラの手前 */
  front?(c: C2D, k: LookCtx): void;
  /** 画面座標(960x540) */
  hud?(c: C2D, k: LookCtx): void;
  /** 主役の絵に渡す値を変える */
  pose?(p: HeroPose, i: 0 | 1, k: LookCtx): void;
}
export const RULE_LOOK: Record<string, RuleLook> = {};
export const registerRuleLook = (key: string, r: RuleLook): void => {
  RULE_LOOK[key] = r;
};
