// 7章 神輿の絵: 棒と像(尺玉)、腕の力、差し上げる人の合図。部品: 置き台・カラス・谷風・大太鼓・発射筒・祭りレール・火の粉・焼き網
import { PAL, fade, mix } from '../../art/ink.ts';
import { FIRE, TAU, abs, circle, clamp, cos, face, flame, glowAt, inner, plank, poly, put, putAt, rr, shide, sin, slab, spr, stud, wire } from '../../art/props/kit.ts';
import type { C2D } from '../../art/props/kit.ts';
import { drawMusubi } from '../../art/musubi.ts';
import { keycap, text } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { registerEntLook } from '../look.ts';
import type { EntLook, LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { isDuck } from '../hero.ts';
import { MIKO } from '../rules/ni-miko.ts';
import type { Ni } from '../rules/ni.ts';
import { CALL, niOf } from '../rules/ni.ts';

const only = (layer: string, f: (c: C2D, e: Ent, d: any, k: LookCtx) => void): EntLook => (c, e, d, k, l) => {
  if (l === layer) f(c, e, d, k);
};
const EDGE = { edge: 3, edgeCol: PAL.paperL, shadow: 0.24 };
const COL = [PAL.michi, PAL.zure] as const;
const COL_L = [PAL.michiL, PAL.zureL] as const;

// ── 神輿 ──
const POLE = 176;
const poleSpr = () => spr('ni_pole', -POLE / 2 - 8, -10, POLE / 2 + 8, 14, () => {
  plank(-POLE / 2, -4.5, POLE, 9, { r: 3, seed: 5 });
  for (const s of [-1, 1]) {
    slab(s * (POLE / 2 - 5) - 6, -6, 12, 12, 3, PAL.gold, PAL.goldD, PAL.goldL, 1.4, 0.8);
    slab(s * 64 - 5, -5.4, 10, 10.8, 2, PAL.red, PAL.redD, PAL.redL, 1.2, 0.7);
    // ここから先は危ない
    inner(rr(s * 48 - 2.2, -4.5, 4.4, 9, 0), '#8a1a44');
  }
  inner(rr(-1.6, -4.5, 3.2, 9, 0), PAL.goldL);
}, EDGE);
const zabuSpr = () => spr('ni_zabu', -26, -10, 26, 6, () => {
  slab(-20, -7, 40, 9, 4, PAL.purple, PAL.purpleD, PAL.purpleL, 1.6, 0.9);
  for (const s of [-1, 1]) wire([s * 20, -4, s * 23, 2], PAL.gold, 2.4);
}, EDGE);
const tamaSpr = () => spr('ni_tama', -26, -28, 26, 24, () => {
  slab(-5, -26, 10, 9, 2, PAL.strawD, PAL.woodD, PAL.straw, 1, 0.6);
  face(circle(0, 0, 19), '#c9a06a', '#8d6638', '#ecd09a', 3, 1.5);
  face(poly(-18.6, -6, 18.6, -6, 18.6, 6, -18.6, 6), PAL.red, PAL.redD, PAL.redL, 1.6, 0.9);
  inner(circle(0, 0, 8.6), PAL.paperL);
}, EDGE);
export function drawTama(c: C2D, x: number, y: number, t: number, u: number, warn: number, z = 1): void {
  const beat = warn > 0 ? 0.5 + 0.5 * sin(t * (10 + warn * 22)) : 0;
  glowAt(c, warn > 0 ? PAL.red : PAL.lantern, x, y, 44 + beat * 30, 0.45 + beat * 0.4);
  putAt(c, tamaSpr(), x, y, 0, z * (1 + beat * 0.08));
  c.lineCap = 'round';
  for (const [w, col] of [[7, fade(PAL.ink, 0.55)], [4.4, warn > 0 && beat > 0.5 ? '#ffffff' : mix(PAL.red, PAL.gold, clamp(u * 1.6, 0, 1))]] as const) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    c.arc(x, y, 27 * z, -TAU / 4, -TAU / 4 + TAU * clamp(u, 0.001, 1));
    c.stroke();
  }
  const a = -TAU / 4 + TAU * u;
  flame(c, x + cos(a) * 27 * z, y + sin(a) * 27 * z + 5, 16 + beat * 8, t, FIRE.warm, 1);
}
let lastS = 0;
let ang = 0;
export function drawMiko(c: C2D, k: LookCtx, n: Ni): void {
  const { s } = k;
  const m = n.m!;
  const dead = s.dead;
  const a = s.h[m.l];
  const b = s.h[1 - m.l];
  const hand = (h: typeof a): [number, number] => [k.at[h.who].x + h.w / 2, k.at[h.who].y + h.h - (isDuck(h) ? MIKO.HAND_DUCK : MIKO.HAND) - m.up[h.who]];
  const [ax, ay] = hand(a);
  const [bx, by] = hand(b);
  const an = Math.atan2(by - ay, bx - ax);
  if (!dead || dead.t < 14) {
    // 差し上げている腕
    for (const h of s.h)
      if (m.up[h.who] > 2) {
        const [hx, hy] = hand(h);
        c.lineCap = 'round';
        for (const [w, col] of [[8, PAL.paperL], [5, COL[h.who]]] as const) {
          c.lineWidth = w;
          c.strokeStyle = col;
          c.beginPath();
          for (const q of [-8, 8]) {
            c.moveTo(hx + q, k.at[h.who].y + 8);
            c.lineTo(hx + q * 0.8, hy + 3);
          }
          c.stroke();
        }
      }
    putAt(c, poleSpr(), (ax + bx) / 2, (ay + by) / 2, an);
  }
  // 像。滑ると目が泳ぐ
  const q = abs(m.s) / MIKO.EDGE;
  lastS += (m.s - lastS) * Math.min(1, k.v.dt * 40);
  ang += (clamp(an + m.vs * 0.12, -0.7, 0.7) - ang) * Math.min(1, k.v.dt * 14);
  const u = bx > ax ? ((ax + bx) / 2 + lastS - ax) / (bx - ax) : 0.5;
  let x = (ax + bx) / 2 + lastS;
  let y = ay + (by - ay) * u - 5;
  let rot = ang;
  if (dead) {
    if (dead.why !== 'zo') return;
    const t = dead.t;
    const sg = m.s > 0 ? 1 : -1;
    x += sg * t * 2.6;
    y += -t * 3.4 + t * t * 0.2;
    rot += sg * t * 0.22;
    if (t > 40) return;
  }
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  if (m.tama) {
    put(c, zabuSpr(), 0, 0);
    drawTama(c, 0, -22, k.time, m.fuse / MIKO.TAMA, m.fuse <= 90 ? 1 - m.fuse / 90 : 0);
  } else {
    put(c, zabuSpr(), 0, 0);
    drawMusubi(c, { x: 0, y: -4, size: 40, t: k.time, mood: q > 0.75 || dead ? 'shock' : q > 0.35 ? 'angry' : n.call.ok > 0 ? 'laugh' : 'smug', look: q > 0.35 ? [sin(k.time * 16), cos(k.time * 11) * 0.5] : [clamp(m.vs * 3, -1, 1), 0] } as any);
  }
  c.restore();
  if (dead) return;
  // 傾きの矢印: すべる方へ。ずれるほど濃い
  if (abs(m.d) > MIKO.DEAD || q > 0.25) {
    const sg = abs(m.vs) > 0.05 ? Math.sign(m.vs) : abs(m.d) > MIKO.DEAD ? -Math.sign(m.d) : Math.sign(m.s) || 1;
    const al = clamp(0.35 + q * 0.8, 0, 1);
    const col = mix(PAL.gold, PAL.red, clamp(q * 1.3, 0, 1));
    for (let j = 0; j < 3; j++) {
      const p = x + sg * (26 + j * 12 + ((k.time * 30) % 12));
      const py = y - 18;
      c.globalAlpha = al * (1 - j * 0.25);
      c.lineCap = c.lineJoin = 'round';
      for (const [w, cc] of [[8, fade(PAL.ink, 0.6)], [4.4, col]] as const) {
        c.lineWidth = w;
        c.strokeStyle = cc;
        c.beginPath();
        c.moveTo(p, py - 7);
        c.lineTo(p + sg * 6, py);
        c.lineTo(p, py + 7);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
  }
  // 谷風の中: 低い人に「上へ」、高い人に「下へ」
  if (s.e.some((e) => e.t === 'ni_kaze' && e.on >= 45 && !e.gone) && !a.on && !b.on && abs(m.d) > 20)
    for (const h of [a, b]) {
      const up = (h === a) === m.d > 0;
      const hx = k.at[h.who].x + h.w / 2;
      const yy = up ? k.at[h.who].y - 34 - abs(sin(k.time * 8)) * 6 : k.at[h.who].y + h.h + 20 + abs(sin(k.time * 8)) * 6;
      const g = up ? -1 : 1;
      c.fillStyle = COL_L[h.who];
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      const tri = new Path2D(`M${hx - 12},${yy - g * 8} L${hx + 12},${yy - g * 8} L${hx},${yy + g * 8}Z`);
      c.stroke(tri);
      c.fill(tri);
    }
  // 低い側の人に「上げろ」。腕の残り
  const low = abs(m.d) > MIKO.DEAD ? (m.d > 0 ? m.l : ((1 - m.l) as 0 | 1)) : -1;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const hx = k.at[i].x + h.w / 2;
    const [, hy] = hand(h);
    if (low === i && m.lk[i] === 0 && m.up[i] === 0 && h.on && n.call.who < 0) {
      const yy = hy - 20 - abs(sin(k.time * 8)) * 6;
      keycap(c, keyOf('B', i), hx, yy - 14, { size: 20, align: 'center', hot: true });
      c.fillStyle = COL_L[i];
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      const tri = new Path2D(`M${hx - 9},${yy + 8} L${hx + 9},${yy + 8} L${hx},${yy - 1}Z`);
      c.stroke(tri);
      c.fill(tri);
    }
    if (m.st[i] < MIKO.ARM - 6 || m.lk[i] > 0) {
      const gx = hx + (i === m.l ? -28 : 28);
      const gy = k.at[i].y + 4;
      const v = m.lk[i] > 0 ? 1 - m.lk[i] / MIKO.NUMB : m.st[i] / MIKO.ARM;
      const hot = m.lk[i] > 0 || v < 0.34;
      const sh = hot ? sin(k.time * 50) * 1.6 : 0;
      c.fillStyle = fade(PAL.ink, 0.85);
      c.beginPath();
      c.arc(gx + sh, gy, 11, 0, TAU);
      c.fill();
      c.lineCap = 'butt';
      c.lineWidth = 5;
      c.strokeStyle = m.lk[i] > 0 ? '#8d86a0' : hot ? (sin(k.time * 22) > 0 ? '#ffffff' : PAL.red) : COL_L[i];
      c.beginPath();
      c.arc(gx + sh, gy, 7, -TAU / 4, -TAU / 4 + TAU * v);
      c.stroke();
      if (m.lk[i] > 0) text(c, 'しびれた', hx, hy - 26, { size: 14, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.purpleD, strokeW: 3.4, weight: 800 });
    }
  }
}

// ── 置き台 ──
const okiSpr = (w: number) => spr(`ni_oki${w}`, -8, -10, w + 8, 22, () => {
  plank(0, 0, w, 8, { r: 2, seed: 2 });
  for (const x of [12, w - 22]) slab(x, 7, 10, 10, 1, PAL.wood, PAL.woodD, PAL.woodL, 1.2, 0.7);
  slab(w / 2 - 34, -4, 68, 6, 2, PAL.red, PAL.redD, PAL.redL, 1.2, 0.7);
}, EDGE);
registerEntLook('ni_oki', (c, e, d, k, layer) => {
  const cx = e.x + e.w / 2;
  if (layer === 'back') {
    put(c, okiSpr(e.w), e.x, e.y);
    return;
  }
  const n = niOf(k.s);
  if (layer !== 'mid') return;
  if (e.has || e.dn) {
    putAt(c, poleSpr(), cx, e.y - 8, 0);
    put(c, zabuSpr(), cx, e.y - 12);
    if (k.s.rules.ni?.tama) drawTama(c, cx, e.y - 34, k.time, 1, 0);
    else drawMusubi(c, { x: cx, y: e.y - 16, size: 40, t: k.time, mood: e.dn ? 'laugh' : 'smug', talk: 0 } as any);
  }
  const busy = n?.m?.on;
  if (e.has && !busy) {
    // 両脇に立つ場所
    for (const s of [-1, 1]) {
      const here = k.s.h.some((h) => { const x = h.x + 13 - cx; return Math.sign(x) === s && abs(x) > 26 && abs(x) < 118; });
      const x = cx + s * 72;
      const y = e.y - 26 + sin(k.time * 6) * 3;
      c.globalAlpha = here ? 0.35 : 1;
      c.lineWidth = 5;
      c.strokeStyle = PAL.ink;
      c.fillStyle = here ? PAL.gold : PAL.paperL;
      const p = new Path2D(`M${x - 10},${y - 12} L${x + 10},${y - 12} L${x},${y + 2}Z`);
      c.stroke(p);
      c.fill(p);
      c.globalAlpha = 1;
    }
    text(c, '両脇に立つ', cx, e.y - 74, { size: 15, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3.4, weight: 800 });
  } else if (!d.has && !e.dn) {
    const y = e.y - 26 + sin(k.time * 5) * 4;
    c.fillStyle = PAL.gold;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 5;
    const p = new Path2D(`M${cx - 13},${y - 14} L${cx + 13},${y - 14} L${cx},${y + 3}Z`);
    c.stroke(p);
    c.fill(p);
    text(c, 'ここへ下ろす', cx, y - 26, { size: 15, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3.4, weight: 800 });
  }
});

// ── 2人で乗ると動く台 ──
const liftSpr = (w: number) => spr(`ni_lift${w}`, -8, -8, w + 8, 30, () => {
  slab(0, 0, w, 14, 4, PAL.red, PAL.redD, PAL.redL, 2.4, 1.2);
  slab(-4, -3, w + 8, 7, 3, PAL.gold, PAL.goldD, PAL.goldL, 1.4, 0.8);
  for (const s of [0, 1]) wire([s ? w - 10 : 10, 14, s ? w - 14 : 14, 24], PAL.gold, 3);
}, EDGE);
registerEntLook('ni_lift', only('mid', (c, e, d, k) => {
  const p = k.prev?.e.find((q) => q.id === e.id);
  const x = p ? p.x + (e.x - p.x) * k.v.a : e.x;
  const y = p ? p.y + (e.y - p.y) * k.v.a : e.y;
  put(c, liftSpr(e.w), x, y);
  if (d.voice && k.s.sec === e.sec && !e.fired) {
    // 叫ぶと上がる台: のぼり旗と、うちわの戻り
    const cx = x + e.w / 2;
    const both = k.s.h.every((h) => h.on === 2 && h.onId === e.id);
    const q = niOf(k.s)?.call;
    const u = q ? 1 - Math.max(q.cd / CALL.CD, q.rest / (CALL.FREEZE + CALL.REST)) : 1;
    const ty = y - (both ? 142 : 62) - Math.abs(sin(k.time * 4)) * 5;
    text(c, 'わっしょいで上がる', cx, ty, { size: 21, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 4.5, weight: 800 });
    if (both && q && q.who < 0) {
      if (u >= 1) keycap(c, keyOf('C'), cx, ty + 27, { size: 26, align: 'center', hot: true, press: sin(k.time * 9) > 0 ? 1 : 0 });
      else {
        c.fillStyle = PAL.ink;
        c.fill(rr(cx - 34, ty + 20, 68, 11, 5));
        c.fillStyle = PAL.gold;
        c.fill(rr(cx - 32, ty + 22, 64 * clamp(u, 0, 1), 7, 3));
      }
    }
  }
  const first = !k.s.e.some((q) => q.id < e.id && q.t === 'ni_lift' && q.sec === e.sec && (k.lv.ents[q.d]?.gp ?? 0) === (d.gp ?? 0));
  if (e.u === 0 && k.s.sec === e.sec && first && !d.voice && !k.s.h.some((h) => h.on === 2 && h.onId === e.id)) {
    const [tx, ty] = d.to ?? [0, -6];
    const cx = x + e.w / 2 + (tx ? 64 : 0);
    const cy = y - 78;
    c.lineCap = c.lineJoin = 'round';
    for (let j = 0; j < 3; j++) {
      const q = j * 14 + ((k.time * 22) % 14) - 14;
      c.globalAlpha = 0.95 - Math.abs(q) / 34;
      const ax = cx + Math.sign(tx) * q;
      const ay = cy - (tx ? 0 : 1) * q;
      const p = tx ? new Path2D(`M${ax - 5},${ay - 9} L${ax + 5},${ay} L${ax - 5},${ay + 9}`) : new Path2D(`M${ax - 11},${ay + 6} L${ax},${ay - 6} L${ax + 11},${ay + 6}`);
      for (const [w, col] of [[9, PAL.ink], [5, PAL.gold]] as const) {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke(p);
      }
    }
    c.globalAlpha = 1;
    text(c, '2人で乗る', cx, cy + 28, { size: 17, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 4, weight: 800 });
    void ty;
  }
  // 提灯2つ。乗っている人の分だけ灯る(2つで動く)
  for (const i of [0, 1] as const) {
    const on = k.s.h[i].on === 2 && k.s.e.some((q) => q.t === 'ni_lift' && q.id === k.s.h[i].onId);
    const lx = x + e.w / 2 + (i ? 9 : -9);
    if (on) glowAt(c, COL[i], lx, y + 8, 16, 0.8);
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.arc(lx, y + 8, 6.4, 0, TAU);
    c.fill();
    c.fillStyle = on ? COL_L[i] : '#6b6580';
    c.beginPath();
    c.arc(lx, y + 8, 4.4, 0, TAU);
    c.fill();
  }
}));

// ── カラス ──
const crowSpr = (gold: number, wing: number) => spr(`ni_crow${gold}${wing}`, -30, -26, 30, 20, () => {
  const [b, d, l] = gold ? [PAL.gold, PAL.goldD, PAL.goldL] : ['#3a2f55', '#1f1734', '#6b5a96'];
  face(poly(-20, 6, -8, -4, -4, 8), d, d, b, 1, 0.6);
  face(circle(0, 2, 13, 10), b, d, l, 2, 1);
  face(circle(9, -8, 8), b, d, l, 1.6, 0.9);
  face(poly(15, -9, 25, -5, 14, -3), PAL.orange, PAL.goldD, PAL.goldL, 0.8, 0.5);
  inner(circle(11, -9.4, 2.4), PAL.paperL);
  inner(circle(11.8, -9, 1.2), PAL.ink);
  face(wing ? new Path2D('M-10,-2 C-16,-20 -4,-26 2,-22 C6,-12 4,-4 2,0Z') : new Path2D('M-12,2 C-8,12 4,12 8,4 C4,-2 -6,-4 -12,2Z'), d, d, b, 1.4, 0.8);
}, EDGE);
registerEntLook('ni_karasu', only('front', (c, e, d, k) => {
  const fly = e.ph === 1 || e.ph === 3;
  const wing = fly ? (sin(k.time * 40) > 0 ? 1 : 0) : 0;
  const face2 = (d.dir ?? 1) > 0 ? -1 : 1;
  c.save();
  c.translate(e.x + 13, e.y + 12 + (e.ph === 2 ? Math.max(0, sin(k.time * 12)) * -3 : 0));
  c.scale(e.ph === 3 ? -face2 : face2, 1);
  put(c, crowSpr(e.gold, wing), 0, 0);
  c.restore();
  if (e.ph === 2) text(c, 'よいしょ', e.x + 13, e.y - 14, { size: 13, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3 });
}));

// ── 谷風 ──
registerEntLook('ni_kaze', only('front', (c, e, d, k) => {
  const [px, pw] = d.pad ?? [0, 6];
  const x0 = e.x + px * T;
  const y = e.y + (d.padY ?? e.h / T) * T;
  // 吹き出し口の格子
  put(c, spr(`ni_goma${pw}`, -6, -4, pw * T + 6, 24, () => {
    slab(0, 0, pw * T, 18, 3, '#3b3560', '#221d3f', '#6d66a0', 2, 1);
    for (let i = 0; i < pw * 2; i++) inner(rr(6 + i * 16, 4, 7, 10, 2), '#17132e');
    slab(-3, -2, pw * T + 6, 5, 2, PAL.gold, PAL.goldD, PAL.goldL, 1, 0.6);
  }, EDGE), x0, y);
  if (!e.on) {
    c.globalAlpha = 0.9 + 0.1 * sin(k.time * 4);
    text(c, '2人で乗ると浮く', x0 + (pw * T) / 2, y - 104 - Math.abs(sin(k.time * 3)) * 6, { size: 21, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3.4, weight: 800 });
    c.globalAlpha = 1;
  }
  const v = clamp((e.on ?? 0) / 60, 0, 1);
  c.lineCap = 'round';
  c.strokeStyle = fade(PAL.paperL, 0.2 + 0.34 * v);
  c.lineWidth = 4;
  c.beginPath();
  const n = Math.floor(e.w / 46);
  for (let i = 0; i < n; i++) {
    const x = e.x + 20 + i * 46 + sin(i * 7.3) * 14;
    if (!e.on && (x < x0 || x > x0 + pw * T || (k.time * 60 + i * 40) % 90 < 30)) continue;
    const sp = 90 + (i % 5) * 40;
    const u = ((k.time * sp * (0.3 + v) + i * 97) % (e.h + 60)) - 30;
    const yy = e.y + e.h - u;
    c.moveTo(x, yy);
    c.quadraticCurveTo(x + sin(yy * 0.03 + i) * 8, yy - 16, x, yy - 32);
  }
  c.stroke();
}));

// ── 途中の提灯 ──
const tsugiSpr = (lit: number) => spr(`ni_tsugi${lit}`, -20, -76, 34, 4, () => {
  slab(-3, -70, 6, 70, 2, PAL.wood, PAL.woodD, PAL.woodL, 1.2, 0.7);
  slab(-9, -4, 18, 5, 2, PAL.stone, PAL.stoneD, PAL.stoneL, 1, 0.6);
  slab(-2, -70, 22, 5, 2, PAL.wood, PAL.woodD, PAL.woodL, 1, 0.6);
  const [b, d, l] = lit ? [PAL.lantern, PAL.red, PAL.goldL] : ['#6b6580', '#4a4562', '#8d86a0'];
  face(circle(16, -48, 11, 14), b, d, l, 2.4, 1.2);
  for (const y of [-62, -36]) slab(9, y, 14, 4, 1, PAL.redD, '#6d1528', PAL.red, 0.8, 0.5);
}, EDGE);
registerEntLook('ni_tsugi', only('back', (c, e, _d, k) => {
  if (e.lit) glowAt(c, PAL.lantern, e.x + 32, e.y + T - 48, 60 + sin(k.time * 5) * 4, 0.7);
  put(c, tsugiSpr(e.lit), e.x + 16, e.y + T);
}));

// ── 雲の舞台 ──
registerEntLook('ni_ten', only('mid', (c, e, _d, k) => {
  put(c, spr(`ni_ten${e.w}_${e.h}`, -40, -8, e.w + 40, e.h + 60, () => {
    const n = Math.round(e.w / 38);
    for (const [r, dy, a, b, l] of [[34, e.h + 6, '#8b80b8', '#6a5f99', '#b3a9d6'], [30, e.h * 0.55, '#c4bbe0', '#9d92c6', '#e4def4'], [26, 22, PAL.paperL, '#cfc3e2', '#ffffff']] as const)
      for (let i = 0; i <= n; i++) face(circle((i / n) * e.w, dy + sin(i * 5.1 + r) * 7, r + sin(i * 2.7) * 6, r * 0.72), a, b, l, 3, 1.6);
    slab(-6, 0, e.w + 12, 12, 6, PAL.paperL, '#cfc3e2', '#ffffff', 2, 1);
  }, { shadow: 0.2 }), e.x, e.y + sin(k.time * 1.4) * 0.8);
}));

// ── 大太鼓 ──
const drumSpr = (w: number) => spr(`ni_drum${w}`, -10, -8, w + 10, 90, () => {
  face(new Path2D(`M4,8 C-6,34 -2,60 10,82 L${w - 10},82 C${w + 2},60 ${w + 6},34 ${w - 4},8Z`), PAL.red, PAL.redD, PAL.redL, 4, 2);
  slab(0, -2, w, 13, 6, '#f0dcb8', '#c5a67c', PAL.paperL, 2, 1);
  for (let x = 14; x < w - 6; x += 20) stud(x, 16, 4);
  const p = circle(w / 2, 48, 20);
  inner(p, PAL.goldL);
  for (let i = 0; i < 3; i++) inner(circle(w / 2 + cos((i / 3) * TAU) * 9, 48 + sin((i / 3) * TAU) * 9, 7), PAL.redD);
}, EDGE);
registerEntLook('ni_taiko', only('mid', (c, e, d, k) => {
  const sink = e.tm > 0 ? Math.min(1, e.tm / 10) * 7 : e.n === 1 ? 4 : e.hop > 0 ? -sin(e.hop * 0.9) * e.hop * 0.25 : 0;
  c.save();
  c.beginPath();
  c.rect(e.x - 12, e.y - 14, e.w + 24, 110);
  c.clip();
  put(c, drumSpr(e.w), e.x, e.y + sink);
  if (d.text) {
    put(c, spr('ni_drumfuda', -128, -28, 128, 28, () => slab(-122, -23, 244, 46, 5, PAL.redD, '#6d1528', PAL.red, 2, 1), EDGE), e.x + e.w / 2, e.y + sink + 48);
    text(c, d.text, e.x + e.w / 2, e.y + sink + 48, { size: 31, max: 226, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 5, font: 'head' });
  }
  c.restore();
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    if (h.on !== 2 || h.onId !== e.id) continue;
    const x = k.at[i].x + 13;
    if (e.pr[i]) text(c, '強!', x, k.at[i].y + 60, { size: 20, align: 'center', base: 'middle', color: COL_L[i], stroke: PAL.ink, strokeW: 4, font: 'head' });
    else if (e.tm > 0) keycap(c, keyOf('A', i), x, k.at[i].y + 58, { size: 20, align: 'center', hot: true });
  }
}));

// ── 発射筒 ──
const tubeSpr = (w: number, h: number) => spr(`ni_tube${w}_${h}`, -14, -16, w + 14, h + 6, () => {
  face(poly(6, 0, w - 6, 0, w - 2, h, 2, h), '#b8874f', '#7a5230', '#dcb27c', 6, 3);
  for (const y of [0, h * 0.4, h * 0.8]) slab(-6, y - 8, w + 12, 18, 5, PAL.red, PAL.redD, PAL.redL, 2.4, 1.2);
  inner(circle(w / 2, h * 0.6, 26), PAL.goldL);
  inner(circle(w / 2, h * 0.6, 17), PAL.redD);
}, EDGE);
/** おむすびの形の花火(画面座標)。q=開いてからの秒 */
function omusubi(c: C2D, x: number, y: number, R: number, q: number, col: string, seed: number): void {
  if (q < 0 || q > 3.4) return;
  const open2 = 1 - Math.pow(1 - clamp(q / 0.7, 0, 1), 3);
  const fall = q * q * 7;
  const al = clamp((3.4 - q) / 1.5, 0, 1);
  if (q < 0.5) glowAt(c, PAL.paperL, x, y, R * 2.2, (0.5 - q) * 1.5);
  glowAt(c, col, x, y, R * 1.7, 0.4 * al);
  c.lineCap = 'round';
  const dot = (px: number, py: number, w: number, cc: string, i: number, tail = 0.16): void => {
    const tw = q > 1 ? 0.45 + 0.55 * abs(sin(q * 13 + i * 2.4 + seed)) : 1;
    c.globalAlpha = al * tw;
    c.strokeStyle = cc;
    c.lineWidth = w;
    const a = open2 * R;
    const b = open2 * (1 - tail * (0.4 + 0.6 * (1 - clamp(q, 0, 1)))) * R;
    c.beginPath();
    c.moveTo(x + px * b, y + py * b + fall * 0.7);
    c.lineTo(x + px * a, y + py * a + fall);
    c.stroke();
  };
  const edge = (th: number): number => {
    let z = 0;
    for (const n of [TAU / 4, -TAU / 12, -TAU * 5 / 12]) z += Math.pow(Math.max(0, cos(th - n)), 2.8);
    return 0.68 * Math.pow(z, -1 / 2.8);
  };
  const N = R > 120 ? 84 : 40;
  for (let i = 0; i < N; i++) {
    const th = (i / N) * TAU;
    const r = edge(th);
    dot(cos(th) * r, sin(th) * r, R * 0.036, PAL.paperL, i, 0.2);
    if (i % 2) dot(cos(th) * r * 0.76, sin(th) * r * 0.76, R * 0.024, col, i + 7, 0.3);
  }
  // のり
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) dot((i - 2) * 0.13, 0.3 + j * 0.1, R * 0.034, PAL.zure, i * 3 + j, 0.1);
  // 目と口
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) dot(s * (0.2 + i * 0.05), -0.02 - (i === 1 ? 0.05 : 0), R * 0.034, PAL.gold, i + s, 0.04);
  for (let i = -2; i <= 2; i++) dot(i * 0.05, 0.16 - i * i * 0.012, R * 0.028, PAL.red, i, 0.04);
  c.globalAlpha = 1;
}
registerEntLook('ni_tsutsu', (c, e, _d, k, layer) => {
  if (layer === 'hud') {
    if (e.ph !== 3 || e.tm > 330) return;
    const q = (e.tm + k.v.a) / 60;
    if (q < 0.6) {
      const u = q / 0.6;
      const y = 560 - 345 * (1 - (1 - u) * (1 - u));
      flame(c, 480 + sin(u * 20) * 5, y, 34, k.time, FIRE.warm, 1);
      glowAt(c, PAL.gold, 480, y, 60, 0.8);
    }
    omusubi(c, 480, 225, 205, q - 0.6, PAL.gold, 0);
    omusubi(c, 170, 170, 92, q - 1.4, PAL.michiL, 3);
    omusubi(c, 790, 170, 92, q - 1.8, PAL.zureL, 5);
    return;
  }
  if (layer !== 'mid') return;
  const cx = e.x + e.w / 2;
  const u = e.ph === 2 ? e.tm / 240 : 0;
  const z = 1 + (e.ph === 2 ? u * 0.08 * (0.5 + 0.5 * sin(k.time * (8 + u * 30))) : 0);
  c.save();
  c.translate(cx, e.y + e.h);
  c.scale(z, e.ph === 3 && e.tm < 20 ? 0.82 + e.tm * 0.009 : 1);
  put(c, tubeSpr(e.w, e.h), -e.w / 2, -e.h);
  c.restore();
  if (e.ph === 0) {
    const y = e.y - 40 + sin(k.time * 6) * 6;
    c.fillStyle = PAL.gold;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 6;
    const p = new Path2D(`M${cx - 18},${y - 18} L${cx + 18},${y - 18} L${cx},${y + 6}Z`);
    c.stroke(p);
    c.fill(p);
    const m = niOf(k.s)?.m;
    if (m?.on && abs(m.x - cx) < T * 13)
      for (const i of [0, 1] as const) {
        const h = k.s.h[i];
        if (!h.on && h.air >= 3) {
          if (e.pr[i]) text(c, 'ほいっ', k.at[i].x + 13, k.at[i].y + 58, { size: 20, align: 'center', base: 'middle', color: COL_L[i], stroke: PAL.ink, strokeW: 4, font: 'head' });
          else keycap(c, keyOf('B', i), k.at[i].x + 13, k.at[i].y + 56, { size: 22, align: 'center', hot: true });
        }
      }
  } else if (e.ph === 1) {
    const v = clamp(e.tm / 40, 0, 1);
    drawTama(c, e.fx + (cx - e.fx) * v, e.fy + (e.y - e.fy) * v * v - sin(v * Math.PI) * 60, k.time, 1, 0, 1 + sin(v * 3) * 0.2);
  } else if (e.ph === 2) {
    flame(c, e.x + 8, e.y + e.h - 8, 26 + u * 26, k.time, FIRE.warm, 2);
    const q = niOf(k.s)?.call;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const x = k.at[i].x + 13;
      const bad = h.x + 13 > e.x && h.x + 13 < e.x + e.w + T * 6;
      if (bad) text(c, '逃げろ!', x, k.at[i].y - 26, { size: 24, align: 'center', base: 'middle', color: '#ffffff', stroke: PAL.red, strokeW: 5, font: 'head' });
      else if (e.tm < 195 && q && q.who < 0 && !q.cd && !q.rest) {
        keycap(c, keyOf('C', i), x, k.at[i].y - 26, { size: 22, align: 'center', hot: true, press: sin(k.time * 9) > 0 ? 1 : 0 });
        if (i === 0) text(c, '叫べば、すぐ上がる', (k.at[0].x + k.at[1].x) / 2 + 13, Math.min(k.at[0].y, k.at[1].y) - 56, { size: 20, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 4.5, weight: 800 });
      }
    }
    text(c, String(Math.ceil((240 - e.tm) / 60)), cx, e.y - 34, { size: 44, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.redD, strokeW: 7, font: 'head' });
  }
});

// ── 祭りレール ──
registerEntLook('ni_rail', (c, e, _d, k, layer) => {
  const y = e.y + T;
  if (layer === 'back') {
    for (const [w, col, o] of [[9, PAL.paperL, 0], [6, PAL.woodD, 0], [2.4, PAL.wood, -1]] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(e.x, y + o);
      c.lineTo(e.x + e.w, y + o);
      c.stroke();
    }
    for (let x = e.x + 40; x < e.x + e.w; x += 96) {
      c.save();
      c.translate(x, y + 4);
      c.rotate(sin(k.time * 2 + x) * 0.1);
      put(c, spr('ni_shide', -14, -2, 14, 36, () => shide(), { shadow: 0.15 }), 0, 0);
      c.restore();
    }
  } else if (layer === 'mid' && !e.off2 && k.s.sec >= e.sec) {
    const p = k.prev?.e.find((q) => q.id === e.id);
    const u = p ? p.u + (e.u - p.u) * k.v.a : e.u;
    put(c, zabuSpr(), e.x + u, y - 4);
    drawTama(c, e.x + u, y - 26, k.time, 1, 0);
  }
});

// ── 火の粉 ──
registerEntLook('ni_hinoko', only('front', (c, e, d, k) => {
  if (k.s.sec !== e.sec) return;
  const x = e.x + 16;
  if (e.tm < 60) {
    const u = e.tm / 60;
    c.globalAlpha = 0.25 + 0.5 * u * (0.5 + 0.5 * sin(k.time * 24));
    c.lineWidth = 3;
    c.setLineDash([6, 9]);
    c.lineDashOffset = -k.time * 60;
    c.strokeStyle = PAL.orange;
    c.beginPath();
    c.moveTo(x, e.y0);
    c.lineTo(x, e.y0 + e.h);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    flame(c, x, e.y0 + 8, 8 + u * 18, k.time, FIRE.michi, 4);
  } else if (e.py >= 0) {
    glowAt(c, PAL.orange, x, e.py, 40, 0.8);
    c.save();
    c.translate(x, e.py);
    c.rotate(Math.PI);
    flame(c, 0, 8, 34, k.time, FIRE.michi, 4);
    c.restore();
    flame(c, x, e.py + 10, 20, k.time, FIRE.warm, 5);
  }
  void d;
}));
const amiSpr = () => spr('ni_ami', -30, -12, 30, 12, () => {
  slab(-24, -4, 48, 5, 2, PAL.stone, PAL.stoneD, PAL.stoneL, 1.2, 0.8);
  for (let i = -2; i <= 2; i++) wire([i * 10, -3, i * 10, 5], PAL.stoneD, 2);
}, EDGE);
registerEntLook('ni_ami', only('mid', (c, e, _d, k) => {
  put(c, amiSpr(), e.x + 16, e.y + 6);
  if (e.dn) return;
  if (e.tm > 0) flame(c, e.x + 16, e.y + 26, 20 + e.tm * 0.5, k.time, FIRE.michi, 2);
  else text(c, 'ふうふう', e.x + 16, e.y + 26, { size: 12, align: 'center', base: 'middle', color: PAL.paperD, alpha: 0.7 });
}));

// ── 上下する鴨居の、吊り鎖と縞 ── 同じ区画の mover(固い箱)に重ねて描く
registerEntLook('ni_tsuri', only('front', (c, e, _d, k) => {
  for (const q of k.s.e) {
    if (q.t !== 'mover' || q.sec !== e.sec || !q.w) continue;
    const p = k.prev?.e.find((o) => o.id === q.id);
    const y = p ? p.y + (q.y - p.y) * k.v.a : q.y;
    for (const x of [q.x + 14, q.x + q.w - 14])
      for (const [w, col, dash] of [[8, PAL.ink, []], [4, PAL.stoneL, [9, 6]]] as const) {
        c.lineWidth = w;
        c.strokeStyle = col;
        c.setLineDash(dash as unknown as number[]);
        c.beginPath();
        c.moveTo(x, y + 2);
        c.lineTo(x, y - T * 14);
        c.stroke();
      }
    c.setLineDash([]);
    // 下のふちに、危ないの縞
    c.save();
    c.beginPath();
    c.rect(q.x + 2, y + q.h - 18, q.w - 4, 16);
    c.clip();
    c.fillStyle = PAL.gold;
    c.fillRect(q.x, y + q.h - 18, q.w, 16);
    c.fillStyle = PAL.ink;
    for (let x = q.x - 16; x < q.x + q.w; x += 24) c.fill(new Path2D(`M${x},${y + q.h - 2} l14,-16 h11 l-14,16Z`));
    c.restore();
  }
}));
