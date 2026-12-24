// 2章の自動操作の道具。人の手順を素直に書くための、縄の動きの部品。
// 使い方: const a = new Nawa(b, 12) … 12 は、高さ0の床の行(区画の地図での行番号)。高さは上が正、列と同じくタイル。
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen } from '../../../plat/bot.ts';
import { ropeLen, ropeOf } from '../../../plat/rules/rope.ts';
import type { Rope } from '../../../plat/rules/rope.ts';
import type { Hero } from '../../../plat/state.ts';

const D = (d: number): string => (d > 0 ? 'R' : 'L');
export class Nawa {
  b: Bot;
  base: number;
  constructor(b: Bot, base: number) {
    this.b = b;
    this.base = base;
  }
  get me(): Hero { return this.b.me; }
  get mate(): Hero { return this.b.mate; }
  get x(): number { return this.b.col; }
  get qx(): number { return this.b.mateCol; }
  /** 足の高さ */
  get h(): number { return this.base - this.b.row; }
  get qh(): number { return this.base - this.b.mateRow; }
  get rope(): Rope { return ropeOf(this.b.s)!; }
  get slack(): number { return this.rope.max - ropeLen(this.rope); }
  get tight(): boolean { return this.rope.tight > 0.97; }
  /** 体の右端(1)・左端(-1)の列 */
  edge(dir: number): number { return this.x + (dir * this.me.w) / 64; }
  /** 相方が、宙づりか */
  get dangling(): boolean { return !this.mate.on && !this.mate.grab && this.qh < this.h - 0.8 && this.tight; }

  /** 1フレーム */
  *k(keys = ''): BotGen { yield word(...keys); }
  /** n フレーム(遅れが混ざる) */
  *wait(n: number, keys = ''): BotGen {
    yield* this.b.hold(keys, n);
    yield* this.b.react(keys);
  }
  *until(f: () => boolean, keys: string | (() => string) = '', max = 900): BotGen {
    for (let n = 0; n < max && !f(); n++) yield word(...(typeof keys === 'string' ? keys : keys()));
  }
  /** 列 x へ歩いて止まる。届かなければ max で諦める */
  *go(x: number, keys = '', max = 400): BotGen {
    for (let n = 0; n < max; n++) {
      const dx = (x - this.x) * 32;
      const v = this.me.vx;
      if (Math.abs(dx) < 4 && Math.abs(v) < 0.7) return;
      const stop = (v * v) / 1.24 + Math.abs(v);
      yield word(...(Math.abs(dx) > stop + 2 || v * dx < 0 ? D(dx) : ''), ...keys);
    }
  }
  /** 灯籠(中央が列 x)に2人で触れて待つ。今いる側に立つので、押し合いにならない */
  *meet(x: number): BotGen {
    for (;;) {
      const left = Math.abs(this.x - this.qx) > 0.1 ? this.x < this.qx : this.b.i === 1;
      yield* this.go(x + (left ? -0.6 : 0.6), '', 20);
      yield* this.k();
    }
  }
  /** 列 x のあたりで、条件が成り立つまで待つ */
  *idle(x: number, f: () => boolean, max = 1500): BotGen {
    for (let n = 0; n < max && !f(); n++) {
      const dx = (x - this.x) * 32;
      yield word(...(Math.abs(dx) > 5 + this.me.vx * this.me.vx ? D(dx) : ''));
    }
  }
  /** 縁 edge の手前 off px で跳ぶ。着地かつかみで終わる。extra は空中で足すキー */
  *leap(dir: number, edge: number, off = 8, extra = '', hold = 40): BotGen {
    yield* this.until(() => (dir > 0 ? this.edge(1) >= edge - off / 32 : this.edge(-1) <= edge + off / 32), D(dir));
    for (let n = 0; n < 200; n++) {
      if (n > 3 && (this.me.on || this.me.grab)) return;
      yield word(D(dir), ...(n < hold ? 'A' : ''), ...(this.me.on ? '' : extra));
    }
  }
  /** その場から跳んで、列 x に着地 */
  *hop(x: number, hold = 40, extra = ''): BotGen {
    for (let n = 0; n < 200; n++) {
      if (n > 4 && (this.me.on || this.me.grab)) return;
      const dx = (x - this.x) * 32;
      const v = this.me.vx;
      const a = dx - v * Math.abs(v) * 0.9;
      yield word(...(Math.abs(a) < 3 && Math.abs(v) < 1 ? '' : D(a)), ...(n < hold ? 'A' : ''), ...(this.me.on ? '' : extra));
    }
  }
  /** ふんばって(または輪で)、相方が条件を満たすまで引く */
  *hoist(done: () => boolean, first = 10, max = 900): BotGen {
    let r = first + (this.b.jit ? 4 : 0);
    yield* this.b.react('B');
    for (let n = 0; n < max && !done(); n++) {
      const q = this.mate;
      const ok = this.slack <= (q.on || q.grab ? 46 : 8) && (q.on > 0 || q.grab > 0 || q.vy < 2.5) && this.me.cd === 0;
      if (ok) r--;
      if (ok && r <= 0) {
        yield* this.b.hold('BC', 3);
        yield* this.b.hold('B', 34);
        yield* this.b.react('B');
        r = 6;
      } else yield word('B');
    }
  }
  /** ふんばって待つ。相方が宙づりになったら引き上げる */
  *guard(done: () => boolean, max = 2500, react = 10): BotGen {
    let n = 0;
    for (let j = 0; j < max && !done(); j++) {
      n = this.dangling ? n + 1 : 0;
      if (n > react && this.me.cd === 0) {
        yield* this.b.react('B');
        yield* this.b.hold('BC', 3);
        yield* this.b.hold('B', 30);
        n = react - 6;
      } else yield word('B');
    }
  }
  /** 振り子でこぐ。進んでいる向きへ倒す */
  *pump(done: () => boolean, max = 700): BotGen {
    for (let n = 0; n < max && !done(); n++) yield word(this.me.on || this.me.vx >= 0 ? 'R' : 'L');
  }
}
