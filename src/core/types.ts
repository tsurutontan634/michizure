// 全体で共有する型。ここを変えるときは全モジュールに影響する。

export type Who = 0 | 1; // 0 = ミチ(朱) / 1 = ヅレ(青緑)

/** 入力1フレーム分(32bit整数)のビット割り当て */
export const BTN = {
  LEFT: 1 << 0,
  RIGHT: 1 << 1,
  UP: 1 << 2,
  DOWN: 1 << 3,
  A: 1 << 4, // ジャンプ・決定
  B: 1 << 5, // つかむ・持つ・投げる・ふんばる・戻る
  C: 1 << 6, // 縁の力(章ごとに変わる)
  START: 1 << 7, // 一時停止
  CALL: 1 << 8, // せーの!
} as const;
/** bit9-11: エモート番号(0=なし, 1〜7) */
export const EMOTE_SHIFT = 9;
/** bit12: 狙いの角度が有効 / bit13-21: 角度(0〜511 で一周、右が0、下が128) */
export const AIM_ON = 1 << 12;
export const AIM_SHIFT = 13;
export const AIM_STEPS = 512;
/**
 * bit22-30 は、bit12 が立っていれば「狙っている所までの距離」(4px 単位。0=分からない。マウスのときだけ入る)。
 * 立っていなければ「一覧の何番目を直接選んだか」(1から。0=なし。マウスで押したとき)
 */
export const FAR_SHIFT = 22;
export const FAR_MAX = 511;
export const FAR_UNIT = 4;

/** ゲーム側が読む、1人分の入力 */
export interface Pad {
  held: number;
  pressed: number;
  released: number;
  x: -1 | 0 | 1;
  y: -1 | 0 | 1; // 上が -1
  emote: number;
  /** 狙いの角度(ラジアン)。無効なら null */
  aim: number | null;
  /** 狙っている所までの距離(px)。マウスで狙ったときだけ。無ければ null */
  far: number | null;
  /** 一覧の中から直接選んだ番号(マウスで押したとき)。無ければ null */
  pick: number | null;
}
export type Pads = readonly [Pad, Pad];

/**
 * 見た目と音だけの出来事を知らせる関数。盤面の計算に影響させてはいけない。
 * ロールバックで同じフレームを計算し直しても、同じ出来事は1回しか鳴らない。
 */
export type Fx = (name: string, x?: number, y?: number, a?: number, b?: number) => void;

/** ロールバック通信が扱う「計算の塊」。W は素のデータ(関数・クラス・循環参照は禁止) */
export interface Sim<W> {
  /** w を直接書き換えて1フレーム進める。同じ w と入力なら、必ず同じ結果になること */
  step(w: W, in0: number, in1: number, fx: Fx): void;
}

export interface ModeResult {
  ok: boolean;
  /** 0=なし 1=銅 2=銀 3=金 */
  medal: 0 | 1 | 2 | 3;
  score: number;
  /** 対戦型の勝者。協力型は -1 */
  winner: -1 | 0 | 1;
  /** 結果画面と「賞」の判定に使う数 [ミチ, ヅレ] */
  stats: Record<string, [number, number]>;
}

/** 遊びの単位(アクションのステージ、ミニゲームなど) */
export interface Mode<S = any, A = any> {
  init(arg: A, seed: number): S;
  step(s: S, pads: Pads, fx: Fx): void;
  /** 終わっていなければ null */
  result(s: S): ModeResult | null;
  /** 描画。s と prev を書き換えない。v.a で prev→s を補間してよい */
  draw(v: View, s: S, prev: S): void;
  /** fx で飛んできた出来事を、音と粒に変える */
  onFx?(v: View, name: string, x: number, y: number, a: number, b: number): void;
  /** 今流すべき曲の名前。null なら曲なし */
  music?(s: S): string | null;
}

/** 見た目の選択(衣装など) */
export interface Look {
  hat: number;
  color: number;
  /** おでこに貼られた札。0=なし 1=反省中 2=負け(world.ts の fuda から毎回入れる。保存しない) */
  fuda?: number;
}

/** 描画の道具一式 */
export interface View {
  /** 論理座標 960x540 に合わせて拡大済みの2Dコンテキスト */
  c: CanvasRenderingContext2D;
  w: number; // 960
  h: number; // 540
  /** 論理1pxが実際の何pxか */
  px: number;
  /** 遊び方の見本を描いている(本番の記録を取らない) */
  demo?: boolean;
  /** 盤面の新しい方から何フレームが、相方の動きの先読みか。その間に起きた大きな変化は、確かになるまで見せない */
  unsure?: number;
  /** マウスで狙っている所(画面座標)。who はその人の主役。使っていなければ null */
  mouse?: { x: number; y: number; who: Who } | null;
  /** この画面の人。-1 は「1台で2人」 */
  me: -1 | 0 | 1;
  /** 「1人でためす」で、機械が動かしている人。me が -1(両方の画面を見せる)でも、キーの案内はこの人の分を出さない */
  cpu?: Who;
  /** 秒。見た目のゆらぎにだけ使う */
  time: number;
  /** 前回の描画からの秒 */
  dt: number;
  /** 補間 0〜1 */
  a: number;
  parts: PartsApi;
  names: [string, string];
  looks: [Look, Look];
  /** 画面を揺らす強さ(px)。大きい方が残る */
  shake(power: number): void;
}

/** 粒の効果。実体は src/art/parts.ts */
export interface PartsApi {
  /** 名前つきの効果を出す。座標は世界座標 */
  emit(name: string, x: number, y: number, a?: number, b?: number): void;
  update(dt: number): void;
  /** 世界座標の変換がかかった状態で呼ぶ */
  draw(c: CanvasRenderingContext2D, layer: 'back' | 'front'): void;
  clear(): void;
}

export const VIEW_W = 960;
export const VIEW_H = 540;
export const FPS = 60;
