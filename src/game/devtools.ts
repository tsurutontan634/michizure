// 検証用の操作口(?dev のときだけ window.mz に出す)。撮影ツールと自動操作の再生で使う。
import type { Client } from './client.ts';
import { registerGallery } from '../levels/gallery.ts';
import { getLevel } from '../plat/level.ts';
import { jumpToSection } from '../plat/step.ts';
import { leaves } from './siori/all.ts';
import type { Req } from './world.ts';

export function devtools(cl: Client) {
  registerGallery();
  return {
    client: cl,
    /** 時計を止めて、手動で進める */
    manual(on = true) {
      cl.manual = on;
    },
    start(req: Req, seed = 1) {
      cl.startLocal(req, seed);
    },
    /** ステージを区画 sec から。me=0/1 でその人の画面、-1 で1台2人の画面 */
    stage(id: string, sec = 0, me: -1 | 0 | 1 = -1) {
      cl.startLocal({ t: 'stage', id }, 1);
      cl.seat = me;
      const s = cl.session!.world.scene;
      if (s.t === 'stage' && sec > 0) jumpToSection(s.s, sec);
      if (s.t === 'stage') s.k = 200;
    },
    /** その区画のカメラを、区画全体が入る形に変える(点検用の俯瞰図。ページを開いている間ずっと効く) */
    wide(id: string, sec: number) {
      getLevel(id).secs[sec].cam = 'fix';
    },
    /** しおりの page(名前)の mv 番目の見本を、f フレーム目で開く */
    book(page: string, mv = 0, f = 0, on: 0 | 1 = 1) {
      if (cl.session?.world.scene.t !== 'hub') cl.startLocal({ t: 'hub' }, 1);
      const w = cl.session!.world;
      w.prog.open = 1;
      const pg = leaves(w).findIndex((l) => l.p.id === page);
      w.pause = { by: 0, sel: 0, t: 90, on, pg, mv, mt: f };
      Object.assign(cl.session!, { prev: w });
      cl.draw(1 / 60, 1);
    },
    /** 入力の列を流し込む。[[ミチ, ヅレ], …] */
    feed(words: [number, number][]) {
      for (const [a, b] of words) cl.tick(a, b);
    },
    /** n フレーム進めながら描く(カメラや粒を落ち着かせる) */
    run(n: number, a = 0, b = 0) {
      for (let i = 0; i < n; i++) {
        cl.tick(a, b);
        cl.draw(1 / 60, 0);
      }
    },
    draw(dt = 1 / 60) {
      cl.draw(dt, 0);
    },
    world: () => cl.session?.world,
  };
}
