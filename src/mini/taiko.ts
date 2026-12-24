// 縁日「まねっこ太鼓・売り太鼓に買い太鼓」。相方がその場で作ったリズムを、そのまま打ち返す。
import { registerSfx } from '../audio/index.ts';
import { PAL, bake, fade, hash, mix, whenLost } from '../art/ink.ts';
import { registerPart } from '../art/parts.ts';
import { bubble, keycap, text, vtext } from '../art/ui.ts';
import { clamp, lerp, smooth } from '../core/dmath.ts';
import { BTN } from '../core/types.ts';
import type { ModeResult, View } from '../core/types.ts';
import { LAG_C } from './beat.ts';
import { banner, cue, drawPops, fair, hero, hudScore, pop, shade, snd } from './kit.ts';
import { arm, burst, chochin, crowd, cut, glow, maku, warm } from './matsuri.ts';
import { keyOf } from '../game/labels.ts';
import { registerMini } from './reg.ts';
import { CELL, BAR, NOTICE, SONG_IN, HARD, DARE, MEDAL, kinds, round, step, result, create } from './taiko/rule.ts';
import type { S } from './taiko/rule.ts';

// ───────── 絵 ─────────
const CX = 480; // 大太鼓の中心
const CY = 356;
const CR = 98;
const FLOOR = 474;
const HX = [230, 730]; // ミチは左、ヅレは右で、ずっとそのまま
const HS = 4.1;
const COL = [PAL.michi, PAL.zure];
const DARK = [PAL.michiD, PAL.zureD];
const WORD = ['', 'ドン', 'カッ', 'ヨッ'];
const NC = ['', PAL.red, PAL.indigoL, PAL.gold];
const ND = ['', PAL.redD, PAL.indigo, PAL.goldD];
const CW = 76; // 巻物の1マス
const CH = 56;
const SY = 90; // 巻物の上の端

const head = (c: CanvasRenderingContext2D) => (s: string, x: number, y: number, size: number, col: string) => {
  text(c, s, x, y, { size, font: 'head', align: 'center', base: 'middle', color: col });
};
export const back = (u: number) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
/** マスの中心 */
const cellX = (i: number) => CX + ((i % BAR) - 3.5) * CW;
const cellY = (i: number) => SY + 14 + CH / 2 + Math.floor(i / BAR) * CH;

let props: { px: number; drum: HTMLCanvasElement; stage: HTMLCanvasElement } | null = null;
whenLost(() => (props = null));
function art(px: number) {
  if (props?.px === px) return props;
  return (props = {
    px,
    drum: bake(300, 270, px, (c) => {
      c.translate(150, 118);
      // 台
      for (const q of [-1, 1]) {
        cut(c, (k) => { k.moveTo(q * 34, 40); k.lineTo(q * 58, 40); k.lineTo(q * 118, 122); k.lineTo(q * 88, 122); k.closePath(); }, PAL.wood, { dark: PAL.woodD, light: PAL.woodL, k: 6, kl: 3 });
      }
      cut(c, (k) => k.roundRect(-128, 116, 256, 20, 5), PAL.wood, { dark: PAL.woodD, light: PAL.woodL, k: 7, kl: 3 });
      // 胴と、びょう
      cut(c, (k) => k.ellipse(0, 0, 113, 113, 0, 0, 7), '#8e2b35', { edge: 5, dark: '#5f1a2c', light: '#c4504a', k: 12, kl: 5 });
      for (let i = 0; i < 24; i++) {
        const g = (i / 24) * 6.2832;
        cut(c, (k) => k.arc(Math.cos(g) * 105, Math.sin(g) * 105, 4.6, 0, 7), PAL.gold, { edge: 0, dark: PAL.goldD, k: 3 });
      }
      cut(c, (k) => k.ellipse(0, 0, CR, CR, 0, 0, 7), PAL.paper, { edge: 0, dark: PAL.paperD, k: 12 });
      c.strokeStyle = fade(PAL.paperX, 0.45);
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, CR - 13, 0, 7);
      c.stroke();
    }),
    stage: bake(960, 130, px, (c) => {
      cut(c, (k) => { k.moveTo(-10, 30); k.lineTo(970, 30); k.lineTo(970, 82); k.lineTo(-10, 82); }, PAL.woodL, { edge: 4, dark: PAL.wood, k: 6 });
      c.strokeStyle = fade(PAL.woodD, 0.45);
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i <= 16; i++) {
        c.moveTo(480 + (i - 8) * 56, 32);
        c.lineTo(480 + (i - 8) * 72, 82);
      }
      c.stroke();
      c.fillStyle = PAL.woodD;
      c.fillRect(0, 82, 960, 48);
      c.fillStyle = PAL.woodX;
      c.fillRect(0, 82, 960, 6);
    }),
  });
}

/** 音の印。dim は 0〜1 で薄く */
export function mark(c: CanvasRenderingContext2D, x: number, y: number, r: number, kind: number, dim = 0): void {
  const col = mix(NC[kind], PAL.paper, dim);
  const dark = mix(ND[kind], PAL.paper, dim);
  const o = { edge: 2.5, dark, k: r * 0.22, rim: dim ? fade(PAL.paperX, 0.8) : PAL.paperL };
  if (kind === 1) cut(c, (k) => k.arc(x, y, r, 0, 7), col, o);
  else if (kind === 2) cut(c, (k) => k.roundRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.3), col, o);
  else cut(c, (k) => {
    k.moveTo(x - r * 0.5, y + r * 0.6);
    k.lineTo(x - r * 0.75, y + r * 1.25);
    k.lineTo(x + r * 0.15, y + r * 0.78);
    k.ellipse(x, y - r * 0.04, r * 1.14, r * 0.86, 0, 1.4, 1.4 + 6.0);
  }, col, o);
  text(c, WORD[kind], x, y + (kind === 3 ? -1 : 1), { size: r * 0.82, font: 'head', align: 'center', base: 'middle', color: dim > 0.3 ? fade(PAL.ink, 0.5) : kind === 3 ? PAL.woodX : PAL.paperL });
}
export function cross(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.lineCap = 'round';
  for (const [w, s] of [[r * 0.62, PAL.paperL], [r * 0.34, col]] as const) {
    c.lineWidth = w;
    c.strokeStyle = s;
    c.beginPath();
    c.moveTo(x - r * 0.55, y - r * 0.55); c.lineTo(x + r * 0.55, y + r * 0.55);
    c.moveTo(x + r * 0.55, y - r * 0.55); c.lineTo(x - r * 0.55, y + r * 0.55);
    c.stroke();
  }
}

/** 巻物。中身は場面ごとに違う */
function makimono(v: View, s: S, T: number): void {
  const c = v.c;
  const t = T - s.t0;
  const song = s.ph >= 8;
  const rows = song ? 2 : s.L / BAR;
  const w = CW * BAR + 24;
  const grow = s.ph === 0 && s.rd === 4 ? smooth(clamp((t - 6) / 14, 0, 1)) : 1;
  const h = 28 + CH * (rows > 1 ? 1 + grow : 1);
  const x0 = CX - w / 2;
  c.fillStyle = PAL.shadow;
  c.fillRect(x0 + 4, SY + 8, w, h);
  c.fillStyle = PAL.paperL;
  c.fillRect(x0, SY, w, h);
  c.fillStyle = PAL.gold;
  c.fillRect(x0, SY + 3, w, 4);
  c.fillRect(x0, SY + h - 7, w, 4);
  c.save();
  c.beginPath();
  c.rect(x0, SY + 8, w, h - 16);
  c.clip();
  if (s.ph === 0) {
    // お題の予告。だれの番か、どの音が使えるか
    const cy = SY + h / 2;
    const nw = text(c, v.names[s.s], CX - 288, cy, { size: 34, font: 'head', base: 'middle', color: DARK[s.s], max: 150 });
    text(c, 'の出題', CX - 278 + nw, cy + 2, { size: 25, font: 'head', base: 'middle', color: PAL.ink });
    const n = kinds(s.rd);
    for (let k = 1; k <= n; k++) {
      const x = CX + 20 + (k - 1) * 104;
      const fresh = k === n && (s.rd === 2 || s.rd === 3 || s.rd >= 6);
      const z = fresh ? 1 + 0.08 * Math.sin(v.time * 12) : 1;
      keycap(c, keyOf('ABC'[k - 1], s.s), x, cy, { size: 27, align: 'right' });
      mark(c, x + 28, cy, 21 * z, k);
    }
  } else grid(v, s, T, song);
  c.restore();
  // 軸
  for (const q of [-1, 1]) {
    const x = CX + q * (w / 2 + 5);
    cut(c, (k) => k.roundRect(x - 5, SY - 13, 10, h + 26, 4), PAL.red, { edge: 2.5, dark: PAL.redD, k: 3 });
    cut(c, (k) => k.roundRect(x - 10, SY - 4, 20, h + 8, 6), PAL.paper, { edge: 3, dark: PAL.paperD, k: 6 });
  }
  // 左の札: いま何をする時間か
  const tag = ['', 'お題', 'お手本', '返し', '', '', '挑戦', '', '', '合奏', ''][s.ph];
  if (tag) {
    const col = s.ph === 1 || s.ph === 6 ? COL[s.s] : s.ph === 3 ? COL[1 - s.s] : s.ph === 2 ? PAL.goldD : PAL.purple;
    cut(c, (k) => k.roundRect(CX - w / 2 - 96, SY + h / 2 - 19, 78, 38, 8), col, { edge: 3, drop: 4 });
    text(c, tag, CX - w / 2 - 57, SY + h / 2 + 1, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: 70 });
  }
  // 右の札: 値段
  if (s.D && s.ph >= 2 && s.ph <= 7) {
    const k = s.ph === 2 ? back(clamp(t / 12, 0, 1)) : 1;
    c.save();
    c.translate(CX + w / 2 + 14, SY + 6);
    c.rotate(Math.sin(v.time * 2.4) * 0.05 + (1 - k) * 1.2);
    cut(c, (q) => { q.moveTo(8, 24); q.lineTo(46, 6); q.lineTo(84, 24); q.lineTo(84, 88); q.lineTo(8, 88); q.closePath(); }, PAL.goldL, { edge: 3, dark: PAL.gold, k: 6, drop: 4 });
    text(c, s.weak ? '半額' : s.D >= HARD ? '難題!' : 'お値段', 46, 37, { size: 15, font: 'head', align: 'center', base: 'middle', color: s.D >= HARD || s.weak ? PAL.redD : PAL.woodD });
    text(c, `${s.D * (s.weak ? 5 : 10)}`, 46, 64, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    c.restore();
  }
}
function grid(v: View, s: S, T: number, song: boolean): void {
  const c = v.c;
  const u = (T - s.go - LAG_C) / CELL; // いま打つマス(小数)
  const play = s.ph === 1 || s.ph === 3 || s.ph === 6 || s.ph === 9;
  const demo = s.ph === 2;
  const cur = demo ? (T - s.t0) / CELL : u;
  const notes = song ? s.song : s.note;
  // 合奏は1小節ごとに巻き上がる
  const bar = song ? clamp(Math.floor((cur + 0.5) / BAR), 0, 5) : 0;
  const roll = song && bar > 0 ? 1 - smooth(clamp((cur + 0.5 - bar * BAR) / 0.7, 0, 1)) : 0;
  const L = song ? BAR * 3 : s.L;
  const oy = roll * CH;
  for (let j = song && roll > 0 ? -BAR : 0; j < L; j++) {
    const i = j + bar * BAR;
    if (i < 0 || i >= notes.length) continue;
    const x = cellX(i);
    const y = SY + 14 + CH / 2 + Math.floor(j / BAR) * CH + oy;
    if (!(i & 1)) {
      c.fillStyle = fade(PAL.paperD, 0.5);
      c.fillRect(x - CW / 2 + 2, y - CH / 2 + 2, CW - 4, CH - 4);
    }
    c.fillStyle = fade(PAL.paperX, 0.7);
    c.beginPath();
    c.arc(x, y, i & 1 ? 2.5 : 4, 0, 7);
    c.fill();
    const k = notes[i];
    const age = cur - i;
    if (s.ph === 1 && k) {
      // 筆で書いたように、ぽんと現れる
      mark(c, x, y, 21 * (age < 1.2 ? 0.8 + 0.35 * Math.sin(clamp(age + 0.4, 0, 1.2) * 2.4) : 1), k);
      continue;
    }
    if (demo) {
      if (!k) continue;
      const on = age >= 0 && age < 1;
      if (on) glow(c, x, y, 44, PAL.gold, 0.8 * (1 - age));
      mark(c, x, y, on ? 21 + 8 * (1 - age) : 21, k);
      continue;
    }
    if (song) {
      if (!k) continue;
      const a = s.sh[0][i];
      const b = s.sh[1][i];
      const ha = a === 1 || a === 2;
      const hb = b === 1 || b === 2;
      if (ha && hb) glow(c, x, y, 40, PAL.gold, 0.7);
      mark(c, x, y, 20 + (age > 0 && age < 1 && ha ? 5 * (1 - age) : 0), k, age > 0.6 && !(ha && hb) ? 0.55 : 0);
      c.lineWidth = 5;
      for (const [hit, col, g0] of [[ha, PAL.michi, Math.PI / 2], [hb, PAL.zure, -Math.PI / 2]] as const) {
        if (!hit) continue;
        c.strokeStyle = col;
        c.beginPath();
        c.arc(x, y, 25, g0 + 0.15, g0 + Math.PI - 0.15);
        c.stroke();
      }
      continue;
    }
    // 返しと挑戦、その判定
    const h = s.hit[i];
    if (k) {
      if (h === 2) glow(c, x, y, 38, PAL.gold, 0.75);
      mark(c, x, y, h === 1 || h === 2 ? 21 + (age >= 0 && age < 1 ? 6 * (1 - age) : 0) : 20, k, h === 1 || h === 2 ? 0 : age > 0.6 ? 0.72 : 0.42);
      if (h === 2) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(x, y, 25, 0, 7);
        c.stroke();
      }
      if (h === 3 || (!h && age > 0.6)) cross(c, x + 15, y + 13, 13, PAL.red);
    } else if (h === 4) cross(c, x, y, 13, PAL.red);
  }
  // いまの位置
  if ((play || demo) && cur > -1 && cur < notes.length) {
    const q = Math.max(0, Math.floor(cur + 0.5));
    const row = song ? 0 : Math.floor(q / BAR);
    const x = CX + (cur - q + (q % BAR) - 3.5) * CW;
    const y = SY + 14 + CH / 2 + row * CH;
    const col = demo ? PAL.goldD : s.ph === 9 ? PAL.purple : s.ph === 3 ? COL[1 - s.s] : COL[s.s];
    c.fillStyle = fade(col, 0.2);
    c.fillRect(x - 13, y - CH / 2 + 1, 26, CH - 2);
    c.fillStyle = col;
    c.fillRect(x - 2.5, y - CH / 2, 5, CH);
    c.beginPath();
    c.moveTo(x - 11, y - CH / 2 - 2);
    c.lineTo(x + 11, y - CH / 2 - 2);
    c.lineTo(x, y - CH / 2 + 11);
    c.fill();
  }
}

/** 大太鼓の親父さん。look 目の向き、sq つぶれ、m 顔 */
function drum(v: View, look: number, sq: number, m: 'normal' | 'happy' | 'shut' | 'rasp' | 'sing' | 'doubt', k: number): void {
  const c = v.c;
  const A = art(v.px);
  c.save();
  c.translate(CX, CY);
  c.scale(1 + sq * 0.07, 1 - sq * 0.05);
  c.drawImage(A.drum, -150, -118, 300, 270);
  // ほっぺの巴
  for (const q of [-1, 1]) {
    c.fillStyle = PAL.red;
    c.save();
    c.translate(q * 60, 22);
    c.rotate(v.time * 0.6 * q);
    for (let i = 0; i < 3; i++) {
      c.rotate(2.0944);
      c.beginPath();
      c.arc(0, -6.6, 5.4, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(5.4, -6.6);
      c.quadraticCurveTo(7, 4, -3, 8);
      c.quadraticCurveTo(2, 2, -1, -5);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = c.fillStyle = PAL.ink;
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = 6;
  const ex = look * 9;
  c.beginPath();
  if (m === 'shut' || m === 'rasp') {
    for (const q of [-1, 1]) { c.moveTo(q * 46, -30); c.lineTo(q * 24, -20); c.lineTo(q * 46, -10); }
  } else if (m === 'happy') {
    for (const q of [-1, 1]) { c.moveTo(q * 35 - 14, -14); c.quadraticCurveTo(q * 35, -36, q * 35 + 14, -14); }
  } else {
    const blink = v.time % 3.7 < 0.12 ? 0.15 : 1;
    for (const q of [-1, 1]) {
      c.moveTo(q * 34 + ex + 9, -20);
      c.ellipse(q * 34 + ex, -20, m === 'doubt' && q > 0 ? 7 : 9, (m === 'doubt' && q > 0 ? 6 : 13) * blink, 0, 0, 7);
    }
    c.fill();
    c.beginPath();
  }
  if (m !== 'shut' && m !== 'happy') {
    const d = m === 'doubt' ? 7 : 0;
    c.moveTo(-50, -46 + d); c.lineTo(-22, -42 - d * 0.6);
    c.moveTo(50, -46 - d); c.lineTo(22, -42 - d * 0.6);
  }
  c.stroke();
  c.beginPath();
  if (m === 'happy' || m === 'sing') {
    const o = m === 'sing' ? 12 + sq * 14 : 22;
    cut(c, (p) => p.ellipse(0, 34, m === 'sing' ? 18 : 28, o, 0, m === 'happy' ? 0 : 0, m === 'happy' ? Math.PI : 7), PAL.umeD, { edge: 0 });
    c.fillStyle = PAL.umeL;
    c.beginPath();
    c.ellipse(0, 34 + o * 0.6, 13, o * 0.32, 0, 0, 7);
    c.fill();
  } else if (m === 'rasp') {
    const l = 48 + Math.sin(k * 2.2) * 10;
    const wag = Math.sin(k * 1.9) * 12;
    cut(c, (p) => { p.moveTo(-19, 28); p.bezierCurveTo(-24, 28 + l * 0.6, -20 + wag, 30 + l, wag, 30 + l); p.bezierCurveTo(20 + wag, 30 + l, 24, 28 + l * 0.6, 19, 28); p.closePath(); }, PAL.umeL, { edge: 3, dark: PAL.ume, k: 6 });
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-30, 25); c.quadraticCurveTo(0, 33, 30, 25);
    c.stroke();
  } else if (m === 'doubt') { c.moveTo(-14, 38); c.quadraticCurveTo(-4, 30, 4, 37); c.quadraticCurveTo(10, 42, 18, 34); c.stroke(); }
  else if (m === 'shut') { c.ellipse(0, 34, 10, 8, 0, 0, 7); c.fill(); }
  else { c.moveTo(-16, 32); c.quadraticCurveTo(0, 43, 16, 32); c.stroke(); }
  c.restore();
}

/** ばちを持った腕。hit 0〜1(1=面に当たっている)、kind 打つ音、n 左右の手 */
export function stick(v: View, who: 0 | 1, x: number, y: number, n: number, hit: number, kind: number, cheer: number): void {
  const c = v.c;
  const d = who ? -1 : 1;
  const sx = x + d * lerp(30 + n * 12, n ? 44 : -44, cheer);
  const sy = y - 62 + n * 10;
  const bob = Math.sin(v.time * 6.28 + n * 2) * 3;
  const h0 = { x: x + d * (74 + n * 22), y: y - 116 + n * 26 + bob };
  const a0 = -0.95 + n * 0.12;
  // 打つ所: ドン=面の内側 / カッ=ふち
  const to = kind === 2 ? { x: CX - d * 96, y: CY - 62 + n * 24 } : { x: CX - d * (48 - n * 12), y: CY + 8 + n * 26 };
  const a1 = kind === 2 ? 0.12 : 0.3;
  const len = 92;
  const h1 = { x: to.x - d * Math.cos(a1) * len, y: to.y - Math.sin(a1) * len };
  const hx = lerp(lerp(h0.x, h1.x, hit), x + d * (n ? 62 : -62), cheer);
  const hy = lerp(lerp(h0.y, h1.y, hit), y - 150 - n * 8 + bob * 2, cheer);
  const a = lerp(lerp(a0, a1, hit), -2.05 + n * 0.95, cheer);
  arm(c, sx, sy, (sx + hx) / 2, Math.max(sy, hy) + 22, hx, hy, 20, COL[who], DARK[who]);
  c.save();
  c.translate(hx, hy);
  c.scale(d, 1);
  c.rotate(a);
  cut(c, (k) => { k.moveTo(-26, -7); k.lineTo(len - 8, -5); k.quadraticCurveTo(len + 2, 0, len - 8, 5); k.lineTo(-26, 7); k.closePath(); }, PAL.woodL, { edge: 3, dark: PAL.wood, k: 4 });
  c.fillStyle = COL[who];
  c.fillRect(-24, -6.5, 12, 13);
  cut(c, (k) => k.arc(0, 0, 16, 0, 7), COL[who], { edge: 3.5, dark: DARK[who], k: 5 });
  c.restore();
}
/** 耳をすます。耳が大きくなる */
export function ear(v: View, who: 0 | 1, x: number, y: number, z: number): void {
  const c = v.c;
  const d = who ? -1 : 1;
  c.save();
  c.translate(x + d * 40, y - 100);
  c.scale(d * z, z);
  c.rotate(0.2);
  cut(c, (k) => { k.moveTo(-14, 26); k.bezierCurveTo(-30, 0, -22, -36, 8, -38); k.bezierCurveTo(40, -38, 40, 4, 22, 14); k.bezierCurveTo(12, 22, 14, 40, 0, 40); k.quadraticCurveTo(-10, 40, -14, 26); }, COL[who], { edge: 4, dark: DARK[who], k: 6 });
  c.strokeStyle = DARK[who];
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-4, -16); c.bezierCurveTo(10, -32, 28, -16, 18, 0); c.bezierCurveTo(12, 8, 2, 8, 2, 22);
  c.stroke();
  c.restore();
}
/** 首からさげた「売れ残り」 */
function unsold(v: View, x: number, y: number, k: number, side: number): void {
  const c = v.c;
  const u = clamp(k / 10, 0, 1);
  c.save();
  c.translate(x, y - 74 - (1 - u) * (1 - u) * 260);
  c.rotate(Math.sin(k * 0.5) * 0.24 * Math.exp(-k / 22) + side * 0.05);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-34, -2); c.lineTo(-40, 36); c.moveTo(34, -2); c.lineTo(40, 36);
  c.stroke();
  cut(c, (p) => p.roundRect(-56, 30, 112, 42, 5), PAL.woodL, { edge: 4, dark: PAL.wood, light: PAL.strawL, k: 6, kl: 3, drop: 3 });
  text(c, '売れ残り', 0, 52, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  c.restore();
}

function draw(v: View, s: S): void {
  const c = v.c;
  const A = art(v.px);
  const T = s.f + v.a - 1;
  const t = Math.max(0, T - s.t0);
  const b = (1 - s.s) as 0 | 1;
  const ph = s.ph;
  const judge = ph === 4 || ph === 7;
  const said = judge && t >= 16;
  const bad = said && !s.got;
  const good = said && s.got > 0;
  const song = ph === 9;
  const heat = song ? 0.6 + Math.min(0.4, s.chain * 0.03) : clamp(s.score / 700, 0, 0.75);
  const beat = Math.sin((((T - s.t0) % 30) / 30) * Math.PI);

  fair(v, 160, 0.14);
  if (heat > 0.5) glow(c, CX, 320, 430, PAL.lantern, (heat - 0.4) * 0.6);
  const empty = ph === 10 && t > 34 && !s.medal;
  if (!empty) crowd(v, 326, bad || ph === 2 ? 0 : beat, good || (ph === 10 && t > 40) ? 1 : heat, bad ? 1 : 0);
  maku(c, 368, 56, v.time);
  c.drawImage(A.stage, 0, 412, 960, 130);
  if (song) burst(c, CX, CY, 260, 30, PAL.goldL, 0.1 + 0.2 * beat, Math.floor(T / 5));
  if (good && t < 60) burst(c, CX, CY, 180, 26, s.all ? PAL.goldL : PAL.paperL, 0.35 * (1 - (t - 16) / 44), 2);
  nobori(v, 52, '売り太鼓', PAL.michi, 0);
  nobori(v, 908, '買い太鼓', PAL.zureD, 1);

  // だれが打つ番か
  const turn = ph <= 1 ? s.s : ph === 2 || ph === 3 ? b : ph === 5 || ph === 6 ? s.s : -1;
  const act = (i: number) => ph === 1 || ph === 6 ? i === s.s : ph === 3 ? i === b : song;
  const q = [T - s.pt[0], T - s.pt[1]];
  let sq = 0;
  let last = 99;
  for (const i of [0, 1]) if (s.pk[i] === 1 || s.pk[i] === 2) last = Math.min(last, q[i]);
  if (ph === 2) {
    const i = Math.floor(t / CELL);
    if (s.note[i]) last = Math.min(last, t - i * CELL);
  }
  if (last < 10) sq = (1 - last / 10) * Math.cos(last * 0.9);
  if (good) sq = Math.sin(t * 0.9) * 0.6 * Math.max(0, 1 - (t - 16) / 40);
  shade(c, CX, FLOOR + 6, 140);
  const look = turn < 0 ? 0 : turn ? 1 : -1;
  if (ph !== 10 || t < 40 || !s.medal)
    drum(v, look, sq, bad && t < 66 ? 'rasp' : good ? 'happy' : judge ? 'doubt' : last < 6 && ph !== 2 ? 'shut' : ph === 2 ? 'sing' : ph === 10 ? 'doubt' : 'normal', t);
  // 打った所から広がる波
  for (const i of [0, 1]) {
    if (s.pk[i] > 2 || q[i] > 12) continue;
    const u = q[i] / 12;
    const d = i ? -1 : 1;
    c.strokeStyle = fade(NC[s.pk[i]], 1 - u);
    c.lineWidth = 9 * (1 - u) + 1;
    c.beginPath();
    c.arc(CX - d * (s.pk[i] === 2 ? 96 : 44), CY + (s.pk[i] === 2 ? -50 : 12), 16 + u * 74, 0, 7);
    c.stroke();
  }

  // 2人
  const blow = bad && t < 66 ? smooth(clamp((t - 16) / 6, 0, 1)) * (1 - smooth(clamp((t - 50) / 16, 0, 1))) : 0;
  if (blow) {
    c.lineCap = 'round';
    c.strokeStyle = fade(PAL.paperL, 0.6 * blow);
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const d = i & 1 ? 1 : -1;
      const u = (t * 0.06 + hash(i, 3)) % 1;
      const x = CX + d * (90 + u * 330);
      const y = CY + 30 + (hash(i, 5) - 0.5) * 210 * (0.4 + u);
      c.moveTo(x, y); c.lineTo(x + d * 44, y + (y - CY - 30) * 0.14);
    }
    c.stroke();
  }
  const win = ph === 10 && t > 40 && s.medal > 0;
  for (const i of [0, 1] as const) {
    const d = i ? -1 : 1;
    const mine = act(i);
    const recent = q[i] < 12;
    const yo = s.pk[i] === 3 && q[i] < 22;
    let x = HX[i] - d * blow * 34 - (win ? d * 26 : 0);
    let y = FLOOR;
    let mood: 'normal' | 'happy' | 'angry' | 'scared' | 'smug' | 'dizzy' = 'normal';
    let ang = blow * -d * 0.3;
    let does: 'idle' | 'cheer' | 'brace' | 'sad' | 'panic' = 'idle';
    let squash = 0;
    let cheer = 0;
    if (ph === 1) mood = i === s.s ? 'happy' : 'normal';
    if (ph === 2) mood = i === s.s ? 'smug' : s.D >= HARD ? 'scared' : 'normal';
    if (ph === 3) mood = i === s.s ? 'smug' : 'angry';
    if (ph === 6) mood = i === s.s ? 'scared' : 'smug';
    if (ph === 5) mood = i === s.s ? 'scared' : 'happy';
    if (song) mood = s.chain > 5 ? 'happy' : 'angry';
    if (good || win) { mood = 'happy'; cheer = smooth(clamp((t - (win ? 40 : 16)) / 6, 0, 1)); y -= Math.abs(Math.sin(t * 0.22 + i)) * 26; }
    if (bad) { mood = t < 66 ? 'scared' : i === s.s && ph === 4 && s.D >= HARD ? 'smug' : 'dizzy'; does = t < 66 ? 'panic' : 'sad'; }
    if (ph === 7 && bad && i !== s.s) { mood = 'happy'; does = 'idle'; }
    if (empty) does = 'sad';
    if (mine && recent) { squash = -0.3 * (1 - q[i] / 12); y += 0; ang += d * 0.1 * (1 - q[i] / 12); }
    if (yo) { cheer = Math.sin(clamp(q[i] / 22, 0, 1) * Math.PI); y -= cheer * 54; squash = 0.3; mood = 'happy'; }
    if (song && !recent) y -= beat * 6;
    shade(c, x, FLOOR + 3, 62);
    hero(v, i, x, y, { scale: HS, act: does, angle: ang, mood, squash, t: v.time % 3, look: [0.9, ph === 2 ? -0.7 : 0.1] });
    const listen = (ph === 1 && i !== s.s) || (ph === 3 && i === s.s) || (ph === 6 && i !== s.s);
    if (listen && !yo) {
      const o = 1 + 0.35 * Math.max(0, 1 - q[1 - i] / 10);
      ear(v, i, x, y, o * (0.9 + 0.08 * Math.sin(v.time * 5)));
    }
    if (ph !== 10 || cheer) for (const n of listen && !yo ? [] : [1, 0]) {
      const on = recent && s.pk[i] <= 2 && (Math.floor(s.pt[i] / CELL) & 1) === n ? 1 - smooth(clamp((q[i] - 3) / 8, 0, 1)) : 0;
      stick(v, i, x, y, n, on, s.pk[i], cheer);
    }
    if (s.tag) unsold(v, x, y, ph === 4 ? Math.max(0, t - 16 - i * 5) : 99, d);
  }
  warm(c, '囃子方大当閑古鳥鳴員札挑戦');
  if (ph === 10) finale(v, s, t);
  else makimono(v, s, T);

  for (const i of [0, 1] as const) if (s.pk[i] === 3 && q[i] < 24) bubble(c, HX[i] - (i ? -1 : 1) * 92, 306 - Math.sin(clamp(q[i] / 22, 0, 1) * Math.PI) * 30, 'ヨッ!', { who: i });

  // 上の提灯: 何回目か
  if (ph !== 10) for (let i = 0; i < 9; i++) {
    const now = ph >= 8 ? i === 8 : i === s.rd;
    const won = s.rd > i || ph >= 8;
    chochin(c, 330 + i * 54, 45 - (now ? beat * 3 : 0), now ? 21 : 16, now ? 1 : won ? 0.55 : 0, i === 8 ? '奏' : `${i + 1}`, head(c));
  }
  // 言葉
  const say = (i: 0 | 1, m: string, hot = true) => cue(v, i, m, HX[i], 508, '', hot);
  if (ph === 0) { say(s.s, 'リズムを作れ!'); say(b, 'よく聞け', false); }
  if (ph === 1) { say(s.s, '打て!'); say(b, 'よく聞け', false); }
  if (ph === 2) say(b, t > s.L * CELL - 45 ? 'つぎ、返せ!' : 'おぼえろ!');
  if (ph === 3) say(b, '返せ!');
  if (ph === 6) say(s.s, '自分で打て!');
  if (song) { say(0, 'そろえろ!'); say(1, 'そろえろ!'); }
  if (ph === 5) banner(v, 'なら、自分で打ってみて!', T - s.t0, SONG_IN, { sub: `${v.names[s.s]}が出した難題。打てたら${DARE}点`, color: COL[s.s], y: 300 });
  if (ph === 8) banner(v, '合奏!', T - s.t0, SONG_IN, { sub: '2人の「今日の曲」。いっしょに、全部打つ!', color: PAL.gold, y: 300 });
  if (song && s.chain > 2) {
    c.save();
    c.translate(CX, 480);
    const z = 1 + 0.25 * Math.max(0, 1 - Math.min(q[0], q[1]) / 8);
    c.scale(z, z);
    text(c, `${s.chain}連そろい`, 0, 0, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.michiX, strokeW: 7 });
    c.restore();
  }
  hudScore(v, s.score, MEDAL, { unit: '点' });
  c.save();
  c.scale(2, 2);
  v.parts.draw(c, 'back');
  v.parts.draw(c, 'front');
  c.restore();
  if (said) verdict(v, s, t - 16);
  drawPops(v);
}
/** のぼり */
function nobori(v: View, x: number, s: string, col: string, side: number): void {
  const c = v.c;
  const w = Math.sin(v.time * 1.8 + side * 2) * 5;
  cut(c, (k) => k.roundRect(x - 36, 98, 6, 366, 3), PAL.woodL, { edge: 2, dark: PAL.wood, k: 3 });
  cut(c, (k) => { k.moveTo(x - 32, 108); k.quadraticCurveTo(x, 104 + w, x + 34, 110); k.quadraticCurveTo(x + 30 + w, 260, x + 34 + w, 398); k.quadraticCurveTo(x, 402 - w, x - 32, 396); k.closePath(); }, col, { edge: 3, dark: mix(col, PAL.ink, 0.25), k: 6, drop: 4 });
  vtext(c, s, x + 1, 136, { size: 48, font: 'head', color: PAL.paperL, align: 'center' });
}
/** 判定の言葉 */
function verdict(v: View, s: S, k: number): void {
  const c = v.c;
  const u = clamp(k / 7, 0, 1);
  const z = 2.4 - 1.4 * u * u;
  const own = s.ph === 7;
  const w = own ? (s.got ? '打てた……!' : '打てないじゃん!') : !s.got ? '売れ残り!' : s.all ? '大当たり!' : s.rate >= 0.8 ? 'お買い上げ!' : 'まけて、お買い上げ';
  c.save();
  c.globalAlpha = u;
  c.translate(CX, 250);
  c.rotate(-0.05);
  c.scale(z, z);
  text(c, w, 0, 0, { size: w.length > 7 ? 48 : 62, font: 'head', align: 'center', base: 'middle', color: s.got ? PAL.goldL : PAL.paperL, stroke: s.got ? PAL.michiX : PAL.indigoD, strokeW: 13 });
  c.restore();
  if (s.got) text(c, `+${s.got}`, CX, 312, { size: 46, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 10, alpha: u });
}
/** おしまい。大入袋が落ちてくる */
function finale(v: View, s: S, t: number): void {
  const c = v.c;
  const k = t - 40;
  if (k < 0) {
    text(c, 'さて、売れ行きは……', CX, 150, { size: 38, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 9 });
    return;
  }
  const m = s.medal;
  if (m) {
    burst(c, CX, 330, 190, 28, m === 3 ? PAL.goldL : PAL.paperL, 0.32, Math.floor(v.time * 6));
    const u = clamp(k / 9, 0, 1);
    const z = [0, 0.74, 0.9, 1.08][m];
    const land = k > 9 ? Math.exp(-(k - 9) / 7) * Math.cos((k - 9) * 0.7) : 0;
    c.save();
    c.translate(CX, lerp(-240, 470, u * u));
    c.rotate(Math.sin(v.time * 3) * 0.03);
    c.scale(z * (1 + land * 0.16), z * (1 - land * 0.2));
    cut(c, (p) => p.roundRect(-104, -290, 208, 290, 8), PAL.red, { edge: 6, dark: PAL.redD, light: PAL.redL, k: 12, kl: 5, drop: 9 });
    cut(c, (p) => { p.moveTo(-104, -290); p.lineTo(104, -290); p.lineTo(104, -262); p.lineTo(0, -236); p.lineTo(-104, -262); p.closePath(); }, PAL.redL, { edge: 0, dark: PAL.red, k: 5 });
    cut(c, (p) => p.arc(0, -138, 84, 0, 7), PAL.paperL, { edge: 0, dark: PAL.paperD, k: 6 });
    text(c, '大', 0, -174, { size: 74, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
    text(c, '入', 0, -102, { size: 74, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
    text(c, `そろい ${s.sync}回`, 0, -26, { size: 23, font: 'head', align: 'center', base: 'middle', color: PAL.goldL });
    c.restore();
  } else {
    // 閑古鳥。客が帰った舞台に、鳥が1羽
    const y = lerp(-60, CY - 116, smooth(clamp(k / 30, 0, 1)));
    c.save();
    c.translate(CX + 8, y);
    const open = k > 40 && Math.sin(k * 0.24) > 0;
    const flap = k < 30 ? Math.sin(k * 0.9) * 0.9 : 0.1;
    cut(c, (p) => { p.moveTo(-46, 2); p.lineTo(-84, 14); p.lineTo(-46, 18); p.closePath(); }, PAL.stoneD, { edge: 3 });
    cut(c, (p) => p.ellipse(-8, -4, 44, 26, -0.25, 0, 7), PAL.stone, { edge: 4, dark: PAL.stoneD, light: PAL.stoneL, k: 8, kl: 3 });
    cut(c, (p) => p.arc(34, -26, 21, 0, 7), PAL.stone, { edge: 4, light: PAL.stoneL, kl: 3, dark: PAL.stoneD, k: 5 });
    cut(c, (p) => { p.moveTo(50, -34); p.lineTo(78, open ? -40 : -26); p.lineTo(52, -26); if (open) { p.lineTo(74, -14); } p.lineTo(50, -20); p.closePath(); }, PAL.gold, { edge: 2.5 });
    cut(c, (p) => p.ellipse(-14, -8, 28, 13, flap, 0, 7), PAL.stoneD, { edge: 2 });
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(38, -31, 4, 0, 7);
    c.fill();
    c.restore();
    if (open) text(c, 'カッコー', CX + 150, y - 46, { size: 30, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 7 });
  }
  const z = Math.max(0.02, back(clamp((k - 8) / 12, 0, 1)));
  c.save();
  c.translate(CX, 62);
  c.scale(z, z);
  text(c, ['閑古鳥が鳴いた', 'ぼちぼち売れた!', '売り切れ御礼!', '大入り満員!!'][m], 0, 0, { size: m === 3 ? 58 : 48, font: 'head', align: 'center', base: 'middle', color: m === 3 ? PAL.goldL : PAL.paperL, stroke: m ? PAL.michiX : PAL.ink, strokeW: 12, max: 440 });
  c.restore();
}

/** 一覧の札: 顔のある太鼓と、ばち2本 */
function icon(c: CanvasRenderingContext2D, r: number, t: number): void {
  c.save();
  c.scale(r / 50, r / 50);
  const k = (t * 2) % 1;
  const n = Math.floor(t * 2) & 1;
  const hit = Math.max(0, 1 - k * 3);
  c.save();
  c.scale(1 + hit * 0.06, 1 - hit * 0.05);
  cut(c, (p) => p.arc(0, 5, 33, 0, 7), '#a8323b', { edge: 3, dark: '#6d1f30', light: '#d2605a', k: 5, kl: 2 });
  for (let i = 0; i < 14; i++) { c.fillStyle = PAL.gold; c.beginPath(); c.arc(Math.cos(i * 0.4488) * 29.5, 5 + Math.sin(i * 0.4488) * 29.5, 1.9, 0, 7); c.fill(); }
  cut(c, (p) => p.arc(0, 5, 26, 0, 7), PAL.paper, { edge: 0, dark: PAL.paperD, k: 4 });
  c.fillStyle = c.strokeStyle = PAL.ink;
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  if (hit > 0.2) { for (const q of [-1, 1]) { c.moveTo(q * 13, -4); c.lineTo(q * 6, 0); c.lineTo(q * 13, 4); } c.stroke(); }
  else { c.ellipse(-9, 0, 3, 4.4, 0, 0, 7); c.ellipse(9, 0, 3, 4.4, 0, 0, 7); c.fill(); }
  c.beginPath();
  c.arc(0, 10, 6, 0.2, 2.94);
  c.stroke();
  c.fillStyle = PAL.red;
  c.beginPath(); c.arc(-16, 11, 3.6, 0, 7); c.arc(16, 11, 3.6, 0, 7); c.fill();
  c.restore();
  for (const q of [0, 1]) {
    c.save();
    c.scale(q ? -1 : 1, 1);
    c.translate(-41, -18);
    c.rotate(-0.5 + (n === q ? hit * 1.15 : 0));
    cut(c, (p) => p.roundRect(-4, -3.6, 40, 7.2, 3.6), q ? PAL.zureL : PAL.michiL, { edge: 2.2, dark: q ? PAL.zure : PAL.michi, k: 3 });
    c.restore();
  }
  c.restore();
}

// ───────── 音と粒 ─────────
/** 合奏の笛。1拍1音、6小節 */
const TUNE = [4, 5, 7, 5, 4, 2, 4, 4, 7, 9, 7, 5, 4, 5, 2, 2, 4, 5, 7, 9, 10, 9, 7, 7];
registerSfx('ta_haku', (k) => { k.taiko({ kind: 'shime_soft', vol: 0.55 }); k.bell({ kind: 'chiki', vol: 0.45 }); }, { vary: 0 });
registerSfx('ta_haku1', (k) => { k.taiko({ kind: 'oo_soft', vol: 0.55 }); k.bell({ kind: 'chan', vol: 0.4 }); }, { vary: 0 });
for (const w of [0, 1] as const)
  registerSfx('ta_yo' + w, (k) => {
    const b = w ? 215 : 370;
    k.voice({ say: [{ v: 'i', ms: 34 }, { v: 'o', ms: 170 }], pitch: [[0, b], [0.35, b * 1.65], [1, b * 1.4]], size: w ? 0.94 : 0.72, vol: 1.15 });
  }, { pri: 3, vary: 0.01 });
registerSfx('ta_buu', (k) => {
  k.noise({ kind: 'bp', f: [[0, 420], [0.7, 260]], q: 1.4, dur: 0.75, env: 'hold', am: [31, 0.95], vol: 1.5 });
  k.tone({ type: 'sawtooth', f: [[0, 128], [0.4, 104], [0.75, 82]], dur: 0.75, env: 'hold', lp: 700, vol: 0.6 });
}, { pri: 3 });
for (let i = 0; i < TUNE.length; i++)
  registerSfx('ta_fue' + i, (k) => k.flute({ f: k.deg(TUNE[i]), dur: i % 8 === 7 ? 0.6 : 0.44, vol: 0.7, vib: 0.7, grace: k.deg(TUNE[i] + 1) }), { vary: 0, pri: 2 });
/** 巻物に飛ぶ墨 */
registerPart('ta_ink', (k, x, y) => {
  for (let i = 0; i < 6; i++) {
    const p = k.draw((c, q) => { c.fillStyle = PAL.ink; c.beginPath(); c.arc(0, 0, q.a * (1 - q.t / q.life), 0, 7); c.fill(); }, x, y, k.r(0.25, 0.45));
    const g = k.r(0, 6.28);
    k.shoot(p, g, k.r(40, 120));
    p.x += Math.cos(g) * 11;
    p.y += Math.sin(g) * 11;
    p.a = k.r(1.2, 2.6);
    p.g = 240;
  }
});

/** 銭 */
registerPart('ta_coin', (k, x, y, a = 8) => {
  for (let i = 0; i < a; i++) {
    const p = k.draw((c, q) => {
      const z = q.a * Math.min(1, (q.life - q.t) * 5);
      const w = Math.abs(Math.cos(q.t * 9 + q.b));
      c.fillStyle = PAL.goldD;
      c.beginPath(); c.ellipse(0.6, 0.9, z * w + 0.8, z + 0.6, 0, 0, 7); c.fill();
      c.fillStyle = PAL.gold;
      c.beginPath(); c.ellipse(0, 0, z * w + 0.4, z, 0, 0, 7); c.fill();
      c.fillStyle = PAL.woodX;
      c.fillRect(-z * 0.28 * w, -z * 0.28, z * 0.56 * w, z * 0.56);
    }, x + k.r(-20, 20), y, k.r(0.9, 1.4));
    k.shoot(p, -Math.PI / 2 + k.r(-0.8, 0.8), k.r(130, 250));
    p.g = 420;
    p.a = k.r(6, 8.5);
    p.b = k.r(0, 6);
  }
});

function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const em = (n: string, px: number, py: number, p?: number, q?: number) => v.parts.emit(n, px / 2, py / 2, p, q);
  const from = (i: number) => (i ? 640 : 320);
  const sound = (kind: number, i: number, vol = 1) => {
    if (kind === 1) snd('drum_don', from(i), { vol, rate: i ? 0.94 : 1.03 });
    else if (kind === 2) snd('drum_ka', from(i), { vol, rate: i ? 0.94 : 1.05 });
    else snd('ta_yo' + i, from(i), { vol: vol * 0.9 });
  };
  switch (name) {
    case 'ta_beat': {
      const loud = b === 2 ? 0.55 : b === 9 ? 1 : 0.8;
      snd(a === 0 ? 'ta_haku1' : 'ta_haku', CX, { vol: loud });
      break;
    }
    case 'ta_turn': snd('ui_move', from(a)); break;
    case 'ta_hit':
      sound(a, b);
      if (x >= 0) em('ta_ink', cellX(x), cellY(x));
      if (a === 1) v.shake(3);
      break;
    case 'ta_echo': sound(a, b, 0.95); em('sparkle', cellX(x), cellY(x)); break;
    case 'ta_mark':
      if (a === 2) { pop(v, '良', cellX(x), cellY(x) - 34, { size: 24, color: PAL.goldL, edge: PAL.redD, life: 0.45 }); em('spark', CX, CY); }
      else if (a === 3) { pop(v, ['あれ?', 'ちがう!', 'んん?'][x % 3], HX[b], 288, { size: 30, color: PAL.paperL, edge: PAL.indigoD, life: 0.6, tilt: 0.1 }); snd('squash', from(b), { vol: 0.5 }); }
      break;
    case 'ta_no': snd('ui_error', from(a), { vol: 0.6 }); pop(v, `${WORD[b]}は、まだ!`, HX[a], 290, { size: 26 }); break;
    case 'ta_idle': snd('step', from(a), { vol: 0.8 }); break;
    case 'ta_tease': snd('ta_yo' + a, from(a), { vol: 0.8 }); break;
    case 'ta_weak': snd('voice_sorry' + a, from(a), { vol: 0.7 }); pop(v, '弱気!', HX[a], 270, { size: 50, color: PAL.paperL, edge: PAL.indigoD, life: 1.3, tilt: -0.1 }); pop(v, '囃子方が代わりに出題', CX, 262, { size: 24, color: PAL.goldL, life: 1.5 }); break;
    case 'ta_price': snd('swap', 820, { vol: 0.7 }); if (a >= HARD) snd('voice_wow1', CX, { vol: 0.4 }); break;
    case 'ta_sold': snd(b ? 'fanfare' : 'gu', CX, { vol: b ? 0.7 : 1 }); snd('mo_hai', CX); em('ta_coin', CX, 300, b ? 16 : 9); if (b) { em('sparkle', HX[0], 300); em('sparkle', HX[1], 300); snd('voice_yay0', from(0), { vol: 0.7 }); snd('voice_yay1', from(1), { vol: 0.7 }); } v.shake(b ? 9 : 5); break;
    case 'ta_unsold': snd('ta_buu', CX); snd('box', CX, { vol: 0.7 }); v.shake(9); break;
    case 'ta_own': if (a) { snd('gu', CX); snd('mo_hai', CX); em('ta_coin', CX, 300, 5); } else { snd('ta_buu', CX); snd('voice_sorry' + b, from(b)); v.shake(7); } break;
    case 'ta_dare': snd('drum_roll', CX, { vol: 0.7 }); snd('voice_hey' + (1 - a), from(1 - a)); break;
    case 'ta_song': snd('drum_roll', CX); snd('mo_hai', CX); break;
    case 'ta_fue': if (a < TUNE.length) snd('ta_fue' + a, CX, { vol: 0.8 }); break;
    case 'ta_sync':
      em('spark', CX, CY - 10);
      if (a % 5 === 0) { snd('mo_hai', CX); snd('bell', CX, { rate: 1 + a * 0.02 }); }
      if (a % 10 === 0) em('ta_coin', CX, 300, 12);
      v.shake(4);
      break;
    case 'ta_over': snd('drum_roll', CX); break;
    case 'ta_end':
      if (a) { snd('press_down', CX, { vol: 0.8 }); snd('mo_hai', CX); snd('voice_yay0', from(0)); snd('voice_yay1', from(1)); em('confetti', 200, 170); em('confetti', 760, 170); v.shake(8 + a * 3); }
      else { snd('voice_sorry0', from(0)); snd('wind', CX, { vol: 0.6 }); em('leaf', 300, 260); em('leaf', 640, 240); }
      break;
  }
}

registerMini({
  id: 'taiko',
  name: 'まねっこ太鼓',
  title: '売り太鼓に買い太鼓',
  kind: 'coop',
  how: ['相方が打ったリズムを、そのまま打ち返す。', '難しいほど高く売れる。返せなければ2人とも0点!'],
  keys: [['A', 'ドン'], ['B', 'カッ'], ['C', 'ヨッ!']],
  unit: '点',
  demo: {
    sec: 9,
    from(s: S) {
      round(s, 2);
      s.f = 20;
      s.t0 = 0;
      s.go = NOTICE;
    },
    play(s: S, who) {
      const show = [1, 0, 1, 1, 2, 0, 2, 0];
      const u = s.f + 1 - s.go - 2;
      const c = Math.floor(u / CELL);
      if (u < 0 || u % CELL > 5 || c >= BAR || s.ph > 3) return 0;
      if (s.ph <= 1 ? who !== s.s : who === s.s || s.ph < 3) return 0;
      return [0, BTN.A, BTN.B, BTN.C][(s.ph <= 1 ? show : s.note)[c] ?? 0];
    },
  },
  icon,
  awards,
  mode: { init: ({ first }) => create(first), step, result, draw, onFx, music: () => null },
});
function awards(r: ModeResult): { who: 0 | 1; name: string; why: string }[] {
  const t = r.stats;
  const out: { who: 0 | 1; name: string; why: string }[] = [];
  for (const i of [0, 1] as const) {
    const c: [number, string, string][] = [
      [t.own[i] * 9, '自業自得', '自分で出した難題を、自分も打てなかった'],
      [t.zero[1 - i] * 3 - 1, '無茶な売り手', `難しすぎて${t.zero[1 - i]}回売れ残った`],
      [t.weak[i] * 3, '弱気な売り手', `囃子方に代わってもらうこと${t.weak[i]}回`],
      [t.tease[i], '横からヨッ!', `相方の番に${t.tease[i]}回さけんだ`],
      [t.copied[i] / 14, '耳がいい', `相方のリズムを${t.copied[i]}%返した`],
      [t.mean[i] / 9, '太鼓の仕入れ上手', `出した難しさ、合わせて${t.mean[i]}`],
    ];
    c.sort((a, b) => b[0] - a[0]);
    for (const [v, name, why] of c.slice(0, 2)) if (v > 1.5) out.push({ who: i, name, why });
  }
  return out;
}
