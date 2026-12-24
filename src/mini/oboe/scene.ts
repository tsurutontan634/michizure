// おぼえ太鼓の舞台の絵。夕焼けの空と櫓、娘太鼓「おたえ」、巻物、幕の内の包み。動かない物は焼いておく
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { bow, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { cut, glow } from '../matsuri.ts';
import type { C2D } from '../matsuri.ts';
import { cross, mark } from '../taiko.ts';

export const CX = 480; // 太鼓の中心。腕の絵(taiko.ts の stick)が狙う所と同じ
export const CY = 356;
export const FLOOR = 474;
export const COL = [PAL.michi, PAL.zure, PAL.purple];
export const DARK = [PAL.michiD, PAL.zureD, PAL.purpleD];
export const NUM = '一二三四五六七八九十';
export const num = (n: number): string => (n <= 10 ? NUM[n - 1] : '十' + NUM[n - 11]);
/** 巻物1本の大きさ */
export const W = 168;
export const H = 44;
const MW = 38; // 1マスの幅
export const slotX = (i: number): number => CX + ((i & 3) - 1.5) * 178;
export const slotY = (i: number): number => 116 + (i >> 2) * 53;
export const cellX = (j: number): number => (j - 1.5) * MW;

/** 梅の花 */
export function plum(c: C2D, x: number, y: number, r: number, col: string = PAL.pink, rot = 0): void {
  if (r < 0.5) return;
  const petal = (k: C2D) => {
    for (let i = 0; i < 5; i++) {
      const g = rot + i * 1.2566 - 1.5708;
      const px = x + Math.cos(g) * r * 0.56;
      const py = y + Math.sin(g) * r * 0.56;
      k.moveTo(px + r * 0.46, py);
      k.arc(px, py, r * 0.46, 0, 7);
    }
  };
  cut(c, petal, col, { edge: Math.max(1.5, r * 0.14), dark: mix(col, PAL.ume, 0.35), k: r * 0.14 });
  c.fillStyle = PAL.gold;
  c.beginPath();
  c.arc(x, y, r * 0.24, 0, 7);
  c.fill();
}

let art: { px: number; back: HTMLCanvasElement; stage: HTMLCanvasElement; drum: HTMLCanvasElement; lamp: HTMLCanvasElement } | null = null;
whenLost(() => (art = null));
export function scene(px: number) {
  if (art?.px === px) return art;
  return (art = {
    px,
    back: bake(960, 440, px, sky),
    stage: bake(960, 180, px, stage),
    drum: bake(300, 270, px, body),
    lamp: bake(40, 48, px, (c) => {
      cut(c, (k) => k.ellipse(20, 24, 12.5, 15, 0, 0, 7), PAL.orange, { edge: 2, light: PAL.goldL, dark: PAL.michiD, k: 5, kl: 3 });
      c.strokeStyle = fade(PAL.woodX, 0.28);
      c.lineWidth = 1.2;
      c.beginPath();
      for (const q of [-7, 0, 7]) { c.moveTo(20 - 11 + Math.abs(q) * 0.25, 24 + q); c.quadraticCurveTo(20, 27 + q, 31 - Math.abs(q) * 0.25, 24 + q); }
      c.stroke();
      c.fillStyle = PAL.ink;
      c.fillRect(14, 7, 12, 4);
      c.fillRect(14, 37, 12, 4);
    }),
  });
}

/** 夕焼け。色紙を重ねた空、沈む日、霞、山、町の屋根 */
function sky(c: C2D): void {
  const band = ['#5a3a86', '#8a4590', '#c2547f', '#ea7564', '#f79a55', '#ffc56b'];
  c.fillStyle = band[0];
  c.fillRect(0, 0, 960, 440);
  for (let i = 1; i < band.length; i++) {
    const y = 20 + i * 52;
    const p = (k: C2D) => {
      k.moveTo(-10, 450);
      k.lineTo(-10, y);
      for (let x = 0; x <= 960; x += 120) k.quadraticCurveTo(x + 30, y - 16 + hash(i, x) * 20, x + 120, y + (hash(x, i) - 0.5) * 12);
      k.lineTo(1100, 450);
    };
    c.save();
    c.translate(0, -5);
    c.fillStyle = fade(PAL.ink, 0.12);
    c.beginPath(); p(c); c.fill();
    c.restore();
    c.fillStyle = band[i];
    c.beginPath(); p(c); c.fill();
  }
  // 沈む日。太鼓の後光になる
  glow(c, CX, 306, 330, PAL.goldL, 0.55);
  cut(c, (k) => k.arc(CX, 306, 152, 0, 7), '#ffdf8e', { edge: 5, dark: '#ffcf6e', k: 16 });
  // 霞
  const kasumi = (x: number, y: number, w: number, col: string) => {
    cut(c, (k) => { k.roundRect(x, y, w, 18, 9); k.roundRect(x + w * 0.22, y + 15, w * 0.62, 16, 8); k.roundRect(x - w * 0.12, y + 28, w * 0.55, 14, 7); }, col, { edge: 0 });
  };
  kasumi(150, 252, 190, fade(PAL.paperL, 0.34));
  kasumi(640, 266, 230, fade(PAL.paperL, 0.34));
  kasumi(-40, 196, 180, fade(PAL.paperL, 0.2));
  kasumi(800, 188, 190, fade(PAL.paperL, 0.2));
  // 山
  const ridge = (y: number, amp: number, seed: number, col: string, dark: string) =>
    cut(c, (k) => {
      k.moveTo(-20, 460);
      k.lineTo(-20, y);
      for (let i = 0; i < 6; i++) k.quadraticCurveTo(i * 176 + 60, y - amp * (0.4 + hash(i, seed)), i * 176 + 156, y + hash(i, seed + 3) * 12);
      k.lineTo(1100, 460);
      k.closePath();
    }, col, { edge: 3, dark, k: 10, rim: fade(PAL.paperL, 0.55) });
  ridge(322, 84, 4, '#a8527f', '#8c4377');
  ridge(350, 56, 9, '#743d74', '#5c316a');
  // 町の屋根と、火の入った窓
  for (let i = 0; i < 13; i++) {
    const x = i * 78 - 10 + hash(i, 2) * 20;
    const y = 352 + hash(i, 6) * 18;
    const w = 40 + hash(i, 7) * 16;
    c.fillStyle = '#40275a';
    c.fillRect(x - w * 0.74, y + 12, w * 1.48, 90);
    c.fillStyle = PAL.lantern;
    c.fillRect(x - 12, y + 20, 9, 12);
    c.fillRect(x + 4, y + 20, 9, 12);
    cut(c, (k) => { k.moveTo(x - w, y + 16); k.quadraticCurveTo(x - w * 0.5, y + 8, x - w * 0.42, y - 8); k.lineTo(x + w * 0.42, y - 8); k.quadraticCurveTo(x + w * 0.5, y + 8, x + w, y + 16); k.closePath(); }, '#553270', { edge: 0, light: '#7d4a86', dark: '#40275a', k: 5, kl: 3 });
  }
  // 帰るカラス
  c.strokeStyle = PAL.ink;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  for (const [x, y, z] of [[170, 232, 1], [205, 218, 0.7], [738, 236, 0.9]]) { c.moveTo(x - 13 * z, y - 5 * z); c.quadraticCurveTo(x - 5 * z, y - 7 * z, x, y); c.quadraticCurveTo(x + 5 * z, y - 7 * z, x + 13 * z, y - 5 * z); }
  c.stroke();
}

/** 櫓の床と、藍白の幕、丸太の手すり */
function stage(c: C2D): void {
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i & 1 ? PAL.paper : PAL.indigo;
    c.fillRect(i * 60, 0, 61, 62);
    c.fillStyle = 'rgba(40,20,60,0.16)';
    c.fillRect(i * 60 + 43, 0, 17, 62);
  }
  cut(c, (k) => k.roundRect(-10, -4, 980, 12, 6), PAL.woodL, { edge: 2.5, dark: PAL.wood, k: 4 });
  cut(c, (k) => { k.moveTo(-10, 56); k.lineTo(970, 56); k.lineTo(970, 120); k.lineTo(-10, 120); }, '#c98a54', { edge: 4, light: '#e0a76b', dark: PAL.wood, k: 6, kl: 4 });
  c.strokeStyle = fade(PAL.woodD, 0.4);
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i <= 14; i++) { c.moveTo(480 + (i - 7) * 66, 58); c.lineTo(480 + (i - 7) * 84, 118); }
  c.stroke();
  // 床の前。青海波の板
  c.fillStyle = PAL.indigoD;
  c.fillRect(0, 118, 960, 62);
  c.lineWidth = 2;
  for (let r = 0; r < 3; r++) for (let i = -1; i < 33; i++) {
    const x = i * 30 + (r & 1) * 15;
    const y = 146 + r * 14;
    c.fillStyle = PAL.indigoD;
    c.strokeStyle = fade(PAL.indigoL, 0.4);
    c.beginPath(); c.arc(x, y, 15, Math.PI, 0); c.fill(); c.stroke();
    c.beginPath(); c.arc(x, y, 8, Math.PI, 0); c.stroke();
  }
  c.fillStyle = PAL.gold;
  c.fillRect(0, 118, 960, 4);
}

/** 娘太鼓の胴。藍色に金のびょう */
function body(c: C2D): void {
  c.translate(150, 118);
  for (const q of [-1, 1]) cut(c, (k) => { k.moveTo(q * 34, 40); k.lineTo(q * 58, 40); k.quadraticCurveTo(q * 78, 104, q * 122, 108); k.lineTo(q * 118, 124); k.lineTo(q * 84, 124); k.closePath(); }, PAL.red, { dark: PAL.redD, light: PAL.redL, k: 6, kl: 3 });
  cut(c, (k) => k.roundRect(-128, 114, 256, 22, 6), PAL.red, { dark: PAL.redD, light: PAL.redL, k: 7, kl: 3 });
  cut(c, (k) => k.ellipse(0, 0, 113, 113, 0, 0, 7), PAL.indigo, { edge: 5, dark: PAL.indigoD, light: PAL.indigoL, k: 12, kl: 5 });
  for (let i = 0; i < 12; i++) {
    const g = (i / 12) * 6.2832 + 0.26;
    plum(c, Math.cos(g) * 105, Math.sin(g) * 105, 7, PAL.goldL, g);
  }
  cut(c, (k) => k.ellipse(0, 0, 97, 97, 0, 0, 7), PAL.paperL, { edge: 0, dark: PAL.paper, k: 12 });
  c.strokeStyle = fade(PAL.indigoL, 0.35);
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 85, 0, 7);
  c.stroke();
}

export type Face = 'normal' | 'happy' | 'shut' | 'sing' | 'shock' | 'think';
/** 娘太鼓「おたえ」。look 目の向き、sq つぶれ */
export function drum(v: View, look: number, sq: number, m: Face): void {
  const c = v.c;
  c.save();
  c.translate(CX, CY);
  c.scale(1 + sq * 0.07, 1 - sq * 0.05);
  c.drawImage(scene(v.px).drum, -150, -118, 300, 270);
  // 頭の蝶結び
  bow(c, 0, -104, 74 + sq * 10, { color: PAL.ume, dark: PAL.umeD, tail: 0, edge: PAL.paperL });
  for (const q of [-1, 1]) plum(c, q * 58, 20, 13, PAL.pink, v.time * 0.5 * q);
  c.strokeStyle = c.fillStyle = PAL.ink;
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = 5.5;
  const ex = look * 10;
  c.beginPath();
  if (m === 'shut') for (const q of [-1, 1]) { c.moveTo(q * 46, -28); c.lineTo(q * 24, -19); c.lineTo(q * 46, -10); }
  else if (m === 'happy') for (const q of [-1, 1]) { c.moveTo(q * 34 - 14, -14); c.quadraticCurveTo(q * 34, -36, q * 34 + 14, -14); }
  else {
    const up = m === 'think' ? -5 : 0;
    const blink = v.time % 3.3 < 0.12 ? 0.15 : 1;
    const r = m === 'shock' ? 7 : 11;
    for (const q of [-1, 1]) { c.moveTo(q * 34 + ex + r, -20 + up); c.ellipse(q * 34 + ex, -20 + up, r, (m === 'shock' ? 7 : 15) * blink, 0, 0, 7); }
    c.fill();
    c.fillStyle = PAL.paperL;
    c.beginPath();
    if (m !== 'shock' && blink === 1) for (const q of [-1, 1]) { c.moveTo(q * 34 + ex, -25 + up); c.arc(q * 34 + ex - 3, -26 + up, 4, 0, 7); }
    c.fill();
    // まつげ
    c.beginPath();
    c.lineWidth = 4;
    for (const q of [-1, 1]) for (const g of [0, 1]) { c.moveTo(q * 34 + ex + q * (9 - g * 3), -30 - g * 4 + up); c.lineTo(q * 34 + ex + q * (18 - g * 5), -36 - g * 6 + up); }
  }
  c.stroke();
  c.lineWidth = 5;
  c.fillStyle = PAL.umeD;
  c.beginPath();
  if (m === 'sing' || m === 'shock') {
    cut(c, (p) => p.ellipse(0, 34, m === 'sing' ? 13 : 16, 10 + (m === 'sing' ? sq * 12 : 6), 0, 0, 7), PAL.umeD, { edge: 0 });
  } else if (m === 'happy') cut(c, (p) => p.ellipse(0, 26, 22, 20, 0, 0, Math.PI), PAL.umeD, { edge: 0 });
  else if (m === 'think') { c.moveTo(-9, 34); c.quadraticCurveTo(0, 26, 9, 34); c.stroke(); }
  else { c.moveTo(-13, 27); c.quadraticCurveTo(-7, 36, 0, 28); c.quadraticCurveTo(7, 36, 13, 27); c.stroke(); }
  c.restore();
}

/** 櫓の柱と梁と、提灯の列。beat は 0〜1 */
export function yagura(v: View, beat: number, lit: number): void {
  const c = v.c;
  const A = scene(v.px);
  // 提灯の列。柱から柱へたるむ
  for (const q of [-1, 1]) {
    c.strokeStyle = PAL.woodX;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(CX + q * 432, 214);
    c.quadraticCurveTo(CX + q * 290, 306, CX + q * 150, 228);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.6) / 6;
      const x = CX + q * lerp(lerp(432, 290, u), lerp(290, 150, u), u);
      const y = lerp(lerp(214, 306, u), lerp(306, 228, u), u);
      const on = (i + (q < 0 ? 0 : 1)) & 1 ? beat : 1 - beat;
      glow(c, x, y + 20, 42, PAL.glow, 0.22 + 0.3 * on * lit);
      c.drawImage(A.lamp, x - 20, y - 5 + Math.sin(v.time * 2 + i) * 1.5, 40, 48);
    }
  }
  for (const q of [-1, 1]) {
    const x = CX + q * 446;
    cut(c, (k) => k.roundRect(x - 13, 58, 26, 420, 4), PAL.woodL, { edge: 3.5, dark: PAL.wood, k: 8 });
    // 巻いた布
    c.save();
    c.beginPath();
    c.rect(x - 13, 100, 26, 372);
    c.clip();
    c.fillStyle = PAL.paperL;
    c.fillRect(x - 13, 230, 26, 130);
    c.strokeStyle = PAL.indigo;
    c.lineWidth = 12;
    c.beginPath();
    for (let i = 0; i < 6; i++) { c.moveTo(x - 20, 246 + i * 26); c.lineTo(x + 20, 226 + i * 26); }
    c.stroke();
    c.restore();
  }
  cut(c, (k) => k.roundRect(-20, 62, 1000, 22, 5), PAL.woodL, { edge: 3.5, dark: PAL.wood, light: PAL.strawL, k: 7, kl: 3, drop: 5 });
}

/** 3つの提灯。消えると灰色になって、ひもが揺れる。age は消えてからのフレーム */
export function lamps(v: View, left: number, age: number): void {
  const c = v.c;
  for (let i = 0; i < 3; i++) {
    const on = i < left;
    const x = CX + (i - 1) * 66;
    const now = i === left && age < 60;
    const sway = now ? Math.sin(age * 0.5) * 0.3 * Math.exp(-age / 18) : Math.sin(v.time * 1.6 + i) * 0.03;
    c.save();
    c.translate(x, 6);
    c.rotate(sway);
    const k = on ? 1 : now ? 1 - smooth(clamp(age / 8, 0, 1)) : 0;
    if (k > 0) glow(c, 0, 32, 58, PAL.glow, 0.6 * k);
    cut(c, (p) => p.ellipse(0, 32, 22, 25, 0, 0, 7), mix('#6f6478', PAL.redL, k), { edge: 2.5, dark: mix('#514760', PAL.red, k), light: k > 0.5 ? PAL.goldL : undefined, k: 8, kl: 4 });
    c.fillStyle = PAL.ink;
    c.fillRect(-10, 4, 20, 6);
    c.fillRect(-10, 54, 20, 6);
    text(c, 'おぼえ'[i], 0, 33, { size: 25, font: 'head', align: 'center', base: 'middle', color: k > 0.5 ? PAL.paperL : fade(PAL.paperL, 0.4) });
    c.restore();
    if (now && age < 40) {
      c.fillStyle = fade(PAL.paperL, 0.5 * (1 - age / 40));
      c.beginPath();
      for (let j = 0; j < 3; j++) c.arc(x + Math.sin(age * 0.2 + j * 2) * 8, 6 - age * 0.3 + j * 7 + 12, 5 + age * 0.12, 0, 7);
      c.fill();
    }
  }
}

export interface Maki {
  /** 0=巻いてある 1=開いている */
  open: number;
  by: number;
  no: string;
  notes?: readonly number[];
  hits?: readonly number[];
  /** いま打っているマス(小数) */
  cur?: number;
  curCol?: string;
  /** 太鼓が鳴らしている */
  ring?: boolean;
  z?: number;
  flower?: number;
  /** 通し。[ミチが打った, ヅレが打った] */
  sh?: [readonly number[], readonly number[]];
  gold?: boolean;
  tilt?: number;
}
/** 節の巻物。巻いてあると、番号と、作った人の色の帯だけが見える */
export function maki(v: View, x: number, y: number, o: Maki): void {
  const c = v.c;
  const w = lerp(26, W, o.open);
  const h = H;
  c.save();
  c.translate(x, y);
  if (o.tilt) c.rotate(o.tilt);
  if (o.z) c.scale(o.z, o.z);
  if (o.open < 0.98) {
    // つるす紐
    c.strokeStyle = PAL.woodX;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -h / 2 - 12);
    c.lineTo(0, -h / 2);
    c.stroke();
  }
  if (o.open > 0.02) {
    c.fillStyle = PAL.shadow;
    c.fillRect(-w / 2 + 3, -h / 2 + 6, w, h);
    c.fillStyle = o.gold ? '#fff3c4' : PAL.paperL;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = COL[o.by];
    c.fillRect(-w / 2, -h / 2, w, 4);
    c.fillRect(-w / 2, h / 2 - 4, w, 4);
    c.save();
    c.beginPath();
    c.rect(-w / 2, -h / 2 - 14, w, h + 28);
    c.clip();
    for (let j = 0; j < 4; j++) {
      const cx = cellX(j);
      if (!(j & 1)) { c.fillStyle = fade(PAL.paperD, 0.45); c.fillRect(cx - MW / 2 + 1, -h / 2 + 5, MW - 2, h - 10); }
      c.fillStyle = fade(PAL.paperX, 0.8);
      c.beginPath(); c.arc(cx, 0, 2.5, 0, 7); c.fill();
      const age = o.cur === undefined ? 9 : o.cur - j;
      const k = o.notes?.[j] ?? 0;
      const e = o.hits?.[j] ?? 0;
      if (k) {
        const on = age >= 0 && age < 1 ? 1 - age : 0;
        if (o.ring && on) glow(c, cx, 0, 30, PAL.gold, 0.9 * on);
        const a = !!o.sh?.[0][j];
        const b = !!o.sh?.[1][j];
        if (a && b) glow(c, cx, 0, 28, PAL.gold, 0.9);
        mark(c, cx, 0, 14.5 + (o.ring || (a && b) ? 5 * on : 0), k, o.sh && age > 0.8 && !(a && b) ? 0.55 : 0);
        c.lineWidth = 4;
        for (const [hit, col, g0] of [[a, PAL.michi, Math.PI / 2], [b, PAL.zure, -Math.PI / 2]] as const) {
          if (!hit) continue;
          c.strokeStyle = col;
          c.beginPath();
          c.arc(cx, 0, 18.5, g0 + 0.15, g0 + Math.PI - 0.15);
          c.stroke();
        }
      }
      if (e >= 3) cross(c, cx + (k ? 9 : 0), k ? 9 : 0, 11, PAL.red);
    }
    if (o.cur !== undefined && o.cur > -0.6 && o.cur < 3.6) {
      const cx = cellX(o.cur);
      const col = o.curCol ?? PAL.goldD;
      c.fillStyle = fade(col, 0.22);
      c.fillRect(cx - 9, -h / 2, 18, h);
      c.fillStyle = col;
      c.fillRect(cx - 2, -h / 2, 4, h);
      c.beginPath(); c.moveTo(cx - 9, -h / 2 - 5); c.lineTo(cx + 9, -h / 2 - 5); c.lineTo(cx, -h / 2 + 7); c.fill();
    }
    c.restore();
    for (const q of [-1, 1]) cut(c, (k) => k.roundRect(q * (w / 2 + 3) - 5, -h / 2 - 6, 10, h + 12, 4), COL[o.by], { edge: 2.5, dark: DARK[o.by], k: 3 });
  }
  if (o.open < 0.5) {
    const s = 1 - o.open * 2;
    c.globalAlpha *= smooth(clamp(s * 1.6, 0, 1));
    for (const q of [-1, 1]) cut(c, (k) => k.roundRect(-5, q * (h / 2 + 2) - 5, 10, 10, 3), PAL.woodD, { edge: 2 });
    cut(c, (k) => k.roundRect(-19, -h / 2, 38, h, 9), PAL.paper, { edge: 3, dark: PAL.paperD, light: PAL.paperL, k: 8, kl: 4, drop: 3 });
    c.fillStyle = fade(PAL.paperX, 0.6);
    c.fillRect(9, -h / 2 + 4, 2, h - 8);
    cut(c, (k) => k.rect(-20, -13, 40, 26), COL[o.by], { edge: 0, dark: DARK[o.by], k: 4 });
    text(c, o.no, 0, 1, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: 36 });
    c.globalAlpha = 1;
  }
  c.restore();
}
/** 新しい節を置く、からの場所 */
export function blank(v: View, x: number, y: number, hot: number): void {
  const c = v.c;
  c.save();
  c.translate(x, y);
  c.setLineDash([8, 6]);
  c.lineDashOffset = -v.time * 14;
  c.lineWidth = 3;
  c.strokeStyle = fade(PAL.paperL, 0.5 + 0.5 * hot);
  c.fillStyle = fade(PAL.ink, 0.22);
  c.beginPath();
  c.roundRect(-W / 2 + 14, -H / 2 + 3, W - 28, H - 6, 9);
  c.fill();
  c.stroke();
  c.restore();
  text(c, 'つぎの節', x, y + 1, { size: 19, font: 'head', align: 'center', base: 'middle', color: fade(PAL.paperL, 0.6 + 0.4 * hot) });
}
/** 幕の内。頭の4節をくるんだ風呂敷。k は 0〜1 で包み終わる */
export function bento(v: View, y: number, k: number): void {
  if (k <= 0) return;
  const c = v.c;
  c.save();
  c.translate(CX, y);
  c.scale(0.7 + 0.3 * k, k < 1 ? 0.5 + 0.5 * k : 1);
  c.globalAlpha = clamp(k * 2, 0, 1);
  cut(c, (p) => { p.moveTo(-186, 20); p.quadraticCurveTo(-190, -12, -150, -18); p.lineTo(150, -18); p.quadraticCurveTo(190, -12, 186, 20); p.quadraticCurveTo(0, 28, -186, 20); p.closePath(); }, PAL.leafD, { edge: 3.5, dark: PAL.pine, light: PAL.leaf, k: 8, kl: 4, drop: 4 });
  // 唐草
  c.strokeStyle = fade(PAL.paperL, 0.65);
  c.lineWidth = 2.5;
  c.beginPath();
  for (const x of [-150, -112, 112, 150]) { c.moveTo(x - 12, 8); c.bezierCurveTo(x - 12, -14, x + 12, -14, x + 10, 0); c.bezierCurveTo(x + 8, 9, x - 4, 6, x, -1); }
  c.stroke();
  for (const q of [-1, 1]) cut(c, (p) => { p.moveTo(0, -18); p.quadraticCurveTo(q * 16, -40, q * 34, -30); p.quadraticCurveTo(q * 26, -16, 0, -14); p.closePath(); }, PAL.leafD, { edge: 3, dark: PAL.pine, k: 4 });
  text(c, '幕の内 一〜四', 0, 3, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
  c.restore();
}
