// 盤面から届いた出来事(fx)を、音・粒・画面の揺れに変える
import { audio } from '../audio/index.ts';
import { SFX } from '../audio/names.ts';
import type { View } from '../core/types.ts';
import { miniOf } from '../mini/index.ts';
import { getLevel } from '../plat/level.ts';
import { FX_LOOK } from '../plat/look.ts';
import type { GameView } from './draw.ts';
import type { World } from './world.ts';

const VOICE = ['', 'voice_yay', 'voice_sorry', 'voice_hey', 'voice_wow'];
/** 音の大きさの調整(省略は1) */
const VOL: Record<string, number> = { land: 0.5, step: 0.4, tick: 0.6, headstep: 0.8, rope_creak: 0.5, crumble: 0.7, arrow: 0.5, arrow_hit: 0.35, laser: 0.5, voice_musubi: 0.55, ui_move: 0.6 };

export function handleFx(v: View, gv: GameView, w: World, name: string, x = 0, y = 0, a = 0, b = 0): void {
  const p = v.parts;
  const s = w.scene;
  if (s.t === 'mini' && s.phase === 'play') {
    const m = miniOf(s.id)?.mode;
    if (m?.onFx) {
      m.onFx(v, name, x, y, a, b);
      return;
    }
  }
  const world = s.t === 'stage' || s.t === 'hub' || s.t === 'tower';
  const pan = world && (x || y) ? gv.plat.pan(x) : 0;
  const far = world && (x || y) ? gv.plat.far(x, y) : 0;
  const play = (n: string, vol = 1, rate?: number) => {
    if (far < 1) audio.sfx(n, { vol: vol * (VOL[n] ?? 1) * (1 - far * 0.85), pan: Math.max(-0.8, Math.min(0.8, pan * 0.7)), ...(rate ? { rate } : {}) });
  };
  const own = FX_LOOK[name];
  if (own && (s.t === 'stage' || s.t === 'hub' || s.t === 'tower')) {
    own({ v, s: s.s, play, emit: (n, px, py, c, d) => p.emit(n, px, py, c, d), squash: (i, n) => gv.plat.squash(i, n), shake: (n) => v.shake(n * (1 - far)) }, x, y, a, b);
    return;
  }
  switch (name) {
    case 'jump':
      play('jump' + a);
      p.emit('jump', x, y);
      gv.plat.squash(a, 7);
      return;
    case 'jump_boost':
      play('jump_boost');
      p.emit('ring', x, y, 22);
      p.emit('jump', x, y);
      gv.plat.squash(a, 9);
      gv.plat.squash(1 - a, -9);
      return;
    case 'land':
      play('land');
      p.emit('land', x, y, 0.5);
      gv.plat.squash(a, -5);
      return;
    case 'land_hard':
      play('land_hard');
      p.emit('land', x, y, 1);
      if (a < 2) gv.plat.squash(a, -11);
      v.shake(a === 2 ? 4 : 1.5);
      return;
    case 'headstep':
      play('headstep');
      gv.plat.squash(1 - a, -9);
      return;
    case 'emote':
      play(VOICE[b] + a);
      return;
    case 'die':
      play('die');
      p.emit('poof', x, y, a);
      if (b === 1) p.emit(gv.plat.theme.liquid.kind === 'lava' ? 'lava' : 'splash', x, y);
      v.shake(6);
      return;
    case 'michizure':
      play('michizure');
      p.emit('thread', x, y, a, b);
      return;
    case 'pop':
      p.emit('poof', x, y, a);
      return;
    case 'respawn':
      if (a === 0) play('respawn');
      p.emit('respawn', x, y, a);
      return;
    case 'lantern1':
      play('lantern1');
      p.emit('spark', x, y, a);
      return;
    case 'lantern2':
      play('lantern2');
      p.emit('sparkle', x, y);
      p.emit('ring', x, y, 60);
      return;
    case 'goal':
      play('goal');
      p.emit('confetti', x, y - 40);
      return;
    case 'gu':
      play('gu');
      p.emit('coin', x, y, b);
      p.emit('sparkle', x, y);
      return;
    case 'brace':
      play('brace');
      p.emit('dust', x, y);
      return;
    case 'count':
      audio.sfx('count', { rate: 1 + (3 - a) * 0.08 });
      return;
    case 'smoke':
      p.emit('smoke', x, y);
      return;
    case 'break':
      play('break');
      p.emit('break', x, y, a);
      if (a === 2) v.shake(7);
      return;
    case 'spring':
      play('spring');
      p.emit('ring', x, y, 18);
      if (a < 2) gv.plat.squash(a, 10);
      return;
    case 'press_down':
      play('press_down');
      p.emit('dust', x, y);
      v.shake(4 * (1 - far));
      return;
    case 'boss_roar':
      play('boss_roar');
      v.shake(9);
      return;
    case 'boom':
      play('boom');
      p.emit('boom', x, y, a || 60);
      v.shake(12 * (1 - far));
      return;
    case 'cannon':
      play('cannon');
      p.emit('smoke', x, y);
      p.emit('ring', x, y, 40);
      v.shake(6);
      return;
    case 'enemy_hit':
      play('enemy_hit');
      p.emit('star', x, y);
      p.emit('smoke', x, y);
      return;
    case 'arrow_hit':
      play('arrow_hit');
      p.emit('spark', x, y);
      return;
    case 'catch':
    case 'grab':
    case 'throw':
      play(name);
      return;
    case 'flip':
      play('flip', 0.8, b ? 1.12 : 1);
      return;
    case 'cord_cut':
      play('rope_yank', 1.1, 1.5);
      play('break', 0.6);
      return;
    case 'cord_tie':
      play('bell');
      play('rope_tight', 0.9, 1.3);
      return;
    case 'tower_rec':
      play('fanfare');
      return;
    case 'tower_end':
      play('boss_roar');
      play('rope_yank', 1.2, 0.8);
      v.shake(11);
      return;
    case 'crumble':
      play('crumble');
      p.emit('dust', x, y);
      return;
    case 'bonk':
      play('bonk');
      p.emit('star', x, y);
      if (a < 2) gv.plat.squash(a, -6);
      return;
    default:
      if (name in SFX) play(name);
  }
}

/** いま流す曲 */
export function musicOf(w: World): string | null {
  const s = w.scene;
  switch (s.t) {
    case 'hub': return 'keidai';
    case 'talk': return s.then.t === 'ending' ? 'ending' : 'keidai';
    case 'stage': return s.end ? null : gvMusic(s.id);
    case 'mini': {
      const m = miniOf(s.id)?.mode;
      return s.phase === 'how' ? 'ennichi' : s.phase === 'end' ? null : s.m && m?.music ? m.music(s.m) : 'mini_fast';
    }
    case 'tower': return s.end ? null : 'tower';
    case 'result': return 'result';
    case 'ending': return 'ending';
    default: return null;
  }
}
const gvMusic = (id: string): string => getLevel(id).def.music;
