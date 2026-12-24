// 6章の部品の絵。危ない物は深い紫と桃色のふち(ON の色)、押せる物は明るい紙のふち。
import { drawFace } from '../../art/hero.ts';
import { PAL, fade } from '../../art/ink.ts';
import { ON, ON_EDGE, circle, evilEye, face, flat, glowAt, inner, lump, plank, poly, put, putAt, rr, slab, spr, tassel, twinkle, wire } from '../../art/props/kit.ts';
import { keyLine, keycap, text, textWidth } from '../../art/ui.ts';
import { clamp } from '../../core/dmath.ts';
import { keyOf, withKeys } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { PROPS } from '../../art/props.ts';
import { sigOn } from '../../art/props/signal.ts';
import type { PropCtx } from '../../art/props/kit.ts';
import type { EntDef } from '../level.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';

type C2D = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const RIM = { edge: 2.6, edgeCol: PAL.paperL, shadow: 0.3 } as const;
const BAD = { edge: 2.4, edgeCol: ON_EDGE, shadow: 0.28 } as const;
const WHO = [
  { c: PAL.michi, d: PAL.michiD, l: PAL.michiL },
  { c: PAL.zure, d: PAL.zureD, l: PAL.zureL },
] as const;
/** 前のフレームの同じ部品との間を補う */
function mid(e: Ent, k: LookCtx, key: string): number {
  const p = k.prev.e.find((q) => q.id === e.id);
  if (!p || Math.abs(p[key] - e[key]) > 60) return e[key];
  return p[key] + (e[key] - p[key]) * k.v.a;
}
/** 紙の札。天井側でも字は正しい向き */
function tag(c: C2D, s: string, x: number, y: number, o: { size?: number; bg?: string; col?: string } = {}): void {
  const size = o.size ?? 14;
  const w = textWidth(c, s, { size }) + 16;
  c.fillStyle = fade(PAL.ink, 0.25);
  c.fillRect(x - w / 2 + 1.5, y - size * 0.8 + 2, w, size * 1.6);
  c.fillStyle = o.bg ?? PAL.paperL;
  c.fillRect(x - w / 2, y - size * 0.8, w, size * 1.6);
  text(c, s, x, y, { size, align: 'center', base: 'middle', color: o.col ?? PAL.ink });
}

// ── 赤いボタン ──
registerEntLook('akabtn', (c, e, d, k, layer) => {
  const g = d.side === 'U' ? -1 : 1;
  // 隠れボタン(ura)は、その面を歩いている人の画面に出ない。踏んだら、ばれる
  if (d.ura && k.eye >= 0 && k.s.h[k.eye as 0 | 1].g === g && !e.dn) return;
  const x = e.x + e.w / 2;
  const y = g === 1 ? e.y + e.h : e.y;
  if (layer === 'mid') {
    const p = e.dn > 0 ? 6 : 0;
    const beat = 0.5 + 0.5 * Math.sin(k.time * 4 + e.id);
    glowAt(c, PAL.red, x, y - g * 6, 28 + beat * 7, 0.55);
    c.save();
    c.translate(x, y);
    c.scale(1, g);
    put(c, spr('sky-aka-cap' + p, -20, -20, 20, 6, () => {
      face(rr(-10.5, -13 + p, 21, 14, 7), PAL.red, PAL.redD, PAL.redL, 2.6, 1.6);
      inner(rr(-6, -10.6 + p, 7, 2.6, 1.3), '#ffd0cb');
      slab(-15, -4, 30, 5, 2, '#4a3142', '#2b1d2e', '#6d4b60', 1.4, 0.8);
      for (const q of [-11, -4, 3, 10]) inner(poly(q - 2, -4, q + 2, -4, q, 1, q - 4, 1), PAL.gold);
    }, RIM), 0, 0);
    c.restore();
    return;
  }
  if (layer !== 'front') return;
  const s: string = d.label ?? (d.ura && k.eye >= 0 ? '教えて!' : '押すな');
  if (!s) return;
  const near = Math.min(...k.s.h.map((h, i) => Math.abs(k.at[i as 0 | 1].x + 13 - x) + (h.g === g ? 0 : 400)));
  const by = y - g * 40;
  c.save();
  if (near < 44) c.globalAlpha = 0.3; // 人が来たら、札は引っこむ
  tag(c, s, x, by, { size: 14, bg: d.both || d.ura ? PAL.goldL : PAL.paperL, col: d.both ? PAL.ink : PAL.redD });
  c.restore();
  if (d.both)
    for (const i of [0, 1] as const) {
      c.globalAlpha = e.m & (1 << i) ? 1 : 0.35;
      drawFace(c, i, x + (i ? 36 : -36), by, 9, e.m & (1 << i) ? 'happy' : 'normal');
      c.globalAlpha = 1;
    }
});

// ── 反転太鼓 ──
registerEntLook('sky_taiko', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const g = d.side === 'U' ? -1 : 1;
  const x = e.x + e.w / 2;
  const y = g === 1 ? e.y + e.h : e.y; // 地面の線
  const w = e.w;
  const W = d.who === undefined ? { c: PAL.wood, d: PAL.woodD, l: PAL.woodL } : WHO[d.who as 0 | 1];
  const hit = e.hit > 0 ? Math.sin(e.hit * 1.7) * e.hit * 0.45 : 0;
  c.save();
  c.translate(x, y);
  c.scale(1, g);
  if (e.lit && d.who !== undefined) glowAt(c, W.l, 0, 6, w * 0.72, 0.85, k.time * 0.2);
  put(c, spr(`sky-taiko${w}-${d.who ?? 9}`, -w / 2 - 6, -6, w / 2 + 6, 46, () => {
    face(rr(-w / 2 + 3, 1, w - 6, 40, 9), W.c, W.d, W.l, 4, 2);
    inner(rr(-w / 2 + 3, 9, w - 6, 5, 0), fade(PAL.goldL, 0.85));
    for (let i = 0; i < w / 12 - 1; i++) inner(circle(-w / 2 + 12 + i * 12, 11.5, 2.1), PAL.goldD);
    slab(-w / 2, 0, w, 7, 3, '#fff3da', '#d9b98e', '#fffdf4', 1.6, 1);
  }, RIM), 0, 0);
  // 皮のふるえ
  c.fillStyle = '#fffaf0';
  c.beginPath();
  c.moveTo(-w / 2 + 3, 1.5);
  c.quadraticCurveTo(0, 1.5 + hit * 1.6, w / 2 - 3, 1.5);
  c.lineTo(w / 2 - 3, 4);
  c.quadraticCurveTo(0, 4 + hit * 1.6, -w / 2 + 3, 4);
  c.fill();
  c.restore();
  // 叩いてほしい人の顔。灯がともると笑う
  if (d.who !== undefined) {
    const fy = y + g * 27;
    c.fillStyle = e.lit ? PAL.goldL : fade(PAL.ink, 0.55);
    c.beginPath();
    c.arc(x, fy, 13, 0, TAU);
    c.fill();
    c.globalAlpha = e.lit ? 1 : 0.75;
    drawFace(c, d.who, x, fy, 10.5, e.lit ? 'happy' : 'normal');
    c.globalAlpha = 1;
    if (e.lit) for (const q of [-1, 1]) twinkle(c, x + q * (w / 2 - 14), fy + Math.sin(k.time * 5 + q) * 3, 5, PAL.goldL);
  }
});

// ── 色の門 ──
registerEntLook('irogate', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const W = WHO[e.who as 0 | 1];
  const own = k.s.h[e.who as 0 | 1];
  const wind = clamp(1 - Math.abs(own.x + 13 - e.x - e.w / 2) / 40, 0, 1) * (own.y < e.y + e.h && own.y + own.h > e.y ? 1 : 0);
  glowAt(c, W.l, e.x + e.w / 2, e.y + e.h / 2, 60, 0.35);
  put(c, spr(`sky-iro${e.w}x${e.h}-${e.who}`, -8, -8, e.w + 8, e.h + 8, () => {
    slab(-5, -3, e.w + 10, 8, 2, PAL.goldD, PAL.woodX, PAL.gold, 2);
    slab(-5, e.h - 5, e.w + 10, 8, 2, PAL.goldD, PAL.woodX, PAL.gold, 2);
  }, RIM), e.x, e.y);
  const n = 3;
  const cw = e.w / n;
  for (let i = 0; i < n; i++) {
    const sw = Math.sin(k.time * 2 + i) * 1.5 + wind * (i - 1) * 9;
    c.fillStyle = i & 1 ? W.d : W.c;
    c.globalAlpha = 0.92 - wind * 0.4;
    c.beginPath();
    c.moveTo(e.x + i * cw, e.y + 5);
    c.lineTo(e.x + (i + 1) * cw, e.y + 5);
    c.quadraticCurveTo(e.x + (i + 1) * cw + sw, e.y + e.h / 2, e.x + (i + 1) * cw + sw * 0.4, e.y + e.h - 5);
    c.lineTo(e.x + i * cw + sw * 0.4, e.y + e.h - 5);
    c.quadraticCurveTo(e.x + i * cw + sw, e.y + e.h / 2, e.x + i * cw, e.y + 5);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = PAL.paperL;
  c.beginPath();
  c.arc(e.x + e.w / 2, e.y + e.h / 2, 16, 0, TAU);
  c.fill();
  drawFace(c, e.who, e.x + e.w / 2, e.y + e.h / 2, 13, wind > 0.3 ? 'happy' : 'normal');
});

// ── 座布団 ──
registerEntLook('za', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const g = d.side === 'U' ? -1 : 1;
  const x = e.x + e.w / 2;
  const y = g === 1 ? e.y + e.h : e.y;
  const w = e.w;
  if (e.n) glowAt(c, PAL.goldL, x, y - g * 6, 54, 0.8);
  c.save();
  c.translate(x, y);
  c.scale(1, g);
  put(c, spr(`sky-za${w}${e.n ? 1 : 0}`, -w / 2 - 12, -21, w / 2 + 12, 10, () => {
    const q = e.n ? 3 : 0;
    const p = new Path2D();
    p.moveTo(-w / 2 - 2, -11 + q);
    p.quadraticCurveTo(0, -15 + q * 1.6, w / 2 + 2, -11 + q);
    p.quadraticCurveTo(w / 2 + 7, -3, w / 2 + 1, 1);
    p.quadraticCurveTo(0, 3, -w / 2 - 1, 1);
    p.quadraticCurveTo(-w / 2 - 7, -3, -w / 2 - 2, -11 + q);
    face(p, e.n ? '#f7a23b' : '#d8566d', e.n ? '#c4641f' : '#98305a', e.n ? '#ffd98a' : '#f58ca0', 2.4, 1.4);
    inner(rr(-w / 2 + 6, -6.5 + q * 0.6, w - 12, 1.8, 0.9), fade(PAL.goldL, 0.9));
    for (const s of [-1, 1]) tassel(s * (w / 2 + 2), -6 + q, 5, 9, s + 2);
  }, RIM), 0, 0);
  if (!e.n) {
    // まだだれも乗っていない。ここへ、の矢印
    const b = Math.sin(k.time * 4 + e.id) * 3;
    c.lineCap = c.lineJoin = 'round';
    for (const [col, lw] of [[fade(PAL.ink, 0.75), 7], [PAL.goldL, 3.6]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      for (const o of [0, 9]) {
        c.moveTo(-8, -38 + b + o);
        c.lineTo(0, -31 + b + o);
        c.lineTo(8, -38 + b + o);
      }
      c.stroke();
    }
  }
  c.restore();
});

// ── 大名行列 ──
/** 行列の1人。左を向いて、足の裏が原点。kind 0=毛槍の奴 1=旗持ち 2=侍 3=駕籠(幅2.4タイル) */
function retsuSpr(kind: number, f: number): ReturnType<typeof spr> {
  return spr(`sky-retsu${kind}-${f}`, kind === 3 ? -48 : -24, -68, kind === 3 ? 48 : 24, 4, () => {
    const leg = (x: number) => {
      const s = f ? 4 : -4;
      flat(poly(x - 5, -13, x + 1, -13, x + s - 2, 0, x + s - 8, 0), ON.x);
      flat(poly(x - 1, -13, x + 5, -13, x - s + 6, 0, x - s, 0), ON.d);
    };
    const man = (x: number, hat: boolean) => {
      leg(x);
      face(rr(x - 10, -33, 20, 22, 7), ON.b, ON.d, ON.l, 2.4, 1.2);
      inner(poly(x - 10, -22, x + 10, -22, x + 10, -18, x - 10, -18), ON.m);
      flat(circle(x - 1, -38, 8.6), '#f0d9cf');
      // へのじの眉と、とんがった目
      wire([x - 8, -41, x - 3.4, -39], ON.x, 2.2);
      wire([x + 4.6, -41, x + 0.6, -39], ON.x, 2.2);
      inner(circle(x - 5, -36.6, 1.5), ON.x);
      inner(circle(x + 1.4, -36.6, 1.5), ON.x);
      wire([x - 4.6, -32.4, x - 2, -33.4, x + 0.8, -32.4], ON.x, 1.4);
      if (hat) face(poly(x - 14, -41, x, -53, x + 13, -41), ON.l, ON.b, ON.p, 2, 1.2);
      else face(poly(x - 7, -45, x + 7, -45, x + 9, -40, x - 9, -40), ON.x, ON.x, ON.b);
    };
    if (kind === 0) {
      wire([-13, -4, -11, -50], '#7a4a37', 3, true);
      const p = new Path2D();
      for (const [a, b, r] of [[-11, -54, 7], [-15, -50, 5], [-7, -50, 5], [-11, -60, 4]]) p.addPath(circle(a, b, r));
      lump(p, ON.r, ON.m, ON.p);
      man(2, false);
    } else if (kind === 1) {
      wire([12, -8, 12, -63], '#7a4a37', 2.6, true);
      face(poly(12, -63, -10, -61, -10, -47, 12, -49), PAL.paperL, '#d9c1cf', '#ffffff', 1.6);
      inner(poly(1, -59.5, 6, -51, -4, -51), ON.m);
      man(0, false);
    } else if (kind === 2) man(0, true);
    else {
      wire([-44, -44, 44, -44], '#8a5a3c', 5, true);
      for (const x of [-33, 33]) man(x, true);
      face(rr(-19, -42, 38, 32, 3), '#5b2a63', ON.d, '#8b4a90', 2.6, 1.4);
      face(poly(-24, -42, -17, -52, 17, -52, 24, -42), PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
      inner(rr(-13, -37, 26, 17, 2), ON.x);
      for (let i = 0; i < 6; i++) inner(rr(-12 + i * 4.3, -37, 1.4, 17, 0), '#b98a4a');
      inner(poly(0, -34, 5, -25, -5, -25), PAL.goldL);
    }
  }, BAD);
}
/** 陣幕。行列が出入りする所。dir は行列の進む向き */
function maku(c: C2D, x: number, y: number, dir: number): void {
  c.save();
  c.translate(x, y);
  c.scale(-dir, 1);
  put(c, spr('sky-maku', -8, -82, 34, 8, () => {
    const cols = [ON.b, '#efe3f0'];
    for (let i = 0; i < 4; i++) face(rr(0, -70 + i * 17.5, 26, 18, 0), cols[i & 1], i & 1 ? '#cdb9d3' : ON.d);
    wire([1, 0, 1, -76], PAL.woodL, 4.4, true);
    wire([26, 0, 26, -76], PAL.woodL, 4.4, true);
    wire([-3, -72, 30, -72], PAL.gold, 3.4, true);
    inner(circle(13, -36, 9), PAL.paperL);
    inner(poly(13, -43, 19.5, -31.5, 6.5, -31.5), ON.m);
  }, RIM), 0, 0);
  c.restore();
}
registerEntLook('gyoretsu', (c, e, d, k, layer) => {
  const g = e.gs as number;
  const foot = g === 1 ? e.y + e.h : e.y;
  const go = T * (d.go ?? 41);
  if (layer === 'front') {
    c.save();
    c.translate(0, foot);
    c.scale(1, g);
    maku(c, e.bx, 0, e.dir);
    maku(c, e.bx + e.dir * go, 0, -e.dir);
    c.restore();
    return;
  }
  if (layer !== 'mid' || e.st !== 1) return;
  const len = T * (d.len ?? 6);
  const hd = mid(e, k, 'hd');
  c.save();
  c.beginPath();
  c.rect(Math.min(e.bx, e.bx + e.dir * go), e.y - 40, go, e.h + 80);
  c.clip();
  c.translate(hd, foot);
  c.scale(-e.dir, g);
  // 触れると危ない幅を、足もとの帯で見せる
  c.fillStyle = fade(ON.m, 0.4);
  c.fillRect(0, -5, len, 5);
  const seat: [number, number][] = [[0, 16], [1, 47]];
  let x = 64;
  while (x < len - 26) {
    if (seat.length === 2 && x + 94 <= len) {
      seat.push([3, x + 46]);
      x += 94;
    } else {
      seat.push([2, x + 15]);
      x += 31;
    }
  }
  seat.forEach(([kind, sx], i) => {
    const f = Math.floor(k.time * 6 + i) & 1;
    put(c, retsuSpr(kind, f), sx, f ? -1.5 : 0);
  });
  c.restore();
  // 先頭の「下に〜」
  const run = Math.abs(hd - e.bx);
  if (run > 40 && run < go && e.tm % 170 < 80) tag(c, '下に〜', hd - e.dir * 20, foot - g * 84, { size: 15, bg: ON.b, col: PAL.paperL });
});

// ── よろい蟹 ──
function kaniShell(): void {
  const p = new Path2D();
  p.moveTo(-44, -14);
  p.bezierCurveTo(-46, -66, 46, -66, 44, -14);
  p.closePath();
  face(p, '#4a2a78', ON.d, '#8a66c4', 4, 2);
  // 兜のしころと鋲
  inner(poly(-45, -20, 45, -20, 47, -12, -47, -12), PAL.goldD);
  inner(poly(-45, -20, 45, -20, 45, -17.6, -45, -17.6), PAL.goldL);
  for (const q of [-26, -9, 9, 26]) wire([q * 0.55, -50 + Math.abs(q) * 0.12, q * 1.15, -22], ON.b, 2);
  for (const q of [-31, -16, 0, 16, 31]) inner(circle(q, -28 + Math.abs(q) * 0.05, 2.4), PAL.gold);
}
registerEntLook('yoroi', (c, e, _d, k, layer) => {
  if (layer !== 'mid' || e.st === 4) return;
  const g = e.gs as number;
  const x = mid(e, k, 'x') + e.w / 2;
  const foot = g === 1 ? e.y + e.h : e.y;
  c.save();
  c.translate(x + (e.st === 1 ? Math.sin(k.time * 50) * 1.5 : 0), foot);
  c.scale(e.dir > 0 ? -1 : 1, g);
  if (e.st === 1) {
    c.beginPath();
    c.rect(-70, -90, 140, 90);
    c.clip();
    c.translate(0, clamp(e.tm / 40, 0, 0.62) * 62);
  } else if (e.st === 0) {
    // 出番の前。甲羅のてっぺんと目だけ出して、待っている
    c.beginPath();
    c.rect(-70, -90, 140, 90);
    c.clip();
    c.translate(0, 38 + Math.sin(k.time * 2 + e.id) * 1.5);
  }
  const f = e.st === 2 ? Math.sin(e.wk * 0.35) : 0;
  c.strokeStyle = ON.l;
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const p = f * (i & 1 ? 1 : -1) * 4;
      c.beginPath();
      c.moveTo(s * (14 + i * 7), -18);
      c.lineTo(s * (27 + i * 8) + p, -22 + i * 2);
      c.lineTo(s * (31 + i * 7) + p, -2);
      c.stroke();
    }
  if (e.st === 3) {
    // ぱっかり割れて飛ぶ
    const u = 1 - e.tm / 40;
    c.globalAlpha = 1 - u;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * u * 46, -u * 60 + u * u * 80);
      c.rotate(s * u * 1.3);
      c.beginPath();
      c.moveTo(0, -80);
      c.lineTo(5, -44);
      c.lineTo(-5, -30);
      c.lineTo(3, 0);
      c.lineTo(s * 80, 0);
      c.lineTo(s * 80, -80);
      c.closePath();
      c.clip();
      put(c, spr('sky-kani-kora', -52, -62, 52, -4, kaniShell, BAD), 0, 0);
      c.restore();
    }
    c.globalAlpha = 1;
  } else {
    const snap = Math.sin(k.time * 6 + e.id) > 0.5 ? 1 : 0;
    put(c, spr('sky-kani-has' + snap, -64, -46, -20, 0, () => {
      flat(poly(-34, -22, -40, -30, -46, -26, -38, -18), ON.l);
      face(circle(-48, -27, 9, 8), '#8a2f7a', ON.d, ON.p, 2.4, 1.3);
      inner(poly(-59, -30 - snap * 3, -46, -27, -59, -25 + snap * 3), ON.x);
    }, BAD), 0, 0);
    const kan = e.kan > 20 ? Math.sin(e.kan * 2) * 2 : 0;
    put(c, spr('sky-kani-hara', -40, -24, 40, -2, () => face(rr(-34, -18, 68, 12, 6), ON.m, ON.d, ON.r, 2.4, 1.2), BAD), 0, 0);
    put(c, spr('sky-kani-kora', -52, -62, 52, -4, kaniShell, BAD), kan, 0);
    // 三日月の前立て
    put(c, spr('sky-kani-tsuki', -20, -76, 20, -44, () => {
      const p = new Path2D();
      p.moveTo(-15, -70);
      p.quadraticCurveTo(0, -42, 15, -70);
      p.quadraticCurveTo(0, -54, -15, -70);
      face(p, PAL.gold, PAL.goldD, PAL.goldL, 1.8, 1);
    }, RIM), kan - 18, 6);
    const look: [number, number] = [-0.8, 0.2];
    evilEye(c, -26, -10, 5, look, e.kan ? 0.2 : 1, 0, 0.25);
    evilEye(c, -10, -9, 5, look, e.kan ? 0.2 : 1, 0, -0.25);
  }
  c.restore();
});

// ── 鐘 ──
registerEntLook('sky_kane', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const sw = e.hit > 0 ? Math.sin(e.hit * 0.5) * e.hit * 0.012 : Math.sin(k.time * 1.4 + e.id) * 0.04;
  if (e.lit) glowAt(c, PAL.goldL, x, e.y + 32, 54, 0.8, k.time * 0.3);
  putAt(c, spr('sky-kane' + (e.lit ? 1 : 0), -20, -4, 20, 62, () => {
    const p = new Path2D();
    p.moveTo(-9, 10);
    p.quadraticCurveTo(-13, 34, -15, 52);
    p.lineTo(15, 52);
    p.quadraticCurveTo(13, 34, 9, 10);
    p.quadraticCurveTo(0, 2, -9, 10);
    const a = e.lit ? [PAL.gold, PAL.goldD, PAL.goldL] : ['#6f8f86', '#3f5a58', '#a8c4b4'];
    wire([0, 0, 0, 8], PAL.red, 4, true);
    face(p, a[0], a[1], a[2], 3, 1.6);
    inner(rr(-13, 40, 26, 2.6, 0), a[1]);
    inner(rr(-11, 18, 22, 2, 0), a[1]);
    inner(circle(0, 31, 4.4), a[2]);
    slab(-3, 50, 6, 8, 2, PAL.woodL, PAL.woodD);
  }, RIM), x, e.y, sw);
});

// ── ため込みの目盛り ──
registerEntLook('tame', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + T / 2;
  const y = e.y + T / 2;
  const u = clamp(e.n / (d.time ?? 120), 0, 1);
  const on = (d.in as (string | number)[]).map((ch) => sigOn(k as PropCtx, { t: '', ch } as EntDef));
  if (e.act || u >= 1) glowAt(c, PAL.goldL, x, y, 60, 0.8);
  put(c, spr('sky-tame', -34, -34, 34, 34, () => {
    face(circle(0, 0, 30), PAL.wood, PAL.woodD, PAL.woodL, 2.6, 1.4);
    inner(circle(0, 0, 25), '#40335e');
  }, RIM), x, y);
  // まわりの輪が、たまった分
  c.lineWidth = 6;
  c.strokeStyle = u >= 1 ? PAL.goldL : e.act ? PAL.gold : PAL.goldD;
  c.beginPath();
  c.arc(x, y, 21.5, -Math.PI / 2, -Math.PI / 2 + u * TAU);
  c.stroke();
  // 表と裏の、2つのボタン。踏まれているほうが光る
  for (const [n, g] of [[0, -1], [1, 1]] as const) {
    const q = on[n] || u >= 1;
    c.fillStyle = q ? PAL.goldL : fade(PAL.paperL, 0.35);
    c.beginPath();
    c.roundRect(x - 10, y + g * 7 - 4 + (q ? -g * 2 : 0), 20, 8, 3);
    c.fill();
  }
  c.fillStyle = PAL.paperL;
  c.fillRect(x - 14, y - 1, 28, 2);
  if (u >= 1) twinkle(c, x, y, 13 + Math.sin(k.time * 5) * 2, PAL.paperL);
  else tag(c, '2人で踏む', x, y + 44, { size: 14 });
});

// ── 裏の人にしか見えないノコ ──
registerEntLook('sky_noko', (c, e, d, k, layer) => {
  const x = mid(e, k, 'x') + e.r;
  const y = mid(e, k, 'y') + e.r;
  if (layer === 'back') { PROPS.saw(c, e, d, k as PropCtx, 'back'); return; }
  if (layer !== 'mid') return;
  let a = 1;
  let tell = false;
  if (k.eye >= 0) {
    const h = k.s.h[k.eye as 0 | 1];
    const m = k.s.h[1 - k.eye];
    const side = y < e.by + T / 2 ? 1 : -1; // ノコがいる面を歩く人の、重力の向き
    // 板の端では2人に見える。そこから消えていく
    const x0 = e.bx + T;
    const x1 = e.bx + (d.path?.[0]?.[0] ?? 20) * T - T;
    const edge = clamp(Math.max(x0 - x, x - x1) / T + 1, 0, 1);
    if (side === h.g) a = edge;
    else if (side === m.g && !m.gone) {
      // 近づく速さから、あと何フレームで当たるかを見る。後ろから追いついていくときも出す
      const gap = m.x + 13 - x;
      const near = (gap > 0 ? 1 : -1) * (e.dir * side * (d.spd ?? 1.8) - m.vx);
      tell = Math.abs(gap) < T * 2.6 || (near > 0.2 && Math.abs(gap) < T * 12 && Math.abs(gap) / near < 110);
    }
  }
  if (a <= 0.02) return;
  c.save();
  c.globalAlpha *= a;
  PROPS.saw(c, e, d, k as PropCtx, 'mid');
  c.restore();
  if (tell) {
    // 相方には見えていない。教えて
    const b = Math.sin(k.time * 12) * 2;
    tag(c, '教えて!', x, y + (y < e.by + T / 2 ? -34 : 34) + b, { size: 15, bg: PAL.goldL });
  }
});

// ── 天井からの札 ──
registerEntLook('skysign', (c, e, d, _k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + e.w / 2;
  const up = d.side !== 'D';
  const y = up ? e.y + 26 : e.y + 6;
  const parts = withKeys(d.text ?? '');
  const w = Math.round(keyLine(c, parts, 0, 0, { size: 16, draw: false }) + 26);
  c.strokeStyle = PAL.woodD;
  c.lineWidth = 2;
  c.beginPath();
  for (const q of [-1, 1]) {
    c.moveTo(x + q * (w / 2 - 10), up ? e.y : e.y + 32);
    c.lineTo(x + q * (w / 2 - 10), y);
  }
  c.stroke();
  put(c, spr('sky-ssign' + w, -w / 2 - 4, -20, w / 2 + 4, 20, () => plank(-w / 2, -14, w, 28, { r: 5, top: 1 }), RIM), x, y);
  if (parts.length === 1 && typeof parts[0] === 'string') text(c, parts[0], x, y, { size: 16, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.woodX });
  else keyLine(c, parts, x, y, { size: 16, align: 'center', color: PAL.paperL });
});

// ── 回る畳 ──
registerEntLook('kaeshi', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const rot = d.rot ?? 16;
  const warn = d.warn ?? 60;
  const p = e.tm <= 0 ? clamp((-e.tm + k.v.a) / rot, 0, 1) : 0;
  const hot = e.tm > 0 && e.tm <= warn ? 1 - e.tm / warn : 0;
  const cs = Math.cos(p * Math.PI);
  const w = e.w;
  const x = e.x + w / 2 + (hot ? Math.sin(k.time * 55) * hot * 1.6 : 0);
  const y = e.y + T / 2;
  // n は回った回数。奇数なら、畳が下を向いている
  const before = (e.n - (e.tm <= 0 ? 1 : 0)) & 1;
  const tatamiUp = (before ? -1 : 1) * (cs >= 0 ? 1 : -1) > 0;
  const hh = 16 * Math.abs(cs) + 30 * Math.sin(p * Math.PI);
  if (hot) glowAt(c, PAL.orange, x, y, w * 0.7, 0.3 + hot * 0.6);
  if (hot || (p > 0 && p < 1)) {
    c.strokeStyle = fade(PAL.goldL, 0.5 + hot * 0.5);
    c.lineWidth = 4;
    for (const s of [-1, 1]) {
      const a0 = s > 0 ? -1 : Math.PI - 1;
      c.beginPath();
      c.arc(x + s * (w / 2 + 2), y, 22, a0, a0 + 2 * Math.max(hot, 0.3));
      c.stroke();
    }
  }
  c.save();
  c.translate(x, y);
  c.scale(1, hh / 16);
  put(c, spr('sky-kaeshi' + (tatamiUp ? 1 : 0), -w / 2 - 4, -20, w / 2 + 4, 20, () => {
    slab(-w / 2, -16, w, 32, 2, '#8a5d3c', '#5b3826', '#b98257', 2);
    const a = tatamiUp ? -16 : 5;
    face(rr(-w / 2, a, w, 11, 1), '#a9b558', '#7a8640', '#d3dc8a', 1.6, 1);
    for (let i = 1; i < w / 6; i++) inner(rr(-w / 2 + i * 6, a + 1, 0.9, 9, 0), '#8a9548');
    for (const s of [-1, 1]) inner(rr(s > 0 ? w / 2 - 9 : -w / 2, a, 9, 11, 1), PAL.red);
  }, RIM), 0, 0);
  c.restore();
});

// ── 裏表シーソー ──
registerEntLook('uraita', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const w = e.w;
  const x = e.x + w / 2;
  const y = e.by + T / 2;
  const tl = mid(e, k, 'tilt');
  const bad = clamp(Math.abs(tl) / (d.slip ?? 20), 0, 1);
  if (bad > 0.6) glowAt(c, PAL.red, x, y, w * 0.4, (bad - 0.6) * 1.6);
  put(c, spr('sky-ura-jiku', -26, -30, 26, 30, () => {
    for (const s of [-1, 1]) face(poly(-15, s * 27, 15, s * 27, 0, s * 4), PAL.stone, PAL.stoneD, PAL.stoneL, 2);
  }, RIM), x, y);
  putAt(c, spr('sky-uraita' + w, -w / 2 - 5, -20, w / 2 + 5, 20, () => {
    slab(-w / 2, -16, w, 32, 3, '#8a5d3c', '#5b3826', '#b98257', 2);
    face(rr(-w / 2, -16, w, 11, 2), '#a9b558', '#7a8640', '#d3dc8a', 1.6, 1);
    for (let i = 0; i < w / T; i++) inner(rr(-w / 2 + i * T - 2, -16, 4, 11, 0), PAL.red);
    for (let i = 0; i < w / 16; i++) wire([-w / 2 + 4 + i * 16, 4, -w / 2 + 14 + i * 16, 4], '#6f452c', 1.4);
    inner(circle(0, 0, 7), PAL.gold);
    inner(circle(0, 0, 3), PAL.goldD);
  }, RIM), x, y, (tl / 360) * TAU);
});

// ── 花火 ──
registerEntLook('hanabi', (c, e, _d, k, layer) => {
  if ((layer !== 'back' && layer !== 'front') || !e.st) return;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const u = e.p as number;
  const col = [PAL.pink, PAL.goldL, PAL.zureL, PAL.purpleL][e.id % 4];
  c.save();
  if (e.st === 1 && layer === 'back') {
    // 開く範囲の輪郭。中から満ちていく
    c.strokeStyle = fade(ON_EDGE, 0.35 + u * 0.6);
    c.fillStyle = fade(ON.m, 0.08 + u * 0.16);
    c.lineWidth = 3;
    c.setLineDash([12, 9]);
    c.lineDashOffset = -k.time * 40;
    c.beginPath();
    if (e.pil) c.rect(e.x + 4, e.y, e.w - 8, e.h);
    else c.arc(cx, cy, e.r - 5, 0, TAU);
    c.fill();
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = fade(ON_EDGE, 0.28);
    c.beginPath();
    if (e.pil) c.rect(e.x + 5, e.y + e.h * (1 - u), e.w - 10, e.h * u);
    else c.arc(cx, cy, (e.r - 8) * u, 0, TAU);
    c.fill();
    if (!e.pil) twinkle(c, cx, cy, 8 + Math.sin(k.time * 20) * 3, PAL.goldL);
  }
  if (e.st === 2 && layer === 'front') {
    const a = 1 - u * u * 0.5;
    if (e.pil) {
      c.fillStyle = fade(ON.r, 0.75 * a);
      c.fillRect(e.x + 4, e.y, e.w - 8, e.h);
      c.fillStyle = fade(PAL.goldL, a);
      const q = 8 + Math.sin(k.time * 50) * 4;
      c.fillRect(cx - q, e.y, q * 2, e.h);
      for (let i = 0; i < e.h / 26; i++) twinkle(c, cx + Math.sin(i * 7 + k.time * 9) * 22, e.y + ((i * 26 + k.time * 300) % e.h), 7, col);
    } else {
      const R = (e.r - 6) * clamp(0.45 + u * 1.4, 0, 1);
      glowAt(c, col, cx, cy, R * 1.1, a * 0.9);
      // 当たる範囲。きれいでも、赤紫の中はだめ
      c.fillStyle = fade(ON.r, 0.42 * a);
      c.strokeStyle = fade(ON_EDGE, a);
      c.lineWidth = 6;
      c.beginPath();
      c.arc(cx, cy, e.r - 8, 0, TAU);
      c.fill();
      c.stroke();
      c.lineCap = 'round';
      for (const [n, f, w] of [[22, 1, 5], [16, 0.66, 4], [9, 0.34, 4]] as const) {
        c.strokeStyle = fade(n === 16 ? PAL.paperL : col, a);
        c.lineWidth = w;
        for (let i = 0; i < n; i++) {
          const q = (i / n) * TAU + f;
          c.beginPath();
          c.moveTo(cx + Math.cos(q) * R * f * 0.72, cy + Math.sin(q) * R * f * 0.72);
          c.lineTo(cx + Math.cos(q) * R * f, cy + Math.sin(q) * R * f);
          c.stroke();
          twinkle(c, cx + Math.cos(q) * R * f, cy + Math.sin(q) * R * f, 6, PAL.goldL);
        }
      }
    }
  }
  c.restore();
});

// ── 夜空と天の川 ──
registerEntLook('yozora', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const hw = 480 / k.cam.z + 40;
  const hh = 270 / k.cam.z + 60;
  const x0 = Math.max(e.x, k.cam.x - hw);
  const x1 = Math.min(e.x + e.w, k.cam.x + hw);
  if (x1 <= x0) return;
  const y0 = k.cam.y - hh;
  const fi = (d.in ?? 0) * T;
  const fo = (d.out ?? 0) * T;
  const at = (x: number): number => Math.min(fi ? clamp((x - e.x) / fi, 0, 1) : 1, fo ? clamp((e.x + e.w - x) / fo, 0, 1) : 1);
  c.save();
  c.beginPath();
  c.rect(x0, y0, x1 - x0, hh * 2);
  c.clip();
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, fade('#1b2350', 0.84 * at(x0 + ((x1 - x0) * i) / 8)));
  c.fillStyle = g;
  c.fillRect(x0, y0, x1 - x0, hh * 2);
  const a = at((x0 + x1) / 2);
  // 天の川。背景より少しゆっくり流れる
  const px = k.cam.x * 0.55;
  c.lineCap = 'round';
  for (const [w, al] of [[190, 0.07], [120, 0.09], [60, 0.1]] as const) {
    c.strokeStyle = fade('#cfd8ff', al * a);
    c.lineWidth = w;
    c.beginPath();
    for (let i = -1; i <= 11; i++) {
      const sx = k.cam.x - hw + (i * hw * 2) / 10;
      const u = (sx - px) / 700;
      const sy = k.cam.y - 40 + Math.sin(u) * 110 + Math.sin(u * 2.7 + 1) * 24;
      if (i < 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.stroke();
  }
  // 星。決まった場所にあり、またたく
  const n0 = Math.floor((k.cam.x - hw - px) / 26);
  for (let i = n0; i < n0 + (hw * 2) / 26 + 1; i++) {
    const h = (Math.imul(i, 73856093) >>> 0) % 9973;
    const sx = i * 26 + (h % 23) + px;
    const u = (sx - px) / 700;
    const near = i % 3 !== 0;
    const sy = near ? k.cam.y - 40 + Math.sin(u) * 110 + ((h >> 3) % 170) - 85 : y0 + (h % (hh * 2));
    const tw = 0.55 + 0.45 * Math.sin(k.time * (1 + (h % 5) * 0.5) + h);
    c.fillStyle = fade(h % 4 ? '#ffffff' : PAL.goldL, tw * at(sx));
    const r = 1 + (h % 3) * 0.7;
    c.beginPath();
    c.arc(sx, sy, r, 0, TAU);
    c.fill();
    if (h % 11 === 0) twinkle(c, sx, sy, 5 + tw * 4, PAL.goldL);
  }
  c.restore();
});

// ── つながった穴の出入り口 ──
registerEntLook('tsunagi', (c, e, _d, k, layer) => {
  if (layer !== 'front' && layer !== 'back') return;
  const q = k.lv.secs[e.sec];
  if (k.s.sec !== e.sec) return;
  const t = k.time;
  c.save();
  for (const s of [-1, 1]) {
    const y = s < 0 ? q.y : q.y + q.h;
    if (layer === 'front') {
      // 体が消える所と出てくる所を、同じ金色の雲で隠す
      const g = c.createLinearGradient(0, y, 0, y - s * 46);
      g.addColorStop(0, fade(PAL.goldL, 0.95));
      g.addColorStop(0.45, fade(PAL.gold, 0.5));
      g.addColorStop(1, fade(PAL.gold, 0));
      c.fillStyle = g;
      c.fillRect(e.x, Math.min(y, y - s * 46), e.w, 46);
      c.fillStyle = PAL.paperL;
      c.beginPath();
      for (let i = 0; i <= 10; i++) c.arc(e.x + (i / 10) * e.w + Math.sin(t * 1.5 + i) * 4, y + s * 7, 15 + Math.sin(t * 2.3 + i * 2) * 3, 0, TAU);
      c.fill();
      c.fillRect(e.x, s < 0 ? y - 40 : y, e.w, 40);
    } else {
      const st = k.s.x.sky as { link?: number } | undefined;
      if (s < 0 && !st?.link) {
        // ここですれ違え、の光の帯と、向かい合う足の裏
        const mx = e.x + e.w / 2;
        const my = q.y + q.h / 2;
        const a = 0.65 + Math.sin(t * 4) * 0.25;
        const g = c.createLinearGradient(mx - 34, 0, mx + 34, 0);
        g.addColorStop(0, fade(PAL.goldL, 0));
        g.addColorStop(0.5, fade(PAL.goldL, 0.8 * a));
        g.addColorStop(1, fade(PAL.goldL, 0));
        c.fillStyle = g;
        c.fillRect(mx - 34, q.y, 68, q.h);
        const near = 13 + Math.sin(t * 4) * 5;
        for (const [i, dn] of [[k.s.h[0].g === 1 ? 0 : 1, -1], [k.s.h[0].g === 1 ? 1 : 0, 1]] as const)
          for (const w of [-9, 9]) {
            c.fillStyle = WHO[i].c;
            c.strokeStyle = PAL.paperL;
            c.lineWidth = 2.5;
            c.beginPath();
            c.ellipse(mx + w, my + dn * near, 6.5, 8.5, 0, 0, TAU);
            c.fill();
            c.stroke();
          }
      }
      // 上へ抜けた人は下から、下へ抜けた人は上から
      c.lineCap = c.lineJoin = 'round';
      c.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.7 + i / 4) % 1;
        for (const w of [0, 1] as const) {
          const up = w === 1 ? -1 : 1;
          const x = e.x + e.w * (w ? 0.72 : 0.28);
          const yy = up > 0 ? q.y + u * q.h : q.y + q.h - u * q.h;
          // 下へ落ち続ける人と、上へ落ち続ける人の色
          c.strokeStyle = fade(WHO[k.s.h[0].g === up ? 0 : 1].c, 0.5 * Math.sin(u * Math.PI));
          c.beginPath();
          c.moveTo(x - 14, yy - up * 8);
          c.lineTo(x, yy + up * 7);
          c.lineTo(x + 14, yy - up * 8);
          c.stroke();
        }
      }
    }
  }
  c.restore();
});

// ── 夜明け ──
registerEntLook('asahi', (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const hw = 480 / k.cam.z + 40;
  const x0 = Math.max(e.x - 160, k.cam.x - hw);
  const x1 = Math.min(e.x + e.w, k.cam.x + hw);
  if (x1 <= x0) return;
  const cy = k.cam.y;
  const cx = k.cam.x;
  const u = clamp(e.tm / 70, 0, 1);
  const t = k.time;
  c.save();
  c.beginPath();
  c.rect(x0, cy - 420, x1 - x0, 840);
  c.clip();
  if (u < 1) {
    const g = c.createLinearGradient(e.x - 160, 0, e.x + 160, 0);
    g.addColorStop(0, fade('#2a1c4a', 0));
    g.addColorStop(1, fade('#2a1c4a', 0.78 * (1 - u)));
    c.fillStyle = g;
    c.fillRect(x0, cy - 420, x1 - x0, 840);
  }
  if (u > 0) {
    // 光の筋と、のぼる朝日
    const y = cy + 210 - 170 * (1 - (1 - u) * (1 - u));
    glowAt(c, PAL.goldL, cx, y, 420 * u, 0.9);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU + t * 0.12;
      c.fillStyle = fade(i % 2 ? '#fff1c4' : '#ffc38a', 0.34 * u);
      c.beginPath();
      c.moveTo(cx, y);
      c.lineTo(cx + Math.cos(a - 0.09) * 900, y + Math.sin(a - 0.09) * 900);
      c.lineTo(cx + Math.cos(a + 0.09) * 900, y + Math.sin(a + 0.09) * 900);
      c.fill();
    }
    c.fillStyle = '#fff6d8';
    c.beginPath();
    c.arc(cx, y, Math.max(0, (96 + Math.sin(t * 3) * 3) * u), 0, TAU); // 出始めに半径が負にならないように
    c.fill();
    c.fillStyle = '#ffd98a';
    c.beginPath();
    c.arc(cx, y, 82 * u, 0, TAU);
    c.fill();
  }
  c.restore();
});

// ── うしろから追ってくる物 ──
registerEntLook('oikake', (c, e, d, k, layer) => {
  if (layer !== 'front' || k.s.sec !== e.sec || !e.st) return;
  const x = mid(e, k, 'x');
  if (x < k.cam.x - 900) return;
  const q = k.lv.secs[e.sec];
  const y0 = k.cam.y - 480;
  const L = k.cam.x - 900;
  const t = k.time;
  const hot = e.st === 1 ? 0.5 + 0.5 * Math.sin(t * 12) : 1;
  c.save();
  c.lineCap = 'round';
  if (d.kind === 'hanabi') {
    const g = c.createLinearGradient(x - 330, 0, x, 0);
    g.addColorStop(0, fade(ON.d, 0.92));
    g.addColorStop(0.75, fade(ON.r, 0.6));
    g.addColorStop(1, fade(PAL.pink, 0));
    c.fillStyle = g;
    c.fillRect(L, y0, x - L, 960);
    // 花は1つずつ、決まった場所で開いて消える
    for (let j = 0; j < 9; j++) {
      const n = Math.floor(t * 6) - j;
      const u = t * 6 - Math.floor(t * 6) + j;
      if (u > 7) continue;
      const cx = x - 46 - j * 20 - ((n * 37) % 40);
      const cy = q.y + (((((n * 7) % 11) + 11) % 11) / 11) * q.h;
      const R = 110 * Math.min(1, 0.35 + u * 0.4);
      const a = clamp(1.2 - u / 6, 0, 1) * hot;
      const col = [PAL.goldL, PAL.pink, PAL.zureL, PAL.purpleL][((n % 4) + 4) % 4];
      glowAt(c, col, cx, cy, R, a * 0.8);
      c.strokeStyle = fade(col, a);
      c.lineWidth = 4;
      for (let i = 0; i < 14; i++) {
        const w = (i / 14) * TAU + n;
        c.beginPath();
        c.moveTo(cx + Math.cos(w) * R * 0.5, cy + Math.sin(w) * R * 0.5);
        c.lineTo(cx + Math.cos(w) * R * 0.92, cy + Math.sin(w) * R * 0.92);
        c.stroke();
      }
    }
  } else if (d.kind === 'tatami') {
    const by = q.y + (d.by ?? 11) * T + T / 2;
    const g = c.createLinearGradient(x - 420, 0, x - 20, 0);
    g.addColorStop(0, fade(ON.d, 0.96));
    g.addColorStop(0.7, fade(ON.m, 0.72));
    g.addColorStop(1, fade(ON.m, 0));
    c.fillStyle = g;
    c.fillRect(L, y0, x - L, 960);
    for (let j = 11; j >= 0; j--) {
      // 先頭から後ろへ、めくれ上がって、ちぎれて飛ぶ
      const off = (((x / 38) % 1) + 1) % 1;
      const u = (j + off) / 11;
      const px = x - 6 - (j + off) * 30;
      for (const s of [-1, 1]) {
        const lift = Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.62) * 170 * hot;
        c.save();
        c.translate(px, by + s * (10 + lift + Math.sin(t * 9 + j) * 6));
        c.rotate(-s * (0.5 + u * 3.4 + Math.sin(t * 7 + j * 2) * 0.12));
        put(c, spr('sky-oi-tatami', -36, -12, 36, 12, () => {
          slab(-32, -8, 64, 16, 2, '#8a5d3c', '#5b3826', '#b98257', 2);
          face(rr(-32, -8, 64, 9, 1), '#a9b558', '#7a8640', '#d3dc8a', 1.6, 1);
          for (const w of [-1, 1]) inner(rr(w > 0 ? 24 : -32, -8, 8, 9, 1), PAL.red);
        }, BAD), 0, 0);
        c.restore();
      }
    }
    c.strokeStyle = fade(ON_EDGE, 0.9 * hot);
    c.lineWidth = 5;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(x, by + s * 14);
      c.quadraticCurveTo(x + 14, by + s * 90, x - 54, by + s * 168);
      c.quadraticCurveTo(x - 80, by + s * 186, x - 88, by + s * 158);
      c.stroke();
    }
  } else {
    const g = c.createLinearGradient(x - 380, 0, x, 0);
    g.addColorStop(0, fade(ON.d, 0.95));
    g.addColorStop(1, fade(ON.r, 0.35));
    c.fillStyle = g;
    c.fillRect(L, y0, x - L - 24, 960);
    for (let j = 0; j < 16; j++) {
      const y = q.y + ((j + 0.5) / 16) * q.h;
      const r = 34 + ((j * 13) % 17) + Math.sin(t * 5 + j * 1.7) * 5;
      c.fillStyle = j % 2 ? ON.m : ON.d;
      c.beginPath();
      c.arc(x - 12 - r + Math.sin(t * 3 + j) * 5, y, r, 0, TAU);
      c.fill();
      c.strokeStyle = ON_EDGE;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  c.restore();
});

// ── 迫る町・つっかえ棒 ──
/** 町並み。屋根の線(ぶつかる面)はまっすぐのまま、家ごとに幅と壁の色と窓を変える */
function machiBody(w: number, h: number, cool: boolean): void {
  const a = cool ? { b: '#5c6fa8', d: '#27315c', l: '#93a7d8', wall: ['#8d9bcb', '#7a88bd', '#9fadd6'], win: '#ffe6a0' } : { b: '#a06a4a', d: '#6b4e3d', l: '#d79c62', wall: ['#f0d3ac', '#e3b98d', '#f7e2c3'], win: '#ffb35c' };
  const SZ = [3, 4, 2, 3, 5, 2, 4];
  let x = 0;
  for (let i = 0; x < w; i++) {
    let hw = SZ[i % SZ.length] * T;
    if (w - x - hw < 2 * T) hw = w - x;
    slab(x, 0, hw, h, 2, a.wall[i % 3], a.d, '', 3);
    // 屋根
    face(poly(x - 3, 13, x + 5, 0, x + hw - 5, 0, x + hw + 3, 13), i % 2 ? a.b : a.d, a.d, a.l, 2.4, 1.4);
    inner(rr(x + 4, 0, hw - 8, 3, 1), a.l);
    for (let q = x + 9; q < x + hw - 6; q += 9) wire([q, 4, q - 2, 12], a.d, 1.2);
    if (h >= 2 * T) {
      // 1階ごとの庇と、まばらに明かりのともる格子窓
      for (let r = 0, y = 24; y < h - 20; r++, y += 44) {
        if (r) inner(rr(x + 3, y - 10, hw - 6, 4, 1), a.d);
        for (let c = 0, q = x + 12; q < x + hw - 20; c++, q += 26) {
          const lit = (i * 5 + r * 3 + c * 2) % 7;
          inner(rr(q, y, 17, 18, 1.5), a.d);
          if (lit < 3) inner(rr(q + 2, y + 2, 13, 14, 1), a.win);
          else inner(rr(q + 2, y + 2, 13, 14, 1), a.wall[(i + 1) % 3]);
          for (const m of [5, 9]) inner(rr(q + m + 0.6, y + 2, 1.2, 14, 0), a.d);
        }
      }
    }
    x += hw;
  }
}
for (const t of ['machi', 'tenchi'])
  registerEntLook(t, (c, e, _d, k, layer) => {
    if (layer !== 'mid') return;
    const y = mid(e, k, 'y');
    const dn = e.gs === 1;
    c.save();
    c.translate(e.x, dn ? y + e.h : y);
    if (dn) c.scale(1, -1);
    put(c, spr(`sky-machi${e.w}x${e.h}${dn ? 1 : 0}`, -8, -4, e.w + 8, e.h + 4, () => machiBody(e.w, e.h, dn), RIM), 0, 0);
    c.restore();
  });
registerEntLook('tsukkae', (c, e, d, k, layer) => {
  const marks: number[] = d.marks ?? [6, 18, 12];
  const cy = e.y + (T * (d.h ?? 10)) / 2;
  const g = mid(e, k, 'gap');
  const top = cy - g / 2;
  const bot = cy + g / 2;
  if (layer === 'back') {
    marks.forEach((m, i) => {
      const x = e.x + m * T;
      const on = i === e.n && e.st > 0 && e.st < 4;
      if (on) {
        c.fillStyle = fade(PAL.goldL, 0.32 + Math.sin(k.time * 7) * 0.1);
        c.fillRect(x - T, top, T * 2, g);
      }
      for (const [y, s] of [[top, 1], [bot, -1]] as const) {
        c.fillStyle = on ? PAL.gold : fade(PAL.paperL, 0.5);
        c.fillRect(x - T, s > 0 ? y : y - 5, T * 2, 5);
        if (on) {
          c.beginPath();
          c.moveTo(x - 9, y + s * 26);
          c.lineTo(x + 9, y + s * 26);
          c.lineTo(x, y + s * 12);
          c.fill();
        }
      }
    });
    return;
  }
  if (layer !== 'front' || (e.st !== 1 && e.st !== 2)) return;
  const x = e.x + marks[e.n % marks.length] * T;
  for (const i of [0, 1] as const) {
    const done = e.st === 2 ? e['a' + i] > 0 : !!(e.ok & (1 << i));
    const y = k.s.h[i].g === 1 ? bot - 22 : top + 22;
    keycap(c, keyOf(e.st === 2 ? 'A' : 'B', i), x + (i ? 56 : -56), y, { size: 26, align: 'center', hot: !done, press: done ? 1 : 0 });
  }
  if (e.st === 2) {
    c.strokeStyle = PAL.goldL;
    c.lineWidth = 3;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(x + s * 22, cy);
      c.lineTo(x + s * (34 + Math.sin(k.time * 18) * 5), cy);
      c.stroke();
    }
  }
});
