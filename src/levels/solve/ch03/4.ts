// 3-4 の自動操作。左右は盤面の向きで書き、鏡の人のぶんは press で裏返す(画面の中では、押した方へ動いている)
import { BTN } from '../../../core/types.ts';
import type { Bot, BotFn, BotGen, SecSolve } from '../../../plat/bot.ts';
import type { Ent } from '../../../plat/state.ts';
import { isMirror } from '../../../plat/rules/see.ts';
import { HIT1, HIT2 } from '../../ch03/4.ts';

/** 盤面の向きで書いた手順を、その人の画面の向きに直して押す */
const mirrored = (f: BotFn): BotFn => function* (b) {
  for (const w of f(b)) {
    const x = b.s.x.see;
    let m = isMirror(x, b.i);
    // 替わった直後は、押していた向きのまま動く
    const q = x.keep[b.i];
    if (q.t > 0) {
      const raw = (w & BTN.RIGHT ? 1 : 0) - (w & BTN.LEFT ? 1 : 0);
      if (raw && raw === q.out && q.raw) m = q.raw !== q.out;
    }
    yield m ? (w & ~(BTN.LEFT | BTN.RIGHT)) | (w & BTN.LEFT ? BTN.RIGHT : 0) | (w & BTN.RIGHT ? BTN.LEFT : 0) : w;
  }
};
/** 並びで分ける(右にいる人が先頭) */
const line = (f: (b: Bot, first: boolean) => BotGen): SecSolve => {
  const g = mirrored(function* (b) {
    yield* b.wait(1);
    yield* f(b, b.col > b.mateCol);
  });
  return { m: g, z: g };
};

// ① 二人箱。当たりのボタンの列へ、2人で同じ側から押す
const HOME = [3, 8, 18, 23];
function* push(b: Bot, first: boolean, to: number): BotGen {
  const box = b.ent('niko');
  const at = (): number => box.x / 32 - b.ox;
  for (let n = 0; n < 12 && Math.abs(at() - to) > 0.25; n++) {
    const dir = to > at() ? 1 : -1;
    const side = (c: number): boolean => (dir > 0 ? c < at() - 0.2 : c > at() + 2.2);
    if (!side(b.col)) {
      // 反対側にいる。箱を跳び越える。箱に近い人から
      const mid = at() + 1;
      if (!side(b.mateCol) && Math.abs(b.col - mid) > Math.abs(b.mateCol - mid)) yield* b.until(() => side(b.mateCol) && Math.abs(b.mateCol - mid) > 2.4, '', 600, '前の人');
      yield* b.go(dir > 0 ? at() + 2.7 : at() - 0.7);
      yield* b.wait(3);
      yield* b.jumpTo(at() + 1);
      yield* b.wait(3);
      // 先に越えた人は、後ろに1人ぶん空けて立つ
      const gap = side(b.mateCol) ? 0.6 : 2.4;
      yield* b.go(dir > 0 ? at() - gap : at() + 2 + gap);
      yield* b.wait(3);
    }
    yield* b.until(() => side(b.mateCol) && b.mate.on !== 0, '', 600, '同じ側');
    yield* b.react();
    yield* b.until(() => (dir > 0 ? at() >= to - 0.08 : at() <= to + 0.08), dir > 0 ? 'R' : 'L', 900, '押す');
  }
}
function* s1(b: Bot, first: boolean): BotGen {
  const ok = (n: number) => b.until(() => b.s.e.filter((e) => e.t === 'omoshi' && e.st).length > n, '', 300, `当たり${n}`);
  yield* push(b, first, HOME[HIT1[b.pat]]);
  yield* ok(0);
  yield* push(b, first, HOME[HIT2[b.pat]]);
  yield* ok(1);
  const box = b.ent('niko');
  if (box.x / 32 - b.ox > b.col) {
    yield* b.go(box.x / 32 - b.ox - (first ? 0.8 : 1.9));
    if (!first) yield* b.until(() => b.mateCol > box.x / 32 - b.ox + 2.4, '', 400);
    yield* b.jumpTo(box.x / 32 - b.ox + 1);
    yield* b.wait(3);
  }
  yield* b.go(first ? 32.2 : 31.2);
}

// ② 矢の廊下。相方の向く方を声で教える。ふんばって受ける
function* s2(b: Bot, first: boolean): BotGen {
  yield* b.go(first ? 3.4 : 2.6);
  if (first) {
    yield* b.jumpTo(6);
    yield* b.wait(3);
    yield* b.jumpTo(9);
  } else {
    yield* b.go(3.2);
    yield* b.until(() => b.col > 4.4, 'R', 60);
    yield* b.until(() => b.ground, b.col < 6 ? 'R' : '', 120);
    yield* b.go(6.6);
    yield* b.jumpTo(9);
  }
  yield* b.go(13);
  const y = () => b.ent('yabu');
  const r = first ? 0 : 1;
  while (y().st !== 2) {
    const q = y().q.find((v: { r: number; t: number }) => v.r === r && v.t < 40);
    const a = b.s.e.find((e) => e.t === 'ya' && !e.gone && e.i === b.i);
    const d = a ? Math.sign(a.vx) : q ? q.d : 0;
    if (!d || b.me.face === -d) yield* b.hold(d ? 'B' : '', 1);
    else {
      yield* b.react();
      yield* b.hold(d > 0 ? 'L' : 'R', 2);
    }
  }
  yield* b.wait(5);
  if (first) {
    yield* b.go(18.6);
    yield* b.go(20.6, { tol: 0.4 });
    yield* b.go(28.9);
  } else {
    yield* b.go(19.5);
    yield* b.jumpTo(21);
    yield* b.wait(3);
    yield* b.jumpTo(23.6);
    yield* b.go(27.8);
  }
}

// ③ だーれだ。役0が下、役1が上。島で交代
function* under(b: Bot, stops: [string, number, number][], end: number): BotGen {
  yield* b.until(() => b.mate.on === 3, '', 600, '乗るのを待つ');
  yield* b.wait(20);
  for (const [k, a, c] of stops) {
    if (k === '割') {
      yield* b.until(() => b.col > a, 'R', 600);
      yield* b.until(() => !b.s.e.some((e) => e.t === 'suika' && !e.gone && Math.abs(b.entCol(e) - c) < 1), '', 600, 'スイカ');
      yield* b.react();
    } else if (k === '跳') {
      yield* b.until(() => b.col > a - 0.6, 'R', 600);
      yield* b.react('');
      yield* b.until(() => b.col > a, 'R', 600);
      yield* b.jumpTo(c, { keys: '' });
      yield* b.wait(8);
    } else {
      // 梁。上の人がしゃがむのを待って、くぐる
      yield* b.until(() => b.col > a, 'R', 600);
      yield* b.until(() => b.mate.h < 30, '', 300, 'しゃがむ');
      yield* b.until(() => b.col > c, 'R', 600);
    }
  }
  yield* b.go(end);
}
function* over(b: Bot, ducks: [number, number][], until: number): BotGen {
  yield* b.until(() => b.mate.on !== 0, '', 200);
  yield* b.jumpTo(b.mateCol);
  yield* b.until(() => b.me.on === 3, '', 60, '頭に乗る');
  while (b.col < until) {
    const s = b.s.e.find((e) => e.t === 'suika' && !e.gone && b.entCol(e) > b.col && b.entCol(e) - b.col < 1.75);
    const d = ducks.some(([p, q]) => b.col > p && b.col < q);
    if (s) {
      yield* b.tap('B');
      yield* b.wait(8);
    } else yield* b.hold(d ? 'D' : '', 1);
  }
}
function* s3(b: Bot): BotGen {
  const st = () => b.s.x.see;
  // はじめは、下駄に近い人(先にいる人)が下
  if (b.col > b.mateCol) {
    yield* b.until(() => st().geta === b.i, 'R', 200, '下駄');
    yield* b.go(3.6);
    yield* under(b, [['割', 6.6, 8], ['跳', 9.4, 12.6], ['梁', 12.9, 15.3]], 18.3);
    yield* b.until(() => b.mate.on === 1, '', 300, '降りる');
    yield* b.until(() => st().geta === 1 - b.i, '', 400);
    yield* b.wait(6);
    yield* over(b, [[20.6, 25]], 32.2);
    yield* b.jumpTo(b.col + 1.3);
    yield* b.go(42.1);
  } else {
    yield* b.until(() => st().geta >= 0, '', 300);
    yield* b.wait(20);
    yield* over(b, [[12.6, 16]], 18.1);
    yield* b.wait(6);
    yield* b.jumpTo(19.4);
    yield* b.until(() => st().geta === b.i, 'R', 200, '下駄2');
    yield* b.go(19.3);
    yield* under(b, [['梁', 20.9, 24.4], ['割', 23.4, 25], ['跳', 26.4, 29.6], ['割', 28.9, 30]], 32.6);
    yield* b.until(() => b.mate.on === 1, '', 300, '降りる');
    yield* b.go(41);
  }
}

// ④ 合わせ鏡。せーの、で同じ形に跳ぶ
const STEP: [number, number][] = [[8, 4], [12, 6], [8, 8], [4, 10], [8, 12], [12, 14]];
function* s4(b: Bot, first: boolean): BotGen {
  const c = (x: number): number => (first ? 30 - x : x);
  if (first && b.col < 15) yield* b.go(27);
  if (!first && b.col > 15) yield* b.go(3);
  yield* b.until(() => b.ent('futa').st === 2 && b.s.x.see.sym === 0, '', 900, '渡し板');
  yield* b.go(c(4.4));
  for (const [x] of STEP) {
    yield* b.until(() => b.mate.on !== 0 && Math.abs(b.mateRow - b.row) < 0.4 && b.s.x.see.sym === 0, '', 300, 'せーの');
    yield* b.wait(18);
    yield* b.react();
    // 板の近い方の端へ寄って、まっすぐ跳ぶ
    yield* b.jumpTo(c(x));
    yield* b.wait(4);
  }
  yield* b.until(() => b.mate.on !== 0 && Math.abs(b.mateRow - b.row) < 0.4, '', 300);
  yield* b.wait(18);
  yield* b.jumpTo(c(14));
  yield* b.until(() => b.s.sec > 3, '', 600, '鏡が割れる');
}

// ⑤ 相合い傘。口の見えた人が「だるま」「猫」と叫ぶ。画面ではなく声を信じて押す
function* s5(b: Bot): BotGen {
  const e = () => b.ent('gasa');
  const def = b.lv.ents[e().d];
  yield* b.until(() => e().st === 1, '', 400, '傘');
  while (e().st === 1) {
    const k = e().k;
    const g = e().g[Math.min(k, 8)];
    const mid = e().bx + ((def.open ?? [2, 6, 11])[g] + 3.5) * 32;
    let last = 0;
    if (k > 0) yield* b.wait(12);
    yield* b.react();
    while (e().st === 1 && e().k === k) {
      const d = mid - (e().x + e().w / 2 + e().vx * 7);
      last = Math.abs(d) < (last ? 6 : 14) ? 0 : Math.sign(d);
      yield* b.hold(last > 0 ? 'R' : last < 0 ? 'L' : '', 1);
    }
  }
  yield* b.until(() => b.ground, '', 200);
  yield* b.go(b.i ? 28.9 : 28.1);
}
void ((_: Ent) => 0);

const same = (f: BotFn): SecSolve => ({ m: mirrored(f), z: mirrored(f) });
export const SOLVE: SecSolve[] = [line(s1), line(s2), same(function* (b) { yield* b.wait(1); yield* s3(b); }), line(s4), same(s5)];
