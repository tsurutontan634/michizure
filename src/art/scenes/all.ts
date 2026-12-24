// 情景の一覧。theme.bgKey の名前で引く。
import type { Scene } from './types.ts';
import { scene as hane } from './hane.ts';
import { scene as keidai } from './keidai.ts';

export const SCENES: Record<string, Scene> = { keidai, hane };
