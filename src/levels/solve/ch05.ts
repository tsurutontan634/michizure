// 5章 磁の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch05/1.ts';
import { SOLVE as s2 } from './ch05/2.ts';
import { SOLVE as s3 } from './ch05/3.ts';
import { SOLVE as s4 } from './ch05/4.ts';
import { SOLVE as s5 } from './ch05/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '5-1': s1, '5-2': s2, '5-3': s3, '5-4': s4, '5-5': s5 };
