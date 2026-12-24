// 結果発表の「賞」。通話のネタになるように、ほめるより茶化す。
// 統計(s.st)のうち、2人の差が大きいものから選ぶ。章ごとの統計も同じ表で競わせる。
import type { PlatStats } from '../plat/state.ts';
import type { Award, Progress } from './world.ts';

interface Cand { who: 0 | 1; name: string; why: string; w: number }
/** k: 統計の名前 / min: この数から / w: 選ばれやすさ / why: ひとこと(n=本人の数) / to: 'other' なら相方に渡す */
interface Row { k: string; min: number; w: number; name: string; why: (n: number) => string; to?: 'other' }

const sec = (f: number): number => Math.round(f / 60);
const ROWS: Row[] = [
  { k: 'blame', min: 2, w: 3, name: '道連れ大臣', why: (n) => `${n}回、相方を道連れにした` },
  { k: 'shove', min: 1, w: 3.4, name: '押し出し一本', why: (n) => `相方を${n}回、突き落とした` },
  { k: 'pushes', min: 90, w: 1.6, name: '背中を押す係', why: (n) => `${sec(n)}秒、相方を押していた` },
  { k: 'heads', min: 3, w: 2.6, name: '人間踏み台', why: (n) => `頭を${n}回踏まれた`, to: 'other' },
  { k: 'jumps', min: 20, w: 1.3, name: 'バッタの生まれ変わり', why: (n) => `${n}回跳んだ` },
  { k: 'air', min: 240, w: 1.1, name: '地面ぎらい', why: (n) => `空中に${sec(n)}秒いた` },
  { k: 'idle', min: 300, w: 2, name: '置物', why: (n) => `${sec(n)}秒、じっとしていた` },
  { k: 'first', min: 2, w: 1.5, name: 'せっかち一番乗り', why: (n) => `灯籠に先に着くこと${n}回` },
  { k: 'wait', min: 600, w: 1.8, name: '大物の到着', why: (n) => `相方を${sec(n)}秒待たせた` },
  { k: 'gu', min: 1, w: 1.7, name: '食いしんぼう', why: (n) => `具を${n}つ拾った` },
  { k: 'power', min: 8, w: 1.2, name: '縁の使いすぎ', why: (n) => `縁の力を${n}回使った` },
  { k: 'dist', min: 6000, w: 0.9, name: '走りすぎ', why: (n) => `${Math.round(n / 32)}歩ぶん走った` },
  { k: 'onjin', min: 1, w: 3, name: '命の恩人', why: (n) => `落ちる相方を${n}回拾った` },
  { k: 'callMiss', min: 2, w: 3.2, name: 'せーの詐欺', why: (n) => `自分で「せーの」と言って${n}回ズレた` },
  { k: 'sorry', min: 4, w: 2.2, name: 'ごめん屋', why: (n) => `「ごめん!」を${n}回。反省の色なし` },
  { k: 'emo', min: 12, w: 1.5, name: '実況席', why: (n) => `ふきだしを${n}回出した` },
  { k: 'fastDie', min: 2, w: 3, name: '三歩で忘れる', why: (n) => `やり直して3秒以内に、また${n}回落ちた` },
  // 1章 跳ね
  { k: 'oops', min: 3, w: 3.1, name: '不用意ジャンプ', why: (n) => `相方の足元を${n}回消した` },
  { k: 'aite', min: 3, w: 2.8, name: '合いの手名人', why: (n) => `柏手で相方を${n}回助けた` },
  { k: 'benkei', min: 180, w: 2.4, name: '弁慶の生まれ変わり', why: (n) => `消えた床に${sec(n)}秒しがみついた` },
  // 2章 縄
  { k: 'sukka', min: 3, w: 2.5, name: 'すかっ王', why: (n) => `縄を${n}回空振りした` },
  { k: 'chuzuri', min: 300, w: 2.3, name: '宙づりの達人', why: (n) => `${sec(n)}秒、ぶら下がっていた` },
  { k: 'otoshi', min: 2, w: 3.3, name: '引っぱり落とし', why: (n) => `縄で相方を${n}回落とした` },
  { k: 'koketa', min: 2, w: 2.2, name: '玉乗り失格', why: (n) => `${n}回こけた` },
  // 3章 目
  { k: 'misu', min: 2, w: 3.1, name: '見殺し', why: (n) => `見えていたのに${n}回言わなかった` },
  { k: 'uso', min: 2, w: 3.2, name: 'うそつき指', why: (n) => `指さした所で相方が${n}回やられた` },
  { k: 'okizari', min: 2, w: 2.8, name: '置き去り', why: (n) => `灯りを持って${n}回、先に行った` },
  { k: 'gyaku', min: 180, w: 2.2, name: '逆走の人', why: (n) => `鏡の間で${sec(n)}秒、逆へ歩いた` },
  { k: 'yubi', min: 10, w: 1.6, name: '指さし確認', why: (n) => `${n}回、指をさした` },
  // 4章 重さ
  { k: 'tori', min: 8, w: 2.6, name: '食い意地', why: (n) => `相方の重さを${n}回取った` },
  { k: 'omosi', min: 900, w: 2, name: '大きな顔', why: (n) => `${sec(n)}秒、でかいままでいた` },
  { k: 'katsugi', min: 180, w: 2.7, name: 'お荷物さん', why: (n) => `${sec(n)}秒、運んでもらった` },
  // 6章 天地
  { k: 'flips', min: 2, w: 3.3, name: '押すなよの人', why: (n) => `天地を返して相方を${n}回落とした` },
  { k: 'save', min: 1, w: 3, name: '天地の恩人', why: (n) => `落ちる相方を${n}回、天地返しで救った` },
  { k: 'cling', min: 300, w: 1.7, name: 'しがみつき虫', why: (n) => `${sec(n)}秒、しがみついていた` },
  // 7章 荷
  { k: 'gan', min: 2, w: 3.2, name: '顔面キャッチ', why: (n) => `爆弾を顔で${n}回受けた` },
  { k: 'kuchi', min: 2, w: 3, name: '口だけ番長', why: (n) => `「わっ」に${n}回、返事がなかった` },
  { k: 'bakuha', min: 2, w: 3, name: '爆発王', why: (n) => `爆弾を${n}回、ドカンといわせた` },
  { k: 'ude', min: 2, w: 2.6, name: '腕がもたない賞', why: (n) => `腕が${n}回しびれた` },
  // 5章 磁
  { k: 'utta', min: 8, w: 2.4, name: '人間大砲の技師', why: (n) => `相方を${n}回打ち上げた` },
  { k: 'osuna', min: 2, w: 3.1, name: '押すなと言ったのに賞', why: (n) => `張りついたままCを押して${n}回落ちた` },
  { k: 'zuru', min: 240, w: 2.6, name: '引きずられ上手', why: (n) => `${Math.round(n / 60)}秒、ずるずる引きずられた` },
  // 8章 穴
  { k: 'pechi', min: 4, w: 2.5, name: '障子にペチッ', why: (n) => `何も開かない所を${n}回撃った` },
  { k: 'yukanuki', min: 4, w: 3.1, name: '床どろぼう', why: (n) => `相方の足元を${n}回抜いた` },
  { k: 'kuguri', min: 16, w: 1.9, name: '穴ぐらし', why: (n) => `穴を${n}回くぐった` },
  // 9章 体
  { k: 'bensho', min: 6000000, w: 2.8, name: '弁償王', why: (n) => `町を${Math.floor(n / 10000)}万円ぶん壊した` },
  { k: 'matasaki', min: 2, w: 3.1, name: '股裂き名人', why: (n) => `ロボの股を${n}回裂いた` },
  { k: 'musi', min: 3, w: 2.9, name: '代わってくれない人', why: (n) => `「代わって!」に${n}回、返事をしなかった` },
  // 終章
  { k: 'hodoke', min: 2, w: 3, name: '逆まわりの人', why: (n) => `せっかくの海苔を${n}回ほどいた` },
  { k: 'kata', min: 2, w: 3.1, name: '見切り発車', why: (n) => `相方を待たずに${n}回、天地を返した` },
  { k: 'tsurun', min: 2, w: 3.1, name: 'フライングにぎり', why: (n) => `先ににぎって${n}回、つるんと逃がした` },
];
/** 2人でもらう賞 */
const BOTH: { ok: (st: PlatStats) => boolean; name: string; why: (st: PlatStats) => string; w: number }[] = [
  { ok: (s) => s.blame[0] + s.blame[1] === 0, name: '息ぴったり', why: () => '一度も道連れにしなかった', w: 9 },
  { ok: (s) => s.blame[0] === s.blame[1] && s.blame[0] >= 2, name: 'どっちもどっち', why: (s) => `仲よく${s.blame[0]}回ずつ落とし合った`, w: 3.2 },
  { ok: (s) => (s.pitari?.[0] ?? 0) >= 6, name: '以心伝心', why: (s) => `${s.pitari[0]}回、同時に跳んだ`, w: 2 },
  { ok: (s) => (s.bump?.[0] ?? 0) >= 4, name: '石頭コンビ', why: (s) => `頭を${s.bump[0]}回ぶつけ合った`, w: 2.4 },
];

/** 通算の記録(境内の掲示板)に足す */
export function addTotals(p: Progress, st: PlatStats): void {
  for (const k of ['blame', 'jumps', 'heads', 'shove', 'gu'] as const) {
    const t = p.tot[k] ?? [0, 0];
    p.tot[k] = [t[0] + st[k][0], t[1] + st[k][1]];
  }
}

/** 差が大きいものから、1人2つまで選ぶ。前のステージで出た賞(last)は出にくくして、顔ぶれを変える */
export function platAwards(st: PlatStats, last: readonly string[] = []): Award[] {
  const c: Cand[] = [];
  for (const r of ROWS) {
    const v = st[r.k];
    if (!v || v[0] === v[1]) continue;
    const top = (v[0] > v[1] ? 0 : 1) as 0 | 1;
    const n = v[top];
    if (n < r.min) continue;
    const m = v[1 - top];
    const who = (r.to === 'other' ? 1 - top : top) as 0 | 1;
    c.push({ who, name: r.name, why: r.why(n), w: r.to === 'other' ? r.w : ((n - m) / (n + m + 1)) * r.w });
  }
  const b = st.blame;
  if (b[0] + b[1] >= 3 && (!b[0] || !b[1])) {
    const who = (b[0] ? 1 : 0) as 0 | 1;
    c.push({ who, name: '巻き込まれ体質', why: `自分は落ちていないのに${b[1 - who]}回やり直した`, w: 2.8 });
  }
  for (const r of BOTH) if (r.ok(st)) for (const who of [0, 1] as const) c.push({ who, name: r.name, why: r.why(st), w: r.w });
  for (const a of c) if (last.includes(a.name)) a.w *= 0.6;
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
