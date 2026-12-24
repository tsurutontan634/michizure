// 端末に残すもの: 記録、名前、衣装、設定。壊れていたら捨てて作り直す。
import { cleanPerson, cleanProgress, newProgress } from './world.ts';
import type { Person, Progress } from './world.ts';

const KEY = 'michizure1';
export interface Settings {
  music: number;
  sfx: number;
  shake: number; // 画面の揺れ 0〜1
  keys: Record<string, string[]>; // キー割り当て(変えた分だけ)
}
export interface Saved {
  me: Person;
  prog: Progress;
  set: Settings;
  /** 最後に使った合言葉 */
  pass: number[];
  /** もう覚えた操作(coach.ts)。覚えたものは案内しない */
  known: string[];
}
export const defaultSettings = (): Settings => ({ music: 0.7, sfx: 0.8, shake: 1, keys: {} });

export function load(): Saved {
  let x: any = null;
  try {
    x = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    /* 保存が使えない環境では、毎回まっさらから始める */
  }
  const s = defaultSettings();
  const v = x?.set ?? {};
  const f = (a: unknown, d: number) => (typeof a === 'number' && a >= 0 && a <= 1 ? a : d);
  return {
    me: cleanPerson(x?.me, ''),
    prog: x ? cleanProgress(x.prog) : newProgress(),
    set: { music: f(v.music, s.music), sfx: f(v.sfx, s.sfx), shake: f(v.shake, s.shake), keys: v.keys && typeof v.keys === 'object' ? v.keys : {} },
    pass: Array.isArray(x?.pass) ? x.pass.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 16).slice(0, 4) : [],
    known: Array.isArray(x?.known) ? x.known.filter((s: unknown) => typeof s === 'string' && s.length < 24).slice(0, 300) : [],
  };
}
export function save(d: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* 容量不足や非公開モード。遊ぶのには困らない */
  }
}
