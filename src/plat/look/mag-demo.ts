// 5章のお手本。鉄の額の中で、小さな2人が手順を繰り返す(絵だけ。動きは ents/mag.ts の magdemo)
import { PAL, fade } from '../../art/ink.ts';
import { drawHero } from '../../art/hero.ts';
import type { HeroAct } from '../../art/hero.ts';
import { ON } from '../../art/props/kit.ts';
import { keycap } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { registerEntLook } from '../look.ts';
import { IRON, POLC, TAU, badge, clamp, letter, pen, put, putAt, rr, slab, spr, stud } from './mag-kit.ts';

type C2D = CanvasRenderingContext2D;
/** [秒, x, y(床から上), その時刻までの動き方]。''=まっすぐ u=投げ上げ(だんだん遅く) d=落ちる(だんだん速く) */
type Key = [number, number, number, ('' | 'u' | 'd')?];
/** [秒, しぐさ, 札を出す向き, 逆さ・壁]。壁は -1=左の壁に足 */
type Pose = [number, HeroAct, ('u' | 'd' | 'l' | 'r')?, ('' | 'roof' | 'wall')?];
interface Scene {
  w: number; h: number; len: number;
  /** [左, 右, 上の端, 下の端, 種類] #=鉄 N=朱の磁石 ^=とげ(下向き) ~=溶鉄 o=へそ */
  f: [number, number, number, number, '#' | 'N' | '^' | '~' | 'o'][];
  k: [Key[], Key[]];
  p: [Pose[], Pose[]];
  /** 色の変わる秒 */
  c: [[number, 1 | -1][], [number, 1 | -1][]];
  /** 押すキー [始め, 終わり, だれ, キー] */
  key: [number, number, 0 | 1, 'A' | 'B' | 'C' | '↑' | '→'][];
  /** ぱっと光る [秒, x, y] */
  bang?: [number, number, number][];
  /** 2人の間に、引き合う線を出す時間 */
  pull?: [number, number][];
  /** 丸とばつ [始め, 終わり, 丸か] */
  mark: [number, number, 0 | 1][];
}

const SCENES: Record<string, Scene> = {
  // 5-2① くっつく人が、弾む人を肩にのせて谷を渡り、右の端で撃ち上げる
  tani: {
    w: 9, h: 5.4, len: 6,
    f: [[0, 1.4, 2.6, 0, '#'], [1.4, 6.6, 0.5, 0, 'N'], [6.6, 9, 2.6, 0, '#']],
    k: [
      [[0, 0.9, 2.6], [0.5, 0.9, 2.6], [1, 2.2, 1.5, 'd'], [3, 5.9, 1.5], [3.7, 5.9, 1.5], [4.2, 6.5, 4, 'u'], [4.6, 7.5, 2.6, 'd'], [6, 7.5, 2.6]],
      [[0, 0.3, 2.6], [0.5, 0.3, 2.6], [1, 2.2, 0.5, 'd'], [3, 5.9, 0.5], [4.8, 5.9, 0.5], [5.1, 6.1, 2.4, 'u'], [5.4, 6.8, 2.6], [6, 6.8, 2.6]],
    ],
    p: [[[0, 'idle'], [1, 'sit', 'r'], [3.7, 'jump', 'u'], [4.6, 'idle', 'u']], [[0, 'idle'], [1, 'run', 'r'], [3, 'idle', 'r'], [4.8, 'jump', 'u'], [5.4, 'idle', 'l']]],
    c: [[[0, 1], [3.7, -1]], [[0, -1], [4.8, 1]]],
    key: [[3, 3.7, 0, 'C'], [4.4, 5.4, 0, 'B'], [4.45, 4.85, 1, 'C']],
    bang: [[3.7, 5.9, 1.5]], pull: [[4.8, 5.4]], mark: [[5.3, 6, 1]],
  },
  // 5-2② 青緑どうしで天井を歩く。追いつくと、はじけて落ちる
  tenjo: {
    w: 9, h: 4.6, len: 6.4,
    f: [[0, 9, 4.6, 4, 'N'], [0, 1.6, 0.6, 0, '#'], [1.6, 9, 0.35, 0, '~']],
    k: [
      [[0, 1.1, 0.6], [0.5, 1.1, 0.6], [0.9, 1.7, 3, 'u'], [3.2, 6.2, 3], [6.4, 6.2, 3]],
      [[0, 0.4, 0.6], [1.4, 0.8, 0.6], [1.8, 1.6, 3, 'u'], [3.2, 3.9, 3], [4.2, 3.9, 3], [5, 5.3, 3], [5.6, 3.6, -1.2, 'd'], [6.4, 3.6, -1.2]],
    ],
    p: [[[0, 'idle'], [0.5, 'jump'], [0.9, 'run', 'd', 'roof'], [3.2, 'idle', 'd', 'roof'], [5, 'panic', 'u']], [[0, 'idle'], [1.4, 'jump'], [1.8, 'run', 'd', 'roof'], [3.2, 'idle', 'd', 'roof'], [4.2, 'run', 'd', 'roof'], [5, 'panic', 'u']]],
    c: [[[0, -1]], [[0, -1]]],
    key: [[0.2, 0.8, 0, 'A'], [1.1, 1.7, 1, 'A']],
    bang: [[5, 5.8, 3.5]], mark: [[3.2, 4.1, 1], [5.2, 6.4, 0]],
  },
  // 5-2⑤ 下の人が C(吸われる) ↑(上へ) C(次の板へ)
  kotai: {
    w: 6.4, h: 7.4, len: 5.6,
    f: [[0, 0.7, 7.4, 6.8, '#'], [0, 0.7, 6.8, 4.6, 'N'], [0, 0.7, 4.6, 3.6, '#'], [0, 0.7, 3.6, 1.4, 'N'], [0, 0.7, 1.4, 0, '#'], [0.7, 6.4, 0.4, 0, '#']],
    k: [
      [[0, 1.3, 2.1], [5.6, 1.3, 2.1]],
      [[0, 1.9, 0.4], [1, 1.9, 0.4], [1.4, 1.3, 1.1], [2.3, 1.3, 1.1], [2.45, 1.3, 3.1], [3.5, 1.3, 3.1], [3.9, 1.3, 5.4, 'u'], [5.6, 1.3, 5.4]],
    ],
    p: [[[0, 'idle', 'r', 'wall']], [[0, 'idle', 'r'], [1, 'jump', 'r'], [1.4, 'hang', 'r'], [2.4, 'sit', 'r'], [3.5, 'jump', 'r'], [3.9, 'idle', 'r', 'wall']]],
    c: [[[0, -1]], [[0, -1], [0.95, 1], [3.5, -1]]],
    key: [[0.4, 1, 1, 'C'], [1.7, 2.3, 1, '↑'], [2.8, 3.5, 1, 'C']],
    bang: [[3.5, 1.3, 3.1]], pull: [[1, 1.4]], mark: [[4.1, 5.6, 1]],
  },
  // 5-4② 床をはさんで引き合う。裏の人は、釘の手前で C 2回
  ura: {
    w: 9, h: 5.2, len: 5.6,
    f: [[0, 9, 3, 2.5, '#'], [5, 5.6, 2.5, 2, '^'], [0, 9, 0.3, 0, '~']],
    k: [
      [[0, 1.4, 3], [1.8, 4.2, 3], [2.8, 4.8, 3], [4.4, 7.6, 3], [5.6, 7.6, 3]],
      [[0, 1.4, 1.5], [1.8, 4.2, 1.5], [2.3, 5, 0.8, 'd'], [2.8, 6.2, 1.5, 'u'], [4.4, 7.6, 1.5], [5.6, 7.6, 1.5]],
    ],
    p: [[[0, 'run'], [1.8, 'idle'], [2.8, 'run'], [4.4, 'idle']], [[0, 'run', 'd', 'roof'], [1.8, 'fall', 'd'], [2.3, 'jump', 'd'], [2.8, 'run', 'd', 'roof'], [4.4, 'idle', 'd', 'roof']]],
    c: [[[0, 1]], [[0, -1], [1.8, 1], [2.3, -1]]],
    key: [[1.4, 1.95, 1, 'C'], [2.15, 2.7, 1, 'C']],
    pull: [[0, 1.8], [2.3, 5.6]], mark: [[4.4, 5.6, 1]],
  },
  // 5-4⑤ 肩車で弾んで、のぼる途中で上の人が C。もう一段
  nidan: {
    w: 7, h: 8, len: 6,
    f: [[0.4, 4, 0.5, 0, 'N'], [4, 7, 5.6, 0, '#']],
    k: [
      [[0, 2.6, 0.5], [0.45, 2.6, 2.6, 'u'], [0.9, 2.6, 0.5, 'd'], [1.35, 2.6, 2.6, 'u'], [1.8, 2.6, 0.5, 'd'], [2.35, 2.6, 3.3, 'u'], [2.9, 2.6, 0.5, 'd'], [6, 2.6, 0.5]],
      [[0, 2.6, 1.5], [0.45, 2.6, 3.6, 'u'], [0.9, 2.6, 1.5, 'd'], [1.35, 2.6, 3.6, 'u'], [1.8, 2.6, 1.5, 'd'], [2.35, 2.6, 4.3, 'u'], [2.9, 3.4, 6.8, 'u'], [3.3, 4.8, 5.6, 'd'], [6, 4.8, 5.6]],
    ],
    p: [[[0, 'idle', 'l']], [[0, 'sit', 'l'], [2.35, 'jump', 'l'], [3.3, 'idle', 'u']]],
    c: [[[0, 1]], [[0, -1], [2.35, 1]]],
    key: [[1.8, 2.35, 1, 'C']],
    bang: [[2.35, 2.6, 4.3]], mark: [[3.5, 6, 1]],
  },
  // 5-5① 肩をずらして C。斜めに飛ぶ
  naname: {
    w: 9, h: 5.6, len: 5,
    f: [[0, 9, 0.4, 0, '#'], [7.4, 9, 5.6, 0.4, '#'], [7.1, 8.5, 4.4, 3, 'o']],
    k: [
      [[0, 3.6, 0.4], [5, 3.6, 0.4]],
      [[0, 3.6, 1.4], [0.6, 3.6, 1.4], [1.3, 4.05, 1.4], [2.2, 4.05, 1.4], [2.75, 6.9, 3.2, 'u'], [3.3, 5.8, 0.4, 'd'], [5, 5.8, 0.4]],
    ],
    p: [[[0, 'idle', 'l']], [[0, 'sit', 'l'], [2.2, 'jump', 'l'], [2.75, 'fall', 'l'], [3.3, 'idle', 'u']]],
    c: [[[0, -1], [2.2, 1]], [[0, 1]]],
    key: [[0.5, 1.4, 1, '→'], [1.6, 2.2, 0, 'C']],
    bang: [[2.2, 3.9, 1.4], [2.75, 7.4, 3.7]], mark: [[2.9, 5, 1]],
  },
};

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
function at(ks: Key[], t: number): { x: number; y: number } {
  for (let i = 1; i < ks.length; i++) {
    const a = ks[i - 1];
    const b = ks[i];
    if (t >= b[0]) continue;
    const u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    const v = b[3] === 'u' ? 1 - (1 - u) * (1 - u) : b[3] === 'd' ? u * u : u;
    return { x: lerp(a[1], b[1], u), y: lerp(a[2], b[2], v) };
  }
  const q = ks[ks.length - 1];
  return { x: q[1], y: q[2] };
}
const last = <A extends [number, ...any[]]>(q: A[], t: number): A => {
  let r = q[0];
  for (const a of q) if (a[0] <= t) r = a;
  return r;
};

const frame = (w: number, h: number) => spr(`磁額${w}:${h}`, -14, -26, w + 14, h + 14, (c) => {
  // 上から2本の鎖で下げた、鉄の額
  for (const x of [w * 0.2, w * 0.8]) slab(x - 3, -22, 6, 20, 3, IRON.l, IRON.d, '#fff', 1, 0.6);
  slab(-8, -8, w + 16, h + 16, 7, IRON.m, IRON.d, IRON.l, 3, 1.4);
  if (pen.edge > 0) return;
  c.save();
  c.clip(rr(0, 0, w, h, 4));
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f3dfbd');
  g.addColorStop(1, '#fff4da');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
  for (const x of [-3.5, w + 3.5]) for (const y of [-3.5, h + 3.5]) stud(x, y, 2.4);
}, { edge: 3.4, edgeCol: PAL.ink, shadow: 0.35 });

function play(c: C2D, sc: Scene, t: number, u: number, time: number): void {
  for (const [x0, x1, y1, y0, q] of sc.f) {
    const X = x0 * u;
    const W = (x1 - x0) * u;
    const Y = -y1 * u;
    const H = (y1 - y0) * u;
    if (q === '~') {
      c.fillStyle = '#e8541f';
      c.fillRect(X, Y, W, H + 4);
      c.fillStyle = '#ffd36a';
      c.fillRect(X, Y, W, 2.4);
    } else if (q === '^') {
      c.fillStyle = ON.b;
      c.strokeStyle = ON.r;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(X, Y);
      c.lineTo(X + W / 4, Y + H);
      c.lineTo(X + W / 2, Y);
      c.lineTo(X + W * 0.75, Y + H);
      c.lineTo(X + W, Y);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (q === 'o') {
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(X + W / 2, Y + H / 2, W * 0.5, 0, TAU);
      c.fill();
      put(c, badge(1), X + W / 2, Y + H / 2);
    } else {
      const m = q === 'N';
      c.fillStyle = m ? POLC[1].m : '#7b8796';
      c.fillRect(X, Y, W, H + 3);
      c.fillStyle = m ? POLC[1].l : '#b9c3cf';
      if (W > H) c.fillRect(X, q === 'N' && y0 > 3 ? Y + H : Y, W, 2.6);
      else c.fillRect(X + W - 2.6, Y, 2.6, H);
      if (m) {
        const n = Math.max(1, Math.round(Math.max(W, H) / 46));
        for (let i = 0; i < n; i++) {
          c.save();
          c.translate(W > H ? X + (W * (i + 0.5)) / n : X + W / 2, W > H ? Y + H / 2 + 1 : Y + (H * (i + 0.5)) / n);
          pen.c = c;
          letter(1, 9, '#fff');
          c.restore();
        }
      }
    }
  }
  const z = (u / 32) * 1.12;
  const P = [at(sc.k[0], t), at(sc.k[1], t)];
  const pose = [last(sc.p[0], t), last(sc.p[1], t)];
  const pol = [last(sc.c[0], t)[1], last(sc.c[1], t)[1]];
  const midY = (i: number): number => -P[i].y * u - u * 0.5;
  if (sc.pull?.some(([a, b]) => t >= a && t < b)) {
    c.setLineDash([4, 4]);
    c.lineDashOffset = -time * 30;
    c.strokeStyle = fade(PAL.ink, 0.75);
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(P[0].x * u, midY(0));
    c.lineTo(P[1].x * u, midY(1));
    c.stroke();
    c.setLineDash([]);
  }
  const bad = sc.mark.some(([a, b, o]) => !o && t >= a - 0.2 && t < b);
  for (const i of [1, 0] as const) {
    const [, act, , on] = pose[i];
    const q = P[i];
    const v = at(sc.k[i], t + 0.02);
    drawHero(c, {
      who: i, x: q.x * u, y: on === 'roof' ? -(q.y + 1) * u : on === 'wall' ? -q.y * u - 1 : -q.y * u, face: 1, flipY: on === 'roof', angle: on === 'wall' ? Math.PI / 2 : 0,
      scale: z, act, t: time, vx: act === 'run' ? 2.4 : 0, vy: (q.y - v.y) * 40, look: [1, 0], squash: 0, mood: bad ? 'scared' : 'normal', aura: POLC[pol[i]].g,
    });
  }
  for (const [s, x, y] of sc.bang ?? []) {
    const d = (t - s) / 0.35;
    if (d < 0 || d > 1) continue;
    c.strokeStyle = fade(PAL.red, 1 - d);
    c.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3;
      c.beginPath();
      c.moveTo(x * u + Math.cos(a) * (8 + d * 14), -y * u + Math.sin(a) * (8 + d * 14));
      c.lineTo(x * u + Math.cos(a) * (15 + d * 20), -y * u + Math.sin(a) * (15 + d * 20));
      c.stroke();
    }
  }
  for (const i of [0, 1] as const) {
    if (P[i].y < -0.5) continue;
    const to = pose[i][2] ?? 'u';
    const D = u * 0.98;
    const X = P[i].x * u + (to === 'l' ? -D : to === 'r' ? D : 0);
    const Y = midY(i) + (to === 'u' ? -D : to === 'd' ? D : 0);
    putAt(c, badge(pol[i]), X, Y, 0, 0.78);
    for (const [a, b, w, n] of sc.key) {
      if (w !== i || t < a || t >= b) continue;
      const s = to === 'l' ? -1 : 1;
      const kx = to === 'u' || to === 'd' ? X + 24 : X + s * 23;
      keycap(c, n.length === 1 && 'ABC'.includes(n) ? keyOf(n as 'A', i) : n, kx, Y, { size: 22, align: 'center', hot: true, press: t > b - 0.25 ? 1 : 0 });
    }
  }
}

registerEntLook('magdemo', (c, e, d, k, layer) => {
  const sc = SCENES[d.scene as string];
  if (layer !== 'mid' || !sc) return;
  put(c, frame(e.w, e.h), e.x, e.y);
  c.save();
  c.beginPath();
  c.rect(e.x, e.y, e.w, e.h);
  c.clip();
  const u = Math.min(e.w / sc.w, e.h / sc.h);
  c.translate(e.x + (e.w - sc.w * u) / 2, e.y + e.h - 1);
  const t = ((e.tm + k.v.a) / 60) % sc.len;
  play(c, sc, t, u, k.time);
  for (const [a, b, o] of sc.mark) {
    if (t < a || t >= b) continue;
    const q = clamp((t - a) / 0.16, 0, 1);
    const r = 13 * (2 - q);
    const X = sc.w * u - 20;
    const Y = -sc.h * u + 22;
    c.lineWidth = 6;
    c.strokeStyle = o ? PAL.red : PAL.ink;
    c.beginPath();
    if (o) c.arc(X, Y, r, 0, TAU);
    else c.moveTo(X - r * 0.8, Y - r * 0.8), c.lineTo(X + r * 0.8, Y + r * 0.8), c.moveTo(X + r * 0.8, Y - r * 0.8), c.lineTo(X - r * 0.8, Y + r * 0.8);
    c.stroke();
  }
  c.restore();
});
