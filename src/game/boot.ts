// 起動。題名画面を出す。検証用の入口(?dev)もここ。
import type { Client } from './client.ts';
import { devtools } from './devtools.ts';
import type { Req } from './world.ts';

export function boot(cl: Client): void {
  const q = new URLSearchParams(location.search);
  if (!q.has('dev')) {
    cl.boot();
    return;
  }
  (window as any).mz = devtools(cl);
  const st = q.get('stage');
  const mini = q.get('mini');
  const req: Req = st ? { t: 'stage', id: st } : mini ? { t: 'mini', id: mini } : { t: 'hub' };
  if (q.has('title')) cl.boot();
  else cl.startLocal(req, 1);
}
