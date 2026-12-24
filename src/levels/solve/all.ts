// 検証用: 全ステージの「クリアできる自動操作」。ゲーム本体には入れない。
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as c0 } from './ch00.ts';
import { SOLVE as c1 } from './ch01.ts';
import { SOLVE as c2 } from './ch02.ts';
import { SOLVE as c3 } from './ch03.ts';
import { SOLVE as c4 } from './ch04.ts';
import { SOLVE as c5 } from './ch05.ts';
import { SOLVE as c6 } from './ch06.ts';
import { SOLVE as c7 } from './ch07.ts';
import { SOLVE as c8 } from './ch08.ts';
import { SOLVE as c9 } from './ch09.ts';
import { SOLVE as c10 } from './ch10.ts';
import { SOLVE as c11 } from './ch11.ts';

export const SOLVES: Record<string, SecSolve[]> = { ...c0, ...c1, ...c2, ...c3, ...c4, ...c5, ...c6, ...c7, ...c8, ...c9, ...c10, ...c11 };
