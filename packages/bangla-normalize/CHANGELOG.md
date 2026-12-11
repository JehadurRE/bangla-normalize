# Changelog

## 0.2.0

- `tokenize` splits on whitespace and punctuation, including dari (।) and double dari (॥). Vowel signs, hasanta, nukta, and conjuncts stay inside the word. Bangla digits stay with the number. Latin words are kept, so mixed text still searches.
- With `fold: true`, each word goes through `searchKey`. য় and য+়, legacy khanda ta (`ত` + hasanta + ZWJ), ZWJ/ZWNJ, case, and digits share a key. Candrabindu stays unless `foldChandrabindu` is set. ণ/ন and the other spelling folds stay off unless `search` asks for them.
- Subpath adapters, with the search engines as optional peers: `bangla-normalize/orama`, `bangla-normalize/lunr`, `bangla-normalize/minisearch`, `bangla-normalize/flexsearch`.
- `bangla-normalize/sqlite` builds a pre-tokenized FTS5 column and a quoted query string. The schema keeps Unicode marks in the token (`categories 'L* N* Co M*'`). It works with better-sqlite3, node:sqlite, sql.js, and D1. There is no custom C tokenizer.

## 0.1.0

- Initial release.
- `normalize` recomposes য়, ড়, and ঢ় and fixes vowel-sign and hasanta sequences that NFC leaves alone, including legacy khanda ta.
- `searchKey` builds a comparison key. Spelling folds (sibilants, nasals, vowel length, khanda ta) are off unless requested.
- `graphemes` splits on extended grapheme clusters, including Indic conjuncts.
