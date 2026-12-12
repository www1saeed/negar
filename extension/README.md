# Negar for Chrome and Edge

Run `npm ci` and `npm run build:extension`. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge, turn on developer mode, and choose **Load unpacked**. Select `dist-extension/unpacked`. The distributable ZIP is `dist-extension/negar-extension.zip`.

- Right-click in a text field and choose **Negar → Convert Finglish to Persian**. Negar converts the selection or the whole field if there is no selection. **Alt+Shift+Y** (**Control+Shift+Y** on Mac) is also available.
- Choose **Negar → Open Persian keyboard** from the field's context menu to type directly into it, including when it is empty. The Persian comma and question mark are on the letters layer. Period and exclamation mark are on the symbols layer. Use the browser's regular Undo command for edits to the field.
- Place the caret on a converted word to see alternative spellings beneath the field. Click a suggestion, including the original Finglish spelling, to apply and remember it. Press **Alt+Down** to move keyboard focus to the suggestions and **Escape** to close them.
- Enter your own spelling in **Custom word correction**, or open **Persian keyboard** next to it. Select **Learn** to apply and remember the draft. Enable **Use as word stem** if the correction should also apply to related words. **Automatic** restores the engine's spelling and removes learned entries for that word.
- Click the Negar toolbar button or press **Alt+Shift+O** (**Control+Shift+O** on Mac) to enable or disable conversion for the current site. New sites are enabled on demand. **OFF** indicates that conversion has been disabled for that site.
- If a shortcut conflicts with your system or browser, assign a different shortcut at `chrome://extensions/shortcuts` or `edge://extensions/shortcuts`.

The extension supports standard text inputs, textareas and simple text-only editable regions in the top frame of HTTP and HTTPS pages. Passwords, read-only controls and complex editors are skipped. The page keeps its own text direction.

Negar converts text locally in the extension's service worker. The extension stores only the corrections you confirm, with their word context, and the origins you disable. Full field text stays in memory. Learning belongs to the extension's browser profile and is independent of the Negar app's learned entries. Undo restores text in the field. Use **Automatic** to forget a learned entry. The extension uses the browser's context-menu permission for its two commands and receives temporary access to the active tab when invoked. It contains no analytics or network code.
