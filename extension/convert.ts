import { convertText, segmentsToText, type ConvertOptions } from '../src/engine';

export interface Conversion {
  text: string;
  caret: number;
}

export interface WordSuggestion {
  key: string;
  prev?: string;
  next?: string;
  source: string;
  base: string;
  value: string;
  alternatives: string[];
  start: number;
  end: number;
  canBeStem: boolean;
  stem: boolean;
}

export interface FieldConversion extends Conversion {
  words: WordSuggestion[];
}

export interface Correction {
  type: 'correct-word';
  key: string;
  prev?: string;
  next?: string;
  base: string;
  value: string;
  action: 'learn' | 'reset';
  stem?: boolean;
}

/** Preserve segment boundaries. Inside a converted segment, map proportionally to its new length. */
export function convertField(text: string, caret: number, options: ConvertOptions = {}): FieldConversion {
  const segments = convertText(text, options);
  const result = segmentsToText(segments);
  const words: WordSuggestion[] = [];
  let inputOffset = 0;
  let outputOffset = 0;
  let newCaret: number | undefined;

  for (const { src, auto, key, prevKey, nextKey, base, candidates, latin } of segments) {
    const end = inputOffset + src.length;
    if (newCaret === undefined && src.length && caret <= end) {
      let offset = Math.round(((caret - inputOffset) / src.length) * auto.length);
      // A ratio can land between the halves of a supplementary Unicode character.
      if (auto.charCodeAt(offset) >= 0xdc00 && auto.charCodeAt(offset) <= 0xdfff) offset++;
      newCaret = outputOffset + offset;
    }
    if (key && auto) {
      const alternatives = [...new Set([auto, base, ...candidates].filter((value) => value && value !== latin))].slice(0, 9);
      if (latin) alternatives.push(latin);
      words.push({
        key, prev: prevKey, next: nextKey, source: src, base, value: auto, alternatives,
        start: outputOffset, end: outputOffset + auto.length,
        canBeStem: !/[\s\-_]/.test(src.trim()),
        stem: options.stems?.has(key) ?? false,
      });
    }
    inputOffset = end;
    outputOffset += auto.length;
  }
  return { text: result, caret: newCaret ?? result.length, words };
}
