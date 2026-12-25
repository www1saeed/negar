import { normalizePersian } from '../src/engine/orthography';
import { sameLetters } from '../src/engine/spacing';
import { extensionApi } from './api';
import type { Correction, WordSuggestion } from './convert';
import { readField, replaceFieldRange, type Field } from './fields';
import { t, texts, wordLang } from './i18n';
import { keyboardEdit, keyboardTexts, persianKeyboard } from './keyboard';
import { openFieldPanel, panelButton as button, panelHeader } from './panel';

function indexAt(words: WordSuggestion[], position: number): number {
  let index = 0;
  for (let i = 0; i < words.length && words[i].start <= position; i++) index = i;
  return index;
}

/** Present candidates for just the converted range and write through the native editor. */
export function showSuggestions(
  initial: Field,
  suggestions: WordSuggestion[],
  offset: number,
  length: number,
  session: AbortController,
): void {
  const { signal } = session;
  const words = suggestions.map((word) => ({ ...word, start: word.start + offset, end: word.end + offset }));
  const text = texts('automatic', 'automaticTitle', 'customCorrection', 'learn', 'useAsStem', 'errorOneWord',
    'errorStemSpace', 'errorCorrectionRejected', 'errorCorrectionNotSaved');
  const keyboardText = keyboardTexts();
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  let last = initial;
  let expected = initial.text;
  let convertedEnd = offset + length;
  let active = indexAt(words, last.start);
  let replacing = false;
  let keyboardOpen = false;
  const { region, position, readTarget, close } = openFieldPanel(initial, session, t('suggestionsRegion'), () => last);
  const header = panelHeader(t('suggestionsTitle'), () => close(true));
  const source = document.createElement('span');
  source.className = 'source';
  source.dir = 'ltr';
  source.lang = 'fa-Latn';
  header.insertBefore(source, header.lastChild);

  async function apply(word: WordSuggestion, value: string, action: Correction['action'], stem?: boolean) {
    if (signal.aborted || replacing) return;
    replacing = true;
    try {
      const field = readTarget();
      if (signal.aborted || field?.element !== initial.element || field.text !== expected) {
        close(false);
        return;
      }

      const previous = word.value;
      if (value !== previous) {
        const caret = word.start + value.length;
        const nextText = expected.slice(0, word.start) + value + expected.slice(word.end);
        const ok = await replaceFieldRange(document, field, word.start, word.end, value, {
          start: caret, end: caret, direction: 'none',
        });
        if (signal.aborted) return;
        const updated = readField(document);
        if (!ok) {
          status.textContent = text.errorCorrectionRejected;
          return;
        }
        if (updated?.element !== initial.element || updated.text !== nextText) {
          close(false);
          return;
        }
        last = updated;
        expected = nextText;
        const delta = value.length - previous.length;
        convertedEnd += delta;
        word.end += delta;
        for (let i = words.indexOf(word) + 1; i < words.length; i++) {
          words[i].start += delta;
          words[i].end += delta;
        }
        word.value = value;
      }
      if (action === 'reset') word.stem = false;
      else if (stem !== undefined) word.stem = stem;
      render();
      status.textContent = '';
      const { key, prev, next, base } = word;
      const message: Correction = { type: 'correct-word', key, prev, next, base, value, action, stem };
      void extensionApi.runtime.sendMessage(message).then((saved: boolean) => {
        if (!saved) status.textContent = text.errorCorrectionNotSaved;
      }, () => { status.textContent = text.errorCorrectionNotSaved; });
    } finally {
      replacing = false;
    }
  }

  function render() {
    const word = words[active];
    source.textContent = word.source;

    const options = document.createElement('div');
    options.className = 'options';
    for (const value of new Set([word.value, ...word.alternatives])) {
      const option = button(value, () => apply(word, value, 'learn'));
      option.dir = 'auto';
      option.lang = wordLang(value);
      option.setAttribute('aria-pressed', String(value === word.value));
      options.append(option);
    }
    const reset = button(text.automatic, () => apply(word, word.base, 'reset'));
    reset.title = text.automaticTitle;
    options.append(reset);

    const form = document.createElement('form');
    const input = document.createElement('input');
    input.className = 'correction';
    input.value = word.value;
    input.dir = 'auto';
    input.lang = wordLang(word.value);
    input.spellcheck = false;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', text.customCorrection);
    const remember = button(text.learn);
    remember.type = 'submit';
    const keyboard = persianKeyboard((key) => {
      const edit = keyboardEdit(input.value, input.selectionStart!, input.selectionEnd!, key);
      input.focus({ preventScroll: true });
      input.setRangeText(edit.text, edit.start, edit.end, 'end');
    }, keyboardText);
    keyboard.id = 'persian-keyboard';
    keyboard.hidden = !keyboardOpen;
    const keyboardToggle = button(keyboardText.persianKeyboard, () => {
      keyboardOpen = !keyboardOpen;
      keyboard.hidden = !keyboardOpen;
      keyboardToggle.setAttribute('aria-expanded', String(keyboardOpen));
      if (keyboardOpen) {
        input.focus({ preventScroll: true });
        if (input.value === word.value) input.select();
      }
      position();
    });
    keyboardToggle.setAttribute('aria-expanded', String(keyboardOpen));
    keyboardToggle.setAttribute('aria-controls', keyboard.id);
    const stem = document.createElement('input');
    stem.type = 'checkbox';
    stem.checked = word.stem;
    form.append(input, remember, keyboardToggle);
    if (word.canBeStem) {
      const label = document.createElement('label');
      label.append(stem, ' ', text.useAsStem);
      form.append(label);
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = normalizePersian(input.value).trim();
      // A spaced reading is fine if it was offered or only separates the same letters.
      const spaced = /\s/.test(value);
      if (!value || (spaced && !word.alternatives.includes(value) && ![word.value, word.base].some((v) => sameLetters(v, value)))) {
        status.textContent = text.errorOneWord;
        return;
      }
      if (spaced && word.canBeStem && stem.checked) {
        status.textContent = text.errorStemSpace;
        return;
      }
      apply(word, value, 'learn', word.canBeStem && (stem.checked || word.stem) ? stem.checked : undefined);
    });
    region.replaceChildren(header, options, form, keyboard, status);
    position();
  }

  function trackSelection() {
    if (replacing || document.activeElement !== initial.element) return;
    const field = readField(document);
    if (!field || field.text !== expected) return close(false);
    if (field.start < offset || field.end > convertedEnd) return close(false);
    last = field;
    const index = indexAt(words, last.start);
    if (active !== index) {
      active = index;
      status.textContent = '';
      render();
    }
  }

  render();
  document.addEventListener('selectionchange', trackSelection, { capture: true, signal });
  initial.element.addEventListener('input', () => {
    if (!replacing) close(false);
  }, { capture: true, signal });
}
