// 縁日のミニゲームの登録簿
import type { Mode } from '../core/types.ts';

export interface MiniDef {
  id: string;
  name: string;
  kind: 'coop' | 'vs';
  /** 一覧に出す短い説明 */
  sub: string;
  /** 遊び方。1行ずつ */
  how: string[];
  /** 使うキーと働き。[キー, 働き]。キーは ← → ↑ ↓ A B C の文字で書く */
  keys: [string, string][];
  /** 記録の単位(点・m・秒など) */
  unit: string;
  mode: Mode;
}
export const MINIS: MiniDef[] = [];
export function registerMini(d: MiniDef): void {
  MINIS.push(d);
}
export const miniOf = (id: string): MiniDef | undefined => MINIS.find((m) => m.id === id);
