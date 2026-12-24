// 背景の枠組み。情景(scenes/<id>.ts)の層を1回だけ焼き、カメラに合わせてずらしながら奥から重ねる。
// 座標は全部、画面(960x540)。カメラが引いても背景の大きさは変えない(遠くの物は、少し下がっても大きさが変わって見えない)。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { Theme } from './theme.ts';
import { SCENES } from './scenes/all.ts';
import { clearStamps, stampScale } from './scenes/kit.ts';
import type { BgCam, Scene, SceneLayer } from './scenes/types.ts';
export type { BgCam } from './scenes/types.ts';

type C2D = CanvasRenderingContext2D;

/** 焼いた1層。上の何も描かれていない所は捨ててある */
interface Sheet {
  l: SceneLayer;
  cv: HTMLCanvasElement;
  pat: CanvasPattern;
  /** 下端の1行だけを縦に伸ばしたもの。下端が見える高さまで登ったときに、画面の下まで埋める */
  foot: CanvasPattern | null;
  /** 焼いた範囲の上端(絵の座標、論理px) */
  top: number;
  /** ここから下は隙間なく不透明(絵の座標)。奥の層を描かずに済む */
  full: number;
  /** 焼いた絵の1画素が論理何pxか */
  sx: number;
  sy: number;
}
interface Baked {
  theme: Theme;
  scene: Scene;
  q: number;
  sheets: Sheet[];
  use: number;
}

// 4K でも、背景は 2 倍の細かさで足りる(主役より少し甘いくらいが、手前が引き立つ)
const MAX_Q = 2;
const KEEP = 2; // 覚えておく舞台の数。境内と今の舞台
let kept: Baked[] = [];
let useNo = 0;
let resizing = 0;

/** 不透明さを行ごとに調べて、上の空きと、隙間なく塗られた行を見つける */
function measure(cv: HTMLCanvasElement, h: number): { top: number; full: number } {
  const w = Math.min(320, cv.width);
  const n = Math.min(Math.ceil(h / 2), cv.height);
  const t = document.createElement('canvas');
  t.width = w;
  t.height = n;
  const k = t.getContext('2d')!;
  k.imageSmoothingQuality = 'medium';
  k.drawImage(cv, 0, 0, w, n);
  const d = k.getImageData(0, 0, w, n).data;
  let top = n;
  let full = n;
  for (let y = n - 1; y >= 0; y--) {
    let lo = 255;
    let hi = 0;
    for (let i = y * w * 4 + 3, e = i + w * 4; i < e; i += 4) {
      const a = d[i];
      if (a < lo) lo = a;
      if (a > hi) hi = a;
    }
    if (hi > 0) top = y;
    if (lo >= 254 && full === y + 1) full = y;
  }
  const s = h / n;
  // 縮めて調べているので、境目は1行ぶん控えめに見る
  return { top: Math.max(0, Math.floor((top - 1) * s)), full: full >= n ? Infinity : Math.min(h, (full + 1) * s) };
}

function bakeLayer(c: C2D, l: SceneLayer, theme: Theme, q: number): Sheet {
  let cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(l.w * q));
  cv.height = Math.max(1, Math.round(l.h * q));
  const k = cv.getContext('2d')!;
  const sx = l.w / cv.width;
  const sy = l.h / cv.height;
  k.scale(1 / sx, 1 / sy);
  k.lineJoin = k.lineCap = 'round';
  l.draw(k, l.w, l.h, theme);
  let { top, full } = measure(cv, l.h);
  let foot: CanvasPattern | null = null;
  if (l.repeatY) {
    top = 0;
    full = Infinity;
  } else {
    if (full < l.h) {
      const row = document.createElement('canvas');
      row.width = cv.width;
      row.height = 1;
      row.getContext('2d')!.drawImage(cv, 0, cv.height - 2, cv.width, 1, 0, 0, cv.width, 1);
      foot = c.createPattern(row, 'repeat');
    }
    const cut = Math.floor(top / sy);
    if (cut > 24) {
      const small = document.createElement('canvas');
      small.width = cv.width;
      small.height = Math.max(1, cv.height - cut);
      small.getContext('2d')!.drawImage(cv, 0, -cut);
      cv.width = cv.height = 0;
      cv = small;
      top = cut * sy;
    } else top = 0;
  }
  return { l, cv, pat: c.createPattern(cv, l.repeatY ? 'repeat' : 'repeat-x')!, foot, top, full, sx, sy };
}

function drop(b: Baked): void {
  for (const s of b.sheets) s.cv.width = s.cv.height = 0; // 大きい絵は、すぐに手放す
}
function bakedFor(c: C2D, theme: Theme, px: number): Baked | null {
  const scene = SCENES[theme.bgKey];
  if (!scene) return null;
  const q = Math.min(MAX_Q, px);
  let b = kept.find((k) => k.theme === theme);
  // 窓の大きさを変えている最中は毎回焼き直さず、落ち着いてから焼く
  if (b && Math.abs(b.q - q) > 0.001 && ++resizing > 20) {
    drop(b);
    kept = kept.filter((k) => k !== b);
    b = undefined;
  }
  if (!b) {
    if (!kept.some((k) => k.scene === scene)) clearStamps();
    b = { theme, scene, q, sheets: scene.layers.map((l) => bakeLayer(c, l, theme, q)), use: 0 };
    kept.push(b);
    if (kept.length > KEEP) {
      kept.sort((p, r) => r.use - p.use);
      const fresh = kept.pop()!; // 新しいものは use が 0 なので最後に来る
      drop(kept.pop()!);
      kept.push(fresh);
    }
  }
  if (Math.abs(b.q - q) <= 0.001) resizing = 0;
  b.use = ++useNo;
  stampScale(b.q);
  return b;
}

let sky: { key: string; g: CanvasGradient } | null = null;
function fillSky(c: C2D, cols: readonly string[], y1: number): void {
  const key = cols.join();
  if (sky?.key !== key) {
    const g = c.createLinearGradient(0, 0, 0, VIEW_H);
    cols.forEach((s, i) => g.addColorStop(cols.length < 2 ? 0 : i / (cols.length - 1), s));
    sky = { key, g };
  }
  c.fillStyle = sky.g;
  c.fillRect(0, 0, VIEW_W, y1);
}

const M = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
function put(c: C2D, p: CanvasPattern, s: Sheet, x: number, y: number, y0: number, y1: number): void {
  if (y1 <= y0) return;
  M.a = s.sx;
  M.d = s.sy;
  M.e = x;
  M.f = y;
  p.setTransform(M);
  c.fillStyle = p;
  c.fillRect(0, y0, VIEW_W, y1 - y0);
}

/** 画面座標(960x540)で呼ばれる。空 → 層(奥から) → 動くもの の順に描く */
export function drawBackground(c: C2D, theme: Theme, cam: BgCam, time: number, px: number): void {
  const b = bakedFor(c, theme, px);
  if (!b) {
    fillSky(c, theme.sky, VIEW_H);
    return;
  }
  const cx = cam.x + cam.w / 2 - VIEW_W / 2;
  const up = Math.max(0, cam.H - cam.y - cam.h); // 世界の底から、どれだけ登ったか
  const n = b.sheets.length;
  // 手前から見ていき、奥の層のうち隠れて見えない行は描かない
  const ys: number[] = [];
  const cuts: number[] = [];
  let floor = VIEW_H;
  for (let i = n - 1; i >= 0; i--) {
    const { l, full } = b.sheets[i];
    const y = l.bottom - l.h + up * (l.depthY ?? l.depth / 2);
    ys[i] = y;
    cuts[i] = floor;
    if (y + full < floor) floor = Math.max(0, y + full);
  }
  if (floor > 0) fillSky(c, b.scene.sky?.(cam, theme) ?? theme.sky, floor);
  for (let i = 0; i < n; i++) {
    const s = b.sheets[i];
    const { l } = s;
    const y = ys[i];
    const scroll = cx * l.depth - (l.drift ?? 0) * time;
    const x = -(((scroll % l.w) + l.w) % l.w);
    if (l.repeatY) put(c, s.pat, s, x, y, 0, cuts[i]);
    else {
      const end = y + l.h;
      put(c, s.pat, s, x, y + s.top, Math.max(0, y + s.top), Math.min(cuts[i], end));
      if (s.foot && end < cuts[i]) put(c, s.foot, s, x, 0, Math.max(0, end - s.sy), cuts[i]);
    }
    if (!l.live) continue;
    // 隣の1枚にはみ出した物が画面の端で急に消えないよう、少し外まで見る
    const m = 160;
    const n0 = Math.floor((scroll - m) / l.w);
    const n1 = Math.floor((scroll + VIEW_W + m) / l.w);
    const v0 = l.repeatY ? Math.floor((-y - m) / l.h) : 0;
    const v1 = l.repeatY ? Math.floor((VIEW_H - y + m) / l.h) : 0;
    for (let v = v0; v <= v1; v++) {
      const ty = y + v * l.h;
      if (ty > VIEW_H || ty + l.h < -m) continue;
      for (let h = n0; h <= n1; h++) {
        c.save();
        c.translate(h * l.w - scroll, ty);
        l.live(c, time, theme, h + v * 7);
        c.restore();
      }
    }
  }
  if (b.scene.live) {
    c.save();
    b.scene.live(c, cam, time, theme);
    c.restore();
  }
}

/** キャラより手前の空気(霧、花びら、火の粉など)。弱く、少なく */
export function drawAir(c: C2D, theme: Theme, cam: BgCam, time: number, _px: number): void {
  const s = SCENES[theme.bgKey];
  if (!s?.air) return;
  c.save();
  s.air(c, cam, time, theme);
  c.restore();
}
