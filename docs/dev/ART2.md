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
舞台(id): `keidai` 境内(昼) / `hane` 1章 / `nawa` 2章 / `me` 3章 / `omosa` 4章 / `ji` 5章 / `tenchi` 6章 / `ni` 7章 / `ana` 8章 / `karada` 9章 / `shusho` 終章 / `tower` 無限塔 / `ennichi` 縁日(夜)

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

## src/art/bg.ts
```ts
export interface BgCam { x: number; y: number; w: number; h: number; W: number; H: number }  // 映している世界の範囲と、世界の大きさ
/** 画面座標(960x540)で呼ばれる。奥から3〜5層の視差。層ごとに横に繰り返せる絵を焼いて使い回す */
export function drawBackground(c: CanvasRenderingContext2D, theme: Theme, cam: BgCam, time: number, px: number): void;
/** キャラより手前の、空気(霧、花びら、火の粉など)。弱く */
export function drawAir(c: CanvasRenderingContext2D, theme: Theme, cam: BgCam, time: number, px: number): void;
```
背景は必ず地形とキャラより低い彩度・低い対比にする。遊びに関係する物と見間違えないこと。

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
