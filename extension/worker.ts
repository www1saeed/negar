import { extensionApi } from './api';
import { convertField, type Correction, type FieldConversion } from './convert';
import { ExtensionCorrections } from './corrections';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';

// Service workers cannot import modules on demand, so the Leipzig pairs are bundled (#37).
addLeipzigPairs();

const corrections = new ExtensionCorrections(extensionApi.storage.local);
const CONVERT_MENU = 'negar-convert';
const KEYBOARD_MENU = 'negar-keyboard';
const ABOUT_MENU = 'negar-about';
const INFO_LANGUAGES = ['fa', 'de'];

// The website's extension page in the browser's language, English when it has no page for it.
export function infoPageUrl(uiLanguage = ''): string {
  const language = uiLanguage.toLowerCase().split(/[-_]/)[0];
  return `https://negar.1irani.com/${INFO_LANGUAGES.includes(language) ? language : 'en'}/extension/`;
}

function siteOrigin(url?: string): string | undefined {
  if (!url || !URL.canParse(url)) return;
  const parsed = new URL(url);
  if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.origin;
}

function storageKey(origin: string): string {
  return `disabled:${origin}`;
}

async function siteDisabled(origin: string): Promise<boolean> {
  const key = storageKey(origin);
  return (await extensionApi.storage.local.get(key))[key] === true;
}

async function setBadge(tabId: number, disabled: boolean) {
  await extensionApi.action.setBadgeText({ tabId, text: disabled ? 'OFF' : '' });
}

// Serialize badge refreshes with site toggles so an older state cannot overwrite a newer one.
let siteUpdates = Promise.resolve();

function updateSite<T>(update: () => Promise<T>): Promise<T> {
  const result = siteUpdates.then(update);
  siteUpdates = result.then(() => {}, () => {});
  return result;
}

function toggleSite(tab?: chrome.tabs.Tab): void {
  if (tab?.id === undefined) return;
  const { id, url } = tab;
  const origin = siteOrigin(url);
  if (!origin) return;
  void updateSite(async () => {
    const disabled = !(await siteDisabled(origin));
    const key = storageKey(origin);
    if (disabled) await extensionApi.storage.local.set({ [key]: true });
    else await extensionApi.storage.local.remove(key);
    const tabs = await extensionApi.tabs.query({});
    const matching = tabs.flatMap((tab) => tab.id !== undefined && siteOrigin(tab.pendingUrl ?? tab.url) === origin ? [tab.id] : []);
    await Promise.allSettled([...new Set([id, ...matching])].map((tabId) => setBadge(tabId, disabled)));
  }).catch(() => { /* The tab or extension may have closed. */ });
}

extensionApi.action.onClicked.addListener(toggleSite);
extensionApi.tabs.onUpdated.addListener((tabId, change) => {
  if (!change.url && !change.status) return;
  void updateSite(async () => {
    const tab = await extensionApi.tabs.get(tabId);
    const origin = siteOrigin(tab.pendingUrl ?? tab.url);
    await setBadge(tabId, origin !== undefined && await siteDisabled(origin));
  }).catch(() => { /* Tab closed. */ });
});

function openFieldTool(tab: chrome.tabs.Tab | undefined, tool: 'convert' | 'keyboard', pageUrl?: string): void {
  if (tab?.id === undefined) return;
  const { id, url } = tab;
  const origin = siteOrigin(pageUrl ?? url);
  if (!origin) return;
  void (async () => {
    const disabled = await updateSite(async () => {
      const state = await siteDisabled(origin);
      await setBadge(id, state);
      return state;
    });
    if (disabled) return;
    const file = tool === 'keyboard' ? 'keyboard-entry.js' : 'adapter.js';
    await extensionApi.scripting.executeScript({ target: { tabId: id }, files: [file] });
  })().catch(() => { /* The browser can restrict script injection on some pages. */ });
}

extensionApi.commands.onCommand.addListener((command, tab) => {
  if (command !== 'convert-field') return;
  if (tab) openFieldTool(tab, 'convert');
  else void extensionApi.tabs.query({ active: true, lastFocusedWindow: true })
    .then(([active]) => openFieldTool(active, 'convert'), () => {});
});

extensionApi.runtime.onInstalled.addListener(() => {
  void extensionApi.contextMenus.removeAll().then(() => {
    const context: Pick<chrome.contextMenus.CreateProperties, 'contexts' | 'documentUrlPatterns'> = {
      contexts: ['editable'], documentUrlPatterns: ['http://*/*', 'https://*/*'],
    };
    extensionApi.contextMenus.create({ ...context, id: CONVERT_MENU, title: 'Convert Finglish to Persian' });
    extensionApi.contextMenus.create({ ...context, id: KEYBOARD_MENU, title: 'Open Persian keyboard' });
    extensionApi.contextMenus.create({ id: ABOUT_MENU, contexts: ['action'], title: 'About Negar' });
  });
});

extensionApi.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === ABOUT_MENU) {
    void extensionApi.tabs.create({ url: infoPageUrl(extensionApi.i18n?.getUILanguage()) }).catch(() => {});
    return;
  }
  if (!info.editable || (info.frameId ?? 0) !== 0) return;
  if (info.menuItemId === CONVERT_MENU) openFieldTool(tab, 'convert', info.pageUrl);
  if (info.menuItemId === KEYBOARD_MENU) openFieldTool(tab, 'keyboard', info.pageUrl);
});

interface ConvertRequest {
  type: 'convert-field';
  text: string;
  caret: number;
}

function isRequest(message: unknown): message is ConvertRequest | Correction {
  if (!message || typeof message !== 'object') return false;
  const request = message as Partial<ConvertRequest> | Partial<Correction>;
  if (request.type === 'convert-field') {
    return typeof request.text === 'string' && typeof request.caret === 'number' &&
      Number.isInteger(request.caret) && request.caret >= 0 && request.caret <= request.text.length;
  }
  if (request.type !== 'correct-word') return false;
  return (request.action === 'learn' || request.action === 'reset') &&
    typeof request.key === 'string' && /^[a-z']+$/.test(request.key) &&
    typeof request.base === 'string' && typeof request.value === 'string' &&
    !!request.value.trim() && (typeof request.stem === 'boolean' || request.stem === undefined) &&
    (request.stem !== true || !/\s/.test(request.value)) &&
    [request.prev, request.next].every((value) => value === undefined || typeof value === 'string');
}

extensionApi.runtime.onMessage.addListener((message: unknown, sender, respond: (result: FieldConversion | boolean | null) => void) => {
  if (sender.id !== extensionApi.runtime.id || sender.tab?.id === undefined || sender.frameId !== 0 || !isRequest(message)) return;
  const origin = siteOrigin(sender.origin ?? sender.url);
  if (!origin) return;
  const allowed = async () => {
    await siteUpdates;
    return !(await siteDisabled(origin));
  };
  void (async () => {
    if (message.type === 'correct-word') return corrections.write(message, allowed);
    if (!(await allowed())) return null;
    const store = await corrections.read();
    return convertField(message.text, message.caret, { lookup: store.lookup, stems: store.stems() });
  })().then(respond, () => respond(null));
  return true;
});
