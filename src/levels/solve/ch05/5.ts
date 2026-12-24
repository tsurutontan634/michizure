// 5-5 の自動操作
import { word } from '../../../core/pad.ts';
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { both, climb, stickTo, stuck, top } from './1.ts';

const ban = (b: Bot): any => b.s.e.find((e) => e.t === 'bancho' && e.sec === b.s.sec)!;
const mid = (b: Bot): number => (b.col + b.mateCol) / 2;
/** 飛んで行く人の色は、C を押さなかった人の色。だから、へそと違う色の人が押す */
function* osu(b: Bot, pol: number, hold = ''): BotGen {
  yield* b.react(hold);
  if (b.me.pol !== pol) yield* b.tap('C', hold);
  yield* b.until(() => !both(b), hold, 60, '発射');
}
/** 同じ色になった2人が、また引き合う。色を変えるのはヅレ */
function* matta(b: Bot): BotGen {
  while (!both(b)) {
    if (b.i === 1 && b.me.pol === b.mate.pol && b.ground && b.mate.on > 0) {
      yield* b.tap('C');
      yield* b.wait(14);
    } else yield Math.abs(b.mateCol - b.col) > 4 && b.i === 0 ? word(b.mateCol > b.col ? 'R' : 'L') : 0;
  }
}
/** くっついたまま、2人の真ん中を x へ */
function* pair(b: Bot, x: number, tol = 0.3): BotGen {
  while (Math.abs(mid(b) - x) > tol) yield word(mid(b) < x ? 'R' : 'L');
  yield* b.wait(6);
}
/** 横撃ち。左の人がふんばる */
function* yoko(b: Bot, x: number, pol: () => number): BotGen {
  yield* pair(b, x);
  const h = b.col < b.mateCol ? 'B' : '';
  yield* b.hold(h, 8);
  yield* osu(b, pol(), h);
}
/** 肩車の上をヅレにして、右へずらす */
function* zurasu(b: Bot): BotGen {
  if (b.i === 1) {
    yield* climb(b);
    yield* b.hold('R', 26);
  } else yield* b.until(() => top(b, 1), '', 300, '肩車');
  yield* b.wait(b.i ? 2 : 28);
}

/** 拳を跳び越えながら x にいる。集合の間はふんばる */
function* koraeru(b: Bot, x: number): BotGen {
  for (;;) {
    const e = ban(b);
    if (!e || e.done || e.mode === 'open') return;
    if (e.mode === 'pull' || (e.mode === 'pull0' && e.t0 > 45)) {
      yield word('B');
      continue;
    }
    if (e.mode === 'fist' && b.ground) {
      const d = (e.ax + 32) / 32 - b.ox - b.col;
      if (e.back ? d < 0 && d > -7.4 : d > 0 && d < 4.9) {
        yield* b.hold('A', 24);
        continue;
      }
    }
    yield Math.abs(b.col - x) > 0.3 && b.ground && e.mode !== 'fist' ? word(b.col < x ? 'R' : 'L') : 0;
  }
}
function* chibi(b: Bot): BotGen {
  while (!ban(b).done) {
    yield* koraeru(b, b.i ? 13.5 : 9.5);
    if (ban(b).done) break;
    yield* matta(b);
    if (ban(b).mode !== 'open') continue;
    yield* yoko(b, 14.5, () => ban(b).pol);
    yield* b.until(() => ban(b).mode !== 'open' && b.ground, '', 300, '当たる');
  }
  yield* b.until(() => b.s.sec === 2, 'R', 700);
}

/** くず鉄の落ちない所 */
const suki = (b: Bot, r: number[]): number => {
  let best = 15;
  let bd = 99;
  for (let x = 12.5; x <= 17.5; x += 0.25) {
    const near = r.some((_, i) => i % 2 === 0 && Math.abs(r[i] / 32 - b.ox + 0.5 - x) < 2);
    if (!near && Math.abs(x - mid(b)) < bd) best = x, bd = Math.abs(x - mid(b));
  }
  return best;
};
function* chu(b: Bot): BotGen {
  while (!ban(b).done) {
    const e = ban(b);
    if (e.mode !== 'open') {
      if (!both(b)) yield* matta(b);
      else if (e.mode === 'pull' || (e.mode === 'pull0' && e.t0 > 40)) yield word('B');
      else {
        const x = e.mode === 'rain0' || e.mode === 'rain' ? suki(b, e.rocks) : 15.5;
        yield Math.abs(mid(b) - x) > 0.25 ? word(mid(b) < x ? 'R' : 'L') : 0;
      }
      continue;
    }
    yield* matta(b);
    if (!b.s.x.mag.bond.v) yield* zurasu(b);
    yield* b.until(() => e.mode !== 'open' || e.t0 < 120 || (e.t0 >= 182 && e.t0 < 300), '', 200, '色が変わる');
    if (e.mode === 'open') {
      yield* osu(b, e.pol);
      yield* b.until(() => e.mode !== 'open' && b.ground, '', 300, '当たる');
    } else if (b.i === 1) yield* b.tap('D', 'L'), yield* b.wait(8);
  }
  yield* b.until(() => b.s.sec === 3, 'R', 700);
}

/** 手が来ないうちに */
const te = (b: Bot): boolean => {
  const e = ban(b);
  return e.mode === 'rest' && e.t0 < 70;
};
/** 下の人が C→↑→C で、次の板へ飛ぶ */
function* rocket(b: Bot): BotGen {
  yield* b.react();
  yield* b.tap('C');
  yield* b.wait(12);
  if (!both(b) && b.ground) yield* b.hold('A', 8);
  yield* b.until(() => both(b), '', 200, '吸われる');
  yield* climb(b);
  yield* b.until(() => te(b), '', 300, '手が止む');
  yield* b.tap('C');
  yield* b.until(() => !both(b), '', 100, '発射');
}

/** とどめ。ミチは左の青緑の角、ヅレは青緑になって右の朱の角 */
function* todome(b: Bot): BotGen {
  const x = b.i ? 18.5 : 9.5;
  if (b.i === 1) yield* b.go(21.5);
  else yield* b.go(1.6);
  while (!ban(b).done) {
    yield* b.until(() => ban(b).mode === 'stuck' || ban(b).done, '', 400, '頭突き');
    if (ban(b).done) break;
    yield* b.react();
    if (b.i === 1) {
      while (b.me.pol > 0) yield* b.tap('C'), yield* b.wait(12);
    }
    yield* b.go(b.i ? x + 2.6 : x - 2.6);
    if (ban(b).mode !== 'stuck') continue;
    yield* b.jumpTo(x);
    yield* b.wait(8);
    yield* b.until(() => ban(b).mode !== 'up' && ban(b).mode !== 'stuck' || ban(b).up >= 32 * 9, '', 300, '上がる');
    if (ban(b).mode === 'up') yield* b.react(), yield* b.tap('C'), yield* b.wait(40);
  }
  yield* b.until(() => b.ground, '', 300);
  yield* b.go(b.i ? 27.8 : 26.8);
}

export const SOLVE: SecSolve[] = [
  {
    *m(b) { yield* hanamichi(b); },
    *z(b) { yield* hanamichi(b); },
  },
  { m: chibi, z: chibi },
  { m: chu, z: chu },
  {
    *m(b) {
      yield* b.until(() => both(b) && top(b, 1), '', 500);
      yield* b.go(8);
      yield* b.until(() => te(b), '', 400, '手が止む');
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => !both(b), '', 60);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板1');
      yield* rocket(b);
      yield* b.until(() => !!stuck(b, 0), '', 200, '板2');
      yield* b.until(() => !stuck(b, 1), '', 700);
      yield* b.until(() => !!stuck(b, 1) && b.mateRow < b.row - 2, '', 700, '相方が板3');
      yield* rocket(b);
      yield* b.until(() => b.row < 12, '', 200);
      yield* b.until(() => b.ground, 'R', 200, '出口');
      yield* b.go(12.6);
      yield* b.until(() => both(b), 'B', 600, '吸う');
      yield* b.until(() => b.s.sec === 4, 'R', 600);
    },
    *z(b) {
      yield* stickTo(b);
      yield* climb(b);
      yield* b.until(() => !both(b), '', 200);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板1');
      yield* b.until(() => !!stuck(b, 0), '', 700, '相方が板2');
      yield* rocket(b);
      yield* b.until(() => !!stuck(b, 1), '', 200, '板3');
      yield* b.until(() => b.mate.on > 0 && b.mate.grab === 2, '', 700, '相方が出口');
      yield* b.react();
      yield* b.tap('C');
      yield* b.until(() => both(b), '', 200, '吸われる');
      yield* b.until(() => b.s.sec === 4, 'R', 600);
    },
  },
  { m: todome, z: todome },
];
function* hanamichi(b: Bot): BotGen {
  const scrap = (n: number): any => b.s.e.filter((e) => e.t === 'magscrap')[n];
  for (const [n, x] of [[0, 5.5], [1, 15]] as const) {
    yield* matta(b);
    // 右の人が飛ぶ
    yield* yoko(b, x, () => scrap(n).pol);
    yield* b.until(() => !!scrap(n).done && b.ground, '', 200, '割れる');
    if (b.col < b.mateCol) yield* b.until(() => b.mateCol - b.col < 4.5, 'R', 200);
  }
  yield* matta(b);
  yield* pair(b, 26);
  yield* zurasu(b);
  yield* osu(b, scrap(2).pol);
  yield* b.until(() => !!scrap(2).done && b.ground, '', 200, '割れる');
  yield* b.go(b.col < b.mateCol ? 36.8 : 38.2);
  yield* b.until(() => b.s.sec === 1, '', 600);
}
