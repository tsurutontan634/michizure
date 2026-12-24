// 4章 重さの縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch04/1.ts';
import { SOLVE as s2 } from './ch04/2.ts';
import { SOLVE as s3 } from './ch04/3.ts';
import { SOLVE as s4 } from './ch04/4.ts';
import { SOLVE as s5 } from './ch04/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '4-1': s1, '4-2': s2, '4-3': s3, '4-4': s4, '4-5': s5 };
