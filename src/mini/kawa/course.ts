// 川下り「かじなし舟」のコース。1タイルが単位。x は右が+、y は下流が+(画面では上)
// 中身は、盤面が持つ番号 id だけで決まる(左右の向きと、分かれ道の中身が遊ぶたびに変わる)
import { clamp, dsin, lerp } from '../../core/dmath.ts';

/** 区間の頭。灯籠が立つ */
export const HEADS: readonly { y: number; name: string }[] = [
  { y: 0, name: '浅瀬' },
  { y: 40, name: '岩の瀬' },
  { y: 96, name: '河童淵' },
  { y: 142, name: '分かれ道' },
  { y: 196, name: '提灯の洞窟' },
  { y: 246, name: '滝' },
];
export const GOAL = 292;
/** [y, 水路の中心x, 半幅]。間は直線でつなぐ。区間の境目の中心は必ず 0(区間ごとに左右が入れ替わるため) */
const LINE: readonly (readonly [number, number, number])[] = [
  [-30, 0, 6], [40, 0, 6],
  [48, 0.8, 5.4], [62, 1, 5.2], [76, -1, 5.2], [88, -0.8, 5.2], [96, 0, 5.6],
  [142, 0, 5.6], [148, 0, 6], [190, 0, 6], [196, 0, 5.6],
  [206, 1, 4.8], [218, -1, 4.6], [230, 0.8, 3.9], [238, 0, 4.4], [246, 0, 5.6],
  [272, 0, 5.4], [284, 0, 3.7], [340, 0, 3.5],
];
/** 岩 [y, x, 半径] */
const ROCKS: readonly (readonly [number, number, number])[] = [
  [50, 1.1, 1], [59, -2.3, 0.95], [60, 4.6, 0.95], [68.5, 1.6, 1.05], [86, -3.9, 1], [87, 2, 1],
  [107, -2.2, 0.95], [118.5, 2.2, 0.95], [135, 0, 1.05],
  [205, -0.9, 0.85], [211, 3.9, 0.85], [216.5, 0.3, 0.85], [223, -3.6, 0.85], [225, 1.3, 0.85], [233, -1.5, 0.85],
];
/** 流木 [y, 中心x, 半分の長さ, 左右に動く幅] */
const LOGS: readonly (readonly [number, number, number, number])[] = [
  [77.5, 1.5, 2.3, 0], [254, 1.2, 1.7, 1.5], [264, -1.2, 1.7, 1.5],
];
/** 桃 [y, x] */
const PEACH: readonly (readonly [number, number])[] = [
  [8, -1], [9.6, -2], [11.2, -2.9], [12.8, -3.2], [17.5, -1], [19, 0.6], [20.5, 2.1], [22, 3], [23.6, 3.2], [27.6, 1.6], [29.2, 0.4],
  [46, -0.2], [48, -1.2], [50, -1.7], [52, -1.4], [57, 0.8], [59.2, 1.2], [61.4, 0.9], [66, -0.6], [68, -1.3], [70, -1.7], [75.5, -3.6], [77.5, -4], [79.5, -3.3], [84.5, -1.4], [86.5, -1], [88.5, -0.6],
  [104.5, 0], [106.5, 0.9], [108.5, 0.9], [116, -0.1], [118, -0.7], [120, -0.6], [131, 1], [133, 2], [135, 2.4], [137, 1.8],
  [201, 0.8], [203.5, 1.6], [206, 1.7], [208.5, 1], [214.5, -1.8], [216.5, -2.2], [218.5, -1.7], [223, -1], [225, -1.2], [231, 1], [233, 1.4], [235, 0.9],
];
/** 河童 [y, 側]。0 = 左(ミチの櫂) 1 = 右(ヅレの櫂) */
const KAPPA: readonly (readonly [number, 0 | 1])[] = [[101, 0], [112, 1], [124, 0], [125.5, 1]];
/** 川をふさぐ柵の y。2人でこいで勢いがあれば、突き破れる */
export const GATES: readonly number[] = [34.5, 92.5];
/** 分かれ道の島 */
export const ISLES: readonly { y0: number; y1: number }[] = [{ y0: 157, y1: 169 }, { y0: 179, y1: 191 }];
/** 立て札は、島のこれだけ手前に立つ */
export const SIGN = 6.5;
const ISLE_W = 1.25;
/** 島の半幅。鼻先はとがっている。島のない所は 0 */
export function isleAt(y: number): number {
  for (const i of ISLES) {
    if (y <= i.y0 || y >= i.y1) continue;
    const k = Math.min(1, (y - i.y0) / 3.6, (i.y1 - y) / 3.6);
    return ISLE_W * (0.2 + 0.8 * Math.sqrt(k));
  }
  return 0;
}
/** 分かれ道の中身。0=岩だらけ 1=ふつう 2=桃どっさり */
const PAIRS: readonly (readonly [number, number])[] = [[2, 0], [0, 2], [2, 1], [1, 2], [1, 0], [0, 1]];

export interface Course {
  /** 区間ごとの左右の向き */
  mir: number[];
  rocks: (readonly [number, number, number])[];
  logs: (readonly [number, number, number, number])[];
  peach: (readonly [number, number])[];
  kappa: (readonly [number, 0 | 1])[];
  /** 分かれ道ごとの [左, 右] の中身 */
  fork: (readonly [number, number])[];
}
export const secOf = (y: number): number => {
  let i = 0;
  while (i < HEADS.length - 1 && y >= HEADS[i + 1].y) i++;
  return i;
};
export const COURSES = 16 * 36;
const shelf = new Map<number, Course>();
/** 番号からコースを作る。同じ番号なら必ず同じ */
export function course(id: number): Course {
  const had = shelf.get(id);
  if (had) return had;
  const mir = [1, id & 1 ? -1 : 1, id & 2 ? -1 : 1, 1, id & 4 ? -1 : 1, id & 8 ? -1 : 1];
  const m = (y: number): number => mir[secOf(y)];
  const f = Math.floor(id / 16);
  const o: Course = {
    mir,
    rocks: ROCKS.map(([y, x, r]) => [y, x * m(y), r] as const),
    logs: LOGS.map(([y, x, h, a]) => [y, x * m(y), h, a] as const),
    peach: PEACH.map(([y, x]) => [y, x * m(y)] as const),
    kappa: KAPPA.map(([y, s]) => [y, (m(y) < 0 ? 1 - s : s) as 0 | 1] as const),
    fork: [PAIRS[f % 6], PAIRS[Math.floor(f / 6) % 6]],
  };
  ISLES.forEach((i, n) => {
    for (const d of [0, 1]) {
      const k = o.fork[n][d];
      const g = d ? 1 : -1;
      if (k === 2) for (let j = 0; j < 7; j++) o.peach.push([i.y0 + 1.6 + j * 1.5, g * (3.3 + 0.8 * dsin(j * 1.1))]);
      if (k === 1) for (let j = 0; j < 3; j++) o.peach.push([i.y0 + 3 + j * 2.6, g * 3.5]);
      if (k === 0) {
        o.rocks.push([i.y0 + 3.4, g * 2.5, 0.8], [i.y0 + 8.6, g * 4.7, 0.8]);
        o.peach.push([i.y0 + 6, g * 3.6]);
      }
    }
  });
  shelf.set(id, o);
  return o;
}
/** その場所の水路の [中心x, 半幅] */
export function at(o: Course, y: number): [number, number] {
  for (let i = 1; i < LINE.length; i++) {
    const b = LINE[i];
    if (y > b[0]) continue;
    const a = LINE[i - 1];
    const k = Math.max(0, (y - a[0]) / (b[0] - a[0]));
    return [lerp(a[1], b[1], k) * o.mir[secOf(y)], lerp(a[2], b[2], k)];
  }
  return [0, 3.5];
}
/** 流木の、いまの中心x。盤面のフレームだけで決まる */
export const logX = (l: readonly [number, number, number, number], f: number): number => l[1] + (l[3] ? l[3] * dsin(f * 0.014 + l[0]) : 0);
/** 舟を置ける x の範囲(岸と島の間) */
export function span(o: Course, x: number, y: number, r: number): [number, number] {
  const [c, h] = at(o, y);
  let a = c - h + r;
  let b = c + h - r;
  const w = isleAt(y);
  if (w > 0) {
    if (x >= 0) a = Math.max(a, w + r);
    else b = Math.min(b, -w - r);
  }
  return [a, Math.max(a, b)];
}
export const inside = (o: Course, x: number, y: number, r: number): number => {
  const [a, b] = span(o, x, y, r);
  return clamp(x, a, b);
};
