// 8章 穴: 白い蔵の並ぶ墨絵の世界。にじんだ山に霞がたなびき、円相(筆で描いた丸)が月のように浮かぶ。
// 白・灰・墨だけで組み、色は薄い朱(日と落款)と、松に差した青緑だけ。
// 漆喰の白壁(穴を撃てる所)と取り違えないよう、背景の壁は紙の白より暗い灰にする。
import { fade, hash, mix } from '../ink.ts';
import { TAU, clamp, curve, dice, lerp, loopX, stamp, swell, wrap } from './kit.ts';
import type { Pt } from './kit.ts';
import { card, eaves, gable, haze, path, shape } from './matsuri.ts';
import type { C2, Roof } from './matsuri.ts';
import type { Scene, SceneLayer } from './types.ts';

const SUMI = '#2a2a33';
const PAPER = '#f3f0e8';
const MIST = '#eeece6';
const SHU = '#c9705a'; // 朱。主役より必ずくすませる
const ROKU = '#6f9a94'; // 青緑

// ---- 筆 ----
/** 筆のひと刷け。毛の1本ずつを細い線で引き、終わりほどかすれさせる。at(t, o) は t=0〜1 の位置で、o は筆の幅の中の位置 -1〜1 */
function fude(c: C2, at: (t: number, o: number) => Pt, hairs: number, w: number, alpha: number, seed: number, dry = 0.5): void {
  c.save();
  c.lineCap = 'butt';
  c.strokeStyle = SUMI;
  const step = 0.025;
  for (let i = 0; i < hairs; i++) {
    const o = ((i + hash(i, seed) * 0.8) / hairs) * 2 - 1;
    const a = alpha * (0.45 + hash(i, seed + 1) * 0.8) * (1 - Math.abs(o) ** 6 * 0.4);
    const t0 = hash(i, seed + 2) * 0.03;
    const t1 = 1 - hash(i, seed + 3) ** 2 * 0.16;
    const load = 1 - hash(i, seed + 4) * dry; // 毛に残った墨。尽きるとかすれる
    c.lineWidth = (w / hairs) * (1.1 + hash(i, seed + 5) * 1.3);
    c.globalAlpha = clamp(a, 0, 1);
    c.beginPath();
    let on = false;
    for (let t = t0, j = 0; t <= t1; t += step, j++) {
      const skip = t > load && hash(i * 31 + (j >> 1), seed + 6) < (t - load) * 1.5;
      const [x, y] = at(t, o);
      if (skip) on = false;
      else if (on) c.lineTo(x, y);
      else {
        c.moveTo(x, y);
        on = true;
      }
    }
    c.stroke();
  }
  c.restore();
}

// ======== 空 ========
const SKY_W = 1360;
const sky: SceneLayer = {
  depth: 0.02,
  w: SKY_W,
  h: 540,
  bottom: 540,
  draw(c, w, h, th) {
    // 和紙を上から順に重ねる。上ほど薄墨を含む
    const cols = [PAPER, mix(PAPER, th.sky[1], 0.6), mix(th.sky[1], th.sky[0], 0.32), mix(th.sky[1], th.sky[0], 0.72), mix(th.sky[0], '#b9b9bf', 0.34)];
    c.fillStyle = cols[0];
    c.fillRect(0, 0, w, h);
    [262, 184, 112, 46].forEach((y, i) => {
      const f = swell(i + 61, [1, 2, 3, 7]);
      const p = path((q) => {
        q.moveTo(-20, -20);
        for (let x = -20; x <= w + 20; x += 7) q.lineTo(x, y + f(x / w) * 20);
        q.lineTo(w + 20, -20);
        q.closePath();
      });
      card(c, p, cols[i + 1], { drop: fade(SUMI, 0.04), dk: 5 });
    });
    // 紙の繊維
    c.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = hash(i, 1) * w;
      const y = hash(i, 2) * h;
      const a = hash(i, 3) * TAU;
      const l = 6 + hash(i, 4) * 22;
      c.strokeStyle = i % 4 ? fade('#ffffff', 0.5) : fade('#8a8478', 0.13);
      c.lineWidth = 0.5 + hash(i, 6) * 0.6;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 4, y + Math.sin(a) * l * 0.5 - 4, x + Math.cos(a) * l, y + Math.sin(a) * l);
      c.stroke();
    }
    // 円相の中に、薄い朱の日
    const X = 612;
    const Y = 176;
    const R = 124;
    c.fillStyle = mix(PAPER, SHU, 0.3);
    c.beginPath();
    c.arc(X - 28, Y + 34, 50, 0, TAU);
    c.fill();
    c.fillStyle = mix(PAPER, SHU, 0.38);
    c.beginPath();
    c.arc(X - 28, Y + 34, 50, 0, TAU);
    c.arc(X - 33, Y + 27, 49, 0, TAU, true);
    c.fill();
    const a0 = TAU * 0.29;
    fude(
      c,
      (t, o) => {
        const a = a0 + t * TAU * 0.955;
        const fat = 20 * (0.62 + 0.5 * Math.sin(Math.min(1, t * 1.5) * Math.PI) ** 0.7) * (1 - t * 0.35);
        const r = R + Math.sin(t * 7) * 2.4 - t * 9 + o * fat;
        return [X + Math.cos(a) * r * 1.02, Y + Math.sin(a) * r];
      },
      88, 40, 0.3, 7, 0.75,
    );
    // 落款
    const s = 21;
    c.save();
    c.translate(X + 122, Y + 94);
    c.rotate(-0.04);
    c.fillStyle = mix(PAPER, SHU, 0.62);
    c.beginPath();
    c.roundRect(0, 0, s, s, 2.6);
    c.fill();
    c.strokeStyle = PAPER;
    c.lineWidth = 1.7;
    c.strokeRect(2.8, 2.8, s - 5.6, s - 5.6);
    c.beginPath();
    c.moveTo(s / 2, 6);
    c.lineTo(15.4, 14.6);
    c.lineTo(5.6, 14.6);
    c.closePath();
    c.stroke();
    c.restore();
  },
  live(c, time, _th, n) {
    // 雁の列。筆の「へ」の字
    const T = 74;
    const u = wrap(time + 22 + n * 31, T) / T;
    const X = lerp(-140, SKY_W * 0.94, u);
    const Y = 118 - Math.sin(u * 3) * 30 + (n % 3) * 14;
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1;
      const k = Math.ceil(i / 2);
      bird(c, X - k * 21, Y + s * k * 9 + k * 5, 6.6 - k * 0.5, time * 5.2 + i * 0.7);
    }
  },
};
function bird(c: C2, x: number, y: number, r: number, t: number): void {
  const f = Math.sin(t) * 0.55 + 0.2;
  c.fillStyle = fade(SUMI, 0.42);
  c.beginPath();
  c.moveTo(x + r * 0.5, y);
  c.quadraticCurveTo(x - r * 0.1, y - r * 0.6 * f, x - r * 0.9, y - r * 1.5 * f);
  c.quadraticCurveTo(x - r * 0.35, y - r * 0.2 * f, x - r * 0.1, y + r * 0.24);
  c.quadraticCurveTo(x + r * 0.6, y - r * 0.3 * f, x + r * 1.3, y - r * 1.35 * f);
  c.quadraticCurveTo(x + r * 0.7, y - r * 0.5 * f, x + r * 0.5, y);
  c.fill();
}

// ======== 山 ========
/** 切り立った峰。左上の面は白く残し、右の面に墨を差し、裾は霞に消す */
function mine(c: C2, w: number, x: number, base: number, ww: number, hh: number, ink: number, seed: number, paper: string): void {
  const r = dice(seed);
  const n = 9;
  const L: Pt[] = [];
  const R: Pt[] = [];
  const M: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const half = ww * 0.5 * (0.1 + 0.9 * t ** 1.35);
    const y = base - hh * (1 - t);
    const ledge = i % 3 === 1 ? 1.16 : i % 3 === 2 ? 0.9 : 1;
    L.push([-half * ledge * r.in(0.88, 1.1), y + r.in(-0.02, 0.02) * hh]);
    R.push([half * (i % 3 === 2 ? 1.14 : 0.94) * r.in(0.88, 1.1), y + r.in(-0.02, 0.02) * hh]);
    M.push([half * r.in(-0.2, 0.26), y]);
  }
  const top: Pt = [r.in(-0.02, 0.02) * ww, base - hh * 1.035];
  const p = curve([...L.slice().reverse(), top, ...R]);
  p.lineTo(R[n][0], base + 60);
  p.lineTo(L[n][0], base + 60);
  p.closePath();
  const side = curve([top, ...M]);
  side.lineTo(ww, base + 60);
  side.lineTo(ww, base - hh * 1.2);
  side.closePath();
  loopX(c, w, x, ww * 0.7, () => {
    // にじみ。輪郭の外へ薄くはみ出す
    c.strokeStyle = SUMI;
    for (const [lw, a] of [[9, 0.022], [5, 0.035], [2.4, 0.06]] as const) {
      c.globalAlpha = a * (ink / 0.4);
      c.lineWidth = lw;
      c.stroke(p);
    }
    c.globalAlpha = 1;
    c.fillStyle = paper;
    c.fill(p);
    c.save();
    c.clip(p);
    const g = c.createLinearGradient(0, base - hh, 0, base);
    g.addColorStop(0, fade(SUMI, ink));
    g.addColorStop(0.3, fade(SUMI, ink * 0.52));
    g.addColorStop(0.62, fade(SUMI, ink * 0.2));
    g.addColorStop(0.95, fade(SUMI, 0));
    c.fillStyle = g;
    c.fillRect(-ww, base - hh * 1.2, ww * 2, hh * 1.3);
    c.fill(side);
    // 岩肌の皴。光の側から影の側へ、上ほど濃い
    for (let i = 0; i < 26; i++) {
      const t = r() ** 1.3 * 0.72;
      const k = Math.min(n - 1, Math.floor(t * n));
      const y = base - hh * (1 - t);
      const u = r();
      const X = lerp(L[k][0], R[k][0], 0.12 + u * 0.8);
      const len = hh * r.in(0.05, 0.13);
      c.fillStyle = fade(SUMI, ink * (0.5 - t * 0.5) * (u > 0.45 ? 1 : 0.5));
      c.beginPath();
      c.moveTo(X, y);
      c.quadraticCurveTo(X + ww * 0.012, y + len * 0.5, X + (u - 0.3) * ww * 0.09, y + len);
      c.quadraticCurveTo(X + ww * 0.045, y + len * 0.4, X + 2.4, y - 1);
      c.fill();
    }
    c.restore();
  });
}
/** 松。横へ張った枝に、平たい葉の雲を重ねる。原点は根元、s は高さ */
function matsu(c: C2, s: number, seed: number, trunk: string, leaf: string, leafL: string, dir = 1): void {
  const r = dice(seed);
  const at = (t: number): Pt => [dir * (Math.sin(t * 3.4) * 0.16 + t * 0.1) * s, -t * s * 0.92];
  c.strokeStyle = trunk;
  c.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const [x0, y0] = at(i / 12);
    const [x1, y1] = at((i + 1) / 12);
    c.lineWidth = s * 0.075 * (1 - (i / 12) * 0.72);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  const pads: readonly [number, number, number][] = [[0.42, 0.34, 0.27], [0.55, -0.3, 0.24], [0.72, 0.24, 0.24], [0.84, -0.17, 0.21], [1, 0.05, 0.23]];
  for (const [t, dx, hw] of pads) {
    const [bx, by] = at(Math.min(1, t * 0.94));
    const X = bx + dir * dx * s;
    const Y = -t * s - s * 0.02;
    c.lineWidth = s * 0.024;
    c.beginPath();
    c.moveTo(bx, by + s * 0.03);
    c.quadraticCurveTo(lerp(bx, X, 0.5), Y + s * 0.07, X, Y + s * 0.02);
    c.stroke();
    // 葉。上は丸い山、下は平ら
    const n = 6;
    const pad = (k: number, col: string, oy: number): void => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(X - hw * s * k, Y + oy);
      for (let i = 0; i < n; i++) {
        const a = -1 + ((i + 0.5) / n) * 2;
        const b = -1 + ((i + 1) / n) * 2;
        const e = Math.sqrt(Math.max(0, 1 - b * b)) * hw * s * 0.42 * k;
        const m = Math.sqrt(Math.max(0, 1 - a * a)) * hw * s * 0.42 * k + s * 0.036;
        c.quadraticCurveTo(X + a * hw * s * k, Y + oy - m - r() * s * 0.012, X + b * hw * s * k, Y + oy - e);
      }
      c.quadraticCurveTo(X, Y + oy + s * 0.05, X - hw * s * k, Y + oy);
      c.fill();
    };
    pad(1, leaf, 0);
    pad(0.76, leafL, -s * 0.028);
  }
}
const FAR_W = 1500;
const far: SceneLayer = {
  depth: 0.06,
  w: FAR_W,
  h: 420,
  bottom: 500,
  draw(c, w, h) {
    // [中央, 幅, 高さ, 墨の濃さ]。奥から
    const list: readonly (readonly [number, number, number, number])[] = [
      [120, 190, 250, 0.15], [330, 150, 205, 0.14], [890, 210, 285, 0.16], [1120, 150, 220, 0.14], [1390, 200, 262, 0.15],
      [236, 210, 208, 0.22], [1010, 230, 226, 0.24], [1260, 180, 190, 0.2], [22, 170, 170, 0.22], [780, 170, 176, 0.22],
    ];
    list.forEach(([x, ww, hh, ink], i) => mine(c, w, x, 330, ww, hh, ink, i + 3, i < 5 ? '#e9e8e4' : '#e5e4e1'));
    haze(c, w, h, 200, 330, MIST, 0, 1);
    c.fillStyle = MIST;
    c.fillRect(0, 329, w, h);
  },
};
const MID_W = 1720;
const mid: SceneLayer = {
  depth: 0.13,
  w: MID_W,
  h: 340,
  bottom: 520,
  draw(c, w, h) {
    const list: readonly (readonly [number, number, number, number])[] = [
      [300, 330, 196, 0.42], [700, 250, 140, 0.36], [1130, 390, 226, 0.44], [1500, 280, 160, 0.38],
      [70, 260, 128, 0.46], [520, 240, 104, 0.46], [930, 260, 118, 0.48], [1360, 250, 110, 0.48],
    ];
    list.forEach(([x, ww, hh, ink], i) => mine(c, w, x, 268, ww, hh, ink, i + 40, '#dbdad8'));
    const g = '#80858b';
    const tree = (x: number, y: number, s: number, k: number, d: number): void =>
      loopX(c, w, x, s, () => {
        c.save();
        c.translate(0, y);
        matsu(c, s, k, g, mix(g, '#6d7478', 0.4), mix(mix(g, '#dbdad8', 0.35), ROKU, 0.34), d);
        c.restore();
      });
    tree(1128, 46, 42, 5, 1);
    tree(1172, 84, 34, 6, -1);
    tree(296, 74, 40, 7, -1);
    tree(338, 116, 30, 8, 1);
    tree(702, 130, 30, 9, 1);
    tree(1492, 111, 34, 10, -1);
    // 滝。峰の間を白い紙の筋で落とす
    c.fillStyle = MIST;
    c.fill(shape(1041, 118, 1050, 115, 1054, 180, 1062, 270, 1036, 270, 1043, 190));
    haze(c, w, h, 150, 266, MIST, 0, 1);
    c.fillStyle = MIST;
    c.fillRect(0, 265, w, h);
  },
};

// ======== 霞 ========
const kasumi: SceneLayer = {
  depth: 0.18,
  w: 1580,
  h: 170,
  bottom: 392,
  drift: 5,
  draw(c, w) {
    // 端の丸い帯を、薄い紙で何枚も
    const r = dice(91);
    for (let i = 0; i < 15; i++) {
      const y = 12 + (i / 15) * 132;
      const hh = r.in(5, 13);
      const len = r.in(170, 460);
      loopX(c, w, r() * w, len, () => {
        c.fillStyle = fade('#faf8f3', r.in(0.34, 0.62));
        c.beginPath();
        c.roundRect(-len / 2, y, len, hh, hh / 2);
        c.fill();
      });
    }
  },
};

// ======== 蔵の町 ========
interface Kura {
  wall: string;
  wallL: string;
  wallD: string;
  roof: Roof;
  line: string;
  hole: string;
}
/** なまこ壁。斜めの目地が白く盛り上がる */
function namako(c: C2, x: number, y: number, w: number, h: number, k: Kura, s: number): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = k.line;
  c.fillRect(x, y, w, h);
  c.strokeStyle = k.wall;
  c.lineWidth = s * 0.17;
  c.beginPath();
  for (let i = -Math.ceil(h / s) - 1; i < w / s + h / s + 1; i++) {
    c.moveTo(x + i * s, y);
    c.lineTo(x + i * s + h, y + h);
    c.moveTo(x + i * s, y);
    c.lineTo(x + i * s - h, y + h);
  }
  c.stroke();
  c.restore();
  c.fillStyle = k.wallL;
  c.fillRect(x, y - 2, w, 2.4);
}
/** 丸窓。厚い壁に抜いた穴。右下の内側に光が当たる */
function maru(c: C2, x: number, y: number, r: number, k: Kura, grid: boolean): void {
  c.fillStyle = k.wallL;
  c.beginPath();
  c.arc(x, y, r * 1.22, 0, TAU);
  c.fill();
  c.fillStyle = k.wallD;
  c.beginPath();
  c.arc(x, y, r * 1.22, 0, TAU);
  c.arc(x - r * 0.08, y - r * 0.12, r * 1.18, 0, TAU, true);
  c.fill();
  c.fillStyle = k.wallL;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.clip();
  c.fillStyle = k.hole;
  c.beginPath();
  c.arc(x - r * 0.13, y - r * 0.18, r, 0, TAU);
  c.fill();
  if (grid) {
    c.fillStyle = k.wallD;
    for (let i = -2; i <= 2; i++) c.fillRect(x + i * r * 0.38 - r * 0.045, y - r, r * 0.09, r * 2);
    c.fillRect(x - r, y - r * 0.05, r * 2, r * 0.1);
  }
  c.restore();
}
/** 蔵。原点は足もとの中央、h は棟までの高さ */
function kura(c: C2, base: number, w: number, h: number, k: Kura, seed: number): void {
  const rh = w * 0.31;
  const top = base - h + rh;
  const hw = w / 2;
  c.fillStyle = k.wall;
  c.fillRect(-hw, top - 3, w, base - top + 3);
  c.fillStyle = k.wallL;
  c.fillRect(-hw, top, 4, base - top);
  c.fillStyle = k.wallD;
  c.fillRect(hw - w * 0.12, top, w * 0.12, base - top);
  c.fillRect(-hw, top - 2, w, 9);
  namako(c, -hw, base - h * 0.32, w, h * 0.32 + 4, k, 15);
  c.fillStyle = fade(k.wallD, 0.55);
  c.fillRect(hw - w * 0.12, base - h * 0.32, w * 0.12, h * 0.34);
  const wy = top + (base - h * 0.32 - top) * 0.52;
  if (hash(seed, 1) > 0.42) maru(c, 0, wy, w * 0.15, k, hash(seed, 2) > 0.5);
  else {
    // 観音開きの厚い扉
    const ww = w * 0.13;
    const hh = w * 0.19;
    for (const s of [-1, 1]) card(c, shape(s * ww, wy - hh, s * ww * 2.05, wy - hh - 4, s * ww * 2.05, wy + hh + 3, s * ww, wy + hh), k.wallL, { lo: k.wallD, lk: 2.4, drop: fade(SUMI, 0.1), dk: 3 });
    c.fillStyle = k.wallD;
    c.fillRect(-ww - 1, wy - hh - 1, ww * 2 + 2, hh * 2 + 2);
    c.fillStyle = k.hole;
    c.fillRect(-ww + 2, wy - hh + 2, ww * 2 - 4, hh * 2 - 4);
    c.fillStyle = k.wallD;
    for (let i = -1; i <= 1; i++) c.fillRect(i * ww * 0.52 - 0.9, wy - hh, 1.8, hh * 2);
  }
  gable(c, 0, top, w + 20, rh, k.roof, k.wall);
  // 破風の下の丸い紋
  c.fillStyle = k.wallD;
  c.beginPath();
  c.arc(0, top - rh * 0.23, w * 0.062, 0, TAU);
  c.arc(0, top - rh * 0.23, w * 0.036, 0, TAU, true);
  c.fill();
}
/** 横に長い蔵。軒が正面 */
function naga(c: C2, base: number, w: number, h: number, k: Kura, seed: number): void {
  const rh = h * 0.27;
  const top = base - h + rh;
  const hw = w / 2;
  c.fillStyle = k.wall;
  c.fillRect(-hw, top - 4, w, base - top + 4);
  c.fillStyle = k.wallL;
  c.fillRect(-hw, top, 4, base - top);
  c.fillStyle = k.wallD;
  c.fillRect(hw - 16, top, 16, base - top);
  c.fillRect(-hw, top - 2, w, 11);
  namako(c, -hw, base - h * 0.34, w, h * 0.34 + 4, k, 15);
  const n = Math.max(2, Math.round(w / 74));
  for (let i = 0; i < n; i++) {
    const x = -hw + (w * (i + 0.5)) / n;
    const y = top + (base - h * 0.34 - top) * 0.55;
    if ((i + seed) % 3 === 0) maru(c, x, y, 14, k, true);
    else {
      c.fillStyle = k.wallD;
      c.fillRect(x - 10, y - 11, 20, 23);
      c.fillStyle = k.hole;
      c.fillRect(x - 7, y - 8, 14, 17);
      c.fillStyle = k.wallD;
      c.fillRect(x - 0.9, y - 8, 1.8, 17);
      c.fillStyle = k.wallL;
      c.fillRect(x - 12, y + 12, 24, 2.6);
    }
  }
  eaves(c, -hw - 9, top + 4, w + 18, rh, 16, k.roof, 6, 3);
}
const TOWN_W = 1840;
const town: SceneLayer = {
  depth: 0.25,
  w: TOWN_W,
  h: 320,
  bottom: 540,
  draw(c, w, h, th) {
    const k: Kura = {
      wall: '#dedcd8', wallL: '#ebe9e5', wallD: '#c5c4c5', line: '#a4a4ab', hole: '#8b8b93',
      roof: { base: '#96969d', hi: '#bdbdc2', lo: '#7e7e87', rib: '#83838b' },
    };
    const base = 246;
    const far: Kura = { ...k, wall: '#e0dfdb', wallD: '#d0cfce', line: '#bcbcc0', hole: '#adadb3', roof: { base: '#b1b1b6', hi: '#cdcdd0', lo: '#9f9fa6', rib: '#a5a5ab' } };
    // 奥の並び。薄く
    ([[70, 118, 176], [480, 126, 190], [900, 110, 168], [1290, 122, 186], [1660, 114, 172]] as const).forEach(([x, ww, hh], i) => loopX(c, w, x, ww, () => kura(c, base, ww, hh, far, i + 60)));
    ([[270, 210, 118], [1088, 232, 124], [1490, 200, 114]] as const).forEach(([x, ww, hh], i) => loopX(c, w, x, ww * 0.6, () => naga(c, base, ww, hh, far, i + 1)));
    haze(c, w, h, 60, 250, MIST, 0.06, 0.62);
    // 手前の並び
    ([[152, 138, 196, 0], [366, 214, 138, 1], [604, 146, 206, 0], [764, 128, 178, 0], [1004, 226, 142, 1], [1196, 140, 200, 0], [1410, 132, 182, 0], [1580, 196, 134, 1], [1760, 142, 204, 0]] as const).forEach(([x, ww, hh, t], i) =>
      loopX(c, w, x, ww * 0.62, () => (t ? naga(c, base, ww, hh, k, i) : kura(c, base, ww, hh, k, i + 11))),
    );
    // 屋根の間からのぞく松
    const tree = (x: number, s: number, seed: number, d: number): void =>
      loopX(c, w, x, s, () => {
        c.save();
        c.translate(0, base);
        matsu(c, s, seed, '#7d7d86', mix('#84888e', ROKU, 0.16), mix('#a5a9ab', ROKU, 0.3), d);
        c.restore();
      });
    tree(872, 176, 21, 1);
    tree(1300, 150, 22, -1);
    tree(500, 140, 23, 1);
    haze(c, w, h, 130, 262, MIST, 0, 0.72);
    c.fillStyle = mix(th.mid, MIST, 0.55);
    c.fillRect(0, base, w, h);
  },
};

// ======== 近景: 丸い穴のあいた塀 ========
const WALL_W = 1960;
const HOLES: readonly (readonly [number, number])[] = [[196, 44], [398, 30], [574, 44], [968, 46], [1186, 32], [1590, 44], [1764, 30]];
const RUNS: readonly (readonly [number, number])[] = [[84, 690], [856, 1300], [1480, 1884]]; // 塀の切れ目からは竹がのぞく
const wall: SceneLayer = {
  depth: 0.44,
  depthY: 0.3,
  w: WALL_W,
  h: 300,
  bottom: 540,
  draw(c, w, h, th) {
    const N = mix(th.mid, th.near, 0.12);
    const face = '#c3c3c6';
    const hi = '#dadada';
    const sh = '#abacb2';
    const roof: Roof = { base: mix(N, '#74747d', 0.62), hi: '#b9b9bf', lo: '#64646e', rib: '#6d6d77' };
    const base = 206;
    const top = 40;
    // 竹。節のある幹を墨の濃淡で
    const bamboo = (x: number, hh: number, r: number, lean: number, ink: number, seed: number): void => {
      const col = mix('#e3e2df', '#565c62', ink);
      const colL = mix(col, mix('#e3e2df', ROKU, 0.35), 0.45);
      const n = Math.round(hh / 34);
      loopX(c, w, x, 90, () => {
        for (let i = 0; i < n; i++) {
          const a = i / n;
          const b = (i + 1) / n;
          const x0 = lean * a * a;
          const x1 = lean * b * b;
          const y0 = base + 6 - a * hh;
          const y1 = base + 6 - b * hh + 1.6;
          c.fillStyle = col;
          c.fill(shape(x0 - r, y0, x1 - r * 0.94, y1, x1 + r * 0.94, y1, x0 + r, y0));
          c.fillStyle = colL;
          c.fill(shape(x0 - r, y0, x1 - r * 0.94, y1, x1 - r * 0.2, y1, x0 - r * 0.2, y0));
        }
        // 葉。3〜5枚ずつ下がる
        const q = dice(seed);
        for (let i = 0; i < 15; i++) {
          const t = q.in(0.42, 1.02);
          const X = lean * t * t + q.in(-1, 1) * 30 * t;
          const Y = base - t * hh + q.in(-8, 14);
          c.fillStyle = i % 3 ? col : colL;
          for (let j = 0; j < 4; j++) {
            const g = Math.PI * (0.5 + (j - 1.5) * 0.17) + q.in(-0.1, 0.1);
            const l = q.in(15, 25);
            const [ux, uy] = [Math.cos(g), Math.sin(g)];
            c.beginPath();
            c.moveTo(X, Y);
            c.quadraticCurveTo(X + ux * l * 0.42 - uy * 3.4, Y + uy * l * 0.42 + ux * 3.4, X + ux * l, Y + uy * l);
            c.quadraticCurveTo(X + ux * l * 0.42 + uy * 2.6, Y + uy * l * 0.42 - ux * 2.6, X, Y);
            c.fill();
          }
        }
      });
    };
    for (const [x, hh, r, lean, ink, s] of [
      [754, 176, 3.2, 10, 0.3, 1], [806, 190, 3.6, -14, 0.34, 2], [776, 204, 4.6, -20, 0.52, 3], [736, 168, 4, 22, 0.46, 4], [826, 182, 4.2, 16, 0.5, 5],
      [1344, 172, 3.4, -10, 0.3, 6], [1436, 196, 3.6, 12, 0.34, 7], [1372, 206, 4.8, 18, 0.54, 8], [1410, 186, 4.2, -20, 0.48, 9], [1928, 184, 4.2, 12, 0.48, 10], [12, 202, 4.6, -14, 0.52, 11], [50, 170, 3.4, 16, 0.34, 12],
    ] as const) bamboo(x, hh, r, lean, ink, s);
    // 塀。穴は本当に切り抜くので、奥の景色が動いて見える
    for (const [x0, x1] of RUNS) {
      const inHole = HOLES.filter(([x]) => x > x0 && x < x1);
      const p = path((q) => {
        q.rect(x0, top + 14, x1 - x0, base - top);
        for (const [x, r] of inHole) {
          q.moveTo(x + r, top + 92);
          q.arc(x, top + 92, r, 0, TAU, true);
        }
      });
      c.fillStyle = face;
      c.fill(p, 'evenodd');
      c.save();
      c.clip(p, 'evenodd');
      c.fillStyle = hi;
      c.fillRect(x0, top, 5, h);
      c.fillStyle = sh;
      c.fillRect(x1 - 13, top, 13, h);
      c.fillRect(x0, top + 14, x1 - x0, 13);
      // 雨だれの薄墨
      for (let i = 0; i < (x1 - x0) / 22; i++) {
        const X = x0 + 10 + i * 22 + hash(i, x0) * 14;
        const l = 18 + hash(i, x0 + 1) ** 2 * 80;
        c.fillStyle = fade('#8f9098', 0.16 + hash(i, 3) * 0.14);
        c.beginPath();
        c.moveTo(X - 2.4, top + 26);
        c.quadraticCurveTo(X - 1.4, top + 26 + l * 0.7, X + 0.4, top + 26 + l);
        c.quadraticCurveTo(X + 1.4, top + 26 + l * 0.6, X + 4 + hash(i, 5) * 5, top + 26);
        c.fill();
      }
      c.restore();
      const k: Kura = { wall: face, wallL: hi, wallD: sh, roof, line: '#8d8d96', hole: '#777780' };
      namako(c, x0, base - 26, x1 - x0, 30, k, 14);
      // 穴の縁。瓦を丸く並べ、内側の厚みに光を当てる
      for (const [x, r] of inHole) {
        const y = top + 92;
        c.strokeStyle = sh;
        c.lineWidth = 6.4;
        c.beginPath();
        c.arc(x, y, r + 2.6, 0, TAU);
        c.stroke();
        c.strokeStyle = roof.base;
        c.lineWidth = 3.6;
        c.beginPath();
        c.arc(x, y, r + 3.4, 0, TAU);
        c.stroke();
        c.strokeStyle = hi;
        c.lineWidth = 2.6;
        c.beginPath();
        c.arc(x, y, r + 0.2, -0.35, Math.PI * 0.86);
        c.stroke();
        c.strokeStyle = '#80808a';
        c.beginPath();
        c.arc(x, y, r + 0.2, Math.PI * 0.95, Math.PI * 1.72);
        c.stroke();
      }
      eaves(c, x0 - 12, top + 20, x1 - x0 + 24, 20, 10, roof, 7, 2.2);
    }
    // 塀の足もと。石の土台から地面へ薄墨がのびる
    c.fillStyle = '#a3a3aa';
    c.fillRect(0, base, w, h);
    c.fillStyle = '#b9b9bd';
    c.fillRect(0, base, w, 3);
    const f = swell(77, [2, 5, 9]);
    c.fillStyle = '#94949c';
    c.fill(path((q) => {
      q.moveTo(-10, h + 9);
      for (let x = -10; x <= w + 10; x += 9) q.lineTo(x, base + 34 + f(x / w) * 9);
      q.lineTo(w + 10, h + 9);
      q.closePath();
    }));
  },
};

export const scene: Scene = {
  layers: [sky, far, mid, kasumi, town, wall],
  air(c, _cam, time) {
    // 墨の笹の葉が、ときどき風に流れる
    const cv = stamp('ana-leaf', 26, 10, (s) => {
      s.fillStyle = fade('#55585f', 0.8);
      s.beginPath();
      s.moveTo(1, 5);
      s.quadraticCurveTo(9, 0, 25, 5.4);
      s.quadraticCurveTo(9, 9.4, 1, 5);
      s.fill();
    });
    for (let i = 0; i < 6; i++) {
      const T = 13 + hash(i, 1) * 8;
      const u = wrap(time / T + hash(i, 2), 1);
      const x = lerp(1010, -60, u) + Math.sin(time * 0.9 + i * 2) * 22;
      const y = lerp(-20, 400, u * (0.6 + hash(i, 3) * 0.5)) + hash(i, 4) * 170 + Math.sin(time * 1.4 + i) * 12;
      c.save();
      c.globalAlpha = 0.5 * Math.sin(u * Math.PI);
      c.translate(x, y);
      c.rotate(2.7 + Math.sin(time * 1.3 + i * 1.7) * 0.7);
      c.drawImage(cv, -13, -5 * Math.cos(time * 2.1 + i), 26, 10 * Math.cos(time * 2.1 + i));
      c.restore();
    }
  },
};
