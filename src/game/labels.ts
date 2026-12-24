// 画面に出すキーの名前。使っている機器・割り当ての変更・1台で2人のときで変わる。
import { KEYS_ONE, KEYS_P0, KEYS_P1, keyName, keysFor } from './input.ts';
import type { Action, KeyMap } from './input.ts';

const ID = {
  A: 'a', B: 'b', C: 'c', UP: 'up', DOWN: 'down', LEFT: 'left', RIGHT: 'right', START: 'start', CALL: 'call', E1: 'e1', E2: 'e2', E3: 'e3', E4: 'e4',
} as const satisfies Record<string, Action>;
export type KeyId = keyof typeof ID;
export type Labels = Record<KeyId, string>;
export type Kind = 'key' | 'pad' | 'mouse';
/** マウスのボタン(keycap が絵で描く) */
export const CLICK = { L: '左クリック', R: '右クリック' } as const;

const IDS = Object.keys(ID) as KeyId[];
const PAD: Labels = { A: 'Ⓐ', B: 'Ⓧ', C: 'Ⓨ', UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→', START: 'START', CALL: 'LB', E1: 'SELECT', E2: 'L3', E3: 'R3', E4: '' };
const names = (map: KeyMap, custom?: Record<string, string[]>): Labels => {
  const o = {} as Labels;
  for (const k of IDS) {
    const code = keysFor(map, custom, ID[k])[0];
    o[k] = code ? keyName(code) : '';
  }
  return o;
};

/** 画面全体で使う名前。1台で2人のときは「G|/」のように2人分を並べる(keycap が2つのキーとして描く) */
export const labels: Labels = names(KEYS_ONE);
/** 主役 [ミチ, ヅレ] を動かす人が使う名前 */
export const each: [Labels, Labels] = [labels, labels];

/** 1台で2人のときの、キーボードでの名前 [ミチ, ヅレ] */
export const pairNames = (): [Labels, Labels] => [names(KEYS_P0), names(KEYS_P1)];

/** キーとマウスのどちらを使うか、まだ分からない人への案内に、キーと並べて出すマウスのボタン。決まっていれば空 */
export const also: Partial<Record<KeyId, string>> = {};
export function offerMouse(on: boolean): void {
  if (on) Object.assign(also, { B: CLICK.R, C: CLICK.L });
  else delete also.B, delete also.C;
}

const plain: [string, string] = [labels.C, labels.C];
/**
 * 縁の力の、マウスではない方のキーの名前。
 * キーの C とクリックで働きが違う所(穴の縁: キーだけなら相方の足もとへ自動で撃つ)に使う。i を省くと、1台で2人のとき2人分
 */
export const keyC = (i?: number): string => (i === 0 || i === 1 ? plain[i] : plain[0] === plain[1] ? plain[0] : `${plain[0]}|${plain[1]}`);

/** 毎フレーム呼ぶ。kinds は、1台で2人なら2人分の [機器, 機器]、そうでなければ自分の1つだけ */
export function useLabels(kinds: readonly Kind[], custom?: Record<string, string[]>): void {
  const of = (kind: Kind, map: KeyMap, cus?: Record<string, string[]>): Labels => {
    if (kind === 'pad') return PAD;
    const n = names(map, cus);
    return kind === 'mouse' ? { ...n, B: CLICK.R, C: CLICK.L } : n;
  };
  const c = (kind: Kind, map: KeyMap, cus?: Record<string, string[]>): string => (kind === 'pad' ? PAD.C : names(map, cus).C);
  if (kinds.length < 2) {
    plain[0] = plain[1] = c(kinds[0], KEYS_ONE, custom);
    Object.assign(labels, of(kinds[0], KEYS_ONE, custom));
    each[0] = each[1] = labels;
    return;
  }
  plain[0] = c(kinds[0], KEYS_P0);
  plain[1] = c(kinds[1], KEYS_P1);
  each[0] = of(kinds[0], KEYS_P0);
  each[1] = of(kinds[1], KEYS_P1);
  for (const k of IDS) {
    const [a, b] = [each[0][k], each[1][k]];
    labels[k] = a && b && a !== b ? `${a}|${b}` : a || b;
  }
}

const ARROW: Record<string, KeyId> = { '←': 'LEFT', '→': 'RIGHT', '↑': 'UP', '↓': 'DOWN' };
/** 定義に書いた A B C と矢印を、いまの操作機器での名前にする。i を渡すと、その主役を動かす人の名前 */
export const keyOf = (s: string, i?: number): string => {
  const id = s === 'A' || s === 'B' || s === 'C' ? s : ARROW[s];
  return id ? (i === 0 || i === 1 ? each[i] : labels)[id] : s;
};

/** 文の中に1文字だけで立っている A B C と矢印を切り分ける。「C で降りる」→ [['C'], ' で降りる']。キーの所だけ配列になる */
export function withKeys(s: string): (string | [string])[] {
  const out: (string | [string])[] = [];
  let at = 0;
  const word = (c: string | undefined): boolean => !!c && /[A-Za-z0-9]/.test(c);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!'←→↑↓'.includes(c) && !('ABC'.includes(c) && !word(s[i - 1]) && !word(s[i + 1]))) continue;
    if (i > at) out.push(s.slice(at, i));
    out.push([keyOf(c)]);
    at = i + 1;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}
/** 同じことを、字だけで(ふきだしの中など、キーの絵を混ぜられない所) */
export const keyText = (s: string): string =>
  withKeys(s).map((q) => (typeof q === 'string' ? q : '←→↑↓'.includes(q[0]) ? q[0] : `「${q[0].replace('|', '・')}」`)).join('');
