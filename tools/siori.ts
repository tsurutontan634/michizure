// しおりの見本を、画面なしで確かめる。
//   node tools/siori.ts                 全部の見本が成り立っているか
//   node tools/siori.ts karada 1        その見本を、15フレームごとの位置と、始め・中ほど・終わりの地図で
//   画面は node tools/shot.mjs --js "mz.book('karada', 1, 90)" --out a.png(3つ目がフレーム)
import '../src/levels/all.ts';
import '../src/game/siori/all.ts';
import { Play, pagesAll } from '../src/game/siori/kit.ts';
import { asciiView } from '../src/plat/ascii.ts';
import { T } from '../src/plat/consts.ts';

const [id, n] = process.argv.slice(2);
let bad = 0;
for (const p of pagesAll()) {
  if (id && p.id !== id) continue;
  p.moves.forEach((m, i) => {
    if (n !== undefined && i !== Number(n)) return;
    const q = new Play(p, i);
    let at = -1;
    const rows: string[] = [];
    while (q.f < q.len) {
      q.step();
      if (at < 0 && m.show.ok(q.s)) at = q.f;
      if (n !== undefined && q.f % 15 === 0) {
        const [a, b] = q.s.h;
        const f = (h: typeof a): string => `(${((h.x + h.w / 2) / T).toFixed(1)}, ${((h.y + h.h) / T).toFixed(1)}) on${h.on}${h.grab ? ` grab${h.grab}` : ''}`;
        rows.push(`${String(q.f).padStart(4)}  ミチ${f(a)}  ヅレ${f(b)}${q.s.dead ? '  やられた' : ''}`);
      }
      if (n !== undefined && (q.f === 1 || q.f === q.len >> 1 || q.f === q.len)) rows.push(asciiView(q.s, { full: true }));
    }
    const ng = at < 0 ? '動きが起きていない' : !m.show.die && (q.s.deaths || q.s.dead) ? 'やられている' : '';
    if (ng) bad++;
    console.log(`${ng ? '×' : '○'} ${p.id} ${i} ${m.keys} ${m.name} ${ng || `${at}フレーム目に成立`} / 全${q.len}`);
    if (rows.length) console.log(rows.join('\n'));
  });
}
console.log(bad ? `${bad}個が成り立っていない` : '全部よし');
process.exitCode = bad ? 1 : 0;
