// 結果発表の「賞」。通話のネタになるように、ほめるより茶化す。
import type { PlatStats } from '../plat/state.ts';
import type { Award } from './world.ts';

interface Cand { who: 0 | 1; name: string; why: string; w: number }

/** 差が大きいものから、1人2つまで選ぶ */
export function platAwards(st: PlatStats, frames: number): Award[] {
  const c: Cand[] = [];
  const sec = Math.max(1, frames / 60);
  const duel = (k: string, min: number, name: string, why: (n: number, m: number) => string, scale: number) => {
    const v = st[k];
    if (!v) return;
    const who = v[0] >= v[1] ? 0 : 1;
    const n = v[who];
    const m = v[1 - who];
    if (n < min || n === m) return;
    c.push({ who, name, why: why(n, m), w: ((n - m) / (n + m + 1)) * scale });
  };
  duel('blame', 2, '道連れ大臣', (n) => `${n}回、相方を道連れにした`, 3);
  duel('shove', 1, '押し出し一本', (n) => `相方を${n}回、突き落とした`, 3.4);
  duel('pushes', 90, '背中を押す係', (n) => `${Math.round(n / 60)}秒、相方を押していた`, 1.6);
  duel('jumps', 20, 'バッタの生まれ変わり', (n) => `${n}回跳んだ`, 1.3);
  duel('air', 240, '地面ぎらい', (n) => `空中に${Math.round(n / 60)}秒いた`, 1.1);
  duel('idle', 300, '置物', (n) => `${Math.round(n / 60)}秒、じっとしていた`, 2);
  duel('first', 2, 'せっかち一番乗り', (n) => `灯籠に先に着くこと${n}回`, 1.5);
  duel('gu', 1, '食いしんぼう', (n) => `具を${n}つ拾った`, 1.7);
  duel('power', 8, '縁の使いすぎ', (n) => `縁の力を${n}回使った`, 1.2);
  duel('dist', 6000, '走りすぎ', (n) => `${Math.round(n / 32)}歩ぶん走った`, 0.9);
  // 踏まれた側にも賞を出す
  const hd = st.heads;
  if (hd && hd[0] !== hd[1]) {
    const who = (hd[0] > hd[1] ? 1 : 0) as 0 | 1;
    const n = hd[1 - who];
    if (n >= 3) c.push({ who, name: '人間踏み台', why: `頭を${n}回踏まれた`, w: 2.6 });
  }
  const b = st.blame;
  if (b && b[0] + b[1] >= 3) {
    const who = (b[0] < b[1] ? 0 : 1) as 0 | 1;
    if (b[who] === 0) c.push({ who, name: '巻き込まれ体質', why: `自分は落ちていないのに${b[1 - who]}回やり直した`, w: 2.8 });
  }
  if (b && b[0] + b[1] === 0) c.push({ who: 0, name: '息ぴったり', why: '一度も道連れにしなかった', w: 9 }, { who: 1, name: '息ぴったり', why: '一度も道連れにしなかった', w: 9 });
  void sec;
  c.sort((x, y) => y.w - x.w);
  const out: Award[] = [];
  const cnt = [0, 0];
  for (const a of c) {
    if (cnt[a.who] >= 2) continue;
    cnt[a.who]++;
    out.push({ who: a.who, name: a.name, why: a.why });
  }
  for (const i of [0, 1] as const) if (!cnt[i]) out.push({ who: i, name: 'ふつう', why: '特に何もなかった' });
  return out.sort((x, y) => x.who - y.who);
}
