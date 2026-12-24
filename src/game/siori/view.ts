// しおり: 一時停止の右側に開く、縁ごとの「できる動き」の折り本。
import { PAL, fade, roundRect } from '../../art/ink.ts';
import { drawFace } from '../../art/hero.ts';
import { keyLine, keyWidth, keycap, panel, text, textWidth, wrapText } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import type { View } from '../../core/types.ts';
import { each, keyC, keyOf, keyText, labels, withKeys } from '../labels.ts';
import type { Pause } from '../world.ts';
import type { Leaf, Move } from './all.ts';
import { ShowView } from './show.ts';

type C2 = CanvasRenderingContext2D;
type Press = (x: number, y: number, w: number, h: number, n: number) => void;

/** 折り本の大きさ。左のページに一覧、右のページに見本 */
const X = 312;
const Y = 54;
const H = 418;
const L = 212;
const R = 412;
const SPINE = X + L;
/** 見本の幅(16:9) */
const SW = 384;
const SH = (SW * 9) / 16;
const COLS = [PAL.indigo, PAL.leafD, PAL.michiD, PAL.zureD, PAL.goldD, PAL.michi, PAL.zure, PAL.orange, PAL.wood, PAL.ink];

const KEYS: [number, string][] = [[BTN.LEFT, '←'], [BTN.RIGHT, '→'], [BTN.UP, '↑'], [BTN.DOWN, '↓'], [BTN.A, 'A'], [BTN.B, 'B'], [BTN.C, 'C'], [BTN.CALL, 'Q']];
/** 'B 長押し' → キーの絵と字。Q は『せーの!』、E は縁の力のうちマウスではない方のキー */
const parts = (keys: string): (string | [string])[] =>
  withKeys(keys).flatMap((q) => (typeof q === 'string' ? q.split(/([QE])/).filter(Boolean).map((s): string | [string] => (s === 'Q' ? [labels.CALL] : s === 'E' ? [keyC()] : s)) : [q]));

// 折り本が開く「ぱさっ」と、1枚めくる音
registerSfx('siori_open', (k) => {
  k.noise({ kind: 'hp', f: [[0, 2600], [0.05, 5200], [0.16, 1800]], dur: 0.2, vol: 0.9 });
  k.noise({ kind: 'bp', f: [[0, 700], [0.1, 1900]], q: 0.8, am: [38, 0.7], dur: 0.24, at: 0.03, vol: 0.8 });
  k.wood({ kind: 'knock', rate: 1.3, at: 0.2, vol: 0.45 });
});
registerSfx('siori_turn', (k) => {
  k.noise({ kind: 'hp', f: [[0, 2400], [0.06, 4600]], dur: 0.12, vol: 1.1 });
  k.noise({ kind: 'bp', f: [[0, 900], [0.08, 2000]], q: 1, am: [55, 0.8], dur: 0.14, at: 0.01, vol: 1.1 });
});

export class SioriView {
  private show = new ShowView();
  private pg = -1;
  private id = '';
  /** ページをめくり始めてからの秒数と、向き */
  private turn = 9;
  private dir = 1;
  /** 見本の2人が、それぞれのキーを最後に押した時刻 */
  private lit: [Record<string, number>, Record<string, number>] = [{}, {}];
  private keyId = '';

  draw(v: View, p: Pause, book: Leaf[], pickMove: number, pickPage: number, press: Press): void {
    if (!book.length) return;
    const c = v.c;
    const l = book[p.pg];
    const t = (p.t + v.a) / 60;
    if (this.id !== l.p.id) {
      this.turn = this.id && t > 0.5 ? 0 : 9;
      this.dir = p.pg >= this.pg ? 1 : -1;
      this.id = l.p.id;
      this.pg = p.pg;
    }
    this.turn += v.dt;
    // 1. 上から、とじた しおりが落ちてくる  2. 表紙が左へ開く
    const fall = smooth(clamp(t / 0.22, 0, 1));
    const open = smooth(clamp((t - 0.2) / 0.34, 0, 1));
    const flip = smooth(clamp(this.turn / 0.3, 0, 1));
    c.save();
    c.translate(0, (1 - fall) * -(H + 90));
    this.tabs(v, book, p, open, pickPage, press);
    // 表紙の布(ふち)
    const left = lerp(SPINE, X, open);
    c.fillStyle = PAL.shadow;
    roundRect(c, left - 9 + 4, Y - 9 + 7, SPINE + R - left + 18, H + 18, 14);
    c.fill();
    c.fillStyle = PAL.indigo;
    roundRect(c, left - 9, Y - 9, SPINE + R - left + 18, H + 18, 14);
    c.fill();
    this.right(v, l, p);
    if (open < 1) this.cover(v, l, open);
    else {
      this.left(v, l, p, pickMove, press);
      if (flip < 1) this.sheet(c, flip);
    }
    // 折り目の影
    if (open > 0.5) {
      const g = c.createLinearGradient(SPINE - 26, 0, SPINE + 26, 0);
      g.addColorStop(0, fade(PAL.ink, 0));
      g.addColorStop(0.5, fade(PAL.ink, 0.2));
      g.addColorStop(1, fade(PAL.ink, 0));
      c.fillStyle = g;
      c.fillRect(SPINE - 26, Y + 2, 52, H - 4);
    }
    c.restore();
  }

  /** 上から出ている、ページごとの細い札 */
  private tabs(v: View, book: Leaf[], p: Pause, open: number, pick: number, press: Press): void {
    const c = v.c;
    const n = book.length;
    const gap = Math.min(44, (L + R - 48) / n);
    book.forEach(({ p: q }, i) => {
      const on = i === p.pg;
      const x = SPINE + R - 34 - (n - 1 - i) * gap - 32;
      const up = (on ? 34 : 22) * open;
      const y = Y - 9 - up;
      c.fillStyle = PAL.shadow;
      c.fillRect(x + 2, y + 3, 32, up + 14);
      c.fillStyle = COLS[q.ch % COLS.length];
      c.beginPath();
      c.moveTo(x, y + 6);
      c.quadraticCurveTo(x, y, x + 6, y);
      c.lineTo(x + 26, y);
      c.quadraticCurveTo(x + 32, y, x + 32, y + 6);
      c.lineTo(x + 32, Y);
      c.lineTo(x, Y);
      c.fill();
      text(c, q.kan, x + 16, y + (on ? 18 : 13), { size: on ? 19 : 15, font: 'head', align: 'center', base: 'middle', color: on ? PAL.paperL : fade(PAL.paperL, 0.75) });
      if (open >= 1) press(x - 2, y - 4, gap, up + 6, pick + i);
    });
  }

  private left(v: View, l: Leaf, p: Pause, pick: number, press: Press): void {
    const c = v.c;
    panel(c, X, Y, L, H, { kind: 'paper', r: 8 });
    text(c, l.p.name, X + L / 2, Y + 36, { size: 22, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: L - 36 });
    c.fillStyle = fade(PAL.ink, 0.25);
    c.fillRect(X + 24, Y + 58, L - 48, 1.5);
    const n = l.moves.length;
    const h = Math.min(46, (H - 86) / n);
    l.moves.forEach(({ m }, i) => {
      const y = Y + 68 + i * h;
      const on = i === p.mv;
      press(X + 8, y, L - 14, h, pick + i);
      if (on) {
        c.fillStyle = p.on ? PAL.gold : fade(PAL.gold, 0.45);
        roundRect(c, X + 12, y + 2, L - 22, h - 4, 7);
        c.fill();
      }
      const cy = y + h / 2;
      const o = { size: 15.5, weight: 800, base: 'middle', color: PAL.ink, max: L - 40 } as const;
      const nw = Math.min(o.max, textWidth(c, m.name, o));
      text(c, m.name, X + 20, cy, o);
      // キーは右はしに。入りきらなければ省く(右のページに大きく出ている)
      const keys = parts(m.keys.replace(/[^←→↑↓ABCEQ+]/g, ''));
      const kw = keyLine(c, keys, 0, 0, { size: 12.5, draw: false });
      if (nw + kw < L - 46) keyLine(c, keys, X + L - 18 - kw, cy, { size: 12.5, color: PAL.ink });
    });
  }

  private right(v: View, l: Leaf, p: Pause): void {
    const c = v.c;
    panel(c, SPINE, Y, R, H, { kind: 'paper', r: 8 });
    const { m, i } = l.moves[Math.min(p.mv, l.moves.length - 1)];
    const x = SPINE + (R - SW) / 2;
    const y = Y + 18;
    c.fillStyle = PAL.ink;
    roundRect(c, x - 4, y - 4, SW + 8, SH + 8, 12);
    c.fill();
    c.save();
    roundRect(c, x, y, SW, SH, 9);
    c.clip();
    this.show.draw(v, l.p, i, p.mt, x, y, SW);
    this.keys(v, l.p.id + i, x, y + SH - 17);
    c.restore();
    this.words(c, m, x, y + SH + 36);
  }
  /** 見本の中の2人が、いま押しているキー。左下にミチ、右下にヅレ。軽くたたいただけのキーも見えるように、少し残す */
  private keys(v: View, id: string, x: number, y: number): void {
    const c = v.c;
    if (id !== this.keyId) {
      this.keyId = id;
      this.lit = [{}, {}];
    }
    for (const w of [0, 1] as const) {
      const held = this.show.held[w];
      const lit = this.lit[w];
      const on = KEYS.filter(([bit, key]) => {
        if (held & bit) lit[key] = v.time;
        return v.time - (lit[key] ?? -9) < 0.28;
      });
      if (!on.length) continue;
      const names = on.map(([bit, key]): [string, boolean] => [key === 'Q' ? each[w].CALL : key === 'C' && !this.show.aims(w) ? keyC(w) : keyOf(key, w), (held & bit) !== 0]);
      const wide = names.reduce((a, [q]) => a + keyWidth(c, q, 21) + 3, 30);
      let X = w ? x + SW - 8 - wide : x + 8;
      c.fillStyle = fade(PAL.ink, 0.62);
      roundRect(c, X - 3, y - 14, wide + 4, 28, 10);
      c.fill();
      drawFace(c, w, X + 11, y, 9.5, 'normal');
      X += 26;
      for (const [q, down] of names) X += keycap(c, q, X, y, { size: 21, hot: down, press: down ? 1 : 0, alpha: down ? 1 : 0.7 }) + 3;
    }
  }
  private words(c: C2, m: Move, x: number, y: number): void {
    const w = keyLine(c, parts(m.keys), x + 6, y, { size: 21, color: PAL.ink });
    text(c, m.name, x + 6 + w + 14, y, { size: 24, font: 'head', base: 'middle', color: PAL.ink, max: SW - w - 26 });
    wrapText(c, keyText(m.say), SW - 16, 18).slice(0, 3).forEach((s, i) => text(c, s, x + 8, y + 42 + i * 27, { size: 18, base: 'middle', color: PAL.ink }));
  }

  /** 開いていく表紙。前半は右のページを覆い、後半は裏返って左のページになる */
  private cover(v: View, l: Leaf, k: number): void {
    const c = v.c;
    const q = Math.cos(k * Math.PI);
    const w = q > 0 ? R : L;
    c.save();
    c.translate(SPINE, 0);
    c.scale(q, 1);
    if (q > 0) {
      c.fillStyle = COLS[l.p.ch % COLS.length];
      roundRect(c, 0, Y - 9, w + 9, H + 18, 12);
      c.fill();
      c.fillStyle = PAL.paperL;
      roundRect(c, w / 2 - 44, Y + 70, 88, 210, 6);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      roundRect(c, w / 2 - 38, Y + 76, 76, 198, 4);
      c.stroke();
      ['し', 'お', 'り'].forEach((s, i) => text(c, s, w / 2, Y + 116 + i * 58, { size: 44, font: 'head', align: 'center', base: 'middle', color: PAL.ink }));
    } else {
      c.fillStyle = PAL.paperD;
      c.fillRect(0, Y, w, H);
    }
    c.fillStyle = fade(PAL.ink, 0.35 * Math.sin(k * Math.PI));
    c.fillRect(0, Y - 9, w + 9, H + 18);
    c.restore();
  }
  /** めくれている紙 */
  private sheet(c: C2, k: number): void {
    const q = Math.cos((this.dir > 0 ? k : 1 - k) * Math.PI);
    const w = q > 0 ? R : L;
    c.save();
    c.translate(SPINE, 0);
    c.scale(q, 1);
    c.fillStyle = PAL.paper;
    c.fillRect(0, Y, w, H);
    c.fillStyle = fade(PAL.ink, 0.28 * Math.sin(k * Math.PI));
    c.fillRect(0, Y, w, H);
    c.restore();
  }
}
