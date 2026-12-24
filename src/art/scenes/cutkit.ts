// 情景を切り絵で組む道具。1枚の紙 = 平らな色面 + 左上の光の縁 + 右下の影の面 + 下の紙へ落ちる影。
// どれも焼くときに1回だけ使う(毎フレーム呼んでよいのは末尾の「動くもの」だけ)。
import { bake, fade, hash, mix, pattern } from '../ink.ts';
import type { PatternKind } from '../ink.ts';
import type { Theme } from '../theme.ts';
import type { BgCam } from '../bg.ts';

export type C2 = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
/** 光の進む向き(左上 → 右下)。主役の絵とそろえる */
export const LX = 0.55;
export const LY = 0.83;
export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ---- 形 ----
export function path(f: (p: Path2D) => void): Path2D {
  const p = new Path2D();
  f(p);
  return p;
}
export const poly = (...xy: number[]): Path2D =>
  path((p) => {
    p.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) p.lineTo(xy[i], xy[i + 1]);
    p.closePath();
  });
/** 点を滑らかにつなぐ(閉じない)。先頭へは moveTo しない */
export function through(p: Path2D, pts: readonly (readonly [number, number])[]): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [u, v] = pts[i + 1];
    if (i === pts.length - 2) p.quadraticCurveTo(x, y, u, v);
    else p.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2);
  }
}

// ---- 紙 ----
export interface Card {
  /** 左上の光の縁と太さ */
  hi?: string;
  hk?: number;
  /** 右下の影の面と太さ */
  lo?: string;
  lk?: number;
  /** 下の紙へ落とす影 */
  drop?: string;
  dx?: number;
  dy?: number;
  pat?: PatternKind;
  patCol?: string;
  patS?: number;
}
const PLAIN: Card = {};
/** 紙を1枚置く */
export function card(c: C2, p: Path2D, base: string, o: Card = PLAIN): void {
  if (o.drop) {
    c.save();
    c.translate(o.dx ?? 3, o.dy ?? 4);
    c.fillStyle = o.drop;
    c.fill(p);
    c.restore();
  }
  c.fillStyle = o.lo ?? base;
  c.fill(p);
  if (!o.hi && !o.lo && !o.pat) return;
  c.save();
  c.clip(p);
  const lk = o.lo ? (o.lk ?? 3) : 0;
  const hk = o.hi ? (o.hk ?? 1.4) : 0;
  if (lk) {
    c.translate(-LX * lk, -LY * lk);
    c.clip(p);
  }
  if (hk) {
    c.fillStyle = o.hi!;
    c.fill(p);
    c.translate(LX * hk, LY * hk);
  }
  c.fillStyle = base;
  c.fill(p);
  if (o.pat) {
    c.clip(p);
    c.fillStyle = pattern(c, o.pat, o.patCol ?? 'rgba(255,255,255,0.1)', o.patS ?? 1);
    c.fill(p);
  }
  c.restore();
}

/** 左右の端がつながるように、はみ出した分を反対側にも描く */
export function wrapX(c: C2, w: number, f: () => void): void {
  for (const d of [-w, 0, w]) {
    c.save();
    c.translate(d, 0);
    f();
    c.restore();
  }
}
/** いま描いた絵だけに空気の色をかぶせる。y0 で a0、y1 から下は a1 の濃さ */
export function haze(c: C2, w: number, y0: number, y1: number, color: string, a0: number, a1: number): void {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, fade(color, a0));
  g.addColorStop(1, fade(color, a1));
  c.fillStyle = g;
  c.fillRect(0, Math.min(0, y0), w, 4000);
  c.restore();
}

let fiberCv: HTMLCanvasElement | null = null;
/** 和紙の繊維を、いま描いた絵の上だけに薄くすき込む */
export function fiber(c: C2, w: number, h: number, light: string, dark: string, all = false): void {
  if (!fiberCv) {
    const S = 256;
    fiberCv = bake(S, S, 2, (k) => {
      k.lineCap = 'round';
      for (let i = 0; i < 130; i++) {
        const x = hash(i, 31) * S;
        const y = hash(i, 32) * S;
        const a = hash(i, 33) * TAU;
        const l = 5 + hash(i, 34) * 22;
        const b = (hash(i, 35) - 0.5) * 0.5;
        k.strokeStyle = i % 3 ? '#fff' : '#000';
        k.globalAlpha = 0.25 + hash(i, 37) * 0.5;
        k.lineWidth = 0.4 + hash(i, 36) * 0.7;
        const dx = Math.cos(a) * l;
        const dy = Math.sin(a) * l;
        for (const ox of [-S, 0, S])
          for (const oy of [-S, 0, S]) {
            k.beginPath();
            k.moveTo(x + ox - dx, y + oy - dy);
            k.quadraticCurveTo(x + ox - dy * b, y + oy + dx * b, x + ox + dx, y + oy + dy);
            k.stroke();
          }
      }
    });
  }
  // 白黒の繊維を2色に染め分けるより、薄い重ね塗りで済ませる方が軽い
  const t = bake(256, 256, 2, (k) => {
    k.drawImage(fiberCv!, 0, 0, 256, 256);
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = light;
    k.fillRect(0, 0, 256, 256);
  });
  void dark;
  c.save();
  if (!all) c.globalCompositeOperation = 'source-atop';
  const p = c.createPattern(t, 'repeat')!;
  p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
  c.fillStyle = p;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/**
 * すやり霞(源氏雲)。rows は上から順の [左端, 右端]。段の端は丸く、段の間は丸く切れ込む。
 * h は段の高さ、gap は切れ込みの高さ
 */
export function kumo(p: Path2D, y: number, h: number, gap: number, rows: readonly (readonly [number, number])[], inset = 26): void {
  const R = h / 2;
  const q = gap / 2;
  const Q = Math.PI / 2;
  const n = rows.length;
  const Y = (i: number): number => y + i * (h + gap);
  p.moveTo(rows[0][0], Y(0));
  for (let i = 0; i < n; i++) {
    p.lineTo(rows[i][1], Y(i));
    p.arc(rows[i][1], Y(i) + R, R, -Q, Q);
    if (i < n - 1) p.arc(Math.min(rows[i][1], rows[i + 1][1]) - inset - (i % 2) * inset * 0.7, Y(i) + h + q, q, -Q, Q, true);
  }
  for (let i = n - 1; i >= 0; i--) {
    p.lineTo(rows[i][0], Y(i) + h);
    p.arc(rows[i][0], Y(i) + R, R, Q, Q * 3);
    if (i) p.arc(Math.max(rows[i][0], rows[i - 1][0]) + inset + (i % 2) * inset * 0.7, Y(i) - q, q, Q, -Q, true);
  }
  p.closePath();
}

/** 左右がつながる山の稜線。返した関数で x の高さを引ける。a は [波の数(整数), 高さ, ずれ] */
export function wave(w: number, a: readonly (readonly [number, number, number])[]): (x: number) => number {
  return (x) => {
    let y = 0;
    for (const [n, h, o] of a) y += Math.sin(((x / w) * n + o) * TAU) * h;
    return y;
  };
}
/** 稜線から下を塗る面 */
export function under(w: number, h: number, top: (x: number) => number, step = 8): Path2D {
  return path((p) => {
    p.moveTo(-step, h + 2);
    for (let x = -step; x <= w + step; x += step) p.lineTo(x, top(x));
    p.lineTo(w + step, h + 2);
    p.closePath();
  });
}

/** 平らな光の輪。ぼかしの代わりに、透けた紙を何枚か重ねる */
export function halo(c: C2, x: number, y: number, r: number, color: string, a = 0.12, n = 3): void {
  for (let i = n; i > 0; i--) {
    c.fillStyle = fade(color, a);
    c.beginPath();
    c.arc(x, y, (r * i) / n, 0, TAU);
    c.fill();
  }
}

// ---- 屋根と家 ----
export interface Roof {
  base: string;
  hi: string;
  lo: string;
  rib: string;
}
/** 平側(軒が正面)の瓦屋根。x,y は軒の左下、w は軒の長さ、h は高さ、cut は棟が内へ入る量 */
export function eaves(c: C2, x: number, y: number, w: number, h: number, cut: number, r: Roof, gap = 5, sori = 2.4): void {
  const top = y - h;
  const p = path((k) => {
    k.moveTo(x + cut, top);
    k.lineTo(x + w - cut, top);
    k.quadraticCurveTo(x + w - cut * 0.55, y - h * 0.34, x + w, y - sori);
    k.quadraticCurveTo(x + w * 0.86, y, x + w * 0.5, y);
    k.quadraticCurveTo(x + w * 0.14, y, x, y - sori);
    k.quadraticCurveTo(x + cut * 0.55, y - h * 0.34, x + cut, top);
    k.closePath();
  });
  card(c, p, r.base, { lo: r.lo, lk: 1.6 });
  // 瓦の筋。棟から軒へ、端ほど開く
  c.save();
  c.clip(p);
  c.fillStyle = r.rib;
  const n = Math.max(3, Math.round(w / gap));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const a = x + cut + (w - cut * 2) * t;
    const b = x + w * t;
    c.beginPath();
    c.moveTo(a - 0.35, top);
    c.lineTo(a + 0.35, top);
    c.lineTo(b + 0.75, y);
    c.lineTo(b - 0.75, y);
    c.fill();
  }
  // 軒先の光
  c.fillStyle = r.hi;
  c.beginPath();
  c.moveTo(x - 1, y - sori - 1.7);
  c.quadraticCurveTo(x + w * 0.14, y - 1.7, x + w * 0.5, y - 1.7);
  c.quadraticCurveTo(x + w * 0.86, y - 1.7, x + w + 1, y - sori - 1.7);
  c.lineTo(x + w + 1, y - sori - 0.4);
  c.quadraticCurveTo(x + w * 0.86, y - 0.4, x + w * 0.5, y - 0.4);
  c.quadraticCurveTo(x + w * 0.14, y - 0.4, x - 1, y - sori - 0.4);
  c.fill();
  c.restore();
  // 棟
  const m = Math.max(2.2, h * 0.17);
  c.fillStyle = r.lo;
  c.fillRect(x + cut - 2.4, top - m + 0.8, w - cut * 2 + 4.8, m + 0.6);
  c.fillStyle = r.hi;
  c.fillRect(x + cut - 2.4, top - m, w - cut * 2 + 4.8, m * 0.55);
  c.fillStyle = r.base;
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x + cut - 2.4 : x + w - cut + 2.4;
    c.beginPath();
    c.moveTo(ex - s * 2.6, top + 1.4);
    c.quadraticCurveTo(ex + s * 2.4, top + 0.6, ex + s * 2.8, top - m * 1.7);
    c.quadraticCurveTo(ex - s * 0.4, top - m * 1.2, ex - s * 2.6, top - m * 0.7);
    c.fill();
  }
}
/** 妻側(三角が正面)の屋根。x は中央、y は軒の高さ、w は軒の幅 */
export function gable(c: C2, x: number, y: number, w: number, h: number, r: Roof, wall: string): void {
  const hw = w / 2;
  const t = Math.max(2.6, h * 0.17);
  const line = (k: Path2D, o: number): void => {
    k.moveTo(x - hw, y - 1 + o);
    k.quadraticCurveTo(x - hw * 0.42, y - h * 0.36 + o, x, y - h + o);
    k.quadraticCurveTo(x + hw * 0.42, y - h * 0.36 + o, x + hw, y - 1 + o);
  };
  c.fillStyle = wall;
  c.fill(
    path((k) => {
      line(k, t * 0.6);
      k.closePath();
    }),
  );
  const p = path((k) => {
    line(k, 0);
    k.lineTo(x + hw - 1, y + t);
    k.quadraticCurveTo(x + hw * 0.42, y - h * 0.36 + t * 1.3, x, y - h + t * 1.5);
    k.quadraticCurveTo(x - hw * 0.42, y - h * 0.36 + t * 1.3, x - hw + 1, y + t);
    k.closePath();
  });
  card(c, p, r.base, { hi: r.hi, hk: 1.2, lo: r.lo, lk: 1 });
  c.fillStyle = r.hi;
  c.beginPath();
  c.arc(x, y - h - t * 0.1, t * 0.62, 0, TAU);
  c.fill();
}

// ---- 提灯 ----
export interface Chochin {
  body: string;
  /** 火の通った明るい面 */
  core: string;
  rib: string;
  cap: string;
}
/** 提灯。x,y はつり下げる点、r は胴の半分の幅、k は縦の比 */
export function chochin(c: C2, x: number, y: number, r: number, o: Chochin, k = 1.18): void {
  const h = r * k;
  const cy = y + r * 0.42 + h;
  c.fillStyle = o.cap;
  c.fillRect(x - r * 0.08, y, r * 0.16, r * 0.4);
  c.fillRect(x - r * 0.46, y + r * 0.24, r * 0.92, r * 0.34);
  c.fillRect(x - r * 0.42, cy + h - r * 0.16, r * 0.84, r * 0.34);
  const p = path((q) => {
    q.moveTo(x - r * 0.44, cy - h);
    q.lineTo(x + r * 0.44, cy - h);
    q.bezierCurveTo(x + r * 1.16, cy - h * 0.72, x + r * 1.16, cy + h * 0.72, x + r * 0.44, cy + h);
    q.lineTo(x - r * 0.44, cy + h);
    q.bezierCurveTo(x - r * 1.16, cy + h * 0.72, x - r * 1.16, cy - h * 0.72, x - r * 0.44, cy - h);
  });
  c.fillStyle = o.body;
  c.fill(p);
  c.save();
  c.clip(p);
  c.fillStyle = o.core;
  c.beginPath();
  c.ellipse(x - r * 0.1, cy, r * 0.62, h * 0.86, 0, 0, TAU);
  c.fill();
  // 骨。上ほど上へ、下ほど下へふくらむ
  c.strokeStyle = o.rib;
  c.lineWidth = Math.max(0.35, r * 0.085);
  const n = r > 5 ? 5 : 3;
  for (let i = 1; i <= n; i++) {
    const t = (i / (n + 1)) * 2 - 1;
    c.beginPath();
    c.moveTo(x - r * 1.05, cy + t * h * 0.86);
    c.quadraticCurveTo(x, cy + t * h * 1.16, x + r * 1.05, cy + t * h * 0.86);
    c.stroke();
  }
  c.restore();
}

// ---- 動くもの(毎フレーム) ----
/** いま描いている画面の拡大率 */
export function pxOf(c: C2): number {
  const m = c.getTransform();
  return Math.sqrt(m.a * m.a + m.b * m.b) || 1;
}
interface Stamp {
  px: number;
  cv: HTMLCanvasElement;
}
const stamps = new Map<string, Stamp>();
/** 動かす絵を1回だけ焼いて使い回す。画面の拡大率が変わったら焼き直す */
export function stamp(key: string, w: number, h: number, px: number, draw: (c: C2) => void): HTMLCanvasElement {
  let s = stamps.get(key);
  if (!s || Math.abs(s.px - px) > 0.004) {
    s = { px, cv: bake(w, h, px, draw) };
    stamps.set(key, s);
  }
  return s.cv;
}
export type { BgCam, Theme };
export { bake, fade, hash, mix, pattern };
