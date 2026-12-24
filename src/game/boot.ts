// 起動。題名画面を出す。検証用の入口(?dev)もここ。
import type { Client } from './client.ts';
import { runSolveWords } from './devtools.ts';
import type { Req } from './world.ts';

export function boot(cl: Client): void {
  const q = new URLSearchParams(location.search);
  if (q.has('dev')) {
    (window as any).mz = runSolveWords(cl);
    const st = q.get('stage');
    const mini = q.get('mini');
    const req: Req = st ? { t: 'stage', id: st } : mini ? { t: 'mini', id: mini } : { t: 'hub' };
    cl.startLocal(req, 1);
    return;
  }
  cl.startLocal();
}
