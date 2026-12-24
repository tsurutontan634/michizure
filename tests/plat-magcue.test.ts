// 5章の頭上の合図: 途中までは自動操作で進め、そこから先は「合図のとおりにしか押さない2人」に替える。
// 人の反応と通信の遅れを足しても、合図に従えば必ず先へ進めること(従うと振り出しへ戻る合図を出さないこと)
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/levels/all.ts';
import { makePad } from '../src/core/pad.ts';
import { BTN } from '../src/core/types.ts';
import { SOLVES } from '../src/levels/solve/all.ts';
import { getLevel } from '../src/plat/level.ts';
import { magCues } from '../src/plat/look/mag.ts';
import type { MagState } from '../src/plat/rules/mag.ts';
import { runSolve } from '../src/plat/run.ts';
import { initPlat, jumpToSection, stepPlat } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';

type Extra = (s: PlatState, i: 0 | 1, col: number, row: number) => number;
/** from フレーム目からは合図だけで動く。extra は、合図の出ない「歩く向き」など、部屋の一言で分かること */
function follow(id: string, sec: number, from: number, react: number, extra: Extra, max = 1500): string {
  const lv = getLevel(id);
  const log = runSolve(id, SOLVES[id], { from: sec, only: true }).log;
  const s = initPlat(id, 1);
  jumpToSection(s, sec);
  const q = lv.secs[sec];
  let p = [0, 0];
  const since: Record<string, number> = {};
  const hold = [0, 0];
  const said: string[] = [];
  for (let f = 0; f < from + max; f++) {
    let w = f < from ? [...log[f]] : [0, 0];
    if (f >= from) {
      const cues = magCues({ s, lv, at: s.h.map((h) => ({ x: h.x, y: h.y })) as any }, s.x.mag as MagState);
      const now = new Set(cues.map((c) => `${c.i}${c.n}`));
      for (const k of Object.keys(since)) if (!now.has(k)) delete since[k];
      for (const k of now) {
        since[k] = (since[k] ?? 0) + 1;
        const i = Number(k[0]);
        const n = k.slice(1);
        if (since[k] < react) continue;
        if (n === 'B') hold[i] = 40;
        else if (n === '→') w[i] |= BTN.RIGHT;
        else if (n === '←') w[i] |= BTN.LEFT;
        else if ((since[k] - react) % 45 === 0) {
          // 押すのは1回ずつ。出続けていたら、もう一度押す
          w[i] |= n === 'C' ? BTN.C : n === 'A' ? BTN.A : BTN.UP;
          if (n === 'C') hold[i] = 0;
          said.push(`${f - from}:${i ? 'ヅレ' : 'ミチ'}${n}`);
        }
      }
      for (const i of [0, 1] as const) {
        if (hold[i] > 0) hold[i]--, w[i] |= BTN.B;
        w[i] |= extra(s, i, (s.h[i].x + 13 - q.x) / 32, (s.h[i].y + 34 - q.y) / 32);
      }
    }
    stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
    p = w;
    if (s.dead) return `やられた(${s.dead.why}) ${said.join(' ')}`;
    if (s.sec > sec || s.clearT > 0) return '';
  }
  return `進めない ${said.join(' ')}`;
}
const REACT = [15, 24, 32];
/** 合図の出ない所。段の上(床の行 floor)へ飛んだら右へ、着いたら x まで寄る。2人そろったら出口へ */
const ledge = (floor: number, x: number): Extra => (s, i, col, row) => {
  const up = (h: { y: number; on: number }): boolean => !!h.on && (h.y + 34 - getLevel(s.id).secs[s.sec].y) / 32 < floor + 0.2;
  if (up(s.h[0]) && up(s.h[1])) return BTN.RIGHT;
  const st = (s.x.mag as MagState).st[i];
  return !st && ((!s.h[i].on && row < floor + 1) || (up(s.h[i]) && col < x)) ? BTN.RIGHT : 0;
};

test('5-2① 朱い谷: 撃ち上がった後は、上の人が B、谷の人が C。合図のとおりにすれば渡り終える', () => {
  for (const r of REACT) assert.equal(follow('5-2', 0, 246, r, ledge(9, 18.6)), '', `反応${r}`);
});
test('5-2⑤ 交互ロケット: 1枚目の板に着いてからは、合図だけで登りきれる', () => {
  for (const r of REACT) assert.equal(follow('5-2', 4, 100, r, ledge(10, 6.6), 2600), '', `反応${r}`);
});
test('5-4⑤ 二段ロケット: 上の人が先に出口へ着いた後、合図だけで相方を引き上げられる', () => {
  const log = runSolve('5-4', SOLVES['5-4'], { from: 4, only: true }).log;
  const at = log.findIndex((w, f) => f > 60 && w[1] & BTN.C && !(log[f - 1][1] & BTN.C));
  for (const r of REACT) assert.equal(follow('5-4', 4, at + 2, r, ledge(19, 11.2)), '', `反応${r}`);
});
test('5-4⑤ 二段ロケット: 先に朱い床へ歩いてしまっても、合図(← ↑ C)だけで肩車に戻り、出口の人が飛び出せる', () => {
  const lv = getLevel('5-4');
  for (const r of REACT) {
    const s = initPlat('5-4', 1);
    jumpToSection(s, 4);
    const q = lv.secs[4];
    let p = [0, 0];
    const since: Record<string, number> = {};
    let ok = '';
    for (let f = 0; f < 900 && !ok; f++) {
      const w = [0, 0];
      const m = s.x.mag as MagState;
      if (f < 45) w[0] = w[1] = BTN.RIGHT;
      else {
        const now = new Set(magCues({ s, lv, at: s.h.map((h) => ({ x: h.x, y: h.y })) as any }, m).map((c) => `${c.i}${c.n}`));
        for (const k of Object.keys(since)) if (!now.has(k)) delete since[k];
        for (const k of now) {
          since[k] = (since[k] ?? 0) + 1;
          if (since[k] < r) continue;
          const i = Number(k[0]);
          if (k[1] === '←') w[i] |= BTN.LEFT;
          else if (k[1] === '↑' && (since[k] - r) % 45 === 0) w[i] |= BTN.UP;
        }
        // 肩に乗れたら、右へ歩いて弾む
        if (m.bond?.v && s.h[m.bond.up].pol < 0) ok = 'のれた';
      }
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
      assert.ok(!s.dead, `反応${r}: やられた`);
    }
    assert.equal(ok, 'のれた', `反応${r} ミチ${((s.h[0].x - q.x) / 32).toFixed(1)}`);
  }
});
