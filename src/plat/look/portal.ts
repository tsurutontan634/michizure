// 8章 縁の力の絵。穴・弾・狙いの線・2つの穴をつなぐ糸・袖・弾丸の尾・障子の桟・墨のしみ・教えるキー
// 穴は「指で破った紙」。縁の色 = 持ち主(ミチ=朱、ヅレ=青緑)。中の渦 = 出口の側の人の色。片方しか無い間は「へのへのもへじ」
import { PAL, fade, hash, mix } from '../../art/ink.ts';
import { TAU, abs, clamp, cos, glowAt, lerp, outBack, sin } from '../../art/props/kit.ts';
import { keycap, text } from '../../art/ui.ts';
import { CLICK, keyC, keyOf } from '../../game/labels.ts';
import { T } from '../consts.ts';
import { TL, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { PO, aimHit, autoAim, flat, muzzle, portalOf, whiteOf } from '../rules/portal.ts';
import type { Face, Hole } from '../rules/portal.ts';
import type { Ent } from '../state.ts';
import './portal-ents.ts';
import './portal-boss.ts';
import './portal-fx.ts';
import { KAMI, WAKU, posOf, viewBox } from './portal-ents.ts';
import type { C2D } from './portal-ents.ts';

const COL = [PAL.michi, PAL.zure] as const;
const COL_L = [PAL.michiL, PAL.zureL] as const;
const COL_D = [PAL.michiD, PAL.zureD] as const;
const ROT: Record<Face, number> = { f: 0, c: Math.PI, l: -Math.PI / 2, r: Math.PI / 2 };

/** 穴の口の中心。動く部品に開いた穴は、部品の絵と一緒に動かす */
function mouthAt(h: Hole, k: LookCtx): [number, number] {
  let x = flat(h.k) ? h.c : h.p;
  let y = flat(h.k) ? h.p : h.c;
  if (h.ent >= 0) {
    const e = k.s.e.find((q) => q.id === h.ent);
    if (e) {
      const [ex, ey] = posOf(e, k);
      x += ex - e.x;
      y += ey - e.y;
    }
  }
  return [x, y];
}

// 紙のめくれ。口の左右と奥の縁に並ぶ、とがった紙
const FLAP = [-31, -23, -13, -4, 6, 15, 24, 31];
function drawHole(c: C2D, h: Hole, i: 0 | 1, other: Hole | null, k: LookCtx, beat: number): void {
  const [x, y] = mouthAt(h, k);
  const s = h.t < 9 ? Math.max(0.05, outBack(h.t / 9, 2.6)) : 1 + beat * 0.03;
  c.save();
  c.translate(x, y);
  c.rotate(ROT[h.k]);
  c.scale(s, 1);
  // 穴の中。紙の向こう側がのぞく
  c.beginPath();
  c.moveTo(-30, 0.5);
  c.lineTo(-27, 9);
  c.lineTo(-20, 15);
  c.lineTo(-9, 20);
  c.lineTo(3, 18);
  c.lineTo(14, 21);
  c.lineTo(24, 13);
  c.lineTo(30, 0.5);
  c.closePath();
  c.fillStyle = other ? COL_D[1 - i] : '#1d181d';
  c.fill();
  c.lineWidth = 3.4;
  c.strokeStyle = COL[i];
  c.stroke();
  c.save();
  c.clip();
  if (other) {
    // 出口の側の色の渦
    c.lineCap = 'round';
    for (let r = 0; r < 3; r++) {
      const q = ((k.time * 0.9 + r / 3) % 1 + 1) % 1;
      c.globalAlpha = sin(q * Math.PI);
      c.strokeStyle = r === 1 ? KAMI : COL_L[1 - i];
      c.lineWidth = 2.6 - q * 1.4;
      c.beginPath();
      const a0 = k.time * 5 + r * 2.1;
      for (let n = 0; n <= 10; n++) {
        const a = a0 + n * 0.36;
        const rr0 = (1 - q) * 30 * (1 - n * 0.045);
        const px = cos(a) * rr0;
        const py = 7 + sin(a) * rr0 * 0.42;
        if (n) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
    }
    c.globalAlpha = 0.5 + beat * 0.5;
    c.fillStyle = COL_L[1 - i];
    c.beginPath();
    c.ellipse(0, 7, 5 + beat * 3, 2.6 + beat, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }
  c.restore();
  if (!other) {
    // まだどこにもつながっていない。墨の落書きの顔。文字の向きは画面に合わせる
    c.save();
    c.translate(0, 9);
    if (h.k === 'c') c.rotate(Math.PI);
    else if (h.k !== 'f') c.rotate(-ROT[h.k]);
    const n = h.k === 'l' || h.k === 'r' ? 0.72 : 1;
    c.scale(n, n);
    const o = { size: 10, align: 'center', base: 'middle', color: KAMI, weight: 800 } as const;
    text(c, 'へ', -8, -2, o);
    text(c, 'へ', 8, -2, o);
    text(c, 'の', -8, 4.5, { ...o, size: 8 });
    text(c, 'の', 8, 4.5, { ...o, size: 8 });
    text(c, 'も', 0, 4, { ...o, size: 8 });
    text(c, 'へ', 0, 10, { ...o, size: 8 });
    c.restore();
  }
  // 手前にめくれた紙。縁は持ち主の色
  for (let n = 0; n < FLAP.length - 1; n++) {
    const a = FLAP[n];
    const b = FLAP[n + 1];
    const edge = n === 0 || n === FLAP.length - 2;
    const up = (edge ? 11 : 3.6) + hash(n, i) * (edge ? 3 : 2) + sin(k.time * 3 + n * 1.7) * 0.8 + beat * 1.5;
    const lean = (n - 3) * (edge ? 2.6 : 0.8);
    c.beginPath();
    c.moveTo(a, 1.5);
    c.lineTo((a + b) / 2 + lean, -up);
    c.lineTo(b, 1.5);
    c.closePath();
    c.fillStyle = edge ? KAMI : mix(COL[i], KAMI, 0.25);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = COL[i];
    c.lineJoin = 'round';
    c.stroke();
  }
  c.restore();
}

/** 2つの穴をつなぐ糸。同じ拍で光る玉が、両方の口から相手の口へ流れる */
function thread(c: C2D, k: LookCtx, a: Hole, b: Hole, hot: number): void {
  const [ax, ay] = mouthAt(a, k);
  const [bx, by] = mouthAt(b, k);
  c.save();
  c.lineCap = 'round';
  c.lineWidth = 1.8 + hot * 1.4;
  c.setLineDash([2, 9]);
  c.lineDashOffset = -k.time * 26;
  c.strokeStyle = fade(PAL.ink, 0.35);
  c.beginPath();
  c.moveTo(ax, ay + 1);
  c.lineTo(bx, by + 1);
  c.stroke();
  const g = c.createLinearGradient(ax, ay, bx, by);
  g.addColorStop(0, fade(COL[0], 0.5 + hot * 0.5));
  g.addColorStop(1, fade(COL[1], 0.5 + hot * 0.5));
  c.strokeStyle = g;
  c.beginPath();
  c.moveTo(ax, ay);
  c.lineTo(bx, by);
  c.stroke();
  c.setLineDash([]);
  const u = (k.time * 0.8) % 1;
  for (const [i, q] of [[0, u], [1, 1 - u]] as const) {
    c.fillStyle = COL_L[i];
    c.beginPath();
    c.arc(lerp(ax, bx, q), lerp(ay, by, q), 3, 0, TAU);
    c.fill();
  }
  c.restore();
}

/** 撃った弾。紙つぶてが尾を引いて飛び、当たると紙が指の形にふくらむ */
function drawShot(c: C2D, k: LookCtx, i: 0 | 1): void {
  const b = portalOf(k.s).b[i];
  if (!b) return;
  let tx = b.tx;
  let ty = b.ty;
  if (b.hole && b.hole.ent >= 0) {
    const e = k.s.e.find((q) => q.id === b.hole!.ent);
    if (e) {
      const [ex, ey] = posOf(e, k);
      tx += ex;
      ty += ey;
    }
  }
  const fly = Math.max(1, b.T - PO.OPEN);
  const u = clamp((b.T - b.t + k.v.a) / fly, 0, 1);
  const x = lerp(b.x, tx, u);
  const y = lerp(b.y, ty, u);
  if (u < 1) {
    const L = Math.min(56, u * Math.hypot(tx - b.x, ty - b.y));
    const a = Math.atan2(ty - b.y, tx - b.x);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = COL[i];
    c.beginPath();
    c.moveTo(5, 0);
    c.lineTo(-3, -7);
    c.lineTo(-L, 0);
    c.lineTo(-3, 7);
    c.closePath();
    c.fill();
    c.fillStyle = KAMI;
    c.beginPath();
    c.moveTo(5, 0);
    c.lineTo(-2, -3.6);
    c.lineTo(-L * 0.6, 0);
    c.lineTo(-2, 3.6);
    c.closePath();
    c.fill();
    c.restore();
  } else {
    const q = 1 - b.t / PO.OPEN;
    c.lineWidth = 3;
    c.strokeStyle = COL[i];
    c.beginPath();
    c.arc(tx, ty, 6 + q * 22, 0, TAU);
    c.stroke();
    c.fillStyle = COL[i];
    c.beginPath();
    c.arc(tx, ty, 7 - q * 3, 0, TAU);
    c.fill();
  }
}

/** 狙いの線。両方の画面に出る。開く所には、穴の形の点線 */
function drawAim(c: C2D, k: LookCtx, i: 0 | 1, a: number, strong: boolean): void {
  const h = k.s.h[i];
  const [mx, my] = muzzle(h);
  const x = mx + k.at[i].x - h.x;
  const y = my + k.at[i].y - h.y;
  const r = aimHit(k.s, k.lv, i, a);
  const ex = mx + cos(a) * r.d;
  const ey = my + sin(a) * r.d;
  c.save();
  c.lineCap = 'round';
  c.globalAlpha = strong ? 1 : 0.55;
  if (strong) {
    c.setLineDash([9, 8]);
    c.lineDashOffset = -k.time * 60;
    for (const [w, col] of [[5, fade(KAMI, 0.75)], [2.6, r.hole ? COL[i] : '#8e8a83']] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(x + cos(a) * 20, y + sin(a) * 20);
      c.lineTo(ex, ey);
      c.stroke();
    }
  }
  if (r.hole) {
    const [hx, hy] = mouthAt(r.hole, k);
    c.translate(hx, hy);
    c.rotate(ROT[r.hole.k]);
    c.setLineDash([5, 5]);
    c.lineDashOffset = -k.time * 30;
    c.lineWidth = strong ? 3.4 : 2.6;
    c.strokeStyle = COL[i];
    c.fillStyle = fade(COL[i], 0.18);
    c.beginPath();
    c.ellipse(0, 1, 30, 9, 0, 0, TAU);
    c.fill();
    c.stroke();
  } else if (strong) {
    c.setLineDash([]);
    c.lineWidth = 4;
    c.strokeStyle = '#5b5566';
    c.beginPath();
    c.moveTo(ex - 6, ey - 6);
    c.lineTo(ex + 6, ey + 6);
    c.moveTo(ex + 6, ey - 6);
    c.lineTo(ex - 6, ey + 6);
    c.stroke();
  }
  c.restore();
}

// ── 地形の P(だれでも開けられる障子)に、桟と枠を重ねる ──
interface Pane { x: number; y: number; n: number; e: number; s: number; w: number }
const panes = new WeakMap<Level, Pane[]>();
function panesOf(lv: Level): Pane[] {
  let a = panes.get(lv);
  if (a) return a;
  a = [];
  const P = (x: number, y: number): number => (tileAt(lv, x, y) === TL.PORTAL ? 1 : 0);
  for (let y = 0; y < lv.H; y++) for (let x = 0; x < lv.W; x++) if (P(x, y)) a.push({ x, y, n: P(x, y - 1), e: P(x + 1, y), s: P(x, y + 1), w: P(x - 1, y) });
  panes.set(lv, a);
  return a;
}
function drawPanes(c: C2D, k: LookCtx): void {
  const v = viewBox(k);
  const o = portalOf(k.s);
  const list = panesOf(k.lv).filter((p) => p.x * T > v[0] - T && p.x * T < v[2] && p.y * T > v[1] - T && p.y * T < v[3]);
  c.fillStyle = KAMI;
  c.beginPath();
  for (const p of list) c.rect(p.x * T, p.y * T, T, T);
  c.fill();
  c.strokeStyle = fade(WAKU, 0.55);
  c.lineWidth = 1.6;
  c.beginPath();
  for (const p of list) {
    const x = p.x * T;
    const y = p.y * T;
    c.moveTo(x + 16, y);
    c.lineTo(x + 16, y + T);
    c.moveTo(x, y + 16);
    c.lineTo(x + T, y + 16);
    if (p.e) { c.moveTo(x + T, y); c.lineTo(x + T, y + T); }
    if (p.s) { c.moveTo(x, y + T); c.lineTo(x + T, y + T); }
  }
  c.stroke();
  c.fillStyle = WAKU;
  c.beginPath();
  for (const p of list) {
    const x = p.x * T;
    const y = p.y * T;
    if (!p.w) c.rect(x, y, 5, T);
    if (!p.e) c.rect(x + T - 5, y, 5, T);
    if (!p.n) c.rect(x, y, T, 3.4);
    if (!p.s) c.rect(x, y + T - 3.4, T, 3.4);
  }
  c.fill();
  if (!o?.ink.length) return;
  // 墨のしみ。白い面の上にだけ見せる
  c.save();
  c.beginPath();
  for (const p of list) c.rect(p.x * T, p.y * T, T, T);
  for (const e of k.s.e) if (whiteOf(k.lv, e)) { const [x, y] = posOf(e, k); c.rect(x, y, e.w, e.h); }
  c.clip();
  for (const [x, y, r, left] of o.ink) {
    c.globalAlpha = Math.min(1, left / 30);
    c.fillStyle = '#241d2c';
    c.beginPath();
    for (let n = 0; n <= 22; n++) {
      const a = (n / 22) * TAU;
      const q = r * (n % 2 ? 1.02 : 0.82 + hash(n, Math.round(x)) * 0.16);
      c.lineTo(x + cos(a) * q, y + sin(a) * q);
    }
    c.fill();
  }
  c.restore();
}

/** 袖。両腕の下に張った布(ムササビの形) */
function drawSleeve(c: C2D, k: LookCtx, i: 0 | 1): void {
  const h = k.s.h[i];
  const x = k.at[i].x + h.w / 2;
  const y = k.at[i].y;
  const f = sin(k.time * 34 + i) * 2;
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-30, 1 + f);
  c.quadraticCurveTo(0, -13 - f, 30, 1 - f);
  c.lineTo(26, 13 + f);
  c.quadraticCurveTo(18, 11, 13, 31);
  c.quadraticCurveTo(0, 24 + f, -13, 31);
  c.quadraticCurveTo(-18, 11, -26, 13 - f);
  c.closePath();
  c.lineWidth = 5;
  c.strokeStyle = PAL.paperL;
  c.stroke();
  c.fillStyle = COL[i];
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = COL_L[i];
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 9, 7);
    c.lineTo(s * 26, 3);
    c.moveTo(s * 9, 13);
    c.lineTo(s * 22, 10);
    c.stroke();
  }
  c.restore();
}

/** 弾丸の尾。墨の筋が、飛んできた方へのびる */
function drawTail(c: C2D, k: LookCtx, i: 0 | 1, x: number, y: number, vx: number, vy: number, n: number): void {
  const v = Math.hypot(vx, vy);
  if (v < 6) return;
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(vy, vx));
  const L = v * 4.4 * n;
  for (let q = 0; q < 5; q++) {
    const w = 5 - abs(q - 2) * 1.2;
    const l = L * (0.55 + hash(q, Math.floor(k.time * 20)) * 0.6);
    c.fillStyle = q % 2 ? fade(COL_L[i], 0.8) : fade('#241d2c', 0.75);
    c.beginPath();
    c.moveTo(-6, (q - 2) * 6 - w / 2);
    c.lineTo(-6 - l, (q - 2) * 5);
    c.lineTo(-6, (q - 2) * 6 + w / 2);
    c.closePath();
    c.fill();
  }
  c.restore();
}

const YA: Record<string, string> = { U: '↑', D: '↓', L: '←', R: '→' };
/** 矢印つきの座布団に立っている人に、撃つキーを出す。その区画でまだ穴を開けていない間だけ */
function zabuKeys(k: LookCtx, i: 0 | 1): string {
  const h = k.s.h[i];
  if (!h.on) return '';
  const x = h.x + h.w / 2;
  for (const e of k.s.e) {
    if (e.t !== 'po_zabu' || e.sec !== k.s.sec || Math.abs(x - e.x - T / 2) > T * 0.8 || Math.abs(h.y + h.h - e.y - T) > 6) continue;
    const d = k.lv.ents[e.d];
    // 真下を撃つ座布団で、もう相方がそこに開けているなら出さない
    const q = portalOf(k.s).h[1 - i];
    if (d.after && !(q && q.k === 'c')) continue;
    if (d.dir === 'D' && q?.k === 'f' && Math.abs(q.c - e.x - T / 2) < T * 2.5) continue;
    if (d.dir && (d.who === undefined || d.who === i)) return d.dir;
  }
  return '';
}
/** 教えるキー。1=手前と奥 2=斜め上と下 3=相方の足元と袖 5=2人とも落ちている間の C 6=3の C だけ 7=飛んでいる間の移し替え(8-4③)。どの区画でも、座布団に乗れば撃つ向きが出る。いま要るキーだけを頭の上に */
function teach(c: C2D, k: LookCtx): void {
  const { s } = k;
  const mode = k.lv.secs[s.sec]?.opt?.teach;
  if (s.dead) return;
  const o = portalOf(s);
  if (!o) return;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const q = s.h[1 - i];
    if (h.gone) continue;
    const x = k.at[i].x + h.w / 2;
    const y = k.at[i].y - 27;
    const beat = sin(k.time * 7) > 0 ? 0.6 : 0;
    const row = (keys: [string, boolean][]): void => {
      keys.forEach(([n, hot], j) => keycap(c, n, x + (j - (keys.length - 1) / 2) * 23, y, { size: 21, align: 'center', hot, press: hot ? beat : 1 }));
    };
    const C = keyOf('C', i);
    // マウスなら狙いは自分で付けるので、向きのキーは出さない
    const shot = (dir: string): void => row(C === CLICK.L ? [[C, true]] : [...[...dir].map((d): [string, boolean] => [d, false]), [C, true]]);
    const sec = k.lv.secs[s.sec];
    const col = (h.x + h.w / 2 - sec.x) / T;
    const mine = o.h[i];
    const local = mine && (flat(mine.k) ? mine.c : mine.p) > sec.x - T;
    if (o.b[i]) continue;
    if (mode === 1) {
      if (!local && h.on) shot(i ? '→' : '←');
    } else if (mode === 2) {
      if (i === 0 && !local && h.on && col < 5.4) shot('↑→');
      if (i === 1 && !local && h.on && o.h[0]?.k === 'c' && col < 12) shot('↓');
    } else if (!local && zabuKeys(k, i)) {
      shot([...zabuKeys(k, i)].map((q) => YA[q]).join(''));
    } else if (mode === 5) {
      if (!h.on && !q.on && h.vy > 2 && q.vy > 0 && mine?.k !== 'f' && h.y > sec.y + T * 7) row([[keyC(i), true]]);
    } else if (mode === 6) {
      if (h.on && !q.on && !q.gone && q.vy > 0 && mine?.k !== 'f' && q.y > sec.y + T * 3) row([[keyC(i), true]]);
    } else if (mode === 7) {
      // 飛び上がった人は自分の出口を右下へ、相方は足元へ
      const at = local && mine ? (mine.c - sec.x) / T : 99;
      if (!h.on && o.since[i] < 80 && at < 14) shot('→↓');
      else if (h.on && !q.on && o.since[1 - i] < 80 && at < 8 && q.x > h.x) row([[keyC(i), true]]);
    } else if (mode === 3) {
      const fall = !q.on && !q.gone && q.vy > 0 && q.y > sec.y + T * 6;
      if (fall && h.on && mine?.k !== 'f') row([[keyC(i), true]]); // キーだけなら、相方の足元へ自動で撃つ
      else if (!h.on && h.vy > 5 && !o.slv[i]) row([[keyOf('B', i), true]]);
    }
  }
}

registerRuleLook('portal', {
  back(c, k) {
    const o = portalOf(k.s);
    if (!o) return;
    drawPanes(c, k);
    const [a, b] = o.h;
    if (a && b) thread(c, k, a, b, Math.max(0, 1 - Math.min(o.since[0], o.since[1]) / 20));
    // 袖と弾丸の尾は、体の後ろ
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      if (h.gone || k.s.dead) continue;
      if (o.slv[i]) drawSleeve(c, k, i);
      else if (o.bul[i] > 0 || Math.hypot(h.vx, h.vy) > 11) drawTail(c, k, i, k.at[i].x + h.w / 2, k.at[i].y + h.h / 2, h.vx, h.vy, o.bul[i] > 0 ? 1.4 : 0.8);
    }
  },
  front(c, k) {
    const { s } = k;
    const o = portalOf(s);
    if (!o) return;
    const beat = Math.max(0, sin(k.time * 5)) ** 3;
    // マウスで狙っている間は、撃つとどこに開くかをいつも見せる
    const m = s.dead || (s.rules.main ?? 'portal') !== 'portal' ? null : k.v.mouse;
    if (m && !s.h[m.who].gone && !(o.aim[m.who].n > 0 && o.aim[m.who].man)) {
      const [mx, my] = muzzle(s.h[m.who]);
      drawAim(c, k, m.who, Math.atan2(k.wy(m.y) - my, k.wx(m.x) - mx), true);
      c.save();
      c.translate(k.wx(m.x), k.wy(m.y));
      c.scale(1 / k.cam.z, 1 / k.cam.z);
      for (const [w, col] of [[5.5, PAL.ink], [2.6, COL_L[m.who]]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.arc(0, 0, 9, 0, TAU);
        for (let j = 0; j < 4; j++) {
          c.moveTo(cos((j * TAU) / 4) * 6, sin((j * TAU) / 4) * 6);
          c.lineTo(cos((j * TAU) / 4) * 14, sin((j * TAU) / 4) * 14);
        }
        c.stroke();
      }
      c.restore();
    }
    for (const i of [0, 1] as const) {
      const h = o.h[i];
      if (h) {
        if (o.h[1 - i]) {
          const [x, y] = mouthAt(h, k);
          glowAt(c, COL_L[i], x, y, 46 + beat * 14, 0.2 + beat * 0.16);
        }
        drawHole(c, h, i, o.h[1 - i], k, o.h[1 - i] ? beat : 0);
      }
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      drawShot(c, k, i);
      if (h.gone || s.dead) continue;
      const A = o.aim[i];
      if (A.n > 0 && (A.man || A.n > PO.TAP)) drawAim(c, k, i, A.man ? A.a : autoAim(s, k.lv, i), true);
      else if (!s.h[1 - i].on && s.h[1 - i].vy > 3 && h.on && o.cd[i] === 0 && !o.b[i]) drawAim(c, k, i, autoAim(s, k.lv, i), false);
      // ぐるぐる回った数
      if (o.run[i] >= 3 && o.since[i] < 50) {
        const p = Math.max(0, 1 - o.since[i] / 8);
        text(c, `${o.run[i]}周`, k.at[i].x + h.w / 2, k.at[i].y - 16, { size: 17 + p * 7, align: 'center', color: COL[i], font: 'head', stroke: PAL.paperL, strokeW: 4 });
      }
    }
    teach(c, k);
  },
  pose(p, i, k) {
    const h = k.s.h[i];
    const o = portalOf(k.s);
    if (!o || h.gone) return;
    const A = o.aim[i];
    if (o.slv[i]) {
      p.act = 'hang';
      p.angle = clamp(h.vx * 0.05, -0.3, 0.3);
      p.mood = h.vy > 0 && k.s.h[1 - i].on ? 'scared' : 'normal';
      return;
    }
    if (h.act === 'po_shot') {
      // 指をつき出す
      p.act = 'throw';
      p.squash = h.actT > 5 ? -0.35 : 0.15;
      p.mood = 'smug';
    } else if (h.act === 'po_go') {
      p.squash = 1;
    }
    if (A.n > 0 && (A.man || A.n > PO.TAP)) {
      p.act = 'carry';
      p.look = [cos(A.a), sin(A.a)];
      if (abs(cos(A.a)) > 0.1) p.face = cos(A.a) > 0 ? 1 : -1;
    }
    if (o.bul[i] > 0) {
      // 弾丸。体を進む向きへ寝かせる
      p.angle = Math.atan2(h.vy, h.vx) + Math.PI / 2;
      p.act = 'jump';
      p.squash = 0.8;
      p.mood = 'scared';
    } else if (!h.on && h.vy > 12) {
      p.act = 'panic';
      p.squash = 0.4;
    }
    if (o.run[i] >= 3 && o.since[i] < 40) p.mood = 'dizzy';
  },
});
