// 羽根つきの舞台。正月の夕暮れの庭先を、1枚に焼いておく。
import { PAL, bake, fade, hash, mix, pattern, whenLost } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import type { View } from '../../core/types.ts';
import { chochin, cut, glow } from '../matsuri.ts';
import { FLOOR, MID } from './core.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
let yard: HTMLCanvasElement | null = null;
let yardPx = 0;
whenLost(() => (yard = null));

const poly = (...p: number[]) => (c: C2D): void => {
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]);
  c.closePath();
};
/** 絵巻の霞。丸い端の横帯を重ねる */
function haze(c: C2D, x: number, y: number, w: number, col: string): void {
  cut(c, (k) => {
    k.roundRect(x, y, w, 20, 10);
    k.roundRect(x + w * 0.18, y - 15, w * 0.55, 20, 10);
    k.roundRect(x + w * 0.34, y + 15, w * 0.52, 18, 9);
  }, col, { edge: 0 });
}
function sky(c: C2D): void {
  const band = ['#28245a', '#3a2c6b', '#573679', '#7d437f', '#a8557c', '#d0716f', '#eb9a68'];
  band.forEach((q, i) => {
    c.fillStyle = q;
    c.beginPath();
    const y = i * 46 - 10;
    c.moveTo(0, 540);
    c.lineTo(0, y);
    for (let x = 0; x <= 960; x += 120) c.quadraticCurveTo(x + 60, y + (i ? (x % 240 ? 16 : -13) : 0), x + 120, y);
    c.lineTo(1080, 540);
    c.fill();
  });
  glow(c, 330, 118, 150, PAL.glow, 0.42);
  cut(c, (k) => k.arc(330, 118, 45, 0, TAU), '#ffeec0', { edge: 3, dark: '#f8d68c', k: 9 });
  c.fillStyle = fade('#e9b96a', 0.5);
  for (const [x, y, r] of [[316, 108, 9], [342, 128, 12], [326, 137, 5]]) c.beginPath(), c.arc(x, y, r, 0, TAU), c.fill();
  for (let i = 0; i < 26; i++) {
    const x = 180 + hash(i, 1) * 620;
    const y = 12 + hash(i, 2) * 96;
    c.fillStyle = fade(PAL.paperL, 0.35 + hash(i, 3) * 0.5);
    c.beginPath();
    c.arc(x, y, 0.8 + hash(i, 4) * 1.1, 0, TAU);
    c.fill();
  }
  haze(c, 372, 150, 200, fade('#ffd9a0', 0.24));
  haze(c, 560, 84, 190, fade('#ffcfb0', 0.18));
  haze(c, 168, 196, 170, fade('#ffd9a0', 0.2));
  // 山
  cut(c, poly(380, 330, 560, 206, 588, 200, 612, 203, 800, 330), '#5a3d7c', { edge: 3, dark: '#452f68', k: -14, rim: fade(PAL.paperL, 0.85) });
  cut(c, (k) => {
    k.moveTo(520, 234);
    k.lineTo(560, 206);
    k.lineTo(588, 200);
    k.lineTo(612, 203);
    k.lineTo(655, 233);
    k.lineTo(636, 229);
    k.lineTo(622, 244);
    k.lineTo(602, 226);
    k.lineTo(584, 248);
    k.lineTo(566, 228);
    k.lineTo(546, 242);
    k.closePath();
  }, PAL.paperL, { edge: 0, dark: '#d9c3dc', k: 9 });
  c.fillStyle = '#4b3570';
  c.beginPath();
  c.moveTo(130, 340);
  for (let x = 130; x <= 830; x += 50) c.quadraticCurveTo(x + 25, 268 + hash(x, 7) * 34, x + 50, 292 + hash(x, 8) * 12);
  c.lineTo(840, 340);
  c.fill();
}
/** 松。枝の段を、丸い葉のかたまりで重ねる */
function pine(c: C2D): void {
  c.strokeStyle = PAL.paperL;
  c.lineCap = c.lineJoin = 'round';
  const trunk = (w: number, col: string): void => {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(214, 400);
    c.bezierCurveTo(236, 340, 196, 318, 226, 262);
    c.bezierCurveTo(238, 240, 262, 236, 274, 214);
    c.moveTo(220, 292);
    c.quadraticCurveTo(262, 292, 296, 274);
    c.stroke();
  };
  trunk(22, PAL.paperL);
  trunk(16, PAL.woodX);
  c.translate(-2.5, -1);
  trunk(6, PAL.woodD);
  c.translate(2.5, 1);
  for (const [x, y, w] of [[300, 268, 54], [212, 262, 50], [272, 226, 60], [250, 196, 40]]) {
    cut(c, (k) => {
      for (let i = -2; i <= 2; i++) k.moveTo(x + i * w * 0.36 + w * 0.3, y), k.ellipse(x + i * w * 0.36, y - (2 - Math.abs(i)) * w * 0.1, w * 0.3, w * 0.23, 0, 0, TAU);
    }, PAL.pine, { edge: 2.4, dark: '#123b36', light: '#3f8a63', k: 7, kl: 3 });
    c.strokeStyle = fade('#8fd08a', 0.6);
    c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i < 13; i++) {
      const a = x - w * 0.8 + (i / 12) * w * 1.6;
      const b = y - 3 - (1 - Math.abs(i - 6) / 6) * w * 0.14;
      for (const d of [-3, 0, 3]) c.moveTo(a, b), c.lineTo(a + d, b - 6 + Math.abs(d) * 0.5);
    }
    c.stroke();
  }
}
/** 紅梅 */
function plum(c: C2D): void {
  const wood = (w: number, col: string): void => {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(752, 400);
    c.lineTo(740, 330);
    c.lineTo(756, 282);
    c.lineTo(728, 238);
    c.lineTo(736, 196);
    c.moveTo(754, 286);
    c.lineTo(778, 240);
    c.lineTo(772, 206);
    c.moveTo(732, 246);
    c.lineTo(694, 226);
    c.lineTo(668, 234);
    c.moveTo(742, 320);
    c.lineTo(704, 296);
    c.lineTo(680, 300);
    c.stroke();
  };
  wood(14, PAL.paperL);
  wood(8.5, '#3a2029');
  c.translate(-1.5, -1);
  wood(2.4, '#7a4a46');
  c.translate(1.5, 1);
  const at = [[668, 234], [684, 226], [702, 232], [712, 220], [726, 232], [736, 196], [728, 208], [745, 214], [772, 206], [782, 218], [776, 240], [764, 254], [680, 300], [694, 292], [708, 302], [722, 306], [752, 268], [740, 254], [790, 236], [660, 226]];
  at.forEach(([x, y], i) => {
    const r = 5.4 + hash(i, 3) * 3;
    const a0 = hash(i, 5) * 6;
    const col = i % 3 ? '#e2405e' : '#ff8fa6';
    cut(c, (k) => {
      for (let j = 0; j < 5; j++) {
        const a = a0 + (j / 5) * TAU;
        k.moveTo(x + Math.cos(a) * r * 0.62 + r * 0.5, y + Math.sin(a) * r * 0.62);
        k.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, 0, TAU);
      }
    }, col, { edge: 1.5, dark: mix(col, PAL.redD, 0.45), k: 3 });
    c.fillStyle = PAL.goldL;
    c.beginPath();
    c.arc(x, y, r * 0.24, 0, TAU);
    c.fill();
  });
}
/** 筋塀と、瓦 */
function wall(c: C2D): void {
  cut(c, poly(120, 318, 840, 318, 840, 412, 120, 412), '#7a6a9c', { edge: 2.5, dark: '#5d4f84', k: -7 });
  c.fillStyle = fade(PAL.paperL, 0.5);
  for (let i = 0; i < 4; i++) c.fillRect(120, 334 + i * 15, 720, 2.4);
  c.fillStyle = '#463a66';
  c.fillRect(120, 392, 720, 20);
  for (let i = 0; i < 34; i++) {
    c.fillStyle = hash(i, 4) < 0.5 ? '#5b4c7c' : '#6b5b8c';
    c.beginPath();
    c.roundRect(122 + i * 21.4, 394 + (i % 2) * 2, 19, 15, 4);
    c.fill();
  }
  cut(c, poly(112, 320, 126, 298, 834, 298, 848, 320), '#3c3a5e', { edge: 2.5, dark: '#2a2848', k: -5 });
  for (let i = 0; i < 37; i++) {
    const x = 122 + i * 20;
    c.fillStyle = '#55537e';
    c.fillRect(x, 300, 6, 16);
    c.fillStyle = '#6d6a99';
    c.beginPath();
    c.arc(x + 3, 319, 5, 0, TAU);
    c.fill();
    c.fillStyle = '#2a2848';
    c.beginPath();
    c.arc(x + 3, 319.6, 2.3, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#6d6a99';
  c.fillRect(124, 295, 712, 5);
}
/** 門と、しめ飾り、門松 */
function gate(c: C2D): void {
  cut(c, poly(428, 292, 532, 292, 532, 414, 428, 414), PAL.woodX, { edge: 2.5 });
  c.fillStyle = '#5e372b';
  for (let i = 0; i < 6; i++) c.fillRect(436 + i * 15.2, 300, 12.6, 112);
  c.fillStyle = PAL.goldD;
  for (const y of [318, 392]) for (let i = 0; i < 6; i++) c.beginPath(), c.arc(442 + i * 15.2, y, 2.2, 0, TAU), c.fill();
  for (const x of [420, 528]) cut(c, poly(x, 280, x + 12, 280, x + 12, 416, x, 416), PAL.woodD, { edge: 2, dark: PAL.woodX, k: -4 });
  cut(c, (k) => {
    k.moveTo(388, 292);
    k.quadraticCurveTo(430, 282, 446, 256);
    k.lineTo(514, 256);
    k.quadraticCurveTo(530, 282, 572, 292);
    k.lineTo(564, 300);
    k.lineTo(396, 300);
    k.closePath();
  }, '#3c3a5e', { edge: 2.5, dark: '#2a2848', light: '#5b5986', k: 6, kl: 3 });
  c.strokeStyle = '#6d6a99';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = -4; i <= 4; i++) c.moveTo(480 + i * 7.4, 260), c.quadraticCurveTo(480 + i * 9, 284, 480 + i * 18, 296);
  c.stroke();
  cut(c, (k) => k.roundRect(442, 249, 76, 10, 5), '#55537e', { edge: 2, dark: '#3c3a5e', k: 4 });
  // しめ縄
  const rope = (w: number, col: string): void => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(436, 305);
    c.quadraticCurveTo(480, 326, 524, 305);
    c.stroke();
  };
  rope(14, PAL.paperL);
  rope(10, PAL.strawD);
  c.translate(-0.6, -1.4);
  rope(6.5, PAL.strawL);
  c.translate(0.6, 1.4);
  for (const x of [454, 480, 506]) {
    const y = 313 + (x === 480 ? 4 : 0);
    cut(c, poly(x - 5, y, x + 4, y, x + 1, y + 9, x + 7, y + 9, x + 1, y + 22, x + 2, y + 12, x - 4, y + 12), PAL.paperL, { edge: 0, dark: PAL.paperD, k: -2 });
  }
  cut(c, (k) => k.arc(480, 318, 8, 0, TAU), PAL.orange, { edge: 1.6, dark: '#d9641c', light: '#ffc06a', k: 4, kl: 2 });
  c.fillStyle = PAL.leaf;
  c.beginPath();
  c.ellipse(486, 309, 6, 2.8, -0.5, 0, TAU);
  c.fill();
  for (const x of [392, 568]) kadomatsu(c, x, 420);
}
function kadomatsu(c: C2D, x: number, y: number): void {
  for (const [dx, h] of [[-9, 62], [9, 54], [0, 78]])
    cut(c, poly(x + dx - 6, y - 14, x + dx - 6, y - h + 5, x + dx + 6, y - h - 7, x + dx + 6, y - 14), PAL.leaf, { edge: 2, dark: PAL.leafD, light: PAL.leafL, k: 4, kl: 2 });
  for (const [dx, h] of [[-9, 62], [9, 54], [0, 78]]) {
    c.fillStyle = '#f3efc0';
    c.beginPath();
    c.ellipse(x + dx, y - h - 0.5, 6.6, 2.4, -0.78, 0, TAU);
    c.fill();
  }
  cut(c, (k) => {
    for (let i = -3; i <= 3; i++) k.moveTo(x + i * 6 + 8, y - 24), k.ellipse(x + i * 6, y - 24 - (i % 2 ? 5 : 0), 8, 7, 0, 0, TAU);
  }, PAL.pine, { edge: 1.6, dark: '#123b36', light: '#3f8a63', k: 4, kl: 2 });
  c.fillStyle = PAL.red;
  for (const [dx, dy] of [[-14, -27], [-3, -31], [13, -26], [5, -22]]) c.beginPath(), c.arc(x + dx, y + dy, 2.6, 0, TAU), c.fill();
  cut(c, poly(x - 19, y - 18, x + 19, y - 18, x + 16, y + 2, x - 16, y + 2), PAL.straw, { edge: 2, dark: PAL.strawD, k: -4 });
  c.strokeStyle = PAL.woodD;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 18, y - 11);
  c.lineTo(x + 18, y - 11);
  c.moveTo(x - 17, y - 5);
  c.lineTo(x + 17, y - 5);
  c.stroke();
}
/** 家の角。左に置く形で描き、右は裏返す。side で縁側に置く物が変わる */
function house(c: C2D, who: number): void {
  // 障子
  cut(c, poly(-20, 196, 128, 196, 128, 402, -20, 402), '#ffe3ac', { edge: 2.5, dark: '#f3bd74', k: -10 });
  c.fillStyle = fade('#fff6da', 0.75);
  c.fillRect(0, 214, 56, 120);
  c.strokeStyle = PAL.woodD;
  c.lineWidth = 2.6;
  c.beginPath();
  for (const x of [28, 48, 88, 108]) c.moveTo(x, 200), c.lineTo(x, 350);
  for (let y = 224; y < 350; y += 25) c.moveTo(-10, y), c.lineTo(126, y);
  c.stroke();
  c.fillStyle = PAL.woodD;
  c.fillRect(-10, 348, 138, 54);
  c.fillStyle = pattern(c, 'asanoha', fade(PAL.woodL, 0.42), 0.8);
  c.fillRect(-10, 352, 138, 46);
  c.fillStyle = PAL.woodX;
  c.fillRect(65, 196, 7, 206);
  c.fillRect(-10, 196, 138, 7);
  cut(c, poly(122, 176, 140, 176, 140, 412, 122, 412), PAL.woodD, { edge: 2.5, dark: PAL.woodX, light: PAL.wood, k: -6, kl: -3 });
  // 影絵。中で見ている家族
  c.fillStyle = fade('#a8552f', 0.42);
  c.beginPath();
  if (who) {
    c.arc(96, 292, 13, 0, TAU);
    c.moveTo(118, 348);
    c.quadraticCurveTo(114, 304, 96, 304);
    c.quadraticCurveTo(78, 304, 74, 348);
  } else {
    c.arc(92, 304, 12, 0, TAU);
    c.moveTo(97, 288);
    c.arc(92, 289, 6, 0, TAU);
    c.moveTo(112, 348);
    c.quadraticCurveTo(110, 316, 92, 315);
    c.quadraticCurveTo(76, 316, 73, 348);
  }
  c.fill();
  // 縁側
  cut(c, poly(-20, 398, 158, 398, 166, 410, -20, 410), PAL.woodL, { edge: 2.5, dark: PAL.wood, k: -4 });
  c.fillStyle = PAL.woodX;
  c.fillRect(-20, 412, 170, 12);
  cut(c, poly(134, 410, 146, 410, 146, 428, 134, 428), PAL.woodD, { edge: 2 });
  if (who) cat(c, 40, 398);
  else kagami(c, 40, 398);
  // のき。瓦の段
  cut(c, (k) => {
    k.moveTo(-20, 116);
    k.lineTo(70, 122);
    k.quadraticCurveTo(140, 138, 196, 176);
    k.lineTo(188, 190);
    k.quadraticCurveTo(120, 170, -20, 168);
    k.closePath();
  }, '#3c3a5e', { edge: 3, dark: '#2a2848', light: '#5b5986', k: 8, kl: 4 });
  c.strokeStyle = '#6d6a99';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const x = -10 + i * 23;
    c.moveTo(x, 120 + Math.max(0, i - 3) ** 2 * 1.5);
    c.quadraticCurveTo(x + 4, 146 + i, x - 1, 168 + Math.max(0, i - 3) * 3.4);
  }
  c.stroke();
  for (let i = 0; i < 9; i++) {
    const x = -4 + i * 23;
    const y = 170 + (i > 3 ? (i - 3) ** 2 * 0.62 : 0);
    cut(c, (k) => k.arc(x, y, 6.5, 0, TAU), '#6d6a99', { edge: 1.4, dark: '#3c3a5e', k: 4 });
  }
}
function kagami(c: C2D, x: number, y: number): void {
  cut(c, poly(x - 25, y - 14, x + 25, y - 14, x + 20, y, x - 20, y), PAL.straw, { edge: 2, dark: PAL.strawD, k: -4 });
  cut(c, poly(x - 25, y - 16, x + 25, y - 16, x + 30, y - 6, x + 14, y - 12, x, y - 3, x - 14, y - 12, x - 30, y - 6), PAL.paperL, { edge: 0, dark: PAL.paperD, k: -3 });
  cut(c, (k) => k.ellipse(x, y - 24, 21, 11, 0, 0, TAU), PAL.rice, { edge: 1.6, dark: PAL.riceD, k: 6 });
  cut(c, (k) => k.ellipse(x, y - 39, 15, 9, 0, 0, TAU), PAL.rice, { edge: 1.6, dark: PAL.riceD, k: 5 });
  cut(c, (k) => k.arc(x, y - 53, 7.5, 0, TAU), PAL.orange, { edge: 1.6, dark: '#d9641c', light: '#ffc06a', k: 4, kl: 2 });
  cut(c, (k) => k.ellipse(x + 6, y - 61, 6, 2.6, -0.5, 0, TAU), PAL.leaf, { edge: 1 });
}
function cat(c: C2D, x: number, y: number): void {
  cut(c, (k) => {
    k.ellipse(x, y - 14, 29, 15, 0, 0, TAU);
    k.moveTo(x + 40, y - 18);
    k.arc(x + 25, y - 18, 14, 0, TAU);
    k.moveTo(x + 14, y - 26);
    k.lineTo(x + 15, y - 39);
    k.lineTo(x + 24, y - 30);
    k.lineTo(x + 34, y - 39);
    k.lineTo(x + 37, y - 25);
  }, '#fff3e2', { edge: 2, dark: '#e3cbb4', k: 7 });
  c.fillStyle = '#e8924a';
  c.beginPath();
  c.ellipse(x - 10, y - 23, 12, 6, -0.2, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(x + 27, y - 32);
  c.lineTo(x + 34, y - 38);
  c.lineTo(x + 37, y - 25);
  c.fill();
  c.strokeStyle = PAL.ink;
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x + 19, y - 20, 3, 0.2, Math.PI - 0.2);
  c.moveTo(x + 34, y - 19);
  c.arc(x + 31, y - 20, 3, 0.2, Math.PI - 0.2);
  c.moveTo(x - 27, y - 6);
  c.quadraticCurveTo(x - 6, y + 1, x + 8, y - 5);
  c.stroke();
}
function ground(c: C2D): void {
  c.fillStyle = PAL.paperL;
  c.fillRect(0, 410, 960, 6);
  c.fillStyle = '#7d5a5c';
  c.fillRect(0, 413, 960, 130);
  c.fillStyle = '#94706a';
  c.beginPath();
  c.moveTo(0, 418);
  c.lineTo(960, 418);
  c.lineTo(960, 494);
  for (let x = 960; x > 0; x -= 80) c.quadraticCurveTo(x - 20, 508 + (x % 160 ? 6 : -7), x - 80, 498);
  c.fill();
  for (let i = 0; i < 80; i++) {
    const x = hash(i, 11) * 960;
    const y = 420 + hash(i, 12) * 116;
    c.fillStyle = hash(i, 13) < 0.5 ? fade('#5b3d46', 0.45) : fade('#cfa58c', 0.5);
    c.beginPath();
    c.ellipse(x, y, 2 + hash(i, 14) * 5, 1.2 + hash(i, 15) * 1.3, 0, 0, TAU);
    c.fill();
  }
  // 2人のござ
  for (const who of [0, 1]) {
    c.save();
    if (who) c.translate(960, 0), c.scale(-1, 1);
    cut(c, poly(48, 434, 456, 434, 450, 480, 26, 480), '#d9b86e', { edge: 3, dark: '#b98f4a', k: -5, drop: 4 });
    c.save();
    c.beginPath();
    poly(48, 434, 456, 434, 450, 480, 26, 480)(c);
    c.clip();
    c.strokeStyle = fade('#a87c3c', 0.4);
    c.lineWidth = 1;
    c.beginPath();
    for (let y = 438; y < 480; y += 5) c.moveTo(20, y), c.lineTo(460, y);
    for (let i = 0; i < 9; i++) c.moveTo(62 + i * 49, 434), c.lineTo(42 + i * 51, 480);
    c.stroke();
    const col = who ? PAL.zure : PAL.michi;
    c.fillStyle = col;
    c.fillRect(20, 434, 440, 5);
    c.fillRect(20, 474, 440, 6);
    c.fillStyle = who ? PAL.zureD : PAL.michiD;
    c.fillRect(20, 478, 440, 2);
    c.fillStyle = fade(PAL.paperL, 0.55);
    for (let i = 0; i < 22; i++) c.fillRect(34 + i * 20, 476, 8, 1.8);
    c.restore();
    c.restore();
  }
}
/** 手前の椿。画面の角をしめる */
function camellia(c: C2D): void {
  for (const who of [0, 1]) {
    c.save();
    if (who) c.translate(960, 0), c.scale(-1, 1);
    for (const [x, y, r, a] of [[-4, 520, 44, -0.5], [40, 536, 40, -0.2], [84, 545, 34, 0.1], [16, 494, 34, -1], [118, 550, 26, 0.3]]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      cut(c, (k) => (k.moveTo(-r, 0), k.quadraticCurveTo(0, -r * 0.72, r, 0), k.quadraticCurveTo(0, r * 0.72, -r, 0)), '#1f5a4c', { edge: 2.4, dark: '#123b36', light: '#3f8a63', k: 7, kl: 3 });
      c.strokeStyle = fade('#a5d6a0', 0.45);
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-r * 0.8, 0);
      c.lineTo(r * 0.8, 0);
      c.stroke();
      c.restore();
    }
    for (const [x, y, r] of [[34, 514, 17], [88, 532, 13]]) {
      cut(c, (k) => {
        for (let j = 0; j < 5; j++) {
          const a = j * 1.2566 + 0.3;
          k.moveTo(x + Math.cos(a) * r * 0.55 + r * 0.62, y + Math.sin(a) * r * 0.5);
          k.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.62, 0, TAU);
        }
      }, PAL.red, { edge: 2.2, dark: PAL.redD, light: PAL.redL, k: 6, kl: 2.5 });
      cut(c, (k) => k.arc(x, y, r * 0.34, 0, TAU), PAL.goldL, { edge: 0, dark: PAL.gold, k: 3 });
    }
    c.restore();
  }
}

export function drawYard(v: View): void {
  if (!yard || yardPx !== v.px) {
    yardPx = v.px;
    yard = bake(1000, 560, v.px, (c) => {
      c.translate(20, 10);
      c.fillStyle = '#28245a';
      c.fillRect(-20, -10, 1000, 560);
      sky(c);
      pine(c);
      plum(c);
      wall(c);
      gate(c);
      ground(c);
      house(c, 0);
      c.save();
      c.translate(960, 0);
      c.scale(-1, 1);
      house(c, 1);
      c.restore();
      camellia(c);
    });
  }
  const c = v.c;
  c.drawImage(yard, -20, -10, 1000, 560);
  const t = v.time;
  for (const who of [0, 1]) {
    const x = who ? 784 : 176;
    const a = Math.sin(t * 1.3 + who * 2) * 0.05;
    c.save();
    c.translate(x, 184);
    c.rotate(a);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, 12);
    c.stroke();
    chochin(c, 0, 34, 21, 0.92 + 0.08 * Math.sin(t * 5 + who * 3), who ? 'ヅ' : 'ミ', (s, tx, ty, size, col) => text(c, s, tx, ty, { size, font: 'head', align: 'center', base: 'middle', color: col }));
    c.restore();
  }
  // 梅の花びらが、ひらひら
  for (let i = 0; i < 9; i++) {
    const u = (t * (0.045 + hash(i, 2) * 0.03) + hash(i, 1)) % 1;
    const x = 860 - u * 620 - hash(i, 4) * 160 + Math.sin(t * 1.2 + i * 2) * 18;
    const y = 170 + u * 300 + hash(i, 6) * 40;
    c.save();
    c.translate(x, y);
    c.rotate(t * 1.4 + i);
    c.scale(1, 0.45 + 0.4 * Math.sin(t * 2.6 + i * 1.7));
    c.fillStyle = fade(i % 2 ? '#ff9db0' : '#f05f7c', 0.85 * Math.min(1, (1 - u) * 6, u * 8));
    c.beginPath();
    c.ellipse(0, 0, 4.4, 3, 0, 0, TAU);
    c.fill();
    c.restore();
  }
}
/** 真ん中の仕切り。低い竹の垣根 */
export function drawFence(c: C2D): void {
  for (const y of [FLOOR - 20, FLOOR - 4]) cut(c, (k) => k.roundRect(MID - 7, y, 14, 6, 3), PAL.leafL, { edge: 1.8, dark: PAL.leaf, k: 3 });
  for (const dx of [-7, 0, 7]) cut(c, (k) => k.roundRect(MID + dx - 3, FLOOR - 32 - (dx ? 0 : 5), 6, 44, 3), PAL.leaf, { edge: 1.8, dark: PAL.leafD, light: PAL.leafL, k: 3, kl: 1.4 });
  c.strokeStyle = PAL.woodX;
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(MID - 9, FLOOR - 14);
  c.lineTo(MID + 9, FLOOR - 17);
  c.moveTo(MID - 9, FLOOR + 1);
  c.lineTo(MID + 9, FLOOR - 2);
  c.stroke();
}
