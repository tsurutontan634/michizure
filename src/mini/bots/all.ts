// 検証用: ミニゲームの自動操作。ゲーム本体には入れない。
import type { MiniBots } from './types.ts';
import { bots as mochi } from './mochi.ts';
import { bots as sankyaku } from './sankyaku.ts';
import { bots as kawa } from './kawa.ts';
import { bots as sensha } from './sensha.ts';
import { bots as haori } from './haori.ts';
import { bots as taiko } from './taiko.ts';
import { bots as tsuna } from './tsuna.ts';
import { bots as daruma } from './daruma.ts';

export const BOTS: Record<string, MiniBots> = { mochi, sankyaku, kawa, sensha, haori, taiko, tsuna, daruma };
