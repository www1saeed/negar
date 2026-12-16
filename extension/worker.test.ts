import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => {
  const event = () => ({ addListener: vi.fn() });
  return {
    action: { onClicked: event(), setBadgeText: vi.fn() },
    tabs: { onUpdated: event(), get: vi.fn(), query: vi.fn(), create: vi.fn() },
    commands: { onCommand: event() },
    contextMenus: { onClicked: event() },
    runtime: { onInstalled: event(), onMessage: event() },
    i18n: { getUILanguage: vi.fn(() => 'de-DE') },
    storage: { local: { get: vi.fn(), remove: vi.fn(), set: vi.fn() } },
  };
});

vi.mock('./api', () => ({ extensionApi: api }));
await import('./worker');
const { infoPageUrl } = await import('./info');

const toggle = api.action.onClicked.addListener.mock.calls[0][0];
const update = api.tabs.onUpdated.addListener.mock.calls[0][0];
const menuClick = api.contextMenus.onClicked.addListener.mock.calls[0][0];
const disabledOrigin = 'https://example.test';

beforeEach(() => {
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
  it('links to the extension page in the browser language, else English', () => {
    expect(infoPageUrl('fa')).toBe('https://negar.1irani.com/fa/extension/');
    expect(infoPageUrl('de-AT')).toBe('https://negar.1irani.com/de/extension/');
    expect(infoPageUrl('fr-FR')).toBe('https://negar.1irani.com/en/extension/');
    expect(infoPageUrl()).toBe('https://negar.1irani.com/en/extension/');
  });

  it('opens the info page from the toolbar menu without touching the page', async () => {
    api.tabs.create.mockReset().mockResolvedValue({});
    menuClick({ menuItemId: 'negar-about' }, { id: 1, url: 'https://example.test' });
    await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledWith({ url: 'https://negar.1irani.com/de/extension/' }));
  });
});
