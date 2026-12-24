// 縁日「化けだぬき」の、動かない絵。広場・屋台・客・お札・葉・親分だぬき
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { text } from '../../art/ui.ts';
import { arm, chochin, cut, glow } from '../matsuri.ts';
import type { C2D, PathFn } from '../matsuri.ts';
export type { C2D };
import { STALLS } from './core.ts';

const TAU = Math.PI * 2;
export const FUR = '#8f5f3d';
export const FURD = '#5e3a2a';
export const FURL = '#b98455';
const CREAM = '#f6e3bd';
/** 目のまわりの黒いくま */
const MASK = '#3b241f';

const el = (x: number, y: number, a: number, b: number, r = 0): PathFn => (c) => {
  c.moveTo(x + a * Math.cos(r), y + a * Math.sin(r));
  c.ellipse(x, y, a, b, r, 0, TAU);
};
const pl = (...p: number[]): PathFn => (c) => {
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]);
  c.closePath();
};
const rr = (x: number, y: number, w: number, h: number, r: number): PathFn => (c) => c.roundRect(x, y, w, h, r);
const fill = (c: C2D, col: string, ...ps: PathFn[]): void => {
  c.fillStyle = col;
  c.beginPath();
  for (const p of ps) p(c);
  c.fill();
};
const stroke = (c: C2D, col: string, w: number, p: PathFn): void => {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  p(c);
  c.stroke();
};

const store = new Map<string, HTMLCanvasElement>();
whenLost(() => store.clear());
function baked(key: string, w: number, h: number, px: number, f: (c: C2D) => void): HTMLCanvasElement {
  const k = `${key}|${px}`;
  let v = store.get(k);
  if (!v) store.set(k, (v = bake(w, h, px, f)));
  return v;
}

// ───────── 広場 ─────────
const EARTH = '#cf9d6a';
export function plaza(c: C2D, px: number): void {
  c.drawImage(baked('plaza', 960, 540, px, paintPlaza), 0, 0, 960, 540);
}
function paintPlaza(c: C2D): void {
  // 夜空
  const g = c.createLinearGradient(0, 0, 0, 190);
  g.addColorStop(0, PAL.nightX);
  g.addColorStop(0.6, PAL.nightL);
  g.addColorStop(1, '#7a4468');
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 200);
  for (let i = 0; i < 60; i++) fill(c, fade(PAL.paperL, 0.25 + hash(i, 1) * 0.5), el(hash(i, 2) * 960, hash(i, 3) * 90, 0.7 + hash(i, 4), 0.7 + hash(i, 4)));
  // 遠くの屋根と木
  for (let i = 0; i < 13; i++) {
    const x = i * 82 - 20;
    const h = 40 + hash(i, 8) * 34;
    fill(c, '#241f4a', i % 3 === 1 ? el(x + 40, 178 - h * 0.6, 48, h * 0.8) : pl(x - 14, 190 - h * 0.6, x + 40, 178 - h * 1.4, x + 96, 190 - h * 0.6, x + 82, 200, x, 200));
  }
  for (let i = 0; i < 4; i++) glow(c, 132 + i * 232, 140, 170, PAL.lantern, 0.32);
  // 地面
  fill(c, PAL.paperL, (k) => {
    k.moveTo(0, 176);
    for (let x = 0; x <= 960; x += 60) k.quadraticCurveTo(x + 15, 172 + hash(x, 1) * 5, x + 60, 176);
    k.lineTo(960, 540);
    k.lineTo(0, 540);
  });
  fill(c, EARTH, (k) => k.rect(0, 180, 960, 360));
  // 敷石。手前ほど大きい
  const rows = [180, 206, 236, 271, 312, 360, 416, 480, 552];
  for (let r = 0; r < rows.length - 1; r++) {
    const y = rows[r];
    const h = rows[r + 1] - y;
    const w = h * 2.35;
    for (let i = -1; i * w < 980; i++) {
      const x = i * w + (r & 1 ? w / 2 : 0) + (hash(i, r) - 0.5) * 5;
      const q = hash(i * 3 + 1, r + 7);
      fill(c, mix(EARTH, q < 0.5 ? '#c08c5b' : '#dcb083', 0.35 + q * 0.4), rr(x + 2, y + 1.5, w - 4, h - 3, h * 0.16));
      fill(c, fade('#f2cd9c', 0.5), rr(x + 5, y + 2, w - 14, 1.6, 0.8));
    }
  }
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(132 + i * 232, 236);
    c.scale(1, 0.42);
    glow(c, 0, 0, 150, PAL.glow, 0.5);
    c.restore();
  }
  for (const x of [96, 864]) {
    c.save();
    c.translate(x, 384);
    c.scale(1, 0.42);
    glow(c, 0, 0, 140, PAL.glow, 0.45);
    c.restore();
  }
  // 落ち葉
  for (let i = 0; i < 22; i++) {
    c.save();
    c.translate(hash(i, 21) * 960, 252 + hash(i, 22) * 280);
    c.rotate(hash(i, 23) * 6);
    leafShape(c, 4 + hash(i, 24) * 2.4, i % 3 ? '#c9713a' : '#a8a04a', false);
    c.restore();
  }
  // 手前の暗がり(札を出す所)
  const d = c.createLinearGradient(0, 452, 0, 540);
  d.addColorStop(0, fade('#4a2748', 0));
  d.addColorStop(1, fade('#3a1f45', 0.72));
  c.fillStyle = d;
  c.fillRect(0, 452, 960, 88);
  // 提灯の列
  stroke(c, PAL.woodX, 2, (k) => {
    for (let i = 0; i < 4; i++) {
      k.moveTo(i * 240, 58);
      k.quadraticCurveTo(i * 240 + 120, 84, i * 240 + 240, 58);
    }
  });
  for (let i = 0; i < 13; i++) {
    const u = ((i * 80 - 0) % 240) / 240;
    chochin(c, i * 80, 58 + 4 * 13 * u * (1 - u) + 14, 9.5, 1, '', () => {});
  }
}

// ───────── 食べ物 ─────────
const FOODS = ['たい焼き', 'りんご飴', 'だんご', 'もろこし', 'わたあめ', 'たこ焼き'];
/** 屋台の品。r は半分の大きさ */
export function food(c: C2D, k: number, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.scale(r / 18, r / 18);
  const e = { edge: 2.4 };
  if (k === 0) {
    cut(c, (q) => (el(-3, 0, 14, 10)(q), pl(8, 0, 19, -9, 16, 0, 19, 9)(q)), '#d58a3a', { ...e, dark: '#a55f24', light: '#f0b262', k: 5, kl: 2 });
    stroke(c, '#8a4a1c', 1.6, (q) => (q.moveTo(-8, -7), q.quadraticCurveTo(-4, 0, -8, 7), q.moveTo(0, -5), q.quadraticCurveTo(3, 0, 0, 5)));
    fill(c, PAL.ink, el(-12, -3, 1.7, 1.7));
  } else if (k === 1) {
    stroke(c, PAL.paperL, 6, (q) => (q.moveTo(0, 6), q.lineTo(0, 19)));
    stroke(c, PAL.woodL, 3, (q) => (q.moveTo(0, 6), q.lineTo(0, 19)));
    cut(c, (q) => (el(-5, -4, 9, 11)(q), el(5, -4, 9, 11)(q)), PAL.red, { ...e, dark: PAL.redD, k: 6 });
    fill(c, fade(PAL.white, 0.85), el(-7, -9, 2.4, 4, 0.5));
  } else if (k === 2) {
    stroke(c, PAL.paperL, 6, (q) => (q.moveTo(-14, 14), q.lineTo(14, -14)));
    stroke(c, PAL.woodL, 3, (q) => (q.moveTo(-15, 15), q.lineTo(14, -14)));
    for (const [d, col, dk] of [[-6, '#a5cf6b', '#7ea847'], [2.5, PAL.paperL, PAL.riceD], [11, '#ff9eb0', '#e07a92']] as const) cut(c, el(d, -d, 7.2, 7.2), col, { edge: 1.8, dark: dk, k: 4 });
  } else if (k === 3) {
    cut(c, el(0, 0, 18, 8.5, -0.5), '#f4b92c', { ...e, dark: '#c97f1c', k: 5 });
    c.save();
    c.rotate(-0.5);
    for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) fill(c, (i + j) & 1 ? '#8c4a1c' : '#ffd968', rr(i * 4.4 - 1.7, j * 4.6 - 1.7, 3.5, 3.5, 1.2));
    c.restore();
  } else if (k === 4) {
    stroke(c, PAL.paperL, 6, (q) => (q.moveTo(0, 6), q.lineTo(0, 19)));
    stroke(c, PAL.woodL, 3, (q) => (q.moveTo(0, 6), q.lineTo(0, 19)));
    cut(c, (q) => (el(-7, -2, 9, 9)(q), el(7, -2, 9, 9)(q), el(0, -9, 10, 9)(q)), '#ffc4d4', { ...e, dark: '#ec94b4', light: '#fff0f4', k: 6, kl: 3 });
  } else {
    cut(c, pl(-18, 3, 18, 3, 14, 13, -14, 13), PAL.woodL, { edge: 2, dark: PAL.wood, k: 4 });
    for (const [q, w] of [[-10, 0], [0, -2], [10, 0]]) cut(c, el(q, w, 7, 7), '#b8692e', { edge: 1.4, dark: '#8a4a20', k: 3 });
    stroke(c, '#5a2c1a', 2.4, (q) => (q.moveTo(-15, -3), q.lineTo(-8, 1), q.lineTo(-2, -5), q.lineTo(4, 0), q.lineTo(12, -4)));
  }
  c.restore();
}

// ───────── 屋台 ─────────
const CLOTH: [string, string][] = [[PAL.red, PAL.redD], [PAL.umeD, '#741230'], [PAL.leafD, '#1f4d30'], [PAL.goldD, '#94540f'], [PAL.purple, PAL.purpleD], [PAL.indigo, PAL.indigoD]];
/** 屋台の頭上の高さと、縦の割り振り。端の2つは背が低い */
const SIZE = (k: number): { top: number; w: number; roof: number; shelf: number; desk: number } => (STALLS[k].edge ? { top: 242, w: 178, roof: 24, shelf: 34, desk: 50 } : { top: 66, w: 192, roof: 38, shelf: 42, desk: 62 });
/** 品の並ぶ高さ */
export const shelfY = (k: number): number => {
  const q = SIZE(k);
  return q.top + q.roof + q.shelf * 0.5 + 2;
};
export const goodsX = (k: number, i: number): number => (STALLS[k].edge ? (STALLS[k].edge < 0 ? 92 : 868) : STALLS[k].x) + (i ? 52 : -52);
/** 屋台ひとつ。n=残りの品、gasp=店の人がびっくり */
export function stall(c: C2D, px: number, k: number, n: number, gasp: boolean): void {
  const q = SIZE(k);
  const cx = STALLS[k].edge ? (STALLS[k].edge < 0 ? 92 : 868) : STALLS[k].x;
  const H = q.roof + q.shelf + q.desk;
  const cv = baked(`stall${k}/${n}/${gasp}`, q.w + 24, H + 24, px, (g) => {
    g.translate(q.w / 2 + 12, 10);
    const w = q.w / 2;
    const [col, dk] = CLOTH[k];
    const y1 = q.roof;
    const y2 = y1 + q.shelf;
    // 奥
    cut(g, pl(-w + 8, y1 - 8, w - 8, y1 - 8, w - 8, H, -w + 8, H), '#5b3340', { edge: 3 });
    fill(g, '#7a4648', (z) => z.rect(-w + 12, y1 - 6, q.w - 24, q.shelf + 4));
    glow(g, 0, y1 + q.shelf * 0.4, w, PAL.lantern, 0.35);
    // 店の人
    const s = q.shelf / 42;
    const fur = ['#f0a04b', '#f5efe4', '#7dbb5a', '#c9a06a', '#c5bccb', '#e8705f'][k];
    g.save();
    g.translate(0, y1 + q.shelf * 0.62 + (gasp ? -2 : 0));
    g.scale(s, s);
    if (k === 1) cut(g, (z) => (el(-7, -17, 4, 11, -0.15)(z), el(7, -17, 4, 11, 0.2)(z)), fur, { edge: 1.8 });
    else if (k === 2) cut(g, (z) => (el(-8, -12, 6, 6)(z), el(8, -12, 6, 6)(z)), fur, { edge: 1.8 });
    else cut(g, (z) => (pl(-14, -6, -13, -19, -3, -12)(z), pl(14, -6, 13, -19, 3, -12)(z)), fur, { edge: 1.8 });
    cut(g, el(0, 0, 16, 14), fur, { edge: 1.8, dark: mix(fur, PAL.woodX, 0.22), k: 5 });
    fill(g, PAL.paperL, rr(-15, -10, 30, 5.4, 2.5));
    fill(g, col, el(-7, -7.3, 1.4, 1.4), el(0, -7.3, 1.4, 1.4), el(7, -7.3, 1.4, 1.4));
    if (gasp) {
      fill(g, PAL.white, el(-5.5, 0, 4, 4.6), el(5.5, 0, 4, 4.6));
      fill(g, PAL.ink, el(-5.5, 0, 1.5, 1.5), el(5.5, 0, 1.5, 1.5), el(0, 8, 3, 3.6));
    } else {
      stroke(g, PAL.ink, 1.8, (z) => (z.moveTo(-8, 0), z.quadraticCurveTo(-5.5, -3, -3, 0), z.moveTo(3, 0), z.quadraticCurveTo(5.5, -3, 8, 0), z.moveTo(-3, 5), z.quadraticCurveTo(0, 7.5, 3, 5)));
    }
    g.restore();
    // 品
    for (let i = 0; i < 2; i++) {
      const x = i ? 52 : -52;
      const y = y1 + q.shelf * 0.5 + 2;
      cut(g, el(x, y + 15 * s, 25, 5.5), PAL.paper, { edge: 1.6, dark: PAL.paperD, k: 3 });
      if (i < n) food(g, k, x, y - 1, 18.5 * s);
      else for (const [a, b] of [[-9, 0], [2, 2], [10, -1], [-2, -2]]) fill(g, FURL, el(x + a, y + 14 * s + b, 1.9, 1.3));
    }
    // 台と、幕
    cut(g, pl(-w + 3, y2, w - 3, y2, w - 7, H, -w + 7, H), PAL.wood, { edge: 3, dark: PAL.woodD, k: 6 });
    fill(g, PAL.woodL, rr(-w - 1, y2 - 3, q.w + 2, 8, 3));
    const m = 8;
    const mw = (q.w - 22) / m;
    for (let i = 0; i < m; i++) {
      const x = -w + 11 + i * mw;
      fill(g, i & 1 ? PAL.paper : col, (z) => {
        z.moveTo(x, y2 + 6);
        z.lineTo(x + mw, y2 + 6);
        z.lineTo(x + mw, H - 14);
        z.quadraticCurveTo(x + mw / 2, H - 6, x, H - 14);
      });
      fill(g, 'rgba(60,20,50,0.14)', (z) => z.rect(x + mw * 0.7, y2 + 6, mw * 0.3, H - 20 - y2));
    }
    // 屋根
    const n2 = 9;
    const d = 9;
    cut(g, (z) => {
      z.moveTo(-w + 6, 0);
      z.lineTo(w - 6, 0);
      z.lineTo(w + 4, y1 - 4);
      for (let i = n2 - 1; i >= 0; i--) z.quadraticCurveTo(-w - 4 + ((i + 0.5) * (q.w + 8)) / n2, y1 - 4 + d * 1.7, -w - 4 + (i * (q.w + 8)) / n2, y1 - 4);
      z.closePath();
    }, col, { edge: 3, drop: 4 });
    for (let i = 0; i < n2; i += 2) {
      const a = (q.w - 12) / n2;
      const b = (q.w + 8) / n2;
      fill(g, dk, (z) => {
        z.moveTo(-w + 6 + i * a, 0);
        z.lineTo(-w + 6 + (i + 1) * a, 0);
        z.lineTo(-w - 4 + (i + 1) * b, y1 - 4);
        z.quadraticCurveTo(-w - 4 + (i + 0.5) * b, y1 - 4 + d * 1.7, -w - 4 + i * b, y1 - 4);
      });
    }
    fill(g, fade(PAL.white, 0.22), (z) => z.rect(-w + 6, 1, q.w - 12, 3));
    const fs = q.roof > 30 ? 21 : 16;
    cut(g, rr(-fs * 2.55, y1 * 0.5 - fs * 0.62, fs * 5.1, fs * 1.24, 5), PAL.paperL, { edge: 0, drop: 2 });
    text(g, FOODS[k], 0, y1 * 0.5 + 0.5, { size: fs, font: 'head', align: 'center', base: 'middle', color: dk });
  });
  c.drawImage(cv, cx - q.w / 2 - 12, q.top - 10, q.w + 24, H + 24);
}

// ───────── 客 ─────────
const ROBE = '#3a5aa6';
const ROBED = '#263f7c';
const SKIN = '#f8d3ac';
export type Pose = 0 | 1 | 2 | 3 | 4;
/** 客。足もとが (x,y)。pose 0 立つ、1・2 足を出す、3 怒る、4 びっくり */
export function guest(c: C2D, px: number, x: number, y: number, face: number, back: number, pose: Pose, z = 1, sy = 1, rot = 0): void {
  const cv = baked(`guest${back}/${pose}`, 80, 96, px * 1.3, (g) => {
    g.translate(40, 90);
    const st = pose === 1 ? 1 : pose === 2 ? -1 : 0;
    const E = 2.4;
    // 足
    for (const s of [-1, 1]) {
      const fx = s * 7 + st * s * 5;
      const up = st * s > 0 ? -2.5 : 0;
      cut(g, rr(fx - 3, -13 + up, 6, 12, 2), SKIN, { edge: E });
      fill(g, PAL.woodD, rr(fx - 6 + (back ? 0 : 1), -3 + up, 12, 4, 1.5));
    }
    // 袖
    const mad = pose === 3;
    const sleeve = (s: number): PathFn => (mad ? pl(s * 12, -40, s * 27, -54, s * 32, -44, s * 15, -28) : pl(s * 11, -40, s * (19 - st * s * 3), -24 + st * 2, s * (13 - st * s * 3), -19 + st * 2, s * 8, -30));
    for (const s of [-1, 1]) {
      const hx = mad ? s * 31 : s * (16 - st * s * 3);
      const hy = mad ? -52 : -20 + st * 2;
      cut(g, el(hx, hy, 3.8, 3.8), mad ? '#f08a62' : SKIN, { edge: E });
      cut(g, sleeve(s), s < 0 ? ROBE : ROBED, { edge: E });
    }
    // 体
    cut(g, (z2) => {
      z2.moveTo(-10, -42);
      z2.quadraticCurveTo(0, -46, 10, -42);
      z2.lineTo(15 + st, -9);
      z2.quadraticCurveTo(0, -5, -15 + st, -9);
      z2.closePath();
    }, ROBE, { edge: E, dark: ROBED, k: 5 });
    // 白い点の柄
    for (const [a, b] of [[-8, -15], [0, -14], [8, -15], [-4, -20], [4, -20], [-6, -37], [6, -37]]) fill(g, fade(PAL.paperL, 0.8), el(a, b, 1.3, 1.3));
    fill(g, PAL.gold, pl(-12.4, -31, 12.4, -31, 13.2, -24, -13.2, -24));
    if (back) {
      fill(g, PAL.goldD, pl(-6, -33, 6, -33, 6, -22, -6, -22));
      fill(g, PAL.gold, pl(-5, -32, 5, -32, 3, -28, -3, -28));
    } else stroke(g, PAL.paperL, 2.4, (q) => (q.moveTo(-5, -43), q.lineTo(3, -33), q.moveTo(7, -43), q.lineTo(1, -36)));
    // 頭
    const hy = -57;
    cut(g, (q) => (el(0, hy, 15.5, 14.5)(q), el(back ? 0 : -3, hy - 15, 5, 5.5)(q)), back ? PAL.nori : mad ? '#e8553c' : SKIN, { edge: E });
    if (!back) {
      // 髪
      g.save();
      g.beginPath();
      el(0, hy, 15.5, 14.5)(g);
      el(-3, hy - 15, 5, 5.5)(g);
      g.clip();
      fill(g, PAL.nori, pl(-20, -84, 20, -84, 20, hy - 6, 4, hy - 8.5, -9, hy - 5, -10, hy + 6, -20, hy + 9));
      g.restore();
    }
    // 豆絞りの鉢巻き
    fill(g, PAL.paperL, (q) => {
      q.moveTo(-15.6, hy - 7);
      q.quadraticCurveTo(0, hy - 3, 15.6, hy - 7);
      q.lineTo(14, hy - 11.5);
      q.quadraticCurveTo(0, hy - 8, -14, hy - 11.5);
      q.closePath();
    });
    for (const a of [-10, -4, 2, 8]) fill(g, ROBE, el(a, hy - 7.2 + Math.abs(a) * -0.12, 1.3, 1.3));
    if (back) cut(g, (q) => (pl(0, hy - 7, -9, hy - 1, -7, hy - 10)(q), pl(0, hy - 7, 9, hy - 1, 7, hy - 10)(q)), PAL.paperL, { edge: 0, dark: PAL.paperD, k: 2 });
    else if (mad) {
      stroke(g, PAL.ink, 2.6, (q) => (q.moveTo(-6, hy - 3), q.lineTo(1, hy + 1), q.moveTo(13, hy - 3), q.lineTo(6, hy + 1)));
      fill(g, PAL.ink, el(-1, hy + 3, 1.9, 2), el(8, hy + 3, 1.9, 2));
      fill(g, PAL.umeD, el(3.5, hy + 9, 5.5, 3.8));
      fill(g, PAL.paperL, rr(-0.5, hy + 5.8, 8, 2, 1));
    } else if (pose === 4) {
      fill(g, PAL.white, el(-1, hy + 1, 4, 4.8), el(8.5, hy + 1, 4, 4.8));
      fill(g, PAL.ink, el(-0.6, hy + 1, 1.6, 1.8), el(8.8, hy + 1, 1.6, 1.8), el(4, hy + 9.5, 2.6, 3.4));
    } else {
      fill(g, PAL.ink, el(-0.5, hy + 1.5, 1.9, 2.4), el(8.5, hy + 1.5, 1.9, 2.4));
      fill(g, fade(PAL.umeL, 0.6), el(-5, hy + 6.5, 3, 1.9), el(12, hy + 6, 2.4, 1.8));
      stroke(g, PAL.ink, 1.6, (q) => (q.moveTo(2, hy + 7), q.quadraticCurveTo(4, hy + 8.6, 6, hy + 7)));
    }
  });
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(face * z, z * sy);
  c.drawImage(cv, -40, -90, 80, 96);
  c.restore();
}

// ───────── 小物 ─────────
export function leafShape(c: C2D, r: number, col: string, rim = true): void {
  const p: PathFn = (q) => {
    q.moveTo(-r, 0);
    q.quadraticCurveTo(-r * 0.2, -r * 0.95, r, 0);
    q.quadraticCurveTo(-r * 0.2, r * 0.95, -r, 0);
  };
  cut(c, p, col, { edge: rim ? Math.max(1.2, r * 0.18) : 0, dark: mix(col, PAL.ink, 0.25), k: r * 0.3 });
  stroke(c, fade(PAL.ink, 0.4), Math.max(0.8, r * 0.1), (q) => (q.moveTo(-r * 1.25, 0), q.lineTo(r * 0.6, 0)));
}
/** お札。s は高さの半分 */
export function fuda(c: C2D, px: number, x: number, y: number, s: number, who: 0 | 1, rot = 0, sx = 1): void {
  const cv = baked(`fuda${who}`, 40, 60, px, (g) => {
    g.translate(20, 30);
    const col = who ? PAL.zureD : PAL.michiD;
    cut(g, rr(-13, -24, 26, 48, 2), PAL.paperL, { edge: 2, rim: col, dark: PAL.paperD, k: 5 });
    stroke(g, col, 1.6, rr(-10, -21, 20, 42, 1));
    text(g, '見', 0, -9, { size: 17, font: 'head', align: 'center', base: 'middle', color: col });
    text(g, '破', 0, 9, { size: 17, font: 'head', align: 'center', base: 'middle', color: col });
  });
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale((s / 26) * sx, s / 26);
  c.drawImage(cv, -20, -30, 40, 60);
  c.restore();
}
/** 笛 */
export function fue(c: C2D, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s / 14, s / 14);
  cut(c, (q) => (el(-3, 3, 10, 9)(q), pl(-3, -6, 14, -6, 14, 1, 4, 3)(q)), PAL.gold, { edge: 2, dark: PAL.goldD, k: 5 });
  fill(c, PAL.woodX, el(-3, 3, 3.4, 3.2), pl(1, -6, 6, -6, 4, -2, 1, -2));
  c.restore();
}
/** たぬきのしっぽ。付け根が (0,0) で、右へ出る */
export function tail(c: C2D, px: number, x: number, y: number, s: number, rot: number, dir: number): void {
  const cv = baked('tail', 90, 60, px * 1.6, (g) => {
    g.translate(6, 34);
    const p: PathFn = (q) => {
      q.moveTo(0, 4);
      q.bezierCurveTo(14, 22, 52, 24, 72, -4);
      q.bezierCurveTo(78, -14, 66, -28, 52, -24);
      q.bezierCurveTo(30, -20, 16, -14, 0, -4);
      q.closePath();
    };
    cut(g, p, FUR, { edge: 3, dark: FURD, light: FURL, k: 9, kl: 3 });
    g.save();
    g.beginPath();
    p(g);
    g.clip();
    fill(g, FURD, pl(20, -40, 30, -40, 36, 40, 24, 40), pl(42, -40, 53, -40, 60, 40, 47, 40), pl(66, -40, 90, -40, 90, 40, 74, 40));
    g.restore();
  });
  c.save();
  c.translate(x, y);
  c.scale(dir * s, s);
  c.rotate(rot);
  c.drawImage(cv, -6, -34, 90, 60);
  c.restore();
}

/** 親分だぬき。足もとが (0,0)、高さ 250。k 0=見破られた 1=大笑い */
export function oyabun(c: C2D, px: number, k: 0 | 1): void {
  const cv = baked(`oyabun${k}`, 300, 290, px * 1.3, (g) => {
    g.translate(150, 280);
    const o = { edge: 4, dark: FURD, k: 14 };
    // しっぽ
    cut(g, (q) => {
      q.moveTo(50, -40);
      q.bezierCurveTo(90, -10, 142, -30, 132, -84);
      q.bezierCurveTo(128, -110, 96, -104, 94, -78);
      q.bezierCurveTo(90, -62, 70, -62, 50, -66);
      q.closePath();
    }, FUR, o);
    fill(g, FURD, pl(98, -98, 130, -74, 133, -92, 116, -104), pl(88, -60, 112, -28, 122, -38, 98, -68));
    // 笠を背負う
    cut(g, el(-6, -150, 74, 60, -0.2), PAL.straw, { edge: 4, dark: PAL.strawD, k: 14 });
    for (let i = 0; i < 12; i++) stroke(g, fade(PAL.woodD, 0.3), 1.5, (q) => (q.moveTo(-6, -150), q.lineTo(-6 + Math.cos(i / 12 * TAU) * 70, -150 + Math.sin(i / 12 * TAU) * 56)));
    // 足
    for (const s of [-1, 1]) cut(g, el(s * 38, -8, 30, 13), FURD, { edge: 4 });
    // 体
    cut(g, el(0, -76, 80, 74), FUR, o);
    cut(g, el(0, -68, 58, 58), CREAM, { edge: 0, dark: '#e2c391', light: '#fff4da', k: 10, kl: 5 });
    stroke(g, FURD, 3.4, (q) => (q.moveTo(-5, -64), q.lineTo(5, -56), q.moveTo(5, -64), q.lineTo(-5, -56)));
    // 前掛けのひも
    stroke(g, PAL.redD, 8, (q) => (q.moveTo(-62, -118), q.quadraticCurveTo(0, -96, 62, -118)));
    stroke(g, PAL.red, 5, (q) => (q.moveTo(-62, -120), q.quadraticCurveTo(0, -98, 62, -120)));
    cut(g, el(0, -104, 9, 9), PAL.gold, { edge: 2, dark: PAL.goldD, k: 4 });
    // 頭
    for (const s of [-1, 1]) {
      cut(g, el(s * 44, -214, 17, 18), FUR, { edge: 4 });
      fill(g, FURD, el(s * 44, -213, 9, 10));
    }
    cut(g, (q) => (el(0, -174, 64, 48)(q)), FUR, { edge: 4, dark: FURD, light: FURL, k: 9, kl: 4 });
    fill(g, CREAM, el(0, -158, 32, 24), el(-20, -206, 13, 6, -0.3), el(20, -206, 13, 6, 0.3));
    fill(g, MASK, el(-31, -176, 27, 17, -0.45), el(31, -176, 27, 17, 0.45));
    for (const s of [-1, 1]) for (const d of [0, 8]) stroke(g, MASK, 2.6, (q) => (q.moveTo(s * 38, -154 + d), q.lineTo(s * 60, -157 + d * 1.6)));
    if (k === 0) {
      fill(g, PAL.white, el(-24, -182, 10, 11), el(24, -182, 10, 11));
      fill(g, PAL.ink, el(-22, -181, 3, 3.4), el(22, -181, 3, 3.4));
      fill(g, PAL.umeD, el(0, -148, 11, 10));
      fill(g, PAL.umeL, el(0, -142, 7, 4));
      fill(g, PAL.waterL, (q) => (q.moveTo(58, -206), q.quadraticCurveTo(68, -190, 58, -186), q.quadraticCurveTo(48, -190, 58, -206)));
    } else {
      stroke(g, PAL.paperL, 4.5, (q) => (q.moveTo(-34, -178), q.quadraticCurveTo(-24, -190, -14, -178), q.moveTo(14, -178), q.quadraticCurveTo(24, -190, 34, -178)));
      fill(g, PAL.umeD, (q) => (q.moveTo(-20, -156), q.quadraticCurveTo(0, -150, 20, -156), q.quadraticCurveTo(14, -128, 0, -128), q.quadraticCurveTo(-14, -128, -20, -156)));
      fill(g, PAL.umeL, el(0, -136, 9, 5));
    }
    fill(g, PAL.ink, el(0, -168, 9, 6.5));
    fill(g, fade(PAL.white, 0.7), el(-3, -170, 2.6, 1.6));
    // 腕と、とっくり
    if (k === 0) {
      arm(g, -66, -112, -112, -132, -106, -178, 22, FUR, FURD);
      arm(g, 66, -112, 112, -132, 106, -178, 22, FUR, FURD);
    } else {
      arm(g, -64, -112, -108, -92, -44, -66, 22, FUR, FURD);
      arm(g, 64, -112, 118, -100, 104, -58, 22, FUR, FURD);
      cut(g, (q) => (el(108, -36, 18, 20)(q), rr(102, -70, 12, 20, 3)(q)), PAL.paperL, { edge: 3, rim: PAL.woodD, dark: PAL.riceD, k: 7 });
      text(g, '酒', 107, -35, { size: 19, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
    }
    // 頭の葉
    g.save();
    g.translate(2, -226);
    g.rotate(-0.35);
    leafShape(g, 25, PAL.leaf);
    g.restore();
  });
  c.drawImage(cv, -150, -280, 300, 290);
}
/** 小さなたぬきの顔(親分の残り、一覧の札) */
export function tanukiFace(c: C2D, x: number, y: number, r: number, out: boolean, leaf = true): void {
  c.save();
  c.translate(x, y);
  c.scale(r / 20, r / 20);
  const f = out ? PAL.stoneD : FUR;
  const d = out ? '#45405a' : MASK;
  for (const s of [-1, 1]) cut(c, el(s * 14, -13, 6.5, 6.5), f, { edge: 2 });
  cut(c, el(0, 0, 20, 16), f, { edge: 2, dark: mix(f, PAL.ink, 0.25), k: 5 });
  fill(c, out ? PAL.stone : CREAM, el(0, 6, 10, 7.5));
  fill(c, d, el(-9.5, -1.5, 8.6, 5.8, -0.45), el(9.5, -1.5, 8.6, 5.8, 0.45));
  if (out) stroke(c, PAL.paperL, 2, (q) => { for (const s of [-8, 8]) q.moveTo(s - 3, -5), q.lineTo(s + 3, 1), q.moveTo(s + 3, -5), q.lineTo(s - 3, 1); });
  else {
    fill(c, PAL.white, el(-8, -2.5, 3.6, 4), el(8, -2.5, 3.6, 4));
    fill(c, PAL.ink, el(-7, -2, 1.8, 2.2), el(9, -2, 1.8, 2.2));
  }
  fill(c, PAL.ink, el(0, 3, 3.2, 2.3));
  stroke(c, PAL.ink, 1.4, (q) => (q.moveTo(-4, 9), q.quadraticCurveTo(0, 12, 4, 9)));
  if (leaf && !out) {
    c.translate(0, -17);
    c.rotate(-0.4);
    leafShape(c, 9, PAL.leaf);
  }
  c.restore();
}
