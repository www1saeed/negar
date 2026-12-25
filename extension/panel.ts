import { extensionApi } from './api';
import { readField, type Field } from './fields';
import { t, textLocale } from './i18n';
import { infoPageUrl, negarLogo } from './info';
import panelStyles from './panel.css?inline';

export function panelButton(label: string, run?: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (run) button.addEventListener('click', run);
  return button;
}

/** Panel title with the Negar logo and name, which link to the extension page on the website. */
export function panelHeader(title: string, close: () => void) {
  const header = document.createElement('header');
  const heading = document.createElement('strong');
  const brand = document.createElement('a');
  brand.className = 'brand';
  brand.href = infoPageUrl();
  brand.target = '_blank';
  brand.rel = 'noopener noreferrer';
  brand.title = t('aboutLink', 'negar.1irani.com');
  brand.append(negarLogo(document, 18), t('brandName'));
  heading.append(brand, ` · ${title}`);
  const dismiss = panelButton('×', close);
  dismiss.className = 'dismiss';
  dismiss.setAttribute('aria-label', t('close'));
  header.append(heading, dismiss);
  return header;
}

export function openFieldPanel(initial: Field, session: AbortController, label: string, current: () => Field) {
  const { signal } = session;
  const host = document.createElement('negar-panel');
  const shadow = host.attachShadow({ mode: 'closed' });
  const styles = new CSSStyleSheet();
  styles.replaceSync(panelStyles);
  shadow.adoptedStyleSheets = [styles];
  const region = document.createElement('section');
  Object.assign(region, textLocale());
  region.setAttribute('aria-label', label);
  region.addEventListener('keydown', (event) => event.stopPropagation());
  shadow.append(region);

  function position() {
    const field = initial.element.getBoundingClientRect();
    const spaceBelow = window.innerHeight - field.bottom;
    const top = spaceBelow >= host.offsetHeight + 8 ? field.bottom + 6 : field.top - host.offsetHeight - 6;
    host.style.setProperty('--negar-panel-top', `${Math.max(8, Math.min(top, window.innerHeight - host.offsetHeight - 8))}px`, 'important');
    host.style.setProperty('--negar-panel-left', `${Math.max(8, Math.min(field.left, window.innerWidth - host.offsetWidth - 8))}px`, 'important');
  }

  function readTarget(): Field | undefined {
    const previous = current();
    const fromPanel = document.activeElement === host;
    if (fromPanel) initial.element.focus({ preventScroll: true });
    const field = readField(document);
    if (field?.element !== initial.element) return;
    if (!fromPanel) return field;
    if (field.text !== previous.text) return;
    field.select(previous.start, previous.end, previous.direction);
    return readField(document);
  }

  function close(restoreFocus: boolean) {
    if (restoreFocus && document.activeElement === host) readTarget();
    session.abort();
  }

  signal.addEventListener('abort', () => host.remove(), { once: true });
  document.body.append(host);
  document.addEventListener('focusin', (event) => {
    if (event.target !== initial.element && event.target !== host) close(false);
  }, { capture: true, signal });
  document.addEventListener('pointerdown', (event) => {
    if (event.target !== host && !initial.element.contains(event.target as Node)) close(false);
  }, { capture: true, signal });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      const fromPanel = event.target === host;
      if (fromPanel) event.preventDefault();
      close(fromPanel);
    } else if (event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey &&
        event.key === 'ArrowDown' && document.activeElement === initial.element) {
      event.preventDefault();
      region.querySelector<HTMLButtonElement>('button:not(.dismiss)')?.focus();
    }
  }, { capture: true, signal });
  window.addEventListener('resize', position, { signal });
  window.addEventListener('scroll', position, { capture: true, signal });
  window.addEventListener('blur', () => close(false), { once: true, signal });
  const onStorageChanged: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && changes[`disabled:${location.origin}`]?.newValue === true) close(false);
  };
  extensionApi.storage.onChanged.addListener(onStorageChanged);
  signal.addEventListener('abort', () => extensionApi.storage.onChanged.removeListener(onStorageChanged), { once: true });
  return { region, position, readTarget, close };
}
