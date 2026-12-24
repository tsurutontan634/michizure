// 境内(ハブ)。並びは docs/design/11-shusho-keidai-tou.md の2章。横に長いので、地図の文字は座標から組み立てる
import { registerStage } from '../plat/level.ts';
import type { EntDef } from '../plat/level.ts';

const W = 114;
const GROUND = 14; // 地面の行
const rows = Array.from({ length: GROUND + 3 }, (_, r) => Array<string>(W).fill(r >= GROUND ? '#' : '.'));
const ents: Record<string, EntDef> = {};
let code = 0x3400; // ほかの文字と重ならない所から、1つずつ使う
/** 部品を x に置く。up=地面から何マス上か */
const put = (x: number, d: EntDef, up = 0): void => {
  const ch = String.fromCharCode(code++);
  rows[GROUND - 1 - up][x] = ch;
  ents[ch] = d;
};

put(3, { t: 'gate', to: 'closet' });
put(9, { t: 'gate', to: 'fair', w: 4 });
put(13, { t: 'taiko' });
put(17, { t: 'gate', to: 'tower' });
put(22, { t: 'gate', to: 'board' });
put(27, { t: 'saisen' });
put(25, { t: 'sign', text: '箱の上で、2人そろって跳ぶと、おみくじ' });
rows[GROUND - 2][31] = '1';
rows[GROUND - 2][33] = '2';
put(36, { t: 'seesaw', w: 4 });
put(34, { t: 'nawa', w: 8 }, 0);

put(46, { t: 'gate', to: 'chapter', ch: 0 });
for (let ch = 1; ch <= 9; ch++) {
  const x = 46 + ch * 5;
  put(x, { t: 'gate', to: 'chapter', ch });
  put(x + 2, { t: 'miyage', ch });
}
put(97, { t: 'gate', to: 'chapter', ch: 10 });
// 大砲は、入ると撃たれるまで出られない。どの鳥居へ行くにも通らずに済む、いちばん奥に置く
put(103, { t: 'sign', text: '点火は相方。撃たれるまで降りられない' });
put(105, { t: 'cannon', fuse: 'partner', ang: -118, pow: 15 });
put(110, { t: 'oodama' });

registerStage({
  id: 'hub', ch: 0, name: '境内', hub: true, theme: 'keidai', music: 'keidai',
  sections: [{ map: rows.map((r) => r.join('')).join('\n'), ents }],
});
