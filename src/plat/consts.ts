// アクションの基本の数値。ステージは全部この数値を前提に組まれている。
// 変えると自動操作の検証が落ちるので、変えたら必ず `node tools/stage.ts --all` を回す。

export const T = 32; // タイル1辺
export const HERO_W = 26;
export const HERO_H = 34;

export const RUN = 3.3; // 走る速さ(px/フレーム) ≒ 6.2タイル/秒
export const ACC_G = 0.5; // 地上の加速
export const DEC_G = 0.62; // 地上の減速
export const ACC_A = 0.36; // 空中の加速
export const DEC_A = 0.14; // 空中の減速
export const ICE_ACC = 0.13;
export const ICE_DEC = 0.035;

export const JUMP = 10.0; // 高さ約3.2タイル
export const GRAV_UP = 0.46;
export const GRAV_DN = 0.58;
export const MAX_FALL = 9.5;
export const JUMP_CUT = 0.45; // 早く離すと低くなる
export const RIDER_JUMP = 0.86; // 相方を頭に乗せて跳ぶときの倍率
export const COYOTE = 7; // 足場を離れてからも跳べるフレーム
export const BUFFER = 7; // 着地前に押しても跳べるフレーム

export const PUSH = 0.62; // 相方を押すときに伝わる割合
export const EPS = 0.01;

export const DEAD_TIME = 52; // やられてから復活までのフレーム
export const DEAD_LINK = 14; // 相方が道連れになるまで
export const CLEAR_HOLD = 18; // 2人がゴールにそろってからクリアになるまで
