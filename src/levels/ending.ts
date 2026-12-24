// エンディングの帰り道。縁の力も、道連れも無い下り坂。鍵 free は「落ちるのは本人だけ」(plat/rules/free.ts)
import { registerStage } from '../plat/level.ts';
import type { EntDef } from '../plat/level.ts';

export const KAERI = 'kaeri';
const W = 84;
const H = 22;
/** 橋の左端の列。2人ともここを越えると、板が抜ける */
export const BRIDGE = 66;
const BANK = 78;
const PITS = [17, 30, 44, 55];
const rows = Array.from({ length: H }, () => Array<string>(W).fill('.'));
const ents: Record<string, EntDef> = {};
let code = 0x3400;
const put = (x: number, y: number, d: EntDef): void => {
  const ch = String.fromCharCode(code++);
  rows[y][x] = ch;
  ents[ch] = d;
};
/** 地面の高さ。8タイル進むごとに1段下りる */
const top = (x: number): number => 8 + Math.floor(Math.min(x, 64) / 8);
for (let x = 0; x < W; x++) {
  const bridge = x >= BRIDGE - 1 && x < BANK;
  if (bridge) rows[top(x)][x] = '=';
  else if (!PITS.some((p) => x === p || x === p + 1)) for (let y = top(x); y < H; y++) rows[y][x] = '#';
}
rows[top(3) - 1][3] = '1';
rows[top(5) - 1][5] = '2';
put(9, top(9) - 1, { t: 'sign', text: '帰り道。下り坂に注意' });
put(27, top(27) - 1, { t: 'sign', text: '落ちても、相方は無事じゃ' });
put(41, top(41) - 1, { t: 'sign', text: '待ってもよいし、置いて行ってもよい' });
put(62, top(62) - 1, { t: 'sign', text: '橋。ふたりで渡ると……' });

registerStage({
  id: KAERI, ch: 10, name: '帰り道', hub: true, theme: 'nawa_yu', music: 'keidai', rules: { free: true },
  sections: [{ map: rows.map((r) => r.join('')).join('\n'), ents }],
});
