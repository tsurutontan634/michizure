// 2人で1つを選ぶ画面の、共通の決まり。
//   ・カーソルは1人ずつ。相方が動かしても、自分の「決めた」は取り消されない
//   ・1人が決めると、まだ決めていない相方のカーソルはそこへ寄る。相方は決定を押すだけで同意できる
//   ・別々の物で決めたら、もう一度決定を押した人が、相方に合わせる
import { BTN } from '../core/types.ts';
import type { Fx, Pad, Pads } from '../core/types.ts';

export interface Pick2 {
  /** それぞれのカーソル [ミチ, ヅレ] */
  at: [number, number];
  /** 決めたか */
  ready: [number, number];
}
export interface PickRule {
  /** 選べる物の数 */
  n: number;
  /** 方向キーを押したときの、次の番号 */
  move(from: number, p: Pad): number;
  /** 選べる物か(省略=全部選べる) */
  ok?(n: number): boolean;
  /** まだ決めていない人が「戻る」を押した。true なら、この画面を閉じる */
  back?: boolean;
}
/** 2人が割れているか */
export const split = (q: Pick2): boolean => !!q.ready[0] && !!q.ready[1] && q.at[0] !== q.at[1];

/** 1フレーム分。2人が同じ物で決めたら、その番号。閉じるときは -2、まだなら -1 */
export function stepPick(q: Pick2, pads: Pads, r: PickRule, fx: Fx): number {
  for (const i of [0, 1] as const) {
    const p = pads[i];
    const j = (1 - i) as 0 | 1;
    // マウスで直接押した: そこへ動かして、決める
    if (p.pick !== null && p.pick < r.n) {
      q.at[i] = p.pick;
      q.ready[i] = !r.ok || r.ok(p.pick) ? 1 : 0;
      fx(q.ready[i] ? 'ui_ok' : 'ui_error');
      if (q.ready[i] && !q.ready[j]) q.at[j] = q.at[i];
      continue;
    }
    const to = r.move(q.at[i], p);
    if (to !== q.at[i]) {
      q.at[i] = to;
      q.ready[i] = 0;
      fx('ui_move');
    }
    if (p.pressed & BTN.B) {
      if (q.ready[i]) q.ready[i] = 0;
      else if (r.back) {
        fx('ui_back');
        return -2;
      } else continue;
      fx('ui_back');
    } else if (p.pressed & BTN.A) {
      if (split(q)) q.at[i] = q.at[j];
      else if (q.ready[i]) continue;
      else if (r.ok && !r.ok(q.at[i])) {
        fx('ui_error');
        continue;
      }
      q.ready[i] = 1;
      if (!q.ready[j]) q.at[j] = q.at[i];
      fx('ui_ok');
    }
  }
  return q.ready[0] && q.ready[1] && !split(q) ? q.at[0] : -1;
}
