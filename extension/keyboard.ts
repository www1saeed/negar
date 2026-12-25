import { BASE_LAYER, EXTRA_LEFT, EXTRA_RIGHT, SHIFT_LAYER, ZWNJ } from '../src/ui/keyboard/layout';
import { readField, replaceFieldRange, type Field } from './fields';
import { t, texts } from './i18n';
import { openFieldPanel, panelButton, panelHeader } from './panel';

/** Backspace removes the selection or one code point, including half-spaces. */
export function keyboardEdit(text: string, start: number, end: number, key: string | null) {
  const previous = key === null && start === end ? Array.from(text.slice(0, start)).at(-1) : undefined;
  return { start: start - (previous?.length ?? 0), end, text: key ?? '' };
}

export const keyboardTexts = () => texts('persianKeyboard', 'keyLetters', 'keySymbols', 'keySpace', 'keyHalfSpace', 'keyBackspace');

export function persianKeyboard(edit: (key: string | null) => void, text = keyboardTexts()): HTMLElement {
  const keyboard = document.createElement('div');
  keyboard.className = 'keyboard';
  keyboard.setAttribute('role', 'group');
  keyboard.setAttribute('aria-label', text.persianKeyboard);
  let shifted = false;

  function keyButton(label: string, run: () => void, description?: string) {
    const key = panelButton(label, run);
    key.addEventListener('mousedown', (event) => event.preventDefault());
    if (description) key.setAttribute('aria-label', description);
    return key;
  }

  /** A key that types its character. Persian, whatever language the panel has. */
  function characterKey(ch: string, label = ch) {
    const key = keyButton(label, () => edit(ch), ch);
    key.lang = 'fa';
    return key;
  }

  function render() {
    const layer = shifted ? SHIFT_LAYER : BASE_LAYER;
    const punctuation = shifted ? ['!'] : ['،', '؟'];
    const rows = layer.map((definitions, index) => {
      const row = document.createElement('div');
      row.className = 'keyboard__row';
      for (const { ch, label, hint } of definitions) {
        const key = characterKey(ch, label);
        if (hint) {
          const pronunciation = document.createElement('span');
          pronunciation.className = 'keyboard__hint';
          pronunciation.textContent = hint;
          pronunciation.setAttribute('aria-hidden', 'true');
          key.append(pronunciation);
        }
        row.append(key);
      }
      if (index === layer.length - 1) {
        for (const mark of punctuation) {
          row.append(characterKey(mark));
        }
      }
      return row;
    });

    const controls = document.createElement('div');
    controls.className = 'keyboard__row';
    const shift = keyButton(shifted ? 'ابپ' : '۱۲۳', () => {
      const root = keyboard.getRootNode();
      const hadFocus = root instanceof ShadowRoot && root.activeElement === shift;
      shifted = !shifted;
      render();
      if (hadFocus) keyboard.querySelector<HTMLButtonElement>('.keyboard__shift')?.focus();
    }, shifted ? text.keyLetters : text.keySymbols);
    shift.className = 'keyboard__fn keyboard__shift';
    shift.setAttribute('aria-pressed', String(shifted));
    const space = keyButton(text.keySpace, () => edit(' '));
    space.className = 'keyboard__fn keyboard__space';
    const halfSpace = keyButton('نیم‌فاصله', () => edit(ZWNJ), text.keyHalfSpace);
    halfSpace.className = 'keyboard__fn';
    const backspace = keyButton('⌫', () => edit(null), text.keyBackspace);
    backspace.className = 'keyboard__fn';
    controls.append(shift, ...EXTRA_LEFT.map(({ ch }) => characterKey(ch)),
      space, halfSpace, ...EXTRA_RIGHT.map(({ ch }) => characterKey(ch)), backspace);
    keyboard.replaceChildren(...rows, controls);
  }
  render();
  return keyboard;
}

export function showFieldKeyboard(initial: Field, session: AbortController): void {
  let last = initial;
  const { errorKeyRejected } = texts('errorKeyRejected');
  const { region, position, readTarget, close } = openFieldPanel(initial, session, t('keyboardRegion'), () => last);
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  const keyboard = persianKeyboard(async (key) => {
    const field = readTarget();
    if (session.signal.aborted || !field || !document.hasFocus()) return close(false);
    const edit = keyboardEdit(field.text, field.start, field.end, key);
    if (edit.start === edit.end && !edit.text) return;
    const caret = edit.start + edit.text.length;
    if (field.text.slice(edit.start, edit.end) === edit.text) {
      field.select(caret, caret, 'none');
      return;
    }
    const changed = await replaceFieldRange(document, field, edit.start, edit.end, edit.text, {
      start: caret, end: caret, direction: 'none',
    });
    status.textContent = changed ? '' : errorKeyRejected;
  });
  region.append(panelHeader(t('persianKeyboard'), () => close(true)), keyboard, status);
  position();

  function trackSelection() {
    if (document.activeElement !== initial.element) return;
    const field = readField(document);
    if (!field) return close(false);
    last = field;
  }
  document.addEventListener('selectionchange', trackSelection, { capture: true, signal: session.signal });
  initial.element.addEventListener('input', trackSelection, { signal: session.signal });
}
