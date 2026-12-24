// 題名の「見本」。1人で開いても、2人が遊んでいる様子が次々に流れる(ゲームセンターの、待っている間の画面と同じ)。
// 場面は reel.data.ts にある(tools/reel.ts が書き出す。場面・字幕の並びもそちらで直す)。
// ステージの場面は、自動操作から録った入力を本物の盤面に流す。縁日の場面は、遊び方の見本(MiniDef.demo)を画面いっぱいに出す。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { Fx, View } from '../core/types.ts';
import { clamp, smooth } from '../core/dmath.ts';
import { makePad } from '../core/pad.ts';
import { clone } from '../core/state.ts';
import { PAL } from '../art/ink.ts';
import { panel, text, textWidth, wipe } from '../art/ui.ts';
import { trimSprites } from '../art/props/kit.ts';
import { miniOf } from '../mini/index.ts';
import { getLevel } from '../plat/level.ts';
import type { PlatState } from '../plat/state.ts';
import { initPlat, jumpToSection, stepPlat } from '../plat/step.ts';
import { PlatView } from '../plat/view.ts';
import { CHAPTERS, stagesOf } from './chapters.ts';
import type { Client } from './client.ts';
import { Page } from './front.ts';
import { handleFx } from './fx.ts';
import { HeldKeys } from './held.ts';
import { Demo } from './howto.ts';
import { REEL } from './reel.data.ts';
import { cover } from './title.ts';
import type { TitlePage } from './title.ts';

interface Shot {
  /** 映し始めと終わりのフレーム(ステージは区画の始まりから、縁日は見本の始まりから数える) */
  from: number;
  to: number;
  /** 字幕。[出すフレーム, 言葉] */
  say: [number, string][];
  /** 字幕の高さ(省くと、画面の下)。下に大事な物が出ている縁日のゲームで使う */
  y?: number;
}
export interface StageShot extends Shot {
  id: string;
  /** 区画(0から) */
  sec: number;
  /** 録った入力。'ミチ|ヅレ'。1人分は「回数:ビット(36進)」を空白で並べる */
  log: string;
  /** 映っている間に起きるはずの出来事(fx の名前)。試験が確かめる */
  hit: string[];
  /** 道連れになる場面 */
  die?: 1;
  /** 2人のいる所を中心に、これだけ大きく映す */
  zoom?: number;
  /** 画面を左右に割って、左にミチの画面、右にヅレの画面を映す(見えている物が2人で違う章) */
  split?: 1;
}
export interface MiniShot extends Shot {
  mini: string;
  first: 0 | 1;
}
export type ReelShot = StageShot | MiniShot;

export const packWords = (w: number[]): string => {
  const out: [number, number][] = [];
  for (const x of w) {
    const l = out.at(-1);
    if (l && l[1] === x) l[0]++;
    else out.push([1, x]);
  }
  return out.map(([n, x]) => `${n}:${x.toString(36)}`).join(' ');
};
export const readWords = (s: string): number[] =>
  s.split(' ').flatMap((q) => {
    const [n, x] = q.split(':');
    return new Array<number>(Number(n)).fill(parseInt(x, 36));
  });

const NOFX: Fx = () => {};
/** 録った入力で、ステージの盤面を進める(絵は出さない) */
export class ReelPlay {
  s: PlatState;
  prev: PlatState;
  f = 0;
  /** いま押しているキー [ミチ, ヅレ] */
  held: [number, number] = [0, 0];
  private log: number[][];
  constructor(d: StageShot) {
    this.s = initPlat(d.id, 1);
    if (d.sec) jumpToSection(this.s, d.sec);
    this.prev = this.s;
    this.log = d.log.split('|').map(readWords);
  }
  /** keep: 絵のために、1つ前の盤面を残す */
  step(fx: Fx = NOFX, keep = true): void {
    if (keep) this.prev = clone(this.s);
    const w: [number, number] = [this.log[0][this.f] ?? 0, this.log[1][this.f] ?? 0];
    stepPlat(this.s, [makePad(w[0], this.held[0]), makePad(w[1], this.held[1])], fx);
    this.held = w;
    this.f++;
  }
}

/** 場面の間ののれん(フレーム)。閉まり始めと、開き終わり */
const CLOSE = 20;
const OPEN = 24;
/** 最後の題名の絵を出しておく秒 */
const END = 2.8;

export class ReelPage extends Page {
  readonly from: TitlePage;
  private cl: Client;
  private quiet: boolean;
  private n = 0;
  private play: ReelPlay | null = null;
  private demo = new Demo();
  /** 次の場面。映し始めの所まで、裏で少しずつ進めておく */
  private next: ReelPlay | null = null;
  private plat = new PlatView();
  /** 左右に割る場面の、右側 */
  private other = new PlatView();
  private keys = new HeldKeys();
  private v: View | null = null;
  private strokes: number;
  private was = 0xfff;
  private fresh = true;
  /** 大きく映すときの中心(盤面の絵の上の位置) */
  private mids = new Map<PlatView, [number, number]>();
  private endT = 0;

  /** from は、終わったら戻る題名。quiet なら効果音を出さず、曲も題名のまま(ひとりでに始まったとき) */
  constructor(cl: Client, from: TitlePage, quiet: boolean) {
    super();
    this.cl = cl;
    this.from = from;
    this.quiet = quiet;
    this.strokes = cl.input.strokes;
    this.enter();
  }
  back(): void {
    this.v?.parts.clear();
    this.cl.open(this.from);
  }
  swallow(): void {
    this.was = 0xfff;
  }

  /** n 番目の場面を、映し始めの所から始める */
  private enter(): void {
    const d = REEL[this.n];
    this.fresh = true;
    this.mids.clear();
    this.play = null;
    this.keys.reset();
    if (!this.quiet) this.music = 'title';
    if (!d) return;
    if ('id' in d) {
      const p = this.next ?? new ReelPlay(d);
      while (p.f < d.from) p.step(NOFX, p.f === d.from - 1);
      this.play = p;
      if (!this.quiet) this.music = getLevel(d.id).def.music;
    } else {
      const m = miniOf(d.mini)!;
      this.demo.start(m, d.first);
      while (this.demo.f < d.from) this.demo.tick(m);
      if (!this.quiet) this.music = m.mode.music ? m.mode.music(this.demo.s) : 'mini_fast'; // 餅つきのように、曲を流さないゲームもある
    }
    this.next = null;
  }
  /** 次の場面の、映す前の分を、重くならないように裏で進める */
  private ahead(): void {
    const d = REEL[this.n + 1];
    if (!d || !('id' in d)) return;
    this.next ??= new ReelPlay(d);
    for (let i = 0; i < 12 && this.next.f < d.from - 1; i++) this.next.step(NOFX, false);
  }

  step(w: number): void {
    const hit = w & ~this.was & 0xfff;
    this.was = w;
    if (hit || this.cl.input.strokes !== this.strokes) {
      this.back();
      return;
    }
    const d = REEL[this.n];
    if (!d) {
      this.endT += 1 / 60;
      if (this.endT > END) this.back();
      return;
    }
    const v = this.v;
    if (this.play) {
      const s = this.play.s;
      this.play.step((name, x, y, a, b) => v && handleFx(v, { plat: this.plat }, { t: 'stage', s }, name, x, y, a, b, this.quiet));
    } else {
      const m = miniOf((d as MiniShot).mini)!;
      this.demo.tick(m, (name, x = 0, y = 0, a = 0, b = 0) => v && !this.quiet && m.mode.onFx?.(v, name, x, y, a, b));
    }
    if (this.f - d.from > 60) this.ahead();
    if (this.f >= d.to) {
      this.n++;
      this.enter();
    }
  }
  /** いまの場面の、何フレーム目か */
  private get f(): number {
    return this.play ? this.play.f : this.demo.f;
  }

  paint(v: View): void {
    const c = v.c;
    const d = REEL[this.n];
    const cam = this.plat.cam;
    const dv: View = {
      ...v, me: -1, names: ['ミチ', 'ヅレ'], mouse: null, unsure: 0,
      shake: (n) => void (cam.shake = Math.max(cam.shake, n * this.cl.saved.set.shake)),
    };
    this.v = dv;
    if (this.fresh) {
      this.fresh = false;
      v.parts.clear();
      trimSprites();
    }
    if (!d) {
      this.last(v);
      return;
    }
    if (this.play) this.stage(dv, d as StageShot, this.play);
    else this.demo.full(dv, miniOf((d as MiniShot).mini)!);

    const t = this.f - d.from;
    this.keys.draw(v, this.play ? this.play.held : this.demo.held, 8, VIEW_W - 8, VIEW_H - 28, 28);
    this.words(v, d, this.f + v.a);
    // 縁日のゲームは、左上に点、右上に時計があるので、その下に並べる
    const x = tag(v, '見本', 14, this.play ? 12 : 68, 0);
    if (this.play) tag(v, '何か押すと戻る', VIEW_W - 14, 12, 1);
    else tag(v, '何か押すと戻る', x + 8, 70, 0, 14);
    // 場面の間ののれん。いちばん初めは、題名から閉じてきた client ののれんが開く
    const left = d.to - this.f;
    if (left < CLOSE) wipe(c, 1 - (left - v.a + 1) / CLOSE);
    else if (this.n && t < OPEN) wipe(c, 1 + (t + v.a) / OPEN);
  }
  private stage(v: View, d: StageShot, p: ReelPlay): void {
    if (!d.split) {
      this.look(this.plat, v, d, p, 0, VIEW_W);
      return;
    }
    const half = VIEW_W / 2;
    this.look(this.plat, { ...v, me: 0 }, d, p, 0, half);
    this.look(this.other, { ...v, me: 1 }, d, p, half, half);
    const c = v.c;
    c.fillStyle = PAL.ink;
    c.fillRect(half - 4, 0, 8, VIEW_H);
    for (const i of [0, 1] as const) {
      panel(c, half / 2 + i * half - 78, 12, 156, 34, { kind: 'paper', r: 10 });
      text(c, i ? 'ヅレの画面' : 'ミチの画面', half / 2 + i * half, 29.5, { size: 18, font: 'head', align: 'center', base: 'middle', color: i ? PAL.zureD : PAL.michiD });
    }
  }
  /** 盤面を、画面の x から幅 w の所に描く */
  private look(plat: PlatView, v: View, d: StageShot, p: ReelPlay, x: number, w: number): void {
    const c = v.c;
    const z = d.zoom ?? 1;
    plat.hud = false;
    c.save();
    if (z > 1 || w < VIEW_W) {
      c.beginPath();
      c.rect(x, 0, w, VIEW_H);
      c.clip();
      const mid = this.mids.get(plat);
      const [mx, my] = mid ?? [VIEW_W / 2, VIEW_H / 2];
      c.translate(x + w / 2, VIEW_H / 2);
      c.scale(z, z);
      c.translate(-mx, -my);
    }
    plat.draw(v, p.s, p.prev);
    c.restore();
    // 次のコマで中心に置く所。2人のまん中を、画面の外が映らない範囲で追う
    const k = plat.ctx!;
    const [a, b] = ([0, 1] as const).map((i) => [k.sx(k.at[i].x + p.s.h[i].w / 2), k.sy(k.at[i].y + p.s.h[i].h / 2)]);
    const to = [clamp((a[0] + b[0]) / 2, w / 2 / z, VIEW_W - w / 2 / z), clamp((a[1] + b[1]) / 2 - 6, VIEW_H / 2 / z, VIEW_H - VIEW_H / 2 / z)];
    const old = this.mids.get(plat);
    const e = 1 - Math.exp(-v.dt * 6);
    this.mids.set(plat, old ? [old[0] + (to[0] - old[0]) * e, old[1] + (to[1] - old[1]) * e] : [to[0], to[1]]);
  }
  /** 字幕 */
  private words(v: View, d: ReelShot, f: number): void {
    const c = v.c;
    let i = d.say.length - 1;
    while (i > 0 && d.say[i][0] > f) i--;
    const [at, s] = d.say[i];
    const k = smooth(clamp((f - Math.max(at, d.from + (i ? 0 : 10))) / 12, 0, 1));
    if (k <= 0) return;
    const o = { size: 27, font: 'head', align: 'center', base: 'middle', color: PAL.ink } as const;
    const w = Math.min(560, textWidth(c, s, o)) + 48;
    c.save();
    c.translate(VIEW_W / 2, (d.y ?? VIEW_H - 40) + (1 - k) * 26);
    c.globalAlpha = k;
    panel(c, -w / 2, -23, w, 46, { kind: 'paper', r: 14 });
    text(c, s, 0, 1, { ...o, max: 560 });
    c.restore();
  }
  /** 最後の1枚。題名の絵に、どんなゲームかを一言 */
  private last(v: View): void {
    const c = v.c;
    cover(v);
    const k = smooth(clamp(this.endT / 0.25, 0, 1));
    c.save();
    c.globalAlpha = k;
    panel(c, VIEW_W / 2 - 215, 312, 430, 116, { kind: 'paper', r: 18 });
    text(c, `アクション${CHAPTERS.reduce((a, q) => a + stagesOf(q.ch).length, 0)}ステージと、縁日と、無限塔`, VIEW_W / 2, 346, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.michiD, max: 390 });
    text(c, '2人専用。通話しながら、ブラウザだけで', VIEW_W / 2, 388, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.ink, max: 390 });
    c.restore();
    if (this.endT < OPEN / 60) wipe(c, 1 + (this.endT * 60 + v.a) / OPEN);
  }
}

/** すみの小さな札。right なら x は右はし。戻り値は札の右はし */
function tag(v: View, s: string, x: number, y: number, right: 0 | 1, size = right ? 14 : 18): number {
  const c = v.c;
  const o = { size, base: 'middle', color: PAL.paperL, ...(size > 14 ? { font: 'head' as const } : {}) } as const;
  const w = textWidth(c, s, o) + 26;
  const h = size + 14;
  const X = right ? x - w : x;
  panel(c, X, y, w, h, { kind: 'dark', r: 10, alpha: 0.78 });
  text(c, s, X + w / 2, y + h / 2 + 0.5, { ...o, align: 'center' });
  return X + w;
}
