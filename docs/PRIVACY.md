# Privacy and offline operation

## Local language models in Negar 1.4.0

The application bundles a fixed dialogue table and compressed V5 Minimal. Conversion needs no external model service. Confirming a correction updates local preferences. It does not retrain either table. Clearing site or extension storage can erase those preferences. The [model review](MODEL_RIGHTS.md) explains what the shipped data retains.

## Network and storage

Negar converts text on the device. It uses no remote conversion service or account. The
website needs ordinary requests for page files during its first online visit and for updates.
The website loads Google Tag Manager for site analytics. The converter processes text and
corrections locally. The standalone desktop HTML and the browser extension do not load
the website's analytics scripts.

## What stays in the browser

| Surface | Local storage and scope |
|---|---|
| Website and installed PWA | Browser `localStorage` on the same origin and profile holds settings, separate Pinglish and Persian keyboard drafts, and learned corrections. The PWA's Cache Storage holds application files. |
| Desktop `negar.html` | The same settings, draft, and correction keys are used through the browser's `file:` storage when available. Moving the file or changing browsers can change its storage scope. When access to `localStorage` fails, the app keeps data in memory for the session. |
| Extension | `storage.local` holds origins you disable and corrections you confirm. Corrections can include neighboring word keys and metadata such as time and the word-stem flag. Full field text stays in memory during the operation and moves within the browser between the tab adapter and the background script. |

The app's keys are `pinglish.settings.v1`, `pinglish.draft.v1`, `pinglish.draft-fa.v1`,
`pinglish.draft-choices.v1` (the Pinglish draft with the spellings chosen in it),
and `pinglish.corrections.v1`. There is no synchronization between different profiles or
between the extension and the app. In the app, use **Settings → Corrections** to view, erase
or export learned entries. Clear each editor mode to remove its draft, or clear the site's
browser data to remove its configuration, drafts, corrections and offline files together.
In the extension, **Automatic** forgets a word's learned entries. The extension's
[public privacy notice](https://negar.1irani.com/extension-privacy.html) describes its
permissions and storage controls.

## Offline behavior

Wait for **Ready offline** after the first web visit. The service worker precaches a coherent
version of the pages and static assets, including the engine data and fonts. It checks for
updates online and uses cached pages when the network is unavailable. The standalone HTML
contains the full app and starts via `file:` without a service worker. The extension contains
the full engine and can edit a supported field on a page already open offline. The host site
still controls how it handles its own drafts, saves and send actions.
