// 縁日「化けだぬき」の自動操作。画面に見えている物だけを使う。
//  見破る役 … look() が返す広場(相方の画面と同じ遅れ)だけを見て推理する。化けている番号(s.id)と親分の番号は見ない。
//  覚えていられる客は数人だけで、すれ違うと、ときどき取り違える。
import { BTN } from '../../core/types.ts';
import { BOT, D, FULL, N, STALLS, TOP, frameOf, lockOf, stockOf, tailFor, unpack, zone } from '../tanuki/core.ts';
import type { Seen, State } from '../tanuki/core.ts';
import type { MiniBot, MiniBots } from './types.ts';

interface Skill {
  /** 見破る役: 同時に目で追える人数、すれ違いで取り違える割合、気づかない割合、投げる決心 */
  keep: number;
  lose: number;
  blind: number;
  /** 品が消えてから、その屋台へ目が行くまで。並んでいる客を見落とす割合 */
  gaze: number;
  skip: number;
  sure: number;
  /** 化ける役: まわりに何人いれば食べるか、食べた後の間、笛に遅れる長さ、笛をうっかり聞き逃す割合 */
  cover: number;
  calm: number;
  slow: number;
  deaf: number;
  /** 最後の1本: 目を離す割合、声が届いて動き出すまで */
  slip: number;
  /** しっぽだと気づくまで */
  eye: number;
  call: number;
}
const dir = (dx: number, dy: number, e = 5): number => (dx < -e ? BTN.LEFT : dx > e ? BTN.RIGHT : 0) | (dy < -e ? BTN.UP : dy > e ? BTN.DOWN : 0);
/** 見破る役の画面に映っている広場 */
const look = (s: State): { g: Seen[]; stock: number[] } => {
  const fr = frameOf(s, D);
  return { g: fr.slice(0, N).map(unpack), stock: stockOf(fr[N]) };
};

function seek(k: Skill, s: State, who: 0 | 1, f: number, mem: any, rnd: () => number): number {
  const a = s.aim[who];
  const q = look(s);
  if (mem.n !== s.n || !mem.sus) Object.assign(mem, { n: s.n, sus: Array(N).fill(0), stock: q.stock, near: {}, wait: 0, heard: 0, idea: -1, go: null });
  const sus: number[] = mem.sus;
  if (s.ph !== 'play') return dir(480 - a.x, 330 - a.y, 30);
  // すれ違うと、どちらを追っていたか分からなくなる
  for (let i = 0; i < N; i++) {
    if (sus[i] <= 0) continue;
    for (let j = 0; j < N; j++) {
      if (j === i) continue;
      const key = i * 20 + j;
      const near = Math.abs(q.g[i].x - q.g[j].x) < 24 && Math.abs(q.g[i].y - q.g[j].y) < 20;
      if (near && !mem.near[key] && (q.g[i].mv || q.g[j].mv) && rnd() < k.lose) {
        const w = sus[i];
        sus[i] = sus[j];
        sus[j] = w;
      }
      mem.near[key] = near ? 1 : 0;
    }
  }
  // 品が消えた。その屋台の前にいたのは……
  for (let z = 0; z < STALLS.length; z++) {
    if (q.stock[z] >= mem.stock[z]) continue;
    if (rnd() >= k.blind) mem.go = { z, at: f + k.gaze * (0.6 + rnd() * 0.8) };
  }
  if (mem.go && f >= mem.go.at) {
    for (let i = 0; i < N; i++) {
      const here = zone(q.g[i].x, q.g[i].y) === mem.go.z && rnd() >= k.skip;
      if (here) sus[i] += q.g[i].mv ? 0.35 : 1;
      else sus[i] *= 0.4;
    }
    mem.go = null;
  }
  mem.stock = q.stock;
  // 笛のあと、いつまでも動いていた客
  if (s.wt > D + 12 + 24 && s.wt < D + 60 && !mem.judged) {
    for (let i = 0; i < N; i++) if (q.g[i].mv && rnd() < 0.035) sus[i] += 0.9;
  }
  if (s.wt < 0) mem.judged = 0;
  // 覚えていられるのは数人だけ
  const order = sus.map((v, i) => [v + (i === mem.idea ? 0.05 : 0), i]).sort((x, y) => y[0] - x[0]);
  for (let i = k.keep; i < N; i++) sus[order[i][1]] = 0;
  const [best, id] = order[0];
  if (best <= 0 || a.stun > 0) return dir(480 - a.x, 300 - a.y, 60);
  mem.idea = id;
  const t = q.g[id];
  let w = dir(t.x + (t.mv ? t.face * 8 : 0) - a.x, t.y - 34 - a.y, 7);
  const hurry = s.left < 600 ? 0.35 : 0;
  const second = order[1][0];
  // 決めきれないときは笛
  if (s.whis > 0 && best >= 1 && best - second < 0.5 && s.wt < 0 && rnd() < 0.012) return w | BTN.C;
  if (best >= k.sure - hurry && best - second > 0.25 && !a.fly && s.seals > 0) {
    if (lockOf(s, a) === id && ++mem.wait > 9) {
      mem.wait = 0;
      sus[id] = 0;
      w |= BTN.A;
    }
  }
  return w;
}

function hide(k: Skill, s: State, who: 0 | 1, f: number, mem: any, rnd: () => number): number {
  const me = s.g[s.id];
  if (mem.hn !== s.n) Object.assign(mem, { hn: s.n, go: -1, wait: 0, pause: 40 + rnd() * 60, deaf: 0, hold: 0, wn: -1, chase: 0 });
  if (s.ph !== 'ready' && s.ph !== 'play') return 0;
  // 笛が聞こえたら止まる。鳴り終わっても、少し待つ
  if (s.wt >= 12) {
    if (mem.wn !== s.whis) {
      mem.wn = s.whis;
      mem.deaf = rnd() < k.deaf ? 30 + rnd() * 30 : 0;
      mem.late = rnd() * k.slow;
    }
    if (s.wt - 12 > mem.late + mem.deaf) {
      mem.pause = 6 + rnd() * 40;
      return 0;
    }
  }
  const eye = s.aim[(1 - who) as 0 | 1];
  const near = Math.abs(eye.x - me.x) < 60 && Math.abs(eye.y + 34 - me.y) < 60;
  mem.chase = near ? mem.chase + 1 : 0;
  if (s.trick && s.ph === 'play' && mem.chase > 30 && rnd() < 0.05) return BTN.C;
  if (mem.hold > 0) {
    // 食べている最中
    mem.hold--;
    if (!mem.hold) mem.pause = (s.feast ? 0 : 8 + rnd() * k.calm);
    return BTN.A;
  }
  if (mem.pause > 0) {
    mem.pause--;
    return 0;
  }
  if (mem.go < 0 || !s.stock[mem.go]) {
    let bd = -1e9;
    for (let i = 0; i < STALLS.length; i++) {
      if (!s.stock[i]) continue;
      let n = 0;
      for (const g of s.g) if (g !== me && zone(g.x, g.y) === i) n++;
      const far = Math.abs(STALLS[i].x - me.x) + Math.abs(STALLS[i].y - me.y);
      const v = (s.feast ? 0 : Math.min(n, 4) * 130 * Math.min(1, k.cover)) - far * 0.7 + rnd() * 160;
      if (v > bd) {
        bd = v;
        mem.go = i;
      }
    }
    if (mem.go < 0) return 0;
    mem.ox = (rnd() - 0.5) * 90;
    mem.oy = (rnd() - 0.5) * 14;
    mem.wait = 0;
  }
  const st = STALLS[mem.go];
  let tx = Math.max(34, Math.min(926, st.x + mem.ox));
  let ty = st.y + mem.oy;
  // 端の屋台は、内側からまわりこむ
  const side = (x: number): boolean => x < 196 || x > 764;
  if (ty > 340 && me.y < 350 && side(tx)) {
    tx = tx < 480 ? 215 : 745;
    if (!side(me.x)) ty = 370;
    else ty = me.y;
  } else if (ty < 260 && me.y > 250 && side(me.x) && me.y < 460) {
    tx = me.x < 480 ? 215 : 745;
    ty = me.y;
  } else if (ty < 260 && me.y > 250 && side(tx)) tx = tx < 480 ? 215 : 745;
  const w = dir(tx - me.x, ty - me.y, 5);
  if (w) return w;
  if (s.ph !== 'play') return 0;
  if (zone(me.x, me.y) !== mem.go) return dir(st.x - me.x, st.y - me.y, 5);
  let n = 0;
  for (const g of s.g) if (g !== me && zone(g.x, g.y) === mem.go) n++;
  mem.wait++;
  if (s.ate >= FULL) return 0;
  const patience = s.left < 900 ? 40 : 150;
  if (s.feast || (n >= k.cover && mem.wait > 8 + k.calm * 0.3) || mem.wait > patience) {
    mem.hold = 58;
    mem.go = rnd() < 0.15 ? mem.go : -1;
    return BTN.A;
  }
  return 0;
}

function boss(k: Skill, s: State, who: 0 | 1, f: number, mem: any, rnd: () => number): number {
  const a = s.aim[who];
  const o = s.aim[(1 - who) as 0 | 1];
  if (mem.id === undefined) Object.assign(mem, { id: -1, age: 0, tl: 0, seen: 0, t: 0 });
  const g = frameOf(s, 0).slice(0, N).map(unpack);
  // しっぽが、自分の画面に出た
  const tail = tailFor(s, who);
  if (tail) {
    if (!mem.tl) mem.seen = rnd() < k.slip ? 0 : 1;
    if (mem.seen && ++mem.t > k.eye) mem.id = s.b.id;
  } else mem.t = 0;
  mem.tl = tail ? 1 : 0;
  // お札が1枚くっついている客は、だれの目にも見える
  if (s.b.stick[1 - who] > 0 && rnd() < 0.06) mem.id = s.b.id;
  // 相方の「ここ、ここ!」。相方の照準がだれかの上で止まっている
  const po = lockOf(s, o);
  mem.point = po >= 0 && po === mem.po ? (mem.point ?? 0) + 1 : 0;
  mem.po = po;
  if (mem.id < 0 && mem.point > k.call && s.b.who !== who) mem.id = po;
  if (mem.id >= 0) {
    for (let j = 0; j < N; j++) if (j !== mem.id && Math.abs(g[j].x - g[mem.id].x) < 20 && Math.abs(g[j].y - g[mem.id].y) < 16 && rnd() < k.slip * 0.03) { mem.id = j; break; }
    if (s.g[mem.id].mad) mem.id = -1;
  }
  if (a.stun || mem.id < 0) return dir((who ? 600 : 360) - a.x, 320 - a.y, 60);
  if (s.b.stick[who] > 40) return 0;
  const t = g[mem.id];
  let w = dir(t.x + (t.mv ? t.face * 10 : 0) - a.x, t.y - 34 - a.y, 7);
  if (!a.fly && lockOf(s, a) === mem.id && (mem.aim = (mem.aim ?? 0) + 1) > 7) {
    mem.aim = 0;
    w |= BTN.A;
    if (rnd() < 0.5) mem.idle = 0;
  }
  return w;
}

/** 自分の手の動きは、目より先に分かっている。見えている盤面に、そのあと自分が押した分の動きを足す */
function ahead(s: State, who: 0 | 1, f: number, mem: any): State {
  const log: number[] = (mem.log ??= []);
  const n = Math.min(log.length, Math.max(0, f - s.f));
  let x = 0;
  let y = 0;
  let k = s.aim[who].k;
  const tan = s.tan === who && (s.ph === 'ready' || s.ph === 'play');
  for (const w of log.slice(log.length - n)) {
    const dx = (w & BTN.RIGHT ? 1 : 0) - (w & BTN.LEFT ? 1 : 0);
    const dy = (w & BTN.DOWN ? 1 : 0) - (w & BTN.UP ? 1 : 0);
    k = dx || dy ? k + 1 : 0;
    const v = (tan ? 1.55 : 4.4 + 2.6 * Math.max(0, Math.min(1, (k - 8) / 14))) * (dx && dy ? 0.7 : 1);
    if (tan && w & BTN.A) continue;
    x += dx * v;
    y += dy * v;
  }
  if (tan) {
    const g = s.g.slice();
    g[s.id] = { ...g[s.id], x: g[s.id].x + x, y: Math.max(TOP, Math.min(BOT, g[s.id].y + y)) };
    return { ...s, g };
  }
  const aim = s.aim.slice() as State['aim'];
  aim[who] = { ...aim[who], x: aim[who].x + x, y: aim[who].y + y };
  return { ...s, aim };
}
const make = (k: Skill): MiniBot => (s0: State, who, f, mem, rnd) => {
  const s = ahead(s0, who, f, mem);
  const w = s.ph === 'boss' ? boss(k, s, who, f, mem, rnd) : s.ph !== 'ready' && s.ph !== 'play' ? 0 : s.tan === who ? hide(k, s, who, f, mem, rnd) : seek(k, s, who, f, mem, rnd);
  mem.log.push(w);
  if (mem.log.length > 40) mem.log.shift();
  return w;
};
const good = make({ keep: 4, lose: 0.12, blind: 0.05, gaze: 14, skip: 0.1, sure: 1.6, cover: 2, calm: 60, slow: 6, deaf: 0.03, slip: 0.1, eye: 5, call: 20 });
const fair = make({ keep: 3, lose: 0.3, blind: 0.15, gaze: 26, skip: 0.22, sure: 1.35, cover: 1, calm: 40, slow: 12, deaf: 0.12, slip: 0.45, eye: 14, call: 55 });
const poor = make({ keep: 2, lose: 0.5, blind: 0.35, gaze: 40, skip: 0.35, sure: 0.95, cover: 0, calm: 14, slow: 24, deaf: 0.35, slip: 0.7, eye: 20, call: 90 });
const none: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [good, good],
  普通: [fair, fair],
  下手: [poor, poor],
  片方棒立ち: [fair, none],
  '上手 対 普通': [good, fair],
  '普通 対 下手': [fair, poor],
};
