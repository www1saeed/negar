import { extensionApi } from './api';
import type { FieldConversion } from './convert';
import { applyConversion, fieldRequest, readField } from './fields';
import { showSuggestions } from './suggestions';
import { startFieldSession } from './session';

const session = startFieldSession();

async function convertFocusedField() {
  const field = readField(document);
  if (!field || !document.hasFocus()) return;
  const request = fieldRequest(field);
  if (!request.text.trim()) return;

  // Cancel if editing begins while the extension initializes or converts.
  const cancelled = new AbortController();
  const stop = () => cancelled.abort();
  session.signal.addEventListener('abort', stop, { once: true });
  for (const type of ['beforeinput', 'compositionstart', 'compositionupdate', 'blur']) {
    field.element.addEventListener(type, stop, { capture: true, signal: cancelled.signal });
  }
  window.addEventListener('blur', stop, { once: true, signal: cancelled.signal });
  try {
    const result = await extensionApi.runtime.sendMessage({ type: 'convert-field', ...request }) as FieldConversion | null;
    if (result && !cancelled.signal.aborted) {
      cancelled.abort();
      const changed = await applyConversion(document, field, result);
      const updated = readField(document);
      const offset = field.start === field.end ? 0 : field.start;
      const expected = field.text.slice(0, offset) + result.text + field.text.slice(offset + request.text.length);
      const unchanged = request.text === result.text && updated?.start === field.start &&
        updated.end === field.end && updated.direction === field.direction;
      if (!session.signal.aborted && (changed || unchanged) && document.hasFocus() && updated?.element === field.element &&
          updated.text === expected && result.words.length) {
        showSuggestions(updated, result.words, offset, result.text.length, session);
      }
    }
  } finally {
    cancelled.abort();
    session.signal.removeEventListener('abort', stop);
  }
}

void convertFocusedField().catch(() => session.abort());
