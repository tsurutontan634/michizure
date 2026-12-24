// 縁日「てんてこ屋台」の自動操作。見えている盤面(反応の遅れの分だけ古い)から、気づいた仕事をひとつずつ片づける。
import { think } from '../yatai/auto.ts';
import type { Skill } from '../yatai/auto.ts';
import type { MiniBot, MiniBots } from './types.ts';

const make = (k: Skill): MiniBot => (s, who, f, mem, rnd) => think(s, who, f, mem, rnd, k);
const good = make({ think: 10, look: 8, toss: 0.75, slip: 0.0005, ahead: 1 });
const fair = make({ think: 30, look: 30, toss: 0.4, slip: 0.003, ahead: 0.3 });
const poor = make({ think: 70, look: 80, toss: 0.25, slip: 0.008, ahead: 0 });
/** 棒立ちの相方の分まで、1人で走りまわる */
const solo = make({ think: 10, look: 8, toss: 0, slip: 0.0005, ahead: 0, roam: true });
const none: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [good, good],
  普通: [fair, fair],
  下手: [poor, poor],
  片方棒立ち: [solo, none],
  片方棒立ち逆: [none, solo],
};
