// はじめての人への、キーの案内。盤面は読むだけで、画面にしか出さない。
//  ・lesson: いま使うキーを自分の主役の頭の上に出す。押すと絵のキーもへこみ、できたら消える。覚えたことは端末に残し、次からは出さない
//  ・keyBar: キーの一覧。立ち止まっているとき・一時停止・部屋で待っている間に出す
import { BTN, VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { clamp, smooth } from '../core/dmath.ts';
import { drawFace } from '../art/hero.ts';
import { PAL, fade } from '../art/ink.ts';
import { hint, keyWidth, keycap, panel, text, textWidth } from '../art/ui.ts';
import type { HintItem } from '../art/ui.ts';
import type { LookCtx } from '../plat/look.ts';
import type { Ent } from '../plat/state.ts';
import { chapterOf, stagesOf } from './chapters.ts';
import { each } from './labels.ts';
import type { KeyId, Labels } from './labels.ts';
import type { World } from './world.ts';

type Who = 0 | 1;
interface Look { k: LookCtx; i: Who; held: number; call: boolean }
interface Lesson {
  id: string;
  keys: readonly KeyId[] | ((q: Look) => readonly KeyId[]);
  say: string;
  /** いま出してよいか(省略=いつでも) */
  when?: (q: Look) => boolean;
  done: (q: Look) => boolean;
}

const BIT: Record<KeyId, number> = { A: BTN.A, B: BTN.B, C: BTN.C, UP: BTN.UP, DOWN: BTN.DOWN, LEFT: BTN.LEFT, RIGHT: BTN.RIGHT, START: BTN.START, CALL: BTN.CALL, E1: 0, E2: 0, E3: 0, E4: 0 };
const hero = (q: Look) => q.k.s.h[q.i];
const tug = (q: Look): Ent | undefined => q.k.s.e.find((e) => e.t === 'tug' && !e.cut);
/** つかんでいる房。0=左 1=右 -1=つかんでいない */
const side = (q: Look): number => tug(q)?.own.indexOf(q.i) ?? -1;
const nearTug = (q: Look): boolean => {
  const e = tug(q);
  const x = hero(q).x + hero(q).w / 2;
  return !!e && x > e.x - 130 && x < e.x + e.w + 130;
};
const nearLoad = (q: Look): boolean => {
  const h = hero(q);
  return h.hold < 0 && q.k.s.e.some((e) => e.carry && !e.off && !e.gone && !e.held && Math.abs(e.x + e.w / 2 - h.x - h.w / 2) < 90 && Math.abs(e.y + e.h / 2 - h.y - h.h / 2) < 70);
};

/** 序章の案内。「ステージ/区画の番号」ごとに、上から順に1つずつ */
const LESSONS: Record<string, readonly Lesson[]> = {
  '0-1/0': [
    { id: 'walk', keys: ['LEFT', 'RIGHT'], say: '歩く', done: (q) => q.k.s.st.dist[q.i] > 110 },
    { id: 'jump', keys: ['A'], say: '跳ぶ。長く押すと高い', done: (q) => q.k.s.st.jumps[q.i] > 0 },
  ],
  '0-1/3': [{ id: 'call', keys: ['CALL'], say: '『せーの!』の合図', done: (q) => q.call }],
  '0-1/4': [
    { id: 'tug', keys: ['B'], say: '押したまま、房をつかむ', when: nearTug, done: (q) => side(q) >= 0 },
    { id: 'pull', keys: (q) => (side(q) === 1 ? ['RIGHT'] : ['LEFT']), say: 'つかんだまま、引け!', when: (q) => side(q) >= 0, done: (q) => !tug(q) },
  ],
  '0-2/2': [
    { id: 'hold', keys: ['B'], say: '持つ', when: nearLoad, done: (q) => hero(q).hold >= 0 },
    { id: 'throw', keys: ['B'], say: '投げる', when: (q) => hero(q).hold >= 0, done: (q) => hero(q).act === 'throw' },
  ],
};
/** 1章からは、その章の力を1つずつ。頭の上の案内を自前で持つ章(区画の opt.teach)には出さない */
const auto = new Map<number, readonly Lesson[]>();
function lessonsOf(id: string, ch: number, sec: number): readonly Lesson[] {
  if (ch < 1 || ch > 9) return LESSONS[`${id}/${sec}`] ?? [];
  let l = auto.get(ch);
  if (!l) {
    const own = stagesOf(ch).some((d) => d.sections.some((s) => s.opt?.teach));
    l = own ? [] : chapterOf(ch).ability.map(([key, say]) => ({ id: `${ch}${key}`, keys: [key as KeyId], say, done: (q: Look) => (q.held & BIT[key as KeyId]) !== 0 }));
    auto.set(ch, l);
  }
  return l;
}

/** low: 札を足の側に出す(頭の側には、看板や灯籠があることが多い) */
interface Slot { l: Lesson | null; t: number; ok: number; still: number; low: boolean }
const slot = (): Slot => ({ l: null, t: 0, ok: -1, still: 0, low: true });
/** 出している札の範囲(画面座標)。1台で2人のとき、2枚が重ならないようにする */
interface Box { x: number; y: number; w: number }
/** 何秒立ち止まったら、キーの一覧を出すか */
const STILL = 9;

export class Coach {
  /** 覚えたこと [ミチの人, ヅレの人] */
  private known: [Set<string>, Set<string>];
  private learn: (id: string) => void;
  private at: [Slot, Slot] = [slot(), slot()];
  private bar = 0;
  private box: Box | null = null;
  /** known は端末に残っている、もう覚えたこと。省略すると1台で2人(2人が別々に覚え、端末には残さない) */
  constructor(known?: Iterable<string>, learn: (id: string) => void = () => {}) {
    const mine = new Set(known);
    this.known = [mine, known ? mine : new Set()];
    this.learn = learn;
  }
  /** 場面が変わったら、出しかけのものを捨てる */
  reset(): void {
    this.at = [slot(), slot()];
    this.bar = 0;
  }

  /** low: 画面の下に、ほかの一言が出ている */
  draw(v: View, w: World, k: LookCtx, id: string, ch: number, end: boolean, low: boolean): void {
    const { s } = k;
    const quiet = end || !!s.dead || !!w.pause || !!w.wipe;
    const who: Who[] = v.me < 0 ? [0, 1] : [v.me as Who];
    this.box = null;
    for (const i of who) {
      const q = this.at[i];
      q.still = w.p[i] || quiet || w.call ? 0 : q.still + v.dt;
      if (!s.rules.robo) this.lesson(v, { k, i, held: w.p[i], call: !!w.call }, q, lessonsOf(id, ch, s.sec), quiet);
    }
    const on = !low && who.every((i) => this.at[i].still > STILL && !this.at[i].l);
    this.bar = clamp(this.bar + (on ? v.dt : -v.dt * 2) * 3, 0, 1);
    if (this.bar > 0) keyBar(v, w, VIEW_H - 40, smooth(this.bar), true);
  }

  private master(i: Who, id: string): void {
    this.known[i].add(id);
    this.learn(id);
  }
  private lesson(v: View, q: Look, o: Slot, list: readonly Lesson[], quiet: boolean): void {
    const { k, i } = q;
    const h = k.s.h[i];
    if (!o.l) {
      if (quiet) return;
      const next = list.find((l) => !this.known[i].has(l.id));
      if (!next || (next.when && !next.when(q))) return;
      if (next.done(q)) {
        this.master(i, next.id); // 教わる前からできている
        return;
      }
      o.l = next;
      o.t = o.ok < 0 ? -0.5 : -0.25; // ひと呼吸おいてから出す
      o.ok = -1;
    }
    const l = o.l;
    o.t += v.dt;
    if (o.ok < 0) {
      if (l.done(q)) {
        o.ok = 0;
        this.master(i, l.id);
      } else if (!list.includes(l) || (l.when && !l.when(q))) {
        o.l = null; // まだできていないが、いまは出番ではない
        return;
      }
    } else {
      o.ok += v.dt;
      if (o.ok > 0.55) {
        o.l = null;
        return;
      }
    }
    if (o.t <= 0 || quiet || h.gone || h.emo) return;
    const c = v.c;
    const names = each[i];
    const keys = typeof l.keys === 'function' ? l.keys(q) : l.keys;
    const size = 27;
    const gap = 5;
    let kw = 0;
    for (const id of keys) kw += keyWidth(c, names[id], size) + gap;
    const wide = kw + 5 + textWidth(c, l.say, { size: 17, weight: 800 }) + 34;
    const z = k.cam.z;
    const x = clamp(k.sx(k.at[i].x + h.w / 2), wide / 2 + 10, VIEW_W - wide / 2 - 10);
    if (h.on) o.low = h.on !== 3; // 相方の頭に乗っている間は、相方を隠さない
    const top = k.sy(k.at[i].y) - 34;
    const foot = k.sy(k.at[i].y) + h.h * z + 34;
    // 足の側が画面の下の一言や、上の表示にかかるなら、頭の側へ
    const up = h.g === 1 ? !o.low || foot > VIEW_H - 92 : o.low && top > 96;
    let y = clamp(up ? top : foot, 74, VIEW_H - 30);
    const b = this.box;
    if (b && Math.abs(b.y - y) < 44 && Math.abs(b.x - x) < (b.w + wide) / 2 + 6) y = b.y + (up ? -46 : 46);
    this.box = { x, y, w: wide };
    const a = smooth(clamp(o.t / 0.2, 0, 1)) * (o.ok < 0 ? 1 : smooth(clamp((0.55 - o.ok) / 0.2, 0, 1)));
    c.save();
    c.globalAlpha = a;
    c.translate(x, y - (o.ok < 0 ? 0 : o.ok * 16));
    const col = o.ok >= 0 ? PAL.goldL : i ? PAL.zureL : PAL.michiL;
    panel(c, -wide / 2, -20, wide, 40, { kind: 'dark', r: 13 });
    // しっぽ
    c.fillStyle = PAL.ink;
    c.beginPath();
    c.moveTo(-7, up ? 19 : -19);
    c.lineTo(7, up ? 19 : -19);
    c.lineTo(0, up ? 28 : -28);
    c.closePath();
    c.fill();
    let at = -wide / 2 + 15;
    const beat = Math.max(0, Math.sin(v.time * 5)) ** 2;
    for (const id of keys) {
      const down = (q.held & BIT[id]) !== 0;
      at += keycap(c, names[id], at, -1, { size, hot: true, press: down || o.ok >= 0 ? 1 : keys.length > 1 ? 0 : beat * 0.7 }) + gap;
    }
    text(c, l.say, at + 5, 0, { size: 17, weight: 800, base: 'middle', color: col });
    c.restore();
  }
}

/** 効いている縁 → その章 */
const RULE_CH: Record<string, number> = { flip: 1, rope: 2, see: 3, size: 4, mag: 5, sky: 6, bomb: 7, portal: 8, robo: 9 };
/** その場面で使うキー */
function barItems(w: World | null, n: Labels): HintItem[] {
  const sc = w?.scene;
  const rules = sc?.t === 'stage' || sc?.t === 'tower' ? sc.s.rules : {};
  const power = Object.keys(RULE_CH).flatMap((r) => (rules[r] ? chapterOf(RULE_CH[r]).ability : []));
  const of = (key: string): string | undefined => power.find((q) => q[0] === key)?.[1];
  const out: HintItem[] = [[[n.LEFT, n.RIGHT], '歩く'], [n.A, '跳ぶ'], [n.B, of('B') ?? 'つかむ・投げる']];
  const c = of('C') ?? (sc ? '' : '縁の力');
  if (c) out.push([n.C, c]);
  if (sc?.t === 'hub') out.push([n.UP, '入る']);
  out.push([n.CALL, 'せーの!']);
  if (!power.length) out.push([[n.E1, n.E2, n.E3, n.E4].filter(Boolean), 'ひとこと']);
  return out;
}
/** キーの一覧を、横1列で。1台で2人なら2列。y は(いちばん下の列の)中央 */
export function keyBar(v: View, w: World | null, y: number, alpha = 1, box = false): void {
  const c = v.c;
  const two = v.me < 0 && each[0] !== each[1];
  const rows = (two ? [0, 1] : [0]).map((i) => barItems(w, each[i as Who]));
  c.save();
  c.globalAlpha *= alpha;
  rows.forEach((items, i) => {
    const Y = y - (rows.length - 1 - i) * 38;
    const o = { size: 23, color: PAL.paperL, stroke: box ? undefined : fade(PAL.ink, 0.8) };
    const wide = hint(c, items, -9999, 0, o);
    const face = two ? 34 : 0;
    const x = VIEW_W / 2 - (wide + face) / 2;
    if (box) panel(c, x - 18, Y - 18, wide + face + 36, 36, { kind: 'dark', r: 13 });
    if (two) drawFace(c, i as Who, x + 11, Y, 12, 'normal');
    hint(c, items, x + face, Y, o);
  });
  c.restore();
}
