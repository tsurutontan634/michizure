// 縁日の舞台の絵で、2つの拍ゲーム(餅つき・まねっこ太鼓)が共用する物。紙を切った形、見物人、提灯、太い腕。
import { PAL, bake, fade, hash, mix, whenLost } from '../art/ink.ts';
import { text } from '../art/ui.ts';
import type { View } from '../core/types.ts';

export type C2D = CanvasRenderingContext2D;
export type PathFn = (c: C2D) => void;

/** 切り紙の形。白い紙のふち・平らな色・右下の影・左上の明るい面 */
export function cut(c: C2D, path: PathFn, col: string, o: { edge?: number; dark?: string; light?: string; k?: number; kl?: number; drop?: number; rim?: string } = {}): void {
  const e = o.edge ?? 4;
  if (o.drop) {
    c.save();
    c.translate(o.drop * 0.7, o.drop);
    c.beginPath();
    path(c);
    c.fillStyle = PAL.shadow;
    c.fill();
    c.restore();
  }
  c.beginPath();
  path(c);
  if (e) {
    c.lineJoin = c.lineCap = 'round';
    c.lineWidth = e * 2;
    c.strokeStyle = o.rim ?? PAL.paperL;
    c.stroke();
  }
  c.fillStyle = col;
  c.fill();
  if (!o.dark && !o.light) return;
  // ずらした同じ形を重ねて面を分ける(形が重なり合っていても、面が割れない)
  const at = (k: number, clip: boolean, s: string) => {
    c.translate(k * 0.6, k * 0.85);
    c.beginPath();
    path(c);
    if (clip) c.clip();
    c.fillStyle = s;
    c.fill();
    c.translate(-k * 0.6, -k * 0.85);
  };
  c.save();
  c.clip();
  if (o.light) {
    at(0, false, o.light);
    at(o.kl ?? 4, true, o.dark ?? col);
  } else at(0, false, o.dark!);
  if (o.dark) at(-(o.k ?? 8), false, col);
  c.restore();
}
/** 太い腕。白いふちつき */
export function arm(c: C2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number, col: string, dark: string): void {
  c.lineCap = c.lineJoin = 'round';
  const go = (dx: number, dy: number, lw: number, s: string) => {
    c.beginPath();
    c.moveTo(x0 + dx, y0 + dy);
    c.quadraticCurveTo(cx + dx, cy + dy, x1 + dx, y1 + dy);
    c.lineWidth = lw;
    c.strokeStyle = s;
    c.stroke();
  };
  go(0, 0, w + 7, PAL.paperL);
  go(0, 0, w, dark);
  go(-w * 0.1, -w * 0.14, w * 0.68, col);
}
export function glow(c: C2D, x: number, y: number, r: number, col: string, a: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, fade(col, a));
  g.addColorStop(1, fade(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** 集中線。真ん中を空ける */
export function burst(c: C2D, x: number, y: number, r0: number, n: number, col: string, a: number, seed = 0): void {
  c.fillStyle = fade(col, a);
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const g = ((i + hash(i, seed) * 0.7) / n) * 6.2832;
    const w = 0.012 + hash(i, seed + 9) * 0.03;
    const r = r0 * (0.9 + hash(i, seed + 5) * 0.5);
    c.moveTo(x + Math.cos(g) * r, y + Math.sin(g) * r);
    c.lineTo(x + Math.cos(g - w) * 1200, y + Math.sin(g - w) * 1200);
    c.lineTo(x + Math.cos(g + w) * 1200, y + Math.sin(g + w) * 1200);
  }
  c.fill();
}

// ---- 見物人(影絵) ----
const people = new Map<string, HTMLCanvasElement>();
whenLost(() => people.clear());
const W = 110;
const H = 170;
/** 影絵の人をひとり焼く。kind 0〜5、up=両手を上げる */
function person(px: number, kind: number, up: boolean): HTMLCanvasElement {
  const key = `${px}/${kind}/${up}`;
  let v = people.get(key);
  if (v) return v;
  v = bake(W, H, px, (c) => {
    const body = ['#3d2a5c', '#4a2f58', '#33305f', '#45264f', '#2f3560', '#502c4e'][kind];
    const rim = mix(body, PAL.lantern, 0.42);
    const cx = W / 2;
    const s = kind === 2 ? 0.8 : 1; // 子ども
    const hy = H - 92 * s;
    const draw = (col: string, g: number, dx: number, dy: number) => {
      c.save();
      c.translate(dx, dy);
      c.fillStyle = c.strokeStyle = col;
      c.lineCap = 'round';
      c.lineWidth = 15 * s + g;
      for (const q of [-1, 1]) {
        c.beginPath();
        c.moveTo(cx + q * 22 * s, hy + 44 * s);
        if (up) c.quadraticCurveTo(cx + q * 44 * s, hy + 12 * s, cx + q * (30 + (kind % 3) * 5) * s, hy - 34 * s);
        else c.quadraticCurveTo(cx + q * 42 * s, hy + 66 * s, cx + q * 30 * s, hy + 100 * s);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(cx - 32 * s - g / 2, H + 4);
      c.quadraticCurveTo(cx - 32 * s - g / 2, hy + 24 * s, cx, hy + 22 * s);
      c.quadraticCurveTo(cx + 32 * s + g / 2, hy + 24 * s, cx + 32 * s + g / 2, H + 4);
      c.fill();
      c.beginPath();
      c.arc(cx, hy, 23 * s + g / 2, 0, 7);
      if (kind === 1) {
        c.moveTo(cx + 11, hy - 29);
        c.arc(cx, hy - 29, 11 + g / 2, 0, 7); // おだんご
      }
      if (kind === 3) c.rect(cx - 25, hy - 27, 50, 11); // ちょんまげ風の帽子
      if (kind === 4) c.ellipse(cx, hy - 14, 36, 8, 0, 0, 7); // 笠
      c.fill();
      c.restore();
    };
    draw(rim, 5, -1, -1);
    draw(body, 0, 1, 2);
    if (kind === 0 || kind === 5 || kind === 2) {
      // ねじり鉢巻き
      c.strokeStyle = fade(PAL.paperD, 0.75);
      c.lineWidth = 5 * s;
      c.beginPath();
      c.moveTo(cx - 22 * s, hy - 9 * s);
      c.quadraticCurveTo(cx, hy - 3 * s, cx + 22 * s, hy - 9 * s);
      c.stroke();
    }
  });
  people.set(key, v);
  return v;
}
/** 見物人の列。y は頭のあたりの高さ、hop は拍に合わせて跳ねる量 0〜1、heat は盛り上がり 0〜1 */
export function crowd(v: View, y: number, hop: number, heat: number, sad = 0): void {
  for (let i = 0; i < 13; i++) {
    const kind = Math.floor(hash(i, 3) * 6);
    const up = !sad && heat > 0.25 + hash(i, 8) * 0.7;
    const h = (hop * (8 + heat * 20) * (0.6 + hash(i, 4) * 0.8)) + (hash(i, 6) - 0.5) * 20 - sad * 14;
    const sway = Math.sin(v.time * 1.7 + i * 2.1) * 2;
    const x = -28 + i * 78 + (hash(i, 5) - 0.5) * 26 + sway;
    v.c.drawImage(person(v.px, kind, up), x - W / 2 + 20, y - 78 - h, W, H);
  }
}

/** 提灯。on=灯りの強さ 0〜1 */
export function chochin(c: C2D, x: number, y: number, r: number, on: number, s: string, font: (s: string, x: number, y: number, size: number, col: string) => void): void {
  if (on > 0) glow(c, x, y, r * 2.4, PAL.glow, 0.5 * on);
  const body = mix('#6a5470', PAL.lantern, on);
  cut(c, (k) => k.ellipse(x, y, r * 0.86, r, 0, 0, 7), body, { edge: 2, dark: mix('#4a3a55', PAL.orange, on), light: on > 0.5 ? PAL.goldL : undefined, k: r * 0.34, kl: r * 0.16 });
  c.strokeStyle = fade(PAL.woodX, 0.25);
  c.lineWidth = 1.2;
  c.beginPath();
  for (let i = -1; i <= 1; i++) {
    const w = r * 0.86 * Math.sqrt(1 - (i * 0.5) ** 2);
    c.moveTo(x - w, y + i * r * 0.5);
    c.quadraticCurveTo(x, y + i * r * 0.5 + 3, x + w, y + i * r * 0.5);
  }
  c.stroke();
  c.fillStyle = PAL.ink;
  c.fillRect(x - r * 0.42, y - r - 3, r * 0.84, 5);
  c.fillRect(x - r * 0.42, y + r - 2, r * 0.84, 5);
  if (s) font(s, x, y + 1, r * 0.95, on > 0.5 ? PAL.redD : fade(PAL.paperL, 0.35));
}

/** 紅白幕。y0 から h の高さ */
export function maku(c: C2D, y0: number, h: number, t: number): void {
  const n = 16;
  const w = 960 / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = i & 1 ? PAL.paper : PAL.red;
    c.beginPath();
    const d = Math.sin(t * 1.4 + i * 0.8) * 3;
    c.moveTo(i * w, y0);
    c.lineTo((i + 1) * w + 1, y0);
    c.lineTo((i + 1) * w + 1, y0 + h + Math.sin(t * 1.4 + (i + 1) * 0.8) * 3);
    c.quadraticCurveTo((i + 0.5) * w, y0 + h + 7 + d, i * w, y0 + h + d);
    c.fill();
    c.fillStyle = 'rgba(60,20,50,0.16)';
    c.fillRect((i + 0.72) * w, y0, w * 0.28, h);
  }
}

/** あとで一瞬だけ出る漢字の字形を、先に読み込ませておく(画面の外に描く) */
export function warm(c: C2D, s: string): void {
  text(c, s, -4000, 0, { size: 30, font: 'head' });
}
