// 2章 部品の絵: つり輪・つかみ札・ひび床・大鐘・お手本の絵・狛犬・藁束・滑車のかご・大注連縄
import { PAL, fade, hash, pen } from '../../art/ink.ts';
import { drawHero } from '../../art/hero.ts';
import type { HeroAct } from '../../art/hero.ts';
import { TAU, abs, circle, clamp, cos, face, flat, glowAt, grain, inner, lerp, plank, poly, put, putAt, rope, rr, sagPts, shide, sin, slab, smooth, spr, stud, tassel, wire } from '../../art/props/kit.ts';
import { callout } from '../../art/ui.ts';
import { T } from '../consts.ts';
import type { EntDef } from '../level.ts';
import { registerEntLook } from '../look.ts';
import type { EntLook, LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { KAGO, KOMA, kagoHand, onawaTip } from '../ents/rope-ride.ts';

export type C2D = CanvasRenderingContext2D;
/** 藁の色 = つかめる・縄が掛かる。怨の色 = 危ない */
export const STRAW = '#d3a958';
export const ON_COL = '#5b1a4a';
export const RIMW = { edge: 3, edgeCol: PAL.paperL, shadow: 0.22 };
export const only = (layer: string, f: (c: C2D, e: Ent, d: EntDef, k: LookCtx) => void): EntLook => (c, e, d, k, l) => {
  if (l === layer) f(c, e, d, k);
};
/** 補間した位置 */
export function posOf(e: Ent, k: LookCtx): [number, number] {
  const p = k.prev === k.s ? null : k.prev.e.find((q) => q.id === e.id);
  if (!p || abs(p.x - e.x) + abs(p.y - e.y) > 80) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}

// ── つり輪 ──
const ringSpr = (on: number) => spr(`rring${on}`, -24, -28, 24, 24, () => {
  const p = circle(0, 0, 15);
  p.addPath(circle(0, 0, 8.4));
  const c = pen.c;
  const base = on ? '#efcf7d' : STRAW;
  if (pen.edge) {
    c.strokeStyle = pen.edgeCol;
    c.lineWidth = 7 + pen.edge;
    c.beginPath();
    c.arc(0, 0, 11.6, 0, TAU);
    c.stroke();
  } else {
    rope([...Array(33)].map((_, i) => [cos((i / 32) * TAU) * 11.6, sin((i / 32) * TAU) * 11.6]) as [number, number][], 7.6, { base });
  }
  slab(-6, -18, 12, 8, 2, PAL.red, PAL.redD, PAL.redL, 1, 0.6);
}, RIMW);
registerEntLook('ring', (c, e, _d, k, layer) => {
  const x = e.x + 6;
  const y = e.y + 6;
  if (layer === 'back') {
    // 上へのびる綱。天井が近ければ天井まで、無ければ雲の上へ
    c.save();
    c.lineCap = 'round';
    for (const [w, col] of [[7, PAL.paperL], [4.4, '#8d5f2b'], [2.8, STRAW]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y - 14);
      c.lineTo(x, y - 14 - T * 9);
      c.stroke();
    }
    c.restore();
    return;
  }
  if (layer !== 'mid') return;
  const on = e.who >= 0;
  const near = !on && k.s.h.some((h) => !h.gone && Math.hypot(h.x + 13 - x, h.y + 4 - y) < 74);
  if (near) glowAt(c, PAL.gold, x, y, 34 + sin(k.time * 8) * 4, 0.8);
  const wob = sin(k.time * 2 + e.id) * 0.06 + (e.t0 > 0 ? sin(e.t0) * 0.2 : 0);
  putAt(c, ringSpr(on || near ? 1 : 0), x, y, wob, 1, on ? 1.12 : 1);
});

// ── つかみ札 ── 壁に貼った木札。手の形
registerEntLook('fuda', only('front', (c, e, d, k) => {
  const R = d.side === 'R';
  const x = R ? e.x + 8 : e.x;
  const y = e.y + e.h / 2;
  const lit = !!e.lit;
  if (!lit) glowAt(c, PAL.gold, x, y, 40 + sin(k.time * 6) * 5, 0.7);
  else glowAt(c, PAL.zureL, x, y, 34, 0.6);
  putAt(c, spr(`fuda${lit ? 1 : 0}${R ? 1 : 0}`, -20, -26, 20, 26, () => {
    slab(-13, -20, 26, 40, 3, lit ? '#8bd0a2' : STRAW, lit ? '#3f8a63' : '#8d5f2b', '#f8dcab', 2, 1);
    if (pen.edge) return;
    grain(-12, -19, 24, 38, fade('#8f6147', 0.45), fade('#f8dcab', 0.6), 3, 6);
    // 手形
    inner(circle(0, 4, 6.4, 7), PAL.red);
    for (let i = 0; i < 4; i++) inner(rr(-6.4 + i * 3.4, -9 + abs(i - 1.4) * 1.6, 2.7, 11, 1.3), PAL.red);
    inner(rr(5, 0, 5.4, 2.8, 1.4), PAL.red);
  }, RIMW), x + (R ? 8 : -8), y, sin(k.time * 3) * 0.03);
}));

// ── つかみ木 ── 藁の色の、横の木目。壁の面から少し出っぱる
registerEntLook('tsukami', only('front', (c, e, d) => {
  const s = d.side === 'L' ? -1 : 1;
  const x = s > 0 ? e.x + T - 5 : e.x + 5;
  c.save();
  c.translate(x, e.y);
  c.scale(s, 1);
  put(c, spr('tsukami', -4, -4, 28, T + 4, () => {
    slab(0, 2, 21, T - 4, 3, STRAW, '#8d5f2b', '#f0d493', 2, 1);
    if (pen.edge) return;
    for (const y of [9, 16, 23]) wire([3, y, 9, y - 1.5, 18, y], '#8d5f2b', 1.7);
    stud(17, 7, 1.8);
    stud(17, 25, 1.8);
  }, RIMW), 0, 0);
  c.restore();
}));

// ── ひび床 ──
registerEntLook('hibi', only('mid', (c, e, _d, k) => {
  const w = e.w;
  if (e.dead) {
    const t = e.dead;
    for (let i = 0; i < w / 16; i++) {
      const q = hash(i, e.id);
      putAt(c, spr(`hibip${i % 3}`, -12, -10, 12, 10, () => face(poly(-9, -6, 8, -7, 9, 4, -4, 7), '#b78f6a', '#6d4c3f', '#e4c396', 1.6, 0.8), RIMW), e.x + 8 + i * 16 + (q - 0.5) * t * 1.6, e.y + 8 - t * (2 + q * 2) + t * t * 0.24, (q - 0.5) * t * 0.2);
    }
    return;
  }
  const y = e.y + (e.shake > 0 ? sin(e.shake * 1.3) * 3 : 0);
  put(c, spr(`hibi${w},${e.n}`, -5, -6, w + 5, 22, () => {
    slab(0, 0, w, 14, 2, '#c69f77', '#7b5545', '#ecd0a4', 2.2, 1.2);
    if (pen.edge) return;
    // ひび。弱い当たりのたびに増える
    for (let i = 0; i <= 2 + e.n * 2; i++) {
      const x = ((hash(i, 3) * 0.8 + 0.1) * w) | 0;
      wire([x, 0, x + 4, 4, x - 2, 8, x + 3, 14], '#4c3036', 1.8 + e.n * 0.3);
      wire([x + 4, 4, x + 11, 6], '#4c3036', 1.3);
    }
    inner(rr(0, 0, w, 2, 0), fade('#ecd0a4', 0.8));
  }, RIMW), e.x, y);
  // 上から落ちてこい、の印
  const a = 0.45 + 0.35 * sin(k.time * 5);
  c.fillStyle = fade(PAL.red, a);
  for (const o of [-1, 0, 1]) {
    const x = e.x + w / 2 + o * 20;
    c.beginPath();
    c.moveTo(x - 6, e.y - 15);
    c.lineTo(x + 6, e.y - 15);
    c.lineTo(x, e.y - 7);
    c.fill();
  }
}));

// ── 大鐘 ──
const bellSpr = (w: number, h: number, big: number, crack: number) => spr(`kane${w},${h},${big},${crack}`, -w / 2 - 12, -20, w / 2 + 12, h + 10, () => {
  const [b, d, l] = big ? ['#6f7f6a', '#3a4a48', '#b3bd96'] : ['#7d8f78', '#44574f', '#c0cba4'];
  const a = w / 2;
  // 吊り手
  slab(-9, -15, 18, 18, 6, d, '#24332f', b, 1.6, 0.8);
  inner(circle(0, -6, 4.4), '#1b2624');
  face(new Path2D(`M${-a * 0.62},4 Q${-a * 0.6},-3 0,-3 Q${a * 0.6},-3 ${a * 0.62},4 L${a * 0.86},${h * 0.72} Q${a * 0.9},${h * 0.9} ${a},${h} L${-a},${h} Q${-a * 0.9},${h * 0.9} ${-a * 0.86},${h * 0.72}Z`), b, d, l, 4, 2);
  if (pen.edge) return;
  for (const y of [0.16, 0.5, 0.56, 0.8]) wire([-a * 0.86, h * y, a * 0.86, h * y], d, 2);
  // 乳
  for (let r = 0; r < 3; r++) for (let i = -2; i <= 2; i++) stud(i * a * 0.27, h * (0.23 + r * 0.09), 2.4, l, d, '#f0f2d4');
  // 撞座(ここに当たれ)
  inner(circle(0, h * 0.68, a * 0.3), d);
  inner(circle(0, h * 0.68, a * 0.22), PAL.gold);
  for (let i = 0; i < 8; i++) inner(circle(cos((i / 8) * TAU) * a * 0.25, h * 0.68 + sin((i / 8) * TAU) * a * 0.25, 2.2), PAL.goldD);
  // ひび
  for (let i = 0; i < crack * 3; i++) {
    const x = (hash(i, 9) - 0.5) * w * 0.7;
    const y = h * (0.2 + hash(i, 4) * 0.6);
    wire([x, y, x + 8, y + 12, x - 3, y + 21, x + 7, y + 34], '#141d1c', 3.2);
    wire([x + 8, y + 12, x + 18, y + 9], '#141d1c', 2);
  }
}, RIMW);
registerEntLook('kane', (c, e, d, k, layer) => {
  const x = e.x + e.w / 2;
  if (layer === 'back') {
    // 鐘楼
    const w = e.w + 44;
    const s = spr(`kanero${w}`, -w / 2 - 24, -96, w / 2 + 24, 4, () => {
      for (const q of [-1, 1]) plank(q * (w / 2 - 6) - 6, -70, 12, 74, { seed: 3 });
      plank(-w / 2 - 6, -52, w + 12, 12, { seed: 5 });
      face(new Path2D(`M${-w / 2 - 20},-66 Q${-w / 4},-74 0,-94 Q${w / 4},-74 ${w / 2 + 20},-66 L${w / 2 + 12},-60 L${-w / 2 - 12},-60Z`), '#5a6377', '#363c50', '#93a0b4', 2.4, 1.2);
    }, RIMW);
    put(c, s, x, e.y + 22);
    return;
  }
  if (layer !== 'mid') return;
  const [, y] = posOf(e, k);
  const left = clamp(e.hp / e.max, 0, 1);
  const crack = e.dead ? 3 : left > 0.75 ? 0 : left > 0.4 ? 1 : 2;
  if (e.dead > 26) {
    // 2つに割れて落ちる
    for (const q of [-1, 1]) {
      c.save();
      c.translate(x + q * (e.dead - 26) * 0.7, y);
      c.rotate(q * (e.dead - 26) * 0.012);
      c.beginPath();
      c.rect(q < 0 ? -90 : 0, -40, 90, e.h + 80);
      c.clip();
      put(c, bellSpr(e.w, e.h, d.big ?? 0, 3), 0, 0);
      c.restore();
    }
    return;
  }
  putAt(c, bellSpr(e.w, e.h, d.big ?? 0, crack), x + (e.cool > 12 ? sin(e.cool * 3) * 2 : 0), y, clamp(e.sway * 0.06, -0.2, 0.2));
  // 残りの力: 鐘の下に札の数で出す
  const n = Math.ceil((e.max * left) / (d.min ?? 5) - 0.01);
  const all = Math.ceil(e.max / (d.min ?? 5));
  for (let i = 0; i < all; i++) {
    const px = x + (i - (all - 1) / 2) * 15;
    const py = y + e.h + 17;
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(px, py, 6.6, 0, TAU);
    c.fill();
    c.fillStyle = i < n ? PAL.gold : fade(PAL.ink, 0.35);
    c.beginPath();
    c.arc(px, py, 4.6, 0, TAU);
    c.fill();
  }
});

// ── お手本の絵 ── 文字を使わず、2人の人形が動いて見せる
interface Doll { x: number; y: number; act: HeroAct; face?: 1 | -1; ang?: number; vx?: number; vy?: number }
/** 時刻 u(0〜1)での、2人の位置と、押すキーの印。座標は幅120・高さ76の絵の中(床の高さ y=0 が下から14) */
type Show = (u: number) => { a: Doll; b: Doll; ring?: [number, number][]; ground: number[][]; flash?: number; down?: number; over?: [number, number]; boar?: number[]; crow?: number[]; root?: number };
const mv = (u: number, a: number, b: number): number => smooth(clamp((u - a) / (b - a), 0, 1));
const SHOWS: Record<string, Show> = {
  wait: (u) => ({ ground: [[0, 60, 30], [60, 120, 0]], a: { x: 48, y: 30, act: 'brace', face: 1 }, b: { x: 76, y: 0, act: 'jump', face: -1, vy: sin(u * 20) } }),
  pull: (u) => {
    const q = mv(u, 0.45, 0.7);
    return { ground: [[0, 60, 34], [60, 120, 0]], flash: u > 0.42 && u < 0.55 ? 1 : 0, a: { x: 40 - q * 14, y: 34, act: u > 0.4 && u < 0.55 ? 'throw' : 'brace', face: 1 }, b: { x: 74 - q * 26, y: q * 34 + sin(q * Math.PI) * 14, act: q > 0 && q < 1 ? 'panic' : 'idle', face: -1 } };
  },
  edge: (u) => {
    const q = mv(u, 0.1, 0.35);
    const j = mv(u, 0.5, 0.85);
    return { ground: [[0, 44, 20], [84, 120, 20]], a: { x: 12 + q * 24, y: 20, act: q > 0 && q < 1 ? 'run' : 'idle', face: 1, vx: 3 }, b: { x: 38 + q * 2 + j * 54, y: 20 + sin(j * Math.PI) * 26, act: j > 0 && j < 1 ? 'jump' : 'idle', face: 1 } };
  },
  ring: (u) => {
    const q = u * 1.25;
    const an = q < 1 ? -1.05 * cos(q * Math.PI) : 1.05;
    return { ground: [[0, 26, 18], [94, 120, 18]], ring: [[60, 62]], a: { x: 60, y: 34, act: 'hang', face: 1 }, b: { x: 60 + sin(an) * 44, y: 38 - cos(an) * 30, act: 'panic', face: 1, ang: -an * 0.6 } };
  },
  toss: (u) => {
    const s = mv(u, 0, 0.4);
    const t = mv(u, 0.42, 0.75);
    const an = -1 + s * 1.15;
    return { ground: [[0, 22, 14], [106, 120, 36]], ring: [[46, 58], [92, 68]], flash: u > 0.38 && u < 0.52 ? 1 : 0, a: { x: 46, y: 30, act: 'hang', face: 1 }, b: t > 0 ? { x: lerp(52, 92, t), y: lerp(6, 40, t) + sin(t * Math.PI) * 20, act: t < 1 ? 'panic' : 'hang', face: 1 } : { x: 46 + sin(an) * 34, y: 34 - cos(an) * 28, act: 'panic', face: 1, ang: -an * 0.5 } };
  },
  frog: (u) => {
    const t = mv(u, 0.35, 0.8);
    return { ground: [[0, 22, 16], [52, 64, 16], [94, 106, 16]], flash: u > 0.3 && u < 0.42 ? 1 : 0, a: { x: 58, y: 16, act: u > 0.28 && u < 0.45 ? 'throw' : 'brace', face: 1 }, b: { x: lerp(14, 100, t), y: 16 + sin(t * Math.PI) * 38, act: t > 0 && t < 1 ? 'panic' : 'idle', face: 1 } };
  },
  // つるべ: 片方が柱の向こうへ落ちると、もう片方が上がる
  turube: (u) => {
    const q = mv(u, 0.25, 0.75);
    return { ground: [[0, 120, 0], [56, 64, 50]], a: { x: lerp(62, 78, mv(u, 0.15, 0.35)), y: lerp(50, 4, q), act: q > 0 ? 'fall' : 'idle', face: 1 }, b: { x: lerp(46, 48, q), y: lerp(0, 46, q), act: q > 0 ? 'panic' : 'idle', face: 1 }, over: [60, 52] };
  },
  // ↓で重くなって、ひび床を割る
  fumi: (u) => {
    const q = mv(u, 0.2, 0.5);
    const w = mv(u, 0.55, 0.8);
    return { ground: [[0, 56, 0], [56, 64, 46], ...(u < 0.52 ? [[64, 98, 20]] : []), [98, 120, -8]], flash: u > 0.2 && u < 0.55 ? 1 : 0, down: u > 0.22 && u < 0.6 ? 1 : 0, a: { x: 80, y: lerp(lerp(52, 20, q), -8, w), act: q > 0 ? 'fall' : 'idle', face: 1 }, b: { x: 46, y: lerp(0, 18, q) + w * 28, act: q > 0 ? 'panic' : 'idle', face: 1 }, over: [60, 48] };
  },
  // 穴に入って、2人とも外へふんばる → 猪が縄で転ぶ
  hari: (u) => {
    const q = mv(u, 0.05, 0.3);
    const t = u > 0.72 ? 1 : 0;
    const x = lerp(150, 62, clamp((u - 0.3) / 0.42, 0, 1));
    return { ground: [[0, 20, 24], [20, 40, 10], [40, 80, 24], [80, 100, 10], [100, 120, 24]], flash: q === 1 ? 1 : 0, a: { x: lerp(48, 27, q), y: q > 0.6 ? 10 : 24, act: q === 1 ? 'brace' : 'run', face: -1 }, b: { x: lerp(72, 93, q), y: q > 0.6 ? 10 : 24, act: q === 1 ? 'brace' : 'run', face: 1 }, over: q > 0.8 ? [60, 25.5] : undefined, boar: [t ? lerp(62, 20, mv(u, 0.72, 1)) : x, 24 + (t ? sin(mv(u, 0.72, 1) * Math.PI) * 26 : 0), t ? (u - 0.72) * 14 : 0] };
  },
  // 輪の人から下ろした縄に、カラスが当たる
  tate: (u) => {
    const h = u > 0.6 ? 1 : 0;
    const w = mv(u, 0.6, 1);
    return { ground: [[0, 120, 0]], ring: [[64, 62]], flash: 1, a: { x: 64, y: 34, act: 'hang', face: 1 }, b: { x: 28, y: 0, act: 'brace', face: 1 }, crow: [h ? lerp(50, 74, w) : lerp(130, 50, u / 0.6), h ? 24 + sin(w * Math.PI) * 18 - w * 40 : 24, h ? w * 9 : 0] };
  },
  // こぶに縄を掛けて、2人で同時に引く
  daikon: (u) => {
    const p = [0.3, 0.55, 0.8].filter((q) => u > q).length;
    const f = [0.3, 0.55, 0.8].some((q) => u > q - 0.03 && u < q + 0.07);
    return { ground: [[0, 120, 0], [30, 46, 30], [74, 90, 30]], flash: f ? 1 : 0, a: { x: 38, y: 30, act: f ? 'throw' : 'brace', face: 1 }, b: { x: 82, y: 30, act: f ? 'throw' : 'brace', face: -1 }, over: [60, 16 + p * 5], root: p * 5 };
  },
  kite: (u) => {
    const t = mv(u, 0.3, 0.85);
    return { ground: [[0, 40, 12], [92, 120, 12]], a: { x: lerp(22, 74, u), y: 46 + sin(u * 12) * 3, act: 'cheer', face: 1 }, b: { x: lerp(16, 102, t), y: 12 + sin(t * Math.PI) * 24, act: t > 0 && t < 1 ? 'jump' : 'run', face: 1, vx: 3 } };
  },
  swing: (u) => {
    const an = cos(u * TAU) * -1;
    return { ground: [[0, 22, 40]], ring: [[54, 66]], a: { x: 54, y: 38, act: 'hang', face: 1 }, b: { x: 54 + sin(an) * 38, y: 40 - cos(an) * 32, act: 'fall', face: 1, ang: -an * 0.7 } };
  },
  reel: (u) => {
    const an = cos(u * TAU) * -1.1;
    const down = u < 0.27 || (u > 0.5 && u < 0.77) ? 1 : 0;
    const L = 1 - 0.3 * (0.5 - 0.5 * cos(u * TAU * 2));
    return { ground: [[0, 22, 40]], ring: [[54, 66]], flash: down, a: { x: 54, y: 38, act: 'hang', face: 1 }, b: { x: 54 + sin(an) * 38 * L, y: 40 - cos(an) * 32 * L, act: 'fall', face: 1, ang: -an * 0.7 } };
  },
};
registerEntLook('tehon', only('back', (c, e, d, k) => {
  const W = 132;
  const H = 88;
  const x = e.x + T / 2;
  const y = e.y + T;
  put(c, spr('tehon', -W / 2 - 12, -H - 62, W / 2 + 12, 6, () => {
    for (const q of [-1, 1]) slab(q * 42 - 4, -52, 8, 54, 1, '#8d5f45', '#573931', '#c08f66', 1.6, 0.9);
    slab(-W / 2, -H - 40, W, H, 3, '#8f6147', '#573931', '#d3a673', 2.4, 1.2);
    if (!pen.edge) inner(rr(-W / 2 + 6, -H - 34, W - 12, H - 12, 1), '#f4e8cf');
    face(new Path2D(`M${-W / 2 - 9},${-H - 38} L0,${-H - 58} L${W / 2 + 9},${-H - 38} L${W / 2 + 5},${-H - 32} L0,${-H - 51} L${-W / 2 - 5},${-H - 32}Z`), '#6b5560', '#43323f', '#a08a90', 1.6, 0.9);
  }, RIMW), x, y);
  const f = SHOWS[d.act] ?? SHOWS.wait;
  const per = d.act === 'swing' || d.act === 'reel' ? 2.4 : 2.6;
  const u = (k.time / per) % 1;
  const q = f(u);
  const ox = x - 60;
  const oy = y - 48;
  c.save();
  c.beginPath();
  c.rect(x - W / 2 + 6, y - H - 34, W - 12, H - 12);
  c.clip();
  c.fillStyle = '#8ba0b0';
  for (const [a, b, h] of q.ground) c.fillRect(ox + a, oy - h, b - a, h + 20);
  c.fillStyle = '#5a6c80';
  for (const [a, b, h] of q.ground) c.fillRect(ox + a, oy - h, b - a, 3);
  for (const [rx, ry] of q.ring ?? []) {
    c.strokeStyle = '#8d5f2b';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(ox + rx, oy - ry, 5, 0, TAU);
    c.moveTo(ox + rx, oy - ry - 5);
    c.lineTo(ox + rx, oy - 100);
    c.stroke();
    c.strokeStyle = STRAW;
    c.lineWidth = 2;
    c.stroke();
  }
  // 縄
  const A = [ox + q.a.x, oy - q.a.y - 9];
  const B = [ox + q.b.x, oy - q.b.y - 9];
  const wide = Math.hypot(A[0] - B[0], A[1] - B[1]);
  for (const [w, col] of [[4.4, '#8d5f2b'], [2.6, q.flash ? '#fff3b8' : STRAW]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w + (q.flash ? 1.4 : 0);
    c.beginPath();
    c.moveTo(A[0], A[1]);
    if (q.over) {
      c.lineTo(ox + q.over[0], oy - q.over[1]);
      c.lineTo(B[0], B[1]);
    } else c.quadraticCurveTo((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + Math.max(0, 46 - wide) * 0.6, B[0], B[1]);
    c.stroke();
  }
  if (q.root !== undefined) {
    // 大根のこぶ
    c.fillStyle = '#5a8f4e';
    c.fillRect(ox + 56, oy - 20 - q.root, 8, 8);
    c.fillStyle = '#fbf7ee';
    c.beginPath();
    c.arc(ox + 60, oy - 8 - q.root, 12, 0, TAU);
    c.fill();
    c.fillStyle = '#5a6c80';
    c.fillRect(ox, oy, 120, 3);
  }
  if (q.crow) {
    c.save();
    c.translate(ox + q.crow[0], oy - q.crow[1]);
    c.rotate(q.crow[2]);
    c.fillStyle = ON_COL;
    c.beginPath();
    c.ellipse(0, 0, 8, 4.5, 0, 0, TAU);
    c.moveTo(-2, 0);
    c.lineTo(6, -11);
    c.lineTo(8, 0);
    c.fill();
    c.fillStyle = PAL.gold;
    c.fillRect(-12, -1, 5, 2.5);
    c.restore();
  }
  if (q.boar) {
    c.save();
    c.translate(ox + q.boar[0], oy - q.boar[1] - 7);
    c.rotate(-q.boar[2]);
    c.fillStyle = ON_COL;
    c.beginPath();
    c.ellipse(0, 0, 13, 8, 0, 0, TAU);
    c.fill();
    c.fillStyle = PAL.paperL;
    c.fillRect(-15, 0, 5, 3);
    c.restore();
  }
  for (const [i, p] of [[0, q.a], [1, q.b]] as const) drawHero(c, { who: i as 0 | 1, x: ox + p.x, y: oy - p.y, face: p.face ?? 1, scale: 0.52, act: p.act, t: k.time, vx: p.vx ?? 0, vy: p.vy ?? 0, angle: p.ang ?? 0 });
  if (q.down) {
    // ↓の印
    c.fillStyle = PAL.red;
    const [px, py] = [ox + q.a.x + 17, oy - q.a.y - 14 + sin(u * 60) * 1.5];
    c.beginPath();
    c.moveTo(px - 3, py - 8);
    c.lineTo(px + 3, py - 8);
    c.lineTo(px + 3, py);
    c.lineTo(px + 7, py);
    c.lineTo(px, py + 8);
    c.lineTo(px - 7, py);
    c.lineTo(px - 3, py);
    c.fill();
  }
  c.restore();
}));

// ── 狛犬 ── v=0 阿(口を開ける) 1 吽
const dog = (v: number, pose: number) => spr(`koma${v},${pose}`, -50, -66, 58, 8, () => {
  const S: [string, string, string] = v ? ['#9fb2a8', '#5c7470', '#dce7d8'] : ['#c3b9ab', '#7f7380', '#f3ece0'];
  const F = (d: string, a = 2.4, b = 1.2) => face(new Path2D(d), S[0], S[1], S[2], a, b);
  // 足。pose 0 おすわり 1 のび 2 ちぢみ
  if (pose === 0) {
    F('M-30,0 C-36,-14 -26,-26 -10,-26 L16,-30 L20,0 L8,0 L6,-12 L-4,-10 L-2,0Z');
    F('M-32,0 L-6,0 L-8,-8 L-26,-9Z', 1.4, 0.8);
  } else {
    const q = pose === 1 ? 1 : -1;
    for (const [x, s] of [[-22, -1], [-14, -0.6], [14, 1], [22, 0.6]]) F(`M${x - 6},-18 L${x + 6},-18 L${x + 5 + s * q * 13},0 L${x - 5 + s * q * 13},0Z`, 1.6, 0.8);
    F('M-30,-14 C-34,-34 -14,-38 4,-36 L24,-36 C32,-26 28,-14 20,-12 L-20,-10Z', 3, 1.4);
  }
  // 尾
  F('M-24,-18 C-42,-22 -46,-42 -34,-52 C-26,-56 -20,-48 -25,-43 C-32,-42 -30,-34 -20,-32Z', 2, 1);
  // たてがみ
  for (const [x, y] of [[4, -44], [0, -36], [2, -27], [10, -54], [19, -58], [12, -22]]) {
    face(circle(x, y, 7.4), S[0], S[1], S[2], 1.8, 1);
    inner(circle(x + 0.5, y + 0.6, 3), S[1]);
  }
  // 顔
  F('M10,-50 C16,-62 38,-60 42,-48 C52,-47 56,-42 53,-36 L48,-32 C42,-22 20,-22 12,-30 C6,-36 6,-44 10,-50Z', 2.8, 1.4);
  if (pen.edge) return;
  if (v) wire([53, -36, 40, -34, 30, -37], '#3c2b3c', 3);
  else {
    inner(new Path2D('M53,-39 L30,-41 C28,-30 36,-25 48,-29Z'), '#7a2438');
    for (const x of [34, 41, 48]) inner(poly(x - 2.4, -41, x + 2.4, -40.4, x, -35), '#ffffff');
  }
  inner(circle(34, -48, 5.4, 4.8), '#ffffff');
  inner(circle(36, -47.6, 2.5), '#2b1d2e');
  wire([27, -55, 38, -54], '#3c2b3c', 3);
  inner(circle(51, -44, 3.4, 2.6), '#3c2b3c');
  // 赤いよだれ掛け
  inner(new Path2D('M10,-26 L30,-23 L24,-10 L14,-12Z'), PAL.red);
}, RIMW);
registerEntLook('koma', (c, e, d, k, layer) => {
  if (layer === 'hud') {
    // かけ声。止まる所の手前から
    if (e.ph === 2 && e.cnt >= 0 && e.cnt < 9) {
      const n = e.cnt;
      const v = Math.max(0.5, e.v);
      const stop = (d.stop ?? d.len ?? 50) * T;
      const left = (stop - (e.x - e.x0)) / v - 30;
      const q = clamp(n - left / KOMA.COUNT, 0, 0.99);
      callout(c, n, n === 0 ? clamp(-left / 30, 0, 0.99) : q);
    }
    return;
  }
  if (layer !== 'mid') return;
  const [px, py] = posOf(e, k);
  const x = px + e.w / 2;
  const y = py + e.h;
  const v = d.v ?? 0;
  const run = e.ph === 2;
  const hop = run ? abs(sin(e.tm * 0.23)) * 9 : 0;
  const pose = run ? (sin(e.tm * 0.46) > 0 ? 1 : 2) : 0;
  const shake = e.ph === 1 ? sin(k.time * 40) * 2 : 0;
  // 台座(寝ている間)
  put(c, spr('komadai', -34, -4, 34, 10, () => slab(-30, 0, 60, 8, 1.4, '#9aa3ad', '#5c6474', '#d6dde0', 2, 1), RIMW), e.x0 + e.w / 2, e.ph === 0 || e.ph === 1 ? y - 4 : y + 900);
  putAt(c, dog(v, pose), x + shake, y - hop - (e.ph < 2 ? 4 : 0), run ? sin(e.tm * 0.23) * 0.07 : 0, 1, e.ph === 0 ? 1 + sin(k.time * 2) * 0.02 : 1);
  if (e.ph === 0) {
    // ぐう
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 1.6;
    const q = (k.time * 0.6) % 1;
    c.beginPath();
    c.arc(x + 46, y - 40, 3 + q * 9, 0, TAU);
    c.fill();
    c.stroke();
  }
  if (e.ph === 1 || run) {
    // くわえた縄
    const h = k.at[0];
    c.save();
    c.lineCap = 'round';
    for (const [w, col] of [[7, PAL.paperL], [4.6, '#8d5f2b'], [3, STRAW]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + 44, y - hop - 36);
      c.quadraticCurveTo(x - 10, y - 4, h.x + 13, h.y + 20);
      c.stroke();
    }
    c.restore();
  }
  if (run && e.cnt > 0 && e.cnt < 9) for (const i of [0, 1]) if (k.s.f - e.b[i] < KOMA.WIN) glowAt(c, i ? PAL.zureL : PAL.michiL, k.at[i].x + 13, k.at[i].y + 17, 36, 1);
});

// ── 藁束の壁 ──
registerEntLook('wara', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const t = e.ph === 2 ? e.tm / 60 : 0;
  const hit = Math.max(e.in[0] && e.in[0] < 16 ? 16 - e.in[0] : 0, e.in[1] && e.in[1] < 16 ? 16 - e.in[1] : 0);
  const key = `wara${e.w},${e.h}`;
  const s = spr(key, -14, -12, e.w + 16, e.h + 6, () => {
    for (let r = 0; r * 34 < e.h; r++)
      for (let q = 0; q < 2; q++) {
        const x = q * (e.w / 2) - 4 + (r % 2) * 4;
        const y = e.h - (r + 1) * 34 + 4;
        face(rr(x, y, e.w / 2 + 5, 31, 10), STRAW, '#9b6f33', '#f4d894', 2.6, 1.4);
        if (pen.edge) continue;
        for (let i = 0; i < 8; i++) wire([x + 4 + i * 4, y + 4 + hash(i, r) * 6, x + 5 + i * 4, y + 25], fade('#9b6f33', 0.6), 1);
        inner(rr(x, y + 12, e.w / 2 + 5, 6, 2), '#8d5f2b');
      }
  }, RIMW);
  if (!t) putAt(c, s, e.x + (hit ? sin(hit * 2) * 4 : 0), e.y, 0);
  else {
    c.save();
    c.globalAlpha = 1 - t * 0.55;
    c.translate(e.x + e.w / 2, e.y + e.h);
    c.scale(1 + t * 0.7, 1 - t * 0.72); // くずれて、ぺしゃんこの山になる
    put(c, s, -e.w / 2, -e.h);
    c.restore();
  }
});

// ── 滑車のかご ──
registerEntLook('nkago', (c, e, d, k, layer) => {
  const [px, py] = posOf(e, k);
  const x = px + e.w / 2;
  const y = py + e.h / 2;
  if (layer === 'back') {
    const x0 = e.x0 + e.w / 2 - T * 2;
    const x1 = x0 + ((d.len ?? 32) + 4) * T;
    c.save();
    for (const [w, col] of [[6, PAL.paperL], [4, '#8d5f2b'], [2.4, STRAW]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x0, y - 10);
      c.lineTo(x1, y - 10);
      // 吊り下げた板の綱(hang=最初の滑車からの列)
      for (const n of (d.hang ?? []) as number[]) for (const q of [-7, 7]) {
        c.moveTo(e.x0 + e.w / 2 + n * T + q, y - 10);
        c.lineTo(e.x0 + e.w / 2 + n * T + q, y + T * 0.8);
      }
      c.stroke();
    }
    c.restore();
    return;
  }
  if (layer !== 'mid') return;
  for (const side of [-1, 1]) {
    const hy = y + (KAGO.DROP + e.u * side * KAGO.AMP) * T;
    const hx = x + side * KAGO.ARM * T;
    c.save();
    c.lineJoin = 'round';
    for (const [w, col] of [[6, PAL.paperL], [3.6, '#8d5f2b'], [2, STRAW]] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + side * 11, y);
      c.lineTo(hx, y + 12);
      c.lineTo(hx, hy);
      c.stroke();
    }
    c.restore();
    const who = e.ok[0] && e.side[0] === side ? 0 : e.ok[1] && e.side[1] === side ? 1 : -1;
    if (who < 0 && e.ph === 0) glowAt(c, PAL.gold, hx, hy, 32 + sin(k.time * 7) * 4, 0.8);
    putAt(c, ringSpr(who < 0 ? 0 : 1), hx, hy, 0, 0.92);
  }
  putAt(c, spr('kagow', -20, -20, 20, 20, () => {
    face(circle(0, 0, 16), '#8f6147', '#573931', '#d3a673', 2.2, 1.1);
    if (pen.edge) return;
    inner(circle(0, 0, 11), '#6d4c3f');
    for (let i = 0; i < 6; i++) wire([0, 0, cos((i / 6) * TAU) * 11, sin((i / 6) * TAU) * 11], '#d3a673', 2.4);
    stud(0, 0, 4);
  }, RIMW), x, y, (px - e.x0) / 16);
  void kagoHand;
});

// ── 大注連縄 ──
registerEntLook('onawa', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x0 = e.x + e.w / 2;
  const y0 = e.y + e.h / 2;
  const p = k.prev.e.find((q) => q.id === e.id);
  const ang = p && k.prev !== k.s ? lerp(p.ang, e.ang, k.v.a) : e.ang;
  c.save();
  c.translate(x0, y0);
  c.rotate(-ang);
  put(c, spr(`onawa${e.R}`, -30, -16, 30, e.R + 44, () => {
    rope(sagPts(0, 0, 0, e.R - 8, 0, 24), (t) => 13 + t * 13, { base: STRAW });
    tassel(0, e.R - 12, 30, 44, 4);
    if (pen.edge) return;
    for (const y of [0.42, 0.64]) {
      pen.c.save();
      pen.c.translate(9, e.R * y);
      shide();
      pen.c.restore();
    }
  }, RIMW), 0, 0);
  c.restore();
  put(c, spr('onawat', -26, -16, 26, 16, () => {
    plank(-22, -9, 44, 14, { seed: 2 });
    stud(-14, -2, 3);
    stud(14, -2, 3);
  }, RIMW), x0, y0);
  if (!e.ok[0] || !e.ok[1]) {
    const [tx, ty] = onawaTip(e, e.R - 8);
    if (!e.ph) glowAt(c, PAL.gold, tx, ty, 44 + sin(k.time * 7) * 5, 0.7);
  } else if (e.fight > 8) {
    const [tx, ty] = onawaTip(e, e.R - 40);
    glowAt(c, PAL.redL, tx, ty, 50, 0.7);
  }
  void flat;
});
