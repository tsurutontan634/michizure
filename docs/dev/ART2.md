# 絵の仕様(2) 地形・背景・小物

`ART.md` の方向と決まりごとに従う。舞台ごとの情景は `docs/design/` の各章に書いてある。

## src/art/theme.ts
```ts
export interface Theme {
  id: string;
  sky: [string, string, string];                 // 背景の空の上・中・下
  far: string; mid: string; near: string;         // 遠景・中景・近景の色
  ground: { top: string; face: string; shade: string; line: string };  // 地面の縁(芝・瓦・雪など)、面、影の面、模様の線
  accent: string; light: string;                  // 差し色と、灯りの色
  slick: { face: string; shine: string };          // つかめない壁
  liquid: { kind: 'lava' | 'river' | 'poison' | 'cloud' | 'ink'; top: string; body: string; glow: string };
  motif: 'seigaiha' | 'asanoha' | 'ichimatsu';
  edge: 'grass' | 'snow' | 'tile' | 'wood' | 'stone' | 'cloud' | 'metal' | 'moss' | 'cloth'; // 地面の上端の飾り
  dark?: number;                                   // 0〜1。暗い舞台で、灯り以外を沈める強さ
  bgKey: string;                                   // bg.ts のどの情景を使うか
}
export const THEMES: Record<string, Theme>;
export function getTheme(id: string): Theme;        // 知らない名前なら 'keidai'
```
舞台(id)は13: `keidai` `hane` `nawa` `me` `omosa` `ji` `tenchi` `ni` `ana` `karada` `shusho` `tower` `ennichi`。情景は下の表

## src/art/terrain.ts
```ts
import type { Level } from '../plat/level.ts';   // TL(タイルの種類) isSolidCode tileAt も
export interface TerrainState { flip: 0 | 1; flipT: number; /* 入れ替わってからの秒 */ me: -1 | 0 | 1; see: boolean; time: number }
export interface Terrain {
  /** 見えている範囲(世界px)だけ描く。世界座標の変換がかかった状態で呼ばれる */
  draw(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  /** 液体の水面など、キャラより手前に描くもの */
  drawFront(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, st: TerrainState): void;
  dispose(): void;
}
export function createTerrain(lv: Level, theme: Theme, px: number): Terrain;
```
- 地面 `#` は、つながった1枚の切り絵に見せる(タイルの継ぎ目を見せない)。上の縁・外側の角の丸み・内部の淡い和柄・左上からの光の面。大きな面は中ほどを暗くして単調さを消す。
- 種類(TL)が一目で見分けられること: SOLID、ONEWAY(薄い木の板)、ICE、CONV(流れる向きの矢羽根が動く)、SLICK(つるつる。つかめない)、SPIKE4方向、LIQUID(動く水面)、
  FLIP_R / FLIP_B(実体のときは面、消えているときは点線の枠と薄い色。もうすぐ実体になる場所が必ず分かる)、MAG_N / MAG_S、IRON、PORTAL(白い漆喰の壁)、PEG(杭)。
- `see` が付いたタイル(`lv.see`)は、st.see が true のとき、その人の画面(st.me)にだけ描く。me が -1 なら両方を、色分けした半透明で描く。
- 動かない地形は 16x9 タイルくらいの区切りごとに別の canvas へ焼いて使い回す(`px` 倍の解像度。見える範囲の分だけ、遅れて作る)。

## src/art/bg.ts と src/art/scenes/
```ts
// src/art/bg.ts … 枠組み
export interface BgCam { x: number; y: number; w: number; h: number; W: number; H: number }  // 映している世界の範囲(左上と大きさ、世界px)と、世界の大きさ
/** 画面座標(960x540)で呼ばれる。空 → 層(奥から) → 動くもの の順に描く。層は焼いて横に繰り返す */
export function drawBackground(c: CanvasRenderingContext2D, theme: Theme, cam: BgCam, time: number, px: number): void;
/** キャラより手前の空気(霧、花びら、火の粉など)。弱く、少なく */
export function drawAir(c: CanvasRenderingContext2D, theme: Theme, cam: BgCam, time: number, px: number): void;

// src/art/scenes/types.ts … 情景1つの形
export interface SceneLayer {
  /** 0=動かない(とても遠い) 〜 1=地形と同じ速さ。奥から順に 0.05 0.15 0.3 0.5 くらい */
  depth: number;
  /** 縦の動き。省略すると depth の半分 */
  depthY?: number;
  /** 1枚の幅と高さ(論理px)。横に繰り返す。左端と右端がつながる絵にする */
  w: number;
  h: number;
  /** カメラが世界の一番下を映しているとき、絵の下端が画面のどの高さに来るか(論理px。540 が画面の下端) */
  bottom: number;
  /** 1枚分を (0,0)-(w,h) に描く。最初に1回だけ呼ばれ、焼かれる */
  draw(c: CanvasRenderingContext2D, w: number, h: number, theme: Theme): void;
  /** 横に流れる速さ(px/秒)。雲など */
  drift?: number;
}
export interface Scene {
  layers: SceneLayer[];
  /** 毎フレーム描く動くもの(明滅する灯り、鳥、花火、回る歯車など)。画面座標。軽く */
  live?(c: CanvasRenderingContext2D, cam: BgCam, time: number, theme: Theme): void;
  air?(c: CanvasRenderingContext2D, cam: BgCam, time: number, theme: Theme): void;
}
// src/art/scenes/<id>.ts … export const scene: Scene;   src/art/scenes/all.ts が id ごとに集める
```
背景は必ず地形とキャラより低い彩度・低い対比にする。遊びに関係する物と見間違えないこと。1層に描き込みすぎず、大きな形を重ねて奥行きを出す。

### 情景(13)
| id | 情景 |
|---|---|
| keidai | 神社の境内、のどかな昼。青空とうろこ雲、低い山なみと里の屋根、杉木立と社殿の屋根、幟。地面は土と芝 |
| hane | 1章 跳ね。正月遊びの里の朝。桃色から水色の空、巨大な羽子板と独楽の塔、連凧、竹とんぼ。地面は畳と木の縁 |
| nawa | 2章 縄。注連縄を巻いた岩山の断崖。雲海、遠くの雪の峰、岩から岩へ渡る古い縄と紙垂。地面は青灰の岩、縁に雪 |
| me | 3章 目。霧の夜の竹林。大きな月、目玉のような提灯、狐火。深い紺と青緑。地面は苔。少し暗い |
| omosa | 4章 重さ。ムスビさまの巨大な台所。大釜と湯気、しゃもじ、味噌樽、積まれた桝、米俵。暖かい茶とからし色。地面は木 |
| ji | 5章 磁。たたら場とからくり工場。回る大歯車、鎖、赤く溶けた鉄の明かり。暗い赤茶と鉄の青。地面は鉄板。液体は溶岩 |
| tenchi | 6章 天地。雲の上、上からも下からも五重塔が伸びる空の御殿。薄紫・桃・金。地面は瓦 |
| ni | 7章 荷。夜祭りの町。提灯の列、屋台の屋根、遠い花火。濃紺に橙の灯り。地面は石畳。液体は川 |
| ana | 8章 穴。白い蔵の並ぶ墨絵の世界。にじんだ墨の山、丸い窓。白・灰・墨に、朱と青緑の差し色だけ。液体は墨 |
| karada | 9章 体。夕焼けの小さな町(ミニチュア)。低い町並み、電柱と電線、火の見やぐら、大きな夕日。橙から紫 |
| shusho | 終章。ほどけた縁の世界。黄昏の宙に、赤い糸が幾重にも張りめぐらされ、壊れた鳥居や各章のかけらが浮かぶ。深い赤紫と金 |
| tower | 無限塔。雲を抜けて伸びる木組みの塔の中。下は夕暮れ、上に行くほど夜空と星、さらに上は夜明け(cam.y と H から空の色を変える) |
| ennichi | 縁日の夜の広場。屋台、提灯、やぐらと盆踊りの影、風車と金魚。ミニゲーム全部の背景 |

## src/art/props.ts
```ts
import type { Ent, PlatState } from '../plat/state.ts';
import type { EntDef, Level } from '../plat/level.ts';
export interface PropCtx { s: PlatState; lv: Level; theme: Theme; time: number; me: -1 | 0 | 1; px: number }
/** 部品1つを世界座標で描く。layer は 'back'(キャラの奥) 'mid'(キャラのすぐ奥) 'front'(手前) の順に3回呼ばれる */
export const PROPS: Record<string, (c: CanvasRenderingContext2D, e: Ent, d: EntDef, k: PropCtx, layer: 'back' | 'mid' | 'front') => void>;
export function drawSignal(c, ch: string | number, x, y, on: boolean): void;   // 信号の番号ごとに決まった色と紋(ボタンと扉の対応が一目で分かる)
```
対象の部品と値は `src/plat/ents/base.ts` を読むこと。`e`(今の値)と `d`(定義)の両方を渡す。当たり判定の箱(e.x e.y e.w e.h)と見た目を一致させる。
- 灯籠: 石灯籠。左の火袋=ミチ(朱の火)、右=ヅレ(青緑の火)。`e.lit` のビットで点く。両方点いたら大きく暖かい灯り。
- ゴール: 大きな鳥居と注連縄。1人だけ入っている(e.in)と、その人の側の紙垂が光る。
- 信号でつながる物(btn と door など)は、`d.ch` ごとの色と紋で対応を示す。
- 危ないもの(saw arrow laser press boulder walker flyer)は、赤紫〜黒の「怨」の色でそろえ、一目で触れてはいけないと分かること。予兆(press の震え、laser の点滅前)を必ず見せる。

## 確かめ方
- `node tools/shot.mjs` で実際のゲーム画面を撮れる(使い方はファイルの先頭)。撮った画像は必ず Read で見て、自分で厳しく直す。
- `src/plat/view.ts` が描画の順番を決めている。`src/plat/look.ts` は章ごとの絵を足す入口。
- 撮影用の仮のステージが要るときは、scratchpad に `registerStage` を呼ぶファイルを置くのではなく、`mz.stage('0-1', 0, 0)` など既にあるものを使うか、
  自分の担当の描画関数だけを呼ぶ小さな HTML を scratchpad に作る。リポジトリに試作を残さない。
