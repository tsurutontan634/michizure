// 境内(ハブ)。2人とも同じ鳥居に入って ↑ で、章や縁日の一覧が開く。
import { BTN } from '../core/types.ts';
import type { Fx, Pads } from '../core/types.ts';
import { HATS } from '../art/hats.ts';
import { getLevel } from '../plat/level.ts';
import { overlap } from '../plat/phys.ts';
import { stepPlat } from '../plat/step.ts';
import { MINIS } from '../mini/index.ts';
import { chapterOpen, guTotal, stageOpen, stagesOf, towerOpen } from './chapters.ts';
import { go, startFromMenu } from './director.ts';
import { startFes } from './meguri.ts';
import { stepPick } from './pick.ts';
import type { HubScene, Menu, World } from './world.ts';

/** 2人がいる鳥居。片方だけなら who に入っている人だけのビット */
export function gateAt(s: HubScene): { key: string; to: string; ch: number; both: boolean; in: number } | null {
  const [a, b] = s.s.h;
  const lv = getLevel(s.s.id);
  let half: ReturnType<typeof gateAt> = null;
  for (const e of s.s.e) {
    if (e.t !== 'gate') continue;
    const m = (overlap(a, e) ? 1 : 0) | (overlap(b, e) ? 2 : 0);
    if (!m) continue;
    const d = lv.ents[e.d];
    const r = { key: e.key as string, to: d.to as string, ch: (d.ch ?? 0) as number, both: m === 3, in: m };
    if (m === 3) return r;
    half = r;
  }
  return half;
}

/** 具の数で増える衣装。[必要な具の数] */
export const hatNeed = (id: number): number => (id === 0 ? 0 : id <= 3 ? (id - 1) * 2 : 4 + (id - 3) * 4);
export const hatOpen = (w: World, id: number): boolean => guTotal(w.prog) >= hatNeed(id);

export function stepHub(w: World, pads: Pads, fx: Fx): void {
  const s = w.scene;
  if (s.t !== 'hub') return;
  if (s.menu) {
    stepMenu(w, s, s.menu, pads, fx);
    return;
  }
  stepPlat(s.s, pads, fx);
  if (w.wipe) return;
  const g = gateAt(s);
  if (!g?.both) return;
  if (!((pads[0].pressed | pads[1].pressed) & BTN.UP)) return;
  if (g.to === 'chapter') {
    if (!chapterOpen(w.prog, g.ch)) {
      fx('ui_error');
      return;
    }
    // まだ終えていない最初のステージに合わせておく
    const st = stagesOf(g.ch);
    let sel = st.findIndex((d) => !w.prog.stages[d.id]);
    if (sel < 0) sel = 0;
    s.menu = { kind: 'chapter', ch: g.ch, at: [sel, sel], k: 0, ready: [0, 0] };
  } else if (g.to === 'tower' && !towerOpen(w.prog)) {
    fx('ui_error');
    return;
  } else s.menu = { kind: g.to as Menu['kind'], ch: 0, at: [0, 0], k: 0, ready: [0, 0] };
  fx('ui_ok');
}

/** 縁日の一覧の列の数 */
export const fairCols = (): number => (MINIS.length > 12 ? 5 : 4);
function stepMenu(w: World, s: HubScene, m: Menu, pads: Pads, fx: Fx): void {
  m.k++;
  if (w.wipe) return;
  if (m.kind === 'closet') {
    stepCloset(w, s, m, pads, fx);
    return;
  }
  if (m.kind === 'board') {
    if (m.k > 6 && (pads[0].pressed | pads[1].pressed) & (BTN.A | BTN.B | BTN.UP)) {
      s.menu = null;
      fx('ui_back');
    }
    return;
  }
  const n = m.kind === 'chapter' ? stagesOf(m.ch).length : m.kind === 'fair' ? MINIS.length : 1;
  const cols = m.kind === 'fair' ? fairCols() : 1;
  if (m.k <= 6) return;
  const T = MINIS.length; // 屋台の下の「縁日めぐり」の札
  const n0 = stepPick(m, pads, {
    n: m.kind === 'fair' ? T + 1 : n,
    move: (from, p) => {
      const d = p.pressed & BTN.UP ? -cols : p.pressed & BTN.DOWN ? cols : cols > 1 ? (p.pressed & BTN.RIGHT ? 1 : 0) - (p.pressed & BTN.LEFT ? 1 : 0) : 0;
      if (!d || n < 2) return from;
      let q = from + d;
      if (m.kind === 'fair') {
        if (from === T) return d === cols ? 1 : d === -cols ? Math.min(T - 1, Math.floor((T - 1) / cols) * cols + 1) : from;
        if ((d === cols && q >= T) || (d === -cols && q < 0)) return T;
      }
      if (q < 0) q += Math.ceil(n / cols) * cols;
      if (q >= n) q = d === 1 || cols === 1 ? 0 : q % cols;
      return Math.min(n - 1, q);
    },
    ok: (q) => m.kind !== 'chapter' || stageOpen(w.prog, stagesOf(m.ch)[q]),
    back: true,
  }, fx);
  if (n0 === -2) s.menu = null;
  if (n0 < 0) return;
  if (m.kind === 'chapter') startFromMenu(w, m, n0);
  else if (m.kind === 'fair' && MINIS[n0]) go(w, { t: 'mini', id: MINIS[n0].id });
  else if (m.kind === 'fair') startFes(w);
  else if (m.kind === 'tower') go(w, { t: 'tower' });
  else s.menu = null;
}

/** 着替え。2人が同時に、それぞれ自分の衣装を選ぶ */
function stepCloset(w: World, s: HubScene, m: Menu, pads: Pads, fx: Fx): void {
  for (let i = 0; i < 2; i++) {
    const p = pads[i];
    const me = w.who[(i ^ w.swap) as 0 | 1];
    // pick はマウスで押した所。0=← 1=→ 2=これにする 3=役を入れ替える
    const d = (p.pressed & BTN.RIGHT || p.pick === 1 ? 1 : 0) - (p.pressed & BTN.LEFT || p.pick === 0 ? 1 : 0);
    if (d && !m.ready[i]) {
      let q = me.look.hat;
      for (let k = 0; k < HATS.length; k++) {
        q = (q + d + HATS.length) % HATS.length;
        if (hatOpen(w, HATS[q].id)) break;
      }
      me.look.hat = q;
      fx('ui_move');
    }
    if (p.pressed & BTN.C || p.pick === 3) {
      // 役の入れ替え(ミチとヅレを交代する)
      w.swap = w.swap ? 0 : 1;
      w.p = [w.p[1], w.p[0]]; // 入力の欄も入れ替わる。直前の入力も移さないと、押している間ずっと「いま押した」になる
      m.ready = [0, 0];
      fx('swap');
      return;
    }
    if ((p.pressed & BTN.A || p.pick === 2) && m.k > 6) {
      m.ready[i] ^= 1;
      fx('ui_ok');
    }
    if (p.pressed & BTN.B) {
      m.ready[i] = 1;
      fx('ui_back');
    }
  }
  if (m.ready[0] && m.ready[1]) {
    s.menu = null;
    w.progN++;
  }
}
