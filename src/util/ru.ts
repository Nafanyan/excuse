/** "полутон" with the Russian plural for n. */
export function semitones(n: number): string {
  const a = Math.abs(n) % 100, b = a % 10;
  const word = a > 10 && a < 20 ? 'полутонов' : b === 1 ? 'полутон' : b >= 2 && b <= 4 ? 'полутона' : 'полутонов';
  return `${Math.abs(n)} ${word}`;
}

/** Signed number with a real minus sign. */
export const signed = (n: number) => (n < 0 ? `−${-n}` : String(n));
