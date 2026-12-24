// 川下りの画面。中央に川、左右に2人の大写し
import { drawFace } from '../../art/hero.ts';
import { registerPart } from '../../art/parts.ts';
import { PAL, bake, fade, hash, mix, pattern, roundRect, whenLost } from '../../art/ink.ts';
import { bubble, keycap, panel, text, wipe } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, drawPops, hero, hudScore, hudTime, pop, snd } from '../kit.ts';
import { BL, BW, T, boatHull, chochin, fallScene, firework, kappa, lamp, oar, peach, rock, spr, tree } from './art.ts';
import type { C2 } from './art.ts';
import { GOAL, HEADS, ISLE, KAPPA, PEACH, ROCKS, at, isleAt } from './course.ts';
import { D, FIN, K, MARKS, heldBy, score } from './sim.ts';
import type { Kawa } from './sim.ts';

const TAU = Math.PI * 2;
const CX = 480;
const BY = 540 - 4.1 * T; // 舟の画面での高さ
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const ease = (k: number): number => ((k = clamp(k)), k * k * (3 - 2 * k));
const lp = (a: number, b: number, k: number): number => a + (b - a) * k;
const COL = [PAL.michi, PAL.zure];
const COLX = [PAL.michiX, PAL.zureX];

// ---- 区間ごとの色 [水, 明るい水, 深い水, 岸, 岸の影, 砂] ----
const TONE: readonly (readonly string[])[] = [
  ['#3f9fd0', '#a4e3f2', '#256a9e', '#4f9a4c', '#2f7040', '#e2b765'],
  ['#3a93cc', '#b8ecf7', '#215f96', '#5d9a45', '#35703c', '#d3a95c'],
  ['#3d9a88', '#a9ead0', '#1f6660', '#3d7f58', '#1f5a4c', '#a59a5e'],
  ['#4a94cf', '#bfe6f7', '#2a5f9e', '#b26a42', '#7d4230', '#e8c27a'],
  ['#2f4f96', '#7fa5e0', '#1b2d5e', '#54486f', '#3a3052', '#786a92'],
  ['#4fb0e2', '#d8f6ff', '#2a74b0', '#8a5a9a', '#54386e', '#e3b0b8'],
];
function toneAt(y: number): string[] {
  let i = 0;
  while (i < 5 && y >= HEADS[i + 1].y - 4) i++;
  const k = i < 5 ? clamp((y - (HEADS[i + 1].y - 12)) / 8) : 0;
  return k > 0 ? TONE[i].map((a, n) => mix(a, TONE[i + 1][n], k)) : [...TONE[i]];
}

/** 岸の線。side -1=左 1=右、g=外へ広げる量(タイル) */
const shore = (y: number, side: number, g: number): number => {
  const [c, h] = at(y);
  const wob = 0.16 * Math.sin(y * 1.7 + side * 2) + 0.1 * Math.sin(y * 3.9 + side);
  return c + side * (h + g + 0.12 + wob * (g > 0.1 ? 1.4 : 1));
};
/** 川の形(画面の座標)。top は上の端の y */
function river(c: C2, cy: number, g: number, top: number): void {
  const y0 = cy - 5;
  c.beginPath();
  for (let y = y0; y < top; y += 0.5) c.lineTo(CX + shore(y, -1, g) * T, BY + (cy - y) * T);
  c.lineTo(CX + shore(top, -1, g) * T, BY + (cy - top) * T);
  for (let y = top; y > y0; y -= 0.5) c.lineTo(CX + shore(y, 1, g) * T, BY + (cy - y) * T);
  c.closePath();
}

interface Pose {
  x: number;
  y: number;
  th: number;
}
function field(v: View, s: Kawa, b: Pose, t: number): void {
  const c = v.c;
  const cy = b.y;
  const sy = (y: number): number => BY + (cy - y) * T;
  const tn = toneAt(cy);
  const top = Math.min(cy + 11.5, GOAL + 0.3);
  // 岸
  c.fillStyle = tn[3];
  c.fillRect(200, 0, 560, 540);
  c.save();
  c.translate(0, (cy * T) % 240);
  c.fillStyle = pattern(c, cy > 265 && cy < 352 ? 'ichimatsu' : 'asanoha', fade(tn[4], 0.45), 1);
  c.fillRect(200, -240, 560, 800);
  c.restore();
  for (const [g, col] of [[0.62, tn[4]], [0.4, tn[5]], [0.13, PAL.paperL], [0, tn[2]], [-0.28, tn[0]]] as const) {
    river(c, cy, g, top);
    c.fillStyle = col;
    c.fill();
  }
  c.save();
  c.clip();
  // 水面の模様。流れにのって下流(上)へ動く
  const drift = t * K.flow * 0.75;
  c.save();
  const off = ((cy - drift) * T) % 480;
  c.translate(0, off);
  c.fillStyle = pattern(c, 'seigaiha', fade(tn[1], 0.17), 1.5);
  c.fillRect(200, -off - 10, 560, 560);
  c.restore();
  c.lineCap = 'round';
  for (let n = Math.floor((cy - 6 - drift) / 1.1); n < (cy + 12 - drift) / 1.1; n++) {
    const y = n * 1.1 + drift;
    const h1 = hash(n, 5);
    const x = at(y)[0] + (h1 - 0.5) * 9.4;
    const l = (0.35 + hash(n, 6) * 0.9) * T * (cy > 350 ? 1.9 : 1);
    c.strokeStyle = fade(n % 3 ? tn[1] : PAL.paperL, n % 3 ? 0.65 : 0.8);
    c.lineWidth = n % 3 ? 4 : 3;
    const X = CX + x * T;
    const Y = sy(y);
    c.beginPath();
    c.moveTo(X, Y + l / 2);
    c.quadraticCurveTo(X + 5 * Math.sin(y * 2), Y, X, Y - l / 2);
    c.stroke();
  }
  c.restore();
  adrift(v, cy, sy, t);
  if (cy > GOAL - 14) lipOf(v, cy, sy, t);
  bankSide(v, cy, sy, t, s);
  // 島
  if (cy > ISLE.y0 - 13 && cy < ISLE.y1 + 6) isle(v, s, cy, sy, t);
  // 桃
  PEACH.forEach(([py, px], n) => {
    if (s.got[n] || py < cy - 5 || py > cy + 11.5) return;
    const bob = Math.sin(t * 3 + n) * 3;
    c.fillStyle = fade(PAL.paperL, 0.5);
    c.beginPath();
    c.ellipse(CX + px * T, sy(py) + 14, 17 + bob * 0.7, 6, 0, 0, TAU);
    c.fill();
    peach(c, v.px, CX + px * T, sy(py) + bob, 1);
  });
  // 岩
  ROCKS.forEach(([ry, rx, r], n) => {
    if (ry < cy - 6 || ry > cy + 12.5) return;
    const hit = s.hitRock === n && s.hitT > 0;
    const X = CX + rx * T + (hit ? Math.sin(s.hitT * 2.2) * s.hitT * 0.16 : 0);
    const Y = sy(ry);
    c.strokeStyle = fade(PAL.paperL, 0.75);
    c.lineWidth = 4;
    const q = (t * 0.8 + n * 0.3) % 1;
    c.beginPath();
    c.ellipse(X, Y + 3, r * T * (1.24 + q * 0.3), r * T * (1.2 + q * 0.3), 0, 0, TAU);
    c.globalAlpha = 1 - q;
    c.stroke();
    c.globalAlpha = 1;
    c.save();
    c.translate(X, Y);
    rock(c, v.px, r, n % 3, hit || (s.hitRock === n && cy - ry < 5) ? 1 : 0);
    c.restore();
  });
}
/** 川に浮かぶ物と、泳ぐ鯉 */
function adrift(v: View, cy: number, sy: (y: number) => number, t: number): void {
  const c = v.c;
  for (let n = Math.floor((cy - 6) / 3.1); n < (cy + 12) / 3.1; n++) {
    const y = n * 3.1;
    if (y < -3 || y > 380) continue;
    const [m, hw] = at(y);
    const r = hash(n, 41);
    const d = n % 2 ? 1 : -1;
    const X = CX + (m + d * (hw - 0.75 - r * 1.5)) * T + Math.sin(t + n) * 4;
    const Y = sy(y) + Math.cos(t * 0.8 + n) * 4;
    if (y > 268 && y < 354) {
      // 灯籠流し
      c.fillStyle = fade(PAL.glow, 0.22);
      c.beginPath();
      c.arc(X, Y, 30, 0, TAU);
      c.fill();
      spr(c, v.px, '流し灯', 34, 38, X, Y, (k) => {
        k.fillStyle = PAL.woodX;
        k.fillRect(-15, 10, 30, 6);
        k.fillStyle = PAL.paperL;
        k.fillRect(-11, -15, 22, 26);
        k.fillStyle = PAL.lantern;
        k.fillRect(-8, -12, 16, 20);
        k.fillStyle = PAL.glow;
        k.fillRect(-4, -7, 8, 12);
      });
    } else if ((y > 138 && y < 218) || (y < 60 && n % 3 === 0)) {
      // 蓮の葉
      c.save();
      c.translate(X, Y);
      c.rotate(r * 6 + Math.sin(t * 0.7 + n) * 0.1);
      spr(c, v.px, '蓮', 64, 64, 0, 0, (k) => {
        for (const [q, col, o] of [[27, 'rgba(10,40,50,0.3)', 5], [27, PAL.leafD, 0], [22, PAL.leaf, -1]] as const) {
          k.fillStyle = col;
          k.beginPath();
          k.moveTo(o, o);
          k.arc(o, o, q, 0.3, TAU - 0.3);
          k.fill();
        }
        k.strokeStyle = PAL.leafL;
        k.lineWidth = 1.8;
        for (let i = 1; i < 6; i++) {
          k.beginPath();
          k.moveTo(-3, 0);
          k.lineTo(Math.cos(i + 0.15) * 19, Math.sin(i + 0.15) * 19);
          k.stroke();
        }
        for (let i = 0; i < 6; i++) {
          k.fillStyle = i % 2 ? PAL.pink : PAL.paperL;
          k.beginPath();
          k.ellipse(-8 + Math.cos(i * 1.05) * 6, Math.sin(i * 1.05) * 6, 6, 3.4, i * 1.05, 0, TAU);
          k.fill();
        }
        k.fillStyle = PAL.gold;
        k.beginPath();
        k.arc(-8, 0, 3.2, 0, TAU);
        k.fill();
      });
      c.restore();
    } else if (n % 2 === 0) {
      // 鯉。尾をふって、流れをのぼる
      const col = n % 4 ? PAL.gold : PAL.red;
      const w = Math.sin(t * 5 + n) * 0.35;
      c.save();
      c.translate(X, Y + ((t * 14 + n * 30) % 60) - 30);
      c.globalAlpha = 0.85;
      c.fillStyle = PAL.paperL;
      c.beginPath();
      c.ellipse(0, 0, 8, 20, 0, 0, TAU);
      c.fill();
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(-2, 7, 5, 7, 0, 0, TAU);
      c.ellipse(2, -7, 5, 6, 0, 0, TAU);
      c.fill();
      c.translate(0, -17);
      c.rotate(w);
      c.fillStyle = PAL.paperL;
      c.beginPath();
      c.moveTo(0, 4);
      c.lineTo(-9, -13);
      c.lineTo(0, -8);
      c.lineTo(9, -13);
      c.fill();
      c.restore();
    }
  }
}
/** 岸の木、提灯、灯籠、立て札 */
function bankSide(v: View, cy: number, sy: (y: number) => number, t: number, s: Kawa): void {
  const c = v.c;
  for (let n = Math.floor((cy - 7) / 2.3); n < (cy + 13) / 2.3; n++) {
    const y = n * 2.3;
    if (y > GOAL - 0.5) continue;
    const cave = y > 274 && y < 351;
    for (const d of [-1, 1]) {
      const r = hash(n, d + 7);
      const x = CX + (shore(y, d, 0.6) + d * (0.95 + r * 1.2)) * T;
      if (cave) {
        // 洞窟の岩壁と提灯
        c.fillStyle = '#2c2342';
        c.beginPath();
        const w = shore(y, d, 0.35) * T + CX;
        c.moveTo(w + d * 200, sy(y - 1.6));
        c.lineTo(w + d * (6 + r * 14), sy(y));
        c.lineTo(w + d * 200, sy(y + 1.6));
        c.fill();
        if ((n + (d > 0 ? 1 : 0)) % 3 === 0) chochin(c, v.px, w + d * 26, sy(y) + 8, 1.2, n % 2);
        continue;
      }
      if (r < 0.2) continue;
      const kind = y > 215 && y < 275 ? 2 : y > 345 ? 1 : 0;
      c.save();
      c.translate(x, sy(y));
      const z = 0.62 + r * 0.4;
      c.scale(z, z);
      tree(c, v.px, kind);
      c.restore();
    }
  }
  // 区間の頭の灯籠と、川にわたした提灯
  HEADS.forEach((h, i) => {
    if (!i || h.y < cy - 7 || h.y > cy + 13) return;
    const lit = s.sec >= i;
    const [m, hw] = at(h.y);
    const x0 = CX + (m - hw - 0.75) * T;
    const x1 = CX + (m + hw + 0.75) * T;
    const y = sy(h.y);
    for (const x of [x0, x1]) {
      c.save();
      c.translate(x, y - 14);
      lamp(c, v.px, lit);
      c.restore();
    }
  });
}
/** 川の上をまたぐ物(舟より手前) */
function above(v: View, s: Kawa, cy: number, t: number): void {
  const c = v.c;
  const sy = (y: number): number => BY + (cy - y) * T;
  HEADS.forEach((h, i) => {
    if (!i || h.y < cy - 5 || h.y > cy + 13) return;
    const [m, hw] = at(h.y);
    const x0 = CX + (m - hw - 0.75) * T;
    const x1 = CX + (m + hw + 0.75) * T;
    const y = sy(h.y) - 46;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x0, y);
    c.quadraticCurveTo((x0 + x1) / 2, y + 44, x1, y);
    c.stroke();
    for (let j = 1; j < 8; j++) {
      const k = j / 8;
      chochin(c, v.px, lp(x0, x1, k), y + 88 * k * (1 - k) + 14 + Math.sin(t * 2 + j) * 1.5, 0.78, s.sec >= i ? j % 2 : 1);
    }
  });
  // 分かれ道の立て札
  const by = 221;
  if (by > cy - 5 && by < cy + 13) {
    const y = sy(by);
    c.globalAlpha = clamp((by - cy - 0.4) / 1.6, 0.2, 1);
    c.fillStyle = PAL.woodX;
    c.fillRect(CX - 214, y - 5, 428, 9);
    spr(c, v.px, '立て札', 330, 104, CX, y - 40, (k) => {
      for (const d of [-1, 1]) {
        k.save();
        k.translate(d * 82, 0);
        k.fillStyle = PAL.paperL;
        k.beginPath();
        for (const [x, yy] of [[d * -72, -38], [d * 48, -38], [d * 80, 0], [d * 48, 38], [d * -72, 38]]) k.lineTo(x, yy);
        k.closePath();
        k.fill();
        k.lineWidth = 5;
        k.strokeStyle = d < 0 ? PAL.michiD : PAL.zureD;
        k.stroke();
        text(k, d < 0 ? '桃どっさり' : 'すいすい', -d * 6, -12, { size: 20, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 108 });
        text(k, d < 0 ? 'せまい・岩あり' : 'ひろい・桃2つ', -d * 6, 16, { size: 13.5, align: 'center', base: 'middle', color: PAL.ink, max: 108 });
        k.restore();
      }
    });
    c.globalAlpha = 1;
  }
}
function isle(v: View, s: Kawa, cy: number, sy: (y: number) => number, t: number): void {
  const c = v.c;
  for (const [g, col] of [[0.34, PAL.paperL], [0.2, PAL.straw], [-0.12, '#5aa845']] as const) {
    c.beginPath();
    for (let y = ISLE.y0; y <= ISLE.y1; y += 0.5) c.lineTo(CX + (isleAt(y) + g) * T, sy(y + (y === ISLE.y0 ? -g : 0)));
    for (let y = ISLE.y1; y >= ISLE.y0; y -= 0.5) c.lineTo(CX - (isleAt(y) + g) * T, sy(y));
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  const sh = s.stuck > 0 ? Math.sin(s.stuck * 1.4) * Math.max(0, s.stuck - 50) * 0.25 : 0;
  for (let i = 0; i < 7; i++) {
    const y = ISLE.y0 + 4 + i * 3.7;
    c.save();
    c.translate(CX + (i % 2 ? 14 : -14) + sh, sy(y));
    c.scale(0.7, 0.7);
    tree(c, v.px, i % 3 === 0 ? 1 : 2);
    c.restore();
  }
  // 鼻先の、とがった石
  c.save();
  c.translate(CX, sy(ISLE.y0 + 0.9));
  rock(c, v.px, 0.55, 1, s.stuck > 0 ? 1 : 0);
  c.restore();
}
/** 滝の落ち口 */
function lipOf(v: View, cy: number, sy: (y: number) => number, t: number): void {
  const c = v.c;
  const Y = sy(GOAL);
  c.fillStyle = PAL.nightX;
  c.fillRect(200, -10, 560, Math.max(0, Y + 10));
  c.fillStyle = PAL.nightL;
  c.fillRect(200, Y - 70, 560, 70);
  // しぶきの雲
  for (let i = 0; i < 26; i++) {
    const q = (t * (0.35 + hash(i, 2) * 0.3) + hash(i, 3)) % 1;
    c.fillStyle = fade(i % 3 ? PAL.paperL : PAL.waterL, 0.85 * (1 - q));
    c.beginPath();
    c.arc(CX + (hash(i, 1) - 0.5) * 7.6 * T, Y - 6 - q * 95, 13 + q * 26, 0, TAU);
    c.fill();
  }
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 12;
  c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i <= 20; i++) c.lineTo(CX + (i / 10 - 1) * 3.6 * T, Y + Math.sin(i * 1.3 + t * 9) * 4 - 4);
  c.stroke();
}

// ---- 舟と2人 ----
/** こぐ動きの角度。0 で真横、- で前へ、+ で後ろへ */
function swing(cool: number): number {
  if (cool <= 0) return -0.18;
  const u = (K.gap - cool) / K.gap;
  return u < 0.45 ? lp(-0.62, 0.72, ease(u / 0.45)) : lp(0.72, -0.18, ease((u - 0.45) / 0.55));
}
function moodOf(s: Kawa, i: number): 'normal' | 'happy' | 'scared' | 'dizzy' | 'angry' {
  if (s.stuck > 0) return s.stuck > 62 ? 'dizzy' : 'angry';
  if (s.hitT > 12) return 'dizzy';
  if (s.sink > 0 || heldBy(s, i) >= 0) return 'scared';
  if (s.y > 385) return 'scared';
  return s.combo >= 2 ? 'happy' : 'normal';
}
function boat(v: View, s: Kawa, p: Kawa, b: Pose, t: number, z = 1): void {
  const c = v.c;
  const X = CX + b.x * T;
  if (s.sink > 0) {
    sinking(v, s, X, t);
    return;
  }
  c.save();
  c.translate(X, BY);
  const hit = s.stop > 0 ? 1 : s.hitT > 28 ? (s.hitT - 28) / 12 : 0;
  if (s.stuck > 0) c.translate(Math.sin(t * 40) * Math.max(0, s.stuck - 60) * 0.2, 0);
  const wob = Math.sin(t * 2.6) * 0.02 + (s.hitT > 0 ? Math.sin(s.hitT * 0.8) * s.hitT * 0.008 : 0);
  c.rotate(b.th * D + wob);
  c.scale(z * (1 + hit * 0.16), z * (1 - hit * 0.2));
  const blink = s.inv > 0 && s.stuck === 0 && s.stop === 0 && s.hitT < 30 && Math.floor(s.inv / 4) % 2 === 1;
  // 船あし
  const sp = clamp(s.v / 5, 0, 1);
  c.lineCap = 'round';
  for (const d of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const q = (t * 1.6 + i / 3) % 1;
      c.strokeStyle = fade(PAL.paperL, (1 - q) * (0.25 + sp * 0.6));
      c.lineWidth = 6 * (1 - q) + 2;
      c.beginPath();
      c.moveTo(d * (BW * 0.42 + q * 14), BL * 0.32 + q * 20);
      c.quadraticCurveTo(d * (BW * 0.5 + q * 30), BL * 0.55 + q * 30, d * (BW * 0.55 + q * 46), BL * 0.7 + q * 54);
      c.stroke();
    }
  c.fillStyle = 'rgba(14,30,70,0.28)';
  c.beginPath();
  c.ellipse(5, 9, BW * 0.56, BL * 0.53, 0, 0, TAU);
  c.fill();
  // 櫂
  for (const i of [0, 1]) {
    const d = i ? 1 : -1;
    const cool = Math.max(0, s.cool[i] - (p.cool[i] === s.cool[i] + 1 ? v.a - 1 : 0));
    const held = heldBy(s, i) >= 0;
    let a = held ? Math.sin(t * 22) * 0.12 + 0.1 : swing(cool);
    const pole = s.pole[i] / 12;
    if (pole > 0) a = lp(a, 0.95, pole);
    c.save();
    c.translate(d * BW * 0.4, 6);
    c.scale(d, 1);
    c.rotate(a);
    if (cool > 14 || pole > 0.5) {
      c.fillStyle = fade(PAL.paperL, 0.8);
      c.beginPath();
      c.ellipse(52, 10, 14 + (30 - cool) * 0.7, 9, 0, 0, TAU);
      c.fill();
    }
    oar(c, 58, COL[i]);
    c.restore();
  }
  c.globalAlpha = blink ? 0.45 : 1;
  boatHull(c, v.px, s.planks);
  c.globalAlpha = 1;
  // 2人
  for (const i of [0, 1] as const) {
    const d = i ? 1 : -1;
    const cool = s.cool[i];
    const pull = cool > 16 ? Math.sin(((30 - cool) / 14) * Math.PI) : 0;
    c.save();
    c.translate(d * 16, i ? 26 : 12);
    c.rotate(-(b.th * D) * 0.65);
    const act = s.hitT > 8 ? 'panic' : heldBy(s, i) >= 0 ? 'hang' : cool > 14 ? 'push' : 'sit';
    hero(v, i, 0, 14 + pull * 3, { face: d as 1 | -1, act, scale: 1.42, mood: moodOf(s, i), t, squash: s.stop ? -0.6 : pull * 0.25, angle: pull * d * -0.22 });
    c.restore();
  }
  c.restore();
}
/** 沈没。まっ二つに割れ、2人は逆さに刺さって足だけ出る */
function sinking(v: View, s: Kawa, X: number, t: number): void {
  const c = v.c;
  const k = 118 - s.sink + v.a;
  const q = clamp(k / 34);
  c.save();
  c.translate(X, BY);
  if (q < 1)
    for (const d of [-1, 1]) {
      c.save();
      c.translate(d * q * 34, q * 10);
      c.rotate(d * q * 0.7);
      c.scale(1 - q * 0.5, 1 - q * 0.5);
      c.globalAlpha = 1 - q * q;
      c.beginPath();
      c.rect(d > 0 ? 0 : -60, -90, 60, 180);
      c.clip();
      boatHull(c, v.px, 0);
      c.restore();
    }
  c.globalAlpha = 1;
  for (const i of [0, 1] as const) {
    const d = i ? 1 : -1;
    const x = d * lp(16, 46, q);
    if (q < 0.55) {
      const a = q / 0.55;
      hero(v, i, x, 20 - Math.sin(a * Math.PI) * 80, { act: 'panic', mood: 'scared', scale: 1.7, angle: a * d * Math.PI, t });
    } else legs(v, i, x * 1.1, 22, 2.3, t, clamp((k - 20) / 8));
  }
  c.restore();
}
/** 逆さに刺さって、足だけ水から出ている */
export function legs(v: View, i: 0 | 1, x: number, y: number, z: number, t: number, k: number): void {
  const c = v.c;
  const bob = Math.sin(t * 3 + i * 2) * 3;
  for (let j = 0; j < 2; j++) {
    const q = (t * 0.7 + j * 0.5 + i * 0.25) % 1;
    c.strokeStyle = fade(PAL.paperL, 1 - q);
    c.lineWidth = 3.5;
    c.beginPath();
    c.ellipse(x, y, (12 + q * 26) * z * 0.7, (5 + q * 9) * z * 0.7, 0, 0, TAU);
    c.stroke();
  }
  const up = (1 - k) * 26 * z - bob;
  c.save();
  c.beginPath();
  c.rect(x - 60 * z, y - 90 * z, 120 * z, 90 * z);
  c.clip();
  c.translate(x, y + up);
  c.rotate(Math.sin(t * 4 + i * 2) * 0.1);
  c.scale(z, z);
  c.lineCap = 'round';
  for (const pass of [0, 1])
    for (const d of [-1, 1]) {
      // ばたばたする足と、下駄
      const a = -Math.PI / 2 + d * 0.3 + Math.sin(t * 11 + (d > 0 ? Math.PI : 0) + i) * 0.3;
      c.save();
      c.translate(d * 5, -7);
      c.rotate(a);
      c.strokeStyle = pass ? (i ? PAL.zure : PAL.michi) : PAL.paperL;
      c.lineWidth = pass ? 7.5 : 11;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(19, 0);
      c.stroke();
      if (pass) {
        c.strokeStyle = i ? PAL.zureL : PAL.michiL;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(4, d < 0 ? -1.6 : 1.6);
        c.lineTo(17, d < 0 ? -1.6 : 1.6);
        c.stroke();
      }
      const g = pass ? 0 : 1.8;
      c.fillStyle = pass ? PAL.woodL : PAL.paperL;
      c.fillRect(22 - g, -8 - g, 4 + g * 2, 17 + g * 2);
      c.fillStyle = pass ? PAL.woodD : PAL.paperL;
      c.fillRect(26 - g * 0.2, -5 - g, 4 + g, 3 + g * 2);
      c.fillRect(26 - g * 0.2, 3 - g, 4 + g, 3 + g * 2);
      c.restore();
    }
  for (const g of [2, 0]) {
    c.fillStyle = g ? PAL.paperL : i ? PAL.gold : PAL.indigo;
    c.beginPath();
    c.moveTo(-16 - g, 30);
    c.lineTo(-13 - g, -4 - g);
    c.quadraticCurveTo(0, -13 - g, 13 + g, -4 - g);
    c.lineTo(16 + g, 30);
    c.fill();
  }
  c.fillStyle = i ? PAL.goldD : PAL.paper;
  for (let j = 0; j < 4; j++) c.fillRect(-12 + j * 6.5, j % 2 ? 1 : -4, 4, 4);
  c.restore();
}
function kappas(v: View, s: Kawa, b: Pose, t: number): void {
  const c = v.c;
  s.kappa.forEach((k, n) => {
    const side = KAPPA[n][1];
    const d = side ? 1 : -1;
    if (k.st === 0 || k.st === 5 || s.sink > 0) return;
    const X = CX + b.x * T;
    const hx = X + Math.cos(b.th * D) * d * 78;
    const hy = BY + Math.sin(b.th * D) * d * 78 + 8;
    let x = hx;
    let y = hy;
    let a = 0;
    let z = 0.92;
    let deep = 0;
    const kt = k.t + v.a;
    if (k.st === 1) {
      const q = ease(kt / K.grab);
      x = lp(X + d * 210, hx, q);
      y = lp(BY - 190, hy, q);
      deep = 1 - clamp((q - 0.55) / 0.3);
      a = Math.sin(kt * 0.3) * 0.1;
    } else if (k.st === 2) {
      a = Math.sin(t * 20) * 0.08;
      x += Math.sin(t * 9) * 3;
    } else if (k.st === 3) {
      const q = kt / 60;
      x += d * q * 300;
      y -= Math.sin(clamp(q) * Math.PI * 0.8) * 230;
      a = d * q * 11;
      z = 0.92 + q * 0.5;
    } else {
      const q = kt / 60;
      x += d * q * 120;
      y += q * 60;
      deep = q;
    }
    c.save();
    c.translate(x, y);
    if (k.st !== 3) {
      c.fillStyle = fade(PAL.paperL, 0.75);
      c.beginPath();
      c.ellipse(0, 26, 46 + Math.sin(t * 6) * 3, 16, 0, 0, TAU);
      c.fill();
    }
    c.rotate(a);
    c.scale(z, z);
    if (deep > 0) {
      c.beginPath();
      c.rect(-70, -70, 140, 100);
      c.clip();
      c.translate(0, deep * 40);
    }
    kappa(c, v.px, k.st === 3 || (k.st === 2 && k.hp === 1 && s.waterT[1 - side] > 16) ? 1 : k.st === 4 ? 2 : 0);
    c.restore();
    if (k.st === 1 && deep > 0.3) text(c, '!', x, y - 44, { size: 34, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 7 });
  });
  // 飛んでいく水
  for (const i of [0, 1]) {
    if (s.shot[i] <= 0) continue;
    const d = i ? -1 : 1;
    const q = 1 - (s.shot[i] - v.a) / K.fly;
    const X = CX + b.x * T - d * 20 + d * q * 100;
    const Y = BY - 6 - Math.sin(q * Math.PI) * 34;
    for (let j = 0; j < 6; j++) {
      c.fillStyle = j % 2 ? PAL.waterL : PAL.paperL;
      c.beginPath();
      c.arc(X - d * j * 9, Y + Math.sin(j * 2.1) * 7 + j * 2, 12 - j * 1.4, 0, TAU);
      c.fill();
    }
  }
}

// ---- 洞窟の闇 ----
let edge: HTMLCanvasElement | null = null;
whenLost(() => (edge = null));
/** 自分の側だけが見える。境目は舟の真ん中 */
function dark(v: View, b: Pose, t: number): void {
  const k = ease((b.y - 270) / 5) * (1 - ease((b.y - 349) / 4));
  if (k <= 0) return;
  const c = v.c;
  const X = CX + b.x * T;
  c.save();
  c.globalAlpha = k;
  if (v.me < 0) {
    c.fillStyle = fade('#0c0920', 0.35);
    c.fillRect(200, 0, 560, 540);
    c.restore();
    return;
  }
  const d = v.me ? -1 : 1; // 闇のある側
  edge ??= bake(64, 2, 2, (q) => {
    const g = q.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(12,9,32,0)');
    g.addColorStop(1, 'rgba(12,9,32,0.985)');
    q.fillStyle = g;
    q.fillRect(0, 0, 64, 2);
  });
  c.save();
  c.translate(X - d * 26, 0);
  c.scale(d, 1);
  c.drawImage(edge, 0, 0, 64, 540);
  c.fillStyle = 'rgba(12,9,32,0.985)';
  c.fillRect(63.5, 0, 700, 540);
  c.restore();
  // 闇の中で光る目
  for (let i = 0; i < 6; i++) {
    const ey = 70 + ((i * 97 + b.y * T * 0.6) % 470);
    const ex = X + d * (110 + hash(i, 3) * 190);
    if (Math.sin(t * 1.3 + i * 2) < -0.2 || ex < 214 || ex > 746) continue;
    c.fillStyle = i % 2 ? PAL.goldL : PAL.redL;
    for (const e of [-8, 8]) {
      c.beginPath();
      c.ellipse(ex + e, ey, 4.5, Math.sin(t * 7 + i) > 0.96 ? 1 : 5.5, 0, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

// ---- 左右の大写し ----
const PW = 196;
const PH = 318;
const PY = 82;
function portrait(v: View, s: Kawa, i: 0 | 1, t: number): void {
  const c = v.c;
  const d = i ? 1 : -1;
  const x = i ? 960 - PW - 4 : 4;
  const mine = v.me < 0 || v.me === i;
  const held = heldBy(s, i) >= 0;
  const cool = s.cool[i];
  const u = (K.gap - cool) / K.gap;
  const pull = cool > 0 ? (u < 0.45 ? ease(u / 0.45) : 1 - ease((u - 0.45) / 0.55)) : 0;
  const pole = s.pole[i] / 12;
  const flash = cool > 24 ? (cool - 24) / 6 : 0;
  c.save();
  roundRect(c, x - 4, PY - 4, PW + 8, PH + 8, 20);
  c.fillStyle = mine && v.me >= 0 ? PAL.goldL : PAL.paperL;
  c.fill();
  roundRect(c, x, PY, PW, PH, 16);
  c.clip();
  spr(c, v.px, `大写し${i}`, PW, PH, x + PW / 2, PY + PH / 2, (k) => {
    k.fillStyle = i ? '#0f7f84' : '#d8432f';
    k.fillRect(-PW / 2, -PH / 2, PW, PH);
    k.fillStyle = pattern(k, i ? 'seigaiha' : 'asanoha', fade(i ? PAL.zureL : PAL.michiL, 0.32), 1.6);
    k.fillRect(-PW / 2, -PH / 2, PW, PH);
    k.fillStyle = fade(COLX[i], 0.35);
    k.fillRect(-PW / 2, 30, PW, PH);
  });
  if (flash > 0) {
    c.fillStyle = fade(PAL.paperL, flash * 0.6);
    c.fillRect(x, PY, PW, PH);
  }
  // 勢いの線
  if (pull > 0.2) {
    c.strokeStyle = fade(PAL.paperL, pull * 0.6);
    c.lineWidth = 5;
    for (let j = 0; j < 7; j++) {
      const yy = PY + 26 + j * 34;
      const o = ((t * 900 + j * 71) % 260) - 40;
      c.beginPath();
      c.moveTo(x + o, yy);
      c.lineTo(x + o + 50, yy);
      c.stroke();
    }
  }
  const hx = x + PW / 2 - d * 16;
  const base = PY + PH - 34;
  const shake = s.hitT > 14 ? Math.sin(s.hitT * 2.3) * (s.hitT - 14) * 0.5 : held ? Math.sin(t * 31) * 4 : 0;
  const act = s.sink > 0 || s.hitT > 14 ? 'panic' : held || pole > 0.3 ? 'brace' : pull > 0.25 ? 'push' : 'idle';
  hero(v, i, hx + shake - d * pull * 20 + d * pole * 16, base + pull * 6, {
    face: d as 1 | -1, scale: 5, act, mood: moodOf(s, i), t, angle: -d * pull * 0.3 + d * pole * 0.2 + (held ? d * 0.14 : 0),
    squash: s.stop > 0 ? -0.8 : s.hitT > 24 ? 0.4 : pull * 0.3, look: [d * 0.6, 0.2],
  });
  // 舟べり
  c.fillStyle = PAL.woodX;
  c.fillRect(x, PY + PH - 62, PW, 62);
  c.fillStyle = PAL.wood;
  c.fillRect(x, PY + PH - 62, PW, 26);
  c.fillStyle = PAL.woodL;
  c.fillRect(x, PY + PH - 62, PW, 8);
  // 水
  c.fillStyle = PAL.water;
  c.beginPath();
  c.moveTo(x, PY + PH);
  for (let q = 0; q <= PW; q += 14) c.lineTo(x + q, PY + PH - 26 + Math.sin(q * 0.09 + t * 4) * 4);
  c.lineTo(x + PW, PY + PH);
  c.fill();
  // 櫂と、にぎる手
  c.save();
  c.translate(hx + d * 28 - d * pull * 8, PY + PH - 92);
  c.scale(d, 1);
  const ang = held ? 0.72 + Math.sin(t * 24) * 0.05 : lp(lp(0.25, 1.12, pull), 1.35, pole);
  c.rotate(ang);
  oar(c, 124, COL[i], 2.3);
  for (const hq of [-26, 14]) {
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(hq, 0, 17, 0, TAU);
    c.fill();
    c.fillStyle = COL[i];
    c.beginPath();
    c.arc(hq, 0, 13.5, 0, TAU);
    c.fill();
  }
  c.restore();
  if (held) {
    c.save();
    c.translate(x + (i ? PW - 44 : 44), PY + PH - 34 + Math.sin(t * 24) * 4);
    c.rotate(-d * 0.2);
    c.scale(1.12, 1.12);
    const n = heldBy(s, i);
    kappa(c, v.px, s.kappa[n].hp === 1 && s.waterT[1 - i] > 16 ? 1 : 0);
    c.restore();
  }
  // しぶき
  if (cool > 6 && u > 0.12 && !held) {
    const q = (u - 0.12) / 0.7;
    for (let j = 0; j < 9; j++) {
      const a = -0.4 - (j / 8) * 2.3;
      c.fillStyle = fade(j % 3 ? PAL.waterL : PAL.paperL, clamp(1.4 - q * 1.4));
      c.beginPath();
      c.arc(x + (i ? PW - 40 : 40) + Math.cos(a) * q * 110, PY + PH - 26 + Math.sin(a) * q * 120 + q * q * 90, 10 * (1.2 - q * 0.6) * (0.6 + hash(j, 2) * 0.7), 0, TAU);
      c.fill();
    }
  }
  if (s.wet[i] > 0) {
    c.fillStyle = fade(PAL.waterL, 0.45 * clamp(s.wet[i] / 20));
    c.fillRect(x, PY, PW, PH);
  }
  c.restore();
  // 名札
  c.fillStyle = COLX[i];
  roundRect(c, x + 8, PY + 8, PW - 16, 28, 9);
  c.fill();
  text(c, v.names[i], x + PW / 2, PY + 23, { size: 16, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: PW - 30 });
  const ky = PY + PH + 4;
  if (mine) {
    const other = heldBy(s, 1 - i) >= 0;
    const say = held ? '櫂が…!' : other ? '水をかけろ!' : 'こぐ';
    const key = held ? '' : other ? 'C' : 'A';
    const hot = other || (!held && s.f < 300);
    panel(c, x + 14, ky - 8, PW - 28, 44, { kind: 'dark', r: 14 });
    const kw = key ? keycap(c, keyOf(key, i), x + 26, ky + 14, { size: 27, hot, press: cool > 22 ? 1 : 0 }) : 0;
    text(c, say, key ? x + 34 + kw : x + PW / 2, ky + 14, { size: other ? 19 : 22, font: 'head', align: key ? 'left' : 'center', base: 'middle', color: other || held ? PAL.goldL : PAL.paperL, max: key ? PW - 56 - kw : PW - 50 });
  }
}
/** 画面についた水滴 */
function drops(v: View, s: Kawa): void {
  for (const i of [0, 1] as const) {
    if (s.wet[i] <= 0 || (v.me >= 0 && v.me !== i)) continue;
    const c = v.c;
    const x0 = v.me < 0 && i ? 480 : 0;
    const w = v.me < 0 ? 480 : 960;
    const k = 1 - (s.wet[i] - v.a) / 60;
    c.save();
    c.beginPath();
    c.rect(x0, 0, w, 540);
    c.clip();
    c.fillStyle = fade(PAL.waterL, 0.25 * (1 - k));
    c.fillRect(x0, 0, w, 540);
    const n = v.me < 0 ? 9 : 16;
    for (let j = 0; j < n; j++) {
      const r = 30 + hash(j, 21) * 54;
      const x = x0 + ((j + 0.2 + hash(j, 22) * 0.6) / n) * w;
      const y = 60 + hash(j, 23) * 400 + k * k * (90 + hash(j, 24) * 260);
      const z = Math.min(1, k * 9) * (1 - ease((k - 0.7) / 0.3) * 0.6);
      c.save();
      c.globalAlpha = clamp((1 - k) * 3.2);
      c.translate(x, y);
      c.scale((z * r) / 60, (z * r) / 60);
      spr(c, v.px, '水滴', 150, 170, 0, 0, (q) => {
        q.fillStyle = fade(PAL.waterL, 0.78);
        q.beginPath();
        q.moveTo(0, -78);
        q.bezierCurveTo(14, -40, 60, -20, 60, 22);
        q.bezierCurveTo(60, 60, 30, 76, 0, 76);
        q.bezierCurveTo(-30, 76, -60, 60, -60, 22);
        q.bezierCurveTo(-60, -20, -14, -40, 0, -78);
        q.fill();
        q.strokeStyle = fade(PAL.paperL, 0.95);
        q.lineWidth = 5;
        q.stroke();
        q.fillStyle = fade(PAL.water, 0.55);
        q.beginPath();
        q.ellipse(10, 34, 40, 32, 0, 0, TAU);
        q.fill();
        q.fillStyle = PAL.white;
        q.beginPath();
        q.ellipse(-26, 2, 9, 19, 0.4, 0, TAU);
        q.fill();
      });
      c.restore();
    }
    c.restore();
  }
}
/** 左下に船板、右下に桃と、滝までの道のり */
function meters(v: View, s: Kawa): void {
  const c = v.c;
  panel(c, 8, 448, 188, 82, { kind: 'dark', r: 14 });
  text(c, '船板', 22, 466, { size: 14, base: 'middle', color: fade(PAL.paperL, 0.8) });
  const bump = s.hitT > 20 ? Math.sin(s.hitT * 2) * 4 : 0;
  for (let i = 0; i < 5; i++) {
    const on = i < s.planks;
    const x = 22 + i * 33;
    c.fillStyle = on ? (s.planks === 1 ? PAL.redL : PAL.woodL) : fade(PAL.paperL, 0.13);
    roundRect(c, x + (on ? 0 : bump), 480, 27, 38, 5);
    c.fill();
    if (on) {
      c.fillStyle = fade(PAL.woodD, 0.55);
      c.fillRect(x + 5, 490, 17, 2.5);
      c.fillRect(x + 8, 503, 14, 2.5);
    }
  }
  panel(c, 764, 448, 188, 82, { kind: 'dark', r: 14 });
  peach(c, v.px, 790, 472, 0.78);
  text(c, `${s.peach}`, 812, 473, { size: 23, font: 'head', base: 'middle', color: PAL.paperL });
  text(c, '滝まで', 940, 473, { size: 13, align: 'right', base: 'middle', color: fade(PAL.paperL, 0.8) });
  const k = clamp(s.y / GOAL);
  c.fillStyle = fade(PAL.paperL, 0.18);
  roundRect(c, 780, 502, 156, 9, 4.5);
  c.fill();
  c.fillStyle = PAL.water;
  roundRect(c, 780, 502, Math.max(9, 156 * k), 9, 4.5);
  c.fill();
  for (const h of HEADS.slice(1)) {
    c.fillStyle = s.y >= h.y ? PAL.goldL : fade(PAL.paperL, 0.5);
    c.beginPath();
    c.arc(780 + 156 * (h.y / GOAL), 506.5, 4, 0, TAU);
    c.fill();
  }
  c.fillStyle = PAL.red;
  c.beginPath();
  const bx = 780 + 156 * k;
  c.moveTo(bx - 9, 497);
  c.lineTo(bx + 9, 497);
  c.lineTo(bx + 5, 506);
  c.lineTo(bx - 5, 506);
  c.fill();
}
/** 滝の手前。向きと勢いの目安 */
function aimFan(v: View, s: Kawa, b: Pose): void {
  if (b.y < 368 || s.sink > 0) return;
  const c = v.c;
  const X = CX + b.x * T;
  const a = Math.abs(b.th);
  const good = a <= 15 && s.v >= 3;
  const k = clamp((b.y - 368) / 4);
  c.save();
  c.globalAlpha = k;
  c.translate(X, BY);
  for (const [w, col, al] of [[30, PAL.paperL, 0.2], [15, PAL.goldL, 0.42]] as const) {
    c.fillStyle = fade(col, al);
    c.beginPath();
    c.moveTo(0, -40);
    c.arc(0, 0, 225, -Math.PI / 2 - w * D, -Math.PI / 2 + w * D);
    c.closePath();
    c.fill();
  }
  c.rotate(b.th * D);
  c.fillStyle = good ? PAL.gold : a <= 15 ? PAL.paperL : PAL.redL;
  c.strokeStyle = PAL.ink;
  c.lineWidth = 5;
  c.lineJoin = 'round';
  c.beginPath();
  for (const [x, y] of [[-9, -84], [-9, -176], [-24, -176], [0, -214], [24, -176], [9, -176], [9, -84]]) c.lineTo(x, y);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
  c.globalAlpha = k;
  const say = a > 15 ? 'まっすぐ!' : s.v < 3 ? 'もっとこげ!' : 'そのまま!!';
  text(c, say, 480, 52, { size: 36, font: 'head', align: 'center', base: 'middle', color: good ? PAL.goldL : PAL.paperL, stroke: good ? PAL.goldD : PAL.ink, strokeW: 8 });
  c.globalAlpha = 1;
}

// ---- 滝の場面 ----
function sheet(c: C2, t: number): void {
  // 落ちる水
  c.fillStyle = PAL.water;
  c.fillRect(0, 238, 200, 30);
  c.fillStyle = PAL.waterL;
  c.fillRect(0, 238, 200, 7);
  c.beginPath();
  c.moveTo(178, 240);
  c.quadraticCurveTo(262, 244, 270, 330);
  c.lineTo(276, 470);
  c.lineTo(188, 470);
  c.lineTo(178, 262);
  c.fillStyle = PAL.water;
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 16; i++) {
    const x = 184 + i * 6;
    const y = ((t * 420 + hash(i, 3) * 300) % 330) + 180;
    c.fillStyle = fade(i % 3 ? PAL.waterL : PAL.paperL, 0.85);
    c.fillRect(x, y, 4.5, 60 + hash(i, 4) * 60);
  }
  c.restore();
  for (let i = 0; i < 14; i++) {
    const q = (t * 0.9 + i / 14) % 1;
    c.fillStyle = fade(PAL.paperL, 0.8 * (1 - q));
    c.beginPath();
    c.arc(232 + (hash(i, 5) - 0.5) * 120, 462 - q * 34, 12 + q * 20, 0, TAU);
    c.fill();
  }
}
/** 横から見た舟 */
function sideBoat(c: C2, px: number): void {
  spr(c, px, '横の舟', 250, 100, 0, 0, (k) => {
    const h = (g: number): void => {
      k.beginPath();
      k.moveTo(-98 - g, -20 - g);
      k.lineTo(74, -20 - g);
      k.quadraticCurveTo(100, -28 - g, 114 + g, -44 - g);
      k.quadraticCurveTo(108 + g, 14, 62, 30 + g);
      k.lineTo(-74, 30 + g);
      k.quadraticCurveTo(-98 - g, 14, -98 - g, -20 - g);
      k.closePath();
    };
    h(5);
    k.fillStyle = PAL.paperL;
    k.fill();
    h(0);
    k.fillStyle = PAL.wood;
    k.fill();
    k.save();
    k.clip();
    k.fillStyle = PAL.woodL;
    k.fillRect(-120, -50, 260, 40);
    k.fillStyle = PAL.woodD;
    k.fillRect(-120, 10, 260, 30);
    k.fillStyle = PAL.red;
    k.fillRect(-120, -8, 260, 7);
    k.restore();
  });
}
function finale(v: View, s: Kawa): void {
  const c = v.c;
  const t = v.time;
  const f = s.fall.t - 1 + v.a;
  const kind = s.fall.kind;
  fallScene(c, v.px);
  if (kind === 2) {
    const FW = [[330, 96, 96, 70, PAL.redL], [800, 110, 112, 84, PAL.zureL], [560, 60, 90, 104, PAL.pink], [880, 230, 80, 122, PAL.gold], [410, 200, 86, 140, PAL.zureL], [720, 70, 120, 160, PAL.michiL], [300, 150, 90, 186, PAL.goldL], [860, 120, 110, 206, PAL.pink], [120, 110, 90, 222, PAL.zureL], [640, 90, 100, 246, PAL.redL]] as const;
    for (const [x, y, r, at0, col] of FW) firework(c, x, y, r, (f - at0) / 46, col);
  }
  sheet(c, t);
  const q = clamp((f - FIN.cut) / (FIN.land - FIN.cut));
  const landed = f >= FIN.land;
  let x: number;
  let y: number;
  let a: number;
  if (kind === 2) {
    // 月の前で、いっとき止まって見える
    const u = q + 0.09 * Math.sin(q * TAU);
    x = lp(150, 740, u);
    y = lp(214, 440, u) - Math.sin(u * Math.PI) * 96;
    a = landed ? 0.5 * Math.exp(-(f - FIN.land) / 9) * Math.cos((f - FIN.land) * 0.3) : lp(-0.42, 0.5, u);
  } else if (kind === 1) {
    x = lp(150, 590, q);
    y = 214 - Math.sin(clamp(q * 1.5) * Math.PI) * 34 + ease((q - 0.25) / 0.75) * 226;
    a = lp(-0.1, 1.05, q) * (landed ? 0 : 1);
  } else {
    x = lp(150, 430, q);
    y = 214 + q * q * 226 - Math.sin(clamp(q * 2) * Math.PI) * 24;
    a = q * Math.PI * 3;
  }
  const after = f - FIN.land;
  if (landed) y = 440 + Math.sin(t * 3) * 4 - Math.max(0, Math.sin(clamp(after / 16) * Math.PI)) * 18;
  if (!landed && f >= FIN.cut) {
    // 尾を引くしぶき
    for (let i = 1; i < 13; i++) {
      const w = clamp(q - i * 0.02);
      const u = kind === 2 ? w + 0.09 * Math.sin(w * TAU) : w;
      const tx = lp(150, kind === 2 ? 740 : kind ? 590 : 430, u) - 40;
      const ty = kind === 2 ? lp(214, 440, u) - Math.sin(u * Math.PI) * 96 : lp(214, y, clamp(w / (q || 1)));
      c.fillStyle = fade(i % 2 ? PAL.waterL : PAL.paperL, 0.8 * (1 - i / 13));
      c.beginPath();
      c.arc(tx, ty + 30 + Math.sin(i * 2.2) * 12, 13 - i * 0.7, 0, TAU);
      c.fill();
    }
  }
  const zoom = kind === 2 ? 1 + 0.3 * Math.sin(q * Math.PI) : 1;
  if (kind === 0 && landed) {
    // ひっくり返った舟と、4本の足
    c.save();
    c.translate(x + 20, 446 + Math.sin(t * 2.4) * 4);
    c.rotate(Math.PI + Math.sin(t * 2) * 0.05);
    sideBoat(c, v.px);
    c.restore();
    c.fillStyle = fade(PAL.indigoL, 0.85);
    c.beginPath();
    c.ellipse(x + 20, 476, 132, 13, 0, 0, TAU);
    c.fill();
    legs(v, 0, x - 140, 474, 3.4, t, clamp(after / 9));
    legs(v, 1, x + 196, 478, 3.4, t, clamp((after - 6) / 9));
  } else {
    if (f < FIN.cut) {
      x = lp(-40, 150, f / FIN.cut);
      y = 214;
      a = 0;
    }
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(zoom, zoom);
    for (const i of [1, 0] as const) {
      const act = kind === 2 ? 'cheer' : landed ? 'sad' : f < FIN.cut ? 'push' : 'panic';
      const mood = kind === 2 ? 'happy' : landed ? 'dizzy' : 'scared';
      const hop = kind === 2 && !landed ? -16 - 12 * Math.sin(q * Math.PI) : 0;
      const out = kind === 0 ? Math.sin(q * Math.PI) * 46 : 0;
      hero(v, i, i ? -48 : 26, -8 + hop - out, { face: 1, scale: 2.7, act, mood, t: t + i * 0.13, angle: kind === 0 ? out * 0.02 * (i ? -1 : 1) : 0 });
    }
    sideBoat(c, v.px);
    c.restore();
    if (landed) {
      c.fillStyle = fade(PAL.indigoL, 0.85);
      c.beginPath();
      c.ellipse(x, 474, 128, 14, 0, 0, TAU);
      c.fill();
    }
  }
  // 着水のしぶき
  if (landed && after < 40) {
    const w = after / 40;
    const big = [0.8, 1.15, 1.5][kind];
    for (let i = 0; i < 26; i++) {
      const aa = -0.25 - (i / 25) * 2.65;
      const r = (90 + hash(i, 9) * 150) * big;
      const g = 1 - (1 - w) * (1 - w);
      c.fillStyle = fade(i % 3 ? PAL.waterL : PAL.paperL, clamp((1 - w) * 2));
      c.beginPath();
      c.arc(x + Math.cos(aa) * r * g, 462 + Math.sin(aa) * r * g + w * w * 150, (9 + hash(i, 10) * 15) * (1.1 - w * 0.6), 0, TAU);
      c.fill();
    }
  }
  // 点を数える
  if (f >= FIN.tally) {
    const k = f - FIN.tally;
    const slide = 1 - ease(k / 10);
    c.save();
    c.translate(0, -slide * 260);
    panel(c, 336, 84, 330, 214, { kind: 'paper', r: 18 });
    const rows: [string, string, number][] = [
      ['桃', `${s.peach} × 10`, s.peach * 10],
      ['残った船板', `${s.planks} × 100`, s.planks * 100],
      [['滝  ひっくり返った', '滝  なんとか着水', '滝  大ジャンプ!'][kind], '', s.fall.pts],
    ];
    if (s.sunk) rows.push([`沈没  ${s.sunk}回`, '', -s.sunk * 100]);
    rows.forEach(([n, m, p], i) => {
      if (k < i * 24) return;
      const z = 1 + 0.5 * (1 - ease((k - i * 24) / 9));
      const yy = 116 + i * (rows.length > 3 ? 32 : 38);
      text(c, n, 358, yy, { size: 17, base: 'middle', color: PAL.ink, max: 150 });
      if (m) text(c, m, 556, yy, { size: 15, align: 'right', base: 'middle', color: PAL.inkL });
      c.save();
      c.translate(644, yy);
      c.scale(z, z);
      text(c, `${p}`, 0, 0, { size: 23, font: 'head', align: 'right', base: 'middle', color: p < 0 ? PAL.redD : p ? PAL.michiD : PAL.stoneD });
      c.restore();
    });
    if (k > 80) {
      const z = 1 + 0.6 * (1 - ease((k - 80) / 10));
      c.fillStyle = PAL.paperX;
      c.fillRect(358, 240, 286, 2);
      c.save();
      c.translate(644, 268);
      c.scale(z, z);
      text(c, `${Math.max(0, score(s) + s.planks * 100)}点`, 0, 0, { size: 33, font: 'head', align: 'right', base: 'middle', color: PAL.michi, stroke: PAL.paperL, strokeW: 5 });
      c.restore();
    }
    c.restore();
  }
}

export function draw(v: View, s: Kawa, p: Kawa): void {
  const c = v.c;
  const t = v.time;
  const jump = Math.abs(s.y - p.y) > 1.2 || Math.abs(s.x - p.x) > 1.2;
  const b: Pose = jump ? s : { x: lp(p.x, s.x, v.a), y: lp(p.y, s.y, v.a), th: lp(p.th, s.th, v.a) };
  if (s.fall.t >= FIN.cut) {
    finale(v, s);
    v.parts.draw(c, 'back');
    v.parts.draw(c, 'front');
    hudScore(v, Math.max(0, score(s) + (s.fall.t > FIN.tally + 24 ? s.planks * 100 : 0)), MARKS, { unit: '点' });
    if (s.fall.t < FIN.cut + 5) {
      c.fillStyle = fade(PAL.paperL, 1 - (s.fall.t - FIN.cut) / 5);
      c.fillRect(0, 0, 960, 540);
    }
    drawPops(v);
    return;
  }
  // 落ち口では、舟が宙へせり出す
  const go = s.fall.t > 0 ? s.fall.t + v.a : 0;
  if (go) b.y = s.y + go * 0.1;
  c.fillStyle = PAL.night;
  c.fillRect(0, 0, 960, 540);
  c.save();
  c.beginPath();
  c.rect(200, 0, 560, 540);
  c.clip();
  field(v, s, b, t);
  c.save();
  c.translate(CX, BY + b.y * T);
  v.parts.draw(c, 'back');
  c.restore();
  dark(v, b, t);
  aimFan(v, s, b);
  kappas(v, s, b, t);
  boat(v, s, p, b, t, 1 + go * 0.018);
  above(v, s, b.y, t);
  c.save();
  c.translate(CX, BY + b.y * T);
  v.parts.draw(c, 'front');
  c.restore();
  // 川と両わきの境目
  c.fillStyle = PAL.ink;
  c.fillRect(200, 0, 4, 540);
  c.fillRect(756, 0, 4, 540);
  c.restore();
  spr(c, v.px, 'わき', 200, 540, 100, 270, side);
  spr(c, v.px, 'わき', 200, 540, 860, 270, side);
  portrait(v, s, 0, t);
  portrait(v, s, 1, t);
  meters(v, s);
  if (s.stuck > 0 && s.stuck < 64) {
    const X = CX + b.x * T;
    bubble(c, X - 104, BY - 66, 'だから右!', { who: 0 });
    if (s.stuck < 44) bubble(c, X + 104, BY - 66, 'いや左!', { who: 1 });
  }
  drops(v, s);
  // 記録は、わきの柱に収まる大きさで
  c.save();
  c.scale(0.79, 0.79);
  c.translate(-12, 4);
  hudScore(v, Math.max(0, score(s)), MARKS, { unit: '点' });
  c.restore();
  hudTime(v, K.limit - s.f);
  if (s.sec > 0 && s.secT < 70 && !s.sink) banner(v, HEADS[s.sec].name, s.secT, 70, { y: 150, color: PAL.zure, sub: ['', '岩に気をつけろ', '相方の河童を水で落とせ', '左か右か、声をかけて決めろ', '見えるのは自分の側だけ', '2人でまっすぐ飛べ!'][s.sec] });
  if (s.sink > 0 && s.sink < 14) wipe(c, 1 - s.sink / 14);
  if (s.inv > 74 && s.planks === 3 && s.hitT === 0 && s.sunk) wipe(c, 1 + (90 - s.inv) / 16);
  drawPops(v);
}
const side = (k: C2): void => {
  k.fillStyle = '#241d3f';
  k.fillRect(-100, -270, 200, 540);
  k.fillStyle = pattern(k, 'asanoha', fade(PAL.purple, 0.28), 1.3);
  k.fillRect(-100, -270, 200, 540);
};

// ---- 出来事 → 音・言葉・粒 ----
registerPart('kawa_pop', (k, x, y, a = 1) => {
  k.ring(x, y, 36, PAL.pink, 0.3, 5);
  for (let i = 0; i < 6; i++) {
    const p = k.add('drop', i % 2 ? '#f7768e' : PAL.goldL, x, y, 0.45);
    k.shoot(p, (i / 6) * TAU + k.r(-0.2, 0.2), k.r(120, 210));
    p.g = 300;
    p.size = 0.5 + a * 0.05;
  }
});
registerSfx('kawa_oar', (k) => {
  k.creak({ f: 210, dur: 0.12, vol: 0.32 });
  k.noise({ f: [[0, 500], [0.05, 1700], [0.2, 700]], q: 0.7, dur: 0.24, a: 0.02, at: 0.03, vol: 1.5 });
}, { gap: 0.04 });
registerSfx('kawa_sync', (k, o) => {
  const n = Math.round((o.rate ?? 1) * 10) - 10;
  k.taiko({ kind: 'pon', rate: 1.1, vol: 0.7 });
  k.mallet({ kind: 'tekkin', f: k.deg(4 + n), vol: 0.55 });
  k.mallet({ kind: 'tekkin', f: k.deg(6 + n), at: 0.05, vol: 0.45 });
}, { vary: 0 });
registerSfx('kawa_rock', (k) => {
  k.taiko({ kind: 'oo', rate: 0.95, vol: 1.1 });
  k.bell({ kind: 'gong', rate: 1.5, vol: 0.5, dur: 0.8 });
  k.wood({ kind: 'moku', rate: 0.7, vol: 0.9 });
  k.grains({ kind: 'wood', dur: 0.4, n: 16, at: 0.03, vol: 0.7 });
}, { lv: 2, pri: 2 });
registerSfx('kawa_keke', (k) => {
  for (let i = 0; i < 4; i++) k.voice({ say: 'e', dur: 0.09, pitch: [[0, 520 - i * 30], [1, 380 - i * 20]], size: 0.6, growl: 0.35, at: i * 0.11, vol: 0.8 });
}, { gap: 0.3 });
registerSfx('kawa_peach', (k, o) => {
  const n = Math.round((o.rate ?? 1) * 10) - 10;
  k.mallet({ kind: 'mokkin', f: k.deg(5 + n), vol: 0.9 });
  k.tone({ f: [[0, 700], [0.05, 1500]], dur: 0.06, vol: 0.25 });
}, { vary: 0, gap: 0.02 });
registerSfx('kawa_fall', (k) => {
  k.noise({ kind: 'lp', f: [[0, 500], [0.6, 3200], [1.6, 400]], dur: 1.7, a: 0.4, vol: 0.62 });
  k.flute({ f: k.deg(7), to: k.deg(12), dur: 0.9, at: 0.1, vol: 0.5 });
}, { pri: 3 });
registerSfx('kawa_boat', (k) => {
  k.creak({ f: 120, dur: 0.6, vol: 0.9 });
  k.grains({ kind: 'wood', dur: 0.6, n: 34, at: 0.1, vol: 1 });
  for (let i = 0; i < 6; i++) k.tone({ f: [[0, 220 - i * 14], [0.07, 420 - i * 20]], dur: 0.08, at: 0.5 + i * 0.13, vol: 0.6 });
}, { pri: 3 });

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const X = CX + x * T;
  const wx = x * T;
  const wy = -y * T;
  const P = v.parts;
  const sideX = (i: number): number => (i ? 858 : 102);
  switch (name) {
    case 'oar':
      snd('kawa_oar', sideX(a), { vol: v.me === a || v.me < 0 ? 0.9 : 0.6, rate: a ? 0.92 : 1.05 });
      break;
    case 'sync':
      snd('kawa_sync', X, { rate: 1 + Math.min(8, a) * 0.1, vol: 0.7 });
      if (a === 1 || a % 4 === 0) pop(v, a > 1 ? `息ぴったり ×${a}` : '息ぴったり', X, BY - 88, { color: PAL.goldL, edge: PAL.goldD, size: a > 1 ? 27 : 21, life: 0.6 });
      break;
    case 'held':
      snd('ui_error', sideX(a), { vol: 0.6 });
      pop(v, 'はなせ〜!', sideX(a), 200, { size: 26, color: PAL.goldL, tilt: a ? 0.1 : -0.1 });
      break;
    case 'pole': snd('brace', sideX(a), { vol: 0.7 }); break;
    case 'rock':
      snd('kawa_rock', X);
      snd(a ? 'voice_wow1' : 'voice_wow0', X, { vol: 0.8 });
      v.shake(15);
      P.emit('break', wx + (a ? 30 : -30), wy - 20, 1, 70);
      P.emit('splash', wx, wy, 1);
      pop(v, b === 1 ? 'あと1枚!!' : ['ゴツン!', 'ガゴン!', 'メキッ!'][Math.abs(Math.round(y)) % 3], X + (a ? 70 : -70), BY - 70, { size: 44, color: PAL.goldL, edge: PAL.redD, tilt: a ? 0.16 : -0.16, life: 0.9 });
      break;
    case 'sink':
      snd('kawa_boat', X);
      v.shake(20);
      P.emit('break', wx, wy, 1, 130);
      P.emit('splash', wx, wy, 2);
      pop(v, 'ち〜ん ぼつ', 480, 190, { size: 62, color: PAL.waterL, edge: PAL.indigoD, life: 1.6, tilt: -0.05 });
      pop(v, '−100', 480, 254, { size: 32, color: PAL.redL, life: 1.6 });
      break;
    case 'again': snd('respawn', X); break;
    case 'nose':
      snd('crumble', X);
      pop(v, 'グサッ', X, BY - 150, { size: 54, color: PAL.paperL, edge: PAL.redD, life: 1.1 });
      P.emit('leaf', 0, -ISLE.y0 * T - 160);
      P.emit('leaf', 0, -ISLE.y0 * T - 220);
      break;
    case 'pull':
      snd('spring', X);
      P.emit('splash', wx, wy, 1.2);
      break;
    case 'peach':
      snd('kawa_peach', X, { rate: 1 + Math.min(10, a - 1) * 0.1, vol: 0.8 });
      P.emit('kawa_pop', wx, wy, Math.min(a, 8));
      if (a >= 5 && a % 5 === 0) pop(v, `桃 ${a}連!`, X, BY - 110, { size: 28, color: '#ffc2c4', edge: '#a8234d' });
      break;
    case 'lamp':
      snd('lantern2', X);
      for (const d of [-1, 1]) P.emit('sparkle', (x + d * 5) * T, wy);
      if (b) pop(v, '船板 +1', 102, 440, { size: 26, color: PAL.strawL });
      break;
    case 'shot': snd('throw', sideX(a), { vol: 0.7 }); break;
    case 'wet':
      snd('splash', sideX(a), { vol: 0.8 });
      P.emit('splash', wx + (a ? 40 : -40), wy, 0.8);
      pop(v, 'ばしゃっ', sideX(a), 250, { size: 32, color: PAL.waterL, edge: PAL.indigoD });
      break;
    case 'kup': snd('kawa_keke', sideX(a), { vol: 0.7 }); break;
    case 'kgrab':
      snd('grab', sideX(a));
      snd('kawa_keke', sideX(a), { rate: 1.1 });
      v.shake(6);
      P.emit('splash', wx + (a ? 78 : -78), wy, 1);
      pop(v, 'ガシッ!', X + (a ? 100 : -100), BY - 56, { size: 34, color: PAL.leafL, edge: PAL.pine });
      break;
    case 'khit':
      snd('splash', sideX(a));
      snd('bonk', sideX(a));
      P.emit('splash', wx + (a ? 78 : -78), wy, 1);
      pop(v, 'もう一発!', X + (a ? 100 : -100), BY - 70, { size: 27, color: PAL.waterL, edge: PAL.indigoD });
      break;
    case 'kfly':
      snd('enemy_hit', sideX(a));
      snd('voice_yay' + a, sideX(a), { vol: 0.8 });
      v.shake(8);
      P.emit('splash', wx + (a ? 78 : -78), wy, 1.5);
      P.emit('star', wx + (a ? 78 : -78), wy - 30);
      pop(v, 'すっぽーん!', X + (a ? 90 : -90), BY - 100, { size: 38, color: PAL.goldL, edge: PAL.pine, life: 1 });
      break;
    case 'kbye':
      snd('kawa_keke', sideX(a), { rate: 0.7 });
      pop(v, 'あきた', X + (a ? 110 : -110), BY - 50, { size: 24, color: PAL.leafL, edge: PAL.pine });
      break;
    case 'lip': snd('kawa_fall', 300); break;
    case 'leap':
      v.shake(a === 2 ? 10 : 5);
      snd(a === 2 ? 'fanfare' : a ? 'voice_wow0' : 'voice_wow1', 300);
      if (a === 2) {
        pop(v, 'とんだ〜〜!!', 480, 470, { size: 58, color: PAL.goldL, edge: PAL.michiD, life: 1.6 });
        for (const at0 of [0, 1]) snd(`voice_yay${at0}`, 400);
      } else pop(v, a ? 'うわっ' : 'ひえ〜〜っ', 640, 96, { size: 44, color: PAL.paperL, edge: PAL.indigoD, life: 1.2, tilt: 0.1 });
      break;
    case 'dive':
      snd('splash', 640, { rate: 0.8 });
      snd(a === 2 ? 'boom' : 'land_hard', 640);
      v.shake(a === 2 ? 14 : 18);
      pop(v, ['ぶくぶく… 0点', 'ばしゃーん +150', '大ジャンプ! +300'][a], a === 2 ? 480 : 640, a === 2 ? 330 : 340, { size: a === 2 ? 46 : 38, color: a === 2 ? PAL.goldL : PAL.waterL, edge: a === 2 ? PAL.michiD : PAL.indigoD, life: 1.3 });
      if (a === 2) P.emit('confetti', 480, 60);
      break;
    case 'count1': snd('drum_ka', 480); break;
    case 'count2': snd('drum_ka', 480, { rate: 1.12 }); break;
    case 'count3': snd('drum_don', 480); break;
  }
}

/** 一覧の札の絵 */
export function icon(c: C2, r: number, t: number): void {
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  c.fillStyle = PAL.water;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.fillStyle = PAL.leaf;
  c.beginPath();
  c.ellipse(-r * 1.05, 0, r * 0.42, r * 1.2, 0.12, 0, TAU);
  c.ellipse(r * 1.05, 0, r * 0.42, r * 1.2, 0.12, 0, TAU);
  c.fill();
  c.strokeStyle = PAL.waterL;
  c.lineWidth = r * 0.07;
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const y = (((i * 0.45 - t * 0.6) % 2.2) + 2.2) % 2.2;
    c.beginPath();
    c.moveTo((hash(i, 2) - 0.5) * r * 1.1, (y - 1.1) * r);
    c.lineTo((hash(i, 2) - 0.5) * r * 1.1, (y - 0.85) * r);
    c.stroke();
  }
  c.rotate(0.22 + Math.sin(t * 3) * 0.08);
  const z = r / 76;
  c.scale(z, z);
  for (const i of [0, 1]) {
    c.save();
    c.translate(i ? 28 : -28, 4);
    c.scale(i ? 1 : -1, 1);
    c.rotate(Math.sin(t * 5) * 0.4 - 0.15);
    oar(c, 54, COL[i], 1.25);
    c.restore();
  }
  boatHull(c, 2, 5);
  drawFace(c, 0, -14, 0, 19);
  drawFace(c, 1, 15, 22, 19);
  c.restore();
}
