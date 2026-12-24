// 縁日「二人羽織」の自動操作。
// 手の人は、顔の人の声(「もっと右」「上」「そこ!」)が届いてから動く。声が届くまでの間と、動かす長さの狂いで腕前をまねる。
import { BTN } from '../../core/types.ts';
import type { MiniBot, MiniBots } from './types.ts';

interface Skill {
  /** 声をかけて、相手が動き出すまで */
  say: number;
  /** 動かす長さの狂い(割合) */
  err: number;
  /** 顔の人のうっかり(冷まさない、口を閉じ忘れる) */
  slip: number;
}
const gauss = (r: () => number): number => (r() + r() + r() + r() + r() + r() - 3) * 1.41;

function hand(k: Skill, s: any, m: any, rnd: () => number, lag: number): number {
  // 声が届くまで + 手が止まるまで + 見え方の遅れ
  const say = k.say + 10 + lag;
  const h = s.h;
  if (m.run > 0) {
    m.run--;
    return m.bits;
  }
  if (m.wait > 0) {
    m.wait--;
    return m.keep;
  }
  // 次の声。目当ての場所までの向きと長さ
  const soup = s.at >= s.order.length;
  if (soup) {
    const dx = s.m.x - h.x;
    if (Math.abs(dx) > 0.7) {
      m.keep = 0;
      m.bits = dx > 0 ? BTN.RIGHT : BTN.LEFT;
      m.run = Math.max(2, Math.round((Math.abs(dx) / 0.1) * (1 + gauss(rnd) * k.err)));
      m.wait = say;
      return 0;
    }
    // のどの様子を聞きながら傾ける
    if (s.soup.lift < 1) m.up = 1;
    else if (s.soup.thr > 58 - k.err * 20) m.up = 0;
    else if (s.soup.thr < 34) m.up = 1;
    m.keep = BTN.A | (m.up && s.m.open ? BTN.UP : 0);
    m.wait = Math.round(say * 0.5);
    return m.keep;
  }
  const want = s.order[s.at];
  const has = h.hold >= 0;
  m.keep = has ? BTN.B : 0;
  m.wait = Math.round(say + rnd() * k.say);
  if (s.sl.on) {
    m.wait = 6;
    return m.keep;
  }
  if (has && s.items[h.hold].k !== want) {
    m.keep = 0;
    return 0;
  }
  const it = s.items[want];
  let tx = has ? s.m.x : it.x;
  let ty = has ? s.m.y : it.y;
  // まだ熱いうちは、口の下で待つ
  if (has && h.temp > 40 && !m.rash) ty -= 1.5;
  else if (has) ty -= 0.1;
  if (!has && h.y < 2.4 && Math.abs(tx - h.x) > 1.2) ty = Math.max(ty, 1.2);
  const dx = tx - h.x;
  const dy = ty - h.y;
  const near = has ? 0.36 : 0.45;
  if (dx * dx + dy * dy < near * near) {
    if (!has && it.on) {
      m.keep = BTN.B;
      m.rash = rnd() < k.slip;
      m.wait = lag + 6;
      return BTN.B;
    }
    m.wait = 10;
    return m.keep;
  }
  // 大きくずれている方から直す。持ったら先に上へ
  const horiz = Math.abs(dx) > Math.abs(dy) * (has ? 1.4 : 0.8);
  const d = horiz ? dx : dy;
  m.bits = m.keep | (horiz ? (d > 0 ? BTN.RIGHT : BTN.LEFT) : d > 0 ? BTN.UP : BTN.DOWN);
  m.run = Math.max(2, Math.round((Math.abs(d) / 0.1) * (1 + gauss(rnd) * k.err)));
  return m.keep;
}

function face(k: Skill, s: any, m: any, rnd: () => number): number {
  const h = s.h;
  const f = s.m;
  if (s.at >= s.order.length) return s.soup.lift > 0.5 ? BTN.A : 0;
  if (s.sl.on) return BTN.A;
  const lid = s.on.some((o: any) => o.w > 2);
  if (lid && h.hold < 0 && f.shake === 0 && rnd() < 0.05) return BTN.C;
  if (h.hold < 0) {
    m.forget = rnd() < k.slip;
    return 0;
  }
  const dx = h.x - f.x;
  const dy = h.y - f.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (h.temp > 38 && !m.forget) return d < 2.4 ? BTN.B : 0;
  let w = 0;
  // 手が止まってから、口の方で迎えに行く
  if (d < 2 && Math.abs(h.vx) + Math.abs(h.vy) < 0.03) {
    if (dx > 0.2) w |= BTN.RIGHT;
    else if (dx < -0.2) w |= BTN.LEFT;
    if (dy > 0.2) w |= BTN.UP;
    else if (dy < -0.2) w |= BTN.DOWN;
  }
  if (d < 1.6) w |= BTN.A;
  return w;
}
const make = (k: Skill): MiniBot => (s, who, f, mem, rnd) => (s.ph !== 'eat' ? 0 : s.face === who ? face(k, s, mem, rnd) : hand(k, s, mem, rnd, f - s.f));

const good = make({ say: 5, err: 0.12, slip: 0.03 });
const fair = make({ say: 25, err: 0.28, slip: 0.12 });
const poor = make({ say: 36, err: 0.42, slip: 0.36 });
const none: MiniBot = () => 0;
export const bots: MiniBots = { 上手: [good, good], 普通: [fair, fair], 下手: [poor, poor], 片方棒立ち: [fair, none] };
