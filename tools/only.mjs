// 章の切り離し。環境変数 MZ_CH=03 を付けると、ほかの章のファイルを「空」として扱う。
// 何人かで同時に作っているとき、ほかの章の書きかけに巻き込まれずに動かすためのもの。複数なら MZ_CH=06,07
//   stage.ts solo.ts shot.mjs は自動で効く。試験では MZ_CH=03 node --import ./tools/only.mjs --test tests/…
import { registerHooks } from 'node:module';

const KEY = { '00': 'jo', '01': 'flip', '02': 'rope', '03': 'see', '04': 'size', '05': 'mag', '06': 'sky', '07': 'ni', '08': 'portal', '09': 'robo', 10: 'fin' };
const want = (process.env.MZ_CH ?? '').split(',').filter(Boolean).map((c) => c.padStart(2, '0'));
/** 終章と無限塔は全部の章を使うので、切り離さない */
const on = want.length > 0 && !want.includes('10') && !want.includes('11');
const keys = new Set(want.map((c) => KEY[c]));
// 1章は序章の部品(お手本人形など)も使う
if (keys.has('flip')) keys.add('jo');
/** 土台として全章が使うもの */
const BASE = new Set(['rules/flip', 'rules/rope', 'look/rope']);

/** 切り離す対象なら、代わりの中身を返す */
export function stubOf(path) {
  if (!on) return null;
  let m = /src\/levels\/(solve\/)?ch(\d\d)(\.ts|\/)/.exec(path);
  if (m) {
    // 無限塔(11)はゲームの進行役が直接使う
    if (want.includes(m[2]) || m[2] === '11') return null;
    return m[1] ? 'export const SOLVE = {};' : 'export {};';
  }
  m = /src\/plat\/(rules|ents|look)\/(\w+)\.ts/.exec(path);
  if (m && m[2] !== 'all' && m[2] !== 'base' && Object.values(KEY).includes(m[2]) && !keys.has(m[2]) && !BASE.has(`${m[1]}/${m[2]}`)) return 'export {};';
  return null;
}

if (on)
  registerHooks({
    load(url, ctx, next) {
      const src = stubOf(url);
      return src === null ? next(url, ctx) : { format: 'module', source: src, shortCircuit: true };
    },
  });

/** esbuild 用 */
export const onlyPlugin = {
  name: 'only',
  setup(b) {
    if (on)
      b.onLoad({ filter: /src\/(levels|plat)\// }, (a) => {
        const src = stubOf(a.path);
        return src === null ? undefined : { contents: src, loader: 'ts' };
      });
  },
};
