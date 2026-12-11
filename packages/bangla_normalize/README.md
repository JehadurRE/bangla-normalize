# bangla_normalize

Bangla (Bengali) Unicode normalizer for Dart: orthography, search keys, and grapheme clusters. NFC is not enough for য়, ড়, ঢ়, khanda ta, or vowel-sign order. No Flutter dependency.

[![pub.dev](https://img.shields.io/pub/v/bangla_normalize?style=flat)](https://pub.dev/packages/bangla_normalize)
[![CI](https://img.shields.io/github/actions/workflow/status/JehadurRE/bangla-normalize/test.yml?branch=main&label=CI&style=flat)](https://github.com/JehadurRE/bangla-normalize/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/github/license/JehadurRE/bangla-normalize?style=flat)](https://github.com/JehadurRE/bangla-normalize/blob/main/LICENSE)
[![Live Playground](https://img.shields.io/badge/Live_Playground-online-0f5c48?style=flat)](https://bangla-normalize.vercel.app)

![Before and after bangla-normalize. Equality: রয়েছে with composed য় (U+09DF) and the NFC spelling (U+09AF U+09BC) fails === and a unique index before normalize, and matches after. Search: querying কাটা returns 0 results in Orama 3.1 and Lunr 2.3 before and an exact match after; SQLite FTS5 also returns কোটা and কাঁটা before, and only কাটা after bangla-normalize/sqlite.](https://raw.githubusercontent.com/JehadurRE/bangla-normalize/main/docs/images/before-after-problem.png)

The Orama, Lunr, and SQLite rows in that figure are the JavaScript search adapters. This Dart package exposes the same `normalize`, `searchKey`, `graphemes`, and `tokenize`.

[![Playground: রযে়ছে normalizes to রয়েছে, with the search key and graphemes beside the NFC spelling, and the two spellings match after normalize.](https://raw.githubusercontent.com/JehadurRE/bangla-normalize/main/docs/images/playground-screenshot.png)](https://bangla-normalize.vercel.app)

The [live playground](https://bangla-normalize.vercel.app) runs the same three functions in the browser.

```yaml
dependencies:
  bangla_normalize: ^0.2.0
```

```dart
import 'package:bangla_normalize/bangla_normalize.dart';

normalize('রযে\u09BCছে'); // রয়েছে
normalize('হঠাত\u09CD'); // হঠাৎ
searchKey('১২।'); // 12
searchKey('শিক্ষক', const SearchKeyOptions(sibilants: true));
graphemes('ক্ষমা'); // [ক্ষ, মা]
graphemes('স্ত্রী'); // [স্ত্রী]
tokenize('কাটা। কোটা', const TokenizeOptions(fold: true)); // [কাটা, কোটা]
```

`normalize` is the storage and display form. It recomposes য়, ড়, and ঢ়, moves a nukta back onto য, ড, or ঢ when a vowel sign sits between them, and rewrites legacy khanda ta (`ত` + hasanta + ZWJ) to ৎ. Pass `NormalizeOptions(nukta: NuktaForm.decomposed)` when a pipeline needs the NFC spelling of those three letters. The nukta move still happens.

`searchKey` is for comparison, not display. It runs `normalize`, folds digits to ASCII, lowercases A–Z, drops punctuation, drops ZWJ/ZWNJ, and collapses whitespace. Letter folds that change spelling are off unless you ask: `sibilants` (শ and ষ → স), `nasals` (ণ → ন), `vowelLength` (ী/ঈ → ি/ই, ূ/ঊ → ু/উ), and `khandaTa` (ৎ → ত). `digits`, `punctuation`, and `stripJoiners` default to true.

`graphemes` splits on extended grapheme clusters, including UAX #29 rule GB9c. It does not normalize.

`tokenize` splits on whitespace and punctuation, including dari (।) and double dari (॥). Vowel signs, hasanta, nukta, and conjuncts stay inside the word, so কাটা, কোটা, and কাঁটা are three tokens. `TokenizeOptions(fold: true)` runs each word through `searchKey`. Candrabindu stays unless `foldChandrabindu` is set. The JavaScript package also ships search-engine adapters; this Dart function is the same split.

The longer Unicode notes and the shared fixtures are in the [source repository](https://github.com/JehadurRE/bangla-normalize).

Author: Md. Jehadur Rahman Emran. License: MIT.
