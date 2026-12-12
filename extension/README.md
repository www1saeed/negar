# Negar for Chrome, Edge and Firefox

Run `npm ci` and `npm run build:extension`.

- **Chrome or Edge** — Open `chrome://extensions` or `edge://extensions`, turn on developer mode, and choose **Load unpacked**. Select `dist-extension/unpacked`. The package is `dist-extension/negar-extension.zip`.
- **Firefox** — Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist-extension/negar-firefox.zip`. Firefox removes the temporary add-on when it restarts. A regular installation requires Mozilla signing. [Firefox temporary installation](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

- Right-click in a text field and choose **Negar → Convert Finglish to Persian**. Negar converts the selection or the whole field if there is no selection. **Alt+Shift+Y** (**Control+Shift+Y** on Mac) is also available.
- Choose **Negar → Open Persian keyboard** from the field's context menu to type directly into it, including when it is empty. The Persian comma and question mark are on the letters layer. Period and exclamation mark are on the symbols layer. Use the browser's regular Undo command for edits to the field.
- Place the caret on a converted word to see alternative spellings beneath the field. Click a suggestion, including the original Finglish spelling, to apply and remember it. Press **Alt+Down** to move keyboard focus to the suggestions and **Escape** to close them.
- Enter your own spelling in **Custom word correction**, or open **Persian keyboard** next to it. Select **Learn** to apply and remember the draft. Enable **Use as word stem** if the correction should also apply to related words. **Automatic** restores the engine's spelling and removes learned entries for that word.
- Click the Negar toolbar button or press **Alt+Shift+O** (**Control+Shift+O** on Mac) to enable or disable conversion for the current site. New sites are enabled on demand. For tabs whose URL the browser shares with Negar, **OFF** marks a disabled site. Firefox may hide the URL after a reload and clear the badge while the setting still applies.
- If a shortcut conflicts with your system or browser, assign a different shortcut at `chrome://extensions/shortcuts`, `edge://extensions/shortcuts`, or under **Manage Extension Shortcuts** in Firefox's `about:addons`.

The extension supports text, search, URL and telephone inputs, textareas, and simple text-only editable regions in the top frame of HTTP and HTTPS pages. This includes plain-text Lexical message composers. Password and read-only fields, rich formatting, and embedded content are skipped. Email inputs do not expose the caret and selection API used by Negar. The page keeps its own text direction.

Negar converts text locally in the extension's background script. The extension stores only the corrections you confirm, with their word context, and the origins you disable. Full field text stays in memory. Learning belongs to the extension's browser profile and is independent of the Negar app's learned entries. Undo restores text in the field. Use **Automatic** to forget a learned entry. The extension uses the browser's context-menu permission for its two commands and receives temporary access to the active tab when invoked. It contains no analytics or network code.
