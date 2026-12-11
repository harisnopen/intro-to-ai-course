// Small helpers with no dependencies, shared by the app and its tests.

/** "Your code is 4 8 2 - 9 1 3" -> "482913". Only a run of exactly six digits counts. */
export function screenCode(text: string): string | null {
  const m = text.replace(/(\d)[\s.\-–,]+(?=\d)/g, '$1').match(/(?<!\d)\d{6}(?!\d)/);
  return m ? m[0] : null;
}

/** How well white text reads on a colour (WCAG contrast ratio; 4.5 or more is readable). */
export function contrastWithWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
/** A sponsor colour must be #RRGGBB and dark enough for white button text. */
export const usableColor = (hex: string) => /^#[0-9a-fA-F]{6}$/.test(hex) && contrastWithWhite(hex) >= 4.5;
/** Mixes a colour with white (amount > 0) or black (amount < 0). */
export function shade(hex: string, amount: number): string {
  const to = amount > 0 ? 255 : 0, k = Math.abs(amount);
  return '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
}
