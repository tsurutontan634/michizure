// 弁償額の書き方。800円 / 12万円 / 1億2000万円
export function yenText(n: number): string {
  if (n >= 1e8) return `${Math.floor(n / 1e8)}億${n % 1e8 >= 1e4 ? `${Math.floor((n % 1e8) / 1e4)}万` : ''}円`;
  if (n >= 1e4) return `${Math.floor(n / 1e4)}万${n % 1e4 ? n % 1e4 : ''}円`;
  return `${n}円`;
}
