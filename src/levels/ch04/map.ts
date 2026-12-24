/** 地図の下に n 行、上に up 行の土を足す(高さの違う区画が並んでも、床の下や天井の上に空が見えないように) */
export function solid(map: string, n: number, up = 0): string {
  const rows = map.replace(/^\n+|\n\s*$/g, '').split('\n');
  const w = Math.max(...rows.map((r) => r.length));
  const soil = '#'.repeat(w);
  return [...Array<string>(up).fill(soil), ...rows, ...Array<string>(n).fill(soil)].join('\n');
}
