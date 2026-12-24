// 自動操作でステージを最後まで(または1区画だけ)動かす
import type { Fx } from '../core/types.ts';
import { makePad } from '../core/pad.ts';
import { Bot } from './bot.ts';
import type { BotGen, SecSolve, SolveResult } from './bot.ts';
import type { PlatState } from './state.ts';
import { initPlat, jumpToSection, stepPlat } from './step.ts';

export interface RunOpts {
  seed?: number;
  /** この区画から始める */
  from?: number;
  /** この区画の終わり(次の灯籠かゴール)で止める */
  only?: boolean;
  maxFrames?: number;
  onFrame?: (s: PlatState, f: number) => void;
  fx?: Fx;
  /** 人間らしい反応の遅れ(最大フレーム数) */
  jit?: number;
}

export function runSolve(id: string, solve: SecSolve[], o: RunOpts = {}): SolveResult {
  const s = initPlat(id, o.seed ?? 1);
  const from = o.from ?? 0;
  if (from > 0) jumpToSection(s, from);
  let sec = -1;
  let g: [BotGen | null, BotGen | null] = [null, null];
  const prev: [number, number] = [0, 0];
  const log: [number, number][] = [];
  const secFrames: number[] = [];
  let start = 0;
  const max = o.maxFrames ?? 60 * 60 * 8;
  const fail = (why: string): SolveResult => ({ ok: false, frames: s.f, why, secFrames, s, log });
  for (let f = 0; f < max; f++) {
    if (s.sec !== sec || sec < 0) {
      if (sec >= 0) {
        secFrames[sec] = f - start;
        if (o.only) return { ok: true, frames: s.f, why: '', secFrames, s, log };
      }
      sec = s.sec;
      start = f;
      const sv = solve[sec];
      if (!sv) return fail(`区画${sec + 1} の自動操作がない`);
      const wrap = (fn: SecSolve['m'], i: 0 | 1): BotGen => fn(new Bot(s, i, sec, o.jit ?? 0, o.seed ?? 1));
      g = [wrap(sv.m, 0), wrap(sv.z, 1)];
    }
    const w: [number, number] = [0, 0];
    for (let i = 0; i < 2; i++) {
      const gen = g[i];
      if (!gen) continue;
      try {
        const r = gen.next();
        if (r.done) g[i] = null;
        else w[i] = r.value;
      } catch (e: any) {
        return fail(`${i ? 'ヅレ' : 'ミチ'} (区画${sec + 1}): ${e?.message ?? e}`);
      }
    }
    log.push(w);
    stepPlat(s, [makePad(w[0], prev[0]), makePad(w[1], prev[1])], o.fx ?? (() => {}));
    prev[0] = w[0];
    prev[1] = w[1];
    o.onFrame?.(s, f);
    if (s.dead) return fail(`${['ミチ', 'ヅレ', '2人'][s.dead.who]}がやられた (${s.dead.why}) 区画${sec + 1} の ${f - start} フレーム目`);
    if (s.over) {
      secFrames[sec] = f - start;
      return { ok: true, frames: s.f, why: '', secFrames, s, log };
    }
    if (!g[0] && !g[1] && !s.clearT) {
      // 2人とも動きを終えた。少し待っても進まなければ失敗
      const r = settle(s, log, o);
      if (r) return fail(`区画${sec + 1}: ${r}`);
      if (s.over) {
        secFrames[sec] = f - start;
        return { ok: true, frames: s.f, why: '', secFrames, s, log };
      }
    }
  }
  return fail(`${max} フレームたっても終わらない`);
}

/** 自動操作が終わった後、少し待って先へ進むか見る。進まなければ理由を返す */
function settle(s: PlatState, log: [number, number][], o: RunOpts): string {
  const z = makePad(0, 0);
  const s0 = s.sec;
  for (let n = 0; n < 90; n++) {
    stepPlat(s, [z, z], o.fx ?? (() => {}));
    log.push([0, 0]);
    o.onFrame?.(s, s.f);
    if (s.sec !== s0 || s.over) return '';
    if (s.dead) return `動き終わった後に${['ミチ', 'ヅレ', '2人'][s.dead.who]}がやられた (${s.dead.why})`;
  }
  return '自動操作が終わったのに、次の灯籠(またはゴール)に2人がそろっていない';
}
