// 灯籠・ゴール・具と、足場になる物の絵。
import { TL, isSolidCode, tileAt } from '../../plat/level.ts';
import type { EntDef } from '../../plat/level.ts';
import type { Ent } from '../../plat/state.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../ink.ts';
import { drawOnigiri } from '../musubi.ts';
import { text } from '../ui.ts';
import {
  FIRE, TAU, abs, circle, clamp, cos, face, fitting, flame, flat, glowAt, grain, inner, lerp, outBack, plank, poly, put, putA, putAt, riders, rope, rr, sagPts,
  shide, sin, slab, smooth, spr, stud, tassel, twinkle, wire,
} from './kit.ts';
import type { C2D, PropCtx, PropDraw, Spr } from './kit.ts';
import { drawPlate, sigHave, sigOn, sigTint } from './signal.ts';

/** 触ってよい小物に付ける、細い紙のふち。太いふちは主役だけの物にしておく */
export const RIM = { edge: 2.6, edgeCol: PAL.paperL, shadow: 0.3 } as const;

// ======== 灯籠 ========

export interface StoneTint {
  b: string;
  d: string;
  l: string;
}
const STONE: StoneTint = { b: '#a39cae', d: '#6f6881', l: '#d9d4e0' };
const STONE_LIT: StoneTint = { b: '#d3b5a0', d: '#94707a', l: '#fff0c8' };
/** 石灯籠の胴。足元の中央が原点。win は火袋の窓を描く関数 */
export function stoneLantern(t: StoneTint, win: () => void, moss = ''): void {
  const { b, d, l } = t;
  slab(-19, -6, 38, 6.5, 1.6, b, d, l, 2, 1);
  slab(-14.5, -11, 29, 6, 1.6, b, d, l, 1.8, 0.9);
  face(new Path2D('M-7,-10.5 C-5.2,-17 -5,-26 -6,-34 L6,-34 C5,-26 5.2,-17 7,-10.5Z'), b, d, l, 2.6, 1);
  slab(-7.6, -24.6, 15.2, 4.4, 1.8, b, d, l, 1.4, 0.8);
  face(new Path2D('M-16.5,-39.5 L16.5,-39.5 C16,-35 11,-32.6 7,-32.6 L-7,-32.6 C-11,-32.6 -16,-35 -16.5,-39.5Z'), b, d, l, 2, 0.9);
  inner(poly(-9, -33.6, -6.4, -38, -3.8, -33.6), fade(d, 0.6));
  inner(poly(-2.6, -33.6, 0, -38, 2.6, -33.6), fade(d, 0.6));
  inner(poly(3.8, -33.6, 6.4, -38, 9, -33.6), fade(d, 0.6));
  slab(-14, -56, 28, 17, 1.4, b, d, l, 2, 1);
  win();
  // 笠。軒の端が巻き上がる
  face(new Path2D('M-26,-61 C-22,-57.6 -14,-58.6 -6,-69 L6,-69 C14,-58.6 22,-57.6 26,-61 C27,-56.4 23.6,-53 18.6,-53 L-18.6,-53 C-23.6,-53 -27,-56.4 -26,-61Z'), b, d, l, 2.6, 1.2);
  inner(new Path2D('M-1,-68 C-3,-61 -5,-57 -8,-54.4 L-6.4,-54.4 C-3.6,-57 -1.6,-61 0,-68Z M1,-68 C4,-61 7,-57 11,-54.4 L12.6,-54.4 C8.6,-57 5,-61 2.2,-68Z'), fade(d, 0.55));
  if (moss) {
    inner(new Path2D('M-25,-59.6 C-20,-57.6 -15,-58.4 -10,-63.4 C-9,-60 -13,-55.6 -17,-56.6 C-19,-54.6 -23,-55.8 -25,-59.6Z'), moss);
    inner(new Path2D('M-19,-6 L-8,-6 C-9,-3.4 -12,-4.4 -13,-2.6 C-15,-1.4 -18,-2 -19,-3Z M9,-11 L14.5,-11 L14.5,-8.4 C12.6,-8 10,-9 9,-11Z'), moss);
  }
  slab(-6.4, -71.4, 12.8, 3.4, 1.4, b, d, l, 1.2, 0.7);
  face(new Path2D('M0,-82 C2,-78.6 5.4,-77 5.4,-73.6 C5.4,-71 3,-69.8 0,-69.8 C-3,-69.8 -5.4,-71 -5.4,-73.6 C-5.4,-77 -2,-78.6 0,-82Z'), b, d, l, 1.8, 0.9);
}
const WHO = [
  { c: PAL.michi, d: PAL.michiD, x: PAL.michiX, l: '#ffb58c', glow: '#ff7a45' },
  { c: PAL.zure, d: PAL.zureD, x: PAL.zureX, l: '#9ff0d8', glow: '#35d3bf' },
] as const;
/** 火袋の窓。左がミチ、右がヅレ。消えていても、どちらの窓か枠の色で分かる */
function windows(lit: number): void {
  for (const i of [0, 1] as const) {
    const w = WHO[i];
    const on = lit & (1 << i);
    const x = i ? 1.3 : -12.1;
    inner(rr(x - 0.9, -54.7, 12.6, 14.6, 2.6), on ? w.c : w.d);
    inner(rr(x + 0.4, -53.4, 10, 12, 1.8), on ? w.l : w.x);
    if (on) inner(circle(x + 5.4, -46.4, 4.6, 5.2), PAL.paperL);
    else {
      inner(poly(x + 0.4, -47.4, x + 10.4, -47.4, x + 10.4, -46.6, x + 0.4, -46.6), fade(w.d, 0.9));
      inner(poly(x + 5, -53.4, x + 5.8, -53.4, x + 5.8, -41.4, x + 5, -41.4), fade(w.d, 0.9));
    }
  }
}
export const lantern: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + 12;
  const y = e.y + 48;
  const t = k.time;
  const both = e.lit === 3;
  if (both) {
    // 2人そろった灯り。ゆっくり息をする
    const b = 1 + 0.035 * sin(t * 2.1 + e.id);
    glowAt(c, '#ffc261', x, y - 47, 118 * b, 0.95, t * 0.05);
    glowAt(c, '#fff0b4', x, y - 47, 52 * b, 0.9, -t * 0.08);
    putA(c, spr('lan-pool', -64, -12, 64, 12, () => {
      inner(circle(0, 0, 62, 8), fade('#ffd98a', 0.26));
      inner(circle(0, 0, 40, 5), fade('#ffeab0', 0.34));
    }), x, y, 1);
  } else
    for (const i of [0, 1] as const) if (e.lit & (1 << i)) glowAt(c, WHO[i].glow, x + (i ? 6.6 : -6.6), y - 47, 36 + sin(t * 3) * 1.5, 0.95);
  put(c, spr('lan' + e.lit, -32, -88, 34, 6, () => stoneLantern(both ? STONE_LIT : STONE, () => windows(e.lit), both ? '#b7b268' : '#7f9b72'), RIM), x, y);
  // 炎。窓の中に収まる大きさで揺れる
  if (e.lit & 1) flame(c, x - 6.7, y - 41.8, 10.4, t, FIRE.michi, e.id);
  if (e.lit & 2) flame(c, x + 6.7, y - 41.8, 10.4, t + 3, FIRE.zure, e.id);
  if (both)
    // 立ちのぼる光の紙片
    for (let i = 0; i < 5; i++) {
      const q = (t * 0.28 + hash(i, e.id)) % 1;
      const px = x + (hash(i, 7) - 0.5) * 58 + sin(t * 1.3 + i * 2) * 5;
      c.globalAlpha = sin(q * Math.PI) * 0.9;
      twinkle(c, px, y - 40 - q * 62, 3.4 - q * 1.6, '#fff3c4');
    }
  c.globalAlpha = 1;
};

// ======== 鳥居 ========

export interface ToriiLook {
  /** 柱の中心までの幅、全体の高さ、柱の太さ */
  half: number;
  h: number;
  pw: number;
  base: string;
  dark: string;
  light: string;
  /** 笠木の上に重ねる屋根の色 */
  cap: string;
  capD: string;
  capL: string;
  /** 根もとの色 */
  foot?: string;
  footD?: string;
  footL?: string;
  /** 反りの強さ。0 でまっすぐ */
  up?: number;
  /** 柱の模様を描く(柱1本ごとに呼ばれる。中央の x、下端と上端の y) */
  pillar?: (x: number, y0: number, y1: number, s: 1 | -1) => void;
  noPlaque?: boolean;
}
/** 鳥居。足元の中央が原点 */
export function torii(o: ToriiLook): void {
  const { half: a, h, pw, base, dark, light } = o;
  const up = o.up ?? pw * 0.55;
  const t = pw * 0.82; // 島木の厚み
  const top = -h + up + t * 0.9;
  const lean = a * 0.05;
  const ny = -h * 0.66;
  // 柱
  for (const s of [-1, 1] as const) {
    face(poly(s * (a + pw / 2), 0, s * (a - pw / 2), 0, s * (a - pw * 0.44 - lean), top, s * (a + pw * 0.44 - lean), top), base, dark, light, pw * 0.26, pw * 0.13);
    if (pen.edge === 0) o.pillar?.(s * (a - lean * 0.5), -pw * 1.3, top, s);
    const f = o.foot ?? '#3d3044';
    slab(s * a - pw * 0.72, -pw * 1.3, pw * 1.44, pw * 1.3, pw * 0.16, f, o.footD ?? '#241a2c', o.footL ?? '#6a5a72', pw * 0.2, pw * 0.09);
  }
  // 貫
  const nw = a + pw * 1.55;
  slab(-nw, ny, nw * 2, pw * 0.74, pw * 0.1, base, dark, light, pw * 0.22, pw * 0.1);
  for (const s of [-1, 1]) inner(poly(s * (a + pw * 0.42 - lean), ny, s * (a + pw * 1.05), ny, s * (a + pw * 0.42 - lean), ny - pw * 0.42), dark);
  // 額束
  if (!o.noPlaque) slab(-pw * 0.4, top, pw * 0.8, ny - top, 1, base, dark, light, pw * 0.2, pw * 0.1);
  // 島木と笠木。両端へ反り上がる
  const W = a + pw * 2.15;
  const beam = (w: number, y: number, th: number, cut: number): Path2D => {
    const p = new Path2D();
    p.moveTo(-w, y - up);
    p.quadraticCurveTo(-w * 0.45, y + up * 0.16, 0, y + up * 0.16);
    p.quadraticCurveTo(w * 0.45, y + up * 0.16, w, y - up);
    p.lineTo(w - cut, y - up + th);
    p.quadraticCurveTo(w * 0.45, y + up * 0.16 + th, 0, y + up * 0.16 + th);
    p.quadraticCurveTo(-w * 0.45, y + up * 0.16 + th, -w + cut, y - up + th);
    p.closePath();
    return p;
  };
  face(beam(W - pw * 0.4, -h + up + t * 0.62, t, pw * 0.3), base, dark, light, pw * 0.2, pw * 0.1);
  face(beam(W, -h + up, t * 0.8, pw * 0.16), o.cap, o.capD, o.capL, pw * 0.16, pw * 0.12);
}
/** 額。字を入れる札 */
export function plaque(x: number, y: number, w: number, h: number, s: string, o: { base?: string; frame?: string; frameD?: string; frameL?: string; ink?: string; size?: number } = {}): void {
  slab(x - w / 2, y - h / 2, w, h, w * 0.12, o.frame ?? PAL.gold, o.frameD ?? PAL.goldD, o.frameL ?? PAL.goldL, w * 0.07, w * 0.045);
  if (pen.edge > 0) return;
  const m = w * 0.12;
  slab(x - w / 2 + m, y - h / 2 + m, w - m * 2, h - m * 2, w * 0.05, o.base ?? '#33253a', mix(o.base ?? '#33253a', PAL.nightX, 0.5), '', w * 0.05, 0.6);
  text(pen.c, s, x, y, { size: o.size ?? w * 0.72, font: 'head', align: 'center', base: 'middle', color: o.ink ?? PAL.goldL });
}

const TORII_RED: Pick<ToriiLook, 'base' | 'dark' | 'light' | 'cap' | 'capD' | 'capL'> = { base: '#c2402f', dark: '#852536', light: '#f0805a', cap: '#3f2f45', capD: '#271b2e', capL: '#77627c' };
/** 太い注連縄。両端が細く、真ん中が太い */
export function shimenawa(x0: number, x1: number, y: number, sag: number, w: number, tassels = 3): void {
  rope(sagPts(x0, y, x1, y, sag, 26), (t) => w * (0.42 + 0.58 * sin(clamp(t, 0, 1) * Math.PI)));
  for (let i = 0; i < tassels; i++) {
    const t = (i + 0.5) / tassels;
    tassel(lerp(x0, x1, t), y + sag * 4 * t * (1 - t) + w * 0.24, w * 0.86, w * 1.5, i);
  }
}
const shideSpr = (glow: -1 | 0 | 1): Spr =>
  spr('shide' + glow, -9, -3, 9, 29, () => (glow < 0 ? shide() : shide(glow ? '#c9fff0' : '#ffe3cf', glow ? PAL.zureL : PAL.michiL)), { edge: glow < 0 ? 0 : 1.6, edgeCol: glow > 0 ? PAL.zure : PAL.michi, shadow: 0.25 });

export const goal: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + 48;
  const y = e.y + 96;
  const t = k.time;
  const done = k.s.clearT > 0 || k.s.over ? 1 : 0;
  const both = e.in === 3 || done;
  if (both) {
    glowAt(c, '#ffd27a', x, y - 52, 128 + sin(t * 6) * 4, 1, t * 0.2);
    glowAt(c, '#fff3c0', x, y - 52, 70, 0.9, -t * 0.3);
  } else for (const i of [0, 1] as const) if (e.in & (1 << i)) glowAt(c, WHO[i].glow, x + (i ? 24 : -24), y - 44, 44, 0.8, t * 0.2);
  if (e.sky) {
    // 天地の舞台。床からと天井からの鳥居が、真ん中の縄でつながる
    for (const s of [1, -1] as const) {
      const g = spr('goal-sky' + s, -76, -66, 76, 6, () => {
        torii({ half: 34, h: 45, pw: 7.6, ...TORII_RED, up: 4, noPlaque: true });
      }, { ...RIM, fy: s < 0 });
      if (s > 0) put(c, g, x, y);
      else putAt(c, g, x, y - 96, 0, 1, -1);
    }
    put(c, spr('goal-sky-rope', -46, -12, 46, 14, () => shimenawa(-40, 40, -1, 1.4, 11, 0), RIM), x, y - 48);
  } else {
    put(c, spr('goal', -80, -128, 80, 6, () => {
      torii({ half: 38, h: 112, pw: 11, ...TORII_RED, up: 7 });
      plaque(0, -86.5, 23, 27, '結', { ink: '#ffe08a' });
    }, { ...RIM, text: true }), x, y);
    put(c, spr('goal-rope', -46, -16, 46, 38, () => shimenawa(-37, 37, -2, 3.4, 13, 0), RIM), x, y - 66);
  }
  // 紙垂。入っている人の側が、その人の色に光る
  const ry = e.sky ? y - 46 : y - 58;
  for (let i = 0; i < 4; i++) {
    const w = i < 2 ? 0 : 1;
    const on = both || e.in & (1 << w);
    const u = -28 + i * 18.7;
    const sway = sin(t * 1.7 + i * 0.9) * 0.07 + (on ? sin(t * 9 + i) * 0.06 : 0);
    const h = 3.2 * (1 - (u / 40) * (u / 40));
    putAt(c, shideSpr(on ? (w as 0 | 1) : -1), x + u, ry + h, sway, on ? 1.06 : 0.95);
  }
};

// ======== 具 ========

export const gu: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + 12;
  const t = k.time + e.id * 0.7;
  const y = e.y + 12 + sin(t * 2.6) * 2.4;
  const g = spr('gu-ray', -30, -30, 30, 30, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r = i % 2 ? 22 : 28;
      inner(poly(cos(a - 0.17) * 9, sin(a - 0.17) * 9, cos(a - 0.1) * r, sin(a - 0.1) * r, cos(a + 0.1) * r, sin(a + 0.1) * r, cos(a + 0.17) * 9, sin(a + 0.17) * 9), fade('#ffe08a', 0.38));
    }
  });
  putAt(c, g, x, y, t * 0.45);
  glowAt(c, '#fff0b8', x, y, 24, 0.85);
  putAt(c, spr('gu' + e.n, -20, -20, 20, 20, (q) => drawOnigiri(q, 0, 0, 14.5, e.n), { shadow: 0.3 }), x, y, sin(t * 1.9) * 0.08);
  for (let i = 0; i < 3; i++) {
    const a = t * 1.1 + (i / 3) * TAU;
    twinkle(c, x + cos(a) * 21, y + sin(a) * 17, 1.4 + 2 * abs(sin(t * 2.3 + i * 1.7)), '#fffbe6');
  }
};

// ======== ばね(太鼓) ========
// 皮を張った小太鼓。どの向きでも「この面に触れると跳ね返る」と読める

const DRUM = { b: '#ec9a2b', d: '#a75a1b', l: '#ffd070' };
const drumRot: Record<string, number> = { U: 0, R: Math.PI / 2, D: Math.PI, L: -Math.PI / 2 };
function drumParts(dir: string, lv: number): [Spr, Spr] {
  const o = { ...RIM, rot: drumRot[dir] };
  const base = spr('drum-base' + dir, -20, -20, 20, 20, () => {
    slab(-15, -3.6, 30, 3.8, 1, '#7a4a35', '#4a2a28', '#b57c55', 1.2, 0.7);
  }, o);
  const top = spr(`drum${dir}${lv}`, -22, -22, 22, 22, () => {
    // 胴
    face(new Path2D('M-12.4,-1.4 L12.4,-1.4 C14.6,-4 14.6,-8 13.4,-10.6 L-13.4,-10.6 C-14.6,-8 -14.6,-4 -12.4,-1.4Z'), DRUM.b, DRUM.d, DRUM.l, 2.2, 1);
    // 跳ね返す強さは、山形の数で見せる
    for (let i = 0; i < lv; i++) {
      const x = (i - (lv - 1) / 2) * 6.6;
      inner(poly(x - 2.9, -3, x, -6.8, x + 2.9, -3, x + 2.9, -5, x, -8.8, x - 2.9, -5), '#6a2f1c');
    }
    // 皮
    face(new Path2D('M-14,-9.6 C-14,-13.2 -8,-14.6 0,-14.6 C8,-14.6 14,-13.2 14,-9.6 Z'), '#fff3d6', '#dcbf92', '#ffffff', 1.4, 0.9);
    for (let i = 0; i < 7; i++) stud(-11.7 + i * 3.9, -9.7, 1.25, '#7a3a22', '#4c2018', '#d58a55');
  }, o);
  return [base, top];
}
export const spring: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const dir: string = d.dir ?? 'U';
  const pow = d.pow ?? 14.5;
  const lv = pow <= 12.6 ? 1 : pow <= 15.6 ? 2 : 3;
  const [base, top] = drumParts(dir, lv);
  // 根もとの中央
  const x = dir === 'L' ? e.x + e.w : dir === 'R' ? e.x : e.x + e.w / 2;
  const y = dir === 'U' ? e.y + e.h : dir === 'D' ? e.y : e.y + e.h / 2;
  const vx = dir === 'L' ? -1 : dir === 'R' ? 1 : 0;
  const vy = dir === 'U' ? -1 : dir === 'D' ? 1 : 0;
  const p = 1 - (e.t0 ?? 0) / 14;
  const ext = e.t0 > 0 ? 17 * Math.exp(-p * 2.6) * (0.5 + 0.5 * cos(p * 13)) : 0;
  put(c, base, x, y);
  if (ext > 1) {
    // 伸びたばね
    const n = 6;
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col] of [[4.4, '#4a2a28'], [2, '#e9d5b8']] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = 3 + (ext * i) / n;
        const b = i % 2 ? 8.5 : -8.5;
        c.lineTo(x + vx * a - vy * b, y + vy * a + vx * b);
      }
      c.stroke();
    }
  }
  const sq = e.t0 > 0 ? 1 + 0.14 * Math.exp(-p * 4) : 1;
  if (sq > 1.005) putAt(c, top, x + vx * ext, y + vy * ext, 0, vx ? 1 / sq : sq, vx ? sq : 1 / sq);
  else put(c, top, x, y);
  if (e.t0 > 9) {
    // 打った音の輪
    const q = (14 - e.t0) / 5;
    c.strokeStyle = fade('#fff3c4', 0.9 * (1 - q));
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(x + vx * (ext + 13), y + vy * (ext + 13), vx ? 5 + q * 4 : 15 + q * 16, vx ? 15 + q * 16 : 5 + q * 4, 0, 0, TAU);
    c.stroke();
  }
};

// ======== 崩れる床(せんべい) ========

const SEN = { b: '#df9a4e', d: '#a35f2c', l: '#ffd592' };
function senbei(v: number, H: number, crack: number): Spr {
  return spr(`sen${v}/${H}/${crack}`, -19, -3, 19, H + 5, () => {
    // 手で焼いた、ふちのゆるい四角
    const p = new Path2D();
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU + 0.05;
      const q = 1 / Math.max(abs(cos(a)), abs(sin(a)));
      const s = Math.min(q, 1.28) * (1 - 0.035 * hash(i % n, v));
      const px = clamp(cos(a) * s * 15.9, -15.6, 15.6);
      const py = H / 2 + clamp(sin(a) * s * (H / 2) * 1.02, -H / 2, H / 2);
      if (i) p.lineTo(px, py);
      else p.moveTo(px, py);
    }
    p.closePath();
    face(p, SEN.b, SEN.d, SEN.l, 2.4, 1.3);
    if (pen.edge > 0) return;
    const c = pen.c;
    c.save();
    c.clip(p);
    // 焼きむら
    for (let i = 0; i < 7; i++) {
      const x = -13 + hash(i, v + 3) * 26;
      const y = 2 + hash(i, v + 4) * (H - 4);
      inner(circle(x, y, 1.6 + hash(i, v + 5) * 2.4, 1.1 + hash(i, v + 6) * 1.2), i % 2 ? fade('#b96a2c', 0.45) : fade('#ffe2a6', 0.6));
    }
    // 海苔の帯
    slab(-5.2 + (v - 1) * 0.7, -1, 10.6, H + 2, 0.6, PAL.nori, PAL.noriX, '#4c6657', 1.6, 0.8);
    // もとからある細いひび。壊れやすい印
    const col = '#6b3417';
    wire([15.6, H * 0.2, 10.4, H * 0.34, 11.6, H * 0.56, 7, H * 0.72], col, 1.1);
    if (crack > 0) {
      wire([-15.6, H * 0.3, -11, H * 0.46, -12, H * 0.7, -8.6, H], col, 1.7);
      wire([-11, H * 0.46, -7.4, H * 0.2, -8.4, 0], col, 1.3);
    }
    if (crack > 1) {
      wire([-7.4, H * 0.2, -2, H * 0.5, 2.4, H * 0.3, 7, H * 0.72, 5.6, H], '#e9b06a', 1.7);
      wire([10.4, H * 0.34, 7, 0], col, 1.6);
      wire([2.4, H * 0.3, 3.6, 0], '#e9b06a', 1.3);
      inner(poly(-15.6, H * 0.3, -11, H * 0.46, -15.9, H * 0.62), '#4c2212');
    }
    c.restore();
  }, RIM);
}
export const crumble: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const n = Math.max(1, Math.round(e.w / 32));
  const H = e.h;
  if (e.st === 2) {
    if (d.back === 0) return;
    // 戻ってくる場所。点線の枠が、戻る直前に濃くなる
    const near = clamp(1 - e.tm / 36, 0, 1);
    c.lineWidth = 1.6;
    c.setLineDash([4, 4.5]);
    c.strokeStyle = fade('#fff0cf', 0.42 + 0.4 * near);
    for (let i = 0; i < n; i++) {
      const p = rr(e.x + i * 32 + 1.4, e.y + 1, 29.2, H - 2, 5);
      c.fillStyle = fade('#3a2030', 0.12);
      c.fill(p);
      c.stroke(p);
      if (near > 0) {
        const g = c.globalAlpha;
        c.globalAlpha = 0.65 * near;
        putAt(c, senbei(1 + ((i + e.id) % 3), H, 0), e.x + i * 32 + 16, e.y + (H / 2) * (1 - near), 0, near);
        c.globalAlpha = g;
      }
    }
    c.setLineDash([]);
    return;
  }
  const delay = d.delay ?? 26;
  const p = e.st === 1 ? 1 - e.tm / delay : 0;
  const lv = p > 0.45 ? 2 : p > 0 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const s = e.st === 1 ? 0.5 + p * 1.1 : 0;
    const ox = s * sin(k.time * 71 + i * 2.1);
    const oy = s * 0.6 * abs(sin(k.time * 57 + i * 1.3));
    put(c, senbei(1 + ((i + e.id) % 3), H, lv), e.x + i * 32 + 16 + ox, e.y + oy);
  }
  if (e.st === 1)
    // 落ちていくかけら
    for (let i = 0; i < n * 3; i++) {
      const q = (k.time * 2.6 + hash(i, e.id)) % 1;
      c.fillStyle = i % 2 ? SEN.d : SEN.l;
      c.globalAlpha = 1 - q;
      c.fillRect(e.x + hash(i, 3) * e.w - 1.2, e.y + H + q * q * 26, 2.6, 2.2);
      c.globalAlpha = 1;
    }
};

// ======== 壊せる壁(ひびの入った土壁) ========

export const brk: PropDraw = (c, e, d, _k, layer) => {
  if (layer !== 'mid') return;
  const hp0 = d.hp ?? 1;
  const hurt = clamp(hp0 - e.hp, 0, 3);
  const strap = clamp(e.hp - 1, 0, 3);
  const { w, h } = e;
  put(c, spr(`brk${w}/${h}/${hurt}/${strap}/${e.id % 3}`, -4, -4, w + 5, h + 6, (q) => {
    const sd = e.id % 3;
    // 角が欠けた輪郭
    const p = new Path2D();
    const cut = (i: number): number => 2 + hash(i, sd) * 4.5;
    const [a, b, g, f] = [cut(1), cut(2), cut(3), cut(4)];
    p.moveTo(a, 0.4);
    p.lineTo(w - b, 0.4);
    p.lineTo(w - 0.6, b * 0.8);
    p.lineTo(w - 0.6, h * 0.44);
    p.lineTo(w - 2.6, h * 0.5);
    p.lineTo(w - 0.6, h * 0.57);
    p.lineTo(w - 0.6, h - g);
    p.lineTo(w - g * 1.2, h);
    p.lineTo(f, h);
    p.lineTo(0.6, h - f * 0.8);
    p.lineTo(0.6, h * 0.36);
    p.lineTo(2.4, h * 0.3);
    p.lineTo(0.6, h * 0.24);
    p.lineTo(0.6, a * 0.9);
    p.closePath();
    face(p, '#d8a878', '#9c6844', '#f6d3a4', 3, 1.6);
    if (pen.edge > 0) return;
    q.save();
    q.clip(p);
    // 漆喰にまざったわら
    for (let i = 0; i < (w * h) / 110; i++) {
      const x = hash(i, sd + 11) * w;
      const y = hash(i, sd + 12) * h;
      const r = hash(i, sd + 13) * 3.1;
      wire([x, y, x + cos(r) * 4.4, y + sin(r) * 4.4], i % 3 ? fade('#a87347', 0.7) : fade('#fbe3b8', 0.9), 0.9);
    }
    // はがれて竹の下地が見えている所
    const holes: [number, number, number][] = [[w * (0.3 + 0.1 * sd), h * 0.62, Math.min(w, h) * 0.27]];
    if (w > 40 || h > 40) holes.push([w * 0.72, h * 0.24, Math.min(w, h) * 0.17]);
    if (hurt) holes.push([w * 0.55, h * 0.5, Math.min(w, h) * 0.24]);
    for (const [hx, hy, r] of holes) {
      const o = new Path2D();
      const m = 9;
      for (let i = 0; i < m; i++) {
        const t = (i / m) * TAU;
        const s = r * (0.74 + hash(i, sd + 31) * 0.5);
        if (i) o.lineTo(hx + cos(t) * s, hy + sin(t) * s);
        else o.moveTo(hx + cos(t) * s, hy + sin(t) * s);
      }
      o.closePath();
      inner(o, '#4f2f2a');
      q.save();
      q.clip(o);
      for (let j = -4; j < 5; j++) wire([hx + j * 6.4, hy - r * 1.4, hx + j * 6.4, hy + r * 1.4], '#a98243', 2.4);
      for (let j = -4; j < 5; j++) wire([hx - r * 1.4, hy + j * 6 + 1, hx + r * 1.4, hy + j * 6 + 1], '#d8b768', 2.4);
      q.translate(1.3, 1.9);
      const inv = new Path2D();
      inv.rect(-400, -400, 1200, 1200);
      inv.addPath(o);
      q.fillStyle = 'rgba(52,24,24,.55)';
      q.fill(inv, 'evenodd');
      q.restore();
    }
    // 大きなひび。真ん中から割れると分かる形
    const cx = w * 0.56;
    const cy = h * 0.4;
    const ck = (x: number, y: number, t: number): void => {
      const mx = lerp(cx, x, 0.5) + (hash(x | 0, sd) - 0.5) * 7;
      const my = lerp(cy, y, 0.5) + (hash(y | 0, sd) - 0.5) * 7;
      wire([cx + 0.7, cy + 0.9, mx + 0.7, my + 0.9, x + 0.7, y + 0.9], '#fbe0b6', t);
      wire([cx, cy, mx, my, x, y], '#5b2f22', t);
    };
    ck(w * 0.16, 0, 1.8);
    ck(w, h * 0.12, 1.6);
    ck(w * 0.96, h, 2);
    ck(w * 0.5, h, 1.6);
    ck(0, h * 0.42, 1.8);
    if (hurt) {
      ck(w * 0.7, 0, 2.4);
      ck(w, h * 0.62, 2.4);
      ck(0, h * 0.94, 2.4);
    }
    q.restore();
    // 頑丈な物には、耐える回数だけ鉄の帯
    for (let i = 0; i < strap; i++) {
      const y = (h * (i + 1)) / (strap + 1) - 4;
      slab(-0.6, y, w + 1.2, 8, 1, '#5d6072', '#383a4a', '#a0a4b8', 1.8, 0.9);
      for (let x = 7; x < w; x += 18) stud(x, y + 4, 1.8, '#c4c8d8', '#7c8094', '#ffffff');
    }
  }, RIM), e.x, e.y);
};

// ======== 動く床 ========

interface PathInfo {
  pts: [number, number][];
  total: number;
}
/** 道の折れ点(px)。盤面の計算が d.$path に置いたものを読む */
export const pathPts = (d: EntDef): PathInfo | undefined => (d.path ? d.$path : undefined);

/** 動く物のレール。両端に止め、折れ目に鋲。evil なら怨の色 */
export function rail(c: C2D, d: EntDef, ox: number, oy: number, o: { evil?: boolean; ends?: boolean } = {}): void {
  const p = pathPts(d);
  if (!p || !p.total) return;
  c.lineCap = c.lineJoin = 'round';
  const line = (w: number, col: string, dx = 0, dy = 0): void => {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    for (const [x, y] of p.pts) c.lineTo(ox + x + dx, oy + y + dy);
    c.stroke();
  };
  if (o.evil) {
    line(6.5, 'rgba(24,8,30,.55)');
    c.setLineDash([2, 9]);
    line(3, '#c22a70');
    c.setLineDash([]);
  } else {
    line(8.5, 'rgba(38,22,44,.42)', 0.6, 1);
    line(5, '#7b5b52');
    line(1.8, '#d9b583', -0.4, -0.8);
  }
  const s = spr('rail-end' + (o.evil ? 1 : 0), -9, -9, 9, 9, () => {
    if (o.evil) {
      face(circle(0, 0, 5.4), '#391a49', '#22102e', '#643072', 1.4, 0.8);
      inner(circle(0, 0, 2), '#e2256f');
    } else {
      face(circle(0, 0, 6.2), '#8a6656', '#553a3c', '#cfa67e', 1.6, 0.9);
      stud(0, 0, 2.6);
    }
  }, { shadow: 0.25 });
  const pts = d.mode === 'cycle' ? p.pts.slice(1) : p.pts;
  for (const [x, y] of pts) put(c, s, ox + x, oy + y);
}

/** 乗る人数の印。そろった分だけ明るい */
function seats(c: C2D, x: number, y: number, need: number, have: number): void {
  const w = 13 * need + 7;
  put(c, spr('seats' + need, -w / 2 - 3, -11, w / 2 + 3, 12, () => slab(-w / 2, -8, w, 17, 5, '#4a3550', '#2c1e34', '#7c6484', 1.8, 0.9), { edge: 2, edgeCol: PAL.paperL, shadow: 0.25 }), x, y);
  for (let i = 0; i < need; i++)
    put(c, spr('seat' + (i < have ? 1 : 0), -7, -8, 7, 8, () => {
      const col = i < have ? '#ffe08a' : '#8a7494';
      inner(circle(0, -2.8, 3.1), col);
      inner(new Path2D('M-4.8,5.4 C-4.8,1.4 -2.4,0.8 0,0.8 C2.4,0.8 4.8,1.4 4.8,5.4Z'), col);
    }), x + (i - (need - 1) / 2) * 13, y + 0.4);
}
export const mover: PropDraw = (c, e, d, k, layer) => {
  const { w, h } = e;
  const cx = e.x + w / 2;
  if (layer === 'back') {
    const p = pathPts(d);
    if (!p || !p.total) return;
    const oy = e.by + (d.full ? h / 2 : 7);
    rail(c, d, e.bx + w / 2, oy);
    if (d.mode === 'sig' || d.mode === 'once' || d.mode === 'ride') {
      // 行き先。着く場所を点線で見せる
      const [tx, ty] = p.pts[p.pts.length - 1];
      const at = abs(e.x - e.bx - tx) + abs(e.y - e.by - ty) < 2;
      if (!at) {
        c.setLineDash([5, 5]);
        c.lineWidth = 1.8;
        c.strokeStyle = fade(d.ch !== undefined ? sigTint(d.ch).l : '#fff3d6', 0.6);
        c.stroke(rr(e.bx + tx + 1, e.by + ty + 1, w - 2, h - 2, 4));
        c.setLineDash([]);
      }
    }
    return;
  }
  if (layer !== 'mid') return;
  if (d.full)
    put(c, spr(`mvf${w}/${h}`, -4, -4, w + 5, h + 6, (q) => {
      slab(0, 0, w, h, 4, '#9a6a4b', '#5f3a34', '#dca874', 3, 1.4);
      if (pen.edge > 0) return;
      // 組木の枠と、麻の葉の鏡板
      q.save();
      q.clip(rr(0, 0, w, h, 4));
      inner(rr(0, 0, w, 4.4, 0), '#f0c890');
      grain(4, 4, w - 8, h - 8, fade('#5f3a34', 0.5), fade('#dca874', 0.7), w);
      q.restore();
      if (w > 24 && h > 24) {
        slab(7, 8.4, w - 14, h - 15.4, 2, '#5a4668', '#3c2b48', '', 0, 0);
        q.save();
        q.clip(rr(7, 8.4, w - 14, h - 15.4, 2));
        q.fillStyle = pattern(q, 'asanoha', fade('#d9c0e0', 0.45), 0.72);
        q.fillRect(7, 8.4, w - 14, h - 15.4);
        q.fillStyle = 'rgba(28,12,40,.45)';
        q.fillRect(7, 8.4, w - 14, 2.4);
        q.fillRect(7, 8.4, 1.8, h);
        q.restore();
      }
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
        const l = new Path2D(`M0,0 L13,0 Q12.4,3.4 9,4.6 Q5.4,5.2 4.6,9 Q3.4,12.4 0,13Z`);
        const g = new Path2D();
        g.addPath(l, new DOMMatrix([sx, 0, 0, sy, x, y]));
        face(g, PAL.gold, PAL.goldD, PAL.goldL, 1.2, 0.8);
        stud(x + sx * 4, y + sy * 4, 1.4, '#fff0b4', PAL.goldD, PAL.white);
      }
    }, RIM), e.x, e.y);
  else {
    // 台車。レールをつかむ輪が下に見える
    put(c, spr('mv-truck', -14, -4, 14, 16, () => {
      face(poly(-10, 0, 10, 0, 6, 8.6, -6, 8.6), '#6b5a78', '#43354f', '#a595b0', 1.6, 0.8);
      face(circle(0, 7.6, 5.2), '#8d7f99', '#574a64', '#d2c8da', 1.6, 0.9);
      stud(0, 7.6, 1.8);
    }, { edge: 2, edgeCol: PAL.paperL, shadow: 0.25 }), cx, e.y + 11.4);
    put(c, spr(`mv${w}`, -4, -4, w + 5, 20, () => {
      plank(0, 0, w, 14, { seed: w, r: 2.6 });
      fitting(-0.4, 0, 15, 14, 1);
      fitting(w - 14.6, 0, 15, 14, -1);
      if (w > 70) for (const x of [w * 0.36, w * 0.64]) stud(x, 8.6, 1.5);
    }, RIM), e.x, e.y);
  }
  const mode = d.mode ?? 'pingpong';
  const py = d.full ? e.y + h / 2 + 1 : e.y + 16;
  if (d.ch !== undefined) drawPlate(c, d.ch, cx, py, sigOn(k, d) !== !!d.inv, { r: 8.4, need: d.need, have: sigHave(k, d) });
  else if (mode === 'ride' || mode === 'once') seats(c, cx, py + 1, d.need ?? 1, e.go ? d.need ?? 1 : riders(k, e.id));
};

// ======== 落ちる床(風船で浮いている板) ========

const BAL = [
  { b: '#f7d774', d: '#cc9438', l: '#fff6cc', s: '#fff3cf' },
  { b: '#a9d6ec', d: '#6594b8', l: '#f0fbff', s: '#fdf6e4' },
  { b: '#f2ead9', d: '#b9a99a', l: '#ffffff', s: '#e8b6c0' },
] as const;
const balloon = (i: number): Spr =>
  spr('bal' + i, -14, -32, 14, 4, (c) => {
    const t = BAL[i];
    const p = new Path2D('M0,-30 C7.4,-30 11,-24.6 11,-18.6 C11,-11.6 5,-4.4 0,-3.4 C-5,-4.4 -11,-11.6 -11,-18.6 C-11,-24.6 -7.4,-30 0,-30Z');
    flat(poly(-2.4, 0.6, 0, -4.4, 2.4, 0.6), t.d);
    face(p, t.b, t.d, t.l, 3, 1.4);
    if (pen.edge > 0) return;
    // 水風船の糸巻き模様
    c.save();
    c.clip(p);
    c.strokeStyle = t.s;
    c.lineWidth = 1.7;
    c.beginPath();
    c.ellipse(0, -20, 13, 4.6, -0.34, 0, TAU);
    c.moveTo(14, -13);
    c.ellipse(0, -13.5, 14, 4.2, -0.24, 0, TAU);
    c.stroke();
    c.restore();
    inner(circle(-5.4, -23.4, 1.6, 2.8), PAL.paperL);
  }, { edge: 2.2, edgeCol: PAL.paperL, shadow: 0.2 });
export const fall: PropDraw = (c, e, d, k, layer) => {
  if (e.st === 3 || layer === 'front') return;
  const { w } = e;
  const t = k.time;
  const warn = e.st === 1 ? 1 - e.tm / (d.delay ?? 22) : 0;
  if (layer === 'back') {
    // 上でつっている風船。人が乗ると、つぶれて割れる
    const n = w > 70 ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const s = i < n / 2 ? 0 : 1;
      const j = i % 2;
      const ax = e.x + (s ? w - 5 : 5);
      const ay = e.y + 3;
      if (e.st === 2) {
        // 割れた後の糸
        c.strokeStyle = '#efe2c8';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(ax, ay);
        c.bezierCurveTo(ax + sin(t * 21 + i) * 7, ay - 12, ax - sin(t * 17 + i) * 8, ay - 20, ax + sin(t * 25 + i * 2) * 9, ay - 32 - j * 6);
        c.stroke();
        continue;
      }
      const out = (s ? 1 : -1) * (j ? -7 : 7);
      const bx = ax + out + sin(t * 1.3 + i * 1.7 + e.id) * 2.4 + warn * sin(t * 60 + i) * 2;
      const by = ay - 17 - j * 9 + sin(t * 1.7 + i * 2.3) * 1.6 + warn * 6;
      c.strokeStyle = '#efe2c8';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(ax, ay);
      c.quadraticCurveTo(ax + out * 0.2, by + 12, bx, by);
      c.stroke();
      const sz = (n > 2 ? 0.86 : 0.95) * (1 - warn * 0.34);
      putAt(c, balloon((i + e.id) % 3), bx, by, sin(t * 1.3 + i) * 0.06 + out * 0.012, sz * (1 + warn * 0.2 * sin(t * 44 + i)), sz);
    }
    return;
  }
  const ox = warn > 0 ? sin(t * 74) * (0.6 + warn * 1.3) : 0;
  put(c, spr(`fall${w}`, -4, -4, w + 5, 20, (q) => {
    // 古びた板を2枚、縄でくくっただけの床
    const o = { base: '#a98b78', dark: '#6b5152', light: '#dcc3a6' };
    plank(0, 0, w, 14, { ...o, seed: 31, r: 2, top: 4 });
    if (pen.edge > 0) return;
    q.fillStyle = '#5a4146';
    q.fillRect(3, 8.6, w - 6, 1.1);
    wire([w * 0.42, 0, w * 0.45, 4, w * 0.43, 8.6], '#5a4146', 1.2);
    wire([w * 0.7, 14, w * 0.68, 11, w * 0.71, 8.8], '#5a4146', 1.2);
    for (const x of [6, w - 6]) {
      slab(x - 4.4, -0.8, 8.8, 15.6, 1.4, PAL.straw, PAL.strawD, PAL.strawL, 1.2, 0.8);
      for (let i = 0; i < 4; i++) wire([x - 4.2, 3.2 + i * 3.6, x + 4.2, 1 + i * 3.6], PAL.strawD, 1);
    }
  }, RIM), e.x + ox, e.y);
};

// ======== 天秤リフト ========

const BRASS = { b: '#d79a35', d: '#8c5521', l: '#ffe093' };
function partner(e: Ent, d: EntDef, k: PropCtx): Ent | null {
  for (const q of k.s.e) if (q.t === 'pan' && q !== e && q.d >= 0 && k.lv.ents[q.d].pair === d.pair) return q;
  return null;
}
export const pan: PropDraw = (c, e, d, k, layer) => {
  const { w } = e;
  const cx = e.x + w / 2;
  const o = partner(e, d, k);
  if (layer === 'back') {
    const top = Math.min(e.by, o ? o.by : e.by) - (d.range ?? 3) * 32 - 92;
    const ring = e.y - 58;
    const line = (x0: number, y0: number, x1: number, y1: number, w0: number, col: string): void => {
      c.lineWidth = w0;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
    c.lineCap = 'round';
    // 組の2枚をつなぐ梁。自分の側の半分を描く
    if (o) {
      const mx = (cx + o.x + o.w / 2) / 2;
      const s = mx > cx ? 1 : -1;
      const L = abs(mx - cx);
      c.save();
      c.beginPath();
      c.rect(Math.min(cx - s * 26, mx), top - 30, L + 26, 50);
      c.clip();
      const bw = Math.min(L + 26, 200);
      for (let q = 0; q < L + 26; q += bw)
        put(c, spr('pan-beam' + Math.round(bw), 0, -8, bw, 8, () => plank(-4, -6, bw + 8, 11, { base: '#8d6658', dark: '#573b40', light: '#c39a7c', seed: 5, top: 3 }), { shadow: 0.25 }), s > 0 ? cx - 26 + q : cx + 26 - bw - q, top - 15);
      c.restore();
      line(cx, top - 9, mx, top - 9, 2.4, '#5a4038');
      line(cx, top - 9.6, mx, top - 9.6, 1, '#e8c98c');
    }
    // 滑車から皿への縄。重い側ほど長く出る
    line(cx, top, cx, ring, 4, '#6d4a34');
    line(cx - 0.5, top, cx - 0.5, ring, 1.7, '#ecd093');
    c.setLineDash([2.4, 4]);
    line(cx + 0.7, top, cx + 0.7, ring, 1.4, '#a97a45');
    c.setLineDash([]);
    for (const s of [-1, 1]) {
      line(cx, ring + 4, cx + s * (w / 2 - 6), e.y + 2, 3.4, 'rgba(60,34,34,.8)');
      line(cx - 0.4, ring + 3.6, cx + s * (w / 2 - 6) - 0.4, e.y + 1.6, 1.6, '#e6c27a');
    }
    putAt(c, spr('pan-wheel', -15, -15, 15, 15, () => {
      face(circle(0, 0, 11), '#8d6658', '#573b40', '#c39a7c', 2, 1);
      face(circle(0, 0, 7.6), BRASS.b, BRASS.d, BRASS.l, 1.6, 0.9);
      for (let i = 0; i < 4; i++) inner(circle(cos((i * TAU) / 4) * 4.4, sin((i * TAU) / 4) * 4.4, 1.5), BRASS.d);
      stud(0, 0, 2, '#fff0c0', BRASS.d, PAL.white);
    }, { edge: 1.6, edgeCol: PAL.paperD, shadow: 0.25 }), cx, top, (e.y - e.by) / 11);
    put(c, spr('pan-ring', -8, -8, 8, 8, () => {
      face(circle(0, 0, 5), BRASS.b, BRASS.d, BRASS.l, 1.2, 0.8);
      inner(circle(0, 0, 2.2), '#5a3a2a');
    }, { shadow: 0.2 }), cx, ring);
    return;
  }
  if (layer !== 'mid') return;
  put(c, spr(`pan${w}`, -5, -5, w + 6, 30, (q) => {
    // 皿の下の飾り(当たりは上の14pxだけ)
    face(new Path2D(`M${w * 0.5 - 15},12 L${w * 0.5 + 15},12 C${w * 0.5 + 12},19 ${w * 0.5 + 5},20 ${w * 0.5},25 C${w * 0.5 - 5},20 ${w * 0.5 - 12},19 ${w * 0.5 - 15},12Z`), BRASS.b, BRASS.d, BRASS.l, 1.8, 0.9);
    const p = new Path2D(`M0,2 Q0,0 2,0 L${w - 2},0 Q${w},0 ${w},2 L${w},4.4 C${w - 5},11 ${w - 16},14.4 ${w - 30},14.4 L30,14.4 C16,14.4 5,11 0,4.4Z`);
    face(p, BRASS.b, BRASS.d, BRASS.l, 2.4, 1);
    if (pen.edge > 0) return;
    q.save();
    q.clip(p);
    q.fillStyle = BRASS.l;
    q.fillRect(0, 0, w, 3.6);
    q.fillStyle = '#fff6d2';
    q.fillRect(0, 0, w, 1.2);
    q.fillStyle = BRASS.d;
    q.fillRect(0, 3.6, w, 1.1);
    q.fillStyle = pattern(q, 'seigaiha', fade(BRASS.d, 0.5), 0.5);
    q.fillRect(0, 5, w, 10);
    q.restore();
    // 分銅の印
    inner(rr(w / 2 - 6.5, 4.6, 13, 9.4, 2), '#5a3020');
    inner(new Path2D(`M${w / 2 - 2},5.8 h4 v1.5 h-1 l2.6,4.9 h-7.2 l2.6,-4.9 h-1Z`), '#ffe9ae');
  }, RIM), e.x, e.y);
  if (o && o.id > e.id) {
    // 梁の真ん中の目盛り。どちらが重いか
    const mx = (cx + o.x + o.w / 2) / 2;
    const top = Math.min(e.by, o.by) - (d.range ?? 3) * 32 - 92;
    put(c, spr('pan-dial', -18, -20, 18, 18, () => {
      face(new Path2D('M-14,0 A14,14 0 0 1 14,0 L10,8 L-10,8Z'), '#fff3d6', '#d9bd90', PAL.white, 1.6, 0.9);
      for (let i = -2; i <= 2; i++) {
        const a = -Math.PI / 2 + i * 0.5;
        wire([cos(a) * 9.4, sin(a) * 9.4, cos(a) * 12, sin(a) * 12], '#7a4a34', 1.3);
      }
    }, { edge: 2.4, edgeCol: '#8d6658', shadow: 0.25 }), mx, top - 12);
    const a = -Math.PI / 2 + clamp((o.x > e.x ? -1 : 1) * (e.pos / ((d.range ?? 3) * 32)), -1, 1) * 1.05;
    c.strokeStyle = '#a8322f';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(mx, top - 11);
    c.lineTo(mx + cos(a) * 11, top - 11 + sin(a) * 11);
    c.stroke();
    c.fillStyle = '#5a3020';
    c.beginPath();
    c.arc(mx, top - 11, 2.4, 0, TAU);
    c.fill();
  }
};

// ======== シーソー ========

const floors = new WeakMap<EntDef, number>();
/** 真下の地面の y。無ければ undefined。地形は変わらないので1回だけ探す */
function floorUnder(k: PropCtx, d: EntDef, x: number, y: number): number {
  let v = floors.get(d);
  if (v === undefined) {
    v = -1;
    const tx = Math.floor(x / 32);
    for (let i = 0; i < 9; i++) {
      const ty = Math.floor(y / 32) + i;
      const t = tileAt(k.lv, tx, ty);
      if (isSolidCode(t) || t === TL.ONEWAY) {
        v = ty * 32;
        break;
      }
    }
    floors.set(d, v);
  }
  return v;
}
export const seesaw: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const amp = d.amp ?? 26;
  const cx = e.x + e.w / 2;
  const py = e.y + 7;
  const fy = floorUnder(k, d, cx, e.y + 4);
  const H = fy < 0 ? 46 : Math.max(14, fy - py);
  // 支えの三脚
  put(c, spr(`see${Math.round(H)}`, -34, -12, 34, H + 6, () => {
    const s = Math.min(22, 10 + H * 0.34);
    face(poly(-5, -4, 5, -4, 4, H, -4, H), '#7c5a58', '#4d363c', '#b18c78', 2, 1);
    for (const q of [-1, 1]) face(poly(q * 1, -3, q * 7, -3, q * (s + 5), H, q * (s - 4), H), '#95705f', '#5d4144', '#cfa886', 2, 1);
    slab(-s - 9, H - 5, s * 2 + 18, 5.4, 1.4, '#8a665a', '#553b40', '#c39a7c', 1.6, 0.9);
  }, { edge: 1.8, edgeCol: PAL.paperD, shadow: 0.25 }), cx, py);
  // 傾く腕。両端が、水平のままの2枚の板を支える
  const half = e.w / 4;
  const L = Math.hypot(half, amp * e.tilt);
  const a = Math.atan2(-amp * e.tilt, half);
  putAt(c, spr(`see-arm${Math.round(half)}`, -half - 14, -11, half + 14, 12, () => {
    slab(-half - 7, -5, half * 2 + 14, 10, 4.6, '#a06f4d', '#643f36', '#dba878', 2.2, 1);
    grain(-half, -4, half * 2, 8, fade('#643f36', 0.5), fade('#dba878', 0.7), 9);
    for (const x of [-half * 0.55, half * 0.55]) slab(x - 5, -5.8, 10, 11.6, 1.6, PAL.straw, PAL.strawD, PAL.strawL, 1.2, 0.8);
  }, { edge: 1.8, edgeCol: PAL.paperD, shadow: 0.25 }), cx, py, a, L / half, 1);
  for (const s of [-1, 1]) put(c, spr('see-pin', -9, -9, 9, 9, () => {
    face(circle(0, 0, 6), PAL.gold, PAL.goldD, PAL.goldL, 1.4, 0.9);
    inner(circle(0, 0, 2.2), PAL.woodX);
  }, { shadow: 0.2 }), cx + s * half, py - s * amp * e.tilt);
  put(c, spr('see-hub', -13, -13, 13, 13, () => {
    face(circle(0, 0, 9.4), PAL.gold, PAL.goldD, PAL.goldL, 1.8, 1);
    face(circle(0, 0, 5.6), '#7a4a34', '#4c2a24', '#b57c55', 1.2, 0.7);
    stud(0, 0, 2.2);
  }, { edge: 1.8, edgeCol: PAL.paperD, shadow: 0.25 }), cx, py);
};
export const seePlank: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  let own: Ent | undefined;
  for (const q of k.s.e) if (q.id === e.own) own = q;
  const right = own ? own.r === e.id : false;
  const { w } = e;
  // 上がっているほうが「落ちる側」、下がっているほうが「跳ね上がる側」
  const up = own ? (right ? own.tilt > 0.4 : own.tilt < -0.4) : false;
  put(c, spr(`seep${w}${right ? 'r' : 'l'}`, -4, -4, w + 5, 18, () => {
    plank(0, 0, w, 12, { seed: right ? 3 : 8, r: 2.4, top: 3.6 });
    if (right) fitting(w - 15.6, 0, 16, 12, -1);
    else fitting(-0.4, 0, 16, 12, 1);
  }, RIM), e.x, e.y);
  // 踏む所の印。相方を打ち上げる向き
  put(c, spr('seep-mark' + (up ? 1 : 0), -14, -6, 14, 8, () => {
    const p = up ? poly(-5.4, -2.4, 5.4, -2.4, 0, 4) : poly(-5.4, 3.4, 5.4, 3.4, 0, -3);
    slab(-11.6, -4.4, 23.2, 9.8, 4.6, up ? '#c8553a' : '#5b4668', up ? '#8a2f30' : '#392a47', up ? '#f49a70' : '#8f7a9c', 1.2, 0.7);
    inner(p, '#fff0c8');
  }), e.x + w / 2, e.y + 6.4);
};
void outBack;
void smooth;
