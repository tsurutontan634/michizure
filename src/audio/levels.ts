// 実測して決めた大きさの補正(dB)。手で書かない。
// 音や曲を直したら `node tools/audio-check.mjs --tune` で作り直す。
export const SFX_DB_ANY = 6;
export const SFX_DB: Record<string, number> = {};
export const TRACK_DB: Record<string, number> = {};
