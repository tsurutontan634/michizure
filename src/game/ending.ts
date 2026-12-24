// エンディング。設計は docs/design/11-shusho-keidai-tou.md の6章。盤面の計算だけ(絵は endingview.ts)。
// 1 朝の境内 → 2 縄を結び直す → 3 帰り道(もう道連れではない) → 4 最後の選択 → 5 夜空と花火 → 6 線香花火 → 境内
import { BTN } from '../core/types.ts';
import type { Fx, Pads } from '../core/types.ts';
import { approach, clamp } from '../core/dmath.ts';
import { rndInt } from '../core/state.ts';
import { T } from '../plat/consts.ts';
import { initPlat, stepPlat } from '../plat/step.ts';
import { CALL_GO, CALL_WIN, go } from './director.ts';
import { BRIDGE, KAERI } from '../levels/ending.ts';
import { NO_TAP } from './world.ts';
import type { EndingScene, World } from './world.ts';

/** 場面の番号 */
export const PH = { asa: 0, musubu: 1, kaeri: 2, erabu: 3, sora: 4, senko: 5, owari: 6 } as const;

export const LINES: Record<number, string[]> = {
  0: ['……負けじゃ。いや、にぎられたから勝ちか?', '帰ってよいぞ。と言いたいが、縄がまだ切れておる'],
  1: ['引っぱり合って切れた縄じゃ。引っぱり合わねば、結べんぞ'],
  2: ['もう道連れではない。落ちたければ、1人で落ちよ'],
};
/** 結び目の数と、きれいに結べるズレの幅(フレーム) */
export const KNOTS = 3;
export const KNOT_OK = 30;
export const CHOICE = 600; // 選べる時間
export const PULL = 46; // 引き上げて、勢いあまるまで
export const DROP = 150; // 落ち始めてから、夜空に変わるまで
/** 夜空に浮かぶ提灯の間隔と、最後の1つが行き過ぎるまで */
export const CARD_EVERY = 330;
export const CARDS = 7;
export const SKY_END = CARD_EVERY * CARDS + 260;
export const SHELL = 42; // 花火が開くまで
export const SAME = 15; // 同じ花火を合わせる幅
export const HOLD = 600; // 合わさった火玉がもつ時間
export const SPARKS = 3; // 1人の線香花火の本数

export const endingScene = (): EndingScene => ({ t: 'ending', ph: 0, k: 0, i: 0, knot: [], s: null, hang: 0, how: 0, say: [0, 0], sayT: [0, 0], x: [0, 0], v: [0, 0], fw: [], tap: [], ball: [0, 0], left: [SPARKS, SPARKS], sway: [0, 0], one: 0 });

/** 文字送りが終わるフレーム */
export const lineLen = (s: string): number => [...s].length * 2 + 6;

const to = (s: EndingScene, ph: number): void => {
  s.ph = ph;
  s.k = 0;
  s.i = 0;
};

/** ムスビさまの台詞を進める。全部終わったら true */
function talk(s: EndingScene, pads: Pads, fx: Fx, auto: number): boolean {
  const ls = LINES[s.ph];
  if (s.i >= ls.length) return true;
  const full = lineLen(ls[s.i]);
  if (s.k < full && s.k % 5 === 1) fx('voice_musubi', 480, 200, s.k);
  const press = (pads[0].pressed | pads[1].pressed) & BTN.A;
  if ((press && s.k > 8) || s.k > full + auto) {
    if (s.k < full) s.k = full;
    else {
      s.i++;
      s.k = 0;
      return s.i >= ls.length;
    }
  }
  return false;
}

export function stepEnding(w: World, pads: Pads, fx: Fx): void {
  const s = w.scene;
  if (s.t !== 'ending' || w.wipe) return;
  s.k++;
  // 2回目からは飛ばせる
  if (w.prog.seen.ending && s.ph < PH.owari && (pads[0].pressed | pads[1].pressed) & BTN.START) {
    to(s, PH.owari);
    return;
  }
  switch (s.ph) {
    case PH.asa:
      if (talk(s, pads, fx, 110)) to(s, PH.musubu);
      return;
    case PH.musubu: musubu(w, s, pads, fx); return;
    case PH.kaeri: kaeri(w, s, pads, fx); return;
    case PH.erabu: erabu(s, pads, fx); return;
    case PH.sora: sora(w, s, pads, fx); return;
    case PH.senko: senko(s, pads, fx); return;
    default: {
      if (s.k === 1) fx('fanfare');
      if (s.k > 200 && (pads[0].pressed | pads[1].pressed) & BTN.A) {
        w.progN++;
        go(w, { t: 'talk', lines: ['ひまなら塔でも登れ。わしは昼寝じゃ', '……また来い。具が余っとる'], then: { t: 'hub', at: 'tower' }, seen: 'ending' });
      }
    }
  }
}

/** 縄を結び直す。「せーの!」で2人とも引く。ズレた結び目は、団子になってずっと残る */
function musubu(w: World, s: EndingScene, pads: Pads, fx: Fx): void {
  if (s.i < LINES[1].length) {
    if (talk(s, pads, fx, 130)) s.k = 0;
    return;
  }
  const n = s.knot.length;
  if (n >= KNOTS) {
    if (s.k > 130) {
      for (let j = 0; j < KNOTS; j++) {
        if (s.knot[j] > KNOT_OK) w.prog.seen['dango' + j] = 1;
        else delete w.prog.seen['dango' + j];
      }
      w.progN++;
      to(s, PH.kaeri);
      s.s = initPlat(KAERI, rndInt(w, 1 << 30));
    }
    return;
  }
  // 合図は自動で始まる。自分たちで「せーの!」を押してもよい
  if (!w.call && s.k > (n ? 50 : 30)) {
    w.call = { t: 0, by: (n & 1) as 0 | 1, a: [NO_TAP, NO_TAP] };
    fx('count', 0, 0, 3);
  }
  const c = w.call;
  if (!c || c.t !== CALL_GO + CALL_WIN) return;
  const gap = c.a[0] === NO_TAP || c.a[1] === NO_TAP ? 99 : Math.abs(c.a[0] - c.a[1]);
  s.knot.push(gap);
  s.k = 0;
  fx(gap <= KNOT_OK ? 'end_knot' : 'end_dango', 480 + (n - 1) * 108, 332, n);
}

function kaeri(w: World, s: EndingScene, pads: Pads, fx: Fx): void {
  const p = s.s!;
  if (s.i < LINES[2].length) {
    talk(s, pads, fx, 90);
    stepPlat(p, NO_PADS, fx);
    return;
  }
  stepPlat(p, pads, fx);
  if (p.h.every((h) => !h.gone && h.x > BRIDGE * T)) {
    const b = w.prog.tot.blame ?? [0, 0];
    s.hang = b[1] > b[0] ? 1 : 0;
    fx('end_crack', p.h[s.hang].x, p.h[s.hang].y);
    to(s, PH.erabu);
    s.s = null;
  }
}
const pad0 = { held: 0, pressed: 0, released: 0, x: 0, y: 0, emote: 0, aim: null, far: null, pick: null };
const NO_PADS = [pad0, pad0] as unknown as Pads;

/** 命ごいと、すっとぼけ。A を押すたびに次のせりふ */
export const SAY: [string[], string[]] = [
  ['たすけて!', 'まって まって', '今までのこと、ごめん!', '具、ぜんぶあげる!', 'ともだちだよね?', '手が、すべる……'],
  ['どうしよっかな', 'ん? なんて?', '今、道連れじゃないし', 'えーと、何回落とされたっけ', 'いい夕日だなあ', '……'],
];

/** 落ちかけた相方を、引き上げるか、見送るか。どちらでも2人とも落ちる */
function erabu(s: EndingScene, pads: Pads, fx: Fx): void {
  const up = (1 - s.hang) as 0 | 1;
  for (const i of [0, 1] as const) {
    if (s.sayT[i] > 0) s.sayT[i]--;
    if (!s.how && s.k > 60 && pads[i].pressed & BTN.A) {
      const n = SAY[i === s.hang ? 0 : 1].length;
      s.say[i] = s.sayT[i] || s.say[i] ? (s.say[i] % n) + 1 : 1;
      s.sayT[i] = 110;
      fx(i === s.hang ? 'voice_sorry' + i : 'voice_wow' + i);
    }
  }
  if (!s.how) {
    if (s.k > 70 && pads[up].pressed & BTN.B) {
      s.how = 1;
      s.k = 0;
      fx('end_pull', 0, 0, up);
    } else if (s.k >= CHOICE + 70) {
      s.how = 2;
      s.k = 0;
      fx('end_grab', 0, 0, up);
    } else if (s.k > 70 && s.k % 60 === 10) fx('tick');
    return;
  }
  if (s.k === PULL) fx('end_fall');
  if (s.k === PULL + 34) fx('end_again');
  if (s.k >= PULL + DROP) {
    to(s, PH.sora);
    s.x = [400, 560];
    s.v = [0, 0];
    s.say = [0, 0];
    s.sayT = [0, 0];
  }
}

const COLS = [BTN.A, BTN.B, BTN.C];
/** 夜空をゆっくり落ちる。A・B・C で花火。15フレーム以内に同じ花火なら大玉 */
function sora(w: World, s: EndingScene, pads: Pads, fx: Fx): void {
  for (const f of s.fw) if (++f.t === SHELL) fx(f.big ? 'end_hanabi2' : 'end_hanabi', f.x, f.y, f.c);
  s.fw = s.fw.filter((f) => f.t < SHELL + 130);
  s.tap = s.tap.filter((q) => ++q.t <= SAME);
  for (const i of [0, 1] as const) {
    s.v[i] = approach(s.v[i], pads[i].x * 3.2, 0.16);
    s.x[i] = clamp(s.x[i] + s.v[i], 60, 900);
  }
  // 体がぶつかると、はね返る
  if (Math.abs(s.x[0] - s.x[1]) < 44) {
    const d = s.x[0] <= s.x[1] ? -1 : 1;
    const v = Math.max(1.4, Math.abs(s.v[0] - s.v[1]) * 0.7);
    if (Math.abs(s.v[0] - s.v[1]) > 2) fx('bonk', (s.x[0] + s.x[1]) / 2, 300, 2);
    s.v = [d * v, -d * v];
  }
  if (s.k < SKY_END - 60)
    for (const i of [0, 1] as const)
      for (let c = 0; c < 3; c++) {
        if (!(pads[i].pressed & COLS[c]) || s.fw.length >= 26) continue;
        const o = s.tap.find((q) => q.i !== i && q.c === c);
        const y = 70 + rndInt(w, 110);
        if (o) {
          // 合った。相方の玉と1つになって、大きく開く
          const m = s.fw.find((f) => f.n === o.n);
          s.tap = s.tap.filter((q) => q !== o);
          if (m) {
            m.big = 1;
            m.x = clamp((s.x[0] + s.x[1]) / 2, 200, 760);
            m.y = 150;
            fx('end_match', m.x, m.y, c);
          }
          continue;
        }
        const n = s.k * 2 + i;
        s.fw.push({ x: clamp(s.x[i] + rndInt(w, 160) - 80, 60, 900), y, t: 0, c, big: 0, n, i });
        s.tap.push({ i, c, t: 0, n });
        fx('end_shu', s.x[i], 300, i);
      }
  if (s.k >= SKY_END) {
    to(s, PH.senko);
    s.x = [330, 630];
    s.ball = [0, 0];
    s.fw = [];
  }
}

/** 線香花火。じっとしていると火玉が育ち、動かすと揺れて落ちる。2つを近づけると、くっついて1つになる */
function senko(s: EndingScene, pads: Pads, fx: Fx): void {
  if (s.k < 90) return;
  if (s.one) {
    s.one++;
    if (s.one % 7 === 0) fx('end_pachi', (s.x[0] + s.x[1]) / 2, 330, 1);
    if (s.one > HOLD) {
      fx('end_ochi', (s.x[0] + s.x[1]) / 2, 340);
      to(s, PH.owari);
    }
    return;
  }
  for (const i of [0, 1] as const) {
    if (!s.left[i]) continue;
    const dx = pads[i].x;
    const o = s.x[1 - i];
    if (dx) {
      const nx = s.x[i] + dx * 1.5;
      s.x[i] = i ? clamp(nx, o + 26, 760) : clamp(nx, 200, o - 26);
      s.sway[i] += 1;
    } else s.sway[i] = Math.max(0, s.sway[i] - 1.6);
    s.ball[i] = Math.min(1, s.ball[i] + 0.006);
    if (s.ball[i] > 0.3 && (s.k + i * 5) % 11 === 0) fx('end_pachi', s.x[i], 330, 0);
    if (s.sway[i] > 62 && s.ball[i] > 0.15) {
      s.ball[i] = 0;
      s.sway[i] = 0;
      s.left[i]--;
      fx('end_ochi', s.x[i], 340, i);
    }
  }
  if (s.left[0] && s.left[1] && s.x[1] - s.x[0] < 34 && s.ball[0] > 0.3 && s.ball[1] > 0.3) {
    s.one = 1;
    fx('end_tsuku', (s.x[0] + s.x[1]) / 2, 330);
  }
  if ((!s.left[0] || !s.left[1]) && s.k > 200) {
    // 片方の花火が尽きたら、残った1本を一緒に見て終わる
    if (!s.left[0] && !s.left[1]) to(s, PH.owari);
    else if (++s.i > 420) to(s, PH.owari);
  }
  if (s.k > 60 * 60) to(s, PH.owari);
}
