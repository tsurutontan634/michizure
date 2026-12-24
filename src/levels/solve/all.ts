// 検証用: 全ステージの「クリアできる自動操作」。ゲーム本体には入れない。
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as c0 } from './ch00.ts';

export const SOLVES: Record<string, SecSolve[]> = { ...c0 };
