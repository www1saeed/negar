# Editor performance

Results for [issue #40](https://github.com/www1saeed/negar/issues/40) against the original `main`
at `e090121`. Both runs used Chrome 159 on the same Windows machine and served production builds
locally. The desktop profile ran at normal CPU speed. The mobile profile used 4× CPU throttling
on the same machine and the same desktop editor layout. These timings describe CPU and editor cost
on the test machine.

| Median | Desktop before | Desktop after | 4× CPU before | 4× CPU after |
|---|---:|---:|---:|---:|
| Editor rendered after navigation | 527 ms | 337 ms | 3,336 ms | 2,293 ms |
| Engine module import | 56 ms | 55 ms | 105 ms | 101 ms |
| Dictionary and verb index setup | 80 ms | 42 ms | 569 ms | 279 ms |
| First conversion after index setup | 42 ms | 26 ms | 313 ms | 208 ms |
| Retained JS heap after the first conversion | 5.9 MiB | 5.7 MiB | 5.9 MiB | 5.7 MiB |
| Edit, 100 words | 10.9 ms | 3.2 ms | 84.8 ms | 34.0 ms |
| Edit, 1,000 words | 39.9 ms | 3.0 ms | 371.9 ms | 31.2 ms |
| Edit, 10,000 words | 348.2 ms | 7.9 ms | 3,821.2 ms | 58.3 ms |

| Artifact | Raw before → after | Gzip before → after |
|---|---:|---:|
| Production web JS | 872.4 → 816.6 kB | 301.8 → 283.1 kB |
| Standalone desktop HTML | 1,033.9 → 978.1 kB | 407.9 → 388.9 kB |

The editor now reuses the converted segments for unchanged lines. Newlines delimit all supported
word context. Inline backtick literals preserve line reuse. The editor uses the whole-text
tokenizer when a backtick literal spans a newline. A single-line input is converted as one line.
The underlying context scan now uses the adjacent token's index directly, avoiding a scan from
the start for each word.

An empty editor opens without building a dictionary index. Conversion builds the index when it
finds a Pinglish word and can return complete candidates on that first edit. Word pairs remain in
the app bundle and are decoded on demand from packed data. The PWA can precache the same assets it
uses online, and the standalone build keeps the complete engine inside its one HTML file.

## Reproduce the comparison

From the repository root with Node 24, npm and Chrome or Chromium installed:

```sh
npm ci
npm run build
npm run bench:performance
npm run bench:performance -- --offline-check
npm run test:coverage
```

Set `NEGAR_CHROME` to the browser executable if the script cannot find it. For the baseline,
use `abe1b18`, which adds the benchmark before the engine changes, or copy
`bench/performance.mjs` and `bench/performance-engine.ts` into a checkout of `e090121` and run
the script with `node bench/performance.mjs` following the build. Vite development mode serves
unoptimized sources, so use the production build for both measurements.

The script records UTF-8 bytes and Node gzip sizes from the built artifacts. It uses five fresh
engine-page loads per profile to measure module import, explicit dictionary and verb index
construction, and the first mixed-text conversion, which can build the pair index. It collects
garbage before reading retained JavaScript heap size. The editor measurements use three
navigations and seven edits per input size. Each test selects a mixed, multiline sample of the
specified length and changes one character near the start. Edit time includes the synchronous
React update and DOM writes. Browser paint and user input latency are outside that measurement.

The corpus comparison produced identical results for all 580 cases. All 529 tests passed.
`npm run test:coverage` reported 98.94% line coverage and 92.85% branch coverage for the
engine, including override synchronization, and the corrections store. The HTML report
opens from `coverage/index.html`. The offline check
loads a precached web route with networking disabled and exercises conversion from the
single desktop file. Both checks use the built-in dictionary and pair data.

## 1.2.0 check against 1.1.0

Release plan #50, step 4. Both versions were measured on 14 December 2026 on the same Windows
machine with Chrome 159, using production builds and the same `bench/performance.mjs` runs:
`v1.1.0` in a temporary worktree and `main` at `d1d9550`. Medians. Times measured with 4× CPU
throttling vary by several percent between runs; one run of `main` gave a 3,236 ms editor
start, and the repeated run gave the value below.

| Median | Desktop 1.1.0 | Desktop `d1d9550` | 4× CPU 1.1.0 | 4× CPU `d1d9550` |
|---|---:|---:|---:|---:|
| Editor rendered after navigation | 357 ms | 322 ms | 2,621 ms | 2,691 ms |
| Engine module import | 53 ms | 57 ms | 120 ms | 124 ms |
| Dictionary and verb index setup | 43 ms | 44 ms | 373 ms | 329 ms |
| First conversion after index setup | 28 ms | 29 ms | 280 ms | 305 ms |
| Leipzig word pairs, loaded after startup | – | 54 ms | – | 254 ms |
| Retained JS heap after the first conversion | 5.7 MiB | 5.7 MiB | 5.7 MiB | 5.7 MiB |
| Retained JS heap with Leipzig pairs | – | 5.9 MiB | – | 5.9 MiB |
| Edit, 100 words | 3.4 ms | 3.5 ms | 41.5 ms | 41.3 ms |
| Edit, 1,000 words | 3.2 ms | 2.8 ms | 36.4 ms | 34.8 ms |
| Edit, 10,000 words | 8.1 ms | 7.5 ms | 67.0 ms | 66.0 ms |

| Artifact | Raw 1.1.0 → `d1d9550` | Gzip 1.1.0 → `d1d9550` |
|---|---|---|
| Production web JS, main chunk | 821.6 → 831.4 kB | 284.2 → 287.7 kB |
| Production web JS, Leipzig pairs chunk (loaded after startup) | – → 201.5 kB | – → 131.2 kB |
| Standalone desktop HTML | 983.1 → 1,187.6 kB | 390.5 → 524.3 kB |

`npm run bench:performance -- --offline-check` passed: offline PWA navigation and conversion in
the standalone file.

Startup, conversion, edit times and retained heap stay at the 1.1.0 level within run-to-run
variation. The main web chunk grows by 3.4 kB gzip. The Leipzig word pairs (#37, #51) add a
separate 131 kB gzip chunk that the web app loads after startup. The standalone desktop file
has to contain everything, so it grows by 134 kB gzip (+34 %). This is the one result above the
1.1.0 baseline.

**Decision for 1.2.0:** the larger desktop file is accepted. The file is downloaded once and
works offline, the Leipzig pairs measurably improve conversion, and startup, conversion, edit
times and memory stay at the 1.1.0 level. The release report lists this as an accepted
deviation from the bundle baseline.

