# Negar review instructions

For Negar 1.3.1, try `in chie dige?` in a test field after disconnecting. Expect **این چیه دیگه؟** with default settings and no saved corrections. Confirm a different spelling, check it after reload and clear the test correction. Both language tables run inside the extension.

Use the [Negar extension demo](https://negar.1irani.com/extension-review.html) once it is deployed. The demo has two ordinary textareas and requires no account. To run it locally from the full repository, serve the public directory and open `http://127.0.0.1:8000/extension-review.html`:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

The extension follows the browser language in Persian, German and English. These steps use the English labels, so review in an English browser profile.

Once Negar is installed and enabled on the test site, check the following in a fresh browser profile.

1. **Context menu and conversion.** Right-click the first field and choose **Negar → Convert Finglish to Persian**. The example `salam, emruz chetori?` becomes `سلام، امروز چطوری؟`. When text is selected, the command converts that selection. With a collapsed selection, it converts the whole field.
2. **Suggestions and undo.** Place the caret on `سلام`. Choose the original `salam` spelling in the suggestions panel. The rest of the draft stays as it was. Press **Ctrl+Z** on Windows or **Command+Z** on Mac to undo the edit in the field.
3. **Learn and reset.** Reload the demo and convert the first field again. Put the caret at the start of the field and click **Automatic** to clear the spelling choice from the previous test. Enter `درود` in **Custom word correction** and click **Learn**. Reload the page and convert the same example again. The spelling `درود` appears in the same context. Click **Automatic** for that word to restore the engine spelling and forget the correction.
4. **Persian keyboard.** Right-click the empty second field and choose **Negar → Open Persian keyboard**. Click letters to type into the field. The letters layer offers `،` and `؟`. Use **۱۲۳** for symbols, including `.` and `!`. Try the half-space key and Backspace, then undo an edit. **Persian keyboard** in the suggestions panel edits the correction draft, and **Learn** applies it.
5. **Offline and site toggle.** Load the demo, take the browser offline, and repeat the conversion. Click the extension’s toolbar button and choose **Turn off for this site**. Its badge reads **OFF**, and the conversion command leaves the test field alone and shows a short notice. On reload, the setting still applies. The badge stays visible when the browser still grants access to the tab URL. Choose **Turn on for this site** in the popup to re-enable it.

The temporary Firefox installation procedure and Chromium development installation are in the [extension README](../README.md).
