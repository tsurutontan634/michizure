// 9章の部品の絵(壁・鐘・矢・石・やぐら・追っ手・トロッコの壁・桶)。敵は robo-foe.ts、ボスは robo-boss.ts
import { PAL, fade, hash, mix, pen } from '../../art/ink.ts';
import { drawFace } from '../../art/hero.ts';
import { ON, ON_EDGE, TAU, abs, circle, clamp, cos, evilEye, face, flat, glowAt, grain, inner, lampion, lerp, outBack, plank, poly, put, putAt, rope, rr, sin, slab, smooth, spr, stud, twinkle, wire } from '../../art/props/kit.ts';
import type { Spr } from '../../art/props/kit.ts';
import { bubble, text, vtext } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { registerEntLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { cxOf, robo } from '../rules/robo-core.ts';
import { holdX } from '../rules/robo-ride.ts';
import { BR, COL, FE } from './robo-body.ts';

type C2D = CanvasRenderingContext2D;
const E = { edge: 3.6, shadow: 0.26 };
const TILE = { m: '#4a5a73', d: '#2c374c', l: '#8296b4' };

/** 前のフレームとの間をなめらかにした位置 */
export function lerpEnt(k: LookCtx, e: Ent): [number, number] {
  const p = k.prev.e.find((q) => q.id === e.id);
  if (!p || abs(p.x - e.x) > 60 || abs(p.y - e.y) > 60) return [e.x, e.y];
  return [lerp(p.x, e.x, k.v.a), lerp(p.y, e.y, k.v.a)];
}
/** (x,y) の真下の地面の高さ */
export function floorAt(lv: Level, x: number, y: number): number {
  const c = Math.floor(x / T);
  for (let r = Math.max(0, Math.floor(y / T)); r < lv.H; r++) if (isSolidCode(tileAt(lv, c, r))) return r * T;
  return lv.H * T;
}
/** 瓦の屋根。中央上が原点の下端 */
function roof(x0: number, x1: number, y: number, h = 20): void {
  const c = pen.c;
  face(poly(x0 + 8, y - h, x1 - 8, y - h, x1 + 4, y, x0 - 4, y), TILE.m, TILE.d, TILE.l, 3, 1.4);
  if (!pen.edge) {
    c.fillStyle = fade(TILE.d, 0.6);
    for (let x = x0 + 4; x < x1; x += 9) c.fillRect(x, y - h + 3, 1.6, h - 5);
  }
  slab(x0 + 4, y - h - 5, x1 - x0 - 8, 7, 3, TILE.d, '#1c2434', TILE.m, 1.4, 0.8);
  for (let x = x0 + 1; x < x1; x += 11) face(circle(x + 4, y, 4), TILE.m, TILE.d, TILE.l, 1.2, 0.7);
}

// ── 壁 ──
const PAPER = { m: '#fbf3df', d: '#e0cfae', l: '#fffdf4' };
function wallSpr(k: string, w: number, h: number, hp: number, c: number): Spr {
  return spr(`九壁${k}${w}x${h}h${hp}c${c}`, -70, -h - 52, w + 70, 10, (g) => {
    if (k === 'shoji') {
      roof(-14, w + 14, -h + 4, 16);
      slab(-2, -h + 2, w + 4, h - 2, 2, PAL.wood, PAL.woodD, PAL.woodL, 2, 1);
      if (!pen.edge) {
        const n = Math.round((h - 34) / 26);
        for (let i = 0; i < n; i++)
          for (const x of [4, w / 2 + 1]) {
            const y = -h + 12 + i * 26;
            slab(x, y, w / 2 - 5, 22, 1, PAPER.m, PAPER.d, PAPER.l, 1.2, 0.6);
          }
        slab(2, -20, w - 4, 16, 1, PAL.woodL, PAL.wood, '#f0c48a', 1.4, 0.7);
        // 中の人の影
        inner(circle(w / 2, -74, 8), 'rgba(80,50,60,0.3)');
        inner(rr(w / 2 - 9, -66, 18, 34, 7), 'rgba(80,50,60,0.3)');
      }
    } else if (k === 'nagaya' || k === 'tenshu') {
      const gold = k === 'tenshu';
      roof(-26, w + 34, -h + 6, 26);
      slab(0, -h + 4, w, h - 4, 2, gold ? '#f0d489' : '#f3ead7', gold ? '#b98a3a' : '#cdbb9c', '#fffaf0', 3, 1.4);
      slab(-3, -34, w + 6, 32, 2, '#6d4a3a', '#402a26', '#93694f', 2, 1);
      if (!pen.edge) {
        for (let x = 3; x < w; x += 8) inner(rr(x, -31, 1.6, 26, 0.8), fade('#2a1a1a', 0.5));
        slab(5, -h + 30, w - 10, 34, 2, '#3a2a34', '#20151f', '#5a4350', 1.6, 0.8);
        for (let x = 9; x < w - 6; x += 6) inner(rr(x, -h + 32, 2, 30, 1), PAL.woodL);
        slab(-1, -h + 74, w + 2, 6, 1, PAL.wood, PAL.woodD, PAL.woodL, 1, 0.6);
        // 障子の戸
        slab(5, -h + 88, w - 10, 62, 1, PAPER.m, PAPER.d, PAPER.l, 1.4, 0.7);
        g.fillStyle = PAL.wood;
        for (const y of [106, 126]) g.fillRect(5, -h + y, w - 10, 2);
        g.fillRect(w / 2 - 1, -h + 88, 2, 62);
      }
    } else if (k === 'ie') {
      roof(-22, w + 22, -h + 24, 40);
      slab(-2, -h + 22, w + 4, h - 22, 2, '#f7ecd2', '#d2b98f', '#fffaf0', 3.4, 1.6);
      slab(-4, -26, w + 8, 24, 2, '#6d4a3a', '#402a26', '#93694f', 2, 1);
      if (!pen.edge) {
        slab(10, -h + 60, 46, h - 88, 2, PAPER.m, PAPER.d, PAPER.l, 2, 1);
        g.fillStyle = PAL.wood;
        for (let y = -h + 60; y < -30; y += 20) g.fillRect(10, y, 46, 2);
        for (const x of [10, 25, 40, 54]) g.fillRect(x, -h + 60, 2, h - 88);
      }
      // のれんと表札
      for (const [i, x] of [6, 24, 42].entries()) slab(x, -h + 42, 18, 26, 2, i === 1 ? PAL.zure : PAL.michi, i === 1 ? PAL.zureD : PAL.michiD, i === 1 ? PAL.zureL : PAL.michiL, 1.6, 0.8);
      slab(w - 30, -h + 48, 23, 84, 2, PAL.woodL, PAL.wood, '#f3cd96', 2, 1);
      if (!pen.edge) vtext(g, 'ミチ・ヅレ', w - 18.5, -h + 54, { size: 14, color: PAL.ink, font: 'head' });
    } else if (k === 'tawara') {
      const rows = Math.round(h / 32);
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < Math.max(1, Math.round(w / 32)); j++) {
          const x = j * 32 + 16;
          const y = -i * 32 - 16;
          face(rr(x - 16.5, y - 16, 33, 32, 10), PAL.straw, PAL.strawD, PAL.strawL, 3, 1.4);
          if (!pen.edge) {
            grain(x - 14, y - 13, 28, 26, fade(PAL.strawD, 0.7), PAL.strawL, i * 7 + j, 4);
            face(circle(x, y, 9), PAL.strawL, PAL.strawD, '#fff2c4', 1.6, 0.8);
            wire([x - 5, y, x + 5, y], PAL.strawD, 1.6);
            wire([x, y - 5, x, y + 5], PAL.strawD, 1.6);
          }
        }
    } else if (k === 'fuin') {
      const q = COL[c === 1 ? 1 : 0];
      roof(-10, w + 10, -h + 6, 16);
      slab(0, -h + 4, w, h - 4, 3, q.m, q.d, q.l, 4, 2);
      if (!pen.edge) {
        g.strokeStyle = fade(q.x, 0.5);
        g.lineWidth = 2;
        for (let y = -h + 20; y < -8; y += 22) {
          g.beginPath();
          g.moveTo(2, y);
          g.lineTo(w - 2, y + 9);
          g.stroke();
        }
      }
      slab(w / 2 - 13, -h * 0.62, 26, 76, 2, PAPER.m, PAPER.d, PAPER.l, 1.6, 0.8);
      if (!pen.edge) vtext(g, '封', w / 2, -h * 0.62 + 8, { size: 20, color: q.d, font: 'head' });
    } else if (k === 'mon') {
      slab(0, -h, w, h, 3, FE.m, FE.d, FE.l, 4, 2);
      if (!pen.edge) for (let y = -h + 12; y < -6; y += 22) for (let x = 8; x < w; x += 16) stud(x, y, 3.2, FE.l, FE.d, '#c5cddb');
      for (const y of [-h + 26, -h / 2, -30]) slab(-3, y, w + 6, 9, 2, BR.m, BR.d, BR.l, 1.8, 0.9);
    } else if (k === 'tobira') tobira(g, w, h, hp);
    if (hp < 9 && !pen.edge && k !== 'tobira') crack(g, w, h, hp);
  }, { ...E, text: k === 'ie' || k === 'fuin' });
}
/** 福笑いの門。口から鞠を吐き、顔に当てられるとあざが増える */
function tobira(g: C2D, w: number, h: number, hp: number): void {
  slab(0, -h, w, h, 4, '#7a4636', '#46272a', '#a56a4c', 4, 2);
  roof(-14, w + 14, -h + 4, 20);
  const x = w / 2 - 4;
  const y = -h / 2 - 6;
  face(circle(x, y, 40, 66), '#fdf1e2', '#dcbfa8', '#ffffff', 5, 2.4);
  if (pen.edge) return;
  const hurt = 4 - hp;
  inner(circle(x - 22, y + 14, 9, 7), fade('#f08a8a', 0.8));
  inner(circle(x + 22, y + 14, 9, 7), fade('#f08a8a', 0.8));
  g.strokeStyle = PAL.ink;
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    if (hurt >= 3 || (hurt >= 2 && s < 0)) {
      g.moveTo(x + s * 22, y - 14);
      g.lineTo(x + s * 10, y - 8);
      g.lineTo(x + s * 22, y - 2);
    } else {
      g.moveTo(x + s * 9, y - 6);
      g.quadraticCurveTo(x + s * 16, y - 14, x + s * 24, y - 6);
    }
    g.stroke();
    inner(circle(x + s * 14, y - 32, 7, 4), PAL.ink);
  }
  inner(circle(x, y + 32, 15, 13), '#5b1626');
  inner(circle(x, y + 40, 9, 5), '#e2566a');
  if (hurt > 0) inner(circle(x - 16, y - 24, 9, 7), 'rgba(110,60,150,0.55)');
  if (hurt > 1) inner(circle(x + 20, y + 2, 10, 8), 'rgba(110,60,150,0.55)');
  if (hurt > 2) slab(x - 4, y - 58, 26, 9, 3, '#f0c9a0', '#c99a6c', '#ffe6c8', 1.4, 0.8);
}
function crack(g: C2D, w: number, h: number, seed: number): void {
  g.strokeStyle = 'rgba(40,20,30,0.75)';
  g.lineWidth = 2;
  g.lineJoin = 'miter';
  for (let j = 0; j < 3; j++) {
    g.beginPath();
    let x = w * 0.5;
    let y = -66;
    g.moveTo(x, y);
    for (let i = 0; i < 5; i++) {
      x = clamp(x + (hash(i, j + seed) - 0.5) * 34, 2, w - 2);
      y += (j === 0 ? -1 : j === 1 ? 1 : hash(i, 9) - 0.5) * (8 + hash(i, j) * 12);
      g.lineTo(x, clamp(y, -h + 8, -4));
    }
    g.stroke();
  }
}
/** 壁の奥に続く部屋。割った先がからっぽに見えないように */
const room = (w: number): Spr => spr('九部屋' + w, -10, -200, w + 10, 6, (g) => {
  roof(0, w, -162, 24);
  slab(6, -164, w - 12, 164, 2, '#8d6a72', '#6b4c5b', '#a5828a', 3, 1.4);
  if (pen.edge) return;
  g.fillStyle = 'rgba(255,214,140,0.35)';
  g.fillRect(16, -140, w - 40, 96);
  slab(20, -96, 30, 40, 2, '#7a5a5c', '#543b45', '#98757a', 1.4, 0.7);
  slab(w - 60, -60, 36, 8, 2, '#6a4a44', '#432d30', '#8f6a5c', 1, 0.6);
  lampion(w / 2, -140, 20, 26, { col: '#e8c890', dark: '#a87e58', light: '#f7e4b8', glow: 0.7 });
}, { edge: 3, edgeCol: '#b295a0' });
registerEntLook('rwall', (c, e, d, k, layer) => {
  const x = e.x + (e.shk > 0 ? sin(k.time * 90) * e.shk * 0.35 : 0);
  const y = e.y + e.h;
  if (layer === 'back' && (e.k === 'nagaya' || e.k === 'tenshu')) put(c, room(150), e.x + 14, y);
  if (layer !== 'mid') return;
  const full = d.hp ?? ({ shoji: 1, tawara: 2, ie: 3, fuin: 2, tobira: 4 } as Record<string, number>)[e.k] ?? 1;
  put(c, wallSpr(e.k, e.w, e.h, e.k === 'tobira' ? e.hp : e.hp < full ? e.hp : 9, d.c ?? 0), x, y);
  if (e.k === 'fuin') drawFace(c, d.c === 1 ? 1 : 0, x + e.w / 2, e.y + 44, 13, 'angry');
});

// ── 色の箱。中の具が透けて見える ──
const hako = (n: number): Spr => spr('九箱' + n, -40, -26, 40, 26, () => {
  const q = COL[n as 0 | 1];
  slab(-34, -18, 68, 36, 5, q.m, q.d, q.l, 4, 2);
  slab(-38, -23, 76, 9, 3, BR.m, BR.d, BR.l, 2, 1);
  slab(-38, 14, 76, 9, 3, BR.m, BR.d, BR.l, 2, 1);
  face(circle(0, 0, 14), PAL.paperL, PAL.paperD, '#fff', 2, 1);
}, E);
registerEntLook('rhako', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const x = e.x + 32 + (e.shk > 0 ? sin(k.time * 90) * e.shk * 0.4 : 0);
  const y = e.y + 16 + sin(k.time * 1.8) * 3;
  for (const s of [-26, 26]) for (const [w, col] of [[6, PAL.ink], [3, PAL.straw]] as const) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x + s, y - 20);
    c.lineTo(x + s * 0.6, y - 400);
    c.stroke();
  }
  glowAt(c, COL[e.c as 0 | 1].l, x, y, 52, 0.4 + sin(k.time * 4) * 0.15);
  putAt(c, hako(e.c), x, y, sin(k.time * 1.8) * 0.03);
  drawFace(c, e.c, x, y, 12, 'happy');
  text(c, '具', x + 40, y - 18, { size: 18, align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 4, font: 'head' });
});

// ── 飛び出す人 ──
const villager = (m: number): Spr => spr('九町人' + m, -18, -40, 18, 4, () => {
  const col = [['#5f86cf', '#2c4a8c', '#93b2ea'], ['#e6a0ac', '#b06a80', '#ffd0d8'], ['#7fae5c', '#4a7a3f', '#b7dc8c']][m % 3];
  slab(-10, -22, 20, 21, 7, col[0], col[1], col[2], 2, 1);
  face(circle(0, -27, 10), '#f6d3ae', '#d49f7a', '#ffeccf', 2, 1);
  inner(circle(-3.6, -27, 1.6, 2.4), PAL.ink);
  inner(circle(3.6, -27, 1.6, 2.4), PAL.ink);
  inner(circle(0, -21.5, 2.6, 3), '#a33a44');
  slab(-8, -38, 16, 7, 3, PAL.ink, PAL.nightX, PAL.inkL, 1, 0.6);
  if (m === 1) {
    // おふろの途中。桶で隠す
    slab(-13, -14, 26, 13, 3, PAL.woodL, PAL.wood, '#f3cd96', 1.6, 0.8);
    slab(-14, -10, 28, 3, 1, PAL.leaf, PAL.leafD, PAL.leafL, 0.8, 0.5);
  }
}, { edge: 3 });
registerEntLook('rgag', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const t = e.tm + k.v.a;
  const run = Math.max(0, t - 70);
  const x = e.x + 16 + e.dir * run * 2.4;
  const y = e.y + e.h - abs(sin(t * 0.22)) * (t < 70 ? 9 : 14);
  putAt(c, villager(e.m), x, y, sin(t * 0.5) * 0.1);
  const r = robo(k.s);
  const up = r && abs(cxOf(r) - x) < 84 ? 92 : 42; // ロボに重なるときは、頭の上に出す
  if (t > 4 && t < 84) bubble(c, x, y - up, e.s, { size: 16, k: clamp((t - 4) / 8, 0, 1), alpha: clamp((84 - t) / 10, 0, 1) });
});

// ── ひび床 ──
registerEntLook('rhibi', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const g = k.theme.ground;
  const i = Math.floor(e.x / T) % 4;
  const s = spr(`九ひび${i}`, -2, -4, T + 2, T + 2, (q) => {
    slab(0, 0, T, T, 2, mix(g.face, '#d9b48a', 0.35), g.shade, mix(g.face, '#ffe0b0', 0.5), 3, 1.6);
    if (pen.edge) return;
    q.strokeStyle = '#2a1420';
    q.lineWidth = 2.4;
    q.beginPath();
    let x = 4 + hash(i, 1) * 10;
    q.moveTo(x, 0);
    for (let n = 1; n < 5; n++) q.lineTo((x += (hash(n, i) - 0.3) * 13), n * 7.5);
    q.moveTo(16, 12);
    q.lineTo(27, 7 + i * 2);
    q.lineTo(32, 12);
    q.moveTo(12, 20);
    q.lineTo(2, 25);
    q.stroke();
  }, { edge: 2, edgeCol: PAL.paperD });
  put(c, s, e.x + (e.br ? sin(k.time * 80) * 2 : 0), e.y + (e.br ? 2 : 0));
});

// ── 鐘 ──
const bell = (): Spr => spr('九鐘', -26, -8, 26, 56, () => {
  face(rr(-4, -6, 8, 10, 3), BR.d, BR.x, BR.m, 1, 0.6);
  const p = new Path2D();
  p.moveTo(-13, 6);
  p.quadraticCurveTo(-13, -1, 0, -1);
  p.quadraticCurveTo(13, -1, 13, 6);
  p.quadraticCurveTo(14, 30, 20, 44);
  p.lineTo(-20, 44);
  p.quadraticCurveTo(-14, 30, -13, 6);
  face(p, '#6f9a86', '#3b5f58', '#a9d0b4', 4, 2);
  slab(-21, 40, 42, 8, 3, '#5a8576', '#2f4f4b', '#94bfa6', 1.6, 0.8);
  for (const y of [10, 27]) slab(-15 - y * 0.08, y, 30 + y * 0.16, 3, 1.5, BR.m, BR.d, BR.l, 0.8, 0.5);
  // 朱と青緑が入れ替わる印
  inner(circle(-5, 20, 5), PAL.michi);
  inner(circle(5, 20, 5), PAL.zure);
}, E);
registerEntLook('rkane', (c, e, _d, k, layer) => {
  const x = e.x + 16;
  if (layer === 'back') {
    const f = floorAt(k.lv, x, e.y);
    const h = f - e.y;
    const s = spr(`九鐘台${h}`, -44, -h - 30, 44, 4, () => {
      slab(-32, -h - 14, 7, h + 14, 2, PAL.wood, PAL.woodD, PAL.woodL, 2, 1);
      slab(25, -h - 14, 7, h + 14, 2, PAL.wood, PAL.woodD, PAL.woodL, 2, 1);
      plank(-40, -h - 20, 80, 9, {});
    }, { edge: 3, tone: 'rgba(120,80,110,0.25)' });
    put(c, s, x, f);
    return;
  }
  if (layer !== 'mid') return;
  const a = e.sw > 0 ? sin((90 - e.sw + k.v.a) * 0.3) * 0.5 * (e.sw / 90) : sin(k.time * 1.6) * 0.03;
  if (!e.on) glowAt(c, PAL.goldL, x, e.y + 24, 46 + sin(k.time * 4) * 5, 0.5);
  putAt(c, bell(), x, e.y - 6, a);
  if (e.sw > 60) for (let i = 0; i < 3; i++) {
    c.strokeStyle = fade(PAL.goldL, (e.sw - 60) / 40);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, e.y + 24, (90 - e.sw) * 2.4 + i * 16, 0, TAU);
    c.stroke();
  }
});

// ── 矢 ──
registerEntLook('rya', (c, e, d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + 16;
  const y = e.y + 16;
  const hot = e.tm >= (d.every ?? 150) - 34;
  if (d.post) {
    const f = floorAt(k.lv, x, y);
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 8;
    c.lineCap = 'round';
    for (const col of [PAL.paperL, PAL.woodD]) {
      c.strokeStyle = col;
      c.lineWidth = col === PAL.woodD ? 5 : 8.5;
      c.beginPath();
      c.moveTo(x, y + 6);
      c.lineTo(x - 13, f);
      c.moveTo(x, y + 6);
      c.lineTo(x + 13, f);
      c.stroke();
    }
  }
  // 大きな弩。弓と、つがえた赤い矢で「撃ってくる」と分かるように
  const s = spr('九弩' + (hot ? 1 : 0), -52, -40, 34, 40, () => {
    wire([-10, -34, -24, -18, -26, 0, -24, 18, -10, 34], ON.m, 8, true);
    wire([-10, -34, hot ? 14 : 4, 0, -10, 34], PAL.paperL, 2);
    slab(-14, -11, 40, 22, 4, ON.b, ON.d, ON.l, 2.6, 1.3);
    slab(16, -15, 10, 30, 3, FE.m, FE.d, FE.l, 1.8, 0.9);
    flat(poly(-34, -2.4, 4, -2.4, 4, 2.4, -34, 2.4), PAL.woodL);
    face(poly(-32, -9, -50, 0, -32, 9, -36, 0), ON.r, ON.m, ON.p, 1.6, 0.8);
  }, { edge: 3, edgeCol: ON_EDGE });
  putAt(c, s, x + (hot ? sin(k.time * 60) * 1.5 : 0), y, 0, -e.dir, 1);
  evilEye(c, x - e.dir * 6, y, 9, [e.dir * 0.8, 0], 1, hot ? 1 : 0, 0.3);
  if (hot) {
    glowAt(c, ON.p, x + e.dir * 40, y, 38, 0.8);
    twinkle(c, x + e.dir * 46, y, 13 + sin(k.time * 50) * 4, PAL.white);
  }
});
const arrow = (): Spr => spr('九矢', -26, -10, 22, 10, () => {
  flat(poly(-16, -1.6, 10, -1.6, 10, 1.6, -16, 1.6), PAL.woodL);
  face(poly(-22, -7, -10, -7, -5, 0, -10, 7, -22, 7, -17, 0), ON.r, ON.m, ON.p, 1.6, 0.8);
  face(poly(6, -7, 20, 0, 6, 7, 9, 0), ON.b, ON.x, ON.l, 1.4, 0.8);
}, { edge: 2.6, edgeCol: ON_EDGE });
registerEntLook('rarrow', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const [x, y] = lerpEnt(k, e);
  if (e.st === 0) {
    c.fillStyle = fade(ON.p, 0.4);
    c.fillRect(x + (e.vx < 0 ? 20 : -44), y + 2, 54, 1.6);
    c.fillRect(x + (e.vx < 0 ? 26 : -34), y + 6, 36, 1.2);
  }
  putAt(c, arrow(), x + 15, y + 4, e.st ? sin(e.tm * 1.4) * 0.2 * Math.exp(-e.tm / 8) : 0, e.vx < 0 ? -1 : 1, 1);
});

// ── つかめる物 ──
const mono = (kind: string, w: number): Spr => spr('九物' + kind, -w * 0.75, -w * 0.8, w * 0.75, w * 0.7, (g) => {
  const r = w / 2;
  if (kind === 'iwa' || kind === 'ishi') {
    face(poly(-r, 4, -r * 0.8, -r * 0.6, -r * 0.2, -r, r * 0.5, -r * 0.86, r, -r * 0.2, r * 0.86, r * 0.6, r * 0.2, r, -r * 0.6, r * 0.86), PAL.stone, PAL.stoneD, PAL.stoneL, 5, 2.4);
    if (!pen.edge) {
      inner(circle(-r * 0.3, -r * 0.1, 3, 4), PAL.ink);
      inner(circle(r * 0.35, -r * 0.1, 3, 4), PAL.ink);
      wire([-6, r * 0.36, 0, r * 0.26, 7, r * 0.36], PAL.ink, 2.4);
    }
  } else if (kind === 'ie' || kind === 'yatai') {
    slab(-r * 0.8, -r * 0.2, w * 0.8, r * 1.15, 2, '#f7ecd2', '#cdb48a', '#fffaf0', 3, 1.4);
    if (kind === 'ie') roof(-r * 0.95, r * 0.95, -r * 0.16, r * 0.6);
    else for (let i = 0; i < 5; i++) slab(-r * 0.95 + i * r * 0.38, -r * 0.7, r * 0.38, r * 0.6, 3, i % 2 ? PAL.paper : PAL.red, i % 2 ? PAL.paperD : PAL.redD, i % 2 ? PAL.paperL : PAL.redL, 2, 1);
    if (!pen.edge) {
      if (kind === 'yatai') text(g, '寿司', 0, r * 0.3, { size: 18, align: 'center', base: 'middle', color: PAL.ink, font: 'head' });
      else {
        slab(-8, 4, 16, r - 8, 1, '#5a3a34', '#3a2426', '#7c5548', 1.4, 0.7);
        for (const x of [-r * 0.6, r * 0.34]) inner(rr(x, 4, 9, 9, 1), PAL.lantern);
      }
    }
  } else if (kind === 'taru') {
    slab(-r * 0.8, -r, w * 0.8, w, 9, '#7c3b2c', '#48202a', '#ad5c3c', 4, 2);
    for (const y of [-r * 0.66, r * 0.42]) slab(-r * 0.86, y, w * 0.86, 7, 3, FE.m, FE.d, FE.l, 1.6, 0.8);
    if (!pen.edge) {
      inner(circle(0, 0, 13), PAL.paper);
      text(g, '火', 0, 0.5, { size: 18, align: 'center', base: 'middle', color: PAL.red, font: 'head' });
    }
    slab(-3, -r - 8, 6, 10, 2, PAL.straw, PAL.strawD, PAL.strawL, 1, 0.6);
  } else if (kind === 'oke') {
    face(poly(-r, -r * 0.8, r, -r * 0.8, r * 0.76, r * 0.9, -r * 0.76, r * 0.9), PAL.woodL, PAL.wood, '#f3cd96', 3.4, 1.6);
    for (const y of [-r * 0.45, r * 0.4]) slab(-r * 0.95, y, w * 0.95, 5, 2, PAL.leaf, PAL.leafD, PAL.leafL, 1.2, 0.7);
  } else if (kind === 'tou') {
    for (let i = 0; i < 4; i++) {
      const y = r * 0.95 - i * r * 0.46;
      const q = r * (0.74 - i * 0.12);
      slab(-q * 0.7, y - r * 0.32, q * 1.4, r * 0.32, 1, '#c8503c', '#8c2c30', '#ee8060', 2, 1);
      roof(-q, q, y - r * 0.28, r * 0.18);
    }
    slab(-2, -r * 1.3, 4, r * 0.4, 1, BR.m, BR.d, BR.l, 1, 0.6);
  } else if (kind === 'hanabi') {
    // 赤紫=触ると危ない
    face(circle(0, 0, r), ON.r, ON.m, ON.p, 5, 2.4);
    if (!pen.edge) {
      inner(rr(-r * 0.7, -4, r * 1.4, 8, 4), ON.w);
      inner(rr(-4, -r * 0.7, 8, r * 1.4, 4), ON.w);
    }
    slab(-3, -r - 9, 6, 12, 2, PAL.straw, PAL.strawD, PAL.strawL, 1, 0.6);
  } else if (kind === 'neko') nekoFace(r);
  else {
    const p = bell();
    void p;
    face(circle(0, 0, r * 0.9), '#6f9a86', '#3b5f58', '#a9d0b4', 4, 2);
    inner(circle(-6, 0, 8), PAL.michi);
    inner(circle(6, 0, 8), PAL.zure);
  }
}, { edge: kind === 'hanabi' ? 3.4 : 4, edgeCol: kind === 'hanabi' ? ON_EDGE : undefined, shadow: 0.26, text: kind === 'yatai' || kind === 'taru' });
/** まねき猫の丸い顔。r=半径 */
export function nekoFace(r: number): void {
  for (const s of [-1, 1]) face(poly(s * r * 0.92, -r * 0.35, s * r * 0.78, -r * 1.14, s * r * 0.2, -r * 0.86), PAPER.m, PAPER.d, PAPER.l, r * 0.08, r * 0.04);
  face(circle(0, 0, r), PAPER.m, PAPER.d, PAPER.l, r * 0.12, r * 0.05);
  if (pen.edge) return;
  for (const s of [-1, 1]) {
    inner(poly(s * r * 0.78, -r * 0.5, s * r * 0.72, -r * 0.92, s * r * 0.36, -r * 0.8), '#f08a8a');
    inner(circle(s * r * 0.36, -r * 0.18, r * 0.17, r * 0.2), PAL.ink);
    inner(circle(s * r * 0.33, -r * 0.24, r * 0.06), PAL.white);
    inner(circle(s * r * 0.6, r * 0.16, r * 0.14, r * 0.1), fade('#f08a8a', 0.7));
    for (const y of [0.08, 0.24]) wire([s * r * 0.62, r * y, s * r * 1.02, r * (y * 1.4 - 0.06)], PAL.inkL, r * 0.03);
  }
  inner(circle(0, r * 0.08, r * 0.09, r * 0.06), '#d9304f');
  wire([-r * 0.16, r * 0.24, 0, r * 0.16, r * 0.16, r * 0.24], PAL.ink, r * 0.05);
}
registerEntLook('rmono', (c, e, _d, k, layer) => {
  const [x, y] = e.st === 2 ? [e.x, e.y] : lerpEnt(k, e);
  if (e.st === 1 && layer === 'mid') {
    // 落ちる所の影。つかめる間は金色に光って「いま!」
    const p = clamp(e.tm / e.dur, 0, 1);
    const left = e.dur - e.tm;
    const gy = e.ty + e.h / 2;
    const now = left <= 30;
    const red = e.k === 'hanabi';
    const w = e.w * (0.5 + p * 0.55);
    c.fillStyle = `rgba(30,12,36,${0.25 + p * 0.35})`;
    c.beginPath();
    c.ellipse(e.tx, gy - 2, w, 7, 0, 0, TAU);
    c.fill();
    c.strokeStyle = red ? ON.r : now ? PAL.goldL : fade(PAL.paperL, 0.8);
    c.lineWidth = now ? 5 : 3;
    c.beginPath();
    c.ellipse(e.tx, gy - 2, lerp(120, T * 1.6, p), lerp(20, 9, p), 0, 0, TAU);
    c.stroke();
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(e.tx + s * T * 1.6, gy - 2);
      c.lineTo(e.tx + s * T * 1.6, gy - 16);
      c.stroke();
    }
    return;
  }
  if (layer !== 'front') return;
  if (e.fuse > 0 || (e.k === 'taru' && e.mv === 2)) {
    const q = e.mv === 2 ? 1 - e.tm / 180 : e.fuse / 1500;
    glowAt(c, PAL.lantern, x + e.w / 2, y - 8, 20, 0.8);
    twinkle(c, x + e.w / 2 + sin(k.time * 30) * 2, y - 10, 10 + sin(k.time * 44) * 4, PAL.goldL);
    // 導火線の残り
    c.fillStyle = fade(PAL.ink, 0.6);
    c.fill(rr(x + e.w / 2 - 30, y - 34, 60, 8, 4));
    c.fillStyle = q < 0.3 ? ON.r : PAL.gold;
    c.fill(rr(x + e.w / 2 - 28, y - 32, 56 * clamp(q, 0, 1), 4, 2));
  }
  const j = e.k === 'taru' && e.st === 2 ? (e.yure / 100) * 5 : 0;
  putAt(c, mono(e.k, e.w), x + e.w / 2 + sin(k.time * 50) * j, y + e.h / 2 + cos(k.time * 43) * j, e.k === 'iwa' || e.k === 'oke' || e.k === 'neko' ? e.rot : e.st === 2 ? sin(k.time * 40) * j * 0.02 : clamp(e.rot, -0.4, 0.4));
  if (e.k === 'taru' && e.st === 2) {
    // ゆれ。満タンで爆発
    const q = clamp(e.yure / 100, 0, 1);
    const bx = x + e.w / 2 + (q > 0.6 ? sin(k.time * 60) * 2 : 0);
    const by = y - 58;
    c.fillStyle = PAL.ink;
    c.fill(rr(bx - 46, by - 9, 92, 18, 9));
    c.fillStyle = '#5a4658';
    c.fill(rr(bx - 42, by - 5, 84, 10, 5));
    c.fillStyle = q > 0.6 ? ON.r : q > 0.3 ? PAL.gold : PAL.leafL;
    if (q > 0.03) c.fill(rr(bx - 42, by - 5, Math.max(10, 84 * q), 10, 5));
    text(c, q > 0.6 ? 'ゆれすぎ!' : 'ゆれ', bx, by - 20, { size: q > 0.6 ? 20 : 15, align: 'center', base: 'middle', color: q > 0.6 ? ON.r : PAL.paperL, stroke: q > 0.6 ? PAL.paperL : PAL.ink, strokeW: 4, font: 'head' });
  }
});

// ── やぐら ──
registerEntLook('ryagura', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const w = e.w;
  const h = e.h;
  const s = spr(`九櫓${w}x${h}h${e.hp}`, -30, -h - 60, w + 30, 6, (g) => {
    for (const x of [4, w - 18]) slab(x, -h + 24, 14, h - 24, 2, PAL.wood, PAL.woodD, PAL.woodL, 3, 1.4);
    for (const [a, b] of [[-h + 50, -h * 0.5], [-h * 0.5, -10]]) {
      flat(poly(10, a, 20, a, w - 10, b, w - 20, b), PAL.woodD);
      flat(poly(w - 20, a, w - 10, a, 20, b, 10, b), PAL.wood);
    }
    for (const y of [-h * 0.5 - 8, -14]) plank(0, y, w, 14, {});
    plank(-12, -h + 14, w + 24, 16, {});
    slab(2, -h - 6, w - 4, 24, 2, ON.b, ON.d, ON.l, 3, 1.4);
    if (!pen.edge) text(g, '投石', w / 2, -h + 6, { size: 23, align: 'center', base: 'middle', color: ON.w, font: 'head' });
    if (e.hp < 3 && !pen.edge) crack(g, w, h, e.hp * 3);
  }, { ...E, text: true });
  const x = e.x + (e.shk > 0 ? sin(k.time * 70) * e.shk * 0.5 : 0);
  putAt(c, s, x, e.y + h, e.hp === 1 ? 0.03 : e.hp === 2 ? -0.015 : 0);
  // 上の投げ手。3つの的(体力)も
  const up = e.m > 0 ? -1 : e.tm > 150 ? 1 : 0;
  putAt(c, zako(0), x + w / 2 + 16, e.y - 6, e.m > 0 ? -0.4 : sin(k.time * 4) * 0.05, -1.1, 1.1);
  if (!e.m) putAt(c, mono('iwa', 48), x + w / 2 - 6, e.y - 46 - up * 6, 0, 0.8);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i < e.hp ? ON.r : fade(PAL.paperL, 0.5);
    c.beginPath();
    c.arc(x + w / 2 - 20 + i * 20, e.y + 44, 6.5, 0, TAU);
    c.fill();
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 2;
    c.stroke();
  }
});
/** からくり足軽。0=ふつう 1=弓 */
export const zako = (m: number): Spr => spr('九足軽' + m, -26, -46, 24, 4, () => {
  // 背中のぜんまい
  slab(-20, -24, 10, 3, 1, BR.m, BR.d, BR.l, 0.8, 0.5);
  face(circle(-20, -28, 4), BR.m, BR.d, BR.l, 1, 0.5);
  face(circle(-20, -17, 4), BR.m, BR.d, BR.l, 1, 0.5);
  slab(-9, -6, 7, 6, 2, ON.d, ON.x, ON.b, 1, 0.5);
  slab(2, -6, 7, 6, 2, ON.d, ON.x, ON.b, 1, 0.5);
  slab(-12, -26, 24, 21, 6, ON.b, ON.d, ON.l, 2.4, 1.2);
  if (!pen.edge) inner(rr(-8, -18, 16, 3, 1), m ? PAL.gold : ON.r);
  // 陣笠
  face(poly(-19, -26, 0, -41, 19, -26, 12, -23, -12, -23), ON.m, ON.d, ON.r, 2.4, 1.2);
  if (m) {
    wire([14, -30, 20, -18, 14, -6], PAL.woodL, 3, true);
    wire([14, -30, 14, -6], PAL.paperL, 1);
  }
}, { edge: 3, edgeCol: ON_EDGE });

// ── 追っ手 ──
const ooya = (arm: number): Spr => spr('九大家' + arm, -180, -230, 40, 6, () => {
  const x = -74;
  for (const q of [-34, 34]) slab(x + q - 18, -34, 36, 34, 6, ON.d, ON.x, ON.b, 3, 1.4);
  // 胴: 帳面と前掛け
  face(rr(x - 58, -142, 116, 116, 26), ON.b, ON.d, ON.l, 7, 3);
  slab(x - 34, -104, 68, 72, 4, '#efe2c4', '#bfa67a', '#fffaf0', 3, 1.4);
  if (!pen.edge) {
    vtext(pen.c, '家賃', x + 14, -98, { size: 26, color: ON.m, font: 'head' });
    vtext(pen.c, '弁償', x - 16, -98, { size: 26, color: ON.x, font: 'head' });
  }
  // 頭: 湯気の出た赤い顔
  face(rr(x - 42, -206, 84, 72, 26), '#d9604a', '#98303a', '#ff9a78', 6, 2.6);
  slab(x - 12, -222, 24, 20, 8, PAL.ink, PAL.nightX, PAL.inkL, 2, 1);
  if (!pen.edge) {
    inner(poly(x - 34, -184, x - 6, -174, x - 6, -167, x - 34, -176), PAL.ink);
    inner(poly(x + 38, -186, x + 10, -174, x + 10, -167, x + 38, -178), PAL.ink);
    inner(circle(x - 18, -165, 7, 6), PAL.white);
    inner(circle(x + 22, -165, 7, 6), PAL.white);
    inner(circle(x - 15, -165, 3), PAL.ink);
    inner(circle(x + 25, -165, 3), PAL.ink);
    inner(rr(x - 18, -152, 44, 13, 6), '#5b1020');
    for (let i = 0; i < 4; i++) inner(rr(x - 15 + i * 10, -152, 8, 5, 1), PAL.paperL);
  }
  // 腕。算盤を振り回す
  const ay = arm ? -150 : -96;
  slab(x + 40, Math.min(ay, -110), 26, 50, 10, ON.b, ON.d, ON.l, 3, 1.4);
  slab(x + 44, ay - 40, 34, 66, 4, PAL.woodL, PAL.wood, '#f3cd96', 2.4, 1.2);
  if (!pen.edge) for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) inner(circle(x + 52 + i * 9, ay - 32 + j * 12, 4, 3), ON.m);
}, { edge: 5, edgeCol: ON_EDGE, shadow: 0.3, text: true });
const maneki = (): Spr => spr('九猫', -112, -112, 112, 112, () => {
  nekoFace(92);
  if (pen.edge) return;
  slab(-52, 54, 104, 14, 6, PAL.red, PAL.redD, PAL.redL, 2, 1);
  face(circle(0, 70, 13), PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
}, { edge: 6, edgeCol: ON_EDGE, shadow: 0.3 });
registerEntLook('roi', (c, e, _d, k, layer) => {
  if (layer !== 'front' || e.st === 0) return;
  const [x, y] = lerpEnt(k, e);
  const t = k.time;
  if (e.k === 'neko') {
    const r = 96;
    const cx = x - r + 8;
    const cy = y - r + 2 - (e.st === 1 ? abs(sin(e.x * 0.03)) * 7 : 0);
    const a = (e.x - e.bx) / r;
    c.fillStyle = 'rgba(30,12,36,0.3)';
    c.beginPath();
    c.ellipse(cx, y - 2, 84, 9, 0, 0, TAU);
    if (e.st === 1) c.fill();
    putAt(c, maneki(), cx, cy, a);
    // 小判を散らしながら
    for (let i = 0; i < 5; i++) {
      const q = (t * 1.3 + i / 5) % 1;
      putAt(c, koban(), cx - 60 - q * 90, y - 20 - sin(q * Math.PI) * (50 + i * 14), q * 9 + i, 0.9);
    }
    if (e.st === 2) bubble(c, cx + 40, cy - 104, 'ニャー!?', { size: 24 });
    return;
  }
  const w = Math.floor(e.tm / 13) % 2;
  const calm = e.st === 3;
  const bob = calm ? abs(sin(t * 3)) * -4 : abs(sin(e.tm * 0.12)) * -12;
  putAt(c, ooya(calm ? 0 : w), x + 8, y + bob, calm ? 0.05 : sin(e.tm * 0.12) * 0.05);
  // 頭から湯気
  for (let i = 0; i < 3; i++) {
    const q = (t * 1.6 + i / 3) % 1;
    c.fillStyle = fade(PAL.paperL, 0.6 * (1 - q));
    c.beginPath();
    c.arc(x - 66 + i * 14 - 14 - q * 20, y - 226 + bob - q * 34, 6 + q * 12, 0, TAU);
    c.fill();
  }
  const say = calm ? 'ゼェ……ゼェ……' : ['弁償しろ!', '家賃もだ!', '待てぇ!'][Math.floor(e.tm / 140) % 3];
  if (calm || e.tm % 140 < 80) bubble(c, x - 40, y - 214 + bob, say, { size: 20 });
});
export const koban = (): Spr => spr('九小判', -8, -12, 8, 12, () => {
  face(circle(0, 0, 6, 9.6), PAL.gold, PAL.goldD, PAL.goldL, 1.6, 0.9);
  if (!pen.edge) for (const y of [-3.6, 0, 3.6]) wire([-3, y, 3, y], PAL.goldD, 1);
}, { edge: 2 });

// ── 一歩モードの石 ──
const ishi = (kind: string): Spr => spr('九石' + kind, -6, -14, T + 6, 26, (g) => {
  if (kind === 'mud') {
    // どろどろのぬかるみ。盛り上がって、つやがある
    const p = new Path2D();
    p.moveTo(-5, 2);
    p.bezierCurveTo(-4, -6, 3, -9, 8, -8);
    p.bezierCurveTo(12, -14, 20, -13, 23, -8);
    p.bezierCurveTo(30, -9, 36, -4, 37, 2);
    p.bezierCurveTo(33, 12, 27, 6, 23, 13);
    p.bezierCurveTo(19, 18, 16, 8, 11, 10);
    p.bezierCurveTo(6, 14, -1, 10, -5, 2);
    face(p, '#8b5a35', '#5a3524', '#c48d58', 3, 1.6);
    inner(circle(9, -4, 4.4, 1.8), '#e2b27c');
    inner(circle(23, -5, 3, 1.4), '#e2b27c');
    return;
  }
  if (kind === 'plate') {
    slab(0, -9, T, 10, 2, PAL.gold, PAL.goldD, PAL.goldL, 2.4, 1.2);
    if (!pen.edge) for (let x = 2; x < T; x += 12) inner(poly(x, -8, x + 6, -8, x + 1, 0, x - 5, 0), fade(PAL.ink, 0.6));
    wire([8, 1, 24, 8, 8, 14, 24, 21], FE.l, 3, true);
    return;
  }
  const c = COL[kind === 'b' ? 1 : 0];
  slab(1, -3, T - 2, 24, 7, c.m, c.d, c.l, 4, 2);
  if (pen.edge) return;
  // 下駄の歯あとの印
  g.fillStyle = PAL.paperL;
  g.fill(rr(7, 4, 18, 4, 2));
  g.fill(rr(9, 10, 4, 7, 1));
  g.fill(rr(19, 10, 4, 7, 1));
}, { edge: 3 });
registerEntLook('fumi', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const top = isSolidCode(tileAt(k.lv, e.c, e.r + 1)) && !isSolidCode(tileAt(k.lv, e.c, e.r)) && e.k === 'mud' ? T : 0;
  if (e.k === 'r' || e.k === 'b') glowAt(c, COL[e.k === 'b' ? 1 : 0].l, e.x + 16, e.y + 4, 30, 0.35);
  if (e.k === 'plate') glowAt(c, PAL.goldL, e.x + 16, e.y, 34, 0.4 + sin(k.time * 6) * 0.2);
  put(c, ishi(e.k), e.x, e.y + top);
  if (e.k === 'mud') {
    // ぷくっとふくらんで、はじける泡
    const p = (k.time * 0.7 + e.c * 0.37) % 1;
    c.fillStyle = p > 0.9 ? 'rgba(226,178,124,0.4)' : '#a87146';
    c.strokeStyle = '#5a3524';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(e.x + 17, e.y + top - 8, p > 0.9 ? 8 : 1.5 + p * 5.5, 0, TAU);
    c.fill();
    if (p <= 0.9) c.stroke();
  }
});

// ── 鞠 ──
const mari = (): Spr => spr('九鞠', -46, -46, 46, 46, (g) => {
  face(circle(0, 0, 40), PAL.red, PAL.redD, PAL.redL, 6, 3);
  if (pen.edge) return;
  g.save();
  g.clip(circle(0, 0, 39));
  for (let i = 0; i < 6; i++) {
    g.rotate(TAU / 6);
    inner(circle(0, -34, 15, 22), i % 2 ? PAL.paper : PAL.gold);
    inner(circle(0, -34, 8, 13), i % 2 ? PAL.zure : PAL.michiD);
  }
  inner(circle(0, 0, 11), PAL.paperL);
  inner(circle(0, 0, 5), PAL.michi);
  g.restore();
}, E);
// 次の鞠が、扉のお面の口からふくらんで出てくる
registerEntLook('rmariba', (c, e, d, k, layer) => {
  if (layer !== 'front' || k.s.sec !== e.sec) return;
  const door = k.s.e.find((q) => q.t === 'rwall' && q.k === 'tobira' && q.sec === e.sec && !q.gone);
  if (!door) return;
  // 扉の残り。あと何回当てるか
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(door.x + door.w / 2 - 34 + i * 20, door.y - 34, 7.5, 0, TAU);
    c.fillStyle = i < door.hp ? PAL.red : fade(PAL.paperL, 0.5);
    c.fill();
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 2.4;
    c.stroke();
  }
  const left = (d.every ?? 90) - e.tm;
  if (left > 46 || e.tm < 2) return;
  const p = smooth(clamp(1 - left / 46, 0, 1));
  const jig = sin(k.time * 60) * 2 * p;
  putAt(c, mari(), lerp(door.x + door.w / 2 - 6, e.x + 16, p) + jig, lerp(door.y + door.h / 2 + 26, e.y + T - 40, p), 0, 0.3 + p * 0.7);
});
registerEntLook('rmari', (c, e, _d, k, layer) => {
  if (layer !== 'front') return;
  const [x, y] = lerpEnt(k, e);
  c.fillStyle = 'rgba(30,12,36,0.25)';
  c.beginPath();
  c.ellipse(x + 40, floorAt(k.lv, x + 40, y + 40) - 2, 34, 6, 0, 0, TAU);
  c.fill();
  putAt(c, mari(), x + 40, y + 40, e.rot);
});

// ── トロッコの壁 ──
registerEntLook('cwall', (c, e, _d, k, layer) => {
  if (layer !== 'mid') return;
  const x = e.x + (e.shk > 0 ? sin(k.time * 90) * 4 : 0);
  const y = e.y + e.h;
  if (e.at === 'gate') {
    const s = spr(`九大門${e.hp}`, -30, -230, 70, 6, (g) => {
      roof(-22, 62, -190, 28);
      slab(-4, -194, 48, 194, 3, '#a8402f', '#6c2030', '#dc7050', 5, 2.4);
      for (const q of [-150, -96, -40]) slab(-8, q, 56, 12, 3, BR.m, BR.d, BR.l, 2, 1);
      if (!pen.edge) {
        for (const q of [-172, -120, -66, -16]) for (const p of [6, 20, 34]) stud(p, q, 4);
        if (e.hp < 6) crack(g, 40, 190, e.hp);
      }
    }, E);
    put(c, s, x, y);
    return;
  }
  const r = robo(k.s);
  // 上と下、それぞれ割る人の色
  for (const up of [1, 0]) {
    if (up ? e.u : e.l) continue;
    const w = r ? (up ? 1 - r.leg : r.leg) : up;
    const s = spr(`九板${w}`, -6, -66, 38, 6, () => {
      slab(-2, -60, 36, 58, 3, PAL.wood, PAL.woodD, PAL.woodL, 3, 1.4);
      slab(2, -40, 28, 20, 3, COL[w].m, COL[w].d, COL[w].l, 2, 1);
    }, E);
    put(c, s, x, y - (up ? 68 : 4));
    drawFace(c, w as 0 | 1, x + 16, y - (up ? 98 : 34), 9, 'angry');
  }
});

// ── 桶 ──
registerEntLook('roke', (c, e, _d, k, layer) => {
  if (layer !== 'front' || !e.st) return;
  const r = robo(k.s);
  if (!r) return;
  const x = holdX(r, e.i);
  if (e.st === 1) {
    c.fillStyle = fade(ON.r, 0.22 + sin(k.time * 24) * 0.12);
    c.fillRect(x - 20, r.y - 420, 40, 480);
    text(c, '!', x, r.y - 96, { size: 44, align: 'center', base: 'middle', color: ON.r, stroke: PAL.paperL, font: 'head' });
  } else putAt(c, mono('oke', 44), e.x + 16, e.y + 16, e.tm * 0.2);
});

/** 部品の絵で使う共通の小道具 */
export { mono as monoSpr, crack, roof };
void rope;
void outBack;
