// 7章の部品(神輿)。項目は [ ] が既定値。単位はタイル。
//   ni_oki    神輿の置き台。文字の位置から右へ w[6]。 has: 1=最初から神輿が載っている(2人が両脇に来ると担ぐ) 0=ここへ下ろす(像が台の上に来て、2人とも地上なら下ろす)
//             担いだ(has:1)・下ろした(has:0)あとは信号 ch を出し続ける。手ぶらで先へ行けないよう、担ぐ区画では ch で開く扉を置く
//             下ろすと、追ってきた ni_oi は跳ね返って消える。鳥居の前には必ず置く。やり直しのときは、担いだところから始まる
//   ni_karasu カラス。文字の位置で待ち、像が来ると飛び移って、像を後ろへ毎f push[0.2] 押す。2人とも3f以上宙にいるか、かけ声で追い払う。
//             dir[1]=進む向き  gold: 1=金のカラス(gu:[dx,dy][0,1] にある具をくわえる。かけ声で追い払うと落とし、跳んで追い払うと持って逃げる)
//   ni_kaze   谷風。文字の位置が左上。 w h=風の範囲。 pad:[x,w][0,6]=2人がそろうと吹き出す床(文字からの列) padY[h]=その床の上面(文字から下へ何タイル) end[x]=この列より右に2人とも降りると止む
//             何もしないと0.45でゆっくり上がり、↑(か A)で1.2で上がり、↓で1.2で下がる。横は最大1.6。像のすべりは半分
//   ni_taiko  大太鼓(乗る床)。文字の位置から右へ w[10]。2人とも乗ると16f沈んで跳ね上がる。その間(と着地の20f前から)に A を押した人は強い跳ね。 weak[11] hi[14.5]
//             乗っている間、A では跳べない。となり合う太鼓に1人ずつでも、2人そろったと数える。 text: 胴に出す文字
//   ni_tsutsu 発射筒。文字の位置が左下。 w[6] h[6]。宙にいる2人が45f以内のずれでBを押すと、尺玉を吸い込む。片方だけだと尺玉が24px傾き、導火線が120f減る
//             240f後に発射し(2人で「わっしょい」と叫ぶと、すぐ)、信号 ch を出す。launch:[x1,y1,x2,y2](区画の列と行)へ2人を運ぶ。筒の上と裏(文字の列から w+6 まで)にいる人はやられる
//   ni_rail   祭りレール。文字の位置から右へ w タイル。尺玉が勝手に進む。 spd[1.2] spd2[1.6](最初の岩が開いた後) 閉じたままのだるま岩に当たると爆発
//             端まで来ると止まって、信号 ch を出す
//   ni_hinoko 火の粉。文字の位置から周期 every[150] phase[0](0〜1) で落ちる。予告60f。尺玉に当たると導火線が90f減る。 h[12]=落ちる距離
//   ni_ten    雲の舞台。文字の位置(床の行)から右へ w[18] 下へ h[3] タイルを雲の絵でおおう。2人とも初めて降り立つと花火が上がる
//   ni_tsugi  途中の提灯(神輿だけ)。2人とも同じ床で近くに来るとともり、やり直しがここからになる。 dir[1]=進む向き(並びの、後ろの人がこの列に立つ)。
//             下から迫る rise は、ともした時に2人の足元から8タイル下より上なら、そこまで下がる(やり直してすぐ焼かれないように)
//   ni_lift   2人そろって乗っている間だけ動く台(昇降台・渡し台)。文字の位置が左端で、床の行に置くと上の面が床とそろう。 w[3] to:[dx,dy][0,-6](動く先。タイル) spd[1.2]
//             昇降台(to の縦がマイナス)は、だれも乗らず2人とも下にいると、元の高さへ迎えに戻る
//             gp[0]: 同じ番号の台は1組。2人がその組のどれかに乗れば、組の全部が動く
//             amp[0](px) every[330] side[1]: 動きながら上下にゆれる。side:-1 の台は逆向き  flip: このフレームで60f止まり、上下が入れ替わる(省くと無し)
//             voice:1: 乗っただけでは動かない。2人とも乗って「わっしょい」が決まると、一気に上がる。乗っている間、うちわは4倍の速さで戻る
//             例(あべこべ) a: { t: 'ni_lift', to: [9, 0], spd: 0.8, amp: 24 }, b: { t: 'ni_lift', to: [9, 0], spd: 0.8, amp: 24, side: -1 }
//   ni_ami    焼き網。gu:[dx,dy][0,-1] にある具を、尺玉の導火線が残り90f以下のとき半径48pxに30f近づけると焼けて落ちてくる
//   ni_tsuri  同じ区画の、上下する mover(固い箱)に、吊り鎖と縞を重ねて描く(絵だけ)
import { TAU, approach, dsin, len as dist } from '../../core/dmath.ts';
import { BTN } from '../../core/types.ts';
import { T } from '../consts.ts';
import { moveSolid, overlap } from '../phys.ts';
import { registerEnt } from '../reg.ts';
import type { Ctx } from '../reg.ts';
import type { Ent } from '../state.ts';
import { saveCp } from '../flow.ts';
import { flyTo, niOf, shoiNow } from '../rules/ni.ts';
import { MIKO, takeUp } from '../rules/ni-miko.ts';

const mikoOf = (k: Ctx) => {
  const m = niOf(k.s)?.m;
  return m?.on ? m : null;
};
const findGu = (k: Ctx, x: number, y: number): Ent | undefined => k.s.e.find((q) => q.t === 'gu' && !q.gone && Math.abs(q.x - x) < 24 && Math.abs(q.y - y) < 24);
/** くわえていた具を落とす */
function release(k: Ctx, g: Ent, slow: number): void {
  g.lock = 0;
  k.spawn('ni_ochi', { gu: g.id, x: g.x, y: g.y, w: 1, h: 1, vy: -2.5, slow, tm: 0 });
}

registerEnt('ni_oki', {
  make: (d) => ({ y: d.y + T / 2, w: T * (d.w ?? 6), h: T / 2, solid: 0, has: d.has ? 1 : 0, has0: d.has ? 1 : 0, dn: 0, n: 0 }),
  step(e, k) {
    const { s } = k;
    const n = niOf(s);
    if (!n?.m) return;
    const cx = e.x + e.w / 2;
    const [a, b] = s.h;
    if (e.has) {
      // 両脇(真ん中から1〜4タイル)に2人とも来たら担ぐ
      const xa = a.x + 13 - cx;
      const xb = b.x + 13 - cx;
      const side = (x: number): number => (Math.abs(x) > 26 && Math.abs(x) < 118 ? Math.sign(x) : 0);
      e.n = (side(xa) ? 1 : 0) + (side(xb) ? 1 : 0);
      if (!n.m.on && a.on && b.on && side(xa) * side(xb) < 0) {
        e.has = 0;
        takeUp(k, n.m, false);
        k.fx('ni_katsugu', cx, e.y);
        k.stop(4);
      }
    } else if (n.m.on && !e.dn && !k.def(e).has && a.on && b.on && Math.abs(n.m.x - cx) < 40) {
      e.dn = 1;
      n.m.on = 0;
      n.m.up = [0, 0];
      k.fx('ni_orosu', cx, e.y);
      // 下ろした勢いで、追ってきた大太鼓が跳ね返る
      for (const q of s.e)
        if (q.t === 'ni_oi' && q.sec === e.sec && q.ph === 1) {
          q.ph = 2;
          q.tm = 0;
          k.fx('ni_don', q.x, q.y, 2);
        }
      k.stop(6);
    }
  },
  // 担ぐ・下ろすが済んだら信号 ch(手ぶらで先へ行かせない扉に使う)
  on: (e) => (e.has0 ? !e.has : !!e.dn),
});

registerEnt('ni_karasu', {
  make: (d) => ({ w: 26, h: 22, x: d.x + 3, y: d.y + 10, solid: 0, ph: 0, tm: 0, sx: d.x, sy: d.y, gid: -1, gold: d.gold ? 1 : 0, gx: d.x + (d.gu?.[0] ?? 0) * T, gy: d.y + (d.gu?.[1] ?? 1) * T }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const dir = d.dir ?? 1;
    const m = mikoOf(k);
    e.tm++;
    const g = e.gold ? (e.gid >= 0 ? s.e.find((q) => q.id === e.gid) : findGu(k, e.gx, e.gy)) : undefined;
    if (g && e.ph < 3) {
      e.gid = g.id;
      g.lock = 1;
      g.x = e.x + 1;
      g.y = e.y + 18;
    }
    if (!m) return;
    if (e.ph === 0) {
      if ((m.x - e.sx - 16) * dir > 0 && s.sec === e.sec) {
        e.ph = 1;
        e.tm = 0;
        k.fx('ni_kaa', e.x + 13, e.y, e.gold);
      }
    } else if (e.ph === 1) {
      if (shoiNow(s)) e.sh = 1; // 飛んでくる途中のかけ声も、むだにしない
      const u = Math.min(1, e.tm / 30);
      e.x += (m.x - 13 - e.x) * u;
      e.y += (m.y - MIKO.H - 20 - e.y) * u;
      if (u >= 1) {
        e.ph = 2;
        k.fx('ni_tomaru', e.x + 13, e.y + 20);
      }
    } else if (e.ph === 2) {
      e.x = m.x - 13;
      e.y = m.y - MIKO.H - 20;
      m.s -= (d.push ?? 0.2) * dir;
      const [a, b] = s.h;
      const shout = shoiNow(s) || !!e.sh;
      if (shout || (!a.on && !b.on && a.air >= 3 && b.air >= 3)) {
        e.ph = 3;
        e.tm = 0;
        k.fx('ni_nigeru', e.x + 13, e.y, e.gold);
        if (g) {
          if (shout) {
            release(k, g, 1.2);
            e.gid = -1;
          } else {
            g.gone = 1;
            k.fx('ni_mottetta', e.x + 13, e.y);
          }
        }
      } else if (a.air === 4 || b.air === 4) k.fx('ni_warau', e.x + 13, e.y);
    } else {
      e.x += dir * -2 + e.tm * 0.1;
      e.y -= 4 + e.tm * 0.1;
      if (e.tm > 60) e.gone = 1;
    }
  },
});

registerEnt('ni_kaze', {
  make: (d) => ({ w: T * (d.w ?? 30), h: T * (d.h ?? 14), solid: 0, on: 0, gnd: [0, 0], v: [0, 0] }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const m = mikoOf(k);
    const [px, pw] = d.pad ?? [0, 6];
    const inPad = (i: 0 | 1): boolean => {
      const h = s.h[i];
      const x = (h.x + h.w / 2 - e.x) / T;
      return x > px && x < px + pw && overlap(h, e);
    };
    if (!e.on) {
      if (s.sec === e.sec && inPad(0) && inPad(1) && s.h[0].on && s.h[1].on) {
        e.on = 1;
        k.fx('ni_kaze_kuru', e.x + (px + pw / 2) * T, e.y + e.h);
      }
      return;
    }
    e.on++;
    if (e.on === 45) k.fx('ni_kaze_fuku', e.x + (px + pw / 2) * T, e.y + e.h);
    if (e.on < 45) return;
    const endX = e.x + (d.end ?? 1e6) * T;
    if (s.h.every((h) => h.on && h.x > endX)) {
      e.on = 0;
      e.gone = 1;
      k.fx('ni_kaze_yamu', s.h[0].x, s.h[0].y);
      return;
    }
    const raw = niOf(s)!.raw;
    let any = false;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      if (h.gone || !overlap(h, e)) {
        e.v[i] = h.vy;
        continue;
      }
      any = true;
      if (h.on && h.x > endX) e.gnd[i] = 45;
      if (e.gnd[i] > 0) {
        // 着いた人は、45f のあいだ浮かない
        e.gnd[i]--;
        e.v[i] = 0;
        continue;
      }
      if (h.on && raw[i].y === 1) {
        e.v[i] = 0;
        continue;
      }
      e.v[i] = approach(h.on ? 0 : e.v[i], raw[i].y === 1 ? 1.2 : raw[i].y === -1 || raw[i].a ? -1.2 : -0.45, 0.12);
      h.on = 0;
      h.coy = 0;
      h.buf = 0;
      h.air = Math.max(h.air, 1);
      niOf(s)!.wv[i] = e.v[i]; // 動かす直前(ni の force)で縦の速さをこの値にする
    }
    if (any && m) m.k = 0.5;
    if (s.f % 40 === 0) k.fx('ni_kaze_oto', s.h[0].x, s.h[0].y);
  },
});

registerEnt('ni_taiko', {
  make: (d) => ({ w: T * (d.w ?? 10), h: 20, solid: 2, tm: 0, pr: [0, 0], n: 0, hop: 0, dy: 0 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const on = s.h.map((h) => h.on === 2 && h.onId === e.id);
    if (e.hop > 0) e.hop--;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const above = !h.on && h.vy > 0 && h.x + h.w > e.x && h.x < e.x + e.w && h.y < e.y;
      if (k.pads[i].pressed & BTN.A && h.lock === 0 && (on[i] || above)) {
        if (!e.pr[i]) k.fx('ni_tsuyoku', h.x + h.w / 2, h.y, i);
        e.pr[i] = 20;
      } else if (!on[i] && e.pr[i] > 0) e.pr[i]--;
      if (on[i]) {
        h.buf = 0;
        h.coy = 0;
      }
    }
    const n = (on[0] ? 1 : 0) + (on[1] ? 1 : 0);
    if (n > e.n) k.fx('ni_ton', e.x + e.w / 2, e.y, n);
    e.n = n;
    // となり合う太鼓に1人ずつ乗っていても、2人そろったと数える
    const drums = s.e.filter((q) => q.t === 'ni_taiko' && q.sec === e.sec);
    if (!n || !s.h.every((h) => h.on === 2 && drums.some((q) => q.id === h.onId))) {
      e.tm = 0;
      return;
    }
    if (++e.tm < 16) return;
    let best = 0;
    for (const i of [0, 1] as const) {
      const h = s.h[i];
      const q = drums.find((r) => r.id === h.onId)!;
      const hard = q.pr[i] > 0;
      h.vy = -(hard ? d.hi ?? 14.5 : d.weak ?? 11);
      h.on = 0;
      h.onId = -1;
      h.coy = 0;
      h.jumped = 0;
      h.air = 1;
      if (hard) best++;
      q.hop = 24;
      k.fx('ni_haneru', h.x + h.w / 2, q.y, i, hard ? 1 : 0);
    }
    for (const q of drums) {
      q.tm = q.n = 0;
      q.pr = [0, 0];
    }
    k.fx('ni_don', e.x + e.w / 2, e.y, best);
  },
});

registerEnt('ni_tsutsu', {
  make: (d) => {
    const h = T * (d.h ?? 6);
    return { x: d.x, y: d.y + T - h, w: T * (d.w ?? 6), h, solid: 1, ph: 0, tm: 0, pr: [0, 0], fx: 0, fy: 0 };
  },
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const m = mikoOf(k);
    const cx = e.x + e.w / 2;
    if (e.ph === 0) {
      if (!m) return;
      const close = Math.abs(m.x - cx) < T * 13;
      for (const i of [0, 1] as const) {
        const h = s.h[i];
        if (h.on) e.pr[i] = 0;
        else if (close && !e.pr[i] && k.pads[i].pressed & BTN.B && h.air >= 3) {
          e.pr[i] = 45;
          k.fx('ni_nage', h.x + 13, h.y, i, 1);
        }
      }
      if (e.pr[0] && e.pr[1]) {
        e.ph = 1;
        e.tm = 0;
        e.fx = m.x;
        e.fy = m.y - 18;
        m.on = 0;
        k.fx('ni_suikomu', m.x, m.y - 18, cx, e.y);
        k.stop(6);
        return;
      }
      for (const i of [0, 1] as const)
        if (e.pr[i] > 0 && --e.pr[i] === 0) {
          m.s += (i === m.l ? 1 : -1) * 24;
          m.fuse -= 120;
          k.fx('ni_katahou', m.x, m.y - 18, i);
        }
      return;
    }
    e.tm++;
    // 夜空に、おむすびの花火が3つ
    if (e.ph === 3) for (const [f, n] of [[36, 0], [84, 1], [108, 2]]) if (e.tm === f) k.fx('ni_omusubi', s.h[0].x, s.h[0].y, n);
    if (e.ph === 1 && e.tm >= 40) {
      e.ph = 2;
      e.tm = 0;
      k.fx('ni_suppori', cx, e.y);
      const c = niOf(s)!.call; // 待たずに叫べるように
      c.cd = c.rest = 0;
    } else if (e.ph === 2) {
      if (e.tm < 195 && shoiNow(s)) e.tm = 195;
      if (e.tm % 60 === 0 || (e.tm > 180 && e.tm % 15 === 0)) k.fx('ni_chichi', cx, e.y, 240 - e.tm);
      if (e.tm >= 240) {
        e.ph = 3;
        e.tm = 0;
        e.hud = 1;
        k.fx('ni_hassha', cx, e.y);
        k.stop(8);
        for (const i of [0, 1] as const) {
          const x = s.h[i].x + 13;
          if (x > e.x && x < e.x + e.w + T * 6) {
            k.kill(i, 'boom', i);
            return;
          }
        }
        const o = k.lv.secs[e.sec];
        const l = d.launch as number[] | undefined;
        // 爆風に乗って、花火のとなりをふわりと越える
        if (l) flyTo(k, o.x + l[0] * T, o.y + l[1] * T, o.x + l[2] * T, o.y + l[3] * T, d.fly ?? 220, (d.top ?? 16) * T);
        const fl = niOf(s)!.fly;
        if (fl) fl.q = 1;
      }
    }
  },
  on: (e) => e.ph === 3,
});

registerEnt('ni_rail', {
  make: (d) => ({ w: T * (d.w ?? 40), h: T, solid: 0, u: 0, go: 0, end: 0 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    e.off2 = s.sec > e.sec ? 1 : 0;
    if (s.sec !== e.sec || e.end) return;
    if (!e.go) {
      e.go = 1;
      k.fx('ni_rail_go', e.x, e.y);
    }
    const rocks = s.e.filter((q) => q.t === 'ni_daruma' && q.sec === e.sec);
    e.u = Math.min(e.w, e.u + (rocks.some((q) => q.ph === 3) ? d.spd2 ?? 1.6 : d.spd ?? 1.2));
    const x = e.x + e.u;
    for (const q of rocks)
      if (q.ph < 3 && x + 14 > q.x && x < q.x + q.w) {
        k.fx('ni_dokan', x, e.y + 16, 2);
        k.kill(0, 'boom', 2);
        return;
      }
    if (e.u >= e.w) {
      e.end = 1;
      k.fx('ni_orosu', x, e.y);
    }
  },
  on: (e) => !!e.end,
});

registerEnt('ni_hinoko', {
  make: (d) => ({ w: T, h: T * (d.h ?? 12), solid: 0, tm: ((d.phase ?? 0) * (d.every ?? 150)) | 0, y0: d.y, py: -1, hit: 0 }),
  step(e, k) {
    const d = k.def(e);
    const every = d.every ?? 150;
    if (k.s.sec !== e.sec) {
      e.py = -1;
      return;
    }
    e.tm = (e.tm + 1) % every;
    // 0〜60 予告、60〜 落ちる
    if (e.tm === 1) e.hit = 0;
    if (e.tm === 60) k.fx('ni_hinoko', e.x + 16, e.y0);
    const y = e.tm >= 60 && !e.hit ? e.y0 + (e.tm - 60) * 6 : -1;
    e.py = y >= 0 && y < e.y0 + e.h ? y : -1;
    const m = mikoOf(k);
    if (e.py >= 0 && m && Math.abs(m.x - e.x - 16) < 26 && Math.abs(m.y - 18 - e.py) < 24) {
      e.hit = 1;
      e.py = -1;
      if (m.tama) m.fuse = Math.max(1, m.fuse - 90);
      k.fx('ni_acchi', m.x, m.y - 30);
    }
  },
});
registerEnt('ni_ami', {
  make: (d) => ({ w: T, h: T, solid: 0, tm: 0, dn: 0, gx: d.x + (d.gu?.[0] ?? 0) * T, gy: d.y + (d.gu?.[1] ?? -1) * T }),
  step(e, k) {
    if (e.dn) return;
    const g = findGu(k, e.gx, e.gy);
    if (!g) return;
    g.lock = 1;
    const m = mikoOf(k);
    const dx = m ? m.x - e.x - 16 : 999;
    const dy = m ? m.y - 30 - e.y - 16 : 999;
    if (m?.tama && m.fuse <= 90 && dx * dx + dy * dy < 60 * 60) {
      if (++e.tm % 6 === 0) k.fx('ni_juu', e.x + 16, e.y);
      if (e.tm >= 30) {
        e.dn = 1;
        release(k, g, 3);
        k.fx('ni_paka', e.x + 16, e.y);
      }
    }
  },
});

registerEnt('ni_tsuri', { make: () => ({ w: T, h: T, solid: 0 }) });
registerEnt('ni_ten', {
  make: (d) => ({ w: T * (d.w ?? 18), h: T * (d.h ?? 3), solid: 0, tm: 0 }),
  step(e, k) {
    const { s } = k;
    if (!e.tm && s.sec === e.sec && s.h.every((h) => h.on && h.x + h.w > e.x && h.x < e.x + e.w && Math.abs(h.y + h.h - e.y) < 6)) {
      e.tm = 1;
      k.stop(6);
      k.fx('ni_orosu', (s.h[0].x + s.h[1].x) / 2 + 13, e.y - 60);
    }
    if (e.tm > 0 && e.tm < 100 && e.tm++ % 12 === 1) k.fx('ni_hana', s.h[0].x - 190 + ((e.tm * 53) % 420), e.y - 190 - ((e.tm * 37) % 110), e.tm);
  },
});
registerEnt('ni_tsugi', {
  make: (d) => ({ w: T, h: T, solid: 0, lit: 0 }),
  step(e, k) {
    const { s } = k;
    const n = niOf(s);
    const m = mikoOf(k);
    if (e.lit || !n || !m || s.sec !== e.sec || s.dead) return;
    const foot = e.y + T;
    if (!s.h.every((h) => h.on && Math.abs(h.y + h.h - foot) < 6 && Math.abs(h.x + h.w / 2 - e.x - 16) < T * 7)) return;
    e.lit = 1;
    n.mid = { sec: s.sec, x: e.x + 16, y: foot, dir: k.def(e).dir ?? 1 };
    for (const q of s.e) if (q.t === 'rise' && q.sec === e.sec) q.y = Math.max(q.y, foot + T * 8);
    k.fx('lantern2', e.x + 16, e.y - 10);
    saveCp(s);
  },
});
registerEnt('ni_lift', {
  make: (d) => ({ w: T * (d.w ?? 3), h: 14, solid: 2, bx: d.x, by: d.y, u: 0, tm: 0, wt: 0, sd: d.side ?? 1, o: 0, go: 0, fired: 0, dx: 0, dy: 0 }),
  step(e, k) {
    const { s } = k;
    const d = k.def(e);
    const mates = s.e.filter((q) => q.t === 'ni_lift' && q.sec === e.sec && (k.def(q).gp ?? 0) === (d.gp ?? 0));
    let go = s.h.every((h) => h.on === 2 && mates.some((q) => q.id === h.onId));
    if (d.voice) {
      const n = niOf(s);
      if (go && n && !e.fired) {
        // 台の上では、うちわが早く戻る(待たされないように)
        if (n.call.cd > 4) n.call.cd -= 3;
        if (n.call.rest > 3) n.call.rest -= 2;
        if (shoiNow(s)) {
          e.fired = 1;
          k.fx('ni_don', e.x + e.w / 2, e.y, 2);
        }
      } else if (!go && e.u === 0) e.fired = 0;
      go = go && !!e.fired;
    }
    const [tx, ty] = (d.to ?? [0, -6]) as [number, number];
    const len = dist(tx, ty) * T || 1;
    const amp = d.amp ?? 0;
    const end = e.u >= len;
    if (go && !end) {
      if (!e.go) {
        e.go = 1;
        k.fx('ni_lift', e.x + e.w / 2, e.y);
      }
      if (e.wt > 0) {
        if (--e.wt === 0) e.sd = -e.sd;
      } else {
        e.u = Math.min(len, e.u + (d.spd ?? 1.2));
        e.tm++;
        if (d.flip && e.tm === d.flip) e.wt = 60;
      }
    } else {
      e.go = 0;
      // 昇降台: だれも乗っておらず、2人とも下にいるなら、迎えに降りてくる
      if (ty < 0 && e.u > 0 && s.h.every((h) => h.onId !== e.id && h.y > e.y + T)) e.u = Math.max(0, e.u - 3);
    }
    // 着いたら、ゆれは収まって平らになる
    if (end) e.o = approach(e.o, 0, 0.6);
    else if (amp) e.o = approach(e.o, e.sd * amp * dsin((e.tm / (d.every ?? 330)) * TAU), 2);
    const nx = e.bx + (tx * T * e.u) / len;
    const ny = e.by + (ty * T * e.u) / len + e.o;
    e.dx = nx - e.x;
    e.dy = ny - e.y;
    if (e.dx || e.dy) moveSolid(s, k.lv, e, e.dx, e.dy);
  },
});
