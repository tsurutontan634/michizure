// 7章 荷: 夜祭りの町。川端に屋台が並び、瓦屋根の向こうに花火が上がる。
// 灯りは橙1色にそろえ、まわりの藍へくすませる(主役の朱と青緑より明るくも鮮やかにもしない)。
import type { Scene } from './types.ts';
import { TAU, card, chochin, clamp, eaves, fade, fiber, gable, halo, hash, haze, kumo, lerp, mix, path, pattern, poly, pxOf, smooth, stamp, under, wave, wrapX } from './cutkit.ts';
import type { C2, Chochin, Roof, Theme } from './cutkit.ts';

const FAR_W = 1360;
const TOWN_W = 1580;
const FAIR_W = 1840;

/** 灯りの色。奥ほど夜の色に溶かす */
const lamp = (th: Theme, deep: string, k: number): Chochin => ({
  body: mix(th.accent, deep, 0.3 + k),
  core: mix(th.light, deep, 0.16 + k),
  rib: mix(th.accent, deep, 0.62 + k * 0.5),
  cap: mix(deep, '#000000', 0.25),
});

// ---- 花火 ----
const FW = [
  ['#e9bd7c', '#d98f6a'],
  ['#d995a2', '#e9c48c'],
  ['#8fbcc4', '#d8b98a'],
] as const;
/** 切り紙の菊。花びらを輪に並べる */
function kiku(c: C2, n: number, r0: number, r1: number, w: number, col: string, tip: string, turn = 0): void {
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i / n) * TAU + turn);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(r0, 0);
    c.quadraticCurveTo(lerp(r0, r1, 0.55), -w * 0.5, r1 - w, -w);
    c.arc(r1 - w, 0, w, -TAU / 4, TAU / 4);
    c.quadraticCurveTo(lerp(r0, r1, 0.55), w * 0.5, r0, 0);
    c.fill();
    c.fillStyle = tip;
    c.beginPath();
    c.arc(r1 - w, 0, w * 0.55, 0, TAU);
    c.fill();
    c.restore();
  }
}
function fireworks(c: C2, time: number, seed: number, w: number): void {
  const px = pxOf(c);
  for (let i = 0; i < 3; i++) {
    const P = 7.4 + i * 1.9;
    const u = (time + 3.1 + i * 3.7 + seed * 2.3) / P;
    const k = Math.floor(u);
    const t = (u - k) * P;
    if (t > 4.4) continue;
    const q = hash(k * 7 + i, seed + 5);
    const x = ((i + 0.18 + hash(k, i + seed * 11) * 0.64) / 3) * w;
    const y = 74 + hash(k + 3, i + 9) * 92;
    const R = 44 + q * 34;
    const set = FW[Math.floor(hash(k, i + 21) * 3) % 3];
    if (t < 0.95) {
      // 昇る火
      const s = 1 - (1 - t / 0.95) ** 2;
      const yy = lerp(330, y, s);
      c.globalAlpha = 0.5 * (1 - t);
      c.fillStyle = set[0];
      c.beginPath();
      c.moveTo(x - 1.2, yy);
      c.lineTo(x + 1.2, yy);
      c.lineTo(x + Math.sin(yy * 0.08) * 1.6, yy + 26 * (1 - s) + 5);
      c.fill();
      continue;
    }
    const b = t - 0.95;
    const g = 1 - (1 - clamp(b / 0.55)) ** 3 + b * 0.035;
    const a = 0.72 * (1 - smooth(1.5, 3.4, b));
    if (a <= 0.01) continue;
    const id = set[0];
    const outer = stamp('ni-fo' + id, 200, 200, px, (s) => {
      s.translate(100, 100);
      kiku(s, 24, 52, 97, 3.4, set[0], mix(set[0], '#ffffff', 0.45));
    });
    const mid = stamp('ni-fm' + id, 200, 200, px, (s) => {
      s.translate(100, 100);
      kiku(s, 18, 30, 72, 3, mix(set[0], set[1], 0.6), mix(set[1], '#ffffff', 0.3), 0.13);
    });
    const inner = stamp('ni-fi' + id, 200, 200, px, (s) => {
      s.translate(100, 100);
      kiku(s, 12, 8, 42, 2.6, set[1], mix(set[1], '#ffffff', 0.4));
    });
    const put = (cv: HTMLCanvasElement, z: number, al: number, dy: number): void => {
      if (al <= 0.01) return;
      c.globalAlpha = al;
      c.drawImage(cv, x - R * z, y - R * z + dy, R * z * 2, R * z * 2);
    };
    put(outer, g, a, b * b * 1.1);
    put(mid, g * (0.9 + b * 0.02), a * (1 - smooth(1.1, 2.7, b)), b * b * 0.9);
    put(inner, g * 0.96, a * (1 - smooth(0.7, 2.1, b)), b * b * 0.7);
  }
  c.globalAlpha = 1;
}

// ---- 家 ----
interface Town {
  wall: string;
  wallL: string;
  wallD: string;
  roof: Roof;
  lit: string;
  litL: string;
  bar: string;
}
/** 灯りのもれる格子窓 */
function lattice(c: C2, x: number, y: number, w: number, h: number, t: Town, step: number, cross = 0): void {
  c.fillStyle = t.bar;
  c.fillRect(x - 1.6, y - 1.6, w + 3.2, h + 3.2);
  c.fillStyle = t.lit;
  c.fillRect(x, y, w, h);
  c.fillStyle = t.litL;
  c.fillRect(x, y + h * 0.42, w, h * 0.58);
  c.fillStyle = t.bar;
  for (let i = 1; i < w / step; i++) c.fillRect(x + i * step - 0.6, y, 1.2, h);
  for (let j = 1; j <= cross; j++) c.fillRect(x, y + (h * j) / (cross + 1) - 0.5, w, 1);
}
/** 町家。x は左、base は足もと、w 幅、h 高さ(棟まで)。kind で表情を変える */
function machiya(c: C2, x: number, base: number, w: number, h: number, kind: number, t: Town, seed: number): void {
  const lit = (i: number): boolean => hash(seed, i) > 0.3;
  const dark: Town = { ...t, lit: t.wallD, litL: t.wallD };
  const rh = Math.min(46, h * 0.26);
  const top = base - h + rh; // 2階の軒
  const mid = base - h * 0.42; // 1階の軒
  c.fillStyle = t.wall;
  c.fillRect(x + 5, top - 4, w - 10, base - top + 4);
  c.fillStyle = t.wallL;
  c.fillRect(x + 5, top, 3, base - top);
  c.fillStyle = t.wallD;
  c.fillRect(x + w - 13, top, 8, base - top);
  c.fillRect(x + 5, top, w - 10, 7);
  // 2階の虫籠窓
  if (kind === 2) {
    // 蔵。腰に海鼠壁、上に小窓1つ
    c.fillStyle = mix(t.wall, '#aab0d0', 0.2);
    c.fillRect(x + 5, top, w - 10, mid - top + 30);
    c.fillStyle = t.wallD;
    c.fillRect(x + 5, top, w - 10, 7);
    c.save();
    c.beginPath();
    c.rect(x + 5, mid + 6, w - 10, base - mid);
    c.clip();
    c.fillStyle = t.wallD;
    c.fillRect(x, mid + 6, w, base);
    c.strokeStyle = mix(t.wall, '#aab0d0', 0.24);
    c.lineWidth = 2;
    c.beginPath();
    for (let i = -20; i < w / 14 + 20; i++) {
      c.moveTo(x + i * 14, mid);
      c.lineTo(x + i * 14 + 200, mid + 200);
      c.moveTo(x + i * 14, mid);
      c.lineTo(x + i * 14 - 200, mid + 200);
    }
    c.stroke();
    c.restore();
    lattice(c, x + w / 2 - 9, top + 18, 18, 20, lit(1) ? t : dark, 4.5, 1);
    gable(c, x + w / 2, top + 2, w + 12, rh + 12, t.roof, mix(t.wall, '#aab0d0', 0.2));
    c.fillStyle = t.wallD;
    c.beginPath();
    c.arc(x + w / 2, top - rh * 0.2, 5.4, 0, TAU);
    c.fill();
    return;
  }
  const n = Math.max(2, Math.round(w / 44));
  for (let i = 0; i < n; i++) {
    const ww = (w - 26) / n;
    lattice(c, x + 13 + i * ww + 3, top + 13, ww - 6, Math.max(8, mid - top - 34), lit(i + 2) ? t : dark, 4.6);
  }
  // 1階のひさしと、その下の格子
  const nn = Math.max(2, Math.round(w / 38));
  for (let i = 0; i < nn; i++) {
    const ww = (w - 20) / nn;
    lattice(c, x + 10 + i * ww + 2.5, mid + 9, ww - 5, base - mid, lit(i + 20) ? t : dark, 6.4, 3);
  }
  eaves(c, x - 5, mid + 4, w + 10, 17, 5, t.roof, 5.6, 2);
  if (kind === 1) gable(c, x + w / 2, top + 3, w + 14, rh + 14, t.roof, t.wall);
  else eaves(c, x - 6, top + 4, w + 12, rh, 12, t.roof, 5.6, 3);
}

// ---- 屋台 ----
/** 屋台1軒。x は中央、y は足もと、w は幅 */
function stall(c: C2, x: number, y: number, w: number, kind: number, th: Theme, flip = false): void {
  const N = th.near;
  const dark = mix(N, '#05061a', 0.35);
  const post = mix(N, '#8a6a5a', 0.3);
  const a = mix(['#8c4a50', '#4c5590', '#7a5a86', '#8f6a4a'][kind % 4], N, 0.42);
  const b = mix('#cfc4c0', N, 0.5);
  const lit = mix('#c98a58', N, 0.52);
  const litL = mix('#e8b070', N, 0.44);
  const h = 122;
  const L = x - w / 2;
  const R = x + w / 2;
  // 奥の幕と灯り
  c.fillStyle = lit;
  c.fillRect(L + 6, y - h + 26, w - 12, h - 26);
  c.fillStyle = litL;
  c.beginPath();
  c.moveTo(L + 18, y - h + 26);
  c.lineTo(R - 18, y - h + 26);
  c.lineTo(R - 34, y - 38);
  c.lineTo(L + 34, y - 38);
  c.fill();
  // 品物の影絵
  c.fillStyle = mix(lit, dark, 0.62);
  const n = Math.floor((w - 40) / 17);
  for (let i = 0; i < n; i++) {
    const gx = L + 20 + ((w - 40) * (i + 0.5)) / n;
    const gy = y - 40;
    c.beginPath();
    if (kind % 4 === 0) {
      // りんご飴
      c.arc(gx, gy - 13 - (i & 1) * 5, 5.4, 0, TAU);
      c.rect(gx - 0.8, gy - 12, 1.6, 12);
    } else if (kind % 4 === 1) {
      // お面
      c.ellipse(gx, y - 70 + (i & 1) * 15, 6, 7, 0, 0, TAU);
      c.moveTo(gx - 6, y - 76 + (i & 1) * 15);
      c.lineTo(gx - 5, y - 82 + (i & 1) * 15);
      c.lineTo(gx - 1, y - 76 + (i & 1) * 15);
      c.moveTo(gx + 6, y - 76 + (i & 1) * 15);
      c.lineTo(gx + 5, y - 82 + (i & 1) * 15);
      c.lineTo(gx + 1, y - 76 + (i & 1) * 15);
    } else if (kind % 4 === 2) {
      // 風車
      for (let j = 0; j < 4; j++) {
        const t = (j / 4) * TAU + i;
        const gz = gy - 17 - (i % 3) * 8;
        c.moveTo(gx, gz);
        c.lineTo(gx + Math.cos(t) * 8, gz + Math.sin(t) * 8);
        c.lineTo(gx + Math.cos(t + 0.8) * 5.6, gz + Math.sin(t + 0.8) * 5.6);
      }
      c.rect(gx - 0.6, gy - 17, 1.2, 17);
    } else {
      // 湯気の立つ鍋
      c.rect(gx - 7, gy - 9, 14, 9);
      c.rect(gx - 9, gy - 10, 18, 2.4);
    }
    c.fill();
  }
  if (kind % 4 !== 1) {
    // 店の人
    const mx = flip ? L + w * 0.3 : L + w * 0.68;
    c.beginPath();
    c.arc(mx, y - 71, 9, 0, TAU);
    c.moveTo(mx - 17, y - 38);
    c.quadraticCurveTo(mx - 16, y - 62, mx, y - 62);
    c.quadraticCurveTo(mx + 16, y - 62, mx + 17, y - 38);
    c.fill();
    c.fillRect(mx - 9.6, y - 77, 19.2, 3.4);
  }
  // 台
  card(c, poly(L - 2, y - 40, R + 2, y - 40, R + 2, y, L - 2, y), mix(a, dark, 0.35), { hi: mix(b, a, 0.55), hk: 2.2, lo: dark, lk: 3 });
  c.save();
  c.beginPath();
  c.rect(L + 2, y - 33, w - 6, 26);
  c.clip();
  c.fillStyle = pattern(c, kind % 2 ? 'seigaiha' : 'ichimatsu', fade(b, 0.3), 0.9);
  c.fillRect(L, y - 33, w, 26);
  c.restore();
  // 柱
  for (const p of [L + 2, R - 8]) {
    c.fillStyle = dark;
    c.fillRect(p, y - h + 10, 7, h - 48);
    c.fillStyle = post;
    c.fillRect(p, y - h + 10, 2.6, h - 48);
  }
  // 幕屋根。縞の布が前へ垂れる
  const top = y - h - 16;
  const eave = y - h + 26;
  c.fillStyle = fade(dark, 0.55);
  c.fillRect(L - 4, eave - 2, w + 8, 12);
  const k = Math.max(5, Math.round(w / 19));
  for (let i = 0; i < k; i++) {
    const t0 = i / k;
    const t1 = (i + 1) / k;
    const x0 = lerp(L + 8, R - 8, t0);
    const x1 = lerp(L + 8, R - 8, t1);
    const u0 = lerp(L - 12, R + 12, t0);
    const u1 = lerp(L - 12, R + 12, t1);
    const base = i % 2 ? b : a;
    const p = path((q) => {
      q.moveTo(x0, top);
      q.lineTo(x1, top);
      q.lineTo(u1, eave - 9);
      q.lineTo(u1, eave);
      q.quadraticCurveTo((u0 + u1) / 2, eave + 10, u0, eave);
      q.lineTo(u0, eave - 9);
      q.closePath();
    });
    c.fillStyle = base;
    c.fill(p);
    // 左上から光が当たり、右へ暗くなる
    c.fillStyle = fade(dark, 0.08 + t0 * 0.3);
    c.fill(p);
    c.fillStyle = fade(dark, 0.32);
    c.beginPath();
    c.moveTo(u0, eave - 9);
    c.lineTo(u1, eave - 9);
    c.lineTo(u1, eave);
    c.quadraticCurveTo((u0 + u1) / 2, eave + 10, u0, eave);
    c.fill();
  }
  c.fillStyle = mix(b, a, 0.3);
  c.fillRect(L + 7, top - 2.4, w - 14, 3);
  c.fillStyle = mix(b, a, 0.15);
  for (let i = 0; i < k; i++) c.fillRect(lerp(L - 12, R + 12, i / k), eave - 10, (w + 24) / k - 0.6, 1.4);
}

const far: Scene['layers'][number] = {
  depth: 0.09,
  w: FAR_W,
  h: 250,
  bottom: 474,
  draw(c, w, h, th) {
    const hill = mix(th.sky[2], th.far, 0.62);
    const hillD = mix(hill, th.far, 0.7);
    const r1 = wave(w, [[2, 20, 0.1], [3, 11, 0.62], [7, 4, 0.3]]);
    const r2 = wave(w, [[1, 14, 0.55], [4, 10, 0.2], [9, 3, 0.7]]);
    card(c, under(w, h, (x) => 92 + r1(x)), hill, { hi: mix(hill, '#a99ac0', 0.34), hk: 1.6 });
    // 山の社へ続く灯りの参道
    const lampC = mix(th.light, hill, 0.42);
    let px = 668;
    let py = 232;
    for (let i = 0; i < 34; i++) {
      const s = Math.floor(i / 8) % 2 ? -1 : 1;
      px += s * 8.2;
      py -= 3.1;
      c.fillStyle = lampC;
      c.beginPath();
      c.arc(px, py, i % 2 ? 1.1 : 1.5, 0, TAU);
      c.fill();
    }
    card(c, under(w, h, (x) => 128 + r2(x)), hillD, { hi: mix(hillD, '#a99ac0', 0.26), hk: 1.4 });
    const roof: Roof = { base: mix(th.far, th.mid, 0.4), hi: mix(th.far, '#b9a9cc', 0.36), lo: mix(th.far, th.mid, 0.9), rib: mix(th.far, th.mid, 0.75) };
    const wall = mix(th.far, '#8a86b4', 0.28);
    // 天守。石垣から三重に積む
    const keep = (x: number, y: number): void => {
      card(c, path((p) => {
        p.moveTo(x - 58, y + 60);
        p.quadraticCurveTo(x - 42, y + 24, x - 38, y);
        p.lineTo(x + 38, y);
        p.quadraticCurveTo(x + 42, y + 24, x + 58, y + 60);
      }), mix(th.far, th.mid, 0.25), { hi: mix(th.far, '#b9a9cc', 0.3), lo: roof.lo, lk: 5, hk: 1.4 });
      const tier = (yy: number, ww: number, hh: number): void => {
        c.fillStyle = wall;
        c.fillRect(x - ww / 2, yy - hh, ww, hh);
        c.fillStyle = roof.lo;
        c.fillRect(x + ww / 2 - 5, yy - hh, 5, hh);
        c.fillStyle = mix(th.light, wall, 0.45);
        for (let i = 0; i < 3; i++) c.fillRect(x - ww * 0.3 + i * ww * 0.26, yy - hh + 5, 3.4, 5);
      };
      tier(y, 66, 18);
      eaves(c, x - 43, y - 14, 86, 13, 14, roof, 4.4, 2.4);
      tier(y - 24, 48, 16);
      eaves(c, x - 33, y - 36, 66, 12, 12, roof, 4.4, 2.4);
      tier(y - 45, 32, 14);
      eaves(c, x - 25, y - 55, 50, 17, 12, roof, 4.4, 3);
    };
    keep(1010, 118);
    // 低い家並み。屋根の形と高さをばらす
    let x = -20;
    for (let i = 0; x < w - 20; i++) {
      const ww = 34 + hash(i, 1) * 44;
      const y = 176 + hash(i, 2) * 22;
      const hh = 14 + hash(i, 3) * 12;
      wrapX(c, w, () => {
        c.fillStyle = mix(th.far, th.mid, 0.55);
        c.fillRect(x + 3, y - 2, ww - 6, h - y + 2);
        c.fillStyle = mix(th.light, th.far, 0.5);
        for (let j = 0; j < 3; j++) if (hash(i, j + 11) > 0.45) c.fillRect(x + 8 + j * (ww - 16) * 0.33, y + 5, 4.4, 5.4);
        if (hash(i, 5) > 0.62) gable(c, x + ww / 2, y, ww + 4, hh + 4, roof, mix(th.far, th.mid, 0.55));
        else eaves(c, x, y, ww, hh, 6 + hash(i, 6) * 6, roof, 4.6, 1.6);
      });
      x += ww - 3;
    }
    c.fillStyle = mix(th.far, th.mid, 0.6);
    c.fillRect(0, 214, w, h);
    haze(c, w, 60, 236, mix(th.sky[2], '#8a6a84', 0.35), 0, 0.42);
    fiber(c, w, h, fade('#ffffff', 0.05), '');
  },
};

const town: Scene['layers'][number] = {
  depth: 0.22,
  w: TOWN_W,
  h: 300,
  bottom: 540,
  draw(c, w, h, th) {
    const M = th.mid;
    const t: Town = {
      wall: mix(M, '#6d6690', 0.18),
      wallL: mix(M, '#a79ac0', 0.34),
      wallD: mix(M, th.near, 0.75),
      roof: { base: mix(M, th.near, 0.5), hi: mix(M, '#a9a2cc', 0.42), lo: mix(th.near, '#0c0e26', 0.3), rib: mix(M, th.near, 0.98) },
      lit: mix(th.accent, M, 0.52),
      litL: mix(th.light, M, 0.42),
      bar: mix(M, th.near, 0.85),
    };
    const base = 216;
    // [左, 幅, 高さ, 種類]。背の高い家と低い家、蔵を混ぜ、間をあけて奥を見せる
    const list: [number, number, number, number][] = [
      [-46, 118, 150, 0], [66, 92, 176, 1], [152, 124, 138, 0], [452, 104, 156, 0], [548, 84, 178, 2], [626, 132, 142, 0], [752, 96, 166, 1],
      [1006, 128, 150, 0], [1128, 82, 172, 2], [1204, 116, 134, 0], [1312, 98, 180, 1], [1404, 134, 146, 0],
    ];
    list.forEach(([x, ww, hh, kind], i) => wrapX(c, w, () => machiya(c, x, base, ww, hh, kind, t, i + 40)));
    // 太鼓橋。欄干に灯り
    const bx = 364;
    const arch = (o: number) => (p: Path2D): void => {
      p.moveTo(bx - 104, base + 6 + o);
      p.quadraticCurveTo(bx, base - 86 + o, bx + 104, base + 6 + o);
    };
    const bridge = mix(M, '#7a4a62', 0.4);
    card(c, path((p) => {
      arch(0)(p);
      p.lineTo(bx + 104, base + 22);
      p.quadraticCurveTo(bx, base - 66, bx - 104, base + 22);
      p.closePath();
    }), bridge, { hi: mix(bridge, '#c9a2ae', 0.4), hk: 1.8, lo: mix(bridge, th.near, 0.6), lk: 3 });
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const X = lerp(bx - 98, bx + 98, u);
      const Y = base + 6 - 4 * 23 * u * (1 - u) * 1;
      c.fillStyle = mix(bridge, th.near, 0.25);
      c.fillRect(X - 2.2, Y - 20, 4.4, 24);
      c.fillStyle = mix(bridge, '#c9a2ae', 0.4);
      c.fillRect(X - 2.2, Y - 20, 1.4, 22);
      c.fillStyle = mix(th.accent, M, 0.4);
      c.beginPath();
      c.arc(X, Y - 22.6, 2.7, 0, TAU);
      c.fill();
    }
    c.strokeStyle = bridge;
    c.lineWidth = 2.6;
    for (const o of [-18, -9]) c.stroke(path(arch(o)));
    // 川端の石垣と水
    c.fillStyle = mix(th.near, M, 0.3);
    c.fillRect(0, base, w, h);
    c.fillStyle = mix(th.near, M, 0.12);
    c.fillRect(0, base + 40, w, h);
    haze(c, w, 40, 216, mix(th.sky[2], M, 0.4), 0, 0.34);
    fiber(c, w, h, fade('#ffffff', 0.045), '');
  },
};

const fair: Scene['layers'][number] = {
  depth: 0.44,
  depthY: 0.3,
  w: FAIR_W,
  h: 330,
  bottom: 540,
  draw(c, w, h, th) {
    const N = th.near;
    const base = 226; // 屋台の足もと
    const L = lamp(th, N, 0.1);
    const pole = mix(N, '#8a6a5a', 0.24);
    const poleD = mix(N, '#05061a', 0.4);
    const xs = [40, 300, 590, 850, 1140, 1420, 1650];
    const ty = [22, 40, 16, 34, 26, 12, 38];
    // 柱から柱へ渡した提灯
    wrapX(c, w, () => {
      xs.forEach((x, i) => {
        const x1 = i + 1 < xs.length ? xs[i + 1] : xs[0] + w;
        const y0 = ty[i] + 8;
        const y1 = ty[(i + 1) % ty.length] + 8;
        const sag = 34 + hash(i, 8) * 16;
        c.strokeStyle = poleD;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x, y0);
        c.quadraticCurveTo((x + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
        c.stroke();
        const n = Math.round((x1 - x) / 34);
        for (let j = 1; j < n; j++) {
          const u = j / n;
          const X = (1 - u) * (1 - u) * x + 2 * u * (1 - u) * ((x + x1) / 2) + u * u * x1;
          const Y = (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * ((y0 + y1) / 2 + sag * 2) + u * u * y1;
          halo(c, X, Y + 12, 21, th.accent, 0.045, 2);
          chochin(c, X, Y, 7.4, L);
        }
      });
    });
    wrapX(c, w, () => {
      xs.forEach((x, i) => {
        c.fillStyle = poleD;
        c.fillRect(x - 3, ty[i], 6, base - ty[i] + 10);
        c.fillStyle = pole;
        c.fillRect(x - 3, ty[i], 2.2, base - ty[i] + 10);
        c.fillStyle = mix(pole, th.light, 0.3);
        c.beginPath();
        c.arc(x, ty[i] - 1, 4, 0, TAU);
        c.fill();
      });
    });
    const st: [number, number, number][] = [[168, 146, 0], [446, 168, 1], [716, 130, 3], [1000, 152, 2], [1290, 138, 0], [1532, 160, 1], [1742, 118, 3]];
    st.forEach(([x, ww, k], i) => wrapX(c, w, () => stall(c, x, base, ww, k, th, i % 2 > 0)));
    // 石垣の岸
    c.fillStyle = mix(N, '#05061a', 0.12);
    c.fillRect(0, base, w, h);
    c.fillStyle = mix(N, '#8a86b4', 0.26);
    c.fillRect(0, base, w, 3);
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < w / 46; i++) {
        const x = i * 46 + (r % 2) * 23;
        const q = hash(i, r + 60);
        c.fillStyle = mix(N, q > 0.5 ? '#8a86b4' : '#05061a', 0.04 + q * 0.08);
        wrapX(c, w, () => {
          c.beginPath();
          c.roundRect(x + 1.4, base + 5 + r * 21, 43 + q * 2, 18.6, 5);
          c.fill();
        });
      }
    fiber(c, w, h, fade('#ffffff', 0.04), '');
  },
  live(c, time, th, n) {
    // 灯りのゆらぎ。同じ間隔で光らないよう、提灯ごとに速さを変える
    void time;
    void th;
    void n;
    void c;
  },
};

export const scene: Scene = {
  layers: [
    {
      depth: 0.02,
      w: 1200,
      h: 420,
      bottom: 420,
      draw(c, w, h, th) {
        void h;
        for (let i = 0; i < 90; i++) {
          const x = hash(i, 1) * w;
          const y = hash(i, 2) ** 1.4 * 300;
          const r = 0.5 + hash(i, 3) * 0.9;
          c.fillStyle = fade(mix(th.sky[2], '#e8e2f0', 0.7), 0.35 + hash(i, 4) * 0.4);
          c.beginPath();
          c.moveTo(x, y - r * 1.8);
          c.lineTo(x + r, y);
          c.lineTo(x, y + r * 1.8);
          c.lineTo(x - r, y);
          c.fill();
        }
        const a = path((p) => {
          kumo(p, 196, 15, 6, [[90, 430], [30, 520], [150, 380]], 34);
          kumo(p, 232, 13, 5, [[700, 1010], [640, 1090]], 40);
        });
        card(c, a, mix(th.sky[1], th.sky[2], 0.5), { hi: mix(th.sky[2], '#b9a6bd', 0.25), hk: 1.2 });
        const b = path((p) => kumo(p, 92, 11, 5, [[820, 1040], [760, 990]], 30));
        card(c, b, mix(th.sky[0], th.sky[1], 0.75), { hi: mix(th.sky[1], '#a9a2cc', 0.2), hk: 1 });
      },
      live(c, time, _th, n) {
        fireworks(c, time, n, 1200);
      },
    },
    far,
    town,
    fair,
  ],
};
