// 縁日「綱引き」の絵と音
import { registerSfx } from '../../audio/index.ts';
import type { SynthKit } from '../../audio/index.ts';
import { drawFace } from '../../art/hero.ts';
import type { HeroAct, HeroMood } from '../../art/hero.ts';
import { PAL, bake, fade, hash, mix, whenLost } from '../../art/ink.ts';
import { drawMusubi } from '../../art/musubi.ts';
import type { MusubiMood } from '../../art/musubi.ts';
import { registerPart } from '../../art/parts.ts';
import { keycap, panel, progress, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, cue, drawPops, fair, hero, hudScore, hudTime, pop, shade, snd } from '../kit.ts';
import { BOUT, BRACE, FLOOR, GAP, GOD, HALF, LATE, LOOSE, M, MARKS, POND, PULL, REST, SLIP, STAG, TAME, godX, teamX, vsX } from './core.ts';
import type { Side, State } from './core.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const MUD = '#6b4530';
const MUDD = '#452a22';
const MUDL = '#94664a';
/** 主役の大きさ */
const SC = 3.7;
const ease = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 3;
/** 0→1→0 の山 */
const hump = (t: number): number => (t <= 0 || t >= 1 ? 0 : sin(t * Math.PI));

// ───────── 動かない絵 ─────────
let ground: HTMLCanvasElement | null = null;
whenLost(() => (ground = null));
let groundPx = 0;
/** 地面と泥の池。下の 170px */
function drawGround(v: View): void {
  if (!ground || groundPx !== v.px) {
    groundPx = v.px;
    ground = bake(1200, 180, v.px, (c) => {
      const y = 22;
      c.fillStyle = PAL.paperL;
      c.fillRect(0, y - 4, 1200, 10);
      c.fillStyle = '#b57f52';
      c.fillRect(0, y, 1200, 160);
      c.fillStyle = '#c99565';
      c.beginPath();
      c.moveTo(0, y + 5);
      c.lineTo(1200, y + 5);
      c.lineTo(1200, y + 76);
      for (let x = 1200; x >= 0; x -= 60) c.quadraticCurveTo(x - 15, y + 84 + (x % 120 ? 7 : -4), x - 60, y + 78);
      c.fill();
      for (let i = 0; i < 90; i++) {
        const x = hash(i, 1) * 1200;
        const yy = y + 14 + hash(i, 2) * 140;
        c.fillStyle = hash(i, 3) < 0.5 ? fade('#8b5a3c', 0.5) : fade('#ecc08c', 0.6);
        c.beginPath();
        c.ellipse(x, yy, 3 + hash(i, 4) * 6, 1.5 + hash(i, 5) * 1.6, 0, 0, TAU);
        c.fill();
      }
      // 池
      const px = POND.x + 120;
      const py = POND.y - 392 + 22;
      const blob = (rx: number, ry: number, dy: number, col: string): void => {
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * TAU;
          const w = 1 + 0.05 * sin(a * 5 + 1) + 0.03 * sin(a * 9);
          c.lineTo(px + cos(a) * rx * w, py + dy + sin(a) * ry * w);
        }
        c.fill();
      };
      blob(POND.rx + 17, POND.ry + 13, 1, PAL.paperL);
      blob(POND.rx + 13, POND.ry + 10, 1, '#8b5a3c');
      blob(POND.rx, POND.ry, 2, MUDD);
      blob(POND.rx - 4, POND.ry - 3, 5, MUD);
      c.fillStyle = MUDL;
      for (const [x, yy, w] of [[-50, -4, 22], [30, 8, 30], [56, -6, 12], [-12, 14, 16]]) {
        c.beginPath();
        c.ellipse(px + x, py + yy + 3, w, 2.6, 0, 0, TAU);
        c.fill();
      }
    });
  }
  v.c.drawImage(ground, -120, 370, 1200, 180);
}
/** 池の手前のふち。沈んだ体の下を隠す */
function pondFront(c: C2D, t: number, wide = 1): void {
  if (wide > 1) {
    // あふれた泥
    c.save();
    c.translate(POND.x, 0);
    c.scale(wide, 1);
    c.translate(-POND.x, 0);
  }
  c.fillStyle = MUD;
  c.beginPath();
  c.moveTo(POND.x - 82, POND.y + 4);
  for (let i = 0; i <= 12; i++) c.lineTo(POND.x - 82 + i * 13.7, POND.y + 4 + sin(i * 1.7 + t * 5) * 2.2);
  c.quadraticCurveTo(POND.x + 66, POND.y + 25, POND.x, POND.y + 25);
  c.quadraticCurveTo(POND.x - 66, POND.y + 25, POND.x - 82, POND.y + 4);
  c.fill();
  if (wide > 1) c.restore();
}

// ───────── 見物人 ─────────
type Shape2 = [string, (c: C2D) => void];
const el = (x: number, y: number, a: number, b: number, r = 0) => (c: C2D) => c.ellipse(x, y, a, b, r, 0, TAU);
const pl = (...p: number[]) => (c: C2D) => {
  for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]);
  c.closePath();
};
const guests = new Map<string, HTMLCanvasElement>();
whenLost(() => guests.clear());
/** 祭りに来た動物たち。k=種類、team=うちわの色、yell=口を開けている */
function guest(k: number, team: number, yell: boolean, px: number): HTMLCanvasElement {
  const key = `${k}|${team}|${yell}|${px}`;
  let g = guests.get(key);
  if (g) return g;
  const col = team ? PAL.zure : PAL.michi;
  const colD = team ? PAL.zureD : PAL.michiD;
  const skin = ['#f0a04b', '#9c7352', '#f5efe4', '#7dbb5a', '#e8705f'][k];
  const robe = [PAL.indigo, PAL.purple, PAL.leafD, PAL.straw, PAL.nightL][k];
  const ears: Shape2[][] = [
    [[skin, pl(24, 34, 27, 12, 42, 26)], [skin, pl(76, 34, 73, 12, 58, 26)], [PAL.ink, pl(27, 21, 27, 12, 34, 19)], [PAL.ink, pl(73, 21, 73, 12, 66, 19)]],
    [[skin, el(29, 25, 9, 9)], [skin, el(71, 25, 9, 9)], [PAL.woodX, el(29, 25, 5, 5)], [PAL.woodX, el(71, 25, 5, 5)]],
    [[skin, el(38, 12, 7, 19, -0.15)], [skin, el(62, 12, 7, 19, 0.2)], [PAL.pink, el(38, 13, 3, 13, -0.15)], [PAL.pink, el(62, 13, 3, 13, 0.2)]],
    [[PAL.nori, pl(22, 34, 30, 14, 40, 20, 50, 10, 60, 20, 70, 14, 78, 34)], [PAL.waterL, el(50, 19, 14, 5)]],
    [[PAL.goldL, pl(30, 28, 32, 8, 44, 22)], [PAL.goldL, pl(70, 28, 68, 8, 56, 22)], [PAL.nori, el(50, 26, 20, 9)]],
  ];
  const body: Shape2[] = [
    [skin, (c) => (c.moveTo(78, 78), c.lineTo(96, 44), c.lineTo(104, 49), c.lineTo(90, 88), c.closePath())],
    [col, el(103, 30, 17, 17)],
    [colD, pl(100, 45, 105, 45, 101, 62, 97, 61)],
    [robe, pl(28, 68, 72, 68, 88, 130, 12, 130)],
    [PAL.paperL, pl(38, 66, 62, 66, 50, 90)],
    ...ears[k],
    [skin, el(50, 44, 30, 27)],
  ];
  g = bake(130, 130, px, (c) => {
    c.lineJoin = 'round';
    c.strokeStyle = c.fillStyle = PAL.paperL;
    c.lineWidth = 6;
    for (const [, f] of body) c.beginPath(), f(c), c.stroke();
    for (const [q, f] of body) (c.fillStyle = q), c.beginPath(), f(c), c.fill();
    text(c, team ? 'ヅ' : 'ミ', 103, 31, { size: 19, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
    // 顔
    if (k === 1) (c.fillStyle = PAL.woodD), c.beginPath(), c.ellipse(38, 42, 10, 8, -0.3, 0, TAU), c.ellipse(62, 42, 10, 8, 0.3, 0, TAU), c.fill();
    if (k === 0) (c.fillStyle = PAL.paperL), c.beginPath(), c.ellipse(50, 56, 20, 12, 0, 0, TAU), c.fill();
    c.fillStyle = PAL.white;
    c.beginPath();
    c.ellipse(39, 42, 6, 7, 0, 0, TAU);
    c.ellipse(61, 42, 6, 7, 0, 0, TAU);
    c.fill();
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.ellipse(team ? 37 : 41, 43, 3.2, 4, 0, 0, TAU);
    c.ellipse(team ? 59 : 63, 43, 3.2, 4, 0, 0, TAU);
    c.fill();
    if (k === 3) (c.fillStyle = PAL.gold), c.beginPath(), c.ellipse(50, 56, 11, yell ? 8 : 5, 0, 0, TAU), c.fill();
    c.fillStyle = yell ? PAL.umeD : PAL.ink;
    c.beginPath();
    if (yell) c.ellipse(50, 57, 7, 7.5, 0, 0, TAU);
    else c.ellipse(50, 56, 6, 1.8, 0, 0, TAU);
    c.fill();
  });
  guests.set(key, g);
  return g;
}
/** 見物人の列。shift は左右それぞれのずれ、up は跳ねの強さ */
function crowd(v: View, team: 0 | 1, x0: number, n: number, shift: number, beat: number, yell: boolean, lean: number, toss = 0): void {
  const c = v.c;
  for (let i = 0; i < n; i++) {
    const h = hash(i, team + 5);
    const x = x0 + i * 62 + shift * (0.75 + h * 0.4);
    if (x < -70 || x > 1030) continue;
    const y = 398 - Math.abs(sin(v.time * (3 + h * 2) + i)) * 5 - beat * (10 + h * 12) - toss * (60 + h * 110);
    const k = (i * 2 + team * 3 + (i > 4 ? 1 : 0)) % 5;
    c.save();
    c.translate(x, y);
    c.rotate(lean + sin(v.time * 5 + i * 2) * 0.05 + toss * (h - 0.5) * 3);
    c.scale(0.86, 0.86 * (1 + beat * 0.08));
    c.drawImage(guest(k, team, yell || h > 0.7, v.px), -65, -122, 130, 130);
    c.restore();
  }
}

// ───────── 綱 ─────────
interface Pt {
  x: number;
  y: number;
}
/** sag=たるみ(px)、buzz=震え */
function rope(c: C2D, a: Pt, b: Pt, sag: number, buzz: number, t: number): Pt {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + sag * 2 + sin(t * 70) * buzz * 2;
  const path = (): void => {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo(mx, my, b.x, b.y);
    c.stroke();
  };
  c.lineCap = 'round';
  for (const [w, col] of [[21, PAL.paperL], [16, PAL.strawD], [11, PAL.straw]] as const) {
    c.lineWidth = w;
    c.strokeStyle = col;
    path();
  }
  c.save();
  c.lineCap = 'butt';
  c.setLineDash([5, 9]);
  c.lineWidth = 11;
  c.strokeStyle = PAL.strawL;
  path();
  c.restore();
  return { x: mx, y: (a.y + b.y) / 4 + my / 2 };
}
/** 綱の真ん中の赤い布 */
function cloth(c: C2D, p: Pt, sway: number, t: number): void {
  c.save();
  c.translate(p.x, p.y);
  const tail = (d: number, w: number): void => {
    const e = clamp(sway * 3, -26, 26) + sin(t * 6 + d) * 4;
    c.beginPath();
    c.moveTo(d - w, 0);
    c.lineTo(d + w, 0);
    c.lineTo(d + w + e + 5, 42);
    c.lineTo(d + e, 35);
    c.lineTo(d - w + e - 5, 42);
    c.closePath();
  };
  c.lineJoin = 'round';
  for (const d of [-7, 8]) {
    tail(d, 8);
    c.lineWidth = 6;
    c.strokeStyle = PAL.paperL;
    c.stroke();
    c.fillStyle = d < 0 ? PAL.redD : PAL.red;
    c.fill();
  }
  c.fillStyle = PAL.paperL;
  c.beginPath();
  c.roundRect(-15, -14, 30, 28, 8);
  c.fill();
  c.fillStyle = PAL.red;
  c.beginPath();
  c.roundRect(-12, -11, 24, 22, 6);
  c.fill();
  c.restore();
}

// ───────── 主役 ─────────
interface Body {
  x: number;
  y: number;
  angle: number;
  act: HeroAct;
  mood: HeroMood;
  squash: number;
  t?: number;
  /** 綱を持つ手。体の向きに合わせた、足もとからの単位 */
  hand: [number, number] | null;
  look?: [number, number];
}
/** 綱を持っている人の構え。f=体の向き(1 右)、x=足もと、drag=引きずられる強さ 0〜1 */
function stance(p: Side, q: Side, x: number, f: 1 | -1, a: number, beat: number, drag: number, time: number): Body {
  const t = p.t + a;
  const b: Body = { x, y: FLOOR, angle: 0, act: 'idle', mood: 'normal', squash: 0, hand: [17, -12], look: [0.9, 0] };
  const shake = sin(time * 60) * 1.6;
  if (p.act === PULL) {
    const w = 0.24 + 0.26 * p.k + beat * 0.16;
    b.act = 'push';
    b.angle = -f * w;
    b.x = x - f * (16 + 16 * p.k) + shake * p.k;
    b.y = FLOOR + 4;
    b.mood = p.st > 45 ? 'angry' : 'scared';
    b.squash = beat * 0.2 - 0.05;
    b.hand = [19, -12];
  } else if (p.act === BRACE) {
    b.act = 'brace';
    b.angle = -f * 0.13;
    b.squash = -0.42 + 0.3 * Math.max(0, 1 - t / 8) + sin(time * 40) * 0.02;
    b.mood = 'angry';
    b.x = x - f * 8 + shake * drag;
    b.hand = [15, -9];
  } else if (p.act === LOOSE) {
    b.act = 'cheer';
    b.mood = 'smug';
    b.angle = f * 0.12;
    b.y = FLOOR - hump(t / 20) * 26;
    b.squash = 0.2;
    b.hand = null;
  } else if (p.act === STAG) {
    const k = clamp(t / 20, 0, 1);
    b.act = 'fall';
    b.mood = 'scared';
    b.angle = f * (0.75 * hump(k * 0.9 + 0.05));
    b.x = x + f * hump(k) * 18;
    b.hand = [16, -9];
  } else if (p.act === SLIP) {
    if (t < TAME) {
      // 溜め。手ごたえが急に消えて、のけぞったまま固まる
      b.act = 'panic';
      b.mood = 'scared';
      b.angle = -f * (0.35 + 0.35 * (t / TAME));
      b.x = x - f * 26;
      b.y = FLOOR - 4;
      b.hand = [16, -20];
    } else {
      const k = (t - TAME) / 14;
      const land = clamp((t - TAME - 14) / 8, 0, 1);
      b.hand = null;
      b.mood = 'dizzy';
      b.x = x - f * (26 + 58 * ease(k));
      if (k < 1) {
        b.act = 'dead';
        b.y = FLOOR - hump(k * 0.94 + 0.03) * 92;
        b.angle = -f * (0.7 + 0.75 * k);
      } else {
        b.act = 'sit';
        b.y = FLOOR + 3 - hump(land) * 14;
        b.squash = -0.65 * (1 - land) + sin(t * 0.3) * 0.04;
        b.angle = -f * 0.34 + sin(t * 0.16) * 0.1;
      }
    }
  } else if (p.out) {
    b.act = 'sad';
    b.mood = 'dizzy';
    b.angle = f * (0.22 + 0.06 * sin(time * 12)) + f * drag * 0.25;
    b.squash = sin(time * 12) * 0.12 - 0.1;
    b.x = x + shake * drag * 2;
    b.hand = [15, -7];
  } else if (drag > 0.25) {
    // 引きずられる。つんのめって足が滑る
    b.act = 'run';
    b.t = time * 1.6;
    b.mood = 'scared';
    b.angle = f * (0.2 + 0.4 * drag);
    b.x = x + shake;
    b.hand = [18, -15];
  } else {
    b.act = 'push';
    b.mood = p.st < 35 ? 'sleepy' : 'normal';
    b.squash = sin(time * (p.st < 60 ? 11 : 5)) * (p.st < 60 ? 0.07 : 0.03);
    b.angle = -f * 0.06;
    b.hand = [19, -12];
  }
  if (q.act === SLIP && p.act === REST && !p.out) {
    b.act = 'cheer';
    b.mood = 'smug';
    b.angle = 0;
    b.hand = null;
    b.y = FLOOR - Math.abs(sin(time * 9)) * 14;
  }
  return b;
}
const handOf = (b: Body, f: number): Pt => {
  if (!b.hand) return { x: b.x + f * 58, y: FLOOR - 16 };
  const px = b.hand[0] * f * SC;
  const py = (b.hand[1] + 17) * SC;
  const s = sin(b.angle);
  const k = cos(b.angle);
  return { x: b.x + px * k - py * s, y: b.y - 17 * SC + px * s + py * k };
};
/** 泥はね。体の上に、いつも同じ所へ付ける */
function mudOn(c: C2D, x: number, y: number, angle: number, sc: number, seed: number): void {
  c.save();
  c.translate(x, y - 17 * sc);
  c.rotate(angle);
  c.scale(sc, sc);
  const spot = (px: number, py: number, r: number): void => {
    c.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * TAU;
      const q = r * (1 + 0.13 * sin(a * 3 + px) + 0.09 * sin(a * 5 + py));
      c.lineTo(px + cos(a) * q, py + sin(a) * q * 0.86);
    }
    c.fill();
  };
  for (const [dx, dy, col] of [[0.35, 0.5, MUDD], [0, 0, MUD]] as const) {
    c.fillStyle = col;
    for (const [px, py, r] of [[-7, -12, 5], [9, 5, 4.4], [-10, 5, 3.6], [2, 12, 4], [10, -10, 2.4], [-2, 0.5, 1.5]]) spot((seed ? -px : px) + dx, py + dy, r);
    c.fillRect(-8 + dx, -10 + dy, 1.8, 8);
    c.fillRect(8 + dx, 6 + dy, 1.6, 6);
  }
  c.restore();
}
function person(v: View, i: 0 | 1, b: Body, f: 1 | -1, mud: number): void {
  if (b.y > FLOOR - 200) shade(v.c, b.x, FLOOR + 3, 52 * clamp(1 - (FLOOR - b.y) / 260, 0.3, 1));
  hero(v, i, b.x, b.y, { face: f, scale: SC, angle: b.angle, act: b.act, mood: b.mood, squash: b.squash, look: b.look, t: b.t ?? v.time });
  if (mud) mudOn(v.c, b.x, b.y, b.angle, SC, i);
}
/** 綱を握るこぶし */
function fist(c: C2D, i: 0 | 1, h: Pt, f: number, a: number): void {
  for (const d of [0, 19]) {
    const x = h.x - f * d * cos(a);
    const y = h.y - f * d * sin(a);
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(x, y, 13.5, 0, TAU);
    c.fill();
    c.fillStyle = i ? PAL.zureD : PAL.michiD;
    c.beginPath();
    c.arc(x, y, 11, 0, TAU);
    c.fill();
    c.fillStyle = i ? PAL.zure : PAL.michi;
    c.beginPath();
    c.arc(x - 1.5, y - 2, 8.6, 0, TAU);
    c.fill();
  }
}
/** 頭の上の名札 */
function tag(v: View, i: 0 | 1, x: number, y: number): void {
  const mine = v.me === i;
  text(v.c, mine ? `${v.names[i]}(あなた)` : v.names[i], clamp(x, 70, 890), y, { size: mine ? 17 : 14, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: i ? PAL.zureX : PAL.michiX, strokeW: 5 });
}
/** 池に頭から刺さった人。k=飛びこんでからのフレーム */
function dive(v: View, i: 0 | 1, x0: number, k: number, f: 1 | -1, mud: number, out: number): void {
  const c = v.c;
  if (k < 0) return;
  if (k < 1) {
    // 飛ぶ
    const x = lerp(x0, POND.x, k);
    const y = FLOOR - sin(k * Math.PI * 0.86) * 190;
    person(v, i, { x, y, angle: f * (0.3 + 2.84 * ease(k)), act: 'panic', mood: 'scared', squash: 0.2, hand: null }, f, mud);
    return;
  }
  if (out <= 0) {
    // 刺さって足をばたばた
    c.save();
    c.beginPath();
    c.rect(0, 0, VIEW_W, POND.y + 8);
    c.clip();
    const w = sin(v.time * 26) * 0.09;
    hero(v, i, POND.x, POND.y + 62, { face: f, scale: SC, angle: Math.PI + w, act: 'run', t: v.time * 1.7, mood: 'dizzy' });
    c.restore();
    pondFront(c, v.time);
    return;
  }
  // 泥だらけで立ちあがる
  const y = POND.y + 6 - smooth(out) * 26;
  c.save();
  c.beginPath();
  c.rect(0, 0, VIEW_W, POND.y + 8);
  c.clip();
  hero(v, i, POND.x, y + 24, { face: f, scale: SC, act: 'sad', mood: 'dizzy' });
  mudOn(c, POND.x, y + 24, 0, SC, i);
  c.fillStyle = MUD;
  c.beginPath();
  c.ellipse(POND.x, y - 88, 40, 17, 0, Math.PI, TAU);
  c.fill();
  c.restore();
  pondFront(c, v.time);
}

// ───────── ムスビさま ─────────
function god(v: View, x: number, y: number, mood: MusubiMood, tilt: number, o: { mud?: number; talk?: number; arms?: number; rope?: boolean; rot?: number; size?: number } = {}): void {
  const c = v.c;
  const S = o.size ?? 292;
  c.save();
  c.translate(x, y - S / 2);
  c.rotate(o.rot ?? 0);
  drawMusubi(c, { x: 0, y: S / 2, size: S, t: v.time, mood, tilt, talk: o.talk, arms: o.arms, look: [-1, 0.2], crown: true, paddle: false });
  if (o.rope) {
    // 胴に巻いた綱
    c.rotate(tilt);
    for (const [w, col] of [[25, PAL.paperL], [20, PAL.strawD], [14, PAL.straw]] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(-S * 0.47, S * 0.12);
      c.quadraticCurveTo(0, S * 0.24, S * 0.47, S * 0.12);
      c.stroke();
    }
    c.save();
    c.setLineDash([6, 10]);
    c.lineWidth = 14;
    c.strokeStyle = PAL.strawL;
    c.stroke();
    c.restore();
  }
  if (o.mud) {
    c.save();
    c.scale(S / 100, S / 100);
    c.fillStyle = MUD;
    c.beginPath();
    c.moveTo(-30, -26);
    c.quadraticCurveTo(-20, -54, 2, -53);
    c.quadraticCurveTo(24, -52, 33, -26);
    for (const [a, b] of [[27, -8], [20, -20], [12, -14], [5, -24], [-4, -2], [-12, -21], [-20, -6], [-30, -26]]) c.quadraticCurveTo(a + 4, b, a, b);
    c.fill();
    c.fillStyle = MUDL;
    c.beginPath();
    c.ellipse(-8, -42, 9, 3.4, -0.5, 0, TAU);
    c.fill();
    c.fillStyle = MUD;
    for (const [a, b, r] of [[-38, 12, 6], [36, 6, 7], [24, 30, 8], [-20, 34, 7]]) c.beginPath(), c.ellipse(a, b, r, r * 0.8, 0, 0, TAU), c.fill();
    c.restore();
  }
  c.restore();
}

/** 画面(レンズ)に飛んだ泥。k 0→1 で垂れて消える。big は画面を覆う大きさ */
function lens(c: C2D, k: number, big: boolean): void {
  if (k <= 0 || k >= 1) return;
  const n = big ? 26 : 9;
  c.fillStyle = MUD;
  for (let pass = 0; pass < 2; pass++) {
    c.fillStyle = pass ? MUD : MUDD;
    for (let i = 0; i < n; i++) {
      const h = hash(i, big ? 31 : 17);
      const g = hash(i, 3);
      const x = big ? ((i % 7) / 6) * 960 + (h - 0.5) * 90 : 960 * hash(i, 8);
      const y0 = big ? Math.floor(i / 7) * 170 + (g - 0.5) * 80 : 60 + 400 * hash(i, 9);
      const r = (big ? 96 + h * 60 : 14 + h * 26) * ease(k * 14) * (1 - smooth((k - (big ? 0.16 : 0.55)) / (big ? 0.6 : 0.45)));
      const y = y0 + smooth((k - 0.1) / 0.8) * (big ? 260 + g * 420 : 50 + g * 130);
      const o = pass ? 0 : 5;
      const w = r * (0.2 + g * 0.16);
      c.beginPath();
      for (let j = 0; j <= 48; j++) {
        const a = (j / 48) * TAU;
        const q = r * (1 + 0.1 * sin(a * 3 + i) + 0.07 * sin(a * 5 + i * 2));
        c.lineTo(x + cos(a) * q * 1.08 + o, y0 + sin(a) * q * 0.94 + o);
      }
      c.fill();
      // 垂れた筋と、先のしずく
      if (y > y0) {
        c.beginPath();
        c.moveTo(x - w * 1.5 + o, y0 + o);
        c.quadraticCurveTo(x - w * 0.6 + o, y0 + (y - y0) * 0.4, x - w * 0.75 + o, y0 + (y - y0) + r * 0.7);
        c.arc(x + o, y + r * 0.7 + o, w * 0.85, Math.PI, 0, true);
        c.quadraticCurveTo(x + w * 0.6 + o, y0 + (y - y0) * 0.4, x + w * 1.5 + o, y0 + o);
        c.fill();
      }
    }
  }
}

// ───────── 文字と表示 ─────────
/** 掛け声。オーは溜めて大きくなり、エスで破裂する */
function shout(v: View, bt: number, half: number, grin: boolean, late: boolean): void {
  const c = v.c;
  const y = 122;
  c.save();
  if (bt < half) {
    const k = bt / half;
    c.translate(480, y);
    c.scale(0.55 + 0.5 * k, 0.55 + 0.4 * k);
    c.rotate(sin(v.time * 40) * 0.012 * k * 3);
    // エスまでの残りを、縮む輪で見せる
    c.lineWidth = 7;
    c.strokeStyle = fade(grin ? PAL.purpleL : PAL.goldL, 0.25 + 0.65 * k);
    c.beginPath();
    c.arc(0, 0, 62 + (1 - k) * 90, 0, TAU);
    c.stroke();
    text(c, 'オー', 0, 2, { size: 56, font: 'head', align: 'center', base: 'middle', color: grin ? PAL.purpleL : PAL.paperL, stroke: grin ? PAL.purpleD : PAL.ink, strokeW: 10 });
  } else {
    const k = bt - half;
    const z = k < 4 ? 0.8 + k * 0.22 : 1.35 + 0.3 * Math.max(0, 1 - (k - 4) / 8);
    c.globalAlpha = clamp((34 - k) / 8, 0, 1);
    c.translate(480, y);
    c.scale(z, z);
    c.fillStyle = grin ? PAL.purple : late ? PAL.orange : PAL.red;
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + 0.1;
      const r = i & 1 ? 1 : 0.76 + 0.05 * sin(i * 3 + k);
      c.lineTo(cos(a) * 92 * r, sin(a) * 52 * r);
    }
    c.closePath();
    c.stroke();
    c.fill();
    text(c, 'エス!', 4, 3, { size: 54, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 8 });
  }
  c.restore();
}
/** 体力と勝ち星 */
function gauge(v: View, i: 0 | 1, p: Side, wins: number): void {
  const c = v.c;
  const x = i ? 588 : 16;
  const y = 14;
  panel(c, x, y, 248, 58, { kind: 'dark', r: 14 });
  const low = p.st < 30;
  drawFace(c, i, x + 31, y + 31, 19, p.act === SLIP ? 'dizzy' : p.out ? 'dizzy' : low ? 'scared' : p.act === PULL ? 'angry' : 'normal');
  text(c, v.names[i], x + 60, y + 18, { size: 15, font: 'head', base: 'middle', color: PAL.paperL, max: 110 });
  progress(c, x + 60, y + 34, 174, 13, p.st / 100, p.out ? PAL.stone : low ? (sin(v.time * 18) > 0 ? PAL.redL : PAL.red) : i ? PAL.zureL : PAL.michiL);
  for (let k = 0; k < 2; k++) {
    const cx = x + 198 + k * 26;
    const on = wins > k;
    c.fillStyle = on ? PAL.gold : fade(PAL.paperL, 0.22);
    c.beginPath();
    c.arc(cx, y + 18, 10, 0, TAU);
    c.fill();
    if (on) text(c, '勝', cx, y + 18.5, { size: 13, font: 'head', align: 'center', base: 'middle', color: PAL.redD });
  }
}
const CMDS: [string, string, number][] = [['A', '引く', PULL], ['B', 'ふんばる', BRACE], ['C', '抜く', LOOSE]];
/** 足もとの操作の札。いま出している手が光る */
function commands(v: View, i: 0 | 1, p: Side, two: boolean): void {
  if (v.me >= 0 && v.me !== i) return;
  const c = v.c;
  const w = two ? 268 : 370;
  const x = v.me >= 0 ? 480 - w / 2 : i ? 944 - w : 16;
  panel(c, x, 491, w, 40, { kind: 'dark', r: 12 });
  const list = two ? CMDS.slice(0, 2) : CMDS;
  let at = x + 14;
  for (const [k, s, act] of list) {
    const on = p.act === act;
    at += keycap(c, keyOf(k, i), at, 511, { size: 25, hot: on, press: on ? 1 : 0 }) + 7;
    c.globalAlpha = k === 'C' && p.cd > 0 && !on ? 0.4 : 1;
    at += text(c, s, at, 512, { size: 18, font: 'head', base: 'middle', color: on ? PAL.goldL : PAL.paperL }) + 20;
    c.globalAlpha = 1;
  }
}

// ───────── 1枚を描く ─────────
export function draw(v: View, s: State, prev: State): void {
  const c = v.c;
  const same = prev.ph === s.ph && s.stop === 0;
  const a = same ? v.a : 1;
  const t = s.t - 1 + a;
  const late = s.ph === 'vs' && s.t >= LATE;
  const dimmed = s.ph === 'god' || s.ph === 'end' || (s.ph === 'turn' && s.t > 105);
  fair(v, 0, dimmed ? 0.34 : 0.12);
  if (dimmed) {
    c.fillStyle = fade(PAL.redD, 0.22);
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // 寄り
  let z = 1;
  let zx = 480;
  let zy = FLOOR - 60;
  if (s.ph === 'vs' || s.ph === 'god') {
    for (let i = 0; i < 2; i++) {
      const p = s.p[i];
      if (p.act !== SLIP || p.t < TAME) continue;
      const k = 1 + 0.17 * smooth((p.t - TAME) / 6) * (1 - smooth((p.t - TAME - 24) / 14));
      if (k > z) {
        z = k;
        zx = s.ph === 'god' ? 260 : vsX(i, s.r);
      }
    }
  } else if (s.ph === 'fall') {
    z = 1 + 0.32 * smooth((t - 14) / 24) * (1 - smooth((t - 150) / 26));
    zy = FLOOR - 40;
    zx = 480 + (vsX(1 - s.lose, s.r) - 480) * 0.9;
  } else if (s.ph === 'end') z = 1 + 0.16 * smooth((t - 6) / 26) * (1 - smooth((t - 90) / 26));
  c.save();
  if (z > 1.001) {
    c.translate(zx, zy);
    c.scale(z, z);
    c.translate(-zx, -zy);
  }
  const beat = s.ph === 'vs' || s.ph === 'god' ? Math.max(0, 1 - Math.max(0, s.bt - (s.ph === 'god' ? HALF : s.half)) / 16) * (s.bt >= (s.ph === 'god' ? HALF : s.half) ? 1 : 0) : 0;
  if (s.ph === 'vs' || s.ph === 'fall' || s.ph === 'gap' || s.ph === 'turn') drawVs(v, s, prev, a, t, beat);
  else if (s.ph === 'god') drawGod(v, s, prev, a, beat);
  else drawEnd(v, s, t);
  v.parts.draw(c, 'front');
  c.restore();

  // 表示
  if (s.ph === 'vs') {
    if (s.stop === 0 || s.bt > 0) shout(v, s.bt, s.half, false, late);
    if (s.t >= LATE) banner(v, '仕上げ!', s.t - LATE, 80, { sub: '掛け声が速くなる', y: 225 });
  }
  if (s.ph === 'vs' || s.ph === 'fall' || s.ph === 'gap') {
    gauge(v, 0, s.p[0], s.wins[0]);
    gauge(v, 1, s.p[1], s.wins[1]);
    if (s.ph !== 'fall') hudTime(v, s.ph === 'vs' ? BOUT - s.t : BOUT);
    if (s.ph !== 'fall') {
      commands(v, 0, s.p[0], false);
      commands(v, 1, s.p[1], false);
    }
  }
  if (s.ph === 'gap') banner(v, s.n > 1 ? '三本目 大一番!' : '二本目', s.t, GAP - 4, { y: 200, color: PAL.gold });
  if (s.ph === 'fall') {
    lens(c, (t - 41) / 95, false);
    banner(v, `${v.names[1 - s.lose]}の一本!`, s.t - 96, 92, { y: 150, color: s.lose ? PAL.michi : PAL.zure, sub: `${v.names[s.lose]}、泥だらけ` });
  }
  if (s.ph === 'turn') {
    banner(v, `${v.names[s.winner]}の勝ち!`, s.t, 104, { y: 170, color: s.winner ? PAL.zure : PAL.michi, sub: s.wins[0] + s.wins[1] === 3 ? '二対一の大接戦' : '二本つづけて取った' });
    banner(v, 'ムスビさま、飛び入り!', s.t - 206, 94, { y: 150, sub: 'いまだけ味方。2人で引け!' });
  }
  if (s.ph === 'god' || s.ph === 'end') {
    hudScore(v, Math.floor(s.el / 60), MARKS, { unit: '秒', low: true });
    if (s.ph === 'god') {
      hudTime(v, GOD.limit - s.el);
      shout(v, s.bt, HALF, !!s.kind, false);
      commands(v, 0, s.p[0], true);
      commands(v, 1, s.p[1], true);
      const first = s.kind ? s.ng === 1 : s.el < 175;
      if (first && s.bt < 66) for (const i of [0, 1] as const) if (v.me < 0 ? i === 0 : v.me === i) cue(v, i, s.kind ? '抜く気だ! ふんばれ' : '2人そろって「エス」で引け', v.me < 0 || s.kind ? 300 : 222, 205, s.kind ? 'B' : 'A');
    } else if (s.ok) {
      lens(c, (t - 47) / 84, true);
      banner(v, 'ムスビさまに勝った!', s.t - 136, 106, { y: 140, color: PAL.gold, sub: `${(Math.round(s.el / 6) / 10).toFixed(1)}秒` });
    } else {
      lens(c, (t - 45) / 95, false);
      banner(v, 'ムスビさまの勝ち', s.t - 100, 105, { y: 140, color: PAL.purple, sub: '2人そろって、池の底' });
    }
  }
  drawPops(v);
}

function lineVs(v: View, s: State, L: Body, R: Body, sway: number, tight: number): void {
  const c = v.c;
  const h0 = handOf(L, 1);
  const h1 = handOf(R, -1);
  const m = rope(c, h0, h1, lerp(24, 0, tight), tight > 0.6 ? tight : 0, v.time);
  cloth(c, m, sway, v.time);
  if (L.hand) fist(c, 0, h0, 1, L.angle * 0.4);
  if (R.hand) fist(c, 1, h1, -1, R.angle * 0.4);
}
function tail(c: C2D, x: number, y: number, f: number): void {
  rope(c, { x, y }, { x: x - f * 118, y: FLOOR - 2 }, 12, 0, 0);
}

function drawVs(v: View, s: State, prev: State, a: number, t: number, beat: number): void {
  const c = v.c;
  const r = lerp(prev.ph === s.ph ? prev.r : s.r, s.r, a);
  const vr = s.vr * M;
  const yellL = s.ph === 'vs' && s.bt < s.half;
  const calm = s.ph === 'gap' || s.ph === 'turn';
  const rr = calm ? 0 : r;
  // 出直しの間は、外から歩いて戻る
  const thud = s.ph === 'turn' ? clamp((t - 150) / 40, 0, 1) : 0;
  const flee = s.ph === 'turn' ? smooth((t - 176) / 60) : 0;
  crowd(v, 0, -18, 7, rr * M * 0.55, beat, yellL, clamp(rr * 0.09, -0.2, 0.2), hump(thud) * 0.35);
  crowd(v, 1, 592, 7, rr * M * 0.55 + flee * 520, beat, yellL, clamp(rr * 0.09, -0.2, 0.2) + flee * 0.3, hump(thud));
  drawGround(v);
  v.parts.draw(c, 'back');
  if (s.ph === 'fall') {
    const l = s.lose;
    const w = (1 - l) as 0 | 1;
    const f = (l ? -1 : 1) as 1 | -1;
    const x0 = vsX(l, s.r);
    const wx = vsX(w, s.r);
    // 勝った人: 綱がゆるんで尻もち → 万歳
    const wb: Body = t < 44
      ? { x: wx + f * 30, y: FLOOR, angle: f * 0.3, act: 'panic', mood: 'normal', squash: 0, hand: null }
      : { x: wx, y: FLOOR - Math.abs(sin(t * 0.14)) * 46, angle: sin(t * 0.14) * 0.12, act: 'cheer', mood: 'happy', squash: 0.1, hand: null };
    if (s.p[l].act === SLIP && t < 12) person(v, l, stance(s.p[l], s.p[w], x0, f, a, 0, 1, v.time), f, s.p[l].mud);
    else dive(v, l, x0, (t - 10) / 30, f, s.p[l].mud, clamp((t - 122) / 20, 0, 1));
    person(v, w, wb, (-f) as 1 | -1, s.p[w].mud);
    // 池の中から伸びる綱
    if (t < 40) rope(c, { x: lerp(x0, POND.x, clamp((t - 10) / 30, 0, 1)), y: FLOOR - 40 }, { x: wx + f * 62, y: FLOOR - 30 }, 30, 0, 0);
    else rope(c, { x: POND.x + f * 108, y: FLOOR + 10 }, { x: wx + f * 90, y: FLOOR + 6 }, 4, 0, 0);
    if (t < 40) tag(v, l, x0, FLOOR - 160);
    return;
  }
  if (calm) {
    const k = s.ph === 'gap' ? smooth(t / 44) : 1;
    if (s.ph === 'turn' && t > 106) {
      const gx = godX(0);
      if (t < 150) {
        const k2 = clamp((t - 106) / 44, 0, 1);
        shade(c, gx, FLOOR + 6, 40 + 120 * k2, 0.2 + 0.3 * k2);
        if (t > 138) god(v, gx, lerp(-60, FLOOR + 12, (t - 138) / 12), 'angry', 0, { arms: 1 });
      } else {
        const q = (t - 150) / 24;
        c.save();
        c.translate(gx, FLOOR + 12);
        const sq = q < 1 ? 1 - 0.3 * (1 - q) * cos(q * 9) : 1;
        c.scale(2 - sq, sq);
        shade(c, 0, 0, 150);
        god(v, 0, 0, t < 205 ? 'laugh' : 'angry', 0, { talk: t > 180 && t < 205 ? 1 : 0, arms: 0.5, rope: t > 200 });
        c.restore();
      }
    }
    for (const i of [0, 1] as const) {
      const f = (i ? -1 : 1) as 1 | -1;
      let x = vsX(i, 0) - f * (1 - k) * 260;
      let y = FLOOR;
      let act: HeroAct = k < 1 ? 'run' : 'push';
      let mood: HeroMood = s.p[i].mud ? 'angry' : 'smug';
      let angle = 0;
      let face = f;
      if (s.ph === 'turn') {
        const win = s.winner === i;
        act = win ? 'cheer' : 'sad';
        mood = win ? 'happy' : 'sleepy';
        y -= win ? Math.abs(sin(t * 0.13)) * 30 : 0;
        if (t > 105) (act = 'panic'), (mood = 'scared'), (y = FLOOR - Math.abs(sin(t * 0.9)) * 4), (face = 1);
        // 着地の地ひびきで、2人とも左へ飛ばされて並ぶ
        const front = s.lose === i;
        const to = teamX(front, 0);
        if (t > 150) {
          const q = clamp((t - 150) / 44, 0, 1);
          x = lerp(x, to, q);
          y = FLOOR - hump(q) * (i ? 250 : 120);
          angle = i ? -TAU * smooth(q) : -0.5 * hump(q);
          act = q < 1 ? 'fall' : 'push';
          mood = q < 1 ? 'scared' : 'angry';
          face = 1;
        }
      }
      person(v, i, { x, y, angle, act, mood, squash: 0, hand: null }, face, s.p[i].mud);
      if (y > FLOOR - 60) tag(v, i, x, FLOOR - 158);
    }
    if (s.ph === 'gap' && k > 0.98) {
      const L: Body = { x: vsX(0, 0), y: FLOOR, angle: 0, act: 'push', mood: 'normal', squash: 0, hand: [19, -12] };
      lineVs(v, s, L, { ...L, x: vsX(1, 0) }, 0, 0.3);
    }
    return;
  }
  // 引き合い
  const d = [clamp(vr / 1.6, 0, 1), clamp(-vr / 1.6, 0, 1)];
  const L = stance(s.p[0], s.p[1], vsX(0, r), 1, a, beat, d[0], v.time);
  const R = stance(s.p[1], s.p[0], vsX(1, r), -1, a, beat, d[1], v.time);
  if (L.hand) tail(c, L.x - 20, L.y - 46, 1);
  if (R.hand) tail(c, R.x + 20, R.y - 46, -1);
  person(v, 0, L, 1, s.p[0].mud);
  person(v, 1, R, -1, s.p[1].mud);
  const slack = s.p[0].act === LOOSE || s.p[1].act === LOOSE || s.p[0].act === SLIP || s.p[1].act === SLIP;
  lineVs(v, s, L, R, vr * 2, slack ? 0 : clamp(0.25 + Math.max(s.p[0].k, s.p[1].k), 0, 1));
  if (s.p[0].act !== SLIP) tag(v, 0, L.x, Math.min(FLOOR - 158, L.y - 158));
  if (s.p[1].act !== SLIP) tag(v, 1, R.x, Math.min(FLOOR - 158, R.y - 158));
}

function drawGod(v: View, s: State, prev: State, a: number, beat: number): void {
  const c = v.c;
  const g = lerp(prev.ph === 'god' ? prev.g : s.g, s.g, a);
  const dg = s.g - (prev.ph === 'god' ? prev.g : s.g);
  const x = godX(g);
  crowd(v, 0, -18, 7, -g * 9, beat, s.bt < HALF, clamp(-dg * 3, -0.2, 0.2));
  drawGround(v);
  v.parts.draw(c, 'back');
  // 残りの長さの目盛り
  for (let i = 0; i <= 4; i++) {
    const px = godX(i) - 128;
    if (px < 566) break;
    c.fillStyle = fade(PAL.paperL, s.g >= i ? 0.9 : 0.35);
    c.fillRect(px, FLOOR + 26, 4, 14);
  }
  // 神さま
  const grin = !!s.kind;
  const es = s.bt >= HALF;
  let mood: MusubiMood = grin ? 'smug' : 'angry';
  let tilt = grin ? -0.05 : 0.05 + 0.1 * smooth(s.bt / HALF);
  let gx = x;
  const slipped = s.p[0].act === SLIP || s.p[1].act === SLIP;
  if (es && !grin) {
    const k = clamp((s.bt - HALF) / 8, 0, 1);
    tilt = 0.15 + 0.12 * k;
    if (s.bt >= GOD.judge && s.hit === 2) (mood = 'shock'), (tilt = lerp(0.27, -0.24, smooth((s.bt - GOD.judge) / 7)));
    gx += sin(v.time * 55) * 2;
  } else if (es && grin && s.bt >= GOD.judge) {
    mood = slipped ? 'laugh' : 'shock';
    tilt = slipped ? sin(v.time * 14) * 0.08 : -0.14;
  } else if (s.bt > 0 && s.bt < 30 && slipped) mood = grin ? 'smug' : 'laugh';
  // 口上がわりの後光。怒りは赤い放射、ニヤリは紫のもや
  c.save();
  c.translate(gx, FLOOR - 140);
  c.fillStyle = fade(grin ? PAL.purpleL : PAL.redL, 0.28 + 0.2 * beat);
  for (let i = 0; i < 14; i++) {
    const q = (i / 14) * TAU + v.time * (grin ? -0.25 : 0.5);
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 250 + (i & 1) * 30 + beat * 40, q, q + 0.2);
    c.fill();
  }
  c.restore();
  shade(c, gx, FLOOR + 12, 158);
  const fl = s.lose;
  const bk = (1 - fl) as 0 | 1;
  const loose = grin && es && s.bt < HALF + 30;
  const dr = clamp(-dg * 20, 0, 1);
  const B = stance(s.p[bk], s.p[bk], teamX(false, g), 1, a, beat, dr, v.time);
  const F = stance(s.p[fl], s.p[fl], teamX(true, g), 1, a, beat, dr, v.time);
  if (B.hand) tail(c, B.x - 10, B.y - 46, 1);
  const S = 292;
  const ex: Pt = { x: gx - S * 0.45, y: FLOOR + 12 - S * 0.36 - tilt * 120 };
  // 綱は体の後ろを通る。手だけ前に出す
  const tight = loose || slipped ? 0 : clamp(0.4 + Math.max(s.p[0].k, s.p[1].k) * 0.6, 0, 1);
  god(v, gx, FLOOR + 12, mood, tilt, { rope: true, talk: slipped && mood === 'laugh' ? 1 : 0 });
  person(v, bk, B, 1, s.p[bk].mud);
  const hb = handOf(B, 1);
  const hf = handOf(F, 1);
  rope(c, hb, { x: hf.x, y: hf.y }, slipped ? 14 : 0, 0, v.time);
  if (B.hand) fist(c, bk, hb, 1, B.angle * 0.4);
  person(v, fl, F, 1, s.p[fl].mud);
  const m = rope(c, hf, ex, lerp(26, 0, tight), tight > 0.7 ? tight : 0, v.time);
  cloth(c, { x: lerp(hf.x, ex.x, 0.5), y: m.y }, -dg * 40, v.time);
  if (F.hand) fist(c, fl, hf, 1, F.angle * 0.4);
  if (s.p[bk].act !== SLIP) tag(v, bk, B.x, Math.min(FLOOR - 158, B.y - 158));
  if (s.p[fl].act !== SLIP) tag(v, fl, F.x, Math.min(FLOOR - 158, F.y - 158));
  // あと何m
  const rest = Math.max(0, GOD.goal - g);
  text(c, `あと ${rest.toFixed(1)}m`, POND.x, POND.y + 9, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: MUDD, strokeW: 5 });
}

function drawEnd(v: View, s: State, t: number): void {
  const c = v.c;
  const fl = s.lose;
  const bk = (1 - fl) as 0 | 1;
  const cheer = s.ok && t > 60 ? Math.abs(sin(t * 0.12)) : 0;
  crowd(v, 0, -18, 7, 0, cheer * 1.6, true, 0);
  if (s.ok) crowd(v, 1, 592, 7, (1 - smooth((t - 90) / 40)) * 460, cheer * 1.6, true, 0);
  drawGround(v);
  v.parts.draw(c, 'back');
  const x0 = godX(s.g);
  if (s.ok) {
    const k = clamp(t / 46, 0, 1);
    const people = (): void => {
      for (const i of [bk, fl]) {
        const x = teamX(i === fl, 2);
        const back = t < 60;
        const hop = Math.abs(sin(t * 0.12 + (i === fl ? 0 : 0.7)));
        person(v, i, back
          ? { x: x - 20 - k * 20, y: FLOOR, angle: -0.5 - 0.5 * k, act: 'push', mood: 'angry', squash: 0.1, hand: null }
          : { x, y: FLOOR - hop * 74, angle: sin(t * 0.12) * 0.15, act: 'cheer', mood: 'happy', squash: 0.25 * hop, hand: null }, 1, s.p[i].mud);
      }
    };
    if (k < 1) {
      // 宙を舞う神さま
      const x = lerp(x0, POND.x, k);
      const y = FLOOR + 12 - sin(k * Math.PI * 0.8) * 210;
      shade(c, x, FLOOR + 14, 150 * (1 - 0.5 * hump(k)));
      people();
      rope(c, { x: teamX(true, 2) + 20, y: FLOOR - 60 }, { x: x - 40, y: y - 140 }, 30 * hump(k), 0, 0);
      god(v, x, y, 'shock', 0, { arms: 1, rot: -2.5 * smooth(k) });
    } else {
      const up = smooth((t - 128) / 26);
      const wide = 1 + 1.05 * ease((t - 46) / 20);
      for (const [rx, ry, col] of [[92, 27, PAL.paperL], [89, 25, MUDD], [86, 22, MUD]] as const) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(POND.x, POND.y + 5, rx * wide, ry, 0, 0, TAU);
        c.fill();
      }
      c.save();
      c.beginPath();
      c.rect(-200, -300, 1400, POND.y + 306);
      c.clip();
      if (up <= 0) god(v, POND.x, POND.y + 150 + sin(t * 0.9) * 3, 'shock', 0, { rot: Math.PI + sin(t * 0.5) * 0.06, mud: 0, arms: 1 });
      else god(v, POND.x, POND.y + 210 - up * 108, 'sad', sin(t * 0.08) * 0.05, { mud: 1 });
      c.restore();
      pondFront(c, v.time, wide);
      people();
    }
    return;
  }
  // 時間切れ: 神さまに引っこ抜かれて、2人とも池へ
  const lx = godX(s.g);
  shade(c, lx, FLOOR + 12, 158);
  god(v, lx, FLOOR + 12, 'laugh', 0.12 + sin(v.time * 12) * 0.07, { rope: true, talk: 1, arms: t > 60 ? 0.6 : 0 });
  c.save();
  if (t < 44) {
    dive(v, bk, teamX(false, s.g), clamp(t / 44, 0, 0.99), 1, s.p[bk].mud, 0);
    dive(v, fl, teamX(true, s.g), clamp(t / 40, 0, 0.99), 1, s.p[fl].mud, 0);
  } else {
    c.beginPath();
    c.rect(0, 0, VIEW_W, POND.y + 8);
    c.clip();
    for (const [i, dx] of [[bk, -44], [fl, 44]] as const) {
      const w = sin(v.time * 26 + dx) * 0.1;
      hero(v, i, POND.x + dx, POND.y + 60, { face: 1, scale: SC, angle: Math.PI + w + dx * 0.004, act: 'run', t: v.time * 1.7 + dx, mood: 'dizzy' });
    }
  }
  c.restore();
  if (t >= 44) pondFront(c, v.time);
}

/** 一覧の札 */
export function icon(c: C2D, r: number, t: number): void {
  const k = r / 50;
  c.save();
  c.scale(k, k);
  const w = sin(t * 3) * 3;
  c.save();
  c.scale(0.7, 0.7);
  rope(c, { x: -58, y: 6 }, { x: 58, y: 6 }, 0, 0, 0);
  c.restore();
  c.save();
  c.translate(w, 4);
  c.scale(0.62, 0.62);
  cloth(c, { x: 0, y: 0 }, w, t);
  c.restore();
  drawFace(c, 0, -27 + w, -4, 16, 'angry');
  drawFace(c, 1, 27 + w, -4, 16, 'angry');
  c.restore();
}

// ───────── 音 ─────────
const yell = (k: SynthKit, say: string, dur: number, hz: number, to: number, vol: number): void => {
  for (const [r, at, size] of [[1, 0, 1], [1.5, 0.012, 0.8], [0.75, 0.02, 1.25]]) k.voice({ say, dur, pitch: [[0, hz * r], [0.6, hz * r], [1, to * r]], size, vol: vol * (r === 1 ? 1 : 0.55), at, breath: 0.2 });
};
registerSfx('tsu_o', (k) => (yell(k, 'oo', 0.55, 150, 175, 0.7), k.taiko({ kind: 'oo_soft', vol: 0.7 }), k.taiko({ kind: 'shime_soft', at: 0.33, vol: 0.5 })), { gap: 0.2, vary: 0 });
registerSfx('tsu_e', (k) => (yell(k, 'eu', 0.26, 215, 170, 0.95), k.taiko({ kind: 'oo', vol: 1.1 }), k.wood({ kind: 'clap', vol: 0.7 })), { gap: 0.2, vary: 0, pri: 2 });
registerSfx('tsu_grin', (k) => (k.voice({ say: 'uuo', dur: 0.6, pitch: [[0, 150], [0.4, 118], [1, 190]], size: 1.5, vol: 0.8 }), k.bell({ kind: 'suzu', vol: 0.5 }), k.taiko({ kind: 'oo_soft', vol: 0.5 })), { gap: 0.2, vary: 0, pri: 2 });
registerSfx('tsu_dosun', (k) => {
  k.taiko({ kind: 'oo', rate: 0.8, vol: 1.2 });
  k.boing({ f: 210, to: 90, dur: 0.42, vol: 0.9, at: 0.03 });
  k.noise({ kind: 'lp', f: [[0, 900], [0.2, 200]], dur: 0.22, vol: 0.7 });
}, { pri: 2 });
registerSfx('tsu_dobon', (k) => {
  k.tone({ f: [[0, 320], [0.09, 90], [0.26, 150]], dur: 0.3, vol: 1 });
  k.noise({ kind: 'lp', f: [[0, 500], [0.06, 2200], [0.5, 260]], dur: 0.6, vol: 1.1, am: [34, 0.7] });
  for (let i = 0; i < 6; i++) k.tone({ f: [[0, 130 + i * 28], [0.05, 260 + i * 30]], dur: 0.06, at: 0.25 + i * 0.075, vol: 0.45 });
}, { pri: 2 });
registerSfx('tsu_nuki', (k) => (k.pluck({ kind: 'syami', f: k.deg(7), to: k.deg(12), vol: 0.9 }), k.flute({ kind: 'fue', f: k.deg(9), to: k.deg(14), dur: 0.2, at: 0.04, vol: 0.6 })), { pri: 2, vary: 0 });
registerSfx('tsu_karaburi', (k) => (k.pluck({ kind: 'syami', f: k.deg(4), to: k.deg(-1), vol: 0.8 }), k.boing({ f: 260, to: 130, dur: 0.3, at: 0.06, vol: 0.5 })), { vary: 0 });
registerSfx('tsu_heave', (k) => (k.creak({ f: 180, to: 320, dur: 0.3, vol: 0.8 }), k.taiko({ kind: 'oo', vol: 1 }), k.noise({ kind: 'bp', f: [[0, 300], [0.25, 900]], dur: 0.28, vol: 0.5 })));

registerPart('tsu_mudp', (k, x, y, a = 1, b = 0) => {
  const n = Math.round(14 * a);
  for (let i = 0; i < n; i++) {
    const p = k.add('blob', i % 3 ? MUD : MUDL, x + k.r(-50, 50), y + k.r(-6, 4), k.r(0.7, 1.25));
    k.shoot(p, -Math.PI / 2 + k.r(-0.75, 0.75) + b * 0.4, k.r(240, 640) * (0.7 + a * 0.2));
    p.g = 1300;
    p.size = k.r(0.5, 1.5) * (0.7 + a * 0.3);
    p.stretch = 0.08;
    p.vr = k.r(-5, 5);
    p.floor = y + k.r(0, 50);
    p.bounce = 0.1;
  }
  k.ring(x, y, 90 * a, MUDL, 0.4, 8);
});

export function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const P = v.parts;
  const who = (a ? 1 : 0) as 0 | 1;
  switch (name) {
    case 'tsu_o':
    case 'tsu_grin':
      snd(name, x);
      break;
    case 'tsu_e':
      snd('tsu_e', x);
      v.shake(b ? 3 : 4);
      break;
    case 'tsu_hurry':
      snd('drum_roll');
      break;
    case 'tsu_grab':
      P.emit('dust', x, y);
      snd('rope_tight', x, { vol: 0.35 });
      break;
    case 'tsu_brace':
      P.emit('dust', x - 24, y);
      P.emit('dust', x + 24, y);
      snd('brace', x, { vol: 0.6 });
      break;
    case 'tsu_loose':
      snd('letgo', x);
      pop(v, 'ふっ', x, y - 80, { size: 34, color: PAL.goldL, tilt: -0.1 });
      break;
    case 'tsu_nuki':
      snd('tsu_nuki', x);
      snd(a ? 'voice_yay1' : 'voice_yay0', x, { vol: 0.7 });
      P.emit('sparkle', x, y);
      pop(v, 'してやったり', x, y - 26, { size: 27, color: PAL.goldL, life: 1.1 });
      break;
    case 'tsu_slip': {
      const f = b === 9 ? -1 : who ? 1 : -1;
      snd('tsu_dosun', x);
      snd(who ? 'voice_wow1' : 'voice_wow0', x);
      P.emit('land', x + f * 70, y);
      P.emit('star', x + f * 60, y - 60);
      P.emit('dust', x + f * 90, y);
      v.shake(15);
      pop(v, ['すってん!', 'どっしん!', 'また尻もち!', '尻が割れる!'][clamp(b === 9 ? who : b - 1, 0, 3)], clamp(x + f * 40, 110, 850), y - 170 - (b === 9 && x < 280 ? 50 : 0), { size: 40, color: PAL.paperL, edge: PAL.redD, life: 1.05, tilt: f * 0.12 });
      break;
    }
    case 'tsu_miss':
      snd('tsu_karaburi', x);
      pop(v, 'スカッ', x, y - 20, { size: 32, color: PAL.stoneL, tilt: 0.12 });
      P.emit('sweat', x, y + 20);
      break;
    case 'tsu_tired':
      snd(a ? 'voice_sorry1' : 'voice_sorry0', x);
      pop(v, 'ぜえ、ぜえ', x, y - 24, { size: 28, color: PAL.waterL, life: 1.1 });
      P.emit('sweat', x, y + 20);
      break;
    case 'tsu_creak':
      snd('rope_creak', x, { vol: 0.7 });
      break;
    case 'tsu_time':
      snd('bell');
      pop(v, '時間切れ!', 480, 200, { size: 44, color: PAL.goldL, life: 1 });
      break;
    case 'tsu_out':
      snd('rope_yank', x);
      snd(a ? 'voice_wow1' : 'voice_wow0', x);
      v.shake(8);
      pop(v, 'うわあああ', x, y - 190, { size: 38, edge: a ? PAL.zureX : PAL.michiX, life: 0.9, tilt: 0.1 });
      break;
    case 'tsu_mud':
      snd('tsu_dobon', x);
      snd('splash', x, { vol: 0.7 });
      P.emit('tsu_mudp', x, y - 6, b === 2 ? 2 : 1.5);
      v.shake(18);
      pop(v, 'どぼん!', x + 150, y - 150, { size: 52, color: PAL.paperL, edge: MUDD, life: 1.1, tilt: 0.12 });
      break;
    case 'tsu_crawl':
      snd(a ? 'voice_sorry1' : 'voice_sorry0', x);
      P.emit('tsu_mudp', x, y, 0.6);
      break;
    case 'tsu_win':
      snd('fanfare');
      P.emit('confetti', a ? 700 : 260, 200);
      break;
    case 'tsu_gap':
      snd('drum_ka');
      break;
    case 'tsu_rumble':
      snd('drum_roll');
      snd('boss_roar', x, { vol: 0.8 });
      v.shake(7);
      break;
    case 'tsu_thud':
      snd('press_down', x);
      snd('boom', x, { vol: 0.7 });
      snd('voice_musubi', x);
      P.emit('land', x - 90, y);
      P.emit('land', x + 90, y);
      P.emit('smoke', x - 120, y);
      P.emit('smoke', x + 120, y);
      v.shake(26);
      pop(v, 'ずどーん!', x, 120, { size: 56, color: PAL.goldL, edge: PAL.redD, life: 1, tilt: -0.08 });
      break;
    case 'tsu_land':
      snd('land_hard', x);
      P.emit('land', x, y);
      break;
    case 'tsu_off':
      pop(v, a === 2 ? '早い!' : a === 3 ? '遅い!' : '引けってば!', x, y, { size: 27, color: PAL.waterL, edge: b ? PAL.zureX : PAL.michiX });
      break;
    case 'tsu_heave':
      if (a === 2) {
        snd('tsu_heave', x);
        snd('drum_don', 480, { rate: b ? 1.15 : 1 });
        v.shake(b ? 13 : 9);
        P.emit('dust', x - 110, FLOOR);
        P.emit('dust', x, FLOOR);
        if (b) P.emit('sparkle', 300, 300);
        pop(v, b ? 'ぴったり!' : 'よいしょ!', 262, 236, { size: b ? 46 : 38, color: b ? PAL.goldL : PAL.paperL, edge: PAL.redD, tilt: -0.07 });
      } else {
        snd('rope_creak', x);
        pop(v, a ? 'びくともせん' : 'ずるずる…', a ? x : 262, a ? 128 : 236, { size: 27, color: PAL.stoneL });
      }
      break;
    case 'tsu_betray':
      snd('tsu_dosun', x);
      v.shake(12);
      P.emit('star', x, y + 60);
      pop(v, '味方だろ!', x, y - 20, { size: 38, color: PAL.paperL, edge: PAL.redD, life: 1.1 });
      break;
    case 'tsu_fooled':
      snd('voice_musubi', x);
      pop(v, 'かかったな!', x, y - 30, { size: 38, color: PAL.purpleL, edge: PAL.purpleD, life: 1.2, tilt: 0.06 });
      break;
    case 'tsu_guard':
      snd('robo_guard', x);
      snd('drum_don');
      pop(v, '見切った!', 262, 236, { size: 42, color: PAL.goldL, edge: PAL.purpleD, tilt: -0.06 });
      P.emit('sparkle', 262, 300);
      break;
    case 'tsu_even':
      snd('letgo', x);
      pop(v, 'ちぇっ', x, y - 20, { size: 28, color: PAL.purpleL, edge: PAL.purpleD });
      break;
    case 'tsu_yank':
      snd('rope_yank', x);
      snd('cannon', x, { vol: 0.8 });
      v.shake(14);
      pop(v, 'すぽーん!', 480, 150, { size: 56, color: PAL.goldL, edge: PAL.redD, life: 0.9 });
      break;
    case 'tsu_bigmud':
      snd('tsu_dobon', x);
      snd('boom', x);
      snd('boss_down', x);
      P.emit('tsu_mudp', x, y - 10, 3.4);
      v.shake(34);
      break;
    case 'tsu_yay':
      snd('voice_yay0', 200);
      snd('voice_yay1', 300);
      P.emit('confetti', 260, 160);
      P.emit('confetti', 700, 160);
      break;
    case 'tsu_lost':
      snd('rope_yank', x);
      snd('voice_musubi', x);
      v.shake(12);
      break;
    default:
      snd(name, x);
  }
}
