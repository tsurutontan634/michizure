// 通信の試験に使う、小さなおもちゃのゲーム。
// 2人が押し合い、乱数で玉がわき、少しのズレがどんどん広がる(=ズレたら必ず照合に引っかかる)ように作ってある。
import type { Fx, Sim } from '../src/core/types.ts';
import { BTN, EMOTE_SHIFT } from '../src/core/types.ts';
import { makePad } from '../src/core/pad.ts';
import { rnd, rndInt, rndRange } from '../src/core/state.ts';
import { clamp, datan2, dcos, dsin, len } from '../src/core/dmath.ts';

interface Man {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  dash: number;
  name: string;
  pressed: number;
  emotes: number;
  calls: number;
}
interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  by: number | null;
}
export interface Toy {
  rng: number;
  t: number;
  last: [number, number];
  men: [Man, Man];
  balls: Ball[];
  nextId: number;
  hits: [number, number];
  scene: string;
  /** 書き換えない約束のデータ(複製も照合もされないが、送るときは一緒に送られる) */
  $posts: { x: number; y: number; r: number }[];
}

const man = (x: number, name: string): Man => ({ x, y: 270, vx: 0, vy: 0, dir: 0, dash: 0, name, pressed: 0, emotes: 0, calls: 0 });

export function toyWorld(seed: number): Toy {
  const w: Toy = {
    rng: seed,
    t: 0,
    last: [0, 0],
    men: [man(400, 'ミチ'), man(560, 'ヅレ')],
    balls: [],
    nextId: 1,
    hits: [0, 0],
    scene: '朝',
    $posts: [],
  };
  for (let i = 0; i < 5; i++) w.$posts.push({ x: rndRange(w, 100, 860), y: rndRange(w, 80, 460), r: rndRange(w, 15, 30) });
  return w;
}

function step(w: Toy, in0: number, in1: number, fx: Fx): void {
  const pads = [makePad(in0, w.last[0]), makePad(in1, w.last[1])];
  w.last = [in0, in1];
  w.t++;
  for (let i = 0; i < 2; i++) {
    const m = w.men[i];
    const p = pads[i];
    m.vx = m.vx * 0.9 + p.x * 0.8;
    m.vy = m.vy * 0.9 + p.y * 0.8;
    if (p.x || p.y) m.dir = datan2(p.y, p.x);
    if (p.aim !== null) m.dir = p.aim;
    if (p.pressed & BTN.A) {
      m.pressed++;
      m.dash = 8;
      m.vx += dcos(m.dir) * 9;
      m.vy += dsin(m.dir) * 9;
      fx('dash', m.x, m.y, i);
    }
    if (p.pressed & BTN.CALL) {
      m.calls++;
      fx('call', m.x, m.y, i);
    }
    if (p.emote) {
      m.emotes++;
      fx('emote', m.x, m.y, i, p.emote);
    }
    if (p.held & BTN.B && w.t % 7 === 0) {
      w.balls.push({ id: w.nextId++, x: m.x, y: m.y, vx: dcos(m.dir) * 7 + rndRange(w, -1, 1), vy: dsin(m.dir) * 7 + rndRange(w, -1, 1), life: 90, by: i });
      fx('shot', m.x, m.y, i);
    }
    if (m.dash > 0) m.dash--;
    m.x = clamp(m.x + m.vx, 20, 940);
    m.y = clamp(m.y + m.vy, 20, 520);
    for (const q of w.$posts) push(m, q.x, q.y, q.r + 16);
  }
  // 押し合い。重なりを半分ずつほどき、勢いを渡す
  const [a, b] = w.men;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = len(dx, dy);
  if (d < 32) {
    const nx = d > 0 ? dx / d : 1;
    const ny = d > 0 ? dy / d : 0;
    const gap = (32 - d) / 2;
    a.x -= nx * gap;
    a.y -= ny * gap;
    b.x += nx * gap;
    b.y += ny * gap;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (v > 0) {
      const k = v * (0.9 + 0.3 * rnd(w));
      a.vx -= nx * k;
      a.vy -= ny * k;
      b.vx += nx * k;
      b.vy += ny * k;
      if (v > 3) fx('bump', (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }
  if (rndInt(w, 40) === 0) {
    w.balls.push({ id: w.nextId++, x: rndRange(w, 50, 910), y: rndRange(w, 50, 490), vx: rndRange(w, -4, 4), vy: rndRange(w, -4, 4), life: 200 + rndInt(w, 200), by: null });
  }
  for (const s of w.balls) {
    s.x += s.vx;
    s.y += s.vy;
    if (s.x < 10 || s.x > 950) s.vx = -s.vx;
    if (s.y < 10 || s.y > 530) s.vy = -s.vy;
    s.life--;
    for (let i = 0; i < 2; i++) {
      const m = w.men[i];
      if (s.by === i || len(s.x - m.x, s.y - m.y) > 22) continue;
      m.vx += s.vx * 0.8;
      m.vy += s.vy * 0.8;
      s.life = 0;
      w.hits[i]++;
      fx('hit', s.x, s.y, i);
    }
  }
  w.balls = w.balls.filter((s) => s.life > 0);
  if (w.t % 600 === 0) w.scene = ['朝', '昼', '夕', '夜'][rndInt(w, 4)];
}
function push(m: Man, x: number, y: number, r: number): void {
  const d = len(m.x - x, m.y - y);
  if (d >= r || d === 0) return;
  m.x = x + ((m.x - x) / d) * r;
  m.y = y + ((m.y - y) / d) * r;
  m.vx *= -0.5;
  m.vy *= -0.5;
}

export const toySim: Sim<Toy> = { step };

/** 人間らしい、でたらめな操作。60Hz で1回ずつ呼ぶ */
export function toyBot(r: () => number): () => number {
  let word = 0;
  let dir = 0;
  let dirLeft = 0;
  let a = 0;
  let b = 0;
  let aim = -1;
  return () => {
    if (--dirLeft <= 0) {
      dir = Math.floor(r() * 16);
      dirLeft = 4 + Math.floor(r() * 40);
      aim = r() < 0.15 ? Math.floor(r() * 512) : -1;
    }
    // A は数フレーム押して必ず離す
    if (a === 0 && r() < 0.06) a = 3 + Math.floor(r() * 5);
    else if (a > 0 && --a === 0) a = -3;
    else if (a < 0) a++;
    if (b === 0 && r() < 0.01) b = 20 + Math.floor(r() * 60);
    else if (b > 0) b--;
    word = dir & 15;
    if ((word & 3) === 3) word &= ~3;
    if ((word & 12) === 12) word &= ~12;
    if (a > 0) word |= BTN.A;
    if (b > 0) word |= BTN.B;
    if (r() < 0.004) word |= BTN.CALL;
    if (r() < 0.006) word |= (1 + Math.floor(r() * 7)) << EMOTE_SHIFT;
    if (aim >= 0) {
      aim = (aim + 3) & 511; // 狙いは毎フレーム変わる
      word |= (1 << 12) | (aim << 13);
    }
    return word;
  };
}
