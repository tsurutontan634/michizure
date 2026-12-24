// 序章の部品の絵・粒・音と、1章と共用のお手本(紙芝居)。部品の説明は ents/jo.ts の先頭
import { PAL, fade, mix, pen } from '../../art/ink.ts';
import { drawOnigiri, drawMusubi } from '../../art/musubi.ts';
import { registerPart } from '../../art/parts.ts';
import { ON, abs, circle, clamp, cos, cut, face, flame, FIRE, glowAt, halo, inner, lerp, lump, outBack, plank, poly, put, putAt, rope, rr, sagPts, shide, sin, slab, smooth, spr, stud, tassel, wire } from '../../art/props/kit.ts';
import { drawPlate, sigIndex, sigTint } from '../../art/props/signal.ts';
import { keycap, text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import { keyOf } from '../../game/labels.ts';
import { registerEntLook, registerFxLook, registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { tasselAt } from '../ents/jo.ts';

type C2D = CanvasRenderingContext2D;
const T = 32;
const TAU = Math.PI * 2;
const inkText = (c: C2D, s: string, x: number, y: number, size: number, color: string, stroke = ''): void => {
  text(c, s, x, y, { size, align: 'center', base: 'middle', color, font: 'head', ...(stroke ? { stroke, strokeW: size / 6 } : {}) });
};

// ======== 人形 ========
/** お手本の人形。kind: kokeshi=こけし usagi=うさぎ。x,y=足の裏の中央。s=大きさ(1で主役と同じ背) */
export function puppet(c: C2D, kind: string, who: 0 | 1, x: number, y: number, s: number, o: { rot?: number; sx?: number; sy?: number; face?: number; mood?: 'n' | 'x' | 'h'; arms?: number; hat?: number } = {}): void {
  const col = who ? PAL.zure : PAL.michi;
  const dark = who ? PAL.zureD : PAL.michiD;
  const lite = who ? PAL.zureL : PAL.michiL;
  const mood = o.mood ?? 'n';
  const usagi = kind === 'usagi';
  const g = spr(`jo-pup/${kind}/${who}/${mood}`, -20, -50, 20, 4, () => {
    if (usagi) {
      // 耳
      for (const q of [-1, 1]) {
        face(rr(q * 5.4 - 3.4, -47, 6.8, 21, 3.4), '#fffaf2', '#d9c7c4', '#ffffff', 1.6, 0.8);
        inner(rr(q * 5.4 - 1.5, -44, 3, 13, 1.5), '#f3a6ab');
      }
      face(rr(-9.4, -16, 18.8, 16, 6), col, dark, lite, 2, 1);
      inner(rr(-9.4, -9, 18.8, 2.6, 0), PAL.paperL);
      lump(circle(0, -22, 12.4, 10.4), '#fffaf2', '#dccbc8', '#ffffff', 2.4, 1.2);
    } else {
      face(rr(-8.6, -19, 17.2, 19, 5.5), col, dark, lite, 2.2, 1.1);
      inner(rr(-8.6, -15.4, 17.2, 2, 0), PAL.paperL);
      inner(rr(-8.6, -5.6, 17.2, 2, 0), PAL.paperL);
      for (const [px, py] of [[0, -9.4], [-3.2, -11], [3.2, -11]]) inner(circle(px, py, 1.7), PAL.goldL);
      lump(circle(0, -26, 12, 10.6), '#f6d9ae', '#c99b69', '#ffeed0', 2.4, 1.2);
      // 前髪
      inner(poly(-11.4, -28, -9, -35, 0, -37.4, 9, -35, 11.4, -28, 5, -31, 0, -30, -5, -31), PAL.nori);
      face(circle(0, -37.6, 3.6, 3), PAL.nori, PAL.noriX, PAL.noriL, 1, 0.6);
    }
    const ey = usagi ? -22.6 : -25.4;
    if (mood === 'x') for (const q of [-1, 1]) {
      wire([q * 4.6 - 1.9, ey - 1.9, q * 4.6 + 1.9, ey + 1.9], PAL.ink, 1.5);
      wire([q * 4.6 + 1.9, ey - 1.9, q * 4.6 - 1.9, ey + 1.9], PAL.ink, 1.5);
    } else if (mood === 'h') for (const q of [-1, 1]) wire([q * 4.6 - 2, ey + 0.8, q * 4.6, ey - 1.2, q * 4.6 + 2, ey + 0.8], PAL.ink, 1.5);
    else for (const q of [-1, 1]) inner(circle(q * 4.4, ey, 1.5, 1.9), PAL.ink);
    for (const q of [-1, 1]) inner(circle(q * 7.8, ey + 3.6, 1.9, 1.3), 'rgba(240,90,90,.5)');
    inner(circle(0, ey + (mood === 'x' ? 4.4 : 3.4), mood === 'x' ? 1.9 : 1.1, mood === 'x' ? 2.2 : 0.8), PAL.umeD);
  }, { edge: 3.4, shadow: 0.2 });
  // 腕
  const arm = o.arms ?? 0;
  putAt(c, g, x, y, o.rot ?? 0, s * (o.sx ?? 1) * (o.face ?? 1), s * (o.sy ?? 1));
  if (arm) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineCap = 'round';
    for (const q of [-1, 1]) {
      c.strokeStyle = PAL.paperL;
      c.lineWidth = 6.4;
      c.beginPath();
      c.moveTo(q * 8, -12);
      c.lineTo(q * (arm === 2 ? 3 : 14), arm === 2 ? -15 : -22);
      c.stroke();
      c.strokeStyle = usagi ? '#fffaf2' : col;
      c.lineWidth = 3.8;
      c.stroke();
    }
    c.restore();
  }
}

/** 打ち合わせた手と、鳴った線 */
export function hands(c: C2D, x: number, y: number, left: number): void {
  const t = 20 - left;
  const gap = t < 3 ? (3 - t) * 4 : Math.min(9, Math.max(0, t - 6) * 1.2);
  for (const q of [-1, 1]) putAt(c, spr('fl-te', -7, -9, 7, 9, () => {
    face(rr(-4, -6, 8, 12, 3.6), '#fbe0bd', '#c9976c', '#fff3df', 1.2, 0.6);
  }, { edge: 2 }), x + q * (gap + 2.4), y, q * 0.2, q, 1);
  if (t < 9) {
    c.strokeStyle = PAL.red;
    c.lineWidth = 2.6;
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.6;
      const r = 13 + t * 1.6;
      c.beginPath();
      c.moveTo(x + cos(a) * r, y + sin(a) * r);
      c.lineTo(x + cos(a) * (r + 8 - t * 0.6), y + sin(a) * (r + 8 - t * 0.6));
      c.stroke();
    }
  }
}

registerRuleLook('jo', {
  pose(p, i, k) {
    const h = k.s.h[i];
    if (h.act !== 'clap') return;
    p.act = h.actT > 15 ? 'push' : 'idle';
    p.squash = h.actT > 15 ? -0.45 : 0.12;
  },
  front(c, k) {
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (!h.gone && h.act === 'clap' && h.actT > 0) hands(c, k.at[i].x + h.w / 2 + h.face * 9, k.at[i].y + 17, h.actT);
    }
  },
});

// ======== お手本の紙芝居 ========
// 時刻(秒)ごとの居場所を並べる。m は、次の点までの動き方: w歩く j跳ぶ f落ちる / そこでの様子: c柏手 b踏んばる p弾けて消える u打ち上がる k担ぐ
type Key = [number, number, number, string?];
interface Scene {
  w: number;
  h: number;
  len: number;
  /** 床 [左, 右, 上面の高さ, 種類] 種類: #=ふつう r b=跳ね床 ^=トゲ d=大羽子板 o=太鼓 c=崩れる床 */
  f: [number, number, number, string][];
  /** 色が替わる時刻 */
  flip?: [number, 0 | 1][];
  a: Key[];
  b: Key[];
  /** 丸とばつの札 */
  mark: [number, number, 'o' | 'x'][];
  /** 2人の「せーの」の合図を出す時刻 */
  cue?: number[];
  /** 投げ渡す物の道 */
  ball?: Key[];
  /** 餅を頭に載せている人(0=a 1=b) */
  mochi?: 0 | 1;
  /** カエル。size=横幅(マス) k=道 kero=鳴く時刻 */
  kaeru?: { size: number; k: Key[]; kero?: number[] };
  /** 大餅の上面の高さが変わる時刻 [時刻, 高さ] */
  rise?: [number, number][];
  /** 崩れる床が消える時刻(左から) */
  drop?: [number, number][];
  /** 種類 P の床の上面が動く道 [時刻, 高さ] */
  lift?: [number, number][];
  /** 扉 [左端, 下端, 高さ, 開く時刻, 閉まる時刻(省くと開いたまま)] */
  door?: [number, number, number, number, number?];
  /** 踏む板 [左端, 上面の高さ, 踏まれる時刻, 離れる時刻] */
  ita?: [number, number, number, number][];
  /** 矢 [高さ, 右端から出る時刻, 1秒に進むマス] */
  ya?: [number, number, number][];
  /** 壺 [中心, 足元の高さ, ふたが開く時刻, カエルが入る時刻] */
  tubo?: [number, number, number, number];
}
const along = (r: [number, number][], t: number, v = 0): number => {
  for (let j = 0; j < r.length; j++) if (r[j][0] <= t) v = j + 1 < r.length ? lerp(r[j][1], r[j + 1][1], clamp((t - r[j][0]) / (r[j + 1][0] - r[j][0]), 0, 1)) : r[j][1];
  return v;
};
const DEAD_B = 0.45;
const SCENES: Record<string, Scene> = {
  // 自分が跳ぶと次の床が出る → 渡りきって丸。相方が跳ぶと足元が消えて、ばつ
  flip1: {
    w: 10, h: 4.6, len: 8.6,
    f: [[0, 2, 1, '#'], [2.9, 4.4, 1, 'r'], [5.3, 6.8, 1, 'b'], [7.7, 10, 1, '#']],
    flip: [[0, 1], [0.95, 0], [2.05, 1], [3.15, 0], [4.3, 1], [5.15, 0], [6.25, 1]],
    a: [[0, 1.5, 1], [0.7, 1.5, 1, 'j'], [1.4, 3.65, 1], [1.8, 3.65, 1, 'j'], [2.5, 6.05, 1], [2.9, 6.05, 1, 'j'], [3.6, 8.5, 1], [4.2, 8.5, 1, 'p'], [4.3, 1.5, 1], [4.9, 1.5, 1, 'j'], [5.6, 3.65, 1], [6.3, 3.65, 1, 'f'], [6.9, 3.65, -1.4, 'p']],
    b: [[0, 0.55, 1], [6, 0.55, 1, 'j'], [6.6, 0.55, 1], [6.9 + DEAD_B, 0.55, 1, 'p']],
    mark: [[3.5, 4.2, 'o'], [6.6, 8.3, 'x']],
  },
  // 同じ色が続く所。1人で跳ぶと行き先が消える。待つ人も跳ぶと、消えない
  aite: {
    w: 11, h: 4.6, len: 7.4,
    f: [[0, 2.4, 1, '#'], [3.4, 5.4, 1, 'b'], [6.4, 8.4, 1, 'b'], [9.4, 11, 1, '#']],
    flip: [[0, 1], [0.95, 0], [2.9, 1], [5.55, 0]],
    a: [[0, 4.5, 1], [0.7, 4.5, 1, 'j'], [1.4, 7.2, 0.7, 'f'], [1.9, 7.2, -1.4, 'p'], [2.9, 4.5, 1], [3.9, 4.5, 1, 'j'], [4.7, 7.4, 1], [5.3, 7.4, 1, 'j'], [6.1, 10.1, 1]],
    b: [[0, 1.2, 1], [1.9 + DEAD_B, 1.2, 1, 'p'], [2.9, 1.2, 1], [3.95, 1.2, 1, 'j'], [4.65, 1.2, 1]],
    mark: [[1.7, 2.8, 'x'], [4.8, 7.2, 'o']],
    cue: [3.9],
  },
  // 1人だけ跳ぶと、行き先が消える。いっしょに跳ぶと消えない
  seno: {
    w: 9, h: 4.6, len: 8.4,
    f: [[0, 2.6, 1, '#'], [3.6, 5.6, 1, 'r'], [6.6, 9, 1, '#']],
    flip: [[0, 0], [0.95, 1], [2.9, 0]],
    a: [[0, 2.1, 1], [0.7, 2.1, 1, 'j'], [1.4, 4.9, 0.6, 'f'], [1.9, 5, -1.4, 'p'], [2.9, 2.1, 1], [3.9, 2.1, 1, 'j'], [4.7, 5.1, 1], [5.5, 5.1, 1, 'j'], [6.3, 8.1, 1]],
    b: [[0, 1, 1], [1.9 + DEAD_B, 1, 1, 'p'], [2.9, 1, 1], [3.9, 1, 1, 'j'], [4.7, 4.1, 1], [5.5, 4.1, 1, 'j'], [6.3, 7.1, 1]],
    mark: [[1.7, 2.8, 'x'], [6.3, 8.2, 'o']],
    cue: [3.9, 5.5],
  },
  // 片方が落ちると、もう片方も弾ける。2人とも越えれば丸
  link: {
    w: 9, h: 4.4, len: 7,
    f: [[0, 3, 1, '#'], [3, 5, 0.2, '^'], [5, 9, 1, '#']],
    a: [[0, 1, 1], [0.4, 1, 1, 'w'], [1.2, 2.7, 1, 'f'], [1.7, 3.8, 0.4, 'p'], [3, 1.8, 1], [3.5, 1.8, 1, 'w'], [3.8, 2.6, 1, 'j'], [4.6, 5.8, 1, 'w'], [5.2, 7.6, 1]],
    b: [[0, 0.6, 1], [1.7 + DEAD_B, 0.6, 1, 'p'], [3, 0.7, 1], [4, 0.7, 1, 'w'], [4.5, 2.6, 1, 'j'], [5.3, 6.2, 1]],
    mark: [[1.5, 2.8, 'x'], [5.3, 6.8, 'o']],
  },
  // 頭を踏み台にする
  heads: {
    w: 7, h: 4.4, len: 4.6,
    f: [[0, 4, 0.4, '#'], [4, 7, 2.9, '#']],
    a: [[0, 3.3, 0.4], [4, 3.3, 0.4]],
    b: [[0, 1, 0.4], [0.7, 1.4, 0.4, 'j'], [1.3, 3.3, 1.45], [1.8, 3.3, 1.45, 'j'], [2.5, 5, 2.9], [3.9, 5, 2.9]],
    mark: [[2.6, 4.3, 'o']],
  },
  // 太鼓は、いっしょに
  drum: {
    w: 10, h: 3.6, len: 6.4,
    f: [[0, 10, 0.4, '#'], [1.2, 2.8, 0.85, 'o'], [7.2, 8.8, 0.85, 'o']],
    a: [[0, 0.5, 0.4], [0.5, 0.5, 0.4, 'j'], [1, 2, 0.85], [2.9, 2, 0.85], [3.6, 2, 0.85, 'j'], [4.2, 2, 0.85]],
    b: [[0, 9.5, 0.4], [1.7, 9.5, 0.4, 'j'], [2.2, 8, 0.85], [2.9, 8, 0.85], [3.6, 8, 0.85, 'j'], [4.2, 8, 0.85]],
    mark: [[2.2, 2.9, 'x'], [4.2, 6.1, 'o']],
    cue: [3.6],
  },
  // 二段跳び
  double: {
    w: 8, h: 6.2, len: 4.8,
    f: [[0, 4.4, 0.4, '#'], [4.4, 8, 4.5, '#']],
    a: [[0, 3.6, 0.4], [1.8, 3.6, 0.4, 'j'], [2.8, 3.6, 0.4], [4.4, 3.6, 0.4]],
    b: [[0, 1.4, 0.4], [0.7, 1.4, 0.4, 'j'], [1.3, 3.6, 1.45], [1.8, 3.6, 1.45, 'l'], [2.25, 3.6, 3.2, 'j'], [2.95, 5.4, 4.5], [4.4, 5.4, 4.5]],
    mark: [[3, 4.6, 'o']],
    cue: [2.25],
  },
  // 供え物は投げ渡せる。台に載せると扉が開く
  throw: {
    w: 11, h: 4.4, len: 5.4,
    f: [[0, 3, 0.8, '#'], [3, 5.6, 0.1, '^'], [5.6, 11, 0.8, '#'], [8.2, 9.4, 1.6, 'o']],
    a: [[0, 2, 0.8, 'k'], [1.2, 2, 0.8]],
    b: [[0, 6.4, 0.8], [1.3, 6.4, 0.8, 'k'], [2.4, 6.4, 0.8, 'w'], [3, 7.6, 0.8]],
    ball: [[0, 2, 1.95], [1.1, 2, 1.95, 'j'], [1.9, 6.4, 1.95], [2.4, 6.4, 1.95, 'w'], [3, 7.6, 1.95, 'j'], [3.4, 8.8, 1.62]],
    door: [10, 0.8, 2.6, 3.6],
    mark: [[3.7, 5.2, 'o']],
  },
  // 穴の底に1人いる間だけ、扉が開く。抜けた人が板を踏むと、底が上がる
  ana: {
    w: 11, h: 5.4, len: 7.6,
    f: [[0, 3, 2.8, '#'], [5.2, 11, 2.8, '#'], [3, 5.2, 0.5, 'P']],
    lift: [[0, 0.5], [4.4, 0.5], [5.2, 2.8]],
    a: [[0, 0.7, 2.8], [1.9, 0.7, 2.8, 'w'], [2.4, 2.5, 2.8, 'j'], [3.1, 6, 2.8, 'w'], [4.2, 9.4, 2.8]],
    b: [[0, 1.8, 2.8], [0.7, 1.8, 2.8, 'w'], [1, 2.7, 2.8, 'f'], [1.4, 4.1, 0.5], [4.4, 4.1, 0.5, 'e'], [5.2, 4.1, 2.8], [5.4, 4.1, 2.8, 'w'], [6.2, 8.2, 2.8]],
    door: [6.8, 2.8, 2.4, 1.5],
    ita: [[8.9, 2.8, 4.2, 99]],
    mark: [[6.2, 7.5, 'o']],
  },
  // 下の人が矢を跳ぶと、上の人の足元が消える。声をかけて、境目で待たせてから跳ぶ
  ya: {
    w: 11, h: 5.4, len: 8.6,
    f: [[0, 11, 0.4, '#'], [1.5, 5.5, 3.2, 'r'], [5.5, 9.5, 3.2, 'b']],
    flip: [[0, 0], [1.55, 1], [3.3, 0], [6.35, 1]],
    a: [[0, 2.2, 3.2], [0.3, 2.2, 3.2, 'w'], [1.3, 3.8, 3.2], [1.55, 3.8, 3.2, 'f'], [2.2, 3.8, 0.6, 'p'], [3.3, 2.2, 3.2], [3.6, 2.2, 3.2, 'w'], [4.8, 5.5, 3.2], [6.6, 5.5, 3.2, 'w'], [7.6, 8.4, 3.2]],
    b: [[0, 6.6, 0.4], [1.3, 6.6, 0.4, 'j'], [2, 6.6, 0.4], [2.2 + DEAD_B, 6.6, 0.4, 'p'], [3.3, 6.6, 0.4], [6.1, 6.6, 0.4, 'j'], [6.8, 6.6, 0.4]],
    ya: [[0.85, 0.7, 5], [0.85, 5.45, 5]],
    cue: [5.4],
    mark: [[1.9, 3.1, 'x'], [7.4, 8.5, 'o']],
  },
  run: {
    w: 10, h: 3.8, len: 4.4,
    f: [[0, 1.6, 0.8, '#'], [1.6, 3, 0.8, 'c'], [3, 4.4, 0.8, 'c'], [4.4, 5.8, 0.8, 'c'], [5.8, 7.2, 0.8, 'c'], [7.2, 10, 0.8, '#']],
    a: [[0, 1.2, 0.8], [0.6, 1.2, 0.8, 'w'], [2.4, 9, 0.8]],
    b: [[0, 0.4, 0.8], [0.6, 0.4, 0.8, 'w'], [2.4, 8, 0.8]],
    drop: [[1, 1.5], [2, 1.9], [3, 2.3], [4, 2.7]],
    mark: [[2.6, 4.2, 'o']],
  },
  // 跳ぶ人と、打つ人
  clap: {
    w: 9, h: 4.6, len: 5.6,
    f: [[0, 2.6, 1, '#'], [3.6, 5.6, 1, 'r'], [6.6, 9, 1, '#']],
    flip: [[0, 0]],
    a: [[0, 2.1, 1], [0.9, 2.1, 1, 'j'], [1.6, 4.6, 1], [2.6, 4.6, 1, 'j'], [3.3, 7.6, 1]],
    b: [[0, 0.8, 1], [1, 0.8, 1, 'c'], [1.5, 0.8, 1], [2.7, 0.8, 1, 'c'], [3.2, 0.8, 1]],
    mark: [[3.5, 5.3, 'o']],
    cue: [1, 2.7],
  },
  // 餅の人は歩くだけ。手ぶらの人が手を打つと、障子が開く(R B は縦の障子)
  shoji: {
    w: 9, h: 4.6, len: 6.4,
    f: [[0, 9, 1, '#'], [3.3, 3.9, 3.8, 'R'], [6, 6.6, 3.8, 'B']],
    flip: [[0, 0], [1.6, 1], [3.6, 0]],
    a: [[0, 0.8, 1], [1.4, 0.8, 1, 'c'], [1.9, 0.8, 1], [3.4, 0.8, 1, 'c'], [3.9, 0.8, 1]],
    b: [[0, 1.7, 1], [0.2, 1.7, 1, 'w'], [0.7, 2.6, 1], [1.8, 2.6, 1, 'w'], [2.7, 5.2, 1], [3.8, 5.2, 1, 'w'], [4.7, 8, 1]],
    mochi: 1,
    mark: [[4.7, 6.2, 'o']],
    cue: [1.4, 3.4],
  },
  // 鳴くと床が入れ替わって落ちる。抱いている間は黙るので、渡れる。渡った人が板を踏むと壺が開く
  kero: {
    w: 11, h: 4.8, len: 9.4,
    f: [[0, 4.2, 1, '#'], [5.2, 7.2, 1, 'r'], [8.2, 11, 1, '#']],
    flip: [[0, 0], [1.3, 1], [2.9, 0]],
    a: [[0, 0.9, 1], [2 + DEAD_B, 0.9, 1, 'p'], [2.9, 0.9, 1], [3.3, 0.9, 1, 'w'], [3.6, 1.7, 1, 'k'], [7.7, 1.7, 1]],
    b: [[0, 6.1, 1], [1.3, 6.1, 1, 'f'], [2, 6.1, -1.4, 'p'], [2.9, 3.4, 1], [4.4, 3.4, 1, 'j'], [5.1, 6.2, 1], [5.6, 6.2, 1, 'j'], [6.3, 8.9, 1], [6.5, 8.9, 1, 'w'], [6.9, 9.9, 1]],
    kaeru: { size: 1.1, k: [[0, 2.4, 1], [1.05, 2.4, 1, 'j'], [1.4, 2.4, 1], [3.6, 2.4, 1, 'l'], [3.75, 1.7, 2.35], [7.5, 1.7, 2.35, 'j'], [7.9, 0.75, 1.9]], kero: [1.05] },
    tubo: [0.75, 1, 6.9, 7.9],
    ita: [[9.4, 1, 6.9, 99]],
    mark: [[1.8, 2.8, 'x'], [7.9, 9.3, 'o']],
  },
  // 背中でいっしょに跳ぶと、大ガマが跳ぶ。跳ぶと次の葉が出る
  gama: {
    w: 12, h: 5.6, len: 5.6,
    f: [[0, 3.6, 0.8, '#'], [5.4, 9, 0.8, 'r'], [10.6, 12, 0.8, 'b']],
    flip: [[0, 1], [2.1, 0]],
    a: [[0, 2.5, 2.4], [1.1, 2.5, 2.4, 'j'], [1.7, 2.5, 2.4], [1.9, 2.5, 2.4, 'j'], [3.1, 7.9, 2.4]],
    b: [[0, 1.3, 2.4], [1.1, 1.3, 2.4, 'j'], [1.7, 1.3, 2.4], [1.9, 1.3, 2.4, 'j'], [3.1, 6.7, 2.4]],
    kaeru: { size: 3.2, k: [[0, 1.8, 0.8], [1.9, 1.8, 0.8, 'j'], [3.1, 7.2, 0.8]] },
    mark: [[3.3, 5.3, 'o']],
    cue: [1.1],
  },
  // 大餅は、かわりばんこに
  petta: {
    w: 11, h: 5.4, len: 6.8,
    f: [[0, 2.4, 1.6, 'r'], [8.6, 11, 1.6, 'r'], [3.4, 7.6, 1.1, 'm']],
    flip: [[0, 0]],
    rise: [[0, 1.1], [3.9, 1.5], [4.7, 1.5], [6.2, 3.6]],
    a: [[0, 1.4, 1.6], [0.3, 1.4, 1.6, 'j'], [0.9, 4.6, 1.1, 'j'], [1.5, 1.4, 1.6], [2.5, 1.4, 1.6, 'j'], [3.1, 4.6, 1.1, 'j'], [3.7, 1.4, 1.6], [4.1, 1.4, 1.6, 'j'], [4.7, 4.7, 1.5, 'e'], [6.2, 4.7, 3.6]],
    b: [[0, 9.6, 1.6], [1.4, 9.6, 1.6, 'j'], [2, 6.4, 1.1, 'j'], [2.6, 9.6, 1.6], [3.0, 9.6, 1.6], [4.1, 9.6, 1.6, 'j'], [4.7, 6.3, 1.5, 'e'], [6.2, 6.3, 3.6]],
    mark: [[5.2, 6.7, 'o']],
  },
  // 消えても、こらえていれば残れる
  brace: {
    w: 9, h: 4.6, len: 6,
    f: [[0, 2, 1, '#'], [3, 5, 1, 'r'], [6, 9, 1, '#']],
    flip: [[0, 0], [1.45, 1], [2.75, 0]],
    a: [[0, 4, 1], [1, 4, 1, 'b'], [3.2, 4, 1]],
    b: [[0, 1.2, 1], [1.2, 1.2, 1, 'j'], [1.8, 1.2, 1], [2.5, 1.2, 1, 'j'], [3.1, 1.2, 1]],
    mark: [[3.2, 5.7, 'o']],
  },
  // そろって着地すると、カーン
  duo: {
    w: 9, h: 5, len: 6.4,
    f: [[0, 2.4, 0.8, '#'], [3.6, 8, 0.8, 'd']],
    a: [[0, 1.8, 0.8], [0.6, 1.8, 0.8, 'j'], [1.2, 6.6, 0.8], [2.5, 6.6, 0.8, 'j'], [2.9, 6.6, 0.8, 'p'], [3, 1.8, 0.8], [3.8, 1.8, 0.8, 'j'], [4.5, 6.6, 0.8, 'l'], [5.1, 6.6, 7, 'l'], [6.3, 6.6, 7]],
    b: [[0, 0.7, 0.8], [1.8, 0.7, 0.8, 'j'], [2.5, 4.9, 0.8, 'j'], [2.9, 4.9, 0.8, 'p'], [3, 0.7, 0.8], [3.8, 0.7, 0.8, 'j'], [4.5, 4.9, 0.8, 'l'], [5.1, 4.9, 7, 'l'], [6.3, 4.9, 7]],
    mark: [[2.4, 2.95, 'x'], [4.7, 6.2, 'o']],
    cue: [3.8, 4.5],
  },
};
interface At { x: number; y: number; m: string; u: number; on: boolean; gone: number }
function keyAt(ks: Key[], t: number): At {
  let i = 0;
  while (i + 1 < ks.length && ks[i + 1][0] <= t) i++;
  const [t0, x0, y0, m = ''] = ks[i];
  const n = ks[i + 1];
  if (m === 'p') return { x: x0, y: y0, m, u: 0, on: true, gone: t - t0 };
  if (!n) return { x: x0, y: y0, m, u: t - t0, on: true, gone: -1 };
  const u = clamp((t - t0) / (n[0] - t0), 0, 1);
  if (m === 'w') return { x: lerp(x0, n[1], u), y: y0, m, u, on: true, gone: -1 };
  if (m === 'j') return { x: lerp(x0, n[1], u), y: lerp(y0, n[2], u) + 4 * 1.25 * u * (1 - u), m, u, on: false, gone: -1 };
  if (m === 'e') return { x: x0, y: lerp(y0, n[2], u), m, u, on: true, gone: -1 };
  if (m === 'l') return { x: lerp(x0, n[1], u), y: lerp(y0, n[2], 1 - (1 - u) * (1 - u)), m, u, on: false, gone: -1 };
  if (m === 'f') return { x: lerp(x0, n[1], u), y: lerp(y0, n[2], u * u), m, u, on: false, gone: -1 };
  return { x: x0, y: y0, m, u: t - t0, on: true, gone: -1 };
}

const puff = () => spr('jo-puff', -16, -16, 16, 16, () => {
  for (const [x, y, r] of [[-7, 3, 7], [7, 2, 7], [0, -5, 8.4], [0, 5, 6]]) lump(circle(x, y, r), '#fff7ea', '#dcc6bb', '#ffffff', 1.6, 0.8);
}, { edge: 2 });
const okMark = () => spr('jo-ok', -24, -24, 24, 24, (c) => {
  // 花丸
  const p = new Path2D();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU;
    const r = 16.6 + 2.8 * abs(sin(a * 4));
    if (i) p.lineTo(cos(a) * r, sin(a) * r);
    else p.moveTo(cos(a) * r, sin(a) * r);
  }
  if (pen.edge > 0) return face(p, PAL.red, '');
  c.fillStyle = 'rgba(255,250,240,.94)';
  c.fill(p);
  c.strokeStyle = PAL.red;
  c.lineWidth = 3.2;
  c.stroke(p);
  c.beginPath();
  c.arc(0, 0, 8.6, 0, TAU);
  c.stroke();
}, { edge: 3, shadow: 0.25 });
const ngMark = () => spr('jo-ng', -24, -24, 24, 24, () => {
  for (const r of [1, -1]) wire([-13, -13 * r, 13, 13 * r], PAL.ink, 7, true);
  for (const r of [1, -1]) wire([-13, -13 * r, 13, 13 * r], '#4d3b78', 6);
}, { edge: 3, shadow: 0.25 });

/** 丸(1)・ばつ(0)の札を、ぽんと押す。q=出てからの秒 */
export function stampMark(c: C2D, ok: boolean, x: number, y: number, q: number, s: number): void {
  if (q < 0) return;
  const k = q < 0.16 ? lerp(2.1, 1, smooth(q / 0.16)) : 1;
  putAt(c, ok ? okMark() : ngMark(), x, y, ok ? -0.12 : 0.08, s * k);
}

/** 朱の床の紋(日輪)。床の柄と同じ形 */
export function sun(x: number, y: number, r: number): void {
  inner(circle(x, y, r * 0.62), PAL.paperL);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    wire([x + cos(a) * r * 0.78, y + sin(a) * r * 0.78, x + cos(a) * r * 1.08, y + sin(a) * r * 1.08], PAL.paperL, r * 0.2);
  }
}
const flipTile = (blue: boolean, on: boolean, w: number, u: number) => spr(`jo-ft/${blue ? 1 : 0}/${on ? 1 : 0}/${w.toFixed(1)}/${u.toFixed(1)}`, -3, -3, w * u + 3, u * 0.62 + 3, (c) => {
  const col = blue ? PAL.zure : PAL.michi;
  const p = rr(0, 0, w * u, u * 0.6, 3);
  if (on) {
    face(p, col, blue ? PAL.zureD : PAL.michiD, blue ? PAL.zureL : PAL.michiL, 2, 1);
    const cx = (w * u) / 2;
    if (blue) {
      inner(circle(cx, u * 0.3, u * 0.2), PAL.paperL);
      inner(circle(cx + u * 0.1, u * 0.26, u * 0.17), col);
    } else sun(cx, u * 0.3, u * 0.22);
  } else {
    c.setLineDash([4, 4]);
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.stroke(p);
  }
});
function scene(c: C2D, sc: Scene, kind: string, t: number, u: number, world: boolean): void {
  // 原点=左下、u=1マスの px
  let col: 0 | 1 = 0;
  let next = 99;
  for (const [at, v] of sc.flip ?? []) {
    if (at <= t) col = v;
    else {
      next = at - t;
      break;
    }
  }
  if (!world)
    for (let i = 0; i < sc.f.length; i++) {
      const [x0, x1, y, q] = sc.f[i];
      const w = x1 - x0;
      const X = x0 * u;
      const Y = -y * u;
      if (q === 'r' || q === 'b') {
        const on = (q === 'b' ? 1 : 0) === col;
        const sh = on && next < 0.25 && (q === 'b') === (col === 1) ? sin(t * 90) * 1.6 : 0;
        put(c, flipTile(q === 'b', on, w, u), X + sh, Y);
      } else if (q === 'R' || q === 'B') {
        // 縦の障子
        const on = (q === 'B' ? 1 : 0) === col;
        c.save();
        c.translate(X + w * u, Y);
        c.rotate(Math.PI / 2);
        put(c, flipTile(q === 'B', on, y - 1, u), 0, 0);
        c.restore();
      } else if (q === 'm') {
        // 大餅。踏まれるとへこむ
        const v = along(sc.rise ?? [], t, y);
        const p = rr(X, -v * u, w * u, v * u, u * 0.45);
        c.fillStyle = '#fffaf0';
        c.fill(p);
        c.fillStyle = PAL.ink;
        for (const a of [-0.55, 0.55]) {
          c.beginPath();
          c.arc(X + (w / 2 + a) * u, -v * u * 0.6, 1.9, 0, TAU);
          c.fill();
        }
        c.fillStyle = '#f3a6a0';
        for (const a of [-1.1, 1.1]) {
          c.beginPath();
          c.ellipse(X + (w / 2 + a) * u, -v * u * 0.45, 3.6, 2, 0, 0, TAU);
          c.fill();
        }
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.stroke(p);
      } else if (q === '^') {
        c.fillStyle = ON.b;
        c.beginPath();
        c.moveTo(X, 0);
        for (let j = 0; j < w * 2.5; j++) {
          c.lineTo(X + (j + 0.5) * (u / 2.5), Y - u * 0.32);
          c.lineTo(X + (j + 1) * (u / 2.5), Y + u * 0.1);
        }
        c.lineTo(x1 * u, 0);
        c.fill();
        c.strokeStyle = ON.r;
        c.lineWidth = 1.4;
        c.stroke();
      } else {
        const dr = q === 'c' ? sc.drop?.find((a) => a[0] === i) : undefined;
        const fall = dr ? t - dr[1] : -1;
        if (fall > 0.9) continue;
        const dy = (fall > 0 ? fall * fall * u * 6 : 0) + (q === 'P' ? (y - along(sc.lift ?? [], t, y)) * u : 0);
        const p = rr(X, Y + dy, w * u, q === 'd' ? u * 0.3 : q === 'o' ? u * 0.45 : q === 'c' || q === 'P' ? u * 0.5 : Math.max(u * 0.5, y * u + 4), 3);
        c.fillStyle = q === 'd' ? '#c98f55' : q === 'P' ? '#8d5a3a' : q === 'o' ? PAL.red : q === 'c' ? '#c9a06a' : '#b88d5a';
        c.fill(p);
        c.fillStyle = q === 'o' ? '#fff3d8' : q === 'd' || q === 'P' ? PAL.gold : 'rgba(255,240,200,.75)';
        c.fillRect(X + 1.5, Y + dy + 1, w * u - 3, u * 0.13);
      }
    }
  // 扉・踏む板・壺・矢
  const tint = sigTint(1);
  if (sc.door) {
    const [x, y, h, on, off] = sc.door;
    const o = clamp((t - on) / 0.25, 0, 1) * (off === undefined ? 1 : 1 - clamp((t - off) / 0.25, 0, 1));
    const H = h * u * (1 - o * 0.88);
    const p = rr(x * u, -(y + h) * u, u * 0.62, H, 2);
    c.fillStyle = tint.c;
    c.fill(p);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 1.6;
    c.stroke(p);
  }
  for (const [x, y, on, off] of sc.ita ?? []) {
    const d = t >= on && t < off ? 0.08 : 0.24;
    c.fillStyle = d < 0.1 ? tint.l : tint.c;
    c.fillRect(x * u, -(y + d) * u, u * 1.1, d * u);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 1.2;
    c.strokeRect(x * u, -(y + d) * u, u * 1.1, d * u);
  }
  if (sc.tubo) {
    const [x, y, on, inn] = sc.tubo;
    c.save();
    c.translate(x * u, -y * u);
    const r = u * 0.62;
    const p = new Path2D(`M${-r * 0.7},${-r * 1.7} C${-r * 1.35},${-r * 1.3} ${-r * 1.2},${-r * 0.2} ${-r * 0.7},0 L${r * 0.7},0 C${r * 1.2},${-r * 0.2} ${r * 1.35},${-r * 1.3} ${r * 0.7},${-r * 1.7} Z`);
    c.fillStyle = '#8a5648';
    c.fill(p);
    c.strokeStyle = PAL.ink;
    c.lineWidth = 1.6;
    c.stroke(p);
    c.fillStyle = tint.c;
    c.beginPath();
    c.arc(0, -r * 0.8, r * 0.38, 0, TAU);
    c.fill();
    if (t < on || t >= inn + 0.15) {
      c.fillStyle = '#4b2f2a';
      c.fillRect(-r * 0.95, -r * 1.95, r * 1.9, r * 0.32);
    }
    c.restore();
  }
  for (const [y, at, v] of sc.ya ?? []) {
    const d = t - at;
    const X = (sc.w - 0.2 - d * v) * u;
    if (d < -0.5 || X < -u) continue;
    if (d < 0) {
      // 出る前の合図
      c.fillStyle = fade(ON.r, 0.4 + 0.4 * sin(t * 30));
      c.beginPath();
      c.arc((sc.w - 0.3) * u, -y * u, u * 0.3, 0, TAU);
      c.fill();
      continue;
    }
    c.strokeStyle = ON.r;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(X, -y * u);
    c.lineTo(X + u * 1.1, -y * u);
    c.stroke();
    c.fillStyle = PAL.ink;
    c.fill(poly(X - u * 0.4, -y * u, X, -y * u - u * 0.2, X, -y * u + u * 0.2));
  }
  // 合図の線
  for (const q of sc.cue ?? []) {
    const d = t - q;
    if (d < -0.05 || d > 0.28) continue;
    c.strokeStyle = PAL.red;
    c.lineWidth = 2;
    for (const ks of [sc.a, sc.b]) {
      const p = keyAt(ks, q - 0.001);
      for (const a of [-2.3, -1.57, -0.84]) {
        const r0 = u * (1.25 + d * 2);
        c.beginPath();
        c.moveTo(p.x * u + cos(a) * r0, -p.y * u - u * 0.5 + sin(a) * r0);
        c.lineTo(p.x * u + cos(a) * (r0 + u * 0.35), -p.y * u - u * 0.5 + sin(a) * (r0 + u * 0.35));
        c.stroke();
      }
    }
  }
  const s = (u / T) * (world ? 1 : 1.3);
  const pa = keyAt(sc.a, t);
  const pb = keyAt(sc.b, t);
  const bad = sc.mark.some((m) => m[2] === 'x' && t >= m[0] - 0.1 && t < m[1]);
  const good = sc.mark.some((m) => m[2] === 'o' && t >= m[0] && t < m[1]);
  for (const [who, p, o] of [[1, pb, pa], [0, pa, pb]] as [0 | 1, At, At][]) {
    const X = p.x * u;
    const Y = -p.y * u;
    if (p.gone >= 0) {
      if (p.gone < 0.4 && bad) putAt(c, puff(), X, Y - 14 * s, p.gone, s * (0.6 + p.gone * 2.4));
      // 道連れの糸
      if (o.gone < 0 && bad && p.gone < DEAD_B) {
        const v = clamp(p.gone / DEAD_B, 0, 1);
        c.strokeStyle = PAL.red;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(X, Y - 10 * s);
        c.quadraticCurveTo((X + o.x * u) / 2, Math.min(Y, -o.y * u) - 40 * s, lerp(X, o.x * u, v), lerp(Y, -o.y * u - 16 * s, v));
        c.stroke();
      }
      continue;
    }
    const jump = p.m === 'j' || p.m === 'l';
    const bob = p.m === 'w' ? abs(sin(p.u * 22)) * 3 * s : good && p.on ? abs(sin(t * 9 + who)) * 4 * s : 0;
    puppet(c, kind, who, X, Y - bob, s, {
      mood: bad && (p.m === 'f' || p.u < 9) && (p.m === 'f' || o.m === 'f' || o.gone >= 0) ? 'x' : good ? 'h' : 'n',
      sy: jump ? 1.08 : p.m === 'b' ? 0.86 : 1 + sin(t * 4 + who * 2) * 0.02,
      sx: jump ? 0.94 : p.m === 'b' ? 1.1 : 1,
      rot: p.m === 'f' ? sin(t * 30) * 0.3 : p.m === 'w' ? sin(p.u * 22) * 0.08 : 0,
      arms: sc.mochi === who ? 1 : p.m === 'c' ? (p.u < 0.12 ? 2 : 1) : p.m === 'k' || p.m === 'f' || jump ? 1 : 0,
    });
    if (sc.mochi === who) {
      const q = circle(X, Y - bob - 33 * s, 11 * s, 8 * s);
      c.fillStyle = '#fff7e8';
      c.fill(q);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.stroke(q);
    }
    if (p.m === 'c' && p.u < 0.3) {
      c.strokeStyle = PAL.red;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(X, Y - 16 * s, (10 + p.u * 60) * s, 0, TAU);
      c.stroke();
    }
  }
  if (sc.kaeru && !(sc.tubo && t >= sc.tubo[3])) {
    const { size, k, kero } = sc.kaeru;
    const p = keyAt(k, t);
    const fuku = (kero ?? []).some((q) => t > q - 0.7 && t < q) ? 0.18 : 0;
    const X = p.x * u;
    const Y = -p.y * u;
    const w = (size * u) / 2;
    const jump = p.m === 'j';
    c.save();
    c.translate(X, Y);
    c.scale(1 + fuku, jump ? 1.08 : 1 + fuku * 0.6);
    c.lineWidth = 1.6;
    c.strokeStyle = PAL.ink;
    const h = size > 2 ? 1.6 * u : w * 1.35;
    const body = new Path2D(`M${-w},0 C${-w * 1.1},${-h * 0.7} ${-w * 0.8},${-h} 0,${-h} C${w * 0.8},${-h} ${w * 1.1},${-h * 0.7} ${w},0 Z`);
    c.fillStyle = size > 2 ? '#8b9044' : '#6fae4a';
    c.fill(body);
    c.stroke(body);
    c.fillStyle = size > 2 ? '#efe9bd' : '#e9f3c4';
    c.fill(new Path2D(`M${-w * 0.6},0 C${-w * 0.6},${-h * 0.5} ${w * 0.6},${-h * 0.5} ${w * 0.6},0 Z`));
    for (const a of size > 2 ? [0.55, 0.95] : [-0.5, 0.5]) {
      const r = size > 2 ? w * 0.16 : w * 0.3;
      const ey = size > 2 ? -h * 0.72 : -h * 0.98;
      c.fillStyle = '#fff7e8';
      c.beginPath();
      c.arc(a * w, ey, r, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(a * w, ey, r * 0.45, 0, TAU);
      c.fill();
    }
    c.restore();
    for (const q of kero ?? []) if (t >= q && t < q + 0.35) {
      c.strokeStyle = PAL.red;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(X, Y - w * 0.8, w + (t - q) * u * 3, 0, TAU);
      c.stroke();
    }
  }
  if (sc.ball) {
    const p = keyAt(sc.ball, t);
    putAt(c, tai(false), p.x * u, -p.y * u - 7 * s, p.m === 'j' ? -p.u * TAU : 0, 0.72 * s);
  }
}
const frame = (w: number, h: number, usagi: boolean) => spr(`jo-frame/${w}/${h}/${usagi ? 1 : 0}`, -12, -22, w + 12, h + 12, (c) => {
  // 紙芝居の舞台。上に小さな屋根
  face(poly(-10, -4, w / 2, -19, w + 10, -4, w + 6, 3, -6, 3), '#6d4634', '#45261f', '#9a6a4b', 2.4, 1.2);
  slab(-6, -2, w + 12, h + 10, 6, '#a96d3f', '#6f4029', '#d79c62', 3, 1.4);
  if (pen.edge > 0) return;
  c.save();
  c.clip(rr(2, 5, w - 4, h - 5, 4));
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, usagi ? '#d9ecf0' : '#e3efe4');
  g.addColorStop(1, '#fff6df');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.7)';
  for (const [x, y, r] of [[w * 0.2, h * 0.24, 9], [w * 0.27, h * 0.27, 7], [w * 0.7, h * 0.18, 8], [w * 0.77, h * 0.2, 10]]) {
    c.beginPath();
    c.ellipse(x, y, r * 1.6, r * 0.6, 0, 0, TAU);
    c.fill();
  }
  c.restore();
  for (const x of [4, w - 4]) for (const y of [8, h + 2]) stud(x, y, 2.4);
}, { edge: 3, shadow: 0.3 });

registerEntLook('demo', (c, e, d, _k, layer) => {
  if (layer !== (d.world ? 'mid' : 'back') && !(layer === 'mid' && !d.world)) return;
  const sc = SCENES[d.scene] ?? SCENES.heads;
  const kind = d.kind ?? 'kokeshi';
  const t = (e.tm / 60) % sc.len;
  if (d.world) {
    c.save();
    c.translate(e.x, e.y + e.h);
    scene(c, sc, kind, t, T, true);
    c.restore();
    return;
  }
  // 岩肌に掛けても見えるように、地形の手前に描く
  if (layer !== 'mid') return;
  put(c, frame(e.w, e.h, kind === 'usagi'), e.x, e.y);
  c.save();
  c.translate(e.x + 2, e.y + e.h);
  c.beginPath();
  c.rect(0, 5 - e.h, e.w - 4, e.h - 5);
  c.clip();
  const u = Math.min((e.w - 4) / sc.w, (e.h - 6) / sc.h);
  c.translate((e.w - 4 - sc.w * u) / 2, -1);
  scene(c, sc, kind, t, u, false);
  c.restore();
  for (const [a, b, m] of sc.mark) if (t >= a && t < b) stampMark(c, m === 'o', e.x + e.w - 20, e.y + 24, t - a, 0.92);
});

// ======== 太鼓 ========
registerEntLook('taiko', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const i = sigIndex(d.ch ?? '');
  const t = sigTint(d.ch ?? '');
  const w = e.w;
  const max = d.time ?? 30;
  const q = e.tm / max;
  const on = q > 0;
  const hit = on ? clamp((e.tm - max + 7) / 7, 0, 1) : 0;
  if (on) glowAt(c, t.l, e.x + w / 2, e.y + 4, 30 + w * 0.6 * q, 0.75 * q + 0.15);
  // 胴。皮は上を向いている
  const body = spr(`jo-taiko/${i}/${w}`, -8, -4, w + 8, 22, () => {
    slab(-2, 3, w + 4, 15, 6, '#a8452f', '#6d2430', '#dc7650', 2.6, 1.2);
    if (pen.edge === 0) {
      inner(rr(-2, 8.6, w + 4, 2.6, 0), PAL.gold);
      for (let x = 4; x < w; x += 8) inner(circle(x, 6.4, 1.3), PAL.goldL);
      for (const q0 of [0.18, 0.82]) inner(circle(w * q0, 13.6, 2.6), t.c);
    }
    slab(-4, -1, w + 8, 6, 3, '#fff3d8', '#d8b98a', '#ffffff', 1.6, 0.8);
  }, { edge: 3, shadow: 0.2 });
  const m = c.getTransform();
  c.translate(e.x + w / 2, e.y + e.h);
  c.scale(1 + hit * 0.08, 1 - hit * 0.3);
  put(c, body, -w / 2, -e.h);
  // 巴の紋。光っている間は、残り時間の弧
  c.setTransform(m);
  c.strokeStyle = on ? t.l : fade(t.c, 0.7);
  c.lineWidth = on ? 4 : 2.4;
  c.lineCap = 'round';
  c.beginPath();
  const cx = e.x + w / 2;
  const hw = (w / 2 + 2) * (on ? q : 1);
  c.moveTo(cx - hw, e.y + 1 + hit * 5);
  c.lineTo(cx + hw, e.y + 1 + hit * 5);
  c.stroke();
  // 「ここに跳び乗る」の矢じるし(まだ鳴らしていない間)
  if (!on && e.n === 0) {
    const y = e.y - 26 + abs(sin(k.time * 3.4)) * -9;
    c.fillStyle = PAL.paperL;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(cx - 9, y);
    c.lineTo(cx + 9, y);
    c.lineTo(cx, y + 11);
    c.closePath();
    c.stroke();
    c.fill();
  }
});

// ======== 落とし穴 ========
const face3 = (n: number, over: boolean) => spr(`jo-teiin/${n}/${over ? 1 : 0}`, -52, -24, 52, 20, (c) => {
  plank(-46, -18, 92, 34, { base: over ? '#c0392f' : '#b98a55', dark: over ? '#7c1f2a' : '#7a5434', light: over ? '#f07a5c' : '#e6bf86', r: 5, seed: 3 });
  if (pen.edge > 0) return;
  if (over) inkText(c, '定員オーバー', 0, -1, 14, PAL.paperL);
  else {
    inner(rr(-41, -13, 82, 24, 3), '#fff3d8');
    inkText(c, '定員', -17, 0, 17, PAL.ink);
    c.fillStyle = n > 0 ? PAL.gold : PAL.red;
    c.beginPath();
    c.arc(9, -6, 5, 0, TAU);
    c.fill();
    c.fill(rr(2, -1, 14, 10, 4));
    inkText(c, '×1', 28, 0, 16, n > 0 ? '#a96a10' : PAL.redD);
  }
}, { edge: 3, shadow: 0.25, text: true });
registerEntLook('ana', (c, e, d, k, layer) => {
  const deep = T * (d.deep ?? 5);
  if (layer === 'back') {
    // 穴の奥
    const g = c.createLinearGradient(0, e.by, 0, e.by + deep + T);
    g.addColorStop(0, '#9c7a62');
    g.addColorStop(1, '#6b4a4a');
    c.fillStyle = g;
    c.fillRect(e.x, e.by, e.w, deep + T);
    return;
  }
  if (layer !== 'mid') return;
  put(c, spr(`jo-ana/${e.w}`, -2, -3, e.w + 2, T + 4, (q) => {
    plank(0, 0, e.w, T - 6, { seed: 7 });
    if (pen.edge > 0) return;
    q.save();
    q.clip(rr(0, 0, e.w, 6, 2));
    for (let x = -10; x < e.w + 10; x += 14) inner(poly(x, 0, x + 7, 0, x + 1, 6, x - 6, 6), PAL.gold);
    q.restore();
    for (const x of [8, e.w - 8]) stud(x, 14, 3);
  }, { edge: 2 }), e.x, e.y);
  // 底は大きな踏み板。扉と同じ紋が、乗ると点く
  if (e.up < 2) drawPlate(c, d.ch, e.x + e.w / 2, e.y + 14, e.n > 0 && e.up === 0, { r: 10 });
  // 穴の上の札
  const over = e.up === 0 && e.tm > 0;
  const cx = e.x + e.w / 2;
  const y = e.by - T * 3.4 + sin(k.time * 1.6) * 2;
  if (e.up < 2) {
    c.strokeStyle = PAL.strawD;
    c.lineWidth = 2;
    putAt(c, face3(e.n, over), cx + (over ? sin(k.time * 60) * 3 : 0), y, over ? sin(k.time * 40) * 0.06 : 0, over ? 1.25 : 1);
  }
});

// ======== 綱引きの注連縄 ========
const tasselSpr = () => spr('jo-tassel', -16, -8, 16, 42, () => {
  tassel(0, 6, 20, 32, 2);
  slab(-8, -5, 16, 13, 4, PAL.red, PAL.redD, PAL.redL, 2, 1);
}, { edge: 3, shadow: 0.2 });
registerEntLook('tug', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const cx = e.x + e.w / 2;
  const top = e.y - T * 0.6;
  const need = d.need ?? 90;
  const q = clamp(e.n / need, 0, 1);
  // 2本の柱(縄を通す輪)
  for (const j of [0, 1]) {
    const px = cx + (j ? 1 : -1) * (e.w / 2 - 26);
    const ph = e.y + e.h - top + 4;
    put(c, spr(`jo-tugpost/${ph | 0}`, -14, -8, 14, ph + 4, () => {
      slab(-5, 0, 10, ph, 3, '#c8502f', '#86302a', '#ee8157', 2.4, 1.2);
      slab(-9, -5, 18, 9, 3, PAL.nori, PAL.noriX, PAL.noriL, 1.6, 0.8);
    }, { edge: 2.4 }), px, top - 4);
  }
  const jit = !e.cut && q > 0 ? sin(k.time * 80) * (0.6 + q * 2.6) : 0;
  const o = { base: '#d9b063', dark: '#a87b3a', light: '#f8dd9c', twist: 9 };
  cut(c, () => {
    for (const j of [0, 1]) {
      const g = j ? 1 : -1;
      const [tx, ty] = tasselAt(e, j);
      const px = cx + g * (e.w / 2 - 26);
      if (e.cut) {
        // 切れた端は、くるりと垂れて落ちる
        const f = Math.min(1, e.tm / 34);
        const y1 = lerp(top + 26, e.y + e.h - 3, f * f);
        rope(sagPts(px + g * 8, y1, px - g * 44, y1 + sin(e.tm * 0.3) * 4 * (1 - f), 8 * (1 - f)), 12, o);
        continue;
      }
      // 房から輪、輪から真ん中へ。真ん中は太い
      rope([[tx, ty - 4], [px, top + 6 + jit]], 8, o);
      rope(sagPts(px, top + 6 + jit, cx, top + 30 - q * 16 + jit, 6 * (1 - q)), (u) => 9 + u * (13 - q * 6), o);
    }
  });
  if (e.cut) return;
  // 真ん中のほつれ。引くほど細り、わらが飛び出す
  if (q > 0.05) {
    c.strokeStyle = PAL.strawL;
    c.lineWidth = 1.6;
    for (let i = 0; i < 4 + q * 14; i++) {
      const a = i * 2.4 + 0.3;
      const r = 9 + q * 14;
      c.beginPath();
      c.moveTo(cx + cos(a) * 4, top + 30 - q * 16);
      c.lineTo(cx + cos(a) * r, top + 30 - q * 16 + sin(a) * r);
      c.stroke();
    }
  }
  for (const u of [-0.5, 0.5]) {
    c.save();
    c.translate(cx + u * (e.w - 60), top + 22 - q * 12 + jit);
    c.rotate(sin(k.time * 2 + u * 4) * 0.12);
    put(c, spr('jo-shide', -14, -4, 14, 44, () => {
      const s = pen.c;
      s.save();
      s.scale(1.25, 1.25);
      shide();
      s.restore();
    }, { edge: 0 }), 0, 0);
    c.restore();
  }
  for (const j of [0, 1]) {
    const [tx, ty] = tasselAt(e, j);
    const free = e.own[j] < 0;
    if (free) glowAt(c, PAL.goldL, tx, ty + 8, 30 + sin(k.time * 4) * 4, 0.55);
    putAt(c, tasselSpr(), tx + jit * 0.5, ty - 6, free ? sin(k.time * 2.4 + j * 2) * 0.12 : (j ? -1 : 1) * 0.5, 1);
    if (free) {
      // つかむキーの札
      keycap(c, keyOf('B'), tx, ty - 34 + sin(k.time * 4) * 3, { size: 23, align: 'center' });
    }
  }
});

// ======== 巨大なムスビさま ========
registerEntLook('peek', (c, e, d, k, layer) => {
  if (layer !== 'back' || !e.tm) return;
  const size = d.size ?? 150;
  const t = e.tm;
  const up = T * (d.up ?? 5);
  const u = smooth(t / 80);
  const x = e.x + 16;
  const y = e.y + 32 + size * 0.98 - u * up;
  drawMusubi(c, { x, y, size, t: k.time, mood: t < 90 ? 'sleep' : t < 130 ? 'normal' : 'shock', look: [clamp((k.at[0].x + k.at[1].x) / 2 - x, -200, 200) / 200, 0.7], talk: t > 110 && t < 170 ? 1 : 0, tilt: sin(t * 0.03) * 0.05 });
});
const yane = (v: number) => spr(`jo-yashiro${v}`, -124, -150, 124, 4, () => {
  // 拝殿。反った大屋根と、朱の柱
  const red = ['#c8502f', '#86302a', '#ee8157'] as const;
  for (const x of [-78, -46, 46, 78]) slab(x - 5, -62, 10, 62, 2, ...red, 2.2, 1.1);
  slab(-92, -10, 184, 10, 2, '#b98a55', '#7a5434', '#e6bf86', 2, 1);
  slab(-84, -58, 168, 8, 2, ...red, 2, 1);
  if (v === 0) {
    slab(-38, -52, 76, 43, 2, '#efe0c2', '#bfa47c', '#fffaf0', 2, 1);
    if (pen.edge === 0) for (let x = -34; x <= 34; x += 8.5) for (const y of [-47, -36, -25]) inner(rr(x - 2.6, y, 5.2, 8, 0.6), '#fff8e6');
    if (pen.edge === 0) for (let x = -38; x <= 38; x += 19) inner(rr(x - 1, -52, 2, 43, 0), '#8a5a3b');
  }
  const p = new Path2D('M-120,-66 C-96,-70 -84,-88 -74,-110 L74,-110 C84,-88 96,-70 120,-66 L112,-56 C70,-62 -70,-62 -112,-56 Z');
  face(p, '#4f6670', '#2d3f4c', '#7f98a0', 4, 1.6);
  if (pen.edge === 0) for (let i = -9; i <= 9; i++) wire([i * 7.6, -109, i * 11.6, -60], 'rgba(24,34,46,.35)', 2);
  slab(-82, -119, 164, 11, 4, '#3b4e59', '#22313d', '#6c8590', 2.4, 1.2);
  for (const x of [-66, 66]) {
    wire([x, -114, x - 14, -140], '#e8b445', 5, true);
    wire([x, -114, x + 14, -140], '#e8b445', 5, true);
  }
  for (const x of [-34, 0, 34]) slab(x - 5, -127, 10, 9, 3, '#e8b445', '#a87622', '#ffe69a', 1.6, 0.8);
}, { edge: 4, shadow: 0.2, tone: 'rgba(230,225,205,.1)' });
registerEntLook('yashiro', (c, e, d, _k, layer) => {
  if (layer !== 'back') return;
  putAt(c, yane(d.v ?? 0), e.x + 16, e.y + 32, 0, d.size ?? 1);
});

// ======== お地蔵さん・賽銭箱・大おむすび・お供え ========
registerEntLook('jizo', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const moving = e.pushedF !== undefined && k.s.f - e.pushedF < 6;
  const fall = !e.on && Math.abs(e.vy) > 1;
  const s = spr(`jo-jizo/${moving || fall ? 1 : 0}`, -20, -36, 20, 4, () => {
    const st = ['#a9a5b2', '#6f6a7e', '#d9d6df'] as const;
    slab(-15, -7, 30, 7, 2, ...st, 2, 1);
    face(rr(-12.4, -21, 24.8, 16, 6), st[0], st[1], st[2], 2.2, 1.1);
    face(poly(-12, -18, 12, -18, 9, -8, 0, -5, -9, -8), PAL.red, PAL.redD, PAL.redL, 2, 1);
    lump(circle(0, -22, 11.6, 9.4), st[0], st[1], st[2], 2.4, 1.2);
    if (pen.edge > 0) return;
    if (moving || fall) {
      for (const q of [-1, 1]) inner(circle(q * 4.2, -22, 2.4), PAL.white);
      for (const q of [-1, 1]) inner(circle(q * 4.2 + 0.4, -22, 1.1), PAL.ink);
      inner(circle(0, -16.4, 2.2, 1.7), PAL.ink);
    } else {
      for (const q of [-1, 1]) wire([q * 4.2 - 2.2, -22.4, q * 4.2, -21, q * 4.2 + 2.2, -22.4], PAL.ink, 1.3);
      wire([-1.6, -17.6, 0, -16.9, 1.6, -17.6], PAL.ink, 1.2);
    }
  }, { edge: 3, shadow: 0.22 });
  putAt(c, s, e.x + e.w / 2, e.y + e.h, moving ? sin(k.time * 34) * 0.05 : 0, e.w / 30, e.h / 31);
});
registerEntLook('sai', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const { w, h } = e;
  const moving = e.pushedF !== undefined && k.s.f - e.pushedF < 6;
  put(c, spr(`jo-sai/${w}/${h}`, -5, -5, w + 5, h + 6, (q) => {
    slab(0, 0, w, h, 3, '#8d5a3a', '#54302a', '#c08a58', 2.8, 1.4);
    if (pen.edge > 0) return;
    // 上の桟
    inner(rr(3, 4, w - 6, 9, 2), '#2f1c22');
    for (let x = 6; x < w - 4; x += 5) inner(rr(x, 3.4, 2.2, 10, 1), '#d9a35e');
    inner(rr(0, 16, w, 3, 0), PAL.gold);
    inner(rr(0, h - 9, w, 3, 0), PAL.gold);
    const m = Math.min(1, (h - 32) / 30);
    if (h > 40) {
      inkText(q, '賽', w / 2, 20 + 10 * m, 14, PAL.goldL);
      inkText(q, '銭', w / 2, 36 + 10 * m, 14, PAL.goldL);
    } else inkText(q, '賽', w / 2, h / 2 + 5, 11, PAL.goldL);
  }, { edge: 3, shadow: 0.22, text: true }), e.x + (moving ? sin(k.time * 50) * 0.8 : 0), e.y);
});
registerEntLook('korori', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const r = e.r;
  const x = e.x + r;
  const y = e.y + r;
  // 転がるむすび。怨の色のふちで、触ると危ないと分かる
  const g = spr(`jo-korori/${r | 0}`, -r - 8, -r - 8, r + 8, r + 8, (q) => {
    const p = new Path2D();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU - Math.PI / 2;
      const rad = r * (0.95 + 0.07 * cos(a * 3 + Math.PI * 1.5));
      if (i) p.lineTo(cos(a) * rad, sin(a) * rad);
      else p.moveTo(cos(a) * rad, sin(a) * rad);
    }
    face(p, PAL.rice, PAL.riceX, '#ffffff', 9, 3);
    if (pen.edge > 0) return;
    q.save();
    q.clip(p);
    for (let i = 0; i < 70; i++) {
      const a = i * 2.4;
      const b = r * 0.98 * Math.sqrt((i + 0.5) / 70);
      q.save();
      q.translate(cos(a) * b, sin(a) * b);
      q.rotate(a * 1.7);
      inner(circle(0, 0, 4.6, 2.5), i % 3 ? PAL.riceD : '#ffffff');
      q.restore();
    }
    inner(rr(-r * 0.42, r * 0.36, r * 0.84, r, 5), PAL.nori);
    q.restore();
    // 顔
    for (const s of [-1, 1]) {
      inner(circle(s * r * 0.3, -r * 0.12, r * 0.15), PAL.white);
      inner(circle(s * r * 0.26, -r * 0.1, r * 0.075), ON.x);
      wire([s * r * 0.48, -r * 0.4, s * r * 0.14, -r * 0.24], ON.x, r * 0.075);
    }
    inner(circle(0, r * 0.2, r * 0.2, r * 0.13), ON.x);
    inner(circle(0, r * 0.26, r * 0.12, r * 0.05), PAL.ume);
  }, { edge: 9, edgeCol: ON.r });
  if (!e.go) return;
  const spd = abs(e.vx);
  for (let i = 0; i < 4; i++) {
    const a = k.time * 3 + i * 1.7;
    c.fillStyle = fade(PAL.paperL, 0.5);
    c.beginPath();
    c.arc(x - Math.sign(e.vx || 1) * (r + 6 + ((a * 30) % 40)), y + r - 5, 7 - ((a * 30) % 40) * 0.13, 0, TAU);
    if (spd > 1) c.fill();
  }
  putAt(c, g, x, y, e.ang, 1);
});
/** お供えの鯛。集め物のおむすびと見間違えない形。ghost=置く場所を示す影 */
const tai = (ghost: boolean) => spr(`jo-tai/${ghost ? 1 : 0}`, -26, -20, 26, 16, (c) => {
  const body = new Path2D('M-20,1 C-17,-9 -7,-13 3,-10 C8,-8.4 11,-5 13,-2.4 L21,-10 C22,-5 21,2 22,8 L13,3 C9,8 1,11 -7,9.4 C-13,8.4 -18,5.4 -20,1 Z');
  if (ghost) {
    c.fillStyle = 'rgba(255,250,240,.75)';
    c.fill(body);
    c.setLineDash([4, 3]);
    c.strokeStyle = '#c23a5e';
    c.lineWidth = 2.2;
    c.stroke(body);
    c.setLineDash([]);
    return;
  }
  face(poly(-9, -9, -4, -16, 0, -14.6, 3, -16.4, 6, -13, 8, -7), '#d8486c', '#98274b', '#ff93a8', 1.4, 0.7);
  lump(body, '#ee6d86', '#b0385c', '#ffb9c0', 2.4, 1.2);
  if (pen.edge > 0) return;
  inner(new Path2D('M-18,3.4 C-13,8 -3,9.8 5,7 C0,6 -10,6 -18,3.4 Z'), '#ffe3da');
  wire([-9.4, -7.4, -7.4, -1.6, -9.4, 5], '#b0385c', 1.4);
  for (const [x, y] of [[-3, -5], [2, -3], [-1, 0], [5, 0]]) inner(circle(x, y, 1.1), '#8fd3f0');
  face(poly(-5, 1, 1, 4.6, -5, 6), '#d8486c', '#98274b', '#ff93a8', 1, 0.5);
  inner(circle(-13.4, -2.6, 2.9), '#fffaf0');
  inner(circle(-13.8, -2.6, 1.5), PAL.ink);
}, ghost ? { edge: 0 } : { edge: 3, shadow: 0.25 });
registerEntLook('sonae', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  if (e.bad > 0) {
    c.save();
    c.globalAlpha = 0.35 + 0.35 * sin(k.time * 30);
  }
  if (!e.held && !e.set) glowAt(c, PAL.goldL, x, y, 34 + sin(k.time * 3) * 3, 0.6);
  // 三宝(台)に載ったおむすび
  put(c, spr('jo-sanbo', -18, -2, 18, 16, () => {
    slab(-15, 0, 30, 5, 2, '#e9c48c', '#a87b48', '#fbe6bd', 1.6, 0.8);
    face(poly(-10, 5, 10, 5, 8, 13, -8, 13), '#d8ab6c', '#96683a', '#f3d49b', 1.6, 0.8);
  }, { edge: 2.6 }), x, y + 1);
  const v = Math.abs(e.vx) > 1 && !e.held ? sin(k.time * 20) * 0.5 : 0;
  putAt(c, tai(false), x, y - 9 + (e.held || e.set ? 0 : -abs(sin(k.time * 5)) * 2.5), v, e.vx > 1 ? -1 : 1, 1);
  if (e.bad > 0) c.restore();
});
registerEntLook('saidan', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const t = sigTint(d.ch ?? '');
  const cx = e.x + 16;
  if (!e.st) glowAt(c, t.l, cx, e.y - 4, 34 + sin(k.time * 3) * 4, 0.6);
  put(c, spr(`jo-saidan/${sigIndex(d.ch ?? '')}`, -28, -8, 28, 36, () => {
    slab(-24, 2, 48, 8, 2, '#c8502f', '#86302a', '#ee8157', 2, 1);
    slab(-18, 10, 36, 22, 2, '#b98a55', '#7a5434', '#e6bf86', 2, 1);
    if (pen.edge === 0) inner(rr(-18, 14, 36, 4, 0), t.c);
  }, { edge: 3, shadow: 0.2 }), cx, e.y);
  for (const q of [-1, 1]) if (e.st) flame(c, cx + q * 21, e.y + 1, 5, k.time, FIRE.warm ?? Object.values(FIRE)[0], q);
  // まだ空なら、置く物の影
  if (!e.st) {
    c.save();
    c.globalAlpha = 0.78 + 0.2 * sin(k.time * 4);
    put(c, tai(true), cx, e.y - 12);
    c.restore();
    // ここへ、の矢印
    const y = e.y - 42 + sin(k.time * 5) * 4;
    c.fillStyle = PAL.ink;
    c.fill(poly(cx - 13, y - 9, cx + 13, y - 9, cx, y + 8));
    c.fillStyle = t.c;
    c.fill(poly(cx - 8.6, y - 6.4, cx + 8.6, y - 6.4, cx, y + 4.6));
  }
});

// ======== 音 ========
registerSfx('pechi', (k) => {
  k.wood({ kind: 'clap', vol: 0.9, rate: 1.25 });
  k.voice({ say: 'u', dur: 0.09, pitch: [[0, 420], [1, 330]], size: 0.8, vol: 0.4, at: 0.03 });
}, { gap: 0.06 });
registerSfx('taiko_don', (k) => {
  k.taiko({ kind: 'oo', vol: 1.15, rev: 0.25 });
  k.taiko({ kind: 'shime', vol: 0.45, at: 0.004 });
}, { pri: 2, gap: 0.05 });
registerSfx('ana_buzz', (k) => {
  k.horn({ f: 175, dur: 0.22, kind: 'pulse', vol: 0.8 });
  k.horn({ f: 147, dur: 0.42, kind: 'pulse', at: 0.26, vol: 0.9 });
}, { pri: 2 });
registerSfx('tug_giri', (k, o) => {
  k.creak({ f: 420 * (o.rate ?? 1), dur: 0.3, from: 40, to: 110, vol: 1.1 });
}, { gap: 0.12, lv: -2 });
registerSfx('tug_buchi', (k) => {
  k.wood({ kind: 'hyoshi', rate: 0.7, vol: 1.2 });
  k.pluck({ kind: 'futo', f: 92, bend: 6, vol: 1.2 });
  k.noise({ f: [[0, 3400], [0.3, 500]], dur: 0.32, vol: 0.7 });
  k.taiko({ kind: 'oo', at: 0.03, vol: 1 });
  k.voice({ say: 'ao', dur: 0.7, pitch: [[0, 380], [0.4, 620], [1, 240]], size: 1, at: 0.1, vol: 0.55 });
}, { pri: 3 });
registerSfx('korori_up', (k) => {
  k.taiko({ kind: 'oo_soft', rate: 0.75, vol: 0.9 });
  k.noise({ kind: 'lp', f: 210, dur: 0.18, vol: 0.5 });
}, { gap: 0.1, max: 2 });
registerSfx('korori_suto', (k) => {
  // すっとんとん
  k.tone({ f: [[0, 900], [0.75, 170]], dur: 0.78, type: 'triangle', vol: 0.7 });
  k.taiko({ kind: 'pon', at: 0.8, vol: 1, rate: 1.1 });
  k.taiko({ kind: 'pon', at: 0.96, vol: 0.9 });
  k.taiko({ kind: 'oo', at: 1.16, vol: 1.1, rev: 0.4 });
}, { pri: 3 });
registerSfx('sonae_ok', (k) => {
  k.bell({ kind: 'suzu', vol: 0.8 });
  k.pluck({ kind: 'koto', f: k.deg(4), at: 0.05, vol: 0.7 });
  k.pluck({ kind: 'koto', f: k.deg(7), at: 0.15, vol: 0.8 });
}, { vary: 0, pri: 2 });
registerSfx('matsuri', (k) => {
  for (let i = 0; i < 4; i++) k.taiko({ kind: i % 2 ? 'ka' : 'shime', at: i * 0.11, vol: 0.8 });
  k.bell({ kind: 'chappa', at: 0.44, vol: 0.7 });
  k.flute({ f: k.deg(9), dur: 0.5, at: 0.44, vol: 0.6 });
}, { vary: 0, pri: 2 });

// ======== 出来事 ========
registerPart('jo_wara', (k, x, y, a = 20) => {
  // 飛び散るわら
  for (let i = 0; i < a; i++) {
    const p = k.add('strip', i % 3 ? PAL.straw : PAL.strawL, x + k.r(-10, 10), y + k.r(-6, 6), k.r(0.7, 1.5));
    k.shoot(p, k.r(0, TAU), k.r(120, 460));
    p.g = 420;
    p.drag = 2;
    p.vr = k.r(-9, 9);
    p.rot = k.r(0, 6);
    p.size = k.r(0.6, 1.1);
  }
});
registerPart('jo_don', (k, x, y) => {
  k.ring(x, y, 54, PAL.goldL, 0.32, 5);
  for (let i = 0; i < 10; i++) {
    const p = k.add('streak', i % 2 ? PAL.gold : PAL.paperL, x + k.r(-24, 24), y, 0.34);
    k.shoot(p, -Math.PI / 2 + k.r(-1.1, 1.1), k.r(160, 380));
    p.aim = true;
    p.drag = 3;
  }
});
registerFxLook('pechi', (f, x, y, a) => {
  f.play('pechi', 1, a ? 0.85 : 1);
  f.squash(a, -4);
});
registerFxLook('taiko_hit', (f, x, y, a) => {
  f.play('taiko_don', 1, a ? 0.94 : 1);
  f.emit('jo_don', x, y);
  f.squash(a, -9);
  f.shake(3.5);
});
registerFxLook('ana_over', (f, x, y) => {
  f.play('ana_buzz');
  f.emit('star', x, y);
  f.shake(3);
});
registerFxLook('tug_giri', (f, x, y, a) => {
  f.play('tug_giri', 0.6 + a / 110, 1 + a / 130);
  f.emit('jo_wara', x, y, 4 + a / 14);
  f.shake(1 + a / 22);
});
registerFxLook('tug_steal', (f, x, y, a) => {
  f.play('squash');
  f.emit('star', x, y, a);
});
registerFxLook('tug_cut', (f, x, y) => {
  f.play('tug_buchi');
  f.emit('jo_wara', x, y, 46);
  f.emit('boom', x, y, 46);
  f.squash(0, 14);
  f.squash(1, 14);
  f.shake(15);
});
registerFxLook('tug_quiet', (f, x, y) => {
  f.emit('leaf', x, y - 60, 2, -30);
});
registerFxLook('peek', (f, x, y) => {
  f.play('boulder', 0.9);
  f.emit('dust', x, y);
  f.shake(6);
});
registerFxLook('korori_go', (f, x, y) => {
  f.play('boss_roar', 0.8);
  f.play('boulder');
  f.emit('dust', x, y + 50);
  f.shake(9);
});
registerFxLook('korori', (f, x, y, a) => {
  f.play('korori_up', 0.8);
  f.emit('dust', x, y);
  f.shake(1.5 + a * 0.7);
});
registerFxLook('korori_fall', (f, x, y) => {
  if (y > 0) f.play('korori_suto');
  f.emit('smoke', x, y);
  f.shake(5);
});
registerFxLook('sonae_ochi', (f, x, y) => {
  f.play('voice_sorry0', 0.8);
  f.emit('sweat', x, y);
});
registerFxLook('sonae_ok', (f, x, y) => {
  f.play('sonae_ok');
  f.emit('sparkle', x, y - 12);
  f.emit('ring', x, y, 40);
});
registerFxLook('matsuri', (f, x, y) => {
  f.play('matsuri');
  f.emit('confetti', x, y);
});
