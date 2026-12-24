// 2章: 縄で転ばせる敵(猪・うり坊・大猪・カラス)と、ドミノ倒しになる屋台
import { clamp } from '../../core/dmath.ts';
import { T } from '../consts.ts';
import { isSolidCode, tileAt } from '../level.ts';
import type { Level } from '../level.ts';
import { overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { ropeHit } from '../rules/rope.ts';

/** 種類ごとの数値。w h=体(px) hit=当たりの下端をどれだけ地面から浮かすか */
export const BOAR = {
  boar: { w: 51, h: 45, hit: 7, spd: 5, tell: 90, need: 1 },
  uri: { w: 28, h: 22, hit: 4, spd: 3.6, tell: 40, need: 1 },
  big: { w: 104, h: 84, hit: 8, spd: 2.8, tell: 60, need: 3 },
} as const;
/** これより遠くで張ると、気づかれる(タイル) */
export const FAR = 6;
/** 気づく範囲(FAR のさらに先、タイル)と、気づくまでのフレーム。途中でゆるめれば忘れる */
export const SEE = 4;
export const NOTICE = 8;
const kindOf = (k: Ctx, e: Ent) => BOAR[(k.def(e).kind ?? 'boar') as keyof typeof BOAR];

/** 足元の地面。幅 span タイルまでの穴はまたぐ。無ければ null */
export function footing(lv: Level, x: number, foot: number, span = 2): number | null {
  const top = (c: number): number | null => {
    const r0 = Math.round(foot / T);
    for (let r = r0 - 1; r <= r0; r++) if (isSolidCode(tileAt(lv, c, r)) && !isSolidCode(tileAt(lv, c, r - 1))) return r * T;
    return null;
  };
  const c = Math.floor(x / T);
  const here = top(c);
  if (here !== null) return here;
  for (let a = 1; a <= span; a++) for (let b = 1; b <= span + 1 - a; b++) {
    const l = top(c - a);
    const r = top(c + b);
    if (l !== null && r !== null) return Math.min(l, r);
  }
  return null;
}
/** 進む先の、足の高さに張られた縄。near=すぐ前にある far=気づくほど遠くにある */
function ropeAhead(e: Ent, k: Ctx): 'near' | 'far' | '' {
  const foot = e.y + e.h;
  const box = (n: number) => ({ x: e.dir > 0 ? e.x + e.w : e.x - n * T, y: foot - 24, w: n * T, h: 34 });
  const a = ropeHit(k.s, box(FAR));
  if (a) return a.taut && a.both ? 'near' : '';
  const b = ropeHit(k.s, box(FAR + SEE));
  return b && b.taut && b.both ? 'far' : '';
}

// ph: 0=待つ 1=予告 2=走る 3=転んだ 4=居なくなった(信号だけ残す) 5=跳び越し中
registerEnt('inoshishi', {
  make: (d) => {
    const q = BOAR[(d.kind ?? 'boar') as keyof typeof BOAR];
    return { x: d.x + T / 2 - q.w / 2, y: d.y + T - q.h, w: q.w, h: q.h, solid: 0, ph: 0, tm: 0, vx: 0, vy: 0, dir: d.dir ?? -1, bx: d.x + T / 2 - q.w / 2, by: d.y + T - q.h, know: 0, hits: 0, ang: 0, ok: 0, wide: 1, slow: 0, drag: -1 };
  },
  step(e, k) {
    const d = k.def(e);
    const { s, lv, fx } = k;
    const q = kindOf(k, e);
    const big = d.kind === 'big';
    const cx = e.x + e.w / 2;
    if (e.ph === 4) return;
    e.tm++;
    if (e.ph === 0) {
      const go = d.go !== undefined ? k.sig(d.go) >= (d.need ?? 1) : s.sec === e.sec;
      if (!go) {
        e.tm = 0;
        return;
      }
      if (e.tm < (d.delay ?? 30)) return;
      e.ph = 1;
      e.tm = 0;
      fx('ino_alert', cx, e.y, e.id, big ? 2 : d.kind === 'uri' ? 1 : 0);
      return;
    }
    if (e.ph === 1) {
      if (e.tm % 18 === 9) fx('ino_scratch', cx - e.dir * e.w * 0.4, e.y + e.h, e.dir);
      if (e.tm < (d.tell ?? q.tell)) return;
      e.ph = 2;
      e.tm = 0;
      e.know = 0;
      fx('ino_go', cx, e.y + e.h, big ? 2 : d.kind === 'uri' ? 1 : 0);
    }
    if (e.ph === 3) {
      // 転がって滑る
      e.x += e.vx;
      e.vx *= big ? 0.955 : 0.968;
      e.vy = Math.min(9, e.vy + 0.5);
      e.y += e.vy;
      const g = footing(lv, cx, e.y + e.h, 3);
      if (g !== null && e.y + e.h > g && e.vy > 0) {
        e.y = g - e.h;
        e.vy = e.vy > 3 ? -e.vy * 0.35 : 0;
      }
      e.ang += e.vx / 24;
      bump(e, k);
      if (e.tm < (big ? d.down ?? 70 : 80)) return;
      if (big && e.hits < (d.hp ?? q.need)) {
        e.ph = 1;
        e.tm = 30;
        e.ang = 0;
        fx('ino_alert', cx, e.y, e.id, 2);
        return;
      }
      e.ph = 4;
      e.ok = d.kind === 'uri' ? 0 : 1;
      fx('smoke', cx, e.y + e.h - 8);
      return;
    }
    // 走る(5=跳び越し中)
    if (e.slow > 0) {
      e.slow--;
      return;
    }
    e.vx = e.dir * (d.spd ?? q.spd);
    e.x += e.vx;
    if (e.tm % 9 === 0 && e.ph === 2) fx('ino_step', cx - e.dir * e.w * 0.4, e.y + e.h, big ? 1 : 0);
    const g = footing(lv, cx, e.y + e.h, big ? 3 : 2);
    if (e.ph === 5) {
      e.vy += 0.5;
      e.y += e.vy;
      if (g !== null && e.vy > 0 && e.y + e.h >= g) {
        e.y = g - e.h;
        e.vy = 0;
        e.ph = 2;
        fx('land', cx, e.y + e.h, 2);
      }
    } else if (g === null) {
      e.vy = Math.min(9, e.vy + 0.5);
      e.y += e.vy;
    } else {
      e.y = g - e.h;
      e.vy = 0;
    }
    if (big && bump(e, k)) {
      e.slow = d.stay ?? 40;
      return;
    }
    if (e.ph === 2) {
      // know: 0〜=張った縄を見ている長さ  -1=もう跳び越した
      if (!big && d.kind !== 'uri' && e.know >= 0) {
        const see = ropeAhead(e, k);
        if (see === 'far') {
          if (++e.know === NOTICE) fx('ino_know', cx, e.y);
        } else if (see === '') e.know = 0;
      }
      const box = { x: e.dir > 0 ? e.x + e.w * 0.5 : e.x, y: e.y + e.h - 16, w: e.w * 0.5, h: 22 };
      if (e.know >= NOTICE && ropeHit(s, { ...box, x: box.x + e.dir * 44 })) {
        e.ph = 5;
        e.vy = -8.2;
        e.know = -1;
        fx('ino_jump', cx, e.y + e.h);
      } else if (e.know >= 0) {
        const r = ropeHit(s, box);
        if (r && r.taut && r.both) {
          e.ph = 3;
          e.tm = 0;
          e.hits++;
          e.vy = -5.5;
          // 大猪は、最後の1回だけ遠くまで滑って屋台の列に突っ込む
          e.vx = e.dir * (big ? (e.hits >= (d.hp ?? q.need) ? 13 : 4) : 7.6);
          k.stop(8);
          fx('ino_trip', r.x, r.y, big ? 2 : d.kind === 'uri' ? 1 : 0, e.dir);
        } else if (r && r.taut && r.by !== 2 && d.kind !== 'uri') {
          // 片方しかふんばっていない: ふんばっていない人が、縄ごと持っていかれる
          const h = s.h[r.by];
          if (e.drag !== s.sec) fx('ino_drag', h.x + 13, h.y + 10, r.by);
          e.drag = s.sec;
          h.vx = e.dir * 6;
          h.vy = Math.min(h.vy, -4);
          h.on = 0;
          h.noAir = 14;
        }
      }
    }
    if (big && d.again && (e.x - (e.dir > 0 ? Math.max(s.h[0].x, s.h[1].x) : Math.min(s.h[0].x, s.h[1].x))) * e.dir > T * 13) {
      // 追い越してしまった大猪は、うしろから追い直す
      const back = e.dir > 0 ? Math.max(e.bx, Math.min(s.h[0].x, s.h[1].x) - T * 15) : Math.min(e.bx, Math.max(s.h[0].x, s.h[1].x) + T * 15);
      e.x = back;
      e.y = e.by;
      e.vy = 0;
      e.ph = 1;
      e.tm = 0;
      fx('ino_alert', e.x + e.w / 2, e.y, e.id, 2);
      return;
    }
    const far = Math.abs(e.x - e.bx) > (d.len ?? 40) * T;
    if (far || e.y > lv.H * T + 80) {
      const miss = d.kind !== 'uri' && !big;
      if (miss && (d.again ?? 1)) {
        // 逃した猪は、また来る
        e.ph = 1;
        e.tm = -(d.wait ?? 60);
        e.x = e.bx;
        e.y = e.by;
        e.vy = 0;
        fx('ino_alert', e.x + e.w / 2, e.y, e.id, 0);
      } else {
        e.ph = 4;
        e.ok = 1;
      }
    }
  },
  touch(e, h, i, k) {
    if (e.ph !== 2 && e.ph !== 5) return;
    const q = kindOf(k, e);
    if (!overlap(h, { x: e.x + 5, y: e.y + 6, w: e.w - 10, h: e.h - 6 - q.hit })) return;
    if (k.def(e).kind === 'uri') {
      // うり坊は、すねに当たるだけ
      if (h.on && h.lock === 0) {
        h.vy = -4;
        h.on = 0;
        h.lock = 10;
        k.fx('bonk', h.x + 13, h.y + 28, i);
      }
      return;
    }
    k.kill(i, 'boar');
  },
  on: (e) => !!e.ok,
});
/** 屋台に当たれば倒す */
function bump(e: Ent, k: Ctx): boolean {
  let any = false;
  const last = e.ph === 3 && e.hits >= (k.def(e).hp ?? 3); // 並びの屋台(row)は、大猪が最後に滑って突っ込んだときだけ倒れる
  for (const y of k.s.e) if (y.t === 'domino' && !y.ph && (!y.row || last) && overlap(e, { x: y.x + 10, y: y.y, w: y.w - 20, h: y.h })) {
    knock(y, e.vx < 0 ? -1 : 1, k);
    any = true;
  }
  return any;
}

// ── 屋台 ── 倒れると、となりも倒す。ph: 0=立つ 1=倒れる途中 2=倒れた
function knock(y: Ent, dir: number, k: Ctx): void {
  if (y.ph) return;
  y.ph = 1;
  y.tm = 0;
  y.dir = dir;
  k.fx('domino_hit', y.x + y.w / 2, y.y + y.h / 2, dir);
}
registerEnt('domino', {
  make: (d) => ({ y: d.y - T * ((d.h ?? 3) - 1), w: T * (d.w ?? 3), h: T * (d.h ?? 3), solid: 0, ph: 0, tm: 0, dir: 1, ang: 0, row: d.row ?? 0 }),
  step(e, k) {
    if (e.ph !== 1) {
      if (!e.ph && k.def(e).go !== undefined && k.sig(k.def(e).go) >= (k.def(e).need ?? 1)) knock(e, k.def(e).dir ?? 1, k);
      return;
    }
    e.tm++;
    const t = clamp(e.tm / 26, 0, 1);
    e.ang = e.dir * t * t * 1.4;
    if (e.tm === 13)
      for (const y of k.s.e) if (y.t === 'domino' && !y.ph && (y.x - e.x) * e.dir > 0 && Math.abs(y.x - e.x) < e.w + T * 2.5) knock(y, e.dir, k);
    if (e.tm >= 26) {
      e.ph = 2;
      k.fx('domino_down', e.x + e.w / 2 + e.dir * e.h * 0.4, e.y + e.h, 2, e.w);
    }
  },
  smash(e, k) {
    knock(e, 1, k);
  },
  on: (e) => e.ph === 2,
});

// ── カラス ── ph: 0=待つ 1=鳴く(予告) 2=飛ぶ 3=落ちる 4=居なくなった
registerEnt('karasu', {
  make: (d) => ({ x: d.x, y: d.y + 4, w: 32, h: 24, solid: 0, ph: 0, tm: 0, dir: d.dir ?? -1, bx: d.x, by: d.y + 4, vy: 0, vx: 0, ang: 0, ok: 0, wide: 1 }),
  step(e, k) {
    const d = k.def(e);
    const { s, fx } = k;
    if (e.ph === 4) return;
    e.tm++;
    if (e.ph === 0) {
      const go = d.go !== undefined ? k.sig(d.go) >= (d.need ?? 1) : s.sec === e.sec;
      if (!go) e.tm = 0;
      if (!go || e.tm < (d.delay ?? 30)) return;
      e.ph = 1;
      e.tm = 0;
      fx('karasu_cry', e.x + 16, e.y + 12, e.id);
      return;
    }
    if (e.ph === 1) {
      if (e.tm < (d.tell ?? 90)) return;
      e.ph = 2;
      e.tm = 0;
      fx('karasu_go', e.x + 16, e.y + 12);
      return;
    }
    if (e.ph === 3) {
      e.vy = Math.min(9, e.vy + 0.4);
      e.x += e.vx;
      e.y += e.vy;
      e.ang += 0.25;
      if (e.tm > 90) {
        e.ph = 4;
        e.ok = 1;
      }
      return;
    }
    e.vx = e.dir * (d.spd ?? 4);
    e.x += e.vx;
    const r = ropeHit(s, { x: e.x + 4, y: e.y + 4, w: e.w - 8, h: e.h - 8 });
    if (r && r.taut) {
      e.ph = 3;
      e.tm = 0;
      e.vy = -4;
      e.vx = -e.dir * 2;
      k.stop(6);
      fx('karasu_hit', r.x, r.y, e.dir);
      return;
    }
    if (Math.abs(e.x - e.bx) > (d.len ?? 40) * T) {
      e.ph = d.again ?? 1 ? 1 : 4;
      e.ok = e.ph === 4 ? 1 : 0;
      e.tm = 0;
      e.x = e.bx;
      e.y = e.by;
    }
  },
  touch(e, h, i, k) {
    if (e.ph === 2 && overlap(h, { x: e.x + 4, y: e.y + 4, w: e.w - 8, h: e.h - 8 })) k.kill(i, 'karasu');
  },
  on: (e) => !!e.ok,
});
