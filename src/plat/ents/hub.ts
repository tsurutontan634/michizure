// 境内の遊び道具。記録にも報酬にもならない。通話のついでに遊ぶためのもの。
//   saisen  賽銭箱と大鈴。幅2・高さ1の固い台(文字は左端のマス)。上から2人が45F以内に跳ぶと鈴が鳴り、おみくじが1本出る
//   oodama  大玉。押すと転がる。上に乗ると玉乗り。左右を押すと玉ごと進むが、真ん中からずれた分だけ滑り落ちる
//   miyage  章のみやげ(絵だけ)。ch=章。その章を越えると、鳥居の横に現れる
//   nawa    2本の柱に渡した注連縄(絵だけ)。w=幅。切れて始まり、章を越えるたび、その章の色の縄が1本ずつ結ばれる
// 越えた章は s.x.past(番号の列)、エンディングを見たかは s.x.fin。どちらも境内に入るとき director が入れる
import { rndInt } from '../../core/state.ts';
import { approach, clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { heroX } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import { stepBody } from './base.ts';

/** おみくじ [運, ひとこと] */
export const KUJI: readonly (readonly [string, string])[] = [
  ['大凶', '原因は、となりの人'],
  ['大吉', 'ただし、相方は大凶'],
  ['凶', '「せーの」の「の」でズレる'],
  ['中吉', '道連れは3回まで許すべし'],
  ['小吉', '頭を踏まれて運ひらく'],
  ['末吉', '足元より、口に注意'],
  ['凶', '待ち人は来ず。先に行った'],
  ['吉', '失せ物は、相方の足元にあり'],
  ['大凶', '押すな。どうせ押すだろうが'],
  ['小吉', '仲直りは、おむすびで'],
  ['末吉', '電話の充電に気をつけよ'],
  ['凶', '「もう1回だけ」は、3回つづく'],
  ['吉', '今日は、相方があやまる日'],
  ['中吉', '助けを呼ぶ前に、足をどけよ'],
  ['半吉', '残りの半分は、相方が持っている'],
  ['大吉', '次は落ちない。その次は知らない'],
];

registerEnt('saisen', {
  make: (d) => ({ x: d.x, y: d.y + 4, w: T * 2, h: T - 4, solid: 1, o: [0, 0], j: [-999, -999], bell: 0, kuji: -1, last: -1, tm: 0 }),
  step(e, k) {
    const { s } = k;
    if (e.bell > 0) e.bell--;
    if (e.tm > 0 && --e.tm === 0) e.kuji = -1;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const on = h.on === 2 && h.onId === e.id ? 1 : 0;
      if (e.o[i] && !on && h.vy < 0) e.j[i] = s.f;
      e.o[i] = on;
    }
    const [a, b] = e.j;
    if (Math.max(a, b) === s.f && Math.abs(a - b) <= 45) {
      e.j = [-999, -999];
      let q = rndInt(s, e.last < 0 ? KUJI.length : KUJI.length - 1);
      if (e.last >= 0 && q >= e.last) q++;
      e.kuji = e.last = q;
      e.tm = 420;
      e.bell = 110;
      k.fx('suzu', e.x + T, e.y - 96, q);
    }
  },
});

const R = 28;
registerEnt('oodama', {
  make: (d) => ({ x: d.x + T / 2 - R, y: d.y + T - R * 2, w: R * 2, h: R * 2, solid: 1, body: 1, push: 0.75, mass: 2, vx: 0, vy: 0, g: 1, on: 0, onId: -1, rot: 0, x0: d.x + T / 2 - R, y0: d.y + T - R * 2 }),
  step(e, k) {
    const { s, lv } = k;
    // 押された勢いで、しばらく転がる
    if (e.pushedF >= s.f - 1 && e.px !== undefined) e.vx = approach(e.vx, clamp((e.x - e.px) * 1.15, -3, 3), 0.5);
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.on !== 2 || h.onId !== e.id) continue;
      if (k.pads[i].x) e.vx = approach(e.vx, k.pads[i].x * 1.9, 0.1);
      const off = h.x + h.w / 2 - e.x - R;
      heroX(s, lv, i, e.vx + clamp(off * 0.055, -1.6, 1.6), 1 | 2);
    }
    const x = e.x;
    stepBody(e, k, 0.02, 0.5);
    e.rot += (e.x - (e.px ?? x)) / R;
    e.px = e.x;
    if (e.y > lv.H * T + 60) {
      e.x = e.px = e.x0;
      e.y = e.y0;
      e.vx = e.vy = 0;
    }
  },
});
registerEnt('miyage', { make: (d) => ({ w: T, h: T, solid: 0, ch: d.ch }) });
registerEnt('nawa', { make: (d) => ({ w: T * (d.w ?? 8), h: T * 4, y: d.y - T * 3, solid: 0 }) });
