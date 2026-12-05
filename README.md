# Bangla Unicode normalizer

Two libraries, one set of fixtures:

- [`packages/bangla-normalize`](packages/bangla-normalize) — TypeScript, ESM and CommonJS, for Node 20+.
- [`packages/bangla_normalize`](packages/bangla_normalize) — pure Dart, no Flutter dependency.

Both expose `normalize`, `searchKey`, and `graphemes`. Source: [github.com/JehadurRE/bangla-normalize](https://github.com/JehadurRE/bangla-normalize). Version 0.1.0 is prepared for npm and pub.dev; the registries stay empty until those packages are published.

Author: Md. Jehadur Rahman Emran. License: MIT, copyright 2026.

Two strings can look like the same Bangla word and still fail `===`, a database unique index, or a search. NFC does not close the gap: য়, ড়, and ঢ় are composition exclusions, vowel signs of combining class 0 stay in the order they were typed, legacy khanda ta (`ত` + hasanta + ZWJ) is not ৎ, and a stray ZWJ or ZWNJ changes the bytes without changing the letters. `normalize` picks one storage form. `searchKey` is a separate, lossy key for lookup. `graphemes` splits on clusters so a conjunct is not cut in half.

A static playground in [`demo/`](demo/) runs all three in the browser. `npm run build` at the repo root builds the library and the site. On Vercel the root [`vercel.json`](vercel.json) does that and publishes `demo/dist`.

## Install

JavaScript (after the npm package is published):

```bash
npm install bangla-normalize
```

```js
import { graphemes, normalize, searchKey } from "bangla-normalize";

normalize("রযে\u09BCছে"); // রয়েছে
searchKey("১২।");          // "12"
graphemes("ক্ষমা");        // ["ক্ষ", "মা"]
```

Until then, build it from this repo:

```bash
cd packages/bangla-normalize
npm ci
npm run build
node --input-type=module -e 'import { normalize } from "./dist/esm/index.js"; console.log(normalize("রযে\u09bcছে"));'
```

CommonJS loads `dist/cjs/index.js`. ESM and TypeScript types load from `dist/esm/`.

Dart (after the pub.dev package is published):

```yaml
dependencies:
  bangla_normalize: ^0.1.0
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
import { graphemes, normalize, searchKey } from "bangla-normalize";

normalize("রযে\u09BCছে");          // রয়েছে
normalize("হঠাত\u09CD");           // হঠাৎ
searchKey("হঠাত\u09CD") === searchKey("হঠাৎ");
searchKey("শিক্ষক", { sibilants: true }); // সিক্সক
graphemes("স্ত্রী");               // ["স্ত্রী"]
```

`npm run build` compiles `src/` twice with `tsc`: ESM and type declarations in `dist/esm/`, CommonJS in `dist/cjs/`. `package.json` `exports` points `import` at the ESM build and `require` at the CommonJS build. There are no runtime dependencies.

Dart:

```dart
import "package:bangla_normalize/bangla_normalize.dart";

normalize("রযে\u09BCছে");
normalize("হঠাত\u09CD");
searchKey("শিক্ষক", const SearchKeyOptions(sibilants: true));
graphemes("স্ত্রী");
```

The options objects are the one place the signatures differ, because a Dart options class is a better fit than a stringly-typed map. The three entry points and the defaults are the same.

## Tests

Shared fixtures live in [`fixtures/cases.json`](fixtures/cases.json). Each `normalize` case records what NFC actually produces (`nfc`) and whether this library’s result differs (`nfcDiffers`). The JavaScript suite builds both packages and runs every fixture against the ESM build and the CommonJS build. It checks the recorded NFC strings with `String.prototype.normalize`. On Node 22 it also checks grapheme cases against `Intl.Segmenter`. The Dart suite checks the same expected strings.

JavaScript, from `packages/bangla-normalize`:

```bash
npm ci
npm test
```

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

This project adds a pure Dart package, one fixture file that both languages must pass, and conservative `searchKey` defaults (ন/ণ, শ/ষ/স, vowel length, and ৎ→ত stay off unless asked). Version 0.1.0 is prepared for npm and pub.dev and has not been published yet.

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
- There is no dictionary spelling correction.

The behaviour was checked against the Unicode Standard (section 12.2 and UAX #15) and UAX #29. Public bug reports from other Bangla normalizers were used only as extra inputs (ya-phala must survive, joiner stacks must not throw, emoji and Latin text must stay). Their implementations were not copied.
