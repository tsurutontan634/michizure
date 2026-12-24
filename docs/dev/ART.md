# 絵の仕様 `src/art`

## 方向
**切り絵 × 夏祭り。** 平らな色面を重ね、影は1方向(左上から光)の面で付ける。輪郭線でなく色の差で形を見せる。
丸くて大きい形、少しの和柄(青海波・麻の葉・市松)、提灯の暖かい光。暗い画面でも主役2人は必ず一番目立つ。
- ミチ = 朱。白いはちまき。眉が上がった、せっかちな顔。動きが先走る(前傾)。
- ヅレ = 青緑。小さなちょんまげ。眠そうな半目。動きが半拍遅れる(髷が遅れて揺れる)。
- 2人とも、丸い体に短い手足、大きな白目と黒目。体は約 26x34px(論理座標)で、実画面では2倍以上に拡大される。シルエットだけで見分けがつくこと。
- ムスビさま = 巨大なおむすび。海苔の帯、米粒の質感、太い眉、小さな手。偉そうだが憎めない。

## 決まりごと
- 描画は Canvas 2D だけ。`ctx.filter`、毎フレームの `shadowBlur`、毎フレームの大きなグラデーション作成は使わない(重い)。重いものは最初に1回、別の canvas に焼いて使い回す。
- 1画面で背景+地形+小物40個+2人+粒200個を、ノートPCで 60fps(1フレーム8ms以内)で描けること。
- 座標は論理px。渡される ctx は拡大済み。拡大率が変わっても線がぼけないよう、焼く canvas は `v.px`(実px/論理px)倍で作る。
- 描画関数は ctx の状態を元に戻す(save/restore、または自分で戻す)。`Math.random` は粒以外では使わない(ちらつく)。ゆらぎは座標と時刻から作る。
- 文字は日本語。見出しは Google Fonts の太い書体(`"Dela Gothic One"`)、本文は `"M PLUS Rounded 1c"`(700/800)、どちらも読めないときの代わりを指定する。

## 公開する関数
```ts
// src/art/ink.ts … 色と、形の下ごしらえ
export const PAL = { michi, michiD, michiL, zure, zureD, zureL, paper, ink, rice, nori, gold, red, ... };
export function roundRect(c, x, y, w, h, r): void;   // パスだけ作る
export function pattern(c, kind: 'seigaiha'|'asanoha'|'ichimatsu', color, scale): CanvasPattern;
export function mix(a: string, b: string, t: number): string;

// src/art/hero.ts
export interface HeroPose {
  who: 0 | 1; x: number; y: number;          // 足の裏の中央(天井に立つときは天井側の足)
  face: 1 | -1; flipY?: boolean; scale?: number; angle?: number;
  act: 'idle'|'run'|'jump'|'fall'|'duck'|'push'|'wall'|'brace'|'hang'|'carry'|'throw'|'cheer'|'sad'|'panic'|'dead'|'sit';
  t: number;                                  // その動作の経過秒
  vx: number; vy: number;
  look?: [number, number];                    // 目線 -1..1
  squash?: number;                            // -1 つぶれ 〜 1 のび
  mood?: 'normal'|'happy'|'angry'|'scared'|'smug'|'dizzy'|'sleepy';
  outfit?: Look;                              // core/types.ts の Look。hat 0 は素の姿
  aura?: string | null; alpha?: number;
}
export function drawHero(c, p: HeroPose): void;
export function drawFace(c, who: 0|1, x, y, r, mood): void;        // 丸いアイコン
export const HATS: { id: number; name: string }[];                   // 衣装(頭の飾り)20種

// src/art/musubi.ts
export function drawMusubi(c, p: { x: number; y: number; size: number; t: number; mood: 'normal'|'angry'|'laugh'|'shock'|'sad'|'smug'|'sleep'; talk?: number; look?: [number,number]; tilt?: number; arms?: number; bitten?: number; crown?: boolean }): void;
export const FILLINGS: { name: string; color: string; accent: string }[];   // 具16種(合言葉と収集物に使う)
export function drawOnigiri(c, x, y, r, filling: number, o?: { ghost?: boolean; t?: number }): void;   // 具の見える小さなおむすび

// src/art/parts.ts … 粒の効果
export function createParts(): PartsApi;      // core/types.ts
export function registerPart(name: string, spawn: (k: PartKit, x, y, a, b) => void): void;
// 必ず入れる名前: dust(土ぼこり), land, run, jump, poof(やられて弾ける。a=who), thread(道連れの赤い糸。x,y から a,b へ), respawn, sparkle, confetti, coin(具),
//   break(a=色番号), splash, lava, smoke, spark, boom(a=半径), ring(輪が広がる。a=半径), heart, sweat, star, leaf, rice(米粒), wind(a=vx,b=vy), text(ふわっと上がる小さな文字は使わない)

// src/art/ui.ts
export function text(c, s: string, x, y, o?: { size?; color?; align?; base?; stroke?; strokeW?; font?: 'head'|'body'; weight?; max?; alpha? }): number; // 幅を返す
export function panel(c, x, y, w, h, o?: { kind?: 'paper'|'wood'|'dark'|'noren'; r?; alpha? }): void;
export function keycap(c, label: string, x, y, o?): number;          // キーの絵(← → Space X C など)
export function bubble(c, x, y, s: string, o?: { who?: 0|1; tail?: 'down'|'up' }): void;  // ふきだし
export function medal(c, x, y, r, kind: 0|1|2|3): void;
export function wipe(c, k: number, o?: { color?: string }): void;     // 画面の切り替え。k 0→1 で覆い、1→2 で開く。のれんが左右から閉まる
export function callout(c, n: number, k: number): void;               // せーの! の 3 2 1 ハイ! を画面中央に。k はその数字の中での進み 0..1
export function progress(c, x, y, w, h, k, color): void;
export function wrapText(c, s, maxW, size): string[];                 // 日本語の行分け(句読点を行頭に置かない)
export function loadFonts(): Promise<void>;                           // 失敗しても先へ進む
```

地形・背景・小物(`theme.ts` `terrain.ts` `bg.ts` `props.ts`)の仕様は、章の設計が固まってから追記する。
