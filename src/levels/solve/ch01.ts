// 1章 跳ねの縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch01/1.ts';
import { SOLVE as s2 } from './ch01/2.ts';
import { SOLVE as s3 } from './ch01/3.ts';
import { SOLVE as s4 } from './ch01/4.ts';
import { SOLVE as s5 } from './ch01/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '1-1': s1, '1-2': s2, '1-3': s3, '1-4': s4, '1-5': s5 };
