// 縁日「てんてこ屋台」の絵。品物・道具・客の絵は goods.ts、音は sound.ts
import { drawFace, lastFace } from '../../art/hero.ts';
import type { HeroAct, HeroMood } from '../../art/hero.ts';
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { keycap, panel, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { drawPops, fair, hero, hudScore, hudTime, shade } from '../kit.ts';
import { chochin, cut, glow } from '../matsuri.ts';
import {
  AKA, AME, CELL_H, CELL_W, CELL_X, FLIP, FLIP_LEN, FLOOR_LIFE, GONE, HI, KIJI, KOGE, KORI, KURO, MARKS, MIZU, NEED, OPEN_AME, OPEN_KAKI, RAME, RINGO, SEAT, SPOT,
  S_AKA, S_GARI, S_KIJI, S_KORI, S_MIZU, S_NABE, S_RINGO, S_TETSU, S_TETSU2, TAKO, TIME, WARN, YAKU, YUKI, aim, burning, cell0, cellY, fits, multOf, opened, served, stY, target,
} from './core.ts';
import type { Guest, State } from './core.ts';
import { HOLES, el, flame, guestPic, item, pl, station } from './goods.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sin = Math.sin;
const ease = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
const hump = (t: number): number => (t <= 0 || t >= 1 ? 0 : sin(t * Math.PI));
/** 主役の大きさ */
const SC = 2;
/** 床の範囲 */
const FX0 = 112;
const FX1 = 848;
const FY0 = 210;
const FY1 = 470;

// ───────── 動かない絵 ─────────
let base: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] | null = null;
let basePx = 0;
whenLost(() => (base = null));
const planks = (c: C2D, x: number, y: number, w: number, h: number, step: number, col: string, seam: string, flatWay: boolean, seed: number): void => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
  c.strokeStyle = seam;
  c.lineWidth = 1.6;
  c.beginPath();
  const n = Math.ceil((flatWay ? h : w) / step);
  for (let i = 0; i < n; i++) {
    c.fillStyle = hash(i, seed) < 0.5 ? 'rgba(255,235,190,0.07)' : 'rgba(60,20,40,0.05)';
    if (flatWay) c.fillRect(x, y + i * step, w, step), c.moveTo(x, y + i * step), c.lineTo(x + w, y + i * step);
    else c.fillRect(x + i * step, y, step, h), c.moveTo(x + i * step, y), c.lineTo(x + i * step, y + h);
    for (let j = 0; j < 3; j++) {
      const a = hash(i * 7 + j, seed + 3);
      if (flatWay) c.moveTo(x + a * w, y + i * step), c.lineTo(x + a * w, y + (i + 1) * step);
    }
  }
  c.stroke();
};
function bases(px: number): NonNullable<typeof base> {
  if (base && basePx === px) return base;
  basePx = px;
  // のれんと梁(いちばん奥の上)
  const top = bake(960, 100, px, (c) => {
    for (let i = 0; i < 12; i++) {
      const x = i * 80;
      c.fillStyle = i & 1 ? PAL.paper : PAL.red;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 80, 0);
      c.lineTo(x + 80, 74);
      c.quadraticCurveTo(x + 40, 88, x, 74);
      c.fill();
      c.fillStyle = 'rgba(60,20,50,0.14)';
      c.fillRect(x + 60, 0, 20, 76);
    }
    c.fillStyle = 'rgba(40,14,40,0.26)';
    c.fillRect(0, 0, 960, 12);
  });
  // カウンター・床・コの字の台
  const room = bake(960, 372, px, (c) => {
    c.translate(0, -168);
    // 奥のカウンター
    c.fillStyle = PAL.shadow;
    c.fillRect(0, 170, 960, 6);
    c.fillStyle = PAL.paperL;
    c.fillRect(0, 173, 960, 5);
    planks(c, 0, 178, 960, 18, 160, PAL.woodL, fade(PAL.woodD, 0.35), false, 4);
    c.fillStyle = PAL.wood;
    c.fillRect(0, 196, 960, 18);
    c.fillStyle = PAL.woodD;
    c.fillRect(0, 209, 960, 5);
    // 床。左はミチ、右はヅレの色を、ほんのり
    planks(c, FX0, FY0, FX1 - FX0, FY1 - FY0, 37, '#b8957a', 'rgba(70,35,45,0.28)', true, 9);
    c.fillStyle = fade(PAL.michi, 0.1);
    c.fillRect(FX0, FY0, 480 - FX0, FY1 - FY0);
    c.fillStyle = fade(PAL.zure, 0.13);
    c.fillRect(480, FY0, FX1 - 480, FY1 - FY0);
    c.fillStyle = 'rgba(45,18,48,0.25)';
    c.beginPath();
    c.moveTo(FX0, FY0);
    c.lineTo(FX1, FY0);
    c.lineTo(FX1, FY0 + 12);
    c.lineTo(FX0 + 10, FY0 + 12);
    c.lineTo(FX0 + 10, FY1);
    c.lineTo(FX0, FY1);
    c.fill();
    // コの字の台
    const u = pl(0, 212, FX0, 212, FX0, FY1, FX1, FY1, FX1, 212, 960, 212, 960, 540, 0, 540);
    cut(c, u, '#d9a469', { edge: 3 });
    c.save();
    c.beginPath();
    u(c);
    c.clip();
    c.strokeStyle = fade(PAL.woodD, 0.22);
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 0; i < 9; i++) c.moveTo(0, 240 + i * 33), c.lineTo(FX0, 240 + i * 33), c.moveTo(FX1, 240 + i * 33), c.lineTo(960, 240 + i * 33);
    c.moveTo(0, 504), c.lineTo(960, 504);
    c.stroke();
    c.fillStyle = 'rgba(255,240,200,0.28)';
    c.fillRect(0, 212, FX0, 7);
    c.fillRect(FX1, 212, FX0, 7);
    c.fillRect(FX0, FY1, FX1 - FX0, 6);
    c.fillStyle = PAL.wood;
    c.fillRect(0, 531, 960, 9);
    c.restore();
    // 道具の敷物。手の届く人の色
    SPOT.forEach(([x, y]) => {
      const m = x > 480;
      cut(c, (k) => k.roundRect(x - 42, y - 20, 84, 50, 9), m ? PAL.zureD : PAL.michiD, { edge: 2.5, light: m ? PAL.zure : PAL.michi, dark: m ? PAL.zureD : PAL.michiD, k: 0, kl: 4 });
    });
  });
  // まん中の台。前半と、模様替えのあと
  const table = (from: number): HTMLCanvasElement =>
    bake(90, 290, px, (c) => {
      c.translate(45 - CELL_X, 40 - cellY(0));
      const y0 = cellY(from) - CELL_H / 2;
      const x0 = CELL_X - CELL_W / 2;
      c.fillStyle = 'rgba(45,18,48,0.25)';
      c.fillRect(x0 + CELL_W, y0 + 8, 9, 490 - y0);
      cut(c, (k) => k.roundRect(x0 - 3, y0 - 4, CELL_W + 6, 480 - y0, 5), '#e8bb80', { edge: 3 });
      for (let i = from; i < 5; i++)
        cut(c, (k) => k.roundRect(x0 + 3, cellY(i) - CELL_H / 2 + 3, CELL_W - 6, CELL_H - 7, 8), PAL.paper, { edge: 0, light: PAL.paperL, dark: PAL.paperD, k: 0, kl: 3 });
      c.strokeStyle = fade(PAL.paperX, 0.8);
      c.lineWidth = 1.8;
      c.setLineDash([5, 4]);
      c.beginPath();
      for (let i = from; i < 5; i++) c.roundRect(x0 + 9, cellY(i) - CELL_H / 2 + 9, CELL_W - 18, CELL_H - 19, 5);
      c.stroke();
    });
  base = [top, room, table(0), table(GONE)];
  return base;
}

// ───────── 小さな部品 ─────────
/** 減っていく輪 */
function dial(c: C2D, x: number, y: number, r: number, k: number, col: string, w: number): void {
  c.lineCap = 'round';
  c.lineWidth = w;
  c.strokeStyle = fade(PAL.ink, 0.22);
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
  if (k <= 0) return;
  c.strokeStyle = col;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(k, 0, 1));
  c.stroke();
}
/** 道具の上の、丸い知らせ */
function bubbleOf(c: C2D, x: number, y: number, r: number, col: string, tail: 'down' | 'left'): void {
  const t = tail === 'down' ? pl(x - 7, y + r - 4, x + 7, y + r - 4, x, y + r + 9) : pl(x - r + 5, y - 5, x - r + 5, y + 11, x - r - 11, y + 9);
  cut(c, (k) => (el(x, y, r)(k), t(k)), col, { edge: 2, rim: fade(PAL.ink, 0.55) });
}
function arrowDown(c: C2D, x: number, y: number, col: string, s = 1): void {
  cut(c, pl(x - 6 * s, y - 20 * s, x + 6 * s, y - 20 * s, x + 6 * s, y - 9 * s, x + 14 * s, y - 9 * s, x, y + 5 * s, x - 14 * s, y - 9 * s, x - 6 * s, y - 9 * s), col, { edge: 2.6, rim: PAL.ink });
}
function steam(c: C2D, x: number, y: number, t: number, col: string, a: number, n: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const k = (t * 0.7 + i / n) % 1;
    c.fillStyle = fade(col, a * hump(k));
    c.beginPath();
    c.arc(x + sin(t * 2 + i * 2.4) * 9 + (i - n / 2) * 9, y - k * 44 * s, (4 + k * 8) * s, 0, TAU);
    c.fill();
  }
}

// ───────── 客と、上の飾り ─────────
function guestOne(v: View, c: C2D, g: Guest, i: number): void {
  if (!g.ph) return;
  const t = g.t + v.a;
  let x = SEAT[i];
  let y = 56;
  let rot = 0;
  const left = g.left / g.max;
  let mood = left > 0.5 ? 0 : left > 0.22 ? 1 : 2;
  if (g.ph === 1) y += (1 - ease(t / 24)) * 122;
  else if (g.ph === 2) {
    y += sin(v.time * 2.2 + i * 1.7) * 1.6;
    if (mood === 1) x += sin(v.time * 9) * 1.4;
    if (mood === 2) x += sin(v.time * 34) * 1.8;
  } else if (g.ph === 3) {
    mood = 3;
    y -= Math.abs(sin(t * 0.17)) * 15 * (t < 52 ? 1 : 0);
    y += smooth((t - 52) / 20) * 130;
  } else {
    mood = 2;
    x += t < 22 ? sin(t * 1.6) * 5 : 0;
    rot = smooth((t - 18) / 14) * 0.16;
    x += smooth((t - 20) / 40) * 40;
    y += smooth((t - 26) / 34) * 130;
  }
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.drawImage(guestPic(g.look, mood, v.px), -75, 0, 150, 160);
  c.restore();
  if (g.ph === 4) {
    // 湯気が立つほど怒っている
    steam(c, x - 24, y + 34, v.time * 2, PAL.white, 0.85, 3, 0.7);
    steam(c, x + 28, y + 34, v.time * 2 + 0.3, PAL.white, 0.85, 3, 0.7);
    if (g.got && t < 34) {
      item(c, v.px, g.got, SEAT[i] + 60, 112 + t * t * 0.05, 0.9, t * 0.12);
      c.lineCap = 'round';
      c.strokeStyle = PAL.michi;
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(SEAT[i] + 44, 94);
      c.lineTo(SEAT[i] + 76, 126);
      c.moveTo(SEAT[i] + 76, 94);
      c.lineTo(SEAT[i] + 44, 126);
      c.stroke();
    }
  }
  if (g.ph === 3) item(c, v.px, g.got, x + 4, y + 106, 0.95, sin(t * 0.3) * 0.1);
}
/** 注文の吹き出し。カウンターより手前に描く */
function order(v: View, c: C2D, g: Guest, i: number, want: boolean): void {
  if (g.ph !== 1 && g.ph !== 2) return;
  const t = g.t + v.a;
  const k = g.left / g.max;
  const s = (g.ph === 1 ? ease((t - 10) / 16) : 1) * (want ? 1.1 + sin(v.time * 8) * 0.05 : k < 0.22 ? 1 + sin(v.time * 14) * 0.04 : 1);
  if (s <= 0) return;
  c.save();
  c.translate(SEAT[i] + 62, 110);
  c.scale(s, s);
  if (want) glow(c, 0, 0, 62, PAL.gold, 0.9);
  bubbleOf(c, 0, 0, 33, k < 0.22 ? '#ffd9cc' : PAL.paperL, 'left');
  dial(c, 0, 0, 29, k, k > 0.5 ? PAL.leaf : k > 0.22 ? PAL.orange : PAL.red, 5.5);
  item(c, v.px, g.want, 0, 0, 0.94);
  c.restore();
}

/** お品書き。品の作り方を、絵だけで */
const MENU: readonly (readonly [number, number][])[] = [
  [[0, KIJI], [1, S_TETSU], [0, TAKO]],
  [[0, RINGO], [1, S_NABE], [0, RAME]],
  [[0, KORI], [1, S_GARI], [1, S_AKA], [0, AKA]],
];
const SINCE = [0, OPEN_AME, OPEN_KAKI];
function menu(v: View, s: State): void {
  const c = v.c;
  MENU.forEach((m, n) => {
    const x = 351 + n * 195;
    const on = s.menu > n;
    const age = s.ph === 'end' ? 999 : s.t + v.a - SINCE[n];
    const turn = on && n ? clamp(age / 22, 0, 1) : 1;
    c.save();
    c.translate(x, 34);
    if (turn < 1) c.scale(1, Math.abs(Math.cos(turn * Math.PI)));
    const open = on && turn > 0.5;
    if (open && n && age < 240) glow(c, 0, 0, 110, PAL.gold, 0.7 * (1 - age / 240));
    panel(c, -92, -25, 184, 50, { kind: open ? 'paper' : 'dark', r: 9, alpha: open ? 1 : 0.8 });
    if (open) {
      const gap = m.length > 3 ? 46 : 62;
      m.forEach(([st, k], i) => {
        const px = (i - (m.length - 1) / 2) * gap;
        if (st) {
          c.save();
          c.translate(px, 3);
          c.scale(0.46, 0.46);
          station(c, v.px, k, 0, 0);
          c.restore();
        } else item(c, v.px, k, px, 0, i ? 0.86 : 0.76);
        if (i) {
          c.fillStyle = PAL.michi;
          c.beginPath();
          pl(px - gap / 2 - 4, -6, px - gap / 2 + 5, 0, px - gap / 2 - 4, 6)(c);
          c.fill();
        }
      });
    } else text(c, '仕込み中', 0, 1, { size: 16, align: 'center', base: 'middle', color: fade(PAL.paperL, 0.75) });
    c.restore();
  });
}
/** 奥のまん中に下げた木の札。いま起きることを、ここで知らせる */
function sign(v: View, s: State): void {
  const c = v.c;
  const t = s.t;
  let a = 'てんてこ';
  let b = '屋台';
  let hot = 0;
  if (s.ph === 'end') (a = '本日は'), (b = 'おしまい');
  else if (t >= OPEN_AME && t < OPEN_AME + 240) (a = 'りんご飴'), (b = 'はじめました'), (hot = 1);
  else if (t >= OPEN_KAKI && t < OPEN_KAKI + 240) (a = 'かき氷'), (b = 'はじめました'), (hot = 1);
  else if (t >= WARN && t < FLIP) (a = 'もうすぐ'), (b = '模様替え'), (hot = 2);
  else if (t >= FLIP && s.mv < FLIP_LEN) (a = '道具が'), (b = '入れ替わる'), (hot = 2);
  else if (t >= FLIP && t < FLIP + FLIP_LEN + 240) (a = '奥が'), (b = '通れます'), (hot = 1);
  else if (t >= TIME - 900) (a = 'まもなく'), (b = '店じまい'), (hot = 1);
  const sw = sin(v.time * 1.3) * 0.02 + (hot === 2 ? sin(v.time * 16) * 0.035 : 0);
  c.save();
  c.translate(493, 74);
  c.rotate(sw);
  c.strokeStyle = PAL.strawD;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-34, -8);
  c.lineTo(-34, 22);
  c.moveTo(34, -8);
  c.lineTo(34, 22);
  c.stroke();
  cut(c, (k) => k.roundRect(-48, 18, 96, 62, 6), hot === 2 ? PAL.michi : hot ? PAL.gold : PAL.woodL, { edge: 3, dark: hot === 2 ? PAL.michiD : hot ? PAL.goldD : PAL.wood, k: 5 });
  const col = hot === 2 ? PAL.paperL : PAL.woodX;
  text(c, a, 0, 38, { size: 17, font: 'head', align: 'center', base: 'middle', color: col, max: 86 });
  text(c, b, 0, 61, { size: 17, font: 'head', align: 'center', base: 'middle', color: col, max: 86 });
  c.restore();
}

// ───────── 道具 ─────────
/** 模様替えのときの、道具の場所。左右へ跳んで入れ替わる */
function spotAt(i: number, mv: number): [number, number] {
  const k = smooth(clamp((mv - (i % 5) * 4) / (FLIP_LEN - 20), 0, 1));
  const [x, y] = SPOT[i];
  return [x + (960 - 2 * x) * k, y - hump(k) * (80 + (i % 3) * 34)];
}
const ballCol = (k: number, t: number): [string, string] =>
  k === KIJI ? [mix('#fff0c4', '#eebc72', t / YAKU), mix('#ead6a0', '#c07a38', t / YAKU)] : k === TAKO ? [mix('#dd8f3f', '#7a4526', (t / KOGE) ** 2), mix('#a65a26', '#40231f', (t / KOGE) ** 2)] : ['#2e262c', '#15101a'];
function tool(v: View, s: State, i: number, mv: number, lit: boolean): void {
  const c = v.c;
  const [x, y] = spotAt(i, mv);
  const o = s.st[i];
  if (!opened(s, i)) {
    // まだ使わない道具は、布をかけておく
    c.save();
    c.translate(x, y);
    cut(c, (k) => (k.moveTo(-34, 28), k.quadraticCurveTo(-32, -22, 0, -24), k.quadraticCurveTo(32, -22, 34, 28), k.quadraticCurveTo(17, 22, 0, 28), k.quadraticCurveTo(-17, 34, -34, 28)), '#7d86b8', { edge: 3, dark: '#5a6296', k: 8 });
    c.fillStyle = fade(PAL.paperL, 0.45);
    for (const [dx, dy] of [[-17, -2], [0, -9], [17, -2], [-20, 14], [-7, 6], [8, 6], [21, 14], [0, 19]]) c.beginPath(), c.arc(dx, dy, 2.4, 0, TAU), c.fill();
    // 風呂敷の結び目
    cut(c, (k) => (k.moveTo(0, -22), k.quadraticCurveTo(-20, -40, -22, -24), k.quadraticCurveTo(-14, -18, 0, -20), k.quadraticCurveTo(14, -18, 22, -24), k.quadraticCurveTo(20, -40, 0, -22)), '#7d86b8', { edge: 2.4, dark: '#5a6296', k: 4 });
    cut(c, el(0, -22, 6), '#99a2d2', { edge: 1.6 });
    c.restore();
    return;
  }
  const since = s.t - SINCE[NEED[i]];
  const z = NEED[i] && since < 26 && s.ph !== 'end' ? 0.7 + 0.3 * ease(since / 26) + hump(since / 26) * 0.12 : 1;
  c.save();
  c.translate(x, y);
  c.scale(z, z);
  if (lit) glow(c, 0, 0, 66, PAL.goldL, 0.8);
  if (i === S_GARI && o.k === KORI && s.p.some((p) => p.gari > 6)) c.translate(sin(v.time * 70) * 1.6, 0);
  station(c, v.px, i, 0, 0);
  if (i === S_MIZU && !burning(s)) {
    // 火事でないときは、ふたをしておく
    cut(c, el(0, -11, 31, 11), PAL.woodL, { edge: 2.4, dark: PAL.wood, k: 3 });
    cut(c, (k) => k.roundRect(-11, -20, 22, 8, 3), PAL.woodD, { edge: 1.6 });
  }
  if (i === S_TETSU || i === S_TETSU2) {
    HOLES.forEach(([hx, hy], j) => {
      c.fillStyle = '#23212c';
      c.beginPath();
      c.ellipse(hx, hy, 9, 5, 0, 0, TAU);
      c.fill();
      if (!o.k) return;
      const [a, b] = ballCol(o.k, o.t);
      // 焼けていくほど、丸くふくらむ
      const r = o.k === KIJI ? 8 + 1.5 * (o.t / YAKU) : 10;
      const h = o.k === KIJI ? 0.55 + 0.4 * (o.t / YAKU) : 1;
      c.fillStyle = b;
      c.beginPath();
      c.ellipse(hx, hy - 2, r, r * h, 0, 0, TAU);
      c.fill();
      c.fillStyle = a;
      c.beginPath();
      c.ellipse(hx - 1.5, hy - 3.5, r * 0.74, r * 0.68 * h, 0, 0, TAU);
      c.fill();
      if (o.k === KIJI && o.t < 150 && j % 2 === 0) {
        c.fillStyle = PAL.michi;
        c.fillRect(hx - 1.5, hy - 5, 4, 4);
      }
    });
    if (o.k && !o.fire) steam(c, 0, -22, v.time, o.k === KURO ? '#2b2230' : PAL.white, o.k === KURO ? 0.75 : 0.5, o.k === KURO ? 4 : 3, o.k === KURO ? 1 : 0.8);
    if (o.fire) for (let j = 0; j < 3; j++) flame(c, (j - 1) * 23, -2 + (j === 1 ? 6 : 0), 0.95 + (j === 1 ? 0.25 : 0), v.time, i * 3 + j);
  } else if (i === S_NABE && o.k) {
    const sink = o.k === RINGO ? ease(o.t / 14) : 0.4;
    c.save();
    c.beginPath();
    c.rect(-40, -90, 80, 80);
    c.clip();
    item(c, v.px, o.k === RINGO ? RINGO : RAME, 0, -30 + sink * 14, 0.9, o.k === RAME ? Math.PI : sin(v.time * 6) * 0.12);
    c.restore();
    cut(c, el(0, -11, 24, 6), PAL.redD, { edge: 0 });
    c.fillStyle = PAL.redL;
    for (let j = 0; j < 4; j++) {
      const k = (v.time * 1.6 + j * 0.27) % 1;
      c.beginPath();
      c.arc(-18 + j * 12, -11 + sin(j * 3) * 3, 3.4 * hump(k), 0, TAU);
      c.fill();
    }
  } else if (i === S_GARI) {
    const k = o.k === KORI ? o.t / 100 : 0;
    if (o.k === KORI) {
      const h = 20 * (1 - k * 0.7);
      cut(c, (b) => b.roundRect(-16, -11 - h, 32, h, 3), '#bfeaf5', { edge: 1.6, dark: '#84c9e2', light: '#e9fbff', k: 6, kl: 3 });
      if (k > 0.05) {
        c.save();
        c.beginPath();
        c.rect(-28, 18 - 34 * k, 56, 50);
        c.clip();
        item(c, v.px, YUKI, 0, 8, 0.82);
        c.restore();
      }
    } else if (o.k === YUKI) item(c, v.px, YUKI, 0, 5, 0.92);
    // 手回しの輪
    c.save();
    c.translate(34, -34);
    c.rotate(o.k === KORI ? o.t * 0.28 : 0.5);
    cut(c, el(0, 0, 14), PAL.gold, { edge: 2.4, dark: PAL.goldD, k: 4 });
    cut(c, el(0, 0, 7), PAL.zureX, { edge: 0 });
    c.strokeStyle = PAL.gold;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(-10, 0);
    c.lineTo(10, 0);
    c.moveTo(0, -10);
    c.lineTo(0, 10);
    c.stroke();
    cut(c, el(12, 0, 4.4), PAL.michi, { edge: 1.6 });
    c.restore();
  }
  c.restore();
}
/** 道具の上の知らせ。焼け具合、できあがり、火事 */
function notice(v: View, s: State, i: number, mv: number): void {
  const o = s.st[i];
  if (!o.k && !o.fire) return;
  const c = v.c;
  const [x, y0] = spotAt(i, mv);
  const y = y0 - (i === S_GARI ? 78 : 62);
  const bob = sin(v.time * 6) * 2.5;
  if (o.fire) {
    bubbleOf(c, x, y - 16 + bob, 23, PAL.paperL, 'down');
    item(c, v.px, MIZU, x, y - 16 + bob, 0.72);
  } else if (o.k === KIJI || o.k === RINGO) {
    // 台の前がわに出す。上に出すと、前に立つ人の顔が隠れる
    cut(c, el(x, y0 + 17, 16), PAL.paperL, { edge: 1.6, rim: fade(PAL.ink, 0.55) });
    dial(c, x, y0 + 17, 10, o.t / (o.k === KIJI ? YAKU : AME), PAL.leaf, 6.5);
  } else if (o.k === KORI) {
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.roundRect(x - 30, y0 - 43, 60, 12, 6);
    c.fill();
    c.fillStyle = PAL.waterL;
    c.beginPath();
    c.roundRect(x - 27.5, y0 - 40.5, Math.max(7, 55 * (o.t / 100)), 7, 3.5);
    c.fill();
  } else {
    // できた。たこ焼きは、焦げるまでの残りが輪で減る
    const k = o.k === TAKO ? 1 - o.t / KOGE : o.k === KURO ? 1 - o.t / HI : 1;
    const hot = o.k === KURO || (o.k === TAKO && k < 0.42);
    const z = hot ? 1 + sin(v.time * 22) * 0.07 : 1;
    c.save();
    // 前に人が立っていたら、顔に重ならないよう、わきへよける
    const by = s.p.find((p) => p.y > 400 && Math.abs(p.x - x) < 46);
    if (by) c.translate(x + (by.x > x + 4 ? -44 : 44), y + 10);
    else c.translate(x, y - 4 + bob);
    c.scale(z, z);
    bubbleOf(c, 0, 0, 24, hot ? '#ffb9a3' : PAL.goldL, 'down');
    if (o.k === TAKO || o.k === KURO) dial(c, 0, 0, 21, k, hot ? PAL.red : PAL.leaf, 4.5);
    item(c, v.px, o.k, 0, 0, 0.76);
    c.restore();
  }
}

// ───────── 店番 ─────────
const near = (a: number, b: number, k: number): number => (Math.abs(a - b) > 70 ? b : lerp(a, b, k));
/** 相方の姿は、予測が外れて跳ぶ分を少しずつならして見せる(自分の姿はそのまま) */
const soft = { x: 0, y: 0, f: -9, me: 9 };
function chefAt(v: View, s: State, prev: State, w: number): [number, number] {
  const x = near(prev.p[w].x, s.p[w].x, v.a);
  const y = near(prev.p[w].y, s.p[w].y, v.a);
  if (v.demo || v.me < 0 || v.me === w) return [x, y];
  const f = s.t + v.a;
  const gap = f - soft.f;
  if (soft.me !== v.me || gap < -20 || gap > 20 || Math.hypot(soft.x - x, soft.y - y) > 90) Object.assign(soft, { x, y, me: v.me });
  else {
    const k = 1 - Math.pow(0.6, Math.max(0, gap));
    soft.x += (x - soft.x) * k;
    soft.y += (y - soft.y) * k;
  }
  soft.f = f;
  return [soft.x, soft.y];
}
function chefOne(v: View, s: State, w: 0 | 1, x: number, y: number): void {
  const p = s.p[w];
  const c = v.c;
  const sp = Math.abs(p.vx) + Math.abs(p.vy);
  const walk = sp > 0.8;
  shade(c, x, y + 2, 25, 0.3);
  if (v.me === w) {
    c.strokeStyle = fade(PAL.goldL, 0.9);
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(x, y + 2, 28, 9, 0, 0, TAU);
    c.stroke();
  }
  let act: HeroAct = walk ? 'run' : 'idle';
  let mood: HeroMood = 'normal';
  let t = v.time + w * 0.7;
  let sq = 0;
  let ang = 0;
  const hot = s.st[S_TETSU].fire || s.st[S_TETSU2].fire;
  if (hot) mood = 'scared';
  if (p.hold) act = 'carry';
  else if (p.th) (act = 'throw'), (t = (14 - p.th) / 60);
  else if (p.gari) (act = 'push'), (mood = 'angry');
  else if (p.joy && !walk) (act = 'cheer'), (mood = 'happy');
  if (p.dash) (act = p.hold ? 'carry' : 'push'), (ang = p.face * 0.22), (mood = 'angry');
  if (p.pend) (sq = -0.4), (mood = 'scared'), (ang = sin(v.time * 60) * 0.06);
  if (p.daze) (act = 'sad'), (mood = 'dizzy'), (sq = -0.25 * hump(p.daze / 26)), (ang = sin(p.daze * 0.5) * 0.12);
  if (p.got) sq += 0.25 * hump(p.got / 14);
  if (s.ph === 'end') (act = s.score >= MARKS[0] ? 'cheer' : 'sad'), (mood = s.score >= MARKS[0] ? 'happy' : 'sleepy');
  const face = (p.face < 0 ? -1 : 1) as 1 | -1;
  hero(v, w, x, y, { scale: SC, face, act, mood, t, squash: sq, angle: ang, vx: walk ? face * Math.min(sp, 4.5) : 0, look: [0.6, p.dy * 0.9] });
  if (p.hold && s.ph !== 'end') {
    const h = lastFace().hands;
    const ix = x + (face * (h[0][0] + h[1][0]) * SC) / 2;
    const iy = y + ((h[0][1] + h[1][1]) * SC) / 2 - 18;
    item(c, v.px, p.hold, ix, iy + hump(p.got / 14) * -7, 1);
  }
}
/** 持っている物を使える所 */
function goals(s: State, h: number): { x: number; y: number; i: number }[] {
  const out: { x: number; y: number; i: number }[] = [];
  if (!h || (s.mv > 0 && s.mv < FLIP_LEN)) return out;
  for (let i = 0; i < SPOT.length; i++) if (fits(s, i, h)) out.push({ x: spotAt(i, s.mv)[0], y: stY(i), i });
  return out;
}
/** その人への案内。光るふちとキー、行き先の矢印、相方へ渡す合図 */
function guide(v: View, s: State, w: 0 | 1, x: number, y: number): void {
  const p = s.p[w];
  if (s.ph === 'end' || p.daze) return;
  const c = v.c;
  const bob = Math.abs(sin(v.time * 5)) * 7;
  const right = x > CELL_X;
  const g = target(s, w);
  const pulse = 0.65 + 0.35 * sin(v.time * 9);
  // 欲しがっていない客には、光るふちを出さない(押せば渡せてしまうが、すすめない)
  if (g && !(g.kind === 2 && s.cu[g.i].want !== p.hold)) {
    const box = (e: number): void => {
      c.beginPath();
      if (g.kind === 1) c.roundRect(g.x - 28 - e, g.y - 26 - e, 56 + e * 2, 51 + e * 2, 9);
      else if (g.kind === 2) c.roundRect(g.x - 40 - e, 176 - e, 80 + e * 2, 26 + e * 2, 9);
      else if (g.kind === 3) c.ellipse(g.x, g.y - 8, 27 + e, 25 + e, 0, 0, TAU);
      else c.roundRect(g.x - 45 - e, g.y - (g.i === S_GARI ? 50 : 42) - e, 90 + e * 2, (g.i === S_GARI ? 82 : 74) + e * 2, 12);
    };
    c.lineWidth = 8;
    c.strokeStyle = fade(PAL.ink, 0.5);
    box(1);
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = mix(PAL.gold, PAL.white, pulse);
    c.stroke();
    keycap(c, keyOf('A', w), g.x, g.kind === 2 ? 204 : g.kind === 0 ? Math.min(g.y + 32, 522) : g.y + 24, { size: 24, align: 'center', hot: true, who: v.me < 0 ? w : undefined });
  }
  const to = goals(s, p.hold);
  let mine = false;
  for (const q of to) {
    const here = q.x > CELL_X === right;
    mine ||= here;
    if ((g && g.kind === 0 && g.i === q.i) || s.st[q.i].fire) continue;
    c.globalAlpha = here ? 1 : 0.6;
    arrowDown(c, q.x, q.y - 50 - bob + (q.i === S_GARI ? -10 : 0), here ? PAL.gold : w ? PAL.michiL : PAL.zureL);
    c.globalAlpha = 1;
  }
  if (served(p.hold) && p.hold !== KURO) mine = s.cu.some((q, i) => q.ph === 2 && q.want === p.hold && SEAT[i] > CELL_X === right) || !s.cu.some((q) => q.ph === 2 && q.want === p.hold);
  else if (p.hold === YUKI) mine = to.some((q) => q.x > CELL_X === right);
  else if (!to.length) mine = true;
  if (p.hold) {
    // B で飛ぶ先
    const m = aim(s, w);
    const n = 9;
    const d = Math.hypot(m.x - x, m.y - y);
    if (d > 60) {
      c.fillStyle = m.to ? PAL.goldL : fade(PAL.paperL, 0.6);
      for (let i = 1; i < n; i++) {
        const k = (i + ((v.time * 2) % 1)) / n;
        const h = lerp(62, m.to === 1 ? 40 : 14, k) + hump(k) * d * 0.16;
        c.globalAlpha = m.to ? 0.95 : 0.5;
        c.beginPath();
        c.arc(lerp(x, m.x, k), lerp(y, m.y, k) - h, m.to ? 3.6 : 2.6, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // 黒焦げは、だれにも出せない。投げて捨てる
    if (p.hold === KURO) {
      const hx = clamp(x, 160, 800);
      const hy = y - 138 - bob * 0.4;
      cut(c, (k) => k.roundRect(hx - 48, hy - 17, 96, 34, 17), PAL.paperL, { edge: 2, rim: PAL.red });
      keycap(c, keyOf('B', w), hx - 25, hy, { size: 22, align: 'center', hot: true });
      text(c, '捨てる', hx + 15, hy + 1, { size: 15, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 48 });
    } else if (!mine) {
      // こちらでは使えない物。相方へ渡す
      const hx = clamp(x, 160, 800);
      const hy = y - 138 - bob * 0.4;
      cut(c, (k) => k.roundRect(hx - 42, hy - 17, 84, 34, 17), PAL.paperL, { edge: 2, rim: w ? PAL.michi : PAL.zure });
      keycap(c, keyOf('B', w), hx - 20, hy, { size: 22, align: 'center', hot: true });
      c.fillStyle = PAL.ink;
      c.beginPath();
      pl(hx - 3, hy - 6, hx + 6, hy, hx - 3, hy + 6)(c);
      c.fill();
      drawFace(c, w ? 0 : 1, hx + 22, hy, 13, 'happy');
    }
  } else if (!g) {
    // 手ぶら。新しい品の始めと模様替えのあとは、最初に取る物へ矢印
    [S_KIJI, S_RINGO, S_KORI].forEach((i, n) => {
      const [sx, sy] = spotAt(i, s.mv);
      const fresh = s.menu > n && ((s.t >= SINCE[n] && s.t < SINCE[n] + 700) || (s.t > FLIP + FLIP_LEN && s.t < FLIP + FLIP_LEN + 420));
      if (fresh && s.mv % FLIP_LEN === 0 && sx > CELL_X === right) arrowDown(c, sx, sy - 48 - bob, PAL.gold);
    });
    if (s.st.some((o) => o.fire) && spotAt(S_MIZU, s.mv)[0] > CELL_X === right) arrowDown(c, spotAt(S_MIZU, s.mv)[0], stY(S_MIZU) - 48 - bob, PAL.waterL);
  }
}

// ───────── 全体 ─────────
export function draw(v: View, s: State, prev: State): void {
  const c = v.c;
  const [top, room, table, table2] = bases(v.px);
  const mv = s.mv > prev.mv ? prev.mv + v.a : s.mv;
  const seen: (0 | 1)[] = v.me < 0 ? [0, 1] : [v.me as 0 | 1];
  fair(v, 40);
  c.fillStyle = 'rgba(26,18,56,0.3)';
  c.fillRect(0, 0, 960, 180);
  const wants = (g: Guest): boolean => g.ph === 2 && seen.some((w) => s.p[w].hold === g.want);
  s.cu.forEach((g, i) => guestOne(v, c, g, i));
  c.drawImage(top, 0, 0, 960, 100);
  // 繁盛ちょうちん
  const lk = s.ph === 'end' ? 1 : clamp(s.streak / 5, 0, 1);
  chochin(c, 52, 120, 27 + (s.streak ? 2 : 0), s.streak ? 0.45 + lk * 0.55 : 0, '', () => {});
  text(c, '繁盛', 52, s.streak ? 112 : 121, { size: 15, font: 'head', align: 'center', base: 'middle', color: s.streak ? PAL.redD : fade(PAL.paperL, 0.5) });
  if (s.streak) text(c, `×${(multOf(s.streak) / 10).toFixed(1)}`, 52, 130, { size: 14, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
  sign(v, s);
  c.drawImage(room, 0, 168, 960, 372);
  menu(v, s);
  s.cu.forEach((g, i) => order(v, c, g, i, wants(g)));

  // まん中の台。模様替えで、奥の2つが片づく
  if (s.mv > 0 && s.mv < FLIP_LEN) {
    const k = smooth(mv / FLIP_LEN);
    c.drawImage(table2, CELL_X - 45, cellY(0) - 40, 90, 290);
    c.save();
    c.globalAlpha = 1 - k;
    c.translate(0, -40 * k);
    const h = 40 + CELL_H * (GONE - 0.5);
    c.drawImage(table, 0, 0, table.width, (table.height * h) / 290, CELL_X - 45, cellY(0) - 40, 90, h);
    c.restore();
  } else c.drawImage(s.mv ? table2 : table, CELL_X - 45, cellY(0) - 40, 90, 290);

  const lit = (i: number): boolean => (i === S_TETSU || i === S_TETSU2 || i === S_NABE || i === S_GARI) && [TAKO, RAME, YUKI].includes(s.st[i].k);
  v.parts.draw(c, 'back');
  for (let i = 0; i < SPOT.length; i++) if (stY(i) < 400) tool(v, s, i, mv, false);
  for (let i = cell0(s); i < 5; i++) if (s.cell[i]) shade(c, CELL_X, cellY(i) + 17, 19, 0.2), item(c, v.px, s.cell[i], CELL_X, cellY(i) - 2, 0.96);
  for (const o of s.fl) {
    if (o.t > FLOOR_LIFE - 180 && o.t % 16 < 6) continue;
    shade(c, o.x, o.y + 10, 20, 0.3);
    item(c, v.px, o.k, o.x, o.y - 8 - Math.abs(hump(o.t / 14)) * 10, 0.9, 0.25 * (hash(o.x | 0) - 0.5));
  }
  const at = ([0, 1] as const).map((w) => chefAt(v, s, prev, w));
  for (const w of at[0][1] <= at[1][1] ? ([0, 1] as const) : ([1, 0] as const)) chefOne(v, s, w, at[w][0], at[w][1]);
  for (let i = 0; i < SPOT.length; i++) if (stY(i) >= 400) tool(v, s, i, mv, lit(i));
  for (let i = 0; i < SPOT.length; i++) notice(v, s, i, mv);

  for (const a of s.air) {
    const k = clamp((a.t - 1 + v.a) / a.n, 0, 1);
    const x = lerp(a.x0, a.x1, k);
    const y = lerp(a.y0, a.y1, k);
    const d = Math.hypot(a.x1 - a.x0, a.y1 - a.y0);
    if (a.y1 > 200) shade(c, x, y + 6, 14, 0.25);
    const h = a.who < 0 ? hump(k) * 34 + (1 - k) * 20 : lerp(80, a.y1 < 200 ? 30 : a.to ? 60 : 14, k) + hump(k) * d * 0.16;
    item(c, v.px, a.k, x, y - h, 1.05, a.k === MIZU ? hump(k) * 0.4 : k * TAU * (a.x1 < a.x0 ? -1 : 1));
  }
  for (const w of seen) guide(v, s, w, at[w][0], at[w][1]);
  v.parts.draw(c, 'front');
  hudScore(v, s.score, MARKS, { unit: '点' });
  hudTime(v, s.ph === 'end' ? 0 : TIME - s.t);
  drawPops(v);
}

/** 一覧の札の絵。のれんの下で、たこ焼きが湯気を立てる */
export function icon(c: C2D, r: number, t: number): void {
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.clip();
  const k = r / 40;
  c.scale(k, k);
  c.fillStyle = PAL.nightL;
  c.fillRect(-42, -42, 84, 84);
  glow(c, 0, -4, 46, PAL.lantern, 0.8);
  steam(c, 0, -8, t, PAL.white, 0.7, 3, 0.9);
  for (let i = 0; i < 6; i++) cut(c, (b) => (b.moveTo(-42 + i * 14, -42), b.lineTo(-28 + i * 14, -42), b.lineTo(-28 + i * 14, -22), b.quadraticCurveTo(-35 + i * 14, -15, -42 + i * 14, -22), b.closePath()), i & 1 ? PAL.paperL : PAL.red, { edge: 0 });
  c.fillStyle = PAL.wood;
  c.fillRect(-42, 26, 84, 20);
  c.fillStyle = PAL.woodL;
  c.fillRect(-42, 23, 84, 6);
  item(c, 2, TAKO, 0, 9 - Math.abs(sin(t * 3)) * 2, 1.25);
  c.restore();
}
