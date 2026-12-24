// 縁日「二人羽織」の部品の絵: 顔・具・丼・手・羽織
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { clamp, smooth } from '../../core/dmath.ts';
import { text } from '../../art/ui.ts';
import { SPOTS, U } from './core.ts';

export type C2D = CanvasRenderingContext2D;
type PathFn = (c: C2D) => void;
export const TAU = Math.PI * 2;
export const sin = Math.sin;
export const cos = Math.cos;

/** 切り紙。白いふち・影の色・本体(光の来る左上へ少しずらして重ねる) */
export function cut(c: C2D, path: PathFn, col: string, dark = '', edge = 5, k = 7): void {
  c.beginPath();
  path(c);
  if (edge) {
    c.lineJoin = c.lineCap = 'round';
    c.lineWidth = edge * 2;
    c.strokeStyle = PAL.paperL;
    c.stroke();
  }
  c.fillStyle = dark || col;
  c.fill();
  if (!dark) return;
  c.save();
  c.clip();
  c.translate(-k * 0.7, -k);
  c.beginPath();
  path(c);
  c.fillStyle = col;
  c.fill();
  c.restore();
}
export const oval = (x: number, y: number, a: number, b: number, r = 0): PathFn => (c) => c.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), r, 0, TAU);
const fillOval = (c: C2D, col: string, x: number, y: number, a: number, b: number, r = 0): void => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), r, 0, TAU);
  c.fill();
};
export function arm(c: C2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, col: string, dark: string): void {
  c.lineCap = 'round';
  for (const [dw, q, d] of [[9, PAL.paperL, 0], [0, dark, 0], [-w * 0.34, col, -w * 0.12]] as const) {
    c.lineWidth = w + dw;
    c.strokeStyle = q;
    c.beginPath();
    c.moveTo(x0 + d, y0 + d);
    c.quadraticCurveTo(cx + d, cy + d, x1 + d, y1 + d);
    c.stroke();
  }
}

// ───────── 具 ─────────
const NOODLE = '#ffd978';
const NOODLED = '#d99a35';
/** 垂れた麺。(0,0) から下へ */
export function strands(c: C2D, n: number, w: number, h: number, sway: number, t: number): void {
  c.lineCap = 'round';
  for (const [lw, col] of [[13, PAL.paperL], [7.5, NOODLED], [4.6, NOODLE]] as const) {
    c.lineWidth = lw;
    c.strokeStyle = col;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w;
      const l = h * (0.78 + 0.3 * hash(i, 4));
      c.moveTo(x * 0.5, 0);
      c.bezierCurveTo(x, l * 0.3, x + 9 * sin(t * 5 + i) + sway * 0.6, l * 0.66, x * 1.2 + sway + 5 * sin(t * 6 + i * 2), l);
    }
    c.stroke();
  }
}
/** 具ひとつ。r は半径 */
export function food(c: C2D, k: number, r: number): void {
  c.save();
  c.scale(r / 34, r / 34);
  if (k === 0) {
    // 丼の中の麺のかたまり
    cut(c, oval(0, 4, 40, 25), NOODLE, NOODLED, 4, 5);
    c.strokeStyle = NOODLED;
    c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(-3 + i * 2, 2, 33 - i * 8, 19 - i * 5, 0.25 * i, 0.4 + i, 4.9 + i);
      c.stroke();
    }
  } else if (k === 1) {
    cut(c, (q) => (q.moveTo(-34, 0), q.bezierCurveTo(-38, -26, -8, -37, 12, -32), q.bezierCurveTo(38, -28, 42, 8, 28, 24), q.bezierCurveTo(12, 38, -30, 32, -34, 0)), '#c9704f', '#7d3a2c', 5, 5);
    c.strokeStyle = '#ffdcc2';
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.beginPath();
    for (let i = 0; i <= 44; i++) {
      const a = i * 0.24;
      const q = 3 + i * 0.5;
      c.lineTo(1 + cos(a) * q * 1.12, sin(a) * q);
    }
    c.stroke();
    c.strokeStyle = fade('#7d3a2c', 0.6);
    c.lineWidth = 2;
    c.stroke();
  } else if (k === 2) {
    cut(c, (q) => {
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * TAU;
        const w = 33 + 3.6 * sin(a * 12);
        q.lineTo(cos(a) * w, sin(a) * w);
      }
      q.closePath();
    }, PAL.white, PAL.riceD, 5, 4);
    c.strokeStyle = '#ff6f91';
    c.lineCap = 'round';
    c.lineWidth = 6.5;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = i * 0.27 + 0.6;
      const q = 2 + i * 0.5;
      c.lineTo(cos(a) * q, sin(a) * q);
    }
    c.stroke();
  } else if (k === 3) {
    cut(c, oval(0, 0, 29, 36, 0.3), '#f4dcb8', '#b98150', 5, 4);
    fillOval(c, '#fff6e6', -1, -1, 23, 29, 0.3);
    cut(c, oval(1, 5, 15, 16), '#ff9a2e', '#d9641a', 0, 3);
    fillOval(c, '#ffe0a0', -4, -1, 4.5, 3.4, -0.5);
  } else {
    // ねぎ・わかめ
    cut(c, (q) => (q.moveTo(-26, -8), q.quadraticCurveTo(-8, -26, 6, -10), q.quadraticCurveTo(24, -20, 27, 2), q.quadraticCurveTo(16, 6, 18, 24), q.quadraticCurveTo(2, 14, -10, 26), q.quadraticCurveTo(-12, 8, -26, -8)), PAL.leaf, PAL.pine, 4, 3);
    c.lineWidth = 4;
    c.strokeStyle = PAL.leafL;
    c.beginPath();
    c.arc(3, 1, 8, 0, TAU);
    c.stroke();
  }
  c.restore();
}

// ───────── 丼 ─────────
/** 丼。(0,0) は口の楕円の中心。tilt 0〜1 で手前の底が見える。inside で中身を描く */
export function bowl(c: C2D, tilt: number, level: number, inside: (() => void) | null): void {
  const ry = 42 * (1 - tilt * 0.85);
  const h = 118 - tilt * 26;
  // 奥のふちと中
  cut(c, oval(0, 0, 182, ry + 7), '#a81f2c', '', 5);
  fillOval(c, '#fff1d8', 0, 1, 173, ry);
  if (level > 0.03 && tilt < 0.9) {
    const q = 0.55 + 0.45 * level;
    fillOval(c, '#c26a1e', 0, 8 * (1 - tilt), 166 * q + 4, (ry - 5) * q + 1);
    fillOval(c, '#e8963a', 0, 10 * (1 - tilt), 162 * q, (ry - 8) * q);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const w = 40 + hash(i, 2) * 105 * q;
      c.lineWidth = 2;
      c.strokeStyle = '#ffd27a';
      c.beginPath();
      c.ellipse(cos(a) * w, 10 + sin(a) * w * 0.17, 7 + hash(i, 3) * 6, 2.6 + hash(i, 3) * 2, 0, 0, TAU);
      c.stroke();
    }
  }
  inside?.();
  // 手前
  const front: PathFn = (q) => {
    q.moveTo(-182, 0);
    q.ellipse(0, 0, 182, ry + 7, 0, Math.PI, 0, true);
    q.bezierCurveTo(176, h * 0.62, 112, h, 74, h + 6);
    q.lineTo(-74, h + 6);
    q.bezierCurveTo(-112, h, -176, h * 0.62, -182, 0);
    q.closePath();
  };
  cut(c, front, PAL.red, PAL.redD, 5, 9);
  c.save();
  c.beginPath();
  front(c);
  c.clip();
  // らーめん鉢の雷の柄
  c.strokeStyle = PAL.goldL;
  c.lineWidth = 3.4;
  c.lineJoin = 'miter';
  for (let i = -5; i <= 5; i++) {
    const x = i * 34;
    const y = 24 + Math.sqrt(Math.max(0, 1 - (x / 184) ** 2)) * (ry + 2);
    c.beginPath();
    for (const [a, b] of [[-11, 9], [-11, -9], [11, -9], [11, 5], [-4, 5], [-4, -3], [4, -3]]) c.lineTo(x + a, y + b);
    c.stroke();
  }
  c.restore();
  c.lineWidth = 5;
  c.strokeStyle = '#ff7a6b';
  c.beginPath();
  c.ellipse(0, 1, 177, ry + 4, 0, Math.PI - 0.12, 0.12, true);
  c.stroke();
}

// ───────── 顔 ─────────
export type MouthKind = 'closed' | 'open' | 'blow' | 'chew' | 'slurp' | 'hot' | 'spit' | 'bite' | 'joy' | 'sad' | 'gulp';
export type EyeKind = 'look' | 'shut' | 'happy' | 'shock' | 'cry' | 'dizzy' | 'star';
export interface FaceArg {
  who: 0 | 1;
  mouth: MouthKind;
  eye: EyeKind;
  look: [number, number];
  /** 赤くなる度合い */
  red: number;
  /** ほおのふくらみ 0〜1 */
  cheek: number;
  on: { k: number; w: number }[];
  t: number;
  tilt: number;
}
const HEAD: PathFn[] = [
  (c) => (c.moveTo(0, -176), c.bezierCurveTo(82, -178, 124, -128, 130, -54), c.bezierCurveTo(136, 18, 96, 58, 0, 58), c.bezierCurveTo(-96, 58, -136, 18, -130, -54), c.bezierCurveTo(-124, -128, -82, -178, 0, -176)),
  (c) => (c.moveTo(0, -178), c.bezierCurveTo(50, -178, 104, -128, 126, -50), c.bezierCurveTo(148, 26, 98, 58, 0, 58), c.bezierCurveTo(-98, 58, -148, 26, -126, -50), c.bezierCurveTo(-104, -128, -50, -178, 0, -178)),
];
/** 口の中心が (0,0) */
export function bigFace(c: C2D, o: FaceArg): void {
  const m = o.who === 0;
  const t = o.t;
  const base = mix(m ? PAL.michi : PAL.zure, PAL.red, o.red * (m ? 0.55 : 0.9));
  const dark = mix(m ? PAL.michiD : PAL.zureD, PAL.redD, o.red * 0.8);
  const light = m ? PAL.michiL : PAL.zureL;
  c.save();
  c.rotate(o.tilt);
  // 後ろの飾り
  if (m) {
    for (const [r, l] of [[-0.35, 92], [0.12, 78]]) {
      c.save();
      c.translate(-112, -128);
      c.rotate(r + sin(t * 4 + r * 9) * 0.1);
      cut(c, (q) => (q.moveTo(8, -15), q.quadraticCurveTo(-l * 0.5, -30, -l, -10), q.lineTo(-l + 12, 6), q.lineTo(-l + 2, 24), q.quadraticCurveTo(-l * 0.5, 4, 8, 15), q.closePath()), PAL.paper, PAL.paperD, 4, 4);
      c.restore();
    }
  } else {
    c.save();
    c.translate(0, -172);
    c.rotate(sin(t * 3.2) * 0.07);
    cut(c, (q) => (q.moveTo(-13, 4), q.bezierCurveTo(-20, -30, -40, -52, -14, -62), q.bezierCurveTo(14, -72, 38, -52, 20, -28), q.lineTo(13, 4), q.closePath()), PAL.ink, '#160d1a', 5, 4);
    cut(c, (q) => q.roundRect(-15, -12, 30, 13, 5), PAL.gold, PAL.goldD, 0, 3);
    c.restore();
  }
  // ほおぶくろ
  if (o.cheek > 0.02) for (const s of [-1, 1]) cut(c, oval(s * (104 + 24 * o.cheek), -6, 32 + 34 * o.cheek, 30 + 28 * o.cheek), base, dark, 5, 7);
  cut(c, HEAD[o.who], base, dark, 6, 11);
  if (o.cheek > 0.02) for (const s of [-1, 1]) fillOval(c, base, s * (90 + 22 * o.cheek), -8, 30 + 26 * o.cheek, 27 + 22 * o.cheek);
  c.save();
  c.beginPath();
  HEAD[o.who](c);
  c.clip();
  fillOval(c, fade(light, 0.75), -76, -128, 30, 12, -0.75);
  if (m) {
    c.beginPath();
    c.moveTo(-140, -128);
    c.quadraticCurveTo(0, -168, 140, -130);
    c.lineTo(140, -98);
    c.quadraticCurveTo(0, -136, -140, -96);
    c.closePath();
    c.fillStyle = PAL.paperL;
    c.fill();
    c.fillStyle = PAL.paperD;
    c.beginPath();
    c.moveTo(-140, -102);
    c.quadraticCurveTo(0, -143, 140, -105);
    c.lineTo(140, -98);
    c.quadraticCurveTo(0, -136, -140, -96);
    c.fill();
    fillOval(c, PAL.red, 0, -140, 11, 11);
  }
  c.restore();
  const blush = mix(PAL.pink, PAL.red, 0.25 + o.red * 0.5);
  fillOval(c, fade(blush, 0.75), -88, -26, 21, 13);
  fillOval(c, fade(blush, 0.75), 88, -26, 21, 13);

  // 目
  for (const s of [-1, 1]) {
    const x = s * 46;
    const y = -74;
    c.lineCap = 'round';
    c.strokeStyle = PAL.ink;
    if (o.eye === 'happy' || o.eye === 'shut') {
      c.lineWidth = 9;
      c.beginPath();
      if (o.eye === 'happy') c.arc(x, y + 9, 21, Math.PI * 1.1, Math.PI * 1.9);
      else (c.moveTo(x - s * 19, y - 15), c.lineTo(x + s * 13, y), c.lineTo(x - s * 19, y + 15));
      c.stroke();
    } else {
      const big = o.eye === 'shock' ? 1.22 : 1;
      fillOval(c, PAL.ink, x, y, 27 * big + 3.5, 32 * big + 3.5);
      fillOval(c, PAL.white, x, y, 27 * big, 32 * big);
      if (o.eye === 'dizzy') {
        c.lineWidth = 5;
        c.beginPath();
        for (let i = 0; i <= 30; i++) c.lineTo(x + cos(i * 0.5 + t * 7) * i * 0.78, y + sin(i * 0.5 + t * 7) * i * 0.9);
        c.stroke();
      } else if (o.eye === 'star') {
        c.fillStyle = PAL.gold;
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU - Math.PI / 2 + sin(t * 5) * 0.2;
          const r = i & 1 ? 10 : 24;
          c.lineTo(x + cos(a) * r, y + sin(a) * r);
        }
        c.fill();
      } else {
        const p = o.eye === 'shock' ? 6 : 14;
        const px = x + clamp(o.look[0], -1, 1) * 12;
        const py = y + clamp(o.look[1], -1, 1) * 15;
        fillOval(c, PAL.ink, px, py, p, p * 1.12);
        fillOval(c, PAL.white, px - p * 0.32, py - p * 0.4, p * 0.33, p * 0.36);
        if (!m && o.eye === 'look') {
          // ヅレの重いまぶた
          c.save();
          c.beginPath();
          c.ellipse(x, y, 31, 36, 0, 0, TAU);
          c.clip();
          c.fillStyle = dark;
          c.fillRect(x - 34, y - 40, 68, 27);
          c.fillStyle = PAL.ink;
          c.fillRect(x - 34, y - 15, 68, 5);
          c.restore();
        }
      }
    }
    if (o.eye === 'cry') {
      c.fillStyle = PAL.waterL;
      c.beginPath();
      c.roundRect(x - 12, y + 22, 24, 74 + 7 * sin(t * 18 + s), 12);
      c.fill();
      c.fillStyle = PAL.white;
      c.fillRect(x - 5, y + 30, 5, 50);
    }
    // 眉
    const up = o.eye === 'shock' || o.eye === 'cry' ? -15 : o.eye === 'happy' || o.eye === 'star' ? -9 : o.mouth === 'open' ? -8 : 0;
    const ang = o.eye === 'shock' || o.eye === 'cry' ? -0.32 : o.mouth === 'blow' ? 0.26 : m ? 0.2 : -0.04;
    c.save();
    c.translate(x, y - 45 + up);
    c.rotate(s * ang);
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.roundRect(-25, m ? -8 : -5, 50, m ? 15 : 10, 6);
    c.fill();
    c.restore();
  }

  // 口
  mouth(c, o, dark);
  // 付いた物
  for (const q of o.on) {
    const [px, py] = SPOTS[q.w];
    c.save();
    c.translate(px * U, -py * U);
    c.rotate((q.w - 2) * 0.35 + 0.1 * sin(t * 2 + q.w));
    if (q.k === 0) {
      c.rotate(-(q.w - 2) * 0.35);
      strands(c, 6, 62, 92, 7 * sin(t * 3), t);
      food(c, 0, 20);
    } else food(c, q.k, 34);
    c.restore();
  }
  c.restore();
}
function mouth(c: C2D, o: FaceArg, dark: string): void {
  const t = o.t;
  const inner = (rx: number, ry: number, wob = 0): void => {
    const path: PathFn = (q) => {
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * TAU;
        const w = 1 + wob * sin(a * 4 + t * 30);
        q.lineTo(cos(a) * rx * w, sin(a) * ry * w);
      }
    };
    c.beginPath();
    path(c);
    c.fillStyle = '#5a0f22';
    c.fill();
    c.save();
    c.clip();
    fillOval(c, '#ff7383', 0, ry * 0.85, rx * 0.72, ry * 0.55);
    c.fillStyle = PAL.white;
    c.fillRect(-rx, -ry - 2, rx * 2, ry * 0.42);
    c.restore();
    c.beginPath();
    path(c);
    c.closePath();
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.strokeStyle = PAL.ink;
    c.stroke();
  };
  c.lineCap = 'round';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 7;
  switch (o.mouth) {
    case 'open':
      inner(33 + sin(t * 9) * 1.5, 30 + sin(t * 9 + 1) * 2);
      break;
    case 'hot':
      inner(46, 40, 0.07);
      break;
    case 'joy':
      c.beginPath();
      c.moveTo(-46, -14);
      c.quadraticCurveTo(0, -4, 46, -14);
      c.quadraticCurveTo(38, 38, 0, 38);
      c.quadraticCurveTo(-38, 38, -46, -14);
      c.closePath();
      c.fillStyle = '#5a0f22';
      c.fill();
      c.lineWidth = 5;
      c.stroke();
      fillOval(c, '#ff7383', 0, 27, 24, 9);
      break;
    case 'blow':
      fillOval(c, dark, 0, 0, 20, 18);
      fillOval(c, '#5a0f22', 0, 0, 9 + sin(t * 40) * 1.5, 9);
      break;
    case 'slurp':
      fillOval(c, dark, 0, 0, 25, 21);
      fillOval(c, '#5a0f22', 0, 0, 15, 12);
      break;
    case 'gulp':
      inner(38, 26 + 5 * sin(t * 16));
      break;
    case 'chew': {
      const q = sin(t * 22);
      c.beginPath();
      c.moveTo(-26, 2 + q * 4);
      c.quadraticCurveTo(-8, 12 - q * 9, 4, 1);
      c.quadraticCurveTo(18, -8 + q * 9, 28, 3 - q * 3);
      c.stroke();
      break;
    }
    case 'spit':
      fillOval(c, dark, 0, 0, 26, 18);
      fillOval(c, '#5a0f22', 0, 0, 12, 6);
      break;
    case 'bite':
      c.fillStyle = PAL.white;
      c.beginPath();
      c.roundRect(-40, -18, 80, 36, 10);
      c.fill();
      c.lineWidth = 5;
      c.stroke();
      c.lineWidth = 3.5;
      c.beginPath();
      for (let i = -2; i <= 2; i++) (c.moveTo(i * 14, -16), c.lineTo(i * 14, 16));
      c.moveTo(-38, 0);
      c.lineTo(38, 0);
      c.stroke();
      break;
    case 'sad':
      c.beginPath();
      c.moveTo(-26, 12);
      c.quadraticCurveTo(-13, -12, 0, 4);
      c.quadraticCurveTo(13, -12, 26, 12);
      c.stroke();
      break;
    default:
      c.beginPath();
      if (o.who) (c.moveTo(-20, 3), c.quadraticCurveTo(0, -3, 22, 3));
      else (c.moveTo(-24, -4), c.quadraticCurveTo(0, 13, 26, -5));
      c.stroke();
  }
}

// ───────── 羽織と手 ─────────
let coat: HTMLCanvasElement | null = null;
whenLost(() => (coat = null));
let coatPx = 0;
/** 2人をすっぽり包む羽織。960x330、上が肩 */
export function haori(c: C2D, px: number, x: number, y: number): void {
  if (!coat || coatPx !== px) {
    coatPx = px;
    coat = bake(700, 340, px, (k) => {
      const body: PathFn = (q) => {
        q.moveTo(350 - 84, 18);
        q.bezierCurveTo(230, 20, 190, 40, 160, 74);
        q.bezierCurveTo(90, 150, 40, 260, 20, 360);
        q.lineTo(690, 360);
        q.bezierCurveTo(690, 250, 660, 120, 590, 60);
        q.bezierCurveTo(560, 26, 500, 14, 350 + 84, 18);
        q.closePath();
      };
      cut(k, body, PAL.indigo, PAL.indigoD, 6, 12);
      k.save();
      k.beginPath();
      body(k);
      k.clip();
      // 縦じま
      k.fillStyle = fade(PAL.indigoL, 0.3);
      for (let i = 0; i < 24; i++) k.fillRect(8 + i * 30, 0, 7, 400);
      // えり
      for (const s of [-1, 1]) {
        k.beginPath();
        k.moveTo(350 + s * 90, 8);
        k.lineTo(350 + s * 42, 8);
        k.lineTo(350 + s * 8, 360);
        k.lineTo(350 + s * 70, 360);
        k.closePath();
        k.fillStyle = PAL.nightL;
        k.fill();
        k.lineWidth = 4;
        k.strokeStyle = PAL.goldD;
        k.stroke();
      }
      k.restore();
      // 紋
      for (const mx of [232, 468]) {
        k.fillStyle = PAL.paperL;
        k.beginPath();
        k.arc(mx, 128, 23, 0, TAU);
        k.fill();
        text(k, '縁', mx, 130, { size: 26, font: 'head', align: 'center', base: 'middle', color: PAL.indigoD });
      }
    });
  }
  c.drawImage(coat, x - 350, y, 700, 340);
}
/** 袖。肩から袖口まで */
export function sleeve(c: C2D, x0: number, y0: number, x1: number, y1: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const l = Math.hypot(x1 - x0, y1 - y0);
  c.save();
  c.translate(x0, y0);
  c.rotate(a);
  const path: PathFn = (q) => {
    q.moveTo(-20, -40);
    q.quadraticCurveTo(l * 0.5, -54, l, -44);
    q.lineTo(l + 6, 40);
    q.quadraticCurveTo(l * 0.6, 76, l * 0.1, 56);
    q.lineTo(-30, 44);
    q.closePath();
  };
  cut(c, path, PAL.indigo, PAL.indigoD, 5, 8);
  c.save();
  c.beginPath();
  path(c);
  c.clip();
  c.fillStyle = fade(PAL.indigoL, 0.3);
  for (let i = -2; i < 5; i++) c.fillRect(-40, i * 26, l + 90, 6);
  c.restore();
  cut(c, oval(l + 2, -2, 15, 43), PAL.nightX, '', 4);
  // 肩の付け根は、羽織と一続きに見せる
  fillOval(c, PAL.indigo, -12, 2, 42, 50);
  c.rotate(-a);
  c.fillStyle = fade(PAL.indigoL, 0.3);
  for (let i = -1; i < 2; i++) c.fillRect(-16 + i * 30, -36, 7, 74);
  c.restore();
}
/** 箸を持つ手。(hx,hy)=手、(tx,ty)=箸先。open 0〜1 で箸が開く */
export function hand(c: C2D, who: 0 | 1, hx: number, hy: number, tx: number, ty: number, open: number, red = 0): void {
  const col = mix(who ? PAL.zure : PAL.michi, PAL.red, red);
  const dark = mix(who ? PAL.zureD : PAL.michiD, PAL.redD, red);
  const a = Math.atan2(ty - hy, tx - hx);
  const l = Math.hypot(tx - hx, ty - hy);
  c.save();
  c.translate(hx, hy);
  c.rotate(a);
  for (const s of [-1, 1]) {
    c.save();
    c.rotate(s * (0.018 + open * 0.13));
    c.lineCap = 'round';
    for (const [w, q] of [[14, PAL.paperL], [8, PAL.redD]] as const) {
      c.lineWidth = w;
      c.strokeStyle = q;
      c.beginPath();
      c.moveTo(-46, s * 5);
      c.lineTo(l, s * 3);
      c.stroke();
    }
    c.strokeStyle = PAL.gold;
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(l - 22, s * 3);
    c.lineTo(l, s * 3);
    c.stroke();
    c.restore();
  }
  cut(c, oval(-6, 4, 33, 30), col, dark, 5, 5);
  for (let i = 0; i < 3; i++) cut(c, oval(16 - i * 3, -13 + i * 15, 14, 8.5, 0.2), col, dark, 3, 2);
  c.restore();
}
/** 湯気 */
export function steam(c: C2D, x: number, y: number, h: number, a: number, t: number, n = 3, w = 60): void {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const k = (t * 0.45 + i / n) % 1;
    const px = x + (hash(i, 6) - 0.5) * w * 2;
    c.strokeStyle = fade(PAL.white, a * smooth(k * 4) * (1 - k));
    c.lineWidth = 9 + 9 * k;
    c.beginPath();
    for (let j = 0; j <= 8; j++) {
      const yy = y - k * h - j * 7;
      c.lineTo(px + sin(yy * 0.045 + i * 2 + t) * 11, yy);
    }
    c.stroke();
  }
}
export { fillOval };
