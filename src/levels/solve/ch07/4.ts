// 7-4 の自動操作。2人とも同じ道を、4タイル離れて進む
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { march, miko } from './util.ts';
import type { March } from './util.ts';

const all = (b: Bot, t: string): Ent[] => b.s.e.filter((e) => e.t === t && e.sec === b.sec);
const front = (b: Bot): boolean => miko(b).l !== b.i;
/** 台が着くまで、乗ったまま待つ */
function* ride(b: Bot, n: number, at: number): BotGen {
  const e = all(b, 'ni_lift')[n];
  const y0 = e.y;
  const x0 = e.x;
  let last = 0;
  yield* march(b, 0, { end: () => { last = Math.abs(all(b, 'ni_lift')[n].y - all(b, 'ni_lift')[n].by) + Math.abs(all(b, 'ni_lift')[n].x - x0); return last >= at; }, stop: () => true });
  void y0;
}
const crow = (b: Bot): boolean => all(b, 'ni_karasu').some((e) => e.ph === 1 || e.ph === 2);
const JUMPS: March = { jump: [10, 21, 31, 39, 49], stop: () => false };

function* fold(b: Bot): BotGen {
  const f = front(b);
  yield* march(b, f ? 39 : 35.2, { jump: [12], duck: [[23, 24]] });
  yield* ride(b, 1, 191);
  yield* march(b, f ? 6.2 : 2.2, { dir: -1, jump: [28, 22] });
  yield* ride(b, 0, 191);
  yield* march(b, 50, { jump: [16], duck: [[26, 28]] });
}
function* seesaw(b: Bot): BotGen {
  const f = front(b);
  yield* march(b, f ? 17.5 : 13.5, { jump: [15] });
  yield* ride(b, 0, 287);
  yield* march(b, f ? 45.5 : 41.5, { jump: [24, 43] });
  yield* ride(b, 2, 479);
  yield* march(b, 82, { jump: [58] });
}
function* crows(b: Bot): BotGen {
  yield* march(b, 70, { ...JUMPS, stop: () => crow(b), hop: () => crow(b) });
}
/** 谷風: 真ん中の位置ごとの、ねらう高さ(足元。床からのタイル) */
const WAY: [number, number][] = [[10, 1.5], [14, 1.5], [20.5, 4.6], [24.5, 4.6], [29.5, 7.6], [33.5, 7.6], [40, 4.2], [41, 2], [60, 2]];
const way = (x: number): number => {
  for (let i = 0; i < WAY.length - 1; i++) if (x < WAY[i + 1][0]) return WAY[i][1] + (WAY[i + 1][1] - WAY[i][1]) * Math.max(0, (x - WAY[i][0]) / (WAY[i + 1][0] - WAY[i][0]));
  return 2;
};
function* wind(b: Bot): BotGen {
  const FLOOR = b.lv.secs[b.sec].spawn[0].y / 32 - b.oy;
  yield* march(b, front(b) ? 15 : 11, {});
  const hist: [number, number, number, number, number][] = [];
  const lag = 8 + [...b.react()].length * 2;
  for (let k = 0; k < 2400; k++) {
    const m = miko(b);
    if (!m.on) return;
    if (k > 100 && !all(b, 'ni_kaze').some((e) => !e.gone)) break;
    const mid = (b.col + b.mateCol) / 2;
    hist.push([FLOOR - b.row, -b.me.vy, FLOOR - b.mateRow, m.s, mid]);
    const h = hist[Math.max(0, hist.length - 1 - lag)];
    const y = h[0];
    const wait = k < 75 || (mid > 17 && mid < 22 && y < 2.6) || (mid > 26 && mid < 31.5 && (y < 5.5 || y > 9.6)) || mid > 43.5;
    const cs = Math.max(-26, Math.min(26, h[3] * 1.2)) * (front(b) ? 1 : -1);
    const df = (h[0] - h[2]) * 32 - cs;
    const err = h[0] * 32 + h[1] * 14 - way(h[4] + 0.8) * 32;
    const v = h[4] > 41.5 ? (df < -14 && h[0] > 3.05 ? -1 : 1) : k < 46 ? 0 : Math.abs(df) > 14 ? Math.sign(df) : Math.abs(err) > 12 ? Math.sign(err) : 0;
    yield word(...(wait ? '' : 'R'), ...(v > 0 ? 'D' : v < 0 ? 'U' : ''));
  }
  yield* march(b, 62, {});
}
function* drums(b: Bot): BotGen {
  let held = 0;
  const my = 4 + [...b.react()].length;
  for (let k = 0; k < 2400; k++) {
    if (!miko(b).on) return;
    if (b.row < 9.1 && b.ground && b.mateRow < 9.1 && b.mate.on) break;
    const f = front(b);
    const lead = f ? b.col : b.mateCol;
    const low = b.me.on === 2 && b.mate.on === 2 && b.me.y - b.mate.y > 20;
    const top = b.me.on === 2 && b.mate.on === 2 && b.me.y <= b.mate.y + 4 && b.mate.y <= b.me.y + 4 && lead > 35.6;
    if (low || top) held++;
    else held = 0;
    const keys: string[] = [];
    if (held > my && held < my + 3) keys.push('A');
    if (b.me.on === 1 && b.mate.on && b.me.y - b.mate.y > 12) keys.push('B');
    if (lead < 37.6) keys.push('R');
    yield word(...keys);
  }
}
export const SOLVE: SecSolve[] = [
  { m: fold, z: fold },
  { m: seesaw, z: seesaw },
  { m: crows, z: crows },
  { m: wind, z: wind },
  {
    *m(b) {
      yield* drums(b);
      yield* march(b, 48, {});
      yield* b.until(() => !miko(b).on, '', 300, '下ろせない');
      yield* b.run(56.6);
    },
    *z(b) {
      yield* drums(b);
      yield* march(b, 52, {});
      yield* b.until(() => !miko(b).on, '', 300, '下ろせない');
      yield* b.run(58);
    },
  },
];
