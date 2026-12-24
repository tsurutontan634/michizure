// ミニゲームを自動操作で確かめる。
//   node tools/mini.ts                 一覧
//   node tools/mini.ts mochi           組み合わせごとに20回ずつ遊び、点・メダル・勝者・長さの分布を出す(--n 20)
//   node tools/mini.ts mochi --lag 14  反応の遅れ(フレーム)。標準は12
//   node tools/mini.ts mochi --fuzz    でたらめな操作で、落ちない・値が壊れない・必ず終わる・巻き戻してもズレないかを確かめる
//   node tools/mini.ts --all           全部のミニゲームで、両方とも行う
import { makePad } from '../src/core/pad.ts';
import { clone, hashState } from '../src/core/state.ts';
import { MINIS, miniOf } from '../src/mini/index.ts';
import { BOTS } from '../src/mini/bots/all.ts';
import type { MiniBot } from '../src/mini/bots/types.ts';
import type { ModeResult } from '../src/core/types.ts';

const arg = process.argv.slice(2);
const has = (n: string) => arg.includes(n);
const val = (n: string, d: number) => (has(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
const id = arg.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? '';
/** これより長く終わらなければ失敗とみなす */
const MAX = 60 * 60 * 6;
const NOFX = () => {};

function lcg(seed: number): () => number {
  let r = (seed * 7919 + 17) >>> 0;
  return () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296);
}
function badValue(v: unknown, path = ''): string {
  if (v === undefined) return `${path} が undefined`;
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${path} が ${v}`;
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? `${path} が関数` : '';
  for (const k in v as any) {
    const r = badValue((v as any)[k], `${path}.${k}`);
    if (r) return r;
  }
  return '';
}
function play(mid: string, bots: [MiniBot, MiniBot], seed: number, lag: number): { res: ModeResult | null; f: number } {
  const m = miniOf(mid)!.mode;
  const s = m.init({ first: (seed & 1) as 0 | 1 }, seed);
  const seen: any[] = [];
  const mem = [{}, {}];
  const rnd = [lcg(seed * 2 + 1), lcg(seed * 2 + 2)];
  let p = [0, 0];
  for (let f = 0; f < MAX; f++) {
    const r = m.result(s);
    if (r) return { res: r, f };
    seen.push(clone(s));
    if (seen.length > lag + 1) seen.shift();
    const w = [0, 1].map((i) => bots[i](seen[0], i as 0 | 1, f, mem[i], rnd[i]));
    m.step(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], NOFX);
    p = w;
  }
  return { res: null, f: MAX };
}

function stats(mid: string): number {
  const d = miniOf(mid)!;
  const bots = BOTS[mid];
  if (!bots || !Object.keys(bots).length) {
    console.log(`✗ ${mid}: 自動操作がない`);
    return 1;
  }
  const n = val('--n', 20);
  let bad = 0;
  console.log(`== ${mid} ${d.name}(${d.kind === 'coop' ? '協力' : '対決'})`);
  for (const [name, pair] of Object.entries(bots)) {
    const rs = Array.from({ length: n }, (_, k) => play(mid, pair, k + 1, val('--lag', 12)));
    if (rs.some((r) => !r.res)) {
      bad++;
      console.log(`  ${name}: ✗ 終わらない`);
      continue;
    }
    const sc = rs.map((r) => r.res!.score).sort((a, b) => a - b);
    const med = [0, 1, 2, 3].map((q) => rs.filter((r) => r.res!.medal === q).length);
    const sec = rs.map((r) => r.f / 60);
    const win = [0, 1, -1].map((q) => rs.filter((r) => r.res!.winner === q).length);
    console.log(
      `  ${name}: 記録 ${sc[0]}〜${sc[n >> 1]}〜${sc[n - 1]}${d.unit}  金${med[3]} 銀${med[2]} 銅${med[1]} なし${med[0]}  成功 ${rs.filter((r) => r.res!.ok).length}/${n}  長さ ${Math.min(...sec).toFixed(0)}〜${Math.max(...sec).toFixed(0)}秒${d.kind === 'vs' ? `  勝ち ミチ${win[0]} ヅレ${win[1]} 引き分け${win[2]}` : ''}`,
    );
  }
  return bad;
}

function fuzz(mid: string): number {
  const m = miniOf(mid)!.mode;
  for (let seed = 1; seed <= 6; seed++) {
    const r = lcg(seed);
    let a = m.init({ first: (seed & 1) as 0 | 1 }, seed);
    let b = m.init({ first: (seed & 1) as 0 | 1 }, seed);
    let p = [0, 0];
    let w = [0, 0];
    let f = 0;
    try {
      for (; f < MAX && !m.result(a); f++) {
        for (let i = 0; i < 2; i++) if (r() < 0.12) w[i] = r() < 0.25 ? 0 : Math.floor(r() * 128);
        w = [w[0], w[1]];
        // 外れた予測で先へ進めては捨てる(ロールバック通信と同じこと)
        if (r() < 0.1) {
          const c = clone(b);
          let q = p;
          const wrong = Math.floor(r() * 128);
          for (let k = 0; k < 8 && !m.result(c); k++) {
            const z = r() < 0.5 ? [w[0], wrong] : [wrong, w[1]];
            m.step(c, [makePad(z[0], q[0]), makePad(z[1], q[1])], NOFX);
            q = z;
          }
        }
        if (f % 500 === 499) b = JSON.parse(JSON.stringify(b));
        m.step(a, [makePad(w[0], p[0]), makePad(w[1], p[1])], NOFX);
        m.step(b, [makePad(w[0], p[0]), makePad(w[1], p[1])], NOFX);
        p = w;
        if (f % 30 === 0) {
          const v = badValue(a);
          if (v) throw new Error(v);
          if (hashState(a) !== hashState(b)) throw new Error('巻き戻すとズレる(盤面の外に状態を持っていないか、$ の中身を書き換えていないか)');
        }
      }
    } catch (e: any) {
      console.log(`✗ ${mid} でたらめ操作 種${seed} ${f}フレーム目: ${e?.stack?.split('\n').slice(0, 3).join(' ') ?? e}`);
      return 1;
    }
    if (f >= MAX) {
      console.log(`✗ ${mid}: でたらめな操作だと終わらない(種${seed})`);
      return 1;
    }
  }
  console.log(`  でたらめな操作でも壊れず、必ず終わる`);
  return 0;
}

let bad = 0;
if (has('--all')) for (const d of MINIS) bad += stats(d.id) + fuzz(d.id);
else if (!id) console.log(MINIS.map((d) => `${d.id} ${d.name}`).join('\n') || 'まだ1つもない');
else if (!miniOf(id)) {
  console.log(`${id} というミニゲームはない`);
  bad = 1;
} else bad = has('--fuzz') ? fuzz(id) : stats(id);
process.exit(bad ? 1 : 0);
