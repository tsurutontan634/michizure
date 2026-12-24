// 「てんてこ屋台」を、見えている物だけで回す人のまね。遊び方の見本と、検証用の自動操作で使う。
import { BTN } from '../../core/types.ts';
import {
  AKA, BESIDE, CELL_X, FLIP_LEN, KIJI, KOGE, KORI, KURO, MIDORI, MIZU, RAME, RINGO, ROOM, SEAT, S_AKA, S_GARI, S_KIJI, S_KORI, S_MIDORI, S_MIZU, S_NABE, S_RINGO, S_TETSU, S_TETSU2,
  TAKO, YUKI, cell0, cellY, fits, moving, opened, served, stX, stY,
} from './core.ts';
import type { State } from './core.ts';

export interface Skill {
  /** 次に何をするか決めるまでの間(フレーム) */
  think: number;
  /** 周りを見回す間かく。その間に起きたことには気づかない */
  look: number;
  /** 投げて渡す割合 */
  toss: number;
  /** うっかり(ちがうことをする・ぼんやりする)割合 */
  slip: number;
  /** 先を読んで仕込む */
  ahead: number;
  /** 通れるようになったら、相方の持ち場まで1人で走りまわる */
  roam?: boolean;
}
interface Job {
  x: number;
  y: number;
  /** 着いてから向く方 */
  dx: number;
  dy: number;
  do: 'A' | 'B' | 'M' | 'W';
  /** 手に持っている物が変わったら、済んだとみなす */
  h: number;
  end: number;
}
const SRC_OF: Record<number, number> = { [TAKO]: S_KIJI, [RAME]: S_RINGO, [AKA]: S_KORI, [MIDORI]: S_KORI };
const chain = (k: number): number => (k === KIJI || k === TAKO ? TAKO : k === RINGO || k === RAME ? RAME : k === KORI || k === YUKI || k === AKA || k === MIDORI ? AKA : 0);

/** 2人の持ち場。右半分にいる人は右 */
export function think(s: State, who: 0 | 1, f: number, mem: any, rnd: () => number, k: Skill): number {
  const p = s.p[who];
  // 自分の手もとは、自分の画面ですぐ動く。見えている盤面に、まだ映っていない分を足す
  mem.log ??= [];
  let x = p.x;
  let y = p.y;
  for (const [g, dx, dy] of mem.log) if (g >= s.f && !p.daze) (x += dx * 3.5), (y += dy * 3.5);
  while (mem.log.length > 40) mem.log.shift();
  const right = x > CELL_X;
  const open = s.mv >= FLIP_LEN;
  const mine = (tx: number): boolean => (tx > CELL_X) === right || (open && !!k.roam);
  const lag = f - s.f;
  const go = (mx: number, my: number, b = 0): number => {
    mem.log.push([f, mx && my ? mx * 0.7 : mx, mx && my ? my * 0.7 : my]);
    return (mx < 0 ? BTN.LEFT : mx > 0 ? BTN.RIGHT : 0) | (my < 0 ? BTN.UP : my > 0 ? BTN.DOWN : 0) | b;
  };
  /** ちょんと押して向きだけ変える */
  const face = (dx: number, dy: number): number => go(dx, dy);
  if (s.ph === 'end') return 0;
  const j: Job | undefined = mem.job;
  if (j) {
    // 手が変わった=できた。時間がかかりすぎたら、考え直す
    if ((j.do !== 'M' && p.hold !== j.h) || f > j.end || (j.do === 'M' && s.st[S_GARI].k !== KORI && f - mem.at > lag + 8)) {
      mem.job = undefined;
      mem.rest = f + k.think * (0.5 + rnd());
      return go(0, 0);
    }
    const dx = j.x - x;
    const dy = j.y - y;
    const mx = Math.abs(dx) > 9 ? Math.sign(dx) : 0;
    const my = Math.abs(dy) > 9 ? Math.sign(dy) : 0;
    if (mx || my) {
      // 台を回りこむ
      if (open && (j.x > CELL_X) !== right && y > cellY(cell0(s)) - 44) return go(Math.abs(x - CELL_X) > 60 ? Math.sign(dx) : 0, -1);
      mem.at = f;
      return go(mx, my);
    }
    const n = f - mem.at;
    if (n < 2) return face(j.dx, j.dy);
    if (j.do === 'M') return go(0, 0, f % 9 < 4 ? BTN.A : 0);
    if (j.do === 'W') return go(0, 0);
    return go(0, 0, (n - 4) % (lag + 16) < 3 ? (j.do === 'B' ? BTN.B : BTN.A) : 0);
  }
  if (f < (mem.rest ?? 0)) return go(0, 0);
  if (rnd() < k.slip) {
    mem.rest = f + 40 + rnd() * 60;
    return go(0, 0);
  }
  const job = (tx: number, ty: number, dx: number, dy: number, what: Job['do'], sec = 5): number => {
    const w = CELL_X + (tx > CELL_X ? BESIDE : -BESIDE);
    mem.job = { x: Math.max(ROOM.x0, Math.min(ROOM.x1, Math.abs(tx - CELL_X) < BESIDE ? w : tx)), y: Math.max(228, Math.min(456, ty)), dx, dy, do: what, h: p.hold, end: f + sec * 60 };
    mem.at = f;
    return go(0, 0);
  };
  const spot = (i: number, what: Job['do'] = 'A'): number => {
    const sx = stX(s, i);
    const sy = stY(i);
    return sy > 480 ? job(sx, 456, 0, 1, what) : job(sx < 480 ? ROOM.x0 : ROOM.x1, sy, sx < 480 ? -1 : 1, 0, what);
  };
  const cell = (i: number): number => job(CELL_X + (right ? BESIDE : -BESIDE), cellY(i), right ? -1 : 1, 0, 'A');
  const reach = (i: number): boolean => mine(stX(s, i));
  if (moving(s)) return go(0, 0);
  const h = p.hold;
  const calls = s.cu.map((c, i) => ({ c, i })).filter(({ c }) => c.ph === 1 || c.ph === 2);
  const q = s.p[1 - who];

  // 通れるようになってから、相方の側へ出たままなら、持ち場へ戻る
  if (open && !k.roam && !h && right !== (who === 1) && q.x > CELL_X === right) return job(who ? 640 : 320, 300, 0, 1, 'W', 1.6);

  if (h) {
    /** 相方の側へ渡す。手ぶらなら投げ、ふさがっていれば台に置く */
    const give = (): number => {
      if (!q.hold && !q.daze && (q.x > CELL_X) !== right && rnd() < k.toss) {
        const dx = q.x - x;
        const dy = q.y - y;
        const a = Math.abs(dx);
        const b = Math.abs(dy);
        return job(x, y, a > b * 0.45 ? Math.sign(dx) : 0, b > a * 0.45 ? Math.sign(dy) : 0, 'B', 1.5);
      }
      let bi = -1;
      for (let i = cell0(s); i < 5; i++) if (!s.cell[i] && (bi < 0 || Math.abs(cellY(i) - y) < Math.abs(cellY(bi) - y))) bi = i;
      return bi >= 0 ? cell(bi) : job(x, y, 0, 1, 'W', 0.6);
    };
    if (h === KURO) return job(x, y, 0, -1, 'B', 2);
    if (h === MIZU) {
      const i = [S_TETSU, S_TETSU2].find((i) => s.st[i].fire);
      return i === undefined ? job(x, y, 0, 1, 'B', 2) : reach(i) ? spot(i) : give();
    }
    if (served(h)) {
      const c = calls.filter(({ c }) => c.want === h).sort((a, b) => a.c.left - b.c.left);
      const m = c.find(({ i }) => mine(SEAT[i]));
      if (m) return job(SEAT[m.i], 228, 0, -1, 'A');
      if (c.length) return open && rnd() < 0.3 ? job(SEAT[c[0].i], 228, 0, -1, 'A') : give();
      // 待っている人がいない。台に置いておく
      return give();
    }
    if (h === YUKI) {
      const c = calls.filter(({ c }) => c.want === AKA || c.want === MIDORI).sort((a, b) => a.c.left - b.c.left)[0];
      const i = c && c.c.want === MIDORI ? S_MIDORI : S_AKA;
      return reach(i) ? spot(rnd() < k.slip * 4 ? (i === S_AKA ? S_MIDORI : S_AKA) : i) : give();
    }
    const to = h === KIJI ? [S_TETSU, S_TETSU2] : h === RINGO ? [S_NABE] : [S_GARI];
    const i = to.find((i) => fits(s, i, h));
    if (i !== undefined && reach(i)) return spot(i);
    return give();
  }

  // 手ぶら。気づいた物から
  if (rnd() < 1 / Math.max(1, k.look)) {
    const fire = [S_TETSU, S_TETSU2].some((i) => s.st[i].fire);
    const wet = s.cell.includes(MIZU) || q.hold === MIZU || s.air.some((a) => a.k === MIZU);
    if (fire && !wet && reach(S_MIZU)) return spot(S_MIZU);
    for (const i of [S_TETSU, S_TETSU2]) if (reach(i) && !s.st[i].fire && (s.st[i].k === KURO || (s.st[i].k === TAKO && s.st[i].t > KOGE * 0.5))) return spot(i);
    // 台と床の、こちらで使う物
    const use = (n: number): boolean => {
      if (n === MIZU) return fire && reach(S_TETSU);
      if (served(n)) return calls.some(({ c, i }) => c.want === n && mine(SEAT[i]));
      if (n === KIJI) return reach(S_TETSU) && (!s.st[S_TETSU].k || !s.st[S_TETSU2].k);
      if (n === RINGO) return reach(S_NABE) && !s.st[S_NABE].k;
      if (n === KORI) return reach(S_GARI) && !s.st[S_GARI].k;
      return n === YUKI && reach(S_AKA) && calls.some(({ c }) => c.want === AKA || c.want === MIDORI);
    };
    const pick: [number, () => number][] = [];
    for (let i = cell0(s); i < 5; i++) if (s.cell[i] && use(s.cell[i])) pick.push([Math.abs(cellY(i) - y) + (served(s.cell[i]) ? -200 : 0), () => cell(i)]);
    // 床の物は、相方の側で使う物でも拾って渡す
    const pass = (n: number): boolean => served(n) ? calls.some(({ c }) => c.want === n) : (n === KIJI && !(s.st[S_TETSU].k && s.st[S_TETSU2].k)) || (n === RINGO && !s.st[S_NABE].k) || (n === KORI && !s.st[S_GARI].k) || n === YUKI;
    for (const o of s.fl) if (mine(o.x) && o.t > 40 && (use(o.k) || pass(o.k))) pick.push([Math.abs(o.x - x) + Math.abs(o.y - y), () => job(o.x, o.y, 0, 1, 'A', 3)]);
    for (const i of [S_TETSU, S_TETSU2, S_NABE, S_GARI]) if (reach(i) && [TAKO, RAME, YUKI].includes(s.st[i].k)) pick.push([Math.abs(stX(s, i) - x) - 60, () => spot(i)]);
    if (reach(S_GARI) && s.st[S_GARI].k === KORI) pick.push([Math.abs(stX(s, S_GARI) - x), () => spot(S_GARI, 'M')]);
    // 仕込み。注文に足りない分だけ
    const have = (c: number): number => {
      let n = 0;
      for (const o of s.st) if (chain(o.k) === c) n++;
      for (const o of s.cell) if (chain(o) === c) n++;
      for (const o of s.fl) if (chain(o.k) === c) n++;
      for (const o of s.air) if (chain(o.k) === c) n++;
      return n + (chain(q.hold) === c ? 1 : 0);
    };
    for (const c of [TAKO, RAME, AKA]) {
      const i = SRC_OF[c];
      const need = calls.filter(({ c: g }) => chain(g.want) === c);
      const room = c === TAKO ? 3 : 2;
      if (!reach(i) || !opened(s, i) || have(c) >= room) continue;
      if (need.length > have(c)) pick.push([300 - need[0].c.left / 40 + (Math.abs(stX(s, i) - x) + Math.abs(stY(i) - y)) / 4, () => spot(i)]);
      else if (c === TAKO && have(c) < 2 && rnd() < k.ahead * 0.02) pick.push([600, () => spot(i)]);
    }
    if (pick.length) {
      pick.sort((a, b) => a[0] - b[0]);
      return pick[0][1]();
    }
  }
  return go(0, 0);
}
