// 屋台戦車の絵の部品
import { PAL, fade, hash, mix, pattern } from '../../art/ink.ts';
import { spr } from '../kawa/art.ts';
import type { C2 } from '../kawa/art.ts';
import { BALES, H, W } from './sim.ts';

const TAU = Math.PI * 2;
export const T = 38;
export const OX = 62;
export const OY = 72;
const disc = (c: C2, x: number, y: number, rx: number, ry = rx, rot = 0): void => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
};
const box = (c: C2, x: number, y: number, w: number, h: number, r: number, col: string): void => {
  c.fillStyle = col;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};

/** 地面。石垣、畳のような土、白線の土俵 */
export function ground(c: C2, px: number): void {
  const w = W * T;
  const h = H * T;
  spr(c, px, '射的場', w + 60, h + 70, OX + w / 2, OY + h / 2, (k) => {
    k.translate(-w / 2, -h / 2);
    box(k, -17, -13, w + 34, h + 40, 20, PAL.paperL);
    box(k, -13, -9, w + 26, h + 32, 17, PAL.stoneD);
    // 石垣
    for (let i = 0; i < 26; i++) {
      const x = -8 + i * 33;
      box(k, x, h + 4, 30, 8, 3, i % 3 ? PAL.stone : PAL.stoneL);
      box(k, x + 14, h + 14, 30, 7, 3, i % 2 ? PAL.stone : mix(PAL.stone, PAL.stoneD, 0.5));
    }
    k.fillStyle = PAL.stoneD;
    k.fillRect(w + 13, h, 22, 30);
    box(k, -10, -10, w + 20, h + 14, 14, PAL.stoneL);
    box(k, -3, -3, w + 6, h + 4, 9, PAL.strawD);
    box(k, 0, 0, w, h, 8, '#e3bd77');
    k.save();
    k.beginPath();
    k.roundRect(0, 0, w, h, 8);
    k.clip();
    k.fillStyle = '#ddb26a';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) if ((x + y) % 2) k.fillRect(x * 76, y * 76, 76, 76);
    k.fillStyle = pattern(k, 'asanoha', fade(PAL.strawD, 0.16), 2);
    k.fillRect(0, 0, w, h);
    // ふちの紅白
    for (let i = 0; i < 24; i++) {
      k.fillStyle = i % 2 ? PAL.paperL : PAL.red;
      k.fillRect(i * 36, 0, 36, 7);
      k.fillRect(i * 36, h - 7, 36, 7);
    }
    for (let i = 0; i < 12; i++) {
      k.fillStyle = i % 2 ? PAL.paperL : PAL.red;
      k.fillRect(0, i * 36, 7, 36);
      k.fillRect(w - 7, i * 36, 7, 36);
    }
    // すみの、祭りの灯り
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const g = k.createRadialGradient(x, y, 10, x, y, 230);
      g.addColorStop(0, fade(PAL.orange, 0.42));
      g.addColorStop(1, fade(PAL.orange, 0));
      k.fillStyle = g;
      k.fillRect(0, 0, w, h);
    }
    // 真ん中の、大きな的
    for (const [q, col, al] of [[92, PAL.paperL, 0.4], [82, PAL.orange, 0.3], [60, PAL.paperL, 0.28], [42, PAL.orange, 0.3], [22, PAL.paperL, 0.35]] as const) {
      k.fillStyle = fade(col, al);
      disc(k, w / 2, h / 2, q);
      k.fill();
    }
    // 踏み跡と、散った花びら
    k.lineCap = 'round';
    k.strokeStyle = fade(PAL.strawD, 0.32);
    k.lineWidth = 7;
    k.setLineDash([5, 9]);
    for (const [x0, y0, cx, cy, x1, y1] of [[60, 330, 260, 380, 330, 208], [500, 60, 640, 200, 800, 170], [430, 330, 560, 420, 760, 330]]) {
      for (const o of [0, 26]) {
        k.beginPath();
        k.moveTo(x0, y0 + o);
        k.quadraticCurveTo(cx, cy + o, x1 + o, y1);
        k.stroke();
      }
    }
    k.setLineDash([]);
    for (let i = 0; i < 46; i++) {
      k.fillStyle = [PAL.pink, PAL.paperL, PAL.goldL, PAL.zureL][i % 4];
      disc(k, 14 + hash(i, 11) * (w - 28), 14 + hash(i, 12) * (h - 28), 4.2, 2.3, hash(i, 13) * 3);
      k.fill();
    }
    k.fillStyle = fade(PAL.strawD, 0.4);
    for (let i = 0; i < 60; i++) {
      disc(k, hash(i, 1) * w, hash(i, 2) * h, 2 + hash(i, 3) * 3, 1.6);
      k.fill();
    }
    k.restore();
    // 俵の影
    for (const [bx, by] of BALES) {
      k.fillStyle = PAL.shadow;
      k.beginPath();
      k.roundRect(bx * T - 38, by * T - 12, 88, 42, 14);
      k.fill();
    }
  });
}
export function baleArt(c: C2, px: number): void {
  spr(c, px, '俵', 104, 74, 0, 0, (k) => {
    box(k, -45, -28, 90, 54, 20, PAL.paperL);
    box(k, -41, -24, 82, 46, 17, PAL.strawD);
    box(k, -41, -26, 82, 40, 16, PAL.straw);
    box(k, -36, -24, 70, 15, 8, PAL.strawL);
    k.strokeStyle = PAL.strawD;
    k.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      k.beginPath();
      k.moveTo(-36, -18 + i * 6);
      k.lineTo(36, -18 + i * 6);
      k.stroke();
    }
    for (const x of [-26, 0, 26]) {
      box(k, x - 4.5, -27, 9, 50, 3, PAL.woodD);
      box(k, x - 4.5, -27, 5, 44, 3, PAL.wood);
    }
  });
}

// ---- 戦車。上(-y)が前 ----
export function body(c: C2, px: number, roll: number): void {
  // キャタピラの溝は、進んだ分だけ動かす
  for (const d of [-1, 1]) {
    box(c, d * 33 - 13, -44, 26, 90, 11, PAL.paperL);
    box(c, d * 33 - 10, -41, 20, 84, 8, PAL.nori);
    c.save();
    c.beginPath();
    c.roundRect(d * 33 - 10, -41, 20, 84, 8);
    c.clip();
    c.fillStyle = PAL.noriL;
    const o = ((roll % 12) + 12) % 12;
    for (let i = -1; i < 8; i++) c.fillRect(d * 33 - 10, -41 + i * 12 + o, 20, 5);
    c.restore();
  }
  spr(c, px, '車体', 90, 120, 0, 0, (k) => {
    box(k, -30, -46, 60, 90, 12, PAL.paperL);
    box(k, -27, -43, 54, 84, 9, PAL.woodD);
    box(k, -27, -43, 50, 80, 9, PAL.wood);
    k.fillStyle = PAL.woodL;
    for (let i = 0; i < 4; i++) k.fillRect(-24 + i * 12.5, -40, 9.5, 72);
    // 前の提灯
    for (const d of [-1, 1]) {
      k.fillStyle = PAL.paperL;
      disc(k, d * 19, -45, 9.5);
      k.fill();
      k.fillStyle = PAL.red;
      disc(k, d * 19, -45, 7.2);
      k.fill();
      k.fillStyle = PAL.glow;
      disc(k, d * 19, -46, 4);
      k.fill();
    }
    // 屋台の屋根(後ろ半分)
    for (let i = 0; i < 6; i++) {
      const col = i % 2 ? PAL.paperL : PAL.red;
      k.fillStyle = PAL.paperL;
      k.fillRect(-38 + i * 12.7 - 1.5, 7, 15.5, 45);
      disc(k, -31.6 + i * 12.7, 51, 8);
      k.fill();
      k.fillStyle = col;
      k.fillRect(-38 + i * 12.7, 10, 12.7, 41);
      disc(k, -31.6 + i * 12.7, 51, 6.3);
      k.fill();
      k.fillStyle = i % 2 ? PAL.paperD : PAL.redD;
      k.fillRect(-38 + i * 12.7, 38, 12.7, 6);
    }
    k.fillStyle = fade(PAL.white, 0.25);
    k.fillRect(-38, 10, 76, 7);
  });
}
/** 砲塔。右(+x)が前。kick は撃った反動 */
export function turret(c: C2, px: number, kick: number, col: string): void {
  c.save();
  c.translate(-kick * 11, 0);
  spr(c, px, '筒', 104, 50, 26, 0, (k) => {
    box(k, -30, -12, 76, 24, 7, PAL.paperL);
    box(k, -30, -9, 73, 18, 5, PAL.leafD);
    box(k, -30, -9, 73, 11, 5, PAL.leaf);
    box(k, -30, -8, 70, 4, 2, PAL.leafL);
    for (const x of [-6, 18]) box(k, x, -10, 6, 20, 2, PAL.pine);
    box(k, 38, -14, 11, 28, 4, PAL.paperL);
    box(k, 40, -11.5, 7, 23, 3, PAL.red);
  });
  c.restore();
  spr(c, px, `太鼓${col}`, 70, 70, 0, 0, (k) => {
    k.fillStyle = PAL.paperL;
    disc(k, 0, 0, 27);
    k.fill();
    k.fillStyle = col;
    disc(k, 0, 0, 24);
    k.fill();
    k.fillStyle = PAL.gold;
    for (let i = 0; i < 12; i++) {
      disc(k, Math.cos((i / 12) * TAU) * 20.5, Math.sin((i / 12) * TAU) * 20.5, 1.9);
      k.fill();
    }
    k.fillStyle = PAL.paper;
    disc(k, 0, 0, 17);
    k.fill();
  });
}
export function frog(c: C2, px: number): void {
  spr(c, px, '蛙', 44, 40, 0, 0, (k) => {
    k.fillStyle = PAL.leafD;
    disc(k, 0, 9, 19, 8);
    k.fill();
    k.fillStyle = PAL.paperL;
    disc(k, 0, 2, 14, 11);
    k.fill();
    k.fillStyle = PAL.leafL;
    disc(k, 0, 2, 11.5, 9);
    k.fill();
    for (const d of [-1, 1]) {
      k.fillStyle = PAL.leafL;
      disc(k, d * 6.5, -6, 5.5);
      k.fill();
      k.fillStyle = PAL.white;
      disc(k, d * 6.5, -6, 3.8);
      k.fill();
      k.fillStyle = PAL.ink;
      disc(k, d * 6, -5.6, 2);
      k.fill();
    }
    k.strokeStyle = PAL.ink;
    k.lineWidth = 1.8;
    k.beginPath();
    k.arc(0, 1, 5, 0.3, 2.8);
    k.stroke();
  });
}

// ---- 的 ----
export function daruma(k: C2, r: number, mood: number): void {
  const z = r / 30;
  k.save();
  k.scale(z, z);
  k.fillStyle = PAL.paperL;
  disc(k, 0, 0, 33.5, 32.5);
  k.fill();
  k.fillStyle = PAL.redD;
  disc(k, 0, 0, 30, 29);
  k.fill();
  k.fillStyle = PAL.red;
  disc(k, -2, -2, 27.5, 26);
  k.fill();
  k.fillStyle = PAL.redL;
  disc(k, -13, -15, 9, 6, -0.6);
  k.fill();
  k.fillStyle = PAL.paper;
  disc(k, 0, -3, 20, 14.5);
  k.fill();
  k.fillStyle = PAL.ink;
  k.strokeStyle = PAL.ink;
  k.lineCap = 'round';
  for (const d of [-1, 1]) {
    k.lineWidth = 4.6;
    k.beginPath();
    if (mood) {
      k.moveTo(d * 17, -14);
      k.lineTo(d * 4, -8);
    } else {
      k.moveTo(d * 16, -9);
      k.quadraticCurveTo(d * 10, -16, d * 4, -10);
    }
    k.stroke();
    k.fillStyle = PAL.white;
    disc(k, d * 8.5, -3, 5.6);
    k.fill();
    k.fillStyle = PAL.ink;
    disc(k, d * 8, -2.6, mood ? 2.3 : 3.3);
    k.fill();
    k.lineWidth = 2.6;
    k.beginPath();
    k.moveTo(d * 3, 5);
    k.quadraticCurveTo(d * 10, 3, d * 13, 8);
    k.stroke();
  }
  k.lineWidth = 2.4;
  k.beginPath();
  if (mood) {
    k.moveTo(-5, 9);
    k.lineTo(5, 9);
  } else k.arc(0, 5, 4, 0.4, 2.7);
  k.stroke();
  k.strokeStyle = PAL.gold;
  k.lineWidth = 3;
  for (const d of [-1, 1]) {
    k.beginPath();
    k.arc(d * 13, 19, 6, d > 0 ? 2.2 : -0.6, d > 0 ? 5.4 : 2.6);
    k.stroke();
  }
  k.fillStyle = PAL.gold;
  disc(k, 0, 19, 4, 5);
  k.fill();
  k.restore();
}
const stand = (k: C2): void => {
  k.fillStyle = PAL.shadow;
  disc(k, 4, 34, 28, 9);
  k.fill();
  box(k, -23, 26, 46, 13, 5, PAL.paperL);
  box(k, -20, 28, 40, 8, 3, PAL.woodD);
  box(k, -20, 28, 40, 4, 2, PAL.woodL);
};
/** 的の絵。立て台つき。中心は顔 */
export function targetArt(c: C2, px: number, kind: number): void {
  spr(c, px, `的${kind}`, 96, 104, 0, 0, (k) => {
    k.lineJoin = 'round';
    k.lineCap = 'round';
    stand(k);
    if (kind === 0) daruma(k, 30, 0);
    else if (kind === 1) {
      // 狐面
      const face = (g: number): void => {
        k.beginPath();
        k.moveTo(-22 - g, -34 - g * 1.4);
        k.lineTo(-7, -20 - g);
        k.lineTo(7, -20 - g);
        k.lineTo(22 + g, -34 - g * 1.4);
        k.quadraticCurveTo(33 + g, -2, 14 + g, 16 + g * 0.5);
        k.quadraticCurveTo(4, 30 + g, 0, 30 + g);
        k.quadraticCurveTo(-4, 30 + g, -14 - g, 16 + g * 0.5);
        k.quadraticCurveTo(-33 - g, -2, -22 - g, -34 - g * 1.4);
        k.closePath();
      };
      face(4);
      k.fillStyle = PAL.ink;
      k.fill();
      face(0);
      k.fillStyle = PAL.paperL;
      k.fill();
      for (const d of [-1, 1]) {
        k.fillStyle = PAL.red;
        k.beginPath();
        k.moveTo(d * 20, -28);
        k.lineTo(d * 11, -19);
        k.lineTo(d * 21, -13);
        k.fill();
        k.strokeStyle = PAL.red;
        k.lineWidth = 6.5;
        k.beginPath();
        k.moveTo(d * 20, -11);
        k.quadraticCurveTo(d * 13, -7, d * 7, 0);
        k.stroke();
        k.strokeStyle = PAL.ink;
        k.lineWidth = 3.4;
        k.beginPath();
        k.moveTo(d * 19, -9);
        k.quadraticCurveTo(d * 13, -2, d * 7, 0);
        k.stroke();
        k.strokeStyle = PAL.red;
        k.lineWidth = 2.4;
        k.beginPath();
        k.moveTo(d * 10, 13);
        k.lineTo(d * 21, 9);
        k.stroke();
      }
      k.fillStyle = PAL.ink;
      disc(k, 0, 20, 4.5, 3.4);
      k.fill();
      k.fillStyle = PAL.red;
      disc(k, 0, -13, 3.4, 5);
      k.fill();
    } else if (kind === 2) {
      for (const [r, col] of [[33, PAL.paperL], [30, PAL.zureD], [23, PAL.paperL], [16, PAL.zure], [8, PAL.gold]] as const) {
        k.fillStyle = col;
        disc(k, 0, 0, r);
        k.fill();
      }
    } else if (kind === 3) {
      // 招き猫
      k.fillStyle = PAL.paperX;
      disc(k, 0, 6, 28, 28);
      k.fill();
      k.beginPath();
      k.moveTo(-26, -6);
      k.lineTo(-22, -35);
      k.lineTo(-3, -22);
      k.lineTo(3, -22);
      k.lineTo(22, -35);
      k.lineTo(26, -6);
      k.fill();
      k.fillStyle = PAL.white;
      disc(k, -1, 5, 25.5, 25.5);
      k.fill();
      k.beginPath();
      k.moveTo(-24, -4);
      k.lineTo(-20, -30);
      k.lineTo(-3, -18);
      k.lineTo(3, -18);
      k.lineTo(20, -30);
      k.lineTo(24, -4);
      k.fill();
      k.fillStyle = PAL.pink;
      for (const d of [-1, 1]) {
        k.beginPath();
        k.moveTo(d * 19, -13);
        k.lineTo(d * 18, -24);
        k.lineTo(d * 9, -18);
        k.fill();
        disc(k, d * 15, 6, 4, 2.6);
        k.fill();
      }
      k.fillStyle = PAL.orange;
      disc(k, 12, -11, 7, 5, 0.5);
      k.fill();
      k.strokeStyle = PAL.ink;
      k.lineWidth = 3;
      for (const d of [-1, 1]) {
        k.beginPath();
        k.arc(d * 9.5, -1, 4.5, Math.PI + 0.2, -0.2);
        k.stroke();
      }
      k.beginPath();
      k.moveTo(-5, 7);
      k.quadraticCurveTo(-2, 11, 0, 7);
      k.quadraticCurveTo(2, 11, 5, 7);
      k.stroke();
      box(k, -18, 16, 36, 6, 3, PAL.red);
      k.fillStyle = PAL.gold;
      disc(k, 0, 21, 5.5);
      k.fill();
    } else {
      // 花火玉
      k.fillStyle = PAL.paperL;
      disc(k, 0, 0, 32);
      k.fill();
      k.fillStyle = PAL.nightX;
      disc(k, 0, 0, 28.5);
      k.fill();
      k.fillStyle = PAL.indigoD;
      disc(k, -5, -6, 20, 18);
      k.fill();
      k.fillStyle = PAL.gold;
      k.fillRect(-28, -4.5, 56, 9);
      k.fillStyle = PAL.red;
      disc(k, 0, 0, 12);
      k.fill();
      k.strokeStyle = PAL.goldL;
      k.lineWidth = 2.8;
      for (let i = 0; i < 8; i++) {
        k.beginPath();
        k.moveTo(Math.cos((i / 8) * TAU) * 3.5, Math.sin((i / 8) * TAU) * 3.5);
        k.lineTo(Math.cos((i / 8) * TAU) * 9, Math.sin((i / 8) * TAU) * 9);
        k.stroke();
      }
      box(k, -5, -36, 10, 9, 3, PAL.woodL);
    }
  });
}
export function shieldArt(c: C2, px: number): void {
  spr(c, px, '盾', 40, 84, 0, 0, (k) => {
    box(k, -11, -36, 22, 72, 8, PAL.paperL);
    box(k, -8, -33, 16, 66, 6, PAL.stoneD);
    box(k, -8, -33, 10, 66, 5, PAL.stoneL);
    for (const y of [-24, 0, 24]) {
      k.fillStyle = PAL.gold;
      disc(k, 0, y, 4);
      k.fill();
    }
  });
}
/** 射的屋のおやじ。mood 1=やられた */
export function uncleArt(c: C2, px: number, mood: number): void {
  spr(c, px, `おやじ${mood}`, 110, 110, 0, 0, (k) => {
    k.lineCap = 'round';
    k.fillStyle = PAL.shadow;
    disc(k, 5, 34, 36, 12);
    k.fill();
    k.fillStyle = PAL.paperL;
    disc(k, 0, 24, 35, 21);
    k.fill();
    k.fillStyle = PAL.indigo;
    disc(k, 0, 25, 31, 17);
    k.fill();
    k.fillStyle = PAL.paper;
    k.beginPath();
    k.moveTo(-9, 8);
    k.lineTo(9, 8);
    k.lineTo(0, 34);
    k.fill();
    k.fillStyle = PAL.paperL;
    disc(k, 0, -7, 29);
    k.fill();
    k.fillStyle = '#e8a878';
    disc(k, 0, -7, 25.5);
    k.fill();
    k.fillStyle = '#f7c79a';
    disc(k, -5, -9, 18, 17);
    k.fill();
    // はちまき
    box(k, -26, -26, 52, 9, 3, PAL.paperL);
    for (let i = 0; i < 6; i++) {
      k.fillStyle = PAL.indigo;
      disc(k, -21 + i * 8.5, -21.5, 2.2);
      k.fill();
    }
    k.fillStyle = PAL.ink;
    k.strokeStyle = PAL.ink;
    k.lineWidth = 4.4;
    for (const d of [-1, 1]) {
      k.beginPath();
      k.moveTo(d * 17, -14);
      k.lineTo(d * 5, mood ? -15 : -10);
      k.stroke();
      if (mood) {
        k.lineWidth = 2.8;
        k.beginPath();
        k.moveTo(d * 10 - 4, -9);
        k.lineTo(d * 10 + 4, -2);
        k.moveTo(d * 10 + 4, -9);
        k.lineTo(d * 10 - 4, -2);
        k.stroke();
        k.lineWidth = 4.4;
      } else {
        disc(k, d * 10, -5, 2.8);
        k.fill();
      }
    }
    // ひげ
    k.lineWidth = 5.5;
    k.beginPath();
    k.moveTo(-11, 7);
    k.quadraticCurveTo(-5, 1, 0, 5);
    k.quadraticCurveTo(5, 1, 11, 7);
    k.stroke();
    k.fillStyle = PAL.redL;
    disc(k, 0, 0, 4.5, 3.6);
    k.fill();
    if (mood) {
      k.fillStyle = PAL.redL;
      disc(k, 12, -30, 9, 8);
      k.fill();
      k.fillStyle = PAL.pink;
      disc(k, 10, -32, 4, 3);
      k.fill();
    }
  });
}
export function cork(c: C2, px: number): void {
  spr(c, px, 'コルク', 40, 28, 0, 0, (k) => {
    k.fillStyle = PAL.paperL;
    k.beginPath();
    k.moveTo(-15, -10);
    k.lineTo(14, -12.5);
    k.lineTo(14, 12.5);
    k.lineTo(-15, 10);
    k.fill();
    k.fillStyle = PAL.woodL;
    k.beginPath();
    k.moveTo(-12, -7.5);
    k.lineTo(11, -9.5);
    k.lineTo(11, 9.5);
    k.lineTo(-12, 7.5);
    k.fill();
    k.fillStyle = PAL.strawL;
    k.fillRect(-11, -7, 21, 4);
    k.fillStyle = PAL.woodD;
    for (const [x, y] of [[-5, 1], [3, 4], [6, -1]]) k.fillRect(x, y, 3, 2.4);
  });
}
/** 大だるま。crack=ひびの数 */
export function bossArt(c: C2, px: number, crack: number, r: number): void {
  spr(c, px, `大だるま${crack}`, r * 2.5, r * 2.5, 0, 0, (k) => {
    daruma(k, r, 1);
    k.save();
    disc(k, 0, 0, r * 0.98);
    k.clip();
    k.strokeStyle = PAL.ink;
    k.lineWidth = 3.4;
    k.lineJoin = 'round';
    for (let i = 0; i < crack; i++) {
      const a = i * 2.4 + 0.6;
      k.beginPath();
      for (let j = 0; j < 5; j++) {
        const q = r * (1 - j * 0.15);
        const o = a + (j % 2 ? 0.13 : -0.1);
        k.lineTo(Math.cos(o) * q, Math.sin(o) * q);
      }
      k.stroke();
    }
    k.restore();
    if (crack > 3) {
      for (const [x, y, a] of [[-0.5, -0.62, -0.5], [0.55, 0.42, 0.7]] as const) {
        k.save();
        k.translate(x * r, y * r);
        k.rotate(a);
        box(k, -19, -6.5, 38, 13, 5, PAL.paper);
        k.fillStyle = PAL.paperD;
        k.fillRect(-6, -6.5, 12, 13);
        k.restore();
      }
    }
  });
}
