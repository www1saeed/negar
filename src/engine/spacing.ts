const letters = (s: string) => s.replace(/[\s\u200C]+/g, '');

/** Same letters, possibly with other spaces or ZWNJs (کتابخانه, کتاب خانه). */
export const sameLetters = (a: string, b: string): boolean => letters(a) === letters(b);
