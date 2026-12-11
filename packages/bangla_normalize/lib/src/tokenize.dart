// Copyright (c) 2026 Md. Jehadur Rahman Emran
// SPDX-License-Identifier: MIT

import 'codes.dart';
import 'normalize.dart';
import 'search_key.dart';

/// Options for [tokenize].
///
/// [fold] defaults to false and returns orthographic words from [normalize].
/// When [fold] is true each word goes through [searchKey], so য় and য+়,
/// legacy khanda ta, ASCII case, Bangla digits, and ZWJ/ZWNJ share a key.
/// Candrabindu is kept unless [foldChandrabindu] is set.
/// Spelling folds stay off unless [search] asks for them.
class TokenizeOptions {
  final bool fold;
  final bool foldChandrabindu;
  final SearchKeyOptions search;

  const TokenizeOptions({
    this.fold = false,
    this.foldChandrabindu = false,
    this.search = const SearchKeyOptions(),
  });
}

/// Split Bangla text into words.
///
/// Vowel signs, hasanta, nukta, and joiners stay inside the word, so a
/// conjunct is not cut apart and কাটা, কোটা, and কাঁটা stay three words.
/// Whitespace and punctuation are boundaries, including dari (U+0964) and
/// double dari (U+0965). The string is normalized before the split, which
/// is what keeps `দু:খ` as one word.
List<String> tokenize(String input, [TokenizeOptions? options]) {
  final resolved = options ?? const TokenizeOptions();
  final source = normalize(input);
  final out = <String>[];
  final buf = <int>[];

  void flush() {
    if (buf.isEmpty) return;
    final raw = fromCodePoints(List<int>.from(buf));
    buf.clear();
    final text = _finish(raw, resolved);
    if (text != null) out.add(text);
  }

  for (final cp in toCodePoints(source)) {
    if (_isWordChar(cp)) {
      buf.add(cp);
    } else {
      flush();
    }
  }
  flush();
  return out;
}

String? _finish(String raw, TokenizeOptions options) {
  if (!_hasCarrier(raw)) return null;
  var text = options.fold ? searchKey(raw, options.search) : raw;
  if (options.foldChandrabindu) {
    text = text.replaceAll('\u0981', '');
  }
  if (!_hasCarrier(text)) return null;
  return text;
}

bool _isWordChar(int cp) {
  if (isVowelSign(cp) || cp == virama || cp == nukta || isBindu(cp)) {
    return true;
  }
  if (cp == zwj || cp == zwnj) return true;
  if (cp >= 0x0300 && cp <= 0x036f) return true;
  return _isCarrier(cp);
}

bool _isCarrier(int cp) {
  if (isBanglaLetter(cp)) return true;
  if (cp >= 0x09e6 && cp <= 0x09ef) return true;
  if (cp >= 0x30 && cp <= 0x39) return true;
  if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) return true;
  if (cp >= 0x00c0 && cp <= 0x024f && cp != 0x00d7 && cp != 0x00f7) {
    return true;
  }
  if (cp >= 0xff10 && cp <= 0xff19) return true;
  if (cp >= 0xff21 && cp <= 0xff3a) return true;
  if (cp >= 0xff41 && cp <= 0xff5a) return true;
  if (cp >= 0x0660 && cp <= 0x0669) return true;
  if (cp >= 0x06f0 && cp <= 0x06f9) return true;
  if (cp >= 0x0966 && cp <= 0x096f) return true;
  return false;
}

bool _hasCarrier(String text) {
  for (final cp in toCodePoints(text)) {
    if (_isCarrier(cp)) return true;
  }
  return false;
}
