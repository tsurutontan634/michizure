// 4章の自動操作の道具。人の手順を素直に書くための部品。
// 使い方: const a = new Omo(b, 12, 1) … 12 は高さ0の床の行、1 は設計の x=0 が地図の何列目か。高さは上が正、単位はタイル。
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { sizeOf_ } from '../../../plat/rules/size.ts';
import type { SizeSt } from '../../../plat/rules/size.ts';
import type { Ent, Hero } from '../../../plat/state.ts';

const D = (d: number): string => (d > 0 ? 'R' : 'L');
export class Omo {
  b: Bot;
  base: number;
  l: number;
  constructor(b: Bot, base: number, l = 0) {
    this.b = b;
    this.base = base;
    this.l = l;
  }
  get me(): Hero { return this.b.me; }
  get mate(): Hero { return this.b.mate; }
  get x(): number { return this.b.col - this.l; }
  get qx(): number { return this.b.mateCol - this.l; }
  /** 足の高さ */
  get h(): number { return this.base - this.b.row; }
  get qh(): number { return this.base - this.b.mateRow; }
  get z(): SizeSt { return sizeOf_(this.b.s)!; }
  get tiny(): boolean { return this.me.size < 0; }
  get big(): boolean { return this.me.size > 0; }
  edge(dir: number): number { return this.x + (dir * this.me.w) / 64; }
  qedge(dir: number): number { return this.qx + (dir * this.mate.w) / 64; }
  sig(ch: string): boolean { return this.b.sig(ch) > 0; }
  /** この区画の、種類 t の n 番目 */
  ent(t: string, n = 0): Ent { return this.b.s.e.filter((e) => e.t === t && e.sec === this.b.sec)[n]; }
  ents(t: string): Ent[] { return this.b.s.e.filter((e) => e.t === t && e.sec === this.b.sec); }
  /** 部品の中央の x と、下端の高さ */
  ex(e: Ent): number { return this.b.entCol(e) - this.l; }
  ey(e: Ent): number { return this.base - ((e.y + e.h) / 32 - this.b.oy); }

  *k(keys = ''): BotGen { yield word(...keys); }
  *wait(n: number, keys = ''): BotGen {
    yield* this.b.hold(keys, n);
    yield* this.b.react(keys);
  }
  *until(f: () => boolean, keys: string | (() => string) = '', max = 1500): BotGen {
    for (let n = 0; n < max && !f(); n++) yield word(...(typeof keys === 'string' ? keys : keys()));
  }
  /** C を1回 */
  *tap(key: string, keys = ''): BotGen {
    yield* this.b.react(keys);
    for (let n = 0; n < 3; n++) yield word(...key, ...keys);
    yield word(...keys);
  }
  /** 体格が size になるまで、もらう */
  *be(size: number, keys = ''): BotGen {
    for (let n = 0; n < 12 && this.me.size < size; n++) {
      yield* this.tap('C', keys);
      const s0 = this.me.size;
      for (let q = 0; q < 30 && this.me.size === s0; q++) yield word(...keys);
    }
  }
  key(x: number, tol = 4): string {
    const dx = (x - this.x) * 32;
    const v = this.me.vx;
    const stop = this.me.on ? (v * v) / 1.24 + Math.abs(v) : (v * v) / 0.72;
    if (Math.abs(dx) < tol && Math.abs(v) < 0.7) return '';
    return Math.abs(dx) > stop + 2 || v * dx < 0 ? D(dx) : '';
  }
  /** 列 x へ歩いて止まる */
  *go(x: number, keys = '', max = 500): BotGen {
    for (let n = 0; n < max; n++) {
      if (Math.abs(x - this.x) * 32 < 4 && Math.abs(this.me.vx) < 0.7) return;
      yield word(...this.key(x), ...keys);
    }
  }
  /** x のあたりで、条件が成り立つまで待つ */
  *idle(x: number, f: () => boolean, keys = '', max = 2400): BotGen {
    for (let n = 0; n < max && !f(); n++) yield word(...(Math.abs(x - this.x) * 32 > 7 ? this.key(x) : ''), ...keys);
  }
  /** その場から跳び、x に降りる。hold=A を押す長さ */
  *hop(x: number, hold = 60, keys = ''): BotGen {
    yield* this.b.react();
    let off = false;
    for (let n = 0; n < 260; n++) {
      if (!this.me.on) off = true;
      if (off && this.me.on && n > 3) return;
      yield word(...this.key(x), ...(n < hold ? 'A' : ''), ...keys);
    }
  }
  /** 縁 edge の手前で踏み切って、x に降りる */
  *leap(edge: number, x: number, hold = 60, off = 7): BotGen {
    const d = edge > this.x ? 1 : -1;
    yield* this.until(() => (d > 0 ? this.edge(1) * 32 >= edge * 32 - off : this.edge(-1) * 32 <= edge * 32 + off), D(d), 400);
    let up = false;
    for (let n = 0; n < 260; n++) {
      if (!this.me.on) up = true;
      if (up && this.me.on && n > 3) return;
      yield word(...(this.me.on ? D(d) : this.key(x)), ...(n < hold ? 'A' : ''));
    }
  }
  /** 段 edge を跳んで登る。登れるまでくり返す */
  *climb(edge: number, x: number, top: number): BotGen {
    const d = x > edge ? 1 : -1;
    for (let n = 0; n < 6 && this.h < top - 0.1; n++) {
      yield* this.go(edge - d * 1.2, '', 60);
      yield* this.leap(edge, x);
    }
  }
  /** でか の背中側(左)へ回る */
  *behind(): BotGen {
    for (let n = 0; n < 5 && this.x > this.qx - 0.9; n++) yield* this.hop(this.qx - 2);
  }
  /** でか の前(右)へ回る */
  *ahead(): BotGen {
    for (let n = 0; n < 5 && this.x < this.qx + 0.9; n++) yield* this.hop(this.qx + 2.2);
  }
  /** 灯籠か鳥居(中央が x)に2人で触れて待つ。今いる側に立つので、押し合いにならない */
  *meet(x: number): BotGen {
    for (;;) {
      const left = Math.abs(this.x - this.qx) > 0.1 ? this.x < this.qx : this.b.i === 1;
      yield word(...(Math.abs(x + (left ? -0.5 : 0.5) - this.x) * 32 > 7 ? this.key(x + (left ? -0.5 : 0.5)) : ''));
    }
  }
}
