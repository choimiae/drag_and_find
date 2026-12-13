// Sticker slots keep their original IDs so existing discovery records still resolve.
const sportsArtwork: Readonly<Partial<Record<number, number>>> = {
  12: 21,
  10: 22,
  19: 23,
  20: 24,
};

export function mojiImageUrl(art: number): string {
  return `/moji/reference-sticker-${sportsArtwork[art] ?? art}.png`;
}
