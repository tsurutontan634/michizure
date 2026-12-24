// 飾りの絵(部品 deco)。使える kind の一覧は ../props.ts の先頭にある。
// 飾りは触れない物なので、紙のふちを付けず、舞台の色を薄くかぶせて主役と仕掛けより奥に沈める。
import type { EntDef } from '../../plat/level.ts';
import type { Ent } from '../../plat/state.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../ink.ts';
import { text } from '../ui.ts';
import {
  FIRE, TAU, abs, circle, clamp, cos, face, flame, glowAt, grain, inner, lampion, lerp, lump, poly, put, putAt, rope, rr, sagPts, shide, sin, slab, spr, stud,
  tassel, wire,
} from './kit.ts';
import type { C2D, PropCtx, PropDraw, Spr, SprOpt } from './kit.ts';
import { shimenawa, stoneLantern, torii } from './floor.ts';
import { pinwheel } from './gate.ts';
import { crestPath } from './signal.ts';

type Col = readonly [string, string, string]; // 面・影・光
const WOOD: Col = ['#a87b5b', '#6e4b41', '#d3aa84'];
const OLD: Col = ['#8a6555', '#5a4040', '#b78f76'];
const STONE: Col = ['#9d97a8', '#6b667b', '#cdc8d6'];
const RED: Col = ['#ad5a50', '#783a45', '#d79080'];
const CREAM: Col = ['#ece0cb', '#bfac9b', '#fff8ec'];
const GOLD: Col = ['#d0a552', '#8d6434', '#f2db9e'];
const STRAW: Col = ['#ccac6d', '#8d6c41', '#ecd6a1'];
const LEAF: Col = ['#76986b', '#4c6a55', '#adc58f'];
const PINE: Col = ['#5c8170', '#3b5a55', '#8dad93'];
const BAMB: Col = ['#92a76a', '#5c754d', '#cad598'];
const BLUE: Col = ['#6a82ab', '#42557b', '#a4b9d9'];
const INK: Col = ['#574b64', '#362b42', '#8a7d97'];
const PLUM: Col = ['#8d6a8b', '#5d4462', '#bd9bb8'];
const PINK: Col = ['#dfb0ba', '#b1808f', '#f8dcdc'];

const F = (p: Path2D | string, c: Col, k = 2, kl = 1): void => face(typeof p === 'string' ? new Path2D(p) : p, c[0], c[1], c[2], k, kl);
const B = (x: number, y: number, w: number, h: number, r: number, c: Col, k = 2, kl = 1): void => slab(x, y, w, h, r, c[0], c[1], c[2], k, kl);
const I = (d: string, col: string): void => inner(new Path2D(d), col);
const word = (s: string, x: number, y: number, size: number, col: string): void => {
  text(pen.c, s, x, y, { size, font: 'head', align: 'center', base: 'middle', color: col });
};

// ---- いま描いている飾りの、舞台に合わせた沈め方 ----
let skin = '';
let tone = '';
let gloom = 0;
/** 飾りを焼く。舞台の色をかぶせる */
const bk = (key: string, x0: number, y0: number, x1: number, y1: number, draw: (c: C2D) => void, o: SprOpt = {}): Spr => spr(`dk${skin}/${key}`, x0, y0, x1, y1, draw, { tone, shadow: 0.2, ...o });

/** 布を横にずらしながら貼る。縦長の幟などが風にゆれる */
function flutter(c: C2D, s: Spr, x: number, y: number, t: number, amp: number): void {
  const n = 18;
  const q = s.cv.height / n;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    c.drawImage(s.cv, 0, i * q, s.cv.width, q, x + s.x + sin(t * 2.3 - u * 5) * amp * u, y + s.y + u * s.h, s.w, s.h / n + 0.35);
  }
}

interface Kind {
  /** 動かない部分の範囲と絵。原点は足元の中央(hang なら吊り元) */
  box?: [number, number, number, number];
  bake?: (v: number, w: number, s: string) => void;
  /** 毎フレームの動く部分。pre は胴の後ろ */
  pre?: (c: C2D, x: number, y: number, t: number, v: number, w: number, s: string) => void;
  live?: (c: C2D, x: number, y: number, t: number, v: number, w: number, s: string) => void;
  /** 天井などから吊る */
  hang?: boolean;
  /** 字があるので裏返さない */
  text?: boolean;
  /** 横幅 d.w に合わせて並べる */
  wide?: boolean;
}

// ======== 木と草 ========

/** 丸い茂みの集まり */
function clump(list: readonly (readonly [number, number, number])[], c: Col, k = 5, kl = 2.4): void {
  const p = new Path2D();
  for (const [x, y, r] of list) p.addPath(circle(x, y, r, r * 0.92));
  lump(p, c[0], c[1], c[2], k, kl);
}
/** 花や紅葉の木。c は葉、d は散らす点の色 */
function tree(c: Col, dot: string): void {
  F('M-6,0 C-3,-16 -5,-30 -9,-44 L-24,-62 L-20,-64 L-5,-50 L-2,-70 L3,-70 L4,-50 L18,-66 L22,-63 L8,-42 C6,-28 5,-14 9,0Z', ['#77605f', '#4c3b44', '#a68d85'], 2.6, 1.2);
  clump([[-27, -72, 17], [27, -74, 18], [0, -98, 23], [-20, -90, 18], [21, -93, 18], [0, -74, 20], [-38, -80, 10], [39, -82, 10]], c, 7, 3);
  const p = mix(c[0], c[2], 0.55);
  for (const [x, y, r] of [[-25, -88, 9], [-3, -107, 11], [16, -98, 8], [-34, -74, 6]]) inner(circle(x, y, r, r * 0.8), p);
  for (const [x, y, r] of [[25, -68, 9], [4, -68, 10], [-20, -64, 7]]) inner(circle(x, y, r, r * 0.7), fade(c[1], 0.5));
  for (let i = 0; i < 34; i++) {
    const a = hash(i, 5) * TAU;
    const r = Math.sqrt(hash(i, 6));
    inner(circle(cos(a) * r * 40, -84 + sin(a) * r * 28, 1.3 + hash(i, 7)), i % 3 ? dot : c[1]);
  }
}
/** 散っていく葉や花びら */
function falling(c: C2D, x: number, y: number, t: number, col: string, n = 5): void {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const q = (t * 0.13 + hash(i, 3)) % 1;
    const px = x - 34 + hash(i, 4) * 68 + sin(t * 1.4 + i * 2) * 9 + q * 16;
    c.globalAlpha = Math.min(1, (1 - q) * 5, q * 8) * 0.9;
    c.beginPath();
    c.ellipse(px, y - 76 + q * 76, 2.6, 1.3 + 0.9 * sin(t * 4 + i), t * 1.5 + i, 0, TAU);
    c.fill();
  }
  c.globalAlpha = 1;
}
const blade = (x: number, y: number, l: number, a: number, w: number, c: Col, i: number): void => {
  const ex = x + cos(a) * l;
  const ey = y + sin(a) * l;
  const nx = -sin(a) * w;
  const ny = cos(a) * w;
  const mx = lerp(x, ex, 0.38);
  const my = lerp(y, ey, 0.38);
  const p = new Path2D();
  p.moveTo(x, y);
  p.quadraticCurveTo(mx + nx, my + ny, ex, ey);
  p.quadraticCurveTo(mx - nx, my - ny, x, y);
  inner(p, c[i % 3]);
};

const sugi: Kind = {
  box: [-50, -196, 50, 4],
  bake: (v) => {
    F('M-7,0 L-4.4,-60 L4.4,-60 L8,0Z', ['#806155', '#533e42', '#ad8c78'], 2.4, 1.2);
    const n = 7;
    for (let i = 0; i < n; i++) {
      // 下の段から上へ重ねる
      const u = i / (n - 1);
      const y = -26 - u * 128;
      const w = lerp(40, 13, u) * (v ? 0.86 : 1);
      const h = lerp(46, 34, u);
      const p = new Path2D();
      p.moveTo(0, y - h);
      const m = 5;
      for (let j = 1; j <= m; j++) {
        const q = j / m;
        p.quadraticCurveTo(w * q * 0.72, y - h * (1 - q * 0.86), w * q, y - h * (1 - q) + 4 * (j % 2));
        if (j < m) p.lineTo(w * q * 0.82, y - h * (1 - q) - 1);
      }
      for (let j = 0; j <= 6; j++) {
        const x = lerp(w, -w, j / 6);
        p.quadraticCurveTo(x + w * 0.14, y + 7 - abs(x / w) * 5, x, y - abs(x / w) * 4 + (j % 2 ? 6 : 0));
      }
      for (let j = m; j >= 1; j--) {
        const q = j / m;
        p.lineTo(-w * q, y - h * (1 - q) + 4 * (j % 2));
        p.quadraticCurveTo(-w * q * 0.72, y - h * (1 - q * 0.86), -w * (q - 1 / m) * 0.82, y - h * (1 - q + 1 / m) - 1);
      }
      p.closePath();
      F(p, PINE, 3.4, 1.6);
      // 右半分は陰
      pen.c.save();
      pen.c.clip(p);
      inner(poly(2, y - h, w * 0.34, y - h * 0.4, w * 0.1, y - h * 0.1, w * 0.3, y + 12, w + 9, y + 12, w + 9, y - h), fade(PINE[1], 0.5));
      for (let j = 0; j < 6; j++) blade(-w * 0.75 + (j * w * 1.4) / 5, y - h * 0.4 + hash(j, i) * 14, 9, 1.4 + (j - 2.5) * 0.16, 1.5, [PINE[2], PINE[1], PINE[2]], j);
      pen.c.restore();
    }
  },
};
const matsu: Kind = {
  box: [-66, -122, 66, 4],
  bake: () => {
    F('M-10,0 C-6,-14 2,-22 -2,-36 C-6,-48 -20,-52 -22,-68 L-17,-70 C-12,-58 0,-54 6,-60 C12,-68 8,-80 14,-94 L20,-93 C16,-78 20,-64 12,-52 C22,-54 32,-56 38,-64 L41,-60 C34,-50 20,-46 9,-42 C10,-28 4,-16 11,0Z', ['#7d6058', '#4e3b42', '#ab8b7c'], 2.8, 1.3);
    // 樹皮のひび
    for (const [x, y] of [[-2, -10], [0, -24], [-6, -48], [12, -74]]) wire([x - 3, y, x + 1, y - 4, x + 3, y + 1], '#4e3b42', 1.1);
    for (const [x, y, w] of [[-34, -68, 30], [38, -64, 27], [-4, -92, 27], [22, -102, 32], [-42, -80, 17]]) {
      const p = new Path2D(`M${x - w},${y + 3} C${x - w * 1.12},${y - 7} ${x - w * 0.7},${y - 12} ${x - w * 0.46},${y - 10} C${x - w * 0.3},${y - 19} ${x + w * 0.2},${y - 20} ${x + w * 0.36},${y - 11} C${x + w * 0.7},${y - 14} ${x + w * 1.1},${y - 7} ${x + w},${y + 3} Q${x + w * 0.5},${y + 7} ${x},${y + 4} Q${x - w * 0.5},${y + 8} ${x - w},${y + 3}Z`);
      F(p, PINE, 4, 1.8);
      pen.c.save();
      pen.c.clip(p);
      // 針の葉
      for (let i = 0; i < w * 0.9; i++) {
        const a = x - w + (i / (w * 0.9)) * w * 2;
        const b = y - 3 - hash(i, x) * 11;
        for (const q of [-0.6, 0, 0.6]) wire([a, b, a + sin(q) * 5, b - cos(q) * 5], i % 3 ? fade(PINE[2], 0.8) : fade(PINE[1], 0.8), 0.8);
      }
      pen.c.restore();
    }
  },
};
const FLOWERY: readonly (readonly [Col, string])[] = [
  [['#e3b9c2', '#b78b9c', '#fae3e2'], '#fff3f0'],
  [['#c98450', '#8e5040', '#efbd84'], '#f3d79a'],
  [LEAF, '#c4d79f'],
];
const treeKind = (i: number, fallCol?: string): Kind => ({
  box: [-54, -126, 54, 4],
  bake: () => tree(FLOWERY[i][0], FLOWERY[i][1]),
  live: fallCol ? (c, x, y, t) => falling(c, x, y, t, fallCol) : undefined,
});
const take: Kind = {
  box: [-46, -196, 46, 4],
  bake: () => {
    for (const [x, h, w, c] of [[-25, 158, 5.4, 0], [22, 170, 5, 0], [-6, 190, 6.6, 1], [11, 134, 4.4, 1]] as const) {
      const col: Col = c ? BAMB : [mix(BAMB[0], BAMB[1], 0.45), BAMB[1], BAMB[0]];
      const lean = x * 0.09;
      F(poly(x - w / 2, 0, x + w / 2, 0, x + lean + w * 0.32, -h, x + lean - w * 0.32, -h), col, 1.6, 1.1);
      for (let y = 16; y < h - 6; y += 19) {
        const cx = x + (lean * y) / h;
        inner(rr(cx - w / 2 - 0.4, -y, w + 0.8, 1.5, 0.6), col[1]);
        inner(rr(cx - w / 2 - 0.2, -y - 1.5, w + 0.4, 1.3, 0.6), col[2]);
        if (y > h * 0.45) {
          const s = (y / 19) % 2 < 1 ? 1 : -1;
          wire([cx, -y, cx + s * 11, -y - 9], col[1], 1);
          for (let i = 0; i < 5; i++) blade(cx + s * (6 + i * 1.6), -y - 5 - i, 13 + hash(i, y) * 6, (s > 0 ? 0 : Math.PI) + s * (-0.75 + i * 0.42), 2.2, col, i + (y | 0));
        }
      }
      for (let i = 0; i < 7; i++) blade(x + lean, -h + 2, 15, -Math.PI / 2 + (i - 3) * 0.42, 2.1, col, i);
    }
  },
};
const shigemi: Kind = {
  wide: true,
  bake: (v, w) => {
    const n = Math.max(3, Math.round(w / 15));
    const at: [number, number, number][] = [];
    for (let i = 0; i < n; i++) at.push([-w / 2 + ((i + 0.5) * w) / n, -8 - hash(i, 3) * 7 - (i % 2) * 5, 9.4 + hash(i, 4) * 4]);
    const base = new Path2D();
    base.rect(-w / 2 + 3, -9, w - 6, 9.4);
    for (const [x, y, r] of at) base.addPath(circle(x, y, r, r * 0.92));
    pen.c.save();
    pen.c.beginPath();
    pen.c.rect(-w, -60, w * 2, 60.4);
    pen.c.clip();
    lump(base, LEAF[0], LEAF[1], LEAF[2], 3.6, 1.6);
    for (const [x, y, r] of at) inner(circle(x - r * 0.24, y - r * 0.3, r * 0.5, r * 0.36), mix(LEAF[0], LEAF[2], 0.5));
    for (let i = 0; i < w / 5; i++) blade(-w / 2 + 4 + hash(i, 8) * (w - 8), -3 - hash(i, 9) * 14, 5, -1.9 + hash(i, 10) * 0.9, 1.2, [LEAF[1], LEAF[2], LEAF[1]], i);
    if (v) {
      const cs: Col = v === 1 ? ['#d58c93', '#a55c6e', '#f7cfc8'] : v === 2 ? ['#8f97cf', '#6568a5', '#cdd3f3'] : ['#e6cf83', '#b0934c', '#fff2c0'];
      for (let i = 0; i < n * 1.4; i++) {
        const x = -w / 2 + 7 + hash(i, 12) * (w - 14);
        const y = -7 - hash(i, 13) * 12;
        if (v === 2) {
          // 紫陽花は小花の玉
          inner(circle(x, y, 5.4), cs[1]);
          for (let j = 0; j < 9; j++) inner(circle(x + (hash(j, i) - 0.5) * 8, y - 0.8 + (hash(j, i + 30) - 0.5) * 7, 1.6), j % 3 ? cs[0] : cs[2]);
        } else {
          for (let j = 0; j < 5; j++) inner(circle(x + cos((j / 5) * TAU) * 1.9, y + sin((j / 5) * TAU) * 1.9, 1.8), j < 2 ? cs[1] : cs[0]);
          inner(circle(x, y, 1.3), v === 1 ? '#f1d58e' : cs[1]);
        }
      }
    }
    pen.c.restore();
  },
};
const kusa: Kind = {
  wide: true,
  live: (c, x, y, t, v, w) => {
    const n = Math.max(1, Math.round(w / 15));
    for (let i = 0; i < n; i++) {
      const s = bk(`kusa${i % 3}/${v}`, -11, -22, 11, 3, () => {
        for (let j = 0; j < 6; j++) blade(-4 + j * 1.6, 0.6, 10 + hash(j, i % 3) * 9, -Math.PI / 2 + (j - 2.5) * 0.24, 1.7, v ? STRAW : LEAF, j);
      }, { shadow: 0 });
      putAt(c, s, x - w / 2 + ((i + 0.5) * w) / n, y, sin(t * 1.8 + i * 1.3) * 0.07);
    }
  },
};
const susuki: Kind = {
  live: (c, x, y, t) => {
    for (let i = 0; i < 6; i++)
      putAt(c, bk('susuki' + (i % 3), -14, -66, 22, 3, () => {
        const h = 40 + (i % 3) * 9;
        const p = new Path2D(`M-0.8,0 Q-1,${-h * 0.6} 3,${-h} L4.2,${-h} Q1,${-h * 0.6} 1,0Z`);
        inner(p, STRAW[1]);
        blade(0, 0, 25, -2.05, 1.6, LEAF, 1);
        blade(0, 0, 19, -1.12, 1.6, LEAF, 0);
        for (let j = 0; j < 9; j++) blade(3 - j * 0.12, -h + j * 1.5, 13 - j * 0.6, -1.1 + (j % 2 ? 0.5 : -0.1) + j * 0.05, 1.3, CREAM, j);
      }, { shadow: 0 }), x - 15 + i * 6, y, -0.16 + i * 0.075 + sin(t * 1.5 + i * 0.6) * 0.075);
  },
};
const hana: Kind = {
  live: (c, x, y, t, v) => {
    for (let i = 0; i < 4; i++)
      putAt(c, bk(`hana${v}/${i % 2}`, -9, -34, 9, 3, () => {
        const h = i % 2 ? 24 : 18;
        wire([0, 0, 0.6, -h], LEAF[1], 1.5);
        blade(0, -2, 10, -2.4, 2, LEAF, 0);
        blade(0, -4, 9, -0.7, 2, LEAF, 2);
        const cs: Col = ([PINK, BLUE, ['#e3c46e', '#a9853e', '#faeab4']] as Col[])[v % 3];
        for (let j = 0; j < 6; j++) inner(circle(cos((j / 6) * TAU) * 3.5, -h + sin((j / 6) * TAU) * 3.2, 2.6, 2.4), j > 1 && j < 5 ? cs[0] : cs[1]);
        inner(circle(-0.5, -h - 0.6, 3.1), cs[2]);
        inner(circle(0, -h, 1.7), GOLD[0]);
      }, { shadow: 0 }), x - 12 + i * 8, y, sin(t * 1.7 + i) * 0.07 + (i - 1.5) * 0.08);
  },
};
const kinoko: Kind = {
  box: [-24, -36, 24, 3],
  bake: (v) => {
    const cap: Col = v ? ['#9a86bb', '#66547f', '#d0c2e4'] : ['#c08a5e', '#835645', '#ecc199'];
    for (const [x, h, r] of [[-11, 15, 9], [12, 11, 7.4], [1, 23, 12]]) {
      F(`M${x - r * 0.3},0 Q${x - r * 0.18},${-h * 0.6} ${x - r * 0.26},${-h} L${x + r * 0.26},${-h} Q${x + r * 0.18},${-h * 0.6} ${x + r * 0.38},0Z`, CREAM, 1.4, 0.7);
      inner(circle(x, -h + 0.4, r * 0.72, r * 0.24), cap[1]);
      F(`M${x - r},${-h + 1} C${x - r * 0.96},${-h - r * 1.02} ${x + r * 0.96},${-h - r * 1.02} ${x + r},${-h + 1} Q${x},${-h - r * 0.24} ${x - r},${-h + 1}Z`, cap, 2, 1);
      for (const [a, b, q] of [[-0.42, -0.42, 0.16], [0.18, -0.58, 0.19], [0.52, -0.26, 0.13]]) inner(circle(x + a * r, -h + b * r, q * r, q * r * 0.8), fade('#fff8ec', 0.85));
    }
  },
  pre: (c, x, y, t) => {
    if (gloom) glowAt(c, '#c9b4ff', x, y - 18, 34 + sin(t * 1.6) * 3, 0.6);
  },
};
const kirikabu: Kind = {
  box: [-32, -40, 34, 4],
  bake: () => {
    F('M-27,0.4 C-20,-3 -19,-10 -18,-19 L18,-19 C19,-10 21,-3 28,0.4Z', OLD, 3, 1.4);
    for (const x of [-11, -4, 5, 12]) wire([x, -16, x * 1.12, -9, x * 1.3, -2], OLD[1], 1.2);
    F(circle(0, -19.4, 18.4, 5.4), ['#d9b78d', '#a8845f', '#f4dcb6'], 1, 0.9);
    for (const r of [13, 8.6, 4.2]) {
      if (pen.edge > 0) break;
      pen.c.strokeStyle = '#b08a64';
      pen.c.lineWidth = 0.9;
      pen.c.stroke(circle(1, -19.4, r, r * 0.29));
    }
    // 切り株から出た若い芽
    wire([10, -20, 11, -27], LEAF[1], 1.4);
    blade(11, -26, 9, -2.5, 2.6, LEAF, 0);
    blade(11, -26, 9, -0.6, 2.6, LEAF, 2);
    inner(circle(-20, -2.4, 5, 2.8), LEAF[0]);
    inner(circle(-24, -1.4, 3.4, 2), LEAF[2]);
  },
};

// ======== 境内の物 ========

const lantern: Kind = {
  box: [-32, -88, 34, 6],
  bake: () =>
    stoneLantern({ b: STONE[0], d: STONE[1], l: STONE[2] }, () => {
      inner(rr(-9.8, -53.8, 19.6, 13, 1.8), '#4c3d50');
      inner(rr(-8.4, -52.6, 7.4, 10.6, 1.2), '#eac57e');
      inner(rr(1, -52.6, 7.4, 10.6, 1.2), '#eac57e');
    }, '#86a077'),
  live: (c, x, y, t) => {
    if (gloom) glowAt(c, '#ffc261', x, y - 47, 50 + sin(t * 2.4) * 2, 0.55 + gloom);
    for (const s of [-1, 1]) flame(c, x + s * 4.7, y - 42.6, 7, t + s, FIRE.warm, s);
  },
};
const PAPER: readonly { c: Col; ink: string; s: string }[] = [
  { c: ['#eddcbb', '#b99a76', '#fff6df'], ink: '#a8483f', s: '祭' },
  { c: ['#c0645a', '#833f47', '#e79c86'], ink: '#fbecd2', s: '縁' },
  { c: ['#dda24f', '#9c6335', '#f8d592'], ink: '#6b3a30', s: '福' },
  { c: ['#7188b3', '#475a81', '#aec1df'], ink: '#fbf1da', s: '涼' },
];
const paper = (v: number, w: number, h: number, s: string): Spr =>
  bk(`paper${v}/${w}/${h}/${s}`, -w, -4, w, h + 14, () => {
    const q = PAPER[v % 4];
    wire([0, -4, 0, 2], INK[1], 1.4);
    lampion(0, 0, w, h, { col: q.c[0], dark: q.c[1], light: q.c[2], rim: INK[0], rimL: INK[2], glow: gloom ? 1 : 0.3 });
    if (s) word(s, 0, h * 0.52, w * 0.46, q.ink);
    wire([0, h, 0, h + 3], RED[1], 1.2);
    F(`M-1.6,${h + 2} L1.6,${h + 2} L2.8,${h + 9} L-2.8,${h + 9}Z`, RED, 1, 0.6);
  }, { text: true });
const chochin: Kind = {
  hang: true, text: true,
  live: (c, x, y, t, v, _w, s) => {
    const a = sin(t * 1.3 + x) * 0.055;
    c.strokeStyle = INK[1];
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - sin(a) * 10, y + 10);
    c.stroke();
    if (gloom) glowAt(c, '#ffb85c', x, y + 26, 44, 0.5 + gloom);
    putAt(c, paper(v, 26, 32, s || PAPER[v % 4].s), x - sin(a) * 10, y + 9, a);
  },
};
const ren: Kind = {
  hang: true, wide: true, text: true,
  live: (c, x, y, t, v, w, s) => {
    const p = sagPts(x - w / 2, y + 4, x + w / 2, y + 4, 6 + w * 0.05, 24);
    c.strokeStyle = INK[1];
    c.lineWidth = 1.5;
    c.beginPath();
    for (const q of p) c.lineTo(q[0], q[1]);
    c.stroke();
    const n = Math.max(1, Math.round(w / 30));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const px = lerp(x - w / 2, x + w / 2, u);
      const py = y + 4 + (6 + w * 0.05) * 4 * u * (1 - u);
      if (gloom) glowAt(c, '#ffb85c', px, py + 12, 27, 0.4 + gloom);
      putAt(c, paper((v + (i % 2)) % 4, 17, 20, s ? ([...s][i % [...s].length] ?? '') : ''), px, py + 3, sin(t * 1.4 + i * 0.8) * 0.07);
    }
  },
};
const FLAG: readonly { c: Col; ink: string; s: string }[] = [
  { c: ['#e7dac4', '#bba893', '#fdf4e4'], ink: '#a6504a', s: '縁結び' },
  { c: ['#b4625a', '#7d414a', '#d9948a'], ink: '#f7ead2', s: '大入り' },
  { c: ['#6e86ae', '#475b80', '#a6bad8'], ink: '#f7ead2', s: '奉納' },
  { c: ['#82987a', '#566c58', '#b7c9a4'], ink: '#f7ead2', s: '山開き' },
];
const nobori: Kind = {
  box: [-10, -136, 34, 4], text: true,
  bake: () => {
    F('M-5,0.4 L-3.4,-6 L3.4,-6 L5,0.4Z', STONE, 1.4, 0.8);
    B(-1.6, -128, 3.2, 126, 1, WOOD, 1, 0.7);
    B(-3, -122, 33, 2.8, 1.2, WOOD, 0.9, 0.6);
    F(circle(0, -130.4, 3.6), GOLD, 1.2, 0.8);
  },
  live: (c, x, y, t, v, _w, s) => {
    flutter(c, bk(`flag${v}/${s}`, -4, -2, 32, 100, () => {
      const q = FLAG[v % 4];
      B(0, 0, 25.4, 96, 0.8, q.c, 2.4, 1);
      for (let i = 0; i < 6; i++) inner(rr(-3.4, 5 + i * 16, 4, 4.4, 0.6), q.c[1]);
      if (pen.edge > 0) return;
      inner(rr(0, 78, 25.4, 4, 0), q.ink);
      inner(rr(0, 86, 25.4, 2.4, 0), q.ink);
      const ch = [...(s || q.s)];
      const sz = Math.min(19, 68 / ch.length);
      ch.forEach((g, i) => word(g, 13, 7 + (i + 0.5) * (68 / ch.length), sz, q.ink));
    }, { text: true, shadow: 0.16 }), x + 3.4, y - 119.6, t + x, 4.2);
  },
};
const komainu: Kind = {
  box: [-26, -74, 30, 4],
  bake: (v) => {
    B(-22, -8, 44, 8.4, 1.4, STONE, 2.2, 1.1);
    B(-18, -19, 36, 11.4, 1, STONE, 2, 1);
    inner(rr(-13, -16, 26, 6, 1), fade(STONE[1], 0.5));
    // 巻き上がる尾
    F('M-9,-24 C-19,-25 -25,-35 -22,-47 C-20,-55 -12,-58 -11,-52 C-16,-49 -16,-44 -13,-41 C-12,-47 -7,-49 -6,-44 C-4,-37 -4,-29 -9,-24Z', STONE, 2.2, 1.1);
    F('M-13,-19 C-18,-28 -12,-40 -3,-43 L8,-44 C13,-38 13,-27 12,-19Z', STONE, 3, 1.4);
    F(circle(-6, -26, 9, 7.8), STONE, 2, 1.1);
    F('M4,-38 C3,-30 3,-24 4,-21 L14.4,-21 C15,-24 13,-30 13.4,-38Z', STONE, 1.8, 1);
    B(2.4, -22.4, 14, 4, 1.8, STONE, 1.2, 0.8);
    B(-12, -22.4, 13, 4, 1.8, STONE, 1.2, 0.8);
    for (const x of [6, 10, 13.4]) wire([x, -21.6, x, -19.4], STONE[1], 0.9);
    // 巻き毛のたてがみ
    const m: [number, number][] = [[-5, -61], [-9, -55], [-9.4, -48], [-6, -42], [0, -39], [1, -65], [7, -67]];
    for (const [x, y] of m) F(circle(x, y, 4.9), STONE, 1.5, 0.9);
    for (const [x, y] of m) inner(circle(x + 0.4, y + 0.5, 2), STONE[1]);
    for (const [x, y] of m) inner(circle(x + 0.1, y - 0.1, 1.1), STONE[2]);
    F('M-3,-59 C-1,-67 13,-68 16,-60 L16.6,-55 C22,-55 24,-52 23,-48.6 L21,-46 C20,-41 12,-39 5,-41 C-3,-43 -5,-52 -3,-59Z', STONE, 2.2, 1.1);
    F('M1,-60 C-1,-64 2,-69 6,-68 C7,-65 6,-61 1,-60Z', STONE, 1, 0.7);
    // 阿吽。v=1 は口を閉じる
    if (v) wire([22, -48.4, 15, -47.4, 10, -49], STONE[1], 1.5);
    else {
      I('M22.4,-49.6 L11,-50.6 C10,-46 13,-43.4 19.6,-44.4Z', '#574b5e');
      for (const x of [13.4, 17, 20]) inner(poly(x - 1.3, -50.4, x + 1.3, -50.2, x, -47.8), STONE[2]);
    }
    inner(circle(12, -56.6, 2.9, 2.4), STONE[2]);
    inner(circle(12.8, -56.4, 1.2), '#4a3f52');
    wire([8, -60.6, 14.6, -60], STONE[1], 1.7);
    inner(circle(21.4, -53.4, 1.6, 1.2), STONE[1]);
    inner(circle(-15, -8, 5, 1.8), '#86a077');
  },
};
const saisen: Kind = {
  box: [-40, -46, 40, 4], text: true,
  bake: () => {
    for (const x of [-32, 24]) B(x, -5, 8, 5.4, 1, OLD, 1.2, 0.7);
    B(-34, -34, 68, 30, 1.6, WOOD, 2.8, 1.4);
    for (const y of [-24, -14]) inner(rr(-33, y, 66, 1.2, 0), WOOD[1]);
    grain(-32, -33, 64, 28, fade(WOOD[1], 0.55), fade(WOOD[2], 0.6), 5, 7);
    // 上の格子
    F('M-37,-33 L-31,-41 L31,-41 L37,-33Z', OLD, 1.6, 0.9);
    for (let i = 0; i < 10; i++) inner(poly(-29 + i * 6.2, -39.6, -26.4 + i * 6.2, -39.6, -29.4 + i * 6.7, -34.6, -32.6 + i * 6.7, -34.6), '#3c2c36');
    for (const s of [-1, 1]) {
      B(s * 30 - 4, -34, 8, 30, 0.8, GOLD, 1.2, 0.8);
      for (const y of [-29, -9]) stud(s * 30, y, 1.5, GOLD[2], GOLD[1], '#fff8e0');
    }
    if (pen.edge > 0) return;
    word('賽銭', 0, -18.6, 17, '#4c2f30');
  },
};
const ema: Kind = {
  box: [-54, -76, 54, 4],
  bake: () => {
    for (const s of [-1, 1]) B(s * 40 - 3, -58, 6, 58, 1, WOOD, 1.6, 0.9);
    for (const y of [-48, -26]) B(-44, y, 88, 3.6, 1, OLD, 1.1, 0.7);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 5; i++) {
        const x = -31 + i * 15.4 + (hash(i, r) - 0.5) * 3;
        const y = -45 + r * 22;
        const c = pen.c;
        c.save();
        c.translate(x, y);
        c.rotate((hash(i, r + 5) - 0.5) * 0.18);
        wire([-2.4, 4.4, 0, -0.6, 2.4, 4.4], RED[0], 1.1);
        F('M-7.4,7 L0,3.4 L7.4,7 L7.4,16.6 L-7.4,16.6Z', ['#ddb98c', '#a57d5c', '#f7dfb8'], 1.2, 0.8);
        // 願いごとの絵
        const q = Math.floor(hash(i, r + 9) * 4);
        if (q === 0) inner(circle(0, 11, 3.1), '#b8625a');
        else if (q === 1) for (const s of [-1, 1]) inner(circle(s * 2.4, 11, 2), s > 0 ? '#5f9a93' : '#c27059');
        else if (q === 2) for (let j = 0; j < 3; j++) inner(rr(-4.6, 8.6 + j * 2.5, 9 - j * 2, 1.1, 0.4), '#6d5150');
        else I('M-4,14 L0,8 L4,14Z', '#6e86ae');
        c.restore();
      }
    F('M-50,-56 L0,-72 L50,-56 L48,-49.6 L0,-65 L-48,-49.6Z', INK, 2, 1.1);
    B(-4, -74, 8, 5, 1.6, INK, 1, 0.7);
  },
};
const chozu: Kind = {
  box: [-66, -112, 66, 4],
  bake: () => {
    for (const s of [-1, 1]) B(s * 40 - 2.6, -74, 5.2, 70, 0.6, [mix(WOOD[0], WOOD[1], 0.5), WOOD[1], WOOD[0]], 1.2, 0.7);
    // 石の水盤
    F('M-33,-24 L33,-24 L28,-1 L-28,-1Z', STONE, 3, 1.4);
    B(-37, -29, 74, 7, 2.4, STONE, 2, 1.1);
    inner(rr(-32, -28.4, 64, 3.4, 1.6), '#5f8ca6');
    inner(rr(-30, -28, 40, 1.2, 0.6), '#bcdbe4');
    inner(circle(-20, -4, 7, 2.6), '#86a077');
    if (pen.edge === 0) {
      // 「洗心」の代わりに波の彫り
      pen.c.save();
      pen.c.clip(poly(-28, -20, 28, -20, 25, -5, -25, -5));
      pen.c.fillStyle = pattern(pen.c, 'seigaiha', fade(STONE[1], 0.6), 0.62);
      pen.c.fillRect(-30, -22, 60, 18);
      pen.c.restore();
    }
    // 竹の口と柄杓
    B(16, -46, 5, 20, 1, BAMB, 1.3, 0.8);
    F('M20,-46 L-4,-40 L-3,-36 L21,-41Z', BAMB, 1.3, 0.8);
    wire([-29, -31, -12, -33], WOOD[2], 1.8);
    B(-12.4, -35.6, 6.4, 5.4, 1, WOOD, 1, 0.6);
    for (const s of [-1, 1]) {
      B(s * 48 - 3.4, -78, 6.8, 78, 0.8, WOOD, 1.7, 0.9);
      B(s * 48 - 5, -5, 10, 5.4, 1, STONE, 1.2, 0.7);
    }
    B(-54, -76, 108, 5.4, 1, WOOD, 1.5, 0.9);
    F('M-64,-72 Q-42,-78 -32,-95 L32,-95 Q42,-78 64,-72 L62,-66 L-62,-66Z', ['#6d8291', '#465664', '#a5b8c2'], 2.8, 1.4);
    for (let i = -5; i <= 5; i++) wire([i * 5.8, -93, i * 10.6, -68], '#465664', 1.1);
    B(-35, -99, 70, 6, 2.4, ['#5d7180', '#3b4a57', '#93a7b2'], 1.4, 0.9);
    F('M-28,-72 Q0,-64 28,-72 L27,-69.6 Q0,-61 -27,-69.6Z', STRAW, 1, 0.7);
  },
  live: (c, x, y, t) => {
    c.strokeStyle = 'rgba(214,238,244,.85)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 4, y - 38);
    c.quadraticCurveTo(x - 9, y - 36, x - 9 + sin(t * 20) * 0.3, y - 28);
    c.stroke();
    c.strokeStyle = 'rgba(230,246,250,.8)';
    c.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      const q = (t * 0.9 + i / 2) % 1;
      c.globalAlpha = 1 - q;
      c.beginPath();
      c.ellipse(x - 9, y - 26.8, 3 + q * 13, 0.6 + q * 1.2, 0, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
};
const toriiK: Kind = {
  box: [-46, -84, 46, 4],
  bake: (v) => {
    const c: Col = v ? STONE : RED;
    torii({ half: 23, h: 76, pw: 6.8, base: c[0], dark: c[1], light: c[2], cap: v ? STONE[0] : INK[0], capD: v ? STONE[1] : INK[1], capL: v ? STONE[2] : INK[2], foot: INK[0], footD: INK[1], footL: INK[2], up: 4.4 });
    rope(sagPts(-21, -45, 21, -45, 2), (t) => 4.6 * (0.5 + 0.5 * sin(clamp(t, 0, 1) * Math.PI)), { base: STRAW[0], dark: STRAW[1], light: STRAW[2] });
  },
};
const omikuji: Kind = {
  box: [-40, -58, 40, 4],
  bake: () => {
    for (const s of [-1, 1]) {
      B(s * 32 - 2.6, -50, 5.2, 50, 1, RED, 1.4, 0.8);
      B(s * 32 - 3.6, -53, 7.2, 4, 1.4, INK, 1, 0.7);
    }
    for (let r = 0; r < 3; r++) {
      const y = -44 + r * 13;
      wire([-32, y, 32, y], '#8a7a80', 1.1);
      for (let i = 0; i < 11; i++) {
        if (hash(i, r) < 0.14) continue;
        const x = -28 + i * 5.7 + (hash(i, r + 3) - 0.5) * 2;
        const l = 6 + hash(i, r + 6) * 3;
        const c = pen.c;
        c.save();
        c.translate(x, y);
        c.rotate((hash(i, r + 9) - 0.5) * 0.5);
        inner(poly(-1.4, -0.6, 1.4, -0.6, 3.2, l, 0.6, l), '#d5c6bc');
        inner(poly(-1.4, -0.6, 1.4, -0.6, -0.4, l + 1, -3, l + 1), '#fbf3e6');
        inner(rr(-2.2, -1.6, 4.4, 2.6, 0.9), '#ffffff');
        c.restore();
      }
    }
  },
};
const iwa: Kind = {
  box: [-46, -66, 46, 5],
  bake: () => {
    const p = poly(-39, 0.4, -35, -23, -24, -45, -6, -57, 13, -53, 28, -37, 37, -15, 40, 0.4);
    F(p, STONE, 4, 1.8);
    if (pen.edge === 0) {
      pen.c.save();
      pen.c.clip(p);
      inner(poly(-24, -45, -6, -57, 13, -53, 2, -36, -15, -33), mix(STONE[0], STONE[2], 0.45));
      inner(poly(13, -53, 28, -37, 40, 0, 17, 0, 12, -28, 2, -36), fade(STONE[1], 0.55));
      inner(poly(-35, -23, -15, -33, -20, 0, -40, 0), fade(STONE[2], 0.24));
      pen.c.restore();
    }
    shimenawa(-34, 34, -28, 3, 7.4, 0);
    for (const x of [-18, 0, 18]) {
      const c = pen.c;
      c.save();
      c.translate(x, -24.6 - abs(x) * 0.04);
      c.scale(0.72, 0.72);
      shide(CREAM[2], CREAM[1]);
      c.restore();
    }
    for (const [x, y, r] of [[-30, -1, 9], [27, -1, 11], [-17, -47, 6]]) inner(circle(x, y, r, r * 0.36), '#86a077');
  },
};
const jizo: Kind = {
  box: [-20, -58, 20, 4],
  bake: () => {
    B(-15, -6, 30, 6.4, 1.6, STONE, 1.8, 0.9);
    F('M-11,-6 C-13,-18 -11,-29 -6,-33 L6,-33 C11,-29 13,-18 11,-6Z', STONE, 2.4, 1.2);
    F(circle(0, -41, 10, 9.6), STONE, 2.2, 1.2);
    // 手編みの帽子と前掛け
    F('M-10.4,-42 C-10.4,-54 10.4,-54 10.4,-42 Q0,-45.4 -10.4,-42Z', RED, 1.8, 1);
    inner(circle(0, -52, 2.4), CREAM[0]);
    F('M-8.4,-33 L8.4,-33 L10.4,-19 Q0,-14.6 -10.4,-19Z', RED, 1.6, 0.9);
    wire([-9, -20.4, 0, -17.6, 9, -20.4], CREAM[0], 1.2);
    for (const s of [-1, 1]) wire([s * 5.6, -39.4, s * 3.8, -38.6, s * 2, -39.4], '#554a60', 1.2);
    wire([-1.6, -35.2, 0, -34.6, 1.6, -35.2], '#554a60', 1);
    inner(circle(0, -14, 2.8, 2), mix(STONE[0], STONE[2], 0.5));
  },
};

// ======== 祭りと正月 ========

const kanjiTaru = (x: number, y: number, s: string, col: string): void => {
  // 菰を巻いた樽。w30 h28
  F(`M${x - 14},${y - 27} C${x - 16.4},${y - 18} ${x - 16.4},${y - 9} ${x - 14},${y} L${x + 14},${y} C${x + 16.4},${y - 9} ${x + 16.4},${y - 18} ${x + 14},${y - 27}Z`, CREAM, 2.8, 1.3);
  if (pen.edge > 0) return;
  for (let i = 0; i < 5; i++) wire([x - 13 + i * 6.5, y - 25, x - 14 + i * 7, y - 13, x - 13 + i * 6.5, y - 2], fade(CREAM[1], 0.6), 0.8);
  inner(circle(x, y - 13.6, 9.2), col);
  word(s, x, y - 13.4, 11.4, '#fdf3dd');
  for (const u of [y - 25, y - 3.4]) rope(sagPts(x - 15, u, x + 15, u, 1.4, 10), 3.4, { base: STRAW[0], dark: STRAW[1], light: STRAW[2] });
  B(x - 13.6, y - 30, 27.2, 4.4, 1.6, WOOD, 1.1, 0.7);
};
const taru: Kind = {
  box: [-38, -66, 38, 4], text: true,
  bake: () => {
    kanjiTaru(-16.4, 0, '結', '#a5544c');
    kanjiTaru(16.4, 0, '縁', '#5a719b');
    kanjiTaru(0, -30, '祝', '#a5544c');
  },
};
const tawara: Kind = {
  box: [-42, -62, 42, 4],
  bake: () => {
    for (const [x, y] of [[-17.6, -16], [17.6, -16], [0, -45]]) {
      F(circle(x, y, 17, 15.6), STRAW, 3, 1.5);
      if (pen.edge > 0) continue;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + 0.1;
        wire([x + cos(a) * 5, y + sin(a) * 4.6, x + cos(a) * 14.6, y + sin(a) * 13.4], i % 2 ? STRAW[1] : fade(STRAW[2], 0.9), 1);
      }
      pen.c.strokeStyle = STRAW[1];
      pen.c.lineWidth = 1.8;
      pen.c.stroke(circle(x, y, 11.4, 10.4));
      inner(circle(x + 0.6, y + 0.8, 5), STRAW[1]);
      inner(circle(x, y, 4.6), STRAW[2]);
      inner(circle(x, y, 1.9), STRAW[1]);
      wire([x - 16, y - 5, x - 13, y + 3], '#a5544c', 1.4);
    }
  },
};
const daru = (x: number, r: number, c: Col, mood: number): void => {
  const q = pen.c;
  q.save();
  q.translate(x, 0);
  q.scale(r / 14, r / 14);
  F('M0,-27 C9.6,-27 15.4,-20.4 15.4,-11.6 C15.4,-3 10,0.4 0,0.4 C-10,0.4 -15.4,-3 -15.4,-11.6 C-15.4,-20.4 -9.6,-27 0,-27Z', c, 3, 1.5);
  I('M0,-23.4 C6.6,-23.4 10.4,-20 10.2,-15.4 C10,-11 5,-9.6 0,-9.6 C-5,-9.6 -10,-11 -10.2,-15.4 C-10.4,-20 -6.6,-23.4 0,-23.4Z', '#efdcc4');
  for (const s of [-1, 1]) {
    I(`M${s * 1.4},-19 C${s * 3},-22.4 ${s * 7},-22.4 ${s * 9},-19.4 C${s * 6},-20 ${s * 4},-19 ${s * 1.4},-19Z`, '#4a3a44');
    inner(circle(s * 4.4, -16, 2.6), '#fffaf0');
    if (s < 0 || mood) inner(circle(s * 4.2, -15.9, 1.4), '#3a2c38');
  }
  wire([-3.4, -11.6, 0, -12.6, 3.4, -11.6], '#4a3a44', 1.2);
  for (const s of [-1, 1]) wire([s * 6, -4.4, s * 9, -7, s * 12.4, -8.4], GOLD[0], 1.5);
  wire([-3, -3.4, 0, -6.4, 3, -3.4], GOLD[0], 1.5);
  q.restore();
};
const daruma: Kind = {
  box: [-34, -36, 34, 4],
  bake: () => {
    daru(18, 9.6, ['#d2ac5f', '#94703c', '#f0d99f'], 0);
    daru(-19, 10.4, CREAM, 0);
    daru(0, 14, ['#7f4458', '#54293f', '#b07a88'], 1);
  },
};
const kazaguruma: Kind = {
  box: [-26, -84, 26, 4],
  bake: () => {
    B(-1.8, -50, 3.6, 50, 0.8, OLD, 1, 0.6);
    F('M-7,0.4 L-4,-5 L4,-5 L7,0.4Z', OLD, 1.2, 0.7);
    for (const [x, y] of [[-14, -60], [14, -56], [0, -76], [-11, -40], [12, -36]]) wire([0, y + 24, x, y], '#c9b79a', 1.3);
    // 藁の束
    F('M-7.6,-54 C-9,-46 -9,-30 -7.6,-22 L7.6,-22 C9,-30 9,-46 7.6,-54Z', STRAW, 2.2, 1.1);
    for (const y of [-49, -38, -27]) B(-8.8, y, 17.6, 3, 1.2, [STRAW[1], '#64493a', STRAW[0]], 0.9, 0.6);
  },
  live: (c, x, y, t) => {
    const g = c.globalAlpha;
    c.globalAlpha = g * 0.94;
    for (const [i, [px, py, r]] of ([[-14, -60, 0.72], [14, -56, 0.72], [0, -76, 0.86], [-11, -40, 0.6], [12, -36, 0.6]] as const).entries()) {
      const v = (1.5 + sin(t * 0.7 + i) * 0.8) * (i % 2 ? -1 : 1);
      putAt(c, pinwheel(i % 3), x + px, y + py, t * v, r);
      c.fillStyle = '#7a5a48';
      c.beginPath();
      c.arc(x + px, y + py, 1.7 * r, 0, TAU);
      c.fill();
    }
    c.globalAlpha = g;
  },
};
const usu: Kind = {
  box: [-34, -52, 38, 4],
  bake: () => {
    F('M12,-22 L30,-47 L33,-45 L16,-20Z', WOOD, 1.2, 0.8);
    F('M21,-44 L31,-52 L38,-44 L28,-36Z', OLD, 1.8, 1);
    F('M-20,-27 L20,-27 C21,-17 13,-14 15,0.4 L-15,0.4 C-13,-14 -21,-17 -20,-27Z', WOOD, 3, 1.4);
    grain(-14, -24, 28, 22, fade(WOOD[1], 0.6), fade(WOOD[2], 0.7), 2, 8);
    F(circle(0, -27, 20, 5), ['#c79a75', '#8c6350', '#e9c8a2'], 1, 0.8);
    F('M-14,-27.4 C-12,-35 -3,-36 2,-33.4 C8,-36 15,-32 14,-27 C8,-24 -8,-24 -14,-27.4Z', CREAM, 1.8, 1.1);
    B(-15.6, -13, 31.2, 3.4, 1, STRAW, 1, 0.6);
  },
};
const kagami: Kind = {
  box: [-24, -50, 24, 4],
  bake: () => {
    F('M-14,0.4 L-11,-14 L11,-14 L14,0.4Z', ['#dcc09a', '#a88768', '#f5e2c3'], 2, 1.1);
    inner(circle(0, -6.6, 4, 3.4), '#7a5a4c');
    B(-20, -18, 40, 5, 0.8, ['#e4caa6', '#ad8c6b', '#faead0'], 1.3, 0.8);
    I('M-15,-18.4 L15,-18.4 L11,-12 L0,-9 L-11,-12Z', '#f8efe2');
    wire([-14, -17.6, -10.6, -12.6, 0, -9.8, 10.6, -12.6, 14, -17.6], '#b8625a', 1.2);
    F(circle(0, -23, 14.6, 6.6), CREAM, 2, 1.2);
    F(circle(0, -31.4, 10.4, 5.2), CREAM, 1.7, 1);
    F(circle(0, -39.4, 5, 4.6), ['#dd9a52', '#a4633c', '#f8cc93'], 1.4, 0.9);
    blade(1, -43.6, 9, -0.5, 2.4, LEAF, 0);
    blade(0, -43.6, 7, -2.7, 2, LEAF, 1);
  },
};
const kadomatsu: Kind = {
  box: [-28, -80, 28, 4],
  bake: () => {
    for (const [x, h, w] of [[-9, 58, 9], [9, 52, 9], [0, 72, 10]]) {
      F(`M${x - w / 2},0 L${x - w / 2},${-h + w * 1.1} L${x + w / 2},${-h} L${x + w / 2},0Z`, BAMB, 2, 1.1);
      F(`M${x - w / 2},${-h + w * 1.1} L${x + w / 2},${-h} C${x + w / 2 + 0.6},${-h + w * 0.8} ${x - w * 0.1},${-h + w * 1.5} ${x - w / 2},${-h + w * 1.1}Z`, ['#e9e3b4', '#b3ad78', '#fbf8dc'], 0.9, 0.6);
      inner(rr(x - w / 2, -h * 0.58, w, 1.6, 0), BAMB[1]);
      inner(rr(x - w / 2, -h * 0.58 - 1.5, w, 1.4, 0), BAMB[2]);
    }
    for (let i = 0; i < 22; i++) blade(-15 + hash(i, 1) * 30, -18 - hash(i, 2) * 8, 13 + hash(i, 3) * 6, -Math.PI / 2 + (hash(i, 4) - 0.5) * 2.4, 1.3, PINE, i);
    for (const [x, y] of [[-14, -28], [-10.6, -31], [-13, -33.4], [14, -27], [15.6, -31]]) inner(circle(x, y, 2.2), '#b8625a');
    F('M-15,0.4 L-14,-20 L14,-20 L15,0.4Z', STRAW, 2.6, 1.3);
    for (let i = 0; i < 8; i++) wire([-12 + i * 3.4, -18, -12.6 + i * 3.6, -1], fade(STRAW[1], 0.7), 0.8);
    for (const y of [-16, -5]) rope(sagPts(-15, y, 15, y, 1, 10), 3.4, { base: CREAM[0], dark: STRAW[1], light: CREAM[2] });
  },
};
const taiko: Kind = {
  box: [-36, -72, 36, 4],
  bake: () => {
    for (const s of [-1, 1]) F(`M${s * 31},0.4 L${s * 23},0.4 L${s * 18},-56 L${s * 24},-56Z`, OLD, 1.8, 1);
    B(-29, -12, 58, 5, 1, OLD, 1.4, 0.8);
    F('M-28,-56 Q0,-72 28,-56 L26,-51 Q0,-65 -26,-51Z', RED, 1.8, 1);
    F(circle(0, -37, 23), RED, 3, 1.5);
    F(circle(0, -37, 18.4), CREAM, 2, 1.1);
    if (pen.edge > 0) return;
    for (let i = 0; i < 18; i++) stud(cos((i / 18) * TAU) * 20.7, -37 + sin((i / 18) * TAU) * 20.7, 1.3, GOLD[0], GOLD[1], GOLD[2]);
    const c = pen.c;
    c.save();
    c.translate(0, -37);
    c.scale(1.18, 1.18);
    inner(crestPath(8), '#5a4a5e');
    c.restore();
  },
};
const kasa: Kind = {
  box: [-56, -108, 56, 4],
  bake: (v) => {
    const c: Col = v ? BLUE : RED;
    B(-1.8, -98, 3.6, 98, 0.8, OLD, 1.1, 0.7);
    F('M-7,0.4 L-4,-6 L4,-6 L7,0.4Z', STONE, 1.4, 0.8);
    // 傘。骨ごとに色が切り替わる
    const p = new Path2D('M-52,-74 C-42,-94 -18,-103 0,-103 C18,-103 42,-94 52,-74 C44,-77 38,-77 31,-73.6 C24,-77 17,-77 10,-73.4 C4,-76.4 -4,-76.4 -10,-73.4 C-17,-77 -24,-77 -31,-73.6 C-38,-77 -44,-77 -52,-74Z');
    F(p, c, 3.4, 1.6);
    if (pen.edge === 0) {
      pen.c.save();
      pen.c.clip(p);
      inner(new Path2D('M-60,-83 C-40,-95 40,-95 60,-83 L60,-77 C40,-89 -40,-89 -60,-77Z'), CREAM[0]);
      for (const x of [-31, -10, 10, 31]) wire([0, -103, x * 0.62, -92, x, -73], fade(c[1], 0.75), 1.1);
      inner(new Path2D('M4,-104 C24,-101 44,-90 54,-72 L24,-72 C20,-88 14,-97 4,-104Z'), fade(c[1], 0.32));
      pen.c.restore();
    }
    F('M-3,-102 L0,-108 L3,-102Z', INK, 1, 0.6);
    // 緋毛氈の縁台と団子
    for (const x of [-26, 22]) B(x + 4, -13, 4.4, 13, 0.6, OLD, 1, 0.6);
    B(-28, -18, 62, 7, 1, c, 1.8, 1);
    inner(rr(-28, -12.6, 62, 1.4, 0), CREAM[0]);
    B(8, -21, 15, 3, 1.2, WOOD, 0.9, 0.6);
    wire([9, -23.6, 22, -23.6], '#c9b79a', 1);
    for (const [x, q] of [[11, '#dfb0ba'], [15, '#f7efe0'], [19, '#a9bf8c']] as const) inner(circle(x, -23.6, 2.3), q);
    F('M-14,-26 L-5,-26 L-6.4,-18 L-12.6,-18Z', BLUE, 1.1, 0.7);
  },
};
const FISH = ['#d98a5a', '#e6b9a8'] as const;
const kingyo: Kind = {
  box: [-28, -62, 28, 4],
  bake: () => {
    for (const s of [-1, 1]) F(`M${s * 18},0.4 L${s * 13},0.4 L${s * 12},-18 L${s * 16},-18Z`, OLD, 1.2, 0.7);
    B(-21, -22, 42, 5, 1.2, OLD, 1.4, 0.8);
    inner(circle(0, -39, 18.4, 17), 'rgba(226,242,246,.5)');
    I('M-17.4,-43 Q-9,-45.4 0,-43 Q9,-40.6 17.4,-43 C19.6,-33 12,-22 0,-22 C-12,-22 -19.6,-33 -17.4,-43Z', 'rgba(120,176,198,.6)');
    for (const [x, y, r] of [[-7, -24, 2.4], [-2, -23.6, 2], [3, -24, 2.6], [8, -25, 2]]) inner(circle(x, y, r, r * 0.7), '#a79a9c');
    blade(9, -24, 13, -1.9, 1.6, LEAF, 0);
    blade(9, -24, 16, -1.45, 1.6, LEAF, 1);
  },
  live: (c, x, y, t) => {
    for (const i of [0, 1]) {
      const a = t * (0.6 + i * 0.25) + i * 2.6;
      const s = sin(a) > 0 ? -1 : 1;
      const px = x + cos(a) * 8.4;
      const py = y - 34 + i * 5 + sin(a * 1.7) * 2.4;
      const w = sin(t * 9 + i) * 1.6;
      c.fillStyle = FISH[i];
      c.beginPath();
      c.ellipse(px, py, 4.2, 2.5, 0, 0, TAU);
      c.moveTo(px - s * 3, py);
      c.lineTo(px - s * 8.4, py - 3 + w);
      c.lineTo(px - s * 6.4, py + w * 0.5);
      c.lineTo(px - s * 8.4, py + 3 + w);
      c.fill();
      c.fillStyle = '#3a2c38';
      c.beginPath();
      c.arc(px + s * 2.4, py - 0.6, 0.6, 0, TAU);
      c.fill();
    }
    put(c, bk('bowl', -24, -62, 24, -18, () => {
      // 手前のガラスの光と、波打つ口
      const g = pen.c;
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 1.4;
      g.stroke(circle(0, -39, 18.4, 17));
      F('M-15,-55 Q-11,-59 -7.4,-55.6 Q-3.6,-59 0,-55.6 Q3.6,-59 7.4,-55.6 Q11,-59 15,-55 Q8,-51.6 0,-51.6 Q-8,-51.6 -15,-55Z', ['#a9cfdf', '#7aa6bd', '#e8f8fc'], 1, 0.7);
      I('M-13,-45 C-15,-38 -13,-31 -9,-28 C-11,-33 -11.6,-39 -10,-45Z', 'rgba(255,255,255,.7)');
    }, { shadow: 0, tone: undefined }), x, y);
  },
};
const YATAI = ['たこやき', 'りんごあめ', 'わたがし', 'おめん'];
const yatai: Kind = {
  box: [-66, -104, 66, 4], text: true,
  bake: (v, _w, s) => {
    const c = ([RED, BLUE, PLUM, LEAF] as Col[])[v % 4];
    for (const q of [-1, 1]) B(q * 52 - 2.4, -86, 4.8, 86, 0.8, WOOD, 1.3, 0.8);
    // 奥の棚
    inner(rr(-50, -70, 100, 36, 0), '#5b4552');
    inner(rr(-50, -53, 100, 2.4, 0), '#806474');
    for (let i = 0; i < 8; i++) {
      const x = -43 + i * 12.4;
      const q = ([['#d9a46a', '#c47d58'], ['#c0605a', '#d98a78'], ['#eddde4', '#d5b7c8'], ['#e6cf9a', '#b98a8a']] as const)[v % 4][i % 2];
      if (v % 4 === 1) wire([x, -53, x, -58], '#d9c4a4', 1.2);
      inner(circle(x, v % 4 === 1 ? -61 : -58.6, v % 4 === 2 ? 5.6 : 4.4), q);
      inner(circle(x - 1.4, v % 4 === 1 ? -62.6 : -60, 1.4), fade('#fffaf0', 0.7));
    }
    B(-56, -36, 112, 7, 1, WOOD, 1.8, 1);
    B(-53, -30, 106, 28, 1, OLD, 2.6, 1.2);
    inner(rr(-49, -27, 98, 20, 1), c[1]);
    if (pen.edge === 0) {
      pen.c.fillStyle = pattern(pen.c, 'ichimatsu', fade(c[0], 0.8), 0.7);
      pen.c.fillRect(-49, -27, 98, 20);
    }
    for (let i = 0; i < 8; i++) {
      const x0 = -62 + i * 15.5;
      F(`M${x0},-84 L${x0 + 15.5},-84 L${x0 + 15.5},-72 Q${x0 + 7.75},-64 ${x0},-72Z`, i % 2 ? CREAM : c, 1.8, 0.9);
    }
    F('M-64,-83 L64,-83 L57,-94 L-57,-94Z', INK, 2, 1);
    const name = s || YATAI[v % 4];
    B(-34, -101, 68, 17, 3, ['#e8d3a4', '#b29262', '#fbeecb'], 1.7, 1);
    if (pen.edge === 0) text(pen.c, name, 0, -92.4, { size: 12.4, max: 60, font: 'head', align: 'center', base: 'middle', color: '#6b3a35' });
  },
  live: (c, x, y, t) => {
    for (const s of [-1, 1]) {
      if (gloom) glowAt(c, '#ffb85c', x + s * 45, y - 52, 40, 0.5 + gloom);
      putAt(c, paper(0, 13, 16, ''), x + s * 46, y - 66, sin(t * 1.5 + s) * 0.07);
    }
  },
};
const koi: Kind = {
  box: [-10, -172, 12, 4],
  bake: () => {
    F('M-6,0.4 L-3.6,-7 L3.6,-7 L6,0.4Z', STONE, 1.5, 0.8);
    B(-1.8, -162, 3.6, 160, 1, WOOD, 1.1, 0.7);
    F(circle(0, -165, 4.4), GOLD, 1.4, 0.9);
  },
  live: (c, x, y, t) => {
    for (const [i, [dy, L, col]] of ([[-152, 66, INK], [-124, 56, ['#b4706a', '#824a52', '#dba59a'] as Col], [-101, 44, BLUE]] as const).entries()) {
      const s = bk('koi' + i, 0, -13, L + 2, 13, () => {
        const p = new Path2D(`M0,-8 C${L * 0.3},-13 ${L * 0.62},-9 ${L * 0.76},-3.6 L${L},-10 L${L * 0.92},0 L${L},10 L${L * 0.76},3.6 C${L * 0.62},9 ${L * 0.3},13 0,8Z`);
        F(p, col, 2.4, 1.1);
        if (pen.edge > 0) return;
        pen.c.save();
        pen.c.clip(p);
        for (let a = 0; a < 5; a++)
          for (let b = -2; b < 3; b++) {
            pen.c.strokeStyle = fade(CREAM[2], 0.8);
            pen.c.lineWidth = 1.1;
            pen.c.beginPath();
            pen.c.arc(L * 0.3 + a * L * 0.1 + (b & 1) * L * 0.05, b * 4.6, L * 0.06, -1.3, 1.3);
            pen.c.stroke();
          }
        pen.c.restore();
        inner(circle(L * 0.12, -2, 4.4), CREAM[2]);
        inner(circle(L * 0.12, -2, 2.2), '#3a2c38');
        inner(rr(0, -8, 2.4, 16, 1), CREAM[0]);
      });
      // 風にうねる。縦の帯に切って上下にずらす
      const n = 16;
      const q = s.cv.width / n;
      for (let j = 0; j < n; j++) {
        const u = j / n;
        c.drawImage(s.cv, j * q, 0, q, s.cv.height, x + 2 + u * s.w, y + dy + s.y + sin(t * 3 - u * 5 + i) * 4.4 * u + u * u * 9, s.w / n + 0.35, s.h);
      }
    }
  },
};
const tako: Kind = {
  live: (c, x, y, t, v) => {
    const a = sin(t * 1.1) * 0.12 - 0.12;
    const px = x + sin(t * 0.7) * 7;
    const py = y - 16 + sin(t * 1.3) * 5;
    c.strokeStyle = 'rgba(120,98,108,.7)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(px, py + 6);
    c.quadraticCurveTo(px - 24, py + 74, px - 96, py + 128);
    c.stroke();
    // しっぽ
    for (const s of [-1, 1]) {
      c.strokeStyle = s > 0 ? '#d8c3a2' : '#c49a94';
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(px + s * 9 + sin(t * 3 - i * 0.7 + s) * i * 1.3 - a * 60, py + 20 + i * 5.4);
      c.stroke();
    }
    putAt(c, bk('tako' + v, -24, -30, 24, 30, () => {
      B(-18, -23, 36, 46, 1, CREAM, 2.4, 1.2);
      if (pen.edge > 0) return;
      const q = v ? BLUE : RED;
      inner(rr(-16, -21, 32, 7, 0), q[0]);
      inner(rr(-16, 14, 32, 7, 0), q[0]);
      word(v ? '跳' : '龍', 0, 0, 25, '#4a3a44');
      wire([-18, -23, 18, 23], fade('#8d6c41', 0.45), 1);
      wire([18, -23, -18, 23], fade('#8d6c41', 0.45), 1);
    }, { text: true }), px, py, a);
  },
};
const noren: Kind = {
  hang: true, wide: true, text: true,
  live: (c, x, y, t, v, w, s) => {
    const n = Math.max(2, Math.round(w / 22));
    const q = w / n;
    for (let i = 0; i < n; i++)
      putAt(c, bk(`noren${v}/${Math.round(q)}/${s ? ([...s][i] ?? '') : i % 2}`, -q / 2 - 2, -2, q / 2 + 2, 42, () => {
        const col = ([BLUE, RED, INK, PLUM] as Col[])[v % 4];
        B(-q / 2 + 0.5, 0, q - 1, 37, 0.8, col, 2, 1);
        if (pen.edge > 0) return;
        inner(rr(-q / 2 + 0.5, 32, q - 1, 2, 0), fade(CREAM[0], 0.7));
        const g = s ? ([...s][i] ?? '') : '';
        if (g) word(g, 0, 17, 15, CREAM[2]);
        else if (!s && i % 2) {
          pen.c.save();
          pen.c.translate(0, 17);
          pen.c.scale(0.7, 0.7);
          inner(crestPath([7, 4, 1, 3][v % 4]), CREAM[0]);
          pen.c.restore();
        }
      }, { text: true }), x - w / 2 + (i + 0.5) * q, y + 5, sin(t * 1.5 + i * 0.8) * 0.05);
    put(c, bk('noren-bar' + w, -w / 2 - 6, -3, w / 2 + 6, 6, () => B(-w / 2 - 4, 0, w + 8, 4, 2, WOOD, 1.1, 0.7)), x, y + 2);
  },
};
const furin: Kind = {
  hang: true,
  live: (c, x, y, t, v) => {
    const a = sin(t * 1.9 + x) * 0.1;
    c.strokeStyle = '#8a7a80';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + 10);
    c.stroke();
    putAt(c, bk('furin-tag' + v, -8, -2, 8, 42, () => {
      wire([0, 0, 0, 14], '#8a7a80', 1);
      const col = ([BLUE, PINK, LEAF] as Col[])[v % 3];
      B(-4.6, 14, 9.2, 24, 0.8, CREAM, 1.3, 0.8);
      inner(rr(-4.6, 32, 9.2, 3.4, 0), col[0]);
      inner(circle(0, 23, 2.6), col[0]);
    }), x, y + 20, a * 1.9 + sin(t * 3.3) * 0.05);
    putAt(c, bk('furin' + v, -13, -2, 13, 24, () => {
      const col = ([BLUE, PINK, LEAF] as Col[])[v % 3];
      I('M-10,16 C-13,4 -7,0 0,0 C7,0 13,4 10,16 Q0,20 -10,16Z', 'rgba(222,240,246,.75)');
      I('M-10.4,14 Q0,19 10.4,14 L10,16.4 Q0,20.6 -10,16.4Z', col[0]);
      inner(circle(4, 8.6, 2.8, 2), col[0]);
      inner(circle(-3, 11, 2, 1.5), col[1]);
      I('M-7.6,12 C-9,6 -6.4,2.8 -3,2 C-5.6,5 -6,8 -5.4,12Z', 'rgba(255,255,255,.9)');
      stud(0, 0.6, 1.8, col[0], col[1], col[2]);
    }), x, y + 9, a);
  },
};
const suzu: Kind = {
  hang: true,
  live: (c, x, y, t) => {
    const a = sin(t * 1.1 + x) * 0.045;
    putAt(c, bk('suzu', -14, -4, 14, 118, () => {
      // 紅白の鈴緒
      const p = sagPts(0, 26, 0, 96, 0, 12);
      rope(p, 8, { base: CREAM[0], dark: RED[1], light: CREAM[2] });
      for (let i = 0; i < 6; i++) blade(0, 94, 21, Math.PI / 2 + (i - 2.5) * 0.17, 2.4, i % 2 ? RED : CREAM, 0);
      B(-5, 90, 10, 6, 2, GOLD, 1.2, 0.8);
      F(circle(0, 14, 12.4), GOLD, 3, 1.5);
      inner(rr(-12.6, 12.4, 25.2, 3, 1.4), GOLD[1]);
      inner(rr(-7, 19.4, 14, 2, 1), '#5a3f34');
      inner(circle(-6, 19, 2), '#5a3f34');
      inner(circle(6, 19, 2), '#5a3f34');
      B(-3, -3, 6, 6, 1.6, GOLD, 1, 0.6);
    }), x, y + 3, a);
  },
};

// ======== 暮らしの道具 ========

const JAR: readonly Col[] = [['#8a7266', '#594750', '#b9a092'], ['#7e97a4', '#546b7c', '#b9cdd4'], ['#b28a5e', '#775545', '#ddbb8c']];
const tsubo: Kind = {
  box: [-36, -46, 36, 4],
  bake: () => {
    for (const [x, s, i] of [[17, 0.86, 1], [-17, 1, 0], [3, 0.62, 2]] as const) {
      const c = pen.c;
      c.save();
      c.translate(x, 0);
      c.scale(s, s);
      F('M-9,0.4 C-17,-8 -18,-24 -8,-32 L-8.6,-37 L8.6,-37 L8,-32 C18,-24 17,-8 9,0.4Z', JAR[i], 3.2, 1.6);
      if (pen.edge === 0) {
        // 上からかけた釉薬の垂れ
        I('M-13,-22 C-14,-27 -11,-31 -8,-32 L-8.6,-37 L8.6,-37 L8,-32 C11,-31 14,-27 13,-22 q-1.6,3 -3,0 t-4,2 t-4,4 t-4,-5 t-4,2 t-4,-2Z', fade(JAR[i][2], 0.7));
      }
      B(-10, -39.4, 20, 4.4, 2, JAR[i], 1.3, 0.9);
      c.restore();
    }
  },
};
const kama: Kind = {
  box: [-40, -66, 40, 4],
  bake: () => {
    F('M-34,0.4 C-36,-16 -33,-29 -28,-32 L28,-32 C33,-29 36,-16 34,0.4Z', ['#c2a184', '#8a6a5c', '#e6ccb0'], 3.6, 1.7);
    I('M-13,0 L-13,-12 C-13,-21 13,-21 13,-12 L13,0Z', '#3a2530');
    for (const [x, y] of [[-25, -10], [24, -20], [-22, -23]]) wire([x - 3, y, x + 1, y + 3, x + 4, y], fade('#8a6a5c', 0.8), 1.1);
    B(-25, -37, 50, 6.4, 2.4, INK, 1.6, 0.9);
    F('M-19,-37 C-20,-47 20,-47 19,-37Z', INK, 2, 1);
    B(-18, -49.6, 36, 6, 1.6, WOOD, 1.5, 0.9);
    for (const x of [-8, 8]) B(x - 2, -55, 4, 6.4, 0.8, WOOD, 1, 0.6);
    B(-12, -57.4, 24, 3.6, 1, WOOD, 1, 0.6);
  },
  live: (c, x, y, t) => {
    glowAt(c, '#ff9d2e', x, y - 5, 25 + sin(t * 9) * 1.4, 0.55);
    for (const s of [-1, 0, 1]) flame(c, x + s * 6, y, s ? 9 : 13, t + s * 2, FIRE.warm, s);
    for (let i = 0; i < 3; i++) {
      const q = (t * 0.3 + i / 3) % 1;
      c.fillStyle = `rgba(255,250,238,${0.42 * sin(q * Math.PI)})`;
      c.beginPath();
      c.arc(x + sin(t * 1.2 + i * 2) * 7 + (i - 1) * 7, y - 58 - q * 34, 5 + q * 8, 0, TAU);
      c.fill();
    }
  },
};
const andon: Kind = {
  box: [-16, -50, 16, 4],
  bake: () => {
    B(-12, -3.4, 24, 3.8, 1, OLD, 1.1, 0.7);
    for (const s of [-1, 1]) B(s * 9.4 - 1.4, -44, 2.8, 42, 0.6, OLD, 0.9, 0.6);
    B(-8.6, -41, 17.2, 28, 0.6, ['#f3dfb0', '#c9a771', '#fff6da'], 1.8, 1);
    inner(circle(0, -26, 6, 9), '#fff2c2');
    for (const y of [-34, -21]) inner(rr(-8.6, y, 17.2, 1.1, 0), OLD[0]);
    inner(rr(-0.6, -41, 1.2, 28, 0), OLD[0]);
    B(-11.4, -46, 22.8, 4, 1, OLD, 1.1, 0.7);
    B(-5, -49, 10, 3.4, 1.4, OLD, 0.9, 0.6);
  },
  pre: (c, x, y, t) => glowAt(c, '#ffd27a', x, y - 27, 36 + sin(t * 3) * 1.4, gloom ? 0.6 + gloom : 0.35),
};
const byobu: Kind = {
  box: [-50, -66, 50, 4],
  bake: () => {
    for (let i = 0; i < 4; i++) {
      const x = -44 + i * 22;
      const a = i % 2 ? 5 : 0;
      const b = i % 2 ? 0 : 5;
      const p = poly(x, -58 + a, x + 22, -58 + b, x + 22, -b, x, -a);
      F(p, INK, 1.2, 0.8);
      const g = poly(x + 2, -55.6 + a, x + 20, -55.6 + b, x + 20, -2.6 - b, x + 2, -2.6 - a);
      inner(g, i % 2 ? '#c69f58' : '#dbb970');
      if (pen.edge > 0) continue;
      pen.c.save();
      pen.c.clip(g);
      // 四曲にまたがる松と波
      F('M-60,-8 C-40,-18 -30,-6 -14,-14 C2,-22 16,-10 30,-16 C40,-20 50,-14 60,-18 L60,10 L-60,10Z', BLUE, 1.4, 1);
      wire([-36, -10, -28, -28, -32, -40, -20, -50], '#6b5050', 3.4);
      for (const [cx, cy, r] of [[-34, -42, 11], [-18, -50, 11], [-20, -32, 9]]) F(circle(cx, cy, r, r * 0.5), PINE, 1.6, 0.9);
      F(circle(22, -42, 8), ['#c27a62', '#965450', '#e3a98a'], 1.4, 0.8);
      for (const [cx, cy, r] of [[4, -36, 7], [12, -33, 6], [34, -28, 8]]) inner(circle(cx, cy, r, r * 0.34), fade('#fbf0d2', 0.75));
      if (i % 2) {
        pen.c.fillStyle = 'rgba(60,36,50,.16)';
        pen.c.fillRect(x, -70, 22, 80);
      }
      pen.c.restore();
    }
  },
};
const gearSpr = (r: number, c: Col, key: string): Spr =>
  bk('gear' + key, -r - 3, -r - 3, r + 3, r + 3, () => {
    const n = Math.round(r * 0.62);
    const p = new Path2D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const s = TAU / n;
      for (const [u, q] of [[0, 0.82], [0.12, 1], [0.44, 1], [0.56, 0.82]] as const) p.lineTo(cos(a + s * u) * r * q, sin(a + s * u) * r * q);
    }
    p.closePath();
    inner(p, c[1]);
    inner(circle(0, 0, r * 0.76), c[0]);
    inner(circle(0, 0, r * 0.6), c[1]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      inner(poly(cos(a - 0.5) * r * 0.2, sin(a - 0.5) * r * 0.2, cos(a - 0.14) * r * 0.66, sin(a - 0.14) * r * 0.66, cos(a + 0.14) * r * 0.66, sin(a + 0.14) * r * 0.66, cos(a + 0.5) * r * 0.2, sin(a + 0.5) * r * 0.2), c[0]);
    }
    inner(circle(0, 0, r * 0.25), c[2]);
    inner(circle(0, 0, r * 0.12), c[1]);
  });
const IRON: Col = ['#75818f', '#4b5563', '#a9b6c3'];
const COPPER: Col = ['#b07e58', '#744f42', '#d9ab82'];
const haguruma: Kind = {
  box: [-44, -78, 44, 4],
  bake: () => {
    F('M-12,0.4 L-6,-44 L6,-44 L12,0.4Z', IRON, 2.4, 1.2);
    B(-30, -6, 60, 6.4, 1.2, IRON, 1.6, 0.9);
    F('M14,0.4 L18,-22 L25,-22 L29,0.4Z', IRON, 1.6, 0.9);
  },
  live: (c, x, y, t) => {
    const a = t * 0.7;
    putAt(c, gearSpr(27, IRON, 'a'), x, y - 46, a);
    putAt(c, gearSpr(15, COPPER, 'b'), x + 27, y - 16.4, -a * (27 / 15) + 0.2);
    putAt(c, gearSpr(12, COPPER, 'c'), x - 29, y - 71, -a * (27 / 12) + 0.1);
  },
};
const kanatoko: Kind = {
  box: [-34, -46, 34, 4],
  bake: () => {
    F('M-19,0.4 L-16,-17 L16,-17 L19,0.4Z', OLD, 2.4, 1.2);
    for (const x of [-9, 0, 9]) wire([x, -15, x * 1.1, -2], OLD[1], 1.1);
    B(-17.4, -12, 34.8, 3, 0.6, IRON, 0.9, 0.6);
    F('M-29,-33 L20,-33 L20,-26 C12,-26 9,-24 9,-20 L12,-16 L-10,-16 L-7,-20 C-7,-24 -12,-27 -29,-33Z', IRON, 2, 1.1);
    inner(rr(-22, -33, 42, 1.8, 0), IRON[2]);
    // のせてある赤い鉄と槌
    B(-8, -36.4, 16, 3.6, 1, ['#d98a4e', '#a4523c', '#f8d08c'], 0.9, 0.7);
    F('M10,-39 L31,-43.6 L31.8,-40.8 L11,-36Z', WOOD, 1, 0.6);
    F('M4,-44 L13,-46 L15.4,-35.4 L6.6,-33.4Z', IRON, 1.5, 0.9);
  },
};
const fude: Kind = {
  box: [-36, -86, 40, 4],
  bake: () => {
    // 硯と、筆立てに挿した大筆
    B(-31, -8, 34, 8.4, 2, INK, 1.8, 1);
    inner(rr(-27, -7, 26, 3.4, 1.6), '#2c2534');
    inner(circle(-20, -5.6, 5, 1.2), '#6b6078');
    for (const [x, a, h, c] of [[12, -0.16, 62, WOOD], [19, 0.1, 74, RED], [25, 0.3, 58, BAMB]] as const) {
      const g = pen.c;
      g.save();
      g.translate(x, -14);
      g.rotate(a);
      B(-2, -h + 18, 4, h - 18, 1, c as Col, 1.1, 0.7);
      F(`M-3.6,${-h + 19} C-6.4,${-h + 11} -2.4,${-h + 6} 0,${-h - 2} C2.4,${-h + 6} 6.4,${-h + 11} 3.6,${-h + 19}Z`, CREAM, 1.5, 0.8);
      I(`M-3.4,${-h + 8.4} C-1.6,${-h + 4} -0.8,${-h + 2} 0,${-h - 2} C0.8,${-h + 2} 1.6,${-h + 4} 3.4,${-h + 8.4} Q0,${-h + 11} -3.4,${-h + 8.4}Z`, '#3a3142');
      B(-3.4, -h + 17.4, 6.8, 3, 0.8, GOLD, 0.8, 0.5);
      g.restore();
    }
    F('M7,0.4 C4,-8 5,-17 8,-22 L30,-22 C33,-17 34,-8 31,0.4Z', ['#e2ddd4', '#a9a3a8', '#fbf8f0'], 2.6, 1.3);
    I('M9,-15 q5,-4 10,0 t10,0 L30,-11 q-5,4 -10,0 t-11,0Z', '#6d6a78');
  },
};
const denchu: Kind = {
  box: [-34, -200, 34, 4],
  bake: () => {
    F('M-4,0.4 L-3,-196 L3,-196 L4.4,0.4Z', OLD, 1.8, 1);
    for (const [y, w] of [[-184, 26], [-166, 21]]) {
      B(-w, y, w * 2, 4.4, 0.8, OLD, 1.3, 0.8);
      for (const x of [-w + 5, -w * 0.42, w * 0.42, w - 5]) {
        B(x - 2.4, y - 6, 4.8, 6, 1.6, CREAM, 1, 0.7);
      }
    }
    // 街灯
    wire([2, -118, 14, -124, 20, -121], INK[0], 2);
    F('M12,-119 C13,-126 27,-126 28,-119Z', INK, 1.2, 0.8);
    inner(circle(20, -117.6, 4.4, 3), '#f6dc9a');
    // 根もとの黄色い帯と貼り紙
    for (let i = 0; i < 3; i++) inner(poly(-4, -4 - i * 11, 4.4, -9 - i * 11, 4.3, -14 - i * 11, -3.9, -9 - i * 11), '#c9a85c');
    B(-5.4, -72, 10.8, 15, 0.8, CREAM, 1.1, 0.7);
    for (const y of [-69, -65.6, -62.2]) inner(rr(-3.4, y, 6.8, 1.3, 0.4), '#a0716a');
  },
  pre: (c, x, y) => {
    if (gloom) glowAt(c, '#ffdf9a', x + 20, y - 112, 46, 0.5 + gloom);
  },
};
const post: Kind = {
  box: [-18, -58, 18, 4],
  bake: () => {
    B(-13, -6, 26, 6.4, 1.6, RED, 1.6, 0.9);
    B(-10.6, -44, 21.2, 39, 1, RED, 3, 1.4);
    F('M-13,-43 C-13,-55 13,-55 13,-43Z', RED, 2.2, 1.2);
    B(-14.4, -45, 28.8, 4.4, 2, RED, 1.4, 0.9);
    inner(rr(-7, -38.4, 14, 3, 1.2), '#3f2a36');
    B(-6, -32, 12, 9.4, 0.8, CREAM, 1.1, 0.7);
    for (const y of [-30, -27]) inner(rr(-4.4, y, 8.8, 1.2, 0.4), '#a0716a');
    inner(rr(-10.6, -14, 21.2, 1.6, 0), RED[1]);
  },
};
const hachi: Kind = {
  box: [-30, -54, 30, 4],
  bake: () => {
    // 朝顔の行灯づくりと、小さな鉢
    for (const x of [-14, -4, 6]) wire([x, -14, x, -46], BAMB[1], 1.3);
    for (const y of [-24, -34, -44]) wire([-15, y, 7, y], BAMB[1], 1.1);
    for (let i = 0; i < 13; i++) blade(-15 + hash(i, 2) * 23, -18 - hash(i, 3) * 28, 8, hash(i, 4) * TAU, 3.4, LEAF, i);
    for (const [x, y, c] of [[-10, -38, BLUE], [2, -29, PLUM], [-4, -46, PINK], [-13, -24, PLUM]] as const) {
      inner(circle(x, y, 5), c[0]);
      inner(circle(x, y, 2.4), CREAM[2]);
      for (let j = 0; j < 5; j++) wire([x, y, x + cos((j / 5) * TAU) * 4.6, y + sin((j / 5) * TAU) * 4.6], fade(CREAM[2], 0.6), 0.9);
    }
    F('M-17,-14 L9,-14 L6,0.4 L-14,0.4Z', ['#b0785c', '#7a4e47', '#dba88a'], 2.4, 1.2);
    B(-19, -17, 30, 5, 1.4, ['#b0785c', '#7a4e47', '#dba88a'], 1.4, 0.9);
    F('M13,-9 L27,-9 L25,0.4 L15,0.4Z', BLUE, 1.6, 0.9);
    for (let i = 0; i < 7; i++) blade(20, -9, 12, -Math.PI / 2 + (i - 3) * 0.36, 1.8, LEAF, i);
  },
};
const saku: Kind = {
  wide: true,
  bake: (_v, w) => {
    const n = Math.max(2, Math.round(w / 11));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      const h = 31 + hash(i, 4) * 4;
      F(`M${x - 3.6},0 L${x - 3.6},${-h + 3} L${x + 3.6},${-h} L${x + 3.6},0Z`, i % 3 ? BAMB : [mix(BAMB[0], BAMB[1], 0.3), BAMB[1], BAMB[0]], 1.7, 1);
      inner(rr(x - 3.6, -h * 0.62, 7.2, 1.2, 0), BAMB[1]);
    }
    for (const y of [-25, -10]) B(-w / 2 - 1, y, w + 2, 4.4, 2, STRAW, 1.3, 0.8);
    for (let i = 0; i < n; i += 2) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      for (const y of [-25, -10]) {
        wire([x - 2.6, y - 0.6, x + 2.6, y + 5], INK[1], 1.4);
        wire([x + 2.6, y - 0.6, x - 2.6, y + 5], INK[1], 1.4);
      }
    }
  },
};
const kumo: Kind = {
  live: (c, x, y, t, v) => {
    putAt(c, bk('kumo' + v, -54, -34, 54, 20, () => {
      const list = v ? [[-22, 0, 12], [-4, -8, 17], [16, -2, 13], [30, 3, 8], [-34, 4, 8]] : [[-28, 0, 14], [-8, -10, 19], [16, -5, 17], [34, 3, 11], [-42, 5, 8]];
      const p = new Path2D();
      p.addPath(rr(-42, 2, 82, 11, 5.5));
      for (const [a, b, r] of list) p.addPath(circle(a, b, r, r * 0.82));
      lump(p, '#f4eeea', '#c9bfd2', '#ffffff', 4.4, 2);
      for (const [a, b, r] of list.slice(0, 3)) inner(circle(a - r * 0.2, b - r * 0.16, r * 0.42, r * 0.28), '#ffffff');
    }), x + sin(t * 0.35 + x) * 9, y - 14 + sin(t * 0.9 + x) * 2.4, 0);
  },
};

const KINDS: Record<string, Kind> = {
  lantern, chochin, ren, nobori, sugi, matsu, sakura: treeKind(0, '#f7d9da'), momiji: treeKind(1, '#e0a064'), ki: treeKind(2), take, taru, tawara, daruma, kazaguruma, komainu, saisen, ema,
  chozu, torii: toriiK, omikuji, iwa, jizo, usu, kagami, kadomatsu, taiko, kasa, kingyo, yatai, koi, tako, noren, furin, suzu, tsubo, kama, andon, byobu, haguruma, kanatoko, fude,
  denchu, post, hachi, saku, shigemi, kusa, susuki, hana, kinoko, kirikabu, kumo,
};
export const DECO_KINDS = Object.keys(KINDS);

export const deco: PropDraw = (c: C2D, e: Ent, d: EntDef, k: PropCtx, layer) => {
  if (layer !== (d.front ? 'front' : 'back')) return;
  const q = KINDS[d.kind] ?? lantern;
  const th = k.theme;
  gloom = th.dark ?? 0;
  skin = th.id;
  tone = fade(th.near, gloom ? 0.2 + gloom * 0.4 : 0.12);
  const v = d.v ?? 0;
  const w = e.w;
  const s = String(d.text ?? '');
  const x = e.x + w / 2;
  // 足元は、文字を置いたマスの下の辺(床の上)。吊る物は上の辺
  const y = q.hang ? e.y : e.y + 32;
  const t = k.time + (e.id % 17) * 0.37;
  const size = d.size ?? 1;
  const flip = !!d.flip && !q.text;
  const m = size !== 1 ? c.getTransform() : null;
  if (m) {
    c.translate(x, y);
    c.scale(size, size);
    c.translate(-x, -y);
  }
  q.pre?.(c, x, y, t, v, w, s);
  if (q.bake) {
    const b = q.box ?? [-w / 2 - 10, -62, w / 2 + 10, 5];
    const [x0, x1] = flip ? [-b[2], -b[0]] : [b[0], b[2]];
    put(c, bk(`${d.kind}/${v}/${q.wide ? w : 0}/${s}${flip ? 'f' : ''}`, x0, b[1], x1, b[3], () => q.bake!(v, w, s), { fx: flip, text: q.text }), x, y);
  }
  q.live?.(c, x, y, t, v, w, s);
  if (m) c.setTransform(m);
};
void tassel;
