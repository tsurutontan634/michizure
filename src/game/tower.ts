// 無限塔の進行。命(堪忍袋の緒)は2人で3本。10階ごとに1本のステージを作り、のれんをはさんでつないでいく。
import { rndInt } from '../core/state.ts';
import type { Fx, Pads } from '../core/types.ts';
import { TOWER_FLOORS, TOWER_LIFE, towerId } from '../levels/ch11.ts';
import { DEAD_TIME } from '../plat/consts.ts';
import { respawnNow } from '../plat/flow.ts';
import { initPlat, stepPlat } from '../plat/step.ts';
import { addTotals, platAwards } from './awards.ts';
import { towerMedal } from './chapters.ts';
import { go } from './director.ts';
import type { TowerScene, World } from './world.ts';

/** 緒が全部切れてから、結果発表までのフレーム */
export const TOWER_END = 170;

/** 塔を始める。next なら、いまの塔の続き(次の10階) */
export function makeTower(w: World, next: boolean): TowerScene {
  const o = next && w.scene.t === 'tower' ? w.scene : null;
  const seed = o ? o.seed : rndInt(w, 1 << 30);
  const part = o ? o.part + 1 : 0;
  const s = initPlat(towerId(seed, part), rndInt(w, 1 << 30));
  if (o) s.st = o.s.st; // 統計は最後まで足していく
  return { t: 'tower', k: 0, seed, part, s, life: o ? o.life : TOWER_LIFE, cut: o ? o.cut : [0, 0], cutK: -999, by: -1, top: o ? o.top : 0, best: o ? o.best : w.prog.tower, end: 0 };
}
/** いまいる階。踊り場では、登り切った階 */
export const floorNow = (sc: TowerScene): number => sc.part * TOWER_FLOORS + Math.min(sc.s.sec + 1, TOWER_FLOORS);

function cut(sc: TowerScene, by: -1 | 0 | 1, fx: Fx): void {
  sc.life--;
  sc.cutK = sc.k;
  sc.by = by;
  if (by >= 0) sc.cut[by as 0 | 1]++;
  fx('cord_cut', 0, 0, sc.life);
}

export function stepTower(w: World, pads: Pads, fx: Fx): void {
  const sc = w.scene;
  if (sc.t !== 'tower') return;
  sc.k++;
  const s = sc.s;
  if (sc.end) {
    if (++sc.end === TOWER_END) toResult(w);
    return;
  }
  const alive = !s.dead;
  const sec = s.sec;
  const b = [s.st.blame[0], s.st.blame[1]];
  stepPlat(s, pads, fx);
  if (alive && s.dead) cut(sc, s.st.blame[0] > b[0] ? 0 : s.st.blame[1] > b[1] ? 1 : -1, fx);
  // 最後の緒が切れたら、生き返らずに終わる
  if (sc.life <= 0 && (!s.dead || s.dead.t >= DEAD_TIME - 2)) {
    sc.end = 1;
    fx('tower_end');
    return;
  }
  if (s.sec > sec) {
    const top = sc.part * TOWER_FLOORS + Math.min(s.sec, TOWER_FLOORS);
    if (top > sc.top) sc.top = top;
    if (top > w.prog.tower) {
      if (sc.best > 0 && top === sc.best + 1) fx('tower_rec');
      w.prog.tower = top;
      w.progN++;
    }
    if (s.sec === TOWER_FLOORS && sc.life < TOWER_LIFE) {
      sc.life++;
      sc.cutK = -999;
      fx('cord_tie', 0, 0, sc.life);
    }
  }
  if (s.over && !w.wipe) go(w, { t: 'tower', next: 1 });
}

/** 一時停止の「やり直す」。緒を1本使う */
export function redoFloor(sc: TowerScene, fx: Fx): void {
  if (sc.end || sc.s.over) return;
  if (!sc.s.dead) cut(sc, -1, fx);
  if (sc.life <= 0) {
    sc.end = 1;
    fx('tower_end');
  } else respawnNow(sc.s, fx);
}

function toResult(w: World): void {
  const sc = w.scene;
  if (sc.t !== 'tower') return;
  addTotals(w.prog, sc.s.st);
  w.progN++;
  const medal = towerMedal(sc.top);
  w.scene = {
    t: 'result', kind: 'tower', id: '', k: 0, medal, best: sc.top > sc.best ? 1 : 0, time: 0, deaths: sc.cut[0] + sc.cut[1], score: sc.top, winner: -1,
    gu: Math.max(0, medal - towerMedal(sc.best)), guMax: 0, old: sc.best, blame: [sc.cut[0], sc.cut[1]], awards: platAwards(sc.s.st, w.aw), at: [0, 0], ready: [0, 0],
  };
  w.aw = w.scene.awards.map((a) => a.name);
  w.n++;
}
