# Editor performance

## Negar 1.3.1

The [release evaluation](../bench/release-1.3.1.md#performance) records 443.20 ms
to convert 500 inputs after the last tuning round, compared with 450.23 ms
before that round. Each value is the median of 80 local Node runs. These are
conversion timings. The browser startup and editing figures below are historical.

## 1.3.0 reference run at f5e4de0

The [release verification](../bench/release-1.3.md) records the updated package sizes and timings after the documentation changes.

[Reference run and package hashes](https://github.com/www1saeed/negar/issues/85#issuecomment-7954945297) on Windows with Chrome 159.0.8154.112. The first conversion follows module and index setup. Edit times cover a single character in multiline text, including synchronous DOM work and excluding paint. The budget run used five setups and 21 edits per length across three sessions. Limits apply to unrounded medians.

| 4× CPU slowdown | Median | Limit |
|---|---:|---:|
| First conversion | 365.5 ms | 450 ms |
| Edit in 1,000 words | 29.6 ms | 50 ms |
| Edit in 10,000 words | 51.7 ms | 80 ms |
| JS heap after loading pairs and collecting garbage | 7.61 MiB | 10 MiB |

Additional bytes over the dialogue build were 393,480 of 500,000 allowed for desktop and 189,290 of 200,000 for each ZIP. A separate normal-speed desktop run measured 57.8 ms for first conversion and 7.6 ms per edit in 10,000 words. On a [physical Android phone](../DEVELOPMENT.md#mobile-editor-measurements-83), Chrome took 206.3 ms to editor readiness and 116.5 ms for the first 63 words. Its approximate 33.5 MiB browser heap includes editor activity without forced collection. It cannot be used to judge the isolated engine limit.

Run with Node 24, Chrome and both model overrides unset from the repository root.

```sh
npm ci
npm run build
npm run build:extension
npm run bench:performance -- --offline-check
npm run bench:performance
npm run bench:budgets
```

Use `npm run bench:budgets -- --size-only` for the portable size checks. The command rebuilds both variants, verifies the measured files and rejects stale artifacts. See the [experiment report](RESEARCH.md) for the cost of the first conversion and rejected optimizations.

## Earlier editor optimization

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
machine with Chrome 159, using production builds and the same `bench/performance.mjs`:
`v1.1.0` in a temporary worktree and `main` at `d1d9550`. Each version ran three times,
alternating (1.1.0, main, 1.1.0, main, …). Each run already reports medians of its page loads
and edits; the table gives the median of the three run medians, with all three runs in
brackets. Two earlier single runs of `main` (4× CPU editor start 3,236 and 2,691 ms) are not
used, because 1.1.0 was not sampled the same way then.

| Median of 3 runs | Desktop 1.1.0 | Desktop `d1d9550` | 4× CPU 1.1.0 | 4× CPU `d1d9550` |
|---|---:|---:|---:|---:|
| Editor rendered after navigation | 320 ms (283–344) | 317 ms (306–379) | 2,767 ms (2,724–3,038) | 2,846 ms (2,816–2,908) |
| Engine module import | 52 ms (51–54) | 56 ms (52–60) | 119 ms (110–122) | 127 ms (127–128) |
| Dictionary and verb index setup | 45 ms (43–46) | 46 ms (44–46) | 344 ms (342–356) | 347 ms (314–358) |
| First conversion after index setup | 27 ms (27–30) | 30 ms (29–31) | 277 ms (275–289) | 290 ms (290–299) |
| Retained JS heap after the first conversion | 5.7 MiB | 5.7 MiB | 5.7 MiB | 5.7 MiB |
| Edit, 100 words | 3.7 ms | 3.8 ms | 43.7 ms | 44.0 ms |
| Edit, 1,000 words | 3.2 ms | 3.4 ms | 36.5 ms | 37.8 ms |
| Edit, 10,000 words | 7.4 ms | 7.5 ms | 68.5 ms | 69.9 ms |

The Leipzig word pairs load after startup in about 55 ms on desktop and 235–255 ms with 4× CPU,
and raise the retained heap to 5.9 MiB.

| Artifact | Raw 1.1.0 → `d1d9550` | Gzip 1.1.0 → `d1d9550` |
|---|---|---|
| Production web JS, main chunk (needed to start) | 821.6 → 831.4 kB | 284.2 → 287.7 kB |
| Production web JS, Leipzig pairs chunk (loaded after startup, precached) | – → 201.5 kB | – → 131.2 kB |
| Production web JS, first-party chunks in total | 821.6 → 1,032.9 kB | 284.2 → 418.9 kB |
| Standalone desktop HTML | 983.1 → 1,187.6 kB | 390.5 → 524.3 kB |

`npm run bench:performance -- --offline-check` passed: offline PWA navigation and conversion in
the standalone file.

What the measurements show:

- **Web editor timings** stay close to 1.1.0. With 4× CPU, `main` is consistently a few percent
  slower: editor start +3 %, module import +7 %, first conversion +5 %, edits +1–4 %. On
  desktop the differences are a few milliseconds.
- **First-party bundle size** is above the 1.1.0 baseline in two places. The built web JS
  chunks grow by 134.7 kB gzip (+47 %); the main chunk needed to start the editor grows by
  3.5 kB, and the app imports the Leipzig chunk after mounting and the PWA precaches it. The
  standalone desktop file grows by 133.8 kB gzip (+34 %). These are sizes of Negar's own build
  output, not the full transfer of a first visit: the measured `d1d9550` web pages also load
  the external Google Tag Manager script (`3e12d20`), which `bench/performance.mjs` does not
  count and which can load further scripts.
- **Not measured:** the timing runs open the web editor (`/en/`). The standalone desktop file is
  only opened by the offline check, which verifies conversion but records no startup or edit
  times. These results do not show how the larger inlined file affects desktop startup.

**Decision for 1.2.0:** three deviations from the 1.1.0 baseline are accepted:

- the larger standalone desktop file (+34 % gzip), which is downloaded once and works offline;
- the larger first-party web JS (+47 % gzip across all chunks; the main chunk grows by 3.5 kB,
  the Leipzig chunk loads after startup and is precached);
- the small slowdown with 4× CPU (editor start +3 %, module import +7 %, first conversion
  +5 %, edits +1–4 %).

The full first-visit transfer, including external scripts such as Google Tag Manager, was not
measured and is not part of this decision.

The Leipzig pairs and the 1.2.0 conversion rules measurably improve conversion. The release
report lists these deviations and notes that standalone startup was not timed.
