// カメラ: どんな映し方の部屋でも、自分の主役が画面の外に置き去りにならない
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/levels/all.ts';
import { VIEW_H, VIEW_W } from '../src/core/types.ts';
import { newCam, updateCam } from '../src/plat/cam.ts';
import type { Cam } from '../src/plat/cam.ts';
import { allStages, getLevel } from '../src/plat/level.ts';
import { initPlat, jumpToSection } from '../src/plat/step.ts';
import type { PlatState } from '../src/plat/state.ts';

const at = (s: PlatState, i: number): [number, number] => [s.h[i].x + s.h[i].w / 2, s.h[i].y + s.h[i].h / 2];
const inView = (cam: Cam, [x, y]: [number, number]): boolean => Math.abs(x - cam.x) < VIEW_W / 2 / cam.z && Math.abs(y - cam.y) < VIEW_H / 2 / cam.z;
const roll = (cam: Cam, s: PlatState, me: -1 | 0 | 1, sec: number): void => {
  const lv = getLevel(s.id);
  for (let k = 0; k < sec * 60; k++) updateCam(cam, s, lv, me, [at(s, 0), at(s, 1)], 1 / 60, k / 60);
};
const rooms: [string, number][] = [];
for (const d of allStages()) if (!d.hub && d.ch >= 0 && d.ch <= 10) getLevel(d.id).secs.forEach((q, i) => i && !q.rules.robo && rooms.push([d.id, i])); // 体の章は、2人とも1台のロボに乗っている

test('前の部屋へ戻った人を、カメラが追う。帰ってくれば、元の映し方に戻る', () => {
  for (const [id, sec] of rooms) {
    const lv = getLevel(id);
    for (const me of [0, 1] as const) {
      const s = initPlat(id, 1);
      jumpToSection(s, sec);
      const cam = newCam();
      roll(cam, s, me, 1);
      const [x, y, z] = [cam.x, cam.y, cam.z];
      const h = s.h[me];
      const [hx, hy] = [h.x, h.y];
      // 自分だけ、前の部屋の出発点へ
      const back = lv.secs[sec - 1].spawn[me];
      h.x = back.x;
      h.y = back.y;
      roll(cam, s, me, 2);
      assert.ok(inView(cam, at(s, me)), `${id} 部屋${sec + 1} 席${me}: 前の部屋へ戻ると、画面から消える`);
      h.x = hx;
      h.y = hy;
      roll(cam, s, me, 4);
      assert.ok(Math.abs(cam.x - x) < 6 && Math.abs(cam.y - y) < 6 && Math.abs(cam.z - z) < 0.02, `${id} 部屋${sec + 1} 席${me}: 元の映し方に戻らない`);
    }
  }
});
test('1台で2人のときも、2人とも画面に残る', () => {
  for (const [id, sec] of rooms) {
    const lv = getLevel(id);
    const s = initPlat(id, 1);
    jumpToSection(s, sec);
    const cam = newCam();
    roll(cam, s, -1, 1);
    const q = lv.secs[sec - 1];
    const back = q.spawn[0];
    // 縮めても入りきらないほど離れた場合は除く
    if (Math.abs(back.x - s.h[1].x) > 2000 || Math.abs(back.y - s.h[1].y) > 1000) continue;
    s.h[0].x = back.x;
    s.h[0].y = back.y;
    roll(cam, s, -1, 3);
    assert.ok(inView(cam, at(s, 0)) && inView(cam, at(s, 1)), `${id} 部屋${sec + 1}: どちらかが画面から消える`);
  }
});
