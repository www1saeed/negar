# Browser extension feasibility study

## Decision

**Go for an on-demand Manifest V3 extension for Chrome, Edge, and Firefox.** On an enabled site, the context menu or shortcut converts the selection in the focused field. With a collapsed selection, it converts the whole field. This gives the engine sentence context and lets the user trigger one undoable edit at a time.

A toolbar control and a separate shortcut toggle availability for the current site. New sites are available on demand. A local list of disabled origins takes precedence over conversion. The extension adds no page-level typing listener. The two commands apply to the active tab and are configurable in the browser. The suggested key bindings must be checked for conflicts, including on macOS and under Persian keyboard layouts. [Chrome commands API](https://developer.chrome.com/docs/extensions/reference/api/commands)

| Interaction | Trade-off |
|---|---|
| Convert on space or punctuation | Fast for continuous typing. It has less context for each conversion and must handle IME composition, ordinary English typing, repeated edits, and undo on every supported editor. Automatic activation across websites would require persistent access. |
| Convert on shortcut | Retains context within the selection or field and only edits on request. The shortcut must be discoverable and the field focused. **Chosen for the prototype.** |
| Open a small editor near the field | Allows preview and correction before insertion. It adds focus, positioning, accessibility, and another editing surface to maintain. |

## Engine and startup

A temporary Vite library build imported only `pinglishToPersian` from `src/engine/index.ts`. It produced one self-contained IIFE without changes to the engine. The source dictionary was 393,381 bytes. The minified engine was **532,033 bytes**, or **194,980 bytes gzip**. These measurements exclude the extension adapter and license notices.

Across 15 fresh Node 24 VM contexts, median script evaluation was **4.9 ms**, first conversion **134.4 ms**, and repeat conversion of the same short sentence **0.23 ms**. All runs produced the expected Persian output. This is a local engine measurement. Browser injection, worker startup, and messaging still need separate timings.

- **Per-page content script**: one bundle and no messaging, but each injected document initializes its own dictionary. On-demand injection avoids the cost on unused pages. A persistent content script would pay the cost again on navigation.
- **MV3 service worker**: a small injected adapter owns the selection and native edit. The worker bundles the engine and initializes its dictionary on the first conversion. Chrome can terminate the worker after inactivity, so the first conversion after a restart can be cold. Only settings persist across worker starts. [Extension service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
- **Offscreen document**: adds a permission, document lifecycle, and a message hop for an engine that already runs without the DOM. Reserve the DOM work for the adapter in the target document. [Chrome offscreen API](https://developer.chrome.com/docs/extensions/reference/api/offscreen)

The prototype uses the worker design. It sends only the selected text, or the field text when there is no selection, via extension messaging.

## Editing and compatibility

| Surface | Prototype behavior |
|---|---|
| Text `input` and `textarea` | Read the value and selection in text, search, URL and telephone inputs and textareas. Leave disabled, read-only, password, and sensitive autocomplete fields alone. |
| Plain `contenteditable` | Support `plaintext-only` and editable roots with plain text and browser-generated line breaks. Require both selection endpoints to be inside the same editable root. Leave widgets, embeds, nested editors, and unsupported markup untouched. |
| Plain Lexical message composers | Support plain text and paragraph breaks through the editor's `beforeinput` handler. Lexical updates its draft and manages undo. Skip rich formatting and embedded content. |
| Facebook and Instagram messages, Gmail, WhatsApp Web, Telegram Web, X | Verify the actual compose surfaces and record unsupported modes. Editable markup alone is insufficient to establish compatibility. |
| Draft.js, ProseMirror and Slate | Their state can diverge from direct DOM mutations. Verify native input and undo in each supported editor. Leave structured editing surfaces out of the first release where there is no reliable browser editing path. |
| Canvas Google Docs, cross-origin frames, browser-internal pages | Graceful no-op in the prototype. Canvas content has no ordinary selection range to replace. Injection is limited to the top frame of eligible sites. |

Snapshot focus, text, selection, and selection direction before requesting conversion. Apply the result only when the target is still connected and the snapshot still matches. Leave composing controls and unchanged results alone. A stale response must not overwrite edits typed while the worker was starting.

Try `document.execCommand('insertText')` with the target range selected. It is deprecated, but it can preserve native edit history. A successful insertion normally places the caret at the end of the inserted text. For an explicit selection, reselect the converted span and retain selection direction where possible. For a collapsed caret within a whole-field conversion, define and test how the caret maps across length-changing edits. Preserve the start/end boundaries and use source spans from the engine where available. UTF-16 offsets and Persian ZWNJ need test coverage. [MDN execCommand](https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand)

A local headless Edge 159 probe replaced `salam` with `سلام` inside a text input, a textarea, and a plain editable div. Each insertion emitted a trusted `input` event, placed the caret after the replacement, and restored the original text with one native undo. See the browser checks below for subsequent tests with the installed extension.

`setRangeText` can set or preserve a text control's selection, but programmatic replacement and a synthesized `input` event cannot be assumed to provide native undo or update a framework's state. Use it in a comparison test. If the native edit is unsupported, the first release should restore the original selection and leave the text alone. Test React-controlled inputs by checking the application state after conversion, after undo, and after a subsequent re-render. [MDN setRangeText](https://developer.mozilla.org/en-US/docs/Web/API/HTMLTextAreaElement/setRangeText)

Keep the site's direction and alignment. Test Persian output in both LTR and RTL fields, including fields already using `dir="auto"`. Forcing `dir="auto"` during conversion would change the host page's layout and require tracking and restoring site state.

## Permissions and data

The extension requests `activeTab`, `scripting`, `storage`, and `contextMenus`. A keyboard command or a native context-menu selection grants temporary access to the active tab for injection. The conversion and keyboard adapters run in the isolated world. The extension uses no declared host permissions, preinstalled content scripts, remote code, or analytics. [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Chrome scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) · [Chrome context menus](https://developer.chrome.com/docs/extensions/reference/api/contextMenus)

Full field text stays in memory in the browser and moves only between the injected adapter and the extension worker for conversion. `storage.local` holds the disabled-origin list and corrections the user confirms. These entries contain the source word key, neighboring word keys where relevant, and the chosen spelling. The extension uses the app's correction store and context rules with its own local storage, separate from the website and desktop app.

## Build and installation

`npm run build:extension` type-checks and builds the background and injected field scripts through a dedicated Vite build. It creates `dist-extension/unpacked` for Chromium and produces `dist-extension/negar-extension.zip` and `dist-extension/negar-firefox.zip`. Both archives include the engine data licenses and a browser-specific `manifest.json` at the root. CI uploads both ZIPs alongside the desktop and web builds.

Chrome and Edge run the shared background bundle as a service worker. Firefox runs it as a nonpersistent background script declared under `background.scripts`. Both use the same local conversion, suggestions, correction storage, and field editor. [MDN background manifest](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background)

See the [extension README](../extension/README.md) for unpacked installation, the conversion and toolbar shortcuts, per-site settings, and privacy.

## Suggestions and learning

The worker returns the app engine's candidates with the word offsets in the converted text. The adapter displays only the word at the caret in a panel next to the field. Choosing a suggestion or confirming a custom spelling uses the same native editing path as the initial conversion. The choice is learned after the edit succeeds. Moving outside the converted selection or editing the field independently dismisses the panel.

Learning is explicit. Choosing a candidate or pressing **Learn** saves the word using the app's previous- and next-word rules. **Use as word stem** applies a spelling to related words. **Automatic** restores the engine's base form and forgets the learned entries for that key. Undo and redo affect the website's text history.

The editable-field context menu opens either conversion or a Persian keyboard next to the field. The standalone keyboard accepts an empty field and uses native edits at the caret or selection. The keyboard in the suggestions panel edits the correction draft before **Learn**. Both share the app's Persian character layout, including the digits and symbols layer and the half-space key.

## Browser checks

The jsdom tests exercise eligibility, backward selections, length limits, stale snapshots, and whole-field caret mapping. The loaded extension was also tested on local fixtures in Chrome 159.0.8154.58, Edge 159.0.4402.55, and Firefox 153.9.0 on Windows.

| Surface | Chrome and Edge | Firefox |
|---|---|---|
| Plain text input and textarea | Converted selection and whole field. Preserved backward selection, caret position, and RTL direction. Native undo and redo worked. | Converted selected and whole input text, preserved a backward selection, and verified native undo. |
| Plain multiline `contenteditable` | Converted across lines and restored the original text with native undo. | Converted across lines offline and verified native undo. |
| Local Lexical message composer | Converted plain-text and multiline drafts, learned a correction, typed into an empty composer and verified editor undo. | Opened both native menu commands. Converted multiline drafts, applied a correction that persisted after reload, used the virtual keyboard and Backspace, and verified editor undo. |
| React-controlled textarea | React state followed conversion and undo. A separate React re-render kept the converted value. | Pending. |
| Suggestions and learning | Applied candidates and custom corrections, including in multiline editable and React-controlled fields. Verified undo, reload persistence, offline contextual and stem learning, reset, and panel dismissal when the origin was disabled. | Applied a candidate and a custom correction, then verified reload persistence, reset, and native undo. |
| Native context menu and virtual keyboard | Opened both commands through the native menu. Typed into an empty textarea with native undo. Verified digits, half-space and backspace in the correction draft. | Opened both commands through the native menu. Typed letters, half-space and punctuation into an empty textarea and verified Backspace and undo. |
| Site toggle and offline | Toolbar action shortcut disabled conversion for the origin across reloads. A second origin stayed enabled. Conversion worked with the test page offline. | Verified offline conversion and undo. Site toggle across reloads pending. |
| Password and rich editable fields | Left both fields untouched. | Pending. |
| Facebook and Instagram messages | Confirmed in authenticated chats in Chrome by the reporter. Edge pending. | Authenticated compose surfaces pending. |
| Gmail, WhatsApp Web, Telegram Web, X and GitHub | Authenticated compose surfaces pending. | Authenticated compose surfaces pending. |

In one local run, the first shortcut took about 191 ms in Chrome and 254 ms in Edge, with the dictionary still cold. The next conversion took about 57 ms and 72 ms, respectively. These timings include browser automation and polling for the edit.

For the remaining site checks, use a disposable draft on each site and leave send or submit untouched. Convert a backward selection and then the whole draft from a collapsed caret. Test undo, redo, and a subsequent edit. Verify a disabled site leaves text alone, and record editor-specific limitations before claiming support.

## Distribution

Chrome Web Store requires developer registration and a separate review. Edge Add-ons uses Partner Center enrollment and certification. Firefox Add-ons reviews and signs the Firefox package and requires matching source code and build instructions for the bundled code. The [store submission kit](../extension/store/README.md) lists the artifacts, privacy page, and review instructions for each store. [Chrome registration](https://developer.chrome.com/docs/webstore/register) · [Edge publication](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension) · [Firefox signing](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/) · [Firefox source submission](https://extensionworkshop.com/documentation/publish/source-code-submission/)
