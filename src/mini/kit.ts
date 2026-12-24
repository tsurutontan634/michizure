// ミニゲームの絵と音の共通の道具。どのゲームでも、表示の位置と見た目をそろえる。
// 盤面(step)からは使わない。draw と onFx の中だけで使う。
import { audio } from '../audio/index.ts';
import { drawBackground } from '../art/bg.ts';
import { drawHero } from '../art/hero.ts';
import type { HeroPose } from '../art/hero.ts';
import { PAL, fade } from '../art/ink.ts';
import { getTheme } from '../art/theme.ts';
import { keycap, medal, panel, progress, text } from '../art/ui.ts';
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { keyOf } from '../game/labels.ts';
import { clamp, smooth } from '../core/dmath.ts';

type C2D = CanvasRenderingContext2D;
const CAM = { x: 0, y: 0, w: VIEW_W, h: VIEW_H, W: VIEW_W * 8, H: VIEW_H };

/** 縁日の夜の背景。x は横のずれ(px)、dim は 0〜1 で暗くする */
export function fair(v: View, x = 0, dim = 0): void {
  CAM.x = x;
  drawBackground(v.c, getTheme('ennichi'), CAM, v.time, v.px);
  if (dim) {
    v.c.fillStyle = fade(PAL.ink, dim);
    v.c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

/** 主役を描く。衣装は自動。足の裏の中央が (x,y)。向きは、省くとミチが右・ヅレが左 */
export function hero(v: View, who: 0 | 1, x: number, y: number, o: Partial<HeroPose> = {}): void {
  drawHero(v.c, { who, x, y, face: who ? -1 : 1, act: 'idle', t: v.time, vx: 0, vy: 0, mood: 'normal', outfit: v.looks[who], ...o });
}

/**
 * 左上: 記録と、メダルまでの目盛り。marks は [銅, 銀, 金] の基準。
 * low(小さいほど良い)のときは、残りが減っていく棒になる
 */
export function hudScore(v: View, score: number, marks: readonly [number, number, number], o: { unit?: string; low?: boolean } = {}): void {
  const c = v.c;
  panel(c, 16, 14, 236, 58, { kind: 'dark', r: 14 });
  text(c, `${score}`, 34, 35, { size: 25, font: 'head', base: 'middle', color: PAL.paperL, max: 110 });
  if (o.unit) text(c, o.unit, 240, 35, { size: 14, align: 'right', base: 'middle', color: fade(PAL.paperL, 0.75) });
  const top = o.low ? marks[0] * 1.15 : marks[2] * 1.12;
  const k = o.low ? clamp(1 - score / top, 0, 1) : clamp(score / top, 0, 1);
  progress(c, 32, 53, 204, 9, k, PAL.gold);
  marks.forEach((m, i) => {
    const got = o.low ? score <= m : score >= m;
    const x = 32 + 204 * (o.low ? 1 - m / top : m / top);
    c.globalAlpha = got ? 1 : 0.55;
    medal(c, x, 57, got ? 8.5 : 7, (i + 1) as 1 | 2 | 3);
    c.globalAlpha = 1;
  });
}

/** 右上: 残り時間(フレーム)。最後の10秒は赤く弾む */
export function hudTime(v: View, frames: number): void {
  const c = v.c;
  const f = Math.max(0, frames);
  const s = Math.ceil(f / 60);
  const hot = s <= 10 && f > 0;
  const z = hot ? 1 + 0.22 * Math.max(0, (f % 60) / 60 - 0.6) * 2.5 : 1;
  panel(c, VIEW_W - 112, 14, 96, 50, { kind: 'dark', r: 14 });
  c.save();
  c.translate(VIEW_W - 64, 40);
  c.scale(z, z);
  text(c, String(s), 0, 0, { size: 30, font: 'head', align: 'center', base: 'middle', color: hot ? PAL.michiL : PAL.paperL });
  c.restore();
}

/** 画面の中央に、大きな言葉を帯で出す(「交代!」「仕上げ!」など)。k は出してからのフレーム、len は出しておく長さ */
export function banner(v: View, s: string, k: number, len: number, o: { sub?: string; color?: string; y?: number } = {}): void {
  if (k < 0 || k >= len) return;
  const c = v.c;
  const t = k + v.a;
  const a = smooth(clamp(t / 9, 0, 1)) * smooth(clamp((len - t) / 9, 0, 1));
  const y = o.y ?? 250;
  const h = o.sub ? 118 : 92;
  c.save();
  c.globalAlpha = a;
  c.translate(0, y);
  c.scale(1, 0.4 + a * 0.6);
  c.fillStyle = fade(PAL.ink, 0.82);
  c.fillRect(0, -h / 2, VIEW_W, h);
  c.fillStyle = o.color ?? PAL.michi;
  c.fillRect(0, -h / 2, VIEW_W, 5);
  c.fillRect(0, h / 2 - 5, VIEW_W, 5);
  const slide = (1 - smooth(clamp(t / 12, 0, 1))) * 120 - smooth(clamp((t - len + 12) / 12, 0, 1)) * 120;
  text(c, s, VIEW_W / 2 + slide, o.sub ? -14 : 2, { size: 50, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: 860 });
  if (o.sub) text(c, o.sub, VIEW_W / 2 + slide * 0.6, 32, { size: 21, align: 'center', base: 'middle', color: PAL.goldL, max: 860 });
  c.restore();
}

/** いま、この画面の前で操作している人。2人で並んでいるなら -1 */
export const player = (v: View): -1 | 0 | 1 => (v.me < 0 && v.cpu !== undefined ? ((1 - v.cpu) as 0 | 1) : v.me);
/** 自分が今やること(「つけ!」「返せ!」など)。自分の画面では大きく、相方の画面では小さく出す。key は A B C ← など */
export function cue(v: View, who: 0 | 1, s: string, x: number, y: number, key = '', hot = true): void {
  const me = player(v);
  const mine = me < 0 || me === who;
  const c = v.c;
  const size = mine ? 25 : 16;
  const bob = mine && hot ? Math.sin(v.time * 9) * 2 : 0;
  c.save();
  c.globalAlpha *= mine ? 1 : 0.7;
  const edge = who ? PAL.zureX : PAL.michiX;
  if (key && mine) {
    keycap(c, keyOf(key, who), x, y + bob, { size: 30, align: 'right', hot });
    text(c, s, x + 8, y + bob, { size, font: 'head', base: 'middle', color: PAL.paperL, stroke: edge, strokeW: 5 });
  } else text(c, s, x, y + bob, { size, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: edge, strokeW: mine ? 5 : 3.5 });
  c.restore();
}

// ---- 一瞬だけ出る言葉(「良」「可」「痛っ!」など) ----
interface Pop {
  s: string;
  x: number;
  y: number;
  t: number;
  life: number;
  size: number;
  color: string;
  edge: string;
  tilt: number;
}
let pops: Pop[] = [];
/** その場に言葉をぽんと出す。onFx から呼ぶ */
export function pop(v: View, s: string, x: number, y: number, o: { color?: string; edge?: string; size?: number; life?: number; tilt?: number } = {}): void {
  if (pops.length > 24) pops.shift();
  pops.push({ s, x, y, t: v.time, life: o.life ?? 0.75, size: o.size ?? 26, color: o.color ?? PAL.paperL, edge: o.edge ?? PAL.ink, tilt: o.tilt ?? 0 });
}
/** pop で出した言葉を描く。draw の最後で呼ぶ */
export function drawPops(v: View): void {
  if (!pops.length) return;
  pops = pops.filter((p) => v.time >= p.t && v.time - p.t < p.life);
  const c = v.c;
  for (const p of pops) {
    const k = (v.time - p.t) / p.life;
    const z = k < 0.16 ? 0.5 + (k / 0.16) * 0.75 : 1 + 0.25 * Math.max(0, 1 - (k - 0.16) / 0.14);
    c.save();
    c.translate(p.x, p.y - smooth(k) * 20);
    c.rotate(p.tilt);
    c.scale(z, z);
    text(c, p.s, 0, 0, { size: p.size, font: 'head', align: 'center', base: 'middle', color: p.color, stroke: p.edge, strokeW: Math.max(3, p.size * 0.18), alpha: clamp((1 - k) * 3.5, 0, 1) });
    c.restore();
  }
}

/** 効果音。x(画面の横位置)で左右に振る */
export function snd(name: string, x = VIEW_W / 2, o: { vol?: number; rate?: number } = {}): void {
  audio.sfx(name, { vol: o.vol ?? 1, pan: clamp((x - VIEW_W / 2) / 700, -0.7, 0.7), ...(o.rate ? { rate: o.rate } : {}) });
}
/** 丸い影 */
export function shade(c: C2D, x: number, y: number, r: number, a = 0.28): void {
  c.fillStyle = fade(PAL.ink, a);
  c.beginPath();
  c.ellipse(x, y, r, r * 0.26, 0, 0, Math.PI * 2);
  c.fill();
}
