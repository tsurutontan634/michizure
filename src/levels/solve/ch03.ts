// 3章 目の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch03/1.ts';
import { SOLVE as s2 } from './ch03/2.ts';
import { SOLVE as s3 } from './ch03/3.ts';
import { SOLVE as s4 } from './ch03/4.ts';
import { SOLVE as s5 } from './ch03/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '3-1': s1, '3-2': s2, '3-3': s3, '3-4': s4, '3-5': s5 };
