# ミチヅレ 開発仕様(実装担当が必ず読む)

2人専用の協力アクション。相方とは別々のPC・別々の画面で、通話しながら遊ぶ。静的な1枚のHTML(`index.html`)として GitHub Pages に置く。
サーバーは持たない。2台のブラウザが WebRTC で直接つながる。

## 0. 守ること
- 言語は TypeScript。**消せる型だけを使う**(enum / namespace / パラメータプロパティ / デコレータ禁止)。Node 22 が `.ts` をそのまま実行できる形にする。
  import は拡張子つき(`./x.ts`)、型だけの import は `import type`。
- 実行時の外部ライブラリは使わない。絵・音・曲・フォントは全部プログラムで作る(フォントだけ Google Fonts を CSS で読む。無くても成立させる)。
- `npm run check`(型検査)と `npm test` を通す。担当外のファイルは書き換えない。必要なら最後の報告に「ここを直してほしい」と書く。
- git の操作(add / commit / push / checkout / stash)はしない。まとめ役が行う。
- コメントは日本語で短く。「なぜ」を書く。画面に出る文も日本語。
- 一時ファイルは /tmp/claude-0/s/415833111240/scratchpad 以下に置く。リポジトリに試作の残骸を残さない。

## 1. 決定論(いちばん大事)
60fps の盤面計算を2台で別々に行い、入力だけを送り合う(ロールバック方式)。計算が1ビットでもズレたら破綻する。
- 盤面(state)は素のデータだけ: 数・文字列・真偽・null・配列・ただのオブジェクト。関数、クラス、Map/Set、循環参照、undefined、NaN、Infinity は禁止。
- `init` と `step` の中では `Math.random` `Date` `performance` `Math.sin/cos/tan/atan2/pow/exp/log/hypot` `**`(整数の2乗を除く)を使わない。
  代わりに `src/core/dmath.ts`(dsin, dcos, datan2, len, clamp, approach…)と `src/core/state.ts`(rnd, rndInt, rndRange。種は盤面の `rng`)を使う。`Math.sqrt/floor/ceil/round/abs/min/max/imul` は使ってよい。
- 画面(`me`、画面サイズ、時刻、音の状態)を盤面の計算に使わない。2人で違うものは全部ズレの原因になる。
- 盤面の項目のうち名前が `$` で始まるものは「作ったら二度と書き換えない」データ。複製のときコピーされず、照合の対象にもならない。
- 盤面は毎フレーム何度も丸ごと複製される。大きな配列や、変わらない地図データを盤面に入れない(変わらないものは id から引く)。
- 音と粒は `fx(name, x, y, a, b)` で知らせるだけ。盤面には影響させない。同じフレームの再計算で同じ fx が出ても、1回しか鳴らない。

## 2. 共通の型
`src/core/types.ts` を読むこと。`BTN` `Pad` `Fx` `Sim` `Mode` `ModeResult` `View` `PartsApi`。
- Who: 0 = ミチ(朱) / 1 = ヅレ(青緑)
- ボタン: 左右上下、A=ジャンプ・決定、B=つかむ系、C=縁の力、START=一時停止、CALL=せーの!
- 論理画面は 960x540 固定。`v.c` は拡大済み。`v.me` は 0/1、または -1(1台で2人)。

## 3. 置き場所と担当
| 場所 | 中身 |
|---|---|
| src/core | 型・決定論の数学・複製と照合・入力変換(まとめ役) |
| src/net | 通信。部屋、待ち合わせ、WebRTC、ロールバック |
| src/audio | 効果音と曲の合成 |
| src/art | 絵の部品。色、キャラ、背景、地形、小物、粒、文字と枠 |
| src/plat | 横視点アクションのエンジン(まとめ役) |
| src/levels | ステージの地図と、クリアする自動操作 |
| src/mini | 縁日のミニゲーム。1つ1ファイル(または1フォルダ) |
| src/game | 進行、ハブ、結果、設定、題名画面 |
| tools | ビルド、検査、撮影 |

## 4. 通信 `src/net`
### 4.1 線 `link.ts`
```ts
export interface NetLink {
  sendFast(d: Uint8Array): void;   // 順不同・欠落あり。遅れて届くくらいなら捨てる
  sendSafe(s: string): void;       // 順番どおり必ず届く。長い文字列は内部で分割する
  onFast: ((d: Uint8Array) => void) | null;
  onSafe: ((s: string) => void) | null;
  onState: ((s: 'open' | 'lost' | 'closed') => void) | null; // lost は一時的な切断(自動で復帰を試みる)
  readonly rtt: number;            // 往復ミリ秒
  readonly route: 'direct' | 'relay' | 'local' | '?';
  close(): void;
}
```
### 4.2 待ち合わせ `signal.ts` `room.ts`
- 合言葉 = おむすびの具16種から4つ(0〜15 の数を4つ)。2人が同じ合言葉で入れば、先に来た方が親、後から来た方が子になる。「作る」「入る」の区別は要らない。
- 待ち合わせには PeerJS の公開サーバー `wss://0.peerjs.com/peerjs?key=peerjs&id=..&token=..&version=..` の通信規約を直接使う(peerjs ライブラリは入れない)。
  ID は `mz1-<合言葉>-h` と `-g`。親のIDが使用中(ID-TAKEN)なら子になる。両方使用中なら満員。token は sessionStorage に残し、再読み込みで同じIDを取り戻せるようにする。
- ICE: `stun:stun.l.google.com:19302`、`stun:stun.cloudflare.com:3478`、中継は PeerJS 標準の `turn:eu-0.turn.peerjs.com:3478` `turn:us-0.turn.peerjs.com:3478`(username `peerjs` / credential `peerjsp`)。
- 接続先はURLの `?signal=ws://localhost:9000` で差し替えられる(試験用)。
### 4.3 同期 `rollback.ts`
```ts
export interface SessionStatus { rtt: number; delay: number; rollback: number; stalled: number; away: boolean; desyncs: number; route: string }
export interface Session<W> {
  readonly world: W; readonly prev: W; readonly frame: number;
  tick(...words: number[]): void;   // 60Hz で呼ぶ
  readonly status: SessionStatus;
  destroy(): void;
}
```
- 自分の入力は遅延 1〜3 フレームで反映(往復時間に応じて自動)。相手の入力は「直前と同じ」と予測し、外れたら巻き戻して計算し直す。最大 14 フレーム先まで進み、それ以上は待つ。
- 2台の進み具合の差を見て、進んでいる側がときどき1フレーム休む。
- 確定したフレームの照合値を定期的に送り合い、ズレたら盤面をまるごと送って直す。開始・再接続・途中参加も同じ「盤面をまるごと送る」手順で行う(世代番号つき)。盤面を持っている側(両方持っていれば進んでいる側)が送る。

## 5. 音 `src/audio`
```ts
export const audio: {
  unlock(): void;                                   // クリックやキー入力の中で呼ぶ
  sfx(name: string, o?: { vol?: number; pan?: number; rate?: number }): void; // 未知の名前は無視して警告を1回
  music(id: string | null, o?: { fade?: number }): void;                     // 同じ曲なら何もしない
  tension(n: number): void;                          // 0〜1。曲の盛り上がり
  setVolume(kind: 'master' | 'music' | 'sfx', v: number): void;
  duck(on: boolean): void;                           // 一時停止中に曲を小さくする
};
export function registerSfx(name: string, play: (k: SynthKit, o: SfxOpts) => void): void; // 各ミニゲームが固有の音を足す入口
```
音の名前の一覧は `src/audio/names.ts`。

## 6. 絵 `src/art`
「切り絵 × 夏祭り」。平らな色面、はっきりした影の面、少しの和柄。線画ではなく面で見せる。詳しくは `docs/dev/ART.md`。
