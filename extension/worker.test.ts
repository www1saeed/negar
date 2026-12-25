// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeI18n } from './testI18n';

const api = vi.hoisted(() => {
  const event = () => ({ addListener: vi.fn() });
  return {
    action: { onClicked: event(), setBadgeText: vi.fn() },
    tabs: { onUpdated: event(), get: vi.fn(), query: vi.fn(), create: vi.fn() },
    commands: { onCommand: event() },
    contextMenus: { onClicked: event(), removeAll: vi.fn(), create: vi.fn() },
    runtime: { id: 'negar', getURL: (path: string) => 'chrome-extension://negar/' + path, onInstalled: event(), onStartup: event(), onMessage: event() },
    scripting: { executeScript: vi.fn() },
    i18n: {} as { getMessage: (key: string, substitutions?: string[]) => string },
    storage: { local: { get: vi.fn(), remove: vi.fn(), set: vi.fn() } },
  };
});

vi.mock('./api', () => ({ extensionApi: api }));
await import('./worker');

const command = api.commands.onCommand.addListener.mock.calls[0][0];
const toggle = (tab: unknown) => command('toggle-site', tab);
const messages = api.runtime.onMessage.addListener.mock.calls.map((call) => call[0]);
const update = api.tabs.onUpdated.addListener.mock.calls[0][0];
const menuClick = api.contextMenus.onClicked.addListener.mock.calls[0][0];
const startup = {
  onInstalled: api.runtime.onInstalled.addListener.mock.calls[0][0],
  onStartup: api.runtime.onStartup.addListener.mock.calls[0][0],
};
const disabledOrigin = 'https://example.test';

beforeEach(() => {
  api.i18n = fakeI18n('en');
  api.action.setBadgeText.mockReset().mockResolvedValue(undefined);
  api.tabs.get.mockReset();
  api.tabs.query.mockReset().mockResolvedValue([]);
  api.storage.local.get.mockReset().mockResolvedValue({});
  api.storage.local.set.mockReset().mockResolvedValue(undefined);
  api.storage.local.remove.mockReset().mockResolvedValue(undefined);
});

describe('site badge', () => {
  it('keeps OFF on a reload or same-origin navigation when the URL is visible', async () => {
    api.storage.local.get.mockResolvedValue({ ['disabled:' + disabledOrigin]: true });
    api.tabs.get
      .mockResolvedValueOnce({ id: 1, url: disabledOrigin + '/before', pendingUrl: disabledOrigin + '/after' })
      .mockResolvedValueOnce({ id: 1, url: disabledOrigin + '/after' });

    update(1, { status: 'loading' });
    update(1, { status: 'complete' });

    await vi.waitFor(() => expect(api.action.setBadgeText.mock.calls).toEqual([
      [{ tabId: 1, text: 'OFF' }],
      [{ tabId: 1, text: 'OFF' }],
    ]));
  });

  it('clears OFF for a different origin or a tab whose URL is hidden', async () => {
    api.storage.local.get.mockImplementation(async (key) => ({ [key]: key === 'disabled:' + disabledOrigin }));
    api.tabs.get
      .mockResolvedValueOnce({ id: 1, url: disabledOrigin, pendingUrl: 'https://other.test/' })
      .mockResolvedValueOnce({ id: 1 });

    update(1, { status: 'loading' });
    update(1, { status: 'complete' });

    await vi.waitFor(() => expect(api.action.setBadgeText.mock.calls).toEqual([
      [{ tabId: 1, text: '' }],
      [{ tabId: 1, text: '' }],
    ]));
  });

  it('synchronizes every known tab on the toggled origin', async () => {
    api.tabs.query.mockResolvedValue([
      { id: 2, url: disabledOrigin + '/other-page' },
      { id: 3, url: 'https://other.test' },
      { id: 4 },
    ]);

    toggle({ id: 1, url: disabledOrigin });

    await vi.waitFor(() => expect(api.action.setBadgeText.mock.calls).toEqual([
      [{ tabId: 1, text: 'OFF' }],
      [{ tabId: 2, text: 'OFF' }],
    ]));
  });
});

describe('about menu', () => {
  it.each(['en', 'de', 'fa'])('opens the %s info page from the toolbar menu without touching the page', async (locale) => {
    api.i18n = fakeI18n(locale);
    api.tabs.create.mockReset().mockResolvedValue({});
    menuClick({ menuItemId: 'negar-about' }, { id: 1, url: 'https://example.test' });
    await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledWith({ url: `https://negar.1irani.com/${locale}/extension/` }));
  });
});

describe('context menus', () => {
  it.each(['onInstalled', 'onStartup'] as const)('creates titles in the current language on %s', async (event) => {
    api.i18n = fakeI18n('de');
    api.contextMenus.removeAll.mockReset().mockResolvedValue(undefined);
    api.contextMenus.create.mockReset();
    startup[event]();
    await vi.waitFor(() => expect(api.contextMenus.create.mock.calls.map(([menu]) => menu.title))
      .toEqual(['Finglish in Persisch umwandeln', 'Persische Tastatur öffnen', 'Über Negar']));
  });
});

describe('popup and disabled sites', () => {
  const popup = { id: 'negar', url: 'chrome-extension://negar/popup.html' };
  const ask = (message: unknown, sender: unknown = popup) => new Promise((resolve) => {
    const handled = messages.map((listener) => listener(message, sender, resolve));
    if (!handled.includes(true)) resolve('ignored');
  });

  it('reports and changes the state of the active site for the popup', async () => {
    api.tabs.get.mockResolvedValue({ id: 7, url: disabledOrigin + '/chat' });
    expect(await ask({ type: 'site-state', tabId: 7 })).toEqual({ origin: disabledOrigin, disabled: false });
    api.storage.local.set.mockImplementation(async () => { api.storage.local.get.mockResolvedValue({ ['disabled:' + disabledOrigin]: true }); });
    expect(await ask({ type: 'set-site', tabId: 7, disabled: true })).toEqual({ origin: disabledOrigin, disabled: true });
    expect(api.storage.local.set).toHaveBeenCalledWith({ ['disabled:' + disabledOrigin]: true });
    expect(api.action.setBadgeText).toHaveBeenCalledWith({ tabId: 7, text: 'OFF' });
  });

  it('ignores popup requests from pages', async () => {
    expect(await ask({ type: 'set-site', tabId: 7, disabled: true }, { id: 'negar', tab: { id: 7 }, url: disabledOrigin })).toBe('ignored');
    expect(api.storage.local.set).not.toHaveBeenCalled();
  });

  it('shows a notice instead of converting on a disabled site', async () => {
    api.storage.local.get.mockResolvedValue({ ['disabled:' + disabledOrigin]: true });
    api.scripting.executeScript.mockReset().mockResolvedValue([]);
    command('convert-field', { id: 3, url: disabledOrigin + '/page' });
    await vi.waitFor(() => expect(api.scripting.executeScript).toHaveBeenCalledOnce());
    const [{ target, func, files }] = api.scripting.executeScript.mock.calls[0];
    expect(target).toEqual({ tabId: 3 });
    expect(files).toBeUndefined();
    expect(func.name).toBe('showDisabledNotice');
  });

  it('passes the translated notice and its direction to the page', async () => {
    api.i18n = fakeI18n('fa');
    api.storage.local.get.mockResolvedValue({ ['disabled:' + disabledOrigin]: true });
    api.scripting.executeScript.mockReset().mockResolvedValue([]);
    command('convert-field', { id: 3, url: disabledOrigin + '/page' });
    await vi.waitFor(() => expect(api.scripting.executeScript).toHaveBeenCalledOnce());
    const [{ func, args }] = api.scripting.executeScript.mock.calls[0];
    const attach = vi.spyOn(Element.prototype, 'attachShadow');
    func(...args);
    const box = attach.mock.results[0].value.querySelector('[role="status"]') as HTMLElement;
    attach.mockRestore();
    expect([box.textContent, box.lang, box.dir]).toEqual([fakeI18n('fa').getMessage('siteOffNotice'), 'fa', 'rtl']);
  });
});
