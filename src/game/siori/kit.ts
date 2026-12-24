// しおり: 縁ごとの「できる動き」の一覧と、その見本の書き方。
//
// ■ 見本(Show)の書き方
//   map   見本の小部屋。STAGE.md と同じ文字の地図。14×8 タイルが標準(大きい体の見本は 20×11 まで)。下と左右の端は # でふさぐ
//         1 と 2 が出発点。灯籠もゴールも要らない
//   play  [ミチの操作, ヅレの操作]。「キーとフレーム数」を空白で並べる。60フレームで1秒
//           →30     右を30フレーム押す        →A12    右とAを一緒に12フレーム
//           .20     何もせず20フレーム待つ     Q2      『せーの!』の合図
//           .20@9,3 マウスを、地図の (列9, 行3) へ動かしながら待つ。小数も書ける
//           C4@9,3  そこを左クリック(C にマウスの狙いが付く)
//         書き終わった後は、何も押さない
//   sec   見本の長さ(秒)。終わると、はじめからくり返す。3〜7秒くらい。最後に0.7秒ほど、結果が見える間を残す
//   ok    この動きが本当に起きたか。見本のどこかで1回でも真になればよい(tests/siori.test.ts と tools/siori.ts が確かめる)
import { aimBits, farBits, makePad } from '../../core/pad.ts';
import { clone } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx } from '../../core/types.ts';
import { getLevel, registerMaker } from '../../plat/level.ts';
import type { EntDef, Rules, StageDef, TileDef } from '../../plat/level.ts';
import type { PlatState } from '../../plat/state.ts';
import { initPlat, stepPlat } from '../../plat/step.ts';
import { T } from '../../plat/consts.ts';

export interface Show {
  map: string;
  ents?: Record<string, EntDef>;
  tiles?: Record<string, TileDef>;
  /** 縁の設定。省くとページの rules */
  rules?: Rules;
  /** 区画の opt */
  opt?: Record<string, any>;
  play: [string, string];
  sec: number;
  ok: (s: PlatState) => boolean;
  /** 始まりの盤面を直す(爆弾を持たせておく、など) */
  from?: (s: PlatState) => void;
  /** 失敗を見せる見本(やられてよい) */
  die?: 1;
  /** 映す範囲 [列, 行, 幅](タイル)。省くと、地図いっぱい */
  view?: [number, number, number];
}
export interface Move {
  /** 押すキー。A B C ← → ↑ ↓ は、いまの操作のキーの絵になる(Q は『せーの!』、E は縁の力をキーで使うとき。クリックと働きが違う所だけ)。例 '↓+B' 'B 長押し' */
  keys: string;
  /** 短い名前(8字くらいまで) */
  name: string;
  /** 説明(1行20字くらい。2行まで)。中の A B C と矢印は、いまのキーの名前に変わる(「B で受ける」→「Fで受ける」) */
  say: string;
  /** この縁を持っていても、いまの区画では使えないことがある動き(例 力まわし、提灯)。r=縁の設定 opt=区画の設定 */
  when?: (r: Rules, opt: Record<string, any>) => boolean;
  show: Show;
}
export interface Page {
  /** 番号の頭になる名前(英小文字) */
  id: string;
  /** 札の一文字 */
  kan: string;
  name: string;
  /** どの章の縁か。0=いつでもできる動き */
  ch: number;
  theme: string;
  rules: Rules;
  /** いまの区画の縁に、このページが当てはまるか */
  match: (r: Rules) => boolean;
  moves: Move[];
}

// ── 見本の小部屋を、ステージとして作る ──
const PAGES = new Map<string, Page>();
export function addPage(p: Page): Page {
  PAGES.set(p.id, p);
  return p;
}
/** 章の順に、全部のページ */
export const pagesAll = (): Page[] => [...PAGES.values()].sort((a, b) => a.ch - b.ch);
export const showId = (p: Page, i: number): string => `siori:${p.id}:${i}`;
registerMaker('siori:', (id): StageDef => {
  const [, page, n] = id.split(':');
  const p = PAGES.get(page)!;
  const s = p.moves[Number(n)].show;
  const rows = s.map.replace(/^\n+|\n\s*$/g, '').split('\n');
  const W = Math.max(...rows.map((r) => r.trimEnd().length));
  const H = rows.length;
  // 16:9 で、地図の外が映らない、いちばん広い範囲
  const w = s.view?.[2] ?? Math.min(W, (H * 16) / 9);
  const h = (w * 9) / 16;
  const [x, y] = s.view ?? [(W - w) / 2, H - h];
  return {
    id, ch: -1, name: '', theme: p.theme, music: '', rules: s.rules ?? p.rules,
    sections: [{ map: s.map, ents: s.ents, tiles: s.tiles, opt: s.opt, cam: [x, y, w, h], zoom: 3 }],
  };
});

// ── 操作の台本 ──
const BIT: Record<string, number> = { '←': BTN.LEFT, '→': BTN.RIGHT, '↑': BTN.UP, '↓': BTN.DOWN, A: BTN.A, B: BTN.B, C: BTN.C, Q: BTN.CALL, '.': 0 };
interface Beat { w: number; at: [number, number] | null }
export function script(text: string): Beat[] {
  const out: Beat[] = [];
  let from: [number, number] | null = null;
  for (const q of text.trim().split(/\s+/)) {
    if (!q) continue;
    const m = /^([←→↑↓ABCQ.]+)(\d+)(?:@(-?[\d.]+),(-?[\d.]+))?$/.exec(q);
    if (!m) throw new Error(`しおりの操作 '${q}' が読めない`);
    let w = 0;
    for (const c of m[1]) w |= BIT[c];
    const n = Number(m[2]);
    const to: [number, number] | null = m[3] ? [Number(m[3]), Number(m[4])] : from;
    for (let i = 1; i <= n; i++) {
      const k = Math.min(1, i / Math.min(n, 20));
      const e = k * k * (3 - 2 * k);
      const a = from ?? to;
      out.push({ w, at: to && a ? [a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e] : null });
    }
    from = to;
  }
  return out;
}

const NOFX: Fx = () => {};
/** 見本の盤面を、台本どおりに進める(絵は出さない) */
export class Play {
  s: PlatState;
  prev: PlatState;
  f = 0;
  /** いま押しているキー [ミチ, ヅレ] */
  held: [number, number] = [0, 0];
  /** マウスで狙っている所(世界座標)と、その人 */
  mouse: { x: number; y: number; who: 0 | 1 } | null = null;
  /** 『せーの!』の合図が始まったフレーム(-1=なし) */
  call = -1;
  readonly len: number;
  private beats: [Beat[], Beat[]];
  private word: [number, number] = [0, 0];
  private tail: [number, number] = [0, 0];
  constructor(p: Page, i: number) {
    const m = p.moves[i].show;
    const id = showId(p, i);
    getLevel(id);
    this.s = initPlat(id, 5);
    m.from?.(this.s);
    this.prev = clone(this.s);
    this.beats = [script(m.play[0]), script(m.play[1])];
    this.len = Math.round(m.sec * 60);
  }
  step(fx: Fx = NOFX): void {
    this.prev = clone(this.s);
    const w: [number, number] = [0, 0];
    for (const i of [0, 1] as const) {
      const list = this.beats[i];
      const b = list[this.f] ?? { w: 0, at: list.at(-1)?.at ?? null };
      this.held[i] = b.w;
      w[i] = b.w;
      if (b.w & BTN.CALL && this.call < 0) this.call = this.f;
      if (!b.at) continue;
      const x = b.at[0] * T;
      const y = b.at[1] * T;
      if (i === 0 || !this.beats[0][0]?.at) this.mouse = { x, y, who: i };
      if (b.w & BTN.C) this.tail[i] = 6;
      else if (this.tail[i] > 0) this.tail[i]--;
      if (this.tail[i] <= 0) continue;
      const h = this.s.h[i];
      const dx = x - (h.x + h.w / 2);
      const dy = y - (h.y + h.h * 0.4);
      w[i] |= aimBits(Math.atan2(dy, dx)) | farBits(Math.sqrt(dx * dx + dy * dy));
    }
    stepPlat(this.s, [makePad(w[0], this.word[0]), makePad(w[1], this.word[1])], fx);
    this.word = w;
    this.f++;
  }
}
