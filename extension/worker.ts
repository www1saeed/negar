import { convertField, type Correction, type FieldConversion } from './convert';
import { ExtensionCorrections } from './corrections';

const corrections = new ExtensionCorrections(chrome.storage.local);
const CONVERT_MENU = 'negar-convert';
const KEYBOARD_MENU = 'negar-keyboard';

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
  return (await chrome.storage.local.get(key))[key] === true;
}

async function setBadge(tabId: number, disabled: boolean) {
  await chrome.action.setBadgeText({ tabId, text: disabled ? 'OFF' : '' });
}

// Keep simultaneous toolbar and shortcut toggles in order.
let toggles = Promise.resolve();

function toggleSite(tab?: chrome.tabs.Tab): void {
  if (tab?.id === undefined) return;
  const { id, url } = tab;
  const origin = siteOrigin(url);
  if (!origin) return;
  toggles = toggles.then(async () => {
    const disabled = !(await siteDisabled(origin));
    const key = storageKey(origin);
    if (disabled) await chrome.storage.local.set({ [key]: true });
    else await chrome.storage.local.remove(key);
    await setBadge(id, disabled);
  }).catch(() => { /* The tab or extension may have closed. */ });
}

chrome.action.onClicked.addListener(toggleSite);
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading') void setBadge(tabId, false).catch(() => { /* Tab closed. */ });
});

function openFieldTool(tab: chrome.tabs.Tab | undefined, tool: 'convert' | 'keyboard'): void {
  if (tab?.id === undefined) return;
  const { id, url } = tab;
  const origin = siteOrigin(url);
  if (!origin) return;
  void (async () => {
    await toggles;
    const disabled = await siteDisabled(origin);
    await setBadge(id, disabled);
    if (disabled) return;
    const file = tool === 'keyboard' ? 'keyboard-entry.js' : 'adapter.js';
    await chrome.scripting.executeScript({ target: { tabId: id }, files: [file] });
  })().catch(() => { /* Chromium can restrict script injection on some pages. */ });
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'convert-field') openFieldTool(tab, 'convert');
});

chrome.runtime.onInstalled.addListener(() => {
  void chrome.contextMenus.removeAll().then(() => {
    const context: Pick<chrome.contextMenus.CreateProperties, 'contexts' | 'documentUrlPatterns'> = {
      contexts: ['editable'], documentUrlPatterns: ['http://*/*', 'https://*/*'],
    };
    chrome.contextMenus.create({ ...context, id: CONVERT_MENU, title: 'Convert Finglish to Persian' });
    chrome.contextMenus.create({ ...context, id: KEYBOARD_MENU, title: 'Open Persian keyboard' });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!info.editable || (info.frameId ?? 0) !== 0) return;
  if (info.menuItemId === CONVERT_MENU) openFieldTool(tab, 'convert');
  if (info.menuItemId === KEYBOARD_MENU) openFieldTool(tab, 'keyboard');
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

chrome.runtime.onMessage.addListener((message: unknown, sender, respond: (result: FieldConversion | boolean | null) => void) => {
  if (sender.id !== chrome.runtime.id || sender.tab?.id === undefined || sender.frameId !== 0 || !isRequest(message)) return;
  const origin = siteOrigin(sender.origin);
  if (!origin) return;
  const allowed = async () => {
    await toggles;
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
