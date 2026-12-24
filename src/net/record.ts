// 入力の記録と再生。2台の計算がズレたときの調査と、ズレない盤面を作れているかの試験に使う。
import type { Fx, Sim } from '../core/types.ts';
import { clone, hashState } from '../core/state.ts';

/** 開始の盤面と、確定した入力の列。JSON にして保存できる */
export interface Recording<W> {
  /** 開始の盤面番号 */
  frame: number;
  world: W;
  /** in0[i] は盤面 frame + i を1つ進めたときの、ミチの入力 */
  in0: number[];
  in1: number[];
}

/** 区切りの長さ(1分)。長く遊んでも記録が太り続けないよう、直近の2区切りだけ残す */
const SPAN = 3600;

export class Recorder<W> {
  private old: Recording<W> | null = null;
  private cur: Recording<W> | null = null;

  /** 世代が変わった。前の記録とは続いていないので捨てる */
  start(frame: number, world: W): void {
    this.old = null;
    this.cur = { frame, world: clone(world), in0: [], in1: [] };
  }
  /** 記録済みの入力の、次の番号 */
  get next(): number {
    return this.cur ? this.cur.frame + this.cur.in0.length : 0;
  }
  push(w0: number, w1: number): void {
    this.cur?.in0.push(w0);
    this.cur?.in1.push(w1);
  }
  /** ちょうど next 番の確定した盤面を渡すと、区切りの長さを超えていれば区切る */
  mark(frame: number, world: W): void {
    if (!this.cur || frame !== this.next || this.cur.in0.length < SPAN) return;
    this.old = this.cur;
    this.cur = { frame, world: clone(world), in0: [], in1: [] };
  }
  get(): Recording<W> | null {
    const { old, cur } = this;
    if (!cur) return null;
    if (!old) return clone(cur);
    return { frame: old.frame, world: clone(old.world), in0: old.in0.concat(cur.in0), in1: old.in1.concat(cur.in1) };
  }
}

const quiet: Fx = () => {};

/** 記録を頭から計算し直す。each は1フレーム進むたびに呼ばれる */
export function replay<W>(sim: Sim<W>, rec: Recording<W>, each?: (frame: number, w: W) => void): W {
  const w = clone(rec.world);
  for (let i = 0; i < rec.in0.length; i++) {
    sim.step(w, rec.in0[i], rec.in1[i], quiet);
    each?.(rec.frame + i + 1, w);
  }
  return w;
}

/** 2つの盤面で中身が違う場所を、道順の形(例 .players[1].x: 3 / 4)で最大 max 個返す */
export function diffState(a: any, b: any, max = 8): string[] {
  const out: string[] = [];
  const show = (v: any): string => (JSON.stringify(v) ?? 'undefined').slice(0, 40);
  const walk = (p: any, q: any, at: string): void => {
    if (out.length >= max || Object.is(p, q) || (p === 0 && q === 0)) return;
    if (p === null || q === null || typeof p !== 'object' || typeof q !== 'object' || Array.isArray(p) !== Array.isArray(q)) {
      out.push(`${at || '(全体)'}: ${show(p)} / ${show(q)}`);
      return;
    }
    if (Array.isArray(p)) {
      if (p.length !== q.length) out.push(`${at}.length: ${p.length} / ${q.length}`);
      for (let i = 0; i < Math.min(p.length, q.length); i++) walk(p[i], q[i], `${at}[${i}]`);
      return;
    }
    const kp = Object.keys(p);
    const kq = Object.keys(q);
    for (const k of new Set([...kp, ...kq])) if (k[0] !== '$') walk(p[k], q[k], `${at}.${k}`);
    // 項目を足す順番が違っても照合値は変わる
    if (out.length === 0 && kp.join() !== kq.join()) out.push(`${at || '(全体)'}: 項目の順番が違う ${kp.join()} / ${kq.join()}`);
  };
  walk(a, b, '');
  return out;
}

/**
 * 1台だけで、わざと外れた予測と巻き戻しを繰り返し、まっすぐ計算した場合と同じになるかを確かめる。
 * 遊びを作る人が、通信なしで「ズレない盤面か」を試すためのもの。問題がなければ空の配列。
 */
export function rollbackTest<W>(sim: Sim<W>, world: W, in0: readonly number[], in1: readonly number[], depth = 7): string[] {
  const straight = clone(world);
  let sure = clone(world); // 巻き戻しの起点
  // 送り直し(JSONにして戻す)でも変わらないこと
  const sent = JSON.parse(JSON.stringify(world)) as W;
  if (hashState(sent) !== hashState(world)) return ['JSON にすると中身が変わる: ' + diffState(world, sent).join(' , ')];
  for (let i = 0; i < in0.length; i++) {
    // 相手の入力が届く前の、外れた予測での先読み。ここで何をしても sure は汚れないはず
    const guess = clone(sure);
    for (let k = 0; k < depth; k++) sim.step(guess, in0[(i + k) % in0.length], k & 1 ? 0 : in1[i] ^ 0x7f, quiet);
    sim.step(straight, in0[i], in1[i], quiet);
    sure = clone(sure);
    sim.step(sure, in0[i], in1[i], quiet);
    if (hashState(straight) !== hashState(sure)) return [`${i + 1}フレーム目でズレた`, ...diffState(straight, sure)];
    sim.step(sent, in0[i], in1[i], quiet);
    if (hashState(straight) !== hashState(sent)) return [`JSON で送った盤面が ${i + 1}フレーム目でズレた`, ...diffState(straight, sent)];
  }
  return [];
}
