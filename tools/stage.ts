// 自動操作でステージを確かめる。
//   node tools/stage.ts 1-2                 最後まで通す
//   node tools/stage.ts 1-2 --sec 3         区画3だけ(1から数える)
//   node tools/stage.ts 1-2 --sec 3 --view 20   20フレームごとに盤面を文字で出す
//   node tools/stage.ts 1-2 --map           地図全体と区画を表示
//   node tools/stage.ts 1-2 --human 10      反応の遅れ(最大10フレーム)を混ぜて20回試し、成功率を出す
//   node tools/stage.ts 1-2 --roll          通信の巻き戻しをまねて、計算がズレないかを確かめる
//   node tools/stage.ts 1-2 --fuzz          でたらめな操作を全区画で流し続け、落ちない・値が壊れない・ズレないかを確かめる(--frames 4000)
//   node tools/stage.ts --all [--ch 2]      全部。区画ごとの秒数も出す。巻き戻しの確認も行う
import './only.mjs';

await import('../src/levels/all.ts');
const { SOLVES } = await import('../src/levels/solve/all.ts');
const { makePad } = await import('../src/core/pad.ts');
const { clone, hashState } = await import('../src/core/state.ts');
const { asciiView } = await import('../src/plat/ascii.ts');
const { allStages, getLevel } = await import('../src/plat/level.ts');
const { runSolve } = await import('../src/plat/run.ts');
const { initPlat, jumpToSection, stepPlat } = await import('../src/plat/step.ts');

const arg = process.argv.slice(2);
const has = (n: string) => arg.includes(n);
const val = (n: string, d: number) => (has(n) ? Number(arg[arg.indexOf(n) + 1]) : d);
const id = arg.find((a) => !a.startsWith('--') && !/^\d+$/.test(a)) ?? '';

/** 盤面に、送れない値(undefined NaN 関数など)が混ざっていないか */
export function badValue(v: unknown, path = ''): string {
  if (v === undefined) return `${path} が undefined`;
  if (typeof v === 'number') return Number.isFinite(v) ? '' : `${path} が ${v}`;
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return `${path} が ${typeof v}`;
  if (v === null || typeof v !== 'object') return '';
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      const r = badValue(v[i], `${path}[${i}]`);
      if (r) return r;
    }
    return '';
  }
  const p = Object.getPrototypeOf(v);
  if (p !== Object.prototype && p !== null) return `${path} がただのオブジェクトではない`;
  for (const k in v as any) {
    const r = badValue((v as any)[k], `${path}.${k}`);
    if (r) return r;
  }
  return '';
}

/**
 * 記録した入力をもう一度流しながら、ときどき「外れた予測」で先へ進めては捨てる(ロールバック通信と同じこと)。
 * 盤面の外に状態を持っていたり、$ の中身を書き換えていたりすると、ここでズレる。
 */
export function rollCheck(stage: string, log: [number, number][], sec = 0): string {
  const a = initPlat(stage, 1);
  let b = initPlat(stage, 1);
  if (sec > 0) {
    jumpToSection(a, sec);
    jumpToSection(b, sec);
  }
  const no = () => {};
  let p: [number, number] = [0, 0];
  let r = 12345;
  const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let f = 0; f < log.length; f++) {
    const w = log[f];
    if (rnd() < 0.12) {
      const c = clone(b);
      let q: [number, number] = [p[0], p[1]];
      const wrong = Math.floor(rnd() * 128);
      for (let k = 0; k < 3 + rnd() * 9; k++) {
        const z: [number, number] = rnd() < 0.5 ? [w[0], wrong] : [wrong, w[1]];
        stepPlat(c, [makePad(z[0], q[0]), makePad(z[1], q[1])], no);
        q = z;
      }
    }
    if (f % 400 === 399) {
      const cp = b.$cp;
      b = JSON.parse(JSON.stringify(b)); // 相手から盤面を丸ごと受け取ったとき
      b.$cp = JSON.parse(JSON.stringify(cp));
    }
    stepPlat(a, [makePad(w[0], p[0]), makePad(w[1], p[1])], no);
    stepPlat(b, [makePad(w[0], p[0]), makePad(w[1], p[1])], no);
    p = w;
    if (f % 20 === 0 && hashState(a) !== hashState(b)) return `巻き戻すと ${f} フレーム目までにズレる(盤面の外に状態を持っていないか、$ の中身を書き換えていないか)`;
  }
  return hashState(a) === hashState(b) ? '' : '巻き戻すと最後にズレる';
}

/** でたらめだが、人がやりそうな入力の列。少しの間同じ操作を続けては変える */
function randomLog(n: number, seed: number): [number, number][] {
  let r = seed * 7919 + 17;
  const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296);
  const one = (): number[] => {
    const out: number[] = [];
    while (out.length < n) {
      const dir = [1, 2, 2, 2, 0, 4, 8, 6][Math.floor(rnd() * 8)];
      const b = [0, 0, 16, 16, 16, 32, 32, 64, 48][Math.floor(rnd() * 9)];
      const len = 2 + Math.floor(rnd() * 34);
      const at = Math.floor(rnd() * len);
      const hold = rnd() < 0.3 ? len : 4 + Math.floor(rnd() * 12);
      for (let k = 0; k < len; k++) out.push(dir | (k >= at && k < at + hold ? b : 0));
    }
    return out.slice(0, n);
  };
  const a = one();
  const z = one();
  return a.map((v, i) => [v, z[i]] as [number, number]);
}
function fuzz(stage: string, frames: number): string {
  const lv = getLevel(stage);
  for (const q of lv.secs)
    for (let seed = 1; seed <= 3; seed++) {
      const log = randomLog(frames, seed + q.i * 10);
      const s = initPlat(stage, seed);
      if (q.i) jumpToSection(s, q.i);
      let p: [number, number] = [0, 0];
      let deaths = 0;
      const at = `区画${q.i + 1} 種${seed}`;
      try {
        for (let f = 0; f < log.length && !s.over; f++) {
          stepPlat(s, [makePad(log[f][0], p[0]), makePad(log[f][1], p[1])], () => {});
          p = log[f];
          if (f % 50 === 0) {
            const b = badValue(s);
            if (b) return `${at} ${f}フレーム目: ${b}`;
          }
          deaths = s.deaths;
        }
      } catch (e: any) {
        return `${at}: 落ちた ${e?.stack?.split('\n').slice(0, 3).join(' ') ?? e}`;
      }
      if (seed === 1) {
        const r = rollCheck(stage, log.slice(0, 1500), q.i);
        if (r) return `${at}: ${r}`;
      }
      if (seed === 3) console.log(`区画${q.i + 1}: 異常なし(${frames}フレーム×3。最後の回でやられた回数 ${deaths}、着いた区画 ${s.sec + 1})`);
    }
  return '';
}

if (has('--fuzz') && id) {
  const r = fuzz(id, val('--frames', 4000));
  console.log(r ? `✗ ${r}` : '○ でたらめな操作でも壊れない');
  process.exit(r ? 1 : 0);
} else if (has('--all')) {
  let bad = 0;
  const ch = val('--ch', -1);
  for (const d of allStages()) {
    if (d.hub || d.ch < 0 || (ch >= 0 && d.ch !== ch)) continue;
    const sv = SOLVES[d.id];
    if (!sv) {
      console.log(`✗ ${d.id} ${d.name}: 自動操作がない`);
      bad++;
      continue;
    }
    let why = '';
    const r = runSolve(d.id, sv, {
      onFrame: (s, f) => {
        if (f % 97 === 0 && !why) why = badValue(s);
      },
    });
    if (r.ok && !why) why = rollCheck(d.id, r.log);
    const ok = r.ok && !why;
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${d.id} ${d.name}  ${(r.frames / 60).toFixed(1)}秒 [${r.secFrames.map((f) => (f / 60).toFixed(0)).join(' ')}] ${why || r.why}`);
  }
  console.log(bad ? `${bad} 件の失敗` : '全部クリアできた');
  process.exit(bad ? 1 : 0);
} else if (!id) {
  console.log(allStages().map((d) => `${d.id} ${d.name} 区画${d.sections.length}`).join('\n'));
} else if (has('--map')) {
  const lv = getLevel(id);
  const s = initPlat(id, 1);
  console.log(asciiView(s, { full: true }));
  lv.secs.forEach((q) => console.log(`区画${q.i + 1}: 左上(${q.x / 32},${q.y / 32}) 大きさ ${q.w / 32}x${q.h / 32} 縁 ${JSON.stringify(q.rules)} ${q.hint}`));
} else {
  const sv = SOLVES[id];
  if (!sv) {
    console.log(`${id} の自動操作がない`);
    process.exit(1);
  }
  const sec = val('--sec', 0);
  const view = val('--view', 0);
  const human = val('--human', 0);
  if (human) {
    const lv = getLevel(id);
    const n = val('--tries', 20);
    lv.secs.forEach((q) => {
      if (sec && q.i !== sec - 1) return;
      let ok = 0;
      const whys: Record<string, number> = {};
      for (let k = 1; k <= n; k++) {
        const r = runSolve(id, sv, { from: q.i, only: true, jit: human, seed: k });
        if (r.ok) ok++;
        else {
          const w = r.why.replace(/ の \d+ フレーム目/, '').replace(/[\d.]+/g, '#');
          whys[w] = (whys[w] ?? 0) + 1;
        }
      }
      console.log(`区画${q.i + 1}: ${ok}/${n} 成功  ${Object.entries(whys).map(([w, c]) => `${c}回 ${w}`).join(' / ')}`);
    });
    process.exit(0);
  }
  const r = runSolve(id, sv, {
    from: sec ? sec - 1 : 0,
    only: !!sec,
    onFrame: (s, f) => {
      if (view && f % view === 0) console.log(asciiView(s, { w: val('--w', 48), h: val('--h', 16) }) + '\n');
    },
  });
  if (!r.ok) console.log(asciiView(r.s, { w: val('--w', 60), h: val('--h', 20) }));
  console.log(`${r.ok ? '✓ クリア' : '✗ 失敗: ' + r.why}  ${(r.frames / 60).toFixed(1)}秒 [${r.secFrames.map((f) => (f / 60).toFixed(1)).join(' ')}] 具 ${r.s.gu.toString(2)}`);
  const bv = badValue(r.s) || (has('--roll') && !sec ? rollCheck(id, r.log) : '');
  if (bv) console.log('✗ ' + bv);
  process.exit(r.ok && !bv ? 0 : 1);
}
