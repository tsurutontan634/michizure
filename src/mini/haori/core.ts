// 縁日「二人羽織 替え玉ラーメン」の盤面。
// 卓上は横12×縦9の座標(x は -6〜6、y は上が大きい)。顔の人は見えるが手が使えず、手の人は見えない。
import { approach, clamp, len } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値 ─────────
export const ROUND = 75 * 60;
export const DONE = 130;
export const SWAP = 240;
export const REPLAY = 400;
const HAND_V = 6 / 60;
const HAND_A = HAND_V / 10;
const FACE_V = 4 / 60;
export const PINCH = 0.6;
/** 具のゆれ: 戻る強さ、減り方、手の動きの効き、落ちる角度(50度) */
const SWING_W = 0.15;
const SWING_D = 0.05;
const SWING_K = 0.8;
export const SWING_MAX = 0.873;
export const COOL = 40;
const HOT_STOP = 60;
const BITE_STOP = 45;
export const SLURP = 60;
export const EAT_R = 0.5;
const EAT_T = 10;
/** 顔に当たってから張りつくまで */
const STICK_T = 16;
export const SOUP = 200;
export const PTS = { bite: 100, soup: 200, sec: 4, stain: 20 };
export const MARKS: [number, number, number] = [600, 1000, 1500];
/** 丼 */
export const BOWL = { x: 0, y: 1, r: 3 };
const SLOTS: [number, number][] = [[-2.05, 1.35], [-0.7, 1.05], [0.7, 1.35], [2.05, 1.05]];
/** 具: 0麺 1チャーシュー 2なると 3煮玉子 */
export const NAMES = ['麺', 'チャーシュー', 'なると', '煮玉子'];

/** 顔の付く場所。口からのずれ。0左ほお 1右ほお 2鼻 3左まぶた 4右まぶた 5おでこ */
export const SPOTS: [number, number][] = [[-1.45, 0.5], [1.45, 0.5], [0, 0.95], [-0.85, 1.6], [0.85, 1.6], [0, 2.4]];

export interface Item {
  k: number;
  x: number;
  y: number;
  /** 1=丼の中 0=つまんでいる・落ちている途中・食べた */
  on: number;
}
export interface State {
  rng: number;
  f: number;
  ph: 'eat' | 'done' | 'swap' | 'replay';
  t: number;
  /** 何杯目か */
  b: number;
  first: 0 | 1;
  /** 顔の人。手の人はもう1人 */
  face: 0 | 1;
  h: { x: number; y: number; vx: number; vy: number; hold: number; th: number; om: number; temp: number; shut: number; stun: number; free: number; tick: number };
  m: { x: number; y: number; open: number; blow: number; shut: number; hot: number; chew: number; shake: number; spit: number };
  items: Item[];
  order: number[];
  at: number;
  eat: number;
  stick: number;
  gnaw: number;
  /** 顔に付いている物 */
  on: { k: number; w: number }[];
  /** 麺をすすっている */
  sl: { on: number; k: number; x: number; y: number; gap: number };
  soup: { left: number; tilt: number; lift: number; thr: number; spill: number };
  /** 落ちている物 */
  fall: { i: number; k: number; x: number; y: number; vy: number } | null;
  /** 顔の人からの合図 1←2→3↑4↓5そこ */
  em: number;
  emT: number;
  /** 指先の手ざわり */
  word: number;
  wordT: number;
  score: number;
  /** その杯の結果: [口の数, 完食したか, 残り秒, 付いている物] */
  sum: [number, number, number, number][];
  /** この杯で食べた口の数 */
  n: number;
  st: Record<string, [number, number]>;
}

function serve(s: State): void {
  // 具3種の順をまぜる
  const g = [1, 2, 3];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [g[i], g[j]] = [g[j], g[i]];
  }
  s.order = [0, g[0], 0, g[1], g[2], 0];
  const p = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  s.items = p.map((q, k) => ({ k, x: SLOTS[q][0] + (rnd(s) - 0.5) * 0.4, y: SLOTS[q][1] + (rnd(s) - 0.5) * 0.2, on: 1 }));
  s.at = 0;
  s.n = 0;
  s.h = { x: 4.2, y: 2.6, vx: 0, vy: 0, hold: -1, th: 0, om: 0, temp: 0, shut: 0, stun: 0, free: 0, tick: 0 };
  s.m = { x: 0, y: 6, open: 0, blow: 0, shut: 0, hot: 0, chew: 0, shake: 0, spit: 0 };
  s.eat = s.stick = s.gnaw = 0;
  s.on = [];
  s.sl = { on: 0, k: 0, x: 0, y: 0, gap: 0 };
  s.soup = { left: SOUP, tilt: 0, lift: 0, thr: 0, spill: 0 };
  s.fall = null;
  s.em = s.emT = s.word = s.wordT = 0;
}
function init(a: { first: 0 | 1 }, seed: number): State {
  const s = {
    rng: seed, f: 0, ph: 'eat', t: 0, b: 0, first: a.first, face: a.first, score: 0, sum: [],
    st: { stain: [0, 0], bite: [0, 0], hot: [0, 0], drop: [0, 0], tick: [0, 0], air: [0, 0], choke: [0, 0], lid: [0, 0], snap: [0, 0], kuchi: [0, 0], wrong: [0, 0] },
  } as unknown as State;
  serve(s);
  return s;
}

/** 画面の上の場所(px)。盤面から出す fx と絵で使う */
export const U = 54;
export const sx = (x: number): number => 480 + x * U;
export const sy = (y: number): number => 524 - y * U;

const feel = (s: State, w: number, t = 50): void => {
  s.word = w;
  s.wordT = t;
};
/** 具を手放す。顔の上なら張りつき、そうでなければ落ちる */
function letGo(s: State, fx: Fx, onFace: boolean): void {
  const h = s.h;
  const i = h.hold;
  if (i < 0) return;
  h.hold = -1;
  h.free = 26;
  s.sl.on = 0;
  s.eat = s.stick = 0;
  if (onFace) {
    stain(s, i, h.x - s.m.x, h.y - s.m.y, fx);
    s.items[i].on = 1;
    return;
  }
  s.fall = { i, k: s.items[i].k, x: h.x, y: h.y - 0.3, vy: 0 };
}
/** いちばん近い、空いている所に付ける */
function stain(s: State, k: number, dx: number, dy: number, fx: Fx): void {
  let w = -1;
  let best = 99;
  SPOTS.forEach(([x, y], j) => {
    if (s.on.some((o) => o.w === j)) return;
    const d = len(dx - x, dy - y);
    if (d < best) {
      best = d;
      w = j;
    }
  });
  const hand = 1 - s.face;
  if (w < 0) w = s.on.shift()!.w;
  s.on.push({ k, w });
  s.st.stain[hand]++;
  if (w === 3 || w === 4) s.st.lid[s.face]++;
  fx('hao_stain', sx(s.m.x + SPOTS[w][0]), sy(s.m.y + SPOTS[w][1]), k, w);
}
/** 顔に触れているか(口のまわりは除く) */
export const onFace = (s: State, x: number, y: number): boolean => {
  const dx = x - s.m.x;
  const dy = y - s.m.y;
  return Math.abs(dx) < 2.2 && dy > -0.35 && dy < 3 && len(dx, dy) > EAT_R + 0.2;
};

function stepHand(s: State, pad: Pads[0], fx: Fx): void {
  const h = s.h;
  const m = s.m;
  const hand = (1 - s.face) as 0 | 1;
  if (h.tick > 0) h.tick--;
  if (h.free > 0) h.free--;
  if (h.stun > 0) {
    h.stun--;
    h.vx = h.vy = 0;
    // かまれた指を引き抜けるまで、口に付いて動く
    if (h.stun > 8) {
      h.x += (m.x - h.x) * 0.4;
      h.y += (m.y - h.y) * 0.4;
    } else h.y = Math.max(0, h.y - 0.22);
    return;
  }
  const lift = s.at >= s.order.length && !!(pad.held & BTN.A) && s.soup.left > 0;
  const nx = pad.x && pad.y && !lift ? 0.7071 : 1;
  const ax = approach(h.vx, pad.x * HAND_V * nx, HAND_A) - h.vx;
  h.vx += ax;
  h.vy = approach(h.vy, lift ? 0 : -pad.y * HAND_V * nx, HAND_A);
  h.x = clamp(h.x + h.vx, lift ? -3 : -6, lift ? 3 : 6);
  h.y = clamp(h.y + h.vy, 0.3, 9);
  // 具のゆれ。真上に持ち上げても少しゆれる
  h.om += -SWING_W * SWING_W * h.th - SWING_D * h.om - SWING_K * SWING_W * ax * 1.6;
  h.th += h.om;

  const was = h.shut;
  h.shut = pad.held & BTN.B && !lift ? 1 : 0;
  if (h.shut && !was && h.hold < 0) {
    // つまむ。近い物から
    let hit = -1;
    let best = PINCH;
    s.items.forEach((q, j) => {
      const d = len(q.x - h.x, q.y - h.y);
      if (q.on && d <= best) {
        best = d;
        hit = j;
      }
    });
    if (hit >= 0) {
      h.hold = hit;
      h.temp = 100;
      h.th = 0;
      h.om = 0.02;
      s.items[hit].on = 0;
      feel(s, 1 + s.items[hit].k);
      fx('hao_grab', sx(h.x), sy(h.y), s.items[hit].k, hand);
    } else {
      feel(s, len(h.x - BOWL.x, (h.y - BOWL.y) * 2) < BOWL.r ? 6 : 5, 34);
      s.st.air[hand]++;
      fx('hao_air', sx(h.x), sy(h.y), hand);
    }
  } else if (!h.shut && was && h.hold >= 0 && !s.sl.on) {
    if (onFace(s, h.x, h.y)) letGo(s, fx, true);
    else {
      if (len(h.x - BOWL.x, h.y - BOWL.y) > BOWL.r) s.st.drop[hand]++;
      fx('hao_drop', sx(h.x), sy(h.y), hand);
      letGo(s, fx, false);
    }
  }
  if (h.hold >= 0 && !s.sl.on) {
    if (h.y > 2.2) h.temp = Math.max(0, h.temp - (m.blow && len(h.x - m.x, h.y - m.y) < 2.5 ? 1 : 1 / 6));
    if (Math.abs(h.th) > SWING_MAX) {
      s.st.drop[hand]++;
      feel(s, 7);
      fx('hao_slip', sx(h.x), sy(h.y), hand);
      letGo(s, fx, false);
    }
  }
  // こちょこちょ
  if (pad.pressed & BTN.C && h.tick === 0) {
    h.tick = 60;
    const near = len(h.x - m.x, h.y - m.y - 0.9) < 2.4;
    if (near) {
      m.shut = 20;
      s.st.tick[hand]++;
    }
    fx('hao_tickle', sx(h.x), sy(h.y), near ? 1 : 0, s.face);
  }
}

function stepFace(s: State, pad: Pads[0], fx: Fx): void {
  const m = s.m;
  if (pad.emote) {
    if (s.em !== pad.emote || s.emT < 20) fx('hao_sign', 480, 270, pad.emote);
    s.em = pad.emote;
    s.emT = 45;
  }
  if (m.shut > 0) m.shut--;
  if (m.chew > 0) m.chew--;
  if (m.spit > 0) m.spit--;
  if (m.hot > 0) {
    m.hot--;
    m.open = m.blow = 0;
    return;
  }
  if (m.shake > 0) {
    m.shake--;
    m.open = m.blow = 0;
    if (m.shake === 12 && s.on.length) {
      const o = s.on.pop()!;
      fx('hao_fling', sx(m.x + SPOTS[o.w][0]), sy(m.y + SPOTS[o.w][1]), o.k);
    }
    return;
  }
  const v = s.sl.on ? 0 : FACE_V;
  m.x = clamp(m.x + pad.x * v, -2, 2);
  m.y = clamp(m.y - pad.y * v, 4.5, 6);
  const op = pad.held & BTN.A && m.chew === 0 && m.spit === 0 ? 1 : 0;
  if (op && !m.open && !s.sl.on) fx('hao_open', sx(m.x), sy(m.y), s.face);
  m.open = op;
  m.blow = !op && pad.held & BTN.B && m.chew === 0 ? 1 : 0;
  if (m.blow && s.t % 16 === 0) fx('hao_blow', sx(m.x), sy(m.y), s.face);
  if (pad.pressed & BTN.C && !s.sl.on) {
    m.shake = 30;
    fx('hao_shake', sx(m.x), sy(m.y), s.face);
  }
}

function swallow(s: State, fx: Fx): void {
  const k = s.order[s.at];
  s.score += PTS.bite;
  s.n++;
  s.at++;
  s.st.kuchi[s.face]++;
  s.h.hold = -1;
  s.h.free = 40;
  s.m.chew = 34;
  s.eat = 0;
  s.sl.on = 0;
  if (k === 0 && s.order.indexOf(0, s.at) >= 0) s.items[0].on = 1;
  fx('hao_eat', sx(s.m.x), sy(s.m.y), k, s.at);
  if (s.at >= s.order.length) fx('hao_soup', 480, 300);
}

/** 口と箸先の出会い */
function meet(s: State, fx: Fx): void {
  const h = s.h;
  const m = s.m;
  const d = len(h.x - m.x, h.y - m.y);
  const hand = 1 - s.face;
  if (s.sl.on) {
    if (len(h.x - s.sl.x, h.y - s.sl.y) > 1) return snap(s, fx);
    if (m.open) {
      s.sl.gap = 0;
      if (s.sl.k % 9 === 0) fx('hao_slurp', sx(m.x), sy(m.y), s.sl.k);
      if (++s.sl.k >= SLURP) swallow(s, fx);
    } else if (++s.sl.gap > 40) snap(s, fx);
    return;
  }
  if (h.hold < 0) {
    // 空っぽの指が、開いた口に入った
    if (m.open && d < EAT_R && h.free === 0 && h.stun === 0) {
      if (++s.gnaw >= 8) {
        s.gnaw = 0;
        h.stun = BITE_STOP;
        h.free = BITE_STOP + 40;
        s.st.bite[s.face]++;
        feel(s, 8, BITE_STOP);
        fx('hao_bite', sx(m.x), sy(m.y), hand);
      }
    } else s.gnaw = 0;
    return;
  }
  const it = s.items[h.hold];
  if (d < EAT_R && m.open) {
    s.stick = 0;
    if (++s.eat < EAT_T) return;
    if (it.k !== s.order[s.at]) {
      m.spit = 34;
      s.st.wrong[hand]++;
      fx('hao_wrong', sx(m.x), sy(m.y), it.k);
      s.eat = 0;
      letGo(s, fx, false);
    } else if (h.temp > COOL) {
      m.hot = HOT_STOP;
      s.st.hot[s.face]++;
      feel(s, 9);
      fx('hao_hot', sx(m.x), sy(m.y), s.face);
      letGo(s, fx, false);
    } else if (it.k === 0) {
      s.sl = { on: 1, k: 0, x: h.x, y: h.y, gap: 0 };
      s.eat = 0;
      feel(s, 10, SLURP);
    } else swallow(s, fx);
    return;
  }
  s.eat = 0;
  if (onFace(s, h.x, h.y) || (d < EAT_R && !m.open)) {
    if (++s.stick >= STICK_T) letGo(s, fx, true);
  } else s.stick = Math.max(0, s.stick - 1);
}
function snap(s: State, fx: Fx): void {
  s.st.snap[1 - s.face]++;
  fx('hao_snap', sx(s.m.x), sy(s.m.y));
  letGo(s, fx, true);
}

function stepSoup(s: State, held: number, y: number, fx: Fx): void {
  const p = s.soup;
  const m = s.m;
  const hold = held & BTN.A && s.h.stun === 0;
  p.lift = approach(p.lift, hold ? 1 : 0, hold ? 1 / 40 : 1 / 26);
  p.tilt = clamp(p.tilt + (hold && p.lift >= 1 ? (y < 0 ? 0.02 : y > 0 ? -0.06 : -0.035) : -0.08), 0, 1);
  p.thr = Math.max(0, p.thr - 20 / 60);
  if (p.tilt <= 0.05) return;
  const flow = p.tilt * (53 / 60);
  if (Math.abs(s.h.x - m.x) < 0.9 && m.open) {
    p.left -= flow;
    p.thr += flow;
    if (s.t % 14 === 0) fx('hao_gulp', sx(m.x), sy(m.y), p.thr);
    if (p.thr > 100) {
      p.thr = 45;
      p.tilt = 0;
      p.lift = 0.2;
      m.hot = 70;
      s.h.stun = 0;
      s.st.choke[1 - s.face]++;
      stain(s, 4, 0, 1, fx);
      fx('hao_choke', sx(m.x), sy(m.y), s.face);
    }
  } else {
    p.left -= flow * 0.4;
    p.spill += flow;
    if (s.t % 10 === 0) fx('hao_spill', sx(s.h.x), sy(m.y), s.face);
    if (p.spill > 45) {
      p.spill = 0;
      stain(s, 4, s.h.x - m.x, 0.6, fx);
    }
  }
}

function endBowl(s: State, clear: boolean, fx: Fx): void {
  const sec = clear ? Math.ceil((ROUND - s.t) / 60) : 0;
  if (clear) s.score += PTS.soup + sec * PTS.sec;
  s.score = Math.max(0, s.score - s.on.length * PTS.stain);
  s.sum.push([s.n, clear ? 1 : 0, sec, s.on.length]);
  if (s.h.hold >= 0) letGo(s, fx, false);
  s.h.shut = s.m.open = s.m.blow = s.m.hot = s.m.shut = s.m.shake = 0;
  s.h.stun = 0;
  s.ph = 'done';
  s.t = 0;
  fx(clear ? 'hao_clear' : 'hao_timeup', 480, 200, s.face);
}

function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  s.t++;
  if (s.wordT > 0) s.wordT--;
  if (s.emT > 0) s.emT--;
  const f = s.fall;
  if (f) {
    f.vy += 0.012;
    f.y -= f.vy;
    // 顔の上に落ちる
    if (f.y <= (Math.abs(f.x) < BOWL.r ? 1.2 : 0.4)) {
      fx(Math.abs(f.x) < BOWL.r ? 'hao_plop' : 'hao_table', sx(f.x), sy(f.y), f.k);
      s.items[f.i].on = 1;
      s.fall = null;
    }
  }
  switch (s.ph) {
    case 'eat': {
      const hp = pads[1 - s.face];
      stepFace(s, pads[s.face], fx);
      stepHand(s, hp, fx);
      if (s.at < s.order.length) meet(s, fx);
      else {
        stepSoup(s, hp.held, hp.y, fx);
        if (s.soup.left <= 0) {
          endBowl(s, true, fx);
          break;
        }
      }
      if (s.t === ROUND - 600) fx('hao_last', 480, 200);
      if (s.t >= ROUND) endBowl(s, false, fx);
      break;
    }
    case 'done':
      if (s.t < DONE) break;
      s.t = 0;
      if (s.b === 0) {
        s.ph = 'swap';
        fx('hao_swap', 480, 200);
      } else {
        s.ph = 'replay';
        fx('hao_replay', 480, 200);
      }
      break;
    case 'swap':
      // 羽織にもぐり直す。まん中で入れ替わる
      if (s.t === 100) {
        s.b = 1;
        s.face = (1 - s.face) as 0 | 1;
        serve(s);
      }
      if (s.t >= SWAP) {
        s.ph = 'eat';
        s.t = 0;
        fx('whistle');
      }
      break;
    default:
  }
}

function result(s: State): ModeResult | null {
  if (s.ph !== 'replay' || s.t < REPLAY) return null;
  const n = s.score;
  const medal = n >= MARKS[2] ? 3 : n >= MARKS[1] ? 2 : n >= MARKS[0] ? 1 : 0;
  return { ok: medal > 0, medal, score: n, winner: -1, stats: { ...s.st, clear: [s.sum[0]?.[1] ?? 0, s.sum[1]?.[1] ?? 0] } };
}
export const mode = { init, step, result };
