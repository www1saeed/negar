# Negar store submission kit

For Negar 1.4.0, leave model overrides unset for both packaging commands. Verify the ZIP manifests, project LICENSE and all five data notices against the release checkout. Generate the Firefox source ZIP from that same checkout. Match the downloaded packages to the [release checklist](../../docs/RELEASING.md) before submission.

Use the same Chromium ZIP for Chrome and Edge. The Firefox ZIP has its own manifest. Build from the same working tree or release revision before generating the source archive. A dedicated output directory keeps these files separate from any temporary add-on already loaded for development.

If you are following the [release checklist](../../docs/RELEASING.md#prepare-the-release-revision),
reuse the verified ZIPs from that release's output directory. In the table below, use that
directory in place of `dist-extension/store-ready`. The following commands are for preparing
a standalone store submission kit.

```sh
npm ci
npm run build:extension -- --out-dir dist-extension/store-ready
node extension/store/archive-source.mjs --out-dir dist-extension/store-ready
```

| Store | Upload package | Additional files |
|---|---|---|
| Chrome Web Store | `dist-extension/store-ready/negar-extension.zip` | [128×128 icon](../icon-128.png), screenshots, promotional images, privacy URL |
| Microsoft Edge Add-ons | `dist-extension/store-ready/negar-extension.zip` | [Square store logo](../icon-128.png), screenshots, privacy URL and review instructions |
| Firefox Add-ons | `dist-extension/store-ready/negar-firefox.zip` | `dist-extension/store-ready/negar-firefox-source.zip`, screenshots, privacy URL and review instructions |

Use `https://negar.1irani.com/extension-privacy.html` once deployed, and confirm the URL is publicly reachable before entering it in the dashboards. The [privacy page source](../../public/extension-privacy.html) and [review instructions](REVIEW.md) are ready to review locally. The Mozilla archive includes the [build instructions](AMO-BUILD.md) as its root README.

The package contains `_locales` for Persian, English and German. The stores read the name and short summary for each language from it. Check which listing languages each dashboard then expects. Screenshots are prepared for all three languages, the long description only in English.

## English listing

**Name** — Negar – Finglish to Persian

**Short description** — Convert Finglish to Persian in website text fields. Use word suggestions and a Persian keyboard, fully offline.

**Description**

Negar converts Persian written in Latin letters (Finglish or Pinglish) to Persian script directly in supported website text fields. Right-click a field and choose **Convert Finglish to Persian** to convert the selection or the whole field. Use the suggestions panel to choose a different spelling or teach Negar a word. Open the **Persian keyboard** from the context menu to type in Persian, even in an empty field.

Negar supports standard text inputs, textareas, and simple editable regions. Use the browser’s native Undo to restore an edit, or turn Negar off for an individual website from the toolbar. Conversion runs on your device. Confirmed corrections and disabled sites are saved in your local browser profile.

**Support** — [Negar on GitHub](https://github.com/www1saeed/negar/issues)

## Permission explanations

| Permission | Explanation for the reviewer |
|---|---|
| `activeTab` | Accesses the current tab temporarily after the user invokes a Negar command. |
| `scripting` | Loads the conversion or keyboard adapter into the current tab and applies edits to the focused field. Shows a short notice in the tab when Negar is off for the site. |
| `contextMenus` | Adds conversion and Persian keyboard commands to the context menu for editable fields, and an **About Negar** entry to the toolbar button's menu that opens negar.1irani.com in a new tab. |
| `storage` | Stores confirmed spelling corrections and disabled site origins in the extension’s local browser storage. |

The extension bundles its code and dictionaries. It does not collect analytics, transmit user text, or load remote code. Firefox declares `data_collection_permissions.required: ["none"]` for the add-on.

## Screenshots and promotional images

| Language | Screenshots (1280×800) | Small tile | Marquee |
|---|---|---|---|
| Persian | [1](screenshots/fa/01-conversion-and-suggestions.png) · [2](screenshots/fa/02-correction-keyboard.png) · [3](screenshots/fa/03-typing-with-the-persian-keyboard.png) | [440×280](promo/fa/small-tile-440x280.png) | [1400×560](promo/fa/marquee-1400x560.png) |
| English | [1](screenshots/en/01-conversion-and-suggestions.png) · [2](screenshots/en/02-correction-keyboard.png) · [3](screenshots/en/03-typing-with-the-persian-keyboard.png) | [440×280](promo/en/small-tile-440x280.png) | [1400×560](promo/en/marquee-1400x560.png) |
| German | [1](screenshots/de/01-conversion-and-suggestions.png) · [2](screenshots/de/02-correction-keyboard.png) · [3](screenshots/de/03-typing-with-the-persian-keyboard.png) | [440×280](promo/de/small-tile-440x280.png) | [1400×560](promo/de/marquee-1400x560.png) |

The screenshots show the installed extension in each browser language on a translated copy of the reviewer demo page:

1. Conversion and word suggestions
2. Persian keyboard for a word correction
3. Persian keyboard in a website field

The Chrome Web Store takes screenshots for each listing language, but only one small tile and one marquee for all languages. Use the English pair there.

Regenerate all images after a visible change to the extension. The script needs Edge or Chrome:

```sh
npm run build:extension
npm run store-images
```

[Chrome listing image rules](https://developer.chrome.com/docs/webstore/images) · [Edge submission guide](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension) · [Firefox source submission](https://extensionworkshop.com/documentation/publish/source-code-submission/)
