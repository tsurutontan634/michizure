// 2章 敵と道具の絵: 猪・うり坊・大猪・カラス・屋台・大根・石灯籠・提灯・火鉢・大縄・俵・受け口・縄玉・しずく
import { PAL, fade, hash, pen } from '../../art/ink.ts';
import { FIRE, TAU, abs, circle, clamp, cos, evilEye, face, flame, glowAt, grain, inner, lampion, lookAt, plank, poly, put, putAt, rope, rr, sin, slab, spr, stud, wire } from '../../art/props/kit.ts';
import type { PropCtx } from '../../art/props/kit.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { BURN } from '../ents/rope-gear.ts';
import { ropeOf } from '../rules/rope.ts';
import { ON_COL, RIMW, STRAW, only, posOf } from './rope-ents.ts';
import type { C2D } from './rope-ents.ts';

/** 危ない物は、怨の色に赤いふち */
const EVIL = { edge: 3.4, edgeCol: '#ff5c94', shadow: 0.25 };
const PC = (k: LookCtx): PropCtx => k as unknown as PropCtx;

// ── 猪 ── 大きさ1で幅51の設計。向きは左
const boar = (uri: number, step: number) => spr(`ino${uri},${step}`, -44, -58, 40, 8, () => {
  const [b, d, l] = uri ? ['#b98a56', '#7c5334', '#e8c28e'] : [ON_COL, '#2f0b2b', '#93406f'];
  for (const [x, s] of [[-16, 1], [-8, -1], [12, -1], [20, 1]]) face(poly(x - 4, -16, x + 5, -16, x + 3 + s * step * 6, 0, x - 5 + s * step * 6, 0), d, '#1c0518', b, 1.2, 0.7);
  face(new Path2D('M-24,-14 C-30,-34 -14,-46 6,-46 C24,-46 32,-32 29,-16 C26,-8 -16,-6 -24,-14Z'), b, d, l, 3.4, 1.6);
  // 背の毛
  if (!uri) face(new Path2D('M-20,-34 L-18,-46 L-10,-42 L-7,-53 L1,-46 L6,-55 L12,-46 L20,-50 L22,-40 L28,-38 L24,-32 C10,-42 -8,-42 -20,-34Z'), d, '#1c0518', b, 1.4, 0.8);
  face(new Path2D('M-14,-40 C-26,-42 -36,-30 -40,-20 C-42,-12 -34,-8 -26,-9 C-14,-10 -6,-20 -8,-32Z'), b, d, l, 2.4, 1.2);
  face(new Path2D('M-14,-40 L-10,-52 L-4,-40Z'), d, '#1c0518', b, 1, 0.6);
  face(circle(-39, -17, 5, 6.4), '#d98a9a', '#9c4b66', '#f7c3c8', 1.2, 0.8);
  if (pen.edge) return;
  inner(circle(-40.6, -19, 1.2, 1.8), '#6d1f3b');
  inner(circle(-40.6, -14.6, 1.2, 1.8), '#6d1f3b');
  if (uri) {
    for (const y of [-38, -31, -24]) wire([-6, y, 24, y + 2], '#f3dcae', 3);
    inner(circle(-24, -26, 2.6), PAL.ink);
    inner(circle(-24.8, -26.8, 0.9), '#ffffff');
  } else {
    inner(poly(-34, -10, -28, -10, -37, -25), '#fff4dd');
    inner(poly(-25, -10, -20, -11, -26, -23), '#ead6b0');
  }
  wire([28, -28, 36, -34, 34, -40], d, 3);
}, uri ? RIMW : EVIL);
registerEntLook('inoshishi', (c, e, d, k, layer) => {
  if (layer !== 'mid' || e.ph === 4) return;
  const [x0, y0] = posOf(e, k);
  const uri = d.kind === 'uri' ? 1 : 0;
  const sc = d.kind === 'big' ? 1.95 : uri ? 0.55 : 1;
  const x = x0 + e.w / 2;
  const y = y0 + e.h;
  if (e.ph === 0) return;
  const run = e.ph === 2 && !e.slow;
  const tell = e.ph === 1;
  const st = run ? (sin(e.tm * 0.7) > 0 ? 1 : -1) : tell && e.tm % 18 > 9 ? 1 : 0;
  const hop = run ? abs(sin(e.tm * 0.35)) * 4 * sc : 0;
  const rot = e.ph === 3 ? e.ang : e.ph === 5 ? e.dir * -0.2 : tell ? sin(k.time * 30) * 0.03 : e.dir * 0.06;
  const m = c.getTransform();
  c.translate(x, y - (e.ph === 3 ? e.h * 0.45 : hop));
  c.rotate(rot);
  if (e.ph === 3) c.translate(0, e.h * 0.45);
  c.scale(-e.dir * sc, sc);
  put(c, boar(uri, st), 0, 0);
  if (!uri) {
    if (e.ph === 3) {
      for (const q of [-1, 1]) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(-26, -30 - 4 * q);
        c.lineTo(-18, -30 + 4 * q);
        c.stroke();
      }
    } else evilEye(c, -22, -29, 5, lookAt(PC(k), x, y - 28 * sc), 1, tell ? 0.6 + 0.4 * sin(k.time * 14) : 1, 0.4);
  }
  c.setTransform(m);
  // 予告: 走る先を、床の上の矢印で見せる
  if (tell && !uri) {
    const u = clamp(e.tm / (d.tell ?? 90), 0, 1);
    c.fillStyle = fade('#ff5c94', 0.35 + u * 0.5);
    for (let i = 0; i < 4; i++) {
      const q = x + e.dir * (e.w / 2 + 16 + i * 24 + ((k.time * 50) % 24));
      c.beginPath();
      c.moveTo(q, y - 30);
      c.lineTo(q + e.dir * 13, y - 19);
      c.lineTo(q, y - 8);
      c.fill();
    }
  }
  if (e.know >= 8) {
    // 気づいた!
    put(c, spr('inobang', -10, -26, 10, 6, () => { slab(-4, -22, 8, 16, 3, PAL.red, PAL.redD, PAL.redL, 1, 0.6); slab(-4, -4, 8, 7, 3, PAL.red, PAL.redD, PAL.redL, 1, 0.6); }, RIMW), x, y - e.h - 14);
  }
});

// ── カラス ──
const crow = (up: number) => spr(`karasu${up}`, -34, -34, 34, 26, () => {
  const [b, d, l] = [ON_COL, '#2f0b2b', '#93406f'];
  face(new Path2D('M10,-4 L30,-10 L26,0 L32,6 L12,8Z'), d, '#1c0518', b, 1.2, 0.7);
  face(circle(0, 0, 15, 11), b, d, l, 2.4, 1.2);
  face(circle(-13, -6, 8.4), b, d, l, 1.8, 1);
  face(poly(-19, -8, -32, -2, -18, 0), PAL.gold, PAL.goldD, PAL.goldL, 1, 0.6);
  face(up ? new Path2D('M-6,-2 C-4,-20 8,-32 22,-31 C18,-26 22,-22 16,-18 C18,-12 12,-8 10,0Z') : new Path2D('M-6,0 C0,14 12,24 24,22 C18,18 20,14 14,10 C15,4 10,0 8,-3Z'), d, '#1c0518', b, 1.6, 0.9);
}, EVIL);
registerEntLook('karasu', only('mid', (c, e, _d, k) => {
  if (e.ph === 0 || e.ph === 4) return;
  const [x, y] = posOf(e, k);
  const m = c.getTransform();
  c.translate(x + 16, y + 12 + sin(k.time * 8) * 3);
  c.rotate(e.ph === 3 ? e.ang : 0);
  c.scale(-e.dir, 1);
  put(c, crow(sin(k.time * (e.ph === 1 ? 12 : 26)) > 0 ? 1 : 0), 0, 0);
  if (e.ph !== 3) evilEye(c, -15, -7, 3.8, lookAt(PC(k), x, y), 1, e.ph === 1 ? 0.7 : 1, 0.4);
  c.setTransform(m);
}));

// ── 屋台 ──
registerEntLook('domino', only('mid', (c, e, _d, k) => {
  const v = e.id % 3;
  const col = [[PAL.red, PAL.redD, PAL.redL], ['#2f7f8c', '#17505f', '#77c2c4'], [PAL.gold, PAL.goldD, PAL.goldL]][v];
  const w = e.w;
  const h = e.h;
  const s = spr(`yatai${w},${h},${v}`, -w / 2 - 14, -h - 14, w / 2 + 14, 6, () => {
    for (const q of [-1, 1]) slab(q * (w / 2 - 7) - 4, -h + 16, 8, h - 16, 1, '#a8764e', '#6d4c3f', '#d3a673', 1.6, 0.8);
    slab(-w / 2 + 2, -h * 0.42, w - 4, h * 0.42 - 3, 2, '#c08f66', '#7b5545', '#ecc896', 2.2, 1.2);
    if (!pen.edge) grain(-w / 2 + 4, -h * 0.4, w - 8, h * 0.36, fade('#7b5545', 0.5), fade('#ecc896', 0.6), v, 7);
    for (let i = 0; i < 5; i++) face(circle(-w / 2 + 14 + (i * (w - 28)) / 4, -h * 0.42 - 6, 7), ['#e98d5a', '#f4d06a', '#e06a78'][(i + v) % 3], '#a24a3c', '#ffe3a8', 1.4, 0.8);
    // のれん
    const n = 6;
    for (let i = 0; i < n; i++) face(new Path2D(`M${-w / 2 - 6 + (i * (w + 12)) / n},${-h + 8} h${(w + 12) / n} v20 q${-(w + 12) / n / 2},9 ${-(w + 12) / n},0Z`), i % 2 ? PAL.paperL : col[0], i % 2 ? '#d8cbb4' : col[1], i % 2 ? '' : col[2], 1.6, 0.9);
    slab(-w / 2 - 9, -h - 4, w + 18, 14, 3, col[1], '#3a1f2c', col[0], 1.6, 0.8);
  }, RIMW);
  const px = e.x + w / 2 + (e.ang ? (e.dir * w) / 2 : 0);
  const m = c.getTransform();
  c.translate(px, e.y + h);
  c.rotate(e.ang);
  put(c, s, e.ang ? (-e.dir * w) / 2 : 0, 0);
  c.setTransform(m);
  void k;
}));

// ── 大根 ── 体は土の中。段が進むほど出てくる
const daikon = () => spr('daikon', -40, -66, 40, 140, () => {
  for (const [x, a] of [[-16, -0.5], [-6, -0.2], [6, 0.2], [16, 0.5]]) {
    pen.c.save();
    pen.c.translate(x * 0.5, -10);
    pen.c.rotate(a);
    face(new Path2D('M-5,0 C-14,-16 -12,-34 0,-48 C12,-34 14,-16 5,0Z'), '#5d9a57', '#336b46', '#a4d081', 2, 1);
    pen.c.restore();
  }
  // こぶ(ここに縄が掛かる)
  face(circle(0, 0, 15, 10), '#d9e6c0', '#93b083', '#f7fbe6', 2, 1);
  face(new Path2D('M-26,16 C-28,4 28,4 26,16 C28,60 12,104 0,136 C-12,104 -28,60 -26,16Z'), '#fbf5e6', '#cfc2b0', '#ffffff', 4, 2);
  if (pen.edge) return;
  for (const [x, y] of [[-14, 30], [6, 44], [-6, 62], [8, 78]]) wire([x, y, x + 9, y + 1], '#cfc2b0', 2);
  inner(circle(-9, 30, 2.6), PAL.ink);
  inner(circle(9, 30, 2.6), PAL.ink);
  wire([-5, 39, 0, 42, 5, 39], PAL.ink, 2);
  inner(circle(-15, 37, 4, 2.6), '#f7b3ae');
  inner(circle(15, 37, 4, 2.6), '#f7b3ae');
}, RIMW);
registerEntLook('daikon', (c, e, _d, k, layer) => {
  if (layer !== (e.ph ? 'front' : 'back')) return;
  const [px, py] = posOf(e, k);
  if (!e.ph) glowAt(c, PAL.gold, px + 7, py + 7, 30 + sin(k.time * 5) * 4, 0.55);
  putAt(c, daikon(), px + 7, py + 7, e.ph ? e.ang : e.tilt * 0.2 + sin(k.time * 2.4) * 0.03);
});

// ── こぶ付き石灯籠 ──
registerEntLook('kobu', only('back', (c, e, d, k) => {
  const kh = (d.kh ?? 1.5) * T;
  const cx = e.x + 7;
  const base = e.y + 7 + kh;
  const s = spr(`kobu${kh}`, -32, -kh - 76, 32, 6, () => {
    const S: [string, string, string] = ['#9aa3ad', '#5c6474', '#d6dde0'];
    slab(-22, -10, 44, 11, 2, ...S, 2, 1);
    slab(-9, -kh - 20, 18, kh + 14, 2, ...S, 2, 1);
    slab(-18, -kh - 46, 36, 26, 2, ...S, 2, 1);
    if (!pen.edge) inner(rr(-9, -kh - 40, 18, 15, 1), '#ffd782');
    face(new Path2D(`M-29,${-kh - 45} Q-10,${-kh - 52} 0,${-kh - 70} Q10,${-kh - 52} 29,${-kh - 45} L22,${-kh - 40} L-22,${-kh - 40}Z`), ...S, 2, 1);
    // こぶ: 藁を巻いてある = 縄が掛かる
    face(circle(0, -kh, 13), STRAW, '#9b6f33', '#f4d894', 2, 1);
    for (const q of [-5, 0, 5]) wire([-11, -kh + q, 11, -kh + q - 2], '#8d5f2b', 1.6);
  }, RIMW);
  if (!e.ph) glowAt(c, PAL.gold, cx, base - kh, 30 + sin(k.time * 5) * 4, 0.6);
  putAt(c, s, cx, base, e.ang + (e.wob ? sin(e.wob * 0.8) * 0.05 : 0));
}));

// ── 縄スイッチの提灯 ──
registerEntLook('tyochin', only('back', (c, e, d, k) => {
  const on = e.tm > 0;
  const x = e.x + 12;
  const h = e.h;
  if (on) glowAt(c, PAL.gold, x, e.y + h / 2, 60, 0.9);
  putAt(c, spr(`tyo${on ? 1 : 0},${h}`, -20, -8, 20, h + 14, () => {
    lampion(0, 0, 28, h, on ? { col: PAL.red, dark: PAL.redD, light: PAL.redL, glow: 1 } : { col: '#8c6a72', dark: '#5b434f', light: '#b8979a', glow: 0 });
    face(circle(0, h + 5, 4), STRAW, '#9b6f33', '#f4d894', 1, 0.6);
  }, RIMW), x, e.y, sin(k.time * 2 + e.id) * 0.05 + e.sw * sin(k.time * 20) * 0.3);
  if (!on) return;
  // 残り時間
  c.strokeStyle = PAL.gold;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(x, e.y + h / 2, 23, -TAU / 4, -TAU / 4 + (TAU * e.tm) / (d.time ?? 90));
  c.stroke();
}));

// ── 火鉢 ──
registerEntLook('hibachi', only('mid', (c, e, _d, k) => {
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const r = ropeOf(k.s);
  const hot = r ? clamp(r.burn / BURN, 0, 1) : 0;
  glowAt(c, '#ff7a2e', x, e.y + 6, e.w * (0.9 + (e.hot ? 0.5 : 0)), 0.8);
  for (const [dx, s] of [[-0.24, 0.8], [0.24, 0.85], [0, 1.15]]) flame(c, x + dx * e.w, y - 8, e.h * s * (e.hot ? 1.3 + hot * 0.4 : 1), k.time + dx * 7, FIRE.warm, e.id + dx * 10);
  put(c, spr(`hibachi${e.w}`, -e.w / 2 - 6, -20, e.w / 2 + 6, 5, () => face(new Path2D(`M${-e.w / 2},-14 L${e.w / 2},-14 L${e.w / 2 - 8},0 L${-e.w / 2 + 8},0Z`), '#6d4c5c', '#3a2036', '#a27f8a', 2, 1), RIMW), x, y);
}));

// ── 大縄 ──
registerEntLook('ohnawa', (c, e, d, k, layer) => {
  const g = e.y + e.h;
  const p = k.prev.e.find((q) => q.id === e.id);
  let ang = e.ang;
  if (p && k.prev !== k.s) ang = p.ang + ((e.ang - p.ang + 1.5) % 1 - 0.5) * k.v.a;
  // 角度0=地面。上半分は奥、下半分は手前を回る
  const depth = sin(ang * TAU);
  const low = cos(ang * TAU);
  if (layer === 'back')
    for (const q of [0, 1]) {
      const x = e.x + q * e.w;
      put(c, spr('onpost', -14, -86, 14, 6, () => { slab(-6, -76, 12, 78, 2, '#a8764e', '#6d4c3f', '#d3a673', 2, 1); face(circle(0, -78, 8), PAL.red, PAL.redD, PAL.redL, 1.4, 0.8); }, RIMW), x, g);
    }
  if (layer !== (depth < 0 ? 'back' : 'front')) return;
  const hang = 70 * low;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    pts.push([e.x + e.w * t, g - 74 + hang * Math.pow(sin(t * Math.PI), 0.55)]);
  }
  c.save();
  c.globalAlpha = depth < 0 ? 0.7 : 1;
  c.lineCap = c.lineJoin = 'round';
  for (const [w, col] of [[11, PAL.paperL], [8, '#8d5f2b'], [5.4, STRAW]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  c.restore();
  // 数えた回数
  const need = d.n ?? 5;
  for (let i = 0; i < need; i++) {
    const x = e.x + e.w / 2 + (i - (need - 1) / 2) * 24;
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(x, g - 158, 10, 0, TAU);
    c.fill();
    c.fillStyle = i < e.n ? PAL.red : fade(PAL.ink, 0.25);
    c.beginPath();
    c.arc(x, g - 158, 7, 0, TAU);
    c.fill();
  }
});

// ── 俵・受け口 ──
registerEntLook('tawara', only('front', (c, e, _d, k) => {
  if (e.back > 0) return;
  const [x, y] = posOf(e, k);
  put(c, spr('tawara2', -18, -15, 18, 15, () => {
    slab(-14, -11, 28, 22, 8, STRAW, '#9b6f33', '#f4d894', 2, 1);
    for (const q of [-8, 0, 8]) if (!pen.edge) inner(rr(q - 1.6, -11, 3.2, 22, 1), '#8d5f2b');
  }, RIMW), x + 14, y + 12);
}));
registerEntLook('ukeguchi', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const full = e.n >= (d.n ?? 1);
  put(c, spr(`uke${e.w},${e.h},${full ? 1 : 0}`, -8, -10, e.w + 8, e.h + 6, () => {
    plank(0, e.h * 0.36, e.w, e.h * 0.64, { seed: 4 });
    slab(-4, e.h * 0.3, e.w + 8, 9, 2, full ? '#3f8a63' : PAL.red, full ? '#1f5a44' : PAL.redD, '', 1.4);
    stud(8, e.h * 0.7, 3);
    stud(e.w - 8, e.h * 0.7, 3);
  }, RIMW), e.x, e.y + (e.pop ? sin(e.pop) * 2 : 0));
  if (full) return;
  c.fillStyle = PAL.gold;
  const y = e.y - 14 + sin(k.time * 6) * 4;
  c.beginPath();
  c.moveTo(e.x + e.w / 2 - 10, y);
  c.lineTo(e.x + e.w / 2 + 10, y);
  c.lineTo(e.x + e.w / 2, y + 13);
  c.fill();
});

// ── 縄玉 ──
registerEntLook('nawadama', only('front', (c, e, _d, k) => {
  const [x, y] = posOf(e, k);
  const R = e.r;
  const ram = e.ram > 0 ? sin(e.ram * 1.2) * 6 : 0;
  putAt(c, spr(`nawadama${R}`, -R - 8, -R - 8, R + 8, R + 8, () => {
    face(circle(0, 0, R), '#7d3a5e', '#2f0b2b', '#b06a8c', 7, 3);
    if (pen.edge) return;
    pen.c.save();
    pen.c.clip(circle(0, 0, R));
    for (let i = 0; i < 9; i++) {
      const a = hash(i, 7) * TAU;
      const q = R * (0.2 + hash(i, 2) * 0.6);
      rope([...Array(17)].map((_, n) => [cos(a) * R * 1.1 * (1 - n / 8) - sin(a) * q * 0.7, sin(a) * R * 1.1 * (1 - n / 8) + cos(a) * q * 0.7]) as [number, number][], 12, i % 3 ? {} : { base: '#93406f', dark: '#3c1233', light: '#c77ba3' });
    }
    pen.c.restore();
  }, EVIL), x + R + ram, y + R, e.ang);
  const [lx, ly] = lookAt(PC(k), x + R, y + R);
  for (const q of [-1, 1]) evilEye(c, x + R + ram + R * 0.25 + q * R * 0.26, y + R - 4, R * 0.17, [lx, ly], 1, e.ram ? 1 : 0.6, q * 0.4);
}));

// ── しずく ──
registerEntLook('shizuku', only('front', (c: C2D, e, d, k) => {
  const [x, y] = posOf(e, k);
  const u = e.drop ? 1 : clamp((e.tm - (d.every ?? 120) + 50) / 50, 0, 1);
  if (u <= 0) return;
  c.fillStyle = '#ffffff';
  for (const [r, col] of [[8, '#ffffff'], [5.6, '#5fb7d8']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x + 6, y + 9, r * u, 0, Math.PI);
    c.lineTo(x + 6, y + 9 - r * 2 * u);
    c.closePath();
    c.fill();
  }
}));
