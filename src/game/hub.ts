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
    s.menu = { kind: 'chapter', ch: g.ch, sel, k: 0, ready: [0, 0] };
  } else if (g.to === 'tower' && !towerOpen(w.prog)) {
    fx('ui_error');
    return;
  } else s.menu = { kind: g.to as Menu['kind'], ch: 0, sel: 0, k: 0, ready: [0, 0] };
  fx('ui_ok');
}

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
  const cols = m.kind === 'fair' ? 4 : 1;
  for (let i = 0; i < 2; i++) {
    const p = pads[i];
    let d = 0;
    if (p.pressed & BTN.LEFT) d = cols > 1 ? -1 : 0;
    if (p.pressed & BTN.RIGHT) d = cols > 1 ? 1 : 0;
    if (p.pressed & BTN.UP) d = -cols;
    if (p.pressed & BTN.DOWN) d = cols;
    if (d && n > 1) {
      let q = m.sel + d;
      if (q < 0) q += Math.ceil(n / cols) * cols;
      if (q >= n) q = d === 1 || cols === 1 ? 0 : q % cols;
      m.sel = Math.min(n - 1, q);
      m.ready = [0, 0];
      fx('ui_move');
    }
    if (p.pressed & BTN.B) {
      if (m.ready[i]) m.ready[i] = 0;
      else s.menu = null;
      fx('ui_back');
      if (!s.menu) return;
    }
    if (p.pressed & BTN.A && m.k > 6 && !m.ready[i]) {
      if (m.kind === 'chapter' && !stageOpen(w.prog, stagesOf(m.ch)[m.sel])) {
        fx('ui_error');
        continue;
      }
      m.ready[i] = 1;
      fx('ui_ok');
    }
  }
  if (!(m.ready[0] && m.ready[1])) return;
  if (m.kind === 'chapter') startFromMenu(w, m);
  else if (m.kind === 'fair' && MINIS[m.sel]) go(w, { t: 'mini', id: MINIS[m.sel].id });
  else if (m.kind === 'tower') go(w, { t: 'tower' });
  else s.menu = null;
}

/** 着替え。2人が同時に、それぞれ自分の衣装を選ぶ */
function stepCloset(w: World, s: HubScene, m: Menu, pads: Pads, fx: Fx): void {
  for (let i = 0; i < 2; i++) {
    const p = pads[i];
    const me = w.who[(i ^ w.swap) as 0 | 1];
    const d = (p.pressed & BTN.RIGHT ? 1 : 0) - (p.pressed & BTN.LEFT ? 1 : 0);
    if (d && !m.ready[i]) {
      let q = me.look.hat;
      for (let k = 0; k < HATS.length; k++) {
        q = (q + d + HATS.length) % HATS.length;
        if (hatOpen(w, HATS[q].id)) break;
      }
      me.look.hat = q;
      fx('ui_move');
    }
    if (p.pressed & BTN.C) {
      // 役の入れ替え(ミチとヅレを交代する)
      w.swap = w.swap ? 0 : 1;
      m.ready = [0, 0];
      fx('swap');
      return;
    }
    if (p.pressed & BTN.A && m.k > 6) {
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
