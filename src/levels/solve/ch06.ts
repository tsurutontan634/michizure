// 6章 天地の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch06/1.ts';
import { SOLVE as s2 } from './ch06/2.ts';
import { SOLVE as s3 } from './ch06/3.ts';
import { SOLVE as s4 } from './ch06/4.ts';
import { SOLVE as s5 } from './ch06/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '6-1': s1, '6-2': s2, '6-3': s3, '6-4': s4, '6-5': s5 };
