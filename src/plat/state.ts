// アクションの盤面。素のデータだけで作る(SPEC 1章)。
import type { Rules } from './level.ts';

/** 物理で動く体。主役2人と、箱や爆弾などの部品が共通で持つ */
export interface Body {
  x: number; // 左上
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  g: 1 | -1; // 重力の向き(1=下)
  /** 接地: 0=空中 1=地形 2=部品の上 3=相方の上 */
  on: 0 | 1 | 2 | 3;
  /** 乗っている部品の id(on=2 のとき) */
  onId: number;
}

export interface Hero extends Body {
  who: 0 | 1;
  face: 1 | -1;
  coy: number; // コヨーテ残り
  buf: number; // 先行入力残り
  air: number; // 空中にいるフレーム数
  jumped: 0 | 1; // 自分のジャンプで上昇中(早く離すと低くなる)
  drop: number; // すり抜け降りの残り
  wall: -1 | 0 | 1; // 触れている壁の側
  /** つかみ: 0=なし 1=壁 2=ふんばり 3=天井 */
  grab: 0 | 1 | 2 | 3;
  grabId: number; // つかんでいる動く部品(-1=地形)
  hold: number; // 持っている部品の id(-1=なし)
  lock: number; // 操作を受け付けない残り
  noAir: number; // 空中制御が弱い残り(吹き飛ばされた直後)
  cd: number; // 縁の力の再使用待ち
  size: number; // 重さの縁 -1=ちび 0=なみ 1=でか
  pol: 1 | -1; // 磁の縁 1=N(朱) -1=S(青緑)
  emo: number; // 出しているエモート
  emoT: number; // その残り
  act: string; // 特別な動作の名前(絵のため)。空なら自動
  actT: number;
  gone: 0 | 1; // 盤面から外れている(ロボに乗っている、など)
  pushT: number; // 相方に押された直後の残り(落ちたら押した側のせい)
  slip: number; // 1=縄などで引きずられていて踏んばりがきかない(毎フレーム付け直す)
  clS: -1 | 0 | 1; // 最後につかまった壁の側と高さ(1人でよじ登れないようにする)
  clY: number;
}

/** 動く・変わる部品。t ごとに違う数値を自由に持つ */
export interface Ent {
  t: string;
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0=すり抜ける 1=固い 2=上からだけ乗れる */
  solid: 0 | 1 | 2;
  /** 消えた(次のフレームで取り除かれる) */
  gone?: 0 | 1;
  /** 今の型では存在しない(残っているが、動かず、当たらず、描かれない) */
  off?: 0 | 1;
  [k: string]: any;
}

export interface RopeState {
  L: number; // 今の最大の長さ
  max: number;
  wr: { x: number; y: number; s: 1 | -1 }[]; // 巻きついている角(ミチ側から)
  a: [number, number]; // 前フレームの結び目
  b: [number, number];
  tight: number; // 0〜1 張り具合
  pull: [number, number]; // ぐいっと引いた演出の残り
}

export interface PlatStats {
  /** 道連れにした回数(自分がやられて相方を巻き込んだ) */
  blame: [number, number];
  jumps: [number, number];
  heads: [number, number]; // 相方の頭に乗った
  pushes: [number, number]; // 相方を押していたフレーム
  shove: [number, number]; // 相方を足場から押し出した
  dist: [number, number]; // 走った距離
  power: [number, number]; // 縁の力を使った
  gu: [number, number]; // 具を拾った
  air: [number, number]; // 空中にいたフレーム
  first: [number, number]; // 灯籠に先に着いた
  idle: [number, number]; // 何もしていないフレーム
  wait: [number, number]; // 灯籠や鳥居で、相方を待たせたフレーム
  onjin: [number, number]; // 落ちる相方を助けた
  fastDie: [number, number]; // やり直して3秒以内に、また自分が原因でやられた
  callMiss: [number, number]; // 自分が言った「せーの!」で、2人のジャンプがズレた
  sorry: [number, number]; // 「ごめん!」の回数
  emo: [number, number]; // ふきだしの回数
  [k: string]: [number, number];
}

export interface PlatState {
  id: string; // ステージ
  f: number;
  rng: number;
  t: number; // 遊んだフレーム(やられ演出中も進む)
  h: [Hero, Hero];
  e: Ent[];
  nid: number; // 次に作る部品の id
  /** 信号ごとに、今それを出している部品の数 */
  sig: Record<string, number>;
  rules: Rules;
  flip: 0 | 1; // 0=朱が実体 1=青緑が実体
  /** 区画ごとの、今の型の番号 */
  pat: number[];
  /** 1 なら、see の受け持ち(だれに見えるか)が2人で逆になっている */
  swap: 0 | 1;
  rope: RopeState | null;
  sec: number; // 今の灯籠(復活地点)の区画
  /** 灯籠がともった瞬間の部品など。$ で始まるので複製されない */
  $cp: any;
  dead: { t: number; who: 0 | 1 | 2; why: string; x: number; y: number } | null;
  clearT: number; // そろってからのフレーム。CLEAR_HOLD で終わり
  over: 0 | 1; // クリア済み
  deaths: number; // やり直した回数
  fails: number; // 今の灯籠に着いてからやられた回数
  rt: number; // やり直してからのフレーム
  skips: number; // 飛ばして進んだ区画の数
  gu: number; // 拾った具(ビット)
  guCp: number; // 灯籠の時点で確定した具
  shakeT: number;
  /** 命中などで一瞬だけ時を止めている残りフレームと、その間に押されたボタン */
  stop: number;
  stopP: [number, number];
  st: PlatStats;
  /** 章の仕組みが自由に使う置き場 */
  x: Record<string, any>;
}
