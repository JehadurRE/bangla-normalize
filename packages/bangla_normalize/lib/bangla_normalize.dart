// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

/// Bangla orthographic normalizer, search keys, and grapheme clusters.
library;

export 'src/graphemes.dart' show graphemes;
export 'src/normalize.dart' show normalize, NormalizeOptions, NuktaForm;
export 'src/search_key.dart' show searchKey, SearchKeyOptions;
export 'src/tokenize.dart' show tokenize, TokenizeOptions;
