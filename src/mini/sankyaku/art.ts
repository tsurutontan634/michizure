// 二人三脚の絵
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { drawShape } from '../../art/parts.ts';
import { text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { hero, shade } from '../kit.ts';
import { K, strideOf } from './sim.ts';
import type { S3 } from './sim.ts';

type C2 = CanvasRenderingContext2D;
/** 1m が何pxか。2人のいる横位置。地面の高さ */
export const M = 62;
export const PX = 330;
export const GY = 432;
const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

/** 地面の高さ(px。坂で下がる) */
export function gy(m: number): number {
  const [a, b] = K.slope;
  const k = clamp((m - a) / (b - a), 0, 1);
  return 215 * (k * 0.72 + smooth(k) * 0.28);
}
/** 紙を切って貼った形。白いふち・下地の影・面 */
export function cut(c: C2, p: Path2D, base: string, dark: string, rim = 3, dx = 3, dy = 4): void {
  if (rim) {
    c.lineJoin = 'round';
    c.lineWidth = rim * 2;
    c.strokeStyle = PAL.paperL;
    c.stroke(p);
  }
  c.fillStyle = dark;
  c.fill(p);
  c.save();
  c.clip(p);
  c.translate(-dx, -dy);
  c.fillStyle = base;
  c.fill(p);
  c.restore();
}
export const path = (d: string): Path2D => new Path2D(d);
export function box(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}
export function disc(x: number, y: number, rx: number, ry = rx, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, TAU);
  return p;
}
export function tube(c: C2, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, col: string): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = w;
  c.strokeStyle = col;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(x1, y1, x2, y2);
  c.stroke();
}

// ---- 観客 ----
const TILE = 720;
const CLOTH = ['#5f86cf', '#d9684f', '#7a4fa3', '#3f9fd0', '#e2a33c', '#5aa845', '#c9507a', '#4d8f88'];
function folk(c: C2, x: number, y: number, i: number, up: boolean, s: number): void {
  const col = mix(CLOTH[i % CLOTH.length], PAL.night, 0.24);
  const dk = mix(col, PAL.night, 0.35);
  const skin = mix(i % 5 === 3 ? PAL.rice : ['#f6c79c', '#eab184', '#ffd9b5'][i % 3], PAL.night, 0.14);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const arm = up ? -1 : 1;
  for (const q of [-1, 1]) {
    tube(c, q * 13, -24, q * 21, -24 + arm * 2, up ? q * 5 : q * 11, up ? -36 : -12, 8.5, dk);
    c.fillStyle = skin;
    c.fill(disc(up ? q * 4 : q * 10, up ? -38 : -11, 4.6));
  }
  cut(c, path('M-15,0 C-16,-20 -13,-31 0,-32 C13,-31 16,-20 15,0Z'), col, dk, 0);
  c.fillStyle = fade(PAL.paperL, 0.75);
  c.fill(path('M-5,-31 L0,-20 L5,-31 L3,-32 L0,-25 L-3,-32Z'));
  if (up) c.translate(0, -2);
  if (i % 5 === 3) {
    c.fillStyle = skin;
    c.fill(path('M0,-62 C5,-62 19,-40 17,-34 C15,-29 -15,-29 -17,-34 C-19,-40 -5,-62 0,-62Z'));
    c.fillStyle = PAL.nori;
    c.fillRect(-7, -36, 14, 6);
  } else {
    c.fillStyle = skin;
    c.fill(disc(0, -44, 13));
    c.fillStyle = i % 4 === 2 ? '#6b4a3a' : PAL.ink;
    c.fill(path('M-14,-43 C-16,-60 16,-60 14,-43 C9,-51 -8,-51 -14,-43Z'));
    if (i % 3 === 0) c.fill(disc(0, -59, 5.5));
    if (i % 4 === 1) {
      c.fillStyle = PAL.paperL;
      c.fill(path('M-14,-50 L14,-50 L14,-46 L-14,-46Z'));
    }
  }
  c.strokeStyle = PAL.ink;
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-7, -43);
  c.quadraticCurveTo(-4.5, -46, -2, -43);
  c.moveTo(2, -43);
  c.quadraticCurveTo(4.5, -46, 7, -43);
  c.stroke();
  c.fillStyle = PAL.umeD;
  c.beginPath();
  if (up) c.ellipse(0, -38, 3.6, 3.8, 0, 0, TAU);
  else c.arc(0, -39, 3.4, 0, Math.PI);
  c.fill();
  c.restore();
}
let crowd: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
whenLost(() => (crowd = null));
let crowdPx = 0;
export function people(v: View, camX: number, y: number, up: boolean, bob: number): void {
  if (!crowd || crowdPx !== v.px) {
    crowdPx = v.px;
    const mk = (u: boolean) =>
      bake(TILE, 110, v.px, (c) => {
        for (let i = 0; i < 11; i++) folk(c, 20 + i * 65.4 + hash(i, 3) * 12, 84, (i * 3 + 1) % 13, u, 0.9);
        for (let i = 0; i < 10; i++) folk(c, 52 + i * 69 + hash(i, 9) * 16, 108, (i * 5 + 2) % 17, u, 1.06);
      });
    crowd = [mk(false), mk(true)];
  }
  const c = v.c;
  for (let x = -((((camX % TILE) + TILE) % TILE)) ; x < v.w; x += TILE) c.drawImage(crowd[up ? 1 : 0], x, y - 108 - bob, TILE, 110);
}

// ---- 地面。cx,cy は画面左上の世界座標(px) ----
export function ground(v: View, cx: number, cy: number): void {
  const c = v.c;
  const line = (off: number, x0 = -20, x1 = 980): void => {
    for (let x = x0; x <= x1; x += 20) c.lineTo(x, gy((x + cx) / M) + GY - cy + off);
  };
  const band = (off: number, col: string): void => {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-20, 560);
    line(off);
    c.lineTo(980, 560);
    c.fill();
  };
  band(-40, '#7d4a3c');
  band(-36, '#c98a58');
  band(-22, '#dba36c');
  band(74, '#c98a58');
  // 白線
  c.lineWidth = 5;
  c.strokeStyle = fade(PAL.paperL, 0.85);
  for (const o of [-24, 66]) {
    c.beginPath();
    line(o);
    c.stroke();
  }
  // 砂の点と、1mごとの刻み
  const m0 = Math.floor(cx / M) - 1;
  for (let m = m0; m < m0 + 18; m++) {
    const x = m * M - cx;
    const y = gy(m) + GY - cy;
    c.fillStyle = fade('#a8683f', 0.5);
    for (let i = 0; i < 3; i++) c.fillRect(x + hash(m, i) * M, y - 14 + hash(m, i + 7) * 70, 5 + hash(m, i + 4) * 6, 2.5);
    if (m >= 0 && m <= K.goal && m % 10 === 0) {
      c.fillStyle = fade(PAL.paperL, 0.8);
      c.beginPath();
      c.moveTo(x + 14, y - 24);
      c.lineTo(x + 20, y - 24);
      c.lineTo(x - 14, y + 66);
      c.lineTo(x - 20, y + 66);
      c.fill();
      if (m) text(c, `${m}m`, x + 26, y + 50, { size: 20, font: 'head', base: 'middle', color: fade(PAL.paperL, 0.9) });
    }
  }
  band(108, '#8d5540');
  band(114, '#6d3f38');
}
export function puddle(c: C2, x: number, y: number, used: boolean, t: number): void {
  const w = K.pudW * M;
  c.save();
  c.translate(x + w / 2, y + 12);
  c.fillStyle = '#a8683f';
  c.fill(disc(0, 2, w * 0.62, 19));
  c.fillStyle = PAL.waterD;
  c.fill(disc(0, 0, w * 0.57, 16));
  c.fillStyle = PAL.water;
  c.fill(disc(-2, 2, w * 0.51, 12.5));
  c.fillStyle = PAL.waterL;
  c.fill(disc(-14 + sin(t * 2) * 3, -2, 15, 3.2));
  c.fill(disc(17, 6, 8, 2));
  if (used) {
    c.fillStyle = '#8f6a50';
    c.fill(disc(4, 3, w * 0.3, 7));
  }
  c.restore();
}
export function cone(c: C2, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  cut(c, path('M-15,0 L-17,-5 L17,-5 L15,0Z'), PAL.orange, PAL.goldD, 2);
  cut(c, path('M-11,-5 L-3,-36 Q0,-39 3,-36 L11,-5Z'), PAL.orange, '#c25418', 2);
  c.fillStyle = PAL.paperL;
  c.fill(path('M-8.3,-15 L-6,-24 L6,-24 L8.3,-15Z'));
  c.restore();
}
/** ハードル。back は奥の脚だけ */
export function hurdle(c: C2, x: number, y: number, tilt = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  for (const [ox, oy] of [[12, -22], [-12, 30]]) {
    cut(c, box(ox - 5, oy - 74, 10, 78, 3), PAL.stoneL, PAL.stoneD, 2.5);
    cut(c, box(ox - 20, oy, 36, 8, 4), PAL.stoneL, PAL.stoneD, 2.5);
  }
  const bar = path('M20,-98 L28,-78 L-6,-26 L-22,-46Z');
  cut(c, bar, PAL.paperL, PAL.paperD, 3);
  c.save();
  c.clip(bar);
  c.fillStyle = PAL.red;
  for (let i = 0; i < 4; i++) c.fill(path(`M${20 - i * 17},${-104 + i * 21} l12,10 l-6,9 l-14,-6Z`));
  c.restore();
  c.restore();
}
/** 首にかかったハードル */
function hurdleNeck(c: C2, x: number, y: number, rot: number, back: boolean): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (back) {
    cut(c, box(-40, -12, 80, 12, 3), PAL.stoneL, PAL.stoneD, 2.5);
  } else {
    for (const q of [-1, 1]) cut(c, box(q * 42 - 4, -14, 8, 52, 3), PAL.stoneL, PAL.stoneD, 2.5);
    const bar = box(-50, 6, 100, 17, 4);
    cut(c, bar, PAL.paperL, PAL.paperD, 3);
    c.save();
    c.clip(bar);
    c.fillStyle = PAL.red;
    for (let i = 0; i < 4; i++) c.fill(path(`M${-44 + i * 27},4 l14,0 l-7,22 l-14,0Z`));
    c.restore();
  }
  c.restore();
}
export function bun(c: C2, x: number, y: number, s: number, bite: boolean, rot = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  const p = bite
    ? path('M-20,3 C-22,-13 -9,-18 1,-17 C3,-13 8,-13 9,-9 C14,-10 15,-4 19,-3 C22,2 20,9 14,10 L-13,10 C-18,10 -20,7 -20,3Z')
    : path('M-20,3 C-22,-13 -9,-18 0,-18 C10,-18 22,-12 20,3 C20,8 17,10 13,10 L-13,10 C-18,10 -20,7 -20,3Z');
  cut(c, p, '#e79a45', '#b96426', 2.5);
  c.fillStyle = '#ffd28a';
  c.fill(path('M-14,-3 C-13,-11 -6,-13 0,-13 C-5,-11 -10,-7 -14,-3Z'));
  c.fillStyle = PAL.ink;
  for (const q of [-4, 2, -1]) c.fill(disc(q, -11 + Math.abs(q), 1.2));
  c.restore();
}
export function breadRack(c: C2, x: number, y: number, left: number, t: number): void {
  for (const q of [-1, 1]) cut(c, box(x + q * 96 - 5, y - 250, 10, 262, 4), PAL.woodL, PAL.woodD, 2.5);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - 96, y - 240);
  c.quadraticCurveTo(x, y - 218, x + 96, y - 240);
  c.stroke();
  const sw = sin(t * 2.4) * 0.12;
  [-37, 37].forEach((q, i) => {
    if (left & (1 << i)) return;
    c.save();
    c.translate(x + q, y - 226);
    c.rotate(sw);
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 26);
    c.stroke();
    bun(c, 0, 42, 1.05, false);
    c.restore();
  });
}
export function stopSign(c: C2, x: number, y: number, s: number, rot = 0): void {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  const p = path('M-44,-34 L44,-34 L0,42Z');
  c.lineJoin = 'round';
  c.lineWidth = 16;
  c.strokeStyle = PAL.paperL;
  c.stroke(p);
  c.lineWidth = 9;
  c.strokeStyle = PAL.red;
  c.stroke(p);
  c.fillStyle = PAL.red;
  c.fill(p);
  text(c, '止まれ', 0, -15, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  c.restore();
}
/** 猪。左向き。(x,y) は足もとの真ん中 */
export function boar(c: C2, x: number, y: number, s: number, t: number, happy = false): void {
  c.save();
  const g = t * 17;
  c.translate(x, y - Math.abs(sin(g)) * 12 * s);
  c.scale(s, s);
  c.rotate(sin(g) * 0.05);
  const fur = '#7b4a38';
  const dk = '#4d2b2b';
  const leg = (lx: number, ph: number, col: string): void => {
    const a = sin(g + ph) * 0.9;
    const ex = lx - sin(a) * 40;
    const ey = -42 + cos(a) * 38;
    tube(c, lx, -46, lx + 6, -24, ex, ey, 27, PAL.paperL);
    tube(c, lx, -46, lx + 6, -24, ex, ey, 21, col);
    c.fillStyle = PAL.ink;
    c.fill(disc(ex - 2, ey + 6, 11, 7));
  };
  leg(-38, 2.6, dk);
  leg(62, 0.4, dk);
  const body = path(
    'M-106,-52 C-120,-58 -120,-78 -106,-84 C-94,-94 -86,-104 -76,-116 L-70,-138 L-58,-122 L-46,-148 L-34,-130 L-18,-156 L-6,-136 L14,-158 L24,-136 L46,-150 L52,-128 L74,-134 L78,-112 C100,-100 106,-74 98,-54 C90,-32 60,-26 20,-26 C-20,-24 -56,-24 -76,-34 C-88,-40 -96,-46 -106,-52Z',
  );
  cut(c, body, fur, dk, 4, 5, 8);
  // しっぽ
  tube(c, 98, -84, 122, -94, 116, -110, 9, PAL.paperL);
  tube(c, 98, -84, 122, -94, 116, -110, 5, dk);
  // たてがみ
  c.fillStyle = '#35202a';
  c.fill(path('M-72,-116 L-70,-138 L-58,-122 L-46,-148 L-34,-130 L-18,-156 L-6,-136 L14,-158 L24,-136 L46,-150 L52,-128 L74,-134 L76,-114 C40,-126 -30,-126 -72,-116Z'));
  // はちまき
  c.fillStyle = PAL.paperL;
  c.fill(path('M-84,-112 C-70,-104 -52,-102 -34,-108 L-33,-97 C-52,-91 -72,-93 -88,-103Z'));
  c.fillStyle = PAL.red;
  c.fill(disc(-62, -102, 5));
  // 耳
  cut(c, path('M-36,-112 L-22,-138 L-10,-108Z'), fur, dk, 0);
  // 鼻と牙
  cut(c, disc(-108, -68, 11, 17, -0.2), '#f0a08c', '#c06a62', 2.5);
  c.fillStyle = PAL.ink;
  c.fill(disc(-112, -73, 2.6, 4.4));
  c.fill(disc(-111, -61, 2.6, 4.4));
  cut(c, path('M-88,-46 C-104,-44 -112,-56 -110,-72 C-104,-60 -96,-58 -82,-60Z'), PAL.paperL, PAL.paperD, 1.5, 1.5, 2);
  // 目
  c.fillStyle = PAL.paperL;
  c.fill(disc(-70, -82, 11, 12));
  c.fillStyle = PAL.ink;
  c.fill(disc(-74, -80, 5, 6));
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.strokeStyle = '#35202a';
  c.beginPath();
  if (happy) c.arc(-70, -88, 14, Math.PI * 1.15, Math.PI * 1.9);
  else {
    c.moveTo(-88, -88);
    c.lineTo(-56, -97);
  }
  c.stroke();
  leg(-54, 0, fur);
  leg(48, 3, fur);
  // 鼻息
  c.fillStyle = fade(PAL.paperL, 0.8);
  const u = (t * 3) % 1;
  c.globalAlpha *= 1 - u;
  c.fill(disc(-126 - u * 30, -66 - u * 12, 7 + u * 9));
  c.fill(disc(-124 - u * 22, -52 + u * 4, 5 + u * 7));
  c.restore();
}
export function gate(c: C2, x: number, y: number, tape: number, k: number, front: boolean): void {
  if (!front) {
    cut(c, box(x + 22, y - 262, 14, 250, 4), PAL.red, PAL.redD, 3);
    return;
  }
  cut(c, box(x - 40, y - 210, 15, 262, 4), PAL.red, PAL.redD, 3);
  const b = path(`M${x - 62},${y - 236} L${x + 56},${y - 292} L${x + 56},${y - 244} L${x - 62},${y - 186}Z`);
  cut(c, b, PAL.paperL, PAL.paperD, 4);
  c.save();
  c.translate(x - 3, y - 239);
  c.transform(1, -0.47, 0, 1, 0, 0);
  text(c, 'ゴール', 0, 0, { size: 33, font: 'head', align: 'center', base: 'middle', color: PAL.red, max: 104 });
  c.restore();
  if (tape) {
    // 切れたテープが舞う
    for (const q of [-1, 1]) {
      const w = clamp(k / 30, 0, 1);
      tube(c, x + (q > 0 ? 28 : -32), y - 78 + (q < 0 ? 20 : 0), x + 60 + q * 20, y - 110 + w * 40, x + 100 + sin(k * 0.2 + q) * 16, y - 70 + w * 66 + q * 8, 9, PAL.paperL);
    }
  }
}
export function tapeLine(c: C2, x: number, y: number, pull: number): void {
  c.lineCap = 'butt';
  for (const [w, col] of [[14, PAL.red], [10, PAL.paperL]] as const) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(x + 28, y - 92);
    c.quadraticCurveTo(x + pull * 80, y - 74, x - 32, y - 58);
    c.stroke();
  }
}

// ---- 2人 ----
export const PANTS = ['#2f4f92', PAL.zureD];
export const PANTSD = ['#1f3668', '#084f60'];
const SC = 2.55;
const LEG = 40;
export interface Duo {
  s: S3;
  p: S3;
  a: number;
}
/** 足1本。hx,hy=腰、fx,fy=足の裏 */
export function leg(c: C2, who: 0 | 1, hx: number, hy: number, fx: number, fy: number, air: boolean, pass: 0 | 1): void {
  const d = Math.hypot(fx - hx, fy - hy);
  const bend = Math.max(0, 58 - d) * 0.75;
  const mx = (hx + fx) / 2 + bend + (air ? 0 : 3);
  const my = (hy + fy) / 2 - bend * 0.3 - (air ? 10 : 0);
  const thin = clamp(1.12 - (d - 60) / 260, 0.62, 1);
  const w = 23 * thin;
  const rot = air ? -0.5 : 0;
  c.save();
  if (!pass) {
    tube(c, hx, hy, mx, my, fx - 3, fy - 13, w + 6, PAL.paperL);
    c.translate(fx, fy);
    c.rotate(rot);
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = PAL.paperL;
    c.stroke(path(who ? 'M-14,-13 L17,-13 L20,-6 L20,0 L-16,0 L-16,-6Z' : 'M-13,-15 C2,-17 20,-10 20,-3 C20,0 17,0 14,0 L-13,0Z'));
  } else {
    tube(c, hx, hy, mx, my, fx - 3, fy - 13, w, PANTSD[who]);
    tube(c, hx - 1.5, hy, mx - 1.5, my - 1, fx - 4.5, fy - 14, w - 6, PANTS[who]);
    c.translate(fx, fy);
    c.rotate(rot);
    if (who) {
      c.fillStyle = PAL.zure;
      c.fill(path('M-12,-9 C-12,-17 4,-18 12,-12 C17,-9 16,-6 14,-6 L-12,-6Z'));
      c.fillStyle = PAL.woodD;
      c.fill(path('M-16,-7 L20,-7 L20,-4 L12,-4 L12,1 L6,1 L6,-4 L-4,-4 L-4,1 L-10,1 L-10,-4 L-16,-4Z'));
      c.strokeStyle = PAL.red;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-3, -12);
      c.lineTo(8, -8);
      c.stroke();
    } else {
      c.fillStyle = PAL.paper;
      c.fill(path('M-13,-15 C2,-17 20,-10 20,-3 C20,0 17,0 14,0 L-13,0Z'));
      c.fillStyle = PAL.michi;
      c.fill(path('M-13,-3 L20,-3 L18,0.5 L-13,0.5Z'));
    }
  }
  c.restore();
}
function knot(c: C2, x0: number, y0: number, x1: number, y1: number, t: number): void {
  // 結んだひも。足が離れると、のびる
  tube(c, x0 - 7, y0, (x0 + x1) / 2, Math.max(y0, y1) + 5, x1 + 7, y1, 13, PAL.paperL);
  tube(c, x0 - 7, y0, (x0 + x1) / 2, Math.max(y0, y1) + 5, x1 + 7, y1, 9, PAL.red);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2 + 2;
  for (const q of [-1, 1]) {
    c.save();
    c.translate(mx, my);
    c.scale(q, 1);
    c.rotate(sin(t * 9) * 0.15);
    c.fillStyle = PAL.redD;
    c.fill(path('M0,0 L15,-9 Q19,-2 15,6Z'));
    c.fillStyle = PAL.redL;
    c.fill(path('M0,0 L13,-7 Q15,-3 13,1Z'));
    c.restore();
  }
}
function wears(v: View, neck: number, i: 0 | 1, back: boolean, t: number, sw: number): void {
  // 足もとが (0,0)。頭のてっぺんはだいたい -95
  const c = v.c;
  if (back) {
    for (let q = 0; q < 3; q++) if (neck & (1 << q)) hurdleNeck(c, 0, -40 - q * 7, sw + (q - 1) * 0.2 + (i ? 0.05 : -0.05), true);
    return;
  }
  for (let q = 0; q < 3; q++) if (neck & (1 << q)) hurdleNeck(c, 0, -38 - q * 7, sw + (q - 1) * 0.2 + (i ? 0.05 : -0.05), false);
  if (neck & 16) stopSign(c, 2, -24, 0.52, sw * 2);
  if (neck & 8) bun(c, 20, -34, 0.86, true, 0.15 + sin(t * 14) * 0.08);
  if (neck & 32) cone(c, i ? -2 : 0, i ? -96 : -84, 1.05);
}
export function duo(v: View, s: S3, p: S3): void {
  const c = v.c;
  const a = v.a;
  const t = v.time;
  const sx = lerp(p.sx, s.sx, a) * M;
  const g = gy(sx / M);
  const k = s.k + a;
  if (s.st === 'drag') {
    ride(v, s, sx, g);
    return;
  }
  if (s.st === 'fall' || s.st === 'down' || s.st === 'bump') {
    if (s.st !== 'fall' || k > 10) {
      heap(v, s, sx, g, k);
      return;
    }
  }
  const tilt = lerp(p.tilt, s.tilt, a);
  let up = 0;
  let sq = 0;
  if (s.st === 'hop') {
    const u = clamp(k / s.len, 0, 1);
    up = 4 * u * (1 - u) * (s.hop === 2 ? 104 : 122);
    sq = u < 0.5 ? 0.6 : -0.2;
  }
  const hopY = [0, 1].map((i) => {
    const u = (s.f + a - s.p[i].hopF) / 24;
    return s.st !== 'hop' && u > 0 && u < 1 ? 4 * u * (1 - u) * 46 : 0;
  });
  const uh = s.st === 'fall';
  const wob = (uh ? sin(k * 1.7) * 3 : 0) + (Math.abs(tilt) > 18 ? sin(t * 22) * 2.2 : 0);
  const ang = ((tilt * 1.15 + wob) * Math.PI) / 180;
  const moving = Math.min(1, Math.abs(s.x - s.sx) * 2);
  const bob = Math.abs(sin(s.sx * 2.6)) * 7 * moving;
  shade(c, sx, g + GY + 7, 86 - up * 0.2, 0.3);
  const feet = [0, 1].map((i) => {
    const q = s.p[i];
    return [0, 1].map((n) => {
      const f = lerp(p.p[i].ft[n], q.ft[n], a);
      const held = q.foot === n;
      const lift = held ? 16 + Math.min(22, (q.hold + a) * 1.5) : Math.min(16, Math.abs(q.to[n] - q.ft[n]) * 20);
      const home = (i ? 1 : -1) * (n ? 58 : 13);
      // 残した足は、置いていかれても腰から離れすぎない
      const dx = clamp(f * M - sx, -52, 132);
      return { x: sx + dx + home, y: gy((sx + dx) / M) + GY - lift - up - hopY[i] + (n ? 5 : 0), held };
    });
  });
  // 腰は、傾きといっしょに回る
  const hip = (i: number, n: number): [number, number] => {
    const lx = (i ? 1 : -1) * (n ? 46 : 20);
    const ly = -LEG - 20 - bob - up - hopY[i];
    return [sx + lx * cos(ang) - ly * sin(ang), g + GY + lx * sin(ang) + ly * cos(ang)];
  };
  const order: [0 | 1, 0 | 1][] = [[1, 1], [0, 1], [1, 0], [0, 0]];
  for (const pass of [0, 1] as const)
    for (const [i, n] of order) {
      const h = hip(i, n);
      leg(c, i, h[0], h[1], feet[i][n].x, feet[i][n].y, feet[i][n].held || up > 6 || hopY[i] > 4, pass);
    }
  knot(c, feet[0][0].x, feet[0][0].y - 20, feet[1][0].x, feet[1][0].y - 20, t);
  // からだ
  c.save();
  c.translate(sx, g + GY);
  c.rotate(ang);
  const body = (i: 0 | 1): void => {
    const q = s.p[i];
    const lead = s.st === 'end' ? 'cheer' : uh ? 'panic' : s.f - q.oopsF < 30 || Math.abs(tilt) > 17 ? 'panic' : s.st === 'hop' ? 'jump' : hopY[i] > 3 ? 'jump' : s.st === 'stop' ? 'brace' : 'idle';
    const mood = s.st === 'end' ? (s.tape ? 'happy' : 'dizzy') : uh ? 'scared' : s.st === 'stop' ? 'dizzy' : q.foot >= 0 && q.hold > 14 ? 'angry' : s.combo > 3 ? 'happy' : Math.abs(tilt) > 17 ? 'scared' : 'normal';
    c.save();
    c.translate((i ? 1 : -1) * 37, -LEG - bob - up - hopY[i] - (q.foot >= 0 ? 3 : 0));
    const sw = sin(t * 5 + i) * 0.05 + ang * 0.35;
    wears(v, q.neck, i, true, t, sw);
    c.save();
    c.beginPath();
    c.rect(-140, -260, 280, 246);
    c.clip();
    hero(v, i, 0, 0, { scale: SC, face: 1, act: lead, mood, vx: 0, squash: sq || (q.foot >= 0 ? 0.12 : -0.06 * moving), look: Math.abs(tilt) > 12 && !uh ? [i ? -1 : 1, 0] : [0.7, 0.1] });
    c.restore();
    // 腰の切れ目をかくす、ズボンの上
    c.fillStyle = PANTSD[i];
    c.fill(disc(0, -14, 26, 9));
    c.fillStyle = PANTS[i];
    c.fill(disc(-1.5, -15.5, 24, 7.5));
    wears(v, q.neck, i, false, t, sw);
    c.restore();
  };
  // 肩を組む腕(奥)
  const sy = -LEG - 52 - bob - up;
  if (s.st !== 'end') {
    tube(c, -30, sy + 6 - hopY[0], 6, sy - 28, 46, sy - 8 - hopY[1], 17, PAL.paperL);
    tube(c, -30, sy + 6 - hopY[0], 6, sy - 28, 46, sy - 8 - hopY[1], 11, PAL.michiD);
  }
  body(1);
  body(0);
  if (s.st !== 'end' && s.st !== 'hop') {
    // 肩に置いた手(手前)
    for (const [hx, hy, col, d] of [[-60, sy + 4 - hopY[0], PAL.zure, PAL.zureD], [62, sy + 4 - hopY[1], PAL.michi, PAL.michiD]] as const) cut(c, disc(hx, hy, 9.5, 8), col, d, 2.5, 1.5, 2);
  }
  c.restore();
  if (s.st === 'stop') for (const i of [-1, 1]) drawShape(c, 'sweat', PAL.waterL, sx + i * 82, g + GY - 140 + sin(t * 9 + i) * 5, 1.5, i * 0.4);
}
/** 折り重なって倒れた2人。下はのびて、上はさかさまで足をばたつかせる */
function heap(v: View, s: S3, sx: number, g: number, k: number): void {
  const c = v.c;
  const t = v.time;
  const q = s.tilt < 0 ? -1 : 1;
  const low: 0 | 1 = q < 0 ? 0 : 1;
  const hi = (1 - low) as 0 | 1;
  const fresh = s.st === 'fall';
  const u = fresh ? clamp((k - 10) / 10, 0, 1) : 1;
  const bounce = fresh && k > 20 ? Math.abs(sin((k - 20) * 0.19)) * Math.max(0, 1 - (k - 20) / 40) * 30 : 0;
  const bump = s.st === 'bump' && k < 40 ? Math.abs(sin((k / 40) * Math.PI)) * 40 : 0;
  const tryUp = s.p.map((p) => (s.st === 'down' && p.aF >= 0 ? smooth(clamp((s.f - p.aF) / 7, 0, 1)) : 0));
  const y = g + GY + 8;
  shade(c, sx + q * 26, y + 4, 112, 0.32);
  const flat = 1 - 0.3 * Math.max(0, 1 - Math.abs(k - 21) / 7) * (fresh ? 1 : 0);
  const S = SC * 1.14;
  const wag = sin(t * (fresh ? 15 : 8));
  const legs = (i: 0 | 1, pts: number[][]): void => {
    for (const pass of [0, 1] as const) for (const [hx, hy, fx, fy] of pts) leg(c, i, hx, hy, fx, fy, true, pass);
  };
  const put = (i: 0 | 1, x: number, yy: number, rot: number, face: number): void => {
    c.save();
    c.translate(x, yy);
    c.scale(1 / flat, flat);
    c.rotate(rot);
    c.translate(0, 50);
    wears(v, s.p[i].neck, i, true, t, 0.2 * q);
    c.save();
    c.beginPath();
    c.rect(-160, -280, 320, 266);
    c.clip();
    hero(v, i, 0, 0, { scale: S, face: face as 1 | -1, act: fresh && k < 72 ? 'dead' : tryUp[i] > 0 ? 'brace' : 'panic', mood: tryUp[i] > 0 ? 'angry' : 'dizzy' });
    c.restore();
    c.fillStyle = PANTSD[i];
    c.fill(disc(0, -14, 29, 10));
    c.fillStyle = PANTS[i];
    c.fill(disc(-1.5, -15.5, 27, 8.5));
    wears(v, s.p[i].neck, i, false, t, 0.2 * q);
    c.restore();
  };
  // 下じきの人は、顔から地面に。もう1人は、その背中の上でさかさま
  const lx = sx + q * lerp(24, 56, u);
  const ly = y - lerp(84, 34, u) - tryUp[low] * 12;
  const hx = sx + q * lerp(-24, 10, u);
  const hy = y - lerp(96, 112, u) - bounce - bump - tryUp[hi] * 14;
  const lf = [lx - q * 118, y - 6 - tryUp[low] * 8];
  const hf = [hx - q * 62 + wag * 9, hy - 62 - wag * 10];
  legs(low, [[lx - q * 34, ly + 6, lx - q * 104, y - 30 + wag * 5], [lx - q * 34, ly + 10, lf[0], lf[1]]]);
  put(low, lx, ly, q * lerp(0.7, 1.6, u) - tryUp[low] * q * 0.35 + sin(t * 3) * 0.02, q);
  legs(hi, [[hx - q * 6, hy - 38, hx + q * 34 - wag * 8, hy - 92 + wag * 12], [hx - q * 14, hy - 34, hf[0], hf[1]]]);
  put(hi, hx, hy, q * lerp(0.4, 2.75, u) - tryUp[hi] * q * 0.8 + wag * 0.03, -q);
  // 結んだひもで、足がつながったまま
  tube(c, lf[0] + q * 14, lf[1] - 12, lf[0] - q * 34, (lf[1] + hf[1]) / 2, hf[0], hf[1] + 14, 13, PAL.paperL);
  tube(c, lf[0] + q * 14, lf[1] - 12, lf[0] - q * 34, (lf[1] + hf[1]) / 2, hf[0], hf[1] + 14, 9, PAL.red);
  if (!fresh || k > 24)
    for (let i = 0; i < 5; i++) {
      const w = t * 4 + (i * TAU) / 5;
      drawShape(c, 'star', i & 1 ? PAL.gold : PAL.goldL, lx + q * 62 + cos(w) * 46, y - 92 + sin(w) * 12, 1.5 + sin(w) * 0.4, w);
    }
}
/** 猪に乗せられて、引きずられる */
function ride(v: View, s: S3, sx: number, g: number): void {
  const c = v.c;
  const t = v.time;
  const x = sx + 20;
  const y = g + GY + 42;
  shade(c, x, y + 4, 150, 0.35);
  const hop = Math.abs(sin(t * 17)) * 16;
  for (const i of [1, 0] as const) {
    c.save();
    c.translate(x + (i ? 56 : -36), y - 196 - hop - (i ? 0 : 8));
    c.rotate((i ? 0.3 : -0.35) + sin(t * 23 + i * 2) * 0.14);
    wears(v, s.p[i].neck, i, true, t, 0.3);
    hero(v, i, 0, 0, { scale: SC, face: i ? 1 : -1, act: 'panic', mood: 'scared' });
    wears(v, s.p[i].neck, i, false, t, 0.3);
    c.restore();
  }
  boar(c, x, y, 1.45, t, true);
}

// ---- 頭の上の水準器 ----
export function level(c: C2, x: number, y: number, tilt: number, t: number): void {
  const k = clamp(tilt / K.over, -1, 1);
  const hot = Math.abs(k) > 0.62;
  c.save();
  c.translate(x + (hot ? sin(t * 40) * 1.6 : 0), y);
  cut(c, box(-84, -15, 168, 30, 15), PAL.leafD, '#1d4a2b', 3.5);
  c.fillStyle = hot ? PAL.redL : PAL.leafL;
  c.fill(box(-76, -9, 152, 18, 9));
  c.fillStyle = fade(PAL.red, 0.85);
  c.fill(path('M-67,-9 L-52,-9 L-52,9 L-67,9 A9,9 0 0 1 -76,0 A9,9 0 0 1 -67,-9Z'));
  c.fill(path('M67,-9 L52,-9 L52,9 L67,9 A9,9 0 0 0 76,0 A9,9 0 0 0 67,-9Z'));
  c.fillStyle = PAL.leafD;
  c.fillRect(-15, -9, 2.5, 18);
  c.fillRect(13, -9, 2.5, 18);
  c.fillStyle = PAL.paperL;
  c.fill(disc(k * 64, 0, 12, 8));
  c.fillStyle = hot ? PAL.red : PAL.leaf;
  c.fill(disc(k * 64, 0, 8, 5));
  c.restore();
}
/** 上の、コースの帯 */
export function course(v: View, s: S3): void {
  const c = v.c;
  const x0 = 292;
  const w = 610;
  const at = (m: number): number => x0 + (w * m) / K.goal;
  c.fillStyle = fade(PAL.ink, 0.72);
  c.fill(box(x0 - 22, 18, w + 52, 44, 22));
  c.lineCap = 'round';
  c.lineWidth = 7;
  c.strokeStyle = fade(PAL.paper, 0.3);
  c.beginPath();
  c.moveTo(at(0), 46);
  c.lineTo(at(K.goal), 46);
  c.stroke();
  c.strokeStyle = PAL.gold;
  c.beginPath();
  c.moveTo(at(0), 46);
  c.lineTo(at(Math.min(K.goal, s.sx)), 46);
  c.stroke();
  c.strokeStyle = PAL.orange;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(at(90), 36);
  c.lineTo(at(110), 42);
  c.stroke();
  for (const m of K.pud) {
    c.fillStyle = PAL.waterL;
    c.fill(disc(at(m), 40, 5, 3));
  }
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 2.5;
  for (const m of K.hur) c.stroke(path(`M${at(m) - 4},42 V31 H${at(m) + 4} V42`));
  bun(c, at(K.bread), 35, 0.4, false);
  c.save();
  c.translate(at(K.boar), 43);
  c.scale(0.13, 0.13);
  c.fillStyle = PAL.redL;
  c.fill(path('M-106,-52 C-120,-58 -120,-78 -106,-84 C-94,-94 -86,-104 -76,-116 L0,-150 L78,-112 C100,-100 106,-74 98,-54 L80,0 L50,0 L46,-26 L-40,-26 L-44,0 L-70,0 L-74,-34Z'));
  c.restore();
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(at(K.goal), 48);
  c.lineTo(at(K.goal), 24);
  c.stroke();
  c.fillStyle = PAL.red;
  c.fill(path(`M${at(K.goal)},24 l16,6 l-16,7Z`));
  const hx = at(clamp(s.sx, 0, K.goal));
  for (const i of [0, 1] as const) {
    c.fillStyle = PAL.paperL;
    c.fill(disc(hx + (i ? 6 : -6), 44, 9.5));
    c.fillStyle = i ? PAL.zure : PAL.michi;
    c.fill(disc(hx + (i ? 6 : -6), 44, 7.5));
  }
}
/** 着地する所の足あと。伸ばすほど前へ動く */
export function marks(v: View, s: S3, sx: number): void {
  const c = v.c;
  if (s.st !== 'go') return;
  for (const i of [0, 1] as const) {
    const p = s.p[i];
    if (p.foot < 0) continue;
    const d = strideOf(p.hold + v.a);
    const x = sx + d * M + (i ? 1 : -1) * (p.foot ? 58 : 13);
    const y = gy(x / M) + GY + (p.foot ? 5 : 0);
    const full = p.hold >= K.maxHold;
    c.fillStyle = fade(i ? PAL.zureL : PAL.michiL, 0.85);
    c.fill(disc(x + 4, y + 2, 23, 7));
    c.lineWidth = 3;
    c.strokeStyle = full ? PAL.goldL : PAL.paperL;
    c.stroke(disc(x + 4, y + 2, 23, 7));
  }
}
export function icon3(c: C2, r: number, t: number): void {
  const k = r / 50;
  c.save();
  c.scale(k, k);
  const w = sin(t * 5);
  c.translate(0, 4);
  for (const pass of [0, 1] as const) {
    leg(c, 0, -20, 0, -34 - w * 6, 34, false, pass);
    leg(c, 1, 20, 0, 34 + w * 6, 34, false, pass);
    leg(c, 1, 9, 0, 9 + w * 9, 30, false, pass);
    leg(c, 0, -9, 0, -8 + w * 9, 30, false, pass);
  }
  knot(c, -8 + w * 9, 13, 9 + w * 9, 13, t);
  c.restore();
}
