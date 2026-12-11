// Small helpers with no dependencies, shared by the app and its tests.

/** "Your code is 4 8 2 - 9 1 3" -> "482913". Only a run of exactly six digits counts. */
export function screenCode(text: string): string | null {
  const m = text.replace(/(\d)[\s.\-–,]+(?=\d)/g, '$1').match(/(?<!\d)\d{6}(?!\d)/);
  return m ? m[0] : null;
}
