// 縁日「ふたり射的」の屋台の絵。動かない所(奥の壁・棚・柱・台)は焼いておく。
import { PAL, bake, fade, hash, mix, pattern, whenLost } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import type { View } from '../../core/types.ts';
import { chochin, cut, glow, maku } from '../matsuri.ts';
import type { C2D } from '../matsuri.ts';
import { EDGE, SHELF } from './core.ts';

const PI2 = Math.PI * 2;
const L = EDGE[0] - 22;
const R = EDGE[1] + 22;
export const COUNTER = 408;
/** 棚の前だれの色。30秒ごとに替わる */
const CLOTH: [string, string, string][] = [
  [PAL.red, PAL.redD, PAL.gold],
  [PAL.zure, PAL.zureD, PAL.paperL],
  [PAL.purple, PAL.purpleD, PAL.goldL],
];
const cache = new Map<string, HTMLCanvasElement>();
whenLost(() => cache.clear());
function sheet(c: C2D, key: string, px: number, draw: (c: C2D) => void, x = 0, y = 0, w = VIEW_W, h = VIEW_H): void {
  const k = `${key}/${px}`;
  let b = cache.get(k);
  if (!b) {
    b = bake(w, h, px, (z) => {
      z.translate(-x, -y);
      draw(z);
    });
    cache.set(k, b);
  }
  c.drawImage(b, x, y, w, h);
}

function wall(c: C2D): void {
  // 奥の布。まんなかが明るい
  c.fillStyle = '#3a2247';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.fillStyle = pattern(c, 'asanoha', fade('#8a5a8c', 0.32), 1.1);
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  const g = c.createRadialGradient(480, 210, 40, 480, 230, 470);
  g.addColorStop(0, fade('#c9704e', 0.62));
  g.addColorStop(0.6, fade('#8a3d55', 0.36));
  g.addColorStop(1, fade('#241533', 0.75));
  c.fillStyle = g;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  // 柱の外の板壁
  for (const [x0, x1] of [[0, L], [R, VIEW_W]]) {
    c.fillStyle = PAL.woodX;
    c.fillRect(x0, 0, x1 - x0, 430);
    for (let i = 0; i < 6; i++) {
      const x = x0 + (i * (x1 - x0)) / 5;
      c.fillStyle = i & 1 ? '#5a3329' : '#50302a';
      c.fillRect(x - 13, 0, 24, 430);
    }
    c.fillStyle = fade(PAL.ink, 0.3);
    c.fillRect(x0 ? x0 : x1 - 26, 0, 26, 430);
  }
}
/** 壁に掛けたお面とのぼり */
function trims(c: C2D): void {
  // 左: ひょっとこ風の面、右: 鬼の面と風車
  const string = (x: number, y0: number, y1: number): void => {
    c.strokeStyle = fade(PAL.paperD, 0.7);
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y1);
    c.stroke();
  };
  string(60, 80, 116);
  cut(c, (k) => (k.moveTo(60, 112), k.bezierCurveTo(88, 112, 92, 140, 84, 160), k.bezierCurveTo(76, 178, 44, 178, 36, 160), k.bezierCurveTo(28, 140, 32, 112, 60, 112)), PAL.rice, { edge: 3, dark: PAL.riceD, k: 5 });
  for (const q of [-1, 1]) {
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.ellipse(60 + q * 12, 139, 5, 3.4, q * 0.25, 0, PI2);
    c.fill();
    c.fillStyle = fade(PAL.redL, 0.7);
    c.beginPath();
    c.ellipse(60 + q * 17, 152, 5, 4, 0, 0, PI2);
    c.fill();
  }
  c.fillStyle = PAL.red;
  c.beginPath();
  c.ellipse(65, 161, 5, 4, 0, 0, PI2);
  c.fill();
  c.strokeStyle = PAL.red;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(60, 124, 3, 0, PI2);
  c.stroke();
  string(900, 80, 104);
  cut(c, (k) => (k.moveTo(876, 118), k.lineTo(872, 94), k.lineTo(888, 108), k.lineTo(912, 108), k.lineTo(928, 94), k.lineTo(924, 118), k.bezierCurveTo(936, 140, 922, 172, 900, 172), k.bezierCurveTo(878, 172, 864, 140, 876, 118)), PAL.indigo, { edge: 3, dark: PAL.indigoD, light: PAL.indigoL, k: 5, kl: 2.5 });
  for (const q of [-1, 1]) {
    c.fillStyle = PAL.gold;
    c.beginPath();
    c.ellipse(900 + q * 11, 134, 6, 4.4, q * 0.35, 0, PI2);
    c.fill();
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(900 + q * 10, 134, 2, 0, PI2);
    c.fill();
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.moveTo(900 + q * 11, 152);
    c.lineTo(900 + q * 5, 152);
    c.lineTo(900 + q * 8, 162);
    c.fill();
  }
  // のぼり
  for (const [x, s, col, d] of [[60, '射的', PAL.red, PAL.redD], [900, '一発', PAL.zure, PAL.zureD]] as const) {
    cut(c, (k) => k.rect(x - 27, 200, 54, 156), col, { edge: 3, dark: d, k: 6 });
    c.fillStyle = pattern(c, 'seigaiha', fade(PAL.paperL, 0.14), 0.7);
    c.fillRect(x - 27, 200, 54, 156);
    c.fillStyle = PAL.woodL;
    c.fillRect(x - 33, 195, 66, 7);
    [...s].forEach((ch, i) => text(c, ch, x, 246 + i * 60, { size: 42, font: 'head', align: 'center', base: 'middle', color: PAL.paperL }));
  }
}
/** 棚板と前だれ。y は板の上の面 */
function shelf(c: C2D, y: number, kind: number, water: boolean): void {
  const [a, d, l] = CLOTH[kind];
  c.fillStyle = PAL.shadow;
  c.fillRect(L, y + 20, R - L, 16);
  if (water) {
    // 水路。奥の波は景品の後ろ、手前の波は別に描く
    c.fillStyle = PAL.waterD;
    c.fillRect(L, y - 4, R - L, 28);
    return;
  }
  c.fillStyle = PAL.strawL;
  c.fillRect(L, y - 2, R - L, 5);
  c.fillStyle = PAL.woodL;
  c.fillRect(L, y + 3, R - L, 5);
  c.fillStyle = a;
  c.beginPath();
  c.moveTo(L, y + 8);
  c.lineTo(R, y + 8);
  const n = 22;
  const w = (R - L) / n;
  for (let i = n; i > 0; i--) c.quadraticCurveTo(L + (i - 0.5) * w, y + 33, L + (i - 1) * w, y + 20);
  c.closePath();
  c.fill();
  c.strokeStyle = l;
  c.lineWidth = 1.8;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    c.moveTo(L + i * w, y + 17);
    c.quadraticCurveTo(L + (i + 0.5) * w, y + 27, L + (i + 1) * w, y + 17);
  }
  c.stroke();
  c.fillStyle = fade(d, 0.6);
  c.fillRect(L, y + 8, R - L, 3);
}
function posts(c: C2D): void {
  for (const x of [L, R]) {
    c.fillStyle = PAL.shadow;
    c.fillRect(x + (x === L ? 16 : -28), 70, 12, 345);
    cut(c, (k) => k.rect(x - 15, 60, 30, 360), PAL.wood, { edge: 3, dark: PAL.woodD, light: PAL.woodL, k: 9, kl: 4 });
    for (let i = 0; i < 9; i++) {
      c.fillStyle = fade(PAL.woodX, 0.28);
      c.fillRect(x - 9 + hash(i, x) * 12, 90 + i * 36, 2, 14 + hash(i, 2) * 14);
    }
    for (const y of [120, 330]) {
      c.fillStyle = PAL.gold;
      c.fillRect(x - 16, y, 32, 9);
      c.fillStyle = PAL.goldD;
      c.fillRect(x - 16, y + 6, 32, 3);
    }
  }
}
function counter(c: C2D): void {
  c.fillStyle = PAL.shadow;
  c.fillRect(0, COUNTER - 12, VIEW_W, 14);
  c.fillStyle = PAL.paperL;
  c.fillRect(0, COUNTER - 3, VIEW_W, 3);
  c.fillStyle = PAL.woodL;
  c.fillRect(0, COUNTER, VIEW_W, 26);
  c.fillStyle = PAL.strawL;
  c.fillRect(0, COUNTER, VIEW_W, 5);
  c.fillStyle = fade(PAL.woodD, 0.35);
  for (let i = 0; i < 34; i++) c.fillRect(hash(i, 1) * 940, COUNTER + 8 + hash(i, 2) * 15, 24 + hash(i, 3) * 70, 1.6);
  c.fillStyle = PAL.woodD;
  c.fillRect(0, COUNTER + 26, VIEW_W, 6);
  // 台の前の幕
  c.fillStyle = PAL.indigoD;
  c.fillRect(0, COUNTER + 32, VIEW_W, 110);
  c.fillStyle = pattern(c, 'seigaiha', fade(PAL.indigoL, 0.34), 1.1);
  c.fillRect(0, COUNTER + 32, VIEW_W, 110);
  const g = c.createLinearGradient(0, COUNTER + 32, 0, VIEW_H);
  g.addColorStop(0, fade(PAL.ink, 0.45));
  g.addColorStop(0.25, fade(PAL.ink, 0));
  g.addColorStop(1, fade(PAL.ink, 0.4));
  c.fillStyle = g;
  c.fillRect(0, COUNTER + 32, VIEW_W, 110);
  // 足もとの土
  c.fillStyle = '#6b4a4a';
  c.fillRect(0, 522, VIEW_W, 20);
  c.fillStyle = '#8a6456';
  c.fillRect(0, 522, VIEW_W, 3);
}

export function back(v: View, kind: number, rivers: readonly number[]): void {
  sheet(v.c, `b${kind}/${rivers.join('')}`, v.px, (c) => {
    wall(c);
    for (let j = 0; j < 3; j++) shelf(c, SHELF[j], kind, !!rivers[j]);
  });
}
/** おやじの前に重ねる棚板だけ */
export function boards(v: View, kind: number, rivers: readonly number[]): void {
  sheet(v.c, `s${kind}/${rivers.join('')}`, v.px, (c) => {
    for (let j = 0; j < 3; j++) shelf(c, SHELF[j], kind, !!rivers[j]);
  });
}
/** 水路の手前の波 */
export function waves(v: View, y: number, dir: number): void {
  const c = v.c;
  for (const [k, col, dy, amp] of [[0, PAL.water, 0, 5], [1, PAL.waterL, 7, 3.5]] as const) {
    const off = (((v.time * (k ? 26 : 18) * dir) % 44) + 44) % 44;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(L, y + 26);
    for (let x = L - 44 + off; x < R + 44; x += 22) {
      const q = Math.round((x - off - L) / 22) & 1 ? -amp : amp * 0.3;
      const px = Math.min(R, Math.max(L, x));
      c.lineTo(px, y + dy + (px === x ? 0 : 0));
      c.quadraticCurveTo(Math.min(R, Math.max(L, x + 11)), y + dy + q * 1.6, Math.min(R, Math.max(L, x + 22)), y + dy);
    }
    c.lineTo(R, y + 26);
    c.fill();
  }
  c.fillStyle = PAL.waterD;
  c.fillRect(L, y + 18, R - L, 8);
  c.fillStyle = PAL.paperL;
  c.fillRect(L, y + 25, R - L, 2);
}
/** 柱・台・壁の飾り。景品より手前 */
export function front(v: View): void {
  sheet(v.c, 'f', v.px, (c) => {
    c.save();
    c.beginPath();
    c.rect(0, 60, L, 360);
    c.rect(R, 60, VIEW_W - R, 360);
    c.clip();
    wall(c);
    trims(c);
    c.restore();
    posts(c);
    counter(c);
  });
}

const CH = ['大', '当', 'た', 'り', '!'];
/** 屋根。紅白幕と、続けて当てた数の提灯、店の札 */
export function roof(v: View, chain: number, say: string, hot: boolean, age: number): void {
  const c = v.c;
  c.fillStyle = PAL.shadow;
  c.fillRect(0, 76, VIEW_W, 14);
  maku(c, 0, 72, v.time);
  c.fillStyle = PAL.woodD;
  c.fillRect(0, 0, VIEW_W, 9);
  c.fillStyle = PAL.gold;
  c.fillRect(0, 9, VIEW_W, 2);
  for (let i = 0; i < 5; i++) {
    const on = chain > i ? 1 : 0;
    const full = chain >= 5;
    const y = 35 + Math.sin(v.time * 2 + i) * 1.2 - (full ? Math.abs(Math.sin(v.time * 7 + i * 0.7)) * 4 : 0);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(352 + i * 64, 9);
    c.lineTo(352 + i * 64, y - 18);
    c.stroke();
    chochin(c, 352 + i * 64, y, 19, on, CH[i], (s, x, yy, size, col) => text(c, s, x, yy, { size, font: 'head', align: 'center', base: 'middle', color: col }));
  }
  // 札。替わった直後だけ少し弾む
  const z = 1 + 0.12 * Math.max(0, 1 - age / 14);
  c.save();
  c.translate(480, 77);
  c.scale(z, z);
  cut(c, (k) => k.roundRect(-172, -13, 344, 26, 6), hot ? PAL.red : PAL.strawL, { edge: 2.5, dark: hot ? PAL.redD : PAL.straw, k: 4, drop: 3 });
  text(c, say, 0, 1, { size: 15.5, font: 'head', align: 'center', base: 'middle', color: hot ? PAL.paperL : PAL.woodX, max: 326 });
  c.restore();
}
/** 裸電球のあかり */
export function lamps(v: View): void {
  const c = v.c;
  for (const x of [250, 710]) {
    const y = 100 + Math.sin(v.time * 1.3 + x) * 1.5;
    glow(c, x, y, 120, PAL.glow, 0.26 + Math.sin(v.time * 9 + x) * 0.012);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, 72);
    c.lineTo(x, y - 8);
    c.stroke();
    c.fillStyle = PAL.ink;
    c.fillRect(x - 4, y - 11, 8, 6);
    c.fillStyle = mix(PAL.goldL, PAL.white, 0.5);
    c.beginPath();
    c.arc(x, y, 7, 0, PI2);
    c.fill();
  }
}
