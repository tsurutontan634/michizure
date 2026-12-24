// 抜け道の検査。1人だけで(相方は棒立ちのまま)先へ進めてしまわないかを、動きの総当たりで探す。
//   node tools/solo.ts 1-2                全区画を、ミチ1人・ヅレ1人それぞれで試す
//   node tools/solo.ts 1-2 --sec 3        区画3だけ(1から数える)
//   node tools/solo.ts 1-2 --sec 3 --both 2人とも動かして、そもそも通れるかを探す(自動操作を書く前の下調べ)
//   --nodes 600   調べる場面の数(多いほど時間がかかる)   --view  見つけた道すじの最後の盤面を出す
// 見つからない = 抜け道なし、と言い切れるものではないが、簡単な抜け道はほぼ見つかる。
import './only.mjs';
import type { PlatState } from '../src/plat/state.ts';

await import('../src/levels/all.ts');
const { makePad, word } = await import('../src/core/pad.ts');
const { clone } = await import('../src/core/state.ts');
const { asciiView } = await import('../src/plat/ascii.ts');
const { getLevel } = await import('../src/plat/level.ts');
const { initPlat, jumpToSection, stepPlat } = await import('../src/plat/step.ts');

const arg = process.argv.slice(2);
const has = (n: string) => arg.includes(n);
const val = (n: string, d: number) => (has(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
const id = arg.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? '';
if (!id) {
  console.log('使い方: node tools/solo.ts <ステージ> [--sec n] [--both] [--nodes n] [--view]');
  process.exit(1);
}

const NOFX = () => {};
const R = word('R');
const L = word('L');
const A = word('A');
const dirW = (d: number) => (d > 0 ? R : d < 0 ? L : 0);
type Mem = Record<string, any>;
/** 1人分のひとつの動き。null を返したら終わり */
type Move = { n: string; f: (s: PlatState, i: 0 | 1, t: number, m: Mem) => number | null };

function moves(): Move[] {
  const out: Move[] = [];
  for (const d of [-1, 1]) for (const n of [4, 10, 24, 60]) out.push({ n: `歩く${d > 0 ? '右' : '左'}${n}`, f: (_s, _i, t) => (t < n ? dirW(d) : null) });
  for (const d of [-1, 0, 1])
    for (const n of d ? [8, 16, 26, 60] : [0])
      for (const hold of [3, 60])
        out.push({ n: `跳ぶ${d > 0 ? '右' : d < 0 ? '左' : '真上'}${n}${hold < 10 ? '小' : ''}`, f: (s, i, t) => (t > 3 && s.h[i].on ? null : (t < n ? dirW(d) : 0) | (t < hold ? A : 0)) });
  // 端まで走って、落ちる直前に跳ぶ / そのまま落ちる
  for (const jump of [true, false])
    for (const d of [-1, 1])
      for (const n of [14, 26, 70])
        out.push({
          n: `${jump ? '端で跳ぶ' : '落ちる'}${d > 0 ? '右' : '左'}${n}`,
          f: (s, i, t, m) => {
            const h = s.h[i];
            if (m.go === undefined) {
              if (t > 110 || (t > 3 && Math.abs(h.vx) < 0.01)) return null;
              if (!h.on) m.go = t;
              return dirW(d) | (jump && !h.on ? A : 0);
            }
            const e = t - m.go;
            if (e > 3 && h.on) return null;
            return (e < n ? dirW(d) : 0) | (jump ? A : 0);
          },
        });
  // 縁の力と、つかむ
  out.push({ n: 'C', f: (_s, _i, t) => (t < 3 ? word('C') : t < 34 ? 0 : null) });
  out.push({ n: 'B', f: (_s, _i, t) => (t < 3 ? word('B') : t < 12 ? 0 : null) });
  for (const d of [-1, 1]) out.push({ n: `B+${d > 0 ? '右' : '左'}長押し`, f: (_s, _i, t) => (t < 40 ? word('B') | dirW(d) : null) });
  out.push({ n: '下+A', f: (s, i, t) => (t < 2 ? word('D') : t < 4 ? word('D') | A : t > 6 && s.h[i].on ? null : 0) });
  for (const d of [-1, 1]) out.push({ n: `C跳び${d > 0 ? '右' : '左'}`, f: (s, i, t) => (t > 4 && s.h[i].on ? null : dirW(d) | A | (t > 14 && t < 17 ? word('C') : 0)) });
  out.push({ n: '待つ', f: (_s, _i, t) => (t < 45 ? 0 : null) });
  return out;
}

interface Node { s: PlatState; p: string[]; v: number }
interface Found { ok: boolean; nodes: number; path: string[]; best: PlatState; reach: number }

function search(si: number, who: 0 | 1 | 2, maxNodes: number): Found {
  const lv = getLevel(id);
  const sec = lv.secs[si];
  const last = si === lv.secs.length - 1;
  const next = last ? null : lv.secs[si + 1];
  const vertical = lv.def.dir === 'v';
  const goalEnt = lv.ents.find((e) => e.t === 'goal');
  const target = next ? { x: next.spawn[0].x, y: next.spawn[0].y } : goalEnt ? { x: goalEnt.x + 16, y: goalEnt.y + 32 } : { x: sec.x + sec.w, y: sec.y };
  const ids: (0 | 1)[] = who === 2 ? [0, 1] : [who];
  const dist = (s: PlatState, i: 0 | 1) => {
    const h = s.h[i];
    return Math.abs(h.x + h.w / 2 - target.x) + Math.abs(h.y + h.h - target.y) * (vertical ? 1.4 : 1);
  };
  const score = (s: PlatState): number => {
    let v = 0;
    for (const i of ids) v += (s.h[i].on ? 4 : 0) - dist(s, i);
    return v;
  };
  const done = (s: PlatState): boolean => {
    if (s.sec > si) return true;
    if (who === 2) return !!s.over;
    // 1人のときは、本人が次の灯籠(またはゴール)に触れたら「抜けた」とみなす
    for (const e of s.e) {
      if (e.t === 'lantern' && e.si === si + 1 && e.lit & (1 << who)) return true;
      if (last && e.t === 'goal' && e.in & (1 << who)) return true;
    }
    return false;
  };
  const M = moves();
  const settle = (s: PlatState): boolean => ids.every((i) => (s.h[i].on || s.h[i].grab || s.h[i].gone) && Math.abs(s.h[i].vx) < 0.05);
  const run = (s0: PlatState, mv: Move, i: 0 | 1, other: Move | null): PlatState | null => {
    const s = clone(s0);
    const m: [Mem, Mem] = [{}, {}];
    let end = false;
    let p: [number, number] = [0, 0];
    for (let t = 0; t < 260; t++) {
      const w: [number, number] = [0, 0];
      if (!end) {
        const a = mv.f(s, i, t, m[0]);
        const b = other ? other.f(s, (1 - i) as 0 | 1, t, m[1]) : null;
        if (a === null && b === null) end = true;
        w[i] = a ?? 0;
        w[1 - i] = b ?? 0;
      }
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], NOFX);
      p = w;
      if (s.dead) return null;
      if (done(s)) return s;
      if (end && settle(s)) return s;
    }
    return end ? s : null;
  };
  const key = (s: PlatState) =>
    [0, 1].map((i) => `${Math.round(s.h[i].x / 9)},${Math.round((s.h[i].y + s.h[i].h) / 9)},${s.h[i].on},${s.h[i].hold},${s.h[i].size},${s.h[i].pol},${s.h[i].g}`).join('|') +
    `|${s.flip}|${s.e.map((e) => (e.t === 'gu' || e.t === 'lantern' ? '' : `${Math.round(e.x / 12)}:${Math.round(e.y / 12)}:${e.st ?? ''}${e.solid}`)).join(';')}`;
  const s0 = initPlat(id, 1);
  if (si > 0) jumpToSection(s0, si);
  for (let k = 0; k < 20; k++) stepPlat(s0, [makePad(0, 0), makePad(0, 0)], NOFX);
  const open: Node[] = [{ s: s0, p: [], v: score(s0) }];
  const seen = new Set([key(s0)]);
  let best = open[0];
  let nodes = 0;
  while (open.length && nodes < maxNodes) {
    let bi = 0;
    for (let j = 1; j < open.length; j++) if (open[j].v > open[bi].v) bi = j;
    const cur = open.splice(bi, 1)[0];
    nodes++;
    const tries: [Move, 0 | 1, Move | null][] = [];
    for (const i of ids) for (const mv of M) tries.push([mv, i, null]);
    if (who === 2) for (const mv of M) if (mv.n.includes('跳ぶ')) tries.push([mv, 0, mv]);
    for (const [mv, i, other] of tries) {
      const s = run(cur.s, mv, i, other);
      if (!s) continue;
      const name = (who === 2 ? (other ? '2人' : i ? 'ヅ' : 'ミ') : '') + mv.n;
      if (done(s)) return { ok: true, nodes, path: [...cur.p, name], best: s, reach: 0 };
      const k = key(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const nd = { s, p: [...cur.p, name], v: score(s) - cur.p.length * 3 };
      if (nd.v > best.v) best = nd;
      open.push(nd);
    }
  }
  return { ok: false, nodes, path: best.p, best: best.s, reach: Math.min(...ids.map((i) => dist(best.s, i))) / 32 };
}

const lv = getLevel(id);
const only = val('--sec', 0);
const nodes = val('--nodes', has('--both') ? 900 : 260);
let bad = 0;
lv.secs.forEach((q) => {
  if (only && q.i !== only - 1) return;
  for (const who of has('--both') ? ([2] as const) : ([0, 1] as const)) {
    const t0 = Date.now();
    const r = search(q.i, who, nodes);
    const label = who === 2 ? '2人' : who ? 'ヅレ1人' : 'ミチ1人';
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    if (who === 2) console.log(`区画${q.i + 1} ${label}: ${r.ok ? '○ 通れる' : `△ 見つからない(最も近くて残り${r.reach.toFixed(1)}タイル)`} (${r.nodes}場面 ${sec}秒)\n    ${r.path.join(' → ')}`);
    else if (r.ok) {
      bad++;
      console.log(`区画${q.i + 1} ${label}: ✗ 抜けられてしまう (${sec}秒)\n    ${r.path.join(' → ')}`);
    } else console.log(`区画${q.i + 1} ${label}: ○ 抜けられない(最も近くて残り${r.reach.toFixed(1)}タイル) (${r.nodes}場面 ${sec}秒)`);
    if (has('--view')) console.log(asciiView(r.best, { w: 60, h: 20 }));
  }
});
process.exit(bad ? 1 : 0);
