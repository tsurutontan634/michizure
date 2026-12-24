// 終章 結びの絵・粒・音。10-4 第1段階(海苔を巻く)と、共通の出来事。第2・第3段階は fin2.ts
import { PAL, fade } from '../../art/ink.ts';
import { drawHero } from '../../art/hero.ts';
import { drawMusubi } from '../../art/musubi.ts';
import type { MusubiMood } from '../../art/musubi.ts';
import { TAU, clamp, circle, face, lerp, lump, putAt, sin, smooth, spr, wire } from '../../art/props/kit.ts';
import { registerPart } from '../../art/parts.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook, registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import type { Ent } from '../state.ts';
import { K1, bodyTop, plan1 } from '../ents/fin.ts';
import { FIN, finOf } from '../rules/fin.ts';
import { BANDS, COL, arc, noriBand, noriRibbon, pathArrow, sayStrip, threads } from './fin-kit.ts';
import './fin2.ts';

type C2D = CanvasRenderingContext2D;
export const was = (e: Ent, k: LookCtx): Ent => k.prev.e.find((o) => o.id === e.id) ?? e;
/** 補間した値 */
export const mid = (e: Ent, k: LookCtx, key: string): number => {
  const p = was(e, k)[key];
  return typeof p === 'number' && Math.abs(e[key] - p) < 90 ? lerp(p, e[key], k.v.a) : e[key];
};

// 画面側だけの記憶: 海苔が巻かれていく様子と、傾き
const grow = [0, 0];
let growN = -1;

function god1(c: C2D, e: Ent, k: LookCtx): void {
  const cx = mid(e, k, 'cx');
  const z = mid(e, k, 'z');
  const sq = mid(e, k, 'sq');
  const P = plan1(e.n);
  const t = e.k;
  const st = finOf(k.s);
  let mood: MusubiMood = 'angry';
  let arms = 0;
  let talk = 0;
  let tilt = 0;
  if (e.act === 'maki') {
    mood = 'shock';
    tilt = sin(e.at * 0.32) * 0.12 * clamp(1 - e.at / K1.wrap, 0, 1);
    arms = 1;
  } else if (e.act === 'end') {
    mood = 'shock';
    arms = 1;
    tilt = sin(e.at * 0.5) * 0.05;
  } else if (e.moan) {
    mood = 'sad';
    talk = 0.5;
    tilt = sin(k.time * 5) * 0.02;
  } else {
    const mu = t - P.ume;
    if (mu > 0 && mu < K1.ume + 8) talk = 1;
    const mm = t - P.muchi;
    if (mm > 0 && mm < K1.muchi + K1.sweep) arms = 1;
    if (P.jump.some((j) => t > j + K1.tele && t < j + K1.tele + K1.air)) arms = 0.8;
  }
  if (e.furi) tilt = sin(k.time * 40) * 0.05;
  // 跳んでいるときの影。踏まれる所を見せる
  if (z > 3 || P.jump.some((j) => t > j && t < j + K1.tele)) {
    const a = e.act === 'fight' ? 0.22 + 0.2 * sin(k.time * 16) ** 2 : 0.15;
    c.fillStyle = fade(PAL.umeD, a);
    c.beginPath();
    c.ellipse(cx, e.fy + 2, K1.base * Math.max(0.3, 1.05 - z / 700), 9, 0, 0, TAU);
    c.fill();
  }
  c.save();
  c.translate(cx, e.fy - z);
  c.scale(1 / Math.sqrt(sq), sq);
  drawMusubi(c, { x: 0, y: 0, size: K1.H, t: k.time, mood, talk, tilt, arms, look: [clamp((k.at[0].x + k.at[1].x) / 2 - cx, -160, 160) / 160, 0.3] });
  // 巻いた海苔。1周ごとに上へ増える。巻きかけの1周は、上半分が ミチ、下半分が ヅレ の分
  if (tilt) {
    c.translate(0, -K1.H / 2);
    c.rotate(tilt);
    c.translate(0, K1.H / 2);
  }
  c.scale(K1.H / 100, K1.H / 100);
  c.translate(0, -50);
  const done = e.act === 'fight' ? e.n : Math.max(0, e.n - (e.at < 1 ? 1 : 0));
  for (let i = 0; i < Math.min(3, done); i++) noriBand(c, BANDS[i][0], BANDS[i][1], 0, 1, i * 9);
  if (e.act === 'fight' && e.n < 3) {
    if (growN !== e.n) {
      growN = e.n;
      grow[0] = grow[1] = 0;
    }
    const [y0, y1] = BANDS[e.n];
    const m = (y0 + y1) / 2;
    for (const i of [0, 1] as const) {
      grow[i] += (clamp(st.p[i], 0, 1) - grow[i]) * Math.min(1, k.v.dt * 9);
      const g = grow[i];
      const right = st.side[i] === 1; // いまいる側から、巻き始めの側へ
      noriBand(c, i ? m : y0, i ? y1 : m, right ? 0 : 1 - g, right ? g : 1, i * 5 + e.n);
    }
  }
  c.restore();
  if (e.moan) {
    // 息切れ
    for (let i = 0; i < 2; i++) {
      const u = (k.time * 1.1 + i * 0.5) % 1;
      c.fillStyle = fade(PAL.paperL, 0.8 * (1 - u));
      c.beginPath();
      c.ellipse(cx + (i ? 1 : -1) * (70 + u * 40), e.fy - 96 - u * 26, 9 + u * 9, 7 + u * 7, 0, 0, TAU);
      c.fill();
    }
  }
}

/** 昆布のムチ。予告の間は、なぐ高さを帯で見せる */
function kombu(c: C2D, e: Ent, k: LookCtx): void {
  const mm = e.k + k.v.a - plan1(e.n).muchi;
  if (e.act !== 'fight' || mm < 0 || mm > K1.muchi + K1.sweep + 8) return;
  const q = k.lv.secs[e.sec];
  const y0 = e.fy - T * 8.4;
  const y1 = e.fy - T * 4.7;
  if (mm < K1.muchi) {
    const a = 0.1 + 0.16 * sin(mm * 0.4) ** 2;
    c.save();
    c.beginPath();
    c.rect(q.x, y0, q.w, y1 - y0);
    c.clip();
    c.fillStyle = fade(PAL.umeD, a);
    c.fillRect(q.x, y0, q.w, y1 - y0);
    c.strokeStyle = fade(PAL.umeL, a * 1.5);
    c.lineWidth = 10;
    c.beginPath();
    for (let x = -4; x < 34; x++) {
      c.moveTo(q.x + x * 32 + mm * 0.8, y1);
      c.lineTo(q.x + x * 32 + 80 + mm * 0.8, y0);
    }
    c.stroke();
    c.restore();
  }
  const w = clamp((mm - K1.muchi) / 9, 0, 1);
  const back = clamp((mm - K1.muchi - K1.sweep) / 8, 0, 1);
  const L = lerp(46, T * 15, w) * (1 - back);
  const yb = e.fy - T * 6.1 + (1 - w) * -40;
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [];
    for (let j = 0; j <= 22; j++) {
      const u = j / 22;
      const curl = (1 - w) * 5.6 * u;
      pts.push(w < 1 && w > 0 ? [e.cx + s * (40 + L * u), yb + sin(u * 9 - mm * 0.7) * 26 * u] : w ? [e.cx + s * (40 + L * u), yb + sin(u * 12 - mm * 0.9) * 20 * (0.3 + u)] : [e.cx + s * (62 + 34 * (1 - u) * Math.cos(curl + mm * 0.12)), yb + 20 + 34 * (1 - u) * Math.sin(curl + mm * 0.12)]);
    }
    c.save();
    c.lineCap = c.lineJoin = 'round';
    for (const [lw, col] of [[27, PAL.paperL], [21, '#33402a'], [8, '#6f7f45']] as const) {
      c.lineWidth = lw;
      c.strokeStyle = col;
      c.beginPath();
      for (const p of pts) c.lineTo(p[0], p[1]);
      c.stroke();
    }
    c.restore();
  }
}

/** だれが上で、だれが下か。道すじの矢印と、頭の上の札 */
function roles(c: C2D, e: Ent, k: LookCtx): void {
  if (e.act !== 'fight' || k.s.dead) return;
  const st = finOf(k.s);
  const cx = mid(e, k, 'cx');
  const top = bodyTop(e);
  for (const i of [0, 1] as const) {
    if (st.p[i] === 1) continue;
    const s = st.side[i];
    const over = (i === 0) === (s === -1);
    const a = 0.85;
    if (over) pathArrow(c, arc(cx + s * 118, e.fy - 150, cx - s * 118, e.fy - 150, Math.max(150, e.fy - 150 - top + 60)), COL[i], k.time, a);
    else pathArrow(c, [[cx + s * 138, e.fy - 12], [cx - s * 128, e.fy - 12]], COL[i], k.time, a);
  }
  for (const i of [0, 1] as const) {
    const h = k.s.h[i];
    const x = k.at[i].x + h.w / 2;
    const y = k.at[i].y - 24;
    const over = (i === 0) === (st.side[i] === -1);
    const p = st.p[i];
    const pop = clamp((k.s.f - st.pf[i]) / 8, 0, 1);
    const s = p === 1 ? 'まいた!' : p === -1 ? 'ぎゃく!' : over ? '上をこえる' : '下をくぐる';
    c.save();
    // 2人が近いときは、札が重ならないよう片方を1段上へ
    const o = k.at[1 - i];
    const lift = i && Math.abs(o.x - k.at[i].x) < 96 && Math.abs(o.y - k.at[i].y) < 40 ? 28 : 0;
    c.translate(clamp(x, 60, k.lv.W * T - 60), y - 8 - lift);
    c.scale(1 + (1 - pop) * 0.6, 1 + (1 - pop) * 0.6);
    const w = s.length * 14 + 18;
    c.beginPath();
    c.roundRect(-w / 2, -12, w, 24, 8);
    c.fillStyle = p === 1 ? PAL.gold : COL[i];
    c.strokeStyle = PAL.paperL;
    c.lineWidth = 5;
    c.stroke();
    c.fill();
    text(c, s, 0, 1, { size: 14, align: 'center', base: 'middle', color: p === 1 ? PAL.ink : PAL.white });
    c.restore();
  }
}

registerEntLook('kami_atama', () => {});
registerEntLook('ume', (c, e, _d, _k, layer) => {
  if (layer !== 'front') return;
  putAt(c, UME(), e.x + 14, e.y + 14, e.rot / 17);
});
const UME = () =>
  spr('fin_ume', -26, -26, 26, 26, () => {
    lump(circle(0, 0, 18, 17), PAL.ume, PAL.umeD, PAL.umeL, 4, 2);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      wire([Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a + 0.5) * 11, Math.sin(a + 0.5) * 11, Math.cos(a + 0.3) * 16, Math.sin(a + 0.3) * 16], PAL.umeD, 1.8);
    }
    face(circle(-6, -7, 4, 2.6), '#ffd0d4', '#ffd0d4');
  }, { edge: 4, edgeCol: PAL.paperL, shadow: 0.2 });

registerEntLook('kami1', (c, e, _d, k, layer) => {
  if (k.s.sec !== e.sec) return;
  if (layer === 'hud') {
    threads(c, 9 - e.n, e.act === 'maki' ? clamp(1 - e.at / 40, 0, 1) : 0, k.time);
    sayStrip(c, e, k);
  } else if (layer === 'mid') god1(c, e, k);
  else if (layer === 'front') {
    kombu(c, e, k);
    roles(c, e, k);
  }
});

registerRuleLook('fin', {
  back(c, k) {
    const st = finOf(k.s);
    if (st.mode !== 'nori' || k.s.dead) return;
    const e = k.s.e.find((o) => o.t === 'kami1' && o.sec === k.s.sec);
    if (!e) return;
    // 海苔の端は、それぞれの手から神様の体のふちへ
    const n = Math.min(2, e.n);
    const cx = mid(e, k, 'cx');
    const y = bodyTop(e) + K1.H * e.sq * ((BANDS[n][0] + BANDS[n][1]) / 200 + 0.5);
    const w = K1.H * (n === 1 ? 0.24 : n === 2 ? 0.36 : 0.47);
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const side = h.x + h.w / 2 >= e.cx ? 1 : -1;
      noriRibbon(c, k.at[i].x + h.w / 2 - side * 8, k.at[i].y + h.h * 0.56, cx + side * w, y, k.time, { pull: st.pull, seed: i * 2 });
    }
  },
  front(c, k) {
    // 次の場へ引っぱり上げられている間(盤面から外れているので、ここで描く)
    const st = finOf(k.s);
    if (!st.go) return;
    const t = st.go.t + k.v.a;
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const x = k.at[i].x + h.w / 2;
      const y = k.at[i].y + h.h;
      if (st.mode === 'nori') noriRibbon(c, x, y - 30, x + (480 - x) * 0.5, y - 330, k.time, { pull: 0.6, seed: i });
      drawHero(c, { who: i, x, y, face: i ? -1 : 1, act: 'panic', t: k.time, vx: 0, vy: -8, mood: 'scared', angle: sin(t * 0.13 + i * 2) * 0.5, outfit: k.v.looks[i] });
    }
  },
  cam(t, k) {
    const g = finOf(k.s).go;
    if (!g) return;
    const a = k.lv.secs[k.s.sec];
    const b = k.lv.secs[g.to];
    const u = smooth((g.t + k.v.a) / FIN.go);
    t.x = lerp(a.x + a.w / 2, b.x + b.w / 2, u);
    t.y = lerp(a.y + a.h / 2, b.y + b.h / 2, u);
    t.free = true;
  },
  pose(p, i, k) {
    const st = finOf(k.s);
    if (st.mode === 'te' && st.te[i].t > 1) p.alpha = 0;
    if (k.s.h[i].act === 'dizzy') p.mood = 'dizzy';
  },
});

// 梅干しの汁
registerPart('fin_shiru', (k, x, y) => {
  for (let i = 0; i < 12; i++) {
    const p = k.add('dot', i % 3 ? PAL.ume : PAL.umeL, x + k.r(-6, 6), y + k.r(-4, 4), k.r(0.3, 0.55));
    k.shoot(p, -Math.PI / 2 + k.r(-1.2, 1.2), k.r(90, 230));
    p.g = 620;
    p.size = k.r(0.6, 1.3);
  }
});
// ---- 出来事 → 音・粒・揺れ ----
registerFxLook('fin_go', (f) => { f.play('wind'); f.play('voice_wow0', 0.8); f.play('voice_wow1', 0.8); });
registerFxLook('fin_fumu', (f, x, y) => { f.play('squash'); f.emit('land', x, y, 1); });
registerFxLook('fin_han', (f, x, y, i, ok) => {
  if (ok > 0) {
    f.play('switch_on');
    f.play('catch', 0.8, i ? 0.9 : 1.1);
    f.emit('sparkle', x, y, 26);
    f.emit('ring', x, y, 30);
  } else f.play(ok < 0 ? 'ui_error' : 'switch_off', 0.8);
});
registerFxLook('fin_kamae', (f) => f.play('crumble', 1, 0.6));
registerFxLook('fin_tobu', (f, x, y) => { f.play('jump_boost', 1, 0.55); f.play('wind', 0.6, 0.7); f.emit('land', x, y, 1); });
registerFxLook('fin_dosun', (f, x, y) => {
  f.play('press_down');
  f.play('land_hard', 1, 0.6);
  for (const d of [-1, 1]) f.emit('land', x + d * 60, y, 1);
  f.emit('rice', x, y - 10, 60);
  f.shake(12);
});
registerFxLook('fin_ume_ready', (f) => f.play('voice_musubi', 1, 0.8));
registerFxLook('fin_pu', (f, x, y) => { f.play('throw', 1, 0.8); f.play('voice_musubi', 1.2, 1.3); f.emit('ring', x, y, 26); });
registerFxLook('fin_ume_ton', (f, x, y) => { f.play('box', 0.8); f.emit('land', x, y, 0.6); });
registerFxLook('fin_ume_pop', (f, x, y) => { f.play('squash', 0.7, 1.2); f.emit('fin_shiru', x, y); });
registerFxLook('fin_muchi_ready', (f) => { f.play('rope_creak', 1, 0.8); f.play('voice_musubi', 1, 0.7); });
registerFxLook('fin_muchi', (f) => { f.play('rope_yank', 1.2, 0.8); f.play('wind', 1, 1.4); f.shake(5); });
registerFxLook('fin_pechi', (f, x, y, i) => { f.play('enemy_hit'); f.play(i ? 'voice_wow1' : 'voice_wow0'); f.emit('star', x, y, 7); f.squash(i, -10); f.shake(4); });
registerFxLook('fin_yure', (f) => f.play('crumble', 1, 0.8));
registerFxLook('fin_furi', (f, x, y, i) => { f.play('spring'); f.play(i ? 'voice_wow1' : 'voice_wow0'); f.emit('land', x, y, 0.8); });
registerFxLook('fin_maki', (f, x, y, n) => {
  f.play('rope_tight', 1.2);
  f.play('boss_hit');
  f.play('drum_don', 1, 1 - n * 0.06);
  f.play('boss_roar', 0.5, 1.2);
  f.emit('ring', x, y, 120);
  f.emit('ring', x, y, 70);
  f.emit('sparkle', x, y, 90);
  f.emit('rice', x, y - 40, 90);
  f.shake(13);
});
registerFxLook('fin_nigeru', (f, x, y) => { f.play('boss_roar', 1, 1.1); f.play('jump_boost', 1, 0.5); f.emit('land', x, y, 1); f.emit('smoke', x, y, 2); f.shake(14); });
