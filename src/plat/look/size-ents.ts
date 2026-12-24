// 4章 部品の絵: 重い石・ひび床・俵・いが栗・鈴・橋・ふいご・札・漬物石・風・風車・大鐘・ゴンドラ・溜めバネ・シーソー・ふた・行司と秤
// 重さで動く物には米つぶの紋。金=重い人が使う、怨の色=触れるとやられる
import { PAL, fade, hash, mix } from '../../art/ink.ts';
import { drawHero } from '../../art/hero.ts';
import { drawShape } from '../../art/parts.ts';
import { ON, TAU, abs, circle, clamp, cos, face, flat, glowAt, grain, inner, lerp, plank, poly, put, putA, putAt, rope, rr, sagPts, sin, slab, spr, stud, tassel, wire } from '../../art/props/kit.ts';
import { text } from '../../art/ui.ts';
import { HERO_H, T } from '../consts.ts';
import { SIZE_BOX } from '../hero.ts';
import { registerEntLook } from '../look.ts';
import type { EntLook, LookCtx } from '../look.ts';
import type { EntDef } from '../level.ts';
import type { Ent } from '../state.ts';

export type C2D = CanvasRenderingContext2D;
export const RIM = { edge: 3, edgeCol: PAL.paperL, shadow: 0.24 };
export const STONE = '#9a92a6';
export const STONED = '#655c74';
export const STONEL = '#cdc6d6';
export const WARA = '#d8ae60';
export const WARAD = '#93672f';
export const WARAL = '#f3d794';
export const only = (layer: string, f: (c: C2D, e: Ent, d: EntDef, k: LookCtx) => void): EntLook => (c, e, d, k, l) => {
  if (l === layer) f(c, e, d, k);
};
/** 補間した位置 */
export function posOf(e: Ent, k: LookCtx): [number, number] {
  const p = k.prev === k.s ? null : k.prev.e.find((q) => q.id === e.id);
  if (!p || abs(p.x - e.x) + abs(p.y - e.y) > 80) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}
/** 米つぶの紋(重さで動く物のしるし)。焼き置きの中で使う */
export function mon(x: number, y: number, r: number, ground: string = PAL.redD, col: string = PAL.paperL): void {
  inner(circle(x, y, r), ground);
  for (let i = 0; i < 3; i++) {
    const a = -TAU / 4 + (i / 3) * TAU;
    const p = new Path2D();
    p.ellipse(x + cos(a) * r * 0.45, y + sin(a) * r * 0.45, r * 0.38, r * 0.22, a, 0, TAU);
    inner(p, col);
  }
}

// ── 重い石 ──
registerEntLook('sz_ishi', only('mid', (c, e, d, k) => {
  const w = e.w;
  const y = e.y + 8;
  const u = e.u ?? e.down;
  // 台座
  put(c, spr(`szishi0_${w}`, -4, -7, w + 4, 6, () => {
    slab(-1, -5, w + 2, 9, 2, STONED, '#463d55', '', 2, 0);
  }, RIM), e.x, y);
  const lift = lerp(9, 1, clamp(u, 0, 1));
  put(c, spr(`szishi1_${w}`, -4, -14, w + 4, 6, () => {
    face(poly(3, -10, w - 3, -10, w, 0, 0, 0), STONE, STONED, STONEL, 3, 1.4);
    for (let i = 0; i < 6; i++) flat(circle(6 + hash(i, 3) * (w - 12), -2 - hash(i, 5) * 5, 1.1), STONED);
  }, RIM), e.x, y - lift + 2);
  put(c, spr(`szishi2_${e.down}`, -13, -13, 13, 13, () => mon(0, 0, 8.5, e.down ? PAL.goldD : PAL.redD, e.down ? PAL.goldL : PAL.paperL), { edge: 2, edgeCol: PAL.paperL }), e.x + w / 2, y + 9);
  if (e.down) glowAt(c, PAL.gold, e.x + w / 2, y - 4, 56 + sin(k.time * 6) * 4, 0.5);
  else {
    // 「重い人、ここへ」: 下向きの三角が上下する
    const by = y - 26 - abs(sin(k.time * 3)) * 6;
    putA(c, spr('szishi3', -9, -7, 9, 8, () => face(poly(-7, -5, 7, -5, 0, 6), PAL.gold, PAL.goldD, PAL.goldL, 1.4, 0.7), RIM), e.x + w / 2, by, k.s.h.some((h) => !h.gone && abs(h.x + h.w / 2 - e.x - w / 2) < 200) ? 1 : 0.55);
  }
  void d;
}));

// ── ひび割れ床 ──
registerEntLook('sz_hibi', only('mid', (c, e, _d, k) => {
  if (e.br > 30 || (e.br > 0 && Math.floor(k.time * 12) % 2)) return;
  const sh = e.u > 0 && !e.gone ? sin(k.time * 70) * 1.6 * e.u : 0;
  put(c, spr(`szhibi${e.w}_${e.h}`, -3, -4, e.w + 3, e.h + 5, () => {
    slab(0, 0, e.w, e.h, 3, WARA, WARAD, WARAL, 3, 1.4);
    for (let x = 0; x < e.w; x += 32) {
      grain(x + 2, 6, 28, e.h - 10, WARAD, WARAL, x + 3, 5);
      flat(rr(x + 13, 1, 5, e.h - 2, 2), WARAD);
    }
  }, RIM), e.x + sh, e.y);
  // ひび(踏まれるほど広がる)
  c.save();
  c.translate(e.x + sh, e.y);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [w, col] of [[2.4 + e.u * 3.4, '#3f2413'], [1 + e.u, '#1c0f0a']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < e.w / 32; i++) {
      const x = i * 32 + 8 + hash(i, 7) * 14;
      c.moveTo(x, 0);
      c.lineTo(x + 6, e.h * 0.35);
      c.lineTo(x - 4, e.h * 0.6);
      c.lineTo(x + 3, e.h * (0.75 + e.u * 0.25));
      c.moveTo(x + 6, e.h * 0.35);
      c.lineTo(x + 14, e.h * 0.55);
    }
    c.stroke();
  }
  c.restore();
}));

// ── 俵の壁 ──
const hyo = spr0('sztawara', -20, -18, 20, 18, () => {
  slab(-17, -14.5, 34, 29, 11, WARA, WARAD, WARAL, 3.4, 1.6);
  grain(-14, -11, 28, 22, WARAD, WARAL, 4, 5);
  for (const x of [-9, 0, 9]) flat(rr(x - 1.6, -14, 3.2, 28, 1.4), '#7a4d22');
  mon(0, 0, 7);
});
function spr0(key: string, x0: number, y0: number, x1: number, y1: number, f: () => void): () => ReturnType<typeof spr> {
  return () => spr(key, x0, y0, x1, y1, f, RIM);
}
registerEntLook('sz_tawara', only('mid', (c, e, _d, k) => {
  const nx = Math.round(e.w / T);
  const ny = Math.round(e.h / T);
  const s = e.sh > 0 ? sin(k.time * 60) * 2.4 : 0;
  for (let j = ny - 1; j >= 0; j--) for (let i = 0; i < nx; i++) putAt(c, hyo(), e.x + i * T + 16 + (j % 2 ? s : -s), e.y + j * T + 16, (hash(i, j) - 0.5) * 0.06);
}));

// ── いが栗 ──
registerEntLook('sz_iga', only('mid', (c, e, _d, k) => {
  const n = Math.max(1, Math.round(e.w / 23));
  const step = e.w / n;
  for (let i = 0; i < n; i++) {
    const v = Math.floor(hash(i + e.id, 2) * 3);
    const x = e.x + step * (i + 0.5);
    // でか が踏んでいる所は、ぺちゃんこ
    const big = k.s.h.some((h) => !h.gone && h.size === 1 && h.on && abs(h.x + h.w / 2 - x) < h.w / 2 + 6 && abs(h.y + h.h - e.y - e.h) < 8);
    putAt(c, spr(`sziga${v}`, -17, -20, 17, 5, () => {
      const p: number[] = [];
      for (let q = 0; q <= 22; q++) {
        const a = -Math.PI * 1.08 + (q / 22) * Math.PI * 1.16;
        const r = q % 2 ? 15.5 + hash(q, v) * 2.4 : 9.5;
        p.push(cos(a) * r, -3 + sin(a) * r * 0.98);
      }
      face(poly(...p), ON.b, ON.d, ON.l, 2, 0.8);
      for (let q = 0; q < 6; q++) wire([(q - 2.5) * 3.4, -3, (q - 2.5) * 4.6, -12 + abs(q - 2.5) * 2], ON.r, 1.3);
    }, { edge: 2.6, edgeCol: '#ff5c94', shadow: 0.2 }), x, e.y + e.h, 0, 1, big ? 0.35 : 1);
  }
}));

// ── 鈴 ──
const bell = () => spr('szsuzu', -17, -19, 17, 18, () => {
  face(circle(0, 0, 13.5), PAL.gold, PAL.goldD, PAL.goldL, 3, 1.5);
  flat(rr(-13, -1.6, 26, 3.4, 1.4), PAL.goldD);
  flat(rr(-1.6, 2, 3.2, 9, 1.4), PAL.ink);
  flat(circle(0, 10, 2.9), PAL.ink);
  slab(-4, -17, 8, 5, 2, PAL.red, PAL.redD, '', 1, 0);
}, RIM);
registerEntLook('sz_suzu', only('mid', (c, e, d, k) => {
  const L = d.h ?? 0;
  const lit = d.time ? e.tm > 0 : e.st;
  const x = e.x + e.w / 2;
  const sw = e.sw > 0 ? sin(k.time * 26) * 0.5 * (e.sw / 40) : sin(k.time * 1.7 + e.id) * 0.05;
  const y0 = L ? e.y : e.y + e.h / 2 - 14;
  if (!lit) glowAt(c, PAL.gold, x, L ? e.y + e.h - 26 : e.y + e.h / 2, 40 + sin(k.time * 4) * 5, 0.5);
  c.save();
  c.translate(x, y0);
  c.rotate(sw * (L ? 0.25 : 1));
  if (L) {
    const len = T * L;
    put(c, spr(`szsuzuo${L}`, -14, -4, 14, len + 4, () => {
      rope(sagPts(0, 0, 0, len - 40, 0, 8), 8, { base: '#e8dcc6', dark: PAL.red });
      tassel(0, len - 34, 16, 32, 2);
    }, RIM), 0, 0);
    put(c, bell(), 0, 14);
  } else put(c, bell(), 0, 14);
  c.restore();
  if (lit) {
    glowAt(c, PAL.goldL, x, L ? e.y + 16 : e.y + e.h / 2, 50, 0.6);
    if (d.time) {
      // 橋の残り時間の輪
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6;
      c.beginPath();
      c.arc(x, L ? e.y + 14 : e.y + e.h / 2, 22, -TAU / 4, -TAU / 4 + (e.tm / d.time) * TAU);
      c.stroke();
      c.strokeStyle = e.tm < 90 && sin(k.time * 20) > 0 ? PAL.red : PAL.goldL;
      c.lineWidth = 3;
      c.stroke();
    }
  }
}));

// ── かかる橋 ──
registerEntLook('sz_hashi', only('mid', (c, e, _d, k) => {
  const n = Math.round(e.w / 16);
  if (e.o <= 0) {
    // まだ無い橋: 点線
    c.save();
    c.setLineDash([6, 7]);
    c.strokeStyle = fade(PAL.goldL, 0.5 + 0.25 * sin(k.time * 3));
    c.lineWidth = 2.4;
    c.beginPath();
    c.roundRect(e.x + 2, e.y + 1, e.w - 4, 11, 4);
    c.stroke();
    c.restore();
    return;
  }
  if (e.wn > 0 && e.wn % 8 < 4) c.globalAlpha = 0.45;
  const s = spr('szhashi', -10, -4, 10, 14, () => { plank(-8, 0, 16, 11, { base: '#cf5a3c', dark: PAL.redD, light: '#f59a72', r: 2, seed: 3 }); stud(0, 5, 1.8); }, RIM);
  for (let i = 0; i < n; i++) {
    const t = clamp(e.o * (n + 4) - i, 0, 4) / 4;
    if (t > 0) putAt(c, s, e.x + 8 + i * 16, e.y - (1 - t) * 34 + (e.wn ? sin(k.time * 50 + i) * 1.2 : 0), (1 - t) * 1.2, t);
  }
  c.globalAlpha = 1;
}));

// ── ふいご ──
registerEntLook('sz_fuigo', only('mid', (c, e, _d, k) => {
  const w = e.w;
  const y = e.y + 10;
  const t = e.tm > 0 ? clamp(e.tm / 30, 0, 1) : 0;
  const h = lerp(20, 5, t);
  put(c, spr(`szfuigo0${w}`, -5, -6, w + 5, 5, () => plank(-1, -4, w + 2, 7, { base: '#7b4b2c', dark: '#4a2a1c', light: '#b47a4a', seed: 2 }), RIM), e.x, y);
  // 蛇腹
  c.save();
  c.fillStyle = '#c23a45';
  c.strokeStyle = PAL.redD;
  c.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.roundRect(e.x + 7, y - 4 - (h / 3) * (i + 1), w - 14, h / 3, h / 7);
    c.fill();
    c.stroke();
  }
  c.restore();
  put(c, spr(`szfuigo1${w}`, -5, -11, w + 5, 5, () => {
    plank(0, -8, w, 9, { base: '#a86b3c', dark: '#6b3d22', light: '#e0a468', seed: 5 });
    mon(w / 2, -3.5, 6.4);
  }, RIM), e.x, y - 3 - h);
  if (e.big && !t) glowAt(c, PAL.gold, e.x + w / 2, y - 20, 60, 0.4);
  if (e.tm > 0) for (let i = 0; i < 4; i++) drawShape(c, 'puff', PAL.paper, e.x + w + 8 + ((k.time * 160 + i * 20) % 80), y - 10 + sin(i * 9 + k.time * 9) * 6, 0.5);
}));

// ── 絵の札(字を読まずに分かるように) ──
registerEntLook('sz_fuda', only('back', (c, e, _d, k) => {
  const x = e.x + 16;
  const y = e.y + 8;
  put(c, spr('szfuda', -35, -42, 35, 36, () => {
    wire([-14, -40, 0, -52, 14, -40], '#7b4b2c', 3);
    plank(-32, -38, 64, 70, { base: '#ecd4a6', dark: '#b28a55', light: '#fff2d2', r: 6, seed: 7 });
    slab(-32, -40, 64, 8, 3, PAL.red, PAL.redD, PAL.redL, 1.6, 0.8);
  }, RIM), x, y);
  const who = (Math.floor(k.time / 1.6) % 2) as 0 | 1;
  const size = clamp(e.kind, -1, 1);
  const s = (SIZE_BOX[size + 1][1] / HERO_H) * 0.72;
  drawHero(c, { who, x, y: y + 27, face: 1, scale: s, act: e.kind === 2 ? (k.time % 1 < 0.4 ? 'jump' : 'brace') : size > 0 ? 'idle' : 'run', t: k.time, vx: size > 0 ? 0 : 2, vy: 0, mood: size > 0 ? 'smug' : 'normal' });
}));

// ── 漬物石 ──
registerEntLook('sz_tsuke', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  put(c, spr('sztsuke', -4, -6, e.w + 4, e.h + 5, () => {
    face(poly(8, 0, 40, -2, 58, 14, 62, 44, 54, e.h, 8, e.h, 0, 42, 2, 14), STONE, STONED, STONEL, 4.4, 2);
    rope(sagPts(2, 30, 61, 30, 5, 14), 6, { base: '#e8dcc6' });
    mon(31, 34, 11);
  }, RIM), x, y);
}));

// ── 風 ──
registerEntLook('sz_kaze', (c, e, d, k, layer) => {
  const mode = d.mode ?? 'kyo';
  const up = mode === 'up';
  const dir = d.dir ?? 1;
  const vx0 = k.cam.x - 540;
  if (e.x > vx0 + 1100 || e.x + e.w < vx0 - 40) return;
  if (layer === 'back') {
    // 吹く所の地の色。突風の前ぶれは点滅
    const a = e.pow * 0.13 + (e.warn ? 0.05 + 0.05 * sin(k.time * 18) : 0) + (mode === 'fue' || up ? 0.04 : 0);
    if (a > 0.005) {
      const g = up ? c.createLinearGradient(0, e.y + e.h, 0, e.y) : c.createLinearGradient(0, e.y, 0, e.y + e.h);
      g.addColorStop(0, fade('#d9f3ff', a));
      g.addColorStop(0.85, fade('#d9f3ff', a * 0.8));
      g.addColorStop(1, fade('#d9f3ff', 0));
      c.fillStyle = g;
      c.fillRect(e.x, e.y, e.w, e.h);
    }
    if (mode === 'toppu') {
      // のぼり旗。吹く前にはためく
      for (let q = 0; q * 224 < e.w - 60; q++) {
        const x = e.x + 40 + q * 224;
        const gy = groundY(k, x, e.y, e.y + e.h);
        if (!gy) continue;
        nobori(c, x, gy, e.lit ? dir : e.warn ? dir * (0.4 + 0.4 * sin(k.time * 22)) : 0.08 * sin(k.time * 2 + q), k.time);
      }
    }
    return;
  }
  if (layer !== 'front') return;
  const pow = Math.max(e.pow, e.warn ? 0.25 : 0);
  if (pow < 0.02) return;
  const n = Math.min(70, Math.round((e.w * e.h) / 5200));
  c.save();
  c.beginPath();
  c.rect(e.x, e.y, e.w, e.h);
  c.clip();
  c.lineCap = 'round';
  const bigs = k.s.h.filter((h) => !h.gone && h.size === 1);
  for (let i = 0; i < n; i++) {
    const sp = 260 + hash(i, 1) * 260;
    const len = 34 + hash(i, 2) * 52;
    const L = (up ? e.h : e.w) + len * 2;
    const s = (hash(i, 3) * L + k.time * sp) % L;
    const o = hash(i, 4) * (up ? e.w : e.h);
    const wav = sin(s * 0.012 + i) * 7;
    let x0: number;
    let y0: number;
    if (up) {
      x0 = e.x + o + wav;
      y0 = e.y + e.h + len - s;
    } else {
      x0 = dir > 0 ? e.x - len + s : e.x + e.w + len - s;
      y0 = e.y + o + wav;
    }
    // でか の陰には吹かない
    if (!up && bigs.some((h) => {
      const bx = h.x + h.w / 2;
      const q = (x0 - bx) * dir;
      return q > -30 && q < 150 && y0 > h.y + h.h - 128 && y0 < h.y + h.h;
    })) continue;
    c.strokeStyle = fade(PAL.paperL, (0.28 + hash(i, 5) * 0.42) * pow);
    c.lineWidth = 1.6 + hash(i, 6) * 1.8;
    c.beginPath();
    c.moveTo(x0, y0);
    if (up) c.quadraticCurveTo(x0 + 5, y0 + len / 2, x0, y0 + len);
    else c.quadraticCurveTo(x0 - (dir * len) / 2, y0 + 5, x0 - dir * len, y0);
    c.stroke();
    if (i % 9 === 0) drawShape(c, 'leaf', PAL.leaf, x0, y0, 0.8, k.time * 6 + i);
  }
  c.restore();
});
function groundY(k: LookCtx, x: number, y0: number, y1: number): number {
  const col = Math.floor(x / T);
  for (let r = Math.floor(y0 / T) + 1; r <= Math.floor(y1 / T) + 2; r++) {
    const t = k.lv.t[r * k.lv.W + col];
    if (t === 1) return r * T;
    if (t > 1) return 0;
  }
  return 0;
}
function nobori(c: C2D, x: number, y: number, bend: number, t: number): void {
  c.save();
  c.lineCap = 'round';
  for (const [w, col] of [[6, PAL.paperL], [3.4, '#7b4b2c']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x, y - 60, x + bend * 16, y - 108);
    c.stroke();
  }
  const d = bend < 0 ? -1 : 1;
  const w = 24;
  c.fillStyle = PAL.red;
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 2.5;
  c.beginPath();
  const f = (q: number) => sin(t * (6 + abs(bend) * 20) + q * 3) * (2 + abs(bend) * 6);
  c.moveTo(x + bend * 16, y - 106);
  c.quadraticCurveTo(x + d * w * 0.6 + bend * 16, y - 108 + f(0), x + d * w + bend * 24, y - 104 + f(1));
  c.quadraticCurveTo(x + d * w + bend * 30 + f(1.4) * 0.5, y - 70, x + d * w + bend * 18, y - 32 + f(2));
  c.lineTo(x + bend * 4, y - 34);
  c.closePath();
  c.stroke();
  c.fill();
  for (let i = 0; i < 3; i++) drawShape(c, 'sz_kome', PAL.rice, x + (d * w) / 2 + bend * (20 - i * 5), y - 88 + i * 18, 1, bend);
  c.restore();
}

// ── 風車 ──
registerEntLook('sz_fusha', only('mid', (c, e, d, k) => {
  const x = e.x + 16;
  const y = e.y + e.h / 2;
  const cyc = d.every ?? 90;
  const t = (e.tm % cyc) / cyc;
  // 開いているあいだは羽根が横(×)、ふさぐときは縦(+)
  const a = t < 0.5 ? TAU / 8 : clamp((t - 0.5) * 16, 0, 1) * (TAU / 8) + TAU / 8;
  put(c, spr(`szfusha0${e.h}`, -9, -10, 9, e.h, () => plank(-5, 0, 10, e.h, { base: '#7b4b2c', dark: '#4a2a1c', light: '#b47a4a', seed: 4 }), RIM), x, y);
  const R = e.h / 2;
  const ds = e.shut;
  for (let q = 0; q < 4; q++) putAt(c, spr(`szfusha1${R}_${ds}`, -14, -R - 3, 20, 4, () => {
    wire([0, 0, 0, -R], '#5a3522', 4);
    face(poly(2, -R, 16, -R + 6, 14, -26, 2, -18), ds ? ON.m : PAL.paper, ds ? ON.b : PAL.paperD, ds ? ON.r : PAL.paperL, 2, 1);
  }, ds ? { edge: 3, edgeCol: '#ff5c94' } : RIM), x, y, a + (q * TAU) / 4, q % 2 === 0 || !ds ? 1 : 1);
  put(c, spr('szfusha2', -10, -10, 10, 10, () => stud(0, 0, 8), RIM), x, y);
  // 次に開くまで
  if (ds) glowAt(c, ON.r, x, y, R, 0.4);
}));

// ── 大鐘 ──
registerEntLook('sz_kane', only('mid', (c, e, _d, k) => {
  const x = e.x + e.r;
  const y = e.y + e.r;
  const R = e.r;
  const sw = e.sw > 0 ? sin((120 - e.sw) * 0.22) * 0.34 * (e.sw / 120) : 0;
  for (const [w, col] of [[8, PAL.paperL], [5, '#7b4b2c']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y - R - 4);
    c.lineTo(x, y - R - 200);
    c.stroke();
  }
  if (!e.st) {
    glowAt(c, PAL.gold, x, y, R * 2 + sin(k.time * 4) * 6, 0.55);
    c.strokeStyle = fade(PAL.goldL, 0.7);
    c.lineWidth = 3;
    c.setLineDash([8, 8]);
    c.lineDashOffset = -k.time * 30;
    c.beginPath();
    c.arc(x, y, R + 8, 0, TAU);
    c.stroke();
    c.setLineDash([]);
  }
  putAt(c, spr(`szkane${R}`, -R - 4, -R - 8, R + 4, R + 6, () => {
    face(poly(-R * 0.55, -R, R * 0.55, -R, R * 0.8, -R * 0.5, R * 0.86, R * 0.5, R, R, -R, R, -R * 0.86, R * 0.5, -R * 0.8, -R * 0.5), '#5f8f7c', '#345c52', '#a8d3b9', 5, 2);
    flat(rr(-R * 0.8, -R * 0.42, R * 1.6, 4, 2), '#345c52');
    flat(rr(-R * 0.86, R * 0.52, R * 1.72, 4, 2), '#345c52');
    for (let i = 0; i < 6; i++) stud(-R * 0.6 + (i % 3) * R * 0.6, -R * 0.68 + Math.floor(i / 3) * 0.1, 2.4, '#8fc0a6', '#345c52', '#d6f0de');
    inner(circle(0, R * 0.06, R * 0.28), PAL.goldL);
    flat(circle(0, R * 0.06, R * 0.16), PAL.goldD);
  }, RIM), x, y - R, sw, 1);
  void mix;
}));

// ── 板(シーソー・ゴンドラ) ──
registerEntLook('sz_ita', only('mid', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  if (e.kind === 'gon') {
    for (const [w, col] of [[5, PAL.paperL], [2.6, WARAD]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + 4, y);
      c.lineTo(x + e.w / 2, y - 150);
      c.lineTo(x + e.w - 4, y);
      c.stroke();
    }
  }
  put(c, spr(`szita${e.w}_${e.h}_${e.kind}`, -4, -4, e.w + 4, e.h + 14, () => {
    if (e.kind === 'gon') face(poly(6, 8, e.w - 6, 8, e.w - 20, 22, 20, 22), PAL.red, PAL.redD, PAL.redL, 2, 1);
    plank(0, 0, e.w, e.h, { base: '#c98a4e', dark: '#7d4c28', light: '#f0c088', seed: 6 });
    mon(e.w / 2, e.h / 2, 5.6);
  }, RIM), x, y);
}));
registerEntLook('sz_shiso', only('back', (c, e) => {
  const x = e.x + e.w / 2;
  put(c, spr('szshiso', -28, -4, 28, 80, () => {
    face(poly(-6, 0, 6, 0, 22, 74, -22, 74), STONE, STONED, STONEL, 3, 1.4);
    mon(0, 40, 10);
  }, RIM), x, e.py + 8);
}));
registerEntLook('sz_gon', only('back', (c, e, d, k) => {
  const sep = (d.sep ?? 10) * T;
  const x0 = e.bx + 48 + e.u;
  const y0 = e.by - 150 - 40;
  c.save();
  c.lineCap = 'round';
  for (const [w, col] of [[7, PAL.paperL], [4, WARAD]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(e.bx, y0 - 26);
    c.lineTo(e.bx + sep + 96 + (d.to ?? 58) * T, y0 - 26);
    c.moveTo(x0, y0 + 40 + e.ya);
    c.lineTo(x0, y0);
    c.lineTo(x0 + sep, y0);
    c.lineTo(x0 + sep, y0 + 40 - e.ya);
    c.stroke();
  }
  c.restore();
  const wheel = spr('szgon', -20, -20, 20, 20, () => { face(circle(0, 0, 16), PAL.gold, PAL.goldD, PAL.goldL, 3, 1.4); for (let i = 0; i < 4; i++) flat(circle(cos(i * 1.57) * 8, sin(i * 1.57) * 8, 2.6), PAL.goldD); mon(0, 0, 5); }, RIM);
  putAt(c, wheel, x0, y0, (k.time * 0 + e.ya) / 16, 1);
  putAt(c, wheel, x0 + sep, y0, e.ya / 16, 1);
}));
// ── 溜めバネ ──
registerEntLook('sz_bane', only('mid', (c, e, d, k) => {
  const base = e.by + 22;
  const jig = e.c >= 30 ? sin(k.time * 60) * 1.6 : 0;
  c.save();
  c.lineCap = 'round';
  // 板の下に、横に並んだバネの山。縮むほど平たくなる
  c.lineJoin = 'round';
  for (const [w, col] of [[7, PAL.ink], [3.4, '#e9eef5']] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i <= 8; i++) c.lineTo(e.x + 4 + i * 7, i % 2 ? Math.min(base - 2, e.y + 11) : base - 1);
    c.stroke();
  }
  if (e.c === 0) for (const q of [0, 1]) {
    // 上へ飛ぶ印
    const u = (k.time * 0.8 + q * 0.5) % 1;
    c.strokeStyle = fade(d.big ? PAL.gold : PAL.red, 0.85 * sin(u * 3.14));
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(e.x + 22, e.y - 8 - u * 26);
    c.lineTo(e.x + 32, e.y - 17 - u * 26);
    c.lineTo(e.x + 42, e.y - 8 - u * 26);
    c.stroke();
  }
  c.restore();
  put(c, spr(`szbane${d.big ? 1 : 0}`, -5, -4, 69, 16, () => {
    plank(0, 0, 64, 12, { base: d.big ? PAL.gold : '#d95040', dark: d.big ? PAL.goldD : PAL.redD, light: d.big ? PAL.goldL : PAL.redL, seed: 2 });
    mon(32, 6, 5);
  }, RIM), e.x + jig, e.y);
  if (e.c > 0) {
    // 縮み具合。金が満ちたら、軽くなる合図
    c.fillStyle = fade(PAL.ink, 0.8);
    c.fillRect(e.x + 6, base + 3, 52, 6);
    c.fillStyle = e.c >= 30 ? (sin(k.time * 20) > 0 ? '#ffffff' : PAL.gold) : PAL.orange;
    c.fillRect(e.x + 7, base + 4, (50 * e.c) / 30, 4);
  }
}));
// ── 鍋のふた ──
const futa = (w: number, h: number) => spr(`szfuta${w}`, -5, -26, w + 5, h + 5, () => {
  plank(0, 0, w, h, { base: '#b9824a', dark: '#6f4524', light: '#e6b67c', seed: 9 });
  for (let x = 60; x < w; x += 120) flat(rr(x, 2, 7, h - 4, 2), '#6f4524');
  slab(w / 2 - 60, -22, 120, 20, 7, '#8c5a30', '#573418', '#c98f56', 3, 1.4);
}, RIM);
registerEntLook('sz_futa', (c, e, _d, k, layer) => {
  if (layer !== (e.st ? 'front' : 'mid')) return;
  if (!e.st) {
    put(c, futa(e.w, e.h), e.x, e.y);
    return;
  }
  const t = e.tb + k.v.a;
  if (t > 170) return;
  // 破れた穴から、光がふき出す
  const u = 1 - t / 60;
  if (u > 0) {
    c.save();
    c.translate(e.hx, e.y + e.h);
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.27 + sin(k.time * 3 + i) * 0.04;
      const L = 420 * (1 - u * u * u);
      c.fillStyle = fade(i % 2 ? PAL.goldL : PAL.paperL, 0.55 * u);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(sin(a - 0.07) * L, -Math.cos(a) * L);
      c.lineTo(sin(a + 0.07) * L, -Math.cos(a) * L);
      c.fill();
    }
    c.restore();
  }
  // ふたは、まっぷたつに割れて飛んでいく
  for (const d of [-1, 1]) {
    const x0 = d < 0 ? e.x : e.hx;
    const w = d < 0 ? e.hx - e.x : e.x + e.w - e.hx;
    if (w < 8) continue;
    c.save();
    c.translate(x0 + w / 2 + d * t * 2.4, e.y + e.h / 2 - t * 10 + t * t * 0.13);
    c.rotate(d * t * 0.024);
    c.beginPath();
    c.rect(-w / 2 - (d < 0 ? 6 : 0), -30, w + 6, e.h + 40);
    c.clip();
    put(c, futa(e.w, e.h), e.x - x0 - w / 2, -e.h / 2);
    c.restore();
  }
});
// ── 投球線 ──
registerEntLook('sz_sen', only('mid', (c, e, d, k) => {
  const on = k.s.h.some((h) => !h.gone && h.size === 1 && h.x < e.x + e.w && h.x + h.w > e.x && abs(h.y + h.h - e.y - e.h) < 6);
  const dir = d.dir ?? 1;
  c.save();
  c.translate(e.x, e.y + e.h);
  c.fillStyle = fade(PAL.goldL, on ? 0.8 : 0.45);
  c.fillRect(0, -4, e.w, 4);
  for (let i = 0; i < 3; i++) {
    const x = e.w / 2 + dir * (((k.time * 50 + i * 26) % 78) - 39);
    c.fillStyle = on ? PAL.gold : PAL.paperL;
    c.strokeStyle = fade(PAL.ink, 0.6);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - dir * 6, -22);
    c.lineTo(x + dir * 6, -15);
    c.lineTo(x - dir * 6, -8);
    c.closePath();
    c.stroke();
    c.fill();
  }
  c.restore();
}));
// ── 行司と秤 ──
registerEntLook('sz_hakari', only('mid', (c, e, _d, k) => {
  c.save();
  c.translate(e.x, e.y);
  if (e.open > 0) c.globalAlpha = 0.45;
  put(c, spr('szhakari', -5, -5, 101, 26, () => {
    plank(0, 0, 96, 14, { base: '#c98a4e', dark: '#7d4c28', light: '#f0c088', seed: 3 });
    slab(28, 12, 40, 12, 3, PAL.gold, PAL.goldD, PAL.goldL, 2, 1);
  }, RIM), 0, e.open > 0 ? 26 : 0);
  c.globalAlpha = 1;
  text(c, e.kg ? `${e.kg}` : '乗れ', 48, 19 + (e.open > 0 ? 26 : 0), { size: 13, align: 'center', base: 'middle', color: e.ok ? PAL.leafD : PAL.ink });
  if (e.ok) glowAt(c, PAL.leaf, 48, -4, 60 + sin(k.time * 8) * 3, 0.5);
  c.restore();
}));
registerEntLook('sz_gyoji', only('mid', (c, e, d, k) => {
  const x = e.x + T;
  const y = e.gy;
  const talk = e.ph === 2;
  putAt(c, spr('szgyoji', -34, -74, 34, 5, () => {
    // 烏帽子をかぶった行司のおにぎり
    face(poly(-20, 0, 20, 0, 25, -14, 6, -44, -6, -44, -25, -14), PAL.rice, PAL.riceD, '#ffffff', 3, 1.4);
    slab(-22, -16, 44, 16, 4, PAL.purple, PAL.purpleD, PAL.purpleL, 3, 1.4);
    face(poly(-12, -42, 12, -42, 8, -68, -4, -70), PAL.ink, '#120b16', '#4c3f57', 2, 1);
    flat(circle(-6, -26, 2.2), PAL.ink);
    flat(circle(6, -26, 2.2), PAL.ink);
    wire([-4, -20, 0, -18, 4, -20], PAL.ink, 1.8);
  }, RIM), x, y, talk ? sin(k.time * 14) * 0.05 : 0, 1);
  // 軍配
  putAt(c, spr('szgunbai', -14, -34, 14, 14, () => { wire([0, 12, 0, -4], '#5a3522', 4); face(rr(-11, -30, 22, 27, 9), PAL.red, PAL.redD, PAL.redL, 2.4, 1.2); inner(circle(0, -17, 5.6), PAL.gold); }, RIM), x + 28, y - 24, e.ph === 1 ? sin(k.time * 10) * 0.4 : talk ? -0.3 : 0.5, 1);
  const cards = d.cards as [number, number][] | undefined;
  const now = cards?.[e.n];
  // 秤に乗るまでは、1枚目の札を下げて見せておく(何をする所か、先に分かるように)
  const pre = e.ph === 0 && !e.st ? cards?.[0] : undefined;
  if (pre) for (const j of [0, 1]) {
    c.save();
    c.translate(x + (j ? 1 : -1) * 144, y - 84 + sin(k.time * 3 + j) * 2);
    c.scale(0.8, 0.8);
    c.globalAlpha = 0.92;
    put(c, spr('szkado', -36, -46, 36, 46, () => { slab(-32, -42, 64, 84, 8, PAL.paper, PAL.paperD, PAL.paperL, 3, 1.4); slab(-32, -42, 64, 9, 4, PAL.red, PAL.redD, PAL.redL, 1.6, 0.8); }, RIM), 0, 0);
    drawHero(c, { who: j as 0 | 1, x: 0, y: 34, face: j ? -1 : 1, scale: (SIZE_BOX[pre[j] + 1][1] / HERO_H) * 0.84, act: 'idle', t: k.time, vx: 0, vy: 0 });
    c.restore();
  }
  if (talk && now) for (const j of [0, 1]) {
    // 次の体格の札(左の秤 / 右の秤)。影絵で大きさを見せる
    const cx = x + (j ? 44 : -44);
    const cy = y - 118;
    const pop = clamp(((d.times?.[e.n] ?? 100) - e.tm) / 6, 0, 1);
    c.save();
    c.translate(cx, cy);
    c.scale(pop, pop);
    put(c, spr('szkado', -36, -46, 36, 46, () => { slab(-32, -42, 64, 84, 8, PAL.paper, PAL.paperD, PAL.paperL, 3, 1.4); slab(-32, -42, 64, 9, 4, PAL.red, PAL.redD, PAL.redL, 1.6, 0.8); }, RIM), 0, 0);
    drawHero(c, { who: (e.lh >= 0 ? (j ? 1 - e.lh : e.lh) : j) as 0 | 1, x: 0, y: 34, face: j ? -1 : 1, scale: (SIZE_BOX[now[j] + 1][1] / HERO_H) * 0.84, act: 'idle', t: k.time, vx: 0, vy: 0 });
    c.restore();
  }
  if (talk) {
    const u = e.tm / (d.times?.[e.n] ?? 100);
    c.fillStyle = PAL.ink;
    c.fillRect(x - 42, y - 172, 84, 10);
    c.fillStyle = u < 0.35 && sin(k.time * 24) > 0 ? PAL.red : PAL.gold;
    c.fillRect(x - 40, y - 170, 80 * u, 6);
  }
}));
