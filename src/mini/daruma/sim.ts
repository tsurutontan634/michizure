// だるまさんがころんだの盤面。1・2本目は1対1(走る人と鬼)、3本目は2人でムスビさまに挑む。長さは m、速さは m/秒
import { clamp } from '../../core/dmath.ts';
import { rnd, rndInt } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

/** 数値の決まり(設計書 1.8) */
export const D = {
  goal: 28,
  run: 3.6,
  sneak: 1.4,
  up: 12,
  stopRun: 14,
  stopSneak: 4,
  gap: 5,
  quick: 90,
  bite: 60,
  turn: 26,
  surprise: 36,
  glare: [40, 120] as [number, number],
  back: 18,
  seen: 0.15,
  /** 吹き飛ぶ距離。ムスビさまの一吹きは重い */
  blow: [8, 8, 28],
  down: 80,
  wob: 60,
  wobGap: 40,
  feather: 45,
  limit: [40 * 60, 40 * 60, 26 * 60],
  reach: 1.7,
  marks: [30, 42, 56] as [number, number, number],
};
export const WORD = 'だるまさんがころんだ';
export type RPh = 'ok' | 'caught' | 'goal';
export interface Runner {
  x: number;
  v: number;
  /** 1フレームで落ちる速さ */
  dec: number;
  sneak: number;
  ph: RPh;
  k: number;
  x0: number;
  /** 0動いた 1ぐらつき 2くすぐり 3手を振った 4押された */
  why: number;
  pose: number;
  /** ぐらつき: 押すべき向き(0なし)、出てからのf */
  wob: number;
  wobK: number;
  /** 向きを押したまま。離すまで歩き出さない */
  lock: number;
  waveF: number;
  /** 押した時刻、押された時刻、だれに */
  pushF: number;
  hitF: number;
  brave: number;
  at: number;
}
export type OPh = 'chant' | 'turn' | 'glare' | 'back' | 'bite';
export interface Oni {
  ph: OPh;
  k: number;
  n: number;
  /** 最後に唱えた時刻と、1文字目の時刻 */
  last: number;
  from: number;
  fast: number;
  /** 不意打ちと羽根。残り回数 */
  sur: number;
  fea: number;
  /** 羽根が飛んでいるf(-1なし) */
  fly: number;
  len: number;
  trick: number;
  got: number;
  /** ムスビさまの、次の文字までと、にらむ長さ */
  next: number;
  pace: number;
  hold: number;
}
export type Ph = 'intro' | 'run' | 'out' | 'verdict' | 'end';
export interface SD {
  rng: number;
  f: number;
  ph: Ph;
  k: number;
  bout: number;
  first: 0 | 1;
  t: number;
  o: Oni;
  r: [Runner, Runner];
  /** 対戦の記録 [ミチ, ヅレ] 着いたf(-1=着かず)と距離 */
  time: [number, number];
  dist: [number, number];
  winner: number;
  stats: Record<string, [number, number]>;
}
const runner = (): Runner => ({ x: 0, v: 0, dec: D.sneak / D.stopSneak, sneak: 0, ph: 'ok', k: 0, x0: 0, why: 0, pose: 0, wob: 0, wobK: 0, lock: 0, waveF: -99, pushF: -99, hitF: -99, brave: -99, at: -1 });
const oni = (): Oni => ({ ph: 'chant', k: 0, n: 0, last: -99, from: 0, fast: 0, sur: 1, fea: 1, fly: -1, len: D.turn, trick: 0, got: 0, next: 40, pace: 12, hold: 60 });
export function initD(first: 0 | 1, seed: number): SD {
  return {
    rng: seed >>> 0, f: 0, ph: 'run', k: 0, bout: 0, first, t: 0, o: oni(), r: [runner(), runner()], time: [-1, -1], dist: [0, 0], winner: -1,
    stats: { caught: [0, 0], betray: [0, 0], push: [0, 0], laugh: [0, 0], slip: [0, 0], wave: [0, 0], bite: [0, 0], catch: [0, 0], got: [0, 0], nice: [0, 0], first: [0, 0] },
  };
}
/** その回に走る人か */
export const runs = (s: SD, i: number): boolean => s.bout === 2 || (s.bout === 0) === (i === s.first);
/** 鬼をやっている人。3本目は -1(ムスビさま) */
export const oniOf = (s: SD): -1 | 0 | 1 => (s.bout === 2 ? -1 : s.bout === 0 ? ((1 - s.first) as 0 | 1) : s.first);
export const scoreD = (s: SD): number => {
  const [a, b] = s.r;
  const m = Math.floor(Math.min(D.goal, a.x) + Math.min(D.goal, b.x) + 1e-6);
  return a.at >= 0 && b.at >= 0 ? m + Math.floor((D.limit[2] - Math.max(a.at, b.at)) / 60) : m;
};
function ph(s: SD, p: Ph): void {
  s.ph = p;
  s.k = 0;
}
function turnTo(o: Oni, p: OPh, len = 0): void {
  o.ph = p;
  o.k = 0;
  o.len = len;
}
function deal(s: SD): void {
  // ムスビさまの、次の唱え方。35%で早口
  const o = s.o;
  o.pace = rnd(s) < 0.35 ? 5 : 8 + rndInt(s, 10);
  o.next = 16 + rndInt(s, 26);
  o.hold = 44 + rndInt(s, 77);
  o.sur = 1;
}
function caught(s: SD, i: 0 | 1, why: number, fx: Fx): void {
  const r = s.r[i];
  const pushed = s.f - r.hitF < 40;
  r.ph = 'caught';
  r.k = 0;
  r.x0 = r.x;
  r.why = pushed && !why ? 4 : why;
  r.v = 0;
  r.wob = 0;
  s.o.got = 1;
  s.stats.caught[i]++;
  if (why === 1) s.stats.slip[i]++;
  if (why === 2) s.stats.laugh[i]++;
  const w = oniOf(s);
  if (w >= 0) s.stats.catch[w as 0 | 1]++;
  if (pushed && s.bout === 2) s.stats.betray[1 - i]++;
  fx('da_seen', r.x, i, r.why);
}

function stepOni(s: SD, pads: Pads, fx: Fx): void {
  const o = s.o;
  const w = oniOf(s);
  let A = false;
  let B = false;
  let C = false;
  const p = w < 0 ? null : pads[w as 0 | 1];
  if (p) {
    A = !!(p.pressed & BTN.A);
    B = !!(p.held & BTN.B);
    C = !!(p.pressed & BTN.C);
  } else if (o.ph === 'chant') {
    if (--o.next <= 0) {
      if (o.sur && o.n > 3 && rnd(s) < 0.09) C = true;
      else A = true;
      // たまに途中で、ぴたりと間を置く
      o.next = o.pace + (o.pace > 5 && rnd(s) < 0.12 ? 26 : 0);
    }
  } else if (o.ph === 'glare') B = o.k < o.hold;
  o.k++;
  switch (o.ph) {
    case 'chant':
      if (C && o.sur && o.n > 0) {
        o.sur = 0;
        o.trick = 1;
        o.fast = 0;
        turnTo(o, 'turn', D.surprise);
        fx('da_trick', D.goal, o.n);
      } else if (A && s.f - o.last >= D.gap) {
        o.last = s.f;
        if (!o.n) o.from = s.f;
        o.n++;
        fx('da_word', D.goal, o.n, w);
        if (o.n >= WORD.length) {
          const quick = s.f - o.from < D.quick;
          if (quick && o.fast && w >= 0) {
            o.fast = 0;
            s.stats.bite[w as 0 | 1]++;
            turnTo(o, 'bite', D.bite);
            fx('da_bite', D.goal, w);
          } else {
            o.fast = quick ? 1 : 0;
            o.trick = 0;
            turnTo(o, 'turn', D.turn);
          }
        }
      }
      break;
    case 'bite':
      if (o.k >= o.len) {
        o.n = 0;
        turnTo(o, 'chant');
      }
      break;
    case 'turn':
      if (o.k >= o.len) {
        turnTo(o, 'glare');
        o.got = 0;
        fx('da_glare', D.goal, o.trick, w);
      }
      break;
    case 'glare':
      if (C && o.fea && o.fly < 0 && w >= 0) {
        o.fea = 0;
        o.fly = 0;
        fx('da_feather', D.goal);
      }
      if (o.fly >= 0) o.fly++;
      if (o.fly < 0 && (o.k >= D.glare[1] || (o.k >= D.glare[0] && (!B || (o.got && o.k >= 70))))) {
        if (o.trick === 2) o.trick = 0;
        turnTo(o, 'back', D.back);
        fx('da_back', D.goal);
      }
      break;
    default:
      if (o.k >= o.len) {
        o.n = 0;
        turnTo(o, 'chant');
        if (w < 0) {
          // たまに、向き直ったと見せて二度見(不意打ちと同じ36fの間)
          const twice = !o.trick && rnd(s) < 0.22;
          deal(s);
          if (twice) {
            o.trick = 2;
            turnTo(o, 'turn', D.surprise);
            fx('da_trick', D.goal, 0);
          }
        }
      }
  }
}
function stepRunner(s: SD, i: 0 | 1, pads: Pads, fx: Fx): void {
  const r = s.r[i];
  const o = s.o;
  const pad = pads[i];
  r.k++;
  if (r.ph === 'goal') {
    if (pad.pressed & BTN.C && s.f - r.waveF > 30) {
      r.waveF = s.f;
      fx('da_wave', r.x, i, 1);
    }
    return;
  }
  if (r.ph === 'caught') {
    // 10fの間 → 吹き飛ぶ → 頭から刺さる
    if (r.k === 10) fx('da_blow', r.x, i, r.why);
    const u = clamp((r.k - 10) / 40, 0, 1);
    r.x = Math.max(0, r.x0 - D.blow[s.bout]) * u + r.x0 * (1 - u);
    if (r.k === 50) fx('da_stick', r.x, i);
    if (r.k >= D.down) {
      r.ph = 'ok';
      r.k = 0;
      r.v = 0;
      fx('da_pull', r.x, i);
    }
    return;
  }
  const glare = o.ph === 'glare';
  const other = s.r[1 - i];
  // 3本目: B だけを押すと、となりの相方をどんっ
  if (s.bout === 2 && pad.pressed & BTN.B && !(pad.held & BTN.RIGHT) && s.f - r.pushF > 50 && other.ph === 'ok' && Math.abs(other.x - r.x) <= D.reach) {
    r.pushF = s.f;
    other.hitF = s.f;
    s.stats.push[i]++;
    const d = other.x === r.x ? (i ? -1 : 1) : other.x > r.x ? 1 : -1;
    other.v = 3.2 * d;
    other.dec = 3.2 / 26;
    fx('da_push', (r.x + other.x) / 2, i, glare ? 1 : 0);
  }
  if (pad.pressed & BTN.C && s.f - r.waveF > 30) {
    r.waveF = s.f;
    s.stats.wave[i]++;
    fx('da_wave', r.x, i);
    if (glare && o.k > 2) {
      caught(s, i, 3, fx);
      return;
    }
  }
  // ぐらつき。向きの入力は、立て直しに使う(歩き出さない)
  if (r.wob) {
    r.wobK++;
    const d = pad.pressed & BTN.LEFT ? -1 : pad.pressed & BTN.RIGHT ? 1 : 0;
    if (d) {
      r.lock = 1;
      if (d === r.wob) {
        r.wob = 0;
        s.stats.nice[i]++;
        fx('da_safe', r.x, i);
      } else {
        caught(s, i, 1, fx);
        return;
      }
    } else if (r.wobK >= D.wobGap) {
      caught(s, i, 1, fx);
      return;
    }
    if (!glare) r.wob = 0;
  }
  if (glare && o.k >= D.wob && (o.k - D.wob) % D.wobGap === 0 && !r.wob && o.k < D.glare[1]) {
    r.wob = rnd(s) < 0.5 ? -1 : 1;
    r.wobK = 0;
    fx('da_wob', r.x, i, r.wob);
  }
  if (r.lock && !(pad.held & (BTN.LEFT | BTN.RIGHT))) r.lock = 0;
  if (o.fly >= 0 && pad.pressed & BTN.B) {
    if (r.brave < s.f - 60) fx('da_brave', r.x, i);
    r.brave = s.f;
  }
  if (o.fly >= D.feather) {
    o.fly = -1;
    if (s.f - r.brave > D.feather) {
      caught(s, i, 2, fx);
      return;
    }
    s.stats.nice[i]++;
  }
  // 足
  const want = pad.held & BTN.RIGHT && !r.lock && !r.wob;
  if (want && s.f - r.hitF > 26) {
    const sneak = !!(pad.held & BTN.B);
    const top = sneak ? D.sneak : D.run;
    r.sneak = sneak ? 1 : 0;
    if (r.v > top) r.v = Math.max(top, r.v - D.run / D.stopRun);
    else r.v = Math.min(top, r.v + (sneak ? D.sneak / D.stopSneak : D.run / D.up));
    r.dec = sneak && r.v <= D.sneak + 0.01 ? D.sneak / D.stopSneak : D.run / D.stopRun;
  } else if (r.v !== 0) {
    r.v = r.v > 0 ? Math.max(0, r.v - r.dec) : Math.min(0, r.v + r.dec);
    if (r.v === 0) {
      r.pose = (r.pose + 1 + rndInt(s, 7)) % 8;
      fx('da_pose', r.x, i, r.pose);
    }
  }
  r.x = clamp(r.x + r.v / 60, 0, D.goal);
  if (r.x >= D.goal - 1e-6) {
    r.ph = 'goal';
    r.k = 0;
    r.at = s.t;
    r.v = 0;
    const top = s.bout === 2 && other.at < 0;
    if (top) s.stats.first[i]++;
    fx('da_goal', r.x, i, top ? 1 : 0);
    return;
  }
  if (glare && Math.abs(r.v) >= D.seen) caught(s, i, 0, fx);
}
function nextBout(s: SD): void {
  s.bout++;
  s.t = 0;
  s.o = oni();
  s.r = [runner(), runner()];
  if (s.bout === 2) deal(s);
  ph(s, 'intro');
}
export function stepD(s: SD, pads: Pads, fx: Fx): void {
  s.f++;
  s.k++;
  switch (s.ph) {
    case 'intro':
      if (s.k === 2) fx('da_intro', 0, s.bout);
      if (s.k >= (s.bout === 2 ? 130 : 100)) {
        ph(s, 'run');
        fx('da_start');
      }
      break;
    case 'run': {
      s.t++;
      stepOni(s, pads, fx);
      for (const i of [0, 1] as const) if (runs(s, i)) stepRunner(s, i, pads, fx);
      const late = s.t >= D.limit[s.bout];
      if (s.bout < 2) {
        const i = oniOf(s) === 0 ? 1 : 0;
        const r = s.r[i];
        if (r.ph === 'goal' || late) {
          s.time[i] = r.at;
          s.dist[i] = r.x;
          s.r[1 - i].k = 0;
          ph(s, 'out');
          fx(r.ph === 'goal' ? 'da_touch' : 'da_over', r.x, i);
        }
      } else if (late || (s.r[0].ph === 'goal' && s.r[1].ph === 'goal')) {
        ph(s, 'end');
        fx(late ? 'da_over' : 'da_both', D.goal, scoreD(s));
      }
      break;
    }
    case 'out':
      if (s.k >= 120) {
        if (s.bout === 0) nextBout(s);
        else {
          const [a, b] = s.time;
          const [p, q] = s.dist;
          s.winner = a >= 0 && b >= 0 ? (a === b ? -1 : a < b ? 0 : 1) : a >= 0 ? 0 : b >= 0 ? 1 : Math.abs(p - q) < 0.01 ? -1 : p > q ? 0 : 1;
          ph(s, 'verdict');
        }
      }
      break;
    case 'verdict':
      if (s.k === 40) fx('da_win', 0, s.winner);
      if (s.k === 74 && s.winner >= 0) fx('da_stamp', 0, 1 - s.winner);
      if (s.k >= 170) nextBout(s);
      break;
    default:
  }
}
export function resultD(s: SD): ModeResult | null {
  if (s.ph !== 'end' || s.k < 170) return null;
  const score = scoreD(s);
  const m = D.marks;
  const medal = score >= m[2] ? 3 : score >= m[1] ? 2 : score >= m[0] ? 1 : 0;
  return { ok: medal > 0, medal, score, winner: s.winner as -1 | 0 | 1, stats: { ...s.stats, got: [s.r[0].at >= 0 ? 1 : 0, s.r[1].at >= 0 ? 1 : 0] } };
}
