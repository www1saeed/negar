<div dir="rtl" lang="fa">

# @1irani/negar-core

[English](README.md) · [Deutsch](README.de.md) · **فارسی**

یکسان‌سازی متن فارسی از [نگار](https://github.com/www1saeed/negar) به شکل یک کتابخانهٔ کوچک: تابع‌های
خالص، بدون وابستگی و بدون شبکه. خود نگار و [آوا نگار](https://github.com/www1saeed/ava-negar) از آن
استفاده می‌کنند؛ آوا نگار برای ویرایش خروجی بازشناسی گفتار.

</div>

```sh
npm install @1irani/negar-core
```

```ts
import { fixPunctuation, fixSpacing, insertHalfSpaces, normalizePersian } from '@1irani/negar-core';

const raw = 'اين گوشي ها خيلي بزرگ تر از قبلي ها هستند , نه ?';
fixPunctuation(insertHalfSpaces(fixSpacing(normalizePersian(raw))));
// → 'این گوشی‌ها خیلی بزرگ‌تر از قبلی‌ها هستند، نه؟'
```

<div dir="rtl" lang="fa">

## توابع

| تابع                     | کار                                                                 |
| ------------------------ | ------------------------------------------------------------------- |
| `normalizeChars(text)`   | ي ى ك ة و ارقام عربی ← فارسی؛ طول متن تغییر نمی‌کند                 |
| `cleanZwnj(text)`        | یکی کردن نیم‌فاصله‌های تکراری و حذف آن در مرز واژه و پس از حروف جدانویس |
| `normalizePersian(text)` | `normalizeChars` و `cleanZwnj` با هم                                |
| `toPersianDigits(text)`  | ارقام لاتین ← ۰–۹، جداکنندهٔ اعشار `٫` و هزارگان `٬`                |
| `insertHalfSpaces(text)` | می/نمی‌، ‌ها/‌های، ‌تر/‌ترین، ‌ام/‌ای پس از های بیان‌نشده           |
| `fixPunctuation(text)`   | `, ; ? %` ← `، ؛ ؟ ٪` پس از متن فارسی؛ فاصله‌گذاری نشانه‌ها          |
| `fixSpacing(text)`       | یکی کردن فاصله‌ها، پیرایش سطرها، حداکثر یک سطر خالی                 |
| `mapPunctuation(char)`   | یک نشانهٔ لاتین ← شکل فارسی آن                                      |

همهٔ تابع‌ها ناوردا هستند: دو بار اجرا همان نتیجهٔ یک بار را می‌دهد. فقط ESM، برای Node 18 به بالا و
همهٔ مرورگرهای امروزی.

## مجوز

MIT

</div>
