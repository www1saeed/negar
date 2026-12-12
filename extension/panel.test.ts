// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readField } from './fields';
import { openFieldPanel, panelButton } from './panel';

vi.mock('./api', () => ({
  extensionApi: { storage: { onChanged: { addListener: vi.fn(), removeListener: vi.fn() } } },
}));

let session: AbortController;

beforeEach(() => {
  session = new AbortController();
});

afterEach(() => {
  session.abort();
  document.body.replaceChildren();
});

function openTestPanel() {
  const field = document.body.appendChild(document.createElement('textarea'));
  field.focus();
  const snapshot = readField(document)!;
  const panel = openFieldPanel(snapshot, session, 'Negar test panel', () => snapshot);
  const button = panel.region.appendChild(panelButton('Suggestion'));
  return { field, button };
}

function escapeKey() {
  return new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, composed: true });
}

describe('Escape in an open field panel', () => {
  it('lets the site handle Escape while its text field has focus', () => {
    const { field } = openTestPanel();
    const onPageKey = vi.fn();
    field.addEventListener('keydown', onPageKey);
    const event = escapeKey();

    field.dispatchEvent(event);

    expect(onPageKey).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(false);
    expect(session.signal.aborted).toBe(true);
  });

  it('handles Escape inside the panel and returns focus to the field', () => {
    const { field, button } = openTestPanel();
    button.focus();
    const event = escapeKey();

    button.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(session.signal.aborted).toBe(true);
    expect(document.activeElement).toBe(field);
  });
});
