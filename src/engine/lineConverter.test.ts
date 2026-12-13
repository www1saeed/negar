import { describe, expect, it } from 'vitest';
import { convertText, type ConvertOptions } from './engine';
import { createLineConverter } from './lineConverter';
import { realignOverrides, type Overrides } from './sync';

describe('editor line conversion', () => {
  it('keeps full conversion semantics across edits, including mixed newline endings', () => {
    const options: ConvertOptions = {
      astMode: 'space',
      persianDigits: false,
      lookup: (key, prev, next) => key === 'bade' && prev === 'emruz' && next === 'nahar' ? 'باده' : undefined,
      stems: new Map([['tarah', 'طراح']]),
    };
    const convert = createLineConverter(options);
    for (const input of [
      'emruz bade nahar\r\ngole sorkhe man\n\n\tdare dars mikhune 123',
      'emruz bade\r\nnahar\r\ngole sorkhe man\n\n\tdare dars mikhune 123',
      '  emruz bade nahar gole sorkhe man\n\n\tdare dars mikhune 123\n',
      'paye من dard mikonad\r\ntarahi\n\rdaste rast',
      'paye من dard mikonad\r\n`Hello\nWorld`\ndaste rast',
      'paye من dard mikonad\r\n`Hello\nWorld\ndaste rast',
      'paye من dard mikonad\r\ntarahi\n\rdaste rast',
      '',
    ]) {
      expect(convert(input)).toEqual(convertText(input, options));
    }
  });

  it('reuses unchanged lines and preserves a manual override after a preceding edit', () => {
    const convert = createLineConverter({});
    const before = convert('salam\ndaste rast');
    const after = convert('salam emruz\ndaste rast');
    const indexBefore = before.findIndex((s) => s.kind === 'word' && s.src === 'daste');
    const indexAfter = after.findIndex((s) => s.kind === 'word' && s.src === 'daste');
    expect(after[indexAfter]).toBe(before[indexBefore]);
    const overrides: Overrides = [];
    overrides[indexBefore] = 'دستهٔ';
    expect(realignOverrides(before, overrides, after)[indexAfter]).toBe('دستهٔ');
    expect(after.filter((s) => s.kind === 'end')).toHaveLength(1);
  });

  it('recomputes matching lines after learning or settings change', () => {
    const input = 'emruz bade nahar\n123';
    const original = createLineConverter({});
    original(input);
    const options: ConvertOptions = { lookup: (key) => key === 'bade' ? 'باده' : undefined, persianDigits: false };
    const changed = createLineConverter(options);
    expect(changed(input)).toEqual(convertText(input, options));
    expect(changed(input)).not.toEqual(original(input));
  });

  it('reuses unchanged lines around an inline backtick literal', () => {
    const convert = createLineConverter({});
    const before = convert('salam\r\nroy e `WhatsApp`\ndaste rast');
    const input = 'salam emruz\r\nroy e `WhatsApp`\ndaste rast';
    const after = convert(input);
    expect(after).toEqual(convertText(input));
    expect(after.find((s) => s.src === '`WhatsApp`')).toBe(before.find((s) => s.src === '`WhatsApp`'));
    expect(after.find((s) => s.src === 'daste')).toBe(before.find((s) => s.src === 'daste'));
  });
});
