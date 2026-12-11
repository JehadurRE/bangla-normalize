import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esm from "../dist/esm/index.js";

const require = createRequire(import.meta.url);
const cjs = require("../dist/cjs/index.js");

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "../../../fixtures");
const fixtures = JSON.parse(readFileSync(join(fixtureDir, "cases.json"), "utf8"));
const tokenizeFixtures = JSON.parse(readFileSync(join(fixtureDir, "tokenize.json"), "utf8"));
const builds = [
  ["esm", esm],
  ["cjs", cjs],
];
const nodeMajor = Number(process.versions.node.split(".")[0]);
const segmenter =
  nodeMajor >= 22 ? new Intl.Segmenter("bn", { granularity: "grapheme" }) : null;

for (const [label, api] of builds) {
  for (const item of fixtures.normalize) {
    test(`normalize ${item.id} (${label})`, () => {
      const actual = api.normalize(item.input, item.options);
      assert.equal(actual, item.expected, item.note);
      assert.equal(api.normalize(actual, item.options), item.expected);
      assert.equal(item.input.normalize("NFC"), item.nfc);
      assert.equal(item.expected !== item.nfc, item.nfcDiffers);
    });
  }

  for (const item of fixtures.searchKey) {
    test(`searchKey ${item.id} (${label})`, () => {
      assert.equal(api.searchKey(item.input, item.options), item.expected, item.note);
    });
  }

  for (const item of tokenizeFixtures) {
    test(`tokenize ${item.id} (${label})`, () => {
      assert.deepEqual(api.tokenize(item.input, item.options), item.expected, item.note);
    });
  }

  for (const item of fixtures.graphemes) {
    test(`graphemes ${item.id} (${label})`, () => {
      const actual = api.graphemes(item.input);
      assert.deepEqual(actual, item.expected, item.note);
      if (segmenter) {
        const intl = [...segmenter.segment(item.input)].map((part) => part.segment);
        assert.deepEqual(actual, intl);
      }
    });
  }

  test(`rejects non-strings (${label})`, () => {
    assert.throws(() => api.normalize(1), TypeError);
    assert.throws(() => api.searchKey(1), TypeError);
    assert.throws(() => api.graphemes(1), TypeError);
    assert.throws(() => api.tokenize(1), TypeError);
    assert.throws(() => api.normalize("ক", { nukta: "maybe" }), TypeError);
  });
}
