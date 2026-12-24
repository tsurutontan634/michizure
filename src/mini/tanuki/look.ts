// 縁日「化けだぬき」の絵。動かない絵は art.ts、音と粒は sound.ts
import { drawFace } from '../../art/hero.ts';
import type { HeroPose } from '../../art/hero.ts';
import { PAL, fade, hash } from '../../art/ink.ts';
import { bubble, keycap, panel, text } from '../../art/ui.ts';
import { clamp, lerp, smooth } from '../../core/dmath.ts';
import { VIEW_H, VIEW_W } from '../../core/types.ts';
import type { View } from '../../core/types.ts';
import { keyOf } from '../../game/labels.ts';
import { banner, drawPops, hero, hudScore, hudTime, shade } from '../kit.ts';
import { food, fuda, fue, guest, leafShape, oyabun, plaza, stall, tail, tanukiFace } from './art.ts';
import type { C2D, Pose } from './art.ts';
import { BLIMIT, BOSSHP, BOUTS, BREATH, CATCH, EAT, END, FLY, FULL, HUSH, MARKS, N, OUT, READY, READY0, STALLS, STICK, STOCK, STUN, SWAP, TAIL, TURN, frameOf, lagOf, lockOf, seer, stockOf, tailFor, unpack, zone } from './core.ts';
import type { Seen, State } from './core.ts';

const TAU = Math.PI * 2;
const sin = Math.sin;
const SEEN = (g: State['g'][number]): Seen => ({ x: g.x, y: g.y, face: g.face, back: g.back, mv: g.mv, st: g.st });
const col = (who: number): string => (who ? PAL.zure : PAL.michi);
const edge = (who: number): string => (who ? PAL.zureX : PAL.michiX);
/** 0→1→0 の山 */
const hump = (t: number): number => (t <= 0 || t >= 1 ? 0 : sin(t * Math.PI));
/** 行き過ぎてから戻る 0→1 */
const popIn = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * (1 + 0.9 * (1 - k) * sin(k * Math.PI));
};

// ───────── 見えている広場 ─────────
/** その人の画面に映す客の位置。見破る役には、少し前の確かな広場を見せる */
function crowdOf(v: View, s: State, prev: State): { g: Seen[]; stock: number[]; ate: number } {
  const lag = lagOf(s, v.me);
  const now = lag ? frameOf(s, lag) : null;
  const g = now ? now.slice(0, N).map(unpack) : s.g.map(SEEN);
  const stock = now ? stockOf(now[N]) : s.stock;
  const same = prev.n === s.n && (prev.ph === s.ph || (prev.ph === 'ready' && s.ph === 'play')) && prev.g.length === g.length;
  if (same) {
    const was = lag ? frameOf(prev, lag) : null;
    for (let i = 0; i < N; i++) {
      const q = was ? unpack(was[i]) : prev.g[i];
      if (Math.abs(q.x - g[i].x) + Math.abs(q.y - g[i].y) > 24) continue;
      g[i].x = lerp(q.x, g[i].x, v.a);
      g[i].y = lerp(q.y, g[i].y, v.a);
    }
  }
  return { g, stock, ate: STALLS.length * STOCK - stock.reduce((a, b) => a + b, 0) };
}
const poseOf = (q: Seen): Pose => (q.mv ? ([0, 1, 0, 2] as const)[(q.st >> 3) & 3] : 0);

// ───────── 小さな部品 ─────────
/** 一覧にする言葉の並び。戻り値は幅 */
type Bit = { key: string; who: 0 | 1 } | { s: string; size?: number; color?: string } | { draw: (x: number) => void; w: number };
function flow(c: C2D, bits: Bit[], x: number, y: number): number {
  const x0 = x;
  for (const b of bits) {
    if ('key' in b) x += keycap(c, keyOf(b.key, b.who), x, y, { size: 26 }) + 7;
    else if ('draw' in b) b.draw(x), (x += b.w);
    else x += text(c, b.s, x, y, { size: b.size ?? 17, base: 'middle', color: b.color ?? PAL.paperL }) + 14;
  }
  return x - x0;
}
const dots = (c: C2D, y: number, n: number, max: number, step: number, f: (x: number, y: number) => void): Bit => ({
  w: max * step + 12,
  draw: (x) => {
    for (let i = 0; i < max; i++) {
      c.globalAlpha = i < n ? 1 : 0.22;
      f(x + step * (i + 0.5), y);
    }
    c.globalAlpha = 1;
  },
});
/** 役の札。何を押すと何ができるか、残りいくつか */
function card(v: View, s: State, who: 0 | 1, x: number, w: number, mine: boolean): void {
  const c = v.c;
  const y = 508;
  const tan = who === s.tan;
  panel(c, x, 484, w, 48, { kind: 'dark', r: 14 });
  c.fillStyle = col(who);
  c.beginPath();
  c.roundRect(x, 484, 7, 48, 3);
  c.fill();
  drawFace(c, who, x + 32, y, 15, tan ? 'smug' : 'normal');
  const px = v.px;
  const role: Bit = { s: tan ? '化ける役' : '見破る役', size: 18, color: PAL.goldL };
  const seals = dots(c, y, s.seals, 3, 17, (q, r) => fuda(c, px, q, r, 14, who));
  const pipes = dots(c, y, s.whis, 2, 25, (q, r) => fue(c, q, r, 10));
  const leaf = dots(c, y, s.trick, 1, 24, (q, r) => (c.save(), c.translate(q, r), c.rotate(-0.5), leafShape(c, 10, PAL.leaf), c.restore()));
  if (!mine) flow(c, tan ? [role] : [role, seals, pipes], x + 56, y);
  else if (tan) flow(c, [role, { key: 'A', who }, { s: 'つまみ食い' }, { key: 'C', who }, { s: v.me < 0 ? '踊らせる' : 'だれかを踊らせる' }, leaf], x + 56, y);
  else flow(c, [role, { key: 'A', who }, { s: 'お札' }, seals, { key: 'C', who }, { s: '笛' }, pipes], x + 56, y);
}
/** わきに出す小さな一言 */
function note(v: View, s: string, x: number, y: number, o: { who?: number; size?: number; hot?: boolean } = {}): void {
  const size = o.size ?? 21;
  text(v.c, s, x, y + (o.hot ? sin(v.time * 10) * 2 : 0), { size, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, stroke: o.who === undefined ? PAL.ink : edge(o.who), strokeW: size * 0.2 });
}
/** 上の段: つまみ食いの数・得点・残り時間 */
function top(v: View, s: State, ate: number): void {
  const c = v.c;
  panel(c, 12, 10, 226, 56, { kind: 'dark', r: 14 });
  text(c, 'つまみ食い', 38, 24, { size: 13, base: 'middle', color: fade(PAL.paperL, 0.85) });
  text(c, `${FULL}つで満腹`, 212, 24, { size: 13, align: 'right', base: 'middle', color: PAL.goldL });
  for (let i = 0; i < FULL; i++) {
    c.fillStyle = fade(PAL.paperL, 0.22);
    c.beginPath();
    c.arc(49 + i * 38, 46, 11, 0, TAU);
    c.fill();
    if (i < ate) food(c, 2, 49 + i * 38, 46, 12);
  }
  score(v, s, s.ate - ate);
  hudTime(v, s.left);
}
function score(v: View, s: State, hold: number): void {
  const c = v.c;
  panel(c, 356, 14, 248, 50, { kind: 'dark', r: 14 });
  drawFace(c, 0, 384, 39, 15, 'normal');
  drawFace(c, 1, 576, 39, 15, 'normal');
  const p = [s.pts[0] - (s.tan === 0 ? hold : 0), s.pts[1] - (s.tan === 1 ? hold : 0)];
  text(c, String(p[0]), 424, 40, { size: 27, font: 'head', align: 'center', base: 'middle', color: PAL.michiL });
  text(c, String(p[1]), 536, 40, { size: 27, font: 'head', align: 'center', base: 'middle', color: PAL.zureL });
  text(c, `${Math.min(s.n + 1, BOUTS)}/${BOUTS}本目`, 480, 40, { size: 15, align: 'center', base: 'middle', color: PAL.paperL });
}

// ───────── 照準とお札 ─────────
function reticle(v: View, s: State, prev: State, who: 0 | 1, g: Seen[]): void {
  const c = v.c;
  const a = s.aim[who];
  const b = prev.ph === s.ph ? prev.aim[who] : a;
  const mine = v.me < 0 || v.me === who || s.ph === 'boss';
  const x = lerp(b.x, a.x, v.a);
  const y = lerp(b.y, a.y, v.a);
  c.save();
  if (a.stun > 0) {
    // 平謝り
    c.restore();
    return;
  }
  const none = s.ph !== 'boss' && !s.seals;
  c.globalAlpha = (mine ? 1 : 0.55) * (none ? 0.35 : 1);
  const id = mine && !none ? lockOf(s, a) : -1;
  if (id >= 0) {
    // つかまえている客。四すみの角で囲む
    const q = g[id];
    const k = 1 + sin(v.time * 9) * 0.03;
    c.strokeStyle = PAL.paperL;
    for (const [lw, cl] of [[7, edge(who)], [3.6, col(who)]] as const) {
      c.lineWidth = lw;
      c.strokeStyle = cl;
      c.lineCap = c.lineJoin = 'round';
      c.beginPath();
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
          const X = q.x + i * 24 * k;
          const Y = q.y - 36 + j * 42 * k;
          c.moveTo(X - i * 11, Y);
          c.lineTo(X, Y);
          c.lineTo(X, Y - j * 11);
        }
      }
      c.stroke();
    }
  }
  c.translate(x, y);
  const r = 21;
  for (const [lw, cl] of [[7, fade(PAL.ink, 0.6)], [3.4, PAL.paperL]] as const) {
    c.lineWidth = lw;
    c.strokeStyle = cl;
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const t = i * (TAU / 4) + 0.35;
      c.moveTo(Math.cos(t) * r, sin(t) * r);
      c.arc(0, 0, r, t, t + TAU / 4 - 0.7);
    }
    c.stroke();
  }
  c.fillStyle = col(who);
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 4.5, 0, TAU);
  c.fill();
  c.stroke();
  c.restore();
}
function flying(v: View, s: State, who: 0 | 1, g: Seen[]): void {
  const f = s.aim[who].fly;
  if (!f) return;
  const k = clamp((f.t + v.a) / FLY, 0, 1);
  const q = g[f.id];
  const x0 = who ? 700 : 260;
  const x = lerp(x0, q.x, k);
  const y = lerp(560, q.y - 40, k) - hump(k) * 60;
  fuda(v.c, v.px, x, y, lerp(46, 15, k), who, (1 - k) * 9, 1);
}
/** 客にくっついたお札 */
function stuck(v: View, q: Seen, who: 0 | 1, dx: number, s = 15): void {
  fuda(v.c, v.px, q.x + dx, q.y - 40, s, who, dx * 0.02 + sin(v.time * 7 + who) * 0.06);
}

// ───────── 正体を現した人 ─────────
/** たぬきのしっぽと葉をつけた主役 */
function baked(v: View, who: 0 | 1, x: number, y: number, sc: number, o: Partial<HeroPose>, belly = 0): void {
  const c = v.c;
  const f = o.face ?? 1;
  const wag = sin(v.time * 9) * 0.22;
  tail(c, v.px, x - f * sc * 5, y - sc * 7, sc * 0.4, -0.35 + wag, -f);
  hero(v, who, x, y, { scale: sc, ...o });
  if (belly > 0) {
    // まんぷくの腹
    c.save();
    c.translate(x + f * sc * 1.5, y - sc * 15);
    c.scale(1 + sin(v.time * 5) * 0.03, 1);
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(0, 0, sc * 10.6 * belly, 0, TAU);
    c.fill();
    c.fillStyle = who ? PAL.zureL : PAL.michiL;
    c.beginPath();
    c.arc(0, 0, sc * 9.6 * belly, 0, TAU);
    c.fill();
    c.strokeStyle = edge(who);
    c.lineWidth = sc * 0.7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-sc, sc * 0.5), c.lineTo(sc, sc * 2.2), c.moveTo(sc, sc * 0.5), c.lineTo(-sc, sc * 2.2);
    c.stroke();
    c.restore();
  }
  c.save();
  c.translate(x + f * sc * 1.5, y - sc * (o.act === 'sad' ? 31 : 39) + sin(v.time * 6) * sc * 0.4);
  c.rotate(-0.4 * f);
  leafShape(c, sc * 4.6, PAL.leaf);
  c.restore();
}

// ───────── 広場ひとまとめ ─────────
interface Extra { y: number; f: () => void }
/** 屋台と客を、奥から順に描く */
function world(v: View, s: State, g: Seen[], stock: number[], o: { hide?: number; pose?: (i: number) => { pose?: Pose; z?: number; dx?: number; dy?: number; face?: number } | null; extra?: Extra[] } = {}): void {
  const c = v.c;
  plaza(c, v.px);
  // 映っている品の数だけから決める(化けた人の今の動きを、見破る役にもらさない)
  const gasp = (k: number): boolean => gaspOn(v, k, stock[k]) && stock[k] < STOCK && s.ph === 'play';
  for (let k = 0; k < 4; k++) stall(c, v.px, k, stock[k], gasp(k));
  const list: Extra[] = [];
  for (const k of [4, 5]) list.push({ y: 300, f: () => stall(c, v.px, k, stock[k], gasp(k)) });
  for (let i = 0; i < N; i++) {
    if (i === o.hide) continue;
    const q = g[i];
    const e = o.pose?.(i) ?? null;
    list.push({
      y: q.y,
      f: () => {
        const m = s.g[i].mad;
        const x = q.x + (e?.dx ?? 0);
        const y = q.y + (e?.dy ?? 0);
        shade(c, q.x, q.y - 1, 17, 0.26);
        if (m) {
          // 間違えられて、かんかん
          const j = m > STUN - 10 ? hump((STUN - m) / 10) * 16 : Math.abs(sin(v.time * 16)) * 3;
          guest(c, v.px, x + sin(v.time * 60) * 1.2, y - j, q.face, 0, 3, 1.18);
        } else {
          const p = e?.pose ?? poseOf(q);
          guest(c, v.px, x, y - (p === 1 || p === 2 ? 1.6 : 0), e?.face ?? q.face, e?.pose !== undefined ? 0 : q.back, p, e?.z ?? 1, 1 + (q.mv ? 0 : sin(v.time * 2.4 + i * 1.7) * 0.012));
        }
      },
    });
  }
  list.push(...(o.extra ?? []));
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.f();
}
/** 品が消えてからしばらく、店の人が目をむく */
const seenGone: { k: number; n: number; t: number }[] = STALLS.map((_, k) => ({ k, n: 0, t: -9 }));
function gaspOn(v: View, k: number, n: number): boolean {
  const q = seenGone[k];
  if (q.n !== n || v.time < q.t) (q.n = n), (q.t = v.time);
  return v.time - q.t < 1.1;
}
const SHOUT = ['ちがうわ!', '無礼者!', '人ちがいじゃ!', 'おでこに貼るな!'];
/** 怒っている客のせりふと、平謝りの見破る役 */
function sorry(v: View, s: State, g: Seen[]): void {
  for (let i = 0; i < N; i++) {
    const m = s.g[i].mad;
    if (!m) continue;
    const q = g[i];
    for (const w of [0, 1] as const) {
      if (s.aim[w].stun !== m) continue;
      const f = q.x < 480 ? 1 : -1;
      const full = s.ph === 'boss' ? 75 : STUN;
      const k = smooth(clamp((full - m) / 8, 0, 1)) * smooth(clamp(m / 8, 0, 1));
      const x = q.x + f * 52;
      shade(v.c, x, q.y + 3, 20 * k);
      hero(v, w, x, q.y + 4 + (1 - k) * 30, { scale: 1.9 * k + 0.01, face: (-f) as 1 | -1, act: 'sad', mood: 'scared', angle: -f * (0.18 + 0.32 * Math.abs(sin(v.time * 7))) });
      stuck(v, { ...q, y: q.y - 43 }, w, 0, 11);
      if (k > 0.6) bubble(v.c, clamp(q.x, 100, 860), q.y - 104, SHOUT[(i + s.n) % 4], { tail: 'down' });
    }
  }
}
/** 笛が鳴っている間の印。上の真ん中に、小さく */
function whistle(v: View, s: State): void {
  if (s.wt < 0 || s.wt > HUSH) return;
  const c = v.c;
  const t = s.wt + v.a;
  const who = seer(s);
  const on = t >= BREATH;
  const out = smooth(clamp((HUSH - t) / 10, 0, 1));
  c.save();
  c.globalAlpha = out;
  c.strokeStyle = fade(PAL.goldL, 0.6);
  c.lineWidth = 3;
  if (on) {
    for (let i = 0; i < 3; i++) {
      const k = ((t - BREATH) / 34 + i / 3) % 1;
      if (t - BREATH > 34) break;
      c.globalAlpha = out * (1 - k);
      c.beginPath();
      c.arc(480, 92, 26 + k * 70, 0.3, Math.PI - 0.3);
      c.stroke();
    }
  }
  c.globalAlpha = out;
  panel(c, 410, 70, 140, 40, { kind: 'dark', r: 14 });
  drawFace(c, who, 432, 90, 13 + (on ? 0 : t * 0.3), on ? 'angry' : 'normal');
  fue(c, 457, 90 + (on ? sin(v.time * 60) * 1.2 : 0), 10);
  text(c, on ? 'ピーッ!' : 'すうっ…', 475, 90, { size: 17, font: 'head', base: 'middle', color: PAL.goldL });
  c.restore();
}

// ───────── 本番 ─────────
function drawPlay(v: View, s: State, prev: State): void {
  const c = v.c;
  const { g, stock, ate } = crowdOf(v, s, prev);
  const tan = v.me === s.tan;
  const ready = s.ph === 'ready';
  const t = s.t + v.a;
  const know = tan || !!v.demo;
  const me = g[s.id];
  world(v, s, g, stock);
  v.parts.draw(c, 'back');
  if (know) mark(v, s, me);
  const w = seer(s);
  sorry(v, s, g);
  if (!s.g.some((q) => q.mad && s.aim[w].stun === q.mad)) reticle(v, s, prev, w, g);
  flying(v, s, w, g);
  v.parts.draw(c, 'front');
  whistle(v, s);
  top(v, s, ate);
  // 役の札
  if (v.me < 0) {
    card(v, s, 0, 12, 464, true);
    card(v, s, 1, 484, 464, true);
  } else {
    card(v, s, v.me as 0 | 1, 12, 610, true);
    card(v, s, (1 - v.me) as 0 | 1, 636, 312, false);
  }
  // 一言
  if (!ready) {
    if (tan && s.wt >= 0 && s.wt < HUSH) note(v, s.wt < BREATH + 24 ? '笛だ! 止まれ!' : '動くな……', 480, 462, { who: s.tan, hot: s.wt < BREATH + 24 });
    else if (s.feast) note(v, tan ? 'お札切れ! いまのうちに食べろ!' : 'お札切れ……食べ放題だ', 480, 462, { who: tan ? s.tan : w, hot: tan });
    else if (tan && s.t < 240 && !s.ate) note(v, '客のふりをして、屋台の前で つまみ食い', 480, 462, { who: s.tan });
    else if (v.me === w && s.aim[w].stun) note(v, '人ちがい! あやまっている間は動けない', 480, 462, { who: w });
    else if (v.me === w && s.t < 300) note(v, 'たべものが減った屋台の、前にいた客があやしい', 480, 462, { who: w });
  } else {
    const len = s.n ? READY : READY0;
    const left = Math.ceil((len - s.t) / 60);
    const names = v.names;
    if (v.me < 0) {
      banner(v, s.n ? '交代!' : `${names[s.tan]}が化ける`, s.t, 110, { sub: s.n ? `${names[s.tan]}が化ける。${names[w]}が見破る` : '客のだれかが自分。動かして、こっそり探せ', color: col(s.tan), y: 412 });
    } else {
      banner(v, s.n ? '交代!' : tan ? '化けた!' : '見破れ!', s.t, 110, { sub: tan ? '葉っぱの印が自分。相方には見えない' : `客のだれかが、化けた${names[s.tan]}`, color: col(v.me), y: 412 });
    }
    if (s.t >= 110) note(v, `あと${left}`, 480, 462, { size: 24 });
    if (tan && s.t < 150) {
      // 自分はここ
      const k = (t % 40) / 40;
      c.strokeStyle = fade(PAL.leafL, 1 - k);
      c.lineWidth = 4;
      c.beginPath();
      c.arc(me.x, me.y - 34, 70 - k * 30, 0, TAU);
      c.stroke();
    }
  }
}
/** 自分だけに見える印と、食べている最中の輪 */
function mark(v: View, s: State, q: Seen): void {
  const c = v.c;
  c.save();
  c.translate(q.x, q.y);
  c.lineWidth = 5;
  c.strokeStyle = PAL.pine;
  c.beginPath();
  c.ellipse(0, 0, 25, 9, 0, 0.25, Math.PI - 0.25);
  c.stroke();
  c.lineWidth = 2.6;
  c.strokeStyle = PAL.leafL;
  c.stroke();
  c.save();
  c.translate(0, 13);
  c.rotate(-0.25 + sin(v.time * 4) * 0.12);
  leafShape(c, 9.5, PAL.leaf);
  c.restore();
  const z = zone(s.g[s.id].x, s.g[s.id].y);
  if (s.e > 0) {
    // ほおばっている
    const k = clamp((s.e + v.a) / EAT, 0, 1);
    c.translate(0, -88);
    c.fillStyle = fade(PAL.ink, 0.7);
    c.beginPath();
    c.arc(0, 0, 17, 0, TAU);
    c.fill();
    c.strokeStyle = PAL.gold;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 17, -Math.PI / 2, -Math.PI / 2 + k * TAU);
    c.stroke();
    food(c, s.es, sin(v.time * 30) * 1.2, 0, 11 * (1 - k * 0.5));
  } else if (s.ph === 'play' && z >= 0 && s.stock[z] > 0 && !s.full && !v.demo) {
    keycap(c, keyOf('A', s.tan), 0, -90, { size: 22, align: 'center', hot: true });
  }
  c.restore();
}

// ───────── 決着 ─────────
function drawOut(v: View, s: State): void {
  const c = v.c;
  const t = s.t + v.a;
  const g = s.g.map(SEEN);
  const me = g[s.id];
  const w = seer(s);
  const caught = s.how === 0;
  const tame = caught ? 16 : 10;
  const k = smooth(clamp((t - 4) / 22, 0, 1)) * smooth(clamp((OUT - 12 - t) / 18, 0, 1));
  const z = 1 + 0.45 * k;
  const fx = clamp(me.x, 480 - 480 / 1.45 + 150, 480 + 480 / 1.45 - 150);
  const cx = lerp(480, clamp(fx, 480 / z, 960 - 480 / z), k);
  const cy = lerp(270, clamp(me.y - 60, 270 / z, 540 - 270 / z), k);
  c.save();
  c.translate(480, 270);
  c.scale(z, z);
  c.translate(-cx, -cy);
  const shown = t >= tame;
  const act = (): void => {
    const u = t - tame;
    const p = popIn(u / 12);
    const f = (me.x < 480 ? 1 : -1) as 1 | -1;
    if (caught) {
      if (u < 46) baked(v, s.tan, me.x, me.y - hump(u / 26) * 40, 2.5 * p, { face: f, act: 'panic', mood: 'scared' });
      else baked(v, s.tan, me.x + sin(v.time * 40) * 1, me.y, 2.5, { face: f, act: 'sad', mood: 'dizzy', squash: -0.25 });
      stuck(v, { ...me, y: me.y - 12 - (u < 46 ? hump(u / 26) * 40 : 0) }, w, f * 6, 13);
    } else if (s.how === 1) baked(v, s.tan, me.x, me.y - hump((u % 30) / 30) * 6, 2.5 * p, { face: f, act: 'cheer', mood: 'happy', squash: -0.1 }, 0.7 + 0.3 * p);
    else baked(v, s.tan, me.x, me.y - hump((u % 26) / 26) * 18, 2.5 * p, { face: f, act: 'cheer', mood: 'smug' });
  };
  world(v, s, g, s.stock, {
    hide: shown ? s.id : undefined,
    pose: (i) => {
      const d = Math.abs(g[i].x - me.x) + Math.abs(g[i].y - me.y);
      if (!shown || d > 330 || i === s.id) return null;
      // まわりの客が、のけぞって見る
      const u = t - tame - d * 0.03;
      const away = d < 70 ? (g[i].x < me.x ? -1 : 1) * 26 * smooth(clamp(u / 10, 0, 1)) : 0;
      return u < 0 ? null : { pose: 4, face: g[i].x < me.x ? 1 : -1, dy: -hump(u / 12) * 14, dx: away };
    },
    extra: shown ? [{ y: me.y + 0.5, f: act }] : [],
  });
  v.parts.draw(c, 'back');
  if (caught && !shown) stuck(v, me, w, 0);
  v.parts.draw(c, 'front');
  c.restore();
  score(v, s, 0);
  // 何が起きたか、下に一行
  const q = popIn((t - tame - 8) / 12);
  if (q > 0) {
    const who = caught ? w : s.tan;
    const y = 540 - 40 * q;
    panel(c, 210, y - 30, 540, 60, { kind: 'dark', r: 16 });
    c.fillStyle = col(who);
    c.fillRect(210, y - 30, 540, 4);
    drawFace(c, who, 246, y + 2, 19, 'happy');
    const line = caught ? `${v.names[who]}が見破った!` : s.how === 1 ? `${v.names[who]}、満腹!` : `${v.names[who]}、${s.ate ? '逃げきり' : '一口も食べず逃げきり'}`;
    text(c, line, 276, y + 2, { size: 26, font: 'head', base: 'middle', color: PAL.paperL, max: 300 });
    text(c, caught ? `お札で +${CATCH}点` : `${s.ate}つ食べて ${s.ate}点`, 734, y + 2, { size: 19, align: 'right', base: 'middle', color: PAL.goldL });
  }
}

// ───────── 対決の結果から、最後の1本へ ─────────
function drawTurn(v: View, s: State, prev: State): void {
  const c = v.c;
  const { g } = crowdOf(v, s, prev);
  world(v, s, g, s.stock);
  const t = s.t + v.a;
  if (t < 146) {
    const k = popIn(t / 14) * smooth(clamp((146 - t) / 10, 0, 1));
    c.save();
    c.translate(480, 262);
    c.scale(k, k);
    panel(c, -250, -150, 500, 300, { kind: 'paper', r: 22 });
    text(c, s.winner < 0 ? '引き分け!' : `${v.names[s.winner as 0 | 1]}の勝ち!`, 0, -112, { size: 34, font: 'head', align: 'center', base: 'middle', color: s.winner < 0 ? PAL.ink : s.winner ? PAL.zureD : PAL.michiD, max: 440 });
    s.log.forEach(([who, ate, got], i) => {
      const y = -66 + i * 34;
      const o = 1 - who;
      if (i & 1) (c.fillStyle = fade(PAL.paperX, 0.2)), c.fillRect(-226, y - 17, 452, 34);
      drawFace(c, who as 0 | 1, -200, y, 13, 'normal');
      text(c, `化けて ${ate}点`, -174, y, { size: 17, base: 'middle', color: PAL.ink });
      for (let j = 0; j < ate; j++) food(c, 2, -62 + j * 20, y, 9);
      if (got) {
        drawFace(c, o as 0 | 1, 70, y, 13, 'happy');
        text(c, `見破って ${CATCH}点`, 94, y, { size: 17, base: 'middle', color: PAL.redD });
      } else text(c, 'ばれなかった', 94, y, { size: 17, base: 'middle', color: fade(PAL.ink, 0.55) });
    });
    text(c, String(s.pts[0]), -60, 102, { size: 48, font: 'head', align: 'center', base: 'middle', color: PAL.michiD });
    text(c, '対', 0, 104, { size: 20, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
    text(c, String(s.pts[1]), 60, 102, { size: 48, font: 'head', align: 'center', base: 'middle', color: PAL.zureD });
    c.restore();
    const l = s.winner;
    for (const i of [0, 1] as const) {
      const win = l === i;
      hero(v, i, i ? 830 : 130, 440 - (win ? Math.abs(sin(v.time * 8)) * 26 : 0), { scale: 3.6 * popIn((t - 6) / 14) + 0.01, act: win ? 'cheer' : l < 0 ? 'idle' : 'sad', mood: win ? 'happy' : l < 0 ? 'normal' : 'angry' });
    }
  } else {
    // 親分の影が、客にまぎれこむ
    const u = t - 146;
    banner(v, '最後は2人で', Math.floor(u), 178, { sub: '客にまぎれた親分だぬきに、2人ともお札を貼れ', color: PAL.gold });
    const k = clamp(u / 60, 0, 1);
    if (k < 1) {
      c.save();
      c.translate(lerp(480, 480, k), 180 - hump(k) * 40);
      c.globalAlpha = 1 - k ** 3;
      c.scale(0.45 + k * 0.1, 0.45 + k * 0.1);
      oyabun(c, v.px, 1);
      c.restore();
    }
  }
}

// ───────── 親分だぬき ─────────
function drawBoss(v: View, s: State, prev: State): void {
  const c = v.c;
  const b = s.b;
  const { g } = crowdOf(v, s, prev);
  const q = g[b.id];
  const see = tailFor(s, v.me) && !b.sw;
  const t = b.tail - v.a;
  const grow = see ? smooth(clamp((TAIL - t) / 6, 0, 1)) * smooth(clamp(t / 6, 0, 1)) : 0;
  const extra: Extra[] = grow > 0 ? [{ y: q.y - 0.3, f: () => tail(c, v.px, q.x - q.face * 8, q.y - 22, 0.62 * grow, -0.3 + sin(v.time * 22) * 0.25, -q.face) }] : [];
  const puff = b.sw ? clamp((SWAP - b.sw + v.a) / SWAP, 0, 1) : 0;
  world(v, s, g, s.stock, { extra, pose: b.sw && puff > 0.2 && puff < 0.6 ? (i) => ({ z: 0.9 + hash(i, b.sw >> 2) * 0.2 }) : undefined });
  v.parts.draw(c, 'back');
  if (!b.sw) {
    for (const i of [0, 1] as const) {
      if (b.stick[i] <= 0) continue;
      stuck(v, q, i, b.stick[1 - i] > 0 ? (i ? 9 : -9) : 0, 17);
      // はがれるまで
      c.strokeStyle = fade(PAL.ink, 0.6);
      c.lineWidth = 8;
      c.beginPath();
      c.arc(q.x, q.y - 96, 12, 0, TAU);
      c.stroke();
      c.strokeStyle = col(i);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(q.x, q.y - 96, 12, -Math.PI / 2, -Math.PI / 2 + (b.stick[i] / STICK) * TAU);
      c.stroke();
    }
  }
  sorry(v, s, g);
  const order = v.me === 0 ? [1, 0] : [0, 1];
  for (const i of order as (0 | 1)[]) reticle(v, s, prev, i, g);
  for (const i of [0, 1] as const) flying(v, s, i, g);
  v.parts.draw(c, 'front');
  // 上の段
  hudScore(v, Math.round(b.el / 6) / 10, MARKS, { unit: '秒', low: true });
  panel(c, 372, 14, 216, 50, { kind: 'dark', r: 14 });
  text(c, '親分', 388, 40, { size: 17, font: 'head', base: 'middle', color: PAL.goldL });
  for (let i = 0; i < BOSSHP; i++) tanukiFace(c, 458 + i * 47, 41, 16, i >= b.hp, false);
  hudTime(v, BLIMIT - b.el);
  // 下の段
  panel(c, 180, 484, 600, 48, { kind: 'dark', r: 14 });
  const one = b.stick[0] > 0 !== b.stick[1] > 0;
  const lone = b.stick[0] > 0 ? 1 : 0;
  let line = 'しっぽは、かわりばんこに 片方の画面にだけ出る';
  if (v.me < 0) line = '一瞬だけしっぽの出る客に、2人ともお札を貼れ';
  let hot = false;
  if (b.sw) line = b.hp === 1 ? 'かわり身! あと1回で降参だ' : `かわり身! あと${b.hp}回`;
  else if (one && (v.me < 0 || v.me === lone)) (line = v.me < 0 ? `${v.names[lone]}、同じ客に貼れ!` : 'お札のついた客に、自分も貼れ!'), (hot = true);
  else if (one) (line = '相方を呼べ! はがれる前に!'), (hot = true);
  else if (see && v.me >= 0) (line = 'いま、しっぽが出た! どこか教えろ!'), (hot = true);
  else if (b.tail > 0 && v.me >= 0) (line = '相方の画面に しっぽが出てる!'), (hot = true);
  text(c, line, v.me < 0 ? 480 : 520, 508, { size: 19, font: 'head', align: 'center', base: 'middle', color: hot ? PAL.goldL : PAL.paperL, max: 470 });
  if (v.me >= 0) flow(c, [{ key: 'A', who: v.me as 0 | 1 }, { draw: (x) => fuda(c, v.px, x + 8, 508, 15, v.me as 0 | 1), w: 26 }], 196, 508);
}
function drawFin(v: View, s: State): void {
  const c = v.c;
  const t = s.t + v.a;
  const g = s.g.map(SEEN);
  const ok = !!s.b.ok;
  const q = g[s.b.id];
  const tame = 14;
  const shown = t >= tame;
  const x = lerp(q.x, 480, smooth(clamp((t - tame) / 20, 0, 1)));
  const y = lerp(q.y, 446, smooth(clamp((t - tame) / 20, 0, 1)));
  const u = t - tame;
  const act = (): void => {
    const p = popIn(u / 16);
    const beat = ok && u > 40 ? hump(((u - 40) % 30) / 12) : 0;
    c.save();
    c.translate(x, y);
    shade(c, 0, 0, 100 * p, 0.3);
    if (ok) c.rotate(sin(u * 0.4) * 0.05 * Math.max(0, 1 - u / 60));
    else c.rotate(sin(v.time * 11) * 0.03);
    c.scale(1.12 * p * (1 + beat * 0.05), 1.12 * p * (1 - beat * 0.05));
    oyabun(c, v.px, ok ? 0 : 1);
    if (ok) for (const i of [0, 1] as const) fuda(c, v.px, i ? 30 : -30, -204, 27, i, i ? 0.22 : -0.18);
    c.restore();
  };
  world(v, s, g, s.stock, {
    hide: shown ? s.b.id : undefined,
    pose: (i) => (shown && u > 6 + (i % 5) * 2 ? { pose: ok ? 4 : 4, face: g[i].x < x ? 1 : -1, dy: -Math.abs(sin(v.time * 7 + i)) * (ok ? 9 : 2) } : null),
    extra: shown ? [{ y: 470, f: act }] : [],
  });
  v.parts.draw(c, 'back');
  if (!shown && ok) for (const i of [0, 1] as const) stuck(v, q, i, i ? 9 : -9, 17);
  for (const i of [0, 1] as const) {
    const k = popIn((u - 14) / 14);
    if (k <= 0) continue;
    const hop = ok ? Math.abs(sin(v.time * 7 + i)) * 30 : 0;
    hero(v, i, i ? 760 : 200, 478 - hop, { scale: 3.6 * k, face: (i ? -1 : 1) as 1 | -1, act: ok ? 'cheer' : 'sad', mood: ok ? 'happy' : 'dizzy' });
  }
  v.parts.draw(c, 'front');
  const k = popIn((u - 20) / 14);
  if (k > 0 && t < END) {
    panel(c, 250, 540 - 52 * k, 460, 48, { kind: 'dark', r: 14 });
    text(c, ok ? `親分、降参! ${(Math.round(s.b.el / 6) / 10).toFixed(1)}秒` : '時間切れ。親分、大笑い', 480, 540 - 28 * k, { size: 24, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, max: 430 });
  }
}

export function draw(v: View, s: State, prev: State): void {
  if (!prev?.g?.length) prev = s;
  v.c.fillStyle = PAL.nightX;
  v.c.fillRect(0, 0, VIEW_W, VIEW_H);
  if (s.ph === 'ready' || s.ph === 'play') drawPlay(v, s, prev);
  else if (s.ph === 'out') drawOut(v, s);
  else if (s.ph === 'turn') drawTurn(v, s, prev);
  else if (s.ph === 'boss') drawBoss(v, s, prev);
  else drawFin(v, s);
  drawPops(v);
}

/** 一覧の札。客にまぎれた、葉っぱつきのたぬき */
export function icon(c: C2D, r: number, t: number): void {
  const k = r / 50;
  c.save();
  c.scale(k, k);
  guest(c, 2, -27, 40, 1, 0, 0, 0.92);
  guest(c, 2, 27, 40, -1, 0, 0, 0.92);
  tanukiFace(c, 0, 8 + sin(t * 3) * 2, 25, false);
  c.save();
  c.translate(0, 38);
  c.restore();
  c.restore();
}

