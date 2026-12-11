// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import { tokenize, type TokenizeOptions } from "./tokenize.js";

/**
 * `encode` for FlexSearch 0.7.
 *
 * The Latin encoder drops letters outside its charset, so a Bangla word
 * never becomes a term. This function returns the words itself. Pair it
 * with `tokenize: "strict"` so FlexSearch does not split those words again.
 */
export function flexsearchEncode(text: string, options?: TokenizeOptions): string[] {
  if (typeof text !== "string") return [];
  return tokenize(text, { fold: true, ...options });
}

/** Options object for `new Index(...)` or `new Document(...)`. */
export function flexsearchOptions(options?: TokenizeOptions) {
  return {
    tokenize: "strict" as const,
    encode: (text: string) => flexsearchEncode(text, options),
  };
}
