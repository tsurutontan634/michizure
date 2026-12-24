// 2章: 夕焼けの縄工場(2-5)と、夕暮れの大橋(2-6)の色。大きな月
import { fan } from '../../art/props/gadget.ts';
import { fade, mix } from '../../art/ink.ts';
import { THEMES } from '../../art/theme.ts';
import { SCENES } from '../../art/scenes/all.ts';
import { circle, glowAt, inner, put, sin, spr } from '../../art/props/kit.ts';
import { registerSfx } from '../../audio/index.ts';
import { registerEntLook, registerFxLook } from '../look.ts';

const N = THEMES.nawa;
THEMES.nawa_yu = {
  ...N,
  id: 'nawa_yu',
  sky: ['#5f4a78', '#d98a6a', '#f6cf94'],
  far: '#b98a93',
  mid: '#8d6a83',
  near: '#694f70',
  ground: { top: '#f0c48c', face: '#5a4a62', shade: '#352a44', line: '#7a6478' },
  light: '#ffc86a',
  slick: { face: '#40407c', shine: '#d9cff4' },
  liquid: { kind: 'lava', top: '#ffd36a', body: '#d2452f', glow: '#ff9a4a' },
  bgKey: 'nawa_yu',
};
// 情景は昼の岩山と同じ絵を、奥から順に夕日の色で染めて使う
const DUSK = ['#4b3c6e', '#6b4a78', '#935a78', '#bd6e70', '#de8c68', '#f2b078', '#fad29a'];
const TINT: [string, number][] = [['', 0], ['#e09070', 0.62], ['#a0607c', 0.62], ['#6f4870', 0.6], ['#f0a680', 0.6], ['#ffc79a', 0.55]];
const BASE = SCENES.nawa;
SCENES.nawa_yu = {
  ...BASE,
  layers: BASE.layers.map((l, n) => ({
    ...l,
    draw(c, w, h, th) {
      if (n === 0) {
        const m = DUSK.length * 3 - 2;
        for (let i = 0; i < m; i++) {
          c.fillStyle = mix(DUSK[Math.floor(i / 3)], DUSK[Math.min(DUSK.length - 1, Math.floor(i / 3) + 1)], (i % 3) / 3);
          c.fillRect(0, (h * i * 0.74) / m, w, h);
        }
        // 沈みかけの日の照り返し
        for (const [r, a] of [[300, 0.1], [210, 0.12], [130, 0.16]]) {
          c.fillStyle = `rgba(255,226,160,${a})`;
          c.beginPath();
          c.arc(w * 0.3, h * 0.66, r, 0, Math.PI * 2);
          c.fill();
        }
        return;
      }
      l.draw(c, w, h, th);
      const [col, a] = TINT[n] ?? ['#ffc79a', 0.5];
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = a;
      c.fillStyle = col;
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.restore();
    },
  })),
  air(c, cam, t) {
    // 火の粉
    for (let i = 0; i < 18; i++) {
      const d = 0.7 + (i % 5) * 0.12;
      const x = (((i * 91.7 + t * (14 + (i % 4) * 8) - cam.x * d) % 1000) + 1000) % 1000 - 20;
      const y = (((i * 57.1 - t * (24 + (i % 3) * 10) - cam.y * d) % 580) + 580) % 580 - 20;
      c.globalAlpha = 0.35 + 0.3 * Math.sin(t * 5 + i * 2);
      c.fillStyle = i % 3 ? '#ffd27a' : '#ff8a4a';
      c.beginPath();
      c.arc(x, y, 1.2 + (i % 3) * 0.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  },
};

registerSfx('tsuki_chin', (k) => { [7, 9, 12].forEach((n, i) => k.bell({ kind: 'suzu', f: k.deg(n), at: i * 0.05, vol: 0.9, rev: 0.5 } as any)); }, { gap: 0.05 });
registerFxLook('tsuki_chin', (f, x, y, i, both) => {
  f.play('tsuki_chin');
  f.emit('sparkle', x, y, 60);
  f.emit('ring', x, y, both ? 120 : 60);
  f.squash(i, 10);
  if (both) f.shake(5);
});
registerEntLook('sorakaze', (c, e, d, k, layer) => {
  if (layer === 'mid') return; // 空の上なので、吹き出し口は描かない
  if (layer === 'back') {
    const g = c.createLinearGradient(0, e.y, 0, e.y + e.h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,.34)');
    c.fillStyle = g;
    c.fillRect(e.x, e.y, e.w, e.h);
    // 下の縁: 風に乗れる高さを示す、ちぎれ雲
    c.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i * 46 < e.w - 20; i++) {
      const x = e.x + 26 + i * 46 + sin(k.time * 0.9 + i * 2) * 5;
      const y = e.y + e.h - 2 + sin(k.time * 1.7 + i) * 2.5;
      c.beginPath();
      c.ellipse(x, y, 17, 4.5, 0, 0, Math.PI * 2);
      c.ellipse(x - 4, y - 4, 8, 5, 0, 0, Math.PI * 2);
      c.ellipse(x + 6, y - 3, 6, 4, 0, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  if (layer === 'front') fan(c, e, d, k, layer);
});
registerEntLook('tsuki', (c, e, _d, k, layer) => {
  if (layer !== 'back') return;
  const x = e.x + e.r;
  const y = e.y + e.r;
  const R = Math.round(e.r);
  const hot = e.got ? Math.max(0, 1 - e.tm / 40) : 0;
  glowAt(c, '#fff0c0', x, y, R * 2.1 + sin(k.time * 1.4) * 4, 0.55 + hot * 0.4);
  put(c, spr(`tsuki${R}`, -R - 6, -R - 6, R + 6, R + 6, () => {
    inner(circle(0, 0, R), '#fbe9b6');
    inner(circle(-R * 0.16, -R * 0.16, R * 0.8), '#fff6d8');
    for (const [a, b, r] of [[0.34, 0.3, 0.2], [-0.42, 0.34, 0.13], [0.1, -0.5, 0.11], [0.55, -0.14, 0.09]]) inner(circle(a * R, b * R, r * R), fade('#dcbf86', 0.55));
  }), x, y + (hot ? sin(e.tm * 0.9) * 4 * hot : 0));
});
