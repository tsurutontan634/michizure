// 9章の自動操作の道具(後半)。トロッコ・よじ登り・樽・ボス。9-3 と 9-4 で使う
import type { Bot, SecSolve } from '../../../plat/bot.ts';
import { T } from '../../../plat/consts.ts';
import { backFoot } from '../../../plat/rules/robo-step.ts';
import { climbDef } from '../../../plat/rules/robo-ride.ts';
import { cxOf, footOwner } from '../../../plat/rules/robo-core.ts';
import type { Robo } from '../../../plat/rules/robo-core.ts';
import { KAMI, yoroi } from '../../../plat/ents/robo-boss.ts';
import type { Ent } from '../../../plat/state.ts';
import { duo, fly, punchAhead, walk } from './pilot.ts';

const find = (b: Bot, t: string): Ent | undefined => b.s.e.find((e) => e.t === t && !e.gone && !e.off && e.sec === b.s.sec);
/** 2人で同じ約束をする。交代したい時は、呼んで、返す */
export function swapIf(b: Bot, r: Robo, want: boolean): string | null {
  if (!want || r.swCd > 0 || r.swT > 0) return null;
  if (r.call.t > 0) return r.call.who !== b.i ? (b.s.f % 10 < 5 ? 'C' : '') : null;
  return b.i === 0 ? (b.s.f % 30 < 4 ? 'C' : '') : null;
}
/** トロッコ: 上の腕は上の壁と矢、下の腕は下の壁 */
export function cartBot(): SecSolve {
  const go = (b: Bot) => fly(b, (q, r) => {
    const low = r.leg === q.i;
    const arm = r.arms[low ? 1 : 0];
    const f = r.x + r.w;
    if (!low) for (const e of q.s.e) if (e.t === 'rarrow' && !e.gone && e.st === 0 && e.x > f - 20 && e.x - f < T * 7) return 'A';
    if (arm.ph) return '';
    for (const e of q.s.e) {
      if (e.gone || e.sec !== q.s.sec) continue;
      if (e.t === 'cwall' && (e.at === 'gate' || !(low ? e.l : e.u)) && e.x > f - 10 && e.x - f < T * 2.6) return 'B';
      if (e.t === 'rkane' && !low && !e.on && e.x > f && e.x - f < T * 2.4) return 'B';
    }
    return '';
  });
  return { m: go, z: go };
}
/** よじ登り: 相方の手 +2 段までで、いちばん上に届く手を選ぶ。桶が来る側は離す */
export function climbBot(): SecSolve {
  const go = (b: Bot) => fly(b, (q, r) => {
    const i = (r.leg === q.i ? 0 : 1) as 0 | 1;
    const o = q.s.e.find((e) => e.t === 'roke' && e.st > 0 && e.i === i);
    const c = r.cl;
    if (o && !c.off[1 - i] && c.t[0] === 0 && c.t[1] === 0) return o.st === 1 && o.tm < 24 ? '' : 'D';
    if (c.off[i]) return q.s.f % 8 < 4 ? 'B' : '';
    if (c.off[0] || c.off[1] || c.t[0] || c.t[1] || q.s.e.some((e) => e.t === 'roke' && e.st > 0)) return '';
    const L = [climbDef({ s: q.s, lv: q.lv } as any).L ?? [], climbDef({ s: q.s, lv: q.lv } as any).R ?? []];
    const next = L[i].find((n) => n > c.n[i]);
    if (next === undefined || next > c.n[1 - i] + 2) return '';
    // 2人とも届くときは、低い手の人が先
    const on = L[1 - i].find((n) => n > c.n[1 - i]);
    if (on !== undefined && on <= c.n[i] + 2 && c.n[1 - i] < c.n[i]) return '';
    return q.s.f % 8 < 4 ? 'B' : '';
  });
  return { m: go, z: go };
}
/** 相手が飛んでいったら、家をぶち抜きながら追いかける */
export function chase(fight: SecSolve): SecSolve {
  const mk = (who: 'm' | 'z') => function* (b: Bot) {
    const it = fight[who](b);
    const run = duo((q, r) => walk(q, r, r.rush > 0 ? 0.8 : 2.2), (q, r) => punchAhead(q, r, ['rwall'], 3.2))[who](b);
    while (true) {
      const n = (find(b, 'kami')?.st === 9 || !find(b, 'kami') ? run : it).next();
      if (n.done) return;
      yield n.value;
    }
  };
  return { m: mk('m'), z: mk('z') };
}
/** ボスの 1・2 戦目 */
export function kamiBot(): SecSolve {
  const legs = (q: Bot, r: Robo): string => {
    const e = find(q, 'kami');
    if (!e || e.st === 9) return walk(q, r);
    const sw = e.rd === 2 && e.st !== 4 ? swapIf(q, r, r.leg === yoroi(e)) : null;
    if (sw !== null) return sw;
    const gap = e.x - r.x - r.w;
    if (e.st === 2 || e.st === 3) {
      const all = e.rd === 2 ? (e.two === 2 ? KAMI.GAP2 : KAMI.WARN2) : KAMI.ATK[e.ak][0];
      if (e.ak === 0) return e.st === 2 && e.tm < 14 ? '' : 'D';
      if (e.ak === 1) return e.st === 2 && e.tm > all - 28 && e.tm < all - 22 && r.on ? 'A' : '';
      return '';
    }
    if (gap > T * 1.6) return 'R';
    return '';
  };
  const arms = (q: Bot, r: Robo): string => {
    const e = find(q, 'kami');
    if (!e || e.st === 9) return '';
    const sw = e.rd === 2 && e.st !== 4 ? swapIf(q, r, r.leg === yoroi(e)) : null;
    if (sw !== null) return sw;
    if ((e.st === 2 || e.st === 3) && e.ak === 2) return e.st === 3 && e.hot ? '' : 'RA';
    if (e.st === 4 && e.x - r.x - r.w < T * 2.8 && r.arms[0].ph === 0 && !(e.rd === 2 && r.leg === yoroi(e))) return q.s.f % 4 < 2 ? 'B' : '';
    return '';
  };
  return duo(legs, arms);
}
/** ボスの 3 戦目(一歩モード): 押せる間だけ進み、合図で2人とも B */
export function sumoBot(): SecSolve {
  const go = (b: Bot) => fly(b, (q, r) => {
    const e = find(q, 'kami');
    if (e && e.st !== 7 && e.st !== 9) return '';
    const c = e && e.st === 7 ? e.tm % 160 : 0;
    if (c >= 104) return r.st.br[q.i] > 0 ? '' : 'B';
    if (c > 78 || r.stun > 0 || r.st.mv >= 0 || r.st.dur > 0) return '';
    return footOwner(r, backFoot(r.st)) === q.i ? 'R' : '';
  });
  return { m: go, z: go };
}
/** 落ちてくる物の下に入り、つかんで投げ返す(9-1 区画4 と、ボスの4戦目) */
export function catchBot(foe: string, far = 7.5): SecSolve {
  const falling = (q: Bot): Ent | undefined => q.s.e.filter((e) => e.t === 'rmono' && e.st === 1).sort((x, y) => (x.dur - x.tm) - (y.dur - y.tm))[0];
  const legs = (q: Bot, r: Robo): string => {
    const e = find(q, foe);
    if (!e || e.st === 9) return walk(q, r);
    const m = falling(q);
    if (r.held >= 0) {
      const g = e.x - cxOf(r);
      return g > far * T ? 'R' : g < T * 4.4 ? 'L' : '';
    }
    if (m && m.k !== 'hanabi') {
      const dx = m.tx - cxOf(r);
      return Math.abs(dx) > 14 ? (dx > 0 ? 'R' : 'L') : '';
    }
    if (m) return m.tx > cxOf(r) ? 'L' : 'R'; // 花火玉からは離れる
    return '';
  };
  const arms = (q: Bot, r: Robo): string => {
    const e = find(q, foe);
    if (!e || e.st === 9) return '';
    if (r.held >= 0) return r.heldT > 12 && e.x - cxOf(r) <= far * T ? (q.s.f % 4 < 2 ? 'RB' : 'R') : '';
    const m = falling(q);
    if (m && m.k !== 'hanabi' && m.dur - m.tm < 24 && Math.abs(m.tx - cxOf(r)) < T * 1.5) return q.s.f % 4 < 2 ? 'B' : '';
    if (m && m.k === 'hanabi' && m.dur - m.tm < 34 && Math.abs(m.tx - cxOf(r)) < T * 3) return 'UA';
    return '';
  };
  return duo(legs, arms);
}
/** ボスの 5 戦目: 走って、溜めて、線を越えたら2人とも B */
export function rocketBot(line = 20): SecSolve {
  const past = (q: Bot, r: Robo): boolean => cxOf(r) >= q.ox * T + line * T;
  return duo((q, r) => {
    const e = find(q, 'kami');
    if (!e || e.st === 9) return walk(q, r);
    if (e.st !== 6 || e.wake) return '';
    return past(q, r) ? (r.fb[r.leg] > 0 ? 'R' : 'RB') : 'R';
  }, (q, r) => {
    const e = find(q, 'kami');
    if (!e || e.st !== 6 || e.wake) return '';
    if (!past(q, r)) return cxOf(r) > (q.ox + line - 2) * T ? '' : 'B';
    return r.fb[1 - r.leg] > 0 ? '' : 'B';
  });
}
