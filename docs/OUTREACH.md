# Introducing Negar 1.4.0

Write a Persian message with the keyboard you already use. Type `in chie dige?` and Negar gives you **این چیه دیگه؟**. When a name needs a different spelling, correct it once in the editor. Negar can remember your choice on this device. After the web app is ready offline, you can finish the draft without a connection.

Use the [Negar 1.3.1 evaluation](../bench/release-1.3.1.md) for quantitative claims. Negar 1.4.0 [gives the same results](../bench/release-1.4.0.md) on both sets. The versioned public benchmark matched 650 of 672 development cases. The blinded comparison measured 64.0% normalized sentence accuracy on 500 additional examples. The 94.2% result was measured after using those sentences for tuning. Verify store versions independently of the website.

Link Persian-language readers to [the Persian converter](https://negar.1irani.com/fa/) and English-language readers to [the English converter](https://negar.1irani.com/en/). Each page explains the tool and lets readers try it immediately. Use [the extension demo](https://negar.1irani.com/extension-review.html) for browser-specific instructions and the [benchmark documentation](BENCHMARK.md) for technical readers.

## Order

| When | Channel | What to share |
|---|---|---|
| At the website release | GitHub README and repository topics | Check the current topics for `finglish`, `persian`, `transliteration`, and `persian-nlp`. Add only missing, relevant topics. Link to the actual website and the release with its standalone HTML asset. |
| First week | [Virgool](https://help.virgool.ir/books/writing/chapter/publish-post) | Publish an original Persian tutorial about common Finglish spellings, ambiguous letters, and how to type or inspect the Persian half-space. Use examples from the live converter. |
| After the tutorial | [Awesome Persian NLP and IR](https://github.com/mhbashari/awesome-persian-nlp-ir) and [Learn Persian Online](https://www.learnpersianonline.com/tools/finglish-to-persian/) | Pitch the most relevant target first. Propose a short entry for the curated list if its scope and submission rules allow it. Offer the learning site an offline alternative to evaluate for its existing Finglish resources. |
| After collecting early feedback | [Show HN](https://news.ycombinator.com/showhn.html) | Share the live English converter and explain the local conversion model. Include one useful example and invite counterexamples. Participate in the discussion as the maker. |
| When a store listing is public | Browser store listings | Link each listing back to the public site. Add tested, public listing links to the project’s release material once they resolve. |

[AlternativeTo](https://alternativeto.net/faq/) is a fallback. Its FAQ highlights that generic converters are often declined. Submit only if its current criteria cover an open-source language-specific converter with offline installation and browser integration. Give editors a useful reason to include the tool. Skip irrelevant packaging directories such as F-Droid, paid placement, link exchanges, and repeated cross-posting.

## Draft messages

**Virgool headline**

> از «miravam» تا «می‌روم»، فینگلیش چطور به خط فارسی تبدیل می‌شود؟

> من نگار را برای زمانی ساختم که صفحه‌کلید فارسی در دسترس نیست. در این نوشته با چند مثال توضیح می‌دهم که نگار چه‌طور شکل‌های مختلف یک واژه را تشخیص می‌دهد، نیم‌فاصله می‌گذارد و به شما اجازه می‌دهد املای پیشنهادی را اصلاح کنید. تبدیل روی دستگاه خودتان انجام می‌شود و برای آزمایش نیازی به حساب کاربری ندارید.

**Curated list or educator**

> I maintain Negar, an open-source Finglish-to-Persian converter that runs on the device. Learners can compare the Persian output with their input, choose alternative spellings, and try the on-screen Persian keyboard. If you have room for an offline option in your Finglish resources, I’d be glad to hear whether it fits. The live converter is at https://negar.1irani.com/en/ and the source and benchmark are at https://github.com/www1saeed/negar.

**Show HN title and first comment**

> Show HN: Negar – offline Finglish to Persian conversion in the browser

> I built Negar to write Persian on computers with a Latin keyboard. Try `salam, chetori?` or `miravam khune`. The converter runs locally and can remember spelling corrections in your browser. I’d especially like examples where a common spelling or an ambiguous phrase gives the wrong result. The repository has an engine benchmark and a standalone HTML build.

## Measurement

- Export a pre-release 28-day baseline from [Search Console’s Search results report](https://support.google.com/webmasters/answer/17010961). Use the homepage and the six language URLs as page filters. Record clicks, impressions, CTR, and queries. Group spelling variants such as `finglish`/`pinglish` and `فینگلیش`/`پینگلیش` under the same intent while retaining the individual query rows.
- Record the date, destination URL, language, and outreach channel whenever something actually goes live. Record referral data only if it is available through the existing deployment and privacy configuration. Leave unobserved values blank.
- Compare the preceding 28 days with the first complete 28 days after release. Review absolute clicks by page and query first, and use CTR and position as context. Keep store launches and outreach dates next to the figures so the timeline is visible.
- Use feedback to identify conversion examples for the benchmark and genuine content gaps for the site. The outreach drafts have not been sent or posted.
