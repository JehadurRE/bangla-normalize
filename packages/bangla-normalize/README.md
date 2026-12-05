# bangla-normalize

Bangla (Bengali) Unicode normalizer for Node 20+: orthography, search keys, and grapheme clusters. NFC is not enough for য়, ড়, ঢ়, khanda ta, or vowel-sign order.

```bash
npm install bangla-normalize
```

```js
import { graphemes, normalize, searchKey } from "bangla-normalize";

normalize("রযে\u09BCছে"); // রয়েছে
normalize("হঠাত\u09CD"); // হঠাৎ
searchKey("১২।"); // "12"
searchKey("শিক্ষক", { sibilants: true }); // সিক্সক
graphemes("ক্ষমা"); // ["ক্ষ", "মা"]
graphemes("স্ত্রী"); // ["স্ত্রী"]
```

CommonJS loads `dist/cjs/index.js`. ESM and TypeScript types load from `dist/esm/`. There are no runtime dependencies.

`normalize(text)` is the storage and display form. It recomposes য়, ড়, and ঢ়, moves a nukta back onto য, ড, or ঢ when a vowel sign sits between them, and rewrites legacy khanda ta (`ত` + hasanta + ZWJ) to ৎ. Pass `{ nukta: "decomposed" }` when a pipeline needs the NFC spelling of those three letters. The nukta move still happens.

`searchKey(text)` is for comparison, not display. It runs `normalize`, folds digits to ASCII, lowercases A–Z, drops punctuation, drops ZWJ/ZWNJ, and collapses whitespace. Letter folds that change spelling are off unless you ask:

| Option | Default | Effect |
| --- | --- | --- |
| `sibilants` | off | শ and ষ → স |
| `nasals` | off | ণ → ন |
| `vowelLength` | off | ী/ঈ → ি/ই, ূ/ঊ → ু/উ |
| `khandaTa` | off | ৎ → ত |
| `digits` | on | digits → ASCII |
| `punctuation` | on | drop Unicode punctuation, including dari |
| `stripJoiners` | on | drop ZWJ and ZWNJ |

`graphemes(text)` splits on extended grapheme clusters, including UAX #29 rule GB9c. It does not normalize.

The longer Unicode notes, shared fixtures, and the Dart package are in the [source repository](https://github.com/JehadurRE/bangla-normalize).

Author: Md. Jehadur Rahman Emran. License: MIT.
