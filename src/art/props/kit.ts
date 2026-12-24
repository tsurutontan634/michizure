// 小物の絵の共通の道具。焼き置き、「怨」の色、縄・紙垂・板・提灯・炎など、いくつもの小物で使う部品。
// 動かない形は最初に1回だけ焼き、毎フレームは貼るだけにする。形を描く関数(slab rope など)は、焼くときに spr の中で呼ぶ。
import type { EntDef, Level } from '../../plat/level.ts';
import type { Ent, PlatState } from '../../plat/state.ts';
import { PAL, addRoundRect, bake, brushOf, fade, hash, mix, pen, whenLost } from '../ink.ts';
import type { Theme } from '../theme.ts';

export type C2D = CanvasRenderingContext2D;
export type Layer = 'back' | 'mid' | 'front';
export interface PropCtx {
  s: PlatState;
  lv: Level;
  theme: Theme;
  time: number;
  me: -1 | 0 | 1;
  px: number;
}
export type PropDraw = (c: C2D, e: Ent, d: EntDef, k: PropCtx, layer: Layer) => void;

export const TAU = Math.PI * 2;
export const sin = Math.sin;
export const cos = Math.cos;
export const abs = Math.abs;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t));
export const outBack = (t: number, s = 1.7): number => ((t = clamp(t, 0, 1) - 1), 1 + t * t * ((s + 1) * t + s));

/** 「怨」の色。触れるとやられる物は全部この色だけで塗る。x=いちばん暗い d=影 b=面 l=光の面 m=暗い赤紫 r=赤紫 p=光る桃 w=白目 */
export const ON = {
  x: '#130819',
  d: '#22102e',
  b: '#391a49',
  l: '#643072',
  m: '#94195a',
  r: '#e2256f',
  p: '#ff86b2',
  w: '#fff0f3',
} as const;
/** 怨の物のふち。暗い背景でも明るい背景でも形が浮く */
export const ON_EDGE = '#ff5c94';

// ======== 焼き置き ========

export interface Spr {
  cv: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface SprOpt {
  /** 紙のふちの太さ(外に見えるのは半分)と色 */
  edge?: number;
  edgeCol?: string;
  /** 紙を重ねたときの落ち影の濃さ。0 で無し */
  shadow?: number;
  /** 字が入っている(書体が届いたら焼き直す) */
  text?: boolean;
  /** 描く向きの回転。光はいつも画面の左上から当たるように直す */
  rot?: number;
  /** 上下・左右の裏返し(光の向きはそのまま) */
  fx?: boolean;
  fy?: boolean;
  /** 焼いた後に全体へ重ねる色(飾りを奥へ沈める) */
  tone?: string;
}
const NO_OPT: SprOpt = {};
let res = 0;
const store = new Map<string, Spr>();
const texts = new Set<string>();
let listening = false;
/** 焼いてある画素の合計 */
let area = 0;
function drop(): void {
  store.clear();
  texts.clear();
  area = 0;
}
whenLost(drop);
/** 場面の変わり目(のれんの裏)に呼ぶ。たまりすぎていたら捨てる。何時間も遊ぶと、全部の章の絵が残るため */
export function trimSprites(max = 40e6): void {
  if (area > max) drop();
}

/** 焼く細かさを決める。画面の大きさが変わったら全部焼き直す */
export function useRes(px: number): void {
  // カメラは端数の位置で動くので、画面より少し細かく焼いておくとぼけない
  const q = Math.min(4, Math.max(2, px * 1.4));
  if (Math.abs(q - res) < 0.01) return;
  res = q;
  drop();
}

/** 切り絵の筆を用意して draw を呼ぶ。edge があれば、先に台紙のふちを描く */
export function cut(c: C2D, draw: (c: C2D) => void, o: SprOpt = NO_OPT): void {
  const old = { ...pen };
  const a = o.rot ?? 0;
  const gx = -0.55;
  const gy = -0.83;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  if (a) c.rotate(a);
  if (o.fx || o.fy) c.scale(o.fx ? -1 : 1, o.fy ? -1 : 1);
  pen.c = c;
  pen.lx = (gx * cos(a) + gy * sin(a)) * (o.fx ? -1 : 1);
  pen.ly = (-gx * sin(a) + gy * cos(a)) * (o.fy ? -1 : 1);
  if (o.edge) {
    pen.edge = o.edge;
    pen.edgeCol = o.edgeCol ?? PAL.paperL;
    draw(c);
  }
  pen.edge = 0;
  draw(c);
  c.restore();
  Object.assign(pen, old);
}

/**
 * 焼いた絵を返す。同じ key なら作り置き。(x0,y0)-(x1,y1) は原点から見た範囲。
 * key には、形を変える値(大きさ・色・舞台など)を全部入れること。
 */
export function spr(key: string, x0: number, y0: number, x1: number, y1: number, draw: (c: C2D) => void, o: SprOpt = NO_OPT): Spr {
  let s = store.get(key);
  if (s) return s;
  const w = x1 - x0;
  const h = y1 - y0;
  let cv = bake(w, h, res || 2, (c) => {
    c.translate(-x0, -y0);
    cut(c, draw, o);
  });
  if (o.tone) {
    const c = brushOf(cv);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = o.tone;
    c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'source-over';
  }
  if (o.shadow) {
    const src = cv;
    cv = document.createElement('canvas');
    cv.width = src.width;
    cv.height = src.height;
    const c = brushOf(cv);
    const q = src.width / w;
    c.drawImage(src, 1.3 * q, 2.2 * q);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = `rgba(28,12,40,${o.shadow})`;
    c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(src, 0, 0);
  }
  s = { cv, x: x0, y: y0, w, h };
  if (store.size > 500) drop();
  area += cv.width * cv.height;
  store.set(key, s);
  if (o.text) {
    texts.add(key);
    if (!listening && typeof document !== 'undefined' && document.fonts?.addEventListener) {
      listening = true;
      document.fonts.addEventListener('loadingdone', () => {
        for (const k of texts) store.delete(k);
        texts.clear();
      });
    }
  }
  return s;
}
/** 焼いた絵を、原点が (x,y) に来るように貼る */
export function put(c: C2D, s: Spr, x: number, y: number): void {
  c.drawImage(s.cv, x + s.x, y + s.y, s.w, s.h);
}
/** 回す・伸ばすなどしてから貼る */
export function putAt(c: C2D, s: Spr, x: number, y: number, rot: number, sx = 1, sy = sx): void {
  const m = c.getTransform();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  if (sx !== 1 || sy !== 1) c.scale(sx, sy);
  c.drawImage(s.cv, s.x, s.y, s.w, s.h);
  c.setTransform(m);
}
/** 薄くして貼る */
export function putA(c: C2D, s: Spr, x: number, y: number, a: number): void {
  if (a <= 0.004) return;
  const g = c.globalAlpha;
  c.globalAlpha = g * Math.min(1, a);
  c.drawImage(s.cv, x + s.x, y + s.y, s.w, s.h);
  c.globalAlpha = g;
}

/** いま画面に映っている世界の範囲 */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export function viewOf(c: C2D): Box {
  const m = c.getTransform();
  // 左右反対に映す画面では m.a が負になる
  const a = -m.e / m.a;
  const b = (c.canvas.width - m.e) / m.a;
  return { x0: Math.min(a, b), y0: -m.f / m.d, x1: Math.max(a, b), y1: (c.canvas.height - m.f) / m.d };
}

// ======== 切り紙の形(焼くときに呼ぶ) ========

export const poly = (...p: number[]): Path2D => {
  const q = new Path2D();
  q.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]);
  q.closePath();
  return q;
};
export const rr = (x: number, y: number, w: number, h: number, r: number): Path2D => {
  const p = new Path2D();
  addRoundRect(p, x, y, w, h, r);
  return p;
};
export const circle = (x: number, y: number, r: number, ry = r): Path2D => {
  const p = new Path2D();
  p.ellipse(x, y, r, ry, 0, 0, TAU);
  return p;
};
/** 左上に光の面、右下に影の面がつく塗り(ink.ts の solid の、形をその場で作る版) */
export function face(p: Path2D, base: string, dark: string, light = '', k = 2.2, kl = 1): void {
  const c = pen.c;
  if (pen.edge > 0) {
    c.lineWidth = pen.edge;
    c.strokeStyle = pen.edgeCol;
    c.stroke(p);
    return;
  }
  const inv = new Path2D();
  inv.rect(-2000, -2000, 4000, 4000);
  inv.addPath(p);
  const { lx, ly } = pen;
  c.save();
  c.clip(p);
  c.fillStyle = light || base;
  c.fill(p);
  if (light) {
    c.translate(-lx * kl, -ly * kl);
    c.fillStyle = base;
    c.fill(p);
    c.translate(lx * kl, ly * kl);
  }
  if (dark) {
    c.translate(lx * k, ly * k);
    c.fillStyle = dark;
    c.fill(inv, 'evenodd');
  }
  c.restore();
}
/** face の、重なり合う丸をまとめた形(雲・茂み・こぶ)用。重なりに変な影が出ない */
export function lump(p: Path2D, base: string, dark: string, light: string, k = 2.4, kl = 1.2): void {
  const c = pen.c;
  if (pen.edge > 0) {
    c.lineWidth = pen.edge;
    c.strokeStyle = pen.edgeCol;
    c.stroke(p);
    return;
  }
  const { lx, ly } = pen;
  c.save();
  c.clip(p);
  c.fillStyle = dark;
  c.fill(p);
  c.translate(lx * k, ly * k);
  c.clip(p);
  c.fillStyle = light;
  c.fill(p);
  c.translate(-lx * (k + kl), -ly * (k + kl));
  c.fillStyle = base;
  c.fill(p);
  c.restore();
}
/** 角丸の板 */
export const slab = (x: number, y: number, w: number, h: number, r: number, base: string, dark: string, light = '', k = 2.2, kl = 1): void => face(rr(x, y, w, h, r), base, dark, light, k, kl);
/** 平らに塗る(台紙のふちにも出る) */
export function flat(p: Path2D, col: string): void {
  const c = pen.c;
  if (pen.edge > 0) {
    c.lineWidth = pen.edge;
    c.strokeStyle = pen.edgeCol;
    c.stroke(p);
  } else {
    c.fillStyle = col;
    c.fill(p);
  }
}
/** 内側の飾り(台紙のふちには出ない) */
export function inner(p: Path2D, col: string | CanvasPattern): void {
  if (pen.edge > 0) return;
  pen.c.fillStyle = col;
  pen.c.fill(p);
}
/** 折れ線。edged なら台紙のふちにも出す */
export function wire(pts: number[], col: string, w: number, edged = false): void {
  const c = pen.c;
  if (pen.edge > 0 && !edged) return;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = pen.edge > 0 ? pen.edgeCol : col;
  c.lineWidth = pen.edge > 0 ? w + pen.edge : w;
  c.stroke();
}

/** 板の木目。細長い切り紙を散らす */
export function grain(x: number, y: number, w: number, h: number, dark: string, light: string, seed = 0, gap = 5): void {
  if (pen.edge > 0) return;
  const c = pen.c;
  const n = Math.max(1, Math.round((w * h) / (gap * 34)));
  for (let i = 0; i < n; i++) {
    const l = 7 + hash(i, seed) * Math.min(22, w * 0.4);
    const gx = x + 2 + hash(i, seed + 1) * Math.max(1, w - l - 4);
    const gy = y + 1.6 + ((i + 0.5 + (hash(i, seed + 2) - 0.5) * 0.7) / n) * (h - 3.2);
    const t = 0.45 + hash(i, seed + 3) * 0.45;
    c.fillStyle = i % 3 === 1 ? light : dark;
    c.beginPath();
    c.moveTo(gx, gy);
    c.quadraticCurveTo(gx + l / 2, gy - t, gx + l, gy);
    c.quadraticCurveTo(gx + l / 2, gy + t, gx, gy);
    c.fill();
  }
}

/** 横に渡した木の板。上の面が明るく、下に影。木口(両端)も見せる */
export function plank(x: number, y: number, w: number, h: number, o: { base?: string; dark?: string; light?: string; r?: number; seed?: number; top?: number } = {}): void {
  const base = o.base ?? PAL.wood;
  const dark = o.dark ?? PAL.woodD;
  const light = o.light ?? PAL.woodL;
  slab(x, y, w, h, o.r ?? 2, base, dark, light, Math.min(2.4, h * 0.22), 0.8);
  if (pen.edge > 0) return;
  const t = o.top ?? Math.min(4, h * 0.32);
  const c = pen.c;
  c.save();
  c.clip(rr(x, y, w, h, o.r ?? 2));
  c.fillStyle = light;
  c.fillRect(x, y, w, t);
  c.fillStyle = mix(light, PAL.paperL, 0.45);
  c.fillRect(x, y, w, Math.max(0.8, t * 0.3));
  grain(x + 3, y + t, w - 6, h - t - 1, fade(dark, 0.55), fade(light, 0.6), o.seed ?? 0);
  c.restore();
}

/** 飾り金具。箪笥や神輿の角に打つ、先のとがった真鍮の板。dir は尖る向き */
export function fitting(x: number, y: number, w: number, h: number, dir: 1 | -1, o: { base?: string; dark?: string; light?: string } = {}): void {
  const p = new Path2D();
  const t = Math.min(h * 0.5, w * 0.55);
  const X = (u: number): number => (dir > 0 ? x + u : x + w - u);
  p.moveTo(X(0), y);
  p.lineTo(X(w - t), y);
  p.quadraticCurveTo(X(w - t * 0.55), y + h * 0.3, X(w), y + h / 2);
  p.quadraticCurveTo(X(w - t * 0.55), y + h * 0.7, X(w - t), y + h);
  p.lineTo(X(0), y + h);
  p.closePath();
  face(p, o.base ?? PAL.gold, o.dark ?? PAL.goldD, o.light ?? PAL.goldL, 1.3, 0.7);
  if (pen.edge > 0) return;
  inner(circle(X(w * 0.4) + 0.3, y + h / 2 + 0.4, Math.min(1.5, h * 0.15)), PAL.woodX);
  inner(circle(X(w * 0.4), y + h / 2, Math.min(1.2, h * 0.12)), PAL.goldL);
}
/** 丸い鋲 */
export function stud(x: number, y: number, r: number, base: string = PAL.gold, dark: string = PAL.goldD, light: string = PAL.goldL): void {
  if (pen.edge > 0) return;
  inner(circle(x + r * 0.25, y + r * 0.4, r), dark);
  inner(circle(x, y, r * 0.92), base);
  inner(circle(x - r * 0.3, y - r * 0.32, r * 0.36), light);
}

export type Pts = [number, number][];
/** たるんだ線を点の列にする */
export function sagPts(x0: number, y0: number, x1: number, y1: number, sag: number, n = 20): Pts {
  const p: Pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.push([lerp(x0, x1, t), lerp(y0, y1, t) + sag * 4 * t * (1 - t)]);
  }
  return p;
}
/** よった縄。太さは w(関数なら 0〜1 の位置ごと) */
export function rope(pts: Pts, w: number | ((t: number) => number), o: { base?: string; dark?: string; light?: string; twist?: number } = {}): void {
  const c = pen.c;
  const W = typeof w === 'number' ? () => w : w;
  const base = o.base ?? PAL.straw;
  const dark = o.dark ?? PAL.strawD;
  const light = o.light ?? PAL.strawL;
  let len = 0;
  const at: number[] = [0];
  for (let i = 1; i < pts.length; i++) at.push((len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
  const pos = (d: number): [number, number, number] => {
    let i = 1;
    while (i < pts.length - 1 && at[i] < d) i++;
    const t = (d - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]);
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    return [lerp(ax, bx, t), lerp(ay, by, t), Math.atan2(by - ay, bx - ax)];
  };
  const body = (grow: number, col: string): void => {
    c.strokeStyle = col;
    for (let i = 1; i < pts.length; i++) {
      c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.lineTo(pts[i][0], pts[i][1]);
      c.lineWidth = Math.max(0.5, W(at[i] / len) + grow);
      c.stroke();
    }
  };
  if (pen.edge > 0) {
    body(pen.edge, pen.edgeCol);
    return;
  }
  body(0, dark);
  // 斜めの撚り目を、手前の束から順に重ねる
  const tw = o.twist ?? 1;
  let d = W(0) * 0.2;
  while (d < len) {
    const q = W(d / len);
    const [x, y, a] = pos(d);
    c.save();
    c.translate(x, y);
    c.rotate(a + 0.95 * tw);
    c.fillStyle = base;
    c.beginPath();
    c.ellipse(0, 0, q * 0.6, q * 0.29, 0, 0, TAU);
    c.fill();
    c.restore();
    // 光は上の面にだけ
    c.save();
    c.translate(x + pen.lx * q * 0.16, y + pen.ly * q * 0.2);
    c.rotate(a + 0.95 * tw);
    c.fillStyle = light;
    c.beginPath();
    c.ellipse(-q * 0.12 * tw, 0, q * 0.3, q * 0.12, 0, 0, TAU);
    c.fill();
    c.restore();
    d += q * 0.66;
  }
}
/** 縄の房(切り口の藁) */
export function tassel(x: number, y: number, w: number, h: number, seed = 0): void {
  const c = pen.c;
  const n = 7;
  const tips: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    tips.push([x + u * w * (0.55 + hash(i, seed) * 0.1), y + h * (0.86 + hash(i, seed + 1) * 0.16) - abs(u) * h * 0.08]);
  }
  const p = new Path2D();
  p.moveTo(x - w * 0.3, y);
  for (let i = 0; i < n; i++) {
    p.lineTo(tips[i][0], tips[i][1]);
    if (i < n - 1) p.lineTo((tips[i][0] + tips[i + 1][0]) / 2, y + h * 0.74);
  }
  p.lineTo(x + w * 0.3, y);
  p.closePath();
  face(p, PAL.straw, PAL.strawD, PAL.strawL, w * 0.16, 0.7);
  if (pen.edge > 0) return;
  c.strokeStyle = fade(PAL.strawD, 0.8);
  c.lineWidth = 0.55;
  c.beginPath();
  for (let i = 1; i < n - 1; i++) {
    c.moveTo(lerp(x, tips[i][0], 0.35), y + h * 0.2);
    c.lineTo(tips[i][0], tips[i][1] - h * 0.12);
  }
  c.stroke();
  slab(x - w * 0.36, y - h * 0.06, w * 0.72, h * 0.18, h * 0.06, PAL.strawD, PAL.woodD, PAL.straw, 1, 0.5);
}

/** 紙垂(しで)。(0,0) が付け根。高さ 24 の設計 */
export function shide(col: string = PAL.paperL, dark: string = '#dccabb'): void {
  const z: [number, number][] = [[0, 0], [2.6, 7], [-2.4, 12.6], [3, 19.4], [-0.6, 25]];
  for (let i = z.length - 2; i >= 0; i--) {
    const [ax, ay] = z[i];
    const [bx, by] = z[i + 1];
    const w = 3.7;
    flat(poly(ax - w, ay, ax + w, ay, bx + w, by, bx - w, by), i % 2 ? dark : col);
  }
}

/** 提灯。(x,y) が上の口の中央。w は胴の太さ、h は口から口まで。glow は中の明かり 0〜1 */
export function lampion(x: number, y: number, w: number, h: number, o: { col: string; dark: string; light: string; rim?: string; rimL?: string; glow?: number; warm?: string }): void {
  const c = pen.c;
  const r = w / 2;
  const cap = Math.max(1.8, h * 0.1);
  const mouth = r * 0.56;
  const p = new Path2D();
  p.moveTo(x - mouth, y + cap * 0.6);
  p.bezierCurveTo(x - r * 1.16, y + h * 0.16, x - r * 1.16, y + h * 0.84, x - mouth, y + h - cap * 0.6);
  p.lineTo(x + mouth, y + h - cap * 0.6);
  p.bezierCurveTo(x + r * 1.16, y + h * 0.84, x + r * 1.16, y + h * 0.16, x + mouth, y + cap * 0.6);
  p.closePath();
  face(p, o.col, o.dark, o.light, r * 0.34, r * 0.2);
  if (pen.edge === 0) {
    c.save();
    c.clip(p);
    if (o.glow) {
      inner(circle(x, y + h * 0.54, r * 0.72, h * 0.36), fade(o.warm ?? PAL.glow, 0.4 * o.glow));
      inner(circle(x, y + h * 0.56, r * 0.42, h * 0.24), fade(o.warm ?? PAL.glow, 0.6 * o.glow));
    }
    // ひごの筋
    c.strokeStyle = fade(o.dark, 0.7);
    c.lineWidth = Math.max(0.5, h * 0.02);
    const n = Math.max(3, Math.round(h / 4.2));
    c.beginPath();
    for (let i = 1; i < n; i++) {
      const gy = y + cap * 0.5 + ((h - cap) * i) / n;
      c.moveTo(x - r * 1.1, gy - h * 0.012);
      c.quadraticCurveTo(x, gy + h * 0.045, x + r * 1.1, gy - h * 0.012);
    }
    c.stroke();
    c.restore();
  }
  const rim = o.rim ?? PAL.ink;
  const rl = o.rimL ?? PAL.inkL;
  slab(x - mouth * 1.12, y, mouth * 2.24, cap, cap * 0.35, rim, PAL.nightX, rl, 0.8, 0.5);
  slab(x - mouth * 1.12, y + h - cap, mouth * 2.24, cap, cap * 0.35, rim, PAL.nightX, rl, 0.8, 0.5);
}

// ======== 毎フレーム描く軽いもの ========

/** 炎。(x,y) が芯の根もと、s が高さ。色は外・中・芯 */
export function flame(c: C2D, x: number, y: number, s: number, t: number, col: readonly [string, string, string], seed = 0): void {
  const w = [0.44, 0.29, 0.15];
  const h = [1, 0.7, 0.4];
  for (let i = 0; i < 3; i++) {
    const q = 1 + 0.09 * sin(t * 11 + seed * 2.1 + i * 1.3);
    const H = s * h[i] * q;
    const W = s * w[i];
    const tip = s * 0.16 * (sin(t * 7.3 + seed * 1.7 + i * 0.7) + 0.5 * sin(t * 13.1 + seed)) * (1 - i * 0.25);
    c.fillStyle = col[i];
    c.beginPath();
    c.moveTo(x + tip, y - H);
    c.bezierCurveTo(x + W * 0.35 + tip * 0.4, y - H * 0.66, x + W * 1.08, y - H * 0.5, x + W * 0.86, y - H * 0.16);
    c.quadraticCurveTo(x + W * 0.6, y + s * 0.04, x, y + s * 0.04);
    c.quadraticCurveTo(x - W * 0.6, y + s * 0.04, x - W * 0.86, y - H * 0.16);
    c.bezierCurveTo(x - W * 1.1, y - H * 0.46, x - W * 0.3 + tip * 0.3, y - H * 0.6, x + tip, y - H);
    c.fill();
  }
}
export const FIRE = {
  michi: ['#ff5a2e', '#ffb03a', '#fff3b8'],
  zure: ['#12b3a2', '#76edcb', '#f1fff2'],
  warm: ['#ff9d2e', '#ffd257', '#fffbe0'],
} as const;

/** 灯りの輪。ぼかさずに、透けた紙を何枚か重ねた光。r=1 の大きさで焼き、貼るときに伸ばす */
export function halo(col: string): Spr {
  return spr('halo' + col, -64, -64, 64, 64, (c) => {
    for (const [r, a] of [[63, 0.1], [47, 0.12], [31, 0.15], [17, 0.2]]) {
      c.fillStyle = fade(col, a);
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const q = (i / 40) * TAU;
        const d = r * (1 - 0.025 * (1 + cos(q * 10 + r)));
        c.lineTo(cos(q) * d, sin(q) * d);
      }
      c.fill();
    }
  });
}
export function glowAt(c: C2D, col: string, x: number, y: number, r: number, a: number, rot = 0): void {
  if (a <= 0.01) return;
  const g = c.globalAlpha;
  c.globalAlpha = g * Math.min(1, a);
  putAt(c, halo(col), x, y, rot, r / 63);
  c.globalAlpha = g;
}
/** 四つ角の光 */
export function twinkle(c: C2D, x: number, y: number, r: number, col: string): void {
  if (r < 0.2) return;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

/** 怨の目。にらむ目は「触れると危ない」の共通の印。open 0〜1、look は視線、hot で光る */
export function evilEye(c: C2D, x: number, y: number, r: number, look: readonly [number, number], open = 1, hot = 0, slant = 0): void {
  c.save();
  c.translate(x, y);
  if (slant) c.rotate(slant);
  const h = r * 0.78 * open;
  // 落ちくぼんだ縁
  c.fillStyle = ON.x;
  c.beginPath();
  c.moveTo(-r * 1.28, r * 0.06);
  c.quadraticCurveTo(-r * 0.1, -r * 1.3, r * 1.28, r * 0.06);
  c.quadraticCurveTo(0, r * 1.25, -r * 1.28, r * 0.06);
  c.fill();
  if (open < 0.08) {
    c.strokeStyle = ON.r;
    c.lineWidth = Math.max(0.9, r * 0.16);
    c.beginPath();
    c.moveTo(-r * 0.92, 0);
    c.quadraticCurveTo(0, r * 0.4, r * 0.92, 0);
    c.stroke();
    c.restore();
    return;
  }
  c.beginPath();
  c.moveTo(-r, 0);
  c.quadraticCurveTo(-r * 0.1, -h * 1.9, r, 0);
  c.quadraticCurveTo(0, h * 1.9, -r, 0);
  c.fillStyle = hot > 0 ? mix(ON.w, ON.p, hot * 0.7) : ON.w;
  c.fill();
  c.save();
  c.clip();
  const ix = look[0] * r * 0.34;
  const iy = look[1] * h * 0.4;
  c.fillStyle = ON.r;
  c.beginPath();
  c.arc(ix, iy, r * 0.52, 0, TAU);
  c.fill();
  c.fillStyle = ON.x;
  c.beginPath();
  c.ellipse(ix, iy, r * (0.17 + 0.1 * hot), r * 0.42, 0, 0, TAU);
  c.fill();
  c.fillStyle = ON.w;
  c.beginPath();
  c.arc(ix - r * 0.17, iy - r * 0.2, r * 0.12, 0, TAU);
  c.fill();
  // 上まぶたの影
  c.fillStyle = fade(ON.b, 0.55);
  c.beginPath();
  c.moveTo(-r, 0);
  c.quadraticCurveTo(-r * 0.1, -h * 1.9, r, 0);
  c.quadraticCurveTo(-r * 0.1, -h * 1.05, -r, 0);
  c.fill();
  c.restore();
  c.restore();
}

/** いちばん近い主役への向き(-1〜1)。にらむ目に使う */
export function lookAt(k: PropCtx, x: number, y: number): [number, number] {
  let bx = 0;
  let by = 1;
  let best = 1e9;
  for (const h of k.s.h) {
    if (!h || h.gone) continue;
    const dx = h.x + h.w / 2 - x;
    const dy = h.y + h.h / 2 - y;
    const d = Math.hypot(dx, dy);
    if (d < best) {
      best = d;
      bx = dx / (d || 1);
      by = dy / (d || 1);
    }
  }
  return [bx, by];
}
/** 部品に乗っている主役の数(頭に乗った相方も数える)。盤面の計算と同じ数え方 */
export function riders(k: PropCtx, id: number): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const h = k.s.h[i];
    if (!h || h.gone) continue;
    if (h.on === 2 && h.onId === id) n++;
    else if (h.on === 3) {
      const o = k.s.h[1 - i];
      if (o.on === 2 && o.onId === id) n++;
    }
  }
  return n;
}
/** 向きの文字を、下向きを 0 とした角度に直す */
export const DIR_ROT: Record<string, number> = { D: 0, L: Math.PI / 2, U: Math.PI, R: -Math.PI / 2 };
export const DIR_V: Record<string, readonly [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
