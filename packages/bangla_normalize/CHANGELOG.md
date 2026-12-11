# Changelog

## 0.2.0

- `tokenize` splits on whitespace and punctuation, including dari, and keeps vowel signs, hasanta, nukta, and conjuncts inside the word.
- Pass `TokenizeOptions(fold: true)` to run each word through `searchKey`. Candrabindu stays unless `foldChandrabindu` is set.

## 0.1.1

- No behavior change.
- Fix the static-analysis lints reported for 0.1.0: the library doc in `codes.dart`, and `if` statements whose bodies were not blocks.
- Document `NormalizeOptions`, `SearchKeyOptions.new`, and `SearchKeyOptions.digits`.

## 0.1.0

- Initial release.
- `normalize` recomposes য়, ড়, and ঢ় and fixes vowel-sign and hasanta sequences that NFC leaves alone, including legacy khanda ta.
- `searchKey` builds a comparison key. Spelling folds (sibilants, nasals, vowel length, khanda ta) are off unless requested.
- `graphemes` splits on extended grapheme clusters, including Indic conjuncts.
