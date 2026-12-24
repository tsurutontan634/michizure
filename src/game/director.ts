// 進行役。題名の後から終わりまで、ゲーム全体を1フレームずつ進める(ロールバック通信に渡す Sim)。
import { makePad } from '../core/pad.ts';
import { BTN } from '../core/types.ts';
import type { Fx, Pad, Pads, Sim } from '../core/types.ts';
import { rndInt } from '../core/state.ts';
import { MINIS } from '../mini/index.ts';
import { getLevel, hasStage } from '../plat/level.ts';
import { initPlat, stepPlat, skipSection } from '../plat/step.ts';
import { respawnNow } from '../plat/flow.ts';
import { addTotals, platAwards } from './awards.ts';
import { chapterOpen, nextStage, openChapters, pastChapters, stageOpen, stagesOf, towerOpen } from './chapters.ts';
import { endingScene, stepEnding } from './ending.ts';
import { stepHub } from './hub.ts';
import { fesNext, fesResult, startFes } from './meguri.ts';
import { stepMini } from './minirun.ts';
import { stepPick } from './pick.ts';
import { makeTower, redoFloor, stepTower } from './tower.ts';
import { NO_TAP, newWorld } from './world.ts';
import { leaves } from './siori/all.ts';
import type { Leaf } from './siori/all.ts';
import type { Menu, Pause, Person, Progress, Req, ResultScene, Scene, World } from './world.ts';
import '../levels/all.ts';

export const WIPE_MID = 22; // のれんが閉まりきるフレーム
export const WIPE_END = 46;
export const CALL_BEAT = 34; // せーの!の1拍
export const CALL_GO = CALL_BEAT * 3; // 「ハイ!」
export const CALL_WIN = 45; // 「ハイ!」の前後、この幅のジャンプを数える
export const CALL_END = CALL_GO + 112;

export const go = (w: World, to: Req): void => {
  if (!w.wipe) w.wipe = { k: 0, to };
};

export function makeScene(w: World, r: Req): Scene {
  switch (r.t) {
    case 'talk':
      return { t: 'talk', lines: r.lines, i: 0, k: 0, then: r.then };
    case 'stage':
      if (!hasStage(r.id)) return makeScene(w, { t: 'hub' });
      return { t: 'stage', id: r.id, s: initPlat(r.id, rndInt(w, 1 << 30)), k: 0, end: 0 };
    case 'mini':
      return { t: 'mini', id: r.id, phase: 'how', first: ((w.prog.minis[r.id]?.n ?? 0) & 1) as 0 | 1, k: 0, ready: [0, 0], m: null, res: null };
    case 'fes':
      return fesResult(w);
    case 'ending':
      return endingScene();
    case 'tower':
      return makeTower(w, r.next === 1);
    default: {
      const s = initPlat('hub', rndInt(w, 1 << 30));
      if (r.at) {
        const g = s.e.find((e) => e.t === 'gate' && e.key === r.at);
        if (g)
          for (let i = 0; i < 2; i++) {
            s.h[i].x = g.x + g.w / 2 - 13 + (i ? 20 : -20);
            s.h[i].y = g.y + g.h - s.h[i].h;
          }
      }
      // 鳥居の封印、みやげ、注連縄の絵が見る
      s.x.open = openChapters(w.prog);
      s.x.past = pastChapters(w.prog);
      s.x.fin = w.prog.seen.ending ? 1 : 0;
      s.x.dango = [0, 1, 2].map((j) => (w.prog.seen['dango' + j] ? 1 : 0)); // 結び直しでズレた所
      s.x.tower = towerOpen(w.prog) ? 1 : 0;
      return { t: 'hub', s, menu: r.menu ? { kind: r.menu.kind, ch: 0, at: [r.menu.at, r.menu.at], k: 0, ready: [0, 0] } : null };
    }
  }
}

/** 遊び始めの盤面を作る。req を省くと、記録に合った場面から */
export function freshWorld(who: [Person, Person], prog: Progress, seed: number, req?: Req): World {
  const w = newWorld(seed, who, prog, 0, endingScene());
  const r = req ?? firstReq(w);
  if (r.t === 'talk' && r.seen) prog.seen[r.seen] = 1;
  w.scene = makeScene(w, r);
  return w;
}

/** 遊び始めの場面。まだ何もしていなければ、境内を通らずに最初のステージから */
export function firstReq(w: World): Req {
  if (Object.keys(w.prog.stages).length || w.prog.open) return { t: 'hub' };
  const first = stagesOf(0)[0];
  return first ? stageReq(w, first.id) : { t: 'hub' };
}

/** ステージを始める。初めてなら、先にムスビさまの一言をはさむ */
export function stageReq(w: World, id: string): Req {
  const d = getLevel(id).def;
  const to: Req = { t: 'stage', id };
  if (d.intro?.length && !w.prog.seen['i-' + id]) return { t: 'talk', lines: d.intro, then: to, seen: 'i-' + id };
  return to;
}

function setScene(w: World, r: Req): void {
  if (r.t === 'talk' && r.seen) {
    w.prog.seen[r.seen] = 1;
    w.progN++;
  }
  w.scene = makeScene(w, r);
  if (r.t !== 'mini' && r.t !== 'fes') w.fes = null; // 途中で抜けたら、めぐりはおしまい
  w.n++;
  w.pause = null;
}

const canPause = (w: World): boolean => w.scene.t === 'stage' || w.scene.t === 'mini' || w.scene.t === 'tower' || (w.scene.t === 'hub' && !w.scene.menu);

/** 一時停止で選べるもの。設定と「題名へ」は、選んだ本人の画面だけの用事 */
export function pauseItems(w: World): { id: 'go' | 'redo' | 'skip' | 'set' | 'hub' | 'leave'; name: string }[] {
  const s = w.scene;
  if (s.t === 'hub') return [{ id: 'go', name: 'つづける' }, { id: 'set', name: '設定' }, { id: 'leave', name: '題名へもどる' }];
  const redo = s.t === 'mini' ? '最初からやり直す' : s.t === 'tower' ? 'やり直す(緒が1本切れる)' : '灯籠からやり直す';
  const items = [{ id: 'go' as const, name: 'つづける' }, { id: 'redo' as const, name: redo }, { id: 'set' as const, name: '設定' }, { id: 'hub' as const, name: w.fes ? (w.solo ? 'めぐりをやめて一覧へ' : 'めぐりをやめて境内へ') : w.solo ? '屋台の一覧へ' : '境内へもどる' }];
  // 何度もやられた所は、先へ進めるようにする(メダルは付かない)
  if (s.t === 'stage' && !s.end && s.s.fails >= SKIP_AFTER) return [...items.slice(0, 2), { id: 'skip', name: '次の灯籠へ飛ばす' }, ...items.slice(2)];
  return items;
}

/** 同じ区画でこの回数やられたら、飛ばせるようになる */
export const SKIP_AFTER = 6;

/** しおりを直接押したときの番号(pad.pick)。項目は 0 から */
export const PICK_MOVE = 100;
export const PICK_PAGE = 200;
/** 見本を1回見せ終えてから、次へ進むまで */
const SHOW_REST = 24;
/** しおりの中の操作。閉じるなら false */
function stepBook(p: Pause, book: Leaf[], pad: Pad, fx: Fx): boolean {
  const go = (pg: number, mv: number): void => {
    fx(pg === p.pg ? 'ui_move' : 'siori_turn');
    p.pg = pg;
    p.mv = mv;
    p.mt = 0;
  };
  const n = book[p.pg].moves.length;
  if (pad.pressed & BTN.UP) go(p.pg, (p.mv + n - 1) % n);
  else if (pad.pressed & BTN.DOWN) go(p.pg, (p.mv + 1) % n);
  else if (pad.pressed & BTN.RIGHT && p.pg < book.length - 1) go(p.pg + 1, 0);
  else if (pad.pressed & BTN.LEFT) {
    if (p.pg === 0) return false;
    go(p.pg - 1, 0);
  } else if (pad.pressed & BTN.A) p.mt = 0;
  else if (pad.pressed & BTN.B) return false;
  return true;
}

function stepPause(w: World, pads: Pads, fx: Fx): void {
  const p = w.pause!;
  const items = pauseItems(w);
  const n = items.length;
  const book = leaves(w);
  p.t++;
  if (book.length) {
    p.mt++;
    if (p.t === 13) fx('siori_open'); // 表紙が開き始めるとき(siori/view.ts)
    const l = book[p.pg];
    if (p.mt >= Math.round(l.moves[p.mv].m.show.sec * 60) + SHOW_REST) {
      p.mt = 0;
      if (!p.on) p.mv = (p.mv + 1) % l.moves.length; // 眺めているだけなら、順に見せる
    }
  }
  for (let i = 0; i < 2; i++) {
    const pad = pads[i];
    if (pad.pick !== null && pad.pick >= PICK_MOVE && book.length) {
      const pg = pad.pick >= PICK_PAGE ? pad.pick - PICK_PAGE : p.pg;
      const mv = pad.pick >= PICK_PAGE ? 0 : pad.pick - PICK_MOVE;
      if (!book[pg]?.moves[mv]) continue;
      fx(pg === p.pg ? 'ui_move' : 'siori_turn');
      p.on = 1;
      p.pg = pg;
      p.mv = mv;
      p.mt = 0;
      continue;
    }
    if (p.on && pad.pick === null && !(pad.pressed & BTN.START)) {
      if (!stepBook(p, book, pad, fx)) {
        p.on = 0;
        fx('ui_back');
      }
      continue;
    }
    if (pad.pressed & BTN.RIGHT && book.length) {
      p.on = 1;
      p.mt = 0;
      fx('ui_move');
      continue;
    }
    if (pad.pressed & BTN.UP) {
      p.sel = (p.sel + n - 1) % n;
      fx('ui_move');
    }
    if (pad.pressed & BTN.DOWN) {
      p.sel = (p.sel + 1) % n;
      fx('ui_move');
    }
    if (pad.pressed & (BTN.B | BTN.START)) {
      w.pause = null;
      fx('ui_back');
      return;
    }
    if (pad.pick !== null && pad.pick < n) p.sel = pad.pick;
    if (pad.pressed & BTN.A || (pad.pick !== null && pad.pick < n)) {
      fx('ui_ok');
      const id = items[p.sel].id;
      if (id === 'set') {
        fx('my_settings', 0, 0, i);
        return;
      }
      w.pause = null;
      if (id === 'redo') {
        const sc = w.scene;
        if (sc.t === 'stage' && !sc.end) respawnNow(sc.s, fx);
        else if (sc.t === 'mini') go(w, { t: 'mini', id: sc.id });
        else if (sc.t === 'tower') redoFloor(sc, fx);
      } else if (id === 'skip') {
        if (w.scene.t === 'stage') skipSection(w.scene.s, fx);
      } else if (id === 'hub') go(w, w.solo && w.scene.t === 'mini' ? fairReq(w.scene.id) : { t: 'hub', at: homeGate(w) });
      else if (id === 'leave') fx('my_leave', 0, 0, i);
      return;
    }
  }
}
/** 境内へ戻ったとき、どの鳥居の前に立つか */
export function homeGate(w: World): string {
  const s = w.scene;
  if (s.t === 'stage') return 'ch' + getLevel(s.id).def.ch;
  if (s.t === 'mini') return 'fair';
  if (s.t === 'tower') return 'tower';
  if (s.t === 'result') return s.kind === 'mini' || s.kind === 'fes' ? 'fair' : s.kind === 'tower' ? 'tower' : 'ch' + getLevel(s.id).def.ch;
  return '';
}

function stepTalk(w: World, pads: Pads, fx: Fx): void {
  const s = w.scene;
  if (s.t !== 'talk') return;
  s.k++;
  const len = [...(s.lines[s.i] ?? '')].length;
  const full = len * 2 + 6; // 文字送りが終わるフレーム
  if (s.k < full && s.k % 5 === 1) fx('voice_musubi', 480, 200, s.k);
  const press = (pads[0].pressed | pads[1].pressed) & BTN.A;
  const skip = (pads[0].pressed | pads[1].pressed) & BTN.START;
  if (skip) {
    go(w, s.then);
    return;
  }
  if (press) {
    if (s.k < full) s.k = full;
    else if (s.i < s.lines.length - 1) {
      s.i++;
      s.k = 0;
      fx('ui_move');
    } else go(w, s.then);
  }
}

function stepStage(w: World, pads: Pads, fx: Fx): void {
  const sc = w.scene;
  if (sc.t !== 'stage') return;
  sc.k++;
  if (sc.end) {
    if (++sc.end === 70) toStageResult(w);
    else stepPlat(sc.s, pads, fx);
    return;
  }
  stepPlat(sc.s, pads, fx);
  if (sc.s.over) sc.end = 1;
}

/** メダル: 金=目安の時間と道連れの両方、銀=どちらか、銅=クリア */
export function stageMedal(id: string, time: number, deaths: number): number {
  const par = getLevel(id).def.par ?? { time: 180, deaths: 5 };
  const a = time <= par.time * 60;
  const b = deaths <= par.deaths;
  return a && b ? 3 : a || b ? 2 : 1;
}

function toStageResult(w: World): void {
  const sc = w.scene;
  if (sc.t !== 'stage') return;
  const s = sc.s;
  const lv = getLevel(sc.id);
  const full = s.skips === 0; // 飛ばした区画があれば、メダルも時間も記録しない
  const medal = full ? stageMedal(sc.id, s.t, s.deaths) : 0;
  const old = w.prog.stages[sc.id];
  const best = full && (!old?.time || s.t < old.time) ? 1 : 0;
  w.prog.stages[sc.id] = old
    ? { time: best ? s.t : old.time, deaths: full ? Math.min(old.medal ? old.deaths : s.deaths, s.deaths) : old.deaths, medal: Math.max(old.medal, medal), gu: old.gu | s.gu, n: old.n + 1 }
    : { time: full ? s.t : 0, deaths: s.deaths, medal, gu: s.gu, n: 1 };
  addTotals(w.prog, s.st);
  w.progN++;
  const res: ResultScene = {
    t: 'result', kind: 'stage', id: sc.id, k: 0, medal, best: best as 0 | 1, time: s.t, deaths: s.deaths, score: 0, winner: -1,
    gu: s.gu, guMax: lv.guCount, blame: [s.st.blame[0], s.st.blame[1]], awards: platAwards(s.st, w.aw), at: [0, 0], ready: [0, 0],
  };
  w.aw = res.awards.map((a) => a.name);
  const [a, b] = s.st.blame;
  stick(w, a > b ? 0 : b > a ? 1 : -1, 1);
  w.scene = res;
  w.n++;
}
/** 結果発表の途中で、足を引っ張った方のおでこに札を貼る。次の結果まで、はがれない */
export const FUDA_AT = 94;
export function stick(w: World, hero: -1 | 0 | 1, kind: number): void {
  w.fuda = [0, 0];
  if (hero >= 0) w.fuda[hero ^ w.swap] = kind;
}

/** 結果の画面で選べるもの */
export function resultItems(w: World, s: ResultScene): readonly string[] {
  const home = w.solo ? 'おしまい' : '境内へ';
  if (s.kind === 'mini' && w.fes) return [fesNext(w.fes) ? 'つぎの屋台へ' : `${w.fes.list.length}軒の成績を見る`, w.solo ? home : 'めぐりをやめる'];
  return { stage: ['つぎへ', 'もう一回', '境内へ'], mini: ['もう一回', 'ほかの屋台', home], tower: ['もう一回', '境内へ'], fes: ['もう一回り', home] }[s.kind];
}
/** 屋台の一覧を開いた境内。カーソルは、いま遊んでいた屋台に合わせておく */
export const fairReq = (id: string): Req => ({ t: 'hub', at: 'fair', menu: { kind: 'fair', at: Math.max(0, MINIS.findIndex((m) => m.id === id)) } });

function stepResult(w: World, pads: Pads, fx: Fx): void {
  const s = w.scene;
  if (s.t !== 'result') return;
  s.k++;
  if (s.k === 20) fx('drum_roll');
  if (s.k === 70) fx('medal', 0, 0, s.medal);
  if (s.k === FUDA_AT && (w.fuda[0] || w.fuda[1])) fx('fuda');
  const reveal = 100;
  s.awards.forEach((_, i) => {
    if (s.k === reveal + i * 46) fx('award', 0, 0, i);
  });
  const open = reveal + s.awards.length * 46 + 10;
  if (s.k < open) {
    // 待ちきれなければ飛ばせる
    if ((pads[0].pressed | pads[1].pressed) & BTN.A && s.k > 30) s.k = open;
    return;
  }
  const n = resultItems(w, s).length;
  const sel = stepPick(s, pads, { n, move: (q, p) => (q + (p.pressed & (BTN.DOWN | BTN.RIGHT) ? 1 : 0) - (p.pressed & (BTN.UP | BTN.LEFT) ? 1 : 0) + n) % n }, fx);
  if (sel < 0 || w.wipe) return;
  if (s.kind === 'stage') {
    if (sel === 1) go(w, { t: 'stage', id: s.id });
    else if (sel === 2) go(w, { t: 'hub', at: homeGate(w) });
    else {
      const d = getLevel(s.id).def;
      const nx = nextStage(s.id);
      let to: Req = nx ? stageReq(w, nx.id) : d.ch === 10 ? { t: 'ending' } : { t: 'hub', at: homeGate(w) };
      if (d.outro?.length && !w.prog.seen['o-' + s.id]) to = { t: 'talk', lines: d.outro, then: to, seen: 'o-' + s.id };
      go(w, to);
    }
  } else if (s.kind === 'fes') {
    if (sel === 0) startFes(w);
    else go(w, { t: 'hub', at: 'fair' });
  } else if (s.kind === 'mini' && w.fes) {
    const id = fesNext(w.fes);
    go(w, sel ? { t: 'hub', at: 'fair' } : id ? { t: 'mini', id } : { t: 'fes' });
  } else if (s.kind === 'mini') {
    if (sel === 0) go(w, { t: 'mini', id: s.id });
    else go(w, sel === 1 ? fairReq(s.id) : { t: 'hub', at: 'fair' });
  } else if (sel === 0) go(w, { t: 'tower' });
  else go(w, { t: 'hub', at: 'tower' });
}

function stepCall(w: World, pads: Pads, fx: Fx): void {
  if (!w.call || w.call.t > CALL_GO + CALL_WIN) {
    for (let i = 0; i < 2; i++)
      if (pads[i].pressed & BTN.CALL) {
        w.call = { t: 0, by: i as 0 | 1, a: [NO_TAP, NO_TAP] };
        fx('count', 0, 0, 3);
        return;
      }
  }
  if (!w.call) return;
  const { a, by } = w.call;
  const t = ++w.call.t;
  // 2人のジャンプが「ハイ!」からどれだけずれたか。いちばん近い1回だけを見る
  const off = t - CALL_GO;
  if (off >= -CALL_WIN && off <= CALL_WIN) for (const i of [0, 1] as const) if (pads[i].pressed & BTN.A && Math.abs(off) < Math.abs(a[i])) a[i] = off;
  if (off === CALL_WIN && (w.scene.t === 'stage' || w.scene.t === 'tower') && a[0] !== NO_TAP && a[1] !== NO_TAP && Math.abs(a[0] - a[1]) > 15) w.scene.s.st.callMiss[by]++;
  if (t === CALL_BEAT) fx('count', 0, 0, 2);
  else if (t === CALL_BEAT * 2) fx('count', 0, 0, 1);
  else if (t === CALL_GO) fx('count_go');
  else if (t >= CALL_END) w.call = null;
}

const FROZEN: Pads = [0, 1].map(() => ({ held: 0, pressed: 0, released: 0, x: 0, y: 0, emote: 0, aim: null, far: null, pick: null }) as Pad) as unknown as Pads;

export const director: Sim<World> = {
  step(w, in0, in1, fx) {
    w.f++;
    const a = w.swap ? in1 : in0;
    const b = w.swap ? in0 : in1;
    let pads: Pads = [makePad(a, w.p[0]), makePad(b, w.p[1])];
    w.p = [a, b];
    stepCall(w, pads, fx);
    if (w.wipe) {
      const k = ++w.wipe.k;
      if (k === WIPE_MID) setScene(w, w.wipe.to);
      if (k >= WIPE_END) w.wipe = null;
      if (k < WIPE_MID + 8) return;
      if (k < WIPE_MID + 14) pads = FROZEN;
    }
    if (w.pause) {
      stepPause(w, pads, fx);
      return;
    }
    if (canPause(w) && !w.wipe && (pads[0].pressed | pads[1].pressed) & BTN.START) {
      w.pause = { by: pads[0].pressed & BTN.START ? 0 : 1, sel: 0, t: 0, on: 0, pg: 0, mv: 0, mt: 0 };
      fx('ui_ok');
      return;
    }
    switch (w.scene.t) {
      case 'talk': stepTalk(w, pads, fx); break;
      case 'hub': stepHub(w, pads, fx); break;
      case 'stage': stepStage(w, pads, fx); break;
      case 'mini': stepMini(w, pads, fx); break;
      case 'tower': stepTower(w, pads, fx); break;
      case 'result': stepResult(w, pads, fx); break;
      case 'ending': stepEnding(w, pads, fx); break;
      default: break;
    }
  },
};

/** 章の一覧で選んだステージを始める */
export function startFromMenu(w: World, m: Menu, n: number): void {
  const d = stagesOf(m.ch)[n];
  if (d && chapterOpen(w.prog, m.ch) && stageOpen(w.prog, d)) go(w, stageReq(w, d.id));
}
