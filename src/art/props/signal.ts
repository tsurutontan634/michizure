// 信号の色と紋。ボタンと扉のように同じ信号でつながる物は、同じ色・同じ家紋を付けて、対応を一目で見せる。
// 朱・青緑(主役)と赤紫(怨)に似た色は使わない。色だけに頼らず、形も全部変える。
import type { Level } from '../../plat/level.ts';
import type { EntDef } from '../../plat/level.ts';
import { PAL, fade, mix, pen } from '../ink.ts';
import { TAU, circle, clamp, cos, face, flat, inner, poly, put, putAt, rr, sin, slab, spr, stud } from './kit.ts';
import type { C2D, PropCtx, Spr } from './kit.ts';

type Ch = string | number;
export interface SigTint {
  c: string; // 面
  d: string; // 影
  l: string; // 光
  mark: string; // 点いたときの紋の色
}
/** 並び順に使う。最初の4つがいちばん見分けやすい組 */
export const SIG: readonly SigTint[] = [
  { c: '#f4b62c', d: '#a96a10', l: '#ffe493', mark: '#fffdf2' }, // 山吹・三つ鱗
  { c: '#3d80d4', d: '#214684', l: '#a9d0fb', mark: '#fffdf6' }, // 縹・蛇の目
  { c: '#63ad46', d: '#326631', l: '#c4e58f', mark: '#fffdf6' }, // 若葉・井筒
  { c: '#9c89ea', d: '#54459a', l: '#d9d0ff', mark: '#fffdf6' }, // 藤・三日月
  { c: '#f7a0bd', d: '#ab547b', l: '#ffe0ea', mark: '#fffdf6' }, // 桜・梅鉢
  { c: '#f3ead6', d: '#9a8769', l: '#ffffff', mark: '#5b4836' }, // 白練・釘抜き
  { c: '#ab6b38', d: '#653a20', l: '#e0ab74', mark: '#fff4dd' }, // 栗・二つ引
  { c: '#70cbec', d: '#2f7a9e', l: '#d2f3fd', mark: '#fffdf6' }, // 空・扇
  { c: '#645c72', d: '#322b3e', l: '#aca5bb', mark: '#fff4dd' }, // 墨・巴
  { c: '#ef9640', d: '#a4551a', l: '#ffce97', mark: '#fffdf2' }, // 橙・十字
  { c: '#c5d143', d: '#78821d', l: '#eef59f', mark: '#4a5012' }, // 若草・四つ目
  { c: '#93a8bd', d: '#52667c', l: '#d8e4ef', mark: '#fffdf6' }, // 鉛・瓢箪
];

/** 紋の形。10 四方の設計図(中心が原点、端がおよそ 9) */
const CREST: readonly (() => Path2D)[] = [
  // 三つ鱗
  () => {
    const p = poly(0, -9, 4.9, -0.7, -4.9, -0.7);
    p.addPath(poly(-5.2, 0.1, -0.3, 8.2, -10.1, 8.2));
    p.addPath(poly(5.2, 0.1, 10.1, 8.2, 0.3, 8.2));
    return p;
  },
  // 蛇の目
  () => ring(9, 4.3),
  // 井筒
  () => {
    const p = new Path2D();
    for (const o of [-3.7, 3.7]) {
      p.rect(o - 1.45, -8.8, 2.9, 17.6);
      p.rect(-8.8, o - 1.45, 17.6, 2.9);
    }
    return p;
  },
  // 三日月
  () => new Path2D('M2.2,-9 C-4.6,-10.2 -9.6,-5.4 -9.4,0.6 C-9.2,6.6 -4,10 1.6,9.3 C5.4,8.8 8,6.6 9.2,3.6 C6,6 1.4,5.6 -1,2.6 C-3.6,-0.8 -2.4,-6.4 2.2,-9Z'),
  // 梅鉢
  () => {
    const p = circle(0, 0, 2.3);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * TAU;
      p.addPath(circle(cos(a) * 6, sin(a) * 6, 3.25));
    }
    return p;
  },
  // 釘抜き
  () => {
    const p = poly(0, -10, 10, 0, 0, 10, -10, 0);
    p.addPath(poly(0, -4.2, -4.2, 0, 0, 4.2, 4.2, 0));
    return p;
  },
  // 二つ引
  () => {
    const p = rr(-9, -6.6, 18, 4.8, 1.4);
    p.addPath(rr(-9, 1.8, 18, 4.8, 1.4));
    return p;
  },
  // 扇
  () => {
    const p = new Path2D();
    const a0 = Math.PI * 1.17;
    const a1 = Math.PI * 1.83;
    for (let i = 0; i < 4; i++) {
      const s = a0 + ((a1 - a0) * i) / 4 + 0.035;
      const e = a0 + ((a1 - a0) * (i + 1)) / 4 - 0.035;
      p.moveTo(cos(s) * 5.4, 8 + sin(s) * 5.4);
      p.lineTo(cos(s) * 16, 8 + sin(s) * 16);
      p.arc(0, 8, 16, s, e);
      p.lineTo(cos(e) * 5.4, 8 + sin(e) * 5.4);
      p.closePath();
    }
    p.addPath(circle(0, 7.2, 2));
    return p;
  },
  // 三つ巴
  () => {
    const one = new Path2D('M0,-9.4 C-3.4,-9.2 -5.2,-6.8 -4.8,-4.2 C-4.4,-1.8 -1.8,-0.6 0.3,-1.6 C2.4,-2.6 2.8,-4.8 2,-6.4 C4.8,-5.6 7,-3.2 7.8,0.2 C8.4,-5 5.2,-9.4 0,-9.4Z');
    const p = new Path2D();
    for (let i = 0; i < 3; i++) p.addPath(one, new DOMMatrix().rotate(i * 120));
    return p;
  },
  // 十字
  () => new Path2D('M-2,-9.4 L2,-9.4 L2,-2 L9.4,-2 L9.4,2 L2,2 L2,9.4 L-2,9.4 L-2,2 L-9.4,2 L-9.4,-2 L-2,-2Z'),
  // 四つ目
  () => {
    const p = new Path2D();
    for (const [x, y] of [[0, -5.4], [5.4, 0], [0, 5.4], [-5.4, 0]]) {
      p.addPath(poly(x, y - 4.5, x + 4.5, y, x, y + 4.5, x - 4.5, y));
      p.addPath(poly(x, y - 1.5, x - 1.5, y, x, y + 1.5, x + 1.5, y));
    }
    return p;
  },
  // 瓢箪
  () => {
    const p = circle(0, 3.8, 5.8, 5.4);
    p.addPath(circle(0, -4, 3.7, 3.5));
    p.addPath(rr(-1.2, -10, 2.4, 3.6, 1));
    return p;
  },
];
function ring(r0: number, r1: number): Path2D {
  const p = new Path2D();
  p.arc(0, 0, r0, 0, TAU);
  p.closePath();
  p.moveTo(r1, 0);
  p.arc(0, 0, r1, 0, TAU, true);
  p.closePath();
  return p;
}
const crests: (Path2D | null)[] = CREST.map(() => null);
/** 紋の形(10 四方)。穴のある紋があるので、必ず nonzero で塗る */
export function crestPath(i: number): Path2D {
  return (crests[i] ??= CREST[i]());
}
/** 紋を1色で描く。r は中心から端 */
export function drawCrest(c: C2D, i: number, x: number, y: number, r: number, col: string): void {
  c.save();
  c.translate(x, y);
  c.scale(r / 10, r / 10);
  c.fillStyle = col;
  c.fill(crestPath(i));
  c.restore();
}

// ---- どの信号がどの色か ----
const maps = new WeakMap<Level, Map<string, number>>();
let cur: Map<string, number> | null = null;
/** 盤面で使う信号を出てくる順に数え、同じ色が近くで重ならないように割り当てる */
function build(lv: Level): Map<string, number> {
  const m = new Map<string, number>();
  const last = new Array<number>(SIG.length).fill(-1);
  let n = 0;
  const add = (ch: unknown): void => {
    if (ch === undefined || ch === null) return;
    const key = String(ch);
    if (m.has(key)) return;
    // 番号の信号はなるべくその番号の色に。使われていたら、いちばん長く使っていない色を使う
    const want = typeof ch === 'number' && ch >= 1 ? (Math.floor(ch) - 1) % SIG.length : -1;
    let best = want >= 0 && last[want] < 0 ? want : 0;
    if (!(want >= 0 && last[want] < 0)) for (let i = 1; i < SIG.length; i++) if (last[i] < last[best]) best = i;
    last[best] = n++;
    m.set(key, best);
  };
  const list = [...lv.ents].sort((a, b) => a.sec - b.sec);
  for (const d of list) if (typeof d.ch === 'number' && d.t !== 'gate') add(d.ch);
  for (const d of list) {
    if (d.t === 'gate') continue; // gate の ch は章の番号で、信号ではない
    add(d.ch);
    if (Array.isArray(d.in)) for (const q of d.in) add(q);
  }
  return m;
}
/** 以後の drawSignal がどの盤面の割り当てを使うか */
export function useLevel(lv: Level): void {
  let m = maps.get(lv);
  if (!m) maps.set(lv, (m = build(lv)));
  cur = m;
}
export function sigIndex(ch: Ch): number {
  const v = cur?.get(String(ch));
  if (v !== undefined) return v;
  if (typeof ch === 'number' && ch >= 1) return (Math.floor(ch) - 1) % SIG.length;
  let h = 0;
  for (const q of String(ch)) h = (h * 31 + q.charCodeAt(0)) | 0;
  return Math.abs(h) % SIG.length;
}
export const sigTint = (ch: Ch): SigTint => SIG[sigIndex(ch)];
export const sigColor = (ch: Ch): string => sigTint(ch).c;

// ---- 印 ----
/** 紋の入った丸い印。消えているときは暗い地に色の紋、点くと色の地に白い紋 */
function badge(i: number, on: boolean): Spr {
  const t = SIG[i];
  return spr(`sig${i}${on ? 'on' : 'off'}`, -16, -16, 16, 16, (c) => {
    if (on) {
      // 点いた印。まわりに短い光
      inner(circle(0, 0, 13.6), fade(t.l, 0.34));
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU + TAU / 16;
        inner(poly(cos(a - 0.13) * 11.6, sin(a - 0.13) * 11.6, cos(a) * 15.6, sin(a) * 15.6, cos(a + 0.13) * 11.6, sin(a + 0.13) * 11.6), t.l);
      }
    }
    inner(circle(0.5, 0.9, 10.6), fade(PAL.ink, 0.45));
    inner(circle(0, 0, 10.4), on ? PAL.paperL : t.d);
    face(circle(0, 0, 9), on ? t.c : '#33283e', on ? mix(t.c, t.d, 0.6) : '#1f1728', on ? t.l : '#54465f', 2, 0.9);
    c.save();
    c.scale(0.64, 0.64);
    if (on) {
      c.translate(0.9, 1.4);
      inner(crestPath(i), t.d);
      c.translate(-0.9, -1.4);
    }
    inner(crestPath(i), on ? t.mark : mix(t.c, t.l, 0.25));
    c.restore();
  });
}
/** 信号の番号ごとに決まった色と紋の印。r は半径 */
export function drawSignal(c: C2D, ch: Ch, x: number, y: number, on: boolean, r = 8): void {
  const s = badge(sigIndex(ch), on);
  if (r === 10) put(c, s, x, y);
  else putAt(c, s, x, y, 0, r / 10);
}

/** 壁や床に埋め込む端子の板。ボタンの根もとと扉の枠に、同じ板を付ける */
export function drawPlate(c: C2D, ch: Ch, x: number, y: number, on: boolean, o: { left?: number; need?: number; have?: number; r?: number } = {}): void {
  const i = sigIndex(ch);
  const r = o.r ?? 9;
  putAt(
    c,
    spr('sigplate' + i, -16, -16, 16, 16, () => {
      const t = SIG[i];
      const p = new Path2D('M-9,-12.4 L9,-12.4 Q9.6,-9.6 12.4,-9 L12.4,9 Q9.6,9.6 9,12.4 L-9,12.4 Q-9.6,9.6 -12.4,9 L-12.4,-9 Q-9.6,-9.6 -9,-12.4Z');
      const c2 = pen.c;
      c2.save();
      c2.translate(0.9, 1.7);
      flat(p, fade(PAL.ink, 0.35));
      c2.restore();
      flat(p, t.d);
      face(new Path2D('M-8.2,-11 L8.2,-11 Q8.8,-8.6 11,-8.2 L11,8.2 Q8.8,8.6 8.2,11 L-8.2,11 Q-8.8,8.6 -11,8.2 L-11,-8.2 Q-8.8,-8.6 -8.2,-11Z'), '#4d3d52', '#2e2337', '#7a6880', 1.8, 0.9);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stud(sx * 8.3, sy * 8.3, 1.05, t.c, t.d, t.l);
    }),
    x, y, 0, r / 9,
  );
  drawSignal(c, ch, x, y, on, r * 0.88);
  const t = SIG[i];
  if (o.left !== undefined && o.left > 0) {
    // 残り時間の輪。減ってくると点滅する
    const q = clamp(o.left, 0, 1);
    c.lineWidth = 2.6;
    c.strokeStyle = fade(PAL.ink, 0.65);
    c.beginPath();
    c.arc(x, y, r * 1.12, 0, TAU);
    c.stroke();
    c.lineWidth = 2.1;
    c.lineCap = 'butt';
    c.strokeStyle = q < 0.3 && Math.floor(q * 40) % 2 ? PAL.paperL : t.l;
    c.beginPath();
    c.arc(x, y, r * 1.12, -Math.PI / 2, -Math.PI / 2 + TAU * q);
    c.stroke();
  }
  const need = o.need ?? 1;
  if (need > 1) {
    // いくつ要るか。点いた数だけ明るい
    const w = 5.4;
    for (let j = 0; j < need; j++) {
      const px = x + (j - (need - 1) / 2) * w;
      const py = y + r * 1.32;
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(px, py, 2.9, 0, TAU);
      c.fill();
      c.fillStyle = j < (o.have ?? 0) ? t.l : '#5b4d63';
      c.beginPath();
      c.arc(px, py, 1.9, 0, TAU);
      c.fill();
    }
  }
}

/** 信号 d.ch が、この部品の求める数だけ出ているか */
export const sigHave = (k: PropCtx, d: EntDef): number => (d.ch === undefined ? 0 : (k.s.sig[d.ch] ?? 0));
export const sigOn = (k: PropCtx, d: EntDef): boolean => sigHave(k, d) >= (d.need ?? 1);
/** 時限のボタンが出している信号の、残り(0〜1)。時限でなければ undefined */
export function sigLeft(k: PropCtx, ch: Ch | undefined): number | undefined {
  if (ch === undefined || !(k.s.sig[ch] > 0)) return undefined;
  let left: number | undefined;
  for (const e of k.s.e) {
    if (e.t !== 'btn' || e.d < 0) continue;
    const d = k.lv.ents[e.d];
    if (d.ch !== ch) continue;
    const m = d.mode ?? 'hold';
    if (m === 'timed') {
      if (e.tm > 0 && !e.down) left = Math.max(left ?? 0, e.tm / (d.time ?? 180));
      else if (e.down) return 1;
    } else if (e.down || e.st) return undefined; // 時限でないボタンが出しているなら、消えない
  }
  return left;
}
void slab;
