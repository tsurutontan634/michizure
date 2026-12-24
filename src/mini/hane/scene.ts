// 縁日「羽根つき」の見せ場。筆で描く場面、決着、最後の記念写真
import { drawFace, lastFace } from '../../art/hero.ts';
import type { HeroMood } from '../../art/hero.ts';
import { PAL, bake, fade, pattern, whenLost } from '../../art/ink.ts';
import { hint, progress, stamp, text } from '../../art/ui.ts';
import { clamp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { cue, hero, shade } from '../kit.ts';
import { cut } from '../matsuri.ts';
import { BRUSH, DAB, LOSE, MID, PICK } from './core.ts';
import type { State } from './core.ts';
import { DOODLES, INK, brushPen, inkFace, toBody, toFace } from './face.ts';
import { racket, shuttle } from './look.ts';
import { drawYard } from './yard.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sin = Math.sin;

// ───────── 筆の場面 ─────────
const CX = 480;
const CY = 82;
const CW = 330;
const CH = 316;
const BIGSC = 8.4;
let card: HTMLCanvasElement[] = [];
let cardPx = 0;
/** 色紙。負けた人の色の麻の葉に、金のふち */
function shikishi(v: View, who: 0 | 1): HTMLCanvasElement {
  if (cardPx !== v.px) (card = []), (cardPx = v.px);
  return (card[who] ??= bake(CW + 40, CH + 40, v.px, (c) => {
    c.translate(20, 14);
    cut(c, (k) => k.roundRect(0, 0, CW, CH, 10), PAL.goldL, { edge: 5, dark: PAL.goldD, k: 8, drop: 10 });
    c.save();
    c.beginPath();
    c.roundRect(12, 12, CW - 24, CH - 24, 6);
    c.clip();
    c.fillStyle = who ? '#bfe9e2' : '#ffd9c2';
    c.fillRect(0, 0, CW, CH);
    c.fillStyle = pattern(c, 'asanoha', fade(who ? PAL.zure : PAL.michi, 0.2), 1.3);
    c.fillRect(0, 0, CW, CH);
    c.fillStyle = who ? '#8fd3ca' : '#ffb597';
    c.beginPath();
    c.ellipse(CW / 2, CH + 24, 190, 74, 0, 0, TAU);
    c.fill();
    c.restore();
  }));
}
whenLost(() => ((card = []), (photo = null)));

export function drawInk(v: View, s: State): void {
  const c = v.c;
  const L = s.lose;
  const W = (1 - L) as 0 | 1;
  const pick = s.ph === 'pick';
  const t = s.t + v.a;
  const inn = pick ? smooth(clamp(t / 12, 0, 1)) : 1;
  const out = pick ? 0 : smooth(clamp((t - BRUSH + 9) / 9, 0, 1));
  c.fillStyle = fade('#1a1230', 0.66 * inn * (1 - out));
  c.fillRect(0, 0, 960, 540);
  c.save();
  c.globalAlpha = 1 - out;
  c.translate(0, (1 - inn) * 90 + out * -30);
  // 描く人。色紙のわきで、筆をかまえる
  const f = W ? -1 : 1;
  const wx = CX - f * 278;
  const draw = !pick && s.t < DAB;
  shade(c, wx, 470, 66, 0.4);
  hero(v, W, wx + (draw ? f * 16 : 0), 468, { scale: 4.6, act: draw ? 'push' : 'idle', mood: 'smug', t: v.time, look: [0.9, -0.4] });
  const hand = lastFace().hands[1];
  c.save();
  toFace(c, wx + (draw ? f * 16 : 0), 468, f, 4.6);
  inkFace(c, s.p[W].marks, f);
  c.restore();
  if (!draw) {
    c.save();
    toBody(c, wx, 468, f, 4.6);
    c.translate(hand[0], hand[1]);
    c.scale(0.2, 0.2);
    c.rotate(3.25 + sin(v.time * 4) * 0.12);
    c.translate(-52, 74);
    brushPen(c, !!s.big);
    c.restore();
  }
  // 色紙
  c.save();
  if (s.wob && draw) c.translate(sin(s.t * 2.4) * s.wob * 0.9, 0);
  c.drawImage(shikishi(v, L), CX - CW / 2 - 20, CY - 14, CW + 40, CH + 40);
  c.beginPath();
  c.roundRect(CX - CW / 2 + 12, CY + 12, CW - 24, CH - 24, 6);
  c.clip();
  const face = L ? -1 : 1;
  const jit = draw ? sin(s.t * 1.7) * (0.012 + s.wob * 0.014) : sin(v.time * 2) * 0.015;
  const mood: HeroMood = pick ? 'scared' : s.t < DAB ? 'scared' : 'angry';
  const hy = CY + 182 + 20 * BIGSC;
  hero(v, L, CX, hy, { scale: BIGSC, act: 'idle', mood, t: v.time, angle: jit, look: pick ? [0.2, 0.7] : [-0.2, -0.3] });
  c.save();
  toFace(c, CX, hy, face, BIGSC, jit);
  const marks = s.p[L].marks;
  let tip: [number, number] | null = null;
  if (pick) {
    inkFace(c, marks, face);
    // 下書き。まだ塗っていないので、肌の濃い色で
    inkFace(c, [{ k: s.cand[s.sel], w: 0 }], face, 1, L ? '#0f6068' : '#a5301f');
  } else if (draw) tip = inkFace(c, [...marks, { k: s.cand[s.sel], w: s.wob }], face, clamp(t / DAB, 0.02, 0.999));
  else inkFace(c, marks, face);
  let px = 0;
  let py = 0;
  if (tip) {
    const m = c.getTransform();
    px = m.a * tip[0] + m.c * tip[1] + m.e;
    py = m.b * tip[0] + m.d * tip[1] + m.f;
  }
  c.restore();
  c.restore();
  if (tip) {
    // 筆は色紙の外まではみ出してよいので、切り抜きの外で描く
    c.save();
    const m = c.getTransform().inverse();
    c.translate(m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f);
    if (f > 0) c.scale(-1, 1);
    c.rotate(sin(s.t * 0.7) * 0.06);
    brushPen(c, !!s.big);
    c.restore();
  }
  const name = DOODLES[s.cand[s.sel]]?.name ?? '';
  if (pick) {
    for (let j = 0; j < 3; j++) choice(v, s, j, L);
    if (v.me < 0 || v.me === W) {
      hint(c, [[[keyOf('←', W), keyOf('→', W)], 'えらぶ']], wx, 150, { size: 30, align: 'center', color: PAL.paperL, stroke: INK });
      cue(v, W, '描く!', wx - 4, 190, 'A');
    } else cue(v, W, '何を描こうかな', wx, 170);
    if (v.me === L) text(c, 'どれが来る…', CX + (W ? -1 : 1) * 272, 170, { size: 18, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: L ? PAL.zureX : PAL.michiX, strokeW: 4 });
    progress(c, CX - 90, 406, 180, 7, clamp(1 - t / PICK, 0, 1), PAL.gold);
  } else {
    if (draw) cue(v, L, 'じたばた', CX - f * -272 - 10, 200, 'A');
    const k = (t - DAB) / 16;
    if (k > 0) stamp(c, s.big ? '大筆' : '一筆', CX + CW / 2 - 34, CY + CH - 40, 30, { k: clamp(k, 0, 1), angle: 0.14 });
    text(c, name, CX, 442, { size: 27, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: INK, strokeW: 6 });
    if (s.wob > 2 && !draw) text(c, '暴れたので、よれた', CX, 474, { size: 15, align: 'center', base: 'middle', color: PAL.goldL, stroke: INK, strokeW: 4 });
  }
  c.restore();
}
/** 下の札。負けた人の顔に描いた見本 */
function choice(v: View, s: State, j: number, L: 0 | 1): void {
  const c = v.c;
  const on = s.sel === j;
  const x = CX + (j - 1) * 136;
  const y = 474 - (on ? 6 : 0);
  c.save();
  c.translate(x, y);
  if (on) c.scale(1.08, 1.08);
  cut(c, (k) => k.roundRect(-60, -48, 120, 96, 10), on ? PAL.paper : '#a89cae', { edge: on ? 4 : 2, rim: on ? PAL.gold : PAL.paperD, drop: 4 });
  if (!on) c.globalAlpha *= 0.75;
  drawFace(c, L, 0, -9, 31, 'normal');
  c.save();
  c.translate(0.6, -9);
  c.scale(((L ? -1 : 1) * 31) / 15.2, 31 / 15.2);
  inkFace(c, [{ k: s.cand[j], w: 0 }], L ? -1 : 1);
  c.restore();
  text(c, DOODLES[s.cand[j]]?.name ?? '', 0, 36, { size: 13.5, font: 'head', align: 'center', base: 'middle', color: INK, max: 108 });
  c.restore();
}

// ───────── 決着 ─────────
export function drawOver(v: View, s: State): void {
  const c = v.c;
  const t = s.t + v.a;
  drawYard(v);
  c.fillStyle = fade('#1a1230', 0.3);
  c.fillRect(0, 0, 960, 540);
  v.parts.draw(c, 'back');
  const z = 5.4 + 0.5 * smooth(clamp(t / 20, 0, 1));
  for (const i of [s.lose, 1 - s.lose] as (0 | 1)[]) {
    const win = i === s.winner;
    const f = i ? -1 : 1;
    const x = i ? 650 : 310;
    const y = 482;
    shade(c, x, y + 3, 88, 0.36);
    hero(v, i, x, y, { scale: z, act: win ? 'cheer' : t < 26 ? 'panic' : 'sad', mood: win ? 'happy' : 'scared', t: win ? v.time : t < 26 ? v.time : (t - 26) / 60, look: win ? [0.3, 0] : [0.4, 0.6] });
    const H = lastFace().hands;
    if (win) {
      c.save();
      toBody(c, x, y, f, z);
      racket(v, i, H[1][0], H[1][1], -0.6 + sin(v.time * 8) * 0.18);
      c.restore();
    }
    c.save();
    toFace(c, x, y, f, z);
    inkFace(c, s.p[i].marks, f);
    c.restore();
  }
  shuttle(c, 480, 478, Math.PI / 2 + 0.5, 12, 1.1);
  v.parts.draw(c, 'front');
  const a = smooth(clamp((t - 8) / 12, 0, 1));
  text(c, `${v.names[s.winner]}の勝ち`, MID, 112 - (1 - a) * 16, { size: 38, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: INK, strokeW: 8, alpha: a, max: 460 });
  const why = s.p[s.lose].ink >= LOSE ? `${v.names[s.lose]}の顔に、もう描く所がない` : s.p[0].ink === s.p[1].ink ? '時間切れ。墨は同じ数。最後の1点を取ったほうの勝ち' : '時間切れ。墨の少ないほうの勝ち';
  text(c, why, MID, 148, { size: 17, align: 'center', base: 'middle', color: PAL.paperL, stroke: INK, strokeW: 4, alpha: a, max: 520 });
}

// ───────── 記念写真 ─────────
let photo: HTMLCanvasElement | null = null;
let photoPx = 0;
const PW = 640;
const PH = 392;
/** 金びょうぶ。松と、波と、日の出 */
function byobu(v: View): HTMLCanvasElement {
  if (photo && photoPx === v.px) return photo;
  photoPx = v.px;
  return (photo = bake(PW, PH, v.px, (c) => {
    c.fillStyle = '#e8b84c';
    c.fillRect(0, 0, PW, PH);
    const n = 6;
    for (let i = 0; i < n; i++) {
      c.fillStyle = i % 2 ? '#d9a43c' : '#f3cb68';
      c.fillRect((i * PW) / n, 0, PW / n, PH);
    }
    c.strokeStyle = fade('#a9761f', 0.28);
    c.lineWidth = 1;
    c.beginPath();
    for (let y = 26; y < PH; y += 34) c.moveTo(0, y), c.lineTo(PW, y);
    for (let x = 0; x < PW; x += 35.5) c.moveTo(x, 0), c.lineTo(x, PH);
    c.stroke();
    cut(c, (k) => k.arc(PW / 2, 116, 78, 0, TAU), PAL.red, { edge: 4, dark: PAL.redD, k: 11 });
    // 波
    for (let r = 0; r < 5; r++)
      for (let i = -1; i < 14; i++) {
        const x = i * 50 + (r % 2) * 25;
        const y = 304 + r * 22;
        for (const [q, col] of [[26, PAL.paperL], [21, PAL.indigo], [14, PAL.paperL], [9, PAL.zure]] as const) c.beginPath(), (c.fillStyle = col), c.arc(x, y, q, Math.PI, TAU), c.fill();
      }
    // 松
    for (const [m, dx] of [[1, 0], [-1, PW]] as const) {
      c.save();
      c.translate(dx, 0);
      c.scale(m, 1);
      cut(c, (k) => {
        k.moveTo(-10, 120);
        k.quadraticCurveTo(70, 96, 150, 40);
        k.lineTo(158, 50);
        k.quadraticCurveTo(80, 118, -10, 146);
      }, PAL.woodD, { edge: 3, dark: PAL.woodX, k: 4 });
      for (const [x, y, w] of [[40, 84, 58], [112, 52, 50], [168, 28, 40], [14, 158, 44]])
        cut(c, (k) => {
          for (let i = -2; i <= 2; i++) k.moveTo(x + i * w * 0.36 + w * 0.3, y), k.ellipse(x + i * w * 0.36, y - (2 - Math.abs(i)) * w * 0.12, w * 0.3, w * 0.25, 0, 0, TAU);
        }, PAL.pine, { edge: 3, dark: '#123b36', light: '#3f8a63', k: 7, kl: 3 });
      c.restore();
    }
    // びょうぶの折り目
    c.fillStyle = PAL.woodX;
    for (let i = 1; i < n; i++) c.fillRect((i * PW) / n - 1.5, 0, 3, PH);
  }));
}
export function drawPhoto(v: View, s: State): void {
  const c = v.c;
  const t = s.t + v.a;
  const shot = clamp((t - 120) / 16, 0, 1);
  const done = smooth(shot);
  const inn = smooth(clamp(t / 16, 0, 1));
  c.fillStyle = '#2a2350';
  c.fillRect(0, 0, 960, 540);
  c.fillStyle = pattern(c, 'ichimatsu', fade('#3b3270', 0.8), 2.4);
  c.fillRect(0, 0, 960, 540);
  c.save();
  const z = 1 - 0.07 * done;
  c.translate(480, 262 + (1 - inn) * 26);
  c.rotate(-0.028 * done);
  c.scale(z, z);
  if (done) {
    // 焼き上がった写真の、白いふち
    c.globalAlpha = done;
    cut(c, (k) => k.roundRect(-PW / 2 - 20, -PH / 2 - 20, PW + 40, PH + 92, 5), PAL.paperL, { edge: 0, dark: PAL.paperD, k: -4, drop: 14 });
    c.globalAlpha = 1;
  }
  c.save();
  c.beginPath();
  c.rect(-PW / 2, -PH / 2, PW, PH);
  c.clip();
  c.drawImage(byobu(v), -PW / 2, -PH / 2, PW, PH);
  const S = 9.4;
  for (const i of [s.winner, 1 - s.winner] as (0 | 1)[]) {
    const f = i ? -1 : 1;
    const x = f * -132;
    const bob = t < 120 ? sin(v.time * 6 + i * 2) * 3 : 0;
    const y = 62 + 20 * S + bob;
    const ang = f * (0.05 + 0.03 * smooth(clamp((t - 84) / 20, 0, 1)));
    const p = s.p[i];
    const back = !p.ink && p.marks.length > 0;
    const mood: HeroMood = back && t < 98 ? 'scared' : t < 84 ? 'normal' : i === s.winner ? 'smug' : 'happy';
    hero(v, i, x, y, { scale: S, act: 'idle', mood, t: t < 120 ? v.time : 1, angle: ang, look: [0.25, 0.1] });
    c.save();
    toFace(c, x, y, f, S, ang);
    const tip = inkFace(c, p.marks, f, back ? clamp((t - 60) / 34, 0.02, 1) : 1);
    if (tip) {
      c.translate(tip[0], tip[1]);
      c.scale(0.11, 0.11);
      brushPen(c, false);
    }
    c.restore();
  }
  v.parts.draw(c, 'front');
  if (shot > 0 && shot < 1) {
    c.fillStyle = fade('#fff6e2', 0.42 * (1 - shot));
    c.fillRect(-PW / 2, -PH / 2, PW, PH);
  }
  c.restore();
  if (t < 120) {
    // のぞき窓の角
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 5;
    c.lineCap = 'square';
    c.beginPath();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = (x * PW) / 2;
      const b = (y * PH) / 2;
      c.moveTo(a - x * 46, b);
      c.lineTo(a, b);
      c.lineTo(a, b - y * 46);
    }
    c.stroke();
  } else {
    const a = smooth(clamp((t - 128) / 12, 0, 1));
    text(c, `仲直り ${s.cnt}回`, -PW / 2 + 6, PH / 2 + 36, { size: 32, font: 'head', base: 'middle', color: INK, alpha: a });
    text(c, `墨 ${s.p[0].marks.length}つと ${s.p[1].marks.length}つ`, PW / 2 - 92, PH / 2 + 38, { size: 18, align: 'right', base: 'middle', color: fade(INK, 0.75), alpha: a });
    stamp(c, '墨友', PW / 2 - 38, PH / 2 + 34, 44, { k: clamp((t - 146) / 18, 0, 1), angle: 0.12 });
  }
  c.restore();
  if (t < 120) {
    const mk = !s.p[s.winner].ink && t > 40;
    text(c, mk ? '無傷の人にも、おかえしの一筆' : '最後に記念写真', 480, 494, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: INK, strokeW: 6, alpha: inn });
  }
}

/** 一覧の札 */
export function icon(c: C2D, r: number, t: number): void {
  const k = r / 50;
  c.save();
  c.scale(k, k);
  c.save();
  c.translate(-10, 9);
  drawFace(c, 0, 0, 0, 27, 'angry');
  c.scale(27 / 15.2, 27 / 15.2);
  inkFace(c, [{ k: 2, w: 0 }, { k: 4, w: 0 }], 1);
  c.restore();
  shuttle(c, 24, -20 + sin(t * 3) * 3, 2.3, 0, 0.72, sin(t * 6) * 0.5);
  c.restore();
}

