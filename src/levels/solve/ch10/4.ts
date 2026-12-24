// 10-4 の自動操作
import type { Bot, BotGen, SecSolve } from '../../../plat/bot.ts';
import { BotStuck } from '../../../plat/bot.ts';
import { word } from '../../../core/pad.ts';
import { T } from '../../../plat/consts.ts';
import { K1, plan1 } from '../../../plat/ents/fin.ts';
import { K2 } from '../../../plat/ents/fin2.ts';
import { finOf } from '../../../plat/rules/fin.ts';
import { skyOf } from '../../../plat/rules/sky.ts';
import type { Ent } from '../../../plat/state.ts';

const px = (b: Bot): number => b.me.x + b.me.w / 2;
const kami = (b: Bot, t: string): Ent => b.ent(t);
/** 転がってくる梅干しや鮭が近ければ true */
function danger(b: Bot): boolean {
  const h = b.me;
  return b.s.e.some((e) => {
    if ((e.t !== 'ume' && e.t !== 'sake') || e.wait > 0 || e.gone) return false;
    if (e.t === 'sake' && e.side !== h.g) return false;
    const dir = -Math.sign(e.vx);
    const d = (e.x + e.w / 2 - px(b)) * dir;
    const rel = Math.max(Math.abs(e.vx), Math.abs(e.vx) + h.vx * dir);
    return d > -4 && d < (e.w + h.w) / 2 + rel * 9 && Math.abs(e.y - h.y) < 60;
  });
}
/** 進む先のすぐ前を、梅干しが転がっている */
const ahead = (b: Bot, dir: number): boolean => b.s.e.some((e) => e.t === 'ume' && !e.gone && Math.abs(e.y - b.me.y) < 60 && (e.x + e.w / 2 - px(b)) * dir > 0 && Math.abs(e.x + e.w / 2 - px(b)) < 76);
/** 条件が成り立つまで、その場の近く(目標の列)にいながら、転がる物を跳び越える */
function* idle(b: Bot, cond: () => boolean, at: () => number, limit = 1500): BotGen {
  let jump = 0;
  for (let n = 0; n < limit; n++) {
    if (cond()) return;
    if (danger(b) && b.ground) jump = 20;
    let to = at();
    const k = kami(b, 'kami1');
    if (k?.act === 'fight') {
      // 梅干しが口から落ちてくる辺りには、立っていない
      const m = k.k - plan1(k.n).ume;
      const side = px(b) < k.cx ? -1 : 1;
      if (m > 0 && m < K1.ume + (k.n ? 110 : 46) && Math.abs(to - k.cx) < T * 6) to = k.cx + side * T * 6;
    }
    const d = to - px(b);
    const mv = Math.abs(d) < 10 ? '' : d > 0 ? 'R' : 'L';
    yield word(...(jump > 0 ? 'A' : ''), ...(jump > 0 || !b.ground || ahead(b, d > 0 ? 1 : -1) ? '' : mv));
    if (jump > 0) jump--;
  }
  throw new BotStuck('idle が終わらない');
}

/** 頭の上を越える。dir=1 なら左から右へ */
function* over(b: Bot, dir: 1 | -1): BotGen {
  const e = kami(b, 'kami1');
  const st = () => finOf(b.s);
  const c = dir === 1 ? [3, 4.4, 7.6, 10.4] : [27, 25.6, 22.4, 19.6];
  const n = e.n;
  const done = () => kami(b, 'kami1').n !== n || st().p[b.i] === 1;
  for (let tries = 0; tries < 9 && !done(); tries++) {
    if (b.me.y + b.me.h > e.fy - T * 4.5) {
      yield* idle(b, () => Math.abs(px(b) / T - b.ox - c[0]) < 0.4 && !danger(b) && !ahead(b, 1) && !ahead(b, -1), () => (b.ox + c[0]) * T);
      yield* b.jumpTo(c[0]);
      yield* b.go(c[1]);
      yield* b.jumpTo(c[2]);
      if (b.me.y + b.me.h > e.fy - T * 4.5) continue; // 板に乗りそこねた
    }
    yield* b.go(c[3]);
    // 頭が近くにあり、ムチが来ないとき
    const near = () => {
      const k = kami(b, 'kami1');
      const P = plan1(k.n);
      const gap = Math.abs(k.cx - px(b)) / T;
      const safe = k.k < P.muchi - 70 || k.k > P.muchi + K1.muchi + K1.sweep;
      return k.act === 'fight' && k.z < 4 && gap < 5.4 && safe && !P.jump.some((j) => k.k >= j - 40 && k.k < j + K1.tele + K1.air);
    };
    let low = false;
    for (let w = 0; w < 1600 && !near() && !done(); w++) {
      const k = kami(b, 'kami1');
      const P = plan1(k.n);
      // ムチが来るときは、板から降りる
      if (k.act === 'fight' && k.k > P.muchi + 2 && k.k < P.muchi + K1.muchi + K1.sweep && b.me.on) {
        low = true;
        break;
      }
      yield 0;
    }
    if (done()) return;
    if (low) {
      for (let t = 0; t < 24 && b.s.e.some((o) => o.t === 'ume' && Math.abs(o.x + 14 - px(b)) < 90); t++) yield 0;
      yield* b.hold('D', 3);
      yield* b.hold('DA', 6);
      yield* b.until(() => b.ground, '', 200);
      yield* idle(b, () => { const k = kami(b, 'kami1'); return k.act !== 'fight' || k.k >= plan1(k.n).rest - 8 || k.k < 60; }, () => (b.ox + c[0]) * T);
      continue;
    }
    yield* b.react();
    // 動く頭へ跳び移り、軸の向こうまで歩く
    for (let t = 0, air = false; t < 200 && !done(); t++) {
      const k = kami(b, 'kami1');
      const to = k.cx + dir * 14;
      const d = to - px(b);
      if (!b.me.on) air = true;
      if (air && b.me.on && b.me.y + b.me.h > k.fy - T * 5) break;
      const v = b.me.vx;
      const ahead = d - v * Math.abs(v) * 0.9;
      yield word(...(Math.abs(ahead) < 3 ? '' : ahead > 0 ? 'R' : 'L'), ...(t < 40 && !(air && b.me.on) ? 'A' : ''));
    }
  }
  // 向こう側へ降りる。梅干しが転がっている間は、頭の上で待つ
  for (let t = 0; t < 170 && b.me.on !== 1; t++) {
    const k = kami(b, 'kami1');
    const m = k.k - plan1(k.n).ume;
    const busy = k.act === 'fight' && m > -20 && m < K1.ume + (k.n ? 130 : 60);
    if (b.me.on && !busy && !b.s.e.some((o) => o.t === 'ume' && Math.abs(o.x - px(b)) < T * 6)) break;
    if (!b.me.on && b.me.y + b.me.h > k.fy - T * 5) break; // 頭より下まで落ちた
    const d = k.cx + dir * 8 - px(b) - b.me.vx * 7;
    yield word(Math.abs(d) < 8 ? '' : d > 0 ? 'R' : 'L');
  }
  yield* b.hold(dir === 1 ? 'R' : 'L', 26);
  yield* b.until(() => b.ground, '', 300);
}
/** 跳ねた下をくぐる。dir=1 なら左から右へ */
function* under(b: Bot, dir: 1 | -1): BotGen {
  const st = () => finOf(b.s);
  const k = () => kami(b, 'kami1');
  const n = k().n;
  const done = () => k().n !== n || st().p[b.i] === 1;
  while (!done()) {
    const P = () => plan1(k().n);
    const wind = () => k().act === 'fight' && P().jump.some((j) => k().k >= j + 4 && k().k < j + K1.tele);
    yield* idle(b, () => wind() || done(), () => k().cx - dir * T * 5.5);
    if (done()) return;
    yield* idle(b, () => k().z > 14 || k().act !== 'fight', () => k().cx - dir * 126, 80);
    yield* b.react(dir === 1 ? 'R' : 'L');
    for (let t = 0; t < 80 && (px(b) - k().cx) * dir < 132; t++) yield word(dir === 1 ? 'R' : 'L');
  }
}
/** 自分の回る向きに合わせて、上か下を選ぶ */
function* maki(b: Bot): BotGen {
  while (kami(b, 'kami1').act !== 'end') {
    const e = kami(b, 'kami1');
    if (e.act === 'maki' || finOf(b.s).p[b.i] === 1) {
      const side = px(b) < e.cx ? -1 : 1;
      yield* idle(b, () => { const q = kami(b, 'kami1'); return q.act === 'end' || (q.act === 'fight' && finOf(b.s).p[b.i] !== 1); }, () => kami(b, 'kami1').cx + side * T * 6);
      continue;
    }
    const side = px(b) < e.cx ? -1 : 1;
    const up = (b.i === 0) === (side === -1);
    yield* (up ? over : under)(b, -side as 1 | -1);
  }
  yield* b.until(() => b.s.sec > 0, '', 600);
}

/** 神様の下と上で待ち、2人ともそろったら、ミチが返す */
function* hasami(b: Bot): BotGen {
  let jump = 0;
  let wait = 0;
  for (let t = 0; t < 6000; t++) {
    const e = kami(b, 'kami2');
    if (e.act === 'end' || b.s.sec > 1) break;
    const v = e.moan ? 0 : e.dir * K2.spd[Math.min(2, e.n)];
    const to = e.cx + v * 14;
    const d = to - px(b);
    if (danger(b) && b.ground) jump = 20;
    let w = '';
    if (jump > 0) {
      jump--;
      w = 'A';
    } else if (Math.abs(d) > 16 && b.ground) w = d > 0 ? 'R' : 'L';
    if (b.i === 0 && jump === 0) {
      const [p, q] = b.s.h;
      const ok = [p, q].every((h) => h.on && Math.abs(h.x + h.w / 2 - to) < 42);
      const c = e.koge;
      const g = c ? b.s.h[c.who as 0 | 1].g : 0;
      const must = c && c.t > 34 && c.t < K2.kogeT - 14 && g === c.side; // 焼ける前に返す
      const bad = c && c.t > 12 && g !== c.side; // 返すと焼ける
      const fish = b.s.e.some((o) => o.t === 'sake' && Math.abs(o.x - p.x) < 260);
      if (must || (e.act === 'fight' && ok && !bad && !fish)) wait++;
      else wait = 0;
      if (wait > 3) {
        const at = skyOf(b.s).at;
        yield* b.tap('C');
        yield* b.wait(6);
        wait = skyOf(b.s).at === at ? 0 : -40;
        continue;
      }
    }
    yield word(...w);
  }
  yield* b.until(() => b.s.sec > 1, '', 600);
}
/** 左右に分かれて、同時ににぎる */
function* nigiri(b: Bot): BotGen {
  const side = b.i === 0 ? -1 : 1;
  for (let t = 0; t < 9000; t++) {
    const e = kami(b, 'kami3');
    if (b.s.over) return;
    const st = finOf(b.s);
    if (e.act === 'todome' && !e.bad && e.at > 50) {
      yield* b.tap('B');
      yield* b.wait(30);
      continue;
    }
    if (e.act !== 'fight' || e.tm < 70) {
      yield 0;
      continue;
    }
    const me = st.te[b.i];
    const o = st.te[1 - b.i];
    const tx = e.cx + side * T * 2.6 + e.vx * 6;
    const ty = e.cy + e.vy * 6;
    const dx = tx - me.x;
    const dy = ty - me.y;
    const fit = (h: { x: number; y: number }, s: number) => Math.abs(h.x - e.cx - s * T * 2.6) < 26 && Math.abs(h.y - e.cy) < 30;
    if (fit(me, side) && fit(o, -side) && !me.numb && !o.numb) {
      yield* b.tap('B');
      yield* b.wait(18);
      continue;
    }
    yield word(...(Math.abs(dx) > 6 ? (dx > 0 ? 'R' : 'L') : ''), ...(Math.abs(dy) > 6 ? (dy > 0 ? 'D' : 'U') : ''));
  }
}
export const SOLVE: SecSolve[] = [{ m: maki, z: maki }, { m: hasami, z: hasami }, { m: nigiri, z: nigiri }];
