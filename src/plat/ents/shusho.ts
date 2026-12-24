// 終章だけの部品。
//   tani   谷の名前の立て札。text=名前 who=先に渡る人(0/1。書かなければ出さない)。当たりは無い
import { T } from '../consts.ts';
import { registerEnt } from '../reg.ts';

registerEnt('tani', { make: (d) => ({ x: d.x, y: d.y, w: T * (d.w ?? 4), h: T, solid: 0 }) });
