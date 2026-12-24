// 終章 結びの縁の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch10/1.ts';
import { SOLVE as s2 } from './ch10/2.ts';
import { SOLVE as s3 } from './ch10/3.ts';
import { SOLVE as s4 } from './ch10/4.ts';

export const SOLVE: Record<string, SecSolve[]> = { '10-1': s1, '10-2': s2, '10-3': s3, '10-4': s4 };
