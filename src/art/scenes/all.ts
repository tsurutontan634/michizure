// 情景の一覧。theme.bgKey の名前で引く。
import type { Scene } from './types.ts';
import { scene as hane } from './hane.ts';
import { scene as ji } from './ji.ts';
import { scene as keidai } from './keidai.ts';
import { scene as me } from './me.ts';
import { scene as nawa } from './nawa.ts';
import { scene as omosa } from './omosa.ts';
import { scene as tenchi } from './tenchi.ts';

export const SCENES: Record<string, Scene> = { keidai, hane, nawa, me, omosa, ji, tenchi };
