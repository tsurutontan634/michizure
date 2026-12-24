// 屋台戦車「的中号」の盤面。1人が運転と弾ごめ、1人が大砲。角度は度で持つ(0=右、+=時計まわり)
export { len } from '../../core/dmath.ts';
import { approach, clamp, datan2, dcos, dsin, len, PI } from '../../core/dmath.ts';
import { rnd, rndRange } from '../../core/state.ts';
import { BTN } from '../../core/types.ts';
import type { Fx, ModeResult, Pad, Pads } from '../../core/types.ts';

export const D = PI / 180;
export const W = 22;
export const H = 11;
export const K = {
  half: 60 * 60,
  swap: 180,
  end: 130,
  fwd: 4,
  back: 2.5,
  vUp: 20,
  turn: 100,
  tUp: 24, // 旋回の立ち上がり。遅れに耐えるための値なので変えない
  tur: 130,
  uUp: 8,
  ammo: 3,
  load: 30,
  gap: 18,
  cork: 14,
  range: 15,
  recoil: 0.35,
  air: 240,
  airR: 3,
  spin: 30,
  spinCd: 240,
  moat: 90,
  every: 72,
  life: 300,
  fuse: 240,
  boom: 2.5,
  stun: 45,
  uncle: 150,
  warn: 45,
  boss: 20 * 60,
  bossHp: 8,
  bossV: 2.5,
  bossR: 1.5,
};
export const MARKS = [200, 450, 650] as const;
/** 俵(2×1)の中心 */
export const BALES: readonly (readonly [number, number])[] = [[7, 3.3], [15, 3.3], [7, 7.7], [15, 7.7]];
/** 射的屋のおやじの立つ隅 */
export const UNCLES: readonly (readonly [number, number])[] = [[0.9, 1.3], [21.1, 9.5]];
/** 0=だるま 1=狐面 2=盾つき 3=招き猫 4=花火玉 */
export const POINTS = [10, 20, 30, -20, 40];
export const KIND = { daruma: 0, fox: 1, shield: 2, cat: 3, bomb: 4 };

export interface Target {
  id: number;
  k: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 盾の向き(度) */
  a: number;
  t: number;
}
export interface Shot {
  id: number;
  x: number;
  y: number;
  a: number;
  d: number;
}
export interface Uncle {
  /** 0=いない 1=立っている 2=やられて伏せている */
  st: number;
  t: number;
  a: number;
}
export interface Sensha {
  f: number;
  rng: number;
  first: 0 | 1;
  /** 0=前半 1=交代 2=後半 3=終わりの場面 */
  ph: number;
  t: number;
  x: number;
  y: number;
  th: number;
  v: number;
  w: number;
  /** 砲塔の向き。車体に対する角度 */
  tur: number;
  tw: number;
  ammo: number;
  load: number;
  cd: number;
  rx: number;
  ry: number;
  rt: number;
  airCd: number;
  airT: number;
  spin: number;
  spinDir: number;
  spinCd: number;
  dizzy: number;
  stun: number;
  /** 大だるまにひかれて、ぺちゃんこ */
  flat: number;
  moat: number;
  safe: number;
  /** 当てた瞬間の止め */
  stop: number;
  score: number;
  streak: number;
  n: number;
  spawnT: number;
  ts: Target[];
  shots: Shot[];
  peas: Shot[];
  uncles: Uncle[];
  boss: { st: number; x: number; y: number; hp: number; t: number; roll: number; hit: number };
  over: number;
  st: { moat: [number, number]; shots: [number, number]; hits: [number, number]; cat: [number, number]; loads: [number, number]; got: [number, number]; spun: [number, number] };
}
export function init(first: 0 | 1, seed: number): Sensha {
  return {
    f: 0, rng: seed >>> 0, first, ph: 0, t: 0, x: 11, y: 5.5, th: -90, v: 0, w: 0, tur: 0, tw: 0,
    ammo: 3, load: 0, cd: 0, rx: 0, ry: 0, rt: 0, airCd: 0, airT: 0, spin: 0, spinDir: 1, spinCd: 0, dizzy: 0, stun: 0, flat: 0, moat: 0, safe: 0, stop: 0,
    score: 0, streak: 0, n: 2, spawnT: 40,
    ts: [{ id: 0, k: 0, x: 11, y: 2, vx: 0, vy: 0, a: 0, t: 16 }, { id: 1, k: 0, x: 18, y: 5.5, vx: 0, vy: 0, a: 0, t: 16 }],
    shots: [], peas: [], uncles: UNCLES.map((_, i) => ({ st: 0, t: i * 75, a: 0 })), boss: { st: 0, x: 0, y: 0, hp: K.bossHp, t: 0, roll: 0, hit: 0 }, over: 0,
    st: { moat: [0, 0], shots: [0, 0], hits: [0, 0], cat: [0, 0], loads: [0, 0], got: [0, 0], spun: [0, 0] },
  };
}
/** いま運転している人 */
export const driver = (s: Sensha): 0 | 1 => (s.ph >= 2 ? ((1 - s.first) as 0 | 1) : s.first);
export const gunner = (s: Sensha): 0 | 1 => (1 - driver(s)) as 0 | 1;
/** はじめからの経過(交代の時間は除く) */
export const elapsed = (s: Sensha): number => (s.ph === 0 ? s.t : s.ph === 1 ? K.half : K.half + (s.ph === 2 ? s.t : K.half));
/** 角度の差を -180〜180 で */
export const turnTo = (a: number, b: number): number => {
  const d = (b - a) / 360;
  return (d - Math.floor(d + 0.5)) * 360;
};
export const angleTo = (x0: number, y0: number, x1: number, y1: number): number => datan2(y1 - y0, x1 - x0) / D;

function add(s: Sensha, n: number, who: number, x: number, y: number, fx: Fx): void {
  s.score = Math.max(0, s.score + n);
  if (n > 0 && who >= 0) s.st.got[who] += n;
  fx('pt', x, y, n, s.streak);
}
/** 俵にめりこんだ分を押し出す。当たれば true */
function bale(o: { x: number; y: number }, r: number): boolean {
  let hit = false;
  for (const [bx, by] of BALES) {
    const nx = clamp(o.x, bx - 1, bx + 1);
    const ny = clamp(o.y, by - 0.5, by + 0.5);
    const dx = o.x - nx;
    const dy = o.y - ny;
    const q = len(dx, dy);
    if (q >= r) continue;
    hit = true;
    if (q > 0.001) {
      o.x = nx + (dx / q) * r;
      o.y = ny + (dy / q) * r;
    } else o.y = by + (o.y < by ? -1 : 1) * (0.5 + r);
  }
  return hit;
}
function spinOut(s: Sensha, fx: Fx, why: number): void {
  if (s.safe > 0 || s.moat > 0) return;
  s.stun = K.stun;
  s.safe = K.stun + 50;
  s.spin = 0;
  s.streak = 0;
  fx('spun', s.x, s.y, why);
}

export function step(s: Sensha, pads: Pads, fx: Fx): void {
  if (s.over) return;
  s.f++;
  if (s.stop > 0) {
    s.stop--;
    return;
  }
  s.t++;
  if (s.ph === 1) {
    if (s.t >= K.swap) {
      s.ph = 2;
      s.t = 0;
      s.spawnT = 20;
      fx('go', s.x, s.y);
    }
    return;
  }
  if (s.ph === 3) {
    if (s.t >= K.end) s.over = 1;
    return;
  }
  if (s.t >= K.half) {
    if (s.ph === 0) swap(s, fx);
    else {
      s.ph = 3;
      s.t = 0;
      s.v = s.w = s.tw = 0;
      s.load = s.dizzy = s.stun = s.flat = 0;
      s.peas = [];
      s.shots = [];
      for (const u of s.uncles) u.t = u.st === 1 ? 0 : u.t;
      fx('fin', s.x, s.y, s.score);
    }
    return;
  }
  tank(s, pads[driver(s)], pads[gunner(s)], fx);
  corks(s, fx);
  targets(s, fx);
  uncles(s, fx);
  boss(s, fx);
}
function swap(s: Sensha, fx: Fx): void {
  s.ph = 1;
  s.t = 0;
  Object.assign(s, { x: 11, y: 5.5, th: -90, v: 0, w: 0, tur: 0, tw: 0, ammo: 3, load: 0, cd: 0, rt: 0, spin: 0, spinCd: 0, airCd: 0, airT: 0, dizzy: 0, stun: 0, flat: 0, moat: 0, safe: 60, streak: 0 });
  s.ts = [];
  s.shots = [];
  s.peas = [];
  fx('swap', s.x, s.y);
}
function tank(s: Sensha, dr: Pad, gu: Pad, fx: Fx): void {
  for (const k of ['cd', 'airCd', 'airT', 'spinCd', 'dizzy', 'safe', 'flat'] as const) if (s[k] > 0) s[k]--;
  if (s.moat > 0) {
    if (--s.moat === 0) {
      s.x = clamp(s.x, 2.2, W - 2.2);
      s.y = clamp(s.y, 2.2, H - 2.2);
      bale(s, 0.85);
      s.th = angleTo(s.x, s.y, 11.01, 5.5);
      s.tur = 0;
      s.safe = 70;
      fx('back', s.x, s.y);
    }
    return;
  }
  if (s.stun > 0) {
    s.stun--;
    if (!s.flat) s.th += 16;
    s.v = s.w = s.tw = 0;
    s.load = 0;
  } else {
    // 運転
    const load = (dr.held & BTN.B) !== 0 && s.ammo < K.ammo && !s.spin;
    if (dr.pressed & BTN.B && s.ammo >= K.ammo) fx('full', s.x, s.y);
    if (load) {
      if (++s.load >= K.load) {
        s.load = 0;
        s.ammo++;
        s.st.loads[driver(s)]++;
        fx('load', s.x, s.y, s.ammo);
      }
    } else s.load = 0;
    if (dr.pressed & BTN.C && s.spinCd === 0 && !s.spin && !load) {
      s.spin = K.spin;
      s.spinCd = K.spinCd;
      s.spinDir = dr.x < 0 ? -1 : 1;
      s.dizzy = 60;
      s.w = 0;
      s.st.spun[driver(s)]++;
      fx('uturn', s.x, s.y);
    }
    if (s.spin > 0) {
      s.spin--;
      s.th += (180 / K.spin) * s.spinDir;
    } else s.w = approach(s.w, load ? 0 : dr.x * K.turn, K.turn / K.tUp);
    s.th += s.w / 60;
    const go = (dr.y < 0 ? K.fwd : dr.y > 0 ? -K.back : 0) * (load ? 0.5 : 1);
    s.v = approach(s.v, go, K.fwd / K.vUp);
    // 砲手
    s.tw = approach(s.tw, gu.x * K.tur, K.tur / K.uUp);
    s.tur += s.tw / 60;
    if (gu.pressed & BTN.A) {
      if (s.ammo > 0 && s.cd === 0) fire(s, fx);
      else if (s.ammo === 0) fx('empty', s.x, s.y);
    }
    if (gu.pressed & BTN.C && s.airCd === 0) puff(s, fx);
  }
  s.x += (s.v * dcos(s.th * D)) / 60;
  s.y += (s.v * dsin(s.th * D)) / 60;
  if (s.rt > 0) {
    s.rt--;
    s.x += s.rx;
    s.y += s.ry;
  }
  if (bale(s, 0.8)) s.v *= 0.6;
  if (s.x < -0.15 || s.x > W + 0.15 || s.y < -0.15 || s.y > H + 0.15) {
    // 撃った反動で落ちたら砲手のせい、そうでなければ運転手のせい
    const who = s.rt > 0 ? gunner(s) : driver(s);
    s.st.moat[who]++;
    s.moat = K.moat;
    s.v = s.w = s.tw = s.rt = s.spin = s.stun = s.flat = s.load = 0;
    s.streak = 0;
    s.x = clamp(s.x, -0.9, W + 0.9);
    s.y = clamp(s.y, -0.9, H + 0.9);
    fx('moat', s.x, s.y, who);
    add(s, -30, -1, s.x, s.y, fx);
  }
}
function fire(s: Sensha, fx: Fx): void {
  const a = s.th + s.tur;
  const cs = dcos(a * D);
  const sn = dsin(a * D);
  s.ammo--;
  s.cd = K.gap;
  s.rt = 8;
  s.rx = (-cs * K.recoil) / 8;
  s.ry = (-sn * K.recoil) / 8;
  s.st.shots[gunner(s)]++;
  s.shots.push({ id: s.n++, x: s.x + cs * 1.05, y: s.y + sn * 1.05, a, d: 1.05 });
  fx('fire', s.x + cs * 1.3, s.y + sn * 1.3, a, s.ammo);
}
/** 空気砲。前の物を押す */
function puff(s: Sensha, fx: Fx): void {
  s.airCd = K.air;
  s.airT = 20;
  const a = s.th + s.tur;
  const cs = dcos(a * D);
  const sn = dsin(a * D);
  const near = (x: number, y: number, r: number): boolean => {
    const dx = x - s.x;
    const dy = y - s.y;
    const q = len(dx, dy);
    return q < K.airR + r && (q < 0.6 || dx * cs + dy * sn > q * 0.6);
  };
  for (const t of s.ts)
    if (near(t.x, t.y, 0.7)) {
      t.vx = cs * 9;
      t.vy = sn * 9;
    }
  for (const p of s.peas) if (near(p.x, p.y, 0.5)) p.a = a;
  const b = s.boss;
  if (b.st === 1 && near(b.x, b.y, K.bossR)) {
    b.x = clamp(b.x + cs * 1.2, 1, W - 1);
    b.y = clamp(b.y + sn * 1.2, 1, H - 1);
    b.hit = 14;
  }
  fx('air', s.x + cs, s.y + sn, a);
}
const inBale = (x: number, y: number, r: number): boolean => BALES.some(([bx, by]) => x > bx - 1 - r && x < bx + 1 + r && y > by - 0.5 - r && y < by + 0.5 + r);

function corks(s: Sensha, fx: Fx): void {
  const g = gunner(s);
  s.shots = s.shots.filter((q) => {
    q.x += (K.cork * dcos(q.a * D)) / 60;
    q.y += (K.cork * dsin(q.a * D)) / 60;
    q.d += K.cork / 60;
    if (q.d > K.range || q.x < -1.5 || q.x > W + 1.5 || q.y < -1.5 || q.y > H + 1.5) {
      s.streak = 0;
      fx('miss', q.x, q.y);
      return false;
    }
    if (inBale(q.x, q.y, 0.2)) {
      s.streak = 0;
      fx('bale', q.x, q.y);
      return false;
    }
    const b = s.boss;
    if (b.st === 1 && len(b.x - q.x, b.y - q.y) < K.bossR + 0.25) {
      b.hp--;
      b.hit = 14;
      b.x = clamp(b.x + 0.5 * dcos(q.a * D), 0.6, W - 0.6);
      b.y = clamp(b.y + 0.5 * dsin(q.a * D), 0.6, H - 0.6);
      s.st.hits[g]++;
      s.streak++;
      s.stop = 3;
      fx('bhit', q.x, q.y, b.hp);
      if (b.hp <= 0) {
        b.st = 2;
        b.t = 0;
        s.stop = 8;
        fx('bdown', b.x, b.y);
        add(s, 150, g, b.x, b.y, fx);
      }
      return false;
    }
    for (let i = 0; i < s.uncles.length; i++) {
      const u = s.uncles[i];
      if (u.st !== 1 || len(UNCLES[i][0] - q.x, UNCLES[i][1] - q.y) > 0.95) continue;
      u.st = 2;
      u.t = 0;
      s.st.hits[g]++;
      s.streak++;
      s.stop = 3;
      fx('uhit', UNCLES[i][0], UNCLES[i][1], i);
      add(s, 30, g, UNCLES[i][0], UNCLES[i][1], fx);
      return false;
    }
    const i = s.ts.findIndex((t) => t.t > 6 && len(t.x - q.x, t.y - q.y) < 0.95);
    if (i < 0) return true;
    const t = s.ts[i];
    const off = turnTo(t.a, q.a + 180);
    if (t.k === KIND.shield && off < 62 && off > -62) {
      s.streak = 0;
      fx('clang', q.x, q.y, q.a);
      return false;
    }
    s.ts.splice(i, 1);
    s.stop = 3;
    if (t.k === KIND.cat) {
      s.streak = 0;
      s.st.cat[g]++;
    } else {
      s.st.hits[g]++;
      s.streak++;
    }
    fx('hit', t.x, t.y, t.k, s.streak);
    add(s, POINTS[t.k], g, t.x, t.y, fx);
    return false;
  });
}
function targets(s: Sensha, fx: Fx): void {
  const e = elapsed(s);
  s.ts = s.ts.filter((t) => {
    t.t++;
    if (t.k === KIND.fox && t.vy === 0) {
      t.x += t.vx / 60;
      if ((t.x < 1 && t.vx < 0) || (t.x > W - 1 && t.vx > 0) || inBale(t.x + (t.vx > 0 ? 0.7 : -0.7), t.y, 0.1)) t.vx = -t.vx;
    } else if (t.vx || t.vy) {
      t.x += t.vx / 60;
      t.y += t.vy / 60;
      t.vx *= 0.93;
      t.vy *= 0.93;
      if (t.vx * t.vx + t.vy * t.vy < 0.04) t.vx = t.vy = 0;
      bale(t, 0.7);
      if (t.x < 0 || t.x > W || t.y < 0 || t.y > H) {
        fx('plop', t.x, t.y, t.k);
        return false;
      }
    }
    if (t.k === KIND.bomb && t.t >= K.fuse) {
      explode(s, t, fx);
      return false;
    }
    return t.t < K.life;
  });
  if (--s.spawnT > 0) return;
  s.spawnT = K.every;
  const busy = s.boss.st === 1;
  if (s.ts.length >= (busy ? 3 : 6)) return;
  let k = 0;
  const has = (q: number): boolean => s.ts.some((t) => t.k === q);
  const w = [4, e > 600 ? 3 : 0, e > 1200 ? 2.2 : 0, e > 1200 && !has(3) ? 1.6 : 0, e > 1800 && !has(4) ? 1.7 : 0];
  let r = rnd(s) * w.reduce((a, b) => a + b, 0);
  for (; k < 4 && r >= w[k]; k++) r -= w[k];
  for (let n = 0; n < 14; n++) {
    const x = rndRange(s, 1.2, W - 1.2);
    const y = rndRange(s, 1.2, H - 1.2);
    if (len(x - s.x, y - s.y) < 3.4 || inBale(x, y, 0.9) || s.ts.some((t) => len(t.x - x, t.y - y) < 1.9)) continue;
    if (UNCLES.some(([ux, uy]) => len(ux - x, uy - y) < 2.2) || (busy && len(s.boss.x - x, s.boss.y - y) < 3)) continue;
    const v = k === KIND.fox ? (rnd(s) < 0.5 ? -2 : 2) : 0;
    s.ts.push({ id: s.n++, k, x, y, vx: v, vy: 0, a: angleTo(x, y, s.x, s.y), t: 0 });
    fx('up', x, y, k);
    return;
  }
}
function explode(s: Sensha, b: Target, fx: Fx): void {
  fx('boom', b.x, b.y);
  s.ts = s.ts.map((t) => (t !== b && t.t < K.life - 14 && len(t.x - b.x, t.y - b.y) < K.boom ? { ...t, t: K.life - 14 } : t));
  if (len(s.x - b.x, s.y - b.y) < K.boom + 0.6) spinOut(s, fx, 1);
}
/** おやじの射線が、俵か戦車に当たるまでの長さ */
export function uncleRay(s: Sensha, i: number): number {
  const [x, y] = UNCLES[i];
  const cs = dcos(s.uncles[i].a * D);
  const sn = dsin(s.uncles[i].a * D);
  let d = 0.8;
  for (; d < 24; d += 0.25) if (inBale(x + cs * d, y + sn * d, 0) || x + cs * d < 0 || x + cs * d > W || y + sn * d < 0 || y + sn * d > H) break;
  return d;
}
function uncles(s: Sensha, fx: Fx): void {
  s.uncles.forEach((u, i) => {
    const [x, y] = UNCLES[i];
    if (u.st === 0) {
      if (s.ph === 2 && s.t > 60 + i * 60) {
        u.st = 1;
        u.t = i * 40;
        fx('uncle', x, y, i);
      }
      return;
    }
    u.t++;
    if (u.st === 2) {
      if (u.t > 360) {
        u.st = 1;
        u.t = 0;
        fx('uncle', x, y, i);
      }
      return;
    }
    if (u.t === K.uncle - K.warn) {
      u.a = angleTo(x, y, s.x, s.y);
      fx('aim', x, y, i);
    }
    if (u.t >= K.uncle) {
      u.t = 0;
      s.peas.push({ id: s.n++, x: x + dcos(u.a * D), y: y + dsin(u.a * D), a: u.a, d: 1 });
      fx('pea', x, y, i);
    }
  });
  s.peas = s.peas.filter((p) => {
    p.x += (10 * dcos(p.a * D)) / 60;
    p.y += (10 * dsin(p.a * D)) / 60;
    p.d += 1 / 6;
    if (inBale(p.x, p.y, 0.1) || p.d > 24 || p.x < -1 || p.x > W + 1 || p.y < -1 || p.y > H + 1) return false;
    if (!s.moat && len(p.x - s.x, p.y - s.y) < 0.95) {
      if (s.safe === 0) {
        spinOut(s, fx, 0);
        add(s, -10, -1, s.x, s.y, fx);
      }
      return false;
    }
    return true;
  });
}
function boss(s: Sensha, fx: Fx): void {
  const b = s.boss;
  if (b.st === 0) {
    if (s.ph === 2 && s.t === K.half - K.boss) {
      b.st = 1;
      b.t = 0;
      b.x = s.x < W / 2 ? W - 0.5 : 0.5;
      b.y = 5.5;
      fx('boss', b.x, b.y);
    }
    return;
  }
  b.t++;
  if (b.hit > 0) b.hit--;
  if (b.st !== 1) return;
  // はじめの1秒は、転がり出る前のにらみ
  if (b.t < 60 || b.hit > 6) return;
  if (s.moat > 0 || s.safe > 0) return;
  const dx = s.x - b.x;
  const dy = s.y - b.y;
  const q = len(dx, dy) || 1;
  b.x += (dx / q) * (K.bossV / 60);
  b.y += (dy / q) * (K.bossV / 60);
  b.roll += (dx > 0 ? 1 : -1) * (K.bossV / 60 / K.bossR);
  bale(b, K.bossR * 0.8);
  if (b.t % 34 === 0) fx('roll', b.x, b.y);
  if (q < K.bossR + 0.6) {
    s.stun = K.stun + 15;
    s.flat = K.stun + 15;
    s.safe = K.stun + 90;
    s.v = s.w = s.tw = 0;
    s.streak = 0;
    s.stop = 6;
    b.x = clamp(b.x - (dx / q) * 1.5, 0.6, W - 0.6);
    b.y = clamp(b.y - (dy / q) * 1.5, 0.6, H - 0.6);
    fx('crush', s.x, s.y);
    add(s, -50, -1, s.x, s.y, fx);
  }
}
export function result(s: Sensha): ModeResult | null {
  if (!s.over) return null;
  const n = s.score;
  const medal = n < MARKS[0] ? 0 : n < MARKS[1] ? 1 : n < MARKS[2] ? 2 : 3;
  return { ok: n > 0, medal, score: n, winner: -1, stats: { ...s.st, boss: [s.boss.st === 2 ? 1 : 0, s.boss.st === 2 ? 1 : 0] } };
}

// ---- 自動操作と見本が使う、的の見立て ----
/** (x,y) から角度 a の先が、俵にさえぎられず届くか */
export function clearShot(x: number, y: number, tx: number, ty: number): boolean {
  const q = len(tx - x, ty - y);
  for (let d = 1; d < q; d += 0.3) if (inBale(x + ((tx - x) * d) / q, y + ((ty - y) * d) / q, 0.3)) return false;
  return true;
}
export interface Mark {
  x: number;
  y: number;
  a: number;
  d: number;
  ok: boolean;
  k: number;
  id: number;
}
/** 撃つ相手の候補。動く的は先を読む。lead は先読みのうまさ(0〜1) */
export function marks(s: Sensha, lead = 1): Mark[] {
  const out: Mark[] = [];
  const put = (x: number, y: number, k: number, id: number, ok: boolean): void => {
    out.push({ x, y, k, id, a: angleTo(s.x, s.y, x, y), d: len(x - s.x, y - s.y), ok: ok && clearShot(s.x, s.y, x, y) });
  };
  for (const t of s.ts) {
    if (t.k === KIND.cat || t.t > K.life - 24) continue;
    const d = len(t.x - s.x, t.y - s.y);
    const x = t.x + (t.k === KIND.fox ? ((t.vx * d) / K.cork) * lead : 0);
    const off = turnTo(t.a, angleTo(t.x, t.y, s.x, s.y));
    put(x, t.y, t.k, t.id, t.k !== KIND.shield || off > 66 || off < -66);
  }
  s.uncles.forEach((u, i) => u.st === 1 && put(UNCLES[i][0], UNCLES[i][1], 5, -1 - i, true));
  if (s.boss.st === 1) put(s.boss.x, s.boss.y, 6, -9, true);
  return out;
}
