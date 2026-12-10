import { describe, expect, it } from 'vitest';
import { langSwitchUrl } from './langUrl';

describe('langSwitchUrl', () => {
  it('entfernt Vorbelegungs-Parameter, damit der bearbeitete Entwurf erhalten bleibt', () => {
    expect(langSwitchUrl('de', '#text=salam')).toBe('/de/');
    expect(langSwitchUrl('fa', '#lang=en&text=salam%20chetori')).toBe('/fa/');
  });

  it('behält normale Sprungmarken und fremde Parameter', () => {
    expect(langSwitchUrl('en', '#faq')).toBe('/en/#faq');
    expect(langSwitchUrl('en', '#text=salam&foo=1')).toBe('/en/#foo=1');
  });

  it('ohne Hash nur die Sprachseite', () => {
    expect(langSwitchUrl('it', '')).toBe('/it/');
    expect(langSwitchUrl('it', '#')).toBe('/it/');
  });
});
