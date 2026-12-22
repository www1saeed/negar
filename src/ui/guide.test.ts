import { expect, it } from 'vitest';
import { DICT } from './i18n';

it('explains correction focus and the localized offline indicator in every guide', () => {
  for (const { guide, pwa, about } of Object.values(DICT)) {
    const tips = guide.flatMap(section => section.items);
    expect(tips.some(text => text.includes('Esc') && text.includes('Enter') && text.includes('Alt+M'))).toBe(true);
    expect(tips.some(text => text.includes('https://negar.1irani.com') && text.includes(pwa.ready))).toBe(true);
    expect(about.points.some(point => point.text.includes(pwa.ready))).toBe(true);
  }
});
