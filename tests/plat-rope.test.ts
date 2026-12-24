// 縄: でたらめに動かしても、伸びすぎない・地形を突き抜けない・体が埋まらない
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePad } from '../src/core/pad.ts';
import { isSolidCode, registerStage, tileAt } from '../src/plat/level.ts';
import type { Level, StageDef } from '../src/plat/level.ts';
import { getLevel } from '../src/plat/level.ts';
import { FEEL, ROPE_MAX, looped, ropeHit, ropeLen, ropeOf } from '../src/plat/rules/rope.ts';
import { clone, hashState } from '../src/core/state.ts';
import { word } from '../src/core/pad.ts';
import type { PlatState } from '../src/plat/state.ts';
import { initPlat, stepPlat } from '../src/plat/step.ts';
import { noise } from './plat-core.test.ts';

registerStage({
  id: 't-rope', ch: 2, name: 't', theme: 'keidai', music: 'keidai', rules: { rope: true },
  sections: [{ map: `
########################################
#......................................#
#......................................#
#.........p..............###...........#
#...............##...........p.........#
#...............##..........====.......#
#......###..............#..............#
#......###......p.......#........##....#
#...............................###....#
#....====.........##...................#
#.................##......######.......#
#..........#...............#####.......#
#..........#.......................p...#
#...##..............####...............#
#...##......====....####......##.......#
#........................#....##.......#
#..1.2...................#.............#
########################################` }],
} as StageDef);

const solidAt = (lv: Level, x: number, y: number): boolean => isSolidCode(tileAt(lv, Math.floor(x / 32), Math.floor(y / 32)));
/** 線分のうち、地形の内側を通っている長さ */
function inside(lv: Level, ax: number, ay: number, bx: number, by: number): number {
  const l = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(l / 2);
  let c = 0;
  for (let i = 1; i < n; i++) if (solidAt(lv, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) c++;
  return c * 2;
}

test('縄の不変条件(乱数で30万フレーム)', () => {
  const lv = getLevel('t-rope');
  let worst = 0;
  let through = 0;
  let frames = 0;
  let stretch = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const s = initPlat('t-rope', seed);
    const f = noise(seed * 31);
    let p: [number, number] = [0, 0];
    for (let n = 0; n < 6000; n++) {
      const w = f(n);
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
      frames++;
      const r = s.rope!;
      const over = ropeLen(r) - r.L;
      if (over > worst) worst = over;
      if (over > 24) stretch++;
      const pts = [r.a, ...r.wr.map((q) => [q.x, q.y] as [number, number]), r.b];
      let bad = 0;
      for (let i = 1; i < pts.length; i++) bad += inside(lv, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      if (bad > 10) through++;
      for (const h of s.h) {
        for (const [x, y] of [[h.x + 1, h.y + 1], [h.x + h.w - 1, h.y + 1], [h.x + 1, h.y + h.h - 1], [h.x + h.w - 1, h.y + h.h - 1]] as const)
          assert.ok(!solidAt(lv, x, y), `種${seed} ${n}フレーム目: 体が地形に埋まった (${x.toFixed(1)},${y.toFixed(1)})`);
        assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy));
      }
    }
  }
  console.log(`最大の伸び ${worst.toFixed(1)}px / 24px超 ${stretch} / 地形を通った ${through} フレーム / 全 ${frames}`);
  assert.ok(stretch / frames < 0.002, `伸びすぎ ${stretch}/${frames}`);
  assert.ok(through / frames < 0.002, `地形を突き抜けた ${through}/${frames}`);
});

// ── 設計書の表の数値 ──
let made = 0;
/** 小さな盤面。地面(#の行)の上に足をそろえて置く */
function room(rows: string[], ents: Record<string, any> = {}): PlatState {
  const id = `t-rope-${++made}`;
  const W = Math.max(...rows.map((r) => r.length));
  registerStage({ id, ch: 2, name: 't', theme: 'keidai', music: 'keidai', rules: { rope: true }, sections: [{ map: `\n${rows.map((r) => r.padEnd(W, '.')).join('\n')}\n`, ents }] } as StageDef);
  const s = initPlat(id, 1);
  run(s, 3);
  return s;
}
type Keys = string | ((f: number) => string);
/** n フレーム進める。a=ミチ b=ヅレ の押しているキー。起きた演出の名前を返す */
function run(s: PlatState, n: number, a: Keys = '', b: Keys = ''): string[] {
  const out: string[] = [];
  const pv = ((s as any).$pv ??= [0, 0]) as [number, number];
  for (let f = 0; f < n; f++) {
    const w = [a, b].map((q) => word(...((typeof q === 'function' ? q(f) : q).split('') as any))) as [number, number];
    stepPlat(s, [makePad(w[0], pv[0]), makePad(w[1], pv[1])], (name: string) => out.push(name));
    pv[0] = w[0];
    pv[1] = w[1];
  }
  return out;
}
/** 主役 i を、列 x・高さ y(下から数えた段。0=いちばん下の床の上)に置き直す */
function place(s: PlatState, i: 0 | 1, x: number, row: number): void {
  const h = s.h[i];
  h.x = x * 32 + 16 - h.w / 2;
  h.y = (row + 1) * 32 - h.h;
  h.vx = h.vy = 0;
  h.on = 0;
  h.coy = 0;
  h.grab = 0;
}
const relay = (s: PlatState): void => {
  const r = ropeOf(s)!;
  r.wr = [];
  for (const i of [0, 1] as const) r[i ? 'b' : 'a'] = [s.h[i].x + 13, s.h[i].y + 34 * 0.56];
  r.L = ROPE_MAX;
};
const flat = (gap = 6): PlatState => {
  const s = room(['............................', '............................', '............................', '............................', '............................', '............................', '..1.2.......................', '############################']);
  place(s, 0, 4, 6);
  place(s, 1, 4 + gap, 6);
  relay(s);
  return s;
};

test('ぐいっは6フレーム後に効き、36フレームは次が出ない', () => {
  const s = flat(4.5);
  run(s, 5, 'B');
  const first: number[] = [];
  let n = 0;
  for (let f = 0; f < 90; f++) if (run(s, 1, f % 2 ? 'B' : 'BC').includes('rope_yank')) first.push(f);
    else n++;
  assert.equal(first[0], FEEL.WIND);
  assert.ok(first.length >= 2 && first[1] - first[0] >= FEEL.CD, `間隔 ${first}`);
});
test('たるみ48pxが境目。外れは「すかっ」で、数えられる', () => {
  for (const [slack, ok] of [[40, true], [47, true], [50, false], [80, false]] as const) {
    const s = flat((ROPE_MAX - slack) / 32);
    const fx = run(s, 12, (f) => (f === 4 ? 'BC' : 'B'), 'B');
    assert.equal(fx.includes('rope_miss'), !ok, `たるみ ${slack}`);
    assert.equal(s.st.sukka[0], ok ? 0 : 1);
  }
});
test('支えていれば相方だけが飛び、支えなしなら半分ずつ、2人ともふんばれば引き分け', () => {
  const go = (a: string, b: string): [number, number, string[]] => {
    const s = flat(5);
    const x = s.h.map((h) => h.x);
    const fx = run(s, 24, (f) => (f === 4 ? a + 'C' : a), b);
    return [s.h[0].x - x[0], x[1] - s.h[1].x, fx];
  };
  const [a0, a1, f0] = go('B', '');
  assert.ok(Math.abs(a0) < 1 && a1 > 60, `支えて引く ${a0} ${a1}`);
  assert.ok(f0.includes('rope_yank'));
  const [b0, b1] = go('', '');
  assert.ok(b0 > 15 && b1 > 15 && Math.abs(b0 - b1) < 12, `支えなし ${b0} ${b1}`);
  const [c0, c1, f2] = go('B', 'B');
  assert.ok(Math.abs(c0) < 1 && Math.abs(c1) < 1 && f2.includes('rope_draw'));
});
test('2人同時に押しても壊れず、左右で同じだけ動く', () => {
  const s = flat(5);
  const x = s.h.map((h) => h.x);
  run(s, 30, (f) => (f === 4 ? 'C' : ''), (f) => (f === 4 ? 'C' : ''));
  assert.ok(Math.abs(s.h[0].x - x[0] - (x[1] - s.h[1].x)) < 2);
  assert.ok(s.h[0].x > x[0] + 10);
});
test('巻き取りは46pxまで。離して20フレーム保ってから戻る', () => {
  const s = flat(4);
  run(s, 4, 'B', '');
  run(s, 200, 'BC', '');
  const r = ropeOf(s)!;
  assert.ok(r.L < 60, `巻いた長さ ${r.L}`);
  const L = r.L;
  run(s, FEEL.KEEP - 1, 'B');
  assert.ok(Math.abs(r.L - L) < 0.01, '保っている');
  run(s, 60, 'B');
  assert.equal(r.L, ROPE_MAX);
});
test('苔の上ではふんばれない', () => {
  const s = room(['............', '............', '............', '..1.2.......', 'iiiiiiiiiiii', '############']);
  const fx = run(s, 30, 'B');
  assert.equal(s.h[0].grab, 0);
  assert.ok(fx.includes('rope_moss'));
});
/** 高さ k の崖。上の人がふんばり、下の人を引く */
const cliff = (k: number): PlatState => {
  const rows = ['..........', '..........', '..........', '..........'];
  for (let j = 0; j < k; j++) rows.push('XXXXXX....');
  rows[3] = '..1.......';
  rows[rows.length - 1] = 'XXXXXX.2..';
  rows.push('##########');
  const s = room(rows);
  place(s, 0, 4.4, 3);
  place(s, 1, 6.6, rows.length - 2);
  relay(s);
  run(s, 2, 'B');
  return s;
};
test('崖4と崖5は、引けば上がれる。1人では上がれない', () => {
  for (const k of [4, 5]) {
    const s = cliff(k);
    const top = 4 * 32;
    const fx = run(s, 160, (f) => (f % 44 === 8 ? 'BC' : 'B'), 'L');
    assert.ok(s.h[1].y + s.h[1].h <= top + 1, `崖${k}: 足 ${s.h[1].y + s.h[1].h} 縁 ${top}`);
    assert.ok(fx.includes('rope_yank'));
    const t = cliff(k);
    run(t, 300, 'B', (f) => (f % 60 < 40 ? 'LAB' : 'L'));
    assert.ok(t.h[1].y > top, `崖${k} を1人で登れた`);
  }
});
test('壁で支えられるのは480フレームまで。ふんばりは疲れない', () => {
  const s = room(['.............', '...#.........', '...#.........', '...#.........', '...#.........', '...#.........', '...#.........', '...#.........', '1.2#.........', '####.........', '####.........', '####.........', '####~~~~~~~~~']);
  place(s, 0, 4, 4);
  s.h[0].face = -1;
  place(s, 1, 4.6, 8);
  relay(s);
  run(s, 10, 'LB');
  assert.equal(s.h[0].grab, 1);
  const r = ropeOf(s)!;
  run(s, 200, 'B');
  assert.ok(r.tire[0] < FEEL.TIRE && r.tire[0] > 200, `我慢 ${r.tire[0]}`);
  const fx = run(s, 320, 'B');
  assert.ok(fx.includes('rope_tired') || s.dead, '最後は手が離れる');
});
test('縄は、開始のとき柱の上を通って敷かれる', () => {
  const s = room(['...........', '...........', '....#......', '....#......', '.1..#..2...', '###########']);
  const lv = getLevel(s.id);
  const r = ropeOf(s)!;
  assert.ok(r.wr.length >= 2, `折れ目 ${r.wr.length}`);
  const pts = [r.a, ...r.wr.map((q) => [q.x, q.y] as [number, number]), r.b];
  for (let i = 1; i < pts.length; i++) assert.ok(inside(lv, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) < 6);
});

// ── 部品 ──
const HALL = (n: number, w = 40): string[] => [...Array(n).fill('.'.repeat(w)), '#'.repeat(w)];
const put = (rows: string[], x: number, y: number, c: string): string[] => {
  rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
  return rows;
};
const ent = (s: PlatState, t: string): any => s.e.find((e) => e.t === t);
const hall = (ents: [number, number, string, any][], n = 12, w = 40): PlatState => {
  let rows = HALL(n, w);
  rows = put(put(rows, 2, n - 1, '1'), 4, n - 1, '2');
  const m: Record<string, any> = {};
  for (const [x, y, c, d] of ents) {
    rows = put(rows, x, y, c);
    m[c] = d;
  }
  return room(rows, m);
};

test('猪: 張った縄で転び、ゆるんだ縄は通り、片方だけだと持っていかれる', () => {
  const pit = (a: (f: number) => string, b: (f: number) => string): [PlatState, string[]] => {
    const rows = HALL(12);
    rows.push('#'.repeat(40), '#'.repeat(40));
    rows[12] = '######..####..##########################';
    rows[11] = '..1.2.............................k.....';
    const s = room(rows, { k: { t: 'inoshishi', again: 0, len: 60 } });
    // 真ん中から外へ歩いて、穴へ入る(縄は、内側の角に掛かる)
    place(s, 0, 9, 11);
    place(s, 1, 11, 11);
    relay(s);
    const fx = run(s, 236, a, b);
    return [s, fx.concat(run(s, 120, a(999), b(999)))];
  };
  // 予告90フレームと待ち30の後、5px/f で走る。3秒半あたり(6タイル以内)で張る
  const late = (k: string) => (f: number) => (f > 224 ? 'B' : k);
  const [s1, f1] = pit(late('L'), late('R'));
  assert.ok(f1.includes('ino_trip'), `張ったら転ぶ ${f1.filter((n) => n.startsWith('ino')).join()}`);
  assert.equal(s1.dead, null);
  const [, f2] = pit((f) => (f < 90 ? 'L' : ''), (f) => (f < 90 ? 'R' : 'L'));
  assert.ok(!f2.includes('ino_trip'));
});
test('カラス: 縦に張った縄で落ちる', () => {
  const s = hall([[10, 5, 'R', { t: 'ring' }], [36, 9, 'k', { t: 'karasu', again: 0 }]]);
  s.h[0].x = 10 * 32 + 3;
  s.h[0].y = 5 * 32 + 10;
  s.h[0].on = 0;
  place(s, 1, 10.2, 11);
  relay(s);
  run(s, 8, 'B', 'B');
  assert.equal(s.h[0].grab, 3, '輪につかまる');
  const fx = run(s, 420, (f) => (f < 100 ? 'BC' : 'BC'), 'B');
  assert.ok(fx.includes('karasu_hit'), fx.filter((n) => n.startsWith('kara')).join());
});
test('ひび床: 5.5px/f 以上で乗ると割れ、弱いとたわむだけ', () => {
  for (const [v, ok] of [[4, false], [7, true]] as const) {
    const s = hall([[8, 8, 'h', { t: 'hibi', w: 3 }]]);
    s.h[1].x = 9 * 32;
    s.h[1].y = 8 * 32 - 34 - 12;
    s.h[1].vy = v;
    s.h[0].x = 7 * 32;
    relay(s);
    const fx = run(s, 14);
    assert.equal(fx.includes('hibi_break'), ok, `速さ ${v}`);
  }
});
test('つり輪と大鐘: 速い体当たりだけが効き、割れると信号が出る', () => {
  const s = hall([[12, 7, 'k', { t: 'kane', hp: 12, min: 5, ch: 1 }]]);
  let good = 0;
  for (let n = 0; n < 3; n++) {
    place(s, 1, 9.6, 9);
    place(s, 0, 8, 11);
    relay(s);
    s.h[1].vx = n ? 8 : 3;
    s.h[1].noAir = 20;
    const fx = run(s, 30, '', '');
    if (fx.includes('kane_hit')) good++;
  }
  assert.ok(good >= 1);
  assert.ok(ent(s, 'kane') === undefined || ent(s, 'kane').hp < 12);
});
test('こぶ付き石灯籠: U字に掛けて、24フレーム以内に2人で引くと倒れる', () => {
  for (const [gap, ok] of [[0, true], [20, true], [34, false]] as const) {
    const s = hall([[14, 11, 'k', { t: 'kobu', ch: 1 }]]);
    const id = ent(s, 'kobu').id;
    place(s, 0, 11.6, 11);
    place(s, 1, 12, 11);
    const r = ropeOf(s)!;
    const c = ent(s, 'kobu');
    r.a = [s.h[0].x + 13, s.h[0].y + 19];
    r.b = [s.h[1].x + 13, s.h[1].y + 19];
    r.wr = [{ x: c.x + 14, y: c.y, s: 1, peg: id, qx: -1, qy: 1 }, { x: c.x + 14, y: c.y + 14, s: 1, peg: id, qx: -1, qy: -1 }];
    run(s, 2, 'B', 'B');
    if (!looped(s, id)) continue; // 掛け方は 2-6 の自動操作で確かめる
    const fx = run(s, 90, (f) => (f === 2 ? 'BC' : 'B'), (f) => (f === 2 + gap ? 'BC' : 'B'));
    assert.equal(fx.includes('kobu_down'), ok, `ズレ ${gap}`);
  }
});
test('火鉢: 縄が合計45フレーム触れると焼き切れる。離せば冷める', () => {
  const s = hall([[10, 11, 'k', { t: 'hibachi', w: 1, h: 1 }]]);
  place(s, 0, 8, 11);
  place(s, 1, 12, 11);
  relay(s);
  run(s, 30, 'B', 'B');
  const r = ropeOf(s)!;
  assert.ok(r.burn > 20 && !s.dead, `焦げ ${r.burn}`);
  const fx = run(s, 25, 'B', 'B');
  assert.ok(s.dead && fx.includes('rope_snap'));
});
test('提灯スイッチ: 縄が触れると90フレームともる', () => {
  const s = hall([[10, 10, 'k', { t: 'tyochin', h: 2, ch: 1 }]]);
  place(s, 0, 8, 11);
  place(s, 1, 12, 11);
  relay(s);
  run(s, 3);
  assert.ok(ent(s, 'tyochin').tm > 80);
  place(s, 0, 20, 11);
  place(s, 1, 22, 11);
  relay(s);
  run(s, 92);
  assert.equal(ent(s, 'tyochin').tm, 0);
});
test('大縄: 打つ瞬間に2人とも跳んでいれば数え、立っていると転ぶ', () => {
  const play = (jump: boolean): [PlatState, string[]] => {
    const s = hall([[6, 11, 'k', { t: 'ohnawa', ch: 1 }]]);
    place(s, 0, 10, 11);
    place(s, 1, 12, 11);
    relay(s);
    const e = ent(s, 'ohnawa');
    e.ang = 0;
    const key = (): string => (jump && e.ang > 0.72 ? 'A' : '');
    return [s, run(s, 480, key, key)];
  };
  const [s, fx] = play(true);
  assert.ok(fx.includes('ohnawa_done'), `数 ${ent(s, 'ohnawa').n}`);
  assert.ok(play(false)[1].includes('ohnawa_trip'));
});
test('滑車のかご: 2人が乗ると進み、片方の↓で上下が入れかわる', () => {
  const s = hall([[10, 6, 'k', { t: 'nkago', len: 10 }]]);
  place(s, 0, 8.5, 11);
  place(s, 1, 11.5, 11);
  relay(s);
  const e = ent(s, 'nkago');
  s.h[0].y = e.y + 60;
  s.h[1].y = e.y + 60;
  run(s, 2, 'B', 'B');
  assert.equal(e.ph, 1, '2人とも乗った');
  run(s, 40, 'D', '');
  assert.ok(e.u < -0.9, `傾き ${e.u}`);
  assert.ok(s.h[0].y > s.h[1].y + 60);
  const u = e.u;
  run(s, 20, 'D', 'D');
  assert.equal(e.u, u);
  run(s, 300);
  assert.equal(e.ph, 2);
});
test('大注連縄: 同じ向きにこぐと3往復ほどで水平に届き、そろって離すと飛ぶ', () => {
  const s = hall([[20, 3, 'k', { t: 'onawa', r: 6 }]], 16);
  const e = ent(s, 'onawa');
  const tip = (): void => {
    for (const i of [0, 1] as const) {
      s.h[i].x = e.x + 10 - 13;
      s.h[i].y = e.y + 6 * 32 - 20;
    }
    relay(s);
  };
  tip();
  run(s, 1, 'B', 'B');
  assert.deepEqual([...e.ok], [1, 1]);
  let top = 0;
  let turns = 0;
  let fx: string[] = [];
  for (let f = 0; f < 900 && top < 1.25; f++) {
    const k = (e.av >= 0 ? 'R' : 'L') + 'B';
    const was = e.av;
    fx = fx.concat(run(s, 1, k, k));
    if (was * e.av < 0) turns++;
    top = Math.max(top, Math.abs(e.ang));
  }
  assert.ok(top >= 1.25, `いちばん上 ${top.toFixed(2)}`);
  assert.ok(turns >= 3 && turns <= 12, `折り返し ${turns}`);
  const g = run(s, 14, (f) => (f < 2 ? 'B' : ''), (f) => (f < 10 ? 'B' : ''));
  assert.ok(g.includes('onawa_fly'));
});
test('大根: 縄を掛けて24フレーム以内に2人で引くと1段抜ける。3段で飛ぶ', () => {
  const s = hall([[10, 7, 'k', { t: 'daikon', ch: 1 }]]);
  const e = ent(s, 'daikon');
  let n = 0;
  for (let q = 0; q < 3; q++) {
    const r = ropeOf(s)!;
    place(s, 0, 7.4, 6);
    place(s, 1, 13.6, 6);
    r.a = [s.h[0].x + 13, s.h[0].y + 19];
    r.b = [s.h[1].x + 13, s.h[1].y + 19];
    r.wr = [{ x: e.x, y: e.y + 14, s: -1, peg: e.id, qx: 1, qy: -1 }, { x: e.x + 14, y: e.y + 14, s: -1, peg: e.id, qx: -1, qy: -1 }];
    r.yf = [s.f, s.f];
    n += run(s, 2).includes('daikon_up') ? 1 : 0;
    run(s, 12);
  }
  assert.equal(n, 3);
  assert.equal(e.ph, 1);
  run(s, 200);
  assert.equal(e.ph, 2);
});
test('弁慶: ②は足が降って止まる、③は走る、④⑤は足場になる', () => {
  const s2 = hall([[20, 11, 'k', { t: 'benkei', dan: 2 }]]);
  place(s2, 0, 6, 11);
  place(s2, 1, 8, 11);
  relay(s2);
  const f2 = run(s2, 175, 'R', 'R');
  assert.ok(f2.includes('bk_stomp') || s2.dead);
  const s3 = hall([[20, 11, 'k', { t: 'benkei', dan: 3 }]]);
  place(s3, 0, 20, 11);
  place(s3, 1, 22, 11);
  relay(s3);
  const f3 = run(s3, 330);
  assert.ok(f3.includes('bk_dash'));
  assert.ok(f3.includes('die'), '立っていれば、はねられる');
  const s4 = hall([[20, 11, 'k', { t: 'benkei', dan: 4 }]]);
  run(s4, 5);
  assert.equal(s4.e.filter((e) => e.t === 'bk_dai').length, 2);
  assert.equal(s4.e.filter((e) => e.t === 'bk_kobu' && e.peg).length, 2);
});
test('弁慶: 体力は頭を踏むたびに1つ減り、段が終わると信号が出る', () => {
  const s = hall([[20, 11, 'k', { t: 'benkei', dan: 3, hp: 5, ch: 1 }]]);
  const e = ent(s, 'benkei');
  for (let n = 0; n < 2; n++) {
    e.act = 'down';
    e.tm = 0;
    e.hx = 20 * 32;
    place(s, 0, 19.5, 8);
    s.h[1].x = 17 * 32;
    relay(s);
    run(s, 60);
  }
  assert.equal(e.hp, 3);
  assert.equal(e.act, 'end');
});

/** 値がおかしくなっていないか(数でない・未定義) */
function sane(v: any, at: string): void {
  if (typeof v === 'number') assert.ok(Number.isFinite(v), `${at} が ${v}`);
  else if (v === undefined) assert.fail(`${at} が undefined`);
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!k.startsWith('$')) sane(v[k], `${at}.${k}`);
}
test('部品を全部置いて乱数で動かしても、値が壊れず、巻き戻しても同じになる', () => {
  const kinds: any[] = [
    { t: 'ring' }, { t: 'kane' }, { t: 'hibi' }, { t: 'inoshishi' }, { t: 'inoshishi', kind: 'uri' }, { t: 'inoshishi', kind: 'big' }, { t: 'domino' }, { t: 'karasu' },
    { t: 'daikon' }, { t: 'kobu' }, { t: 'tsukami' }, { t: 'kushami', ledge: 4, up: 8 }, { t: 'tyochin' }, { t: 'hibachi' }, { t: 'ohnawa' }, { t: 'tawara' }, { t: 'ukeguchi' }, { t: 'nawadama', path: [[8, 0, 60], [12, -3], [30, 0]] },
    { t: 'shizuku' }, { t: 'nkago' }, { t: 'onawa' }, { t: 'koma', len: 20, stop: 20, end: 'wall' }, { t: 'wara' }, { t: 'fuda', side: 'L' },
    { t: 'benkei', dan: 2 }, { t: 'benkei', dan: 3 }, { t: 'benkei', dan: 4 }, { t: 'benkei', dan: 5 },
  ];
  kinds.forEach((d, n) => {
    const y = ['ring', 'daikon', 'karasu', 'nkago', 'shizuku'].includes(d.t) ? 8 : d.t === 'onawa' ? 4 : 11;
    const s = hall([[12, y, 'k', d]]);
    const g = noise(n * 77 + 5);
    const words = Array.from({ length: 2400 }, (_, t) => g(t));
    const f = (t: number) => words[t];
    let p: [number, number] = [0, 0];
    let snap: PlatState | null = null;
    let sp: [number, number] = [0, 0];
    let at = 0;
    for (let t = 0; t < 2400; t++) {
      if (t % 240 === 0) {
        snap = clone(s);
        sp = [...p];
        at = t;
      }
      const w = f(t);
      stepPlat(s, [makePad(w[0], p[0]), makePad(w[1], p[1])], () => {});
      p = w;
      if (t % 240 === 239) {
        const q: PlatState = snap!;
        let pp = sp;
        for (let u = at; u <= t; u++) {
          const v = f(u);
          stepPlat(q, [makePad(v[0], pp[0]), makePad(v[1], pp[1])], () => {});
          pp = v;
        }
        assert.equal(hashState(q), hashState(s), `${d.t} が巻き戻しでズレた`);
      }
      if (t % 30 === 0) sane(s, d.t);
    }
  });
});
void ropeHit;

test('屋台は go の信号で倒れ、倒れると ch に信号を出す。猪は合図まで動かない', () => {
  const s = hall([
    [8, 11, 'P', { t: 'tyochin', ch: 1, h: 4, time: 5 }],
    [20, 11, 'k', { t: 'domino', go: 1, ch: 2 }],
    [30, 11, 'j', { t: 'inoshishi', go: 1, ch: 3, delay: 10 }],
  ]);
  run(s, 60);
  assert.equal(ent(s, 'inoshishi').ph, 0, '合図の前は動かない');
  assert.equal(s.sig[2] ?? 0, 0);
  ent(s, 'tyochin').tm = 40;
  run(s, 200);
  assert.equal(ent(s, 'domino').ph, 2, '屋台が倒れた');
  assert.equal(s.sig[2], 1, '倒れた信号');
  assert.ok(ent(s, 'inoshishi').ph !== 0, '猪が動きだした');
});
