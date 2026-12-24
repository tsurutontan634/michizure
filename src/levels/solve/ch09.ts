// 9章 体の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch09/1.ts';
import { SOLVE as s2 } from './ch09/2.ts';
import { SOLVE as s3 } from './ch09/3.ts';
import { SOLVE as s4 } from './ch09/4.ts';

export const SOLVE: Record<string, SecSolve[]> = { '9-1': s1, '9-2': s2, '9-3': s3, '9-4': s4 };
