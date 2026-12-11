# bangla_normalize

Bangla (Bengali) Unicode normalizer for Dart: orthography, search keys, and grapheme clusters. NFC is not enough for য়, ড়, ঢ়, khanda ta, or vowel-sign order. No Flutter dependency.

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
