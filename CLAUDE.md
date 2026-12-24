# ミチヅレ 開発メモ

2人専用のブラウザ協力アクション。遊ぶ人は通話をつないだまま、リンクを開くだけで始める(サーバーもアカウントも無し)。
公開しているのは、このリポジトリ直下の `index.html` 1ファイル(GitHub Pages、main ブランチの /)。

## 作り直しと確認
```bash
npm install                      # 初回だけ。遊ぶのには不要(開発用の道具だけ)
npm run build                    # src/ から index.html を作り直す。src を直したら必ず
npm run dev                      # http://localhost:8123 で配り、変更を見て作り直す
npm run check                    # 型
npm test                         # 計算・通信の試験
node tools/stage.ts --all        # 全ステージを自動操作でクリアできるか、巻き戻してもズレないか
node tools/mini.ts mochi         # 縁日のミニゲームを、上手・普通・下手・棒立ちの組で20回ずつ
node tools/tower.ts --climb 6    # 無限塔。部屋ごとの検査は引数なしで
node tools/play.ts --ch 2        # 1章まるごと、境内から結果画面まで自動で遊ぶ(引数なしで、まっさらな記録から全章)
node tests/e2e-game.mjs          # 2つのブラウザを実際につないで、部屋づくりから結果画面まで
node tests/e2e-play.mjs          # 遅れと欠けのある回線で、2つのブラウザがステージ・縁日・塔を通しで遊ぶ(--shots で画面も撮る)
node tests/e2e-release.mjs       # 公開する index.html そのものを、キーボードの操作だけで動かす(作り直した後に)
node tests/e2e-lost.mjs          # 焼いた絵がブラウザに消されても、元の絵に戻るか(焼き置きを増やしたら必ず)
node tests/e2e-mouse.mjs         # マウスだけで、題名から指さし・穴・しおり・結果まで
node tests/e2e-solo.mjs          # 「1人でためす」。題名から屋台を選んで、機械の相方と遊び、題名へ戻るまで
node tools/siori.ts rope 2       # しおりの見本を画面なしで動かす(引数なしで、全部が成り立っているか)
node tools/reel.ts                # 題名の「見本」の名場面を録り直す(ステージや縁の力を直して tests/reel.test.ts が落ちたら。画面は tests/e2e-reel.mjs)
node tools/shot.mjs --help       # 画面を撮る(使い方はファイルの先頭)
```

## 全体の形
- `src/core/` 入力・乱数・決定論の数学 / `src/plat/` アクション本体(縁の力 rules、部品 ents、絵 look) / `src/levels/` ステージ(地図)と `solve/`(クリアする自動操作。本体には入らない)
- `src/mini/` 縁日のミニゲーム / `src/game/` 題名・部屋・境内・進行・結果・保存 / `src/game/siori/` しおり(一時停止で開く、縁ごとの動きと見本。書き方は `kit.ts` の先頭) / `src/net/` WebRTC の2人接続とロールバック / `src/art/` 絵 / `src/audio/` 音と曲(すべてその場で合成)
- 詳しくは `docs/dev/SPEC.md`(全体の決まり)、`docs/dev/STAGE.md`(ステージの作り方と検査)、`docs/dev/ART.md` `ART2.md`(絵)、`docs/design/`(各章の設計書)。

## 操作
- 画面に出すキーは、定義に A B C と矢印で書く。`src/game/labels.ts` が、いまの機器(キー・マウス・パッド)と割り当てに合わせて絵や字に替える。`Z` や「左クリック」と直接書かない。
- 左クリック=縁の力(C)、右クリック=つかむ(B)。クリックには狙い(`pad.aim` の角度と `pad.far` の距離)が付き、指さしと穴はそこへ撃つ。キーの C には付かない。
- 選ぶ画面で押せる所は、描くときに `press(x, y, w, h, 番号)` で登録し、計算の側は `pad.pick` で受け取る。
- 縁の力を足したり変えたりしたら、しおりのページ(`src/game/siori/<縁>.ts`)も直す。

## 必ず守ること
- **盤面の計算は決定論。** 2台が同じ入力から同じ結果を出すことで同期している。`src/plat` `src/mini` `src/game/director.ts` などの計算の中で
  `Math.random` `Date` `Math.sin` 系(端末で値が違う)を使わない。`src/core/dmath.ts` と `rnd(s)` を使う。状態は素のデータで盤面の中だけに持つ。
- 2人の操作のズレ(通信の遅れ 30〜150ミリ秒)を前提にする。同時押しは15フレーム以上の幅で受け付ける。
- **相方の入力が届くまでの数フレームは、先読みで計算している。** 外れると「やられた」「見える人の入れ替わり」などが一瞬だけ起きて、無かったことになる。
  そういう大きな変化は、確かになるまで映さない・鳴らさない(絵は `src/plat/view.ts` の `settle`、音と粒は `src/game/client.ts` の `SURE`)。足したら、ここにも足す。
- わざと起こしている変わったこと(隠れた物が見える、跳んでいないのに床が替わる、など)は、不具合に見えないように、画面で理由を言う。
- 外部のライブラリ・画像・音声ファイルは入れない(見出しの書体だけ Google Fonts から読む。読めなくても成立する)。
  直下の `og.jpg` は、リンクを LINE や Discord に貼ったときの見出しの絵。ゲーム本体は読み込まない。
- **焼き置き(1回だけ描いて使い回す canvas と Pattern)は、いつでも消える。** ブラウザが GPU を立て直すと、全部まっさらになる。
  覚えておく所には `whenLost(() => 捨てる)` を必ず書く(`src/art/ink.ts`)。canvas は `bake()` か `brushOf()` で作る。
- `src` を直したら `index.html` も作り直して一緒にコミットする。版番号は中身から自動で決まり、版が違う2人はつながらず「開き直して」と案内される。
