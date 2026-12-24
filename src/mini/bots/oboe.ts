// 縁日「おぼえ太鼓」の自動操作。拍は体で覚えている。中身は、巻物が開いている間に見聞きした物だけを覚える。
// 覚えは、節が増えるほど・古いほど薄れ、自分で打つたびに濃くなる。忘れたら、相方の声に助けられるか、迷ってでたらめを打つ。
import { BTN } from '../../core/types.ts';
import type { MiniBot, MiniBots } from './types.ts';

const gauss = (r: () => number) => (r() + r() + r() + r() + r() + r() - 3) * 1.414;
const KEY = [0, BTN.A, BTN.B, BTN.C];
interface Skill {
  /** 押す瞬間のぶれ(f) */
  sd: number;
  /** 楽に覚えていられる節の数。これを超えると急に忘れる */
  span: number;
  /** 指のもつれ・勘ちがい(1節あたり) */
  slip: number;
  /** 相方が声で教えて、間に合う割合 */
  help: number;
  /** 1マスに音を入れる割合 */
  full: number;
}
/** 節を1つ思い出せない割合。n=いま覚えている節の数、old=何節前に出た物か、reh=自分で打ったか開いて見た回数 */
const lose = (k: Skill, n: number, old: number, reh: number) => {
  const load = Math.max(0, n - k.span) / k.span;
  return Math.min(0.9, (0.02 + 0.42 * load) * (0.7 + 0.6 * (old / Math.max(1, n))) * (1 + 1 / (1 + reh)) * (2 / (2 + reh * 0.5)));
};
const hand = (k: Skill, mate: Skill | null): MiniBot => (s, who, f, m, r) => {
  m.see ??= [];
  m.reh ??= [];
  // 開いている節を見聞きする(打ち直しと、まちがいの見せ直し)
  const seen = s.ph === 3 && s.f - s.t0 > 20 ? s.song.length - 1 : s.ph === 4 && s.f - s.t0 > 50 ? s.bad : -1;
  if (seen >= 0 && m.at !== s.t0) {
    m.at = s.t0;
    m.see[seen] = [...s.song[seen]];
    m.reh[seen] = (m.reh[seen] ?? 0) + (s.ph === 4 ? 2 : 0);
  }
  if (m.go !== s.go && (s.ph <= 1 ? s.who === who : s.ph === 6 || s.ph === 7)) {
    m.go = s.go;
    m.q = [];
    const hit = (c: number, kind: number) => m.q.push([s.go + c * 15 + 3 + Math.round(gauss(r) * k.sd), KEY[kind]]);
    if (s.ph >= 6) {
      // 通し。開いているのを見て打つ
      const n = s.song.length;
      for (let i = 0; i < n * s.loops; i++) s.song[i % n].forEach((x: number, j: number) => x && r() > k.slip * 1.5 && hit(i * 4 + j, x));
    } else {
      const n = s.song.length;
      let c = 0;
      for (let i = s.from; i < n; i++, c += 4) {
        const known = n - s.fold;
        // 引きついだ節は、いま見たばかり
        const fresh = s.relay && i === s.from;
        const p = fresh ? 0.02 : lose(k, known, n - i, m.reh[i] ?? 0);
        const forgot = !m.see[i] || r() < p;
        const told = forgot && mate && r() < mate.help && r() > lose(mate, known, n - i, m.reh[i] ?? 0);
        if (forgot && !told) {
          // でたらめか、だまりこむ
          for (let j = 0; j < 4; j++) if (r() < 0.5) hit(c + j, 1 + Math.floor(r() * 2));
          m.reh[i] = 0;
          break;
        }
        const trip = r() < k.slip;
        m.see[i].forEach((x: number, j: number) => x && !(trip && j === 2) && hit(c + j, x));
        m.reh[i] = (m.reh[i] ?? 0) + 1;
        if (trip && m.see[i][2]) break;
      }
      if (c === (n - s.from) * 4) {
        const top = n >= 4 ? 3 : 2;
        for (let j = 0; j < 4; j++) if (j === 0 || r() < k.full * (j & 1 ? 0.6 : 1.1)) hit(c + j, r() < 0.5 ? 1 : 1 + Math.floor(r() * top));
      }
    }
  }
  const q = m.q?.find((e: number[]) => f >= e[0] && f < e[0] + 4);
  return q ? q[1] : 0;
};
const pro: Skill = { sd: 2.6, span: 8, slip: 0.008, help: 0.8, full: 0.6 };
const mid: Skill = { sd: 3.7, span: 4, slip: 0.025, help: 0.5, full: 0.55 };
const low: Skill = { sd: 6, span: 2.5, slip: 0.08, help: 0.2, full: 0.5 };
const idle: MiniBot = () => 0;

export const bots: MiniBots = {
  上手: [hand(pro, pro), hand(pro, pro)],
  普通: [hand(mid, mid), hand(mid, mid)],
  下手: [hand(low, low), hand(low, low)],
  '普通(だまって遊ぶ)': [hand(mid, null), hand(mid, null)],
  片方棒立ち: [hand(pro, null), idle],
};
