import { extensionApi } from './api';
import { convertField, type Correction, type FieldConversion } from './convert';
import { ExtensionCorrections } from './corrections';
import { t, textLocale } from './i18n';
import { infoPageUrl } from './info';
import { addLeipzigPairs } from '../src/engine/leipzigPairsStatic';

// Service workers cannot import modules on demand, so the Leipzig pairs are bundled (#37).
addLeipzigPairs();

const corrections = new ExtensionCorrections(extensionApi.storage.local);
const CONVERT_MENU = 'negar-convert';
const KEYBOARD_MENU = 'negar-keyboard';
const ABOUT_MENU = 'negar-about';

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
  await extensionApi.action.setBadgeText({ tabId, text: disabled ? t('badgeOff') : '' });
}

// Serialize badge refreshes with site toggles so an older state cannot overwrite a newer one.
let siteUpdates = Promise.resolve();

function updateSite<T>(update: () => Promise<T>): Promise<T> {
  const result = siteUpdates.then(update);
  siteUpdates = result.then(() => {}, () => {});
  return result;
}

/** Turn Negar on or off for the tab's origin (toggle when `disabled` is omitted). Resolves to the new state. */
function setSite(tab: chrome.tabs.Tab | undefined, disabled?: boolean): Promise<boolean | undefined> {
  if (tab?.id === undefined) return Promise.resolve(undefined);
  const { id, url } = tab;
  const origin = siteOrigin(url);
  if (!origin) return Promise.resolve(undefined);
  return updateSite(async () => {
    const next = disabled ?? !(await siteDisabled(origin));
    const key = storageKey(origin);
    if (next) await extensionApi.storage.local.set({ [key]: true });
    else await extensionApi.storage.local.remove(key);
    const tabs = await extensionApi.tabs.query({});
    const matching = tabs.flatMap((tab) => tab.id !== undefined && siteOrigin(tab.pendingUrl ?? tab.url) === origin ? [tab.id] : []);
    await Promise.allSettled([...new Set([id, ...matching])].map((tabId) => setBadge(tabId, next)));
    return next;
  });
}

function toggleSite(tab?: chrome.tabs.Tab): void {
  void setSite(tab).catch(() => { /* The tab or extension may have closed. */ });
}
// The toolbar button opens the popup (popup.ts). The toggle-site shortcut toggles directly.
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
    if (disabled) {
      // Say why nothing happens instead of staying silent.
      await extensionApi.scripting.executeScript({ target: { tabId: id }, func: showDisabledNotice, args: [t('siteOffNotice'), textLocale()] });
      return;
    }
    const file = tool === 'keyboard' ? 'keyboard-entry.js' : 'adapter.js';
    await extensionApi.scripting.executeScript({ target: { tabId: id }, files: [file] });
  })().catch(() => { /* The browser can restrict script injection on some pages. */ });
}

/** Runs in the page: a short notice that Negar is off for this site. Must be self-contained. */
function showDisabledNotice(text: string, locale: { lang: string; dir: string }): void {
  document.querySelector('negar-notice')?.remove();
  const host = document.createElement('negar-notice');
  const shadow = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('div');
  box.setAttribute('role', 'status');
  Object.assign(box, locale);
  box.textContent = text;
  box.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset-block-end:16px;inset-inline-end:16px;' +
    'max-width:min(360px,calc(100vw - 32px));padding:10px 14px;border-radius:10px;background:#11705d;color:#fff;' +
    'font:14px/1.45 system-ui,sans-serif;box-shadow:0 6px 20px #0004;';
  shadow.append(box);
  document.documentElement.append(host);
  setTimeout(() => host.remove(), 6000);
}

extensionApi.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-site') {
    if (tab) toggleSite(tab);
    else void extensionApi.tabs.query({ active: true, lastFocusedWindow: true }).then(([active]) => toggleSite(active), () => {});
    return;
  }
  if (command !== 'convert-field') return;
  if (tab) openFieldTool(tab, 'convert');
  else void extensionApi.tabs.query({ active: true, lastFocusedWindow: true })
    .then(([active]) => openFieldTool(active, 'convert'), () => {});
});

function createMenus(): void {
  void extensionApi.contextMenus.removeAll().then(() => {
    const context: Pick<chrome.contextMenus.CreateProperties, 'contexts' | 'documentUrlPatterns'> = {
      contexts: ['editable'], documentUrlPatterns: ['http://*/*', 'https://*/*'],
    };
    extensionApi.contextMenus.create({ ...context, id: CONVERT_MENU, title: t('menuConvert') });
    extensionApi.contextMenus.create({ ...context, id: KEYBOARD_MENU, title: t('menuKeyboard') });
    extensionApi.contextMenus.create({ id: ABOUT_MENU, contexts: ['action'], title: t('menuAbout') });
  });
}
extensionApi.runtime.onInstalled.addListener(createMenus);
// Browsers keep the menu titles, so renew them in case the browser language changed.
extensionApi.runtime.onStartup.addListener(createMenus);

extensionApi.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === ABOUT_MENU) {
    void extensionApi.tabs.create({ url: infoPageUrl() }).catch(() => {});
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

interface PopupRequest {
  type: 'site-state' | 'set-site';
  tabId: number;
  disabled?: boolean;
}

function isPopupRequest(message: unknown): message is PopupRequest {
  const request = message as Partial<PopupRequest> | null;
  return !!request && (request.type === 'site-state' || request.type === 'set-site') &&
    Number.isInteger(request.tabId) && (request.disabled === undefined || typeof request.disabled === 'boolean');
}

export interface SiteState {
  origin?: string;
  disabled: boolean;
}

// The popup is an extension page without a tab. It asks for and changes the state of the active tab's site.
extensionApi.runtime.onMessage.addListener((message: unknown, sender, respond: (state: SiteState | null) => void) => {
  // Only the popup page can send these; a content script's sender URL is its page.
  if (sender.id !== extensionApi.runtime.id || sender.url !== extensionApi.runtime.getURL('popup.html') || !isPopupRequest(message)) return;
  void (async () => {
    const tab = await extensionApi.tabs.get(message.tabId);
    const origin = siteOrigin(tab.url);
    if (!origin) return { disabled: false };
    if (message.type === 'set-site') await setSite(tab, message.disabled);
    return { origin, disabled: await siteDisabled(origin) };
  })().then(respond, () => respond(null));
  return true;
});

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
    return convertField(message.text, message.caret, { lookup: store.lookup, stems: store.stems(), parts: store.parts() });
  })().then(respond, () => respond(null));
  return true;
});
