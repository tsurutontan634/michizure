// 入力の整数(1フレーム分)と、ゲーム側が読む Pad の相互変換
import { AIM_ON, AIM_SHIFT, AIM_STEPS, BTN, EMOTE_SHIFT, FAR_MAX, FAR_SHIFT, FAR_UNIT } from './types.ts';
import type { Pad } from './types.ts';
import { TAU } from './dmath.ts';

const BUTTONS = 0x1ff; // bit0〜8

export function makePad(word: number, prevWord: number): Pad {
  const held = word & BUTTONS;
  const prev = prevWord & BUTTONS;
  const l = held & BTN.LEFT ? 1 : 0;
  const r = held & BTN.RIGHT ? 1 : 0;
  const u = held & BTN.UP ? 1 : 0;
  const d = held & BTN.DOWN ? 1 : 0;
  const on = (word & AIM_ON) !== 0;
  const n = (word >>> FAR_SHIFT) & FAR_MAX;
  const was = prevWord & AIM_ON ? 0 : (prevWord >>> FAR_SHIFT) & FAR_MAX;
  return {
    held,
    pressed: held & ~prev,
    released: prev & ~held,
    x: (r - l) as -1 | 0 | 1,
    y: (d - u) as -1 | 0 | 1,
    emote: (word >> EMOTE_SHIFT) & 7,
    aim: on ? (((word >> AIM_SHIFT) & (AIM_STEPS - 1)) / AIM_STEPS) * TAU : null,
    far: on && n ? n * FAR_UNIT : null,
    pick: !on && n && n !== was ? n - 1 : null, // 押し続けていても、選ぶのは1回
  };
}

export const NO_PAD: Pad = { held: 0, pressed: 0, released: 0, x: 0, y: 0, emote: 0, aim: null, far: null, pick: null };

/** 自動操作やテスト用。例: word('R', 'A') */
export function word(...keys: string[]): number {
  let w = 0;
  for (const k of keys)
    w |= { L: BTN.LEFT, R: BTN.RIGHT, U: BTN.UP, D: BTN.DOWN, A: BTN.A, B: BTN.B, C: BTN.C, S: BTN.START, K: BTN.CALL }[k] ?? 0;
  return w;
}
/** 狙いの角度(ラジアン)を入力の整数に足すビット */
export function aimBits(rad: number): number {
  let n = Math.round((rad / TAU) * AIM_STEPS) % AIM_STEPS;
  if (n < 0) n += AIM_STEPS;
  return AIM_ON | (n << AIM_SHIFT);
}
/** 狙っている所までの距離(px)を足すビット。aimBits と一緒に使う */
export const farBits = (px: number): number => Math.max(1, Math.min(FAR_MAX, Math.round(px / FAR_UNIT))) << FAR_SHIFT;
/** 一覧の n 番目を直接選ぶビット。狙いとは一緒に使えない */
export const pickBits = (n: number): number => (n + 1) << FAR_SHIFT;
