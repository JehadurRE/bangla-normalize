# Changelog

## 0.1.0

- Initial release.
- `normalize` recomposes য়, ড়, and ঢ় and fixes vowel-sign and hasanta sequences that NFC leaves alone, including legacy khanda ta.
- `searchKey` builds a comparison key. Spelling folds (sibilants, nasals, vowel length, khanda ta) are off unless requested.
- `graphemes` splits on extended grapheme clusters, including Indic conjuncts.
