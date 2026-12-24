// 羽根つきの、顔への落書き。主役を描いた直後に呼ぶと、いまの顔の位置と傾きに合わせて墨を重ねる。
import { lastFace } from '../../art/hero.ts';
import { PAL } from '../../art/ink.ts';
import type { Mark } from './core.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const INK = '#1d1420';

/** 一筆。点は x,y の並び(両目の間が原点、目は x=±4.6、口は y=8)。w は太さ、fat は太さの山の位置 */
type Stroke = [w: number, ...pts: number[]];
const mir = (s: Stroke, dx = 0.4): Stroke => s.map((n, i) => (i && i % 2 ? dx - n : n)) as Stroke;
const ring = (x: number, y: number, r: number, w: number, a0 = -1.9, turn = 1.08, k = 1): Stroke => {
  const out: number[] = [];
  const n = Math.round(14 * turn);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * TAU * turn;
    const q = r * (1 - (1 - k) * (i / n));
    out.push(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  return [w, ...out];
};
const hige: Stroke[] = [
  [1.15, -6.6, 4.8, -10, 3.6, -14.4, 3.4],
  [1.15, -6.8, 6.7, -10.4, 6.5, -14.6, 7.2],
  [1.15, -6.4, 8.6, -9.8, 9.6, -13.2, 11.4],
];
const no = (x: number, y: number): Stroke => [1.35, x + 0.6, y - 2.6, x - 0.8, y + 1.8, x - 2.9, y + 1.6, x - 2.6, y - 1.6, x + 0.4, y - 3, x + 3, y - 0.8, x + 2.4, y + 2.4, x + 0.4, y + 3.4];
const he: Stroke = [1.9, -9.8, -6.4, -6.2, -9.6, -3.6, -8.2, -0.8, -6.2];
export const DOODLES: { name: string; s: Stroke[] }[] = [
  { name: 'つながりまゆ', s: [[3.1, -10, -5.4, -6.6, -8.8, -2.4, -8, 0.2, -6.6, 2.8, -8, 7, -8.9, 10.2, -5.5]] },
  { name: 'ねこひげ', s: [...hige, ...hige.map((q) => mir(q, 1.4))] },
  { name: '目に まる', s: [ring(5, 0.2, 7, 1.7)] },
  { name: 'ほっぺに ばつ', s: [[2, -11.6, 3.6, -8.6, 7, -6.2, 10], [2, -5.9, 3.8, -8.8, 6.8, -11.6, 9.8]] },
  { name: 'どじょうひげ', s: [[1.7, 0, 5.6, -3.6, 5.8, -6.6, 8.4, -8.2, 12.6, -11.4, 14.4], [1.7, 1.8, 5.6, 5.4, 5.8, 8.4, 8.4, 10, 12.6, 13.2, 14.4]] },
  { name: 'へのへの', s: [he, mir(he, 0.6), no(-9, 7), no(10, 7)] },
  { name: 'まっくろ鼻', s: [[4.6, -0.7, 4.2, 0.6, 4, 2, 4.3], [0.9, 0.5, 5.6, 0.6, 7.4]] },
  { name: 'おでこに「犬」', s: [[1.2, -3.3, -11.4, 0.0, -11.79, 3.7, -11.79], [1.2, 0.33, -14.04, 0.13, -11.4, -1.06, -9.68, -3.17, -8.36], [1.2, 0.33, -11.53, 1.58, -9.68, 3.56, -8.49], [1.2, 1.98, -13.77, 3.04, -12.98]] },
  { name: 'うずまき ほっぺ', s: [ring(-9.2, 6.6, 4.3, 0.95, 0.6, 2.3, 0.12), ring(10.2, 6.6, 4.3, 0.95, 2.4, 2.3, 0.12)] },
  { name: 'おじいちゃん', s: [[1, -6.4, -9.4, 0.4, -10.4, 7, -9.5], [1, -5.6, -11.8, 0.4, -12.8, 6.2, -11.9], [1.1, -8.6, 5.6, -5.4, 7.2, -2.2, 5.9], [1.1, 8.8, 5.6, 6, 7.2, 3, 5.9], [1, -8.4, 7.6, -5.6, 9, -3.4, 8.2], [1, 8.8, 7.6, 6.4, 9, 4.2, 8.2]] },
  // ここから大筆
  { name: 'パンダ', s: [ring(-4.8, 0.5, 6.9, 3.6, -2.4), ring(5, 0.5, 6.7, 3.6, -0.9), [4, -0.9, 5, 0.6, 5, 2, 5]] },
  { name: 'どろぼうひげ', s: [[4.4, -10.6, 3.2, -10, 8, -5.8, 11.6, 0.8, 12.6, 7.2, 11.6, 11.4, 8, 11.8, 3.2], [2.6, -3.6, 5.2, 0.8, 4.4, 5.4, 5.2]] },
  { name: '顔じゅうに ばつ', s: [[3.4, -11.4, -11.6, -4, -3.4, 4, 5.2, 11.6, 13.4], [3.4, 11.8, -11.4, 4.6, -3.2, -3, 5, -10.6, 13.2]] },
  { name: 'くまどり', s: [[3, -0.6, -5.6, -4.2, -8.4, -8.4, -10.4, -9.4, -15], [3, 1.4, -5.6, 5, -8.4, 9, -10.4, 10, -15], [2.8, -3.4, 6, -7.8, 6.2, -11.4, 3, -13.4, -3], [2.8, 4.6, 6, 8.8, 6.2, 12.2, 3, 13.8, -3], [2.6, -4, 11.4, -7.6, 11.4, -10.6, 8.6], [2.6, 5.8, 11.4, 9.2, 11.4, 12, 8.6]] },
];
const wob = (i: number, j: number): number => Math.sin(i * 12.9 + j * 4.7) + Math.sin(i * 5.3 + j * 9.1) * 0.6;

/** 筆の一本。k(0〜1) まで描き、筆先の場所を返す */
function stroke(c: C2D, s: Stroke, k: number, shaky: number, no: number, grow: number): [number, number] {
  const n = (s.length - 1) / 2;
  const P = (i: number, d: number): number => {
    const q = Math.max(0, Math.min(n - 1, i));
    return s[1 + q * 2 + d] + wob(q * Math.min(1.7, 11 / n) + no * 3, d + 1) * shaky * 0.34;
  };
  const N = Math.max(14, (n - 1) * 7);
  const last = Math.max(1, Math.round(N * k));
  const up: number[] = [];
  const dn: number[] = [];
  let x = 0;
  let y = 0;
  for (let j = 0; j <= last; j++) {
    const u = (j / N) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    const t = u - i;
    const cr = (d: number): [number, number] => {
      const a = P(i - 1, d);
      const b = P(i, d);
      const e = P(i + 1, d);
      const f = P(i + 2, d);
      return [
        0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t * t * t),
        0.5 * (e - a + 2 * (2 * a - 5 * b + 4 * e - f) * t + 3 * (3 * b - a - 3 * e + f) * t * t),
      ];
    };
    const [px, dx] = cr(0);
    const [py, dy] = cr(1);
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    const q = j / N;
    // 置いた所が太く、はらいが細い。よれと、かすれ
    const body = q < 0.12 ? 0.75 + q * 2.6 : 1.06 - 0.5 * q * q;
    const w = s[0] * 0.5 * grow * body * (1 + 0.09 * Math.sin(q * 11 + no * 5) + 0.035 * Math.sin(q * 41 + no)) * (j === last && k >= 1 ? 0.45 : 1);
    up.push(px - (dy / l) * w, py + (dx / l) * w);
    dn.push(px + (dy / l) * w, py - (dx / l) * w);
    x = px;
    y = py;
  }
  c.beginPath();
  for (let j = 0; j < up.length; j += 2) j ? c.lineTo(up[j], up[j + 1]) : c.moveTo(up[j], up[j + 1]);
  for (let j = dn.length - 2; j >= 0; j -= 2) c.lineTo(dn[j], dn[j + 1]);
  c.closePath();
  c.fill();
  // 筆を置いた所の、にじみ
  c.beginPath();
  c.arc((up[0] + dn[0]) / 2, (up[1] + dn[1]) / 2, s[0] * 0.44 * grow, 0, TAU);
  c.fill();
  return [x, y];
}
/** 落書きひとつ。座標は「両目の間」が原点。k まで描いた筆先を返す(描き終わり・描く前は null) */
export function doodle(c: C2D, m: Mark, k = 1, col = INK, grow = 1): [number, number] | null {
  const S = DOODLES[m.k]?.s ?? [];
  c.fillStyle = col;
  let tip: [number, number] | null = null;
  for (let i = 0; i < S.length; i++) {
    const q = Math.min(1, k * S.length - i);
    if (q <= 0) break;
    const at = stroke(c, S[i], q, m.w, i + m.k, grow);
    tip = k < 1 ? at : null;
  }
  return tip;
}
/** 直前に描いた主役の「両目の間」へ座標を移す。戻すのは呼ぶ側(save / restore) */
export function toFace(c: C2D, x: number, y: number, face: number, scale: number, angle = 0): void {
  const f = lastFace();
  toBody(c, x, y, face, scale, angle);
  c.translate(f.x, f.y);
  c.rotate(f.rot);
}
export function toBody(c: C2D, x: number, y: number, face: number, scale: number, angle = 0): void {
  c.translate(x, y - 17 * scale);
  if (angle) c.rotate(angle);
  c.scale(face * scale, scale);
  c.translate(0, 17);
}
/** 顔じゅうの墨。字(犬・の)は、左を向いた顔でも読める向きに直す */
export function inkFace(c: C2D, marks: readonly Mark[], face: number, k = 1, col = INK): [number, number] | null {
  let tip: [number, number] | null = null;
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const flip = face < 0 && (m.k === 7 || m.k === 5);
    if (flip) {
      c.save();
      c.scale(-1, 1);
      c.translate(-0.5, 0);
    }
    const t = doodle(c, m, i === marks.length - 1 ? k : 1, col);
    if (flip) c.restore();
    if (t) tip = flip ? [0.5 - t[0], t[1]] : t;
  }
  return tip;
}
/** 太い筆。先が (0,0)、柄が右上へ */
export function brushPen(c: C2D, big: boolean): void {
  const z = big ? 1.5 : 1;
  c.save();
  c.scale(z, z);
  c.rotate(0.62);
  c.lineJoin = 'round';
  c.fillStyle = c.strokeStyle = PAL.paperL;
  c.lineWidth = 7;
  const tuft = (): void => {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-15, -16, -11, -40);
    c.lineTo(11, -40);
    c.quadraticCurveTo(13, -14, 0, 0);
    c.closePath();
  };
  const rod = (): void => {
    c.beginPath();
    c.rect(-8.5, -190, 17, 150);
  };
  tuft();
  c.stroke();
  rod();
  c.stroke();
  c.fillStyle = PAL.strawL;
  c.fillRect(-8.5, -190, 17, 150);
  c.fillStyle = PAL.strawD;
  c.fillRect(3, -190, 5.5, 150);
  c.fillStyle = PAL.red;
  c.fillRect(-9.5, -62, 19, 22);
  c.fillStyle = PAL.redD;
  c.fillRect(3.5, -62, 6, 22);
  tuft();
  c.fillStyle = PAL.paperD;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = INK;
  c.fillRect(-20, -27, 40, 30);
  c.fillStyle = 'rgba(255,255,255,0.16)';
  c.beginPath();
  c.ellipse(-5, -18, 2.4, 11, 0.12, 0, TAU);
  c.fill();
  c.restore();
  c.restore();
}
