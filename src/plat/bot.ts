// 自動操作。ステージが本当にクリアできることを、2人分のプログラムで確かめるための道具。
// 画面や通信とは無関係で、Node からも動く。
import { word } from '../core/pad.ts';
import { DEC_G, RUN, T } from './consts.ts';
import type { Level } from './level.ts';
import { getLevel } from './level.ts';
import type { Ent, Hero, PlatState } from './state.ts';

/** 1フレームごとに入力の整数を yield する */
export type BotGen = Generator<number, void, void>;
export type BotFn = (b: Bot) => BotGen;
/** 区画ごとの2人の動き。m=ミチ z=ヅレ */
export interface SecSolve {
  m: BotFn;
  z: BotFn;
}

export class Bot {
  s: PlatState;
  i: 0 | 1;
  lv: Level;
  sec: number;
  /** 今の区画の左上(タイル)。列と行は区画の地図と同じ数え方(左上が 0,0) */
  ox = 0;
  oy = 0;
  /** 人間らしい反応の遅れ。0 なら無し。N なら、動作の前に 0〜N フレームの遅れが乱数で入る */
  jit = 0;
  private r = 1;
  constructor(s: PlatState, i: 0 | 1, sec: number, jit = 0, seed = 1) {
    this.s = s;
    this.i = i;
    this.sec = sec;
    this.jit = jit;
    this.r = (seed * 7919 + i * 104729 + sec * 1299709 + 1) >>> 0;
    this.lv = getLevel(s.id);
    this.ox = this.lv.secs[sec].x / T;
    this.oy = this.lv.secs[sec].y / T;
  }
  get me(): Hero { return this.s.h[this.i]; }
  get mate(): Hero { return this.s.h[1 - this.i]; }
  /** 自分の列(小数。タイル c の中央に立つと c+0.5) */
  get col(): number { return (this.me.x + this.me.w / 2) / T - this.ox; }
  /** 足の裏の行(床の行が r なら、立っているとき r) */
  get row(): number { return (this.me.g === 1 ? this.me.y + this.me.h : this.me.y) / T - this.oy; }
  get mateCol(): number { return (this.mate.x + this.mate.w / 2) / T - this.ox; }
  get mateRow(): number { return (this.mate.g === 1 ? this.mate.y + this.mate.h : this.mate.y) / T - this.oy; }
  get ground(): boolean { return this.me.on !== 0; }
  /** この区画の、今の型の番号 */
  get pat(): number { return this.s.pat[this.sec] ?? 0; }
  /** 種類 t の部品のうち n 番目 */
  ent(t: string, n = 0): Ent { return this.s.e.filter((e) => e.t === t)[n]; }
  /** 信号 ch を出している部品の数 */
  sig(ch: number | string): number { return this.s.sig[ch] ?? 0; }
  /** 部品の列と行(中央) */
  entCol(e: Ent): number { return (e.x + e.w / 2) / T - this.ox; }
  entRow(e: Ent): number { return (e.y + e.h / 2) / T - this.oy; }

  private rnd(): number {
    this.r = (Math.imul(this.r, 1664525) + 1013904223) >>> 0;
    return this.r / 4294967296;
  }
  /** 反応の遅れ。keys は遅れている間も押し続けるキー */
  *react(keys = ''): BotGen {
    if (!this.jit) return;
    const n = Math.floor(this.rnd() * (this.jit + 1));
    const w = word(...keys);
    for (let k = 0; k < n; k++) yield w;
  }
  /** n フレーム、何もしない */
  *wait(n: number): BotGen { for (let k = 0; k < n; k++) yield 0; }
  /** keys を n フレーム押し続ける。例: b.hold('RA', 20) */
  *hold(keys: string, n: number): BotGen { const w = word(...keys); for (let k = 0; k < n; k++) yield w; }
  /** 1回だけ押す(2フレーム押して2フレーム離す)。with は同時に押し続けるキー */
  *tap(keys: string, withKeys = ''): BotGen {
    yield* this.react(withKeys);
    const w = word(...keys, ...withKeys);
    const v = word(...withKeys);
    yield w; yield w; yield v; yield v;
  }
  /** 条件が成り立つまで keys を押し続ける。timeout を超えたら例外(どこで止まったか分かるように name をつける) */
  *until(cond: () => boolean, keys = '', timeout = 900, name = ''): BotGen {
    const w = word(...keys);
    for (let k = 0; k < timeout; k++) {
      if (cond()) return;
      yield w;
    }
    throw new BotStuck(`until が ${timeout} フレーム待っても成り立たない ${name}`);
  }
  /** 列 c(小数可。タイル c の中央は c+0.5)まで歩いて止まる */
  *go(c: number, o: { tol?: number; timeout?: number; keys?: string } = {}): BotGen {
    const tol = (o.tol ?? 0.12) * T;
    for (let k = 0; k < (o.timeout ?? 900); k++) {
      const dx = (c + this.ox) * T - (this.me.x + this.me.w / 2);
      const v = this.me.vx;
      if (Math.abs(dx) <= tol && Math.abs(v) < 0.6) return;
      const stop = (v * v) / (2 * DEC_G) + Math.abs(v);
      let key = '';
      if (Math.abs(dx) > stop + tol * 0.5 || v * dx < 0) key = dx > 0 ? 'R' : 'L';
      else if (Math.abs(dx) > tol && Math.abs(v) < 0.5) key = dx > 0 ? 'R' : 'L';
      yield word(...key, ...(o.keys ?? ''));
    }
    throw new BotStuck(`go(${c}) に着かない。今の列 ${this.col.toFixed(2)}`);
  }
  /** 列 c へ走り抜ける(止まらない) */
  *run(c: number, o: { timeout?: number; keys?: string } = {}): BotGen {
    for (let k = 0; k < (o.timeout ?? 900); k++) {
      const dx = (c + this.ox) * T - (this.me.x + this.me.w / 2);
      const dir = dx > 0 ? 'R' : 'L';
      if (Math.abs(dx) < RUN * 1.5) return;
      yield word(dir, ...(o.keys ?? ''));
    }
    throw new BotStuck(`run(${c}) に着かない。今の列 ${this.col.toFixed(2)}`);
  }
  /** その場から跳んで、列 c に着地する。hold=Aを押し続けるフレーム(省略で最大の高さ) */
  *jumpTo(c: number, o: { hold?: number; timeout?: number; keys?: string; land?: boolean } = {}): BotGen {
    const hold = o.hold ?? 40;
    let left = false;
    yield* this.react(o.keys);
    for (let k = 0; k < (o.timeout ?? 240); k++) {
      const dx = (c + this.ox) * T - (this.me.x + this.me.w / 2);
      const v = this.me.vx;
      if (!this.me.on) left = true;
      if (left && this.me.on && k > 3) return;
      // 目標の真上で止まるように左右を調整する
      const ahead = dx - v * Math.abs(v) * 0.9;
      const key = Math.abs(ahead) < 3 && Math.abs(v) < 1 ? '' : ahead > 0 ? 'R' : 'L';
      yield word(...key, ...(k < hold ? 'A' : ''), ...(o.keys ?? ''));
    }
    throw new BotStuck(`jumpTo(${c}) が着地しない。列 ${this.col.toFixed(2)} 行 ${this.row.toFixed(2)}`);
  }
  /** 相方がここまで来るのを待つ */
  *waitMate(cond: (b: Bot) => boolean, timeout = 1200): BotGen { yield* this.until(() => cond(this), '', timeout, 'waitMate'); }
}
export class BotStuck extends Error {}

export interface SolveResult {
  ok: boolean;
  frames: number;
  why: string;
  secFrames: number[];
  s: PlatState;
  /** 入力の記録(再生や見た目の確認用) */
  log: [number, number][];
}
