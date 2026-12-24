// 縁日「二人三脚」いち・に・さんきゃく。盤面は sankyaku/sim.ts、絵は sankyaku/art.ts
import { PAL } from '../art/ink.ts';
import { drawFace } from '../art/hero.ts';
import { keycap, text } from '../art/ui.ts';
import { registerSfx } from '../audio/index.ts';
import { clamp, lerp } from '../core/dmath.ts';
import { BTN, VIEW_W } from '../core/types.ts';
import type { ModeResult, View } from '../core/types.ts';
import { keyOf } from '../game/labels.ts';
import { banner, cue, drawPops, fair, hudScore, pop, snd } from './kit.ts';
import { registerMini } from './reg.ts';
import { GY, M, PX, boar, box, breadRack, cone, course, duo, gate, ground, gy, hurdle, icon3, level, marks, people, puddle, stopSign, tapeLine } from './sankyaku/art.ts';
import { K, clock, init3, result3, step3, zone } from './sankyaku/sim.ts';
import type { S3 } from './sankyaku/sim.ts';

/** 画面の左上の世界座標。onFx で言葉の場所を決めるのに使う(絵だけ) */
const cam = { x: 0, y: 0, cheer: -9 };
/** 世界を拡大して見せる倍率(2人の足もとが中心) */
const Z = 1.24;

function draw(v: View, s: S3, prev: S3): void {
  const c = v.c;
  const sx = lerp(prev.sx, s.sx, v.a) * M;
  cam.x = sx - PX;
  cam.y = gy(sx / M);
  const cx = cam.x;
  const cy = cam.y;
  fair(v, 400 + cx * 0.35, 0.12);
  c.save();
  c.translate(PX, GY + 6);
  c.scale(Z, Z);
  c.translate(-PX, -GY);
  // 観客。ふだんは手拍子、転ぶと身を乗り出す
  const last = s.x >= K.clap || s.st === 'end';
  const beat = last ? (s.f % 24) / 24 : (s.f % 60) / 60;
  const up = v.time - cam.cheer < 0.8 || (last ? beat < 0.4 : beat < 0.18);
  c.save();
  c.translate(0, gy(sx / M + 3) - cy);
  people(v, cx * 0.96, GY - 34, up, last ? Math.abs(Math.sin(beat * Math.PI)) * 7 : 0);
  c.restore();
  // 仕切りの縄
  c.strokeStyle = PAL.paperL;
  c.lineWidth = 4;
  c.beginPath();
  for (let x = -20; x <= 980; x += 20) c.lineTo(x, gy((x + cx) / M) + GY - cy - 62 + Math.abs(Math.sin(((x + cx) / 180) * Math.PI)) * 7);
  c.stroke();
  for (let q = Math.floor(cx / 180); q * 180 < cx + 1000; q++) {
    const x = q * 180;
    const y = gy(x / M) + GY - cy;
    c.fillStyle = PAL.red;
    c.fill(box(x - cx - 5, y - 70, 10, 38, 3));
    c.fillStyle = PAL.paperL;
    c.fillRect(x - cx - 5, y - 58, 10, 7);
  }
  ground(v, cx, cy);
  c.save();
  c.translate(-cx, -cy);
  const seen = (m: number): boolean => Math.abs(m * M - cx - 480) < 640;
  const Y = (m: number): number => gy(m) + GY;
  K.pud.forEach((m, i) => {
    if (!seen(m)) return;
    puddle(c, m * M, Y(m), !!(s.pud & (1 << i)), v.time);
    if (!(i & 1 && s.pud & (1 << i) && (s.p[0].neck | s.p[1].neck) & 32)) cone(c, m * M - 26, Y(m) - 20, 0.9);
  });
  if (seen(K.bread)) breadRack(c, K.bread * M, Y(K.bread), s.bread, v.time);
  if (seen(K.goal)) {
    gate(c, K.goal * M, Y(K.goal), 0, 0, false);
    if (!s.tape) tapeLine(c, K.goal * M, Y(K.goal), 0);
  }
  if (s.boar < 2 && seen(K.boar)) {
    const x = K.boar * M - 60;
    c.fillStyle = PAL.woodD;
    c.fillRect(x - 5, Y(K.boar) - 130, 10, 112);
    const on = s.boar === 1;
    stopSign(c, x, Y(K.boar) - 132, on ? 1.15 + Math.sin(v.time * 20) * 0.08 : 0.9, on ? Math.sin(v.time * 30) * 0.08 : 0);
  }
  marks(v, s, sx);
  v.parts.draw(c, 'back');
  K.hur.forEach((m, i) => {
    if (seen(m) && !(s.hur & (1 << i) && s.p[0].neck & (1 << i)) && (s.hur & (1 << i) || s.x < m)) hurdle(c, m * M, Y(m), 0);
  });
  duo(v, s, prev);
  if (seen(K.goal)) gate(c, K.goal * M, Y(K.goal), s.tape, s.k + v.a, true);
  // 猪が、手前を右から左へ
  if (s.boar === 1 && s.boarK > 52) {
    const k = s.boarK + v.a;
    boar(c, sx + 760 - (k - 52) * 13.4, cy + GY + 92, 1.75, v.time);
  } else if (s.boar === 2 && s.boarK === 0 && s.st === 'fall' && s.why === 3 && s.k < 50) boar(c, sx - 60 - (s.k + v.a) * 14, cy + GY + 60, 1.5, v.time, true);
  v.parts.draw(c, 'front');
  c.restore();
  c.restore();
  hud(v, s, prev);
  drawPops(v);
}
/** いち・に の大きな札。押す足が光る */
function tags(v: View, s: S3): void {
  const c = v.c;
  const who = v.me < 0 ? -1 : (v.me as 0 | 1);
  const list = who < 0 ? ([0, 1] as const) : ([who] as (0 | 1)[]);
  list.forEach((i) => {
    const p = s.p[i];
    const x0 = list.length > 1 ? (i ? 700 : 260) : 480;
    const next = p.foot >= 0 ? p.foot : p.n & 1;
    for (const n of [0, 1] as const) {
      const on = next === n;
      const held = p.foot === n;
      const x = x0 + (n ? 88 : -88);
      const y = 497 + (held ? 5 : on ? -2 - Math.max(0, Math.sin(v.time * 8)) * 3 : 6);
      const w = on ? 162 : 126;
      const h = on ? 58 : 44;
      c.fillStyle = PAL.paperL;
      c.fill(box(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 16));
      c.fillStyle = on ? (i ? PAL.zureD : PAL.michiD) : PAL.inkL;
      c.fill(box(x - w / 2, y - h / 2, w, h, 13));
      if (held) {
        // 歩幅の目盛り
        c.save();
        c.clip(box(x - w / 2, y - h / 2, w, h, 13));
        c.fillStyle = i ? PAL.zure : PAL.michi;
        c.fillRect(x - w / 2, y - h / 2, w * clamp((p.hold + v.a) / K.maxHold, 0, 1), h);
        c.restore();
      }
      keycap(c, keyOf(n ? 'B' : 'A', i), x - w / 2 + 12, y, { size: on ? 32 : 24, press: held ? 1 : 0, hot: on && !held });
      text(c, held && p.hold > 13 ? (n ? 'にーー' : 'いーーち') : n ? 'に' : 'いち', x + w / 2 - (on ? 46 : 36), y, { size: on ? 31 : 20, font: 'head', align: 'center', base: 'middle', color: PAL.paperL, max: 84 });
    }
  });
}
function hud(v: View, s: S3, prev: S3): void {
  const c = v.c;
  hudScore(v, Number(clock(s).toFixed(1)), K.marks, { unit: '秒', low: true });
  course(v, s);
  const tilt = lerp(prev.tilt, s.tilt, v.a);
  if (s.st === 'go' || s.st === 'stop' || (s.st === 'fall' && s.k < 11)) level(c, PX, GY - 236, tilt, v.time);
  const z = s.st === 'go' ? zone(s) : 0;
  const me: 0 | 1 = v.me === 1 ? 1 : 0;
  const hint = (t: string, key: string): void => {
    cue(v, me, t, key ? 400 : 480, 497, key);
  };
  if (s.st === 'end') {
    if (s.tape) {
      const k = s.k + v.a;
      if (k > 66) banner(v, 'ゴール!', k - 66, 124, { sub: s.falls ? `転んだ回数 ${s.falls}回` : '一度も転ばなかった!', color: PAL.gold, y: 462 });
    } else banner(v, 'ここまで!', s.k, 110, { sub: '日が暮れた', y: 200 });
    return;
  }
  if (s.st === 'down' || s.st === 'bump') hint(s.st === 'down' ? 'せーので起きる!' : 'ばらばら!', s.st === 'down' ? 'A' : '');
  else if (s.boar === 1 && s.boarK > 6 && s.boarK < 118 && s.st === 'go') {
    // 自分たちに関わる警告なので、2人の画面に同じ大きさで
    const q = 1 + Math.sin(v.time * 16) * 0.05;
    c.save();
    c.translate(480, 497);
    c.scale(q, q);
    text(c, '止まれ!! 足を出すな', 0, 0, { size: 36, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.redD, strokeW: 8 });
    c.restore();
  } else if (z) hint(z === 1 ? '2人で跳べ!' : z === 2 ? '2人でパンに飛びつけ!' : '胸でテープを切れ!', 'C');
  else if (s.st === 'go' || s.st === 'stop' || s.st === 'rise') {
    tags(v, s);
    const near = K.pud.some((m, i) => !(s.pud & (1 << i)) && s.x > m - 4 && s.x < m);
    const tip = near ? '長ーく押して またげ!' : s.x > K.slope[0] - 2 && s.x < K.slope[1] ? 'ちょこちょこ 小さく!' : s.x < 4 ? '長く押すほど 大きく進む' : '';
    if (tip) text(c, tip, 480, 452, { size: 23, font: 'head', align: 'center', base: 'middle', color: PAL.goldL, stroke: PAL.ink, strokeW: 5 });
  }
  if (s.f > K.limit - 1200 && s.st !== 'fall') text(c, `あと${Math.ceil((K.limit - s.f) / 60)}秒`, 34, 92, { size: 21, font: 'head', base: 'middle', color: PAL.redL, stroke: PAL.ink, strokeW: 5 });
}

function onFx(v: View, name: string, x: number, y: number, a: number, b: number): void {
  const X = x * M;
  const G = gy(x) + GY;
  const sc = (px: number): number => clamp(PX + (px - cam.x - PX) * Z, 90, VIEW_W - 90);
  const say = (t: string, dx: number, dy: number, o: Parameters<typeof pop>[4] = {}): void => pop(v, t, sc(X + dx), Math.max(96, GY + 6 + (G - cam.y + dy - GY) * Z), o);
  const edge = (i: number): string => (i ? PAL.zureX : PAL.michiX);
  switch (name) {
    case 's3_beat':
      snd(a ? 'drum_ka' : 'drum_don', 480, { vol: 0.75 });
      break;
    case 's3_clap':
      snd('s3_clap', 480);
      break;
    case 's3_lift':
      snd(b ? 's3_ni' : 's3_ichi', a ? 560 : 400, { rate: a ? 0.86 : 1.08 });
      break;
    case 's3_max':
      snd('s3_nobi', 480);
      break;
    case 's3_step': {
      snd('step', 480, { rate: 1 + Math.min(12, a) * 0.05, vol: 1.2 });
      snd(y ? 'drum_ka' : 'drum_don', 480, { rate: 1 + Math.min(10, a) * 0.04, vol: a ? 0.8 : 0.4 });
      v.parts.emit('dust', X - 14, G);
      v.parts.emit('dust', X + 26, G);
      if (a > 1) {
        v.parts.emit('ring', X, G, 34 + Math.min(40, a * 5));
        if (a % 5 === 0) {
          say(`${a}歩 ぴったり!`, 30, -232, { color: PAL.goldL, size: 30 + Math.min(12, a) });
          v.parts.emit('sparkle', X, G - 90);
          snd('voice_yay0', 420);
          snd('voice_yay1', 520);
          cam.cheer = v.time;
        }
      } else if (b) say('おくれた', (b - 1 ? 1 : -1) * 92, -150, { size: 21, edge: edge(b - 1) });
      break;
    }
    case 's3_over':
      say('またいだ!', 30, -190, { color: PAL.waterL, size: 30 });
      snd('jump_boost', 480);
      break;
    case 's3_yoro':
      say('おそい!', (a ? 1 : -1) * 112, -170, { size: 31, edge: edge(a), tilt: a ? 0.12 : -0.12, life: 1 });
      say('はやい!', (a ? -1 : 1) * 112, -148, { size: 25, edge: edge(1 - a), tilt: a ? -0.12 : 0.12, life: 1 });
      snd('s3_yoro', 480);
      snd(a ? 'voice_hey0' : 'voice_hey1', 480);
      v.shake(4);
      break;
    case 's3_wrong':
      say('逆の足!', (a ? 1 : -1) * 104, -160, { size: 31, edge: edge(a), color: PAL.goldL, life: 1 });
      snd('bonk', a ? 560 : 400);
      snd(a ? 'voice_wow1' : 'voice_wow0', 480);
      v.shake(3);
      break;
    case 's3_splash':
      v.parts.emit('splash', X, G);
      v.parts.emit('splash', X + 40, G);
      v.parts.emit('splash', X - 40, G);
      snd('splash', 480);
      say(b ? '足がとどかん!' : '短い足め!', (b ? 1 : -1) * 90, -176, { size: 29, edge: edge(b), life: 1.1 });
      v.shake(7);
      break;
    case 's3_hop':
      snd(a ? 'jump1' : 'jump0', a ? 540 : 420);
      break;
    case 's3_jump':
      snd('jump_boost', 480);
      v.parts.emit('jump', X, G);
      say('せーの!', 128, -120, { size: 34, color: PAL.goldL, life: 0.5 });
      break;
    case 's3_land':
      snd('land_hard', 480);
      v.parts.emit('land', X, G);
      v.shake(4);
      cam.cheer = v.time;
      break;
    case 's3_bread':
      snd('gu', 480);
      snd('s3_paku', 480);
      say('ぱくっ! −2秒', 170, -190, { size: 38, color: PAL.goldL, life: 1.2 });
      v.parts.emit('sparkle', X, G - 200);
      break;
    case 's3_solo':
      say(b === 2 ? 'ひとり占め!' : '気が早い!', (a ? 1 : -1) * 90, -210, { size: 29, edge: edge(a) });
      snd('bonk', 480);
      break;
    case 's3_crash':
      snd('break', 480);
      snd('box', 480);
      say('ガシャーン', 150, -120, { size: 40, color: PAL.redL, life: 0.6, tilt: -0.1 });
      v.parts.emit('spark', X, G - 60);
      v.shake(9);
      break;
    case 's3_tangle':
      say('足がからんだ!', 0, -210, { size: 33, color: PAL.goldL, life: 1 });
      break;
    case 's3_uh':
      snd('s3_uwa', 480);
      break;
    case 's3_slam':
      snd('s3_zukko', 480);
      snd('press_down', 480);
      v.shake(15);
      for (const d of [-70, -20, 40, 100]) v.parts.emit('land', X + d, G);
      v.parts.emit('smoke', X, G - 10);
      v.parts.emit('break', X, G - 40, 2);
      say(['どてーん!', 'ぐるん どてーん!', 'べしゃっ!', 'ぽいっ!'][a] ?? 'どてーん!', (b ? 1 : -1) * 30, -226, { size: 46, color: PAL.paperL, edge: PAL.redD, life: 1.1, tilt: b ? 0.1 : -0.1 });
      cam.cheer = v.time;
      break;
    case 's3_up':
      snd(a ? 'voice_hey1' : 'voice_hey0', 480);
      break;
    case 's3_rise':
      snd('spring', 480);
      say('よいしょ!', 0, -190, { size: 32, color: PAL.goldL });
      break;
    case 's3_bump':
      snd('squash', 480);
      snd('bonk', 480);
      say('尻もち!', (a ? 1 : -1) * 70, -190, { size: 30, edge: edge(a) });
      v.shake(5);
      break;
    case 's3_rumble':
      snd('s3_jihibiki', 760);
      v.shake(7);
      break;
    case 's3_boar':
      snd('boss_roar', 860);
      v.shake(10);
      break;
    case 's3_hit':
      snd('boom', 480);
      snd('voice_wow0', 420);
      snd('voice_wow1', 540);
      say('どーん!!', 250, -170, { size: 66, color: PAL.goldL, edge: PAL.redD, life: 1, tilt: 0.12 });
      say('足を出した人', (a ? 1 : -1) * 100, -262, { size: 26, edge: edge(a), life: 1 });
      v.parts.emit('spark', X + 60, G - 40);
      v.parts.emit('smoke', X + 90, G - 10);
      v.shake(16);
      break;
    case 's3_safe':
      say('ふう……', 0, -200, { size: 32, color: PAL.waterL });
      break;
    case 's3_goal':
      snd('goal', 480);
      snd('whistle', 480);
      for (const d of [-120, 0, 120]) v.parts.emit('confetti', X + d, G - 230);
      if (a) say('テープ −1秒', 190, -110, { size: 32, color: PAL.goldL, life: 1.2 });
      cam.cheer = v.time + 1.6;
      v.shake(6);
      break;
    case 's3_late':
      snd('voice_sorry0', 420);
      snd('voice_sorry1', 540);
  }
}

registerSfx('s3_ichi', (k, o) => k.voice({ say: 'ii', dur: 0.17, pitch: [[0, 300 * (o.rate ?? 1)], [1, 340 * (o.rate ?? 1)]], vol: 0.55 }), { gap: 0.05, max: 2 });
registerSfx('s3_ni', (k, o) => k.voice({ say: 'i', dur: 0.14, pitch: [[0, 400 * (o.rate ?? 1)], [1, 360 * (o.rate ?? 1)]], vol: 0.55 }), { gap: 0.05, max: 2 });
registerSfx('s3_nobi', (k) => k.boing({ f: 260, to: 420, dur: 0.3, vol: 0.6 }));
registerSfx('s3_clap', (k) => {
  for (let i = 0; i < 4; i++) k.wood({ kind: 'clap', at: i * 0.008 + k.rnd() * 0.012, rate: 0.85 + k.rnd() * 0.35, vol: 0.5 });
});
registerSfx('s3_yoro', (k) => k.voice({ say: 'oao', dur: 0.42, pitch: [[0, 260], [0.4, 420], [1, 240]], vol: 0.8, vib: [9, 0.08] }));
registerSfx('s3_uwa', (k) => {
  k.voice({ say: 'ua', dur: 0.34, pitch: [[0, 330], [1, 620]], vol: 0.8 });
  k.voice({ say: 'oa', dur: 0.36, pitch: [[0, 230], [1, 430]], vol: 0.8, at: 0.03 });
});
registerSfx('s3_zukko', (k) => {
  k.taiko({ kind: 'oo', vol: 1.1 });
  k.wood({ kind: 'knock', at: 0.05, rate: 0.8 });
  k.bell({ kind: 'clank', at: 0.1, vol: 0.4 });
  k.boing({ f: 180, to: 90, dur: 0.6, at: 0.12, vol: 0.8 });
  k.bell({ kind: 'chan', at: 0.62, vol: 0.5 });
}, { dip: [0.5, 0.5] });
registerSfx('s3_jihibiki', (k) => {
  for (let i = 0; i < 14; i++) k.taiko({ kind: i % 3 ? 'oo_soft' : 'oo', at: i * 0.07, vol: 0.35 + i * 0.05, rate: 0.7 });
  k.noise({ kind: 'lp', f: [[0, 90], [1, 220]], dur: 1, env: 'swell', vol: 0.9 });
}, { dip: [0.4, 1] });
registerSfx('s3_paku', (k) => {
  k.taiko({ kind: 'pon', rate: 1.4 });
  k.grains({ kind: 'wood', dur: 0.12, n: 7, at: 0.05, vol: 0.6 });
});

/** 見本の動き。拍に合わせて交互に足を出し、止まる所で止まり、跳ぶ所で跳ぶ */
function demo(s: S3, _who: 0 | 1, f: number): number {
  if (s.st === 'down') return f % 40 < 6 ? BTN.A : 0;
  if (s.st !== 'go') return 0;
  const z = zone(s);
  if (z === 1 || z === 2) return s.p[0].foot < 0 && f % 30 < 5 ? BTN.C : 0;
  const t = f % 28;
  const near = K.pud.some((m, i) => !(s.pud & (1 << i)) && s.x > m - 1.9 && s.x < m);
  return t < (near ? 22 : 15) ? (Math.floor(f / 28) % 2 === (s.step + (s.p[0].n - s.step)) % 2 || s.p[0].foot >= 0 ? (s.p[0].n & 1 ? BTN.B : BTN.A) : 0) : 0;
}
type Awards = { who: 0 | 1; name: string; why: string }[];
function awards(r: ModeResult): Awards {
  const g = r.stats;
  const out: Awards = [];
  const more = (k: string, min: number, name: string, why: (n: number) => string): void => {
    const [a, b] = g[k] ?? [0, 0];
    const w: 0 | 1 = b > a ? 1 : 0;
    const n = Math.max(a, b);
    if (a !== b && n >= min && out.filter((q) => q.who === w).length < 2) out.push({ who: w, name, why: why(n) });
  };
  more('boar', 1, '猪の一本釣り', () => '「止まれ」で足を出した');
  more('solo', 1, 'ひとり先走り', (n) => `相方を置いて跳ぶこと${n}回`);
  more('late', 3, '寝ぼけ足', (n) => `遅れること${n}歩`);
  more('wrong', 2, '右も左もわからない', (n) => `足を間違えること${n}回`);
  more('fallBy', 2, '重い方', (n) => `こちらへ倒れること${n}回`);
  more('short', 4, '短足', (n) => `歩幅が足りないこと${n}歩`);
  if (r.ok && !(g.falls?.[0] ?? 0)) for (const who of [0, 1] as const) if (out.filter((q) => q.who === who).length < 2) out.push({ who, name: '三本足の達人', why: '一度も転ばなかった' });
  return out;
}

registerMini({
  id: 'sankyaku',
  name: '二人三脚',
  title: 'いち・に・さんきゃく',
  kind: 'coop',
  how: ['「いち」で結んだ足、「に」で外の足。押した長さが歩幅になる', '2人の足がずれると、転ぶ。声を合わせろ!'],
  keys: [
    ['A', 'いち(結んだ足)'],
    ['B', 'に(外の足)'],
    ['C', '跳ぶ(2人で同時に)'],
  ],
  unit: '秒',
  low: true,
  fmt: (n) => `${n.toFixed(1)}秒`,
  demo: {
    sec: 12,
    from(s: S3) {
      s.x = s.sx = 52;
      s.pud = 15;
      for (const p of s.p) p.ft = [s.x, s.x];
      for (const p of s.p) p.to = [s.x, s.x];
    },
    play: demo,
  },
  icon(c, r, t) {
    c.save();
    c.translate(0, r * 0.02);
    c.scale(0.84, 0.84);
    icon3(c, r, t);
    drawFace(c, 0, -r * 0.4, -r * 0.3, r * 0.4, 'happy');
    drawFace(c, 1, r * 0.4, -r * 0.3, r * 0.4, 'happy');
    c.restore();
  },
  awards,
  mode: { init: () => init3(), step: step3, result: result3, draw, onFx, music: () => 'mini_fast' },
});
