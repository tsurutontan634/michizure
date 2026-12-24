// 序章の自動操作
import type { SecSolve } from '../../plat/bot.ts';
import { SOLVE as s1 } from './ch00/1.ts';
import { SOLVE as s2 } from './ch00/2.ts';

export const SOLVE: Record<string, SecSolve[]> = { '0-1': s1, '0-2': s2 };
