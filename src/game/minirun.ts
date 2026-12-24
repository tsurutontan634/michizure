// ミニゲームの進行: 遊び方 → 用意(2人とも決定) → 開始の合図 → 本番 → 結果
import { BTN } from '../core/types.ts';
import type { Fx, Pads } from '../core/types.ts';
import { rndInt } from '../core/state.ts';
import { miniOf } from '../mini/index.ts';
import { fairReq, go, stick } from './director.ts';
import { betterScore } from './world.ts';
import type { MiniRec, ResultScene, World } from './world.ts';

export const COUNT_BEAT = 36;
const END_WAIT = 26;

export function stepMini(w: World, pads: Pads, fx: Fx): void {
  const s = w.scene;
  if (s.t !== 'mini') return;
  const def = miniOf(s.id);
  if (!def) {
    go(w, { t: 'hub', at: 'fair' });
    return;
  }
  s.k++;
  switch (s.phase) {
    case 'how':
      for (let i = 0; i < 2; i++) {
        if (pads[i].pressed & BTN.A && s.k > 10 && !s.ready[i]) {
          s.ready[i] = 1;
          fx('ui_ok');
        }
        if (pads[i].pressed & BTN.B) {
          if (s.ready[i]) s.ready[i] = 0;
          else if (!w.fes) {
            // 縁日めぐりの間は、押し間違いで丸ごと消えないように、ここからは抜けない(やめるのは一時停止から)
            fx('ui_back');
            go(w, fairReq(s.id));
            return;
          }
        }
      }
      if (s.ready[0] && s.ready[1]) {
        s.phase = 'count';
        s.k = 0;
        s.m = def.mode.init({ first: s.first }, rndInt(w, 1 << 30));
        fx('drum_ka');
      }
      break;
    case 'count':
      if (s.k % COUNT_BEAT === 0) {
        if (s.k < COUNT_BEAT * 3) fx('drum_ka');
        else {
          s.phase = 'play';
          s.k = 0;
          fx('whistle');
        }
      }
      break;
    case 'play': {
      def.mode.step(s.m, pads, fx);
      const r = def.mode.result(s.m);
      if (r) {
        s.res = r;
        s.phase = 'end';
        s.k = 0;
        if (r.medal) fx('fanfare');
      }
      break;
    }
    default: // 終わりの見せ場はゲームごとに済んでいるので、すぐ結果へ
      if (s.k >= END_WAIT) finish(w);
  }
}

function finish(w: World): void {
  const s = w.scene;
  if (s.t !== 'mini' || !s.res) return;
  const def = miniOf(s.id);
  const r = s.res;
  const old = w.prog.minis[s.id];
  const rec: MiniRec = old ? { ...old, wins: [old.wins[0], old.wins[1]] } : { best: -1, low: def?.low ? 1 : 0, medal: 0, n: 0, wins: [0, 0] };
  // やり遂げた回だけを記録に残す
  const best = r.ok && betterScore(rec, r.score);
  if (best) rec.best = r.score;
  const gain = Math.max(0, r.medal - rec.medal);
  rec.medal += gain;
  rec.n++;
  if (r.winner >= 0) rec.wins[r.winner as 0 | 1]++;
  w.prog.minis[s.id] = rec;
  w.progN++;
  if (w.fes && w.fes.list[w.fes.got.length] === s.id) w.fes.got.push({ medal: r.medal, winner: r.winner as -1 | 0 | 1 });
  const res: ResultScene = {
    t: 'result', kind: 'mini', id: s.id, k: 0, medal: r.medal, best: best ? 1 : 0, time: 0, deaths: 0, score: r.score, winner: r.winner,
    gu: gain, guMax: 0, blame: [0, 0], awards: def?.awards?.(r) ?? [], at: [0, 0], ready: [0, 0],
  };
  stick(w, r.winner >= 0 ? ((1 - r.winner) as 0 | 1) : -1, 2);
  w.scene = res;
  w.n++;
}
