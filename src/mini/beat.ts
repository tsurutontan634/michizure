// 拍に合わせる遊び(餅つき・まねっこ太鼓)の共通の数え方。盤面(step)から使う。描く物は入れない。
/** 判定の中心は、拍のこのフレーム後。入力の反映と音の遅れの分 */
export const LAG_C = 3;
/** 拍 beat に対する、いま f で押した人のズレ。マイナスは早い */
export const offBeat = (f: number, beat: number): number => f - (beat + LAG_C);
/** ズレ → 2=良 1=可 0=外れ */
export const gradeOf = (d: number, good: number, ok: number): 0 | 1 | 2 => {
  const a = d < 0 ? -d : d;
  return a <= good ? 2 : a <= ok ? 1 : 0;
};
