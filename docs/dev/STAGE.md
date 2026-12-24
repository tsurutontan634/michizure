# ステージ担当の手引き

章を1つ、縁の力・部品・絵・音・ステージ・自動操作まで通して作る人のための資料。
読む順: `SPEC.md` → 自分の章の設計書 `docs/design/` → この手引き → `ART.md` と `ART2.md` の「確かめ方」 → エンジン本体
(`src/plat/` の consts, state, level, reg, phys, hero, step, flow, ents/base, view, look, bot, run)。
手本: 縁の力は `rules/flip.ts`(短い)と `rules/rope.ts`(長い)、試験は `tests/plat-rope.test.ts` と `tests/plat-hooks.test.ts`。

## 1. 置き場所
章ごとに次のファイルだけを書く。もう空の形で置いてあり、それぞれの `all.ts` から読み込まれている(`all.ts` は触らない)。
| ファイル | 中身 |
|---|---|
| `src/plat/rules/<鍵>.ts` | 縁の力。`registerRule('<鍵>', {...})` |
| `src/plat/ents/<鍵>.ts` | その章だけの部品。`registerEnt('名前', {...})`。長くなったら分けてよい |
| `src/plat/look/<鍵>.ts` | 部品と縁の絵、粒、音。`registerEntLook` `registerRuleLook` `registerPart` `registerSfx` |
| `src/levels/ch<NN>/<n>.ts` | ステージ。1ステージ1ファイルで `registerStage({...})` |
| `src/levels/solve/ch<NN>/<n>.ts` | そのステージをクリアする自動操作 `export const SOLVE: SecSolve[]`(区画の順) |
| `tests/plat-<鍵>.test.ts` | 縁の力の試験 |

**ほかの章は別の人が同時に書いている。** 書きかけに巻き込まれないよう、道具は必ず `MZ_CH=<自分の章2桁>` を付けて動かす(例 `MZ_CH=03 node tools/stage.ts 3-1`)。
ほかの章のファイルは空として扱われる。試験は `MZ_CH=03 node --import ./tools/only.mjs --test tests/plat-*.test.ts`。ほかの章の部品を借りるなら `MZ_CH=06,07`。
ほかの章のファイルから `import` しない(部品は名前で呼ぶ。計算を共有したいときは共有のファイルへ移す)。

共有のファイル(エンジン本体、`ents/base.ts`、`view.ts`、`src/art/*`、`src/game/*`)は他の章の担当と同時に使っている。
- 仕組みが足りないときは、まず下の差し込み口で書けないかを考える。ほとんどは書ける。
- どうしても直すなら、最小の追加だけを Edit ツールで行い(ファイル全体を書き直さない)、既存の動きを変えない。直後に
  `node --test tests/plat-*.test.ts` を通し、最後の報告に「何を、なぜ」を書く。
- `git` の操作はしない。まとめ役が行う。

## 2. 地図
```ts
registerStage({
  id: '3-1', ch: 3, name: '床あるって!', theme: 'me', music: 'ch3', rules: { see: true },
  par: { time: 200, deaths: 6 },           // 金メダルの目安(秒と、やられた回数)
  intro: ['…'], outro: ['…'],               // ムスビさまの一言。1行が1画面。章の最初と最後のステージに
  sections: [{ hint: '見える方が、声で教える', map: `…`, ents: {...}, tiles: {...} }, …],
});
```
- 1文字=1タイル(32px)。`dir:'h'`(標準)は区画を左から右へ、`'v'` は下から上へつなぐ。`shift` で前の区画とのずれ(横並びなら縦に何タイル)。
- `music` は `ch1`〜`ch9`(各章)`shusho` `boss`(ボス戦) `final`(最終決戦) `tower`。`theme` は `ART2.md` の情景の id。
- 使える文字: `.` 空 / `#` 地面 / `=` すり抜け床 / `i` 氷 / `(` `)` ベルト左右 / `X` つるつるの壁(つかめない) / `^ v { }` とげ(上下左右) / `~` 液体(落ちたらやられる) /
  `r` `b` 朱・青緑の跳ね床 / `N` `S` 磁石面 / `M` 鉄 / `P` 穴を開けられる白い面 / `p` 縄の杭。
- 決まった部品の文字: `1` `2` 2人の出発点 / `C` 灯籠(区画の頭に必ず1つ。最初の区画は `1` `2` でもよい) / `G` 鳥居(最後の区画。文字の位置が足元の中央、幅3高さ3) /
  `*` 具(1ステージ3つ) / `Y` バネ / `x` 壊れるブロック / `c` 崩れる床。
- ほかの文字は、その区画の `ents` か `tiles` で決める。`tiles: { a: { as: '=', see: 0 } }` は「ミチの画面にだけ見えるすり抜け床」。
- **盤面の左右の外は壁、上と下の外は空**。落下でやられるのは盤面全体の下端より下。高さの違う区画が並ぶと、低い所まで落ちて待たされるので、
  奈落の底には `~` を敷くか、区画の高さをそろえる。天井の上を歩かれないよう、必要なら最上段まで `#` で塞ぐ。
- 区画の設定: `rules`(ここから変わる縁)、`hint`(灯籠がともったときの一言。20字まで)、`zoom`(0.8で広く)、
  `cam`(`'me'` 自分を追う・標準 / `'both'` 2人の中点を同じ枠で / `'fix'` 区画全体 / `[x,y,w,h]` 区画内の範囲を固定で)、
  `pats`(型の数)、`opt`(章の仕組みへ渡す自由な設定。`k.lv.secs[k.s.sec].opt`)。
- 型: `pats: 8` とすると、開始時と、やり直すたびに 0〜7 から直前と違う番号を選ぶ。部品の `pos: [[dx,dy],…]` で番号ごとの位置、`pats: [0,3]` でその番号のときだけ存在、を決める。
  今の番号は `s.pat[区画]`、自動操作では `b.pat`。覚えて解く遊びにしたくない所で使う。
- 縦に登るステージでは、`registerStage` に `up: 100` のように書くと、カメラがその分だけ上を広く映す(下にいる人は画面に残る)。
- 番号から毎回同じ物を作るステージ(無限塔)は `registerMaker('tw-', (id) => StageDef)`。`src/levels/ch11.ts`。検査は `node tools/tower.ts`。
- 部品に共通の項目: `dx dy`(文字からのずれ、タイル)、`see`(0/1 その人にだけ見える)、`only`(0/1 その人にだけ固い)、`ch`(信号)。

## 3. 基本の部品(`ents/base.ts` のコメントに全部の項目がある)
| 種類 | 主な項目 |
|---|---|
| spring | dir U/D/L/R, pow(12=約5タイル 14.5=約7 17=約10) |
| crumble / fall | w, delay, back(戻るまで。0で戻らない), full |
| brk | w h hp。爆発・パンチ・大岩で壊れる(`ENTS[t].smash`) |
| mover | w, path[[dx,dy]…], spd, wait, mode: pingpong cycle sig once ride, need(人数), full(固い箱), h, phase |
| pan(天秤) | pair, range, spd, stay / seesaw: w, amp |
| btn | ch, mode: hold toggle once timed(time), side D/U/L/R, who, heavy, w |
| zone | w h ch need latch who(見えない範囲。人がいる間だけ信号) |
| logic | op: and or not latch delay, in:[信号…], ch, time |
| door | ch, w h, need, inv, latch, dir(開く向き), spd |
| saw dart laser press fan boulder | それぞれ dir every phase spd path r など |
| rise / chase | せり上がる・追ってくる。to spd back catchup delay kind。その区画の灯籠がともると動く(ch でも可)。rise は keep(灯籠がともる・やり直すたびに、灯籠の下◯タイルから始め直す)と spds(区画ごとの速さ)も |
| box / key / lock / cannon / walker / flyer / sign / deco | 押せる箱、鍵と錠、人間大砲、敵、立て札(text)、飾り |

## 4. 縁の力と部品を書く
差し込み口は `src/plat/reg.ts` の `RuleMod` と `EntType`。1フレームの順番:
信号 → 部品の `step` → `pre` → `pad`(入力の差し替え) → 2人の操作(`control` → `mul` → 基本の操作 → `onJump`) → `force` → 移動(`move` か基本の移動) → `post` → 持ち物 → 部品の `touch` → とげと落下 → ゴール。
- 状態は `s.x.<鍵>`(章の置き場)か、部品 `e` の項目に持つ。`start(k)` で作る。`s.x` は灯籠の時点の値に戻ってから `start` が呼ばれるので、毎回作り直すか、残すかを意識する。
- `start` は「開始時・灯籠で縁が切り替わったとき・やり直したとき」に呼ばれる。2人の体(`s.h`)はやり直しで新しくなる。
- 体の大きさは `setBody`、押し出しは `heroX` / `heroY`(相方と箱も押す)、壁までの距離は `sweepX` / `sweepY`、固い部品を動かすのは `moveSolid`(乗っている人も運ぶ)。
  h.x や h.y へ直接書くのは、瞬間移動のときだけ。書いた後は `isFree` で埋まっていないことを確かめる。
- 2人で1つの物を動かす(神輿、ロボ、手つなぎ、くっつき)ときは `move` で2人とも引き受け、位置を自分で決める。盤面から外すなら `h.gone = 1`。
- **2人の操作のズレを15フレーム未満で要求しない。** 「片方が押してから45フレーム以内にもう片方」の形にする。
- 相方の合図や状態は、必ず両方の画面に見える形で出す(音だけ、片方の画面だけ、にしない。3章の「見え分け」を除く)。
- 音と粒は `k.fx('名前', x, y, a, b)`。盤面の計算で乱数が要るときは `rnd(s)`。`Math.sin` などは禁止(`dmath.ts` を使う)。
- 誰のせいかを正しく数える: `k.kill(i, 'boom', by)` の `by` で、原因を作った人を渡す(2 ならどちらにも数えない)。あとで落ちる原因を作ったときは `h.pushT = 40` を付けておくと相方のせいになる。
- 手ごたえ: `k.stop(6)` で盤面を6フレーム止める(爆発、ボスへの命中、大きな着地)。揺れと粒は fx で同時に出す。乱発しない。
- 体で触れる以外の拾い方で具を取らせるときは `takeGu(e, i, k)`(`ents/base.ts`)。盤面から外れた人(`h.gone`)には `touch` が呼ばれないので、乗り物の側で具・灯籠・鳥居の判定を行う(灯籠と鳥居は `h.x h.y` を見ているので、位置を合わせておけば反応する)。
- 体格は `h.size`(-1 0 1)と `SIZE_BOX`、`setBody`。
- 結果画面の「賞」に使える統計は、章ごとに `s.st.<名前> = [0,0]` を足してよい(`start` で無ければ作る)。`src/game/awards.ts` に出したい賞は報告に書く。

## 5. 絵・粒・音
- 部品: `registerEntLook('名前', (c, e, d, k, layer) => …)`。`layer` は back / mid / front(世界座標)。`e.hud = 1` の部品は `'hud'`(画面座標 960x540)でも呼ばれる(ボスの体力など)。
- 縁: `registerRuleLook('鍵', { back, front, screen, hud, pose, cam, mirror })`。`screen` は暗闇や霧、`pose` は主役の絵の差し替え、`cam` はカメラの狙い。
- 見えない部品の代わりの絵: `registerHiddenLook`。`k.eye` が「だれの目か」(-1 は全部見える)。
- 主役の位置は `k.at[i]`(補間済み)を使う。部品の補間は `k.prev.e` から同じ id を探して `k.v.a` で混ぜる(速く動く物だけでよい)。
- 出来事: `k.fx('bomb_boom', x, y, a, b)` を出し、`registerFxLook('bomb_boom', (f, x, y, a, b) => { f.play('boom'); f.emit('boom', x, y, 80); f.shake(12); })` で音・粒・揺れに変える。
  名前が `src/audio/names.ts` にあれば、登録しなくても音だけは鳴る。
- 粒は `registerPart` / `registerShape`(`src/art/parts.ts`)、音は `registerSfx`(`src/audio/index.ts`。まだ無ければ `src/audio/names.ts` の名前から選んで `fx` を出し、後で足す)。
- 色は `PAL` と舞台の `k.theme` から。見た目の質は `ART.md` の水準。当たりの箱と絵を一致させ、危ない物は赤紫〜黒でそろえる。絵文字は使わない。
- 描画の中で盤面を書き換えない。画面側の記憶(ばね、残像など)は、モジュールの変数でよいが、盤面には影響させない。

## 6. 自動操作と検査(ここを通ったものだけが「できた」)
`SOLVE['3-1'] = [{ *m(b) {…}, *z(b) {…} }, …]`。`src/plat/bot.ts` の `Bot`(go run jumpTo until tap hold wait waitMate react、col row mateCol mateRow ent sig pat)で書く。
列と行は区画の地図の数え方(左上が0)。
| 命令 | 確かめること |
|---|---|
| `node tools/stage.ts 3-1 --map` | 地図と区画の形 |
| `node tools/stage.ts 3-1 --sec 2 --view 20` | 区画2だけを動かし、20フレームごとに文字で表示 |
| `node tools/stage.ts 3-1 --roll` | 最後まで通る。盤面に変な値がない。巻き戻してもズレない |
| `node tools/stage.ts 3-1 --human 10` | 反応に最大10フレームの遅れを混ぜて20回。**各区画16回以上の成功**が目安 |
| `node tools/stage.ts 3-1 --fuzz` | でたらめな操作を流し続けても、落ちない・値が壊れない・ズレない |
| `node tools/solo.ts 3-1` | 1人だけで抜けられない(設計で許した区画は報告に理由を書く) |
| `node tools/shot.mjs --solve 3-1 --sec 2 --at 60,200 --me 0 --dir <scratchpad>` | 実際の画面。必ず Read で見て、直す |
| `node --test tests/plat-*.test.ts` | エンジンと縁の試験 |
| `npx tsc --noEmit` | 型(自分のファイルの間違いを0にする) |

自動操作は「うまい人の手順」を素直に書く。1フレームの精度に頼る操作や、待ち時間の決め打ちで合わせた操作は、遊ぶ人にもできない。
条件(`until` `waitMate`)で相方に合わせる。通らないときは、自動操作ではなく地形の方を疑う。

## 7. 合格の条件
1. 設計書の全ステージが、上の検査を全部通る。
2. 詰まない: どこに落ちても、やられるか、登って戻れるか、のどちらかになる。2人がどんな順番で動いても、進めない状態で止まらない。ボタンを踏み残したまま閉じ込められない。
3. 初めての人が、画面だけを見て10秒以内に「何をするか」が分かる。分からない所は、配置・絵・立て札・一言で直す。
4. 記憶に残る場面が、絵と音と揺れで本当に気持ちよく見える(画面を撮って確かめる)。
5. 設計から変えた所、削った所、まだ弱い所を、報告に正直に書く。
