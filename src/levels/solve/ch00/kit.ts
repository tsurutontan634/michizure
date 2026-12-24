// 序章と1章の自動操作で使い回す動き
import type { Bot, BotGen } from '../../../plat/bot.ts';

/** 端 ex まで走って、そのまま跳び、tx に着地 */
export function* leap(b: Bot, ex: number, tx: number): BotGen {
  const g = tx > ex ? 1 : -1;
  const d = g > 0 ? 'R' : 'L';
  if ((ex - b.col) * g < 1) yield* b.go(ex - g * 1.6); // 助走をとる
  yield* b.run(ex);
  // 反応が遅れている間も、走り続ける
  const j = b.jit;
  yield* b.react(d);
  b.jit = 0;
  yield* b.jumpTo(tx);
  b.jit = j;
}
/** ボタンを離してから跳ぶ(続けて跳ぶとき) */
export function* hop(b: Bot, tx: number): BotGen {
  yield* b.wait(4);
  yield* b.jumpTo(tx);
}
/** 部品 e の固さが消える(扉が開く)まで待つ */
export function* opened(b: Bot, n: number): BotGen {
  yield* b.until(() => b.ent('door', n).solid === 0, '', 900, '扉');
}
/** 二段跳びの下の人。相方が頭に乗ったら跳ぶ */
export function* liftUp(b: Bot): BotGen {
  yield* b.until(() => b.mate.on === 3 && Math.abs(b.mateCol - b.col) < 0.5, '', 900, '頭に乗る');
  yield* b.wait(14);
  yield* b.react();
  yield* b.hold('A', 30);
}
/** 二段跳びの上の人。頭に乗り、下の人が跳んだ頂点で跳んで tx へ */
export function* liftOff(b: Bot, tx: number): BotGen {
  yield* hop(b, b.mateCol);
  yield* b.until(() => b.me.on === 3 && !b.mate.on, '', 900, '持ち上げ');
  yield* b.wait(12);
  yield* b.react();
  yield* b.jumpTo(tx);
}
/** 列 c へ。相方が道をふさいでいたら、跳び越す */
export function* to(b: Bot, c: number): BotGen {
  for (let n = 0; n < 4; n++) {
    const d = c > b.col ? 1 : -1;
    const wall = () => {
      const g = (b.mateCol - b.col) * d;
      return g > 0 && g < 1.05 && Math.abs(b.mateRow - b.row) < 0.6 && (c - b.mateCol) * d > -0.4 && b.ground;
    };
    const g = b.go(c, { timeout: 600 });
    let hit = false;
    for (;;) {
      if (wall()) {
        hit = true;
        break;
      }
      const r = g.next();
      if (r.done) return;
      yield r.value;
    }
    if (hit) yield* hop(b, b.mateCol + d * 1.7);
  }
  yield* b.go(c);
}
