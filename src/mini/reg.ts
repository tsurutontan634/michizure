// 縁日のミニゲームの登録簿
import type { Mode, ModeResult } from '../core/types.ts';

/** 役が2つに分かれるゲームの、役ひとつ */
export interface MiniRole {
  /** 役の名前(「つき手」など) */
  name: string;
  /** その役のキーと働き */
  keys: [string, string][];
}
export interface MiniDef {
  id: string;
  /** 一覧に出す名前(「餅つき」など) */
  name: string;
  /** 題名(「ぺったん阿吽」など)。遊び方の画面に添える */
  title?: string;
  kind: 'coop' | 'vs';
  /** 遊び方。1〜2行。いちばん大事な決まりだけ */
  how: string[];
  /** 使うキーと働き。[キー, 働き]。キーは ← → ↑ ↓ A B C の文字で書く。役が分かれるゲームでは roles に書き、ここは空にする */
  keys: [string, string][];
  /** 役が分かれるゲーム。roles[0] が先の役。だれが先かは init の first(遊ぶたびに交代する) */
  roles?: [MiniRole, MiniRole];
  /** 記録の単位(点・秒など) */
  unit: string;
  /** 小さいほど良い記録(秒など) */
  low?: boolean;
  /** 記録の書き方。省くと「点数+単位」 */
  fmt?(score: number): string;
  /**
   * 遊び方の画面の、動く見本。本物の盤面を自動操作で動かして見せる(音は出ない)。
   * play は、いまの盤面を見て、その人が押すボタンのビットを返す。上手に遊んでいる所が見えるように書く。
   * from で、見せたい場面まで盤面を進めておける。sec 秒で最初に戻る(省くと9秒)
   */
  demo?: { sec?: number; from?(s: any): void; play(s: any, who: 0 | 1, f: number): number };
  /** 相方にしか見えない物を声で聞くゲーム。機械の相方と試すときは、両方の画面を見せる */
  tell?: boolean;
  /** 一覧の札の絵。(0,0) を中心に、半径 r の丸に収める */
  icon?(c: CanvasRenderingContext2D, r: number, t: number): void;
  /** 結果の賞。1人2つまで */
  awards?(r: ModeResult): { who: 0 | 1; name: string; why: string }[];
  mode: Mode<any, MiniArg>;
}
/** 本番を始めるときに渡すもの。first = 先の役(roles[0])をやる人 */
export interface MiniArg {
  first: 0 | 1;
}
export const MINIS: MiniDef[] = [];
export function registerMini(d: MiniDef): void {
  MINIS.push(d);
}
export const miniOf = (id: string): MiniDef | undefined => MINIS.find((m) => m.id === id);
export const fmtScore = (d: MiniDef | undefined, n: number): string => d?.fmt?.(n) ?? `${n}${d?.unit ?? ''}`;
