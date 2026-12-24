// だるまさんがころんだの絵
import type { HeroAct, HeroMood } from '../../art/hero.ts';
import { PAL, fade, hash, mix } from '../../art/ink.ts';
import { drawMusubi } from '../../art/musubi.ts';
import { drawShape } from '../../art/parts.ts';
import { keycap, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import type { View } from '../../core/types.ts';
import { hero, shade } from '../kit.ts';
import { PANTS, PANTSD, box, cut, disc, leg, path, tube } from '../sankyaku/art.ts';
import { D, WORD, oniOf } from './sim.ts';
import type { Runner, SD } from './sim.ts';

type C2 = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
/** m → 画面の横 */
export const X = (m: number): number => 82 + m * 26.4;
export const ONI_X = 868;
export const LANE = 440;
export const laneOf = (s: SD, i: number): number => (s.bout === 2 ? (i ? 412 : 458) : LANE);
const SC = 2.45;

/** 着地姿の8種。足は [結ぶ側, 反対側] の (x, y)。lift は腰の高さ */
interface Pose {
  act: HeroAct;
  mood: HeroMood;
  ang: number;
  lift: number;
  feet: [number, number, number, number];
  sq?: number;
  inv?: boolean;
}
export const POSES: Pose[] = [
  { act: 'cheer', mood: 'angry', ang: 0.06, lift: 66, feet: [2, 0, 34, -44] }, // 鶴
  { act: 'cheer', mood: 'scared', ang: 0, lift: 14, feet: [-98, 0, 98, 0] }, // 開脚
  { act: 'hang', mood: 'dizzy', ang: 0, lift: 0, feet: [-46, -150, 40, -176], inv: true }, // 逆立ち
  { act: 'sit', mood: 'smug', ang: -0.42, lift: 44, feet: [58, 0, 74, 0] }, // 空気椅子
  { act: 'cheer', mood: 'normal', ang: 1.15, lift: 68, feet: [0, 0, -112, -74] }, // 飛行機
  { act: 'panic', mood: 'scared', ang: -1.2, lift: 46, feet: [44, 0, 66, 0] }, // のけぞり
  { act: 'hang', mood: 'normal', ang: 0, lift: 104, feet: [-7, 0, 9, 0], sq: 1 }, // 背のび
  { act: 'jump', mood: 'happy', ang: 0.16, lift: 60, feet: [6, 0, -52, -40] }, // しぇー
];

interface Fig {
  act: HeroAct;
  mood: HeroMood;
  ang?: number;
  lift?: number;
  feet: [number, number, number, number];
  air?: [boolean, boolean];
  sq?: number;
  face?: 1 | -1;
  sc?: number;
  mark?: boolean;
  look?: [number, number];
  /** からだの上に重ねる物(お面など)。足もとが(0,0)、頭の中心がだいたい(0,-60) */
  over?: (c: C2) => void;
}
/** 長い足つきの主役。(x,y) は地面 */
export function figure(v: View, who: 0 | 1, x: number, y: number, o: Fig): void {
  const c = v.c;
  const f = o.face ?? 1;
  const lift = o.lift ?? 36;
  const ang = o.ang ?? 0;
  const k = ((o.sc ?? SC) / SC) * 1.15;
  c.save();
  c.translate(x, y);
  c.scale(f * k, k);
  const hy = -lift - 14;
  const [ax, ay, bx, by] = o.feet;
  const h = (n: number): [number, number] => [n * 13 * cos(ang), hy + n * 13 * sin(ang)];
  for (const pass of [0, 1] as const) {
    const p = h(-1);
    const q = h(1);
    leg(c, who, p[0], p[1], ax, ay, o.air?.[0] ?? ay < -8, pass);
    leg(c, who, q[0], q[1], bx, by, o.air?.[1] ?? by < -8, pass);
  }
  c.translate(0, hy);
  c.rotate(ang);
  c.translate(0, 14);
  c.save();
  c.beginPath();
  c.rect(-150, -280, 300, 266);
  c.clip();
  hero(v, who, 0, 0, { scale: SC, face: 1, act: o.act, mood: o.mood, squash: o.sq ?? 0, look: o.look });
  c.restore();
  c.fillStyle = PANTSD[who];
  c.fill(disc(0, -14, 25, 8.5));
  c.fillStyle = PANTS[who];
  c.fill(disc(-1.5, -15.5, 23, 7));
  if (o.mark) loser(c, 8, who ? -76 : -74, 1);
  o.over?.(c);
  c.restore();
}
/** おでこの「負」 */
export function loser(c: C2, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.scale(s, s);
  cut(c, box(-13, -13, 26, 26, 4), PAL.paperL, PAL.paperD, 1.5, 1, 2);
  text(c, '負', 0, 0, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.red });
  c.restore();
}

// ---- 舞台 ----
export function stage(v: View, s: SD): void {
  const c = v.c;
  c.fillStyle = '#7d4a3c';
  c.fillRect(0, 372, 960, 170);
  c.fillStyle = '#c98a58';
  c.fillRect(0, 376, 960, 170);
  c.fillStyle = '#dba36c';
  c.fillRect(0, 388, 960, 104);
  c.fillStyle = fade(PAL.paperL, 0.85);
  c.fillRect(0, 385, 960, 5);
  c.fillRect(0, 492, 960, 5);
  c.fillStyle = '#a5643f';
  c.fillRect(0, 512, 960, 30);
  for (let i = 0; i < 46; i++) {
    c.fillStyle = fade('#a8683f', 0.45);
    c.fillRect(hash(i, 1) * 960, 396 + hash(i, 2) * 90, 5 + hash(i, 3) * 7, 2.5);
  }
  for (let m = 0; m <= 28; m += 7) {
    const x = X(m);
    c.fillStyle = fade(PAL.paperL, m ? 0.5 : 0.95);
    const w = m ? 3 : 7;
    c.fill(path(`M${x + 16},388 h${w} L${x - 20 + w},494 h${-w}Z`));
    if (m && m < 28) text(c, `あと${28 - m}m`, x - 6, 480, { size: 14, font: 'head', color: fade(PAL.paperL, 0.75), base: 'middle' });
  }
  if (s.bout < 2 || s.r[0].at < 0) text(c, '出発', X(0) - 46, 480, { size: 15, font: 'head', color: fade(PAL.paperL, 0.9), base: 'middle' });
}
/** 鳥居。奥の柱と笠、手前の柱を分けて描く */
export function torii(c: C2, front: boolean): void {
  if (!front) {
    cut(c, box(790, 236, 16, 150, 3), PAL.red, PAL.redD, 3);
    c.fillStyle = PAL.ink;
    c.fillRect(788, 374, 20, 14);
    return;
  }
  cut(c, box(902, 214, 27, 262, 4), PAL.red, PAL.redD, 3.5);
  c.fillStyle = PAL.ink;
  c.fillRect(898, 454, 35, 24);
  cut(c, path('M764,234 L990,268 L990,290 L766,252Z'), PAL.red, PAL.redD, 3);
  cut(c, path('M744,190 C800,214 900,226 992,226 L992,256 C890,254 800,240 748,214Z'), PAL.red, PAL.redD, 3.5, 3, 7);
  cut(c, path('M740,180 C800,206 900,214 992,212 L992,228 C890,228 800,216 744,194Z'), PAL.ink, PAL.noriX, 3);
}

// ---- 鬼のお面。中心が (0,0)、だいたい 86x84 ----
export function mask(c: C2, who: number, open: number, t: number): void {
  const base = who === 1 ? '#2c86c4' : PAL.red;
  const dark = who === 1 ? '#174c86' : PAL.redD;
  for (const q of [-1, 1]) {
    cut(c, path(`M${q * 15},-34 C${q * 18},-52 ${q * 27},-62 ${q * 35},-64 C${q * 36},-50 ${q * 36},-38 ${q * 32},-26Z`), PAL.goldL, PAL.gold, 2.5);
    c.strokeStyle = PAL.goldD;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(q * 20, -44);
    c.lineTo(q * 34, -40);
    c.stroke();
  }
  cut(c, path('M0,-40 C27,-40 43,-26 42,-2 C42,24 26,42 0,43 C-26,42 -42,24 -42,-2 C-43,-26 -27,-40 0,-40Z'), base, dark, 3, 4, 5);
  c.fillStyle = PAL.nori;
  c.fill(path('M-30,-38 L-22,-28 L-14,-36 L-7,-27 L0,-36 L7,-27 L14,-36 L22,-28 L30,-38 C18,-46 -18,-46 -30,-38Z'));
  const e = 0.35 + open * 0.65;
  for (const q of [-1, 1]) {
    c.save();
    c.translate(q * 18, -6);
    c.fillStyle = PAL.ink;
    c.fill(disc(0, 0, 15.5, 15 * e + 1));
    c.fillStyle = PAL.goldL;
    c.fill(disc(0, 0, 12.5, 12.5 * e));
    c.fillStyle = PAL.red;
    c.fill(disc(-1.5 + sin(t * 34 + q) * 0.8, 0, 5.4, 5.4 * e));
    c.fillStyle = PAL.ink;
    c.fill(disc(-1.5 + sin(t * 34 + q) * 0.8, 0, 2.6, 2.6 * e));
    c.restore();
    c.fillStyle = PAL.nori;
    c.fill(path(`M${q * 3},-15 L${q * 36},-31 L${q * 38},-22 L${q * 5},-8Z`));
  }
  cut(c, disc(0, 8, 9, 6.5), base, dark, 0);
  c.fillStyle = PAL.ink;
  c.fill(path('M-27,17 C-12,13 12,13 27,17 C26,36 12,37 0,37 C-12,37 -26,36 -27,17Z'));
  c.fillStyle = PAL.paperL;
  c.fill(path('M-23,17 L-15,15.6 L-18,29Z M23,17 L15,15.6 L18,29Z M-12,37 L-6,37 L-9,27Z M12,37 L6,37 L9,27Z M-10,15 L10,15 L9,19 L-9,19Z'));
}
/** ムスビさまの後ろ姿 */
function godBack(c: C2, x: number, y: number, t: number, twist: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1 - twist * 0.65, 1 + sin(t * 4) * 0.012);
  cut(c, path('M0,-150 C16,-150 30,-126 48,-92 C66,-58 80,-32 74,-12 C70,0 50,2 0,2 C-50,2 -70,0 -74,-12 C-80,-32 -66,-58 -48,-92 C-30,-126 -16,-150 0,-150Z'), PAL.rice, PAL.riceD, 4, 6, 6);
  cut(c, path('M-70,-46 C-40,-38 40,-38 70,-46 L77,-14 C74,0 50,2 0,2 C-50,2 -74,0 -77,-14Z'), PAL.nori, PAL.noriX, 0, 4, 5);
  c.fillStyle = PAL.red;
  c.fill(path('M0,-34 L-26,-48 Q-32,-34 -26,-20Z M0,-34 L26,-48 Q32,-34 26,-20Z M-4,-30 L-14,-2 L-2,-6Z M4,-30 L14,-2 L2,-6Z'));
  c.fillStyle = PAL.redL;
  c.fill(disc(0, -34, 7));
  cut(c, path('M-26,-134 L-30,-170 L-14,-154 L0,-176 L14,-154 L30,-170 L26,-134 C10,-128 -10,-128 -26,-134Z'), PAL.gold, PAL.goldD, 3);
  c.restore();
}

/** 鬼(走る人から見て、奥の柱に向かって唱え、振り向く) */
export function oni(v: View, s: SD): void {
  const c = v.c;
  const o = s.o;
  const w = oniOf(s);
  const t = v.time;
  const k = o.k + v.a;
  const glare = o.ph === 'glare';
  const turn = o.ph === 'turn' ? clamp(k / o.len, 0, 1) : 0;
  shade(c, ONI_X, LANE + 6, w < 0 ? 84 : 52);
  if (s.ph === 'out' || s.ph === 'end') {
    endOni(v, s, w);
    return;
  }
  const beat = o.ph === 'chant' ? Math.max(0, 1 - (s.f - o.last) / 9) : 0;
  const pop = glare ? 1 + 0.28 * Math.max(0, 1 - k / 10) : 1;
  if (w < 0) {
    if (glare || (o.ph === 'back' && k < 7)) {
      c.save();
      c.translate(ONI_X - 14, LANE + 4);
      c.scale(pop, pop);
      drawMusubi(c, { x: 0, y: 0, size: 138, t, mood: o.got ? 'laugh' : 'angry', look: [-1, 0.2], arms: 1, crown: true, tilt: sin(t * 30) * 0.02 });
      c.restore();
    } else {
      c.save();
      c.translate(ONI_X, LANE + 2);
      c.rotate(sin(t * 3) * 0.02 + beat * 0.07 + turn * sin(k * 1.4) * 0.03);
      c.scale(0.9 + beat * 0.05, 0.9 - beat * 0.06);
      godBack(c, 0, 0, t, o.ph === 'turn' ? smooth(clamp((k - o.len + 9) / 9, 0, 1)) : o.ph === 'back' ? clamp(1 - (k - 7) / 9, 0, 1) : 0);
      c.restore();
    }
    return;
  }
  const who = w as 0 | 1;
  if (glare || (o.ph === 'back' && k < 7)) {
    const open = clamp(k / 5, 0, 1);
    figure(v, who, ONI_X - 16, LANE, {
      act: 'brace', mood: 'angry', face: -1, sc: SC * 1.16 * pop, lift: 30, feet: [-34, 0, 38, 0], ang: 0.08 + sin(t * 26) * 0.012,
      over: (q) => {
        q.save();
        q.translate(4, -62);
        q.scale(-1.16, 1.16);
        mask(q, w, open, t);
        q.restore();
      },
    });
    return;
  }
  if (o.ph === 'bite') {
    // 舌をかんだ
    figure(v, who, ONI_X - 10, LANE, { act: 'panic', mood: 'dizzy', face: -1, lift: 40 + Math.abs(sin(k * 0.45)) * 22, feet: [-16, -Math.abs(sin(k * 0.45)) * 22, 18, -Math.abs(sin(k * 0.45)) * 22] });
    const m = sin(k * 0.6) * 4;
    c.fillStyle = PAL.pink;
    c.fill(path(`M${ONI_X - 30},${LANE - 86} q-26,${8 + m} -22,34 q14,10 20,-4 q2,-16 12,-22Z`));
    return;
  }
  // 柱に顔をうずめて唱える
  const q = o.ph === 'turn' ? sin(k * 1.6) * 3 : 0;
  figure(v, who, ONI_X + 14 + q, LANE, {
    act: 'wall', mood: 'normal', face: 1, lift: 38 + beat * 8, feet: [-20, 0, 6, 0], ang: 0.1 + beat * 0.12 - turn * 0.1, sq: beat * 0.6,
    over: (g) => {
      // 出番を待つお面を、頭のうしろにかけておく
      g.save();
      g.translate(-20, -72 - beat * 4);
      g.rotate(-0.5);
      g.scale(-0.5, 0.62);
      mask(g, w, 0.2, 0);
      g.restore();
    },
  });
}
function endOni(v: View, s: SD, w: -1 | 0 | 1): void {
  const c = v.c;
  const t = v.time;
  const k = s.k + v.a;
  if (w < 0) {
    const n = (s.r[0].at >= 0 ? 1 : 0) + (s.r[1].at >= 0 ? 1 : 0);
    const kick = n === 2 ? Math.min(1, k / 26) : 0;
    c.save();
    c.translate(ONI_X - 10 + kick * 26, LANE + 4 - Math.abs(sin(k * 0.16)) * (n === 2 ? 26 : 10) * Math.max(0.3, 1 - k / 90));
    c.rotate(kick * 0.22 * sin(k * 0.3));
    drawMusubi(c, { x: 0, y: 0, size: 134, t, mood: n === 2 ? 'shock' : 'laugh', look: [-1, 0.2], arms: 1, crown: true });
    c.restore();
    return;
  }
  const who = w as 0 | 1;
  const r = s.r[1 - who];
  const won = r.at < 0;
  const hop = Math.abs(sin(k * 0.2)) * (won ? 26 : 0);
  if (won) figure(v, who, ONI_X - 10, LANE, { act: 'cheer', mood: 'happy', face: -1, lift: 38 + hop, feet: [-22, -hop, 24, -hop] });
  else {
    // 背中をたたかれて、柱にびたーん
    const u = clamp(k / 6, 0, 1);
    figure(v, who, ONI_X + 4 + u * 10, LANE, { act: 'panic', mood: 'dizzy', face: -1, lift: 34 + 10 * Math.max(0, 1 - k / 20) * sin(k), feet: [-30, 0, 30, 0], ang: -0.16, sq: -0.5 * Math.max(0, 1 - k / 16) });
    const m = clamp(k / 40, 0, 1);
    c.save();
    c.translate(ONI_X - 26 - m * 66, LANE - 96 - 4 * m * (1 - m) * 110 + m * 74);
    c.rotate(-m * 5.4);
    c.scale(0.72, 0.72);
    mask(c, who, 0.3, 0);
    c.restore();
  }
}

// ---- 走る人 ----
export function runnerArt(v: View, s: SD, p: SD, i: 0 | 1): void {
  const c = v.c;
  const r: Runner = s.r[i];
  const y = laneOf(s, i);
  const same = p.bout === s.bout && p.ph === s.ph;
  const m = same ? lerp(p.r[i].x, r.x, v.a) : r.x;
  // 3本目は、2人が重なって見えないよう、奥のヅレを少し前にずらして描く
  const x = X(m) + (s.bout === 2 ? (i ? 28 : -12) : 0);
  const t = v.time;
  const mark = s.bout === 2 && s.winner >= 0 && s.winner !== i;
  const k = r.k + v.a;
  if (r.ph === 'caught' && r.k > 10) {
    if (r.k < 50) {
      // 吹き飛ぶ。くるくる回って、頭から落ちる
      const u = clamp((k - 10) / 40, 0, 1);
      const up = 4 * u * (1 - u) * 215;
      shade(c, x, y + 6, 40 - up * 0.1, 0.25);
      const wag = sin(t * 26);
      c.save();
      c.translate(x, y - 66 - up);
      c.rotate(-u * (TAU * 2 + Math.PI));
      c.translate(0, 66);
      figure(v, i, 0, 0, { act: 'dead', mood: 'dizzy', lift: 40, feet: [-44 + wag * 14, 6, 46 + wag * 14, -4], air: [true, true], mark, sc: SC * 1.1 });
      c.restore();
      for (let q = 1; q < 5; q++) {
        const z = Math.max(0, u - q * 0.05);
        c.fillStyle = fade(PAL.paperL, 0.5 - q * 0.1);
        c.fill(disc(X(r.x0 + (Math.max(0, r.x0 - D.blow[s.bout]) - r.x0) * z), y - 60 - 4 * z * (1 - z) * 215, 26 - q * 4));
      }
      return;
    }
    // 頭から地面にささる
    const u = (k - 50) / 30;
    const pull = clamp((u - 0.7) / 0.3, 0, 1);
    const wag = sin(t * 19) * (1 - pull * 0.5);
    shade(c, x, y + 6, 56, 0.3);
    c.save();
    c.beginPath();
    c.rect(x - 200, 0, 400, y + 2);
    c.clip();
    c.translate(x, y + 6 - pull * 22);
    c.rotate(Math.PI + wag * 0.07);
    c.translate(0, 124);
    figure(v, i, 0, 0, { act: 'hang', mood: 'dizzy', lift: 52, feet: [-34 + wag * 22, 6, 34 + wag * 22, -8], air: [true, true], mark, sc: SC * 1.1 });
    c.restore();
    cut(c, path(`M${x - 62},${y + 12} C${x - 50},${y - 12} ${x - 30},${y - 4} ${x - 18},${y - 13} C${x},${y - 5} ${x + 20},${y - 18} ${x + 32},${y - 5} C${x + 52},${y - 10} ${x + 58},${y + 4} ${x + 64},${y + 12}Z`), '#b9774a', '#8a5236', 2.5);
    return;
  }
  shade(c, x, y + 6, 44);
  if (r.ph === 'goal') {
    const hop = Math.abs(sin(k * 0.17 + i)) * 30;
    figure(v, i, x - 8 - (s.bout === 2 ? 74 + i * 84 : 0), y, { act: 'cheer', mood: 'happy', lift: 38 + hop, feet: [-24, -hop, 26, -hop], mark });
    return;
  }
  if (s.ph === 'end' || (s.ph === 'out' && r.at < 0)) {
    figure(v, i, x, y, { act: 'sad', mood: 'sleepy', lift: 18, feet: [-30, 0, 34, 0], mark });
    return;
  }
  const glare = s.o.ph === 'glare';
  const seen = r.ph === 'caught';
  const wave = s.f - r.waveF < 34;
  if (seen) {
    // 見つかった瞬間の10f。白く固まる
    if (r.why === 2) figure(v, i, x, y, { act: 'cheer', mood: 'happy', ang: -0.5 + sin(t * 40) * 0.1, lift: 40, feet: [24, 0, 40, -20], mark });
    else figure(v, i, x + sin(k * 3) * 4, y, { act: 'panic', mood: 'scared', lift: 52, feet: [-36, 0, 38, 0], sq: 0.8, mark });
    text(c, '!', x + 6, y - 196, { size: 54, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 8 });
    return;
  }
  if (Math.abs(r.v) > 0.05) {
    const pushed = s.f - r.hitF < 28;
    if (pushed) {
      figure(v, i, x, y, { act: 'panic', mood: 'scared', ang: (r.v > 0 ? 0.5 : -0.5), lift: 34, feet: [-30, 0, 40, -18], mark, sq: 0.3 });
      return;
    }
    const fast = !r.sneak;
    const ph = m * (fast ? 2.5 : 4.4);
    const st = fast ? 56 : 26;
    const up = fast ? 30 : 36;
    const foot = (q: number): [number, number] => [sin(ph + q) * st, -Math.max(0, cos(ph + q)) * up];
    const [ax, ay] = foot(0);
    const [bx, by] = foot(Math.PI);
    figure(v, i, x, y, {
      act: fast ? 'run' : 'brace', mood: wave ? 'happy' : fast ? 'angry' : 'smug', ang: fast ? 0.2 : 0.3, lift: (fast ? 40 : 28) + Math.abs(sin(ph)) * 7,
      feet: [ax, ay, bx, by], mark, look: [1, 0],
    });
    return;
  }
  if (r.x === 0 && !glare && r.k < 20 && s.f - r.waveF > 40) {
    figure(v, i, x, y, { act: 'idle', mood: 'angry', lift: 26 + sin(t * 6) * 2, feet: [-32, 0, 30, 0], ang: 0.16, mark, look: [1, 0] });
    return;
  }
  // 止まっている。全力の変なポーズ
  const P = POSES[r.pose];
  const hard = glare ? clamp(s.o.k / 90, 0.15, 1) : 0;
  const sh = sin(t * 43) * hard * 2.6;
  const wob = r.wob ? r.wob * (0.12 + (r.wobK / 40) * 0.34) * (0.8 + sin(t * 18) * 0.25) : 0;
  if (wave) {
    figure(v, i, x, y, { act: 'throw', mood: 'happy', lift: 40, feet: [-18, 0, 20, 0], ang: sin(t * 20) * 0.16, mark });
    bubbleNote(c, x, y - 190, 'へいへーい');
    return;
  }
  c.save();
  c.translate(x + sh, y);
  c.rotate(wob);
  if (P.inv) {
    c.translate(0, -8);
    c.rotate(Math.PI);
    c.translate(0, 132);
    figure(v, i, 0, 0, { act: P.act, mood: glare ? 'scared' : P.mood, lift: 58, feet: [-46, 12, 44, -12], air: [true, true], mark });
  } else figure(v, i, 0, 0, { act: P.act, mood: hard > 0.6 ? 'scared' : P.mood, ang: P.ang, lift: P.lift, feet: P.feet, sq: P.sq, mark });
  c.restore();
  if (glare && s.o.k > 30) for (let q = 0; q < 3; q++) drawShape(c, 'sweat', PAL.waterL, x - 34 + q * 34, y - 128 + ((t * 46 + q * 17) % 34), 1.2, 0);
  if (r.wob) {
    const z = 1 + Math.max(0, 1 - r.wobK / 8) * 0.6 + sin(t * 22) * 0.06;
    c.save();
    c.translate(x, y - 196);
    c.scale(z, z);
    c.fillStyle = PAL.redD;
    c.fill(disc(0, 0, 37));
    c.lineWidth = 6;
    c.strokeStyle = PAL.goldL;
    c.beginPath();
    c.arc(0, 0, 33, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - (r.wobK + v.a) / D.wobGap));
    c.stroke();
    keycap(c, r.wob < 0 ? '←' : '→', 0, 0, { size: 42, align: 'center', hot: true });
    c.restore();
  }
}
export function bubbleNote(c: C2, x: number, y: number, s: string): void {
  text(c, s, x, y, { size: 25, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5 });
}
export function feather(c: C2, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(r);
  cut(c, path('M-58,4 C-40,-26 10,-30 56,-10 C30,-4 34,2 20,4 C16,2 12,4 6,12 C0,8 -4,12 -10,16 C-26,18 -44,14 -58,4Z'), PAL.pink, '#d9658c', 3);
  tube(c, -78, 10, -20, 2, 44, -8, 3.5, PAL.paperL);
  c.restore();
}
/** にらみの光 */
export function beam(v: View, s: SD): void {
  const c = v.c;
  const k = s.o.k + v.a;
  const a = clamp(k / 4, 0, 1);
  const w = oniOf(s);
  const oy = LANE - (w < 0 ? 104 : 112);
  c.fillStyle = fade(PAL.nightX, 0.5 * a);
  c.fillRect(0, 0, 960, 540);
  const j = sin(v.time * 31) * 3;
  c.fillStyle = fade(PAL.redL, 0.26 * a);
  c.fill(path(`M${ONI_X - 40},${oy - 10} L-20,${212 + j} L-20,${520 + j} L${ONI_X - 40},${oy + 14}Z`));
  c.fillStyle = fade(PAL.goldL, 0.34 * a);
  c.fill(path(`M${ONI_X - 40},${oy - 5} L-20,${256 - j} L-20,${492 - j} L${ONI_X - 40},${oy + 9}Z`));
}
/** 「ギロッ」の帯。巨大な目玉が画面を横切る */
export function cutin(v: View, s: SD): void {
  const o = s.o;
  const k = o.k + v.a;
  // 捕まった人がいれば、飛ぶ姿が見えるように早くしまう
  const len = s.r.some((r) => r.ph === 'caught' && r.k > 2) ? 15 : 34;
  if (o.ph !== 'glare' || k > len) return;
  const c = v.c;
  const u = smooth(clamp(k / 5, 0, 1)) * (1 - smooth(clamp((k - len + 7) / 7, 0, 1)));
  const w = oniOf(s);
  const base = w < 0 ? PAL.rice : w ? '#2c86c4' : PAL.red;
  const dark = w < 0 ? PAL.riceD : w ? '#174c86' : PAL.redD;
  c.save();
  c.translate(480, 152);
  c.rotate(-0.045);
  c.scale(1, u);
  c.fillStyle = PAL.paperL;
  c.fillRect(-540, -80, 1080, 160);
  c.fillStyle = dark;
  c.fillRect(-540, -73, 1080, 146);
  c.fillStyle = base;
  c.fillRect(-540, -73, 1080, 118);
  c.beginPath();
  c.rect(-540, -73, 1080, 146);
  c.clip();
  // 集中線
  c.fillStyle = fade(w < 0 ? PAL.riceX : PAL.ink, 0.25);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + hash(i, Math.floor(k / 3)) * 0.2;
    c.fill(path(`M${cos(a) * 250},${sin(a) * 90} L${cos(a - 0.03) * 700},${sin(a - 0.03) * 700} L${cos(a + 0.03) * 700},${sin(a + 0.03) * 700}Z`));
  }
  const roll = clamp((k - 4) / 7, 0, 1);
  for (const q of [-1, 1]) {
    c.save();
    c.translate(q * 128, 8);
    c.fillStyle = PAL.ink;
    c.fill(disc(0, 0, 87, 54));
    c.fillStyle = PAL.paperL;
    c.fill(disc(0, 0, 80, 48));
    c.fillStyle = mix(PAL.paperL, PAL.redL, 0.5);
    for (let i = 0; i < 5; i++) c.fill(path(`M${q * 80},${-24 + i * 12} l${-q * (26 + hash(i, 5) * 20)},${6 - i * 3} l${q * 20},4Z`));
    // 目玉がぐるりと回って、走る人をにらむ
    const ang = -2.6 * (1 - roll);
    const ex = lerp(-8, -26, roll) + cos(ang) * 6 * (1 - roll);
    const ey = sin(ang) * 26;
    c.fillStyle = w < 0 ? PAL.ume : PAL.gold;
    c.fill(disc(ex, ey, 31, 31));
    c.fillStyle = PAL.ink;
    c.fill(disc(ex, ey, 17 - roll * 6, 17 - roll * 6));
    c.fillStyle = PAL.white;
    c.fill(disc(ex - 9, ey - 10, 6));
    c.restore();
    c.fillStyle = PAL.nori;
    c.fill(path(`M${q * 26},-26 L${q * 226},-92 L${q * 246},-58 L${q * 36},4Z`));
  }
  text(c, 'ギロッ', 372, 6, { size: 58, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 9 });
  c.restore();
}
/** 上に、唱えた文字を1つずつ大きく */
export function words(v: View, s: SD): void {
  const o = s.o;
  const c = v.c;
  if (s.ph !== 'run') return;
  if (o.ph === 'glare' && o.k > 3) return;
  const w = oniOf(s);
  const col = w < 0 ? PAL.umeD : w ? PAL.zureD : PAL.michiD;
  const n = o.ph === 'chant' || o.ph === 'turn' ? o.n : 0;
  const hot = o.ph === 'turn';
  const age = s.f - o.last + v.a;
  for (let i = 0; i < WORD.length; i++) {
    const x = 302 + i * 54;
    const y = 108 + (hot ? sin(v.time * 60 + i * 2) * 3 : 0);
    if (i >= n) {
      c.fillStyle = fade(PAL.ink, 0.4);
      c.fill(disc(x, y, 7));
      continue;
    }
    const z = i === n - 1 ? 1 + 0.95 * Math.max(0, 1 - age / 10) : 1;
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    c.rotate((hash(i, n) - 0.5) * 0.18);
    c.fillStyle = PAL.paperL;
    c.fill(box(-25, -27, 50, 54, 10));
    c.fillStyle = hot ? PAL.red : col;
    c.fill(box(-22, -24, 44, 48, 8));
    text(c, WORD[i], 0, 0, { size: 36, font: 'head', align: 'center', base: 'middle', color: PAL.paperL });
    c.restore();
  }
}
/** 判定。勝った人は踊り、負けた人のおでこに「負」の印がおされる */
export function verdict(v: View, s: SD): void {
  const c = v.c;
  const k = s.k + v.a;
  const t = v.time;
  c.fillStyle = fade(PAL.nightX, 0.7);
  c.fillRect(0, 0, 960, 540);
  c.save();
  c.translate(480, 420);
  for (let i = 0; i < 14; i++) {
    c.fillStyle = fade(PAL.gold, k > 40 ? 0.13 : 0.05);
    const a = (i / 14) * TAU + t * 0.25;
    c.fill(path(`M0,0 L${cos(a) * 900},${sin(a) * 900} L${cos(a + 0.2) * 900},${sin(a + 0.2) * 900}Z`));
  }
  c.restore();
  const w = s.winner;
  const known = k > 40;
  const after = k - 74;
  for (const i of [0, 1] as const) {
    const x = i ? 690 : 270;
    const win = w === i;
    const y = 452;
    shade(c, x, y + 8, 96);
    if (!known) figure(v, i, x + sin(t * 30 + i) * 2, y, { act: 'panic', mood: 'scared', face: i ? -1 : 1, sc: 3.8, lift: 30, feet: [-26, 0, 28, 0] });
    else if (w < 0) figure(v, i, x, y, { act: 'throw', mood: 'angry', face: i ? -1 : 1, sc: 3.8, lift: 34, feet: [-26, 0, 28, 0] });
    else if (win) {
      const hop = Math.abs(sin(k * 0.15)) * 24;
      figure(v, i, x, y - hop, { act: 'cheer', mood: 'happy', face: i ? -1 : 1, sc: 4, lift: 36, feet: [-24, 0, 26, 0], ang: sin(k * 0.15) * 0.1 });
    } else {
      const sq = after >= 0 ? -0.9 * Math.max(0, 1 - after / 16) * Math.abs(cos(after * 0.6)) : 0;
      figure(v, i, x, y, { act: after >= 0 ? 'sad' : 'panic', mood: after >= 0 ? 'dizzy' : 'scared', face: i ? -1 : 1, sc: 3.8, lift: after >= 0 && after < 14 ? 14 : 28, feet: [-30, 0, 30, 0], sq });
      if (after >= 0) loser(c, x + (i ? -14 : 14), y - 166 + (after < 14 ? 24 : 0), 2.3);
    }
    const tm = s.time[i];
    text(c, tm >= 0 ? `${(tm / 60).toFixed(1)}秒` : `${s.dist[i].toFixed(1)}m`, x, 500, { size: 34, font: 'head', align: 'center', base: 'middle', color: known && win ? PAL.goldL : PAL.paperL, stroke: PAL.ink, strokeW: 6 });
  }
}
/** 大きな判子が、負けた人のおでこに落ちてくる。勝ち名乗りの帯より手前に描く */
export function hanko(v: View, s: SD): void {
  const k = s.k + v.a;
  const after = k - 74;
  if (s.winner < 0 || k <= 56 || after >= 26) return;
  const c = v.c;
  const i = 1 - s.winner;
  const slam = clamp((k - 62) / 12, 0, 1);
  const yy = lerp(-160, 170, slam * slam) - Math.max(0, after - 8) * 16 + (after >= 0 && after < 14 ? 24 : 0);
  c.save();
  c.translate((i ? 690 : 270) + (i ? -14 : 14), 54 + yy);
  cut(c, path('M-26,-86 C-26,-112 26,-112 26,-86 C26,-66 15,-56 17,-34 L46,-26 L46,8 L-46,8 L-46,-26 L-17,-34 C-15,-56 -26,-66 -26,-86Z'), PAL.woodL, PAL.woodD, 4, 5, 6);
  c.fillStyle = PAL.red;
  c.fillRect(-46, 5, 92, 10);
  c.restore();
}
export function iconD(c: C2, r: number, t: number): void {
  c.save();
  c.translate(0, r * 0.1);
  c.scale(r / 62, r / 62);
  mask(c, 0, 0.75 + sin(t * 2) * 0.25, t * 0.3);
  c.restore();
}
