// 8章 穴の縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch08/1.ts';
import { SOLVE as s2 } from './ch08/2.ts';
import { SOLVE as s3 } from './ch08/3.ts';
import { SOLVE as s4 } from './ch08/4.ts';
import { SOLVE as s5 } from './ch08/5.ts';

export const SOLVE: Record<string, SecSolve[]> = { '8-1': s1, '8-2': s2, '8-3': s3, '8-4': s4, '8-5': s5 };
