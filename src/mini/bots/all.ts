// ミニゲームの自動操作。検証と、「1人でためす」の機械の相方に使う。
import type { MiniBots } from './types.ts';
import { bots as mochi } from './mochi.ts';
import { bots as sankyaku } from './sankyaku.ts';
import { bots as kawa } from './kawa.ts';
import { bots as sensha } from './sensha.ts';
import { bots as haori } from './haori.ts';
import { bots as taiko } from './taiko.ts';
import { bots as oboe } from './oboe.ts';
import { bots as yatai } from './yatai.ts';
import { bots as shateki } from './shateki.ts';
import { bots as tsuna } from './tsuna.ts';
import { bots as daruma } from './daruma.ts';
import { bots as hane } from './hane.ts';
import { bots as tanuki } from './tanuki.ts';

export const BOTS: Record<string, MiniBots> = { mochi, sankyaku, kawa, sensha, haori, taiko, oboe, yatai, shateki, tsuna, daruma, hane, tanuki };
