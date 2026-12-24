// 縁日「ふたり射的」の自動操作。手つきは shateki/hand.ts(自分の軸だけを合わせ、相方は遅れた画面で見る)
import { GOOD, hand } from '../shateki/hand.ts';
import type { MiniBot, MiniBots } from './types.ts';

const good: MiniBot = hand(GOOD);
const fair: MiniBot = hand({ err: 0.13, think: 14, talk: 34, mis: 0.16, rash: 0.14, wait: 10, sd: 6, blind: 0.25, care: 0.27 });
const poor: MiniBot = hand({ err: 0.28, think: 34, talk: 62, mis: 0.34, rash: 0.4, wait: 17, sd: 13, blind: 0.6, care: 0.36 });
const naughty: MiniBot = hand({ err: 0.13, think: 14, talk: 34, mis: 0.16, rash: 0.14, wait: 10, sd: 6, blind: 0.25, care: 0.27, elbow: 0.02 });
const none: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [good, good],
  普通: [fair, fair],
  下手: [poor, poor],
  片方棒立ち: [fair, none],
  'ひじ打ち合戦': [naughty, naughty],
  '棒立ちの相方とひじ打ち': [naughty, none],
  '上手と下手': [good, poor],
};
