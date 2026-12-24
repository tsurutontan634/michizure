// 6章「天地の縁」の絵。床の側は暖色、天井の側は寒色。足もとの光と矢印で、押したらどちらへ落ちるかを見せる。
import { drawFace } from '../../art/hero.ts';
import { PAL, fade } from '../../art/ink.ts';
import { registerPart } from '../../art/parts.ts';
import { PROPS } from '../../art/props.ts';
import type { PropCtx } from '../../art/props.ts';
import { glowAt, twinkle } from '../../art/props/kit.ts';
import { keyWidth, keycap, text } from '../../art/ui.ts';
import { registerSfx } from '../../audio/index.ts';
import { clamp } from '../../core/dmath.ts';
import { keyOf } from '../../game/labels.ts';
import { VIEW_H } from '../../core/types.ts';
import { T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import { registerFxLook, registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { SKY, skyConf, wantG } from '../rules/sky.ts';
import type { SkyState } from '../rules/sky.ts';
import './sky_ents.ts';
import './sky_mihon.ts';

type C2D = CanvasRenderingContext2D;
export const WARM = '#ff9d4d';
export const COOL = '#6fb2ff';
const WHO = [PAL.michi, PAL.zure] as const;
const WHOL = [PAL.michiL, PAL.zureL] as const;
const stOf = (k: LookCtx): SkyState | undefined => k.s.x.sky;
/** 反転してからの経過(0〜1)。18フレームで1 */
const turnT = (k: LookCtx, n = 18): number => {
  const st = stOf(k);
  return st ? clamp((k.s.f - st.at + k.v.a) / n, 0, 1) : 1;
};
const ease = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - u);

/** 床の縁を暖色、天井の縁を寒色で照らす */
function lips(c: C2D, k: LookCtx): void {
  const hw = 480 / k.cam.z + 8;
  const hh = VIEW_H / 2 / k.cam.z + 8;
  const c0 = Math.max(0, Math.floor((k.cam.x - hw) / T));
  const c1 = Math.min(k.lv.W - 1, Math.floor((k.cam.x + hw) / T));
  const r0 = Math.max(0, Math.floor((k.cam.y - hh) / T));
  const r1 = Math.min(k.lv.H - 1, Math.floor((k.cam.y + hh) / T));
  const sol = (x: number, y: number) => isSolidCode(tileAt(k.lv, x, y));
  for (let r = r0; r <= r1; r++)
    for (const up of [true, false]) {
      let from = -1;
      for (let x = c0; x <= c1 + 1; x++) {
        const on = x <= c1 && sol(x, r) && !sol(x, up ? r - 1 : r + 1) && (up ? r > 0 : r < k.lv.H - 1);
        if (on && from < 0) from = x;
        if (!on && from >= 0) {
          const X = from * T;
          const W = (x - from) * T;
          const y = up ? r * T : (r + 1) * T;
          const s = up ? 1 : -1;
          c.fillStyle = fade(up ? WARM : COOL, 0.2);
          c.fillRect(X, up ? y : y - 9, W, 9);
          c.fillStyle = up ? '#ffc184' : '#9fd0ff';
          c.fillRect(X, up ? y : y - 3, W, 3);
          c.fillStyle = up ? '#ff8a3d' : '#4d8df0';
          c.fillRect(X, up ? y + 3 : y - 4.4, W, 1.4);
          void s;
          from = -1;
        }
      }
    }
}

/** 足もとから反対側へ、固い所に当たるまでの高さ。無ければ null(奈落) */
function landing(k: LookCtx, x: number, y: number, dir: 1 | -1): number | null {
  const cx = Math.floor(x / T);
  let r = Math.floor((y + dir * 4) / T);
  for (let n = 0; n < 22; n++, r += dir) {
    if (r < 0 || r >= k.lv.H) return null;
    if (isSolidCode(tileAt(k.lv, cx, r))) return dir > 0 ? r * T : (r + 1) * T;
  }
  return null;
}
/** ぞうりの足あと2つ */
function soles(c: C2D, x: number, y: number, g: number, col: string, a: number): void {
  c.fillStyle = fade(col, a);
  for (const q of [-6, 6]) {
    c.beginPath();
    c.ellipse(x + q, y - g * 4, 4.2, 3.2, 0, 0, 7);
    c.fill();
  }
}
function chev(c: C2D, x: number, y: number, g: number, s: number): void {
  c.beginPath();
  c.moveTo(x - s, y - g * s * 0.7);
  c.lineTo(x, y + g * s * 0.5);
  c.lineTo(x + s, y - g * s * 0.7);
  c.stroke();
}

registerRuleLook('sky', {
  cam(t, k) {
    // 縦には振らない。区画の高さが収まるなら中央に、収まらなければ2人の中点に
    const q = k.lv.secs[k.s.sec];
    const h = (q.opt.view ?? q.h / T) * T;
    if (h * t.z <= VIEW_H + 150) t.y = q.y + q.h / 2 + (q.opt.viewDy ?? 0) * T;
    else {
      const m = (k.at[0].y + k.at[1].y) / 2 + 17;
      const half = VIEW_H / 2 / t.z;
      t.y = q.h > half * 2 ? clamp(m, q.y + half - T, q.y + q.h - half + T) : q.y + q.h / 2;
    }
    t.free = true;
    const hw = 480 / t.z;
    const W = k.lv.W * T;
    t.x = W <= hw * 2 ? W / 2 : clamp(t.x, hw, W - hw);
  },
  back(c, k) {
    const { s } = k;
    lips(c, k);
    // 天井の灯籠。床の灯籠と同じ灯り方で、逆さに
    for (const e of s.e) {
      if (e.t !== 'lantern') continue;
      const p = k.lv.secs[e.si].spawn[1];
      const y = p.y - T;
      if (Math.abs(p.x - k.cam.x) > 640) continue;
      c.save();
      c.translate(p.x, y);
      c.scale(1, -1);
      PROPS.lantern?.(c, { ...e, x: -12, y: -48, id: e.id + 50 }, { t: '' }, k as PropCtx, 'back');
      c.restore();
    }
    const st = stOf(k);
    if (!st || s.dead) return;
    const cf = skyConf(s);
    if (!cf.c && !cf.sock) return;
    const ready = st.cd === 0 && st.pre === 0;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      const x = k.at[i].x + h.w / 2;
      const y = h.g === 1 ? k.at[i].y + h.h : k.at[i].y;
      // 足もとの灯り。床は暖色、天井は寒色
      glowAt(c, h.g === 1 ? WARM : COOL, x, y - h.g * 6, 30 + (st.pre ? 16 : 0), h.on ? 0.75 : 0.35);
      if (!cf.c || h.grab === 2 || !h.on || st.link) continue;
      // 押したら落ちる先
      const to = -h.g as 1 | -1;
      const y0 = y + to * (h.h + 9);
      const ly = landing(k, x, y + to * 6, to);
      const end = ly ?? y + to * T * 9;
      const a = st.pre ? 0.95 : ready ? 0.42 : 0.14;
      c.strokeStyle = fade(WHO[i], a * 0.8);
      c.lineWidth = 2;
      c.setLineDash([2, 9]);
      c.lineDashOffset = -k.time * 26;
      c.beginPath();
      c.moveTo(x, y0 + to * 10);
      c.lineTo(x, end - to * 10);
      c.stroke();
      c.setLineDash([]);
      if (ly !== null) soles(c, x, ly, to, WHO[i], a);
      c.strokeStyle = st.pre ? PAL.goldL : fade(WHO[i], a + 0.25);
      c.lineWidth = st.pre ? 4 : 3;
      const b = Math.sin(k.time * 5) * 2 * to;
      chev(c, x, y0 + b, to, st.pre ? 9 : 6);
      if (st.pre) chev(c, x, y0 + b + to * 9, to, 9);
    }
    c.restore();
  },
  front(c, k) {
    const { s } = k;
    const st = stOf(k);
    if (!st || s.dead) return;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    // 予告の8フレーム。足もとから光の輪が開く
    if (st.pre > 0) {
      const u = 1 - (st.pre - k.v.a) / SKY.wind;
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        const x = k.at[i].x + h.w / 2;
        const y = h.g === 1 ? k.at[i].y + h.h : k.at[i].y;
        c.strokeStyle = fade(PAL.goldL, 1 - u * 0.6);
        c.lineWidth = 4 - u * 2.5;
        c.beginPath();
        c.ellipse(x, y - h.g * 3, 10 + u * 34, 4 + u * 9, 0, 0, 7);
        c.stroke();
      }
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const x = k.at[i].x + h.w / 2;
      const y = h.g === 1 ? k.at[i].y + h.h : k.at[i].y;
      // 反転の直後の、宙返りの弧
      const u = turnT(k);
      if (u < 1 && h.grab !== 2 && !h.on) {
        c.strokeStyle = fade(WHOL[i], (1 - u) * 0.9);
        c.lineWidth = 3;
        const cy = k.at[i].y + h.h / 2;
        c.beginPath();
        c.arc(x, cy, 25, u * 5, u * 5 + 2.2);
        c.stroke();
        c.beginPath();
        c.arc(x, cy, 25, u * 5 + Math.PI, u * 5 + Math.PI + 2.2);
        c.stroke();
      }
      // しがみついている間: 面にくいこむ指と、残りの長さ
      if (h.grab === 2) {
        const left = clamp(1 - st.cl[i] / SKY.cling, 0, 1);
        const late = st.cl[i] > SKY.cling - SKY.shake;
        const wob = late ? Math.sin(k.time * 60) * 1.6 : 0;
        c.strokeStyle = WHO[i];
        c.lineWidth = 4;
        for (const q of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + q * 13 + wob, y - h.g * 9);
          c.lineTo(x + q * 17 + wob, y - h.g * 2);
          c.stroke();
        }
        const gy = y - h.g * 52;
        c.lineWidth = 6;
        c.strokeStyle = fade(PAL.ink, 0.55);
        c.beginPath();
        c.arc(x + wob, gy, 9, 0, 7);
        c.stroke();
        c.lineWidth = 4;
        c.strokeStyle = late ? PAL.redL : PAL.goldL;
        c.beginPath();
        c.arc(x + wob, gy, 9, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
        c.stroke();
        if (late) for (const q of [-1, 1]) twinkle(c, x + q * 20, gy + 14 + Math.sin(k.time * 14 + q) * 3, 3.5, PAL.waterL);
      }
      // 空中で押した
      if (st.no[i] > 0) {
        const n = 24 - st.no[i];
        text(c, skyConf(s).c ? 'スカッ' : '……', x + 26, k.at[i].y - n * 0.5, { size: 15, align: 'center', color: PAL.paperL, stroke: PAL.inkL, alpha: clamp(st.no[i] / 10, 0, 1) });
      }
    }
    // 足裏がぴったり
    if (st.link) {
      const x = (k.at[0].x + k.at[1].x) / 2 + 13;
      const D = s.h[0].g === 1 ? 0 : 1;
      const y = k.at[D].y + s.h[D].h;
      if (!st.sep) {
        glowAt(c, PAL.goldL, x, y, 44 + Math.sin(k.time * 9) * 3, 0.9, k.time);
        c.strokeStyle = PAL.goldL;
        c.lineWidth = 2.5;
        for (const q of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + q * 16, y);
          c.lineTo(x + q * (24 + Math.sin(k.time * 12) * 3), y);
          c.stroke();
        }
      }
      // だれが上げ係で、だれが下げ係か
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        const to = -h.g;
        const X = x + 30;
        const Y = k.at[i].y + h.h / 2 + Math.sin(k.time * 5) * 2 * to;
        c.strokeStyle = PAL.paperL;
        c.lineWidth = 7;
        chev(c, X, Y, to, 7);
        c.strokeStyle = WHO[i];
        c.lineWidth = 4;
        chev(c, X, Y, to, 7);        // 覚えるための部屋では、跳ぶキーも見せる
        if (k.lv.secs[s.sec]?.opt?.keys && (k.me < 0 || k.me === i)) keycap(c, keyOf('A', i), X + 13, k.at[i].y + h.h / 2, { size: 19, align: 'left', hot: true, press: Math.sin(k.time * 6) > 0.3 ? 1 : 0 });
      }
    }
    c.restore();
  },
  hud(c, k) {
    // 天地の印。上半分が空の青、下半分が夕日の色。2人の顔が、いまいる側に付く。まわりの輪は、次に押せるまで
    const st = stOf(k);
    if (!st || k.lv.def.ch < 0) return;
    const cf = skyConf(k.s);
    if (!cf.c && !cf.sock) return;
    // 決戦では、神様の糸の表示をよける。ふだんは上の帯の右。まん中に置くと、天井の人が隠れる
    const fin = !!k.s.rules.fin;
    const x = fin ? 730 : 612;
    const y = fin ? 66 : 27;
    const u = turnT(k, 16);
    const ang = (1 - ease(u)) * Math.PI;
    c.save();
    c.translate(x, y);
    c.fillStyle = PAL.paperL;
    c.beginPath();
    c.arc(0, 0, 22, 0, 7);
    c.fill();
    c.fillStyle = COOL;
    c.beginPath();
    c.arc(0, 0, 18, Math.PI, 0);
    c.fill();
    c.fillStyle = WARM;
    c.beginPath();
    c.arc(0, 0, 18, 0, Math.PI);
    c.fill();
    const f = st.d; // ミチが下なら 1
    const R = 9.5;
    const a0 = (f === 1 ? Math.PI / 2 : -Math.PI / 2) + (st.n ? ang : 0);
    drawFace(c, 0, Math.cos(a0) * R, Math.sin(a0) * R, 8, 'normal');
    drawFace(c, 1, -Math.cos(a0) * R, -Math.sin(a0) * R, 8, 'normal');
    c.lineCap = 'round';
    c.lineWidth = 3.5;
    c.strokeStyle = st.pre ? PAL.goldL : st.cd ? fade(PAL.inkL, 0.5) : PAL.gold;
    c.beginPath();
    c.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - st.cd / SKY.cd));
    c.stroke();
    c.restore();
    // 押すとやられる部屋では、すすめない
    const no = !!k.lv.secs[k.s.sec]?.opt?.noC;
    if (cf.c && no) {
      keycap(c, keyOf('C'), x + 30, y, { size: 22, align: 'left', press: 1, alpha: 0.45 });
      text(c, '押すな', x + 34 + keyWidth(c, keyOf('C'), 22), y + 1, { size: 14, base: 'middle', color: PAL.paperL, stroke: PAL.ink, strokeW: 3 });
    } else if (cf.c) keycap(c, keyOf('C'), x + 30, y, { size: 22, align: 'left', press: st.pre ? 1 : 0, hot: !st.n && k.s.st.power[0] + k.s.st.power[1] === 0, alpha: st.cd ? 0.45 : 1 });
  },
  pose(p, i, k) {
    const st = stOf(k);
    const h = k.s.h[i];
    if (!st || k.s.dead) return;
    if (st.link) {
      p.act = st.sep ? 'jump' : Math.abs(st.vx) > 0.4 ? 'run' : 'idle';
      p.mood = 'happy';
      p.angle = clamp(st.vx * 0.06, -0.2, 0.2) * h.g;
      p.aura = PAL.goldL;
      return;
    }
    // 宙返り。体は中心で回り、着く前に起きる
    const u = turnT(k, 14);
    if (u < 1 && h.g === wantG(st, i) && !h.on && !h.grab && st.n) {
      p.angle = Math.PI * (1 - ease(u)) * (i ? -1 : 1);
      p.act = 'fall';
      p.mood = st.by === i ? 'normal' : 'scared';
    } else if (!h.on && h.vy * h.g > 0.5 && st.n && k.s.f - st.at < 50) {
      p.act = 'fall';
      p.mood = st.by === i ? 'normal' : 'scared';
    }
    if (st.pre > 0) {
      p.squash = (p.squash ?? 0) - 0.3;
      p.mood = st.by === i ? 'smug' : 'scared';
    }
    if (st.bump > 0) {
      p.act = 'panic';
      p.mood = 'dizzy';
      p.angle = (st.bump / SKY.bump) * 0.6 * (i ? -1 : 1);
    }
    if (h.grab === 2 && st.cl[i] > SKY.cling - SKY.shake) {
      p.mood = 'scared';
      p.x += Math.sin(k.time * 60) * 1.3;
    }
  },
});

// ── 音と粒 ──
/** 上下へ流れる光の筋。体が抜けた跡 */
registerPart('sky_suji', (k, x, y, a = 1, b = 0) => {
  for (let i = 0; i < 7; i++) {
    const p = k.add('streak', b ? COOL : WARM, x + k.r(-15, 15), y - a * k.r(-10, 26), k.r(0.25, 0.45));
    k.shoot(p, (a * Math.PI) / 2, k.r(120, 330));
    p.rot = Math.PI / 2;
    p.size = k.r(0.7, 1.3);
  }
});
/** 花火の火の粉。a=半径(px) */
registerPart('sky_hibana', (k, x, y, a = 100, b = 0) => {
  const cols = [PAL.goldL, PAL.pink, PAL.zureL, PAL.purpleL, PAL.paperL];
  for (let i = 0; i < 40; i++) {
    const p = k.add('streak', cols[(b + (i % 2) * 4) % 5], x + k.r(-a, a) * 0.2, y + k.r(-a, a) * 0.2, k.r(0.5, 1.05));
    const q = (i / 40) * Math.PI * 2 + k.r(-0.1, 0.1);
    k.shoot(p, q, a * k.r(1.1, 2.6));
    p.rot = q;
    p.size = k.r(0.8, 1.6);
  }
});
registerSfx('sky_shitani', (k) => {
  // 「下にぃ〜、下にぃ〜」
  for (const at of [0, 0.62]) {
    k.voice({ say: 'iai', dur: 0.5, pitch: [[0, 210], [0.3, 250], [1, 176]], size: 1.15, growl: 0.25, at, vol: 0.85, rev: 0.25 });
    k.wood({ kind: 'hyoshi', at: at + 0.48, vol: 0.5 });
  }
}, { vary: 0, gap: 0.5 });
registerSfx('sky_burei', (k) => {
  k.voice({ say: 'uei', dur: 0.3, pitch: [[0, 240], [0.4, 420], [1, 330]], size: 1.2, growl: 0.6, vol: 1.1 });
  k.voice({ say: 'ao', dur: 0.36, pitch: [[0, 400], [1, 210]], size: 1.2, growl: 0.7, at: 0.28, vol: 1.1 });
}, { vary: 0, gap: 0.5 });
registerSfx('sky_suka', (k) => {
  k.noise({ kind: 'bp', f: [[0, 2600], [0.12, 700]], q: 1.4, dur: 0.14, vol: 0.5 });
  k.wood({ kind: 'moku', rate: 0.7, at: 0.05, vol: 0.4 });
}, { gap: 0.12 });
registerSfx('sky_gotsun', (k) => {
  k.wood({ kind: 'moku', rate: 0.62, vol: 1.1 });
  k.taiko({ kind: 'pon', rate: 0.8, vol: 0.6 });
  k.boing({ f: 320, to: 180, dur: 0.4, depth: 0.5, at: 0.03, vol: 0.5 });
}, { gap: 0.1 });
registerSfx('sky_kaan', (k) => {
  k.bell({ kind: 'clank', rate: 1.5, vol: 0.9 });
  k.boing({ f: 420, to: 260, dur: 0.25, at: 0.02, vol: 0.35 });
}, { gap: 0.1 });
registerSfx('sky_pita', (k) => {
  k.wood({ kind: 'clap', rate: 1.1, vol: 0.8 });
  k.mallet({ kind: 'mokkin', f: k.deg(5), at: 0.02, vol: 0.5 });
  k.mallet({ kind: 'mokkin', f: k.deg(7), at: 0.07, vol: 0.45 });
}, { vary: 0 });

registerFxLook('sky_bell', (f, x, y, a) => {
  f.play('bell', 0.9, 1.25);
  f.emit('sparkle', x, y);
  f.squash(a, -9);
  f.squash(1 - a, -5);
});
registerFxLook('sky_flip', (f) => {
  f.play('gravity');
  f.play('drum_ka', 0.5);
});
registerFxLook('sky_turn', (f, x, y, a, b) => {
  f.emit('sky_suji', x, y, b, b === 1 ? 0 : 1);
  f.emit('dust', x, y - b * 0 + b * -14);
  f.squash(a, 13);
});
registerFxLook('sky_save', (f, x, y, a) => {
  f.play('sky_kaan', 0.5);
  f.emit('sparkle', x, y);
  f.emit('heart', x, y - 14);
  f.squash(a, 6);
});
registerFxLook('sky_no', (f, x, y, a) => {
  f.play('sky_suka', 0.8);
  f.emit('sweat', x, y - 14);
  f.squash(a, 4);
});
registerFxLook('sky_bump', (f, x, y) => {
  f.play('sky_gotsun');
  f.emit('star', x, y);
  f.emit('ring', x, y, 26);
  f.squash(0, -14);
  f.squash(1, -14);
  f.shake(2.5);
});
registerFxLook('sky_link', (f, x, y, a) => {
  f.play('sky_pita', a ? 0.7 : 1);
  f.emit('ring', x, y, a ? 24 : 46);
  if (!a) f.emit('sparkle', x, y);
  f.squash(0, a ? -6 : -13);
  f.squash(1, a ? -6 : -13);
});
registerFxLook('sky_kick', (f, x, y, a) => {
  f.play('jump' + a);
  f.emit('ring', x, y, 18);
  f.squash(a, 9);
});
registerFxLook('sky_aka', (f, x, y) => {
  f.play('switch_on');
  f.play('ui_error', 0.7);
  f.emit('ring', x, y, 40);
  f.emit('star', x, y);
  f.shake(4);
});
registerFxLook('sky_don', (f, x, y, a, b) => {
  f.play(b ? 'drum_don' : 'drum_ka');
  if (b === 2) f.play('lantern1');
  f.emit('ring', x, y, b ? 44 : 26);
  if (b === 2) f.emit('spark', x, y, a);
  f.squash(a, -13);
  f.shake(2);
});
registerFxLook('sky_kane', (f, x, y) => {
  f.play('lantern2');
  f.play('bell');
  f.emit('ring', x, y, 80);
  f.emit('sparkle', x, y);
  f.shake(3);
});
registerFxLook('sky_shita', (f, x, y) => {
  f.play('sky_shitani');
  f.emit('smoke', x, y);
});
registerFxLook('sky_ashi', (f) => f.play('drum_ka', 0.32, 0.8));
registerFxLook('sky_sugita', (f, x, y) => f.emit('smoke', x, y));
registerFxLook('sky_burei', (f) => {
  f.play('sky_burei');
  f.shake(5);
});
registerFxLook('sky_kani', (f, x, y) => {
  f.play('crumble');
  f.play('enemy_alert', 0.7);
  f.emit('dust', x, y);
  f.shake(2);
});
registerFxLook('sky_wari', (f, x, y, a) => {
  f.play('break');
  f.play('boss_hit');
  f.emit('break', x, y, 2);
  f.emit('star', x, y);
  f.emit('ring', x, y, 70);
  f.squash(a, -12);
  f.shake(9);
});
registerFxLook('sky_kan', (f, x, y, a) => {
  f.play('sky_kaan');
  f.emit('spark', x, y);
  f.squash(a, 10);
});
registerFxLook('sky_warn', (f) => f.play('rope_creak'));
registerFxLook('sky_kaeshi', (f, x, y) => {
  f.play('flip');
  f.play('door_open', 0.6);
  f.emit('dust', x, y);
  f.shake(3);
});
registerFxLook('sky_hyu', (f) => f.play('whistle', 0.25, 1.3));
registerFxLook('sky_hana', (f, x, y, a, b) => {
  f.play('boom', 0.8);
  for (const q of a ? [0] : [-220, 0, 220]) f.emit('sky_hibana', x, y + q, a || 70, b % 4);
  f.emit('ring', x, y, a || 60);
  f.shake(6);
});
registerFxLook('sky_goro', (f, x, y, a) => {
  f.play('press_up', a ? 0.5 : 1);
  f.shake(a ? 2 : 5);
  if (!a) f.emit('dust', x, y);
});
registerFxLook('sky_tsukkae', (f, x, y) => {
  f.play('press_down');
  f.play('voice_wow0', 0.8);
  f.emit('ring', x, y, 60);
  f.emit('star', x, y);
  f.shake(10);
});
registerFxLook('sky_uryaa', (f, x, y, a) => {
  f.play('voice_hey' + a);
  f.emit('sweat', x, y);
});
registerFxLook('sky_oshi', (f, x, y) => {
  f.play('boom');
  f.play('fanfare', 0.5);
  f.emit('ring', x, y, 160);
  f.emit('confetti', x, y);
  f.shake(12);
});
registerFxLook('sky_oi', (f, _x, _y, a) => {
  f.play('boss_roar', a ? 0.8 : 0.5);
  if (a === 1) f.play('door_open');
  f.shake(5);
});
registerFxLook('sky_oi2', (f, x, y, a) => {
  if (a === 0) {
    f.play('boom', 0.35, 1.2);
    f.emit('sky_hibana', x - 40, y, 80, Math.floor(y) % 4);
  } else {
    f.play(a === 1 ? 'flip' : 'drum_ka', 0.3, a === 1 ? 1.3 : 0.6);
    f.emit('dust', x, y);
  }
  f.shake(1.6);
});
registerFxLook('sky_asa', (f, x, y) => {
  f.play('fanfare');
  f.play('bell', 0.8);
  f.emit('confetti', x, y);
  f.emit('sky_hibana', x, y - 60, 200, 0);
  f.emit('ring', x, y, 260);
  f.shake(9);
});
