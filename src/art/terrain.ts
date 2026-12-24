// 地形の絵。つながった1枚の切り絵に見せる。
// - 動かない物は 16x9 タイルの区切りごとに canvas へ焼き、毎フレームは貼るだけ。遠ざかった区切りは捨てる。
// - 飾りの形は、すべて世界の座標から決める。だから、どの区切りで描いても隣とぴたりとつながる。
// - 毎フレーム描くのは、返る木札(FLIP)・ベルト(CONV)・液体(LIQUID)だけ。
import { T } from '../plat/consts.ts';
import { TL, isSolidCode } from '../plat/level.ts';
import type { Level } from '../plat/level.ts';
import type { Theme } from './theme.ts';
import { PAL, addRoundRect, fade, hash, mix, pattern, rgba, roundRect } from './ink.ts';

export interface TerrainState {
  /** 0 のとき FLIP_R、1 のとき FLIP_B が実体 */
  flip: 0 | 1;
  /** 入れ替わってからの秒 */
  flipT: number;
  me: -1 | 0 | 1;
  /** 見え方の章か。true のとき、see 付きのタイルは本人の画面にだけ出す */
  see: boolean;
  time: number;
  /** 跳ね床の予告の残りフレーム(0=なし)。実体の側が震える */
  warn?: number;
}
export interface Terrain {
  /** 見えている範囲(世界px)だけ描く。世界座標の変換がかかった状態で呼ばれる */
  draw(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  /** 液体の水面など、キャラより手前に描くもの */
  drawFront(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  dispose(): void;
}

type C2 = CanvasRenderingContext2D;
type Test = (x: number, y: number) => boolean;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

// ======== 形の下ごしらえ ========

/** 升目の範囲。x1,y1 は含まない */
interface Win {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 升目の集まりの外形をたどり、角の点の列(x,y,x,y,…)を返す。進む向きの右側が中身 */
function trace(inside: Test, w: Win): number[][] {
  const nx = w.x1 - w.x0 + 1;
  const out = new Uint8Array(nx * (w.y1 - w.y0 + 1)); // その点から出る辺。1=右 2=下 4=左 8=上
  const at = (x: number, y: number): boolean => x >= w.x0 && x < w.x1 && y >= w.y0 && y < w.y1 && inside(x, y);
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      if (!at(x, y)) continue;
      const i = (y - w.y0) * nx + x - w.x0;
      if (!at(x, y - 1)) out[i] |= 1;
      if (!at(x + 1, y)) out[i + 1] |= 2;
      if (!at(x, y + 1)) out[i + nx + 1] |= 4;
      if (!at(x - 1, y)) out[i + nx] |= 8;
    }
  const step = [1, nx, -1, -nx];
  const loops: number[][] = [];
  for (let i = 0; i < out.length; i++)
    while (out[i]) {
      let d0 = 0;
      while (!(out[i] & (1 << d0))) d0++;
      const pts: number[] = [];
      let v = i;
      let d = d0;
      for (;;) {
        out[v] &= ~(1 << d);
        v += step[d];
        const bits = v === i ? out[v] | (1 << d0) : out[v];
        // 斜めに接する角では右へ曲がり、別々の形として扱う
        const n = bits & (1 << ((d + 1) & 3)) ? (d + 1) & 3 : bits & (1 << d) ? d : (d + 3) & 3;
        if (n !== d) pts.push(w.x0 + (v % nx), w.y0 + Math.floor(v / nx));
        if (v === i && n === d0) break;
        d = n;
      }
      loops.push(pts);
    }
  return loops;
}
/** 点の列を unit 倍して、中身の側へ d だけ寄せる(負なら外へふくらむ) */
function inset(loops: number[][], unit: number, d: number): number[][] {
  return loops.map((l) => {
    const n = l.length;
    const o: number[] = [];
    for (let i = 0; i < n; i += 2) {
      const ux = Math.sign(l[i] - l[(i + n - 2) % n]);
      const uy = Math.sign(l[i + 1] - l[(i + n - 1) % n]);
      const vx = Math.sign(l[(i + 2) % n] - l[i]);
      const vy = Math.sign(l[(i + 3) % n] - l[i + 1]);
      o.push(l[i] * unit + (-uy - vy) * d, l[i + 1] * unit + (ux + vx) * d);
    }
    return o;
  });
}
/** 角を丸めた外形。r(k,i,turn) は、k番目の輪の i 番目の角の丸み。turn は外側の角なら正、内側の角なら負 */
function rounded(loops: number[][], r: (k: number, i: number, turn: number) => number): Path2D {
  const p = new Path2D();
  loops.forEach((l, k) => {
    const n = l.length;
    for (let i = 0; i < n; i += 2) {
      const bx = l[i];
      const by = l[i + 1];
      const ax = bx - l[(i + n - 2) % n];
      const ay = by - l[(i + n - 1) % n];
      const cx = l[(i + 2) % n] - bx;
      const cy = l[(i + 3) % n] - by;
      const la = Math.abs(ax + ay);
      const lc = Math.abs(cx + cy);
      const q = Math.min(r(k, i, ax * cy - ay * cx), la / 2, lc / 2);
      const sx = bx - (ax / la) * q;
      const sy = by - (ay / la) * q;
      if (i) p.lineTo(sx, sy);
      else p.moveTo(sx, sy);
      if (q > 0) p.arcTo(bx, by, bx + (cx / lc) * q, by + (cy / lc) * q, q);
    }
    p.closePath();
  });
  return p;
}
/** はさみで切ったようにゆらいだ外形。点の位置は世界の格子に固定する。curve=false なら角ばった切り口 */
function cut(loops: number[][], step: number, amp: number, seed: number, curve: boolean): Path2D {
  const p = new Path2D();
  for (const l of loops) {
    const n = l.length;
    const q: number[] = [];
    for (let i = 0; i < n; i += 2) {
      const ax = l[i];
      const ay = l[i + 1];
      const bx = l[(i + 2) % n];
      const by = l[(i + 3) % n];
      const hz = ay === by;
      const s0 = hz ? ax : ay;
      const s1 = hz ? bx : by;
      const lo = Math.min(s0, s1);
      const hi = Math.max(s0, s1);
      const base = hz ? ay : ax;
      const k0 = Math.ceil((lo + 3) / step - 0.5);
      const k1 = Math.floor((hi - 3) / step - 0.5);
      for (let j = 0; j <= k1 - k0; j++) {
        const k = s1 > s0 ? k0 + j : k1 - j;
        const key = Math.round(base) * 2 + (hz ? 0 : 1) + seed * 7919;
        const s = (k + 0.5) * step + (hash(k, key + 31) - 0.5) * step * 0.45;
        const o = base + (hash(k, key) - 0.5) * 2 * amp;
        if (hz) q.push(s, o);
        else q.push(o, s);
      }
    }
    const m = q.length;
    if (m < 6) continue;
    if (curve) {
      p.moveTo((q[m - 2] + q[0]) / 2, (q[m - 1] + q[1]) / 2);
      for (let i = 0; i < m; i += 2) p.quadraticCurveTo(q[i], q[i + 1], (q[i] + q[(i + 2) % m]) / 2, (q[i + 1] + q[(i + 3) % m]) / 2);
    } else for (let i = 0; i < m; i += 2) i ? p.lineTo(q[i], q[i + 1]) : p.moveTo(q[i], q[i + 1]);
    p.closePath();
  }
  return p;
}
/** 世界の x に固定した、不ぞろいな区切りの列。両端は必ず x0 と x1 */
function cuts(x0: number, x1: number, step: number, jit: number, seed: number): number[] {
  const out = [x0];
  for (let k = Math.ceil(x0 / step); k * step < x1; k++) {
    const x = k * step + (hash(k, seed) - 0.5) * jit * step;
    if (x > x0 + step * 0.42 && x < x1 - step * 0.42) out.push(x);
  }
  out.push(x1);
  return out;
}
const fillPoly = (c: C2, ...p: number[]): void => {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
};
const dot = (c: C2, x: number, y: number, r: number): void => {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};

// ======== 焼くときの道具一式 ========

/** 地面の色の段階 */
interface Cols {
  top: string;
  topL: string;
  topD: string;
  face: string;
  lite: string;
  line: string;
  shade: string;
  d1: string; // 奥まった面。数が大きいほど深い
  d2: string;
  d3: string;
  back: string; // 紙と紙のすきまに見える、いちばん暗い色
}
interface Bk {
  c: C2;
  th: Theme;
  P: Cols;
  /** 余白つきの範囲(タイル) */
  w: Win;
  code: (x: number, y: number) => number;
  solid: Test;
  ground: Test;
  /** 世界px の点が、すき間からどれだけ奥にあるか(半タイル単位。0=外) */
  deep: (x: number, y: number) => number;
  all: Path2D;
  inv: Path2D;
}
/** 上(または下)に開いた縁の、ひと続き。単位は px */
interface Run {
  x0: number;
  x1: number;
  y: number;
  /** 端の様子。0=外に開いた角 1=壁に突き当たる 2=別の物の面へ続く */
  l: 0 | 1 | 2;
  r: 0 | 1 | 2;
}

function colsOf(th: Theme): Cols {
  const g = th.ground;
  const night = mix(PAL.nightX, g.shade, 0.25);
  return {
    top: g.top,
    topL: mix(g.top, '#fffbe6', 0.42),
    topD: mix(g.top, mix(g.shade, PAL.nightX, 0.2), 0.42),
    face: g.face,
    lite: mix(g.face, '#fff4dc', 0.3),
    line: g.line,
    shade: g.shade,
    d1: mix(g.face, g.shade, 0.42),
    d2: mix(g.face, g.shade, 0.8),
    d3: mix(g.shade, night, 0.34),
    back: mix(g.shade, night, 0.62),
  };
}

function runsOf(b: Bk, up: 1 | -1): Run[] {
  const { w } = b;
  const out: Run[] = [];
  const open = (x: number, y: number): boolean => b.ground(x, y) && !b.solid(x, y - up) && b.code(x, y - up) !== TL.LIQUID;
  const end = (x: number, y: number): 0 | 1 | 2 => (!b.solid(x, y) ? 0 : b.solid(x, y - up) ? 1 : 2);
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      if (!open(x, y)) continue;
      let e = x + 1;
      while (e < w.x1 && open(e, y)) e++;
      out.push({ x0: x * T, x1: e * T, y: (up === 1 ? y : y + 1) * T, l: x === w.x0 ? 2 : end(x - 1, y), r: e === w.x1 ? 2 : end(e, y) });
      x = e;
    }
  return out;
}

// ======== 地面の面(中身の絵) ========
// 呼ばれる時点で、固い物ぜんぶの外形で切り抜かれている。

const fillWin = (b: Bk): void => {
  b.c.fillRect(b.w.x0 * T, b.w.y0 * T, (b.w.x1 - b.w.x0) * T, (b.w.y1 - b.w.y0) * T);
};
/** すき間から k(半タイル)以上奥まった所の外形 */
function deepLoops(b: Bk, k: number, off: number): number[][] {
  const { w } = b;
  return inset(
    trace((x, y) => b.deep(x * 16 + 8, y * 16 + 8) >= k, { x0: w.x0 * 2, y0: w.y0 * 2, x1: w.x1 * 2, y1: w.y1 * 2 }),
    16,
    off,
  );
}
/** 奥まった面。手前の紙をくり抜いた穴の奥に、暗い紙がもう1枚見える */
function recess(b: Bk, p: Path2D, col: string, motif: number, sh = 0.4): void {
  const { c, w } = b;
  c.save();
  c.clip(p);
  c.fillStyle = col;
  fillWin(b);
  if (motif > 0) {
    c.fillStyle = pattern(c, b.th.motif, fade(b.P.line, motif), 1.5);
    fillWin(b);
  }
  // 手前の紙の縁が、左上からの光で落とす影
  const inv = new Path2D();
  inv.rect(w.x0 * T - 50, w.y0 * T - 50, (w.x1 - w.x0) * T + 100, (w.y1 - w.y0) * T + 100);
  inv.addPath(p);
  c.translate(2.4, 4);
  c.fillStyle = fade(b.P.back, sh);
  c.fill(inv, 'evenodd');
  c.restore();
}
/** 深さに応じた面の色 */
const deepCol = (P: Cols, d: number): string => (d < 3 ? P.face : d < 7 ? mix(P.face, P.d2, (d - 2) / 5) : mix(P.d2, P.d3, Math.min(1, (d - 6) / 5)));
/** 升目を1つずつ。中身の升だけ */
function eachCell(b: Bk, sx: number, sy: number, f: (ix: number, iy: number) => void): void {
  const { w } = b;
  for (let iy = Math.floor((w.y0 * T) / sy); iy <= Math.ceil((w.y1 * T) / sy); iy++)
    for (let ix = Math.floor((w.x0 * T) / sx); ix <= Math.ceil((w.x1 * T) / sx); ix++) f(ix, iy);
}
/** その点か、まわりが固いか(升が外形にかかっているか) */
const touches = (b: Bk, x: number, y: number, r: number): boolean =>
  b.deep(x, y) > 0 || b.deep(x - r, y - r) > 0 || b.deep(x + r, y - r) > 0 || b.deep(x - r, y + r) > 0 || b.deep(x + r, y + r) > 0;

/** 小石。面に埋まって見えるよう、色の差は小さく */
function pebbles(b: Bk, rate: number, col: string, lite: string, dark: string): void {
  const { c, w } = b;
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      const h = hash(x * 131 + 17, y * 57 + 3);
      if (h > rate || !b.ground(x, y)) continue;
      const px = x * T + 9 + hash(x, y * 3 + 1) * 14;
      const py = y * T + 19 + hash(x * 3 + 1, y) * 7;
      const at = b.deep(px, py);
      if (at < 1 || [[-11, 0], [11, 0], [0, 11], [0, -9]].some(([dx, dy]) => Math.max(1, b.deep(px + dx, py + dy)) !== Math.max(1, at) || !b.deep(px + dx, py + dy))) continue;
      const r = 2.6 + hash(x + 9, y + 9) * 3.4;
      const dk = b.deep(px, py) >= 5 ? 0.6 : 0;
      const put = (dx: number, dy: number, k: number, s: string): void => {
        c.fillStyle = dk ? mix(s, b.P.d2, dk) : s;
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + h * 9;
          const q = r * k * (0.82 + hash(i + x, y) * 0.36);
          c.lineTo(px + dx + Math.cos(a) * q * 1.3, py + dy + Math.sin(a) * q * 0.86);
        }
        c.closePath();
        c.lineJoin = 'round';
        c.fill();
      };
      put(0.9, 1.4, 1.06, dark);
      put(0, 0, 1, col);
      put(-r * 0.2, -r * 0.24, 0.56, lite);
    }
}

/** 土。層になった土を、色紙の重ねで見せる */
function earth(b: Bk): void {
  const { P } = b;
  recess(b, cut(deepLoops(b, 2, 4), 16, 3.4, 1, true), P.d1, 0.2);
  recess(b, cut(deepLoops(b, 5, 0), 16, 5, 2, true), P.d2, 0.16);
  recess(b, cut(deepLoops(b, 9, 0), 32, 9, 3, true), P.d3, 0.1);
  pebbles(b, 0.26, mix(P.line, P.face, 0.15), mix(P.line, '#fff4dc', 0.3), fade(P.back, 0.4));
}

/** ずらした格子点 */
const jig = (ix: number, iy: number, sx: number, sy: number, ax: number, ay: number, seed: number): [number, number] => [
  ix * sx + (hash(ix * 3 + seed, iy) - 0.5) * 2 * ax,
  iy * sy + (hash(ix, iy * 3 + seed) - 0.5) * 2 * ay,
];
/** 岩。角ばった切り口の層と、ところどころに光の当たる面 */
function rock(b: Bk): void {
  const { c, P } = b;
  const facets = (rate: number, seed: number, k: number): void => {
    const S = 46;
    eachCell(b, S, S, (ix, iy) => {
      const h = hash(ix + seed, iy + 7);
      if (h > rate || !touches(b, (ix + 0.5) * S, (iy + 0.5) * S, S * 0.6)) return;
      const p = jig(ix, iy, S, S, 14, 12, seed);
      const q = jig(ix + 1, iy, S, S, 14, 12, seed);
      const r = jig(ix + 1, iy + 1, S, S, 14, 12, seed);
      const t = jig(ix, iy + 1, S, S, 14, 12, seed);
      // 1つの出っぱりを、左上の明るい面と右下の暗い面の2枚で作る
      const m = [(p[0] + r[0]) / 2 + (h / rate - 0.5) * 16, (p[1] + r[1]) / 2 + 4];
      c.fillStyle = fade(P.line, k);
      fillPoly(c, p[0], p[1], q[0], q[1], m[0], m[1], t[0], t[1]);
      c.fillStyle = fade(P.back, k * 0.62);
      fillPoly(c, q[0], q[1], r[0], r[1], t[0], t[1], m[0], m[1]);
    });
  };
  facets(0.5, 5, 0.34);
  recess(b, cut(deepLoops(b, 3, 2), 24, 6, 1, false), P.d1, 0);
  c.save();
  c.clip(cut(deepLoops(b, 3, 2), 24, 6, 1, false));
  facets(0.42, 15, 0.2);
  c.restore();
  recess(b, cut(deepLoops(b, 6, 0), 32, 9, 2, false), P.d2, 0.14);
  recess(b, cut(deepLoops(b, 10, 0), 32, 10, 3, false), P.d3, 0.1);
}

/** 石積み。野面の石を、目地の暗い色の上に並べる */
function masonry(b: Bk): void {
  const { c, P } = b;
  c.fillStyle = P.d2;
  fillWin(b);
  c.lineJoin = 'round';
  const SX = 31;
  const SY = 18;
  const pt = (ix: number, iy: number): [number, number] => jig(ix, iy, SX, SY, 6, 2.6, 11);
  eachCell(b, SX, SY, (ix, iy) => {
    const sh = iy & 1 ? SX / 2 : 0;
    const p = pt(ix, iy);
    const q = pt(ix + 1, iy);
    const r = pt(ix + 1, iy + 1);
    const s = pt(ix, iy + 1);
    const mx = (ix + 0.5) * SX + sh;
    const my = (iy + 0.5) * SY;
    if (!touches(b, mx, my, SX * 0.7)) return;
    const base = deepCol(P, b.deep(mx, my) || 1);
    const h = hash(ix + 5, iy + 91);
    const col = h < 0.5 ? mix(base, P.line, h * 0.6) : mix(base, P.shade, (h - 0.5) * 0.5);
    // 角の丸い石にするため、小さめの形を太い線で縁取る
    const G = 3.2;
    const poly = (dx: number, dy: number, g: number): void => {
      c.beginPath();
      c.moveTo(p[0] + sh + g + dx, p[1] + g + dy);
      c.lineTo(q[0] + sh - g + dx, q[1] + g + dy);
      c.lineTo(r[0] + sh - g + dx, r[1] - g + dy);
      c.lineTo(s[0] + sh + g + dx, s[1] - g + dy);
      c.closePath();
    };
    poly(0, 0, G);
    c.lineWidth = 4.6;
    c.fillStyle = c.strokeStyle = mix(col, P.back, 0.28);
    c.fill();
    c.stroke();
    poly(-0.5, -0.8, G + 0.3);
    c.lineWidth = 3.8;
    c.fillStyle = c.strokeStyle = col;
    c.fill();
    c.stroke();
  });
}

const R3 = (): number => 3;
/** 模様はそのままに、奥まった所だけ一段暗くする */
function sink(b: Bk, k: number, off: number, a: number): void {
  const { c, P } = b;
  const p = rounded(deepLoops(b, k, off), R3);
  c.fillStyle = fade(P.back, a);
  c.fill(p);
  c.save();
  c.clip(p);
  c.strokeStyle = fade(P.back, 0.3);
  c.lineWidth = 7;
  c.translate(1.2, 1.6);
  c.stroke(p);
  c.restore();
}
/** 縦板の壁。巨大な桝や樽の横腹 */
function boards(b: Bk): void {
  const { c, P, w } = b;
  const BW = T * 0.75;
  const x0 = w.x0 * T;
  const y0 = w.y0 * T;
  const hh = (w.y1 - w.y0) * T;
  for (let i = Math.floor(x0 / BW); i * BW < w.x1 * T; i++) {
    const h = hash(i, 71);
    c.fillStyle = h < 0.5 ? mix(P.face, P.line, h * 0.7) : mix(P.face, P.shade, (h - 0.5) * 0.5);
    c.fillRect(i * BW, y0, BW + 0.6, hh);
    // 木目。1枚に2筋、細く
    c.fillStyle = fade(P.shade, 0.3);
    for (let j = 0; j < 2; j++) {
      const gx = i * BW + 6 + j * 9 + hash(i, j) * 4;
      c.beginPath();
      for (let y = y0; y <= y0 + hh; y += 16) c.lineTo(gx + (hash(i * 2 + j, Math.round(y / 16)) - 0.5) * 3.4, y);
      for (let y = y0 + hh; y >= y0; y -= 16) c.lineTo(gx + 1.1 + (hash(i * 2 + j, Math.round(y / 16)) - 0.5) * 3.4, y);
      c.fill();
    }
    c.fillStyle = fade(P.back, 0.55);
    c.fillRect(i * BW - 0.7, y0, 1.5, hh);
    c.fillStyle = fade(P.lite, 0.4);
    c.fillRect(i * BW + 0.9, y0, 1.1, hh);
  }
  sink(b, 4, 0, 0.26);
  sink(b, 7, 0, 0.3);
  sink(b, 11, 0, 0.3);
}
/** 横に積んだ角材(校倉)。塔の木組み */
function logs(b: Bk): void {
  const { c, P, w } = b;
  const H = 16;
  const x0 = w.x0 * T;
  const ww = (w.x1 - w.x0) * T;
  for (let i = Math.floor((w.y0 * T) / H); i * H < w.y1 * T; i++) {
    const y = i * H;
    const h = hash(i, 23);
    c.fillStyle = h < 0.5 ? mix(P.face, P.line, h * 0.5) : mix(P.face, P.shade, (h - 0.5) * 0.4);
    c.fillRect(x0, y, ww, H + 0.6);
    c.fillStyle = fade(P.lite, 0.34);
    c.fillRect(x0, y + 0.8, ww, 1.6);
    c.fillStyle = fade(P.back, 0.5);
    c.fillRect(x0, y + H - 3.4, ww, 3.6);
    c.fillStyle = fade(P.shade, 0.4);
    c.beginPath();
    for (let x = x0; x <= x0 + ww; x += 16) c.lineTo(x, y + 7 + (hash(Math.round(x / 16), i) - 0.5) * 3.2);
    for (let x = x0 + ww; x >= x0; x -= 16) c.lineTo(x, y + 8.1 + (hash(Math.round(x / 16), i) - 0.5) * 3.2);
    c.fill();
  }
  sink(b, 3, 0, 0.24);
  sink(b, 6, 0, 0.3);
  sink(b, 10, 0, 0.3);
  // 木口。外に開いた左右の端に、組んだ材の切り口を見せる
  for (let ty = w.y0; ty < w.y1; ty++)
    for (let tx = w.x0; tx < w.x1; tx++) {
      if (!b.ground(tx, ty)) continue;
      for (const s of [-1, 1] as const) {
        if (b.solid(tx + s, ty)) continue;
        for (let j = 0; j < 2; j++) {
          const ex = s < 0 ? tx * T + 1.5 : (tx + 1) * T - 13.5;
          const ey = ty * T + j * 16 + 1.6;
          c.fillStyle = mix(P.line, P.top, 0.42);
          roundRect(c, ex, ey, 12, 12, 2);
          c.fill();
          c.strokeStyle = fade(P.shade, 0.6);
          c.lineWidth = 1;
          for (const r of [1.6, 3.8]) {
            c.beginPath();
            c.arc(ex + 6, ey + 6, r, 0, TAU);
            c.stroke();
          }
        }
      }
    }
}
/** 鉄板の壁。継ぎ目と鋲 */
function plates(b: Bk): void {
  const { c, P } = b;
  const S = T * 2;
  eachCell(b, S, S, (ix, iy) => {
    const x = ix * S;
    const y = iy * S;
    if (!touches(b, x + S / 2, y + S / 2, S * 0.45) && b.deep(x + S / 2, y + 8) < 1 && b.deep(x + 8, y + S / 2) < 1 && b.deep(x + S - 8, y + S / 2) < 1 && b.deep(x + S / 2, y + S - 8) < 1) return;
    const base = deepCol(P, Math.max(1, b.deep(x + S / 2 - 8, y + S / 2 - 8)));
    const h = hash(ix + 3, iy + 8);
    c.fillStyle = h < 0.5 ? mix(base, P.line, h * 0.5) : mix(base, P.shade, (h - 0.5) * 0.36);
    c.fillRect(x, y, S + 0.6, S + 0.6);
    // 折り曲げた当て板
    const m = b.deep(x + 4, y + 4) && b.deep(x + S - 4, y + 4) && b.deep(x + 4, y + S - 4) && b.deep(x + S - 4, y + S - 4) ? hash(ix + 17, iy + 29) : 0.5;
    if (m < 0.3) {
      c.fillStyle = fade(P.back, 0.2);
      if (m < 0.15) fillPoly(c, x, y, x + 12, y, x + S, y + S - 12, x + S, y + S, x + S - 12, y + S, x, y + 12);
      else fillPoly(c, x + S, y, x + S, y + 12, x + 12, y + S, x, y + S, x, y + S - 12, x + S - 12, y);
    } else if (m > 0.8) {
      // 丸い点検窓
      c.fillStyle = fade(P.back, 0.42);
      dot(c, x + S / 2, y + S / 2, 15);
      c.fillStyle = mix(base, P.shade, 0.5);
      dot(c, x + S / 2 + 1, y + S / 2 + 1.6, 12.4);
    }
    c.fillStyle = fade(P.back, 0.6);
    c.fillRect(x - 0.8, y, 1.7, S);
    c.fillRect(x, y - 0.8, S, 1.7);
    c.fillStyle = fade(P.lite, 0.36);
    c.fillRect(x + 1, y + 1, 1.2, S - 2);
    c.fillRect(x + 1, y + 1, S - 2, 1.2);
    for (const [px, py] of [[7, 7], [S - 7, 7], [7, S - 7], [S - 7, S - 7]] as const) {
      c.fillStyle = fade(P.back, 0.55);
      dot(c, x + px + 0.7, y + py + 1, 2.5);
      c.fillStyle = mix(base, P.lite, 0.6);
      dot(c, x + px, y + py, 2.1);
    }
  });
}
/** 御殿と蔵の壁。奥まった所は、御殿なら連子窓、白い蔵の世界なら海鼠壁 */
function wall(b: Bk): void {
  const { c, P, w } = b;
  const p1 = rounded(deepLoops(b, 2, 4), R3);
  const y0 = w.y0 * T;
  const y1 = w.y1 * T;
  recess(b, p1, P.d1, b.th.id === 'ana' ? 0 : 0.2, 0.42);
  c.save();
  c.clip(p1);
  if (b.th.id === 'ana') {
    // 海鼠壁: 平瓦を斜めに並べ、目地の漆喰を盛り上げる
    const S = 32;
    c.lineWidth = 3;
    for (const [col, o] of [[fade(P.back, 0.45), 1.3], [mix(P.line, P.face, 0.25), 0]] as const) {
      c.strokeStyle = col;
      c.beginPath();
      for (let k = Math.floor((w.x0 * T - y1) / S); k * S < w.x1 * T - y0; k++) {
        c.moveTo(k * S + y0 + o * 0.6, y0 + o);
        c.lineTo(k * S + y1 + o * 0.6, y1 + o);
      }
      for (let k = Math.floor((w.x0 * T + y0) / S); k * S < w.x1 * T + y1; k++) {
        c.moveTo(k * S - y0 + o * 0.6, y0 + o);
        c.lineTo(k * S - y1 + o * 0.6, y1 + o);
      }
      c.stroke();
    }
  }
  c.restore();
  if (b.th.id !== 'ana')
    eachCell(b, T * 4, T * 3, (ix, iy) => {
      // 連子窓。まわりがじゅうぶん奥まっている所にだけ開ける
      const x = ix * T * 4 + (iy & 1 ? T * 2 : 0) + 20;
      const y = iy * T * 3 + 26;
      if (b.deep(x, y) < 3 || b.deep(x + 40, y) < 3 || b.deep(x, y + 34) < 3 || b.deep(x + 40, y + 34) < 3) return;
      c.fillStyle = fade(P.back, 0.5);
      roundRect(c, x, y, 40, 34, 2);
      c.fill();
      c.fillStyle = mix(P.d1, P.line, 0.45);
      for (let i = 0; i < 5; i++) c.fillRect(x + 4.4 + i * 7.2, y + 3, 3.2, 28);
      c.fillStyle = mix(P.d1, P.line, 0.7);
      c.fillRect(x - 2, y - 2, 44, 3.4);
      c.fillRect(x - 2, y + 32, 44, 3.4);
      c.fillRect(x - 2, y - 2, 3.4, 37);
      c.fillRect(x + 38.6, y - 2, 3.4, 37);
    });
  recess(b, rounded(deepLoops(b, 7, 0), R3), P.d2, 0.16);
  recess(b, rounded(deepLoops(b, 11, 0), R3), P.d3, 0.1);
}
/** 積み重ねた畳。い草の表と、藁の床と、綴じ糸 */
function mats(b: Bk): void {
  const { c, P, w } = b;
  const H = 16;
  const x0 = w.x0 * T;
  const ww = (w.x1 - w.x0) * T;
  const straw = mix(P.face, '#e6d3a0', 0.42);
  for (let i = Math.floor((w.y0 * T) / H); i * H < w.y1 * T; i++) {
    const y = i * H;
    const h = hash(i, 47);
    c.fillStyle = mix(straw, P.shade, 0.06 + h * 0.1);
    c.fillRect(x0, y, ww, H + 0.6);
    // い草の表。上の1枚だけ見える
    c.fillStyle = mix(P.face, '#8fa05a', 0.45);
    c.fillRect(x0, y, ww, 4);
    c.fillStyle = fade(P.lite, 0.5);
    c.fillRect(x0, y, ww, 1);
    c.fillStyle = fade(P.shade, 0.5);
    c.fillRect(x0, y + H - 1.6, ww, 2);
    // 綴じ糸と、1枚ごとの切れ目
    for (let k = Math.floor(x0 / 12); k * 12 < x0 + ww; k++) {
      c.fillStyle = fade(P.shade, 0.32);
      c.fillRect(k * 12 + (i & 1) * 6, y + 6.4, 1.2, 5.6);
    }
    const S = T * 3;
    for (let k = Math.floor(x0 / S); k * S < x0 + ww; k++) {
      const x = k * S + hash(i, 5) * S;
      c.fillStyle = mix(P.top, P.face, 0.25);
      c.fillRect(x - 5, y, 10, H - 1.6);
      c.fillStyle = fade(b.th.accent, 0.7);
      c.fillRect(x - 3.4, y, 1, H - 1.6);
      c.fillRect(x + 2.4, y, 1, H - 1.6);
      c.fillStyle = fade(P.back, 0.6);
      c.fillRect(x - 0.6, y, 1.2, H);
    }
  }
  recess(b, rounded(deepLoops(b, 4, 0), R3), P.d2, 0.22);
  recess(b, rounded(deepLoops(b, 8, 0), R3), P.d3, 0.12);
}
/** やぐら舞台の横腹に張った幔幕。絞った布が弧を描く */
function drapes(b: Bk): void {
  const { c, P, w } = b;
  const S = 32;
  const y0 = w.y0 * T;
  const hh = (w.y1 - w.y0) * T;
  const pale = mix(P.face, '#e9cfc0', 0.34);
  for (let i = Math.floor((w.x0 * T) / S); i * S < w.x1 * T; i++) {
    c.fillStyle = i & 1 ? P.face : pale;
    c.fillRect(i * S, y0, S + 0.6, hh);
    c.fillStyle = fade(P.shade, 0.26);
    c.fillRect(i * S + S - 6, y0, 6, hh);
    c.fillStyle = fade(P.lite, 0.26);
    c.fillRect(i * S + 3, y0, 3.4, hh);
  }
  recess(b, cut(deepLoops(b, 4, 0), 32, 5, 4, true), P.d2, 0.18);
  recess(b, cut(deepLoops(b, 8, 0), 32, 7, 5, true), P.d3, 0.1);
}
/** 終章の足場。金の雲の下に、柄の入った絹を重ねる */
function silk(b: Bk): void {
  const { P } = b;
  recess(b, cut(deepLoops(b, 2, 5), 24, 4, 6, true), P.d1, 0.24);
  recess(b, cut(deepLoops(b, 5, 0), 32, 8, 7, true), P.d2, 0.18);
  recess(b, cut(deepLoops(b, 9, 0), 32, 10, 8, true), P.d3, 0.1);
}

// ======== 地面の縁の飾り ========
// 1つの縁(Run)につき2回呼ばれる。sh=true は体に落ちる影だけ、false は飾り本体。
type Edge = (b: Bk, r: Run, sh: boolean) => void;

interface Drape {
  /** 上面から上へ盛り上げる量 */
  lift: number;
  /** 房の付け根までの厚み */
  base: number;
  /** 房の長さの下限と上限 */
  lo: number;
  hi: number;
  /** 房の幅 */
  step: number;
  jit: number;
  /** 外に開いた端で、横へ張り出す量 */
  over: number;
  seed: number;
  /** 上面のこぶの高さ(苔・雪) */
  puff?: number;
}
/** 上から垂れかかる房のついた帯。芝・雪・苔で使い回す */
function drape(r: Run, o: Drape): Path2D {
  const p = new Path2D();
  const { y } = r;
  const L = r.x0 - (r.l === 0 ? o.over : 0);
  const R = r.x1 + (r.r === 0 ? o.over : 0);
  const t = y - o.lift;
  if (r.l === 0) {
    p.moveTo(L, y + o.base);
    p.lineTo(L, y + 5);
    p.quadraticCurveTo(L, t, L + 7, t);
  } else if (r.l === 1) {
    p.moveTo(L, y + o.base);
    p.lineTo(L, t - 6);
    p.quadraticCurveTo(L + 1.5, t, L + 9, t);
  } else {
    p.moveTo(L, y + o.base);
    p.lineTo(L, t);
  }
  const e = r.r === 0 ? R - 7 : r.r === 1 ? R - 9 : R;
  if (o.puff) {
    const q = cuts(r.x0, r.x1, 19, 0.7, o.seed + 40);
    for (let i = 1; i < q.length; i++) {
      const a = Math.max(q[i - 1], L + 7);
      const z = Math.min(q[i], e);
      if (z <= a) continue;
      const h = o.puff * (0.4 + 0.6 * hash(Math.round((q[i - 1] + q[i]) * 0.5), o.seed + 3)) * clamp((z - a) / 14, 0, 1);
      p.quadraticCurveTo((a + z) / 2, t - h * 2, z, t);
    }
  }
  p.lineTo(e, t);
  if (r.r === 0) {
    p.quadraticCurveTo(R, t, R, y + 5);
    p.lineTo(R, y + o.base);
  } else if (r.r === 1) {
    p.quadraticCurveTo(R - 1.5, t, R, t - 6);
    p.lineTo(R, y + o.base);
  } else p.lineTo(R, y + o.base);
  const q = cuts(r.x0, r.x1, o.step, o.jit, o.seed);
  q[0] = L;
  q[q.length - 1] = R;
  for (let i = q.length - 2; i >= 0; i--) {
    const z = q[i + 1];
    const a = q[i];
    const w = z - a;
    // 端の房は長めにして、角を包む
    const tip = (i === 0 && r.l === 0) || (i === q.length - 2 && r.r === 0) ? 1 : 0;
    const d = (tip ? o.hi * 1.15 : o.lo + (o.hi - o.lo) * hash(Math.round((a + z) * 0.5), o.seed + 5)) * clamp(w / (o.step * 0.6), 0.4, 1);
    p.bezierCurveTo(z - w * 0.04, y + o.base + d * 1.32, a + w * 0.04, y + o.base + d * 1.32, a, y + o.base);
  }
  p.closePath();
  return p;
}
const shift = (c: C2, p: Path2D, dx: number, dy: number, col: string): void => {
  c.translate(dx, dy);
  c.fillStyle = col;
  c.fill(p);
  c.translate(-dx, -dy);
};
/** 縁に沿って、世界の x に固定した間隔で何かを置く。f(中心のx, 番号の乱数) */
function along(r: Run, step: number, rate: number, seed: number, pad: number, f: (x: number, h: number) => void): void {
  for (let k = Math.floor(r.x0 / step); k * step < r.x1; k++) {
    const h = hash(k, seed + Math.round(r.y / T) * 13);
    if (h >= rate) continue;
    const x = (k + 0.5) * step + (hash(k, seed + 7) - 0.5) * step * 0.6;
    if (x > r.x0 + pad && x < r.x1 - pad) f(x, h / rate);
  }
}
/** 上面の光の筋。飾りの上端をなぞる */
function gleam(b: Bk, r: Run, y: number, h: number, col: string, over: number): void {
  const { c } = b;
  const L = r.x0 - (r.l === 0 ? over : 0) + (r.l === 2 ? 0 : 3);
  const R = r.x1 + (r.r === 0 ? over : 0) - (r.r === 2 ? 0 : 3);
  c.fillStyle = col;
  c.beginPath();
  addRoundRect(c, L, y, R - L, h, r.l === 2 && r.r === 2 ? 0 : h / 2);
  c.fill();
}

const GRASS_A: Drape = { lift: 2, base: 6.5, lo: 2.5, hi: 7, step: 13, jit: 0.62, over: 2.4, seed: 11 };
const GRASS_B: Drape = { lift: 1, base: 8.5, lo: 4, hi: 9.5, step: 15, jit: 0.7, over: 1.6, seed: 23 };
function grassTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const back = drape(r, GRASS_B);
  if (sh) {
    shift(c, back, 1.6, 3.4, fade(P.back, 0.42));
    return;
  }
  const front = drape(r, GRASS_A);
  const dk = P.topD;
  // 葉。根元は帯に隠れる
  along(r, 21, 0.55, 5, 7, (x, h) => {
    const s = 0.8 + h * 0.6;
    const lean = (hash(Math.round(x), 9) - 0.5) * 5;
    for (const [dx, hh, w, col] of [[-3.4, 6, 2, dk], [3.2, 6.8, 2, dk], [0, 9, 2.3, P.top]] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x + dx - w, r.y);
      c.quadraticCurveTo(x + dx - w * 0.3 + lean * 0.2, r.y - hh * s * 0.6, x + dx * 1.7 + lean, r.y - hh * s);
      c.quadraticCurveTo(x + dx + w * 0.8 + lean * 0.3, r.y - hh * s * 0.5, x + dx + w, r.y);
      c.fill();
    }
  });
  c.fillStyle = dk;
  c.fill(back);
  c.fillStyle = P.top;
  c.fill(front);
  gleam(b, r, r.y - 1.4, 2.2, P.topL, 0);
  // 小さな白い花
  if (b.th.id === 'keidai') along(r, 61, 0.3, 31, 12, (x) => {
    const y = r.y + 4.6;
    c.fillStyle = PAL.paperL;
    for (let i = 0; i < 5; i++) dot(c, x + Math.cos(i * 1.2566 - 0.3) * 1.9, y + Math.sin(i * 1.2566 - 0.3) * 1.8, 1.25);
    c.fillStyle = PAL.gold;
    dot(c, x, y, 1.1);
  });
}

const SNOW_A: Drape = { lift: 2, base: 7, lo: 2, hi: 9, step: 21, jit: 0.8, over: 3.2, seed: 17, puff: 1.6 };
const SNOW_B: Drape = { lift: 0.5, base: 9, lo: 3, hi: 12, step: 18, jit: 0.8, over: 2.2, seed: 29 };
function snowTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const back = drape(r, SNOW_B);
  if (sh) {
    shift(c, back, 1.8, 3.6, fade(P.back, 0.45));
    return;
  }
  c.fillStyle = mix(P.top, '#7f9cc4', 0.42);
  c.fill(back);
  const front = drape(r, SNOW_A);
  c.fillStyle = mix(P.top, '#a9c0dc', 0.18);
  c.fill(front);
  c.save();
  c.clip(front);
  shift(c, front, 0, -3.4, P.top);
  c.restore();
  // きらめき
  along(r, 47, 0.4, 3, 9, (x, h) => {
    const y = r.y + 3 + h * 4;
    c.fillStyle = '#ffffff';
    const s = 2.2;
    fillPoly(c, x, y - s, x + s * 0.32, y - s * 0.32, x + s, y, x + s * 0.32, y + s * 0.32, x, y + s, x - s * 0.32, y + s * 0.32, x - s, y, x - s * 0.32, y - s * 0.32);
  });
}

const MOSS_A: Drape = { lift: 1.6, base: 5.5, lo: 2, hi: 7, step: 12, jit: 0.8, over: 3, seed: 37, puff: 2.2 };
const MOSS_B: Drape = { lift: 0.5, base: 8, lo: 4, hi: 11, step: 17, jit: 0.8, over: 2, seed: 41 };
function mossTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const back = drape(r, MOSS_B);
  if (sh) {
    shift(c, back, 1.6, 3.4, fade(P.back, 0.5));
    return;
  }
  // 垂れ下がるつる
  along(r, 37, 0.5, 13, 8, (x, h) => {
    const len = 17 + h * 13;
    if (b.deep(x, r.y + len) < 1) return;
    c.strokeStyle = P.topD;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, r.y + 8);
    c.quadraticCurveTo(x + 2.4, r.y + len * 0.6, x - 0.6, r.y + len);
    c.stroke();
    c.fillStyle = P.topD;
    for (let q = 14; q < len + 2; q += 5) {
      const s = q % 2 ? 1 : -1;
      c.beginPath();
      c.ellipse(x + 1 + s * 2.4, r.y + q, 2.6, 1.5, s * 0.6, 0, TAU);
      c.fill();
    }
  });
  c.fillStyle = P.topD;
  c.fill(back);
  const front = drape(r, MOSS_A);
  c.fillStyle = P.top;
  c.fill(front);
  c.save();
  c.clip(front);
  c.fillStyle = fade(P.topL, 0.75);
  along(r, 9, 0.8, 19, 1, (x, h) => {
    c.beginPath();
    c.ellipse(x, r.y + 0.4 - h * 1.4, 3.6 + h * 1.6, 2, 0, 0, TAU);
    c.fill();
  });
  c.restore();
}

/** 瓦屋根。丸瓦の筋が軒へ下り、先の丸い瓦当(がとう)が並ぶ */
function tileTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P, th } = b;
  const { y } = r;
  const over = 3.6;
  const L = r.x0 - (r.l === 0 ? over : 0);
  const R = r.x1 + (r.r === 0 ? over : 0);
  const each = (f: (x: number) => void): void => {
    for (let k = Math.floor(r.x0 / 16); k * 16 < r.x1; k++) f(k * 16 + 8);
  };
  const eave = (dx: number, dy: number): void => {
    c.beginPath();
    c.rect(L + dx, y + 3 + dy, R - L, 8.6);
    each((x) => {
      c.moveTo(x + dx + 5, y + 12 + dy);
      c.arc(x + dx, y + 12 + dy, 5, 0, TAU);
    });
    c.fill();
  };
  if (sh) {
    c.fillStyle = fade(P.back, 0.5);
    eave(1.8, 3.4);
    return;
  }
  const dk = P.topD;
  // 平瓦の谷
  c.fillStyle = dk;
  eave(0, 0);
  c.fillStyle = mix(P.back, dk, 0.35);
  each((x) => {
    c.beginPath();
    c.ellipse(x + 8, y + 11.8, 3.4, 2, 0, Math.PI, TAU);
    c.fill();
  });
  each((x) => {
    // 丸瓦の筋。左に光、右に影
    c.fillStyle = P.top;
    c.fillRect(x - 4, y + 3, 8, 9);
    c.fillStyle = mix(P.top, '#fffbe6', 0.34);
    c.fillRect(x - 2.8, y + 3, 1.8, 9);
    c.fillStyle = dk;
    c.fillRect(x + 2.6, y + 3, 1.4, 8);
    // 瓦当
    c.fillStyle = mix(P.top, '#fffbe6', 0.2);
    dot(c, x, y + 12, 4.6);
    c.fillStyle = dk;
    dot(c, x, y + 12, 3.2);
    c.fillStyle = th.id === 'ana' ? mix(P.top, '#ffffff', 0.34) : mix(th.accent, P.top, 0.2);
    dot(c, x - 0.3, y + 11.7, 2.2);
  });
  // 棟。歩く面
  c.fillStyle = P.back;
  c.fillRect(L + 2, y + 3.4, R - L - 4, 1.6);
  c.fillStyle = P.top;
  c.beginPath();
  if (r.l === 0) {
    c.moveTo(L - 1.6, y - 2.8);
    c.quadraticCurveTo(L - 0.6, y - 0.9, L + 7, y - 1);
  } else c.moveTo(L, y - 1);
  if (r.r === 0) {
    c.lineTo(R - 7, y - 1);
    c.quadraticCurveTo(R + 0.6, y - 0.9, R + 1.6, y - 2.8);
    c.quadraticCurveTo(R + 2, y + 4.6, R - 3, y + 4.4);
  } else {
    c.lineTo(R, y - 1);
    c.lineTo(R, y + 4.4);
  }
  if (r.l === 0) {
    c.lineTo(L + 3, y + 4.4);
    c.quadraticCurveTo(L - 2, y + 4.6, L - 1.6, y - 2.8);
  } else c.lineTo(L, y + 4.4);
  c.closePath();
  c.fill();
  gleam(b, r, y - 0.8, 2, mix(P.top, '#fffbe6', 0.52), over - 4);
}

/** 床板。継ぎ目と釘、端の木口 */
function woodTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const { y } = r;
  const over = 3.2;
  const L = r.x0 - (r.l === 0 ? over : 0);
  const R = r.x1 + (r.r === 0 ? over : 0);
  const H = 10.5;
  if (sh) {
    c.fillStyle = fade(P.back, 0.46);
    c.fillRect(L + 1, y + H, R - L + 3, 4);
    return;
  }
  c.fillStyle = P.topD;
  roundRect(c, L, y - 1, R - L, H + 1.4, 2);
  c.fill();
  c.fillStyle = P.top;
  roundRect(c, L, y - 1, R - L, H - 2, 2);
  c.fill();
  c.fillStyle = fade(P.topD, 0.55);
  for (let k = Math.floor(L / 32); k * 32 < R; k++) {
    const x = k * 32 + hash(k, 3) * 14;
    const w = 12 + hash(k, 4) * 22;
    if (x < L + 5 || x + w > R - 5) continue;
    c.beginPath();
    c.ellipse(x + w / 2, y + 4.6 + hash(k, 5) * 1.8, w / 2, 0.75, 0, 0, TAU);
    c.fill();
  }
  gleam(b, r, y - 0.9, 2.2, P.topL, over - 1.6);
  // 継ぎ目
  for (let k = Math.floor(L / 80); k * 80 < R; k++) {
    const x = k * 80 + 20 + Math.round(hash(k, 61) * 40);
    if (x < r.x0 + 12 || x > r.x1 - 12) continue;
    c.fillStyle = fade(P.back, 0.75);
    c.fillRect(x - 0.8, y - 1, 1.7, H + 1);
    for (const s of [-5, 5]) {
      c.fillStyle = mix(P.topD, P.back, 0.5);
      dot(c, x + s, y + 4, 1.4);
    }
  }
  for (const [e, x, s] of [[r.l, L, 1], [r.r, R, -1]] as const) {
    if (e !== 0) continue;
    c.fillStyle = mix(P.top, '#fffbe6', 0.28);
    roundRect(c, s > 0 ? x : x - 5, y - 1, 5, H - 1, 1.6);
    c.fill();
    c.fillStyle = fade(P.topD, 0.8);
    c.fillRect(s > 0 ? x + 5 : x - 6, y - 1, 1, H);
  }
}

/** 敷石。大小の板石が並ぶ */
function stoneTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const { y } = r;
  const over = 2;
  const H = 10;
  if (sh) {
    c.fillStyle = fade(P.back, 0.5);
    c.fillRect(r.x0, y + H - 1, r.x1 - r.x0, 4);
    return;
  }
  const q = cuts(r.x0, r.x1, 38, 0.56, 53);
  if (r.l === 0) q[0] -= over;
  if (r.r === 0) q[q.length - 1] += over;
  c.fillStyle = P.back;
  c.fillRect(r.x0, y, r.x1 - r.x0, H - 1);
  for (let i = 0; i + 1 < q.length; i++) {
    const x = q[i] + 0.7;
    const w = q[i + 1] - q[i] - 1.4;
    const h = hash(Math.round(q[i] + q[i + 1]), 7);
    const hh = H - 1 + h * 2;
    const col = mix(P.top, P.face, 0.08 + h * 0.24);
    c.fillStyle = mix(P.topD, P.face, 0.35);
    roundRect(c, x, y - 1, w, hh + 1.6, 3);
    c.fill();
    c.fillStyle = col;
    roundRect(c, x, y - 1, w, hh - 1, 3);
    c.fill();
    c.fillStyle = mix(col, '#fffbe6', 0.4);
    roundRect(c, x + 1.6, y - 0.8, w - 4, 2, 1);
    c.fill();
    if (h > 0.62 && w > 20) {
      c.fillStyle = fade(P.shade, 0.35);
      fillPoly(c, x + w * 0.6, y + 2, x + w * 0.66, y + 2, x + w * 0.58, y + hh - 2, x + w * 0.55, y + hh - 2);
    }
  }
}

/** 鉄の縁。鋲を打った厚い当て金 */
function metalTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const { y } = r;
  const over = 2.4;
  const L = r.x0 - (r.l === 0 ? over : 0);
  const R = r.x1 + (r.r === 0 ? over : 0);
  const H = 10;
  if (sh) {
    c.fillStyle = fade(P.back, 0.55);
    c.fillRect(L + 1, y + H, R - L + 2, 3.6);
    return;
  }
  c.fillStyle = mix(P.topD, P.back, 0.25);
  roundRect(c, L, y - 1, R - L, H + 2, 2.4);
  c.fill();
  c.fillStyle = mix(P.top, P.face, 0.3);
  roundRect(c, L, y - 1, R - L, H - 0.6, 2.4);
  c.fill();
  c.fillStyle = P.top;
  c.fillRect(L + 1, y - 1, R - L - 2, 3.8);
  gleam(b, r, y - 1, 1.7, mix(P.top, '#ffffff', 0.6), over - 1);
  for (let k = Math.floor(r.x0 / 16); k * 16 < r.x1; k++) {
    const x = k * 16 + 8;
    c.fillStyle = fade(P.back, 0.6);
    dot(c, x + 0.6, y + 6.9, 2.1);
    c.fillStyle = mix(P.top, '#ffffff', 0.18);
    dot(c, x, y + 6.2, 1.8);
  }
  for (let k = Math.floor(r.x0 / 96); k * 96 < r.x1; k++) {
    const x = k * 96 + 48;
    if (x < r.x0 + 6 || x > r.x1 - 6) continue;
    c.fillStyle = fade(P.back, 0.7);
    c.fillRect(x - 0.7, y - 1, 1.5, H + 1);
  }
}

/** 畳縁・幕の上端。菱を織り出した帯 */
function clothTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P, th } = b;
  const { y } = r;
  const over = 2.4;
  const L = r.x0 - (r.l === 0 ? over : 0);
  const R = r.x1 + (r.r === 0 ? over : 0);
  const H = 11;
  if (sh) {
    c.fillStyle = fade(P.back, 0.42);
    c.fillRect(L + 1, y + H, R - L + 2, 3.4);
    return;
  }
  c.fillStyle = P.topD;
  roundRect(c, L, y - 1, R - L, H + 1.4, 2);
  c.fill();
  c.fillStyle = P.top;
  roundRect(c, L, y - 1, R - L, H - 0.4, 2);
  c.fill();
  const gold = mix(th.accent, P.top, 0.12);
  c.fillStyle = gold;
  c.fillRect(L + 0.6, y + 1.6, R - L - 1.2, 0.9);
  c.fillRect(L + 0.6, y + 8, R - L - 1.2, 0.9);
  for (let k = Math.floor(r.x0 / 16); k * 16 < r.x1; k++) {
    const x = k * 16 + 8;
    c.fillStyle = gold;
    fillPoly(c, x - 4, y + 5.2, x, y + 3.2, x + 4, y + 5.2, x, y + 7.2);
    c.fillStyle = P.top;
    fillPoly(c, x - 1.6, y + 5.2, x, y + 4.4, x + 1.6, y + 5.2, x, y + 6);
    c.fillStyle = fade(gold, 0.8);
    if (x + 8 < r.x1 - 2) dot(c, x + 8, y + 5.2, 0.9);
  }
  gleam(b, r, y - 1, 1.8, P.topL, over - 1);
}

/** 金の雲。洛中洛外図のすやり霞のように、丸い瘤を重ねた帯。まわりに切箔(きりはく)が散る */
function cloudTop(b: Bk, r: Run, sh: boolean): void {
  const { c, P } = b;
  const { y } = r;
  const over = 5;
  const L = r.x0 - (r.l === 0 ? over : 0);
  const R = r.x1 + (r.r === 0 ? over : 0);
  // 平たい瘤を横に連ねた帯。g>0 で内側へ細らせる(縁に沿った筋を出すため)
  const band = (seed: number, step: number, y0: number, lo: number, hi: number, g: number): Path2D => {
    const p = new Path2D();
    const q = cuts(r.x0, r.x1, step, 0.7, seed);
    q[0] = L;
    q[q.length - 1] = R;
    const t = y - 1.6 + g;
    const l0 = r.l === 0 ? 6 : 0;
    const r0 = r.r === 0 ? 6 : 0;
    p.moveTo(L + l0, t);
    p.lineTo(R - r0, t);
    if (r0) p.arc(R - r0, y + 4.6, 6.2 - g, -Math.PI / 2, Math.PI / 2);
    for (let i = q.length - 2; i >= 0; i--) {
      const z = Math.min(q[i + 1], R - r0) - g * 0.6;
      const a = Math.max(q[i], L + l0) + g * 0.6;
      const w = z - a;
      if (w < 2) continue;
      const h = (lo + (hi - lo) * hash(Math.round((q[i] + q[i + 1]) * 0.5), seed + 1)) * clamp(w / (step * 0.7), 0.4, 1);
      const e = Math.min(w / 2, h);
      p.lineTo(z, y0 - 1);
      p.bezierCurveTo(z, y0 + h - g, z - e * 0.4, y0 + h - g, z - e, y0 + h - g);
      p.lineTo(a + e, y0 + h - g);
      p.bezierCurveTo(a + e * 0.4, y0 + h - g, a, y0 + h - g, a, y0 - 1);
    }
    if (l0) p.arc(L + l0, y + 4.6, 6.2 - g, Math.PI / 2, Math.PI * 1.5);
    p.closePath();
    return p;
  };
  const back = band(71, 58, y + 8, 5, 11, 0);
  if (sh) {
    shift(c, back, 2, 3.8, fade(P.back, 0.5));
    // 切箔
    along(r, 13, 0.62, 97, 6, (x, h) => {
      const py = r.y + 20 + h * h * 34;
      if (b.deep(x, py) < 1 || b.deep(x, py + 4) < 1) return;
      const s = 1.2 + (1 - h) * 1.6;
      c.save();
      c.translate(x, py);
      c.rotate(h * 9);
      c.fillStyle = fade(P.top, 0.75 - h * 0.4);
      c.fillRect(-s, -s, s * 2, s * 2);
      c.restore();
    });
    return;
  }
  c.fillStyle = P.topD;
  c.fill(back);
  c.fillStyle = P.top;
  c.fill(band(83, 41, y + 6, 2.4, 7, 0));
  c.strokeStyle = mix(P.topD, P.top, 0.45);
  c.lineWidth = 1;
  c.stroke(band(83, 41, y + 6, 2.4, 7, 2.4));
  gleam(b, r, y - 1.5, 2.2, P.topL, over - 5);
}

// ======== 地面の下端の飾り ========

/** 軒桁。下端に渡した1本の材 */
function rafters(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c, P } = b;
  c.fillStyle = mix(P.shade, P.back, 0.3);
  c.fillRect(r.x0, r.y - 6.4, r.x1 - r.x0, 6.4);
  c.fillStyle = mix(P.face, P.line, 0.5);
  c.fillRect(r.x0, r.y - 6.4, r.x1 - r.x0, 1.6);
}
/** 瓦屋根を裏返したもの。天地の章では、天井も歩く */
function tileUnder(b: Bk, r: Run, sh: boolean): void {
  const { c } = b;
  c.save();
  c.translate(0, r.y);
  c.scale(1, -1);
  tileTop(b, { ...r, y: 0 }, sh);
  c.restore();
}
/** つらら */
function icicles(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c, P } = b;
  along(r, 17, 0.5, 61, 5, (x, h) => {
    const l = 5 + h * 9;
    c.fillStyle = mix(P.top, '#8fb0d6', 0.4);
    fillPoly(c, x - 2.6, r.y - 1, x + 2.6, r.y - 1, x + 0.3, r.y + l);
    c.fillStyle = P.top;
    fillPoly(c, x - 2.6, r.y - 1, x + 0.2, r.y - 1, x + 0.1, r.y + l * 0.8);
  });
}
/** 細い根 */
function roots(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c, P } = b;
  c.strokeStyle = P.d2;
  c.lineCap = 'round';
  along(r, 23, 0.46, 67, 7, (x, h) => {
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(x, r.y - 2);
    c.quadraticCurveTo(x + 3 * (h - 0.5), r.y + 3, x + 4 * (h - 0.5), r.y + 4 + h * 5);
    c.stroke();
  });
  c.lineCap = 'butt';
}
/** 房飾り。結び玉の下に、先のそろった房 */
function tassels(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c, P, th } = b;
  const col = mix(th.accent, P.shade, 0.25);
  for (let k = Math.floor(r.x0 / 64); k * 64 < r.x1; k++) {
    const x = k * 64 + 32;
    if (x < r.x0 + 8 || x > r.x1 - 8) continue;
    c.fillStyle = mix(col, P.back, 0.35);
    roundRect(c, x - 3.4, r.y + 2, 6.8, 9.5, 2);
    c.fill();
    c.fillStyle = col;
    roundRect(c, x - 3.4, r.y + 2, 4.6, 8.8, 2);
    c.fill();
    c.fillStyle = mix(col, '#fff4d0', 0.3);
    dot(c, x, r.y + 1.2, 2.7);
  }
}
/** ほつれて垂れた赤い糸 */
function threads(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c, th } = b;
  c.strokeStyle = fade(th.accent, 0.85);
  c.lineCap = 'round';
  c.lineWidth = 1.3;
  along(r, 29, 0.6, 67, 6, (x, h) => {
    const l = 7 + h * 15;
    const k = (hash(Math.round(x), 3) - 0.5) * 12;
    c.beginPath();
    c.moveTo(x, r.y - 2);
    c.bezierCurveTo(x + k * 0.2, r.y + l * 0.5, x + k, r.y + l * 0.5, x + k * 0.6, r.y + l);
    c.stroke();
  });
  c.lineCap = 'butt';
}
/** 下端に渡した木の框(かまち) */
function sill(b: Bk, r: Run, sh: boolean): void {
  if (sh) return;
  const { c } = b;
  c.fillStyle = mix(PAL.wood, PAL.woodD, 0.55);
  c.fillRect(r.x0, r.y - 6, r.x1 - r.x0, 6);
  c.fillStyle = fade(PAL.woodL, 0.55);
  c.fillRect(r.x0, r.y - 6, r.x1 - r.x0, 1.4);
}

interface Skin {
  /** 外側と内側の角の丸み */
  ro: number;
  ri: number;
  body: (b: Bk) => void;
  top: Edge;
  under?: Edge;
}
function skinOf(th: Theme): Skin {
  switch (th.edge) {
    case 'grass': return { ro: 7, ri: 5, body: earth, top: grassTop, under: roots };
    case 'snow': return { ro: 6, ri: 5, body: rock, top: snowTop, under: icicles };
    case 'moss': return { ro: 7, ri: 6, body: rock, top: mossTop, under: roots };
    case 'tile': return { ro: 3, ri: 2, body: wall, top: tileTop, under: th.id === 'tenchi' ? tileUnder : rafters };
    case 'wood': return { ro: 3, ri: 2, body: th.id === 'tower' ? logs : boards, top: woodTop, under: rafters };
    case 'stone': return { ro: 4, ri: 3, body: masonry, top: stoneTop };
    case 'metal': return { ro: 3, ri: 2, body: plates, top: metalTop };
    case 'cloth': return th.id === 'hane' ? { ro: 3, ri: 2, body: mats, top: clothTop, under: sill } : { ro: 4, ri: 3, body: drapes, top: clothTop, under: tassels };
    case 'cloud': return { ro: 9, ri: 7, body: silk, top: cloudTop, under: threads };
  }
}

// ======== 地面 ========

/** 種類ごとの角の丸み */
const CORNER: Record<number, number> = { [TL.ICE]: 7, [TL.SLICK]: 11, [TL.IRON]: 4, [TL.MAG_N]: 5, [TL.MAG_S]: 5, [TL.PORTAL]: 4, [TL.CONV_L]: 6, [TL.CONV_R]: 6 };
/** 地図の1枚分(ふつうの層、またはその人にだけ見える層)を、焼く範囲だけ切り出して道具一式にする */
function bkOf(c: C2, th: Theme, P: Cols, w: Win, code: (x: number, y: number) => number, skin: Skin): Bk {
  const solid = (x: number, y: number): boolean => isSolidCode(code(x, y));
  // 角の丸みは、その角にあるタイルの種類に合わせる(上に重ねる札の角から、下の色がはみ出さないように)
  const raw = trace(solid, w);
  const all = rounded(inset(raw, T, 0), (k, i, turn) => {
    const x = raw[k][i];
    const y = raw[k][i + 1];
    if (code(x - 1, y - 1) === TL.LIQUID || code(x, y - 1) === TL.LIQUID) return 0; // 液体の底に、すき間を作らない
    let r = 0;
    let land = true;
    for (const [tx, ty] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
      const q = code(tx, ty);
      if (!isSolidCode(q)) continue;
      if (q !== TL.SOLID) land = false;
      r = Math.max(r, q === TL.SOLID ? skin.ro : (CORNER[q] ?? 4));
    }
    return turn > 0 ? r : land ? skin.ri : 0;
  });
  const inv = new Path2D();
  inv.rect(w.x0 * T - 60, w.y0 * T - 60, (w.x1 - w.x0) * T + 120, (w.y1 - w.y0) * T + 120);
  inv.addPath(all);
  // すき間からの遠さ。半タイルごとに、行きと帰りの2回なめて求める
  const nx = (w.x1 - w.x0) * 2;
  const ny = (w.y1 - w.y0) * 2;
  const d = new Uint8Array(nx * ny);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) d[y * nx + x] = solid(w.x0 + (x >> 1), w.y0 + (y >> 1)) ? 60 : 0;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= nx || y >= ny ? 60 : d[y * nx + x]);
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const i = y * nx + x;
      if (d[i]) d[i] = Math.min(d[i], 1 + Math.min(at(x - 1, y), at(x - 1, y - 1), at(x, y - 1), at(x + 1, y - 1)));
    }
  for (let y = ny - 1; y >= 0; y--)
    for (let x = nx - 1; x >= 0; x--) {
      const i = y * nx + x;
      if (d[i]) d[i] = Math.min(d[i], 1 + Math.min(at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1)));
    }
  return {
    c, th, P, w, code, solid, all, inv,
    ground: (x, y) => code(x, y) === TL.SOLID,
    deep: (x, y) => at(Math.floor(x / 16) - w.x0 * 2, Math.floor(y / 16) - w.y0 * 2),
  };
}
/** 区切り1枚を描く。先読みのときに数フレームに分けて進められるよう、手順ごとに手を止める */
function* paintAll(b: Bk, skin: Skin): Generator<undefined, void> {
  const { c, P } = b;
  // 背景の紙に落ちる影
  shift(c, b.all, 5, 7, fade(PAL.ink, 0.17));
  const land = has(b, (k) => k === TL.SOLID);
  const tops = land ? runsOf(b, 1) : [];
  const under = land ? skin.under : undefined;
  const unders = under ? runsOf(b, -1) : [];
  const inside = under === rafters || under === sill; // 体の中に描く下端
  if (land) {
    if (!inside) for (const r of unders) under!(b, r, false);
    c.fillStyle = P.back;
    c.fill(b.all);
    c.save();
    c.clip(b.all);
    c.fillStyle = P.face;
    fillWin(b);
    yield;
    skin.body(b);
    yield;
    // 厚み。右と下に影の面、左に光の面
    c.save();
    c.translate(-2.6, -4.6);
    c.fillStyle = fade(P.back, 0.42);
    c.fill(b.inv, 'evenodd');
    c.restore();
    c.save();
    c.translate(1.9, 0);
    c.fillStyle = fade(P.lite, 0.6);
    c.fill(b.inv, 'evenodd');
    c.restore();
    for (const r of tops) skin.top(b, r, true);
    if (inside || under === tileUnder) for (const r of unders) under!(b, r, !inside);
    c.restore();
  }
  yield;
  if (has(b, (k) => k === TL.ICE)) ice(b);
  if (has(b, (k) => k === TL.CONV_L || k === TL.CONV_R)) conveyor(b);
  if (has(b, (k) => k === TL.SLICK)) slick(b);
  if (has(b, (k) => k === TL.IRON)) iron(b);
  if (has(b, (k) => k === TL.MAG_N)) magnet(b, TL.MAG_N);
  if (has(b, (k) => k === TL.MAG_S)) magnet(b, TL.MAG_S);
  if (has(b, (k) => k === TL.PORTAL)) plaster(b);
  yield;
  // トゲの根元に芝や雪がかかるよう、縁の飾りより先に描く
  if (has(b, isSpike)) spikes(b);
  if (under === tileUnder) for (const r of unders) under(b, r, false);
  for (const r of tops) skin.top(b, r, false);
  if (has(b, (k) => k === TL.ONEWAY)) planks(b);
  if (has(b, (k) => k === TL.PEG)) pegs(b);
}

// ======== 種類ごとの面 ========

/** 同じ種類のタイルのかたまり1組。d だけ内側へ寄せた外形を返す。ほかの固い物に接する角は丸めない */
function blob(b: Bk, test: Test, ro: number): (d: number) => Path2D {
  const raw = trace(test, b.w);
  const near = (x: number, y: number): boolean => b.solid(x, y) && !test(x, y);
  return (d) =>
    rounded(inset(raw, T, d), (k, i, turn) => {
      const x = raw[k][i];
      const y = raw[k][i + 1];
      if (near(x - 1, y - 1) || near(x, y - 1) || near(x - 1, y) || near(x, y)) return Math.min(1, d);
      return turn > 0 ? Math.max(1, ro - d * 0.7) : d * 0.6;
    });
}
interface Slab {
  back: string;
  face: string;
  lite: string;
  dark: string;
  /** 光と影の面の幅 */
  k: number;
}
/** 1枚の札のような面。暗い台紙の上に、左上が明るく右下が暗い色紙を置く */
function slab(b: Bk, shape: (d: number) => Path2D, o: Slab, inner?: () => void): void {
  const { c, w } = b;
  const p = shape(1.3);
  const inv = new Path2D();
  inv.rect(w.x0 * T - 60, w.y0 * T - 60, (w.x1 - w.x0) * T + 120, (w.y1 - w.y0) * T + 120);
  inv.addPath(p);
  c.fillStyle = o.back;
  c.fill(shape(0));
  c.save();
  c.clip(p);
  c.fillStyle = o.face;
  fillWin(b);
  inner?.();
  c.save();
  c.translate(o.k * 0.6, o.k * 0.75);
  c.fillStyle = o.lite;
  c.fill(inv, 'evenodd');
  c.restore();
  c.translate(-o.k * 0.8, -o.k * 1.25);
  c.fillStyle = o.dark;
  c.fill(inv, 'evenodd');
  c.restore();
}
function has(b: Bk, test: (k: number) => boolean): boolean {
  const { w } = b;
  for (let y = w.y0; y < w.y1; y++) for (let x = w.x0; x < w.x1; x++) if (test(b.code(x, y))) return true;
  return false;
}
function eachTile(b: Bk, test: (k: number) => boolean, f: (x: number, y: number, k: number) => void): void {
  const { w } = b;
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      const k = b.code(x, y);
      if (test(k)) f(x, y, k);
    }
}
/** 斜めに走る光の帯。世界の座標に固定する */
function glare(b: Bk, step: number, bands: readonly (readonly [number, number, string])[]): void {
  const { c, w } = b;
  const y0 = w.y0 * T;
  const y1 = w.y1 * T;
  const S = 0.62; // 傾き
  for (let k = Math.floor((w.x0 * T + y0 * S) / step) - 1; k * step - y0 * S < w.x1 * T + (y1 - y0) * S; k++)
    for (const [at, wd, col] of bands) {
      const x = k * step + at;
      c.fillStyle = col;
      fillPoly(c, x - y0 * S, y0, x + wd - y0 * S, y0, x + wd - y1 * S, y1, x - y1 * S, y1);
    }
}
/** 四つの角をもつ小さな光 */
function star(c: C2, x: number, y: number, r: number): void {
  const q = r * 0.22;
  fillPoly(c, x, y - r, x + q, y - q, x + r, y, x + q, y + q, x, y + r, x - q, y + q, x - r, y, x - q, y - q);
}

/** 氷。明るい水色。中にひびと、上に霜 */
function ice(b: Bk): void {
  const { c } = b;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.ICE;
  slab(b, blob(b, is, CORNER[TL.ICE]), { back: '#4d8fb8', face: '#aedcec', lite: '#f6feff', dark: '#79bbd6', k: 3 }, () => {
    glare(b, 62, [[0, 13, 'rgba(255,255,255,0.42)'], [19, 4, 'rgba(255,255,255,0.42)']]);
    eachTile(b, (k) => k === TL.ICE, (x, y) => {
      const h = hash(x * 5 + 1, y * 7 + 2);
      const X = x * T + 6 + h * 12;
      const Y = y * T + 13 + hash(x, y + 50) * 8;
      c.strokeStyle = 'rgba(77,143,184,0.5)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(X, Y);
      c.lineTo(X + 5, Y + 4);
      c.lineTo(X + 4 + h * 5, Y + 10);
      c.moveTo(X + 5, Y + 4);
      c.lineTo(X + 12, Y + 3);
      c.stroke();
    });
  });
  // 上の霜。滑る面が一目で分かるように、白く光らせる
  for (const r of capsOf(b, is)) {
    c.fillStyle = '#ffffff';
    const q = cuts(r.x0, r.x1, 11, 0.7, 5);
    c.beginPath();
    c.moveTo(r.x0 + 1, r.y - 1);
    c.lineTo(r.x1 - 1, r.y - 1);
    for (let i = q.length - 2; i >= 0; i--) {
      const m = (q[i] + q[i + 1]) / 2;
      c.quadraticCurveTo(m, r.y + 5 + hash(Math.round(m), 3) * 6, Math.max(q[i], r.x0 + 1), r.y + 3);
    }
    c.closePath();
    c.fill();
    along(r, 32, 0.7, 11, 7, (x, h) => {
      c.fillStyle = '#ffffff';
      star(c, x, r.y + 14 + h * 8, 4);
    });
  }
}
/** その種類の、上に開いた縁。地面の飾りとは別に使う */
function capsOf(b: Bk, is: Test, up: 1 | -1 = 1): Run[] {
  const { w } = b;
  const out: Run[] = [];
  const open = (x: number, y: number): boolean => is(x, y) && !b.solid(x, y - up);
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      if (!open(x, y)) continue;
      let e = x + 1;
      while (e < w.x1 && open(e, y)) e++;
      out.push({ x0: x * T, x1: e * T, y: (up === 1 ? y : y + 1) * T, l: b.solid(x - 1, y) ? 2 : 0, r: b.solid(e, y) ? 2 : 0 });
      x = e;
    }
  return out;
}

/** つかめない壁。釉薬をかけた焼き物のように、つるりと光る */
function slick(b: Bk): void {
  const { c, th } = b;
  const { face, shine } = th.slick;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.SLICK;
  const shape = blob(b, is, CORNER[TL.SLICK]);
  slab(b, shape, { back: mix(face, PAL.nightX, 0.62), face, lite: mix(face, shine, 0.5), dark: mix(face, PAL.nightX, 0.34), k: 3.2 }, () => {
    glare(b, 86, [[0, 20, fade(shine, 0.3)], [26, 6, fade(shine, 0.3)]]);
  });
  // 縁に沿って映りこむ光
  c.strokeStyle = fade(shine, 0.72);
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.setLineDash([46, 9, 7, 26]);
  c.stroke(shape(6.4));
  c.setLineDash([]);
  c.lineCap = 'butt';
}

/** 鉄。滑り止めの縞を浮き出させた厚板 */
function iron(b: Bk): void {
  const { c } = b;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.IRON;
  const shape = blob(b, is, 4);
  slab(b, shape, { back: '#232a36', face: '#8593a5', lite: '#d3dce6', dark: '#4f5b6c', k: 3 }, undefined);
  c.save();
  c.clip(shape(6));
  c.fillStyle = '#6d7b8e';
  fillWin(b);
  c.lineCap = 'round';
  eachCell(b, 8, 8, (ix, iy) => {
    const x = ix * 8 + 4;
    const y = iy * 8 + 4;
    if (!is(Math.floor(x / T), Math.floor(y / T))) return;
    const d = (ix + iy) & 1 ? 2.4 : -2.4;
    for (const [o, col] of [[0.9, '#48556a'], [0, '#b4c1cf']] as const) {
      c.strokeStyle = col;
      c.lineWidth = 1.9;
      c.beginPath();
      c.moveTo(x - 2.4 + o * 0.6, y - d + o);
      c.lineTo(x + 2.4 + o * 0.6, y + d + o);
      c.stroke();
    }
  });
  c.lineCap = 'butt';
  c.restore();
}

/** 磁石の面。色の濃い琺瑯(ほうろう)に、蹄鉄形の磁石の印。N=朱 S=青緑 */
function magnet(b: Bk, code: number): void {
  const { c } = b;
  const n = code === TL.MAG_N;
  const is = (x: number, y: number): boolean => b.code(x, y) === code;
  const face = n ? '#c5402f' : '#14827d';
  const dark = n ? '#6d1b2c' : '#0a4a58';
  const shape = blob(b, is, CORNER[code]);
  slab(b, shape, { back: '#1f2431', face: '#8a97a8', lite: '#dbe3ec', dark: '#4c5768', k: 2.4 });
  c.save();
  c.clip(shape(4.4));
  c.fillStyle = dark;
  fillWin(b);
  c.restore();
  c.save();
  c.clip(shape(5.6));
  c.fillStyle = face;
  fillWin(b);
  c.restore();
  eachTile(b, (k) => k === code, (x, y) => {
    const X = x * T + 16;
    const Y = y * T + 16;
    // 極の口は、開いている側へ向ける
    const up = !b.solid(x, y - 1) ? 0 : !b.solid(x, y + 1) ? Math.PI : !b.solid(x - 1, y) ? -Math.PI / 2 : !b.solid(x + 1, y) ? Math.PI / 2 : 0;
    c.save();
    c.translate(X, Y);
    c.rotate(up);
    for (const [dx, dy, col, tip] of [[0.8, 1.3, dark, dark], [0, 0, n ? '#ffd9c4' : '#c9f4e6', '#5c6879']] as const) {
      c.strokeStyle = col;
      c.lineWidth = 4.6;
      c.beginPath();
      c.moveTo(-5 + dx, -7 + dy);
      c.lineTo(-5 + dx, 1 + dy);
      c.arc(dx, 1 + dy, 5, Math.PI, 0, true);
      c.lineTo(5 + dx, -7 + dy);
      c.stroke();
      c.fillStyle = tip;
      c.fillRect(-7.3 + dx, -7.4 + dy, 4.6, 3.6);
      c.fillRect(2.7 + dx, -7.4 + dy, 4.6, 3.6);
    }
    c.restore();
  });
}

/** 白い漆喰。ここにだけ穴を開けられる。うっすらと渦の下描きがある */
function plaster(b: Bk): void {
  const { c } = b;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.PORTAL;
  const shape = blob(b, is, 4);
  slab(b, shape, { back: '#3a3542', face: '#4d4757', lite: '#77707f', dark: '#2a2632', k: 1.6 });
  const inner = shape(4.2);
  c.save();
  c.clip(inner);
  c.fillStyle = '#f7f2e6';
  fillWin(b);
  // こての跡
  c.lineCap = 'round';
  eachTile(b, (k) => k === TL.PORTAL, (x, y) => {
    for (let i = 0; i < 2; i++) {
      const h = hash(x * 3 + i, y * 5 + i * 7);
      c.strokeStyle = i ? '#ffffff' : '#e9e1cf';
      c.lineWidth = 2.4 + h * 2.4;
      c.beginPath();
      c.arc(x * T + 6 + h * 20, y * T + 34 + i * 6, 20 + h * 6, -2.3 + h, -1.1 + h);
      c.stroke();
    }
    c.strokeStyle = '#d3c9b8';
    c.lineWidth = 1.7;
    c.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = i * 0.42 + hash(x, y) * 6;
      const r = 1 + i * 0.33;
      c.lineTo(x * T + 16 + Math.cos(a) * r, y * T + 16 + Math.sin(a) * r);
    }
    c.stroke();
  });
  c.lineCap = 'butt';
  // 枠が落とす影
  const inv = new Path2D();
  inv.rect(b.w.x0 * T - 60, b.w.y0 * T - 60, (b.w.x1 - b.w.x0) * T + 120, (b.w.y1 - b.w.y0) * T + 120);
  inv.addPath(inner);
  c.translate(1.8, 2.8);
  c.fillStyle = 'rgba(70,56,84,0.26)';
  c.fill(inv, 'evenodd');
  c.restore();
}

/** ベルトの機械の胴。動く帯は毎フレーム重ねる */
function conveyor(b: Bk): void {
  const { c } = b;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.CONV_L || b.code(x, y) === TL.CONV_R;
  slab(b, blob(b, is, CORNER[TL.CONV_L]), { back: '#1d1a2b', face: '#565069', lite: '#847d99', dark: '#363149', k: 2.4 }, () => {
    eachTile(b, (k) => k === TL.CONV_L || k === TL.CONV_R, (x, y, k) => {
      const s = k === TL.CONV_R ? 1 : -1;
      const X = x * T + 16;
      const Y = y * T + (b.solid(x, y - 1) ? 16 : 21);
      c.fillStyle = '#3c3750';
      for (const o of [-7, 3]) fillPoly(c, X + s * o - s * 3, Y - 6, X + s * o + s * 1, Y - 6, X + s * o + s * 6, Y, X + s * o + s * 1, Y + 6, X + s * o - s * 3, Y + 6, X + s * o + s * 2, Y);
    });
  });
}

// ---- 触れてはいけないもの。どの舞台でも同じ「怨」の色にする ----
const BANE = { rim: '#ff4d78', body: '#3a1535', mid: '#5c1f49', lite: '#942f62', tip: '#ffe3ea', base: '#22102a' } as const;

/** トゲのひと続き。(0,0)-(len,32) の下辺から上へ生える向きで描く。seed は世界の位置から */
function thorns(c: C2, len: number, seed: (i: number) => number): void {
  const list: { p: Path2D; x: number; w: number; h: number; k: number; big: boolean }[] = [];
  const add = (x: number, w: number, h: number, k: number, big: boolean): void => {
    const p = new Path2D();
    p.moveTo(x - w, 33);
    p.quadraticCurveTo(x - w * 0.4, 33 - h * 0.4, x + k, 33 - h);
    p.quadraticCurveTo(x + w * 0.42, 33 - h * 0.4, x + w, 33);
    list.push({ p, x, w, h, k, big });
  };
  // 奥は低い棘、手前は1タイルに2本の大きな棘
  for (let i = 0; i < len / 16; i++) if (i) add(i * 16, 6, 13 + hash(seed(i), 3) * 4, (hash(seed(i), 4) - 0.5) * 3, false);
  for (let i = 0; i < len / 16; i++) add(i * 16 + 8, 8, 25 + hash(seed(i), 1) * 4.5, (hash(seed(i), 2) - 0.5) * 4.6, true);
  c.beginPath();
  c.rect(-3, -4, len + 6, 36.2);
  c.clip();
  c.lineJoin = 'round';
  c.strokeStyle = BANE.rim;
  c.lineWidth = 3.2;
  for (const t of list) c.stroke(t.p);
  for (const { p, x, w, h, k, big } of list) {
    c.fillStyle = BANE.body;
    c.fill(p);
    c.save();
    c.clip(p);
    c.fillStyle = big ? BANE.lite : BANE.mid;
    fillPoly(c, x - w - 1, 34, x + k, 32 - h, x + k * 0.4 - 0.8, 34);
    if (big) {
      c.fillStyle = BANE.tip;
      fillPoly(c, x + k - 6, 32 - h, x + k + 6, 32 - h, x + 6, 33 - h + 7, x - 6, 33 - h + 4.4);
    }
    c.restore();
  }
  // 根元の帯
  c.fillStyle = BANE.rim;
  c.fillRect(0, 27, len, 1.4);
  c.fillStyle = BANE.base;
  c.fillRect(0, 28.2, len, 4.3);
}
const TURN: Record<number, number> = { [TL.SPIKE_U]: 0, [TL.SPIKE_R]: Math.PI / 2, [TL.SPIKE_D]: Math.PI, [TL.SPIKE_L]: -Math.PI / 2 };
const isSpike = (k: number): boolean => k >= TL.SPIKE_U && k <= TL.SPIKE_R;
function spikes(b: Bk): void {
  const { c } = b;
  eachTile(b, isSpike, (x, y, k) => {
    // 生える向きに直角な隣が同じトゲなら、続けて1本の列にする
    const up = k === TL.SPIKE_U || k === TL.SPIKE_D;
    const s = k === TL.SPIKE_U || k === TL.SPIKE_R ? 1 : -1;
    const same = (n: number): boolean => (up ? b.code(x + s * n, y) : b.code(x, y + s * n)) === k;
    // 列の頭が隣の焼き枚にあるときは、この枚の端から描き始める
    const edge = up ? x === (s > 0 ? b.w.x0 : b.w.x1 - 1) : y === (s > 0 ? b.w.y0 : b.w.y1 - 1);
    if (!edge && same(-1)) return;
    let n = 1;
    while (n < 60 && same(n)) n++;
    c.save();
    c.translate(x * T + 16, y * T + 16);
    c.rotate(TURN[k]);
    c.translate(-16, -16);
    thorns(c, n * T, (i) => (up ? x * 2 + s * i : y * 2 + s * i) * 7 + (up ? y : x) * 131);
    c.restore();
  });
}

/** すり抜け床。すきまの空いた薄い板の並びで、下から上へ抜ける印をつける */
function planks(b: Bk): void {
  const { c, w } = b;
  const is = (x: number, y: number): boolean => b.code(x, y) === TL.ONEWAY;
  for (let y = w.y0; y < w.y1; y++)
    for (let x = w.x0; x < w.x1; x++) {
      if (!is(x, y)) continue;
      let e = x + 1;
      while (e < w.x1 && is(e, y)) e++;
      const X = x * T;
      const R = e * T;
      const Y = y * T;
      c.fillStyle = fade(PAL.ink, 0.17);
      c.fillRect(X + 4, Y + 7, R - X, 5);
      // 下を通る細い桟
      c.fillStyle = '#6b4029';
      roundRect(c, X + 1, Y + 4, R - X - 2, 4.6, 2.3);
      c.fill();
      c.fillStyle = '#a06a3f';
      roundRect(c, X + 1.6, Y + 5.4, R - X - 3.2, 1.4, 0.7);
      c.fill();
      for (let q = x * 2; q < e * 2; q++) {
        const qx = q * 16 + 0.9;
        const h = hash(q, y * 3 + 2);
        c.fillStyle = '#8a5a35';
        roundRect(c, qx, Y - 1, 14.2, 7.4, 2);
        c.fill();
        c.fillStyle = mix('#dcb26e', '#e9c587', h);
        roundRect(c, qx, Y - 1, 14.2, 5.8, 2);
        c.fill();
        c.fillStyle = '#fbe6b6';
        roundRect(c, qx + 1, Y - 0.8, 12.2, 1.8, 0.9);
        c.fill();
      }
      for (let q = x; q < e; q++) {
        // 抜けられる向きの印
        const mx = q * T + 16;
        c.fillStyle = fade(PAL.paperL, 0.6);
        fillPoly(c, mx, Y + 12.4, mx + 7, Y + 18, mx + 7, Y + 21.4, mx, Y + 15.8, mx - 7, Y + 21.4, mx - 7, Y + 18);
      }
      x = e;
    }
}

/** 縄だけが引っかかる杭。正面から見た丸太の頭 */
function pegs(b: Bk): void {
  const { c } = b;
  eachTile(b, (k) => k === TL.PEG, (x, y) => {
    const X = x * T + 16;
    const Y = y * T + 16;
    c.fillStyle = fade(PAL.ink, 0.2);
    dot(c, X + 3, Y + 4.4, 10);
    c.fillStyle = PAL.woodX;
    dot(c, X, Y, 10);
    c.fillStyle = PAL.goldD;
    dot(c, X, Y, 8.8);
    c.fillStyle = PAL.gold;
    c.beginPath();
    c.arc(X, Y, 8.8, Math.PI * 0.8, Math.PI * 1.75);
    c.arc(X + 0.9, Y + 1.3, 8.2, Math.PI * 1.75, Math.PI * 0.8, true);
    c.fill();
    c.fillStyle = PAL.woodD;
    dot(c, X, Y, 6.9);
    c.fillStyle = PAL.woodL;
    dot(c, X - 0.4, Y - 0.6, 6.1);
    c.strokeStyle = fade(PAL.woodD, 0.7);
    c.lineWidth = 1;
    for (const r of [1.5, 3.7]) {
      c.beginPath();
      c.arc(X - 0.2, Y - 0.2, r, 0, TAU);
      c.stroke();
    }
  });
}

// ======== 毎フレーム動くもの ========

/** 横に繰り返す帯の絵。p=1周期の幅 */
interface Strip {
  cv: HTMLCanvasElement;
  p: number;
  w: number;
  h: number;
}
function strip(px: number, p: number, n: number, h: number, f: (c: C2) => void): Strip {
  const w = p * n;
  const cv = document.createElement('canvas');
  cv.width = Math.round(p * px) * n; // 1周期を整数の幅にして、くり返しの境目に線を出さない
  cv.height = Math.round(h * px);
  const c = cv.getContext('2d')!;
  c.scale(cv.width / w, cv.height / h);
  // 端をまたぐ形がつながるように、両隣のぶんも描く
  for (let i = -1; i <= n; i++) {
    c.save();
    c.translate(i * p, 0);
    f(c);
    c.restore();
  }
  return { cv, p, w, h };
}
/** 世界 → 実px。貼る位置を実pxの整数にそろえ、継ぎ目とにじみを防ぐ。鏡写しの画面では、向きだけを変換に残す */
interface Dev {
  c: C2;
  ox: number;
  oy: number;
  k: number;
}
function device(c: C2): Dev {
  const m = c.getTransform();
  const s = m.a < 0 ? -1 : 1;
  c.setTransform(s, 0, 0, 1, 0, 0);
  return { c, ox: s * m.e, oy: m.f, k: Math.abs(m.a) };
}
/** 帯を x0〜x1 の幅だけ貼る。shift は絵を右へずらす量。bottom があれば、その高さで下を切る */
function lay(o: Dev, s: Strip, x0: number, x1: number, y: number, shift: number, bottom = y + s.h): void {
  const q = s.cv.width / s.w;
  const u = (((x0 - shift) % s.p) + s.p) % s.p;
  const step = s.w - s.p;
  const Y = Math.round(o.oy + y * o.k);
  const H = bottom === y + s.h ? Math.round(s.h * o.k) : Math.round(o.oy + bottom * o.k) - Y;
  const sh = Math.min(s.cv.height, (H / o.k / s.h) * s.cv.height);
  for (let x = x0; x < x1; x += step) {
    const n = Math.min(step, x1 - x);
    const X = Math.round(o.ox + x * o.k);
    o.c.drawImage(s.cv, u * q, 0, n * q, sh, X, Y, Math.round(o.ox + (x + n) * o.k) - X, H);
  }
}

// ---- 返る木札 ----
const TAG = [
  { face: '#c9402b', lite: '#ee7a55', dark: '#8a2226', back: '#4f1220', ink: '#ffe9c8', ghost: ['#ff8463', '#c93a22'] },
  { face: '#12807a', lite: '#4fbfa9', dark: '#0a5260', back: '#062f3d', ink: '#e6fbe9', ghost: ['#4ddcc8', '#0a7d78'] },
] as const;
/** 朱は日、青緑は月。色が見分けにくくても、形で分かる */
function crest(p: C2 | Path2D, blue: boolean, x: number, y: number, r: number): void {
  if (blue) {
    p.moveTo(x + r * 0.5, y - r * 0.92);
    p.arc(x - r * 0.05, y, r * 1.04, -1.05, 1.05, true);
    p.arc(x + r * 0.48, y, r * 0.92, 1.72, -1.72, false);
  } else {
    p.moveTo(x + r * 0.64, y);
    p.arc(x, y, r * 0.64, 0, TAU);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const at = (d: number, w: number): [number, number] => [x + Math.cos(a + w) * d, y + Math.sin(a + w) * d];
      p.moveTo(...at(r * 0.8, -0.24));
      p.lineTo(...at(r * 1.2, 0));
      p.lineTo(...at(r * 0.8, 0.24));
      p.closePath();
    }
  }
}
/** 木札1枚。(0,0)-(32,32) に描く。mask は同じ色の隣 1=左 2=右 4=上 8=下。day は背景が明るい舞台 */
function tag(c: C2, blue: boolean, on: boolean, mask: number, day: boolean): void {
  const q = TAG[blue ? 1 : 0];
  const ghost = q.ghost[day ? 1 : 0];
  const halo = day ? 'rgba(255,255,255,0.72)' : 'rgba(20,14,34,0.5)';
  const L = !(mask & 1);
  const R = !(mask & 2);
  const U = !(mask & 4);
  const D = !(mask & 8);
  // 外に向いた角だけ落とす。d=内側へ寄せる量(外に向いた辺だけ)
  const body = (d: number, e = 0): void => {
    const x0 = L ? d : -e;
    const x1 = R ? 32 - d : 32 + e;
    const y0 = U ? d : -e;
    const y1 = D ? 32 - d : 32 + e;
    const k = 5 - d * 0.4;
    c.beginPath();
    c.moveTo(x0 + (L && U ? k : 0), y0);
    c.lineTo(x1 - (R && U ? k : 0), y0);
    c.lineTo(x1, y0 + (R && U ? k : 0));
    c.lineTo(x1, y1 - (R && D ? 2.4 : 0));
    c.lineTo(x1 - (R && D ? 2.4 : 0), y1);
    c.lineTo(x0 + (L && D ? 2.4 : 0), y1);
    c.lineTo(x0, y1 - (L && D ? 2.4 : 0));
    c.lineTo(x0, y0 + (L && U ? k : 0));
    c.closePath();
  };
  if (on) {
    c.save();
    c.translate(4, 5.5);
    c.fillStyle = fade(PAL.ink, 0.2);
    body(0);
    c.fill();
    c.restore();
    c.fillStyle = q.back;
    body(0);
    c.fill();
    c.save();
    body(1.3);
    c.clip();
    c.fillStyle = q.face;
    c.fillRect(-1, -1, 34, 34);
    // 木目
    c.strokeStyle = fade(q.dark, 0.35);
    c.lineWidth = 1;
    c.beginPath();
    for (const y of [9, 21, 25]) {
      c.moveTo(-1, y);
      c.bezierCurveTo(8, y - 2, 20, y + 2.4, 33, y);
    }
    c.stroke();
    c.fillStyle = q.lite;
    if (U) c.fillRect(-1, 0, 34, 4);
    if (L) c.fillRect(0, 0, 2.8, 33);
    c.fillStyle = q.dark;
    if (D) c.fillRect(-1, 26.6, 34, 6);
    if (R) c.fillRect(29.8, U ? 3 : -1, 3, 34);
    c.restore();
    // 札と札の境目
    c.fillStyle = q.back;
    if (!R) c.fillRect(31.3, U ? 1 : -0.5, 0.9, D ? 30 : 33);
    if (!D) c.fillRect(L ? 1 : -0.5, 31.3, R ? 30 : 33, 0.9);
    c.fillStyle = fade(q.lite, 0.8);
    if (!L) c.fillRect(0, U ? 2.4 : 0, 0.9, D ? 24 : 32);
    // 紋。下にずらした暗い形で、彫りの深さを出す
    c.fillStyle = q.dark;
    c.beginPath();
    crest(c, blue, 16.8, 16.6, 8);
    c.fill();
    c.fillStyle = q.ink;
    c.beginPath();
    crest(c, blue, 16, 15.2, 8);
    c.fill();
  } else {
    c.fillStyle = fade(ghost, day ? 0.22 : 0.17);
    body(0);
    c.fill();
    // 外に向いた辺の点線。32px で4つ分なので、隣の札とつながる
    const side = (x0: number, y0: number, x1: number, y1: number): void => {
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
    };
    c.setLineDash([5, 3]);
    c.lineDashOffset = 2.5;
    for (const [col, w] of [[halo, 4.4], [ghost, 2.2]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      if (U) side(0, 1.4, 32, 1.4);
      if (D) side(0, 30.6, 32, 30.6);
      if (L) side(1.4, 0, 1.4, 32);
      if (R) side(30.6, 0, 30.6, 32);
      c.stroke();
    }
    c.setLineDash([]);
    c.fillStyle = halo;
    c.beginPath();
    crest(c, blue, 16.6, 16.9, 7.6);
    c.fill();
    c.fillStyle = ghost;
    c.beginPath();
    crest(c, blue, 16, 16, 7.4);
    c.fill();
  }
  // 回る軸の鋲。ここを軸に、くるりと返る
  for (const x of [L ? 0.6 : -9, R ? 31.4 : -9]) {
    if (x < -5) continue;
    c.fillStyle = PAL.woodX;
    dot(c, x, 16, 3.3);
    c.fillStyle = on ? PAL.gold : mix(PAL.gold, ghost, 0.3);
    dot(c, x, 16, 2.1);
  }
}
/** 返って出てくる札の、縦の伸び。行き過ぎてから、カチッと止まる */
const unfold = (t: number): number => (t < 0 ? 0.08 : t < 0.065 ? 0.08 + (t / 0.065) * 1.06 : t < 0.1 ? 1.14 - ((t - 0.065) / 0.035) * 0.19 : t < 0.14 ? 0.95 + ((t - 0.1) / 0.04) * 0.05 : 1);

// ---- ベルト ----
const BELT_H = 9;
/** 流れる矢羽根。s=1 で右向き */
function beltStrip(px: number, s: 1 | -1): Strip {
  return strip(px, 16, 17, BELT_H, (c) => {
    c.fillStyle = '#2a2340';
    c.fillRect(0, 0, 16.2, BELT_H);
    const x = s > 0 ? 1 : 15;
    c.fillStyle = '#ffd978';
    fillPoly(c, x, 1, x + s * 6.5, 1, x + s * 10.5, 4.6, x + s * 4, 4.6);
    c.fillStyle = '#e39a34';
    fillPoly(c, x + s * 4, 4.6, x + s * 10.5, 4.6, x + s * 6.5, 8.2, x, 8.2);
    c.fillStyle = 'rgba(255,255,255,0.34)';
    c.fillRect(0, 0, 16.2, 1);
    c.fillStyle = '#151024';
    c.fillRect(0, BELT_H - 0.9, 16.2, 1);
  });
}

// ---- 液体 ----
interface Wave {
  s: Strip;
  /** タイルの上端からの高さ */
  y: number;
  /** 流れる速さ(px/秒) */
  v: number;
  /** 上下のゆれ */
  bob: number;
}
interface Sea {
  waves: Wave[];
  /** 水面より下の段。深いほど暗い */
  deep: Strip[];
  /** 照り返し。両端と中央の1列だけ焼いて、横に引きのばす */
  glow: HTMLCanvasElement | null;
}
const GLOW_H = 46;
const GLOW_W = 26;
/** 周期 p の、なめらかなうねり */
const swell = (x: number, p: number, a: number, n: number, k: number): number => Math.sin((x / p) * TAU * n + k) * a;
/** 上の線が f(x) の、下まで続く面(1周期ぶん) */
function under(p: number, h: number, f: (x: number) => number): Path2D {
  const q = new Path2D();
  q.moveTo(0, h + 2);
  for (let x = 0; x <= p; x++) q.lineTo(x, f(x));
  q.lineTo(p, h + 2);
  q.closePath();
  return q;
}
function seaOf(th: Theme, px: number): Sea {
  const { kind, top, body, glow } = th.liquid;
  const P = 128;
  const dark = kind === 'lava' ? mix(body, '#3a0d18', 0.8) : mix(body, PAL.nightX, 0.8);
  const col = [body, mix(body, dark, 0.36), mix(body, dark, 0.62), mix(body, dark, 0.82)];
  const surf = (h: number, p: number, f: (c: C2) => void): Strip => strip(px, p, 3, h, f);
  const waves: Wave[] = [];
  const H = 48; // 水面の帯の高さ。上へ11はみ出し、下はタイルの底より少し先まで(貼るときに底で切る)
  if (kind === 'river') {
    const claw = (c: C2, x: number, w: number, h: number, base: number, fill: string, foam: string, line: string): void => {
      const X = (t: number): number => x + w * t;
      const Y = (t: number): number => base - h * t;
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(X(-0.1), Y(0));
      c.bezierCurveTo(X(0.26), Y(0.06), X(0.36), Y(0.96), X(0.64), Y(1));
      c.bezierCurveTo(X(0.8), Y(1.02), X(0.93), Y(0.8), X(0.92), Y(0.42));
      c.bezierCurveTo(X(0.84), Y(0.72), X(0.72), Y(0.62), X(0.74), Y(0.3));
      c.bezierCurveTo(X(0.76), Y(0.06), X(0.94), Y(0), X(1.12), Y(0));
      c.lineTo(X(1.12), H + 2);
      c.lineTo(X(-0.1), H + 2);
      c.fill();
      // 波の背の筋
      c.strokeStyle = line;
      c.lineWidth = 1.3;
      c.lineCap = 'round';
      for (const k of [0, 1, 2]) {
        c.beginPath();
        c.moveTo(X(0.1 + k * 0.1), Y(-0.1 - k * 0.12));
        c.bezierCurveTo(X(0.36 + k * 0.07), Y(0.1), X(0.42 + k * 0.07), Y(0.72 - k * 0.1), X(0.62 + k * 0.05), Y(0.8 - k * 0.12));
        c.stroke();
      }
      c.lineCap = 'butt';
      // 泡の爪
      c.fillStyle = foam;
      c.beginPath();
      c.moveTo(X(0.36), Y(0.66));
      c.bezierCurveTo(X(0.44), Y(0.96), X(0.54), Y(1.12), X(0.68), Y(1.1));
      c.bezierCurveTo(X(0.9), Y(1.06), X(1.02), Y(0.74), X(0.97), Y(0.3));
      c.lineTo(X(0.91), Y(0.52));
      c.lineTo(X(0.86), Y(0.3));
      c.lineTo(X(0.83), Y(0.62));
      c.lineTo(X(0.74), Y(0.44));
      c.lineTo(X(0.74), Y(0.74));
      c.bezierCurveTo(X(0.6), Y(0.92), X(0.48), Y(0.88), X(0.36), Y(0.66));
      c.fill();
      for (let i = 0; i < 4; i++) dot(c, X(0.56 + i * 0.13), Y(1.3 - i * i * 0.1) - (i & 1) * 2, 0.9 + (i & 1) * 0.5);
    };
    const b1 = mix(body, top, 0.42);
    const b2 = mix(body, top, 0.2);
    waves.push({ s: surf(H, 96, (c) => { claw(c, 0, 46, 10, 17, b1, mix(top, b1, 0.3), mix(b1, top, 0.35)); claw(c, 46, 50, 8, 17, b1, mix(top, b1, 0.3), mix(b1, top, 0.35)); }), y: -11, v: 15, bob: 1.2 });
    waves.push({ s: surf(H, P, (c) => { claw(c, 0, 70, 13, 21, b2, top, mix(b2, top, 0.36)); claw(c, 70, 58, 9, 21, b2, top, mix(b2, top, 0.36)); }), y: -11, v: 24, bob: 1.4 });
    waves.push({ s: surf(H, P, (c) => { claw(c, 0, 52, 10, 27, body, top, mix(body, top, 0.42)); claw(c, 52, 76, 14, 27, body, top, mix(body, top, 0.42));
      c.fillStyle = mix(body, glow, 0.72);
      for (const [x, y, w] of [[10, 33, 15], [16, 37, 9], [71, 35, 20], [80, 39, 10]] as const) {
        roundRect(c, x, y, w, 1.8, 0.9);
        c.fill();
      }
    }), y: -11, v: 36, bob: 1 });
  } else if (kind === 'lava') {
    const crust = mix(body, '#26090f', 0.78);
    const f1 = (x: number): number => 16 + swell(x, 96, 2.4, 1, 0.4) + swell(x, 96, 1.5, 3, 2);
    const f2 = (x: number): number => 20 + swell(x, P, 2.6, 1, 1.4) + swell(x, P, 1.3, 4, 0);
    waves.push({ s: surf(H, 96, (c) => {
      c.fillStyle = top;
      c.fill(under(96, H, (x) => f1(x) - 1.6));
      c.fillStyle = glow;
      c.fill(under(96, H, f1));
    }), y: -10, v: -7, bob: 1 });
    waves.push({ s: surf(H, P, (c) => {
      c.fillStyle = top;
      c.fill(under(P, H, (x) => f2(x) - 2.2));
      c.fillStyle = mix(glow, body, 0.35);
      c.fill(under(P, H, (x) => f2(x) + 0.6));
      c.fillStyle = body;
      c.fill(under(P, H, (x) => f2(x) + 5 + swell(x, P, 1.8, 3, 1)));
      // 冷えて固まりかけた板。水面に浮いて流れる
      for (const [x, w] of [[14, 24], [57, 15], [88, 28]] as const) {
        const y = f2(x + w / 2) - 1.4;
        c.fillStyle = crust;
        fillPoly(c, x, y + 1, x + w * 0.22, y - 1.2, x + w * 0.7, y - 0.6, x + w, y + 1.8, x + w * 0.82, y + 5, x + w * 0.4, y + 6.4, x + w * 0.12, y + 4.4);
        c.fillStyle = mix(crust, glow, 0.5);
        fillPoly(c, x, y + 1, x + w * 0.22, y - 1.2, x + w * 0.7, y - 0.6, x + w, y + 1.8, x + w * 0.7, y + 0.8, x + w * 0.24, y + 0.4);
      }
      c.strokeStyle = mix(glow, body, 0.3);
      c.lineWidth = 1.6;
      c.lineCap = 'round';
      for (const [x, y, w] of [[8, 34, 18], [44, 36, 24], [96, 34, 16]] as const) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + w / 2, y + 3, x + w, y - 0.6);
        c.stroke();
      }
    }), y: -10, v: 11, bob: 1.2 });
  } else if (kind === 'poison') {
    // とがった粘りのある波
    const thorn = (x: number, p: number, n: number, k: number, a: number): number => (1 - Math.abs(Math.sin(((x / p) * n * TAU) / 2 + k))) ** 1.7 * a;
    const f1 = (x: number): number => 18 - thorn(x, 96, 4, 0.5, 10);
    const f2 = (x: number): number => 23 - thorn(x, P, 4, 0, 9) - thorn(x, P, 2, 1.1, 5);
    const b1 = mix(body, glow, 0.42);
    waves.push({ s: surf(H, 96, (c) => {
      c.fillStyle = mix(glow, top, 0.3);
      c.fill(under(96, H, (x) => f1(x) - 1.6));
      c.fillStyle = b1;
      c.fill(under(96, H, f1));
    }), y: -11, v: -9, bob: 1.4 });
    waves.push({ s: surf(H, P, (c) => {
      c.fillStyle = top;
      c.fill(under(P, H, (x) => f2(x) - 2.2));
      c.fillStyle = mix(body, glow, 0.45);
      c.fill(under(P, H, f2));
      c.fillStyle = body;
      c.fill(under(P, H, (x) => Math.max(f2(x) + 3.4, 21 + swell(x, P, 1.6, 2, 0))));
      c.strokeStyle = fade(glow, 0.55);
      c.lineWidth = 1.2;
      for (const [x, y, r] of [[20, 34, 2.6], [29, 37, 1.5], [74, 35, 2], [108, 33, 3]] as const) {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.stroke();
      }
    }), y: -11, v: 13, bob: 1.2 });
  } else if (kind === 'cloud') {
    // 雷雲。瘤の縁を白く光らせ、中に渦を描く
    const puffs = (c: C2, p: number, base: number, rs: readonly (readonly [number, number])[], fill: string, rim: string, line: string): void => {
      c.beginPath();
      c.rect(0, -9, p, 99);
      c.clip();
      const all = (d: number): void => {
        c.beginPath();
        for (const o of [-p, 0, p]) for (const [x, r] of rs) {
          c.moveTo(x + o + r + d, base);
          c.arc(x + o, base, r + d, 0, TAU);
        }
        c.rect(0, base, p, 60);
        c.fill();
      };
      c.fillStyle = rim;
      all(1.7);
      c.fillStyle = fill;
      all(0);
      c.strokeStyle = line;
      c.lineWidth = 1.5;
      c.lineCap = 'round';
      for (const [x, r] of rs) {
        if (r < 11) continue;
        c.beginPath();
        for (let i = 0; i <= 22; i++) {
          const a = -2.5 + i * 0.36;
          const q = (r - 3.4) * (1 - i / 30);
          c.lineTo(x + Math.cos(a) * q, base + 1.5 + Math.sin(a) * q);
        }
        c.stroke();
      }
      c.lineCap = 'butt';
    };
    const storm = mix(body, PAL.night, 0.42);
    waves.push({ s: surf(H, 96, (c) => puffs(c, 96, 22, [[10, 12], [30, 9], [50, 14], [74, 10], [90, 9]], mix(body, glow, 0.25), top, mix(body, glow, 0.6))), y: -11, v: -8, bob: 1.6 });
    waves.push({ s: surf(H, P, (c) => {
      puffs(c, P, 29, [[14, 15], [40, 10], [62, 17], [88, 12], [112, 13]], storm, mix(top, body, 0.12), mix(storm, glow, 0.42));
    }), y: -11, v: 14, bob: 1.2 });
    col[0] = storm;
    col[1] = mix(storm, PAL.nightX, 0.24);
    col[2] = mix(storm, PAL.nightX, 0.44);
    col[3] = mix(storm, PAL.nightX, 0.6);
  } else {
    // 墨。とがった舌が立ちのぼる
    const tongues = (c: C2, base: number, list: readonly (readonly [number, number, number, number])[], fill: string): void => {
      c.fillStyle = fill;
      c.beginPath();
      c.rect(-4, base, P + 8, 60);
      for (const [x, w, h, k] of list) {
        c.moveTo(x - w, base + 0.4);
        c.bezierCurveTo(x - w * 0.3, base - 1, x - w * 0.24 + k * 0.4, base - h * 0.6, x + k, base - h);
        c.bezierCurveTo(x + w * 0.1 + k * 0.6, base - h * 0.5, x + w * 0.34, base - 1, x + w, base + 0.4);
      }
      c.fill();
    };
    waves.push({ s: surf(H, P, (c) => tongues(c, 21, [[14, 11, 15, 3], [40, 9, 9, -2], [66, 12, 13, 4], [96, 10, 17, -3], [118, 8, 8, 2]], mix(body, glow, 0.7))), y: -11, v: -10, bob: 1.6 });
    waves.push({ s: surf(H, P, (c) => {
      const l = [[24, 14, 14, -4], [52, 10, 9, 3], [82, 15, 17, 5], [110, 10, 10, -3]] as const;
      c.beginPath();
      c.rect(0, -9, P, 99);
      c.clip();
      tongues(c, 24.4, l, top);
      c.save();
      c.translate(0.9, 1.7);
      tongues(c, 24.4, l, body);
      c.restore();
      c.strokeStyle = mix(body, top, 0.6);
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      for (const [x, y, w] of [[6, 31, 20], [58, 34, 30], [100, 30, 14]] as const) {
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + w * 0.3, y - 2, x + w * 0.6, y + 2, x + w, y - 0.5);
        c.stroke();
      }
    }), y: -11, v: 12, bob: 1.2 });
  }
  const lit = kind === 'river' ? top : glow;
  const mark = [mix(col[0], lit, 0.36), mix(col[1], lit, 0.22), mix(col[2], lit, 0.14), mix(col[3], lit, 0.08)];
  const deep = [0, 1, 2, 3, 4].map((d) =>
    strip(px, P, 3, T, (c) => {
      const a = col[Math.max(0, Math.min(3, d - 1))];
      const z = col[Math.min(3, d)];
      c.fillStyle = a;
      c.fillRect(0, 0, P, T + 1);
      if (d && a !== z) {
        c.fillStyle = z;
        c.fill(under(P, T, (x) => 11 + swell(x, P, 3, 2, d) + swell(x, P, 1.8, 3, d * 2)));
      }
      c.strokeStyle = mark[Math.min(3, d)];
      c.fillStyle = mark[Math.min(3, d)];
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const x = 12 + i * 42 + hash(d, i) * 14;
        const y = 20 + hash(d + 9, i) * 7;
        c.beginPath();
        if (kind === 'river' || kind === 'ink') {
          c.moveTo(x, y);
          c.bezierCurveTo(x + 8, y - 3, x + 14, y + 3, x + 24, y - 0.6);
        } else if (kind === 'lava') {
          c.moveTo(x, y);
          c.lineTo(x + 7, y - 3);
          c.lineTo(x + 13, y + 1);
          c.lineTo(x + 22, y - 2);
          c.moveTo(x + 13, y + 1);
          c.lineTo(x + 12, y + 6);
        } else if (kind === 'poison') {
          c.arc(x, y, 1.6 + hash(i, d) * 2, 0, TAU);
        } else
          for (let j = 0; j <= 16; j++) {
            const r = 7 * (1 - j / 20);
            c.lineTo(x + Math.cos(-2.4 + j * 0.42) * r, y + Math.sin(-2.4 + j * 0.42) * r * 0.8);
          }
        c.stroke();
      }
    }),
  );
  let lamp: HTMLCanvasElement | null = null;
  if (kind === 'lava') {
    // 中央の1列と、外へ向かって消える両端
    lamp = document.createElement('canvas');
    lamp.width = GLOW_W * 2 + 1;
    lamp.height = GLOW_H;
    const c = lamp.getContext('2d')!;
    for (let x = 0; x < lamp.width; x++) {
      const e = 1 - Math.abs(x - GLOW_W) / GLOW_W;
      const k = e * e * (3 - 2 * e);
      const g = c.createLinearGradient(0, GLOW_H * (0.6 - k * 0.6), 0, GLOW_H);
      g.addColorStop(0, fade(glow, 0));
      g.addColorStop(0.5, fade(glow, 0.14 * k));
      g.addColorStop(1, fade(glow, 0.52 * k));
      c.fillStyle = g;
      c.fillRect(x, 0, 1, GLOW_H);
    }
  }
  return { waves, deep, glow: lamp };
}

/** 墨の海から伸びる手。(0,0) が水面、上へ伸びる */
function hand(c: C2, body: string, rim: string, k: number): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [col, w] of [[rim, 1.7], [body, 0]] as const) {
    c.strokeStyle = col;
    const f = (lw: number, ...p: number[]): void => {
      c.lineWidth = lw + w;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
      c.stroke();
    };
    f(5, 0, 8, -1, 2, 1, -3, 0, -8);
    f(6.4, -1.6, -9, 0, -10, 1, -10, 2, -9);
    f(2.4, -3, -10, -6, -14, -7 - k, -17, -4 - k * 2, -20);
    f(2.4, -0.6, -12, -2, -17, -2 - k, -21, 0.6 - k * 2, -23);
    f(2.4, 1.8, -12, 2, -17, 3 - k, -20, 5 - k * 2, -21.4);
    f(2.4, 3.6, -9, 7, -11, 9 - k, -13, 9.4 - k * 2, -15.6);
  }
  c.lineCap = 'butt';
}
/** 水面で動く小物。世界座標で描く。front=false は手前の波より奥 */
function alive(c: C2, th: Theme, p: Pool, a: number, z: number, t: number, front: boolean): void {
  const { kind, top, body, glow } = th.liquid;
  const Y = p.y * T;
  const each = (step: number, f: (x: number, h: number, i: number) => void): void => {
    for (let i = Math.floor(a / step); i * step < z; i++) {
      const h = hash(i * 7 + 3, p.y * 13 + step);
      const x = (i + 0.2 + h * 0.6) * step;
      if (x > p.x0 * T + 11 && x < p.x1 * T - 11) f(x, h, i);
    }
  };
  const frac = (v: number): number => v - Math.floor(v);
  if (kind === 'lava' && front) {
    each(74, (x, h) => {
      // ふくらんで、はじける泡
      const u = frac(t / (1.9 + h) + h * 9);
      const y = Y + 11;
      if (u < 0.72) {
        const r = 6.4 * Math.sin((u / 0.72) * 1.57);
        c.fillStyle = top;
        c.beginPath();
        c.arc(x, y, r + 1.3, Math.PI, TAU);
        c.fill();
        c.fillStyle = mix(glow, body, 0.35);
        c.beginPath();
        c.arc(x, y + 0.4, r, Math.PI, TAU);
        c.fill();
        c.fillStyle = top;
        dot(c, x - r * 0.34, y - r * 0.5, r * 0.2);
      } else {
        const v = (u - 0.72) / 0.28;
        c.fillStyle = top;
        for (const d of [-1, 0, 1]) dot(c, x + d * (4 + v * 9), y - 5 - Math.sin(v * 3.14) * (11 - Math.abs(d) * 4) + v * 5, 1.9 * (1 - v));
      }
    });
    each(41, (x, h) => {
      // 舞い上がる火の粉
      const u = frac(t * 0.42 + h * 11);
      const r = 1.9 * (1 - u);
      c.fillStyle = u < 0.4 ? top : glow;
      c.fillRect(x + Math.sin(t * 2 + h * 30) * 5 * u - r / 2, Y + 4 - u * 46, r, r);
    });
  } else if (kind === 'poison' && front)
    each(83, (x, h) => {
      // 沈んだまま、こちらを見ている目
      const up = clamp(Math.sin(t * 0.55 + h * 40) * 2.4 + 0.9, 0, 1);
      const wink = frac(t / (2.7 + h * 2) + h * 3) < 0.05 ? 0.1 : 1;
      const k = up * wink;
      if (k < 0.05) return;
      const y = Y + 21;
      const lid = (r: number, hh: number): void => {
        c.beginPath();
        c.moveTo(x - r, y);
        c.quadraticCurveTo(x, y - hh, x + r, y);
        c.quadraticCurveTo(x, y + hh, x - r, y);
        c.fill();
      };
      c.fillStyle = mix(body, PAL.nightX, 0.72);
      lid(10.4, 11 * k + 2);
      c.fillStyle = '#ffe9b8';
      lid(8, 9 * k);
      const q = Math.sin(t * 0.8 + h * 9) * 2.6;
      c.fillStyle = BANE.rim;
      c.beginPath();
      c.ellipse(x + q, y, 2.7, Math.min(3, 3.9 * k), 0, 0, TAU);
      c.fill();
      c.fillStyle = BANE.base;
      c.beginPath();
      c.ellipse(x + q, y, 0.95, Math.min(2.9, 3.7 * k), 0, 0, TAU);
      c.fill();
    });
  else if (kind === 'cloud' && front)
    each(148, (x, h) => {
      // 雲から雲へ走る稲妻
      const w = 1.9 + h * 1.6;
      const u = frac(t / w + h * 7) * w;
      if (u > 0.26 || (u > 0.08 && u < 0.13)) return;
      const n = Math.floor(t / w + h * 7);
      const d = hash(n, Math.floor(x)) > 0.5 ? 1 : -1;
      const y = Y + 6;
      for (const [col, g] of [['#ffc93c', 1.5], ['#fffbe0', 0]] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(x - 25 * d, y + 3 + g);
        c.lineTo(x - 10 * d, y - 14 - g * 1.6);
        c.lineTo(x - 3 * d, y - 5 - g);
        c.lineTo(x + 9 * d, y - 17 - g * 1.6);
        c.lineTo(x + 27 * d, y + 4 + g);
        c.lineTo(x + 9.6 * d, y - 9.6 + g * 1.4);
        c.lineTo(x - 2.4 * d, y + 1.4 + g * 1.6);
        c.lineTo(x - 9.4 * d, y - 7.6 + g * 1.4);
        c.closePath();
        c.fill();
      }
    });
  else if (kind === 'ink' && !front)
    each(104, (x, h) => {
      const up = clamp(Math.sin(t * 0.7 + h * 50) * 1.5 + 0.4, -0.6, 1);
      if (up < -0.5) return;
      c.save();
      c.translate(x, Y + 13 - up * 5);
      c.rotate(Math.sin(t * 1.3 + h * 20) * 0.22);
      if (h > 0.5) c.scale(-1, 1);
      hand(c, body, top, Math.sin(t * 2.2 + h * 9));
      c.restore();
    });
}

// ======== 区切りの焼き置き ========

const CW = 16; // 1区切りのタイル数
const CH = 9;
const MARGIN = 5; // 隣の様子を見る余白。奥行きの段がつながるのに要る

/** 焼いた絵の1枚。x y w h は、焼いた細かさでの位置(実px) */
interface Chunk {
  cv: HTMLCanvasElement | null;
  /** 相手の目の色をのせたもの(両方の目で見る画面だけで使う) */
  tint: HTMLCanvasElement | null;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 描きかけの手順 */
  job: Generator<undefined, void> | null;
  used: number;
}
interface FlipTile {
  x: number;
  y: number;
  blue: boolean;
  mask: number;
  see: number;
}
interface Belt {
  x0: number;
  x1: number;
  y: number;
  dir: 1 | -1;
  see: number;
}
/** 液体の横1列。タイル単位 */
interface Pool {
  x0: number;
  x1: number;
  y: number;
  /** 水面からの深さ。0=水面の段 */
  d: number;
  /** 上が空いていて、波が立つ */
  open: boolean;
  see: number;
}

export function createTerrain(lv: Level, theme: Theme, px: number): Terrain {
  const P = colsOf(theme);
  const skin = skinOf(theme);
  const { W, H } = lv;
  const chunks = new Map<number, Chunk>();
  let tick = 0;

  /** 地図の外は、端の固い面と液体だけを外へのばす(画面が揺れても切り口が見えないように) */
  const codeOf = (see: number) => (x: number, y: number): number => {
    const cx = clamp(x, 0, W - 1);
    const cy = clamp(y, 0, H - 1);
    const i = cy * W + cx;
    const k = lv.see[i] === see ? lv.t[i] : 0;
    return cx === x && cy === y ? k : isSolidCode(k) || (k === TL.LIQUID && y >= 0) ? k : 0;
  };
  const codes = [codeOf(0), codeOf(1), codeOf(2)];

  // ---- 動くものの一覧を、最初に1回だけ作る ----
  const flips: FlipTile[] = [];
  const belts: Belt[] = [];
  const pools: Pool[] = [];
  for (let see = 0; see <= (lv.hasSee ? 2 : 0); see++) {
    const code = codes[see];
    const solid = (x: number, y: number): boolean => isSolidCode(code(x, y));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = code(x, y);
        if (k === TL.FLIP_R || k === TL.FLIP_B)
          flips.push({ x, y, see, blue: k === TL.FLIP_B, mask: (code(x - 1, y) === k ? 1 : 0) | (code(x + 1, y) === k ? 2 : 0) | (code(x, y - 1) === k ? 4 : 0) | (code(x, y + 1) === k ? 8 : 0) });
        if (k === TL.CONV_L || k === TL.CONV_R) {
          const run = code(x - 1, y) !== k || x === 0 || solid(x - 1, y - 1);
          if (!solid(x, y - 1) && run) {
            let e = x + 1;
            while (e < W && code(e, y) === k && !solid(e, y - 1)) e++;
            belts.push({ x0: x * T, x1: e * T, y: y * T - 1, dir: k === TL.CONV_R ? 1 : -1, see });
          }
        }
      }
    // 液体: つながったかたまりごとに水面の高さを決め、段ごとの横1列にまとめる
    const depth = new Int16Array(W * H).fill(-1);
    for (let i = 0; i < W * H; i++) {
      if (lv.t[i] !== TL.LIQUID || lv.see[i] !== see || depth[i] >= 0) continue;
      const mass = [i];
      depth[i] = 0;
      for (let q = 0; q < mass.length; q++) {
        const j = mass[q];
        const x = j % W;
        for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W])
          if (n >= 0 && n < W * H && depth[n] < 0 && lv.t[n] === TL.LIQUID && lv.see[n] === see) {
            depth[n] = 0;
            mass.push(n);
          }
      }
      const y0 = Math.floor(Math.min(...mass.map((j) => Math.floor(j / W))));
      for (const j of mass) depth[j] = Math.floor(j / W) - y0;
    }
    const openAt = (x: number, y: number): boolean => code(x, y - 1) !== TL.LIQUID && !solid(x, y - 1);
    for (let y = 0; y < H + 6; y++)
      for (let x = 0; x < W; x++) {
        if (code(x, y) !== TL.LIQUID) continue;
        const open = openAt(x, y);
        let e = x + 1;
        while (e < W && code(e, y) === TL.LIQUID && openAt(e, y) === open) e++;
        pools.push({ x0: x === 0 ? -14 : x, x1: e === W ? W + 14 : e, y, d: open ? 0 : depth[Math.min(y, H - 1) * W + x] + Math.max(0, y - H + 1), open, see });
        x = e - 1;
      }
  }
  const [sr, sg, sb] = rgba(mix(theme.sky[1], theme.mid, 0.4));
  const day = sr * 0.3 + sg * 0.59 + sb * 0.11 > 128;
  const tags = new Map<number, HTMLCanvasElement>();
  const tagQ = Math.round(T * px) / T;
  const TP = 6; // 木札のまわりの余白
  const tagOf = (blue: boolean, on: boolean, mask: number): HTMLCanvasElement => {
    const key = mask | (blue ? 16 : 0) | (on ? 32 : 0);
    let cv = tags.get(key);
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = cv.height = Math.round((T + TP * 2) * tagQ);
      const c = cv.getContext('2d')!;
      c.scale(tagQ, tagQ);
      c.translate(TP, TP);
      tag(c, blue, on, mask, day);
      tags.set(key, cv);
    }
    return cv;
  };
  let beltR: Strip | null = null;
  let beltL: Strip | null = null;
  let sea: Sea | null = null;

  // ---- 区切り ----
  const make = (see: number, cx: number, cy: number): Chunk => {
    const k: Chunk = { cv: null, tint: null, x: 0, y: 0, w: 0, h: 0, job: null, used: tick };
    const code = codes[see];
    // 絵のある範囲だけの大きさにして、メモリを節約する
    let a0 = 99, b0 = 99, a1 = -99, b1 = -99;
    for (let y = cy * CH - 1; y <= (cy + 1) * CH; y++)
      for (let x = cx * CW - 1; x <= (cx + 1) * CW; x++) {
        const q = code(x, y);
        if (!q || q === TL.LIQUID || q === TL.FLIP_R || q === TL.FLIP_B) continue;
        a0 = Math.min(a0, x - cx * CW);
        a1 = Math.max(a1, x - cx * CW);
        b0 = Math.min(b0, y - cy * CH);
        b1 = Math.max(b1, y - cy * CH);
      }
    if (a1 < a0) return k;
    const S = T * px;
    k.x = Math.round((cx * CW + clamp(a0 - 1, 0, CW)) * S);
    k.y = Math.round((cy * CH + clamp(b0 - 1, 0, CH)) * S);
    k.w = Math.round((cx * CW + clamp(a1 + 2, 0, CW)) * S) - k.x;
    k.h = Math.round((cy * CH + clamp(b1 + 2, 0, CH)) * S) - k.y;
    if (k.w <= 0 || k.h <= 0) return k;
    const cv = document.createElement('canvas');
    cv.width = k.w;
    cv.height = k.h;
    k.cv = cv;
    k.job = work(cv, k, see, { x0: cx * CW - MARGIN, y0: cy * CH - MARGIN, x1: (cx + 1) * CW + MARGIN, y1: (cy + 1) * CH + MARGIN });
    return k;
  };
  function* work(cv: HTMLCanvasElement, k: Chunk, see: number, w: Win): Generator<undefined, void> {
    const c = cv.getContext('2d')!;
    c.setTransform(px, 0, 0, px, -k.x, -k.y);
    const b = bkOf(c, theme, P, w, codes[see], skin);
    yield;
    yield* paintAll(b, skin);
    if (!see) return;
    // 自分にだけ見えている物。持ち主の色の細い縁で、「相方には見えていない」と分かるようにする
    c.strokeStyle = see === 1 ? PAL.michiL : PAL.zureL;
    c.lineWidth = 1.6;
    c.setLineDash([9, 5]);
    c.stroke(b.all);
    c.setLineDash([]);
  }
  const finish = (k: Chunk): void => {
    while (k.job && !k.job.next().done);
    k.job = null;
  };
  const drop = (id: number, k: Chunk): void => {
    if (k.cv) k.cv.width = k.cv.height = 0;
    if (k.tint) k.tint.width = k.tint.height = 0;
    chunks.delete(id);
  };
  const idOf = (see: number, cx: number, cy: number): number => ((cy + 500) * 10000 + cx + 5000) * 3 + see;
  const tinted = (k: Chunk, see: number): HTMLCanvasElement => {
    if (k.tint) return k.tint;
    const cv = document.createElement('canvas');
    cv.width = k.w;
    cv.height = k.h;
    const c = cv.getContext('2d')!;
    c.drawImage(k.cv!, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = 0.42;
    c.fillStyle = see === 1 ? PAL.michi : PAL.zure;
    c.fillRect(0, 0, k.w, k.h);
    return (k.tint = cv);
  };

  /** その目で見えるか */
  const shown = (see: number, st: TerrainState): boolean => !see || !st.see || st.me < 0 || see - 1 === st.me;
  let lastX = 0;
  let lastY = 0;

  return {
    draw(c, x0, y0, x1, y1, st) {
      tick++;
      c.save();
      const o = device(c);
      const f = o.k / px;
      const cx0 = Math.floor(x0 / (CW * T));
      const cx1 = Math.floor(x1 / (CW * T));
      const cy0 = Math.floor(y0 / (CH * T));
      const cy1 = Math.floor(y1 / (CH * T));
      let busy = false;
      for (let see = 0; see <= (lv.hasSee ? 2 : 0); see++) {
        if (!shown(see, st)) continue;
        const both = see > 0 && st.see && st.me < 0;
        for (let cy = cy0; cy <= cy1; cy++)
          for (let cx = cx0; cx <= cx1; cx++) {
            const id = idOf(see, cx, cy);
            let k = chunks.get(id);
            if (!k) chunks.set(id, (k = make(see, cx, cy)));
            if (k.job) {
              finish(k);
              busy = true;
            }
            k.used = tick;
            if (!k.cv) continue;
            const X = Math.round(o.ox + k.x * f);
            const Y = Math.round(o.oy + k.y * f);
            if (both) c.globalAlpha = 0.72;
            c.drawImage(both ? tinted(k, see) : k.cv, X, Y, Math.round(o.ox + (k.x + k.w) * f) - X, Math.round(o.oy + (k.y + k.h) * f) - Y);
            c.globalAlpha = 1;
          }
      }
      // ベルト。立っている面だけが流れる
      const run = (st.time * 102) % 16;
      for (const b of belts) {
        if (b.x1 < x0 || b.x0 > x1 || b.y > y1 || b.y + T < y0 || !shown(b.see, st)) continue;
        beltR ??= beltStrip(px, 1);
        beltL ??= beltStrip(px, -1);
        lay(o, b.dir > 0 ? beltR : beltL, Math.max(b.x0, x0 - 16), Math.min(b.x1, x1 + 16), b.y, run * b.dir);
      }
      // 返る木札
      for (const q of flips) {
        const wx = q.x * T;
        const wy = q.y * T;
        if (wx > x1 || wx + T < x0 || wy > y1 || wy + T < y0 || !shown(q.see, st)) continue;
        const X = Math.round(o.ox + wx * o.k);
        const Y = Math.round(o.oy + wy * o.k);
        const sx = (Math.round(o.ox + (wx + T) * o.k) - X) / T;
        const sy = (Math.round(o.oy + (wy + T) * o.k) - Y) / T;
        const put = (on: boolean, s: number, a: number): void => {
          c.globalAlpha = a;
          const h = (T + TP * 2) * sy * s;
          c.drawImage(tagOf(q.blue, on, q.mask), X - TP * sx, Y + (T / 2) * sy - h / 2, (T + TP * 2) * sx, h);
        };
        const on = (st.flip === 1) === q.blue;
        if (st.warn && on) {
          // 予告: もうすぐ消える側が、かたかた震える
          const j = ((st.warn >> 1) + q.x * 3 + q.y) & 1 ? 1 : -1;
          c.drawImage(tagOf(q.blue, on, q.mask), X + (j * 2 - TP) * sx, Y + (j - TP) * sy, (T + TP * 2) * sx, (T + TP * 2) * sy);
          continue;
        }
        const t = st.flipT - ((q.x * 5 + q.y * 3) & 3) * 0.007;
        const veil = q.see && st.see && st.me < 0 ? 0.72 : 1;
        if (t > 0.3) {
          put(on, 1, on ? veil : (0.84 + Math.sin(st.time * 3) * 0.16) * veil);
          continue;
        }
        if (on) {
          if (t < 0.06) put(false, 1, 1);
          put(true, unfold(t), veil);
          // 止まる瞬間の光と、両端に散る線
          const u = clamp((t - 0.05) / 0.2, 0, 1);
          if (t > 0.05 && u < 1) {
            c.fillStyle = '#ffffff';
            c.globalAlpha = (1 - u) * 0.7;
            c.fillRect(X + sx, Y + sy, (T - 2) * sx, (T - 2) * sy);
            c.globalAlpha = 1 - u * 0.6;
            for (const s of [-1, 1]) {
              if (q.mask & (s < 0 ? 1 : 2)) continue;
              const ex = s < 0 ? X : X + T * sx;
              const a = (3 + u * 9) * sx * s;
              const l = 7 * (1 - u) * sx * s;
              for (const d of [-1, 0, 1]) c.fillRect(Math.min(ex + a, ex + a + l), Y + (15 + d * (9 + u * 5)) * sy, Math.abs(l), 1.8 * sy);
            }
          }
        } else {
          put(false, 1, clamp(t / 0.08, 0.2, 1) * veil);
          if (t < 0.06) put(true, Math.max(0.05, 1 - Math.max(0, t) / 0.06), veil);
        }
      }
      c.globalAlpha = 1;
      c.restore();

      // 進む先を、1フレームに少しずつ先に描いておく(急に描くと画面がひっかかるため)
      const vx = x0 - lastX;
      const vy = y0 - lastY;
      lastX = x0;
      lastY = y0;
      if (!busy) {
        const nx = vx < -0.2 ? cx0 - 1 : cx1 + 1;
        const ny = vy > 0.2 ? cy1 + 1 : cy0 - 1;
        const end = performance.now() + 2.5;
        ahead: for (let see = 0; see <= (lv.hasSee ? 2 : 0); see++) {
          if (!shown(see, st)) continue;
          for (let i = 0; i <= cy1 - cy0 + cx1 - cx0 + 1; i++) {
            const side = i <= cy1 - cy0;
            const cx = side ? nx : cx0 + i - (cy1 - cy0 + 1);
            const cy = side ? cy0 + i : ny;
            if (cx < 0 || cy < 0 || cx * CW >= W || cy * CH >= H) continue;
            const id = idOf(see, cx, cy);
            let k = chunks.get(id);
            if (!k) chunks.set(id, (k = make(see, cx, cy)));
            k.used = tick;
            while (k.job) {
              if (k.job.next().done) k.job = null;
              if (performance.now() > end) break ahead;
            }
          }
        }
      }
      // しばらく見えていない区切りは捨てる
      if (tick % 60 === 0) for (const [id, k] of chunks) if (tick - k.used > 480) drop(id, k);
    },
    drawFront(c, x0, y0, x1, y1, st) {
      if (!pools.length) return;
      let o: Dev | null = null;
      const t = st.time;
      for (const p of pools) {
        const a = Math.max(p.x0 * T, x0 - 24);
        const z = Math.min(p.x1 * T, x1 + 24);
        const Y = p.y * T;
        if (a >= z || Y - GLOW_H > y1 || Y + T < y0 || !shown(p.see, st)) continue;
        if (!o) {
          c.save();
          o = device(c);
          sea ??= seaOf(theme, px);
        }
        c.globalAlpha = p.see && st.see && st.me < 0 ? 0.72 : 1;
        if (!p.open) {
          const d = Math.min(p.d, 4);
          lay(o, sea!.deep[d], a, z, Y, Math.sin(t * 0.5 + p.y) * 5 + (p.y & 1 ? 40 : 0));
          continue;
        }
        if (sea!.glow) {
          const X = Math.round(o.ox + a * o.k);
          const Z = Math.round(o.ox + z * o.k);
          const h = GLOW_H * (1 + Math.sin(t * 2.1) * 0.06) * o.k;
          const w = GLOW_W * o.k;
          const y = Math.round(o.oy + (Y + 9) * o.k) - h;
          c.drawImage(sea!.glow, 0, 0, GLOW_W, GLOW_H, X - w, y, w, h);
          c.drawImage(sea!.glow, GLOW_W, 0, 1, GLOW_H, X, y, Z - X, h);
          c.drawImage(sea!.glow, GLOW_W + 1, 0, GLOW_W, GLOW_H, Z, y, w, h);
        }
        const last = sea!.waves.length - 1;
        sea!.waves.forEach((w, i) => {
          for (const front of [false, true]) {
            if (i === last) {
              c.save();
              c.translate(o!.ox, o!.oy);
              c.scale(o!.k, o!.k);
              alive(c, theme, p, a, z, t, front);
              c.restore();
            }
            if (!front) lay(o!, w.s, a, z, Y + w.y + Math.sin(t * (1.5 + i * 0.4) + i * 2) * w.bob, t * w.v, Y + T);
          }
        });
      }
      if (o) c.restore();
    },
    dispose() {
      for (const [id, k] of chunks) drop(id, k);
      for (const cv of tags.values()) cv.width = cv.height = 0;
      tags.clear();
      for (const s of [beltR, beltL, ...(sea ? [...sea.waves.map((w) => w.s), ...sea.deep] : [])]) if (s) s.cv.width = s.cv.height = 0;
      beltR = beltL = sea = null;
    },
  };
}
