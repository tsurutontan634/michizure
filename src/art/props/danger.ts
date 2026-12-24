// 触れるとやられる物の絵。色は「怨」(赤紫〜黒)だけを使い、桃色の細いふちと、にらむ目を共通の印にする。
import type { EntDef } from '../../plat/level.ts';
import type { Ent } from '../../plat/state.ts';
import { PAL, fade, hash, mix, pattern, pen } from '../ink.ts';
import { text } from '../ui.ts';
import {
  DIR_V, ON, ON_EDGE, TAU, abs, circle, clamp, cos, evilEye, face, flat, glowAt, inner, lerp, lookAt, poly, put, putA, putAt, rr, sin, slab, smooth, spr, stud,
  viewOf, wire,
} from './kit.ts';
import type { C2D, PropCtx, PropDraw, Spr } from './kit.ts';
import { rail } from './floor.ts';
import { drawPlate, sigOn } from './signal.ts';

/** 怨の物のふち。主役の太い紙のふちとは違う、細い桃色 */
const EVIL = { edge: 2.8, edgeCol: ON_EDGE, shadow: 0.35 } as const;
/** 上向きに描いた物を、撃つ向きへ回す角度 */
const AIM: Record<string, number> = { U: 0, R: Math.PI / 2, D: Math.PI, L: -Math.PI / 2 };

// ======== 回る刃(輪入道) ========

const wheel = (R: number): Spr =>
  spr('saw' + R, -R - 6, -R - 6, R + 6, R + 6, () => {
    const n = Math.max(8, Math.round(R / 3.2));
    const r0 = R * 0.79;
    const blade = (k: number, tip: number): Path2D => {
      const p = new Path2D();
      const at = (r: number, a: number): [number, number] => [cos(a) * r, sin(a) * r];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const s = TAU / n;
        const [ax, ay] = at(r0 * k, a);
        const [bx, by] = at(R * tip, a + s * 0.86);
        const [cx, cy] = at(R * tip * 0.97, a + s * 0.2);
        const [dx, dy] = at(r0 * k, a + s);
        const [ex, ey] = at(r0 * k * 1.02, a + s * 0.86);
        if (i === 0) p.moveTo(ax, ay);
        p.quadraticCurveTo(cx, cy, bx, by);
        p.quadraticCurveTo(ex, ey, dx, dy);
      }
      p.closePath();
      return p;
    };
    flat(blade(1, 1.03), ON.r);
    inner(blade(0.98, 0.93), ON.m);
    for (let i = 0; i < n; i++) {
      // 刃先の光
      const a = ((i + 0.84) / n) * TAU;
      inner(poly(cos(a) * R * 1.02, sin(a) * R * 1.02, cos(a - 0.13) * R * 0.9, sin(a - 0.13) * R * 0.9, cos(a - 0.02) * R * 0.86, sin(a - 0.02) * R * 0.86), ON.p);
    }
    inner(circle(0, 0, r0), ON.d);
    inner(circle(0, 0, r0 * 0.93), ON.b);
    inner(circle(0, 0, r0 * 0.74), ON.x);
    // 輻(や)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const w = 0.1;
      inner(poly(cos(a - w * 2.2) * r0 * 0.3, sin(a - w * 2.2) * r0 * 0.3, cos(a - w) * r0 * 0.8, sin(a - w) * r0 * 0.8, cos(a + w) * r0 * 0.8, sin(a + w) * r0 * 0.8, cos(a + w * 2.2) * r0 * 0.3, sin(a + w * 2.2) * r0 * 0.3), i % 2 ? ON.b : ON.l);
      stud(cos(a + TAU / 16) * r0 * 0.84, sin(a + TAU / 16) * r0 * 0.84, R * 0.045, ON.l, ON.x, ON.p);
    }
  }, EVIL);
export const saw: PropDraw = (c, e, d, k, layer) => {
  const R = Math.round(e.r * 10) / 10;
  const x = e.x + e.r;
  const y = e.y + e.r;
  if (layer === 'back') {
    rail(c, d, e.bx, e.by, { evil: true });
    return;
  }
  if (layer !== 'mid') return;
  const t = k.time;
  glowAt(c, ON.r, x, y, R * 1.42 + sin(t * 9) * 1.5, 0.75, -t * 2);
  putAt(c, wheel(R), x, y, t * 7.5 * (e.dir || 1));
  // 真ん中の顔は回らず、近い方の主役をにらむ
  put(c, spr('saw-hub' + R, -R * 0.6, -R * 0.6, R * 0.6, R * 0.6, () => {
    face(circle(0, 0, R * 0.44), ON.b, ON.d, ON.l, R * 0.09, R * 0.045);
  }, { edge: 1.6, edgeCol: ON.r }), x, y);
  evilEye(c, x, y + R * 0.02, R * 0.31, lookAt(k, x, y), 1 - 0.94 * blink(t, e.id), 0.35, -0.1);
};
/** たまにまばたきする。0=開いている 1=閉じている */
function blink(t: number, id: number): number {
  const q = (t * 0.36 + hash(id, 91)) % 1;
  return q < 0.045 ? sin((q / 0.045) * Math.PI) : 0;
}

// ======== 矢の発射台と矢 ========

/** 怨の台。32四方の固い箱 */
function block(): void {
  slab(0, 0, 32, 32, 5, ON.b, ON.d, ON.l, 2.6, 1.3);
}
export const dart: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const dir: string = d.dir ?? 'L';
  const [vx, vy] = DIR_V[dir];
  const x = e.x + 16;
  const y = e.y + 16;
  const live = d.ch === undefined || sigOn(k, d) !== !!d.inv;
  const every = d.every ?? 90;
  const p = clamp(e.tm / every, 0, 1);
  // 撃つ前に、矢じりが口からせり出してくる
  const out = smooth((p - 0.5) / 0.46);
  const near = live ? clamp((p - 0.72) / 0.28, 0, 1) : 0;
  const jit = near > 0 ? sin(k.time * 80) * near * 1.1 : 0;
  if (out > 0) put(c, arrowSpr(dir), x + vx * (4 + out * 11) + (vy ? jit : 0), y + vy * (4 + out * 11) + (vx ? jit : 0));
  put(c, spr('dart' + dir, -22, -22, 22, 22, (q) => {
    // 口の筒(上向き)
    slab(-8.6, -19.4, 17.2, 8, 1.6, ON.m, '#5c1040', ON.r, 1.6, 0.9);
    q.translate(-16, -16);
    if (pen.edge > 0) block();
    else {
      block();
      inner(rr(3.6, 3.6, 24.8, 24.8, 3), ON.d);
      inner(new Path2D('M16,-2 L22,-2 L22,9 C22,13 19.6,15 16,15 C12.4,15 10,13 10,9 L10,-2Z'), ON.x);
      for (const [sx, sy] of [[4.6, 27.4], [27.4, 27.4], [4.6, 4.6], [27.4, 4.6]]) stud(sx, sy, 1.6, ON.l, ON.x, ON.p);
    }
    q.translate(16, 16);
  }, { ...EVIL, rot: AIM[dir] }), x + jit, y);
  // 目。ためるほど開いて、撃つ直前に光る
  const ex = x - vx * 5 + jit;
  const ey = y - vy * 5;
  evilEye(c, ex, ey, 7.6, [vx, vy], live ? lerp(0.34, 1, smooth(p * 1.25)) : 0, near, vx ? vx * 0.12 : 0);
  if (near > 0) glowAt(c, ON.p, x + vx * 19, y + vy * 19, 6 + near * 11, near, k.time * 9);
};
const ARROW_ROT: Record<string, number> = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };
/** 矢。右向きに描いて回す。中心が当たり判定の中心 */
const arrowSpr = (dir: string): Spr =>
  spr('arrow' + dir, -21, -21, 21, 21, () => {
    slab(-13, -1.7, 20, 3.4, 1, ON.l, ON.b, ON.p, 1.2, 0.7);
    for (const s of [-1, 1]) face(poly(-15.4, s * 5, -10.4, s * 5, -4, s * 1.2, -9.6, s * 1.2), ON.m, '#5c1040', ON.r, 1, 0.6);
    face(new Path2D('M16,0 L3.4,-6.2 L6.4,0 L3.4,6.2Z'), ON.r, ON.m, ON.p, 1.8, 0.9);
    inner(poly(13.6, -0.4, 5, -4.4, 6.6, -0.4), ON.w);
  }, { ...EVIL, rot: ARROW_ROT[dir] });
export const arrow: PropDraw = (c, e, _d, _k, layer) => {
  if (layer !== 'mid') return;
  const dir = abs(e.vx) >= abs(e.vy) ? (e.vx >= 0 ? 'R' : 'L') : e.vy >= 0 ? 'D' : 'U';
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  const [vx, vy] = DIR_V[dir];
  // 尾を引く紙の筋
  for (const [o, l, w, a] of [[-4.6, 26, 1.8, 0.45], [0, 46, 3, 0.55], [4.4, 32, 1.6, 0.4]]) {
    c.fillStyle = fade(ON.r, a);
    c.beginPath();
    c.moveTo(x - vx * 12 - vy * (o - w), y - vy * 12 + vx * (o - w));
    c.lineTo(x - vx * (12 + l) - vy * o, y - vy * (12 + l) + vx * o);
    c.lineTo(x - vx * 12 - vy * (o + w), y - vy * 12 + vx * (o + w));
    c.fill();
  }
  put(c, arrowSpr(dir), x, y);
};

// ======== 光線 ========

const WARN = 26;
export const laser: PropDraw = (c, e, d, k, layer) => {
  const dir: string = d.dir ?? 'D';
  const [vx, vy] = DIR_V[dir];
  const x = e.x + 16;
  const y = e.y + 16;
  const t = k.time;
  const live = d.ch === undefined || sigOn(k, d) !== !!d.inv;
  let warn = 0;
  if (!e.lit && live && d.offT) {
    const q = e.tm % ((d.onT ?? 60) + d.offT);
    warn = clamp(1 - (d.offT - q) / WARN, 0, 1);
  }
  const L = Math.max(0, e.L ?? 0);
  // p: 口からの距離、q: 横へのずれ
  const X = (p: number, q: number): number => x + vx * (15 + p) - vy * q;
  const Y = (p: number, q: number): number => y + vy * (15 + p) + vx * q;
  if (layer === 'back') {
    if (e.lit || L < 4) return;
    // 消えている間も、光線が通る所を点で見せる
    c.fillStyle = fade(ON.r, 0.5 + 0.3 * warn);
    const run = (t * 0.7) % 1;
    for (let p = 6 + run * 16; p < L; p += 16) {
      c.beginPath();
      c.arc(X(p, 0), Y(p, 0), 1.7, 0, TAU);
      c.fill();
    }
    if (warn > 0) {
      // 出る直前のちらつき
      const f = 0.35 + 0.65 * abs(sin(t * 38 + e.id));
      c.strokeStyle = fade(ON.p, f * (0.4 + warn * 0.6));
      c.lineWidth = 1 + warn * 2.4 * f;
      c.beginPath();
      c.moveTo(X(0, 0), Y(0, 0));
      c.lineTo(X(L, 0), Y(L, 0));
      c.stroke();
    }
    return;
  }
  if (layer !== 'mid') return;
  if (e.lit && L > 0) {
    const band = (w: number, col: string, amp: number, sp: number): void => {
      c.fillStyle = col;
      if (!amp) {
        c.fillRect(Math.min(X(0, -w), X(L, w)), Math.min(Y(0, -w), Y(L, w)), abs(X(L, w) - X(0, -w)), abs(Y(L, w) - Y(0, -w)));
        return;
      }
      const n = Math.max(2, Math.ceil(L / 14));
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = (L * i) / n;
        c.lineTo(X(p, w + sin(p * 0.21 - t * sp) * amp), Y(p, w + sin(p * 0.21 - t * sp) * amp));
      }
      for (let i = n; i >= 0; i--) {
        const p = (L * i) / n;
        c.lineTo(X(p, -w + sin(p * 0.24 - t * sp * 1.2 + 2) * amp), Y(p, -w + sin(p * 0.24 - t * sp * 1.2 + 2) * amp));
      }
      c.fill();
    };
    band(11, fade(ON.r, 0.2), 2.4, 16);
    band(7, fade(ON.r, 0.5), 1.4, 22);
    band(4.4, ON.r, 0, 0);
    band(2.8, ON.p, 0, 0);
    band(1.3, ON.w, 0, 0);
    // 流れていく呪いの札
    for (let p = (t * 260) % 46; p < L - 6; p += 46) {
      c.fillStyle = ON.w;
      c.beginPath();
      c.moveTo(X(p + 7, 0), Y(p + 7, 0));
      c.lineTo(X(p, 4.6), Y(p, 4.6));
      c.lineTo(X(p - 7, 0), Y(p - 7, 0));
      c.lineTo(X(p, -4.6), Y(p, -4.6));
      c.fill();
    }
    // 当たっている所の火花
    const hx = X(L, 0);
    const hy = Y(L, 0);
    glowAt(c, ON.r, hx, hy, 24 + sin(t * 31) * 3, 0.95, t * 6);
    for (const [r, col] of [[14, ON.r], [9.6, ON.p], [5.4, ON.w]] as const) {
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + t * 3;
        const q = r * (i % 2 ? 0.5 : 0.86 + 0.3 * sin(t * 43 + i * 1.9));
        c.lineTo(hx + cos(a) * q, hy + sin(a) * q);
      }
      c.fill();
    }
  }
  const jit = warn > 0 ? sin(t * 76) * warn : 0;
  if (warn > 0 || e.lit) glowAt(c, ON.r, x + vx * 15, y + vy * 15, 22 + 4 * sin(t * 24), e.lit ? 1 : warn, t * 4);
  put(c, spr('laser' + dir, -22, -22, 22, 22, () => {
    // 呪いの眼をはめた八角の台(上向き)
    face(poly(-10, -19, -4.6, -13, -8, -8, -14, -12), ON.r, ON.m, ON.p, 1.4, 0.8);
    face(poly(10, -19, 4.6, -13, 8, -8, 14, -12), ON.r, ON.m, ON.p, 1.4, 0.8);
    face(poly(-9, -16, 9, -16, 16, -9, 16, 9, 9, 16, -9, 16, -16, 9, -16, -9), ON.b, ON.d, ON.l, 2.6, 1.3);
    inner(poly(-7, -12.4, 7, -12.4, 12.4, -7, 12.4, 7, 7, 12.4, -7, 12.4, -12.4, 7, -12.4, -7), ON.d);
    for (let i = 0; i < 4; i++) stud(cos(i * (TAU / 4) + TAU / 8) * 15.4, sin(i * (TAU / 4) + TAU / 8) * 15.4, 1.5, ON.l, ON.x, ON.p);
    inner(poly(-3.4, -16, 3.4, -16, 2, -11, -2, -11), ON.r);
  }, { ...EVIL, rot: AIM[dir] }), x + (vy ? jit : 0), y + (vx ? jit : 0));
  evilEye(c, x + (vy ? jit : 0), y + (vx ? jit : 0), 10.4, [vx * 0.9, vy * 0.9], e.lit ? 1 : live ? 0.3 + 0.7 * warn : 0, e.lit ? 1 : warn, 0);
};

// ======== 落ちてくる物(鬼の面の大判子) ========

function pressBody(w: number, h: number): void {
  const c = pen.c;
  slab(0, 0, w, h, 5, ON.b, ON.d, ON.l, 3.4, 1.7);
  if (pen.edge > 0) return;
  const u = Math.min(w, h) / 64;
  c.save();
  c.clip(rr(0, 0, w, h, 5));
  c.fillStyle = pattern(c, 'asanoha', fade(ON.l, 0.34), 0.8);
  c.fillRect(0, 0, w, h * 0.72);
  // 天板の帯
  slab(-2, -1, w + 4, 9.4, 0, ON.d, ON.x, ON.l, 2, 1);
  for (let i = 0; i < Math.round(w / 15); i++) stud(8 + (i * (w - 16)) / Math.max(1, Math.round(w / 15) - 1), 4, 2, ON.l, ON.x, ON.p);
  // 口。下の辺がかみ砕く歯になる
  const my = h - 21 * u;
  inner(new Path2D(`M0,${my + 5 * u} Q${w * 0.25},${my - 4 * u} ${w * 0.5},${my} Q${w * 0.75},${my - 4 * u} ${w},${my + 5 * u} L${w},${h} L0,${h}Z`), ON.x);
  const n = Math.max(3, Math.round(w / 13));
  for (let i = 0; i < n; i++) {
    const x0 = (w * i) / n + 1;
    const x1 = (w * (i + 1)) / n - 1;
    face(poly(x0, my + 6.4 * u, x1, my + 6.4 * u, x1 - 1.6, h - 5 * u, (x0 + x1) / 2, h - 0.6, x0 + 1.6, h - 5 * u), '#f7d9e2', '#b06a92', ON.w, 2.2, 1);
  }
  inner(rr(0, my + 3 * u, w, 3.8 * u, 0), ON.m);
  // 額の「怨」
  const ey = h * 0.27;
  const r = 9.6 * u + 1.4;
  inner(circle(w / 2, ey, r + 1.8), ON.r);
  inner(circle(w / 2, ey, r), ON.x);
  text(c, '怨', w / 2, ey, { size: r * 1.5, font: 'head', align: 'center', base: 'middle', color: ON.p });
  c.restore();
}
export const press: PropDraw = (c, e, d, k, layer) => {
  const { w, h } = e;
  const t = k.time;
  const floor = e.by + (d.drop ?? 4) * 32 + h;
  const warn = e.st === 1 ? 1 - e.tm / (d.warn ?? 24) : 0;
  const hot = e.st === 1 || e.st === 2;
  const u = Math.min(w, h) / 64;
  if (layer === 'back') {
    // 落ちてくる道すじ
    c.fillStyle = fade(ON.r, hot ? 0.16 + 0.1 * abs(sin(t * 30)) : 0.07);
    if (floor > e.y + h) c.fillRect(e.x + 3, e.y + h, w - 6, floor - e.y - h);
    // 吊っている柱
    const top = e.by - 14;
    const cx = e.x + w / 2;
    const rw = 9 + 5 * u;
    if (e.y > top) {
      const H = 48;
      c.save();
      c.beginPath();
      c.rect(cx - rw, top, rw * 2, e.y - top + 4);
      c.clip();
      for (let y = e.y; y > top - H; y -= H) put(c, spr('press-rod' + Math.round(rw), -rw - 2, -H, rw + 2, 1, () => {
        slab(-rw * 0.62, -H - 4, rw * 1.24, H + 8, 0, ON.d, ON.x, ON.l, 2.4, 1.2);
        for (const y0 of [-H * 0.25, -H * 0.75]) slab(-rw, y0 - 5, rw * 2, 7, 1.6, ON.b, ON.x, ON.l, 1.6, 0.9);
      }), cx, y - 2);
      c.restore();
    }
    return;
  }
  if (layer !== 'mid') return;
  // 落ちる場所の印
  const a = e.st === 3 ? 0 : hot ? 0.65 + 0.35 * abs(sin(t * 26)) : 0.6;
  putA(c, spr('press-mark' + w, 0, -8, w, 3, (q) => {
    q.save();
    q.clip(rr(2, -5, w - 4, 5.4, 1.6));
    q.fillStyle = ON.x;
    q.fillRect(0, -8, w, 12);
    for (let x = -8; x < w + 8; x += 11) inner(poly(x, 1, x + 5.6, 1, x + 11, -6, x + 5.4, -6), ON.r);
    q.restore();
  }), e.x, floor, a);
  const jx = warn > 0 ? sin(t * 83) * (0.8 + warn * 1.6) : 0;
  const jy = warn > 0 ? sin(t * 61) * 0.8 : 0;
  if (e.st === 2) {
    // 落ちる勢いの筋
    c.fillStyle = fade(ON.r, 0.45);
    for (let i = 0; i < 5; i++) {
      const x = e.x + 5 + (i * (w - 10)) / 4;
      const l = 26 + hash(i, Math.floor(t * 24)) * 34;
      c.beginPath();
      c.moveTo(x - 2, e.y);
      c.lineTo(x + 2, e.y);
      c.lineTo(x, e.y - l);
      c.fill();
    }
  }
  put(c, spr(`press${w}/${h}`, -5, -5, w + 6, h + 7, () => pressBody(w, h), { ...EVIL, text: true }), e.x + jx, e.y + jy);
  // 目。ふだんは薄目、震えている間に見開く
  const open = e.st === 1 ? 0.35 + 0.65 * warn : e.st === 2 ? 1 : e.st === 3 ? 0.9 : 0.35;
  const ey = e.y + h * 0.52 + jy;
  const look: [number, number] = hot || e.st === 3 ? [0, 0.9] : lookAt(k, e.x + w / 2, ey);
  for (const s of [-1, 1]) evilEye(c, e.x + w / 2 + s * w * 0.27 + jx, ey, 9.4 * u + 1, look, open, hot ? 1 : 0.2, s * 0.26);
  if (warn > 0)
    for (const s of [-1, 1]) {
      // 怒りの湯気
      const q = (t * 3 + (s > 0 ? 0.5 : 0)) % 1;
      c.fillStyle = fade(ON.p, 0.75 * (1 - q));
      c.beginPath();
      c.arc(e.x + (s < 0 ? -3 - q * 11 : w + 3 + q * 11), e.y + 12 - q * 9, 2.6 + q * 4, 0, TAU);
      c.fill();
    }
};

// ======== 転がる大岩 ========

function boulderBody(R: number): void {
  const c = pen.c;
  const n = 13;
  const p = new Path2D();
  const at: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = R * (0.955 + 0.045 * hash(i, 4)) * (i % 3 === 1 ? 0.965 : 1);
    at.push([cos(a) * r, sin(a) * r]);
  }
  p.moveTo((at[n - 1][0] + at[0][0]) / 2, (at[n - 1][1] + at[0][1]) / 2);
  for (let i = 0; i < n; i++) p.quadraticCurveTo(at[i][0], at[i][1], (at[i][0] + at[(i + 1) % n][0]) / 2, (at[i][1] + at[(i + 1) % n][1]) / 2);
  p.closePath();
  flat(p, ON.b);
  if (pen.edge > 0) return;
  c.save();
  c.clip(p);
  // 岩の面。回るので、光の向きは付けない
  const q = R / 45;
  for (const [pts, col] of [
    [[-45, -20, -22, -40, -6, -24, -26, -6], '#4b2560'],
    [[10, -44, 34, -30, 26, -12, 4, -26], '#2f143e'],
    [[28, 4, 46, -4, 38, 24, 20, 20], '#4b2560'],
    [[-40, 6, -22, 2, -14, 24, -32, 32], '#2f143e'],
    [[-8, 30, 12, 26, 20, 44, -10, 46], '#4b2560'],
  ] as [number[], string][]) inner(poly(...pts.map((v) => v * q)), col);
  // 赤紫に光るひび
  const crack = (...a: number[]): void => {
    wire(a.map((v) => v * q), ON.x, 5 * q);
    wire(a.map((v) => v * q), ON.r, 2.4 * q);
  };
  crack(-44, 8, -30, 2, -24, -10, -30, -24, -24, -40);
  crack(24, -40, 20, -28, 32, -16, 44, -14);
  crack(-20, 44, -14, 32, 2, 34, 8, 45);
  crack(44, 16, 32, 14, 28, 28, 32, 36);
  // 彫られた鬼の口
  inner(scaled('M-23,12 Q0,5 23,12 Q20,30 0,31 Q-20,30 -23,12Z', q), ON.x);
  for (let i = 0; i < 5; i++) {
    const x = (-17 + i * 8.5) * q;
    inner(poly(x - 3.4 * q, 9.4 * q, x + 3.4 * q, 9.4 * q, x, (i % 2 ? 17 : 21) * q), '#f7d9e2');
    if (i % 2 === 0) inner(poly(x - 3 * q, 30.6 * q, x + 3 * q, 30.6 * q, x, 23.6 * q), '#e7b7cb');
  }
  c.restore();
}
function scaled(d: string, s: number): Path2D {
  const p = new Path2D();
  p.addPath(new Path2D(d), new DOMMatrix([s, 0, 0, s, 0, 0]));
  return p;
}
export const boulder: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const R = Math.round(e.r * 10) / 10;
  const x = e.x + e.r;
  const y = e.y + e.r;
  const t = k.time;
  glowAt(c, ON.r, x, y, R * 1.24, e.go ? 0.75 : 0.35, t);
  putAt(c, spr('bou' + R, -R - 4, -R - 4, R + 4, R + 4, () => boulderBody(R), { edge: 3, edgeCol: ON_EDGE }), x, y, e.ang);
  const ca = cos(e.ang);
  const sa = sin(e.ang);
  const look = lookAt(k, x, y);
  // 目は岩と一緒に回る。視線だけは主役を追う
  const lk: [number, number] = [look[0] * ca + look[1] * sa, -look[0] * sa + look[1] * ca];
  const q = R / 45;
  for (const s of [-1, 1]) {
    const ox = s * 14.5 * q;
    const oy = -8 * q;
    evilEye(c, x + ox * ca - oy * sa, y + ox * sa + oy * ca, 10.4 * q, lk, e.go ? 1 : 0, e.go ? 0.6 : 0, e.ang + s * 0.3);
  }
  // 光と影は回らない
  put(c, spr('bou-lit' + R, -R - 2, -R - 2, R + 2, R + 2, (g) => {
    const p = circle(0, 0, R * 0.985);
    g.save();
    g.clip(p);
    const inv = new Path2D();
    inv.rect(-R * 2, -R * 2, R * 4, R * 4);
    inv.addPath(p);
    g.translate(-R * 0.1, -R * 0.15);
    g.fillStyle = 'rgba(12,4,20,.42)';
    g.fill(inv, 'evenodd');
    g.translate(R * 0.16, R * 0.24);
    g.fillStyle = 'rgba(206,150,220,.4)';
    g.fill(inv, 'evenodd');
    g.restore();
  }), x, y);
  if (!e.go && d.ch !== undefined) {
    // まだ眠っている。どの信号で動き出すかを、くさびの紋で見せる
    const s = d.dir ?? 1;
    const wx = x + s * R * 0.62;
    put(c, spr('wedge' + s, -20, -22, 20, 4, () => face(poly(-s * 13, 0.4, s * 14, 0.4, s * 14, -17, s * 8, -17), PAL.wood, PAL.woodD, PAL.woodL, 2, 1), { edge: 2.4, edgeCol: PAL.paperL, shadow: 0.3 }), wx, y + e.r);
    drawPlate(c, d.ch, wx + s * 14, y + e.r - 26, false, { r: 8.4 });
    for (let i = 0; i < 3; i++) {
      const r = (t * 0.4 + i / 3) % 1;
      c.globalAlpha = sin(r * Math.PI) * 0.9;
      text(c, 'z', x + 16 + r * 22 + i * 3, y - R * 0.7 - r * 30, { size: 10 + r * 9, font: 'head', color: ON.p, stroke: ON.x, strokeW: 1.6 });
      c.globalAlpha = 1;
    }
  }
  if (e.go && abs(e.vx) > 0.6 && e.vy === 0)
    // 転がる土けむり
    for (let i = 0; i < 4; i++) {
      const r = (t * 2.6 + i / 4) % 1;
      c.fillStyle = fade(i % 2 ? '#c9b0c4' : '#8f7490', 0.75 * (1 - r));
      c.beginPath();
      c.arc(x - Math.sign(e.vx) * (R * 0.5 + r * 34), y + R - 4 - r * 13 - hash(i, 3) * 5, 4 + r * 7, 0, TAU);
      c.fill();
    }
};

// ======== 歩く敵(怨むすび) ========

const ONI = 'M0,-28.5 C4.6,-28.5 7.4,-26 9.6,-22 L16.2,-9.4 C18.6,-4.6 16,0.4 10.6,0.4 L-10.6,0.4 C-16,0.4 -18.6,-4.6 -16.2,-9.4 L-9.6,-22 C-7.4,-26 -4.6,-28.5 0,-28.5Z';
export const walker: PropDraw = (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h;
  const t = k.time + e.id;
  const s = e.dir > 0 ? 1 : -1;
  if (e.hurt > 0) {
    // 踏まれてぺしゃんこ
    const p = 1 - e.hurt / 18;
    const g = c.globalAlpha;
    c.globalAlpha = g * (p > 0.7 ? (1 - p) / 0.3 : 1);
    putAt(c, walkBody(1), x, y, 0, 1.36 - 0.1 * p, 0.34 - 0.1 * p);
    c.globalAlpha = g;
    c.strokeStyle = ON.p;
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + ((i + 0.5) / 6) * Math.PI;
      c.moveTo(x + cos(a) * (17 + p * 9), y - 5 + sin(a) * (9 + p * 9));
      c.lineTo(x + cos(a) * (22 + p * 13), y - 5 + sin(a) * (14 + p * 13));
    }
    c.stroke();
    return;
  }
  const w = t * 9;
  // ちょこちょこ動く足
  for (const q of [0, 1]) {
    const f = sin(w + q * Math.PI);
    c.fillStyle = q ? ON.x : ON.d;
    c.beginPath();
    c.ellipse(x + (q ? 5.4 : -5.4) + f * 3.4 * s, y - 1.6 - Math.max(0, cos(w + q * Math.PI)) * 3.2, 4.8, 2.6, 0, 0, TAU);
    c.fill();
  }
  const bob = abs(sin(w)) * 1.8;
  // 頭から立ちのぼる怨の火
  for (let i = 0; i < 3; i++) {
    const h = (13 - i * 3.6) * (1 + 0.12 * sin(t * 12 + i));
    const lean = -s * (4 + 2.4 * sin(t * 7)) * (1 - i * 0.25);
    c.fillStyle = [ON.m, ON.r, ON.p][i];
    c.beginPath();
    c.moveTo(x - 5.4 + i * 1.5, y - 24.6 - bob);
    c.quadraticCurveTo(x - 6 + i * 1.8, y - 28 - bob - h * 0.4, x + lean, y - 26 - bob - h);
    c.quadraticCurveTo(x + 6.4 - i * 1.6, y - 28 - bob - h * 0.3, x + 5.4 - i * 1.5, y - 24.6 - bob);
    c.fill();
  }
  putAt(c, walkBody(0), x, y - 1 - bob, sin(w) * 0.05);
  // 目と口は、進む向きへ寄る
  const fx = x + s * 2.6;
  const fy = y - 14.4 - bob;
  const look = lookAt(k, x, y - 14);
  for (const q of [-1, 1]) {
    const r = q === s ? 4.4 : 5;
    evilEye(c, fx + q * 5.3, fy, r, look, 1 - blink(t, e.id), 0.2, q * 0.42);
  }
};
const walkBody = (flatd: number): Spr =>
  spr('walk' + flatd, -21, -33, 21, 5, () => {
    face(new Path2D(ONI), ON.b, ON.d, ON.l, 3.4, 1.7);
    if (pen.edge > 0) return;
    // 焦げた米粒の跡
    for (const [gx, gy, a] of [[-9, -10, 0.6], [9.6, -9, -0.5], [-5, -21.6, -0.4], [5.4, -20.6, 0.5], [-12, -4.4, 0.2], [12, -4, -0.2]]) inner(new Path2D(`M${gx - cos(a) * 2},${gy - sin(a) * 2} L${gx + cos(a) * 2},${gy + sin(a) * 2} L${gx + cos(a) * 2 + 0.6},${gy + sin(a) * 2 + 1.3} L${gx - cos(a) * 2 + 0.6},${gy - sin(a) * 2 + 1.3}Z`), '#55296a');
    // 海苔が口。ぎざぎざの歯
    inner(rr(-8.4, -8.4, 16.8, 9, 1.4), ON.x);
    for (let i = 0; i < 4; i++) inner(poly(-7.4 + i * 3.8, -8.2, -3.8 + i * 3.8, -8.2, -5.6 + i * 3.8, -4), '#ffd3e0');
    for (let i = 0; i < 3; i++) inner(poly(-5.5 + i * 3.8, 0, -1.9 + i * 3.8, 0, -3.7 + i * 3.8, -3.4), '#e7a3c0');
    if (flatd)
      for (const s of [-1, 1]) {
        wire([s * 5.4 - 3, -18, s * 5.4 + 3, -12], ON.w, 2);
        wire([s * 5.4 + 3, -18, s * 5.4 - 3, -12], ON.w, 2);
      }
  }, EVIL);

// ======== 飛ぶ敵(提灯お化け) ========

export const flyer: PropDraw = (c, e, d, k, layer) => {
  if (layer === 'back') {
    if (d.path) rail(c, d, e.bx + 13, e.by + 13, { evil: true });
    return;
  }
  if (layer !== 'mid') return;
  const x = e.x + e.w / 2;
  const y = e.y + e.h / 2;
  const t = k.time + e.id * 1.3;
  const weak = d.weak ? 1 : 0;
  const hurt = e.hurt > 0;
  const p = hurt ? 1 - e.hurt / 18 : 0;
  const g = c.globalAlpha;
  if (hurt) c.globalAlpha = g * (p > 0.6 ? (1 - p) / 0.4 : 1);
  else glowAt(c, ON.r, x, y, 27 + sin(t * 5), 0.65, t);
  const flap = hurt ? 0.3 : 0.62 + 0.52 * sin(t * (weak ? 9 : 13));
  for (const s of [-1, 1])
    putAt(c, spr('fly-wing' + (s > 0 ? 1 : 0), -26, -20, 26, 14, () => {
      const q = new Path2D(s > 0 ? 'M0,1 C5,-9 13,-15.4 22,-14 C20.4,-10.4 20.8,-7.4 22.6,-4.4 C18.6,-5 16,-3.4 15.4,0.6 C12,-1 9.4,0.2 8,4 C5.6,2.4 2.4,2.6 0,4.4Z' : 'M0,1 C-5,-9 -13,-15.4 -22,-14 C-20.4,-10.4 -20.8,-7.4 -22.6,-4.4 C-18.6,-5 -16,-3.4 -15.4,0.6 C-12,-1 -9.4,0.2 -8,4 C-5.6,2.4 -2.4,2.6 0,4.4Z');
      face(q, ON.m, '#5c1040', ON.r, 2, 1);
      wire([0, 1.6, s * 10, -7, s * 21.4, -13.4], ON.x, 1.5);
      wire([s * 6, -3.4, s * 14.6, 0], ON.x, 1.1);
      wire([s * 12, -8.6, s * 21.4, -4.6], ON.x, 1.1);
    }, { ...EVIL, edge: 2.2 }), x + s * 9, y - 1, 0, 1, clamp(flap, -0.35, 1.15));
  const sq = hurt ? 0.45 : 1 + 0.05 * sin(t * 13);
  const look = lookAt(k, x, y);
  putAt(c, spr('fly' + weak, -19, -21, 19, 21, () => flyBody(weak), EVIL), x, y + (hurt ? 5 : 0), hurt ? 0.12 : sin(t * 2.1) * 0.07, hurt ? 1.24 : 1, sq);
  if (!hurt) {
    evilEye(c, x, y - 3.2 * sq, 7.2, look, weak ? 0.62 : 1 - blink(t, e.id), 0.45, 0);
    // だらりと垂れた舌
    const w = sin(t * 4) * 2.4;
    c.strokeStyle = ON.x;
    c.lineCap = 'round';
    c.lineWidth = 6.6;
    c.beginPath();
    c.moveTo(x + 1, y + 7);
    c.quadraticCurveTo(x + 2, y + 13, x + 3 + w, y + 17.4);
    c.stroke();
    c.strokeStyle = ON.p;
    c.lineWidth = 4;
    c.stroke();
  } else {
    c.strokeStyle = ON.w;
    c.lineWidth = 2;
    c.beginPath();
    for (const s of [-1, 1]) {
      c.moveTo(x + s * 5 - 3, y + 1);
      c.lineTo(x + s * 5 + 3, y + 5);
      c.moveTo(x + s * 5 + 3, y + 1);
      c.lineTo(x + s * 5 - 3, y + 5);
    }
    c.stroke();
  }
  c.globalAlpha = g;
};
function flyBody(weak: number): void {
  const c = pen.c;
  const p = new Path2D('M-7.4,-11.6 C-16,-9 -16,9 -7.4,11.6 L7.4,11.6 C16,9 16,-9 7.4,-11.6Z');
  face(p, weak ? '#7d3a78' : ON.m, weak ? '#4d2150' : '#5c1040', weak ? '#b56aa6' : ON.r, 3.4, 1.6);
  if (pen.edge === 0) {
    c.save();
    c.clip(p);
    for (let i = 1; i < 6; i++) {
      const y = -11.6 + i * 3.9;
      c.strokeStyle = fade(ON.x, 0.42);
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(-15, y - 0.4);
      c.quadraticCurveTo(0, y + 1.6, 15, y - 0.4);
      c.stroke();
    }
    // 裂けた口
    inner(new Path2D('M-13.6,5.4 L-9,3.8 L-5.4,6 L-1.6,4 L2.4,6.2 L6.4,4 L9.8,5.8 L13.6,4.4 L13,10 L-13,10Z'), ON.x);
    if (weak) {
      // 破れて、継ぎを当てた紙
      wire([-10, -8, -5.6, -3.6, -9.4, 0, -6, 3], ON.x, 1.6);
      slab(4.4, -9.6, 7, 5.4, 0.6, '#fff0d6', '#d6b8a0', PAL.white, 1, 0.6);
      wire([5.4, -8.6, 10.4, -5.2], '#b56a7c', 1);
      wire([10.4, -8.6, 5.4, -5.2], '#b56a7c', 1);
    }
    c.restore();
  }
  slab(-8.6, -14, 17.2, 4, 1.4, ON.d, ON.x, ON.l, 1.2, 0.8);
  slab(-8.6, 10, 17.2, 4, 1.4, ON.d, ON.x, ON.l, 1.2, 0.8);
  wire([-4, -13.6, 0, -17.6, 4, -13.6], ON.d, 1.8, true);
}

// ======== せり上がる物 ========

interface Liq {
  kind: string;
  top: string;
  body: string;
  glow: string;
}
const LIQ: Record<string, Liq> = {
  lava: { kind: 'lava', top: '#ffe07a', body: '#d2431f', glow: '#ff9433' },
  river: { kind: 'river', top: '#e6f6f2', body: '#2f7f9f', glow: '#7cc7d6' },
  poison: { kind: 'poison', top: '#e07ad0', body: '#4b2257', glow: '#b04bb0' },
  cloud: { kind: 'cloud', top: '#f4f3f4', body: '#717c9b', glow: '#d2d8e8' },
  ink: { kind: 'ink', top: '#6d6d7a', body: '#16161d', glow: '#4b4b58' },
};
const liquidOf = (d: EntDef, k: PropCtx): Liq => {
  const q = k.theme.liquid;
  return d.kind === undefined || d.kind === q.kind ? q : (LIQ[d.kind] ?? q);
};
/** 横に流れる波の上端を1本の道にする */
function crest(c: C2D, x0: number, x1: number, y: number, amp: number, len: number, off: number, base: number, sharp: number): void {
  c.beginPath();
  c.moveTo(x0, base);
  const s = len / 8;
  const from = Math.floor((x0 - off) / s) * s;
  for (let q = from; q + off <= x1 + s; q += s) {
    // 山がとがり、谷が丸い波
    const v = sin((q / len) * TAU);
    const w = v > 0 ? Math.pow(v, sharp) : v * 0.7;
    c.lineTo(q + off, y - w * amp - sin((q / (len * 2.7)) * TAU) * amp * 0.45);
  }
  c.lineTo(x1, base);
  c.closePath();
}
export const rise: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'front') return;
  const v = viewOf(c);
  const y = e.y;
  if (y - 46 > v.y1 || (!e.go && k.s.sec < e.sec)) return; // 先の区画のものは、動き出すまで見せない
  const q = liquidOf(d, k);
  const t = k.time;
  const go = e.go && e.tm >= (d.delay ?? 40);
  const sp = go ? 1.7 : 1;
  const amp = go ? 6 : 4;
  const x0 = v.x0 - 6;
  const x1 = v.x1 + 6;
  const base = v.y1 + 8;
  // 照り返し。上に薄い紙を2枚
  c.fillStyle = fade(q.glow, 0.16);
  crest(c, x0, x1, y - 25, amp * 1.4, 240, t * 30, base, 1);
  c.fill();
  c.fillStyle = fade(q.glow, 0.24);
  crest(c, x0, x1, y - 15, amp * 1.3, 200, -t * 26, base, 1);
  c.fill();
  // 奥の波2枚と、手前の波
  c.fillStyle = mix(q.body, q.glow, 0.72);
  crest(c, x0, x1, y - 7, amp * 1.15, 176, t * 34 * sp, base, 1.3);
  c.fill();
  c.fillStyle = q.top;
  crest(c, x0, x1, y - 1.5, amp, 128, -t * 48 * sp, base, 1.5);
  c.fill();
  c.fillStyle = q.glow;
  crest(c, x0, x1, y + 2.6, amp, 128, -t * 48 * sp + 3, base, 1.5);
  c.fill();
  c.fillStyle = q.body;
  crest(c, x0, x1, y + 8, amp, 128, -t * 48 * sp + 7, base, 1.5);
  c.fill();
  // 深い所ほど暗い紙
  c.fillStyle = mix(q.body, ON.x, 0.3);
  crest(c, x0, x1, y + 44, 8, 230, t * 20 * sp, base, 1);
  c.fill();
  c.fillStyle = mix(q.body, ON.x, 0.56);
  crest(c, x0, x1, y + 104, 10, 300, -t * 14 * sp, base, 1);
  c.fill();
  c.save();
  c.translate(0, y % 32);
  c.fillStyle = pattern(c, q.kind === 'lava' || q.kind === 'poison' ? 'asanoha' : 'seigaiha', fade(q.glow, 0.13), 1.5);
  c.fillRect(x0, y + 16 - (y % 32), x1 - x0, Math.max(0, base - y));
  c.restore();
  // 表面の泡・しぶき・火の粉
  const step = 58;
  for (let i = Math.floor(x0 / step); i * step < x1; i++) {
    const r = (t * (0.42 + hash(i, 3) * 0.4) * sp + hash(i, 1)) % 1;
    const bx = i * step + hash(i, 2) * step;
    if (q.kind === 'cloud') {
      c.fillStyle = i % 2 ? q.top : mix(q.top, q.glow, 0.4);
      const w = 17 + hash(i, 4) * 12;
      const by = y + 3 + sin(t * 1.4 + i) * 2.4;
      c.beginPath();
      c.ellipse(bx, by, w, w * 0.5, 0, 0, TAU);
      c.ellipse(bx + w * 0.7, by + 3, w * 0.7, w * 0.36, 0, 0, TAU);
      c.fill();
      continue;
    }
    // ふくらんではじける泡
    const R = (3.4 + hash(i, 4) * 5) * Math.min(1, r * 1.7);
    if (r < 0.86) {
      c.fillStyle = q.glow;
      c.beginPath();
      c.arc(bx, y + 3, R, 0, TAU);
      c.fill();
      c.fillStyle = q.top;
      c.beginPath();
      c.arc(bx - R * 0.24, y + 3 - R * 0.28, R * 0.46, 0, TAU);
      c.fill();
    } else {
      const g = (r - 0.86) / 0.14;
      c.fillStyle = q.top;
      for (let j = -2; j <= 2; j++) {
        c.beginPath();
        c.arc(bx + j * g * 7, y - 2 - sin(g * Math.PI) * (13 - abs(j) * 3), 2.2 * (1 - g * 0.5), 0, TAU);
        c.fill();
      }
    }
    if (q.kind === 'lava' || go) {
      // 舞い上がる粒
      const g = (t * 0.55 + hash(i, 6)) % 1;
      c.fillStyle = fade(q.kind === 'lava' ? '#ffd76a' : q.top, 0.95 * (1 - g));
      c.beginPath();
      c.arc(bx + 22 + sin(t * 2 + i) * 8, y - 6 - g * 74, 2.5 * (1 - g * 0.6), 0, TAU);
      c.fill();
    }
  }
};

// ======== 後ろから迫る物 ========

/** 縦にくり返せる帯を焼く。draw は、つなぎ目のために3回ずらして呼ばれる */
const strip = (key: string, x0: number, x1: number, H: number, draw: (c: C2D) => void): Spr =>
  spr(key, x0, 0, x1, H, (c) => {
    for (const o of [-H, 0, H]) {
      c.save();
      c.translate(0, o);
      draw(c);
      c.restore();
    }
  });
function tileY(c: C2D, s: Spr, x: number, off: number, y0: number, y1: number): void {
  const H = s.h;
  let y = (((off % H) + H) % H) + Math.floor(y0 / H) * H;
  while (y > y0) y -= H;
  // 継ぎ目に隙間が出ないよう、ほんの少し重ねる
  for (; y < y1; y += H) c.drawImage(s.cv, x + s.x, y, s.w, H + 0.6);
}
/** もくもくした縁。n 個のこぶを縦に並べる */
function puff(n: number, H: number, r: number, vary: number, seed: number, col: string, back: number): void {
  const p = new Path2D();
  p.rect(-back, 0, back + 0.5, H);
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) / n) * H;
    const q = r * (1 - vary * hash(i, seed));
    p.addPath(circle(-q * 0.42 + (hash(i, seed + 1) - 0.5) * r * 0.34, y, q, q * 0.94));
  }
  pen.c.fillStyle = col;
  pen.c.fill(p);
}
const hand = (): Spr =>
  spr('chase-hand', -8, -26, 78, 26, () => {
    face(new Path2D('M-6,-9 C10,-9 22,-8 32,-9 C36,-13 41,-17 47,-19 C50,-19.6 51,-16.4 48.4,-15 C45,-13 42.4,-10.4 41.6,-8.4 C48,-11 55,-13 61,-13 C64.4,-12.8 64.4,-9.4 61,-9 C55,-8 49,-5.6 45.6,-3.4 C52,-4.4 59,-4.6 65,-3.2 C68,-2.2 67,0.8 64,0.8 C58,0.6 51,1.2 46,2.6 C51,3.6 56,5.6 60,8.6 C62,10.6 60,13 57.4,12 C52,9.6 46,8 41,8.6 C36,11.6 30,11 24,9.6 C14,8 4,9 -6,10Z'), ON.x, '#0a0410', ON.b, 2.4, 1.6);
  }, { edge: 2.6, edgeCol: ON.r });

function chaseDark(c: C2D, e: Ent, k: PropCtx, t: number, y0: number, y1: number, w: number): void {
  const go = e.go ? 1 : 0;
  // 手。壁の中から伸びてくる
  for (let i = Math.floor(y0 / 150); i * 150 < y1 + 60; i++) {
    const p = 0.5 + 0.5 * sin(t * (1.1 + hash(i, 5) * 0.8) + hash(i, 6) * 6);
    const y = i * 150 + hash(i, 7) * 90;
    putAt(c, hand(), -52 + p * (34 + go * 12), y + sin(t * 2 + i) * 5, (hash(i, 8) - 0.5) * 0.7 + sin(t * 1.7 + i) * 0.08, 1.08);
  }
  const H = 260;
  const wob = (s: number): number => sin(t * s) * 3;
  tileY(c, strip('ch-d0', -70, 26, H, () => puff(7, H, 25, 0.35, 11, ON.r, 70)), 5 + wob(1.7), t * 62, y0, y1);
  tileY(c, strip('ch-d1', -70, 26, H, () => puff(7, H, 25, 0.35, 11, ON.m, 70)), 2 + wob(1.7), t * 62, y0, y1);
  tileY(c, strip('ch-d2', -90, 26, H, () => puff(6, H, 28, 0.35, 23, ON.b, 90)), -9 + wob(2.1), -t * 44, y0, y1);
  tileY(c, strip('ch-d3', -110, 30, H, () => puff(5, H, 32, 0.3, 37, ON.d, 110)), -27 + wob(1.3), t * 34, y0, y1);
  tileY(c, strip('ch-d4', -120, 34, H, () => puff(5, H, 34, 0.3, 51, ON.x, 120)), -52 + wob(1.1), -t * 24, y0, y1);
  c.fillStyle = ON.x;
  c.fillRect(-w, y0, w - 150, y1 - y0);
  // 闇の中の目
  for (let i = Math.floor(y0 / 74); i * 74 < y1; i++)
    for (let j = 0; j < 3; j++) {
      const q = (t * 0.21 + hash(i, j + 60)) % 1;
      const open = clamp(sin(q * Math.PI) * 2.4 - 0.5, 0, 1);
      if (open < 0.03) continue;
      const x = -46 - j * 62 - hash(i, j + 61) * 40;
      const y = i * 74 + hash(i, j + 62) * 70;
      evilEye(c, x, y, 7 + hash(i, j + 63) * 8, [0.9, 0.1], open, 0.5, 0.12);
    }
  void k;
}
/** 北斎風の大波。爪のような波頭が前へ倒れこむ */
function chaseWave(c: C2D, e: Ent, _k: PropCtx, t: number, y0: number, y1: number, w: number): void {
  const H = 232;
  const claw = (): void => {
    // 1つの波頭。(0,0) が根もと
    const body = new Path2D('M-190,-126 C-120,-134 -52,-120 -14,-84 C16,-56 30,-26 20,2 C14,20 -6,26 -20,14 C-30,4 -26,-12 -12,-14 C-24,-36 -60,-44 -92,-30 C-70,10 -60,60 -66,112 L-190,112Z');
    inner(body, '#2b3f86');
    pen.c.save();
    pen.c.clip(body);
    for (let i = 0; i < 7; i++) {
      const q = i * 15;
      pen.c.strokeStyle = i % 2 ? '#5f86cf' : '#1d2a5e';
      pen.c.lineWidth = i % 2 ? 4 : 5.4;
      pen.c.beginPath();
      pen.c.moveTo(-200, -112 + q);
      pen.c.bezierCurveTo(-120, -120 + q, -58, -106 + q * 0.92, -24 - q * 0.2, -72 + q * 0.8);
      pen.c.bezierCurveTo(-4 - q * 0.3, -46 + q * 0.7, 8 - q * 0.3, -24 + q * 0.5, 6 - q * 0.3, -2 + q * 0.2);
      pen.c.stroke();
    }
    pen.c.restore();
    // 泡の爪
    const foam: [number, number, number][] = [[-120, -133, 11], [-98, -133, 13], [-76, -129, 13], [-54, -120, 14], [-33, -107, 14], [-14, -91, 14], [2, -72, 14], [15, -51, 13.6], [23, -28, 13], [24, -5, 12.4], [15, 14, 11], [-1, 22, 10], [-16, 16, 8.6]];
    for (const [x, y, r] of foam) inner(circle(x + 1.6, y + 2.6, r), '#9c86c4');
    for (const [x, y, r] of foam) inner(circle(x, y, r * 0.94), '#fbf6ff');
    for (const [x, y, r] of foam) inner(circle(x - r * 0.1, y + r * 0.34, r * 0.52), '#d9cdee');
    for (const [x, y, r] of foam) inner(circle(x - r * 0.16, y + r * 0.12, r * 0.52), '#fbf6ff');
    // 前へ伸びる水しぶきの指
    for (const [x, y, a] of [[17, -62, -0.1], [30, -38, 0.25], [34, -12, 0.55], [25, 12, 1], [4, -84, -0.4]]) {
      const p = new Path2D();
      p.addPath(new Path2D('M0,-5 C7,-6 13,-4 17,1 C12,0 9,1 7.4,5 C5,4 2,4.4 0,5Z'), new DOMMatrix([cos(a), sin(a), -sin(a), cos(a), x, y]));
      inner(p, '#fbf6ff');
    }
  };
  c.fillStyle = '#1d2a5e';
  c.fillRect(-w, y0, w - 60, y1 - y0);
  c.save();
  c.fillStyle = pattern(c, 'seigaiha', 'rgba(120,150,220,.3)', 1.9);
  c.fillRect(-w, y0, w - 120, y1 - y0);
  c.restore();
  const s = spr('ch-w', -196, -150, 56, 116, claw, { shadow: 0.35 });
  const go = e.go ? 1 : 0;
  // 奥の列と手前の列。互い違いに、うねりながら下りてくる
  for (const [dx, sp, sc, ph] of [[-34, 34, 0.9, 0.5], [0, 52, 1, 0]]) {
    const off = t * sp * (1 + go * 0.8) + ph * H;
    let y = (((off % H) + H) % H) + Math.floor(y0 / H) * H - H;
    for (; y < y1 + 160; y += H) putAt(c, s, dx - 22 + sin(y * 0.02 + t * 2.2) * 6, y, sin(t * 1.6 + y * 0.01) * 0.05, sc);
  }
  for (let i = 0; i < 16; i++) {
    // 飛び散るしぶき
    const r = (t * (0.7 + hash(i, 1) * 0.6) + hash(i, 2)) % 1;
    const y = lerp(y0, y1, hash(i, 3 + Math.floor(t * (0.7 + hash(i, 1) * 0.6) + hash(i, 2))));
    c.fillStyle = i % 3 ? '#fbf6ff' : '#b9a4dc';
    c.beginPath();
    c.arc(8 + r * 62, y - sin(r * Math.PI) * 22 + r * r * 34, 4.4 * (1 - r * 0.75), 0, TAU);
    c.fill();
  }
}
/** 米粒の雪崩 */
function chaseRice(c: C2D, _e: Ent, _k: PropCtx, t: number, y0: number, y1: number, w: number): void {
  const grain = (x: number, y: number, a: number, s: number, dim: number): void => {
    const p = new Path2D();
    p.addPath(new Path2D('M-8.6,0.6 C-8.6,-3.6 -4,-5 0.6,-5 C5.4,-5 9,-3 9,0.2 C9,3.6 4.6,5 0,5 C-4.8,5 -8.6,4 -8.6,0.6Z'), new DOMMatrix([cos(a) * s, sin(a) * s, -sin(a) * s, cos(a) * s, x, y]));
    inner(p, dim ? '#8f7a9c' : '#6b5478');
    const q = new Path2D();
    q.addPath(p, new DOMMatrix([1, 0, 0, 1, -0.7, -1.3]));
    inner(q, dim ? '#d8cbd6' : '#fffaf0');
    if (!dim) {
      const g = new Path2D();
      g.addPath(new Path2D('M-5,-1.6 C-3,-3.4 1,-3.6 3,-3 C1,-1.6 -2,-1.2 -5,-1.6Z'), new DOMMatrix([cos(a) * s, sin(a) * s, -sin(a) * s, cos(a) * s, x - 0.7, y - 1.3]));
      inner(g, '#ffffff');
    }
  };
  const H = 240;
  const field = (seed: number, n: number, x0: number, x1: number, dim: number) => (): void => {
    for (let i = 0; i < n; i++) {
      const u = i / n;
      grain(lerp(x0, x1, hash(i, seed)), ((u * 7.13) % 1) * H, hash(i, seed + 2) * 3.1, 0.95 + hash(i, seed + 3) * 0.35, dim);
    }
  };
  c.fillStyle = '#7f6a8c';
  c.fillRect(-w, y0, w - 20, y1 - y0);
  const deep = strip('ch-r0', -170, 14, H, field(3, 190, -160, -6, 1));
  for (let x = -20; x > -w; x -= 150) tileY(c, deep, x, -t * 40 + x * 0.7, y0, y1);
  tileY(c, strip('ch-r1', -130, 22, H, field(9, 150, -110, 6, 0)), 0, t * 96, y0, y1);
  tileY(c, strip('ch-r2', -90, 26, H, field(17, 80, -64, 10, 0)), 2, t * 150, y0, y1);
  // 前へ転げ出る粒
  for (let i = 0; i < 26; i++) {
    const f = 0.9 + hash(i, 1) * 0.8;
    const r = (t * f + hash(i, 2)) % 1;
    const y = lerp(y0, y1, hash(i, 4 + Math.floor(t * f + hash(i, 2))));
    putAt(c, spr('ch-grain', -12, -8, 12, 8, () => grain(0, 0, 0, 1.15, 0)), 4 + r * 56, y + r * r * 60 - sin(r * 6.3) * 9, t * 8 + i, 1 - r * 0.45);
  }
}
export const chase: PropDraw = (c, e, d, k, layer) => {
  if (layer !== 'front') return;
  const v = viewOf(c);
  const dir = d.dir ?? 1;
  if (!e.go) return; // 動き出すまでは、手前の区画を隠さない
  const x = e.x - dir * Math.max(0, 40 - e.tm) * 14; // 出はじめは、外から押し寄せてくる
  const w = dir > 0 ? x - v.x0 + 40 : v.x1 - x + 40;
  if (w < -60) return;
  c.save();
  c.translate(x, 0);
  if (dir < 0) c.scale(-1, 1);
  const y0 = v.y0 - 8;
  const y1 = v.y1 + 8;
  (d.kind === 'wave' ? chaseWave : d.kind === 'rice' ? chaseRice : chaseDark)(c, e, k, k.time, y0, y1, Math.max(0, w));
  c.restore();
};
