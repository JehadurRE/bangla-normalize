# bangla-normalize

Bangla (Bengali) Unicode normalizer and search tokenizer for Node 20+. Orthography, search keys, grapheme clusters, and adapters for Orama, Lunr, MiniSearch, FlexSearch, and SQLite FTS5. NFC is not enough for য়, ড়, ঢ়, khanda ta, or vowel-sign order.

[![npm](https://img.shields.io/npm/v/bangla-normalize?style=flat)](https://www.npmjs.com/package/bangla-normalize)
[![CI](https://img.shields.io/github/actions/workflow/status/JehadurRE/bangla-normalize/test.yml?branch=main&label=CI&style=flat)](https://github.com/JehadurRE/bangla-normalize/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/github/license/JehadurRE/bangla-normalize?style=flat)](https://github.com/JehadurRE/bangla-normalize/blob/main/LICENSE)
[![Live Playground](https://img.shields.io/badge/Live_Playground-online-0f5c48?style=flat)](https://bangla-normalize.vercel.app)

![Before and after bangla-normalize. Equality: রয়েছে with composed য় (U+09DF) and the NFC spelling (U+09AF U+09BC) fails === and a unique index before normalize, and matches after. Search: querying কাটা returns 0 results in Orama 3.1 and Lunr 2.3 before and an exact match after; SQLite FTS5 also returns কোটা and কাঁটা before, and only কাটা after bangla-normalize/sqlite.](https://raw.githubusercontent.com/JehadurRE/bangla-normalize/main/docs/images/before-after-problem.png)

## Live playground

[![Playground: রযে়ছে normalizes to রয়েছে, with the search key and graphemes beside the NFC spelling, and the two spellings match after normalize.](https://raw.githubusercontent.com/JehadurRE/bangla-normalize/main/docs/images/playground-screenshot.png)](https://bangla-normalize.vercel.app)

The [live playground](https://bangla-normalize.vercel.app) runs `normalize`, `searchKey`, and `graphemes` in the browser.

```bash
npm install bangla-normalize
```

```js
import { graphemes, normalize, searchKey, tokenize } from "bangla-normalize";

normalize("রযে\u09BCছে"); // রয়েছে
normalize("হঠাত\u09CD"); // হঠাৎ
searchKey("১২।"); // "12"
searchKey("শিক্ষক", { sibilants: true }); // সিক্সক
graphemes("ক্ষমা"); // ["ক্ষ", "মা"]
graphemes("স্ত্রী"); // ["স্ত্রী"]
tokenize("কাটা। কোটা কাঁটা"); // ["কাটা", "কোটা", "কাঁটা"]
tokenize("রযে\u09BCছে", { fold: true }); // ["রয়েছে"]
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

`tokenize(text)` splits on whitespace and punctuation, including dari (।) and double dari (॥). Vowel signs, hasanta, nukta, and conjuncts stay inside the word. Bangla digits and Latin words are kept. The string is normalized first, so `দু:খ` is one word. `fold: true` runs each word through `searchKey`. Candrabindu stays unless `foldChandrabindu: true`. Pass `search: { nasals: true }` (or `sibilants`, `vowelLength`, `khandaTa`) for the spelling folds.

## Search

বাংলা পূর্ণপাঠ অনুসন্ধানে ডিফল্ট টোকেনাইজার প্রায়ই মাত্রা, হসন্ত ও নুক্তাকে শব্দ থেকে আলাদা করে। ফলে «কাটা» খুঁজলে «কোটা» ও «কাঁটা» ভুল করে উঠে আসে, আবার কোনো কোনো ইঞ্জিনে বাংলা শব্দে একটিও ফল আসে না। য় (U+09DF ও য+়), খণ্ড ত, এবং ZWJ/ZWNJ-এর বানানভেদও মেলানো হয় না। `tokenize` সেই চিহ্নগুলো শব্দের ভিতরে রাখে এবং আগের `normalize` ও `searchKey` দিয়ে ইউনিকোড ভেদ ভাঁজ করে, তাই সঠিক নথিটিই মেলে।

Orama 3.1 and Lunr 2.3 return no Bengali hits by default. SQLite FTS5 `unicode61` splits on vowel signs, so কাটা also matches কোটা and কাঁটা. MiniSearch and FlexSearch keep the vowel signs and still miss য়, legacy khanda ta, ZWJ, and `৫০০` versus `500`. These adapters fold with `searchKey`. The engines are optional peers. This package has no runtime dependency.

Measured 11 December 2026, Node 22.24.0, macro-average over 50 documents and 23 queries. Precision is 0 when a query returns nothing. Bengali columns are the 17 Bengali-script queries. The ASCII query `500` is only in the all-query columns. `npm run bench` reprints this. node:sqlite (SQLite 3.54.1) scored the same as better-sqlite3.

![Bengali recall before and after bangla-normalize. Orama 3.1.18 and Lunr 2.3.9 go from 0% to 100%. MiniSearch 7.2.0 and FlexSearch 0.7.43 go from 76% to 100%. SQLite FTS5 3.49.2 recall goes from 82% to 100%, and its Bengali precision goes from 77% to 100%.](https://raw.githubusercontent.com/JehadurRE/bangla-normalize/main/docs/images/benchmark-chart.png)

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

Do not also pass `language`. Orama rejects that together with a custom tokenizer.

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

### Lunr

Lunr 2.3 tokenizes queries with the module-level `lunr.tokenizer`. The plugin replaces that and the builder tokenizer, and it removes the trimmer and the Porter stemmer. English is lowercased and not stemmed.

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

`flexsearchOptions` sets `tokenize: "strict"` because `encode` already returns words. FlexSearch 0.7 puts `Index` on the default export.

```js
import FlexSearch from "flexsearch";
import { flexsearchOptions } from "bangla-normalize/flexsearch";

const index = new FlexSearch.Index(flexsearchOptions());
index.add("1", "কাটা মাছ");
index.search("কাটা");
```

### SQLite FTS5

Custom FTS5 tokenizers are C. `fts5Index` and `fts5Query` are plain strings, so better-sqlite3, node:sqlite, sql.js, and D1 can all use them. `doc_id` is not tokenized. `fts5Query("")` is `""`; do not pass that to `MATCH`.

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

`fts5CreateTable("docs_fts")` emits:

```sql
CREATE VIRTUAL TABLE docs_fts USING fts5(
  doc_id UNINDEXED,
  tokens,
  tokenize = "unicode61 categories 'L* N* Co M*'"
);
```

`M*` keeps vowel signs and hasanta in the token. The folded column is what makes য়, khanda ta, ZWJ, and digits match. Every adapter takes the same options, for example `miniSearchOptions({ foldChandrabindu: true, search: { nasals: true } })`.

The longer Unicode notes, shared fixtures, and the Dart `tokenize` are in the [source repository](https://github.com/JehadurRE/bangla-normalize).

Author: Md. Jehadur Rahman Emran. License: MIT.
