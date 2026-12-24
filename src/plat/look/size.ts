// 重さの縁の絵。頭の上の天秤(米つぶ6つ)・体の膨らみ・風・ふんばりの残り・糸・玉・教えるキー。
// 部品の絵は size-ents.ts、敵と道具は size-foe.ts、大関は size-boss.ts、音と粒は size-fx.ts
import { drawShape } from '../../art/parts.ts';
import { PAL, fade } from '../../art/ink.ts';
import { TAU, clamp, cos, lerp, outBack, sin, smooth } from '../../art/props/kit.ts';
import { keycap, panel, text } from '../../art/ui.ts';
import { keyOf } from '../../game/labels.ts';
import { HERO_H, T } from '../consts.ts';
import { SIZE_BOX } from '../hero.ts';
import { registerRuleLook } from '../look.ts';
import type { LookCtx } from '../look.ts';
import { SIZE, sizeOf_ } from '../rules/size.ts';
import type { SizeSt } from '../rules/size.ts';
import { GRAB } from '../rules/size-grab.ts';
import './size-ents.ts';
import './size-foe.ts';
import './size-boss.ts';
import './size-fx.ts';

type C2D = CanvasRenderingContext2D;
const COL = [PAL.michi, PAL.zure] as const;
const DARK = [PAL.michiD, PAL.zureD] as const;
const LITE = [PAL.michiL, PAL.zureL] as const;

const kome = (c: C2D, x: number, y: number, size: number, rot: number): void => drawShape(c, 'sz_kome', PAL.rice, x, y, size, rot);

/** 残りの輪 */
function gauge(c: C2D, x: number, y: number, u: number, who: number, t: number): void {
  const hot = u < 0.3;
  c.save();
  c.lineCap = 'butt';
  c.translate(x + (hot ? sin(t * 50) * 1.6 : 0), y);
  c.fillStyle = fade(PAL.ink, 0.85);
  c.beginPath();
  c.arc(0, 0, 11, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(0, 0, 7, -TAU / 4, -TAU / 4 + TAU * clamp(u, 0, 1));
  c.lineWidth = 4.6;
  c.strokeStyle = hot ? (sin(t * 22) > 0 ? '#ffffff' : PAL.red) : LITE[who];
  c.stroke();
  c.restore();
}

/** いま動いている2粒の、行き先と進み(0〜1)。動いていなければ null */
function moving(z: SizeSt): { to: 0 | 1; t: number } | null {
  if (z.pre > 0) return { to: z.by, t: ((SIZE.PRE - z.pre) / SIZE.PRE) * 0.5 };
  const i = z.dr[0] > 0 ? 0 : 1;
  if (z.ch[i] < 8 && z.dr[i] > 0) return { to: i, t: 0.5 + z.ch[i] / 16 };
  return null;
}
/** 天秤の皿に積んだ米つぶの場所 */
const SEAT = [[0, 0], [-10, 0], [10, 0], [-5, -7], [5, -7], [0, -14]] as const;
let lean = 0; // 皿の傾き(画面側だけの記憶)
function balance(c: C2D, k: LookCtx, z: SizeSt): void {
  const { s } = k;
  const w = [3 + 2 * s.h[0].size, 3 + 2 * s.h[1].size];
  lean += (clamp((w[1] - w[0]) / 4, -1, 1) - lean) * 0.16;
  const shake = z.clash > 0 ? sin(k.time * 60) * 3 : 0;
  c.save();
  c.translate(480 + shake, 55);
  panel(c, -112, -8, 224, 52, { kind: 'dark', r: 16 });
  // 支え
  c.fillStyle = PAL.goldD;
  c.beginPath();
  c.moveTo(-9, 38);
  c.lineTo(9, 38);
  c.lineTo(0, 4);
  c.closePath();
  c.fill();
  const a = lean * 0.17;
  const mv = moving(z);
  c.save();
  c.translate(0, 5);
  c.rotate(a);
  c.strokeStyle = PAL.ink;
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-66, 0);
  c.lineTo(66, 0);
  c.stroke();
  c.strokeStyle = PAL.gold;
  c.lineWidth = 2.6;
  c.stroke();
  c.restore();
  const pan = (i: number): [number, number] => {
    const d = i ? 1 : -1;
    return [d * 66 * cos(a), 5 + d * 66 * sin(a) + 23];
  };
  for (const i of [0, 1] as const) {
    const [x, y] = pan(i);
    c.strokeStyle = fade(PAL.ink, 0.6);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x - 20, y);
    c.lineTo(x, y - 23);
    c.lineTo(x + 20, y);
    c.stroke();
    c.fillStyle = DARK[i];
    c.beginPath();
    c.ellipse(x, y + 1, 27, 7, 0, 0, TAU / 2);
    c.fill();
    c.fillStyle = COL[i];
    c.fillRect(x - 27, y - 1.5, 54, 3.4);
    // 動いている2粒は、皿に数えない
    const n = w[i] - (mv && (mv.t < 0.5 ? mv.to !== i : mv.to === i) ? 2 : 0);
    const hop = z.ch[i] < 12 ? sin((z.ch[i] / 12) * TAU * 0.5) * 3 : 0;
    for (let g = 0; g < n; g++) kome(c, x + SEAT[g][0], y - 6 + SEAT[g][1] - hop, 0.92, (g % 3) * 0.3 - 0.3);
  }
  if (mv) {
    const [ax, ay] = pan(1 - mv.to);
    const [bx, by] = pan(mv.to);
    for (const g of [0, 1]) {
      const t = smooth(clamp(mv.t * 1.25 - g * 0.18, 0, 1));
      kome(c, lerp(ax, bx, t), lerp(ay, by, t) - 8 - sin(t * 3.14) * 34, 1.25, t * 7 + g);
    }
  }
  c.restore();
}

/** 教えるキー。最初の区画で、まだだれも太っていない間だけ C を出す */
function teach(c: C2D, k: LookCtx, z: SizeSt): void {
  if (!k.lv.secs[k.s.sec]?.opt?.teach || k.s.dead) return;
  const { s } = k;
  if (s.h[0].size || s.h[1].size || z.pre) return;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    if (h.gone) continue;
    const beat = sin(k.time * 7 + i * 3.1) > 0 ? 1 : 0;
    keycap(c, keyOf('C', i), k.at[i].x + h.w / 2, k.at[i].y - 24, { size: 23, align: 'center', hot: true, press: beat * 0.6 });
  }
}

/**
 * han 胃の中で1段もらう  bane 溜めバネ(乗った人は太る、相方は縮みきったら取る)  kuu シーソーへ空中で太って落ちる  kita 投げられて着いたら太る
 * 区画の opt.tip に書いた動作だけ、ちょうど押せるときに、キーを頭の上へ出す(覚えたら邪魔にならないよう、教える区画だけに書く)
 * f 前投げ  u 上投げ  sen 投球線  arm 受け止め  pull 引き上げ  uke 張り手にふんばる  tubo 胃のツボ(2人とも なみ で壁ぎわ)。f と u は、飛ぶ道すじの点線も出す
 */
const TIP: Record<string, [string, string]> = { f: ['', '前へ'], u: ['↑', '真上'], sen: ['↓', '転がす'], arm: ['', '受け止め'], pull: ['↓', '引き上げ'], uke: ['', 'ふんばる'], tubo: ['', 'せーの!'], han: ['', '1段もらう'], noru: ['', '太って縮める'], toru: ['', '取って飛ばす'], kuu: ['', '空中で太る'], kita: ['', '太って受ける'] };
/** C で行う動作 */
const TIPC = ['han', 'noru', 'toru', 'kuu', 'kita'];
function tips(c: C2D, k: LookCtx, z: SizeSt): void {
  const want = k.lv.secs[k.s.sec]?.opt?.tip as string[] | undefined;
  if (!want || k.s.dead) return;
  const { s } = k;
  for (const i of [0, 1] as const) {
    const h = s.h[i];
    const o = s.h[1 - i];
    if (h.gone || o.gone || z.wu || z.kite) continue;
    const x = k.at[i].x + h.w / 2;
    const y = k.at[i].y;
    let on: string[] = [];
    const bane = want.includes('bane') ? s.e.filter((e) => e.t === 'sz_bane' && e.sec === s.sec) : [];
    const mine = h.on === 2 && bane.some((e) => e.id === h.onId);
    const his = o.on === 2 ? bane.find((e) => e.id === o.onId) : undefined;
    const see = want.includes('kuu') ? s.e.find((e) => e.t === 'sz_shiso' && e.sec === s.sec) : undefined;
    if (h.size < 1 && mine && !(his && o.size > 0)) on = ['noru'];
    else if (h.size < 1 && his && o.size > 0 && his.c >= 30) on = ['toru'];
    else if (h.size === 0 && see && !h.on && Math.abs(h.x + h.w / 2 - see.x - T * 3) < T * 5 && h.y + h.h < see.py - T && o.on === 2) on = ['kuu'];
    else if (h.size < 0 && h.on && want.includes('kita') && o.size > 0 && Math.abs(h.x - o.x) > T * 6 && Math.abs(h.x - o.x) < T * 18) on = ['kita'];
    else if (h.size < 0 && want.includes('tubo')) {
      if (s.e.some((e) => e.t === 'sz_ibuk' && e.sec === s.sec && e.go && !e.st)) on = ['han'];
    } else if (h.size === 0 && o.size === 0 && want.includes('tubo')) {
      const w = s.e.find((e) => e.t === 'sz_ibuk' && e.sec === s.sec);
      if (w && w.go && !w.st && Math.min(h.x - w.x - w.in, w.x + w.w - w.in - h.x - h.w) < 48) on = ['tubo'];
    } else if (h.size !== 1) continue;
    else if (want.includes('uke')) {
      if (z.car !== i && !z.arm[i] && s.e.some((e) => (e.t === 'sz_ozeki' && e.sec === s.sec && e.act === 'hari' && !e.st) || (e.t === 'sz_tegata' && !e.gone))) on = ['uke'];
    } else if (z.car === i) on = want.filter((n) => n === 'f' || n === 'u' || (n === 'sen' && s.e.some((e) => e.t === 'sz_sen' && !e.off && Math.abs(e.x + e.w / 2 - x) < 90 && Math.abs(e.y + e.h - y - h.h) < 40)));
    else if (o.size < 0 && !o.on && o.vy > 0 && Math.abs(o.x - h.x) < 260 && o.y < y + h.h) on = want.filter((n) => n === 'arm' && !z.arm[i]);
    else if (o.size < 0 && o.on && o.y > y + 170 && Math.abs(o.x - h.x) < 200) on = want.filter((n) => n === 'pull' && !z.pull[i]);
    if (!on.length) continue;
    c.save();
    for (const n of on) {
      if (n !== 'f' && n !== 'u') continue;
      // 飛ぶ道すじ
      let px = k.at[1 - i].x + o.w / 2;
      let py = k.at[1 - i].y + o.h / 2;
      let vy = n === 'u' ? -GRAB.UY : -GRAB.FY;
      const vx = n === 'u' ? 0 : h.face * GRAB.FX;
      for (let f = 1; f < (n === 'u' ? 34 : 70); f++) {
        vy = Math.min(6, vy + 0.3);
        px += vx;
        py += vy;
        if ((f + Math.floor(k.time * 24)) % 6) continue;
        c.fillStyle = fade(PAL.paperL, 0.85 * (1 - f / 90));
        c.strokeStyle = fade(PAL.ink, 0.45);
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(px, py, 4 - f * 0.02, 0, TAU);
        c.fill();
        c.stroke();
      }
    }
    const top = (z.car === i ? k.at[1 - i].y : y) - 26;
    const W = on.length * 92;
    on.forEach((n, j) => {
      const at = x - W / 2 + j * 92 + 46;
      const [arrow, word] = TIP[n];
      if (arrow) keycap(c, arrow, at - 13, top - 18, { size: 22, align: 'center' });
      keycap(c, keyOf(TIPC.includes(n) ? 'C' : 'B', i), at + (arrow ? 13 : 0), top - 18, { size: 22, align: 'center', hot: true });
      text(c, word, at, top + 4, { size: 14, align: 'center', color: PAL.paperL, stroke: PAL.ink });
    });
    c.restore();
  }
}

registerRuleLook('size', {
  back(c, k) {
    const z = sizeOf_(k.s);
    if (!z || k.s.dead) return;
    // 風よけ: でか の後ろの、風が来ない所をうっすら示す
    for (const i of [0, 1] as const) {
      const h = k.s.h[i];
      const o = k.s.h[1 - i];
      if (h.gone || h.size !== 1 || !z.shel[1 - i]) continue;
      const d = o.x < h.x ? -1 : 1;
      const x = k.at[i].x + h.w / 2;
      const y = k.at[i].y + h.h;
      const g = c.createLinearGradient(x, 0, x + d * 150, 0);
      g.addColorStop(0, fade(LITE[i], 0.34));
      g.addColorStop(1, fade(LITE[i], 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y - 84);
      c.quadraticCurveTo(x + d * 110, y - 124, x + d * 150, y - 60);
      c.lineTo(x + d * 150, y);
      c.lineTo(x, y);
      c.fill();
    }
  },
  front(c, k) {
    const { s } = k;
    const z = sizeOf_(s);
    if (!z || s.dead) return;
    const at = (i: number): [number, number] => [k.at[i].x + s.h[i].w / 2, k.at[i].y];
    c.save();
    c.lineCap = 'round';
    // 取る予告: 相方から自分へ、米つぶが流れる
    const mv = moving(z);
    if (mv && mv.t < 0.75) {
      const [ax, ay] = at(1 - mv.to);
      const [bx, by] = at(mv.to);
      for (let g = 0; g < 7; g++) {
        const t = clamp(mv.t * 1.9 - g * 0.09, 0, 1);
        if (t <= 0 || t >= 1) continue;
        kome(c, lerp(ax, bx, t), lerp(ay, by, t) + 14 - sin(t * 3.14) * (30 + (g % 3) * 9), 1.1, t * 9 + g);
      }
      c.strokeStyle = fade(LITE[mv.to], 0.7);
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(bx, by + s.h[mv.to].h / 2, 26 + (1 - mv.t) * 22, 0, TAU);
      c.stroke();
    }
    // 凧の糸
    if (z.car >= 0 && z.kite) {
      const [hx, hy] = at(z.car);
      const [ox, oy] = at(1 - z.car);
      const y0 = hy - 8;
      const y1 = oy + 15;
      for (const [w, col] of [[5, PAL.paperL], [2.4, PAL.red]] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(hx + 6, y0);
        c.quadraticCurveTo((hx + ox) / 2, (y0 + y1) / 2 + 16 + sin(k.time * 5) * 4, ox, y1);
        c.stroke();
      }
      // 角度の目盛り
      if (k.me !== z.car) {
        for (const [d, key, dead] of [[-1, 'U', z.kite.th >= GRAB.TH1], [1, 'D', z.kite.th <= GRAB.TH0]] as const) {
          c.fillStyle = fade(PAL.paperL, dead ? 0.25 : 0.95);
          c.strokeStyle = fade(PAL.ink, dead ? 0.2 : 0.7);
          c.lineWidth = 2;
          const y = oy + 11 + d * 26;
          c.beginPath();
          c.moveTo(ox - 7, y);
          c.lineTo(ox + 7, y);
          c.lineTo(ox, y + d * 8);
          c.closePath();
          c.stroke();
          c.fill();
          void key;
        }
      }
    }
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone) continue;
      const [x, y] = at(i);
      if (z.ball?.who === i) {
        // 玉: 体を丸く包む米俵の輪
        const r = GRAB.BALLR;
        c.save();
        c.translate(x, y + h.h - r);
        c.rotate((k.at[i].x / r) * 1);
        c.strokeStyle = PAL.paperL;
        c.lineWidth = 7;
        c.beginPath();
        c.arc(0, 0, r - 1, 0, TAU);
        c.stroke();
        c.strokeStyle = COL[i];
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = DARK[i];
        c.lineWidth = 2.5;
        for (let q = 0; q < 6; q++) {
          const a = (q / 6) * TAU;
          c.beginPath();
          c.moveTo(cos(a) * (r - 4), sin(a) * (r - 4));
          c.lineTo(cos(a) * (r + 2), sin(a) * (r + 2));
          c.stroke();
        }
        c.restore();
      }
      if (z.arm[i] > 0) {
        // 両腕の届く所
        const a = clamp(z.arm[i] / 10, 0, 1);
        const w = GRAB.ARMX + 20;
        c.fillStyle = fade(LITE[i], 0.16 * a);
        c.strokeStyle = fade(PAL.paperL, 0.8 * a);
        c.lineWidth = 2.5;
        c.setLineDash([7, 6]);
        c.lineDashOffset = -k.time * 40;
        const x0 = h.face > 0 ? x - 20 : x + 20 - w;
        c.beginPath();
        c.roundRect(x0, y + h.h - GRAB.ARMY, w, GRAB.ARMY, 18);
        c.fill();
        c.stroke();
        c.setLineDash([]);
      }
      if (z.pull[i] > 0) {
        // 棚の下へ伸ばした腕
        const u = smooth(Math.min(1, (GRAB.PULL - z.pull[i]) / 6));
        const hx = x + h.face * 30;
        const y0 = y + h.h - 8;
        const y1 = y0 + 6 + GRAB.PULLY * u;
        for (const [w, col] of [[17, PAL.paperL], [12, DARK[i]], [8.5, COL[i]]] as const) {
          c.strokeStyle = col;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(x + h.face * 8, y0 - 14);
          c.quadraticCurveTo(hx, y0 - 14, hx, y1);
          c.stroke();
        }
        c.fillStyle = PAL.rice;
        c.beginPath();
        c.arc(hx, y1 + 3, 9, 0, TAU);
        c.fill();
      }
      if (z.br[i] > 40) gauge(c, x, y - 16, 1 - z.br[i] / SIZE.BRACE, i, k.time);
      if (z.sq[i] > 0 && h.on) {
        c.strokeStyle = PAL.paperL;
        c.lineWidth = 2.5;
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + d * (h.w / 2 + 7), y + h.h - 5);
          c.lineTo(x + d * (h.w / 2 + 14 + sin(k.time * 20) * 2), y + h.h - 9);
          c.stroke();
        }
      }
      if (z.vis[i] === 1 || z.vis[i] === -1) {
        // 風に押されている: 体の風下に短い線
        const d = z.vis[i];
        c.strokeStyle = fade(PAL.paperL, 0.85);
        c.lineWidth = 2.4;
        for (let q = 0; q < 3; q++) {
          const t = (k.time * 3 + q * 0.33) % 1;
          const yy = y + h.h * (0.2 + q * 0.3);
          c.beginPath();
          c.moveTo(x + d * (h.w / 2 + 4 + t * 26), yy);
          c.lineTo(x + d * (h.w / 2 + 14 + t * 34), yy);
          c.stroke();
        }
      }
    }
    teach(c, k, z);
    tips(c, k, z);
    c.restore();
  },
  hud(c, k) {
    const z = sizeOf_(k.s);
    if (z) balance(c, k, z);
  },
  pose(p, i, k) {
    const { s } = k;
    const z = sizeOf_(s);
    if (!z) return;
    const h = s.h[i];
    // 体格は、10f かけて ぷくっと変わる(当たりは変わったその場で変わっている)
    if (z.ch[i] < 10 && z.dr[i]) {
      const from = SIZE_BOX[clamp(h.size - z.dr[i], -1, 1) + 1][1] / HERO_H;
      const to = p.scale ?? 1;
      p.scale = lerp(from, to, outBack((z.ch[i] + 1) / 10, 2.6));
    }
    if (z.ball?.who === i) {
      p.act = 'duck';
      p.angle = k.at[i].x / GRAB.BALLR;
      p.mood = 'dizzy';
      return;
    }
    if (z.car === i) {
      p.act = z.wu > 0 && z.way !== 'k' ? 'duck' : 'carry';
      p.mood = 'smug';
    } else if (z.car === 1 - i) {
      p.act = z.kite ? 'panic' : 'sit';
      p.angle = z.kite ? 0.5 + sin(k.time * 9) * 0.14 : 0;
      p.mood = z.kite ? 'scared' : z.out > 0 ? 'angry' : 'normal';
    } else if (z.st[i] > 0) {
      const t = z.st[i] / SIZE.STOMP;
      p.act = t > 0.5 ? 'jump' : 'brace';
      p.mood = 'angry';
    } else if (z.arm[i] > 0) {
      p.act = 'cheer';
      p.mood = 'happy';
    } else if (z.miss[i] > 0) {
      p.act = 'sad';
      p.angle = h.face * 0.25;
    } else if (z.pull[i] > 0) p.act = 'push';
    else if (z.glide[i] || z.fly[i]) {
      p.act = 'panic';
      p.angle = (h.vx > 0 ? 1 : -1) * 0.9;
      p.mood = 'scared';
    } else if (z.sq[i] > 0) {
      p.act = 'duck';
      p.squash = -0.75;
      p.mood = 'dizzy';
    } else if (z.jam[i] > 0) {
      p.squash = sin(k.time * 40) * 0.3;
      p.mood = 'dizzy';
    } else if (z.full[i] > 0) {
      p.mood = 'dizzy';
      p.squash = -0.2;
    } else if (z.tired[i] > 0) {
      p.act = 'sad';
      p.mood = 'dizzy';
    } else if (h.size === 1 && p.act === 'run') p.mood = p.mood ?? 'smug';
    else if (z.vis[i] === 1 || z.vis[i] === -1) {
      p.mood = 'scared';
      if (!h.on) p.act = 'panic';
      p.angle = z.vis[i] * (h.on ? 0.22 : 0.5);
    } else if (z.vis[i] === 3) {
      p.act = 'panic';
      p.mood = 'happy';
    }
  },
});
