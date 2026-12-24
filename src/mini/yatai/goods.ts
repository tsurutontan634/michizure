// 「てんてこ屋台」の品物・道具・客の絵。どれも1回だけ焼いて使い回す。
import { PAL, bake, fade, hash, whenLost } from '../../art/ink.ts';
import { cut } from '../matsuri.ts';
import type { C2D, PathFn } from '../matsuri.ts';
import { AKA, KIJI, KORI, KURO, MIDORI, MIZU, RAME, RINGO, S_AKA, S_GARI, S_KIJI, S_KORI, S_MIDORI, S_MIZU, S_NABE, S_RINGO, S_TETSU, TAKO, YUKI } from './core.ts';

const TAU = Math.PI * 2;
export const el = (x: number, y: number, a: number, b = a, r = 0): PathFn => (c) => (c.moveTo(x + a * Math.cos(r), y + a * Math.sin(r)), c.ellipse(x, y, a, b, r, 0, TAU));
export const pl = (...p: number[]): PathFn => (c) => {
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]);
  c.closePath();
};
const box = (x: number, y: number, w: number, h: number, r = 4): PathFn => (c) => c.roundRect(x, y, w, h, r);
const fill = (c: C2D, col: string, f: PathFn): void => {
  c.fillStyle = col;
  c.beginPath();
  f(c);
  c.fill();
};
const line = (c: C2D, col: string, w: number, f: PathFn): void => {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  f(c);
  c.stroke();
};
const all = (...f: PathFn[]): PathFn => (c) => f.forEach((g) => g(c));

const store = new Map<string, HTMLCanvasElement>();
whenLost(() => store.clear());
function kept(key: string, w: number, h: number, px: number, draw: (c: C2D) => void): HTMLCanvasElement {
  const k = `${key}|${px}`;
  let g = store.get(k);
  if (!g) store.set(k, (g = bake(w, h, px, draw)));
  return g;
}

// ───────── 小さな部品 ─────────
/** いちごの飾り(赤い蜜のしるし) */
function berry(c: C2D, x: number, y: number, s: number): void {
  cut(c, (k) => (k.moveTo(x, y + 9 * s), k.bezierCurveTo(x - 11 * s, y + 2 * s, x - 9 * s, y - 7 * s, x, y - 5 * s), k.bezierCurveTo(x + 9 * s, y - 7 * s, x + 11 * s, y + 2 * s, x, y + 9 * s)), PAL.ume, { edge: 1.6 * s, dark: PAL.umeD, k: 3 * s });
  fill(c, PAL.leafD, pl(x - 7 * s, y - 6 * s, x, y - 9 * s, x + 7 * s, y - 6 * s, x + 2 * s, y - 2 * s, x - 2 * s, y - 2 * s));
  fill(c, PAL.goldL, all(el(x - 3 * s, y, 1 * s), el(x + 3 * s, y + 1 * s, 1 * s), el(x, y + 4 * s, 1 * s)));
}
/** メロンの飾り(緑の蜜のしるし) */
function melon(c: C2D, x: number, y: number, s: number): void {
  cut(c, (k) => (k.moveTo(x - 11 * s, y - 4 * s), k.quadraticCurveTo(x, y + 14 * s, x + 11 * s, y - 4 * s), k.closePath()), PAL.leafD, { edge: 1.6 * s });
  fill(c, PAL.leafL, (k) => (k.moveTo(x - 8.5 * s, y - 3.6 * s), k.quadraticCurveTo(x, y + 9 * s, x + 8.5 * s, y - 3.6 * s), k.closePath()));
  fill(c, PAL.goldL, el(x, y - 1 * s, 4 * s, 2 * s));
}
/** たこの足 */
function leg(c: C2D, x: number, y: number, s: number): void {
  const f: PathFn = (k) => (k.moveTo(x, y), k.bezierCurveTo(x - 1 * s, y - 12 * s, x + 12 * s, y - 18 * s, x + 13 * s, y - 9 * s), k.quadraticCurveTo(x + 12 * s, y - 5 * s, x + 8 * s, y - 8 * s));
  line(c, PAL.paperL, 9.5 * s, f);
  line(c, PAL.michi, 6 * s, f);
  fill(c, PAL.pink, all(el(x + 1.5 * s, y - 6 * s, 1.3 * s), el(x + 5 * s, y - 11 * s, 1.2 * s)));
}
const appleP = (x: number, y: number, r: number): PathFn => (c) => {
  c.moveTo(x, y - r * 0.72);
  c.bezierCurveTo(x + r * 0.5, y - r * 1.2, x + r * 1.18, y - r * 0.6, x + r, y + r * 0.1);
  c.bezierCurveTo(x + r * 0.86, y + r * 0.86, x + r * 0.3, y + r * 1.05, x, y + r * 0.86);
  c.bezierCurveTo(x - r * 0.3, y + r * 1.05, x - r * 0.86, y + r * 0.86, x - r, y + r * 0.1);
  c.bezierCurveTo(x - r * 1.18, y - r * 0.6, x - r * 0.5, y - r * 1.2, x, y - r * 0.72);
};
/** 生のりんご。葉つきで、つやがない */
function apple(c: C2D, x: number, y: number, r: number): void {
  cut(c, appleP(x, y, r), '#f0745a', { edge: 2.4, dark: '#cf4c45', k: r * 0.45 });
  fill(c, fade(PAL.goldL, 0.75), el(x - r * 0.42, y - r * 0.05, r * 0.24, r * 0.4, 0.3));
  line(c, PAL.woodX, 2.4, (k) => (k.moveTo(x, y - r * 0.6), k.quadraticCurveTo(x, y - r, x + 2, y - r * 1.2)));
  cut(c, (k) => (k.moveTo(x + 1, y - r * 0.85), k.quadraticCurveTo(x + r * 0.4, y - r * 1.6, x + r * 1.05, y - r * 1.25), k.quadraticCurveTo(x + r * 0.8, y - r * 0.7, x + 1, y - r * 0.85)), PAL.leaf, { edge: 1.5 });
}
/** りんご飴。逆さの棒、つやと、平たい飴のつば */
function candy(c: C2D, x: number, y: number, r: number): void {
  line(c, PAL.paperL, 7, (k) => (k.moveTo(x, y + r * 0.6), k.lineTo(x, y + r * 2.05)));
  line(c, PAL.strawL, 3.8, (k) => (k.moveTo(x, y + r * 0.6), k.lineTo(x, y + r * 2.05)));
  cut(c, all(appleP(x, y, r), box(x - r * 0.72, y - r * 1.12, r * 1.44, r * 0.42, 3)), PAL.red, { edge: 2.4, dark: PAL.redD, k: r * 0.5 });
  fill(c, PAL.redL, box(x - r * 0.6, y - r * 1.02, r * 1.2, r * 0.14, 2));
  line(c, PAL.white, r * 0.2, (k) => k.arc(x, y, r * 0.66, Math.PI * 0.98, Math.PI * 1.36));
  fill(c, PAL.white, el(x - r * 0.42, y + r * 0.26, r * 0.1));
}
function cube(c: C2D, x: number, y: number, r: number): void {
  cut(c, pl(x, y - r, x + r, y - r * 0.5, x + r, y + r * 0.5, x, y + r, x - r, y + r * 0.5, x - r, y - r * 0.5), '#bfeaf5', { edge: 2.4 });
  fill(c, '#e9fbff', pl(x, y - r, x + r, y - r * 0.5, x, y, x - r, y - r * 0.5));
  fill(c, '#84c9e2', pl(x + r, y - r * 0.5, x + r, y + r * 0.5, x, y + r, x, y));
  line(c, PAL.white, 2, (k) => (k.moveTo(x - r * 0.7, y - r * 0.1), k.lineTo(x - r * 0.7, y + r * 0.25), k.moveTo(x - r * 0.42, y + r * 0.05), k.lineTo(x - r * 0.42, y + r * 0.2)));
}
/** かき氷。top=蜜の色 */
function shaved(c: C2D, top: string, dark: string, light: string, mark: 0 | 1 | 2): void {
  cut(c, (k) => {
    k.moveTo(-19, 4);
    k.bezierCurveTo(-24, -6, -15, -12, -12, -13);
    k.bezierCurveTo(-10, -24, 10, -24, 12, -13);
    k.bezierCurveTo(15, -12, 24, -6, 19, 4);
    k.closePath();
  }, top, { edge: 2.6, dark, light, k: 7, kl: 3 });
  fill(c, fade(PAL.white, 0.85), all(el(-6, -10, 2), el(4, -15, 1.6), el(10, -5, 2), el(-12, -2, 1.7), el(0, -4, 1.5)));
  cut(c, (k) => (k.moveTo(-17, 2), k.lineTo(17, 2), k.lineTo(11, 21), k.lineTo(-11, 21), k.closePath()), PAL.waterL, { edge: 2.6, dark: PAL.water, k: 5 });
  line(c, PAL.white, 2, (k) => {
    k.moveTo(-12, 11);
    k.quadraticCurveTo(-8, 6, -4, 11);
    k.quadraticCurveTo(0, 16, 4, 11);
    k.quadraticCurveTo(8, 6, 12, 11);
  });
  if (mark === 1) berry(c, 1, -20, 0.95);
  if (mark === 2) melon(c, 1, -19, 0.95);
}
function boat(c: C2D, burnt: boolean): void {
  const ball = (x: number, y: number): void => {
    cut(c, el(x, y, 10.5), burnt ? '#3b3036' : '#d98b3c', { edge: 2, dark: burnt ? '#1d171c' : '#a65a26', light: burnt ? '#5a4a52' : '#f2b566', k: 5, kl: 2.6 });
    if (burnt) line(c, '#0e0a0e', 1.8, (k) => (k.moveTo(x - 5, y - 3), k.lineTo(x, y + 1), k.lineTo(x - 2, y + 5), k.moveTo(x, y + 1), k.lineTo(x + 5, y - 2)));
    else {
      fill(c, '#6e2f1d', (k) => (k.moveTo(x - 8, y - 4), k.quadraticCurveTo(x, y - 14, x + 8, y - 4), k.quadraticCurveTo(x + 6, y + 2, x + 3, y - 2), k.quadraticCurveTo(x, y + 4, x - 3, y - 2), k.quadraticCurveTo(x - 6, y + 2, x - 8, y - 4)));
      line(c, PAL.paperL, 1.8, (k) => (k.moveTo(x - 5, y - 5), k.lineTo(x - 1, y - 8), k.lineTo(x + 1, y - 4), k.lineTo(x + 5, y - 6)));
      fill(c, PAL.leafL, all(el(x - 2, y - 2, 1.2), el(x + 5, y - 2, 1.2)));
    }
  };
  ball(0, -9);
  ball(-12, 0);
  ball(12, 0);
  cut(c, (k) => (k.moveTo(-26, 4), k.quadraticCurveTo(0, 13, 26, 4), k.lineTo(19, 19), k.quadraticCurveTo(0, 24, -19, 19), k.closePath()), burnt ? PAL.strawD : PAL.strawL, { edge: 2.4, dark: burnt ? PAL.woodD : PAL.straw, k: 5 });
  line(c, fade(PAL.strawD, 0.7), 1.3, (k) => (k.moveTo(-20, 11), k.quadraticCurveTo(0, 18, 20, 11)));
  if (!burnt) line(c, PAL.woodL, 2.4, (k) => (k.moveTo(3, -16), k.lineTo(9, -26)));
}
function bucket(c: C2D, s: number): void {
  line(c, PAL.paperL, 6 * s, (k) => k.arc(0, -6 * s, 16 * s, Math.PI, TAU));
  line(c, PAL.woodD, 3 * s, (k) => k.arc(0, -6 * s, 16 * s, Math.PI, TAU));
  cut(c, pl(-19 * s, -6 * s, 19 * s, -6 * s, 14 * s, 19 * s, -14 * s, 19 * s), PAL.woodL, { edge: 2.4, dark: PAL.wood, k: 6 * s });
  line(c, PAL.woodD, 1.4 * s, (k) => (k.moveTo(-7 * s, -4 * s), k.lineTo(-5 * s, 19 * s), k.moveTo(7 * s, -4 * s), k.lineTo(5 * s, 19 * s)));
  line(c, PAL.gold, 3.4 * s, (k) => (k.moveTo(-16 * s, 9 * s), k.lineTo(16 * s, 9 * s)));
  cut(c, el(0, -6 * s, 18 * s, 6.5 * s), PAL.water, { edge: 1.6 });
  fill(c, PAL.waterL, all(el(-5 * s, -7.5 * s, 8 * s, 2 * s), el(8 * s, -4 * s, 4 * s, 1.4 * s)));
}
const ITEM: Record<number, (c: C2D) => void> = {
  [KIJI]: (c) => {
    leg(c, 3, -4, 1.05);
    cut(c, (k) => (k.moveTo(-21, -4), k.lineTo(21, -4), k.quadraticCurveTo(18, 19, 7, 19), k.lineTo(-7, 19), k.quadraticCurveTo(-18, 19, -21, -4)), PAL.indigoL, { edge: 2.6, dark: PAL.indigo, k: 7 });
    line(c, PAL.paperL, 2, (k) => (k.moveTo(-15, 8), k.lineTo(-8, 3), k.lineTo(-1, 8), k.lineTo(6, 3), k.lineTo(13, 8)));
    cut(c, el(0, -4, 20, 7), '#ffe9b0', { edge: 1.6 });
    leg(c, 3, -3, 0.95);
    fill(c, '#ffe9b0', el(3, -1, 7, 3));
    fill(c, PAL.leaf, all(el(-9, -5, 2, 1.4), el(-4, -7, 1.8, 1.2), el(12, -3, 2, 1.4)));
  },
  [TAKO]: (c) => boat(c, false),
  [KURO]: (c) => boat(c, true),
  [KORI]: (c) => cube(c, 0, 0, 20),
  [YUKI]: (c) => shaved(c, PAL.white, '#cfe9f2', PAL.white, 0),
  [AKA]: (c) => shaved(c, '#f0344f', PAL.umeD, '#ff7b84', 1),
  [MIDORI]: (c) => shaved(c, '#4fc04a', PAL.leafD, '#a9ea6a', 2),
  [RINGO]: (c) => apple(c, 0, 3, 18),
  [RAME]: (c) => candy(c, 0, -7, 15.5),
  [MIZU]: (c) => (c.translate(0, 1), bucket(c, 1.05)),
};
/** 品物。中心が (x,y)。1 で 46px ほど */
export function item(c: C2D, px: number, k: number, x: number, y: number, s = 1, rot = 0): void {
  const g = kept(`i${k}`, 72, 72, px * 1.25, (b) => (b.translate(36, 38), ITEM[k](b)));
  if (rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.drawImage(g, -36 * s, -38 * s, 72 * s, 72 * s);
    c.restore();
  } else c.drawImage(g, x - 36 * s, y - 38 * s, 72 * s, 72 * s);
}

// ───────── 道具 ─────────
function plate(c: C2D): void {
  // 五徳と炭火
  cut(c, box(-40, 2, 80, 28, 6), '#6b4a4a', { edge: 3, dark: '#4a3038', k: 9 });
  fill(c, '#2a1a22', box(-32, 10, 64, 13, 4));
  for (let i = 0; i < 6; i++) fill(c, i % 2 ? PAL.michi : PAL.gold, el(-26 + i * 10.4, 18, 5.6, 3.6));
  cut(c, (k) => (k.moveTo(-36, -24), k.lineTo(36, -24), k.lineTo(43, 6), k.lineTo(-43, 6), k.closePath()), '#4c4a58', { edge: 3, dark: '#33313f', k: 5 });
  line(c, '#777486', 1.6, (k) => (k.moveTo(-35, -22), k.lineTo(35, -22)));
}
/** 鉄板の穴。左から3つ、奥と手前 */
export const HOLES: readonly (readonly [number, number])[] = [[-22, -17], [0, -17], [22, -17], [-25, -4], [0, -4], [25, -4]];
const STATION: Record<number, (c: C2D) => void> = {
  [S_KIJI]: (c) => {
    cut(c, (k) => (k.moveTo(-32, -10), k.lineTo(32, -10), k.quadraticCurveTo(28, 26, 13, 28), k.lineTo(-13, 28), k.quadraticCurveTo(-28, 26, -32, -10)), PAL.indigoL, { edge: 3, dark: PAL.indigo, k: 11 });
    line(c, PAL.paperL, 3, (k) => (k.moveTo(-24, 10), k.lineTo(-14, 2), k.lineTo(-4, 10), k.lineTo(6, 2), k.lineTo(16, 10), k.lineTo(24, 3)));
    cut(c, el(0, -10, 31, 12), '#ffe9b0', { edge: 2 });
    fill(c, '#fff6d8', el(-8, -13, 16, 4.5));
    leg(c, -4, -8, 1.55);
    fill(c, '#ffe9b0', el(-4, -5, 11, 4));
    // おたま
    line(c, PAL.paperL, 8, (k) => (k.moveTo(16, -10), k.lineTo(29, -34)));
    line(c, PAL.stoneD, 4.4, (k) => (k.moveTo(16, -10), k.lineTo(29, -34)));
  },
  [S_MIZU]: (c) => bucket(c, 1.6),
  [S_AKA]: (c) => bottle(c, 0),
  [S_MIDORI]: (c) => bottle(c, 1),
  [S_NABE]: (c) => {
    cut(c, box(-36, 8, 72, 22, 6), '#6b4a4a', { edge: 3, dark: '#4a3038', k: 8 });
    for (let i = 0; i < 5; i++) fill(c, i % 2 ? PAL.michi : PAL.gold, el(-22 + i * 11, 18, 5.6, 4));
    line(c, PAL.paperL, 9, (k) => (k.moveTo(-40, -8), k.lineTo(40, -8)));
    line(c, PAL.goldD, 5, (k) => (k.moveTo(-40, -8), k.lineTo(40, -8)));
    cut(c, (k) => (k.moveTo(-33, -14), k.lineTo(33, -14), k.lineTo(29, 9), k.quadraticCurveTo(0, 18, -29, 9), k.closePath()), PAL.gold, { edge: 3, dark: PAL.goldD, light: PAL.goldL, k: 9, kl: 4 });
    cut(c, el(0, -14, 32, 11), PAL.red, { edge: 2.4 });
    fill(c, PAL.redD, el(0, -11, 26, 7));
    fill(c, PAL.redL, all(el(-10, -16, 12, 3), el(14, -10, 4, 2), el(-16, -9, 3, 1.6)));
  },
  [S_TETSU]: (c) => plate(c),
  [S_GARI]: (c) => {
    // 鋳物の削り機。受け皿の上に、氷を挟む台
    cut(c, box(-30, 18, 60, 12, 5), PAL.zureD, { edge: 3, dark: PAL.zureX, k: 5 });
    cut(c, all(box(-29, -34, 11, 54, 4), box(18, -34, 11, 54, 4)), PAL.zure, { edge: 3, dark: PAL.zureD, k: 6 });
    cut(c, box(-31, -44, 62, 14, 6), PAL.zure, { edge: 3, dark: PAL.zureD, light: PAL.zureL, k: 6, kl: 3 });
    cut(c, box(-25, -10, 50, 8, 3), PAL.stoneL, { edge: 1.6, dark: PAL.stoneD, k: 3 });
  },
  [S_RINGO]: (c) => {
    apple(c, -15, -12, 15);
    apple(c, 15, -13, 15);
    apple(c, 1, -21, 15);
    cut(c, (k) => (k.moveTo(-36, -8), k.quadraticCurveTo(0, 4, 36, -8), k.lineTo(28, 26), k.quadraticCurveTo(0, 32, -28, 26), k.closePath()), PAL.straw, { edge: 3, dark: PAL.strawD, k: 9 });
    line(c, fade(PAL.woodD, 0.7), 1.8, (k) => {
      for (let i = -2; i <= 2; i++) k.moveTo(i * 12 - 5, 0), k.lineTo(i * 11 + 5, 25), k.moveTo(i * 12 + 5, 0), k.lineTo(i * 11 - 5, 25);
    });
  },
  [S_KORI]: (c) => {
    cut(c, pl(-36, -20, 36, -20, 40, 2, -40, 2), PAL.woodX, { edge: 3 });
    cube(c, -17, -13, 15);
    cube(c, 16, -14, 15);
    cube(c, 0, -5, 14);
    cut(c, box(-40, 0, 80, 29, 5), PAL.woodL, { edge: 3, dark: PAL.wood, k: 8 });
    line(c, PAL.woodD, 1.6, (k) => (k.moveTo(-36, 14), k.lineTo(36, 14)));
    // 雪の結晶のしるし
    line(c, PAL.paperL, 3, (k) => {
      for (let i = 0; i < 3; i++) k.moveTo(Math.cos((i * TAU) / 6 + 0.52) * 10, 14 + Math.sin((i * TAU) / 6 + 0.52) * 10), k.lineTo(-Math.cos((i * TAU) / 6 + 0.52) * 10, 14 - Math.sin((i * TAU) / 6 + 0.52) * 10);
    });
  },
};
function bottle(c: C2D, g: 0 | 1): void {
  const col = g ? '#4fc04a' : '#f0344f';
  cut(c, box(-9, -40, 18, 20, 4), PAL.paperD, { edge: 3, dark: PAL.paperX, k: 5 });
  line(c, PAL.paperL, 9, (k) => (k.moveTo(0, -40), k.quadraticCurveTo(14, -46, 22, -32)));
  line(c, PAL.stoneD, 4.6, (k) => (k.moveTo(0, -40), k.quadraticCurveTo(14, -46, 22, -32)));
  cut(c, (k) => (k.moveTo(-10, -22), k.lineTo(10, -22), k.quadraticCurveTo(26, -16, 25, 0), k.lineTo(25, 23), k.quadraticCurveTo(25, 29, 18, 29), k.lineTo(-18, 29), k.quadraticCurveTo(-25, 29, -25, 23), k.lineTo(-25, 0), k.quadraticCurveTo(-26, -16, -10, -22)), col, { edge: 3, dark: g ? PAL.leafD : PAL.umeD, light: g ? '#a9ea6a' : '#ff7b84', k: 11, kl: 4 });
  cut(c, el(0, 8, 17, 15), PAL.paperL, { edge: 0 });
  g ? melon(c, 0, 6, 1.3) : berry(c, 0, 8, 1.35);
}
/** 道具の動かない所。中心が (x,y) */
export function station(c: C2D, px: number, i: number, x: number, y: number): void {
  const n = i === S_TETSU + 1 ? S_TETSU : i;
  c.drawImage(kept(`s${n}`, 110, 110, px, (b) => (b.translate(55, 62), STATION[n](b))), x - 55, y - 62, 110, 110);
}

// ───────── 客 ─────────
const SKIN = ['#f0a04b', '#a87c58', '#f7f0e6', '#7dbb5a', '#e8705f', '#8d93ad'];
const ROBE = [PAL.indigo, PAL.leafD, PAL.ume, PAL.strawD, PAL.nightL, PAL.purple];
/** 客。mood 0=待つ 1=そわそわ 2=かんかん 3=うれしい。首の下が (75,110) */
export function guestPic(look: number, mood: number, px: number): HTMLCanvasElement {
  return kept(`g${look}|${mood}`, 150, 160, px, (c) => {
    c.translate(75, 0);
    const skin = SKIN[look];
    const robe = ROBE[look];
    const ears: PathFn[][] = [
      [pl(-28, 48, -27, 14, -4, 34), pl(28, 48, 27, 14, 4, 34)],
      [el(-24, 32, 11), el(24, 32, 11)],
      [el(-13, 18, 8, 23, -0.12), el(13, 18, 8, 23, 0.16)],
      [el(0, 34, 26, 11)],
      [pl(-22, 40, -22, 14, -8, 32), pl(22, 40, 22, 14, 8, 32)],
      [pl(-29, 46, -24, 18, -6, 32), pl(29, 46, 24, 18, 6, 32)],
    ];
    const earCol = look === 4 ? PAL.goldL : look === 3 ? PAL.nori : skin;
    const body: PathFn = (k) => (k.moveTo(-26, 88), k.quadraticCurveTo(0, 78, 26, 88), k.quadraticCurveTo(46, 96, 48, 164), k.lineTo(-48, 164), k.quadraticCurveTo(-46, 96, -26, 88));
    cut(c, body, robe, { edge: 3.5 });
    c.save();
    c.beginPath();
    body(c);
    c.clip();
    fill(c, fade(PAL.paperL, 0.22), (k) => {
      for (let i = 0; i < 26; i++) look % 2 ? k.rect(-48 + i * 13, 84, 4, 80) : el(-46 + (i % 7) * 15 + ((i / 7) & 1) * 7, 98 + Math.floor(i / 7) * 14, 3)(k);
    });
    fill(c, PAL.paperL, pl(-17, 80, 17, 80, 0, 116));
    fill(c, skin, pl(-11, 80, 11, 80, 0, 106));
    c.restore();
    for (const e of ears[look]) cut(c, e, earCol, { edge: 3.5 });
    if (look === 0) fill(c, PAL.ink, all(pl(-27, 25, -27, 14, -17, 24), pl(27, 25, 27, 14, 17, 24)));
    if (look === 1) fill(c, PAL.woodX, all(el(-24, 32, 6), el(24, 32, 6)));
    if (look === 2) fill(c, PAL.pink, all(el(-13, 18, 3.6, 16, -0.12), el(13, 18, 3.6, 16, 0.16)));
    if (look === 5) fill(c, PAL.pink, all(pl(-24, 36, -23, 25, -14, 32), pl(24, 36, 23, 25, 14, 32)));
    const face = mood === 2 && look !== 4 ? '#f27a5c' : skin;
    cut(c, el(0, 60, 36, 31), face, { edge: 3.5, dark: fade(PAL.woodX, 0.18), k: 8 });
    if (look === 3) (cut(c, el(0, 33, 20, 7), PAL.waterL, { edge: 2 }), fill(c, PAL.nori, pl(-34, 46, -20, 36, -12, 46, 0, 37, 12, 46, 20, 36, 34, 46, 24, 32, -24, 32)));
    if (look === 4) fill(c, PAL.nori, (k) => (k.moveTo(-31, 46), k.quadraticCurveTo(0, 14, 31, 46), k.quadraticCurveTo(16, 38, 8, 45), k.quadraticCurveTo(0, 36, -8, 45), k.quadraticCurveTo(-16, 38, -31, 46)));
    if (look === 1) fill(c, PAL.woodD, all(el(-15, 58, 12, 9, -0.35), el(15, 58, 12, 9, 0.35)));
    if (look === 0) fill(c, PAL.paperL, all(el(-14, 74, 15, 11), el(14, 74, 15, 11)));
    if (look === 5) line(c, PAL.ink, 2, (k) => (k.moveTo(-34, 66), k.lineTo(-24, 68), k.moveTo(-34, 74), k.lineTo(-24, 74), k.moveTo(34, 66), k.lineTo(24, 68), k.moveTo(34, 74), k.lineTo(24, 74)));
    // 目
    if (mood === 3) line(c, PAL.ink, 3.6, (k) => (k.moveTo(-21, 60), k.quadraticCurveTo(-14, 50, -7, 60), k.moveTo(7, 60), k.quadraticCurveTo(14, 50, 21, 60)));
    else {
      fill(c, PAL.white, all(el(-14, 57, 8, 9), el(14, 57, 8, 9)));
      fill(c, PAL.ink, all(el(-13, 60, 4, 5), el(13, 60, 4, 5)));
      fill(c, PAL.white, all(el(-14.5, 57.6, 1.5), el(11.5, 57.6, 1.5)));
    }
    if (mood === 1) line(c, PAL.ink, 3.2, (k) => (k.moveTo(-22, 47), k.lineTo(-8, 44), k.moveTo(22, 47), k.lineTo(8, 44)));
    if (mood === 2) line(c, PAL.ink, 4.4, (k) => (k.moveTo(-24, 43), k.lineTo(-6, 51), k.moveTo(24, 43), k.lineTo(6, 51)));
    // 口
    if (look === 3) cut(c, el(0, 74, 13, mood === 3 || mood === 2 ? 8 : 5), PAL.gold, { edge: 0, dark: PAL.goldD, k: 3 });
    const m = look === 3 ? 74 : 75;
    if (mood === 3) fill(c, PAL.umeD, (k) => (k.moveTo(-9, m - 3), k.lineTo(9, m - 3), k.quadraticCurveTo(7, m + 9, 0, m + 9), k.quadraticCurveTo(-7, m + 9, -9, m - 3)));
    else if (mood === 2) (fill(c, PAL.umeD, box(-11, m - 5, 22, 11, 5)), fill(c, PAL.white, box(-9, m - 4, 18, 3.4, 1.5)));
    else line(c, PAL.ink, 2.8, (k) => (mood === 1 ? (k.moveTo(-8, m), k.lineTo(-3, m - 3), k.lineTo(2, m + 1), k.lineTo(8, m - 2)) : (k.moveTo(-6, m - 1), k.quadraticCurveTo(0, m + 4, 6, m - 1))));
    if (mood !== 2) fill(c, fade(PAL.pink, 0.8), all(el(-25, 69, 5, 3), el(25, 69, 5, 3)));
  });
}

/** 炎。根もとの中央が (x,y) */
export function flame(c: C2D, x: number, y: number, s: number, t: number, seed: number): void {
  const w = Math.sin(t * 11 + seed) * 5 * s;
  const h = (40 + Math.sin(t * 17 + seed * 3) * 7 + hash(seed, 2) * 8) * s;
  const f = (k: number, col: string, e: number): void =>
    cut(c, (b) => {
      b.moveTo(x - 17 * s * k, y);
      b.bezierCurveTo(x - 24 * s * k, y - h * 0.45 * k, x - 6 * s * k + w * 0.4, y - h * 0.5 * k, x + w * k, y - h * k);
      b.bezierCurveTo(x + 8 * s * k + w * 0.5, y - h * 0.6 * k, x + 24 * s * k, y - h * 0.4 * k, x + 17 * s * k, y);
      b.quadraticCurveTo(x, y + 9 * s * k, x - 17 * s * k, y);
    }, col, { edge: e });
  f(1, PAL.michi, 2.5);
  f(0.66, PAL.gold, 0);
  f(0.36, PAL.goldL, 0);
}
