# Landing page SEO audit

Audit date is 13 December 2026. The public baseline was GitHub Pages at merge `1e9101e`. The proposed changes were checked on a local production build. [Issue #39](https://github.com/www1saeed/negar/issues/39)

## Search intent and indexability

| Page | Representative queries | Finding |
|---|---|---|
| `/fa/` | تبدیل فینگلیش به فارسی، تبدیل پینگلیش به فارسی، فینگلیش به فارسی | The Persian title and H1 already state the conversion direction. The revised description names both spellings. The Persian FAQ now explains the practical difference between the half-space in «کتاب‌ها» and the full space in «کتاب‌ها را». |
| `/en/` | Finglish to Persian, Pinglish to Persian, Finglish to Farsi | The title targets the converter. The introductory copy and FAQ explain Pinglish, Persian/Farsi, and conversion from Latin letters. |
| `/de/` | Finglish in Persisch umwandeln, Pinglish zu Farsi | The German title names the operation and the results are explained in German. |
| `/fr/` | convertir le finglish en persan, convertisseur pinglish farsi | The French title and visible text already answer the converter intent. |
| `/es/` | convertir finglish a persa, conversor pinglish a farsi | The Spanish title and visible text already answer the converter intent. |
| `/it/` | convertire il finglish in persiano, convertitore pinglish farsi | The Italian title and visible text already answer the converter intent. |

The seven public pages returned `200` with distinct titles, self-canonicals, and the same complete seven-entry `hreflang` set. The localized body content is readable without JavaScript and contains roughly 1,270–1,440 words per landing page in a simple whitespace count. There is enough translated material to keep the six self-canonical pages. The [localized-page guidelines](https://developers.google.com/search/docs/specialty/international/localized-versions) cover this use of alternatives.

`/fa` and `/en` redirected with `301` to the trailing-slash versions. A missing URL returned `404` and the error page included `noindex`. The sitemap returned `200` and included all seven canonical URLs. `robots.txt` returned `200`, referenced the sitemap and allowed crawling. Search Console coverage and query impressions still need an export from the verified property. The query list above describes intent and makes no ranking or traffic claim.

## Changes and local verification

| Check | Public baseline | Local production build with proposed changes |
|---|---|---|
| Brand link on each language page | 6 of 6 link to the current language page | 6 of 6, preserving the selected language. The root hub still links to all six language pages. |
| Per-question FAQ anchors | 0 of 11 per language | 11 stable anchors per language, with matching JSON-LD question IDs |
| `WebApplication.softwareVersion` and `downloadUrl` | Absent | The seven pages declare the build version. Once the matching GitHub release asset is published, the metadata and the six visible download links use its versioned URL. |
| Screenshot and Open Graph image | Both returned `200` | Same public assets and dimensions |

The desktop download URL returned `200` and downloaded the current `negar.html` release asset. Schema.org defines `softwareVersion`, `downloadUrl`, and `screenshot` for software applications. The renderer uses an `ImageObject` for the landing page’s primary image. All seven JSON-LD blocks parsed and 637 uses of types and properties matched the published Schema.org vocabulary. Render tests check the FAQ text and anchors, the version and download link, and the existing absence of invented reviews or ratings. A live Rich Results Test still needs the deployed build. Google's software-app rich result has a rating or review requirement. FAQ rich results are primarily for authoritative health and government sites. [Schema.org](https://schema.org/SoftwareApplication) · [Google software-app guidance](https://developers.google.com/search/docs/appearance/structured-data/software-app) · [Google FAQ guidance](https://developers.google.com/search/blog/2023/08/howto-faq-changes)

The public Persian page returned `200` and the declared Open Graph image to requests identifying themselves as Telegram, WhatsApp, Twitter, LinkedIn and Facebook crawlers. All pages use the same branded image and localized titles, descriptions and image alt text. This verifies the server response. Preview rendering in the individual apps remains unverified.

## Mobile lab measurements

Chrome 159 and Lighthouse 13.8.0, mobile simulated throttling, one run per row. The local before and after runs used the same static server with separate fresh Lighthouse browser sessions. Lighthouse SEO was **100** on both pages in all six runs.

| Build | Page | Performance score | LCP | CLS | Total Blocking Time |
|---|---|---:|---:|---:|---:|
| Public before | `/fa/` | 58 | 5.82 s | < 0.001 | 291 ms |
| Public before | `/en/` | 63 | 5.66 s | 0.0013 | 156 ms |
| Local before | `/fa/` | 60 | 5.73 s | 0 | 237 ms |
| Local after | `/fa/` | 63 | 5.72 s | < 0.001 | 141 ms |
| Local before | `/en/` | 64 | 5.73 s | 0 | 121 ms |
| Local after | `/en/` | 61 | 5.80 s | 0 | 204 ms |

The JS and CSS bundle filenames and sizes match before and after. The public JS is 872,402 bytes raw and 301,849 bytes gzipped in the audit. The CSS is 32,482 bytes raw and 7,390 bytes gzipped. Treat the score and blocking-time differences as single-run variation. The roughly 5.7 s mobile LCP is a baseline for [performance issue #40](https://github.com/www1saeed/negar/issues/40). PageSpeed Insights returned `429`. Field LCP, INP and CLS remain to be checked via Search Console or CrUX when data is available. The lab test measured blocking time without user interactions.

After deploying the changes, repeat the canonical URL checks and mobile Lighthouse runs on the public URLs. Inspect the indexed canonical and coverage in Search Console. See the [outreach plan](OUTREACH.md) for channel selection and the 28-day comparison.
