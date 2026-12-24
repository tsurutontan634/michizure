// 小物の絵の一覧。部品の種類(ent の t)で引く。絵そのものは props/ の各ファイルにある。
//   floor  = 足場と目印   gadget = ボタン・扉・箱など   danger = 触れるとやられる物   gate = 境内の鳥居と立て札   deco = 飾り
import type { Ent } from '../plat/state.ts';
import type { EntDef } from '../plat/level.ts';
import * as danger from './props/danger.ts';
import { deco } from './props/deco.ts';
import * as floor from './props/floor.ts';
import * as gadget from './props/gadget.ts';
import { gate, sign } from './props/gate.ts';
import { useRes } from './props/kit.ts';
import type { C2D, Layer, PropCtx, PropDraw } from './props/kit.ts';
import { useLevel } from './props/signal.ts';

export type { PropCtx, PropDraw } from './props/kit.ts';
export { drawSignal, sigColor } from './props/signal.ts';

const { lantern, goal, gu, spring, crumble, brk, mover, fall, pan, seesaw } = floor;
const { btn, door, lock, key, box, cannon, fan } = gadget;
const { saw, dart, arrow, laser, press, boulder, walker, flyer, rise, chase } = danger;
export const PROPS: Record<string, PropDraw> = {
  ...{ lantern, goal, gu, spring, crumble, brk, mover, fall, pan, seesaw, plank: floor.seePlank },
  ...{ btn, door, lock, key, box, cannon, fan },
  ...{ saw, dart, arrow, laser, press, boulder, walker, flyer, rise, chase },
  ...{ gate, sign, deco },
};
/** 1フレームに1回、小物を描く前に。焼き置きの細かさと、信号の色の割り当てを合わせる */
export function beginProps(k: PropCtx): void {
  useRes(k.px);
  useLevel(k.lv);
}
export function drawProp(c: C2D, e: Ent, d: EntDef, k: PropCtx, layer: Layer): void {
  PROPS[e.t]?.(c, e, d, k, layer);
}
