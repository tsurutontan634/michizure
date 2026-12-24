// ミニゲームの「遊び方」。本物のゲームを自動操作で動かした小さな見本を見せ、押しているキーを光らせる。
import { makePad } from '../core/pad.ts';
import { BTN, VIEW_H, VIEW_W } from '../core/types.ts';
import type { Fx, PartsApi, View } from '../core/types.ts';
import { PAL, fade, roundRect } from '../art/ink.ts';
import { createParts } from '../art/parts.ts';
import { keycap, panel, text } from '../art/ui.ts';
import type { MiniDef, MiniRole } from '../mini/index.ts';
import { keyOf } from './labels.ts';

const BIT: Record<string, number> = { '←': BTN.LEFT, '→': BTN.RIGHT, '↑': BTN.UP, '↓': BTN.DOWN, A: BTN.A, B: BTN.B, C: BTN.C };
const NOFX: Fx = () => {};

/** 見本の再生機 */
export class Demo {
  private id = '';
  private first: 0 | 1 = 0;
  s: any = null;
  private prev: any = null;
  /** 始めてからのフレーム */
  f = 0;
  private acc = 0;
  private p: [number, number] = [0, 0];
  private cv: HTMLCanvasElement | null = null;
  private parts: PartsApi | null = null;
  /** いま押しているキー [ミチ, ヅレ] */
  held: [number, number] = [0, 0];

  start(d: MiniDef, first: 0 | 1): void {
    this.id = d.id;
    this.first = first;
    this.s = d.mode.init({ first }, 7);
    d.demo?.from?.(this.s);
    this.prev = structuredClone(this.s);
    this.f = 0;
    this.p = [0, 0];
  }
  tick(d: MiniDef, fx: Fx = NOFX): void {
    const w: [number, number] = d.demo ? [d.demo.play(this.s, 0, this.f), d.demo.play(this.s, 1, this.f)] : [0, 0];
    this.prev = structuredClone(this.s);
    if (d.demo) d.mode.step(this.s, [makePad(w[0], this.p[0]), makePad(w[1], this.p[1])], fx);
    this.p = w;
    this.held = w;
    this.f++;
  }
  /** 画面いっぱいに描く(題名の「見本」)。進めるのは呼ぶ側 */
  full(v: View, d: MiniDef): void {
    d.mode.draw({ ...v, demo: true }, this.s, this.prev);
  }
  /** 枠の中に見本を描く */
  draw(v: View, d: MiniDef, first: 0 | 1, x: number, y: number, w: number): void {
    const c = v.c;
    const h = (w * VIEW_H) / VIEW_W;
    if (this.id !== d.id || this.first !== first || !this.s || this.f > (d.demo?.sec ?? 9) * 60 || d.mode.result(this.s)) this.start(d, first);
    this.acc = Math.min(3, this.acc + v.dt * 60);
    for (; this.acc >= 1; this.acc--) this.tick(d);
    // 本物と同じ大きさの別の画面に描いてから、縮めて貼る(背景などの焼き置きを、本番とそのまま共用するため)
    const cv = (this.cv ??= document.createElement('canvas'));
    const W = Math.round(VIEW_W * v.px);
    const H = Math.round(VIEW_H * v.px);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const k = cv.getContext('2d')!;
    k.setTransform(v.px, 0, 0, v.px, 0, 0);
    this.parts ??= createParts();
    d.mode.draw({ ...v, c: k, a: this.acc, parts: this.parts, shake: () => {}, demo: true }, this.s, this.prev);
    panel(c, x - 7, y - 7, w + 14, h + 14, { kind: 'dark', r: 16 });
    c.save();
    roundRect(c, x, y, w, h, 10);
    c.clip();
    c.imageSmoothingQuality = 'medium';
    c.drawImage(cv, x, y, w, h);
    c.restore();
  }
}

/** 役の札。mine なら大きく。held は見本で押しているキー */
export function roleCard(v: View, who: 0 | 1 | -1, r: MiniRole, x: number, y: number, w: number, mine: boolean, held: number): number {
  const c = v.c;
  const rows = r.keys.length;
  const step = mine ? 38 : 25;
  const h = (mine ? 58 : 42) + rows * step;
  const col = who === 1 ? PAL.zureD : who === 0 ? PAL.michiD : PAL.ink;
  panel(c, x, y, w, h, { kind: 'paper', r: 14, color: mine ? PAL.paperL : PAL.paper });
  const name = who < 0 ? r.name : `${v.names[who as 0 | 1]}${r.name ? `  ${r.name}` : ''}`;
  text(c, name, x + 18, y + (mine ? 28 : 20), { size: mine ? 23 : 15, font: 'head', base: 'middle', color: col, max: w - 34 });
  r.keys.forEach(([k, s], i) => {
    const yy = y + (mine ? 68 : 46) + i * step;
    let cx = x + 18;
    for (const q of [...k]) {
      const on = (held & (BIT[q] ?? 0)) !== 0;
      cx += keycap(c, keyOf(q, who), cx, yy, { size: mine ? 30 : 19, hot: on, press: on ? 1 : 0 }) + 5;
    }
    text(c, s, cx + 7, yy, { size: mine ? 19 : 13, base: 'middle', color: mine ? PAL.ink : fade(PAL.ink, 0.75), max: x + w - cx - 18 });
  });
  return h;
}
