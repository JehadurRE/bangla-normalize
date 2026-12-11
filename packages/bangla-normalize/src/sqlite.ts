// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { tokenize, type TokenizeOptions } from "./tokenize.js";

/**
 * FTS5 tokenize clause.
 *
 * Default `unicode61` treats Bangla vowel signs and hasanta as separators
 * (they are category M, not L or N). কাটা, কোটা, and কাঁটা then share the
 * consonant sequence ক ট. `M*` keeps those marks inside the token.
 * `remove_diacritics` only folds Latin accents, so it is left at its default.
 *
 * Marks are not enough on their own: য় versus য+়, legacy khanda ta, and
 * ZWJ still differ until {@link fts5Index} has folded them. Index and query
 * both go through that helper. Any SQLite binding works (better-sqlite3,
 * node:sqlite, sql.js, D1). There is no custom C tokenizer.
 */
export const FTS5_TOKENIZE = "unicode61 categories 'L* N* Co M*'";

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Space-separated search keys for an FTS5 column.
 * The original title and body stay in a normal column for display.
 */
export function fts5Index(text: string, options?: TokenizeOptions): string {
  return tokenize(text, { fold: true, ...options }).join(" ");
}

/**
 * An FTS5 MATCH string. Each word is quoted so a token cannot be read as
 * an operator. Several words are ANDed, which is FTS5's default.
 * Returns `""` when the text has no words; do not pass that to MATCH.
 */
export function fts5Query(text: string, options?: TokenizeOptions): string {
  return tokenize(text, { fold: true, ...options })
    .map((token) => `"${token.replaceAll('"', '""')}"`)
    .join(" ");
}

/**
 * Schema used with {@link fts5Index} and {@link fts5Query}.
 * `doc_id` is stored and not tokenized. `tokens` is the only indexed column,
 * so a raw title cannot be fragmented beside the folded one.
 */
export function fts5CreateTable(table = "docs_fts"): string {
  if (!IDENTIFIER.test(table)) {
    throw new Error("fts5CreateTable expects a simple SQL identifier");
  }
  return `CREATE VIRTUAL TABLE ${table} USING fts5(
  doc_id UNINDEXED,
  tokens,
  tokenize = "${FTS5_TOKENIZE}"
);`;
}
