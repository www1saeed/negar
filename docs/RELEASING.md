# Release and QA

Use Node.js 24 and `npm ci`, as the GitHub Actions workflows do. Run the checks below on the
release source revision and record the revision, browser versions, results and any pending
coverage in the release PR. Keep release publication and browser store submissions separate
from the preparation and QA work.

## Prepare the release revision

1. Check the version in `package.json` and the lockfile before bumping.
   The app and `extension/manifest.json` both carry 1.3.0. Release tags are named
   `v<version>`.
2. Move the relevant `[Unreleased]` entries in [CHANGELOG.md](../CHANGELOG.md) to a dated
   release section, leaving an `[Unreleased]` heading for subsequent changes.
3. Generate and commit the versioned JSON and Markdown reports once, after the
   version bump. For 1.3.0 these are already archived at
   [bench/results](../bench/results/v1.3.0.md) from application revision `186f2c2`.
   Repeat QA in the ignored `bench/local/` directory. Review regressions against
   1.2.1 and compare the entire new report with the archive, allowing only the
   engine commit ID to differ.

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run build:extension
npm run bench:budgets
npm run bench:performance
npm run bench -- --label v1.3.0 --out bench/local/verify-1.3.0.json --compare bench/results/v1.2.1.json --max-exact-drop 0 --max-cer-increase 0
node -e "const a = require('./bench/results/v1.3.0.json'), b = require('./bench/local/verify-1.3.0.json'); b.engine.commit = a.engine.commit; require('node:assert/strict').deepEqual(b, a)"
npm run bench:performance -- --offline-check
npm run build:extension -- --out-dir dist-extension/release-1.3.0
node extension/store/archive-source.mjs --out-dir dist-extension/release-1.3.0
```

The [benchmark guide](BENCHMARK.md) explains the metrics and how to interpret the difference.
The [performance guide](PERFORMANCE.md) covers the separate browser performance measurement.

Use standard settings with model overrides unset. The budget check requires the default output paths. Compare the staged ZIPs byte for byte with those outputs. The extension includes its README. Recompute file sizes and SHA-256 digests after documentation changes before approving packages. Check the [release report](../bench/release-1.3.md), [model notices](MODEL_RIGHTS.md) and [rollback plan](../bench/release-1.3.md#rollback). Obtain explicit approval for tagging, publication and store submissions separately.

## Manual smoke matrix

| Artifact | Check on the release revision |
|---|---|
| Desktop HTML | Open `dist/index.html` via `file:` with network disabled. Convert `daste rast`, check suggestions, make a manual correction, then reopen the file to check local persistence. |
| Web/PWA | Serve the production build with `npm run preview`. Open a localized route, wait for **Ready offline**, install, close the app and browser, disable networking, then launch the installed app again. Convert text and verify an existing correction. Test the Update action when a new service-worker version is available. |
| Phone layout | Test on Android Chrome or iOS Safari. Open the device keyboard in Pinglish mode and make sure fields and suggestions remain reachable. Switch to the Persian keyboard mode and check letters, punctuation, half-space, backspace and scrolling. Test RTL and an LTR interface. |
| Extension | Load the matching artifacts in Chrome, Edge and Firefox. Check selection and whole-field conversion, both right-click commands, the toolbar popup with its site switch, **About Negar** on the toolbar button, word suggestions, contextual or stem learning after reload, native undo and disabled-site behavior. Cover a textarea, simple `contenteditable`, and disposable Facebook and Instagram drafts where accounts are available. See the [extension checks](EXTENSION.md#browser-checks). |

## Publish and verify

- **Public version labels** — use the product name and version on public pages.
  Check every language, including chart legends, tooltips and tables. Keep internal
  build labels out of public release documentation.
- **Changelog** — use the published tag in both comparison links and the actual
  publication date in the version heading. Remove temporary status notes.
- **GitHub release** — from the approved release revision build with `npm run build`, rename a
  copy of `dist/index.html` to **`negar.html`**, and attach it to the matching GitHub release.
  Start with a draft and verify the download by opening it via `file:`. Publish the release
  when the QA record and release notes are ready. The downloadable desktop release is an
  explicit upload. The Pages workflow does not create it.
- **GitHub Pages** — pushes to `main` trigger [the Pages workflow](../.github/workflows/pages.yml),
  which tests, builds and deploys `dist-web/`. The workflow shows the desktop download when the
  matching published release has a `negar.html` asset. If the asset goes live after the merge
  deployment, rerun the Pages workflow on `main`. Confirm the live app, locale routes,
  `sw.js`, and the [extension privacy page](https://negar.1irani.com/extension-privacy.html).
- **Extension stores** — submit the verified packages from `dist-extension/release-1.3.0/`.
  Use `negar-extension.zip` for Chrome and Edge, and `negar-firefox.zip` with
  `negar-firefox-source.zip` for Firefox. Use the
  [store submission kit](../extension/store/README.md) for listing assets and reviewer
  instructions. The kit's standalone build example is for preparing packages outside
  this release checklist.

CI checks the PR and uploads both browser ZIPs and the standalone build. The Pages workflow
checks the deployed web build separately. Record the CI and Pages links when available.

## 1.2.0 release QA record

The release revision is the `release-1.2.0` branch after the version bump (`9a1365b`) and the
committed benchmark reports. Local checks on Windows with Node.js 24 on 2026-12-16:

| Check | Result |
|---|---|
| Tests, type-check and production builds | 771 tests passed. Type-check and the web build passed. Both extension packages and the Firefox source archive were built into `dist-extension/release-1.2.0/`; both manifests carry 1.2.0, the four 1.1.0 permissions and `homepage_url`. |
| [Benchmark](BENCHMARK.md#v120-final-report) | 580 common items compared with v1.1.0: 32 improvements, no regressions, exact match 91.9 % → 97.2 %. Dataset 1.1.0 adds 92 items at 81.5 %. |
| [Performance](PERFORMANCE.md#120-check-against-110) | Checked against 1.1.0 before the bump. Three deviations are accepted there. `npm run bench:performance -- --offline-check` passed for the PWA navigation and the standalone file. |

| [Extension matrix](EXTENSION.md#browser-checks) | The release packages passed the local fixture matrix in Chrome 159, Edge 159 and Firefox 153: inputs, textarea, multiline `contenteditable`, React, Lexical and the new ProseMirror composer, suggestions and learning, keyboard, undo, site toggle and offline. The Negar link in the suggestions and the keyboard was checked in all three. In Chrome and Edge the new toolbar popup reported the site state, turned the site off and on, a command on the disabled site showed the notice and left the text alone, and conversion worked again after re-enabling. |

Open release gates: CI on the release PR; the toolbar popup opened by a real click in Edge (Chrome
and Firefox confirmed by the reporter), plus **About Negar** on the toolbar button's menu; the signed-in compose surfaces in the
[extension matrix](EXTENSION.md#browser-checks) (Telegram Web and the Google search box are
confirmed in Chrome and Firefox by the reporter; Edge and the other sites are open); a physical phone
pass; and the signed store packages. Record the results here before publishing.

## 1.1.0 candidate QA record

The candidate uses the pre-bump source from `fef7d82` with the documentation and packaging
updates for [issue #41](https://github.com/www1saeed/negar/issues/41). Local checks on Windows
with Node.js 24 on 2026-12-13:

| Check | Result |
|---|---|
| Tests, type-check and production builds | 529 tests passed. Web, standalone and both extension builds completed. |
| [Benchmark](BENCHMARK.md#110-release-candidate) | 580 items compared with v1.0.0. Exact match rose from 84.8% to 91.9%. No regressions in the comparison. The documentation and packaging updates produced identical item results. |
| Installed PWA and standalone HTML | Chrome 159 opened the installed PWA in standalone mode with its local HTTP server stopped. Conversion worked from the precache. The single HTML file also converted offline via `file:`. |
| Phone layout | Chromium emulation at 390 px exercised the compact keyboard in English and Persian, including letters, half-space, punctuation and Backspace. |
| Browser extension | Chrome 159 and Edge 159 verified the local text, React and Lexical fixtures, suggestions, learning, keyboard and undo. Firefox 153 verified both native menu commands on local fields, including Lexical, and exercised learning, the keyboard and offline undo. |
| Firefox source archive | An offline rebuild after extracting the archive produced a byte-identical Firefox ZIP. |

CI for the release revision, a physical phone pass, and the final signed store package checks
remain release gates. The authenticated Chrome and Firefox chat checks in the
[extension matrix](EXTENSION.md#browser-checks) are from the earlier extension PR.
