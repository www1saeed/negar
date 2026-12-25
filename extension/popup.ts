import { extensionApi } from './api';
import { messageNodes, t, textLocale, type MessageKey } from './i18n';
import { infoPageUrl, negarLogo } from './info';
import type { SiteState } from './worker';

const $ = (id: string) => document.getElementById(id)!;

Object.assign(document.documentElement, textLocale());
for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
  // Elements inside a message are its placeholders, in order.
  element.replaceChildren(...messageNodes(element.dataset.i18n as MessageKey, ...element.children));
}
$('convert-menu').textContent = t('popupMenuPath', t('menuConvert'));

$('logo').append(negarLogo(document, 40));
$('version').textContent = extensionApi.runtime.getManifest().version;
($('info') as HTMLAnchorElement).href = infoPageUrl();
void extensionApi.commands?.getAll?.().then((commands) => {
  const shortcut = commands.find((command) => command.name === 'convert-field')?.shortcut;
  if (shortcut) $('convert-key').textContent = shortcut;
}, () => {});

async function siteState(tabId: number, disabled?: boolean): Promise<SiteState | null> {
  return extensionApi.runtime.sendMessage({ type: disabled === undefined ? 'site-state' : 'set-site', tabId, disabled });
}

function show(tabId: number, state: SiteState | null) {
  const toggle = $('toggle') as HTMLButtonElement;
  if (!state?.origin) {
    $('origin').textContent = t('popupNoSite');
    $('state').textContent = '';
    toggle.hidden = true;
    return;
  }
  $('origin').textContent = new URL(state.origin).host;
  const stateText = $('state');
  stateText.dataset.on = String(!state.disabled);
  stateText.textContent = t(state.disabled ? 'popupSiteOff' : 'popupSiteOn');
  toggle.hidden = false;
  toggle.textContent = t(state.disabled ? 'popupTurnOn' : 'popupTurnOff');
  toggle.onclick = async () => {
    toggle.disabled = true;
    show(tabId, await siteState(tabId, !state.disabled));
    toggle.disabled = false;
  };
}

void extensionApi.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
  if (tab?.id === undefined) return show(-1, null);
  show(tab.id, await siteState(tab.id));
}, () => show(-1, null));
