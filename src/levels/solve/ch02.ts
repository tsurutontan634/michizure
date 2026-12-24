// 2章 縄の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch02/1.ts';
import { SOLVE as s2 } from './ch02/2.ts';
import { SOLVE as s3 } from './ch02/3.ts';
import { SOLVE as s4 } from './ch02/4.ts';
import { SOLVE as s5 } from './ch02/5.ts';
import { SOLVE as s6 } from './ch02/6.ts';

export const SOLVE: Record<string, SecSolve[]> = { '2-1': s1, '2-2': s2, '2-3': s3, '2-4': s4, '2-5': s5, '2-6': s6 };
