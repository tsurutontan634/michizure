// アクションの描画。盤面を読むだけで、書き換えない。
import { VIEW_H, VIEW_W } from '../core/types.ts';
import type { View } from '../core/types.ts';
import { clamp, lerp } from '../core/dmath.ts';
import { drawAir, drawBackground } from '../art/bg.ts';
import { drawFace, drawHero } from '../art/hero.ts';
import type { HeroMood, HeroPose } from '../art/hero.ts';
import { PAL, fade, lostNo } from '../art/ink.ts';
import { PROPS, beginProps } from '../art/props.ts';
import type { PropCtx } from '../art/props.ts';
import { createTerrain } from '../art/terrain.ts';
import type { Terrain } from '../art/terrain.ts';
import { getTheme } from '../art/theme.ts';
import type { Theme } from '../art/theme.ts';
import { bubble, keyLine, panel, text } from '../art/ui.ts';
import { withKeys } from '../game/labels.ts';
import { newCam, updateCam } from './cam.ts';
import type { Cam } from './cam.ts';
import { DEAD_LINK, HERO_H, HERO_W, T } from './consts.ts';
import { fullH } from './hero.ts';
import { getLevel } from './level.ts';
import type { EntDef, Level } from './level.ts';
import { ENT_LOOK, HIDDEN_LOOK, RULE_LOOK } from './look.ts';
import type { LookCtx } from './look.ts';
import type { Hero, PlatState } from './state.ts';
import './look/all.ts';

type C2D = CanvasRenderingContext2D;
const NO_DEF: EntDef = { t: '' };
const EMOTE: { s: string; mood: HeroMood }[] = [
  { s: '', mood: 'normal' },
  { s: 'やった!', mood: 'happy' },
  { s: 'ごめん!', mood: 'scared' },
  { s: 'はやく!', mood: 'angry' },
  { s: 'えっ!?', mood: 'dizzy' },
];

/** 1つの盤面を映し続けるための、画面側だけの記憶 */
export class PlatView {
  cam: Cam = newCam();
  private lv: Level | null = null;
  private terrain: Terrain | null = null;
  private terrainPx = 0;
  theme: Theme = getTheme('keidai');
  private act: { a: string; since: number }[] = [{ a: '', since: 0 }, { a: '', since: 0 }];
  private sq: [number, number] = [0, 0];
  private sqv: [number, number] = [0, 0];
  private off: [number, number][] = [[0, 0], [0, 0]];
  private shown: { f: number; p: [number, number][] } = { f: -1, p: [[0, 0], [0, 0]] };
  private flip = 0;
  private flipAt = -9;
  private hint = { s: '', at: -99 };
  private tipAt = -1;
  private sec = -1;
  private lastF = -1;
  private lostNo = -1;
  private mir = false;
  hud = true;
  /** 最後に描いたときの様子。上に重ねる案内が、主役の位置を知るために使う */
  ctx: LookCtx | null = null;

  private load(s: PlatState, v: View): void {
    const lv = getLevel(s.id);
    if (lv !== this.lv || v.px !== this.terrainPx || this.lostNo !== lostNo) {
      this.lostNo = lostNo;
      this.terrain?.dispose();
      this.theme = getTheme(lv.def.theme);
      this.terrain = createTerrain(lv, this.theme, v.px);
      this.terrainPx = v.px;
      if (lv !== this.lv) {
        this.cam = newCam();
        this.sec = -1;
      }
      this.lv = lv;
    }
    if (s.f < this.lastF - 40) {
      this.cam.fresh = true;
      this.sec = -1;
    }
    this.lastF = s.f;
  }

  /** 着地や衝撃で体をつぶす・のばす */
  squash(i: number, amount: number): void {
    this.sqv[i] += amount;
  }

  /** 見せている値と、変わったのを最初に見たフレーム(-1=変わっていない) */
  private late = { id: '', f: -1, dead: false, swap: [0, -1], mir: [0, -1] };
  /** 先読みの中で変わった値は、そのまま n フレーム続くまで、前の値を見せる */
  private hold(key: 'swap' | 'mir', now: number, f: number, n: number): number {
    const q = this.late[key];
    if (now === q[0] || n <= 0) {
      q[0] = now;
      q[1] = -1;
    } else if (q[1] < 0 || q[1] > f) q[1] = f;
    else if (f - q[1] >= n) {
      q[0] = now;
      q[1] = -1;
    }
    return q[0];
  }
  /**
   * 相方の動きの先読みが外れると、「やられた」や「目の入れ替わり」が一瞬だけ起きて、すぐ無かったことになる。
   * そのまま映すと、見えないはずの物がちらっと見えてしまうので、確かになるまで見せない。
   * (跳ねの縁の床は、15フレーム前に予告があって外れにくく、遅らせると足元の当たりとずれるので、そのまま見せる)
   */
  private settle(v: View, s: PlatState): PlatState {
    const q = this.late;
    let n = Math.min(v.unsure ?? 0, 10);
    // 別の盤面になったときと、やり直した直後は、すぐ合わせる
    if (q.id !== s.id || Math.abs(s.f - q.f) > 40 || s.rt <= n + 1) n = 0;
    q.id = s.id;
    q.f = s.f;
    q.dead = !!s.dead && (q.dead || s.dead.t >= n);
    const swap = this.hold('swap', s.swap, s.f, n) as 0 | 1;
    return (!s.dead || q.dead) && swap === s.swap ? s : { ...s, dead: q.dead ? s.dead : null, swap };
  }

  draw(v: View, now: PlatState, prev: PlatState): void {
    const s = this.settle(v, now);
    this.load(s, v);
    const lv = this.lv!;
    const c = v.c;
    const same = prev.id === s.id && prev.f <= s.f && s.f - prev.f < 4;
    // 巻き戻しで位置が直されたとき、絵が飛ばないように差を少しずつ消す
    for (let i = 0; i < 2; i++) {
      const now = s.h[i];
      const o = this.off[i];
      if (same && prev.f === this.shown.f) {
        const dx = this.shown.p[i][0] - prev.h[i].x;
        const dy = this.shown.p[i][1] - prev.h[i].y;
        if (Math.abs(dx) + Math.abs(dy) > 0.02 && Math.abs(dx) + Math.abs(dy) < 90) {
          o[0] += dx;
          o[1] += dy;
        }
      }
      const k = Math.exp(-v.dt * 13);
      o[0] *= k;
      o[1] *= k;
      this.shown.p[i] = [now.x, now.y];
    }
    this.shown.f = s.f;
    const at = [0, 1].map((i) => {
      const n = s.h[i];
      const p = same ? prev.h[i] : n;
      const far = Math.abs(n.x - p.x) + Math.abs(n.y - p.y) > 60;
      const a = far ? 1 : v.a;
      return { x: lerp(p.x, n.x, a) + this.off[i][0], y: lerp(p.y, n.y, a) + this.off[i][1] };
    }) as LookCtx['at'];
    const mid = (i: 0 | 1): [number, number] => [at[i].x + s.h[i].w / 2, at[i].y + s.h[i].h / 2];
    const cam = this.cam;
    // やられた瞬間からやり直すまでは、隠れていた物を両方の画面に見せる(だれが言わなかったか分かるように)
    const k: LookCtx = {
      v, s, prev: same ? prev : s, lv, theme: this.theme, time: v.time, me: v.me, px: v.px, cam, at,
      eye: s.dead ? -1 : v.me,
      sx: (x) => {
        const q = (x - cam.x) * cam.z;
        return VIEW_W / 2 + (this.mir ? -q : q);
      },
      sy: (y) => (y - cam.y) * cam.z + VIEW_H / 2,
      wx: (x) => cam.x + ((this.mir ? -1 : 1) * (x - VIEW_W / 2)) / cam.z,
      wy: (y) => cam.y + (y - VIEW_H / 2) / cam.z,
      mir: false,
    };
    const rules = Object.keys(s.rules).filter((q) => s.rules[q] && RULE_LOOK[q]).map((q) => RULE_LOOK[q]);
    for (const r of rules) k.eye = r.eye?.(k) ?? k.eye;
    updateCam(cam, s, lv, v.me, [mid(0), mid(1)], v.dt, v.time, (t) => {
      for (const r of rules) r.cam?.(t, k);
    });
    this.mir = k.mir = this.hold('mir', rules.some((r) => r.mirror?.(k)) ? 1 : 0, s.f, s.rt <= 2 ? 0 : Math.min(v.unsure ?? 0, 10)) === 1;
    if (s.flip !== this.flip) {
      this.flip = s.flip;
      this.flipAt = v.time;
    }
    if (s.sec !== this.sec) {
      this.sec = s.sec;
      const h = lv.secs[s.sec]?.hint;
      if (h) this.hint = { s: h, at: v.time };
    }

    const hw = VIEW_W / 2 / cam.z;
    const hh = VIEW_H / 2 / cam.z;
    const x0 = cam.x - hw - 8;
    const y0 = cam.y - hh - 8;
    const x1 = cam.x + hw + 8;
    const y1 = cam.y + hh + 8;
    const bgc = { x: cam.x - hw, y: cam.y - hh, w: hw * 2, h: hh * 2, W: lv.W * T, H: lv.H * T };
    const flipX = () => {
      if (!this.mir) return;
      c.translate(VIEW_W, 0);
      c.scale(-1, 1);
    };

    c.save();
    flipX();
    drawBackground(c, this.theme, bgc, v.time, v.px);
    c.restore();

    c.save();
    flipX();
    c.translate(VIEW_W / 2 + cam.ox, VIEW_H / 2 + cam.oy);
    c.scale(cam.z, cam.z);
    c.translate(-cam.x, -cam.y);
    const ts = { flip: s.flip, flipT: v.time - this.flipAt, me: k.eye < 0 ? k.eye : (((k.eye as number) ^ s.swap) as 0 | 1), see: !!s.rules.see, time: v.time, warn: s.x.flip?.t ?? 0 };
    const ents = (layer: 'back' | 'mid' | 'front') => {
      for (const e of s.e) {
        if (e.off || (e.wide !== 1 && e.tall !== 1 && e.t !== 'laser' && (e.x > x1 + 60 || e.x + e.w < x0 - 60 || e.y > y1 + 60 || e.y + e.h < y0 - 60))) continue;
        const d = e.d >= 0 ? lv.ents[e.d] : NO_DEF;
        // 相方にしか見えないもの
        const see = d.see ?? e.see;
        if (see !== undefined && k.eye >= 0 && (see ^ s.swap) !== k.eye) {
          HIDDEN_LOOK[e.t]?.(c, e, d, k, layer);
          continue;
        }
        const f = ENT_LOOK[e.t];
        if (f) f(c, e, d, k, layer);
        else PROPS[e.t]?.(c, e, d, k as PropCtx, layer);
      }
    };
    beginProps(k as PropCtx);
    v.parts.draw(c, 'back');
    ents('back');
    this.terrain!.draw(c, x0, y0, x1, y1, ts);
    ents('mid');
    for (const r of rules) r.back?.(c, k);
    // 乗られている方を先に描く。自分は手前
    const order: (0 | 1)[] = v.me === 0 ? [1, 0] : [0, 1];
    for (const i of order) this.hero(c, k, i);
    for (const r of rules) r.front?.(c, k);
    ents('front');
    this.terrain!.drawFront(c, x0, y0, x1, y1, ts);
    v.parts.draw(c, 'front');
    c.restore();

    c.save();
    flipX();
    drawAir(c, this.theme, bgc, v.time, v.px);
    c.restore();
    for (const r of rules)
      if (r.screen) {
        c.save();
        r.screen(c, k);
        c.restore();
      }
    for (const i of order) this.overHead(c, k, i);
    if (this.hud) this.drawHud(c, k);
    this.ctx = k;
  }
  /** 画面の下に、灯籠の一言が出ているか */
  hinting(time: number): boolean {
    return !!this.hint.s && time - this.hint.at < 7;
  }

  private pose(k: LookCtx, i: 0 | 1): HeroPose {
    const { s, v, lv } = k;
    const h = s.h[i];
    const m = s.h[1 - i];
    const p = k.at[i];
    let act: HeroPose['act'] = 'idle';
    let mood: HeroMood = 'normal';
    const moving = Math.abs(h.vx) > 0.35;
    if (s.dead) {
      act = 'panic';
      mood = 'scared';
    } else if (s.clearT > 0 || s.over) {
      act = 'cheer';
      mood = 'happy';
    } else if (h.grab === 1) act = 'wall';
    else if (h.grab === 2) act = 'brace';
    else if (h.grab === 3) act = 'hang';
    else if (h.act === 'throw') act = 'throw';
    else if (h.act === 'fly') act = 'panic';
    else if (!h.on) {
      act = h.vy * h.g < 0 ? 'jump' : 'fall';
      if (h.air > 70) {
        act = 'panic';
        mood = 'scared';
      }
    } else if (h.h < fullH(h) - 1) act = 'duck';
    else if (h.act === 'push' && h.actT > 0) act = 'push';
    else if (h.hold >= 0) act = 'carry';
    else if (moving) act = 'run';
    if (h.hold >= 0 && act !== 'throw' && act !== 'duck') act = 'carry';
    if (h.emo && EMOTE[h.emo]) mood = EMOTE[h.emo].mood;
    // 相方が頭に乗っていると、少しつぶれる
    const loaded = m.on === 3 && !m.gone && Math.abs(m.x - h.x) < 30;
    const st = this.act[i];
    if (st.a !== act) {
      st.a = act;
      st.since = v.time;
    }
    // つぶれ・のびは、ばねで戻す
    this.sqv[i] += -this.sq[i] * 420 * v.dt - this.sqv[i] * 17 * v.dt;
    this.sq[i] += this.sqv[i] * v.dt;
    const stretch = !h.on && !h.grab ? clamp(Math.abs(h.vy) / 26, 0, 0.28) : 0;
    const mx = k.at[1 - i].x + m.w / 2;
    const my = k.at[1 - i].y + m.h / 2;
    const cx = p.x + h.w / 2;
    const cy = p.y + h.h / 2;
    const dl = Math.max(60, Math.abs(mx - cx) + Math.abs(my - cy));
    const near = dl < 260 && act === 'idle' && st.a === act && v.time - st.since > 1.2;
    const o: HeroPose = {
      who: i,
      x: cx,
      y: h.g === 1 ? p.y + h.h : p.y,
      face: h.face,
      flipY: h.g === -1,
      scale: fullH(h) / HERO_H,
      act,
      t: v.time - st.since,
      vx: h.vx,
      vy: h.vy,
      squash: clamp(this.sq[i] + stretch - (loaded ? 0.28 : 0), -0.8, 0.6),
      mood,
      outfit: v.looks[i],
    };
    if (near) o.look = [clamp((mx - cx) / dl, -1, 1), clamp((my - cy) / dl, -1, 1)];
    for (const key in s.rules) if (s.rules[key]) RULE_LOOK[key]?.pose?.(o, i, k);
    void lv;
    return o;
  }

  private hero(c: C2D, k: LookCtx, i: 0 | 1): void {
    const { s } = k;
    const h = s.h[i];
    if (h.gone) return;
    if (s.dead && (s.dead.who === i || s.dead.who === 2 || s.dead.t >= DEAD_LINK)) return;
    drawHero(c, this.pose(k, i));
  }

  private overHead(c: C2D, k: LookCtx, i: 0 | 1): void {
    const h = k.s.h[i];
    if (h.gone || !h.emo || k.s.dead) return;
    const q = k.at[i];
    const t = (90 - h.emoT) / 60;
    const up = h.g === 1 ? q.y - 8 : q.y + h.h + 8;
    bubble(c, k.sx(q.x + h.w / 2), k.sy(up), EMOTE[h.emo]?.s ?? '', { who: i, tail: h.g === 1 ? 'down' : 'up', k: clamp(t * 7, 0, 1), alpha: clamp(h.emoT / 14, 0, 1) });
  }

  private drawHud(c: C2D, k: LookCtx): void {
    const { s, v, lv } = k;
    // 相方が画面の外にいるとき、いる方向を示す
    if (v.me >= 0 && !s.h[1 - v.me].gone && !s.dead) {
      const o = (1 - v.me) as 0 | 1;
      const m = s.h[o];
      const sx = k.sx(k.at[o].x + m.w / 2);
      const sy = k.sy(k.at[o].y + m.h / 2);
      if (sx < -6 || sx > VIEW_W + 6 || sy < -6 || sy > VIEW_H + 6) {
        const ex = clamp(sx, 40, VIEW_W - 40);
        const ey = clamp(sy, 74, VIEW_H - 44);
        const a = Math.atan2(sy - ey, sx - ex);
        c.save();
        c.translate(ex, ey);
        c.fillStyle = o ? PAL.zure : PAL.michi;
        c.beginPath();
        c.arc(0, 0, 21, a + 0.5, a - 0.5 + Math.PI * 2);
        c.lineTo(Math.cos(a) * 33, Math.sin(a) * 33);
        c.closePath();
        c.fill();
        drawFace(c, o, 0, 0, 16, m.air > 50 ? 'scared' : 'normal');
        c.restore();
        const mine = s.h[1 - o];
        const dm = Math.round(Math.hypot(m.x - mine.x, m.y - mine.y) / T);
        text(c, `${dm}`, ex, ey + 30, { size: 12, align: 'center', base: 'middle', color: PAL.paperL, stroke: PAL.ink });
      }
    }
    // 道連れの数(どちらのせいか)
    if (lv.def.ch >= 0 && lv.def.ch !== 11 && !lv.def.hub) {
      const y = 24;
      const cx = VIEW_W / 2;
      panel(c, cx - 82, y - 15, 164, 30, { kind: 'dark', r: 15, alpha: 0.72 });
      drawFace(c, 0, cx - 64, y, 11, s.st.blame[0] > s.st.blame[1] ? 'dizzy' : 'normal');
      drawFace(c, 1, cx + 64, y, 11, s.st.blame[1] > s.st.blame[0] ? 'dizzy' : 'normal');
      text(c, '道連れ', cx, y, { size: 12, align: 'center', base: 'middle', color: fade(PAL.paperL, 0.8) });
      text(c, String(s.st.blame[0]), cx - 38, y, { size: 18, align: 'center', base: 'middle', color: PAL.michiL, font: 'head' });
      text(c, String(s.st.blame[1]), cx + 38, y, { size: 18, align: 'center', base: 'middle', color: PAL.zureL, font: 'head' });
      // 灯籠の進み具合
      const n = lv.secs.length;
      for (let j = 0; j < n; j++) {
        c.fillStyle = j <= s.sec ? PAL.gold : fade(PAL.paperL, 0.35);
        c.beginPath();
        c.arc(24 + j * 17, 24, j === s.sec ? 6 : 4.5, 0, 7);
        c.fill();
      }
      // 拾った具
      for (let j = 0; j < lv.guCount; j++) {
        c.fillStyle = s.gu & (1 << j) ? PAL.rice : fade(PAL.paperL, 0.28);
        c.beginPath();
        c.moveTo(VIEW_W - 24 - j * 22, 15);
        c.lineTo(VIEW_W - 15 - j * 22, 32);
        c.lineTo(VIEW_W - 33 - j * 22, 32);
        c.closePath();
        c.fill();
      }
    }
    // 何度もやられている2人に、逃げ道を知らせる
    if (s.fails >= 8 && s.fails % 4 === 0 && !s.dead && this.tipAt !== s.deaths) {
      this.tipAt = s.deaths;
      this.hint = { s: 'しんどい時は、一時停止から先へ進める', at: v.time };
    }
    // 灯籠の一言
    const ht = v.time - this.hint.at;
    if (this.hint.s && ht < 7) {
      const a = clamp(ht * 4, 0, 1) * clamp((7 - ht) * 2, 0, 1);
      const line = withKeys(this.hint.s);
      const w = keyLine(c, line, 0, 0, { size: 18, draw: false }) + 44;
      c.globalAlpha = a;
      panel(c, VIEW_W / 2 - w / 2, VIEW_H - 62, w, 38, { kind: 'paper', r: 12 });
      keyLine(c, line, VIEW_W / 2, VIEW_H - 43, { size: 18, align: 'center', color: PAL.ink });
      c.globalAlpha = 1;
    }
    for (const e of s.e) if (e.hud && !e.off) ENT_LOOK[e.t]?.(c, e, e.d >= 0 ? lv.ents[e.d] : NO_DEF, k, 'hud');
    for (const key in s.rules) if (s.rules[key]) RULE_LOOK[key]?.hud?.(c, k);
  }

  /** 世界座標が、画面の左右どのあたりか(-1〜1)。音の左右に使う */
  pan(x: number): number {
    return clamp((((x - this.cam.x) * this.cam.z) / (VIEW_W / 2)) * (this.mir ? -1 : 1), -1.4, 1.4);
  }
  /** 画面の外にどれだけ離れているか。0=画面内 1=聞こえないほど遠い */
  far(x: number, y: number): number {
    const dx = Math.abs(x - this.cam.x) * this.cam.z - VIEW_W / 2;
    const dy = Math.abs(y - this.cam.y) * this.cam.z - VIEW_H / 2;
    return clamp(Math.max(dx, dy, 0) / 700, 0, 1);
  }
}
export const sizeOf = (h: Hero): number => h.w / HERO_W;
