# Browser extension

Negar converts Finglish to Persian in supported text fields in Chrome, Edge, and Firefox.
Select a span to convert it or leave the caret in the field to convert the whole field.
The user invokes each conversion or opens the keyboard.

## Install

When the listing is available, open the Negar listing in your browser’s official store and
use its install button. Check the listing links in the [project’s release notes](https://github.com/www1saeed/negar/releases).

| Browser | Store install |
|---|---|
| Chrome | Open the Chrome Web Store listing and choose **Add to Chrome**. [Chrome Help](https://support.google.com/chrome/answer/2664769) |
| Edge | Open the [Negar listing on Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/negar-%E2%80%93-finglish-to-persi/fmcbcjbpnflaeneaneglkglkkhlhcmah) and choose **Get**. [Microsoft Support](https://support.microsoft.com/en-gb/edge/microsoft-edge-extensions-frequently-asked-questions) |
| Firefox | Open the signed listing on Firefox Add-ons and choose **Add to Firefox**. [Mozilla Support](https://support.mozilla.org/en-US/kb/find-and-install-add-ons-add-features-to-firefox) |

For a local build, run `npm ci` and `npm run build:extension`.

- **Chrome / Edge** — Open `chrome://extensions` or `edge://extensions`, enable
  developer mode, choose **Load unpacked**, and select `dist-extension/unpacked`.
  The package for both stores is `dist-extension/negar-extension.zip`.
- **Firefox** — In Firefox 140 or later, open `about:debugging#/runtime/this-firefox` and
  choose **Load Temporary Add-on**, then select `dist-extension/negar-firefox.zip`.
  A temporary add-on is removed on restart. A regular installation requires a signed package.
  [Firefox Extension Workshop](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

## Use it

- Right-click an editable field and choose **Convert Finglish to Persian** or **Open Persian
  keyboard**. The conversion shortcut is **Alt+Shift+Y** (**Control+Shift+Y** on Mac).
- Place the caret on a converted word to see suggestions. Choosing a suggestion or confirming a
  custom spelling learns the choice using neighboring words where applicable. **Use as word stem**
  extends the spelling to related words. **Automatic** restores the computed base and forgets the
  learned entries for that word.
- The standalone virtual keyboard types into the page field, including an empty field. The
  panel’s keyboard edits the draft correction before **Learn**. Both share the app’s Persian
  layout, half-space key and symbols layer. The Persian comma and question mark are on the
  letters layer.
- Native undo and redo apply to the page edit. Use **Automatic** to remove a saved correction.
- Click the toolbar action to open the popup: site state with an on/off button, a short guide
  and links to the website. **Alt+Shift+O** (**Control+Shift+O** on Mac) toggles the current
  origin directly. A command on a disabled origin shows a short notice instead of doing nothing.
  The toolbar action used to toggle the origin silently, which looked like Negar was broken. New origins are enabled on demand. Firefox may clear the **OFF** badge
  after reload if it does not expose the tab URL. The disabled setting still applies.
  See the [extension README](../extension/README.md) for shortcut customization.
- Right-click the toolbar action and choose **About Negar** to open the extension page on
  negar.1irani.com (Persian, German or English, after the browser language). The manifest's
  `homepage_url` points to the English page.

## Languages

The interface follows the browser language in Persian, English and German. Labels in this guide
are the English ones. There is no language switch in the extension, and the website's own language
setting does not affect it.

- Texts live in `extension/_locales/<locale>/messages.json`, in the
  [Chrome i18n format](https://developer.chrome.com/docs/extensions/reference/api/i18n) that Edge
  and Firefox share. The manifest refers to them with `__MSG_key__`, `popup.html` with `data-i18n`
  and scripts with `t('key')` from `i18n.ts`.
- `default_locale` is `en`, the same fallback as the website for unsupported languages.
- Language and direction come from the `localeCode` message, not `@@bidi_dir`. That value describes
  the browser: an Arabic browser is right to left but shows the English fallback.
- Browsers keep context-menu titles, so the background script renews them at every browser start.
- A panel stays open when the browser updates the extension, but its message API then fails. Panels
  read later texts up front with `texts(...)`.
- The Persian keyboard always shows Persian key caps. Its accessible names are translated.

To add a language, copy the English file, translate each `message`, set `localeCode` and extend
`LOCALES` in `testI18n.ts`. Direction (`textLocale` in `i18n.ts`) and the website's extension page
need the language too. The tests compare keys, placeholders and length limits.

## Architecture, permissions and privacy

The Manifest V3 background bundle (`worker.ts`) registers the menu and shortcuts. Chrome
and Edge use a service worker. Firefox uses a nonpersistent background script. The background
loads the on-device engine and uses extension messaging to return converted words, offsets and
suggestions. The worker may start cold after browser suspension.

The injected adapter reads the focus, selection and text in the top frame. It checks that the
field still matches the snapshot before making a native edit. The page retains its direction and
editing history. The keyboard adapter uses the same editing path. A stale response or unsupported
native edit leaves the field alone.

| Permission | Use |
|---|---|
| `activeTab` | Temporary access to the active tab when the user invokes Negar. |
| `scripting` | Inject the relevant adapter into the eligible tab. |
| `contextMenus` | Offer conversion and the Persian keyboard in editable fields. |
| `storage` | Save confirmed corrections and disabled origins in `storage.local`. |

There are no persistent host permissions, preinstalled content scripts, analytics or remote
conversion calls. Full field text stays in memory. Learning is separate from the website.
See [privacy and offline operation](PRIVACY.md#what-stays-in-the-browser).

## Compatibility

Eligible fields include text, search, URL and telephone inputs, textareas and simple text-only
editable regions on HTTP(S) pages. The adapter supports plain-text Lexical message composers and
plain-text ProseMirror/Tiptap composers (for example Telegram Web A), with paragraph breaks.
Multiline ProseMirror conversions replace each line in place, so the editor keeps its
paragraphs and records one undo step. Formatted text (bold, links, custom emoji) in these
composers is skipped. Password, disabled, read-only and sensitive autocomplete fields are skipped.
Email inputs lack the selection API used by Negar. Rich markup, nested or embedded editors,
iframes, browser-internal pages and canvas editors such as Google Docs are outside the supported
editing path.

## Browser checks

For Negar 1.3.1, use the Chromium package in Chrome and Edge and the Firefox package in Firefox. With the page loaded, go offline, convert `in chie dige?`, confirm a correction and reload the fixture. Verify the correction, undo and the per-site switch. The [release results](../bench/release-1.3.1.md) cover development installs. The table below records earlier browser versions.

### Earlier checks

The jsdom tests exercise eligibility, backward selections, stale snapshots, and whole-field caret mapping. The loaded extension was also tested on local fixtures in Chrome 159.0.8154.58, Edge 159.0.4402.55, and Firefox 153.9.0 on Windows. For 1.2.0 the whole local matrix was repeated on 2026-12-16 with the release packages from `dist-extension/release-1.2.0/` in all three browsers, including Edge for every row marked Chrome and Edge.

| Surface | Chrome and Edge | Firefox |
|---|---|---|
| Plain text input and textarea | Converted selection and whole field. Preserved backward selection, caret position, and RTL direction. Native undo and redo worked. | Converted selected and whole input text, preserved a backward selection, and verified native undo. |
| Plain multiline `contenteditable` | Converted across lines and restored the original text with native undo. | Converted across lines offline and verified native undo. |
| Local Lexical message composer | Converted plain-text and multiline drafts, learned a correction, typed into an empty composer and verified editor undo. | Opened both native menu commands. Converted multiline drafts, applied a correction that persisted after reload, used the virtual keyboard and Backspace, and verified editor undo. |
| Local ProseMirror composer (1.2.0) | Converted a draft, showed the Negar link in the suggestions and the keyboard, learned a correction, converted two paragraphs and undid them in one step, and typed into an empty composer with the keyboard. | Same checks through the native menu: conversion, Negar link, two paragraphs, keyboard into an empty composer, and editor undo. |
| Toolbar popup and disabled sites (1.2.0) | The popup showed the site, turned it off and on, a command on the disabled site showed a notice and left the text alone, and conversion worked after re-enabling. | The reporter opened the popup by a real click; it showed version 1.2.0. |
| React-controlled textarea | React state followed conversion and undo. A separate React re-render kept the converted value. | Pending. |
| Suggestions and learning | Applied candidates and custom corrections, including in multiline editable and React-controlled fields. Verified undo, reload persistence, offline contextual and stem learning, reset, and panel dismissal when the origin was disabled. | Applied a candidate and a custom correction, then verified reload persistence, reset, and native undo. |
| Native context menu and virtual keyboard | Opened both commands through the native menu. Typed into an empty textarea with native undo. Verified digits, half-space and backspace in the correction draft. | Opened both commands through the native menu. Typed letters, half-space and punctuation into an empty textarea and verified Backspace and undo. |
| Site toggle and offline | Toolbar action shortcut disabled conversion for the origin across reloads. A second origin stayed enabled. Conversion worked with the test page offline. | Verified offline conversion and undo. Site toggle across reloads pending. |
| Password and rich editable fields | Left both fields untouched. | Pending. |
| Facebook and Instagram messages | Confirmed in authenticated chats in Chrome by the reporter. Edge pending. | Confirmed in authenticated chats with the regular Firefox package by the reporter. |
| Telegram Web | The composer of Telegram Web A is a Tiptap/ProseMirror editor, which 1.1.0 skipped. 1.2.0 supports it. Confirmed in the signed-in Telegram composer in Chrome by the reporter on 2026-12-16; Edge pending. | Confirmed by the reporter on 2026-12-16 with the temporary 1.2.0 package in Firefox. |
| Google search box | Confirmed in Chrome by the reporter on 2026-12-16. Edge pending. | Confirmed by the reporter on 2026-12-16. |
| Gmail, WhatsApp Web, X and GitHub | Authenticated compose surfaces pending. | Authenticated compose surfaces pending. |

The table records prior extension checks, including the authenticated Facebook and Instagram results reported in [PR #45](https://github.com/www1saeed/negar/pull/45) and [issue #38](https://github.com/www1saeed/negar/issues/38). Re-run the matrix on the final release packages.

For the remaining site checks, use a disposable draft on each site and leave send or submit untouched. Convert a backward selection and then the whole draft from a collapsed caret. Test undo, redo, and a subsequent edit. Verify a disabled site leaves text alone, and record editor-specific limitations before claiming support.

## Distribution

The [store submission kit](../extension/store/README.md) lists the store ZIPs, Firefox source
archive, listing graphics, reviewer instructions and privacy URL. The
[release guide](RELEASING.md) puts those builds alongside desktop and web QA.
