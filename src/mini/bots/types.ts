// ミニゲームの自動操作の形
/**
 * 1人分の自動操作。返すのはボタンのビット(src/core/types.ts の BTN)。
 *  s … 見えている盤面。人の反応の遅れをまねて、少し前の盤面が渡される
 *  mem … この人が覚えておくこと。自由に使う
 *  rnd … 0以上1未満の乱数。うっかり失敗や迷いをまねる
 */
export type MiniBot = (s: any, who: 0 | 1, f: number, mem: any, rnd: () => number) => number;
/** 組み合わせの名前 → 2人の自動操作。'上手' '普通' '下手' '片方棒立ち' は必ず用意する */
export type MiniBots = Record<string, [MiniBot, MiniBot]>;
