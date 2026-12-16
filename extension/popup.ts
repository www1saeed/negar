import { extensionApi } from './api';
import { infoPageUrl, negarLogo } from './info';
import type { SiteState } from './worker';

const $ = (id: string) => document.getElementById(id)!;

$('logo').append(negarLogo(document, 40));
$('version').textContent = extensionApi.runtime.getManifest().version;
($('info') as HTMLAnchorElement).href = infoPageUrl(extensionApi.i18n?.getUILanguage());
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
    $('origin').textContent = 'Negar works in text fields on web pages.';
    $('state').textContent = '';
    toggle.hidden = true;
    return;
  }
  $('origin').textContent = new URL(state.origin).host;
  const stateText = $('state');
  stateText.dataset.on = String(!state.disabled);
  stateText.textContent = state.disabled ? '· Negar is off' : '· Negar is on';
  toggle.hidden = false;
  toggle.textContent = state.disabled ? 'Turn on for this site' : 'Turn off for this site';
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
