// 7章 荷の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch07/1.ts';
import { SOLVE as s2 } from './ch07/2.ts';
import { SOLVE as s3 } from './ch07/3.ts';
import { SOLVE as s4 } from './ch07/4.ts';
import { SOLVE as s5 } from './ch07/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '7-1': s1, '7-2': s2, '7-3': s3, '7-4': s4, '7-5': s5 };
