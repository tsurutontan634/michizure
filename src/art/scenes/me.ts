// 3章 目。霧の夜の竹林。霞のまぶたの奥から、月がこちらを見ている。竹のあいだに目玉の提灯、ふらつく狐火。
import { mix } from '../ink.ts';
import { clamp, dice, halo, kiri, lerp, loopX, poly, smooth, stamp, strata, suyari, swell, TAU, wrap } from './kit.ts';
import type { Pt } from './kit.ts';
import type { Scene } from './types.ts';

type C2D = CanvasRenderingContext2D;
const SKY = ['#141b38', '#182341', '#1d2d4b', '#233956', '#2a4760', '#33576a'];
const SHADOW = 'rgba(6,10,28,0.22)';
const MOON: Pt = [600, 158];

function sky(c: C2D, w: number, h: number): void {
  strata(c, w, h, SKY, [76, 142, 208, 268, 326], 80, 14, 'rgba(6,10,30,0.13)');
  // 星。月のまわりには置かない
  const r = dice(2);
  c.fillStyle = '#b9c9d6';
  for (let i = 0; i < 60; i++) {
    const x = r.in(0, w);
    const y = r.in(4, 250) * r.in(0.5, 1);
    if (Math.hypot(x - MOON[0], y - MOON[1]) < 170) continue;
    c.globalAlpha = r.in(0.12, 0.42);
    c.beginPath();
    c.arc(x, y, r.in(0.6, 1.5), 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
  halo(c, MOON[0], MOON[1], 196, '#8fb7a8', 0.055, 4);
}

/** 月。瞳のような影が、ゆっくりあたりを見回す。ときどき霞のまぶたが降りる */
function moon(c: C2D, t: number): void {
  const [x, y] = MOON;
  const R = 84;
  const lookX = Math.sin(t * 0.31) * 13 + Math.sin(t * 0.83) * 5;
  const lookY = Math.sin(t * 0.23 + 1) * 6 + 4;
  c.save();
  c.beginPath();
  c.arc(x, y, R, 0, TAU);
  c.fillStyle = '#cfd1a8';
  c.fill();
  c.clip();
  c.fillStyle = '#bfc49d';
  c.beginPath();
  c.arc(x + 26, y + 34, R, 0, TAU);
  c.rect(x + 200, y - 200, -400, 400);
  c.fill('evenodd');
  for (const [r, col] of [[41, '#a9b48f'], [33, '#b9c09a'], [18, '#7f9583']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x + lookX, y + lookY, r, 0, TAU);
    c.fill();
  }
  c.fillStyle = '#dfe0b8';
  c.beginPath();
  c.arc(x + lookX - 13, y + lookY - 14, 6.5, 0, TAU);
  c.fill();
  // まぶたの影
  const k = Math.max(0, 1 - Math.abs(wrap(t, 9.5) - 9.2) / 0.26);
  const top = lerp(-58, 2, smooth(k));
  const bot = lerp(62, 2, smooth(k));
  c.fillStyle = '#2f4d61';
  c.beginPath();
  c.moveTo(x - 100, y - 120);
  c.lineTo(x + 100, y - 120);
  c.lineTo(x + 100, y + top * 0.35);
  c.quadraticCurveTo(x, y + top * 1.6, x - 100, y + top * 0.35);
  c.moveTo(x - 100, y + 120);
  c.lineTo(x - 100, y + bot * 0.45);
  c.quadraticCurveTo(x, y + bot * 1.55, x + 100, y + bot * 0.45);
  c.lineTo(x + 100, y + 120);
  c.fill();
  c.restore();
}
function moonMist(c: C2D, w: number, h: number): void {
  void h;
  c.fillStyle = '#24405a';
  c.fill(suyari([[w * 0.45, w * 0.63], [w * 0.36, w * 0.59], [w * 0.4, w * 0.53]], 12, 13));
  c.fillStyle = '#2b4a62';
  c.fill(suyari([[w * 0.46, w * 0.56], [w * 0.36, w * 0.62], [w * 0.4, w * 0.7], [w * 0.48, w * 0.64]], 150, 13));
}

interface Stalk {
  x: number;
  w: number;
  lean: number;
  seed: number;
}
interface Tone {
  base: string;
  shade: string;
  light: string;
  node: string;
  leaf: string;
  leafD: string;
}
/** 笹の葉のひと枝。先のとがった細い葉が扇に開く */
function spray(c: C2D, x: number, y: number, s: number, dir: 1 | -1, seed: number, o: Tone): void {
  const r = dice(seed);
  c.strokeStyle = o.node;
  c.lineWidth = Math.max(1, s * 0.05);
  const ex = x + dir * s * 1.15;
  const ey = y - s * 0.36;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dir * s * 0.6, y - s * 0.5, ex, ey);
  c.stroke();
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = 0.35 + (i / (n - 1)) * 0.65;
    const px = lerp(x, ex, t);
    const py = lerp(y, ey, t) - s * 0.36 * t * (1 - t) * 1.6;
    const a = (dir > 0 ? 0 : Math.PI) + dir * (0.25 + (i % 2 ? 0.62 : -0.1) + r.in(-0.2, 0.3) + (1 - t) * 0.5);
    const l = s * r.in(0.62, 0.95);
    c.save();
    c.translate(px, py);
    c.rotate(a);
    c.fillStyle = i % 2 ? o.leafD : o.leaf;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(l * 0.34, -l * 0.13, l, l * 0.03);
    c.quadraticCurveTo(l * 0.4, l * 0.15, 0, 0);
    c.fill();
    c.restore();
  }
}
/** 竹1本。上へ行くほど細く、少ししなる */
function bamboo(c: C2D, k: Stalk, top: number, floor: number, o: Tone, leaves: number): void {
  const r = dice(k.seed);
  const H = floor - top;
  const at = (y: number): number => k.x + k.lean * ((floor - y) / H) ** 2 * H;
  const wide = (y: number): number => k.w * lerp(0.42, 1, Math.min(1, ((y - top) / H) * 1.5));
  const step = k.w * 4.4 + 26;
  const joints: number[] = [];
  for (let y = floor - r.in(10, step); y > top; y -= step * r.in(0.88, 1.1)) joints.push(y);
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let y = floor; y >= top - 20; y -= 24) {
    L.push([at(y) - wide(y) / 2, y]);
    R.push([at(y) + wide(y) / 2, y]);
  }
  const p = poly([...L, ...R.reverse()]);
  kiri(c, p, { base: o.base, shade: o.shade, light: o.light, k: k.w * 0.72, kl: k.w * 0.22, drop: k.w * 0.4, dropCol: SHADOW });
  for (const y of joints) {
    const q = wide(y) * 0.5 + Math.max(0.8, k.w * 0.05);
    c.fillStyle = o.node;
    c.fillRect(at(y) - q, y, q * 2, Math.max(1.4, k.w * 0.1));
    c.fillStyle = o.light;
    c.fillRect(at(y) - q, y + Math.max(1.4, k.w * 0.1), q * 1.3, Math.max(1, k.w * 0.07));
  }
  joints.forEach((y, i) => {
    const t = (y - top) / H; // 0=こずえ
    if (r() > (t < 0.42 ? 0.95 : leaves)) return;
    const s = (k.w * 1.1 + 16) * r.in(0.8, 1.2);
    const d = i % 2 ? 1 : -1;
    spray(c, at(y) + d * wide(y) * 0.4, y, s, d, k.seed * 31 + i, o);
    if (t < 0.42 && r() < 0.7) spray(c, at(y) - d * wide(y) * 0.4, y - 4, s * 0.86, -d as 1 | -1, k.seed * 37 + i, o);
  });
}
/** 竹の列。間隔にむらを付け、ときどき2本を寄せる */
function row(w: number, n: number, lo: number, hi: number, seed: number): Stalk[] {
  const r = dice(seed);
  const a: Stalk[] = [];
  for (let i = 0; i < n; i++) {
    const x = ((i + r.in(0.12, 0.88)) / n) * w;
    a.push({ x, w: r.in(lo, hi), lean: r.in(-0.045, 0.045), seed: seed * 100 + i });
    if (r() < 0.3) a.push({ x: x + hi * r.in(1.1, 1.8), w: r.in(lo, hi) * 0.72, lean: r.in(-0.05, 0.05), seed: seed * 100 + i + 50 });
  }
  return a.sort((p, q) => p.w - q.w);
}
function grove(c: C2D, w: number, floor: number, stalks: Stalk[], o: Tone, leaves: number): void {
  for (const k of stalks) loopX(c, w, k.x, 150, () => bamboo(c, { ...k, x: 0 }, 6, floor, o, leaves));
}

const T1: Tone = { base: '#31536a', shade: '#2b4a61', light: '#3a6076', node: '#284660', leaf: '#335870', leafD: '#2c4d64' };
const T2: Tone = { base: '#29495c', shade: '#223e52', light: '#345a6b', node: '#1e384c', leaf: '#2d5262', leafD: '#254557' };
const T3: Tone = { base: '#1f3a4c', shade: '#193042', light: '#2b4d5d', node: '#152a3b', leaf: '#244655', leafD: '#1c3848' };

/** 目玉の提灯の位置 [x, y, 大きさ, 吊る高さ] */
const EYES: [number, number, number, number][] = [[212, 512, 1, 70], [470, 470, 0.8, 54], [838, 536, 1.08, 88], [1120, 462, 0.84, 60], [1404, 520, 0.96, 72]];
const eyeBody = (): HTMLCanvasElement =>
  stamp('eyebody', 60, 74, (c) => {
    c.translate(30, 37);
    const p = new Path2D();
    p.ellipse(0, 0, 25, 27, 0, 0, TAU);
    kiri(c, p, { base: '#a99a72', shade: '#8a7f66', light: '#c2b185', k: 9, kl: 4 });
    c.save();
    c.clip(p);
    c.strokeStyle = 'rgba(92,82,74,0.45)';
    c.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.ellipse(0, i * 7.6 - 3, 26, 4.4, 0, 0, Math.PI);
      c.stroke();
    }
    c.restore();
    for (const s of [-1, 1]) kiri(c, poly([[-12, s * 25 - 4], [12, s * 25 - 4], [11, s * 25 + 4], [-11, s * 25 + 4]], 2), { base: '#3a4250', shade: '#2b3341', k: 4 });
    c.strokeStyle = '#8a5f52';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 29);
    c.lineTo(0, 36);
    c.stroke();
    // 白目
    c.fillStyle = '#d9d2b4';
    c.beginPath();
    c.ellipse(0, 0, 17, 13.5, 0, 0, TAU);
    c.fill();
  });
function eyes(c: C2D, t: number, n: number): void {
  const cv = eyeBody();
  EYES.forEach(([x, y, s, len], i) => {
    const p = t + i * 2.13 + n * 1.3;
    c.save();
    c.translate(x, y - len);
    c.rotate(Math.sin(p * 0.9) * 0.05);
    c.strokeStyle = '#1c2f40';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, len - 28 * s);
    c.stroke();
    c.translate(0, len);
    c.scale(s, s);
    halo(c, 0, 0, 66, '#e2c98c', 0.05, 3);
    c.drawImage(cv, -30, -37, 60, 74);
    // 目玉は、ときどき急に向きを変える
    const q = Math.floor(p / 2.6);
    const f = smooth(clamp((p / 2.6 - q) * 9, 0, 1));
    const g = (a: number): Pt => [Math.sin(a * 2.4 + i) * 7.4, Math.cos(a * 1.7 + i * 2) * 3.4];
    const [ax, ay] = g(q - 1);
    const [bx, by] = g(q);
    const ex = lerp(ax, bx, f);
    const ey = lerp(ay, by, f);
    c.fillStyle = '#9a5b4c';
    c.beginPath();
    c.arc(ex, ey, 8.2, 0, TAU);
    c.fill();
    c.fillStyle = '#26303f';
    c.beginPath();
    c.arc(ex, ey, 4.6, 0, TAU);
    c.fill();
    c.fillStyle = '#efe8cb';
    c.beginPath();
    c.arc(ex - 2.6, ey - 2.8, 1.9, 0, TAU);
    c.fill();
    // まばたき
    const b = Math.max(0, 1 - Math.abs(wrap(p, 5.3) - 5) / 0.14);
    if (b > 0) {
      c.fillStyle = '#a99a72';
      c.beginPath();
      c.ellipse(0, 0, 17.6, 14, 0, Math.PI, TAU);
      c.ellipse(0, 0, 17.6, 14 * (1 - 2 * b), 0, 0, Math.PI, b > 0.5);
      c.fill();
    }
    c.restore();
  });
}

function mist(c: C2D, w: number, rows: readonly (readonly [number, number, number])[], h: number, col: string): void {
  c.fillStyle = col;
  for (const [y, a, b] of rows) c.fill(suyari([[w * (a + 0.05), w * (b - 0.07)], [w * a, w * b], [w * (a + 0.03), w * (b + 0.04)]], y, h));
}

function far(c: C2D, w: number, h: number): void {
  grove(c, w, h, row(w, 26, 7, 12, 3), T1, 0.2);
  mist(c, w, [[h - 210, 0.04, 0.3], [h - 226, 0.56, 0.86]], 13, '#355a6c');
  const f = swell(2, [1, 2]);
  c.fillStyle = '#355a6c';
  c.fillRect(0, h - 172, w, 200);
  void f;
}
function mid(c: C2D, w: number, h: number): void {
  // 竹から竹へ渡した、提灯を吊る縄
  grove(c, w, h, row(w, 15, 15, 22, 5), T2, 0.26);
  c.strokeStyle = '#1c3245';
  c.lineWidth = 2.6;
  c.beginPath();
  EYES.forEach(([x, y, , len], i) => {
    const [nx, ny, , nl] = EYES[(i + 1) % EYES.length];
    const X = i === EYES.length - 1 ? nx + w : nx;
    for (const d of [0, -w]) {
      c.moveTo(x + d, y - len);
      c.quadraticCurveTo((x + X) / 2 + d, Math.max(y - len, ny - nl) + 34, X + d, ny - nl);
    }
  });
  c.stroke();
  mist(c, w, [[h - 196, 0.3, 0.52], [h - 184, 0.74, 0.95], [h - 176, 0.02, 0.2]], 14, '#2f5365');
  c.fillStyle = '#2f5365';
  c.fillRect(0, h - 144, w, 200);
}
function near(c: C2D, w: number, h: number): void {
  grove(c, w, h, row(w, 8, 28, 40, 9), T3, 0.34);
  // 足もとの笹と、たけのこ
  const r = dice(14);
  for (let i = 0; i < 26; i++) {
    const x = (i / 26) * w + r.in(-24, 24);
    const y = h - 122 + r.in(-4, 8);
    loopX(c, w, x, 70, () => {
      for (let j = 0; j < 7; j++) {
        const a = -Math.PI * (0.12 + (0.76 * j) / 6) + r.in(-0.1, 0.1);
        const l = r.in(20, 40);
        c.save();
        c.translate(0, y);
        c.rotate(a);
        c.fillStyle = j % 2 ? '#1f4150' : '#25495a';
        c.beginPath();
        c.moveTo(0, -2);
        c.quadraticCurveTo(l * 0.5, -5.5, l, 0);
        c.quadraticCurveTo(l * 0.5, 4.5, 0, 2);
        c.fill();
        c.restore();
      }
    });
  }
  mist(c, w, [[h - 132, 0.08, 0.34], [h - 128, 0.6, 0.82]], 14, '#284b5c');
  c.fillStyle = '#284b5c';
  c.fillRect(0, h - 96, w, 200);
}

/** 狐火 */
const flame = (): HTMLCanvasElement =>
  stamp('kitsunebi', 34, 48, (c) => {
    c.fillStyle = '#8aa6dc';
    c.fill(new Path2D('M17 46 C6 46 3 36 5 28 C7 20 13 17 13 6 C20 10 20 17 23 21 C24 17 24 14 23 11 C30 18 32 27 30 34 C28 42 24 46 17 46 Z'));
    c.fillStyle = '#c3d6f0';
    c.fill(new Path2D('M17 44 C10 44 8 37 10 31 C12 26 16 24 16 18 C22 23 25 29 24.6 35 C24 41 22 44 17 44 Z'));
    c.fillStyle = '#f0f6fb';
    c.beginPath();
    c.ellipse(17, 38, 4, 4.6, 0, 0, TAU);
    c.fill();
  });

export const scene: Scene = {
  layers: [
    { depth: 0, w: 960, h: 540, bottom: 540, draw: sky, live: (c, t) => moon(c, t) },
    { depth: 0.025, w: 1240, h: 214, bottom: 262, drift: 1.4, draw: moonMist },
    { depth: 0.07, w: 1180, h: 760, bottom: 540, draw: far },
    { depth: 0.16, w: 1560, h: 860, bottom: 540, draw: mid, live: eyes },
    { depth: 0.32, w: 1500, h: 1000, bottom: 540, draw: near },
  ],
  live(c, cam, t) {
    const cv = flame();
    for (let i = 0; i < 5; i++) {
      const x = wrap(i * 253 + 90 + Math.sin(t * 0.5 + i * 1.7) * 34 - cam.x * (0.2 + i * 0.035), 1120) - 80;
      const y = 300 + (i % 3) * 38 + Math.sin(t * 0.83 + i * 2.1) * 20 + (cam.H - cam.y - cam.h) * 0.1;
      const s = 0.62 + (i % 3) * 0.13;
      const f = 1 + Math.sin(t * 9 + i * 3) * 0.07;
      c.globalAlpha = 0.55 + 0.25 * Math.sin(t * 0.7 + i * 2);
      halo(c, x, y - 12 * s, 40 * s, '#8fb0ea', 0.09, 2);
      c.drawImage(cv, x - 17 * s, y - 40 * s * f, 34 * s, 48 * s * f);
    }
    c.globalAlpha = 1;
  },
  air(c, cam, t) {
    // 地を這う霧
    c.fillStyle = '#8fb9bd';
    c.globalAlpha = 0.075;
    for (let i = 0; i < 4; i++) {
      const x = wrap(i * 470 + t * (11 + i * 5) * (i % 2 ? -1 : 1) - cam.x * 1.12, 1760) - 460;
      const y = 332 + (i % 3) * 40 + Math.sin(t * 0.4 + i) * 6;
      c.fill(suyari([[x + 70, x + 260], [x, x + 390], [x + 120, x + 320]], y, 18));
    }
  },
};
void mix;
