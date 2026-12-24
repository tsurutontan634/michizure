// 音: 音を出せない Node でも落ちないこと、名前と定義がそろっていること、譜面が音楽の決まりを外れていないこと。
// 実際に鳴らして大きさや継ぎ目を測る検査は node tools/audio-check.mjs(Chromium を使う)。
import test from 'node:test';
import assert from 'node:assert/strict';
import { SFX, TRACKS } from '../src/audio/names.ts';
import type { TrackId } from '../src/audio/names.ts';
import { audio, audioInside, registerSfx } from '../src/audio/index.ts';
import { drumWave, stringWave, voiceWave } from '../src/audio/dsp.ts';
import { DRUMS, STRINGS } from '../src/audio/kit.ts';
import { SFX_DB, TRACK_DB } from '../src/audio/levels.ts';
import { compile } from '../src/audio/score.ts';
import { SFX_DEFS } from '../src/audio/sfx.ts';
import { TRACK_DEFS } from '../src/audio/tracks/index.ts';
import { lint } from '../tools/audio-lint.ts';

const sfxNames = Object.keys(SFX);
const trackIds = Object.keys(TRACKS) as TrackId[];
const scores = new Map(trackIds.map((id) => [id, compile(TRACK_DEFS[id])]));

test('音: AudioContext の無い環境で全部の入口を呼んでも落ちない', () => {
  audio.unlock();
  for (const n of sfxNames) audio.sfx(n, { vol: 0.5, pan: -1, rate: 1.2 });
  for (const id of trackIds) audio.music(id, { fade: 0.1 });
  registerSfx('test_only', (k) => k.taiko({ kind: 'pon' }));
  audio.sfx('test_only');
  for (const v of [0, 1, -3, 9, NaN]) audio.tension(v);
  audio.duck(true);
  audio.duck(false);
  audio.syncBeat(4);
  assert.equal(audio.beat(), null);
  assert.equal(audio.ready, false);
  assert.equal(audioInside.ctx(), null);
  audio.music(null);
  assert.equal(audio.playing, null);
});

test('音: 音量は0〜1におさまり、読み戻せる', () => {
  for (const kind of ['master', 'music', 'sfx'] as const) {
    audio.setVolume(kind, 0.35);
    assert.equal(audio.getVolume(kind), 0.35);
    audio.setVolume(kind, 7);
    assert.equal(audio.getVolume(kind), 1);
    audio.setVolume(kind, NaN);
    assert.equal(audio.getVolume(kind), 0);
  }
});

test('音: 知らない名前は、警告を1回だけ出して無視する', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  audio.sfx('no_such_sound');
  audio.sfx('no_such_sound');
  audio.music('no_such_track');
  audio.music('no_such_track');
  assert.equal(warn.mock.callCount(), 2);
  assert.equal(audio.playing, null);
});

test('音: names.ts の名前すべてに、音の定義と大きさの補正がある', () => {
  assert.deepEqual(Object.keys(SFX_DEFS).sort(), [...sfxNames].sort());
  assert.deepEqual(Object.keys(TRACK_DEFS).sort(), [...trackIds].sort());
  assert.deepEqual(Object.keys(SFX_DB).sort(), [...sfxNames].sort(), 'tools/audio-check.mjs --tune で作り直す');
  assert.deepEqual(Object.keys(TRACK_DB).sort(), [...trackIds].sort(), 'tools/audio-check.mjs --tune で作り直す');
  for (const id of trackIds) assert.equal(TRACK_DEFS[id].id, id);
});

test('曲: どれも16小節以上で、くり返しに戻れて、音が時刻の順に並んでいる', () => {
  for (const [id, s] of scores) {
    const l = lint(s);
    assert.ok(l.bars >= 16, `${id}: ${l.bars}小節`);
    assert.ok(l.loopSeconds > 45, `${id}: くり返しが${l.loopSeconds.toFixed(0)}秒しかない`);
    assert.ok(s.loopB >= 0 && s.loopB < s.beats, `${id}: 戻る場所`);
    // くり返しの境目が小節の頭でないと、2周目から拍がずれる
    assert.ok(Math.abs((s.beats - s.loopB) % s.def.beats) < 1e-6, `${id}: 周期が小節の途中で切れる`);
    for (let i = 0; i < s.evs.length; i++) {
      const e = s.evs[i];
      assert.ok(Number.isFinite(e.b + e.d + e.m + e.v) && e.d > 0 && e.b >= 0 && e.b < s.beats, `${id}: ${i}番目の音がおかしい`);
      if (i) assert.ok(e.b >= s.evs[i - 1].b);
    }
  }
});

test('曲: 主旋律は和音に合い、歌える音域で、同じ節がくり返し出てくる', () => {
  for (const [id, s] of scores) {
    const l = lint(s);
    assert.ok(l.fit > 0.8, `${id}: 強い拍で和音に合う割合 ${l.fit.toFixed(2)}`);
    assert.ok(l.leaps <= 3, `${id}: 1オクターブを超える跳躍 ${l.leaps}回`);
    assert.ok(l.clash < 0.3, `${id}: 半音のぶつかり ${l.clash.toFixed(2)}`);
    assert.ok(l.repeat > 0.5, `${id}: リズムのくり返し ${l.repeat.toFixed(2)}`);
    // 4章は低音のチューバが主役なので、その分だけ低くてよい
    assert.ok(l.lo >= (id === 'ch4' ? 33 : 45) && l.hi <= 96, `${id}: 主旋律の音域 ${l.lo}〜${l.hi}`);
  }
});

test('曲: 拍子に合わせるミニゲームの曲は、120BPM・はねなし・前奏なし', () => {
  const s = scores.get('mini_groove')!;
  assert.equal(s.def.bpm, 120);
  assert.equal(s.def.beats, 4);
  assert.equal(s.def.swing, undefined);
  assert.equal(s.loopB, 0);
  // 4つの拍を、大太鼓が全部踏んでいる(遊ぶ人はこれを聞いて合わせる)
  const oo = s.parts.indexOf('oo');
  const hit = new Set(s.evs.filter((e) => e.p === oo).map((e) => e.b));
  let miss = 0;
  for (let b = 0; b < s.beats; b++) if (!hit.has(b)) miss++;
  assert.ok(miss / s.beats < 0.1, `大太鼓の無い拍が ${miss}/${s.beats}`);
});

test('曲: 章ごとに、速さ・拍子・主旋律の楽器の組み合わせがちがう', () => {
  const chs = trackIds.filter((id) => /^ch\d$/.test(id));
  const kinds = new Set(
    chs.map((id) => {
      const d = TRACK_DEFS[id];
      return [d.bpm, d.beats, d.swing ? 'はね' : '', d.lead.map((n) => d.parts[n].i).join('+')].join('/');
    }),
  );
  assert.equal(kinds.size, chs.length);
});

test('曲: 共通の主題(ミソラレ)が、題名・境内・終章・最終決戦・エンディングに出てくる', () => {
  // 高さは曲ごとに変わるので、音の間隔(+3 +2 +5、または1オクターブ下の−7)で探す
  const has = (id: TrackId): boolean => {
    const s = scores.get(id)!;
    return s.def.lead.some((n) => {
      const m = s.evs.filter((e) => e.p === s.parts.indexOf(n) && e.m > 0).map((e) => e.m);
      return m.some((v, i) => {
        const [a, b, c] = [m[i + 1] - v, m[i + 2] - m[i + 1], m[i + 3] - m[i + 2]];
        return a === 3 && b === 2 && (c === 5 || c === -7);
      });
    });
  };
  for (const id of ['title', 'keidai', 'shusho', 'final', 'ending'] as const) assert.ok(has(id), id);
});

test('波形: 計算した楽器の音に、無音や数値の暴走がない', () => {
  const ok = (name: string, x: Float32Array): void => {
    let p = 0;
    for (const v of x) {
      assert.ok(Number.isFinite(v), `${name}: 数でない値`);
      p = Math.max(p, Math.abs(v));
    }
    assert.ok(p > 0.01 && p < 50, `${name}: 最大値 ${p}`);
    // 終わりに音が残っていると、プツッと切れる
    assert.ok(Math.abs(x[x.length - 1]) < p * 0.01, `${name}: 終わりが切れている`);
  };
  for (const sr of [44100, 48000]) {
    for (const [k, d] of Object.entries(DRUMS)) ok(k, drumWave(sr, d));
    for (const [k, d] of Object.entries(STRINGS)) for (const f of [98, 440, 1175]) ok(`${k}${f}`, stringWave(sr, f, d.dur, d.spec));
    ok('声', voiceWave(sr, { phones: [{ v: 'a', ms: 120 }, { v: 'o', ms: 160 }], pitch: [[0, 220]], size: 1 }));
  }
});
