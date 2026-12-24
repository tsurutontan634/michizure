// 終章の絵: 縁の替わり目の一文字、谷の立て札、ドミノ倒しの千本鳥居
import { PAL, hash } from '../../art/ink.ts';
import { PROPS } from '../../art/props.ts';
import { clamp, putAt, sin, spr, viewOf } from '../../art/props/kit.ts';
import { TORII_RED, torii } from '../../art/props/floor.ts';
import { text } from '../../art/ui.ts';
import { T } from '../consts.ts';
import { registerEntLook, registerFxLook, registerRuleLook } from '../look.ts';
import type { MojiState } from '../rules/moji.ts';

type C2D = CanvasRenderingContext2D;

// ── 縁の替わり目 ──
const SHOW = 84;
registerRuleLook('moji', {
  hud(c, k) {
    const m = k.s.x.moji as MojiState | undefined;
    const ch = k.s.rules.moji as string | undefined;
    if (!m || !ch || m.t >= SHOW || k.s.dead) return;
    const t = m.t + k.v.a;
    const q = clamp(t / 10, 0, 1);
    const out = clamp((SHOW - t) / 18, 0, 1);
    const z = 1 + (1 - q) * (1 - q) * 1.4;
    c.save();
    c.globalAlpha = q * out;
    c.translate(480, 236);
    c.scale(z, z);
    // 筆の丸
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = -1.9 + (i / 26) * 6.1 * clamp(t / 16, 0, 1);
      c.strokeStyle = i < 13 ? PAL.michi : PAL.zure;
      c.lineWidth = 17 - i * 0.42 + hash(i, 3) * 3;
      c.beginPath();
      c.arc(0, 0, 118 + hash(i, 7) * 3, a, a + 0.26);
      c.stroke();
    }
    c.lineWidth = 16;
    text(c, ch, 0, 6, { size: 150, font: 'head', align: 'center', base: 'middle', color: PAL.ink, stroke: PAL.paper, strokeW: 14 });
    c.restore();
  },
});
registerFxLook('moji', (f) => f.play('taiko_don', 1, 0.8));

// ── 谷の立て札 ──
registerEntLook('tani', (c, e, d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + e.w / 2;
  const y = e.y + T;
  const who = d.who as 0 | 1 | undefined;
  const w = Math.max(92, [...String(d.text)].length * 21 + 26);
  c.save();
  c.translate(x, y);
  c.fillStyle = '#6b4a2f';
  c.fillRect(-4, -96, 8, 98);
  c.fillStyle = '#c79a62';
  c.strokeStyle = PAL.ink;
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(-w / 2, -140);
  c.lineTo(w / 2 - 3, -143);
  c.lineTo(w / 2, -98);
  c.lineTo(-w / 2 + 2, -95);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(80,45,20,.28)';
  c.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-w / 2 + 6, -130 + i * 12);
    c.quadraticCurveTo(0, -133 + i * 12 + hash(i, 4) * 4, w / 2 - 7, -131 + i * 12);
    c.stroke();
  }
  text(c, String(d.text), 0, -119, { size: 21, font: 'head', align: 'center', base: 'middle', color: PAL.ink });
  if (who !== undefined) {
    c.fillStyle = who ? PAL.zure : PAL.michi;
    c.strokeStyle = PAL.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-39, -88, 78, 23, 5);
    c.fill();
    c.stroke();
    text(c, `先: ${who ? 'ヅレ' : 'ミチ'}`, 0, -76, { size: 14, align: 'center', base: 'middle', color: PAL.paper, weight: 700 });
  }
  c.restore();
  void k;
});

// ── 倒れてくる千本鳥居 ──
const GAP = 46; // 鳥居と鳥居の間
const HH = 240; // 高さ(廊下とほぼ同じ)
const Z = HH / 112;
function toriiFall(c: C2D, x: number, y: number, t: number): void {
  const v = viewOf(c);
  const g = spr('fin-torii', -46, -124, 46, 6, () => torii({ half: 38, h: 112, pw: 11, ...TORII_RED, up: 7, noPlaque: true }));
  // 倒れた後は、砂けむりの中
  const L = v.x0 - 20;
  const W = x - 190 - L;
  if (W > 0) {
    const gr = c.createLinearGradient(x - 330, 0, x - 60, 0);
    gr.addColorStop(0, 'rgba(58,34,30,.94)');
    gr.addColorStop(1, 'rgba(58,34,30,0)');
    c.fillStyle = gr;
    c.fillRect(L, y - HH - 60, x - 60 - L, HH + 90);
  }
  c.save();
  c.beginPath();
  c.rect(L, y - HH - 90, x + 200 - L, HH + 92);
  c.clip();
  // 根もとが x の鳥居はまだ立っていて、後ろほど倒れている。頭の先がそろって x に来る
  const n1 = Math.floor((x + 40) / GAP);
  const n0 = Math.ceil((x - HH - 60) / GAP);
  for (let n = n0; n <= n1; n++) {
    const bx = n * GAP;
    const q = clamp((x - bx) / HH, 0, 1);
    const a = q >= 1 ? 1.5 : Math.asin(q) * 0.97;
    const sh = q > 0 && q < 0.2 ? sin(t * 60 + n) * 1.6 : 0;
    putAt(c, g, bx + sh, y + 2, a, Z);
  }
  c.restore();
  for (let i = 0; i < 12; i++) {
    const q = (t * 1.3 + hash(i, 2)) % 1;
    c.fillStyle = `rgba(226,205,180,${0.5 * (1 - q)})`;
    c.beginPath();
    c.arc(x - 30 - hash(i, 5) * 170 + q * 26, y - 6 - q * 46 * hash(i, 9), 9 + q * 22, 0, 7);
    c.fill();
  }
}
registerEntLook('chase', (c, e, d, k, layer) => {
  if (d.kind !== 'torii') return PROPS.chase?.(c, e, d, k as never, layer as 'front');
  if (layer !== 'front' || !e.go) return;
  const x = e.x - Math.max(0, 40 - e.tm) * 9;
  toriiFall(c, x, k.lv.secs[e.sec].y + 11 * T, k.time);
});
