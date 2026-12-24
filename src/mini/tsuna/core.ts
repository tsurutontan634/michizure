// 縁日「綱引き 意地っぱり」の盤面。二本先取で引っぱり合ったあと、最後の一本だけ2人でムスビさまと引き合う。
import { approach, clamp } from '../../core/dmath.ts';
import { rnd } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pads } from '../../core/types.ts';

// ───────── 数値 ─────────
/** 掛け声。オーのあとにエス */
export const HALF = 40;
const HALF_LATE = 32;
export const LATE = 20 * 60;
export const BOUT = 30 * 60;
const GOAL = 2.5;
/** 引く力が最大になるまで */
const RAMP = 20;
/** 抜く: 綱をゆるめている長さ、次に抜けるまで */
const SLACK = 20;
const SLACK_CD = 60;
/** 抜かれた人: 溜め、尻もちの長さ */
export const TAME = 10;
export const DOWN = 60;
export const FALL = 200;
export const GAP = 76;
export const TURN = 300;
/** ムスビさま戦 */
export const GOD = { goal: 4, limit: 45 * 60, judge: 60, early: -13, late: 17, both: 0.45, one: 0.1, none: -0.1, guard: 0.2, slip: -0.8, grin: 0.35 };
export const MARKS: [number, number, number] = [45, 28, 18];
export const END_WIN = 250;
const END_LOSE = 210;

export const REST = 0;
export const PULL = 1;
export const BRACE = 2;
export const LOOSE = 3;
export const STAG = 4;
export const SLIP = 5;

export interface Side {
  act: number;
  t: number;
  /** 引く力の立ち上がり 0〜1 */
  k: number;
  st: number;
  cd: number;
  /** 息切れ */
  out: number;
  mud: number;
  /** ムスビさま戦: A と B を押した時刻(エスの頭が0) */
  ta: number;
  tb: number;
  /** ムスビさま戦の判定。0なし 1よし 2早い 3遅い 4だまされた 5ちがう */
  j: number;
}
export interface State {
  rng: number;
  f: number;
  ph: 'vs' | 'fall' | 'gap' | 'turn' | 'god' | 'end';
  t: number;
  n: number;
  wins: [number, number];
  /** その1本に負けた人 */
  lose: 0 | 1;
  winner: 0 | 1;
  /** 綱のずれ(m)。+ はヅレの側 */
  r: number;
  vr: number;
  imp: number;
  bt: number;
  half: number;
  p: [Side, Side];
  stop: number;
  /** ムスビさま: 0怒り 1ニヤリ */
  kind: number;
  last: number;
  /** 引き寄せた長さ */
  g: number;
  gi: number;
  el: number;
  ok: number;
  hit: number;
  /** ニヤリの回数 */
  ng: number;
  st: Record<string, [number, number]>;
}
export const side = (): Side => ({ act: REST, t: 0, k: 0, st: 100, cd: 0, out: 0, mud: 0, ta: -99, tb: -99, j: 0 });

function init(_a: unknown, seed: number): State {
  return {
    rng: seed, f: 0, ph: 'vs', t: 0, n: 0, wins: [0, 0], lose: 0, winner: 0, r: 0, vr: 0, imp: 0, bt: 0, half: HALF, p: [side(), side()], stop: 0,
    kind: 0, last: 0, g: 0, gi: 0, el: 0, ok: 0, hit: 0, ng: 0,
    st: { nuki: [0, 0], win: [0, 0], shiri: [0, 0], sukashi: [0, 0], rest: [0, 0], iki: [0, 0], hazure: [0, 0], damasare: [0, 0], uragiri: [0, 0] },
  };
}
const set = (p: Side, act: number): void => {
  if (p.act !== act) {
    p.act = act;
    p.t = 0;
  }
};

// ───────── 画面の上の場所(盤面の計算と絵の両方で使う) ─────────
export const M = 56;
export const FLOOR = 446;
export const POND = { x: 480, y: 460, rx: 98, ry: 25 };
export const vsX = (i: number, r: number): number => (i ? 705 : 255) + r * M;
/** ムスビさま戦の立ち位置。front が池に近い方 */
export const teamX = (front: boolean, g: number): number => (front ? 322 : 196) - g * 16 + (g < 0 ? -g * 34 : 0);
export const godX = (g: number): number => 742 - g * 46;

// ───────── 進行 ─────────
function control(p: Side, held: number, pressed: number): void {
  if (pressed & BTN.C && p.cd === 0) {
    set(p, LOOSE);
    p.t = 0;
    p.cd = SLACK + SLACK_CD;
  } else if (held & BTN.A) set(p, PULL);
  else if (held & BTN.B) set(p, BRACE);
  else set(p, REST);
}

function stepVs(s: State, pads: Pads, fx: Fx): void {
  const el = s.t;
  s.bt++;
  if (s.bt >= s.half * 2) {
    s.bt = 0;
    s.half = el >= LATE ? HALF_LATE : HALF;
    if (el >= LATE && el < LATE + 100) fx('tsu_hurry');
  }
  if (s.bt === 1) fx('tsu_o', 480, 0, s.half);
  if (s.bt === s.half) fx('tsu_e', 480, 0, 0, el >= LATE ? 1 : 0);
  const boost = (el >= LATE ? 1.4 : 1) * (s.bt < s.half ? 0.5 : s.bt < s.half + 30 ? 1.5 : 1);
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    const q = s.p[1 - i];
    const to = i ? 1 : -1;
    const x = vsX(i, s.r);
    p.t++;
    if (p.cd > 0) p.cd--;
    if (p.act === SLIP) {
      if (p.t === TAME) {
        s.imp -= to * 0.9;
        s.stop = 5;
        fx('tsu_slip', x, FLOOR, i, s.st.shiri[i]);
      }
      if (p.t >= TAME + DOWN) set(p, REST);
    } else if (p.act === LOOSE) {
      if (q.act === PULL && q.k >= 0.7) {
        set(q, SLIP);
        q.k = 0;
        s.st.nuki[i]++;
        s.st.shiri[1 - i]++;
        fx('tsu_nuki', x, FLOOR - 150, i);
        // 抜いた本人は、したり顔のまま立ち直る
        p.t = Math.max(p.t, 4);
        p.act = REST;
      } else if (p.t >= SLACK) {
        set(p, STAG);
        s.imp -= to * 0.6;
        p.st = Math.max(0, p.st - 25);
        s.st.sukashi[i]++;
        fx('tsu_miss', x, FLOOR - 150, i);
      }
    } else if (p.act === STAG) {
      if (p.t >= 20) set(p, REST);
    } else {
      const was = p.act;
      // 体力を使い切ると、少し戻るまで動けない
      if (p.st <= 0 && !p.out) {
        p.out = 1;
        fx('tsu_tired', x, FLOOR - 150, i);
      } else if (p.st >= 30) p.out = 0;
      if (p.out) set(p, REST);
      else control(p, pads[i].held, pads[i].pressed);
      if (p.act !== was) {
        if (p.act === PULL) fx('tsu_grab', x, FLOOR, i);
        else if (p.act === BRACE) fx('tsu_brace', x, FLOOR, i);
        else if (p.act === LOOSE) fx('tsu_loose', x, FLOOR - 90, i);
      }
    }
    p.k = approach(p.k, p.act === PULL ? 1 : 0, p.act === PULL ? 1 / RAMP : 0.2);
    if (p.act === PULL) p.st = Math.max(0, p.st - 0.5);
    else if (p.act === BRACE) p.st = Math.max(0, p.st - 0.1);
    else if (p.act === REST) {
      p.st = Math.min(100, p.st + 0.5);
      s.st.rest[i]++;
    }
  }
  const force = (p: Side): number => 100 * (0.4 + 0.6 * (p.st / 100)) * p.k * boost;
  let d = force(s.p[1]) - force(s.p[0]);
  const pulled = s.p[d > 0 ? 0 : 1];
  if (pulled.act === BRACE) d *= 0.15;
  s.vr += ((d / 100) * (1.8 / 60) - s.vr) * 0.3;
  const im = clamp(s.imp, -0.1, 0.1);
  s.imp -= im;
  s.r += s.vr + im;
  if (Math.abs(s.vr) > 0.022 && s.t % 26 === 0) fx('tsu_creak', 480, 380);
  s.t++;
  if (Math.abs(s.r) >= GOAL || s.t >= BOUT) {
    const out = Math.abs(s.r) < 0.01 ? (rnd(s) < 0.5 ? -1 : 1) : s.r;
    s.lose = out > 0 ? 0 : 1;
    const w = (1 - s.lose) as 0 | 1;
    s.wins[w]++;
    s.st.win[w]++;
    fx(s.t >= BOUT ? 'tsu_time' : 'tsu_out', vsX(s.lose, s.r), FLOOR, s.lose);
    s.ph = 'fall';
    s.t = 0;
    s.stop = 6;
  }
}

/** 負けた人が池に飛びこむ */
function stepFall(s: State, fx: Fx): void {
  s.t++;
  s.r = approach(s.r, s.lose ? -GOAL : GOAL, 0.16);
  const p = s.p[s.lose];
  if (s.t === 40) {
    p.mud = 1;
    s.stop = 5;
    fx('tsu_mud', POND.x, POND.y, s.lose, 1);
  }
  if (s.t === 122) fx('tsu_crawl', POND.x, POND.y, s.lose);
  if (s.t < FALL) return;
  s.t = 0;
  for (const q of s.p) {
    q.act = REST;
    q.t = q.k = q.cd = q.out = 0;
    q.st = 100;
  }
  s.r = s.vr = s.imp = 0;
  s.bt = 0;
  s.half = HALF;
  s.n++;
  if (s.wins[0] >= 2 || s.wins[1] >= 2) {
    s.winner = s.wins[0] >= 2 ? 0 : 1;
    s.ph = 'turn';
    fx('tsu_win', 480, 200, s.winner);
  } else {
    s.ph = 'gap';
    fx('tsu_gap', 480, 200, s.n);
  }
}

function nextGod(s: State): void {
  s.bt = 0;
  s.kind = !s.last && s.el > 60 && rnd(s) < GOD.grin ? 1 : 0;
  s.last = s.kind;
  s.ng += s.kind;
  for (const p of s.p) p.j = 0;
}

function stepGod(s: State, pads: Pads, fx: Fx): void {
  s.el++;
  s.bt++;
  if (s.bt >= HALF * 2) nextGod(s);
  if (s.bt === 1) fx(s.kind ? 'tsu_grin' : 'tsu_o', 480, 0, HALF, 1);
  if (s.bt === HALF) fx('tsu_e', 480, 0, 1, s.kind);
  const fr = s.lose;
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    const x = teamX(i === fr, s.g);
    p.t++;
    if (p.cd > 0) p.cd--;
    // 押した時刻。前の拍から押しっぱなしなら -99 のまま
    if (s.bt === 0) p.ta = p.tb = -99;
    if (pads[i].pressed & BTN.A) p.ta = s.bt - HALF;
    if (pads[i].pressed & BTN.B) p.tb = s.bt - HALF;
    if (p.act === SLIP) {
      if (p.t >= TAME + 42) set(p, REST);
    } else if (p.act === LOOSE) {
      if (p.t >= SLACK) set(p, REST);
    } else {
      const was = p.act;
      control(p, pads[i].held, pads[i].pressed);
      if (p.act !== was) {
        if (p.act === PULL) fx('tsu_grab', x, FLOOR, i);
        else if (p.act === BRACE) fx('tsu_brace', x, FLOOR, i);
        else if (p.act === LOOSE) {
          // 味方の綱をゆるめるいたずら
          const q = s.p[1 - i];
          fx('tsu_loose', x, FLOOR - 90, i);
          if (q.act === PULL) {
            set(q, SLIP);
            q.k = 0;
            s.st.uragiri[i]++;
            s.st.shiri[1 - i]++;
            fx('tsu_betray', teamX(1 - i === fr, s.g), FLOOR - 150, 1 - i);
          }
        }
      }
    }
    p.k = approach(p.k, p.act === PULL ? 1 : 0, p.act === PULL ? 1 / 10 : 0.2);
  }
  if (s.bt === GOD.judge) judge(s, fx);
  const im = clamp(s.gi, -0.075, 0.04);
  s.gi -= im;
  s.g = Math.max(-1.1, s.g + im);
  if (s.g >= GOD.goal - 0.001) finish(s, 1, fx);
  else if (s.el >= GOD.limit) finish(s, 0, fx);
}
function finish(s: State, ok: number, fx: Fx): void {
  s.ph = 'end';
  s.t = 0;
  s.ok = ok;
  s.stop = 8;
  fx(ok ? 'tsu_yank' : 'tsu_lost', godX(s.g), FLOOR);
}
function judge(s: State, fx: Fx): void {
  const [a, b] = s.p;
  const x = godX(s.g);
  if (s.kind) {
    let slip = 0;
    for (let i = 0; i < 2; i++) {
      const p = s.p[i];
      if (p.act === PULL) {
        p.j = 4;
        slip++;
        s.st.damasare[i]++;
        s.st.shiri[i]++;
      } else if (p.act === BRACE) {
        p.j = 1;
        s.st.iki[i]++;
      } else p.j = 5;
    }
    if (slip) {
      s.gi += GOD.slip;
      s.stop = 5;
      for (let i = 0; i < 2; i++) {
        if (s.p[i].act !== SLIP) {
          set(s.p[i], SLIP);
          s.p[i].k = 0;
        }
        fx('tsu_slip', teamX(i === s.lose, s.g), FLOOR, i, 9);
      }
      fx('tsu_fooled', x, 150, slip === 2 ? 2 : s.p[0].j === 4 ? 0 : 1);
    } else if (a.j === 1 && b.j === 1) {
      s.gi += GOD.guard;
      fx('tsu_guard', x, 150);
    } else fx('tsu_even', x, 150);
    return;
  }
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = s.p[i];
    if (p.act === PULL && p.ta >= GOD.early && p.ta <= GOD.late) {
      p.j = 1;
      n++;
      s.st.iki[i]++;
    } else {
      p.j = p.act === PULL ? 2 : p.act === BRACE ? 5 : 3;
      s.st.hazure[i]++;
      if (p.act !== SLIP && p.act !== LOOSE) fx('tsu_off', teamX(i === s.lose, s.g), FLOOR - 168, p.j, i);
    }
  }
  s.gi += n === 2 ? GOD.both : n ? GOD.one : GOD.none;
  s.hit = n;
  const just = n === 2 && Math.abs(a.ta - b.ta) <= 6;
  fx('tsu_heave', x, 150, n, just ? 1 : 0);
}

function step(s: State, pads: Pads, fx: Fx): void {
  s.f++;
  if (s.stop > 0) {
    s.stop--;
    return;
  }
  switch (s.ph) {
    case 'vs':
      stepVs(s, pads, fx);
      break;
    case 'fall':
      stepFall(s, fx);
      break;
    case 'gap':
      if (++s.t >= GAP) {
        s.ph = 'vs';
        s.t = 0;
        fx('whistle');
      }
      break;
    case 'turn':
      s.t++;
      if (s.t === 105) fx('tsu_rumble', 740, 0);
      if (s.t === 150) {
        s.stop = 6;
        fx('tsu_thud', godX(0), FLOOR);
      }
      if (s.t === 196) fx('tsu_land', teamX(s.lose === 1, 0), FLOOR);
      if (s.t >= TURN) {
        s.ph = 'god';
        s.t = 0;
        s.el = 0;
        nextGod(s);
        for (const p of s.p) Object.assign(p, { ...side(), mud: p.mud });
        fx('whistle');
      }
      break;
    case 'god':
      stepGod(s, pads, fx);
      break;
    case 'end':
      s.t++;
      if (s.ok && s.t === 46) {
        s.stop = 6;
        fx('tsu_bigmud', POND.x, POND.y);
      }
      if (s.ok && s.t === 130) fx('tsu_yay', 260, 260);
      if (!s.ok && s.t === 44) {
        s.p[0].mud = s.p[1].mud = 1;
        s.stop = 5;
        fx('tsu_mud', POND.x, POND.y, 2, 2);
      }
      break;
  }
}

function result(s: State): ModeResult | null {
  if (s.ph !== 'end' || s.t < (s.ok ? END_WIN : END_LOSE)) return null;
  const sec = Math.round(s.el / 6) / 10;
  return { ok: !!s.ok, medal: !s.ok ? 1 : sec <= MARKS[2] ? 3 : sec <= MARKS[1] ? 2 : 1, score: sec, winner: s.winner, stats: s.st };
}

export const mode = { init, step, result };
