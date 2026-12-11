# bangla-normalize

Normalize Bangla so words that look the same compare, store, and search as one string.

[![npm](https://img.shields.io/npm/v/bangla-normalize?style=flat)](https://www.npmjs.com/package/bangla-normalize)
[![pub.dev](https://img.shields.io/pub/v/bangla_normalize?style=flat)](https://pub.dev/packages/bangla_normalize)
[![CI](https://img.shields.io/github/actions/workflow/status/JehadurRE/bangla-normalize/test.yml?branch=main&label=CI&style=flat)](https://github.com/JehadurRE/bangla-normalize/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/github/license/JehadurRE/bangla-normalize?style=flat)](https://github.com/JehadurRE/bangla-normalize/blob/main/LICENSE)
[![Live Playground](https://img.shields.io/badge/Live_Playground-online-0f5c48?style=flat)](https://bangla-normalize.vercel.app)

![Before and after bangla-normalize. Equality: রয়েছে with composed য় (U+09DF) and the NFC spelling (U+09AF U+09BC) fails === and a unique index before normalize, and matches after. Search: querying কাটা returns 0 results in Orama 3.1 and Lunr 2.3 before and an exact match after; SQLite FTS5 also returns কোটা and কাঁটা before, and only কাটা after bangla-normalize/sqlite.](docs/images/before-after-problem.png)

Two libraries, one set of fixtures:

- [`packages/bangla-normalize`](packages/bangla-normalize) — TypeScript, ESM and CommonJS, for Node 20+.
- [`packages/bangla_normalize`](packages/bangla_normalize) — pure Dart, no Flutter dependency.

Both expose `normalize`, `searchKey`, `graphemes`, and `tokenize`. The JavaScript package also has search adapters for Orama, Lunr, MiniSearch, FlexSearch, and SQLite FTS5. Source: [github.com/JehadurRE/bangla-normalize](https://github.com/JehadurRE/bangla-normalize). The Dart package is 0.2.0. The JavaScript package is 0.2.0.

Author: Md. Jehadur Rahman Emran. License: MIT, copyright 2026.

Two strings can look like the same Bangla word and still fail `===`, a database unique index, or a search. NFC does not close the gap: য়, ড়, and ঢ় are composition exclusions, vowel signs of combining class 0 stay in the order they were typed, legacy khanda ta (`ত` + hasanta + ZWJ) is not ৎ, and a stray ZWJ or ZWNJ changes the bytes without changing the letters. `normalize` picks one storage form. `searchKey` is a separate, lossy key for lookup. `graphemes` splits on clusters so a conjunct is not cut in half.

## Live Playground

[![Playground: রযে়ছে normalizes to রয়েছে, with the search key and graphemes beside the NFC spelling, and the two spellings match after normalize.](docs/images/playground-screenshot.png)](https://bangla-normalize.vercel.app)

Paste Bangla in the [live playground](https://bangla-normalize.vercel.app). It runs `normalize`, `searchKey`, and `graphemes` in the browser, and checks whether two strings match.

The static site lives in [`demo/`](demo/). `npm run build` at the repo root builds the library and the site. On Vercel, [`vercel.json`](vercel.json) runs [`scripts/vercel.sh`](scripts/vercel.sh) and publishes `demo/dist`. That install omits the library's devDependencies. `better-sqlite3` is only used by the FTS5 tests and the bench, and 11.10.0 cannot build on the project's Node 26. The deploy compiles the library with the TypeScript version pinned in the lockfile. GitHub Actions still installs the full devDependencies and runs the tests.

## Install

### JavaScript

```bash
npm install bangla-normalize
```

```js
import { graphemes, normalize, searchKey, tokenize } from "bangla-normalize";

normalize("রযে\u09BCছে"); // রয়েছে
searchKey("১২।");          // "12"
graphemes("ক্ষমা");        // ["ক্ষ", "মা"]
tokenize("কাটা। কোটা", { fold: true }); // ["কাটা", "কোটা"]
```

Build from this repository:

```bash
cd packages/bangla-normalize
npm ci
npm run build
node --input-type=module -e 'import { normalize } from "./dist/esm/index.js"; console.log(normalize("রযে\u09bcছে"));'
```

CommonJS loads `dist/cjs/index.js`. ESM and TypeScript types load from `dist/esm/`.

### Dart

```yaml
dependencies:
  bangla_normalize: ^0.2.0
```

From git today:

```yaml
dependencies:
  bangla_normalize:
    git:
      url: https://github.com/JehadurRE/bangla-normalize.git
      path: packages/bangla_normalize
```

```dart
import "package:bangla_normalize/bangla_normalize.dart";

normalize("রযে\u09BCছে");
searchKey("শিক্ষক", const SearchKeyOptions(sibilants: true));
graphemes("স্ত্রী");
```

## Why NFC is not enough

Unicode Normalization Form C is the usual answer for “make these strings compare equal.” For Bangla it does three things that fight the way the script is actually written and typed.

**1. য়, ড়, and ঢ় are composition exclusions.**

UAX #15 puts these in `CompositionExclusions.txt` and has not taken them off since 2001:

| Letter | Code point | Canonical decomposition | NFC result |
| --- | --- | --- | --- |
| ো | U+09CB | U+09C7 U+09BE | recomposed to U+09CB |
| ৌ | U+09CC | U+09C7 U+09D7 | recomposed to U+09CC |
| ড় | U+09DC | U+09A1 U+09BC | stays ড + ় |
| ঢ় | U+09DD | U+09A2 U+09BC | stays ঢ + ় |
| য় | U+09DF | U+09AF U+09BC | stays য + ় |

NFC of U+09DF is the two-code-point sequence. A keyboard that emits য় and a file that went through NFC no longer match, and the letter sorts with য instead of with the other additional consonants. `normalize` recomposes them. Pass `{ nukta: "decomposed" }` (Dart: `NuktaForm.decomposed`) when a pipeline truly needs the NFC spelling.

**2. The nukta does not move back across a vowel sign.**

Nukta (U+09BC) has combining class 7. Virama (U+09CD) has class 9. Every Bangla vowel sign, candrabindu, anusvara, and visarga has class 0, so each of them starts a new combining sequence. NFC will not turn `য + ে + ়` into `য় + ে`. The word typed as রযে়ছে stays different from রয়েছে. `normalize` moves the nukta onto য, ড, or ঢ first, then recomposes. Decomposed mode still does the move, which is the part NFC misses.

**3. Class 0 vowel signs are not reordered, and khanda ta is not in NFC at all.**

ো is stored as `ে + া`. NFC composes that pair when the two halves are already in that order. It does not swap `া + ে`, and it does not pull a pre-base sign out of visual order (`েকা` → `কো`). Those signs are not combining marks relative to each other.

Khanda ta (U+09CE) has no decomposition. The Unicode Standard, section 12.2, says a dead ta is written with U+09CE except when the next consonant is ta, tha, na, ba, ma, ya, or ra (ত্ত, ত্থ, ত্ন, ত্ব, ত্ম, ত্য, ত্র). Text from before Unicode 4.1 spells it `ত + ্ + ZWJ`. NFC leaves both of those sequences alone, so হঠাত্ and হঠাৎ compare unequal. `normalize` rewrites them to ৎ, and it leaves `ত + ্ + ZWNJ` alone because that ZWNJ is an explicit hasanta, not khanda ta.

A few other typing habits are fixed in the same pass because they are the same letters: `অ + া` becomes আ (Unicode Table 12-11), an ASCII colon between two Bangla letters becomes ঃ (`দু:খ`), a doubled matra collapses, and a ZWJ or ZWNJ that is not next to a hasanta is removed. Kokborok `উা` and `অৗ` (Table 12-12) are left as two characters. `অ্যা` stays `অ + ্ + য + া`.

The result is idempotent. It is deliberately not NFC for য়, ড়, and ঢ়.

## API

`normalize(text)` is the storage and display form.

`searchKey(text)` is for comparison, not display. It runs `normalize`, folds Bangla, Devanagari, Arabic-Indic, and fullwidth digits to ASCII, lowercases A–Z, drops punctuation, drops ZWJ/ZWNJ, and collapses whitespace. Letter folds that change spelling are off unless you ask:

| Option | Default | Effect |
| --- | --- | --- |
| `sibilants` | off | শ and ষ → স |
| `nasals` | off | ণ → ন |
| `vowelLength` | off | ী/ঈ → ি/ই, ূ/ঊ → ু/উ |
| `khandaTa` | off | ৎ → ত |
| `digits` | on | digits → ASCII |
| `punctuation` | on | drop Unicode punctuation, including dari |
| `stripJoiners` | on | drop ZWJ and ZWNJ |

Those four letter folds are off by default so a search key still means “the same spelling.” শ and স are different letters. Turn the folds on for a loose index. `র‍্য` and `র্য` share a key when joiners are stripped, because the difference is a ZWJ. Compare `normalize` output when that difference matters.

`graphemes(text)` splits on extended grapheme clusters, including UAX #29 rule GB9c, so ক্ষ, স্ত্রী, and র‍্য are each one cluster. It does not normalize. ZWNJ is not `Indic_Conjunct_Break=Extend`, so ক্‌ষ is two clusters and the visible hasanta stays on the first. The tables are generated from Unicode 18.0.0 and the splits match `Intl.Segmenter` on Node 22 for the shared fixtures.

TypeScript:

```ts
import { graphemes, normalize, searchKey, tokenize } from "bangla-normalize";

normalize("রযে\u09BCছে");          // রয়েছে
normalize("হঠাত\u09CD");           // হঠাৎ
searchKey("হঠাত\u09CD") === searchKey("হঠাৎ");
searchKey("শিক্ষক", { sibilants: true }); // সিক্সক
graphemes("স্ত্রী");               // ["স্ত্রী"]
tokenize("কাটা। কোটা কাঁটা");      // ["কাটা", "কোটা", "কাঁটা"]
tokenize("রযে\u09BCছে", { fold: true }); // ["রয়েছে"]
```

`tokenize(text)` splits on whitespace and punctuation, including dari (। U+0964) and double dari (॥ U+0965). Vowel signs, hasanta, nukta, and conjuncts stay inside the word, and Bangla digits stay with the number. Latin letters stay with the English word. The string is normalized before the split, so `দু:খ` is one word. `fold: true` runs each word through `searchKey`. Candrabindu stays unless `foldChandrabindu` is set. The `search` object is `SearchKeyOptions`, so `{ search: { nasals: true } }` folds ণ to ন.

`npm run build` compiles `src/` twice with `tsc`: ESM and type declarations in `dist/esm/`, CommonJS in `dist/cjs/`. `package.json` `exports` points `import` at the ESM build and `require` at the CommonJS build. There are no runtime dependencies.

Dart:

```dart
import "package:bangla_normalize/bangla_normalize.dart";

normalize("রযে\u09BCছে");
normalize("হঠাত\u09CD");
searchKey("শিক্ষক", const SearchKeyOptions(sibilants: true));
graphemes("স্ত্রী");
tokenize("কাটা। কোটা", const TokenizeOptions(fold: true));
```

The options objects are the one place the signatures differ, because a Dart options class is a better fit than a stringly-typed map. The entry points and the defaults are the same.

## Search

বাংলা পূর্ণপাঠ অনুসন্ধানে ডিফল্ট টোকেনাইজার প্রায়ই মাত্রা, হসন্ত ও নুক্তাকে শব্দ থেকে আলাদা করে। ফলে «কাটা» খুঁজলে «কোটা» ও «কাঁটা» ভুল করে উঠে আসে, আবার কোনো কোনো ইঞ্জিনে বাংলা শব্দে একটিও ফল আসে না। য় (U+09DF ও য+়), খণ্ড ত, এবং ZWJ/ZWNJ-এর বানানভেদও মেলানো হয় না। `tokenize` সেই চিহ্নগুলো শব্দের ভিতরে রাখে এবং আগের `normalize` ও `searchKey` দিয়ে ইউনিকোড ভেদ ভাঁজ করে, তাই সঠিক নথিটিই মেলে।

Orama 3.1 and Lunr 2.3 return no hits for a Bengali query. Orama's English splitter keeps a short Latin set, so a Bangla word produces no tokens. Lunr's trimmer uses `\W`, which deletes every Bangla letter, and the Porter stemmer then has nothing left. SQLite FTS5 `unicode61` treats vowel signs and hasanta as separators, so কাটা, কোটা, and কাঁটা fall apart into the same consonants and match each other. চাঁদ matches চাদ for the same reason. য় versus য plus a nukta, legacy khanda ta (`ত` + hasanta + ZWJ), and a ZWJ inside র‍্য do not match as whole words. MiniSearch and FlexSearch keep the vowel signs, so কাটা stays distinct from কোটা, and still miss those variant spellings and `৫০০` versus `500`.

The adapters fold with `searchKey`. কাটা, কোটা, and কাঁটা stay three keys. Candrabindu, ণ/ন, শ/ষ/স, and vowel length stay distinct unless you ask. Mixed Bangla and English stays searchable: Latin words are lowercased, not stemmed. The search engines are optional peers. The package itself has no runtime dependency.

### Benchmarks

Measured 11 December 2026, Node 22.24.0, macro-average over 50 documents and 23 queries (17 Bengali-script, 5 English, 1 ASCII digit). Each query counts equally. Precision is 0 when a query returns nothing. The Bengali columns omit the ASCII query `500`, which is why Orama and Lunr are 0.00 there and not in the all-query columns: English still matches, and `500` finds the Latin price while missing `৫০০`. `npm run bench` in `packages/bangla-normalize` reprints the table. node:sqlite (SQLite 3.54.1) scored the same as better-sqlite3.

![Bengali recall before and after bangla-normalize. Orama 3.1.18 and Lunr 2.3.9 go from 0% to 100%. MiniSearch 7.2.0 and FlexSearch 0.7.43 go from 76% to 100%. SQLite FTS5 3.49.2 recall goes from 82% to 100%, and its Bengali precision goes from 77% to 100%.](docs/images/benchmark-chart.png)

| Engine | Config | Recall | Precision | Bengali recall | Bengali precision | English recall | English precision |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Orama 3.1.18 | default | 0.24 | 0.26 | 0.00 | 0.00 | 1.00 | 1.00 |
| Orama 3.1.18 | bangla-normalize | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| Lunr 2.3.9 | default | 0.24 | 0.26 | 0.00 | 0.00 | 1.00 | 1.00 |
| Lunr 2.3.9 | bangla-normalize | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| MiniSearch 7.2.0 | default | 0.80 | 1.00 | 0.76 | 1.00 | 1.00 | 1.00 |
| MiniSearch 7.2.0 | bangla-normalize | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| FlexSearch 0.7.43 | default | 0.80 | 1.00 | 0.76 | 1.00 | 1.00 | 1.00 |
| FlexSearch 0.7.43 | bangla-normalize | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| SQLite FTS5 3.49.2 | default | 0.85 | 0.83 | 0.82 | 0.77 | 1.00 | 1.00 |
| SQLite FTS5 3.49.2 | bangla-normalize | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |

### Orama

Do not pass `language` as well. Orama rejects a custom tokenizer combined with a language name.

```js
import { create, insert, search } from "@orama/orama";
import { oramaTokenizer } from "bangla-normalize/orama";

const db = await create({
  schema: { title: "string" },
  components: { tokenizer: oramaTokenizer() },
});

await insert(db, { title: "কাটা মাছ" });
await insert(db, { title: "কোটা জামা" });
const found = await search(db, { term: "কাটা" });
```

`oramaTokenizer({ foldChandrabindu: true, search: { nasals: true } })` turns those folds on.

### Lunr

Lunr 2.3 indexes with the builder's tokenizer and parses queries with `lunr.tokenizer` on the module. The plugin replaces both, and it removes the trimmer and the Porter stemmer so a Bangla token is not deleted. English is lowercased and not stemmed.

```js
import lunr from "lunr";
import { banglaLunr } from "bangla-normalize/lunr";

const idx = lunr(function () {
  this.use(banglaLunr(lunr));
  this.ref("id");
  this.field("title");
  this.add({ id: "1", title: "কাটা মাছ" });
});

idx.search("কাটা");
```

### MiniSearch

```js
import MiniSearch from "minisearch";
import { miniSearchOptions } from "bangla-normalize/minisearch";

const mini = new MiniSearch({
  fields: ["title"],
  storeFields: ["title"],
  ...miniSearchOptions(),
});

mini.addAll([{ id: 1, title: "কাটা মাছ" }]);
mini.search("কাটা");
```

### FlexSearch

The encoder returns whole words, so the index mode is `strict`. FlexSearch 0.7 exposes `Index` on the default export.

```js
import FlexSearch from "flexsearch";
import { flexsearchOptions } from "bangla-normalize/flexsearch";

const index = new FlexSearch.Index(flexsearchOptions());
index.add("1", "কাটা মাছ");
index.search("কাটা");
```

### SQLite FTS5

A custom FTS5 tokenizer has to be C. This helper stays in JavaScript: it writes a folded token string into its own column, and the query is the same string with each word quoted. `doc_id` is stored and not tokenized, so the raw title cannot be fragmented beside the folded column. The same SQL works with better-sqlite3, node:sqlite, sql.js, and D1.

```js
import { fts5CreateTable, fts5Index, fts5Query } from "bangla-normalize/sqlite";

db.exec(`
  CREATE TABLE docs (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL
  );
`);
db.exec(fts5CreateTable("docs_fts"));

const title = "কাটা মাছ";
const body = "আজকের বাজার";
db.prepare("INSERT INTO docs (title, body) VALUES (?, ?)").run(title, body);
db.prepare("INSERT INTO docs_fts (doc_id, tokens) VALUES (?, ?)").run(
  "1",
  fts5Index(`${title}\n${body}`),
);

db.prepare("SELECT doc_id FROM docs_fts WHERE docs_fts MATCH ?").all(fts5Query("কাটা"));
```

`fts5CreateTable("docs_fts")` is:

```sql
CREATE VIRTUAL TABLE docs_fts USING fts5(
  doc_id UNINDEXED,
  tokens,
  tokenize = "unicode61 categories 'L* N* Co M*'"
);
```

`M*` keeps vowel signs, hasanta, nukta, and candrabindu inside the token. `remove_diacritics` only folds Latin accents, so it is left alone. `fts5Query` returns `""` when the text has no words; do not pass that to `MATCH`.

The Dart package has the same `tokenize` for a search index you build yourself. The engine adapters are JavaScript.

## Tests

Shared fixtures live in [`fixtures/cases.json`](fixtures/cases.json). Each `normalize` case records what NFC actually produces (`nfc`) and whether this library’s result differs (`nfcDiffers`). The JavaScript suite builds both packages and runs every fixture against the ESM build and the CommonJS build. It checks the recorded NFC strings with `String.prototype.normalize`. On Node 22 it also checks grapheme cases against `Intl.Segmenter`. The Dart suite checks the same expected strings.

JavaScript, from `packages/bangla-normalize`:

```bash
npm ci
npm test
npm run bench
```

`npm test` builds, runs the shared fixtures against the ESM and CommonJS builds, and runs the Vitest search suite (Orama, Lunr, MiniSearch, FlexSearch, and SQLite). `npm run bench` reprints the recall and precision table.

Dart, from `packages/bangla_normalize` (Dart 3.3+):

```bash
dart test
```

CI is [`.github/workflows/test.yml`](.github/workflows/test.yml). It runs the JavaScript suite on Node 20 and Node 22, and the Dart suite on the stable SDK.

Regenerate the Unicode property tables, if you have a local copy of the UCD, with:

```bash
python3 tool/gen_unicode_props.py /path/to/UCD
```

The checked-in tables are Unicode 18.0.0. Unicode’s terms of use apply to that data: https://www.unicode.org/terms_of_use.html

## Related work

Checked 3 December 2026.

[saizul/bangla-text-kit](https://github.com/saizul/bangla-text-kit) is an MIT JavaScript library with overlapping `normalize`, fold, and grapheme behaviour. The repository had 0 stars and its last push was 20 November 2026. It was not on the npm registry at the time of that check.

[bnunicodenormalizer](https://pypi.org/project/bnunicodenormalizer/) is a Python package on PyPI for Bangla Unicode normalisation.

This project adds a pure Dart package, one fixture file that both languages must pass, and conservative `searchKey` defaults (ন/ণ, শ/ষ/স, vowel length, and ৎ→ত stay off unless asked). The Dart package is 0.2.0. The JavaScript package is 0.2.0.

## Limits

These are real gaps, not a disguised roadmap.

- Bijoy and other non-Unicode font encodings are not transliterated. Input has to already be Unicode.
- `|` is not rewritten to dari (U+0964). An apostrophe is not rewritten to ং or ঃ. Both are too ambiguous.
- `র + ্ + ZWJ + য` is kept distinct from `র + ZWJ + ্ + য`. Section 12.2 gives them different shapes.
- ZWJ before a hasanta is kept only on র. ZWNJ before a hasanta is dropped.
- Dead ta before ল or ণ becomes ৎ, because section 12.2 names ta, tha, na, ba, ma, ya, and ra, and does not name la or nna.
- A nukta on ya-phala composes য to য়. Ya-phala is defined on U+09AF, and a font may not draw ya-phala for U+09DF.
- Several different vowel signs on one consonant are ordered and de-duplicated. They are not rejected.
- Reph + khanda ta (`র্ৎ`) is two grapheme clusters. U+09CE is not `InCB=Consonant`, so GB9c does not join it. `Intl.Segmenter` splits it the same way.
- Other scripts are passed through. A decomposed Latin letter is not recomposed, and Assamese ৰ / ৱ are not folded to র / ব.
- There is no dictionary spelling correction. The search adapters do not stem. ণ/ন, শ/ষ/স, vowel length, and candrabindu stay distinct unless the option is on.
- SQLite FTS5 still splits on an apostrophe or a hyphen. The `categories 'L* N* Co M*'` clause is what keeps a Bangla vowel sign inside the token. Variant spellings match only after `fts5Index` and `fts5Query`.

The behaviour was checked against the Unicode Standard (section 12.2 and UAX #15) and UAX #29. Public bug reports from other Bangla normalizers were used only as extra inputs (ya-phala must survive, joiner stacks must not throw, emoji and Latin text must stay). Their implementations were not copied.
