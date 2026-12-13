import { convertText, type ConvertOptions, type Segment } from './engine';

function hasMultilineLiteral(input: string): boolean {
  const firstBacktick = input.indexOf('`');
  if (firstBacktick === -1) return false;

  // The tokenizer alternates opening and closing backticks. A trailing
  // unclosed literal also consumes any line breaks that follow it.
  const delimiters = /[`\n]/g;
  delimiters.lastIndex = firstBacktick;
  let insideLiteral = false;
  for (const [delimiter] of input.matchAll(delimiters)) {
    if (delimiter === '`') insideLiteral = !insideLiteral;
    else if (insideLiteral) return true;
  }
  return false;
}

/**
 * Reuse the unchanged lines of the last editor input. Context rules stop at
 * newlines, so an inserted/deleted line break only affects the lines it joins
 * or splits. The supplied options (including learned corrections) must stay
 * stable for the lifetime of this converter. Treat returned segments as read-only.
 */
export function createLineConverter(options: ConvertOptions): (input: string) => Segment[] {
  let previous = new Map<string, Segment[]>();
  return (input) => {
    if (!input.includes('\n') || hasMultilineLiteral(input)) {
      previous.clear();
      return convertText(input, options);
    }

    const result: Segment[] = [];
    const current = new Map<string, Segment[]>();
    let start = 0;
    for (const newline of input.matchAll(/\r?\n/g)) {
      const line = input.slice(start, newline.index);
      const segments = current.get(line) ?? previous.get(line) ?? convertText(line, options);
      current.set(line, segments);
      for (let i = 0; i < segments.length - 1; i++) result.push(segments[i]);
      result.push({ kind: 'space', src: newline[0], auto: newline[0], base: newline[0], candidates: [] });
      start = newline.index + newline[0].length;
    }
    const line = input.slice(start);
    const segments = current.get(line) ?? previous.get(line) ?? convertText(line, options);
    current.set(line, segments);
    for (const segment of segments) result.push(segment);
    previous = current;
    return result;
  };
}
